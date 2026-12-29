#!/usr/bin/env node
/**
 * Mikdash Organic Forge v2, batch 1A: the two Kohanim, sculpted dense, rebuilt as a light cage of quads, and baked from the one to the other.
 *
 *   assets-src/models/hero_kohen_lavan_sculpt.glb   Kohen in the white garments: Kesones to the ankles, Avnet of four kinds, Migba'as, barefoot (Shemos 28:40-42)
 *   assets-src/models/hero_kohen_gadol_sculpt.glb   Kohen Gadol in the golden garments: Me'il, Efod, Choshen, Mitznefes and Tzitz over the Kesones (Shemos 28:4-38)
 *
 * All of it is modelled by the code in this file. No scan, no bought model and no picture goes into it.
 *
 *   Stage A, the sculpt. Bodies are distance fields (skull, lids, nostrils, ears, knuckles, toes) that a mesher turns into dense skin. Hair and beard are
 *     hundreds of locks, each a strand-grooved body of its own. Cloth, bands, stones and chains are dense surfaces with their folds, seams and letters.
 *     Every point of the sculpt has its colour, its roughness and its metal.
 *   Stage B, the cage. Each part gets a grid of quads with rows at the joints that bend: neck, shoulder, elbow, wrist, waist, knee, ankle and hem. The
 *     grid is laid on the sculpt. Garments that lie on each other share their columns and their bones, so that none comes through another.
 *   Stage C, the bake. Blender 5.3 casts rays from round the cage onto the sculpt (Cycles, on the CPU): normals, occlusion, roughness and colour. For the
 *     first three the parts stand apart from each other, so a sleeve leaves no mark on the robe behind it; the occlusion is that of the dressed figure.
 *     The normals are baked in the space of the object. Here they are turned into the frame that the viewer derives from place and texture
 *     coordinates, for it gets no tangents. The face, the headwear and the chest have the most texels, for they fill the screen when one stands near.
 *   Stage D, the rig. The twenty bones of src/builders/humanRigGait.ts, up to four weights for a vertex, and a skinned master under GPL-3.0-or-later.
 *
 * Usage:
 *   node scripts/baku/author-forge-v2-kohanim.mjs [--only=kohen_lavan,kohen_gadol] [--draft] [--keep=<dir>] [--sculpt=<dir>] [--parts=<regex>] [--threads=<n>] [--mesh]
 *
 * `--draft` bakes small and leaves the masters of the repository alone. `--keep` copies the masters to a folder. `--sculpt` writes the dense
 * sculpt itself as a GLB and stops there. `--parts` bakes only some parts and leaves the rest of the picture empty: a quick look, not a master.
 * `--mesh` writes the cage without a bake. A full bake of one person takes about five minutes. Then compile the two tiers and look at them:
 *   node scripts/compile-hero-assets.mjs --only=hero_kohen_lavan_sculpt,hero_kohen_gadol_sculpt
 *   blender --background --python scripts/baku/render-clay-turntable.py -- assets-src/models/hero_kohen_lavan_sculpt.glb full.png bust.png
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Document, NodeIO, TextureInfo } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';

const run = promisify(execFile);
const SELF = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(SELF), '../..');
const OUT_DIR = path.join(ROOT, 'assets-src/models');
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync(path.join(os.homedir(), '.local/bin/ba')) ? path.join(os.homedir(), '.local/bin/ba') : 'ba');
const BA_ENV = { ...process.env, BAKU_RUNTIME_DIR: process.env.BAKU_RUNTIME_DIR || '/tmp/baku' };
const BA_TIMEOUT_MS = 900_000;
const COPYRIGHT = 'Copyright (C) contributors of The Third Beis HaMikdash. Clean-room model, GPL-3.0-or-later';
const GENERATOR = 'scripts/baku/author-forge-v2-kohanim.mjs (Blender 5.3)';
const ALL = ['kohen_lavan', 'kohen_gadol'];
/** How coarse the clay is: 1 for the final sculpt, more for a quick look. */
let GRAIN = workerData?.grain ?? 1;

// ---------------------------------------------------------------------------
// Numbers. Metres in the frame of the viewer: +Y up, the person looks to +Z, the soles stand on y = 0. The left side is +X.
// ---------------------------------------------------------------------------

