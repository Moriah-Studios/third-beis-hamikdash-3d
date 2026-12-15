/**
 * Live variants for the disputes in ../data/shittos.ts.
 *
 * Each variant is built once and stays hidden until it is chosen. `apply` shows it and hides the
 * default that it replaces. The defaults are the named groups of sacredVessels.ts,
 * templeArchitecture.ts and kohanim.ts. With DEFAULT_SHITTAH nothing differs from the plain model.
 *
 * Lights: a variant has as many lamps as the default that it replaces, so the number of lights in
 * the scene never changes. A change would make three compile every material again.
 *
 * Dimensions are in amos: +X east, -Z north, +Y up.
 */
import * as THREE from 'three';
import { AMAH, MIZBEACH_HAZAHAV, TEFACH, amah, meters, rampY } from '../data/dimensions';
import type { Vec3 } from '../data/dimensions';
import { DEFAULT_SHITTAH } from '../data/shittos';
import type { ShittahOptions } from '../data/shittos';
import { terrainHeightAt } from '../engine/scene';
import { tagSource } from '../engine/sourceTags';
import { detailLevels } from '../engine/visibility';
import type { AtmosphereState } from '../materials/shaders';
import { TILE_METERS, applyBoxUV } from '../materials/textures';
import type { MaterialLibrary, MaterialName } from '../materials/textures';
import { MEIL_HEMS, updateFigureBounds } from './kohanim';
import { box, buildIncenseHearth, buildLampstand, buildRamp, createWorkshop, crown, frame } from './sacredVessels';
import type { BranchPath, Workshop } from './sacredVessels';
import { buildArea, buildUlamSteps } from './templeArchitecture';
import type { Kit } from './templeArchitecture';

export interface ShittahController {
  group: THREE.Group;
  /** Show one reading of each dispute. */
  apply: (options: ShittahOptions) => void;
  update: (elapsed: number) => void;
  /** Light of the hour for the flames and the smoke. Call it when the light preset changes. */
  setAtmosphere?: (state: AtmosphereState) => void;
}

const signs = [-1, 1] as const;
const series = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));

// ---------------------------------------------------------------------------
// Vessels
// ---------------------------------------------------------------------------

/**
 * One quarter of an ellipse. It leaves the shaft level and reaches the lamp upright, so each pair of
 * branches makes a half round and all six end on the line of the middle lamp.
 */
class QuarterEllipse extends THREE.Curve<THREE.Vector3> {
  constructor(private readonly start: Vec3, private readonly end: Vec3) { super(); }
  override getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const [x, y, z] = this.start;
    const angle = (t * Math.PI) / 2;
    return target.set(x, y + (this.end[1] - y) * (1 - Math.cos(angle)), z + (this.end[2] - z) * Math.sin(angle));
  }
}
const curvedBranch: BranchPath = ({ start, end }) => new QuarterEllipse(start, end);

/**
 * Yechezkel 43:17: "its steps face east". The ramp is 11.6 amos wide instead of 16, so that its foot
 * lies between the two wings of the Duchan. The stream passes under it through an arch.
 */
const EAST_RAMP_WIDTH = 11.6;
function eastRamp(w: Workshop): void {
  // In the frame of the southern ramp: +x becomes north. The Yesod has no east side, so only the Sovev has a branch.
  buildRamp(w, {
    width: EAST_RAMP_WIDTH,
    turn: Math.PI / 2,
    opening: 'culvert',
    sideRamps: [{ foot: [6.25, rampY(30), 30], head: [9.2, 4 + 35 / 6, 15.04], width: 0.9 }],
  });
}

