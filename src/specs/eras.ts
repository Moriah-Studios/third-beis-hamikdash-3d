import { LEVELS } from '../data/dimensions';
import { ERA_LAYOUT } from '../data/eras';
import { toCanonicalAmos, type Measure } from '../data/units';
import type {
  Colonnade, EraArchitecturalSpec, MeasureBounds, MeasureSpan, Slab, SpecPrimitive, Wall,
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

function earlyEra(id: EraArchitecturalSpec['id']): EraArchitecturalSpec {
  const { courtyard: c, tent, parochesX, aron, altar, kiyor, vesselsX, vesselsZ, incenseX } = ERA_LAYOUT[id];
  const stone = id === 'shiloh';
  const courtSource = stone ? 'shiloh_kodashim_kalim' : postsSource;
  const houseSource = stone ? 'shiloh_stone_walls_curtains' : 'mishkan_kerashim_coverings';
  const doorSource = stone ? 'shiloh_doorpost_eli' : houseSource;
  const courtMaterial = stone ? 'judean' : 'linen';
  const courtBounds: MeasureBounds = { x: [c.x0, c.x1], z: [c.z0, c.z1], y: [0, 5] };
  const room = (x: MeasureSpan) => ({
    sourceId: houseSource, bounds: { x, z: [-tent.halfWidth, tent.halfWidth], y: [0, tent.height] } satisfies MeasureBounds,
  });
  const kodesh = room([parochesX, tent.x1]);
  const devir = room([tent.x0, parochesX]);
  const posts = columns('court-posts', postsSource, 'cedar', [
    ...Array.from({ length: 20 }, (_, i) => sides.map((s) => [c.x0 + 5 * i, s * c.z1] as const)).flat(),
    ...Array.from({ length: 10 }, (_, i) => [c.x0, c.z0 + 2.5 + 5 * i] as const),
    ...[c.z0, -20, -15, -10, -10 / 3, 10 / 3, 10, 15, 20, c.z1].map((z) => [c.x1, z] as const),
  ], 0.28, [0, 5]);
  const pillars = columns('paroches-pillars', 'paroches', 'gold',
    [-4.5, -1.6, 1.6, 4.5].map((z) => [parochesX, z]), 0.23, [0, tent.height]);
  const eastOpening: MeasureSpan = stone ? [-5, 5] : [-6.3, 6.3];
  const vessels = {
    menorah: { sourceId: 'menorah', at: [vesselsX, floor, vesselsZ], size: [2, { v: 18, unit: 'tefach' }, 3.4] },
    shulchan: { sourceId: 'shulchan', at: [vesselsX, floor, -vesselsZ], size: [2, 1.5, 1] },
    mizbeachHaZahav: { sourceId: 'mizbeach_hazahav', at: [incenseX, floor, 0], size: [1, 2, 1] },
    aron: { sourceId: 'aron_habris', at: aron, size: [1.5, 1.5, 2.5] },
  } as const satisfies EraArchitecturalSpec['vessels'];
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
  const altarMaterial = stone ? 'judean' : 'bronze';
  const primitives: SpecPrimitive[] = [
    { ...slab('mount', courtSource, courtMaterial, [-250, 250], [-250, 250], [LEVELS.approach, floor], 'walkable'), collisionOnly: true },
    slab('court-floor', courtSource, stone ? 'fieldstone' : 'earth', courtBounds.x, courtBounds.z, [0, floor], 'none'),
    ...enclosure('court', courtSource, courtMaterial, c, stone ? 1.5 : -0.2, stone ? 5.35 : 4.8, eastOpening),
  ];

  if (stone) {
    const door = ERA_LAYOUT.shiloh.doorpostX;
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
    primitives.push(slab('eli-seat', doorSource, 'cedar', [door + 2.6, door + 5.3], [4, 6.3], [floor, 3.6]));
  } else {
    const x: MeasureSpan = [tent.x0 - 1.8, tent.x1];
    const y: MeasureSpan = [floor, tent.height];
    primitives.push(
      posts,
      { ...columns('gate-posts', postsSource, 'cedar', [-3.33, 3.33].map((z) => [c.x1, z]), 0.35, [floor, 5], 'noFloor'), collisionOnly: true },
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
    vessel('menorah', { x: [vesselsX - 1, vesselsX + 1], z: [vesselsZ - 1.7, vesselsZ + 1.7], y: [floor, floor + 3.4] }),
    vessel('shulchan', { x: [vesselsX - 1.2, vesselsX + 1.2], z: [-vesselsZ - 0.8, -vesselsZ + 0.8], y: [floor, floor + 2.5] }),
    vessel('mizbeachHaZahav', { x: [incenseX - 0.55, incenseX + 0.55], z: [-0.55, 0.55], y: [floor, floor + 2.2] }),
    vessel('aron', { x: [aron[0] - 0.9, aron[0] + 0.9], z: [-1.4, 1.4], y: [floor, 3] }),
    { ...slab('altar-walk-surface', altarSource, altarMaterial, [ax - 2.6, ax + 2.6], [-2.6, 2.6], [-10, 3.05], 'walkable'), collisionOnly: true },
    { ...columns('altar-hearth', altarSource, altarMaterial, [[ax, 0]], 1.4, [3.05, 5], 'noFloor'), collisionOnly: true },
    slab('altar-fill', altarSource, stone ? 'fieldstone' : 'earth',
      [ax - altarHalf + 0.15, ax + altarHalf - 0.15], [-altarHalf + 0.15, altarHalf - 0.15], [0, altarHeight - 0.05], 'none'),
    ...enclosure('altar-frame', altarSource, altarMaterial, {
      x0: ax - altarHalf + 0.15, x1: ax + altarHalf - 0.15, z0: -altarHalf + 0.15, z1: altarHalf - 0.15,
    }, 0.15, altarHeight).map((wall): Wall => ({
      ...wall, bounds: { ...wall.bounds, y: [0, altarHeight] }, collider: 'none',
    })),
    { kind: 'ramp', id: 'altar-ramp', sourceId: altarSource, material: stone ? 'judean' : 'earth',
      axis: 'z', from: 11.5, to: 2.5, fromY: floor, toY: 3.05, across: [ax - 1.4, ax + 1.4],
      base: floor - 1, collisionEndPadding: 0.1, collider: 'walkable' },
    columns('kiyor', 'kiyor', 'bronze', [[kiyor[0], kiyor[2]]], 1.95, [floor, 2.4], 'noFloor'),
    columns('altar-utensils', altarSource, 'bronze', [[ax + 4.9, -1.6]], 1.1, [floor, 0.9], 'noFloor'),
  );

  return {
    id, datum: aron, courtyard: { sourceId: courtSource, bounds: courtBounds, eastOpening, posts },
    kodesh, devir, paroches: { sourceId: 'paroches', at: [parochesX, 0, 0], pillars },
    altar: { sourceId: altarSource, at: altar, size: altarSize, construction: stone ? 'stone' : 'hollow-earth-filled' },
    kiyor: { sourceId: 'kiyor', at: kiyor }, vessels, primitives,
  };
}

export const MISHKAN_SPEC = earlyEra('mishkan');
export const SHILOH_SPEC = earlyEra('shiloh');
export const ERA_SPECS = { mishkan: MISHKAN_SPEC, shiloh: SHILOH_SPEC } as const;
