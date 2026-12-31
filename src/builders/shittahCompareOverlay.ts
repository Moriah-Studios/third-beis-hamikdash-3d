/**
 * The second opinion of a comparison, drawn as translucent volumes with edge lines over the solid model of the first.
 *
 * The group belongs inside `temples`, which already stands at the amah of the first opinion. Everything here is in
 * Temple amos. What only the second opinion has is drawn at its own measures. What only the first has, and the second
 * leaves out, is marked by a fainter shell just outside the solid. The disputes and their eras are in `SHITTAH_GHOST_ERAS`.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  AMAH, ARON, BINYAN_ACHORAI, EVEN_HASHTIYAH_WEST_DX, HEICHAL, KEVESH, KODESH_HAKODASHIM, MENORAH, MIZBEACH_HAOLAH,
  MIZBEACH_HAZAHAV, OUTER_WALLS, PARTITION, SHULCHAN, SOREG_LINE, TEFACH, carve,
} from '../data/dimensions';
import type { Bounds, SoregKind, Vec3 } from '../data/dimensions';
import { ERA_LAYOUT } from '../data/eras';
import type { TempleEraId } from '../data/eras';
import { SHITTAH_GHOST_ERAS } from '../data/shittahDiff';
import type { ShittahGhostKey } from '../data/shittahDiff';
import type { ShittahOptions } from '../data/shittos';
import { AMAH_STANDARDS, SCALE_PIVOT_AMOS, toCanonicalAmos } from '../data/units';
import { terrainHeightAt } from '../engine/scene';
import { RAMCHAL_334_SPEC, RAMCHAL_MASTER_DIMS } from '../specs/ramchalMasterPlan';
import { ERA_SPECS } from '../specs/eras';
import type { ArchitecturalSpec, MeasureBounds, SpecPrimitive } from '../specs/schema';
import { CEDAR_ALTAR, EZRAS_NASHIM_THIRD, NASHIM_STEPS, SHITTAH_SPECS, vesselTurns } from '../specs/shittos';

export interface ShittahCompareOverlay {
  /** Add it to `temples`. It scales amos to metres itself. */
  readonly group: THREE.Group;
  /** Opacity runs from 0 to 1. With the same opinions and era as before, only the opacity changes. */
  setComparison(a: ShittahOptions, b: ShittahOptions, era: TempleEraId, opacity?: number): void;
  setOpacity(opacity: number): void;
  /** The dispute in gold, until another call or `clear()`. It is kept for an era that does not show it. */
  setHighlightKey(key: keyof ShittahOptions | null): void;
  clear(): void;
  dispose(): void;
}

const SAPPHIRE = 0x38bdf8;
const GOLD = 0xfbbf24;
const DEFAULT_OPACITY = 0.42;
/** How far a shell stands outside a solid that it repeats, in amos. */
const SHELL = 0.15;
const signs = [-1, 1] as const;

const span = (a: number, b: number): readonly [number, number] => (a < b ? [a, b] : [b, a]);
const boxOf = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Bounds =>
  ({ x: span(x0, x1), y: span(y0, y1), z: span(z0, z1) });
/** A box on its base centre, as an `Item` gives it. */
const standing = ([x, y, z]: Vec3, [w, h, d]: Vec3): Bounds => boxOf(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2);
const grown = ({ x, y, z }: Bounds, by: number): Bounds => boxOf(x[0] - by, x[1] + by, y[0] - by, y[1] + by, z[0] - by, z[1] + by);

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

/** Collects the closed shapes and the extra lines of one dispute. */
class Sketch {
  readonly solids: THREE.BufferGeometry[] = [];
  readonly lines: number[] = [];
  /** This marks what the second opinion leaves out. */
  faint = false;

  solid(geometry: THREE.BufferGeometry): void {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    flat.deleteAttribute('uv');
    this.solids.push(flat);
  }

