import {
  ARON, AZARAH, BEIS_HACHALIFOS, BEIS_HAMITBACHAYIM, BINYAN_ACHORAI, CORNER_KITCHENS, DUCHAN, GATES, GATE_FOUNDATIONS, GIZRAH,
  HAR_HABAYIS, HEICHAL, INNER_GATES, INNER_WALLS, INSTRUMENTS, KEVESH, KIYOR, KODESH_HAKODASHIM, KOHANIM_CHAMBERS, LEVELS,
  LISHKOS_HAKODESH, MENORAH, MIZBEACH_HAOLAH, MIZBEACH_HAZAHAV, NORTH_GATE_SERVICE, OUTER_CHAMBERS, OUTER_FOUNDATIONS, OUTER_GATES,
  OUTER_WALLS, PARTITION, RITZPAH, SANCTUARY, SHULCHAN, TAIM, ULAM, ULAM_TABLES, WALL_COLLIDERS, rampY,
} from '../data/dimensions';
import type { Bounds, Item, Vec3 } from '../data/dimensions';
import { EARLY_RAMP, ERA_LAYOUT, SECOND_TEMPLE_TREADS, SHILOH_ELI_SEAT } from '../data/eras';
import { toCanonicalAmos, type Measure } from '../data/units';
import type {
  Colonnade, EarlyEraArchitecturalSpec, EraCourt, HouseEraArchitecturalSpec, MeasureBounds, MeasureSpan, Slab, SpecPrimitive,
  Stairs, ThirdEraArchitecturalSpec, ThirdEraGate, Wall,
} from './schema';

const floor = 0.04;
const postsSource = 'mishkan_courtyard_pillars';
const altarSource = 'mishkan_bronze_altar';
const sides = [-1, 1] as const;
const mirrored = (s: number, a: number, b: number): MeasureSpan =>
  s < 0 ? [-b, -a] : [a, b];

function slab(
  id: string, sourceId: string, material: string, x: MeasureSpan, z: MeasureSpan, y: MeasureSpan,
  collider: Slab['collider'] = 'noFloor',
): Slab {
  return { kind: 'slab', id, sourceId, material, bounds: { x, y, z }, collider };
}

function columns(
  id: string, sourceId: string, material: string, centers: Colonnade['centers'],
  radius: Measure, y: MeasureSpan, collider: Colonnade['collider'] = 'none',
): Colonnade {
  return { kind: 'colonnade', id, sourceId, material, centers, radius, y, collider };
}

function enclosure(
  id: string, sourceId: string, material: string, { x0, x1, z0, z1 }: {
    x0: number; x1: number; z0: number; z1: number;
  }, thickness: number, height: number, eastOpening?: MeasureSpan, lintel: Measure = height,
): Wall[] {
  const y: MeasureSpan = [floor, height];
  const side = (name: string, axis: Wall['axis'], x: MeasureSpan, z: MeasureSpan): Wall => ({
    kind: 'wall', id: `${id}-${name}`, sourceId, material, collider: 'noFloor', axis, bounds: { x, y, z },
  });
  const east = side('east', 'z', [x1 + Math.min(0, thickness), x1 + Math.abs(thickness)], [z0, z1]);
  return [
    side('north', 'x', [x0 - Math.max(0, thickness), x1 + Math.max(0, thickness)], [z0 - Math.abs(thickness), z0 - Math.min(0, thickness)]),
    side('south', 'x', [x0 - Math.max(0, thickness), x1 + Math.max(0, thickness)], [z1 + Math.min(0, thickness), z1 + Math.abs(thickness)]),
    side('west', 'z', [x0 - Math.abs(thickness), x0 - Math.min(0, thickness)], [z0, z1]),
    eastOpening ? { ...east, holes: [{ start: eastOpening[0], end: eastOpening[1], y0: floor, y1: lintel }] } : east,
  ];
}

function earlyEra(id: EarlyEraArchitecturalSpec['id']): EarlyEraArchitecturalSpec {
  const aron = ERA_LAYOUT.sacredPoint;
  const { courtyard: c, tent, parochesX, altar, kiyor, vesselsX, menorahZ, shulchanZ, incenseX } = ERA_LAYOUT[id];
  const stone = id === 'shiloh';
  const courtSource = id === 'givon' ? 'givon_bamah_gedolah' : stone ? 'shiloh_kodashim_kalim' : postsSource;
  const houseSource = stone ? 'shiloh_stone_walls_curtains' : 'mishkan_kerashim_coverings';
  const doorSource = stone ? 'shiloh_doorpost_eli' : houseSource;
  const courtMaterial = stone ? 'judean' : 'linen';
  const courtBounds: MeasureBounds = { x: [c.x0, c.x1], z: [c.z0, c.z1], y: [0, 5] };
  const room = (x: MeasureSpan) => ({
    sourceId: houseSource, bounds: { x, z: [-tent.halfWidth, tent.halfWidth], y: [0, tent.height] } satisfies MeasureBounds,
  });
  const kodesh = room([parochesX, tent.x1]);
  const devir = room([tent.x0, parochesX]);
  if (id === 'givon') devir.sourceId = 'givon_empty_devir';
  const posts = columns('court-posts', postsSource, 'cedar', [
    ...Array.from({ length: 20 }, (_, i) => sides.map((s) => [c.x0 + 5 * i, s * c.z1] as const)).flat(),
    ...Array.from({ length: 10 }, (_, i) => [c.x0, c.z0 + 2.5 + 5 * i] as const),
    ...(stone
      ? [c.z0, -20, -15, -10, -10 / 3, 10 / 3, 10, 15, 20, c.z1].map((z) => [c.x1, z] as const)
      : [
        ...[c.z0, -17.5, -10, 10, 17.5, c.z1].map((z) => [c.x1, z] as const),
        ...[-10, -10 / 3, 10 / 3, 10].map((z) => [c.x1 + 10, z] as const),
      ]),
  ], 0.28, [0, 5]);
  const pillars = columns('paroches-pillars', 'paroches', 'gold',
    [-4.5, -1.6, 1.6, 4.5].map((z) => [parochesX, z]), 0.23, [0, tent.height]);
  const eastOpening: MeasureSpan = stone ? [-5, 5] : [-10, 10];
  const vessels = {
    menorah: { sourceId: 'menorah', at: [vesselsX, floor, menorahZ], size: [0.8, { v: 18, unit: 'tefach' }, 2] },
    shulchan: { sourceId: 'shulchan', at: [vesselsX, floor, shulchanZ], size: [2, 1.5, 1] },
    mizbeachHaZahav: { sourceId: 'mizbeach_hazahav', at: [incenseX, floor, 0], size: [1, 2, 1] },
    aron: { sourceId: 'aron_habris', at: aron, size: [1.5, 1.5, 2.5] },
  } as const satisfies EarlyEraArchitecturalSpec['vessels'];
  const vessel = (key: keyof typeof vessels, collisionBounds: MeasureBounds): Slab => {
    const { at: [x, , z], size, sourceId } = vessels[key];
    const [width, height, depth] = size.map((value) => toCanonicalAmos(value)) as [number, number, number];
    const y = stone ? floor + 0.02 : floor;
    return {
      ...slab(key, sourceId, 'gold', [x - width / 2, x + width / 2], [z - depth / 2, z + depth / 2], [y, y + height]),
      collisionBounds,
    };
  };
  const [ax] = altar;
  const altarSize = [5, 3, 5] as const;
  const [altarWidth, altarHeight] = altarSize;
  const altarHalf = altarWidth / 2;
  // Both altars are cased in bronze. The Mishkan’s is filled with earth, and Shiloh’s with whole stones, as Rabbi Nasan holds (Zevachim 61b).
  const altarMaterial = 'bronze';
  const primitives: SpecPrimitive[] = [
    { ...slab('mount', courtSource, courtMaterial, id === 'givon' ? [-146, -10] : [-250, 250], id === 'givon' ? [-31, 31] : [-250, 250], [LEVELS.approach, floor], 'walkable'), collisionOnly: true },
    slab('court-floor', courtSource, stone ? 'fieldstone' : 'earth', courtBounds.x, courtBounds.z, [0, floor], 'none'),
    ...enclosure('court', courtSource, courtMaterial, c, stone ? 1.5 : -0.2, stone ? 5.35 : 4.8, eastOpening),
  ];

  if (stone) {
    const door = ERA_LAYOUT.shiloh.doorpostX;
    // The floor inside the House and through its doorway, as `shilohGround` has it. The vessels stand on it.
    primitives.push({ ...slab('house-floor', houseSource, 'judean',
      [tent.x0, door + 2], [-tent.halfWidth, tent.halfWidth], [-10, floor + 0.02], 'walkable'), collisionOnly: true });
    for (const z of [-6.5, 6.5]) primitives.push(slab(`gate-pier-${z}`, courtSource, 'judean',
      [c.x1 - 0.8, c.x1 + 2.3], [z - 1.7, z + 1.7], [floor, 8.3]));
    for (const z of [-7.5, 7.5]) primitives.push(slab(`gate-leaf-${z}`, courtSource, 'cedar',
      [c.x1 - 0.9, c.x1 - 0.6], [z - 2.5, z + 2.5], [floor, 6.3]));
    for (const x of [-92, -80, -68]) {
      const span: MeasureSpan = [x - 2.4, x + 2.4];
      primitives.push(
        slab(`table-${x}`, courtSource, 'ashlar', span, [-21.2, -19.6], [floor, 1.75]),
        slab(`north-bench-${x}`, courtSource, 'ashlar', span, [-23.1, -22.1], [floor, 0.95]),
        slab(`south-bench-${x}`, courtSource, 'ashlar', span, [-18.7, -17.7], [floor, 0.95]),
      );
    }
    primitives.push(...enclosure('house', houseSource, 'judean', {
      x0: tent.x0, x1: door, z0: -tent.halfWidth, z1: tent.halfWidth,
    }, 2, tent.height, [-2.7, 2.7], 7.5));
    for (const s of sides) primitives.push(
      slab(`door-masach-${s}`, doorSource, 'masach', [door + 0.2, door + 0.9], mirrored(s, 1.75, 2.7), [floor, 7.5]),
      slab(`door-leaf-${s}`, doorSource, 'cedar', [door - 2.7, door], mirrored(s, 2.4, 2.8), [floor, 7.5]),
      slab(`door-jamb-${s}`, doorSource, 'judean', [door + 2, door + 2.8], mirrored(s, 2.7, 4.1), [floor, 8]),
    );
    primitives.push(slab('eli-seat', doorSource, 'cedar', [SHILOH_ELI_SEAT.x - 1.1, SHILOH_ELI_SEAT.x + 1.5], [SHILOH_ELI_SEAT.z - 1.15, SHILOH_ELI_SEAT.z + 1.15], [floor, 3.6]));
  } else {
    const x: MeasureSpan = [tent.x0 - 1.8, tent.x1];
    const y: MeasureSpan = [floor, tent.height];
    primitives.push(
      posts,
      { ...columns('gate-posts', postsSource, 'cedar', [-10, -3.33, 3.33, 10].map((z) => [c.x1 + 10, z]), 0.35, [floor, 5], 'noFloor'), collisionOnly: true },
      slab('courtyard-masach', postsSource, 'masach', [c.x1 + 9.75, c.x1 + 10.25], [-10, 10], [floor, 4.8]),
      slab('house-south', houseSource, 'cedar', x, [5, 6.3], y),
      slab('house-north', houseSource, 'cedar', x, [-6.7, -5], y),
      slab('house-west', houseSource, 'cedar', [x[0], tent.x0], [-5, 5], y),
      { ...columns('entrance-pillars', houseSource, 'gold', [-4, -2, 0, 2, 4].map((z) => [tent.x1 + 0.5, z]),
        0.23, [floor, 9], 'noFloor'), collision: { radius: 0.06, y: [floor, 9] } },
      ...sides.map((s) => slab(`entrance-masach-${s}`, houseSource, 'masach',
        [tent.x1, tent.x1 + 1], mirrored(s, 2.6, 5), [floor, 9])),
    );
  }

  primitives.push(
    slab('covering', houseSource, 'tapestry',
      [tent.x0, tent.x1], kodesh.bounds.z, [tent.height, tent.height + 0.1], 'none'),
    pillars,
    ...sides.map((s) => ({
      kind: 'drape' as const, id: `paroches-${s}`, sourceId: 'paroches', material: 'tapestry',
      bounds: { x: [parochesX + 0.19, parochesX + 0.53] as const, z: mirrored(s, 1.75, 4.95), y: [0.1, 9.6] as const },
      collisionBounds: { x: [parochesX - 0.4, parochesX + 0.6] as const, z: mirrored(s, 1.45, 5), y: [floor, 9] as const },
      collider: 'noFloor' as const,
    })),
    vessel('menorah', { x: [vesselsX - 0.6, vesselsX + 0.6], z: [menorahZ - 1.05, menorahZ + 1.05], y: [floor, floor + 3.4] }),
    vessel('shulchan', { x: [vesselsX - 1.05, vesselsX + 1.05], z: [shulchanZ - 0.58, shulchanZ + 0.58], y: [floor, floor + 2.5] }),
    vessel('mizbeachHaZahav', { x: [incenseX - 0.55, incenseX + 0.55], z: [-0.55, 0.55], y: [floor, floor + 2.2] }),
    ...(id === 'givon' ? [] : [vessel('aron', { x: [aron[0] - 0.9, aron[0] + 0.9], z: [-1.4, 1.4], y: [floor, 3] })]),
    { ...slab('altar-walk-surface', altarSource, altarMaterial, [ax - 2.6, ax + 2.6], [-2.6, 2.6], [-10, 3.05], 'walkable'), collisionOnly: true },
    { ...columns('altar-hearth', altarSource, altarMaterial, [[ax, 0]], 1.4, [3.05, 5], 'noFloor'), collisionOnly: true },
    slab('altar-fill', altarSource, stone ? 'fieldstone' : 'earth',
      [ax - altarHalf + 0.15, ax + altarHalf - 0.15], [-altarHalf + 0.15, altarHalf - 0.15], [0, altarHeight - 0.05], 'none'),
    ...enclosure('altar-frame', altarSource, altarMaterial, {
      x0: ax - altarHalf + 0.15, x1: ax + altarHalf - 0.15, z0: -altarHalf + 0.15, z1: altarHalf - 0.15,
    }, 0.15, altarHeight).map((wall): Wall => ({
      ...wall, bounds: { ...wall.bounds, y: [0, altarHeight] }, collider: 'none',
    })),
    { kind: 'ramp', id: 'altar-ramp', sourceId: altarSource, material: stone ? 'fieldstone' : 'earth',
      axis: 'z', from: EARLY_RAMP.wall + EARLY_RAMP.short.run, to: EARLY_RAMP.wall, fromY: EARLY_RAMP.foot, toY: EARLY_RAMP.short.top,
      across: [ax - EARLY_RAMP.short.half, ax + EARLY_RAMP.short.half],
      base: floor - 1, collisionEndPadding: 0.1, collider: 'walkable' },
    columns('kiyor', 'kiyor', 'bronze', [[kiyor[0], kiyor[2]]], 1.95, [floor, 2.4], 'noFloor'),
    columns('altar-utensils', altarSource, 'bronze', [[ax + 4.9, -1.6]], 1.1, [floor, 0.9], 'noFloor'),
  );

  return {
    id, datum: aron, courtyard: { sourceId: courtSource, bounds: courtBounds, eastOpening, posts },
    kodesh, devir, paroches: { sourceId: 'paroches', at: [parochesX, 0, 0], pillars },
    altar: { sourceId: altarSource, at: altar, size: altarSize, construction: stone ? 'stone' : 'hollow-earth-filled' },
    kiyor: { sourceId: 'kiyor', at: kiyor },
    vessels: id === 'givon' ? { menorah: vessels.menorah, shulchan: vessels.shulchan, mizbeachHaZahav: vessels.mizbeachHaZahav } : vessels, primitives,
  };
}


