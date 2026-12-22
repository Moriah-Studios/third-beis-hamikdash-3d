import { AMAH, CHEL, GATE_EILIM, GATES, GIZRAH, INNER_GATES, KODESH_HAKODASHIM, LISHKOS_RAMCHAL, MIZBEACH_HAOLAH, PARTITION, RITZPAH, TEFACH, ULAM, chelStrips, soregRuns } from '../data/dimensions';
import type { Bounds, SoregKind } from '../data/dimensions';
import type { ShittahOptions } from '../data/shittos';
import { SCALE_PIVOT_AMOS } from '../data/units';
import type { ArchitecturalSpec, MeasureBounds, MeasureSpan, Slab, SpecPrimitive, Wall } from './schema';

const signs = [-1, 1] as const;
const slab = (id: string, sourceId: string, material: string, bounds: MeasureBounds, collider?: Slab['collider']): Slab =>
  ({ kind: 'slab', id, sourceId, material, bounds, collider });
const wall = (id: string, sourceId: string, material: string, axis: 'x' | 'z', bounds: MeasureBounds, holes?: Wall['holes'], collider?: Wall['collider']): Wall =>
  ({ kind: 'wall', id, sourceId, material, axis, bounds, holes, collider });
const along = (axis: 'x' | 'z', span: MeasureSpan, y: MeasureSpan, across: MeasureSpan): MeasureBounds =>
  axis === 'x' ? { x: span, y, z: across } : { x: across, y, z: span };
const side = (s: number, a: number, b: number): readonly [number, number] => s < 0 ? [-b, -a] : [a, b];
const spec = (id: string, primitives: readonly SpecPrimitive[], clearances?: ArchitecturalSpec['clearances']): ArchitecturalSpec =>
  ({ id, datum: SCALE_PIVOT_AMOS, defaultUnit: 'amah', primitives, clearances });

/** Which vessels have turned a quarter from the way they are built: the Menorah from north to south and the Shulchan from east to west. */
export const vesselTurns = (reading: ShittahOptions['vesselOrientation']): { readonly menorah: boolean; readonly shulchan: boolean } =>
  ({ menorah: reading === 'east_west', shulchan: reading === 'north_south' });

/** Yechezkel 41:22: "the altar, of wood, three amos high and two amos long, with its corners". */
export const CEDAR_ALTAR = { size: 2, height: 3 } as const;

const yesodY = MIZBEACH_HAOLAH.yesod[0]!.y;
const inner = MIZBEACH_HAOLAH.sovev.x[1];
const outer = MIZBEACH_HAOLAH.yesod[MIZBEACH_HAOLAH.yesod.length - 1]!.z[1];
const yesod = spec('yesod_all_round', [
  slab('east-yesod', 'mizbeach_haolah', 'altarWhitewash', { x: [inner, outer], y: yesodY, z: [-inner + 1, outer] }, 'walkable'),
  slab('south-yesod', 'mizbeach_haolah', 'altarWhitewash', { x: [-inner + 1, inner], y: yesodY, z: [inner, outer] }, 'walkable'),
]);

const [innerPartition, outerPartition] = PARTITION.bounds.x;
const curtainCenters = [[outerPartition + 0.42, 1, -9.85, 1.15], [innerPartition - 0.42, -1, -1.15, 9.85]] as const;
const curtains = spec('paroches_offset', curtainCenters.flatMap(([x, face, z0, z1], i): SpecPrimitive[] => [
  {
    kind: 'drape', id: `curtain-${i}`, sourceId: 'paroches', material: 'parochesTapestry', collider: 'noFloor',
    bounds: { x: [x - 0.3, x + 0.3], y: [9.06, 28.75], z: [-9.85, 9.85] },
    fold: { open: face, face, claspY: 15.2, hemEdge: 1.15, claspEdge: 0.55 },
    collisionBounds: { x: [x - 0.3, x + 0.3], y: PARTITION.bounds.y, z: [z0, z1] },
  },
  {
    kind: 'colonnade', id: `curtain-posts-${i}`, sourceId: 'paroches', material: 'lebanonCedar', collider: 'noFloor',
    centers: [-9.62, 9.62].map((z) => [x + face * 0.16, z]), radius: 0.27, y: [9.2, 27.8],
    collision: { radius: 0.36, y: PARTITION.bounds.y },
  },
]), curtainCenters.map(([x, face], i) => ({
  id: `curtain-opening-${i}`,
  bounds: { x: [x - 0.3, x + 0.3], y: [9.06, 12.86], z: side(face, 1.15, 9.26) },
})));

