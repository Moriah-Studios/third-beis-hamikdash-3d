/**
 * Shared parts for the city and settlement expansion of all six eras
 * (`cityErasEarly.ts` for the Mishkan and Shiloh, `cityErasJerusalem.ts` for Yerushalayim).
 *
 * Rules that every part here keeps:
 *  - Geometry is indexed from the start. Nothing is expanded with `toNonIndexed`.
 *  - Repeated houses, tents and walls are split into sectors of at most `CITY_CELL` metres, so a sector behind the camera
 *    leaves the frame as a whole. The box of one draw call never spans the city.
 *  - Nothing casts a shadow, and nothing reads the point lights.
 *  - Every part says whether a source or an excavation attests it (`attested`), or whether it fills an open space by
 *    estimate (`estimated`). Estimated walls and houses are paler and plainer.
 */
import * as THREE from 'three';
import { tagSource } from '../engine/sourceTags';
import type { Steps } from '../engine/steps';

/** Greatest side of one sector in metres, measured between the middles of its parts. */
export const CITY_CELL = 140;

export type Rgb = readonly [number, number, number];
export type CityLayer = 'attested' | 'estimated';

/** Quality from which a part is drawn: 0 everywhere, 1 from low, 2 from medium, 3 from high. */
export type CityTier = 0 | 1 | 2 | 3;

/** Tints on top of the pale limestone texture. */
export const TINT = {
  ashlar: [1.02, 0.995, 0.93],
  fieldstone: [0.83, 0.785, 0.7],
  rubble: [0.69, 0.645, 0.565],
  plaster: [1.03, 1.0, 0.94],
  estimate: [0.97, 0.95, 0.89],
  earthRoof: [0.78, 0.7, 0.57],
  paving: [0.86, 0.825, 0.75],
  timber: [0.42, 0.28, 0.17],
  cedar: [0.62, 0.32, 0.18],
  opening: [0.075, 0.06, 0.05],
  tile: [0.66, 0.31, 0.2],
  water: [0.16, 0.42, 0.46],
  straw: [0.78, 0.66, 0.4],
  packedEarth: [0.43, 0.345, 0.235],
} as const satisfies Record<string, Rgb>;

export type Vec = readonly [number, number, number];

/**
 * Collects tinted boxes, slabs and roofs in one indexed buffer. A place (`at`) moves and turns what follows.
 * `uvMeters` is the size of one texture tile: smaller tiles give the smaller stones of a private house.
 */
export class Solids {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly uv: number[] = [];
  private readonly col: number[] = [];
  private readonly idx: number[] = [];
  private ox = 0;
  private oy = 0;
  private oz = 0;
  private cos = 1;
  private sin = 0;

  constructor(private readonly uvMeters: readonly [number, number] = [4.6, 3.7]) {}

  get triangles(): number { return this.idx.length / 3; }

  at(x: number, y: number, z: number, yaw = 0): this {
    this.ox = x;
    this.oy = y;
    this.oz = z;
    this.cos = Math.cos(yaw);
    this.sin = Math.sin(yaw);
    return this;
  }

  /** A place in the world, as seen from the current `at`. */
  toLocal(p: Vec): Vec {
    const [x, z] = [p[0] - this.ox, p[2] - this.oz];
    return [x * this.cos - z * this.sin, p[1] - this.oy, x * this.sin + z * this.cos];
  }

  private corner(p: Vec, n: Vec, u: number, v: number, tint: Rgb): number {
    const i = this.pos.length / 3;
    this.pos.push(this.ox + p[0] * this.cos + p[2] * this.sin, this.oy + p[1], this.oz - p[0] * this.sin + p[2] * this.cos);
    this.nor.push(n[0] * this.cos + n[2] * this.sin, n[1], -n[0] * this.sin + n[2] * this.cos);
    this.uv.push(u / this.uvMeters[0], v / this.uvMeters[1]);
    this.col.push(tint[0], tint[1], tint[2]);
    return i;
  }