const { PI, sin, cos, abs, sqrt, hypot, min, max, floor, round, ceil } = Math;
const TAU = PI * 2;
const RAD = PI / 180;
const clip = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const mix = (a, b, t) => a + (b - a) * t;
const ramp = (x, a, b) => { const t = clip((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 1 at the middle of a bump, 0 from `w` on. */
const bump = (x, w) => { const t = clip(1 - abs(x) / w); return t * t * (3 - 2 * t); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
/** A hexadecimal sRGB colour as linear numbers. */
const hex = (h) => [16, 8, 0].map((s) => { const c = ((h >> s) & 255) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
/** Repeatable random numbers. */
const dice = (seed) => { let s = (seed * 2654435761) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const LATTICE = new Float32Array(4096);
const ORDER = new Uint16Array(8192);
{
  let seed = 20260613;
  const next = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 4096; i++) { LATTICE[i] = next(); ORDER[i] = i; }
  for (let i = 4095; i > 0; i--) { const j = floor(next() * (i + 1)); const t = ORDER[i]; ORDER[i] = ORDER[j]; ORDER[j] = t; }
  for (let i = 0; i < 4096; i++) ORDER[i + 4096] = ORDER[i];
}
/** Smooth value noise between 0 and 1. */
function noise(x, y, z = 0) {
  const i = floor(x), j = floor(y), k = floor(z);
  let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = ORDER[i & 4095], b = ORDER[(i + 1) & 4095];
  const aa = ORDER[(a + j) & 4095], ab = ORDER[(a + j + 1) & 4095], ba = ORDER[(b + j) & 4095], bb = ORDER[(b + j + 1) & 4095];
  const L = LATTICE, m = 4095;
  const p = (L[(aa + k) & m] * (1 - u) + L[(ba + k) & m] * u) * (1 - v) + (L[(ab + k) & m] * (1 - u) + L[(bb + k) & m] * u) * v;
  const q = (L[(aa + k + 1) & m] * (1 - u) + L[(ba + k + 1) & m] * u) * (1 - v) + (L[(ab + k + 1) & m] * (1 - u) + L[(bb + k + 1) & m] * u) * v;
  return p * (1 - w) + q * w;
}
const cloud = (x, y, z) => 0.6 * noise(x, y, z) + 0.28 * noise(x * 2.1 + 7, y * 2.1, z * 2.1) + 0.12 * noise(x * 4.3, y * 4.3 + 5, z * 4.3);
/** Narrow valleys between broad backs, as folds of cloth and lines of skin have them. Between 0 (in the valley) and 1. */
const ridge = (x, y, z = 0) => { const n = abs(2 * noise(x, y, z) - 1); return 1 - (1 - n) * (1 - n); };

/** Interpolates without overshoot through points of rising x (Fritsch-Carlson), from a table. */
function curve(points, column = 1, samples = 512) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[column]);
  const n = xs.length;
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  const m = xs.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  const [lo, hi] = [xs[0], xs[n - 1]];
  const table = new Float64Array(samples + 2);
  let i = 0;
  for (let s = 0; s <= samples; s++) {
    const x = lo + ((hi - lo) * s) / samples;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    table[s] = ys[i] * (1 + 2 * t) * (1 - t) ** 2 + m[i] * h * t * (1 - t) ** 2 + ys[i + 1] * t * t * (3 - 2 * t) + m[i + 1] * h * t * t * (t - 1);
  }
  table[samples + 1] = table[samples];
  return (x) => { const f = clip((x - lo) / (hi - lo)) * samples; const k = floor(f); return table[k] + (table[k + 1] - table[k]) * (f - k); };
}

// Distance fields: below 0 inside. `smin` joins two of them with a round seam of width k, `smax` cuts one with the other.
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const ball = (x, y, z, a, b, c, r) => hypot(x - a, y - b, z - c) - r;
const egg = (x, y, z, X, Y, Z, a, b, c) => {
  const u = (x - X) / a, v = (y - Y) / b, w = (z - Z) / c;
  const k0 = sqrt(u * u + v * v + w * w);
  const k1 = sqrt((u / a) ** 2 + (v / b) ** 2 + (w / c) ** 2);
  return k1 < 1e-9 ? -min(a, b, c) : (k0 * (k0 - 1)) / k1;
};
/** A round bar from A to B, with a radius at each end. */
const bar = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => {
  const ex = bx - ax, ey = by - ay, ez = bz - az, u = x - ax, v = y - ay, w = z - az;
  const t = clip((u * ex + v * ey + w * ez) / (ex * ex + ey * ey + ez * ez));
  return hypot(u - ex * t, v - ey * t, w - ez * t) - (ra + (rb - ra) * t);
};
const gradient = (field, p, h = 0.0006) => unit([field(p[0] + h, p[1], p[2]) - field(p[0] - h, p[1], p[2]), field(p[0], p[1] + h, p[2]) - field(p[0], p[1] - h, p[2]), field(p[0], p[1], p[2] + h) - field(p[0], p[1], p[2] - h)]);
/** The first way out of a shape along `d`, from a point inside it. */
function leave(field, o, d, far) {
  const at = (r) => field(o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r);
  let [r, last] = [0, 0];
  for (let e = at(0); e < -1e-5; e = at(r)) { last = r; r += min(0.0028, max(-e * 0.9, 3e-5)); if (r > far) return far; }
  for (let i = 0; i < 9 && r - last > 1e-5; i++) { const m = (r + last) / 2; if (at(m) < 0) last = m; else r = m; }
  return r;
}
/** The first touch of a shape, from a point outside it towards `o`. */
function reach(field, o, d, far) {
  let r = far;
  for (let i = 0; i < 64; i++) {
    const e = field(o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r);
    if (e < 2e-5) break;
    r -= max(e * 0.85, 2e-5);
    if (r < 0) return 0;
  }
  return r;
}
/** The direction of a ray round an axis. `b` runs from -1 (back along the axis) over 0 (square to it) to 1. */
const about = (axis, x, y, turn, b) => {
  const [c, s] = [cos(b * PI * 0.5), sin(b * PI * 0.5)];
  const [u, v] = [cos(turn) * c, sin(turn) * c];
  return [x[0] * u + y[0] * v + axis[0] * s, x[1] * u + y[1] * v + axis[1] * s, x[2] * u + y[2] * v + axis[2] * s];
};
const steps = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);

// ---------------------------------------------------------------------------
// The dense sculpt of one part: points with colour, roughness and metal, and quads
// ---------------------------------------------------------------------------

class Clay {
  constructor() { this.pos = new Float32Array(3 << 14); this.tint = new Float32Array(5 << 14); this.count = 0; this.quads = new Uint32Array(4 << 14); this.faces = 0; }

  /** A point. `c`: red, green, blue, roughness, metal. */
  point(x, y, z, c) {
    const i = this.count++;
    if (i * 3 + 3 > this.pos.length) for (const key of ['pos', 'tint']) { const wide = new Float32Array(this[key].length * 2); wide.set(this[key]); this[key] = wide; }
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    for (let k = 0; k < 5; k++) this.tint[i * 5 + k] = c[k];
    return i;
  }

  quad(a, b, c, d) {
    const i = this.faces++;
    if (i * 4 + 4 > this.quads.length) { const wide = new Uint32Array(this.quads.length * 2); wide.set(this.quads); this.quads = wide; }
    this.quads[i * 4] = a; this.quads[i * 4 + 1] = b; this.quads[i * 4 + 2] = c; this.quads[i * 4 + 3] = d;
  }

  /** A grid of nu by nv quads. `make(s, t, p, c)` gives the place and the paint. `turned` faces the other way, and `hole` leaves some out. */
  sheet(nu, nv, make, { turned = false, hole = null } = {}) {
    const base = this.count, p = [0, 0, 0], c = [0, 0, 0, 0.8, 0];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { c[3] = 0.8; c[4] = 0; make(i / nu, j / nv, p, c); this.point(p[0], p[1], p[2], c); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      if (hole?.((i + 0.5) / nu, (j + 0.5) / nv)) continue;
      const q = base + j * (nu + 1) + i;
      if (turned) this.quad(q, q + nu + 1, q + nu + 2, q + 1); else this.quad(q, q + 1, q + nu + 2, q + nu + 1);
    }
  }

  /**
   * The skin of a distance field: one point in each cell of the size `h` that the surface goes through, drawn onto the surface, and a quad across each
   * edge of the lattice that it cuts. Only blocks near the surface are looked at. `paint(p, c)` gives the colours.
   */
  skin(field, [low, high], h, paint, slack = 1.7) {
    const B = 8, n = [0, 1, 2].map((k) => ceil((high[k] - low[k]) / h / B));
    const cells = new Map(), size = n.map((v) => v * B + 1);
    const key = (i, j, k) => (k * size[1] + j) * size[0] + i;
    const corner = new Float64Array((B + 1) ** 3), W = B + 1;
    const p = [0, 0, 0], c = [0, 0, 0, 0.6, 0];
    const half = (B * h) / 2, far = half * sqrt(3) * slack;
    // First whole groups of 4 x 4 x 4 blocks, then the blocks in them.
    const G = 4, groupFar = far * G;
    const edges = [];
    for (let gz = 0; gz < n[2]; gz += G) for (let gy = 0; gy < n[1]; gy += G) for (let gx = 0; gx < n[0]; gx += G) {
      if (abs(field(low[0] + (gx * 2 + G) * half, low[1] + (gy * 2 + G) * half, low[2] + (gz * 2 + G) * half)) > groupFar) continue;
      for (let bz = gz; bz < min(n[2], gz + G); bz++) for (let by = gy; by < min(n[1], gy + G); by++) for (let bx = gx; bx < min(n[0], gx + G); bx++) {
        const [x0, y0, z0] = [low[0] + bx * B * h, low[1] + by * B * h, low[2] + bz * B * h];
        if (abs(field(x0 + half, y0 + half, z0 + half)) > far) continue;
        let [some, every] = [false, true];
        for (let k = 0, i = 0; k < W; k++) for (let j = 0; j < W; j++) for (let m = 0; m < W; m++, i++) { const v = field(x0 + m * h, y0 + j * h, z0 + k * h); corner[i] = v; if (v < 0) some = true; else every = false; }
        if (!some || every) continue;
        for (let k = 0; k < B; k++) for (let j = 0; j < B; j++) for (let m = 0; m < B; m++) {
          const o = (k * W + j) * W + m;
          let [sx, sy, sz, cut] = [0, 0, 0, 0];
          const v = (dx, dy, dz) => corner[o + dx + (dy + dz * W) * W];
          const first = v(0, 0, 0) < 0;
          for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
            let [p0, p1] = [v(0, a, b), v(1, a, b)]; if (p0 < 0 !== p1 < 0) { sx += p0 / (p0 - p1); sy += a; sz += b; cut++; }
            [p0, p1] = [v(a, 0, b), v(a, 1, b)]; if (p0 < 0 !== p1 < 0) { sy += p0 / (p0 - p1); sx += a; sz += b; cut++; }
            [p0, p1] = [v(a, b, 0), v(a, b, 1)]; if (p0 < 0 !== p1 < 0) { sz += p0 / (p0 - p1); sx += a; sy += b; cut++; }
          }
          if (!cut) continue;
          const [i, jj, kk] = [bx * B + m, by * B + j, bz * B + k];
          p[0] = x0 + (m + sx / cut) * h; p[1] = y0 + (j + sy / cut) * h; p[2] = z0 + (k + sz / cut) * h;
          c[3] = 0.6; c[4] = 0;
          paint(p, c);
          cells.set(key(i, jj, kk), this.point(p[0], p[1], p[2], c));
          if (first !== v(1, 0, 0) < 0) edges.push(i, jj, kk, first ? 1 : -1);
          if (first !== v(0, 1, 0) < 0) edges.push(i, jj, kk, first ? 2 : -2);
          if (first !== v(0, 0, 1) < 0) edges.push(i, jj, kk, first ? 3 : -3);
        }
      }
    }
    for (let e = 0; e < edges.length; e += 4) {
      const [i, j, k, way] = [edges[e], edges[e + 1], edges[e + 2], edges[e + 3]];
      const ring = abs(way) === 1 ? [[0, 0, 0], [0, -1, 0], [0, -1, -1], [0, 0, -1]] : abs(way) === 2 ? [[0, 0, 0], [0, 0, -1], [-1, 0, -1], [-1, 0, 0]] : [[0, 0, 0], [-1, 0, 0], [-1, -1, 0], [0, -1, 0]];
      const at = ring.map(([a, b, d]) => cells.get(key(i + a, j + b, k + d)));
      if (at.some((v) => v === undefined)) continue;
      if (way > 0) this.quad(at[0], at[1], at[2], at[3]); else this.quad(at[3], at[2], at[1], at[0]);
    }
  }

  /**
   * A lock of hair or a cord along a path: `path` holds points, `wide(t)` the half width and `flat` the share of it that is the thickness. `up` is the
   * direction away from the skin at each point. `strand(a, t)` between 0 and 1 cuts grooves into it, and `paint(a, t, groove, c)` gives the colours.
   */
  lock(path, { wide, flat = 0.5, up, strand, paint, round: nu = 18, along: nv = 26, groove = 0.3 }) {
    const n = path.length - 1;
    const at = (t) => { const f = min(n - 1e-6, max(0, t * n)), i = floor(f), u = f - i; const [a, b, c, d] = [path[max(0, i - 1)], path[i], path[i + 1], path[min(n, i + 2)]]; return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
    this.sheet(nu, nv, (s, t, p, c) => {
      const m = at(t), way = unit(sub(at(min(1, t + 0.03)), at(max(0, t - 0.03))));
      const f = min(n - 1e-6, t * n), i = floor(f), out0 = lerp3(up[i], up[i + 1], f - i);
      const side = unit(cross(way, out0)), out = cross(side, way);
      const a = s * TAU, r = wide(t), g = strand(a, t);
      const k = r * (1 - groove * (1 - g));
      for (let q = 0; q < 3; q++) p[q] = m[q] + (side[q] * cos(a) + out[q] * sin(a) * flat) * k;
      paint(a, t, g, c);
    }, { turned: true });
  }

  done() { return { pos: this.pos.slice(0, this.count * 3), tint: this.tint.slice(0, this.count * 5), quads: this.quads.slice(0, this.faces * 4) }; }
}

// ---------------------------------------------------------------------------
// The body. One set of joints for both, for a man of 1.75 m; `figure()` scales the finished person.
// ---------------------------------------------------------------------------

const EYE = [0, 1.632, 0.008];
/** Cloth that no light reaches. */
const DARK = hex(0x1b1b20);
const JOINT = {
  root: [0, 0, 0], pelvis: [0, 0.935, 0], spine: [0, 1.04, -0.006], chest: [0, 1.2, -0.012], neck: [0, 1.478, -0.02], head: [0, 1.552, -0.012],
  shoulder: [0.045, 1.405, -0.012], upperArm: [0.178, 1.375, -0.006], forearm: [0.2295, 1.086, -0.018], hand: [0.2475, 0.826, 0.031],
  thigh: [0.092, 0.9, 0], shin: [0.095, 0.492, 0.012], foot: [0.097, 0.088, -0.02],
};
/** [name, parent, head, tail]. The names are the contract with src/builders/humanRigGait.ts. */
const BONES = (() => {
  const J = JOINT;
  const side = (p, s) => [p[0] * s, p[1], p[2]];
  const list = [['root', null, J.root, [0, 0.12, 0]], ['pelvis', 'root', J.pelvis, J.spine], ['spine', 'pelvis', J.spine, J.chest], ['chest', 'spine', J.chest, J.neck], ['neck', 'chest', J.neck, J.head], ['head', 'neck', J.head, [0, 1.745, -0.012]]];
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    list.push([`shoulder${n}`, 'chest', side(J.shoulder, s), side(J.upperArm, s)], [`upperArm${n}`, `shoulder${n}`, side(J.upperArm, s), side(J.forearm, s)],
      [`forearm${n}`, `upperArm${n}`, side(J.forearm, s), side(J.hand, s)], [`hand${n}`, `forearm${n}`, side(J.hand, s), side([0.253, 0.73, 0.05], s)],
      [`thigh${n}`, 'pelvis', side(J.thigh, s), side(J.shin, s)], [`shin${n}`, `thigh${n}`, side(J.shin, s), side(J.foot, s)], [`foot${n}`, `shin${n}`, side(J.foot, s), side([0.1, 0.02, 0.12], s)]);
  }
  return list;
})();

/** Weave of linen or wool: slubs along both threads. About 0 in the middle. */
const weave = (a, b, k = 1) => 0.5 * (noise(a * 900 * k, b * 170 * k, 3) + noise(a * 170 * k, b * 900 * k, 8)) - 0.5;
/** How far a place in a plane is from a line between two others. */
const segment = (x, y, ax, ay, bx, by) => { const ex = bx - ax, ey = by - ay, t = clip(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)); return hypot(x - ax - ex * t, y - ay - ey * t); };

/** Moves a place along the slope of a field until the field has the value `level` there. */
function settle(field, p, level = 0, turns = 4) {
  let q = p;
  for (let i = 0; i < turns; i++) { const e = field(q[0], q[1], q[2]) - level; if (abs(e) < 2e-5) break; q = add(q, gradient(field, q), -e * 0.92); }
  return q;
}
/**
 * The path of a lock: it starts on a surface and grows the way that `way(p, t, normal)` gives, `long` in all, at the height `lift(t)` above the surface.
 * With `free` above 0 it leaves the surface where that falls away under it, as the ends of a beard do.
 */
function trail(field, start, { way, long, lift, free = 0, n = 9 }) {
  const path = [], up = [];
  let p = settle(field, start);
  for (let i = 0; i <= n; i++) {
    const t = i / n, g = gradient(field, p);
    path.push(add(p, g, lift(t))); up.push(g);
    const d = way(p, t, g), along = dot(d, g);
    p = add(p, unit(add(d, g, -along * (along > 0 ? 1 - free * t : 1))), long / n);
    if (field(p[0], p[1], p[2]) < 0 || free * t < 0.12) p = settle(field, p, 0, 3);
  }
  return { path, up };
}
/** Turns a direction round an axis. */
const spin = (d, axis, a) => { const c = cos(a), s = sin(a), k = dot(axis, d) * (1 - c), x = cross(axis, d); return [0, 1, 2].map((i) => d[i] * c + x[i] * s + axis[i] * k); };

/** Lays a lock of hair into the clay. `wide` is its half width. The hair in it runs in some strands, and each strand has a tone of its own. */
function layLock(clay, { path, up }, { wide, flat = 0.55, tone, seed, taper = 0.65, root = 0.55, round: nu = 14, along: nv = 20, groove = 0.42, count = 4 }) {
  const spread = 0.8 + 0.4 * noise(seed * 1.7, 3.1);
  clay.lock(path, {
    wide: (t) => wide * spread * mix(root, 1, ramp(t, 0, 0.3)) * (1 - taper * ramp(t, 0.35, 1)) * (t > 0.86 ? sqrt(max(0.0004, 1 - ((t - 0.86) / 0.14) ** 2)) : 1),
    flat, up, groove, round: nu, along: nv,
    strand: (a, t) => { const g = a * count / 2 + 1.6 * sin(t * 2.2 + seed) + 2.2 * noise(t * 2.4, seed); return 0.72 * abs(cos(g)) ** 0.7 + 0.28 * noise(a * 3.4 + seed, t * 2.6 + a, 5); },
    paint: (a, t, g, c) => { const k = mix(0.42, 1.3, g) * mix(0.75, 1.12, t) * (0.85 + 0.3 * noise(seed * 3.3, 7.7)); for (let i = 0; i < 3; i++) c[i] = tone[i] * k + 0.0025; c[3] = 0.62 - 0.08 * g; },
  });
}

const EX = 0.0316, EY = -0.001, EZ = 0.0724, ER = 0.0138;
/** The slit of the eye: its upper and its lower edge above the line through its corners. */
const lidUp = (ex) => 0.0046 * clip(1 - ((ex + 0.0004) / 0.0141) ** 2) ** 0.58 * (1 - 3 * ex);
const lidLow = (ex) => -0.0041 * clip(1 - ((ex - 0.0004) / 0.0141) ** 2) ** 0.8 * (1 + 7 * ex);

/**
 * The head with its neck, as fields. Places are given from a point between the eyes. `flesh` is the bare head, `beard` the mass of the beard and
 * `mane` that of the hair behind and beside the ears.
 */
/** The head is laid out round this line: the z of its middle at a height. It leans back with the neck. */
const axisOf = (y) => mix(-0.004, -0.034, ramp(-y, 0.05, 0.2));

function anatomy(F) {
  const L = F.beard.length, W = F.beard.width;
  const flesh = (px, y, z) => {
    // Round over the middle line, so that the two halves meet without a crease.
    const x = abs(px), m = hypot(px, 0.006) - 0.0012;
    // Neck: the column, the two muscles from behind the ear to the pit of the throat, the larynx, and the slope to the shoulders.
    let neck = bar(x, y, z, 0, -0.06, -0.024, 0, -0.3, -0.05, 0.0505 * F.neck, 0.0555 * F.neck);
    if (y < -0.03) {
      // Behind, it goes into the collar with room to nod.
      const behind = z - axisOf(y);
      neck += 0.009 * ramp(-y, 0.125, 0.155) * ramp(-behind / (hypot(x, behind) + 1e-9), 0, 0.6);
      neck = smin(neck, bar(x, y, z, 0.05, -0.05, -0.022, 0.0125, -0.198, 0.0085, 0.0085, 0.0062), 0.014);
      neck = smin(neck, ball(x, y, z, 0, -0.147, 0.0125, 0.0118), 0.013);
      neck = smin(neck, bar(m, y, z, 0.01, -0.085, -0.052, 0.07, -0.262, -0.04, 0.0155, 0.024), 0.026);
      neck += 0.003 * bump(hypot(x, (y + 0.2) * 0.8), 0.012) * (z > 0 ? 1 : 0);
      // The neck widens into the collar all round, so that nothing is open between them. The collar is lower in front than behind (NECK).
      if (y < -0.09) {
        const cz = z + 0.026, far = hypot(x, cz) + 1e-9, c = cz / far, front = max(0, c) ** 2, back = max(0, -c) ** 2;
        const edge = -0.134 - 0.03 * front + 0.007 * back, wide = 0.056 - 0.0055 * front - 0.0095 * back;
        neck = smin(neck, (far + 0.62 * max(y - edge, -0.042) - wide) * 0.85, 0.012);
      }
      if (y < -0.155) return neck;
    }
    // Skull, forehead, temples.
    let d = egg(x, y, z, 0, 0.034, -0.014, 0.0755, 0.09, 0.0965);
    if (z > -0.03) {
      d = smin(d, egg(m, y, z, 0.024, 0.052, 0.05, 0.036, 0.031, 0.0285), 0.034);
      d = smax(d, -egg(x, y, z, 0.1, 0.02, 0.047, 0.022, 0.03, 0.03), 0.024);
      // The mass of the face, jaw, chin, cheekbones, cheeks.
      d = smin(d, egg(x, y, z, 0, -0.036, 0.0165, 0.0575, 0.08, 0.0635), 0.028);
      d = smin(d, bar(x, y, z, 0.0525, -0.056, -0.004, 0.0175, -0.0985, 0.0605, 0.0122, 0.0145), 0.022);
      d = smin(d, ball(m, y, z, 0.007, -0.1, 0.0735, 0.0135), 0.016);
      // The muscle that closes the jaw, and the flesh of the cheek before it.
      d = smin(d, egg(x, y, z, 0.0505, -0.036, 0.014, 0.0165, 0.036, 0.029), 0.02);
      d = smin(d, bar(x, y, z, 0.0415, -0.0245, 0.0642, 0.068, -0.011, 0.013, 0.0128 * F.cheek, 0.008), 0.015);
      d = smin(d, egg(x, y, z, 0.0345, -0.046, 0.0505, 0.023, 0.028, 0.0215 * F.full), 0.026);
      if (z > 0.03) {
        // The ridge of the brows, and under it the hollow in which the eye lies.
        d = smin(d, bar(x, y, z, 0.0075, 0.0148, 0.0815, 0.03, 0.0205, 0.0792, 0.0082 * F.brow, 0.0094 * F.brow), 0.012);
        d = smin(d, bar(x, y, z, 0.03, 0.0205, 0.0792, 0.0515, 0.0125, 0.0565, 0.0094 * F.brow, 0.0072), 0.013);
        d = smax(d, -egg(x, y, z, EX + 0.0006, -0.0032, 0.1044, 0.0178, 0.0138, 0.0188), 0.0105);
        const ex = x - EX, ey = y - EY - 0.085 * ex;
        if (abs(ex) < 0.028 && abs(ey) < 0.024) {
          d = smin(d, ball(x, y, z, EX, EY, EZ, ER + 0.0017), 0.0038);
          const up = lidUp(ex), low = lidLow(ex), side = ramp(abs(ex), 0.0225, 0.013);
          // The fold over the upper lid, the fat above it, and the edge of the socket under the lower lid.
          d += side * (0.0013 * bump(ey - up * 0.72 - 0.0046, 0.0013) - 0.0011 * F.lid * bump(ey - up * 0.72 - 0.0078, 0.0038));
          d += side * (0.0005 * bump(ey - low + 0.0034, 0.0011) + (0.0006 + 0.0007 * F.age) * bump(ey - low + 0.0088 + 0.12 * abs(ex), 0.0026) - (0.0004 + 0.0006 * F.age) * bump(ey - low + 0.0056, 0.0028));
          // The hollow that runs from the inner corner down over the cheek.
          d += 0.0011 * bump(segment(x, y, EX - 0.0125, EY - 0.006, EX + 0.004, EY - 0.0185), 0.0048);
          const slit = min(up - ey, ey - low);
          d = smax(d, min(slit, z - EZ + 0.004), 0.0006);
          d = smin(d, max(ball(x, y, z, EX - 0.0124, EY - 0.0003, EZ + 0.0062, 0.0021), -ey - 0.0026), 0.0008);
        }
        // Nose: the bone, the back, the tip; then the wings, the nostrils and the bar between them.
        const g = F.nose;
        if (x < 0.034 && y < 0.03 && y > -0.066) {
          let n = bar(x, y, z, 0, 0.0125, 0.0818, 0, -0.012, 0.086 + 0.004 * g, 0.0062, 0.0062);
          n = smin(n, bar(x, y, z, 0, -0.012, 0.086 + 0.004 * g, 0, -0.0345, 0.0795 + 0.0195 * g, 0.0062, 0.0074), 0.006);
          n = smin(n, ball(x, y, z, 0.0022, -0.0365, 0.0798 + 0.02 * g, 0.0084 * g), 0.006);
          n = smin(n, egg(x, y, z, 0.0095, -0.038, 0.0845, 0.0085, 0.0088, 0.0125), 0.007);
          // Its sides slope down to the face.
          n = smin(n, bar(x, y, z, 0, 0.008, 0.072, 0, -0.034, 0.078, 0.0105, 0.0148), 0.008);
          d = smin(d, n, 0.0085);
          let wing = egg(x, y, z, 0.0124 * g, -0.0402, 0.0868, 0.0056, 0.0066, 0.0092);
          wing = smin(wing, bar(x, y, z, 0, -0.0445, 0.097, 0, -0.0485, 0.0878, 0.0031, 0.0033), 0.003);
          d = smin(d, wing, 0.0034);
          d = smax(d, -egg(x, y, z, 0.0066 * g, -0.0485, 0.0925, 0.0031, 0.0058, 0.0056), 0.0022);
          d += 0.0009 * bump(hypot(x - 0.0182 * g, (y + 0.0395) * 0.7) , 0.0036) * (z > 0.07 ? 1 : 0);
        }
        // Mouth: the round of the teeth, the lips, the line between them, the groove above and the hollow below.
        if (x < 0.045 && y < -0.036 && y > -0.1) {
          d = smin(d, egg(x, y, z, 0, -0.063, 0.071, 0.0265, 0.0205, 0.0212), 0.015);
          let lip = bar(x, y, z, 0.0025, -0.0605, 0.0938, 0.0232, -0.0655, 0.0795, 0.0042 * F.lips, 0.0014);
          lip = smin(lip, ball(x, y, z, 0.0045, -0.0592, 0.0935, 0.0036 * F.lips), 0.003);
          lip = smin(lip, bar(x, y, z, 0.002, -0.0714, 0.0922, 0.0212, -0.0672, 0.0792, 0.0053 * F.lips, 0.0016), 0.0012);
          d = smin(d, lip, 0.0046);
          const on = ramp(0.0262 - x, 0, 0.004) * (z > 0.068 ? 1 : 0);
          d += on * 0.0024 * bump(y + 0.0656 + 0.0008 * bump(x, 0.006) - 1.1 * x * x, 0.0014);
          d += 0.0011 * bump(hypot(x - 0.0268, y + 0.0665), 0.0036);
          d += (0.0011 * bump(x, 0.0036) - 0.0005 * bump(x - 0.0058, 0.0026)) * ramp(-y, 0.0475, 0.051) * ramp(y, -0.0588, -0.0555);
          d += 0.0016 * bump(y + 0.0832, 0.0065) * ramp(0.024 - x, 0, 0.012);
        }
        // From the wing of the nose past the corner of the mouth, and the lines of the years.
        const fold = segment(x, y, 0.0188, -0.0375, 0.0322, -0.0665);
        const outer = x - 0.0188 - (-0.0375 - y) * 0.462;
        d += (0.0006 + 0.0012 * F.age) * bump(fold, 0.0046) - (0.0008 + 0.0009 * F.age) * bump(fold - 0.005, 0.006) * (outer > 0 ? 1 : 0);
        if (F.age > 0 && y > -0.03) {
          const lines = (y - 0.041 + 0.0016 * sin(x * 55) + 0.0012 * (noise(px * 40, 2) - 0.5)) / 0.0098;
          d += 0.00075 * F.age * bump(lines - round(lines), 0.22) * bump(y - 0.052, 0.024) * ramp(0.05 - x, 0, 0.02) * (0.4 + 0.9 * noise(px * 45, round(lines) * 7.3));
          d += 0.0007 * F.age * bump(x - 0.0068 - 0.1 * (y - 0.02), 0.0016) * bump(y - 0.021, 0.0105);
          const ray = Math.atan2(y - EY, x - EX - 0.006) / 0.24;
          d += 0.0005 * F.age * bump(ray - round(ray), 0.24) * bump(hypot(x - EX - 0.006, y - EY) - 0.0165, 0.0085) * (x > EX + 0.012 ? 1 : 0);
        }
      }
    }
    return smin(d, neck, 0.018);
  };
  const beard = (px, y, z) => {
    const x = abs(px);
    let b = bar(x, y, z, 0.0672, 0.034, 0.013, 0.0622, -0.03, 0.0165, 0.0092, 0.0128);
    b = smin(b, bar(x, y, z, 0.0605, -0.032, 0.013, 0.0465, -0.086, 0.04, 0.0132, 0.0152), 0.018);
    b = smin(b, bar(x, y, z, 0.0465, -0.086, 0.04, 0, -0.1075, 0.0695, 0.0152, 0.0205), 0.022);
    b = smin(b, egg(x, y, z, 0, -0.104 - L * 0.55, 0.062, 0.043 * W, 0.026 + L * 0.5, 0.033), 0.024);
    b = smin(b, egg(x, y, z, 0, -0.108 - L, 0.063, 0.031 * W, 0.022, 0.024), 0.03);
    // The moustache leaves the lip free. The patch under the lower lip joins it to the beard on the chin.
    const m = smin(bar(x, y, z, 0.003, -0.0542, 0.0972, 0.025, -0.0628, 0.0818, 0.0046, 0.0046), bar(x, y, z, 0.025, -0.0628, 0.0818, 0.0365, -0.09, 0.063, 0.0052, 0.0115), 0.008);
    b = smin(b, m, 0.006);
    return smin(b, bar(x, y, z, 0, -0.0815, 0.0868, 0, -0.092, 0.087, 0.0035, 0.008), 0.008);
  };
  const mane = (px, y, z) => {
    const x = abs(px);
    let h = bar(x, y, z, 0.057, -0.004, -0.04, 0.0505, -0.05, -0.042, 0.014, 0.012);
    h = smin(h, bar(x, y, z, 0.0505, -0.05, -0.042, 0, -0.056 - F.nape, -0.079, 0.0125, 0.013), 0.02);
    h = smin(h, bar(x, y, z, 0.056, 0.0, -0.05, 0, -0.01, -0.092, 0.02, 0.022), 0.02);
    h = smin(h, bar(x, y, z, 0.0515, -0.028, -0.048, 0, -0.038, -0.0855, 0.016, 0.0185), 0.02);
    return smin(h, bar(x, y, z, 0.07, 0.045, 0.022, 0.0685, 0.012, 0.012, 0.0045, 0.006), 0.012);
  };
  return { flesh, beard, mane };
}

/** Rows of the light head from T0 down follow its outline and not the height: from T0 to TE down to the edge of the beard or of the hair, and from there under it and along the neck. */
const T0 = 0.42, TE = 0.2;

function head(spec) {
  const F = { brow: 1, nose: 1, lips: 1, cheek: 1, full: 1, neck: 1, lid: 1, age: 0, low: -0.215, top: 0.1, nape: 0.012, rests: [-0.172, -0.152], ...spec };
  const B = F.beard, { flesh, beard, mane } = anatomy(F);
  const skin = hex(F.skin), iris = hex(F.iris), lipTone = hex(F.lipTone);
  const tones = F.hair.map(hex), whiteners = (B.tone ?? F.hair).map(hex);
  const hairy = (x, y, z) => min(beard(x, y, z), mane(x, y, z));
  /** The head with the masses of its hair. The locks lie on it. */
  const mass = (x, y, z) => smin(flesh(x, y, z), hairy(x, y, z), 0.004);
  /** What the cage is laid on: the same with the room that the locks take, and with the eyes closed over by their balls. */
  const hull = (x, y, z) => {
    let d = flesh(x, y, z);
    if (z > EZ - 0.004) { const e = ball(abs(x), y, z, EX, EY, EZ, ER + 0.0011); d = min(d, e); }
    return smin(d, hairy(x, y, z) - 0.0022, 0.004);
  };
  const axis = axisOf;
  const place = curve([[0, F.low], [0.05, F.low + 0.02], [0.3, -0.112], [0.86, 0.036], [1, F.top]]);
  const o3 = [0, 0, 0], ray = [0, 0, 0], outs = new Map();
  /** How far the head stands out from its axis, in one direction and at one height. */
  const standsOut = (turn, y) => {
    const key = `${turn.toFixed(5)},${y.toFixed(5)}`;
    if (!outs.has(key)) { o3[1] = y; o3[2] = axis(y); ray[0] = sin(turn); ray[2] = cos(turn); outs.set(key, reach(hull, o3, ray, 0.19)); }
    return outs.get(key);
  };
  /** Outlines of the lower head, one for each of 96 directions: points `[r, y]` from the height of T0 down, how far along each is, and where the hair ends. */
  let lower = null;
  const outlines = () => {
    if (lower) return lower;
    const n = 96, fall = 9, step = 0.001, y0 = place(T0);
    lower = Array.from({ length: n }, (_, j) => {
      const turn = (j / n) * TAU, points = [];
      let [last, edge] = [0, 0];
      for (let y = y0; y >= F.low - 1e-9; y -= step) {
        const own = standsOut(turn, y);
        // A ledge falls steeply, but not in one step, so that every place has an outline of its own.
        last = max(own, last - fall * step);
        points.push([last, y]);
        const p = [sin(turn) * own, y, axis(y) + cos(turn) * own];
        if (hairy(...p) < flesh(...p)) edge = points.length - 1;
      }
      const long = [0];
      points.forEach(([r, y], i) => { if (i) long.push(long[i - 1] + hypot(r - points[i - 1][0], y - points[i - 1][1])); });
      return { points, long, edge: max(0.045, long[edge]) };
    });
    // The edge runs smoothly round the head.
    for (let turns = 0; turns < 3; turns++) { const e = lower.map((x) => x.edge); lower.forEach((x, i) => { x.edge = 0.25 * e[(i + n - 1) % n] + 0.5 * e[i] + 0.25 * e[(i + 1) % n]; }); }
    return lower;
  };
  const follow = ({ points, long, edge }, t) => {
    const d = t > TE ? (edge * (T0 - t)) / (T0 - TE) : mix(edge, long.at(-1), (TE - t) / TE);
    let [a, b] = [0, long.length - 1];
    while (b - a > 1) { const m = (a + b) >> 1; if (long[m] <= d) a = m; else b = m; }
    const k = clip((d - long[a]) / (long[b] - long[a]));
    return [mix(points[a][0], points[b][0], k), mix(points[a][1], points[b][1], k)];
  };
  const at = (s, t, fine, o) => {
    const k = 2 * s - 1, turn = PI * k * (0.5 + 0.5 * k * k);
    let [r, y] = [0, 0];
    if (t < T0) {
      const all = outlines(), u = (((turn / TAU) % 1) + 1) % 1 * all.length, i = floor(u) % all.length, [p, q] = [follow(all[i], max(0, t)), follow(all[(i + 1) % all.length], max(0, t))];
      r = mix(p[0], q[0], u - floor(u)); y = mix(p[1], q[1], u - floor(u));
    } else { y = place(t); r = standsOut(turn, y); }
    const x = sin(turn) * r, z = axis(y) + cos(turn) * r;
    o[0] = x + EYE[0]; o[1] = y + EYE[1]; o[2] = z + EYE[2];
    if (fine) { const skinAt = flesh(x, y, z), b = beard(x, y, z), m = mane(x, y, z); o[3] = b < skinAt && b <= m ? 1 : 0; o[4] = m < skinAt && m < b ? 1 : 0; }
  };
  const bones = (o, w) => {
    // The beard goes with the head, and the throat behind and under it does not. The end of a long beard rests on the chest (`rests`: between which heights).
    const y = o[1] - EYE[1], front = ramp(o[2] - EYE[2], 0.018, 0.045);
    const h = max(ramp(y, -0.125, -0.07), front * ramp(y, ...F.rests));
    w.head = h; w.neck = (1 - h) * ramp(y, -0.16, -0.1); w.chest = (1 - h) * (1 - ramp(y, -0.16, -0.1));
  };
  const material = (o) => (o[3] > 0.5 || o[4] > 0.5 ? 'hair' : hypot(abs(o[0]) - EX, o[1] - EYE[1] - EY) < 0.0165 && o[2] - EYE[2] > 0.05 ? 'eyes' : 'skin');

  // ---- The sculpt ----
  const world = (p) => [p[0] + EYE[0], p[1] + EYE[1], p[2] + EYE[2]];
  const lift = (path) => path.map(world);
  const paintSkin = (p, c) => {
    const [X, y, z] = [p[0], p[1] - EYE[1], p[2] - EYE[2]], x = abs(X), front = z > 0.03 ? 1 : 0;
    const blot = 0.93 + 0.14 * cloud(X * 70, y * 70, z * 70);
    const warm = clip(0.6 * bump(hypot(x - 0.043, (y + 0.03) * 1.1), 0.03) + 0.75 * bump(hypot(x, y + 0.037), 0.018) * (z > 0.084 ? 1 : 0) + 0.3 * bump(y + 0.1, 0.02) * bump(x, 0.02)) * front;
    const pale = 0.05 * bump(y - 0.045, 0.03) * front;
    const ex = x - EX, ey = y - EY - 0.085 * ex;
    const shade = front * (0.16 * bump(hypot(ex * 0.8, ey + 0.003), 0.021) + (0.1 + 0.08 * F.age) * bump(hypot(ex * 0.6, ey + 0.0095), 0.0062));
    const pore = 0.97 + 0.06 * noise(X * 1700, y * 1700, z * 1700);
    for (let i = 0; i < 3; i++) c[i] = skin[i] * (blot + pale) * pore * (1 - shade * [0.75, 1, 0.92][i]) * mix(1, [1.07, 0.86, 0.79][i], warm * 0.8);
    c[3] = 0.6 - 0.12 * bump(x, 0.03) * (y > -0.045 && front ? 1 : 0) + 0.08 * (noise(X * 600, y * 600, 3) - 0.5);
    const lay = (tone, k, rough) => { for (let i = 0; i < 3; i++) c[i] = mix(c[i], tone[i], k); c[3] = mix(c[3], rough, k); };
    if (front && y < -0.052 && y > -0.08 && x < 0.028) {
      const e = 1 - clip(1 - (x / 0.0255) ** 2), top = -0.0556 - 0.0014 * bump(x, 0.0042) - 0.0098 * e ** 1.25, bottom = -0.0762 + 0.0092 * e ** 1.15;
      const lip = ramp(y, bottom, bottom + 0.002) * ramp(top - y, 0, 0.0014) * ramp(1 - e, 0, 0.1) * (z > 0.07 ? 1 : 0);
      if (lip > 0) lay(lipTone.map((v) => v * (0.9 + 0.2 * noise(X * 800, y * 160, 5)) * (y > -0.0656 ? 0.86 : 1.04)), lip * 0.85, 0.45);
    }
    if (front && abs(ex) < 0.0165 && z > 0.07) {
      // The edges of the lids: dark lashes above, wet red below and in the corner.
      const up = ey - lidUp(ex), low = lidLow(ex) - ey;
      lay([0.02, 0.013, 0.01], 0.92 * bump(up - 0.0002, 0.0012) * ramp(0.0155 - abs(ex), 0, 0.003), 0.55);
      lay([0.26, 0.1, 0.075], 0.6 * bump(low - 0.0002, 0.0009), 0.32);
      lay([0.4, 0.15, 0.12], 0.8 * bump(hypot(ex + 0.0133, ey), 0.0028), 0.3);
    }
    // Under the hair the skin is dark with its roots, and sparse hairs grow past the edge of it.
    const q = min(beard(X, y, z), mane(X, y, z)) - flesh(X, y, z) + 0.0024 * (noise(X * 330, y * 330, z * 330) - 0.5);
    if (q < 0.0035) lay(tones[0].map((v) => v * 0.55 + 0.003), 0.94 * ramp(0.0032 - q, 0, 0.0034), 0.72);
  };
  const box = [[-0.092, F.low, -0.12], [0.092, 0.07, 0.125]];
  const sculpt = [(clay) => {
    const [lo, hi] = [world(box[0]), world(box[1])];
    clay.skin((x, y, z) => { const b = y - EYE[1], c = z - EYE[2]; return min(flesh(x, b, c), hairy(x, b, c) + 0.0012); }, [lo, hi], 0.00055 * GRAIN, paintSkin, 1.9);
    // The balls of the eyes. The clear front stands out a little over the coloured ring.
    for (const side of [1, -1]) clay.sheet(120, 60, (s, t, p, c) => {
      const a = s * TAU, b = (1 - t) * 1.25, w = [sin(b) * cos(a), sin(b) * sin(a), cos(b)];
      const [ex, ey] = [w[0] * ER * side, w[1] * ER], d = hypot(ex - 0.0002, ey - 0.0002);
      // The pupil and the edge of the coloured ring are cut in a little, as a sculptor does, so that the eye looks out of the bare clay too.
      const r = ER + 0.0007 * bump(d, 0.0068) - 0.0019 * ramp(-d, -0.0034, -0.0016) - 0.0009 * bump(d - 0.0058, 0.0011) - 0.0005 * ramp(-d, -0.0056, -0.005);
      p[0] = side * EX + w[0] * r; p[1] = EYE[1] + EY + w[1] * r; p[2] = EYE[2] + EZ + w[2] * r;
      const top = 1 - 0.38 * ramp(ey, 0.001, 0.0052), inner = ramp(-ex, 0.0085, 0.0122), vein = 0.92 + 0.08 * noise(ex * 900, ey * 1500, 3);
      const rays = 0.6 + 0.8 * noise(Math.atan2(ey, ex) * 9, d * 500, 6);
      for (let i = 0; i < 3; i++) {
        let v = mix([0.56, 0.5, 0.45][i] * top * vein * (1 - 0.14 * ramp(abs(ex), 0.006, 0.012)), [0.46, 0.2, 0.16][i], inner * 0.8);
        v = mix(v, iris[i] * top * rays * mix(1.9, 0.4, ramp(d, 0.0034, 0.006)), ramp(-d, -0.0062, -0.0056));
        v = mix(v, 0.003, ramp(-d, -0.0027, -0.0021));
        c[i] = v;
      }
      if (hypot(ex + 0.0018, ey - 0.0019) < 0.0008) for (let i = 0; i < 3; i++) c[i] = 0.75;
      c[3] = 0.08;
    });
  }];

  const sag = (p, s) => [-s * 0.05, -1, 0.16];
  const pick = (die, list) => { const u = die(); return list[min(list.length - 1, floor(u * list.length))]; };
  /** Locks in rows over a part of the head. `sow` gives the starts: how many round, between which turns, and between which heights. */
  const grow = (clay, seed, { rows, from, to, high, low, keep, make }) => {
    const die = dice(seed);
    for (let r = 0; r < rows; r++) {
      const y0 = mix(low, high, (r + 0.5) / rows), n = round(mix(...(keep.count ?? [40, 40]), (r + 0.5) / rows));
      for (let i = 0; i < n; i++) {
        const turn = mix(from, to, (i + 0.5 + 0.8 * (die() - 0.5) + 0.5 * (r % 2)) / n), y = y0 + ((high - low) / rows) * 0.9 * (die() - 0.5);
        const o = [0, y, axis(y)], d = [sin(turn), 0, cos(turn)];
        const p = add(o, d, reach(mass, o, d, 0.19));
        if (!keep.where(p)) { die(); die(); continue; }
        make(clay, p, die, seed * 1000 + r * 100 + i);
      }
    }
  };
  const inBeard = (p) => beard(...p) < mane(...p) && beard(...p) < flesh(...p) + 0.0006;
  // The beard, from the ears to the chin. Long locks from under the chin come first, and the others lie over them.
  for (const [part, low, high, rows] of [[0, -0.108 - L0(B), -0.088, 9], [1, -0.088, -0.02, 11]]) sculpt.push((clay) => grow(clay, 11 + part + F.seed, {
    rows, from: -2.05, to: 2.05, low, high, keep: { count: part ? [58, 34] : [40, 58], where: (p) => inBeard(p) && !(abs(p[0]) < 0.03 && p[1] > -0.0785) },
    make: (c, p, die, id) => {
      const s = Math.sign(p[0]) || 1, x = abs(p[0]), under = ramp(-p[1], 0.075, 0.112), wave = (die() - 0.5) * 2, bend = (die() - 0.5) * 2;
      const long = mix(0.013, 0.021 + B.length * 0.42, under) * (0.75 + 0.5 * die());
      const line = trail(mass, p, {
        long, free: 0.9 * under, lift: (t) => -0.0012 + 0.0040 * ramp(t, 0, 0.65) - 0.0016 * ramp(t, 0.75, 1) + 0.0008 * wave,
        way: (q, t, g) => spin([-s * (0.1 + 0.5 * under * ramp(x, 0.008, 0.04)), -1, mix(0.5, 0.16, under)], g, B.curl * (0.55 * wave + 1.25 * bend * sin(t * 5.2 + wave * 2))),
      });
      layLock(c, { path: lift(line.path), up: line.up }, { wide: mix(0.0021, 0.0033, under) * (0.75 + 0.5 * die()), flat: 0.46, tone: pick(die, x < 0.03 && p[1] < -0.08 ? whiteners : tones), seed: id, count: 7, taper: 0.62, round: 20 });
    },
  }));
  // Under the jaw, where the rows above do not reach.
  sculpt.push((clay) => {
    const die = dice(97 + F.seed);
    for (let i = 0; i < 330; i++) {
      const o = [(die() - 0.5) * 0.112, -0.2, mix(0.004, 0.098, die())], p = add(o, [0, 1, 0], reachUp(mass, o)), wave = (die() - 0.5) * 2;
      if (p[1] > -0.066 || !inBeard(p)) { die(); continue; }
      const line = trail(mass, p, { long: 0.018 * (0.8 + 0.5 * die()), free: 0.4, lift: (t) => -0.001 + 0.0036 * ramp(t, 0, 0.7), way: (q, t, g) => spin([Math.sign(p[0]) * -0.25 * ramp(abs(p[0]), 0.02, 0.05), -0.5, 1], g, B.curl * 0.9 * wave) });
      layLock(clay, { path: lift(line.path), up: line.up }, { wide: 0.0032 * (0.8 + 0.4 * die()), flat: 0.46, tone: pick(die, tones), seed: 1700 + i, count: 7, round: 18 });
    }
  });
  // The moustache: from under the nose outward and down past the corners of the mouth. Then the small beard under the lip.
  sculpt.push((clay) => {
    const die = dice(77 + F.seed);
    for (const s of [1, -1]) for (let r = 0; r < 3; r++) for (let i = 0; i < 17; i++) {
      const u = (i + 0.8 * die()) / 17, x = mix(0.0012, 0.0275, u), y = mix(-0.0512, -0.0605, u * u) - r * 0.0021 + 0.0008 * die();
      const o = [s * x, y, 0.05], p = add(o, [0, 0, 1], reach(mass, o, [0, 0, 1], 0.09)), wave = (die() - 0.5) * 2;
      const line = trail(mass, p, { long: mix(0.0095, 0.017, u) * (0.8 + 0.4 * die()), free: 0.25, n: 7, lift: (t) => -0.0006 + 0.0021 * ramp(t, 0, 0.6) - 0.0009 * ramp(t, 0.7, 1), way: (q, t, g) => spin([s * mix(0.42, 0.72, u), -mix(0.7, 0.95, max(u, t * 0.7)), 0], g, 0.25 * wave + 0.3 * wave * sin(t * 5)) });
      layLock(clay, { path: lift(line.path), up: line.up }, { wide: 0.00135 * (0.8 + 0.5 * die()), tone: pick(die, tones), seed: 500 + r * 40 + i + s, count: 4, round: 10, along: 14 });
    }
    for (let i = 0; i < 26; i++) {
      const x = (die() - 0.5) * 0.02, y = mix(-0.0795, -0.0925, die()), o = [x, y, 0.05], p = add(o, [0, 0, 1], reach(mass, o, [0, 0, 1], 0.09)), wave = (die() - 0.5) * 2;
      const line = trail(mass, p, { long: 0.0105, n: 6, lift: (t) => -0.0004 + 0.002 * t, way: (q, t, g) => spin([0, -1, 0.1], g, 0.4 * wave) });
      layLock(clay, { path: lift(line.path), up: line.up }, { wide: 0.0013, tone: pick(die, whiteners), seed: 700 + i, count: 4, round: 10, along: 12 });
    }
  });
  // The hair behind, down to the nape, and in front of the ears down to the beard.
  sculpt.push((clay) => grow(clay, 31 + F.seed, {
    rows: 9, from: PI - 1.9, to: PI + 1.9, low: -0.06 - F.nape, high: 0.012, keep: { count: [44, 46], where: (p) => mane(...p) < flesh(...p) + 0.001 && p[2] < 0.0 },
    make: (c, p, die, id) => {
      const wave = (die() - 0.5) * 2, way = die() < 0.5 ? 1 : -1, long = (0.021 + 0.010 * die()) * F.locks * mix(0.45, 1, ramp(p[1], -0.06 - F.nape, -0.028)), turnBy = F.curl * (0.7 + 1.0 * die());
      const line = trail(mass, p, { long, free: 0.35, n: 12, lift: (t) => -0.001 + 0.0046 * ramp(t, 0, 0.55) - 0.0018 * ramp(t, 0.7, 1), way: (q, t, g) => spin([0, -1, -0.12], g, 0.3 * wave + way * turnBy * (1.9 * ramp(t, 0.35, 1.05) - 0.5 * ramp(t, 0, 0.4))) });
      layLock(c, { path: lift(line.path), up: line.up }, { wide: 0.0043 * (0.75 + 0.5 * die()), tone: pick(die, tones), seed: id, count: 8, taper: 0.5, along: 26, round: 22, flat: 0.5 });
    },
  }));
  sculpt.push((clay) => {
    const die = dice(53 + F.seed);
    for (const s of [1, -1]) for (let i = 0; i < 74; i++) {
      const y = mix(0.05, -0.03, (i + die()) / 74), z = mix(-0.006, 0.03, die()) + 0.12 * max(0, y);
      const o = [0, y, z], p = add(o, [s, 0, 0], reach(mass, o, [s, 0, 0], 0.12)), wave = (die() - 0.5) * 2;
      if (hairy(...p) > flesh(...p) + 0.0012) continue;
      const line = trail(mass, p, { long: 0.016 + 0.008 * die(), n: 9, lift: (t) => -0.0006 + 0.003 * ramp(t, 0, 0.6) - 0.001 * ramp(t, 0.7, 1), way: (q, t, g) => spin([0, -1, -0.12], g, F.curl * (0.5 * wave + 1.1 * wave * sin(t * 5))) });
      layLock(clay, { path: lift(line.path), up: line.up }, { wide: 0.0025 * (0.8 + 0.4 * die()), flat: 0.46, tone: pick(die, tones), seed: 900 + i + s * 90, count: 6, round: 18 });
    }
    // The brows: short hairs that rise beside the nose and lie flat and outward further on.
    for (const s of [1, -1]) for (let r = 0; r < 5; r++) for (let i = 0; i < 30; i++) {
      const u = (i + die()) / 30, x = mix(0.0088, 0.0525, u), thick = 0.0088 * F.browHair * (1 - 0.72 * ramp(u, 0.45, 1)) * ramp(u, -0.1, 0.12);
      const y = 0.0128 + 0.0066 * sin(clip(u * 1.12) * 2.25) - 0.0046 * ramp(u, 0.6, 1) + thick * ((r + die()) / 5 - 0.5);
      const o = [s * x, y, 0.03], p = add(o, [0, 0, 1], reach(flesh, o, [0, 0, 1], 0.09));
      const line = trail(flesh, p, { long: 0.0072 * (0.7 + 0.5 * die()), n: 4, lift: (t) => -0.0002 + 0.0013 * ramp(t, 0, 0.7), way: (q, t, g) => [s * mix(0.35, 1, ramp(u, 0, 0.35)), mix(1, -0.32, ramp(u, 0, 0.55)) + (die() - 0.5) * 0.3 - (r / 4 - 0.5) * 0.5 * ramp(u, 0, 0.4), 0] });
      layLock(clay, { path: lift(line.path), up: line.up }, { wide: 0.00052, flat: 0.8, tone: pick(die, tones), seed: 1300 + r * 31 + i, count: 1, round: 6, along: 5, groove: 0.1 });
    }
  });
  return { name: 'head', at, bones, material, sculpt, flesh, mass, hull, zoom: 2.5, cage: 0.0075, even: true, skin, tones, whiteners, F };
}
/** How far above a place a shape begins. */
const reachUp = (field, o) => { let r = 0; for (let i = 0; i < 60; i++) { const e = field(o[0], o[1] + r, o[2]); if (e < 2e-5) break; r += max(e * 0.85, 2e-5); if (r > 0.2) break; } return r; };
/** How far the beard goes below the chin. */
const L0 = (B) => B.length + 0.014;

/** The left ear. Its own frame: X to the front, Y up, Z out of the head. Its mirror image is the right ear. */
function ear(face) {
  const pipe = (points, r) => (x, y, z) => { let d = 9; for (let i = 1; i < points.length; i++) { const [a, b] = [points[i - 1], points[i]]; d = min(d, bar(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], r * (a[3] ?? 1), r * (b[3] ?? 1))); } return d; };
  const round = (points, n = 5) => { const xs = points.map((p, i) => [i, ...p, ...(p.length < 4 ? [1] : [])]); const c = [1, 2, 3, 4].map((k) => curve(xs, k)); return steps((points.length - 1) * n).map((t) => c.map((f) => f(t * (points.length - 1)))); };
  const helix = pipe(round([[0.004, -0.003, 0.0005, 0.6], [0.0105, 0.004, 0.0025], [0.0135, 0.016, 0.0045], [0.0085, 0.0272, 0.0062], [-0.002, 0.0312, 0.0072, 1.1], [-0.0115, 0.0255, 0.0078, 1.1], [-0.0162, 0.0135, 0.0078], [-0.0162, 0, 0.007], [-0.0128, -0.0125, 0.0055, 0.9], [-0.0075, -0.0215, 0.004, 0.8]]), 0.00265);
  const inner = pipe(round([[0.0035, 0.0195, 0.0012, 0.6], [-0.0045, 0.0145, 0.0032, 0.9], [-0.0088, 0.006, 0.0048], [-0.0095, -0.004, 0.0052], [-0.0062, -0.0135, 0.0048], [0.0005, -0.0172, 0.0048, 0.9]]), 0.0027);
  const fork = pipe(round([[-0.0058, 0.0245, 0.0025, 0.6], [-0.0078, 0.0155, 0.004, 0.9], [-0.0088, 0.006, 0.0048]]), 0.0024);
  const field = (x, y, z) => {
    let d = egg(x, y, z, -0.0015, 0.0025, -0.0012, 0.0158, 0.0285, 0.0036);
    d = smin(d, egg(x, y, z, 0.0025, -0.0235, 0.0022, 0.0088, 0.0092, 0.0036), 0.008);
    d = smax(d, -egg(x, y, z, 0.001, -0.0045, 0.0062, 0.0082, 0.0112, 0.0088), 0.003);
    d = smin(d, inner(x, y, z), 0.003);
    d = smin(d, fork(x, y, z), 0.003);
    d = smin(d, helix(x, y, z), 0.0022);
    d = smin(d, egg(x, y, z, 0.0108, -0.0052, 0.0038, 0.0034, 0.0052, 0.0034), 0.003);
    return smin(d, egg(x, y, z, 0.0085, -0.002, -0.0045, 0.0085, 0.019, 0.005), 0.005);
  };
  // It stands off the head to the back, by `flare` at a height, and lies closer above, where the cloth presses on it.
  const out = 0.0733, flare = (b) => 0.42 * (1 - 0.62 * ramp(b, 0, 0.018));
  const world = (X, Y, Z) => [out + Z + flare(Y * 0.985 - X * 0.17) * (0.0125 - X), EYE[1] - 0.012 + Y * 0.985 - X * 0.17, EYE[2] - 0.0145 + X * 0.955 + Y * -0.17 - Z * 0.2];
  const local = (x, y, z) => {
    // The way back, by the inverse of the three lines above.
    const b = y - EYE[1] + 0.012, f = flare(b), a = x - out - f * 0.0125, c = z - EYE[2] + 0.0145;
    const X = (c + 0.17 / 0.985 * b + 0.2 * a) / (0.955 - 0.17 * 0.17 / 0.985 - 0.2 * f);
    return [X, (b + 0.17 * X) / 0.985, a + f * X];
  };
  const outline = (a, rho) => {
    const lobe = 1 - 0.34 * ramp(-sin(a), 0.35, 1);
    return [(cos(a) * 0.0172 * lobe - 0.0012 + 0.0024 * ramp(-sin(a), 0.3, 1)) * rho, (sin(a) * 0.0332 + 0.0008) * rho];
  };
  return {
    name: 'ear', material: 'skin', zoom: 1.5, twin: true, even: true, cage: 0.005, cols: 12, rows: [0, 0.3, 0.5, 0.6, 0.72, 1], bones: (o, w) => { w.head = 1; },
    at: (s, t, fine, o) => {
      const rho = t < 0.6 ? t / 0.6 : 1 - (t - 0.6) / 0.4, [X, Y] = outline(s * TAU, rho);
      const Z = t < 0.62 ? min(0.012, max(-0.001, reach(field, [X, Y, -0.004], [0, 0, 1], 0.02) - 0.004)) : mix(0.001, -0.0065, ramp(t, 0.6, 0.72));
      const p = world(X, Y, Z);
      o[0] = p[0]; o[1] = p[1]; o[2] = p[2];
    },
    sculpt: [(clay) => {
      clay.skin((x, y, z) => { const [a, b, c] = local(x, y, z); return field(a, b, c); }, [[0.05, EYE[1] - 0.052, EYE[2] - 0.042], [0.106, EYE[1] + 0.03, EYE[2] + 0.014]], 0.0004 * GRAIN, (p, c) => {
        const [X, Y, Z] = local(...p), deep = ramp(-Z, -0.004, 0.003), edge = ramp(hypot(X + 0.001, Y * 0.5), 0.011, 0.017);
        const k = (0.9 + 0.16 * noise(p[1] * 200, p[2] * 200, 1)) * (1 - 0.22 * deep);
        const red = [1.06, 0.84, 0.77].map((v) => mix(1, v, 0.45 + 0.4 * edge + 0.3 * deep));
        for (let i = 0; i < 3; i++) c[i] = face.skin[i] * k * red[i];
        c[3] = 0.56;
      }, 1.9);
    }],
  };
}

