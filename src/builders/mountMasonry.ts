/**
 * Masonry for the retaining walls and the open courts of the mount, in world metres: a facing whose shade
 * follows the ground, a stepped socle, mouldings and pilasters, a collar of bedrock and talus where the wall
 * meets the hill, and framed paving.
 *
 * Every face carries baked shade as vertex colours, so it costs no light, no texture and no shader of its own.
 * The same hillside is drawn by several terrains (two mesh resolutions, the sculpted Judean hills, and the aerial
 * photo of today's city, which loads late). `groundEnvelopeAt` spans all of them, and everything here is seated
 * from the lowest to the highest of them. That is why nothing can hover when the terrain changes under it.
 */
import * as THREE from 'three';
import { HERODIAN_SURVEY, pointDist, segmentBearing, type Point2 } from '../data/herodianMount';
import { gradedTerrainHeightAt, polarGridMinHeightAt, terrainHeightAt } from '../engine/scene';
import type { MaterialLibrary } from '../materials/textures';

type Vec3 = readonly [x: number, y: number, z: number];
export type Tint = readonly [r: number, g: number, b: number];
export type Uv = readonly [u: number, v: number];

/** One drafted Herodian course of the limestone texture, in metres, and the block length along it. */
export const COURSE = 9.2 / 8;
const BLOCK = 11.5 / 4;
/** Retaining walls go down to here, far under every valley. */
const FOOTING_Y = HERODIAN_SURVEY.foundationMeters;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
export const smooth = (v: number, a: number, b: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Repeatable 0..1 value of a lattice point. */
export function latticeHash(x: number, z: number): number {
  let h = Math.imul(Math.round(x) ^ 0x5bd1e995, 0x27d4eb2d) ^ Math.imul(Math.round(z) ^ 0x1b873593, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** Smooth 0..1 noise with one feature for each unit. */
export function smoothNoise(x: number, z: number): number {
  const x0 = Math.floor(x), z0 = Math.floor(z);
  const fx = smooth(x - x0, 0, 1), fz = smooth(z - z0, 0, 1);
  return mix(
    mix(latticeHash(x0, z0), latticeHash(x0 + 1, z0), fx),
    mix(latticeHash(x0, z0 + 1), latticeHash(x0 + 1, z0 + 1), fx),
    fz,
  );
}

/**
 * Lowest and highest ground that the terrain can draw at a point: the smooth hills, both mesh
 * resolutions, and both road grades (sculpted Judean hills and the aerial photo of today's city).
 * The photo loads after the platform is built, so masonry must fit all of them at once.
 */
export function groundEnvelopeAt(x: number, z: number): { min: number; max: number } {
  return {
    min: Math.min(polarGridMinHeightAt(x, z, false), polarGridMinHeightAt(x, z, true)),
    max: Math.max(terrainHeightAt(x, z), gradedTerrainHeightAt(x, z), gradedTerrainHeightAt(x, z, false), gradedTerrainHeightAt(x, z, true)),
  };
}

/** Flat faces with their own texture coordinates and baked shade. */
export class ShadedFaces {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly color: number[] = [];
  private readonly index: number[] = [];

  /** Convex face, turned to look along `toward`. */
  face(points: readonly Vec3[], uvs: readonly Uv[], tints: readonly Tint[], toward: Vec3): void {
    // Newell's method, so that a sliver at one corner does not spoil the normal.
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i]!, q = points[(i + 1) % points.length]!;
      nx += (p[1] - q[1]) * (p[2] + q[2]);
      ny += (p[2] - q[2]) * (p[0] + q[0]);
      nz += (p[0] - q[0]) * (p[1] + q[1]);
    }
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-5) return;
    const turn = nx * toward[0] + ny * toward[1] + nz * toward[2] < 0 ? -1 : 1;
    const base = this.position.length / 3;
    points.forEach((p, i) => {
      this.position.push(p[0], p[1], p[2]);
      this.normal.push((nx / len) * turn, (ny / len) * turn, (nz / len) * turn);
      this.uv.push(uvs[i]![0], uvs[i]![1]);
      const [r, g, b] = tints[i]!;
      this.color.push(Math.round(clamp01(r) * 255), Math.round(clamp01(g) * 255), Math.round(clamp01(b) * 255), 255);
    });
    for (let i = 1; i + 1 < points.length; i++) {
      if (turn > 0) this.index.push(base, base + i, base + i + 1);
      else this.index.push(base, base + i + 1, base + i);
    }
  }

  get faces(): number { return this.index.length / 3; }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.color), 4, true));
    g.setIndex(this.index);
    return g;
  }
}

/** A straight retaining wall seen from outside: `u` metres along it, `y` up, `o` metres out from its face. */
export class WallRun {
  readonly len: number;
  readonly along: Point2;
  readonly outward: Vec3;
  private readonly start: number;
  private readonly turn: 1 | -1;
  private readonly heights = new Map<number, { min: number; max: number }>();

  constructor(readonly a: Point2, readonly b: Point2, out: 1 | -1, private readonly floorAt?: (u: number) => number) {
    const yaw = segmentBearing(a, b);
    this.len = pointDist(a, b);
    this.along = [Math.cos(yaw), -Math.sin(yaw)];
    this.outward = [Math.sin(yaw) * out, 0, Math.cos(yaw) * out];
    // Masonry texture runs to the right for a viewer outside, as `applyBoxUV` lays it.
    const right: Point2 = [this.outward[2], -this.outward[0]];
    this.turn = right[0] * this.along[0] + right[1] * this.along[1] > 0 ? 1 : -1;
    this.start = right[0] * a[0] + right[1] * a[1];
  }

