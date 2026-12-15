/**
 * The people of the Beis HaMikdash: 25 Kohanim, the Kohen Gadol and 10 Levi'im.
 *
 * Every figure is sculpted in code. A head is one continuous surface whose
 * relief (brow, sockets, nose, lips, jaw) and whose UVs come from the same
 * measurements, so the photographic face scans land on the matching features.
 * Garments are draped over a torso profile and then bent into the pose, and
 * sleeves are lofted along each posed arm with gravity folds.
 *
 * Local space: metres, feet on y = 0, forward = +Z, the figure's LEFT = +X.
 *
 * Geometry is cached by pose, variant and detail level, and shared between
 * figures. Each figure has four detail levels behind a THREE.LOD. In each, all
 * parts of one material are one mesh on a common set of joints, so a man close
 * by takes about eight draw calls and a man far away one. His shadow is cast by
 * one plain mesh.
 */
import * as THREE from 'three';
import { tagSource } from '../engine/sourceTags';
import { markShadowOnly } from '../engine/visibility';
import { AMAH, ETZBA, KEVESH, KOHANIM_STATIONS, meters } from '../data/dimensions';
import type { Activity, Garment } from '../data/dimensions';
import type { MaterialLibrary } from '../materials/textures';
import type { PhotorealisticSkinMaps } from '../materials/photoTextures';

export interface BuiltKohanim {
  group: THREE.Group;
  update: (elapsed: number) => void;
}

// ---------------------------------------------------------------------------
// Small maths helpers
// ---------------------------------------------------------------------------

type V3 = THREE.Vector3;
type RGB = readonly [number, number, number];
const v3 = (x: number, y: number, z: number): V3 => new THREE.Vector3(x, y, z);
const { clamp, lerp, smoothstep, euclideanModulo } = THREE.MathUtils;
const TAU = Math.PI * 2;
const WHITE: RGB = [1, 1, 1];
const bell = (x: number, centre: number, width: number): number => Math.exp(-(((x - centre) / width) ** 2));
const spow = (x: number, e: number): number => Math.sign(x) * Math.abs(x) ** e;
const grey = (k: number): RGB => [k, k, k];
const mul = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
const linear = (hex: number): RGB => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};

/** Deterministic random numbers (mulberry32). */
export function randomFrom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth curve through sorted [x, y] points (Hermite with limited slopes, so it never overshoots). */
export function curve(points: readonly (readonly [number, number])[]): (x: number) => number {
  const p = [...points].sort((a, b) => a[0] - b[0]);
  const n = p.length;
  const d = p.slice(1).map((q, i) => (q[1] - p[i]![1]) / (q[0] - p[i]![0]));
  const m = p.map((_, i) => {
    if (i === 0) return d[0]!;
    if (i === n - 1) return d[n - 2]!;
    const a = d[i - 1]!;
    const b = d[i]!;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (x) => {
    if (x <= p[0]![0]) return p[0]![1];
    if (x >= p[n - 1]![0]) return p[n - 1]![1];
    let i = 0;
    while (x > p[i + 1]![0]) i++;
    const h = p[i + 1]![0] - p[i]![0];
    const t = (x - p[i]![0]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p[i]![1] + (t3 - 2 * t2 + t) * h * m[i]!
      + (3 * t2 - 2 * t3) * p[i + 1]![1] + (t3 - t2) * h * m[i + 1]!;
  };
}

// ---------------------------------------------------------------------------
// Mesh accumulator
// ---------------------------------------------------------------------------

interface Vertex {
  x: number; y: number; z: number;
  u: number; v: number;
  r: number; g: number; b: number;
  /** Opacity. Only hair uses it. */
  a: number;
  /** Morph offsets, three numbers per target. */
  m: number[] | null;
}

interface GridOptions {
  /** The last column meets the first. */
  closed?: boolean;
  /** For open sheets: the side that faces outwards. */
  outward?: V3;
  /** Unit normals to use in place of those of the surface. */
  normal?: (i: number, j: number, out: V3) => V3;
}

/** Collects smooth-shaded surfaces and writes them out as one geometry. */
export class Sculpt {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly uvs: number[] = [];
  private readonly col: number[] = [];
  private readonly alpha: number[] = [];
  private readonly idx: number[] = [];
  private readonly morph: number[][];
  /** Morph offsets for parts that move as one piece, such as a bell on a hem. */
  rigid: number[] | null = null;
  /** Multiplies every vertex colour added from now on. */
  tint: RGB = WHITE;
  /** Rows of the dome at the end of a tube. */
  domeRows = 3;

  constructor(morphTargets = 0) {
    this.morph = Array.from({ length: morphTargets }, () => []);
  }

  private push(p: Vertex): void {
    this.pos.push(p.x, p.y, p.z);
    this.nor.push(0, 0, 0);
    this.uvs.push(p.u, p.v);
    this.col.push(p.r * this.tint[0], p.g * this.tint[1], p.b * this.tint[2]);
    this.alpha.push(p.a);
    const m = p.m ?? this.rigid;
    for (let k = 0; k < this.morph.length; k++) {
      this.morph[k]!.push(m?.[k * 3] ?? 0, m?.[k * 3 + 1] ?? 0, m?.[k * 3 + 2] ?? 0);
    }
  }

  /** A (rows + 1) × (cols + 1) sheet. Normals are smooth, and welded at seams and poles. */
  grid(rows: number, cols: number, at: (i: number, j: number, out: Vertex) => void, options: GridOptions = {}): this {
    const base = this.pos.length / 3;
    const w = cols + 1;
    const p: Vertex = { x: 0, y: 0, z: 0, u: 0, v: 0, r: 1, g: 1, b: 1, a: 1, m: null };
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= cols; j++) {
        p.r = p.g = p.b = p.a = 1;
        p.m = null;
        at(i, j, p);
        this.push(p);
      }
    }
    const { pos, nor } = this;
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const tri = (a: number, b: number, c: number): void => {
      e1.set(pos[b * 3]! - pos[a * 3]!, pos[b * 3 + 1]! - pos[a * 3 + 1]!, pos[b * 3 + 2]! - pos[a * 3 + 2]!);
      e2.set(pos[c * 3]! - pos[a * 3]!, pos[c * 3 + 1]! - pos[a * 3 + 1]!, pos[c * 3 + 2]! - pos[a * 3 + 2]!);
      e1.cross(e2);
      for (const q of [a, b, c]) {
        nor[q * 3]! += e1.x;
        nor[q * 3 + 1]! += e1.y;
        nor[q * 3 + 2]! += e1.z;
      }
    };
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const a = base + i * w + j;
        tri(a, a + w, a + 1);
        tri(a + 1, a + w, a + w + 1);
      }
    }
    const share = (list: number[]): void => {
      let x = 0;
      let y = 0;
      let z = 0;
      for (const q of list) { x += nor[q * 3]!; y += nor[q * 3 + 1]!; z += nor[q * 3 + 2]!; }
      for (const q of list) { nor[q * 3] = x; nor[q * 3 + 1] = y; nor[q * 3 + 2] = z; }
    };
    let facing = 0;
    for (let i = 0; i <= rows; i++) {
      const row = Array.from({ length: w }, (_, j) => base + i * w + j);
      const a = row[0]!;
      const mid = row[w >> 1]!;
      const q = row[w >> 2]!;
      const pole = Math.abs(pos[a * 3]! - pos[mid * 3]!) + Math.abs(pos[a * 3 + 1]! - pos[mid * 3 + 1]!)
        + Math.abs(pos[a * 3 + 2]! - pos[mid * 3 + 2]!) + Math.abs(pos[a * 3]! - pos[q * 3]!) < 1e-7;
      if (pole) share(row);
      else if (options.closed) share([a, row[cols]!]);
      let cx = 0;
      let cy = 0;
      let cz = 0;
      if (!options.outward) {
        for (const k of row) { cx += pos[k * 3]!; cy += pos[k * 3 + 1]!; cz += pos[k * 3 + 2]!; }
        cx /= w; cy /= w; cz /= w;
      }
      for (const k of row) {
        facing += options.outward
          ? nor[k * 3]! * options.outward.x + nor[k * 3 + 1]! * options.outward.y + nor[k * 3 + 2]! * options.outward.z
          : nor[k * 3]! * (pos[k * 3]! - cx) + nor[k * 3 + 1]! * (pos[k * 3 + 1]! - cy) + nor[k * 3 + 2]! * (pos[k * 3 + 2]! - cz);
      }
    }
    const sign = facing < 0 ? -1 : 1;
    for (let k = base * 3; k < nor.length; k += 3) {
      const l = sign / (Math.hypot(nor[k]!, nor[k + 1]!, nor[k + 2]!) || 1);
      nor[k]! *= l; nor[k + 1]! *= l; nor[k + 2]! *= l;
    }
    if (options.normal) {
      for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) options.normal(i, j, e1).toArray(nor, (base + i * w + j) * 3);
    }
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const a = base + i * w + j;
        if (sign > 0) this.idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
        else this.idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
      }
    }
    return this;
  }

  /** A round or oval tube along a path, with closed ends. */
  tube(path: readonly V3[], radius: (t: number, angle: number) => number, sides: number, options: {
    color?: (t: number, angle: number) => RGB;
    uv?: (t: number, angle: number) => readonly [number, number];
    /** Round the first or last end with a dome. */
    domeStart?: boolean; domeEnd?: boolean;
  } = {}): this {
    const n = path.length;
    const frames = transportFrames(path);
    const cap = this.domeRows;
    const pre = options.domeStart ? cap : 1;
    const post = options.domeEnd ? cap : 1;
    const rows = n - 1 + pre + post;
    return this.grid(rows, sides, (i, j, o) => {
      const a = (j / sides) * TAU;
      let k = i - pre;
      let shrink = 1;
      let push = 0;
      if (k < 0) {
        const f = options.domeStart ? (-k / cap) * (Math.PI / 2) : Math.PI / 2;
        shrink = Math.cos(f);
        push = options.domeStart ? -Math.sin(f) : 0;
        k = 0;
      } else if (k > n - 1) {
        const f = options.domeEnd ? ((k - n + 1) / cap) * (Math.PI / 2) : Math.PI / 2;
        shrink = Math.cos(f);
        push = options.domeEnd ? Math.sin(f) : 0;
        k = n - 1;
      }
      if (shrink < 1e-6) shrink = 0;
      const t = k / (n - 1);
      const r = radius(t, a);
      const { tangent, side, up } = frames[k]!;
      const c = Math.cos(a) * r * shrink;
      const s = Math.sin(a) * r * shrink;
      const q = path[k]!;
      const along = push * radius(t, 0);
      o.x = q.x + side.x * c + up.x * s + tangent.x * along;
      o.y = q.y + side.y * c + up.y * s + tangent.y * along;
      o.z = q.z + side.z * c + up.z * s + tangent.z * along;
      const uv = options.uv?.(t, a);
      o.u = uv ? uv[0] : j / sides;
      o.v = uv ? uv[1] : t;
      const color = options.color?.(t, a);
      if (color) { o.r = color[0]; o.g = color[1]; o.b = color[2]; }
    }, { closed: true });
  }

  /** A surface of revolution around local Y, placed with a matrix. Profile is [radius, height]. */
  turned(profile: readonly (readonly [number, number])[], sides: number, place: THREE.Matrix4, options: {
    color?: (i: number, angle: number) => RGB; radius?: (i: number, angle: number) => number;
  } = {}): this {
    const q = new THREE.Vector3();
    return this.grid(profile.length - 1, sides, (i, j, o) => {
      const a = (j / sides) * TAU;
      const r = profile[i]![0] * (options.radius?.(i, a) ?? 1);
      q.set(Math.sin(a) * r, profile[i]![1], Math.cos(a) * r).applyMatrix4(place);
      o.x = q.x; o.y = q.y; o.z = q.z;
      o.u = (j / sides) * 2;
      o.v = i / (profile.length - 1);
      const c = options.color?.(i, a);
      if (c) { o.r = c[0]; o.g = c[1]; o.b = c[2]; }
    }, { closed: true });
  }

  /** An ellipsoid. Columns of `place` are its half-axes. */
  blob(place: THREE.Matrix4, sides = 12, color: RGB = WHITE, uv?: readonly [number, number]): this {
    const rows = Math.max(4, sides >> 1);
    const q = new THREE.Vector3();
    return this.grid(rows, sides, (i, j, o) => {
      const t = (i / rows) * Math.PI;
      const a = (j / sides) * TAU;
      const s = i === 0 || i === rows ? 0 : Math.sin(t);
      q.set(s * Math.sin(a), Math.cos(t), s * Math.cos(a)).applyMatrix4(place);
      o.x = q.x; o.y = q.y; o.z = q.z;
      o.u = uv ? uv[0] : j / sides;
      o.v = uv ? uv[1] : i / rows;
      o.r = color[0]; o.g = color[1]; o.b = color[2];
    }, { closed: true });
  }

  /** Flat-shaded triangles, for cut stones. Each corner is [position, u, v]. */
  facets(list: readonly (readonly [V3, number, number])[], centre: V3): this {
    for (let i = 0; i < list.length; i += 3) {
      const [a, b, c] = [list[i]!, list[i + 1]!, list[i + 2]!];
      const n = b[0].clone().sub(a[0]).cross(c[0].clone().sub(a[0])).normalize();
      const mid = a[0].clone().add(b[0]).add(c[0]).divideScalar(3).sub(centre);
      const flip = n.dot(mid) < 0;
      if (flip) n.negate();
      for (const [p, u, v] of flip ? [a, c, b] : [a, b, c]) {
        this.idx.push(this.pos.length / 3);
        this.pos.push(p.x, p.y, p.z);
        this.nor.push(n.x, n.y, n.z);
        this.uvs.push(u, v);
        this.col.push(1, 1, 1);
        this.alpha.push(1);
      }
    }
    return this;
  }

  /**
   * A card of fine strands. Both long edges fade out, so no cut edge shows.
   * Normals are given, so a mass of cards shades as one soft volume.
   */
  strands(path: readonly V3[], side: V3, width: (t: number) => number, normals: readonly V3[], color: RGB | ((t: number) => RGB),
    u0: number, u1: number, v0 = 0, v1 = 1, opacity = 1): this {
    const base = this.pos.length / 3;
    const n = path.length;
    const across = [-1, -0.45, 0.45, 1];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const w = width(t) / 2;
      const nn = normals[i]!;
      // Roots sit in the shade of the strands above them.
      const k = lerp(0.72, 1.04, smoothstep(t, 0, 0.6));
      const tint = typeof color === 'function' ? color(t) : color;
      for (const s of across) {
        // The card bows around its length like a lock.
        const bow = (1 - s * s) * w * 0.18;
        this.pos.push(
          path[i]!.x + side.x * w * s + nn.x * bow, path[i]!.y + side.y * w * s + nn.y * bow, path[i]!.z + side.z * w * s + nn.z * bow);
        const nx = nn.x + side.x * s * 0.3;
        const ny = nn.y + side.y * s * 0.3;
        const nz = nn.z + side.z * s * 0.3;
        const l = 1 / Math.hypot(nx, ny, nz);
        this.nor.push(nx * l, ny * l, nz * l);
        this.uvs.push(lerp(u0, u1, (s + 1) / 2), lerp(v0, v1, t));
        this.col.push(tint[0] * k, tint[1] * k, tint[2] * k);
        this.alpha.push(Math.abs(s) === 1 ? 0 : opacity);
        for (const m of this.morph) m.push(0, 0, 0);
      }
      if (i === 0) continue;
      for (let j = 0; j < across.length - 1; j++) {
        const a = base + i * across.length + j;
        const b = a - across.length;
        this.idx.push(b, b + 1, a, b + 1, a + 1, a);
      }
    }
    return this;
  }

  get empty(): boolean { return this.idx.length === 0; }

  /** Move upright work into a pose. */
  bend(posture: Posture): this {
    const p = new THREE.Vector3();
    const { pos, nor } = this;
    for (let k = 0; k < pos.length; k += 3) {
      const a = posture.angle(pos[k + 1]!);
      posture.apply(p.set(pos[k]!, pos[k + 1]!, pos[k + 2]!));
      pos[k] = p.x; pos[k + 1] = p.y; pos[k + 2] = p.z;
      const ny = nor[k + 1]!;
      const nz = nor[k + 2]!;
      nor[k + 1] = ny * Math.cos(a) - nz * Math.sin(a);
      nor[k + 2] = ny * Math.sin(a) + nz * Math.cos(a);
    }
    return this;
  }

  /** The triangles without those that a pole or a closed end has folded to a line. */
  private solid(): number[] {
    const { pos, idx } = this;
    const same = (a: number, b: number): boolean =>
      Math.abs(pos[a * 3]! - pos[b * 3]!) + Math.abs(pos[a * 3 + 1]! - pos[b * 3 + 1]!) + Math.abs(pos[a * 3 + 2]! - pos[b * 3 + 2]!) < 1e-8;
    const out: number[] = [];
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [idx[i]!, idx[i + 1]!, idx[i + 2]!];
      if (!same(a, b) && !same(b, c) && !same(a, c)) out.push(a, b, c);
    }
    return out;
  }

  /** The smallest rounded grain: eight triangles with smooth normals. */
  bead(x: number, y: number, z: number, radius: number, color: RGB = WHITE): this {
    const base = this.pos.length / 3;
    for (const [nx, ny, nz] of [[0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1, 0]] as const) {
      this.push({ x: x + nx * radius, y: y + ny * radius, z: z + nz * radius, u: 0.5, v: 0.5, r: color[0], g: color[1], b: color[2], a: 1, m: null });
      this.nor.splice(-3, 3, nx, ny, nz);
    }
    for (let k = 0; k < 4; k++) {
      const a = base + 1 + k;
      const b = base + 1 + ((k + 1) % 4);
      this.idx.push(base, b, a, base + 5, a, b);
    }
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    if (this.alpha.some((a) => a < 1)) {
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.alpha.flatMap((a, i) => [this.col[i * 3]!, this.col[i * 3 + 1]!, this.col[i * 3 + 2]!, a]), 4));
    } else {
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    }
    g.setIndex(this.solid());
    if (this.morph.length) {
      g.morphAttributes.position = this.morph.map((m) => new THREE.Float32BufferAttribute(m, 3));
      g.morphTargetsRelative = true;
    }
    g.computeBoundingSphere();
    return g;
  }
}

interface Frame { tangent: V3; side: V3; up: V3 }

/** Frames along a path that turn as little as possible. */
function transportFrames(path: readonly V3[]): Frame[] {
  const n = path.length;
  const out: Frame[] = [];
  let up = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const tangent = path[Math.min(n - 1, i + 1)]!.clone().sub(path[Math.max(0, i - 1)]!).normalize();
    if (i === 0) up.set(0, 1, 0).addScaledVector(tangent, -tangent.y);
    if (i === 0 && up.lengthSq() < 1e-3) up.set(0, 0, 1).addScaledVector(tangent, -tangent.z);
    up = up.clone().addScaledVector(tangent, -up.dot(tangent)).normalize();
    out.push({ tangent, up, side: new THREE.Vector3().crossVectors(up, tangent).normalize() });
  }
  return out;
}

export const place = (x: number, y: number, z: number, sx = 1, sy = sx, sz = sx): THREE.Matrix4 =>
  new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z);

/** Matrix whose Y axis points along `dir`. */
function along(origin: V3, dir: V3, scale = 1): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir.clone().normalize());
  return new THREE.Matrix4().compose(origin, q, v3(scale, scale, scale));
}

export function spline(points: readonly V3[], steps: number): V3[] {
  return new THREE.CatmullRomCurve3([...points], false, 'centripetal').getPoints(steps);
}

// ---------------------------------------------------------------------------
// Level of detail
// ---------------------------------------------------------------------------

/** 0 = face to face, 1 = a few steps away, 2 = across a court, 3 = far away. */
type Tier = 0 | 1 | 2 | 3;
interface Detail {
  readonly tier: Tier;
  readonly headCols: number; readonly headRows: number;
  readonly robeCols: number; readonly robeRows: number;
  readonly sleeveCols: number; readonly sleeveRows: number;
  /** Sides of a finger or toe. */
  readonly digit: number;
  /** Sides of a turned vessel. */
  readonly round: number;
  /** Corners of a band around the body or the head. */
  readonly wrap: number;
}
const HERO: Detail = {
  tier: 0, headCols: 60, headRows: 54, robeCols: 112, robeRows: 22, sleeveCols: 18, sleeveRows: 22, digit: 6, round: 24, wrap: 40,
};
const NEAR: Detail = {
  tier: 1, headCols: 34, headRows: 30, robeCols: 72, robeRows: 11, sleeveCols: 11, sleeveRows: 14, digit: 4, round: 14, wrap: 24,
};
const MID: Detail = {
  tier: 2, headCols: 14, headRows: 14, robeCols: 30, robeRows: 7, sleeveCols: 6, sleeveRows: 7, digit: 3, round: 10, wrap: 10,
};
const FAR: Detail = {
  tier: 3, headCols: 8, headRows: 8, robeCols: 16, robeRows: 5, sleeveCols: 5, sleeveRows: 4, digit: 3, round: 6, wrap: 8,
};
/** The constant that belongs to a detail level. */
const by = (detail: Detail, hero: number, near: number, mid: number, far: number): number => [hero, near, mid, far][detail.tier]!;
/**
 * Metres from the camera at which each detail level begins. In a 1080-line frame a man is
 * 790 pixels tall where NEAR begins, 230 where MID does and 80 where FAR does.
 */
const LEVELS: readonly (readonly [detail: Detail, distance: number])[] = [[HERO, 0], [NEAR, 2.6], [MID, 9], [FAR, 25]];
/** Parts thinner than the grain of the shadow map. */
/** Torah source entries for the garments that have one of their own, by mesh name. */
const GARMENT_SOURCES: Readonly<Record<string, string>> = {
  Choshen: 'choshen_mishpat',
  'Choshen stones': 'choshen_mishpat',
  'Choshen settings': 'choshen_mishpat',
  Tzitz: 'tzitz',
  'Tzitz rim': 'tzitz',
  'Tzitz ribbons': 'tzitz',
  Ephod: 'ephod',
  'Ephod rings and chains': 'ephod',
  'Shoham stones': 'ephod',
  Meil: 'meil',
  'Meil binding': 'meil',
  Paamonim: 'meil',
  Rimonim: 'meil',
  'Meil armhole L': 'meil',
  'Meil armhole R': 'meil',
  'Techeiles cords': 'choshen_mishpat',
};

/** Service of the Kohen Gadol on Yom Kippur. He has no station in the blueprint for it. */
export type YomKippurPose =
  /** Both hands pressed on the head of the offering, for Semicha and Viduy. */
  | 'viduy'
  /** Hands spread to heaven at the height of the shoulders. */
  | 'prayer'
  /** The fire-pan in his right hand and the ladle of Ketores in his left. Yoma 5:1. */
  | 'ketores_lifnim'
  /** The basin in his left hand and the first finger of his right hand stretched out. Yoma 5:3–4. */
  | 'sprinkling';
type Pose = Activity | YomKippurPose;
/** The four white garments replace the eight of gold. Vayikra 16:4. */
type Garb = Garment | 'kohen_gadol_lavan';

/** Torah source entry for what a figure holds or does. His garments have their own. */
const ACTIVITY_SOURCES: Readonly<Record<Pose, string>> = {
  viduy: 'kohen_gadol',
  prayer: 'kohen_gadol',
  ketores_lifnim: 'avodah_ketores',
  sprinkling: 'avodah_mizrak',
  incense_offering: 'avodah_ketores',
  menorah_tending: 'avodah_menorah',
  shulchan_service: 'avodah_shulchan',
  altar_fire: 'avodah_mizbeach',
  ascending_ramp: 'avodah_ramp',
  kiyor_washing: 'avodah_kiyor',
  trumpet_blowing: 'avodah_chatzotzros',
  carrying_mizrak: 'avodah_mizrak',
  levite_harp: 'musical_instruments',
  birchas_kohanim: 'avodah_birchas_kohanim',
  gate_guard: 'avodah_guards',
};

/**
 * Men whose hands are empty have nothing to carry the entry of their task, so it
 * belongs to the whole figure. The others open the entry for their garments.
 */
const FIGURE_SOURCES: Partial<Readonly<Record<Activity, string>>> = {
  kiyor_washing: 'avodah_kiyor',
  birchas_kohanim: 'avodah_birchas_kohanim',
  gate_guard: 'avodah_guards',
};

const CASTS_NOTHING = /^(Eyes|Tzitz|Choshen|Shoham|Ephod rings|Avnet knot|Paamonim|Rimonim|Techeiles cords|Meil armhole|Meil binding)/;

// ---------------------------------------------------------------------------
// The head
// ---------------------------------------------------------------------------
// Head space: origin between the pupils' height and the ear axis. h = metres
// above the pupils, x = the figure's left, z = forward.

/** Where the features sit in one scan, measured on the 1024 px image. */
interface FaceScan {
  /** Metres covered by the whole image width. From the distance between the pupils (63 mm). */
  readonly scale: number;
  /** [h, v] pairs. */
  readonly v: (h: number) => number;
  /** How far the photographed beard stands off the jaw, in metres. */
  readonly swell: number;
}
/** Lit skin of the faces. The scans are darker and redder everywhere outside the face. */
const SKIN_TONE = linear(0xcb9b7e);
/** Tint that brings the photograph around (u, v) to `SKIN_TONE`. It keeps the pores and evens out the shading. */
type SkinTint = (u: number, v: number) => RGB;

const SKIN_CELLS = 48;
function measureSkin(map: THREE.Texture): Float64Array {
  const n = SKIN_CELLS;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(map.image as CanvasImageSource, 0, 0, n, n);
  const { data } = ctx.getImageData(0, 0, n, n);
  const c = new THREE.Color();
  const cells = new Float64Array(n * n * 3);
  for (let i = 0; i < n * n; i++) {
    c.setRGB(data[i * 4]! / 255, data[i * 4 + 1]! / 255, data[i * 4 + 2]! / 255, THREE.SRGBColorSpace);
    c.toArray(cells, i * 3);
  }
  return cells;
}

function skinTint(cells: Float64Array): SkinTint {
  const n = SKIN_CELLS;
  return (u, v) => {
    const x = clamp(u * n - 0.5, 0, n - 1.001);
    const y = clamp((1 - v) * n - 0.5, 0, n - 1.001);
    const i = Math.floor(x);
    const j = Math.floor(y);
    const at = (j * n + i) * 3;
    const next = at + n * 3;
    const channel = (k: 0 | 1 | 2): number => SKIN_TONE[k] / Math.max(0.02, lerp(
      lerp(cells[at + k]!, cells[at + 3 + k]!, x - i),
      lerp(cells[next + k]!, cells[next + 3 + k]!, x - i), y - j));
    return [channel(0), channel(1), channel(2)];
  };
}
const px = (y: number): number => 1 - y / 1024;
function faceScan(pupil: number, brow: number, eye: number, noseBase: number, mouth: number, swell: number): FaceScan {
  const scale = 0.063 / ((pupil * 2) / 1024);
  return {
    scale,
    swell,
    v: curve([
      [-0.2, px(mouth) - 0.132 / scale], [-0.1, px(mouth) - 0.033 / scale],
      [-0.067, px(mouth)], [-0.0465, px(noseBase)], [0, px(eye)], [0.017, px(brow)], [0.05, px(brow) + 0.033 / scale],
      [0.118, px(70)],
    ]),
  };
}
const SCANS = {
  gadol: faceScan(110, 402, 455, 612, 688, 0.0052),
  kohen: faceScan(105, 385, 433, 588, 660, 0.0034),
  young: faceScan(99.5, 397, 446, 586, 657, 0.003),
} as const;
type ScanName = keyof typeof SCANS;

const HEAD_TOP = 0.118;
const CHIN = -0.118;
const headHalfWidth = curve([
  [-0.118, 0.047], [-0.1, 0.055], [-0.08, 0.0605], [-0.06, 0.065], [-0.04, 0.0692], [-0.02, 0.0728], [0, 0.0752], [0.02, 0.0768], [0.03, 0.077],
]);
const headFront = curve([
  [-0.118, 0.076], [-0.112, 0.085], [-0.1, 0.0885], [-0.085, 0.0875], [-0.07, 0.0895], [-0.055, 0.09], [-0.04, 0.0885],
  [-0.02, 0.0875], [0, 0.0885], [0.02, 0.0925], [0.03, 0.093],
]);
const headBack = curve([
  [-0.118, 0.044], [-0.1, 0.053], [-0.08, 0.0645], [-0.06, 0.0755], [-0.04, 0.086], [-0.02, 0.094], [0, 0.0985], [0.02, 0.1], [0.03, 0.1],
]);
const noseRidge = curve([
  [-0.06, 0], [-0.0535, 0.0002], [-0.0495, 0.0022], [-0.0462, 0.0105], [-0.0432, 0.02], [-0.0395, 0.0245], [-0.034, 0.0238], [-0.025, 0.0182],
  [-0.015, 0.0124], [-0.005, 0.0072], [0.004, 0.0032], [0.013, 0.0006], [0.02, 0],
]);
const noseWidth = curve([[-0.05, 0.0075], [-0.039, 0.0086], [-0.028, 0.0073], [-0.012, 0.006], [0.004, 0.0062], [0.014, 0.009]]);

const EYE_X = 0.0315;
const EYE_Z = 0.0792;
const eyeOpening = (dx: number, h: number): number => Math.hypot(dx / 0.0132, (h + 0.0002) / (h > 0 ? 0.0056 : 0.0052));
const eyeSurface = (dx: number, h: number): number => EYE_Z - (dx * dx + h * h * 1.3) / (2 * 0.0155);