  /** A flat face with three or four corners, given anticlockwise as seen from its front. */
  face(tint: Rgb, ...p: readonly Vec[]): this {
    const [a, b, c] = p as [Vec, Vec, Vec];
    const e: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const f: Vec = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n: [number, number, number] = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const len = Math.hypot(...n);
    if (len < 1e-9) return this;
    n[0] /= len;
    n[1] /= len;
    n[2] /= len;
    const [ax, ay, az] = [Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])];
    const at = p.map((q) => ay >= ax && ay >= az
      ? this.corner(q, n, q[0], q[2], tint)
      : this.corner(q, n, ax > az ? q[2] : q[0], q[1], tint));
    for (let i = 2; i < at.length; i++) this.idx.push(at[0]!, at[i - 1]!, at[i]!);
    return this;
  }

  /** A box. Letters in `skip` leave out faces that nobody can see: n, s, e, w, u (top), d (bottom). */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, tint: Rgb, skip = 'd', top: Rgb = tint): this {
    if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3 || z1 - z0 < 1e-3) return this;
    if (!skip.includes('s')) this.face(tint, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    if (!skip.includes('n')) this.face(tint, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    if (!skip.includes('e')) this.face(tint, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    if (!skip.includes('w')) this.face(tint, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (!skip.includes('u')) this.face(top, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    if (!skip.includes('d')) this.face(tint, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    return this;
  }

  /** A roof with four slopes that meet in a ridge along the longer side. */
  hipRoof(x0: number, x1: number, y: number, z0: number, z1: number, rise: number, tint: Rgb): this {
    const [w, d] = [x1 - x0, z1 - z0];
    const inset = Math.min(w, d) / 2;
    const top = y + rise;
    const r0: Vec = w >= d ? [x0 + inset, top, z0 + inset] : [x0 + inset, top, z0 + inset];
    const r1: Vec = w >= d ? [x1 - inset, top, z0 + inset] : [x0 + inset, top, z1 - inset];
    const [a, b, c, e]: [Vec, Vec, Vec, Vec] = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
    if (w >= d) {
      this.face(tint, e, c, r1, r0).face(tint, b, a, r0, r1).face(tint, c, b, r1).face(tint, a, e, r0);
    } else {
      this.face(tint, c, b, r0, r1).face(tint, a, e, r1, r0).face(tint, e, c, r1).face(tint, b, a, r0);
    }
    return this;
  }

  /** A straight post or drum with `sides` faces. */
  drum(x: number, z: number, y0: number, y1: number, r0: number, r1: number, sides: number, tint: Rgb, top = true): this {
    const ring = (r: number, y: number): Vec[] => Array.from({ length: sides }, (_, i) => {
      const a = ((i + 0.5) / sides) * Math.PI * 2;
      return [x + Math.sin(a) * r, y, z + Math.cos(a) * r] as const;
    });
    const [low, high] = [ring(r0, y0), ring(r1, y1)];
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      this.face(tint, low[i]!, low[j]!, high[j]!, high[i]!);
    }
    if (top) this.face(tint, ...high);
    return this;
  }

  /** A room with a flat roof of packed earth and the parapet that the Torah asks for round every roof (Devarim 22:8). */
  room(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, wall: Rgb, roof: Rgb, rise = 0.85, t = 0.34): this {
    const top = y1 + rise;
    this.box(x0, x1, y0, top, z0, z1, wall, 'du');
    const [a0, a1, b0, b1] = [x0 + t, x1 - t, z0 + t, z1 - t];
    this.face(wall, [x0, top, z1], [x1, top, z1], [a1, top, b1], [a0, top, b1])
      .face(wall, [x1, top, z1], [x1, top, z0], [a1, top, b0], [a1, top, b1])
      .face(wall, [x1, top, z0], [x0, top, z0], [a0, top, b0], [a1, top, b0])
      .face(wall, [x0, top, z0], [x0, top, z1], [a0, top, b1], [a0, top, b0]);
    this.face(wall, [a1, y1, b1], [a0, y1, b1], [a0, top, b1], [a1, top, b1])
      .face(wall, [a0, y1, b0], [a1, y1, b0], [a1, top, b0], [a0, top, b0])
      .face(wall, [a1, y1, b0], [a1, y1, b1], [a1, top, b1], [a1, top, b0])
      .face(wall, [a0, y1, b1], [a0, y1, b0], [a0, top, b0], [a0, top, b1]);
    return this.face(roof, [a0, y1, b1], [a1, y1, b1], [a1, y1, b0], [a0, y1, b0]);
  }

  /** A door or a window: one dark face just in front of the wall that looks to `side`. `at` is its middle along the wall. */
  opening(side: 'n' | 's' | 'e' | 'w', wall: number, at: number, y0: number, wide: number, high: number, tint: Rgb = TINT.opening): this {
    const [a, b, y1, out] = [at - wide / 2, at + wide / 2, y0 + high, 0.035];
    if (side === 's') return this.face(tint, [a, y0, wall + out], [b, y0, wall + out], [b, y1, wall + out], [a, y1, wall + out]);
    if (side === 'n') return this.face(tint, [b, y0, wall - out], [a, y0, wall - out], [a, y1, wall - out], [b, y1, wall - out]);
    if (side === 'e') return this.face(tint, [wall + out, y0, b], [wall + out, y0, a], [wall + out, y1, a], [wall + out, y1, b]);
    return this.face(tint, [wall - out, y0, a], [wall - out, y0, b], [wall - out, y1, b], [wall - out, y1, a]);
  }

  /** Adds everything that `other` holds, where it stands. */
  append(other: Solids): this {
    const first = this.pos.length / 3;
    for (const key of ['pos', 'nor', 'uv', 'col'] as const) for (const value of other[key]) this[key].push(value);
    for (const i of other.idx) this.idx.push(first + i);
    return this;
  }

  /** The indexed geometry. Buffers have their exact size. */
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(this.nor), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(this.uv), 2));
    g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(this.col), 3));
    const corners = this.pos.length / 3;
    g.setIndex(new THREE.BufferAttribute(corners < 65535 ? Uint16Array.from(this.idx) : Uint32Array.from(this.idx), 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

/** Ground queries in world metres. `top` is what a floor must clear, and `low` is what a foundation must reach. */
export interface Ground {
  top(x: number, z: number): number;
  low(x: number, z: number): number;
}

export interface Seat { floor: number; low: number; fall: number }

/** Highest and lowest ground under a turned rectangle. */
export function seatOn(ground: Ground, x: number, z: number, w: number, d: number, yaw: number, lift = 0.12): Seat {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const [nx, nz] = [Math.max(2, Math.ceil(w / 4)), Math.max(2, Math.ceil(d / 4))];
  let [high, low] = [-Infinity, Infinity];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const [u, v] = [(i / nx - 0.5) * w, (j / nz - 0.5) * d];
    const [px, pz] = [x + u * c + v * s, z - u * s + v * c];
    high = Math.max(high, ground.top(px, pz));
    low = Math.min(low, ground.low(px, pz));
  }
  return { floor: high + lift, low, fall: high + lift - low };
}

/** One standing house, tent or fitting. */
export interface Lot {
  x: number;
  z: number;
  y: number;
  yaw: number;
  scale: readonly [number, number, number];
  tint: Rgb;
  /** How much the lot rises for each metre along its own x and z. Posts stay upright. Houses stand level. */
  lean?: readonly [number, number];
}

/** Keeps lots apart. Each lot is a circle, looked up through a grid. */
export class LotIndex {
  private readonly cells = new Map<string, [number, number, number][]>();
  constructor(private readonly cell = 40) {}

  free(x: number, z: number, r: number): boolean {
    const [cx, cz] = [Math.floor(x / this.cell), Math.floor(z / this.cell)];
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
      for (const [px, pz, pr] of this.cells.get(`${i},${j}`) ?? []) if (Math.hypot(x - px, z - pz) < r + pr) return false;
    }
    return true;
  }

  take(x: number, z: number, r: number): void {
    const key = `${Math.floor(x / this.cell)},${Math.floor(z / this.cell)}`;
    const list = this.cells.get(key);
    if (list) list.push([x, z, r]);
    else this.cells.set(key, [[x, z, r]]);
  }
}