  at(u: number, y: number, o: number): Vec3 {
    return [this.a[0] + this.along[0] * u + this.outward[0] * o, y, this.a[1] + this.along[1] * u + this.outward[2] * o];
  }

  /** Metres along the masonry courses, and back. */
  courseU(u: number): number { return this.start + this.turn * u; }
  fromCourseU(c: number): number { return (c - this.start) * this.turn; }

  /** Ground against the wall face, sampled every half block row and interpolated. */
  ground(u: number): { min: number; max: number } {
    const step = 2.5;
    const i = Math.floor(u / step);
    const p = this.sample(i), q = this.sample(i + 1);
    const t = u / step - i;
    return { min: mix(p.min, q.min, t), max: mix(p.max, q.max, t) };
  }

  groundOver(u0: number, u1: number): { min: number; max: number } {
    let min = Infinity, max = -Infinity;
    for (let u = u0; ; u = Math.min(u1, u + 1.25)) {
      const g = this.ground(u);
      min = Math.min(min, g.min);
      max = Math.max(max, g.max);
      if (u >= u1) return { min, max };
    }
  }

  private sample(i: number): { min: number; max: number } {
    let found = this.heights.get(i);
    if (!found) {
      const u = i * 2.5;
      const near = this.at(u, 0, 0.4), far = this.at(u, 0, 1.6);
      const p = groundEnvelopeAt(near[0], near[2]), q = groundEnvelopeAt(far[0], far[2]);
      found = { min: Math.min(p.min, q.min), max: Math.max(p.max, q.max, this.floorAt?.(u) ?? -Infinity) };
      this.heights.set(i, found);
    }
    return found;
  }
}

/** Slow warm and cool weathering, so that hundreds of metres of ashlar do not read as one tile. */
function weathered(shade: number, along: number, y: number): Tint {
  const broad = smoothNoise(along / 27 + 3.7, y / 13 - 8.1) - 0.5;
  const patch = smoothNoise(along / 8.5 - 21.3, y / 5.2 + 4.4) - 0.5;
  const k = shade * (0.92 + broad * 0.2 + patch * 0.1);
  const warm = (smoothNoise(along / 41 - 5.2, y / 19 + 12.6) - 0.5) * 0.09;
  return [k * (1 + warm * 0.4), k * (0.985 + warm * 0.1), k * (0.955 - warm)];
}

/** Shade of a wall face `above` metres over the ground: a dark contact line, then the wide shade of the hillside. */
function groundedShade(above: number): number {
  return mix(0.5, 1, smooth(above, -0.4, 3.2)) * mix(0.7, 1, smooth(above, 0, 14));
}

const plainUv = (run: WallRun, u: number, y: number, du = 0, dv = 0): Uv => [run.courseU(u) / 11.5 + du, y / 9.2 + dv];

export interface Opening { readonly u0: number; readonly u1: number; readonly y0: number; readonly y1: number }

/**
 * Plain ashlar face at the wall plane. It keeps the plane of the wall it replaces, but its cells
 * follow the courses, so the shade can follow the ground and the texture tiles can be shuffled.
 */
export function layFacing(out: ShadedFaces, run: WallRun, u0: number, u1: number, yTop: number, openings: readonly Opening[] = []): void {
  const cols = new Set([u0, u1]);
  const c0 = run.courseU(u0), c1 = run.courseU(u1);
  const stepU = BLOCK * 2, stepY = COURSE * 2;
  for (let c = Math.ceil(Math.min(c0, c1) / stepU) * stepU; c < Math.max(c0, c1); c += stepU) cols.add(run.fromCourseU(c));
  for (const { u0: p, u1: q } of openings) for (const u of [p, q]) if (u > u0 && u < u1) cols.add(u);
  const us = [...cols].sort((p, q) => p - q).filter((u, i, all) => i === 0 || u - all[i - 1]! > 0.02);
  for (let i = 0; i + 1 < us.length; i++) {
    const p = us[i]!, q = us[i + 1]!, mid = (p + q) / 2;
    const over = openings.filter((o) => mid > o.u0 && mid < o.u1);
    const low = Math.floor((run.groundOver(p, q).min - 4) / stepY) * stepY;
    const rows = new Set([FOOTING_Y, yTop]);
    for (let y = Math.max(low, Math.ceil(FOOTING_Y / stepY) * stepY); y < yTop - 0.05; y += stepY) rows.add(y);
    for (const o of over) { rows.add(o.y0); rows.add(o.y1); }
    const ys = [...rows].sort((s, t) => s - t);
    const gp = run.ground(p).max, gq = run.ground(q).max;
    for (let j = 0; j + 1 < ys.length; j++) {
      const s = ys[j]!, t = ys[j + 1]!, my = (s + t) / 2;
      if (over.some((o) => my > o.y0 && my < o.y1)) continue;
      const pu = Math.floor(run.courseU(mid) / 11.5), pv = Math.floor(my / (COURSE * 4));
      const du = Math.floor(latticeHash(pu, pv) * 4) / 4, dv = Math.floor(latticeHash(pu + 77, pv) * 4) / 4;
      out.face(
        [run.at(p, s, 0), run.at(q, s, 0), run.at(q, t, 0), run.at(p, t, 0)],
        [plainUv(run, p, s, du, dv), plainUv(run, q, s, du, dv), plainUv(run, q, t, du, dv), plainUv(run, p, t, du, dv)],
        [
          weathered(groundedShade(s - gp), run.courseU(p), s), weathered(groundedShade(s - gq), run.courseU(q), s),
          weathered(groundedShade(t - gq), run.courseU(q), t), weathered(groundedShade(t - gp), run.courseU(p), t),
        ],
        run.outward,
      );
    }
  }
}

