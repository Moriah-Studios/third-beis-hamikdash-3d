import { GATE, GIZRAH, INNER_GATES } from '../data/dimensions';
import type { Bounds, Vec3 } from '../data/dimensions';
import type { ArchitecturalSpec, SpecPrimitive } from './schema';
import type { MaterialName } from '../materials/textures';

// Mishkanei Elyon 1:1–9, 2:2. The eastern edge of the Gizrah is the
// western foundation face of the House (including the Ta'im).
const outerEW = 334, outerNS = 329, courtEW = 317, courtNS = 312;
const rearMargin = 11, houseWest = GIZRAH.x[1];
const x0 = houseWest - rearMargin, x1 = x0 + courtEW;
const z0 = -courtNS / 2, z1 = courtNS / 2;
const apron = (outerEW - courtEW) / 2;
const gateHeight = 50, eilimHeight = 60, ritzpahHeight = 25;
export const RAMCHAL_MASTER_DIMS = {
  outerEW, outerNS, courtEW, courtNS, rearMargin, gateHeight, eilimHeight, ritzpahHeight,
  houseWest, x0, x1, z0, z1,
  // Reconstruction: fit the existing kitchen between the north chambers and the gallery.
  kitchenOffset: [45, 0, -56],
  court: { x: [x0, x1], z: [z0, z1] },
  outer: { x: [x0 - apron, x1 + apron], z: [-outerNS / 2, outerNS / 2] },
} as const;

const sourceId = 'ramchal_master_plan_334';
export const RAMCHAL_GATES = INNER_GATES.flatMap(({ side, face, floor }) => [
  { side, inner: false, face: (side === 'east' ? x1 : z1) + apron, floor: 0 },
  { side, inner: true, face, floor },
]);