/** Tufts at the lower edge of the beard and a sidelock before each ear (Vayikra 19:27), so that its outline is not smooth in the light mesh either. */
function tufts(list, face) {
  return list.map(({ from, to, wide, flat = 0.6, cols = 6, sweep = 0.003, seed }, i) => {
    const axis = unit(sub(to, from)), y = unit(sub([Math.sign(from[0]), 0, 0], axis.map((v) => v * axis[0] * Math.sign(from[0])))), x = cross(y, axis), long = hypot(...sub(to, from));
    const middle = (t) => { const c = lerp3(from, to, t); const b = sin(t * PI) * 0.0035; return [c[0] + y[0] * b + sweep * sin(t * 3 + seed) * x[0], c[1] + y[1] * b, c[2] + y[2] * b + 0.4 * sweep * sin(t * 3 + seed)]; };
    const girth = (t) => wide * (0.5 + 2 * t * (1 - t)) * (1 - t * t * t) ** 0.55 + 0.0002;
    return {
      name: `tuft${i}`, material: 'hair', zoom: 1.3, cage: 0.004, cols, rows: [0, 0.25, 0.5, 0.75, 0.9, 1], bones: (o, w) => { w.head = 1; },
      at: (s, t, fine, o) => { const c = middle(t), a = s * TAU, r = girth(t); for (let k = 0; k < 3; k++) o[k] = c[k] + (x[k] * cos(a) + y[k] * sin(a) * flat) * r; },
      sculpt: [(clay) => {
        const die = dice(200 + seed), n = 13;
        clay.lock(steps(6).map(middle), { wide: (t) => girth(t) * 0.8, flat, up: steps(6).map(() => y), strand: () => 1, round: 16, along: 16, paint: (a, t, g, c) => { for (let k = 0; k < 3; k++) c[k] = face.tones[0][k] * 0.6 + 0.002; c[3] = 0.7; } });
        for (let j = 0; j < n; j++) {
          const a0 = (j / n) * TAU + die(), curl = (die() - 0.5) * 2, end = 0.82 + 0.24 * die(), begin = 0.16 * die();
          const path = steps(9).map((u) => { const t = mix(begin, end, u), a = a0 + curl * 0.9 * u, r = girth(min(0.97, t)) * mix(0.72, 0.8, u), m = middle(t); return [0, 1, 2].map((k) => m[k] + (x[k] * cos(a) + y[k] * sin(a) * flat) * r); });
          const up = steps(9).map((u) => { const a = a0 + curl * 0.9 * u; return unit([0, 1, 2].map((k) => x[k] * cos(a) + y[k] * sin(a))); });
          const list2 = (die() < 0.6 ? face.whiteners : face.tones);
          layLock(clay, { path, up }, { wide: wide * 0.34 * (0.8 + 0.4 * die()), tone: list2[floor(die() * list2.length)], seed: seed * 37 + j, count: 5, along: round(16 + long * 200) });
        }
      }],
    };
  });
}

/** From where to where along the arm, in metres beyond the wrist, the skin goes over from the forearm to the hand. It begins under the cuff and ends in the palm. */
const WRIST = [-0.014, 0.022];

/**
 * The left hand: palm to the thigh, thumb to the front, fingers a little bent. Its mirror image is the right hand. The light mesh has a palm and five
 * fingers that go into one another; the sculpt is one body, so that no line between them shows.
 */
function hand(face, { grip = 1 } = {}) {
  const W = JOINT.hand;
  const A = unit([0.03, -0.965, 0.2]);
  const N = unit(sub([-1, 0, -0.12], [A[0] * dot([-1, 0, -0.12], A), A[1] * dot([-1, 0, -0.12], A), A[2] * dot([-1, 0, -0.12], A)]));
  const T = unit(cross(A, N))[2] > 0 ? unit(cross(A, N)) : unit(cross(N, A));
  const world = (p, o) => { for (let i = 0; i < 3; i++) o[i] = W[i] + A[i] * p[0] + T[i] * p[1] + N[i] * p[2]; return o; };
  // Local places: along the fingers, towards the thumb, out of the palm.
  const chain = (start, turn, lengths, bends, radii) => {
    const points = [start];
    let bend = 0;
    lengths.forEach((l, i) => { bend += bends[i] * RAD; const p = points[i]; points.push([p[0] + cos(bend) * cos(turn) * l, p[1] + sin(turn) * l, p[2] + sin(bend) * l]); });
    return { points, radii };
  };
  const g = grip;
  const fingers = [
    chain([0.08, 0.027, -0.0008], 0.05, [0.049, 0.0245, 0.0195], [13 * g, 17 * g, 12 * g], [0.0091, 0.0083, 0.0074, 0.0062]),
    chain([0.084, 0.009, -0.0015], 0.01, [0.0535, 0.0275, 0.021], [15 * g, 19 * g, 13 * g], [0.0093, 0.0085, 0.0076, 0.0063]),
    chain([0.0805, -0.0089, -0.0008], -0.03, [0.05, 0.026, 0.0205], [18 * g, 21 * g, 14 * g], [0.0088, 0.008, 0.0071, 0.006]),
    chain([0.073, -0.0253, 0.001], -0.09, [0.0415, 0.0195, 0.018], [21 * g, 23 * g, 14 * g], [0.0078, 0.007, 0.0062, 0.0053]),
  ];
  const thumb = { points: [[0.02, 0.025, 0.006], [0.05, 0.0425, 0.0135], [0.0745, 0.0525, 0.0195], [0.0955, 0.0555, 0.0245]], radii: [0.0135, 0.0112, 0.0093, 0.0074] };
  const all = [...fingers, thumb].map((f, n) => {
    const spans = [0, 1, 2].map((i) => hypot(...sub(f.points[i + 1], f.points[i])));
    return { ...f, n, spans, total: spans[0] + spans[1] + spans[2], axes: [0, 1, 2].map((i) => unit(sub(f.points[i + 1], f.points[i]))) };
  });
  const link = (f, i, x, y, z) => { const [a, b] = [f.points[i], f.points[i + 1]]; return bar(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], f.radii[i], f.radii[i + 1]); };
  const palmField = (x, y, z) => {
    let d = smin(egg(x, y, z, 0.05, 0.003, 0, 0.056, 0.0375, 0.0125), egg(x, y, z, 0.071, 0.0005, -0.001, 0.032, 0.0395, 0.0118), 0.012);
    d = smin(d, egg(x, y, z, 0.038, 0.0215, 0.006, 0.034, 0.0165, 0.0112), 0.014);
    d = smin(d, egg(x, y, z, 0.044, -0.0235, 0.004, 0.036, 0.0135, 0.0098), 0.014);
    // The wrist is broad and flat.
    const thick = mix(0.0192, 0.0118, ramp(x, -0.012, 0.055));
    return smin(d, max((hypot(y / 0.0285, z / thick) - 1) * thick, x - 0.062), 0.014);
  };
  const digit = (f) => (x, y, z) => { let d = 1; for (let i = 0; i < 3; i++) d = smin(d, link(f, i, x, y, z), 0.003); return d; };
  const roots = (x, y, z) => { let d = palmField(x, y, z); for (const f of fingers) d = smin(d, link(f, 0, x, y, z), 0.0065); return smin(d, link(thumb, 0, x, y, z), 0.012); };
  /** Where a finger or the thumb has come out of the palm. There the palm draws back, so that the two skins cross in one clean line. */
  const tuck = (p) => {
    let most = 0;
    for (const f of all) {
      const q = sub(p, f.points[0]), axis = f.axes[0], e = dot(q, axis), big = f.n === 4;
      const off = hypot(q[0] - axis[0] * e, q[1] - axis[1] * e, q[2] - axis[2] * e);
      most = max(most, ramp(e, big ? 0.01 : 0.001, big ? 0.022 : 0.01) * (1 - ramp(off, f.radii[0] * 1.15, f.radii[0] * 1.7)));
    }
    return most;
  };
  /** The place on a finger: how far along it, how much on its back (1) or its inner side (-1), and how far from its middle line. */
  const onFinger = (f, p) => {
    let best = null, before = 0;
    for (let i = 0; i < 3; i++) {
      const q = sub(p, f.points[i]), e = max(i ? 0 : -9, min(i < 2 ? f.spans[i] : f.spans[i] + 0.02, dot(q, f.axes[i]))), rest = sub(q, f.axes[i].map((v) => v * e)), off = hypot(...rest);
      if (!best || off - f.radii[i] < best.gap) { const back = f.n === 4 ? unit([0.2, 0.62, -0.75]) : [f.axes[i][2], 0, -f.axes[i][0]]; best = { gap: off - f.radii[i], along: before + e, back: dot(rest, back) / (off || 1), side: dot(rest, unit(cross(f.axes[i], back))), off, joint: i }; }
      before += f.spans[i];
    }
    return best;
  };
  const nailOn = (f, q) => {
    const last = f.radii[3], long = f.total - 0.004 * (f.n === 4 ? 0.6 : 1);
    return ramp(q.back, 0.28, 0.46) * ramp(q.along, long - last * 1.3, long - last * 1.22) * ramp(long + last * 1.24 - q.along, 0, 0.0009) * ramp(last * 0.86 - abs(q.side), 0, 0.0008);
  };
  /** All of the hand in one body, with what makes a hand of it: knuckles, tendons, veins, creases and nails. */
  const whole = (x, y, z) => {
    let d = smin(egg(x, y, z, 0.05, 0.003, 0, 0.056, 0.0375, 0.0132), egg(x, y, z, 0.071, 0.0005, -0.001, 0.032, 0.0395, 0.0122), 0.012);
    d = smin(d, egg(x, y, z, 0.038, 0.0215, 0.006, 0.034, 0.0165, 0.0115), 0.014);
    d = smin(d, egg(x, y, z, 0.044, -0.0235, 0.004, 0.036, 0.0135, 0.0102), 0.014);
    const high = mix(0.0192, 0.0092, ramp(x, -0.012, 0.085));
    d = smin(d, max((hypot(y / mix(0.0285, 0.033, ramp(x, 0, 0.06)), z / high) - 1) * high, x - 0.088), 0.012);
    const flat = d;
    for (const f of fingers) { if (x > 0.055) d = smin(d, digit(f)(x, y, z), 0.0055); }
    d = smin(d, digit(thumb)(x, y, z), 0.011);
    if (d > 0.006 || d < -0.006) return d;
    const p = [x, y, z];
    if (z < 0.004 && x < 0.1) {
      for (const f of fingers) {
        const [a, b] = f.points[0]; d -= 0.0021 * bump(hypot(x - a - 0.002, (y - b) * 1.15), 0.0098);
        d += 0.0009 * bump(hypot(x - a - 0.004, abs(y - b) - 0.0088), 0.0058);
        d -= 0.0009 * bump(y - b * mix(0.42, 1, ramp(x, 0.012, 0.076)), 0.0052) * ramp(x, 0.012, 0.05) * ramp(0.082 - x, 0, 0.012);
      }
      const vein = (ax, ay, bx, by) => bump(segment(x, y + 0.0014 * sin(x * 210), ax, ay, bx, by), 0.0034);
      d -= 0.00055 * max(vein(0.004, -0.006, 0.036, 0.004), vein(0.036, 0.004, 0.068, 0.018), vein(0.036, 0.004, 0.066, -0.001), vein(0.016, -0.016, 0.06, -0.0175));
      d -= 0.0016 * bump(hypot(x + 0.006, y + 0.0205), 0.0095);
    }
    if (z > 0.002 && x < 0.1) {
      d += 0.0007 * (0.5 + 0.8 * noise(x * 90, y * 90)) * max(bump(x - 0.067 - 0.22 * y - 8 * y * y, 0.0026) * ramp(0.024 - y, 0, 0.016), bump(x - 0.053 + 0.35 * y, 0.0024) * ramp(y, -0.026, -0.006) * ramp(0.026 - y, 0, 0.01), bump(hypot(x - 0.012, y - 0.03) - 0.036, 0.0026) * ramp(x, 0.004, 0.022));
      d += 0.0004 * bump(x + 0.0005 + 5 * y * y, 0.0022);
    }
    for (const f of all) {
      const q = onFinger(f, p);
      if (q.gap > 0.0045 || (f.n < 4 && x < 0.076)) continue;
      // Only where the finger is out of the palm.
      const free = ramp(flat, -0.0015, 0.005);
      if (free <= 0) continue;
      const [j1, j2] = [f.spans[0], f.spans[0] + f.spans[1]];
      for (const [j, k0] of [[j1, 1], [j2, 0.75]]) {
        const e = q.along - j, k = k0 * free;
        if (q.back > 0) { d -= 0.0007 * k * bump(e, 0.0095) * ramp(q.back, 0.1, 0.8); for (const m of [-0.0032, -0.0009, 0.0014, 0.0036]) d += 0.0005 * k * bump(e - m - 0.0004 * sin(q.side * 900), 0.0008) * ramp(q.back, 0.35, 0.75); } else d += free * (0.0008 * bump(e, 0.0015) + 0.0004 * bump(e + 0.0026, 0.0012)) * ramp(-q.back, 0.05, 0.5);
      }
      if (q.back < 0) d -= 0.0008 * free * (bump(q.along - f.total + 0.004, 0.009) + 0.7 * bump(q.along - (j1 + j2) / 2, 0.009)) * ramp(-q.back, 0.1, 0.8);
      const nail = nailOn(f, q), rim = ramp(q.back, 0.05, 0.3) * bump(q.along - f.total + 0.0055, 0.0088);
      d += -0.00045 * nail + 0.0005 * rim * (1 - nail) * bump(abs(q.side) - f.radii[3] * 0.92, 0.0014);
      d += 0.0007 * nail * ramp(abs(q.side) / f.radii[3], 0.1, 1) ** 2;
    }
    return d;
  };
  const bones = (o, w) => { const h = ramp((o[0] - W[0]) * A[0] + (o[1] - W[1]) * A[1] + (o[2] - W[2]) * A[2], ...WRIST); w.handL = h; w.forearmL = 1 - h; };
  const sculpt = [(clay) => clay.skin(whole, [[-0.03, -0.044, -0.026], [0.2, 0.068, 0.075]], 0.0005 * GRAIN, (p, c) => {
    const [x, y, z] = p;
    const k = 0.93 + 0.13 * cloud(x * 110, y * 110, z * 110), palm = ramp(z, 0.003, 0.011) * (x < 0.09 ? 1 : 0);
    let red = ramp(x, 0.07, 0.1) * 0.5, nail = 0, pad = palm, moon = 0;
    for (const f of all) {
      const q = onFinger(f, p);
      if (q.gap > 0.004 || (f.n < 4 && x < 0.076)) continue;
      nail = nailOn(f, q); pad = ramp(-q.back, -0.1, 0.4); red = mix(0.3, 0.75, ramp(q.along, f.total * 0.7, f.total)) + 0.35 * (bump(q.along - f.spans[0], 0.008) + bump(q.along - f.spans[0] - f.spans[1], 0.007)) * ramp(q.back, 0.2, 0.7);
      moon = nail * ramp(q.along, f.total + 0.002, f.total + 0.0035);
    }
    for (let i = 0; i < 3; i++) c[i] = face.skin[i] * k * 0.98 * mix(1, [1.08, 0.97, 0.92][i], pad) * mix(1, [1.05, 0.84, 0.79][i], red);
    c[3] = 0.6 - 0.06 * pad;
    if (nail > 0) { for (let i = 0; i < 3; i++) c[i] = mix(c[i], mix([0.6, 0.35, 0.28][i], [0.72, 0.62, 0.52][i], moon) * (face.skin[0] / 0.53), nail * 0.85); c[3] = mix(c[3], 0.36, nail); }
    const o = world([x, y, z], [0, 0, 0]);
    p[0] = o[0]; p[1] = o[1]; p[2] = o[2];
  }, 2)];
  const p = [0, 0, 0];
  const patches = [{
    name: 'palm', island: 'hand', material: 'skin', zoom: 1.35, twin: true, cage: 0.0036, cols: 12, rows: [0, 0.2, 0.38, 0.5, 0.62, 0.74, 0.84, 0.92, 1], bones, sculpt,
    at: (s, t, fine, o) => {
      const b = ramp(t, 0.72, 1.02) * 0.999;
      const start = [mix(-0.062, 0.076, min(1, t / 0.86)), 0.001, 0];
      const d = about([1, 0, 0], [0, 1, 0], [0, 0, 1], s * TAU, b);
      let r = min(leave(roots, start, d, 0.06), leave(palmField, start, d, 0.06) + 0.004);
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      r -= 0.0035 * tuck(p);
      // Under the sleeve the arm is slimmer, so it stays there when the hand turns up. Nobody sees that part.
      r *= 1 - 0.26 * ramp(-p[0], 0, 0.024);
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      world(p, o);
    },
  }];
  for (const f of all) {
    const own = digit(f), isThumb = f.n === 4, { spans, total } = f;
    const field = (x, y, z) => smin(own(x, y, z), palmField(x, y, z), isThumb ? 0.012 : 0.006);
    patches.push({
      name: `finger${f.n}`, island: 'hand', material: 'skin', zoom: 1.55, twin: true, cage: 0.003, cols: isThumb ? 7 : 6, rows: [0, 0.1, 0.22, 0.4, 0.5, 0.65, 0.76, 0.9, 1], bones,
      at: (s, t, fine, o) => {
        const e = clip((t - 0.02) / 0.86) * total;
        let i = 0, u = e;
        while (i < 2 && u > spans[i]) { u -= spans[i]; i++; }
        const c = lerp3(f.points[i], f.points[i + 1], clip(u / spans[i]));
        const axis = f.axes[i], next = unit(sub(f.points[min(3, i + 2)], f.points[min(2, i + 1)]));
        const ax = i < 2 ? unit(lerp3(axis, next, ramp(u / spans[i], 0.6, 1.4))) : axis;
        const y = unit(cross(ax, [0, 1, 0])), x = cross(y, ax);
        const wide = mix(f.radii[i], f.radii[i + 1], clip(u / spans[i]));
        const d = about(ax, x, y, s * TAU, ramp(t, 0.86, 1.03) * 0.999);
        // The root sinks into the palm, so the two surfaces cross in a clean line.
        const r = leave(field, c, d, wide * (isThumb ? 1.9 : 1.4)) * mix(0.55, 1, ramp(t, 0, 0.13));
        for (let k = 0; k < 3; k++) p[k] = c[k] + d[k] * r;
        world(p, o);
      },
    });
  }
  return patches;
}

/** The left foot with its shin, bare. */
function foot(face, { shinTop = 0.36 } = {}) {
  const J = JOINT.foot;
  const toes = [[-0.0215, 0.0135, 0.116, -0.0245, 0.0125, 0.1655, 0.0132], [-0.002, 0.0125, 0.122, -0.001, 0.0105, 0.1685, 0.0097], [0.0135, 0.0115, 0.117, 0.0165, 0.0098, 0.1585, 0.0091], [0.0275, 0.0108, 0.108, 0.0315, 0.0092, 0.1455, 0.0086], [0.0395, 0.0102, 0.096, 0.0445, 0.009, 0.1285, 0.0083]];
  const shape = (x, y, z) => {
    let d = smin(egg(x, y, z, 0.001, 0.034, -0.046, 0.0315, 0.036, 0.034), bar(x, y, z, 0.001, 0.042, -0.03, 0.004, 0.027, 0.07, 0.03, 0.0255), 0.02);
    d = smin(d, egg(x, y, z, 0.008, 0.017, 0.092, 0.0455, 0.0185, 0.034), 0.02);
    d = smin(d, bar(x, y, z, -0.001, 0.084, -0.008, -0.007, 0.032, 0.088, 0.0265, 0.0175), 0.022);
    return smax(d, -(y - 0.0002), 0.004);
  };
  const ankle = (x, y, z) => smin(smin(bar(x, y, z, 0, 0.075, -0.018, 0, 0.2, -0.026, 0.0335, 0.039), bar(x, y, z, 0, 0.2, -0.026, 0, 0.42, -0.028, 0.039, 0.053), 0.02), smin(ball(x, y, z, 0.029, 0.083, -0.018, 0.0105), ball(x, y, z, -0.028, 0.09, -0.012, 0.0112), 0.004), 0.01);
  const toe = (q, x, y, z, k = 1.06) => bar(x, y, z, q[0], q[1], q[2], q[3], q[4], q[5], q[6] * k, q[6]);
  const whole = (x, y, z) => {
    let t = 1;
    for (const q of toes) t = min(t, toe(q, x, y, z));
    const d = smin(shape(x, y, z), smax(t, -(y - 0.0002), 0.003), 0.0075);
    return smin(d, smax(ankle(x, y, z), y - 0.125, 0.02), 0.024);
  };
  const leg = (x, y, z) => smin(ankle(x, y, z), whole(x, y, z), 0.012);
  const nailOn = (q, x, y, z) => {
    const r = q[6], e = z - q[5];
    return ramp(y, q[4] + r * 0.3, q[4] + r * 0.5) * ramp(r * 0.76 - abs(x - q[3]), 0, 0.0009) * ramp(e, -r * 0.62, -r * 0.55) * ramp(r * 0.66 - e, 0, 0.0008);
  };
  const real = (x, y, z) => {
    // Each toe has a ball in front and a narrow neck, and between them they are free of one another.
    let t = 1;
    for (const q of toes) {
      let d = toe(q, x, y, z, 0.98);
      const e = (z - q[2]) / (q[5] - q[2]);
      d += 0.0011 * bump(e - 0.62, 0.3) - 0.0009 * bump(e - 0.2, 0.26) * ramp(y, 0.012, 0.018);
      d += 0.0006 * (bump((e - 0.24) * 0.05, 0.001) + bump((e - 0.14) * 0.05, 0.001)) * ramp(y, 0.016, 0.02);
      const nail = nailOn(q, x, y, z);
      d += -0.0004 * nail + 0.0006 * nail * ramp(abs(x - q[3]) / q[6], 0.1, 0.8);
      t = min(t, d);
    }
    let d = smin(shape(x, y, z), smax(t, -(y - 0.0002), 0.003), 0.0055);
    d = smin(d, smax(ankle(x, y, z), y - 0.125, 0.02), 0.024);
    if (y > 0.4) return ankle(x, y, z);
    d = smin(d, ankle(x, y, z), 0.012);
    if (d > 0.005 || d < -0.005) return d;
    if (y > 0.018 && z > 0) for (const q of toes) d -= 0.0013 * bump(segment(x, z, q[0] * 0.98, 0.112, q[0] * 0.32 - 0.004, 0.022), 0.0036) * ramp(z, 0.012, 0.04) * ramp(0.112 - z, 0, 0.018);
    d -= 0.0009 * bump(segment(x, z + 0.004 * sin(x * 160), 0.026, 0.06, -0.018, 0.034), 0.0022) * ramp(y, 0.03, 0.045);
    // The tendon of the heel, with a hollow at each side.
    if (z < -0.02 && y > 0.06) d += 0.003 * bump(hypot(abs(x) - 0.0175, (z + 0.043) * 0.8), 0.013) * bump(y - 0.115, 0.06);
    return d;
  };
  const p = [0, 0, 0];
  const bones = (o, w) => { const h = ramp(-o[1], -0.135, -0.075); w.footL = h; w.shinL = 1 - h; };
  const put = (o) => { o[0] = p[0] + J[0]; o[1] = max(0, p[1]); o[2] = p[2] + J[2]; };
  const sculpt = [(clay) => clay.skin((x, y, z) => real(x - J[0], y, z - J[2]), [[J[0] - 0.065, -0.003, J[2] - 0.095], [J[0] + 0.07, min(0.22, shinTop), J[2] + 0.19]], 0.0007 * GRAIN, (w, c) => {
    const [x, y, z] = [w[0] - J[0], w[1], w[2] - J[2]];
    const g = 0.92 + 0.14 * cloud(x * 90, y * 90, z * 90), low = ramp(-y, -0.02, -0.004), red = 0.6 * ramp(z, 0.1, 0.15) + 0.5 * bump(z + 0.06, 0.03);
    for (let i = 0; i < 3; i++) c[i] = face.skin[i] * g * 0.95 * mix(1, [0.86, 0.72, 0.64][i], 0.6 * low) * mix(1, [1.04, 0.86, 0.82][i], red);
    c[3] = 0.64;
    let nail = 0;
    for (const q of toes) nail = max(nail, nailOn(q, x, y, z));
    if (nail > 0) { for (let i = 0; i < 3; i++) c[i] = mix(c[i], [0.62, 0.42, 0.33][i] * (face.skin[0] / 0.53), 0.8 * nail); c[3] = mix(c[3], 0.4, nail); }
  }, 2.2)];
  return [{
    name: 'foot', island: 'foot', material: 'skin', zoom: 1.1, twin: true, cage: 0.0045, cols: 14, rows: [0, 0.1, 0.22, 0.38, 0.54, 0.68, 0.76, 0.84, 0.92, 1], bones, sculpt,
    at: (s, t, fine, o) => {
      const z = mix(-0.052, 0.128, clip((t - 0.13) / 0.62));
      const b = t < 0.24 ? -(1 - ramp(t, -0.03, 0.24)) * 0.999 : ramp(t, 0.62, 1.03) * 0.999;
      const start = [0.006 * ramp(z, 0.02, 0.1), 0.0185 - 0.007 * ramp(z, 0.05, 0.12), z];
      const d = about([0, 0, 1], [1, 0, 0], [0, 1, 0], s * TAU, b);
      const r = leave(whole, start, d, 0.09);
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      put(o);
    },
  }, {
    name: 'shin', island: 'foot', material: 'skin', zoom: 0.55, twin: true, cage: 0.003, cols: 10, rows: steps(2), bones,
    at: (s, t, fine, o) => {
      const y = mix(0.058, shinTop, t), start = [0, y, -0.02], d = [cos(-s * TAU), 0, sin(-s * TAU)];
      const r = leave(leg, start, d, 0.075) - 0.0012 * (1 - ramp(t, 0, 0.2));
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      put(o);
    },
  }];
}

// ---------------------------------------------------------------------------
// Clothes. A ring of cloth is [y at the side, y in front, y behind, half width, depth in front, depth behind, z of its middle].
// ---------------------------------------------------------------------------

const NECK = [[1.498, 1.468, 1.505, 0.061, 0.055, 0.061, -0.018], [1.475, 1.451, 1.485, 0.085, 0.069, 0.077, -0.018], [1.453, 1.433, 1.461, 0.122, 0.083, 0.095, -0.018], [1.427, 1.405, 1.429, 0.16, 0.097, 0.109, -0.016], [1.389, 1.366, 1.385, 0.187, 0.109, 0.118, -0.013], [1.33, 1.318, 1.328, 0.196, 0.121, 0.123, -0.01], [1.25, 1.246, 1.25, 0.194, 0.128, 0.122, -0.008]];
const BELTED = [...NECK, [1.18, 1.176, 1.18, 0.188, 0.131, 0.119, -0.006], [1.145, 1.142, 1.145, 0.176, 0.126, 0.115, -0.005], [1.1, 1.1, 1.1, 0.161, 0.112, 0.105, -0.004], [1.05, 1.05, 1.05, 0.166, 0.119, 0.113, -0.004], [0.94, 0.94, 0.94, 0.171, 0.136, 0.135, -0.003], [0.75, 0.75, 0.75, 0.172, 0.156, 0.158, 0], [0.45, 0.45, 0.45, 0.206, 0.174, 0.174, 0.004], [0.2, 0.2, 0.2, 0.231, 0.193, 0.189, 0.006]];
/** A surface through rings. `turn` is 0 in front and grows to the left; `v` runs from the neck (0) to the hem (1) in even steps of length. */
function loft(rings, hem = null) {
  const list = hem === null ? rings : [...rings.filter((r) => r[1] > hem + 0.02), [hem, hem, hem, ...rings.at(-1).slice(3).map((x, i) => x + (i < 3 ? (rings.at(-1)[0] - hem) * 0.055 : 0))]];
  let long = 0;
  const rows = list.map((r, i) => { if (i) { const b = list[i - 1]; long += 0.5 * (hypot(r[0] - b[0], r[3] - b[3]) + hypot(r[1] - b[1], r[4] - b[4])); } return [long, ...r]; });
  for (const r of rows) r[0] /= long;
  const [yS, yF, yB, a, f, b, z] = [1, 2, 3, 4, 5, 6, 7].map((k) => curve(rows, k));
  const at = (turn, v, o) => {
    const c = cos(turn), s = sin(turn);
    o[0] = a(v) * Math.sign(s) * abs(s) ** 0.9;
    o[2] = z(v) + (c > 0 ? f(v) : -b(v)) * abs(c) ** 0.93;
    o[1] = yS(v) + ((c > 0 ? yF(v) : yB(v)) - yS(v)) * c * c;
    return o;
  };
  const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0], D = [0, 0, 0];
  /** The surface moved outward by `out`. */
  const off = (turn, v, out, o) => {
    at(turn, v, o);
    at(turn + 0.02, v, A); at(turn - 0.02, v, B); at(turn, min(1, v + 0.004), C); at(turn, max(0, v - 0.004), D);
    const n = unit(cross(sub(A, B), sub(D, C)));
    o[0] += n[0] * out; o[1] += n[1] * out; o[2] += n[2] * out;
    return o;
  };
  const level = (y) => { let [lo, hi] = [0, 1]; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (yF(m) > y) lo = m; else hi = m; } return (lo + hi) / 2; };
  return { at, off, level, long, hem: yF(1) };
}

/** Folds that hang from `top` and grow towards the hem: broad ridges with narrow valleys between them. */
const hang = (turn, y, { n, top, deep, seed, long = 0.9 }) => {
  const g = ramp(top - y, 0, long);
  const phase = n * turn + 0.9 * sin(2 * turn + seed) + 2.6 * (noise(sin(turn) * 1.7 + seed, cos(turn) * 1.7, y * 0.9) - 0.5) + 0.7 * sin(turn * 3 + y * 2.2 + seed * 2);
  const x = 0.5 - 0.5 * cos(phase);
  return deep * (0.18 + 0.82 * g) * (0.75 + 0.5 * noise(sin(turn) * 2, cos(turn) * 2, seed)) * (0.62 - x ** 1.6);
};
/** Small gathers close to a belt. */
const gather = (turn, y, belt, seed) => { const d = abs(y - belt); return 0.0052 * (1 - ramp(d, 0.02, 0.17)) * (0.5 - 0.5 * cos(turn * 34 + 3 * noise(sin(turn) * 5 + seed, cos(turn) * 5, y * 6)) - 0.5); };
/** Creases of cloth that was folded and worn. */
const crease = (x, y, z, k = 1) => 0.0034 * k * (abs(noise(x * 13 + 4, y * 7, z * 13) - 0.5) * 2 - 0.5) + 0.0016 * k * (noise(x * 34, y * 15 + z * 9, z * 34) - 0.5);