/** Facial relief added to the plain skull, in metres along +Z. */
function relief(x: number, h: number): number {
  const a = Math.abs(x);
  let d = noseRidge(h) * Math.exp(-((a / noseWidth(h)) ** 2.3));
  // Wings of the nose, the crease behind them and the nostrils.
  d += 0.0098 * Math.exp(-(((a - 0.0128) / 0.0052) ** 2) - ((h + 0.0392) / 0.0062) ** 2);
  d -= 0.0016 * Math.exp(-(((a - 0.0205) / 0.003) ** 2) - ((h + 0.04) / 0.008) ** 2);
  d -= 0.0042 * Math.exp(-(((a - 0.0072) / 0.0034) ** 2) - ((h + 0.0478) / 0.0026) ** 2);
  // Brow ridge and the hollows of the eyes.
  d += 0.0042 * Math.exp(-(((a - 0.026) / 0.019) ** 2) - ((h - 0.0155) / 0.0072) ** 2);
  d -= 0.0072 * Math.exp(-(((a - 0.03) / 0.0165) ** 2) - ((h + 0.001) / 0.0105) ** 2);
  d -= 0.0035 * Math.exp(-(((a - 0.0155) / 0.0055) ** 2) - ((h - 0.001) / 0.008) ** 2);
  // Cheekbones and the hollow below.
  d += 0.0046 * Math.exp(-(((a - 0.046) / 0.0165) ** 2) - ((h + 0.023) / 0.0125) ** 2);
  d -= 0.0032 * Math.exp(-(((a - 0.047) / 0.015) ** 2) - ((h + 0.056) / 0.016) ** 2);
  // Fold from the nose to the corner of the mouth.
  const fold = 0.0195 + clamp((-0.04 - h) / 0.028, 0, 1) * 0.0105;
  d -= 0.0013 * Math.exp(-(((a - fold) / 0.0032) ** 2)) * smoothstep(h, -0.074, -0.06) * (1 - smoothstep(h, -0.046, -0.036));
  // Muzzle, philtrum and lips.
  d += 0.0052 * Math.exp(-((a / 0.0235) ** 2.6) - ((h + 0.0665) / 0.0155) ** 2);
  const ridge = Math.exp(-(((a - 0.0042) / 0.0017) ** 2)) - 0.9 * Math.exp(-((a / 0.0026) ** 2));
  d += 0.0011 * ridge * Math.exp(-(((h + 0.0555) / 0.0042) ** 2));
  const lip = Math.exp(-((a / 0.0215) ** 4));
  const bow = -0.0622 + 0.0011 * Math.exp(-(((a - 0.0045) / 0.004) ** 2)) - 0.0000035 * (a * 1000) ** 2;
  d += 0.0031 * lip * Math.exp(-(((h - bow) / 0.0031) ** 2));
  d += 0.0037 * lip * Math.exp(-(((h + 0.0724 - a * 0.06) / 0.0036) ** 2));
  d -= 0.0026 * Math.exp(-((a / 0.0245) ** 6)) * Math.exp(-(((h + 0.067) / 0.0013) ** 2));
  d -= 0.0015 * Math.exp(-(((a - 0.0262) / 0.0035) ** 2) - ((h + 0.0675) / 0.004) ** 2);
  // Chin.
  d -= 0.003 * Math.exp(-((a / 0.017) ** 2) - ((h + 0.0845) / 0.0052) ** 2);
  d += 0.0052 * Math.exp(-((a / 0.0165) ** 2) - ((h + 0.1025) / 0.0105) ** 2);
  return d;
}

/** Skin surface at an angle around the head (0 = front) and a height. */
function skullPoint(phi: number, h: number, out: V3): V3 {
  const hh = Math.min(h, 0.03);
  const dome = h > 0.02 ? Math.max(0, 1 - ((h - 0.02) / (HEAD_TOP - 0.02)) ** 2.15) ** 0.47 : 1;
  const s = Math.sin(phi);
  const c = Math.cos(phi);
  const x = headHalfWidth(hh) * dome * spow(s, 0.94);
  let z = c > 0 ? headFront(hh) * dome * c ** 0.9 : headBack(hh) * dome * c;
  if (c > 0) {
    const front = smoothstep(c, 0.05, 0.5);
    z += relief(x, h) * front;
    // Eyelids wrap a round eyeball. The opening itself sits just behind the glossy eye.
    const dx = Math.abs(x) - EYE_X;
    const q = eyeOpening(dx, h);
    if (q < 2.6) {
      const ball = eyeSurface(dx, h);
      const lid = q < 1 ? -0.0016 : lerp(-0.0002, 0.0013, smoothstep(q, 1, 1.22));
      z = lerp(z, ball + lid, smoothstep(2.6 - q, 0, 1.35));
    }
  }
  return out.set(x, h, z);
}

/** Sideways position in the scan. Straight-on across the face, then unrolled around the side. */
const sideOffset = curve([[0, 0], [0.6, 0.155], [0.95, 0.2], [1.25, 0.226], [1.6, 0.25], [1.72, 0.27], [2.0, 0.4], [2.4, 0.445], [Math.PI, 0.499]]);
function scanU(scan: FaceScan, phi: number, x: number): number {
  const a = Math.abs(phi);
  const u = lerp(Math.abs(x) / scan.scale, sideOffset(a), smoothstep(a, 0.5, 0.95));
  return 0.5 + Math.sign(x || phi) * u;
}

/** Row heights: dense over the face, sparse on the crown. Rows after the chin close the jaw underneath. */
function headRows(count: number): { h: number; tuck: number }[] {
  const under = Math.max(4, Math.round(count * 0.09));
  const visible = count - under;
  const density = (h: number): number => 0.3 + 1.1 * smoothstep(h, -0.1, -0.085) * (1 - smoothstep(h, 0.024, 0.04)) + 0.5 * bell(h, -0.066, 0.011);
  const samples = 600;
  const sums = [0];
  for (let i = 1; i <= samples; i++) sums.push(sums[i - 1]! + density(lerp(HEAD_TOP, CHIN, (i - 0.5) / samples)));
  const rows: { h: number; tuck: number }[] = [];
  let k = 0;
  for (let i = 0; i <= visible; i++) {
    const want = (i / visible) * sums[samples]!;
    while (k < samples && sums[k + 1]! < want) k++;
    const f = k >= samples ? 0 : (want - sums[k]!) / (sums[k + 1]! - sums[k]!);
    rows.push({ h: lerp(HEAD_TOP, CHIN, Math.min(1, (k + f) / samples)), tuck: 0 });
  }
  for (let i = 1; i <= under; i++) rows.push({ h: CHIN, tuck: i / under });
  return rows;
}

/**
 * One continuous sculpted head with ears. The UVs are measured from `scan`, so
 * the pupils, nostrils, lips and ears of the photograph sit on their relief.
 */
function createSculptedHeadGeometry(scan: FaceScan, detail: Detail, skin: SkinTint): THREE.BufferGeometry {
  const sculpt = new Sculpt();
  const rows = headRows(detail.headRows);
  const cols = detail.headCols;
  const p = new THREE.Vector3();
  sculpt.grid(rows.length - 1, cols, (i, j, o) => {
    const s = (j / cols) * 2 - 1;
    const phi = Math.PI * (0.4 * s + 0.6 * s ** 3);
    const { h, tuck } = rows[i]!;
    beardedPoint(phi, i === 0 ? HEAD_TOP : h, scan.swell, p);
    const front = Math.max(0, Math.cos(phi));
    o.u = scanU(scan, phi, p.x);
    if (tuck > 0) {
      // Floor of the jaw, rising towards the throat.
      const k = Math.cos((tuck * Math.PI) / 2);
      p.x *= lerp(0.55, 1, k);
      p.z = lerp(-0.012 + (p.z + 0.012) * 0.45, p.z, k);
      p.y += 0.016 * Math.sin((tuck * Math.PI) / 2) - 0.007 * Math.sin(tuck * Math.PI) * (1 - front);
    }
    o.x = p.x; o.y = p.y; o.z = p.z;
    o.v = scan.v(h) - tuck * 0.06;
    // Contact shade: inner eye corners, under the nose, under the jaw, below the turban.
    const a = Math.abs(p.x);
    let k = 1 - 0.3 * Math.exp(-(((a - 0.0155) / 0.006) ** 2) - ((h - 0.002) / 0.007) ** 2) * smoothstep(front, 0.4, 0.8);
    k *= 1 - 0.28 * Math.exp(-((a / 0.012) ** 2) - ((h + 0.0495) / 0.003) ** 2) * smoothstep(front, 0.4, 0.8);
    k *= 1 - 0.45 * tuck;
    k *= 1 - 0.18 * smoothstep(Math.abs(phi), 1.5, 2.1);
    // Behind the ears the photograph turns brown. Bring it to the tone of the face and neck.
    const behind = smoothstep(Math.abs(phi), 1.64, 1.95);
    const tint = skin(o.u, o.v).map((c) => lerp(1, c, behind));
    const warm = (1 - k) * (1 - behind);
    o.r = k * lerp(1, 0.94, behind) * tint[0]!; o.g = k * lerp(1, 0.97, warm) * tint[1]!; o.b = k * lerp(lerp(1, 0.94, warm), 1.1, behind) * tint[2]!;
  }, { closed: true });

  // Ears. The scan shows each ear opened out flat, so a relief disc fits it directly.
  if (detail.tier === 3) return sculpt.build();
  const rings = by(detail, 7, 4, 2, 0);
  const spokes = by(detail, 20, 12, 7, 0);
  for (const side of [-1, 1]) {
    for (const back of [false, true]) {
      sculpt.grid(rings, spokes, (i, j, o) => {
        const r = i / rings;
        const a = (j / spokes) * TAU;
        const up = Math.cos(a) * r;
        const rear = Math.sin(a) * r;
        // Egg outline: wide above, narrowing to the lobe.
        const halfW = 0.0172 * (up > 0 ? 1 : 1 - 0.42 * up * up);
        const e = rear * halfW - (up < 0 ? up * up * 0.005 : 0);
        const y = -0.0225 + up * 0.031;
        const rim = Math.exp(-(((r - 0.87) / 0.1) ** 2)) * smoothstep(rear + up * 0.6, -0.75, 0.1);
        const inner = Math.exp(-(((r - 0.56) / 0.1) ** 2)) * smoothstep(rear + up * 0.25, -0.15, 0.35);
        const bowl = Math.exp(-(((rear + 0.12) / 0.4) ** 2) - ((up + 0.12) / 0.36) ** 2);
        const tragus = Math.exp(-(((rear + 0.72) / 0.2) ** 2) - ((up + 0.1) / 0.2) ** 2);
        let lift = 0.0046 * rim + 0.0034 * inner - 0.0075 * bowl + 0.004 * tragus + 0.0035 * smoothstep(-up, 0.6, 0.95);
        lift *= smoothstep(1 - r, 0, 0.1);
        // The back stays behind the deepest part of the bowl, or the sky shows through the ear.
        if (back) lift = -0.0035 * Math.sqrt(Math.max(0, 1 - r * r)) - 0.0078 * bowl * smoothstep(1 - r, 0, 0.1);
        // The front edge is fused to the head. The rear edge stands out by about 25 degrees.
        const open = e + 0.016;
        o.x = side * (0.0705 + open * 0.5 + lift * 0.85);
        o.y = y;
        o.z = 0.006 - open * 0.86 + lift * 0.35 - y * 0.12;
        o.u = 0.5 + side * (0.327 + (e / halfW) * 0.058 * (halfW / 0.0172));
        o.v = scan.v(0) - 0.0775 + up * 0.103;
        const k = (back ? 0.72 : 1) * (1 - 0.35 * bowl);
        o.r = k; o.g = k * 0.985; o.b = k * 0.97;
      }, { outward: v3(back ? -side : side, 0, back ? -0.5 : 0.5) });
    }
  }
  return sculpt.build();
}

/** Two glossy eyes. They carry the iris from the scan and bulge between the lids. */
function createEyeGeometry(scan: FaceScan, detail: Detail): THREE.BufferGeometry {
  const sculpt = new Sculpt();
  const rings = by(detail, 4, 3, 2, 1);
  const spokes = by(detail, 18, 12, 6, 4);
  for (const side of [-1, 1]) {
    sculpt.grid(rings, spokes, (i, j, o) => {
      const r = (i / rings) * 1.06;
      const a = (j / spokes) * TAU;
      const dx = 0.0132 * r * Math.sin(a);
      const h = -0.0002 + r * Math.cos(a) * (Math.cos(a) > 0 ? 0.0056 : 0.0052);
      const cornea = 0.0007 * Math.max(0, 1 - (dx * dx + h * h) / 0.0062 ** 2);
      o.x = side * (EYE_X + dx);
      o.y = h;
      o.z = eyeSurface(dx, h) + cornea - 0.0002;
      o.u = 0.5 + o.x / scan.scale;
      o.v = scan.v(h);
      // Shade of the upper lid.
      let k = 1 - 0.35 * smoothstep(h, 0.0012, 0.0055);
      // The studio light is baked into the iris of the scans. Deepen it, so the live glint reads instead.
      k *= lerp(0.74, 1, smoothstep(Math.hypot(dx, h), 0.0043, 0.0063));
      o.r = o.g = o.b = k;
    }, { outward: v3(0, 0, 1) });
  }
  return sculpt.build();
}

// ---------------------------------------------------------------------------
// Beard and peyos
// ---------------------------------------------------------------------------
// The scans already hold the hair of the cheeks, moustache and chin, so nothing
// is modelled over them. The skin below the photographed hairline swells by a
// few millimetres, and the length below the jaw hangs from it as soft layers of
// fine strands whose roots fade into the photograph.

interface BeardStyle {
  /** Metres that the hair hangs below the chin. */
  readonly length: number;
  /** Depth of the hair mass, 1 = about 11 mm at the chin. */
  readonly fullness: number;
  readonly seed: number;
  readonly silver?: boolean;
}
const BEARDS: Readonly<Record<string, BeardStyle>> = {
  gadol: { length: 0.047, fullness: 1, seed: 5, silver: true },
  full: { length: 0.028, fullness: 0.8, seed: 17 },
  medium: { length: 0.021, fullness: 0.65, seed: 29 },
  short: { length: 0.015, fullness: 0.5, seed: 41 },
};

/** Hairline of the photographed beard, from below the lip to the sideburn. */
const cheekLine = curve([[0, -0.083], [0.2, -0.083], [0.32, -0.074], [0.42, -0.066], [0.68, -0.06], [0.9, -0.048], [1.12, -0.03], [1.3, -0.012], [1.46, -0.002]]);
/** Where the hanging hair takes root, always well inside the photographed beard. */
const rootLine = curve([[0, -0.086], [0.3, -0.084], [0.6, -0.078], [0.9, -0.069], [1.15, -0.056], [1.4, -0.042]]);
/** How far the hair hangs below the jaw, as a share of the full length. */
const beardHang = (phi: number): number => Math.max(0, 1 - (Math.abs(phi) / BEARD_SPREAD) ** 2.5);
const BEARD_SPREAD = 1.42;

/** Skin with the body of the beard under the photographed hair. */
function beardedPoint(phi: number, h: number, swell: number, out: V3): V3 {
  skullPoint(phi, h, out);
  const a = Math.abs(phi);
  if (a > 1.6) return out;
  const k = swell * smoothstep(cheekLine(a) - h, 0, 0.026) * (1 - smoothstep(a, 1.2, 1.5));
  const l = Math.hypot(out.x, out.z) || 1;
  out.x += (out.x / l) * k;
  out.z += (out.z / l) * k;
  return out;
}

/**
 * A point of the hair mass. `s` runs from the root to the tip and `depth` from
 * the skin (0) to the outermost hairs (1).
 */
function beardPoint(style: BeardStyle, swell: number, phi: number, s: number, depth: number, out: V3): V3 {
  const a = Math.abs(phi);
  const jaw = CHIN + 0.006;
  const top = rootLine(a);
  const hang = 0.004 + style.length * beardHang(phi) * (0.86 + 0.14 * depth);
  const y = top - s * (top - jaw + hang);
  beardedPoint(phi, Math.max(y, jaw), swell, out);
  const f = clamp((jaw - y) / hang, 0, 1);
  const l = Math.hypot(out.x, out.z) || 1;
  const lift = 0.0006 + style.fullness * depth * (0.004 + 0.007 * beardHang(phi)) * smoothstep(s, 0, 0.62) * (1 - 0.45 * f * f);
  out.x += (out.x / l) * lift;
  out.z += (out.z / l) * lift;
  // The hair gathers towards the middle and turns in under the chin, as a brushed beard does.
  out.x *= 1 - 0.2 * f ** 1.8;
  out.z -= (0.004 + 0.012 * (1 - depth)) * f ** 2;
  out.y = y;
  return out;
}

interface BeardLayers {
  readonly core: THREE.BufferGeometry;
  readonly wisps: THREE.BufferGeometry;
  readonly flyaways: THREE.BufferGeometry;
}

/** Nested shells of hair, strand cards over them, and the peyos. Drawn from the inside outwards. */
function createBeardLayers(style: BeardStyle, swell: number, detail: Detail): BeardLayers {
  const rand = randomFrom(style.seed);
  const p = new THREE.Vector3();
  const rows = by(detail, 9, 5, 3, 2);
  const cols = by(detail, 34, 18, 10, 6);
  // One repeat of the strand map covers about 85 mm of jaw.
  const perRadian = 0.98;

  // Fewer cards than hairs: they shade each other less than a full beard does, so their tone makes up for it.
  const shadow = by(detail, 0.8, 0.74, 1, 1);
  // The elder's beard is silver at the chin and darker beside it, as in his photograph.
  const toneAt = (phi: number): number => {
    const a = Math.abs(phi) + 0.05 * Math.sin(phi * 23);
    return shadow * (style.silver ? 1.55 + 0.6 * bell(a, 0.1, 0.24) - 0.12 * bell(a, 0.54, 0.12) : 1.9);
  };
  // His photographed stubble is mostly grey. The new hair starts in that grey and darkens on the way down.
  const greyAt = (s: number): number => (style.silver ? 1 + 1.15 * (1 - smoothstep(s, 0.04, 0.62)) : 1);
  // A little blue takes the brown out of grey hair.
  const [coolR, coolG, coolB] = style.silver ? [0.92, 1, 1.13] : [1, 1, 1];

  // Towards the ear the hair thins out, until only the photograph is left.
  const thin = (phi: number): number => 1 - smoothstep(Math.abs(phi), 0.72, BEARD_SPREAD - 0.06);

  const shell = (target: Sculpt, depth: number, from: number, reach: number, uShift: number, shade: (s: number) => number): void => {
    target.grid(rows, cols, (i, j, o) => {
      const phi = lerp(-BEARD_SPREAD, BEARD_SPREAD, j / cols);
      const s = i / rows;
      // Shallow waves across the layer, so that light breaks over it like over locks.
      const wave = (Math.sin(phi * 17 + uShift * 40 + s * 2.2) * 0.0008 + Math.sin(phi * 7.3 + uShift * 11) * 0.001) * smoothstep(s, 0.2, 0.8) * style.fullness;
      beardPoint(style, swell, phi, lerp(from, reach, s), depth, p);
      const l = Math.hypot(p.x, p.z) || 1;
      o.x = p.x + (p.x / l) * wave;
      o.y = p.y;
      o.z = p.z + (p.z / l) * wave;
      o.u = phi * (perRadian + 0.16 * s * s) + uShift;
      o.v = s;
      o.a = thin(phi);
      const k = shade(s) * toneAt(phi) * greyAt(s);
      o.r = k * coolR;
      o.g = k * coolG;
      o.b = k * coolB;
    }, {
      outward: v3(0, 0, 1),
      // The same soft normals as the strand cards, so that the gaps between few cards do not show.
      normal: (i, j, out) => {
        beardPoint(style, swell, lerp(-BEARD_SPREAD, BEARD_SPREAD, j / cols), lerp(from, reach, i / rows), depth, out);
        return out.set(out.x * 1.05, 0.012 - 0.03 * (i / rows), out.z).normalize();
      },
    });
  };

  const core = new Sculpt();
  // The solid core starts under the chin, where the soft layers already cover its edge.
  shell(core, 0.3, 0.24, 0.9, 0.13, (s) => lerp(0.7, 0.82, smoothstep(s, 0.2, 1)));

  const wisps = new Sculpt();
  shell(wisps, 0.62, 0.03, 0.97, 0.47, (s) => lerp(0.74, 0.98, smoothstep(s, 0.1, 0.8)));

  // Strand cards: narrow, slightly turned pieces at mixed depths. They give the mass its parallax.
  const card = (target: Sculpt, phi0: number, s0: number, s1: number, depth: number, width: number, tone: number): void => {
    const steps = by(detail, 4, 3, 2, 2);
    const drift = -phi0 * 0.16 + (rand() - 0.5) * 0.18;
    const curl = 0.012 + 0.03 * rand();
    const phase = rand() * TAU;
    const path: V3[] = [];
    const normals: V3[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const phi = phi0 + drift * t * t + curl * t * Math.sin(t * 5.5 + phase);
      beardPoint(style, swell, phi, lerp(s0, s1, t), depth * lerp(0.55, 1, t), p);
      path.push(p.clone());
      normals.push(v3(p.x * 1.05, 0.012 - 0.03 * t, p.z).normalize());
    }
    const side = v3(Math.cos(phi0), 0, -Math.sin(phi0)).addScaledVector(normals[0]!, (rand() - 0.5) * 0.5).normalize();
    const u = rand();
    const k = tone * toneAt(phi0);
    target.strands(path, side, (t) => width * (1 - 0.35 * t), normals,
      (t) => {
        const grey = k * greyAt(lerp(s0, s1, t));
        return [grey * coolR, grey * coolG, grey * coolB];
      }, u, u + (width * perRadian) / 0.083, 0, 1, thin(phi0));
  };
  // Fewer and broader cards cover the same area.
  const cards = by(detail, 130, 34, 0, 0);
  const broad = by(detail, 1.35, 1.7, 1, 1);
  for (let i = 0; i < cards; i++) {
    const phi = (rand() * 2 - 1) * 1.28;
    const hang = beardHang(phi);
    // Upper cards lie over the jaw, lower ones start inside the mass and reach the tip.
    const s0 = 0.46 * rand() * hang;
    const s1 = Math.min(1.04, s0 + lerp(0.55, 0.98, rand()));
    card(wisps, phi, s0, s1, lerp(0.5, 1, i / cards) + rand() * 0.12, (0.008 + 0.008 * rand()) * broad, 0.84 + 0.3 * rand());
  }

  const flyaways = new Sculpt();
  shell(flyaways, 1, 0, 1.03, 0.81, (s) => lerp(0.85, 1.08, smoothstep(s, 0.1, 0.8)));
  for (let i = 0; i < by(detail, 26, 8, 0, 0); i++) {
    const phi = (rand() + rand() - 1) * 1.05;
    card(flyaways, phi, 0.25 + 0.3 * rand(), 1.02 + 0.06 * rand(), 1.05 + 0.22 * rand(), 0.009 + 0.006 * rand(), 0.95 + 0.25 * rand());
  }

  // Peyos: a few thin, loosely waved strands that leave the turban beside the ear and melt into the sideburn.
  const peyosLength = 0.05 + 0.25 * style.length;
  for (const side of [-1, 1]) {
    for (let k = 0; k < by(detail, 4, 2, 1, 0); k++) {
      const steps = by(detail, 10, 5, 3, 1);
      const phi = side * (1.5 - 0.01 * k);
      const length = peyosLength * (0.82 + 0.18 * rand());
      const path: V3[] = [];
      const normals: V3[] = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const h = 0.034 - t * length;
        beardedPoint(phi, h, swell, p);
        const l = Math.hypot(p.x, p.z) || 1;
        const off = 0.0006 + 0.0004 * k + 0.0008 * Math.sin(t * 9 + k * 2) * t;
        path.push(v3(p.x + (p.x / l) * off, h, p.z + 0.0021 * Math.sin(t * 10 + k * 1.1) * t));
        normals.push(v3(side, 0.05, 0.35).normalize());
      }
      const u = rand();
      const k1 = 0.4 + 0.22 * rand();
      wisps.strands(path, v3(0.12 * side, 0, 1).normalize(), (t) => 0.0052 * (1 - 0.4 * t), normals, [k1, k1, k1], u, u + 0.063, 0.02, 1);
    }
  }
  return { core: core.build(), wisps: wisps.build(), flyaways: flyaways.build() };
}

// ---------------------------------------------------------------------------
// Strand maps
// ---------------------------------------------------------------------------

const FIBRE_SIZE = 512;
const FIBRE_COUNT = 1800;
const LOCKS = 34;

interface Fibre {
  /** Points in texture pixels, from the root at the bottom to the tip. */
  readonly points: readonly (readonly [number, number])[];
  readonly width: number;
  /** Picks the colour. */
  readonly pick: number;
  readonly tone: number;
  readonly opacity: number;
  /** Also part of the thin outer layer. */
  readonly stray: boolean;
}

/** One layout of fine, curved hairs that meet in loose locks and end unevenly. */
function layFibres(seed: number): Fibre[] {
  const rand = randomFrom(seed);
  const size = FIBRE_SIZE;
  const locks = Array.from({ length: LOCKS }, (_, i) => ({
    x: ((i + rand()) / LOCKS) * size, pull: 0.25 + 0.5 * rand(), end: 0.74 + 0.26 * rand(), sway: (rand() - 0.5) * 34,
    wave: 5 + 12 * rand(), turns: 5 + 6 * rand(), phase: rand() * TAU,
    // Whole locks run lighter or darker, or the mass turns into one flat grey from a distance.
    pick: ((i * 13 + 5) % LOCKS) / LOCKS, tone: 0.7 + 0.5 * rand(),
  }));
  const list: Fibre[] = [];
  for (let i = 0; i < FIBRE_COUNT; i++) {
    const lock = locks[Math.floor(rand() * locks.length)]!;
    const x = lock.x + (rand() + rand() - 1) * 24;
    const start = -0.02 + 0.3 * rand() ** 1.6;
    const stray = rand() < 0.26;
    const end = Math.min(0.995, lock.end * (0.66 + 0.36 * rand() ** 0.7) + (stray ? 0.06 * rand() : 0));
    const own = (rand() - 0.5) * 16;
    const curl = 1 + 3 * rand() ** 2;
    const phase = rand() * TAU;
    const turns = 5 + 8 * rand();
    const points: [number, number][] = [];
    const steps = 20;
    for (let k = 0; k <= steps; k++) {
      const v = lerp(start, end, k / steps);
      const gather = lock.pull * smoothstep(v, 0.2, 1);
      points.push([
        lerp(x, lock.x, gather) + lock.sway * v * v + own * v ** 1.5 + curl * Math.sin(v * turns + phase)
          + lock.wave * Math.sin(v * lock.turns + lock.phase) * smoothstep(v, 0, 0.5),
        size * (1 - v),
      ]);
    }
    list.push({ points, width: 1 + 0.9 * rand(), pick: rand() < 0.55 ? lock.pick : rand(), tone: lock.tone * (0.84 + 0.32 * rand()), opacity: 0.72 + 0.28 * rand(), stray });
  }
  return list;
}

/** Draw one hair with a tapered tip. It repeats across the sides of the tile. */
function drawFibre(ctx: CanvasRenderingContext2D, fibre: Fibre, extra: number, shift: number, taper: boolean, opacity: number): void {
  const { points, width } = fibre;
  const n = points.length - 1;
  let low = Infinity;
  let high = -Infinity;
  for (const [x] of points) { low = Math.min(low, x); high = Math.max(high, x); }
  for (const wrap of [0, low < 4 ? FIBRE_SIZE : NaN, high > FIBRE_SIZE - 4 ? -FIBRE_SIZE : NaN]) {
    if (Number.isNaN(wrap)) continue;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const thin = taper ? 1 - 0.65 * smoothstep(t, 0.6, 1) : 1;
      ctx.globalAlpha = opacity * (taper ? 1 - 0.55 * smoothstep(t, 0.72, 1) : 1);
      ctx.lineWidth = width * thin + extra;
      ctx.beginPath();
      ctx.moveTo(points[k]![0] + wrap + shift, points[k]![1]);
      ctx.lineTo(points[k + 1]![0] + wrap + shift, points[k + 1]![1]);
      ctx.stroke();
    }
  }
}

const fibreCanvas = (fill: string): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = FIBRE_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, FIBRE_SIZE, FIBRE_SIZE);
  ctx.lineCap = 'butt';
  return [canvas, ctx];
};

const fibreTexture = (canvas: HTMLCanvasElement, color: boolean): THREE.CanvasTexture => {
  const t = new THREE.CanvasTexture(canvas);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
};

/** Coverage of the strands: white hairs on black. The roots fade in over the first quarter. */
function createFibreAlpha(fibres: readonly Fibre[], seed: number): THREE.CanvasTexture {
  const [canvas, ctx] = fibreCanvas('#000');
  ctx.strokeStyle = '#fff';
  for (const fibre of fibres) drawFibre(ctx, fibre, 0, 0, true, fibre.opacity);
  const rand = randomFrom(seed);
  const size = FIBRE_SIZE;
  const uneven = Array.from({ length: 64 }, () => rand());
  const image = ctx.getImageData(0, 0, size, size);
  for (let x = 0; x < size; x++) {
    const at = (x / size) * 64;
    const i = Math.floor(at);
    const n = lerp(uneven[i]!, uneven[(i + 1) % 64]!, at - i);
    for (let y = 0; y < size; y++) {
      const v = 1 - (y + 0.5) / size;
      const fade = smoothstep(v, 0.01 + 0.13 * n, 0.2 + 0.15 * n) * (1 - smoothstep(v, 0.985, 1));
      const o = (y * size + x) * 4;
      image.data[o] = image.data[o + 1] = image.data[o + 2] = image.data[o]! * fade;
    }
  }
  ctx.putImageData(image, 0, 0);
  return fibreTexture(canvas, false);
}