function generatePlan() {
  const primitives: SpecPrimitive[] = [];
  type Pair = [number, number];
  const columns: Pair[] = [];
  const eilim = new Map<number, Pair[]>();
  const soregBays: [Pair, Pair][] = [];
  const signs = [-1, 1] as const;
  const half = GATE.width / 2, opening = GATE.opening / 2;
  // Local d grows outwards. q runs along the wall. Miter-free horizontal
  // courses own the corners on the north and south runs.
  for (const side of ['west', 'east', 'north', 'south'] as const) {
    const vertical = side === 'west' || side === 'east';
    const sign = side === 'west' || side === 'north' ? -1 : 1;
    const face = vertical ? (side === 'west' ? -x0 : x1) : z1;
    const point = (d: number, q: number): Pair => vertical ? [sign * d, q] : [q, sign * d];
    const bounds = (a: number, b: number, q: Pair, y: Pair): Bounds => {
      const d: Pair = sign > 0 ? [a, b] : [-b, -a];
      return vertical ? { x: d, z: q, y } : { x: q, z: d, y };
    };
    const slab = (name: string, material: MaterialName, box: Bounds, walk = false) =>
      primitives.push({ kind: 'slab', id: side + '-' + name, sourceId, material, bounds: box,
        collider: walk ? 'walkable' : 'none' });
    const runs = (offset: number, gap: number): Pair[] => {
      const lo = vertical ? z0 : x0 - offset, hi = vertical ? z1 : x1 + offset;
      return side === 'west' ? [[lo, hi]] : [[lo, -gap], [gap, hi]];
    };

    // The outer envelope includes the walls. The Chel starts at their outer face.
    const edge = face + apron;
    for (const [i, end] of [apron + 10, apron + 9, apron].entries()) {
      const course: Pair = vertical ? [z0, z1] : [x0 - end, x1 + end];
      slab('chel-' + i, i === 2 ? 'courtyardPavement' : 'avneiShish',
        bounds(face, face + end, course, [i * .08, (i + 1) * .08]), true);
    }
    for (const [i, q] of runs(apron + 10, opening).entries()) {
      const d = edge + 9.85;
      for (const y of [.22, 1.55]) slab('soreg-' + i + '-' + y, 'lebanonCedar',
        bounds(d - .12, d + .12, q, [y, y + .15]));
      const n = Math.ceil((q[1] - q[0]) / 4);
      let previous: Pair | undefined;
      for (let j = 0; j <= n; j++) {
        const at = q[0] + .1 + (q[1] - q[0] - .2) * j / n;
        const center = point(d, at);
        if (previous) soregBays.push([previous, center]);
        previous = center;
        slab('post-' + i + '-' + j, 'lebanonCedar', bounds(d - .14, d + .14, [at - .09, at + .09], [.08, 1.75]));
      }
    }
    for (const [i, q] of runs(apron, half).entries()) {
      primitives.push({ kind: 'wall', id: side + '-wall-' + i, sourceId, material: 'jerusalemLimestone',
        axis: vertical ? 'z' : 'x', bounds: bounds(face, edge, q, [0, ritzpahHeight]), collider: 'noFloor' });
      slab('coping-' + i, 'avneiKachal', bounds(face, edge, q, [ritzpahHeight, ritzpahHeight + .6]));
    }
    // Keep the full western lane free of columns behind the House.
    const galleries: Pair[] = side === 'west' ? [[z0 + 8, -55], [55, z1 - 8]]
      : vertical ? [[z0 + 8, -half], [half, z1 - 8]] : runs(0, half);
    for (const [i, q] of galleries.entries()) {
      slab('ritzpah-' + i, 'avneiShish', bounds(face - 8, face, q, [ritzpahHeight - 1, ritzpahHeight]), true);
      const count = Math.ceil((q[1] - q[0]) / 10);
      for (let j = 0; j < count; j++) columns.push(point(face - 6, q[0] + (j + .5) * (q[1] - q[0]) / count));
    }
    for (const gate of RAMCHAL_GATES.filter(g => g.side === side)) {
      const { inner, floor, face: front } = gate;
      const id = inner ? 'inner' : 'outer';
      const back = front - GATE.depth;
      // Retain the complete inner gate ground storey, stairs and spring channel.
      const bottom = inner ? GATE.height : GATE.clearHeight;
      if (!inner) for (const s of signs) {
        primitives.push({ kind: 'wall', id: side + '-jamb-' + s, sourceId, material: 'jerusalemLimestone',
          axis: vertical ? 'x' : 'z', collider: 'noFloor',
          bounds: bounds(back, front, s < 0 ? [-half, -opening] : [opening, half], [0, bottom]) });
      }
      slab(id + '-tower', 'jerusalemLimestone', bounds(back, front, [-half, half], [floor + bottom, floor + gateHeight - 1]));
      slab(id + '-crown', 'avneiShish', bounds(back, front, [-half, half], [floor + gateHeight - 1, floor + gateHeight]));
      for (const s of signs) {
        const d = (inner ? front : back) + (inner ? 1.3 : -1.3);
        const row = eilim.get(floor) ?? [];
        row.push(point(d, s * 8));
        eilim.set(floor, row);
        slab(id + '-capital-' + s, 'corinthianBronze', bounds(d - 1.6, d + 1.6, [s * 8 - 1.6, s * 8 + 1.6],
          [floor + eilimHeight - 2, floor + eilimHeight]));
      }
    }
  }
  for (const [floor, centers] of eilim) {
    primitives.push({ kind: 'colonnade', id: 'eilim-' + floor, sourceId, material: 'avneiKachal',
      centers, radius: 1.2, y: [floor, floor + eilimHeight - 2], collider: 'noFloor' });
  }
  primitives.push({ kind: 'colonnade', id: 'ritzpah-supports', material: 'avneiShish', sourceId,
    centers: columns, y: [0, ritzpahHeight - 1], radius: .65, collider: 'noFloor' });
  for (const [id, end, height] of [['passage', houseWest, .15], ['curb', x0 + .35, .32]] as const) {
    primitives.push({ kind: 'slab', id, material: id === 'curb' ? 'avneiShish' : 'courtyardPavement',
      sourceId, bounds: { x: [x0, end], y: [0, height], z: [-55, 55] }, collider: 'walkable' });
  }
  return { primitives, soregBays };
}

// A default visit allocates neither the post schedule nor any geometry.
let cached: ReturnType<typeof generatePlan> | undefined;
const plan = () => cached ??= generatePlan();
export const RAMCHAL_334_SPEC: ArchitecturalSpec = {
  id: sourceId, datum: [0, 0, 0],
  get primitives() { return plan().primitives; },
};
export const ramchalSoregBays = () => plan().soregBays;

const rear = x0 + rearMargin / 2;
export const RAMCHAL_334_CAMERAS = {
  overview: { pos: [335, 352, 285], target: [-3, 15, 0] },
  east: { pos: [x1 + 53, 22, 24], target: [x1 - 25, 30, 0] },
  rear: { pos: [rear, 5, 44], target: [rear, 4, -28] },
} as const;
export const RAMCHAL_334_STATIONS = [
  [rear, .15, 0], [x1 + apron + 5, .16, 0], [0, .16, z0 - apron - 5], [0, .16, z1 + apron + 5],
] as const satisfies readonly Vec3[];