/** Drop the triangles that lie in the outer plane of one of the walls, below `yTop`. */
export function withoutOuterFaces(g: THREE.BufferGeometry, runs: readonly WallRun[], yTop: number): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const kept: number[] = [];
  for (let i = 0; i < p.count; i += 3) {
    const hidden = runs.some((run) => [i, i + 1, i + 2].every((k) =>
      p.getY(k) < yTop && Math.abs((p.getX(k) - run.a[0]) * run.outward[0] + (p.getZ(k) - run.a[1]) * run.outward[2]) < 0.01));
    if (!hidden) kept.push(i, i + 1, i + 2);
  }
  if (kept.length === p.count) return g;
  const bare = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv'] as const) {
    const { array, itemSize } = g.getAttribute(name);
    const to = new Float32Array(kept.length * itemSize);
    kept.forEach((from, at) => { for (let k = 0; k < itemSize; k++) to[at * itemSize + k] = array[from * itemSize + k]!; });
    bare.setAttribute(name, new THREE.BufferAttribute(to, itemSize));
  }
  g.dispose();
  return bare;
}

/** How one end of a moulding or pier is closed. `mitre` turns a corner; a number is tan(half the turn). */
export type End = 'cap' | { readonly mitre: number };
const endAt = (u: number, end: End, sign: 1 | -1, o: number): number => (end === 'cap' ? u : u + sign * end.mitre * o);

/** Sweep a profile, listed from its foot at the wall to its head as [y, o], along a wall. */
function layMoulding(out: ShadedFaces, run: WallRun, u0: number, u1: number, profile: readonly Uv[], start: End = 'cap', stop: End = 'cap'): void {
  if (u1 - u0 < 0.2) return;
  const n = Math.max(1, Math.round((u1 - u0) / 11.5));
  let arc = 0;
  for (let j = 0; j + 1 < profile.length; j++) {
    const [ya, oa] = profile[j]!, [yb, ob] = profile[j + 1]!;
    const run1 = Math.hypot(yb - ya, ob - oa);
    // Undersides see only the hillside. Slopes that face the sky stay bright.
    const up = (oa - ob) / run1;
    const shade = up < -0.25 ? mix(0.9, 0.6, smooth(-up, 0.25, 0.9)) : 1;
    const toward: Vec3 = [run.outward[0] * (yb - ya), oa - ob, run.outward[2] * (yb - ya)];
    for (let i = 0; i < n; i++) {
      const at = (k: number, o: number): number =>
        (k === 0 ? endAt(u0, start, -1, o) : k === n ? endAt(u1, stop, 1, o) : mix(u0, u1, k / n));
      const quad = [[at(i, oa), ya, oa, 0], [at(i + 1, oa), ya, oa, 0], [at(i + 1, ob), yb, ob, run1], [at(i, ob), yb, ob, run1]] as const;
      out.face(
        quad.map(([u, y, o]) => run.at(u, y, o)),
        quad.map(([u, , , d]) => [run.courseU(u) / 11.5, (arc + d) / 9.2 + 0.03]),
        quad.map(([u, y]) => weathered(shade, run.courseU(u), y)),
        toward,
      );
    }
    arc += run1;
  }
  const flat = profile.map(([y, o]) => new THREE.Vector2(o, y));
  for (const [u, end, sign] of [[u0, start, -1], [u1, stop, 1]] as const) {
    if (end !== 'cap') continue;
    for (const tri of THREE.ShapeUtils.triangulateShape(flat, [])) {
      const pts = tri.map((k) => profile[k]!);
      out.face(
        pts.map(([y, o]) => run.at(u, y, o)),
        pts.map(([y, o]) => [o / 11.5, y / 9.2]),
        pts.map(([y]) => weathered(0.86, run.courseU(u), y)),
        [run.along[0] * sign, 0, run.along[1] * sign],
      );
    }
  }
}