/** Colour of every hair, over a dark ground that shows in the gaps as the shade inside the beard. */
function createFibreColor(fibres: readonly Fibre[], ground: string, palette: readonly (readonly [string, number])[]): THREE.CanvasTexture {
  const [canvas, ctx] = fibreCanvas(ground);
  const total = palette.reduce((s, [, k]) => s + k, 0);
  const tint = new THREE.Color();
  for (const fibre of fibres) {
    let r = fibre.pick * total;
    let hex = palette[0]![0];
    for (const [color, k] of palette) { hex = color; r -= k; if (r <= 0) break; }
    // A thin shadow beside each hair keeps it apart from its neighbours.
    ctx.strokeStyle = ground;
    drawFibre(ctx, fibre, 0.8, 0.9, false, 0.4);
    ctx.strokeStyle = `#${tint.set(hex).multiplyScalar(fibre.tone).getHexString()}`;
    drawFibre(ctx, fibre, 0.2, 0, false, 1);
  }
  return fibreTexture(canvas, true);
}

/** Relief of the strands, for the fine vertical glints. */
function createFibreNormal(fibres: readonly Fibre[]): THREE.CanvasTexture {
  const [, ctx] = fibreCanvas('#000');
  fibres.forEach((fibre, i) => {
    const k = Math.round(90 + (165 * i) / fibres.length);
    ctx.strokeStyle = `rgb(${k},${k},${k})`;
    drawFibre(ctx, fibre, 0, 0, true, 1);
  });
  const { data } = ctx.getImageData(0, 0, FIBRE_SIZE, FIBRE_SIZE);
  const height = new Float32Array(FIBRE_SIZE * FIBRE_SIZE);
  for (let i = 0; i < height.length; i++) height[i] = data[i * 4]! / 255;
  return normalFromHeight(height, FIBRE_SIZE, FIBRE_SIZE, 1.6, true);
}