  box(bounds: Bounds, grow = 0): void {
    const { x, y, z } = grow ? grown(bounds, grow) : bounds;
    this.solid(new THREE.BoxGeometry(x[1] - x[0], y[1] - y[0], z[1] - z[0])
      .translate((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2));
  }

  line(...points: readonly Vec3[]): void {
    for (let i = 1; i < points.length; i++) this.lines.push(...points[i - 1]!, ...points[i]!);
  }

  /** A level rectangle of lines. */
  ring({ x, z }: Pick<Bounds, 'x' | 'z'>, y: number): void {
    this.line([x[0], y, z[0]], [x[1], y, z[0]], [x[1], y, z[1]], [x[0], y, z[1]], [x[0], y, z[0]]);
  }

  /** A profile of (t, y) points, drawn out over `width` across. `along` is the axis of t. */
  prism(along: 'x' | 'z', profile: readonly (readonly [t: number, y: number])[], from: number, width: number): void {
    const shape = new THREE.Shape(profile.map(([t, y]) => new THREE.Vector2(t, y)));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
    // A quarter turn takes t to +z and the depth to -x.
    if (along === 'z') geometry.rotateY(-Math.PI / 2).translate(from + width, 0, 0);
    else geometry.translate(0, 0, from);
    this.solid(geometry);
  }

  /** One mesh of the volumes and one set of lines. The separate shapes are freed. */
  finish(): { readonly fill: THREE.BufferGeometry; readonly edges: THREE.BufferGeometry } {
    const positions = [...this.lines];
    for (const solid of this.solids) {
      const edges = new THREE.EdgesGeometry(solid, 25);
      for (const v of edges.getAttribute('position').array) positions.push(v);
      edges.dispose();
    }
    const fill = mergeGeometries(this.solids, false);
    for (const solid of this.solids) solid.dispose();
    if (!fill) throw new Error('The shapes of a comparison could not be merged');
    const edges = new THREE.BufferGeometry();
    edges.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return { fill, edges };
  }
}

const measured = ({ x, y, z }: MeasureBounds): Bounds => {
  const of = ([a, b]: MeasureBounds['x']): readonly [number, number] => [toCanonicalAmos(a), toCanonicalAmos(b)];
  return { x: of(x), y: of(y), z: of(z) };
};

/** The slabs and the walls of a plan, with the openings of the walls left clear. */
function specBoxes({ primitives }: ArchitecturalSpec, wanted: (p: SpecPrimitive) => boolean = () => true): Bounds[] {
  return primitives.flatMap((p): Bounds[] => {
    if (p.collisionOnly || !wanted(p)) return [];
    if (p.kind === 'slab') return [measured(p.bounds)];
    if (p.kind !== 'wall') return [];
    const bounds = measured(p.bounds);
    const holes = (p.holes ?? []).map(({ start, end, y0, y1 }): Bounds => {
      const [along, y] = [span(toCanonicalAmos(start), toCanonicalAmos(end)), span(toCanonicalAmos(y0), toCanonicalAmos(y1))];
      return p.axis === 'x' ? { x: along, y, z: bounds.z } : { x: bounds.x, y, z: along };
    });
    return carve(bounds, holes);
  });
}

// ---------------------------------------------------------------------------
// The disputes
// ---------------------------------------------------------------------------

interface Comparison {
  readonly a: ShittahOptions;
  readonly b: ShittahOptions;
  readonly era: TempleEraId;
}
type Draw = (s: Sketch, comparison: Comparison) => void;

/** For something that only one of the opinions has. `has` is that opinion, and `grow` keeps a shell clear of the solid. */
const present = <K extends ShittahGhostKey>(key: K, value: ShittahOptions[K], draw: (s: Sketch, has: ShittahOptions, grow: number, era: TempleEraId) => void): Draw =>
  (s, { a, b, era }) => {
    const added = b[key] === value;
    s.faint = !added;
    draw(s, added ? b : a, added ? 0 : SHELL, era);
  };

/** The width of the eastern ramp, so that its foot lies between the wings of the Duchan (`eastRamp` in shittahVisuals.ts). */
const EAST_RAMP_WIDTH = 11.6;
/** The shift of the vessels to the middle of the Heichal (`HEICHAL_HALF_DX` in shittahVisuals.ts). */
const HALF_DEPTH_DX = 7;
const depthShift = ({ heichalVesselDepth }: ShittahOptions): number => (heichalVesselDepth === 'raavad_half' ? HALF_DEPTH_DX : 0);

function incenseAltar(s: Sketch, options: ShittahOptions): void {
  const [x, y, z] = MIZBEACH_HAZAHAV.position;
  const at = x + depthShift(options);
  const [size, height] = options.incenseAltar === 'yechezkel_2x2x3' ? [CEDAR_ALTAR.size, CEDAR_ALTAR.height] : [MIZBEACH_HAZAHAV.size[0], MIZBEACH_HAZAHAV.size[1]];
  s.box(standing([at, y, z], [size, height, size]));
  const horn = size * 0.16;
  for (const i of signs) for (const j of signs) {
    const out = size / 2 - horn / 2;
    s.box(standing([at + i * out, y + height, z + j * out], [horn, horn * 1.5, horn]));
  }
}

function soreg(s: Sketch, has: ShittahOptions, grow: number): void {
  const kinds: SoregKind[] = [has.ezrasNashim === 'included' ? 'nashim' : 'ring'];
  if (has.westernBuilding === 'open_yard') kinds.push('rear');
  const specs = { ring: SHITTAH_SPECS.soreg_chel, nashim: SHITTAH_SPECS.soreg_chel_nashim, rear: SHITTAH_SPECS.soreg_chel_rear };
  for (const kind of kinds) {
    for (const bounds of specBoxes(specs[kind], ({ id }) => !id.startsWith('soreg-plinth'))) {
      s.box(bounds, grow);
      const { x, y, z } = bounds;
      const alongX = x[1] - x[0] > z[1] - z[0];
      const [thick, [from, to]] = alongX ? [z[1] - z[0], x] : [x[1] - x[0], z];
      if (Math.abs(thick - SOREG_LINE.thickness) > 0.01) continue; // The Chel, not the fence.
      // The lattice, in crossed laths on both faces.
      const bays = Math.max(1, Math.round((to - from) / 4));
      const face = (alongX ? z : x).map((v, i) => v + (i ? 1 : -1) * (grow + 0.02));
      for (const across of face) for (let i = 0; i < bays; i++) {
        const [u0, u1] = [from + ((to - from) * i) / bays, from + ((to - from) * (i + 1)) / bays];
        const at = (u: number, h: number): Vec3 => (alongX ? [u, h, across] : [across, h, u]);
        s.line(at(u0, y[0]), at(u1, y[1]));
        s.line(at(u0, y[1]), at(u1, y[0]));
      }
    }
  }
}

function ezrasNashim(s: Sketch, _has: ShittahOptions, grow: number): void {
  const left = ['balcony-post', 'court-paving', 'court-side-balustrade', 'court-east-balustrade'];
  for (const bounds of specBoxes(SHITTAH_SPECS.ezras_nashim_third, ({ id }) => !left.some((prefix) => id.startsWith(prefix)))) s.box(bounds, grow);
  const { treads } = NASHIM_STEPS;
  treads.forEach(({ radius, top }, i) => {
    const under = treads[i + 1]?.top ?? EZRAS_NASHIM_THIRD.floor;
    // Half a round threshing floor, open toward the east.
    s.solid(new THREE.CylinderGeometry(radius + grow, radius + grow, top - under, 40, 1, false, 0, Math.PI)
      .translate(EZRAS_NASHIM_THIRD.x[0], (top + under) / 2 + grow, 0));
  });
}

/** The boundary of five hundred reeds, on the ground as `reedBoundary` in shittahVisuals.ts lays it. */
function reeds(s: Sketch, grow: number): void {
  const [half, steps, thick, high] = [1500, 60, 4 + grow, 12 + grow];
  const ground = (x: number, z: number): number => terrainHeightAt(x * AMAH, z * AMAH) / AMAH;
  const side = (k: number, u: number): readonly [number, number] => (k === 0 ? [u, -half] : k === 1 ? [half, u] : k === 2 ? [-u, half] : [-half, -u]);
  const strip: number[] = [];
  for (let k = 0; k < 4; k++) {
    const [ox, oz] = side(k, 0).map((v) => Math.sign(Math.round(v))) as [number, number];
    const sections = Array.from({ length: steps + 1 }, (_, i): Vec3[] => {
      const [x, z] = side(k, -half + (2 * half * i) / steps);
      const heights = signs.map((t) => ground(x + ox * t * thick, z + oz * t * thick));
      const [low, top] = [Math.min(...heights) - 4, Math.max(...heights) + high];
      return [[1, low], [1, top], [-1, top], [-1, low]].map(([t, y]): Vec3 => [x + ox * t! * thick, y!, z + oz * t! * thick]);
    });
    for (let i = 0; i < steps; i++) {
      const [p, q] = [sections[i]!, sections[i + 1]!];
      for (let e = 0; e < 3; e++) strip.push(...p[e]!, ...q[e + 1]!, ...q[e]!, ...p[e]!, ...p[e + 1]!, ...q[e + 1]!);
    }
    // A taller post every fifty reeds, and the greatest at the corner.
    for (let i = 0; i < 10; i++) {
      const [x, z] = side(k, -half + (2 * half * i) / 10);
      const [wide, tall] = i ? [10, 48] : [18, 84];
      s.box(standing([x, ground(x, z) - 4, z], [wide, tall, wide]), grow);
    }
  }
  const wall = new THREE.BufferGeometry();
  wall.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3));
  wall.computeVertexNormals();
  s.solid(wall);
}