// --- The three Houses ----------------------------------------------------------------------
// Each collider below has its twin in the era grounds of `WalkGround` (cinematic/flythrough.ts), in the same order and
// with the same numbers. The approaches round the Mount, and the Herodian enclosure of Bayis Sheni, are not part of these specs.

/** An opening in a wall, along its axis. With `to`, the wall goes on above that height. */
interface Opening { readonly a: number; readonly b: number; readonly to?: number }
type Openings = Readonly<Partial<Record<'n' | 's' | 'e' | 'w', readonly Opening[]>>>;
const sorted = (a: number, b: number): [number, number] => (a < b ? [a, b] : [b, a]);

/** Collects primitives. Each method takes the arguments of its twin in `WalkGround`. */
class Plan {
  readonly primitives: SpecPrimitive[] = [];
  private readonly recorders: string[][] = [];

  add<T extends SpecPrimitive>(primitive: T): T {
    this.primitives.push(primitive);
    for (const ids of this.recorders) ids.push(primitive.id);
    return primitive;
  }

  /** The ids of the primitives added by `build`. */
  ids(build: () => void): string[] {
    const ids: string[] = [];
    this.recorders.push(ids);
    try {
      build();
    } finally {
      this.recorders.splice(this.recorders.indexOf(ids), 1);
    }
    return ids;
  }

  /** Ground to walk on, ten amos deep. */
  ground(id: string, sourceId: string, material: string, x0: number, x1: number, z0: number, z1: number, y: number): Slab {
    return this.add({ kind: 'slab', id, sourceId, material, bounds: { x: [x0, x1], y: [-10, y], z: [z0, z1] }, collider: 'walkable' });
  }

  /** A body that nobody stands on. */
  body(id: string, sourceId: string, material: string, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number): Slab {
    return this.add(slab(id, sourceId, material, [x0, x1], [z0, z1], [y0, y1]));
  }

  drum(id: string, sourceId: string, material: string, cx: number, cz: number, r: number, y0: number, y1: number): Colonnade {
    return this.add(columns(id, sourceId, material, [[cx, cz]], r, [y0, y1], 'noFloor'));
  }

  /** An even slope from height `ya` at `a` to `yb` at `b`, held level a tenth of an amah past each end. */
  slope(id: string, sourceId: string, material: string, axis: 'x' | 'z', a: number, b: number, ya: number, yb: number,
    c0: number, c1: number): void {
    this.add({ kind: 'ramp', id, sourceId, material, axis, from: a, to: b, fromY: ya, toY: yb, across: [c0, c1],
      base: Math.min(ya, yb) - 1, collisionEndPadding: 0.1, collider: 'walkable' });
  }

  wall(id: string, sourceId: string, material: string, axis: 'x' | 'z', a0: number, a1: number, c0: number, c1: number,
    y0: number, y1: number, openings: readonly Opening[] = [], options: Pick<Wall, 'collisionOnly'> = {}): Wall {
    const bounds: MeasureBounds = axis === 'x' ? { x: [a0, a1], y: [y0, y1], z: [c0, c1] } : { x: [c0, c1], y: [y0, y1], z: [a0, a1] };
    return this.add({
      kind: 'wall', id, sourceId, material, axis, bounds, collider: 'noFloor', ...options,
      ...(openings.length ? { holes: openings.map(({ a, b, to }) => ({ start: a, end: b, y0, y1: to ?? y1 })) } : {}),
    });
  }

  /** Walls round a rectangle. The thickness grows outwards. */
  ring(id: string, sourceId: string, material: string, x0: number, x1: number, z0: number, z1: number, t: number,
    y0: number, y1: number, { n, s, e, w }: Openings = {}): void {
    this.wall(`${id}-north`, sourceId, material, 'x', x0 - t, x1 + t, z0 - t, z0, y0, y1, n);
    this.wall(`${id}-south`, sourceId, material, 'x', x0 - t, x1 + t, z1, z1 + t, y0, y1, s);
    this.wall(`${id}-west`, sourceId, material, 'z', z0, z1, x0 - t, x0, y0, y1, w);
    this.wall(`${id}-east`, sourceId, material, 'z', z0, z1, x1, x1 + t, y0, y1, e);
  }

  /** A chamber with a four-amah door in one of its long walls. */
  room(id: string, sourceId: string, x0: number, x1: number, z0: number, z1: number, y: number, h: number, door: 'n' | 's'): void {
    const opening = [{ a: (x0 + x1) / 2 - 2, b: (x0 + x1) / 2 + 2, to: y + 9 }];
    this.ring(id, sourceId, 'ashlar', x0 + 0.8, x1 - 0.8, z0 + 0.8, z1 - 0.8, 0.8, y, y + h, door === 'n' ? { n: opening } : { s: opening });
  }

  /** The platform of the Mount, above the approach terrace. */
  mount(y: number): void {
    this.add({ ...slab('mount', 'har_habayis', 'judean', [-250, 250], [-250, 250], [LEVELS.approach, y], 'walkable'), collisionOnly: true });
  }

  /** Steps from each outer gate down to the approach terrace: a landing and an even flight. */
  gateSteps(steps: readonly (readonly [landing: readonly [number, number, number, number], axis: 'x' | 'z', a: number, b: number])[]): void {
    steps.forEach(([[x0, x1, z0, z1], axis, a, b], i) => {
      this.ground(`gate-landing-${i + 1}`, 'outer_gates', 'judean', x0, x1, z0, z1, 0);
      const [c0, c1] = axis === 'x' ? [z0, z1] : [x0, x1];
      this.slope(`gate-steps-${i + 1}`, 'outer_gates', 'judean', axis, a, b, -3.5, 0, c0, c1);
    });
  }

  /** The Menorah (1.2 × 2.1 amos, 3.4 high), the Shulchan (2.1 × 1.16, 2.5 high) and the golden altar (1.1 square, 2.2 high). */
  menorah(id: string, sourceId: string, x: number, z: number, y: number): Slab {
    return this.body(id, sourceId, 'gold', x - 0.6, x + 0.6, z - 1.05, z + 1.05, y, y + 3.4);
  }

  shulchan(id: string, sourceId: string, x: number, z: number, y: number): Slab {
    return this.body(id, sourceId, 'gold', x - 1.05, x + 1.05, z - 0.58, z + 0.58, y, y + 2.5);
  }

  censer(id: string, x: number, y: number): Slab {
    return this.body(id, 'mizbeach_hazahav', 'gold', x - 0.55, x + 0.55, -0.55, 0.55, y, y + 2.2);
  }
}

const zone = (sourceId: string, x: MeasureSpan, z: MeasureSpan, y: MeasureSpan) => ({ sourceId, bounds: { x, y, z } });