const gallerySource = 'outer_lishkos';
const [front, back, soffit, deck, gate, kitchen, spacing] = [200.6, 217.7, 11.3, 14, 13.6, 213.4, 8.2];
function galleryRun(axis: 'x' | 'z', s: number, a0: number, a1: number): SpecPrimitive[] {
  const prefix = `gallery-${axis}-${s}-${a0}`;
  const floor = RITZPAH[0]!.y[1];
  const count = Math.max(2, Math.round((a1 - a0) / spacing));
  const strip = (name: string, material: string, y: MeasureSpan, t0: number, t1: number) =>
    slab(`${prefix}-${name}`, gallerySource, material, along(axis, [a0, a1], y, side(s, t0, t1)));
  const rows = [201.7, 209.55].flatMap((across, row): SpecPrimitive[] => {
    const centers: (readonly [number, number])[] = Array.from({ length: count + 1 }, (_, i) => {
      // Keep the same arithmetic order as the original walking footprints.
      const u = a0 + 1.2 + (i * (a1 - a0 - 2.4)) / count;
      return axis === 'x' ? [u, s * across] : [s * across, u];
    });
    return [
      {
        kind: 'colonnade', id: `${prefix}-columns-${row}`, sourceId: gallerySource, material: 'avneiShish',
        centers, y: [floor + 0.22, soffit], radius: 0.82, collider: 'noFloor', collision: { radius: 1, y: [0, soffit] },
      },
      ...centers.map(([x, z], i) => slab(`${prefix}-foot-${row}-${i}`, gallerySource, 'avneiKachal', {
        x: [x - 1, x + 1], y: [floor - 0.02, floor + 0.22], z: [z - 1, z + 1],
      })),
      strip(`architrave-${row}`, 'jerusalemLimestone', [soffit, soffit + 0.75], across - 0.62, across + 0.62),
      strip(`fascia-${row}`, 'avneiShish', [soffit + 0.75, soffit + 1.35], across - 0.74, across + 0.74),
    ];
  });
  return [
    ...rows,
    strip('boards', 'lebanonCedar', [soffit + 2, soffit + 2.2], front + 0.4, back),
    strip('deck', 'courtyardPavement', [soffit + 2.2, deck], front + 0.2, back),
    strip('cornice', 'avneiShish', [soffit + 1.35, soffit + 2.2], front + 0.02, front + 0.5),
    strip('coping', 'avneiShish', [deck - 0.12, deck + 0.04], front - 0.55, front + 0.6),
  ];
}
const gallery = spec('ritzpah_on_columns', [
  ...galleryRun('z', 1, -front, -gate), ...galleryRun('z', 1, gate, front),
  ...signs.flatMap((s) => [...galleryRun('x', s, -kitchen, -gate), ...galleryRun('x', s, gate, kitchen)]),
]);

// These six structures had no additive WalkGround solids. The open yard still removes the Binyan Achorai via thirdGround.
const { x: [devirWest, devirEast], y: [, lowCeiling], z: [, halfDevir] } = KODESH_HAKODASHIM.interior;
const devir = spec('devir_40', [
  ...signs.map((s) => wall(`devir-side-${s}`, 'kodesh_hakodashim', 'goldCheruvimRelief', 'x',
    { x: [devirWest - 0.3, devirEast], y: [lowCeiling, 49.55], z: side(s, halfDevir, halfDevir + 0.3) })),
  wall('devir-west', 'kodesh_hakodashim', 'goldCheruvimRelief', 'z',
    { x: [devirWest - 0.3, devirWest], y: [lowCeiling, 49.55], z: [-halfDevir, halfDevir] }),
  wall('devir-east', 'kodesh_hakodashim', 'goldCheruvimRelief', 'z',
    { x: [devirEast, devirEast + 0.3], y: [lowCeiling, 49.55], z: [-halfDevir, halfDevir] }),
  slab('devir-ceiling', 'kodesh_hakodashim', 'pureGold',
    { x: [devirWest, devirEast], y: [48.2, 49.55], z: [-halfDevir, halfDevir] }),
]);