/** Upright pier with a flat band for its capital. A mitred end is left open for the pier on the next wall. */
function layPier(out: ShadedFaces, run: WallRun, u0: number, u1: number, y0: number, y1: number, o: number, start: End = 'cap', stop: End = 'cap'): void {
  const capY = y1 - 0.62;
  const jitter = Math.floor(latticeHash(Math.round(run.courseU(u0) * 3), 11) * 4) / 4;
  for (const [ya, yb, oa, wide] of [[y0, capY, o, 0], [capY, y1, o + 0.13, 0.13]] as const) {
    const p = (d: number) => endAt(u0 - (start === 'cap' ? wide : 0), start, -1, d);
    const q = (d: number) => endAt(u1 + (stop === 'cap' ? wide : 0), stop, 1, d);
    const side = (d: number, y: number): Vec3 => run.at(d, y, 0);
    const lowShade = wide ? 1 : 0.86;
    out.face(
      [run.at(p(oa), ya, oa), run.at(q(oa), ya, oa), run.at(q(oa), yb, oa), run.at(p(oa), yb, oa)],
      [plainUv(run, p(oa), ya, jitter), plainUv(run, q(oa), ya, jitter), plainUv(run, q(oa), yb, jitter), plainUv(run, p(oa), yb, jitter)],
      [weathered(lowShade, run.courseU(u0), ya), weathered(lowShade, run.courseU(u1), ya), weathered(1, run.courseU(u1), yb), weathered(1, run.courseU(u0), yb)],
      run.outward,
    );
    for (const [u, end, sign] of [[p(oa), start, -1], [q(oa), stop, 1]] as const) {
      if (end !== 'cap') continue;
      out.face(
        [side(u, ya), run.at(u, ya, oa), run.at(u, yb, oa), side(u, yb)],
        [[0, ya / 9.2], [oa / 11.5, ya / 9.2], [oa / 11.5, yb / 9.2], [0, yb / 9.2]],
        [weathered(0.62, u, ya), weathered(0.84, u, ya), weathered(0.88, u, yb), weathered(0.66, u, yb)],
        [run.along[0] * sign, 0, run.along[1] * sign],
      );
    }
    if (wide) {
      out.face(
        [run.at(p(0), ya, 0), run.at(q(0), ya, 0), run.at(q(oa), ya, oa), run.at(p(oa), ya, oa)],
        [plainUv(run, p(0), 0), plainUv(run, q(0), 0), plainUv(run, q(oa), oa), plainUv(run, p(oa), oa)],
        [[0.5, 0.49, 0.46], [0.5, 0.49, 0.46], [0.66, 0.65, 0.62], [0.66, 0.65, 0.62]],
        [0, -1, 0],
      );
    }
  }
}

/** The recessed wall between two pilasters, darker in its corners and under the string course. */
function layBay(out: ShadedFaces, run: WallRun, u0: number, u1: number, y0: number, y1: number): void {
  const edge = Math.min(0.55, (u1 - u0) / 3);
  const us = [u0, u0 + edge, u1 - edge, u1], ys = [y0, y0 + 0.7, y1 - 1.5, y1];
  const seed = Math.round(run.courseU(u0) * 2);
  const du = Math.floor(latticeHash(seed, 3) * 4) / 4, dv = Math.floor(latticeHash(seed, 9) * 4) / 4;
  const shade = (i: number, j: number): number => (i === 0 || i === 3 ? 0.72 : 0.96) * (j === 0 ? 0.82 : j === 3 ? 0.66 : 1);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const quad = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const;
      out.face(
        quad.map(([p, q]) => run.at(us[p]!, ys[q]!, 0)),
        quad.map(([p, q]) => plainUv(run, us[p]!, ys[q]!, du, dv)),
        quad.map(([p, q]) => weathered(shade(p, q), run.courseU(us[p]!), ys[q]!)),
        run.outward,
      );
    }
  }
}

/** One stretch of the stepped socle: its courses from the lowest and widest to the highest, as [top, out]. */
export interface SocleStep { readonly u0: number; readonly u1: number; readonly courses: readonly Uv[]; readonly bottom: number }

/** Three foundation courses over the ground, each on whole ashlar courses and each set back from the one below. */
export function socleCourses(ground: { min: number; max: number }, unit: number, ceiling: number, proud = 0): { courses: Uv[]; bottom: number } {
  const first = Math.ceil((ground.max + 0.75) / COURSE) * COURSE;
  return {
    courses: ([[0, 2.4], [1, 1.55], [2, 0.8]] as const)
      .map(([k, out]): Uv => [first + k * COURSE, unit * out + proud])
      .filter(([top]) => top < ceiling),
    bottom: ground.min - 3,
  };
}

/** Lay one level step of the socle. `before` and `after` are its neighbours, which hide part of its ends. */
function laySocleStep(
  out: ShadedFaces, run: WallRun, step: SocleStep,
  before?: SocleStep, after?: SocleStep, start: End = 'cap', stop: End = 'cap',
): void {
  const { u0, u1, courses, bottom } = step;
  const g0 = run.ground(u0).max, g1 = run.ground(u1).max;
  let from = bottom;
  courses.forEach(([top, o], k) => {
    const next = courses[k + 1]?.[1] ?? 0;
    const p = (d: number) => endAt(u0, start, -1, d), q = (d: number) => endAt(u1, stop, 1, d);
    const dv = Math.floor(latticeHash(Math.round(run.courseU(u0)), k) * 4) / 4;
    const lit = (y: number, ground: number): number =>
      (k === 0 ? mix(0.42, 0.84, smooth(y - ground, 0, 2.4)) : mix(0.62, 0.86 + k * 0.06, smooth(y, from, top)));
    // The lowest riser gets corners at the ground line, so its contact shade lands where it can be seen.
    const rows: (readonly [number, number])[] = [[from, from]];
    if (k === 0) rows.push([Math.min(g0, top - 0.3), Math.min(g1, top - 0.3)]);
    rows.push([top, top]);
    for (let r = 0; r + 1 < rows.length; r++) {
      const [a0, a1] = rows[r]!, [b0, b1] = rows[r + 1]!;
      const quad = [[p(o), a0, g0], [q(o), a1, g1], [q(o), b1, g1], [p(o), b0, g0]] as const;
      out.face(
        quad.map(([u, y]) => run.at(u, y, o)),
        quad.map(([u, y]) => plainUv(run, u, y, 0, dv)),
        quad.map(([u, y, ground]) => weathered(lit(y, ground), run.courseU(u), y)),
        run.outward,
      );
    }
    // Ledge: bright at its lip, dark where the next course stands on it.
    const ledge = [[p(next), next, 0.58], [q(next), next, 0.58], [q(o), o, 1], [p(o), o, 1]] as const;
    out.face(
      ledge.map(([u, d]) => run.at(u, top, d)),
      ledge.map(([u, d]) => plainUv(run, u, d)),
      ledge.map(([u, , shade]) => weathered(shade, run.courseU(u), top)),
      [0, 1, 0],
    );
    for (const [u, end, sign, beside] of [[u0, start, -1, before], [u1, stop, 1, after]] as const) {
      if (end !== 'cap') continue;
      const covered = beside?.courses.find(([, d]) => Math.abs(d - o) < 1e-6)?.[0];
      const y0 = Math.max(from, covered !== undefined && beside ? Math.max(covered, beside.bottom) : from);
      if (top - y0 < 0.05) continue;
      const cheek = [[0, y0, 0.6], [o, y0, 0.7], [o, top, 0.92], [0, top, 0.8]] as const;
      out.face(
        cheek.map(([d, y]) => run.at(u, y, d)),
        cheek.map(([d, y]) => [d / 11.5, y / 9.2]),
        cheek.map(([, y, shade]) => weathered(shade, run.courseU(u), y)),
        [run.along[0] * sign, 0, run.along[1] * sign],
      );
    }
    from = top;
  });
}