/** Yechezkel 41:22: "the altar, of wood, three amos high and two amos long, with its corners". */
const CEDAR_ALTAR = { size: 2, height: 3, horn: [0.27, 0.42, 0.27] as Vec3 };
function cedarAltar(w: Workshop): void {
  const { m } = w;
  const { size, height, horn } = CEDAR_ALTAR;
  const [x, floor, z] = MIZBEACH_HAZAHAV.position;
  const cedar = m.lebanonCedar;
  const gold = m.pureGold;
  const g = w.section('Cedar altar', 'mizbeach_hazahav', [x, floor, z]);
  const body = size - 0.18;
  // Plinth in two stages, then the body with its corner posts.
  box(g, cedar, [0, 0.11, 0], [size, 0.22, size], 0.02);
  box(g, cedar, [0, 0.29, 0], [size - 0.07, 0.14, size - 0.07], 0.03);
  box(g, cedar, [0, height / 2, 0], [body - 0.1, height - 0.08, body - 0.1], 0.012);
  for (const i of signs) {
    for (const j of signs) {
      const at: Vec3 = [(i * (body - 0.17)) / 2, 0, (j * (body - 0.17)) / 2];
      box(g, cedar, [at[0], height / 2, at[2]], [0.23, height - 0.16, 0.23], 0.024);
      for (const y of [0.5, 1.46, height - 0.34]) box(g, gold, [at[0], y, at[2]], [0.262, 0.07, 0.262], 0.012);
    }
  }
  // Two tiers of raised cedar fields, each in a gold frame.
  for (const [y, h] of [[0.6, 0.78], [1.56, 1.0]] as const) {
    for (const turn of [0, 1, 2, 3]) {
      const face = new THREE.Group();
      face.rotation.y = (turn * Math.PI) / 2;
      g.add(face);
      const out = (body - 0.1) / 2;
      const wide = body - 0.56;
      box(face, cedar, [0, y + h / 2, out + 0.012], [wide, h, 0.05], 0.02);
      box(face, cedar, [0, y + h / 2, out + 0.036], [wide - 0.26, h - 0.26, 0.05], 0.022);
      for (const s of signs) {
        box(face, gold, [(s * (wide - 0.09)) / 2, y + h / 2, out + 0.038], [0.034, h - 0.056, 0.036], 0.01);
        box(face, gold, [0, y + h / 2 + (s * (h - 0.09)) / 2, out + 0.038], [wide - 0.056, 0.034, 0.036], 0.01);
      }
    }
  }
  frame(g, gold, 0.235, size + 0.012, size + 0.012, 0.045, 0.06);
  frame(g, gold, 0.385, size - 0.05, size - 0.05, 0.04, 0.06);
  // Cornice of cedar under the golden crown.
  frame(g, cedar, height - 0.2, size - 0.06, size - 0.06, 0.12, 0.16);
  frame(g, cedar, height - 0.1, size + 0.03, size + 0.03, 0.1, 0.2);
  crown(g, gold, height - 0.075, size + 0.05, size + 0.05, 0.1);
  const top = floor + height;
  const corner = size / 2 - horn[0] / 2 - 0.03;
  buildIncenseHearth(w, {
    horns: signs.flatMap((i) => signs.map((j): Vec3 => [x + i * corner, top, z + j * corner])),
    hornSize: horn,
    coals: [x, top, z],
    smoke: [x, top + 0.15, z],
    spread: 1.9,
  });
}

// ---------------------------------------------------------------------------
// Soreg and Chel. Middos 2:3.
// ---------------------------------------------------------------------------

/** The Soreg surrounds the Inner Court. Behind the House it ends against the Binyan Achorai. */
const SOREG = {
  east: 121, side: 121, west: -202, rear: 51.5,
  /** Ten tefachim. */
  height: (10 * TEFACH) / AMAH,
  /** Half the width of the opening before each of the three inner gates. */
  opening: 12.5,
  bay: 4.1,
  thickness: 0.5,
} as const;
const CHEL = { width: 10, height: 0.25 } as const;

type Run = { readonly axis: 'x' | 'z'; readonly from: number; readonly to: number; readonly at: number; readonly out: 1 | -1 };

/** Straight lengths of a fence at `inset` amos inside the line of the Soreg. */
function fenceRuns(inset: number): Run[] {
  const { west, rear, opening } = SOREG;
  const east = SOREG.east - inset;
  const side = SOREG.side - inset;
  return signs.flatMap((s): Run[] => [
    { axis: 'x', from: west + inset, to: -opening, at: s * side, out: s },
    { axis: 'x', from: opening, to: east, at: s * side, out: s },
    { axis: 'z', from: s < 0 ? -side : opening, to: s < 0 ? -opening : side, at: east, out: 1 },
    { axis: 'z', from: s < 0 ? -side : rear, to: s < 0 ? -rear : side, at: west + inset, out: -1 },
  ]);
}

