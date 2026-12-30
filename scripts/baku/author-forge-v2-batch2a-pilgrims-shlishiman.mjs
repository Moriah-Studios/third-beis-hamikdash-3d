#!/usr/bin/env node
/**
 * Mikdash Organic Forge v2, batch 2A: three people who come up to the House, sculpted dense, rebuilt as a light cage of quads, and baked from the one to the other.
 *
 *   assets-src/models/hero_pilgrim_man_sculpt.glb     Oleh Regel of the Second House: wound turban, long linen tunic with a sash, tallis with four tzitzis, barefoot
 *   assets-src/models/hero_pilgrim_woman_sculpt.glb   Woman of the Second House: all of her hair covered, a loose gown to the ground without a belt, dark cloth stockings
 *   assets-src/models/hero_shlishi_man_sculpt.glb     Man of our time in his Yom Tov suit: kippah, white shirt, tzitzis at both hips, barefoot
 *
 * All go up to Har HaBayis without shoes (Berachos 9:5). In the streets the viewer puts shoes on them. Four corners have four tzitzis (Bamidbar 15:38,
 * Devarim 22:12). No edge has any other fringe.
 *
 * All of it is modelled by the code in this file. No scan, no bought model and no picture goes into it.
 *
 *   Stage A, the sculpt. Bodies are distance fields (skull, lids, nostrils, ears, knuckles, toes) that a mesher turns into dense skin. Hair and beard are
 *     hundreds of locks, each a strand-grooved body of its own. Cloth and cords are dense surfaces with their folds, seams and stitches.
 *     Every point of the sculpt has its colour, its roughness and its metal.
 *   Stage B, the cage. Each part gets a grid of quads with rows at the joints that bend: neck, shoulder, elbow, wrist, waist, knee, ankle and hem. The
 *     grid is laid on the sculpt. Garments that lie on each other share their columns and their bones, so that none comes through another.
 *     The viewer hangs the cloth below the hips anew on every step, by eight sides. So the skirts are wide, and each of their quads is cut along the line that a
 *     stair draws out least. The lining under a robe ends in one single corner, so nothing can pull it open. The tallis is sewn to the tunic on the shoulders,
 *     out of sight, and what has an open end from below has cloth turned in behind it.
 *   Stage C, the bake. Blender 5.3 casts rays from round the cage onto the sculpt (Cycles, on the CPU): normals, occlusion, roughness and colour. For the
 *     first three the parts stand apart from each other, so a sleeve leaves no mark on the robe behind it; the occlusion is that of the dressed figure.
 *     The normals are baked in the space of the object. Here they are turned into the frame that the viewer derives from place and texture
 *     coordinates, for it gets no tangents. The face and the headwear have the most texels, for they fill the screen when one stands near.
 *   Stage D, the rig. The twenty bones of src/builders/humanRigGait.ts, up to four weights for a vertex, and a skinned master under GPL-3.0-or-later.
 *
 * Usage:
 *   node scripts/baku/author-forge-v2-batch2a-pilgrims-shlishiman.mjs [--only=pilgrim_man,pilgrim_woman,shlishi_man] [--draft] [--keep=<dir>] [--sculpt=<dir>] [--parts=<regex>] [--threads=<n>] [--mesh]
 *
 * `--draft` bakes small and leaves the masters of the repository alone. `--keep` copies the masters to a folder. `--sculpt` writes the dense
 * sculpt itself as a GLB and stops there. `--parts` bakes only some parts and leaves the rest of the picture empty: a quick look, not a master.
 * `--mesh` writes the cage without a bake. A full bake of one person takes five to ten minutes. Then compile the two tiers and look at them:
 *   node scripts/compile-hero-assets.mjs --only=hero_pilgrim_man_sculpt,hero_pilgrim_woman_sculpt,hero_shlishi_man_sculpt
 *   blender --background --python scripts/baku/render-clay-turntable.py -- assets-src/models/hero_pilgrim_man_sculpt.glb full.png bust.png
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
const GENERATOR = 'scripts/baku/author-forge-v2-batch2a-pilgrims-shlishiman.mjs (Blender 5.3)';
const ALL = ['pilgrim_man', 'pilgrim_woman', 'shlishi_man'];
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
let JOINT = {
  root: [0, 0, 0], pelvis: [0, 0.935, 0], spine: [0, 1.04, -0.006], chest: [0, 1.2, -0.012], neck: [0, 1.478, -0.02], head: [0, 1.552, -0.012],
  shoulder: [0.045, 1.405, -0.012], upperArm: [0.178, 1.375, -0.006], forearm: [0.2295, 1.086, -0.018], hand: [0.2475, 0.826, 0.031],
  thigh: [0.092, 0.9, 0], shin: [0.095, 0.492, 0.012], foot: [0.097, 0.088, -0.02],
};
/** [name, parent, head, tail]. The names are the contract with src/builders/humanRigGait.ts. */
const bonesOf = () => {
  const J = JOINT;
  const side = (p, s) => [p[0] * s, p[1], p[2]];
  const list = [['root', null, J.root, [0, 0.12, 0]], ['pelvis', 'root', J.pelvis, J.spine], ['spine', 'pelvis', J.spine, J.chest], ['chest', 'spine', J.chest, J.neck], ['neck', 'chest', J.neck, J.head], ['head', 'neck', J.head, [0, 1.745, -0.012]]];
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    list.push([`shoulder${n}`, 'chest', side(J.shoulder, s), side(J.upperArm, s)], [`upperArm${n}`, `shoulder${n}`, side(J.upperArm, s), side(J.forearm, s)],
      [`forearm${n}`, `upperArm${n}`, side(J.forearm, s), side(J.hand, s)], [`hand${n}`, `forearm${n}`, side(J.hand, s), side(add(J.hand, [0.0055, -0.096, 0.019]), s)],
      [`thigh${n}`, 'pelvis', side(J.thigh, s), side(J.shin, s)], [`shin${n}`, `thigh${n}`, side(J.shin, s), side(J.foot, s)], [`foot${n}`, `shin${n}`, side(J.foot, s), side([0.1, 0.02, 0.12], s)]);
  }
  return list;
};
const ARM = { forearm: JOINT.forearm, hand: JOINT.hand };
/** A place on the left arm that leans out from the shoulder by `lean`, in radians. The hands hang beside a wide garment then, and not in it. */
const leant = (p, lean) => { const [x, y] = [p[0] - JOINT.upperArm[0], p[1] - JOINT.upperArm[1]]; return [JOINT.upperArm[0] + x * cos(lean) - y * sin(lean), JOINT.upperArm[1] + x * sin(lean) + y * cos(lean), p[2]]; };
/** Sets the joints for a figure, before its parts are made. */
const armsOut = (lean) => { JOINT = { ...JOINT, lean, forearm: leant(ARM.forearm, lean), hand: leant(ARM.hand, lean) }; };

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
  const L = F.beard?.length, W = F.beard?.width;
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
      if (y < -0.09 && !F.covered) {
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
          d += side * (0.0005 * bump(ey - low + 0.0034, 0.0011) + ((0.0006 + 0.0007 * F.age) * bump(ey - low + 0.0088 + 0.12 * abs(ex), 0.0026) - (0.0004 + 0.0006 * F.age) * bump(ey - low + 0.0056, 0.0028)) * (1 - 0.85 * F.soft));
          // The hollow that runs from the inner corner down over the cheek.
          d += 0.0011 * (1 - 0.8 * F.soft) * bump(segment(x, y, EX - 0.0125, EY - 0.006, EX + 0.004, EY - 0.0185), 0.0048);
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
          d += 0.0011 * (1 - 0.7 * F.soft) * bump(hypot(x - 0.0268, y + 0.0665), 0.0036);
          d += (1 - 0.6 * F.soft) * (0.0011 * bump(x, 0.0036) - 0.0005 * bump(x - 0.0058, 0.0026)) * ramp(-y, 0.0475, 0.051) * ramp(y, -0.0588, -0.0555);
          d += 0.0016 * bump(y + 0.0832, 0.0065) * ramp(0.024 - x, 0, 0.012);
        }
        // From the wing of the nose past the corner of the mouth, and the lines of the years.
        const fold = segment(x, y, 0.0188, -0.0375, 0.0322, -0.0665);
        const outer = x - 0.0188 - (-0.0375 - y) * 0.462;
        d += (1 - 0.6 * F.soft) * ((0.0006 + 0.0012 * F.age) * bump(fold, 0.0046) - (0.0008 + 0.0009 * F.age) * bump(fold - 0.005, 0.006) * (outer > 0 ? 1 : 0));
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
    if (!F.beard) return 1;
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
    if (F.covered) return 1;
    const x = abs(px);
    let h = bar(x, y, z, 0.057, -0.004, -0.04, 0.0505, -0.05, -0.042, 0.014, 0.012);
    h = smin(h, bar(x, y, z, 0.0505, -0.05, -0.042, 0, -0.056 - F.nape, -0.079, 0.0125, 0.013), 0.02);
    h = smin(h, bar(x, y, z, 0.056, 0.0, -0.05, 0, -0.01, -0.092, 0.02, 0.022), 0.02);
    h = smin(h, bar(x, y, z, 0.0515, -0.028, -0.048, 0, -0.038, -0.0855, 0.016, 0.0185), 0.02);
    h = smin(h, bar(x, y, z, 0.07, 0.045, 0.022, 0.0685, 0.012, 0.012, 0.0045, 0.006), 0.012);
    if (!F.crown) return h;
    // The hair of the crown: a cap that lies on the skull and ends at the hairline, which runs round the forehead and comes down before the ears.
    const cap = smin(egg(x, y, z, 0, 0.0355, -0.0145, 0.0783, 0.0935, 0.0995), egg(hypot(px, 0.006) - 0.0012, y, z, 0.024, 0.0525, 0.05, 0.0385, 0.0335, 0.031), 0.034);
    const line = mix(0.0705 - 0.006 * bump(x, 0.024) + 0.004 * bump(x - 0.045, 0.02), -0.02, ramp(-z, -0.058, -0.004));
    return smin(h, smax(cap, (line - y) * 0.75, 0.006), 0.008);
  };
  return { flesh, beard, mane };
}

/** Rows of the light head from T0 down follow its outline and not the height: from T0 to TE down to the edge of the beard or of the hair, and from there under it and along the neck. */
const T0 = 0.42, TE = 0.2;