/**
 * Lay stepped foundation courses along a wall. Tops sit on whole ashlar courses, so the socle climbs the
 * hill in level steps. Its foot goes under the lowest ground that any terrain can draw.
 */
export function laySocle(out: ShadedFaces, run: WallRun, u0: number, u1: number, unit: number, stepLen: number, ceiling: number): SocleStep[] {
  const n = Math.max(1, Math.round((u1 - u0) / Math.min(stepLen, BLOCK * 2)));
  const steps = Array.from({ length: n }, (_, i): SocleStep => {
    const p = mix(u0, u1, i / n), q = mix(u0, u1, (i + 1) / n);
    return { u0: p, u1: q, ...socleCourses(run.groundOver(p, q), unit, ceiling) };
  });
  steps.forEach((step, i) => laySocleStep(out, run, step, steps[i - 1], steps[i + 1]));
  return steps;
}

/** Length of the corner blocks of a socle along each wall. The stepped runs stop against them. */
export const SOCLE_CORNER = 3.2;

/** The mitre between two walls, from the angle between their outward normals. */
export function mitreBetween(p: WallRun, q: WallRun): End {
  const cos = p.outward[0] * q.outward[0] + p.outward[2] * q.outward[2];
  return { mitre: Math.sqrt((1 - cos) / (1 + cos)) };
}

/** Corner blocks of a socle. Both sides share one height and one mitre, so the courses turn the corner without a joint. */
export function laySocleCorner(out: ShadedFaces, p: WallRun, pStop: boolean, q: WallRun, qStop: boolean, unit: number, ceiling: number): [SocleStep, SocleStep] {
  const sides = [[p, pStop], [q, qStop]] as const;
  const range = (run: WallRun, stop: boolean): [number, number] => (stop ? [run.len - SOCLE_CORNER, run.len] : [0, SOCLE_CORNER]);
  const grounds = sides.map(([run, stop]) => {
    const [u0, u1] = range(run, stop);
    return run.groundOver(u0 - (stop ? 0 : 1.5), u1 + (stop ? 1.5 : 0));
  });
  // A little prouder than the runs beside it, so that no two faces share a plane.
  const block = socleCourses({ min: Math.min(...grounds.map((g) => g.min)), max: Math.max(...grounds.map((g) => g.max)) }, unit, ceiling, 0.14);
  const mitre = mitreBetween(p, q);
  const [onP, onQ] = sides.map(([run, stop]): SocleStep => {
    const [u0, u1] = range(run, stop);
    const step: SocleStep = { u0, u1, ...block };
    laySocleStep(out, run, step, undefined, undefined, stop ? 'cap' : mitre, stop ? mitre : 'cap');
    return step;
  });
  return [onP!, onQ!];
}

// --- Dressing of a wall --------------------------------------------------

/** The string course that caps a retaining wall starts this far below the court on top of it. */
export const CORNICE_DROP = 1.92;
/** Ledge from which the pilasters rise, below the court. On the southern wall it clears the lintels of the Chuldah gates. */
const SILL_DROP = [9.22, 8.47] as const;
const PILASTER = { width: 1.5, out: 0.42, pitch: 4.6 } as const;
const corniceProfile = (crest: number): Uv[] => {
  const foot = crest - CORNICE_DROP;
  return [
    [foot, 0], [foot + 0.14, 0.58], [foot + 0.52, 0.62], [foot + 0.76, 0.84],
    [foot + 1.24, 0.88], [foot + 1.36, 0.98], [foot + 1.62, 0.98], [crest - 0.03, 0],
  ];
};
const sillProfile = (crest: number): Uv[] => {
  const [foot, top] = [crest - SILL_DROP[0], crest - SILL_DROP[1]];
  return [[foot, 0], [foot + 0.12, 0.54], [foot + 0.36, 0.6], [top, 0]];
};
const pierSpan = (crest: number): [number, number] => [crest - SILL_DROP[1] - 0.45, crest - CORNICE_DROP + 0.17];

type Spans = readonly (readonly [number, number])[];
export interface WallDress {
  readonly start: End;
  readonly stop: End;
  /** Stretches that stay plain, without sill and pilasters. */
  readonly blocked?: Spans;
  readonly corniceGaps?: Spans;
  readonly openings?: readonly Opening[];
}