/** One bay of the fence: crossed diagonal laths around open diamonds, cut from one slab of stone. */
function trellis(width: number, height: number, fine: boolean): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0).lineTo(width / 2, 0).lineTo(width / 2, height).lineTo(-width / 2, height).closePath();
  const columns = Math.round(width / 0.56);
  const rows = 2;
  const [w, h] = [(width - 0.06) / columns, (height - 0.06) / rows];
  const lath = 0.062;
  const edge = { x: width / 2 - 0.05, low: 0.05, high: height - 0.05 };
  // Full diamonds in the crossings, half ones along the rails.
  for (let j = 0; j <= rows * 2; j++) {
    for (let i = 0; i <= columns * 2; i++) {
      if ((i + j) % 2 === 0) continue;
      const cx = -width / 2 + 0.03 + (i * w) / 2;
      const cy = 0.03 + (j * h) / 2;
      const [dx, dy] = [w / 2 - lath, h / 2 - lath * (h / w)];
      const clip = ([x, y]: readonly [number, number]) =>
        [THREE.MathUtils.clamp(x, -edge.x, edge.x), THREE.MathUtils.clamp(y, edge.low, edge.high)] as const;
      const onRail = j === 0 || j === rows * 2;
      const onPost = i === 0 || i === columns * 2;
      const up = j === 0 ? 1 : -1;
      const side = i === 0 ? 1 : -1;
      const points = onRail && onPost ? []
        : onRail ? [[cx - dx * 0.9, cy + up * 0.02], [cx + dx * 0.9, cy + up * 0.02], [cx, cy + up * dy]] as const
          : onPost ? [[cx + side * 0.02, cy - dy * 0.9], [cx + side * 0.02, cy + dy * 0.9], [cx + side * dx, cy]] as const
            : [[cx - dx, cy], [cx, cy - dy], [cx + dx, cy], [cx, cy + dy]] as const;
      if (!points.length) continue;
      const path = new THREE.Path();
      points.map(clip).forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)));
      path.closePath();
      shape.holes.push(path);
    }
  }
  const depth = 0.15;
  const geometry = new THREE.ExtrudeGeometry(shape, fine
    ? { depth: depth - 0.05, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.025, bevelOffset: -0.022, bevelSegments: 1 }
    : { depth, bevelEnabled: false });
  return geometry.translate(0, 0, fine ? -(depth - 0.05) / 2 : -depth / 2);
}

/** A library material on geometry in amos. */
function stone(geometry: THREE.BufferGeometry, material: MaterialName): THREE.BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.scale(AMAH, AMAH, AMAH);
  return applyBoxUV(g, TILE_METERS[material]);
}

/** Instances of `versions`, finest first, in cells of about 24 m, so that far parts of the fence are drawn in less detail. */
function inCells(name: string, source: string, material: THREE.Material, versions: readonly THREE.BufferGeometry[], errors: readonly number[], places: readonly THREE.Matrix4[]): THREE.Group {
  const group = tagSource(new THREE.Group(), source);
  group.name = name;
  const cells = new Map<string, THREE.Matrix4[]>();
  for (const m of places) {
    const key = `${Math.floor(m.elements[12]! / 24)},${Math.floor(m.elements[14]! / 24)}`;
    const list = cells.get(key);
    if (list) list.push(m);
    else cells.set(key, [m]);
  }
  for (const cell of cells.values()) {
    const meshes = versions.map((geometry) => {
      const mesh = new THREE.InstancedMesh(geometry, material, cell.length);
      cell.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.computeBoundingSphere();
      mesh.name = name;
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    });
    group.add(meshes.length > 1 ? detailLevels(meshes, errors) : meshes[0]!);
  }
  return group;
}