const yard = spec('open_yard', [
  slab('gizrah', 'gizrah', 'courtyardPavement', GIZRAH),
  ...[GIZRAH.x[1] - 1, GIZRAH.x[0] + 0.3].map((x, i) =>
    slab(`gizrah-border-${i}`, 'gizrah', 'avneiKachal', { x: [x, x + 0.7], y: [0, GIZRAH.y[1] + 0.06], z: GIZRAH.z })),
  ...signs.flatMap((s) => [
    slab(`yard-border-${s}`, 'outer_court_ritzpah', 'avneiMarmora', { x: [-243, GIZRAH.x[0]], y: [-0.05, 0.05], z: side(s, 49, 50) }),
    slab(`yard-band-${s}`, 'outer_court_ritzpah', 'avneiKachal', { x: [-243, GIZRAH.x[0]], y: [-0.05, 0.05], z: side(s, 5.6, 6.4) }),
  ]),
  slab('yard-west-border', 'outer_court_ritzpah', 'avneiMarmora', { x: [-244, -243], y: [-0.05, 0.05], z: [-50, 50] }),
  ...Array.from({ length: 7 }, (_, i) => slab(`yard-crossband-${i}`, 'outer_court_ritzpah', 'avneiKachal',
    { x: [-236 + i * 9.6, -235 + i * 9.6], y: [-0.05, 0.05], z: [-5.6, 5.6] })),
]);

const nashimSource = 'sheni_ezras_nashim';
/**
 * The optional Ezras Nashim of the Third House, in amos. Shared by the picture (`ezrasNashimThird` in shittahVisuals.ts)
 * and by the walkers' ground, so the two cannot drift apart.
 */
export const EZRAS_NASHIM_THIRD = {
  x: [100, 186], half: 67.5, wall: 2.5, height: 14, floor: 0.07,
  /** Half the width left open in the west wall, where the inner east gate stands. */
  westOpening: 12.5,
  eastGate: { half: 6, top: 11 },
  sideGate: { x: [140, 148], top: 10 },
  /** The posts under the balconies: along the north and south walls (by x), and along the east wall (by |z|). */
  sidePosts: { x: [128, 138, 150, 158], z: 61.3 },
  eastPosts: { x: 179.85, z: [11, 21, 31, 40] },
  postHalf: 0.25, deck: 6.2,
} as const;
/** The landing and the fifteen steps "like half of a round threshing floor" (Middos 2:5), from the top down. */
export const NASHIM_STEPS = {
  /** The straight steps of the inner east gate (Yechezkel 40:31) stay clear: the half round begins this far on each side of them. */
  notch: Math.max(...INNER_GATES.find((g) => g.side === 'east')!.steps.map((b) => b.z[1])) + 0.25,
  treads: Array.from({ length: 16 }, (_, i) => ({ radius: 11.2 + i * 0.62, top: 4.02 - i * (4.02 - 0.30) / 15 })),
} as const;
/**
 * The fifteen steps before Nikanor across the whole width of the court, as Tiferes Yisrael (Yachin on Middos 2:3, 2:5) has them.
 * The half round stays in the middle, for he too has the steps bulge there. On each side of it the same fifteen steps go on
 * along the wall, up to `end`. That join is reconstructed. All in amos; the lists run from the top step down.
 */
export interface StepWings {
  /** The middle of the half round, on the outer line of the gate wall, and the face of the wall that the wings lean on. */
  readonly gateX: number; readonly faceX: number;
  /** Where the wings end, from the middle line: at the corner chambers, or at the wall of the court. */
  readonly end: number;
  /** Ground below the steps. */
  readonly foot: number;
  /** For each step: its top, the radius of the half round, and how far the wing reaches east. */
  readonly steps: readonly { readonly top: number; readonly radius: number; readonly front: number }[];
  /** Left open down to the ground before the store rooms of the Levi'im (Middos 2:6), by |z|, and how high they are. */
  readonly doors: readonly (readonly [number, number])[]; readonly doorHeight: number;
}
const wings = (plan: Omit<StepWings, 'steps'>, treads: readonly { top: number; radius: number }[], run: number): StepWings =>
  ({ ...plan, steps: treads.map(({ top, radius }, i) => ({ top, radius, front: plan.faceX + 1 + run * i })) });