function normalFromHeight(height: Float32Array, w: number, h: number, strength: number, wrap: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(w, h);
  const read = (x: number, y: number): number =>
    height[clamp(y, 0, h - 1) * w + (wrap ? euclideanModulo(x, w) : clamp(x, 0, w - 1))]!;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = -(read(x + 1, y) - read(x - 1, y)) * strength;
      const ny = (read(x, y + 1) - read(x, y - 1)) * strength;
      const k = 127.5 / Math.hypot(nx, ny, 1);
      const o = (y * w + x) * 4;
      image.data[o] = nx * k + 127.5;
      image.data[o + 1] = ny * k + 127.5;
      image.data[o + 2] = k + 127.5;
      image.data[o + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const t = new THREE.CanvasTexture(canvas);
  if (wrap) t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------------------
// Hands and feet
// ---------------------------------------------------------------------------

/** Clean skin below the jaw in every scan, for hands and feet. */
const mirrored = (x: number): number => Math.abs(euclideanModulo(x + 1, 2) - 1);
const skinUV = (a: number, b: number): readonly [number, number] => [0.025 + 0.135 * mirrored(a), 0.1 + 0.17 * mirrored(b)];

type HandPose = 'relaxed' | 'grip' | 'support' | 'blessing' | 'pluck' | 'rest' | 'finger';
interface HandShape {
  /** Bend at the three joints of index, middle, ring and little finger. */
  readonly bend: readonly (readonly [number, number, number])[];
  /** Sideways angle of each finger. Positive = towards the thumb. */
  readonly fan: readonly [number, number, number, number];
  readonly thumb: readonly [x: number, y: number, z: number];
  readonly thumbBend: number;
}
const HANDS: Readonly<Record<HandPose, HandShape>> = {
  relaxed: {
    bend: [[0.22, 0.36, 0.2], [0.3, 0.42, 0.24], [0.36, 0.46, 0.26], [0.4, 0.46, 0.26]],
    fan: [0.07, 0.01, -0.04, -0.11], thumb: [0.5, -0.42, 0.76], thumbBend: 0.25,
  },
  grip: {
    bend: [[1.0, 1.35, 0.75], [1.08, 1.4, 0.8], [1.14, 1.4, 0.8], [1.2, 1.36, 0.8]],
    fan: [0.04, 0.01, -0.03, -0.06], thumb: [0.42, -0.72, 0.56], thumbBend: 0.55,
  },
  support: {
    bend: [[0.26, 0.3, 0.18], [0.28, 0.32, 0.2], [0.3, 0.34, 0.2], [0.34, 0.34, 0.2]],
    fan: [0.12, 0.03, -0.06, -0.17], thumb: [0.78, -0.2, 0.6], thumbBend: 0.2,
  },
  // Birchas Kohanim: the fingers part between middle and ring, the thumbs stand away.
  blessing: {
    bend: [[0.02, 0.05, 0.03], [0.0, 0.05, 0.03], [0.02, 0.06, 0.03], [0.04, 0.07, 0.04]],
    fan: [0.12, 0.17, -0.2, -0.24], thumb: [0.86, -0.1, 0.5], thumbBend: 0.05,
  },
  pluck: {
    bend: [[0.62, 0.62, 0.3], [0.5, 0.6, 0.32], [0.46, 0.62, 0.34], [0.5, 0.66, 0.36]],
    fan: [0.08, 0.02, -0.05, -0.13], thumb: [0.6, -0.5, 0.62], thumbBend: 0.32,
  },
  rest: {
    bend: [[0.16, 0.2, 0.12], [0.18, 0.22, 0.13], [0.2, 0.24, 0.14], [0.24, 0.26, 0.15]],
    fan: [0.05, 0.01, -0.03, -0.08], thumb: [0.66, -0.2, 0.72], thumbBend: 0.15,
  },
  // The first finger sprinkles and the others stay folded.
  finger: {
    bend: [[0.05, 0.08, 0.05], [0.95, 1.25, 0.7], [1.05, 1.32, 0.75], [1.1, 1.3, 0.75]],
    fan: [0.02, 0, -0.03, -0.06], thumb: [0.44, -0.66, 0.6], thumbBend: 0.5,
  },
};
/** Where a held shaft crosses the hand: forward of the wrist, and out from the palm. */
const GRIP_FORWARD = 0.088;
const GRIP_OUT = 0.027;

/**
 * A right hand: wrist at the origin, fingers along +Z, palm towards −Y, thumb
 * towards +X. `mirror` gives the left hand. `forearm` runs from inside the
 * sleeve to the wrist, in hand space.
 */
function createHandGeometry(pose: HandPose, mirror: boolean, detail: Detail, forearm: readonly V3[], tone: RGB): THREE.BufferGeometry {
  const sculpt = new Sculpt();
  sculpt.domeRows = by(detail, 2, 1, 1, 1);
  sculpt.tint = tone;
  const shape = HANDS[pose];
  const m = mirror ? -1 : 1;
  const flip = (p: V3): V3 => p.set(p.x * m, p.y, p.z);

  const halfW = curve([[-0.012, 0.021], [0, 0.0262], [0.02, 0.031], [0.045, 0.0385], [0.07, 0.0415], [0.086, 0.0405], [0.097, 0.033]]);
  const halfH = curve([[-0.012, 0.0165], [0, 0.0192], [0.02, 0.0188], [0.045, 0.0165], [0.07, 0.0142], [0.086, 0.0118], [0.097, 0.0068]]);
  sculpt.tube(forearm, (t, a) => lerp(0.0295, 0.0222, t) * (1 + 0.14 * Math.cos(a) ** 2), by(detail, 12, 8, 5, 4), {
    domeEnd: detail.tier < 2, uv: (t, a) => skinUV(a / Math.PI, 1 + t * 0.5),
  });
  const rows = by(detail, 12, 7, 5, 4);
  const cols = by(detail, 16, 9, 6, 4);
  sculpt.grid(rows, cols, (i, j, o) => {
    const end = i === rows || i === 0;
    const z = i === 0 ? -0.014 : end ? 0.1 : lerp(-0.012, 0.097, (i - 1) / (rows - 2));
    const a = (j / cols) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const w = end ? 0 : halfW(z);
    const h = end ? 0 : halfH(z);
    let x = w * spow(c, 0.82);
    let y = h * spow(s, 0.82);
    const palm = smoothstep(-s, 0.1, 0.7);
    // Ball of the thumb and heel of the hand, with the hollow of the palm between them.
    y -= 0.0085 * palm * Math.exp(-(((x - 0.02) / 0.015) ** 2) - ((z - 0.034) / 0.024) ** 2);
    y -= 0.005 * palm * Math.exp(-(((x + 0.022) / 0.013) ** 2) - ((z - 0.03) / 0.026) ** 2);
    y += 0.0035 * palm * Math.exp(-((x / 0.017) ** 2) - ((z - 0.055) / 0.02) ** 2);
    x += 0.004 * smoothstep(c, 0.4, 1) * bell(z, 0.034, 0.022);
    // Knuckles and tendons on the back.
    const back = smoothstep(s, 0.3, 0.9);
    const tendon = Math.cos((x / 0.0198) * Math.PI) * 0.5 + 0.5;
    y += back * tendon * (0.0026 * bell(z, 0.086, 0.012) + 0.0009 * smoothstep(z, 0.02, 0.06));
    // Wrist bone.
    y += back * 0.0035 * Math.exp(-(((x + 0.018) / 0.009) ** 2) - ((z + 0.012) / 0.012) ** 2);
    o.x = x * m; o.y = y; o.z = z;
    const uv = skinUV(a / Math.PI, (z + 0.1) * 5);
    o.u = uv[0]; o.v = uv[1];
    const k = 1 - 0.2 * smoothstep(z, 0.084, 0.1) - 0.12 * (1 - tendon) * back * bell(z, 0.086, 0.014);
    const rosy = 0.06 * palm + 0.05 * back * bell(z, 0.086, 0.01) * tendon;
    o.r = k; o.g = k * (1 - rosy * 0.8); o.b = k * (1 - rosy);
  }, { closed: true });

  const digit = (start: V3, dir0: V3, bendAxis: V3, lengths: readonly number[], bends: readonly number[], radius: number): void => {
    // Joint positions, then a rounded path through them.
    const dir = dir0.clone().normalize();
    const joints: V3[] = [start.clone()];
    const dirs: V3[] = [];
    lengths.forEach((l, k) => {
      dir.applyAxisAngle(bendAxis, bends[k]!);
      dirs.push(dir.clone());
      joints.push(joints[k]!.clone().addScaledVector(dir, l));
    });
    const path: V3[] = [start.clone().addScaledVector(dir0, -0.014)];
    const swell: number[] = [1.02];
    const steps = by(detail, 3, 2, 1, 1);
    for (let k = 0; k < lengths.length; k++) {
      for (let s = k ? 1 : 0; s <= steps; s++) {
        const f = s / steps;
        const p = joints[k]!.clone().lerp(joints[k + 1]!, f);
        if (s === steps && k < lengths.length - 1) {
          // Ease the corner at a knuckle.
          p.addScaledVector(dirs[k + 1]!.clone().sub(dirs[k]!), -0.0016);
        }
        path.push(p);
        const atJoint = Math.max(k > 0 ? bell(f, 0, 0.22) : 0, k < lengths.length - 1 ? bell(f, 1, 0.22) : 0);
        const total = (k + f) / lengths.length;
        swell.push((1.02 - 0.25 * total) * (0.955 + 0.085 * atJoint + 0.035 * bell(f, 0.55, 0.3) * (k === lengths.length - 1 ? 1.6 : 1)));
      }
    }
    path.forEach(flip);
    const n = path.length - 1;
    sculpt.tube(path, (t) => radius * swell[Math.round(t * n)]!, detail.digit, {
      domeEnd: true,
      uv: (t, a) => skinUV(a / Math.PI + start.x * 40, 0.4 + t * 0.6),
      color: (t) => {
        const tip = smoothstep(t, 0.78, 1);
        // Creases over the two outer joints.
        const creases = lengths.length === 3 ? 0.11 * (bell(t, 0.49, 0.022) + bell(t, 0.78, 0.018)) : 0;
        const root = 1 - 0.18 * (1 - smoothstep(t, 0.05, 0.28)) - creases;
        return [root, root * (1 - 0.06 * tip), root * (1 - 0.07 * tip)];
      },
    });
    if (detail.tier > 0) return;
    // Nail.
    const last = dirs[dirs.length - 1]!;
    const back = new THREE.Vector3().crossVectors(last, bendAxis).normalize();
    const wide = new THREE.Vector3().crossVectors(back, last).normalize();
    const centre = joints[joints.length - 1]!.clone().addScaledVector(last, -0.0012).addScaledVector(back, radius * 0.66);
    const place4 = new THREE.Matrix4().makeBasis(
      wide.clone().multiplyScalar(radius * 0.6), back.clone().multiplyScalar(radius * 0.17), last.clone().multiplyScalar(0.0066),
    ).setPosition(centre);
    if (mirror) place4.premultiply(new THREE.Matrix4().makeScale(-1, 1, 1));
    sculpt.blob(place4, 6, [1.2, 1.14, 1.12], skinUV(0.5, 0.6));
  };

  const base: readonly (readonly [number, number, number])[] = [[0.0295, 0.0005, 0.088], [0.0098, 0.0016, 0.0935], [-0.0102, 0.001, 0.0895], [-0.0288, -0.0008, 0.0795]];
  const lengths = [[0.041, 0.026, 0.021], [0.046, 0.0295, 0.0225], [0.0425, 0.0275, 0.0222], [0.033, 0.0195, 0.0195]];
  const radii = [0.0094, 0.0097, 0.0091, 0.0079];
  // Far away the open hand is one shape.
  if (detail.tier === 3) return sculpt.build();
  for (let f = 0; f < 4; f++) {
    const fan = shape.fan[f]!;
    const dir = v3(Math.sin(fan), 0, Math.cos(fan));
    const axis = v3(Math.cos(fan), 0, -Math.sin(fan));
    digit(v3(...base[f]!), dir, axis, lengths[f]!, shape.bend[f]!, radii[f]!);
  }
  const thumb = v3(...shape.thumb).normalize();
  const hinge = new THREE.Vector3().crossVectors(thumb, v3(-0.5, -0.45, 0.35)).normalize();
  digit(v3(0.0205, -0.0055, 0.016), thumb, hinge, [0.036, 0.0285, 0.023], [0, shape.thumbBend, shape.thumbBend], 0.0114);
  return sculpt.build();
}

/**
 * A bare left foot with five toes, ankle bones and shin. Ankle above the origin, toes along +Z.
 * `shinBack` moves the top of the shin back, in metres, so it stays inside the robe of a man who bends.
 */
function sculptFoot(sculpt: Sculpt, detail: Detail, mirror: boolean, place4: THREE.Matrix4, shinBack = 0): void {
  const m = mirror ? -1 : 1;
  const q = new THREE.Vector3();
  const write = (o: Vertex, x: number, y: number, z: number): void => {
    q.set(x * m, y, z).applyMatrix4(place4);
    o.x = q.x; o.y = q.y; o.z = q.z;
  };
  const halfW = curve([[-0.066, 0], [-0.062, 0.017], [-0.045, 0.0285], [-0.02, 0.0315], [0.02, 0.0335], [0.06, 0.0385], [0.1, 0.0455], [0.13, 0.048], [0.15, 0.045], [0.163, 0.034], [0.17, 0]]);
  const top = curve([[-0.066, 0.02], [-0.06, 0.04], [-0.045, 0.062], [-0.02, 0.082], [0.02, 0.083], [0.05, 0.068], [0.09, 0.05], [0.125, 0.034], [0.15, 0.0235], [0.17, 0.012]]);
  const rows = by(detail, 12, 8, 5, 4);
  const cols = by(detail, 14, 9, 6, 4);
  sculpt.grid(rows, cols, (i, j, o) => {
    const z = lerp(-0.066, 0.17, 0.5 - 0.5 * Math.cos((i / rows) * Math.PI));
    const a = (j / cols) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const w = halfW(z);
    const inner = s < 0 ? 1 : 0;
    // The outline swings inwards at the ball of the foot, and the arch lifts on the inner side.
    const x = w * spow(s, 0.8) - 0.006 * smoothstep(z, 0.05, 0.15);
    const arch = inner * 0.014 * bell(z, 0.045, 0.034) * Math.abs(s);
    const y = c > 0 ? 0.012 + (top(z) - 0.012) * c ** 0.78 * (1 - 0.25 * Math.abs(s)) : 0.012 * (1 - Math.abs(c) ** 0.6) + arch * 0.6;
    write(o, x, i === 0 || i === rows ? 0.014 : y, z);
    const tendon = Math.max(0, c) * 0.0012 * Math.cos((x / 0.015) * Math.PI) * bell(z, 0.1, 0.035);
    o.y += tendon;
    [o.u, o.v] = skinUV(a / Math.PI, (z + 0.07) * 4);
    const k = c < -0.3 ? 0.6 : 0.97;
    o.r = k; o.g = k * 0.985; o.b = k * 0.97;
  }, { closed: true });
  const shin = by(detail, 3, 2, 1, 1);
  if (detail.tier === 3) return;
  sculpt.grid(shin, cols, (i, j, o) => {
    const f = i / shin;
    const y = lerp(0.045, 0.34, f);
    const a = (j / cols) * TAU;
    const r = curve([[0, 0.0355], [0.12, 0.033], [0.3, 0.034], [1, 0.05]])(f);
    const heel = Math.cos(a) < 0 ? 1.12 : 1;
    write(o, Math.sin(a) * r * 0.94, y, -0.012 - f * 0.012 - shinBack * f ** 1.4 + Math.cos(a) * r * heel);
    [o.u, o.v] = skinUV(a / Math.PI, 0.6 + f);
    const k = lerp(0.95, 0.45, f);
    o.r = k; o.g = k * 0.985; o.b = k * 0.97;
  }, { closed: true });
  if (detail.tier > 1) return;
  // Ankle bones: the inner one sits higher and further forward.
  const uv = skinUV(0.4, 0.5);
  for (const [x, y, z] of [[-0.0315, 0.083, -0.004], [0.0325, 0.072, -0.012]] as const) {
    sculpt.blob(new THREE.Matrix4().multiplyMatrices(place4, place(x * m, y, z, 0.0085, 0.0125, 0.0115)), 6, [0.97, 0.955, 0.94], uv);
  }
  const toes: readonly (readonly [x: number, z: number, length: number, r: number, out: number])[] = [
    [-0.033, 0.143, 0.046, 0.0128, 0.06], [-0.0085, 0.15, 0.041, 0.0088, 0.0], [0.0085, 0.146, 0.036, 0.0083, -0.02],
    [0.0235, 0.138, 0.032, 0.0079, -0.05], [0.0365, 0.127, 0.028, 0.0076, -0.1],
  ];
  for (const [x, z, length, r, out] of toes) {
    const path: V3[] = [];
    const n = by(detail, 3, 2, 1, 1);
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      path.push(v3((x - out * length * f) * m, r * (1.12 + 0.75 * (1 - f) ** 1.6 + 0.25 * Math.sin(f * Math.PI)), z - 0.016 + (length + 0.016 - r) * f).applyMatrix4(place4));
    }
    sculpt.tube(path, (t) => r * (0.94 + 0.12 * bell(t, 0.85, 0.22)), detail.digit, {
      domeEnd: true, uv: (t, a) => skinUV(a / Math.PI + x * 30, t * 0.5),
      color: (t) => { const k = 0.78 + 0.22 * smoothstep(t, 0.1, 0.5); return [k, k * 0.96, k * 0.94]; },
    });
    if (detail.tier === 0) {
      sculpt.blob(new THREE.Matrix4().multiplyMatrices(place4, place((x - out * length * 0.9) * m, r * 1.98, z + length - r * 1.35, r * 0.6, r * 0.14, r * 0.58)), 6, [1.12, 1.03, 1], skinUV(0.5, 0.6));
    }
  }
}

// ---------------------------------------------------------------------------
// Body and drapery
// ---------------------------------------------------------------------------

const HIP_Y = 0.93;
const SHOULDER = v3(0.158, 1.362, -0.006);
const NECK_PIVOT_Y = 1.524;
/** Pupil height above the skull pivot. */
const EYE_ABOVE_PIVOT = 0.076;
const ARM_UPPER = 0.292;
const ARM_FORE = 0.262;

const torsoWidth = curve([
  [0.05, 0.207], [0.35, 0.2], [0.6, 0.194], [0.8, 0.19], [0.92, 0.183], [1.0, 0.171], [1.07, 0.162], [1.13, 0.162], [1.2, 0.171],
  [1.27, 0.18], [1.33, 0.186], [1.37, 0.185], [1.395, 0.174], [1.418, 0.146], [1.44, 0.107], [1.46, 0.078], [1.478, 0.0665],
]);
const torsoFront = curve([
  [0.05, 0.145], [0.35, 0.142], [0.6, 0.139], [0.8, 0.134], [0.92, 0.129], [1.0, 0.122], [1.07, 0.115], [1.13, 0.116], [1.2, 0.121],
  [1.27, 0.122], [1.33, 0.115], [1.37, 0.106], [1.4, 0.096], [1.422, 0.085], [1.442, 0.075], [1.46, 0.067], [1.478, 0.06],
]);
const torsoBack = curve([
  [0.05, 0.17], [0.35, 0.158], [0.6, 0.15], [0.8, 0.143], [0.92, 0.136], [1.0, 0.118], [1.07, 0.106], [1.13, 0.104], [1.2, 0.11],
  [1.27, 0.117], [1.33, 0.118], [1.37, 0.114], [1.4, 0.106], [1.422, 0.097], [1.442, 0.086], [1.46, 0.075], [1.478, 0.067],
]);

/** Round crests with narrow valleys, the way hanging cloth folds. */
const crest = (x: number): number => 2 * (0.5 + 0.5 * Math.cos(x)) ** 0.66 - 1;

interface Drape { out: number; shade: number }
/** Pleats that gather at the sash, then merge and deepen towards the hem. */
function pleats(theta: number, y: number, seed: number): Drape {
  const s = seed * 1.7;
  const t = clamp((1.06 - y) / 1.0, 0, 1);
  const w = theta + 0.1 * Math.sin(2 * theta + s) + 0.055 * Math.sin(5 * theta + 2 * s) + 0.05 * Math.sin(3 * theta + y * 3.1 + s);
  const wide = crest(10 * w + 0.8 * Math.sin(y * 2.3 + s));
  const fine = crest(21 * w + s + 0.7 * Math.sin(y * 4.1));
  const merge = smoothstep(t, 0.02, 0.55);
  const fold = fine * (0.75 - 0.45 * merge) + wide * merge;
  let out = fold * (0.0042 + 0.0195 * t ** 0.85);
  let shade = lerp(1, 0.52 + 0.48 * smoothstep(fold, -0.95, 0.35), 0.45 + 0.55 * smoothstep(t, 0, 0.35));
  if (y > 1.06) {
    // Cloth above the sash: gathers rising from the belt and long pulls from the shoulders.
    const up = crest(17 * w + s);
    const gather = bell(y, 1.17, 0.085);
    const pull = Math.sin(7 * theta + y * 15 * Math.cos(theta) + s);
    out = 0.0042 * up * gather + 0.0028 * pull * bell(y, 1.31, 0.085);
    shade = 1 - 0.3 * gather * smoothstep(-up, -0.2, 0.9) - 0.1 * smoothstep(-pull, 0.2, 1) * bell(y, 1.31, 0.08);
  }
  // The blouse spills a little over the sash.
  out += 0.011 * bell(y, 1.222, 0.026) + 0.006 * bell(y, 1.02, 0.035);
  shade *= 1 - 0.32 * bell(y, 1.055, 0.018) - 0.25 * bell(y, 1.197, 0.012);
  // Shade between the arm and the ribs.
  shade *= 1 - 0.25 * smoothstep(Math.abs(Math.sin(theta)), 0.75, 1) * bell(y, 1.2, 0.17);
  return { out, shade };
}

interface PoseBody {
  /** Forward bend of the trunk, radians. */
  readonly lean: number;
  readonly hipY?: number;
  readonly hipZ?: number;
  /** Height by which the bend is complete. Low = he folds at the hips. */
  readonly hinge?: number;
}

/** Bends the upright body into its pose. Garments are built upright and then pass through here. */
class Posture {
  private readonly y: number[] = [];
  private readonly z: number[] = [];
  private readonly a: number[] = [];
  private static readonly STEP = 0.01;
  private readonly hipY: number;
  private readonly hipZ: number;
  private readonly lean: number;
  private readonly hinge: number;

  constructor(body: PoseBody) {
    this.hipY = body.hipY ?? HIP_Y;
    this.hipZ = body.hipZ ?? 0;
    this.lean = body.lean;
    this.hinge = body.hinge ?? 1.24;
    let y = this.hipY;
    let z = this.hipZ;
    for (let k = 0; k * Posture.STEP <= 0.7; k++) {
      const a = this.angle(HIP_Y + k * Posture.STEP);
      this.y.push(y); this.z.push(z); this.a.push(a);
      y += Math.cos(a) * Posture.STEP;
      z += Math.sin(a) * Posture.STEP;
    }
  }

  get folds(): boolean { return this.lean > 0.6; }

  angle(y: number): number { return this.lean * smoothstep(y, HIP_Y - 0.06, this.hinge); }

  apply(p: V3): V3 {
    if (p.y <= HIP_Y) {
      const f = p.y / HIP_Y;
      const a = this.angle(p.y);
      const w = Math.max(0, f) ** 1.5;
      const y = p.y * (this.hipY / HIP_Y) - Math.sin(a) * p.z;
      return p.set(p.x, y, this.hipZ * w + Math.cos(a) * p.z);
    }
    const k = (p.y - HIP_Y) / Posture.STEP;
    const i = Math.min(this.y.length - 2, Math.floor(k));
    const f = k - i;
    const a = lerp(this.a[i]!, this.a[i + 1]!, Math.min(1, f));
    const cy = lerp(this.y[i]!, this.y[i + 1]!, f);
    const cz = lerp(this.z[i]!, this.z[i + 1]!, f);
    return p.set(p.x, cy - Math.sin(a) * p.z, cz + Math.cos(a) * p.z);
  }
}

// Cloth morph targets. All garments share them, so layers move together.
const SWAY_X = 0;
const SWAY_Z = 1;
const BREATH = 2;
const STRIDE_L = 3;
const STRIDE_R = 4;
/** Stride targets are modelled for a foot this far forward. */
const STRIDE_UNIT = 0.12;

const hemWeight = (y: number): number => clamp((0.98 - y) / 0.93, 0, 1) ** 1.7;

function clothMorph(theta: number, y: number, walking: boolean): number[] {
  const w = hemWeight(y);
  const chest = 0.0042 * bell(y, 1.31, 0.1) * (0.45 + 0.55 * Math.max(0, Math.cos(theta)));
  const out = [
    w * 0.01 * (1 + 0.45 * Math.sin(3 * theta)), 0, 0,
    0, 0, w * 0.01 * (1 + 0.45 * Math.cos(2 * theta + 1)),
    Math.sin(theta) * chest * 0.5, 0, Math.cos(theta) * chest,
  ];
  if (walking) {
    const leg = clamp((0.9 - y) / 0.85, 0, 1) ** 1.15;
    for (const side of [1, -1]) {
      const near = smoothstep(Math.sin(theta) * side, -0.45, 0.4);
      const face = lerp(0.6, 1.0, smoothstep(Math.cos(theta), -0.6, 0.4));
      out.push(0, leg * near * 0.012 * Math.max(0, Math.cos(theta)), STRIDE_UNIT * leg * near * face);
    }
  }
  return out;
}

const LINEN_TILE = 0.27;
/** Front depth of the superellipse torso at a sideways offset. */
function torsoZ(x: number, y: number, front: boolean, out = 0): number {
  const w = torsoWidth(y) + out;
  const d = (front ? torsoFront(y) : torsoBack(y)) + out;
  const z = d * Math.max(0, 1 - Math.min(1, Math.abs(x) / w) ** (2 / 0.88)) ** 0.44;
  return front ? z : -z;
}

interface SheetOptions {
  readonly posture: Posture;
  readonly detail: Detail;
  readonly seed: number;
  readonly walking: boolean;
  /** Height change per metre forward, for the ramp. */
  readonly slope: number;
  readonly from: number;
  readonly to: number;
  readonly out?: (y: number) => number;
  readonly theta?: readonly [number, number];
  readonly rows?: number;
  readonly cols?: number;
  /** Cloth colour by height. Borders get sharp edges at `edges`. */
  readonly tint?: (y: number, theta: number) => RGB;
  readonly edges?: readonly number[];
  readonly uv?: (theta: number, y: number) => readonly [number, number];
  readonly turnHem?: boolean;
  readonly fold?: number;
}

const garmentPoint = (theta: number, y: number, out: number, p: V3): V3 => {
  const s = spow(Math.sin(theta), 0.88);
  const c = spow(Math.cos(theta), 0.88);
  return p.set(s * (torsoWidth(y) + out), y, c * ((c > 0 ? torsoFront(y) : torsoBack(y)) + out));
};

/** One draped garment layer around the body. */
function drapeSheet(sculpt: Sculpt, o: SheetOptions): void {
  const cols = o.cols ?? o.detail.robeCols;
  const rows = o.rows ?? o.detail.robeRows;
  const [t0, t1] = o.theta ?? [-Math.PI, Math.PI];
  const closed = !o.theta;
  const heights = Array.from({ length: rows + 1 }, (_, i) => lerp(o.from, o.to, (i / rows) ** 0.9));
  for (const e of o.detail.tier < 3 ? o.edges ?? [] : []) heights.push(e + 0.0004, e - 0.0004);
  // A man who folds at the hips needs more rows there to bend round.
  if (o.posture.folds && o.detail.tier < 3) {
    for (const h of [...heights]) {
      const next = h - (o.from - o.to) / rows;
      if (h < 1.2 && h > 0.72) for (let k = 1; k < 3; k++) heights.push(lerp(h, next, k / 3));
    }
  }
  heights.sort((a, b) => b - a);
  const turned = o.turnHem ?? true;
  const extra = turned && o.detail.tier < 2 ? 3 : 0;
  const p = new THREE.Vector3();
  sculpt.grid(heights.length - 1 + extra, cols, (i, j, v) => {
    const theta = lerp(t0, t1, j / cols);
    const under = Math.max(0, i - heights.length + 1);
    const y = heights[Math.min(i, heights.length - 1)]! + (under > 1 ? (under - 1) * 0.03 : 0);
    const d = pleats(theta, y, o.seed);
    const out = d.out * (o.fold ?? 1) + (o.out?.(y) ?? 0) - (under ? 0.004 + under * 0.0015 : 0);
    garmentPoint(theta, y, out, p);
    // Hem lies slightly higher in front, clear of the toes.
    const low = 1 - smoothstep(y, 0.03, 0.35);
    p.y += low * 0.014 * Math.cos(theta) + o.slope * p.z * smoothstep(0.93 - y, 0, 0.5);
    if (o.walking) v.m = clothMorph(theta, y, true);
    else v.m = clothMorph(theta, y, false);
    o.posture.apply(p);
    v.x = p.x; v.y = p.y; v.z = p.z;
    const uv = o.uv?.(theta, y);
    v.u = uv ? uv[0] : (theta / TAU) * 4;
    v.v = uv ? uv[1] : y / LINEN_TILE;
    const c = o.tint?.(y, theta) ?? WHITE;
    const k = d.shade * (under ? 0.5 : 1);
    // Shade in linen is warm, because the light in a fold has bounced off cloth.
    v.r = c[0] * k; v.g = c[1] * k * lerp(0.975, 1, k); v.b = c[2] * k * lerp(0.93, 1, k);
  }, closed ? { closed } : { outward: undefined });
}

interface ArmPath { points: V3[]; shoulder: V3; elbow: V3; wrist: V3 }

/** Two-bone reach from shoulder to wrist. The elbow bends towards `pole`. */
function reach(shoulder: V3, wristTarget: V3, pole: V3, steps: number): ArmPath {
  const full = ARM_UPPER + ARM_FORE - 0.004;
  const dir = wristTarget.clone().sub(shoulder);
  const dist = Math.min(dir.length(), full);
  dir.normalize();
  const wrist = shoulder.clone().addScaledVector(dir, dist);
  const a = (ARM_UPPER ** 2 - ARM_FORE ** 2 + dist ** 2) / (2 * dist);
  const h = Math.sqrt(Math.max(0, ARM_UPPER ** 2 - a ** 2));
  const bend = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const elbow = shoulder.clone().addScaledVector(dir, a).addScaledVector(bend, h);
  const side = Math.sign(shoulder.x) || 1;
  const inside = shoulder.clone().add(v3(-side * 0.055, -0.004, 0));
  const up = elbow.clone().sub(shoulder).normalize();
  const down = wrist.clone().sub(elbow).normalize();
  const r = 0.085;
  const path = new THREE.CurvePath<V3>();
  const start = shoulder.clone().addScaledVector(up, 0.06);
  path.add(new THREE.QuadraticBezierCurve3(inside, shoulder.clone().add(v3(side * 0.01, 0.012, 0)), start));
  path.add(new THREE.LineCurve3(start, elbow.clone().addScaledVector(up, -r)));
  path.add(new THREE.QuadraticBezierCurve3(elbow.clone().addScaledVector(up, -r), elbow.clone().addScaledVector(up, -0.01).addScaledVector(down, 0.01), elbow.clone().addScaledVector(down, r)));
  path.add(new THREE.LineCurve3(elbow.clone().addScaledVector(down, r), wrist));
  return { points: path.getSpacedPoints(steps), shoulder, elbow, wrist };
}

interface SleeveOptions { readonly detail: Detail; readonly seed: number; readonly tint?: RGB; readonly cuff?: RGB; readonly wide?: number }

/** A linen sleeve over the deltoid, upper arm, elbow and forearm, sagging under its own weight. */
function drapeSleeve(sculpt: Sculpt, arm: ArmPath, o: SleeveOptions): void {
  // The cuff ends just above the wrist bone.
  const n = Math.round((arm.points.length - 1) * 0.965);
  const frames = transportFrames(arm.points);
  const cols = o.detail.sleeveCols;
  const wide = o.wide ?? 1;
  const radius = curve([[0, 0.054], [0.08, 0.0625], [0.16, 0.0635], [0.3, 0.056], [0.46, 0.0495], [0.56, 0.0485], [0.75, 0.0445], [0.9, 0.0415], [1, 0.0425]]);
  const lengths = [0];
  for (let i = 1; i <= n; i++) lengths.push(lengths[i - 1]! + arm.points[i]!.distanceTo(arm.points[i - 1]!));
  const total = lengths[n]!;
  let elbowAt = 0;
  let best = Infinity;
  arm.points.forEach((p, i) => { const d = p.distanceToSquared(arm.elbow); if (d < best) { best = d; elbowAt = lengths[i]!; } });
  const inner = arm.shoulder.clone().add(arm.wrist).multiplyScalar(0.5).sub(arm.elbow).normalize();
  const bendAmount = 1 - clamp(arm.shoulder.distanceTo(arm.wrist) / (ARM_UPPER + ARM_FORE), 0, 1);
  const dir = new THREE.Vector3();
  const cuff = o.cuff;
  const cuffRow = Math.round(n * 0.94);
  const rows = n + by(o.detail, 3, 2, 1, 0) + (cuff ? 1 : 0);
  sculpt.grid(rows, cols, (row, j, v) => {
    // A coloured cuff needs a doubled row, so its edge is sharp.
    let i = row;
    let coloured = false;
    if (cuff && row > cuffRow) { i = row - 1; coloured = true; }
    const under = Math.max(0, i - n);
    const k = under ? Math.max(0, n - (under - 1) * 2) : i;
    const f = frames[k]!;
    const t = lengths[k]! / total;
    const a = (j / cols) * TAU;
    dir.copy(f.side).multiplyScalar(Math.cos(a)).addScaledVector(f.up, Math.sin(a));
    const flat = Math.sqrt(Math.max(0, 1 - f.tangent.y ** 2));
    const below = Math.max(0, -dir.y) * flat;
    let r = radius(t) * lerp(1, wide, smoothstep(t, 0.2, 0.8));
    // Bunched folds inside the bent elbow, and long diagonal folds elsewhere.
    const s = lengths[k]! - elbowAt;
    const insideElbow = smoothstep(dir.dot(inner), -0.2, 0.8);
    const bunch = crest(s * 235 + 1.3 * Math.sin(a * 2 + o.seed)) * Math.exp(-((s / 0.072) ** 2)) * insideElbow * (0.35 + bendAmount * 1.7);
    const spiral = crest(2 * a + lengths[k]! * 29 + o.seed * 2 + Math.sin(lengths[k]! * 13)) * smoothstep(t, 0.12, 0.4);
    const fine = Math.sin(5 * a - lengths[k]! * 46 + o.seed) * smoothstep(t, 0.1, 0.35);
    r += 0.0058 * bunch + 0.0034 * spiral + 0.0016 * fine;
    const sag = 0.024 * below ** 1.4 * smoothstep(t, 0.15, 0.85) * wide;
    const tuck = under ? 0.0045 : 0;
    const p = arm.points[k]!;
    v.x = p.x + dir.x * (r - tuck);
    v.y = p.y + dir.y * (r - tuck) - sag;
    v.z = p.z + dir.z * (r - tuck);
    v.u = (a / TAU) * 1.5;
    v.v = lengths[k]! / LINEN_TILE;
    let shade = 1 - 0.34 * smoothstep(-bunch, 0.05, 0.8) - 0.2 * smoothstep(-spiral, 0, 1) - 0.16 * below;
    if (under) shade *= 0.45;
    const c = coloured ? cuff! : o.tint ?? WHITE;
    v.r = c[0] * shade; v.g = c[1] * shade * lerp(0.975, 1, shade); v.b = c[2] * shade * lerp(0.93, 1, shade);
  }, { closed: true });
}

// ---------------------------------------------------------------------------
// Avnet
// ---------------------------------------------------------------------------

/** The wound sash: overlapping folded layers, a knot and two hanging ends with fringes. */
function wrapAvnet(sculpt: Sculpt, o: {
  posture: Posture; detail: Detail; seed: number; walking: boolean; slope: number; ends: readonly [number, number]; out?: number;
  /** The ends hang under a Me'il, so they follow the pleats closely. */
  under?: boolean;
}): void {
  const p = new THREE.Vector3();
  const { tier } = o.detail;
  const cols = o.detail.wrap;
  // Far away the windings are one band.
  const layers = tier < 3 ? 6 : 1;
  const raise = o.out ?? 0;
  const rows = by(o.detail, 5, 3, 2, 2);
  // Under a Me'il only the hanging ends come into sight.
  for (let k = 0; k < (o.under ? 0 : layers); k++) {
    const mid = layers > 1 ? lerp(1.078, 1.186, k / (layers - 1)) : 1.132;
    const tilt = (k % 2 ? 1 : -1) * (0.0055 + 0.002 * Math.sin(k * 2.1 + o.seed));
    const half = layers > 1 ? 0.0172 : 0.07;
    const lift = 0.0075 + (k % 2 ? 0.0035 : 0) + raise;
    sculpt.grid(rows, cols, (i, j, v) => {
      const s = (i / rows) * 2 - 1;
      const theta = (j / cols) * TAU - Math.PI;
      const wander = 0.0022 * Math.sin(2 * theta + k * 1.9 + o.seed) + 0.0012 * Math.sin(5 * theta + k);
      const y = mid + tilt * Math.cos(theta + 0.6) + wander - s * half;
      const round = Math.sqrt(Math.max(0, 1 - s ** 4));
      const crease = 0.0011 * Math.sin(s * 5 + theta * 2 + k) + 0.0008 * Math.sin(9 * theta + k * 2.3);
      garmentPoint(theta, y, lift + 0.0062 * round + crease, p);
      v.m = clothMorph(theta, y, o.walking);
      o.posture.apply(p);
      v.x = p.x; v.y = p.y; v.z = p.z;
      v.u = (theta / TAU) * 3 + k * 0.37;
      v.v = [0.655, 0.805, 0.46, 0.215, 0.655, 0.805][k]! + (s * 0.5 + 0.5) * 0.115;
      const shade = 0.5 + 0.5 * round ** 0.7;
      v.r = v.g = v.b = shade;
    }, { closed: true });
  }
  // Knot, a little to the left of the front.
  const knot = o.posture.apply(v3(0.035, 1.12, torsoZ(0.035, 1.12, true, 0.022 + raise)));
  if (!o.under) {
    // The sash passes over itself once, as a folded loop.
    const loop = by(o.detail, 12, 7, 4, 2);
    const fold = by(o.detail, 8, 4, 2, 1);
    sculpt.grid(loop, fold, (i, j, v) => {
      const f = (i / loop) * 2 - 1;
      const c = (j / fold) * 2 - 1;
      const narrow = 0.0235 * (1 - 0.22 * Math.cos(f * Math.PI * 0.5));
      const x = c * narrow + 0.004 * f;
      const bulge = 0.0165 * Math.sqrt(Math.max(0, 1 - f * f)) * (1 - 0.35 * c ** 4) + 0.0016 * Math.cos(c * 9 + f * 2);
      v.x = knot.x + x + 0.008 * f; v.y = knot.y - f * 0.041 + x * 0.12; v.z = knot.z - 0.011 + bulge;
      v.u = f * 0.16; v.v = 0.655 + (c * 0.5 + 0.5) * 0.17;
      v.m = clothMorph(0.25, 1.12, o.walking);
      v.r = v.g = v.b = (0.55 + 0.45 * Math.sqrt(1 - f * f)) * (0.86 + 0.14 * Math.cos(c * 9 + f * 2));
    }, { outward: v3(0, 0, 1) });
  }

  // Hanging ends.
  o.ends.forEach((bottom, e) => {
    const x0 = 0.02 + e * 0.038;
    const lengthRows = by(o.detail, 18, 10, 6, 2);
    const across = by(o.detail, 7, 4, 2, 1);
    const width = 0.052;
    const top = 1.125;
    const at = (f: number, c: number, out: V3): number => {
      const y = lerp(top, bottom, f);
      const x = x0 + (e ? 0.016 : -0.012) * f + 0.004 * Math.sin(f * 5 + o.seed + e) + c * width * lerp(0.36, 0.5, smoothstep(f, 0, 0.3));
      const ripple = 0.0055 * Math.sin(c * 2.6 + f * 3.2 + e * 2) * smoothstep(f, 0.05, 0.4) + 0.0035 * Math.sin(f * 11 + c * 1.4 + o.seed);
      // Rest on the crest of the pleats.
      if (o.under) {
        const theta = Math.asin(clamp((x / torsoWidth(Math.max(y, 0.05))), -1, 1)) * 1.06;
        garmentPoint(theta, y, pleats(theta, y, o.seed).out + 0.0055 + e * 0.002, out);
        o.posture.apply(out);
        return y;
      }
      const lift = 0.0215 + raise + 0.0195 * clamp((1.06 - y) / 1, 0, 1) ** 0.85 + e * 0.0055 + ripple;
      const z = torsoZ(x, Math.max(y, 0.05), true, lift);
      out.set(x, y + o.slope * z * smoothstep(0.93 - y, 0, 0.5), z);
      o.posture.apply(out);
      return y;
    };
    sculpt.grid(lengthRows, across, (i, j, v) => {
      const f = i / lengthRows;
      const c = (j / across) * 2 - 1;
      const y = at(f, c, p);
      v.m = clothMorph(Math.atan2(x0, 0.14), y, o.walking);
      v.x = p.x; v.y = p.y; v.z = p.z;
      v.u = y / 0.2 + e * 0.3;
      v.v = 0.665 + (c * 0.5 + 0.5) * 0.17;
      const shade = 0.82 + 0.18 * Math.cos(c * 2.2 + f * 3.2 + e * 2);
      v.r = v.g = v.b = shade;
    }, { outward: v3(0, 0, 1) });
    // Fringe.
    const cords = by(o.detail, 15, 9, 4, 0);
    const knots = tier < 1 ? 3 : 1;
    const strands = tier < 1 ? 4 : 3;
    for (let k = 0; k < cords; k++) {
      const c = ((k + 0.5) / cords) * 2 - 1;
      const root = new THREE.Vector3();
      at(1, c, root);
      const path: V3[] = [];
      for (let i = 0; i <= knots; i++) {
        const f = i / knots;
        path.push(v3(root.x + Math.sin(k * 3.7) * 0.004 * f, root.y + 0.003 - 0.052 * f, root.z + Math.cos(k * 2.3) * 0.003 * f));
      }
      const tone = [0.08, 0.245, 0.43, 0.6][k % 4]!;
      const morph = clothMorph(Math.atan2(x0, 0.14), bottom, o.walking);
      const before = path[0]!;
      sculpt.grid(knots, strands, (i, j, v) => {
        const a = (j / strands) * TAU;
        const q = path[i]!;
        const r = 0.00185 * (15 / cords) ** 0.5 * (1 - 0.35 * (i / knots));
        v.x = q.x + Math.cos(a) * r; v.y = q.y; v.z = q.z + Math.sin(a) * r;
        v.u = before.x * 5; v.v = tone + 0.012 * (i / knots); v.m = morph;
        v.r = v.g = v.b = 0.95 - 0.15 * (i / knots);
      }, { closed: true });
    }
  });
}

// ---------------------------------------------------------------------------
// Turbans
// ---------------------------------------------------------------------------

interface TurbanStyle {
  /** [height above the pupils, radius to the side, radius front and back] of the wrapped surface. */
  readonly side: (h: number) => number;
  readonly deep: (h: number) => number;
  readonly from: number;
  readonly top: number;
  readonly bands: number;
  readonly bandHeight: number;
  readonly puff: number;
  readonly seed: number;
}
const MIGBAAS: TurbanStyle = {
  side: curve([[0.03, 0.0835], [0.06, 0.0865], [0.09, 0.083], [0.12, 0.074], [0.15, 0.06], [0.175, 0.044], [0.195, 0.025], [0.206, 0.0]]),
  deep: curve([[0.03, 0.1], [0.06, 0.103], [0.09, 0.098], [0.12, 0.086], [0.15, 0.068], [0.175, 0.049], [0.195, 0.027], [0.206, 0.0]]),
  from: 0.041, top: 0.206, bands: 10, bandHeight: 0.045, puff: 0.008, seed: 3,
};
const LEVI_TURBAN: TurbanStyle = {
  side: curve([[0.03, 0.084], [0.06, 0.0895], [0.085, 0.0875], [0.11, 0.076], [0.13, 0.057], [0.146, 0.03], [0.153, 0]]),
  deep: curve([[0.03, 0.1005], [0.06, 0.106], [0.085, 0.102], [0.11, 0.088], [0.13, 0.065], [0.146, 0.034], [0.153, 0]]),
  from: 0.04, top: 0.153, bands: 9, bandHeight: 0.037, puff: 0.0095, seed: 8,
};
const MITZNEFES: TurbanStyle = {
  side: curve([[0.06, 0.084], [0.085, 0.099], [0.11, 0.108], [0.135, 0.105], [0.16, 0.089], [0.178, 0.064], [0.19, 0.033], [0.195, 0]]),
  deep: curve([[0.06, 0.098], [0.085, 0.114], [0.11, 0.123], [0.135, 0.119], [0.16, 0.1], [0.178, 0.071], [0.19, 0.036], [0.195, 0]]),
  from: 0.083, top: 0.195, bands: 10, bandHeight: 0.04, puff: 0.0125, seed: 13,
};

/** Overlapping linen windings that climb the head, each with its own folds. */
function wrapTurban(sculpt: Sculpt, style: TurbanStyle, detail: Detail, accent?: RGB, tint: RGB = WHITE): void {
  const cols = detail.wrap;
  const rows = by(detail, 8, 3, 2, 0);
  const capRows = by(detail, 4, 3, 3, 5);
  const far = detail.tier === 3;
  const centreZ = -0.0075;
  const surface = (theta: number, h: number, out: number, v: Vertex): void => {
    v.x = Math.sin(theta) * (style.side(h) + out);
    v.y = h;
    v.z = centreZ + Math.cos(theta) * (style.deep(h) + out);
  };
  // Cap underneath, so no gap between windings shows through.
  sculpt.grid(capRows, cols, (i, j, v) => {
    const h = lerp(style.from - 0.012, style.top, i / capRows);
    const theta = (j / cols) * TAU - Math.PI;
    surface(theta, h, i === capRows ? 0 : far ? style.puff : -0.001, v);
    v.y -= 0.05 * ((1 - Math.cos(theta)) / 2) * smoothstep(style.top - h, 0, 0.12);
    v.u = (theta / TAU) * 5; v.v = h / 0.11;
    const k = far ? 0.9 : lerp(0.62, 0.9, i / capRows);
    v.r = tint[0] * k; v.g = tint[1] * k * 0.98; v.b = tint[2] * k * 0.95;
  }, { closed: true });
  for (let k = 0; k < (far ? 0 : style.bands); k++) {
    const f = k / (style.bands - 1);
    const mid = lerp(style.from, style.top - 0.017, f);
    const accented = accent !== undefined && k === 2;
    const half = (style.bandHeight / 2) * lerp(1.06, 0.66, f) * (accented ? 0.62 : 1);
    // Windings cross each other at a slant and sit lower at the nape.
    const slant = (k % 2 ? 1 : -1) * lerp(0.017, 0.0035, f) * (0.75 + 0.4 * Math.abs(Math.sin(k * 2.7 + style.seed)));
    const drop = lerp(0.05, 0.004, f ** 0.7);
    const phase = style.seed + k * 2.4;
    sculpt.grid(rows, cols, (i, j, v) => {
      const s = 1 - (i / rows) * 2;
      const theta = (j / cols) * TAU - Math.PI;
      const pinch = 0.95 + (1 - f) * 0.24 * Math.cos(theta + phase) * Math.cos(theta * 0.5) ** 2;
      const lift = slant * Math.sin(theta) + (1 - 0.85 * f) * (0.0034 * Math.sin(2 * theta + phase) + 0.0013 * Math.sin(5 * theta + phase * 2));
      const back = drop * ((1 - Math.cos(theta)) / 2);
      const h = clamp(mid + s * half * pinch, style.from - 0.02, style.top);
      const round = Math.max(0, 1 - Math.abs(s) ** 2.6) ** 0.55;
      // Fine folds run along each winding and fade in and out.
      const fold = crest(s * 10 + 2.2 * Math.sin(theta + phase) + 0.9 * Math.sin(theta * 3 + phase));
      const out = (accented ? 0.0024 : -0.002) + style.puff * (1 - 0.35 * f) * round * (0.85 + 0.15 * Math.sin(3 * theta + phase)) + 0.0013 * fold * round;
      surface(theta, h, out, v);
      v.y += lift - back;
      v.u = (theta / TAU) * 5 + k * 0.21;
      v.v = h / 0.11 + k * 0.13;
      const shade = (0.5 + 0.5 * round ** 0.8) * (0.76 + 0.24 * smoothstep(fold, -1, 0.1));
      const c = accented ? accent : tint;
      v.r = c[0] * shade; v.g = c[1] * shade * lerp(0.975, 1, shade); v.b = c[2] * shade * lerp(0.93, 1, shade);
    }, { closed: true });
  }
}

// ---------------------------------------------------------------------------
// Garments of the Kohen Gadol
// ---------------------------------------------------------------------------

const TECHEILES = linear(0x1a4b8c);
const ARGAMAN = linear(0x6b1f5c);
const TOLAAS = linear(0xa81c2c);
const MEIL_HEM = 0.415;
/** Clearance of each layer over the Kesones. The Avnet lies under the Me'il. */
const meilOut = (y: number): number => 0.0145 + 0.0125 * bell(y, 1.13, 0.075);
const ephodOut = (y: number): number => meilOut(y) + 0.009;
/** A zeres: half an amah square. */
const CHOSHEN_SIZE = AMAH / 2;
const CHOSHEN_Y = 1.268;
const choshenZ = curve([[1.148, 0.166], [1.268, 0.163], [1.388, 0.145]]);

/** Centres of the twelve stones in the breastplate photograph, left to right, top to bottom. */
const STONES: readonly { name: string; x: number; y: number; cut: 'faceted' | 'cabochon' }[] = [
  'odem', 'pitdah', 'bareket', 'nofech', 'sapir', 'yahalom', 'leshem', 'shevo', 'achlamah', 'tarshish', 'shoham', 'yashfeh',
].map((name, i) => ({
  name,
  x: [264, 512, 762][i % 3]!,
  y: [202, 408, 618, 824][Math.floor(i / 3)]!,
  cut: name === 'shevo' || name === 'shoham' || name === 'yashfeh' ? 'cabochon' : 'faceted',
}));
const STONE_W = 84 / 1024;
const STONE_H = 67 / 1024;

/** A stone whose UVs point at its own picture in the photograph, so colour and inclusions are real. */
function setStone(gems: Sculpt, gold: Sculpt, stone: { x: number; y: number; cut: string }, basis: {
  centre: V3; right: V3; up: V3; normal: V3; halfW: number; halfH: number; rise: number;
}, detail: Detail): void {
  const { centre, right, up, normal, halfW, halfH, rise } = basis;
  const u0 = stone.x / 1024;
  const v0 = px(stone.y);
  const at = (a: number, r: number, h: number): V3 => centre.clone()
    .addScaledVector(right, Math.cos(a) * r * halfW).addScaledVector(up, Math.sin(a) * r * halfH).addScaledVector(normal, h);
  if (stone.cut === 'faceted') {
    const n = by(detail, 16, 10, 6, 4);
    const corner = (k: number, r: number, h: number, half: number): [V3, number, number] => {
      const a = ((k + half) / n) * TAU;
      return [at(a, r, h), u0 + Math.cos(a) * r * STONE_W, v0 + Math.sin(a) * r * STONE_H];
    };
    const list: [V3, number, number][] = [];
    for (let k = 0; k < n; k++) {
      const g = (q: number): [V3, number, number] => corner(q, 1, rise * 0.15, 0);
      const m = (q: number): [V3, number, number] => corner(q, 0.82, rise * 0.72, 0.5);
      const t = (q: number): [V3, number, number] => corner(q, 0.58, rise, 0);
      list.push(g(k), g(k + 1), m(k), m(k), g(k + 1), m(k + 1), m(k), m(k + 1), t(k + 1), t(k), m(k), t(k + 1));
      list.push(t(k), t(k + 1), [at(0, 0, rise), u0, v0]);
    }
    gems.facets(list, centre.clone().addScaledVector(normal, -halfW));
  } else {
    const rings = by(detail, 5, 3, 2, 1);
    const spokes = by(detail, 18, 12, 6, 4);
    gems.grid(rings, spokes, (i, j, o) => {
      const r = Math.sin((i / rings) * (Math.PI / 2));
      const a = (j / spokes) * TAU;
      const p = at(a, r, rise * 1.1 * Math.cos((i / rings) * (Math.PI / 2)));
      o.x = p.x; o.y = p.y; o.z = p.z;
      o.u = u0 + Math.cos(a) * r * STONE_W * 0.97;
      o.v = v0 + Math.sin(a) * r * STONE_H * 0.97;
    }, { outward: normal });
  }
  // Filigree setting: a raised collar, a twisted wire and granules.
  const loop = (r: number, h: number, wire: number, segments: number): void => {
    const path = Array.from({ length: segments + 1 }, (_, k) => {
      const a = (k / segments) * TAU;
      return at(a, 1, h).addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
    });
    gold.tube(path, () => wire, by(detail, 4, 3, 3, 3));
  };
  if (detail.tier === 3) return;
  const seg = by(detail, 16, 10, 6, 0);
  loop(0.0008, rise * 0.3, 0.0016, seg);
  if (detail.tier < 2) loop(0.0042, rise * 0.08, 0.0012, seg);
  if (detail.tier === 0) {
    const beads = 20;
    for (let k = 0; k < beads; k++) {
      const a = (k / beads) * TAU;
      const p = at(a, 1, rise * 0.22).addScaledVector(right, Math.cos(a) * 0.0027).addScaledVector(up, Math.sin(a) * 0.0027);
      gold.bead(p.x, p.y, p.z, 0.0013);
    }
  }
}

/** Two gold wires twisted together. */
function braidedChain(gold: Sculpt, path: readonly V3[], detail: Detail): void {
  const curve3 = new THREE.CatmullRomCurve3([...path]);
  const steps = by(detail, 36, 24, 4, 0);
  // From across a court the braid is one wire.
  if (detail.tier > 1) {
    if (steps) gold.tube(curve3.getSpacedPoints(steps), () => 0.003, 3);
    return;
  }
  const points = curve3.getSpacedPoints(steps);
  const frames = transportFrames(points);
  for (const start of [0, TAU / 3, (TAU / 3) * 2]) {
    gold.tube(points.map((p, i) => {
      const a = start + (i / steps) * TAU * 6;
      return p.clone().addScaledVector(frames[i]!.side, Math.cos(a) * 0.0017).addScaledVector(frames[i]!.up, Math.sin(a) * 0.0017);
    }), () => 0.0014, by(detail, 4, 3, 3, 3));
  }
}

/** Profiles of a golden bell and of a pomegranate, [radius, height] in metres. */
type Profile = readonly (readonly [number, number])[];
const BELL: Profile = [[0, 0.0175], [0.0032, 0.0145], [0.0059, 0.0095], [0.0068, 0.004], [0.0086, 0], [0.0058, 0.005], [0, 0.0125]];
const BELL_FAR: Profile = [[0, 0.0175], [0.0086, 0]];
const RIMON: Profile = [[0, 0], [0.0074, 0.003], [0.0101, 0.0095], [0.0074, 0.0163], [0.0028, 0.0195], [0.0038, 0.0224]];
const RIMON_FAR: Profile = [[0, 0], [0.0101, 0.0098], [0.002, 0.0222]];

interface Regalia {
  /** Wires, rings and chains of the Ephod. */
  gold: Sculpt;
  /** Neck binding of the Me'il. */
  binding: Sculpt;
  /** Both readings of the hem. Zevachim 88b. */
  bells72: Sculpt;
  rimonim72: Sculpt;
  bells36: Sculpt;
  rimonim36: Sculpt;
  /** Borders and stone settings of the Choshen. */
  settings: Sculpt;
  gems: Sculpt;
  /** The two stones on the shoulders. */
  shoham: Sculpt;
  ephod: Sculpt;
  choshen: Sculpt;
  techeiles: Sculpt;
  wool: Sculpt;
}

/** Me'il, Ephod and Choshen, built upright. The caller bends them into the pose. */
function buildRegalia(detail: Detail, seed: number): Regalia {
  const { tier } = detail;
  /** Sides of a gold wire. */
  const wireSides = by(detail, 5, 4, 3, 3);
  const gold = new Sculpt(3);
  const binding = new Sculpt(3);
  const settings = new Sculpt(3);
  const gems = new Sculpt();
  const shoham = new Sculpt();
  const ephod = new Sculpt(3);
  const choshen = new Sculpt();
  const techeiles = new Sculpt(3);
  const wool = new Sculpt(3);
  const upright = new Posture({ lean: 0 });
  const common = { posture: upright, detail, seed, walking: false, slope: 0 };
  const p = new THREE.Vector3();

  // Me'il. It shares the pleats of the Kesones below, so the layers never cross.
  drapeSheet(techeiles, { ...common, from: 1.466, to: MEIL_HEM, out: meilOut, rows: Math.round(detail.robeRows * 0.8) });
  const rim = (y: number, out: number, wire: number, target: Sculpt): void => {
    const n = detail.wrap;
    target.tube(Array.from({ length: n + 1 }, (_, k) => garmentPoint((k / n) * TAU, y, out, new THREE.Vector3())), () => wire, wireSides);
  };
  rim(1.4665, meilOut(1.4665) - 0.001, 0.0032, binding);
  rim(1.461, meilOut(1.461) + 0.0012, 0.0018, binding);

  // Golden bells and woven pomegranates, alternating around the hem. `size` is relative to a hem
  // of 36 pairs. `drop` hangs the bells on longer loops, below and between the fruits.
  const hem = (pairs: number, size: number, drop: number): [bells: Sculpt, rimonim: Sculpt] => {
    const bells = new Sculpt(3);
    const rimonim = new Sculpt(3);
    for (let k = 0; k < pairs * 2; k++) {
      const theta = (k / (pairs * 2)) * TAU;
      const d = pleats(theta, MEIL_HEM, seed);
      garmentPoint(theta, MEIL_HEM, d.out + meilOut(MEIL_HEM), p);
      p.y += 0.014 * Math.cos(theta) * (1 - smoothstep(MEIL_HEM, 0.03, 0.35));
      const m = clothMorph(theta, MEIL_HEM, false);
      if (k % 2 === 0) {
        bells.rigid = m;
        const low = p.y - drop;
        const at = place(p.x, low - 0.02 * size, p.z);
        bells.turned((tier < 2 ? BELL : BELL_FAR).map(([r, y]) => [r * size, y * size] as const), by(detail, 8, 5, 3, 3), at);
        if (tier < 2) {
          bells.bead(p.x, low - 0.0205 * size, p.z, 0.0025 * size);
          // The loop it hangs from.
          bells.grid(1, 3, (i, j, v) => {
            const a = (j / 3) * TAU;
            v.x = p.x + Math.cos(a) * 0.0012; v.y = i ? p.y + 0.0015 : low - 0.0035 * size; v.z = p.z + Math.sin(a) * 0.0012;
          }, { closed: true });
        }
      } else {
        rimonim.rigid = m;
        const colours = [TECHEILES, ARGAMAN, TOLAAS];
        const sides = by(detail, 10, 6, 4, 3);
        const turn = k * 0.7;
        rimonim.turned((tier < 2 ? RIMON : RIMON_FAR).map(([r, y]) => [r * size, y * size] as const),
          sides, place(p.x, p.y - 0.0225 * size, p.z), {
            color: (i, a) => {
              const c = colours[euclideanModulo(Math.floor(((a + turn) / TAU) * 6 + i * 0.34), 3)]!;
              return mul(c, 1.25 - 0.3 * (i % 2));
            },
            radius: (_, a) => 1 + 0.06 * Math.cos(a * 6 + turn),
          });
      }
    }
    return [bells, rimonim];
  };
  // From far away the hem is smaller than a pixel.
  const none = (): [bells: Sculpt, rimonim: Sculpt] => [new Sculpt(3), new Sculpt(3)];
  const [bells72, rimonim72] = tier < 3 ? hem(72, 0.82, 0.0165) : none();
  const [bells36, rimonim36] = tier < 3 ? hem(36, 1, 0) : none();

  // Ephod: an apron over the back and hips, open in front.
  const weave = (theta: number, y: number): readonly [number, number] => [y / 0.16, (theta * 0.185) / 0.16];
  const open = 0.92;
  const skirt = { from: 1.12, to: 0.52 };
  drapeSheet(ephod, {
    ...common, ...skirt, out: ephodOut, theta: [open, TAU - open], uv: weave,
    rows: Math.round(detail.robeRows * 0.6), cols: Math.round(detail.robeCols * 0.75),
  });
  if (tier < 3) for (const side of [-1, 1]) {
    const n = by(detail, 10, 8, 4, 0);
    gold.tube(Array.from({ length: n + 1 }, (_, k) => {
      const y = lerp(skirt.from, skirt.to, k / n);
      return garmentPoint(side * open, y, pleats(side * open, y, seed).out + ephodOut(y) - 0.001, new THREE.Vector3());
    }), () => 0.0024, wireSides);
  }
  if (tier < 3) {
    const n = Math.round(detail.robeCols * 0.75);
    gold.tube(Array.from({ length: n + 1 }, (_, k) => {
      const theta = lerp(open, TAU - open, k / n);
      return garmentPoint(theta, skirt.to, pleats(theta, skirt.to, seed).out + ephodOut(skirt.to) - 0.002, new THREE.Vector3());
    }), () => 0.0024, wireSides);
  }
  // Back panel that carries the shoulder straps.
  const panel = 0.82;
  drapeSheet(ephod, {
    ...common, from: 1.345, to: 1.12, out: (y) => ephodOut(y) + 0.003, theta: [Math.PI - panel, Math.PI + panel], uv: weave,
    rows: by(detail, 5, 4, 2, 1), cols: by(detail, 20, 16, 6, 3), fold: 0.6,
  });

  if (tier < 2) for (const side of [-1, 1]) {
    const n = by(detail, 5, 4, 0, 0);
    gold.tube(Array.from({ length: n + 1 }, (_, k) => {
      const y = lerp(1.345, 1.13, k / n);
      const theta = Math.PI + side * panel;
      return garmentPoint(theta, y, pleats(theta, y, seed).out * 0.6 + ephodOut(y) + 0.002, new THREE.Vector3());
    }), () => 0.0021, wireSides);
  }
  if (tier < 2) {
    const n = by(detail, 18, 14, 0, 0);
    gold.tube(Array.from({ length: n + 1 }, (_, k) => {
      const theta = Math.PI + lerp(-panel, panel, k / n);
      return garmentPoint(theta, 1.345, pleats(theta, 1.345, seed).out * 0.6 + ephodOut(1.345) + 0.002, new THREE.Vector3());
    }), () => 0.0021, wireSides);
  }

  // Cheshev: the woven waistband, one piece with the Ephod.
  const bandRows = by(detail, 4, 3, 2, 1);
  ephod.grid(bandRows, detail.wrap, (i, j, v) => {
    const s = (i / bandRows) * 2 - 1;
    const theta = (j / detail.wrap) * TAU - Math.PI;
    const y = 1.115 - s * 0.0245;
    garmentPoint(theta, y, 0.037 + 0.004 * Math.sqrt(1 - s ** 6), p);
    v.x = p.x; v.y = p.y; v.z = p.z;
    v.u = (theta * 0.185) / 0.14; v.v = y / 0.14;
    v.m = clothMorph(theta, y, false);
  }, { closed: true });
  if (tier < 3) for (const y of [1.0905, 1.1395]) rim(y, 0.0385, 0.0021, gold);

  // Kesefos: shoulder straps from the back panel, over the shoulder, to the Choshen.
  const strapOut = 0.0305;
  const crestY = (x: number): number => {
    let lo = 1.37;
    let hi = 1.478;
    for (let k = 0; k < 24; k++) {
      const mid = (lo + hi) / 2;
      if (torsoWidth(mid) + strapOut > Math.abs(x)) lo = mid; else hi = mid;
    }
    return lo;
  };
  const strapPoint = (x: number, f: number, lift: number, out: V3): V3 => {
    // f runs from −1 (back) over 0 (top of the shoulder) to 1 (front).
    const top = crestY(x);
    const y = lerp(top, f < 0 ? 1.31 : 1.355, Math.abs(f) ** 1.9);
    const z = torsoZ(x, y, f > 0, strapOut);
    return out.set(x, y + lift + 0.016 * (1 - Math.abs(f)) ** 2, z + Math.sign(f) * lift * Math.abs(f));
  };
  for (const side of [-1, 1]) {
    const centre = side * 0.112;
    const n = by(detail, 16, 12, 6, 3);
    const w = by(detail, 4, 3, 1, 1);
    ephod.grid(n, w, (i, j, v) => {
      const c = (j / w) * 2 - 1;
      strapPoint(centre + c * 0.026, (i / n) * 2 - 1, 0.003 * Math.sqrt(1 - c ** 4), p);
      v.x = p.x; v.y = p.y; v.z = p.z;
      v.u = (c * 0.026) / 0.17; v.v = ((i / n) * 0.34) / 0.17;
    }, { outward: v3(0, 1, 0) });
    if (tier < 2) for (const c of [-1, 1]) {
      gold.tube(Array.from({ length: n + 1 }, (_, i) => strapPoint(centre + c * 0.026, (i / n) * 2 - 1, 0.001, new THREE.Vector3())), () => 0.0019, wireSides);
    }

    // Shoham stone in its setting, on top of the shoulder.
    const seat = strapPoint(centre, 0.34, 0.006, new THREE.Vector3());
    const normal = v3(side * 0.3, 0.86, 0.5).normalize();
    const right = v3(1, 0, 0).addScaledVector(normal, -normal.x).normalize();
    const up = new THREE.Vector3().crossVectors(normal, right);
    setStone(shoham, gold, STONES[10]!, { centre: seat, right, up, normal, halfW: 0.0215, halfH: 0.0165, rise: 0.0085 }, detail);

    // Braided chain from the setting to the upper ring of the Choshen.
    const corner = v3(side * (CHOSHEN_SIZE / 2 - 0.008), CHOSHEN_Y + CHOSHEN_SIZE / 2 - 0.004, 0);
    corner.z = choshenZ(corner.y) - corner.x ** 2 * 1.15 + 0.004;
    const hook = seat.clone().addScaledVector(up, -0.02).addScaledVector(normal, 0.001);
    braidedChain(gold, [hook, hook.clone().lerp(corner, 0.5).add(v3(0, 0.002, 0.009)), corner], detail);
    const ring = (c: V3, r: number): void => {
      if (tier > 1) return;
      const s = by(detail, 12, 9, 0, 0);
      gold.tube(Array.from({ length: s + 1 }, (_, k) => c.clone().add(v3(Math.cos((k / s) * TAU) * r, Math.sin((k / s) * TAU) * r, 0))), () => 0.0015, wireSides);
    };
    ring(corner.clone().add(v3(0, 0, 0.001)), 0.0062);
    // Lower ring, tied to the Ephod with a cord of Techeiles.
    const low = v3(corner.x, CHOSHEN_Y - CHOSHEN_SIZE / 2 + 0.006, 0);
    low.z = choshenZ(low.y) - low.x ** 2 * 1.15 + 0.004;
    ring(low, 0.0062);
    const tie = v3(side * 0.158, 1.126, torsoZ(side * 0.158, 1.126, true, 0.044));
    ring(tie, 0.0055);
    if (tier < 3) for (const bow of tier < 2 ? [0.004, -0.004] : [0]) {
      wool.tube(spline([low, low.clone().lerp(tie, 0.5).add(v3(0, bow - 0.004, 0.007)), tie], by(detail, 8, 6, 2, 1)), () => 0.0019, wireSides, { color: () => mul(TECHEILES, 1.4) });
    }
    if (tier < 2) wool.tube(spline([tie, tie.clone().add(v3(side * 0.004, -0.02, 0.006)), tie.clone().add(v3(side * 0.001, -0.05, 0.004))], by(detail, 5, 4, 1, 1)), () => 0.0019, wireSides, { color: () => mul(TECHEILES, 1.4) });
  }

  // Choshen: folded double, slightly curved over the heart.
  const size = CHOSHEN_SIZE;
  const face = (a: number, b: number, lift: number, out: V3): V3 => {
    const x = a * size;
    const y = CHOSHEN_Y + b * size;
    return out.set(x, y, choshenZ(y) - x * x * 1.15 + lift);
  };
  const cells = by(detail, 10, 8, 4, 2);
  choshen.grid(cells, cells, (i, j, v) => {
    const a = j / cells - 0.5;
    const b = 0.5 - i / cells;
    face(a, b, 0, p);
    v.x = p.x; v.y = p.y; v.z = p.z; v.u = a + 0.5; v.v = b + 0.5;
  }, { outward: v3(0, 0, 1) });
  // Folded edge and back.
  choshen.grid(3, 4 * cells, (i, j, v) => {
    const k = j / cells;
    const f = k - Math.floor(k);
    const edge = Math.min(3, Math.floor(k) % 4);
    const a = [f - 0.5, 0.5, 0.5 - f, -0.5][edge]!;
    const b = [0.5, 0.5 - f, -0.5, f - 0.5][edge]!;
    const inset = i === 3 ? 0.9 : i === 1 || i === 2 ? 1.012 : 1;
    face(a * inset, b * inset, [0, -0.002, -0.009, -0.011][i]!, p);
    v.x = p.x; v.y = p.y; v.z = p.z; v.u = clamp(a * 0.985 + 0.5, 0, 1); v.v = clamp(b * 0.985 + 0.5, 0, 1);
    v.r = v.g = v.b = [1, 0.8, 0.55, 0.3][i]!;
  }, { closed: true });
  const border = (inset: number, lift: number, wire: number): void => {
    const path: V3[] = [];
    const n = by(detail, 7, 5, 2, 1);
    const h = 0.5 - inset;
    for (const [x0, y0, x1, y1] of [[-h, h, h, h], [h, h, h, -h], [h, -h, -h, -h], [-h, -h, -h, h]] as const) {
      for (let k = 0; k < n; k++) path.push(face(lerp(x0, x1, k / n), lerp(y0, y1, k / n), lift, new THREE.Vector3()));
    }
    path.push(path[0]!.clone());
    settings.tube(path, () => wire, wireSides);
  };
  if (tier < 3) border(0.004, 0.0008, 0.0022);
  if (tier < 2) border(0.1, 0.0004, 0.001);
  for (const stone of STONES) {
    const a = stone.x / 1024 - 0.5;
    const b = px(stone.y) - 0.5;
    const centre = face(a, b, 0.0006, new THREE.Vector3());
    const normal = v3(2 * 1.15 * a * size, 0.05, 1).normalize();
    const right = v3(1, 0, -normal.x).normalize();
    const up = new THREE.Vector3().crossVectors(normal, right);
    setStone(gems, settings, stone, { centre, right, up, normal, halfW: STONE_W * size, halfH: STONE_H * size, rise: 0.0062 }, detail);
  }
  return { gold, binding, bells72, rimonim72, bells36, rimonim36, settings, gems, shoham, ephod, choshen, techeiles, wool };
}

const TZITZ_SPAN = 1.42;
const TZITZ_LOW = 0.0285;
/** Two etzba'os high, from ear to ear. */
function buildTzitz(detail: Detail): { plate: THREE.BufferGeometry; trim: THREE.BufferGeometry; ties: THREE.BufferGeometry } {
  const { tier } = detail;
  const plate = new Sculpt();
  const trim = new Sculpt();
  const ties = new Sculpt();
  const high = TZITZ_LOW + 2 * ETZBA;
  const onBrow = (phi: number, h: number, out: number, p: V3): V3 => {
    skullPoint(phi, h, p);
    // The plate is stiff: it spans the hollows of the forehead and leans with it.
    const z = Math.cos(phi) * (0.0945 - 0.06 * Math.max(0, h - 0.045));
    const x = Math.sin(phi) * 0.0775;
    const l = Math.hypot(x / 0.0775, z / 0.0945) || 1;
    return p.set(x + (Math.sin(phi) * out) / l, h, z + (Math.cos(phi) * out) / l);
  };
  const p = new THREE.Vector3();
  const cols = by(detail, 30, 22, 8, 4);
  const rows = by(detail, 4, 3, 1, 1);
  plate.grid(rows, cols, (i, j, v) => {
    const phi = lerp(-TZITZ_SPAN, TZITZ_SPAN, j / cols);
    onBrow(phi, lerp(high, TZITZ_LOW, i / rows), 0.0048, p);
    v.x = p.x; v.y = p.y; v.z = p.z; v.u = j / cols; v.v = 1 - i / rows;
  }, { outward: v3(0, 0, 1) });
  const path: V3[] = [];
  const n = by(detail, 26, 18, 8, 4);
  for (let k = 0; k <= n; k++) path.push(onBrow(lerp(-TZITZ_SPAN, TZITZ_SPAN, k / n), high, 0.0044, new THREE.Vector3()));
  for (let k = 0; k <= n; k++) path.push(onBrow(lerp(TZITZ_SPAN, -TZITZ_SPAN, k / n), TZITZ_LOW, 0.0044, new THREE.Vector3()));
  path.push(path[0]!.clone());
  if (tier < 2) trim.tube(path, () => 0.0013, by(detail, 5, 4, 3, 3));
  for (const side of [-1, 1]) {
    const rows2 = by(detail, 14, 10, 5, 3);
    const end = onBrow(side * TZITZ_SPAN, (high + TZITZ_LOW) / 2, 0.004, new THREE.Vector3());
    const points = spline([
      end, v3(side * 0.086, 0.04, -0.03), v3(side * 0.068, 0.02, -0.084), v3(side * 0.016, -0.002, -0.117),
      v3(side * 0.013, -0.045, -0.123), v3(side * 0.024, -0.12, -0.124), v3(side * 0.028, -0.2, -0.13),
    ], rows2);
    ties.grid(rows2, 2, (i, j, v) => {
      const q = points[i]!;
      const c = j - 1;
      const hanging = smoothstep(i / rows2, 0.55, 0.75);
      v.x = q.x + c * 0.006 * hanging; v.y = q.y + c * 0.006 * (1 - hanging); v.z = q.z - Math.abs(c) * 0.0006;
      v.u = j / 2; v.v = i;
      const k = 1.25 - 0.25 * Math.abs(c);
      [v.r, v.g, v.b] = mul(TECHEILES, k);
    }, { outward: v3(side, 0, -1) });
  }
  return { plate: plate.build(), trim: trim.build(), ties: ties.build() };
}

/** קודש לה׳ raised from burnished gold. The artwork is redrawn once the web font is ready. */
function createTzitzMaterial(): THREE.MeshPhysicalMaterial {
  const w = 2048;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const albedo = document.createElement('canvas');
  albedo.width = w;
  albedo.height = h;
  const paint = albedo.getContext('2d')!;
  const text = 'קודש לה׳';
  const write = (c: CanvasRenderingContext2D, size: number): void => {
    c.font = `700 ${size}px "Frank Ruhl Libre Variable", "Frank Ruhl Libre", "David Libre", "Noto Serif Hebrew", "Times New Roman", serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.direction = 'rtl';
    c.fillText(text, w / 2, h * 0.53, w * 0.62);
  };
  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const material = new THREE.MeshPhysicalMaterial({
    name: 'tzitz', map, color: 0xffffff, metalness: 1, roughness: 0.2, clearcoat: 0.35, clearcoatRoughness: 0.15,
  });
  const draw = (): void => {
    ctx.filter = 'none';
    ctx.fillStyle = '#404040';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#8a8a8a';
    ctx.lineWidth = 9;
    ctx.strokeRect(34, 34, w - 68, h - 68);
    ctx.fillStyle = '#f4f4f4';
    ctx.filter = 'blur(3px)';
    write(ctx, 285);
    ctx.filter = 'none';
    const data = ctx.getImageData(0, 0, w, h).data;
    const height = new Float32Array(w * h);
    const rand = randomFrom(99);
    for (let i = 0; i < height.length; i++) height[i] = data[i * 4]! / 255 + rand() * 0.006;
    const old = material.normalMap;
    material.normalMap = normalFromHeight(height, w, h, 3.2, false);
    old?.dispose();
    // Burnished letters on a slightly deeper ground, with a dark edge where the relief meets the plate.
    paint.filter = 'none';
    paint.fillStyle = '#d9a032';
    paint.fillRect(0, 0, w, h);
    paint.strokeStyle = '#f7cf6a';
    paint.lineWidth = 9;
    paint.strokeRect(34, 34, w - 68, h - 68);
    paint.filter = 'blur(5px)';
    paint.fillStyle = '#4a2c06';
    write(paint, 291);
    paint.filter = 'none';
    paint.fillStyle = '#ffe08a';
    write(paint, 285);
    map.needsUpdate = true;
  };
  draw();
  const fonts = document.fonts as FontFaceSet | undefined;
  fonts?.load('700 100px "Frank Ruhl Libre Variable"', text).then((faces) => { if (faces.length) draw(); }).catch(() => undefined);
  return material;
}

// ---------------------------------------------------------------------------
// Things the figures hold
// ---------------------------------------------------------------------------

type PropMaterial = 'gold' | 'silver' | 'wood' | 'bronze' | 'matte' | 'ember';
type Props = Partial<Record<PropMaterial, Sculpt>>;

/** Corners of a profile that matter, for a tolerance in metres (Douglas and Peucker). */
function outline(profile: Profile, tolerance: number): number[] {
  const keep = (from: number, to: number): number[] => {
    const [ax, ay] = profile[from]!;
    const [bx, by_] = profile[to]!;
    const length = Math.hypot(bx - ax, by_ - ay);
    let far = -1;
    let best = tolerance;
    for (let i = from + 1; i < to; i++) {
      const [x, y] = profile[i]!;
      const d = length < 1e-6 ? Math.hypot(x - ax, y - ay) : Math.abs((bx - ax) * (y - ay) - (by_ - ay) * (x - ax)) / length;
      if (d > best) { best = d; far = i; }
    }
    return far < 0 ? [] : [...keep(from, far), far, ...keep(far, to)];
  };
  return [0, ...keep(0, profile.length - 1), profile.length - 1];
}

class PropKit {
  readonly parts: Props = {};
  constructor(readonly detail: Detail) {}
  of(material: PropMaterial): Sculpt {
    const sculpt = (this.parts[material] ??= new Sculpt());
    sculpt.domeRows = this.by(2, 2, 1, 1);
    return sculpt;
  }
  by(hero: number, near: number, mid: number, far: number): number { return by(this.detail, hero, near, mid, far); }
  /** Corners along a bent rod, and sides around it. */
  get steps(): number { return this.by(14, 12, 5, 3); }
  get rod(): number { return this.by(8, 7, 4, 3); }
  get wire(): number { return this.by(5, 4, 3, 3); }
  get sides(): number { return this.detail.round; }

  /** A turned vessel, without the corners of its profile that this detail level cannot show. */
  turned(material: PropMaterial, profile: Profile, at: THREE.Matrix4, radius?: (corner: number, angle: number) => number): void {
    const kept = outline(profile, this.by(0.0004, 0.0008, 0.004, 0.012));
    this.of(material).turned(kept.map((i) => profile[i]!), this.sides, at, radius && { radius: (i, a) => radius(kept[i]!, a) });
  }
}

/** A heap of grains: incense, frankincense or embers. */
function heap(kit: PropKit, at: V3, radius: number, height: number, colour: RGB, seed: number): void {
  const rand = randomFrom(seed);
  const sides = kit.sides;
  const rough = Array.from({ length: 64 }, () => rand());
  const top = kit.by(6, 6, 2, 1);
  kit.of('matte').turned(Array.from({ length: top + 1 }, (_, i) => {
    const f = i / top;
    return [radius * f, height * (1 - f ** 1.7)] as const;
  }), sides, place(at.x, at.y, at.z), {
    radius: (i, a) => 1 + (i < top ? 0.1 : 0) * (rough[(i * 11 + Math.round((a / TAU) * sides) % sides) % 64]! - 0.5),
    color: (i, a) => mul(colour, 0.6 + 0.7 * rough[(i * 7 + (Math.round((a / TAU) * sides) % sides) * 3) % 64]!),
  });
}

/** Live coals from the altar: glowing lumps among others that have burnt dark. */
function liveCoals(kit: PropKit, at: V3, radius: number): void {
  const rand = randomFrom(31);
  const n = kit.by(46, 40, 16, 8);
  for (let i = 0; i < n; i++) {
    const r = radius * Math.sqrt((i + 0.5) / n) * 0.9;
    const a = i * 2.4;
    const size = radius * (0.15 + 0.08 * rand());
    const lump = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rand() * 3, rand() * 3, rand() * 3))
      .scale(v3(size, size * (0.65 + 0.3 * rand()), size * (0.8 + 0.4 * rand())))
      .setPosition(at.x + Math.cos(a) * r, at.y + radius * 0.2 * (1 - (r / radius) ** 2) + 0.006 * rand(), at.z + Math.sin(a) * r);
    const k = 0.5 + 0.8 * rand();
    if (i % 3) kit.of('ember').blob(lump, kit.by(6, 5, 4, 3), [0.5 * k, 0.16 * k, 0.06 * k]);
    else kit.of('matte').blob(lump, kit.by(6, 5, 4, 3), [0.07 * k, 0.05 * k, 0.045 * k]);
  }
}

/** Kaf: a golden ladle heaped with finely ground Ketores. */
function ketoresLadle(kit: PropKit, bowl: V3, end: V3): void {
  const gold = kit.of('gold');
  kit.turned('gold', [[0, -0.03], [0.02, -0.029], [0.04, -0.02], [0.053, -0.002], [0.057, 0.014], [0.0605, 0.017], [0.0595, 0.0195], [0.055, 0.017], [0.05, -0.001], [0.037, -0.016], [0, -0.024]], place(bowl.x, bowl.y, bowl.z));
  const rim = v3(0, 0.012, -0.056).add(bowl);
  gold.tube(spline([rim, rim.clone().lerp(end, 0.2).add(v3(0, 0.007, 0)), rim.clone().lerp(end, 0.6), end], kit.steps),
    (t) => 0.0068 + 0.0018 * bell(t, 0.03, 0.07) + 0.0014 * bell(t, 0.26, 0.02) + 0.0042 * bell(t, 1, 0.045), kit.rod, { domeEnd: true });
  heap(kit, v3(bowl.x, bowl.y + 0.009, bowl.z), 0.051, 0.027, [0.34, 0.19, 0.095], 12);
}

/** Golden fire-pan with a long handle. The pan is at `pan`, the handle runs back to `end`. */
function machtah(kit: PropKit, pan: V3, end: V3, live = false): void {
  const gold = kit.of('gold');
  kit.turned('gold', [[0, 0], [0.05, 0.001], [0.07, 0.006], [0.079, 0.018], [0.083, 0.038], [0.0895, 0.0425], [0.0895, 0.0455], [0.084, 0.0465], [0.079, 0.042], [0.0745, 0.02], [0.066, 0.009], [0, 0.005]], place(pan.x, pan.y - 0.022, pan.z));
  const rim = v3(0, 0.012, -0.08).add(pan);
  gold.tube(spline([rim, rim.clone().lerp(end, 0.12).add(v3(0, 0.006, 0)), rim.clone().lerp(end, 0.5), end], kit.steps),
    (t) => 0.0085 + 0.002 * bell(t, 0.02, 0.06) + 0.0016 * bell(t, 0.2, 0.015) + 0.0016 * bell(t, 0.24, 0.015) + 0.0045 * bell(t, 1, 0.035), kit.rod, { domeEnd: true });
  if (live) liveCoals(kit, v3(pan.x, pan.y - 0.002, pan.z), 0.076);
  else heap(kit, v3(pan.x, pan.y + 0.0, pan.z), 0.074, 0.026, [0.2, 0.085, 0.035], 4);
}

/** A bowl with a pointed base, so it cannot be set down while the blood service lasts. Pesachim 64a. */
function mizrak(kit: PropKit, at: V3, material: 'gold' | 'silver'): void {
  kit.turned(material, [
    [0, -0.092], [0.006, -0.088], [0.017, -0.076], [0.04, -0.056], [0.066, -0.03], [0.083, -0.002], [0.091, 0.026], [0.0955, 0.036],
    [0.0975, 0.0385], [0.096, 0.041], [0.0925, 0.039], [0.0875, 0.026], [0.079, -0.002], [0.062, -0.028], [0.036, -0.052], [0, -0.07],
  ], place(at.x, at.y, at.z), (i, a) => (kit.detail.tier < 2 && i > 1 && i < 6 ? 1 + 0.022 * Math.cos(a * 16) : 1));
  const ring = Array.from({ length: kit.sides + 1 }, (_, k) => v3(at.x + Math.cos((k / kit.sides) * TAU) * 0.0905, at.y + 0.018, at.z + Math.sin((k / kit.sides) * TAU) * 0.0905));
  kit.of(material).tube(ring, () => 0.0022, kit.wire);
}

/** Split, barked logs of clean wood. */
function firewood(kit: PropKit, at: V3): void {
  const wood = kit.of('wood');
  const rand = randomFrom(77);
  for (const [dy, dz, r, length, yaw] of [[0, 0.036, 0.033, 0.6, 0.03], [0.002, -0.036, 0.035, 0.56, -0.04], [0.058, 0.002, 0.032, 0.62, 0.02], [0.056, 0.066, 0.026, 0.5, -0.07]] as const) {
    const n = kit.by(8, 7, 2, 1);
    const phase = rand() * 9;
    const path = Array.from({ length: n + 1 }, (_, i) => {
      const x = (i / n - 0.5) * length;
      return v3(at.x + x, at.y + dy + 0.005 * Math.sin(x * 9 + phase), at.z + dz + yaw * x + 0.004 * Math.sin(x * 13 + phase));
    });
    wood.tube(path, (t, a) => r * (1 - 0.16 * smoothstep(Math.cos(a - phase), 0.5, 1) + 0.035 * Math.sin(a * 5 + t * 6 + phase) + 0.02 * Math.sin(a * 11 + phase)), kit.by(16, 14, 6, 4), {
      uv: (t, a) => [(a / TAU) * 0.12 + phase * 0.1, (t * length) / 1.4],
    });
  }
}

/** Long bronze rake for the embers. */
function emberRake(kit: PropKit, top: V3, dir: V3, length: number): void {
  const end = top.clone().addScaledVector(dir, length);
  kit.of('wood').tube(Array.from({ length: 9 }, (_, i) => top.clone().lerp(end, i / 8)), (t) => 0.0135 + 0.0012 * Math.sin(t * 23), kit.rod, { domeStart: true });
  const bronze = kit.of('bronze');
  const side = new THREE.Vector3().crossVectors(dir, v3(0, 1, 0)).normalize();
  const down = new THREE.Vector3().crossVectors(side, dir).normalize();
  bronze.tube([end.clone().addScaledVector(dir, -0.09), end.clone().addScaledVector(dir, 0.02)], () => 0.0175, kit.rod);
  bronze.tube([end.clone().addScaledVector(side, -0.11), end.clone(), end.clone().addScaledVector(side, 0.11)], () => 0.01, kit.rod, { domeStart: true, domeEnd: true });
  for (let k = -3; k <= 3; k++) {
    const root = end.clone().addScaledVector(side, k * 0.034);
    const mid = root.clone().addScaledVector(dir, 0.05).addScaledVector(down, -0.004);
    bronze.tube(spline([root, mid, mid.clone().addScaledVector(dir, 0.035).addScaledVector(down, -0.035)], 6), (t) => 0.0062 * (1 - 0.65 * t), kit.wire, { domeEnd: true });
  }
}

/** Beaten silver trumpet. The mouthpiece is at `mouth`. */
function chatzotzrah(kit: PropKit, mouth: V3, dir: V3): void {
  const length = AMAH;
  kit.turned('silver', [
    [0.0012, 0.006], [0.0055, 0], [0.0098, 0.0015], [0.0105, 0.006], [0.0075, 0.018], [0.0062, 0.03], [0.0064, 0.11], [0.0092, 0.114], [0.0092, 0.121], [0.0066, 0.125],
    [0.0076, 0.25], [0.0108, 0.254], [0.0108, 0.262], [0.008, 0.266], [0.0105, 0.35], [0.0165, 0.405], [0.0255, 0.44], [0.0385, 0.465], [0.0475, 0.477], [0.0485, 0.48], [0.047, 0.4815],
    [0.037, 0.468], [0.0235, 0.441], [0.0145, 0.405], [0.008, 0.35], [0.0005, 0.3],
  ].map(([r, y]) => [r!, (y! / 0.48) * length] as const), along(mouth, dir));
}

/** Small spouted oil jug, tipped towards +X or −X by `tilt`. */
function oilJug(kit: PropKit, at: V3, yaw: number, tilt: number): void {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ')).setPosition(at);
  const gold = kit.of('gold');
  kit.turned('gold', [[0, -0.06], [0.023, -0.06], [0.024, -0.055], [0.016, -0.05], [0.031, -0.035], [0.042, -0.008], [0.04, 0.016], [0.026, 0.038], [0.0155, 0.05], [0.0145, 0.062], [0.0195, 0.073], [0.0185, 0.0745], [0.0125, 0.062], [0.012, 0.05], [0, 0.045]], m);
  const local = (list: readonly (readonly [number, number, number])[]): V3[] => list.map((q) => v3(...q).applyMatrix4(m));
  gold.tube(spline(local([[0, 0.0, 0.036], [0, 0.018, 0.058], [0, 0.046, 0.07], [0, 0.058, 0.084]]), kit.by(8, 7, 3, 2)), (t) => 0.0088 - 0.0048 * t, kit.rod);
  gold.tube(spline(local([[0, 0.06, -0.015], [0, 0.066, -0.04], [0, 0.04, -0.062], [0, 0.0, -0.06], [0, -0.016, -0.038]]), kit.by(12, 10, 5, 3)), () => 0.0046, kit.rod);
}

/** Melkachayim: spring tongs for the wicks. */
function wickTongs(kit: PropKit, tip: V3, back: V3): void {
  const dir = tip.clone().sub(back).normalize();
  const side = new THREE.Vector3().crossVectors(v3(0, 1, 0), dir).normalize();
  const total = tip.distanceTo(back);
  for (const s of [-1, 1]) {
    const at = (f: number, w: number): V3 => back.clone().addScaledVector(dir, total * f).addScaledVector(side, s * w);
    kit.of('gold').tube(spline([at(0, 0), at(0.06, 0.009), at(0.45, 0.0125), at(0.85, 0.008), at(1, 0.0018)], kit.by(12, 10, 5, 3)), (t) => 0.0034 + 0.0012 * bell(t, 0.96, 0.06), kit.wire, { domeEnd: true });
  }
  kit.of('gold').blob(place(back.x, back.y, back.z, 0.0075), kit.rod);
}

/** Bazich: a small bowl of frankincense for the Shulchan. */
function bazich(kit: PropKit, at: V3): void {
  kit.turned('gold', [[0, -0.036], [0.026, -0.036], [0.027, -0.032], [0.017, -0.027], [0.04, -0.012], [0.054, 0.01], [0.058, 0.026], [0.061, 0.029], [0.0595, 0.031], [0.0555, 0.027], [0.05, 0.01], [0, -0.008]], place(at.x, at.y, at.z));
  heap(kit, v3(at.x, at.y + 0.008, at.z), 0.05, 0.023, [0.72, 0.62, 0.42], 9);
}

interface HarpShape { height: number; half: number; strings: number; box: number }
const KINOR: HarpShape = { height: 0.56, half: 0.17, strings: 10, box: 0.115 };
const NEVEL: HarpShape = { height: 0.7, half: 0.195, strings: 12, box: 0.165 };

/** A lyre in its own plane: base at the origin, strings in X–Y, front towards +Z. */
function harp(kit: PropKit, shape: HarpShape, m: THREE.Matrix4): void {
  const gold = kit.of('gold');
  const wood = kit.of('wood');
  const { height, half, strings, box } = shape;
  const at = (x: number, y: number, z: number): V3 => v3(x, y, z).applyMatrix4(m);
  // Sound box: a hollowed, round-backed body with a gold face.
  const rows = kit.by(12, 11, 6, 4);
  const cols = kit.by(22, 20, 8, 6);
  const outline = curve([[0, 0], [0.03, half * 0.52], [0.18, half * 0.84], [0.5, half * 0.97], [0.82, half * 0.86], [0.97, half * 0.52], [1, 0]]);
  wood.grid(rows, cols, (i, j, v) => {
    const f = i / rows;
    const a = (j / cols) * TAU;
    const c = Math.cos(a);
    const p = at(outline(f) * Math.sin(a), f * box * 1.4, (c > 0 ? 0.016 * c ** 0.4 : 0.052 * c) * Math.sin(Math.PI * clamp(f, 0.02, 0.98)) ** 0.5);
    v.x = p.x; v.y = p.y; v.z = p.z; v.u = Math.sin(a) * 0.16; v.v = f * 0.2 + (c > 0 ? 0 : 0.3);
  }, { closed: true });
  const rim = (inset: number, z: number, wire: number): V3[] => {
    const n = kit.by(32, 28, 10, 6);
    const path = Array.from({ length: n + 1 }, (_, k) => {
      const a = (k / n) * TAU;
      const f = 0.5 - 0.5 * Math.cos(a);
      return at(Math.sign(Math.sin(a)) * outline(clamp(f, 0.004, 0.996)) * inset, lerp(0.5, f, inset) * box * 1.4, z);
    });
    gold.tube(path, () => wire, kit.wire);
    return path;
  };
  rim(0.98, 0.0115, 0.0034);
  rim(0.78, 0.0168, 0.0015);
  // Swan-necked arms, ringed at the joints and ending in buds.
  for (const s of [-1, 1]) {
    const path = spline([
      at(s * half * 0.62, box * 1.02, 0), at(s * half * 0.93, height * 0.4, 0.002), at(s * half * 0.83, height * 0.62, 0.004),
      at(s * half * 0.9, height * 0.84, 0), at(s * half * 1.06, height * 0.97, -0.012), at(s * half * 1.16, height * 1.0, -0.03),
    ], kit.by(20, 18, 7, 4));
    gold.tube(path, (t) => 0.0112 - 0.0035 * t + 0.0028 * (bell(t, 0.1, 0.018) + bell(t, 0.14, 0.018) + bell(t, 0.52, 0.02) + bell(t, 0.82, 0.018)) + 0.0045 * bell(t, 1, 0.04), kit.by(10, 8, 4, 3), { domeEnd: true });
  }
  const yokeY = height * 0.885;
  gold.tube([at(-half * 1.08, yokeY - 0.008, 0.004), at(0, yokeY, 0.006), at(half * 1.08, yokeY + 0.008, 0.004)], (t) => 0.0078 + 0.003 * (bell(t, 0, 0.04) + bell(t, 1, 0.04)), kit.by(10, 8, 4, 3), { domeStart: true, domeEnd: true });
  const bridgeY = box * 0.52;
  gold.tube([at(-half * 0.56, bridgeY, 0.021), at(half * 0.56, bridgeY, 0.021)], () => 0.0042, kit.wire, { domeStart: true, domeEnd: true });
  if (kit.detail.tier < 3) for (let k = 0; k < strings; k++) {
    const x = (k / (strings - 1)) * 2 - 1;
    const top = at(x * half * 0.68, yokeY + x * 0.006, 0.012);
    kit.of('matte').tube([top, at(x * half * 0.5, bridgeY, 0.0245)], () => 0.0009, 3, { color: () => [0.82, 0.74, 0.55] });
    if (kit.detail.tier < 2) gold.tube([at(x * half * 0.68, yokeY + x * 0.006 + 0.016, 0.004), at(x * half * 0.68, yokeY + x * 0.006 - 0.004, 0.008)], () => 0.0024, 4, { domeStart: true });
  }
}

// ---------------------------------------------------------------------------
// Poses
// ---------------------------------------------------------------------------

interface Hold {
  /** For a grip: the point where the shaft crosses the hand. Otherwise the wrist. */
  readonly at: V3;
  /** Direction of the hand from wrist to knuckles. */
  readonly forward: V3;
  /** Direction of the thumb side. For a grip this is the axis of the shaft. */
  readonly thumb: V3;
  readonly hand: HandPose;
  readonly pole: V3;
  readonly grips?: boolean;
}

interface PoseSpec {
  readonly body: PoseBody;
  readonly headPitch: number;
  /** Turn of the whole body on the spot, with an offset of the feet. */
  readonly turn?: number;
  readonly shift?: readonly [number, number];
  readonly feet: { readonly left: readonly [x: number, z: number, yaw: number]; readonly right: readonly [x: number, z: number, yaw: number] };
  readonly right: Hold;
  readonly left: Hold;
  /** Both arms carry one thing and move as one piece. */
  readonly joint: boolean;
  /** What moves with the held things: both arms, one arm, or nothing. */
  readonly carrier: 'arms' | 'right' | 'left' | 'body';
  readonly props?: { readonly name: string; readonly build: (kit: PropKit) => void };
  /** Extra things in the other hand. */
  readonly second?: { readonly name: string; readonly carrier: 'right' | 'left'; readonly build: (kit: PropKit) => void };
}

const mirrorV = (p: V3): V3 => v3(-p.x, p.y, p.z);
const mirrorHold = (h: Hold): Hold => ({ ...h, at: mirrorV(h.at), forward: mirrorV(h.forward), thumb: mirrorV(h.thumb), pole: mirrorV(h.pole) });
const STANCE = { left: [0.098, 0.006, 0.16], right: [-0.098, 0.018, -0.14] } as const;
const ELBOW_OUT = v3(-0.75, -0.35, -0.55);

/** Both hands under a round vessel. */
function cradle(centre: V3, radius: number, drop: number): { right: Hold; left: Hold } {
  const right: Hold = {
    at: v3(centre.x - radius * 0.98 - 0.018, centre.y - drop, centre.z - 0.105),
    forward: v3(0.42, 0.1, 0.9), thumb: v3(-0.5, 0.85, 0.12), hand: 'support', pole: ELBOW_OUT,
  };
  const left = mirrorHold({ ...right, at: v3(-centre.x - radius * 0.98 - 0.018, right.at.y, right.at.z) });
  return { right, left };
}

const HANGING: Hold = {
  at: v3(-0.262, 0.862, 0.055), forward: v3(0.04, -0.97, 0.2), thumb: v3(0.15, 0.2, 0.95), hand: 'relaxed', pole: v3(-0.4, 0, -1),
};

/** Position of the lips for a head at this pitch. */
function lipsAt(posture: Posture, pitch: number): V3 {
  const pivot = posture.apply(v3(0, NECK_PIVOT_Y, 0));
  return pivot.add(v3(0, EYE_ABOVE_PIVOT - 0.0672, 0.012 + 0.0985).applyAxisAngle(v3(1, 0, 0), pitch));
}

function poseFor(activity: Pose, garment: Garb, variant: number): PoseSpec {
  switch (activity) {
    case 'viduy': {
      const right: Hold = { at: v3(-0.092, 1.215, 0.415), forward: v3(0.16, -0.3, 0.94), thumb: v3(1, 0.05, -0.15), hand: 'rest', pole: v3(-0.85, -0.5, -0.2) };
      return { body: { lean: 0.17 }, headPitch: 0.2, feet: STANCE, joint: true, carrier: 'body', right, left: mirrorHold(right) };
    }
    case 'prayer': {
      // Palms up. The Kohen Gadol does not lift his hands above the Tzitz. Tamid 7:2.
      const right: Hold = { at: v3(-0.262, 1.285, 0.285), forward: v3(0.02, 0.62, 0.78), thumb: v3(-1, 0.12, 0.05), hand: 'support', pole: v3(-0.35, -1, -0.25) };
      return { body: { lean: 0 }, headPitch: -0.12, feet: STANCE, joint: false, carrier: 'body', right, left: mirrorHold(right) };
    }
    case 'ketores_lifnim': {
      const pan = v3(-0.115, 1.085, 0.6);
      const panEnd = v3(-0.165, 1.05, 0.215);
      const bowl = v3(0.135, 1.135, 0.455);
      const bowlEnd = v3(0.18, 1.1, 0.205);
      const hold = (tip: V3, end: V3, f: number, s: number): Hold => ({
        at: tip.clone().lerp(end, f), forward: v3(-s * 0.86, 0.12, 0.35), thumb: tip.clone().sub(end).normalize(), hand: 'grip',
        pole: v3(s * 0.75, -0.35, -0.55), grips: true,
      });
      return {
        body: { lean: 0.05 }, headPitch: 0.16, feet: STANCE, joint: false, carrier: 'right',
        right: hold(pan, panEnd, 0.6, -1), left: hold(bowl, bowlEnd, 0.6, 1),
        props: { name: 'Machtah with live coals', build: (kit) => machtah(kit, pan, panEnd, true) },
        second: { name: 'Kaf with Ketores', carrier: 'left', build: (kit) => ketoresLadle(kit, bowl, bowlEnd) },
      };
    }
    case 'sprinkling': {
      const bowl = v3(0.125, 1.11, 0.3);
      return {
        body: { lean: 0.06 }, headPitch: 0.12, feet: { left: [0.1, -0.05, 0.18], right: [-0.1, 0.06, -0.08] }, joint: false, carrier: 'left',
        right: { at: v3(-0.175, 1.245, 0.43), forward: v3(0.1, -0.05, 0.99), thumb: v3(0.9, 0.35, 0), hand: 'finger', pole: v3(-0.7, -0.75, -0.1) },
        left: { at: v3(0.19, 1.052, 0.205), forward: v3(-0.5, 0.1, 0.86), thumb: v3(0.75, 0.66, 0.2), hand: 'support', pole: v3(0.75, -0.4, -0.5) },
        props: { name: 'Mizrak', build: (kit) => mizrak(kit, bowl, 'gold') },
      };
    }
    case 'incense_offering': {
      // The golden altar is 0.48 m ahead and 0.96 m high. The pan is held over its near edge.
      const pan = v3(0, 1.075, 0.585);
      const end = v3(0, 1.052, 0.232);
      const dir = pan.clone().sub(end).normalize();
      return {
        body: { lean: 0.07 }, headPitch: 0.1, feet: STANCE, joint: true, carrier: 'arms',
        right: { at: v3(0, 1.058, 0.3), forward: v3(0.86, 0.12, 0.35), thumb: dir, hand: 'grip', pole: ELBOW_OUT, grips: true },
        left: { at: v3(0, 1.066, 0.405), forward: v3(-0.8, 0.1, 0.45), thumb: dir, hand: 'grip', pole: mirrorV(ELBOW_OUT), grips: true },
        props: { name: 'Machtah with Ketores', build: (kit) => machtah(kit, pan, end) },
      };
    }
    case 'menorah_tending': {
      // The seven lamps stand 0.48 m ahead at 1.44 m. He trims the lamp on his right.
      const tip = v3(-0.262, 1.492, 0.462);
      const grip = v3(-0.212, 1.392, 0.3);
      const dir = tip.clone().sub(grip).normalize();
      const jug = v3(0.17, 1.265, 0.365);
      return {
        body: { lean: 0.15 }, headPitch: 0.16, feet: { left: [0.1, -0.06, 0.2], right: [-0.1, 0.05, -0.1] }, joint: false, carrier: 'right',
        right: { at: grip, forward: v3(0.5, 0.62, 0.45), thumb: dir, hand: 'grip', pole: v3(-0.8, -0.55, -0.1), grips: true },
        left: { at: jug.clone().add(v3(0.028, 0.012, -0.055)), forward: v3(-0.62, 0.1, 0.72), thumb: v3(0, 1, 0.1), hand: 'grip', pole: v3(0.7, -0.6, -0.2), grips: true },
        props: { name: 'Melkachayim', build: (kit) => wickTongs(kit, tip, grip.clone().addScaledVector(dir, -0.055)) },
        second: { name: 'Oil jug', carrier: 'left', build: (kit) => oilJug(kit, jug, -0.45, 0.22) },
      };
    }
    case 'shulchan_service': {
      const bowl = v3(0, 1.1, 0.365);
      return {
        body: { lean: 0.12 }, headPitch: 0.3, feet: STANCE, joint: true, carrier: 'arms', ...cradle(bowl, 0.05, 0.028),
        props: { name: 'Bazich Levonah', build: (kit) => bazich(kit, bowl) },
      };
    }
    case 'altar_fire': {
      if (variant % 3 === 1) {
        const dir = v3(0.12, -0.78, 0.74).normalize();
        // The Ephod and Choshen need more room in front of the chest.
        const top = v3(-0.115, 1.385, garment === 'kohen_gadol' ? 0.175 : 0.1);
        const hold = (d: number): V3 => top.clone().addScaledVector(dir, d);
        return {
          body: { lean: 0.2 }, headPitch: 0.4, joint: true, carrier: 'arms',
          // His Kesones is cut closer under the Me'il, so he takes a shorter step.
          feet: { left: [0.11, 0.07, 0.15], right: [-0.12, -0.08, garment === 'kohen_gadol' ? -0.14 : -0.35] },
          right: { at: hold(0.14), forward: v3(0.75, 0.3, 0.25), thumb: dir, hand: 'grip', pole: ELBOW_OUT, grips: true },
          left: { at: hold(0.46), forward: v3(-0.8, 0.05, 0.2), thumb: dir, hand: 'grip', pole: v3(0.75, -0.3, -0.3), grips: true },
          props: { name: 'Magreifah', build: (kit) => emberRake(kit, top, dir, 1.5) },
        };
      }
      const logs = v3(0, 1.09, 0.315);
      const right: Hold = { at: v3(-0.165, 1.028, 0.285), forward: v3(0.3, 0.34, 0.88), thumb: v3(-0.95, 0.1, 0.28), hand: 'pluck', pole: v3(-0.6, -0.5, -0.65) };
      return {
        body: { lean: 0.04 }, headPitch: 0.22, feet: { left: [0.1, 0.05, 0.14], right: [-0.1, -0.03, -0.18] }, joint: true, carrier: 'arms',
        right, left: mirrorHold(right),
        props: { name: 'Gizrei Etzim', build: (kit) => firewood(kit, logs) },
      };
    }
    case 'ascending_ramp': {
      if (variant % 2 === 1) {
        const bowl = v3(0, 1.13, 0.275);
        return {
          body: { lean: 0.09 }, headPitch: 0.04, feet: STANCE, joint: true, carrier: 'arms', ...cradle(bowl, 0.066, 0.05),
          props: { name: 'Mizrak', build: (kit) => mizrak(kit, bowl, 'gold') },
        };
      }
      return { body: { lean: 0.1 }, headPitch: 0.02, feet: STANCE, joint: false, carrier: 'body', right: HANGING, left: mirrorHold(HANGING) };
    }
    case 'kiyor_washing': {
      // The toes stop at the stone channel under the spouts.
      // Right hand on the right foot, left hand on the left foot, bent under the spout. Zevachim 19b.
      const right: Hold = { at: v3(-0.112, 0.132, 0.055), forward: v3(0.02, -0.46, 0.88), thumb: v3(1, 0.05, 0), hand: 'rest', pole: v3(-0.9, 0.2, -0.3) };
      return {
        body: { lean: 1.88, hipY: 0.675, hipZ: -0.2, hinge: 1.1 }, headPitch: 1.22, turn: 0.62, shift: [0.0, -0.05], joint: false, carrier: 'body',
        feet: { left: [0.11, 0.015, 0.12], right: [-0.11, 0.045, -0.08] },
        right, left: { ...mirrorHold(right), at: v3(0.112, 0.135, 0.025) },
      };
    }
    case 'trumpet_blowing': {
      const body = { lean: -0.03 };
      const pitch = -0.07;
      const mouth = lipsAt(new Posture(body), pitch);
      const dir = v3(0, 0.085, 1).normalize();
      const hold = (d: number): V3 => mouth.clone().addScaledVector(dir, d);
      return {
        body, headPitch: pitch, feet: STANCE, joint: true, carrier: 'arms',
        right: { at: hold(0.14), forward: v3(0.86, 0.48, 0.1), thumb: dir, hand: 'grip', pole: v3(-0.85, -0.5, 0), grips: true },
        left: { at: hold(0.285), forward: v3(-0.82, 0.5, 0.16), thumb: dir, hand: 'grip', pole: v3(0.85, -0.5, 0), grips: true },
        props: { name: 'Chatzotzrah', build: (kit) => chatzotzrah(kit, mouth, dir) },
      };
    }
    case 'carrying_mizrak': {
      const bowl = v3(0, 1.15 - 0.03 * (variant % 2), 0.285);
      return {
        body: { lean: 0.03 }, headPitch: 0.13 + 0.06 * (variant % 2), feet: STANCE, joint: true, carrier: 'arms', ...cradle(bowl, 0.066, 0.05),
        props: { name: 'Mizrak', build: (kit) => mizrak(kit, bowl, 'gold') },
      };
    }
    case 'levite_harp': {
      const shape = variant % 4 === 3 ? NEVEL : KINOR;
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.1, 0.16, -0.12)).setPosition(0.045, shape === NEVEL ? 0.8 : 0.88, 0.215);
      const at = (x: number, y: number, z: number): V3 => v3(x, y, z).applyMatrix4(m);
      const armY = shape.height * (shape === NEVEL ? 0.46 : 0.43);
      return {
        body: { lean: 0.02 }, headPitch: 0.14, feet: STANCE, joint: false, carrier: 'body',
        right: { at: at(-shape.half * 0.74, shape.height * 0.5, 0.062), forward: v3(0.93, 0.16, -0.12), thumb: v3(-0.1, 0.95, 0.2), hand: 'pluck', pole: v3(-0.8, -0.6, -0.1) },
        left: { at: at(shape.half * 0.91, armY, 0.002), forward: v3(-0.45, 0.18, 0.86), thumb: v3(0.05, 1, 0), hand: 'grip', pole: v3(0.7, -0.6, -0.4), grips: true },
        props: { name: shape === NEVEL ? 'Nevel' : 'Kinor', build: (kit) => harp(kit, shape, m) },
      };
    }
    case 'birchas_kohanim': {
      // In the Mikdash the hands are raised above the head. Tamid 7:2.
      const right: Hold = { at: v3(-0.118, 1.765, 0.185), forward: v3(0.2, 0.95, 0.16), thumb: v3(0.97, -0.2, 0.05), hand: 'blessing', pole: v3(-1, 0.1, 0.35) };
      return { body: { lean: 0.02 }, headPitch: 0.24, feet: STANCE, joint: false, carrier: 'body', right, left: mirrorHold(right) };
    }
    case 'gate_guard': {
      // One hand over the other wrist, in front of the sash.
      const z = garment === 'levi' ? 0.185 : 0.195;
      return {
        body: { lean: 0 }, headPitch: 0.02, feet: { left: [0.115, 0.01, 0.24], right: [-0.115, 0.01, -0.24] }, joint: true, carrier: 'arms',
        right: { at: v3(-0.088, 1.015, z + 0.028), forward: v3(0.95, -0.16, 0.06), thumb: v3(0.14, 0.95, 0.2), hand: 'rest', pole: ELBOW_OUT },
        left: { at: v3(0.092, 1.005, z), forward: v3(-0.96, -0.2, 0.02), thumb: v3(-0.14, 0.95, 0.12), hand: 'relaxed', pole: mirrorV(ELBOW_OUT) },
      };
    }
  }
}

/** Orientation of a hand whose fingers point along `forward`. */
function handBasis(h: Hold, isLeft: boolean): { matrix: THREE.Matrix4; palm: V3; forward: V3 } {
  const z = h.forward.clone().normalize();
  const x = h.thumb.clone().multiplyScalar(isLeft ? -1 : 1);
  if (h.grips) {
    // Keep the shaft axis exact and turn the hand to meet it.
    x.normalize();
    z.addScaledVector(x, -z.dot(x)).normalize();
  } else {
    x.addScaledVector(z, -x.dot(z)).normalize();
  }
  const y = new THREE.Vector3().crossVectors(z, x);
  return { matrix: new THREE.Matrix4().makeBasis(x, y, z), palm: y.clone().negate(), forward: z };
}

/** The path of one arm in body space, and how its hand lies at the end of it. */
function armOf(hold: Hold, isLeft: boolean, posture: Posture, garment: Garb, steps: number): ArmPath & { readonly matrix: THREE.Matrix4 } {
  const shoulderOut = garment === 'kohen_gadol' ? 0.004 : 0;
  const shoulder = posture.apply(v3((isLeft ? 1 : -1) * (SHOULDER.x + shoulderOut), SHOULDER.y, SHOULDER.z));
  const { matrix, palm, forward } = handBasis(hold, isLeft);
  const wristTarget = hold.grips
    ? hold.at.clone().addScaledVector(forward, -GRIP_FORWARD).addScaledVector(palm, -GRIP_OUT)
    : hold.at;
  return { ...reach(shoulder, wristTarget, hold.pole, steps), matrix };
}

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------

/** One hair colour. The core is solid inside, the other two are blended over it. */
interface HairSet {
  readonly core: THREE.Material;
  readonly wisps: THREE.Material;
  readonly flyaways: THREE.Material;
}

interface Wardrobe {
  readonly skin: Readonly<Record<ScanName, readonly THREE.Material[]>>;
  readonly tone: Readonly<Record<ScanName, Float64Array>>;
  readonly eye: Readonly<Record<ScanName, THREE.Material>>;
  readonly hair: Readonly<Record<ScanName, HairSet>>;
  readonly linen: THREE.Material;
  /** Bleached linen of the Bigdei Lavan. */
  readonly lavan: THREE.Material;
  readonly leviLinen: THREE.Material;
  readonly avnet: THREE.Material;
  readonly leviSash: THREE.Material;
  readonly techeiles: THREE.Material;
  readonly ephod: THREE.Material;
  readonly choshen: THREE.Material;
  readonly gem: THREE.Material;
  readonly tzitz: THREE.Material;
  readonly wool: THREE.Material;
  readonly props: Readonly<Record<PropMaterial, THREE.Material>>;
}

function createWardrobe(materials: MaterialLibrary, maps: PhotorealisticSkinMaps): Wardrobe {
  for (const t of [maps.tashbetzLinen, maps.avnetEmbroidery]) {
    if (t.wrapS !== THREE.RepeatWrapping || t.wrapT !== THREE.RepeatWrapping) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.needsUpdate = true;
    }
  }
  const physical = (p: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial =>
    new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0, ...p });

  const faces: Readonly<Record<ScanName, THREE.Texture>> = { gadol: maps.kohenGadolFace, kohen: maps.kohenFace, young: maps.kohenYoungFace };
  const skinTones: Readonly<Record<ScanName, readonly number[]>> = {
    gadol: [0xfff4ea], kohen: [0xfff3e8, 0xf0d9c6, 0xfffaf4], young: [0xffeee0, 0xe9cdb6, 0xfff8f0],
  };
  // The scans were lit by warm lamps. Under the warm film light their skin would turn brick red.
  const neutral = new THREE.Color().setRGB(0.95, 1.1, 1.32);
  const skin = {} as Record<ScanName, THREE.Material[]>;
  const eye = {} as Record<ScanName, THREE.Material>;
  for (const name of Object.keys(faces) as ScanName[]) {
    const map = faces[name];
    const normalMap = maps.normalFromAlbedo(map, 1.4);
    skin[name] = skinTones[name].map((color, i) => physical({
      name: `skin-${name}-${i}`, map, normalMap, normalScale: new THREE.Vector2(0.6, 0.6), color: new THREE.Color(color).multiply(neutral),
      roughness: 0.54, sheen: 0.14, sheenRoughness: 0.65, sheenColor: new THREE.Color(0xffe4cc),
    }));
    const gloss = physical({
      name: `eye-${name}`, map, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.03, ior: 1.376, specularIntensity: 0,
    });
    // Lids and brow block most of the sky, so only lamps and the sun leave a bright glint.
    gloss.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', /* glsl */ `#include <aomap_fragment>
        reflectedLight.indirectSpecular *= 0.3;
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= 0.22;
        #endif`);
    };
    gloss.customProgramCacheKey = () => 'kohanim-eye';
    eye[name] = gloss;
  }

  // All colours use one strand layout, so they share the coverage and the relief.
  const fibres = layFibres(14);
  const dense = createFibreAlpha(fibres, 3);
  const thin = createFibreAlpha(fibres.filter((f) => f.stray), 4);
  const strandNormal = createFibreNormal(fibres);
  const hairSet = (name: string, ground: string, palette: readonly (readonly [string, number])[], sheen: number, color = 0xffffff): HairSet => {
    const map = createFibreColor(fibres, ground, palette);
    const hair = (part: string, p: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial => physical({
      name: `hair-${name}-${part}`, map, normalMap: strandNormal, normalScale: new THREE.Vector2(0.55, 0.55), side: THREE.DoubleSide,
      roughness: 0.65, specularIntensity: 0.22, sheen: 0.04, sheenRoughness: 0.4, sheenColor: new THREE.Color(sheen), color, ...p,
    });
    // One pass: the cards are already in order from the inside outwards.
    const soft = { transparent: true, depthWrite: false, forceSinglePass: true } as const;
    return {
      core: hair('core', { alphaMap: dense, alphaTest: 0.25, alphaToCoverage: true }),
      wisps: hair('wisps', { alphaMap: dense, ...soft }),
      flyaways: hair('flyaways', { alphaMap: thin, ...soft }),
    };
  };

  const linenNormal = maps.normalFromAlbedo(maps.tashbetzLinen, 1.3);
  const linen = (name: string, color: number): THREE.Material => physical({
    name, color, map: maps.tashbetzLinen, normalMap: linenNormal, side: THREE.DoubleSide,
    roughness: 0.84, sheen: 0.65, sheenRoughness: 0.72, sheenColor: new THREE.Color(0xffffff),
  });
  // Linen of Pelusium and India, washed to a pure white (Yoma 3:7). The photograph is cream, so a slightly cool tint clears it.
  const lavan = (): THREE.Material => {
    const m = linen('bigdei-lavan', 0xffffff) as THREE.MeshPhysicalMaterial;
    m.color.setRGB(1.08, 1.09, 1.12);
    m.sheen = 0.9;
    m.roughness = 0.78;
    return m;
  };
  // The library's weave gives the wool its thread relief. The colour is pure Techeiles.
  const weave = materials.meilTecheiles;
  // The library weave, toned so that gold does not outweigh the blue, purple and scarlet at a distance.
  const ephod = materials.ephodFabric.clone();
  ephod.name = 'ephod';
  ephod.color.setRGB(0.66, 0.62, 0.86);
  return {
    skin,
    tone: { gadol: measureSkin(faces.gadol), kohen: measureSkin(faces.kohen), young: measureSkin(faces.young) },
    eye,
    // Tones measured on the photographed beards.
    hair: {
      gadol: hairSet('gadol', '#1d1815', [
        ['#26201c', 20], ['#3a312b', 25], ['#4f453c', 20], ['#8b857b', 14], ['#9c968b', 12], ['#aca8a0', 9],
      ], 0xb8a894, 0xf8eee4),
      kohen: hairSet('kohen', '#150f0c', [['#221914', 34], ['#30231b', 34], ['#3d2c22', 24], ['#543d2d', 8]], 0x8a6a50),
      young: hairSet('young', '#130e0b', [['#1f1712', 38], ['#2b1f18', 34], ['#3a2a20', 22], ['#4c3728', 6]], 0x846650),
    },
    linen: linen('kesones', 0xfffcf4),
    lavan: lavan(),
    leviLinen: linen('levi-robe', 0xf7ead0),
    avnet: physical({
      name: 'avnet', color: 0xe6e2ea, map: maps.avnetEmbroidery, normalMap: maps.normalFromAlbedo(maps.avnetEmbroidery, 1.8), side: THREE.DoubleSide,
      roughness: 0.78, sheen: 0.55, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x9a7a88),
    }),
    leviSash: physical({
      name: 'levi-sash', color: 0x2f5f95, map: maps.tashbetzLinen, normalMap: linenNormal, side: THREE.DoubleSide,
      roughness: 0.82, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x9cc0e8),
    }),
    techeiles: physical({
      name: 'meil', color: 0x1a4b8c, normalMap: weave.normalMap, side: THREE.DoubleSide,
      roughness: 0.8, sheen: 0.75, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x3d74c4),
    }),
    ephod,
    choshen: physical({ name: 'choshen', map: maps.choshenBreastplate, normalMap: maps.normalFromAlbedo(maps.choshenBreastplate, 1.6), roughness: 0.5, metalness: 0.25 }),
    gem: physical({
      name: 'choshen-stones', map: maps.choshenBreastplate, emissive: 0xffffff, emissiveMap: maps.choshenBreastplate, emissiveIntensity: 0.16,
      roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02, ior: 1.76, specularIntensity: 1, envMapIntensity: 1.5,
    }),
    tzitz: createTzitzMaterial(),
    wool: physical({ name: 'dyed-wool', roughness: 0.86, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xc8b4c8), side: THREE.DoubleSide }),
    props: {
      gold: materials.pureGold,
      silver: materials.silverVessel,
      wood: materials.lebanonCedar,
      bronze: materials.corinthianBronze,
      matte: physical({ name: 'grains', roughness: 0.9 }),
      ember: physical({ name: 'live-coals', roughness: 0.9, emissive: 0xff4a12, emissiveIntensity: 1.5 }),
    },
  };
}