function rishonSpec(): HouseEraArchitecturalSpec {
  const { innerCourt: ic, outerCourt: oc, house: h, altar: [ax], sea, pillarX, rowsX, rowsZ, shulchanRowsZ, vesselsX, menorahZ, shulchanZ, incenseX } =
    ERA_LAYOUT.bayis_rishon;
  const [court, floor] = [0.06, 0.08];
  const plan = new Plan();
  const house = 'rishon_sanctuary_yatzia';
  plan.mount(0);
  // Outer gate steps from the plateau (y = 0) down to the approach terrace (y = -3.5).
  plan.gateSteps([
    [[249.5, 253.0, -8.5, 8.5], 'x', 260.8, 253.0], [[-8.5, 8.5, 249.5, 253.0], 'z', 260.8, 253.0],
    [[14.5, 25.5, -253.0, -249.5], 'z', -260.8, -253.0], [[-253.0, -249.5, -5.5, 5.5], 'x', -260.8, -253.0],
  ]);
  plan.ground('outer-court-floor', 'har_habayis', 'fieldstone', oc.x0 - 4, oc.x1 + 4, oc.z0 - 4, oc.z1 + 4, 0.03);
  plan.ground('inner-court-floor', 'azarah', 'ashlar', ic.x0 - 3, ic.x1 + 3, ic.z0 - 3, ic.z1 + 3, court);
  plan.ring('outer-wall', 'outer_wall', 'judean', oc.x0, oc.x1, oc.z0, oc.z1, 4, 0, 8.4, { e: [{ a: -8, b: 8, to: 7.5 }] });
  plan.ring('inner-wall', 'azarah', 'judean', ic.x0, ic.x1, ic.z0, ic.z1, 3, 0, 6.9, { e: [{ a: -5, b: 5, to: 6 }] });
  // The House with the Yatzi'a round it, then its rooms from the east.
  plan.body('house-north', house, 'judean', h.x0 - 7, -58, -16, -10, 0, 30);
  plan.body('house-south', house, 'judean', h.x0 - 7, -58, 10, 16, 0, 30);
  plan.body('yatzia-south', house, 'judean', h.x0 - 7, h.x1, 16, 23, 0, 15);
  plan.body('yatzia-north', house, 'judean', h.x0 - 7, h.x1, -23, -16, 0, 15);
  plan.body('house-west', house, 'judean', h.x0 - 7, -134, -10, 10, 0, 30);
  plan.wall('heichal-gate', 'heichal_doors', 'judean', 'z', -10, 10, -74, h.x1, 0, 30, [{ a: -5, b: 5, to: 20 }]);
  // The Amah Traksin: a one-amah wall with its doorway, to the Devir's height. The Devir is 20 amos and the Heichal, with the
  // wall's amah, 40 (Melachim I 6:16–20). Its collision envelope is the thicker legacy wall with a narrower door.
  plan.add({
    kind: 'wall', id: 'amah-traksin', sourceId: 'kodesh_hakodashim', material: 'gold', axis: 'z', collider: 'none',
    bounds: { x: [-114, -113], y: [0, 20], z: [-10, 10] }, holes: [{ start: -3, end: 3, y0: 0, y1: 10 }],
  });
  plan.wall('amah-traksin-envelope', 'kodesh_hakodashim', 'gold', 'z', -10, 10, -114.5, -112.9, 0, 30,
    [{ a: -2.1, b: 2.1, to: 10 }], { collisionOnly: true });
  // Olivewood doors of the Devir, overlaid with gold, folded back against the wall in two panels each (Melachim I 6:31–32).
  const doors = plan.ids(() => {
    for (const s of sides) {
      plan.add(slab(`devir-door-${sideName(s)}-inner`, 'kodesh_hakodashim', 'gold', [-113, -112.95], mirrored(s, 3.02, 4.52), [floor, 9.98], 'none'));
      plan.add(slab(`devir-door-${sideName(s)}-outer`, 'kodesh_hakodashim', 'gold', [-112.95, -112.9], mirrored(s, 4.52, 6.02), [floor, 9.98], 'none'));
    }
  });
  plan.ground('ulam-floor', 'ulam', 'ashlar', h.x1, -57, -10, 10, 0.12);
  plan.ground('house-floor', 'heichal', 'gold', -134, h.x1, -10, 10, floor);
  for (const z of [-7.6, 7.6]) plan.drum(`pillar-${z < 0 ? 'boaz' : 'yachin'}`, 'rishon_yachin_boaz', 'bronze', pillarX, z, 2.6, 0, 23);
  // Ten Menoros in the south and ten Shulchanos in the north, with those of Moshe between them. Menachos 98b–99a.
  const menoros: string[] = [];
  const shulchanos: string[] = [];
  for (const [j, z] of rowsZ.entries()) {
    for (const [i, x] of rowsX.entries()) {
      menoros.push(plan.menorah(`menorah-${j * rowsX.length + i + 1}`, 'rishon_ten_menoros_shulchanos', x, z, floor).id);
    }
  }
  for (const [j, z] of shulchanRowsZ.entries()) {
    for (const [i, x] of rowsX.entries()) {
      shulchanos.push(plan.shulchan(`shulchan-${j * rowsX.length + i + 1}`, 'rishon_ten_menoros_shulchanos', x, z, floor).id);
    }
  }
  menoros.push(plan.menorah('menorah-moshe', 'menorah', vesselsX, menorahZ, floor).id);
  shulchanos.push(plan.shulchan('shulchan-moshe', 'shulchan', vesselsX, shulchanZ, floor).id);
  const censer = plan.censer('mizbeach-hazahav', incenseX, floor);
  const aron = plan.body('aron', 'aron_habris', 'gold', -124.9, -123.1, -1.4, 1.4, floor, 3);
  const keruvim = plan.ids(() => {
    for (const z of [-5, 5]) plan.drum(`keruv-${z < 0 ? 'north' : 'south'}`, 'solomon_cheruvim', 'gold', -126, z, 1.2, floor, 10);
  });
  const altar = plan.ids(() => {
    // Rabbi Yose (Middos 3:1): whole stones that step in from 28 × 28 to the 20 × 20 of the pyre in II Divrei HaYamim 4:1.
    const source = 'rishon_bronze_altar';
    for (const [id, half, y] of [['yesod', 14, 1], ['sovev', 13, 6], ['keranos', 12, 9], ['maarachah', 10, 9.05]] as const) {
      plan.ground(`altar-${id}`, source, 'altar', ax - half, ax + half, -half, half, y);
    }
    plan.slope('altar-ramp', source, 'altar', 'z', 44, 14, 0, 9, ax - 5, ax + 5);
    plan.ground('altar-ramp-head', source, 'altar', ax - 5, ax + 5, 12, 14, 9);
    plan.drum('altar-fire', source, 'altar', ax, 2.2, 5, 9.05, 12);
    plan.drum('altar-ash', source, 'altar', ax, -6.6, 1.7, 9.05, 11);
    for (const x of [-11.5, 11.5]) for (const z of [-11.5, 11.5]) {
      plan.body(`altar-keren-${x}-${z}`, source, 'altar', ax + x - 0.5, ax + x + 0.5, z - 0.5, z + 0.5, 9, 10);
    }
  });
  const yam = plan.drum('yam-shel-shlomo', 'rishon_yam_shel_shlomo', 'bronze', sea[0], sea[2], 6.1, 0, 8.4);
  const mechonos = plan.ids(() => {
    for (const z of [-28, 28]) for (const x of [-100, -85, -70, -55, -40]) {
      plan.body(`mechonah-${x}-${z}`, 'rishon_ten_mechonot', 'bronze', x - 2.4, x + 2.4, z - 2.5, z + 2.5, 0, 4);
    }
  });
  for (const [a, b] of [[-20.5, -7.5], [7.5, 20.5]] as const) {
    plan.slope(`east-platform-steps-${a}`, 'azarah', 'judean', 'x', 16.3, 18.1, 0, 1.53, a, b);
    plan.ground(`east-platform-${a}`, 'azarah', 'judean', 18.1, 21.8, a, b, 1.53);
  }

  const courts: EraCourt[] = [
    { key: 'outer', ...zone('har_habayis', [oc.x0, oc.x1], [oc.z0, oc.z1], [0, 8.4]), level: 0.03 },
    { key: 'inner', ...zone('azarah', [ic.x0, ic.x1], [ic.z0, ic.z1], [0, 6.9]), level: court },
  ];
  return {
    id: 'bayis_rishon', datum: ERA_LAYOUT.sacredPoint, primitives: plan.primitives, courts,
    house: {
      ...zone(house, [h.x0 - 7, -58], [-23, 23], [0, h.height]), floor,
      ulam: zone('ulam', [h.x1, -58], [-10, 10], [0.12, h.height]),
      heichal: zone('heichal', [-113, -74], [-10, 10], [floor, h.height]),
      devir: zone('kodesh_hakodashim', [-134, -114], [-10, 10], [floor, floor + 20]),
    },
    partition: {
      kind: 'amah-traksin-wall', ...zone('kodesh_hakodashim', [-114, -113], [-10, 10], [0, 20]),
      doors: { primitiveIds: doors, leaves: 2, wood: 'olive' },
    },
    altar: { sourceId: 'rishon_bronze_altar', at: [ax, 0, 0], size: [28, 10, 28], topY: 9.05, construction: 'stone', primitiveIds: altar },
    vessels: {
      menoros: { sourceId: 'rishon_ten_menoros_shulchanos', at: [vesselsX, floor, menorahZ], primitiveIds: menoros },
      shulchanos: { sourceId: 'rishon_ten_menoros_shulchanos', at: [vesselsX, floor, shulchanZ], primitiveIds: shulchanos },
      mizbeachHaZahav: { sourceId: 'mizbeach_hazahav', at: [incenseX, floor, 0], primitiveIds: [censer.id] },
      aron: { sourceId: 'aron_habris', at: [-124, floor, 0], primitiveIds: [aron.id] },
      keruvim: { sourceId: 'solomon_cheruvim', at: [-126, floor, 0], primitiveIds: keruvim },
    },
    yamShelShlomo: { sourceId: 'rishon_yam_shel_shlomo', at: sea, primitiveIds: [yam.id] },
    places: { mechonos: { sourceId: 'rishon_ten_mechonot', primitiveIds: mechonos } },
    clearances: [
      { id: 'devir-doorway', bounds: { x: [-114.6, -112.8], y: [floor + 0.2, 9.8], z: [-2, 2] } },
      { id: 'heichal-doorway', bounds: { x: [-74.1, -67.9], y: [0.3, 19.8], z: [-4.9, 4.9] } },
    ],
  };
}

const clamp = (value: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, value));
const sideName = (s: -1 | 1) => (s < 0 ? 'north' : 'south');

/** A way through the Soreg, ten amos wide like the gate behind it, as `SOREG_PORTALS` of the walking ground has it. */
const portal = (middle: number): readonly [number, number] => [middle - 5, middle + 5];
type SoregAccess = Readonly<Record<'eastAccess' | 'northAccess' | 'southAccess', readonly (readonly [number, number])[]>>;

/** The Soreg, ten tefachim high, with its posts centred on the line. Its entrances are deliberate: each stands before a gate. */
function soregSides(plan: Plan, x0: number, x1: number, z: number, post: number, access: SoregAccess): string[] {
  const d = post / 2;
  const gaps = (spans: SoregAccess['eastAccess']) => spans.map(([a, b]) => ({ a, b }));
  return plan.ids(() => plan.ring('soreg', 'sheni_soreg_chel', 'cedar', x0 + d, x1 - d, -z + d, z - d, post, 0, 10 / 6,
    { n: gaps(access.northAccess), s: gaps(access.southAccess), e: gaps(access.eastAccess) }));
}

/** Half a round threshing floor of fifteen half-amah steps, with a six-amah top landing (Middos 2:5). */
function nikanorSteps(plan: Plan, east: number, floor: number): string {
  const treads = Array.from({ length: 15 }, (_, j) => ({ radius: 6.05 + 0.5 * j, top: floor + 7.5 - 0.5 * j }));
  return plan.add<Stairs>({
    kind: 'stairs', id: 'fifteen-steps', sourceId: 'sheni_nikanor_fifteen_steps', material: 'judean', collider: 'walkable',
    layout: { shape: 'semicircular', center: [east, 0], base: 0, treads },
  }).id;
}

/** Twelve half-amah steps east of the Ulam with their landings (Middos 3:6), all 24 amos wide. The Kiyor stands south of them. */
function ulamFlights(plan: Plan, front: number, base: number): string[] {
  const ends = SECOND_TEMPLE_TREADS.reduce<number[]>((at, depth) => [...at, at[at.length - 1]! + depth], [front]);
  return [plan.add<Stairs>({
    kind: 'stairs', id: 'ulam-steps', sourceId: 'ulam_steps', material: 'judean', collider: 'walkable',
    layout: {
      shape: 'straight', axis: 'x', from: ends[0]!, to: ends[SECOND_TEMPLE_TREADS.length]!, across: [-12, 12], base: -10,
      depths: SECOND_TEMPLE_TREADS, tops: Array.from({ length: SECOND_TEMPLE_TREADS.length }, (_, i) => base + (12 - i) / 2),
    },
  }).id];
}

/** The columns of the G'zuztra in three runs, leaving the gates and corner chambers clear. */
function galleryColumns(plan: Plan, x0: number, x1: number, half: number, floor: number): string[] {
  return plan.ids(() => {
    for (const side of [-1, 0, 1]) {
      const length = (side ? x1 - x0 : 2 * half) - 80;
      const n = Math.round(length / 7);
      for (let i = 0; i <= n; i++) {
        const u = clamp(i * length / n, 1, length - 1);
        if (Math.abs(u - length / 2) < 6) continue;
        const x = side ? x0 + 40 + u : x1 - 6.85;
        const z = side ? side * (half - 6.85) : u - length / 2;
        plan.drum(`gzuztra-${side}-${i}`, 'sheni_ezras_nashim', 'judean', x, z, 0.5, floor, floor + 11.25);
      }
    }
  });
}

/**
 * The altar of 32 × 32 with its Yesod, Sovev, Kevesh and two Keveshim Ketanim, the fires on top, the horns and the tables
 * and posts in the north. Its heights are those of the Third model, measured up from the Kohanim's floor.
 */
function secondTempleAltar(plan: Plan, [ax, ay]: Vec3, topY: number, heaps: readonly Vec3[]): string[] {
  const source = 'mizbeach_haolah';
  const scaleY = (topY - ay) / (MIZBEACH_HAOLAH.topY - LEVELS.inner);
  const toY = (y: number) => ay + (y - LEVELS.inner) * scaleY;
  const sHalf = MIZBEACH_HAOLAH.sovev.x[1];
  const tHalf = MIZBEACH_HAOLAH.top.x[1];
  const kHalf = tHalf - 0.5;
  const [head, foot] = [KEVESH.head[2], KEVESH.foot[2]];
  return plan.ids(() => {
    plan.ground('altar-yesod', source, 'altar', ax - 16, ax + 16, -16, 16, ay + 0.85);
    plan.ground('altar-sovev', source, 'altar', ax - sHalf, ax + sHalf, -sHalf, sHalf, ay + 5.94);
    plan.ground('altar-top', source, 'altar', ax - tHalf, ax + tHalf, -tHalf, tHalf, topY);
    plan.add({
      kind: 'ramp', id: 'kevesh', sourceId: 'kevesh', material: 'altar', axis: 'z', from: head, to: foot,
      fromY: toY(rampY(head)), toY: toY(rampY(foot)), across: [ax - KEVESH.width / 2 - 0.15, ax + KEVESH.width / 2 + 0.15],
      base: ay, collisionEndPadding: 0.12, collider: 'walkable',
    });
    for (const r of KEVESH.sideRamps) {
      plan.add({
        kind: 'branchRamp', id: `kevesh-katan-${r.to}`, sourceId: 'keveshim_ktanim', material: 'altar', collider: 'walkable',
        foot: [r.foot[0] + ax, toY(r.foot[1]), r.foot[2]], head: [r.head[0] + ax, toY(r.head[1]), r.head[2]],
        width: r.width, base: ay, junctionPad: 0.45, mainFootZ: foot,
      });
    }
    heaps.forEach(([x, z, r], i) => plan.drum(`maarachah-${i + 1}`, source, 'altar', ax + x, z, r, topY, topY + 3));
    for (const x of [-kHalf, kHalf]) for (const z of [-kHalf, kHalf]) {
      plan.body(`keren-${x.toFixed(2)}-${z.toFixed(2)}`, source, 'altar', ax + x - 0.5, ax + x + 0.5, z - 0.5, z + 0.5, topY, topY + 1.2);
    }
    const service: readonly (readonly [string, readonly Item[]])[] = [
      ['kevesh', KEVESH.tables], ['beis_hamitbachayim', BEIS_HAMITBACHAYIM.tables], ['beis_hamitbachayim', BEIS_HAMITBACHAYIM.nanasim],
    ];
    service.forEach(([sourceId, items], k) => items.forEach(({ position: [x, y, z], size: [w, h, d] }, i) => {
      const base = y + ay - LEVELS.inner;
      plan.body(`service-${k + 1}-${i + 1}`, sourceId, 'judean', ax + x - w / 2, ax + x + w / 2, z - d / 2, z + d / 2, base, base + h);
    }));
  });
}