export interface PartInfo {
  source: string;
  layer: CityLayer;
  tier: CityTier;
  receiveShadow?: boolean;
  /** Name of a choice of the visitor that shows and hides this part, for example `broad-wall`. */
  gate?: string;
}

/**
 * Splits things into sectors whose middles span at most `size` metres in x and in z. It cuts the longer side into strips
 * and then cuts each strip, so a sector fits its contents and none is nearly empty, as cells of a fixed grid can be.
 */
export function sectorsOf<T extends { readonly x: number; readonly z: number }>(items: readonly T[], size = CITY_CELL): T[][] {
  const strips = (list: readonly T[], axis: 'x' | 'z'): T[][] => {
    let [low, high] = [Infinity, -Infinity];
    for (const item of list) {
      low = Math.min(low, item[axis]);
      high = Math.max(high, item[axis]);
    }
    const n = Math.max(1, Math.ceil((high - low) / size));
    const parts: T[][] = Array.from({ length: n }, () => []);
    for (const item of list) parts[Math.min(n - 1, Math.floor(((item[axis] - low) / (high - low || 1)) * n))]!.push(item);
    return parts.filter((part) => part.length);
  };
  // Of the two orders, the one with fewer sectors.
  const [a, b] = (['x', 'z'] as const).map((axis) => strips(items, axis).flatMap((strip) => strips(strip, axis === 'x' ? 'z' : 'x'))) as [T[][], T[][]];
  return a.length <= b.length ? a : b;
}