function head(spec) {
  const F = { brow: 1, nose: 1, lips: 1, cheek: 1, full: 1, neck: 1, lid: 1, lash: 1, age: 0, soft: 0, low: -0.215, top: 0.1, nape: 0.012, rests: [-0.172, -0.152], throat: [-0.16, -0.1], beard: null, covered: false, crown: false, ...spec };
  const B = F.beard, { flesh, beard, mane } = anatomy(F);
  const skin = hex(F.skin), iris = hex(F.iris), lipTone = hex(F.lipTone);
  const tones = F.hair.map(hex), whiteners = (B?.tone ?? F.hair).map(hex);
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
    w.head = h; w.neck = (1 - h) * ramp(y, ...F.throat); w.chest = (1 - h) * (1 - ramp(y, ...F.throat));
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
    const shade = front * (1 - 0.55 * F.soft) * (0.16 * bump(hypot(ex * 0.8, ey + 0.003), 0.021) + (0.1 + 0.08 * F.age) * bump(hypot(ex * 0.6, ey + 0.0095), 0.0062));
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
      lay([0.02, 0.013, 0.01], 0.92 * bump(up - 0.0002 * F.lash, 0.0012 * F.lash) * ramp(0.0155 - abs(ex), 0, 0.003), 0.55);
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
  if (B) for (const [part, low, high, rows] of [[0, -0.108 - L0(B), -0.088, 9], [1, -0.088, -0.02, 11]]) sculpt.push((clay) => grow(clay, 11 + part + F.seed, {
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
  if (B) sculpt.push((clay) => {
    const die = dice(97 + F.seed);
    for (let i = 0; i < 330; i++) {
      const o = [(die() - 0.5) * 0.112, -0.2, mix(0.004, 0.098, die())], p = add(o, [0, 1, 0], reachUp(mass, o)), wave = (die() - 0.5) * 2;
      if (p[1] > -0.066 || !inBeard(p)) { die(); continue; }
      const line = trail(mass, p, { long: 0.018 * (0.8 + 0.5 * die()), free: 0.4, lift: (t) => -0.001 + 0.0036 * ramp(t, 0, 0.7), way: (q, t, g) => spin([Math.sign(p[0]) * -0.25 * ramp(abs(p[0]), 0.02, 0.05), -0.5, 1], g, B.curl * 0.9 * wave) });
      layLock(clay, { path: lift(line.path), up: line.up }, { wide: 0.0032 * (0.8 + 0.4 * die()), flat: 0.46, tone: pick(die, tones), seed: 1700 + i, count: 7, round: 18 });
    }
  });
  // The moustache: from under the nose outward and down past the corners of the mouth. Then the small beard under the lip.
  if (B) sculpt.push((clay) => {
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
  if (!F.covered) sculpt.push((clay) => grow(clay, 31 + F.seed, {
    rows: 9, from: PI - 1.9, to: PI + 1.9, low: -0.06 - F.nape, high: 0.012, keep: { count: [44, 46], where: (p) => mane(...p) < flesh(...p) + 0.001 && p[2] < 0.0 },
    make: (c, p, die, id) => {
      const wave = (die() - 0.5) * 2, way = die() < 0.5 ? 1 : -1, long = (0.021 + 0.010 * die()) * F.locks * mix(0.45, 1, ramp(p[1], -0.06 - F.nape, -0.028)), turnBy = F.curl * (0.7 + 1.0 * die());
      const line = trail(mass, p, { long, free: 0.35, n: 12, lift: (t) => -0.001 + 0.0046 * ramp(t, 0, 0.55) - 0.0018 * ramp(t, 0.7, 1), way: (q, t, g) => spin([0, -1, -0.12], g, 0.3 * wave + way * turnBy * (1.9 * ramp(t, 0.35, 1.05) - 0.5 * ramp(t, 0, 0.4))) });
      layLock(c, { path: lift(line.path), up: line.up }, { wide: 0.0043 * (0.75 + 0.5 * die()), tone: pick(die, tones), seed: id, count: 8, taper: 0.5, along: 26, round: 22, flat: 0.5 });
    },
  }));
  sculpt.push((clay) => {
    const die = dice(53 + F.seed);
    if (!F.covered) for (const s of [1, -1]) for (let i = 0; i < 74; i++) {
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
      const line = trail(flesh, p, { long: 0.0072 * (1 - 0.3 * F.soft) * (0.7 + 0.5 * die()), n: 4, lift: (t) => -0.0002 + 0.0013 * (1 - 0.6 * F.soft) * ramp(t, 0, 0.7), way: (q, t, g) => [s * mix(mix(0.35, 0.8, F.soft), 1, ramp(u, 0, 0.35)), mix(mix(1, 0.45, F.soft), -0.32, ramp(u, 0, 0.55)) + (die() - 0.5) * 0.3 - (r / 4 - 0.5) * 0.5 * ramp(u, 0, 0.4), 0] });
      layLock(clay, { path: lift(line.path), up: line.up }, { wide: 0.00052, flat: 0.8, tone: pick(die, tones), seed: 1300 + r * 31 + i, count: 1, round: 6, along: 5, groove: 0.1 });
    }
  });
  // The hair of the crown is combed back from the forehead, and lies down at the sides and behind.
  if (F.crown) for (const half of [1, -1]) sculpt.push((clay) => {
    const die = dice(151 + F.seed + half), C = [0, 0.03, -0.014], n = 900;
    for (let i = 0; i < n; i++) {
      const up = 1 - 1.12 * ((i + die()) / n), turn = i * 2.39996 * 0.5 + 0.35 * die(), flat = sqrt(max(0, 1 - up * up)), d = [half * abs(sin(turn)) * flat, up, cos(turn) * flat];
      const p = add(C, d, reach(mass, C, d, 0.19)), wave = (die() - 0.5) * 2, dark = die();
      if (!(mane(...p) < flesh(...p) + 0.0006) || p[1] < -0.012) { die(); die(); continue; }
      const top = max(ramp(p[1], 0.066, 0.1), ramp(p[2], 0.02, 0.05) * ramp(p[1], 0.03, 0.055)), behind = ramp(-p[2], 0.0, 0.07), side = Math.sign(p[0]) || 1;
      const line = trail(mass, p, {
        long: (0.019 + 0.011 * die()) * F.locks, free: 0.12, n: 9, lift: (t) => -0.0011 + 0.0034 * ramp(t, 0, 0.55) - 0.0016 * ramp(t, 0.72, 1),
        way: (q, t, g) => spin([mix(0.05 * side, 0.32 + 0.25 * side * abs(p[0]) / 0.07, top), mix(-0.95, 0.25 * ramp(p[2], 0, 0.04) - 0.02, top), mix(-0.55 + 0.35 * behind, -1, top)], g, F.curl * (0.34 * wave + 0.5 * wave * sin(t * 4 + dark * 6))),
      });
      layLock(clay, { path: lift(line.path), up: line.up }, { wide: 0.0034 * (0.75 + 0.5 * die()), flat: 0.42, tone: pick(die, tones), seed: 2100 + i + half * 700, count: 7, taper: 0.55, along: 20, round: 18 });
    }
    // Along the hairline short locks rise out of the skin.
    for (let i = 0; i < 110; i++) {
      const turn = 1.15 * ((i + die()) / 110), wave = (die() - 0.5) * 2;
      let p = null;
      for (let k = 0; k <= 60; k++) { const up = mix(0.9, 0.2, k / 60), flat = sqrt(1 - up * up), d = [half * sin(turn) * flat, up, cos(turn) * flat], q = add(C, d, reach(mass, C, d, 0.19)); if (!(mane(...q) < flesh(...q) + 0.0004)) break; p = q; }
      if (!p) continue;
      const line = trail(mass, p, { long: (0.012 + 0.007 * die()) * F.locks, free: 0.1, n: 8, lift: (t) => -0.0012 + 0.0034 * ramp(t, 0, 0.6) - 0.0014 * ramp(t, 0.75, 1), way: (q, t, g) => spin([0.35 * half * sin(turn) + 0.12 * wave, 0.35, -1], g, F.curl * 0.4 * wave) });
      layLock(clay, { path: lift(line.path), up: line.up }, { wide: 0.0028 * (0.7 + 0.6 * die()), flat: 0.42, tone: pick(die, tones), seed: 3900 + i + half * 200, count: 6, taper: 0.4, along: 16, round: 16 });
    }
  });
  return { name: 'head', at, bones, material, sculpt, flesh, mass, hull, zoom: 2.75, cage: 0.0075, even: true, skin, tones, whiteners, F };
}
/** How far above a place a shape begins. */
const reachUp = (field, o) => { let r = 0; for (let i = 0; i < 60; i++) { const e = field(o[0], o[1] + r, o[2]); if (e < 2e-5) break; r += max(e * 0.85, 2e-5); if (r > 0.2) break; } return r; };
/** How far the beard goes below the chin. */
const L0 = (B) => B.length + 0.014;

/** The left ear. Its own frame: X to the front, Y up, Z out of the head. Its mirror image is the right ear. */
function ear(face, { free = false } = {}) {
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
  const out = 0.0733, flare = (b) => 0.42 * (1 - (free ? 0.1 : 0.62) * ramp(b, 0, 0.018));
  const world = (X, Y, Z) => [out + Z + flare(Y * 0.985 - X * 0.17) * (0.0125 - X), EYE[1] - 0.012 + Y * 0.985 - X * 0.17, EYE[2] - 0.0145 + X * 0.955 + Y * -0.17 - Z * 0.2];
  const local = (x, y, z) => {
    // The way back, by the inverse of the three lines above.
    const b = y - EYE[1] + 0.012, f = flare(b), a = x - out - f * 0.0125, c = z - EYE[2] + 0.0145;
    const X = (c + 0.17 / 0.985 * b + 0.2 * a) / (0.955 - 0.17 * 0.17 / 0.985 - 0.2 * f);
    return [X, (b + 0.17 * X) / 0.985, a + f * X];
  };
  const outline = (a, rho) => {
    const lobe = 1 - 0.34 * ramp(-sin(a), 0.35, 1);
    return [((free ? Math.sign(cos(a)) * abs(cos(a)) ** 0.78 : cos(a)) * 0.0172 * lobe - 0.0012 + 0.0024 * ramp(-sin(a), 0.3, 1)) * rho, (sin(a) * 0.0332 + 0.0008) * rho];
  };
  return {
    name: 'ear', material: 'skin', zoom: free ? 2.1 : 1.5, twin: true, even: true, cage: 0.005, cols: free ? 16 : 12, rows: free ? [0, 0.22, 0.38, 0.5, 0.6, 0.72, 1] : [0, 0.3, 0.5, 0.6, 0.72, 1], bones: (o, w) => { w.head = 1; },
    at: (s, t, fine, o) => {
      const rho = t < 0.6 ? t / 0.6 : 1 - (t - 0.6) / 0.4, [X, Y] = outline(s * TAU, rho);
      const [xi, yi] = outline(s * TAU, min(rho, free ? 0.9 : 1)), Z = t < 0.62 ? min(0.012, max(-0.001, reach(field, [xi, yi, -0.004], [0, 0, 1], 0.02) - 0.004 - (free ? 0.0022 * ramp(rho, 0.9, 1) : 0))) : mix(0.001, -0.0065, ramp(t, 0.6, 0.72));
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
    const girth = (t) => wide * (0.5 + 2 * t * (1 - t)) * (1 - t * t * t) ** 0.55 * Math.sqrt(min(1, t / 0.1)) + 0.0002;
    return {
      name: `tuft${i}`, material: 'hair', zoom: 1.3, cage: 0.004, cols, rows: [0, 0.1, 0.4, 0.75, 0.9, 1], bones: (o, w) => { w.head = 1; },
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
function hand(face, { grip = 1, size = 1, cover = null, wrist = WRIST, edge = cover?.at ?? -0.001, within = -0.03 } = {}) {
  const W = JOINT.hand;
  const A = unit([0.03, -0.965, 0.2]);
  const N = unit(sub([-1, 0, -0.12], [A[0] * dot([-1, 0, -0.12], A), A[1] * dot([-1, 0, -0.12], A), A[2] * dot([-1, 0, -0.12], A)]));
  const T = unit(cross(A, N))[2] > 0 ? unit(cross(A, N)) : unit(cross(N, A));
  const world = (p, o) => { for (let i = 0; i < 3; i++) o[i] = W[i] + (A[i] * p[0] + T[i] * p[1] + N[i] * p[2]) * size; return o; };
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
    if (cover && x < cover.at) return d - 0.0009;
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
  const bones = (o, w) => { const h = ramp((o[0] - W[0]) * A[0] + (o[1] - W[1]) * A[1] + (o[2] - W[2]) * A[2], ...wrist); w.handL = h; w.forearmL = 1 - h; };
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
    if (cover && x < cover.at) cloth(c, cover.tone, [x, y, z], -0.0004 + 0.0006 * sin(x * 2600));
    if (nail > 0) { for (let i = 0; i < 3; i++) c[i] = mix(c[i], mix([0.6, 0.35, 0.28][i], [0.72, 0.62, 0.52][i], moon) * (face.skin[0] / 0.53), nail * 0.85); c[3] = mix(c[3], 0.36, nail); }
    const o = world([x, y, z], [0, 0, 0]);
    p[0] = o[0]; p[1] = o[1]; p[2] = o[2];
  }, 2)];
  const p = [0, 0, 0];
  const patches = [{
    name: 'palm', island: 'hand', material: cover ? (o) => (o[5] < cover.at ? 'cloth' : 'skin') : 'skin', zoom: 1.35, twin: true, cage: 0.0036, cols: 12, rows: [0, (0.86 * (0.062 + within)) / 0.138, (0.86 * (0.062 + edge)) / 0.138, 0.5, 0.62, 0.74, 0.84, 0.92, 1], bones, sculpt,
    at: (s, t, fine, o) => {
      const b = ramp(t, 0.72, 1) * 0.999;
      const start = [mix(-0.062, 0.076, min(1, t / 0.86)), 0.001, 0];
      const d = about([1, 0, 0], [0, 1, 0], [0, 0, 1], s * TAU, b);
      let r = min(leave(roots, start, d, 0.06), leave(palmField, start, d, 0.06) + 0.004);
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      r -= 0.0035 * tuck(p);
      // Under the sleeve the arm is slimmer, so it stays there when the hand turns up. Nobody sees that part.
      r *= 1 - 0.26 * ramp(-p[0], 0, 0.024);
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      world(p, o);
      o[5] = p[0];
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
        const d = about(ax, x, y, s * TAU, ramp(t, 0.86, 1) * 0.999);
        // The root sinks into the palm, so the two surfaces cross in a clean line.
        const r = leave(field, c, d, wide * (isThumb ? (cover ? 1.35 : 1.9) : 1.4)) * mix(0.55, 1, ramp(t, 0, 0.13));
        for (let k = 0; k < 3; k++) p[k] = c[k] + d[k] * r;
        world(p, o);
      },
    });
  }
  return patches;
}

/** The left foot with its shin, bare. */
function foot(face, { shinTop = 0.36, stocking = null } = {}) {
  const dark = stocking && hex(stocking), material = dark ? 'stocking' : 'skin';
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
    for (const q of toes) t = dark ? smin(t, toe(q, x, y, z, 1.14) - 0.0012, 0.017) : smin(t, toe(q, x, y, z, 1.08), 0.009);
    const d = smin(shape(x, y, z), smax(t, -(y - 0.0002), 0.003), dark ? 0.014 : 0.0075);
    return smin(d, smax(ankle(x, y, z), y - 0.125, 0.02), 0.024);
  };
  const leg = (x, y, z) => smin(ankle(x, y, z), whole(x, y, z), 0.012);
  const nailOn = (q, x, y, z) => {
    const r = q[6], e = z - q[5];
    return ramp(y, q[4] + r * 0.3, q[4] + r * 0.5) * ramp(r * 0.76 - abs(x - q[3]), 0, 0.0009) * ramp(e, -r * 0.62, -r * 0.55) * ramp(r * 0.66 - e, 0, 0.0008);
  };
  /** The ribs of knitted cloth, along the foot and up the leg, wide enough for the picture. */
  const ribs = (x, y, z) => mix(sin(Math.atan2(x - 0.004, y - 0.018) * 34) * ramp(0.15 - z, 0, 0.03), sin(Math.atan2(x, z + 0.02) * 40), ramp(y, 0.05, 0.085));
  const real = (x, y, z) => {
    // Knitted cloth has folds that are deepest where the foot bends.
    if (dark) {
      const d = leg(x, y, z);
      if (abs(d) > 0.005) return d;
      return d + 0.0005 * ribs(x, y, z) + 0.0009 * (cloud(x * 34, y * 48, z * 30) - 0.5) + 0.0024 * (ridge(x * 30, y * 75 + z * 60, 4) - 0.6) * bump(hypot(y - 0.075, z - 0.012), 0.06);
    }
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
  const sculpt = [(clay) => clay.skin((x, y, z) => real(x - J[0], y, z - J[2]), [[J[0] - 0.065, -0.003, J[2] - 0.095], [J[0] + 0.07, dark ? shinTop + 0.006 : min(0.22, shinTop), J[2] + 0.19]], 0.0007 * GRAIN, (w, c) => {
    const [x, y, z] = [w[0] - J[0], w[1], w[2] - J[2]];
    if (dark) { const k = (0.75 + 0.5 * cloud(x * 48, y * 48, z * 48)) * (1 + 0.2 * weave(x + z, y, 1.4)) * (1 + 0.12 * ribs(x, y, z)); for (let i = 0; i < 3; i++) c[i] = dark[i] * k; c[3] = 0.9; return; }
    const g = 0.92 + 0.14 * cloud(x * 90, y * 90, z * 90), low = ramp(-y, -0.02, -0.004), red = 0.6 * ramp(z, 0.1, 0.15) + 0.5 * bump(z + 0.06, 0.03);
    for (let i = 0; i < 3; i++) c[i] = face.skin[i] * g * 0.95 * mix(1, [0.86, 0.72, 0.64][i], 0.6 * low) * mix(1, [1.04, 0.86, 0.82][i], red);
    c[3] = 0.64;
    let nail = 0;
    for (const q of toes) nail = max(nail, nailOn(q, x, y, z));
    if (nail > 0) { for (let i = 0; i < 3; i++) c[i] = mix(c[i], [0.62, 0.42, 0.33][i] * (face.skin[0] / 0.53), 0.8 * nail); c[3] = mix(c[3], 0.4, nail); }
  }, 2.2)];
  return [{
    name: 'foot', island: 'foot', material, zoom: dark ? 0.7 : 1.1, twin: true, cage: 0.008, cols: 14, rows: [0, 0.1, 0.22, 0.38, 0.54, 0.68, 0.76, 0.84, 0.92, 1], bones, sculpt,
    at: (s, t, fine, o) => {
      const z = mix(-0.052, 0.128, clip((t - 0.13) / 0.62));
      const b = t < 0.24 ? -(1 - ramp(t, 0, 0.24)) * 0.999 : ramp(t, 0.62, 1) * 0.999;
      const start = [0.006 * ramp(z, 0.02, 0.1), 0.0185 - 0.007 * ramp(z, 0.05, 0.12), z];
      const flat = mix(1, 0.7, ramp(z, -0.03, 0.08)), d = about([0, 0, 1], [1, 0, 0], [0, 1, 0], Math.atan2(sin(s * TAU) * flat, cos(s * TAU)), b);
      const r = leave(whole, start, d, 0.09);
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      put(o);
    },
  }, {
    name: 'shin', island: 'foot', material, ...(dark ? { dim: (t) => mix(1, 0.6, ramp(t, 0.04, 0.3)) } : {}), zoom: dark ? 0.4 : 0.55, twin: true, cage: 0.009, cols: 10, rows: [0, 0.024 / (shinTop - 0.056), 1], bones,
    at: (s, t, fine, o) => {
      const y = mix(0.056, shinTop, t), start = [0, y, -0.02], d = [cos(-s * TAU), 0, sin(-s * TAU)];
      const r = leave(leg, start, d, 0.075) - (0.0075 + 0.002 * max(0, -d[2])) * (1 - ramp(y, 0.056, 0.08));
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      put(o);
    },
  }];
}


// ---------------------------------------------------------------------------
// Clothes. A ring of cloth is [y at the side, y in front, y behind, half width, depth in front, depth behind, z of its middle, how full it is].
// ---------------------------------------------------------------------------

const NECK = [[1.498, 1.468, 1.505, 0.061, 0.055, 0.061, -0.018], [1.475, 1.451, 1.485, 0.085, 0.069, 0.077, -0.018], [1.453, 1.433, 1.461, 0.122, 0.083, 0.095, -0.018], [1.427, 1.405, 1.429, 0.16, 0.097, 0.109, -0.016], [1.389, 1.366, 1.385, 0.187, 0.109, 0.118, -0.013], [1.33, 1.318, 1.328, 0.196, 0.121, 0.123, -0.01], [1.25, 1.246, 1.25, 0.194, 0.128, 0.122, -0.008]];
const BELTED = [...NECK, [1.18, 1.176, 1.18, 0.188, 0.131, 0.119, -0.006], [1.145, 1.142, 1.145, 0.176, 0.126, 0.115, -0.005], [1.1, 1.1, 1.1, 0.161, 0.112, 0.105, -0.004], [1.05, 1.05, 1.05, 0.166, 0.119, 0.113, -0.004], [0.94, 0.94, 0.94, 0.171, 0.136, 0.135, -0.003], [0.75, 0.75, 0.75, 0.172, 0.156, 0.158, 0], [0.45, 0.45, 0.45, 0.206, 0.174, 0.174, 0.004], [0.2, 0.2, 0.2, 0.231, 0.193, 0.189, 0.006]];
/** A surface through rings. `turn` is 0 in front and grows to the left; `v` runs from the neck (0) to the hem (1) in even steps of length. */
function loft(rings, hem = null) {
  const list = hem === null ? rings : [...rings.filter((r) => r[1] > hem + 0.02), [hem, hem, hem, ...rings.at(-1).slice(3).map((x, i) => x + (i < 3 ? (rings.at(-1)[0] - hem) * 0.055 : 0))]];
  let long = 0;
  const rows = list.map((r, i) => { if (i) { const b = list[i - 1]; long += 0.5 * (hypot(r[0] - b[0], r[3] - b[3]) + hypot(r[1] - b[1], r[4] - b[4])); } return [long, ...r]; });
  for (const r of rows) r[0] /= long;
  const [yS, yF, yB, a, f, b, z] = [1, 2, 3, 4, 5, 6, 7].map((k) => curve(rows, k)), full = curve(rows.map((r) => [r[0], r[8] ?? 0.9]));
  const at = (turn, v, o) => {
    const c = cos(turn), s = sin(turn);
    const e = full(v);
    o[0] = a(v) * Math.sign(s) * abs(s) ** e;
    o[2] = z(v) + (c > 0 ? f(v) : -b(v)) * abs(c) ** (e + 0.03);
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
/** From the height `feet` down the cloth follows the feet more and more. */
function drape(o, w, { legs = 0.78, sleeves = 0.55, feet = 0.34 } = {}) {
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
  const shin = ramp(-y, -0.62, -0.4), foot = ramp(-y, -feet, -0.12);
  for (const [n, k] of [['L', left], ['R', 1 - left]]) { w[`thigh${n}`] = g * k * (1 - shin); w[`shin${n}`] = g * k * shin * (1 - foot); w[`foot${n}`] = g * k * shin * foot; }
}


const LINEN = hex(0xece6d9), WOOL_WHITE = hex(0xf0ebdf), TECHEILES = hex(0x1a3f86);
/** Undyed cloth. Its own colour is a factor of the material (`tones` of a figure), and a dye of the viewer takes the place of that factor. */
const UNDYED = hex(0xeeeeee);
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
  for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < nc - 1; c++) for (const f of corners(nc, r, c, patch.slant?.(r, c))) {
    const [a, b, d] = f.map((i) => P[i]), area = (b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1]);
    if (max(a[2], b[2], d[2]) < 0.02 || abs(area) < 1e-12) continue;
    faces.push([f, area, a, b, d]);
    for (let k = floor((min(a[1], b[1], d[1]) - 1e-5) * 100); k <= floor((max(a[1], b[1], d[1]) + 1e-5) * 100); k++) bands.set(k, [...(bands.get(k) ?? []), faces.length - 1]);
  }
  const spot = (s, t) => {
    const find = (list, x) => { let i = 0; while (i < list.length - 2 && list[i + 1] <= x) i++; return [i, clip((x - list[i]) / (list[i + 1] - list[i]))]; };
    const [[c, u], [r, v]] = [find(cols, s), find(rows, t)], [a, b, d, e] = [r * nc + c, r * nc + c + 1, (r + 1) * nc + c + 1, (r + 1) * nc + c];
    if (patch.slant?.(r, c)) return u + v <= 1 ? [[a, 1 - u - v], [b, u], [e, v]] : [[d, u + v - 1], [b, 1 - v], [e, 1 - u]];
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
 * A place of the cloth over the legs, moved in by `by`, against the way `out` in which the cloth looks there. Where it hangs between the two legs, a stride draws it out to the front and to the back, till it
 * lies nearly along that way. So there it moves in along that way alone: two layers of cloth that differ by the same step along the way they are drawn never meet.
 */
const further = (p, out, by) => { const x = out[0] * ramp(abs(p[0]), 0.11, 0.18), l = hypot(x, out[2]); return [p[0] - x / l * by, p[1], p[2] - out[2] / l * by]; };

/** Columns round a robe. They stand closer together at its two sides, where it is pleated: by DENSE of a turn. */
const DENSE = 0.13, columnsRound = (n) => steps(n).map((k) => { const u = (k - 0.5) * TAU; return 0.5 + (u + DENSE * sin(2 * u)) / TAU; });

/**
 * A robe from the neck to the hem. Its hem turns inward by `turnIn` and up by `turnUp`, so nobody looks through the cloth from below. With `turnUp: 0` the cloth ends at the hem, and there a lining begins. At the turns
 * `facing.at` the turned cloth goes on up to `facing.up` and comes back to `facing.in` from the outer cloth; `facing.edge` is how much of its distance is left at a turn.
 */
function robe({ name = 'robe', material = 'cloth', form, folds, belt = null, tone = LINEN, relief = null, trim = null, rows = 22, cols = 48, hole = null, seed = 1, sleeves = 0.55, legs = 0.78, feet, zoom = 1, loose = 1, hem = 0.021, neckline = 0.013, favour = null, girdle = null, tuck = 0, seen = null, through = [], turnIn = 0.014, turnUp = 0.075, facing = null, pleats = null }) {
  const lap = 0.045;
  const row = (y) => lap + (1 - lap) * (1 - form.level(y));
  let lines = [...(turnUp ? [0] : []), ...(turnUp > 0.08 && !Array.isArray(rows) ? [lap * 0.9] : []), lap, ...(Array.isArray(rows) ? rows.map(row) : [...steps(rows - 5).map((r) => r * 0.865), 0.91, 0.95, 0.984, 1].slice(1).map((r) => lap + (1 - lap) * r))];
  // `through` moves the row of corners nearest to a height to another height, where another garment begins or ends: `[from, to]`. `[null, to]` adds a row.
  // A sash holds the robe between two heights (`girdle`). There it lies smooth, a row of corners runs along each edge of the sash, and what the sash hides is left out,
  // but for the turns (`seen`) where one looks down behind the sash through a slit of the garment between them.
  // `tuck` is how far the two parts go in behind the edges of the sash.
  const held = girdle && [row(girdle[0] + tuck), row(girdle[1] - tuck)];
  if (held) { for (const t of held) { const near = lines.reduce((best, x, i) => (abs(x - t) < abs(lines[best] - t) ? i : best), 0); lines[near] = t; } lines = [...new Set([...lines, ...held])].sort((a, b) => a - b).filter((t) => t <= held[0] || t >= held[1]); }
  if (facing) lines.splice(1, 0, lap / 2);
  for (const [from, y] of through) { const t = row(y); if (from === null) { lines = [...lines, t].sort((a, b) => a - b); continue; } const at = row(from), near = lines.reduce((best, x, i) => (i > 1 && abs(x - at) < abs(lines[best] - at) ? i : best), 2); lines[near] = t; }
  const free = (y) => (girdle ? ramp(max(girdle[0] - y, y - girdle[1]), 0, 0.07) : 1);
  const folded = (turn, v, o) => {
    form.at(turn, v, o);
    const y = o[1];
    let f = hang(turn, y, folds);
    if (belt) f = f * ramp(abs(y - belt), 0.0, 0.2) + gather(turn, y, belt, seed) + (y > belt ? hang(turn, 1.9 * belt - 0.9 * y, { ...folds, top: belt, deep: folds.deep * 0.75, long: 0.3 }) * ramp(1.4 - y, 0, 0.16) * ramp(y - belt, 0, 0.1) : 0);
    f *= ramp(-y, -1.47, -1.36) * 0.9 + 0.1;
    f += 0.7 * crease(o[0], y, o[2], loose) * ramp(-y, -1.47, -1.4);
    if (pleats) { const k = ramp(-abs(cos(turn)), -pleats.to, -pleats.from) * ramp(-y, -pleats.top, -pleats.whole); let u = turn; for (let i = 0; i < 7; i++) u = turn - DENSE * sin(2 * u); f = f * (1 - 0.88 * k) + k * pleats.deep * cos((u * (cols.length - 1)) / 2); }
    return f * free(y);
  };
  const shape = (turn, v, fine, o) => {
    let f = folded(turn, v, o);
    const y = o[1];
    if (pleats?.room) {
      // Where deep pleats begin, a loose fold can lie between two columns. The light mesh steps over it, its normals there would be those of the fold, and no ray of the bake would meet the steep sides.
      // So there the cloth runs in a wave from column to column. That moves no corner of the light mesh.
      const on = ramp(-abs(cos(turn)), -0.94, -0.76) * ramp(-y, -pleats.top, -pleats.whole);
      if (on) {
        const s = clip(turn / TAU + 0.5), aside = new Array(12).fill(0);
        let c = 0; while (c < cols.length - 2 && cols[c + 1] <= s) c++;
        const [a, b] = [c, c + 1].map((i) => folded((cols[i] - 0.5) * TAU, v, aside));
        f = mix(f, mix(a, b, 0.5 - 0.5 * cos(PI * clip((s - cols[c]) / (cols[c + 1] - cols[c])))), on);
      }
    }
    if (fine) {
      f += (0.3 + 0.7 * free(y)) * linen(turn, y, belt, seed, loose) * (0.12 + 0.88 * ramp(v * form.long, 0.012, 0.05));
      f += sewn((1 - v) * form.long, turn * 0.22, hem) + sewn(v * form.long - 0.004, turn * 0.15, neckline, 0.3) + 0.0003 * weave(o[0] + o[2] * 0.7, y) + (relief ? relief(turn, y, o) : 0);
    }
    o[8] = f;
    form.off(turn, v, f - 0.009 * (1 - ramp(v, 0, 0.014)), o);
  };
  const robe = {
    form, belt, shape, folds, legs, girdle, row,
    /** Which way the cloth looks at a place of its picture, without its folds. */
    out: (s, t) => { const turn = (s - 0.5) * TAU, v = 1 - clip((t - lap) / (1 - lap)), [a, b] = [form.off(turn, v, 0, []), form.off(turn, v, 0.01, [])], l = hypot(b[0] - a[0], b[2] - a[2]); return [(b[0] - a[0]) / l, 0, (b[2] - a[2]) / l]; },
    patch: {
      name, material, zoom, favour, cage: 0.014, cols: Array.isArray(cols) ? cols : steps(cols), rows: lines, fold: lap,
      // Between two columns the cloth of deep pleats stands out from the flat faces by more than the usual cage. `room` is what they need beyond it.
      ...(pleats?.room ? { cageAt: ([, y]) => 0.014 + pleats.room * ramp(-y, -pleats.top, -pleats.whole) } : {}),
      ...(pleats ? { slant: (r, c) => { const t = (lines[r] + lines[r + 1]) / 2, out = (i) => sin(TAU * cols[i]) ** 2; return t < row(0.75) && out(c + 1) > out(c) === t > lap; } } : {}),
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
      bones: (o, w) => drape(o, w, { sleeves, legs, feet }),
    },
  };
  robe.faces = facesOf(robe.patch);
  return robe;
}

/**
 * The left sleeve, from inside its cuff to inside the shoulder. `cap` makes the top wider: where no mantle lies over the shoulder, the sleeve comes out of
 * the robe near the neck, at a flat angle, and leaves no step.
 */
function sleeve({ cap = 0, wide = 0, full = 0, closed = false, shut = 0, tailored = null, dye = cloth, trim = null, name = 'sleeve', material = 'cloth', tone = LINEN, cuff = 0.006, rows = 15, cols = 14, zoom = 0.95, seed = 2, under = 0.55, hem = 0.016, slim = 1, beside }) {
  const J = JOINT;
  // The cuff ends at the wrist, where the hand begins (Klei HaMikdash 8:17), and a little before the joint: so it stays round the arm when the hand turns up.
  const W = lerp3(J.hand, J.forearm, cuff / 0.265);
  const path0 = [W, lerp3(J.hand, J.forearm, 0.5), lerp3(J.forearm, J.hand, 0.16), lerp3(J.forearm, J.upperArm, 0.14), lerp3(J.forearm, J.upperArm, 0.55), leant([0.1905, 1.285, -0.008], J.lean ?? 0), leant([0.1795, 1.331, -0.009], J.lean ?? 0), [0.162, 1.359, -0.01], [0.134, 1.377, -0.011], [0.088, 1.384, -0.012]];
  let long = 0;
  const marks = path0.map((p, i) => (long += i ? hypot(...sub(p, path0[i - 1])) : 0));
  const axis = [0, 1, 2].map((k) => curve(path0.map((p, i) => [marks[i], p[k]])));
  const elbow = marks[2] + 0.042, joint = marks[6];
  const girth = curve([[0, 0.0375], [0.06, 0.039], [0.11, 0.0405], [0.17, 0.0435], [elbow, 0.0495], [elbow + 0.12, 0.0555], [joint, 0.0575 + cap], [marks[7], 0.0535 + cap * 1.25], [marks[8], 0.0505 + cap], [long, 0.036]]);
  const lap = 0.085;
  const c = [0, 0, 0], d = [0, 0, 0], flat = curve(beside);
  /** `tailored` lists the pulls: where along the arm from the elbow, round which side, how steeply it runs, half its breadth, and how high it is. */
  const pulls = (e, a) => (tailored ?? []).reduce((sum, [at, side, steep, broad, high]) => { const q = cos(a - side); return sum + high * bump(e - elbow - at - steep * sin(a - side), broad) * ramp(q, 0.1, 0.85); }, 0);
  return {
    name, material, zoom, twin: true, fold: lap, alike: true, cage: 0.011, ...(shut ? { tip: 'first' } : {}), cols: steps(cols), rows: [0, ...(shut ? [0.25 * lap] : []), lap, ...steps(rows - 1).map((r) => lap + (1 - lap) * r).slice(1)],
    at: (s, t, fine, o) => {
      // The turned cloth goes up inside. Where the sleeve is `shut`, it goes on past the end of the wrist and closes there to a point, so nobody looks up the sleeve.
      const inner = clip(1 - t / lap), up = shut ? min(1, inner / 0.75) : inner, over = shut ? clip((inner - 0.75) / 0.25) : 0;
      const e = clip((t - lap) / (1 - lap)) * long + up * (shut || (closed ? 0.022 : 0.05)) + over * 0.012;
      for (let k = 0; k < 3; k++) { c[k] = axis[k](e); d[k] = axis[k](min(long, e + 0.012)) - axis[k](max(0, e - 0.012)); }
      const T = unit(d);
      const x = unit([-T[0] * T[2], -T[1] * T[2], 1 - T[2] * T[2]]);
      const y = cross(T, x);
      const a = s * TAU;
      const front = cos(a), out = -sin(a);
      const bend = 1 - ramp(abs(e - elbow), 0.01, 0.105);
      const rings = tailored ? 0 : bend * (0.35 + 0.65 * front) * sin(e * 185 + 2.1 * sin(a + 0.6) + 8 * noise(front * 1.3 + seed, out * 1.3, e * 11)) * (0.4 + 1.1 * noise(front * 2 + 4, out * 2 + seed, e * 16));
      const phase = 4 * a + e * 11 + 3 * noise(front * 1.2, out * 1.2 + seed, e * 5);
      const long2 = (0.5 - (0.5 - 0.5 * cos(phase)) ** 1.5) * (0.35 + 0.65 * ramp(-e, -0.24, -0.02));
      // The cuff itself is even, so that the wrist has the same room on all sides.
      const loose = 0.25 + 0.75 * ramp(e, 0.004, 0.07);
      let r = wide + full * ramp(e, 0.012, 0.11) * ramp(-e, -0.46, -0.3) + girth(e) * mix(1, slim, ramp(e, 0.05, 0.12) * ramp(-e, -0.43, -0.34)) + loose * (0.0042 * rings + 0.0036 * long2 + 0.0055 * (noise(front * 2 + seed, out * 2, e * 13) - 0.5) + 0.6 * crease(front * 0.05 + seed, e * 1.1, out * 0.05, 0.8));
      if (fine) {
        // The cloth is pressed together at the elbow and above the cuff, in slanting folds that run out to both sides.
        const slant = e * 30 + 1.1 * front + 0.7 * sin(a * 2 + e * 9);
        const press = 0.35 + 0.95 * (1 - ramp(abs(e - elbow), 0.02, 0.15)) + 0.55 * (1 - ramp(abs(e - 0.07), 0.01, 0.07));
        if (tailored) r += pulls(e, a) + 0.0009 * (ridge(front * 1.7 + e * 3 + seed, out * 1.7, e * 4) - 0.6) * ramp(e, 0.02, 0.06);
        else r += 0.0036 * press * (ridge(slant + seed, front * 1.7, out * 1.7) - 0.62) * ramp(e, 0.012, 0.045);
        r += (tailored ? 0.0012 : 0.0030) * (ridge(front * 2.6 + e * 2.4, out * 2.6 + seed, e * 5) - 0.62) * ramp(e, 0.014, 0.05) + 0.0009 * (ridge(front * 4 + e * 14, out * 4 + seed, e * 16) - 0.6) + 0.0004 * (noise(front * 14, out * 14, e * 90) - 0.5);
        r += sewn(e, a * 0.036, hem) * (inner > 0 ? 0 : 1) + 0.0003 * weave(a * 0.045, e);
      }
      o[8] = 0.0042 * rings + 0.005 * long2;
      // Room for the broad front of the wrist, where the thumb begins.
      r += 0.0085 * max(0, front) * (1 - ramp(e, 0.03, 0.12));
      // A closed cuff goes on inward to the tight sleeve on the arm, so nobody sees into it.
      if (closed) r = mix(r, 0.007, inner); else r = (r - (shut ? 0.004 + 0.002 * up : inner * 0.004) * ramp(up, 0, 0.2)) * (1 - over);
      for (let k = 0; k < 3; k++) o[k] = c[k] + (x[k] * front + y[k] * sin(a)) * r;
      // Between the arm and the body the cloth is pressed flat, so that it hangs beside the sash and not in it. `beside` says how far out for each height: `[y, x]`.
      const wall = flat(o[1]) + 0.003 * ramp(inner, 0, 0.2); if (o[0] < wall && over < 1) o[0] = mix(wall - 0.1 * (wall - o[0]), o[0], closed ? max(over, ramp(inner, 0.3, 1)) : over);
      o[5] = e; o[7] = inner;
    },
    paint: (o, s, t, k) => { dye(k, tone, o, o[8]); if (trim) trim(o, k); if (o[7] > 0) for (let i = 0; i < 3; i++) k[i] *= 1 - 0.6 * ramp(o[7], 0, 0.35); },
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
function hanging({ name, material = 'trim', over, on, x, wide, from, to, pattern, zoom = 1.5, fringe = 0.05, free = 0, slant = 0, seed = 1 }) {
  const cloths = on.map((p) => (p === over.patch ? over.faces : facesOf(p)));
  const below = (px, y) => cloths.reduce((z, f) => max(z, f.ahead(px, y)?.z ?? -1), -1);
  const centre = (y) => x + slant * (from - y) + 0.0032 * sin(y * 13 + x * 90) * ramp(from - y, 0, 0.2);
  const reachOf = (y) => (wide * (1 - 0.35 * ramp(y, from - 0.07, from)) * (1 + 0.05 * sin(y * 23 + seed))) / 2;
  const cols = [0, 0.12, 0.5, 0.88, 1];
  const across = (s) => (s - 0.5) * 2;
  // A row wherever the robe under it has one, and one at the knot of the fringe if none is near.
  const own = over.faces.rows.map((t, r) => over.faces.P[r * over.faces.cols.length + round((over.faces.cols.length - 1) * (0.5 + 0.35 / TAU))][1]).slice(1);
  const heights = [to, ...own.filter((y) => y > to + 0.006 && y < from - 0.012), from];
  if (fringe && heights.every((y) => abs(y - to - fringe) > 0.02)) heights.push(to + fringe);
  heights.sort((a, b) => a - b);
  /** How far it is from the cloth at the least. The lower, the wider the legs swing. */
  const least = (y) => 0.0012 + 0.0022 * ramp(from - y, 0.15, 0.55) + free * ramp(from - y, 0.05, 0.3);
  // Its light mesh: straight across, as a heavy band lies, over all that is under it. The two edges sink to the cloth.
  const Z = heights.map((y) => {
    const [c, w] = [centre(y), reachOf(y)], spots = steps(12).map((t) => (t - 0.5) * 2 * w), z = spots.map((d) => below(c + d, y));
    const lean = min(0.7, max(-0.7, (z.at(-1) - z[0]) / (2 * w)));
    const high = max(...spots.map((d, i) => z[i] - lean * d)) + 0.0028 + least(y);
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
  for (const z of Z) for (const c of [1, 2, 3]) z[c] = max(z[c], mix(z[0], z[4], cols[c]) + 0.0025);
  const down = cols.map((_, c) => curve(heights.map((y, r) => [y, Z[r][c]])));
  const threads = round(wide / 0.0031);
  return {
    name, material, zoom, cage: 0.006, cols, off: (p) => [0, 0, 0.007 * ramp(from - p[1], 0.03, 0.08)], rows: heights.map((y) => (y - to) / (from - to)),
    at: (s, t, fine, o) => {
      const y = mix(to, from, t);
      const u = (clip((s - 0.08) / 0.84) - 0.5) * 2;
      const edge = ramp(s, 0, 0.11) * ramp(-s, -1, -0.89);
      const inFringe = fringe > 0 && y < to + fringe;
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
        } else o[2] += edge * (bandRelief(over2) + 0.0018 * (ridge(u * 1.6 + seed, y * 5.5, 2) - 0.6) * ramp(from - y, 0, 0.05) + 0.0022 * bump(from - y, 0.06) * sin(u * 9) + 0.0004 * weave(o[0], y, 1.3) + (fringe ? 0 : sewn(y - to, o[0], 0.011)));
      }
    },
    paint: (o, s, t, c) => {
      if (o[5]) { const g = mix(0.3, 1.05, o[6]); const tone = [0, 0, 0, 0.84, 0]; pattern(tone, 0.004, o[4]); for (let i = 0; i < 3; i++) c[i] = mix(tone[i], WOOL_WHITE[i], 0.35) * g; c[3] = 0.9; c[4] = 0; return; }
      pattern(c, o[3], o[4]);
      // Two rows of white thread are worked in above the fringe.
      const d = o[1] - to - fringe; if (fringe && d < 0.034 && (abs(d - 0.01) < 0.002 || abs(d - 0.02) < 0.002 || abs(d - 0.03) < 0.0015) && noise(o[0] * 420, floor(d * 100)) > 0.4) for (let i = 0; i < 3; i++) c[i] = WOOL_WHITE[i];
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


// ---------------------------------------------------------------------------
// What these three people wear
// ---------------------------------------------------------------------------

const wider = (rings, by) => rings.map((r) => [r[0] + by * 0.35, r[1] + by * 0.35, r[2] + by * 0.35, r[3] + by, r[4] + by, r[5] + by, r[6]]);
const tint = (c, tone, k) => { for (let i = 0; i < 3; i++) c[i] = mix(c[i], tone[i], k); };
const shadeBy = (c, k) => { for (let i = 0; i < 3; i++) c[i] *= k; };
/** Shares of bones that go over from one list to another. */
const blend = (a, b, k) => { const w = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) w[n] = mix(a[n] ?? 0, b[n] ?? 0, k); return w; };
/** A ring of cord, for a knot. */
const loop = (centre, r, tilt, turn, n = 16) => steps(n).map((t) => { const a = t * TAU, x = cos(a) * r, z = sin(a) * r, y = x * sin(tilt); return [centre[0] + x * cos(tilt) * cos(turn) + z * sin(turn), centre[1] + y, centre[2] - x * cos(tilt) * sin(turn) + z * cos(turn)]; });

/**
 * Tzitzis: a cord of eight threads (four that are drawn through the corner and doubled), with five double knots and windings between them over its upper
 * part, and the threads free below (Menachos 39a). `techeiles` makes one thread of the four blue, so two of the eight, and winds with it in turn with the
 * white. Each of `places` is one corner: `{ move, turn, bend, bones }`. The top is thin, for it goes into the cloth. It ends in a
 * point, or with `lid` in a flat end of that height, which stays in a cloth that turns.
 */
function tzitzis({ name = 'tzitzis', material, places, techeiles, long, thin = 0.016, lid = 0, zoom = 1.6 }) {
  const K = long * 0.42, wave = (y) => [0.0014 * sin(y * 31 + 1), y, 0.0012 * sin(y * 24)];
  const outer = curve([[0, 0.0002], [0.012, 0.0061], [0.3, 0.0058], [0.52, 0.0044], [0.58, 0.004], [1 - thin / long - 0.02, 0.0038], [1 - thin / long, 0.0026], ...(lid ? [[1 - lid / long, 0.0016]] : []), [1, 0.0002]]);
  const colour = (tone, k, c, g) => { for (let i = 0; i < 3; i++) c[i] = min(0.95, tone[i] * k * (0.72 + 0.32 * g)); c[3] = 0.88; c[4] = 0; };
  return {
    name, material, zoom, least: lid ? 0.6 : 0, cage: 0.0035, cols: 6, rows: [0, 0.012, 0.3, 0.54, 0.6, ...(lid ? [0.78, 1 - thin / long, 1 - lid / long] : [0.72, 0.84, 1 - thin / long]), 1], copies: places, bones: (o, w) => { w.root = 1; },
    at: (s, t, fine, o) => { const c = wave(-(1 - t) * long), a = -s * TAU, r = outer(t); o[0] = c[0] + cos(a) * r; o[1] = c[1] + 10 * lid * ramp(t, 1 - thin / long, 1 - lid / long); o[2] = c[2] + sin(a) * r; },
    sculpt: [(clay) => {
      const up = (list) => list.map((_, i) => { const w = unit(sub(list[min(list.length - 1, i + 1)], list[max(0, i - 1)])); return unit(cross(w, abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); });
      // The threads that run on inside the windings.
      const core = steps(30).map((t) => wave(mix(10 * lid, -K, t)));
      clay.lock(core, { wide: (t) => mix(0.0012, 0.0021, ramp(t * K, thin * 0.4, thin)), flat: 1, up: up(core), round: 12, along: 40, strand: () => 1, paint: (a, t, g, c) => colour(WOOL_WHITE, lid && t * K < thin ? 1 : 0.55, c, 1) });
      // The windings, from knot to knot, in turn of the one and of the other colour.
      const knots = steps(4).map((t) => mix(thin + 0.002, K, t));
      for (let j = 0; j < 4; j++) {
        const [a, b] = [knots[j] + 0.0022, knots[j + 1] - 0.0022], turns = round((b - a) / 0.00185), list = steps(turns * 12).map((t) => { const y = -mix(a, b, t), c = wave(y), q = t * turns * TAU; return [c[0] + cos(q) * 0.0023, y, c[2] + sin(q) * 0.0023]; });
        clay.lock(list, { wide: () => 0.00098, flat: 0.9, up: up(list), round: 8, along: turns * 14, strand: (q, t) => 0.5 + 0.5 * sin(q * 2 + t * turns * 40), groove: 0.12, paint: (q, t, g, c) => colour(techeiles && j % 2 ? TECHEILES : WOOL_WHITE, 1, c, g) });
      }
      for (const [j, y] of knots.entries()) for (const [d, tilt] of [[0.0011, 0.32], [-0.0011, -0.34]]) {
        const list = loop(wave(-y + d), 0.0021, tilt, j * 1.3 + d * 900);
        clay.lock(list, { wide: () => 0.00155, flat: 1, up: up(list), round: 10, along: 36, strand: (q, t) => 0.5 + 0.5 * sin(q * 3 + t * 60), groove: 0.12, paint: (q, t, g, c) => colour(techeiles && d > 0 ? TECHEILES : WOOL_WHITE, 0.96, c, g) });
      }
      // The eight free threads. Each is twisted of its own strands, and no two are quite of one length.
      for (let j = 0; j < 8; j++) {
        const a0 = (j / 8) * TAU + 0.2, end = long * (0.965 + 0.033 * noise(j * 3.3, 7)) - 0.001;
        const line = (t) => { const y = -mix(K - 0.002, end, t), c = wave(y), r = mix(0.0012, 0.0041, ramp(t, 0, 0.55)) * (0.82 + 0.36 * noise(j * 5.1, t * 3)), a = a0 + 0.9 * t + 0.5 * (noise(j * 2.7, t * 4, 3) - 0.5); return [c[0] + cos(a) * r, y, c[2] + sin(a) * r]; };
        cordage(clay, line, { r: 0.00118, strands: 3, turns: 19, along: 90, tone: techeiles && j % 4 === 1 ? TECHEILES : WOOL_WHITE, rough: 0.88 });
      }
    }],
  };
}

// ---- The dress of our time, for the third House ----

const SHIRT = hex(0xf1efe9), KIPPAH = hex(0x1b2030);
/** No mantle lies on these shoulders, so the garment itself goes on to where the sleeve begins, and the sleeve comes out from under it. */
const SHOULDERS = [[1.442, 1.412, 1.44, 0.169, 0.102, 0.114, -0.016], [1.412, 1.376, 1.394, 0.204, 0.113, 0.122, -0.013], [1.35, 1.326, 1.336, 0.212, 0.127, 0.129, -0.01]];
/** Its neck is wide enough for the collar of the shirt, which stands in it. */
const SUIT = [[1.489, 1.457, 1.497, 0.081, 0.077, 0.0855, -0.018], [1.471, 1.443, 1.479, 0.0935, 0.0835, 0.094, -0.018], [1.457, 1.429, 1.461, 0.121, 0.0915, 0.103, -0.018], ...SHOULDERS, [1.25, 1.246, 1.25, 0.198, 0.137, 0.13, -0.008], [1.1, 1.1, 1.1, 0.18, 0.13, 0.118, -0.004], [1, 1, 1, 0.183, 0.132, 0.124, -0.002], [0.9, 0.9, 0.9, 0.197, 0.146, 0.142, 0], [0.8, 0.8, 0.8, 0.215, 0.159, 0.156, 0.002]];
/** The bones of a jacket. It lies close to the hips, so its hem goes with the thighs by most of their way. */
const suitBones = (o, w) => {
  drape(o, w, { sleeves: 0.55, legs: 0 });
  const share = 0.74 * ramp(-o[1], -1.01, -0.8), left = ramp(o[0], -0.11, 0.11);
  for (const n in w) w[n] *= 1 - share;
  w.thighL = share * left; w.thighR = share * (1 - left);
};
/** Worsted wool: fine lines that run across the thread. */
const twill = (a, b) => 0.5 * sin((a * 1.7 + b) * 2100) + 0.6 * (noise(a * 700, b * 700, 3) - 0.5);
/** The colour of worsted wool. `deep` is how far the place lies in a fold. */
const worsted = (c, tone, o, along, deep = 0) => { const g = (0.97 + 0.06 * cloud(o[0] * 9, o[1] * 6, o[2] * 9)) * (1 + 0.07 * twill(along, o[1])) * (1 + min(0, deep) * 14); for (let i = 0; i < 3; i++) c[i] = tone[i] * g; c[3] = 0.87 + 0.05 * (cloud(o[0] * 20, o[1] * 12, o[2] * 20) - 0.5); c[4] = 0; };

/**
 * A jacket with two buttons, open above them, with lapels, a collar and flaps on its pockets, and the front of the white shirt under it. The left
 * side lies over the right one.
 */
function suit({ tone, seed }) {
  const form = loft(SUIT, 0.785);
  const BUTTONS = [1.085, 0.985], OPEN = 0.0635, NOTCH = 1.436, BREAK = 1.112;
  /** How far the front edge is from the middle, at each height. */
  const open = curve([[0.76, 0.022], [0.97, -0.011], [1.09, -0.011], [BREAK, 0.0005], [1.22, 0.0235], [1.33, 0.0455], [NOTCH, OPEN], [1.5, OPEN + 0.001]]);
  const turnOf = (x, v) => { const w = form.at(PI / 2, v, [])[0]; return Math.sign(x) * Math.asin(min(1, abs(x) / w) ** (1 / 0.9)); };
  const own = [];
  /** A place on the front, by its distance from the middle and its height. */
  const spot = (x, y) => { let v = form.level(y), turn = 0; for (let i = 0; i < 9; i++) { turn = turnOf(x, v); v = clip(v + (form.at(turn, v, own)[1] - y) / form.long); } return [turn, v]; };
  const flap = (o) => { const x = abs(o[0]); return o[2] > 0 ? min(min(x - 0.086, 0.165 - x), min(o[1] - 0.925, 0.968 - o[1])) : -1; };
  /** The breast pocket, on his left side: a narrow band that rises a little to the outside. */
  const welt = (o) => { const y = o[1] - 1.262 - 0.1 * (o[0] - 0.11); return o[2] > 0 ? min(min(o[0] - 0.074, 0.15 - o[0]), min(y + 0.011, 0.011 - y)) : -1; };
  const shape = (turn, v, fine, o) => {
    form.at(turn, v, o);
    const y = o[1];
    // Soft folds between the button and the hips, and at the small of the back. A tailored back lies smooth.
    let f = 0.55 * crease(o[0], y, o[2], 0.8) * ramp(-y, -1.47, -1.4) + 0.0035 * hang(turn, y, { n: 7, top: 1.02, deep: 1, seed, long: 0.5 }) * ramp(-y, -1.0, -0.86);
    if (fine) {
      const [a, b] = [sin(turn), cos(turn)], x = o[0], front = b > 0;
      f += 0.00012 * twill(turn * 0.19, y);
      // The cloth is drawn towards the upper button, falls in soft folds from the shoulder blades, and is a little crumpled where he bends.
      const [dx, dy] = [x, y - 1.085], far = hypot(dx, dy);
      if (front) f += 0.0019 * (ridge(Math.atan2(dy, abs(dx) + 1e-6) * 2.6 + (x > 0 ? 4 : 0), far * 5, seed) - 0.6) * ramp(far, 0.02, 0.05) * (1 - ramp(far, 0.07, 0.2));
      f += 0.0017 * (ridge(a * 4.4 + seed + y * 1.2, b * 4.4, y * 3.4) - 0.6) * ramp(-y, -1.4, -1.3) + 0.0011 * (ridge(a * 3 + seed, b * 3, y * 15) - 0.58) * bump(y - 1.03, 0.13);
      f += 0.0014 * (ridge(a * 7 + 3 + y * 5 * Math.sign(x), b * 7 + seed, y * 5) - 0.6) * bump(abs(a) - 0.86, 0.22) * bump(y - 1.27, 0.12);
      const e = flap(o), p = welt(o);
      if (y < 0.99 && e > -0.004) f += 0.0016 * ramp(e, -0.0004, 0.0012) - 0.0007 * bump(e, 0.0012) - 0.0004 * bump(e - 0.005, 0.0008);
      if (p > -0.004) f += 0.0011 * ramp(p, -0.0004, 0.0012) - 0.0006 * bump(p, 0.0012);
      // The seams of the back and of the sides, the dart under the breast, and the vent behind.
      const back = abs(abs(turn) - PI) * 0.18;
      f -= 0.0009 * bump(back, 0.0016) + 0.0008 * bump(abs(abs(turn) - 1.95) * 0.19, 0.0014) * ramp(-y, -1.3, -1.2);
      if (front) f -= 0.0006 * bump(abs(x) - 0.094, 0.0013) * bump(y - 1.1, 0.13);
      if (y < 0.98) f += 0.0014 * ramp(turn > 0 ? turn - PI : turn + PI, -0.002, 0.004) * (back < 0.05 ? 1 : 0) * ramp(-back, -0.05, -0.02);
      // The turned hem.
      f += sewn(max(0, (1 - v) * form.long), turn * 0.2, 0.03, 0.4);
    }
    o[8] = f;
    form.off(turn, v, f - 0.003 * (1 - ramp(v, 0, 0.014)), o);
  };
  const wool = (c, o, along) => worsted(c, tone, o, along, o[8] * 0.5 - 0.0002);
  const bones = suitBones;
  const lap = 0.04;
  const body = {
    name: 'jacket', material: 'cloth', zoom: 0.92, cage: 0.012, cols: [0, 0.012, 0.03, ...steps(36).slice(1, -1).map((x) => 0.03 + 0.94 * x), 0.97, 0.988, 1], rows: [0, lap * 0.88, lap, ...steps(18).slice(1).map((r) => lap + (1 - lap) * r)], fold: lap,
    at: (s, t, fine, o) => {
      const inner = clip(1 - t / lap), v = inner > 0 ? 1 - (inner * 0.17) / form.long : 1 - clip((t - lap) / (1 - lap));
      const e = turnOf(open(form.at(0, v, own)[1]), v);
      const turn = mix(e, TAU - e, s);
      shape(turn > PI ? turn - TAU : turn, v, fine, o);
      const edge = min(s, 1 - s);
      const r = hypot(o[0], o[2]);
      // The left side lies on the right one, and both edges are turned in.
      const k = 1 + ((s < 0.5 ? 0.0035 : -0.0025) * ramp(-edge, -0.05, -0.02) - 0.004 * ramp(-edge, -0.012, 0) - 0.008 * ramp(inner, 0, 0.25)) / r;
      o[0] *= k; o[2] *= k; o[5] = turn; o[7] = inner; o[6] = edge * TAU * 0.17;
    },
    paint: (o, s, t, c) => {
      wool(c, o, o[5] * 0.19);
      const e = o[1] < 0.99 ? flap(o) : -1;
      let line = max(bump(e, 0.0016), 0.6 * bump(o[6] - 0.006, 0.0012), bump(welt(o), 0.0014));
      if (o[1] < 1.36) line = max(line, bump(abs(abs(o[5]) - PI) * 0.18, 0.0018));
      for (let i = 0; i < 3; i++) c[i] *= (1 - 0.55 * line) * (1 - 0.6 * ramp(o[7], 0, 0.4));
    },
    bones,
  };
  /** A place of the lapel or the collar, `out` above the jacket. */
  const lie = (turn, v, out, o) => { shape(turn > PI ? turn - TAU : turn, v, false, o); form.off(turn, v, o[8] + out - 0.003 * (1 - ramp(v, 0, 0.014)), o); return o; };
  const lapel = {
    name: 'lapel', material: 'cloth', zoom: 1.25, twin: true, cage: 0.006, cols: [0, 0.07, 0.3, 0.55, 0.8, 0.94, 1], rows: steps(11), bones,
    at: (s, t, fine, o) => {
      const y = mix(BREAK, NOTCH, t);
      // From the fold at the front edge outward to the edge with its peak below the notch.
      const [x0, y0] = [open(y) - 0.0015, y], [x1, y1] = [open(y) + mix(0.004, 0.068, sin(min(1, t * 1.04) * PI * 0.5) ** 1.1), mix(BREAK, NOTCH - 0.045, t)];
      const fold = 1 - ramp(s, 0, 0.07), [turn, v] = spot(mix(x0, x1, s) + 0.002 * fold, mix(y0, y1, s));
      // Its first column goes round the front edge of the jacket and in behind it, so no slit is left at the fold.
      const edge = min(s * 1.4, 1 - s, (1 - t) * 2.2);
      lie(turn, v, -0.003 * fold * ramp(1 - t, 0.02, 0.14) - 0.005 * (1 - ramp(min(s * 1.4, 1 - s), 0, 0.05)) * ramp(1 - t, 0, 0.1) + 0.0012 + 0.0072 * ramp(edge, -0.03, 0.1) + (fine ? 0.00012 * twill(s * 0.07, y) - 0.0005 * bump(min(1 - s, 1 - t) - 0.07, 0.018) + 0.0016 * bump(s - 0.1, 0.16) * sin(PI * t) + 0.0006 * (noise(s * 3, t * 5, 2) - 0.5) : 0), o);
      o[5] = s * 0.07; o[6] = min(1 - s, (1 - t) * 3); o[8] = 0;
    },
    paint: (o, s, t, c) => { wool(c, o, o[5]); const k = 1 - 0.3 * bump(o[6] - 0.07, 0.02) - 0.35 * ramp(-s, -0.05, 0); for (let i = 0; i < 3; i++) c[i] *= k; },
  };
  // The collar is as broad as a hand is thick, and ends a little before the lapel: the notch.
  const low = 0.04 / form.long;
  const collar = {
    name: 'collar', material: 'cloth', zoom: 1.15, cage: 0.006, cols: steps(26), rows: [0, 0.08, 0.3, 0.52, 0.72, 0.84, 0.92, 1], bones,
    at: (s, t, fine, o) => {
      const u = clip(t / 0.76), over = clip((t - 0.76) / 0.24);
      const v = low * (1 - u);
      const e = turnOf(mix(0.088, OPEN - 0.001, u), v);
      const turn = mix(e, TAU - e, s);
      const edge = min(min(s, 1 - s) * 9, t * 3);
      lie(turn, v, 0.0005 + 0.0065 * ramp(edge, -0.05, 0.22) + (fine ? 0.00012 * twill(turn * 0.12, v) - 0.0005 * bump(edge - 0.28, 0.07) : 0), o);
      // Over the top and down between the jacket and the collar of the shirt.
      const r = hypot(o[0], o[2] + 0.018), k = 1 - (0.008 * ramp(over, 0, 0.8)) / r;
      o[0] *= k; o[2] = (o[2] + 0.018) * k - 0.018; o[1] += 0.0055 * sin(over * PI) - 0.014 * over * over;
      o[5] = turn * 0.12; o[6] = edge; o[7] = over; o[8] = 0;
    },
    paint: (o, s, t, c) => { wool(c, o, o[5]); const k = (1 - 0.3 * bump(o[6] - 0.28, 0.08)) * (1 - 0.4 * o[7]); for (let i = 0; i < 3; i++) c[i] *= k; },
  };
  const shirt = {
    name: 'shirtFront', material: 'shirt', zoom: 1.2, cage: 0.006, cols: [0, 0.14, 0.27, 0.38, 0.46, 0.54, 0.62, 0.73, 0.86, 1], rows: [...steps(11).map((x) => x * 0.9), 0.95, 1], bones: (o, w) => { bones(o, w); const up = ramp(o[1], 1.47, 1.525) * 0.5; for (const n in w) w[n] *= 1 - up; w.neck = (w.neck ?? 0) + up; },
    at: (s, t, fine, o) => {
      const wide = abs(s * 2 - 1), v = mix(form.level(0.965), form.level(mix(1.418, 1.443, ramp(wide, 0.3, 0.75))), min(1, t / 0.9)), over = clip((t - 0.9) / 0.1);
      const y = form.at(0, v, own)[1];
      // It ends a little beyond the opening of the jacket. Out at the shoulders it would come through when he lifts his arms.
      const turn = (s * 2 - 1) * min(1.5, turnOf(0.1, v));
      // Its two edges lie close to the inside of the jacket, so nobody looks past them.
      form.off(turn, v, mix(-0.0115 - 0.004 * ramp(y, 1.33, 1.42) + 0.5 * crease(turn * 0.12, y, 0.3, 0.8), -0.006, ramp(wide, 0.66, 1) * ramp(y, 1.15, 1.25)), o);
      // Above the opening of the jacket it goes on up to the neck, under the collar.
      if (over > 0) { const k = [0.058 * sin(turn), 1.489 - 0.014 * cos(turn) ** 2 - 0.006 * cos(turn) ** 8, 0.0625 * cos(turn) - 0.018]; for (let i = 0; i < 3; i++) o[i] = mix(o[i], k[i], over); }
      const x = o[0], button = ((1.412 - y) / 0.082 % 1 + 1.5) % 1 - 0.5;
      const disc = hypot(x, button * 0.082);
      if (fine) o[2] += 0.0007 * ramp(-abs(x), -0.017, -0.0155) - 0.0005 * bump(abs(x) - 0.0135, 0.0009) + 0.0011 * ramp(-disc, -0.0056, -0.0048) - 0.0006 * bump(disc - 0.0012, 0.0008) + 0.00015 * weave(x, y, 1.6) + 0.0015 * (ridge(x * 26 + y * 5 * Math.sign(x), y * 7, 3) - 0.6) * ramp(abs(x), 0.017, 0.03) + 0.0007 * (ridge(x * 20, y * 34, 6) - 0.6);
      o[5] = abs(x); o[6] = disc;
    },
    paint: (o, s, t, c) => { for (let i = 0; i < 3; i++) c[i] = SHIRT[i] * (0.97 + 0.05 * cloud(o[0] * 12, o[1] * 9, 2)) * (1 - 0.28 * bump(o[5] - 0.0163, 0.0014) - 0.1 * bump(o[5] - 0.0135, 0.0009)); if (o[6] < 0.0062) { const k = o[6] > 0.0053 ? 0.6 : o[6] < 0.0014 ? 0.62 : 0.93; for (let i = 0; i < 3; i++) c[i] = SHIRT[i] * k; } c[3] = o[6] < 0.0056 ? 0.5 : 0.86; c[4] = 0; },
  };
  const buttons = BUTTONS.map((y, i) => {
    const at1 = []; body.at(0.03, lap + (1 - lap) * (1 - form.level(y)), false, at1);
    return pebble({ name: `button${i}`, material: 'cloth', centre: [0.004, y, at1[2] + 0.0015], radii: [0.0098, 0.0098, 0.0036], cols: 8, rows: 4, zoom: 1.6, bones, relief: (l) => { const d = hypot(l[0], l[1]); return 0.1 * bump(d - 0.8, 0.14) - 0.35 * ramp(-hypot(abs(l[0]) - 0.2, abs(l[1]) - 0.2), -0.11, -0.07); }, paint: (o, s, t, c) => { const d = hypot(o[3], o[4]); const k = d > 0.75 ? 0.5 : hypot(abs(o[3]) - 0.2, abs(o[4]) - 0.2) < 0.1 ? 0.12 : 0.34; for (let j = 0; j < 3; j++) c[j] = tone[j] * k; c[3] = 0.5; c[4] = 0; } });
  });
  // Below the buttons and above them the two sides part, and from the side one sees the inside of the far one.
  const facing = { ...lining(body, (s, t) => (t < 0.45 ? 0.003 : t < 0.9 ? 0.0012 : 0.0005), true), edgeAt: (c) => c === 0 || c === body.cols.length - 1, hole: (s, t) => { const x = min(s, 1 - s); return t < lap || x > (t < 0.22 ? 0.19 : t < 0.42 ? 0.25 : t < 0.5 ? 0.06 : t < 0.9 ? 0.13 : 1); } };
  return [body, facing, lapel, collar, ...buttons, shirt];
}

/** A band of cloth round the neck, that folds over at its top. `fall` lets it come down again outside, open in front with two points, as on a shirt. */
function neckband({ name = 'neckband', material, tone, inside, top, low, wide, fall = null, z = -0.018, rough = 0.86 }) {
  const gap = fall ? 0.05 : 0;
  // Along the profile: up inside, over the top, and down outside.
  const profile = (u, front) => {
    const [ty, ly] = [top + (front > 0 ? -0.018 : 0.004) * front * front, low - (fall ? 0.026 * max(0, front) ** 6 : 0) + (front > 0 ? -0.02 : 0.004) * front * front];
    if (u > 0.78) { const k = (u - 0.78) / 0.22; return [inside + 0.0015 * (1 - k) - 0.0075 * k * ramp(-front, -0.3, 0.6), mix(ty, ty - 0.009, k)]; }
    if (u > 0.6) { const k = (u - 0.6) / 0.18; return [mix(inside + 0.0062, inside + 0.0015, k), ty + 0.0022 * sin(k * PI)]; }
    const k = u / 0.6;
    return [mix(wide, inside + 0.0062, k ** 0.8), mix(ly, ty, k)];
  };
  return {
    name, material, zoom: 1.5, cage: 0.005, cols: fall ? [0, 0.018, 0.06, ...steps(22).slice(1, -1).map((x) => 0.06 + 0.88 * x), 0.94, 0.982, 1] : steps(26), rows: [0, 0.07, 0.24, 0.42, 0.6, 0.69, 0.78, 1],
    at: (s, t, fine, o) => {
      const turn = fall ? mix(gap * (1 + 2.4 * (1 - clip(t / 0.6))), TAU - gap * (1 + 2.4 * (1 - clip(t / 0.6))), s) : s * TAU;
      const front = cos(turn), edge = fall ? min(t / 0.6 * 0.05, min(s, 1 - s) * 0.4) : t * 0.08;
      const [r, y] = profile(t, front);
      const h = -0.0035 * (1 - ramp(t, 0, 0.07)) + (fine ? 0.00015 * weave(turn * 0.07, y, 1.6) + (t < 0.6 ? -0.0006 * bump(edge - 0.0055, 0.0009) + 0.0006 * bump(edge, 0.006) : 0) + 0.0008 * (noise(sin(turn) * 5, front * 5, t * 3) - 0.5) : 0) + (fall ? 0 : 0.0016 * (noise(sin(turn) * 3, front * 3, t * 4) - 0.5));
      o[0] = sin(turn) * (r + h); o[1] = y; o[2] = z + front * (r + h + (front > 0 ? 0.002 : 0.003)); o[3] = t; o[4] = turn; o[5] = edge;
    },
    paint: (o, s, t, c) => { const k = (1 - (t < 0.6 ? 0.16 * bump(o[5] - 0.0055, 0.0011) : 0)) * (1 - 0.45 * ramp(t, 0.78, 1)) * (0.98 + 0.04 * noise(o[4] * 9, t * 9, 4)); for (let i = 0; i < 3; i++) c[i] = tone[i] * k; c[3] = rough; c[4] = 0; },
    bones: (o, w) => { const up = ramp(o[1], 1.47, 1.525) * 0.5; w.neck = up; w.chest = 1 - up; },
  };
}

/** The cuff of the shirt, which comes a finger's breadth out of the sleeve. It ends before the wrist, and goes with the forearm alone, so no hand presses against it. */
function shirtCuff({ from = 0.0074, to = 0.056 } = {}) {
  const T = unit(sub(JOINT.forearm, JOINT.hand));
  const x = unit([-T[0] * T[2], -T[1] * T[2], 1 - T[2] * T[2]]), y = cross(T, x);
  return {
    name: 'cuff', material: 'shirt', zoom: 1.35, cage: 0.004, twin: true, cols: steps(14), rows: [0, 0.2, 0.52, 1], fold: 0.2,
    at: (s, t, fine, o) => {
      const inner = clip(1 - t / 0.2), e = mix(from, to, clip((t - 0.2) / 0.8)) + inner * 0.026;
      const a = s * TAU, front = cos(a), seam = abs(a - PI) * 0.034;
      const r = 0.0335 + 0.0078 * max(0, front) * (1 - ramp(e, 0.036, 0.12)) - 0.003 * ramp(inner, 0, 0.3) - 0.001 * ramp(e, from + 0.016, from + 0.05) + (fine ? 0.00015 * weave(a * 0.03, e, 1.6) - 0.0005 * bump(e - from - 0.0055, 0.0009) + 0.0007 * ramp(seam, 0.0002, 0.0014) * ramp(-seam, -0.03, -0.004) : 0);
      for (let k = 0; k < 3; k++) o[k] = JOINT.hand[k] + T[k] * e + (x[k] * front + y[k] * sin(a)) * r;
      // On the side of the body it is as flat as the sleeve round it.
      o[0] = max(o[0], 0.2142 + 0.002 * inner);
      o[5] = e; o[7] = inner;
    },
    paint: (o, s, t, c) => { for (let i = 0; i < 3; i++) c[i] = SHIRT[i] * (1 - 0.14 * bump(o[5] - from - 0.0055, 0.0011)) * (1 - 0.35 * o[7]); c[3] = 0.86; c[4] = 0; },
    bones: (o, w) => { w.forearmL = 1; },
  };
}

/** The bones of trousers, and of what hangs beside them: each leg moves its own side. The hem lies on the foot or its shoe, so it goes all the way with it. */
const legBones = (o, w) => {
  const y = o[1], s = o[0] < 0 ? 'R' : 'L';
  const thigh = ramp(-y, -0.985, -0.83), shin = ramp(-y, -0.56, -0.424), foot = ramp(-y, -0.21, -0.095);
  w.pelvis = 1 - thigh; w[`thigh${s}`] = thigh * (1 - shin); w[`shin${s}`] = thigh * shin * (1 - foot); w[`foot${s}`] = thigh * shin * foot;
};
/** The left leg of the trousers. Its top lies under the jacket, where the two legs meet. */
function trousers({ tone, seed, hem = 0.052, within = 0.205 }) {
  const [X, Z, wide, front, back] = [
    [[0.04, 0.0975], [0.49, 0.0955], [0.8, 0.095], [1.02, 0.09]], [[0.04, -0.008], [0.25, -0.012], [0.49, 0.003], [0.7, 0.004], [1.02, -0.002]],
    [[0.04, 0.0725], [0.2, 0.0695], [0.49, 0.0745], [0.7, 0.0815], [0.86, 0.087], [1.02, 0.085]], [[0.04, 0.0965], [0.2, 0.0805], [0.49, 0.079], [0.7, 0.089], [0.86, 0.0985], [1.02, 0.104]],
    [[0.04, 0.1195], [0.1, 0.1165], [0.2, 0.107], [0.36, 0.097], [0.49, 0.089], [0.7, 0.093], [0.86, 0.107], [1.02, 0.108]]].map((list) => curve(list));
  const lap = 0.045, TOP = 1.005;
  return {
    name: 'trouser', material: 'trousers', zoom: 0.95, cage: 0.01, twin: true, cols: steps(20), rows: [0, lap * 0.25, lap * 0.86, lap, ...steps(16).slice(1).map((r) => lap + (1 - lap) * r)], fold: lap, tip: 'first',
    /** The row of a height. */
    row: (y) => lap + ((1 - lap) * (y - hem)) / (TOP - hem),
    at: (s, t, fine, o) => {
      const a = s * TAU, dx = -cos(a), dz = sin(a);
      // The turned cloth goes up inside past the end of the leg and closes there to a point, so nobody looks up the trousers.
      const inner = clip(1 - t / lap), u = clip((t - lap) / (1 - lap)), up = min(1, inner / 0.75), over = clip((inner - 0.75) / 0.25);
      // The hem is a little higher over the foot than at the heel, where it falls behind the shoe.
      const y = mix(mix(hem + (dz > 0 ? 0.018 : 0.011) * dz, TOP, u) + up * within, hem + within + 0.015, over);
      const [cx, cz] = [X(y), Z(y)];
      let px = Math.sign(dx) * abs(dx) ** 0.95 * wide(y), pz = Math.sign(dz) * abs(dz) ** 0.95 * (dz > 0 ? front(y) : back(y));
      let r = hypot(px, pz);
      const [ux, uz] = [px / r, pz / r];
      // At the hips the two legs share one round shape.
      const k = ramp(y, 0.79, 0.93);
      if (k > 0) {
        const [A, B] = [mix(0.176, 0.165, ramp(y, 0.9, 1)), (uz > 0 ? 0.106 : 0.112)];
        const [qa, qb, qc] = [(ux / A) ** 2 + (uz / B) ** 2, (cx * ux) / A ** 2, (cx / A) ** 2 - 1];
        r = mix(r, (-qb + sqrt(max(0, qb * qb - qa * qc))) / qa, k);
      }
      // The pressed fold before and behind, some slack at the knee, and the break over the foot.
      const line = ramp(-abs(ux), -0.2, 0) * ramp(-y, -0.84, -0.7);
      let f = 0.0035 * line + 0.6 * crease(cx + ux * 0.1, y, uz * 0.1 + seed, 0.9);
      f += 0.003 * sin(y * 105 + 2.2 * ux + 5 * noise(ux * 1.6, uz * 1.6, y * 7 + seed)) * (0.5 + 0.5 * uz) * bump(y - 0.15, 0.11) + 0.0026 * sin(y * 70 - 3 * abs(ux)) * (0.5 - 0.5 * uz) * bump(y - 0.5, 0.13);
      if (fine) {
        f += 0.00012 * twill(a * 0.075, y) + 0.0014 * ramp(-abs(ux), -0.035, 0) * ramp(-y, -0.84, -0.7) - 0.0008 * bump(abs(uz) - 0.02, 0.018) * (1 - k);
        // Folds behind the knee and over the foot, slanting pulls at the hip, and the soft unevenness of worn wool.
        f += 0.0026 * (ridge(ux * 1.6 + y * 5, uz * 1.6, y * 22 + seed) - 0.6) * (bump(y - 0.5, 0.15) * (0.65 - 0.35 * uz) + 0.9 * bump(y - 0.15, 0.11));
        f += 0.0016 * (ridge(ux * 2.2 + y * 3, uz * 2.2 + seed, y * 4.5) - 0.6) * ramp(y, 0.52, 0.7) + 0.0009 * (ridge(ux * 3.4, uz * 3.4 + seed, y * 13) - 0.6);
        f += sewn(max(0, y - hem), a * 0.075, 0.034, 0.35);
      }
      o[8] = f;
      r += f - (0.006 + 0.002 * up) * ramp(up, 0, 0.3);
      const middle = mix(0.0035, -0.004, ramp(y, 0.86, 0.91));
      if (ux < 0) r = min(r, (cx - middle) / -ux);
      r *= 1 - over;
      o[0] = cx + ux * r; o[1] = y; o[2] = cz + uz * r; o[5] = a * 0.075; o[7] = inner;
    },
    paint: (o, s, t, c) => { worsted(c, tone, o, o[5], o[8] * 0.6); shadeBy(c, 1 - 0.6 * ramp(o[7], 0, 0.4)); },
    bones: legBones,
  };
}

/**
 * The four corners of the tallis katan that he wears under his shirt. Each cord comes out over the waist of the trousers, where it is held, and hangs
 * out under the jacket, two at each hip: one before and one behind.
 */
function atHips(trouser, { from = 0.892, turns = [0.45, 0.45], long }) {
  const faces = facesOf(trouser), t0 = trouser.row(from), list = [];
  for (const [i, back] of [false, true].entries()) {
    const s = 0.5 + (back ? 1 : -1) * (turns[i] / TAU), out = [cos(turns[i]), 0, (back ? -1 : 1) * sin(turns[i])], top = faces.place(s, t0), held = faces.bones(s, t0);
    // From inside the cloth it goes out over it, and then straight down past the widest place of the hip.
    let most = -0.0035;
    const way = steps(60).map((k) => {
      const y = from - k * long, on = trouser.row(max(0.06, y)), p = []; trouser.at(s, on, false, p);
      const far = dot(sub(p, top), out), free = mix(-0.0035, 0.0094, ramp(from - y, 0.004, 0.03));
      most = max(most, far + free);
      return [y - from, k === 0 ? -0.0035 : most];
    });
    const lie = curve([...way].reverse());
    for (const side of [1, -1]) {
      const move = [top[0] * side, top[1], top[2]], turned = Object.fromEntries(Object.entries(held).map(([n, x]) => [side < 0 ? n.replace(/L$/, 'R') : n, x]));
      list.push({
        move, turn: side * (back ? 2.2 : 0.4), bend: (y) => { const d = lie(min(0, y)); return [out[0] * side * d, 0, out[2] * d]; },
        // Held by the trousers above, then with the hem of the jacket for a part, and with the leg beside it further down.
        bones: (p) => { const leg = {}, coat = {}; legBones(p, leg); suitBones(p, coat); return blend(blend(leg, coat, 0.5 * bump(p[1] - 0.8, 0.06)), turned, ramp(p[1], from - 0.03, from - 0.006)); },
      });
    }
  }
  return list;
}

/** A kippah of dark cloth: six pieces with a seam between them, and a bound edge. It lies on the hair, a little towards the back, and its edge is drawn in to the hair all round. */
function kippah(face) {
  const C = [0, 0.03, -0.014], A = unit([0, cos(0.46), -sin(0.46)]), Z = cross([1, 0, 0], A);
  const RIM = 0.96, lap = 0.07;
  return {
    name: 'kippah', material: 'shirt', zoom: 2.75, cage: 0.006, even: true, cols: steps(24), rows: [0, lap, 0.13, 0.3, 0.48, 0.66, 0.84, 1], fold: lap,
    at: (s, t, fine, o) => {
      const turn = s * TAU, inner = clip(1 - t / lap), u = clip((t - lap) / (1 - lap));
      const b = RIM * (1 - u) - 0.03 * inner;
      const d = [0, 1, 2].map((i) => A[i] * cos(b) + ((i === 0 ? sin(turn) : 0) + Z[i] * cos(turn)) * sin(b));
      const seam = abs(((turn / TAU) * 6 + 0.5) % 1 - 0.5) * (TAU / 6) * sin(b) * 0.098;
      const edge = (RIM - b) * 0.098;
      let h = 0.0052 - 0.0025 * (1 - ramp(edge, 0, 0.012)) - 0.009 * ramp(inner, 0, 0.8) + 0.0012 * ramp(edge, 0, 0.004) * (1 - ramp(edge, 0.006, 0.0095));
      if (fine) h += -0.0009 * bump(seam, 0.0017) * ramp(edge, 0.008, 0.012) + 0.0004 * bump(seam - 0.003, 0.002) - 0.0006 * bump(edge - 0.009, 0.0012) + 0.0002 * weave(turn * 0.08, edge, 1.2) + 0.0009 * (noise(d[0] * 26, d[1] * 26, d[2] * 26) - 0.5);
      const r = reach(face.hull, C, d, 0.19) + h;
      for (let i = 0; i < 3; i++) o[i] = C[i] + d[i] * r + EYE[i];
      o[3] = seam; o[4] = edge; o[5] = weave(turn * 0.08, edge, 1.2); o[6] = cloud(d[0] * 16, d[1] * 16, d[2] * 16);
    },
    paint: (o, s, t, c) => { const k = (1 + 0.3 * o[5]) * (0.85 + 0.3 * o[6]) * (1 - 0.4 * bump(o[3], 0.002) * (o[4] > 0.009 ? 1 : 0)) * (o[4] < 0.008 ? 1.25 : 1); for (let i = 0; i < 3; i++) c[i] = KIPPAH[i] * k; c[3] = 0.9; c[4] = 0; },
    bones: (o, w) => { w.head = 1; },
  };
}



// ---- The dress of one who came up to the second House ----

/** Undyed flax for a sash: warmer than the tunic, with the threads running along it. */
const FLAX = hex(0xc9b48c), SLATE = hex(0x53617f);
const plain = (c, along, across) => { const m = abs(across - 0.5) * 2, k = 0.94 + 0.1 * noise(along * 90, across * 60, 2) - 0.22 * bump(m - 0.86, 0.035); for (let i = 0; i < 3; i++) c[i] = FLAX[i] * k; c[3] = 0.89; c[4] = 0; };
/** The sash is one long soft cloth, folded along its length. */
const softRelief = (across, along = 0) => 0.0011 * (ridge(across * 2.6 + 0.4 * noise(along * 9, 3), along * 3.5, 6) - 0.6) - 0.0004 * bump(abs(across - 0.5) * 2 - 0.86, 0.04);

/**
 * The outside of what somebody has on, as one meets it on the way out from the middle of the body: how far out it is at each turn and height, smoothed, and
 * the bones of the cloth there. What lies loosely over it takes both from here, so it goes with what is under it. Below the armpits the ways out are level.
 * Above, they fan out from one point up to the neck, so that the shoulders and the upper arms are met squarely.
 */
function around(patches, { low = 0.3, high = 1.492, nt = 96, nh = 86, Z = -0.008, KNEE = 1.22, wide = 1, closed = 0.9 } = {}) {
  const names = [], faces = [];
  const index = (n) => { let i = names.indexOf(n); if (i < 0) i = names.push(n) - 1; return i; };
  for (const patch of patches) {
    const { P, W, cols, rows } = facesOf(patch), nc = cols.length;
    for (const m of patch.twin ? [1, -1] : [1]) {
      const p = P.map((q) => [q[0] * m, q[1], q[2]]), w = W.map((x) => Object.entries(x).filter(([, k]) => k > 0).map(([n, k]) => [index(m < 0 ? n.replace(/[LR]$/, (q) => (q === 'L' ? 'R' : 'L')) : n), k]));
      for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < nc - 1; c++) if (!patch.hole?.((cols[c] + cols[c + 1]) / 2, (rows[r] + rows[r + 1]) / 2)) for (const f of corners(nc, r, c)) faces.push([...f.map((i) => p[i]), f.map((i) => w[i])]);
    }
  }
  const way = (turn, h) => { const e = max(0, h - KNEE) / 0.2; return [[0, min(h, KNEE), Z], [sin(turn) * cos(e), sin(e), cos(turn) * cos(e)]]; };
  const nb = names.length, cell = (i, j) => ((i + nt) % nt) * nh + min(nh - 1, max(0, j));
  let R = new Float64Array(nt * nh), B = new Float64Array(nt * nh * nb);
  for (let i = 0; i < nt; i++) for (let j = 0; j < nh; j++) {
    const [q, d] = way((i / nt) * TAU, mix(low, high, j / (nh - 1)));
    let best = 0, hit = null;
    for (const [a, b, c, w] of faces) {
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const px = d[1] * e2[2] - d[2] * e2[1], py = d[2] * e2[0] - d[0] * e2[2], pz = d[0] * e2[1] - d[1] * e2[0], det = e1[0] * px + e1[1] * py + e1[2] * pz;
      if (abs(det) < 1e-12) continue;
      const tx = q[0] - a[0], ty = q[1] - a[1], tz = q[2] - a[2], u = (tx * px + ty * py + tz * pz) / det;
      if (u < -1e-6 || u > 1.000001) continue;
      const qx = ty * e1[2] - tz * e1[1], qy = tz * e1[0] - tx * e1[2], qz = tx * e1[1] - ty * e1[0], v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
      if (v < -1e-6 || u + v > 1.000001) continue;
      const far = (e2[0] * qx + e2[1] * qy + e2[2] * qz) / det;
      if (far > best) { best = far; hit = [w, 1 - u - v, u, v]; }
    }
    if (!hit) {
      // Up here the way goes out through the opening for the neck. The cloth goes on as below it.
      if (j < nh * closed) throw new Error(`nothing is met at the turn ${i} and the height ${j}`);
      R[cell(i, j)] = R[cell(i, j - 1)]; for (let n = 0; n < nb; n++) B[cell(i, j) * nb + n] = B[cell(i, j - 1) * nb + n];
      continue;
    }
    R[cell(i, j)] = best;
    hit[0].forEach((list, k) => { for (const [n, x] of list) B[cell(i, j) * nb + n] += x * hit[k + 1]; });
  }
  const smooth = (A, k, times) => {
    for (let n = 0; n < times; n++) for (const [di, dj] of [[1, 0], [0, 1]]) { const C = new Float64Array(A.length); for (let i = 0; i < nt; i++) for (let j = 0; j < nh; j++) for (let c = 0; c < k; c++) C[cell(i, j) * k + c] = 0.5 * A[cell(i, j) * k + c] + 0.25 * (A[cell(i - di, j - dj) * k + c] + A[cell(i + di, j + dj) * k + c]); A = C; }
    return A;
  };
  // The farthest of the neighbours counts: a cloth lies on what stands out, and spans what lies between.
  // It goes with the bones of that neighbour too.
  const most = new Float64Array(R.length), its = new Float64Array(B.length);
  for (let i = 0; i < nt; i++) for (let j = 0; j < nh; j++) {
    let from = cell(i, j);
    // On the shoulders it lies close.
    if (mix(low, high, j / (nh - 1)) < 1.33 || abs(sin((i / nt) * TAU)) < 0.93) for (let a = -wide; a <= wide; a++) for (let b = -wide; b <= wide; b++) if (R[cell(i + a, j + b)] > R[from] + 1e-4) from = cell(i + a, j + b);
    most[cell(i, j)] = R[from]; its.set(B.subarray(from * nb, from * nb + nb), cell(i, j) * nb);
  }
  R = smooth(most, 1, 2); B = smooth(its, nb, 1);
  const weights = (x) => [(1 - x) ** 3 / 6, (3 * x ** 3 - 6 * x * x + 4) / 6, (-3 * x ** 3 + 3 * x * x + 3 * x + 1) / 6, x ** 3 / 6];
  const spread = (turn, h, each) => {
    const a = ((((turn / TAU) % 1) + 1) % 1) * nt, b = clip((h - low) / (high - low)) * (nh - 1), i = floor(a), j = floor(b), p = weights(a - i), q = weights(b - j);
    for (let m = 0; m < 4; m++) for (let n = 0; n < 4; n++) each(cell(i + m - 1, j + n - 1), p[m] * q[n]);
  };
  const far = (turn, h) => { let r = 0; spread(turn, h, (c, k) => { r += R[c] * k; }); return r; };
  return {
    far,
    /** The place `out` beyond the cloth. */
    at: (turn, h, out, o) => { const [q, d] = way(turn, h), r = far(turn, h) + out; for (let k = 0; k < 3; k++) o[k] = q[k] + d[k] * r; return o; },
    bones: (turn, h, w) => { const sum = new Float64Array(nb); spread(turn, h, (c, k) => { for (let n = 0; n < nb; n++) sum[n] += B[c * nb + n] * k; }); let all = 0; for (const x of sum) all += x; names.forEach((n, i) => { if (sum[i] > 1e-4) w[n] = sum[i] / all; }); return w; },
  };
}

/**
 * The tallis: one broad cloth of wool that lies on the back, the shoulders and the upper arms. Its two ends come forward over the chest, and it hangs down behind.
 * Its edges are woven and plain, without any fringe. It has four corners, two before and two behind, with the tzitzis (Bamidbar 15:38, Devarim 22:12). The
 * outer edges of the front ends come down straight, and turn into the hem in an arc of 14 mm. On each shoulder, close to the neck and out of sight, its inner side is sewn to
 * the tunic (`on`): there it touches the cloth and has its bones, so it goes with him in every move.
 */
function tallis({ over, on, tone = WOOL_WHITE, stripe = SLATE, hem = 0.632, behind = 0.645, long, seed = 3 }) {
  const env = around(over);
  const EDGE = 0.3, JOIN = 1.405, TOP = 1.474, GAP = 0.0145, ARC = 0.014, FAR = 0.165;
  const side = (turn) => (turn > PI ? TAU - turn : turn);
  /** The front edge leaves the neck free and comes together lower down. */
  const edge = (h) => EDGE + 0.62 * ramp(h, 1.32, TOP) ** 1.5;
  // The outer edge of the front ends goes up before the arm, which can so be lifted. That of the back comes forward over the outer side of the arm. Lower down it stays behind the arm, which swings back as he climbs, and the sleeve would come through the cloth.
  const outer = curve([[hem, 0.7], [1.24, 0.7], [1.33, 0.77], [1.38, 0.86], [JOIN, 0.95], [TOP, 1.15]]);
  const rear = curve([[hem, 2.27], [1.08, 2.35], [1.24, 2.47], [1.297, 2.32], [1.327, 2.08], [1.357, 1.79], [1.385, 1.5], [JOIN, 1.4], [TOP, 1.4]]);
  const place = (turn, h, rim, d, fine, o) => {
    const a = side(turn), z = turn > PI ? -1 : 1;
    // Long soft folds that run down from the shoulders, deeper towards the hem.
    const down = ramp(-h, -1.4, -0.8), wave = 0.5 + 0.5 * cos((PI - a) * 9.5 + z * 0.9 * ramp(PI - a, 0, 0.6) + 1.4 * noise(sin(turn) * 1.5, cos(turn) * 1.5, h * 1.3));
    let f = (0.0025 + 0.0055 * down) * wave * ramp(rim, 0, 0.03) + 0.012 * down;
    if (fine) {
      const [p, q] = [sin(turn), cos(turn)];
      f += 0.0042 * (0.4 + 0.6 * down) * (ridge(p * 8.5 + seed, q * 8.5, h * 0.9) - 0.6) + 0.0026 * (ridge(p * 3.4 + h * 2.4 * max(-1, min(1, p * 2.5)), q * 3.4 + seed, h * 3.1) - 0.6) + 0.0012 * (ridge(p * 6 + h * 5, q * 6 + seed, h * 15) - 0.58);
      f += sewn(max(0, rim), turn * 0.17 + h, 0.011, 0.55) + 0.00045 * weave(turn * 0.17, h, 0.7);
    }
    o[8] = f - 0.005;
    // On the shoulder joint it lies a little higher, for there the sleeve swells when the arm goes up.
    f += 0.022 * bump(a - 1.97, 0.72) * ramp(h, 1.2, 1.3) * ramp(-h, -1.46, -1.42);
    env.at(turn, h, GAP + f - 0.0032 * (1 - ramp(rim, 0, 0.012)), o);
    o[5] = d; o[6] = rim; o[9] = turn; o[10] = h;
  };
  const paint = (o, s, t, c) => {
    cloth(c, tone, o, o[8] * 0.7);
    // Bands of blue wool are woven in near each end: broad ones, with narrow lines beside them.
    const d = o[5] + 0.0006 * (noise(o[9] * 40, 3) - 0.5), thread = 0.86 + 0.24 * noise(o[9] * 190, floor(d * 900), 5);
    let blue = 0;
    // Their edges are a little softer than the corners of the sculpt lie apart, so that they run straight.
    for (const [a, b] of [[0.05, 0.0535], [0.058, 0.0615], [0.066, 0.083], [0.0875, 0.091], [0.0955, 0.099], [0.1035, 0.1205], [0.125, 0.1285], [0.133, 0.1365]]) blue = max(blue, ramp(d, a - 0.0008, a + 0.0008) * ramp(b + 0.0008 - d, 0, 0.0016));
    if (blue) for (let i = 0; i < 3; i++) c[i] = mix(c[i], stripe[i] * thread * (c[i] / tone[i]), blue);
  };
  const bones = (o, w) => { env.bones(o[9], o[10], w); };
  const front = [0, 0.2, 0.42, 0.64, 0.84, 1], over1 = steps(3), back = [0, 0.06, 0.13, 0.21, 0.31, 0.43, 0.57, 0.69, 0.79, 0.87, 0.94, 1];
  // The columns of the yoke: those of the one front end, over the shoulder, those of the back, over the other shoulder, and those of the other front end.
  const cut = [0, 0.18, 0.28, 0.72, 0.82, 1], flip1 = front.map((u) => 1 - u).reverse();
  const columns = [...front.map((u) => [0, u]), ...over1.slice(1).map((u) => [1, u]), ...back.slice(1).map((u) => [2, u]), ...over1.slice(1).map((u) => [3, u]), ...flip1.slice(1).map((u) => [4, u])].map(([k, u]) => mix(cut[k], cut[k + 1], u));
  const yoke = {
    name: 'yoke', material: 'mantle', zoom: 0.84, cage: 0.012, cols: columns, rows: steps(4), paint, bones,
    at: (s, t, fine, o) => {
      const h = mix(JOIN, TOP, t), [e, a, b] = [edge(h), outer(h), rear(h)], c = min(s, 1 - s);
      let turn, free = h - JOIN;
      if (c <= cut[1]) { const u = c / cut[1]; turn = mix(e, a, u); free = hypot(free, (1 - u) * (a - e) * FAR); }
      else if (c <= cut[2]) turn = mix(a, b, (c - cut[1]) / (cut[2] - cut[1]));
      else { const u = (c - cut[2]) / (cut[3] - cut[2]); turn = mix(b, TAU - b, u); free = hypot(free, u * (TAU - 2 * b) * FAR); }
      place(s > 0.5 ? TAU - turn : turn, h, min((turn - e) * FAR, TOP - h, free), 1, fine, o);
    },
  };
  // The rows are closer where the edges turn over the shoulder.
  const rowsOf = (low) => [...steps(8).map((t) => mix(low, 1.24, t)), 1.285, 1.325, 1.365, JOIN].map((h) => (h - low) / (JOIN - low));
  const ends = [1, -1].map((z) => ({
    name: z > 0 ? 'endOfTallisL' : 'endOfTallisR', material: 'mantle', zoom: 1.05, cage: 0.012, cols: z > 0 ? front : flip1, rows: rowsOf(hem), paint, bones,
    at: (s, t, fine, o) => {
      const u = z > 0 ? s : 1 - s, x = clip((u - 0.84) / 0.16), h0 = mix(hem, JOIN, t), h = h0 + ARC * (1 - sqrt(1 - x * x)) * (1 - ramp(t, 0, 0.35)), [e, a] = [edge(h), outer(h)], turn = mix(e, a, u);
      place(z > 0 ? turn : TAU - turn, h, min(u * (a - e) * FAR, (1 - u) * (a - e) * FAR, h0 - hem), h - hem, fine, o);
    },
  }));
  const behindHim = {
    name: 'backOfTallis', material: 'mantle', zoom: 0.82, cage: 0.012, cols: back, rows: rowsOf(behind), paint, bones,
    at: (s, t, fine, o) => { const h = mix(behind, JOIN, t), b = rear(h), w = (TAU - 2 * b) * FAR; place(mix(b, TAU - b, s), h, min(s * w, (1 - s) * w, h - behind), h - behind, fine, o); },
  };
  /** The inner side of a piece. All round it ends in the edge of the outer side, so no slit is left between the two. */
  const inside = (part) => ({ ...lining(part, 0.0042, true), edgeAt: (c, r) => c === 0 || c === part.cols.length - 1 || r === 0 });
  // Each cord comes out of the hem at its corner and hangs down before the tunic, as far out as the tunic is at its widest above.
  const places = [[mix(EDGE, outer(hem), 0.2), hem], [TAU - mix(EDGE, outer(hem), 0.2), hem], [mix(rear(behind), TAU - rear(behind), 0.04), behind], [mix(rear(behind), TAU - rear(behind), 0.96), behind]].map(([turn, h0]) => {
    const IN = 0.016, s = h0 === hem ? (turn > PI ? 0.8 : 0.2) : (turn > PI ? 0.96 : 0.04), t = IN / (JOIN - h0), faces = facesOf(h0 === hem ? ends[turn > PI ? 1 : 0] : behindHim), top = faces.place(s, t), held = faces.bones(s, t);
    const out = [sin(turn), 0, cos(turn)], r0 = env.far(turn, h0 + IN), start = hypot(top[0], top[2] + 0.008) - r0 - 0.0018;
    let most = 0;
    const way = steps(50).map((k) => { const y = h0 + IN - k * long; most = max(most, env.far(turn, y) - r0 + mix(start, 0.026, ramp(h0 - y, 0, 0.12)) - start); return [y - h0 - IN, most]; });
    const lie = curve([...way].reverse());
    return { move: [out[0] * (r0 + start), h0 + IN, out[2] * (r0 + start) - 0.008], turn, bend: (y) => { const d = lie(min(0, y)); return [out[0] * d, 0, out[2] * d]; }, bones: (p) => blend(env.bones(turn, min(h0 + IN, p[1]), {}), held, ramp(p[1], h0 - 0.06, h0 + 0.006)) };
  });
  // The seam: these corners of the inner side go down to the tunic, and DEEP into it, so that they also reach it where the flat faces of a lighter mesh lie lower.
  const DEEP = 0.0025, held = facesOf(on), sewnAt = new Map(), P = [], N = [], Q = [];
  for (const s of columns.filter((x) => { const c = min(x, 1 - x); return c > cut[1] + 1e-6 && c < cut[2] - 1e-6; })) for (const t of [0.5, 0.75]) {
    yoke.at(s, t, false, P); yoke.at(min(1, s + 0.004), t, false, N); yoke.at(s, t + 0.004, false, Q);
    let down = unit(cross(sub(N, P), sub(Q, P))); if (down[1] > 0) down = down.map((x) => -x);
    let best = null;
    const nc = held.cols.length;
    for (let r = 0; r < held.rows.length - 1; r++) for (let c = 0; c < nc - 1; c++) for (const f of corners(nc, r, c)) {
      const [a, b, d] = f.map((i) => held.P[i]), [e1, e2, to] = [sub(b, a), sub(d, a), sub(P, a)], h = cross(down, e2), det = dot(e1, h);
      if (abs(det) < 1e-12) continue;
      const q = cross(to, e1), u = dot(to, h) / det, v = dot(down, q) / det, far = dot(e2, q) / det;
      if (u < -1e-6 || v < -1e-6 || u + v > 1.000001 || far < 0 || (best && far > best.far)) continue;
      const w = {}; f.forEach((i, k) => { for (const name in held.W[i]) w[name] = (w[name] ?? 0) + held.W[i][name] * [1 - u - v, u, v][k]; });
      best = { far, w };
    }
    if (!best || best.far > 0.06) throw new Error(`no tunic under the shoulder of the tallis at ${P.slice(0, 3)}`);
    sewnAt.set(`${s},${t}`, best);
  }
  const sewnYoke = { ...lining(yoke, (s, t) => { const one = sewnAt.get(`${s},${t}`); return one ? one.far + DEEP : 0.0042; }, true), edgeAt: (c, r) => { const x = min(columns[c], 1 - columns[c]); return x === 0 || r === 4 || (r === 0 && x > cut[1] - 1e-6 && x < cut[2] + 1e-6); }, bones: (o, w, s, t) => { const one = sewnAt.get(`${s},${t}`); if (one) Object.assign(w, one.w); else bones(o, w); } };
  return { parts: [yoke, sewnYoke, behindHim, inside(behindHim), ...ends.flatMap((p) => [p, inside(p)])], places };
}


// ---- The dress of a woman who came up to the second House ----

/**
 * The headwrap: one long cloth of linen that goes from the forehead over the crown and the ears, down behind the head, and under the chin round the throat.
 * It covers all of the hair and the neck, and leaves the face free. Its edge is turned in and lies on the skin all round, so nobody looks under it. Under
 * it, across the forehead, a narrow band of darker linen shows.
 *
 * It is laid as a hose: rings that begin round the face, turn about a line under the chin, and end level round the neck.
 */
function headwrap(face, { tone, band, seed = 5, cols = 30 }) {
  const Q = [-0.135, 0.053], HINGE = 0.012, lap = 0.05, turned = 0.86, END = 0.02, DOWN = 0.032, OVER = 0.0024, STANDS = 0.0034;
  const middle = curve([[-0.3, 0.128], [0, 0.128], [0.8, 0.1], [PI / 2, 0.078]]);
  // The cloth does not follow the skull. It falls straight from the back of the head, and passes over the ears and the jaw without a mark of them.
  const shell = (x, y, z) => {
    const a = abs(x);
    const fall = smin(egg(x, y, z, 0, 0.034, -0.016, 0.08, 0.0945, 0.102), bar(x, y, z, 0, 0.02, -0.074, 0, -0.088, -0.079, 0.045, 0.041), 0.05);
    return smin(smin(face.hull(x, y, z), fall, 0.012), bar(a, y, z, 0.05, 0.022, -0.012, 0.041, -0.078, -0.002, 0.0365, 0.0305), 0.03);
  };
  // The hollow of the temple is bridged, so that the edge runs in one even line.
  const brow = (x, y, z) => smin(face.hull(x, y, z), bar(abs(x), y, z, 0.0585, 0.05, 0.034, 0.0635, -0.012, 0.018, 0.0075, 0.0075), 0.014);
  const N = 180, wrapAt = (list, i) => list[(i + 2 * N) % N], each = (f) => steps(N).slice(1).map((k) => f((k - 0.5) * TAU));
  const over = (list, w, f) => list.map((_, i) => f(...steps(2 * w).map((k) => wrapAt(list, i - w + round(k * 2 * w))))), mean = (...list) => list.reduce((sum, x) => sum + x, 0) / list.length;
  const read = (list) => (psi) => { const k = (psi / TAU + 0.5) * N - 1, i = floor(k); return mix(wrapAt(list, i), wrapAt(list, i + 1), k - i); };
  const ring = (psi, a) => { const m = middle(a), up = cos(psi); return [[0, Q[0] + cos(a) * m, Q[1] - sin(a) * m], [sin(psi), up * cos(a), -up * sin(a)]]; };
  // How far each ring has turned where the cloth begins. Seen from the front, the edge goes over the forehead in one even arch.
  const opening = read(over(each((psi) => {
    const up = cos(psi), side = mix(-0.02, -0.12, ramp(up, 0.1, 0.8)), w = ramp(up, 0.3, 0.62);
    if (!w) return side;
    let [low, high] = [-0.55, 0.1];
    for (let k = 0; k < 18; k++) { const a = (low + high) / 2, [c, d] = ring(psi, a), far = reach(brow, c, d, 0.19), x = abs(d[0] * far), y = c[1] + d[1] * far; if ((x / 0.0665) ** 2.3 + max(0, (y + 0.012) / 0.066) ** 2.3 < 1) low = a; else high = a; }
    return mix(side, low, w);
  }), 3, mean));
  // The edge goes in an even line also past the hollows beside the eyes: what is less than 20 degrees wide is filled by half.
  const bare = each((psi) => reach(brow, ...ring(psi, opening(psi)), 0.19));
  const hollow = read(over(over(over(bare, 10, max), 10, min), 6, mean).map((x, i) => 0.5 * max(0, x - bare[i])));
  const lay = (s, t, fine, o) => {
    const psi = (s - 0.5) * TAU, up = cos(psi), across = sin(psi), top = ramp(up, 0.2, 0.95);
    const inner = clip(1 - t / lap), u = clip((t - lap) / (turned - lap)), low = clip((t - turned) / (1 - turned));
    // `strip` is the way over the cloth from its edge. The under-band shows across the forehead as a sickle, and the wrap begins at `edge`.
    const first = opening(psi), edge = mix(0.0045, 0.037, top) * (1 + 0.12 * sin(psi * 1.5 + 1)), whole = (PI / 2 - first) * 0.19 + 0.5 * top * 0.0775;
    const strip = u < 0.055 ? (u / 0.055) * (edge - 0.0012) : u < 0.09 ? mix(edge - 0.0012, edge + 0.003, (u - 0.055) / 0.035) : mix(edge + 0.003, whole, (u - 0.09) / 0.91);
    // The forehead leans back from the line about which the rings turn, so there the same turn is twice as long a way.
    const q = clip((strip - 0.045) / 0.065), slow = min(strip, 0.045) + 0.065 * (q - q ** 3 + q ** 4 / 2);
    // The sculpted cloth goes a little farther over the face than the light mesh, whose edge runs straight from corner to corner: so there is cloth under all of it.
    const a = first + (strip - 0.5 * top * slow - (fine ? OVER * (1 - ramp(strip, 0, 0.02)) : 0)) / 0.19;
    const [ca, sa] = [cos(a), sin(a)], m = middle(a), y0 = Q[0] - END * low;
    const c = [0, y0 + ca * m, Q[1] - sa * m], d = [across, up * ca, -up * sa];
    const over = ramp(strip - edge, -0.0012, 0.003), out = over * (1 - 0.7 * low);
    let far = mix(reach(brow, c, d, 0.19) + hollow(psi) * (1 - ramp(strip, 0.006, 0.03)), reach(shell, c, d, 0.24), ramp(strip - edge, -0.002, 0.022));
    far += 0.0026 + 0.0048 * out;
    // Over the forehead and the temples the cloth stands off square to the skin, because there the ring meets it at a slant.
    const near = ramp(up, -0.15, 0.35) * (1 - ramp(strip - edge, 0, 0.03)), square = near > 0 ? gradient(brow, [0, 1, 2].map((k) => c[k] + d[k] * far), 0.004) : null;
    let lane = 0;
    if (fine) {
      // Soft folds run round the face, from the crown down the sides, and come together under the chin.
      const way = a * 3.6 + 0.6 * noise(across * 1.4 + seed, up * 1.4, a * 1.2) + 0.25 * noise(across * 3 + seed, up * 3, 7), f = way - floor(way);
      lane = (1 - abs(2 * f - 1) ** 2.2 - 0.62) * ramp(strip - edge, 0.004, 0.035) * mix(0.55, 1, ramp(-up, -0.8, 0.2));
      far += 0.0044 * lane + 0.0018 * (ridge(across * 2.6 + seed, up * 2.6, a * 9) - 0.6) * over + 0.0008 * (ridge(across * 6, up * 6 + seed, a * 18) - 0.6) + 0.00035 * weave(psi * 0.09, a * 0.11, 0.8);
      far += (0.0007 * bump(strip - edge - 0.0062, 0.0028) - 0.0005 * bump(strip - edge - 0.0105, 0.0012)) * over - 0.0004 * bump(strip - 0.0065, 0.0012) * top;
      // The band is wound tightly: narrow folds lie across it.
      const wound = strip * 150 + 0.7 * sin(psi * 2.3 + seed) + 1.4 * noise(psi * 1.6, strip * 30, seed), g = wound - floor(wound);
      far += (1 - over) * top * (0.0011 * (abs(2 * g - 1) ** 0.6 - 0.6) + 0.0005 * weave(psi * 0.12, strip, 0.6));
    }
    // Under the chin the rings do not come nearer to the line about which they turn.
    if (up < 0) { const most = (m - HINGE) / -up; far = min(far, most) - 0.25 * max(0, 0.006 - abs(most - far)) ** 2 / 0.006; }
    for (let k = 0; k < 3; k++) o[k] = EYE[k] + c[k] + d[k] * far + (square ? square[k] * STANDS * near : 0);
    // Below the throat it goes on down, inside the neck of the gown.
    o[1] -= DOWN * low;
    o[3] = strip - edge; o[4] = top; o[5] = psi; o[7] = inner; o[8] = 0.0044 * lane;
  };
  // The edge is turned in square to the skin and goes on under the cloth, so it is thin from every side.
  const [E, F] = [[], []];
  const at = (s, t, fine, o) => {
    lay(s, max(t, lap), fine, o);
    if (t >= lap) return;
    const inner = 1 - t / lap;
    lay(s, lap, false, E); lay(s, lap + 0.006, false, F);
    const p = [E[0] - EYE[0], E[1] - EYE[1], E[2] - EYE[2]], n = gradient(brow, p, 0.004), on = sub(F, E), along = unit(add(on, n, -dot(on, n))), deep = 0.0135 * ramp(inner, 0, 0.45), back = 0.018 * inner ** 1.5;
    for (let k = 0; k < 3; k++) o[k] += along[k] * back - n[k] * deep;
    o[7] = inner;
  };
  return {
    name: 'headwrap', material: 'scarf', zoom: 2.85, cage: 0.008, even: true, favour: { rows: (t) => (t < lap ? 0.4 : t < 0.095 ? 2.4 : 1) }, cols: steps(cols), fold: lap,
    rows: [0, lap, ...[0.01, 0.032, 0.055, 0.09, 0.15, 0.22, 0.3, 0.39, 0.48, 0.57, 0.66, 0.75, 0.84, 0.92, 1].map((u) => mix(lap, turned, u)), 1],
    at,
    paint: (o, s, t, c) => {
      cloth(c, tone, o, o[8] * 0.8);
      const below = ramp(-o[3], -0.0006, 0.0006) * o[4];
      if (below > 0) { const g = 0.86 + 0.28 * noise(o[5] * 60, o[3] * 700, 5) * noise(o[5] * 7, o[3] * 260, 2) + 0.12 * noise(o[5] * 300, o[3] * 120, 9); for (let i = 0; i < 3; i++) c[i] = mix(c[i], band[i] * g, below * 0.95); }
      shadeBy(c, (1 - 0.12 * ramp(o[7], 0, 0.5)) * (1 - 0.42 * bump(o[3] + 0.0006, 0.004) * ramp(-o[3], -0.0004, 0.0004)));
    },
    bones: (o, w) => face.bones(o, w),
  };
}

/**
 * A small shawl of the same linen. It goes round the neck in soft rolls and closes on the headwrap under the jaw. Its foot lies on the gown all round: it has
 * the columns and the bones of the flat faces there, so nothing opens between the two when she bends.
 */
function neckShawl({ over, wrap, tone, seed = 9 }) {
  const neck = around([wrap], { low: 1.478, high: 1.56, nt: 72, nh: 25, Z: -0.018, KNEE: 9, wide: 0, closed: 0.4 }), lap = 0.06, LIES = 0.0042, RIM = 0.0019, UP = 0.0145;
  const foot = (turn, up) => over.row(min(1.443, 1.4365 - 0.027 * max(0, cos(turn)) ** 2 - 0.002 * max(0, -cos(turn)) ** 2 + 0.009 * ramp(abs(sin(turn)), 0.4, 0.95) + up));
  const on = (s, turn, up, out, o) => { const p = over.faces.place(s, foot(turn, up)), a = 0.55; o[0] = p[0] + sin(turn) * out * cos(a); o[1] = p[1] + out * sin(a); o[2] = p[2] + cos(turn) * out * cos(a); return o; };
  const A = [0, 0, 0];
  return {
    name: 'neckShawl', material: 'mantle', zoom: 1.6, cage: 0.012, even: true, cols: over.faces.cols, rows: [0, lap, ...[0.05, 0.12, 0.22, 0.32, 0.42, 0.52, 0.62, 0.72, 0.82, 0.91, 1].map((u) => mix(lap, 1, u))], fold: lap,
    at: (s, t, fine, o) => {
      const turn = (s - 0.5) * TAU, c = cos(turn), n = sin(turn), inner = clip(1 - t / lap), u = clip((t - lap) / (1 - lap));
      // From the gown up and in to the headwrap, on a curve that stands out over its foot.
      on(s, turn, 0, LIES, A);
      // The gown is not round, so the foot does not lie straight out from the neck. Higher up the cloth goes round the neck evenly.
      const bow = Math.atan2(sin(Math.atan2(A[0], A[2] + 0.018) - turn), cos(Math.atan2(A[0], A[2] + 0.018) - turn)) * (1 - ramp(u, 0.05, 0.8)), r0 = hypot(A[0], A[2] + 0.018), y0 = A[1], y1 = 1.54 - 0.036 * max(0, c) ** 1.5 - 0.004 * n, r1 = neck.far(turn, y1) - mix(0.004, 0.0015, ramp(c, 0.3, 0.8));
      const [cr, cy] = [max(r0, r1) + 0.012, mix(y0, y1, 0.5)], k = 1 - u;
      const r = k * k * r0 + 2 * k * u * cr + u * u * r1, y = k * k * y0 + 2 * k * u * cy + u * u * y1;
      let [nr, ny] = [2 * k * (cy - y0) + 2 * u * (y1 - cy), -(2 * k * (cr - r0) + 2 * u * (r1 - cr))];
      const l = hypot(nr, ny); nr /= l; ny /= l;
      // Three turns of cloth, one over the other. They climb as they go round, so each runs into the next.
      const x = u * 2.7 + turn / TAU + 0.16 * sin(turn * 2 + seed) + 0.1 * sin(turn * 3 + 1), wind = abs(sin(PI * x)) ** 0.75, held = ramp(u, 0, 0.14) * ramp(-u, -0.98, -0.82) * mix(0.62, 1, ramp(u, 0.12, 0.42));
      let f = held * 0.0115 * (wind - 0.5);
      if (fine) f += (0.12 + 0.88 * held) * (0.0036 * (ridge(x * 1.6 + 0.4 * n, n * 1.8 + seed, c * 1.8) - 0.6) + 0.0016 * (ridge(n * 6 + seed, c * 6, x * 5) - 0.6)) + 0.0004 * weave(turn * 0.1, y, 0.8);
      let [R, Y] = [r + nr * f, y + ny * f];
      // Its edge is turned under, and ends a little above the gown.
      o[0] = sin(turn + bow) * R; o[1] = Y; o[2] = -0.018 + cos(turn + bow) * R;
      if (inner > 0) { on(s, turn, UP * inner, mix(LIES, RIM, ramp(inner, 0, 0.5)), A); const q = ramp(inner, 0, 0.3); for (let k = 0; k < 3; k++) o[k] = mix(o[k], A[k], q); }
      o[5] = u; o[7] = inner; o[8] = held * (wind - 0.8) * 0.01; o[9] = s; o[10] = foot(turn, UP * inner);
    },
    paint: (o, s, t, c) => { cloth(c, tone, o, o[8] * 0.7); shadeBy(c, (1 - 0.3 * ramp(o[7], 0, 0.6)) * (1 - 0.35 * ramp(o[5], 0.88, 1))); },
    bones: (o, w) => { Object.assign(w, over.faces.bones(o[9], o[10])); const up = ramp(o[1], 1.475, 1.535) * 0.6; for (const n in w) w[n] *= 1 - up; w.neck = (w.neck ?? 0) + up; },
  };
}

/**
 * The inside of a gown: a dark lining from the edge of the hem up to above the knees, closed there. The cloth of the gown is drawn from outside only, so an eye near the ground
 * would look through it from within, up to the neck and the chin. This is what it sees instead. It ends in one single corner. The app hangs each corner of a robe on the
 * points round it that are nearest to it by its own place: many corners in one place would be pulled apart there, and one cannot be. No knee reaches it on the highest step of the road.
 * However one walks, it stays inside the gown, because it is the same mesh a little further in: each of its corners lies `gap` inside a corner of the gown, at the same height
 * and on the same bones, and each quad is cut along the same slant. A lining with rows of its own came through the cloth wherever that bent between two of them.
 * It has the pleats as well, for on a stair they give way, and a lining without them would be drawn out. It has all rows of the gown up to the height `to`. `behind` is how much
 * further in than `gap` it lies at the back above the knees, where a tallis hangs on the gown: a look through the tallis finds no second cloth close to it.
 */
function innerSide(gown, { to, gap, behind = 0 }) {
  const { P, cols, bones } = gown.faces, nc = cols.length, { rows: lines, slant } = gown.patch, rows = lines.filter((t) => t < gown.row(to) + 1e-6).length, top = 1 / 1.25;
  const rings = lines.slice(0, rows).map((t, r) => cols.map((s, j) => { const p = P[r * nc + j]; return r ? further(p, gown.out(s, t), gap + behind * ramp(cos(s * TAU), 0.55, 0.85) * ramp(p[1], 0.5, 0.64)) : p; }));
  const middle = {}, ring = cols.slice(1).map((s) => bones(s, lines[rows - 1]));
  for (const w of ring) for (const n in w) middle[n] = (middle[n] ?? 0) + w[n] / ring.length;
  return {
    name: 'innerSide', noSlits: 1, material: 'cloth', zoom: 0.3, cage: 0.02, inward: true, tip: 'last', cols, rows: [...rings.map((_, r) => (r / (rows - 1)) * top), 1],
    slant: (r, c) => r < rows - 1 && Boolean(slant?.(r, c)),
    at: (s, t, fine, o) => {
      const k = min(1, t / top) * (rows - 1), i = min(rows - 2, floor(k)), on = clip((t - top) / (1 - top));
      let j = 0; while (j < nc - 2 && cols[j + 1] <= s + 1e-9) j++;
      const f = clip((s - cols[j]) / (cols[j + 1] - cols[j])), p = lerp3(lerp3(rings[i][j], rings[i][j + 1], f), lerp3(rings[i + 1][j], rings[i + 1][j + 1], f), k - i);
      o[0] = p[0] * (1 - on); o[1] = mix(p[1], to + 0.03, on); o[2] = p[2] * (1 - on); o[9] = s; o[10] = k; o[11] = on;
    },
    // Near the hem it is the cloth of the gown itself, turned in.
    paint: (o, s, t, c) => { const k = ramp(o[10], 0.35, 1.2); for (let i = 0; i < 3; i++) c[i] = mix(UNDYED[i] * 0.5, DARK[i], k); c[3] = mix(0.89, 0.95, k); c[4] = 0; },
    bones: (o, w) => { const i = min(rows - 2, floor(o[10])); Object.assign(w, blend(blend(bones(o[9], lines[i]), bones(o[9], lines[i + 1]), o[10] - i), middle, o[11])); },
  };
}

/** The same garment on his right arm. It is cut for itself, with a picture of its own, so its folds are not those of the left one in a mirror. */
const onTheRight = (part) => ({
  ...part, name: `${part.name}R`, twin: false,
  at: (s, t, fine, o) => { part.at(s, t, fine, o); o[0] = -o[0]; },
  bones: (o, w, s, t) => { const own = {}; o[0] = -o[0]; part.bones(o, own, s, t); o[0] = -o[0]; for (const n in own) w[n.replace(/[LR]$/, (q) => (q === 'L' ? 'R' : 'L'))] = own[n]; },
});

const flip = (p) => [-p[0], p[1], p[2]];
const at0 = (x, y, z) => [x, EYE[1] + y, EYE[2] + z];
const sidelocks = (seed, down) => [1, -1].map((s) => ({ from: at0(s * 0.0752, 0.02, 0.013), to: at0(s * 0.0715, down, 0.0195), wide: 0.0078, flat: 0.4, sweep: 0.0024 * s, seed: seed + s }));

/** Finer lines at the eyes, the nose and the mouth. */
const HEAD_COLS = [0, 0.03, 0.066, 0.108, 0.156, 0.208, 0.258, 0.302, 0.338, 0.367, 0.392, 0.414, 0.433, 0.451, 0.468, 0.484, 0.5].flatMap((x) => (x === 0.5 ? [x] : [x, 1 - x])).sort((a, b) => a - b);
const HEAD_ROWS = [0, 0.04, 0.08, 0.12, 0.16, TE, 0.25, 0.3, 0.345, 0.385, T0, 0.452, 0.482, 0.512, 0.54, 0.57, 0.6, 0.63, 0.66, 0.69, 0.717, 0.744, 0.772, 0.802, 0.835, 0.87, 1];


/** The forehead goes on up under a turban or a headwrap, past the edge of it. */
const COVERED_ROWS = [...HEAD_ROWS.slice(0, -1), 0.9, 0.935, 1];
/** The rows of a head whose crown is seen, for no cloth covers it. */
const CROWN_ROWS = [...HEAD_ROWS.slice(0, -1), 0.9, 0.925, 0.948, 0.968, 0.985, 1];

function figure(kind) {
  armsOut(0);
  if (kind === 'pilgrim_man') {
    const face = { ...head({ hair: [0x1d1510, 0x281c14, 0x150f0b, 0x33251a], skin: 0xbd8860, iris: 0x3d2817, lipTone: 0x9c5846, beard: { length: 0.006, width: 1, curl: 0.62 }, curl: 1, locks: 1, low: -0.215, browHair: 1.1, brow: 1.04, nose: 1.06, cheek: 1.04, age: 0.3, seed: 12 }), cols: HEAD_COLS, rows: COVERED_ROWS };
    const folds = { n: 11, top: 1.1, deep: 0.03, seed: 4.6 }, pleats = { from: 0.45, to: 0.7, top: 0.73, whole: 0.52, deep: 0.032, room: 0.012 };
    // The tunic has a slit at the neck, which is closed, with a sewn edge.
    const slit = (turn, y) => (cos(turn) > 0 ? ramp(y, 1.385, 1.39) * ramp(-y, -1.48, -1.47) : 0), beside = (o) => abs(o[0] + 0.001 * sin(o[1] * 70));
    // Below the belt it is a full skirt, as one needs who goes up steps a cubit deep: at the knees it has nearly the width of its hem.
    const FULL = [...BELTED.slice(0, 12), [0.75, 0.75, 0.75, 0.18, 0.2, 0.192, 0, 0.88], [0.617, 0.617, 0.617, 0.199, 0.241, 0.228, 0.002, 0.82], [0.49, 0.49, 0.49, 0.253, 0.299, 0.258, 0.004, 0.8], [0.2, 0.2, 0.2, 0.287, 0.294, 0.279, 0.005, 0.8]];
    const gown = robe({
      form: loft(FULL, 0.066), folds, pleats, belt: 1.1, girdle: [1.068, 1.132], tuck: 0.004, tone: UNDYED, cols: columnsRound(46), seed: 6, turnUp: 0,
      rows: [0.21, 0.355, 0.49, 0.617, 0.72, 0.81, 0.9, 0.97, 1.03, 1.06, 1.14, 1.19, 1.25, 1.31, 1.37, 1.41, 1.445, 1.468],
      relief: (turn, y, o) => slit(turn, y) * (0.0009 * ramp(-beside(o), -0.0105, -0.009) - 0.0026 * bump(beside(o), 0.0022) - 0.0006 * bump(beside(o) - 0.0092, 0.0011)),
      trim: (o, turn, c) => { const k = slit(turn, o[1]); if (k) shadeBy(c, 1 - k * (0.55 * bump(beside(o), 0.0018) + 0.2 * bump(beside(o) - 0.0092, 0.0011))); },
    });
    const knotX = 0.012, knotTurn = 0.075, centre = gown.form.off(knotTurn, gown.form.level(1.1), 0.02, []);
    const belt = sash({ over: gown, edge: [() => -0.0008, () => -0.0008], thick: 0.0034, pattern: plain, relief: softRelief, zoom: 1.2, laps: [[0.5, 0.5, 0, 0], [0.43, 0.38, 0.12, knotTurn + PI], [0.56, 0.38, 0.12, knotTurn]] });
    const endL = hanging({ name: 'endL', over: gown, on: [gown.patch, belt], x: knotX - 0.016, wide: 0.036, from: 1.09, to: 0.615, pattern: plain, zoom: 1.2, fringe: 0, free: 0.009, slant: -0.01, seed: 4 });
    const endR = hanging({ name: 'endR', over: gown, on: [gown.patch, belt, endL], x: knotX + 0.012, wide: 0.036, from: 1.09, to: 0.665, pattern: plain, zoom: 1.2, fringe: 0, free: 0.009, slant: 0.014, seed: 7 });
    // Behind, each end is one flat piece from edge to edge, so it is closed all round.
    const behind = (end) => ({ ...end, name: `${end.name}Behind`, zoom: 0.5, cols: [0, 1], inward: true, cage: 0.003 });
    const arm = sleeve({ tone: UNDYED, cap: 0.0085, seed: 8, shut: 0.085, beside: [[1.1, 0.193], [1.16, 0.2], [1.212, 0.2], [1.252, 0.14]] });
    // The shade in the pleats does not end in slits. The slit at the neck stays.
    gown.patch.noSlits = 0.6;
    const shawl = tallis({ over: [gown.patch, belt, arm], on: gown.patch, long: 0.312 });
    return {
      kind, tall: 1.74, tones: { cloth: hex(0xd8c8a6), mantle: hex(0xf0e8d8) }, parts: [face, ear(face), ...tufts(sidelocks(20, -0.05), face), ...hand(face), ...foot(face), gown.patch, innerSide(gown, { to: 0.81, gap: 0.006, behind: 0.02 }), arm, belt, endL, endR, behind(endL), behind(endR),
        pebble({
          name: 'knot', centre, radii: [0.021, 0.03, 0.013], turn: knotTurn, tilt: 0.28, cols: 9, rows: 6, zoom: 1.4,
          relief: (l) => { const a = l[1] * 1.5 + 0.5 * l[0]; return 0.13 * (ridge(l[0] * 2.6 + 0.5 * l[1], l[1] * 0.7, 4) - 0.6) + 0.1 * bump(a - 1.05, 0.5) - 0.12 * bump(a - 0.62, 0.13) - 0.12 * bump(a + 0.7, 0.13); },
          paint: (o, s, t, c) => { plain(c, o[1] * 0.9 + 0.01, clip(0.5 + o[3] * 0.4)); }, bones: (o, w) => Object.assign(w, gown.faces.ahead(o[0], o[1]).bones()),
        }),
        ...shawl.parts, tzitzis({ material: 'trim', places: shawl.places, techeiles: true, long: 0.312, lid: 0.0004 }),
        hat({
          name: 'turban', material: 'mantle', tone: hex(0xe4d9c0), zoom: 2.75, rim: [0.052, 0.018, -0.03], top: 0.158, half: [0.0885, 0.1035, 0.1], cols: 30, rows: 12, seed: 8, thick: 0.0052, inward: 0.27, gathers: 3, loose: 0.4,
          crown: [[0, 0.995], [0.12, 1.02], [0.28, 1.04], [0.44, 1.01], [0.6, 0.9], [0.75, 0.7], [0.88, 0.44], [0.95, 0.25], [1, 0]], tall: [[0, 0], [0.12, 0.14], [0.28, 0.325], [0.44, 0.515], [0.6, 0.7], [0.75, 0.85], [0.88, 0.95], [0.95, 0.985], [1, 1]],
          bands: [[3, -10, 0.12, 0.026, 3], [-24, -6, 0.104, 0.027, 3], [22, -10, 0.098, 0.027, 3], [-15, -20, 0.066, 0.026, 3], [13, -22, 0.058, 0.026, 3], [-6, -18, 0.04, 0.022, 2]],
        })],
    };
  }
  if (kind === 'pilgrim_woman') {
    armsOut(0.17);
    const face = { ...head({ covered: true, hair: [0x35261b], skin: 0xc79a74, iris: 0x4a3220, lipTone: 0xac6656, neck: 0.86, brow: 0.72, nose: 0.86, lips: 1.02, cheek: 1.02, full: 1.1, browHair: 0.4, lash: 1.35, low: -0.17, age: -0.3, soft: 1, seed: 7 }), cols: HEAD_COLS, rows: COVERED_ROWS };
    // From the chest down each ring is wider than the one above it: the gown falls free, and nothing draws it in.
    const FREE = [...NECK.slice(1, 3), [1.432, 1.408, 1.433, 0.164, 0.098, 0.11, -0.016], [1.398, 1.368, 1.388, 0.183, 0.11, 0.119, -0.013], [1.335, 1.318, 1.328, 0.180, 0.123, 0.126, -0.01], [1.25, 1.246, 1.25, 0.1825, 0.129, 0.13, -0.006], [1.1, 1.1, 1.1, 0.1842, 0.13, 0.139, -0.003], [0.9, 0.9, 0.9, 0.1896, 0.133, 0.153, 0], [0.6, 0.6, 0.6, 0.256, 0.225, 0.222, 0.003, 0.84], [0.45, 0.45, 0.45, 0.288, 0.262, 0.256, 0.004, 0.8], [0.3, 0.3, 0.3, 0.308, 0.282, 0.276, 0.005, 0.8]];
    const gown = robe({ form: loft(FREE, 0.016), folds: { n: 13, top: 1.3, deep: 0.03, seed: 7.7, long: 1.1 }, pleats: { from: 0.45, to: 0.7, top: 0.8, whole: 0.56, deep: 0.0225 }, turnUp: 0, tone: UNDYED, rows: [0.16, 0.345, 0.49, 0.63, 0.73, 0.8, 0.9, 1, 1.09, 1.17, 1.24, 1.3, 1.35, 1.39, 1.42, 1.44, 1.451], cols: columnsRound(48), seed: 7, legs: 0.6, feet: 0.5, zoom: 0.88 });
    const arm = sleeve({ tone: UNDYED, closed: true, wide: -0.002, full: 0, cuff: 0.012, cap: 0.001, seed: 12, hem: 0.018, beside: [[0.86, 0.242], [0.95, 0.236], [1.05, 0.224], [1.12, 0.216], [1.185, 0.21], [1.212, 0.205], [1.252, 0.14]] });
    // Nor does the shade in a pleat or at the root of a sleeve end in dots and slits.
    gown.patch.noSlits = arm.noSlits = 1;
    const FLAX2 = hex(0xe6dccb), wrap = headwrap(face, { tone: FLAX2, band: hex(0x9c8a72), cols: 40 });
    return {
      kind, tall: 1.63, tones: { cloth: hex(0xa3654f), scarf: hex(0xeae2d4), mantle: hex(0xeae2d4) }, parts: [face, ...hand(face, { size: 0.92, grip: 0.8, wrist: [-0.022, 0.014], cover: { at: 0.0047, tone: UNDYED } }), ...foot(face, { stocking: 0x2c2723, shinTop: 0.32 }),
        gown.patch, innerSide(gown, { to: 0.8, gap: 0.006 }), arm, wrap, neckShawl({ over: gown, wrap, tone: FLAX2 })],
    };
  }
  // shlishi_man
  const face = { ...head({ hair: [0x2a1c12, 0x36251a, 0x1f140d, 0x412d1f], skin: 0xc09069, iris: 0x4a3424, lipTone: 0xa5644f, beard: { length: 0.002, width: 0.95, curl: 0.4 }, curl: 0.55, locks: 0.72, low: -0.191, top: 0.1285, crown: true, nape: 0.004, throat: [-0.188, -0.128], browHair: 1, age: 0.2, seed: 21 }), cols: HEAD_COLS, rows: CROWN_ROWS };
  const wool = (c, tone, o, deep) => worsted(c, tone, o, o[0] + o[2] * 0.7, deep * 0.6);
  const leg = trousers({ tone: UNDYED, seed: 2.7 });
  const sleeveOf = (seed, tailored) => sleeve({ tone: UNDYED, dye: wool, zoom: 0.72, cuff: 0.022, wide: 0.005, cap: 0.001, seed, hem: 0.012, shut: 0.075, tailored, beside: [[0.845, 0.209], [0.87, 0.2115], [0.92, 0.2125], [1, 0.209], [1.1, 0.2015], [1.18, 0.208], [1.212, 0.208], [1.252, 0.15]] });
  // The pulls at his two elbows: three on the left arm, two on the right one, which he bends less.
  const [left, right] = [sleeveOf(33, [[-0.021, 0.35, 0.013, 0.0125, 0.0021], [0.017, -0.3, -0.019, 0.0165, 0.0016], [0.066, 0.9, 0.024, 0.014, 0.0009]]), onTheRight(sleeveOf(61, [[-0.004, 0.1, -0.021, 0.0175, 0.0018], [0.044, -0.65, 0.015, 0.0135, 0.0012]]))].map((one, i) => ({ ...one, twin: false }));
  // In front the points of his collar stand off the shirt, so they have an inner side too.
  const band = neckband({ material: 'shirt', tone: SHIRT, inside: 0.0602, top: 1.516, low: 1.479, wide: 0.0692, fall: true });
  return {
    kind, tall: 1.75, tones: { cloth: hex(0x2b3142), trousers: hex(0x2b3142) }, parts: [face, ear(face, { free: true }), ...hand(face, { wrist: [-0.031, 0.005], edge: -0.003, within: -0.012 }), ...foot(face, { shinTop: 0.23 }),
      ...suit({ tone: UNDYED, seed: 4.1 }), left, right, shirtCuff(), leg,
      band, { ...lining(band, 0.0012, true), edgeAt: (c, r) => c === 0 || c === band.cols.length - 1 || r === 0, hole: (s, t) => (s > 0.24 && s < 0.76) || t > 0.6 }, kippah(face),
      tzitzis({ material: 'shirt', places: atHips(leg, { long: 0.335 }), techeiles: false, long: 0.335 })],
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
    if (part.inward) part.turned = !part.turned;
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
  const meshes = {}, isTip = (part, r) => (part.tip === 'first' && r === 0) || (part.tip === 'last' && r === part.grid.nr - 1);
  /** The place in the picture of a corner of the grid. */
  const chartPoint = (part, c, r) => { const { x, y, w, h, turned } = part.spot, u = isTip(part, r) ? 0.5 : part.U[c], v = part.V[r]; return turned ? [(x + v * h) / size, (y + u * w) / size] : [(x + u * w) / size, (y + v * h) / size]; };
  const emit = (part, put, mirror, inside) => {
    const { P, N, W, M, nc, nr } = part.grid;
    const at = new Map();
    const reverse = part.turned !== mirror !== inside;
    const vertex = (mesh, name, i) => {
      if (isTip(part, floor(i / nc))) i -= i % nc;
      const key = `${name}:${i}`;
      if (at.has(key)) return at.get(key);
      let p = P[i], n = N[i];
      if (inside) { const rim = Number(part.edgeAt ? part.edgeAt(i % nc, floor(i / nc)) : i % nc === 0 || i % nc === nc - 1 || i < nc); p = add(p, n, -(typeof part.inside === 'function' ? part.inside(part.cols[i % nc], part.rows[floor(i / nc)]) : part.inside ?? 0) * (rim ? (part.shut ? 0 : 0.35) : 1)); n = n.map((v) => -v); }
      let bones = W[i];
      if (put) { p = put.at(p); n = put.turnBy(n); bones = put.bones(p); }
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
      for (const f of corners(nc, r, c, part.slant ? part.slant(r, c) : part.alike && part.rows[r] < part.fold)) {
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
    P.forEach((p, i) => { bed.pos.push(...p); bed.cage.push(...add(p, N[i], part.cageAt?.(p) ?? part.cage ?? 0.005)); bed.uv.push(...chartPoint(part, i % nc, floor(i / nc))); bed.from.push(part.island ?? part.name); });
    for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) {
      if (!M[r * (nc - 1) + c]) continue;
      for (const f of corners(nc, r, c, part.slant ? part.slant(r, c) : part.alike && part.rows[r] < part.fold)) { if (hypot(...cross(sub(P[f[1]], P[f[0]]), sub(P[f[2]], P[f[0]]))) < 1e-11) continue; const [a, b, d] = f.map((i) => base + i); bed.tris.push(...(part.turned ? [a, d, b] : [a, b, d])); }
    }
  }
  return { meshes, bed, own, scale };
}
/**
 * The two triangles of a quad of a grid with `nc` columns. `other` cuts it along the other diagonal. Where a part is `alike`, the cloth turned in at its hem is
 * cut like the cloth over it, so the two never cross.
 */
const corners = (nc, r, c, other = false) => { const [a, b, d, e] = [r * nc + c, r * nc + c + 1, (r + 1) * nc + c + 1, (r + 1) * nc + c]; return other ? [[a, b, e], [b, d, e]] : [[a, b, d], [a, d, e]]; };
const turner = ({ move, turn, bones, bend = () => [0, 0, 0] }) => { const [c, s] = [cos(turn), sin(turn)]; const turnBy = (n) => [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c]; return { turnBy, bones, at: (p) => add(add(turnBy(p), move), bend(p[1])) }; };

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
const FINISH = {
  cloth: {}, trousers: { occlusion: 0.97 }, mantle: { occlusion: 0.98 }, scarf: { occlusion: 0.95 }, shirt: { normal: 0.9 }, stocking: { normal: 0.95 }, trim: { normal: 0.95, occlusion: 0.97 },
  skin: { normal: 0.9, occlusion: 0.92 }, hair: { normal: 1, occlusion: 0.96 }, eyes: { normal: 0.8, occlusion: 0.9 },
};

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
    // Deep in a sharp pleat, where its two sides touch, the shade has hard slits that no cloth has. A place far darker than both its sides is one of them, and
    // gets nearly the shade that lies beside it. The wider the slit, the darker it may be, so that none has a hard end where it grows too wide for the rule.
    // `noSlits` is the share of the part, from its first row on, for which that holds.
    if (part.noSlits) {
      const high = floor(h * part.noSlits), fill = (n, cell, round) => {
        const line = Float64Array.from({ length: n }, (_, i) => found[cell(i)]), around = (i) => (round ? (i + n) % n : max(0, min(n - 1, i)));
        const over = (pick, list, R) => list.map((v, i) => { for (let d = -R; d <= R; d++) v = pick(v, list[around(i + d)]); return v; });
        const beside = [4, 8, 12, 16, 20].map((R, k) => over(min, over(max, line, R), R).map((v) => v - 0.06 * (k + 1)));
        for (let i = 0; i < n; i++) found[cell(i)] = max(line[i], ...beside.map((v) => v[i]));
      };
      for (let j = 0; j < high; j++) fill(w, (i) => (j * w + i) * 9 + 6, part.closed);
      for (let i = 0; i < w; i++) fill(high, (j) => (j * w + i) * 9 + 6, false);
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
      const shade = max(part.least ?? 0, found[q + 6]) * (part.dim?.((j + 0.5) / h) ?? 1), dust = 0.86 + 0.14 * min(1, shade * 1.25);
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

async function writeMaster(kind, made, size, dir, keep, tones = {}) {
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
    material.setDoubleSided(false).setMetallicFactor(0).setRoughnessFactor(1).setBaseColorFactor([...(tones[part] ?? [1, 1, 1]), 1])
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
      const bones = bonesOf().map(([n, p, head, tail]) => [n, p, head.map((v) => v * scale), tail.map((v) => v * scale)]);
      if (opts.mesh) {
        // Only the light mesh on its bones, in grey: enough to measure how the garments move.
        const session = `forge-v2-${kind.replace('_', '-')}-${process.pid}`, plain = (...c) => Buffer.from(Array.from({ length: 64 * 64 * 3 }, (_, i) => c[i % 3] - (i % 7)));
        sessions.add(session);
        await inBlender(session, dir, 'rig', rigInBlender, { kind, dir, meshes, bones });
        await writeMaster(kind, { albedo: plain(150, 150, 150), normal: plain(128, 128, 255), orm: plain(255, 220, 0) }, 64, dir, false, model.tones);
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
      const bytes = await writeMaster(kind, made, size, dir, !opts.draft && !opts.parts, model.tones);
      if (opts.keep) { await fs.mkdir(opts.keep, { recursive: true }); await fs.copyFile(path.join(dir, `${kind}_master.glb`), path.join(opts.keep, `${kind}.glb`)); await sharp(made.albedo, { raw: { width: size, height: size, channels: 3 } }).png().toFile(path.join(opts.keep, `${kind}_albedo.png`)); await sharp(made.normal, { raw: { width: size, height: size, channels: 3 } }).png().toFile(path.join(opts.keep, `${kind}_normal.png`)); }
      const texel = (name) => { const p = own.find((q) => q.name === name); return p ? `${name} ${((1000 * p.size[0]) / p.zoom / p.spot.w).toFixed(2)}` : ''; };
      console.log(`hero_${kind}_sculpt: ${Object.values(tris).reduce((a, b) => a + b, 0)} triangles ${JSON.stringify(tris)}, ${(bytes / 1048576).toFixed(2)} MB, millimetres in a texel: ${['head', 'ear', 'hat', 'kippah', 'robe', 'jacket', 'sleeve', 'trouser', 'yoke', 'palm', 'foot'].map(texel).filter(Boolean).join(', ')}, ${clock()}`);
    }
  } finally {
    await clean();
  }
}

if (isMainThread && process.argv[1] && path.resolve(process.argv[1]) === SELF) main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