/** Bones for cloth round the trunk and the legs. Low down it follows the feet, which stay level on the ground, so no hem dips under it. */
function drape(o, w, { legs = 0.78, sleeves = 0.55 } = {}) {
  const x = o[0], y = o[1];
  const top = ramp(abs(x), 0.125, 0.215) * ramp(y, 1.2, 1.37) * sleeves;
  const s = x > 0 ? 'L' : 'R';
  const left = ramp(x, -0.11, 0.11);
  // The hem follows the feet alone. The hips sink a little in every step, and must not press it into the ground.
  const g = mix(legs, 1, ramp(-y, -0.42, -0.08)) * ramp(-y, -0.97, -0.62);
  const chest = ramp(y, 1.1, 1.24), belly = ramp(y, 0.96, 1.08);
  const rest = 1 - g - top;
  w[`upperArm${s}`] = top * 0.62; w[`shoulder${s}`] = top * 0.38;
  w.chest = rest * chest; w.spine = rest * (1 - chest) * belly; w.pelvis = rest * (1 - chest) * (1 - belly);
  const shin = ramp(-y, -0.62, -0.4), foot = ramp(-y, -0.34, -0.12);
  for (const [n, k] of [['L', left], ['R', 1 - left]]) { w[`thigh${n}`] = g * k * (1 - shin); w[`shin${n}`] = g * k * shin * (1 - foot); w[`foot${n}`] = g * k * shin * foot; }
}


const LINEN = hex(0xece6d9), GOLD = [0.92, 0.62, 0.22];
const TECHEILES = hex(0x1a3f86), ARGAMAN = hex(0x67285f), SHANI = hex(0x9e2429), SHESH = hex(0xeee7d8);
const cloth = (c, tone, o, deep = 0) => {
  const g = (0.955 + 0.09 * cloud(o[0] * 9, o[1] * 6, o[2] * 9)) * (1 + 0.15 * weave(o[0] + o[2] * 0.7, o[1])) * (1 + min(0, deep) * 6);
  for (let i = 0; i < 3; i++) c[i] = tone[i] * g;
  // Matt everywhere, a little smoother where it is worn and on the crowns of the threads.
  c[3] = clip(0.89 + 0.17 * (cloud(o[0] * 14 + 3, o[1] * 9, o[2] * 14) - 0.5) - 0.1 * weave(o[0] + o[2] * 0.7, o[1])); c[4] = 0;
};
/** The edge of a cloth that is folded over and sewn: a little thicker, with a line of stitches that draws it together. `d` is the way from the edge. */
const sewn = (d, along, wide, deep = 1) => 0.0007 * ramp(wide - d, -0.0012, 0.0012) - 0.0011 * deep * bump(d - wide, 0.0016) * (0.72 + 0.28 * sin(along * 1100)) + 0.0006 * bump(d - wide * 0.5, wide * 0.6) * (noise(along * 95, 4) - 0.5);

/**
 * What a real gown shows between the broad folds of the light mesh: gathers at the belt that run together into fewer and wider folds, slack over the belt,
 * and the soft creases of worn linen. Each term has narrow valleys between broad backs. `u` is the turn round the body.
 */
const linen = (turn, y, belt, seed, k = 1) => {
  const [a, b] = [sin(turn), cos(turn)], far = abs(y - belt), below = y < belt;
  let f = 0;
  if (belt) {
    const near = 1 - ramp(far, 0.012, below ? 0.15 : 0.1), mid = (1 - ramp(far, 0.1, below ? 0.62 : 0.24)) * ramp(far, 0, 0.03);
    f += 0.0042 * near * (ridge(a * 24 + seed, b * 24, y * 4) - 0.6) + 0.0062 * mid * (ridge(a * 10.5 + seed, b * 10.5, y * 2.1 + 5) - 0.62);
    if (!below) f += 0.004 * bump(y - belt - 0.075, 0.07) * (noise(a * 6, b * 6 + seed, y * 9) - 0.35);
  }
  const low = ramp(-y, -0.95, -0.3);
  f += 0.0052 * low * (ridge(a * 7.2 + 11, b * 7.2 + seed, y * 0.75) - 0.62) + 0.0024 * low * (ridge(a * 15 + 3, b * 15 + seed, y * 0.95) - 0.6);
  // Slanting pulls from the shoulders over the chest and the back.
  const high = ramp(y, 1.12, 1.24) * ramp(-y, -1.45, -1.39);
  f += 0.0036 * high * (ridge(a * 5.2 + y * 3.2 * (a > 0 ? 1 : -1), b * 5.2 + seed, y * 4.2) - 0.62);
  f += 0.0012 * (ridge(a * 9 + y * 7 + seed, b * 9 - y * 4, y * 8) - 0.6) + 0.0007 * (noise(a * 46, b * 46, y * 90) - 0.5);
  // Worn cloth is crumpled a little in every direction.
  f += 0.0021 * (ridge(a * 3.4 + seed + 0.5 * noise(b * 6, y * 9), b * 3.4 + 0.5 * noise(a * 6, y * 9, 4), y * 16) - 0.55) + 0.0009 * (ridge(a * 8.5, b * 8.5 + seed, y * 42) - 0.55);
  return f * k;
};

/**
 * The flat faces of the light mesh of a cloth. A garment that lies on another one takes its place and its bones from them, and not from the smooth shape:
 * then the two move as one, however he bends, and neither comes through the other between two corners.
 */
function facesOf(patch) {
  const [cols, rows] = [patch.cols, patch.rows].map((x) => (Array.isArray(x) ? x : steps(x)));
  const nc = cols.length, P = [], W = [], faces = [], bands = new Map();
  for (const t of rows) for (const s of cols) { const o = new Array(12).fill(0), w = {}; patch.at(s, t, false, o); P.push(o.slice(0, 3)); patch.bones([...o], w, s, t); W.push(w); }
  for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < nc - 1; c++) for (const f of corners(nc, r, c)) {
    const [a, b, d] = f.map((i) => P[i]), area = (b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1]);
    if (max(a[2], b[2], d[2]) < 0.02 || abs(area) < 1e-12) continue;
    faces.push([f, area, a, b, d]);
    for (let k = floor((min(a[1], b[1], d[1]) - 1e-5) * 100); k <= floor((max(a[1], b[1], d[1]) + 1e-5) * 100); k++) bands.set(k, [...(bands.get(k) ?? []), faces.length - 1]);
  }
  const spot = (s, t) => {
    const find = (list, x) => { let i = 0; while (i < list.length - 2 && list[i + 1] <= x) i++; return [i, clip((x - list[i]) / (list[i + 1] - list[i]))]; };
    const [[c, u], [r, v]] = [find(cols, s), find(rows, t)], [a, b, d, e] = [r * nc + c, r * nc + c + 1, (r + 1) * nc + c + 1, (r + 1) * nc + c];
    return u >= v ? [[a, 1 - u], [b, u - v], [d, v]] : [[a, 1 - v], [d, u], [e, v - u]];
  };
  const joined = (list) => { const w = {}; for (const [i, k] of list) for (const n in W[i]) w[n] = (w[n] ?? 0) + W[i][n] * k; return w; };
  return {
    cols, rows, P, W,
    /** The face that one meets who looks at him from in front, at `x` and `y`: how far in front it is, and its bones there. */
    ahead: (x, y) => {
      let best = null;
      for (const n of bands.get(floor(y * 100)) ?? []) {
        const [f, area, a, b, d] = faces[n];
        const u = ((x - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (y - a[1])) / area, v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area;
        if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
        const z = a[2] * (1 - u - v) + b[2] * u + d[2] * v;
        if (!best || z > best.z) best = { z, f, u, v };
      }
      return best && { z: best.z, bones: () => joined([[best.f[0], 1 - best.u - best.v], [best.f[1], best.u], [best.f[2], best.v]]) };
    },
    /** A place of the grid on the flat faces, and the bones there. */
    place: (s, t) => spot(s, t).reduce((p, [i, k]) => add(p, P[i], k), [0, 0, 0]),
    bones: (s, t) => joined(spot(s, t)),
  };
}

/**
 * A robe from the neck to the hem. Its hem turns inward by `turnIn` and up by `turnUp`, so nobody looks through the cloth from below. At the turns
 * `facing.at` the turned cloth goes on up to `facing.up` and comes back to `facing.in` from the outer cloth; `facing.edge` is how much of its distance is left at a turn.
 */
function robe({ name = 'robe', material = 'cloth', form, folds, belt = null, tone = LINEN, relief = null, trim = null, rows = 22, cols = 48, hole = null, seed = 1, sleeves = 0.55, legs = 0.78, zoom = 1, loose = 1, hem = 0.021, neckline = 0.013, favour = null, girdle = null, tuck = 0, seen = null, through = [], turnIn = 0.014, turnUp = 0.075, facing = null }) {
  const lap = 0.045;
  const row = (y) => lap + (1 - lap) * (1 - form.level(y));
  let lines = [0, lap, ...[...steps(rows - 5).map((r) => r * 0.865), 0.91, 0.95, 0.984, 1].slice(1).map((r) => lap + (1 - lap) * r)];
  // `through` moves the row of corners nearest to a height to another height, where another garment begins or ends: `[from, to]`. `[null, to]` adds a row.
  // A sash holds the robe between two heights (`girdle`). There it lies smooth, a row of corners runs along each edge of the sash, and what the sash hides is left out,
  // but for the turns (`seen`) where one looks down behind the sash through a slit of the garment between them.
  // `tuck` is how far the upper part goes down behind the edge of the sash.
  const held = girdle && [row(girdle[0]), row(girdle[1] - tuck)];
  if (held) { for (const t of held) { const near = lines.reduce((best, x, i) => (abs(x - t) < abs(lines[best] - t) ? i : best), 0); lines[near] = t; } lines = [...new Set([...lines, ...held])].sort((a, b) => a - b).filter((t) => t <= held[0] || t >= held[1]); }
  if (facing) lines.splice(1, 0, lap / 2);
  for (const [from, y] of through) { const t = row(y); if (from === null) { lines = [...lines, t].sort((a, b) => a - b); continue; } const at = row(from), near = lines.reduce((best, x, i) => (i > 1 && abs(x - at) < abs(lines[best] - at) ? i : best), 2); lines[near] = t; }
  const free = (y) => (girdle ? ramp(max(girdle[0] - y, y - girdle[1]), 0, 0.07) : 1);
  const shape = (turn, v, fine, o) => {
    form.at(turn, v, o);
    const y = o[1];
    let f = hang(turn, y, folds);
    if (belt) f = f * ramp(abs(y - belt), 0.0, 0.2) + gather(turn, y, belt, seed) + (y > belt ? hang(turn, 1.9 * belt - 0.9 * y, { ...folds, top: belt, deep: folds.deep * 0.75, long: 0.3 }) * ramp(1.4 - y, 0, 0.16) * ramp(y - belt, 0, 0.1) : 0);
    f *= ramp(-y, -1.47, -1.36) * 0.9 + 0.1;
    f += 0.7 * crease(o[0], y, o[2], loose) * ramp(-y, -1.47, -1.4);
    f *= free(y);
    if (fine) {
      f += (0.3 + 0.7 * free(y)) * linen(turn, y, belt, seed, loose) * (0.12 + 0.88 * ramp(v * form.long, 0.012, 0.05));
      f += sewn((1 - v) * form.long, turn * 0.22, hem) + sewn(v * form.long - 0.004, turn * 0.15, neckline, 0.3) + 0.0003 * weave(o[0] + o[2] * 0.7, y) + (relief ? relief(turn, y, o) : 0);
    }
    o[8] = f;
    form.off(turn, v, f - 0.009 * (1 - ramp(v, 0, 0.014)), o);
  };
  const robe = {
    form, belt, shape, folds, legs, girdle, row,
    patch: {
      name, material, zoom, favour, cage: 0.014, cols: Array.isArray(cols) ? cols : steps(cols), rows: lines, fold: lap,
      hole: held ? (s, t) => facing && t < lap / 2 ? !facing.at((s - 0.5) * TAU) || Boolean(hole?.(s, t)) : t > held[0] && t < held[1] ? !seen?.((s - 0.5) * TAU) : Boolean(hole?.(s, t)) : hole,
      at: (s, t, fine, o) => {
        const turn = (s - 0.5) * TAU;
        const inner = clip(1 - t / lap);
        // The way over the edge: in and up, and with `facing` further up.
        const turned = facing ? min(1, 2 * inner) : inner, on = facing ? max(0, 2 * inner - 1) : 0;
        shape(turn, inner > 0 ? 1 - (on ? mix(turnUp, facing.up, on) : turned * turnUp) / form.long : 1 - clip((t - lap) / (1 - lap)), fine, o);
        const r = hypot(o[0], o[2]);
        const k = 1 - ((on ? mix(turnIn, facing.in, on) : turnIn * ramp(turned, 0, 0.25)) * (facing ? facing.edge(turn, on) : 1)) / r;
        o[0] *= k; o[2] *= k;
        o[7] = inner;
      },
      paint: (o, s, t, c) => { cloth(c, tone, o, o[8]); if (trim) trim(o, (s - 0.5) * TAU, c); if (o[7] > 0) for (let i = 0; i < 3; i++) c[i] *= 1 - 0.55 * ramp(o[7], 0, 0.4); },
      bones: (o, w) => drape(o, w, { sleeves, legs }),
    },
  };
  robe.faces = facesOf(robe.patch);
  return robe;
}

/**
 * The left sleeve, from inside its cuff to inside the shoulder. `cap` makes the top wider: where no mantle lies over the shoulder, the sleeve comes out of
 * the robe near the neck, at a flat angle, and leaves no step.
 */
function sleeve({ cap = 0, name = 'sleeve', material = 'cloth', tone = LINEN, cuff = 0.006, rows = 15, cols = 14, zoom = 0.95, seed = 2, under = 0.55, hem = 0.016, slim = 1, beside }) {
  const J = JOINT;
  // The cuff ends at the wrist, where the hand begins (Klei HaMikdash 8:17), and a little before the joint: so it stays round the arm when the hand turns up.
  const W = lerp3(J.hand, J.forearm, cuff / 0.265);
  const path0 = [W, lerp3(J.hand, J.forearm, 0.5), lerp3(J.forearm, J.hand, 0.16), lerp3(J.forearm, J.upperArm, 0.14), lerp3(J.forearm, J.upperArm, 0.55), [0.1905, 1.285, -0.008], [0.1795, 1.331, -0.009], [0.162, 1.359, -0.01], [0.134, 1.377, -0.011], [0.088, 1.384, -0.012]];
  let long = 0;
  const marks = path0.map((p, i) => (long += i ? hypot(...sub(p, path0[i - 1])) : 0));
  const axis = [0, 1, 2].map((k) => curve(path0.map((p, i) => [marks[i], p[k]])));
  const elbow = marks[2] + 0.042, joint = marks[6];
  const girth = curve([[0, 0.0375], [0.06, 0.039], [0.11, 0.0405], [0.17, 0.0435], [elbow, 0.0495], [elbow + 0.12, 0.0555], [joint, 0.0575 + cap], [marks[7], 0.0535 + cap * 1.25], [marks[8], 0.0505 + cap], [long, 0.036]]);
  const lap = 0.085;
  const c = [0, 0, 0], d = [0, 0, 0], flat = curve(beside);
  return {
    name, material, zoom, twin: true, fold: lap, alike: true, cage: 0.011, cols: steps(cols), rows: [0, lap, ...steps(rows - 1).map((r) => lap + (1 - lap) * r).slice(1)],
    at: (s, t, fine, o) => {
      const inner = clip(1 - t / lap);
      const e = clip((t - lap) / (1 - lap)) * long + inner * 0.05;
      for (let k = 0; k < 3; k++) { c[k] = axis[k](e); d[k] = axis[k](min(long, e + 0.012)) - axis[k](max(0, e - 0.012)); }
      const T = unit(d);
      const x = unit([-T[0] * T[2], -T[1] * T[2], 1 - T[2] * T[2]]);
      const y = cross(T, x);
      const a = s * TAU;
      const front = cos(a), out = -sin(a);
      const bend = 1 - ramp(abs(e - elbow), 0.01, 0.105);
      const rings = bend * (0.35 + 0.65 * front) * sin(e * 185 + 2.1 * sin(a + 0.6) + 8 * noise(front * 1.3 + seed, out * 1.3, e * 11)) * (0.4 + 1.1 * noise(front * 2 + 4, out * 2 + seed, e * 16));
      const phase = 4 * a + e * 11 + 3 * noise(front * 1.2, out * 1.2 + seed, e * 5);
      const long2 = (0.5 - (0.5 - 0.5 * cos(phase)) ** 1.5) * (0.35 + 0.65 * ramp(-e, -0.24, -0.02));
      // The cuff itself is even, so that the wrist has the same room on all sides.
      const loose = 0.25 + 0.75 * ramp(e, 0.004, 0.07);
      let r = girth(e) * mix(1, slim, ramp(e, 0.05, 0.12) * ramp(-e, -0.43, -0.34)) + loose * (0.0042 * rings + 0.0036 * long2 + 0.0055 * (noise(front * 2 + seed, out * 2, e * 13) - 0.5) + 0.6 * crease(front * 0.05 + seed, e * 1.1, out * 0.05, 0.8));
      if (fine) {
        // The cloth is pressed together at the elbow and above the cuff, in slanting folds that run out to both sides.
        const slant = e * 30 + 1.1 * front + 0.7 * sin(a * 2 + e * 9);
        const press = 0.35 + 0.95 * (1 - ramp(abs(e - elbow), 0.02, 0.15)) + 0.55 * (1 - ramp(abs(e - 0.07), 0.01, 0.07));
        r += 0.0036 * press * (ridge(slant + seed, front * 1.7, out * 1.7) - 0.62) * ramp(e, 0.012, 0.045);
        r += 0.0030 * (ridge(front * 2.6 + e * 2.4, out * 2.6 + seed, e * 5) - 0.62) * ramp(e, 0.014, 0.05) + 0.0009 * (ridge(front * 4 + e * 14, out * 4 + seed, e * 16) - 0.6) + 0.0004 * (noise(front * 14, out * 14, e * 90) - 0.5);
        r += sewn(e, a * 0.036, hem) * (inner > 0 ? 0 : 1) + 0.0003 * weave(a * 0.045, e);
      }
      o[8] = 0.0042 * rings + 0.005 * long2;
      // Room for the broad front of the wrist, where the thumb begins.
      r += 0.0085 * max(0, front) * (1 - ramp(e, 0.03, 0.12));
      r -= inner * 0.004 * ramp(inner, 0, 0.2);
      for (let k = 0; k < 3; k++) o[k] = c[k] + (x[k] * front + y[k] * sin(a)) * r;
      // Between the arm and the body the cloth is pressed flat, so that it hangs beside the sash and not in it. `beside` says how far out for each height: `[y, x]`.
      const wall = flat(o[1]) + 0.003 * ramp(inner, 0, 0.2); if (o[0] < wall) o[0] = wall - 0.1 * (wall - o[0]);
      o[5] = e; o[7] = inner;
    },
    paint: (o, s, t, k) => { cloth(k, tone, o, o[8]); if (o[7] > 0) for (let i = 0; i < 3; i++) k[i] *= 1 - 0.6 * ramp(o[7], 0, 0.35); },
    bones: (o, w) => {
      const e = o[5];
      const up = ramp(e, elbow - 0.05, elbow + 0.05), over = ramp(e, joint - 0.075, joint + 0.05);
      // Where the sleeve goes under the robe it moves exactly as the robe does (`under`), so its end never shows.
      drape(o, w, { sleeves: under });
      for (const n in w) w[n] *= over;
      const arm = 1 - over;
      // No part of it follows the hand: a hand that bends would press the cuff against the wrist.
      w.forearmL = arm * (1 - up); w.upperArmL += arm * up;
    },
  };
}

/** Avnet: techeiles, argaman, tola'as shani and shesh, woven in figures (Shemos 39:29). Long stripes with a chain of lozenges in the middle; linen at both edges. */
const avnet = (c, along, across) => {
  const f = clip(across), a = abs(((along / 0.018) % 1 + 1) % 1 - 0.5) * 2, m = abs(f - 0.5) * 2;
  let tone = SHESH;
  if (m > 0.84) tone = SHESH;
  else if (m > 0.78) tone = abs(((along / 0.0042) % 1 + 1) % 1 - 0.5) < 0.25 ? SHESH : ARGAMAN;
  else if (m > 0.5) tone = TECHEILES;
  else if (m > 0.46) tone = SHESH;
  else if (m > 0.29) tone = ARGAMAN;
  else { tone = SHANI; const d = a + m * 3.2; if (d < 0.78) tone = SHESH; if (d < 0.42) tone = TECHEILES; }
  for (let i = 0; i < 3; i++) c[i] = tone[i];
  c[3] = 0.84; c[4] = 0;
};
/** The threads of a woven band stand up in ribs, and where one colour ends and another begins there is a small step. */
const bandRelief = (across) => { const m = abs(across - 0.5) * 2; let h = 0; for (const e of [0.84, 0.5, 0.29]) h -= 0.0004 * bump(m - e, 0.03); return h + 0.0006 * ramp(0.97 - m, 0, 0.05); };

/**
 * A woven band round the waist, wound several times. It fills the girdle of the robe `over`: each edge lies along a row of corners of that robe, close
 * to the cloth, and has the bones of that row. `laps` lists the windings from the innermost out: [middle, half width, how much it rises to the left
 * side, where it is highest], as shares of the height of the whole. Later ones lie over the earlier. `edge` is how far the edge is from the robe. A `straight` band has no row of corners
 * along its middle.
 */
function sash({ name = 'belt', material = 'trim', over, laps, pattern, relief = bandRelief, out = 0.007, edge = [() => 0.0012, () => 0.0012], cols = over.patch.cols, zoom = 1.6, thick = 0.0034, straight = false }) {
  const [low, high] = over.girdle;
  const [vLow, vHigh] = over.girdle.map(over.form.level);
  /** The winding that is seen at a place, its height, and the place across it. */
  const top = (turn, u) => {
    let best = [-0.002, 0.5, 0];
    laps.forEach(([mid, half, rise, peak], i) => {
      const q = (u - mid - rise * cos(turn - peak)) / half;
      if (abs(q) > 1) return;
      const slope = (1 - abs(q) ** 7) * thick * 0.75;
      const h = thick * 0.5 * i + slope;
      if (h > best[0]) best = [h, (q + 1) / 2, i];
    });
    return best;
  };
  const [a, b] = [[], []];
  const bones = (s, t) => over.faces.bones(s, mix(over.row(low), over.row(high), t));
  return {
    faces: { bones },
    name, material, zoom, cage: 0.009, cols, rows: straight ? [0, 0.1, 0.9, 1] : [0, 0.1, 0.5, 0.9, 1],
    at: (s, t, fine, o) => {
      const turn = (s - 0.5) * TAU;
      const u = clip((t - 0.06) / 0.88);
      // From edge to edge it is straight, as the robe is under it when he bends.
      over.shape(turn, vLow, false, a); over.shape(turn, vHigh, false, b);
      for (let k = 0; k < 3; k++) o[k] = mix(a[k], b[k], t);
      const full = ramp(t, 0, 0.09) * ramp(-t, -1, -0.91);
      const [h0, q, i] = fine ? top(turn, u) : [thick * 0.8, 0.5, 0];
      const pull = fine ? 0.0013 * (ridge(sin(turn) * 8 + i * 5, cos(turn) * 8, u * 5 + i) - 0.6) + 0.0009 * (noise(sin(turn) * 22, cos(turn) * 22, u * 9) - 0.5) : 0;
      const rim = mix(edge[0](turn), edge[1](turn), ramp(t, 0.1, 0.9));
      const h = rim + (out - rim + h0) * full + (fine ? (relief(q, turn * 0.155 + i * 0.013) + pull) * full + 0.0004 * weave(turn * 0.17, o[1], 1.3) : 0);
      const r = hypot(o[0], o[2]);
      o[0] *= 1 + h / r; o[2] *= 1 + h / r;
      o[3] = turn * 0.155 + i * 0.013; o[4] = q; o[5] = i;
    },
    paint: (o, s, t, c) => { pattern(c, o[3], o[4]); for (let i = 0; i < 3; i++) c[i] *= 1 + 0.22 * weave(o[3], o[1], 1.3); },
    bones: (o, w, s, t) => { Object.assign(w, bones(s, t)); },
  };
}

/**
 * The end of a sash: it hangs in front over the robe and lies on what is in `on`, the robe first. It has the rows and the bones of the robe under it, so the two
 * move as one with every step and every bow. It ends in a fringe of twisted threads.
 */
function hanging({ name, material = 'trim', over, on, x, wide, from, to, pattern, zoom = 1.5, fringe = 0.05, slant = 0, seed = 1 }) {
  const cloths = on.map((p) => (p === over.patch ? over.faces : facesOf(p)));
  const below = (px, y) => cloths.reduce((z, f) => max(z, f.ahead(px, y)?.z ?? -1), -1);
  const centre = (y) => x + slant * (from - y) + 0.0032 * sin(y * 13 + x * 90) * ramp(from - y, 0, 0.2);
  const reachOf = (y) => (wide * (1 - 0.35 * ramp(y, from - 0.07, from)) * (1 + 0.05 * sin(y * 23 + seed))) / 2;
  const cols = [0, 0.12, 0.5, 0.88, 1];
  const across = (s) => (s - 0.5) * 2;
  // A row wherever the robe under it has one, and one at the knot of the fringe if none is near.
  const own = over.faces.rows.map((t, r) => over.faces.P[r * over.faces.cols.length + round((over.faces.cols.length - 1) * (0.5 + 0.35 / TAU))][1]).slice(1);
  const heights = [to, ...own.filter((y) => y > to + 0.006 && y < from - 0.012), from];
  if (heights.every((y) => abs(y - to - fringe) > 0.02)) heights.push(to + fringe);
  heights.sort((a, b) => a - b);
  /** How far it is from the cloth at the least. The lower, the wider the legs swing. */
  const least = (y) => 0.0012 + 0.0022 * ramp(from - y, 0.15, 0.55);
  // Its light mesh: straight across, as a heavy band lies, over all that is under it. The two edges sink to the cloth.
  const Z = heights.map((y) => {
    const [c, w] = [centre(y), reachOf(y)], spots = steps(12).map((t) => (t - 0.5) * 2 * w), z = spots.map((d) => below(c + d, y));
    const lean = min(0.7, max(-0.7, (z.at(-1) - z[0]) / (2 * w)));
    const high = max(...spots.map((d, i) => z[i] - lean * d)) + 0.0028;
    return cols.map((s) => { const d = across(s) * w, plank = high + lean * d; return s === 0 || s === 1 ? max(below(c + d, y) + least(y) + 0.0003, plank - 0.0045) : plank; });
  });
  // Between its corners it may still touch: lift the corners there until it is free everywhere.
  for (let turns = 0; turns < 40; turns++) {
    let worst = 0;
    for (let r = 0; r < heights.length - 1; r++) for (let c = 0; c < 4; c++) for (const f of corners(5, r, c)) {
      const at = f.map((i) => { const [k, j] = [floor(i / 5), i % 5], y = heights[k]; return [centre(y) + across(cols[j]) * reachOf(y), y, Z[k][j]]; });
      let lift = 0;
      for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8 - i; j++) { const [u, v] = [i / 8, j / 8], p = [0, 1, 2].map((k) => at[0][k] * (1 - u - v) + at[1][k] * u + at[2][k] * v); lift = max(lift, below(p[0], p[1]) + least(p[1]) - p[2]); }
      if (lift > 1e-5) { worst = max(worst, lift); for (const i of f) Z[floor(i / 5)][i % 5] += lift * 0.6; }
    }
    if (!worst) break;
  }
  const down = cols.map((_, c) => curve(heights.map((y, r) => [y, Z[r][c]])));
  const threads = round(wide / 0.0031);
  return {
    name, material, zoom, cage: 0.006, cols, off: (p) => [0, 0, 0.007 * ramp(from - p[1], 0.03, 0.08)], rows: heights.map((y) => (y - to) / (from - to)),
    at: (s, t, fine, o) => {
      const y = mix(to, from, t);
      const u = (clip((s - 0.08) / 0.84) - 0.5) * 2;
      const edge = ramp(s, 0, 0.11) * ramp(-s, -1, -0.89);
      const inFringe = y < to + fringe;
      o[0] = centre(y) + across(s) * reachOf(y);
      o[1] = y;
      const c = s < 0.12 ? 0 : s < 0.5 ? 1 : s < 0.88 ? 2 : 3, k = (s - cols[c]) / (cols[c + 1] - cols[c]);
      o[2] = mix(down[c](y), down[c + 1](y), c === 0 ? sin(k * PI / 2) : c === 3 ? 1 - cos(k * PI / 2) : k);
      o[3] = y; o[4] = (u + 1) / 2; o[5] = inFringe ? 1 : 0; o[6] = 0.5;
      if (fine) {
        const over2 = o[4];
        if (inFringe) {
          // Threads that are twisted together, each a little out of line, with the dark between them.
          const f = over2 * threads + 0.5 * (noise(floor(over2 * threads) * 3.1, y * 45, seed) - 0.5), g = 1 - (2 * abs(f - floor(f) - 0.5)) ** 2, knot = bump(y - to - fringe + 0.004, 0.005);
          o[6] = g; o[2] += edge * (-0.0032 + 0.0034 * g + 0.0005 * g * sin(y * 1900 + f * 3) + 0.0012 * knot * g);
        } else o[2] += edge * (bandRelief(over2) + 0.0018 * (ridge(u * 1.6 + seed, y * 5.5, 2) - 0.6) * ramp(from - y, 0, 0.05) + 0.0022 * bump(from - y, 0.06) * sin(u * 9) + 0.0004 * weave(o[0], y, 1.3));
      }
    },
    paint: (o, s, t, c) => {
      if (o[5]) { const g = mix(0.3, 1.05, o[6]); const tone = [0, 0, 0, 0.84, 0]; pattern(tone, 0.004, o[4]); for (let i = 0; i < 3; i++) c[i] = mix(tone[i], SHESH[i], 0.35) * g; c[3] = 0.9; c[4] = 0; return; }
      pattern(c, o[3], o[4]);
      // Two rows of white thread are worked in above the fringe.
      const d = o[1] - to - fringe; if (d < 0.034 && (abs(d - 0.01) < 0.002 || abs(d - 0.02) < 0.002 || abs(d - 0.03) < 0.0015) && noise(o[0] * 420, floor(d * 100)) > 0.4) for (let i = 0; i < 3; i++) c[i] = SHESH[i];
      for (let i = 0; i < 3; i++) c[i] *= 1 + 0.22 * weave(o[0], o[1], 1.3);
    },
    bones: (o, w) => { const here = over.faces.ahead(o[0], o[1]); if (here) Object.assign(w, here.bones()); else drape(o, w, { sleeves: 0, legs: over.legs }); },
  };
}