/** The House of Bayis Sheni from the Ulam inward: its rooms, the double Parochos and the vessels. */
function secondTempleSanctum(plan: Plan, floor: number, top: number, menorahStep: readonly [number, number], menorahSource = 'menorah') {
  const { ulam } = ERA_LAYOUT.bayis_sheni.levels;
  // Opposite-folded double Parochos (Amah Traksin, Yoma 5:1): the outer one open in the south (+Z), the inner one in the north (-Z).
  const outer = plan.add({ kind: 'drape', id: 'paroches-outer', sourceId: 'paroches', material: 'tapestry', collider: 'noFloor',
    bounds: { x: [-113.05, -112.88], y: [ulam, top], z: [-10, 6.2] } }).id;
  const inner = plan.add({ kind: 'drape', id: 'paroches-inner', sourceId: 'paroches', material: 'tapestry', collider: 'noFloor',
    bounds: { x: [-114.12, -113.95], y: [ulam, top], z: [-6.2, 10] } }).id;
  const { menorahZ, shulchanZ } = ERA_LAYOUT.bayis_sheni;
  const menorah = plan.body('menorah', menorahSource, 'gold', -100.5, -99.5, menorahZ - 1, menorahZ + 1, floor, 26).id;
  // The stone with three steps, as wide as the 2-amah Menorah. The Kohen stands on its top (Beis HaBechirah 3:11).
  plan.body('menorah-step', 'menorah', 'judean', menorahStep[0], menorahStep[1], menorahZ - 1, menorahZ + 1, floor, floor + 0.9);
  // Two tables in the Ulam, of marble on the way in and of gold on the way out (Menachos 11:7, Beis HaBechirah 3:16).
  const tables = plan.ids(() => {
    plan.body('ulam-table-marble', 'ulam_tables', 'ashlar', -65, -63, -7.5, -6.5, ulam, ulam + 1.5);
    plan.body('ulam-table-gold', 'ulam_tables', 'gold', -63, -61, 6.5, 7.5, ulam, ulam + 1.5);
  });
  const shulchan = plan.body('shulchan', 'shulchan', 'gold', -101.05, -98.95, shulchanZ - 0.58, shulchanZ + 0.58, floor, 25).id;
  const censer = plan.body('mizbeach-hazahav', 'mizbeach_hazahav', 'gold', -95.55, -94.45, -0.55, 0.55, floor, 24.3).id;
  // The Devir is empty but for the Even HaShtiyah, three fingerbreadths high (Yoma 5:2). Its 3 × 3 footprint is illustrative.
  const height = { v: 3, unit: 'etzba' } as const;
  const stone = plan.add({
    ...slab('even-hashtiyah', 'even_hashtiyah', 'stone', [-125.5, -122.5], [-1.5, 1.5], [floor, floor + toCanonicalAmos(height)], 'none'),
  }).id;
  return {
    partition: {
      kind: 'double-paroches' as const, ...zone('paroches', [-114.12, -112.88], [-10, 10], [ulam, top]),
      outer: { x: -113, open: 1 as const, primitiveIds: [outer] },
      inner: { x: -114, open: -1 as const, primitiveIds: [inner] },
    },
    vessels: {
      menoros: { sourceId: menorahSource, at: [-100, floor, menorahZ] as const, primitiveIds: [menorah] },
      shulchanos: { sourceId: 'shulchan', at: [-100, floor, shulchanZ] as const, primitiveIds: [shulchan] },
      mizbeachHaZahav: { sourceId: 'mizbeach_hazahav', at: [-95, floor, 0] as const, primitiveIds: [censer] },
    },
    evenHaShtiyah: { sourceId: 'even_hashtiyah', at: ERA_LAYOUT.bayis_sheni.stone, height, primitiveIds: [stone] },
    ulamTables: { sourceId: 'ulam_tables', primitiveIds: tables },
  };
}

function secondTempleCourts(cheil: boolean): EraCourt[] {
  const { azarah: az, nashim: nz, levels: lv } = ERA_LAYOUT.bayis_sheni;
  const half = az.halfWidth;
  const out = half + 3;
  const [w0, w1] = [az.x0 - 3, nz.x1 + 3];
  return [
    ...(cheil ? [{ key: 'cheil' as const, ...zone('sheni_soreg_chel', [w0 - 6, w1 + 6], [-out - 6, out + 6], [lv.chel, lv.nashim]), level: lv.chel }] : []),
    { key: 'ezrasNashim', ...zone('sheni_ezras_nashim', [nz.x0, nz.x1], [-half, half], [lv.nashim, lv.nashim + 14]), level: lv.nashim },
    { key: 'ezrasYisrael', ...zone('azarah', [14, az.x1], [-half, half], [lv.yisrael, lv.yisrael + 16]), level: lv.yisrael },
    { key: 'ezrasKohanim', ...zone('azarah', [az.x0, 10], [-half, half], [lv.kohanim, lv.kohanim + 14]), level: lv.kohanim },
  ];
}

const sanctumZones = (sourceId: string, house: MeasureSpan, halfWidth: number, height: number, ulamHalf: number, roomHeight = 40) => {
  const { levels: lv } = ERA_LAYOUT.bayis_sheni;
  const floor = lv.ulam + 0.08;
  return {
    ...zone(sourceId, house, [-halfWidth, halfWidth], [lv.kohanim, lv.kohanim + height]), floor,
    ulam: zone('ulam', [-67, -56], [-ulamHalf, ulamHalf], [lv.ulam, lv.ulam + roomHeight]),
    heichal: zone('heichal', [-113, -73], [-10, 10], [floor, lv.ulam + roomHeight]),
    devir: zone('sheni_empty_devir', [-134, -114], [-10, 10], [floor, lv.ulam + roomHeight]),
  };
};

function ezraSpec(): HouseEraArchitecturalSpec {
  const { azarah: az, nashim: nz, levels: lv, house: h, altar, altarTopY, kiyor: [kx, ky, kz] } = ERA_LAYOUT.bayis_sheni_ezra;
  const half = az.halfWidth;
  const out = half + 3;
  const [w0, w1] = [az.x0 - 3, nz.x1 + 3];
  const [nashim, yisrael, court, hall, floor] = [lv.nashim + 0.04, lv.yisrael + 0.04, lv.kohanim + 0.04, lv.ulam + 0.05, lv.ulam + 0.08];
  const [portico0, portico1] = [nz.x0 + 14, nz.x1 - 6];
  const plan = new Plan();
  plan.mount(0.04);
  const gateway = portal((nz.x0 + nz.x1) / 2);
  const access: SoregAccess = { eastAccess: [portal(0)], northAccess: [gateway], southAccess: [gateway] };
  const soreg = soregSides(plan, w0 - 9, w1 + 14, out + 9, 0.28, access);
  // Outer gate steps from Ezra's Mount gates (y = 0) down to the approach terrace (y = -3.5).
  plan.gateSteps([
    [[249, 253.5, -8, 8], 'x', 261.3, 253.5], [[-28, -12, 249, 255], 'z', 262.8, 255], [[12, 28, 249, 255], 'z', 262.8, 255],
    [[-7.6, 7.6, -253.5, -249], 'z', -261.3, -253.5], [[-255, -249, -8, 8], 'x', -262.8, -255],
  ]);
  plan.slope('nashim-approach', 'sheni_ezras_nashim', 'judean', 'x', w1 + 6, w1, 0, nashim, -12, 12);
  // Ezras Nashim with its gate, and the shelters along the north and the south.
  plan.ground('ezras-nashim-floor', 'sheni_ezras_nashim', 'ashlar', nz.x0, w1, -out, out, nashim);
  for (const s of sides) {
    const name = sideName(s);
    plan.wall(`nashim-wall-${name}`, 'sheni_ezras_nashim', 'judean', 'x', nz.x0, w1, ...sorted(s * half, s * out), 0, 20);
    for (let i = 0; i < 15; i++) {
      plan.drum(`nashim-portico-${name}-${i + 1}`, 'sheni_ezras_nashim', 'cedar', portico0 + ((portico1 - portico0) * i) / 14, s * (half - 8), 0.65, nashim, 14.5);
    }
    plan.body(`nashim-portico-back-${name}`, 'sheni_ezras_nashim', 'judean', portico0, portico1, ...sorted(s * (half - 1.1), s * half), nashim, 7);
    plan.body(`nashim-gate-jamb-${name}`, 'sheni_ezras_nashim', 'judean', w1 - 5.4, w1 - 0.4, s * 4.8 - 0.2, s * 4.8 + 0.2, nashim, 18);
    plan.body(`nikanor-jamb-${name}`, 'sheni_nikanor_doors', 'judean', nz.x0 - 5.4, nz.x0 - 0.4, s * 4.8 - 0.2, s * 4.8 + 0.2, yisrael, 25.5);
  }
  plan.wall('nashim-east-gate', 'sheni_ezras_nashim', 'judean', 'z', -half, half, nz.x1, w1, 0, 20, [{ a: -5, b: 5, to: 18 }]);
  const fifteen = nikanorSteps(plan, nz.x0, lv.nashim);
  const nikanor = plan.wall('shaar-nikanor', 'sheni_nikanor_doors', 'judean', 'z', -out, out, az.x1, nz.x0, 0, 29.5, [{ a: -5, b: 5, to: 25.5 }]).id;
  plan.ground('ezras-yisrael-floor', 'azarah', 'ashlar', 14, nz.x0, -out, out, yisrael);
  // A rise of an amah, and three of half an amah with treads of half an amah (Beis HaBechirah 6:3). The top one joins the court at x = 12.
  plan.slope('duchan', 'duchan', 'judean', 'x', 14, 12, yisrael, court, -half, half);
  plan.ground('ezras-kohanim-floor', 'azarah', 'ashlar', w0, 12, -out, out, court);
  plan.wall('azarah-west', 'azarah', 'judean', 'z', -half, half, w0, az.x0, 0, 30);
  plan.wall('azarah-north', 'azarah', 'judean', 'x', w0, az.x1, -out, -half, 0, 30);
  // Open Sha'ar HaMayim portal at x = -20 (matching buildEzra in templeEras.ts; Sukkah 4:9, Middos 1:4 / 2:6).
  plan.wall('azarah-south', 'azarah', 'judean', 'x', w0, az.x1, half, out, 0, 30, [{ a: -25, b: -15, to: lv.kohanim + 10.5 }]);
  // Closed cedar leaves and projecting jambs before the solid side walls: three gates north and three south.
  const gates = (s: -1 | 1) => plan.ids(() => {
    for (const x of [-64, -39, -14]) {
      plan.body(`side-gate-${sideName(s)}-${-x}`, 'inner_gates', 'cedar', x - 4.8, x + 4.8,
        s * (half - 0.225) - 0.225, s * (half - 0.225) + 0.225, court, court + 9.5);
    }
  });
  const sideGates = { north: { primitiveIds: gates(-1) }, south: { primitiveIds: gates(1) }, sourceId: 'inner_gates' };
  for (const x of [-158, -134]) {
    plan.room(`lishkah-north-${-x}`, 'kohanim_chambers', x, x + 20, -half, -half + 12, lv.kohanim, 10.6, 's');
    plan.room(`lishkah-south-${-x}`, 'kohanim_chambers', x, x + 20, half - 12, half, lv.kohanim, 10.6, 'n');
  }
  const altarIds = secondTempleAltar(plan, altar, altarTopY, [[2, 4.9, 4], [-1, -3.4, 2.2]]);
  const kiyor = plan.drum('kiyor', 'kiyor', 'bronze', kx, kz, 2.2, ky, 18.8).id;
  // Cedar and stone for the builders.
  plan.body('builders-cedar', 'ezra_stone_timber_courses', 'cedar', -74, -58, 51, 57.5, court, 19.5);
  plan.body('builders-stone', 'ezra_stone_timber_courses', 'judean', -92.4, -81.6, 51.7, 56.3, court, 20.3);
  // Twelve steps to the Ulam, and the rooms of the House.
  const ulamSteps = ulamFlights(plan, h.x1, lv.kohanim);
  plan.ground('ulam-floor', 'ulam', 'ashlar', -73, h.x1, -h.halfWidth, h.halfWidth, hall);
  plan.ground('house-floor', 'heichal', 'gold', h.x0, -73, -h.halfWidth, h.halfWidth, floor);
  plan.wall('ulam-facade', 'sanctuary_facade', 'judean', 'z', -30.6, 30.6, -56, h.x1, lv.kohanim, 76, [{ a: -7, b: 7, to: 46.6 }]);
  for (const s of sides) {
    plan.body(`ulam-side-${sideName(s)}`, 'ezra_sixty_sanctuary', 'judean', -73, -56, ...sorted(s * 22, s * 30.6), lv.kohanim, 76);
    plan.body(`heichal-side-${sideName(s)}`, 'ezra_sixty_sanctuary', 'judean', h.x0 - 0.6, -73, ...sorted(s * 9.7, s * 30.6), lv.kohanim, 76);
  }
  plan.wall('heichal-gate', 'heichal_doors', 'judean', 'z', -22, 22, -73, -67, lv.ulam, 76, [{ a: -5, b: 5, to: 42 }]);
  plan.body('heichal-west', 'ezra_sixty_sanctuary', 'judean', h.x0 - 0.6, -133.8, -10, 10, lv.kohanim, 76);
  const sanctum = secondTempleSanctum(plan, floor, 52, [-102.5, -100.5], 'ezra_hasmonean_menorah');

  return {
    id: 'bayis_sheni_ezra', datum: ERA_LAYOUT.sacredPoint, primitives: plan.primitives, courts: secondTempleCourts(false),
    house: sanctumZones('ezra_sixty_sanctuary', [h.x0 - 0.6, h.x1], h.halfWidth, h.height, 22, 30),
    partition: sanctum.partition,
    altar: { sourceId: 'ezra_altar_expansion', at: altar, size: [32, altarTopY - altar[1], 32], topY: altarTopY, construction: 'stone', primitiveIds: altarIds },
    kiyor: { sourceId: 'kiyor', at: [kx, ky, kz], primitiveIds: [kiyor] },
    vessels: sanctum.vessels,
    evenHaShtiyah: sanctum.evenHaShtiyah,
    soreg: {
      ...zone('sheni_soreg_chel', [w0 - 9, w1 + 14], [-out - 9, out + 9], [0, 10 / 6]), ...access, primitiveIds: soreg,
      // The Greeks had not yet breached it.
      breaches: { primitiveIds: [], repaired: false },
    },
    fifteenSteps: { sourceId: 'sheni_nikanor_fifteen_steps', from: lv.nashim, to: lv.yisrael, count: 15, primitiveIds: [fifteen] },
    duchan: { sourceId: 'duchan', from: lv.yisrael, to: lv.kohanim, primitiveIds: ['duchan'] },
    ulamSteps: { sourceId: 'ulam_steps', from: lv.kohanim, to: lv.ulam, depths: SECOND_TEMPLE_TREADS, primitiveIds: ulamSteps },
    sideGates,
    places: { shaarNikanor: { sourceId: 'sheni_nikanor_doors', primitiveIds: [nikanor] }, ulamTables: sanctum.ulamTables },
    clearances: [
      { id: 'paroches-outer-passage', bounds: { x: [-113.1, -112.8], y: [floor + 0.2, floor + 6], z: [6.3, 9.6] } },
      { id: 'paroches-inner-passage', bounds: { x: [-114.2, -113.9], y: [floor + 0.2, floor + 6], z: [-9.6, -6.3] } },
      { id: 'nikanor-gateway', bounds: { x: [25.1, 27.9], y: [lv.yisrael + 0.2, 25.4], z: [-4.5, 4.5] } },
    ],
  };
}