/** Marks that the city controller, the tests and the picking read. */
function mark<T extends THREE.Mesh>(mesh: T, name: string, info: PartInfo): T {
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = info.receiveShadow ?? false;
  mesh.userData.cityLayer = info.layer;
  // `applyLandmarkShadowQuality` in jerusalemCity.ts leaves these meshes out of the sun shadow at every quality.
  mesh.userData.neverCastsShadow = true;
  return tagSource(mesh, info.source);
}

/**
 * The expansion of one era. Parts go into one group per tier, so a change of quality only hides or shows groups and
 * never builds or compiles anything.
 */
export class CityExpansion {
  readonly group = new THREE.Group();
  private readonly tiers: readonly THREE.Group[];
  private readonly gates = new Map<string, THREE.Group[]>();
  private readonly closed = new Set<string>();
  private readonly owned = new Set<{ dispose(): void }>();

  constructor(name: string) {
    this.group.name = name;
    this.tiers = ([0, 1, 2, 3] as const).map((tier) => {
      const g = new THREE.Group();
      g.name = `${name}-tier-${tier}`;
      g.userData.cityTier = tier;
      this.group.add(g);
      return g;
    });
  }

  own<T extends { dispose(): void }>(resource: T): T {
    this.owned.add(resource);
    return resource;
  }

  /** `rank`: 0 ultra_low, 1 low, 2 medium, 3 high and ultra. */
  setRank(rank: number): void {
    this.tiers.forEach((g, tier) => { g.visible = tier <= rank; });
  }

  /** Show or hide all parts of a `gate`. */
  setGate(gate: string, open: boolean): void {
    if (open) this.closed.delete(gate);
    else this.closed.add(gate);
    for (const g of this.gates.get(gate) ?? []) g.visible = open;
  }

  private holder({ tier, gate }: PartInfo): THREE.Group {
    const parent = this.tiers[tier]!;
    if (!gate) return parent;
    const name = `${parent.name}-${gate}`;
    let g = parent.children.find((child) => child.name === name) as THREE.Group | undefined;
    if (!g) {
      g = new THREE.Group();
      g.name = name;
      g.visible = !this.closed.has(gate);
      parent.add(g);
      this.gates.set(gate, [...(this.gates.get(gate) ?? []), g]);
    }
    return g;
  }

  /** One mesh, for a landmark that is smaller than a cell. */
  solid(name: string, solids: Solids, material: THREE.Material, info: PartInfo): void {
    if (!solids.triangles) return;
    this.holder(info).add(mark(new THREE.Mesh(this.own(solids.build()), material), name, info));
  }