// ---------------------------------------------------------------------------
// Rig
// ---------------------------------------------------------------------------

interface Look {
  readonly scan: ScanName;
  readonly skin: THREE.Material;
  readonly beard: string;
  /** Breadth, height and depth of the head, so no two men share one face. */
  readonly build: readonly [number, number, number];
}

/** What the workshop needs to know of a man to build him. */
type Role = { readonly garment: Garb; readonly activity: Pose };

/** Names of the two groups with the bells and pomegranates on every Me'il. */
export const MEIL_HEMS = { rambam_72: 'meil_hem_rambam_72', rashi_36: 'meil_hem_rashi_36' } as const;

/** The moving joints of one man. All his detail levels hang on the same joints. */
interface Skeleton {
  readonly root: THREE.Object3D;
  readonly head: THREE.Object3D;
  readonly arms: THREE.Object3D;
  readonly armR: THREE.Object3D;
  readonly armL: THREE.Object3D;
  readonly handR: THREE.Object3D;
  readonly handL: THREE.Object3D;
  readonly footR: THREE.Object3D | null;
  readonly footL: THREE.Object3D | null;
  readonly skin: THREE.Skeleton;
  readonly rest: readonly THREE.Matrix4[];
  /** Cloth movement, shared by every garment of every level. */
  readonly cloth: number[];
}