/**
 * Lay the whole outer face of a retaining wall whose court is at `crest`: coursed facing below, flat pilasters over a
 * sloped ledge above, and a string course at the top. This is the known Herodian treatment of such a wall
 * (Me'aras HaMachpelah in Chevron still stands with it).
 */
export function dressWall(out: ShadedFaces, run: WallRun, crest: number, { start, stop, blocked = [], corniceGaps = [], openings = [] }: WallDress): void {
  const free = (gaps: Spans): [number, number][] => {
    const spans: [number, number][] = [];
    let from = 0;
    for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) {
      if (g0 > from) spans.push([from, g0]);
      from = Math.max(from, g1);
    }
    if (from < run.len) spans.push([from, run.len]);
    return spans;
  };
  const startOf = (u: number): End => (u === 0 ? start : 'cap');
  const stopOf = (u: number): End => (u === run.len ? stop : 'cap');
  for (const [u0, u1] of free(corniceGaps)) layMoulding(out, run, u0, u1, corniceProfile(crest), startOf(u0), stopOf(u1));
  // Pilasters need the sill well above the ground, so they stop where the ridge rises.
  const [sillFoot, sillTop] = [crest - SILL_DROP[0], crest - SILL_DROP[1]];
  const ridge: [number, number][] = [];
  for (let u = 0; u < run.len; u += 2) if (run.groundOver(u, Math.min(run.len, u + 2)).max > sillFoot - 2.4) ridge.push([u, Math.min(run.len, u + 2)]);
  const zones = free([...blocked, ...ridge]).filter(([u0, u1]) => u1 - u0 > 9);
  const [pierFoot, pierHead] = pierSpan(crest);
  for (const [u0, u1] of zones) {
    layMoulding(out, run, u0, u1, sillProfile(crest), startOf(u0), stopOf(u1));
    const [w0, w1] = [u0 === 0 ? 2.4 : 2, u1 === run.len ? 2.4 : 2];
    layPier(out, run, u0, u0 + w0, pierFoot, pierHead, PILASTER.out, startOf(u0), 'cap');
    layPier(out, run, u1 - w1, u1, pierFoot, pierHead, PILASTER.out, 'cap', stopOf(u1));
    const clear = u1 - w1 - u0 - w0 + PILASTER.width;
    const n = Math.max(1, Math.round(clear / PILASTER.pitch));
    const pitch = clear / n;
    for (let i = 0; i < n; i++) {
      const left = u0 + w0 + i * pitch, right = left + pitch - PILASTER.width;
      layBay(out, run, left, right, sillTop, crest - CORNICE_DROP);
      if (i + 1 < n) layPier(out, run, right, right + PILASTER.width, pierFoot, pierHead, PILASTER.out);
    }
    layFacing(out, run, u0, u1, sillFoot, openings);
  }
  for (const [u0, u1] of free(zones)) layFacing(out, run, u0, u1, crest - 1.2, openings);
}

/** Turn the mouldings of a dressed wall a short way round its corner, onto a wall that is plain. */
export function dressReturn(out: ShadedFaces, run: WallRun, crest: number, stop: boolean, mitre: End): void {
  const span = (w: number): [number, number] => (stop ? [run.len - w, run.len] : [0, w]);
  const ends: [End, End] = stop ? ['cap', mitre] : [mitre, 'cap'];
  layMoulding(out, run, ...span(2.9), corniceProfile(crest), ...ends);
  layMoulding(out, run, ...span(2.7), sillProfile(crest), ...ends);
  layPier(out, run, ...span(2.4), ...pierSpan(crest), PILASTER.out, ...ends);
}

/**
 * Rows of the rock collar: metres out from the wall, metres over the ground, shade, and how far the row leaves the
 * highest ground that any terrain draws for the lowest. The last row is always under the hillside.
 */
const COLLAR: readonly (readonly [out: number, rise: number, shade: number, low: number])[] = [
  [0.95, 0.95, 0.4, 0], [1.9, 0.62, 0.6, 0], [3.1, 0.42, 0.8, 0.3], [4.8, 0.27, 0.92, 0.7], [7, 0.13, 1, 1], [9.6, -0.8, 1, 1],
];
/** A collar ends by going into the ground, or at a corner, where `layCollarCorner` goes on. */
type CollarEnd = 'buried' | 'corner';
interface CollarPoint { readonly p: Vec3; readonly uv: Uv; readonly tint: Tint }

/** One point of the collar. `seed` is absent on the line that a wall shares with its corner. */
function collarPoint(x: number, z: number, along: number, k: number, d: number, buried: boolean, seed?: number): CollarPoint {
  const [, rise, shade, low] = COLLAR[k]!;
  const g = groundEnvelopeAt(x, z);
  const roll = (salt: number): number => (seed === undefined ? 0.5 : latticeHash(seed + k * 31, salt));
  // Where the ridge stands level with the court there is no foot of wall to bank against.
  const bank = smooth(-g.max, 4, 8);
  const under = buried || rise < 0 || bank < 0.05;
  const y = under ? g.min - 0.8 : mix(g.max, g.min, low) + rise * bank * (0.55 + roll(5) * 0.9);
  const tone = shade * (0.86 + roll(9) * 0.14);
  const dust = smoothNoise(x / 11, z / 11);
  return { p: [x, y, z], uv: [along / 5.2, d / 5.2], tint: [tone, tone * mix(0.95, 0.99, dust), tone * mix(0.87, 0.97, dust)] };
}