/** A small closed body, for a knot. */
function pebble({ name, material = 'trim', centre, radii, turn = 0, tilt = 0, paint, relief = null, bones, twin = false, cols = 7, rows = 5, zoom = 1, cage = 0.004 }) {
  const X0 = [cos(turn), 0, -sin(turn)], Y0 = [0, 1, 0], Z = [sin(turn), 0, cos(turn)];
  const X = [0, 1, 2].map((i) => X0[i] * cos(tilt) + Y0[i] * sin(tilt)), Y = [0, 1, 2].map((i) => Y0[i] * cos(tilt) - X0[i] * sin(tilt));
  return {
    name, material, zoom, twin, cage, cols: steps(cols), rows: steps(rows), paint, bones,
    at: (s, t, fine, o) => {
      const [a, b] = [s * TAU, (t - 0.5) * PI * 0.998];
      const l = [sin(a) * cos(b), sin(b), cos(a) * cos(b)];
      const k = 1 + (fine && relief ? relief(l, s, t) : 0);
      for (let i = 0; i < 3; i++) o[i] = centre[i] + (X[i] * l[0] * radii[0] + Y[i] * l[1] * radii[1] + Z[i] * l[2] * radii[2]) * k;
      o[3] = l[0]; o[4] = l[1]; o[5] = l[2]; o[6] = k;
    },
  };
}

/**
 * A long cloth wound round the head. `rim` gives its lower edge in front, at the side and behind, above the eyes. `bands` are the windings from the first to
 * the last: [lean to the side in degrees, lean to the back, height of the middle over the centre of the head, half width, number of pleats]. Each lies
 * in a plane of its own, so two that lean to opposite sides cross in front and behind, and a later one covers an earlier.
 */
function hat({ name = 'hat', material = 'cloth', rim, top, half, crown, tall, bands, thick = 0.0045, tone = LINEN, cols = 28, rows = 11, zoom = 1.5, seed = 5, inward = 0.15, gathers = 0, soft = 1, bun = 0, loose = 0.5 }) {
  const wide = curve(crown), rise = curve(tall ?? [[0, 0], [0.22, 0.3], [0.5, 0.66], [0.72, 0.88], [0.88, 0.98], [1, 1]]);
  const planes = bands.map(([side, back, mid, w, pleats]) => { const n = unit([sin(side * RAD), cos(side * RAD) * cos(back * RAD), sin(back * RAD)]); return { n, mid, w, pleats }; });
  const Z0 = EYE[2] - 0.014;
  const base = (sn, cs, u, o) => {
    const low = rim[1] + ((cs > 0 ? rim[0] : rim[2]) - rim[1]) * cs * cs, k = wide(u);
    o[0] = sn * half[0] * k; o[1] = EYE[1] + low + (top - low) * rise(u); o[2] = Z0 + cs * (cs > 0 ? half[1] : half[2]) * k - bun * (cs < 0 ? cs * cs : 0) * bump(u - 0.42, 0.42);
  };
  /** The windings at a place: how high the cloth stands there, where in its winding the place is, and which one it is. */
  const wound = (p, fine, u) => {
    const q = [p[0], p[1] - EYE[1], p[2] - Z0], a = Math.atan2(q[0], q[2]);
    // Under the windings a first fold follows the rim all round, so the edge has no step where a winding leaves it.
    let best = [thick * 0.95 * (1 - ramp(u, 0.1, 0.26)), 0.5, -1, 0];
    planes.forEach(({ n, mid, w, pleats }, i) => {
      const wave = fine ? loose * (0.0028 * (noise(sin(a) * 2.2 + i * 7.1, cos(a) * 2.2, seed) - 0.5) + 0.0012 * (noise(sin(a) * 7 + i * 3.3, cos(a) * 7, seed) - 0.5)) : 0;
      const d = (dot(n, q) - mid + wave) / w;
      if (abs(d) >= 1) return;
      const x = (d + 1) / 2, warp = x * pleats + (fine ? loose * 0.55 * (noise(sin(a) * 2.6 + i * 5, cos(a) * 2.6, 3 + i) - 0.5) + loose * 0.25 * sin(a * 2 + i * 2) : 0), f = warp - floor(warp);
      const edge = (1 - abs(d) ** 5) ** 0.5;
      const pleat = pleats > 1 ? 0.0017 * soft * ((1 - abs(2 * f - 1) ** 2.4) - 0.5 + 0.5 * (1 - f)) * ramp(1 - abs(d), 0, 0.25) : 0;
      const h = thick * (0.34 * (i + 1) ** 0.85 + 0.75 * edge) + (fine ? pleat : 0);
      if (h > best[0]) best = [h, x, i, a];
    });
    return best;
  };
  const p = [0, 0, 0], q1 = [0, 0, 0], q2 = [0, 0, 0], q3 = [0, 0, 0];
  return {
    name, material, zoom, cage: 0.008, even: true, cols: steps(cols), rows: [0, 0.055, ...steps(rows - 1).map((r) => 0.055 + 0.945 * r).slice(1)], fold: 0.055, wound,
    at: (s, t, fine, o) => {
      const turn = (s - 0.5) * TAU, sn = sin(turn), cs = cos(turn);
      const inner = clip(1 - t / 0.055), u = clip((t - 0.055) / 0.945);
      base(sn, cs, u, p);
      // The way out of the surface, from the places beside this one.
      base(sin(turn + 0.03), cos(turn + 0.03), min(u, 0.995), q1); base(sin(turn - 0.03), cos(turn - 0.03), min(u, 0.995), q2); base(sn, cs, min(1, u + 0.02), q3); const q4 = [0, 0, 0]; base(sn, cs, max(0, u - 0.02), q4);
      let n = u > 0.985 ? [0, 1, 0] : unit(cross(sub(q1, q2), sub(q3, q4)));
      if (dot(n, [sn, 0.4, cs]) < 0) n = n.map((v) => -v);
      n = unit(lerp3(n, [0, 1, 0], ramp(u, 0.86, 0.985)));
      let [h, x, i] = wound(p, fine, u);
      if (!fine) h *= 0.92;
      else {
        const bare = i < 0 ? 1 : 0;
        // Over the top the cloth is drawn together in long soft folds.
        if (bare && gathers) h += 0.0026 * (ridge(sn * gathers + seed + 0.7 * u, cs * gathers, u * 1.6) - 0.55) * ramp(1 - u, 0, 0.12);
        h += soft * (0.0021 * (ridge(p[0] * 26 + seed, p[1] * 17, p[2] * 26) - 0.6) + 0.0012 * (ridge(p[0] * 55, p[1] * 40 + seed, p[2] * 55) - 0.6)) * (bare ? 1 : 0.5) + 0.0003 * weave(turn * 0.09, u * 0.2);
      }
      // At the crown all folds end at one height, so that it does not sink in.
      h = mix(h, thick * 1.5, ramp(u, 0.86, 1));
      const k = 1 - inward * ramp(inner, 0, 0.6);
      o[0] = (p[0] + n[0] * h) * k; o[1] = p[1] + n[1] * h * (1 - inner) + inner * 0.006; o[2] = Z0 + (p[2] - Z0 + n[2] * h) * k;
      o[3] = x; o[4] = i; o[7] = inner; o[8] = h; o[5] = turn;
    },
    paint: (o, s, t, c) => { cloth(c, tone, o, 0); const g = 1 - 0.5 * ramp(o[7], 0, 0.5); for (let i = 0; i < 3; i++) c[i] *= g; },
    bones: (o, w) => { w.head = 1; },
  };
}
/** The inner side of a thin sheet, `thick` behind it: a length, or a length for each place. It uses the texture of its outer side. */
const lining = (outer, thick, shut = false) => ({ ...outer, name: `${outer.name}Inside`, share: outer.name, inside: thick, shut });

// ---------------------------------------------------------------------------
// The garments of the Kohen Gadol
// ---------------------------------------------------------------------------

const wider = (rings, by) => rings.map((r) => [r[0] + by * 0.35, r[1] + by * 0.35, r[2] + by * 0.35, r[3] + by, r[4] + by, r[5] + by, r[6]]);
/**
 * Efod, Cheshev and Choshen: threads of techeiles, argaman, shani and shesh, and gold with each of them (Shemos 28:6, 39:3). They are woven in pointed rows,
 * with a line of gold between every two colours. It gives the colour (0 to 3, or 4 for gold) and how far a place is into its row.
 */
const efodRow = (along, across) => {
  const zig = abs((((along / 0.0264) % 1) + 1) % 1 - 0.5) * 2, x = (across + zig * 0.0088) / 0.0058, n = floor(x), f = x - n;
  return [f < 0.24 ? 4 : [0, 1, 2, 0, 3, 1, 2][((n % 7) + 7) % 7], f];
};
const efodWeave = (c, along, across) => {
  const [n, f] = efodRow(along, across), tone = [TECHEILES, SHANI, ARGAMAN, SHESH][n] ?? GOLD, k = n === 4 ? 1 : 0.86 + 0.28 * abs(sin((along + across * 0.4) * 1900)) * (0.6 + 0.4 * noise(along * 300, across * 300, 6));
  for (let i = 0; i < 3; i++) c[i] = tone[i] * k;
  c[3] = n === 4 ? 0.42 : 0.84; c[4] = n === 4 ? 0.85 : 0;
};
/** The gold threads of that weave stand a little higher than the wool and the linen, and each row is round. */
const efodRelief = (along, across) => { const [n, f] = efodRow(along, across); return n === 4 ? 0.00075 * sqrt(max(0, 1 - ((f - 0.12) / 0.12) ** 2)) : 0.0003 * sqrt(max(0, 1 - ((f - 0.62) / 0.38) ** 2)) + 0.00012 * sin(along * 2600); };
/** Block letters as strokes, in a box of height 1. The reader sees x to the right. */
const LETTER = {
  א: [0.84, [[0.05, 1], [0.79, 0]], [[0.78, 1], [0.74, 0.68], [0.5, 0.5]], [[0.33, 0.62], [0.06, 0.36], [0.06, 0]]],
  ב: [0.82, [[0.04, 1], [0.62, 1], [0.62, 0.03]], [[0, 0.03], [0.82, 0.03]]],
  ג: [0.5, [[0.08, 1], [0.38, 1], [0.38, 0.36], [0.48, 0]], [[0.38, 0.32], [0.02, 0]]],
  ו: [0.28, [[0.02, 1], [0.22, 1], [0.22, 0]]],
  ז: [0.42, [[0, 1], [0.42, 1]], [[0.21, 1], [0.24, 0.5], [0.2, 0]]],
  ח: [0.72, [[0.06, 0], [0.06, 1], [0.66, 1], [0.66, 0]]],
  ט: [0.8, [[0.06, 1], [0.06, 0.03], [0.68, 0.03], [0.74, 0.36], [0.74, 0.86], [0.56, 1], [0.38, 0.8]]],
  י: [0.26, [[0.02, 1], [0.2, 1], [0.2, 0.56]]],
  כ: [0.7, [[0.02, 1], [0.54, 1], [0.64, 0.8], [0.64, 0.22], [0.54, 0.03], [0, 0.03]]],
  ם: [0.78, [[0, 1], [0.72, 1], [0.72, 0.03], [0.08, 0.03], [0.08, 1]]],
  מ: [0.86, [[0.02, 1], [0.2, 0.7], [0.05, 0]], [[0.2, 0.7], [0.42, 1], [0.68, 0.96], [0.78, 0.6], [0.78, 0.03], [0.42, 0.03]]],
  ן: [0.28, [[0.02, 1], [0.22, 1], [0.22, -0.3]]],
  נ: [0.5, [[0.14, 1], [0.42, 1], [0.42, 0.03], [0, 0.03]]],
  ס: [0.8, [[0, 1], [0.7, 1], [0.74, 0.5], [0.58, 0.12], [0.4, 0.03], [0.22, 0.12], [0.08, 0.5], [0.08, 1]]],
  ע: [0.78, [[0.72, 1], [0.69, 0.52], [0.48, 0.16], [0, -0.06]], [[0.1, 1], [0.14, 0.6], [0.45, 0.18]]],
  ף: [0.72, [[0.36, 0.52], [0.08, 0.56], [0.08, 1], [0.66, 1], [0.66, -0.3]]],
  פ: [0.76, [[0.36, 0.52], [0.08, 0.56], [0.08, 1], [0.64, 1], [0.7, 0.8], [0.7, 0.2], [0.62, 0.03], [0, 0.03]]],
  צ: [0.78, [[0.06, 1], [0.12, 0.74], [0.7, 0.03], [0, 0.03]], [[0.7, 1], [0.66, 0.68], [0.4, 0.44]]],
  ר: [0.64, [[0, 1], [0.52, 1], [0.58, 0.86], [0.58, 0]]],
  ת: [0.8, [[0.04, 1], [0.72, 1], [0.72, 0]], [[0.2, 1], [0.2, 0.08], [0, 0.03]]],
  ' ': [0.4],
  ק: [0.72, [[0, 1], [0.68, 1], [0.68, 0.5], [0.42, 0.14]], [[0.07, 0.5], [0.07, -0.28]]],
  ד: [0.74, [[0, 1], [0.76, 1]], [[0.6, 1], [0.6, 0]]],
  ש: [0.94, [[0.92, 1], [0.86, 0.42], [0.5, 0.03], [0.14, 0.06], [0.04, 1]], [[0.48, 1], [0.44, 0.62], [0.12, 0.4]]],
  ל: [0.68, [[0.06, 1.3], [0.06, 1], [0.66, 1], [0.64, 0.6], [0.26, 0]]],
  ה: [0.72, [[0, 1], [0.7, 1], [0.7, 0]], [[0.08, 0.46], [0.08, 0]]],
  '׳': [0.2, [[0.16, 1.02], [0.04, 0.7]]],
};
/** How deep a place lies inside the strokes of a line of text: above 0 within a letter. The line is centred on x = 0 and reads from right to left. */
function script(text, tall, gap = 0.26) {
  const letters = [...text];
  const total = letters.reduce((s, l) => s + LETTER[l][0], 0) + gap * (letters.length - 1);
  const lines = [];
  let x = total / 2;
  for (const l of letters) {
    const [w, ...paths] = LETTER[l];
    x -= w;
    for (const p of paths) for (let i = 1; i < p.length; i++) lines.push([p[i - 1][0] + x, p[i - 1][1], p[i][0] + x, p[i][1]]);
    x -= gap;
  }
  return (px, py) => {
    const [u, v] = [px / tall, py / tall];
    if (v < -0.6 || v > 1.7) return -tall;
    let d = 9;
    for (const [ax, ay, bx, by] of lines) { const [ex, ey] = [bx - ax, by - ay]; const t = clip(((u - ax) * ex + (v - ay) * ey) / (ex * ex + ey * ey)); d = min(d, max(abs(u - ax - ex * t), abs(v - ay - ey * t) * 0.8)); }
    return (0.105 - d) * tall;
  };
}
const wideOf = (text, gap = 0.26) => [...text].reduce((sum, l) => sum + LETTER[l][0] + gap, -gap);
/**
 * Lines of text in the middle of a field that is `wide` and `high`. The first line is above. A line is `tall` at most, and smaller where the
 * field is too narrow for it.
 */
function inscription(lines, wide, high, gap = 0.24) {
  const rows = lines.map(([text, tall]) => [text, min(tall, wide / wideOf(text, gap))]);
  const space = lines.length > 1 ? min(0.8 * max(...rows.map((r) => r[1])), (high - rows.reduce((s, r) => s + r[1], 0)) / (rows.length - 1)) : 0;
  // Some letters go below their line. If the last line has one, all lines stand a little higher.
  const below = /[ךןףץק]/.test(lines.at(-1)[0]) ? 0.15 * rows.at(-1)[1] : 0;
  let top = below + (rows.reduce((s, r) => s + r[1], 0) + space * (rows.length - 1)) / 2;
  const made = rows.map(([text, tall]) => { top -= tall; const line = [script(text, tall, gap), top]; top -= space; return line; });
  return (x, y) => made.reduce((d, [line, at]) => max(d, line(x, y - at)), -1);
}
/**
 * The names on the stones of the Choshen in the order of birth (Klei HaMikdash 9:7): Avraham, Yitzchak and Yaakov above Reuven, and the tribes of
 * Kah below Binyamin, so that no letter is missing. The first stone is at the right hand of the reader.
 */
const ON_CHOSHEN = [['אברהם יצחק', 'ויעקב', 'ראובן'], ['שמעון'], ['לוי'], ['יהודה'], ['דן'], ['נפתלי'], ['גד'], ['אשר'], ['יששכר'], ['זבולן'], ['יוסף'], ['בנימין', 'שבטי יה']];
/** Six names on each shoulder, twenty-five letters on each stone (Shemos 28:9-10, Sotah 36a-b, Klei HaMikdash 9:9): Reuven on the right and Shimon on the left. */
const ON_SHOHAM = { R: ['ראובן', 'לוי', 'יששכר', 'נפתלי', 'גד', 'יהוסף'], L: ['שמעון', 'יהודה', 'זבולן', 'דן', 'אשר', 'בנימן'] };
/** What a cut into a stone looks like: pale in a dark stone, dark in a pale one. */
const cutInto = (c, tone, k) => {
  const pale = 0.2126 * tone[0] + 0.7152 * tone[1] + 0.0722 * tone[2] < 0.2;
  for (let j = 0; j < 3; j++) c[j] = mix(c[j], (pale ? [0.86, 0.8, 0.66] : [0.035, 0.026, 0.02])[j], k * 0.94);
  c[3] = mix(c[3], 0.58, k);
};
/** Colours of the twelve stones in the order of Shemos 28:17-20. */
const STONES = [[0.62, 0.012, 0.03], [0.42, 0.56, 0.03], [0.01, 0.34, 0.1], [0.23, 0.006, 0.02], [0.012, 0.05, 0.52], [0.78, 0.82, 0.86], [0.8, 0.27, 0.015], [0.36, 0.25, 0.16], [0.24, 0.035, 0.45], [0.1, 0.5, 0.58], [0.05, 0.045, 0.05], [0.13, 0.2, 0.07]];

/**
 * A stone with a flat table and a slanted edge all round, and with `words` cut into the table. `put` seats a place of the stone, `h` above its bed.
 * `edge` is how much of the half width and of the half height is slanted. A stone with several names has a narrow edge, so that all of them are on the table.
 */
/** On the light mesh the two corners at each end of a slanted side are one, so that a cut stone or a square setting has ten faces and none of them is lost in lite. */
const toCorner = (s, t, fine) => (fine ? [s, t] : [t === 0 || t === 1 ? round(s) : s, s === 0 || s === 1 ? round(t) : t]);

function cutStone({ name, half, words, zoom, tone, bones, put, high, depth, edge: [ex, ey] = [0.24, 0.28], veins = null }) {
  return {
    name, material: 'gems', zoom, even: true, cols: [0, ex / 2, 1 - ex / 2, 1], rows: [0, ey / 2, 1 - ey / 2, 1], bones,
    at: (s0, t0, fine, o) => {
      const [s, t] = toCorner(s0, t0, fine), [u, v] = [s * 2 - 1, t * 2 - 1], bulge = fine ? 0.16 : 0.07;
      const x = u * sqrt(1 - bulge * v * v) * half[0], y = v * sqrt(1 - bulge * u * u) * half[1];
      const rim = min(clip((1 - abs(u)) / ex), clip((1 - abs(v)) / ey));
      const cut = fine ? ramp(words(x, y), -0.00016, 0.00022) : 0;
      const p = put(x, y, high * (fine ? min(1, rim * 1.06) : rim) - depth * cut);
      for (let i = 0; i < 3; i++) o[i] = p[i];
      o[3] = cut; o[4] = x / half[0]; o[5] = y / half[1]; o[6] = rim;
    },
    paint: (o, s, t, c) => {
      // Light goes into a clear stone and comes out at the far side: darker above, brighter below. The table is even, so that the names are clear.
      const edge = 1 - ramp(o[6], 0.7, 1), side = abs(o[4]) > abs(o[5]);
      // Each slanted side throws the light back in its own way.
      const facet = side ? (o[4] > 0 ? 0.92 : 1.15) : o[5] > 0 ? 1.5 : 0.62;
      const deep = mix(0.82 + 0.3 * ramp(-o[5], -0.6, 0.9) + 0.3 * (cloud(o[0] * 160, o[1] * 160, o[2] * 160) - 0.5), facet, 0.85 * edge);
      for (let j = 0; j < 3; j++) c[j] = min(0.92, tone[j] * deep * (veins ? veins(o) : 1) + 0.004);
      c[3] = 0.2; c[4] = 0;
      if (o[3] > 0) cutInto(c, tone, o[3]);
    },
  };
}