/** Joints that carry geometry. The numbers are the bone indices of the vertices. */
const JOINTS = ['body', 'skull', 'arms', 'armR', 'armL', 'handR', 'handL', 'footR', 'footL'] as const;
type Joint = (typeof JOINTS)[number];

type Surface = keyof Omit<Wardrobe, 'tone' | 'hair' | 'props'> | keyof HairSet | PropMaterial;

/** One sculpted part before parts of one material are joined. It stands in the space of its joint. */
interface Piece {
  readonly name: string;
  readonly joint: Joint;
  readonly geometry: THREE.BufferGeometry;
  readonly material: Surface;
  /** Torah source entry, when it is not that of the whole figure. */
  readonly source?: string;
  /** One of the two readings of the hem, see MEIL_HEMS. */
  readonly hem?: string;
}

/** Rise per metre of the Kevesh. */
const RAMP_SLOPE = (KEVESH.head[1] - KEVESH.foot[1]) / (KEVESH.foot[2] - KEVESH.head[2]);
const RAMP_PITCH = Math.atan(RAMP_SLOPE);

// ---------------------------------------------------------------------------
// Joining
// ---------------------------------------------------------------------------

/** Which triangles of a joined mesh belong to which source entry. */
interface PartRange { readonly end: number; readonly source: string | undefined }