  /** The same geometry in many places: one InstancedMesh for each sector. `apart` keeps groups in sectors of their own. */
  scatter(name: string, geometry: THREE.BufferGeometry, material: THREE.Material, lots: readonly Lot[], info: PartInfo, apart?: (lot: Lot) => string): void {
    const groups = new Map<string, Lot[]>();
    for (const lot of lots) {
      const key = apart?.(lot) ?? '';
      const list = groups.get(key);
      if (list) list.push(lot);
      else groups.set(key, [lot]);
    }
    this.own(geometry);
    const [matrix, turn, place, size, colour, up] = [
      new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Color(), new THREE.Vector3(0, 1, 0),
    ];
    for (const [key, list] of [...groups].flatMap(([group, all]) => sectorsOf(all).map((part, i) => [`${group}${i}`, part] as const))) {
      const mesh = this.own(new THREE.InstancedMesh(geometry, material, list.length));
      list.forEach((lot, i) => {
        matrix.compose(place.set(lot.x, lot.y, lot.z), turn.setFromAxisAngle(up, lot.yaw), size.set(...lot.scale));
        if (lot.lean) {
          matrix.elements[1] = lot.lean[0] * lot.scale[0];
          matrix.elements[9] = lot.lean[1] * lot.scale[2];
        }
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, colour.setRGB(...lot.tint));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
      mesh.computeBoundingBox();
      mesh.computeBoundingSphere();
      this.holder(info).add(mark(mesh, `${name}@${key}`, info));
    }
  }

  dispose(): void {
    for (const resource of this.owned) resource.dispose();
    this.owned.clear();
    this.group.removeFromParent();
  }
}

/** Build a city in steps. If the build ends early, by `return()` or by an error, all that the city owns by then is freed. */
export function* cityOf<T>(name: string, build: (city: CityExpansion) => Steps<T>): Steps<T> {
  const city = new CityExpansion(name);
  let whole = false;
  try {
    const built = yield* build(city);
    whole = true;
    return built;
  } finally {
    if (!whole) city.dispose();
  }
}

/** Walls, roads and terraces that run on for hundreds of metres, split into one buffer for each sector. */
export class CellSolids {
  /** Side of the small squares that `emit` joins to sectors. */
  private static readonly GRAIN = 16;
  private readonly grains = new Map<string, { x: number; z: number; solids: Solids }>();
  constructor(private readonly uvMeters?: readonly [number, number]) {}

  at(x: number, y: number, z: number, yaw = 0): Solids {
    const [i, j] = [Math.floor(x / CellSolids.GRAIN), Math.floor(z / CellSolids.GRAIN)];
    const key = `${i},${j}`;
    let grain = this.grains.get(key);
    if (!grain) this.grains.set(key, grain = { x: (i + 0.5) * CellSolids.GRAIN, z: (j + 0.5) * CellSolids.GRAIN, solids: new Solids(this.uvMeters) });
    return grain.solids.at(x, y, z, yaw);
  }

  emit(into: CityExpansion, name: string, material: THREE.Material, info: PartInfo): void {
    sectorsOf([...this.grains.values()]).forEach((sector, i) => {
      const joined = new Solids(this.uvMeters);
      for (const { solids } of sector) joined.append(solids);
      into.solid(`${name}@${i}`, joined, material, info);
    });
    this.grains.clear();
  }
}

export interface WallStyle {
  thickness: number;
  height: number;
  tint: Rgb;
  /** Length of one level piece. The top steps down with the slope. */
  step?: number;
  /** Merlons on the outer edge. */
  battlement?: boolean;
  /** 0 to 1: how much of the wall has fallen. Pieces differ in height, and some are gone. */
  ruin?: number;
  foot?: number;
}

/** A wall from point to point on the ground, in level pieces with a foundation below the lowest ground. */
export function wallAlong(
  out: CellSolids, ground: Ground, points: readonly (readonly [number, number])[], style: WallStyle, rand: () => number = () => 0.5,
): void {
  const { thickness: t, height, tint, step = 7, battlement = false, ruin = 0, foot = 1.6 } = style;
  for (let k = 1; k < points.length; k++) {
    const [ax, az] = points[k - 1]!;
    const [bx, bz] = points[k]!;
    const run = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(run / step));
    const yaw = Math.atan2(az - bz, bx - ax);
    const len = run / n;
    for (let i = 0; i < n; i++) {
      const [mx, mz] = [ax + ((bx - ax) * (i + 0.5)) / n, az + ((bz - az) * (i + 0.5)) / n];
      const seat = seatOn(ground, mx, mz, len, t, yaw, 0);
      const fallen = ruin > 0 ? rand() : 0;
      if (fallen < ruin * 0.34 && ruin > 0) continue;
      const h = ruin > 0 ? height * (1 - ruin * (0.35 + 0.65 * rand())) : height;
      const s = out.at(mx, seat.floor, mz, yaw);
      const bottom = seat.low - seat.floor - foot;
      s.box(-len / 2 - 0.05, len / 2 + 0.05, bottom, h, -t / 2, t / 2, tint);
      if (battlement) {
        const teeth = Math.max(1, Math.round(len / 2.6));
        for (let b = 0; b < teeth; b++) {
          const u = ((b + 0.5) / teeth - 0.5) * len;
          s.box(u - 0.62, u + 0.62, h, h + 0.85, t / 2 - 0.55, t / 2, tint);
        }
      }
    }
  }
}

/**
 * A road that lies on the ground like a cloth. It is measured on both edges and in the middle every `step` metres, and its
 * edges go down into the ground.
 */