/** Plinth, posts and rail of the Soreg, with the raised Chel behind it. Returns the places of the pierced bays. */
function soregAndChel(kit: Kit, bays: THREE.Matrix4[]): void {
  const { height, opening, bay, thickness } = SOREG;
  const foot = 0.3;
  const rail = height - 0.2;
  const half = thickness / 2;
  for (const { axis, from, to, at } of fenceRuns(0)) {
    const count = Math.round((to - from) / bay);
    const pitch = (to - from) / count;
    kit.slab('limestone', axis, [from, to], [-0.02, foot - 0.07], [at - half - 0.07, at + half + 0.07]);
    kit.slab('shish', axis, [from, to], [foot - 0.07, foot], [at - half + 0.04, at + half - 0.04]);
    kit.slab('shish', axis, [from, to], [rail, rail + 0.07], [at - half + 0.1, at + half - 0.1]);
    kit.slab('shish', axis, [from, to], [rail + 0.07, height], [at - half + 0.02, at + half - 0.02]);
    for (let i = 0; i <= count; i++) {
      const u = from + i * pitch;
      const gate = Math.abs(Math.abs(u) - opening) < 0.01;
      const w = gate ? 0.48 : 0.24;
      const top = gate ? height + 0.42 : height + 0.05;
      // Carved pilaster: base, shaft with a sunk field on both faces, capital.
      kit.slab('limestone', axis, [u - w - 0.07, u + w + 0.07], [-0.02, foot + 0.04], [at - half - 0.11, at + half + 0.11]);
      kit.slab('shish', axis, [u - w, u + w], [foot, top - 0.16], [at - half, at + half]);
      kit.slab('shish', axis, [u - w - 0.05, u + w + 0.05], [top - 0.16, top - 0.08], [at - half - 0.05, at + half + 0.05]);
      kit.slab('limestone', axis, [u - w - 0.1, u + w + 0.1], [top - 0.08, top], [at - half - 0.1, at + half + 0.1]);
      for (const s of signs) {
        const face = at + s * (half + 0.012);
        for (const e of signs) kit.slab('limestone', axis, [u + e * (w - 0.05) - 0.025, u + e * (w - 0.05) + 0.025], [foot + 0.12, top - 0.24], [face - 0.025, face + 0.025]);
        const mid = (foot + top) / 2;
        kit.put('rosette', axis === 'x' ? [u, mid, face] : [face, mid, u], {
          ry: axis === 'x' ? (s > 0 ? 0 : Math.PI) : (s * Math.PI) / 2, s: gate ? 0.26 : 0.13,
        });
      }
      if (gate) {
        kit.slab('kachal', axis, [u - w - 0.02, u + w + 0.02], [top, top + 0.1], [at - half - 0.02, at + half + 0.02]);
        kit.slab('shish', axis, [u - w + 0.14, u + w - 0.14], [top + 0.1, top + 0.26], [at - half + 0.14, at + half - 0.14]);
      }
      if (i === count) continue;
      const m = new THREE.Matrix4().makeRotationY(axis === 'x' ? 0 : Math.PI / 2);
      const mid = u + pitch / 2;
      m.scale(new THREE.Vector3((pitch - 0.4) / (bay - 0.4), 1, 1)).setPosition(...meters(axis === 'x' ? [mid, foot, at] : [at, foot, mid]));
      bays.push(m);
    }
  }
  // The Chel: ten amos of pale marble, one low step above the Outer Court, with a band of blue along its edge.
  kit.about('outer_court_ritzpah', () => {
    const { width, height: h } = CHEL;
    const lip = 1;
    for (const { axis, from, to, at, out } of fenceRuns(half + 0.09)) {
      const inner = at - out * width;
      // At the corners the strips along x run through, and those along z stop against them.
      const corner = (v: number) => axis === 'z' && Math.abs(Math.abs(v) - (SOREG.side - half - 0.09)) < 0.01 ? v - Math.sign(v) * width : v;
      const [a, b] = [corner(from), corner(to)];
      const strip = (mat: 'shish' | 'kachal' | 'limestone', t0: number, t1: number, y: number) =>
        kit.slab(mat, axis, [a, b], [-0.02, y], [inner + out * t0, inner + out * t1]);
      strip('limestone', -0.12, 0.5, h * 0.5);
      strip('shish', 0, lip, h);
      strip('kachal', lip, lip + 0.4, h);
      const cells = Math.max(1, Math.round((b - a) / 4));
      const step = (b - a) / cells;
      for (let i = 0; i < cells; i++) {
        for (let k = 0; k < 2; k++) {
          const t0 = lip + 0.4 + k * 4.1;
          // Fine joints between the slabs, over a darker bed.
          kit.slab('shish', axis, [a + i * step + 0.02, a + (i + 1) * step - 0.02], [0, h], [inner + out * (t0 + 0.02), inner + out * (t0 + 4.08)], { from: [(i * 7) % 5, 0, (i * 3 + k * 5) % 4] });
        }
      }
      strip('limestone', lip + 0.4, width - 0.4, h - 0.03);
      strip('kachal', width - 0.4, width, h);
    }
  });
}