/**
 * Herod's House round the Heichal (Middos 4:3–5): the Ta'im on three floors in the north, south and west, the Mesibah
 * that climbs the north to the Aliyah, and the Aliyah itself. Ground-floor walls stand to the underside of its ceiling.
 */
function herodianHouse(plan: Plan) {
  const { levels: { ulam: u }, mesibah: { startX, endX, z0, z1, aliyahY } } = ERA_LAYOUT.bayis_sheni;
  const source = 'taim_side_chambers';
  const ceiling = aliyahY - 5; // the ceiling is five amos thick
  const high = aliyahY + 40; // the Aliyah is forty amos high
  const doorAt = (centre: number, y: number): Opening => ({ a: centre - 1.25, b: centre + 1.25, to: y + 6 });
  const along = (side: number, a: number, b: number): [number, number] => (side < 0 ? [-b, -a] : [a, b]);
  const partitions = { north: [] as string[], south: [] as string[], west: [] as string[] };
  const wickets = { north: [] as string[], south: [] as string[] };
  for (const side of sides) {
    const name = sideName(side);
    const [in0, in1] = along(side, 10, 17);
    const [mid0, mid1] = along(side, 22, 27);
    // The wall of the Heichal and the wall of the rooms. The north-east room has a door in each, at x = -76.
    const heichalWall = plan.wall(`taim-inner-${name}`, source, 'judean', 'x', -140, -73, in0, in1, u, ceiling, side < 0 ? [doorAt(-76, u)] : []).id;
    if (side < 0) wickets.north.push(heichalWall);
    plan.wall(`taim-outer-${name}`, source, 'judean', 'x', -146, -73, mid0, mid1, u, ceiling, side < 0 ? [doorAt(-76, u)] : []);
    plan.body(`taim-wall-${name}`, source, 'judean', -151, -73, ...along(side, 30, 35), u, ceiling);
    plan.body(`taim-corner-${name}`, source, 'judean', -151, -146, ...along(side, 22, 30), u, ceiling);
    // Partitions between the rooms, each with a door at 19.5 amos from the axis.
    for (let i = 0; i < 5; i++) {
      const x = -139 + i * 13.2;
      const door = side * 19.5;
      partitions[name].push(plan.wall(`taim-partition-${name}-${i + 1}`, source, 'judean', 'z', ...along(side, 17, 22),
        i ? x - 0.45 : -140, i ? x + 0.45 : -139, u, ceiling, [{ a: door - 1.25, b: door + 1.25, to: u + 6 }]).id);
    }
    plan.body(`aliyah-wall-${name}`, source, 'judean', -146, -73, ...along(side, 30, 35), aliyahY, high);
  }
  // The cells behind the Devir, three rooms on each floor, with a door in each partition.
  plan.body('taim-west-wall', source, 'judean', -151, -145, -22, 22, u, ceiling);
  plan.body('devir-west-wall', 'sheni_empty_devir', 'judean', -140, -134, -10, 10, u, ceiling);
  for (const i of [1, 2]) {
    const z = -22 + (i * 44) / 3;
    partitions.west.push(plan.wall(`taim-partition-west-${i}`, source, 'judean', 'x', -145, -140, z - 0.45, z + 0.45, u, ceiling, [doorAt(-142.5, u)]).id);
  }
  // The wall of the Ulam, with its gate and a pishpesh into the room at each side.
  const ulamWall = plan.wall('ulam-inner-wall', 'ulam', 'judean', 'z', -45, 45, -73, -67, u, ceiling,
    [{ a: -20.25, b: -17.75, to: u + 6 }, { a: -5, b: 5, to: u + 20 }, { a: 17.75, b: 20.25, to: u + 6 }]).id;
  wickets.north.push(ulamWall);
  // The southern pishpesh stays shut: no man ever entered it (Middos 4:2, Yechezkel 44:2). Its gold leaf, and the solid it keeps.
  wickets.south.push(
    ulamWall,
    plan.add({ ...slab('pishpesh-south-seal', 'ulam', 'gold', [-73, -67], [17.75, 20.25], [u, u + 6]), collisionOnly: true }).id,
    plan.add(slab('pishpesh-south-leaf', 'ulam', 'gold', [-67.6, -67.25], [17.75, 20.25], [u, u + 6], 'none')).id,
  );
  plan.body('aliyah-east-wall', 'ulam', 'judean', -73, -67, -50, 50, aliyahY, high);
  // The Mesibah climbs from the north-east room, west along the north: ninety treads, one every 0.7 amah.
  const mesibah = plan.ids(() => plan.slope('mesibah', source, 'judean', 'x', startX, endX, u, aliyahY, z0, z1));
  // The Aliyah: the west end, the blocks beside the Mesibah and the south passage, and the door at x = -85 into the room.
  plan.body('aliyah-west', source, 'judean', -151, -146, -35, 35, aliyahY, high);
  plan.body('aliyah-north-block', source, 'judean', -141, -73, -27, -10, aliyahY, high);
  plan.body('aliyah-devir-block', source, 'judean', -141, -134, -10, 10, aliyahY, high);
  plan.wall('aliyah-south-wall', source, 'judean', 'x', -141, -73, 10, 27, aliyahY, high, [doorAt(-85, aliyahY)]);
  // Its floor, with the openings over the Devir through which workmen were let down in boxes (Middos 4:5).
  const aliyah = plan.ids(() => {
    plan.add({
      ...slab('aliyah-floor', source, 'cedar', [-134, -73], [-10, 10], [ceiling, aliyahY], 'walkable'),
      openings: [{ x: [-125.3, -122.7], z: [-6.3, -3.7] }, { x: [-125.3, -122.7], z: [3.7, 6.3] }],
    });
    plan.add(slab('aliyah-door-floor', source, 'cedar', [-86.25, -83.75], [10, 27], [ceiling, aliyahY], 'walkable'));
    plan.add(slab('aliyah-south-passage', source, 'cedar', [-146, -73], [27, 30], [ceiling, aliyahY], 'walkable'));
    plan.add(slab('aliyah-west-passage', source, 'cedar', [-146, -141], [-30, 30], [ceiling, aliyahY], 'walkable'));
  });
  const clearances: NonNullable<HouseEraArchitecturalSpec['clearances']> = [
    { id: 'pishpesh-ulam-north', bounds: { x: [-73.1, -66.9], y: [u + 0.2, u + 5.8], z: [-20.15, -17.85] } },
    { id: 'pishpesh-heichal-north', bounds: { x: [-77.15, -74.85], y: [u + 0.2, u + 5.8], z: [-17.1, -9.9] } },
  ];
  return {
    clearances,
    taim: {
      sourceId: source, north: [5, 5, 5], south: [5, 5, 5], west: [3, 3, 2], partitions,
      mesibah: { from: u, to: aliyahY, primitiveIds: mesibah },
      aliyah: { y: aliyahY, primitiveIds: aliyah },
    },
    wickets: { north: { open: true as const, primitiveIds: wickets.north }, south: { open: false as const, primitiveIds: wickets.south } },
  };
}

/** Where the thirteen breaches of the Greeks were repaired, evenly round the Soreg from its south-west corner. None stands in an entrance. */
function soregBreaches(plan: Plan, x0: number, x1: number, z: number, access: SoregAccess): string[] {
  const runs = [
    { from: [x0, z], to: [x1, z], open: access.southAccess }, { from: [x1, z], to: [x1, -z], open: access.eastAccess },
    { from: [x1, -z], to: [x0, -z], open: access.northAccess }, { from: [x0, -z], to: [x0, z], open: [] },
  ] as const;
  /** One and a half amos past the nearer post, for a place in an entrance. */
  const beside = (c: number, open: SoregAccess['eastAccess']) => {
    const gap = open.find(([a, b]) => c > a - 1.5 && c < b + 1.5);
    return !gap ? c : c < (gap[0] + gap[1]) / 2 ? gap[0] - 1.5 : gap[1] + 1.5;
  };
  const total = runs.reduce((sum, { from, to }) => sum + Math.hypot(to[0] - from[0], to[1] - from[1]), 0);
  return plan.ids(() => {
    for (let i = 0; i < 13; i++) {
      let at = ((i + 0.5) * total) / 13;
      for (const { from, to, open } of runs) {
        const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
        if (at > length) {
          at -= length;
          continue;
        }
        const t = at / length;
        plan.add({ kind: 'anchor', id: `soreg-breach-${i + 1}`, sourceId: 'sheni_soreg_chel', material: 'cedar',
          at: from[1] === to[1] ? [beside(from[0] + (to[0] - from[0]) * t, open), 0, z * Math.sign(from[1])]
            : [from[0], 0, beside(from[1] + (to[1] - from[1]) * t, open)] });
        break;
      }
    }
  });
}