export function drapedWay(
  out: CellSolids, ground: Ground, points: readonly (readonly [number, number])[], width: number, tint: Rgb,
  { step = 5, lift = 0.16, edge = 0.7 } = {},
): void {
  const line: [number, number][] = [[...points[0]!]];
  for (let k = 1; k < points.length; k++) {
    const [[ax, az], [bx, bz]] = [points[k - 1]!, points[k]!];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / step));
    for (let i = 1; i <= n; i++) line.push([ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n]);
  }
  const rows = line.map(([x, z], i) => {
    const [[ax, az], [bx, bz]] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
    const len = Math.hypot(bx - ax, bz - az) || 1;
    const [sx, sz] = [-(bz - az) / len, (bx - ax) / len];
    return [-0.5, 0, 0.5].map((k): Vec => {
      const [px, pz] = [x + sx * k * width, z + sz * k * width];
      return [px, ground.top(px, pz) + lift, pz];
    }) as [Vec, Vec, Vec];
  });
  const down = ([x, y, z]: Vec): Vec => [x, y - edge, z];
  for (let i = 1; i < rows.length; i++) {
    const [[l0, m0, r0], [l1, m1, r1]] = [rows[i - 1]!, rows[i]!];
    const s = out.at((m0[0] + m1[0]) / 2, 0, (m0[2] + m1[2]) / 2);
    const local = (...q: Vec[]): Vec[] => q.map((p) => s.toLocal(p));
    s.face(tint, ...local(l0, m0, m1, l1)).face(tint, ...local(m0, r0, r1, m1));
    s.face(tint, ...local(l1, down(l1), down(l0), l0)).face(tint, ...local(r0, down(r0), down(r1), r1));
  }
}

/** A packed or paved way that lies on the ground, with short level pieces so it never spans a hollow. */
export function wayAlong(
  out: CellSolids, ground: Ground, points: readonly (readonly [number, number])[], width: number, tint: Rgb,
  { step = 5, lift = 0.09, depth = 1.1 } = {},
): void {
  for (let k = 1; k < points.length; k++) {
    const [ax, az] = points[k - 1]!;
    const [bx, bz] = points[k]!;
    const run = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(run / step));
    const yaw = Math.atan2(az - bz, bx - ax);
    const len = run / n;
    for (let i = 0; i < n; i++) {
      const [mx, mz] = [ax + ((bx - ax) * (i + 0.5)) / n, az + ((bz - az) * (i + 0.5)) / n];
      const seat = seatOn(ground, mx, mz, len, width, yaw, lift);
      out.at(mx, seat.floor, mz, yaw).box(-len / 2 - 0.12, len / 2 + 0.12, seat.low - seat.floor - depth, 0, -width / 2, width / 2, tint);
    }
  }
}

/** True inside a polygon in x and z. */
export function inside(polygon: readonly (readonly [number, number])[], x: number, z: number): boolean {
  let within = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, zi] = polygon[i]!;
    const [xj, zj] = polygon[j]!;
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) within = !within;
  }
  return within;
}

/** Distance from a point to a chain of segments. */
export function distanceToLine(points: readonly (readonly [number, number])[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1]!;
    const [bx, bz] = points[i]!;
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const [ex, ez] = [x - ax - t * dx, z - az - t * dz];
    // `Math.hypot` is slow, and a city asks this millions of times.
    if (Math.abs(ex) < best && Math.abs(ez) < best) best = Math.min(best, Math.hypot(ex, ez));
  }
  return best;
}

/**
 * Tells whether a point lies nearer to one of `lines` than the width that stands with it, plus `pad`. It looks at the points of a
 * line only when the box round that line is near.
 */