// ---------------------------------------------------------------------------
// The mount in kanim: 500 reeds of six amos are 3,000 amos on each side. Yechezkel 42:16–20.
// ---------------------------------------------------------------------------

const KANIM_HALF = (500 * 6) / 2;

function reedBoundary(materials: MaterialLibrary): THREE.Group {
  const group = tagSource(new THREE.Group(), 'har_habayis');
  const half = amah(KANIM_HALF);
  // Lowest and highest ground under a square footprint.
  const ground = (x: number, z: number, r: number) => {
    const at = [[0, 0], [-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => terrainHeightAt(x + a!, z + b!));
    return { low: Math.min(...at), high: Math.max(...at) };
  };
  const side = (k: number, u: number): readonly [number, number] => (k === 0 ? [u, -half] : k === 1 ? [half, u] : k === 2 ? [-u, half] : [-half, -u]);

  const limestone = materials.jerusalemLimestone.clone();
  limestone.name = 'boundary limestone';
  limestone.color.multiply(new THREE.Color(1.06, 0.96, 0.78));
  limestone.emissive.set(0xffc566);
  limestone.emissiveIntensity = 0.16;
  // A soft warm line, so that the square can be read from high above the hills.
  const glow = new THREE.MeshStandardMaterial({ name: 'boundary glow', color: 0xe9c681, roughness: 0.6, emissive: 0xffb84a, emissiveIntensity: 0.5 });

  // A low wall follows the ground between the pillars, with a luminous course on top.
  const points: number[] = [];
  const crest: number[] = [];
  const steps = 240;
  const [w, h] = [1.6, 2.6];
  for (let k = 0; k < 4; k++) {
    const line = series(steps + 1, (i) => {
      const u = -half + (2 * half * i) / steps;
      const [x, z] = side(k, u);
      const { low, high } = ground(x, z, w);
      const out = side(k, 0).map((v) => Math.sign(Math.round(v)));
      return { x, z, low: low - 3, top: high + h, out };
    });
    const strip = (list: number[], width: number, from: (p: (typeof line)[number]) => number, to: (p: (typeof line)[number]) => number) => {
      for (let i = 0; i < steps; i++) {
        const ring = [line[i]!, line[i + 1]!].map((p) => [[1, from(p)], [1, to(p)], [-1, to(p)], [-1, from(p)]]
          .map(([s, y]) => [p.x + p.out[0]! * s! * width, y!, p.z + p.out[1]! * s! * width]));
        const [a, b] = ring as [number[][], number[][]];
        for (let e = 0; e < 3; e++) list.push(...a[e]!, ...b[e]!, ...b[e + 1]!, ...a[e]!, ...b[e + 1]!, ...a[e + 1]!);
      }
    };
    strip(points, w, (p) => p.low, (p) => p.top);
    strip(crest, w * 1.35, (p) => p.top, (p) => p.top + 0.9);
  }
  for (const [name, list, material] of [['wall', points, limestone], ['crest', crest, glow]] as const) {
    let g: THREE.BufferGeometry = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    g.computeVertexNormals();
    g = applyBoxUV(g, TILE_METERS.jerusalemLimestone);
    const mesh = new THREE.Mesh(g, material);
    mesh.name = `500 kanim: ${name}`;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // A pillar every fifty reeds, and greater ones at the corners.
  const block = (m: THREE.Material, size: Vec3, y: number, top = 1): { m: THREE.Material; g: THREE.BufferGeometry } => {
    const g = new THREE.BoxGeometry(...size).toNonIndexed();
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * top, p.getY(i), p.getZ(i) * top);
    g.computeVertexNormals();
    return { m, g: applyBoxUV(g.translate(0, y + size[1] / 2, 0), TILE_METERS.jerusalemLimestone) };
  };
  const cap = new THREE.ConeGeometry(2.5, 2.6, 4, 1).rotateY(Math.PI / 4).toNonIndexed().translate(0, 23.9, 0);
  cap.computeVertexNormals();
  const parts = [
    block(limestone, [6.4, 8, 6.4], -6.6),
    block(limestone, [5.4, 1, 5.4], 1.4),
    block(limestone, [4.3, 17.2, 4.3], 2.4, 0.84),
    block(materials.pureGold, [4.5, 0.5, 4.5], 14.2, 0.99),
    block(limestone, [4.6, 0.7, 4.6], 19.6),
    block(limestone, [5.4, 0.8, 5.4], 20.3),
    block(glow, [4.4, 1.6, 4.4], 21.1),
    { m: materials.pureGold, g: applyBoxUV(cap, TILE_METERS.pureGold) },
  ];
  const spots = series(4, (k) => series(10, (i) => {
    const [x, z] = side(k, -half + (2 * half * i) / 10);
    const size = i ? 1 : 1.7;
    return new THREE.Matrix4().makeScale(size, size, size).setPosition(x, ground(x, z, 3.2 * size).high, z);
  })).flat();
  for (const { m, g } of parts) {
    const pillars = new THREE.InstancedMesh(g, m, spots.length);
    spots.forEach((spot, i) => pillars.setMatrixAt(i, spot));
    pillars.computeBoundingSphere();
    pillars.name = '500 kanim: pillars';
    pillars.castShadow = pillars.receiveShadow = true;
    group.add(pillars);
  }
  return group;
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------

/** Show or hide every group of that name. A vessel has one for its solids and one for its flames. */
function show(roots: readonly THREE.Object3D[], name: string, visible: boolean): void {
  let found = false;
  for (const root of roots) {
    root.traverse((o) => {
      if (o.name !== name) return;
      o.visible = visible;
      found = true;
    });
  }
  if (!found) throw new Error(`No group is named "${name}"`);
}

/** Where a figure goes in a variant: position in amos, and a turn added to his own. */
interface Move { readonly to: Vec3; readonly turn?: number }

/**
 * Named groups. Defaults: `menorah_straight`, `kevesh_south`, `ulam_steps_10`, `incense_altar_shmos`,
 * `meil_hem_rambam_72`. Variants: `menorah_curved`, `kevesh_east`, `ulam_steps_12`,
 * `incense_altar_yechezkel`, `soreg_chel`, `meil_hem_rashi_36`, `har_habayis_kanim_500`.
 */
export function buildShittahVisuals(
  materials: MaterialLibrary,
  refs: { architecture: THREE.Group; vessels: THREE.Group; kohanim: THREE.Group },
): ShittahController {
  const group = new THREE.Group();
  group.name = 'Shittah variants';

  const { workshop, finish } = createWorkshop(materials, 'Variant vessels');
  workshop.named('menorah_curved', () => buildLampstand(workshop, curvedBranch));
  workshop.named('kevesh_east', () => eastRamp(workshop));
  workshop.named('incense_altar_yechezkel', () => cedarAltar(workshop));
  const vessels = finish();
  group.add(vessels.group);

  group.add(buildArea(refs.architecture, 'ulam_steps_12', 'ulam_steps', (kit) => buildUlamSteps(kit, 12)));

  const bays: THREE.Matrix4[] = [];
  const court = buildArea(refs.architecture, 'soreg_chel', 'outer_court_ritzpah', (kit) => soregAndChel(kit, bays));
  const pane = [SOREG.bay - 0.4, SOREG.height - 0.5] as const;
  court.add(inCells('Soreg trellis', 'outer_court_ritzpah', materials.avneiShish,
    [stone(trellis(...pane, true), 'avneiShish'), stone(trellis(...pane, false), 'avneiShish')], [0, 0.03], bays));
  group.add(court);

  const boundary = reedBoundary(materials);
  boundary.name = 'har_habayis_kanim_500';
  group.add(boundary);

  // Figures that stand on or at something that changes.
  const eastward: Record<string, Move> = {};
  for (let i = 0; i < 4; i++) {
    const along = 19 + i * 7;
    eastward[`ramp-${i}`] = { to: [along, rampY(along), i % 2 ? -3 : 3], turn: Math.PI / 2 };
  }
  // He stands back by as much as the wider altar comes forward, so his fire-pan stays clear of it.
  const back: Record<string, Move> = { gadol: { to: [-92.4, 9, 0] } };
  // The eleventh of twelve steps, in the place of the ninth of ten.
  const twelfth: Record<string, Move> = {};
  for (const s of signs) twelfth[`blessing-${s}`] = { to: [-48.75, 4 + (11 * 5) / 12, s * 6] };

  const homes = new Map<string, { figure: THREE.Object3D; position: THREE.Vector3; turn: number }>();
  for (const name of [eastward, back, twelfth].flatMap(Object.keys)) {
    const figure = refs.kohanim.children.find((o) => o.name === name);
    if (!figure) throw new Error(`No figure is named "${name}"`);
    homes.set(name, { figure, position: figure.position.clone(), turn: figure.rotation.y });
  }
  const move = (moves: Record<string, Move>, moved: boolean): void => {
    for (const [name, { to, turn = 0 }] of Object.entries(moves)) {
      const { figure, position, turn: facing } = homes.get(name)!;
      if (moved) figure.position.set(...meters(to));
      else figure.position.copy(position);
      figure.rotation.y = facing + (moved ? turn : 0);
      updateFigureBounds(figure);
    }
  };

  const defaults = [refs.architecture, refs.vessels, refs.kohanim];
  const variants = [group];
  const swap = (standard: string, variant: string, chosen: boolean): void => {
    show(defaults, standard, !chosen);
    show(variants, variant, chosen);
  };
  /** One entry for each dispute. It runs only when that answer changes. */
  const appliers: { [K in keyof ShittahOptions]: (value: ShittahOptions[K]) => void } = {
    menorahBranches: (v) => swap('menorah_straight', 'menorah_curved', v === 'curved'),
    keveshDirection: (v) => { swap('kevesh_south', 'kevesh_east', v === 'east'); move(eastward, v === 'east'); },
    ulamSteps: (v) => { swap('ulam_steps_10', 'ulam_steps_12', v === 12); move(twelfth, v === 12); },
    incenseAltar: (v) => {
      swap('incense_altar_shmos', 'incense_altar_yechezkel', v === 'yechezkel_2x2x3');
      move(back, v === 'yechezkel_2x2x3');
    },
    outerCourt: (v) => show(variants, 'soreg_chel', v === 'soreg_chel'),
    meilBells: (v) => {
      show([refs.kohanim], MEIL_HEMS.rambam_72, v === 'rambam_72');
      show([refs.kohanim], MEIL_HEMS.rashi_36, v === 'rashi_36');
    },
    harHaBayisScale: (v) => show(variants, 'har_habayis_kanim_500', v === 'kanim_500'),
  };
  for (const name of ['menorah_curved', 'kevesh_east', 'incense_altar_yechezkel', 'ulam_steps_12', 'soreg_chel', 'har_habayis_kanim_500']) {
    show(variants, name, false);
  }

  let current: ShittahOptions = { ...DEFAULT_SHITTAH };
  let last = 0;
  const update = (elapsed: number): void => {
    last = elapsed;
    // Hidden flames need no work. `apply` brings them up to date.
    if (current.menorahBranches === 'curved' || current.incenseAltar === 'yechezkel_2x2x3') vessels.update(elapsed);
  };
  const apply = (options: ShittahOptions): void => {
    const set = <K extends keyof ShittahOptions>(key: K): void => {
      if (options[key] !== current[key]) appliers[key](options[key]);
    };
    (Object.keys(appliers) as (keyof ShittahOptions)[]).forEach(set);
    current = { ...options };
    update(last);
  };
  return { group, apply, update, setAtmosphere: (state) => vessels.setAtmosphere?.(state) };
}