function sheniSpec(): HouseEraArchitecturalSpec {
  const { soreg: sg, azarah: az, nashim: nz, levels: lv, heichalEast: east, altar, altarTopY, kiyor: [kx, ky, kz] } = ERA_LAYOUT.bayis_sheni;
  const half = az.halfWidth;
  const out = half + 3;
  const [w0, w1] = [az.x0 - 3, nz.x1 + 3];
  const [nashim, yisrael, court, hall, floor] = [lv.nashim + 0.04, lv.yisrael + 0.04, lv.kohanim + 0.04, lv.ulam + 0.05, lv.ulam + 0.08];
  const gx = (nz.x0 + nz.x1) / 2;
  const plan = new Plan();
  plan.ground('precinct', 'har_habayis', 'ashlar', -175, 176, -80.5, 80.5, 0.05);
  const access: SoregAccess = {
    eastAccess: [portal(0)], northAccess: [-50, -20, gx].map(portal), southAccess: [-80, -50, -20, gx].map(portal),
  };
  const soreg = soregSides(plan, sg.x0, sg.x1, sg.halfWidth, 0.46, access);
  const breaches = soregBreaches(plan, sg.x0, sg.x1, sg.halfWidth, access);
  // The twelve steps of the Cheil run round the walls on all sides.
  const cheil = plan.add<Stairs>({
    kind: 'stairs', id: 'cheil-steps', sourceId: 'sheni_soreg_chel', material: 'judean', collider: 'walkable',
    layout: { shape: 'apron', inner: { x: [w0, w1], z: [-out, out] }, base: -1, top: lv.nashim, bottom: lv.chel, depth: 6, treads: 12 },
  }).id;
  // Ezras Nashim with its four gates, its chambers and the columns of the gallery.
  plan.ground('ezras-nashim-floor', 'sheni_ezras_nashim', 'ashlar', nz.x0, w1, -out, out, nashim);
  for (const s of sides) {
    plan.wall(`nashim-wall-${sideName(s)}`, 'sheni_ezras_nashim', 'judean', 'x', nz.x0, w1, ...sorted(s * out, s * half), 0, 31,
      [{ a: gx - 5, b: gx + 5, to: 26 }]);
  }
  plan.wall('nashim-east-gate', 'sheni_ezras_nashim', 'judean', 'z', -half, half, nz.x1, w1, 0, 31, [{ a: -5, b: 5, to: 26 }]);
  const corners = [nz.x1 - 40, nz.x0].flatMap((x) => [
    plan.ids(() => plan.room(`nashim-lishkah-${x}-north`, 'sheni_ezras_nashim', x, x + 40, -half, -half + 40, lv.nashim, 10.4, 's')),
    plan.ids(() => plan.room(`nashim-lishkah-${x}-south`, 'sheni_ezras_nashim', x, x + 40, half - 40, half, lv.nashim, 10.4, 'n')),
  ]);
  // The wood store of Lishkas Dir HaEtzim, in the north-east corner (Middos 2:5).
  plan.body('dir-haetzim-woodpile', 'sheni_ezras_nashim', 'cedar', nz.x1 - 34, nz.x1 - 8, -half + 12, -half + 16.5, nashim, 9);
  const gzuztra = galleryColumns(plan, nz.x0, nz.x1, half, lv.nashim);
  const fifteen = nikanorSteps(plan, nz.x0, lv.nashim);
  // The gate of Nikanor, split into two height bands exposing all 4 Levi'im vault arches (Middos 2:6).
  const nikanor = plan.ids(() => {
    plan.wall('shaar-nikanor-lower', 'sheni_nikanor_doors', 'judean', 'z', -out, out, az.x1, nz.x0, 0, 12, [
      { a: -25.4, b: -21.6 }, { a: -19.4, b: -15.6 }, { a: -5, b: 5 }, { a: 15.6, b: 19.4 }, { a: 21.6, b: 25.4 },
    ]);
    plan.wall('shaar-nikanor', 'sheni_nikanor_doors', 'judean', 'z', -out, out, az.x1, nz.x0, 12, 35, [{ a: -5, b: 5, to: 33 }]);
    plan.body('nikanor-leaf-south', 'sheni_nikanor_doors', 'bronze', 19.6, nz.x0, 4.6, 5, yisrael, 33);
    plan.body('nikanor-leaf-north', 'sheni_nikanor_doors', 'bronze', 19.6, nz.x0, -5, -4.6, yisrael, 33);
  });
  // Ezras Yisrael floor split around the walkable Levi'im instrument vaults (x ∈ [16, 25], |z| ∈ [15, 26]).
  plan.ground('ezras-yisrael-west', 'azarah', 'ashlar', 14, 16, -out, out, yisrael);
  plan.ground('ezras-yisrael-center', 'azarah', 'ashlar', 16, nz.x0, -15, 15, yisrael);
  plan.ground('ezras-yisrael-north', 'azarah', 'ashlar', 16, nz.x0, -out, -26, yisrael);
  plan.ground('ezras-yisrael-south', 'azarah', 'ashlar', 16, nz.x0, 26, out, yisrael);
  for (const s of sides) {
    const name = sideName(s);
    const [z0, z1] = s < 0 ? [-26, -15] as const : [15, 26] as const;
    plan.add(slab(`ezras-yisrael-vault-deck-${name}`, 'azarah', 'ashlar', [16, 25], [z0, z1], [12.8, yisrael], 'walkable'));
    plan.add(slab(`levite-vault-floor-${name}`, 'sheni_levite_vaults', 'ashlar', [16, nz.x0], [z0, z1], [5.0, nashim], 'walkable'));
    plan.body(`levite-vault-shelf-${name}`, 'sheni_levite_vaults', 'cedar', 16.0, 17.2, z0, z1, nashim, nashim + 5.5);
  }
  // A rise of an amah, and three of half an amah with treads of half an amah (Beis HaBechirah 6:3). The top one joins the court at x = 12.
  plan.slope('duchan', 'duchan', 'judean', 'x', 14, 12, yisrael, court, -half, half);
  plan.ground('ezras-kohanim-floor', 'azarah', 'ashlar', w0, 12, -out, out, court);
  plan.wall('azarah-west', 'azarah', 'judean', 'z', -half, half, w0, az.x0, 0, 46);
  const gate = (x: number) => ({ a: x - 5, b: x + 5, to: 36 });
  plan.wall('azarah-north', 'azarah', 'judean', 'x', w0, az.x1, -out, -half, 0, 46, [{ a: -92, b: -68, to: 46 }, gate(-50), gate(-20)]);
  plan.wall('azarah-south', 'azarah', 'judean', 'x', w0, az.x1, half, out, 0, 46, [gate(-80), gate(-50), gate(-20), { a: 3.8, b: 22.2, to: 28.3 }]);
  // Outside each open gate a landing, and a flight down on each side to the top of the Cheil, or over its steps where there is room.
  for (const [x, s, west, east] of [[-50, -1, 19, 19], [-20, -1, 19, 28], [-80, 1, 28, 19], [-50, 1, 19, 19], [-20, 1, 19, 19]] as const) {
    const across = sorted(s * out, s * (out + 4.4));
    const name = `azarah-gate-${sideName(s)}-${-x}`;
    plan.ground(`${name}-landing`, 'inner_gates', 'judean', x - 5.4, x + 5.4, ...across, lv.kohanim);
    for (const [e, steps] of [[-1, west], [1, east]] as const) {
      plan.add<Stairs>({
        kind: 'stairs', id: `${name}-stairs-${e < 0 ? 'west' : 'east'}`, sourceId: 'inner_gates', material: 'judean', collider: 'walkable',
        layout: {
          shape: 'straight', axis: 'x', from: x + e * (5.4 + steps / 2), to: x + e * 5.4, across, base: -10,
          tops: Array.from({ length: steps }, (_, i) => lv.kohanim - (steps - i) / 2),
        },
      });
    }
  }
  // The chambers of Pinchas HaMalbish and Osei Chavitin open towards the central passage.
  const malbish = plan.ids(() => {
    plan.room('pinchas-hamalbish', 'kohanim_chambers', az.x1 - 8, az.x1, -25, -13, lv.yisrael, 11, 's');
    plan.room('osei-chavitin', 'kohanim_chambers', az.x1 - 8, az.x1, 13, 25, lv.yisrael, 11, 'n');
  });
  // The six chambers in the eastern Azarah, as the Mishnah orders them: HaMelach, HaParvah and HaMedichin in the north, HaGazis,
  // HaGolah and HaEtz in the south, each from east to west (Middos 5:3-4). The Rambam's order is a Shittah of the model.
  const [gazisIn, gazisOut] = [half - 9, half + 9];
  const sixth = 'sheni_azarah_six_chambers';
  const chambers = plan.ids(() => {
    plan.room('lishkas-hamelach', sixth, 3, 23, -half, -half + 12, lv.kohanim, 12, 's');
    plan.ground('lishkas-hamelach-floor', sixth, 'ashlar', 3, 23, -half, -half + 12, court);
    plan.slope('lishkas-hamelach-steps', sixth, 'judean', 'z', -half + 16, -half + 12, yisrael, court, 11, 15);
    plan.room('lishkas-haparvah', sixth, -13, 3, -half, -half + 12, lv.kohanim, 12, 's');
    plan.room('lishkas-hamedichin', sixth, -42, -26, -half, -half + 12, lv.kohanim, 12, 's');
    plan.room('lishkas-hagolah', sixth, -13, 3, half - 12, half, lv.kohanim, 12, 'n');
    plan.room('lishkas-haetz', sixth, -42, -26, half - 12, half, lv.kohanim, 12, 'n');
  });
  // Lishkas HaGazis, half within the Azarah and half outside, with a door to each (Yoma 25a). Its benches stand "like half a round
  // threshing floor", with a way between them to the outer door.
  const gazis = plan.ids(() => {
    const door = [{ a: 11, b: 15, to: lv.kohanim + 9 }];
    plan.ring('lishkas-hagazis', sixth, 'ashlar', 3.8, 22.2, gazisIn + 0.8, gazisOut - 0.8, 0.8, lv.kohanim, lv.kohanim + 12, { n: door, s: door });
    plan.ground('lishkas-hagazis-floor', sixth, 'ashlar', 3, 23, gazisIn, gazisOut, lv.kohanim + 0.05);
    plan.slope('lishkas-hagazis-inner-steps', sixth, 'judean', 'z', gazisIn - 4, gazisIn, yisrael, lv.kohanim + 0.05, 11, 15);
    for (const [name, x0, x1] of [['west', 4.3, 11], ['east', 15, 21.7]] as const) {
      plan.add({
        ...slab(`sanhedrin-benches-${name}`, sixth, 'judean', [x0, x1], [half, half + 8.2], [court, court + 2.6]),
        cutout: { center: [13, half], radius: 5.1 },
      });
    }
    // Outside: a landing level with the floor, and a flight on each side down to a terrace at the top of the Cheil.
    const across = [gazisOut, gazisOut + 3.2] as const;
    plan.ground('gazis-cheil-landing', sixth, 'judean', 11, 15, ...across, lv.kohanim);
    for (const [name, e] of [['west', -1], ['east', 1]] as const) {
      plan.add<Stairs>({
        kind: 'stairs', id: `gazis-cheil-stairs-${name}`, sourceId: sixth, material: 'judean', collider: 'walkable',
        layout: {
          shape: 'straight', axis: 'x', from: 13 + e * 12, to: 13 + e * 2, across, base: -10,
          tops: Array.from({ length: 20 }, (_, i) => lv.nashim + i / 2),
        },
      });
      plan.ground(`gazis-cheil-terrace-${name}`, sixth, 'judean', ...sorted(13 + e * 12, 13 + e * 14), out, across[1], lv.nashim);
    }
  });
  plan.drum('bor-hagolah', sixth, 'judean', -5, half - 6, 1.8, court, 21);
  const altarIds = secondTempleAltar(plan, altar, altarTopY, [[2, 6.6, 4], [-8, 8, 2], [-7, -7.4, 1.6], [-1, -1.5, 2.2]]);
  const kiyor = plan.ids(() => {
    plan.drum('kiyor', 'kiyor', 'bronze', kx, kz, 2.3, ky, 19);
    plan.body('kiyor-muchni', 'kiyor', 'bronze', kx - 3.4, kx - 2.6, kz - 1.8, kz + 1.8, ky, 19.5);
  });
  // Twelve steps to the Ulam, and the rooms of the House.
  const ulamSteps = ulamFlights(plan, east, lv.kohanim);
  plan.ground('ulam-floor', 'ulam', 'ashlar', -73, east, -50, 50, hall);
  plan.ground('house-floor', 'heichal', 'gold', -151, -73, -35, 35, floor);
  plan.wall('ulam-facade', 'sanctuary_facade', 'judean', 'z', -50, 50, -56, east, lv.ulam, 112, [{ a: -10, b: 10, to: 62 }]);
  plan.body('ulam-side-south', 'ulam', 'judean', -73, -56, 45, 50, lv.ulam, 112);
  plan.body('ulam-side-north', 'ulam', 'judean', -73, -56, -50, -45, lv.ulam, 112);
  // Beis HaChalifos: partitions with four-amah passages and recessed knife storage.
  const chalifos = plan.ids(() => {
    for (const s of sides) {
      plan.wall(`chalifos-${sideName(s)}`, 'ulam', 'ashlar', 'x', -67, -56, s * 35 - 0.25, s * 35 + 0.25, hall, lv.ulam + 8, [{ a: -63.5, b: -59.5, to: hall + 7 }]);
      plan.body(`chalifos-knives-${sideName(s)}`, 'ulam', 'cedar', -64.7, -58.3, s * 44.7 - 0.3, s * 44.7 + 0.3, hall, hall + 3.9);
    }
  });
  const house = herodianHouse(plan);
  const sanctum = secondTempleSanctum(plan, floor, 62, [-99.5, -97.5]);
  // Beis HaMoked, half within the Azarah, at the westernmost of the northern gates (Middos 1:6), plus subterranean Beis HaTevilah (Middos 1:9).
  const moked = plan.add({ kind: 'anchor', id: 'beis-hamoked', sourceId: 'sheni_beis_hamoked', material: 'judean', at: [-80, lv.kohanim, -68.2] }).id;
  plan.add({ kind: 'anchor', id: 'beis-hamoked-mikveh', sourceId: 'moked_mikveh_tunnel', material: 'judean', at: [-102, -8.55, -99] });

  return {
    id: 'bayis_sheni', datum: ERA_LAYOUT.sacredPoint, primitives: plan.primitives, courts: secondTempleCourts(true),
    house: sanctumZones('sheni_lion_sanctuary', [-151, east], 50, 100, 45),
    partition: sanctum.partition,
    altar: { sourceId: 'mizbeach_haolah', at: altar, size: [32, altarTopY - altar[1], 32], topY: altarTopY, construction: 'stone', primitiveIds: altarIds },
    kiyor: { sourceId: 'kiyor', at: [kx, ky, kz], primitiveIds: kiyor },
    vessels: sanctum.vessels,
    evenHaShtiyah: sanctum.evenHaShtiyah,
    soreg: {
      ...zone('sheni_soreg_chel', [sg.x0, sg.x1], [-sg.halfWidth, sg.halfWidth], [0, 10 / 6]), ...access, primitiveIds: soreg,
      breaches: { primitiveIds: breaches, repaired: true },
    },
    cheil: { sourceId: 'sheni_soreg_chel', steps: 12, from: lv.chel, to: lv.nashim, primitiveIds: [cheil] },
    fifteenSteps: { sourceId: 'sheni_nikanor_fifteen_steps', from: lv.nashim, to: lv.yisrael, count: 15, primitiveIds: [fifteen] },
    duchan: { sourceId: 'duchan', from: lv.yisrael, to: lv.kohanim, primitiveIds: ['duchan'] },
    ulamSteps: { sourceId: 'ulam_steps', from: lv.kohanim, to: lv.ulam, depths: SECOND_TEMPLE_TREADS, primitiveIds: ulamSteps },
    cornerLishkos: { sourceId: 'sheni_ezras_nashim', size: 40, rooms: corners },
    taim: house.taim,
    wickets: house.wickets,
    places: {
      shaarNikanor: { sourceId: 'sheni_nikanor_doors', primitiveIds: nikanor },
      gzuztra: { sourceId: 'sheni_ezras_nashim', primitiveIds: gzuztra },
      beisHaChalifos: { sourceId: 'ulam', primitiveIds: chalifos },
      lishkasHaGazis: { sourceId: 'sheni_azarah_six_chambers', primitiveIds: gazis },
      sixChambers: { sourceId: 'sheni_azarah_six_chambers', primitiveIds: chambers },
      pinchasHaMalbish: { sourceId: 'kohanim_chambers', primitiveIds: malbish },
      beisHaMoked: { sourceId: 'sheni_beis_hamoked', primitiveIds: [moked] },
      ulamTables: sanctum.ulamTables,
    },
    clearances: [
      ...house.clearances,
      { id: 'paroches-outer-passage', bounds: { x: [-113.1, -112.8], y: [floor + 0.2, floor + 6], z: [6.3, 9.9] } },
      { id: 'paroches-inner-passage', bounds: { x: [-114.2, -113.9], y: [floor + 0.2, floor + 6], z: [-9.9, -6.3] } },
      { id: 'nikanor-gateway', bounds: { x: [25.1, 27.9], y: [lv.yisrael + 0.2, 32.8], z: [-4.5, 4.5] } },
    ],
  };
}

