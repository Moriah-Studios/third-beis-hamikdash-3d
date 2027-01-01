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
 *
 * Every motion is a function of the time alone, so a moment always looks the
 * same. The men of the ramp walk round it: `RampWalk` takes them along.
 */
import * as THREE from 'three';
// A named superclass lets the sculpting worker drop FigureMesh, its raycast and the entire source library.
import { SkinnedMesh } from 'three';
import { tagSource } from '../engine/sourceTags';
import { SHARED_NIGHT_MOON, SHARED_NIGHT_WARM } from '../engine/scene';
import { drain, type Steps } from '../engine/steps';
import { markShadowOnly } from '../engine/visibility';
import { AMAH, ETZBA, KEVESH, KOHANIM_STATIONS, amah, meters } from '../data/dimensions';
import type { Activity, Garment } from '../data/dimensions';
import type { MaterialLibrary } from '../materials/textures';
import type { PhotorealisticSkinMaps } from '../materials/photoTextures';
import type { QualityPreset } from '../engine/scene';
import { isActivityActiveAtHour } from '../data/avodahSchedule';
import { SHARED_DETAIL_MAPS } from '../materials/shaders';
import { createSculptedHeadManager, type SculptedHeadSkin } from './sculptedHeadUpgrade';

export interface BuiltKohanim {
  group: THREE.Group;
  /**
   * `viewerWorldPos` (optional, either as the second or the third argument) is the eye of the viewer. Idle standing Kohanim then turn
   * their heads a little towards a viewer who is 1.8–7.5 m in front of them. Without it every figure is a pure function of `elapsed`.
   */
  update: (elapsed: number, onlyStations?: ReadonlySet<string> | THREE.Vector3, viewerWorldPos?: THREE.Vector3) => void;
  getStationWorldPos?: (stationId: string, out: THREE.Vector3) => boolean;
  /** Only the Kohen Gadol who sprinkles: draws him at `elapsed` with his strokes at `clock` (`SPRINKLING`), which else run from 0 on with `elapsed`. */
  sprinkle?: (elapsed: number, clock: number) => void;
  /** Only the Kohen Gadol who sprinkles: the tip of his right forefinger as he stands now, in the world. */
  fingertip?: (out: THREE.Vector3) => THREE.Vector3;
  dispose?: () => void;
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
  /** Changes or replaces the normal of the surface, which `out` holds. It stays a unit vector. */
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
  /** How far each point goes with the joint of its part, where `sew` has set it. */
  private follow: number[] | null = null;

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
      for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) options.normal(i, j, e1.fromArray(nor, (base + i * w + j) * 3)).toArray(nor, (base + i * w + j) * 3);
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

  /** Flat-shaded triangles, for cut stones. Each corner is [position, u, v, opacity]. */
  facets(list: readonly (readonly [V3, number, number, number?])[], centre: V3, color: RGB = WHITE): this {
    for (let i = 0; i < list.length; i += 3) {
      const [a, b, c] = [list[i]!, list[i + 1]!, list[i + 2]!];
      const n = b[0].clone().sub(a[0]).cross(c[0].clone().sub(a[0])).normalize();
      const mid = a[0].clone().add(b[0]).add(c[0]).divideScalar(3).sub(centre);
      const flip = n.dot(mid) < 0;
      if (flip) n.negate();
      for (const [p, u, v, opacity = 1] of flip ? [a, c, b] : [a, b, c]) {
        this.idx.push(this.pos.length / 3);
        this.push({ x: p.x, y: p.y, z: p.z, u, v, r: color[0], g: color[1], b: color[2], a: opacity, m: null });
        this.nor.splice(-3, 3, n.x, n.y, n.z);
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

  /** Let every point without a cloth movement of its own follow the garment it lies on. */
  cling(): this {
    const { pos, morph } = this;
    for (let k = 0; k < pos.length; k += 3) {
      if (morph.some((m) => m[k] || m[k + 1] || m[k + 2])) continue;
      const y = pos[k + 1]!;
      const offsets = clothMorph(bearing(pos[k]!, y, pos[k + 2]!), y, morph.length > 3);
      offsets.forEach((d, i) => { morph[Math.floor(i / 3)]![k + (i % 3)] = d; });
    }
    return this;
  }

  /**
   * Sew the cloth on an arm to the trunk. At the shoulder it stays with the trunk and breathes with it,
   * and further down it goes with the arm more and more. So the seam stays closed when the arm moves.
   */
  sew(shoulder: V3, trunk: Posture): this {
    const { pos, morph } = this;
    const p = new THREE.Vector3();
    this.follow = [];
    for (let k = 0; k < pos.length; k += 3) {
      const own = smoothstep(p.set(pos[k]!, pos[k + 1]!, pos[k + 2]!).distanceTo(shoulder), 0.075, 0.19);
      this.follow.push(own);
      if (own === 1) continue;
      const { x, y, z } = uprightAt(p, trunk);
      clothMorph(bearing(x, y, z), y, morph.length > 3).forEach((d, i) => { morph[Math.floor(i / 3)]![k + (i % 3)] = d * (1 - own); });
    }
    return this;
  }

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
    if (this.follow) g.setAttribute('follow', new THREE.Float32BufferAttribute(this.follow, 1));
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
  tier: 0, headCols: 60, headRows: 54, robeCols: 112, robeRows: 30, sleeveCols: 24, sleeveRows: 34, digit: 12, round: 24, wrap: 40,
};
const NEAR: Detail = {
  tier: 1, headCols: 34, headRows: 30, robeCols: 72, robeRows: 16, sleeveCols: 14, sleeveRows: 18, digit: 6, round: 14, wrap: 24,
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
  'Choshen weave': 'choshen_mishpat',
  'Choshen settings': 'choshen_mishpat',
  'Choshen Urim parchment': 'choshen_mishpat',
  Tzitz: 'tzitz',
  'Tzitz rim': 'tzitz',
  'Tzitz ribbons': 'tzitz',
  'Tzitz crown cord': 'tzitz',
  Ephod: 'ephod',
  'Ephod back vest': 'ephod',
  'Ephod rings and chains': 'ephod',
  'Shoham stones': 'ephod',
  Meil: 'meil',
  'Meil binding': 'meil',
  Paamonim: 'meil',
  'Paamonim inside': 'meil',
  Rimonim: 'meil',
  'Meil armhole L': 'meil',
  'Meil armhole R': 'meil',
  'Techeiles cords': 'choshen_mishpat',
  'Tefillin shel Rosh': 'kohen_gadol',
  'Tefillin straps': 'kohen_gadol',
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
  | 'sprinkling'
  /** Empty hands lowered before him, one over the other wrist, while he waits. He keeps his Avnet. */
  | 'hands_lowered';
type Pose = Activity | YomKippurPose;
/** The four white garments replace the eight of gold. Vayikra 16:4. */
type Garb = Garment | 'kohen_gadol_lavan';

/** Torah source entry for what a figure holds or does. His garments have their own. */
const ACTIVITY_SOURCES: Readonly<Record<Pose, string>> = {
  viduy: 'kohen_gadol',
  prayer: 'kohen_gadol',
  ketores_lifnim: 'avodah_ketores',
  sprinkling: 'avodah_mizrak',
  hands_lowered: 'kohen_gadol',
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

const CASTS_NOTHING = /^(Eyes|Tzitz|Choshen|Shoham|Ephod rings|Ephod back vest|Avnet knot|Paamonim|Rimonim|Techeiles cords|Meil armhole|Meil binding|Kinor strings)/;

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
  /** Skin under the cropped hair of the temples and the nape, relative to bare skin. */
  readonly scalp: RGB;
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
function faceScan(pupil: number, brow: number, eye: number, noseBase: number, mouth: number, swell: number, scalp: RGB): FaceScan {
  const scale = 0.063 / ((pupil * 2) / 1024);
  return {
    scale,
    swell,
    scalp,
    v: curve([
      [-0.2, px(mouth) - 0.132 / scale], [-0.1, px(mouth) - 0.033 / scale],
      [-0.067, px(mouth)], [-0.0465, px(noseBase)], [0, px(eye)], [0.017, px(brow)], [0.05, px(brow) + 0.033 / scale],
      [0.118, px(70)],
    ]),
  };
}
const SCANS = {
  gadol: faceScan(110, 402, 455, 612, 688, 0.0052, [0.36, 0.35, 0.37]),
  kohen: faceScan(105, 385, 433, 588, 660, 0.0034, [0.3, 0.26, 0.26]),
  young: faceScan(99.5, 397, 446, 586, 657, 0.003, [0.27, 0.24, 0.24]),
  elderSage: faceScan(111, 386, 440, 600, 680, 0.0038, [0.42, 0.40, 0.39]),
  sephardi: faceScan(115, 368, 422, 578, 675, 0.0036, [0.24, 0.20, 0.19]),
  ashkenazi: faceScan(105, 385, 433, 588, 660, 0.0036, [0.44, 0.34, 0.27]),
  teimaniEthiopian: faceScan(105, 385, 433, 588, 660, 0.0034, [0.18, 0.14, 0.12]),
} as const;
type ScanName = keyof typeof SCANS;

/** Subtle deterministic skull proportion presets: [jawWidthScale, noseProminenceScale, cheekWidthScale]. */
const SKULL_SHAPES: readonly (readonly [number, number, number])[] = [
  [1.0, 1.0, 1.0],
  [0.96, 1.05, 0.98],
  [1.04, 0.95, 1.03],
  [0.98, 1.03, 1.02],
];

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

/** Lower edge of the hair by angle around the head: the temple, the sideburn, behind the ear, the nape. */
const hairline = curve([[0.95, 0.09], [1.06, 0.06], [1.16, 0.036], [1.28, 0.014], [1.42, -0.004], [1.62, -0.008], [1.86, -0.012], [2.1, -0.032], [2.5, -0.05], [3.15, -0.058]]);

/**
 * One continuous sculpted head with ears. The UVs are measured from `scan`, so
 * the pupils, nostrils, lips and ears of the photograph sit on their relief.
 */
function createSculptedHeadGeometry(
  scan: FaceScan,
  detail: Detail,
  skin: SkinTint,
  skullShape: readonly [number, number, number] = SKULL_SHAPES[0]!,
): THREE.BufferGeometry {
  const [jawScale, noseScale, cheekScale] = skullShape;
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
    // Subtle deterministic jaw/cheek/nose proportion tweaks keeping eye sockets and UVs locked.
    const jawMask = (1 - smoothstep(h, -0.055, -0.032)) * (1 - tuck * 0.5);
    const cheekMask = smoothstep(Math.abs(p.x), 0.028, 0.055) * smoothstep(h, -0.055, -0.03) * (1 - smoothstep(h, -0.012, 0.006));
    const noseMask = Math.exp(-(((p.x / 0.018) ** 2))) * smoothstep(h, -0.056, -0.044) * (1 - smoothstep(h, -0.008, 0.016)) * smoothstep(front, 0.55, 0.9);
    o.x = p.x * (1 + (jawScale - 1) * jawMask + (cheekScale - 1) * cheekMask);
    o.y = p.y;
    o.z = p.z + (noseScale - 1) * 0.024 * noseMask;
    o.v = scan.v(h) - tuck * 0.06;
    // Contact shade: inner eye corners, upper lash-line, under the nose, under the jaw, below the turban.
    const a = Math.abs(p.x);
    let k = 1 - 0.3 * Math.exp(-(((a - 0.0155) / 0.006) ** 2) - ((h - 0.002) / 0.007) ** 2) * smoothstep(front, 0.4, 0.8);
    k *= 1 - 0.18 * Math.exp(-(((a - EYE_X) / 0.0145) ** 2) - ((h - 0.0062) / 0.0028) ** 2) * smoothstep(front, 0.5, 0.85);
    k *= 1 - 0.28 * Math.exp(-((a / 0.012) ** 2) - ((h + 0.0495) / 0.003) ** 2) * smoothstep(front, 0.4, 0.8);
    k *= 1 - 0.45 * tuck;
    k *= 1 - 0.16 * smoothstep(h, 0.022, 0.052) * smoothstep(front, 0.15, 0.6);
    k *= 1 - 0.18 * smoothstep(Math.abs(phi), 1.5, 2.1);
    // Behind the ears the photograph turns brown. Bring it to the tone of the face and neck.
    const behind = smoothstep(Math.abs(phi), 1.64, 1.95);
    const tint = skin(o.u, o.v).map((c) => lerp(1, c, behind));
    const warm = (1 - k) * (1 - behind);
    const hair = smoothstep(h - hairline(Math.abs(phi)), -0.004, 0.012);
    const [hr, hg, hb] = scan.scalp.map((c) => lerp(1, c, hair));
    o.r = k * lerp(1, 0.94, behind) * tint[0]! * hr!;
    o.g = k * lerp(1, 0.97, warm) * tint[1]! * hg!;
    o.b = k * lerp(lerp(1, 0.94, warm), 1.1, behind) * tint[2]! * hb!;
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
      // The studio light is baked into the iris of the scans. Deepen it and add a crisp dark limbal ring so gaze & catch-lights read clearly.
      const irisR = Math.hypot(dx, h);
      k *= lerp(0.72, 1, smoothstep(irisR, 0.0043, 0.0062));
      const limbal = smoothstep(irisR, 0.0050, 0.0058) * (1 - smoothstep(irisR, 0.0058, 0.0066));
      k *= 1 - 0.34 * limbal;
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
  gadol: { length: 0.052, fullness: 1, seed: 5, silver: true },
  patriarch: { length: 0.068, fullness: 1.05, seed: 11, silver: true },
  fullRound: { length: 0.040, fullness: 0.92, seed: 13 },
  full: { length: 0.032, fullness: 0.84, seed: 17 },
  medium: { length: 0.023, fullness: 0.68, seed: 29 },
  short: { length: 0.015, fullness: 0.54, seed: 41 },
  trimmed: { length: 0.009, fullness: 0.42, seed: 53 },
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

  // Cropped hair between the hairline and the headgear: at the temples, behind the ears and at the nape.
  // Short rows overlap like shingles, each with its roots hidden under the row above it.
  const strips = by(detail, 8, 5, 0, 0);
  for (const side of [-1, 1]) for (let k = strips - 1; k >= 0; k--) {
    const across = by(detail, 34, 18, 0, 0);
    const uShift = rand();
    const spacing = 0.066 / strips;
    wisps.grid(2, across, (i, j, o) => {
      const t = i / 2;
      const a = lerp(1.04, Math.PI + 0.04, j / across);
      const edge = hairline(a) + 0.0022 * Math.sin(a * 31 + side) + 0.0014 * Math.sin(a * 57);
      const h = edge + k * spacing + lerp(0.0165, -0.0035, t);
      // It is combed down, and back behind the ears.
      skullPoint(side * (a + 0.07 * t * smoothstep(a, 1.6, 2)), h, p);
      const l = Math.hypot(p.x, p.z) || 1;
      const lift = 0.0005 + 0.0019 * t + 0.0005 * Math.sin(a * 43 + k * 2);
      o.x = p.x + (p.x / l) * lift; o.y = h; o.z = p.z + (p.z / l) * lift;
      o.u = a * 1.05 + uShift; o.v = lerp(0.1, 0.94, t);
      // Towards the temple it thins out.
      o.a = smoothstep(a, 1.04, 1.16);
      const tone = (style.silver ? 1.3 : 1.15) * lerp(0.72, 1.05, t) * (0.9 + 0.2 * Math.sin(a * 19 + k * 5));
      o.r = tone * coolR; o.g = tone * coolG; o.b = tone * coolB;
    }, { outward: v3(side, 0, -0.4), normal: (i, j, out) => {
      const a = side * lerp(1.04, Math.PI + 0.04, j / across);
      return out.set(Math.sin(a), 0.1 - 0.15 * i, Math.cos(a)).normalize();
    } });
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
  // Subtle root-to-tip crevice darkening (roots sit at the bottom of the canvas) for crisp beard/brow depth in direct sun.
  const grad = ctx.createLinearGradient(0, FIBRE_SIZE, 0, 0);
  grad.addColorStop(0, 'rgba(8, 5, 3, 0.42)');
  grad.addColorStop(0.28, 'rgba(8, 5, 3, 0.16)');
  grad.addColorStop(0.72, 'rgba(0, 0, 0, 0.0)');
  grad.addColorStop(1, 'rgba(255, 245, 232, 0.05)');
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIBRE_SIZE, FIBRE_SIZE);
  ctx.globalCompositeOperation = 'source-over';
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
type Bends = readonly [number, number, number];
interface HandShape {
  /** Bend at the three joints of index, middle, ring and little finger. */
  readonly bend: readonly Bends[];
  /** Sideways angle of each finger. Positive = towards the thumb. */
  readonly fan: readonly [number, number, number, number];
  readonly thumb: readonly [x: number, y: number, z: number];
  readonly thumbBend: number;
}
const HANDS: Readonly<Record<HandPose, HandShape>> = {
  relaxed: {
    bend: [[0.22, 0.36, 0.2], [0.3, 0.42, 0.24], [0.36, 0.46, 0.26], [0.4, 0.46, 0.26]],
    fan: [0.05, 0.01, -0.03, -0.08], thumb: [0.46, -0.44, 0.78], thumbBend: 0.25,
  },
  // The fingers close as far as the thing in the hand lets them.
  grip: {
    bend: [[1.0, 1.35, 0.75], [1.08, 1.4, 0.8], [1.14, 1.4, 0.8], [1.2, 1.36, 0.8]],
    fan: [0.02, 0.0, -0.01, -0.03], thumb: [0.42, -0.72, 0.56], thumbBend: 0.55,
  },
  support: {
    bend: [[0.3, 0.32, 0.2], [0.34, 0.36, 0.22], [0.38, 0.4, 0.24], [0.42, 0.42, 0.26]],
    fan: [0.1, 0.03, -0.04, -0.13], thumb: [0.72, -0.12, 0.68], thumbBend: 0.12,
  },
  // Birchas Kohanim: the fingers part between middle and ring, the thumbs stand away.
  blessing: {
    bend: [[0.02, 0.05, 0.03], [0.0, 0.05, 0.03], [0.02, 0.06, 0.03], [0.04, 0.07, 0.04]],
    fan: [0.11, 0.155, -0.185, -0.225], thumb: [0.84, -0.14, 0.52], thumbBend: 0.05,
  },
  pluck: {
    bend: [[0.62, 0.62, 0.3], [0.5, 0.6, 0.32], [0.46, 0.62, 0.34], [0.5, 0.66, 0.36]],
    fan: [0.06, 0.02, -0.04, -0.1], thumb: [0.56, -0.54, 0.62], thumbBend: 0.32,
  },
  rest: {
    bend: [[0.16, 0.2, 0.12], [0.18, 0.22, 0.13], [0.2, 0.24, 0.14], [0.24, 0.26, 0.15]],
    fan: [0.04, 0.01, -0.02, -0.06], thumb: [0.62, -0.24, 0.75], thumbBend: 0.15,
  },
  // The first finger sprinkles and the others stay folded.
  finger: {
    bend: [[0.05, 0.08, 0.05], [1.15, 1.5, 0.85], [1.25, 1.55, 0.85], [1.3, 1.5, 0.85]],
    fan: [0.02, 0, -0.02, -0.04], thumb: [0.44, -0.66, 0.6], thumbBend: 0.5,
  },
};
/** Knuckles, lengths of the bones and thickness of index, middle, ring and little finger. */
const KNUCKLES: readonly (readonly [number, number, number])[] = [[0.0298, -0.0002, 0.0885], [0.01, 0.0014, 0.0942], [-0.0102, 0.0006, 0.0904], [-0.0291, -0.0016, 0.0812]];
const BONES: readonly Bends[] = [[0.0395, 0.0248, 0.0192], [0.0436, 0.0282, 0.0206], [0.0406, 0.0264, 0.0203], [0.0317, 0.0189, 0.0177]];
const FINGER = [0.0102, 0.0104, 0.0099, 0.0087] as const;
const THUMB_ROOT = [0.0188, -0.0062, 0.0165] as const;
const THUMB_BONES: Bends = [0.0385, 0.0285, 0.0212];
const THUMB = 0.0112;
/** Where a held shaft crosses the hand: forward of the wrist, and how far the skin of the palm lies from its middle. */
const GRIP_FORWARD = 0.08;
const PALM = 0.0128;

const palmHalfWidth = curve([[-0.12, 0.0345], [-0.06, 0.0305], [-0.03, 0.0283], [-0.008, 0.0276], [0.012, 0.0292], [0.032, 0.0345], [0.052, 0.0398], [0.072, 0.0418], [0.088, 0.0408], [0.104, 0.0372]]);
const palmHalfDepth = curve([[-0.12, 0.0295], [-0.06, 0.0248], [-0.03, 0.0212], [-0.006, 0.0198], [0.02, 0.0186], [0.045, 0.0166], [0.07, 0.0144], [0.088, 0.0112], [0.104, 0.0062]]);

/** Skin between two parts of the hand, `d` apart, fills the corner between them. */
const web = (d: number, span: number): number => (span / 4) * (1 - clamp(d / span, 0, 1)) ** 2;

/**
 * A nail: a curved plate set into the end of a finger or a toe. `tip` is the middle of the round end, `last` the
 * direction of the last bone and `back` the side of the nail. `skin` is the thickness of the flesh before the tip.
 */
function setNail(sculpt: Sculpt, tip: V3, last: V3, back: V3, end: number, length: number, spread: number, skin: (along: number) => number): void {
  const wide = new THREE.Vector3().crossVectors(back, last).normalize();
  const q = new THREE.Vector3();
  sculpt.grid(4, 6, (i, j, o) => {
    const f = i / 4;
    const c = (j / 6) * 2 - 1;
    const along = end * 0.52 - length * (1 - f);
    const phi = c * spread * (1 - 0.16 * (1 - f) ** 3);
    // Its sides and its root lie in the skin. The free edge stands a little above it.
    const r = (along < 0 ? skin(along) : Math.sqrt(end * end - along * along)) + 0.00045 + 0.0004 * f ** 4 - 0.0011 * Math.abs(c) ** 5 - 0.0009 * (1 - f) ** 6;
    q.copy(tip).addScaledVector(last, along).addScaledVector(back, Math.cos(phi) * r).addScaledVector(wide, Math.sin(phi) * r);
    o.x = q.x; o.y = q.y; o.z = q.z;
    [o.u, o.v] = skinUV(0.5, 0.6);
    const pale = f > 0.9 ? 1.3 : f < 0.1 ? 1.16 : 1.1;
    o.r = pale; o.g = pale * 0.94; o.b = pale * 0.92;
  }, { outward: back });
}

/** Closest point to `p` on the line from `a` to `b`. */
function onLine(p: V3, a: V3, b: V3, out: V3): V3 {
  out.subVectors(b, a);
  const f = clamp(((p.x - a.x) * out.x + (p.y - a.y) * out.y + (p.z - a.z) * out.z) / out.lengthSq(), 0, 1);
  return out.multiplyScalar(f).add(a);
}

/** The joints of a finger from its knuckle to its tip. */
function bendFinger(root: V3, dir0: V3, axis: V3, bones: Bends, bends: Bends): V3[] {
  const dir = dir0.clone().normalize();
  const joints = [root.clone()];
  bones.forEach((length, k) => {
    dir.applyAxisAngle(axis, bends[k]!);
    joints.push(joints[k]!.clone().addScaledVector(dir, length));
  });
  return joints;
}

/**
 * Bends with which a finger lies on the thing it holds. `clear` is the distance of a point from that thing. The
 * search starts from the bends given and stays within what joints can do.
 */
function closeOn(clear: (p: V3) => number, root: V3, dir: V3, axis: V3, bones: Bends, bends: Bends, radius: number): Bends {
  const best: [number, number, number] = [...bends];
  const limits = [[-0.2, 1.5], [0.05, 1.8], [0.05, 1.2]] as const;
  const p = new THREE.Vector3();
  const cost = (): number => {
    const joints = bendFinger(root, dir, axis, bones, best);
    let sum = 0;
    for (let k = 0; k < 3; k++) {
      let gap = Infinity;
      for (const f of [0.3, 0.65, 1]) gap = Math.min(gap, clear(p.lerpVectors(joints[k]!, joints[k + 1]!, f)) - radius * (0.97 - 0.06 * k));
      // Skin gives way a little, but never far.
      sum += (gap < 0 ? 12 : k ? 1 : 0.35) * gap * gap;
    }
    // The tip stops at the palm.
    const tip = joints[3]!;
    const sunk = root.z > 0.05 && tip.z < 0.085 ? Math.max(0, tip.y + PALM + radius * 0.9) : 0;
    return sum + 12 * sunk * sunk + 2e-7 * (best[2] - 0.6 * best[1]) ** 2;
  };
  let least = cost();
  for (let step = 0.5; step > 0.01; step *= 0.72) {
    for (let k = 0; k < 3; k++) {
      for (const s of [step, -step]) {
        const was = best[k]!;
        best[k] = clamp(was + s, limits[k]![0], limits[k]![1]);
        const now = cost();
        if (now < least) least = now; else best[k] = was;
      }
    }
  }
  return best;
}

/** The joints of a thumb whose tip reaches `to`. Its knuckles point towards `pole`. */
function reachWithThumb(root: V3, to: V3, pole: V3): V3[] {
  const [a, b, c] = THUMB_BONES;
  const want = Math.min(root.distanceTo(to), a + b + c - 1e-4);
  const end = (t: number): [number, number] => [a + b * Math.cos(t) + c * Math.cos(2 * t), -b * Math.sin(t) - c * Math.sin(2 * t)];
  let low = 0;
  let high = 1.3;
  for (let k = 0; k < 24; k++) {
    const t = (low + high) / 2;
    if (Math.hypot(...end(t)) > want) low = t; else high = t;
  }
  const [x, y] = end(low);
  const ahead = to.clone().sub(root).normalize();
  const out = pole.clone().addScaledVector(ahead, -pole.dot(ahead)).normalize();
  // The chain lies in the plane of both, turned so that its end meets the goal.
  const tilt = -Math.atan2(y, x);
  const joints = [root.clone()];
  [a, b, c].forEach((length, k) => {
    const t = tilt - k * low;
    joints.push(joints[k]!.clone().addScaledVector(ahead, length * Math.cos(t)).addScaledVector(out, length * Math.sin(t)));
  });
  return joints;
}

/**
 * A right hand: wrist at the origin, fingers along +Z, palm towards −Y, thumb towards +X. `mirror` gives the left
 * hand. `forearm` runs from inside the sleeve to the wrist, in hand space. `clear` is the distance of a point in
 * hand space from the thing that the hand holds.
 */
function createHandGeometry(pose: HandPose, mirror: boolean, detail: Detail, forearm: readonly V3[], tone: RGB, clear?: (p: V3) => number): THREE.BufferGeometry {
  const sculpt = new Sculpt();
  sculpt.domeRows = by(detail, 3, 2, 1, 1);
  sculpt.tint = tone;
  const { tier } = detail;
  const shape = HANDS[pose];
  const m = mirror ? -1 : 1;
  const flip = (p: V3): V3 => p.set(p.x * m, p.y, p.z);
  // All work is done on a right hand. The thing held is asked about the hand as it really is.
  const real = new THREE.Vector3();
  const held = clear && ((p: V3): number => clear(real.set(p.x * m, p.y, p.z)));

  const fingers = KNUCKLES.map((at, f) => {
    const fan = shape.fan[f]!;
    const root = v3(...at);
    const dir = v3(Math.sin(fan), 0, Math.cos(fan));
    const axis = v3(Math.cos(fan), 0, -Math.sin(fan));
    const bends = held && tier < 3 ? closeOn(held, root, dir, axis, BONES[f]!, shape.bend[f]!, FINGER[f]!) : shape.bend[f]!;
    return { bends, fan, joints: bendFinger(root, dir, axis, BONES[f]!, bends) };
  });
  const thumbRoot = v3(...THUMB_ROOT);
  const ahead = v3(...shape.thumb).normalize();
  const hinge = new THREE.Vector3().crossVectors(ahead, v3(-0.5, -0.45, 0.35)).normalize();
  let thumb: V3[];
  let thumbBack = new THREE.Vector3().crossVectors(ahead, hinge);
  if (pose === 'grip' || pose === 'finger') {
    // It closes over the first two fingers.
    const [, knuckle, joint] = fingers[0]!.joints as [V3, V3, V3, V3];
    const over = knuckle.clone().lerp(joint, 0.72);
    const along = joint.clone().sub(knuckle).normalize();
    // The outside of the finger, square to its middle bone.
    const away = v3(0, along.z, -along.y).normalize();
    thumbBack = v3(0.9, -0.35, -0.25);
    thumb = reachWithThumb(thumbRoot, over.addScaledVector(away, FINGER[0] * 0.95 + THUMB * 0.8).add(v3(-0.009, 0, 0)), thumbBack);
  } else {
    const start: Bends = [0, shape.thumbBend, shape.thumbBend];
    thumb = bendFinger(thumbRoot, ahead, hinge, THUMB_BONES, held && tier < 3 ? closeOn(held, thumbRoot, ahead, hinge, THUMB_BONES, start, THUMB) : start);
  }

  // One skin from the sleeve over the wrist to the webs between the fingers.
  // The path goes round the bend of the wrist, so that the skin there does not fold over itself.
  const inArm = forearm.map((p) => v3(p.x * m, p.y, p.z));
  const before = inArm[inArm.length - 2]!.clone().normalize().multiplyScalar(0.024);
  const axis = spline([
    ...inArm.slice(0, -1).filter((p) => p.length() > 0.036), before, v3(0, 0, 0.004).addScaledVector(before, 0.16), v3(0, 0, 0.03), v3(0, 0, 0.055), v3(0, 0, 0.08), v3(0, 0, 0.112),
  ], 96);
  const frames = transportFrames([...axis].reverse()).reverse();
  let wrist = 0;
  axis.forEach((p, k) => { if (p.lengthSq() < axis[wrist]!.lengthSq()) wrist = k; });
  const run = [0];
  for (let k = 1; k < axis.length; k++) run.push(run[k - 1]! + axis[k]!.distanceTo(axis[k - 1]!));
  const start = run[0]! - run[wrist]!;
  const lines = [start, ...[
    [-0.05, -0.028, -0.014, -0.003, 0.008, 0.018, 0.028, 0.038, 0.048, 0.058, 0.067, 0.076, 0.084, 0.091, 0.098, 0.104],
    [-0.028, -0.008, 0.01, 0.028, 0.046, 0.063, 0.078, 0.09, 0.104],
    [-0.008, 0.032, 0.06, 0.086, 0.104],
    [0.0, 0.055, 0.1],
  ][tier]!.filter((z) => z > start + 0.006)];
  // Columns run along the middle of each finger and each gap, on the back and then on the palm.
  const across = [
    [1, 0.96, 0.86, 0.73, 0.61, 0.488, 0.37, 0.245, 0.12, 0, -0.125, -0.25, -0.365, -0.482, -0.6, -0.713, -0.85, -0.96, -1],
    [1, 0.9, 0.73, 0.488, 0.245, 0, -0.25, -0.482, -0.713, -0.9, -1],
  ][tier]?.map((x) => Math.acos(spow(x, 1 / 0.82)));
  const sides = by(detail, 0, 0, 6, 4);
  const angles = across ? [...across, ...across.slice(0, -1).reverse().map((a) => TAU - a)] : Array.from({ length: sides + 1 }, (_, j) => (j / sides) * TAU);
  const near = new THREE.Vector3();
  const shift = new THREE.Vector3();
  const ray = new THREE.Vector3();
  /** The ball of the thumb ends here. */
  const ball = thumb[0]!.clone().lerp(thumb[1]!, 0.6);
  const q = new THREE.Vector3();
  sculpt.grid(lines.length + 1, angles.length - 1, (i, j, o) => {
    // The back and the palm meet in the edge of the webs.
    const end = i === lines.length + 1;
    const z = lines[clamp(i - 1, 0, lines.length - 1)]!;
    const a = angles[j]!;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const round = lerp(0.98, 0.82, smoothstep(z, -0.03, 0.03));
    let x = i ? palmHalfWidth(z) * spow(c, round) : 0;
    let y = i && !end ? palmHalfDepth(z) * spow(s, round) : 0;
    const palm = smoothstep(-s, 0.1, 0.7);
    const back = smoothstep(s, 0.3, 0.9);
    // Ball of the thumb and heel of the hand, with the hollow of the palm between them.
    y -= 0.0072 * palm * Math.exp(-(((x - 0.019) / 0.0165) ** 2) - ((z - 0.034) / 0.025) ** 2);
    y -= 0.0058 * palm * Math.exp(-(((x + 0.023) / 0.0135) ** 2) - ((z - 0.034) / 0.028) ** 2);
    y += 0.0042 * palm * Math.exp(-((x / 0.018) ** 2) - ((z - 0.057) / 0.021) ** 2);
    // Pads below the fingers.
    y -= 0.0016 * palm * bell(z, 0.083, 0.01);
    // Tendons on the back, and the bone at the wrist.
    const tendon = Math.cos((x / 0.0198) * Math.PI - Math.PI / 2 + 1.55) * 0.5 + 0.5;
    y += back * tendon * 0.0011 * smoothstep(z, 0.02, 0.06);
    y += back * 0.0038 * Math.exp(-(((x + 0.019) / 0.0095) ** 2) - ((z + 0.014) / 0.0125) ** 2);
    let k = 1;
    let rosy = 0.055 * palm * smoothstep(z, 0.0, 0.03);
    let forward = z;
    if (z > 0.06) {
      // The bend of the fingers starts in the palm. Between two fingers the skin follows both.
      let first = 0;
      while (first < 2 && x < KNUCKLES[first + 1]![0]) first++;
      const f = clamp((KNUCKLES[first]![0] - x) / (KNUCKLES[first]![0] - KNUCKLES[first + 1]![0]), 0, 1);
      const bend = lerp(fingers[first]!.bends[0], fingers[first + 1]!.bends[0], f);
      const fan = lerp(fingers[first]!.fan, fingers[first + 1]!.fan, f);
      const line = lerp(KNUCKLES[first]![2], KNUCKLES[first + 1]![2], f);
      const over = Math.min(Math.abs(f), Math.abs(1 - f));
      const bone = 1 - smoothstep(over, 0.12, 0.42);
      // The outline falls back towards the little finger and at both sides.
      forward += smoothstep(z, 0.06, 0.1) * (line - 0.0935 - 0.009 * Math.abs(x / 0.04) ** 5) + (end ? 0.0024 : 0);
      // Near the web the skin lies round each finger and sinks under it, so the finger comes out along a clean line.
      const at = over > 0.5 ? first : f < 0.5 ? first : first + 1;
      const side = x - KNUCKLES[at]![0];
      const hump = Math.sqrt(Math.max(0, FINGER[at]! ** 2 - side * side)) - lerp(-0.0007, 0.0034, smoothstep(forward, line - 0.002, line + 0.014));
      const wrap = smoothstep(forward, line - 0.022, line - 0.004) * (end ? 0 : 1);
      if (s > 0) y = lerp(y, Math.max(y, KNUCKLES[at]![1] + hump), wrap);
      else y = lerp(y, Math.min(y, KNUCKLES[at]![1] - hump), wrap);
      if (!end) y += back * bone * (0.0014 + 0.003 * smoothstep(bend, 0.3, 1.2)) * bell(forward, line - 0.004, 0.0095);
      const lead = smoothstep(forward, line - 0.013, line + 0.016);
      const turn = bend * lead * 0.9;
      const dy = y + 0.001;
      const dz = forward - line;
      x += dz * Math.tan(fan) * lead;
      y = -0.001 + dy * Math.cos(turn) - dz * Math.sin(turn);
      forward = line + dy * Math.sin(turn) + dz * Math.cos(turn);
      // Valleys between the knuckles.
      k -= 0.16 * (1 - bone) * back * bell(z, 0.093, 0.012) + 0.14 * smoothstep(z, 0.094, 0.104);
      rosy += 0.06 * back * bone * bell(z, 0.088, 0.009);
    }
    if (z < 0.06) {
      const at = z + run[wrist]!;
      let n = 1;
      while (n < run.length - 1 && run[n]! < at) n++;
      const { side, up } = frames[n]!;
      q.lerpVectors(axis[n - 1]!, axis[n]!, (at - run[n - 1]!) / (run[n]! - run[n - 1]!)).addScaledVector(side, -x).addScaledVector(up, y);
    } else q.set(x, y, forward);
    if (z > -0.016 && z < 0.09 && tier < 3) {
      // The first bone of the thumb lies inside the palm. The skin goes out round it, with a soft edge.
      const out = shift.set(x, y, 0).normalize();
      const skin = (t: number): number => {
        ray.copy(q).addScaledVector(out, t);
        const d = ray.distanceTo(onLine(ray, thumb[0]!, ball, near)) - 0.0132;
        return Math.min(t, d) - web(Math.abs(t - d), 0.02);
      };
      if (skin(0) < -1e-5) {
        let low = 0;
        let high = 0.045;
        for (let n = 0; n < 12; n++) {
          const t = (low + high) / 2;
          if (skin(t) < 0) low = t; else high = t;
        }
        q.addScaledVector(out, low);
      }
      // More skin spans the corner between thumb and first finger.
      onLine(q, ball, thumb[2]!, near);
      const d = q.distanceTo(near);
      const pull = web(Math.max(0, d - THUMB), 0.034) * smoothstep(d - THUMB, 0, 0.004);
      if (pull) q.add(near.sub(q).multiplyScalar(Math.min(pull, d * 0.8) / Math.max(d, 1e-5)));
    }
    o.x = q.x * m; o.y = q.y; o.z = q.z;
    const uv = skinUV(a / Math.PI, (z + 0.1) * 5);
    o.u = uv[0]; o.v = uv[1];
    // Subtle palm hollow occlusion, dorsal knuckle warmth, and shadow inside the sleeve cuff.
    k *= 1 - 0.08 * palm * Math.exp(-((x / 0.018) ** 2) - ((z - 0.048) / 0.024) ** 2);
    rosy += 0.04 * palm * Math.exp(-(((Math.abs(x) - 0.022) / 0.016) ** 2) - ((z - 0.028) / 0.026) ** 2);
    k *= 1 - 0.5 * smoothstep(-z, 0.035, 0.085);
    o.r = k; o.g = k * (1 - rosy * 0.8); o.b = k * (1 - rosy);
  }, { closed: true });
  // Far away the open hand is one shape.
  if (tier === 3) return sculpt.build();

  const digit = (joints: readonly V3[], radius: number, dorsal: V3, isThumb: boolean): void => {
    const path: V3[] = [];
    /** Place along the finger, in bones from the knuckle. */
    const places: number[] = [];
    const put = (p: V3, u: number): void => { path.push(p); places.push(u); };
    const dirs = [0, 1, 2].map((k) => joints[k + 1]!.clone().sub(joints[k]!).normalize());
    const bone = (k: number): number => joints[k]!.distanceTo(joints[k + 1]!);
    put(joints[0]!.clone().addScaledVector(dirs[0]!, -0.01), -0.3);
    put(joints[0]!.clone(), 0);
    for (let k = 0; k < 3; k++) {
      if (k === 0 && tier < 2) put(joints[0]!.clone().lerp(joints[1]!, 0.22), 0.22);
      if (tier === 0) put(joints[k]!.clone().lerp(joints[k + 1]!, 0.5), k + 0.5);
      if (k < 2) {
        // A bent joint is round on the outside.
        const c = by(detail, 0.0075, 0.006, 0, 0);
        const from = joints[k + 1]!.clone().addScaledVector(dirs[k]!, -c);
        const to = joints[k + 1]!.clone().addScaledVector(dirs[k + 1]!, c);
        if (tier > 1) put(joints[k + 1]!.clone(), k + 1);
        else {
          put(from, k + 1 - c / bone(k));
          if (tier === 0) put(from.clone().add(to).multiplyScalar(0.25).addScaledVector(joints[k + 1]!, 0.5), k + 1);
          put(to, k + 1 + c / bone(k + 1));
        }
      } else put(joints[3]!.clone(), 3);
    }
    const n = path.length - 1;
    const thick = isThumb
      ? curve([[-0.3, 0.5], [0, 0.85], [0.5, 1.06], [0.75, 1.07], [1, 1.07], [1.5, 0.94], [2, 1.0], [2.5, 1.0], [3, 0.74]])
      : curve([[-0.3, 0.72], [0, 0.86], [0.4, 1.0], [0.6, 1.0], [1, 1.03], [1.5, 0.93], [2, 0.94], [2.55, 0.91], [3, 0.72]]);
    const angle = [1, 2].map((k) => dirs[k - 1]!.angleTo(dirs[k]!));
    const first = transportFrames(path)[0]!;
    // Angle of the back of the finger in the frames of the tube.
    const top = Math.atan2(dorsal.dot(first.up), dorsal.dot(first.side));
    sculpt.tube(path, (t, a) => {
      const u = places[Math.round(t * n)]!;
      const back = Math.cos(a - top);
      const pads = Math.max(0, -back) * (0.07 * bell(u, 0.5, 0.3) + 0.08 * bell(u, 1.5, 0.28) + 0.1 * bell(u, 2.55, 0.32));
      const knuckle = Math.max(0, back) * (0.1 * angle[0]! * bell(u, 1, 0.2) + 0.07 * angle[1]! * bell(u, 2, 0.2));
      const r = radius * (thick(u) + pads + knuckle - 0.07 * Math.max(0, back) * bell(u, 2.75, 0.35));
      return r;
    }, isThumb ? detail.digit + 1 : detail.digit, {
      domeEnd: true,
      uv: (t, a) => skinUV(a / Math.PI + joints[0]!.x * 40, 0.4 + t * 0.6),
      color: (t, a) => {
        const u = places[Math.round(t * n)]!;
        const back = Math.cos(a - top);
        // The creases on the palm side, the wrinkles over the joints, and the shade between the roots.
        const creases = tier < 2 ? 0.16 * Math.max(0, -back) * (bell(u, 1, 0.13) + bell(u, 2, 0.12)) + 0.07 * Math.max(0, back) * (bell(u, 1, 0.1) + bell(u, 2, 0.1)) : 0;
        const k = 1 - 0.2 * (1 - smoothstep(u, 0.05, 0.55)) * (1 - 0.6 * Math.abs(back)) * (isThumb ? 0.3 : 1) - creases;
        const rosy = 0.07 * smoothstep(u, 2.3, 3) + 0.045 * Math.max(0, back) * bell(u, 1, 0.22);
        return [k, k * (1 - 0.85 * rosy), k * (1 - rosy)];
      },
    });
    if (tier > 0) return;
    // Nail: a curved plate set into the last bone.
    const last = dirs[2]!;
    const back = dorsal.clone().addScaledVector(dirs[0]!, -dorsal.dot(dirs[0]!)).normalize();
    for (let k = 0; k < 2; k++) back.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(dirs[k]!, dirs[k + 1]!));
    const end = radius * thick(3);
    setNail(sculpt, joints[3]!, last, back, end, radius * (isThumb ? 1.36 : 1.22), isThumb ? 0.92 : 0.86,
      (along) => radius * (thick(3 + along / bone(2)) - 0.07 * bell(3 + along / bone(2), 2.75, 0.35)));
  };
  fingers.forEach(({ joints }, f) => digit(joints.map((p) => flip(p.clone())), FINGER[f]!, v3(0, 1, 0), false));
  digit(thumb.map((p) => flip(p.clone())), THUMB, flip(thumbBack.clone()), true);
  return sculpt.build();
}

/** Toes of a left foot from the big one outwards: where they leave the foot, their length and their thickness. */
const TOES: readonly (readonly [x: number, z: number, length: number, r: number, out: number])[] = [
  [-0.0312, 0.15, 0.037, 0.0124, 0.05], [-0.0095, 0.1515, 0.031, 0.0084, 0.02], [0.0076, 0.146, 0.027, 0.008, -0.02], [0.0227, 0.137, 0.0235, 0.0077, -0.06], [0.0366, 0.1235, 0.0205, 0.0076, -0.12],
];
const footHalfWidth = curve([[-0.066, 0.008], [-0.062, 0.0175], [-0.045, 0.0285], [-0.02, 0.0315], [0.02, 0.0335], [0.06, 0.0385], [0.1, 0.0455], [0.128, 0.0478], [0.15, 0.0465]]);
const footTop = curve([[-0.066, 0.022], [-0.06, 0.04], [-0.045, 0.062], [-0.02, 0.082], [0.02, 0.083], [0.05, 0.068], [0.09, 0.049], [0.125, 0.032], [0.15, 0.0195]]);

/**
 * A bare left foot with five toes, ankle bones and shin. Ankle above the origin, toes along +Z. The sole lies at
 * zero. `shinBack` moves the top of the shin back, in metres, so it stays inside the robe of a man who bends or
 * walks.
 */
function sculptFoot(sculpt: Sculpt, detail: Detail, mirror: boolean, place4: THREE.Matrix4, shinBack = 0): void {
  const { tier } = detail;
  const m = mirror ? -1 : 1;
  const q = new THREE.Vector3();
  const write = (o: Vertex, x: number, y: number, z: number): void => {
    q.set(x * m, y, z).applyMatrix4(place4);
    o.x = q.x; o.y = q.y; o.z = q.z;
  };
  // Columns run along the middle of each toe and each gap. The sole needs few.
  const across = [
    [[-1, -0.9, -0.78, -0.655, -0.535, -0.4, -0.266, -0.17, -0.075, 0.015, 0.106, 0.2, 0.29, 0.37, 0.447, 0.53, 0.611, 0.68, 0.755, 0.83, 0.906, 0.96, 1], [0.6, 0.15, -0.35]],
    [[-1, -0.78, -0.535, -0.266, -0.075, 0.106, 0.29, 0.447, 0.611, 0.755, 0.906, 1], [0.35, -0.35]],
  ][tier]?.map((side, below) => side.map((x) => {
    const a = Math.asin(spow(x, 1 / 0.8));
    return below ? Math.PI - a : a;
  })).flat();
  const sides = by(detail, 0, 0, 6, 4);
  const angles = across ? [...across, across[0]! + TAU] : Array.from({ length: sides + 1 }, (_, j) => (j / sides) * TAU);
  const lines = [
    [-0.066, -0.063, -0.056, -0.045, -0.03, -0.01, 0.015, 0.04, 0.065, 0.088, 0.107, 0.121, 0.132, 0.141, 0.15],
    [-0.066, -0.06, -0.04, -0.01, 0.03, 0.07, 0.105, 0.128, 0.15],
    [-0.066, -0.05, 0.0, 0.07, 0.13],
    [-0.066, -0.01, 0.07],
  ][tier]!;
  // Far away the foot runs on to the ends of the toes.
  const reach = tier < 2 ? 0 : 0.024;
  sculpt.grid(lines.length + 1, angles.length - 1, (i, j, o) => {
    const edge = i === 0 || i === lines.length + 1;
    let z = lines[clamp(i - 1, 0, lines.length - 1)]! + (i === lines.length + 1 ? 0.003 + reach : 0);
    const a = angles[j]!;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const w = i ? footHalfWidth(z) : 0;
    const ahead = smoothstep(z, 0.05, 0.15);
    // The outline swings inwards at the ball of the foot, and the arch lifts on the inner side.
    let x = w * spow(s, 0.8) - 0.006 * ahead;
    const arch = (s < 0 ? 1 : 0) * 0.014 * bell(z, 0.045, 0.034) * Math.abs(s);
    const high = footTop(z) * (1 - 0.1 * s * bell(z, 0.07, 0.05));
    let y = c > 0 ? 0.012 + (high - 0.012) * c ** 0.78 * (1 - 0.25 * Math.abs(s)) : 0.012 * (1 - Math.abs(c) ** 0.6) + arch * 0.6;
    let k = c < -0.3 ? 0.6 : 0.97;
    if (z > 0.06 && tier < 2) {
      // Towards the little toe the foot is shorter. Over each toe the skin lies close and ends in a clean line.
      let at = 0;
      while (at < 4 && x > (TOES[at]![0] + TOES[at + 1]![0]) / 2) at++;
      const next = TOES[Math.min(4, at + (x > TOES[at]![0] ? 1 : 0))]!;
      const last = TOES[Math.max(0, at - (x > TOES[at]![0] ? 0 : 1))]!;
      const line = next === last ? next[1] : lerp(last[1], next[1], clamp((x - last[0]) / (next[0] - last[0]), 0, 1));
      z += (line - 0.15) * ahead;
      // In front of the ball the sides follow the outer toes.
      x = lerp(x, clamp(x, TOES[0]![0] - TOES[0]![3] * 0.97, TOES[4]![0] + TOES[4]![3] * 0.95), smoothstep(z, line - 0.034, line - 0.008));
      const [middle, , , r] = TOES[at]!;
      const hump = Math.sqrt(Math.max(0, r * r - (x - middle) ** 2));
      const wrap = smoothstep(z, line - 0.026, line - 0.006);
      if (c > 0 && !edge) y = lerp(y, Math.max(0.011, r * 1.32 + hump - lerp(-0.0006, 0.003, smoothstep(z, line - 0.01, line))), wrap);
      k *= 1 - 0.35 * wrap * (1 - hump / r) * (c > 0 ? 1 : 0);
      // Tendons run to the toes.
      y += Math.max(0, c) * 0.0016 * (hump / r) * bell(z, 0.1, 0.03);
    }
    write(o, x, edge ? 0.0125 : y, z);
    [o.u, o.v] = skinUV(a / Math.PI, (z + 0.07) * 4);
    // Skin is darker and redder where it bears weight.
    const worn = 0.06 * (1 - smoothstep(y, 0.006, 0.03));
    o.r = k; o.g = k * (0.985 - worn); o.b = k * (0.97 - worn);
  }, { closed: true });
  if (tier === 3) return;
  const shin = by(detail, 4, 2, 1, 1);
  const cols = by(detail, 16, 10, 6, 4);
  sculpt.grid(shin, cols, (i, j, o) => {
    const f = i / shin;
    // Cap inner shin cleanly above the 0.066 m walking hem so ramped stride pitch never pokes through the Ketones.
    const y = lerp(0.045, 0.16, f);
    const a = (j / cols) * TAU;
    const r = curve([[0, 0.022], [0.14, 0.0325], [0.3, 0.034], [1, 0.046]])(f);
    const heel = Math.cos(a) < 0 ? lerp(0.92, 1.12, smoothstep(f, 0, 0.3)) : 1;
    write(o, Math.sin(a) * r * 0.94, y, -0.012 - f * 0.012 - shinBack * f ** 1.4 + Math.cos(a) * r * heel);
    [o.u, o.v] = skinUV(a / Math.PI, 0.6 + f);
    const k = lerp(0.95, 0.45, f);
    o.r = k; o.g = k * 0.985; o.b = k * 0.97;
  }, { closed: true });
  if (tier > 1) return;
  // Ankle bones: the inner one sits higher and further forward.
  const uv = skinUV(0.4, 0.5);
  for (const [x, y, z] of [[-0.0315, 0.083, -0.004], [0.0325, 0.072, -0.012]] as const) {
    sculpt.blob(new THREE.Matrix4().multiplyMatrices(place4, place(x * m, y, z, 0.0085, 0.0125, 0.0115)), by(detail, 10, 6, 6, 6), [0.97, 0.955, 0.94], uv);
  }
  for (const [x, z, length, r, out] of TOES) {
    const big = r > 0.01;
    // The small toes arch up at their joint and press their tips on the floor.
    const n = by(detail, 6, 3, 1, 1);
    const at = (f: number): V3 => {
      const along = lerp(-0.012, length - r * 0.86, f);
      return v3((x - out * Math.max(0, along)) * m, r * (big ? 1.06 + 0.22 * (1 - f) : 1.0 + 0.3 * (1 - f) + 0.42 * bell(f, 0.42, 0.28) * (1 - f * 0.4)), z + along);
    };
    const path = Array.from({ length: n + 1 }, (_, k) => at(k / n).applyMatrix4(place4));
    const thick = big ? curve([[0, 0.8], [0.3, 0.98], [0.62, 0.95], [0.85, 1.04], [1, 0.86]]) : curve([[0, 0.8], [0.3, 0.94], [0.55, 0.92], [0.85, 1.04], [1, 0.84]]);
    sculpt.tube(path, (t) => r * thick(t), detail.digit, {
      domeEnd: true, uv: (t, a) => skinUV(x * 8 + Math.cos(a) * 0.06, 0.86 + t * 0.15),
      color: (t, a) => {
        const k = (0.8 + 0.2 * smoothstep(t, 0.2, 0.6)) * (1 - 0.22 * Math.max(0, -Math.sin(a)));
        const rosy = 0.07 * smoothstep(t, 0.7, 1);
        return [k, k * (0.97 - rosy), k * (0.95 - rosy)];
      },
    });
    if (tier === 0) {
      const tip = path[n]!;
      const last = tip.clone().sub(path[n - 1]!).normalize();
      const back = v3(0, 1, 0).transformDirection(place4).addScaledVector(last, -last.dot(v3(0, 1, 0).transformDirection(place4))).normalize();
      const span = path[n]!.distanceTo(path[0]!);
      setNail(sculpt, tip, last, back, r * thick(1), r * (big ? 1.3 : 1.02), big ? 0.98 : 0.8, (along) => r * thick(1 + along / span));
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
  [0.05, 0.184], [0.35, 0.18], [0.6, 0.176], [0.8, 0.174], [0.92, 0.17], [1.0, 0.164], [1.07, 0.158], [1.13, 0.158], [1.2, 0.168],
  [1.27, 0.176], [1.33, 0.182], [1.37, 0.182], [1.395, 0.172], [1.418, 0.145], [1.44, 0.107], [1.46, 0.078], [1.478, 0.0665],
]);
const torsoFront = curve([
  [0.05, 0.148], [0.35, 0.145], [0.6, 0.139], [0.8, 0.134], [0.92, 0.129], [1.0, 0.122], [1.07, 0.115], [1.13, 0.116], [1.2, 0.121],
  [1.27, 0.122], [1.33, 0.115], [1.37, 0.106], [1.4, 0.096], [1.422, 0.085], [1.442, 0.075], [1.46, 0.067], [1.478, 0.06],
]);
const torsoBack = curve([
  [0.05, 0.148], [0.35, 0.142], [0.6, 0.136], [0.8, 0.131], [0.92, 0.126], [1.0, 0.114], [1.07, 0.104], [1.13, 0.104], [1.2, 0.11],
  [1.27, 0.117], [1.33, 0.118], [1.37, 0.114], [1.4, 0.106], [1.422, 0.097], [1.442, 0.086], [1.46, 0.075], [1.478, 0.067],
]);

/** Round crests with narrow valleys, the way hanging cloth folds. */
const crest = (x: number): number => 2 * (0.5 + 0.5 * Math.cos(x)) ** 0.66 - 1;

interface Drape { out: number; shade: number }
/** Organic pleats gathered at the sash, softened against rigid fluting, merging gracefully toward the hem. */
function pleats(theta: number, y: number, seed: number): Drape {
  const s = seed * 1.7;
  const t = clamp((1.06 - y) / 1.0, 0, 1);
  const w = theta + 0.12 * Math.sin(2 * theta + s) + 0.06 * Math.sin(5 * theta + 2 * s) + 0.055 * Math.sin(3 * theta + y * 2.9 + s);
  const wide = crest(7 * w + 0.9 * Math.sin(y * 2.1 + s));
  const fine = crest(15 * w + s + 0.75 * Math.sin(y * 3.8));
  const merge = smoothstep(t, 0.04, 0.60);
  const fold = fine * (0.68 - 0.42 * merge) + wide * merge;
  const waistCinch = -0.0055 * bell(y, 1.11, 0.065);
  let out = fold * (0.0028 + 0.0085 * t ** 0.85) + waistCinch;
  let shade = lerp(1, 0.58 + 0.42 * smoothstep(fold, -0.95, 0.35), 0.42 + 0.58 * smoothstep(t, 0, 0.35));
  if (y > 1.06) {
    // Cloth above the sash: gathers rising from the belt and natural tension pulls from the shoulders.
    const up = crest(14 * w + s);
    const gather = bell(y, 1.175, 0.085);
    const pull = Math.sin(6 * theta + y * 14 * Math.cos(theta) + s);
    out = 0.0040 * up * gather + 0.0026 * pull * bell(y, 1.31, 0.085) + waistCinch;
    shade = 1 - 0.27 * gather * smoothstep(-up, -0.2, 0.9) - 0.09 * smoothstep(-pull, 0.2, 1) * bell(y, 1.31, 0.08);
  }
  // Richer overhang blousing spilling naturally over the Avnet sash.
  out += 0.013 * bell(y, 1.224, 0.028) + 0.006 * bell(y, 1.02, 0.036);
  shade *= 1 - 0.30 * bell(y, 1.055, 0.018) - 0.22 * bell(y, 1.198, 0.012);
  // Shade between the arm and the ribs.
  shade *= 1 - 0.24 * smoothstep(Math.abs(Math.sin(theta)), 0.75, 1) * bell(y, 1.2, 0.17);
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

  /**
   * How far each point of a garment goes with the trunk when the man bends at the waist: not at all below the hips,
   * and all the way from the ribs up. It depends on the place alone, so garments over each other bend as one.
   */
  share(geometry: THREE.BufferGeometry): void {
    if (geometry.attributes.follow) return;
    const position = geometry.getAttribute('position');
    const a = this.folds ? 0.8 : this.lean / 2;
    const [from, to] = this.folds ? [0.02, 0.17] : [-0.04, 0.28];
    const follow = new Float32Array(position.count);
    for (let i = 0; i < position.count; i++) {
      follow[i] = smoothstep((position.getY(i) - this.hipY) * Math.cos(a) + (position.getZ(i) - this.hipZ) * Math.sin(a), from, to);
    }
    geometry.setAttribute('follow', new THREE.BufferAttribute(follow, 1));
  }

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
/** How far a deep breath lifts the shoulders, in metres. */
const SHOULDER_LIFT = 0.003;
/** Stride targets are modelled for a foot this far forward. */
const STRIDE_UNIT = 0.12;

const hemWeight = (y: number): number => clamp((0.98 - y) / 0.93, 0, 1) ** 1.7;

function clothMorph(theta: number, y: number, walking: boolean): number[] {
  const w = hemWeight(y);
  const chest = 0.0042 * bell(y, 1.31, 0.1) * (0.45 + 0.55 * Math.max(0, Math.cos(theta)));
  const out = [
    w * 0.01 * (1 + 0.45 * Math.sin(3 * theta)), 0, 0,
    0, 0, w * 0.01 * (1 + 0.45 * Math.cos(2 * theta + 1)),
    // Breath fills the chest and lifts the shoulders.
    Math.sin(theta) * chest * 0.5, SHOULDER_LIFT * smoothstep(y, 1.24, 1.37), Math.cos(theta) * chest,
  ];
  if (walking) {
    const leg = clamp((0.92 - y) / 0.85, 0, 1) ** 0.72;
    for (const side of [1, -1]) {
      const near = smoothstep(Math.sin(theta) * side, -0.15, 0.35);
      out.push(0, leg * near * 0.012 * Math.max(0, Math.cos(theta)), STRIDE_UNIT * leg * near);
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
  /** Folds of this garment, where it does not share those of all layers. */
  readonly drape?: (theta: number, y: number) => Drape;
  /** Lifts or lowers the cloth. */
  readonly sag?: (theta: number, y: number) => number;
  /** The lower edge rolls inwards and up behind the cloth. */
  readonly roll?: boolean;
  /** Places where the cloth runs out onto the arms. */
  readonly holes?: readonly Armhole[];
}

const garmentPoint = (theta: number, y: number, out: number, p: V3): V3 => {
  const s = spow(Math.sin(theta), 0.88);
  const c = spow(Math.cos(theta), 0.88);
  return p.set(s * (torsoWidth(y) + out), y, c * ((c > 0 ? torsoFront(y) : torsoBack(y)) + out));
};

/** The direction around the body, from the front, in which a point of a garment lies. */
const bearing = (x: number, y: number, z: number): number =>
  Math.atan2(spow(x / torsoWidth(y), 1 / 0.88), spow(z / (z > 0 ? torsoFront(y) : torsoBack(y)), 1 / 0.88));

/** `count` + 1 numbers from 0 to 1 that lie closer together where `density` is higher. */
function spread(count: number, density: (f: number) => number): number[] {
  const cells = 200;
  const sum = [0];
  for (let k = 0; k < cells; k++) sum.push(sum[k]! + density((k + 0.5) / cells));
  let k = 0;
  return Array.from({ length: count + 1 }, (_, i) => {
    const want = (i / count) * sum[cells]!;
    while (k < cells - 1 && sum[k + 1]! < want) k++;
    return Math.min(1, (k + (want - sum[k]!) / (sum[k + 1]! - sum[k]!)) / cells);
  });
}

/** Rows of cloth in one metre, relative to a hanging skirt. The shoulders curve, and the sash draws folds. */
const rowDensity = (y: number): number => 1 + 5 * smoothstep(y, 1.32, 1.4) + 2.4 * bell(y, 1.15, 0.07);
/** Heights of `rows` + 1 rows, close together where the cloth bends. */
const clothRows = (from: number, to: number, rows: number): number[] =>
  spread(rows, (f) => rowDensity(lerp(from, to, f))).map((f) => lerp(from, to, f));

/** How far each gather at the sash runs up the tunic, from 0 to 1. Cloth never gathers evenly. */
const GATHERS = [0.55, 0.2, 0.9, 0.35, 0.7, 0.1, 0.45, 1, 0.3, 0.6, 0.15, 0.8, 0.4, 0.95, 0.25, 0.65, 0.5] as const;
/** Where the cloth that falls over the sash ends. */
const BLOUSE_HEM = 1.186;
/**
 * The cloth of a tunic above its sash, for men who wear nothing over it. It is drawn up through the sash and
 * falls back over it, so it hangs from the chest in gathers and stands off the body at the waist.
 */
function blouse(theta: number, y: number, seed: number): Drape {
  const s = seed * 2.3;
  const up = Math.max(0, y - BLOUSE_HEM);
  const w = theta + 0.07 * Math.sin(3 * theta + s) + 0.035 * Math.sin(7 * theta + 2 * s) + 0.22 * up * Math.sin(2 * theta + s);
  const g = euclideanModulo((w / TAU) * GATHERS.length, GATHERS.length);
  const reach = GATHERS[(Math.floor(g) + seed * 5) % GATHERS.length]!;
  const ridge = Math.sin(Math.PI * (g % 1)) ** 0.8;
  const strength = (0.62 + 0.38 * reach) * (1 - smoothstep(up, 0.025 + 0.05 * reach, 0.075 + 0.17 * reach));
  const gather = ridge * strength;
  // The arms press the cloth against the ribs.
  const side = 1 - 0.24 * Math.sin(theta) ** 4;
  const fall = smoothstep(1.36 - y, 0, 0.15);
  // It rolls inwards at its lower edge.
  const roll = 0.8 + 0.2 * Math.sqrt(1 - (1 - clamp(up / 0.028, 0, 1)) ** 2);
  // Broad folds hang from the chest, and tension folds spread from each armpit.
  const hang = crest(6 * w + 1.1 + s + 5 * up * Math.sin(theta)) * bell(y, 1.285, 0.07) * (1 - 0.5 * strength);
  let drag = 0;
  for (const arm of [1, -1]) {
    const across = (euclideanModulo(theta - arm * 1.3 + Math.PI, TAU) - Math.PI) * 0.17;
    const rise = y - 1.322;
    const r = Math.hypot(across, rise);
    drag += crest(Math.atan2(rise, Math.abs(across) + 0.01) * 6.5 + s + arm + (across * arm > 0 ? 1.3 : 0)) * smoothstep(r, 0.015, 0.055) * Math.exp(-((r / 0.125) ** 2));
  }
  // Over the shoulder the cloth lies flat.
  drag *= 1 - smoothstep(y, 1.335, 1.375);
  return {
    out: (0.0108 * fall * side + 0.0102 * gather * side) * roll + 0.0038 * hang + 0.0046 * drag,
    shade: (1 - 0.4 * (1 - ridge) ** 1.5 * strength) * (1 - 0.15 * smoothstep(-hang, 0, 1)) * (1 - 0.2 * smoothstep(-drag, 0, 0.8))
      * (1 - 0.3 * bell(y, BLOUSE_HEM, 0.012)) * (1 - 0.2 * smoothstep(Math.abs(Math.sin(theta)), 0.75, 1) * bell(y, 1.22, 0.12)),
  };
}
/** The lower edge of that cloth is uneven. */
const blouseHem = (theta: number, y: number, seed: number): number =>
  smoothstep(1.26 - y, 0, 0.07) * (0.0045 * Math.sin(3 * theta + seed * 2 + 1) + 0.003 * Math.sin(8 * theta + seed) - 0.003);

/** One draped garment layer around the body. */
function drapeSheet(sculpt: Sculpt, o: SheetOptions): void {
  const cols = o.cols ?? o.detail.robeCols;
  const rows = o.rows ?? o.detail.robeRows;
  const [t0, t1] = o.theta ?? [-Math.PI, Math.PI];
  const closed = !o.theta;
  const heights = clothRows(o.from, o.to, rows);
  for (const e of o.detail.tier < 3 ? o.edges ?? [] : []) heights.push(e + 0.0004, e - 0.0004);
  // A man who folds at the hips needs more rows there to bend round.
  if (o.posture.folds && o.detail.tier < 3) {
    clothRows(o.from, o.to, rows).forEach((h, i, all) => {
      if (i && h < 1.2 && h > 0.6) for (let k = 1; k < 3; k++) heights.push(lerp(all[i - 1]!, h, k / 3));
    });
  }
  heights.sort((a, b) => b - a);
  const turned = o.turnHem ?? true;
  const extra = turned && o.detail.tier < 2 ? 3 : 0;
  const p = new THREE.Vector3();
  const away = new THREE.Vector3();
  /** Points that lie on the common surface of trunk and sleeve, with their share in its normal. */
  const shared = new Map<number, { hole: Armhole; at: V3; near: number }>();
  sculpt.grid(heights.length - 1 + extra, cols, (i, j, v) => {
    const theta = lerp(t0, t1, j / cols);
    const under = Math.max(0, i - heights.length + 1);
    const edge = heights[Math.min(i, heights.length - 1)]!;
    const y = edge + (o.roll ? [0, -0.0035, 0.001, 0.016][under]! : under > 1 ? (under - 1) * 0.03 : 0);
    const d = o.drape ? o.drape(theta, o.roll ? edge : y) : pleats(theta, y, o.seed);
    const out = d.out * (o.fold ?? 1) + (o.out?.(y) ?? 0) - (under ? (o.roll ? [0, 0.004, 0.0095, 0.012][under]! : 0.004 + under * 0.0015) : 0);
    garmentPoint(theta, y, out, p);
    // Hem lies slightly higher in front, clear of the toes.
    const low = 1 - smoothstep(y, 0.03, 0.35);
    p.y += low * 0.014 * Math.cos(theta) + (o.sag?.(theta, y) ?? 0);
    if (o.walking) v.m = clothMorph(theta, y, true);
    else v.m = clothMorph(theta, y, false);
    o.posture.apply(p);
    let joined = 0;
    if (o.holes && !under && y > 1.2) {
      const a = o.posture.angle(y);
      away.set(Math.sin(theta), -Math.sin(a) * Math.cos(theta), Math.cos(a) * Math.cos(theta));
      for (const hole of o.holes) {
        const rise = hole.lift(p, away);
        if (!rise) continue;
        joined = hole.fill;
        p.addScaledVector(away, rise);
        // Past the seam it goes down out of sight under the sleeve.
        const past = hole.offTrunk - hole.offArm;
        shared.set(i * (cols + 1) + j, { hole, at: p.clone(), near: past > 0 ? 1 : hole.near });
        if (past > 0) p.addScaledVector(away, -Math.min(rise + 0.01, past * 0.5));
      }
    }
    v.x = p.x; v.y = p.y; v.z = p.z;
    const uv = o.uv?.(theta, y);
    v.u = uv ? uv[0] : (theta / TAU) * 4;
    v.v = uv ? uv[1] : y / LINEN_TILE;
    const c = o.tint?.(y, theta) ?? WHITE;
    const k = d.shade * (under ? 0.5 : 1) * (1 - 15 * joined);
    // Shade in linen is warm, because the light in a fold has bounced off cloth.
    v.r = c[0] * k; v.g = c[1] * k * lerp(0.975, 1, k); v.b = c[2] * k * lerp(0.93, 1, k);
  }, {
    closed,
    normal: (i, j, n) => {
      const on = shared.get(i * (cols + 1) + j);
      return on ? on.hole.ease(on.at, smoothstep(on.near, 0, 0.5), n) : n;
    },
  });
}

interface ArmPath { points: V3[]; shoulder: V3; elbow: V3; wrist: V3 }
/** Steps along the path of an arm. A sleeve picks its rows from them. */
const ARM_STEPS = 120;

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
  const inside = shoulder.clone().add(v3(-side * 0.055, 0.006, 0));
  const up = elbow.clone().sub(shoulder).normalize();
  const down = wrist.clone().sub(elbow).normalize();
  const r = 0.085;
  const path = new THREE.CurvePath<V3>();
  const start = shoulder.clone().addScaledVector(up, 0.06);
  path.add(new THREE.QuadraticBezierCurve3(inside, shoulder.clone().add(v3(side * 0.01, 0.004, 0)), start));
  path.add(new THREE.LineCurve3(start, elbow.clone().addScaledVector(up, -r)));
  path.add(new THREE.QuadraticBezierCurve3(elbow.clone().addScaledVector(up, -r), elbow.clone().addScaledVector(up, -0.01).addScaledVector(down, 0.01), elbow.clone().addScaledVector(down, r)));
  path.add(new THREE.LineCurve3(elbow.clone().addScaledVector(down, r), wrist));
  return { points: path.getSpacedPoints(steps), shoulder, elbow, wrist };
}

interface SleeveOptions {
  readonly detail: Detail;
  readonly seed: number;
  readonly cuff?: RGB;
  readonly wide: number;
  /** The sleeve is sewn to the tunic. Otherwise it comes out from under a Me'il. */
  readonly sewn: boolean;
}

/** Radius of the cloth around an arm, for a sleeve of this width. The shoulder slopes on into the arm on top. */
const linenAround = (wide: number) => (t: number, up: number): number => {
  const f = Math.min(1, t / CUFF);
  return sleeveRadius(f) * lerp(1, wide, smoothstep(f, 0.2, 0.8)) * (1 - 0.12 * smoothstep(up, 0.2, 1) * (1 - smoothstep(f, 0.12, 0.3)));
};

/** Radius of the cloth around an arm, from the shoulder to the wrist. */
const sleeveRadius = curve([[0, 0.05], [0.06, 0.0545], [0.13, 0.0572], [0.2, 0.0565], [0.32, 0.0535], [0.46, 0.05], [0.56, 0.0495], [0.75, 0.0462], [0.9, 0.0438], [1, 0.0442]]);
/** A sleeve ends just above the wrist bone, at this part of the path of the arm. */
const CUFF = 0.965;

/** Where a point near the shoulders of a posed man lies on the upright body. */
function uprightAt(p: V3, posture: Posture): V3 {
  const base = posture.apply(v3(0, SHOULDER.y, 0));
  const a = posture.angle(SHOULDER.y);
  return v3(p.x, SHOULDER.y + (p.y - base.y) * Math.cos(a) + (p.z - base.z) * Math.sin(a), (p.z - base.z) * Math.cos(a) - (p.y - base.y) * Math.sin(a));
}

/** Cloth does not follow the sharp corner between arm and trunk. It leaves both over this distance. */
const ARMPIT = 0.06;

/**
 * The place where the cloth around an arm meets that of the trunk. Near it both lie on one smooth surface, so
 * they run into each other without a step or a corner, in every pose.
 */
class Armhole {
  /** How far the last point measured stands off the cloth of the arm and off that of the trunk. Negative inside. */
  offArm = 0;
  offTrunk = 0;
  /** 1 in the corner, and 0 where the two cloths no longer affect each other. */
  near = 0;
  /** Distance over which they affect each other there. */
  private span = 0;
  /** How deep the corner is filled at that point. Little light reaches it. */
  get fill(): number { return (this.span * this.near ** 2) / 4; }
  /** The middle of the arm at the last `ring`, the direction from it and that of the arm. */
  readonly middle = new THREE.Vector3();
  readonly dir = new THREE.Vector3();
  readonly tangent = new THREE.Vector3();
  private readonly frames: readonly Frame[];
  private readonly at = new THREE.Vector3();
  private readonly step = new THREE.Vector3();

  constructor(
    readonly arm: ArmPath,
    private readonly posture: Posture,
    /** Radius of the cloth around the arm. `up` is 1 on top, where the shoulder slopes on into the arm. */
    readonly around: (t: number, up: number) => number,
    /** How far the cloth of the trunk stands off the body. */
    private readonly trunk: (theta: number, y: number) => number,
    private readonly corner: number,
  ) {
    this.frames = transportFrames(arm.points);
  }

  /** Go to the part `t` of the arm and the angle `a` around it. Returns the radius of the cloth there. */
  ring(t: number, a: number): number {
    const { points } = this.arm;
    const at = clamp(t, 0, 1) * (points.length - 1);
    const k = Math.min(points.length - 2, Math.floor(at));
    const f = at - k;
    const { side, up, tangent } = this.frames[k]!;
    const next = this.frames[k + 1]!;
    this.middle.lerpVectors(points[k]!, points[k + 1]!, f);
    this.tangent.lerpVectors(tangent, next.tangent, f).normalize();
    this.dir.lerpVectors(side, next.side, f).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a) * (1 - f)).addScaledVector(next.up, Math.sin(a) * f).normalize();
    return this.around(t, this.dir.y);
  }

  /** Distance of a point from the common surface. */
  measure(p: V3): number {
    const { points } = this.arm;
    const { at, step } = this;
    const last = points.length - 1;
    this.offArm = Infinity;
    for (let i = 0; i < last / 2; i += 2) {
      const from = points[i]!;
      step.subVectors(points[i + 2]!, from);
      const f = clamp(at.subVectors(p, from).dot(step) / step.lengthSq(), 0, 1);
      at.addScaledVector(step, -f);
      const far = at.length();
      const up = at.y / Math.max(far, 1e-4);
      const t = (i + 2 * f) / last;
      const d = far - this.around(t, up);
      if (d >= this.offArm) continue;
      this.offArm = d;
      // On top the shoulder runs on into the arm, and little is left to bridge. Below the armpit the arm only lies against the ribs.
      this.span = this.corner * lerp(1, 0.28, smoothstep(up, 0, 0.65)) * (1 - smoothstep(t, 0.22, 0.4));
    }
    const { x, y, z } = uprightAt(p, this.posture);
    const far = ((Math.abs(x) / torsoWidth(y)) ** (2 / 0.88) + (Math.abs(z) / (z > 0 ? torsoFront(y) : torsoBack(y))) ** (2 / 0.88)) ** 0.44;
    this.offTrunk = (1 - 1 / Math.max(far, 0.05)) * Math.hypot(x, z) - this.trunk(bearing(x, y, z), y);
    const both = Math.max(0, this.span - Math.abs(this.offArm - this.offTrunk));
    this.near = this.span ? both / this.span : 0;
    return Math.min(this.offArm, this.offTrunk) - (both * this.near) / 4;
  }

  /** How far a point on one of the two cloths has to go along `dir` to lie on the common surface. */
  lift(p: V3, dir: V3): number {
    if (!this.corner || p.x * this.arm.shoulder.x < 0) return 0;
    const q = new THREE.Vector3();
    const off = (far: number): number => this.measure(q.copy(p).addScaledVector(dir, far));
    if (off(0) > -1e-5) return 0;
    let low = 0;
    let high = this.corner * 0.27;
    for (let k = 0; k < 9; k++) {
      const mid = (low + high) / 2;
      if (off(mid) < 0) low = mid;
      else high = mid;
    }
    off(high);
    return high;
  }

  /** Where the arm first comes out of the trunk, at an angle around it. */
  start(a: number): number {
    const steps = this.arm.points.length - 1;
    const p = new THREE.Vector3();
    const end = Math.round(steps * 0.28);
    let before = 0;
    for (let k = 0; k <= end; k++) {
      const r = this.ring(k / steps, a);
      this.measure(p.copy(this.middle).addScaledVector(this.dir, r));
      // On the common surface both stand off by a quarter of the span.
      this.measure(p.addScaledVector(this.dir, this.span / 4));
      const s = this.offTrunk - this.offArm;
      if (s >= 0) return k ? (k - s / (s - before)) / steps : 0;
      before = s;
    }
    return end / steps;
  }

  /** The point where the arm comes out of the trunk, at an angle around it. */
  edge(a: number): V3 {
    const r = this.ring(this.start(a), a);
    return this.middle.clone().addScaledVector(this.dir, r);
  }

  /** Turn a normal towards that of the common surface at `p`. */
  ease(p: V3, share: number, normal: V3): V3 {
    if (!share) return normal;
    const q = new THREE.Vector3();
    const slope = (x: number, y: number, z: number): number => this.measure(q.set(p.x + x, p.y + y, p.z + z)) - this.measure(q.set(p.x - x, p.y - y, p.z - z));
    const h = 0.0015;
    const common = v3(slope(h, 0, 0), slope(0, h, 0), slope(0, 0, h)).normalize();
    return normal.lerp(common, share).normalize();
  }
}

/**
 * A linen sleeve over the shoulder, upper arm, elbow and forearm, sagging under its own weight. It is woven
 * apart and sewn to the tunic (Rambam, Klei HaMikdash 8:16).
 */
function drapeSleeve(sculpt: Sculpt, hole: Armhole, o: SleeveOptions): void {
  const { tier } = o.detail;
  const { arm, middle, dir, tangent } = hole;
  const last = arm.points.length - 1;
  const cols = o.detail.sleeveCols;
  const lengths = [0];
  for (let i = 1; i <= last; i++) lengths.push(lengths[i - 1]! + arm.points[i]!.distanceTo(arm.points[i - 1]!));
  const total = lengths[last]! * CUFF;
  let elbow = 0;
  arm.points.forEach((p, i) => { if (p.distanceToSquared(arm.elbow) < arm.points[elbow]!.distanceToSquared(arm.elbow)) elbow = i; });
  const elbowAt = lengths[elbow]!;
  const inner = arm.shoulder.clone().add(arm.wrist).multiplyScalar(0.5).sub(arm.elbow).normalize();
  const bent = smoothstep(1 - arm.shoulder.distanceTo(arm.wrist) / (ARM_UPPER + ARM_FORE), 0, 0.3);

  // Each column begins where the arm comes out of the trunk there. Further down the rows lie square to the arm.
  const square = 0.45;
  const first = Array.from({ length: cols }, (_, j) => (tier < 3 ? hole.start((j / cols) * TAU) / CUFF : 0));
  const from = Array.from({ length: cols + 1 }, (_, j) => {
    // Smooth, and never later than the arm comes out.
    const at = (k: number): number => Math.min(...[-1, 0, 1].map((n) => first[(j + k + n + cols) % cols]!));
    return Math.max(0, (at(-1) + 2 * at(0) + at(1)) / 4 - (o.sewn ? 0 : 0.03));
  });
  // Rows lie closer where the cloth bunches: in the bend of the elbow, at the cuff and at the armhole.
  type Row = { f: number; under?: number; dyed?: boolean; tuck?: number };
  const rows: Row[] = spread(o.detail.sleeveRows, (f) =>
    1 + 1.9 * bell(f * total, elbowAt, 0.085) + 1.1 * bell(f, 1, 0.08) + 0.9 * bell(f, 0.05, 0.1)).map((f) => ({ f }));
  if (o.cuff) {
    // A coloured cuff begins at a doubled row, so its edge is sharp.
    const edge = Math.max(1, rows.findIndex(({ f }) => f > 0.93));
    const { f } = rows[edge]!;
    for (const row of rows.slice(edge)) row.dyed = true;
    rows.splice(edge, 0, { f });
  }
  // Solid rounded folded cuff hem + deep shadowed inner sleeve lining (blocks back-wall bleed past the wrist).
  const underCount = by(o.detail, 4, 3, 1, 0);
  if (underCount === 1) rows.push({ f: 0.995, under: 1, dyed: !!o.cuff });
  else if (underCount === 3) {
    rows.push(
      { f: 1.003, under: 1, dyed: !!o.cuff },
      { f: 0.990, under: 2, dyed: !!o.cuff },
      { f: 0.76, under: 4, dyed: !!o.cuff },
    );
  } else if (underCount === 4) {
    rows.push(
      { f: 1.003, under: 1, dyed: !!o.cuff },
      { f: 0.992, under: 2, dyed: !!o.cuff },
      { f: 0.94, under: 3, dyed: !!o.cuff },
      { f: 0.72, under: 4, dyed: !!o.cuff },
    );
  }
  if (o.sewn && tier < 3) {
    // Behind the seam the cloth goes down under that of the trunk, gently at first, so no edge stands up.
    if (!tier) rows.splice(1, 0, { f: 0.011 });
    rows.unshift({ f: 0, tuck: 2 }, { f: 0, tuck: 1 });
  }

  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  const shared = new Map<number, { at: V3; near: number }>();
  /** Folds too fine for the rows of this detail level are only shaded. */
  const depth = by(o.detail, 1, 0.75, 0.35, 0);
  sculpt.grid(rows.length - 1, cols, (row, j, v) => {
    const { f, under = 0, dyed = false, tuck = 0 } = rows[row]!;
    const t = f < square ? lerp(from[j]!, square, f / square) : f;
    const a = (j / cols) * TAU;
    let r = hole.ring(t * CUFF, a);
    const k = Math.min(last - 1, Math.floor(t * CUFF * last));
    const along = lerp(lengths[k]!, lengths[k + 1]!, t * CUFF * last - k);
    const flat = Math.sqrt(Math.max(0, 1 - tangent.y ** 2));
    const below = Math.max(0, -dir.y) * flat;

    // The bent elbow crushes the cloth on its inner side. From there folds fan out around the arm.
    const s = along - elbowAt;
    const cos = clamp(dir.dot(inner) / Math.max(0.2, Math.sqrt(Math.max(0, 1 - tangent.dot(inner) ** 2))), -1, 1);
    const turn = q.crossVectors(inner, dir).dot(tangent);
    const arc = Math.acos(cos) * 0.052;
    const reach = Math.hypot(s, arc);
    const fan = crest(Math.atan2(s, arc + 0.006) * 9.5 + 1.5 * turn + o.seed) * smoothstep(reach, 0.006, 0.034) * Math.exp(-((reach / 0.105) ** 2));
    const crushed = crest(s * 190 + 2.2 * turn) * Math.exp(-((arc / 0.04) ** 2) - (s / 0.05) ** 2);
    const bunch = (0.9 * fan + 0.75 * crushed) * lerp(0.25, 1, bent);
    // Long slanting folds run down the upper arm and along the forearm, and hang lower under it.
    const calm = 1 - 0.7 * bent * Math.exp(-((s / 0.07) ** 2));
    const spiral = crest(2 * a + along * 25 + o.seed * 2 + 1.3 * Math.sin(along * 12 + o.seed) + 0.5 * Math.sin(3 * a)) * smoothstep(t, 0.12, 0.34) * calm;
    const fine = Math.sin(5 * a - along * 41 + o.seed + 1.1 * Math.sin(along * 23)) * smoothstep(t, 0.12, 0.35) * calm;
    // The cuff is gathered a little.
    const gather = crest(8 * a + o.seed + 1.5 * Math.sin(2 * a)) * smoothstep(t, 0.76, 1);
    let joined = 0;
    let filled = 0;
    let free = 1;
    if (o.sewn && tier < 3 && t < 0.5) {
      hole.measure(p.copy(middle).addScaledVector(dir, r));
      // The seam holds the cloth flat.
      free = lerp(smoothstep(hole.offTrunk, 0.004, 0.06), 1, smoothstep(t, 0.3, 0.5));
      joined = hole.lift(p, dir);
      filled = joined && hole.fill;
      if (joined) shared.set(row * (cols + 1) + j, { at: p.addScaledVector(dir, joined).clone(), near: hole.offTrunk < hole.offArm ? 1 : hole.near });
      // It lies on top of the cloth of the trunk.
      r += 0.0008 * (1 - smoothstep(f, 0.01, 0.08));
    }
    // Crisp woven cuff welt relief at the wrist (double-stitched Tashbetz hem on Ketones, piping groove on Levi'im cuff).
    const cuffWelt = tier < 2 && !under ? bell(t, 0.968, 0.016) * 0.0015 : 0;
    const cuffSeam = tier < 2 && !under ? bell(t, 0.934, 0.007) : 0;
    r += joined + free * depth * (0.0092 * bunch + 0.0052 * spiral + 0.0021 * fine + 0.0014 * gather) + cuffWelt;
    const sag = 0.03 * below ** 1.4 * smoothstep(t, 0.15, 0.82) * o.wide * (1 + 0.16 * spiral) * free * (under === 4 ? 0.15 : 1);
    if (under === 1) r -= underCount === 1 ? 0.004 : 0.0022;
    else if (under === 2) r -= 0.0048;
    else if (under === 3) r -= 0.0075;
    else if (under === 4) r = lerp(r, 0.015, 0.90);
    else r -= [0, 0.0022, 0.012][tuck]!;
    const back = [0, 0.006, 0.01][tuck]!;
    v.x = middle.x + dir.x * r - tangent.x * back;
    v.y = middle.y + dir.y * r - tangent.y * back - sag;
    v.z = middle.z + dir.z * r - tangent.z * back;
    v.u = (a / TAU) * 1.5;
    v.v = along / LINEN_TILE;
    let shade = (1 - 0.42 * free * smoothstep(-bunch, 0.02, 0.75)) * (1 - 0.24 * free * smoothstep(-spiral, 0, 1)) * (1 - 0.06 * smoothstep(-gather, 0, 1))
      * (1 - 0.18 * below) * (1 - 15 * filled);
    if (tier < 2) shade *= (1 - 0.16 * bell(t, 0.955, 0.006)) * (1 - 0.14 * cuffSeam) * (1 + 0.04 * bell(t, 0.972, 0.012));
    if (under === 1) shade *= 0.92;
    else if (under === 2) shade *= 0.76;
    else if (under === 3) shade *= 0.48;
    else if (under === 4) shade *= 0.18;
    const c = dyed ? o.cuff! : WHITE;
    v.r = c[0] * shade; v.g = c[1] * shade * lerp(0.975, 1, shade); v.b = c[2] * shade * lerp(0.93, 1, shade);
  }, {
    closed: true,
    normal: (row, j, n) => {
      const on = shared.get(row * (cols + 1) + j);
      return on ? hole.ease(on.at, smoothstep(on.near, 0, 0.5), n) : n;
    },
  });
}

// ---------------------------------------------------------------------------
// Avnet
// ---------------------------------------------------------------------------

/** Where the hanging ends take their stripes from the embroidery. Every winding shows the same band. */
const AVNET_STRIPES = { from: 0.665, width: 0.17 } as const;

/**
 * The sash: one band three fingers wide, wound over itself many times (Rambam, Klei HaMikdash 8:19), with a
 * knot and two hanging ends.
 */
function wrapAvnet(sculpt: Sculpt, o: {
  posture: Posture; detail: Detail; seed: number; walking: boolean; ends: readonly [number, number]; out?: number;
  /** Minimum radial clearance outside the underlying robe surface at `(theta, y)`. */
  envelope?: (theta: number, y: number) => number;
  /** The ends hang under a Me'il, so they follow the pleats closely. */
  under?: boolean;
}): void {
  const p = new THREE.Vector3();
  const { tier } = o.detail;
  const cols = Math.max(by(o.detail, 64, 36, 24, 16), o.detail.robeCols);
  // Far away the windings are one band.
  const layers = by(o.detail, 6, 6, 4, 1);
  const raise = o.out ?? 0;
  const rows = by(o.detail, 8, 4, 4, 3);
  /** The last windings lie in the middle, on top of the first. */
  const order = [0, 3, 5, 4, 2, 1];
  // Under a Me'il only the hanging ends come into sight.
  for (let k = 0; k < (o.under ? 0 : layers); k++) {
    const mid = layers > 1 ? lerp(1.09, 1.172, k / (layers - 1)) : 1.132;
    const turn = k * 2.4 + o.seed;
    const tilt = 0.0062 + 0.0028 * Math.sin(k * 2.1 + o.seed);
    const half = layers > 1 ? 1.5 * ETZBA : 0.07;
    const lift = raise + (layers > 1 ? 0.0085 + 0.0024 * order[k]! : 0.0145);
    sculpt.grid(rows, cols, (i, j, v) => {
      // Two rows at each edge give the cloth its thickness.
      const s = tier < 2 ? Math.sin(((i / rows) * 2 - 1) * (Math.PI / 2)) : (i / rows) * 2 - 1;
      const theta = (j / cols) * TAU - Math.PI;
      const wander = 0.0026 * Math.sin(2 * theta + k * 1.9 + o.seed) + 0.0013 * Math.sin(5 * theta + k);
      const y = mid + tilt * Math.cos(theta - turn) + wander - s * half;
      const edge = Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 12));
      const edgeClear = Math.abs(s) >= 0.999 ? 0.0012 : 0;
      // It is pulled tight, so it creases along its length; subtle 4-strand woven rib relief defines each color band.
      const crease = crest(s * 5.4 + 1.1 * Math.sin(theta * 2 + turn) + 0.6 * Math.sin(theta * 5 + k));
      const strandRib = tier < 2 ? Math.cos(s * Math.PI * 4) : 0;
      const baseOut = lift + 0.0036 * edge + edgeClear + (tier < 2 ? 0.0016 * crease + 0.00045 * strandRib * edge : 0);
      const avnetOut = o.envelope ? Math.max(baseOut, o.envelope(theta, y)) : baseOut;
      garmentPoint(theta, y, avnetOut, p);
      v.m = clothMorph(theta, y, o.walking);
      o.posture.apply(p);
      v.x = p.x; v.y = p.y; v.z = p.z;
      v.u = (theta / TAU) * 3 + k * 0.37;
      v.v = AVNET_STRIPES.from + (s * 0.5 + 0.5) * AVNET_STRIPES.width;
      const ribContrast = 1 + 0.09 * strandRib;
      v.r = v.g = v.b = (0.38 + 0.62 * edge) * (0.78 + 0.22 * smoothstep(crease, -0.9, 0.3)) * ribContrast;
    }, { closed: true });
  }
  // Knot, a little to the left of the front.
  const knot = o.posture.apply(v3(0.035, 1.124, torsoZ(0.035, 1.124, true, 0.025 + raise + (tier >= 2 ? 0.006 : 0))));
  if (!o.under) {
    // The last turn comes up behind the windings, over them and back under, and pulls them together.
    const loop = by(o.detail, 16, 9, 4, 2);
    const fold = by(o.detail, 12, 6, 2, 1);
    sculpt.grid(loop, fold, (i, j, v) => {
      const f = (i / loop) * 2 - 1;
      const c = (j / fold) * 2 - 1;
      const narrow = 0.0255 * (1 - 0.3 * Math.cos(f * Math.PI * 0.5));
      const pleat = crest(c * 7.2 + f * 1.4);
      const x = c * narrow + 0.005 * f;
      const bulge = 0.0205 * Math.sqrt(Math.max(0, 1 - f * f)) * (1 - 0.6 * c ** 6) + (tier < 2 ? 0.0023 * pleat * Math.sqrt(1 - f * f) : 0);
      v.x = knot.x + x + 0.008 * f; v.y = knot.y - f * 0.053 + x * 0.12; v.z = knot.z - 0.0135 + bulge;
      v.u = f * 0.2; v.v = AVNET_STRIPES.from + (c * 0.5 + 0.5) * AVNET_STRIPES.width;
      v.m = clothMorph(0.25, 1.12, o.walking);
      const strandK = tier < 2 ? 1 + 0.08 * Math.cos(c * Math.PI * 4) : 1;
      v.r = v.g = v.b = (0.38 + 0.62 * Math.sqrt(1 - f * f)) * (0.70 + 0.30 * smoothstep(pleat, -1, 0.2)) * (1 - 0.42 * c ** 8) * strandK;
    }, { outward: v3(0, 0, 1) });
  }

  // Hanging ends.
  o.ends.forEach((bottom, e) => {
    const x0 = 0.02 + e * 0.038;
    const lengthRows = by(o.detail, 24, 12, 6, 2);
    const across = by(o.detail, 8, 4, 2, 1);
    const width = 3 * ETZBA;
    const top = 1.112;
    const at = (f: number, c: number, out: V3): number => {
      const y = lerp(top, bottom, f);
      // They come out from under the knot side by side.
      const x = lerp(0.032 + e * 0.008, x0, smoothstep(f, 0, 0.16)) + (e ? 0.016 : -0.012) * f + 0.004 * Math.sin(f * 5 + o.seed + e) * smoothstep(f, 0, 0.1)
        + c * width * lerp(0.2, 0.5, smoothstep(f, 0.01, 0.24));
      const gather = tier < 2 ? 0.0035 * crest(c * 6 + e) * (1 - smoothstep(f, 0.02, 0.3)) : 0;
      const ripple = 0.0062 * Math.sin(c * 2.6 + f * 3.2 + e * 2) * smoothstep(f, 0.05, 0.4) + 0.004 * Math.sin(f * 11 + c * 1.4 + o.seed) + gather;
      // Rest on the crest of the pleats.
      if (o.under) {
        const theta = Math.asin(clamp((x / torsoWidth(Math.max(y, 0.05))), -1, 1)) * 1.06;
        garmentPoint(theta, y, pleats(theta, y, o.seed).out + 0.0055 + e * 0.002, out);
        o.posture.apply(out);
        return y;
      }
      const lift = 0.0215 + raise + 0.0195 * clamp((1.06 - y) / 1, 0, 1) ** 0.85 + e * 0.0055 + ripple;
      const z = torsoZ(x, Math.max(y, 0.05), true, lift);
      out.set(x, y, z);
      o.posture.apply(out);
      return y;
    };
    sculpt.grid(lengthRows, across, (i, j, v) => {
      const f = i / lengthRows;
      const c = (j / across) * 2 - 1;
      const y = at(f, c, p);
      v.m = clothMorph(Math.atan2(x0, 0.14), y, o.walking);
      v.x = p.x; v.y = p.y; v.z = p.z;
      v.u = y / 0.317 + e * 0.3;
      v.v = AVNET_STRIPES.from + (c * 0.5 + 0.5) * AVNET_STRIPES.width;
      const strandRib = tier < 2 ? 1 + 0.075 * Math.cos(c * Math.PI * 4) : 1;
      const shade = (0.80 + 0.20 * Math.cos(c * 2.2 + f * 3.2 + e * 2)) * (1 - 0.48 * (1 - smoothstep(f, 0, 0.07))) * (tier < 2 ? 1 - 0.24 * smoothstep(-crest(c * 6 + e), -0.2, 1) * (1 - smoothstep(f, 0.02, 0.3)) : 1) * strandRib;
      v.r = v.g = v.b = shade;
    }, { outward: v3(0, 0, 1) });
    // Fringe: the warp of the band, twisted into cords.
    const cords = by(o.detail, 26, 12, 4, 0);
    const bends = by(o.detail, 5, 2, 1, 1);
    const sides = by(o.detail, 5, 3, 3, 3);
    const root = new THREE.Vector3();
    const morph = clothMorph(Math.atan2(x0, 0.14), bottom, o.walking);
    for (let k = 0; k < cords; k++) {
      at(1, ((k + 0.5) / cords) * 2 - 1, root);
      const tone = [0.08, 0.245, 0.43, 0.6][k % 4]!;
      const length = 0.05 * (0.88 + 0.24 * Math.abs(Math.sin(k * 5.3 + e)));
      sculpt.grid(bends, sides, (i, j, v) => {
        const f = i / bends;
        const a = (j / sides) * TAU;
        const r = 0.0072 / (cords + 1) ** 0.5 * (1 + 0.16 * Math.sin(f * 17 + a * 2)) * (1 - 0.3 * f);
        v.x = root.x + (Math.sin(k * 3.7) * 0.0035 + 0.0012 * Math.sin(f * 6 + k)) * f + Math.cos(a) * r;
        v.y = root.y + 0.003 - length * f;
        v.z = root.z + (Math.cos(k * 2.3) * 0.0025 + 0.0012 * Math.cos(f * 5 + k * 2)) * f + Math.sin(a) * r;
        v.u = root.x * 5; v.v = tone + 0.012 * f; v.m = morph;
        v.r = v.g = v.b = (0.95 - 0.2 * f) * (0.8 + 0.2 * Math.cos(a - 1.2));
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
/** Raised Mitznefes for the Kohen Gadol (Bigdei Zahav), clearing the Tefillin shel Rosh strictly between the Tzitz (0.0685 m) and turban lower lip (~0.094 m) (Klei HaMikdash 10:1–3). */
const MITZNEFES_GADOL_LIFT = 0.030;
const MITZNEFES_GADOL: TurbanStyle = {
  side: (h) => MITZNEFES.side(h - MITZNEFES_GADOL_LIFT),
  deep: (h) => MITZNEFES.deep(h - MITZNEFES_GADOL_LIFT),
  from: MITZNEFES.from + MITZNEFES_GADOL_LIFT,
  top: MITZNEFES.top + MITZNEFES_GADOL_LIFT,
  bands: MITZNEFES.bands,
  bandHeight: MITZNEFES.bandHeight,
  puff: MITZNEFES.puff,
  seed: MITZNEFES.seed,
};

/**
 * Seat of the sculpted Mitznefes on the Kohen Gadol in Bigdei Zahav. As modelled, its front lip comes down to
 * 0.086–0.090 m, behind the top of the Tefillin shel Rosh (0.0914 m). This brings the lip to 0.0935–0.0975 m, like the
 * lip of `MITZNEFES_GADOL`, so his hair and Tefillin show between the Tzitz and the Mitznefes (Zevachim 19a).
 * The lower scale keeps the crown at its height, under the Techeiles cord that passes over it.
 */
const GADOL_SCULPTED_MITZNEFES_FIT = { lift: 0.0143, scaleY: 0.944 } as const;

/** The axis of a turban lies a little behind that of the head. */
const TURBAN_Z = -0.0075;

/**
 * One linen winding of a turban. The result writes the point at an angle around the head and at `s`, from 1 at
 * the upper edge of the winding to −1 at the lower one, and returns the swell and the fold of the cloth there.
 */
function winding(style: TurbanStyle, k: number, accented = false): (theta: number, s: number, out: { x: number; y: number; z: number }) => { h: number; round: number; fold: number } {
  const f = k / (style.bands - 1);
  const mid = lerp(style.from, style.top - 0.017, f);
  const half = (style.bandHeight / 2) * lerp(1.06, 0.66, f) * (accented ? 0.62 : 1);
  // Windings cross each other at a slant and sit lower at the nape.
  const slant = (k % 2 ? 1 : -1) * lerp(0.017, 0.0035, f) * (0.75 + 0.4 * Math.abs(Math.sin(k * 2.7 + style.seed)));
  const drop = lerp(0.05, 0.004, f ** 0.7);
  const phase = style.seed + k * 2.4;
  return (theta, s, out) => {
    const pinch = 0.95 + (1 - f) * 0.24 * Math.cos(theta + phase) * Math.cos(theta * 0.5) ** 2;
    const lift = slant * Math.sin(theta) + (1 - 0.85 * f) * (0.0034 * Math.sin(2 * theta + phase) + 0.0013 * Math.sin(5 * theta + phase * 2));
    const back = drop * ((1 - Math.cos(theta)) / 2);
    const h = clamp(mid + s * half * pinch, style.from - 0.02, style.top);
    const round = Math.max(0, 1 - Math.abs(s) ** 2.6) ** 0.55;
    // Fine folds run along each winding and fade in and out.
    const fold = crest(s * 10 + 2.2 * Math.sin(theta + phase) + 0.9 * Math.sin(theta * 3 + phase));
    const swell = (accented ? 0.0024 : -0.002) + style.puff * (1 - 0.35 * f) * round * (0.85 + 0.15 * Math.sin(3 * theta + phase)) + 0.0013 * fold * round;
    out.x = Math.sin(theta) * (style.side(h) + swell);
    out.y = h + lift - back;
    out.z = TURBAN_Z + Math.cos(theta) * (style.deep(h) + swell);
    return { h, round, fold };
  };
}

/** The line of a band drawn tight over the middle of a turban, from the brow to the nape. */
function overCrown(style: TurbanStyle, from: V3, to: V3, clearance: number): V3[] {
  /** Angle in the plane of the profile: forwards = 0, then up and over. */
  const turn = (p: V3): number => euclideanModulo(Math.atan2(p.y - 0.06, p.z) + 1.2, TAU);
  const rests: V3[] = [];
  for (let k = 0; k < style.bands; k++) {
    const at = winding(style, k);
    for (const theta of [0, Math.PI]) for (let s = -1; s <= 1; s += 0.2) at(theta, s, rests[rests.push(new THREE.Vector3()) - 1]!);
  }
  const line: V3[] = [from];
  for (const p of [...rests.filter((q) => turn(q) > turn(from) && turn(q) < turn(to)).sort((a, b) => turn(a) - turn(b)), to]) {
    p.x = 0;
    // Let go of every point that the band would pass over.
    for (let n = line.length; n > 1; n--) {
      const [a, b] = [line[n - 2]!, line[n - 1]!];
      if ((b.z - a.z) * (p.y - b.y) - (b.y - a.y) * (p.z - b.z) > 0) break;
      line.pop();
    }
    line.push(p);
  }
  const centre = v3(0, 0.07, 0);
  const inner = line.slice(1, -1).map((p) => p.addScaledVector(p.clone().sub(centre).normalize(), clearance));
  return spline([from, ...inner, to], 120);
}

/** Overlapping linen windings that climb the head, each with its own folds. */
function wrapTurban(sculpt: Sculpt, style: TurbanStyle, detail: Detail, accent?: RGB, tint: RGB = WHITE): void {
  const cols = detail.wrap;
  const rows = by(detail, 8, 3, 2, 0);
  const capRows = by(detail, 4, 3, 3, 5);
  const far = detail.tier === 3;
  // Cap underneath, so no gap between windings shows through.
  sculpt.grid(capRows, cols, (i, j, v) => {
    const h = lerp(style.from - 0.012, style.top, i / capRows);
    const theta = (j / cols) * TAU - Math.PI;
    const out = i === capRows ? 0 : far ? style.puff : -0.001;
    v.x = Math.sin(theta) * (style.side(h) + out);
    v.y = h - 0.05 * ((1 - Math.cos(theta)) / 2) * smoothstep(style.top - h, 0, 0.12);
    v.z = TURBAN_Z + Math.cos(theta) * (style.deep(h) + out);
    v.u = (theta / TAU) * 5; v.v = h / 0.11;
    const k = far ? 0.9 : lerp(0.62, 0.9, i / capRows);
    v.r = tint[0] * k; v.g = tint[1] * k * 0.98; v.b = tint[2] * k * 0.95;
  }, { closed: true });
  for (let k = 0; k < (far ? 0 : style.bands); k++) {
    const accented = accent !== undefined && k === 2;
    const at = winding(style, k, accented);
    sculpt.grid(rows, cols, (i, j, v) => {
      const theta = (j / cols) * TAU - Math.PI;
      const { h, round, fold } = at(theta, 1 - (i / rows) * 2, v);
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
/** Metres of brocade that one tile of the Ephod weave covers. A thread is a little over a millimetre. */
const EPHOD_TILE = 0.09;

/** A zeres: half an amah square. */
const CHOSHEN_SIZE = AMAH / 2;
const CHOSHEN_Y = 1.268;
const choshenZ = curve([[1.148, 0.163], [1.268, 0.157], [1.388, 0.138]]);
/** How fast the Choshen curves back towards the ribs. */
const CHOSHEN_BOW = 1.35;
/** A point of the Choshen, in metres from the middle of the chest. `lift` is the distance off the cloth. */
const onChoshen = (x: number, y: number, lift: number, out: V3): V3 => out.set(x, y, choshenZ(y) - x * x * CHOSHEN_BOW + lift);
/** Width of the embroidered border in the breastplate photograph, as a share of the whole. */
const CHOSHEN_BORDER = 0.124;
/** Half the side of a stone of the Choshen, and the distances between their centres, in metres. */
const STONE_HALF = 0.0152;
const STONE_PITCH: readonly [across: number, down: number] = [0.059, 0.0447];

/**
 * The twelve stones in the order of Shmos 28:17–20, three to a row. `tint` is the colour of light that has
 * crossed the stone. The minerals are traditional readings and not certain. Shevo (agate), Shoham (onyx)
 * and Yashfeh (jasper) let no light through, so they are polished tablets.
 */
const STONES: readonly { readonly name: string; readonly tint: RGB; readonly cut: 'step' | 'star' | 'tablet' }[] = [
  { name: 'odem', tint: [0.72, 0.008, 0.028], cut: 'star' },
  { name: 'pitdah', tint: [0.5, 0.66, 0.018], cut: 'step' },
  { name: 'bareket', tint: [0.004, 0.36, 0.1], cut: 'step' },
  { name: 'nofech', tint: [0.21, 0.002, 0.012], cut: 'step' },
  { name: 'sapir', tint: [0.006, 0.035, 0.58], cut: 'star' },
  { name: 'yahalom', tint: [0.93, 0.96, 1], cut: 'star' },
  { name: 'leshem', tint: [0.92, 0.26, 0.008], cut: 'step' },
  { name: 'shevo', tint: [0.4, 0.21, 0.11], cut: 'tablet' },
  { name: 'achlamah', tint: [0.26, 0.025, 0.5], cut: 'star' },
  { name: 'tarshish', tint: [0.1, 0.56, 0.7], cut: 'step' },
  { name: 'shoham', tint: [0.045, 0.04, 0.042], cut: 'tablet' },
  { name: 'yashfeh', tint: [0.11, 0.1, 0.05], cut: 'tablet' },
];
/** The stone on both shoulders, by its place among the twelve. Shmos 28:9. */
const SHOHAM = 10;
/** Share of half a side that a cut corner takes. */
const CUT_CORNER = 0.24;
/** Rings of facets from the girdle to the table, and of a polished tablet: [half width, height], for a stone of half width 1. */
const CROWN: Profile = [[1, 0], [0.83, 0.17], [0.58, 0.3]];
const CROWN_MID: Profile = [[1, 0], [0.7, 0.27]];
const TABLET: Profile = [[1, 0], [0.93, 0.11], [0.82, 0.17], [0.45, 0.215], [0, 0.23]];

/** Corner `k` of a square stone of half width 1. With 8 points or more the corners of the square are cut off. */
function stoneOutline(k: number, points: number): readonly [x: number, y: number] {
  const n = points / 4;
  const y = n === 1 ? -1 : (((k % n) / (n - 1)) * 2 - 1) * (1 - CUT_CORNER);
  const [c, s] = ([[1, 0], [0, 1], [-1, 0], [0, -1]] as const)[Math.floor(k / n) % 4]!;
  return [c - s * y, s + c * y];
}

/**
 * One stone of half width `half`. In the space of `seat` X runs to its right, Y up and Z out of the cloth,
 * and its girdle lies at `girdle`. The UVs hold the number of the stone and the place on it, and the opacity
 * of the colour holds the height. `cutStones` reads them.
 */
function setStone(gems: Sculpt, index: number, seat: THREE.Matrix4, half: number, girdle: number, detail: Detail): void {
  const { tint, cut } = STONES[index]!;
  const { tier } = detail;
  const at = (x: number, y: number, h: number): V3 => v3(x * half, y * half, girdle + h * half).applyMatrix4(seat);
  const uv = (x: number, y: number): readonly [number, number] => [index + 0.5 + 0.48 * x, 0.5 + 0.48 * y];
  if (tier === 3 || cut === 'tablet') {
    const profile = tier === 3 ? [TABLET[0]!, TABLET[4]!] : tier === 2 ? [TABLET[0]!, TABLET[2]!, TABLET[4]!] : TABLET;
    const cols = by(detail, 16, 8, 4, 4);
    gems.grid(profile.length - 1, cols, (i, j, o) => {
      const [scale, h] = profile[i]!;
      const [x, y] = stoneOutline(j, cols);
      const p = at(x * scale, y * scale, h);
      o.x = p.x; o.y = p.y; o.z = p.z; o.a = h;
      [o.u, o.v] = uv(x * scale, y * scale);
      [o.r, o.g, o.b] = tint;
    }, { closed: true, outward: new THREE.Vector3().setFromMatrixColumn(seat, 2) });
    return;
  }
  type Corner = readonly [V3, number, number, number];
  const n = by(detail, 8, 8, 4, 4);
  const rings = tier === 2 ? CROWN_MID : CROWN;
  const corner = (k: number, level: number, between = false): Corner => {
    const [scale, h] = rings[level]!;
    const [ax, ay] = stoneOutline(k, n);
    const [bx, by_] = stoneOutline(between ? k + 1 : k, n);
    const x = ((ax + bx) / 2) * scale;
    const y = ((ay + by_) / 2) * scale;
    return [at(x, y, h), ...uv(x, y), h];
  };
  const top = rings.length - 1;
  const table = rings[top]![1];
  const list: Corner[] = [];
  for (let k = 0; k < n; k++) {
    if (cut === 'star' && tier < 2) {
      // Triangular facets: the middle ring stands half a step on.
      list.push(corner(k, 0), corner(k + 1, 0), corner(k, 1, true));
      list.push(corner(k, 1, true), corner(k + 1, 0), corner(k + 1, 1, true));
      list.push(corner(k, 1, true), corner(k + 1, 1, true), corner(k + 1, 2));
      list.push(corner(k, 2), corner(k, 1, true), corner(k + 1, 2));
    } else {
      for (let i = 0; i < top; i++) {
        list.push(corner(k, i), corner(k + 1, i), corner(k + 1, i + 1));
        list.push(corner(k, i), corner(k + 1, i + 1), corner(k, i + 1));
      }
    }
    list.push(corner(k, top), corner(k + 1, top), [at(0, 0, table), ...uv(0, 0), table]);
  }
  gems.facets(list, at(0, 0, -1), tint);
}

/** How far the girdle of a stone lies above the cloth. */
const GIRDLE = 0.0008;
/**
 * The house of gold around a stone: the stone is square and sunk in gold, which surrounds it "from below and
 * from its four sides" (Rambam, Klei HaMikdash 9:6, and 9:9 for the shoulders). From the ledge under the
 * stone over the rim to the flange: [distance out from the girdle, height, light that reaches it].
 */
const HOUSE: readonly (readonly [out: number, height: number, light: number])[] = [
  [-0.0016, 0.0002, 0.26], [0.0002, 0.0008, 0.34], [0.0007, 0.0031, 0.78], [0.0013, 0.0038, 1.05], [0.0022, 0.0032, 1.02],
  [0.0026, 0.0011, 0.68], [0.0046, 0.0009, 0.96], [0.0052, -0.0004, 0.56],
];
const HOUSE_CORNER = 0.0032;

/** `foot` carries the outer edge further down, where the cloth below is round. */
function goldHouse(gold: Sculpt, seat: THREE.Matrix4, half: number, detail: Detail, foot = 0): void {
  const { tier } = detail;
  if (tier === 3) return;
  const profile = (tier === 0 ? [0, 1, 2, 3, 4, 5, 6, 7] : tier === 1 ? [1, 3, 5, 6, 7] : [1, 3, 7]).map((i) => HOUSE[i]!);
  const last = profile.length - 1;
  /** Points on each rounded corner. */
  const turn = by(detail, 5, 3, 1, 1);
  const p = new THREE.Vector3();
  gold.grid(last, turn * 4, (i, j, v) => {
    const [out, height, light] = profile[i]!;
    const quarter = Math.floor(j / turn) % 4;
    const middle = (quarter + 0.5) * (Math.PI / 2);
    const a = turn > 1 ? (quarter + (j % turn) / (turn - 1)) * (Math.PI / 2) : middle;
    const r = (HOUSE_CORNER + out) * (turn > 1 ? 1 : Math.SQRT2);
    const inner = half - HOUSE_CORNER;
    p.set(Math.sign(Math.cos(middle)) * inner + Math.cos(a) * r, Math.sign(Math.sin(middle)) * inner + Math.sin(a) * r, height - (i === last ? foot : 0));
    // Laid flat over the setting, so the grain of the gold is not stretched.
    v.u = (p.x + height) / 0.2; v.v = (p.y + height) / 0.2;
    p.applyMatrix4(seat);
    v.x = p.x; v.y = p.y; v.z = p.z;
    v.r = v.g = v.b = light;
  }, { closed: true, outward: new THREE.Vector3().setFromMatrixColumn(seat, 2) });
  if (tier > 1) return;
  // Corner filigree rosettes at every bezel corner (HERO + NEAR).
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      p.set(sx * (half + 0.0024), sy * (half + 0.0024), 0.0020).applyMatrix4(seat);
      gold.bead(p.x, p.y, p.z, tier === 0 ? 0.00125 : 0.00115, grey(1.04));
    }
  }
  if (tier > 0) return;
  // Granules soldered around the foot of each Mishbetzos Zahav setting.
  const grains = 8;
  for (let k = 0; k < grains * 4; k++) {
    const f = (((k % grains) + 0.5) / grains) * 2 - 1;
    const [c, s] = ([[1, 0], [0, 1], [-1, 0], [0, -1]] as const)[Math.floor(k / grains)]!;
    const side = f * (half + 0.0011);
    p.set(c * (half + 0.0036) - s * side, s * (half + 0.0036) + c * side, 0.00145).applyMatrix4(seat);
    gold.bead(p.x, p.y, p.z, 0.00105, grey(1.02));
  }
}

/** A closed ring of wire in the plane of `a` and `b`. */
function wireRing(gold: Sculpt, centre: V3, a: V3, b: V3, radius: number, wire: number, detail: Detail): void {
  const n = by(detail, 16, 10, 0, 0);
  if (!n) return;
  gold.tube(Array.from({ length: n + 1 }, (_, k) => {
    const t = (k / n) * TAU;
    return centre.clone().addScaledVector(a, Math.cos(t) * radius).addScaledVector(b, Math.sin(t) * radius);
  }), () => wire, by(detail, 6, 4, 3, 3));
}

/** Avosos: a thick rope of twisted gold wires, "of pure gold, plaited work" (Shmos 28:22). Stepped filigree collars bind each end. */
function goldRope(gold: Sculpt, path: readonly V3[], detail: Detail): void {
  const line = new THREE.CatmullRomCurve3([...path]);
  // From across a court the rope is one wire.
  if (detail.tier > 1) {
    if (detail.tier === 2) gold.tube(line.getSpacedPoints(4), () => 0.0036, 3);
    return;
  }
  const turns = line.getLength() / 0.0108;
  const steps = Math.ceil(turns * by(detail, 8, 6, 0, 0));
  const points = line.getSpacedPoints(steps);
  const frames = transportFrames(points);
  for (let strand = 0; strand < 3; strand++) {
    gold.tube(points.map((p, i) => {
      const a = (strand / 3 + (i / steps) * turns) * TAU;
      return p.clone().addScaledVector(frames[i]!.side, Math.cos(a) * 0.0022).addScaledVector(frames[i]!.up, Math.sin(a) * 0.0022);
    }), () => 0.00195, by(detail, 6, 4, 3, 3), {
      color: (t, a) => grey(0.86 + 0.18 * Math.cos(a) + 0.06 * Math.sin(t * turns * TAU + strand * 2.1)),
    });
  }
  for (const i of [0, steps]) {
    const { tangent } = frames[i]!;
    gold.tube(
      [-0.0034, -0.0014, 0, 0.0014, 0.0034].map((d) => points[i]!.clone().addScaledVector(tangent, d)),
      (t) => 0.0044 + 0.0009 * (bell(t, 0.25, 0.14) + bell(t, 0.75, 0.14)),
      by(detail, 10, 7, 3, 3),
      { domeStart: true, domeEnd: true, color: (t) => grey(0.88 + 0.16 * (bell(t, 0.25, 0.16) + bell(t, 0.75, 0.16))) },
    );
  }
}

/** Twists of a cord in one metre. `spunYarn` draws the plies. */
const CORD_TWIST = 110;
/** From these UV columns on, the yarn is a pomegranate or a woven ribbon. */
const YARN_FRUIT = 10;
const YARN_BAND = 20;
/** Twists in one metre of the cords that a ribbon is woven from. */
const BAND_TWIST = 420;

/** A spun cord. */
function woolCord(wool: Sculpt, points: readonly V3[], radius: number, detail: Detail, color: RGB): void {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += points[i]!.distanceTo(points[i - 1]!);
  wool.tube(points, () => radius, by(detail, 7, 5, 3, 3), {
    domeStart: detail.tier < 2, domeEnd: detail.tier < 2, color: () => color, uv: (t, a) => [a / TAU, t * length * CORD_TWIST],
  });
}

/** `steps` + 1 points at equal distances along a line of points. */
function evenly(line: readonly V3[], steps: number): V3[] {
  const at = [0];
  for (let i = 1; i < line.length; i++) at.push(at[i - 1]! + line[i]!.distanceTo(line[i - 1]!));
  let k = 0;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const want = (i / steps) * at[line.length - 1]!;
    while (k < line.length - 2 && at[k + 1]! < want) k++;
    return line[k]!.clone().lerp(line[k + 1]!, (want - at[k]!) / (at[k + 1]! - at[k]! || 1));
  });
}

/** [radius, height] in metres. */
type Profile = readonly (readonly [number, number])[];
/** A golden bell for a hem of 36 pairs: from its crown over a chased waist cordon to the flared lip, then back up inside. */
const BELL: Profile = [
  [0, 0.0182], [0.0027, 0.0176], [0.0047, 0.0150], [0.0053, 0.0108], [0.0064, 0.0066], [0.0061, 0.0052], [0.0078, 0.0022], [0.0095, 0],
  [0.0086, -0.0005], [0.0063, 0.0038], [0.0048, 0.0098], [0, 0.0135],
];
const BELL_NEAR: Profile = [[0, 0.0182], [0.0047, 0.0150], [0.0062, 0.0066], [0.0095, 0], [0.0063, 0.0036], [0, 0.0125]];
const BELL_MID: Profile = [[0, 0.0182], [0.0095, 0]];
/** "Like pomegranates that have not opened their mouths" (Rambam, Klei HaMikdash 9:4), so the calyx below is shut. */
const RIMON: Profile = [
  [0, -0.0012], [0.0022, -0.0004], [0.0032, 0.001], [0.0068, 0.0028], [0.0098, 0.0075], [0.0102, 0.0118], [0.0078, 0.0172], [0.0036, 0.0202], [0.0016, 0.0222],
];
const RIMON_NEAR: Profile = [[0, -0.0012], [0.0032, 0.001], [0.0092, 0.0062], [0.0098, 0.0128], [0.0055, 0.0192], [0.0016, 0.0222]];
const RIMON_MID: Profile = [[0, 0], [0.0102, 0.0105], [0.002, 0.0222]];

interface Regalia {
  /** Wires, rings and chains of the Ephod. */
  gold: Sculpt;
  /** Woven neck binding of the Me'il. */
  binding: Sculpt;
  /** Both readings of the hem. Zevachim 88b. */
  bells72: Sculpt;
  bells72Inside: Sculpt;
  rimonim72: Sculpt;
  bells36: Sculpt;
  bells36Inside: Sculpt;
  rimonim36: Sculpt;
  /** Borders and stone settings of the Choshen. */
  settings: Sculpt;
  gems: Sculpt;
  /** The two stones on the shoulders. */
  shoham: Sculpt;
  ephod: Sculpt;
  /** Rambam full shoulder-to-heels rectangular back vest extension (Klei HaMikdash 9:9). */
  ephodBackVest: Sculpt;
  /** Embroidered border and back of the Choshen. */
  choshen: Sculpt;
  /** Warm cream-parchment & gold-trimmed Urim v'Tumim scroll edge peeking from the Choshen fold (zero Divine-Name glyphs). */
  choshenPouch: Sculpt;
  /** Its field between the stones, "like the work of the Ephod". Shmos 28:15. */
  field: Sculpt;
  /** Ra'avad continuous unsplit Me'il. */
  techeiles: Sculpt;
  /** Rambam side-split Me'il (shnei kenafayim — Klei HaMikdash 9:3–4), exposing the white Kesones underneath on the sides. */
  techeilesSplit: Sculpt;
  wool: Sculpt;
}

/** Me'il, Ephod and Choshen, built upright. The caller bends them into the pose. */
function buildRegalia(detail: Detail, seed: number): Regalia {
  const { tier } = detail;
  /** Close enough for borders, cords and rings. */
  const fine = tier < 2;
  /** Sides of a gold wire. */
  const wireSides = by(detail, 6, 4, 3, 3);
  const gold = new Sculpt(3);
  const binding = new Sculpt(3);
  const settings = new Sculpt(3);
  const gems = new Sculpt(3);
  const shoham = new Sculpt(3);
  const ephod = new Sculpt(3);
  const ephodBackVest = new Sculpt(3);
  const choshen = new Sculpt(3);
  const choshenPouch = new Sculpt(3);
  const field = new Sculpt(3);
  const techeiles = new Sculpt(3);
  const techeilesSplit = new Sculpt(3);
  const wool = new Sculpt(3);
  const upright = new Posture({ lean: 0 });
  const common = { posture: upright, detail, seed, walking: false };
  const p = new THREE.Vector3();

  // Me'il. It shares the pleats of the Kesones below, so the layers never cross. Its hem is folded over
  // into a firm border, which stands a little proud of the wool above it.
  const borderTop = MEIL_HEM + 0.036;
  const robeOut = (y: number): number => meilOut(y) + (fine && y < borderTop ? 0.0024 : 0);
  // 1) Continuous unsplit Me'il (Ra'avad reading).
  drapeSheet(techeiles, {
    ...common, from: 1.466, to: MEIL_HEM, out: robeOut, rows: Math.round(detail.robeRows * 0.85), edges: fine ? [borderTop] : [],
  });
  // 2) Rambam side-split Me'il (shnei kenafayim, Klei HaMikdash 9:3–4): solid yoke above the waist,
  //    then front and back hanging panels separated down both sides beneath the arms so the white Kesones shows.
  const splitY = 1.22;
  const splitGap = 0.22;
  const splitCols = Math.max(8, Math.round(detail.robeCols * 0.44));
  drapeSheet(techeilesSplit, {
    ...common, from: 1.466, to: splitY, out: robeOut, rows: Math.max(4, Math.round(detail.robeRows * 0.22)), turnHem: false,
  });
  drapeSheet(techeilesSplit, {
    ...common, from: splitY, to: MEIL_HEM, out: robeOut,
    theta: [-Math.PI / 2 + splitGap, Math.PI / 2 - splitGap],
    cols: splitCols, rows: Math.max(6, Math.round(detail.robeRows * 0.65)), edges: fine ? [borderTop] : [],
  });
  drapeSheet(techeilesSplit, {
    ...common, from: splitY, to: MEIL_HEM, out: robeOut,
    theta: [Math.PI / 2 + splitGap, Math.PI * 1.5 - splitGap],
    cols: splitCols, rows: Math.max(6, Math.round(detail.robeRows * 0.65)), edges: fine ? [borderTop] : [],
  });
  /** A point of the robe at a height, with all its folds. */
  const onRobe = (theta: number, y: number, out: number): V3 => {
    const q = garmentPoint(theta, y, pleats(theta, y, seed).out + robeOut(y) + out, new THREE.Vector3());
    q.y += 0.014 * Math.cos(theta) * (1 - smoothstep(y, 0.03, 0.35));
    return q;
  };
  /** The same twill at the same scale as on the robe, around a cord of this length. */
  const twill = (length: number) => (t: number, a: number): readonly [number, number] => [(a / TAU) * 0.05, (t * length) / LINEN_TILE];
  for (const [y, wire] of tier === 0 ? [[borderTop, 0.0016], [MEIL_HEM + 0.001, 0.0021]] : tier === 1 ? [[MEIL_HEM + 0.001, 0.0022]] : []) {
    const n = detail.robeCols;
    techeiles.tube(Array.from({ length: n + 1 }, (_, k) => onRobe((k / n) * TAU, y!, 0.0004)), () => wire!, by(detail, 5, 4, 3, 3), {
      uv: twill(1.3), color: (_, a) => grey(1.05 + 0.25 * Math.sin(a)),
    });
    const halfN = Math.max(6, Math.round(n * 0.44));
    for (const [t0, t1] of [[-Math.PI / 2 + splitGap, Math.PI / 2 - splitGap], [Math.PI / 2 + splitGap, Math.PI * 1.5 - splitGap]] as const) {
      techeilesSplit.tube(Array.from({ length: halfN + 1 }, (_, k) => onRobe(lerp(t0, t1, k / halfN), y!, 0.0004)), () => wire!, by(detail, 5, 4, 3, 3), {
        uv: twill(1.3), color: (_, a) => grey(1.05 + 0.25 * Math.sin(a)),
      });
    }
  }
  if (fine) {
    // Subtle woven Techeiles hem binding along each vertical side-split edge.
    const edgeRows = by(detail, 16, 10, 0, 0);
    for (const edgeTheta of [-Math.PI / 2 + splitGap, Math.PI / 2 - splitGap, Math.PI / 2 + splitGap, Math.PI * 1.5 - splitGap]) {
      techeilesSplit.tube(
        Array.from({ length: edgeRows + 1 }, (_, k) => onRobe(edgeTheta, lerp(splitY, MEIL_HEM, k / edgeRows), 0.0006)),
        () => 0.0024,
        by(detail, 5, 4, 3, 3),
        { uv: twill(0.8), color: (_, a) => grey(0.95 + 0.18 * Math.sin(a)) },
      );
    }
  }
  const rim = (y: number, out: number, wire: number, target: Sculpt, options?: Parameters<Sculpt['tube']>[3]): void => {
    const n = detail.wrap;
    target.tube(Array.from({ length: n + 1 }, (_, k) => garmentPoint((k / n) * TAU, y, out, new THREE.Vector3())), () => wire, wireSides, options);
  };
  // "Its opening shall have a binding round about, the work of a weaver." Shmos 28:32.
  rim(1.4655, meilOut(1.4655) + 0.0002, 0.0042, binding, { uv: twill(0.45), color: () => grey(0.82) });
  rim(1.458, meilOut(1.458) + 0.0016, 0.0022, binding, { uv: twill(0.45), color: () => grey(1.2) });

  // Golden bells and closed pomegranates around the hem, "a bell and a pomegranate, a bell and a pomegranate".
  // `size` is relative to a hem of 36 pairs. `drop` hangs the bells below and between the fruits. All stand at
  // equal distances along the folded edge, so they do not crowd where the cloth folds.
  const edge = Array.from({ length: 721 }, (_, k) => onRobe((k / 720) * TAU, MEIL_HEM, 0));
  const hem = (pairs: number, size: number, drop: number): [bells: Sculpt, bellsInside: Sculpt, rimonim: Sculpt] => {
    const bells = new Sculpt(3);
    const bellsInside = new Sculpt(3);
    const rimonim = new Sculpt(3);
    const sized = (profile: Profile): Profile => profile.map(([r, y]) => [r * size, y * size]);
    const cup = sized([BELL, BELL_NEAR, BELL_MID, BELL_MID][tier]!);
    const fruit = sized([RIMON, RIMON_NEAR, RIMON_MID, RIMON_MID][tier]!);
    const dyes = [TECHEILES, ARGAMAN, TOLAAS];
    evenly(edge, pairs * 2).slice(1).forEach((q, k) => {
      const m = clothMorph(bearing(q.x, MEIL_HEM, q.z), MEIL_HEM, false);
      if (k % 2) {
        bells.rigid = m;
        const low = q.y - drop - 0.0205 * size;
        // Bright burnished crown/cordon/lip vs. recessed throat and shadowed interior cup.
        const lip = cup.length - (tier ? 3 : 4);
        bells.turned(cup, by(detail, 10, 6, 3, 3), place(q.x, low, q.z), {
          color: (i) => {
            if (fine && i > lip) return grey(0.26);
            if (!tier && (i === 4 || i === 7)) return grey(1.08);
            if (!tier && i === 5) return grey(0.84);
            return grey(1.0);
          },
        });
        if (!fine) return;
        // The clapper shows below the lip.
        if (tier) bells.bead(q.x, low - 0.0008 * size, q.z, 0.0032 * size, grey(1.06));
        else bells.blob(place(q.x, low - 0.0010 * size, q.z, 0.0029 * size, 0.0035 * size), 6, grey(1.06));
        // Crown suspension ring bead + stem loop.
        bells.bead(q.x, low + 0.0185 * size, q.z, 0.0019 * size, grey(1.04));
        bells.grid(1, 4, (i, j, v) => {
          const a = (j / 4) * TAU;
          v.x = q.x + Math.cos(a) * 0.0011; v.y = i ? q.y + 0.002 : low + 0.017 * size; v.z = q.z + Math.sin(a) * 0.0011;
        }, { closed: true });
        return;
      }
      rimonim.rigid = m;
      const sides = by(detail, 12, 7, 4, 3);
      const last = fruit.length - 1;
      rimonim.grid(last, sides, (i, j, v) => {
        const a = (j / sides) * TAU + k;
        const [rawR, y] = fruit[i]!;
        // Subtle 5-lobed closed pomegranate calyx crown near the base on HERO/NEAR.
        const calyx = fine && i >= 1 && i <= 2 ? 1 + 0.14 * Math.cos((j / sides) * TAU * 5) : 1;
        const r = rawR * calyx;
        v.x = q.x + Math.sin(a) * r; v.y = q.y - 0.0218 * size + y; v.z = q.z + Math.cos(a) * r;
        v.u = YARN_FRUIT + j / sides; v.v = i / last;
        // `spunYarn` winds the three wools around the fruit; richer equatorial highlight vs. calyx/neck shading.
        const fruitShade = lerp(0.80, 1.36, Math.sin((i / last) * Math.PI) ** 0.7);
        [v.r, v.g, v.b] = mul(dyes[(j + i) % 3]!, fruitShade);
      }, { closed: true });
      // Ramban (Shemos 28:33): golden bell nested inside each hollow wool pomegranate with subtle golden lip & clapper glinting beneath the calyx.
      bellsInside.rigid = m;
      const glintY = q.y - 0.0235 * size;
      if (tier) {
        bellsInside.bead(q.x, glintY - 0.0018 * size, q.z, 0.0042 * size, grey(1.10));
      } else {
        bellsInside.blob(place(q.x, glintY + 0.0014 * size, q.z, 0.0056 * size, 0.0024 * size), 8, grey(1.06));
        bellsInside.blob(place(q.x, glintY - 0.0024 * size, q.z, 0.0034 * size, 0.0042 * size), 6, grey(1.12));
      }
    });
    return [bells, bellsInside, rimonim];
  };
  // From far away the hem is smaller than a pixel.
  const none = (): [bells: Sculpt, bellsInside: Sculpt, rimonim: Sculpt] => [new Sculpt(3), new Sculpt(3), new Sculpt(3)];
  const [bells72, bells72Inside, rimonim72] = tier < 3 ? hem(72, 0.72, 0.0125) : none();
  const [bells36, bells36Inside, rimonim36] = tier < 3 ? hem(36, 1, 0.003) : none();

  // Ephod: an apron over the back and hips, open in front.
  const weave = (theta: number, y: number): readonly [number, number] => [y / EPHOD_TILE, (theta * 0.185) / EPHOD_TILE];
  const open = 0.92;
  const skirt = { from: 1.12, to: 0.52 };
  drapeSheet(ephod, {
    ...common, ...skirt, out: ephodOut, theta: [open, TAU - open], uv: weave,
    rows: Math.round(detail.robeRows * 0.5), cols: Math.round(detail.robeCols * 0.75),
  });
  if (tier < 3) for (const side of [-1, 1]) {
    const n = by(detail, 14, 10, 4, 0);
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
    rows: by(detail, 7, 5, 2, 1), cols: by(detail, 24, 16, 6, 3), fold: 0.6,
  });
  // Rambam back vest (Klei HaMikdash 9:9): full shoulder-to-shoulder upper back and full rectangular lower back extending behind the legs to the heels.
  drapeSheet(ephodBackVest, {
    ...common, from: 1.448, to: 1.12, out: (y) => ephodOut(y) + 0.0055, theta: [Math.PI - 1.14, Math.PI + 1.14], uv: weave,
    rows: by(detail, 10, 7, 3, 2), cols: by(detail, 32, 20, 8, 4), fold: 0.55,
  });
  drapeSheet(ephodBackVest, {
    ...common, from: 1.12, to: 0.14, out: (y) => ephodOut(y) + 0.0045, theta: [Math.PI - 1.02, Math.PI + 1.02], uv: weave,
    rows: by(detail, 18, 12, 5, 3), cols: by(detail, 34, 22, 10, 5), fold: 0.85,
  });
  const onPanel = (theta: number, y: number): V3 =>
    garmentPoint(theta, y, pleats(theta, y, seed).out * 0.6 + ephodOut(y) + 0.002, new THREE.Vector3());
  if (fine) {
    const n = by(detail, 7, 5, 0, 0);
    for (const side of [-1, 1]) {
      gold.tube(Array.from({ length: n + 1 }, (_, k) => onPanel(Math.PI + side * panel, lerp(1.345, 1.13, k / n))), () => 0.0021, wireSides);
    }
    const across = by(detail, 24, 16, 0, 0);
    gold.tube(Array.from({ length: across + 1 }, (_, k) => onPanel(Math.PI + lerp(-panel, panel, k / across), 1.345)), () => 0.0021, wireSides);
  }

  // Cheshev: the woven waistband, one piece with the Ephod.
  const bandRows = by(detail, 6, 4, 2, 1);
  const around = by(detail, 56, 32, detail.wrap, detail.wrap);
  ephod.grid(bandRows, around, (i, j, v) => {
    const s = (i / bandRows) * 2 - 1;
    const theta = (j / around) * TAU - Math.PI;
    const y = 1.115 - s * 0.0245;
    garmentPoint(theta, y, 0.037 + 0.004 * Math.sqrt(1 - s ** 6), p);
    v.x = p.x; v.y = p.y; v.z = p.z;
    v.u = (theta * 0.185) / EPHOD_TILE; v.v = y / EPHOD_TILE;
    v.r = v.g = v.b = 1 - 0.3 * s ** 6;
  }, { closed: true });
  if (tier < 3) for (const y of [1.0905, 1.1395]) rim(y, 0.0385, 0.0021, gold);

  // Kesofos: from the back panel over the shoulders, and down in front to just above the belt. The rings at
  // their lower ends hold the cords of the Choshen. Shmos 28:27; Rambam, Klei HaMikdash 9:9–11.
  const strapHalf = 0.0245;
  const strapLow = 1.146;
  const strapOut = (y: number): number => meilOut(y) + 0.0115 + 0.011 * bell(y, 1.222, 0.026);
  const strapX = (y: number, front: boolean): number => (front
    ? lerp(0.149, 0.122, smoothstep(y, strapLow, 1.42)) : lerp(0.106, 0.122, smoothstep(y, 1.31, 1.44)));
  /** The line of a strap at `c`, from −1 at its inner edge to 1, as the shoulder bears it. `crest` is its highest point. */
  const strapLine = (c: number, lift: number): { line: V3[]; crest: number } => {
    const fall = (front: boolean, low: number): V3[] => {
      let y0 = low;
      let y1 = 1.478;
      for (let k = 0; k < 30; k++) {
        const y = (y0 + y1) / 2;
        if (strapX(y, front) + c * strapHalf < torsoWidth(y) + strapOut(y) + lift) y0 = y; else y1 = y;
      }
      // The cloth turns over the crest, so the points lie closer there.
      return Array.from({ length: 41 }, (_, k) => {
        const y = y0 - (y0 - low) * (k / 40) ** 2.4;
        const x = strapX(y, front) + c * strapHalf;
        return v3(x, y, torsoZ(x, y, front, strapOut(y) + lift));
      });
    };
    const back = fall(false, 1.322).reverse();
    return { line: [...back, ...fall(true, strapLow)], crest: back.length };
  };
  for (const side of [-1, 1]) {
    const mirror = (q: V3): V3 => q.set(q.x * side, q.y, q.z);
    const n = by(detail, 34, 20, 8, 3);
    const w = by(detail, 4, 2, 1, 1);
    const columns = Array.from({ length: w + 1 }, (_, j) => {
      const c = (j / w) * 2 - 1;
      return evenly(strapLine(c, 0.0026 * Math.sqrt(1 - c ** 4)).line, n).map(mirror);
    });
    ephod.grid(n, w, (i, j, v) => {
      const q = columns[j]![i]!;
      v.x = q.x; v.y = q.y; v.z = q.z;
      v.u = (((j / w) * 2 - 1) * strapHalf) / EPHOD_TILE; v.v = ((i / n) * 0.49) / EPHOD_TILE;
    }, { outward: v3(side * 0.2, 1, 0.1) });
    if (fine) {
      for (const c of [-1, 1]) gold.tube(evenly(strapLine(c, 0.0008).line, n).map(mirror), () => 0.002, wireSides);
      gold.tube([-1, 0, 1].map((c) => mirror(strapLine(c, 0.0012).line.at(-1)!)), () => 0.002, wireSides);
    }

    // The square Shoham in its house of gold, on the shoulder where it can be seen from the front.
    const middle = strapLine(0, 0.0026);
    let k = middle.crest;
    for (let d = 0; d < 0.03; k++) d += middle.line[k]!.distanceTo(middle.line[k - 1]!);
    const seat = mirror(middle.line[k]!.clone());
    const down = mirror(middle.line[k + 3]!.clone()).sub(mirror(middle.line[k - 3]!.clone())).normalize();
    const across = strapLine(1, 0).line[k]!.sub(strapLine(-1, 0).line[k]!);
    const right = v3(across.x, across.y * side, across.z * side).addScaledVector(down, -down.dot(v3(across.x, across.y * side, across.z * side))).normalize();
    const up = down.negate();
    const normal = new THREE.Vector3().crossVectors(right, up);
    const half = 0.0158;
    const basis = new THREE.Matrix4().makeBasis(right, up, normal).setPosition(seat.clone().addScaledVector(normal, 0.0012));
    setStone(shoham, SHOHAM, basis, half, GIRDLE, detail);
    goldHouse(gold, basis, half, detail, 0.006);

    // Rings at the corners of the Choshen, sewn through its edge.
    const corner = (y: number): V3 => onChoshen(side * (CHOSHEN_SIZE / 2 - 0.0075), y, 0.0035, new THREE.Vector3());
    const ringX = v3(1, 0, -side * 0.28).normalize();
    const ringY = v3(0, 1, 0);
    const upper = corner(CHOSHEN_Y + CHOSHEN_SIZE / 2 - 0.004);
    const lower = corner(CHOSHEN_Y - CHOSHEN_SIZE / 2 + 0.006);
    wireRing(gold, upper, ringX, ringY, 0.0068, 0.0019, detail);
    wireRing(gold, lower, ringX, ringY, 0.0064, 0.0018, detail);

    // A rope hangs from a clasp under the Shoham to the upper ring.
    const clasp = seat.clone().addScaledVector(up, -(half + 0.0075)).addScaledVector(normal, 0.0034);
    wireRing(gold, clasp, right, up, 0.0046, 0.0018, detail);
    const from = clasp.clone().addScaledVector(up, -0.0055).addScaledVector(normal, 0.002);
    const to = upper.clone().add(v3(0, 0.0105, 0.0035));
    goldRope(gold, [from, from.clone().lerp(to, 0.5).add(v3(side * 0.001, -0.003, 0.0055)), to], detail);

    // A cord of Techeiles ties the lower ring to the ring of the Ephod, "above its belt".
    const anchor = mirror(strapLine(0, 0.0045).line.at(-1)!).add(v3(0, 0.006, 0.002));
    wireRing(gold, anchor, ringX, ringY, 0.0062, 0.0018, detail);
    const blue = mul(TECHEILES, 1.35);
    if (tier === 2) woolCord(wool, [lower, anchor], 0.003, detail, blue);
    if (fine) {
      const bends = by(detail, 12, 7, 0, 0);
      for (const ply of [1, -1]) {
        woolCord(wool, spline([
          lower.clone().add(v3(0, 0, 0.002 * ply)), lower.clone().lerp(anchor, 0.45).add(v3(0, 0.0045 * ply - 0.004, 0.0075)), anchor.clone().add(v3(0, 0, 0.002 * ply)),
        ], bends), 0.0021, detail, blue);
      }
      // The knot, and two loose ends over the belt.
      const knot = anchor.clone().add(v3(side * 0.001, -0.004, 0.0035));
      wool.blob(place(knot.x, knot.y, knot.z, 0.0056, 0.0048, 0.0045), by(detail, 10, 7, 4, 4), blue);
      for (const [x, fall] of [[0.006, 0.062], [-0.005, 0.05]] as const) {
        woolCord(wool, spline([[0, 0, 0], [0.6, 0.3, 0.0075], [1, 0.7, 0.0075], [1.2, 1, 0.005]].map(([a, b, z]) => knot.clone().add(v3(side * x * a!, -fall * b!, z!))), bends), 0.0019, detail, blue);
      }
    }
  }

  // Choshen: folded double, slightly curved over the heart.
  const inside = 0.5 - CHOSHEN_BORDER;
  const cells = by(detail, 10, 8, 4, 2);
  /** A point on the outline of a square of half width 1. `j` runs to 4 × `cells`. */
  const square = (j: number): readonly [number, number] => {
    const side = Math.floor(j / cells) % 4;
    const f = ((j / cells) % 1) * 2 - 1;
    return ([[f, 1], [1, -f], [-f, -1], [-1, f]] as const)[side]!;
  };
  if (tier < 3) {
    // The photographed embroidery frames a field of the same brocade as the Ephod.
    const rings = fine ? [0.5, 0.45, inside + 0.004, inside] : [0.5, inside];
    choshen.grid(rings.length - 1, 4 * cells, (i, j, v) => {
      const [sx, sy] = square(j);
      const r = rings[i]!;
      onChoshen(sx * r * CHOSHEN_SIZE, CHOSHEN_Y + sy * r * CHOSHEN_SIZE, fine && (i === 1 || i === 2) ? 0.0012 : 0, p);
      v.x = p.x; v.y = p.y; v.z = p.z; v.u = sx * r + 0.5; v.v = sy * r + 0.5;
    }, { outward: v3(0, 0, 1) });
    field.grid(cells, cells, (i, j, v) => {
      const a = ((j / cells) * 2 - 1) * inside;
      const b = (1 - (i / cells) * 2) * inside;
      onChoshen(a * CHOSHEN_SIZE, CHOSHEN_Y + b * CHOSHEN_SIZE, 0, p);
      v.x = p.x; v.y = p.y; v.z = p.z; v.u = p.y / EPHOD_TILE; v.v = p.x / EPHOD_TILE;
      // Shade beside the raised border.
      v.r = v.g = v.b = 1 - 0.3 * (Math.max(Math.abs(a), Math.abs(b)) / inside) ** 14;
    }, { outward: v3(0, 0, 1) });
  } else {
    choshen.grid(cells, cells, (i, j, v) => {
      const a = j / cells - 0.5;
      const b = 0.5 - i / cells;
      onChoshen(a * CHOSHEN_SIZE, CHOSHEN_Y + b * CHOSHEN_SIZE, 0, p);
      v.x = p.x; v.y = p.y; v.z = p.z; v.u = a + 0.5; v.v = b + 0.5;
    }, { outward: v3(0, 0, 1) });
  }
  // Folded edge and back.
  choshen.grid(3, 4 * cells, (i, j, v) => {
    const [sx, sy] = square(j);
    const r = [1, 1.012, 1.012, 0.9][i]!;
    onChoshen((sx * r * CHOSHEN_SIZE) / 2, CHOSHEN_Y + (sy * r * CHOSHEN_SIZE) / 2, [0, -0.002, -0.009, -0.011][i]!, p);
    v.x = p.x; v.y = p.y; v.z = p.z; v.u = clamp(sx * 0.4925 + 0.5, 0, 1); v.v = clamp(sy * 0.4925 + 0.5, 0, 1);
    v.r = v.g = v.b = [1, 0.8, 0.55, 0.3][i]!;
  }, { closed: true });
  const border = (half: number, lift: number, wire: number): void => {
    const n = 4 * by(detail, 10, 6, 2, 1);
    settings.tube(Array.from({ length: n + 1 }, (_, k) => {
      const [sx, sy] = square((k / n) * 4 * cells);
      return onChoshen(sx * half * CHOSHEN_SIZE, CHOSHEN_Y + sy * half * CHOSHEN_SIZE, lift, new THREE.Vector3());
    }), (t) => wire * (fine ? 1 + 0.14 * Math.sin(t * Math.PI * 64) : 1), wireSides, {
      color: (t) => grey(fine ? 0.94 + 0.10 * Math.sin(t * Math.PI * 64) : 1),
    });
  };
  if (tier < 3) border(0.4965, 0.0009, 0.0024);
  if (fine) border(inside, 0.0013, 0.0014);
  if (fine) {
    // Couched gold filigree cords part the 4 rows and 3 columns of stones (HERO + NEAR).
    const wide = inside * CHOSHEN_SIZE;
    const segs = by(detail, 14, 9, 0, 0);
    const couch = (at: (f: number) => readonly [x: number, y: number]): void => {
      settings.tube(Array.from({ length: segs + 1 }, (_, i) => {
        const [x, y] = at((i / segs) * 2 - 1);
        return onChoshen(x, CHOSHEN_Y + y, 0.0007, new THREE.Vector3());
      }), (t) => (tier === 0 ? 0.00095 : 0.00105) * (1 + 0.15 * Math.sin(t * Math.PI * 18)), 4, {
        color: (t) => grey(0.92 + 0.12 * Math.sin(t * Math.PI * 18)),
      });
    };
    for (const k of [-1, 0, 1]) couch((f) => [f * wide, k * STONE_PITCH[1]]);
    for (const k of [-0.5, 0.5]) couch((f) => [k * STONE_PITCH[0], f * wide]);
    // Filigree gold rosette beads at the 6 interior grid crossings on HERO.
    if (tier === 0) {
      for (const kx of [-0.5, 0.5]) {
        for (const ky of [-1, 0, 1]) {
          onChoshen(kx * STONE_PITCH[0], CHOSHEN_Y + ky * STONE_PITCH[1], 0.0014, p);
          settings.bead(p.x, p.y, p.z, 0.00135, grey(1.06));
        }
      }
    }
  }
  STONES.forEach((_, index) => {
    // Hebrew RTL reading order facing +Z (viewer's right = +X, matching keilimInspector.ts): Row 1 reads Odem (+X), Pitdah (0), Bareket (-X).
    const x = (1 - (index % 3)) * STONE_PITCH[0];
    const y = CHOSHEN_Y + (1.5 - Math.floor(index / 3)) * STONE_PITCH[1];
    const normal = v3(2 * CHOSHEN_BOW * x, 0.07, 1).normalize();
    const right = v3(1, 0, -normal.x).normalize();
    const basis = new THREE.Matrix4().makeBasis(right, new THREE.Vector3().crossVectors(normal, right), normal).setPosition(onChoshen(x, y, 0.0004, p));
    setStone(gems, index, basis, STONE_HALF, GIRDLE, detail);
    goldHouse(settings, basis, STONE_HALF, detail);
  });
  // Urim v'Tumim parchment scroll peeking cleanly from the right/top fold of the double-square Choshen (Shemos 28:30; Rashi).
  // Strictly blank warm cream parchment with gold-trimmed scroll border — zero Divine-Name glyphs written.
  if (tier < 3) {
    const pouchCols = by(detail, 8, 6, 4, 2);
    const pouchRows = by(detail, 8, 6, 4, 2);
    const x0 = 0.22 * CHOSHEN_SIZE;
    const x1 = 0.565 * CHOSHEN_SIZE;
    const y0 = CHOSHEN_Y - 0.16 * CHOSHEN_SIZE;
    const y1 = CHOSHEN_Y + 0.555 * CHOSHEN_SIZE;
    const liftFront = -0.0032;
    const liftBack = -0.0068;
    const cream = (u: number, v: number): RGB => {
      // Gently warmer/shaded deeper inside the Choshen fold, brighter cream parchment along the peeking right/top edge.
      const edge = smoothstep(Math.max(u, v), 0.35, 0.92);
      return [lerp(0.84, 0.97, edge), lerp(0.75, 0.91, edge), lerp(0.56, 0.74, edge)];
    };
    const goldTrim: RGB = [0.92, 0.76, 0.34];
    choshenPouch.grid(pouchRows, pouchCols, (i, j, v) => {
      const u = j / pouchCols;
      const t = i / pouchRows;
      const x = lerp(x0, x1, u);
      const y = lerp(y0, y1, t);
      onChoshen(x, y, liftFront, p);
      v.x = p.x; v.y = p.y; v.z = p.z; v.u = u; v.v = t;
      const c = cream(u, t);
      v.r = c[0]; v.g = c[1]; v.b = c[2];
    }, { outward: v3(0, 0, 1) });
    choshenPouch.grid(pouchRows, pouchCols, (i, j, v) => {
      const u = j / pouchCols;
      const t = i / pouchRows;
      const x = lerp(x0, x1, u);
      const y = lerp(y0, y1, t);
      onChoshen(x, y, liftBack, p);
      v.x = p.x; v.y = p.y; v.z = p.z; v.u = u; v.v = t;
      const c = cream(u, t);
      v.r = c[0] * 0.86; v.g = c[1] * 0.86; v.b = c[2] * 0.86;
    }, { outward: v3(0, 0, -1) });
    const rollSteps = by(detail, 10, 6, 4, 2);
    const rollSides = by(detail, 8, 6, 4, 3);
    // Rolled parchment scroll edge along the right peeking margin and top fold edge.
    choshenPouch.tube(
      Array.from({ length: rollSteps + 1 }, (_, k) =>
        onChoshen(x1, lerp(y0, y1, k / rollSteps), (liftFront + liftBack) * 0.5, new THREE.Vector3())),
      () => 0.0046,
      rollSides,
      { domeStart: true, domeEnd: true, color: () => [0.95, 0.88, 0.68] },
    );
    choshenPouch.tube(
      Array.from({ length: rollSteps + 1 }, (_, k) =>
        onChoshen(lerp(x0, x1, k / rollSteps), y1, (liftFront + liftBack) * 0.5, new THREE.Vector3())),
      () => 0.0038,
      rollSides,
      { domeStart: true, domeEnd: true, color: () => [0.96, 0.89, 0.70] },
    );
    // Gold-trimmed scroll border strips along the emerging parchment rim (no glyphs).
    choshenPouch.tube(
      Array.from({ length: rollSteps + 1 }, (_, k) =>
        onChoshen(x1 - 0.008, lerp(y0 + 0.006, y1 - 0.006, k / rollSteps), liftFront + 0.0012, new THREE.Vector3())),
      () => 0.0016,
      4,
      { domeStart: true, domeEnd: true, color: () => goldTrim },
    );
    choshenPouch.tube(
      Array.from({ length: rollSteps + 1 }, (_, k) =>
        onChoshen(lerp(x0 + 0.006, x1 - 0.006, k / rollSteps), y1 - 0.007, liftFront + 0.0012, new THREE.Vector3())),
      () => 0.0016,
      4,
      { domeStart: true, domeEnd: true, color: () => goldTrim },
    );
  }
  for (const part of [gold, binding, settings, gems, shoham, ephod, ephodBackVest, choshen, choshenPouch, field, techeiles, techeilesSplit, wool]) part.cling();
  return { gold, binding, bells72, bells72Inside, rimonim72, bells36, bells36Inside, rimonim36, settings, gems, shoham, ephod, ephodBackVest, choshen, choshenPouch, field, techeiles, techeilesSplit, wool };
}

const TZITZ_SPAN = 1.42;
const TZITZ_LOW = 0.0285;
/** Two etzba'os high, from ear to ear. */
function buildTzitz(detail: Detail): {
  plate: THREE.BufferGeometry;
  trim: THREE.BufferGeometry;
  ties: THREE.BufferGeometry;
  crownCord?: THREE.BufferGeometry;
} {
  const { tier } = detail;
  const plate = new Sculpt();
  const trim = new Sculpt();
  const ties = new Sculpt();
  const crownCord = new Sculpt();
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
  const n = by(detail, 26, 18, 10, 4);
  for (let k = 0; k <= n; k++) path.push(onBrow(lerp(-TZITZ_SPAN, TZITZ_SPAN, k / n), high, 0.0046, new THREE.Vector3()));
  for (let k = 0; k <= n; k++) path.push(onBrow(lerp(TZITZ_SPAN, -TZITZ_SPAN, k / n), TZITZ_LOW, 0.0046, new THREE.Vector3()));
  path.push(path[0]!.clone());
  // Crisp beveled gold rim framing the Tzitz band (strictly within TZITZ_LOW..high so Tefillin clearance stays intact).
  if (tier < 3) {
    trim.tube(path, () => by(detail, 0.00155, 0.00155, 0.0014, 0.0013), by(detail, 6, 5, 3, 3), {
      color: (_, a) => grey(0.92 + 0.14 * Math.cos(a)),
    });
  }
  if (tier < 2) {
    // Chased gold tie-grommets at the two temple ends and top-center tie point (strictly <= high).
    for (const [phi, hy] of [
      [-TZITZ_SPAN + 0.025, (high + TZITZ_LOW) / 2],
      [TZITZ_SPAN - 0.025, (high + TZITZ_LOW) / 2],
      [0, high - 0.0032],
    ] as const) {
      onBrow(phi, hy, 0.0062, p);
      trim.bead(p.x, p.y, p.z, 0.0024, grey(1.06));
    }
  }

  // Three ribbons of Techeiles: one from each end, and one from the middle over the crown of the Mitznefes.
  // They are tied at the nape (Rashi, Shmos 28:37; Rambam, Klei HaMikdash 9:2).
  // The central overhead crown cord is built into its own batch ('Tzitz crown cord') so two-cord vs. three-cord Shittos toggle cleanly.
  const ribbon = (target: Sculpt, line: readonly V3[], width: number, across: (t: number) => V3, outward: V3): void => {
    const last = line.length - 1;
    const strips = by(detail, 4, 4, 1, 1);
    const normal = new THREE.Vector3();
    let length = 0;
    const run = line.map((q, i) => (length += i ? q.distanceTo(line[i - 1]!) : 0));
    target.grid(last, strips, (i, j, v) => {
      const c = (j / strips) * 2 - 1;
      const side = across(i / last);
      const q = line[i]!;
      normal.subVectors(line[Math.min(last, i + 1)]!, line[Math.max(0, i - 1)]!).cross(side).normalize();
      if (normal.dot(outward) < 0) normal.negate();
      // Both edges are folded under.
      const edge = strips > 1 ? [-0.0014, 0.0001, 0.00045, 0.0001, -0.0014][j]! : 0;
      const x = strips > 1 ? [-1, -0.94, 0, 0.94, 1][j]! * width : c * width;
      v.x = q.x + side.x * x + normal.x * edge; v.y = q.y + side.y * x + normal.y * edge; v.z = q.z + side.z * x + normal.z * edge;
      v.u = YARN_BAND + j / strips; v.v = run[i]! * BAND_TWIST;
      // Rich P'til Techeiles crown with deeper woven selvedge contrast along folded edges.
      const isEdge = strips > 1 && (j === 0 || j === strips);
      const ribShade = isEdge ? 0.92 : strips > 1 && j === 2 ? 1.44 : 1.32;
      [v.r, v.g, v.b] = isEdge ? [TECHEILES[0] * 1.15, TECHEILES[1] * 0.85, TECHEILES[2] * 1.12] : mul(TECHEILES, ribShade);
    }, { outward });
  };
  const nape = v3(0, 0.001, -0.1055);
  const half = 0.0047;
  for (const side of [-1, 1]) {
    const end = onBrow(side * (TZITZ_SPAN - 0.03), (high + TZITZ_LOW) / 2, 0.0062, new THREE.Vector3());
    const upright = v3(0, 1, 0);
    ribbon(ties, spline([end, v3(side * 0.0865, 0.038, -0.03), v3(side * 0.07, 0.02, -0.079), v3(side * 0.034, 0.006, -0.101), nape], by(detail, 16, 10, 4, 2)), half, () => upright, v3(side, 0, -1));
    // The loose ends lie on his back, finished with knotted cord tips on HERO/NEAR.
    const fall = spline([nape, v3(side * 0.011, -0.04, -0.116), v3(side * 0.021, -0.115, -0.122), v3(side * 0.026, -0.2, -0.131)], by(detail, 10, 6, 3, 1));
    ribbon(ties, fall, half, (t) => v3(1, 0, side * 0.3 * t), v3(0, 0, -1));
    if (tier < 2) {
      const tip = fall.at(-1)!;
      ties.blob(place(tip.x, tip.y - 0.004, tip.z, 0.0042, 0.0065, 0.0042), 6, mul(TECHEILES, 1.32), [0.3, 0.4]);
      const loop = [nape, v3(side * 0.017, 0.0105, -0.1135), v3(side * 0.031, 0.001, -0.1145), v3(side * 0.018, -0.0105, -0.1125), nape];
      ribbon(ties, spline(loop, by(detail, 14, 8, 0, 0)), half * 0.8, () => v3(0, 0, 1), v3(side, 0, 0));
    }
  }
  if (tier < 3) {
    const crown = overCrown(MITZNEFES_GADOL, onBrow(0, high - 0.004, 0.0062, new THREE.Vector3()), nape, 0.0016);
    ribbon(crownCord, evenly(crown, by(detail, 36, 20, 8, 0)), half, () => v3(1, 0, 0), v3(0, 1, 0));
    ties.blob(place(nape.x, nape.y, nape.z - 0.003, 0.0078, 0.0062, 0.0055), by(detail, 10, 7, 4, 4), mul(TECHEILES, 1.25), [0.3, 0.4]);
  }
  return {
    plate: plate.build(),
    trim: trim.build(),
    ties: ties.build(),
    crownCord: crownCord.empty ? undefined : crownCord.build(),
  };
}

/**
 * Kohen Gadol Tefillin shel Rosh (Rambam, Klei HaMikdash 10:1–3; Zevachim 19a):
 * black leather square Bayis seated strictly between the golden Tzitz upper edge (0.0685 m)
 * and the raised white Mitznefes lower lip (~0.094 m), with black Retzuah straps passing back around the head.
 */
function buildTefillinShelRosh(detail: Detail): { bayis: THREE.BufferGeometry; straps: THREE.BufferGeometry } {
  const { tier } = detail;
  const bayis = new Sculpt();
  const straps = new Sculpt();
  const centerY = 0.0805;
  const p = new THREE.Vector3();
  skullPoint(0, centerY, p);
  const frontZ = Math.max(p.z, 0.088);
  const addBox = (
    target: Sculpt,
    cx: number, cy: number, cz: number,
    wx: number, wy: number, wz: number,
    tiltX = -0.22,
    shade = 1,
  ): void => {
    const rot = new THREE.Matrix4().makeRotationX(tiltX);
    const mat = new THREE.Matrix4().makeTranslation(cx, cy, cz).multiply(rot);
    const hx = wx * 0.5, hy = wy * 0.5, hz = wz * 0.5;
    const faces: readonly { n: V3; c: readonly V3[] }[] = [
      { n: v3(0, 0, 1), c: [v3(-hx, -hy, hz), v3(hx, -hy, hz), v3(hx, hy, hz), v3(-hx, hy, hz)] },
      { n: v3(0, 0, -1), c: [v3(hx, -hy, -hz), v3(-hx, -hy, -hz), v3(-hx, hy, -hz), v3(hx, hy, -hz)] },
      { n: v3(1, 0, 0), c: [v3(hx, -hy, hz), v3(hx, -hy, -hz), v3(hx, hy, -hz), v3(hx, hy, hz)] },
      { n: v3(-1, 0, 0), c: [v3(-hx, -hy, -hz), v3(-hx, -hy, hz), v3(-hx, hy, hz), v3(-hx, hy, -hz)] },
      { n: v3(0, 1, 0), c: [v3(-hx, hy, hz), v3(hx, hy, hz), v3(hx, hy, -hz), v3(-hx, hy, -hz)] },
      { n: v3(0, -1, 0), c: [v3(-hx, -hy, -hz), v3(hx, -hy, -hz), v3(hx, -hy, hz), v3(-hx, -hy, hz)] },
    ];
    const col = grey(shade);
    for (const face of faces) {
      target.grid(1, 1, (i, j, v) => {
        const idx = i === 0 ? (j === 0 ? 0 : 1) : (j === 0 ? 3 : 2);
        const q = face.c[idx]!.clone().applyMatrix4(mat);
        v.x = q.x; v.y = q.y; v.z = q.z; v.u = j; v.v = i;
        [v.r, v.g, v.b] = col;
      }, { outward: face.n.clone().applyMatrix4(rot) });
    }
  };
  // Flat Titura baseplate resting cleanly against the upper brow strictly between Tzitz (0.0685 m) and Mitznefes (~0.094 m)
  addBox(bayis, 0, centerY, frontZ + 0.0025, 0.027, 0.021, 0.005, -0.22, 0.92);
  // Crisp square leather Bayis projecting forward
  addBox(bayis, 0, centerY + 0.0005, frontZ + 0.012, 0.0195, 0.0175, 0.017, -0.22, 1.0);
  // Subtle three grooves dividing the four parshiyos chambers (visible on HERO / NEAR)
  if (tier < 2) {
    for (const ox of [-0.0049, 0, 0.0049]) {
      addBox(bayis, ox, centerY + 0.0008, frontZ + 0.0209, 0.0011, 0.016, 0.0014, -0.22, 0.55);
    }
  }
  // Black leather Retzuah straps passing back cleanly from both sides of the Titura under the Mitznefes to the nape
  const nape = v3(0, 0.012, -0.104);
  for (const side of [-1, 1]) {
    const start = v3(side * 0.014, centerY - 0.001, frontZ + 0.001);
    const pts = spline([
      start,
      v3(side * 0.056, centerY - 0.002, frontZ - 0.016),
      v3(side * 0.088, 0.070, -0.018),
      v3(side * 0.072, 0.036, -0.075),
      v3(side * 0.024, 0.016, -0.102),
      nape,
    ], by(detail, 14, 9, 4, 2));
    straps.tube(pts, () => 0.0026, by(detail, 5, 4, 3, 3), { color: () => grey(0.85) });
  }
  return { bayis: bayis.build(), straps: straps.build() };
}

/** קדש לה׳ raised from beaten gold, written without the vav as in Shmos 28:36 and Rambam, Hilchos Klei HaMikdash 9:1. Supports live 1-line / 2-line (Shabbos 63b; Sukkah 5a) toggling. */
function createTzitzMaterial(): THREE.MeshPhysicalMaterial {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const albedo = document.createElement('canvas');
  albedo.width = w;
  albedo.height = h;
  const paint = albedo.getContext('2d')!;
  const text = 'קדש לה׳';
  let currentLines: TzitzLinesOption = 'two_lines';
  /** The words take 10 cm of the 25 cm around the brow, so a viewer ahead or beside him can read them whole. */
  const write = (c: CanvasRenderingContext2D, lines: TzitzLinesOption, grow = 0): void => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.direction = 'rtl';
    c.lineJoin = 'round';
    if (lines === 'two_lines') {
      // Shabbos 63b / Sukkah 5a / Rashi (Shmos 28:36): Divine Name above, "Kodesh" below.
      c.font = '700 108px "Frank Ruhl Libre Variable", "Frank Ruhl Libre", "David Libre", "Noto Serif Hebrew", "Times New Roman", serif';
      c.fillText('לה׳', w / 2, h * 0.34, w * 0.32);
      c.fillText('קדש', w / 2, h * 0.71, w * 0.36);
      if (grow) {
        c.lineWidth = grow * 0.65;
        c.strokeText('לה׳', w / 2, h * 0.34, w * 0.32);
        c.strokeText('קדש', w / 2, h * 0.71, w * 0.36);
      }
      return;
    }
    c.font = '700 200px "Frank Ruhl Libre Variable", "Frank Ruhl Libre", "David Libre", "Noto Serif Hebrew", "Times New Roman", serif';
    c.fillText(text, w / 2, h * 0.54, w * 0.41);
    if (!grow) return;
    c.lineWidth = grow;
    c.strokeText(text, w / 2, h * 0.54, w * 0.41);
  };
  // Shallow facets left by the hammer.
  const rand = randomFrom(99);
  const blow = 32;
  const across = Math.ceil(w / blow) + 2;
  const blows = Array.from({ length: across * (Math.ceil(h / blow) + 2) }, () => rand());
  const beaten = (x: number, y: number): number => {
    const i = Math.floor(x / blow);
    const j = Math.floor(y / blow);
    const fx = smoothstep(x / blow - i, 0, 1);
    const fy = smoothstep(y / blow - j, 0, 1);
    const at = j * across + i;
    return lerp(lerp(blows[at]!, blows[at + 1]!, fx), lerp(blows[at + across]!, blows[at + across + 1]!, fx), fy);
  };
  // Base gold fill immediately so the texture is valid while the web font loads.
  paint.fillStyle = '#b57f22';
  paint.fillRect(0, 0, w, h);
  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const material = new THREE.MeshPhysicalMaterial({
    name: 'tzitz', map, color: 0xffffff, metalness: 1, roughness: 0.24, clearcoat: 0.12, clearcoatRoughness: 0.15,
  });
  let drawnLines: TzitzLinesOption | null = null;
  const draw = (lines: TzitzLinesOption = currentLines): void => {
    if (drawnLines === lines) return;
    drawnLines = lines;
    ctx.filter = 'none';
    ctx.fillStyle = '#404040';
    ctx.fillRect(0, 0, w, h);
    // Double-stepped chased gold bevel border on the Tzitz band.
    ctx.strokeStyle = '#9c9c9c';
    ctx.lineWidth = 7;
    ctx.strokeRect(16, 16, w - 32, h - 32);
    ctx.strokeStyle = '#202020';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 26, w - 52, h - 52);
    ctx.strokeStyle = '#7c7c7c';
    ctx.lineWidth = 3;
    ctx.strokeRect(32, 32, w - 64, h - 64);
    ctx.fillStyle = '#f4f4f4';
    ctx.filter = 'blur(2px)';
    write(ctx, lines);
    ctx.filter = 'none';
    const data = ctx.getImageData(0, 0, w, h).data;
    const height = new Float32Array(w * h);
    for (let i = 0; i < height.length; i++) {
      const raised = data[i * 4]! / 255;
      height[i] = raised + (1 - smoothstep(raised, 0.3, 0.8)) * 0.42 * beaten(i % w, Math.floor(i / w)) + rand() * 0.005;
    }
    const old = material.normalMap;
    material.normalMap = normalFromHeight(height, w, h, 3.4, false);
    old?.dispose();
    // Burnished letters on a deeper ground, with a crisp chased double-bevel frame.
    paint.filter = 'none';
    paint.fillStyle = '#b57f22';
    paint.fillRect(0, 0, w, h);
    paint.strokeStyle = '#f9d474';
    paint.lineWidth = 7;
    paint.strokeRect(16, 16, w - 32, h - 32);
    paint.strokeStyle = '#6c4208';
    paint.lineWidth = 3;
    paint.strokeRect(26, 26, w - 52, h - 52);
    paint.strokeStyle = '#e8b94d';
    paint.lineWidth = 2.5;
    paint.strokeRect(32, 32, w - 64, h - 64);
    paint.filter = 'blur(2.5px)';
    paint.fillStyle = paint.strokeStyle = '#1f1002';
    write(paint, lines, 11);
    paint.filter = 'none';
    paint.fillStyle = '#ffeab2';
    write(paint, lines);
    map.needsUpdate = true;
  };
  material.userData.setTzitzLines = (lines: TzitzLinesOption): void => {
    currentLines = lines;
    draw(lines);
  };
  const fontSpec = '700 100px "Frank Ruhl Libre Variable"';
  const fonts = typeof document !== 'undefined' ? (document.fonts as FontFaceSet | undefined) : undefined;
  if (!fonts || fonts.check(fontSpec, text)) {
    draw(currentLines);
  } else {
    fonts.load(fontSpec, text).then(() => draw(currentLines), () => draw(currentLines));
  }
  return material;
}

// ---------------------------------------------------------------------------
// Things the figures hold
// ---------------------------------------------------------------------------

type PropMaterial = 'gold' | 'machtahGold' | 'silver' | 'wood' | 'bronze' | 'matte' | 'ember';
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
  // Seated dark ash/ember bed beneath the lumps so coals never float above the bare gold floor.
  heap(kit, v3(at.x, at.y - 0.017, at.z), radius * 1.12, 0.016, [0.06, 0.035, 0.025], 19);
  const n = kit.by(46, 40, 16, 8);
  for (let i = 0; i < n; i++) {
    const r = radius * Math.sqrt((i + 0.5) / n) * 0.76;
    const a = i * 2.4;
    const size = radius * (0.14 + 0.065 * rand());
    const lump = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rand() * 3, rand() * 3, rand() * 3))
      .scale(v3(size, size * (0.65 + 0.3 * rand()), size * (0.8 + 0.4 * rand())))
      .setPosition(at.x + Math.cos(a) * r, at.y - 0.006 + radius * 0.22 * (1 - (r / radius) ** 2) + 0.004 * rand(), at.z + Math.sin(a) * r);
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
  const gold = kit.of('machtahGold');
  kit.turned('machtahGold', [[0, 0], [0.05, 0.001], [0.07, 0.006], [0.079, 0.018], [0.083, 0.038], [0.0895, 0.0425], [0.0895, 0.0455], [0.084, 0.0465], [0.079, 0.042], [0.0745, 0.02], [0.066, 0.009], [0, 0.005]], place(pan.x, pan.y - 0.022, pan.z));
  const rim = v3(0, 0.012, -0.08).add(pan);
  gold.tube(spline([rim, rim.clone().lerp(end, 0.12).add(v3(0, 0.006, 0)), rim.clone().lerp(end, 0.5), end], kit.steps),
    (t) => 0.0085 + 0.002 * bell(t, 0.02, 0.06) + 0.0016 * bell(t, 0.2, 0.015) + 0.0016 * bell(t, 0.24, 0.015) + 0.0045 * bell(t, 1, 0.035), kit.rod, { domeEnd: true });
  if (live) liveCoals(kit, v3(pan.x, pan.y + 0.005, pan.z), 0.056);
  else heap(kit, v3(pan.x, pan.y - 0.012, pan.z), 0.064, 0.032, [0.2, 0.085, 0.035], 4);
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

/** Beaten silver trumpet with raised double-beaded grip collars & chased bell-lip collar. The mouthpiece is at `mouth`. */
function chatzotzrah(kit: PropKit, mouth: V3, dir: V3): void {
  const length = AMAH;
  const profile: Profile = [
    [0.0012, 0.006], [0.0055, 0], [0.0102, 0.0015], [0.0110, 0.006], [0.0076, 0.018], [0.0062, 0.03],
    // First double-beaded silver grip collar
    [0.0064, 0.108], [0.0096, 0.111], [0.0098, 0.115], [0.0078, 0.118], [0.0098, 0.121], [0.0096, 0.125], [0.0066, 0.128],
    // Second double-beaded silver grip collar
    [0.0076, 0.248], [0.0114, 0.251], [0.0116, 0.255], [0.0092, 0.259], [0.0116, 0.263], [0.0114, 0.267], [0.0080, 0.270],
    // Flared bell + chased reinforcing lip collar
    [0.0105, 0.35], [0.0165, 0.405], [0.0255, 0.44], [0.0385, 0.465], [0.0472, 0.474], [0.0494, 0.4775], [0.0492, 0.4805], [0.0472, 0.482],
    [0.037, 0.468], [0.0235, 0.441], [0.0145, 0.405], [0.008, 0.35], [0.0005, 0.3],
  ].map(([r, y]) => [r!, (y! / 0.48) * length] as const);
  const kept = outline(profile, kit.by(0.00035, 0.0007, 0.004, 0.012));
  kit.of('silver').turned(kept.map((i) => profile[i]!), kit.sides, along(mouth, dir), {
    color: (i) => {
      const idx = kept[i]!;
      // Darken recessed collar channels & interior bell throat, brighten raised collar beads.
      if (idx === 9 || idx === 16) return grey(0.76);
      if (idx === 7 || idx === 8 || idx === 10 || idx === 11 || idx === 14 || idx === 15 || idx === 17 || idx === 18 || idx === 25) return grey(1.06);
      if (idx >= 29) return grey(0.55);
      return WHITE;
    },
  });
}

/** Small spouted oil jug, tipped towards +X or −X by `tilt`. */
function oilJug(kit: PropKit, at: V3, yaw: number, tilt: number): void {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ')).setPosition(at);
  const gold = kit.of('gold');
  kit.turned('gold', [[0, -0.06], [0.023, -0.06], [0.024, -0.055], [0.016, -0.05], [0.031, -0.035], [0.042, -0.008], [0.04, 0.016], [0.026, 0.038], [0.0155, 0.05], [0.0145, 0.062], [0.0195, 0.073], [0.0185, 0.0745], [0.0125, 0.062], [0.012, 0.05], [0, 0.045]], m);
  const local = (list: readonly (readonly [number, number, number])[]): V3[] => list.map((q) => v3(...q).applyMatrix4(m));
  gold.tube(spline(local([[0, 0.0, 0.036], [0, 0.018, 0.058], [0, 0.046, 0.07], [0, 0.058, 0.084]]), kit.by(8, 7, 3, 2)), (t) => 0.0088 - 0.0048 * t, kit.rod);
  gold.tube(spline(local([[0, 0.06, -0.015], [0, 0.071, -0.046], [0, 0.045, -0.073], [0, -0.004, -0.071], [0, -0.022, -0.036]]), kit.by(12, 10, 5, 3)), () => 0.0046, kit.rod);
}

/** Melkachayim: spring tongs for the wicks. */
function wickTongs(kit: PropKit, tip: V3, back: V3, apart: V3): void {
  const dir = tip.clone().sub(back).normalize();
  const side = apart.clone().addScaledVector(dir, -apart.dot(dir)).normalize();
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
// Arachin 13b & Tehillim 33:2, 92:4, 144:9 (Nevel Asor = 10 strings; Mishnah Arachin 2:3–5 & Rambam Klei HaMikdash 3:3–6 do not assign 12 strings).
const KINOR: HarpShape = { height: 0.56, half: 0.17, strings: 10, box: 0.115 };
const NEVEL: HarpShape = { height: 0.7, half: 0.195, strings: 10, box: 0.165 };

/** Build `count` taut strings and tuning pegs for a lyre/Kinnor into `target` (`matte` FrontSide sculpt). */
function buildHarpStrings(target: Sculpt, detail: Detail, shape: HarpShape, m: THREE.Matrix4, count: number, spread = 0.68): void {
  if (detail.tier >= 3) return;
  const { height, half, box } = shape;
  const at = (x: number, y: number, z: number): V3 => v3(x, y, z).applyMatrix4(m);
  const yokeY = height * 0.885;
  const bridgeY = box * 0.52;
  const pegGold: RGB = [0.90, 0.75, 0.34];
  for (let k = 0; k < count; k++) {
    const x = (k / (count - 1)) * 2 - 1;
    const top = at(x * half * spread, yokeY + x * 0.006, 0.012);
    target.tube([top, at(x * half * 0.52, bridgeY, 0.0245)], () => 0.0009, 3, { color: () => [0.85, 0.76, 0.52] });
    if (detail.tier < 2) {
      const pegTop = at(x * half * spread, yokeY + x * 0.006 + 0.017, 0.004);
      target.tube([pegTop, at(x * half * spread, yokeY + x * 0.006 - 0.004, 0.008)], () => 0.0023, 4, { domeStart: true, color: () => pegGold });
    }
  }
}

/** A lyre in its own plane: base at the origin, strings in X–Y, front towards +Z. */
function harp(kit: PropKit, shape: HarpShape, m: THREE.Matrix4, skipStrings = false): void {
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
  if (kit.detail.tier < 2) rim(0.42, 0.0174, 0.0016);
  const braided = kit.detail.tier < 2;
  // Swan-necked arms with subtle chased braid-twist relief, ringed at the joints and ending in buds.
  for (const s of [-1, 1]) {
    const path = spline([
      at(s * half * 0.62, box * 1.02, 0), at(s * half * 0.93, height * 0.4, 0.002), at(s * half * 0.83, height * 0.62, 0.004),
      at(s * half * 0.9, height * 0.84, 0), at(s * half * 1.06, height * 0.97, -0.012), at(s * half * 1.16, height * 1.0, -0.03),
    ], kit.by(22, 18, 7, 4));
    gold.tube(
      path,
      (t, a) => {
        const collar = bell(t, 0.1, 0.018) + bell(t, 0.14, 0.018) + bell(t, 0.52, 0.02) + bell(t, 0.82, 0.018);
        const braid = braided ? 0.00085 * Math.sin(t * 46 + a * 3 * s) * (1 - clamp(collar, 0, 1)) * smoothstep(t, 0.15, 0.25) * (1 - smoothstep(t, 0.80, 0.92)) : 0;
        return 0.0112 - 0.0035 * t + 0.0028 * collar + 0.0045 * bell(t, 1, 0.04) + braid;
      },
      kit.by(10, 8, 4, 3),
      {
        domeEnd: true,
        color: (t, a) => grey(braided ? 0.94 + 0.09 * Math.sin(t * 46 + a * 3 * s) : 1),
      },
    );
  }
  const yokeY = height * 0.885;
  gold.tube(
    [at(-half * 1.08, yokeY - 0.008, 0.004), at(0, yokeY, 0.006), at(half * 1.08, yokeY + 0.008, 0.004)],
    (t, a) => {
      const endBand = bell(t, 0, 0.045) + bell(t, 0.09, 0.022) + bell(t, 0.91, 0.022) + bell(t, 1, 0.045);
      const braid = braided ? 0.0006 * Math.sin(t * 36 + a * 2) * (1 - clamp(endBand, 0, 1)) : 0;
      return 0.0078 + 0.003 * endBand + braid;
    },
    kit.by(10, 8, 4, 3),
    { domeStart: true, domeEnd: true, color: (t, a) => grey(braided ? 0.94 + 0.08 * Math.sin(t * 36 + a * 2) : 1) },
  );
  const bridgeY = box * 0.52;
  gold.tube([at(-half * 0.56, bridgeY, 0.021), at(half * 0.56, bridgeY, 0.021)], () => 0.0042, kit.wire, { domeStart: true, domeEnd: true });
  if (!skipStrings && kit.detail.tier < 3) for (let k = 0; k < strings; k++) {
    const x = (k / (strings - 1)) * 2 - 1;
    const top = at(x * half * 0.68, yokeY + x * 0.006, 0.012);
    kit.of('matte').tube([top, at(x * half * 0.5, bridgeY, 0.0245)], () => 0.0009, 3, { color: () => [0.82, 0.74, 0.55] });
    if (kit.detail.tier < 2) {
      const pegTop = at(x * half * 0.68, yokeY + x * 0.006 + 0.017, 0.004);
      gold.tube([pegTop, at(x * half * 0.68, yokeY + x * 0.006 - 0.004, 0.008)], () => 0.0024, 4, { domeStart: true });
      if (kit.detail.tier === 0) gold.bead(pegTop.x, pegTop.y, pegTop.z, 0.0030, grey(1.06));
    }
  }
}

/** One cymbal of bronze with a hilt behind it. `inwards` is the way to the other one. */
function cymbal(kit: PropKit, centre: V3, inwards: V3, hilt: V3, up: V3): void {
  kit.turned('bronze', [
    [0.0001, -0.024], [0.016, -0.023], [0.027, -0.015], [0.033, -0.006], [0.06, -0.0035], [0.083, 0], [0.084, 0.002], [0.06, -0.001], [0.033, -0.003], [0.025, -0.012], [0.0001, -0.02],
  ], along(centre, inwards));
  const bar = up.clone().normalize();
  const bow = (k: number, back: number): V3 => hilt.clone().addScaledVector(bar, k).addScaledVector(inwards, back);
  kit.of('bronze').tube(spline([bow(0.047, 0.032), bow(0.05, 0.008), bow(0.036, 0), bow(0, 0), bow(-0.036, 0), bow(-0.05, 0.008), bow(-0.047, 0.032)], kit.steps), () => 0.0066, kit.rod);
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
  /** Radius of the shaft that the hand grips. */
  readonly shaft?: number;
  /** Width of a thing with two arms, which the hand presses together between the palm and the fingers. */
  readonly span?: number;
  /** Distance of a point from the vessel that the hand holds. */
  readonly around?: (p: V3) => number;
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
/** One of the Levi'im strikes the cymbals, and no more than one. Arachin 2:5. */
const CYMBALIST = 5;
/** How far each arm turns for them to meet. */
const CLASH = 0.36;
const STANCE = { left: [0.098, 0.006, 0.16], right: [-0.098, 0.018, -0.14] } as const;
const ELBOW_OUT = v3(-0.75, -0.35, -0.55);

/** Outlines of vessels that hands hold, from the base to the rim. They bulge all the way. */
const MIZRAK_OUTSIDE: Profile = [[0, -0.092], [0.04, -0.056], [0.066, -0.03], [0.083, -0.002], [0.0975, 0.0385]];
const BAZICH_OUTSIDE: Profile = [[0.026, -0.036], [0.054, 0.01], [0.061, 0.029]];

/**
 * A hand on the wall of a round vessel, palm against it at the height `at`, fingers round it and thumb up. The
 * hand lies `round` radians nearer to the man than the side of the vessel, and its fingers dip by `dip`.
 */
function cradle(centre: V3, outside: Profile, at: number, round: number, dip: number): { right: Hold; left: Hold } {
  const around = (p: V3): number => {
    const r = Math.hypot(p.x - centre.x, p.z - centre.z);
    const y = p.y - centre.y;
    let most = Math.max(y - outside[outside.length - 1]![1], outside[0]![1] - y);
    for (let k = 1; k < outside.length; k++) {
      const [r0, y0] = outside[k - 1]!;
      const [r1, y1] = outside[k]!;
      most = Math.max(most, ((r - r0) * (y1 - y0) - (y - y0) * (r1 - r0)) / Math.hypot(r1 - r0, y1 - y0));
    }
    return most;
  };
  const k = Math.max(1, outside.findIndex(([, y]) => y > at));
  const [r0, y0] = outside[k - 1]!;
  const [r1, y1] = outside[k]!;
  const tilt = Math.atan2(r1 - r0, y1 - y0);
  const away = v3(-Math.cos(round), 0, -Math.sin(round));
  const wall = away.clone().multiplyScalar(Math.sin(tilt)).add(v3(0, Math.cos(tilt), 0));
  const palm = away.clone().multiplyScalar(-Math.cos(tilt)).add(v3(0, Math.sin(tilt), 0));
  const forward = v3(-Math.sin(round), 0, Math.cos(round)).multiplyScalar(Math.cos(dip)).addScaledVector(wall, -Math.sin(dip));
  const touch = centre.clone().addScaledVector(away, lerp(r0, r1, (at - y0) / (y1 - y0))).add(v3(0, at, 0));
  const right: Hold = {
    at: touch.addScaledVector(forward, -0.058).addScaledVector(palm, -PALM - 0.002), forward,
    thumb: new THREE.Vector3().crossVectors(forward, palm), hand: 'support', pole: ELBOW_OUT, around,
  };
  const left = mirrorHold(right);
  left.at.x += centre.x * 2;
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
      // Palms up. The Kohen Gadol does not lift his hands above the Tzitz (said of Birkas Kohanim, cf. Tamid 7:2).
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
        pole: v3(s * 0.75, -0.35, -0.55), shaft: s < 0 ? 0.0086 : 0.0069,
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
        left: { ...cradle(bowl, MIZRAK_OUTSIDE, -0.04, 0.35, 0.45).left, pole: v3(0.75, -0.4, -0.5) },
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
        right: { at: v3(0, 1.058, 0.3), forward: v3(0.86, 0.12, 0.35), thumb: dir, hand: 'grip', pole: ELBOW_OUT, shaft: 0.0086 },
        left: { at: v3(0, 1.066, 0.405), forward: v3(-0.8, 0.1, 0.45), thumb: dir, hand: 'grip', pole: mirrorV(ELBOW_OUT), shaft: 0.0086 },
        // The one with the Machtah empties the live coals on the golden altar. The Ketores is brought by another. Tamid 6:2–3.
        props: { name: 'Machtah with live coals', build: (kit) => machtah(kit, pan, end, true) },
      };
    }
    case 'menorah_tending': {
      // Tongs are local to his feet, now on the top tread of the three-step stone.
      const rise = 0.9 * AMAH;
      const tip = v3(-0.262, 1.492 - rise, 0.462);
      const grip = v3(-0.212, 1.392 - rise, 0.3);
      const dir = tip.clone().sub(grip).normalize();
      const jug = v3(0.17, 1.265, 0.365);
      const right: Hold = { at: grip, forward: v3(0.5, 0.62, 0.45), thumb: dir, hand: 'grip', pole: v3(-0.8, -0.55, -0.1), shaft: 0.0034, span: 0.019 };
      return {
        body: { lean: 0.15 }, headPitch: 0.16, feet: { left: [0.1, -0.06, 0.2], right: [-0.1, 0.05, -0.1] }, joint: false, carrier: 'right',
        right,
        left: { at: jug.clone().add(v3(0.0292, 0.0252, -0.0605)), forward: v3(-0.62, 0.1, 0.72), thumb: v3(-0.074, 0.987, 0.152), hand: 'grip', pole: v3(0.7, -0.6, -0.2), shaft: 0.0046 },
        props: {
          name: 'Melkachayim',
          build: (kit) => {
            const { palm } = handBasis(right, false);
            wickTongs(kit, tip, grip.clone().addScaledVector(dir, -0.055).addScaledVector(palm, 0.0095), palm);
          },
        },
        second: { name: 'Oil jug', carrier: 'left', build: (kit) => oilJug(kit, jug, -0.45, 0.22) },
      };
    }
    case 'shulchan_service': {
      const bowl = v3(0, 1.1, 0.365);
      return {
        body: { lean: 0.12 }, headPitch: 0.3, feet: STANCE, joint: true, carrier: 'arms', ...cradle(bowl, BAZICH_OUTSIDE, -0.008, 0.25, 0.3),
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
          feet: { left: [0.11, 0.07, 0.15], right: [-0.106, -0.075, garment === 'kohen_gadol' ? -0.14 : -0.35] },
          right: { at: hold(0.14), forward: v3(0.75, 0.3, 0.25), thumb: dir, hand: 'grip', pole: ELBOW_OUT, shaft: 0.0138 },
          left: { at: hold(0.46), forward: v3(-0.8, 0.05, 0.2), thumb: dir, hand: 'grip', pole: v3(0.75, -0.3, -0.3), shaft: 0.0138 },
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
          body: { lean: 0.14 }, headPitch: 0.04, feet: STANCE, joint: true, carrier: 'arms', ...cradle(bowl, MIZRAK_OUTSIDE, -0.03, 0.2, 0.35),
          props: { name: 'Mizrak', build: (kit) => mizrak(kit, bowl, 'gold') },
        };
      }
      return { body: { lean: 0.15 }, headPitch: 0.02, feet: STANCE, joint: false, carrier: 'body', right: HANGING, left: mirrorHold(HANGING) };
    }
    case 'kiyor_washing': {
      // Natural forward lean toward the bronze spigot with neck/head aligned to the torso slope and relaxed waist/avnet seating.
      const right: Hold = { at: v3(-0.085, 0.875, 0.33), forward: v3(0.18, -0.14, 0.96), thumb: v3(0.65, 0.75, 0.08), hand: 'rest', pole: v3(-0.75, -0.25, -0.55) };
      return {
        body: { lean: 0.44, hipY: 0.89, hipZ: -0.04, hinge: 1.32 }, headPitch: 0.42, turn: 0.45, shift: [0.0, -0.18], joint: false, carrier: 'body',
        feet: { left: [0.11, 0.015, 0.12], right: [-0.11, 0.045, -0.08] },
        right, left: { ...mirrorHold(right), at: v3(0.085, 0.895, 0.31) },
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
        right: { at: hold(0.14), forward: v3(0.86, 0.48, 0.1), thumb: dir, hand: 'grip', pole: v3(-0.85, -0.5, 0), shaft: 0.0072 },
        left: { at: hold(0.285), forward: v3(-0.82, 0.5, 0.16), thumb: dir, hand: 'grip', pole: v3(0.85, -0.5, 0), shaft: 0.0086 },
        props: { name: 'Chatzotzrah', build: (kit) => chatzotzrah(kit, mouth, dir) },
      };
    }
    case 'carrying_mizrak': {
      const bowl = v3(0, 1.15 - 0.03 * (variant % 2), 0.285);
      return {
        body: { lean: 0.03 }, headPitch: 0.13 + 0.06 * (variant % 2), feet: STANCE, joint: true, carrier: 'arms', ...cradle(bowl, MIZRAK_OUTSIDE, -0.03, 0.2, 0.35),
        props: { name: 'Mizrak', build: (kit) => mizrak(kit, bowl, 'gold') },
      };
    }
    case 'levite_harp': {
      if (variant === CYMBALIST) {
        // At rest the cymbals are apart. The arms turn about the shoulders until they meet.
        const body = { lean: 0.02 };
        const shoulder = new Posture(body).apply(v3(-SHOULDER.x, SHOULDER.y, SHOULDER.z));
        const open = (p: V3): V3 => p.applyAxisAngle(v3(0, 1, 0), -CLASH);
        const inwards = v3(0.995, 0.1, 0);
        const centre = v3(-0.002, 1.225, 0.37).sub(shoulder);
        const hilt = centre.clone().addScaledVector(inwards, -0.05);
        const up = v3(-0.1, 0.995, 0);
        const right: Hold = { at: open(hilt).add(shoulder), forward: open(v3(0.12, 0.22, 0.96)), thumb: open(up), hand: 'grip', pole: v3(-0.8, -0.6, -0.1), shaft: 0.0066 };
        const disc = open(centre.clone()).add(shoulder);
        const axis = open(inwards.clone());
        return {
          body, headPitch: 0.06, feet: STANCE, joint: false, carrier: 'right', right, left: mirrorHold(right),
          props: { name: 'Tzeltzal', build: (kit) => cymbal(kit, disc, axis, right.at, right.thumb) },
          second: { name: 'Tzeltzal of the left hand', carrier: 'left', build: (kit) => cymbal(kit, mirrorV(disc), mirrorV(axis), mirrorV(right.at), mirrorV(right.thumb)) },
        };
      }
      const shape = variant % 4 === 3 ? NEVEL : KINOR;
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.1, 0.16, -0.12)).setPosition(0.045, shape === NEVEL ? 0.8 : 0.88, 0.215);
      const at = (x: number, y: number, z: number): V3 => v3(x, y, z).applyMatrix4(m);
      const armY = shape.height * (shape === NEVEL ? 0.46 : 0.43);
      return {
        body: { lean: 0.02 }, headPitch: 0.14, feet: STANCE, joint: false, carrier: 'body',
        right: { at: at(-shape.half * 0.74, shape.height * 0.5, 0.062), forward: v3(0.93, 0.16, -0.12), thumb: v3(-0.1, 0.95, 0.2), hand: 'pluck', pole: v3(-0.8, -0.6, -0.1) },
        left: { at: at(shape.half * 0.91, armY, 0.002), forward: v3(-0.45, 0.18, 0.86), thumb: v3(0.05, 1, 0), hand: 'grip', pole: v3(0.7, -0.6, -0.4), shaft: 0.0102 },
        props: { name: shape === NEVEL ? 'Nevel' : 'Kinor', build: (kit) => harp(kit, shape, m, shape === KINOR) },
      };
    }
    case 'birchas_kohanim': {
      // In the Mikdash the hands are raised above the head. Tamid 7:2.
      const right: Hold = { at: v3(-0.118, 1.765, 0.185), forward: v3(0.2, 0.95, 0.16), thumb: v3(0.97, -0.2, 0.05), hand: 'blessing', pole: v3(-1, 0.1, 0.35) };
      return { body: { lean: 0.02 }, headPitch: 0.24, feet: STANCE, joint: false, carrier: 'body', right, left: mirrorHold(right) };
    }
    case 'gate_guard': {
      // Active Shmiras HaMikdash watch duty (Middos 1:1–2; Tamid 1:1): right hand grips a raised cedar-and-bronze watch torch-staff while surveying the gate.
      const shaftDir = v3(0.06, 0.99, 0.12).normalize();
      const grip = v3(-0.27, 1.18, 0.25);
      const foot = grip.clone().addScaledVector(shaftDir, -0.78);
      const head = grip.clone().addScaledVector(shaftDir, 0.62);
      const right: Hold = {
        at: grip,
        forward: v3(0.28, -0.08, 0.95),
        thumb: shaftDir,
        hand: 'grip',
        pole: v3(-0.85, -0.45, -0.2),
        shaft: 0.014,
      };
      const left: Hold = {
        at: v3(0.16, 1.04, 0.19),
        forward: v3(-0.88, -0.14, 0.45),
        thumb: v3(-0.1, 0.96, 0.22),
        hand: 'rest',
        pole: mirrorV(ELBOW_OUT),
      };
      return {
        body: { lean: 0.01 },
        headPitch: 0.01,
        feet: { left: [0.12, 0.02, 0.22], right: [-0.12, -0.02, -0.22] },
        joint: false,
        carrier: 'right',
        right,
        left,
        props: {
          name: 'Mishmar Watch Torch',
          build: (kit) => {
            kit.of('wood').tube([foot, head], () => 0.0135, kit.rod, { domeStart: true });
            kit.turned('bronze', [
              [0.015, -0.03], [0.026, 0], [0.044, 0.055], [0.048, 0.09], [0.036, 0.095], [0.028, 0.045], [0.013, 0],
            ], along(head, shaftDir));
            kit.of('ember').tube([
              head.clone().addScaledVector(shaftDir, 0.06),
              head.clone().addScaledVector(shaftDir, 0.135),
            ], (t) => 0.028 * (1 - 0.65 * t), kit.rod, { domeStart: true, domeEnd: true });
          },
        },
      };
    }
    case 'hands_lowered': {
      // One hand over the other wrist, at the waist.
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
  if (h.shaft) {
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
  const wristTarget = hold.shaft
    ? hold.at.clone().addScaledVector(forward, -GRIP_FORWARD).addScaledVector(palm, -PALM - hold.shaft)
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
  /** The hair of `scan` in one of the `HAIR_TONES`, built on first use from the same fibre maps. */
  hairTone(scan: ScanName, tone: number): HairSet;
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
  readonly tefillinLeather: THREE.Material;
  readonly wool: THREE.Material;
  readonly props: Readonly<Record<PropMaterial, THREE.Material>>;
}

/**
 * Cut stones. Light enters a clear stone, runs between the facets below it and comes out again with the
 * colour of the stone, so the colour has depth and moves with the eye. Opaque stones get a figure of their
 * own. `setStone` says what the UVs and the opacity of the vertex colour hold. Where the shader does not
 * run, as in an exported model, the vertex colours alone give the hues.
 */
function cutStones(material: THREE.MeshPhysicalMaterial): THREE.MeshPhysicalMaterial {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vStone;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStone = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec2 vStone;
        float stoneHash(vec2 p) { return fract(sin(dot(p, vec2(41.31, 289.17))) * 43758.5453); }
        float stoneNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f *= f * (3.0 - 2.0 * f);
          return mix(mix(stoneHash(i), stoneHash(i + vec2(1.0, 0.0)), f.x), mix(stoneHash(i + vec2(0.0, 1.0)), stoneHash(i + 1.0), f.x), f.y);
        }
        /** Agate with curved bands, onyx with pale layers, mottled jasper. */
        vec3 stoneFigure(int stone, vec2 p, float radius, float soft) {
          float fine = stoneNoise(p * 9.0);
          if (stone == 7) {
            float band = fract(radius);
            vec3 c = mix(vec3(0.3, 0.1, 0.035), vec3(0.085, 0.024, 0.012), smoothstep(0.0, 0.55, band));
            c = mix(c, vec3(0.42, 0.19, 0.08), stoneHash(vec2(floor(radius), 3.0)) * 0.6);
            c = mix(c, vec3(0.7, 0.58, 0.46), smoothstep(0.6, 0.6 + soft, band) * (1.0 - smoothstep(0.78, 0.78 + soft, band)));
            c = mix(c, vec3(0.5, 0.36, 0.25), smoothstep(0.9, 0.9 + soft, band) * 0.7);
            return c * (0.88 + 0.16 * fine);
          }
          if (stone == 10) {
            float d = p.y + 0.22 * p.x + 0.16 * stoneNoise(p * 1.7 + 4.0) - 0.08;
            float pale = 1.0 - smoothstep(0.06, 0.1, abs(d - 0.16)) + 0.7 * (1.0 - smoothstep(0.02, 0.045, abs(d + 0.28)));
            return mix(vec3(0.011, 0.009, 0.01), vec3(0.62, 0.58, 0.52), clamp(pale, 0.0, 1.0)) * (0.9 + 0.15 * fine);
          }
          vec2 q = p + 0.35 * vec2(stoneNoise(p * 2.3 + 31.0), stoneNoise(p * 2.3 + 47.0));
          float cloud = stoneNoise(q * 2.2 + 5.0) * 0.55 + stoneNoise(q * 5.3 + 9.0) * 0.3 + stoneNoise(q * 12.0) * 0.15;
          vec3 c = mix(vec3(0.014, 0.034, 0.017), vec3(0.06, 0.085, 0.03), smoothstep(0.3, 0.7, cloud));
          c = mix(c, vec3(0.2, 0.026, 0.014), smoothstep(0.52, 0.72, stoneNoise(q * 3.1 + 11.0) * 0.7 + stoneNoise(q * 9.0 + 3.0) * 0.3));
          float vein = abs(stoneNoise(q * 2.7 + 61.0) - 0.5);
          return mix(c, vec3(0.34, 0.2, 0.06), (1.0 - smoothstep(0.012, 0.045, vein)) * 0.75) * (0.75 + 0.5 * fine);
        }
        /** Four walls of a stone, one to each side. \`wall\` is its lean, its rise and its distance from the middle. */
        void stoneWalls(vec4 at, vec4 way, float high, float climb, vec3 wall, bool corners, inout float near, inout vec3 normal) {
          vec4 speed = wall.x * way + wall.y * climb;
          vec4 far = mix(vec4(1e3), (wall.z - wall.x * at - wall.y * high) / max(speed, 1e-4), step(1e-4, speed));
          float first = min(min(far.x, far.y), min(far.z, far.w));
          if (first >= near) return;
          near = first;
          vec2 side = far.x == first ? vec2(1.0, 0.0) : far.y == first ? vec2(-1.0, 0.0) : far.z == first ? vec2(0.0, 1.0) : vec2(0.0, -1.0);
          if (corners) side = vec2(side.x + side.y, side.x - side.y) * 0.7071;
          normal = vec3(side * wall.x, wall.y);
        }
        /** Follow a ray through a stone to where it comes out. Returns the length of its path. */
        float stonePath(inout vec3 p, inout vec3 ray, float steep, float ior) {
          float length_ = 0.0;
          float critical = sqrt(1.0 - 1.0 / (ior * ior));
          vec2 lower = vec2(sin(steep - 0.2), -cos(steep - 0.2));
          vec2 upper = vec2(sin(steep), -cos(steep));
          float corner = atan(tan(steep) / 1.2445);
          for (int bounce = 0; bounce < 5; bounce++) {
            vec4 at = vec4(p.x, -p.x, p.y, -p.y);
            vec4 way = vec4(ray.x, -ray.x, ray.y, -ray.y);
            vec4 atCorner = vec4(p.x + p.y, -p.x - p.y, p.x - p.y, p.y - p.x) * 0.7071;
            vec4 wayCorner = vec4(ray.x + ray.y, -ray.x - ray.y, ray.x - ray.y, ray.y - ray.x) * 0.7071;
            float near = ray.z > 1e-4 ? (0.3 - p.z) / ray.z : 1e3;
            vec3 wall = vec3(0.0, 0.0, 1.0);
            stoneWalls(at, way, p.z, ray.z, vec3(0.581, 0.814, 0.581), false, near, wall);
            stoneWalls(atCorner, wayCorner, p.z, ray.z, vec3(0.498, 0.867, 0.6195), true, near, wall);
            stoneWalls(at, way, p.z, ray.z, vec3(upper, upper.x), false, near, wall);
            stoneWalls(at, way, p.z, ray.z, vec3(lower, lower.x * 0.55 - lower.y * 0.45 * tan(steep)), false, near, wall);
            stoneWalls(atCorner, wayCorner, p.z, ray.z, vec3(sin(corner), -cos(corner), sin(corner) * 1.2445), true, near, wall);
            near = max(near, 0.0);
            length_ += near;
            p += ray * near;
            float facing = dot(ray, wall);
            if (wall.z > 0.0 && facing > critical) {
              ray = refract(ray, -wall, ior);
              return length_;
            }
            ray = reflect(ray, wall);
            p -= wall * 1e-3;
          }
          return length_;
        }`)
      .replace('#include <color_fragment>', /* glsl */ `
        int stone = int(floor(vStone.x));
        bool clearStone = stone != 7 && stone != 10 && stone != 11;
        vec3 onStone = vec3((fract(vStone.x) - 0.5) / 0.48, (vStone.y - 0.5) / 0.48, vColor.a);
        vec3 stoneTint = vColor.rgb;
        // The bands bow around a middle outside the stone. Measure their width
        // across the entire fragment quad before choosing a kind of stone.
        float stoneRadius = length(onStone.xy - vec2(-1.5, 1.9)) * 4.2
          + 0.55 * stoneNoise(onStone.xy * 1.3 + 7.0) + 0.12 * stoneNoise(onStone.xy * 4.0);
        float stoneSoft = fwidth(stoneRadius) + 0.03;
        // A clear stone is lit as if it were white. That measures the light that enters it.
        diffuseColor.rgb = clearStone ? vec3(1.0) : stoneFigure(stone, onStone.xy, stoneRadius, stoneSoft);
        diffuseColor.a = 1.0;`)
      .replace('#include <aomap_fragment>', /* glsl */ `#include <aomap_fragment>
        vec3 seen = -vViewPosition;
        vec3 dx = dFdx(onStone), dy = dFdy(onStone);
        vec3 seenDx = dFdx(seen), seenDy = dFdy(seen);
        if (clearStone) {
          vec3 entering = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
          // Half widths of the stone in one pixel. In a small picture the facets below merge into one hue.
          float blur = smoothstep(0.03, 0.15, max(length(dx), length(dy)));
          vec3 glow = entering * stoneTint * 0.62;
          if (blur < 1.0) {
            vec3 facet = normalize(cross(dx, dy));
            vec3 e1 = normalize(seenDx);
            vec3 e3 = normalize(cross(seenDx, seenDy));
            mat3 ofView = mat3(e1, cross(e3, e1), e3);
            vec3 s1 = normalize(dx);
            mat3 ofStone = mat3(s1, cross(facet, s1), facet);
            float ior = stone == 5 ? 2.2 : 1.72;
            vec3 ray = refract(ofStone * (normalize(seen) * ofView), facet, 1.0 / ior);
            vec3 place = onStone;
            float path = stonePath(place, ray, stone == 5 ? 0.74 : 0.8, ior);
            vec3 leaving = normalize(ofView * (ray * ofStone));
            // The light of the sky and the lamps comes from above, behind the eye.
            float sky = pow(0.5 + 0.5 * dot(leaving, vec3(0.24, 0.8, 0.55)), 7.0);
            vec3 light = entering * (0.09 + 3.6 * sky);
            #ifdef USE_ENVMAP
              light += 0.4 * getIBLRadiance(leaving, leaving, 0.12);
            #endif
            // A little fire, most of all in the Yahalom.
            light *= 1.0 + (stone == 5 ? 0.34 : 0.1) * cos(6.2832 * (leaving.x * 1.7 + leaving.y * 2.3 + vec3(0.0, 0.33, 0.67)));
            glow = mix(light * pow(stoneTint, vec3(clamp(path * 0.42, 0.7, 2.6))), glow, blur);
          }
          reflectedLight.directDiffuse = vec3(0.0);
          reflectedLight.indirectDiffuse = glow;
        }`);
  };
  material.customProgramCacheKey = () => 'kohanim-stones';
  return material;
}

/** Bump from a height in metres, for the thread relief that the shaders below draw. */
const THREAD_BUMP = /* glsl */ `
  vec3 threadBump(vec3 normal, float height, float visibility) {
    vec3 across = dFdx(-vViewPosition);
    vec3 up = dFdy(-vViewPosition);
    vec3 r1 = cross(up, normal);
    vec3 r2 = cross(normal, across);
    float det = dot(across, r1);
    return normalize(abs(det) * normal - sign(det) * visibility * (dFdx(height) * r1 + dFdy(height) * r2));
  }`;

/**
 * Spun wool. Cords show their two plies, and a ribbon the chevrons of the six cords it is woven from. A
 * pomegranate is wound from 24 threads: eight each of Techeiles, Argaman and Tolaas shani (Rambam, Klei
 * HaMikdash 9:4).
 */
function spunYarn(material: THREE.MeshPhysicalMaterial): THREE.MeshPhysicalMaterial {
  const glsl = (c: RGB): string => `vec3(${c.map((k) => k.toFixed(4)).join(', ')})`;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vYarn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvYarn = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vYarn;\nfloat yarnHeight, yarnVisibility;\n${THREAD_BUMP}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        {
          bool band = vYarn.x > ${(YARN_BAND - 0.5).toFixed(1)};
          bool fruit = !band && vYarn.x > ${(YARN_FRUIT - 0.5).toFixed(1)};
          float around = fruit ? vYarn.x * 24.0 + vYarn.y * 9.0 : vYarn.x * 2.0 + vYarn.y;
          float step_ = fwidth(around);
          float lane = vYarn.x * 6.0;
          float bandWidth = fwidth(vYarn.y) + fwidth(lane);
          if (band) {
            around = vYarn.y + abs(mod(lane, 2.0) - 1.0) * 0.9;
            step_ = bandWidth;
          }
          // Threads too thin for the picture blend into one tone.
          float clear = 1.0 - smoothstep(0.3, 0.8, step_);
          float ridge = pow(abs(sin(around * PI)), 0.7);
          if (band) ridge *= 0.55 + 0.45 * pow(abs(sin(lane * PI)), 0.5);
          if (fruit) {
            float dye = mod(floor(around / 4.0), 3.0);
            vec3 wool = dye < 0.5 ? ${glsl(TECHEILES)} : dye < 1.5 ? ${glsl(ARGAMAN)} : ${glsl(TOLAAS)};
            vec3 blend = ${glsl([0, 1, 2].map((k) => (TECHEILES[k]! + ARGAMAN[k]! + TOLAAS[k]!) / 3) as unknown as RGB)};
            diffuseColor.rgb = mix(blend, wool, 1.0 - smoothstep(1.2, 3.6, step_)) * 1.5;
          }
          diffuseColor.rgb *= mix(1.0, 0.42 + 0.78 * ridge, clear);
          // Differentiate the raw relief, never the fwidth-based visibility.
          yarnVisibility = clear;
          yarnHeight = ridge * (fruit ? 0.0005 : band ? 0.0004 : 0.0009);
        }`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        normal = threadBump(normal, yarnHeight, yarnVisibility);`);
  };
  material.customProgramCacheKey = () => 'kohanim-yarn';
  return material;
}

function createWardrobe(materials: MaterialLibrary, maps: PhotorealisticSkinMaps): Wardrobe {
  for (const t of [maps.tashbetzLinen, maps.avnetEmbroidery]) {
    if (t.wrapS !== THREE.RepeatWrapping || t.wrapT !== THREE.RepeatWrapping) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.needsUpdate = true;
    }
  }
  const applyNightLift = <T extends THREE.MeshStandardMaterial>(m: T): T => {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uNightMoon = SHARED_NIGHT_MOON;
      shader.uniforms.uNightWarm = SHARED_NIGHT_WARM;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uNightMoon;\nuniform vec3 uNightWarm;')
        .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
          totalEmissiveRadiance += diffuseColor.rgb * (uNightMoon * 0.85 + uNightWarm * 0.28);`);
    };
    m.customProgramCacheKey = () => 'kohanim-night-lift';
    m.userData.tsl = { uNightMoon: SHARED_NIGHT_MOON, uNightWarm: SHARED_NIGHT_WARM };
    return m;
  };
  // Pre-integrated skin subsurface scattering (wrap-diffuse + warm crimson-amber terminator scatter band + backlit translucency + skin pore micro-normal).
  const applySkinSSS = <T extends THREE.MeshStandardMaterial>(m: T): T => {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uNightMoon = SHARED_NIGHT_MOON;
      shader.uniforms.uNightWarm = SHARED_NIGHT_WARM;
      shader.uniforms.uTbSkinMicro = SHARED_DETAIL_MAPS.skinMicroNormal;
      shader.uniforms.uTbDetailReady = SHARED_DETAIL_MAPS.ready;
      const physChunk = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
        /* glsl */ `reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
        {
          float tbRawNL = dot( geometryNormal, directLight.direction );
          float tbWrap = max( 0.0, ( tbRawNL + 0.38 ) / 1.38 );
          float tbBand = smoothstep( -0.28, 0.05, tbRawNL ) * ( 1.0 - smoothstep( 0.05, 0.38, tbRawNL ) );
          float tbExtra = max( 0.0, tbWrap - dotNL );
          float tbBack = pow( saturate( dot( -geometryViewDir, directLight.direction ) ), 3.0 );
          reflectedLight.directDiffuse += directLight.color * material.diffuseContribution * ( vec3( 0.92, 0.36, 0.20 ) * ( tbBand * 0.26 + tbExtra * 0.32 ) + vec3( 0.95, 0.32, 0.16 ) * ( tbBack * 0.18 ) ) * ( 1.0 - F ) * RECIPROCAL_PI;
        }`,
      );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uNightMoon;\nuniform vec3 uNightWarm;\nuniform sampler2D uTbSkinMicro;\nuniform float uTbDetailReady;')
        .replace('#include <lights_physical_pars_fragment>', physChunk)
        .replace('#include <normal_fragment_maps>', /* glsl */ `${THREE.ShaderChunk.normal_fragment_maps}
          #ifdef USE_NORMALMAP_TANGENTSPACE
            if (uTbDetailReady > 0.5) {
              float tbSkinDist = length(vViewPosition);
              float tbSkinFade = 1.0 - smoothstep(0.4, 4.5, tbSkinDist);
              if (tbSkinFade > 0.01) {
                vec3 tbSM = texture2D(uTbSkinMicro, vNormalMapUv * 6.0).xyz * 2.0 - 1.0;
                tbSM.xy *= 0.26 * tbSkinFade;
                normal = normalize(normal + tbn[0] * tbSM.x + tbn[1] * tbSM.y);
              }
            }
          #endif`)
        .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
          totalEmissiveRadiance += diffuseColor.rgb * (uNightMoon * 0.85 + uNightWarm * 0.28);`);
    };
    m.customProgramCacheKey = () => 'tb-skin-sss-night';
    m.userData.tsl = { uNightMoon: SHARED_NIGHT_MOON, uNightWarm: SHARED_NIGHT_WARM, sssWrap: 0.38, sssStrength: 0.26 };
    return m;
  };
  // Lightweight grazing-angle Charlie/Schlick-velvet cloth sheen + subtle fold crevice darkening + woven micro-normal.
  const applyClothSheen = <T extends THREE.MeshStandardMaterial>(m: T, tint: number | THREE.Color, strength: number, hasNightLift = true): T => {
    const uSheenTint = { value: new THREE.Color(tint) };
    const uSheenStrength = { value: strength };
    m.onBeforeCompile = (shader) => {
      if (hasNightLift) {
        shader.uniforms.uNightMoon = SHARED_NIGHT_MOON;
        shader.uniforms.uNightWarm = SHARED_NIGHT_WARM;
      }
      shader.uniforms.uSheenTint = uSheenTint;
      shader.uniforms.uSheenStrength = uSheenStrength;
      shader.uniforms.uTbClothMicro = SHARED_DETAIL_MAPS.clothMicroNormal;
      shader.uniforms.uTbDetailReady = SHARED_DETAIL_MAPS.ready;
      // The garment stands in the space of its joint at rest, so folds that are a function of that position stay on the cloth when it moves.
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTbFoldP;\nvarying float vTbFoldK;')
        // Folds hang from the shoulders and the waist. A turban is wound round the skull joint (bone 1), so it gets none.
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTbFoldP = position;\n#ifdef USE_SKINNING\nvTbFoldK = abs( skinIndex.x - 1.0 ) < 0.5 ? 0.0 : 1.0;\n#else\nvTbFoldK = 1.0;\n#endif');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${hasNightLift ? 'uniform vec3 uNightMoon;\nuniform vec3 uNightWarm;\n' : ''}uniform vec3 uSheenTint;\nuniform float uSheenStrength;\nuniform sampler2D uTbClothMicro;\nuniform float uTbDetailReady;\n${CLOTH_FOLD_GLSL}`,
        )
        .replace('#include <normal_fragment_maps>', /* glsl */ `${THREE.ShaderChunk.normal_fragment_maps}
          #ifdef USE_NORMALMAP_TANGENTSPACE
            if (uTbDetailReady > 0.5) {
              float tbClothDist = length(vViewPosition);
              float tbClothFade = 1.0 - smoothstep(0.5, 6.5, tbClothDist);
              if (tbClothFade > 0.01) {
                vec3 tbCM = texture2D(uTbClothMicro, vNormalMapUv * 8.5).xyz * 2.0 - 1.0;
                tbCM.xy *= 0.30 * tbClothFade;
                normal = normalize(normal + tbn[0] * tbCM.x + tbn[1] * tbCM.y);
              }
            }
          #endif
          // Draped folds: a bump from derivatives of a procedural height, clamped at grazing cuff/collar rims.
          float tbFoldCrease = 0.0;
          {
            float tbGraze = smoothstep( 0.16, 0.44, abs( dot( normal, normalize( vViewPosition ) ) ) );
            float tbFoldFade = ( 1.0 - smoothstep( 0.6, 7.0, length( vViewPosition ) ) ) * vTbFoldK * tbGraze;
            if ( tbFoldFade > 0.01 ) {
              float tbH = tbFoldHeight( vTbFoldP );
              vec3 tbDpx = dFdx( - vViewPosition );
              vec3 tbDpy = dFdy( - vViewPosition );
              vec3 tbR1 = cross( tbDpy, normal );
              vec3 tbR2 = cross( normal, tbDpx );
              float tbDet = dot( tbDpx, tbR1 ) * faceDirection;
              if ( abs( tbDet ) > 1e-12 ) {
                vec3 tbGrad = sign( tbDet ) * ( dFdx( tbH ) * tbR1 + dFdy( tbH ) * tbR2 ) / abs( tbDet );
                vec3 tbTilt = tbGrad * ( 0.0030 * tbFoldFade );
                float tbTiltLen = length( tbTilt );
                if ( tbTiltLen > 0.22 ) tbTilt *= 0.22 / tbTiltLen;
                normal = normalize( normal - tbTilt );
              }
              tbFoldCrease = ( 1.0 - smoothstep( -0.95, -0.2, tbH ) ) * tbFoldFade;
            }
          }`)
        .replace('#include <aomap_fragment>', /* glsl */ `#include <aomap_fragment>
          {
            float tbNdotV = saturate( dot( normal, normalize( vViewPosition ) ) );
            float tbRim = pow( 1.0 - tbNdotV, 3.0 );
            float tbFold = mix( 0.88, 1.0, smoothstep( 0.08, 0.52, dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) ) ) );
            reflectedLight.directDiffuse *= tbFold * ( 1.0 - 0.07 * tbFoldCrease );
            reflectedLight.indirectDiffuse *= 1.0 - 0.1 * tbFoldCrease;
            reflectedLight.indirectSpecular += uSheenTint * ( tbRim * uSheenStrength * 0.42 ) * mix( vec3( 0.45 ), max( diffuseColor.rgb, vec3( 0.22 ) ), 0.45 );
          }`)
        .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
          ${hasNightLift ? 'totalEmissiveRadiance += diffuseColor.rgb * (uNightMoon * 0.85 + uNightWarm * 0.28);' : ''}`);
    };
    m.customProgramCacheKey = () => (hasNightLift ? 'tb-cloth-sheen-night' : 'tb-cloth-sheen');
    m.userData.tsl = {
      ...(hasNightLift ? { uNightMoon: SHARED_NIGHT_MOON, uNightWarm: SHARED_NIGHT_WARM } : {}),
      uSheenTint,
      uSheenStrength,
    };
    return m;
  };
  // Procedural facial micro-roughness map: satin cheeks (0.56), subtle specular polish on forehead/nose ridge/lower lip (0.44), matte temples/neck (0.63).
  const createSkinRoughnessMap = (scan: FaceScan): THREE.Texture => {
    const size = 128;
    const data = new Uint8Array(size * size * 4);
    const vEye = scan.v(0);
    const vBrow = scan.v(0.017);
    const vForehead = Math.min(0.95, vBrow + 0.065);
    const vNose = scan.v(-0.025);
    const vLip = scan.v(-0.069);
    const baseRough = 0.64;
    for (let y = 0; y < size; y++) {
      const v = 1 - (y + 0.5) / size;
      for (let x = 0; x < size; x++) {
        const u = (x + 0.5) / size;
        const dx = Math.abs(u - 0.5);
        // Forehead band
        const fh = Math.exp(-(((v - vForehead) / 0.065) ** 2)) * Math.exp(-((dx / 0.20) ** 2));
        // Nose bridge
        const nose = Math.exp(-(((v - vNose) / 0.09) ** 2)) * Math.exp(-((dx / 0.036) ** 2));
        // Lower lip sheen
        const lip = Math.exp(-(((v - vLip) / 0.016) ** 2)) * Math.exp(-((dx / 0.055) ** 2));
        // Inner cheek subtle satin
        const cheek = Math.exp(-(((v - (vEye - 0.045)) / 0.05) ** 2)) * Math.exp(-(((dx - 0.14) / 0.065) ** 2));
        const polish = Math.min(1, fh * 0.65 + nose * 0.92 + lip * 0.95 + cheek * 0.35);
        const rough = lerp(0.60, 0.43, polish);
        const g = Math.max(100, Math.min(255, Math.round((rough / baseRough) * 255)));
        const o = (y * size + x) * 4;
        data[o] = data[o + 1] = data[o + 2] = g;
        data[o + 3] = 255;
      }
    }
    const tex = typeof document !== 'undefined'
      ? (() => {
        const c = document.createElement('canvas');
        c.width = c.height = size;
        c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(data), size, size), 0, 0);
        return new THREE.CanvasTexture(c);
      })()
      : new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  };
  const physical = (p: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial =>
    new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0, ...p });
  const standard = (p: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, ...p });

  const faces: Readonly<Record<ScanName, THREE.Texture>> = {
    gadol: maps.kohenGadolFace,
    kohen: maps.kohenFace,
    young: maps.kohenYoungFace,
    elderSage: maps.elderSageFace,
    sephardi: maps.sephardiManFace,
    ashkenazi: maps.ashkenaziManFace,
    teimaniEthiopian: maps.ethiopianTeimaniFace,
  };
  // Multipliers over the photographed skin, not skin colours. The first of each scan is the scan as it was lit.
  // After them: warm fair olive, sun-warmed Mediterranean tan, golden ochre and rich bronze, as Levantine men are.
  // `warm` is how rosy the sheen is on the ears and the cheeks, which catch the light at a grazing angle.
  const skinTones: Readonly<Record<ScanName, readonly { readonly color: number; readonly warm: number }[]>> = {
    gadol: [{ color: 0xfff4ea, warm: 0.3 }],
    kohen: [
      { color: 0xfff3e8, warm: 0.3 }, { color: 0xf0d9c6, warm: 0.5 }, { color: 0xfffaf4, warm: 0.2 },
      { color: 0xf4dcb4, warm: 0.4 }, { color: 0xe3c4a2, warm: 0.6 }, { color: 0xf8e6d2, warm: 0.35 },
    ],
    young: [
      { color: 0xffeee0, warm: 0.3 }, { color: 0xe9cdb6, warm: 0.5 }, { color: 0xfff8f0, warm: 0.2 },
      { color: 0xf7dfb8, warm: 0.4 }, { color: 0xdfbd9a, warm: 0.6 }, { color: 0xfbe9d8, warm: 0.35 },
    ],
    elderSage: [
      { color: 0xfff3e8, warm: 0.28 }, { color: 0xf2dcc8, warm: 0.4 }, { color: 0xfae7d4, warm: 0.22 },
      { color: 0xe8cab0, warm: 0.48 },
    ],
    sephardi: [
      { color: 0xfff2e4, warm: 0.32 }, { color: 0xebd0b4, warm: 0.52 }, { color: 0xf8e2ca, warm: 0.28 },
      { color: 0xdcb896, warm: 0.58 }, { color: 0xf2d8bc, warm: 0.4 },
    ],
    ashkenazi: [
      { color: 0xfff8f2, warm: 0.26 }, { color: 0xfaece2, warm: 0.32 }, { color: 0xfff4ea, warm: 0.24 },
      { color: 0xf4dfd0, warm: 0.38 },
    ],
    teimaniEthiopian: [
      { color: 0xfff2e6, warm: 0.36 }, { color: 0xf0d8c4, warm: 0.42 }, { color: 0xdcbca4, warm: 0.46 },
      { color: 0xe8ccb8, warm: 0.38 },
    ],
  };
  // The scans were lit by warm lamps. Under the warm film light their skin would turn brick red.
  const neutral = new THREE.Color().setRGB(0.95, 1.1, 1.32);
  const skin = {} as Record<ScanName, THREE.Material[]>;
  const eye = {} as Record<ScanName, THREE.Material>;
  for (const name of Object.keys(faces) as ScanName[]) {
    const map = faces[name];
    const normalMap = maps.faceAnatomicalNormal ?? maps.normalFromAlbedo(map, 1.4);
    const roughnessMap = createSkinRoughnessMap(SCANS[name]);
    skin[name] = skinTones[name].map(({ color, warm }, i) => applySkinSSS(physical({
      name: `skin-${name}-${i}`, map, normalMap, roughnessMap, normalScale: new THREE.Vector2(0.75, 0.75), color: new THREE.Color(color).multiply(neutral),
      roughness: 0.64, sheen: 0.14, sheenRoughness: 0.65, sheenColor: new THREE.Color(0xffe4cc).lerp(new THREE.Color(0xff9a78), warm * 0.55),
    })));
    const gloss = physical({
      name: `eye-${name}`, map, roughness: 0.09, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, ior: 1.376, specularIntensity: 0.65,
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

  // Defer procedural hair CanvasTextures & tzitz until first hydration past FAR.
  let hairCache: Readonly<Record<ScanName, HairSet>> | undefined;
  /** One more hair colour from the fibre maps that are already built. Set when the hair is. */
  let makeHair: ((tone: HairTone, scan: ScanName) => HairSet) | undefined;
  const hairTones = new Map<string, HairSet>();
  let tzitzCache: THREE.Material | undefined;
  const buildHairSets = (): Readonly<Record<ScanName, HairSet>> => {
    const fibres = layFibres(14);
    const dense = createFibreAlpha(fibres, 3);
    const thin = createFibreAlpha(fibres.filter((f) => f.stray), 4);
    const strandNormal = createFibreNormal(fibres);
    const hairSet = (name: string, ground: string, palette: readonly (readonly [string, number])[], sheen: THREE.ColorRepresentation, color: THREE.ColorRepresentation = 0xffffff, shared?: THREE.Texture): HairSet => {
      const map = shared ?? createFibreColor(fibres, ground, palette);
      const hair = (part: string, p: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial => {
        const m = physical({
          name: `hair-${name}-${part}`, map, normalMap: strandNormal, normalScale: new THREE.Vector2(0.68, 0.68), side: THREE.DoubleSide,
          roughness: 0.86, specularIntensity: 0.14, sheen: 0.08, sheenRoughness: 0.65, sheenColor: new THREE.Color(sheen), color, ...p,
        });
        m.onBeforeCompile = (shader) => {
          shader.uniforms.uNightMoon = SHARED_NIGHT_MOON;
          shader.uniforms.uNightWarm = SHARED_NIGHT_WARM;
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec3 uNightMoon;\nuniform vec3 uNightWarm;')
            .replace('#include <aomap_fragment>', /* glsl */ `#include <aomap_fragment>
              {
                vec3 tbV = normalize(vViewPosition);
                vec3 tbT = normalize(vec3(0.0, 1.0, 0.0) - normal * normal.y + vec3(1e-5));
                vec3 tbH1 = normalize(tbV + normalize(vec3(0.35, 0.85, 0.40)));
                float tbTdH = dot(tbT, tbH1);
                float tbSpec1 = pow(sqrt(max(0.0, 1.0 - tbTdH * tbTdH)), 26.0) * 0.14;
                vec3 tbH2 = normalize(tbV + normalize(vec3(0.35, 0.55, 0.55)));
                float tbTdH2 = dot(tbT, tbH2);
                float tbSpec2 = pow(sqrt(max(0.0, 1.0 - tbTdH2 * tbTdH2)), 10.0) * 0.08;
                reflectedLight.directSpecular += max(diffuseColor.rgb, vec3(0.16)) * tbSpec2 + vec3(0.95, 0.86, 0.74) * tbSpec1;
              }`)
            .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
              totalEmissiveRadiance += diffuseColor.rgb * (uNightMoon * 0.85 + uNightWarm * 0.28);`);
        };
        m.customProgramCacheKey = () => 'kohanim-hair-aniso';
        m.userData.tsl = { uNightMoon: SHARED_NIGHT_MOON, uNightWarm: SHARED_NIGHT_WARM };
        return m;
      };
      // One pass: the cards are already in order from the inside outwards.
      const soft = { transparent: true, depthWrite: false, forceSinglePass: true } as const;
      return {
        core: hair('core', { alphaMap: dense, alphaTest: 0.25, alphaToCoverage: true }),
        wisps: hair('wisps', { alphaMap: dense, ...soft }),
        flyaways: hair('flyaways', { alphaMap: thin, ...soft }),
      };
    };
    // Each head scan paints its own 512 px colour map, so a map is made when the first man with that hair comes near and
    // not before: the strands, both alpha maps and the normal map above are shared by all seven. The pixels are the same.
    const recipes: Readonly<Record<ScanName, () => HairSet>> = {
      gadol: () => hairSet('gadol', '#1d1815', [
        ['#26201c', 20], ['#3a312b', 25], ['#4f453c', 20], ['#8b857b', 14], ['#9c968b', 12], ['#aca8a0', 9],
      ], 0xb8a894, 0xf8eee4),
      kohen: () => hairSet('kohen', '#150f0c', [['#221914', 34], ['#30231b', 34], ['#3d2c22', 24], ['#543d2d', 8]], 0x8a6a50),
      young: () => hairSet('young', '#130e0b', [['#1f1712', 38], ['#2b1f18', 34], ['#3a2a20', 22], ['#4c3728', 6]], 0x846650),
      elderSage: () => hairSet('elderSage', '#28221e', [
        ['#3c342e', 18], ['#655c54', 22], ['#8f8980', 24], ['#aaa59c', 20], ['#c2bdb4', 16],
      ], 0xc2b29e, 0xfbf4ec),
      sephardi: () => hairSet('sephardi', '#110c09', [['#18110d', 42], ['#241a13', 36], ['#33241b', 22]], 0x7a5c46),
      ashkenazi: () => hairSet('ashkenazi', '#2d1e14', [
        ['#3d281a', 26], ['#573b24', 34], ['#704c2e', 24], ['#8a5f38', 16],
      ], 0xa07a56),
      teimaniEthiopian: () => hairSet('teimaniEthiopian', '#0c0908', [
        ['#120e0c', 52], ['#1c1613', 34], ['#261e1a', 14],
      ], 0x5c4638),
    };
    const painted: Partial<Record<ScanName, HairSet>> = {};
    const sets = {} as Record<ScanName, HairSet>;
    for (const scan of Object.keys(recipes) as ScanName[]) {
      Object.defineProperty(sets, scan, { enumerable: true, get: (): HairSet => (painted[scan] ??= recipes[scan]()) });
    }
    // Another colour of the same strands: the fibre map, normal map and alpha maps are shared, and only a tint differs.
    makeHair = ({ name, palette, tint }, scan) => {
      const base = sets[palette ?? scan].core as THREE.MeshPhysicalMaterial;
      return hairSet(`${name}-${scan}`, '', [], base.sheenColor, new THREE.Color().setRGB(tint[0], tint[1], tint[2]), base.map!);
    };
    return sets;
  };

  const linenNormal = maps.tashbetzNormal ?? maps.normalFromAlbedo(maps.tashbetzLinen, 1.4);
  const linen = (name: string, color: number, noPointLights = false): THREE.Material => {
    const m = applyClothSheen(physical({
      name, color, map: maps.tashbetzLinen, normalMap: linenNormal, side: THREE.DoubleSide,
      roughness: 0.84, sheen: 0.34, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xfaf0dc),
    }), 0xfaf0dc, 0.22);
    if (noPointLights) m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
    return m;
  };
  const noPointLights = <T extends THREE.MeshStandardMaterial>(m: T): T => {
    m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
    return m;
  };
  // Linen of Pelusium and India, washed to a pure white (Yoma 3:7). The photograph is cream, so a slightly cool tint clears it.
  const lavan = (): THREE.Material => {
    const m = linen('bigdei-lavan', 0xffffff) as THREE.MeshPhysicalMaterial;
    m.color.setRGB(1.08, 1.09, 1.12);
    m.sheen = 0.45;
    m.roughness = 0.78;
    return m;
  };
  // The library's weave gives the wool its thread relief. The colour is pure Techeiles.
  const weave = materials.meilTecheiles;
  // The library weave, toned so that gold does not outweigh the blue, purple and scarlet at a distance.
  const ephod = applyNightLift(materials.ephodFabric.clone());
  ephod.name = 'ephod';
  ephod.vertexColors = true;
  ephod.color.setRGB(0.66, 0.62, 0.86);
  // Subtle golden-thread metallic lift while preserving the 4-yarn woven base (Shemos 28:6–8).
  ephod.metalness = 0.30;
  ephod.roughness = 0.62;
  // The library's gold, shaded by the vertex colours in the recesses of a setting.
  const gold = materials.pureGold.clone();
  gold.name = 'figure-gold';
  gold.vertexColors = true;
  // Dedicated Machtah gold material so MachtahGoldHueOption tints only the coal pan (Yoma 44b: Zahav Yarok vs Zahav Parvayim).
  const machtahGold = materials.pureGold.clone();
  machtahGold.name = 'machtah-gold';
  machtahGold.vertexColors = true;
  machtahGold.side = THREE.FrontSide;
  machtahGold.color.setHex(0xd8cf78);
  machtahGold.metalness = 0.90;
  machtahGold.roughness = 0.26;
  machtahGold.userData.machtahGold = true;
  if (typeof materials.linkClone === 'function') {
    materials.linkClone('pureGold', machtahGold, { preserveColor: true, preserveRoughness: true, preserveMetalness: true });
  }
  return {
    skin,
    tone: {
      gadol: measureSkin(faces.gadol),
      kohen: measureSkin(faces.kohen),
      young: measureSkin(faces.young),
      elderSage: measureSkin(faces.elderSage),
      sephardi: measureSkin(faces.sephardi),
      ashkenazi: measureSkin(faces.ashkenazi),
      teimaniEthiopian: measureSkin(faces.teimaniEthiopian),
    },
    eye,
    // Tones measured on the photographed beards (built lazily on first close hydration).
    get hair(): Readonly<Record<ScanName, HairSet>> {
      return (hairCache ??= buildHairSets());
    },
    hairTone(scan: ScanName, tone: number): HairSet {
      const base = (hairCache ??= buildHairSets())[scan];
      const style = HAIR_TONES[tone];
      if (!style || !makeHair || (!style.palette && style.name === 'natural')) return base;
      const key = `${scan}|${tone}`;
      let set = hairTones.get(key);
      if (!set) hairTones.set(key, (set = makeHair(style, scan)));
      return set;
    },
    linen: linen('kesones', 0xfffcf4),
    lavan: lavan(),
    leviLinen: linen('levi-robe', 0xf7ead0, true),
    avnet: applyClothSheen(physical({
      name: 'avnet', color: 0xffffff, map: maps.avnetEmbroidery, normalMap: maps.normalFromAlbedo(maps.avnetEmbroidery, 1.4), side: THREE.DoubleSide,
      roughness: 0.78, sheen: 0.28, sheenRoughness: 0.65, sheenColor: new THREE.Color(0xe8d0c4),
    }), 0xe08a6c, 0.28),
    leviSash: applyNightLift(noPointLights(physical({
      name: 'levi-sash', color: 0x2f5f95, map: maps.tashbetzLinen, normalMap: linenNormal, side: THREE.DoubleSide,
      roughness: 0.82, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x9cc0e8),
    }))),
    techeiles: applyClothSheen(physical({
      name: 'meil', color: 0x1a4b8c, normalMap: weave.normalMap, side: THREE.DoubleSide,
      roughness: 0.8, sheen: 0.75, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x3d74c4),
    }), 0x447ec8, 0.30),
    ephod,
    choshen: applyNightLift(standard({
      name: 'choshen',
      map: maps.choshenBreastplate,
      normalMap: maps.choshenNormal ?? maps.normalFromAlbedo(maps.choshenBreastplate, 1.6),
      ...(maps.choshenOrmh ? { aoMap: maps.choshenOrmh, roughnessMap: maps.choshenOrmh, aoMapIntensity: 0.85 } : {}),
      roughness: 0.36,
      metalness: 0.42,
    })),
    gem: cutStones(physical({ name: 'choshen-stones', roughness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.03, ior: 1.72 })),
    get tzitz(): THREE.Material {
      return (tzitzCache ??= createTzitzMaterial());
    },
    tefillinLeather: applyNightLift(noPointLights(standard({
      name: 'tefillin-leather', color: 0x161412, roughness: 0.42, metalness: 0.08,
    }))),
    wool: spunYarn(physical({ name: 'dyed-wool', roughness: 0.86, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xc8b4c8), side: THREE.DoubleSide })),
    props: {
      gold,
      machtahGold,
      silver: materials.silverVessel,
      wood: materials.lebanonCedar,
      bronze: materials.corinthianBronze,
      matte: noPointLights(standard({ name: 'grains', roughness: 0.9 })),
      ember: noPointLights(standard({ name: 'live-coals', roughness: 0.9, emissive: 0xff4a12, emissiveIntensity: 1.5 })),
    },
  };
}

// ---------------------------------------------------------------------------
// Rig
// ---------------------------------------------------------------------------

interface Look {
  readonly scan: ScanName;
  readonly skin: THREE.Material;
  /** Index into `HAIR_TONES`. 0 or none is the hair of the photograph. */
  readonly hair?: number;
  readonly beard: string;
  /** Breadth, height and depth of the head, so no two men share one face. */
  readonly build: readonly [number, number, number];
}

/** What the workshop needs to know of a man to build him. */
type Role = { readonly garment: Garb; readonly activity: Pose };

/** Names of the two groups with the bells and pomegranates on every Me'il. */
export const MEIL_HEMS = { rambam_72: 'meil_hem_rambam_72', rashi_36: 'meil_hem_rashi_36' } as const;

/** Names of the two Me'il cut groups on every Kohen Gadol (Klei HaMikdash 9:3–4). */
export const MEIL_CUTS = { rambam_split: 'meil_cut_rambam_split', raavad_unsplit: 'meil_cut_raavad_unsplit' } as const;

export type MeilCutOption = keyof typeof MEIL_CUTS;
export type AvnetOption = 'rambam_shaatnez' | 'rashi_linen';
export type ArgamanOption = 'rambam_crimson' | 'raavad_purple';
export type TecheilesOption = 'murex_sky' | 'radzyn_indigo';
export type MeilBellsPlacementOption = 'between_pomegranates' | 'inside_pomegranates';
export type TzitzLinesOption = 'one_line' | 'two_lines';
export type TzitzCordsOption = 'three_cords' | 'two_cords';
export type ChoshenUrimModeOption = 'rambam_yah_bulging' | 'rashi_yeshurun_glow';
export type ChoshenPouchOption = 'closed_breastplate' | 'urim_parchment_peek';
export type KinnorStringsOption = 'seven_strings_temple' | 'eight_strings_mashiach' | 'ten_strings_asor';
export type EphodSilhouetteOption = 'rashi_apron' | 'rambam_back_vest';
export type MachtahGoldHueOption = 'zahav_yarok_daily' | 'zahav_parvayim_yk';
export type BirchasKohanimHeightOption = 'rambam_below_tzitz' | 'r_yehudah_above_tzitz';
export type TerumasHaDeshenGarmentsOption = 'four_bigdei_kehunah' | 'two_worn_linen';
export type BigdeiLavanGradeOption = 'r_meir_pelusin_12' | 'chachamim_18_maneh';
export type ChalilPlayersOption = 'r_yose_yisraelim' | 'r_meir_avdei_kohanim' | 'r_chanina_leviim';
export type IkkarShirahOption = 'bapeh_vocal_primary' | 'bichli_instrumental_primary';

export interface GarmentShittahOptions {
  kohenHedyotAvnet?: AvnetOption;
  meilCut?: MeilCutOption;
  argamanHue?: ArgamanOption;
  techeilesHue?: TecheilesOption;
  meilBellsPlacement?: MeilBellsPlacementOption;
  tzitzLines?: TzitzLinesOption;
  tzitzCords?: TzitzCordsOption;
  choshenUrimMode?: ChoshenUrimModeOption;
  choshenPouchCutaway?: ChoshenPouchOption;
  kinnorStringsEra?: KinnorStringsOption;
  ephodSilhouette?: EphodSilhouetteOption;
  machtahGoldHue?: MachtahGoldHueOption;
  birchasKohanimHeight?: BirchasKohanimHeightOption;
  terumasHaDeshenGarments?: TerumasHaDeshenGarmentsOption;
  bigdeiLavanGrade?: BigdeiLavanGradeOption;
  chalilPlayersIdentity?: ChalilPlayersOption;
  ikkarShirahFocus?: IkkarShirahOption;
}

export type KohanimDressOptions = GarmentShittahOptions;

export interface KohenGadolShittahOptions extends GarmentShittahOptions {
  avnet?: AvnetOption;
  argaman?: ArgamanOption;
}

function applyGarmentMaterialShittah(
  mats: {
    techeiles?: THREE.Material;
    lavan?: THREE.Material;
    ephod?: THREE.Material;
    wool?: THREE.Material;
    choshen?: THREE.Material;
    gem?: THREE.Material;
    tzitz?: THREE.Material;
    machtahGold?: THREE.Material;
  },
  opts: KohenGadolShittahOptions,
): void {
  const argaman = opts.argamanHue ?? opts.argaman;
  const techeiles = opts.techeilesHue;
  if (techeiles && mats.techeiles instanceof THREE.MeshPhysicalMaterial) {
    if (techeiles === 'radzyn_indigo') {
      mats.techeiles.color.setHex(0x142654);
      mats.techeiles.sheenColor.setHex(0x28427a);
    } else {
      mats.techeiles.color.setHex(0x234ca4);
      mats.techeiles.sheenColor.setHex(0x4a82dc);
    }
  }
  if ((argaman || techeiles) && mats.ephod instanceof THREE.MeshStandardMaterial) {
    const r = argaman === 'rambam_crimson' ? 0.76 : 0.66;
    const g = argaman === 'rambam_crimson' ? 0.56 : 0.62;
    const b = argaman === 'rambam_crimson' ? 0.62 : 0.86;
    if (techeiles === 'radzyn_indigo') {
      mats.ephod.color.setRGB(r * 0.88, g * 0.86, b * 0.94);
    } else {
      mats.ephod.color.setRGB(r, g, b);
    }
  }
  if ((argaman || techeiles) && mats.wool instanceof THREE.MeshPhysicalMaterial) {
    if (argaman === 'rambam_crimson') {
      mats.wool.sheenColor.setHex(techeiles === 'radzyn_indigo' ? 0xa07890 : 0xd49aa4);
    } else {
      mats.wool.sheenColor.setHex(techeiles === 'radzyn_indigo' ? 0x8e86b0 : 0xc8b4c8);
    }
    if (techeiles === 'radzyn_indigo') {
      mats.wool.color.setRGB(0.76, 0.78, 0.90);
    } else if (techeiles === 'murex_sky') {
      mats.wool.color.setRGB(1.0, 1.0, 1.0);
    }
  }
  if (opts.tzitzLines && mats.tzitz) {
    const setLines = mats.tzitz.userData.setTzitzLines as ((lines: TzitzLinesOption) => void) | undefined;
    setLines?.(opts.tzitzLines);
  }
  if (opts.choshenUrimMode) {
    const glow = opts.choshenUrimMode === 'rashi_yeshurun_glow';
    if (mats.choshen instanceof THREE.MeshStandardMaterial) {
      mats.choshen.normalScale.setScalar(glow ? 0.85 : 1.9);
      mats.choshen.emissive.setHex(glow ? 0xffe29a : 0x000000);
      mats.choshen.emissiveIntensity = glow ? 0.28 : 0;
    }
    if (mats.gem instanceof THREE.MeshStandardMaterial) {
      mats.gem.emissive.setHex(glow ? 0xffd27a : 0x000000);
      mats.gem.emissiveIntensity = glow ? 0.22 : 0;
    }
  }
  if (opts.machtahGoldHue && mats.machtahGold instanceof THREE.MeshStandardMaterial) {
    if (opts.machtahGoldHue === 'zahav_parvayim_yk') {
      mats.machtahGold.color.setHex(0xd87c3c);
      mats.machtahGold.metalness = 0.92;
      mats.machtahGold.roughness = 0.22;
    } else {
      mats.machtahGold.color.setHex(0xd8cf78);
      mats.machtahGold.metalness = 0.90;
      mats.machtahGold.roughness = 0.26;
    }
  }
  if (opts.bigdeiLavanGrade && mats.lavan instanceof THREE.MeshStandardMaterial) {
    if (opts.bigdeiLavanGrade === 'r_meir_pelusin_12') {
      mats.lavan.color.setHex(0xf2efe6);
      mats.lavan.roughness = 0.78;
      if (mats.lavan instanceof THREE.MeshPhysicalMaterial) mats.lavan.sheen = 0.42;
    } else {
      mats.lavan.color.setHex(0xfcfbf7);
      mats.lavan.roughness = 0.58;
      if (mats.lavan instanceof THREE.MeshPhysicalMaterial) mats.lavan.sheen = 0.62;
    }
    mats.lavan.needsUpdate = true;
  }
}

/**
 * Toggle Kohen Gadol Bigdei Zahav Shittah options in place without rebuilding geometry:
 * - `meilCut`: Rambam side-split (`shnei kenafayim`) vs. Ra'avad continuous unsplit `Me'il`
 * - `meilBellsPlacement`: Rashi/Rambam alternating bells between pomegranates vs. Ramban bells nested inside hollow pomegranates
 * - `avnet` / `kohenHedyotAvnet`: Rambam shaatnez embroidered `Avnet` vs. Rashi pure white linen `Avnet`
 * - `argaman` / `argamanHue`: Rambam crimson-red tint vs. Ra'avad royal purple-violet tint
 * - `techeilesHue`: Murex royal sky-blue (`#234CA4`) vs. Radzyn deep sea-indigo (`#142654`)
 * - `tzitzLines`: 1-line `קדש לה׳` vs. 2-line `לה׳` above `קדש`
 * - `choshenUrimMode`: Rambam bulging relief (`Shivtei Yah`) vs. Rashi inner stone glow (`Shivtei Yeshurun`)
 */
export function applyKohenGadolShittah(root: THREE.Object3D, opts: KohenGadolShittahOptions): void {
  const mats = root.userData.kohenGadolMats as {
    techeiles?: THREE.Material;
    avnet?: THREE.Material;
    lavan?: THREE.Material;
    ephod?: THREE.Material;
    wool?: THREE.Material;
    choshen?: THREE.Material;
    gem?: THREE.Material;
    tzitz?: THREE.Material;
    machtahGold?: THREE.Material;
  } | undefined;
  const avnetMode = opts.avnet ?? opts.kohenHedyotAvnet;
  root.traverse((obj) => {
    if (opts.meilCut) {
      if (obj.name === MEIL_CUTS.rambam_split) obj.visible = opts.meilCut === 'rambam_split';
      else if (obj.name === MEIL_CUTS.raavad_unsplit) obj.visible = opts.meilCut === 'raavad_unsplit';
    }
    if (opts.meilBellsPlacement) {
      if (obj.name === 'Paamonim') obj.visible = opts.meilBellsPlacement === 'between_pomegranates';
      else if (obj.name === 'Paamonim inside') obj.visible = opts.meilBellsPlacement === 'inside_pomegranates';
    }
    if (opts.tzitzCords && obj.name === 'Tzitz crown cord') {
      obj.visible = opts.tzitzCords !== 'two_cords';
    }
    if (opts.ephodSilhouette && obj.name === 'Ephod back vest') {
      obj.visible = opts.ephodSilhouette === 'rambam_back_vest';
    }
    if (opts.choshenPouchCutaway && obj.name === 'Choshen Urim parchment') {
      obj.visible = opts.choshenPouchCutaway === 'urim_parchment_peek';
    }
    if (opts.kinnorStringsEra) {
      if (obj.name === 'Kinor strings 7') obj.visible = opts.kinnorStringsEra === 'seven_strings_temple';
      else if (obj.name === 'Kinor strings 8') obj.visible = opts.kinnorStringsEra === 'eight_strings_mashiach';
      else if (obj.name === 'Kinor strings 10') obj.visible = opts.kinnorStringsEra === 'ten_strings_asor';
    }
    if (avnetMode && mats?.avnet && mats?.lavan && obj instanceof THREE.Mesh && obj.name.startsWith('Avnet')) {
      obj.material = avnetMode === 'rashi_linen' ? mats.lavan : mats.avnet;
    }
  });
  const birchasHeight = opts.birchasKohanimHeight ?? (root.userData.birchasKohanimHeight as BirchasKohanimHeightOption | undefined) ?? 'rambam_below_tzitz';
  root.userData.birchasKohanimHeight = birchasHeight;
  if (opts.terumasHaDeshenGarments) root.userData.terumasHaDeshenGarments = opts.terumasHaDeshenGarments;
  if (opts.bigdeiLavanGrade) root.userData.bigdeiLavanGrade = opts.bigdeiLavanGrade;
  const motion = figureMotions.get(root);
  if (motion) {
    motion.birchasKohanimHeight = birchasHeight;
    if (motion.activity === 'birchas_kohanim' || motion.activity === 'prayer') {
      animate(motion, motion.lastT);
    }
  }
  if (mats) applyGarmentMaterialShittah(mats, opts);
}

/** The moving joints of one man. All his detail levels hang on the same joints. */
interface Skeleton {
  readonly root: THREE.Object3D;
  /** The man above his ankles. His feet do not move with him. */
  readonly stance: THREE.Object3D;
  /** His trunk above the hips, with the head and the arms. */
  readonly waist: THREE.Object3D;
  readonly head: THREE.Object3D;
  /** The two eyeballs, on a joint of their own in the space of the skull. Its vertical scale is the blink. */
  readonly eyes: THREE.Object3D;
  readonly arms: THREE.Object3D;
  /** Where `arms` is at rest. */
  readonly chest: V3;
  readonly armR: THREE.Object3D;
  readonly armL: THREE.Object3D;
  readonly handR: THREE.Object3D;
  readonly handL: THREE.Object3D;
  readonly footR: THREE.Object3D;
  readonly footL: THREE.Object3D;
  /** Where the feet stand at rest. */
  readonly stand: PoseSpec['feet'];
  readonly skin: THREE.Skeleton;
  readonly rest: readonly THREE.Matrix4[];
  /** Cloth movement, shared by every garment of every level. */
  readonly cloth: number[];
}

/** Joints that carry geometry. The numbers are the bone indices of the vertices. */
const JOINTS = ['body', 'skull', 'arms', 'armR', 'armL', 'handR', 'handL', 'footR', 'footL', 'trunk', 'eyes'] as const;
type Joint = (typeof JOINTS)[number];

type Surface = keyof Omit<Wardrobe, 'tone' | 'hair' | 'hairTone' | 'props'> | keyof HairSet | PropMaterial;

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
 * Join parts into one geometry that one draw call can show. Each vertex follows the joint of its part
 * rigidly, so the parts move exactly as they did apart. Only cloth that bends is shared out between two
 * joints: a sleeve goes with the arm and the trunk, and a robe with the trunk and the legs. At rest all of them
 * share one space. Parts without cloth movement get empty targets.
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
    const second = JOINTS.indexOf(piece.joint === 'trunk' ? 'body' : 'trunk');
    const follow = geometry.attributes.follow;
    for (let i = 0; i < n; i++) {
      const own = follow ? Math.round(follow.getX(i) * 255) : 255;
      bone[(v + i) * 4] = joint;
      weight[(v + i) * 4] = own;
      bone[(v + i) * 4 + 1] = second;
      weight[(v + i) * 4 + 1] = 255 - own;
    }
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
class FigureMesh extends SkinnedMesh {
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
  // GPU blocks have no CanvasImageSource. For the distant single-mesh LOD use the
  // mean sRGB colours of the two baked garment photographs without downloading them twice.
  if ((map as THREE.CompressedTexture).isCompressedTexture) {
    const mean = new THREE.Color(map.name === 'choshen-breastplate' ? 0x7d624c : 0xe1e0d7);
    return (_u, _v, out) => out.copy(mean);
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  const raw = map.image as { data?: Uint8Array; width: number; height: number };
  if (raw.data) {
    const source = document.createElement('canvas');
    source.width = raw.width;
    source.height = raw.height;
    source.getContext('2d', { willReadFrequently: true })!.putImageData(new ImageData(new Uint8ClampedArray(raw.data), raw.width, raw.height), 0, 0);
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
function createDistantMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    name: 'distant-figure', vertexColors: true, metalness: 1, roughness: 1, side: THREE.FrontSide,
  });
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNightMoon = SHARED_NIGHT_MOON;
    shader.uniforms.uNightWarm = SHARED_NIGHT_WARM;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uNightMoon;\nuniform vec3 uNightWarm;')
      // Vertex color alpha packs material class (matte/cloth vs gold), never transparency.
      // Force diffuseColor.a = 1.0 so EffectComposer RGBA targets keep distant figures opaque.
      .replace('#include <color_fragment>', /* glsl */ `
        #if defined( USE_COLOR_ALPHA ) || defined( USE_COLOR )
          diffuseColor.rgb *= clamp( vColor.rgb, 0.0, 8.0 );
        #endif
        diffuseColor.a = 1.0;`)
      .replace('#include <metalnessmap_fragment>', /* glsl */ `#include <metalnessmap_fragment>
        float figureMetal = smoothstep(0.75, 1.0, vColor.a);
        metalnessFactor = figureMetal;
        roughnessFactor = mix(0.82, 0.3, figureMetal);`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * (uNightMoon * 0.85 + uNightWarm * 0.28);`);
  };
  material.customProgramCacheKey = () => 'kohanim-distant-std';
  material.userData.tsl = { uNightMoon: SHARED_NIGHT_MOON, uNightWarm: SHARED_NIGHT_WARM };
  return material;
}

/**
 * Hair and beard colours that the Kohanim and Leviim share out between them. The strands keep the fibre map of one scan, and a tint
 * moves its brown. `palette` takes the fibre map of another scan instead: the grey and black of the Kohen Gadol is salt-and-pepper.
 * The scans already hold the photographed beard and the scalp, so every tone stays near the photograph.
 */
interface HairTone {
  readonly name: string;
  /** Fibre palette of this scan, if not the man's own. */
  readonly palette?: ScanName;
  /** Multiplies the fibre map. Above 1 lifts the very dark map of the scans towards brown. */
  readonly tint: RGB;
  /** The same colour as one flat tone across a court. */
  readonly distant: string;
}
const HAIR_TONES: readonly HairTone[] = [
  { name: 'natural', tint: [1, 1, 1], distant: '' },
  { name: 'jet-black', tint: [0.72, 0.72, 0.76], distant: '#1a1512' },
  { name: 'deep-espresso', tint: [1.1, 0.96, 0.86], distant: '#2a1c14' },
  { name: 'warm-chestnut', tint: [2.0, 1.4, 0.98], distant: '#4a301f' },
  { name: 'auburn-brown', tint: [2.5, 1.35, 0.84], distant: '#58311c' },
  { name: 'salt-and-pepper', palette: 'gadol', tint: [0.9, 0.88, 0.86], distant: '#6a645d' },
];
/** Which tones each scan may take. The younger man has no grey. */
const HAIR_CHOICES: Readonly<Record<ScanName, readonly number[]>> = {
  gadol: [0],
  kohen: [0, 1, 2, 3, 4, 5, 0, 2],
  young: [0, 1, 2, 3, 4, 0, 1, 3],
  elderSage: [0, 5, 0, 5],
  sephardi: [0, 1, 2, 1, 0, 2],
  ashkenazi: [0, 2, 3, 4, 0, 3],
  teimaniEthiopian: [0, 1, 0, 1],
};

const DISTANT_HAIR_COLOR: Readonly<Record<ScanName, THREE.Color>> = {
  gadol: new THREE.Color('#5a4f46'),
  kohen: new THREE.Color('#2d211a'),
  young: new THREE.Color('#281e17'),
  elderSage: new THREE.Color('#777068'),
  sephardi: new THREE.Color('#1c1410'),
  ashkenazi: new THREE.Color('#543a24'),
  teimaniEthiopian: new THREE.Color('#16110f'),
};
const DISTANT_HAIR_TONES: readonly (THREE.Color | undefined)[] = HAIR_TONES.map(({ distant }) => (distant ? new THREE.Color(distant) : undefined));
const DISTANT_TZITZ_COLOR = new THREE.Color('#d6aa44');

/**
 * Height of the folds of draped cloth at a point of the garment at rest: long creases that run down with the hang of the cloth,
 * bent a little as the cloth bends, and finer ones across them. About -1 in the hollows and +1 on the ridges.
 */
const CLOTH_FOLD_GLSL = /* glsl */ `
varying vec3 vTbFoldP;
varying float vTbFoldK;
float tbFoldHeight( vec3 p ) {
  float crease = sin( p.x * 58.0 + sin( p.y * 6.5 + p.z * 9.0 ) * 1.7 + p.z * 31.0 );
  float fine = sin( p.x * 131.0 - p.z * 73.0 + p.y * 11.0 ) * 0.28;
  float hang = 0.55 + 0.45 * sin( p.y * 4.3 + 0.6 );
  return ( crease * 0.72 + fine ) * hang;
}`;

class FigureWorkshop {
  // Only the renderer needs this material. The worker only makes the geometry.
  private readonly caster = new THREE.MeshBasicMaterial({
    name: 'figure-shadow', colorWrite: false, depthWrite: false, side: THREE.DoubleSide, shadowSide: THREE.BackSide,
  });
  private readonly cache = new Map<string, THREE.BufferGeometry>();
  private readonly distant = createDistantMaterial();
  private readonly colours = new Map<THREE.Texture, ReturnType<typeof softColours>>();
  createWorker?: () => Worker;
  constructor(private readonly wardrobe: Wardrobe) {}

  private material(key: Surface, look: Look): THREE.Material {
    if (key === 'skin') return look.skin;
    if (key === 'eye') return this.wardrobe.eye[look.scan];
    if (key === 'core' || key === 'wisps' || key === 'flyaways') return this.wardrobe.hairTone(look.scan, look.hair ?? 0)[key];
    if (key === 'gold' || key === 'machtahGold' || key === 'silver' || key === 'wood' || key === 'bronze' || key === 'matte' || key === 'ember') {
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
    const own = geometry.getAttribute('color');
    const out = new Float32Array(own.count * 4);
    // Avoid triggering lazy procedural CanvasTextures (hair / tzitz) during FAR assembly.
    if (material === 'core' || material === 'wisps' || material === 'flyaways') {
      const tone = HAIR_TONES[look.hair ?? 0];
      const c = tone?.distant ? DISTANT_HAIR_TONES[look.hair!]! : DISTANT_HAIR_COLOR[look.scan];
      for (let i = 0; i < own.count; i++) {
        out[i * 4] = c.r * own.getX(i);
        out[i * 4 + 1] = c.g * own.getY(i);
        out[i * 4 + 2] = c.b * own.getZ(i);
        out[i * 4 + 3] = MATTE;
      }
      return out;
    }
    if (material === 'tzitz') {
      const c = DISTANT_TZITZ_COLOR;
      for (let i = 0; i < own.count; i++) {
        out[i * 4] = c.r;
        out[i * 4 + 1] = c.g;
        out[i * 4 + 2] = c.b;
        out[i * 4 + 3] = METAL;
      }
      return out;
    }
    const m = this.material(material, look) as THREE.MeshPhysicalMaterial;
    const uv = geometry.getAttribute('uv');
    const kind = m.metalness > 0.5 || name.startsWith('Tzitz') ? METAL : /^(Kesones|Robe|Sleeve|Migbaas|Mitznefes|Turban)/.test(name) ? CLOTH : MATTE;
    let soft = m.map ? this.colours.get(m.map) : undefined;
    if (m.map && !soft) this.colours.set(m.map, (soft = softColours(m.map)));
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
    const stance = joint(root, 'stance');
    const body = joint(stance, 'body');
    const soles = joint(root, 'soles');
    for (const part of [body, soles]) {
      part.rotation.y = spec.turn ?? 0;
      part.position.set(spec.shift?.[0] ?? 0, 0, spec.shift?.[1] ?? 0);
    }
    // At the hips the trunk bends and turns. At rest its space is that of the body.
    const waist = joint(body, 'waist');
    waist.position.set(0, spec.body.hipY ?? HIP_Y, spec.body.hipZ ?? 0);
    const trunk = joint(waist, 'trunk');
    trunk.position.copy(waist.position).negate();
    const head = joint(trunk, 'head');
    head.position.copy(posture.apply(v3(0, NECK_PIVOT_Y, 0)));
    head.rotation.order = 'YXZ';
    head.rotation.x = spec.headPitch;
    const skull = joint(head, 'skull');
    skull.position.set(0, EYE_ABOVE_PIVOT, 0.012);
    skull.scale.set(...look.build);
    // The eyes share the space of the skull, and close about the line between them.
    const eyes = joint(skull, 'eyes');

    // Geometry of the arms stays in body space. Each arm turns about its shoulder.
    const arms = joint(trunk, 'both arms');
    const chest = posture.apply(v3(0, 1.36, 0));
    arms.position.copy(chest);
    const inArms = joint(arms, 'arms');
    inArms.position.copy(chest).negate();
    const buildArm = (hold: Hold, isLeft: boolean): { group: THREE.Bone; inner: THREE.Bone; hand: THREE.Bone } => {
      const side = isLeft ? 'L' : 'R';
      const { shoulder, wrist, matrix } = armOf(hold, isLeft, posture, station.garment, ARM_STEPS);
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

    // Each foot turns about its ankle. Its geometry stays where the foot stands, so that the two never share one place.
    const foot = (mirror: boolean): { group: THREE.Bone; inner: THREE.Bone } => {
      const group = joint(soles, mirror ? 'foot R' : 'foot L');
      const [x, z] = mirror ? spec.feet.right : spec.feet.left;
      group.position.set(x, 0, z);
      const inner = joint(group, mirror ? 'sole R' : 'sole L');
      inner.position.copy(group.position).negate();
      return { group, inner };
    };
    const footR = foot(true);
    const footL = foot(false);

    const bones: Readonly<Record<Joint, THREE.Bone>> = {
      body, skull, arms: inArms, armR: right.inner, armL: left.inner, handR: right.hand, handL: left.hand, footR: footR.inner, footL: footL.inner, trunk, eyes,
    };
    // Parts stand in the space of their joint, so the joints need no inverse of the pose at rest.
    const skin = new THREE.Skeleton(JOINTS.map((name) => bones[name]), JOINTS.map(() => new THREE.Matrix4()));
    root.updateMatrixWorld(true);
    return {
      rest: skin.bones.map((bone) => bone.matrixWorld.clone()),
      root, stance, waist, head, eyes, arms, chest, armR: right.group, armL: left.group, handR: right.hand, handL: left.hand, footR: footR.group, footL: footL.group, stand: spec.feet, skin,
      cloth: new Array<number>(walking ? 5 : 3).fill(0),
    };
  }

  /** Only joined buffers survive a build. A template never owns bones or cloth weights. */
  private readonly templates = new Map<string, readonly GarmentMesh[]>();

  key(role: Role, variant: number, look: Look, detail: Detail): string {
    // The distant figure carries the colour of his skin and hair in his vertices, so those two belong to its key.
    return `${poseKey(role, variant, detail)}|${look.scan}|${look.beard}${detail === FAR ? '|' + look.skin.name + (look.hair ? '|h' + look.hair : '') : ''}`;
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
      // Filter out fine ornaments so shadow proxies stay watertight without losing silhouette.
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
        const sub = piece.name === 'Paamonim inside'
          ? '|inside'
          : piece.name === 'Tzitz crown cord'
            ? '|tzitz-crown'
            : piece.name === 'Ephod back vest'
              ? '|ephod-vest'
              : piece.name === 'Choshen Urim parchment'
                ? '|choshen-pouch'
                : piece.name === 'Kinor strings 7'
                  ? '|kinnor-7'
                  : piece.name === 'Kinor strings 8'
                    ? '|kinnor-8'
                    : piece.name === 'Kinor strings 10'
                      ? '|kinnor-10'
                      : piece.name === 'Migbaas' && station.activity === 'altar_fire'
                        ? '|migbaas'
                        : /^(Face|Eyes|Neck|Beard |Mitznefes|Turban|Migbaas)/.test(piece.name)
                          ? '|proc-head'
                          : '';
        const set = `${piece.hem ?? ''}|${piece.material}${sub}`;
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
      // Build an articulated MID-detail shadow proxy so close-up hands, sleeves, vessels & turbans cast crisp self-shadows.
      if (detail === MID) {
        const midSolidPieces = pieces.filter((piece) => !CASTS_NOTHING.test(piece.name));
        if (midSolidPieces.length) {
          const midShadow = this.make('shadowMid|' + key, () => join(midSolidPieces, restOf));
          result.push({ name: 'Shadow', geometry: midShadow, material: 'shadow' });
        }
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
      const m = material === 'distant' ? this.distant : material === 'shadow' ? this.caster : this.material(material, look);
      const mesh = new FigureMesh(name, geometry, m, skeleton);
      if (
        name === 'Paamonim inside'
        || name === 'Ephod back vest'
        || name === 'Choshen Urim parchment'
        || name === 'Kinor strings 8'
        || name === 'Kinor strings 10'
      ) mesh.visible = false;
      // The leather box and straps share one material batch at every detailed LOD.
      if (material === 'tefillinLeather') {
        mesh.userData.isKohenGadolTefillin = true;
        mesh.visible = tefillinAllowed(slot);
      }
      if (/^(Face|Eyes|Neck|Beard |Mitznefes|Turban|Migbaas)/.test(name)) {
        mesh.userData.isProceduralHead = true;
      }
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
      const hasOwnShadow = parts.some((p) => p.material === 'shadow');
      for (const part of parts) add(part);
      if (!hasOwnShadow) add(shadow);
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
  const harpKind = activity !== 'levite_harp' ? '' : variant === CYMBALIST ? 'cymbals' : variant % 4 === 3 ? 'nevel' : '';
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
    // The hem of a climber is a little higher, so that it clears the stone before him and behind him.
    const hem = walking ? 0.066 : 0.05;
    const seed = variant % 2;
    const id = poseKey(station, variant, detail);
    const posture = new Posture(spec.body);
    const pieces: Piece[] = [];
    const add = (joint: Joint, name: string, geometry: THREE.BufferGeometry, material: Surface, extra?: { source?: string; hem?: string }): void => {
      if (!geometry.index!.count) return;
      // What he wears about his body bends at the waist.
      if (joint === 'body') posture.share(geometry);
      pieces.push({ joint: joint === 'body' ? 'trunk' : joint, name, geometry, material, source: GARMENT_SOURCES[name], ...extra });
    };
    const { tier } = detail;

    // Robe.
    const linen = levi ? 'leviLinen' : lavan ? 'lavan' : 'linen';
    const blue = mul(linear(0x2b5c96), 1.1);
    const border = (y: number): RGB => (levi && ((y < 0.135 && y > 0.1) || (y < 0.088 && y > 0.074) || y > 1.4625) ? blue : WHITE);
    const targets = walking ? 5 : 3;
    // The sleeves come out of the tunic, or out of the Me'il over it (tailored fit per Klei HaMikdash 8:16–18).
    const wide = levi ? 1.15 : 0.99;
    const puff = (y: number): number => 0.01 * smoothstep(1.37 - y, 0, 0.14) * smoothstep(y, 1.165, 1.195);
    const trunk = (theta: number, y: number): number =>
      (!gadol && tier < 2 ? blouse(theta, y, seed).out : pleats(theta, y, seed).out + (gadol ? meilOut(y) : puff(y)));
    const arms = [spec.right, spec.left].map((hold, k) => armOf(hold, k === 1, posture, garment, ARM_STEPS));
    const holes = arms.map((arm) => new Armhole(arm, posture, linenAround(wide), trunk, gadol || tier > 2 ? 0 : ARMPIT));
    add('body', levi ? 'Robe' : 'Kesones', this.make(`robe|${id}`, () => {
      const sculpt = new Sculpt(targets);
      const base = { posture, detail, seed, walking };
      if (gadol) {
        // Keep the full Kesones linen beneath the side-split Me'il (Klei HaMikdash 9:3–4) so white linen shows cleanly in both side slits.
        drapeSheet(sculpt, { ...base, from: 1.478, to: 0.05, rows: Math.round(detail.robeRows * 0.85) });
      } else {
        const edges = levi ? [0.135, 0.1, 0.088, 0.074, 1.4625] : [];
        if (tier < 2) {
          drapeSheet(sculpt, {
            ...base, holes, from: 1.478, to: BLOUSE_HEM, rows: by(detail, 20, 11, 0, 0), cols: by(detail, 136, 88, 0, 0), tint: border, edges: edges.slice(4), roll: true,
            drape: (theta, y) => blouse(theta, y, seed), sag: (theta, y) => blouseHem(theta, y, seed),
          });
          drapeSheet(sculpt, { ...base, from: 1.13, to: hem, rows: Math.round(detail.robeRows * 0.6), tint: border, edges: edges.slice(0, 4) });
        } else {
          drapeSheet(sculpt, { ...base, holes: tier < 3 ? holes : undefined, from: 1.478, to: hem, tint: border, edges, out: puff });
        }
      }
      // The neck opening is double-hemmed with a crisp woven collar trim welt (white Tashbetz on Ketones, Techeiles on Levi'im).
      if (tier < 2) {
        const n = detail.wrap;
        sculpt.tint = border(1.478);
        sculpt.tube(Array.from({ length: n + 1 }, (_, k) => posture.apply(garmentPoint((k / n) * TAU, 1.477, pleats((k / n) * TAU, 1.477, seed).out - 0.0002, new THREE.Vector3()))),
          () => 0.0027, by(detail, 6, 4, 3, 3), { uv: (t, a) => [t * 1.7, (a / TAU) * 0.056], color: (_, a) => grey(0.94 + 0.10 * Math.sin(a)) });
        sculpt.tube(Array.from({ length: n + 1 }, (_, k) => posture.apply(garmentPoint((k / n) * TAU, 1.471, pleats((k / n) * TAU, 1.471, seed).out + 0.0014, new THREE.Vector3()))),
          () => 0.0015, by(detail, 5, 4, 3, 3), { uv: (t, a) => [t * 1.7, (a / TAU) * 0.04], color: (_, a) => grey(0.84 + 0.12 * Math.sin(a)) });
        sculpt.tint = WHITE;
      }
      return sculpt.build();
    }), linen);

    // Sash. A Kohen keeping watch is not at the service, and the Avnet of wool and linen is worn only while serving. Rambam, Hilchos Kilayim 10:32.
    // Only a Kohen Hedyot on watch: the linen Avnet of the Kohen Gadol in white is no Kilayim, and `hands_lowered` keeps the sash.
    const offDuty = activity === 'gate_guard' && garment === 'kohen_hedyot';
    if (!offDuty) {
      const sashKind = levi ? 'levi' : 'avnet';
      add('body', levi ? 'Sash' : 'Avnet', this.make(`sash|${id}`, () => {
        const sculpt = new Sculpt(targets);
        const bent = activity === 'kiyor_washing';
        const sashEnvelope = (theta: number, y: number): number => {
          // On coarse MID/FAR tiers (incl. era copies built from station.lod), long vertical robe
          // chords span the waist/lumbar concavity (~20 mm dip near y=1.10-1.13), bowing outside the
          // pointwise vertex envelope unless cleared explicitly.
          const chordPad = tier >= 3 ? 0.022 : tier === 2 ? 0.007 : 0;
          const base = pleats(theta, y, seed).out + puff(y) + 0.011 + (bent ? 0.004 : 0) + chordPad;
          // On tier < 2, the upper bloused Kesones hangs to BLOUSE_HEM (with rolled hem sag down to ~1.172).
          // Ramp smoothly to clear the blouse hem so white triangles never pierce the top Avnet windings.
          if (tier < 2 && !gadol && y >= BLOUSE_HEM - 0.028) {
            const blouseClear = blouse(theta, Math.max(y, BLOUSE_HEM), seed).out
              * smoothstep(y, BLOUSE_HEM - 0.028, BLOUSE_HEM - 0.015) + 0.004 + (bent ? 0.002 : 0);
            return Math.max(base, blouseClear);
          }
          return base;
        };
        wrapAvnet(sculpt, {
          posture, detail, seed, walking, under: gadol, out: bent ? 0.0025 : 0,
          envelope: sashEnvelope,
          ends: bent ? [0.68, 0.74] : levi ? [0.74, 0.8] : [0.3, 0.36],
        });
        return sculpt.build();
      }), sashKind === 'levi' ? 'leviSash' : lavan ? 'lavan' : 'avnet');
    }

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
      if (tier < 3) {
        add('body', 'Meil', part('techeilesSplit'), 'techeiles', { hem: MEIL_CUTS.rambam_split });
        add('body', 'Meil', part('techeiles'), 'techeiles', { hem: MEIL_CUTS.raavad_unsplit });
      } else {
        add('body', 'Meil', part('techeilesSplit'), 'techeiles');
      }
      add('body', 'Ephod', part('ephod'), 'ephod');
      if (tier < 3) {
        add('body', 'Ephod back vest', part('ephodBackVest'), 'ephod');
      }
      add('body', 'Choshen', part('choshen'), 'choshen');
      if (tier < 3) {
        add('body', 'Choshen Urim parchment', part('choshenPouch'), 'matte');
      }
      add('body', 'Choshen weave', part('field'), 'ephod');
      add('body', 'Choshen stones', part('gems'), 'gem');
      add('body', 'Choshen settings', part('settings'), 'gold');
      add('body', 'Shoham stones', part('shoham'), 'gem');
      add('body', 'Ephod rings and chains', part('gold'), 'gold');
      add('body', 'Meil binding', part('binding'), 'techeiles');
      add('body', 'Techeiles cords', part('wool'), 'wool');
      for (const [hem, bells, bellsInside, rimonim] of [
        [MEIL_HEMS.rambam_72, 'bells72', 'bells72Inside', 'rimonim72'],
        [MEIL_HEMS.rashi_36, 'bells36', 'bells36Inside', 'rimonim36'],
      ] as const) {
        add('body', 'Paamonim', part(bells), 'gold', { hem });
        add('body', 'Paamonim inside', part(bellsInside), 'gold', { hem });
        add('body', 'Rimonim', part(rimonim), 'wool', { hem });
      }
    }

    // Head.
    const pivot = posture.apply(v3(0, NECK_PIVOT_Y, 0));
    const scan = SCANS[job.scan];
    const limb = tone(...skinUV(0.5, 0.5));
    const skullBin = job.scan === 'gadol' ? 0 : Math.abs(job.variant) % SKULL_SHAPES.length;
    add('skull', 'Face', this.make(`face|${job.scan}|${tier}|${skullBin}`, () => createSculptedHeadGeometry(scan, detail, tone, SKULL_SHAPES[skullBin]!)), 'skin');
    // The gloss of an eye needs its own material. Across a court the same photograph on the skin is enough.
    if (tier < 3) add('eyes', 'Eyes', this.make(`eyes|${job.scan}|${tier}`, () => createEyeGeometry(scan, detail)), tier < 2 ? 'eye' : 'skin');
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
    for (const part of tier < 2 ? (['core', 'wisps', 'flyaways'] as const) : (['core'] as const)) {
      add('skull', `Beard ${part}`, hair(part), tier < 2 ? part : 'core');
    }
    const style = gadol ? MITZNEFES_GADOL : lavan ? MITZNEFES : levi ? LEVI_TURBAN : MIGBAAS;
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
      if (tzitz.crownCord) {
        add('skull', 'Tzitz crown cord', this.make(`tzitz-crown|${tier}`, () => tzitz.crownCord!), 'wool');
      }
      // Keep the removable leather out of the single distant mesh and its shadow proxy.
      if (detail.tier !== FAR.tier) {
        const tefillin = buildTefillinShelRosh(detail);
        add('skull', 'Tefillin shel Rosh', this.make(`tefillin-bayis|${tier}`, () => tefillin.bayis), 'tefillinLeather');
        add('skull', 'Tefillin straps', this.make(`tefillin-straps|${tier}`, () => tefillin.straps), 'tefillinLeather');
      }
    }

    add('body', 'Neck', this.make(`neck|${job.scan}|${id}`, () => {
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
      return sculpt.build();
    }), 'skin');
    for (const mirror of [true, false]) {
      const [x, z, yaw] = mirror ? spec.feet.right : spec.feet.left;
      add(mirror ? 'footR' : 'footL', 'Foot', this.make(`foot|${job.scan}|${mirror}|${id}`, () => {
        const sculpt = new Sculpt();
        sculpt.domeRows = by(detail, 2, 2, 1, 1);
        sculpt.tint = limb;
        // The shin of the foot that stands further back leans forward to the knee. Keep walking shins tucked back inside the Ketones.
        const shinBack = walking ? 0.025 : 0.5 * Math.min(0, z) - 0.42 * (spec.body.hipZ ?? 0);
        sculptFoot(sculpt, detail, mirror, new THREE.Matrix4().makeRotationY(walking ? 0 : yaw).setPosition(x, 0, z), shinBack);
        return sculpt.build();
      }), 'skin');
    }

    // Arms.
    for (const isLeft of [false, true]) {
      const hold = isLeft ? spec.left : spec.right;
      const arm = arms[isLeft ? 1 : 0]!;
      const hole = holes[isLeft ? 1 : 0]!;
      const side = isLeft ? 'L' : 'R';
      add(isLeft ? 'armL' : 'armR', `Sleeve ${side}`, this.make(`sleeve|${side}|${id}`, () => {
        const sculpt = new Sculpt(targets);
        drapeSleeve(sculpt, hole, { detail, seed: isLeft ? 1.3 : 4.1, cuff: levi ? blue : undefined, wide, sewn: !gadol });
        return sculpt.sew(arm.shoulder, posture).build();
      }), linen);
      if (gadol && tier < 3) {
        // The Me'il has no sleeves (Rambam, Klei HaMikdash 9:3). A woven cord binds its armhole.
        add(isLeft ? 'armL' : 'armR', `Meil armhole ${side}`, this.make(`armhole|${side}|${id}`, () => {
          const sculpt = new Sculpt(targets);
          const n = by(detail, 44, 26, 12, 0);
          sculpt.tube(Array.from({ length: n + 1 }, (_, k) => hole.edge((k / n) * TAU)), () => by(detail, 0.0038, 0.0038, 0.0046, 0), by(detail, 8, 5, 3, 3), {
            uv: (t, a) => [(a / TAU) * 0.05, (t * 0.4) / LINEN_TILE], color: (_, a) => grey(0.95 + 0.2 * Math.sin(a)),
          });
          return sculpt.sew(arm.shoulder, posture).build();
        }), 'techeiles');
      }
      add(isLeft ? 'handL' : 'handR', `Hand ${side}`, this.make(`hand|${job.scan}|${side}|${id}`, () => {
        const place4 = new THREE.Matrix4().copy(arm.matrix).setPosition(arm.wrist);
        const toHand = place4.clone().invert();
        const bare = evenly(arm.points.slice(-Math.round(ARM_STEPS * 0.16)), by(detail, 3, 2, 1, 1)).map((q) => q.applyMatrix4(toHand));
        const { shaft = 0, span = 0, around } = hold;
        const p = new THREE.Vector3();
        const clear = around ? (at: V3): number => around(p.copy(at).applyMatrix4(place4))
          : shaft ? (at: V3): number => {
            const below = -(at.y + PALM + shaft);
            return Math.hypot(below - clamp(below, 0, span), at.z - GRIP_FORWARD) - shaft;
          } : undefined;
        return createHandGeometry(hold.hand, isLeft, detail, bare, limb, clear);
      }), 'skin');
    }

    const carry = (name: string, carrier: PoseSpec['carrier'], build: (kit: PropKit) => void): void => {
      const joint = ({ arms: 'arms', right: 'armR', left: 'armL', body: 'trunk' } as const)[carrier];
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
    if (spec.props?.name === 'Kinor' && tier < 3) {
      const kinorMatrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.1, 0.16, -0.12)).setPosition(0.045, 0.88, 0.215);
      for (const [count, spread] of [[7, 0.66], [8, 0.72], [10, 0.80]] as const) {
        add('trunk', `Kinor strings ${count}`, this.make(`prop|Kinor-strings-${count}|${id}`, () => {
          const s = new Sculpt();
          buildHarpStrings(s, detail, KINOR, kinorMatrix, count, spread);
          return s.build();
        }), 'matte', { source: ACTIVITY_SOURCES[activity] });
      }
    }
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
// Plain parts, for men with joints of their own (livingAvodah.ts)
// ---------------------------------------------------------------------------

/** The measures of the upright man, in metres. */
export const MAN = {
  hip: HIP_Y, shoulder: [SHOULDER.x, SHOULDER.y, SHOULDER.z] as const, neck: NECK_PIVOT_Y,
  /** Where the origin of the parts of the head lies. */
  skull: NECK_PIVOT_Y + EYE_ABOVE_PIVOT,
  /** Crown of the bare head. */
  height: NECK_PIVOT_Y + EYE_ABOVE_PIVOT + HEAD_TOP,
  upperArm: ARM_UPPER, foreArm: ARM_FORE,
  /** From the wrist to the middle of what the hand holds, along the fingers and out of the palm. */
  grip: GRIP_FORWARD, palm: PALM,
} as const;

/** Enough for a man a few steps away, and light enough for a row of them. */
const PLAIN: Detail = {
  tier: 2, headCols: 24, headRows: 20, robeCols: 40, robeRows: 13, sleeveCols: 10, sleeveRows: 12, digit: 4, round: 14, wrap: 16,
};

export interface PlainHead {
  readonly skin: RGB;
  readonly hair: RGB;
  /** Metres that the beard hangs below the chin. */
  readonly beard: number;
  readonly turban: 'migbaas' | 'levi' | 'mitznefes';
  readonly cloth: RGB;
  readonly accent?: RGB;
}

/** A head in vertex colours alone, with eyes, beard and turban. Its origin is between the eyes, inside the skull. */
export function plainHead(look: PlainHead): THREE.BufferGeometry[] {
  const { skin, hair } = look;
  const swell = SCANS.kohen.swell;
  const head = createSculptedHeadGeometry(SCANS.kohen, PLAIN, () => WHITE);
  const position = head.getAttribute('position');
  const color = head.getAttribute('color');
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const phi = Math.abs(Math.atan2(x, z));
    const shade = color.getY(i);
    // Hair: above the line of the scalp, on the brows, and on the cheeks and the lip.
    const brow = z > 0.04 ? bell(y, 0.0175, 0.0055) * bell(Math.abs(x), 0.032, 0.019) : 0;
    const lip = z > 0.04 ? bell(y, -0.056, 0.006) * bell(x, 0, 0.026) : 0;
    const cheek = phi < 1.5 ? smoothstep(cheekLine(phi) - y, -0.003, 0.012) : 0;
    const scalp = phi > 0.95 ? smoothstep(y - hairline(phi), -0.006, 0.008) * (phi > 1.2 || y > 0.02 ? 1 : 0) : 0;
    const k = clamp(Math.max(0.75 * brow, 0.6 * lip, 0.92 * cheek, 0.9 * scalp), 0, 1);
    const mouth = z > 0.04 ? bell(y, -0.067, 0.005) * bell(x, 0, 0.02) : 0;
    color.setXYZ(i,
      shade * lerp(skin[0] * lerp(1, 0.86, mouth), hair[0], k),
      shade * lerp(skin[1] * lerp(1, 0.6, mouth), hair[1], k),
      shade * lerp(skin[2] * lerp(1, 0.6, mouth), hair[2], k));
  }
  const rest = new Sculpt();
  for (const side of [-1, 1]) {
    rest.blob(place(side * EYE_X, -0.0004, EYE_Z - 0.0136, 0.0137, 0.0137, 0.0137), 8, [0.5, 0.47, 0.43]);
    rest.blob(place(side * EYE_X, -0.0002, EYE_Z - 0.0035, 0.0056, 0.0056, 0.0042), 8, [0.03, 0.018, 0.012]);
  }
  const style: BeardStyle = { length: look.beard, fullness: 0.85, seed: 5 };
  const p = new THREE.Vector3();
  const silverStreak = hair[0] > 0.35 && hair[2] > 0.30;
  // Darkened inner depth core behind/under the jaw so side profiles have real volumetric beard mass.
  rest.grid(6, 18, (i, j, o) => {
    const phi = lerp(-1.34, 1.34, j / 18);
    const s = i / 6;
    beardPoint(style, swell, phi, s * 0.92, 0.25, p);
    o.x = p.x; o.y = p.y; o.z = p.z - 0.004 * s;
    const k = 0.56 + 0.14 * Math.sin(phi * 11 + s * 2.1);
    o.r = hair[0] * k; o.g = hair[1] * k; o.b = hair[2] * k;
  }, { outward: v3(0, -0.4, 1) });
  // Sculpted volumetric multi-lock outer beard (12x28) with feathered serrated tips & organic lock ridges.
  rest.grid(12, 28, (i, j, o) => {
    const s = i / 12;
    const phi = lerp(-1.38, 1.38, j / 28);
    const tip = 1 + (0.14 * Math.sin(phi * 19 + 0.5) + 0.08 * Math.sin(phi * 31 - 0.9)) * smoothstep(s, 0.55, 1);
    const sFeathered = s * tip;
    const lockWave = (Math.sin(phi * 17 + s * 2.8) * 0.0022 + Math.sin(phi * 29 - s * 1.9) * 0.0014 + Math.sin(phi * 43 + s * 4.1) * 0.0007) * smoothstep(s, 0.08, 0.65);
    const depth = 0.45 + 0.55 * Math.sin(Math.min(1, s) * Math.PI * 0.82);
    beardPoint(style, swell, phi, sFeathered, depth, p);
    const l = Math.hypot(p.x, p.z) || 1;
    o.x = p.x + (p.x / l) * lockWave;
    o.y = p.y;
    o.z = p.z + (p.z / l) * lockWave;
    const crest = 0.5 + 0.5 * Math.sin(phi * 29 + 0.9 * Math.sin(s * 6.5));
    const micro = 0.5 + 0.5 * Math.sin(phi * 53 - s * 9.0);
    const k = lerp(0.72, 1.14, crest * 0.7 + micro * 0.3) * lerp(0.84, 1.0, smoothstep(s, 0, 0.35));
    const streak = silverStreak && crest > 0.76 ? 1.12 : 1;
    o.r = clamp(hair[0] * k * streak, 0, 1);
    o.g = clamp(hair[1] * k * streak, 0, 1);
    o.b = clamp(hair[2] * k * streak, 0, 1);
  }, { outward: v3(0, -0.35, 1) });
  // Sculpted arched upper-lip mustache blending outward to mouth corners while keeping the lower lip clearly visible.
  if (look.beard > 0.008) {
    rest.grid(4, 14, (i, j, o) => {
      const u = (j / 14) * 2 - 1;
      const v = i / 4;
      const x = u * 0.036;
      const arch = -0.052 - 0.011 * Math.abs(u) ** 1.45 - v * (0.009 + 0.004 * (1 - Math.abs(u)));
      const puff = 0.0045 * Math.sin(v * Math.PI) * (1 - 0.45 * u * u) + 0.0012 * Math.sin(u * 24);
      o.x = x;
      o.y = arch;
      o.z = headFront(arch) + 0.008 + puff - Math.abs(u) * 0.006;
      const strand = 0.80 + 0.28 * (0.5 + 0.5 * Math.sin(u * 34 + v * 4));
      o.r = clamp(hair[0] * strand, 0, 1);
      o.g = clamp(hair[1] * strand, 0, 1);
      o.b = clamp(hair[2] * strand, 0, 1);
    }, { outward: v3(0, 0, 1) });
  }
  const neck = new Sculpt();
  neck.tint = skin;
  // Wider than deep like the hero neck (0.054 m across, 0.045 m front to back). Its rear edge sits 12 mm inside the robe collar
  // (torsoBack −0.067 m at y 1.478) and then leans forward under the skull (headBack −0.044 m at its base), so no bump shows on the nape.
  // The path is in the frame of the head, whose origin is 1.6 m up.
  neck.tube(spline([v3(0, -0.165, -0.013), v3(0, -0.124, -0.009), v3(0, -0.108, -0.004), v3(0, -0.09, 0.001), v3(0, -0.06, 0.004)], 9),
    (_t, a) => 1 / Math.hypot(Math.cos(a) / 0.054, Math.sin(a) / 0.045), 12);
  const turban = new Sculpt();
  wrapTurban(turban, { migbaas: MIGBAAS, levi: LEVI_TURBAN, mitznefes: MITZNEFES }[look.turban], PLAIN, look.accent, look.cloth);
  return [head, rest.build(), neck.build(), turban.build()];
}

export type PlainHand = 'relaxed' | 'grip' | 'support' | 'blessing' | 'rest' | 'finger';
/** A hand: wrist at the origin, fingers along +Z, palm towards −Y. The thumb of the right hand is towards +X. */
export const plainHand = (pose: PlainHand, left: boolean, skin: RGB): THREE.BufferGeometry =>
  createHandGeometry(pose, left, PLAIN, [v3(0, 0, -0.07), v3(0, 0, -0.03), v3(0, 0, 0)], skin);

/** A bare foot with its ankle. The sole is on y = 0, the toes along +Z. */
export function plainFoot(left: boolean, skin: RGB): THREE.BufferGeometry {
  const sculpt = new Sculpt();
  sculpt.tint = skin;
  sculptFoot(sculpt, PLAIN, !left, new THREE.Matrix4());
  return sculpt.build();
}

export interface PlainSheet {
  readonly from: number;
  readonly to: number;
  readonly seed: number;
  /** Metres outside the body. */
  readonly out?: number;
  readonly theta?: readonly [number, number];
  readonly rows?: number;
  readonly cols?: number;
  readonly tint: (y: number, theta: number) => RGB;
  readonly edges?: readonly number[];
  /** A tight band without folds. */
  readonly flat?: boolean;
}

/** One garment round the body of the upright man. Its folds are those of the robes of the other figures. */
export function plainSheet(o: PlainSheet): THREE.BufferGeometry {
  const sculpt = new Sculpt();
  const out = o.out ?? 0;
  drapeSheet(sculpt, {
    posture: new Posture({ lean: 0 }), detail: PLAIN, seed: o.seed, walking: false, from: o.from, to: o.to, theta: o.theta, rows: o.rows, cols: o.cols,
    out: () => out, tint: o.tint, edges: o.edges, drape: o.flat ? () => ({ out: 0, shade: 1 }) : undefined, uv: (theta, y) => [theta * 0.17, y],
  });
  return sculpt.build();
}

/** Width of the sleeve, from the shoulder (0) to the cuff (1). */
export const plainSleeve = (t: number): number => sleeveRadius(t);

// ---------------------------------------------------------------------------
// Motion
// ---------------------------------------------------------------------------

interface Figure {
  readonly garment: Garb;
  readonly activity: Pose;
  readonly variant: number;
  readonly skeleton: Skeleton;
  readonly phase: number;
  readonly headPitch: number;
  readonly joint: boolean;
  /** The size of the man against the model. His steps grow with it. */
  readonly scale: number;
  /** Seeds the blink, so that no two men blink together. Equal to `phase` unless a caller sets it. */
  readonly blinkSeed: number;
  /** How far his head has turned to a viewer. All zero until `trackViewer` has a viewer for him. */
  readonly track: { yaw: number; pitch: number; weight: number; t: number };
  /** Kohen Gadol Birchas Kohanim hand elevation (Sotah 38a: Rambam below/at Tzitz vs. R' Yehudah above Tzitz). */
  birchasKohanimHeight: BirchasKohanimHeightOption;
  /** Most recent animation timestamp so live Shittah switches re-pose immediately. */
  lastT: number;
}

const figureMotions = new WeakMap<THREE.Object3D, Figure>();

/** Sum of two slow waves. It never repeats obviously and stays inside −1..1. */
const drift = (t: number, rate: number, phase: number): number =>
  0.62 * Math.sin(t * rate + phase) + 0.38 * Math.sin(t * rate * 0.53 + phase * 2.3 + 1);
/** 0 → 1 → 0 with rests, once per period. */
const gesture = (t: number, period: number, phase: number, share = 0.5): number => {
  const f = euclideanModulo(t / period + phase, 1) / share;
  return f >= 1 ? 0 : Math.sin(f * Math.PI) ** 2;
};

/** A number from −1 to 1 that belongs to a whole number `k`. */
const scatter = (k: number, seed: number): number => {
  const x = Math.sin(k * 12.9898 + seed * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};
/** He rests his eyes on one point for a while, then turns to the next. From −1 to 1. */
const gaze = (t: number, period: number, seed: number): number => {
  const f = t / period + seed;
  const k = Math.floor(f);
  return lerp(scatter(k, seed), scatter(k + 1, seed), smoothstep(f - k, 0.8, 1));
};

/** A blink lasts this many seconds. */
const BLINK_SECONDS = 0.14;
/**
 * How far the eyelids are closed at `t`, from 0 (open) to 1: a smooth dip of 0.14 s that repeats every 3.4–5.8 s. The
 * period and the moment in it belong to `seed`, so that neighbours never blink together. A pure function of `t`.
 */
const blinkAt = (t: number, seed: number): number => {
  const period = 3.4 + 2.4 * (0.5 + 0.5 * scatter(3, seed * 1.37 + 0.11));
  const at = euclideanModulo(t + period * (0.5 + 0.5 * scatter(5, seed * 0.77 + 0.3)), period);
  return at < BLINK_SECONDS ? Math.sin((Math.PI * at) / BLINK_SECONDS) ** 2 : 0;
};
/** How far the eyeball shrinks upright when the lids close. A sliver stays, so that the eyeball never has zero height. */
const BLINK_DEPTH = 0.88;

/** A movement as a row of moments: second, value, second, value… It begins at second 0 and starts again after the last. */
export type Track = readonly number[];
/** The value of a track at `t`. It comes to rest at each moment. */
export function play(track: Track, t: number): number {
  const at = euclideanModulo(t, track[track.length - 2]!);
  let i = 2;
  while (track[i]! < at) i += 2;
  return lerp(track[i - 1]!, track[i + 1]!, smoothstep(at, track[i - 2]!, track[i]!));
}

/** A foot between two steps: `forward` in strides from 1 to −1, its height above the ground, and the turn of the ankle. */
const tread = { forward: 0, up: 0, pitch: 0 };
/** The part of a step in which the foot stands on the ground. */
const STANDS = 0.6;
/**
 * The foot of a walker. While it carries him it moves back as evenly as he moves forward, so it stays in its place on
 * the ground. Then it swings forward. `phase` counts whole steps of that foot.
 */
export function treadAt(phase: number): typeof tread {
  const f = phase - Math.floor(phase);
  if (f < STANDS) {
    tread.forward = 1 - (2 * f) / STANDS;
    tread.up = 0;
    // The heel comes up just before the toes do.
    tread.pitch = 0.3 * smoothstep(f, STANDS * 0.74, STANDS);
  } else {
    const q = (f - STANDS) / (1 - STANDS);
    tread.forward = -1 + 2 * q * q * (3 - 2 * q);
    tread.up = Math.sin(q * Math.PI);
    tread.pitch = 0.3 * (1 - smoothstep(q, 0, 0.55)) - 0.16 * Math.sin(Math.PI * smoothstep(q, 0.4, 1));
  }
  return tread;
}

/** Half a stride of a climber, in metres. Kohanim take small steps on the ramp, heel beside toe. Mechilta, Yisro 11. */
const HALF_STRIDE = 0.155;
/** How fast a climber goes, in metres a second. */
const CLIMB_PACE = 0.5;

/** The seven lamps from his right to his left and back, as he tends them one by one. */
const LAMPS = [2, 3, 4, 5, 6, 5, 4, 3, 2, 1, 0, 1] as const;
const LAMP_SECONDS = 4;
const lampAt = (n: number): number => LAMPS[euclideanModulo(n, LAMPS.length)]!;
/** Where he stands to reach a lamp. They are 0.144 m apart (0.3 amah, 12-tefach span). Both feet stay on the 2-amah Even HaMa’alos top step. */
const standFor = (lamp: number): number => -0.24 + 0.08 * lamp;

// He lifts the pan, holds it over the golden altar and empties the live coals on it, spreads them with the pan, steps back, and bows. Tamid 6:2–3.
const KETORES_BOW: Track = [0, 0, 1.4, 0, 3.6, -0.05, 5.2, -0.05, 7.4, 0.25, 11.4, 0.25, 13.2, 0, 15.2, 0.3, 16.8, 0.3, 19, 0, 20, 0];
const KETORES_PAN: Track = [0, 0, 1.4, 0, 3.6, -0.3, 5.2, -0.3, 7.4, -0.29, 11.4, -0.25, 13.2, -0.03, 15.2, -0.31, 16.8, -0.31, 19, 0, 20, 0];
const KETORES_EYES: Track = [0, 0, 1.4, 0, 3.6, -0.24, 5.2, -0.24, 7.4, 0.04, 11.4, 0.06, 13.2, -0.2, 14, -0.2, 15.2, 0.14, 16.8, 0.14, 19, -0.06, 20, 0];
const KETORES_POUR: Track = [0, 0, 7.4, 0, 8, 1, 10.8, 1, 11.4, 0, 20, 0];

// A bowl of frankincense is lifted from one side of the table and set down on the other.
const TABLE_TURN: Track = [0, -0.3, 1.8, -0.3, 4.4, 0.3, 7, 0.3, 9.6, -0.3, 10.4, -0.3];
const TABLE_BOW: Track = [0, 0.26, 0.9, 0.26, 3, -0.04, 5.2, 0.26, 6.1, 0.26, 8.2, -0.04, 10.4, 0.26];
const TABLE_LIFT: Track = [0, 0.1, 0.9, 0.1, 3, -0.3, 5.2, 0.1, 6.1, 0.1, 8.2, -0.3, 10.4, 0.1];

// The logs are raised, laid on the fire and pressed into it.
const LOGS_BOW: Track = [0, 0, 0.8, 0, 2.2, -0.08, 3.7, 0.4, 4.3, 0.34, 4.9, 0.44, 5.5, 0.36, 7.2, 0, 8, 0];
const LOGS_LIFT: Track = [0, 0, 0.8, 0, 2.2, -0.36, 3.7, 0.06, 4.3, -0.02, 4.9, 0.12, 5.5, 0, 7.2, 0, 8, 0];
// The rake goes out over the coals, bites, and draws them together.
const RAKE: Track = [0, 0, 1.35, 1, 1.7, 1, 3.3, 0, 3.6, 0];

// Hands and feet are washed as one: he stays bent with his right hand on his right foot and his left hand on his left foot. Zevachim 19b.
const WASH_RISE: Track = [0, 0, 8, 0];

// One long blast, a broken one and a long one. Then the trumpet comes down. Tamid 7:3.
const TRUMPET_DOWN: Track = [0, 0, 8.4, 0, 10.1, 1, 12.6, 1, 14.2, 0, 15, 0];
const TRUMPET_BLAST: Track = [0, 0, 0.3, 1, 2.5, 1, 2.8, 0, 3.1, 1, 5.3, 1, 5.6, 0, 5.9, 1, 8, 1, 8.4, 0, 15, 0];

// He leans on the animal and speaks, and bows his head at the Name.
const VIDUY_BOW: Track = [0, 0, 1.5, 0.05, 8, 0.07, 9.6, 0.17, 11.4, 0.17, 13.4, 0, 14, 0];
const VIDUY_HEAD: Track = [0, 0, 1.5, 0.02, 8, 0.04, 9.6, 0.3, 11.4, 0.3, 13.4, 0, 14, 0];

const PRAYER_ARMS: Track = [0, 0, 3, -0.34, 7.5, -0.4, 9.6, 0.1, 11.6, 0.1, 13.6, 0, 15, 0];
const PRAYER_BOW: Track = [0, 0, 3, -0.06, 7.5, -0.07, 9.6, 0.5, 11.6, 0.5, 13.6, 0, 15, 0];
const PRAYER_HEAD: Track = [0, 0, 3, -0.16, 7.5, -0.2, 9.6, 0.2, 11.6, 0.2, 13.6, 0, 15, 0];

// He carries the Machtah in his right hand and the Kaf in his left, and walks in between the poles. Yoma 5:1.
// The spoon is not tipped over the pan while he holds it, and there is no bowing inside the Kodesh HaKodashim.
const CLOUD_POUR: Track = [0, 0, 18, 0];
const CLOUD_TIP: Track = [0, 0, 18, 0];
const CLOUD_BOW: Track = [0, 0, 18, 0];
const CLOUD_HEAD: Track = [0, 0, 4, 0.04, 9, 0.04, 13, 0, 18, 0];

/**
 * He dips his finger for every stroke: one up and seven down (Yoma 5:3–4), and then the hand rests. Each stroke lasts `seconds`, and `release` seconds after
 * it began the finger stops, so that the blood flies on.
 */
export const SPRINKLING = { strokes: 8, seconds: 1.5, release: 1.13 } as const;
const SPRINKLE_SECONDS = SPRINKLING.seconds;
const DIP: Track = [0, 0, 0.14, 0, 0.46, 1, 0.68, 1, 0.96, 0, SPRINKLE_SECONDS, 0];
const FLICK: Track = [0, 0, 0.75, 0, 1, -1, SPRINKLING.release, 1, 1.29, 0.8, SPRINKLE_SECONDS, 0];
/** The end of the outstretched forefinger (`HANDS.finger`), in metres in the space of its hand. */
const FOREFINGER_TIP = v3(0.0316, -0.0101, 0.1786);

// The blessing passes from the middle to the right and to the left. At its end they bow.
const BLESSING_BOW: Track = [0, 0, 13, 0, 14.6, 0.2, 16, 0.2, 17.6, 0, 18, 0];

/** What moves in one man at one moment, in radians and metres. One is enough for all, since each is set in turn. */
const move = {
  /** The whole man about his soles: forward, and to his right. And how far he is from his place. */
  lean: 0, tilt: 0, x: 0, y: 0, z: 0,
  /** The trunk at the waist: forward, towards his left, to his right. */
  bow: 0, twist: 0, side: 0,
  pitch: 0, yaw: 0, roll: 0,
  /** Both arms about the chest. `reach` takes them forward. */
  armsX: 0, armsY: 0, armsZ: 0, lift: 0, reach: 0,
  rightX: 0, rightY: 0, rightZ: 0, leftX: 0, leftY: 0, leftZ: 0,
  handRX: 0, handRY: 0, handLX: 0, handLY: 0,
  footRx: 0, footRy: 0, footRz: 0, footLx: 0, footLy: 0, footLz: 0,
  swayX: 0, swayZ: 0,
};
const still = { ...move };

/** He goes from `from` to `to` on his left in two short steps. `share` of the way is behind him. */
function sidestep(from: number, to: number, share: number): void {
  const m = move;
  const half = share < 0.5 ? 0 : 1;
  const a = lerp(from, to, half * 0.5);
  const b = lerp(from, to, half * 0.5 + 0.5);
  const f = share * 2 - half;
  // The foot on the side he goes to steps first, and the other one comes after it.
  const first = smoothstep(f, 0, 0.55);
  const second = smoothstep(f, 0.45, 1);
  const left = to > from ? first : second;
  const right = to > from ? second : first;
  m.x = lerp(a, b, smoothstep(f, 0, 1));
  m.footLx = lerp(a, b, left);
  m.footRx = lerp(a, b, right);
  m.footLy = 0.028 * Math.sin(left * Math.PI);
  m.footRy = 0.028 * Math.sin(right * Math.PI);
}

/** Set one figure for one moment. A pure function of `t`. */
function animate(f: Figure, t: number, strokes = t): void {
  f.lastT = t;
  const p = f.phase;
  const m = Object.assign(move, still);
  // He draws a breath faster than he lets it go (0.24-0.30 Hz, deterministic phase-staggered rate per figure).
  const breathHz = 0.24 + 0.06 * (0.5 + 0.5 * Math.sin(p * 3.17));
  const air = t * (breathHz * TAU) + p;
  const breath = Math.sin(air + 0.45 * Math.sin(air));
  m.lift = 0.011 * breath;
  m.swayX = drift(t, 0.8, p);
  m.swayZ = drift(t, 0.66, p + 2);
  // Subtle organic gaze micro-turns (~±5°-9° slow sine easing).
  m.yaw = 0.036 * drift(t, 0.31, p) + 0.108 * gaze(t, 5.3, p);
  m.pitch = 0.014 * drift(t, 0.43, p + 1) + 0.035 * gaze(t, 6.7, p + 3);
  m.roll = 0.014 * drift(t, 0.27, p + 4) - 0.12 * m.yaw;
  // His weight goes slowly from one foot to the other.
  m.tilt = 0.0055 * drift(t, 0.36, p);
  m.lean = 0.004 * drift(t, 0.29, p + 3);
  // Breathing lifts the arms a little.
  m.armsX = -0.006 * breath;
  let strideL = 0;
  let strideR = 0;

  switch (f.activity) {
    case 'incense_offering': {
      const pour = play(KETORES_POUR, t);
      m.bow = play(KETORES_BOW, t);
      m.armsX += play(KETORES_PAN, t);
      // He passes the pan over the altar from side to side and tips it, so that the live coals spread. Tamid 6:2.
      m.armsY = pour * 0.1 * Math.sin(t * 3.1);
      m.armsZ = pour * 0.14 * Math.sin(t * 3.1 + 1.1);
      m.pitch += play(KETORES_EYES, t);
      m.yaw *= 0.35;
      m.lean += 0.12 * m.bow;
      m.swayZ += 3 * m.bow;
      break;
    }
    case 'menorah_tending': {
      const turn = t / LAMP_SECONDS;
      const k = Math.floor(turn);
      const g = (turn - k) * LAMP_SECONDS;
      const before = lampAt(k - 1);
      const next = lampAt(k);
      const step = clamp(g / 1.3, 0, 1);
      sidestep(standFor(before), standFor(next), step);
      const lamp = lerp(before, next, smoothstep(step, 0, 1));
      const reach = 0.1231 * lamp + 0.1346;
      // He trims the wick with small strokes, lifts the tongs away, and then pours oil from the jug.
      const away = Math.max(1 - smoothstep(g, 0.5, 1.3), smoothstep(g, 2.2, 2.6) * (1 - 0.45 * smoothstep(g, 3.2, 3.8)));
      const trim = smoothstep(g, 1.2, 1.4) * (1 - smoothstep(g, 2.1, 2.3));
      const pour = smoothstep(g, 2.2, 2.8) * (1 - smoothstep(g, 3.5, LAMP_SECONDS));
      m.twist = 0.5 * reach;
      m.rightY = 0.65 * reach + 0.035 * trim * Math.sin(t * 7.4);
      m.rightX = -0.06 * Math.max(0, reach) - 0.2 * away + 0.026 * trim * Math.sin(t * 7.4 + 1);
      m.bow = 0.05 + 0.1 * Math.max(0, reach) - 0.05 * away + 0.07 * pour;
      m.handRX = 0.14 * trim * Math.sin(t * 7.4) - 0.16 * away;
      m.handRY = 0.16 * trim * Math.sin(t * 5.1);
      m.leftX = -0.42 * pour;
      m.leftY = -0.3 * pour;
      m.leftZ = 0.34 * pour;
      m.pitch += 0.03 - 0.12 * away * (1 - pour);
      m.yaw = -0.2 + 0.34 * reach + 0.12 * pour + m.yaw * 0.25;
      m.tilt += 0.02 * Math.sin(step * Math.PI) * Math.sign(next - before);
      m.swayX += 2.4 * Math.sin(step * Math.PI) * Math.sign(before - next);
      break;
    }
    case 'shulchan_service': {
      m.twist = play(TABLE_TURN, t);
      m.bow = play(TABLE_BOW, t);
      m.armsX += play(TABLE_LIFT, t);
      m.armsY = 0.25 * m.twist;
      m.yaw = m.yaw * 0.3 + 0.15 * m.twist;
      m.pitch -= 0.12 * (1 - m.bow / 0.26);
      m.tilt += 0.06 * m.twist;
      m.swayX -= 3 * m.twist;
      break;
    }
    case 'altar_fire':
      if (f.variant % 3 === 1) {
        // With the weight of his whole body he pushes the rake out and draws the coals in.
        const out = play(RAKE, t + p);
        const back = 1 - out;
        const across = 0.22 * gaze(t, 3.6, p * 0.1);
        m.bow = -0.05 + 0.34 * out;
        m.armsX += 0.02 - 0.33 * out - 0.05 * Math.sin(back * Math.PI);
        m.armsY = 0.35 * across;
        m.twist = across + 0.12 * out;
        m.reach = 0.05 * out;
        m.lean += 0.075 * out - 0.03;
        m.z = 0.04 * out;
        m.tilt += 0.035 * across;
        m.pitch -= 0.1 * out;
        m.yaw = m.yaw * 0.4 + 0.5 * across;
        m.swayZ += 3.2 * (out - 0.5);
      } else {
        m.bow = play(LOGS_BOW, t + p);
        m.armsX += play(LOGS_LIFT, t + p);
        m.lean += 0.11 * m.bow;
        m.twist = 0.12 * drift(t, 0.5, p);
        m.pitch += 0.1 * m.bow;
        m.yaw *= 0.5;
        m.tilt *= 2;
        m.swayZ += 4 * m.bow;
      }
      break;
    case 'ascending_ramp': {
      // The same steps wherever he is. RampWalk takes him along. His left foot moves while the right one carries him.
      const steps = (t * CLIMB_PACE) / ((2 * HALF_STRIDE * f.scale) / STANDS) + p;
      const left = treadAt(steps);
      strideL = left.forward;
      climb(f.skeleton.footL, f.skeleton.stand.left[0], left);
      const right = treadAt(steps + 0.5);
      strideR = right.forward;
      climb(f.skeleton.footR, f.skeleton.stand.right[0], right);
      const beat = steps * TAU;
      m.y = -0.01 + 0.011 * Math.cos(beat * 2 + 0.6);
      m.tilt = 0.016 * Math.sin(beat + 0.5);
      m.side = -0.022 * Math.sin(beat + 0.5);
      // Forward climb lean sits above the hips in Posture so the lower skirt hangs vertically instead of rotating into the shins.
      m.bow = 0.012 * Math.cos(beat * 2);
      m.twist = -0.06 * (strideL - strideR) * 0.5;
      m.pitch -= 0.07;
      m.yaw = m.yaw * 0.6 - m.twist * 0.7;
      if (f.joint) {
        m.armsX += -0.09 + 0.02 * Math.sin(beat * 2);
        m.armsY = -m.twist * 0.8;
      } else {
        m.rightX = -0.14 - 0.34 * strideL;
        m.leftX = -0.14 - 0.34 * strideR;
      }
      m.swayX = 1.2 * Math.sin(beat - 0.4);
      m.swayZ = 0.4 + 0.6 * Math.sin(beat * 2 - 0.5);
      break;
    }
    case 'kiyor_washing': {
      // Bent under the spout, he rubs each foot with the hand laid on it, so that hands and feet are washed together. Zevachim 19b.
      const up = play(WASH_RISE, t + p);
      const down = 1 - up;
      const rub = Math.sin(t * 6.2 + p);
      m.bow = -0.26 * up + 0.015 * down * rub;
      m.y = 0.04 * up;
      m.rightX = 0.1 * up + 0.075 * down * rub;
      m.leftX = 0.1 * up - 0.075 * down * rub;
      m.rightY = 0.2 * up + 0.05 * up * rub;
      m.leftY = -0.2 * up + 0.05 * up * rub;
      m.handRX = -0.35 * up + 0.16 * down * rub;
      m.handLX = -0.35 * up - 0.16 * down * rub;
      m.handRY = 0.25 * up * rub;
      m.handLY = 0.25 * up * rub;
      m.pitch = -0.12 * up + 0.04 * rub * down;
      m.yaw *= 0.5;
      m.tilt = m.lean = m.lift = 0;
      m.swayX *= 0.6;
      m.swayZ = m.swayZ * 0.5 + 0.8 * up;
      break;
    }
    case 'trumpet_blowing': {
      // The two blow as one. While the mouthpiece is on the lips, the head and the trumpet move as one piece.
      const down = play(TRUMPET_DOWN, t);
      const blast = play(TRUMPET_BLAST, t);
      const at = euclideanModulo(t, 15);
      const broken = at > 3.1 && at < 5.3 ? 0.5 + 0.5 * Math.sin(at * 17) : 1;
      m.lift = 0;
      m.bow = -0.015 - 0.07 * blast * (0.72 + 0.28 * broken) + 0.04 * down;
      m.lean += -0.012 * blast;
      m.armsX = 0.62 * down;
      m.reach = 0.045 * Math.sin(Math.min(1, down * 1.6) * Math.PI * 0.5);
      m.pitch = 0.1 * down;
      m.yaw *= down;
      m.roll *= down;
      m.side = 0.006 * drift(t, 0.5, p);
      break;
    }
    case 'gate_guard': {
      // Actively inspects the gate approach with his raised Mishmar watch torch-staff (Middos 1:1–2; Tamid 1:1).
      const sweep = gaze(t, 5.4, p);
      m.yaw = 0.06 * drift(t, 0.22, p) + 0.54 * sweep;
      m.twist = 0.26 * gaze(t - 0.3, 5.4, p);
      m.tilt = 0.016 * gaze(t, 8.2, p + 5);
      m.side = -0.022 * gaze(t, 8.2, p + 5);
      m.rightX = -0.12 - 0.07 * Math.sin(t * 1.15 + p);
      m.rightY = 0.12 * sweep;
      m.leftX = 0.04 * Math.sin(t * 0.9 + p);
      break;
    }
    case 'carrying_mizrak': {
      // Continuously stirs the sacred Mizrak bowl with gentle circular wrist/forearm motion so the blood never congeals (Yoma 43b; Pesachim 5:5).
      const stir = 0.45 + 0.55 * gesture(t, 6.2, p, 0.72);
      const steady = 0.018 * gaze(t, 5.8, p);
      m.armsX += -0.04 - 0.11 * stir + 0.055 * stir * Math.cos(t * 4.6 + p);
      m.armsY = 0.095 * stir * Math.sin(t * 4.6 + p);
      m.armsZ = 0.095 * stir * Math.sin(t * 4.6 + p + 0.7);
      m.twist = 0.04 * gaze(t, 5.8, p);
      m.bow = 0.03 + 0.065 * stir;
      m.yaw = m.yaw * 0.5 + 0.05 * gaze(t, 5.8, p);
      m.tilt = steady;
      break;
    }
    case 'levite_harp': {
      // The Levi'im play one song, so all keep one beat, and they sway together.
      const beat = t * 2.6 + 0.12 * Math.sin(p);
      const sweep = Math.sin(beat);
      const sway = Math.sin(beat * 0.5 + 0.5);
      if (f.variant === CYMBALIST) {
        // The cymbals meet on every second beat and ring apart.
        const ring = (1 - smoothstep(euclideanModulo(beat / TAU + 0.1, 1), 0, 0.14)) + smoothstep(euclideanModulo(beat / TAU + 0.1, 1), 0.82, 1);
        m.rightY = CLASH * ring - 0.1 * (1 - ring);
        m.leftY = -m.rightY;
        m.rightX = -0.24 * (1 - ring) * (0.6 + 0.4 * sway);
        m.leftX = -0.24 * (1 - ring) * (0.6 - 0.4 * sway);
        m.pitch += 0.05 * ring;
      } else {
        // The hand crosses the strings, and plucks on its way.
        const pluck = Math.max(0, Math.sin(beat * 4)) ** 2;
        m.rightY = 0.13 * sweep;
        m.rightX = 0.05 * Math.sin(beat * 2 + 0.6) - 0.02;
        m.handRY = 0.24 * sweep;
        m.handRX = 0.08 * Math.sin(beat * 2 + 0.6) + 0.34 * pluck;
      }
      // They sing as they play: the head lifts with each line.
      m.pitch += 0.035 * sweep - 0.11 * (0.5 + 0.5 * Math.sin(beat * 0.25 + p));
      m.yaw = m.yaw * 0.6 + 0.07 * sway;
      m.roll += 0.06 * sway;
      m.tilt = 0.024 * sway;
      m.side = 0.045 * sway;
      m.twist = 0.06 * Math.sin(beat * 0.5 - 0.3);
      m.swayX += 1.6 * Math.sin(beat * 0.5 - 0.6);
      break;
    }
    case 'viduy': {
      // The hands keep their weight on the head of the animal, and the man leans in over them.
      m.bow = play(VIDUY_BOW, t) + 0.016 * Math.sin(t * 2.9);
      m.pitch = play(VIDUY_HEAD, t) + 0.045 * Math.sin(t * 2.9 - 0.5) + 0.02 * drift(t, 0.4, p);
      m.yaw *= 0.3;
      m.lift = m.tilt = m.lean = 0;
      break;
    }
    case 'prayer': {
      const raise = play(PRAYER_ARMS, t) + 0.03 * drift(t, 0.9, p);
      const aboveTzitz = (f.garment === 'kohen_gadol' || f.garment === 'kohen_gadol_lavan')
        && f.birchasKohanimHeight === 'r_yehudah_above_tzitz';
      m.bow = play(PRAYER_BOW, t);
      m.pitch += play(PRAYER_HEAD, t);
      m.rightX = m.leftX = raise - (aboveTzitz ? 0.34 : 0);
      if (aboveTzitz) m.lift += 0.03;
      m.rightY = -0.45 * Math.max(0, -raise);
      m.leftY = -m.rightY;
      m.yaw *= 0.3;
      m.lean += 0.1 * m.bow;
      m.swayZ += 3 * m.bow;
      break;
    }
    case 'ketores_lifnim': {
      const over = play(CLOUD_POUR, t);
      const tip = play(CLOUD_TIP, t);
      m.bow = play(CLOUD_BOW, t);
      m.pitch += play(CLOUD_HEAD, t);
      // The pan stays level and low while he bends over it. The other hand brings the spoon above the coals.
      m.rightX = -0.9 * m.bow - 0.12 * over;
      m.rightY = 0.2 * over;
      m.leftX = -0.9 * m.bow - 0.3 * over;
      m.leftY = -0.44 * over - 0.03 * tip * Math.sin(t * 8);
      m.leftZ = 0.5 * tip;
      m.twist = -0.1 * over;
      m.yaw = m.yaw * 0.2 + 0.1 * over;
      m.swayZ += 3 * m.bow;
      break;
    }
    case 'sprinkling': {
      const count = Math.floor(strokes / SPRINKLE_SECONDS);
      m.yaw *= 0.2;
      if (count >= SPRINKLING.strokes) break;
      const dip = play(DIP, strokes);
      const flick = play(FLICK, strokes);
      const upward = count === 0;
      // Over the bowl, then a stroke up, or one down that is a little lower each time.
      m.rightY = 0.62 * dip;
      m.rightX = -0.1 * dip + (upward ? -0.42 * Math.max(0, flick) + 0.1 * Math.max(0, -flick) : 0.24 * flick + 0.018 * count * Math.max(0, flick));
      m.handRX = 0.95 * dip + (upward ? -0.6 * Math.max(0, flick) + 0.45 * Math.max(0, -flick) : 0.62 * flick);
      m.leftX = -0.16 * dip;
      m.leftY = -0.06 * dip;
      m.bow = 0.07 * dip + (upward ? -0.05 : 0.05) * Math.max(0, flick);
      m.twist = -0.1 * dip;
      m.pitch += 0.12 * dip - (upward ? 0.16 * Math.max(0, flick) : 0);
      break;
    }
    case 'birchas_kohanim': {
      // They move as one. The hands stay above the head until they bow.
      // For the Kohen Gadol (Sotah 38a), R' Yehudah raises hands +0.34 rad higher above the Tzitz vs. Rambam at Tzitz level.
      const bow = play(BLESSING_BOW, t);
      const sway = Math.sin(t * 0.97) * (1 - bow * 5);
      const aboveTzitz = (f.garment === 'kohen_gadol' || f.garment === 'kohen_gadol_lavan')
        && f.birchasKohanimHeight === 'r_yehudah_above_tzitz';
      m.side = 0.075 * sway;
      m.tilt = 0.022 * sway;
      m.twist = -0.12 * sway;
      m.bow = bow;
      m.rightX = m.leftX = -0.6 * bow + 0.03 * drift(t, 0.9, 1) - (aboveTzitz ? 0.34 : 0);
      if (aboveTzitz) m.lift += 0.03;
      m.rightY = -0.06 + 0.05 * Math.sin(t * 1.94);
      m.leftY = -m.rightY;
      m.pitch += 0.4 * bow;
      m.yaw *= 0.3;
      m.roll += 0.05 * sway;
      m.swayX += 2 * sway;
      break;
    }
  }

  // A viewer in front of him draws his eyes a little. His own wandering gaze gives way as the head turns. All zero without a viewer.
  const seen = f.track.weight;
  m.yaw = m.yaw * (1 - 0.85 * seen) + f.track.yaw;
  m.twist *= 1 - 0.85 * seen;
  m.pitch += f.track.pitch;

  const r = f.skeleton;
  r.eyes.scale.y = 1 - BLINK_DEPTH * blinkAt(t, f.blinkSeed);
  r.stance.rotation.set(m.lean, 0, m.tilt);
  r.stance.position.set(m.x, m.y, m.z);
  r.waist.rotation.set(m.bow, m.twist, m.side);
  r.head.rotation.set(f.headPitch + m.pitch, m.yaw, m.roll);
  if (f.activity === 'viduy') {
    // The arms stay where the hands lie, and do not bend with the trunk.
    r.arms.position.copy(r.chest).sub(r.waist.position).applyAxisAngle(X_AXIS, -m.bow).add(r.waist.position);
    r.arms.rotation.set(-m.bow, 0, 0);
  } else {
    r.arms.position.set(r.chest.x, r.chest.y + m.lift, r.chest.z + m.reach);
    r.arms.rotation.set(m.armsX, m.armsY, m.armsZ);
  }
  r.armR.rotation.set(m.rightX, m.rightY, m.rightZ);
  r.armL.rotation.set(m.leftX, m.leftY, m.leftZ);
  r.handR.rotation.set(m.handRX, m.handRY, 0);
  r.handL.rotation.set(m.handLX, m.handLY, 0);
  r.cloth[SWAY_X] = m.swayX;
  r.cloth[SWAY_Z] = m.swayZ;
  r.cloth[BREATH] = breath;
  if (f.activity === 'ascending_ramp') {
    r.cloth[STRIDE_L] = (strideL * HALF_STRIDE) / STRIDE_UNIT;
    r.cloth[STRIDE_R] = (strideR * HALF_STRIDE) / STRIDE_UNIT;
  } else {
    const { left, right } = r.stand;
    r.footL.position.set(left[0] + m.footLx, m.footLy, left[1] + m.footLz);
    r.footR.position.set(right[0] + m.footRx, m.footRy, right[1] + m.footRz);
  }
}

/** How far the sole goes up when the foot turns on its toes, or on its heel. Metres. */
export const toeLift = (pitch: number): number => (pitch > 0 ? 0.135 * Math.sin(pitch) : -0.06 * Math.sin(pitch));

/** Set a foot on a ramp that rises before him as the Kevesh does. */
function climb(foot: THREE.Object3D, side: number, { forward, up, pitch }: typeof tread): void {
  const z = forward * HALF_STRIDE + 0.012;
  foot.position.set(side, z * RAMP_SLOPE + 0.045 * up + toeLift(pitch), z);
  foot.rotation.x = pitch - RAMP_PITCH;
}

/** A way over the ground, measured out in even parts. Metres, with y up. */
export class Course {
  readonly length: number;
  private readonly count: number;
  private readonly samples: Float32Array;

  /** `line` is close enough together to be straight from point to point. A closed line ends where it begins. */
  constructor(line: readonly THREE.Vector3Like[], private readonly closed: boolean, smooth = 0.2) {
    const along = [0];
    for (let i = 1; i < line.length; i++) along.push(along[i - 1]! + Math.hypot(line[i]!.x - line[i - 1]!.x, line[i]!.z - line[i - 1]!.z));
    this.length = along[along.length - 1]!;
    const n = this.count = Math.max(2, Math.ceil(this.length / 0.05));
    const samples = this.samples = new Float32Array((n + 1) * 5);
    let k = 1;
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * this.length;
      while (k < line.length - 1 && along[k]! < s) k++;
      const f = along[k]! > along[k - 1]! ? clamp((s - along[k - 1]!) / (along[k]! - along[k - 1]!), 0, 1) : 1;
      const [a, b] = [line[k - 1]!, line[k]!];
      samples.set([lerp(a.x, b.x, f), lerp(a.y, b.y, f), lerp(a.z, b.z, f)], i * 5);
    }
    // He looks ahead a little, so that he comes round a corner in a curve.
    const w = Math.max(1, Math.round((smooth / this.length) * n));
    const index = (i: number): number => (closed ? euclideanModulo(i, n) : clamp(i, 0, n)) * 5;
    for (let i = 0; i <= n; i++) {
      const [a, b] = [index(i - w), index(i + w)];
      const [x, z] = [samples[b]! - samples[a]!, samples[b + 2]! - samples[a + 2]!];
      const l = Math.hypot(x, z) || 1;
      samples[i * 5 + 3] = x / l;
      samples[i * 5 + 4] = z / l;
    }
  }

  /** Where a walker is after this many metres. Returns the way he faces: 0 is +Z, and a quarter turn is +X. */
  at(distance: number, out: V3): number {
    const { samples, count } = this;
    const f = (this.closed ? euclideanModulo(distance / this.length, 1) : clamp(distance / this.length, 0, 1)) * count;
    const i = Math.min(count - 1, Math.floor(f));
    const g = f - i;
    const a = i * 5;
    const b = a + 5;
    out.set(lerp(samples[a]!, samples[b]!, g), lerp(samples[a + 1]!, samples[b + 1]!, g), lerp(samples[a + 2]!, samples[b + 2]!, g));
    return Math.atan2(lerp(samples[a + 3]!, samples[b + 3]!, g), lerp(samples[a + 4]!, samples[b + 4]!, g));
  }

  /** How far along the way the place nearest to (x, z) is. */
  nearest(x: number, z: number): number {
    let best = Infinity;
    let at = 0;
    for (let i = 0; i <= this.count; i++) {
      const d = (this.samples[i * 5]! - x) ** 2 + (this.samples[i * 5 + 2]! - z) ** 2;
      if (d < best) { best = d; at = i; }
    }
    return (at / this.count) * this.length;
  }
}

/** The way round a ramp: up on the right side, and down on the left. Zevachim 6:3. In metres, +Z up the ramp and +X to the left. */
export class RampRound {
  readonly course: Course;
  constructor(
    /** Length on the ground. */
    private readonly length: number,
    private readonly height: number,
    /** Distance of both ways from the middle. */
    lane: number,
    /** Depth of the turn at each end. */
    turn = amah(1.6),
  ) {
    const line: V3[] = [];
    const step = (x: number, z: number): void => { line.push(v3(x, this.ground(z), z)); };
    const [low, high] = [turn + amah(0.1), length - amah(0.1)];
    const rows = 160;
    for (let i = 0; i < rows; i++) step(-lane, lerp(low, high, i / rows));
    for (let i = 0; i < 48; i++) step(-lane * Math.cos((i / 48) * Math.PI), high + turn * Math.sin((i / 48) * Math.PI));
    for (let i = 0; i < rows; i++) step(lane, lerp(high, low, i / rows));
    for (let i = 0; i <= 48; i++) step(lane * Math.cos((i / 48) * Math.PI), low - turn * Math.sin((i / 48) * Math.PI));
    this.course = new Course(line, true);
  }

  /** Height of the stone, this far up the ramp. Beyond it is the level top of the altar. */
  ground(z: number): number { return this.height * clamp(z / this.length, 0, 1); }
}

/** Men who move about, by their group. */
const walkers = new WeakMap<THREE.Object3D, RampWalk>();
/** His box is renewed this often, and holds him until the next time. Whoever draws the shadows sees by it that he has moved. */
const BOX_SECONDS = 0.2;

/**
 * Takes a climber of `buildKohanim`, or a copy of him, up and down a ramp. The joints of a climber make his steps in
 * place, and this moves the man along at the pace of those steps, so his feet do not slide.
 *
 * His `position` and `rotation.y` stay those of his station, and can be changed at any time: the whole way goes with
 * them. Only the matrix of the group holds the place where he is now. In the same way the slope is in the matrices of
 * his feet and not in their positions, so that a copy of his joints on another ramp does not take it over.
 */
export class RampWalk {
  private readonly begin: number;
  private readonly footL: THREE.Object3D;
  private readonly footR: THREE.Object3D;
  private readonly waist: THREE.Object3D;
  private readonly home: V3;
  private readonly place = new THREE.Vector3();
  private readonly seen = new THREE.Vector4(NaN);
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private box = NaN;
  private last = 0;

  /** `left` and `up`: where his station is on the ramp, in metres to the left of its middle and from its foot. `upYawOffset`: added to `figure.rotation.y` to obtain the ramp's uphill yaw (e.g. `Math.PI` for stations facing downhill/south). */
  constructor(
    private readonly figure: THREE.Object3D,
    private readonly round: RampRound,
    left: number,
    up: number,
    private readonly upYawOffset = 0,
  ) {
    const joint = (name: string): THREE.Object3D => {
      const found = figure.getObjectByName(`joint: ${name}`);
      if (!found) throw new Error(`${figure.name} has no ${name}`);
      found.matrixAutoUpdate = false;
      return found;
    };
    this.footL = joint('foot L');
    this.footR = joint('foot R');
    this.waist = joint('waist');
    this.home = v3(left, round.ground(up), up);
    this.begin = round.course.nearest(left, up);
    figure.matrixAutoUpdate = false;
    walkers.set(figure, this);
  }

  /** Where he is at `t`, in the space of his parent. Returns his turn against the way up. */
  private go(t: number, out: V3): number {
    const way = this.round.course.at(this.begin + CLIMB_PACE * t, out);
    const upYaw = this.figure.rotation.y + this.upYawOffset;
    out.sub(this.home).applyAxisAngle(Y_AXIS, upYaw).add(this.figure.position);
    return way;
  }

  private setFoot(foot: THREE.Object3D, way: number, at: V3): void {
    const { x, y, z } = foot.position;
    const s = this.figure.scale.x;
    const sin = Math.sin(way);
    const cos = Math.cos(way);
    const up = at.z + (cos * z - sin * x) * s;
    const { round } = this;
    const rise = (round.ground(up + 0.06 * cos) - round.ground(up - 0.06 * cos)) / 0.12;
    this.turn.setFromAxisAngle(X_AXIS, foot.rotation.x + RAMP_PITCH - Math.atan(rise));
    this.place.set(x, y - z * RAMP_SLOPE + (round.ground(up) - at.y) / s, z);
    foot.matrix.compose(this.place, this.turn, foot.scale);
  }

  /** Call it after the joints are set for `t`. */
  update(t: number): void {
    const { figure, place, waist } = this;
    const { course } = this.round;
    this.last = t;
    const way = course.at(this.begin + CLIMB_PACE * t, spot);
    this.setFoot(this.footL, way, spot);
    this.setFoot(this.footR, way, spot);
    // Going down he holds himself upright.
    this.euler.copy(waist.rotation).x -= 0.07 * (1 - Math.cos(way));
    waist.matrix.compose(waist.position, this.turn.setFromEuler(this.euler), waist.scale);
    this.go(t, place);
    const upYaw = figure.rotation.y + this.upYawOffset;
    figure.matrix.compose(place, this.turn.setFromAxisAngle(Y_AXIS, upYaw + way), figure.scale);
    figure.matrixWorldNeedsUpdate = true;
    const { x, y, z } = figure.position;
    const box = Math.floor(t / BOX_SECONDS);
    const { seen } = this;
    if (box !== this.box || seen.x !== x || seen.y !== y || seen.z !== z || seen.w !== figure.rotation.y) this.measure();
  }

  /** The box of the man while he goes through this part of a second, with room for his arms. */
  measure(): void {
    const { figure, place } = this;
    this.box = Math.floor(this.last / BOX_SECONDS);
    this.seen.set(figure.position.x, figure.position.y, figure.position.z, figure.rotation.y);
    this.go((this.box + 0.5) * BOX_SECONDS, place);
    if (figure.parent) place.applyMatrix4(figure.parent.matrixWorld);
    const box = (figure.userData.worldBounds ??= new THREE.Box3()) as THREE.Box3;
    const s = figure.scale.x;
    box.min.set(place.x - 0.95 * s, place.y - 0.35 * s, place.z - 0.95 * s);
    box.max.set(place.x + 0.95 * s, place.y + 2.2 * s, place.z + 0.95 * s);
  }
}
const spot = new THREE.Vector3();
const X_AXIS = v3(1, 0, 0);
const Y_AXIS = v3(0, 1, 0);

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
  shadowMid?: GarmentMesh;
  finest: number;
  sculptedHeadActive?: boolean;
}

function assemble(workshop: FigureWorkshop, role: Role, variant: number, look: Look, height: number, phase: number, batch?: Sculptor, blinkSeed = phase): StationFigure {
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
      for (const name of Object.values(MEIL_CUTS)) {
        const cut = new THREE.Group();
        cut.name = name;
        cut.visible = name === MEIL_CUTS.rambam_split;
        slot.add(cut);
      }
    }
    workshop.fill(slot, far, shadow, look, skeleton);
    slot.visible = detail === FAR;
    lod.addLevel(slot, distance);
  }
  figure.add(lod, skeleton.root);
  const spec = poseFor(role.activity, role.garment, variant);
  const motion: Figure = {
    garment: role.garment, activity: role.activity, variant, skeleton, phase, headPitch: spec.headPitch, joint: spec.joint, scale: height / MODEL_HEIGHT,
    blinkSeed, track: { yaw: 0, pitch: 0, weight: 0, t: -Infinity },
    birchasKohanimHeight: 'rambam_below_tzitz',
    lastT: 0,
  };
  figureMotions.set(figure, motion);
  return { figure, motion, lod, role, variant, look, shadow, finest: FAR.tier };
}

/** Fill coarsest first. Every finer slot remains usable while its own geometry is on the way. */
function hydrate(workshop: FigureWorkshop, station: StationFigure, target: number, parts?: readonly Piece[]): void {
  const { role, variant, look, motion, lod, shadow } = station;
  for (let i = station.finest - 1; i >= target; i--) {
    const detail = LEVELS[i]![0];
    const level = workshop.level(workshop.job(role, variant, look, detail), look, motion.skeleton, parts);
    const midShadow = detail === MID ? level.find((g) => g.material === 'shadow') : undefined;
    if (midShadow) station.shadowMid = midShadow;
    const renderParts = midShadow ? level.filter((g) => g.material !== 'shadow') : level;
    // In a synchronous jump skip the fallback copies that the next iteration would replace.
    const last = i === target ? 0 : i;
    for (let k = i; k >= last; k--) {
      const activeShadow = k <= 1 && station.shadowMid ? station.shadowMid : shadow;
      workshop.fill(lod.levels[k]!.object, renderParts, activeShadow, look, motion.skeleton);
    }
  }
  station.finest = target;
  updateFigureBounds(station.figure);
}

const gadolLook = (wardrobe: Wardrobe): Look => ({ scan: 'gadol', skin: wardrobe.skin.gadol[0]!, beard: 'gadol', build: [1, 1, 1] });

/** Measure the box that the culling and the pointer use. Call it again after a figure has moved. A man on the ramp renews his own. */
export function updateFigureBounds(figure: THREE.Object3D): void {
  figure.updateWorldMatrix(true, true);
  const walker = walkers.get(figure);
  if (walker) return walker.measure();
  // The culling keeps a reference to the box, so it is changed in place.
  const box = (figure.userData.worldBounds ??= new THREE.Box3()) as THREE.Box3;
  box.setFromObject(figure).expandByScalar(0.3);
  if (figure.userData.activity === 'menorah_tending') {
    // He goes from one end of the lamps to the other, and can be anywhere on the way now.
    const way = standFor(6) - standFor(0);
    box.expandByVector(new THREE.Vector3(way * Math.abs(Math.cos(figure.rotation.y)), 0, way * Math.abs(Math.sin(figure.rotation.y))));
  }
}

// Menachos 36b, Rambam Hilchos Tefillin 4:10. A later LOD upgrade inherits both controllers’ decisions.
function tefillinAllowed(node: THREE.Object3D | null): boolean {
  for (; node; node = node.parent) {
    if (node.userData.sequenceHidesTefillin || node.userData.festivalHidesTefillin) return false;
  }
  return true;
}

export function setKohenGadolTefillinVisible(root: THREE.Object3D, visible: boolean, source: 'sequence' | 'festival' = 'sequence'): void {
  const key = source === 'festival' ? 'festivalHidesTefillin' : 'sequenceHidesTefillin';
  if (Boolean(root.userData[key]) === !visible) return;
  root.userData[key] = !visible;
  root.traverse((node) => {
    if (node.userData.isKohenGadolTefillin) node.visible = tefillinAllowed(node);
  });
}

/**
 * The same Kohen Gadol as in the Heichal, for another place and time: the sculpted head, beard, hands
 * and feet are shared. `bigdei_zahav` has the eight golden garments. `bigdei_lavan` has the four
 * white ones alone: Kesones, Avnet and Mitznefes of bleached linen, over the breeches.
 * Feet on y = 0, forward = +Z. Place and turn `group`, then call `updateFigureBounds`.
 */
export function createKohenGadolFigure(
  materials: MaterialLibrary,
  skinMaps: PhotorealisticSkinMaps,
  mode: 'bigdei_zahav' | 'bigdei_lavan',
  pose: Pose = 'incense_offering',
  options?: {
    immediate?: boolean;
    tefillinVisible?: boolean;
    onHydrated?: (figure: THREE.Group, tier?: number) => void;
    meilCut?: MeilCutOption;
    avnet?: AvnetOption;
    argaman?: ArgamanOption;
    techeilesHue?: TecheilesOption;
    meilBellsPlacement?: MeilBellsPlacementOption;
    tzitzLines?: TzitzLinesOption;
    tzitzCords?: TzitzCordsOption;
    choshenUrimMode?: ChoshenUrimModeOption;
    choshenPouchCutaway?: ChoshenPouchOption;
    kinnorStringsEra?: KinnorStringsOption;
    ephodSilhouette?: EphodSilhouetteOption;
    machtahGoldHue?: MachtahGoldHueOption;
    birchasKohanimHeight?: BirchasKohanimHeightOption;
    terumasHaDeshenGarments?: TerumasHaDeshenGarmentsOption;
    bigdeiLavanGrade?: BigdeiLavanGradeOption;
    chalilPlayersIdentity?: ChalilPlayersOption;
    ikkarShirahFocus?: IkkarShirahOption;
  },
): BuiltKohanim {
  const { wardrobe, workshop } = workshopFor(materials, skinMaps);
  const garment: Garb = mode === 'bigdei_zahav' ? 'kohen_gadol' : 'kohen_gadol_lavan';
  // Variant 1 of the altar fire holds the rake. All other poses of his have one form.
  const variant = pose === 'altar_fire' ? 1 : 0;
  const look = gadolLook(wardrobe);
  const role: Role = { garment, activity: pose };
  // Every Kohen Gadol has phase 0, so his blink is seeded from his garments and his pose.
  const blinkSeed = [...`${mode}|${pose}`].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 9973, 7) / 97;
  const station = assemble(workshop, role, variant, look, KOHEN_GADOL_HEIGHT, 0, undefined, blinkSeed);
  const { figure, motion } = station;
  if (options?.tefillinVisible === false) setKohenGadolTefillinVisible(figure, false);
  figure.name = `kohen_gadol_${mode}_${pose}`;
  figure.userData.kohenGadolMats = {
    techeiles: wardrobe.techeiles,
    avnet: wardrobe.avnet,
    lavan: wardrobe.lavan,
    ephod: wardrobe.ephod,
    wool: wardrobe.wool,
    choshen: wardrobe.choshen,
    gem: wardrobe.gem,
    machtahGold: wardrobe.props.machtahGold,
    get tzitz() { return mode === 'bigdei_zahav' ? wardrobe.tzitz : undefined; },
  };
  const shittahOpts: KohenGadolShittahOptions = {
    meilCut: options?.meilCut ?? 'rambam_split',
    avnet: options?.avnet ?? 'rambam_shaatnez',
    argaman: options?.argaman ?? 'rambam_crimson',
    techeilesHue: options?.techeilesHue ?? 'murex_sky',
    meilBellsPlacement: options?.meilBellsPlacement ?? 'between_pomegranates',
    tzitzLines: options?.tzitzLines,
    tzitzCords: options?.tzitzCords ?? 'three_cords',
    choshenUrimMode: options?.choshenUrimMode,
    choshenPouchCutaway: options?.choshenPouchCutaway ?? 'closed_breastplate',
    kinnorStringsEra: options?.kinnorStringsEra,
    ephodSilhouette: options?.ephodSilhouette ?? 'rashi_apron',
    machtahGoldHue: options?.machtahGoldHue ?? 'zahav_yarok_daily',
    birchasKohanimHeight: options?.birchasKohanimHeight ?? 'rambam_below_tzitz',
    terumasHaDeshenGarments: options?.terumasHaDeshenGarments,
    bigdeiLavanGrade: options?.bigdeiLavanGrade,
    chalilPlayersIdentity: options?.chalilPlayersIdentity,
    ikkarShirahFocus: options?.ikkarShirahFocus,
  };
  tagSource(figure, 'kohen_gadol');
  figure.userData.station = 'gadol';
  figure.userData.activity = pose;
  figure.userData.garment = garment;
  figure.userData.personKey = 'kohen:gadol';
  figure.userData.birchasKohanimHeight = shittahOpts.birchasKohanimHeight;
  const allCached = workshop.has(workshop.key(role, variant, look, HERO))
    && workshop.has(workshop.key(role, variant, look, NEAR))
    && workshop.has(workshop.key(role, variant, look, MID));
  let asyncWorker: Worker | undefined;
  let disposed = false;
  const applyAndNotify = (tier?: number): void => {
    applyKohenGadolShittah(figure, shittahOpts);
    options?.onHydrated?.(figure, tier);
    figure.dispatchEvent({ type: 'visibility-refresh' } as never);
  };
  if (options?.immediate === true || !workshop.createWorker || allCached) {
    hydrate(workshop, station, HERO.tier);
    applyKohenGadolShittah(figure, shittahOpts);
  } else {
    // Hydrate MID synchronously so shadow proxies & MEIL_HEMS groups exist immediately,
    // then upgrade NEAR -> HERO off the main thread via the sculpting worker.
    hydrate(workshop, station, MID.tier);
    applyKohenGadolShittah(figure, shittahOpts);
    const launchNext = (): void => {
      if (disposed || station.finest <= HERO.tier) {
        asyncWorker?.terminate();
        asyncWorker = undefined;
        return;
      }
      const nextDetail = LEVELS[station.finest - 1]![0];
      if (workshop.has(workshop.key(role, variant, look, nextDetail))) {
        hydrate(workshop, station, nextDetail.tier);
        applyAndNotify(nextDetail.tier);
        launchNext();
        return;
      }
      try {
        if (!asyncWorker) asyncWorker = workshop.createWorker!();
        asyncWorker.onerror = () => {
          asyncWorker?.terminate();
          asyncWorker = undefined;
          if (!disposed) {
            hydrate(workshop, station, HERO.tier);
            applyAndNotify(HERO.tier);
          }
        };
        asyncWorker.onmessage = ({ data }: MessageEvent<PackedPiece[]>) => {
          if (disposed) return;
          hydrate(workshop, station, nextDetail.tier, data.map(unpackPiece));
          applyAndNotify(nextDetail.tier);
          launchNext();
        };
        asyncWorker.postMessage(workshop.job(role, variant, look, nextDetail));
      } catch {
        asyncWorker?.terminate();
        asyncWorker = undefined;
        if (!disposed) {
          hydrate(workshop, station, HERO.tier);
          applyAndNotify(HERO.tier);
        }
      }
    };
    launchNext();
  }
  // The Kohen Gadol serves in the Heichal and the Kodesh HaKodashim, or at the Yom Kippur Avodah: his head never turns to a visitor.
  const update = (elapsed: number): void => animate(motion, elapsed);
  const dispose = (): void => {
    disposed = true;
    figureMotions.delete(figure);
    asyncWorker?.terminate();
    asyncWorker = undefined;
  };
  update(0);
  if (pose !== 'sprinkling') return { group: figure, update, dispose };
  const hand = figure.getObjectByName('joint: hand R')!;
  return {
    group: figure, update, dispose,
    sprinkle: (elapsed, clock) => animate(motion, elapsed, clock),
    fingertip: (out) => { hand.updateWorldMatrix(true, false); return out.copy(FOREFINGER_TIP).applyMatrix4(hand.matrixWorld); },
  };
}

/**
 * Standing Kohanim who may turn their heads to a visitor. Only the guard of the court waits idle and looks about him.
 * Everyone else is at his Avodah, with his eyes on it.
 */
const WELCOMING: ReadonlySet<Pose> = new Set<Pose>(['gate_guard']);
/**
 * Never turn the head: Ketores, the blessing of the Kohanim, the table and the Menorah are done with the mind on the Avodah, and so are
 * the washing, the offering of the Korban, the trumpet at the lips, the confession, the prayer, the Yom Kippur Avodah and the climb.
 */
const SOLEMN: ReadonlySet<Pose> = new Set<Pose>([
  'incense_offering', 'birchas_kohanim', 'shulchan_service', 'menorah_tending', 'altar_fire', 'ascending_ramp', 'kiyor_washing',
  'trumpet_blowing', 'carrying_mizrak', 'levite_harp', 'viduy', 'prayer', 'ketores_lifnim', 'sprinkling', 'hands_lowered',
]);
/** The head turns this far at most, in radians, and rises or falls this far at most. */
const LOOK_YAW = 0.26;
const LOOK_PITCH = 0.1;
const trackInverse = new THREE.Matrix4();
const trackFrom = new THREE.Vector3();
const trackHead = new THREE.Vector3();

/**
 * Turn the head of a standing, idle Kohen a little towards a viewer 1.8–7.5 m away and in front of him. The turn is damped, so it
 * is the same on every frame and never flickers. With no viewer, the turn eases back to nothing. Call it before `animate`.
 */
function trackViewer(station: StationFigure, t: number, viewer: V3 | undefined): void {
  const { activity, track } = station.motion;
  if (!WELCOMING.has(activity) || SOLEMN.has(activity)) return;
  // A jump back in time, or the same moment twice, must not move the head.
  const dt = clamp(t - track.t, 0, 0.1);
  track.t = t;
  let yaw = 0;
  let pitch = 0;
  let weight = 0;
  const { figure } = station;
  if (viewer && figure.visible) {
    // Last frame's matrix is near enough. The head is 1.6 m or so above his feet, in the space of the model.
    trackInverse.copy(figure.matrixWorld).invert();
    trackFrom.copy(viewer).applyMatrix4(trackInverse);
    const headY = NECK_PIVOT_Y + EYE_ABOVE_PIVOT;
    trackHead.set(0, headY, 0).applyMatrix4(figure.matrixWorld);
    const metres = viewer.distanceTo(trackHead);
    const dy = trackFrom.y - headY;
    const across = Math.hypot(trackFrom.x, trackFrom.z);
    const ahead = across > 1e-6 ? trackFrom.z / Math.hypot(across, dy) : 0;
    weight = smoothstep(metres, 1.5, 1.8) * (1 - smoothstep(metres, 7, 7.5)) * smoothstep(ahead, 0.25, 0.45);
    // Positive yaw turns the face from +Z towards +X, and a positive pitch looks down.
    yaw = clamp(Math.atan2(trackFrom.x, trackFrom.z), -LOOK_YAW, LOOK_YAW) * weight;
    pitch = clamp(Math.atan2(-dy, across), -LOOK_PITCH, LOOK_PITCH) * weight;
  }
  const k = 1 - Math.exp(-4.5 * dt);
  track.yaw += (yaw - track.yaw) * k;
  track.pitch += (pitch - track.pitch) * k;
  track.weight += (weight - track.weight) * k;
}

interface StationCast extends BuiltKohanim {
  readonly userData?: Record<string, unknown>;
  /** `tier` is the detail level just installed (0 = HERO, 1 = NEAR, ...). One-argument callers stay valid. */
  onHydrated?: (figure: THREE.Group, tier?: number) => void;
  createWorker?: () => Worker;
  setQuality(quality: QualityPreset): void;
  updateSubset(elapsed: number, needed?: ReadonlySet<string>, viewerWorldPos?: THREE.Vector3): void;
  updateForCamera(camera: THREE.Camera, options?: { immediate?: boolean }): void;
  hydrateAtCamera(camera: THREE.Camera): void;
  hydrateStations(names: readonly string[], targetTier?: number): void;
  hydrateAll(): void;
  /**
   * Show only the stations whose Avodah is performed at `hour` (24-hour solar clock), or every station when
   * `bypassGating` is true (guided tours, chapters, sequences, festivals). Never called: every station stays shown.
   */
  setAvodahSchedule(hour: number, bypassGating: boolean, sunsetHour?: number): void;
  /** Toggle garment Shittah visuals (Avnet, Me'il split, Argaman hue, Tzitz lines, Choshen Urim mode) live with zero rebuild. */
  setGarmentShittah?(opts: GarmentShittahOptions): void;
}

const KOHANIM_LOD_SCALE: Record<QualityPreset, number> = {
  ultra_low: 0.6,
  low: 0.75,
  medium: 1.0,
  high: 1.65,
  ultra: 2.8,
};

/**
 * Each figure is a child of the group, named after its station: 'gadol', 'ramp-0'… Its detail levels
 * are in a child called 'body', apart from the lamp light that falls on the Kohen Gadol.
 */
export function buildKohanim(materials: MaterialLibrary, skinMaps: PhotorealisticSkinMaps): StationCast {
  return drain(buildKohanimSteps(materials, skinMaps));
}

/** The same figures, built one man at a time. */
export function* buildKohanimSteps(materials: MaterialLibrary, skinMaps: PhotorealisticSkinMaps): Steps<StationCast> {
  const group = new THREE.Group();
  group.name = 'Kohanim and Leviim';
  const { wardrobe, workshop } = workshopFor(materials, skinMaps);
  yield;
  const figures: StationFigure[] = [];
  const sculptedHeads = createSculptedHeadManager();
  const seen = new Map<Activity, number>();
  const beards = ['full', 'medium', 'fullRound', 'short', 'patriarch', 'medium', 'trimmed'] as const;
  const syncProcHeadVis = (station: StationFigure): void => {
    const isHydratedLod = station.finest < FAR.tier && station.lod.visible;
    const skull = station.motion.skeleton.root.getObjectByName('joint: skull');
    const activity = station.figure.userData.activity as Activity | undefined;
    const stationId = String(station.figure.userData.station ?? station.figure.name ?? '').toLowerCase();
    const isAltarAshWorker = station.role.garment === 'kohen_hedyot'
      && (activity === 'altar_fire' || /terumas|altar|deshen|ember|ash/.test(stationId));
    const twoWornLinen = station.figure.userData.terumasHaDeshenGarments === 'two_worn_linen';
    if (skull) {
      for (const ch of skull.children) {
        if (ch.name.startsWith('sculpted-head-')) {
          ch.visible = isHydratedLod;
          if (isAltarAshWorker) {
            const hw = ch.getObjectByName('sculpted-hw-headwear_migbaat_sculpt');
            if (hw) hw.visible = !twoWornLinen;
          }
        }
      }
    }
    const hideProc = Boolean(station.sculptedHeadActive) && isHydratedLod;
    station.lod.traverse((obj) => {
      if (obj.userData.isProceduralHead) {
        if (isAltarAshWorker && obj.name === 'Migbaas' && twoWornLinen) obj.visible = false;
        else obj.visible = !hideProc;
      }
    });
  };
  const hairRgbForKohen = (look: Look): readonly [number, number, number] => {
    if (look.scan === 'gadol') return [0.42, 0.40, 0.38];
    switch (look.hair ?? 0) {
      case 1: return [0.04, 0.032, 0.028];
      case 2: return [0.08, 0.05, 0.032];
      case 3: return [0.18, 0.095, 0.048];
      case 4: return [0.24, 0.09, 0.042];
      case 5: return [0.32, 0.30, 0.27];
      default: return look.scan === 'elderSage' ? [0.36, 0.34, 0.31] : [0.075, 0.048, 0.032];
    }
  };
  const beardAssetForKohen = (beard: string): string => {
    switch (beard) {
      case 'gadol':
      case 'patriarch': return 'beard_long_sculpt';
      case 'fullRound': return 'beard_chassidic_sculpt';
      case 'full': return 'beard_full_sculpt';
      case 'medium': return 'beard_sephardi_sculpt';
      default: return 'beard_neat_sculpt';
    }
  };
  const skinForKohen = (scan: ScanName): SculptedHeadSkin => {
    if (scan === 'gadol') return 'gadol';
    if (scan === 'teimaniEthiopian') return 'teimani';
    if (scan === 'sephardi') return 'sephardi';
    if (scan === 'elderSage') return 'elder';
    return 'kohen';
  };

  // Reuse the common faces and garments within the FAR pass, then let all
  // intermediate parts go. Neither the workshop nor the cast retains this batch.
  const farBatch = new Sculptor();
  const climbers: { id: string; walker: RampWalk }[] = [];
  let gadolGlow: { light: THREE.PointLight; figure: THREE.Object3D } | null = null;
  const kevesh = new RampRound(amah(KEVESH.foot[2] - KEVESH.head[2]), amah(KEVESH.head[1] - KEVESH.foot[1]), amah(3));
  for (const [index, station] of KOHANIM_STATIONS.entries()) {
    const variant = seen.get(station.activity) ?? 0;
    seen.set(station.activity, variant + 1);
    const gadol = station.garment === 'kohen_gadol';
    const scanPool: readonly ScanName[] = ['kohen', 'young', 'sephardi', 'ashkenazi', 'elderSage', 'teimaniEthiopian'];
    const isSenior = station.activity === 'birchas_kohanim' || station.activity === 'incense_offering' || (station.activity === 'altar_fire' && index % 3 === 2);
    const scan: ScanName = gadol ? 'gadol' : isSenior ? 'elderSage' : scanPool[index % scanPool.length]!;
    const tones = wardrobe.skin[scan];
    const trait = randomFrom(index * 31 + 7);
    // Each man has his own skin and hair, fixed by his station alone. Stepping by 5 over 6 tones never gives neighbours the same one.
    const hairs = HAIR_CHOICES[scan];
    const chosenBeard = isSenior ? (index % 2 === 0 ? 'patriarch' : 'fullRound') : beards[index % beards.length]!;
    const look: Look = gadol ? gadolLook(wardrobe) : {
      scan,
      skin: tones[(Math.floor(index / 2) * 5 + (index >> 3)) % tones.length]!,
      hair: hairs[Math.floor(randomFrom(index * 43 + 19)() * hairs.length)]!,
      beard: chosenBeard,
      build: station.activity === 'trumpet_blowing' ? [1, 1, 1] : [0.955 + 0.09 * trait(), 0.975 + 0.055 * trait(), 0.97 + 0.07 * trait()],
    };

    const own = randomFrom(index + 101)();
    const height = gadol ? KOHEN_GADOL_HEIGHT : KOHEN_HEIGHT * (0.965 + 0.075 * own);
    const built = assemble(workshop, station, variant, look, height, index * 2.399963, farBatch);
    figures.push(built);
    const { figure } = built;
    figure.name = station.id;
    figure.userData = {
      station: station.id,
      activity: station.activity,
      garment: station.garment,
      personKey: `kohen:${station.id}`,
      birchasKohanimHeight: 'rambam_below_tzitz',
      terumasHaDeshenGarments: 'four_bigdei_kehunah',
    };
    tagSource(figure, gadol ? 'kohen_gadol' : FIGURE_SOURCES[station.activity] ?? (station.garment === 'levi' ? 'leviim_choir' : 'kohen_hedyot'));
    figure.position.set(...meters(station.position));
    figure.userData.basePosition = figure.position.clone();
    figure.rotation.y = station.facing;
    if (station.activity === 'ascending_ramp') {
      // RampRound's +Z is uphill (north on South Ramp, west on East Ramp) and +X is left (west on South Ramp).
      // Stations facing downhill (south = 0) add Math.PI so upYaw always points uphill across South & East ramps.
      const upYawOffset = station.facing === 0 ? Math.PI : 0;
      climbers.push({ id: station.id, walker: new RampWalk(figure, kevesh, -amah(station.position[0]), amah(KEVESH.foot[2] - station.position[2]), upYawOffset) });
    }
    if (gadol) {
      // The doors are behind him. The lamps of the Menorah, ahead on his left, light his face and the Choshen.
      // Attach to `group` rather than `figure` so hiding the figure never drops NUM_POINT_LIGHTS from 6 -> 5.
      const glow = new THREE.PointLight(MENORAH_GLOW.color, MENORAH_GLOW.power, MENORAH_GLOW.reach, 2);
      glow.name = 'fill light: Menorah on the Kohen Gadol';
      const cosY = Math.cos(station.facing);
      const sinY = Math.sin(station.facing);
      const [lx, ly, lz] = MENORAH_GLOW.at;
      glow.position.set(
        figure.position.x + lx * cosY + lz * sinY,
        figure.position.y + ly,
        figure.position.z - lx * sinY + lz * cosY,
      );
      group.add(glow);
      gadolGlow = { light: glow, figure };
    }
    group.add(figure);
    const skullBone = built.motion.skeleton.root.getObjectByName('joint: skull');
    if (skullBone) {
      const roleTag = gadol ? 'kohen_gadol' : station.garment === 'levi' ? 'levi' : 'kohen';
      const hwName = gadol || (station.garment as string) === 'kohen_gadol_lavan'
        ? 'headwear_mitznefes_sculpt'
        : station.garment === 'levi'
          ? 'headwear_turban_sculpt'
          : 'headwear_migbaat_sculpt';
      sculptedHeads.register({
        parent: skullBone,
        model: 'human_head_male_sculpt',
        role: roleTag,
        skin: skinForKohen(look.scan),
        beard: beardAssetForKohen(look.beard),
        headwear: hwName,
        hairRgb: hairRgbForKohen(look),
        offset: gadol ? [0, -0.039, -0.010] : [0, -0.039, 0.002],
        ...(gadol ? { skullScale: [1.0, 1.0, 0.94] as const, headwearFit: GADOL_SCULPTED_MITZNEFES_FIT } : {}),
        scale: 1.0,
        seed: index * 17.3 + 1.1,
        isSpeaker: station.activity === 'birchas_kohanim' || station.activity === 'levite_harp',
        onActiveChange(active) {
          built.sculptedHeadActive = active;
          syncProcHeadVis(built);
        },
      });
    }
    yield;
  }

  let gadolBody: THREE.Object3D | undefined;
  const syncGadolGlow = (): void => {
    if (!gadolGlow) return;
    // Found once. Looked up again only if that child has left the figure.
    if (gadolBody?.parent !== gadolGlow.figure) gadolBody = gadolGlow.figure.children.find((o) => o.name === 'body');
    const body = gadolBody;
    const active = gadolGlow.figure.visible && (!body || body.visible);
    gadolGlow.light.intensity = active ? MENORAH_GLOW.power : 0;
  };

  // Single instanced soft radial ground contact shadow layer covering all Kohanim & Leviim in 1 draw call.
  const shadowGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const shadowSize = 64;
  const shadowPx = new Uint8Array(shadowSize * shadowSize * 4);
  for (let y = 0; y < shadowSize; y++) {
    const ny = (y + 0.5) / shadowSize * 2 - 1;
    for (let x = 0; x < shadowSize; x++) {
      const nx = (x + 0.5) / shadowSize * 2 - 1;
      const d = Math.min(1, Math.hypot(nx, ny));
      const f = 1 - d * d;
      const o = (y * shadowSize + x) * 4;
      shadowPx[o] = 16; shadowPx[o + 1] = 12; shadowPx[o + 2] = 8;
      shadowPx[o + 3] = Math.round(Math.max(0, f * f) * 255);
    }
  }
  const shadowTex = typeof document !== 'undefined'
    ? (() => {
      const c = document.createElement('canvas');
      c.width = c.height = shadowSize;
      c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(shadowPx), shadowSize, shadowSize), 0, 0);
      return new THREE.CanvasTexture(c);
    })()
    : new THREE.DataTexture(shadowPx, shadowSize, shadowSize, THREE.RGBAFormat);
  shadowTex.wrapS = shadowTex.wrapT = THREE.ClampToEdgeWrapping;
  shadowTex.needsUpdate = true;
  const shadowMat = new THREE.MeshBasicMaterial({
    name: 'kohanim-contact-shadow',
    map: shadowTex,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.FrontSide,
  });
  const contactShadows = new THREE.InstancedMesh(shadowGeo, shadowMat, figures.length);
  contactShadows.name = 'kohanim-contact-shadows';
  contactShadows.castShadow = false;
  contactShadows.receiveShadow = false;
  contactShadows.frustumCulled = false;
  contactShadows.renderOrder = 1;
  const shadowMat4 = new THREE.Matrix4();
  const shadowPos = new THREE.Vector3();
  const shadowQuat = new THREE.Quaternion();
  const shadowScale = new THREE.Vector3();
  const shadowUp = new THREE.Vector3(0, 1, 0);
  // The last placement written for each figure: x, y, z, his turn, and 1 when he is shown. NaN makes the first write happen.
  const shadowSeen = new Float64Array(figures.length * 5).fill(NaN);
  const syncContactShadows = (): void => {
    let moved = false;
    for (let i = 0; i < figures.length; i++) {
      const fig = figures[i]!.figure;
      const o = i * 5;
      const shown = fig.visible ? 1 : 0;
      const { x, y, z } = fig.position;
      const turn = fig.rotation.y;
      // A hidden figure has one placement only, so where he stands does not matter until he is shown again.
      if (shadowSeen[o + 4] === shown
        && (!shown || (shadowSeen[o] === x && shadowSeen[o + 1] === y && shadowSeen[o + 2] === z && shadowSeen[o + 3] === turn))) continue;
      shadowSeen[o] = x;
      shadowSeen[o + 1] = y;
      shadowSeen[o + 2] = z;
      shadowSeen[o + 3] = turn;
      shadowSeen[o + 4] = shown;
      if (!shown) {
        shadowMat4.makeScale(0, 0, 0);
      } else {
        shadowPos.set(x, y + 0.015, z);
        shadowQuat.setFromAxisAngle(shadowUp, turn);
        shadowScale.set(0.32, 1, 0.26);
        shadowMat4.compose(shadowPos, shadowQuat, shadowScale);
      }
      contactShadows.setMatrixAt(i, shadowMat4);
      moved = true;
    }
    // Nearly every station stands still, so most frames upload nothing.
    if (moved) contactShadows.instanceMatrix.needsUpdate = true;
  };
  syncContactShadows();
  group.add(contactShadows);

  const isGroupHierarchyVisible = (): boolean => {
    for (let o: THREE.Object3D | null = group; o; o = o.parent) {
      if (!o.visible) return false;
    }
    return true;
  };

  /** Stations whose Avodah is not performed at the hour of the schedule. Empty when the schedule is bypassed. */
  const dormant = new Set<string>();
  group.userData.dormantStations = dormant;

  // A station in the distant batch is drawn from vertices that were baked once, and its own meshes are hidden, so its
  // joints are not seen. Its pose is skipped and `poseStale` is set. `refreshPose` poses him again before any of his own
  // meshes is drawn: when his LOD chooses a nearer level (for any camera), and before a hydration measures him.
  const poseStale = new Uint8Array(figures.length);
  let poseClock = 0;
  /** For each figure, its place in the distant batch, or -1. Filled when the batch is built, further down. */
  let batchSlotOf: Int16Array | undefined;
  let batchFlags: Uint8Array | undefined;
  const refreshPose = (i: number): boolean => {
    if (poseStale[i] !== 1) return false;
    poseStale[i] = 0;
    const { motion } = figures[i]!;
    const { track } = motion;
    if (track.t > -Infinity) {
      // Nobody stood near him while he was that far away, so the turn of his head has eased back by this much.
      const fade = Math.exp(-4.5 * Math.max(0, poseClock - track.t));
      track.yaw *= fade;
      track.pitch *= fade;
      track.weight *= fade;
      track.t = Math.max(track.t, poseClock);
    }
    animate(motion, poseClock);
    return true;
  };

  const updateSubset = (elapsed: number, needed?: ReadonlySet<string>, viewerWorldPos?: THREE.Vector3): void => {
    poseClock = elapsed;
    if (needed) {
      if (needed.size === 0) return;
      for (let i = 0; i < figures.length; i++) {
        const figure = figures[i]!;
        const id = figure.figure.name;
        if (needed.has(id) && !dormant.has(id)) {
          // Another era copies these joints on every frame, so a borrowed station is always posed.
          poseStale[i] = 0;
          trackViewer(figure, elapsed, viewerWorldPos);
          animate(figure.motion, elapsed);
        }
      }
      for (const climber of climbers) {
        if (needed.has(climber.id) && !dormant.has(climber.id)) climber.walker.update(elapsed);
      }
      syncContactShadows();
      syncGadolGlow();
      sculptedHeads.update(elapsed);
      return;
    }
    // An earlier era that is shown copies the joints of the stations it borrows, so those are always posed.
    const borrowed = group.userData.neededStations as ReadonlySet<string> | undefined;
    for (let i = 0; i < figures.length; i++) {
      const figure = figures[i]!;
      if (!figure.figure.visible) continue;
      const slot = batchSlotOf ? batchSlotOf[i]! : -1;
      if (slot >= 0 && batchFlags![slot] === 1 && figure.lod.levels[FAR.tier]!.object.visible
        && !(borrowed && borrowed.has(figure.figure.name))) {
        poseStale[i] = 1;
        continue;
      }
      poseStale[i] = 0;
      trackViewer(figure, elapsed, viewerWorldPos);
      animate(figure.motion, elapsed);
    }
    for (const climber of climbers) {
      if (!dormant.has(climber.id)) climber.walker.update(elapsed);
    }
    syncContactShadows();
    syncGadolGlow();
    sculptedHeads.update(elapsed);
  };

  const update = (elapsed: number, only?: ReadonlySet<string> | THREE.Vector3, viewerArg?: THREE.Vector3): void => {
    // The viewer may come second, where the set of stations is optional, or third.
    const looker = (only as THREE.Vector3 | undefined)?.isVector3 ? (only as THREE.Vector3) : viewerArg;
    const onlyStations = (only as THREE.Vector3 | undefined)?.isVector3 ? undefined : (only as ReadonlySet<string> | undefined);
    if (onlyStations) {
      // A station that another era has borrowed stands elsewhere, and its head must not follow a viewer measured from here.
      updateSubset(elapsed, onlyStations, isGroupHierarchyVisible() ? looker : undefined);
      return;
    }
    if (!isGroupHierarchyVisible()) {
      // When the Third Temple kohanim group is hidden (e.g. during an earlier era or story mode),
      // only animate stations explicitly borrowed by an active visible era.
      if (group.parent && !group.parent.visible) return;
      const needed = group.userData.neededStations as ReadonlySet<string> | undefined;
      // Borrowed by an era that is shown: it stands in another place, so nobody follows the viewer.
      if (needed) updateSubset(elapsed, needed);
      return;
    }
    updateSubset(elapsed, undefined, looker);
  };
  yield;
  updateSubset(0);
  yield;
  // The culling needs a box that holds each figure in every pose.
  group.updateMatrixWorld(true);
  for (const figure of group.children) {
    if (!(figure as THREE.Light).isLight) updateFigureBounds(figure);
  }

  // Indoor Sanctuary stations (inside windowless Heichal/Devir) never receive sunlight shadows.
  const INDOOR_ACTIVITIES: ReadonlySet<Pose> = new Set(['incense_offering', 'menorah_tending', 'shulchan_service']);
  const isIndoorStation = (station: StationFigure): boolean => INDOOR_ACTIVITIES.has(station.role.activity);
  const disableIndoorShadows = (station: StationFigure): void => {
    if (!isIndoorStation(station)) return;
    station.lod.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = false;
    });
  };
  for (const station of figures) disableIndoorShadows(station);

  // Batch stationary outdoor FAR figures into a single draw call (saves ~28 screen + ~28 shadow draws on mount view).
  interface StaticFarEntry {
    station: StationFigure;
    source: string;
    farMesh: THREE.Mesh;
    pos: Float32Array;
    nrm: Float32Array;
    col: Float32Array;
    idx: Uint32Array | Uint16Array;
    triCount: number;
  }
  yield;
  const distantMaterial = workshop['distant'];
  const batchEntries: StaticFarEntry[] = [];
  for (const station of figures) {
    if (isIndoorStation(station) || station.figure.name === 'lights' || station.figure.name === 'bread' || station.role.activity === 'ascending_ramp' || station.role.activity === 'trumpet_blowing') continue;
    const farSlot = station.lod.levels[FAR.tier]?.object;
    const farMesh = farSlot?.children.find((o): o is THREE.Mesh => (o as THREE.Mesh).isMesh && o.name === 'Figure');
    if (!farMesh) continue;
    const srcGeo = farMesh.geometry;
    const srcPos = srcGeo.getAttribute('position');
    const srcNrm = srcGeo.getAttribute('normal');
    const srcCol = srcGeo.getAttribute('color');
    const srcIdx = srcGeo.index;
    if (!srcPos || !srcNrm || !srcCol || !srcIdx) continue;
    station.figure.updateMatrix();
    const m = station.figure.matrix;
    const normalMat = new THREE.Matrix3().getNormalMatrix(m);
    const vCount = srcPos.count;
    const pos = new Float32Array(vCount * 3);
    const nrm = new Float32Array(vCount * 3);
    const col = new Float32Array(vCount * 4);
    const v = new THREE.Vector3();
    for (let i = 0; i < vCount; i++) {
      v.fromBufferAttribute(srcPos, i).applyMatrix4(m);
      pos[i * 3] = v.x;
      pos[i * 3 + 1] = v.y;
      pos[i * 3 + 2] = v.z;
      v.fromBufferAttribute(srcNrm, i).applyMatrix3(normalMat).normalize();
      nrm[i * 3] = v.x;
      nrm[i * 3 + 1] = v.y;
      nrm[i * 3 + 2] = v.z;
      col[i * 4] = srcCol.getX(i);
      col[i * 4 + 1] = srcCol.getY(i);
      col[i * 4 + 2] = srcCol.getZ(i);
      col[i * 4 + 3] = srcCol.getW(i);
    }
    const idx = srcIdx.array instanceof Uint32Array ? srcIdx.array.slice() : new Uint16Array(srcIdx.array);
    batchEntries.push({
      station,
      source: (station.figure.userData.sourceId as string | undefined) ?? 'kohen_hedyot',
      farMesh,
      pos,
      nrm,
      col,
      idx,
      triCount: idx.length / 3,
    });
  }

  yield;
  const batchSpans: { end: number; source: string; personKey: string }[] = [];
  const distantBatchMesh = new THREE.Mesh(new THREE.BufferGeometry(), distantMaterial);
  distantBatchMesh.name = 'distant-figures-batch';
  distantBatchMesh.castShadow = false;
  distantBatchMesh.receiveShadow = true;
  distantBatchMesh.visible = false;
  distantBatchMesh.raycast = (raycaster, hits) => {
    const first = hits.length;
    THREE.Mesh.prototype.raycast.call(distantBatchMesh, raycaster, hits);
    let nearest: THREE.Intersection | null = null;
    for (let i = first; i < hits.length; i++) if (!nearest || hits[i]!.distance < nearest.distance) nearest = hits[i]!;
    if (!nearest) return;
    const face = nearest.faceIndex ?? 0;
    const hitSpan = batchSpans.find(({ end }) => face < end);
    if (hitSpan?.source) tagSource(distantBatchMesh, hitSpan.source);
    else delete distantBatchMesh.userData.sourceId;
    if (hitSpan?.personKey) distantBatchMesh.userData.personKey = hitSpan.personKey;
    else delete distantBatchMesh.userData.personKey;
  };
  group.add(distantBatchMesh);

  // Reusable batch state. Membership flags and the scratch index list are allocated once; the geometry keeps its
  // attribute buffers and grows only when more figures than ever before are in the FAR tier at once.
  const batchActive = new Uint8Array(batchEntries.length);
  const batchScratch = new Uint16Array(batchEntries.length);
  batchSlotOf = new Int16Array(figures.length).fill(-1);
  batchFlags = batchActive;
  for (let slot = 0; slot < batchEntries.length; slot++) {
    const { station } = batchEntries[slot]!;
    const at = figures.indexOf(station);
    batchSlotOf[at] = slot;
    // The renderer chooses the level after it has renewed the world matrices and before it reads the joints. A skipped
    // station that comes nearer is posed here, so no camera (the view, a probe, an export) can draw a pose that is out of date.
    const { lod, figure } = station;
    const farLevel = lod.levels[FAR.tier]!.object;
    const chooseLevel = lod.update;
    lod.update = function (this: THREE.LOD, camera: THREE.Camera): void {
      chooseLevel.call(this, camera);
      if (poseStale[at] === 1 && !farLevel.visible && refreshPose(at)) figure.updateMatrixWorld(true);
    };
  }
  let batchMaxVerts = 0;
  for (const e of batchEntries) batchMaxVerts += e.pos.length / 3;
  const batchIndex32 = batchMaxVerts >= 65536;
  let batchVertCap = 0;
  let batchIndexCap = 0;
  let batchPosAttr: THREE.BufferAttribute | undefined;
  let batchNrmAttr: THREE.BufferAttribute | undefined;
  let batchColAttr: THREE.BufferAttribute | undefined;
  let batchIdxAttr: THREE.BufferAttribute | undefined;
  const batchPosRange = { start: 0, count: 0 };
  const batchColRange = { start: 0, count: 0 };
  const batchIdxRange = { start: 0, count: 0 };
  const batchCenter = new THREE.Vector3();
  // While > 0, hydration installs mark the batch stale instead of rebuilding it once per station.
  let batchDeferDepth = 0;
  let batchStale = false;

  const ensureBatchCapacity = (needV: number, needI: number): void => {
    if (needV <= batchVertCap && needI <= batchIndexCap) return;
    let maxIdx = 0;
    for (const e of batchEntries) maxIdx += e.idx.length;
    batchVertCap = Math.min(batchMaxVerts, Math.max(needV, Math.ceil(batchVertCap * 1.5)));
    batchIndexCap = Math.min(maxIdx, Math.max(needI, Math.ceil(batchIndexCap * 1.5)));
    batchPosAttr = new THREE.BufferAttribute(new Float32Array(batchVertCap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    batchNrmAttr = new THREE.BufferAttribute(new Float32Array(batchVertCap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    batchColAttr = new THREE.BufferAttribute(new Float32Array(batchVertCap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    batchIdxAttr = new THREE.BufferAttribute(batchIndex32 ? new Uint32Array(batchIndexCap) : new Uint16Array(batchIndexCap), 1)
      .setUsage(THREE.DynamicDrawUsage);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', batchPosAttr);
    geo.setAttribute('normal', batchNrmAttr);
    geo.setAttribute('color', batchColAttr);
    geo.setIndex(batchIdxAttr);
    geo.setDrawRange(0, 0);
    geo.boundingBox = new THREE.Box3();
    geo.boundingSphere = new THREE.Sphere();
    distantBatchMesh.geometry.dispose();
    distantBatchMesh.geometry = geo;
  };

  const rebuildDistantBatch = (force = false): void => {
    if (!batchEntries.length) return;
    if (batchDeferDepth > 0) {
      batchStale = true;
      return;
    }
    batchStale = false;
    let changed = force;
    let activeCount = 0;
    for (let i = 0; i < batchEntries.length; i++) {
      const entry = batchEntries[i]!;
      const farSlot = entry.station.lod.levels[FAR.tier]?.object;
      const hidden = Boolean(entry.station.figure.userData.festivalHidden || entry.station.figure.userData.storyHidden);
      const inFar = entry.station.figure.visible && !hidden && !!farSlot?.visible && entry.station.lod.visible;
      const flag = inFar ? 1 : 0;
      if (batchActive[i] !== flag) {
        batchActive[i] = flag;
        changed = true;
      }
      if (inFar) batchScratch[activeCount++] = i;
    }
    if (!changed) return;
    // Update individual FAR mesh visibility so batched figures are never double-drawn.
    for (let i = 0; i < batchEntries.length; i++) batchEntries[i]!.farMesh.visible = batchActive[i] !== 1;
    for (const st of figures) syncProcHeadVis(st);
    if (!activeCount) {
      distantBatchMesh.visible = false;
      distantBatchMesh.geometry.setDrawRange(0, 0);
      batchSpans.length = 0;
      return;
    }
    let totalVerts = 0;
    let totalIndices = 0;
    for (let a = 0; a < activeCount; a++) {
      const e = batchEntries[batchScratch[a]!]!;
      totalVerts += e.pos.length / 3;
      totalIndices += e.idx.length;
    }
    ensureBatchCapacity(totalVerts, totalIndices);
    const pos = batchPosAttr!.array as Float32Array;
    const nrm = batchNrmAttr!.array as Float32Array;
    const col = batchColAttr!.array as Float32Array;
    const idx = batchIdxAttr!.array as Uint16Array | Uint32Array;
    let vOff = 0;
    let iOff = 0;
    let endTri = 0;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    // Spans are rewritten in place; entries already in the array are reused so no per-rebuild objects are made.
    batchSpans.length = activeCount;
    for (let a = 0; a < activeCount; a++) {
      const e = batchEntries[batchScratch[a]!]!;
      pos.set(e.pos, vOff * 3);
      nrm.set(e.nrm, vOff * 3);
      col.set(e.col, vOff * 4);
      const ep = e.pos;
      for (let k = 0; k < ep.length; k += 3) {
        const x = ep[k]!, y = ep[k + 1]!, z = ep[k + 2]!;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (z < minZ) minZ = z;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        if (z > maxZ) maxZ = z;
      }
      const srcIdx = e.idx;
      for (let k = 0; k < srcIdx.length; k++) idx[iOff + k] = srcIdx[k]! + vOff;
      vOff += ep.length / 3;
      iOff += srcIdx.length;
      endTri += e.triCount;
      const span = batchSpans[a];
      const personKey = (e.station.figure.userData.personKey as string | undefined) ?? `kohen:${e.station.figure.name}`;
      if (span) {
        span.end = endTri;
        span.source = e.source;
        span.personKey = personKey;
      } else {
        batchSpans[a] = { end: endTri, source: e.source, personKey };
      }
    }
    const geo = distantBatchMesh.geometry;
    batchPosRange.count = vOff * 3;
    batchColRange.count = vOff * 4;
    batchIdxRange.count = iOff;
    for (const [attr, range] of [
      [batchPosAttr!, batchPosRange], [batchNrmAttr!, batchPosRange], [batchColAttr!, batchColRange], [batchIdxAttr!, batchIdxRange],
    ] as const) {
      attr.clearUpdateRanges();
      attr.updateRanges.push(range);
      attr.needsUpdate = true;
    }
    geo.setDrawRange(0, iOff);
    // Bounds cover only the active figures: the buffers are larger than the draw range.
    const box = geo.boundingBox!;
    box.min.set(minX, minY, minZ);
    box.max.set(maxX, maxY, maxZ);
    box.getCenter(batchCenter);
    let r2 = 0;
    for (let a = 0; a < activeCount; a++) {
      const ep = batchEntries[batchScratch[a]!]!.pos;
      for (let k = 0; k < ep.length; k += 3) {
        const dx = ep[k]! - batchCenter.x, dy = ep[k + 1]! - batchCenter.y, dz = ep[k + 2]! - batchCenter.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > r2) r2 = d2;
      }
    }
    geo.boundingSphere!.set(batchCenter, Math.sqrt(r2));
    const worldBounds = distantBatchMesh.userData.worldBounds as THREE.Box3 | undefined;
    if (worldBounds) worldBounds.copy(box).expandByScalar(0.3);
    else distantBatchMesh.userData.worldBounds = box.clone().expandByScalar(0.3);
    distantBatchMesh.visible = true;
  };
  // Run `fn`, then rebuild the batch once if anything inside it asked for a rebuild.
  const withBatchDeferred = <T>(fn: () => T): T => {
    batchDeferDepth++;
    try {
      return fn();
    } finally {
      batchDeferDepth--;
      if (batchDeferDepth === 0 && batchStale) rebuildDistantBatch();
    }
  };
  yield;
  rebuildDistantBatch(true);
  yield;

  const eye = new THREE.Vector3();
  const position = new THREE.Vector3();
  let currentQuality: QualityPreset = 'medium';
  let lodScale = KOHANIM_LOD_SCALE[currentQuality];
  let richShadows = false;

  const applyShadowQuality = (station: StationFigure): void => {
    if (isIndoorStation(station)) {
      disableIndoorShadows(station);
      return;
    }
    // Update near/hero LOD slots (0 = HERO, 1 = NEAR) once hydrated beyond FAR.
    for (let k = 0; k <= NEAR.tier; k++) {
      const slot = station.lod.levels[k]?.object;
      if (!slot) continue;
      let hasProxy = false;
      slot.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && o.userData.shadowOnly) hasProxy = true;
      });
      if (!hasProxy) continue;
      slot.traverse((o) => {
        if (!(o as THREE.Mesh).isMesh) return;
        const mesh = o as THREE.Mesh;
        if (mesh.userData.shadowOnly) {
          mesh.castShadow = !richShadows;
          return;
        }
        const mat = mesh.material as THREE.Material | undefined;
        if (mat?.transparent || CASTS_NOTHING.test(mesh.name)) return;
        mesh.castShadow = richShadows;
      });
    }
  };

  const applyLodDistances = (station: StationFigure): void => {
    for (let i = 0; i < station.lod.levels.length && i < LEVELS.length; i++) {
      station.lod.levels[i]!.distance = LEVELS[i]![1] * lodScale;
    }
  };

  const cloneLeviAccentMat = (base: THREE.Material, name: string): THREE.MeshPhysicalMaterial => {
    const copy = base.clone() as THREE.MeshPhysicalMaterial;
    copy.name = name;
    copy.onBeforeCompile = base.onBeforeCompile;
    copy.customProgramCacheKey = base.customProgramCacheKey;
    return copy;
  };
  const chalilLinen = cloneLeviAccentMat(wardrobe.leviLinen, 'chalil-robe');
  const chalilSash = cloneLeviAccentMat(wardrobe.leviSash, 'chalil-sash');
  const applyChalilPalette = (mode: ChalilPlayersOption): void => {
    if (mode === 'r_yose_yisraelim') {
      // Festive white-blue Yisrael mantle (Arachin 11a: prominent families Beis HaPegarim & Beis Tziparyah).
      chalilLinen.color.setHex(0xfaf8f2);
      chalilSash.color.setHex(0x3a6fb5);
      chalilSash.sheenColor?.setHex(0xb8d4f5);
    } else if (mode === 'r_meir_avdei_kohanim') {
      // Warm ochre tunic (Arachin 11a: Avdei Kohanim).
      chalilLinen.color.setHex(0xd8b17a);
      chalilSash.color.setHex(0x8c5c30);
      chalilSash.sheenColor?.setHex(0xc99c6b);
    } else {
      // R' Chanina ben Antigonus: Levitical cream-indigo.
      chalilLinen.color.setHex(0xf7ead0);
      chalilSash.color.setHex(0x2f5f95);
      chalilSash.sheenColor?.setHex(0x9cc0e8);
    }
    chalilLinen.needsUpdate = true;
    chalilSash.needsUpdate = true;
  };

  let garmentShittah: GarmentShittahOptions = {
    kohenHedyotAvnet: 'rambam_shaatnez',
    meilCut: 'rambam_split',
    argamanHue: 'rambam_crimson',
    techeilesHue: 'murex_sky',
    meilBellsPlacement: 'between_pomegranates',
    tzitzLines: 'two_lines',
    tzitzCords: 'three_cords',
    choshenUrimMode: 'rambam_yah_bulging',
    choshenPouchCutaway: 'closed_breastplate',
    kinnorStringsEra: 'seven_strings_temple',
    ephodSilhouette: 'rashi_apron',
    machtahGoldHue: 'zahav_yarok_daily',
    birchasKohanimHeight: 'rambam_below_tzitz',
    terumasHaDeshenGarments: 'four_bigdei_kehunah',
    bigdeiLavanGrade: 'chachamim_18_maneh',
    chalilPlayersIdentity: 'r_chanina_leviim',
    ikkarShirahFocus: 'bapeh_vocal_primary',
  };
  applyChalilPalette(garmentShittah.chalilPlayersIdentity ?? 'r_chanina_leviim');
  group.userData.birchasKohanimHeight = garmentShittah.birchasKohanimHeight;
  group.userData.terumasHaDeshenGarments = garmentShittah.terumasHaDeshenGarments;
  group.userData.bigdeiLavanGrade = garmentShittah.bigdeiLavanGrade;
  group.userData.chalilPlayersIdentity = garmentShittah.chalilPlayersIdentity;
  group.userData.ikkarShirahFocus = garmentShittah.ikkarShirahFocus;
  const applyShittahToStation = (station: StationFigure, opts: GarmentShittahOptions): void => {
    const garment = station.figure.userData.garment as Garment;
    const birchasHeight = opts.birchasKohanimHeight ?? 'rambam_below_tzitz';
    const terumasMode = opts.terumasHaDeshenGarments ?? 'four_bigdei_kehunah';
    station.figure.userData.birchasKohanimHeight = birchasHeight;
    station.figure.userData.terumasHaDeshenGarments = terumasMode;
    station.motion.birchasKohanimHeight = birchasHeight;
    if (garment === 'kohen_gadol' && (station.motion.activity === 'birchas_kohanim' || station.motion.activity === 'prayer')) {
      animate(station.motion, station.motion.lastT);
    }
    if (garment === 'kohen_gadol' && (opts.meilCut || opts.meilBellsPlacement || opts.tzitzCords || opts.ephodSilhouette || opts.choshenPouchCutaway)) {
      station.figure.traverse((obj) => {
        if (opts.meilCut) {
          if (obj.name === MEIL_CUTS.rambam_split) obj.visible = opts.meilCut === 'rambam_split';
          else if (obj.name === MEIL_CUTS.raavad_unsplit) obj.visible = opts.meilCut === 'raavad_unsplit';
        }
        if (opts.meilBellsPlacement) {
          if (obj.name === 'Paamonim') obj.visible = opts.meilBellsPlacement === 'between_pomegranates';
          else if (obj.name === 'Paamonim inside') obj.visible = opts.meilBellsPlacement === 'inside_pomegranates';
        }
        if (opts.tzitzCords && obj.name === 'Tzitz crown cord') {
          obj.visible = opts.tzitzCords !== 'two_cords';
        }
        if (opts.ephodSilhouette && obj.name === 'Ephod back vest') {
          obj.visible = opts.ephodSilhouette === 'rambam_back_vest';
        }
        if (opts.choshenPouchCutaway && obj.name === 'Choshen Urim parchment') {
          obj.visible = opts.choshenPouchCutaway === 'urim_parchment_peek';
        }
      });
    }
    if (garment === 'levi') {
      const stationId = String(station.figure.userData.station ?? station.figure.name ?? '').toLowerCase();
      const activity = station.figure.userData.activity as Activity | undefined;
      const isDuchanChoir = activity === 'levite_harp' || /choir|levi|duchan|music/.test(stationId);
      const chalilMode = opts.chalilPlayersIdentity ?? 'r_chanina_leviim';
      const shirahFocus = opts.ikkarShirahFocus ?? 'bapeh_vocal_primary';
      if (isDuchanChoir) {
        station.figure.userData.chalilPlayersIdentity = chalilMode;
        station.figure.userData.ikkarShirahFocus = shirahFocus;
        // Shift Duchan stations forward toward Azarah (-X) idempotently from basePosition.
        const basePos = (station.figure.userData.basePosition as THREE.Vector3 | undefined) ?? station.figure.position.clone();
        station.figure.userData.basePosition = basePos;
        const isVocalStation = /choir|vocal|singer/.test(stationId) && activity !== 'levite_harp';
        const dxAmos = shirahFocus === 'bichli_instrumental_primary'
          ? (isVocalStation ? 0 : -0.28)
          : (isVocalStation ? -0.25 : 0);
        station.figure.position.x = basePos.x + amah(dxAmos);
        station.figure.updateMatrix();
        station.figure.updateMatrixWorld(true);
      }
      const isChalilFluteSide = isDuchanChoir && (/chalil|flute/.test(stationId) || /^music--?1-0$/.test(stationId));
      const useCustomChalilMat = isChalilFluteSide && chalilMode !== 'r_chanina_leviim';
      station.figure.traverse((obj) => {
        if (opts.kinnorStringsEra) {
          if (obj.name === 'Kinor strings 7') obj.visible = opts.kinnorStringsEra === 'seven_strings_temple';
          else if (obj.name === 'Kinor strings 8') obj.visible = opts.kinnorStringsEra === 'eight_strings_mashiach';
          else if (obj.name === 'Kinor strings 10') obj.visible = opts.kinnorStringsEra === 'ten_strings_asor';
        }
        if (isChalilFluteSide && obj instanceof THREE.Mesh) {
          const mat = obj.material;
          if (mat === wardrobe.leviLinen || mat === chalilLinen) {
            obj.material = useCustomChalilMat ? chalilLinen : wardrobe.leviLinen;
          } else if (mat === wardrobe.leviSash || mat === chalilSash) {
            obj.material = useCustomChalilMat ? chalilSash : wardrobe.leviSash;
          }
        }
      });
    }
    if (garment === 'kohen_hedyot') {
      const stationId = String(station.figure.userData.station ?? station.figure.name ?? '').toLowerCase();
      const activity = station.figure.userData.activity as Activity | undefined;
      const isAltarAshWorker = activity === 'altar_fire' || /terumas|altar|deshen|ember|ash/.test(stationId);
      const twoWornLinen = terumasMode === 'two_worn_linen';
      station.figure.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        if (opts.kohenHedyotAvnet && obj.name.startsWith('Avnet')) {
          obj.material = opts.kohenHedyotAvnet === 'rashi_linen' ? wardrobe.lavan : wardrobe.avnet;
        }
        if (isAltarAshWorker && (obj.name.startsWith('Avnet') || obj.name === 'Migbaas')) {
          obj.visible = !twoWornLinen;
        }
      });
    }
    syncProcHeadVis(station);
  };

  const install = (station: StationFigure, target: number, pieces?: readonly Piece[]): void => {
    if (target >= station.finest) return;
    // The box is measured from his pose, and an export may follow with no frame in between.
    refreshPose(figures.indexOf(station));
    hydrate(workshop, station, target, pieces);
    applyShittahToStation(station, garmentShittah);
    syncProcHeadVis(station);
    applyShadowQuality(station);
    rebuildDistantBatch();
    cast.onHydrated?.(station.figure, target);
    station.figure.dispatchEvent({ type: 'visibility-refresh' } as never);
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
    group, userData: group.userData, update, updateSubset,
    get createWorker() { return workshop.createWorker; },
    set createWorker(fn: (() => Worker) | undefined) { workshop.createWorker = fn; },
    setQuality(quality: QualityPreset) {
      currentQuality = quality;
      lodScale = KOHANIM_LOD_SCALE[quality];
      richShadows = quality === 'high' || quality === 'ultra';
      if (richShadows) void skinMaps.loadCharacterPhotos?.();
      sculptedHeads.setQuality(quality);
      for (const station of figures) {
        applyLodDistances(station);
        applyShadowQuality(station);
        syncProcHeadVis(station);
      }
    },
    setAvodahSchedule(hour: number, bypassGating: boolean, sunsetHour?: number) {
      dormant.clear();
      for (const station of figures) {
        const { figure } = station;
        const active = bypassGating || isActivityActiveAtHour(figure.userData.activity as Activity, hour, sunsetHour);
        figure.userData.avodahActive = active;
        figure.visible = active && !figure.userData.festivalHidden && !figure.userData.storyHidden;
        if (!active) dormant.add(figure.name);
        if (figure.name === 'gadol') {
          const gadolBody = figure.children.find((o) => o.name === 'body');
          if (gadolBody && !gadolBody.userData.hiddenBySequence) {
            gadolBody.visible = figure.visible;
          }
        }
      }
      syncContactShadows();
      syncGadolGlow();
      rebuildDistantBatch();
    },
    setGarmentShittah(opts: GarmentShittahOptions) {
      const shirahChanged = opts.ikkarShirahFocus !== undefined && opts.ikkarShirahFocus !== garmentShittah.ikkarShirahFocus;
      garmentShittah = { ...garmentShittah, ...opts };
      applyChalilPalette(garmentShittah.chalilPlayersIdentity ?? 'r_chanina_leviim');
      group.userData.birchasKohanimHeight = garmentShittah.birchasKohanimHeight;
      group.userData.terumasHaDeshenGarments = garmentShittah.terumasHaDeshenGarments;
      group.userData.bigdeiLavanGrade = garmentShittah.bigdeiLavanGrade;
      group.userData.chalilPlayersIdentity = garmentShittah.chalilPlayersIdentity;
      group.userData.ikkarShirahFocus = garmentShittah.ikkarShirahFocus;
      for (const station of figures) applyShittahToStation(station, garmentShittah);
      if (shirahChanged) {
        syncContactShadows();
        rebuildDistantBatch(true);
      }
      applyGarmentMaterialShittah({
        techeiles: wardrobe.techeiles,
        lavan: wardrobe.lavan,
        ephod: wardrobe.ephod,
        wool: wardrobe.wool,
        choshen: wardrobe.choshen,
        gem: wardrobe.gem,
        tzitz: opts.tzitzLines ? wardrobe.tzitz : undefined,
        machtahGold: wardrobe.props.machtahGold,
      }, garmentShittah);
    },
    hydrateStations(names, targetTier = HERO.tier) {
      const wanted = new Set(names);
      withBatchDeferred(() => {
        for (const station of figures) {
          if (wanted.has(station.figure.name) && targetTier < station.finest) {
            install(station, targetTier);
          }
        }
      });
    },
    hydrateAll() {
      stop();
      // Exports read every joint straight after this, with no frame in between.
      for (let i = 0; i < figures.length; i++) refreshPose(i);
      withBatchDeferred(() => {
        for (const station of figures) install(station, HERO.tier);
      });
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
      const heroR = 4.5 * lodScale;
      const nearR = 12 * lodScale;
      const midR = 30 * lodScale;
      const heroR2 = heroR * heroR;
      const nearR2 = nearR * nearR;
      const midR2 = midR * midR;
      let nearest: StationFigure | undefined;
      let best = Infinity;
      let minVisibleDist2 = Infinity;
      // Immediate hydration installs many stations in one frame: rebuild the distant batch once, after the loop.
      if (immediate) batchDeferDepth++;
      try {
        for (const station of figures) {
          if (!station.figure.visible || !station.lod.visible) continue;
          const d = eye.distanceToSquared(position.setFromMatrixPosition(station.figure.matrixWorld)) / (zoom * zoom);
          if (d < minVisibleDist2) minVisibleDist2 = d;
          if (!station.finest) continue;
          const target = d <= heroR2 ? HERO.tier : d <= nearR2 ? NEAR.tier : d <= midR2 ? MID.tier : FAR.tier;
          if (target >= station.finest) continue;
          if (immediate) install(station, target);
          else if (d < best) { nearest = station; best = d; }
        }
      } finally {
        if (immediate) batchDeferDepth--;
      }
      // Skip tiny invisible ground-blob draw calls from distant mount overviews (> 140 m).
      contactShadows.visible = minVisibleDist2 <= 140 * 140;
      if (immediate) {
        if (active) stop();
        rebuildDistantBatch();
        return;
      }
      rebuildDistantBatch();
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
    getStationWorldPos(stationId: string, out: THREE.Vector3): boolean {
      const station = figures.find((f) => f.figure.name === stationId);
      if (!station || !station.figure.visible) return false;
      station.figure.getWorldPosition(out);
      return true;
    },
    dispose() {
      stop();
      sculptedHeads.dispose();
      for (const station of figures) figureMotions.delete(station.figure);
      chalilLinen.dispose();
      chalilSash.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      contactShadows.dispose();
      distantBatchMesh.geometry.dispose();
      group.removeFromParent();
      group.clear();
    },
  };
  return cast;
}