function layCollarGrid(out: ShadedFaces, grid: readonly (readonly CollarPoint[])[]): void {
  for (let i = 0; i + 1 < grid.length; i++) {
    for (let k = 0; k + 1 < COLLAR.length; k++) {
      const a = grid[i]![k]!, b = grid[i + 1]![k]!, c = grid[i + 1]![k + 1]!, d = grid[i]![k + 1]!;
      const tris = (i + k) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
      for (const tri of tris) out.face(tri.map((v) => v.p), tri.map((v) => v.uv), tri.map((v) => v.tint), [0, 1, 0]);
    }
  }
}

/**
 * Bedrock and talus gathered against the foot of a wall. The inner rows stand on the highest ground that the
 * terrain can draw and the outer row is under the lowest, so no edge of it can hang over the hillside.
 */
export function layCollar(out: ShadedFaces, run: WallRun, u0: number, u1: number, start: CollarEnd = 'buried', stop: CollarEnd = 'buried'): void {
  if (u1 - u0 < 3) return;
  const n = Math.max(2, Math.round((u1 - u0) / 3.4));
  const seed = Math.round(run.a[0] * 7 + run.b[1] * 3);
  layCollarGrid(out, Array.from({ length: n + 1 }, (_, i) => COLLAR.map(([o], k) => {
    const end = i === 0 ? start : i === n ? stop : undefined;
    const at = mix(u0, u1, i / n);
    if (end) {
      const [x, , z] = run.at(at, 0, o);
      return collarPoint(x, z, run.courseU(at), k, o, end === 'buried');
    }
    // The bank swells and thins along the wall, and no two rows wander together.
    const swell = k < 2 ? 1 : mix(1, mix(0.55, 1.25, smoothNoise(at / 21, seed)), Math.min(1, i / 3, (n - i) / 3));
    const d = o * swell + (k === 0 ? 0 : (latticeHash(i * 5 + k, seed) - 0.5) * (0.5 + k * 0.5));
    const u = at + (k === 0 ? 0 : (latticeHash(i * 3 + 1, seed + k * 13) - 0.5) * 2);
    const [x, , z] = run.at(u, 0, d);
    return collarPoint(x, z, run.courseU(u), k, d, false, i * 7 + seed);
  })));
  // Fallen blocks and boulders, sunk into the slope.
  const count = Math.round((u1 - u0) / 5.5);
  for (let i = 0; i < count; i++) {
    const h = (k: number): number => latticeHash(i * 17 + k, seed + 71);
    const u = mix(u0 + 2, u1 - 2, (i + 0.15 + h(1) * 0.7) / count);
    const o = 1.9 + h(2) * h(2) * 7;
    const size = 0.32 + h(3) * h(3) * 0.95;
    const [x, , z] = run.at(u, 0, o);
    const g = groundEnvelopeAt(x, z);
    if (g.max < -6) layBoulder(out, [x, mix(g.max, g.min, smooth(o, 2, 6)) + size * 0.2, z], size, seed + i * 41);
  }
}

/** The collar round an outer corner: a fan between the last row of one wall and the first row of the next. */
export function layCollarCorner(out: ShadedFaces, p: WallRun, pStop: boolean, q: WallRun, qStop: boolean): void {
  const corner = pStop ? p.b : p.a;
  const turn = Math.acos(clamp01(p.outward[0] * q.outward[0] + p.outward[2] * q.outward[2]));
  const n = 7;
  const from = p.courseU(pStop ? p.len : 0);
  layCollarGrid(out, Array.from({ length: n + 1 }, (_, i) => COLLAR.map(([o], k) => {
    const t = i / n;
    if (i === 0 || i === n) {
      const [x, , z] = i === 0 ? p.at(pStop ? p.len : 0, 0, o) : q.at(qStop ? q.len : 0, 0, o);
      return collarPoint(x, z, from + t * 9, k, o, false);
    }
    // Turn evenly from one outward direction to the other.
    const [f, g] = [Math.sin((1 - t) * turn) / Math.sin(turn), Math.sin(t * turn) / Math.sin(turn)];
    const d = o * (k < 2 ? 1.15 : 1) + (k === 0 ? 0 : (latticeHash(i * 5 + k, Math.round(corner[0])) - 0.5) * (0.4 + k * 0.4));
    const x = corner[0] + (p.outward[0] * f + q.outward[0] * g) * d, z = corner[1] + (p.outward[2] * f + q.outward[2] * g) * d;
    return collarPoint(x, z, from + t * 9, k, d, false, i * 11 + Math.round(corner[1]));
  })));
}