export function lineFinder(lines: readonly (readonly [readonly (readonly [number, number])[], number])[]): (x: number, z: number, pad?: number) => boolean {
  const boxed = lines.map(([points, width]) => {
    const [xs, zs] = [points.map((p) => p[0]), points.map((p) => p[1])];
    return { points, width, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  });
  return (x, z, pad = 0) => boxed.some(({ points, width, x0, x1, z0, z1 }) => {
    const reach = width + pad;
    return x > x0 - reach && x < x1 + reach && z > z0 - reach && z < z1 + reach && distanceToLine(points, x, z) < reach;
  });
}

/** Where a figure of `w` × `d` metres stands, turned by `yaw`. It returns no lot where the ground falls more than `fall`. */
export function lotOn(
  ground: Ground, x: number, z: number, w: number, d: number, yaw: number, tint: Rgb, { fall = 3, lift = 0.1, scale = [1, 1, 1] as const as readonly [number, number, number] } = {},
): Lot | null {
  const seat = seatOn(ground, x, z, w * scale[0], d * scale[2], yaw, lift);
  return seat.fall > fall ? null : { x, z, y: seat.floor, yaw, scale, tint };
}

/** How far the foundation of every house goes below its floor. A lot may fall by at most `FOOT - 0.4` metres. */
export const FOOT = 4.4;

/** Footprint of `fourRoomHouse` in metres. */
export const FOUR_ROOM = { w: 10.4, d: 11.4 } as const;

/**
 * The four-room house of Israel in the Iron Age: a broad room at the back, and in front of it an open court between two
 * rows of stone pillars with roofed side rooms. The door is at +z. `upper` adds a second floor over the back room.
 */
export function fourRoomHouse(upper: boolean, wall: Rgb = TINT.fieldstone): THREE.BufferGeometry {
  const s = new Solids([2.6, 2.1]);
  const [w, d] = [FOUR_ROOM.w / 2, FOUR_ROOM.d / 2];
  const back = -d + 3.5;
  s.box(-w, w, -FOOT, 0.05, -d, d, TINT.rubble, 'd', TINT.packedEarth);
  s.room(-w, w, 0.05, 2.75, -d, back, wall, TINT.earthRoof, upper ? 0.1 : 0.85);
  s.opening('s', back, 0, 0.05, 1.1, 1.95);
  if (upper) {
    s.room(-w + 0.05, w - 2.6, 2.8, 5.4, -d + 0.05, back - 0.02, wall, TINT.earthRoof);
    s.opening('s', back - 0.02, -0.9, 2.85, 1, 1.9);
    for (const x of [-3.6, 1.4]) s.opening('n', -d + 0.05, x, 3.8, 0.55, 0.8);
  } else for (const x of [-2.6, 2.4]) s.opening('n', -d, x, 1.6, 0.5, 0.6);
  for (const side of [-1, 1]) {
    // A side room: its outer wall, its roof and the pillars that carry it.
    const [a, b] = side < 0 ? [-w, -w + 0.55] : [w - 0.55, w];
    const [ra, rb] = side < 0 ? [-w, -w + 2.8] : [w - 2.8, w];
    s.box(a, b, 0.05, 2.35, back, d, wall, 'dnu');
    s.box(ra, rb, 2.35, 2.62, back, d - 0.55, TINT.timber, 'n', TINT.earthRoof);
    for (let i = 0; i < 3; i++) {
      const z = back + 1.5 + i * 2.1;
      const x = side * (w - 2.62);
      s.box(x - 0.22, x + 0.22, 0.05, 2.35, z - 0.24, z + 0.24, TINT.ashlar, 'du');
    }
  }
  s.box(-w, -0.7, 0.05, 2.3, d - 0.55, d, wall).box(0.7, w, 0.05, 2.3, d - 0.55, d, wall).box(-0.72, 0.72, 2.0, 2.32, d - 0.5, d - 0.05, TINT.timber, '');
  return s.build();
}

/** The cloth, the stone and the plain earth that all eras share. */
export interface CityMaterials { stone: THREE.Material; cloth: THREE.Material; plain: THREE.Material }

/** A weave of goat hair: dark and light yarns with a seam between the strips. It needs no canvas, so Node can build it. */
export function goatHairWeave(): THREE.DataTexture {
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const yarn = (x + y) % 2 ? 1 : 0.86;
    const strand = 0.9 + 0.1 * Math.sin(y * 2.3 + Math.sin(x * 0.9)) + 0.06 * Math.sin(x * 12.9898 + y * 78.233);
    const seam = y % 32 < 2 ? 0.62 : 1;
    const v = Math.max(0, Math.min(255, Math.round(232 * yarn * strand * seam)));
    data.set([v, Math.round(v * 0.985), Math.round(v * 0.96), 255], (y * n + x) * 4);
  }
  const weave = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  weave.colorSpace = THREE.SRGBColorSpace;
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.minFilter = THREE.LinearMipmapLinearFilter;
  weave.magFilter = THREE.LinearFilter;
  weave.generateMipmaps = true;
  weave.anisotropy = 4;
  weave.needsUpdate = true;
  return weave;
}