export const MISHKAN_SPEC = earlyEra('mishkan');
export const SHILOH_SPEC = earlyEra('shiloh');
export const GIVON_SPEC = earlyEra('givon');
export const BAYIS_RISHON_SPEC = rishonSpec();
export const BAYIS_SHENI_EZRA_SPEC = ezraSpec();

// Bayis Shlishi. Every collider below has its twin, in the same order, in `FIXED_TEMPLE`, `kevesh('south')`, the Binyan
// Achorai and the drawn Paroches of `thirdGround` (cinematic/flythrough.ts) under the default Shittah. All coordinates come
// from `dimensions.ts`, so the spec follows it when it changes. The approaches round the Mount, the existing platform, and
// the colliders of the other Shittos are not part of this spec.

const bounds = ({ x, y, z }: Bounds): MeasureBounds => ({ x: [x[0], x[1]], y: [y[0], y[1]], z: [z[0], z[1]] });
const itemBox = ({ position: [x, y, z], size: [w, h, d] }: Item): Bounds =>
  ({ x: [x - w / 2, x + w / 2], y: [y, y + h], z: [z - d / 2, z + d / 2] });
const centreOf = ({ x, y, z }: Bounds): Vec3 => [(x[0] + x[1]) / 2, y[0], (z[0] + z[1]) / 2];

/** A flight of steps from its outermost, lowest tread to its highest. Its run is along the axis on which the treads differ. */
function flightOf(steps: readonly Bounds[]) {
  const [first, last] = [steps[0]!, steps[steps.length - 1]!];
  const axis = first.x[0] === last.x[0] ? 'z' as const : 'x' as const;
  const up = last[axis][0] > first[axis][0];
  return {
    axis, foot: first[axis][up ? 0 : 1], head: last[axis][up ? 1 : 0], low: first.y[0], high: last.y[1],
    across: (axis === 'x' ? first.z : first.x) as MeasureSpan,
  };
}