/** The steps of both Second Houses: half an amah high and deep, from the pavement at 6 to Nikanor at 13.5. */
const secondHouseTreads = Array.from({ length: 15 }, (_, i) => ({ top: 13.5 - i * 0.5, radius: 6 + i * 0.5 }));
export const STEP_WINGS: Readonly<Record<'bayis_shlishi' | 'bayis_sheni' | 'bayis_sheni_ezra', StepWings>> = {
  bayis_shlishi: wings({ gateX: 100, faceX: 102.5, end: 43, foot: 0.02, doors: [], doorHeight: 0 }, NASHIM_STEPS.treads, 0.62),
  bayis_sheni: wings({ gateX: 28, faceX: 28, end: 27.5, foot: 6, doors: [[15.6, 19.4], [21.6, 25.4]], doorHeight: 6 }, secondHouseTreads, 0.5),
  bayis_sheni_ezra: wings({ gateX: 28, faceX: 28, end: 67.5, foot: 6, doors: [], doorHeight: 0 }, secondHouseTreads, 0.5),
};
/** The stretches of a wing that stand on the ground, by |z|, from `from` outward. */
export function wingSpans({ doors, end }: StepWings, from: number): (readonly [number, number])[] {
  const cuts = [from, ...doors.flat(), end];
  return Array.from({ length: cuts.length / 2 }, (_, i) => [cuts[2 * i]!, cuts[2 * i + 1]!] as const);
}
/**
 * The wooden platform of the king for Hakhel (Sotah 7:8), as it stands in both Second Houses on an ordinary day: a square deck
 * with a rail, and steps on its west. `places` has its middle as [x, z] for each opinion of `hakhelBimahLocation`. At Hakhel
 * itself the platform is in the middle of its court (`EventSite.bimah` in data/events.ts). On other days the
 * model keeps it in the Ezras Nashim north of the way to Nikanor, clear of the walks and of the guided journeys. All in amos.
 */
export const HAKHEL_PLATFORM = {
  half: 2.6, plinth: 0.18, deck: 1.8, rail: 1.55, steps: 4, tread: 0.48, stairHalf: 1.35,
  places: { ezras_nashim: [58, -20], azarah_court: [20, -44], har_habayis_plaza: [212, 40] },
} as const;
const [courtWest, courtEast] = EZRAS_NASHIM_THIRD.x;
const { half: courtHalf, wall: courtWall, height: courtHeight, floor: courtFloor } = EZRAS_NASHIM_THIRD;

/**
 * What a walker stands on: the continuous half round across z = 0, as narrow straight flights side by side. The edges
 * of the flights meet the ends of the steps along the west wall, and each flight follows the curve at its own middle.
 */
function nashimFlights(): SpecPrimitive[] {
  const { treads } = NASHIM_STEPS;
  const landing = treads[0]!.radius;
  const inner = Math.ceil(landing / 0.75);
  const edges = [...Array.from({ length: inner }, (_, i) => (landing * i) / inner), ...treads.map(({ radius }) => radius)];
  return signs.flatMap((s) => edges.slice(1).map((outer, i): SpecPrimitive => {
    const at = (edges[i]! + outer) / 2;
    // From the foot up, as a flight is written.
    const steps = treads.filter(({ radius }) => radius > at).reverse();
    const ends = [...steps.map(({ radius }) => courtWest + Math.sqrt(radius * radius - at * at)), courtWest];
    return {
      kind: 'stairs', id: `levitical-flight-${s}-${i}`, sourceId: nashimSource, material: 'avneiShish', collider: 'walkable', collisionOnly: true,
      layout: {
        shape: 'straight', axis: 'x', from: ends[0]!, to: courtWest, across: side(s, edges[i]!, outer), base: 0.02,
        tops: steps.map(({ top }) => top), depths: steps.map((_, j) => ends[j]! - ends[j + 1]!),
      },
    };
  }));
}