/** The main masses of an era, for a comparison of the two lengths of the amah. */
function envelope(s: Sketch, era: TempleEraId): void {
  const spec = ERA_SPECS[era];
  const masses: Bounds[] = [];
  if ('courtyard' in spec) {
    const [kodesh, devir] = [measured(spec.kodesh.bounds), measured(spec.devir.bounds)];
    masses.push(boxOf(devir.x[0], kodesh.x[1], 0, kodesh.y[1], ...kodesh.z));
    const court = measured(spec.courtyard.bounds);
    for (const y of court.y) s.ring(court, y);
  } else {
    masses.push(measured(spec.house.bounds));
    for (const { bounds } of spec.courts) {
      const court = measured(bounds);
      for (const y of court.y) s.ring(court, y);
    }
  }
  const { altar: { at, size } } = spec;
  const of = (point: typeof at): Vec3 => point.map((v) => toCanonicalAmos(v)) as unknown as Vec3;
  masses.push(standing(of(at), of(size)));
  for (const mass of masses) s.box(mass);
}

const DRAW: Readonly<Record<ShittahGhostKey, Draw>> = {
  masterLayout: (s, { b }) => {
    if (b.masterLayout === 'yechezkel_500') {
      for (const wall of OUTER_WALLS) s.box(wall);
      s.ring({ x: [-250, 250], z: [-250, 250] }, 6);
      return;
    }
    const { outer, court, x0, houseWest, ritzpahHeight } = RAMCHAL_MASTER_DIMS;
    s.ring(outer, .3);
    s.ring(court, ritzpahHeight);
    s.box({ x: [x0, houseWest], y: [.15, .4], z: [-50, 50] });
    for (const p of RAMCHAL_334_SPEC.primitives) {
      if (p.kind === 'wall' || (p.kind === 'slab' && /-(tower|crown)$/.test(p.id))) s.box(measured(p.bounds));
    }
  },
  keveshDirection: (s, { b }) => {
    const width = b.keveshDirection === 'east' ? EAST_RAMP_WIDTH : KEVESH.width;
    s.prism(b.keveshDirection === 'east' ? 'x' : 'z', KEVESH.profile as readonly (readonly [number, number])[], -width / 2, width);
  },
  ezrasNashim: present('ezrasNashim', 'included', ezrasNashim),
  outerCourt: present('outerCourt', 'soreg_chel', soreg),
  westernBuilding: present('westernBuilding', 'binyan', (s, _has, grow) => {
    const { bounds, interior, plinth } = BINYAN_ACHORAI;
    s.box(plinth, grow);
    s.box(bounds, grow);
    // The seventy by ninety amos of the verse lie within its walls.
    for (const y of [interior.y[0], bounds.y[1] + grow]) s.ring(interior, y);
  }),
  harHaBayisScale: (s, { b }) => {
    if (b.harHaBayisScale === 'kanim_500') reeds(s, 0);
    else for (const wall of OUTER_WALLS) s.box(wall, 0.3);
  },
  devirCeiling: (s, { b }) => {
    const { x, y: [floor, low], z } = KODESH_HAKODASHIM.interior;
    const height = b.devirCeiling === 'amos_40' ? HEICHAL.interior.y[1] : low;
    s.box({ x, y: [height - 0.4, height], z });
    s.ring({ x, z }, floor + 0.1);
    for (const cx of x) for (const cz of z) s.line([cx, floor + 0.1, cz], [cx, height, cz]);
  },
  ritzpah: present('ritzpah', 'on_columns', (s, _has, grow) => {
    const plan = SHITTAH_SPECS.ritzpah_on_columns;
    for (const bounds of specBoxes(plan, ({ id }) => id.endsWith('-deck') || id.includes('-architrave-'))) s.box(bounds, grow);
    for (const p of plan.primitives) {
      if (p.kind !== 'colonnade') continue;
      const [y0, y1] = [toCanonicalAmos(p.y[0]), toCanonicalAmos(p.y[1])];
      const radius = toCanonicalAmos(p.radius) + grow;
      for (const [x, z] of p.centers) {
        s.solid(new THREE.CylinderGeometry(radius, radius, y1 - y0, 10, 1).translate(toCanonicalAmos(x), (y0 + y1) / 2, toCanonicalAmos(z)));
      }
    }
  }),
  gateEilim: present('gateEilim', 'sixty_amos', (s, _has, grow) => {
    for (const bounds of specBoxes(SHITTAH_SPECS.gate_eilim_60)) s.box(bounds, grow);
  }),
  outerAltarHeight: (s, { b }) => {
    const { position: [, base], topY, widths, karnos } = MIZBEACH_HAOLAH;
    const tefach = TEFACH / AMAH;
    const tall = b.outerAltarHeight === 'rashi_54';
    // Clear of the gilt datum that the solid model draws for the 54.
    const reach = widths[2] + 0.6;
    // Hearth against hearth and horns against horns: the measure added, or the lower level as a thin course.
    const [hearth, horns] = [base + (tall ? 54 : 53) * tefach, base + (tall ? 60 : 58) * tefach];
    s.box(standing([0, tall ? topY : hearth - 0.06, 0], [reach, tall ? hearth - topY : 0.06, reach]));
    for (const { position: [x, , z], size } of karnos) {
      const from = tall ? base + 58 * tefach : horns - 0.06;
      s.box(standing([x, from, z], [size[0] + 0.3, horns - from, size[2] + 0.3]));
    }
  },
  incenseAltar: (s, { b }) => incenseAltar(s, b),
  evenHashtiyah: (s, { a, b, era }) => {
    const { x, y, z } = KODESH_HAKODASHIM.evenHashtiyah;
    const shift = ({ evenHashtiyah }: ShittahOptions): number => (evenHashtiyah === 'rambam_west' ? EVEN_HASHTIYAH_WEST_DX : 0);
    const second = era === 'bayis_sheni' || era === 'bayis_sheni_ezra';
    const spec = ERA_SPECS[era];
    const floor = 'house' in spec ? toCanonicalAmos(spec.house.floor) : 0;
    const lift = floor - y[0];
    const dx = shift(b);
    s.box({ x: [x[0] + dx, x[1] + dx], y: [floor, y[1] + lift], z }, 0.06);
    // The Second House had the stone and no Aron (Yoma 5:2).
    if (!second) {
      const [ax, ay, az] = ARON.position;
      s.box(standing([ax + dx, ay + lift, az], ARON.size));
      s.box(standing([ax + dx, ARON.kapores.position[1] + lift, az], ARON.kapores.size));
      for (const { position: [cx, cy, cz], size } of ARON.cheruvim) s.box(standing([cx + dx, cy + lift, cz], size));
    }
    // From the one place to the other, south of the stone.
    const [from, to] = [ERA_LAYOUT.sacredPoint[0] + shift(a), ERA_LAYOUT.sacredPoint[0] + dx];
    const [h, side, head] = [floor + 0.15, z[1] + 0.8, Math.sign(to - from) * 0.6];
    s.line([from, h, side], [to, h, side]);
    for (const t of signs) s.line([to, h, side], [to - head, h, side + t * 0.4]);
  },
  heichalVesselDepth: (s, { a, b }) => {
    const dx = depthShift(b);
    const turns = vesselTurns(b.vesselOrientation);
    const turned = ([w, h, d]: Vec3, turn: boolean): Vec3 => (turn ? [d, h, w] : [w, h, d]);
    const [mx, my, mz] = MENORAH.position;
    const [tx, ty, tz] = SHULCHAN.position;
    const stack = SHULCHAN.senifim[0]!.size[1];
    s.box(standing([mx + dx, my, mz], turned(MENORAH.size, turns.menorah)));
    s.box(standing([tx + dx, ty, tz], turned([SHULCHAN.size[0], stack, SHULCHAN.size[2]], turns.shulchan)));
    // The incense altar moves with them. Where its size is also in dispute, its own ghost stands there.
    if (a.incenseAltar === b.incenseAltar) incenseAltar(s, b);
    // The line of the inner third or the inner half, measured from the Paroches.
    const { x: [west, east], y: [floor], z: [north, south] } = HEICHAL.interior;
    const line = west + (east - west) * (b.heichalVesselDepth === 'raavad_half' ? 1 / 2 : 1 / 3);
    s.box(boxOf(line - 0.06, line + 0.06, floor, floor + 0.12, north, south));
    s.line([PARTITION.bounds.x[1], floor + 0.14, 0], [line, floor + 0.14, 0]);
  },
  altarYesod: present('altarYesod', 'all_round', (s, _has, grow) => {
    for (const bounds of specBoxes(SHITTAH_SPECS.yesod_all_round)) s.box(bounds, grow);
  }),
  rishonUlamHeight: present('rishonUlamHeight', 'divrei_hayamim_120', (s, _has, grow) => {
    // The tower of `rishon-ulam-120` in templeEras.ts, with its pilasters and its three golden belts.
    const tower = boxOf(-68.4, -57.5, ERA_LAYOUT.bayis_rishon.house.height, 120, -16.5, 16.5);
    s.box(tower, grow);
    for (const y of [60, 90, 118]) s.ring(grown(tower, grow + 0.3), y);
  }),
  mishkanRoof: (s, { b, era }) => {
    const shiloh = era === 'shiloh';
    const { x0, x1, height } = ERA_LAYOUT.mishkan.tent;
    // The stone walls at Shiloh are two amos thick, so the cloth reaches farther out.
    const [half, west, east] = shiloh ? [7.5, x0 - 2.5, x1 + 2.35] : [6.45, x0 - 0.95, x1 + 0.85];
    const lie = height + (shiloh ? 0.7 : 0.2);
    // The Netziv's tefach of air: the goat hair stands that much above the place where it lies for Rashi.
    const lift = b.mishkanRoof === 'netziv_raised_ohel' ? TEFACH / AMAH : 0;
    s.box(boxOf(west, east, lie + lift, height + (shiloh ? 1 : 0.5) + lift, -half, half));
    if (lift) for (const z of [-half, half]) for (const x of [west, east]) s.line([x, lie, z], [x, lie + lift, z]);
  },
  mishkanCourtyardMasach: (s, { b }) => {
    const cx1 = ERA_LAYOUT.mishkan.courtyard.x1;
    if (b.mishkanCourtyardMasach === 'inline_rolled') {
      s.box(boxOf(cx1 - 0.32, cx1 + 0.32, 3.88, 4.86, -10, 10));
    } else {
      s.box(boxOf(cx1 + 9.75, cx1 + 10.25, 0.14, 4.8, -10, 10));
    }
  },
  mishkanAltarHeight: (s, { b }) => {
    const [ax, , az] = ERA_LAYOUT.mishkan.altar;
    if (b.mishkanAltarHeight === 'r_yose_10') {
      s.box(boxOf(ax - 2.5, ax + 2.5, 0.04, 10.0, az - 2.5, az + 2.5));
      s.ring({ x: [ax - 3.5, ax + 3.5], z: [az - 3.5, az + 3.5] }, 6.0);
      s.prism('z', [[az + 2.5, 0.04], [az + 2.5, 9.0], [az + 20.5, 0.04]], ax - 1.5, 3.0);
    } else {
      s.box(boxOf(ax - 2.5, ax + 2.5, 0.04, 3.0, az - 2.5, az + 2.5));
      s.ring({ x: [ax - 3.5, ax + 3.5], z: [az - 3.5, az + 3.5] }, 1.55);
      s.prism('z', [[az + 2.5, 0.04], [az + 2.5, 3.0], [az + 11.5, 0.04]], ax - 1.4, 2.8);
    }
  },
  duchanSteps: (s, { b, era }) => {
    if (era === 'bayis_shlishi') {
      for (const side of [-1, 1] as const) {
        const [z0, z1] = side < 0 ? [-20, -6] : [6, 20];
        if (b.duchanSteps === 'tanna_kamma') {
          s.box(boxOf(38.2, 38.6, 4.0, 5.2, z0, z1));
          s.box(boxOf(29.0, 32.0, 4.0, 5.5, z0, z1));
        } else {
          s.box(boxOf(38.0, 41.0, 4.0, 5.5, z0, z1));
        }
      }
      return;
    }
    const lv = ERA_LAYOUT.bayis_sheni.levels;
    const half = ERA_LAYOUT.bayis_sheni.azarah.halfWidth;
    if (b.duchanSteps === 'tanna_kamma') {
      for (const side of [-1, 1] as const) {
        const [za, zb] = side < 0 ? [-half + 2, -6] : [6, half - 2];
        s.box(boxOf(13.55, 13.95, lv.yisrael, lv.yisrael + 1.25, za, zb));
        s.box(boxOf(10.6, 13.3, lv.kohanim, lv.kohanim + 1.5, za, zb));
      }
    } else {
      s.box(boxOf(11.5, 14.0, lv.yisrael, lv.kohanim, -half, half));
    }
  },
  ezrasNashimGallery: present('ezrasNashimGallery', 'four_sides', (s, _has, grow) => {
    const nz = ERA_LAYOUT.bayis_sheni.nashim;
    const half = ERA_LAYOUT.bayis_sheni.azarah.halfWidth;
    const y = ERA_LAYOUT.bayis_sheni.levels.nashim + 12.0;
    const north = half - 40;
    for (const side of [-1, 1] as const) {
      const [z0, z1] = side < 0 ? [-north, -(north - 5.4)] : [north - 5.4, north];
      s.box(boxOf(nz.x0, nz.x0 + 45.4, y, y + 2.1, z0, z1), grow);
      const [w0, w1] = side < 0 ? [-(north - 5.4), -14.5] : [14.5, north - 5.4];
      s.box(boxOf(nz.x0, nz.x0 + 5.4, y, y + 2.1, w0, w1), grow);
    }
  }),
  kolehOrev: (s, { b, era }) => {
    const herod = era === 'bayis_sheni';
    const y = herod ? 112 : 106;
    const [back, face] = herod ? [-73, -51] : [-66, -50];
    if (b.kolehOrev === 'rashi_plates') s.box(boxOf(back + 1, face - 1, y, y + 1, -49, 49));
    else {
      const foot = y + (b.roofMaakehHeight === 'three_plus_one' ? 3 : 4);
      s.box(boxOf(face - 0.14, face + 0.14, foot, foot + 1, -50, 50));
    }
  },
  beisHaMokedRoof: (s, { b }) => {
    const [x0, x1, z0, z1] = [-92, -68, -94, -71];
    if (b.beisHaMokedRoof === 'flat_terrace') {
      s.box(boxOf(x0, x1, 50.35, 52.02, z0, z1));
    } else {
      s.solid(new THREE.SphereGeometry(10.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(-80, 54.6, -82.5));
    }
  },
  sheniAliyahProfile: present('sheniAliyahProfile', 'unified_70', (s, has, grow) => {
    // What the single block has beyond an Aliyah that stands alone: the two sides and the back, above the roofs of the Ta'im.
    const { mesibah: { aliyahY }, aliyah: { west, half }, taimRoof, taper } = ERA_LAYOUT.bayis_sheni;
    const [front, back] = has.lionFootprint === 'rambam_taper' ? [taper.east, taper.west] : [taimRoof.half, taimRoof.half];
    const plan = [
      [-73, front + grow], [taimRoof.west - grow, back + grow], [taimRoof.west - grow, -back - grow], [-73, -front - grow],
      [-73, -half], [west, -half], [west, half], [-73, half],
    ].map(([x, z]) => new THREE.Vector2(x, -z!));
    s.solid(new THREE.ExtrudeGeometry(new THREE.Shape(plan), { depth: 112 + grow - aliyahY, bevelEnabled: false })
      .rotateX(-Math.PI / 2).translate(0, aliyahY, 0));
  }),
  amahStandard: (s, { a, b, era }) => {
    s.faint = true;
    envelope(s, era);
    const ratio = AMAH_STANDARDS[b.amahStandard].meters / AMAH_STANDARDS[a.amahStandard].meters;
    const [px, py, pz] = SCALE_PIVOT_AMOS;
    const about = new THREE.Matrix4().makeTranslation(px, py, pz)
      .multiply(new THREE.Matrix4().makeScale(ratio, ratio, ratio))
      .multiply(new THREE.Matrix4().makeTranslation(-px, -py, -pz));
    for (const solid of s.solids) solid.applyMatrix4(about);
    const v = new THREE.Vector3();
    for (let i = 0; i < s.lines.length; i += 3) v.fromArray(s.lines, i).applyMatrix4(about).toArray(s.lines, i);
  },
};
const GHOST_KEYS = Object.keys(DRAW) as ShittahGhostKey[];

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------

interface Ghost {
  readonly key: ShittahGhostKey;
  readonly faint: boolean;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  readonly edges: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
}

function buildGhost(key: ShittahGhostKey, comparison: Comparison): Ghost {
  const sketch = new Sketch();
  DRAW[key](sketch, comparison);
  const { fill, edges: lines } = sketch.finish();
  const material = new THREE.MeshStandardMaterial({
    name: `shittah ghost: ${key}`,
    roughness: 0.5,
    metalness: 0,
    // Enough light of its own to be read at night and in the windowless Devir.
    emissiveIntensity: 0.4,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
  const mesh = new THREE.Mesh(fill, material);
  const edges = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ name: `shittah ghost lines: ${key}`, transparent: true, depthWrite: false }));
  mesh.name = `shittah-ghost:${key}`;
  edges.name = `shittah-ghost-lines:${key}`;
  for (const object of [mesh, edges]) {
    object.castShadow = object.receiveShadow = false;
    // A tap goes through to the solid model and its sources.
    object.raycast = () => undefined;
    object.userData.shittahKey = key;
  }
  return { key, faint: sketch.faint, mesh, edges };
}