const BOULDER = new THREE.IcosahedronGeometry(1, 1);
function layBoulder(out: ShadedFaces, [cx, cy, cz]: Vec3, size: number, seed: number): void {
  const p = BOULDER.getAttribute('position');
  const spin = latticeHash(seed, 1) * 6.283, long = 1 + latticeHash(seed, 2) * 0.5, flat = 0.6 + latticeHash(seed, 3) * 0.3;
  const point = (i: number): Vec3 => {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // The same corner of two facets must move the same way, so the dent depends on its place alone.
    const r = size * (0.76 + 0.36 * latticeHash(Math.round(x * 50) + Math.round(y * 50) * 131, Math.round(z * 50) + seed));
    const lx = x * r * long, lz = z * r;
    return [cx + lx * Math.cos(spin) - lz * Math.sin(spin), cy + y * r * flat, cz + lx * Math.sin(spin) + lz * Math.cos(spin)];
  };
  const tone = 0.82 + latticeHash(seed, 4) * 0.18;
  for (let i = 0; i < p.count; i += 3) {
    const pts = [point(i), point(i + 1), point(i + 2)];
    const mid: Vec3 = [
      (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) * Math.cos(spin) - (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) * Math.sin(spin),
      p.getY(i) + p.getY(i + 1) + p.getY(i + 2),
      (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) * Math.sin(spin) + (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) * Math.cos(spin),
    ];
    out.face(
      pts,
      pts.map((q) => [(q[0] + q[1] * 0.6) / 3.1, (q[2] - q[1] * 0.7) / 3.1]),
      pts.map((q) => {
        const k = tone * mix(0.5, 1, smooth(q[1] - cy, -size * 0.45, size * 0.35));
        return [k, k * 0.965, k * 0.9];
      }),
      mid,
    );
  }
}

/** Pale Judean bedrock for the collar: the rock texture of the library, washed towards the dust of the hill. */
export function bedrockMaterial(materials: MaterialLibrary, name: string): THREE.MeshStandardMaterial {
  const src = materials.evenHaShtiyah;
  const rock = src.clone();
  rock.name = name;
  rock.onBeforeCompile = src.onBeforeCompile;
  rock.customProgramCacheKey = src.customProgramCacheKey;
  rock.defines = { ...rock.defines, TB_NO_POINT_LIGHTS: '' };
  rock.color.setRGB(1.16, 1.2, 1.24);
  rock.roughness = 1;
  rock.vertexColors = true;
  return rock;
}

// --- Paving --------------------------------------------------------------

/** Keep the part of a convex outline on the inner side of a line: (p - at) . n >= 0. */
export function clipHalf(poly: readonly Point2[], at: Point2, n: Point2): Point2[] {
  const side = (p: Point2): number => (p[0] - at[0]) * n[0] + (p[1] - at[1]) * n[1];
  const kept: Point2[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    const a = side(p), b = side(q);
    if (a >= 0) kept.push(p);
    if (a > 0 !== b > 0 && Math.abs(a - b) > 1e-9) kept.push([mix(p[0], q[0], a / (a - b)), mix(p[1], q[1], a / (a - b))]);
  });
  return kept;
}

const polyArea = (poly: readonly Point2[]): number => {
  let sum = 0;
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]!; sum += p[0] * q[1] - q[0] * p[1]; });
  return Math.abs(sum) / 2;
};

/** What is left of a convex outline outside a convex hole, as convex pieces that do not overlap. */
export function subtractConvex(poly: readonly Point2[], hole: readonly Point2[]): Point2[][] {
  const cx = hole.reduce((s, p) => s + p[0], 0) / hole.length, cz = hole.reduce((s, p) => s + p[1], 0) / hole.length;
  const pieces: Point2[][] = [];
  let rest = [...poly];
  for (let i = 0; i < hole.length && rest.length > 2; i++) {
    const p = hole[i]!, q = hole[(i + 1) % hole.length]!;
    let n: Point2 = [q[1] - p[1], p[0] - q[0]];
    if ((cx - p[0]) * n[0] + (cz - p[1]) * n[1] < 0) n = [-n[0], -n[1]];
    const outside = clipHalf(rest, p, [-n[0], -n[1]]);
    if (outside.length > 2 && polyArea(outside) > 1e-3) pieces.push(outside);
    rest = clipHalf(rest, p, n);
  }
  // Untouched outlines come back whole.
  return rest.length > 2 && polyArea(rest) > 1e-3 ? pieces : [[...poly]];
}

export const rectPoly = (x0: number, x1: number, z0: number, z1: number): Point2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** How a stretch of paving is laid. `turn` sets the flagstone courses north to south. */
export interface Lay { readonly turn?: boolean; readonly du?: number; readonly dv?: number; readonly tone: Tint; readonly uv?: (x: number, z: number) => Uv }
/** Flagstone tile in metres: four courses of 1.4 m. */
export const FLAG_TILE = 5.6;

export function layPaving(out: ShadedFaces, poly: readonly Point2[], y: number, lay: Lay, shade: (x: number, z: number) => number = () => 1): void {
  if (poly.length < 3 || polyArea(poly) < 1e-3) return;
  const { turn = false, du = 0, dv = 0, tone, uv } = lay;
  out.face(
    poly.map(([x, z]) => [x, y, z]),
    poly.map(([x, z]) => (uv ? uv(x, z) : turn ? [z / FLAG_TILE + du, x / FLAG_TILE + dv] : [x / FLAG_TILE + du, -z / FLAG_TILE + dv])),
    poly.map(([x, z]) => {
      const k = shade(x, z) * (0.96 + smoothNoise(x / 34 + 9.1, z / 34 - 2.7) * 0.08 - 0.04);
      return [tone[0] * k, tone[1] * k, tone[2] * k];
    }),
    [0, 1, 0],
  );
}

/** Tones of the court. The bays alternate, and bands, borders and the ways to the gates set them apart. */
export const PAVE_BAY: readonly Tint[] = [[0.95, 0.935, 0.9], [0.885, 0.88, 0.865]];
export const PAVE_BAND: Tint = [0.73, 0.715, 0.69];
export const PAVE_WALK: Tint = [0.93, 0.91, 0.87];
export const PAVE_WAY: Tint = [1, 0.985, 0.95];