function shlishiSpec(): ThirdEraArchitecturalSpec {
  const F = SANCTUARY.plinth.y[1];
  const plan = new Plan();
  const add = (id: string, sourceId: string, material: string, b: Bounds, collider: Slab['collider']) =>
    plan.add(slab(id, sourceId, material, b.x, b.z, b.y, collider)).id;

  // Names of the WALL_COLLIDERS that carry one. The rest are the masses of the House round its rooms and doorways.
  type Named = { id: string; sourceId: string; material: string; group?: string };
  const names = new Map<Bounds, Named>();
  const name = (list: readonly Bounds[], make: (i: number) => Named) => list.forEach((b, i) => names.set(b, make(i)));
  name(GATE_FOUNDATIONS, (i) => ({ id: `gate-foundation-${OUTER_GATES[i]!.side}`, sourceId: 'outer_gates', material: 'judean', group: OUTER_GATES[i]!.id }));
  name(OUTER_FOUNDATIONS, (i) => ({ id: `outer-foundation-${i + 1}`, sourceId: 'outer_wall', material: 'judean' }));
  name(OUTER_WALLS, (i) => ({ id: `outer-wall-${i + 1}`, sourceId: 'outer_wall', material: 'judean' }));
  name(INNER_WALLS, (i) => ({ id: `inner-wall-${i + 1}`, sourceId: 'azarah', material: 'judean' }));
  name(OUTER_CHAMBERS, (i) => ({ id: `outer-lishkah-${i + 1}`, sourceId: 'outer_lishkos', material: 'judean', group: 'outerChambers' }));
  name(CORNER_KITCHENS, (i) => ({ id: `corner-court-${i + 1}`, sourceId: 'corner_kitchens', material: 'judean', group: `corner-${i}` }));
  name(KOHANIM_CHAMBERS, (i) => ({ id: `kohanim-lishkah-${i + 1}`, sourceId: 'kohanim_chambers', material: 'judean' }));
  for (const g of GATES) {
    const sourceId = g.inner ? 'inner_gates' : 'outer_gates';
    names.set(g.roof, { id: `${g.id}-roof`, sourceId, material: 'judean', group: g.id });
    g.cheeks.forEach((b, i) => names.set(b, { id: `${g.id}-cheek-${i ? 'right' : 'left'}`, sourceId, material: 'judean', group: g.id }));
    if (g.plinth) names.set(g.plinth, { id: `${g.id}-plinth`, sourceId, material: 'judean', group: g.id });
  }
  for (const l of LISHKOS_HAKODESH) {
    names.set(l.plot, { id: `lishkos-hakodesh-${l.side}`, sourceId: 'lishkos_hakodesh', material: 'judean' });
    names.set(l.kitchen, { id: `kohanim-kitchen-${l.side}`, sourceId: 'priestly_kitchens', material: 'judean' });
  }
  names.set(NORTH_GATE_SERVICE.washRoom, { id: 'north-gate-wash-room', sourceId: 'north_inner_gate_porch', material: 'judean' });
  names.set(AZARAH.floor, { id: 'azarah-floor', sourceId: 'azarah', material: 'ashlar' });
  names.set(SANCTUARY.plinth, { id: 'house-plinth', sourceId: 'ulam_steps', material: 'judean' });
  HEICHAL.doors.forEach((b, i) => names.set(b, { id: `heichal-door-${i + 1}`, sourceId: 'heichal_doors', material: 'gold' }));
  const walkable = new Set<Bounds>([...GATE_FOUNDATIONS, ...OUTER_FOUNDATIONS, AZARAH.floor, SANCTUARY.plinth, BINYAN_ACHORAI.plinth,
    ...GATES.flatMap((g) => (g.plinth ? [g.plinth] : []))]);
  const steps = new Set<Bounds>([...GATES.flatMap((g) => g.steps), ...ULAM.stairs]);
  const disputed = new Set<Bounds>([BINYAN_ACHORAI.bounds, BINYAN_ACHORAI.plinth, ...PARTITION.paroches]);
  const groups = new Map<string, string[]>();
  const into = (group: string | undefined, id: string) => { if (group) groups.set(group, [...(groups.get(group) ?? []), id]); };

  // The platform of 500 × 500 amos above the approach terrace (Middos 2:1, Yechezkel 42:20).
  plan.add({ ...slab('mount', 'har_habayis', 'judean', [-HAR_HABAYIS.half, HAR_HABAYIS.half], [-HAR_HABAYIS.half, HAR_HABAYIS.half],
    [LEVELS.approach, LEVELS.outer], 'walkable'), collisionOnly: true });
  let mass = 0;
  for (const b of WALL_COLLIDERS) {
    if (steps.has(b) || disputed.has(b)) continue;
    const named = names.get(b) ?? {
      id: `house-mass-${++mass}`, material: 'judean',
      sourceId: b.y[1] - b.y[0] === 23 ? 'yachin_boaz' : b.x[0] >= HEICHAL.doorway.x[1] ? 'ulam' : b.x[1] <= PARTITION.bounds.x[1] ? 'kodesh_hakodashim' : 'heichal',
    };
    into(named.group, add(named.id, named.sourceId, named.material, b, walkable.has(b) ? 'walkable' : 'noFloor'));
  }

  // The steps of the gates: seven up to each outer gate, eight up to each inner gate (Yechezkel 40:22, 26, 31, 34, 37).
  // They are drawn tread by tread and walked as one even slope.
  const gateSteps = new Map<string, string>();
  for (const g of GATES) {
    const sourceId = g.inner ? 'inner_gates' : 'outer_gates';
    const f = flightOf(g.steps);
    gateSteps.set(g.id, plan.add<Stairs>({
      kind: 'stairs', id: `${g.id}-steps`, sourceId, material: 'judean', collider: 'none',
      layout: { shape: 'straight', axis: f.axis, from: f.foot, to: f.head, across: f.across, base: f.low, tops: g.steps.map((b) => b.y[1]) },
    }).id);
    into(g.id, plan.add({ kind: 'ramp', id: `${g.id}-flight`, sourceId, material: 'judean', collisionOnly: true, collider: 'walkable',
      axis: f.axis, from: f.foot, to: f.head, fromY: f.low, toY: f.high, across: f.across, base: f.low }).id);
  }
  // Twelve steps of half an amah up to the Ulam, from the foot (Middos 3:6). Each is walked as its own tread.
  const ulam = flightOf(ULAM.stairs);
  const ulamSteps = plan.add<Stairs>({
    kind: 'stairs', id: 'ulam-steps', sourceId: 'ulam_steps', material: 'judean', collider: 'walkable',
    layout: { shape: 'straight', axis: ulam.axis, from: ulam.foot, to: ulam.head, across: ulam.across, base: ulam.low,
      tops: ULAM.stairs.map((b) => b.y[1]), depths: ULAM.stairs.map((b) => b[ulam.axis][1] - b[ulam.axis][0]) },
  }).id;

  // The floors of the altar, the Duchan, and the step before the Menorah.
  const altar = plan.ids(() => {
    MIZBEACH_HAOLAH.yesod.forEach((b, i) => add(`altar-yesod-${i + 1}`, 'mizbeach_haolah', 'altar', b, 'walkable'));
    add('altar-sovev', 'mizbeach_haolah', 'altar', MIZBEACH_HAOLAH.sovev, 'walkable');
    add('altar-top', 'mizbeach_haolah', 'altar', MIZBEACH_HAOLAH.top, 'walkable');
  });
  const duchan = plan.ids(() => {
    DUCHAN.wings.forEach((b, i) => add(`duchan-wing-${i + 1}`, 'duchan', 'judean', b, 'walkable'));
    DUCHAN.steps.forEach((b, i) => add(`duchan-step-${i + 1}`, 'duchan', 'judean', b, 'walkable'));
  });
  MENORAH.evenHamaalos.forEach((b, i) => add(`even-hamaalos-${i + 1}`, 'menorah', 'judean', b, 'walkable'));
  // The fires and the ash, so that nobody walks into them.
  const fires = plan.ids(() => MIZBEACH_HAOLAH.maarachos.forEach(({ position: [x, y, z], radius: r }, i) =>
    add(`maarachah-${i + 1}`, 'mizbeach_haolah', 'altar', { x: [x - r, x + r], y: [y, y + 3], z: [z - r, z + r] }, 'noFloor')));
  const item = (id: string, sourceId: string, material: string, it: Item) => add(id, sourceId, material, itemBox(it), 'noFloor');
  const karnos = MIZBEACH_HAOLAH.karnos.map((it, i) => item(`keren-${i + 1}`, 'mizbeach_haolah', 'altar', it));
  const tapuach = item('tapuach', 'mizbeach_haolah', 'altar', MIZBEACH_HAOLAH.tapuach);
  const keveshTables = KEVESH.tables.map((it, i) => item(`kevesh-table-${i + 1}`, 'kevesh', 'judean', it));
  const tables = BEIS_HAMITBACHAYIM.tables.map((it, i) => item(`mitbach-table-${i + 1}`, 'beis_hamitbachayim', 'judean', it));
  const nanasin = BEIS_HAMITBACHAYIM.nanasim.map((it, i) => item(`nanas-${i + 1}`, 'beis_hamitbachayim', 'judean', it));
  const gateTables = NORTH_GATE_SERVICE.tables.map((it, i) => item(`north-gate-table-${i + 1}`, 'north_inner_gate_porch', 'judean', it));
  const kiyor = item('kiyor', 'kiyor', 'bronze', KIYOR);
  const kano = item('kiyor-kano', 'kiyor', 'bronze', KIYOR.kano);
  const muchni = item('kiyor-muchni', 'kiyor', 'bronze', KIYOR.muchni);
  const ulamTables = ULAM_TABLES.map((it, i) => item(`ulam-table-${i + 1}`, 'ulam_tables', 'gold', it));
  const menorah = item('menorah', 'menorah', 'gold', MENORAH);
  const shulchan = item('shulchan', 'shulchan', 'gold', SHULCHAN);
  const censer = item('mizbeach-hazahav', 'mizbeach_hazahav', 'gold', MIZBEACH_HAZAHAV);
  const aron = item('aron', 'aron_habris', 'gold', ARON);

  // The Kevesh from the south, clamped level a little past each end, and the two Keveshim Ketanim.
  const [head, foot] = [KEVESH.head[2], KEVESH.foot[2]];
  const kevesh = plan.ids(() => {
    plan.add({
      kind: 'ramp', id: 'kevesh', sourceId: 'kevesh', material: 'altar', axis: 'z', from: head, to: foot, fromY: rampY(head),
      toY: rampY(foot), across: [-KEVESH.width / 2 - 0.15, KEVESH.width / 2 + 0.15], base: LEVELS.inner, collisionEndPadding: 0.12,
      collider: 'walkable',
    });
    for (const r of KEVESH.sideRamps) {
      plan.add({ kind: 'branchRamp', id: `kevesh-katan-${r.to}`, sourceId: 'keveshim_ktanim', material: 'altar', collider: 'walkable',
        foot: r.foot, head: r.head, width: r.width, base: LEVELS.inner, junctionPad: 0.45, mainFootZ: foot });
    }
  });
  // The Binyan Achorai behind the Gizrah (Yechezkel 41:12–15), and the Paroches drawn in the doorway of the Devir.
  const binyan = [add('binyan-achorai', 'binyan_achorai', 'judean', BINYAN_ACHORAI.bounds, 'noFloor'),
    add('binyan-achorai-plinth', 'binyan_achorai', 'judean', BINYAN_ACHORAI.plinth, 'walkable')];
  const paroches = PARTITION.paroches.map((b, i) =>
    plan.add({ kind: 'drape', id: `paroches-${i ? 'south' : 'north'}`, sourceId: 'paroches', material: 'tapestry', collider: 'noFloor', bounds: bounds(b) }).id);

  // What is drawn but not walked against: the rings, the Magrefah, the Even HaShtiyah, the Kapores, the yard and pavement.
  const rings = BEIS_HAMITBACHAYIM.rings.map((it, i) => add(`ring-${i + 1}`, 'beis_hamitbachayim', 'bronze', itemBox(it), 'none'));
  const magrefah = add('magrefah', 'magrefah', 'bronze', itemBox(INSTRUMENTS.magrefah), 'none');
  const stone = add('even-hashtiyah', 'even_hashtiyah', 'stone', KODESH_HAKODASHIM.evenHashtiyah, 'none');
  const kapores = [add('kapores', 'aron_habris', 'gold', itemBox(ARON.kapores), 'none'),
    ...ARON.cheruvim.map((it, i) => add(`kapores-keruv-${i ? 'south' : 'north'}`, 'aron_habris', 'gold', itemBox(it), 'none'))];
  const gizrah = add('gizrah', 'gizrah', 'fieldstone', GIZRAH, 'none');
  RITZPAH.forEach((b, i) => add(`ritzpah-${i + 1}`, 'outer_court_ritzpah', 'fieldstone', b, 'none'));
  // The doors of the Devir: two, each of two leaves of 1.5 amos, folded back against the jambs inside the partition
  // (Yechezkel 41:23–24). They leave the doorway open.
  const [, p1] = PARTITION.bounds.x;
  const lining = PARTITION.opening.z[1] - 0.04;
  const [leaf, thick] = [1.5, 0.11];
  const doors = plan.ids(() => {
    for (const s of sides) {
      for (const [k, [a, b]] of [[lining - thick, lining], [lining - 2 * thick, lining - thick]].entries()) {
        add(`devir-door-${sideName(s)}-${k ? 'outer' : 'inner'}`, 'kodesh_hakodashim', 'gold',
          { x: [p1 - 0.02 - leaf, p1 - 0.02], y: [F + 0.02, F + 19.92], z: s < 0 ? [-b!, -a!] : [a!, b!] }, 'none');
      }
    }
  });
  // Beis HaChalifos and the side chambers are rooms within the walls. Each is marked at its centre.
  const chalifos = BEIS_HACHALIFOS.map((c) => ({
    passage: bounds(c.passage), room: bounds(c.room),
    primitiveIds: [plan.add({ kind: 'anchor', id: `beis-hachalifos-${c.side}`, sourceId: 'ulam', material: 'cedar', at: centreOf(c.room) }).id],
  }));
  const taim = TAIM.map((story) => ({
    primitiveIds: story.rooms.map((b, i) =>
      plan.add({ kind: 'anchor', id: `tah-${story.story}-${i + 1}`, sourceId: 'taim_side_chambers', material: 'judean', at: centreOf(b) }).id),
  }));

  const gate = (g: (typeof GATES)[number]): ThirdEraGate => ({
    sourceId: g.inner ? 'inner_gates' : 'outer_gates', side: g.side, from: g.floor - g.steps.length / 2, to: g.floor,
    steps: { primitiveIds: [gateSteps.get(g.id)!] }, primitiveIds: groups.get(g.id) ?? [],
  });
  const zone3 = (sourceId: string, b: Bounds) => ({ sourceId, bounds: bounds(b) });
  const opening = (id: string, b: Bounds, inset = 0.1) => ({
    id, bounds: { x: [b.x[0] + inset, b.x[1] - inset], y: [b.y[0] + 0.2, b.y[1] - 0.2], z: [b.z[0] + inset, b.z[1] - inset] } as MeasureBounds,
  });
  return {
    id: 'bayis_shlishi', datum: ERA_LAYOUT.sacredPoint, primitives: plan.primitives,
    courts: [
      { key: 'outer', ...zone('har_habayis', [-HAR_HABAYIS.half, HAR_HABAYIS.half], [-HAR_HABAYIS.half, HAR_HABAYIS.half],
        [LEVELS.outer, LEVELS.outer + HAR_HABAYIS.wallHeight]), level: LEVELS.outer },
      { key: 'inner', ...zone('azarah', AZARAH.floor.x, AZARAH.floor.z, [LEVELS.inner, INNER_WALLS[0]!.y[1]]), level: LEVELS.inner },
    ],
    outerGates: OUTER_GATES.map(gate),
    innerGates: INNER_GATES.map(gate),
    outerChambers: { sourceId: 'outer_lishkos', primitiveIds: groups.get('outerChambers') ?? [] },
    cornerCourts: { sourceId: 'corner_kitchens', length: 40, width: 30,
      rooms: CORNER_KITCHENS.map((_, i) => ({ primitiveIds: groups.get(`corner-${i}`) ?? [] })) },
    house: {
      ...zone3('sanctuary_facade', SANCTUARY.bounds), floor: F,
      ulam: zone3('ulam', ULAM.interior), heichal: zone3('heichal', HEICHAL.interior), devir: zone3('kodesh_hakodashim', KODESH_HAKODASHIM.interior),
    },
    ulamSteps: { sourceId: 'ulam_steps', from: LEVELS.inner, to: F, primitiveIds: [ulamSteps],
      depths: ULAM.stairs.map((b) => b[ulam.axis][1] - b[ulam.axis][0]) },
    beisHaChalifos: { sourceId: 'ulam', sides: chalifos },
    partition: {
      ...zone3('paroches', PARTITION.bounds), paroches: { primitiveIds: paroches },
      doors: { sourceId: 'kodesh_hakodashim', count: 2, leavesPerDoor: 2, primitiveIds: doors },
    },
    altar: {
      sourceId: 'mizbeach_haolah', at: MIZBEACH_HAOLAH.position, construction: 'stone', topY: MIZBEACH_HAOLAH.topY,
      size: [MIZBEACH_HAOLAH.widths[0], MIZBEACH_HAOLAH.topY - MIZBEACH_HAOLAH.position[1], MIZBEACH_HAOLAH.widths[0]],
      primitiveIds: [...altar, ...fires, ...karnos, tapuach], kevesh: { sourceId: 'kevesh', primitiveIds: kevesh },
    },
    beisHaMitbachayim: { sourceId: 'beis_hamitbachayim', rings: { primitiveIds: rings }, tables: { primitiveIds: tables },
      nanasin: { primitiveIds: nanasin } },
    kiyor: {
      sourceId: 'kiyor', at: KIYOR.position, primitiveIds: [kiyor, kano], muchni: { primitiveIds: [muchni] },
      magrefah: { sourceId: 'magrefah', at: INSTRUMENTS.magrefah.position, primitiveIds: [magrefah] },
    },
    vessels: {
      menoros: { sourceId: 'menorah', at: MENORAH.position, primitiveIds: [menorah] },
      shulchanos: { sourceId: 'shulchan', at: SHULCHAN.position, primitiveIds: [shulchan] },
      mizbeachHaZahav: { sourceId: 'mizbeach_hazahav', at: MIZBEACH_HAZAHAV.position, primitiveIds: [censer] },
      aron: { sourceId: 'aron_habris', at: ARON.position, primitiveIds: [aron, ...kapores] },
    },
    taim: { sourceId: 'taim_side_chambers', stories: taim },
    gizrah: { ...zone3('gizrah', GIZRAH), primitiveIds: [gizrah] },
    binyanAchorai: { ...zone3('binyan_achorai', BINYAN_ACHORAI.bounds), primitiveIds: binyan },
    places: {
      duchan: { sourceId: 'duchan', primitiveIds: duchan },
      keveshTables: { sourceId: 'kevesh', primitiveIds: keveshTables },
      northGateTables: { sourceId: 'north_inner_gate_porch', primitiveIds: gateTables },
      ulamTables: { sourceId: 'ulam_tables', primitiveIds: ulamTables },
      evenHaShtiyah: { sourceId: 'even_hashtiyah', primitiveIds: [stone] },
    },
    clearances: [
      // The middle of each gate passage. The tables of the northern inner gate stand at its sides (Yechezkel 40:39–42).
      ...GATES.map((g) => opening(`${g.id}-passage`, g.side === 'east' ? { ...g.passage, z: [-3, 3] } : { ...g.passage, x: [-3, 3] })),
      opening('ulam-opening', ULAM.opening),
      opening('heichal-doorway', HEICHAL.doorway, 0.3),
      opening('devir-doorway', { ...PARTITION.opening, z: [-PARTITION.paroches[1]!.z[0], PARTITION.paroches[1]!.z[0]] }),
      ...BEIS_HACHALIFOS.flatMap((c) => [opening(`beis-hachalifos-${c.side}-passage`, c.passage), opening(`beis-hachalifos-${c.side}`, c.room)]),
    ],
  };
}

export const BAYIS_SHENI_SPEC = sheniSpec();
export const BAYIS_SHLISHI_SPEC = shlishiSpec();
export const ERA_SPECS = {
  mishkan: MISHKAN_SPEC, shiloh: SHILOH_SPEC, givon: GIVON_SPEC,
  bayis_rishon: BAYIS_RISHON_SPEC, bayis_sheni_ezra: BAYIS_SHENI_EZRA_SPEC, bayis_sheni: BAYIS_SHENI_SPEC,
  bayis_shlishi: BAYIS_SHLISHI_SPEC,
} as const;