/** A cord of some strands that are laid round each other (`plait` 0) or plaited over and under (1), along a line. */
function cordage(clay, line, { r, strands, turns, plait = 0, along = 120, tone, rough = 0.85, metal = 0, thick = 0.62 }) {
  const list = steps(along).map(line);
  const way = list.map((_, i) => unit(sub(list[min(along, i + 1)], list[max(0, i - 1)])));
  let x = unit(cross(way[0], abs(way[0][1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
  const frames = way.map((w) => { x = unit(sub(x, w.map((v) => v * dot(x, w)))); return [x, cross(w, x)]; });
  // A core, so that no gap between the strands lets a ray through.
  clay.lock(list, { wide: () => r * 0.8, flat: plait ? 0.5 : 1, up: frames.map((f) => f[1]), round: 12, along, strand: () => 1, paint: (a, t, g, c) => { for (let i = 0; i < 3; i++) c[i] = tone[i] * 0.4; c[3] = rough; c[4] = metal; } });
  for (let j = 0; j < strands; j++) {
    const path = list.map((c, i) => { const a = (i / along) * turns * TAU + (j / strands) * TAU, [u, v] = plait ? [cos(a) * r * 0.72, sin(2 * a) * r * 0.4] : [cos(a) * r * (1 - thick) * 1.15, sin(a) * r * (1 - thick) * 1.15]; const [X, Y] = frames[i]; return [0, 1, 2].map((k) => c[k] + X[k] * u + Y[k] * v); });
    clay.lock(path, {
      wide: () => r * thick, flat: 1, up: frames.map((f) => f[1]), round: 12, along: along * 2, groove: 0.12,
      strand: (a, t) => 0.5 + 0.5 * sin(a * 5 + t * along * 1.3),
      paint: (a, t, g, c) => { const k = 0.72 + 0.32 * g; for (let i = 0; i < 3; i++) c[i] = min(1, tone[i] * k); c[3] = rough; c[4] = metal; },
    });
  }
}

function vestments(under, face) {
  // It hangs wider below the hands, where the Kesones moves under it with each step.
  const meilForm = loft(wider(BELTED, 0.014).map((r) => { const by = 0.014 * ramp(-r[1], -0.72, -0.42); return [...r.slice(0, 3), r[3] + by - 0.007 * bump(r[1] - 0.92, 0.34), r[4] + by, r[5] + by, r[6]]; }), 0.405);
  const { folds } = under;
  const slit = (turn, y) => y < 1.24 && abs(abs(turn) - PI / 2) < 0.07;
  /** Where the Efod starts at each side of the front, and its panel at each side of the back. Its hem, the two edges of the Cheshev, and the top of the panel. */
  const FRONT = 0.92, PANEL = PI - 0.82, HEM = 0.52, GIRDLE = [1.068, 1.122], NECK = 1.345, FOOT = GIRDLE[1] - 0.005;
  // What the Efod and the Choshen hide of the Me'il is left out, but for a hand's breadth along the edges of the Efod.
  const underEfod = (turn, y) => (turn > FRONT + 0.13 && y > HEM + 0.04 && y < 1.095) || (turn > PANEL + 0.2 && y >= 1.095 && y < NECK - 0.05);
  const underChoshen = (turn, y) => turn < 0.34 && y > 1.19 && y < 1.335;
  const gap = [0.25 - 0.07 / TAU, 0.25 + 0.07 / TAU, 0.75 - 0.07 / TAU, 0.75 + 0.07 / TAU];
  const cols = [...new Set([...steps(44).filter((s) => gap.every((g) => abs(s - g) > 0.009)), ...gap])].sort((a, b) => a - b);
  // Through the slits one also looks at the inner side of its other half. So there its hem is turned up as far as the hem of the Efod, and lies close to the edges of the slit.
  const facing = { up: 0.103, in: 0.004, at: (turn) => abs(turn) > PI / 2 - 0.4 && abs(turn) < PI / 2 + 0.7, edge: (turn, on) => mix(0.8 - 0.7 * on, 1, ramp(abs(abs(turn) - PI / 2), 0.08, 0.2)) };
  const meil = robe({
    name: 'meil', material: 'meil', form: meilForm, folds, belt: 1.1, girdle: GIRDLE, tuck: 0.004, through: [[HEM + 0.036, HEM + 0.036]], turnIn: 0.016, turnUp: 0.014, facing, tone: TECHEILES, cols, rows: 18, seed: 2, sleeves: 0.35, legs: 0.74, zoom: 1.02, loose: 0.8,
    hole: (s, t) => { const turn = (s - 0.5) * TAU, y = meilForm.at(turn, 1 - clip((t - 0.045) / 0.955), [])[1]; return slit(turn, y) || underEfod(abs(turn), y) || underChoshen(abs(turn), y); },
    trim: (o, turn, c) => {
      // All of it is techeiles (Shemos 28:31, Klei HaMikdash 9:3). Only the weave is closer at the woven lip of the opening for the head
      // (Shemos 28:32) and at the edges of the two panels.
      const y = o[1];
      const seam = y < 1.25 ? abs(abs(turn) - PI / 2) * 0.19 : 1;
      if (y > 1.462 - 0.012 * cos(turn) || seam < 0.026) { const k = 0.62 + 0.38 * abs(sin(y * 900 + turn * 260)); for (let i = 0; i < 3; i++) c[i] = TECHEILES[i] * k * 0.62; }
    },
  });
  // Through the slit at each side, which goes from the throat to the hem (Klei HaMikdash 9:3), one looks at the inner side of the Me'il behind it. The app draws
  // only outer sides, so beside the slits the cloth has a lining where the arm does not cover them: just above the Cheshev.
  const besideSlit = (s, t) => {
    const turn = (s - 0.5) * TAU, y = meilForm.at(turn, 1 - clip((t - 0.045) / 0.955), [])[1], back = abs(turn) - PI / 2;
    return t > meil.patch.fold && y > GIRDLE[1] && y < 1.22 && abs(back) < 0.55;
  };
  const parts = [meil.patch, { ...lining(meil.patch, 0.0015), hole: (s, t) => !besideSlit(s, t) }];

  // Bells and pomegranates: seventy-two of each, a bell between every two pomegranates (Shemos 28:33-34, Zevachim 88b).
  const ring = [];
  const drop = [];
  for (let i = 0; i < 144; i++) {
    const side = floor(i / 72);
    const turn = side * PI + mix(-PI / 2 + 0.085, PI / 2 - 0.085, (i % 72 + 0.5) / 72);
    // On the straight piece of the hem between two columns, and flat along it, so that none of them turns into a fold of the hem.
    const s = (turn > PI ? turn - TAU : turn) / TAU + 0.5;
    const next = meil.patch.cols.findIndex((c) => c > s);
    const [a, b] = [next - 1, next].map((k) => meil.faces.place(meil.patch.cols[k], meil.patch.fold));
    const o = meil.faces.place(s, meil.patch.fold);
    const [nx, nz] = [a[2] - b[2], b[0] - a[0]].map((x) => x / hypot(a[2] - b[2], b[0] - a[0]));
    // It is sewn into the hem at one place: the point at its top goes through the cloth above the fold and ends inside the hem, before the lining, and all of the bead moves as the hem does there.
    (i % 2 ? ring : drop).push({ move: [o[0] - nx * 0.0002, o[1] - (i % 2 ? 0.0079 : 0.011), o[2] - nz * 0.0002], turn: Math.atan2(nx, nz), bones: meil.faces.bones(s, meil.patch.fold) });
  }
  const bead = (name, copies, corners, peak, sculpt, sides = corners.length - 1, outline = outlineOf(corners)) => ({
    name, material: 'trim', zoom: 3.4, cage: 0.0035, cols: steps(sides), rows: [0, 1], copies, sculpt: [sculpt],
    at: (s, t, fine, o) => { const [x, y, z] = outline(s), rho = 1 - t; [x, y, z].forEach((v, i) => { o[i] = v * rho + peak[i] * t; }); },
    bones: (o, w) => drape(o, w, { legs: 0.74, sleeves: 0 }), // each copy has its own
    off: (p) => { const r = hypot(p[0], p[2]); return [(p[0] / r) * 0.004, 0, (p[2] / r) * 0.004]; },
  });
  /** A body turned on a wheel round Y, by its outline [height, radius]. */
  const turned = (clay, points, paint, dent = () => 0) => { const [y, r] = [curve(points.map((p, i) => [i, p[0]])), curve(points.map((p, i) => [i, p[1]]))], n = points.length - 1; clay.sheet(72, 64, (s, t, p, c) => { const a = s * TAU, q = r(t * n) + dent(a, t); p[0] = sin(a) * q; p[1] = y(t * n); p[2] = cos(a) * q; paint(a, t, p, c); }); };
  const gold = (c, k = 1, rough = 0.32) => { for (let i = 0; i < 3; i++) c[i] = min(1, GOLD[i] * k); c[3] = rough; c[4] = 1; };
  // The outline of a bead starts at the point that is sewn on, behind the cloth of the hem. It ends on the edge from there to the peak, before the cloth, so
  // that only the first face goes through it and the surface has no gap. In a walk the hem turns and stretches between the legs. These heights and depths
  // are chosen so that in every pose each bead stays sewn on, its other faces stay before the cloth, and none of its sides turns to the next fold.
  // The peak lies to one side, so that the first face looks outward: the app draws only outer sides, and so one sees from both sides how the bead hangs.
  const outlineOf = (corners) => (s) => { const f = clip(s) * (corners.length - 1), i = min(floor(f + 1e-9), corners.length - 2); return lerp3(corners[i], corners[i + 1], f - i); };
  const around = (top, peak, share, ...rest) => [top, ...rest.map((c) => [...c, -0.0006]), lerp3(top, peak, share)];
  // A bell: the loop at its top, the two sides of its mouth, and the clapper.
  const bellPeak = [0.00369, -0.00346, 0.00329];
  const bellCorners = around([-0.00017, 0.01146, -0.00143], bellPeak, 0.33, [-0.006, -0.01019], [0.0002, -0.0112], [0.0056, -0.0099]);
  parts.push(bead('bell', ring, bellCorners, bellPeak, (clay) => {
    turned(clay, [[-0.0079, 0.0043], [-0.0087, 0.0053], [-0.0083, 0.0055], [-0.0066, 0.0049], [-0.0032, 0.0041], [0.0012, 0.0034], [0.0038, 0.0025], [0.0052, 0.0014], [0.0062, 0.0008], [0.0092, 0.0007], [0.0119, 0.0006]], (a, t, p, c) => gold(c, abs(p[1] + 0.0057) < 0.00035 || abs(p[1] - 0.0014) < 0.0003 ? 0.6 : 1));
    turned(clay, [[-0.0101, 0.0002], [-0.0098, 0.0013], [-0.0086, 0.0016], [-0.0073, 0.0008], [-0.0044, 0.0004]], (a, t, p, c) => gold(c, 0.7));
  }));
  // A pomegranate: the thread by which it hangs, its two sides, and the crown.
  const rimonPeak = [0.00279, -0.00227, 0.00454];
  const rimonCorners = around([0.00001, 0.01469, -0.00105], rimonPeak, 0.3, [-0.0067, -0.00092], [-0.0032, -0.0089], [0.0032, -0.0089], [0.0066, -0.00085]);
  // The pomegranate is wound of techeiles, argaman and shani, and its crown looks down.
  parts.push(bead('rimon', drop, rimonCorners, rimonPeak, (clay) => {
    turned(clay, [[-0.0088, 0.0026], [-0.0074, 0.0017], [-0.0062, 0.0024], [-0.0042, 0.0049], [-0.0005, 0.0061], [0.003, 0.0052], [0.0056, 0.0027], [0.0068, 0.0009], [0.0074, 0.0007], [0.0131, 0.0006]], (a, t, p, c) => {
      const lane = (a / TAU) * 6 + p[1] * 260, n = ((floor(lane) % 3) + 3) % 3, tone = [TECHEILES, ARGAMAN, SHANI][n], g = 0.62 + 0.62 * abs(sin(lane * PI * 3));
      for (let i = 0; i < 3; i++) c[i] = tone[i] * g * 1.2; c[3] = 0.9;
    }, (a, t) => 0.00045 * abs(sin(((a / TAU) * 6 + (0.0075 - t * 0.015) * 260) * PI)) + (t < 0.16 ? 0.0007 * cos(a * 5) : 0));
  }));

  // Efod: an apron over the back and hips, open in front, with a panel up the back and two straps (Rashi on Shemos 28:6).
  /**
   * A place of the Me'il under the Efod, at a turn and at `v` of its form: on its flat faces for the light mesh, on the smooth cloth for the sculpt.
   * The place in its grid stays in `o`, so that the Efod can take the bones from there (`asMeil`).
   */
  const onMeil = (turn, v, fine, o) => {
    const round = turn > PI ? turn - TAU : turn;
    o[9] = round / TAU + 0.5; o[10] = meil.patch.fold + (1 - meil.patch.fold) * (1 - v);
    const flat = meil.faces.place(o[9], o[10]);
    if (!fine) return flat;
    // The smooth cloth swells out between two rows of corners. The sculpt follows it by 6 mm at the most, so that it stays inside the cage of the light mesh.
    const p = []; meil.shape(round, v, false, p); o[8] = p[8];
    const r = hypot(p[0], p[2]), k = (hypot(flat[0], flat[2]) + 0.006 * Math.tanh((r - hypot(flat[0], flat[2])) / 0.006)) / r;
    p[0] *= k; p[2] *= k;
    return p;
  };
  const asMeil = (o, w) => Object.assign(w, meil.faces.bones(o[9], o[10]));
  const lines = meil.patch.cols.map((s) => (s - 0.5) * TAU);
  const levels = meil.patch.rows.slice(1).map((t) => meilForm.at(PI, 1 - clip((t - 0.045) / 0.955), [])[1]);
  const inner = (list, a, b) => [0, ...list.map((x) => (x - a) / (b - a)).filter((k) => k > 0.012 && k < 0.988).sort((x, y) => x - y), 1];
  /** The relief of the Efod: its weave, a border that is folded over and sewn, and slack folds of heavy cloth. */
  const cloth2 = (turn, y, edge) => efodRelief(turn * 0.186, y) * ramp(edge, 0.016, 0.019) + 0.0013 * ramp(0.017 - edge, -0.0012, 0.0012) - 0.0009 * bump(edge - 0.0088, 0.0022) - 0.0012 * bump(edge - 0.0182, 0.0016)
    + 0.0034 * (ridge(sin(turn) * 6.4 + 3, cos(turn) * 6.4, y * 1.1) - 0.62) * ramp(GIRDLE[0] - y, 0.01, 0.12) + 0.0016 * (ridge(sin(turn) * 12, cos(turn) * 12, y * 5) - 0.6);
  // Beside the arms the Efod lies closer, so that a sleeve goes past it when he bends with his hands before him. Most of the Me'il under it is left out there (`underEfod`).
  const sunk = (turn, y) => max(0.0125 * bump(y - 0.75, 0.34) * sin(turn) ** 8, 0.014 * ramp(-abs(cos(turn)), -cos(0.82), -cos(1.2)) * ramp(y, 0.75, 0.95));
  const sheet = (name, a, b, top, bottom, out) => {
    const outer = {
      name, material: 'trim', zoom: 0.95, cage: 0.009, cols: inner([...lines, ...lines.map((x) => x + TAU)], a, b), rows: inner(levels, bottom, top),
      at: (s, t, fine, o) => {
        const turn = a + (b - a) * s, v = meilForm.level(mix(bottom, top, t)), o2 = onMeil(turn, v, fine, o);
        // The two sides and the hem sink to the cloth. The foot of the panel does not: it ends a little below the upper edge of the Cheshev, close behind it,
        // so that from above one sees no gap between them. The Me'il does the same in front (`tuck`).
        const edge = ramp(min(s, 1 - s) * (b - a) * 0.19, 0, 0.006) * (bottom === HEM ? ramp(t * (top - bottom), 0, 0.006) : 1);
        const r = hypot(o2[0], o2[2]);
        const h = out * (0.36 + 0.64 * edge) - sunk(turn, o2[1]) + 0.009 * ramp(-o2[1], -0.63, -0.53) + (fine ? cloth2(turn, o2[1], min(min(s, 1 - s) * (b - a) * 0.186, t * (top - bottom))) : 0);
        for (const i of [0, 2]) o[i] = o2[i] * (1 + h / r);
        o[1] = o2[1]; o[3] = turn * 0.186; o[4] = min(min(s, 1 - s) * (b - a) * 0.186, t * (top - bottom));
      },
      paint: (o, s, t, c) => {
        efodWeave(c, o[3], o[1]);
        if (o[4] < 0.016) { const k = o[4] < 0.004 || o[4] > 0.0125; const tone = k ? GOLD : abs(((o[3] + o[1]) / 0.012) % 1) < 0.5 ? SHANI : TECHEILES; for (let i = 0; i < 3; i++) c[i] = tone[i]; c[4] = k ? 0.9 : 0; c[3] = k ? 0.4 : 0.84; }
        const g = (1 + 0.22 * weave(o[3], o[1], 1.2)) * (1 + min(0, o[8]) * 9); for (let i = 0; i < 3; i++) c[i] *= g;
      },
      bones: asMeil,
    };
    return outer;
  };
  const apron = sheet('apron', FRONT, TAU - FRONT, GIRDLE[0], HEM, 0.014);
  // Of the lining one sees only what lies along the front edges and the hem. Its upper end stands further in, where no Me'il lies under it.
  const panel = sheet('panel', PANEL, TAU - PANEL, NECK, FOOT, 0.013);
  parts.push(apron, { ...lining(apron, (s, t) => mix(0.0025, 0.0055, ramp(min(s, 1 - s), 0.05, 0.08) * ramp(t, 0.01, 0.06))), hole: (s, t) => s > 0.055 && s < 0.945 && t > 0.1 }, panel);
  // The Cheshev goes round the Efod behind and round the Me'il in front. Each edge lies close to what is under it there.
  const near = (from) => (turn) => mix(0.0015, 0.0162, ramp(abs(turn), from - 0.05, from + 0.012));
  const seams = [FRONT, PANEL].flatMap((x) => [x - 0.05, x, x + 0.03]).flatMap((x) => [0.5 - x / TAU, 0.5 + x / TAU]);
  const cheshev = sash({
    name: 'cheshev', over: meil, straight: true, laps: [[0.5, 0.5, 0, 0], [0.45, 0.39, 0.12, 0.5], [0.55, 0.38, 0.12, 0.5 + PI]], out: 0.0175, thick: 0.0026, zoom: 1.7, edge: [near(FRONT), near(PANEL)],
    cols: [...meil.patch.cols.filter((x) => seams.every((e) => abs(e - x) > 0.0045)), ...seams].sort((x, y) => x - y),
    pattern: (c, along, q) => { efodWeave(c, along, q * 0.048); if (abs(q - 0.5) > 0.42) { for (let i = 0; i < 3; i++) c[i] = GOLD[i]; c[4] = 0.9; c[3] = 0.4; } },
    relief: (q, along) => efodRelief(along, q * 0.048) + 0.0009 * ramp(abs(q - 0.5), 0.415, 0.43) - 0.0006 * bump(abs(q - 0.5) - 0.41, 0.012),
  });
  parts.push(cheshev);
  const across = curve([[0, 0], ...BELTED.slice(0, 6).map((r, i) => [i + 1, r[3] + 0.012])]);
  const ridge = (x) => { let [lo, hi] = [0, meilForm.level(1.3)]; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (meilForm.at(PI / 2, m, [])[0] < x) lo = m; else hi = m; } return (lo + hi) / 2; };
  const onStrap = (x, q, out, o, fine = false) => {
    const v = mix(ridge(x), meilForm.level(q > 0 ? 1.372 : 1.33), abs(q));
    const wide = meilForm.at(PI / 2, v, [])[0];
    const turn = Math.asin(min(1, (x / wide)) ** (1 / 0.9));
    const here = q > 0 ? turn : PI - turn;
    const own = onMeil(here, v, fine, o), n = unit(sub(meilForm.off(here, v, 0.01, []), meilForm.at(here, v, [])));
    for (let i = 0; i < 3; i++) o[i] = own[i] + n[i] * out;
    return o;
  };
  // Behind, each strap goes over the top of the panel and is sewn onto it with its end.
  const onPanel = facesOf(panel), lap = (meilForm.level(NECK + 0.005) - ridge(0.104)) / (meilForm.level(1.33) - ridge(0.104));
  const strapUp = (x, q, edge, flat) => {
    if (q > -0.8) return flat;
    if (-q < lap) return mix(flat, 0.0145 + 0.002 * edge, (-q - 0.8) / (lap - 0.8));
    const o = [], under = onStrap(x, -1, 0, o);
    const cloth = onPanel.place(((o[9] - 0.5) * TAU - PANEL) / (TAU - 2 * PANEL), (1.33 - FOOT) / (NECK - FOOT));
    return mix(0.0145 + 0.002 * edge, hypot(cloth[0], cloth[2]) - hypot(under[0], under[2]) + 0.0008, (-q - lap) / (1 - lap));
  };
  parts.push({
    name: 'strap', material: 'trim', zoom: 1.6, cage: 0.007, twin: true, cols: [0, 0.12, 0.88, 1], rows: [...steps(10), (1 + lap) / 2].sort((x, y) => x - y),
    at: (s, t, fine, o) => { const edge = ramp(min(s, 1 - s), 0, 0.12), x = 0.104 + (0.5 - s) * -0.052, q = 1 - 2 * t; onStrap(x, q, strapUp(x, q, edge, 0.007 + 0.0054 * edge) + (fine ? efodRelief(s * 0.052 + 0.0095, t * 0.4) + 0.0009 * ramp(0.1 - min(s, 1 - s), -0.008, 0.008) - 0.0007 * bump(min(s, 1 - s) - 0.115, 0.018) + 0.0011 * (ridge(s * 2.4, t * 9, 3) - 0.6) : 0), o, fine); o[3] = s * 0.052; o[4] = t * 0.4; },
    paint: (o, s, t, c) => { efodWeave(c, o[3] + 0.0095, o[4]); if (min(s, 1 - s) < 0.09) { for (let i = 0; i < 3; i++) c[i] = GOLD[i]; c[4] = 0.9; c[3] = 0.4; } },
    bones: asMeil,
  });
  // The two shoham stones, square and set in gold, on the shoulders (Shemos 28:9-12, Klei HaMikdash 9:9). They are read from in front of him.
  const seat = onStrap(0.104, 0.12, 0.0125, []).slice(0, 3);
  const tilt = unit(sub(onStrap(0.104, 0.12, 0.03, []), onStrap(0.104, 0.12, 0, [])));
  const back = unit(sub(onStrap(0.104, 0, 0, []), onStrap(0.104, 0.3, 0, [])));
  const right = unit(cross(back, tilt)), upward = cross(tilt, right);
  const onStrapOnly = (o, w) => { w.chest = 1; };
  const [SX, SY] = [0.0192, 0.0212];
  // The gold in which each of them sits: a square plate with a beaded edge.
  parts.push({
    name: 'setting', material: 'trim', zoom: 2, twin: true, cols: [0, 0.09, 0.91, 1], rows: [0, 0.09, 0.91, 1], bones: onStrapOnly,
    cage: 0.004, even: true,
    at: (s0, t0, fine, o) => {
      const [s, t] = toCorner(s0, t0, fine), [x, y] = [(s * 2 - 1) * (SX + 0.0042), (t * 2 - 1) * (SY + 0.0042)];
      const rim = min(ramp(min(s, 1 - s), 0, 0.09), ramp(min(t, 1 - t), 0, 0.09));
      let h = -0.0045 + 0.0088 * rim, k = 0.7 + 0.3 * rim;
      if (fine) {
        // In steps from the edge inward: a slanted foot, a plaited wire, a row of grains, and the wall that holds the stone.
        const d = min(SX + 0.0042 - abs(x), SY + 0.0042 - abs(y)), along = SX + 0.0042 - abs(x) < SY + 0.0042 - abs(y) ? y : x;
        const wire = sqrt(max(0, 1 - ((d - 0.0016) / 0.0009) ** 2)), grain = sqrt(max(0, 1 - ((d - 0.0031) / 0.0006) ** 2 - (((along / 0.0013) % 1 + 1) % 1 * 2 - 1) ** 2));
        h += 0.0009 * wire * (0.7 + 0.3 * sin(along * 5200 + d * 2600)) + 0.0008 * grain + 0.0009 * ramp(d, 0.0036, 0.004) - 0.0006 * bump(d - 0.0024, 0.0004);
        k = 0.62 + 0.42 * max(wire * (0.6 + 0.4 * sin(along * 5200 + d * 2600)), grain, ramp(d, 0.0036, 0.004));
      }
      for (let i = 0; i < 3; i++) o[i] = seat[i] + right[i] * x + upward[i] * y + tilt[i] * h;
      o[3] = k;
    },
    paint: (o, s, t, c) => { for (let i = 0; i < 3; i++) c[i] = min(1, GOLD[i] * o[3]); c[3] = 0.32; c[4] = 1; },
  });
  const twinOf = (p, side) => (side === 'R' ? [-p[0], p[1], p[2]] : p);
  for (const side of ['R', 'L']) {
    const [mid, out, up] = [seat, tilt, upward].map((p) => twinOf(p, side));
    // To the right hand of the reader on both shoulders.
    const along = cross(up, out);
    const names = inscription(ON_SHOHAM[side].map((name) => [name, 0.0036]), 2 * SX - 0.007, 2 * SY - 0.0084, 0.4);
    // A little lower than the middle, because the upper edge leans to the front and hides the top of the first name.
    const words = (x, y) => names(x, y + 0.0012);
    parts.push(cutStone({
      name: `shoham${side}`, half: [SX, SY], words, zoom: 15, tone: [0.03, 0.027, 0.029], bones: onStrapOnly, high: 0.0064, depth: 0.0005, edge: [0.2, 0.15],
      put: (x, y, h) => [0, 1, 2].map((i) => mid[i] + along[i] * x + up[i] * y + out[i] * (0.0036 + h)), // its foot is let into the gold
    }));
  }

  // Choshen: a square of half an amah, folded double, with four rows of three stones (Shemos 28:15-21).
  const HALF = 0.12, MID = 1.262;
  const base = (x, y) => { const v = meilForm.level(y); const o = []; let z = 0; for (const k of [-0.04, 0, 0.04]) { meil.shape(k, v, false, o); z = max(z, o[2]); } return z + 0.0135 - 1.35 * x * x; };
  const plate = curve(steps(12).map((t) => { const y = MID + (t - 0.5) * 2.2 * HALF; return [y, base(0, y)]; }));
  const flat = curve([[MID - HALF, plate(MID - HALF)], [MID, max(plate(MID), (plate(MID - HALF) + plate(MID + HALF)) / 2 + 0.002)], [MID + HALF, plate(MID + HALF)]]);
  const front = (x, y, out) => [x, y, flat(y) - 1.35 * x * x + out];
  const PX = 0.072, PY = 0.0545, GX = 0.0262, GY = 0.0198;
  const place = (i) => [(1 - (i % 3)) * PX, (1.5 - floor(i / 3)) * PY];
  /** How far its border turns back: close to the Me'il, so that hardly anything of its inner side is open from the side. Its lower part needs more room when he bends. */
  const sink = (x, y) => flat(y) - 1.35 * x * x - meil.faces.ahead(x, y).z - (y < 1.2 ? 0.0075 : 0.004);
  // It has a row of corners at each height at which the Me'il under it has one, so that both bend alike.
  const plateRows = [0, 0.05, ...meil.faces.rows.map((t, k) => 0.05 + 0.9 * ((meil.faces.P[k * meil.faces.cols.length + round((meil.faces.cols.length - 1) / 2)][1] - MID) / (2 * HALF) + 0.5)).filter((t) => t > 0.1 && t < 0.9), 0.95, 1];
  const choshen = {
    name: 'choshen', material: 'trim', zoom: 2.3, cage: 0.006, cols: [0, 0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95, 1], rows: plateRows,
    bones: (o, w) => Object.assign(w, meil.faces.ahead(o[0] * 0.8, o[1]).bones()),
    at: (s, t, fine, o) => {
      const [a, b] = [clip((s - 0.05) / 0.9), clip((t - 0.05) / 0.9)];
      const x = (a - 0.5) * 2 * HALF, y = (b - 0.5) * 2 * HALF;
      const down = s < 0.05 || s > 0.95 || t < 0.05 || t > 0.95 ? 1 - min(ramp(s, 0, 0.05), ramp(1 - s, 0, 0.05), ramp(t, 0, 0.05), ramp(1 - t, 0, 0.05)) : 0;
      let set = 9;
      for (let i = 0; i < 12; i++) { const [cx, cy] = place(i); const d = hypot(max(0, abs(x - cx) - GX + 0.006), max(0, abs(y - cy) - GY + 0.006)) - 0.006; set = min(set, d); }
      const rim = min(HALF - abs(x), HALF - abs(y));
      let h = 0, k = 1;
      if (fine) {
        // Round each stone a wall of gold, a plaited wire and a ring of grains; between them, scrolls of fine wire on the gold weave; and a framed border.
        let near = 0, away = 9;
        for (let i = 0; i < 12; i++) { const [cx, cy] = place(i), e = hypot(x - cx, y - cy); if (e < away) { away = e; near = i; } }
        const [cx, cy] = place(near), turn = Math.atan2((y - cy) / GY, (x - cx) / GX), round2 = turn * 0.0232;
        const wall = ramp(set, -0.0036, -0.003) * ramp(0.0006 - set, 0, 0.0005), wire = sqrt(max(0, 1 - ((set - 0.0017) / 0.00095) ** 2)), twist = 0.5 + 0.5 * sin(round2 * 4600 + set * 2500);
        const grain = sqrt(max(0, 1 - ((set - 0.0034) / 0.0007) ** 2 - (((round2 / 0.0015) % 1 + 1) % 1 * 2 - 1) ** 2));
        const frame = ramp(0.0086 - rim, 0, 0.0008), cable = sqrt(max(0, 1 - ((rim - 0.0043) / 0.0021) ** 2)), side = HALF - abs(x) < HALF - abs(y) ? y : x;
        const curl = set > 0.0046 && rim > 0.0095 ? bump(((hypot(((x / 0.0095) % 1 + 1) % 1 - 0.5, ((y / 0.0095) % 1 + 1) % 1 - 0.5) * 9 + Math.atan2(((y / 0.0095) % 1 + 1) % 1 - 0.5, ((x / 0.0095) % 1 + 1) % 1 - 0.5) / TAU) % 1 + 1) % 1 - 0.5, 0.26) : 0;
        const weft = efodRelief(x + 0.012, y + 0.012);
        h = 0.0022 * wall + 0.0014 * wire * (0.72 + 0.28 * twist) + 0.001 * grain + (set > 0.0044 && rim > 0.0092 ? weft + 0.0005 * curl : 0) + 0.0012 * frame + 0.0013 * cable * (0.65 + 0.35 * sin(side * 1900 + rim * 900));
        k = max(0.55, wall, 0.62 + 0.45 * wire * twist, 0.6 + 0.45 * grain, frame * (0.72 + 0.3 * cable * (0.5 + 0.5 * sin(side * 1900 + rim * 900))));
        o[7] = curl;
      }
      const p = front(x, MID + y, h - (down > 0 ? sink(x, MID + y) * down : 0));
      for (let i = 0; i < 3; i++) o[i] = p[i];
      o[3] = set; o[4] = rim; o[5] = x; o[6] = y; o[8] = k;
    },
    paint: (o, s, t, c) => {
      efodWeave(c, o[5] + 0.012, o[6] + 0.012);
      if (o[3] < 0.0042 || o[4] < 0.0088) gold(c, o[3] < -0.0032 ? 0.4 : o[8], 0.3);
      else if (o[7] > 0.35) gold(c, 0.85 + 0.2 * o[7], 0.36);
    },
  };
  parts.push(choshen);
  const plateFaces = facesOf(choshen);
  /** What is fastened to the plate moves with it. */
  const onPlate = (o, w) => Object.assign(w, plateFaces.ahead(min(HALF - 0.001, max(0.001 - HALF, o[0])), min(MID + HALF - 0.001, max(MID - HALF + 0.001, o[1]))).bones());
  for (let i = 0; i < 12; i++) {
    const [cx, cy] = place(i);
    const half = [GX - 0.0021, GY - 0.0021];
    const names = ON_CHOSHEN[i];
    // The names of the tribes are large. What is added on the first and the last stone is smaller, so these two have more of the picture.
    const words = inscription(names.map((name) => [name, names.length === 1 ? 0.0128 : names.length === 2 ? (name === 'בנימין' ? 0.0092 : 0.0068) : name === 'ראובן' ? 0.0074 : 0.0054]), 2 * half[0] - (names.length > 1 ? 0.0088 : 0.0098), 2 * half[1] - (names.length > 1 ? 0.0092 : 0.0084), names.length > 1 ? 0.36 : 0.32);
    parts.push(cutStone({
      name: `stone${i}`, half, words, zoom: names.length > 1 ? 13 : 5.5, tone: STONES[i], bones: onPlate, high: 0.0086, depth: 0.0007, edge: names.length > 1 ? [0.16, 0.18] : undefined,
      put: (x, y, h) => front(cx + x, MID + cy + y, h - 0.0007), // its foot is let into the gold
      veins: i === 7 ? (o) => 0.88 + 0.24 * abs(sin(o[1] * 900 + 3 * noise(o[0] * 90, o[1] * 90, 2))) : null,
    }));
  }
  const cord = (name, line, long, r, golden, bones, rows = 2) => {
    const axis = unit(sub(line(1), line(0))), x = unit(cross(axis, [0, 0, 1])), y = cross(axis, x);
    return {
      name, material: 'trim', twin: true, zoom: golden ? 2 : 1.6, cage: 0.0022, cols: steps(3), rows: steps(rows), bones,
      at: (s, t, fine, o) => { const c = line(t), g = s * TAU; for (let k = 0; k < 3; k++) o[k] = c[k] + (x[k] * cos(g) + y[k] * sin(g)) * r; },
      // The chains are of pure gold, plaited like a rope (Shemos 28:14, 22). The laces are of twisted techeiles (28:28).
      sculpt: [(clay) => cordage(clay, line, golden ? { r, strands: 3, turns: long / 0.0135, plait: 1, tone: GOLD, rough: 0.3, metal: 1, thick: 0.42 } : { r, strands: 2, turns: long / 0.0085, tone: TECHEILES })],
    };
  };
  // From the ring at the corner of the Choshen up over the strap into the edge of the setting on the shoulder. Both ends go into the gold.
  const intoSetting = [0, 1, 2].map((i) => seat[i] - upward[i] * (SY + 0.0005) + tilt[i] * 0.0012);
  const chainAt = (t) => {
    const over2 = onStrap(mix(0.109, 0.104, t), mix(1, 0.36, t), 0.0142, []).slice(0, 3);
    return lerp3(lerp3(front(0.111, MID + 0.111, 0.0014), over2, ramp(t, 0, 0.16)), intoSetting, ramp(t, 0.66, 1));
  };
  parts.push(cord('chain', chainAt, 0.085, 0.0031, true, (o, w) => { w.chest = 1; }, 4));
  // The laces of techeiles bind the two lower corners of the Choshen to the Efod, just above the Cheshev (Shemos 28:28, Klei HaMikdash 9:8-12).
  const [laceA, laceB] = [front(0.112, MID - 0.112, 0.0006), (() => { const o = new Array(12).fill(0); cheshev.at(0.5 + 0.92 / TAU, 0.82, false, o); return o.slice(0, 3); })()];
  const laceAt = (t) => { const c = lerp3(laceA, laceB, t); return add(c, unit([c[0], 0, c[2]]), 0.0055 * sin(t * PI)); };
  const [ofPlate, ofBelt] = [{}, cheshev.faces.bones(0.5 + 0.92 / TAU, 0.82)];
  onPlate(laceA, ofPlate);
  parts.push(cord('lace', laceAt, hypot(...sub(laceB, laceA)), 0.0021, false, (o, w) => {
    const t = clip((laceA[1] - o[1]) / (laceA[1] - laceB[1]));
    for (const [from, k] of [[ofPlate, 1 - t], [ofBelt, t]]) for (const n in from) w[n] = (w[n] ?? 0) + from[n] * k;
  }));

  // Tzitz: a plate of pure gold, two fingers high, from ear to ear (Shabbos 63b, Shemos 28:36-38). The Name is not written out.
  const LOW = 0.0275, HIGH = 0.0655;
  const brow = (turn, y, out, o) => { const c = [0, y, -0.012], d = [sin(turn), 0, cos(turn)]; const r = reach(face.flesh, c, d, 0.19) + out; for (let i = 0; i < 3; i++) o[i] = c[i] + d[i] * r + EYE[i]; return o; };
  const upper = script('לה׳', 0.011), lower = script('קדש', 0.011);
  parts.push({
    name: 'tzitz', material: 'trim', zoom: 4, cage: 0.004, cols: steps(14), rows: [0, 0.08, 0.92, 1], bones: (o, w) => { w.head = 1; },
    at: (s, t, fine, o) => {
      const turn = (s - 0.5) * 2.84;
      const y = mix(LOW, HIGH, clip((t - 0.06) / 0.88));
      const edge = ramp(t, 0, 0.08) * ramp(1 - t, 0, 0.08) * ramp(min(s, 1 - s), 0, 0.012);
      const x = turn * 0.098, m = y - (LOW + HIGH) / 2;
      const text = max(upper(x, m - 0.0014), lower(x, m + 0.0134));
      const raised = ramp(text, -0.0003, 0.0004);
      const inset = min(t - 0.06, 0.94 - t) * (HIGH - LOW), end = (1.42 - abs(turn)) * 0.098, rim = bump(min(inset, end) - 0.0022, 0.0013) * (0.75 + 0.25 * sin((inset < end ? x : y) * 3600)) + 0.5 * bump(min(inset, end) - 0.0048, 0.0009);
      const eye = hypot(end - 0.0095, m);
      // Its edge stands a little off the brow too. Otherwise the brow would come through it where the mesh is made simpler for lite.
      brow(turn, y, 0.0016 + 0.003 * edge + (fine ? 0.0011 * raised + 0.0009 * rim + 0.0008 * bump(eye - 0.0042, 0.0015) - 0.0016 * ramp(0.0032 - eye, 0, 0.0006) + 0.00035 * (noise(x * 190, y * 190, 3) - 0.5) : 0), o);
      o[3] = max(raised, 0.8 * rim, bump(eye - 0.0042, 0.0015)) - 1.5 * ramp(0.0032 - eye, 0, 0.0006);
      // The ground close to a letter is dark, as in chased gold, so that the letters can be read from some steps away.
      o[4] = ramp(text, -0.0017, -0.0007) * (1 - raised);
    },
    paint: (o, s, t, c) => { const k = max(0.1, mix(0.7, 1.12, o[3])) * (1 - 0.68 * o[4]); for (let i = 0; i < 3; i++) c[i] = min(1, GOLD[i] * k); c[3] = mix(mix(0.42, 0.2, clip(o[3])), 0.7, o[4]); c[4] = 1; },
  });
  // Its cords of techeiles run back from its two ends under the cloth, and are tied behind over the nape (Shemos 28:37). The ends of the bow hang down.
  const behind = (y, out) => { const c = [0, y, -0.03], r = reach(face.hull, c, [0, 0, -1], 0.13) + out; return [0, EYE[1] + y, EYE[2] + c[2] - r]; };
  const onHead = (o, w) => { w.head = 1; };
  // It comes out of the back of the plate at both ends, and behind it goes through the knot.
  const KNOT = -0.0335;
  const under2 = (t) => {
    const turn = mix(1.36, TAU - 1.36, t), y = mix(0.044, KNOT, sin(t * PI) ** 1.4), o = [];
    brow(turn, y, mix(0.0031, 0.006, ramp(min(t, 1 - t), 0, 0.06)), o);
    const c = [0, y, -0.03], d = [sin(turn), 0, cos(turn)], out = reach(face.hull, c, d, 0.15) + 0.0052, k = ramp(-cos(turn), 0.72, 1);
    return lerp3(o, [0, 1, 2].map((i) => c[i] + d[i] * out + EYE[i]), k);
  };
  parts.push({
    name: 'tzitzCord', material: 'trim', zoom: 1.2, cage: 0.004, cols: steps(10), rows: [0, 0.5, 1], bones: onHead,
    at: (s, t, fine, o) => { const p = under2(s), out = unit([p[0], 0, p[2] - EYE[2] + 0.012]), h = -0.0024 + 0.0046 * sin(t * PI); o[0] = p[0] + out[0] * h; o[1] = p[1] + (t - 0.5) * 0.0075; o[2] = p[2] + out[2] * h; },
    sculpt: [(clay) => cordage(clay, under2, { r: 0.0031, strands: 2, turns: 30, tone: TECHEILES, along: 220 })],
  });
  const tie = behind(KNOT, 0.0065);
  parts.push(pebble({
    name: 'tzitzKnot', centre: tie, radii: [0.0098, 0.0082, 0.0062], turn: PI, cols: 6, rows: 3, zoom: 2.4, cage: 0.003, bones: onHead,
    relief: (l) => 0.2 * (ridge(l[0] * 2.1 + 0.9 * l[1], l[1] * 1.1, 7) - 0.6) - 0.22 * bump(abs(l[0]) - 0.42 - 0.25 * l[1], 0.14) + 0.08 * bump(l[0], 0.4),
    paint: (o, s, t, c) => { const g = 0.78 + 0.32 * abs(sin(o[4] * 16 + o[3] * 5)); for (let i = 0; i < 3; i++) c[i] = TECHEILES[i] * g; c[3] = 0.86; c[4] = 0; },
  }));
  for (const [name, side, low2, wide] of [['tieL', 1, -0.079, 0.0118], ['tieR', -1, -0.071, 0.0112]]) {
    const spot = (t) => { const y = mix(-0.034, low2, t), b = behind(y, 0.0048 + 0.006 * sin(t * 2.6)); return [side * (0.0035 + 0.0135 * t ** 0.8 + 0.002 * sin(t * 5)), b[1], min(b[2], tie[2] + 0.004 + 0.012 * t)]; };
    parts.push({
      name, material: 'trim', zoom: 2, cage: 0.003, cols: [0, 0.32, 0.5, 0.82, 1], rows: [0, 0.45, 1],
      // Its end lies on the nape and stays there when he looks up out of a bow.
      bones: (o, w) => { const k = 0.75 * ramp(EYE[1] + KNOT - 0.004 - o[1], 0, 0.045); w.head = 1 - k; w.neck = k; },
      // A narrow band, wider at its end, thin from behind to in front.
      at: (s, t, fine, o) => {
        const c = spot(t), a = s * TAU, w = wide * (0.42 + 0.58 * ramp(t, 0, 0.45)) / 2, u = -cos(a), v = -sin(a), bow = 0.0016 * (1 - u * u) * sin(t * 4 + side);
        o[0] = c[0] + u * w; o[1] = c[1] + (t > 0.98 ? 0.0012 * u * side : 0); o[2] = c[2] + (v > 0 ? -1 : 1) * 0.0011 * (1 - abs(u) ** 6) - bow;
        o[3] = u; o[4] = v;
        if (fine) { const hem2 = 1 - abs(u); o[2] += (v > 0 ? -1 : 1) * (0.0004 * bump(hem2 - 0.1, 0.1) - 0.0004 * bump(hem2 - 0.24, 0.07) + 0.0007 * (ridge(u * 1.4, t * 3, side * 3) - 0.6)); }
      },
      paint: (o, s, t, c) => { const g = (0.86 + 0.2 * abs(sin(o[0] * 5200 + o[1] * 1500))) * (1 + 0.2 * weave(o[0], o[1], 1.4)); for (let i = 0; i < 3; i++) c[i] = TECHEILES[i] * g; c[3] = 0.86; c[4] = 0; },
    });
  }
  return parts;
}

/** The third cord of the Tzitz, from the middle of the plate over the crown of the Mitznefes to the nape (Rashi on Shemos 28:37, the reading that is chosen at first). */
function crownCord(hat, face) {
  // It comes up from behind the upper edge of the plate, so that it covers no letter. Then it goes over the rim, and along the middle of the
  // cloth. It is drawn tight, so it does not follow each fold.
  let way = [];
  for (const [y, out] of [[0.0605, -0.0042], [0.0652, -0.0038], [0.0685, -0.0006]]) { const c = [0, y, -0.012]; way.push([0, y + EYE[1], c[2] + reach(face.flesh, c, [0, 0, 1], 0.19) + out + EYE[2]]); }
  for (const [s, from, to] of [[0.5, 0.1, 1], [0, 0.985, 0.075]]) for (const u of steps(40)) { const o = []; hat.at(s, mix(from, to, u), false, o); way.push([0, o[1], o[2]]); }
  const middle = [0, EYE[1] + 0.085, EYE[2] - 0.014];
  const cloth0 = way;
  for (let n = 0; n < 5; n++) way = way.map((p, i) => (i < 2 || i > way.length - 3 ? p : [0, 1, 2].map((k) => (way[i - 2][k] + way[i - 1][k] + 2 * p[k] + way[i + 1][k] + way[i + 2][k]) / 6)));
  const far = (p) => hypot(p[1] - middle[1], p[2] - middle[2]);
  // Never under the cloth.
  way = way.map((p, i) => { const low = far(cloth0[i]) - far(p); return low > 0 ? add(p, unit(sub(p, middle)), low) : p; });
  const marks = [0];
  way.forEach((p, i) => { if (i) marks.push(marks[i - 1] + hypot(...sub(p, way[i - 1])) + 1e-7); });
  const [Y, Z] = [1, 2].map((k) => curve(way.map((p, i) => [marks[i] / marks.at(-1), p[k]])));
  const line = (t) => [0, Y(t), Z(t)];
  const raisedLine = (t, h) => {
    const p = line(t), along = unit(sub(line(min(1, t + 0.02)), line(max(0, t - 0.02))));
    let n = [0, along[2], -along[1]];
    if (dot(n, sub(p, middle)) < 0) n = n.map((x) => -x);
    return add(p, n, h);
  };
  // A little off the cloth, but not behind the plate: in lite the cloth has fewer corners and stands out between them.
  const lift = (t) => 0.0022 * ramp(t, 0.02, 0.09);
  return {
    name: 'crownCord', material: 'trim', zoom: 1.2, cage: 0.0045, sculpt: [(clay) => cordage(clay, (t) => raisedLine(t, 0.0022 + lift(t)), { r: 0.0046, strands: 2, turns: 26, tone: TECHEILES, along: 260 })], cols: [0, 0.5, 1], rows: steps(13), bones: (o, w) => { w.head = 1; },
    at: (s, t, fine, o) => {
      const p = raisedLine(t, 0.0006 + lift(t) + 0.0052 * sin(s * PI));
      for (let i = 0; i < 3; i++) o[i] = p[i];
      // Seen from in front, the left side comes first.
      o[0] = (s - 0.5) * 0.0105;
    },
  };
}


// ---------------------------------------------------------------------------
// The two of them
// ---------------------------------------------------------------------------

const flip = (p) => [-p[0], p[1], p[2]];
const at0 = (x, y, z) => [x, EYE[1] + y, EYE[2] + z];
const sidelocks = (seed, down) => [1, -1].map((s) => ({ from: at0(s * 0.0752, 0.02, 0.013), to: at0(s * 0.0715, down, 0.0195), wide: 0.0078, flat: 0.4, sweep: 0.0024 * s, seed: seed + s }));

/** Finer lines at the eyes, the nose and the mouth. */
const HEAD_COLS = [0, 0.03, 0.066, 0.108, 0.156, 0.208, 0.258, 0.302, 0.338, 0.367, 0.392, 0.414, 0.433, 0.451, 0.468, 0.484, 0.5].flatMap((x) => (x === 0.5 ? [x] : [x, 1 - x])).sort((a, b) => a - b);
const HEAD_ROWS = [0, 0.04, 0.08, 0.12, 0.16, TE, 0.25, 0.3, 0.345, 0.385, T0, 0.452, 0.482, 0.512, 0.54, 0.57, 0.6, 0.63, 0.66, 0.69, 0.717, 0.744, 0.772, 0.802, 0.835, 0.87, 1];

function figure(kind) {
  if (kind === 'kohen_lavan') {
    const face = { ...head({ hair: [0x2a1d14, 0x33241a, 0x20160f, 0x3b2a1d], skin: 0xbd8b68, iris: 0x4a2f1c, lipTone: 0xa3604e, beard: { length: 0.008, width: 1, curl: 0.62 }, curl: 1, locks: 1, low: -0.215, browHair: 1, age: 0.12, seed: 3 }), cols: HEAD_COLS, rows: HEAD_ROWS };
    const folds = { n: 12, top: 1.1, deep: 0.036, seed: 1.3 };
    const gown = robe({ form: loft(BELTED, 0.066), folds, belt: 1.1, girdle: [1.061, 1.143], tuck: 0.004, tone: LINEN, rows: 24, cols: 52, seed: 1 });
    const knotX = 0.066, knotTurn = 0.46;
    const front = (turn, y, out) => { const o = []; gown.form.off(turn, gown.form.level(y), out, o); return o; };
    const centre = front(knotTurn, 1.1, 0.021);
    const belt = sash({ over: gown, thick: 0.0036, pattern: avnet, laps: [[0.5, 0.5, 0, 0], [0.42, 0.4, 0.14, knotTurn + PI], [0.56, 0.4, 0.14, knotTurn]] });
    const endL = hanging({ name: 'endL', over: gown, on: [gown.patch, belt], x: knotX - 0.012, wide: 0.05, from: 1.09, to: 0.43, pattern: avnet, slant: -0.012, seed: 4 });
    const endR = hanging({ name: 'endR', over: gown, on: [gown.patch, belt, endL], x: knotX + 0.024, wide: 0.05, from: 1.09, to: 0.57, pattern: avnet, slant: 0.02, seed: 7 });
    return {
      kind, tall: 1.75, parts: [face, ear(face), ...tufts(sidelocks(20, -0.05), face), ...hand(face), ...foot(face), gown.patch, sleeve({ tone: LINEN, cap: 0.0085, beside: [[1.1, 0.193], [1.16, 0.2], [1.212, 0.2], [1.252, 0.14]] }), belt, endL, endR,
        pebble({
          name: 'knot', centre, radii: [0.027, 0.037, 0.015], turn: knotTurn, tilt: 0.28, cols: 9, rows: 6, zoom: 1.7,
          relief: (l) => { const a = l[1] * 1.5 + 0.5 * l[0]; return 0.13 * (ridge(l[0] * 2.6 + 0.5 * l[1], l[1] * 0.7, 4) - 0.6) + 0.1 * bump(a - 1.05, 0.5) - 0.12 * bump(a - 0.62, 0.13) - 0.12 * bump(a + 0.7, 0.13); },
          paint: (o, s, t, c) => { avnet(c, o[1] * 0.9 + 0.01, clip(0.5 + o[3] * 0.52)); }, bones: (o, w) => Object.assign(w, gown.faces.ahead(o[0], o[1]).bones()),
        }),
        hat({ rim: [0.044, 0.014, -0.028], top: 0.175, half: [0.0835, 0.1015, 0.1], loose: 0.3, cols: 32, rows: 12, seed: 5, gathers: 3.2, crown: [[0, 1], [0.2, 1.04], [0.4, 0.98], [0.56, 0.88], [0.72, 0.705], [0.86, 0.47], [0.95, 0.265], [1, 0]], tall: [[0, 0], [0.2, 0.2], [0.4, 0.42], [0.56, 0.6], [0.72, 0.775], [0.86, 0.918], [0.95, 0.982], [1, 1]],
          thick: 0.0062, bands: [[2, -16, 0.07, 0.031, 2], [-13, -18, 0.037, 0.03, 2], [13, -17, 0.035, 0.031, 2]] })],
    };
  }
  const face = { ...head({ hair: [0x3a3633, 0x4b4743, 0x2b2826, 0x625d58, 0x77716a], beard: { length: 0.018, width: 1.1, curl: 0.5, tone: [0x5d5854, 0x7b756f, 0x44403d, 0x98918a, 0x34312f] }, skin: 0xb48664, lipTone: 0x99594a, iris: 0x4b3524, curl: 0.42, locks: 1.05, low: -0.243, rests: [-0.175, -0.105], browHair: 1.15, brow: 1.08, nose: 1.06, cheek: 1.03, full: 0.93, age: 0.85, seed: 9 }), cols: HEAD_COLS, rows: HEAD_ROWS, zoom: 2.4 };
  const folds = { n: 12, top: 1.1, deep: 0.026, seed: 2.1 };
  // The Kesones of the Kohen Gadol is woven in small boxes (tashbetz, Shemos 28:39).
  const boxes = (turn, y) => 0.0005 * (abs(sin(turn * 62)) + abs(sin(y * 330)));
  // It is a little narrower under the arms, where one sees it in the slits of the Me'il, and at the knees, where the hem of the Me'il swings over it.
  const form = loft(BELTED.map((ring) => ring.map((x, i) => (i > 2 && i < 6 ? x - 0.004 * bump(ring[1] - 1.2, 0.17) - (i === 3 ? 0.006 : 0.02) * bump(ring[1] - 0.42, 0.3) : x))), 0.066);
  // Behind each slit it goes up to 1.31, above the armpit, with a row of corners at 1.2: so from beside him one sees the Kesones in the slit however he holds his arms.
  const gown = robe({
    name: 'kesones', form, folds, belt: 1.1, girdle: [1.068, 1.122], seen: (turn) => abs(abs(turn) - PI / 2) < 0.3, through: [[0.5, 0.5], [1.2, 1.31], [null, 1.2]], tone: LINEN, rows: 15, cols: 32, seed: 2, relief: boxes, zoom: 0.62, loose: 0.6,
    // Most of the picture goes to what shows: the part below the Me'il, and the neck.
    favour: { rows: (t) => (t > 0.42 && t < 0.92 ? 0.35 : 1) },
    // It moves with the legs and the arms by as much as the Me'il over it.
    legs: 0.74, sleeves: 0.35,
    // The Me'il covers it from the collar down to the knee, but for the two slits at the sides, which the Efod covers again. What nobody sees is left out.
    hole: (s, t) => { const turn = (s - 0.5) * TAU, y = form.at(turn, 1 - clip((t - 0.045) / 0.955), [])[1]; const side = abs(abs(turn) - PI / 2); return y > 0.505 && y < 1.44 && !(side < 0.3 && (y < 0.6 || (y > 1.12 && y < 1.27))); },
  });
  const mitznefes = hat({
    rim: [0.066, 0.028, -0.024], top: 0.166, half: [0.088, 0.0935, 0.1], cols: 28, rows: 12, seed: 8, thick: 0.0048, gathers: 3.4, soft: 1.1,
    crown: [[0, 0.925], [0.12, 0.99], [0.28, 1.04], [0.44, 1.02], [0.6, 0.91], [0.75, 0.71], [0.88, 0.44], [0.95, 0.25], [1, 0]], tall: [[0, 0], [0.12, 0.14], [0.28, 0.325], [0.44, 0.515], [0.6, 0.7], [0.75, 0.85], [0.88, 0.95], [0.95, 0.985], [1, 1]],
    bands: [[4, -8, 0.128, 0.03, 3], [-32, 4, 0.108, 0.026, 3], [30, -4, 0.102, 0.027, 3], [-20, -22, 0.086, 0.025, 3], [22, -26, 0.082, 0.025, 3], [-13, -24, 0.052, 0.024, 3], [12, -26, 0.05, 0.024, 3], [-38, -14, 0.082, 0.022, 3], [36, -18, 0.078, 0.022, 3]],
  });
  return {
    kind, tall: 1.78, parts: [face, ear(face), ...tufts(sidelocks(40, -0.055), face), ...hand(face), ...foot(face), gown.patch, sleeve({ tone: LINEN, rows: 14, cols: 12, seed: 5, under: 0.35, slim: 0.855, beside: [[0.8, 0.206], [0.835, 0.217], [0.86, 0.222], [0.915, 0.22], [0.98, 0.206], [1.185, 0.206], [1.225, 0.146]] }), ...vestments(gown, face), mitznefes, crownCord(mitznefes, face)],
  };
}

// ---------------------------------------------------------------------------
// The forge
// ---------------------------------------------------------------------------

/** Where each chart stands in the square texture, in texels. A chart may lie on its side. Tries sizes until the largest that fits. */
function pack(charts, size, pad) {
  const attempt = (k) => {
    const list = charts.map((c, i) => ({ i, w: max(6, Math.round(c.w * k)), h: max(6, Math.round(c.h * k)) })).sort((a, b) => max(b.w, b.h) - max(a.w, a.h) || b.w * b.h - a.w * a.h);
    let free = [{ x: 0, y: 0, w: size, h: size }];
    const put = [];
    for (const c of list) {
      let best = null;
      for (const turned of [false, true]) {
        const [w, h] = turned ? [c.h + 2 * pad, c.w + 2 * pad] : [c.w + 2 * pad, c.h + 2 * pad];
        for (const f of free) if (f.w >= w && f.h >= h) { const score = min(f.w - w, f.h - h); if (!best || score < best.score) best = { score, x: f.x, y: f.y, w, h, turned }; }
      }
      if (!best) return null;
      const { w, h } = best;
      put[c.i] = { x: best.x + pad, y: best.y + pad, w: c.w, h: c.h, turned: best.turned };
      const next = [];
      for (const f of free) {
        if (best.x >= f.x + f.w || best.x + w <= f.x || best.y >= f.y + f.h || best.y + h <= f.y) { next.push(f); continue; }
        if (best.x > f.x) next.push({ ...f, w: best.x - f.x });
        if (best.x + w < f.x + f.w) next.push({ ...f, x: best.x + w, w: f.x + f.w - best.x - w });
        if (best.y > f.y) next.push({ ...f, h: best.y - f.y });
        if (best.y + h < f.y + f.h) next.push({ ...f, y: best.y + h, h: f.y + f.h - best.y - h });
      }
      free = next.filter((a, i) => !next.some((b, j) => i !== j && a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h && (i > j || a.w * a.h < b.w * b.h)));
    }
    return put;
  };
  let [lo, hi, best] = [size * 0.05, size * 4, null];
  for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; const got = attempt(mid); if (got) { best = got; lo = mid; } else hi = mid; }
  return best;
}

const swap = (bones) => Object.fromEntries(Object.entries(bones).map(([k, x]) => [/[a-z]L$/.test(k) ? `${k.slice(0, -1)}R` : /[a-z]R$/.test(k) ? `${k.slice(0, -1)}L` : k, x]));


/**
 * Stage B. Lays the grid of each part, finds which side is out, gives each chart its place in the picture, and makes the light mesh of quads.
 * `bed` is the same mesh once for each chart, with the cage round it: what the sculpt is baked onto.
 */
function layCage(model, size) {
  const scale = model.tall / 1.75;
  const parts = model.parts.map((p) => ({ ...p, cols: Array.isArray(p.cols) ? p.cols : steps(p.cols), rows: Array.isArray(p.rows) ? p.rows : steps(p.rows) }));
  const byName = new Map(parts.map((p) => [p.name, p]));
  const o = new Array(12).fill(0);
  const point = (part, s, t, fine) => { o.fill(0, 3); part.at(s, t, fine, o); return [o[0], o[1], o[2]]; };

  // ---- The grid of each part ----
  for (const part of parts) {
    const source = part.share ? byName.get(part.share) : part;
    if (part.share) {
      part.turned = source.turned;
      const { M, nc } = source.grid;
      const middle = (list, k) => (list[k] + list[k + 1]) / 2;
      part.grid = part.hole === source.hole ? source.grid : { ...source.grid, M: M.map((m, i) => (part.hole(middle(part.cols, i % (nc - 1)), middle(part.rows, floor(i / (nc - 1)))) ? null : m)) };
      continue;
    }
    const [nc, nr] = [part.cols.length, part.rows.length];
    const P = [], N = [], W = [], M = [];
    const mid = part.rows[floor(nr / 2)];
    part.closed = hypot(...sub(point(part, 0, mid, false), point(part, 1, mid, false))) < 1e-4;
    for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) {
      P.push(point(part, part.cols[c], part.rows[r], false));
      const bones = {};
      part.bones([...o], bones, part.cols[c], part.rows[r]);
      W.push(bones);
    }
    // Which way is out: away from the middle of its own ring, or from the axis of the body for an open sheet.
    let vote = 0;
    const e = 0.004;
    for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) {
      const [s, t] = [part.cols[c], part.rows[r]];
      const side = part.closed ? 0 : 1;
      const [s0, s1] = side ? [max(0, s - e), min(1, s + e)] : [s - e, s + e];
      // At the fold of a hem the outer cloth decides. The turned-in side is dark and hardly seen.
      const [t0, t1] = [part.fold !== undefined && abs(t - part.fold) < 1e-6 ? t : max(0, t - e), min(1, t + e)];
      const n = cross(sub(point(part, s1, t, false), point(part, s0, t, false)), sub(point(part, s, t1, false), point(part, s, t0, false)));
      N.push(n);
      const p = P[r * nc + c];
      let from = [0, p[1], p[2] > 0 ? 0 : -0.01];
      if (part.closed && !part.copies) { from = [0, 0, 0]; for (let k = 0; k < nc - 1; k++) from = add(from, P[r * nc + k], 1 / (nc - 1)); if (hypot(...sub(p, from)) < 1e-5) continue; } else if (part.copies) from = part.closed && nr > 2 ? [0, p[1], 0] : [p[0], p[1], -1];
      vote += Math.sign(dot(n, sub(p, from))) * hypot(...n) ** 0.5;
    }
    part.turned = vote < 0;
    const shut = (row) => hypot(...sub(P[row * nc], P[row * nc + floor(nc / 2)])) < 4e-4;
    if (part.closed && !part.copies && shut(0) && shut(nr - 1)) {
      // A shape that is closed all round has its outside where its volume is above nothing.
      const mean = P.reduce((q, x) => add(q, x, 1 / P.length), [0, 0, 0]);
      let volume = 0;
      for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) for (const f of corners(nc, r, c)) { const [a, b, d] = f.map((i) => sub(P[i], mean)); volume += dot(a, cross(b, d)); }
      part.turned = volume < 0;
    }
    if (part.even) for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) {
      // The normals of the light mesh itself, where the sculpt under it has steps. At the fold of a hem only the outer cloth counts.
      let n = [0, 0, 0];
      for (const [dr, dc] of [[0, 0], [0, -1], [-1, 0], [-1, -1]]) {
        const row = r + dr, pole = r === nr - 1 && shut(r) || r === 0 && shut(0);
        if (row < 0 || row >= nr - 1 || (dr < 0 && part.fold !== undefined && abs(part.rows[r] - part.fold) < 1e-6)) continue;
        for (let k = pole ? 0 : 1; k < (pole ? nc - 1 : 2); k++) {
          let col = pole ? k : c + dc;
          if (part.closed) col = (col + nc - 1) % (nc - 1);
          if (col < 0 || col >= nc - 1) continue;
          n = add(n, cross(sub(P[(row + 1) * nc + col + 1], P[row * nc + col]), sub(P[(row + 1) * nc + col], P[row * nc + col + 1])));
        }
      }
      N[r * nc + c] = n;
    }
    const centre = (r) => { let q = [0, 0, 0]; for (let k = 0; k < nc - 1; k++) q = add(q, P[r * nc + k], 1 / (nc - 1)); return q; };
    for (let i = 0; i < N.length; i++) {
      let n = N[i];
      const long = hypot(...n), r = floor(i / nc);
      const pole = (r === 0 || r === nr - 1) && hypot(...sub(P[r * nc], P[r * nc + floor(nc / 2)])) < 4e-4 && hypot(...sub(P[r * nc], P[r * nc + floor(nc / 4)])) < 4e-4;
      if (pole && !part.even) { n = sub(P[r * nc], centre(r === 0 ? 1 : nr - 2)); N[i] = unit(n); if (part.turned) N[i] = N[i].map((x) => -x); } else N[i] = long > 1e-12 ? n.map((x) => x / long) : [0, 1, 0];
      if (part.turned) N[i] = N[i].map((x) => -x);
    }
    const material = (r, c) => {
      if (typeof part.material === 'string') return part.material;
      point(part, (part.cols[c] + part.cols[c + 1]) / 2, (part.rows[r] + part.rows[r + 1]) / 2, true);
      return part.material(o);
    };
    for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) M.push(part.hole?.((part.cols[c] + part.cols[c + 1]) / 2, (part.rows[r] + part.rows[r + 1]) / 2) ? null : material(r, c));
    part.grid = { P, N, W, M, nc, nr };
    // How long the grid is each way. Each column and row gets a share of the picture by its length, and more where `favour` asks for it.
    const wide = new Float64Array(nc - 1), high = new Float64Array(nr - 1);
    for (let r = 0; r < nr; r++) for (let c = 1; c < nc; c++) wide[c - 1] += hypot(...sub(P[r * nc + c], P[r * nc + c - 1])) / nr;
    for (let r = 1; r < nr; r++) for (let c = 0; c < nc; c++) high[r - 1] += hypot(...sub(P[r * nc + c], P[(r - 1) * nc + c])) / nc;
    const share = (list, lengths, by) => { const total = lengths.reduce((a, b) => a + b, 0); const w = [...lengths].map((l, i) => (l + 0.12 * total * (list[i + 1] - list[i])) * (by ? by((list[i] + list[i + 1]) / 2) : 1)), sum = w.reduce((a, b) => a + b, 0); let at = 0; return [0, ...w.map((x) => (at += x / sum))].map((x, i) => (i === w.length ? 1 : x)); };
    part.U = share(part.cols, wide, part.favour?.cols); part.V = share(part.rows, high, part.favour?.rows);
    part.size = [wide.reduce((a, b) => a + b, 0) * part.zoom, high.reduce((a, b) => a + b, 0) * part.zoom];
  }

  // ---- Charts ----
  const pad = max(3, round(size / 205));
  const own = parts.filter((p) => !p.share);
  const spots = pack(own.map((p) => ({ w: p.size[0], h: p.size[1] })), size, pad);
  own.forEach((p, i) => { p.spot = spots[i]; });
  for (const p of parts) if (p.share) { const from = byName.get(p.share); Object.assign(p, { spot: from.spot, U: from.U, V: from.V }); }

  // ---- The light mesh ----
  const meshes = {};
  /** The place in the picture of a corner of the grid. */
  const chartPoint = (part, c, r) => { const { x, y, w, h, turned } = part.spot, u = part.U[c], v = part.V[r]; return turned ? [(x + v * h) / size, (y + u * w) / size] : [(x + u * w) / size, (y + v * h) / size]; };
  const emit = (part, put, mirror, inside) => {
    const { P, N, W, M, nc, nr } = part.grid;
    const at = new Map();
    const reverse = part.turned !== mirror !== inside;
    const vertex = (mesh, name, i) => {
      const key = `${name}:${i}`;
      if (at.has(key)) return at.get(key);
      let p = P[i], n = N[i];
      if (inside) { const rim = Number(i % nc === 0 || i % nc === nc - 1 || i < nc); p = add(p, n, -(typeof part.inside === 'function' ? part.inside(part.cols[i % nc], part.rows[floor(i / nc)]) : part.inside ?? 0) * (rim ? (part.shut ? 0 : 0.35) : 1)); n = n.map((v) => -v); }
      let bones = W[i];
      if (put) { p = put.at(p); n = put.turnBy(n); bones = put.bones; }
      if (mirror) { p = flip(p); n = flip(n); bones = swap(bones); }
      const id = mesh.pos.length / 3;
      mesh.pos.push(p[0] * scale, p[1] * scale, p[2] * scale);
      mesh.nor.push(...n);
      mesh.uv.push(...chartPoint(part, i % nc, floor(i / nc)));
      mesh.bones.push(bones);
      at.set(key, id);
      return id;
    };
    for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) {
      const name = M[r * (nc - 1) + c];
      if (!name) continue;
      const mesh = (meshes[name] ??= { pos: [], nor: [], uv: [], bones: [], tris: [] });
      for (const f of corners(nc, r, c, part.alike && part.rows[r] < part.fold)) {
        const [p, q, z] = f.map((i) => P[i]);
        if (hypot(...cross(sub(q, p), sub(z, p))) < 1e-11) continue;
        const ids = f.map((i) => vertex(mesh, name, i));
        mesh.tris.push(...(reverse ? [ids[0], ids[2], ids[1]] : ids));
      }
    }
  };
  for (const part of parts) {
    const inside = part.inside !== undefined;
    if (part.copies) for (const put of part.copies) emit(part, turner(put), false, inside); else emit(part, null, false, inside);
    if (part.twin) emit(part, null, true, inside);
  }

  // ---- What the sculpt is baked onto: each chart once, in the place of its island ----
  const bed = { pos: [], cage: [], uv: [], tris: [], from: [] };
  for (const part of own) {
    const { P, N, M, nc, nr } = part.grid, base = bed.pos.length / 3;
    P.forEach((p, i) => { bed.pos.push(...p); bed.cage.push(...add(p, N[i], part.cage ?? 0.005)); bed.uv.push(...chartPoint(part, i % nc, floor(i / nc))); bed.from.push(part.island ?? part.name); });
    for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) {
      if (!M[r * (nc - 1) + c]) continue;
      for (const f of corners(nc, r, c, part.alike && part.rows[r] < part.fold)) { if (hypot(...cross(sub(P[f[1]], P[f[0]]), sub(P[f[2]], P[f[0]]))) < 1e-11) continue; const [a, b, d] = f.map((i) => base + i); bed.tris.push(...(part.turned ? [a, d, b] : [a, b, d])); }
    }
  }
  return { meshes, bed, own, scale };
}
/**
 * The two triangles of a quad of a grid with `nc` columns. `other` cuts it along the other diagonal. Where a part is `alike`, the cloth turned in at its hem is
 * cut like the cloth over it, so the two never cross.
 */