export function createShittahCompareOverlay(): ShittahCompareOverlay {
  const group = new THREE.Group();
  group.name = 'shittah_compare_overlay';
  group.scale.setScalar(AMAH);
  let ghosts: Ghost[] = [];
  let opacity = DEFAULT_OPACITY;
  let highlight: keyof ShittahOptions | null = null;
  let shown = '';

  const paint = (): void => {
    for (const { key, faint, mesh, edges } of ghosts) {
      const chosen = key === highlight;
      const color = chosen ? GOLD : SAPPHIRE;
      mesh.material.color.setHex(color);
      mesh.material.emissive.setHex(color);
      mesh.material.opacity = Math.min(0.92, opacity * (faint ? 0.35 : 1) * (chosen ? 1.35 : 1));
      edges.material.color.setHex(color);
      edges.material.opacity = Math.min(1, opacity * (chosen ? 2.4 : 1.7));
      // The lines of the chosen dispute are seen through the walls that hide it.
      edges.material.depthTest = !chosen;
      mesh.renderOrder = chosen ? 4 : 2;
      edges.renderOrder = chosen ? 5 : 3;
      mesh.visible = edges.visible = opacity > 0;
    }
  };
  const empty = (): void => {
    for (const { mesh, edges } of ghosts) {
      for (const object of [mesh, edges]) {
        object.removeFromParent();
        object.geometry.dispose();
        object.material.dispose();
      }
    }
    ghosts = [];
    shown = '';
  };
  const setOpacity = (next: number): void => {
    if (!Number.isFinite(next)) return;
    opacity = THREE.MathUtils.clamp(next, 0, 1);
    paint();
  };

  return {
    group,
    setComparison(a, b, era, nextOpacity) {
      const wanted = JSON.stringify([era, a, b]);
      if (wanted !== shown) {
        empty();
        for (const key of GHOST_KEYS) {
          const eras: readonly TempleEraId[] = SHITTAH_GHOST_ERAS[key];
          if (a[key] === b[key] || !eras.includes(era)) continue;
          const ghost = buildGhost(key, { a, b, era });
          ghosts.push(ghost);
          group.add(ghost.mesh, ghost.edges);
        }
        shown = wanted;
      }
      if (nextOpacity === undefined) paint();
      else setOpacity(nextOpacity);
    },
    setOpacity,
    setHighlightKey(key) {
      highlight = key;
      paint();
    },
    clear() {
      highlight = null;
      empty();
    },
    dispose() {
      highlight = null;
      empty();
      group.removeFromParent();
    },
  };
}