/**
 * Join parts into one geometry that one draw call can show. Each vertex follows one joint rigidly,
 * so the parts move exactly as they did apart. Parts without cloth movement get empty targets.
 */
function join(pieces: readonly Piece[], restOf: (joint: Joint) => THREE.Matrix4, paint?: (piece: Piece) => Float32Array): THREE.BufferGeometry {
  const count = pieces.reduce((n, { geometry }) => n + geometry.getAttribute('position').count, 0);
  const corners = pieces.reduce((n, { geometry }) => n + geometry.index!.count, 0);
  const targets = Math.max(...pieces.map(({ geometry }) => geometry.morphAttributes.position?.length ?? 0));
  const channels = paint || pieces.some(({ geometry }) => geometry.getAttribute('color').itemSize === 4) ? 4 : 3;
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const color = new Float32Array(count * channels);
  const bone = new Uint8Array(count * 4);
  const weight = new Uint8Array(count * 4);
  const morphs = Array.from({ length: targets }, () => new Float32Array(count * 3));
  const index = count < 65536 ? new Uint16Array(corners) : new Uint32Array(corners);
  const ranges: PartRange[] = [];
  const bounds = new THREE.Box3();
  const box = new THREE.Box3();
  let v = 0;
  let k = 0;
  for (const piece of pieces) {
    const { geometry } = piece;
    const n = geometry.getAttribute('position').count;
    position.set(geometry.getAttribute('position').array as Float32Array, v * 3);
    normal.set(geometry.getAttribute('normal').array as Float32Array, v * 3);
    uv.set(geometry.getAttribute('uv').array as Float32Array, v * 2);
    const painted = paint?.(piece);
    const own = geometry.getAttribute('color');
    if (painted) color.set(painted, v * 4);
    else if (own.itemSize === channels) color.set(own.array as Float32Array, v * channels);
    else for (let i = 0; i < n; i++) color.set([own.getX(i), own.getY(i), own.getZ(i), 1], (v + i) * 4);
    const joint = JOINTS.indexOf(piece.joint);
    for (let i = v; i < v + n; i++) { bone[i * 4] = joint; weight[i * 4] = 255; }
    geometry.morphAttributes.position?.forEach((target, t) => morphs[t]!.set(target.array as Float32Array, v * 3));
    const corner = geometry.index!;
    for (let i = 0; i < corner.count; i++) index[k++] = corner.getX(i) + v;
    v += n;
    const last = ranges[ranges.length - 1];
    if (last && last.source === piece.source) ranges.pop();
    ranges.push({ end: k / 3, source: piece.source });
    geometry.computeBoundingBox();
    bounds.union(box.copy(geometry.boundingBox!).applyMatrix4(restOf(piece.joint)));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  if (!paint) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(color, channels));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  if (targets) {
    g.morphAttributes.position = morphs.map((m) => new THREE.BufferAttribute(m, 3));
    g.morphTargetsRelative = true;
  }
  // Measured once in the pose at rest, with room for every gesture.
  g.boundingBox = bounds.expandByScalar(0.25);
  g.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
  g.userData.ranges = ranges;
  return g;
}

/**
 * One material of one man. A pointer ray finds the source entry of the garment it hits: the mesh takes
 * the tag of the part under the nearest hit, and without one the tag of the group above it counts.
 */
class FigureMesh extends THREE.SkinnedMesh {
  constructor(name: string, geometry: THREE.BufferGeometry, material: THREE.Material, skeleton: Skeleton) {
    super(geometry, material);
    this.name = name;
    this.bind(skeleton.skin, new THREE.Matrix4());
    // three would walk over every vertex to measure a skinned mesh.
    this.boundingBox = geometry.boundingBox!.clone();
    this.boundingSphere = geometry.boundingSphere!.clone();
    if (this.morphTargetInfluences) this.morphTargetInfluences = skeleton.cloth;
    this.matrixAutoUpdate = false;
    this.receiveShadow = true;
  }

  override raycast(raycaster: THREE.Raycaster, hits: THREE.Intersection[]): void {
    const first = hits.length;
    super.raycast(raycaster, hits);
    let nearest: THREE.Intersection | null = null;
    for (let i = first; i < hits.length; i++) if (!nearest || hits[i]!.distance < nearest.distance) nearest = hits[i]!;
    if (!nearest) return;
    const face = nearest.faceIndex ?? 0;
    const source = (this.geometry.userData.ranges as PartRange[]).find(({ end }) => face < end)?.source;
    if (source) tagSource(this, source);
    else delete this.userData.sourceId;
  }
}

// ---------------------------------------------------------------------------
// Figures far away
// ---------------------------------------------------------------------------

/** How a surface answers light once its maps are too small to see. Stored as the opacity of the vertex colour. */
const MATTE = 0;
const CLOTH = 0.5;
const METAL = 1;

/** Colours of a texture, softened to what a distant pixel sees. */
function softColours(map: THREE.Texture, size = 64): (u: number, v: number, out: THREE.Color) => THREE.Color {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  const raw = map.image as { data?: Uint8Array; width: number; height: number };
  if (raw.data) {
    const source = document.createElement('canvas');
    source.width = raw.width;
    source.height = raw.height;
    source.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(raw.data), raw.width, raw.height), 0, 0);
    ctx.drawImage(source, 0, 0, size, size);
  } else ctx.drawImage(map.image as CanvasImageSource, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);
  return (u, v, out) => {
    const x = Math.floor(euclideanModulo(u * map.repeat.x, 1) * size) % size;
    const y = Math.floor(euclideanModulo(1 - v * map.repeat.y, 1) * size) % size;
    const at = (y * size + x) * 4;
    return out.setRGB(data[at]! / 255, data[at + 1]! / 255, data[at + 2]! / 255, map.colorSpace === THREE.SRGBColorSpace ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace);
  };
}