const courtWallHeight = [0, courtHeight] as const;
const courtInnerEast = courtEast - courtWall;
const courtInnerHalf = courtHalf - courtWall;
/** The posts under the two balconies on one side of the court. */
const balconyPosts = (s: number): Slab[] => {
  const { sidePosts, eastPosts, postHalf: h, deck } = EZRAS_NASHIM_THIRD;
  return [...sidePosts.x.map((x) => [x, s * sidePosts.z] as const), ...eastPosts.z.map((z) => [eastPosts.x, s * z] as const)].map(([x, z], i) =>
    slab(`balcony-post-${s}-${i}`, nashimSource, 'avneiShish', { x: [x - h, x + h], y: [courtFloor, deck], z: [z - h, z + h] }, 'noFloor'));
};
const nashimParts: readonly SpecPrimitive[] = [
  {
    kind: 'stairs', id: 'levitical-steps', sourceId: nashimSource, material: 'avneiShish',
    layout: {
      shape: 'semicircular', center: [courtWest, 0], base: 0.02,
      treads: NASHIM_STEPS.treads,
    },
  },
  ...nashimFlights(),
  slab('court-paving', nashimSource, 'courtyardPavement', {
    x: [courtWest + 0.2, courtInnerEast], y: [0, courtFloor], z: [-courtInnerHalf, courtInnerHalf],
  }, 'walkable'),
  wall('court-east', nashimSource, 'jerusalemLimestone', 'z',
    { x: [courtInnerEast, courtEast], y: courtWallHeight, z: [-courtHalf, courtHalf] },
    [{ start: -EZRAS_NASHIM_THIRD.eastGate.half, end: EZRAS_NASHIM_THIRD.eastGate.half, y0: 0, y1: EZRAS_NASHIM_THIRD.eastGate.top }]),
  ...signs.flatMap((s) => [
    wall(`court-west-${s}`, nashimSource, 'jerusalemLimestone', 'z',
      { x: [courtWest, courtWest + courtWall], y: courtWallHeight, z: side(s, EZRAS_NASHIM_THIRD.westOpening, courtHalf) }),
    wall(`court-side-${s}`, nashimSource, 'jerusalemLimestone', 'x',
      { x: [courtWest, courtEast], y: courtWallHeight, z: side(s, courtInnerHalf, courtHalf) },
      [{ start: EZRAS_NASHIM_THIRD.sideGate.x[0], end: EZRAS_NASHIM_THIRD.sideGate.x[1], y0: 0, y1: EZRAS_NASHIM_THIRD.sideGate.top }]),
    ...balconyPosts(s),
    ...([[125, 139.2], [148.8, 161]] as const).flatMap(([bx0, bx1], i) => [
      slab(`court-side-balcony-${s}-${i}`, nashimSource, 'lebanonCedar', { x: [bx0, bx1], y: [6.2, 6.6], z: side(s, 61, 65) }),
      wall(`court-side-balustrade-${s}-${i}`, nashimSource, 'avneiShish', 'x', { x: [bx0, bx1], y: [6.6, 8.4], z: side(s, 60.95, 61.4) }),
    ]),
    slab(`court-east-balcony-${s}`, nashimSource, 'lebanonCedar', { x: [179.5, courtInnerEast], y: [6.2, 6.6], z: side(s, 8.6, 42.5) }),
    wall(`court-east-balustrade-${s}`, nashimSource, 'avneiShish', 'z', { x: [179.5, 179.95], y: [6.6, 8.4], z: side(s, 8.6, 42.5) }),
    ...[[102.5, 124.5], [161.5, 183.5]].flatMap(([x0, x1], i) => {
      const x: MeasureSpan = [x0!, x1!];
      const across: MeasureSpan = i ? [x0!, x0! + 1.6] : [x1! - 1.6, x1!];
      const z = side(s, 43, 65), y: MeasureSpan = [courtFloor, 10];
      const [start, end] = side(s, 54 - 2.2, 54 + 2.2);
      // The original south chamber wall uses the outside edge.
      const chamberSide = s < 0 ? [-65, -65 + 1.6] as const : [65 - 1.6, 65] as const;
      return [
        wall(`lishkah-door-wall-${s}-${i}`, nashimSource, 'jerusalemLimestone', 'z',
          { x: across, y, z }, [{ start, end, y0: courtFloor, y1: 7.6 }]),
        wall(`lishkah-side-wall-${s}-${i}`, nashimSource, 'jerusalemLimestone', 'x', { x, y, z: chamberSide }),
      ];
    }),
  ]),
];
/** The flights and the paving carry a walker. Walls, posts and balconies stop him and the camera, and nobody stands on them. The round stairs are the picture of the flights. */
const nashim = spec('ezras_nashim_third', nashimParts.map((p): SpecPrimitive => (p.collider || p.kind === 'stairs' ? p : { ...p, collider: 'noFloor' })));

const fenceSource = 'outer_court_ritzpah';
const fenceHeight = (10 * TEFACH) / AMAH;
/**
 * The Soreg fence and the level promenade of the Chel inside it. Both come from `soregRuns` and `chelStrips` in
 * dimensions.ts, the same data as the picture and WalkGround (flythrough.ts `chelGround`), so they cannot drift apart.
 * Each strip is one slab, CHEL.height above the Outer Court. The fence stops a walker (WalkGround compiles it from
 * here), with its openings left clear; its plinth is a visual only.
 */