const corners = (nc, r, c, other = false) => { const [a, b, d, e] = [r * nc + c, r * nc + c + 1, (r + 1) * nc + c + 1, (r + 1) * nc + c]; return other ? [[a, b, e], [b, d, e]] : [[a, b, d], [a, d, e]]; };
const turner = ({ move, turn, bones }) => { const [c, s] = [cos(turn), sin(turn)]; const turnBy = (n) => [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c]; return { turnBy, bones, at: (p) => add(turnBy(p), move) }; };

// ---------------------------------------------------------------------------
// Stage A runs in several threads. Each makes the figure anew and sculpts the pieces that it is given.
// ---------------------------------------------------------------------------

/** All pieces of the sculpt. A part without a sculpt of its own is its grid, laid as fine as the picture and with its full relief. */
function piecesOf(own, only) {
  const list = [];
  for (const part of own) {
    if (only && !only.test(part.name)) continue;
    if (part.sculpt) part.sculpt.forEach((_, i) => list.push({ part: part.name, island: part.island ?? part.name, piece: i, weight: i === 0 ? 9 : 2 }));
    else if (!part.island) { list.push({ part: part.name, island: part.name, nu: max(12, round(part.spot.w * 0.8)), nv: max(8, round(part.spot.h * 0.8)), turned: part.turned, weight: (part.spot.w * part.spot.h) / 4e5 }); }
  }
  return list.sort((a, b) => b.weight - a.weight);
}

function sculptPiece(model, { part: name, piece, nu, nv, turned }) {
  const part = model.parts.find((p) => p.name === name), clay = new Clay();
  if (piece !== undefined) part.sculpt[piece](clay);
  else {
    const o = new Array(12).fill(0);
    clay.sheet(nu, nv, (s, t, p, c) => { o.fill(0, 3); part.at(s, t, true, o); part.paint(o, s, t, c); p[0] = o[0]; p[1] = o[1]; p[2] = o[2]; }, { turned, hole: part.hole });
  }
  return clay.done();
}

if (!isMainThread) {
  const model = figure(workerData.kind);
  parentPort.on('message', (job) => { const made = sculptPiece(model, job); parentPort.postMessage({ job, made }, [made.pos.buffer, made.tint.buffer, made.quads.buffer]); });
  parentPort.postMessage({ ready: true });
}

async function sculpt(kind, jobs, threads) {
  const queue = [...jobs], out = [];
  await Promise.all(Array.from({ length: min(threads, jobs.length) }, () => new Promise((resolve, reject) => {
    const worker = new Worker(SELF, { workerData: { kind, grain: GRAIN } });
    const next = () => { const job = queue.shift(); if (job) worker.postMessage(job); else { resolve(); void worker.terminate(); } };
    worker.on('message', ({ job, made }) => { if (made) out.push({ ...job, ...made }); next(); });
    worker.on('error', reject);
  })));
  return out.sort((a, b) => (a.part + a.piece < b.part + b.piece ? -1 : 1));
}

/**
 * Gives every island a place of its own beside the others, so that no ray from one meets another. Returns, for each, how far it moves.
 */
function standApart(pieces, bed) {
  const box = new Map();
  const grow = (name, x, y, z) => { let b = box.get(name); if (!b) box.set(name, b = [9, 9, 9, -9, -9, -9]); b[0] = min(b[0], x); b[1] = min(b[1], y); b[2] = min(b[2], z); b[3] = max(b[3], x); b[4] = max(b[4], y); b[5] = max(b[5], z); };
  for (const { island, pos } of pieces) for (let i = 0; i < pos.length; i += 3) grow(island, pos[i], pos[i + 1], pos[i + 2]);
  for (let i = 0; i < bed.from.length; i++) grow(bed.from[i], bed.pos[i * 3], bed.pos[i * 3 + 1], bed.pos[i * 3 + 2]);
  const moves = new Map(), gap = 0.14;
  let [x, z, deep] = [0, 0, 0];
  for (const [name, b] of [...box].sort((p, q) => (q[1][4] - q[1][1]) - (p[1][4] - p[1][1]))) {
    if (x > 2.6) { x = 0; z += deep + gap; deep = 0; }
    moves.set(name, [x - b[0] - 1.3, -(b[1] + b[4]) / 2, z - b[2]]);
    x += b[3] - b[0] + gap; deep = max(deep, b[5] - b[2]);
  }
  return moves;
}

/**
 * The sculpt as plain files for Blender: places on the body, places apart from each other, colours and quads. A part with `off` stands so far away from
 * its place while the shade is measured: from the sculpted folds under it, which are higher than those of the light mesh, or from the cloth that it is sewn into.
 */