/** One material for a whole man far away: skin, linen, wool and gold differ by vertex colour alone. */
function createDistantMaterial(): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({
    name: 'distant-figure', vertexColors: true, metalness: 1, roughness: 1, side: THREE.DoubleSide,
    sheen: 0.65, sheenRoughness: 0.72, sheenColor: new THREE.Color(0xffffff),
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <metalnessmap_fragment>', /* glsl */ `#include <metalnessmap_fragment>
        float figureMetal = smoothstep(0.75, 1.0, vColor.a);
        metalnessFactor = figureMetal;
        roughnessFactor = mix(0.82, 0.3, figureMetal);`)
      .replace('#include <lights_physical_fragment>', /* glsl */ `#include <lights_physical_fragment>
        material.sheenColor *= 1.0 - abs(vColor.a * 2.0 - 1.0);`);
  };
  material.customProgramCacheKey = () => 'kohanim-distant';
  return material;
}

/**
 * A single caster for a whole man. It is in the shadow pass alone, see VisibilitySet. It writes
 * nothing to a picture, so it stays out of sight even where no visibility set hides it.
 */
const CASTER = new THREE.MeshBasicMaterial({ name: 'figure-shadow', colorWrite: false, depthWrite: false, side: THREE.DoubleSide });

class FigureWorkshop {
  private readonly cache = new Map<string, THREE.BufferGeometry>();
  private readonly distant = createDistantMaterial();
  private readonly colours = new Map<THREE.Texture, ReturnType<typeof softColours>>();
  constructor(private readonly wardrobe: Wardrobe) {}

  private material(key: Surface, look: Look): THREE.Material {
    if (key === 'skin') return look.skin;
    if (key === 'eye') return this.wardrobe.eye[look.scan];
    if (key === 'core' || key === 'wisps' || key === 'flyaways') return this.wardrobe.hair[look.scan][key];
    if (key === 'gold' || key === 'silver' || key === 'wood' || key === 'bronze' || key === 'matte' || key === 'ember') {
      return this.wardrobe.props[key];
    }
    return this.wardrobe[key];
  }

  private make(key: string, build: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let g = this.cache.get(key);
    if (!g) {
      g = build();
      g.name = key;
      this.cache.set(key, g);
    }
    return g;
  }

  /** Colours of a part as its material would show them from far away, with the kind of surface as opacity. */
  private paint({ geometry, material, name }: Piece, look: Look): Float32Array {
    const m = this.material(material, look) as THREE.MeshPhysicalMaterial;
    const own = geometry.getAttribute('color');
    const uv = geometry.getAttribute('uv');
    const kind = m.metalness > 0.5 || name.startsWith('Tzitz') ? METAL : /^(Kesones|Robe|Sleeve|Migbaas|Mitznefes|Turban)/.test(name) ? CLOTH : MATTE;
    let soft = m.map ? this.colours.get(m.map) : undefined;
    if (m.map && !soft) this.colours.set(m.map, (soft = softColours(m.map)));
    const out = new Float32Array(own.count * 4);
    const c = new THREE.Color();
    const lit = m.vertexColors;
    for (let i = 0; i < own.count; i++) {
      if (soft) soft(uv.getX(i), uv.getY(i), c); else c.setRGB(1, 1, 1);
      c.multiply(m.color);
      out[i * 4] = c.r * (lit ? own.getX(i) : 1);
      out[i * 4 + 1] = c.g * (lit ? own.getY(i) : 1);
      out[i * 4 + 2] = c.b * (lit ? own.getZ(i) : 1);
      out[i * 4 + 3] = kind;
    }
    return out;
  }

  /** The joints of a man at rest, with his own breadth of head. */
  skeleton(station: Role, variant: number, look: Look): Skeleton {
    const spec = poseFor(station.activity, station.garment, variant);
    const posture = new Posture(spec.body);
    const walking = station.activity === 'ascending_ramp';
    const joint = (parent: THREE.Object3D | null, name: string): THREE.Bone => {
      const b = new THREE.Bone();
      b.name = `joint: ${name}`;
      parent?.add(b);
      return b;
    };
    const root = joint(null, 'root');
    const body = joint(root, 'body');
    body.rotation.y = spec.turn ?? 0;
    body.position.set(spec.shift?.[0] ?? 0, 0, spec.shift?.[1] ?? 0);
    const head = joint(body, 'head');
    head.position.copy(posture.apply(v3(0, NECK_PIVOT_Y, 0)));
    head.rotation.order = 'YXZ';
    head.rotation.x = spec.headPitch;
    const skull = joint(head, 'skull');
    skull.position.set(0, EYE_ABOVE_PIVOT, 0.012);
    skull.scale.set(...look.build);

    // Geometry of the arms stays in body space. Each arm turns about its shoulder.
    const arms = joint(body, 'both arms');
    const chest = posture.apply(v3(0, 1.36, 0));
    arms.position.copy(chest);
    const inArms = joint(arms, 'arms');
    inArms.position.copy(chest).negate();
    const buildArm = (hold: Hold, isLeft: boolean): { group: THREE.Bone; inner: THREE.Bone; hand: THREE.Bone } => {
      const side = isLeft ? 'L' : 'R';
      const { shoulder, wrist, matrix } = armOf(hold, isLeft, posture, station.garment, HERO.sleeveRows);
      const group = joint(inArms, `shoulder ${side}`);
      group.position.copy(shoulder);
      const inner = joint(group, `arm ${side}`);
      inner.position.copy(shoulder).negate();
      const anchor = joint(inner, `wrist ${side}`);
      anchor.position.copy(wrist);
      anchor.quaternion.setFromRotationMatrix(matrix);
      return { group, inner, hand: joint(anchor, `hand ${side}`) };
    };
    const right = buildArm(spec.right, false);
    const left = buildArm(spec.left, true);

    const foot = (mirror: boolean): THREE.Bone => {
      const g = joint(body, mirror ? 'foot R' : 'foot L');
      const [x, z] = mirror ? spec.feet.right : spec.feet.left;
      g.position.set(x, z * RAMP_SLOPE, z);
      g.rotation.x = -RAMP_PITCH;
      return g;
    };
    const footR = walking ? foot(true) : null;
    const footL = walking ? foot(false) : null;

    const bones: Readonly<Record<Joint, THREE.Bone>> = {
      body, skull, arms: inArms, armR: right.inner, armL: left.inner, handR: right.hand, handL: left.hand, footR: footR ?? body, footL: footL ?? body,
    };
    // Parts stand in the space of their joint, so the joints need no inverse of the pose at rest.
    const skin = new THREE.Skeleton(JOINTS.map((name) => bones[name]), JOINTS.map(() => new THREE.Matrix4()));
    root.updateMatrixWorld(true);
    return {
      rest: skin.bones.map((bone) => bone.matrixWorld.clone()),
      root, head, arms, armR: right.group, armL: left.group, handR: right.hand, handL: left.hand, footR, footL, skin,
      cloth: new Array<number>(walking ? 5 : 3).fill(0),
    };
  }

  /** Only joined buffers survive a build. A template never owns bones or cloth weights. */
  private readonly templates = new Map<string, readonly GarmentMesh[]>();

  key(role: Role, variant: number, look: Look, detail: Detail): string {
    return `${poseKey(role, variant, detail)}|${look.scan}|${look.beard}${detail === FAR ? '|' + look.skin.name : ''}`;
  }

  has(key: string): boolean { return this.templates.has(key); }

  job(station: Role, variant: number, look: Look, detail: Detail): SculptJob {
    return { station, variant, scan: look.scan, beard: look.beard, detail, cells: this.wardrobe.tone[look.scan] };
  }

  level(job: SculptJob, look: Look, skeleton: Skeleton, parts?: readonly Piece[] | Sculptor): readonly GarmentMesh[] {
    const { station, variant, detail } = job;
    const key = this.key(station, variant, look, detail);
    const existing = this.templates.get(key);
    if (existing) return existing;
    const pieces = parts instanceof Sculptor ? parts.pieces(job) : parts ?? new Sculptor().pieces(job);
    const restOf = (joint: Joint): THREE.Matrix4 => skeleton.rest[JOINTS.indexOf(joint)]!;
    const result: GarmentMesh[] = [];
    if (detail === FAR) {
      const geometry = this.make(key, () => join(pieces, restOf, (piece) => this.paint(piece, look)));
      result.push({ name: 'Figure', geometry, material: 'distant' });
      // The finer tiers cast the original simplified silhouette. Share FAR's
      // vertices, joint weights and morphs, filtering only the index buffer.
      const shadow = this.make('shadow|' + key, () => {
        const proxy = new THREE.BufferGeometry();
        for (const attr of ['position', 'skinIndex', 'skinWeight']) proxy.setAttribute(attr, geometry.getAttribute(attr));
        proxy.morphAttributes = geometry.morphAttributes;
        proxy.morphTargetsRelative = true;
        const indices = geometry.index!.array;
        const solid: number[] = [];
        let start = 0;
        for (const piece of pieces) {
          const end = start + piece.geometry.index!.count;
          if (!CASTS_NOTHING.test(piece.name)) for (let i = start; i < end; i++) solid.push(indices[i]!);
          start = end;
        }
        proxy.setIndex(solid);
        proxy.boundingBox = geometry.boundingBox;
        proxy.boundingSphere = geometry.boundingSphere;
        return proxy;
      });
      result.push({ name: 'Shadow', geometry: shadow, material: 'shadow' });
    } else {
      const sets = new Map<string, Piece[]>();
      for (const piece of pieces) {
        const set = `${piece.hem ?? ''}|${piece.material}`;
        const list = sets.get(set);
        if (list) list.push(piece); else sets.set(set, [piece]);
      }
      for (const [set, list] of sets) {
        const { material, hem, name } = list[0]!;
        // A different beard or skin tone need not duplicate the same joined robe.
        const names = list.map(({ joint, geometry }) => joint + ':' + geometry.name).join('+');
        const geometry = this.make(`${poseKey(station, variant, detail)}|${set}|${names}`, () => join(list, restOf));
        result.push({ name: list.length > 1 ? `${name} and more` : name, geometry, material, hem });
      }
    }
    this.templates.set(key, result);
    return result;
  }

  /** Give each stable slot its own meshes. Sharing an Object3D between levels would break LOD.update. */
  fill(slot: THREE.Object3D, parts: readonly GarmentMesh[], shadow: GarmentMesh, look: Look, skeleton: Skeleton): void {
    // The sequence controller holds these groups by reference, even before the first close view.
    for (const child of slot.children.slice()) {
      if (child instanceof FigureMesh) slot.remove(child);
      else child.clear();
    }
    let strands: THREE.Sphere | undefined;
    const add = ({ material, name, geometry, hem }: GarmentMesh): void => {
      const m = material === 'distant' ? this.distant : material === 'shadow' ? CASTER : this.material(material, look);
      const mesh = new FigureMesh(name, geometry, m, skeleton);
      if (m.transparent) mesh.boundingSphere = (strands ??= mesh.boundingSphere!);
      if (material === 'distant' || material === 'shadow') mesh.castShadow = true;
      if (material === 'shadow') {
        mesh.receiveShadow = false;
        markShadowOnly(mesh);
      }
      (hem ? slot.getObjectByName(hem)! : slot).add(mesh);
    };
    if (parts[0]!.material === 'distant') add(parts[0]!);
    else {
      for (const part of parts) add(part);
      add(shadow);
    }
  }
}

interface GarmentMesh {
  name: string;
  geometry: THREE.BufferGeometry;
  material: Surface | 'distant' | 'shadow';
  hem?: string;
}

interface SculptJob {
  station: Role;
  variant: number;
  scan: ScanName;
  beard: string;
  detail: Detail;
  cells: Float64Array;
}

function poseKey({ garment, activity }: Role, variant: number, detail: Detail): string {
  const harpKind = activity === 'levite_harp' && variant % 4 === 3 ? 'nevel' : '';
  const arms = activity === 'altar_fire' ? variant % 3 === 1 ? 'rake' : 'logs'
    : activity === 'ascending_ramp' || activity === 'carrying_mizrak' ? `${variant % 2}` : harpKind;
  return `${garment}|${activity}|${arms}|${variant % 2}|${detail.tier}`;
}

/** Temporary parts live for one job or one synchronous batch. No DOM objects are needed. */
class Sculptor {
  private readonly cache = new Map<string, THREE.BufferGeometry>();

  private make(key: string, build: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let part = this.cache.get(key);
    if (!part) {
      part = build();
      part.name = key;
      this.cache.set(key, part);
    }
    return part;
  }

  pieces(job: SculptJob): readonly Piece[] {
    const { station, variant, detail } = job;
    const { garment, activity } = station;
    const tone = skinTint(job.cells);
    const lavan = garment === 'kohen_gadol_lavan';
    const gadol = garment === 'kohen_gadol';
    const levi = garment === 'levi';
    const spec = poseFor(activity, garment, variant);
    const walking = activity === 'ascending_ramp';
    const slope = walking ? RAMP_SLOPE : 0;
    const seed = variant % 2;
    const id = poseKey(station, variant, detail);
    const posture = new Posture(spec.body);
    const pieces: Piece[] = [];
    const add = (joint: Joint, name: string, geometry: THREE.BufferGeometry, material: Surface, extra?: { source?: string; hem?: string }): void => {
      if (geometry.index!.count) pieces.push({ joint, name, geometry, material, source: GARMENT_SOURCES[name], ...extra });
    };
    const { tier } = detail;

    // Robe.
    const linen = levi ? 'leviLinen' : lavan ? 'lavan' : 'linen';
    const blue = mul(linear(0x2b5c96), 1.1);
    const border = (y: number): RGB => (levi && ((y < 0.135 && y > 0.1) || (y < 0.088 && y > 0.074) || y > 1.4625) ? blue : WHITE);
    const targets = walking ? 5 : 3;
    add('body', levi ? 'Robe' : 'Kesones', this.make(`robe|${id}`, () => {
      const sculpt = new Sculpt(targets);
      const base = { posture, detail, seed, walking, slope };
      if (gadol) {
        // The Me'il hides the linen from chest to shin. That part is left out, so it can never show between the pleats.
        drapeSheet(sculpt, { ...base, from: 1.478, to: 1.36, rows: Math.ceil(detail.robeRows * 0.12), turnHem: false });
        drapeSheet(sculpt, {
          ...base, from: MEIL_HEM + 0.1, to: 0.05, rows: Math.ceil(detail.robeRows * 0.4),
          out: (y) => -0.024 * smoothstep(y, MEIL_HEM - 0.01, MEIL_HEM + 0.05),
        });
      } else {
        drapeSheet(sculpt, { ...base, from: 1.478, to: 0.05, tint: border, edges: levi ? [0.135, 0.1, 0.088, 0.074, 1.4625] : [] });
      }
      return sculpt.build();
    }), linen);

    // Sash.
    const sashKind = levi ? 'levi' : 'avnet';
    add('body', levi ? 'Sash' : 'Avnet', this.make(`sash|${id}`, () => {
      const sculpt = new Sculpt(targets);
      const bent = activity === 'kiyor_washing';
      wrapAvnet(sculpt, {
        posture, detail, seed, walking, slope, under: gadol, ends: bent ? [0.82, 0.86] : levi ? [0.74, 0.8] : [0.3, 0.36],
      });
      return sculpt.build();
    }), sashKind === 'levi' ? 'leviSash' : lavan ? 'lavan' : 'avnet');

    if (gadol) {
      const part = (name: keyof Regalia): THREE.BufferGeometry => this.make(`regalia-${name}|${id}`, () => {
        // All parts come from one build, so fill the cache for the others too.
        const all = buildRegalia(detail, seed);
        for (const key of Object.keys(all) as (keyof Regalia)[]) {
          const g = all[key].bend(posture).build();
          g.name = `regalia-${key}|${id}`;
          if (key !== name) this.cache.set(g.name, g);
          else this.cache.set(`pending|${g.name}`, g);
        }
        const own = this.cache.get(`pending|regalia-${name}|${id}`)!;
        this.cache.delete(`pending|regalia-${name}|${id}`);
        return own;
      });
      add('body', 'Meil', part('techeiles'), 'techeiles');
      add('body', 'Ephod', part('ephod'), 'ephod');
      add('body', 'Choshen', part('choshen'), 'choshen');
      add('body', 'Choshen stones', part('gems'), 'gem');
      add('body', 'Choshen settings', part('settings'), 'gold');
      add('body', 'Shoham stones', part('shoham'), 'gem');
      add('body', 'Ephod rings and chains', part('gold'), 'gold');
      add('body', 'Meil binding', part('binding'), 'gold');
      add('body', 'Techeiles cords', part('wool'), 'wool');
      for (const [hem, bells, rimonim] of [[MEIL_HEMS.rambam_72, 'bells72', 'rimonim72'], [MEIL_HEMS.rashi_36, 'bells36', 'rimonim36']] as const) {
        add('body', 'Paamonim', part(bells), 'gold', { hem });
        add('body', 'Rimonim', part(rimonim), 'wool', { hem });
      }
    }

    // Head.
    const pivot = posture.apply(v3(0, NECK_PIVOT_Y, 0));
    const scan = SCANS[job.scan];
    const limb = tone(...skinUV(0.5, 0.5));
    add('skull', 'Face', this.make(`face|${job.scan}|${tier}`, () => createSculptedHeadGeometry(scan, detail, tone)), 'skin');
    // The gloss of an eye needs its own material. Across a court the same photograph on the skin is enough.
    if (tier < 3) add('skull', 'Eyes', this.make(`eyes|${job.scan}|${tier}`, () => createEyeGeometry(scan, detail)), tier < 2 ? 'eye' : 'skin');
    const hair = (part: keyof BeardLayers): THREE.BufferGeometry => {
      const key = `beard|${job.beard}|${job.scan}|${tier}`;
      if (!this.cache.has(`${key}|${part}`)) {
        const layers = createBeardLayers(BEARDS[job.beard]!, scan.swell, detail);
        for (const name of Object.keys(layers) as (keyof BeardLayers)[]) this.make(`${key}|${name}`, () => layers[name]);
      }
      return this.cache.get(`${key}|${part}`)!;
    };
    // The strands blend over each other from the inside outwards, so their meshes come in this order.
    // Across a court all layers take the solid core material, which needs no blending.
    for (const part of tier < 3 ? (['core', 'wisps', 'flyaways'] as const) : (['core'] as const)) {
      add('skull', `Beard ${part}`, hair(part), tier < 2 ? part : 'core');
    }
    const style = gadol || lavan ? MITZNEFES : levi ? LEVI_TURBAN : MIGBAAS;
    add('skull', gadol || lavan ? 'Mitznefes' : levi ? 'Turban' : 'Migbaas', this.make(`turban|${garment}|${tier}`, () => {
      const sculpt = new Sculpt();
      wrapTurban(sculpt, style, detail, levi ? blue : undefined);
      return sculpt.build();
    }), linen);
    if (gadol) {
      const tzitz = buildTzitz(detail);
      add('skull', 'Tzitz', this.make(`tzitz|${tier}`, () => tzitz.plate), 'tzitz');
      add('skull', 'Tzitz rim', this.make(`tzitz-rim|${tier}`, () => tzitz.trim), 'gold');
      add('skull', 'Tzitz ribbons', this.make(`tzitz-ties|${tier}`, () => tzitz.ties), 'wool');
    }

    // Neck, and feet when they stand still.
    add('body', 'Neck and feet', this.make(`skin|${job.scan}|${id}`, () => {
      const sculpt = new Sculpt();
      sculpt.domeRows = by(detail, 2, 2, 1, 1);
      const turnHead = new THREE.Matrix4().makeRotationX(spec.headPitch);
      const up = (y: number, z: number): V3 => v3(0, y, z).applyMatrix4(turnHead).add(pivot);
      const path = spline([posture.apply(v3(0, 1.39, -0.016)), posture.apply(v3(0, 1.46, -0.01)), up(-0.012, -0.006), up(0.035, 0.0)], by(detail, 8, 5, 3, 2));
      sculpt.tube(path, (t, a) => {
        // Two cords run from behind the ears to the collar bones.
        const cord = 0.0035 * Math.exp(-(((Math.abs(Math.cos(a)) - lerp(0.35, 0.85, t)) / 0.22) ** 2)) * Math.max(0, Math.sin(a));
        return lerp(0.0605, 0.0535, t) * (1 + 0.05 * Math.sin(a)) + cord;
      }, by(detail, 20, 12, 7, 5), {
        // The same clean skin as the hands. The tint gives it the tone of the nape above.
        uv: (t, a) => skinUV((a / Math.PI) * 3, t * 1.5),
        color: (t, a) => {
          const k = lerp(0.82, 0.92, smoothstep(t, 0, 0.5)) - 0.1 * smoothstep(t, 0.65, 1);
          const tint = tone(...skinUV((a / Math.PI) * 3, t * 1.5));
          return [k * tint[0], k * 0.99 * tint[1], k * 0.98 * tint[2]];
        },
      });
      sculpt.tint = limb;
      if (!walking) {
        const shinBack = -0.42 * (spec.body.hipZ ?? 0);
        for (const [foot, mirror] of [[spec.feet.left, false], [spec.feet.right, true]] as const) {
          sculptFoot(sculpt, detail, mirror, new THREE.Matrix4().makeRotationY(foot[2]).setPosition(foot[0], 0, foot[1]), shinBack);
        }
      }
      return sculpt.build();
    }), 'skin');
    if (walking) {
      for (const mirror of [true, false]) {
        add(mirror ? 'footR' : 'footL', 'Foot', this.make(`foot|${job.scan}|${mirror}|${tier}`, () => {
          const sculpt = new Sculpt();
          sculpt.domeRows = by(detail, 2, 2, 1, 1);
          sculpt.tint = limb;
          sculptFoot(sculpt, detail, mirror, new THREE.Matrix4());
          return sculpt.build();
        }), 'skin');
      }
    }

    // Arms.
    for (const isLeft of [false, true]) {
      const hold = isLeft ? spec.left : spec.right;
      const arm = armOf(hold, isLeft, posture, garment, detail.sleeveRows);
      const side = isLeft ? 'L' : 'R';
      add(isLeft ? 'armL' : 'armR', `Sleeve ${side}`, this.make(`sleeve|${side}|${id}`, () => {
        const sculpt = new Sculpt();
        drapeSleeve(sculpt, arm, { detail, seed: isLeft ? 1.3 : 4.1, cuff: levi ? blue : undefined, wide: levi ? 1.2 : 1 });
        return sculpt.build();
      }), linen);
      if (gadol) {
        // Bound armhole of the Me'il, around the top of the sleeve.
        add(isLeft ? 'armL' : 'armR', `Meil armhole ${side}`, this.make(`armhole|${side}|${id}`, () => {
          const sculpt = new Sculpt();
          // It ends at the same height on the arm in every detail level.
          const full = armOf(hold, isLeft, posture, garment, 44).points;
          const rows = by(detail, 6, 4, 2, 1);
          const points = Array.from({ length: rows + 1 }, (_, i) => full[Math.round((i / rows) * 9)]!);
          sculpt.tube(points, (t, a) => 0.069 + 0.0055 * smoothstep(t, 0, 0.5) + 0.001 * Math.sin(a * 6 + t * 5) + 0.002 * bell(t, 1, 0.1), detail.sleeveCols, {
            uv: (t, a) => [(a / TAU) * 2, t], color: (t) => grey(0.75 + 0.25 * t),
          });
          return sculpt.build();
        }), 'techeiles');
      }
      add(isLeft ? 'handL' : 'handR', `Hand ${side}`, this.make(`hand|${job.scan}|${side}|${id}`, () => {
        const toHand = new THREE.Matrix4().compose(arm.wrist, new THREE.Quaternion().setFromRotationMatrix(arm.matrix), v3(1, 1, 1)).invert();
        const bare = arm.points.slice(-Math.max(by(detail, 3, 3, 2, 2), Math.round(detail.sleeveRows * 0.16))).map((q) => q.clone().applyMatrix4(toHand));
        return createHandGeometry(hold.hand, isLeft, detail, bare, limb);
      }), 'skin');
    }

    const carry = (name: string, carrier: PoseSpec['carrier'], build: (kit: PropKit) => void): void => {
      const joint = ({ arms: 'arms', right: 'armR', left: 'armL', body: 'body' } as const)[carrier];
      let kit: PropKit | null = null;
      const parts = (): Props => {
        if (!kit) { kit = new PropKit(detail); build(kit); }
        return kit.parts;
      };
      const listKey = `prop|${name}|${id}`;
      const names = Object.keys(parts()) as PropMaterial[];
      for (const m of names) {
        add(joint, `${name} (${m})`, this.make(`${listKey}|${m}`, () => parts()[m]!.build()), m, { source: ACTIVITY_SOURCES[activity] });
      }
    };
    if (spec.props) carry(spec.props.name, spec.carrier, spec.props.build);
    if (spec.second) carry(spec.second.name, spec.second.carrier, spec.second.build);

    return pieces;
  }
}

// Only typed arrays cross the worker boundary. The main thread owns the
// materials, rest transforms, skeleton and the cache of final joined meshes.
function packPiece({ geometry, ...part }: Piece) {
  const attributes = Object.entries(geometry.attributes).map(([name, a]) => ({ name, array: a.array, size: a.itemSize }));
  const morphs = geometry.morphAttributes.position?.map((a) => a.array) ?? [];
  return { ...part, key: geometry.name, attributes, morphs, index: geometry.index!.array };
}
type PackedPiece = ReturnType<typeof packPiece>;

function unpackPiece({ key, attributes, morphs, index, ...part }: PackedPiece): Piece {
  const geometry = new THREE.BufferGeometry();
  geometry.name = key;
  for (const a of attributes) geometry.setAttribute(a.name, new THREE.BufferAttribute(a.array, a.size));
  if (morphs.length) {
    geometry.morphAttributes.position = morphs.map((array) => new THREE.BufferAttribute(array, 3));
    geometry.morphTargetsRelative = true;
  }
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  return { ...part, geometry };
}

// Vite also bundles this module as the dedicated sculpting worker.
if (typeof document === 'undefined' && typeof self !== 'undefined') {
  self.onmessage = ({ data }: MessageEvent<SculptJob>) => {
    const parts = new Sculptor().pieces(data).map(packPiece);
    const buffers = new Set<Transferable>();
    for (const part of parts) {
      for (const a of part.attributes) buffers.add(a.array.buffer);
      for (const a of part.morphs) buffers.add(a.buffer);
      buffers.add(part.index.buffer);
    }
    self.postMessage(parts, { transfer: [...buffers] });
  };
}

// ---------------------------------------------------------------------------
// Motion
// ---------------------------------------------------------------------------

interface Figure {
  readonly activity: Pose;
  readonly skeleton: Skeleton;
  readonly phase: number;
  readonly headPitch: number;
  readonly joint: boolean;
}

/** Sum of two slow waves. It never repeats obviously and stays inside −1..1. */
const drift = (t: number, rate: number, phase: number): number =>
  0.62 * Math.sin(t * rate + phase) + 0.38 * Math.sin(t * rate * 0.53 + phase * 2.3 + 1);
/** 0 → 1 → 0 with rests, once per period. */
const gesture = (t: number, period: number, phase: number, share = 0.5): number => {
  const f = euclideanModulo(t / period + phase, 1) / share;
  return f >= 1 ? 0 : Math.sin(f * Math.PI) ** 2;
};

const STEP_PERIOD = 2.1;

/** Set one figure for one moment. A pure function of `t`. */
function animate(f: Figure, t: number): void {
  const p = f.phase;
  const breath = Math.sin(t * 1.35 + p);
  let swayX = drift(t, 0.8, p);
  let swayZ = drift(t, 0.66, p + 2);
  let strideL = 0;
  let strideR = 0;
  let yaw = 0.05 * drift(t, 0.31, p);
  let pitch = f.headPitch + 0.018 * drift(t, 0.43, p + 1);
  let roll = 0.012 * drift(t, 0.27, p + 4);
  let bodyY = 0;
  let bodyRoll = 0.0035 * drift(t, 0.36, p);
  let bodyPitch = 0.003 * drift(t, 0.29, p + 3);
  // Breathing lifts the arms a little.
  let armsPitch = -0.006 * breath;
  let armsYaw = 0;
  let armR = 0;
  let armL = 0;
  let armRYaw = 0;
  let handRPitch = 0;
  let handRYaw = 0;
  let handLPitch = 0;
  let footAngle = 0;

  switch (f.activity) {
    case 'incense_offering':
      // The pan rises and settles with the rising smoke. Now and then he looks up.
      armsPitch += -0.028 * (0.5 + 0.5 * Math.sin(t * 0.42 + p));
      pitch -= 0.14 * gesture(t, 17, 0.15, 0.4);
      yaw *= 0.4;
      break;
    case 'menorah_tending':
      armR = -0.02 - 0.03 * gesture(t, 6.5, 0, 0.6);
      handRYaw = 0.05 * Math.sin(t * 1.1 + p);
      armL = -0.022 * gesture(t, 9, 0.4, 0.5);
      yaw = -0.12 + 0.2 * gesture(t, 13, 0.5, 0.4) + yaw * 0.4;
      break;
    case 'shulchan_service':
      armsPitch += -0.035 * gesture(t, 8, 0.1, 0.6);
      yaw += 0.1 * drift(t, 0.22, p);
      break;
    case 'altar_fire':
      armsPitch += 0.03 * gesture(t, 5.4, p, 0.7);
      armsYaw = 0.05 * drift(t, 0.5, p);
      swayX *= 1.5;
      swayZ *= 1.5;
      break;
    case 'ascending_ramp': {
      const a = (t / STEP_PERIOD) * TAU + p;
      footAngle = a;
      strideL = Math.sin(a);
      strideR = -strideL;
      bodyY = 0.011 * Math.cos(a * 2);
      bodyRoll = 0.014 * Math.cos(a);
      if (f.joint) armsPitch += 0.008 * Math.sin(a * 2);
      else {
        armR = -0.17 * strideL;
        armL = 0.17 * strideL;
      }
      swayX = 0.9 * Math.sin(a - 0.7);
      swayZ = 0.6 * Math.sin(a * 2 - 0.5);
      yaw *= 0.6;
      break;
    }
    case 'kiyor_washing': {
      // Both hands rub the feet under the stream.
      const rub = Math.sin(t * 2.3 + p) * (0.55 + 0.45 * Math.sin(t * 0.5 + p));
      armR = 0.02 * rub;
      armL = -0.02 * rub;
      handRPitch = 0.05 * rub;
      handLPitch = -0.05 * rub;
      bodyRoll = 0;
      bodyPitch = 0;
      swayX *= 0.4;
      swayZ *= 0.4;
      break;
    }
    case 'trumpet_blowing': {
      // The head and the trumpet move as one, so the mouthpiece stays on the lips.
      const lift = 0.012 * drift(t, 0.5, p);
      bodyPitch += lift;
      pitch = f.headPitch;
      yaw = 0;
      roll = 0;
      armsPitch = 0;
      break;
    }
    case 'gate_guard':
      yaw = 0.24 * drift(t, 0.2, p);
      break;
    case 'carrying_mizrak':
      armsPitch += -0.012 * drift(t, 0.6, p);
      yaw += 0.07 * drift(t, 0.25, p);
      break;
    case 'levite_harp': {
      // Slow arpeggio: the hand crosses the strings and returns.
      const beat = t * 2.1 + p;
      const sweep = Math.sin(beat);
      armRYaw = 0.045 * sweep;
      handRYaw = 0.17 * sweep;
      handRPitch = 0.1 * Math.sin(beat * 2 + 0.6);
      pitch += 0.025 * Math.sin(beat * 0.5);
      roll += 0.02 * Math.sin(beat * 0.5 + 0.5);
      bodyRoll += 0.008 * Math.sin(beat * 0.5);
      break;
    }
    case 'viduy':
      // The hands keep their weight on the head of the animal.
      armsPitch = 0;
      bodyPitch = 0;
      bodyRoll = 0;
      yaw *= 0.3;
      pitch += 0.05 * gesture(t, 11, 0.2, 0.5);
      break;
    case 'prayer':
      armR = 0.02 * drift(t, 0.45, p);
      armL = armR;
      yaw *= 0.4;
      pitch -= 0.05 * gesture(t, 14, 0.3, 0.5);
      break;
    case 'ketores_lifnim':
      armsPitch += -0.014 * (0.5 + 0.5 * Math.sin(t * 0.4 + p));
      yaw *= 0.3;
      break;
    case 'sprinkling': {
      // One upward stroke and seven downward. Yoma 5:3.
      const stroke = gesture(t, 2.6, p, 0.55);
      armR = -0.1 * stroke;
      handRPitch = -0.28 * stroke;
      yaw *= 0.3;
      break;
    }
    case 'birchas_kohanim':
      armR = 0.012 * drift(t, 0.5, p);
      armL = armR;
      yaw *= 0.4;
      break;
  }

  const r = f.skeleton;
  r.root.rotation.set(bodyPitch, 0, bodyRoll);
  r.root.position.y = bodyY;
  r.head.rotation.set(pitch, yaw, roll);
  r.arms.rotation.set(armsPitch, armsYaw, 0);
  r.armR.rotation.set(armR, armRYaw, 0);
  r.armL.rotation.set(armL, 0, 0);
  r.handR.rotation.set(handRPitch, handRYaw, 0);
  r.handL.rotation.set(handLPitch, 0, 0);
  r.cloth[SWAY_X] = swayX;
  r.cloth[SWAY_Z] = swayZ;
  r.cloth[BREATH] = breath;
  if (r.footL && r.footR) {
    r.cloth[STRIDE_L] = strideL;
    r.cloth[STRIDE_R] = strideR;
    poseFoot(r.footL, footAngle, bodyY);
    poseFoot(r.footR, footAngle + Math.PI, bodyY);
  }
}

/** Walking foot: flat and moving back while it carries weight, lifted while it swings forward. */
function poseFoot(foot: THREE.Object3D, angle: number, bodyY: number): void {
  const z = STRIDE_UNIT * Math.sin(angle) + 0.012;
  const swing = Math.max(0, Math.cos(angle));
  foot.position.z = z;
  foot.position.y = z * RAMP_SLOPE + 0.052 * swing ** 1.5 - bodyY;
  foot.rotation.x = -RAMP_PITCH + 0.34 * swing * Math.max(0, -Math.sin(angle + 0.5)) - 0.12 * swing * Math.max(0, Math.sin(angle));
}

// ---------------------------------------------------------------------------
// Public entry
// ---------------------------------------------------------------------------

/** Short-range fill for the Kohen Gadol, in his own space: metres to his left, up and ahead. */
const MENORAH_GLOW = { color: 0xffe2c4, power: 2.6, reach: 2.8, at: [0.75, 1.95, 1.05] } as const;

const KOHEN_HEIGHT = 1.72;
const KOHEN_GADOL_HEIGHT = 1.78;
/** Crown of the head in model space. */
const MODEL_HEIGHT = NECK_PIVOT_Y + EYE_ABOVE_PIVOT + HEAD_TOP;

/** One workshop for each material library, so that every figure shares its textures and its cached geometry. */
const workshops = new WeakMap<MaterialLibrary, { wardrobe: Wardrobe; workshop: FigureWorkshop }>();
function workshopFor(materials: MaterialLibrary, skinMaps: PhotorealisticSkinMaps): { wardrobe: Wardrobe; workshop: FigureWorkshop } {
  let shared = workshops.get(materials);
  if (!shared) {
    const wardrobe = createWardrobe(materials, skinMaps);
    workshops.set(materials, (shared = { wardrobe, workshop: new FigureWorkshop(wardrobe) }));
  }
  return shared;
}

interface StationFigure {
  figure: THREE.Group;
  motion: Figure;
  lod: THREE.LOD;
  role: Role;
  variant: number;
  look: Look;
  shadow: GarmentMesh;
  finest: number;
}

function assemble(workshop: FigureWorkshop, role: Role, variant: number, look: Look, height: number, phase: number, batch?: Sculptor): StationFigure {
  const figure = new THREE.Group();
  figure.scale.setScalar(height / MODEL_HEIGHT);
  const lod = new THREE.LOD();
  lod.name = 'body';
  const skeleton = workshop.skeleton(role, variant, look);
  const far = workshop.level(workshop.job(role, variant, look, FAR), look, skeleton, batch);
  const shadow = far[1]!;
  // Distinct slots keep THREE.LOD, ray picking and copies for earlier eras valid
  // throughout a flight. At first all four reference the same FAR buffers.
  for (const [detail, distance] of LEVELS) {
    const slot = new THREE.Group();
    if (role.garment === 'kohen_gadol' && detail !== FAR) {
      for (const name of Object.values(MEIL_HEMS)) {
        const hem = new THREE.Group();
        hem.name = name;
        hem.visible = name === MEIL_HEMS.rambam_72;
        slot.add(hem);
      }
    }
    workshop.fill(slot, far, shadow, look, skeleton);
    slot.visible = detail === FAR;
    lod.addLevel(slot, distance);
  }
  figure.add(lod, skeleton.root);
  const spec = poseFor(role.activity, role.garment, variant);
  const motion = { activity: role.activity, skeleton, phase, headPitch: spec.headPitch, joint: spec.joint };
  return { figure, motion, lod, role, variant, look, shadow, finest: FAR.tier };
}

/** Fill coarsest first. Every finer slot remains usable while its own geometry is on the way. */
function hydrate(workshop: FigureWorkshop, station: StationFigure, target: number, parts?: readonly Piece[]): void {
  const { role, variant, look, motion, lod, shadow } = station;
  for (let i = station.finest - 1; i >= target; i--) {
    const detail = LEVELS[i]![0];
    const level = workshop.level(workshop.job(role, variant, look, detail), look, motion.skeleton, parts);
    // In a synchronous jump skip the fallback copies that the next iteration would replace.
    const last = i === target ? 0 : i;
    for (let k = i; k >= last; k--) {
      workshop.fill(lod.levels[k]!.object, level, shadow, look, motion.skeleton);
    }
  }
  station.finest = target;
  updateFigureBounds(station.figure);
}

const gadolLook = (wardrobe: Wardrobe): Look => ({ scan: 'gadol', skin: wardrobe.skin.gadol[0]!, beard: 'gadol', build: [1, 1, 1] });

/** Measure the box that the culling and the pointer use. Call it again after a figure has moved. */
export function updateFigureBounds(figure: THREE.Object3D): void {
  figure.updateWorldMatrix(true, true);
  // The culling keeps a reference to the box, so it is changed in place.
  const box = (figure.userData.worldBounds ??= new THREE.Box3()) as THREE.Box3;
  box.setFromObject(figure).expandByScalar(0.3);
}

/**
 * The same Kohen Gadol as in the Heichal, for another place and time: the sculpted head, beard, hands
 * and feet are shared. `bigdei_zahav` has the eight golden garments. `bigdei_lavan` has the four
 * white ones alone: Kesones, Avnet and Mitznefes of bleached linen, over the breeches.
 * Feet on y = 0, forward = +Z. Place and turn `group`, then call `updateFigureBounds`.
 */
export function createKohenGadolFigure(
  materials: MaterialLibrary, skinMaps: PhotorealisticSkinMaps, mode: 'bigdei_zahav' | 'bigdei_lavan', pose: Pose = 'incense_offering',
): BuiltKohanim {
  const { wardrobe, workshop } = workshopFor(materials, skinMaps);
  const garment: Garb = mode === 'bigdei_zahav' ? 'kohen_gadol' : 'kohen_gadol_lavan';
  // Variant 1 of the altar fire holds the rake. All other poses of his have one form.
  const station = assemble(workshop, { garment, activity: pose }, pose === 'altar_fire' ? 1 : 0, gadolLook(wardrobe), KOHEN_GADOL_HEIGHT, 0);
  hydrate(workshop, station, HERO.tier);
  const { figure, motion } = station;
  figure.name = `kohen_gadol_${mode}_${pose}`;
  tagSource(figure, 'kohen_gadol');
  const update = (elapsed: number): void => animate(motion, elapsed);
  update(0);
  return { group: figure, update };
}

interface StationCast extends BuiltKohanim {
  onHydrated?: (figure: THREE.Group) => void;
  createWorker?: () => Worker;
  updateForCamera(camera: THREE.Camera, options?: { immediate?: boolean }): void;
  hydrateAtCamera(camera: THREE.Camera): void;
  hydrateAll(): void;
}

/**
 * Each figure is a child of the group, named after its station: 'gadol', 'ramp-0'… Its detail levels
 * are in a child called 'body', apart from the lamp light that falls on the Kohen Gadol.
 */
export function buildKohanim(materials: MaterialLibrary, skinMaps: PhotorealisticSkinMaps): StationCast {
  const group = new THREE.Group();
  group.name = 'Kohanim and Leviim';
  const { wardrobe, workshop } = workshopFor(materials, skinMaps);
  const figures: StationFigure[] = [];
  const seen = new Map<Activity, number>();
  const beards = ['full', 'medium', 'short', 'medium', 'full'] as const;

  // Reuse the common faces and garments within the FAR pass, then let all
  // intermediate parts go. Neither the workshop nor the cast retains this batch.
  const farBatch = new Sculptor();
  KOHANIM_STATIONS.forEach((station, index) => {
    const variant = seen.get(station.activity) ?? 0;
    seen.set(station.activity, variant + 1);
    const gadol = station.garment === 'kohen_gadol';
    const scan: ScanName = gadol ? 'gadol' : index % 2 ? 'kohen' : 'young';
    const tones = wardrobe.skin[scan];
    const trait = randomFrom(index * 31 + 7);
    const look: Look = gadol ? gadolLook(wardrobe) : {
      scan,
      skin: tones[Math.floor(index / 2) % tones.length]!,
      beard: beards[index % beards.length]!,
      build: station.activity === 'trumpet_blowing' ? [1, 1, 1] : [0.955 + 0.09 * trait(), 0.975 + 0.055 * trait(), 0.97 + 0.07 * trait()],
    };

    const own = randomFrom(index + 101)();
    const height = gadol ? KOHEN_GADOL_HEIGHT : KOHEN_HEIGHT * (0.985 + 0.03 * own);
    const built = assemble(workshop, station, variant, look, height, index * 2.399963, farBatch);
    figures.push(built);
    const { figure } = built;
    figure.name = station.id;
    figure.userData = { station: station.id, activity: station.activity, garment: station.garment };
    tagSource(figure, gadol ? 'kohen_gadol' : FIGURE_SOURCES[station.activity] ?? (station.garment === 'levi' ? 'leviim_choir' : 'kohen_hedyot'));
    figure.position.set(...meters(station.position));
    figure.rotation.y = station.facing;
    if (gadol) {
      // The doors are behind him. The lamps of the Menorah, ahead on his left, light his face and the Choshen.
      const glow = new THREE.PointLight(MENORAH_GLOW.color, MENORAH_GLOW.power, MENORAH_GLOW.reach, 2);
      glow.name = 'fill light: Menorah on the Kohen Gadol';
      glow.position.set(...MENORAH_GLOW.at);
      figure.add(glow);
    }
    group.add(figure);
  });

  const update = (elapsed: number): void => {
    for (const figure of figures) animate(figure.motion, elapsed);
  };
  update(0);
  // The culling needs a box that holds each figure in every pose.
  group.updateMatrixWorld(true);
  for (const figure of group.children) updateFigureBounds(figure);
  const eye = new THREE.Vector3();
  const position = new THREE.Vector3();
  const install = (station: StationFigure, target: number, pieces?: readonly Piece[]): void => {
    if (target >= station.finest) return;
    hydrate(workshop, station, target, pieces);
    cast.onHydrated?.(station.figure);
  };

  // Only one sculpt is in flight. Choose again from the current camera on
  // each frame, so a long jump never leaves a queue of obsolete work.
  let worker: Worker | undefined;
  let active: StationFigure | undefined;
  let completed: PackedPiece[] | undefined;
  const stop = (): void => {
    worker?.terminate();
    worker = active = completed = undefined;
  };
  const failed = (): void => {
    stop();
    cast.createWorker = undefined;
  };
  const cast: StationCast = {
    group, update,
    hydrateAll() {
      stop();
      for (const station of figures) install(station, HERO.tier);
    },
    hydrateAtCamera(camera) { cast.updateForCamera(camera, { immediate: true }); },
    updateForCamera(camera, options) {
      if (!group.visible) {
        if (worker) stop();
        return;
      }
      const immediate = options?.immediate;
      camera.getWorldPosition(eye);
      const zoom = (camera as THREE.PerspectiveCamera).zoom || 1;
      let nearest: StationFigure | undefined;
      let best = Infinity;
      for (const station of figures) {
        if (!station.finest || !station.figure.visible || !station.lod.visible) continue;
        const d = eye.distanceToSquared(position.setFromMatrixPosition(station.figure.matrixWorld)) / (zoom * zoom);
        const target = d <= 4.5 * 4.5 ? HERO.tier : d <= 12 * 12 ? NEAR.tier : d <= 30 * 30 ? MID.tier : FAR.tier;
        if (target >= station.finest) continue;
        if (immediate) install(station, target);
        else if (d < best) { nearest = station; best = d; }
      }
      if (immediate) {
        if (active) stop();
        return;
      }
      if (active && completed) {
        if (nearest) install(active, active.finest - 1, completed.map(unpackPiece));
        active = completed = undefined;
        return;
      }
      if (active || !nearest) return;
      const { role, variant, look, finest } = nearest;
      const detail = LEVELS[finest - 1]![0];
      if (cast.createWorker && !workshop.has(workshop.key(role, variant, look, detail))) {
        try {
          if (!worker) {
            worker = cast.createWorker();
            worker.onerror = failed;
            worker.onmessage = ({ data }: MessageEvent<PackedPiece[]>) => { completed = data; };
          }
          active = nearest;
          worker.postMessage(workshop.job(role, variant, look, detail));
          return;
        } catch { failed(); }
      }
      // Cached templates, and one level per frame where workers are unavailable.
      install(nearest, detail.tier);
    },
  };
  return cast;
}