function fence(id: string, kind: SoregKind): ArchitecturalSpec {
  return spec(id, [
    ...soregRuns(kind, 0).flatMap(({ axis, from, to, at }, i) => [
      slab(`soreg-plinth-${i}`, fenceSource, 'jerusalemLimestone',
        along(axis, [from, to], [-0.02, 0.3 - 0.07], [at - 0.25 - 0.07, at + 0.25 + 0.07])),
      wall(`soreg-${i}`, fenceSource, 'avneiShish', axis,
        along(axis, [from, to], [0.3 - 0.07, fenceHeight], [at - 0.25, at + 0.25]), undefined, 'noFloor'),
    ]),
    ...chelStrips(kind).map(({ axis, a, b, inner, out }, i) => slab(`chel-${i}`, fenceSource, 'avneiShish',
      along(axis, [a, b], [0, CHEL.height], [Math.min(inner, inner + out * CHEL.width), Math.max(inner, inner + out * CHEL.width)]), 'walkable')),
  ]);
}

/** One solid for each pillar, and one for each block with its pillars. The rooms are closed, as in the default. */
const gateEilim = spec('gate_eilim_60', GATE_EILIM.map((b, i) => slab(`gate-ayil-${i + 1}`, 'ramchal_gate_eilim', 'jerusalemLimestone', b, 'noFloor')));
const lishkosRamchal = spec('lishkos_ramchal', LISHKOS_RAMCHAL.map(({ side: name, plot }) =>
  slab(`lishkos-ramchal-${name}`, 'ramchal_lishkos_hakodesh', 'jerusalemLimestone', plot, 'noFloor')));

/**
 * Malbim (Yechezkel 40:22, 26, 31, 49): "and its Eilim before them" means two pillars, each one amah by one amah, that stood before
 * the steps for beauty, one on each side. The steps themselves do not change. Their height is not given. `height` is reconstructed.
 */
const ayilHeight = 9;
const pairBefore = (axis: 'x' | 'z', at: readonly [number, number], inside: number, floor: number): readonly Bounds[] =>
  signs.map((s) => {
    const y = [floor, floor + ayilHeight] as const, across = side(s, inside, inside + 1);
    return axis === 'x' ? { x: at, y, z: across } : { x: across, y, z: at };
  });
/** Clear of the cheek walls of the steps, which end 1.05 amos beyond the foot of a gate flight. */
const gateAyil = ({ side: at, steps }: typeof GATES[number]): readonly Bounds[] => {
  const { x, y, z } = steps[0]!;
  const [axis, foot, dir] = at === 'east' ? ['x', x[1], 1] as const : at === 'south' ? ['z', z[1], 1] as const : ['z', z[0], -1] as const;
  const [near, far] = [foot + dir * 1.35, foot + dir * 2.35];
  return pairBefore(axis, [Math.min(near, far), Math.max(near, far)], 5.3, y[0]);
};
const ulamFoot = ULAM.stairs[0]!;
export const STEP_EILIM = {
  /** Those that stand with every reading of the courts. */
  always: [
    ...GATES.filter((g) => !(g.inner && g.side === 'east')).flatMap(gateAyil),
    ...pairBefore('x', [ulamFoot.x[1] + 1, ulamFoot.x[1] + 2], ulamFoot.z[1] + 0.4, ulamFoot.y[0]),
  ],
  /** Before the inner east gate. With Ezras Nashim its fifteen steps take the place of this flight. */
  innerEast: GATES.filter((g) => g.inner && g.side === 'east').flatMap(gateAyil),
} as const;
const stepEilim = (id: string, pillars: readonly Bounds[]): ArchitecturalSpec =>
  spec(id, pillars.map((b, i) => slab(`step-ayil-${i + 1}`, 'ulam_steps', 'jerusalemLimestone', b, 'noFloor')));

export const SHITTAH_SPECS = {
  paroches_offset: curtains,
  yesod_all_round: yesod,
  ritzpah_on_columns: gallery,
  devir_40: devir,
  open_yard: yard,
  ezras_nashim_third: nashim,
  soreg_chel: fence('soreg_chel', 'ring'),
  soreg_chel_nashim: fence('soreg_chel_nashim', 'nashim'),
  soreg_chel_rear: fence('soreg_chel_rear', 'rear'),
  gate_eilim_60: gateEilim,
  lishkos_ramchal: lishkosRamchal,
  malbim_step_eilim: stepEilim('malbim_step_eilim', STEP_EILIM.always),
  malbim_step_eilim_inner_east: stepEilim('malbim_step_eilim_inner_east', STEP_EILIM.innerEast),
} as const;