async function pressSculpt(dir, model, pieces, bed) {
  const moves = standApart(pieces, bed), byName = new Map(model.parts.map((p) => [p.name, p]));
  const [points, faces] = [pieces.reduce((n, p) => n + p.pos.length / 3, 0), pieces.reduce((n, p) => n + p.quads.length / 4, 0)];
  const home = new Float32Array(points * 3), apart = new Float32Array(points * 3), tint = new Float32Array(points * 4), grain = new Float32Array(points * 4), quads = new Int32Array(faces * 4);
  const twins = { pos: [], quads: [] };
  let [v, f, w] = [0, 0, 0];
  for (const piece of pieces) {
    const part = byName.get(piece.part), move = moves.get(piece.island), put = part.copies ? turner(part.copies[floor(part.copies.length / 2)]) : null, n = piece.pos.length / 3;
    const own = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const p = [piece.pos[i * 3], piece.pos[i * 3 + 1], piece.pos[i * 3 + 2]], h = put ? put.at(p) : p, off = part.off?.(h);
      for (let k = 0; k < 3; k++) { own[i * 3 + k] = h[k]; home[(v + i) * 3 + k] = h[k] + (off ? off[k] : 0); apart[(v + i) * 3 + k] = p[k] + move[k]; tint[(v + i) * 4 + k] = piece.tint[i * 5 + k]; }
      tint[(v + i) * 4 + 3] = 1; grain[(v + i) * 4] = 0; grain[(v + i) * 4 + 1] = piece.tint[i * 5 + 3]; grain[(v + i) * 4 + 2] = piece.tint[i * 5 + 4]; grain[(v + i) * 4 + 3] = 1;
    }
    for (let i = 0; i < piece.quads.length; i++) quads[f * 4 + i] = piece.quads[i] + v;
    if (part.twin) { const m = own.slice(); for (let i = 0; i < m.length; i += 3) m[i] = -m[i]; const q = Int32Array.from(piece.quads, (x) => x + w); twins.pos.push(m); twins.quads.push(q); w += n; }
    v += n; f += piece.quads.length / 4;
  }
  const join = (Type, list) => { const all = new Type(list.reduce((n, a) => n + a.length, 0)); let at = 0; for (const a of list) { all.set(a, at); at += a.length; } return all; };
  const shift = (list) => Float32Array.from(list, (x, i) => x + moves.get(bed.from[floor(i / 3)])[i % 3]);
  const files = { home, apart, tint, grain, quads, twinPos: join(Float32Array, twins.pos), twinQuads: join(Int32Array, twins.quads), bedPos: shift(bed.pos), bedCage: shift(bed.cage), bedUv: Float32Array.from(bed.uv), bedTris: Int32Array.from(bed.tris) };
  for (const [name, data] of Object.entries(files)) await fs.writeFile(path.join(dir, `${name}.bin`), Buffer.from(data.buffer, data.byteOffset, data.byteLength));
  return { points, faces };
}

/** Runs inside Blender. Stage C: the shade of the dressed sculpt, then normals, colour, shade, roughness and metal from the sculpt onto the cage. */
async function bakeInBlender({ dir, kind, size, samples, shade }) {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  const scene = C.scene;
  const load = (name, Type) => {
    const total = fs.stat(`${name}.bin`).bytes, all = new Uint8Array(total), most = 32 * 1024 * 1024;
    for (let at = 0; at < total; at += most) all.set(fs.read_bytes(`${name}.bin`, { offset: at, length: Math.min(most, total - at) }), at);
    return new Type(all.buffer);
  };
  /** Blender counts Z as up: (x, y, z) of the viewer is (x, -z, y) there. */
  const toBlender = (p) => { const q = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { q[i] = p[i]; q[i + 1] = -p[i + 2]; q[i + 2] = p[i + 1]; } return q; };
  const only = (...objs) => { bpy.ops.object.select_all({ action: 'DESELECT' }); for (const o of objs) o.select_set(true); C.view_layer.objects.active = objs[objs.length - 1]; };
  const upload = async (name, pos, faces, sides, extra = {}) => {
    const o = D.objects.new(name, D.meshes.new(name));
    scene.collection.objects.link(o);
    await bulk.mesh_upload({ object: name, positions: toBlender(pos), face_vertices: faces, face_sizes: new Int32Array(faces.length / sides).fill(sides), smooth: true, ...extra });
    return o;
  };
  const times = {};
  let clock = Date.now();
  const lap = (name) => { times[name] = Math.round((Date.now() - clock) / 100) / 10; clock = Date.now(); };

  const master = await upload('sculpt', load('home', Float32Array), load('quads', Int32Array), 4, { colors: load('grain', Float32Array), color_name: 'grain', color_domain: 'POINT' });
  const twinPos = load('twinPos', Float32Array);
  const twins = twinPos.length ? await upload('twins', twinPos, load('twinQuads', Int32Array), 4) : null;
  const paint = (name, data) => { const a = master.data.attributes.get(name) ?? master.data.attributes.new({ name, type: 'FLOAT_COLOR', domain: 'POINT' }); if (data) a.data.foreach_set('color', data); return a; };
  paint('tint', load('tint', Float32Array));
  paint('shade');
  lap('load');

  scene.render.engine = 'CYCLES';
  scene.cycles.device = 'CPU';
  scene.cycles.use_denoising = false;
  scene.cycles.use_adaptive_sampling = false;
  if (!scene.world) scene.world = D.worlds.new('World');
  scene.world.light_settings.distance = 0.16;

  // ---- The shade of the dressed figure, for each point of the sculpt ----
  const clay = D.materials.new('clay');
  clay.use_nodes = true;
  master.data.materials.append(clay);
  master.data.color_attributes.active_color = master.data.color_attributes.get('shade');
  only(master);
  scene.cycles.samples = shade;
  scene.render.bake.target = 'VERTEX_COLORS';
  bpy.ops.object.bake({ type: 'AO', target: 'VERTEX_COLORS' });
  scene.render.bake.target = 'IMAGE_TEXTURES';
  if (twins) D.objects.remove(twins, { do_unlink: true });
  const count = master.data.vertices.length;
  const seen = new Float32Array(count * 4), grain = new Float32Array(count * 4);
  master.data.attributes.get('shade').data.foreach_get('color', seen);
  master.data.attributes.get('grain').data.foreach_get('color', grain);
  let mean = 0;
  for (let i = 0; i < count; i++) { grain[i * 4] = seen[i * 4]; mean += seen[i * 4] / count; }
  master.data.attributes.get('grain').data.foreach_set('color', grain);
  lap('shade');

  // ---- The parts stand apart, and rays go from the cage onto them ----
  master.data.vertices.foreach_set('co', toBlender(load('apart', Float32Array)));
  master.data.update();
  const bedTris = load('bedTris', Int32Array), bedUv = load('bedUv', Float32Array), uvs = new Float32Array(bedTris.length * 2);
  bedTris.forEach((v, i) => { uvs[i * 2] = bedUv[v * 2]; uvs[i * 2 + 1] = bedUv[v * 2 + 1]; });
  const bed = await upload('bed', load('bedPos', Float32Array), bedTris, 3, { uvs });
  const cage = await upload('cage', load('bedCage', Float32Array), bedTris, 3, { uvs });
  cage.hide_render = true;
  const mat = D.materials.new('bed');
  mat.use_nodes = true;
  bed.data.materials.append(mat);
  const target = mat.node_tree.nodes.new('ShaderNodeTexImage');
  for (const x of Array.from(mat.node_tree.nodes)) x.select = false;
  target.select = true;
  mat.node_tree.nodes.active = target;
  const tree = clay.node_tree;
  for (const x of Array.from(tree.nodes)) tree.nodes.remove(x);
  const out = tree.nodes.new('ShaderNodeOutputMaterial'), glow = tree.nodes.new('ShaderNodeEmission'), from = tree.nodes.new('ShaderNodeAttribute');
  tree.links.new(from.outputs.get('Color'), glow.inputs.get('Color'));
  tree.links.new(glow.outputs.get('Emission'), out.inputs.get('Surface'));
  scene.render.bake.use_selected_to_active = true;
  scene.render.bake.use_cage = true;
  scene.render.bake.cage_object = cage;
  scene.render.bake.max_ray_distance = 0.05;
  scene.render.bake.margin = 0;
  scene.render.bake.normal_space = 'OBJECT';
  scene.cycles.samples = samples;
  for (const [name, type, attribute] of [['normal', 'NORMAL', 'tint'], ['colour', 'EMIT', 'tint'], ['grain', 'EMIT', 'grain']]) {
    const img = D.images.new(name, { width: size, height: size, alpha: false, float_buffer: true });
    img.colorspace_settings.name = 'Non-Color';
    target.image = img;
    from.attribute_name = attribute;
    only(master, bed);
    bpy.ops.object.bake({ type, use_selected_to_active: true, use_cage: true, cage_object: 'cage', max_ray_distance: 0.05, margin: 0, normal_space: 'OBJECT', use_clear: true });
    await ba.image.save({ image: img.name, path: `${dir}/${kind}_${name}.png`, raw: true, bit_depth: 16 });
    D.images.remove(img);
    lap(name);
  }
  return { points: count, mean, times };
}

/** Runs inside Blender. Stage D: builds the armature, binds the light meshes to it and exports them. */
async function rigInBlender({ kind, dir, meshes, bones }) {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  const scene = C.scene;
  /** Blender counts Z as up: (x, y, z) of the viewer is (x, -z, y) there. */
  const toBlender = (p) => { const q = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { q[i] = p[i]; q[i + 1] = -p[i + 2]; q[i + 2] = p[i + 1]; } return q; };
  const only = (...objs) => { bpy.ops.object.select_all({ action: 'DESELECT' }); for (const o of objs) o.select_set(true); C.view_layer.objects.active = objs[0]; };
  const upload = async (name, pos, faces, sides, uv) => {
    const o = D.objects.new(name, D.meshes.new(name));
    scene.collection.objects.link(o);
    const uvs = new Float32Array(faces.length * 2);
    faces.forEach((v, i) => { uvs[i * 2] = uv[v * 2]; uvs[i * 2 + 1] = uv[v * 2 + 1]; });
    await bulk.mesh_upload({ object: name, positions: toBlender(pos), face_vertices: Int32Array.from(faces), face_sizes: new Int32Array(faces.length / sides).fill(sides), smooth: true, uvs });
    return o;
  };
  const low = [];
  for (const [name, m] of Object.entries(meshes)) low.push([name, m, await upload(`${kind}_${name}`, m.pos, m.tris, 3, m.uv)]);

  // ---- Bones and weights ----
  const rig = D.objects.new(`${kind}_rig`, D.armatures.new(`${kind}_rig`));
  scene.collection.objects.link(rig);
  only(rig);
  bpy.ops.object.mode_set({ mode: 'EDIT' });
  for (const [name, parent, head, tail] of bones) {
    const e = rig.data.edit_bones.new(name);
    e.head = [head[0], -head[2], head[1]];
    e.tail = [tail[0], -tail[2], tail[1]];
    if (parent) e.parent = rig.data.edit_bones.get(parent);
  }
  bpy.ops.object.mode_set({ mode: 'OBJECT' });
  const order = bones.map((b) => b[0]);
  for (const [name, m, o] of low) {
    const lists = Object.fromEntries(order.map((b) => [b, { i: [], w: [] }]));
    m.bones.forEach((w, v) => {
      const best = Object.entries(w).filter((e) => e[1] > 0.003).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = best.reduce((s, e) => s + e[1], 0);
      if (!(sum > 0)) throw new Error(`${kind} ${name}: a vertex has no bone`);
      // In 255ths that add up to 255, as the packed files keep them. So packing changes none, and what is fastened together stays together.
      const parts = best.map(([b, x]) => ({ b, n: Math.floor((x / sum) * 255), left: ((x / sum) * 255) % 1 }));
      for (const part of [...parts].sort((a, b) => b.left - a.left).slice(0, 255 - parts.reduce((n, p) => n + p.n, 0))) part.n++;
      for (const { b, n } of parts) if (n) { lists[b].i.push(v); lists[b].w.push(n / 255); }
    });
    for (const b of order) o.vertex_groups.new({ name: b });
    await bulk.vertex_groups({ object: o.name, groups: order.filter((b) => lists[b].i.length).map((b) => ({ name: b, indices: Int32Array.from(lists[b].i), weights: Float32Array.from(lists[b].w), mode: 'REPLACE' })) });
    const own = o.data.attributes.new({ name: 'custom_normal', type: 'FLOAT_VECTOR', domain: 'POINT' });
    own.data.foreach_set('vector', toBlender(m.nor));
    const skin = D.materials.new(`${kind}_${name}`);
    skin.use_nodes = true;
    o.data.materials.append(skin);
    o.data.update();
    o.parent = rig;
    o.modifiers.new('Armature', 'ARMATURE').object = rig;
  }
  only(rig, ...low.map((l) => l[2]));
  bpy.ops.export_scene.gltf({
    filepath: `${dir}/${kind}.glb`, export_format: 'GLB', use_selection: true, export_yup: true, export_apply: false, export_skins: true,
    export_animations: false, export_texcoords: true, export_normals: true, export_tangents: false, export_materials: 'EXPORT', export_all_influences: false,
  });
  return { kind, tris: Object.fromEntries(low.map(([name, m]) => [name, m.tris.length / 3])) };
}

async function ba(session, args, timeout = BA_TIMEOUT_MS) {
  const { stdout } = await run(BA_BIN, ['--session', session, ...args], { env: BA_ENV, timeout, maxBuffer: 32 * 1024 * 1024 });
  return stdout.trim();
}
const inBlender = async (session, dir, name, fn, argument) => {
  // The argument travels as a file: a model has more numbers than a command line can hold.
  const file = path.join(dir, `${name}.js`);
  await fs.writeFile(file, `${fn.toString()}\nreturn await ${fn.name}(${JSON.stringify(argument, (_, x) => (typeof x === 'number' ? Math.round(x * 1e6) / 1e6 : x))});\n`);
  return ba(session, ['script.run', '--root', dir, '--path', file, '--timeout_ms', String(BA_TIMEOUT_MS)]);
};


/** How each material answers light. All are one-sided, and all read the same three textures. */
const FINISH = { cloth: {}, meil: { occlusion: 0.97 }, trim: { metal: 1, normal: 0.95 }, gems: { occlusion: 0.6 }, skin: { normal: 0.9, occlusion: 0.92 }, hair: { normal: 1, occlusion: 0.96 }, eyes: { normal: 0.8, occlusion: 0.9 } };

/**
 * From the baked pictures to the three that the viewer reads. The bake is twice as fine, and its normals are those of the object. The viewer has no
 * tangents: it takes the frame of a texel from how place and texture coordinates change over the triangle. So each normal is written in that frame.
 */
async function develop(kind, dir, own, size, bakeSize, only = null) {
  const open = async (name) => new Uint16Array((await sharp(path.join(dir, `${kind}_${name}.png`)).removeAlpha().toColourspace('rgb16').raw({ depth: 'ushort' }).toBuffer()).buffer.slice(0));
  const [bn, bc, bg] = [await open('normal'), await open('colour'), await open('grain')];
  const many = bakeSize / size;
  const albedo = Buffer.alloc(size * size * 3), normal = Buffer.alloc(size * size * 3, 128), orm = Buffer.alloc(size * size * 3);
  for (let i = 0; i < size * size; i++) normal[i * 3 + 2] = 255;
  const srgb = new Uint8Array(65536);
  for (let i = 0; i < 65536; i++) { const v = i / 65535; srgb[i] = round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); }
  const missed = {}, pad = max(3, round(size / 205));
  for (const part of own) {
    const { x: X, y: Y, w, h, turned } = part.spot, { P: LP, N: LN, M, nc } = part.grid;
    // What the rays found, texel by texel: normal (3), colour (3), shade, roughness, metal.
    const found = new Float32Array(w * h * 9), hit = new Uint8Array(w * h);
    let [lost, seen] = [0, 0];
    const lines = (list, n) => { const at = []; for (let i = 0, k = 0; i < n; i++) { const u = (i + 0.5) / n; while (k < list.length - 2 && u > list[k + 1]) k++; at.push(k); } return at; };
    const [colOf, rowOf] = [lines(part.U, w), lines(part.V, h)];
    /** Where a texel lies on the light mesh: its quad, the place in it, and the direction of the light mesh there. */
    const lies = (i, j) => {
      const [ci, cj] = [colOf[i], rowOf[j]], [u0, u1, v0, v1] = [part.U[ci], part.U[ci + 1], part.V[cj], part.V[cj + 1]];
      const a = ((i + 0.5) / w - u0) / (u1 - u0), b = ((j + 0.5) / h - v0) / (v1 - v0), first = a >= b;
      const [i00, i10, i11, i01] = [cj * nc + ci, cj * nc + ci + 1, (cj + 1) * nc + ci + 1, (cj + 1) * nc + ci];
      const N = unit(first ? [0, 1, 2].map((m) => LN[i00][m] * (1 - a) + LN[i10][m] * (a - b) + LN[i11][m] * b) : [0, 1, 2].map((m) => LN[i00][m] * (1 - b) + LN[i11][m] * a + LN[i01][m] * (b - a)));
      return { u0, u1, v0, v1, first, i00, i10, i11, i01, N };
    };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const [column, row] = turned ? [X + j, size - 1 - (Y + i)] : [X + i, size - 1 - (Y + j)], q = (j * w + i) * 9;
      const { N } = lies(i, j);
      let n = 0;
      for (let b = 0; b < many; b++) for (let a = 0; a < many; a++) {
        const k = ((row * many + b) * bakeSize + column * many + a) * 3;
        const [nx, ny, nz] = [bn[k] / 32767.5 - 1, bn[k + 1] / 32767.5 - 1, bn[k + 2] / 32767.5 - 1], l = nx * nx + ny * ny + nz * nz;
        // A ray that began inside the sculpt meets the far side of it from behind, and that is no answer.
        if (l < 0.72 || l > 1.35 || nx * N[0] + nz * N[1] - ny * N[2] < -0.1) continue;
        n++;
        // Back from the axes of Blender to those of the viewer.
        found[q] += nx; found[q + 1] += nz; found[q + 2] -= ny;
        for (let m = 0; m < 3; m++) { found[q + 3 + m] += bc[k + m] / 65535; found[q + 6 + m] += bg[k + m] / 65535; }
      }
      if (n) { hit[j * w + i] = 1; for (let m = 3; m < 9; m++) found[q + m] /= n; }
      if (M[rowOf[j] * (nc - 1) + colOf[i]]) { seen++; if (!n) lost++; }
    }
    if (lost / max(1, seen) > 0.004) missed[part.name] = `${((100 * lost) / seen).toFixed(1)}%`;
    // Where no ray met the sculpt, the nearest place that one did meet speaks for it. The chart closes round the body where the part does.
    let ring = [];
    const met = hit.slice();
    for (let i = 0; i < w * h; i++) if (hit[i]) ring.push(i);
    if (!ring.length && only && !only.test(part.name)) continue;
    if (!ring.length) throw new Error(`${kind} ${part.name}: no ray met the sculpt`);
    while (ring.length) {
      const next = [];
      for (const i of ring) {
        const [a, b] = [i % w, floor(i / w)];
        for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          let c = a + da; const d = b + db;
          if (part.closed) c = (c + w) % w;
          if (c < 0 || c >= w || d < 0 || d >= h || hit[d * w + c]) continue;
          hit[d * w + c] = 1; next.push(d * w + c);
          for (let m = 0; m < 9; m++) found[(d * w + c) * 9 + m] = found[i * 9 + m];
        }
      }
      ring = next;
    }
    const cells = new Uint8Array(w * h * 8);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const q = (j * w + i) * 9, { u0, u1, v0, v1, first, i00, i10, i11, i01, N } = lies(i, j);
      let n = unit([found[q], found[q + 1], found[q + 2]]);
      const alongS = first ? sub(LP[i10], LP[i00]) : sub(LP[i11], LP[i01]), alongT = first ? sub(LP[i11], LP[i10]) : sub(LP[i01], LP[i00]);
      for (let m = 0; m < 3; m++) { alongS[m] /= (u1 - u0) * w; alongT[m] /= (v1 - v0) * h; }
      const [Pu, Pv] = turned ? [alongT, alongS] : [alongS, alongT];
      // A copied direction would leave an edge there, so the light mesh gives its own.
      if (!met[j * w + i]) n = N;
      const side = dot(cross(Pu, Pv), N) < 0 ? -1 : 1;
      const T = cross(Pv, N).map((v) => v * side), B = cross(N, Pu).map((v) => v * side);
      const [tt, bb, tb] = [dot(T, T), dot(B, B), dot(T, B)], k = 1 / sqrt(max(tt, bb, 1e-30));
      const [nt, nb, up] = [dot(n, T), dot(n, B), max(0.08, dot(n, N))], det = tt * bb - tb * tb;
      let [u, v] = det > 1e-3 * tt * bb ? [(nt * bb - nb * tb) / det / k, (nb * tt - nt * tb) / det / k] : [0, 0];
      const flat = hypot(u, v); if (flat > 2.4 * up) { u *= (2.4 * up) / flat; v *= (2.4 * up) / flat; }
      const l = hypot(u, v, up), c = (j * w + i) * 8;
      // A floor for the shade, for the bones open the places under an arm to the light. A little of it goes into the colour, as dust in the folds.
      const shade = found[q + 6], dust = 0.86 + 0.14 * min(1, shade * 1.25);
      for (let m = 0; m < 3; m++) { cells[c + m] = round(srgb[round(clip(found[q + 3 + m]) * 65535)] * dust); cells[c + 3 + m] = round(([u, v, up][m] / l) * 127.5 + 127.5); }
      cells[c + 6] = round(clip(found[q + 7]) * 255); cells[c + 7] = round(clip(found[q + 8]) * 255);
      hit[j * w + i] = round(84 + clip(shade) * 171);
    }
    for (let j = -pad; j < h + pad; j++) for (let i = -pad; i < w + pad; i++) {
      const [column, row] = turned ? [X + j, size - 1 - (Y + i)] : [X + i, size - 1 - (Y + j)];
      if (column < 0 || column >= size || row < 0 || row >= size) continue;
      const from = max(0, min(h - 1, j)) * w + (part.closed ? ((i % w) + w) % w : max(0, min(w - 1, i))), at = (row * size + column) * 3;
      for (let m = 0; m < 3; m++) { albedo[at + m] = cells[from * 8 + m]; normal[at + m] = cells[from * 8 + 3 + m]; }
      orm[at] = hit[from]; orm[at + 1] = cells[from * 8 + 6]; orm[at + 2] = cells[from * 8 + 7];
    }
  }
  return { albedo, normal, orm, missed };
}

async function writeMaster(kind, made, size, dir, keep) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const document = await io.read(path.join(dir, `${kind}.glb`));
  const { orm, albedo } = made;
  const raw = { raw: { width: size, height: size, channels: 3 } };
  const webp = { quality: 96, smartSubsample: true, effort: 5 };
  const [colour, normal, packed] = await Promise.all([
    sharp(albedo, raw).webp(webp).toBuffer(),
    sharp(made.normal, raw).webp({ nearLossless: true, quality: 60, effort: 4 }).toBuffer(),
    sharp(orm, raw).resize(size / 2, size / 2).webp(webp).toBuffer(),
  ]);
  const texture = (name, image) => document.createTexture(name).setMimeType('image/webp').setURI(`${name}.webp`).setImage(image);
  const maps = [texture(`${kind}_albedo`, colour), texture(`${kind}_normal`, normal), texture(`${kind}_orm`, packed)];
  document.createExtension(ALL_EXTENSIONS.find((e) => e.EXTENSION_NAME === 'EXT_texture_webp')).setRequired(true);
  for (const material of document.getRoot().listMaterials()) {
    const part = material.getName().slice(kind.length + 1);
    const finish = FINISH[part];
    if (!finish) throw new Error(`${kind}: no finish for ${material.getName()}`);
    material.setDoubleSided(false).setMetallicFactor(finish.metal ?? 0).setRoughnessFactor(1).setBaseColorFactor([1, 1, 1, 1])
      .setBaseColorTexture(maps[0]).setNormalTexture(maps[1]).setMetallicRoughnessTexture(maps[2]).setOcclusionTexture(maps[2])
      // No two materials may be the same, or the compiler joins them.
      .setNormalScale(finish.normal ?? 1).setOcclusionStrength(finish.occlusion ?? 1);
    for (const info of [material.getBaseColorTextureInfo(), material.getNormalTextureInfo(), material.getMetallicRoughnessTextureInfo(), material.getOcclusionTextureInfo()]) info?.setWrapS(TextureInfo.WrapMode.CLAMP_TO_EDGE).setWrapT(TextureInfo.WrapMode.CLAMP_TO_EDGE);
  }
  const asset = document.getRoot().getAsset();
  asset.copyright = COPYRIGHT;
  asset.generator = GENERATOR;
  const glb = await io.writeBinary(document);
  await fs.writeFile(path.join(dir, `${kind}_master.glb`), glb);
  if (keep) await fs.writeFile(path.join(OUT_DIR, `hero_${kind}_sculpt.glb`), glb);
  return glb.length;
}


/** The dense sculpt as a file of its own, to look at. */
async function writeSculpt(kind, pieces, file) {
  const document = new Document(), buffer = document.createBuffer(), scene = document.createScene(kind);
  const material = document.createMaterial('clay').setRoughnessFactor(0.8).setMetallicFactor(0);
  for (const piece of pieces) {
    const n = piece.pos.length / 3, colour = new Float32Array(n * 3), index = new Uint32Array((piece.quads.length / 4) * 6);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) colour[i * 3 + k] = piece.tint[i * 5 + k];
    for (let i = 0; i < piece.quads.length / 4; i++) { const [a, b, c, d] = piece.quads.subarray(i * 4, i * 4 + 4); index.set([a, b, c, a, c, d], i * 6); }
    const of = (type, array) => document.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const mesh = document.createMesh(piece.part).addPrimitive(document.createPrimitive().setMaterial(material).setIndices(of('SCALAR', index)).setAttribute('POSITION', of('VEC3', piece.pos)).setAttribute('COLOR_0', of('VEC3', colour)));
    scene.addChild(document.createNode(piece.part).setMesh(mesh));
  }
  Object.assign(document.getRoot().getAsset(), { copyright: COPYRIGHT, generator: GENERATOR });
  await fs.writeFile(file, await new NodeIO().writeBinary(document));
}

async function main() {
  const { values: opts } = parseArgs({ options: { only: { type: 'string' }, draft: { type: 'boolean' }, keep: { type: 'string' }, sculpt: { type: 'string' }, parts: { type: 'string' }, threads: { type: 'string' }, mesh: { type: 'boolean' } } });
  const wanted = opts.only ? opts.only.split(',').map((s) => s.trim()) : ALL;
  const unknown = wanted.filter((k) => !ALL.includes(k));
  if (unknown.length) throw new Error(`Unknown figure: ${unknown.join(', ')}`);
  if (opts.draft) GRAIN = 1.7;
  const size = opts.draft ? 1024 : 2048, fine = opts.draft ? 1 : 2, threads = Number(opts.threads) || max(1, os.availableParallelism() - 1);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mikdash-forge-'));
  const sessions = new Set();
  const clean = async () => {
    // Never leave a Blender process or a scratch file behind.
    await Promise.all([...sessions].map((x) => ba(x, ['session.shutdown'], 30_000).catch(() => {})));
    await fs.rm(dir, { recursive: true, force: true });
  };
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { void clean().finally(() => process.exit(130)); });
  try {
    for (const kind of wanted) {
      const started = Date.now(), clock = () => `${((Date.now() - started) / 1000).toFixed(0)} s`;
      const model = figure(kind), { meshes, bed, own, scale } = layCage(model, size);
      const bones = BONES.map(([n, p, head, tail]) => [n, p, head.map((v) => v * scale), tail.map((v) => v * scale)]);
      if (opts.mesh) {
        // Only the light mesh on its bones, in grey: enough to measure how the garments move.
        const session = `forge-v2-${kind.replace('_', '-')}-${process.pid}`, plain = (...c) => Buffer.from(Array.from({ length: 64 * 64 * 3 }, (_, i) => c[i % 3] - (i % 7)));
        sessions.add(session);
        await inBlender(session, dir, 'rig', rigInBlender, { kind, dir, meshes, bones });
        await writeMaster(kind, { albedo: plain(150, 150, 150), normal: plain(128, 128, 255), orm: plain(255, 220, 0) }, 64, dir, false);
        await fs.mkdir(opts.keep, { recursive: true });
        await fs.copyFile(path.join(dir, `${kind}_master.glb`), path.join(opts.keep, `hero_${kind}_sculpt.glb`));
        console.log(`${kind}: light mesh, ${clock()}`);
        continue;
      }
      const jobs = piecesOf(own, opts.parts ? new RegExp(opts.parts) : null);
      const pieces = await sculpt(kind, jobs, threads);
      if (opts.sculpt) { await fs.mkdir(opts.sculpt, { recursive: true }); await writeSculpt(kind, pieces, path.join(opts.sculpt, `${kind}_sculpt.glb`)); console.log(`${kind}: ${pieces.reduce((n, p) => n + p.quads.length / 4, 0)} quads, ${clock()}`); continue; }
      const { points, faces } = await pressSculpt(dir, model, pieces, bed);
      console.log(`${kind}: sculpt of ${(faces / 1e6).toFixed(2)} million quads, ${clock()}`);
      const session = `forge-v2-${kind.replace('_', '-')}-${process.pid}`;
      sessions.add(session);
      const baked = JSON.parse(await inBlender(session, dir, 'bake', bakeInBlender, { dir, kind, size: size * fine, samples: 1, shade: opts.draft ? 12 : 16 })).result;
      if (baked.points !== points) throw new Error(`${kind}: Blender has ${baked.points} points and not ${points}`);
      console.log(`${kind}: baked, mean shade ${baked.mean.toFixed(2)}, ${JSON.stringify(baked.times)}, ${clock()}`);
      const made = await develop(kind, dir, own, size, size * fine, opts.parts ? new RegExp(opts.parts) : null);
      if (Object.keys(made.missed).length) console.log(`${kind}: rays that met nothing: ${JSON.stringify(made.missed)}`);
      const { tris } = JSON.parse(await inBlender(session, dir, 'rig', rigInBlender, { kind, dir, meshes, bones })).result;
      await ba(session, ['session.shutdown'], 30_000).then(() => sessions.delete(session));
      const bytes = await writeMaster(kind, made, size, dir, !opts.draft && !opts.parts);
      if (opts.keep) { await fs.mkdir(opts.keep, { recursive: true }); await fs.copyFile(path.join(dir, `${kind}_master.glb`), path.join(opts.keep, `${kind}.glb`)); await sharp(made.albedo, { raw: { width: size, height: size, channels: 3 } }).png().toFile(path.join(opts.keep, `${kind}_albedo.png`)); await sharp(made.normal, { raw: { width: size, height: size, channels: 3 } }).png().toFile(path.join(opts.keep, `${kind}_normal.png`)); }
      const texel = (name) => { const p = own.find((q) => q.name === name); return p ? `${name} ${((1000 * p.size[0]) / p.zoom / p.spot.w).toFixed(2)}` : ''; };
      console.log(`hero_${kind}_sculpt: ${Object.values(tris).reduce((a, b) => a + b, 0)} triangles ${JSON.stringify(tris)}, ${(bytes / 1048576).toFixed(2)} MB, millimetres in a texel: ${['head', 'hat', 'robe', 'meil', 'choshen', 'belt'].map(texel).filter(Boolean).join(', ')}, ${clock()}`);
    }
  } finally {
    await clean();
  }
}

if (isMainThread && process.argv[1] && path.resolve(process.argv[1]) === SELF) main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
