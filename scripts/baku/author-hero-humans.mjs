#!/usr/bin/env node
/**
 * Mikdash Organic Forge, phases 2, 4 and 5: nine rigged people, modelled from nothing but the code in this file.
 *
 *   assets-src/models/hero_kohen_lavan_sculpt.glb    Kohen: Kesones to the ankles, Avnet of four kinds, Migba'as, barefoot (Shemos 28:40-42)
 *   assets-src/models/hero_kohen_gadol_sculpt.glb    Kohen Gadol: Me'il, Efod, Choshen, Mitznefes and Tzitz over the Kesones (Shemos 28:4-38)
 *   assets-src/models/hero_levi_sculpt.glb           Levi: bordered tunic, mantle with tzitzis, wound head cloth, barefoot
 *   assets-src/models/hero_pilgrim_man_sculpt.glb    Oleh regel: undyed tunic and mantle, which the viewer may tint, barefoot (Berachos 9:5)
 *   assets-src/models/hero_pilgrim_woman_sculpt.glb  Woman: loose gown to the ground without a belt, head cloth over hair and neck, dark cloth stockings
 *   assets-src/models/hero_shlishi_man_sculpt.glb    Man of our time on Yom Tov: dark suit, white shirt, kippah, tzitzis at his sides, barefoot
 *   assets-src/models/hero_shlishi_woman_sculpt.glb  Woman of our time: loose dress to the ground without a belt, tichel over all of her hair, dark cloth stockings
 *   assets-src/models/hero_biblical_man_sculpt.glb   Man of the days of the Mishkan and the First House: linen under-tunic, dyed tunic with four corners and tzitzis
 *                                                    (Bamidbar 15:38), woven sash, head cloth that falls behind, barefoot
 *   assets-src/models/hero_biblical_woman_sculpt.glb Woman of the same days: loose gown to the ground without a belt, simlah over shoulders and back, veil over hair and
 *                                                    neck, dark cloth stockings
 *
 * How a master is made:
 *   1. Every part (face, hand, sleeve, skirt, stone of the Choshen) is a surface: a function of two numbers between 0 and 1. The function
 *      has a plain form for the mesh of the viewer, and a full form with folds, hair, lids and thread for the textures.
 *   2. The two numbers are also the place in the texture. So the plain mesh and the full surface share one layout, and a sleeve can never
 *      leave its mark on the robe behind it, as it can when a bake looks for the nearest surface.
 *   3. Node samples the full form at each texel, and writes colour, roughness, metal and the tangent normal against the plain mesh.
 *   4. Blender 5.3 receives the full form as a dense mesh. Cycles on the CPU bakes the ambient occlusion of the whole dressed figure.
 *   5. Blender builds the armature of twenty bones, takes the weights (up to four for a vertex, sum 1) and exports the skinned mesh.
 *   6. Node packs the textures and writes the master as GPL-3.0-or-later.
 *
 * Usage:
 *   node scripts/baku/author-hero-humans.mjs [--only=kohen_lavan,kohen_gadol,levi,pilgrim_man,pilgrim_woman,shlishi_man,shlishi_woman,biblical_man,biblical_woman] [--jobs=2] [--draft] [--keep=<dir>]
 *
 * `--draft` uses small textures and leaves the masters of the repository alone. `--keep` copies the masters to a folder. Then compile:
 *   node scripts/compile-hero-assets.mjs --only=hero_kohen_lavan_sculpt,hero_kohen_gadol_sculpt,hero_levi_sculpt,hero_pilgrim_man_sculpt,hero_pilgrim_woman_sculpt,hero_shlishi_man_sculpt,hero_shlishi_woman_sculpt,hero_biblical_man_sculpt,hero_biblical_woman_sculpt
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { NodeIO, TextureInfo } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_DIR = path.join(ROOT, 'assets-src/models');
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync('/home/ml/.local/bin/ba') ? '/home/ml/.local/bin/ba' : 'ba');
const BA_ENV = { ...process.env, BAKU_RUNTIME_DIR: process.env.BAKU_RUNTIME_DIR || '/tmp/baku' };
const COPYRIGHT = 'Copyright (C) contributors of The Third Beis HaMikdash. Clean-room model, GPL-3.0-or-later';
const BA_TIMEOUT_MS = 600_000;

const { values: opts } = parseArgs({
  options: {
    only: { type: 'string' },
    jobs: { type: 'string', default: '2' },
    draft: { type: 'boolean', default: false },
    keep: { type: 'string' },
  },
  strict: true,
});

// ---------------------------------------------------------------------------
// Numbers. Metres in the frame of the viewer: +Y up, the person looks to +Z, the soles stand on y = 0. The left side is +X.
// ---------------------------------------------------------------------------

const { PI, sin, cos, abs, sqrt, hypot, min, max, floor } = Math;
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

// Distance fields: below 0 inside. `smin` joins two of them with a round seam of width k.
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const ball = (p, x, y, z, r) => hypot(p[0] - x, p[1] - y, p[2] - z) - r;
const egg = (p, x, y, z, a, b, c) => {
  const u = (p[0] - x) / a, v = (p[1] - y) / b, w = (p[2] - z) / c;
  const k0 = sqrt(u * u + v * v + w * w);
  const k1 = sqrt((u / a) ** 2 + (v / b) ** 2 + (w / c) ** 2);
  return k1 < 1e-9 ? -min(a, b, c) : (k0 * (k0 - 1)) / k1;
};
const bar = (p, a, b, ra, rb = ra) => {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
  const u = p[0] - a[0], v = p[1] - a[1], w = p[2] - a[2];
  const t = clip((u * x + v * y + w * z) / (x * x + y * y + z * z));
  return hypot(u - x * t, v - y * t, w - z * t) - (ra + (rb - ra) * t);
};
/** The first way out of a shape, from a point inside it. Inside a flat ellipsoid the field is too large, so the steps are short. */
function leave(field, o, d, far) {
  const p = [0, 0, 0];
  const at = (r) => { p[0] = o[0] + d[0] * r; p[1] = o[1] + d[1] * r; p[2] = o[2] + d[2] * r; return field(p); };
  let [r, last] = [0, 0];
  for (let e = at(0); e < -1e-5; e = at(r)) { last = r; r += min(0.0028, max(-e * 0.9, 3e-5)); if (r > far) return far; }
  for (let i = 0; i < 9 && r - last > 1e-5; i++) { const m = (r + last) / 2; if (at(m) < 0) last = m; else r = m; }
  return r;
}
/** The first touch of a shape, from a point outside it towards `o`. */
function reach(field, o, d, far) {
  let r = far;
  const p = [0, 0, 0];
  for (let i = 0; i < 48; i++) {
    p[0] = o[0] + d[0] * r; p[1] = o[1] + d[1] * r; p[2] = o[2] + d[2] * r;
    const e = field(p);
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
/** Equal steps, or `n` steps that are `k` times as fine in the middle. */
const steps = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);

// ---------------------------------------------------------------------------
// The body. One set of joints for all of them, for a man of 1.75 m; `figure()` scales the finished person.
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

/** Fine lines of hair along `v`, finer across `u`. Between 0 and 1. */
const strands = (u, v, seed) => {
  const w = u + 0.35 * sin(v * 0.55 + noise(u * 0.13, v * 0.2, seed) * 7);
  return 0.55 * noise(w, v * 0.16, seed) + 0.3 * noise(w * 2.3, v * 0.3, seed + 9) + 0.15 * noise(w * 5.1, v * 0.5, seed + 21);
};
/** Weave of linen or wool: slubs along both threads. About 0 in the middle. */
const weave = (a, b, k = 1) => 0.5 * (noise(a * 900 * k, b * 170 * k, 3) + noise(a * 170 * k, b * 900 * k, 8)) - 0.5;

/**
 * The head with its neck. The surface is what a level ray meets on its way to the axis of the neck, so a beard is a part of the same skin.
 * `o` receives the place, and from o[3] on what the paint needs: beard, hair, eye, and the place in the eye.
 */
function head(spec) {
  const F = { brow: 1, jaw: 1, nose: 1, lips: 1, cheek: 1, full: 0.85, age: 0, low: -0.17, top: 0.1, beard: null, skin: 0xc08a62, hair: 0x2b2018, iris: 0x4a2f1c, lash: 1, ...spec };
  const B = F.beard;
  const skin = hex(F.skin), hair = hex(F.hair), beardTone = hex(B?.tone ?? F.hair), iris = hex(F.iris), lipTone = hex(F.lipTone ?? 0xa3604e);
  const L = B?.length ?? 0, W = B?.width ?? 1;
  const q = [0, 0, 0];
  const EX = 0.0318, EY = -0.001, EZ = 0.0752;
  const flesh = (p) => {
    q[0] = abs(p[0]); q[1] = p[1]; q[2] = p[2];
    let d = egg(q, 0, 0.036, -0.014, 0.0765, 0.088, 0.098);
    d = smin(d, egg(q, 0, -0.034, 0.02, 0.0615 * mix(1, F.jaw, 0.5), 0.082, 0.066), 0.03);
    d = smin(d, egg(q, 0, -0.077, 0.024, 0.051 * F.jaw, 0.038, 0.054), 0.024);
    d = smin(d, ball(q, 0, -0.1, 0.071, 0.0155), 0.024);
    d = smin(d, egg(q, 0.045, -0.026, 0.053, 0.02, 0.0145 * F.cheek, 0.0215), 0.02);
    d = smin(d, egg(q, 0.034, -0.047, 0.05, 0.023, 0.027, 0.0225 * F.full), 0.03);
    d = smin(d, bar(q, [0.011, 0.0195, 0.0815], [0.046, 0.0185, 0.061], 0.0095 * F.brow, 0.008), 0.015);
    d = smax(d, -ball(q, EX - 0.001, -0.002, 0.1045, 0.0165), 0.012);
    d = smin(d, ball(q, EX, EY, EZ, 0.0131), 0.0045);
    const g = F.nose;
    let n = bar(q, [0, 0.012, 0.0872], [0, -0.033, 0.0855 + 0.0225 * g], 0.0068, 0.0082 * g);
    n = smin(n, ball(q, 0, -0.0355, 0.0865 + 0.0225 * g, 0.0086 * g), 0.007);
    n = smin(n, ball(q, 0.0112 * g, -0.0395, 0.0975, 0.0074 * g), 0.0075);
    n = smax(n, -egg(q, 0.0062, -0.0492, 0.104, 0.0034, 0.0045, 0.0052), 0.0028);
    d = smin(d, n, 0.0095);
    d = smin(d, egg(q, 0, -0.0625, 0.0735, 0.027, 0.02, 0.0205), 0.016);
    d = smin(d, bar(q, [0, -0.0598, 0.0925], [0.0215, -0.0632, 0.0805], 0.0044 * F.lips, 0.0018), 0.0042);
    d = smin(d, bar(q, [0, -0.0702, 0.0915], [0.0195, -0.0675, 0.0805], 0.0056 * F.lips, 0.0022), 0.0042);
    return smin(d, bar(q, [0, -0.07, -0.022], [0, -0.3, -0.05], 0.0545 * F.neck, 0.058), 0.02);
  };
  const whiskers = (p) => {
    q[0] = abs(p[0]); q[1] = p[1]; q[2] = p[2];
    let b = bar(q, [0.0685, 0.024, 0.004], [0.0625, -0.03, 0.008], 0.007, 0.0135);
    b = smin(b, bar(q, [0.0605, -0.03, 0.008], [0.049, -0.082, 0.038], 0.0125, 0.0165), 0.02);
    b = smin(b, bar(q, [0.049, -0.082, 0.038], [0, -0.109, 0.069], 0.0165, 0.0225), 0.024);
    b = smin(b, egg(q, 0, -0.112 - L * 0.42, 0.058, 0.05 * W, 0.042 + L * 0.5, 0.036), 0.03);
    b = smin(b, egg(q, 0, -0.124 - L, 0.056, 0.03 * W, 0.034, 0.025), 0.05);
    const m = smin(bar(q, [0.0025, -0.0525, 0.0975], [0.026, -0.0635, 0.0815], 0.0063, 0.005), bar(q, [0.026, -0.0635, 0.0815], [0.0345, -0.09, 0.066], 0.0055, 0.012), 0.008);
    return smin(b, m, 0.007);
  };
  const both = B ? (p) => smin(flesh(p), whiskers(p), 0.0055) : flesh;
  const axis = (y) => mix(-0.004, -0.032, ramp(-y, 0.05, 0.2));
  // A neck that ends inside a high collar has no room for a step of 2 cm.
  const place = curve([[0, F.low], F.low > -0.15 ? [0.06, (F.low - 0.112) / 2] : [0.05, F.low + 0.02], [B ? 0.3 : 0.12, -0.112], [0.86, 0.036], [1, F.top]]);
  const o3 = [0, 0, 0], ray = [0, 0, 0], p = [0, 0, 0];
  const at = (s, t, fine, o) => {
    const k = 2 * s - 1;
    const turn = PI * k * (0.5 + 0.5 * k * k);
    const y = place(t);
    o3[1] = y; o3[2] = axis(y);
    ray[0] = sin(turn); ray[2] = cos(turn);
    // Behind, the neck goes into the collar with room to nod.
    let r = reach(both, o3, ray, 0.19) - (F.covered ? 0 : 0.011 * ramp(-y, 0.112, 0.142) * ramp(-ray[2], 0, 0.6));
    const put = () => { p[0] = ray[0] * r; p[1] = y; p[2] = o3[2] + ray[2] * r; };
    put();
    const side = p[0] < 0 ? -1 : 1;
    const x = abs(p[0]);
    const beard = B ? ramp(flesh(p) - whiskers(p) + 0.0035 * (noise(p[0] * 260, y * 120, 4) - 0.5), -0.0012, 0.0032) : 0;
    const back = ramp(-p[2], -0.012, 0.006) * ramp(y + 0.012 * (noise(p[0] * 330, y * 60, p[2] * 330) - 0.5), -0.084, -0.05);
    // `temples`: nothing covers the hair in front, so it goes round the forehead and comes down before the ears.
    const line = F.temples ? mix(0.0705 - 0.004 * bump(x, 0.02), -0.03, ramp(-p[2], -0.05, -0.006)) + 0.007 * (noise(p[0] * 420, p[2] * 420, 6) - 0.5) : 0.07 - 0.006 * (noise(p[0] * 300, 2, 6) - 0.5);
    const scalp = F.covered ? 0 : max(back, ramp(y, line - 0.004, line + 0.004)) * (1 - beard);
    let open = 0, ex = 0, ey = 0, lash = 0, tuft = 0.5, lip = 0;
    if (p[2] > 0.04 && abs(y - EY) < 0.022 && abs(x - EX) < 0.024) {
      ex = x - EX; ey = y - EY - 0.0009 * (ex / 0.0145);
      const f = clip(1 - (ex / 0.0141) ** 2);
      const up = 0.0044 * F.lash ** 0.4 * f ** 0.62 * (1 - 0.12 * (ex / 0.0141)), down = -0.0036 * f ** 0.8;
      if (fine) {
        open = ramp(ey, down - 0.0003, down + 0.0003) * ramp(up - ey, -0.0003, 0.0003) * (f > 0 ? 1 : 0);
        lash = bump(ey - up - 0.0002, 0.0011) * ramp(f, 0, 0.25) + 0.35 * bump(ey - down + 0.0002, 0.0006) * ramp(f, 0, 0.2);
        // The ball of the eye, with the cornea in front of the iris.
        const cz = o3[2] - EZ, cx = -EX * side, cy = y - EY;
        const b = ray[0] * cx + ray[2] * cz;
        const R = 0.01225 + 0.0005 * bump(hypot(ex, ey), 0.0062);
        const disc = b * b - (cx * cx + cy * cy + cz * cz - R * R);
        const ballR = disc > 0 ? -b + sqrt(disc) : r - 0.0015;
        r = mix(r - 0.0006 * bump(ey - up - 0.0036, 0.0014) * ramp(f, 0.05, 0.4) + 0.00035 * lash, min(ballR, r - 0.0004), open);
        put();
      }
    }
    if (p[2] > 0.06 && y < -0.05 && y > -0.08) {
      const l = clip(1 - (x / 0.0255) ** 2);
      const seam = -0.0652 - 0.0012 * (x / 0.025) ** 2 + 0.0006 * bump(x, 0.006);
      const e = 1 - l, top = 0.0554 + 0.0012 * bump(x, 0.004) + 0.0102 * e ** 1.25, bottom = -0.0754 + 0.0088 * e ** 1.15;
      lip = ramp(y, bottom, bottom + 0.0018) * ramp(-y, top, top + 0.0014) * ramp(l, 0, 0.08) * (1 - beard);
      if (fine) r -= (0.0013 * bump(y - seam, 0.0014) + 0.0003 * noise(p[0] * 900, y * 200, 2) * lip) * ramp(l, 0, 0.3) * (1 - beard);
    }
    if (fine) {
      const hairy = max(beard, scalp);
      if (hairy > 0) {
        const low = ramp(-y, 0.04, 0.16);
        const across = turn * mix(0.075, 0.05, low);
        const curl = (B?.curl ?? 0.3) * beard;
        // The hair falls in locks that wander, part and lie over one another.
        const lane = across + curl * (0.016 * (noise(across * 55, y * 38, 5) - 0.5) + 0.006 * (noise(across * 150, y * 110, 15) - 0.5)) + 0.004 * (noise(across * 30, y * 14, 25) - 0.5);
        const lock = 0.65 * noise(lane * 105, y * 17 + 4 * noise(lane * 105, 3, 8), 12) + 0.35 * noise(lane * 230, y * 30, 22);
        const thread = strands(lane * 620, y * 130, 31);
        tuft = 0.45 * lock + 0.55 * thread;
        r += beard * (0.0085 * (lock - 0.45) * mix(0.4, 1, low) + 0.0022 * (thread - 0.5)) + scalp * (0.002 + 0.0016 * (thread - 0.5));
      }
      if (hairy < 1) {
        const bare = (1 - hairy) * (1 - open);
        r += bare * (0.00022 * (noise(p[0] * 1500, y * 1500, p[2] * 1500) - 0.5) + 0.0003 * (noise(p[0] * 420, y * 420, 7) - 0.5));
        // Folds from the nose to the mouth, and the lines of age.
        const line = (0.0005 + 0.0007 * F.age) * bump((x - 0.0165) * 0.86 - (-0.036 - y) * 0.52, 0.0042) * ramp(-y, 0.034, 0.042) * ramp(y, -0.066, -0.056);
        const crow = 0.0005 * F.age * bump(x - 0.056, 0.012) * bump(y - EY, 0.014) * sin((y - EY) * 1500 + (x - 0.05) * 300 * Math.sign(y - EY));
        const frown = 0.0006 * F.age * bump(y - 0.047, 0.016) * sin((y + 0.002 * sin(p[0] * 60)) * 950) * bump(x, 0.05);
        const bag = 0.0005 * (0.4 + F.age) * bump(ey + 0.0098, 0.0028) * bump(x - EX, 0.016) * (p[2] > 0.05 ? 1 : 0);
        r += -bare * (line + bag) + bare * (crow + frown);
      }
      put();
    }
    // The hair of the brows lies over the ridge.
    const arch = 0.0215 + 0.0032 * sin(clip((x - 0.012) / 0.038) * 2.1) - 0.0022 * ramp(x, 0.04, 0.054);
    const brow = p[2] > 0.03 ? bump(y - arch, 0.0066 * (1 - 0.55 * ramp(x, 0.03, 0.054)) * F.browHair) * ramp(x, 0.0085, 0.015) * ramp(-x, -0.055, -0.045) : 0;
    let comb = 0;
    if (brow > 0) { comb = noise((x * 0.8 - y * 0.75) * 1900, (x + y) * 260, 4); if (fine) { r += brow * (0.0004 + 0.0011 * comb); put(); } }
    o[0] = p[0] + EYE[0]; o[1] = p[1] + EYE[1]; o[2] = p[2] + EYE[2];
    o[3] = beard; o[4] = scalp; o[5] = open; o[6] = ex; o[7] = ey; o[8] = lash; o[9] = tuft; o[10] = lip; o[11] = clip(brow * 1.5) * ramp(comb, -0.05, 0.4);
  };
  const paint = (o, s, t, c) => {
    const x = abs(o[0]), y = o[1] - EYE[1], z = o[2] - EYE[2];
    const blot = 0.94 + 0.12 * cloud(o[0] * 70, y * 70, z * 70);
    const warm = clip(0.55 * bump(hypot(x - 0.044, (y + 0.03) * 1.1), 0.028) + 0.7 * bump(hypot(x, y + 0.036), 0.017) * (z > 0.09 ? 1 : 0) + 0.3 * bump(y + 0.1, 0.02) * bump(x, 0.02)) * (z > 0.03 ? 1 : 0);
    const shade = 0.13 * bump(hypot((x - EX) * 0.8, y - EY + 0.004), 0.021) * (z > 0.05 ? 1 : 0);
    for (let i = 0; i < 3; i++) c[i] = skin[i] * blot * (1 - shade * [0.8, 1, 0.9][i]) * mix(1, [1.07, 0.86, 0.8][i], warm * 0.75);
    c[3] = 0.6 - 0.1 * bump(x, 0.03) * (y > -0.045 ? 1 : 0) + 0.08 * (noise(o[0] * 600, y * 600, 3) - 0.5);
    const lay = (tone, k, rough) => { for (let i = 0; i < 3; i++) c[i] = mix(c[i], tone[i], k); c[3] = mix(c[3], rough, k); };
    if (o[10] > 0) lay(lipTone.map((v) => v * (0.92 + 0.16 * noise(o[0] * 700, y * 160, 5))), o[10] * 0.8, 0.46);
    if (o[11] > 0) lay(hair.map((v) => v * 0.9 + 0.004), min(1, o[11] * 1.15), 0.7);
    const seen = o[3];
    if (seen > 0 || o[4] > 0) {
      const tone = seen >= o[4] ? beardTone : hair;
      const g = mix(0.25, 1.75, ramp(o[9], 0.15, 0.85));
      lay([tone[0] * g + 0.004, tone[1] * g + 0.0035, tone[2] * g + 0.003], ramp(max(seen, o[4]) + 0.3 * (o[9] - 0.5), 0.12, 0.62), 0.66);
    }
    if (o[8] > 0) lay([0.012, 0.008, 0.006], min(1, o[8] * 0.9 * F.lash), 0.6);
    if (o[5] > 0) {
      const d = hypot(o[6] - 0.0005, o[7] - 0.0003);
      const top = 1 - 0.42 * ramp(o[7], 0.0012, 0.0052);
      const eye = [0.56 * top, 0.5 * top, 0.45 * top];
      const inner = ramp(-o[6], 0.0098, 0.013);
      for (let i = 0; i < 3; i++) {
        let v = mix(eye[i] * (0.96 - 0.1 * ramp(abs(o[6]), 0.006, 0.014)), [0.46, 0.2, 0.16][i], inner);
        const rays = 0.65 + 0.7 * noise(Math.atan2(o[7], o[6]) * 9, d * 500, 6);
        v = mix(v, iris[i] * top * rays * mix(1.7, 0.45, ramp(d, 0.0032, 0.0058)), ramp(-d, -0.0061, -0.0055));
        v = mix(v, 0.004, ramp(-d, -0.0027, -0.0021));
        c[i] = mix(c[i], v, o[5]);
      }
      c[3] = mix(c[3], 0.09, o[5]);
    }
    c[4] = 0;
    if (banded(o)) { for (let i = 0; i < 3; i++) c[i] = DARK[i]; c[3] = 0.95; }
  };
  const bones = (o, w) => {
    const y = o[1] - EYE[1];
    const front = ramp(o[2] - EYE[2], 0.0, 0.05);
    const h = max(ramp(y, -0.125, -0.07), B ? front * ramp(y, -0.4, -0.2) : front * ramp(y, -0.13, -0.09));
    w.head = h; w.neck = (1 - h) * ramp(y, -0.19, -0.13); w.chest = (1 - h) * (1 - ramp(y, -0.19, -0.13));
  };
  // `banded`: a dark cloth lies close round the neck, from the jaw down into the collar, and is a part of the same surface. No skin of the neck is left.
  const column = (o) => { q[0] = abs(o[0]); q[1] = o[1] - EYE[1]; q[2] = o[2] - EYE[2]; return bar(q, [0, -0.07, -0.022], [0, -0.3, -0.05], 0.0545 * F.neck, 0.058); };
  const banded = (o) => F.banded && o[1] - EYE[1] < -0.082 && column(o) < 0.011;
  const material = (o) => (banded(o) ? 'cloth' : o[3] > 0.5 || o[4] > 0.5 ? 'hair' : hypot(o[0] - Math.sign(o[0]) * EX, o[1] - EYE[1] - EY) < 0.0165 && o[2] - EYE[2] > 0.05 ? 'eyes' : 'skin');
  return { name: 'head', at, paint, bones, material, flesh, zoom: 2.1, skin, hair, beardTone };
}

/** An ear: from the hollow over the rim to its back. */
function ear(spec, face) {
  const at = (s, t, fine, o) => {
    const a = s * TAU;
    const rho = t < 0.6 ? t / 0.6 : 1 - (t - 0.6) / 0.4;
    const back = ramp(t, 0.57, 0.68);
    const lobe = 1 - 0.3 * ramp(-sin(a), 0.1, 0.95);
    const X = cos(a) * 0.0168 * lobe * rho, Y = (sin(a) * 0.0315 + 0.0015) * rho;
    const rim = bump(rho - 0.88, 0.2) * ramp(sin(a) - 0.5 * cos(a), -0.75, 0.1);
    let h = (1 - back) * (0.0032 * rim - 0.0085 * bump(hypot(X - 0.003, Y + 0.004), 0.0125) + 0.0024 * bump(hypot(X + 0.0045, (Y - 0.004) * 0.5) - 0.004, 0.0045)) - back * (0.0045 + 0.004 * (1 - rho));
    if (!fine) h *= 0.8;
    const out = 0.0742 + h + 0.42 * (0.0125 - X) * 0.62;
    o[0] = out; o[1] = EYE[1] - 0.008 + Y * 0.985 - X * 0.17; o[2] = EYE[2] - 0.014 + X * 0.985 + Y * -0.17;
    o[3] = h; o[4] = back;
  };
  const paint = (o, s, t, c) => {
    const k = 0.88 + 14 * min(0, o[3] + 0.002) + 0.1 * noise(o[1] * 200, o[2] * 200, 1);
    c[0] = face.skin[0] * k * 1.04; c[1] = face.skin[1] * k * 0.88; c[2] = face.skin[2] * k * 0.83; c[3] = 0.58; c[4] = 0;
  };
  return { name: 'ear', at, paint, bones: (o, w) => { w.head = 1; }, material: 'skin', zoom: 1.2, twin: true, cols: 12, rows: [0, 0.3, 0.5, 0.6, 0.72, 1] };
}

/** Small locks that stand out from the edge of the beard and in front of the ears, so its outline is not smooth. */
function locks(list, face) {
  return list.map(([from, to, wide, seed], i) => {
    const mid = add(lerp3(from, to, 0.5), [0, 0, 0.004]);
    const axis = unit(sub(to, from));
    const x = unit(cross(axis, [0, 0, 1])), y = cross(axis, x);
    return {
      name: `lock${i}`, material: 'hair', zoom: 1.1, cols: 6, rows: [0, 0.22, 0.45, 0.68, 0.87, 1],
      at: (s, t, fine, o) => {
        const c = add(add([0, 0, 0], from, (1 - t) * (1 - t)), add([0, 0, 0], mid, 1), 2 * t * (1 - t));
        const e = add(c, to, t * t);
        const a = s * TAU;
        let r = wide * (0.45 + 2.2 * t * (1 - t)) * (1 - t * t) ** 0.6 + 0.0002;
        const h = fine ? 0.4 * noise(s * 7 + 0.8 * sin(t * 5), t * 3, seed) + 0.6 * strands(s * wide * 5200, t * 11, seed) : 0.5;
        if (fine) r *= 0.82 + 0.36 * h;
        for (let k = 0; k < 3; k++) o[k] = e[k] + x[k] * cos(a) * r * 1.1 + y[k] * sin(a) * r * 0.7 + (k === 0 ? 0.0012 * sin(t * 7 + seed) : 0);
        o[9] = h;
      },
      paint: (o, s, t, c) => { const g = mix(0.25, 1.75, ramp(o[9], 0.15, 0.85)); for (let k = 0; k < 3; k++) c[k] = face.beardTone[k] * g + 0.004; c[3] = 0.66; c[4] = 0; },
      bones: (o, w) => { w.head = 1; },
    };
  });
}

/** The left hand: palm to the thigh, thumb to the front, fingers a little bent. Its mirror image is the right hand. */
function hand(spec, face) {
  const k = spec.handSize ?? 1;
  const W = JOINT.hand;
  const A = unit([0.03, -0.965, 0.2]);
  const N = unit(sub([-1, 0, -0.12], [A[0] * dot([-1, 0, -0.12], A), A[1] * dot([-1, 0, -0.12], A), A[2] * dot([-1, 0, -0.12], A)]));
  const T = unit(cross(A, N))[2] > 0 ? unit(cross(A, N)) : unit(cross(N, A));
  const world = (p, o) => { for (let i = 0; i < 3; i++) o[i] = W[i] + (A[i] * p[0] + T[i] * p[1] + N[i] * p[2]) * k; };
  // Local places: along the fingers, towards the thumb, out of the palm.
  const chain = (start, turn, lengths, bends, radii) => {
    const points = [start];
    let bend = 0;
    lengths.forEach((l, i) => { bend += bends[i] * RAD; const p = points[i]; points.push([p[0] + cos(bend) * cos(turn) * l, p[1] + sin(turn) * l, p[2] + sin(bend) * l]); });
    return { points, radii };
  };
  const g = spec.grip ?? 1;
  const fingers = [
    chain([0.08, 0.027, -0.0008], 0.05, [0.049, 0.0245, 0.0195], [13 * g, 17 * g, 12 * g], [0.0091, 0.0083, 0.0074, 0.0062]),
    chain([0.084, 0.009, -0.0015], 0.01, [0.0535, 0.0275, 0.021], [15 * g, 19 * g, 13 * g], [0.0093, 0.0085, 0.0076, 0.0063]),
    chain([0.0805, -0.0089, -0.0008], -0.03, [0.05, 0.026, 0.0205], [18 * g, 21 * g, 14 * g], [0.0088, 0.008, 0.0071, 0.006]),
    chain([0.073, -0.0253, 0.001], -0.09, [0.0415, 0.0195, 0.018], [21 * g, 23 * g, 14 * g], [0.0078, 0.007, 0.0062, 0.0053]),
  ];
  const thumb = { points: [[0.02, 0.025, 0.006], [0.05, 0.0425, 0.0135], [0.0745, 0.0525, 0.0195], [0.0955, 0.0555, 0.0245]], radii: [0.0135, 0.0112, 0.0093, 0.0074] };
  const palmField = (p) => {
    let d = smin(egg(p, 0.05, 0.003, 0, 0.056, 0.0375, 0.0125), egg(p, 0.071, 0.0005, -0.001, 0.032, 0.0395, 0.0118), 0.012);
    d = smin(d, egg(p, 0.038, 0.0215, 0.006, 0.034, 0.0165, 0.0112), 0.014);
    d = smin(d, egg(p, 0.044, -0.0235, 0.004, 0.036, 0.0135, 0.0098), 0.014);
    // The wrist is broad and flat.
    const thick = mix(0.0192, 0.0118, ramp(p[0], -0.012, 0.055));
    return smin(d, max((hypot(p[1] / 0.0285, p[2] / thick) - 1) * thick, p[0] - 0.062), 0.014);
  };
  const digit = (f) => (p) => { let d = 1; for (let i = 0; i < 3; i++) d = smin(d, bar(p, f.points[i], f.points[i + 1], f.radii[i], f.radii[i + 1]), 0.003); return d; };
  const roots = (p) => { let d = palmField(p); for (const f of fingers) d = smin(d, bar(p, f.points[0], f.points[1], f.radii[0], f.radii[1]), 0.0065); return smin(d, bar(p, thumb.points[0], thumb.points[1], thumb.radii[0], thumb.radii[1]), 0.012); };
  /** Where a finger or the thumb has come out of the palm. There the palm draws back, so that the two skins cross in one clean line. */
  const tuck = (p) => {
    let k3 = 0;
    [...fingers, thumb].forEach((f, n) => {
      const q = sub(p, f.points[0]), axis = unit(sub(f.points[1], f.points[0]));
      const e = dot(q, axis);
      const off = hypot(q[0] - axis[0] * e, q[1] - axis[1] * e, q[2] - axis[2] * e);
      k3 = max(k3, ramp(e, n === 4 ? 0.01 : 0.001, n === 4 ? 0.022 : 0.01) * (1 - ramp(off, f.radii[0] * 1.15, f.radii[0] * 1.7)));
    });
    return k3;
  };
  // Palm and fingers are parts of their own that go into each other. Where they meet, both take their light from this one form of the whole
  // hand, so the line between them does not show.
  const whole = (p) => { let d = palmField(p); for (const f of fingers) d = smin(d, digit(f)(p), 0.0065); return smin(d, digit(thumb)(p), 0.012); };
  /** How near a place is to such a meeting line: 1 on it, 0 far from it. */
  const meeting = (p) => {
    let k3 = 0;
    [...fingers, thumb].forEach((f, n) => {
      const r = f.radii[0], q = sub(p, f.points[0]), axis = unit(sub(f.points[1], f.points[0]));
      const e = dot(q, axis);
      const off = hypot(q[0] - axis[0] * e, q[1] - axis[1] * e, q[2] - axis[2] * e);
      k3 = max(k3, ramp(-abs(e - r * 0.6), -r * (n === 4 ? 3 : 2.4), -r * (n === 4 ? 2.1 : 1.5)) * ramp(-off, -r * 2.5, -r * 1.7));
    });
    return k3;
  };
  const joined = (o) => {
    const q = [o[5], o[6], o[7]], near = meeting(q), h = 0.0009;
    if (near <= 0) return null;
    const g = [0, 1, 2].map((i) => { const [a, b] = [[...q], [...q]]; a[i] += h; b[i] -= h; return whole(a) - whole(b); });
    return { near, normal: unit([0, 1, 2].map((i) => A[i] * g[0] + T[i] * g[1] + N[i] * g[2])), buried: whole(q) < -0.0011 };
  };
  const redPalm = (p) => ramp(p[0], 0.07, 0.1) * 0.5;
  const flesh = (o, p, c, nail) => {
    const k2 = 0.93 + 0.13 * cloud(p[0] * 110, p[1] * 110, p[2] * 110);
    const palm = ramp(p[2], 0.004, 0.012);
    for (let i = 0; i < 3; i++) c[i] = face.skin[i] * k2 * mix(1, [1.08, 0.98, 0.94][i], palm) * mix(1, [1.05, 0.86, 0.82][i], o[3]) * (1 - 0.2 * o[4]);
    c[3] = 0.6; c[4] = 0;
    if (nail > 0) { const pink = [0.62, 0.36, 0.29]; for (let i = 0; i < 3; i++) c[i] = mix(c[i], pink[i] * (face.skin[0] / 0.53), nail * 0.8); c[3] = mix(c[3], 0.36, nail); }
  };
  const bones = (o, w) => { const h = ramp((o[0] - W[0]) * A[0] + (o[1] - W[1]) * A[1] + (o[2] - W[2]) * A[2], -0.028, 0.012); w.handL = h; w.forearmL = 1 - h; };
  const p = [0, 0, 0];
  const patches = [{
    name: 'palm', material: 'skin', zoom: 1.3, twin: true, cols: 12, rows: [0, 0.2, 0.38, 0.5, 0.62, 0.74, 0.84, 0.92, 1], bones,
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
      let line = 0, vein = 0;
      if (p[2] > 0.002) { line = 0.7 * bump(p[0] - 0.066 - 0.22 * p[1] - 8 * p[1] * p[1], 0.0022) + 0.6 * bump(p[0] - 0.052 + 0.35 * p[1], 0.002) + 0.7 * bump(hypot(p[0] - 0.012, p[1] - 0.03) - 0.036, 0.0022); } else {
        for (const y of [0.0275, 0.0092, -0.0092, -0.0255]) vein = max(vein, bump(p[1] * (0.55 + 4.8 * p[0]) - y * 0.98, 0.0042) * ramp(p[0], 0.015, 0.04) * ramp(-p[0], -0.1, -0.08));
      }
      if (fine) { r += -0.0006 * line + 0.0009 * vein + 0.00035 * (noise(p[0] * 700, p[1] * 700, p[2] * 700) - 0.5); for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r; }
      world(p, o); o[3] = redPalm(p); o[4] = line; o[5] = p[0]; o[6] = p[1]; o[7] = p[2];
    },
    paint: (o, s, t, c) => flesh(o, [o[5], o[6], o[7]], c, 0), joined,
  }];
  [...fingers, thumb].forEach((f, n) => {
    const own = digit(f);
    const field = (q) => smin(own(q), palmField(q), n === 4 ? 0.012 : 0.006);
    const spans = [0, 1, 2].map((i) => hypot(...sub(f.points[i + 1], f.points[i])));
    const total = spans[0] + spans[1] + spans[2];
    const isThumb = n === 4;
    patches.push({
      name: `finger${n}`, material: 'skin', zoom: 1.5, twin: true, cols: isThumb ? 7 : 6, rows: [0, 0.1, 0.22, 0.4, 0.5, 0.65, 0.76, 0.9, 1], bones,
      at: (s, t, fine, o) => {
        const e = clip((t - 0.02) / 0.86) * total;
        let i = 0, u = e;
        while (i < 2 && u > spans[i]) { u -= spans[i]; i++; }
        const c = lerp3(f.points[i], f.points[i + 1], clip(u / spans[i]));
        const axis = unit(sub(f.points[i + 1], f.points[i]));
        const next = unit(sub(f.points[min(3, i + 2)], f.points[min(2, i + 1)]));
        const ax = i < 2 ? unit(lerp3(axis, next, ramp(u / spans[i], 0.6, 1.4))) : axis;
        const y = unit(cross(ax, [0, 1, 0])), x = cross(y, ax);
        const wide = mix(f.radii[i], f.radii[i + 1], clip(u / spans[i]));
        const b = ramp(t, 0.86, 1.03) * 0.999;
        const d = about(ax, x, y, s * TAU, b);
        // The root sinks into the palm, so the two surfaces cross in a clean line.
        const r = leave(field, c, d, wide * (isThumb ? 1.9 : 1.4)) * mix(0.55, 1, ramp(t, 0, 0.13));
        for (let k2 = 0; k2 < 3; k2++) p[k2] = c[k2] + d[k2] * r;
        const topSide = y[2] > 0 ? -sin(s * TAU) : sin(s * TAU);
        const dorsal = isThumb ? topSide * 0.75 + 0.66 * cos(s * TAU) : topSide;
        let fold = 0;
        for (const j of [1, 2]) { let at0 = 0; for (let m = 0; m < j; m++) at0 += spans[m]; fold = max(fold, bump(e - at0, 0.0042) * (0.5 + 0.5 * sin((e - at0) * 2600))); }
        const nail = ramp(dorsal, 0.45, 0.62) * ramp(e, total - 0.0105, total - 0.009) * (1 - ramp(t, 0.965, 0.985));
        if (fine) { const h = -0.0005 * fold + 0.0004 * nail - 0.0004 * bump(e - total + 0.0105, 0.0012) * ramp(dorsal, 0.4, 0.6) + 0.0003 * (noise(p[0] * 800, p[1] * 800, p[2] * 800) - 0.5); for (let k2 = 0; k2 < 3; k2++) p[k2] += d[k2] * h; }
        world(p, o); o[3] = mix(redPalm(p), 0.45 + 0.4 * ramp(e, total * 0.75, total), ramp(e, f.radii[0] * 1.6, f.radii[0] * 4)); o[4] = fold * 0.7; o[5] = p[0]; o[6] = p[1]; o[7] = p[2]; o[8] = nail;
      },
      paint: (o, s, t, c) => flesh(o, [o[5], o[6], o[7]], c, o[8]), joined,
    });
  });
  return patches;
}

/** The left foot with its shin. `cloth` puts it in a stocking: no toes to see, no skin. */
function foot(spec, face) {
  const F = JOINT.foot;
  const cloth = spec.stocking ? hex(spec.stocking) : null;
  const toes = [[-0.0215, 0.0135, 0.116, -0.0245, 0.0125, 0.1655, 0.0132], [-0.002, 0.0125, 0.122, -0.001, 0.0105, 0.1685, 0.0097], [0.0135, 0.0115, 0.117, 0.0165, 0.0098, 0.1585, 0.0091], [0.0275, 0.0108, 0.108, 0.0315, 0.0092, 0.1455, 0.0086], [0.0395, 0.0102, 0.096, 0.0445, 0.009, 0.1285, 0.0083]];
  const shape = (p) => {
    let d = smin(egg(p, 0.001, 0.034, -0.046, 0.0315, 0.036, 0.034), bar(p, [0.001, 0.042, -0.03], [0.004, 0.027, 0.07], 0.03, 0.0255), 0.02);
    d = smin(d, egg(p, 0.008, 0.017, 0.092, 0.0455, 0.0185, 0.034), 0.02);
    d = smin(d, bar(p, [-0.001, 0.084, -0.008], [-0.007, 0.032, 0.088], 0.0265, 0.0175), 0.022);
    return smax(d, -(p[1] - 0.0002), 0.004);
  };
  const ankle = (p) => smin(smin(bar(p, [0, 0.075, -0.018], [0, 0.2, -0.026], 0.0335, 0.039), bar(p, [0, 0.2, -0.026], [0, 0.42, -0.028], 0.039, 0.053), 0.02), smin(ball(p, 0.029, 0.083, -0.018, 0.0105), ball(p, -0.028, 0.09, -0.012, 0.0112), 0.004), 0.01);
  const k = cloth ? 0.013 : 0.0026;
  const whole = (p) => {
    let t = 1;
    for (const q of toes) t = cloth ? smin(t, bar(p, q, q.slice(3), q[6] * 1.05, q[6]), 0.016) : min(t, bar(p, q, q.slice(3), q[6] * 1.06, q[6]));
    const d = smin(shape(p), smax(t, -(p[1] - 0.0002), 0.003), cloth ? 0.014 : 0.0075);
    return smin(d, smax(ankle(p), p[1] - 0.125, 0.02), 0.024);
  };
  const leg = (p) => smin(ankle(p), whole(p), 0.012);
  const p = [0, 0, 0];
  const paint = (o, s, t, c) => {
    const g = 0.92 + 0.14 * cloud(o[0] * 90, o[1] * 90, o[2] * 90);
    if (cloth) { const w = 1 + 0.5 * weave(o[0] + o[2], o[1], 0.8); for (let i = 0; i < 3; i++) c[i] = cloth[i] * g * w; c[3] = 0.94; c[4] = 0; return; }
    const low = ramp(-o[1], -0.02, -0.004);
    for (let i = 0; i < 3; i++) c[i] = face.skin[i] * g * 0.95 * mix(1, [0.86, 0.72, 0.64][i], 0.6 * low) * mix(1, [1.04, 0.86, 0.82][i], o[3]);
    c[3] = 0.66; c[4] = 0;
    if (o[4] > 0) { for (let i = 0; i < 3; i++) c[i] = mix(c[i], [0.6, 0.38, 0.3][i] * (face.skin[0] / 0.53), 0.75 * o[4]); c[3] = mix(c[3], 0.42, o[4]); }
  };
  const bones = (o, w) => { const h = ramp(-o[1], -0.135, -0.075); w.footL = h; w.shinL = 1 - h; };
  const put = (o) => { o[0] = p[0] + F[0]; o[1] = max(0, p[1]); o[2] = p[2] + F[2]; };
  const material = cloth ? 'stocking' : 'skin';
  return [{
    name: 'foot', material, zoom: cloth ? 0.7 : 1.15, twin: true, cols: 14, rows: cloth ? steps(9) : [0, 0.1, 0.22, 0.38, 0.54, 0.68, 0.76, 0.84, 0.92, 1], bones, paint,
    at: (s, t, fine, o) => {
      const z = mix(-0.052, 0.128, clip((t - 0.13) / 0.62));
      const b = t < 0.24 ? -(1 - ramp(t, -0.03, 0.24)) * 0.999 : ramp(t, 0.62, 1.03) * 0.999;
      const start = [0.006 * ramp(z, 0.02, 0.1), 0.0185 - 0.007 * ramp(z, 0.05, 0.12), z];
      const d = about([0, 0, 1], [1, 0, 0], [0, 1, 0], s * TAU, b);
      const r = leave(whole, start, d, 0.09);
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      let nail = 0;
      if (!cloth) for (const q of toes) nail = max(nail, ramp(p[1], q[4] + q[6] * 0.4, q[4] + q[6] * 0.62) * bump(p[0] - q[3], q[6] * 1.02) ** 0.4 * ramp(p[2], q[5] - q[6] * 0.5, q[5] - q[6] * 0.3) * (1 - ramp(p[2], q[5] + q[6] * 0.55, q[5] + q[6] * 0.7)));
      if (fine) { const h = (cloth ? 0.0003 * weave(p[0] + p[2], p[1], 0.6) : 0.0004 * nail + 0.0004 * (noise(p[0] * 500, p[1] * 500, p[2] * 500) - 0.5)); for (let i = 0; i < 3; i++) p[i] += d[i] * h; }
      put(o); o[3] = 0.6 * ramp(p[2], 0.1, 0.15) + 0.5 * bump(p[2] + 0.06, 0.03); o[4] = nail;
    },
  }, {
    name: 'shin', material, zoom: 0.6, twin: true, cols: 10, rows: steps(4), bones, paint,
    at: (s, t, fine, o) => {
      const y = mix(0.058, spec.shin ?? 0.36, t);
      const start = [0, y, -0.02];
      const d = [cos(-s * TAU), 0, sin(-s * TAU)];
      const r = leave(leg, start, d, 0.075) + (fine ? 0.0004 * (noise(d[0] * 40, y * 400, d[2] * 40) - 0.5) : 0) - 0.0012 * (1 - ramp(t, 0, 0.2));
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      put(o); o[3] = 0; o[4] = 0;
    },
  }];
}

// ---------------------------------------------------------------------------
// Clothes. A ring of cloth is [y at the side, y in front, y behind, half width, depth in front, depth behind, z of its middle].
// ---------------------------------------------------------------------------

const NECK = [[1.498, 1.468, 1.505, 0.061, 0.055, 0.061, -0.018], [1.475, 1.451, 1.485, 0.085, 0.069, 0.077, -0.018], [1.453, 1.433, 1.461, 0.122, 0.083, 0.095, -0.018], [1.427, 1.405, 1.429, 0.16, 0.097, 0.109, -0.016], [1.389, 1.366, 1.385, 0.187, 0.109, 0.118, -0.013], [1.33, 1.318, 1.328, 0.196, 0.121, 0.123, -0.01], [1.25, 1.246, 1.25, 0.194, 0.128, 0.122, -0.008]];
const BELTED = [...NECK, [1.18, 1.176, 1.18, 0.188, 0.131, 0.119, -0.006], [1.145, 1.142, 1.145, 0.181, 0.126, 0.115, -0.005], [1.1, 1.1, 1.1, 0.167, 0.112, 0.105, -0.004], [1.05, 1.05, 1.05, 0.175, 0.119, 0.113, -0.004], [0.94, 0.94, 0.94, 0.19, 0.133, 0.133, -0.003], [0.75, 0.75, 0.75, 0.203, 0.15, 0.152, 0], [0.45, 0.45, 0.45, 0.217, 0.174, 0.174, 0.004], [0.2, 0.2, 0.2, 0.231, 0.193, 0.189, 0.006]];
const LOOSE = [...NECK.slice(0, 5), [1.33, 1.318, 1.328, 0.203, 0.134, 0.13, -0.01], [1.25, 1.246, 1.25, 0.209, 0.15, 0.135, -0.006], [1.1, 1.1, 1.1, 0.222, 0.169, 0.149, -0.002], [0.9, 0.9, 0.9, 0.245, 0.19, 0.174, 0], [0.6, 0.6, 0.6, 0.276, 0.218, 0.208, 0.003], [0.3, 0.3, 0.3, 0.302, 0.242, 0.236, 0.005]];
const OUTER = [[1.502, 1.474, 1.512, 0.068, 0.063, 0.071, -0.018], [1.483, 1.459, 1.493, 0.096, 0.079, 0.091, -0.018], [1.466, 1.442, 1.469, 0.142, 0.095, 0.109, -0.018], [1.449, 1.414, 1.438, 0.192, 0.111, 0.125, -0.016], [1.407, 1.374, 1.394, 0.234, 0.125, 0.137, -0.014], [1.335, 1.318, 1.33, 0.254, 0.139, 0.145, -0.012], [1.25, 1.246, 1.25, 0.26, 0.15, 0.15, -0.01], [1.1, 1.1, 1.1, 0.253, 0.157, 0.153, -0.008], [0.9, 0.9, 0.9, 0.247, 0.167, 0.166, -0.004], [0.6, 0.6, 0.6, 0.247, 0.192, 0.194, 0], [0.4, 0.4, 0.4, 0.249, 0.205, 0.209, 0.002]];

/** The same gown with no waist at all: from the chest it falls straight, and is a little wider at each height than above it. */
const UNDRAWN = [[1.33, 1.318, 1.328, 0.224, 0.136, 0.131, -0.01], [1.25, 1.246, 1.25, 0.247, 0.153, 0.138, -0.006], [1.1, 1.1, 1.1, 0.2555, 0.172, 0.152, -0.002], [0.9, 0.9, 0.9, 0.259, 0.191, 0.175, 0]];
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

const LINEN = hex(0xece6d9), WOOL = hex(0xe6dfd0), GOLD = [0.92, 0.62, 0.22];
const TECHEILES = hex(0x1a3f86), ARGAMAN = hex(0x7a2b52), SHANI = hex(0xa82a2c), SHESH = hex(0xeee7d8), INDIGO = hex(0x2f4272);
const cloth = (c, tone, o, deep = 0) => {
  const g = (0.955 + 0.09 * cloud(o[0] * 9, o[1] * 6, o[2] * 9)) * (1 + 0.16 * weave(o[0] + o[2] * 0.7, o[1])) * (1 + min(0, deep) * 9);
  for (let i = 0; i < 3; i++) c[i] = tone[i] * g;
  c[3] = 0.9; c[4] = 0;
};
const tint = (c, tone, k) => { for (let i = 0; i < 3; i++) c[i] = mix(c[i], tone[i], k); };

/** A robe from the neck to the hem. Its hem turns inward, so nobody looks through the cloth from below. */
function robe({ name = 'robe', material = 'cloth', form, folds, belt = null, tone = LINEN, relief = null, trim = null, rows = 22, cols = 48, hole = null, seed = 1, sleeves = 0.55, legs = 0.78, zoom = 1, loose = 1 }) {
  const lap = 0.045;
  const shape = (turn, v, fine, o) => {
    form.at(turn, v, o);
    const y = o[1];
    let f = hang(turn, y, folds);
    if (belt) f = f * ramp(abs(y - belt), 0.0, 0.2) + gather(turn, y, belt, seed) + (y > belt ? hang(turn, 1.9 * belt - 0.9 * y, { ...folds, top: belt, deep: folds.deep * 0.75, long: 0.3 }) * ramp(1.4 - y, 0, 0.16) * ramp(y - belt, 0, 0.1) : 0);
    f *= ramp(-y, -1.47, -1.36) * 0.9 + 0.1;
    const x = crease(o[0], y, o[2], loose) * ramp(-y, -1.47, -1.4);
    f += fine ? x : 0.7 * x;
    if (fine) f += 0.00035 * weave(o[0] + o[2] * 0.7, y) + (relief ? relief(turn, y, o) : 0);
    o[8] = f;
    form.off(turn, v, f - 0.009 * (1 - ramp(v, 0, 0.014)), o);
  };
  return {
    form, belt, shape, folds, legs,
    patch: {
      name, material, zoom, cols: Array.isArray(cols) ? cols : steps(cols), rows: [0, lap, ...steps(rows - 1).map((r) => lap + (1 - lap) * r).slice(1)], fold: lap, hole,
      at: (s, t, fine, o) => {
        const turn = (s - 0.5) * TAU;
        const inner = clip(1 - t / lap);
        shape(turn, inner > 0 ? 1 - (inner * 0.075) / form.long : 1 - clip((t - lap) / (1 - lap)), fine, o);
        const r = hypot(o[0], o[2]);
        const k = 1 - (0.014 * ramp(inner, 0, 0.25)) / r;
        o[0] *= k; o[2] *= k;
        o[7] = inner;
      },
      paint: (o, s, t, c) => { cloth(c, tone, o, o[8]); if (trim) trim(o, (s - 0.5) * TAU, c); if (o[7] > 0) for (let i = 0; i < 3; i++) c[i] *= 1 - 0.55 * ramp(o[7], 0, 0.4); },
      bones: (o, w) => drape(o, w, { sleeves, legs }),
    },
  };
}

/**
 * A dark cloth across the inside of a robe at the height `y`, like a shallow bowl. A robe is drawn from outside only, so an eye near the ground that looks up
 * through its hem would see through all of it, up to the neck and the chin. This is what such an eye sees instead. It moves with the robe round it.
 */
function inlay(name, over, y, { gap = 0.012, deep = 0.05 } = {}) {
  const v = over.form.level(y);
  return {
    name, material: 'cloth', zoom: 0.4, cols: steps(16), rows: [0, 1],
    at: (s, t, fine, o) => {
      over.form.off((s - 0.5) * TAU, v, -gap, o);
      const k = 1 - 0.9995 * t;
      o[0] *= k; o[1] -= deep * t; o[2] *= k;
    },
    paint: (o, s, t, c) => { for (let i = 0; i < 3; i++) c[i] = DARK[i]; c[3] = 0.95; c[4] = 0; },
    bones: (o, w) => drape(o, w, { legs: over.legs }),
  };
}

/**
 * The left sleeve, from inside its cuff to inside the shoulder. `tied` gathers a wide sleeve round the wrist, so that no arm is seen in it.
 * `closed`: the cloth goes on inward from the edge of the cuff and into the hand itself, all round, so that nobody sees into the sleeve.
 * `cap` makes the top wider: where no mantle lies over the shoulder, the sleeve comes out of the robe near the neck, at a flat angle, and leaves no step.
 */
function sleeve({ tied = 0, closed = false, cap = 0, name = 'sleeve', material = 'cloth', tone = LINEN, wide = 0, cuff = 0.012, trim = null, rows = 15, cols = 14, zoom = 0.95, seed = 2, thick = 0, under = 0.55 }) {
  const J = JOINT;
  const W = lerp3(J.hand, J.forearm, -cuff / 0.265);
  const path0 = [W, lerp3(J.hand, J.forearm, 0.5), lerp3(J.forearm, J.hand, 0.16), lerp3(J.forearm, J.upperArm, 0.14), lerp3(J.forearm, J.upperArm, 0.55), [0.1905, 1.285, -0.008], [0.1795, 1.331, -0.009], [0.162, 1.359, -0.01], [0.134, 1.377, -0.011], [0.088, 1.384, -0.012]];
  let long = 0;
  const marks = path0.map((p, i) => (long += i ? hypot(...sub(p, path0[i - 1])) : 0));
  const axis = [0, 1, 2].map((k) => curve(path0.map((p, i) => [marks[i], p[k]])));
  const elbow = marks[2] + 0.042, joint = marks[6];
  const girth = curve([[0, 0.0345 + wide], [0.1, 0.0365 + wide * 0.9], [elbow, 0.0495 + wide * 0.35], [elbow + 0.12, 0.0555 + wide * 0.2], [joint, 0.0575 + cap], [marks[7], 0.0535 + cap * 1.25], [marks[8], 0.0505 + cap], [long, 0.036]]);
  const lap = 0.085;
  const c = [0, 0, 0], d = [0, 0, 0];
  const cols1 = typeof cols === 'number' ? steps(cols) : cols;
  return {
    name, material, zoom, twin: true, fold: lap, cols: cols1, rows: [0, lap, ...steps(rows - 1).map((r) => lap + (1 - lap) * r).slice(1)],
    at: (s, t, fine, o) => {
      const inner = clip(1 - t / lap);
      const e = clip((t - lap) / (1 - lap)) * long + inner * (closed ? 0.009 : 0.05);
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
      let r = girth(e) + 0.0042 * rings + (0.0036 + wide * 0.16) * long2 + (0.0055 + wide * 0.06) * (noise(front * 2 + seed, out * 2, e * 13) - 0.5) + thick;
      const x2 = crease(front * 0.05 + seed, e * 1.1, out * 0.05, 0.8);
      r += fine ? x2 + 0.0003 * weave(a * 0.045, e) : 0.6 * x2;
      o[8] = 0.0042 * rings + 0.005 * long2;
      // A wide cuff hangs down behind the wrist.
      const sag = wide * 0.5 * (1 - ramp(e, 0.02, 0.2)) * (1 - tied * (1 - ramp(e, 0.02, 0.09)));
      r -= tied * (wide + 0.0035 + 0.0025 * (0.5 - 0.5 * cos(a * 11))) * (1 - ramp(e, 0.004, 0.075));
      // Room for the broad front of the wrist, where the thumb begins.
      r += 0.0065 * max(0, front) * (1 - ramp(e, 0.03, 0.12));
      r = closed ? mix(r, 0.004, inner) : r - inner * 0.006 * ramp(inner, 0, 0.2);
      for (let k = 0; k < 3; k++) o[k] = c[k] + (x[k] * front + y[k] * sin(a)) * r;
      o[2] -= sag; o[5] = e; o[7] = inner;
    },
    paint: (o, s, t, k) => { cloth(k, tone, o, o[8]); if (trim) trim(o, k); if (o[7] > 0) for (let i = 0; i < 3; i++) k[i] *= 1 - (closed ? 0.4 : 0.6) * ramp(o[7], 0, 0.35); },
    bones: (o, w) => {
      const e = o[5];
      const up = ramp(e, elbow - 0.05, elbow + 0.05), over = ramp(e, joint - 0.075, joint + 0.05);
      // The inner edge of a closed cuff lies inside the hand and goes with it.
      const palm = closed && o[7] > 0 ? mix(0.22, 1, o[7]) : 0.22 * (1 - ramp(e, 0.0, 0.045));
      // Where the sleeve goes under the robe it moves exactly as the robe does (`under`), so its end never shows.
      drape(o, w, { sleeves: under });
      for (const n in w) w[n] *= over;
      const arm = 1 - over;
      w.handL = arm * palm; w.forearmL = arm * (1 - palm) * (1 - up); w.upperArmL += arm * (1 - palm) * up;
    },
  };
}

/** A woven band round the waist, wound several times. */
function sash({ name = 'belt', material = 'trim', over, y, tall, turns, pattern, out = 0.006, cols = 44, zoom = 1.6, thick = 0.0034, metal = 0 }) {
  return {
    name, material, zoom, cols: steps(cols), rows: [0, 0.1, 0.5, 0.9, 1],
    at: (s, t, fine, o) => {
      const turn = (s - 0.5) * TAU;
      const u = clip((t - 0.06) / 0.88);
      const at0 = y - tall / 2 + u * tall + 0.0035 * sin(turn + 0.6);
      over.form.at(turn, over.form.level(at0), o);
      const edge = ramp(t, 0, 0.09) * ramp(-t, -1, -0.91);
      const f = (u * turns) % 1;
      const lap = fine ? thick * (1 - abs(2 * f - 1) ** 3) + thick * 0.35 * f : thick * 0.8;
      const h = -0.006 + (0.006 + out + lap) * edge + (fine ? 0.0004 * weave(turn * 0.17, at0, 1.3) + 0.0012 * (noise(sin(turn) * 9, cos(turn) * 9, floor(u * turns) * 5) - 0.5) : 0);
      const r = hypot(o[0], o[2]);
      o[0] *= 1 + h / r; o[2] *= 1 + h / r; o[1] = at0;
      o[3] = turn * 0.155; o[4] = f; o[5] = floor(u * turns);
    },
    paint: (o, s, t, c) => { pattern(c, o[3] + o[5] * 0.011, o[4]); c[3] = c[3] || 0.82; for (let i = 0; i < 3; i++) c[i] *= (1 + 0.2 * weave(o[3], o[1], 1.3)) * mix(0.7, 1, ramp(o[4], 0, 0.12)); c[4] = metal; },
    bones: (o, w) => drape(o, w, { legs: 0.5, sleeves: 0 }),
  };
}

/**
 * The end of a sash: it hangs in front over the folds of the robe, moves with the legs as much as the robe does, and lies looser lower down, where a step stirs it.
 * Its edges go a little into the robe. With `clear` they stay so far outside it, and no part of the one goes through the other.
 */
function hanging({ name, material = 'trim', over, x, wide, from, to, pattern, out = 0.007, rows = 14, zoom = 1.5, fringe = 0.035, slant = 0, clear = 0 }) {
  const lie = (px, y) => {
    let z = -1;
    const o = [];
    const v = over.form.level(y);
    for (let k = clear ? -3 : -2; k <= (clear ? 3 : 2); k++) {
      const q = px + k * 0.012;
      over.shape(Math.asin(max(-0.99, min(0.99, q / 0.19))), v, false, o);
      z = max(z, o[2]);
    }
    return z;
  };
  const table = curve(steps(24).map((t) => {
    const y = mix(to, from, t), px = x + slant * (from - y);
    const here = lie(px, y);
    return [y, max(here, (here * 2 + lie(px, y + 0.03) + lie(px, max(to, y - 0.03))) / 4) + 0.007 * ramp(from - y, 0.02, 0.3)];
  }));
  return {
    name, material, zoom, cols: [0, 0.12, 0.5, 0.88, 1], rows: steps(rows),
    at: (s, t, fine, o) => {
      const y = mix(to, from, t);
      const u = (clip((s - 0.08) / 0.84) - 0.5) * 2;
      const edge = ramp(s, 0, 0.11) * ramp(-s, -1, -0.89);
      const w = wide * (1 - 0.35 * ramp(y, from - 0.07, from));
      o[0] = x + slant * (from - y) + (u * w) / 2 + 0.002 * sin(y * 17 + x * 90);
      o[1] = y;
      o[2] = table(y) + out * edge + (clear || -0.004 * (1 - edge)) + 0.0012 * sin(u * 2 + y * 26) * edge + (fine ? 0.0004 * weave(o[0], y, 1.3) - (y < to + fringe ? 0.0016 * noise(o[0] * 1300, y * 30, 2) : 0) : 0);
      o[3] = y; o[4] = (u + 1) / 2; o[5] = y < to + fringe ? 1 : 0;
    },
    paint: (o, s, t, c) => {
      if (o[5]) { const g = 0.55 + 0.7 * noise(o[0] * 1300, o[1] * 30, 2); for (let i = 0; i < 3; i++) c[i] = SHESH[i] * g; c[3] = 0.9; c[4] = 0; return; }
      pattern(c, o[3], o[4]); c[3] = 0.82; c[4] = 0; for (let i = 0; i < 3; i++) c[i] *= 1 + 0.2 * weave(o[0], o[1], 1.3);
    },
    bones: (o, w) => drape(o, w, { sleeves: 0, legs: over.legs }),
  };
}

/** A small closed body, for a knot or a stone. */
function pebble({ name, material = 'trim', centre, radii, turn = 0, paint, relief = null, bones, twin = false, cols = 7, rows = 5, zoom = 1 }) {
  const [X, Y, Z] = [[cos(turn), 0, -sin(turn)], [0, 1, 0], [sin(turn), 0, cos(turn)]];
  return {
    name, material, zoom, twin, cols: steps(cols), rows: steps(rows), paint, bones,
    at: (s, t, fine, o) => {
      const [a, b] = [s * TAU, (t - 0.5) * PI * 0.998];
      const l = [sin(a) * cos(b), sin(b), cos(a) * cos(b)];
      const k = 1 + (fine && relief ? relief(l, s, t) : 0);
      for (let i = 0; i < 3; i++) o[i] = centre[i] + (X[i] * l[0] * radii[0] + Y[i] * l[1] * radii[1] + Z[i] * l[2] * radii[2]) * k;
      o[3] = l[0]; o[4] = l[1]; o[5] = l[2];
    },
  };
}

/** Avnet: techeiles, argaman, tola'as shani and shesh, woven in figures (Shemos 39:29). */
const avnet = (c, along, across) => {
  const f = clip(across);
  const a = abs(((along / 0.03) % 1 + 1) % 1 - 0.5) * 2;
  const m = abs(f - 0.5) * 2;
  let tone = SHESH;
  if (m > 0.86) tone = ARGAMAN;
  else if (m > 0.68) tone = TECHEILES;
  else if (m > 0.6) tone = SHESH;
  else { tone = SHANI; const d = a + m * 0.9; if (d < 0.72) tone = SHESH; if (d < 0.46) tone = TECHEILES; if (d < 0.2) tone = SHESH; if (d > 1.18) tone = ARGAMAN; }
  for (let i = 0; i < 3; i++) c[i] = tone[i]; c[3] = 0.82;
};
const plainSash = (dark, light) => (c, along, across) => { const m = abs(across - 0.5) * 2; const tone = m > 0.8 || (m < 0.3 && m > 0.12) ? light : dark; for (let i = 0; i < 3; i++) c[i] = tone[i]; c[3] = 0.85; };

/**
 * A wound cloth or cap on the head. `rim` gives its lower edge in front, at the side and behind, above the eyes. Below, it turns in by the share `inward` of
 * its radius: with 0.5 it ends inside the head and the neck all round, so that nobody looks up into it.
 */
function wrap({ name = 'hat', material = 'cloth', rim, top, half = [0.0865, 0.1, 0.103], swell = 0.12, crown = null, bands, slope = 0.5, thick = 0.005, tone = LINEN, stripe = null, cols = 26, rows = 10, zoom = 1.25, seed = 5, tilt = 0, nape = 0.06, temple = 0, bun = 0, inward = 0.15 }) {
  const wide = curve(crown ?? [[0, 1], [0.22, 1 + swell * 0.8], [0.5, 1 + swell], [0.72, 0.9], [0.88, 0.56], [1, 0]]);
  const tall = curve([[0, 0], [0.22, 0.3], [0.5, 0.66], [0.72, 0.88], [0.88, 0.98], [1, 1]]);
  return {
    name, material, zoom, cols: steps(cols), rows: [0, ...(inward > 0.2 ? [0.044] : []), 0.055, ...steps(rows - 1).map((r) => 0.055 + 0.945 * r).slice(1)], fold: 0.055,
    at: (s, t, fine, o) => {
      const turn = (s - 0.5) * TAU;
      const [sn, cs] = [sin(turn), cos(turn)];
      const inner = clip(1 - t / 0.055), u = clip((t - 0.055) / 0.945);
      const low = rim[1] + ((cs > 0 ? rim[0] : rim[2]) - rim[1]) * cs * cs;
      const round = noise(sn * 2 + seed, cs * 2, u * 3);
      const lane = u * bands + slope * cs + 0.35 * (round - 0.5) ;
      const f = lane - floor(lane), n = floor(lane);
      const roll = 1 - abs(2 * f - 1) ** 2.6;
      let h = thick * (roll - 0.35) + thick * 0.5 * (1 - f);
      h *= ramp(-u, -1, -0.8);
      if (!fine) h *= 0.8;
      else h += 0.0011 * (noise(sn * 7 + n * 3, cs * 7, f * 3.2 + n) - 0.5) * 2 + 0.0007 * sin(f * 17 + 9 * noise(sn * 3, cs * 3, n * 2.7)) * roll * noise(sn * 5, cs * 5, n + 9) + 0.0003 * weave(turn * 0.09, u * 0.2);
      const k = wide(u) * (1 - inward * ramp(inner, 0, 0.6)) * (1 - (cs < 0 ? nape * cs * cs * (1 - ramp(u, 0, 0.32)) : 0)) * (1 - temple * sn * sn * (1 - ramp(u, 0, 0.26)));
      o[0] = sn * (half[0] * k + h) + tilt * u;
      o[2] = EYE[2] - 0.014 + cs * ((cs > 0 ? half[1] : half[2]) * k + h);
      o[1] = EYE[1] + low + (top - low) * tall(u) + inner * 0.006 + h * 0.4 * u;
      // The gathered hair makes the cloth full behind.
      if (bun && cs < 0) { const b = bun * cs * cs * ramp(u, 0.02, 0.22) * ramp(-u, -0.72, -0.3); o[2] -= b; o[1] -= b * 0.3; }
      o[3] = f; o[4] = n; o[7] = inner; o[8] = h - thick * 0.4; o[5] = turn;
    },
    paint: (o, s, t, c) => {
      cloth(c, tone, o, o[8] * 0.6);
      if (stripe) stripe(c, o[3], o[4], o[5]);
      const g = mix(0.66, 1, ramp(o[3], 0, 0.1)) * (1 - 0.5 * ramp(o[7], 0, 0.5));
      for (let i = 0; i < 3; i++) c[i] *= g;
    },
    bones: (o, w) => { w.head = 1; },
  };
}

/** A mantle over the shoulders: a yoke, one sheet behind and two lappets in front. The arms come out at the sides. */
function mantle({ tone = WOOL, material = 'mantle', back = 0.43, front = 0.56, edge = 0.2, lappet = 0.7, stripes = null, folds, seed = 3, zoom = 0.8 }) {
  const form = loft(OUTER);
  const yoke = form.level(1.262);
  const behind = 1.9;
  /** The cloth rises over each arm from the lappet to the sheet behind. */
  const lower = (turn) => { const a = turn > PI ? TAU - turn : turn; const u = clip((a - lappet) / (behind - lappet)); return u > 0 && u < 1 ? form.level(1.262 + 0.082 * sin(PI * u) ** 0.8) : yoke; };
  const surface = (turn, v, out, fine, o) => {
    form.at(turn, v, o);
    const y = o[1];
    const f = hang(turn, y, folds) * ramp(-y, -1.47, -1.33) + 0.0055 * (abs(sin(turn * 5 + y * 13 * mix(1, -1, ramp(turn, PI - 0.5, PI + 0.5)) + seed)) - 0.6) * ramp(y, 1.1, 1.34) * ramp(-y, -1.49, -1.42) + crease(o[0], y, o[2], fine ? 1 : 0.6) + (fine ? 0.00045 * weave(o[0] + o[2] * 0.7, y, 0.8) : 0);
    o[8] = f;
    form.off(turn, v, f + out, o);
  };
  const paint = (o, s, t, c) => { cloth(c, tone, o, o[8] * 0.8); if (stripes) stripes(o, c); if (o[7] > 0) for (let i = 0; i < 3; i++) c[i] *= 1 - 0.45 * o[7]; };
  const bones = (o, w) => drape(o, w, { sleeves: 0.72, legs: 0.78 });
  // The seam lines of the yoke stand where the sheets below begin and end, so their edges share the same places.
  const lines = [...steps(5).map((x) => edge + (lappet - edge) * x), ...steps(5).slice(1).map((x) => lappet + (behind - lappet) * x)];
  const rear = steps(16).slice(1, -1).map((x) => behind + (TAU - 2 * behind) * x);
  const all = [...lines, ...rear, ...lines.map((x) => TAU - x).reverse()];
  const span = TAU - 2 * edge;
  const toS = (turn) => (turn - edge) / span;
  /** `lift` keeps the free edges slightly rounded, and the lining a little inside. */
  const sheet = (name, a, b, bottom, colsAt, rows) => {
    const outer = {
      name, material, zoom, cols: colsAt.map((x) => (x - a) / (b - a)), rows: steps(rows), paint, bones,
      at: (s, t, fine, o) => {
        const turn = a + (b - a) * s;
        const v = mix(form.level(bottom), yoke, t);
        const rim = min(1, min(s, 1 - s) * (b - a) / 0.05, (t * (1.262 - bottom)) / 0.02);
        // Lower down it hangs away from the folds of the tunic, which would come through it.
        surface(turn, v, 0.009 * ramp((1 - t) * (1.262 - bottom), 0.03, 0.25) - 0.004 * (1 - ramp(rim, 0, 1)), fine, o);
        o[7] = 0;
      },
    };
    // The middle of the back lies on the robe, so only the lining along its edges and its hem is ever seen.
    return [outer, name === 'back' ? { ...lining(outer, 0.0045), hole: (s, t) => s > 0.17 && s < 0.83 && t > 0.33 } : lining(outer, 0.0045)];
  };
  return [
    {
      name: 'yoke', material, zoom, cols: all.map(toS), rows: steps(5), paint, bones,
      at: (s, t, fine, o) => { const turn = edge + span * s; surface(turn, mix(lower(turn), 0, t), -0.007 * (1 - ramp(t, 0, 0.05)) * (lower(turn) < yoke ? 1 : 0) - 0.022 * (1 - ramp(1 - t, 0, 0.09)), fine, o); o[7] = 0; },
    },
    ...sheet('back', behind, TAU - behind, back, [behind, ...rear, TAU - behind], 9),
    ...sheet('lappetL', edge, lappet, front, lines.slice(0, 6), 8),
    ...sheet('lappetR', TAU - lappet, TAU - edge, front, lines.slice(0, 6).map((x) => TAU - x).reverse(), 8),
  ];
}
/** The inner side of a thin sheet. It uses the texture of its outer side. */
const lining = (outer, thick, shut = false) => ({ ...outer, name: `${outer.name}Inside`, share: outer.name, inside: thick, shut });

/** One tassel of tzitzis: five knots, then eight threads of white and techeiles, or all of white. */
function tzitzis(places, { material = 'trim', techeiles = true, wide = 1.25, bones = (o, w) => drape(o, w, { sleeves: 0, legs: 0.76 }) } = {}) {
  return {
    name: 'tzitzis', material, zoom: 1.3, cols: steps(5), rows: [0, 0.3, 0.58, 0.64, 1], copies: places,
    at: (s, t, fine, o) => {
      const a = s * TAU, y = -(1 - t) * 0.27;
      const knots = ramp(t, 0.58, 0.62);
      const r = wide * mix(0.0062 * (0.65 + 0.35 * ramp(-t, -0.55, -0.1)), 0.0032 + 0.0014 * abs(sin((t - 0.6) * 39)), knots) * (t > 0.985 ? 0.5 : 1);
      const thread = fine ? abs(sin(a * 4 + t * mix(3, 60, knots))) : 0.6;
      o[0] = cos(-a) * r * (0.7 + 0.3 * thread) + 0.002 * sin(t * 5); o[1] = y; o[2] = sin(-a) * r * (0.7 + 0.3 * thread);
      o[3] = floor((((a * 4 + t * mix(3, 60, knots)) / PI) % 8 + 8) % 8); o[4] = thread;
    },
    paint: (o, s, t, c) => { const tone = techeiles && o[3] === 2 ? TECHEILES : SHESH; for (let i = 0; i < 3; i++) c[i] = tone[i] * mix(0.5, 1, o[4]); c[3] = 0.88; c[4] = 0; },
    bones,
  };
}

// ---------------------------------------------------------------------------
// The garments of the Kohen Gadol
// ---------------------------------------------------------------------------

const wider = (rings, by) => rings.map((r) => [r[0] + by * 0.35, r[1] + by * 0.35, r[2] + by * 0.35, r[3] + by, r[4] + by, r[5] + by, r[6]]);
/** Efod, Cheshev and Choshen: gold thread with techeiles, argaman, shani and shesh (Shemos 28:6). */
const efodWeave = (c, along, across) => {
  const a = ((along / 0.024) % 1 + 1) % 1, b = ((across / 0.024) % 1 + 1) % 1;
  const n = (((floor(along / 0.024) + 2 * floor(across / 0.024)) % 4) + 4) % 4;
  const d = abs(a - 0.5) + abs(b - 0.5);
  let tone = [TECHEILES, SHANI, ARGAMAN, TECHEILES][n];
  let metal = 0;
  if (d < 0.17) tone = SHESH;
  if (min(a, b) < 0.13 || max(a, b) > 0.93 || abs(d - 0.36) < 0.035) { tone = GOLD; metal = 0.85; }
  for (let i = 0; i < 3; i++) c[i] = tone[i];
  c[3] = metal ? 0.42 : 0.84; c[4] = metal;
};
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
  let top = (rows.reduce((s, r) => s + r[1], 0) + space * (rows.length - 1)) / 2;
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
 */
function cutStone({ name, half, words, zoom, tone, bones, put, high, depth, veins = null }) {
  return {
    name, material: 'gems', zoom, cols: [0, 0.12, 0.88, 1], rows: [0, 0.14, 0.86, 1], bones,
    at: (s, t, fine, o) => {
      const [u, v] = [s * 2 - 1, t * 2 - 1];
      const x = u * sqrt(1 - 0.16 * v * v) * half[0], y = v * sqrt(1 - 0.16 * u * u) * half[1];
      const rim = min(clip((1 - abs(u)) / 0.24), clip((1 - abs(v)) / 0.28));
      const cut = fine ? ramp(words(x, y), -0.00016, 0.00022) : 0;
      const p = put(x, y, high * (fine ? min(1, rim * 1.06) : rim) - depth * cut);
      for (let i = 0; i < 3; i++) o[i] = p[i];
      o[3] = cut; o[4] = x / half[0]; o[5] = y / half[1]; o[6] = rim;
    },
    paint: (o, s, t, c) => {
      // Light goes into a clear stone and comes out at the far side: darker above, brighter below. The table is even, so that the names are clear.
      const edge = 1 - ramp(o[6], 0.7, 1);
      const deep = 0.82 + (0.3 * ramp(-o[5], -0.6, 0.9) + 0.2 * edge) + 0.3 * (cloud(o[0] * 160, o[1] * 160, o[2] * 160) - 0.5);
      for (let j = 0; j < 3; j++) c[j] = min(0.92, tone[j] * deep * (veins ? veins(o) : 1) + 0.004);
      c[3] = 0.2; c[4] = 0;
      if (o[3] > 0) cutInto(c, tone, o[3]);
    },
  };
}

function vestments(under, face) {
  // As the cloth under it does in front (`drape`).
  const chest = (o, w) => { const k = ramp(o[1], 1.1, 1.24); w.chest = k; w.spine = 1 - k; };
  // It hangs wider below the hands, where the Kesones moves under it with each step.
  const meilForm = loft(wider(BELTED, 0.014).map((r) => { const by = 0.012 * ramp(-r[1], -0.72, -0.42); return [...r.slice(0, 3), r[3] + by, r[4] + by, r[5] + by, r[6]]; }), 0.405);
  const { folds } = under;
  const slit = (turn, y) => y < 1.24 && abs(abs(turn) - PI / 2) < 0.07;
  /** Where the Efod starts at each side of the front, and its panel at each side of the back. Its hem, its top and the top of the panel. */
  const FRONT = 0.92, PANEL = PI - 0.82, HEM = 0.52, WAIST = 1.12, NECK = 1.345;
  // What the Efod hides of the Me'il is left out, but for a hand's breadth along the edges of the Efod.
  const underEfod = (turn, y) => (turn > FRONT + 0.24 && y > HEM + 0.09 && y < 1.095) || (turn > PANEL + 0.24 && y >= 1.095 && y < NECK - 0.07);
  const gap = [0.25 - 0.07 / TAU, 0.25 + 0.07 / TAU, 0.75 - 0.07 / TAU, 0.75 + 0.07 / TAU];
  const cols = [...new Set([...steps(44).filter((s) => gap.every((g) => abs(s - g) > 0.009)), ...gap])].sort((a, b) => a - b);
  const meil = robe({
    name: 'meil', material: 'meil', form: meilForm, folds, belt: 1.1, tone: TECHEILES, cols, rows: 18, seed: 2, sleeves: 0.35, legs: 0.74, zoom: 0.85, loose: 0.8,
    hole: (s, t) => { const turn = (s - 0.5) * TAU, y = meilForm.at(turn, 1 - clip((t - 0.045) / 0.955), [])[1]; return slit(turn, y) || underEfod(abs(turn), y); },
    trim: (o, turn, c) => {
      // All of it is techeiles (Shemos 28:31, Klei HaMikdash 9:3). Only the weave is closer at the woven lip of the opening for the head
      // (Shemos 28:32) and at the edges of the two panels.
      const y = o[1];
      const seam = y < 1.25 ? abs(abs(turn) - PI / 2) * 0.19 : 1;
      if (y > 1.462 - 0.012 * cos(turn) || seam < 0.026) { const k = 0.62 + 0.38 * abs(sin(y * 900 + turn * 260)); for (let i = 0; i < 3; i++) c[i] = TECHEILES[i] * k * 0.62; }
    },
  });
  const parts = [meil.patch];

  // Bells and pomegranates: seventy-two of each, a bell between every two pomegranates (Shemos 28:33-34, Zevachim 88b).
  const ring = [];
  const drop = [];
  for (let i = 0; i < 144; i++) {
    const side = floor(i / 72);
    const turn = side * PI + mix(-PI / 2 + 0.085, PI / 2 - 0.085, (i % 72 + 0.5) / 72);
    // On the straight piece of the hem between two columns, and flat along it, so that none of them turns into a fold of the hem.
    const s = (turn > PI ? turn - TAU : turn) / TAU + 0.5;
    const next = meil.patch.cols.findIndex((c) => c > s);
    const [a, b] = [next - 1, next].map((k) => { const o = []; meil.shape((meil.patch.cols[k] - 0.5) * TAU, 1, false, o); return o; });
    const o = lerp3(a, b, (s - meil.patch.cols[next - 1]) / (meil.patch.cols[next] - meil.patch.cols[next - 1]));
    const [nx, nz] = [a[2] - b[2], b[0] - a[0]].map((x) => x / hypot(a[2] - b[2], b[0] - a[0]));
    (i % 2 ? ring : drop).push({ move: [o[0] + nx * 0.0015, o[1] - 0.0101, o[2] + nz * 0.0015], turn: Math.atan2(nx, nz) });
  }
  const bead = (name, copies, outline, deep, paintBead) => ({
    name, material: 'trim', zoom: 3.2, cols: steps(6), rows: [0, 1], copies,
    at: (s, t, fine, o) => {
      const a = s * TAU, rho = 1 - t;
      const [x, y] = outline(a);
      o[0] = x * rho; o[1] = y * rho; o[2] = deep * (fine ? sqrt(max(0, 1 - rho * rho)) : t) - 0.001;
      o[3] = o[0]; o[4] = o[1]; o[5] = rho; o[6] = a;
    },
    paint: paintBead, bones: (o, w) => drape(o, w, { legs: 0.74, sleeves: 0 }),
  });
  parts.push(bead('bell', ring, (a) => { const y = sin(a); return [cos(a) * mix(0.0054, 0.0034, ramp(y, -0.5, 0.9)), y * 0.0088]; }, 0.0052, (o, s, t, c) => {
    const y = o[4]; const k = abs(y + 0.0052) < 0.0009 ? 0.6 : 1; const mouth = y < -0.0072;
    for (let i = 0; i < 3; i++) c[i] = mouth ? 0.08 : GOLD[i] * k; c[3] = 0.32; c[4] = mouth ? 0 : 1;
  }));
  parts.push(bead('rimon', drop, (a) => [cos(a) * 0.0062, sin(a) * (sin(a) < -0.86 ? 0.0092 : 0.0074)], 0.0062, (o, s, t, c) => {
    const n = ((floor((o[3] * 0.7 + o[4]) / 0.0021) % 3) + 3) % 3;
    const tone = [TECHEILES, ARGAMAN, SHANI][n]; const k = 0.75 + 0.5 * noise(o[3] * 2600, o[4] * 2600, 2);
    for (let i = 0; i < 3; i++) c[i] = tone[i] * k * 1.15; c[3] = 0.9; c[4] = 0;
  }));

  // Efod: an apron over the back and hips, open in front, with a panel up the back and two straps (Rashi on Shemos 28:6).
  const over = { form: meilForm, shape: meil.shape };
  /** The bones of the Me'il under a place of the Efod. `at` leaves that place of the Me'il in the last three numbers. */
  const asMeil = (o, w) => drape([o[9], o[10], o[11]], w, { sleeves: 0.35, legs: 0.74 });
  const lines = meil.patch.cols.map((s) => (s - 0.5) * TAU);
  const levels = meil.patch.rows.slice(1).map((t) => meilForm.at(PI, 1 - clip((t - 0.045) / 0.955), [])[1]);
  const inner = (list, a, b) => [0, ...list.map((x) => (x - a) / (b - a)).filter((k) => k > 0.012 && k < 0.988).sort((x, y) => x - y), 1];
  const sheet = (name, a, b, top, bottom, out) => {
    const outer = {
      name, material: 'trim', zoom: 0.95, cols: inner([...lines, ...lines.map((x) => x + TAU)], a, b), rows: inner(levels, bottom, top),
      at: (s, t, fine, o) => {
        const turn = a + (b - a) * s, v = meilForm.level(mix(bottom, top, t));
        const o2 = [];
        meil.shape(turn > PI ? turn - TAU : turn, v, false, o2);
        for (let i = 0; i < 3; i++) o[9 + i] = o2[i];
        const edge = ramp(min(s, 1 - s) * (b - a) * 0.19, 0, 0.006) * ramp(t * (top - bottom), 0, 0.006);
        const r = hypot(o2[0], o2[2]);
        const h = out * (0.62 + 0.38 * edge) + 0.009 * ramp(-o2[1], -0.78, -0.56) + (fine ? 0.0006 * weave(turn * 0.18, o2[1], 1.2) : 0);
        for (const i of [0, 2]) o[i] = o2[i] * (1 + h / r);
        o[1] = o2[1]; o[3] = turn * 0.186; o[4] = min(min(s, 1 - s) * (b - a) * 0.186, t * (top - bottom)); o[8] = o2[8];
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
  const apron = sheet('apron', FRONT, TAU - FRONT, WAIST, HEM, 0.014);
  // Of the lining one sees only what lies along the front edges and the hem.
  parts.push(apron, { ...lining(apron, 0.004), hole: (s, t) => s > 0.13 && s < 0.87 && t > 0.23 }, sheet('panel', PANEL, TAU - PANEL, NECK, 1.1, 0.013));
  parts.push(sash({ name: 'cheshev', over, y: 1.095, tall: 0.054, turns: 1, out: 0.019, thick: 0.002, cols: 40, zoom: 1.7, pattern: (c, along, across) => { efodWeave(c, along, across * 0.054); if (abs(across - 0.5) > 0.42) { for (let i = 0; i < 3; i++) c[i] = GOLD[i]; c[4] = 0.9; c[3] = 0.4; } } }));
  // `sash` clears the metal, so the gold thread of the Cheshev is laid on again here.
  { const band = parts.at(-1); const plain = band.paint; band.paint = (o, s, t, c) => { plain(o, s, t, c); const m = [0, 0, 0, 0, 0]; efodWeave(m, o[3] + o[5] * 0.011, o[4] * 0.054); c[4] = abs(o[4] - 0.5) > 0.42 ? 0.9 : m[4]; }; }
  const across = curve([[0, 0], ...BELTED.slice(0, 6).map((r, i) => [i + 1, r[3] + 0.012])]);
  const ridge = (x) => { let [lo, hi] = [0, meilForm.level(1.3)]; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (meilForm.at(PI / 2, m, [])[0] < x) lo = m; else hi = m; } return (lo + hi) / 2; };
  const onStrap = (x, q, out, o) => {
    const v = mix(ridge(x), meilForm.level(q > 0 ? 1.372 : 1.33), abs(q));
    const wide = meilForm.at(PI / 2, v, [])[0];
    const turn = Math.asin(min(1, (x / wide)) ** (1 / 0.9));
    const here = q > 0 ? turn : PI - turn;
    const own = [];
    meil.shape(here, v, false, own);
    meilForm.off(here, v, own[8] + out, o);
    for (let i = 0; i < 3; i++) o[9 + i] = own[i];
    return o;
  };
  parts.push({
    name: 'strap', material: 'trim', zoom: 1.6, twin: true, cols: [0, 0.12, 0.5, 0.88, 1], rows: steps(12),
    at: (s, t, fine, o) => { const edge = ramp(min(s, 1 - s), 0, 0.12); onStrap(0.104 + (0.5 - s) * -0.052, 1 - 2 * t, 0.003 + 0.007 * edge + (fine ? 0.0005 * weave(s * 0.05, t * 0.5, 1.3) : 0), o); o[3] = s * 0.052; o[4] = t * 0.4; },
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
    at: (s, t, fine, o) => {
      const [x, y] = [(s * 2 - 1) * (SX + 0.0042), (t * 2 - 1) * (SY + 0.0042)];
      const rim = min(ramp(min(s, 1 - s), 0, 0.09), ramp(min(t, 1 - t), 0, 0.09));
      const h = -0.0045 + 0.0088 * rim + (fine ? 0.0007 * rim * abs(sin((x + y) * 1500)) : 0);
      for (let i = 0; i < 3; i++) o[i] = seat[i] + right[i] * x + upward[i] * y + tilt[i] * h;
      o[3] = rim;
    },
    paint: (o, s, t, c) => { const k = 0.7 + 0.3 * o[3]; for (let i = 0; i < 3; i++) c[i] = GOLD[i] * k; c[3] = 0.32; c[4] = 1; },
  });
  const twinOf = (p, side) => (side === 'R' ? [-p[0], p[1], p[2]] : p);
  for (const side of ['R', 'L']) {
    const [mid, out, up] = [seat, tilt, upward].map((p) => twinOf(p, side));
    // To the right hand of the reader on both shoulders.
    const along = cross(up, out);
    const words = inscription(ON_SHOHAM[side].map((name) => [name, 0.0037]), 2 * SX - 0.007, 2 * SY - 0.0058, 0.38);
    parts.push(cutStone({
      name: `shoham${side}`, half: [SX, SY], words, zoom: 11, tone: [0.03, 0.027, 0.029], bones: onStrapOnly, high: 0.0046, depth: 0.0005,
      put: (x, y, h) => [0, 1, 2].map((i) => mid[i] + along[i] * x + up[i] * y + out[i] * (0.0048 + h)),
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
  parts.push({
    name: 'choshen', material: 'trim', zoom: 2, cols: [0, 0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95, 1], rows: [0, 0.05, 0.25, 0.5, 0.75, 0.95, 1], bones: chest,
    at: (s, t, fine, o) => {
      const [a, b] = [clip((s - 0.05) / 0.9), clip((t - 0.05) / 0.9)];
      const x = (a - 0.5) * 2 * HALF, y = (b - 0.5) * 2 * HALF;
      const down = s < 0.05 || s > 0.95 || t < 0.05 || t > 0.95 ? 1 - min(ramp(s, 0, 0.05), ramp(1 - s, 0, 0.05), ramp(t, 0, 0.05), ramp(1 - t, 0, 0.05)) : 0;
      let set = 9;
      for (let i = 0; i < 12; i++) { const [cx, cy] = place(i); const d = hypot(max(0, abs(x - cx) - GX + 0.006), max(0, abs(y - cy) - GY + 0.006)) - 0.006; set = min(set, d); }
      const rim = min(HALF - abs(x), HALF - abs(y));
      const h = fine ? 0.0022 * bump(set - 0.0014, 0.0028) + 0.0014 * bump(rim - 0.004, 0.004) + 0.0004 * weave(x, y, 1.3) + 0.0008 * bump(set - 0.0048, 0.0012) * abs(sin((x + y) * 1400)) : 0;
      const p = front(x, MID + y, h - 0.012 * down);
      for (let i = 0; i < 3; i++) o[i] = p[i];
      o[3] = set; o[4] = rim; o[5] = x; o[6] = y;
    },
    paint: (o, s, t, c) => {
      efodWeave(c, o[5] + 0.012, o[6] + 0.012);
      const gold = o[3] < 0.006 || o[4] < 0.0085;
      if (gold) { const k = o[3] < -0.001 ? 0.5 : 0.92 + 0.16 * noise(o[5] * 900, o[6] * 900, 1); for (let i = 0; i < 3; i++) c[i] = GOLD[i] * k; c[3] = 0.34; c[4] = 1; }
    },
  });
  for (let i = 0; i < 12; i++) {
    const [cx, cy] = place(i);
    const half = [GX - 0.0028, GY - 0.0028];
    const names = ON_CHOSHEN[i];
    // The names of the tribes are large. What is added on the first and the last stone is smaller, so these two have more of the picture.
    const words = inscription(names.map((name) => [name, names.length === 1 ? 0.0128 : names.length === 2 ? (name === 'בנימין' ? 0.0092 : 0.0068) : name === 'ראובן' ? 0.0078 : 0.0052]), 2 * half[0] - 0.0098, 2 * half[1] - 0.0084, names.length > 1 ? 0.36 : 0.32);
    parts.push(cutStone({
      name: `stone${i}`, half, words, zoom: names.length > 1 ? 10 : 5.5, tone: STONES[i], bones: chest, high: 0.0052, depth: 0.0007,
      put: (x, y, h) => front(cx + x, MID + cy + y, h + 0.0008),
      veins: i === 7 ? (o) => 0.88 + 0.24 * abs(sin(o[1] * 900 + 3 * noise(o[0] * 90, o[1] * 90, 2))) : null,
    }));
  }
  const cord = (name, a, b, r, gold) => {
    const axis = unit(sub(b, a)), x = unit(cross(axis, [0, 0, 1])), y = cross(axis, x);
    return {
      name, material: 'trim', twin: true, zoom: 1.2, cols: steps(4), rows: steps(2), bones: chest,
      at: (s, t, fine, o) => { const c = lerp3(a, b, t); const g = s * TAU; const q = r * (fine ? 0.75 + 0.4 * abs(sin(g + t * 46)) : 1); for (let k = 0; k < 3; k++) o[k] = c[k] + (x[k] * cos(g) + y[k] * sin(g)) * q + (k === 2 ? 0.004 * sin(t * PI) : 0); o[3] = abs(sin(g + t * 46)); },
      paint: (o, s, t, c) => { const tone = gold ? GOLD : TECHEILES; for (let k = 0; k < 3; k++) c[k] = tone[k] * mix(0.6, 1.05, o[3]); c[3] = gold ? 0.34 : 0.85; c[4] = gold ? 1 : 0; },
    };
  };
  parts.push(cord('chain', front(0.111, MID + 0.112, 0.004), onStrap(0.104, 0.62, 0.0135, []), 0.0028, true));
  parts.push(cord('lace', front(0.113, MID - 0.112, 0.003), add(meil.form.off(0.92, meilForm.level(1.13), 0.02, []), [0, 0, 0]), 0.0019, false));

  // Tzitz: a plate of pure gold, two fingers high, from ear to ear (Shabbos 63b, Shemos 28:36-38). The Name is not written out.
  const LOW = 0.0275, HIGH = 0.0655;
  const brow = (turn, y, out, o) => { const c = [0, y, -0.012], d = [sin(turn), 0, cos(turn)]; const r = reach(face.flesh, c, d, 0.19) + out; for (let i = 0; i < 3; i++) o[i] = c[i] + d[i] * r + EYE[i]; return o; };
  const upper = script('לה׳', 0.0112), lower = script('קדש', 0.0112);
  parts.push({
    name: 'tzitz', material: 'trim', zoom: 2.6, cols: steps(22), rows: [0, 0.08, 0.5, 0.92, 1], bones: (o, w) => { w.head = 1; },
    at: (s, t, fine, o) => {
      const turn = (s - 0.5) * 2.84;
      const y = mix(LOW, HIGH, clip((t - 0.06) / 0.88));
      const edge = ramp(t, 0, 0.08) * ramp(1 - t, 0, 0.08) * ramp(min(s, 1 - s), 0, 0.012);
      const x = turn * 0.098, m = y - (LOW + HIGH) / 2;
      const text = max(upper(x, m - 0.0022), lower(x, m + 0.0132));
      const raised = ramp(text, -0.0003, 0.0004);
      const rim = bump(min(t - 0.06, 0.94 - t) * (HIGH - LOW) - 0.0022, 0.0018);
      brow(turn, y, -0.002 + 0.0052 * edge + (fine ? 0.0011 * raised + 0.0007 * rim + 0.00018 * (noise(x * 500, y * 500, 3) - 0.5) : 0), o);
      o[3] = raised;
    },
    paint: (o, s, t, c) => { const k = mix(0.7, 1.08, o[3]); for (let i = 0; i < 3; i++) c[i] = min(1, GOLD[i] * k); c[3] = mix(0.42, 0.2, o[3]); c[4] = 1; },
  });
  parts.push({
    name: 'tzitzCord', material: 'trim', zoom: 0.9, cols: steps(12), rows: [0, 0.5, 1], bones: (o, w) => { w.head = 1; },
    at: (s, t, fine, o) => { const turn = mix(1.36, TAU - 1.36, s); brow(turn, 0.04 - 0.012 * sin(s * PI) + (t - 0.5) * 0.009, 0.0046 + 0.0034 * sin(t * PI) + (fine ? 0.0006 * sin(turn * 150 + t * 6) : 0), o); o[3] = sin(turn * 150 + t * 6); },
    paint: (o, s, t, c) => { for (let i = 0; i < 3; i++) c[i] = TECHEILES[i] * (0.85 + 0.25 * o[3]); c[3] = 0.85; c[4] = 0; },
  });
  return parts;
}

/** The third cord of the Tzitz, from the middle of the plate over the crown of the Mitznefes to the nape (Rashi on Shemos 28:37, the reading that is chosen at first). */
function crownCord(hat, face) {
  const line = (p) => {
    const o = [];
    if (p < 0.08) { const c = [0, mix(0.062, 0.082, p / 0.08), -0.012]; const r = reach(face.flesh, c, [0, 0, 1], 0.19) + 0.003; return [0, c[1] + EYE[1], c[2] + r + EYE[2]]; }
    const q = (p - 0.08) / 0.92;
    const t = q < 0.5 ? mix(0.1, 1, q * 2) : mix(1, 0.075, q * 2 - 1);
    hat.at(q < 0.5 ? 0.5 : 0, t, false, o);
    return [0, o[1], o[2]];
  };
  const middle = [0, EYE[1] + 0.09, EYE[2] - 0.014];
  return {
    name: 'crownCord', material: 'trim', zoom: 0.9, cols: [0, 0.5, 1], rows: steps(13), bones: (o, w) => { w.head = 1; },
    at: (s, t, fine, o) => {
      const p = line(t), way = unit(sub(line(min(1, t + 0.02)), line(max(0, t - 0.02))));
      let n = [0, way[2], -way[1]];
      if (dot(n, sub(p, middle)) < 0) n = n.map((x) => -x);
      const h = 0.001 + 0.0052 * sin(s * PI) + (fine ? 0.0005 * sin(t * 420 + s * 6) : 0);
      for (let i = 0; i < 3; i++) o[i] = p[i] + n[i] * h;
      // Seen from in front, the left side comes first.
      o[0] = (s - 0.5) * 0.0105;
      o[3] = sin(t * 420 + s * 6);
    },
    paint: (o, s, t, c) => { for (let i = 0; i < 3; i++) c[i] = TECHEILES[i] * (0.85 + 0.25 * o[3]); c[3] = 0.85; c[4] = 0; },
  };
}

/** A loose shawl: close round the neck, over both shoulders, and down to a point in front and behind. It hides the shape of the trunk. */
function shawl({ tone, stripe, material = 'mantle', seed = 6 }) {
  const form = loft(OUTER.map((q, i) => { const by = 0.004 + 0.02 * ramp(i, 2, 6) + 0.014 * ramp(i, 5, 8); return [q[0] + by * 0.35, q[1] + by * 0.35, q[2] + by * 0.35, q[3] + by, q[4] + by, q[5] + by, q[6]]; }));
  return [{
    name: 'shawl', material, zoom: 0.95, cols: steps(44), rows: [0, 0.05, 0.16, 0.28, 0.4, 0.52, 0.64, 0.74, 0.8, 0.86, 0.92, 0.97, 1], fold: 0.05,
    at: (s, t, fine, o) => {
      const turn = (s - 0.5) * TAU;
      const c = cos(turn);
      const inner = clip(1 - t / 0.05);
      const low = form.level(1.225 - 0.235 * abs(c) ** 1.7 - 0.02 * noise(sin(turn) * 3, c * 3, seed));
      const u = clip((t - 0.05) / 0.75);
      form.at(turn, mix(low, 0.03, u), o);
      const y = o[1];
      // Folds start at the shoulders and run together at the front, as in cloth that is pulled round the neck.
      let f = 0.004 + hang(turn, y, { n: 15, top: 1.48, deep: 0.03, seed, long: 0.4 }) + 0.006 * (abs(sin(4 * turn + 21 * y * Math.sign(turn) + seed)) - 0.6) * ramp(y, 1.1, 1.3) * abs(c);
      f += crease(o[0], y, o[2], fine ? 1 : 0.6) + (fine ? 0.0004 * weave(turn * 0.2, y, 0.8) : 0) - 0.01 * inner;
      form.off(turn, mix(low, 0.03, u), f, o);
      const roll = clip((t - 0.8) / 0.2);
      if (roll > 0) {
        // Two soft turns round the neck, up to the jaw.
        const h = 0.013 * abs(sin(roll * PI * 1.9 + 0.35 * sin(turn * 2 + 1))) + (fine ? 0.0022 * (noise(sin(turn) * 6, c * 6, roll * 9) - 0.5) : 0);
        const k = mix(0.074, 0.056, ramp(roll, 0.2, 1)) + h * (1 - ramp(roll, 0.86, 1)) - 0.012 * ramp(roll, 0.93, 1);
        const e = [sin(turn) * k, 1.487 + 0.042 * roll - 0.012 * c * (1 - roll), -0.017 + c * (k + (c > 0 ? 0.004 : 0.006))];
        const m = ramp(roll, 0, 0.22);
        for (let i = 0; i < 3; i++) o[i] = mix(o[i], e[i], m);
      }
      o[1] += inner * 0.03;
      o[7] = inner; o[8] = f - 0.004; o[5] = t; o[6] = roll;
    },
    paint: (o, s, t, c) => {
      cloth(c, tone, o, o[8] * 0.8);
      const d = (t - 0.05) * 0.42;
      if ((d > 0.024 && d < 0.043) || (d > 0.05 && d < 0.054) || (d > 0.013 && d < 0.017)) tint(c, stripe, 0.85);
      if (d >= 0 && d < 0.01) { const g = 0.6 + 0.55 * noise(s * 900, d * 60, 2); for (let i = 0; i < 3; i++) c[i] *= g; }
      if (o[7] > 0) for (let i = 0; i < 3; i++) c[i] *= 1 - 0.5 * ramp(o[7], 0, 0.4);
    },
    bones: (o, w) => {
      const up = ramp(o[1], 1.485, 1.535) * 0.5;
      drape(o, w, { sleeves: 0.6, legs: 0 });
      for (const k of Object.keys(w)) w[k] *= 1 - up;
      w.neck = up;
    },
  }];
}
/** The end of the head cloth, which falls from the nape over the back. */
function tail({ x, from, to, wide, tone, stripe, material, seed, form = loft(OUTER), off = 0.045, shut = false }) {
  const lie = curve(steps(12).map((t) => { const y = mix(to, from[1], t); const o = form.at(PI, form.level(min(1.46, y)), []); return [y, mix(o[2] - off, from[2], ramp(y, from[1] - 0.09, from[1]))]; }));
  const outer = {
    name: `tail${seed}`, material, zoom: 1.1, cols: [0, 0.25, 0.5, 0.75, 1], rows: steps(8),
    at: (s, t, fine, o) => {
      const y = mix(to, from[1], t), u = s * 2 - 1;
      const w = wide * (1 - 0.62 * ramp(y, from[1] - 0.12, from[1])) * (1 + 0.06 * sin(y * 19 + seed));
      // Seen from behind, the left edge comes first, so the cloth faces away from the back.
      o[0] = mix(x, from[0], ramp(y, to, from[1])) - (u * w) / 2;
      o[1] = y;
      o[2] = lie(y) - (shut ? 0.005 * sin(u * 1.3 + y * 5 + seed) ** 2 : 0.007 * abs(sin(u * 2.6 + y * 5 + seed))) + (fine ? 0.0012 * (noise(u * 6, y * 40, seed) - 0.5) + 0.0004 * weave(o[0], y) : 0);
      o[4] = t;
    },
    paint: (o, s, t, c) => { cloth(c, tone, o, 0); const d = t * (from[1] - to); if ((d > 0.02 && d < 0.034) || (d > 0.042 && d < 0.047) || (d > 0.055 && d < 0.069)) tint(c, stripe, 0.85); if (d < 0.012) { const g = 0.6 + 0.6 * noise(s * 170, d * 50, 1); for (let i = 0; i < 3; i++) c[i] *= g; } },
    bones: (o, w) => { const up = ramp(o[1], 1.44, 1.56); w.head = up; w.chest = 1 - up; },
  };
  return [outer, lining(outer, 0.003, shut)];
}

// ---------------------------------------------------------------------------
// The dress of our time, for the third House
// ---------------------------------------------------------------------------

/** Undyed cloth. Its own colour is a factor of the material (`tones` of a figure), and a dye of the viewer takes the place of that factor. */
const UNDYED = hex(0xeeeeee), SHIRT = hex(0xf1efe9), VELVET = [0.0085, 0.0085, 0.0105];
/** No mantle lies on these shoulders, so the garment itself goes on to where the sleeve begins, and the sleeve comes out from under it. */
const SHOULDERS = [[1.44, 1.414, 1.44, 0.166, 0.102, 0.114, -0.016], [1.402, 1.376, 1.394, 0.191, 0.113, 0.122, -0.013], [1.342, 1.326, 1.336, 0.203, 0.127, 0.129, -0.01]];
const SUIT = [...wider(NECK.slice(0, 3), 0.007), ...SHOULDERS, [1.25, 1.246, 1.25, 0.202, 0.137, 0.13, -0.008], [1.1, 1.1, 1.1, 0.19, 0.133, 0.121, -0.004], [1, 1, 1, 0.191, 0.134, 0.126, -0.002], [0.9, 0.9, 0.9, 0.2, 0.146, 0.142, 0], [0.8, 0.8, 0.8, 0.213, 0.156, 0.154, 0.002]];
/** The bones of a jacket. It lies close to the hips, so its hem goes with the thighs by most of their way. */
const suitBones = (o, w) => {
  drape(o, w, { sleeves: 0.55, legs: 0 });
  const share = 0.74 * ramp(-o[1], -1.01, -0.8), left = ramp(o[0], -0.11, 0.11);
  for (const n in w) w[n] *= 1 - share;
  w.thighL = share * left; w.thighR = share * (1 - left);
};
/** Worsted wool: fine lines that run across the thread. */
const twill = (a, b) => 0.5 * sin((a * 1.7 + b) * 2100) + 0.6 * (noise(a * 700, b * 700, 3) - 0.5);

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
  const shape = (turn, v, fine, o) => {
    form.at(turn, v, o);
    const y = o[1];
    // Soft folds between the button and the hips, and at the small of the back. A tailored back lies smooth.
    let f = 0.55 * crease(o[0], y, o[2], 0.8) * ramp(-y, -1.47, -1.4) + 0.0035 * hang(turn, y, { n: 7, top: 1.02, deep: 1, seed, long: 0.5 }) * ramp(-y, -1.0, -0.86);
    if (fine) {
      f += 0.00012 * twill(turn * 0.19, y);
      const e = flap(o);
      if (y < 0.99 && e > -0.004) f += 0.0016 * ramp(e, -0.0004, 0.0012) - 0.0007 * bump(e, 0.0012);
      // The seams of the back and of the sides, and the vent behind.
      const back = abs(abs(turn) - PI) * 0.18;
      f -= 0.0008 * bump(back, 0.0016) + 0.0007 * bump(abs(abs(turn) - 1.95) * 0.19, 0.0014) * ramp(-y, -1.3, -1.2);
      if (y < 0.98) f += 0.0014 * ramp(turn > 0 ? turn - PI : turn + PI, -0.002, 0.004) * (back < 0.05 ? 1 : 0) * ramp(-back, -0.05, -0.02);
    }
    o[8] = f;
    form.off(turn, v, f - 0.009 * (1 - ramp(v, 0, 0.014)), o);
  };
  const seen = (o) => o[8] * 0.5 - 0.0002;
  const wool = (c, o, along) => { const g = (0.97 + 0.06 * cloud(o[0] * 9, o[1] * 6, o[2] * 9)) * (1 + 0.07 * twill(along, o[1])) * (1 + min(0, seen(o)) * 14); for (let i = 0; i < 3; i++) c[i] = tone[i] * g; c[3] = 0.8; c[4] = 0; };
  const bones = suitBones;
  const lap = 0.04;
  const body = {
    name: 'jacket', material: 'cloth', zoom: 0.85, cols: [0, 0.012, 0.03, ...steps(36).slice(1, -1).map((x) => 0.03 + 0.94 * x), 0.97, 0.988, 1], rows: [0, lap, ...steps(18).slice(1).map((r) => lap + (1 - lap) * r)], fold: lap,
    at: (s, t, fine, o) => {
      const inner = clip(1 - t / lap), v = inner > 0 ? 1 - (inner * 0.05) / form.long : 1 - clip((t - lap) / (1 - lap));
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
      let line = max(bump(e, 0.0016), 0.6 * bump(o[6] - 0.006, 0.0012));
      if (o[1] < 1.36) line = max(line, bump(abs(abs(o[5]) - PI) * 0.18, 0.0018));
      for (let i = 0; i < 3; i++) c[i] *= (1 - 0.55 * line) * (1 - 0.6 * ramp(o[7], 0, 0.4));
    },
    bones,
  };
  /** A place of the lapel or the collar, `out` above the jacket. */
  const lie = (turn, v, out, o) => { shape(turn > PI ? turn - TAU : turn, v, false, o); form.off(turn, v, o[8] + out - 0.009 * (1 - ramp(v, 0, 0.014)), o); return o; };
  const lapel = {
    name: 'lapel', material: 'cloth', zoom: 1.05, twin: true, cols: [0, 0.07, 0.3, 0.55, 0.8, 0.94, 1], rows: steps(11), bones,
    at: (s, t, fine, o) => {
      const y = mix(BREAK, NOTCH, t);
      // From the fold at the front edge outward to the edge with its peak below the notch.
      const [x0, y0] = [open(y) - 0.0015, y], [x1, y1] = [open(y) + mix(0.004, 0.068, sin(min(1, t * 1.04) * PI * 0.5) ** 1.1), mix(BREAK, NOTCH - 0.045, t)];
      const [turn, v] = spot(mix(x0, x1, s), mix(y0, y1, s));
      const edge = min(s * 1.4, 1 - s, (1 - t) * 2.2);
      lie(turn, v, 0.0005 + 0.0065 * ramp(edge, -0.03, 0.1) + (fine ? 0.00012 * twill(s * 0.07, y) - 0.0004 * bump(min(1 - s, 1 - t) - 0.07, 0.018) : 0), o);
      o[5] = s * 0.07; o[6] = min(1 - s, (1 - t) * 3); o[8] = 0;
    },
    paint: (o, s, t, c) => { wool(c, o, o[5]); const k = 1 - 0.3 * bump(o[6] - 0.07, 0.02) - 0.35 * ramp(-s, -0.05, 0); for (let i = 0; i < 3; i++) c[i] *= k; },
  };
  // The collar is as broad as a hand is thick, and ends a little before the lapel: the notch.
  const low = 0.056 / form.long;
  const collar = {
    name: 'collar', material: 'cloth', zoom: 1, cols: steps(26), rows: [0, 0.08, 0.3, 0.52, 0.72, 0.84, 0.92, 1], bones,
    at: (s, t, fine, o) => {
      const u = clip(t / 0.76), over = clip((t - 0.76) / 0.24);
      const v = low * (1 - u);
      const e = turnOf(mix(0.088, OPEN - 0.001, u), v);
      const turn = mix(e, TAU - e, s);
      const edge = min(min(s, 1 - s) * 9, t * 3);
      lie(turn, v, 0.0005 + 0.0065 * ramp(edge, -0.05, 0.22) + (fine ? 0.00012 * twill(turn * 0.12, v) - 0.0004 * bump(edge - 0.28, 0.07) : 0), o);
      // Over the top and down between the jacket and the collar of the shirt.
      const r = hypot(o[0], o[2] + 0.018), k = 1 - (0.0105 * ramp(over, 0, 0.8)) / r;
      o[0] *= k; o[2] = (o[2] + 0.018) * k - 0.018; o[1] += 0.0055 * sin(over * PI) - 0.014 * over * over;
      o[5] = turn * 0.12; o[6] = edge; o[7] = over; o[8] = 0;
    },
    paint: (o, s, t, c) => { wool(c, o, o[5]); const k = (1 - 0.3 * bump(o[6] - 0.28, 0.08)) * (1 - 0.4 * o[7]); for (let i = 0; i < 3; i++) c[i] *= k; },
  };
  const shirt = {
    name: 'shirtFront', material: 'shirt', zoom: 1.1, cols: [0, 0.14, 0.27, 0.38, 0.46, 0.54, 0.62, 0.73, 0.86, 1], rows: steps(12), bones,
    at: (s, t, fine, o) => {
      const v = mix(form.level(0.965), 0, t);
      const y = form.at(0, v, own)[1];
      // It ends a little beyond the opening of the jacket. Out at the shoulders it would come through when he lifts his arms.
      const turn = (s * 2 - 1) * min(1.5, turnOf(0.1, v));
      form.off(turn, v, -0.0105 + 0.5 * crease(turn * 0.12, y, 0.3, 0.8), o);
      const x = o[0], button = ((1.412 - y) / 0.082 % 1 + 1.5) % 1 - 0.5;
      const disc = hypot(x, button * 0.082);
      if (fine) o[2] += 0.0007 * ramp(-abs(x), -0.017, -0.0155) - 0.0005 * bump(abs(x) - 0.0135, 0.0009) + 0.0011 * ramp(-disc, -0.0056, -0.0048) - 0.0006 * bump(disc - 0.0012, 0.0008) + 0.00015 * weave(x, y, 1.6);
      o[5] = abs(x); o[6] = disc;
    },
    paint: (o, s, t, c) => { for (let i = 0; i < 3; i++) c[i] = SHIRT[i] * (0.97 + 0.05 * cloud(o[0] * 12, o[1] * 9, 2)) * (1 - 0.28 * bump(o[5] - 0.0163, 0.0014) - 0.1 * bump(o[5] - 0.0135, 0.0009)); if (o[6] < 0.0062) { const k = o[6] > 0.0053 ? 0.6 : o[6] < 0.0014 ? 0.62 : 0.93; for (let i = 0; i < 3; i++) c[i] = SHIRT[i] * k; } c[3] = o[6] < 0.0056 ? 0.38 : 0.82; c[4] = 0; },
  };
  const buttons = BUTTONS.map((y, i) => {
    const at0 = []; body.at(0.03, lap + (1 - lap) * (1 - form.level(y)), false, at0);
    return pebble({ name: `button${i}`, material: 'cloth', centre: [0.004, y, at0[2] + 0.0015], radii: [0.0098, 0.0098, 0.0036], cols: 8, rows: 4, zoom: 1.2, bones, paint: (o, s, t, c) => { const d = hypot(o[3], o[4]); const k = d > 0.75 ? 0.5 : hypot(abs(o[3]) - 0.2, abs(o[4]) - 0.2) < 0.1 ? 0.12 : 0.34; for (let j = 0; j < 3; j++) c[j] = tone[j] * k; c[3] = 0.42; c[4] = 0; } });
  });
  // Below the buttons the two sides part, and from the side one sees the inside of the far one.
  const facing = { ...lining(body, 0.003), hole: (s, t) => (s > 0.13 && s < 0.87) || t > 0.42 };
  return [body, facing, lapel, collar, ...buttons, shirt];
}

/** A band of cloth round the neck, that folds over at its top. `fall` lets it come down again outside, open in front with two points, as on a shirt. */
function neckband({ name = 'neckband', material, tone, inside, top, low, wide, fall = null, z = -0.018, rough = 0.82 }) {
  const gap = fall ? 0.05 : 0;
  // Along the profile: up inside, over the top, and down outside.
  const profile = (u, front) => {
    const [ty, ly] = [top + (front > 0 ? -0.018 : 0.004) * front * front, low - (fall ? 0.026 * max(0, front) ** 6 : 0) + (front > 0 ? -0.02 : 0.004) * front * front];
    if (u > 0.78) { const k = (u - 0.78) / 0.22; return [inside + 0.0015 * (1 - k), mix(ty, ty - 0.012, k)]; }
    if (u > 0.6) { const k = (u - 0.6) / 0.18; return [mix(inside + 0.0062, inside + 0.0015, k), ty + 0.0022 * sin(k * PI)]; }
    const k = u / 0.6;
    return [mix(wide, inside + 0.0062, k ** 0.8), mix(ly, ty, k)];
  };
  return {
    name, material, zoom: 1.3, cols: fall ? [0, 0.018, 0.06, ...steps(22).slice(1, -1).map((x) => 0.06 + 0.88 * x), 0.94, 0.982, 1] : steps(26), rows: [0, 0.07, 0.24, 0.42, 0.6, 0.69, 0.78, 1],
    at: (s, t, fine, o) => {
      const turn = fall ? mix(gap * (1 + 2.4 * (1 - clip(t / 0.6))), TAU - gap * (1 + 2.4 * (1 - clip(t / 0.6))), s) : s * TAU;
      const front = cos(turn);
      const [r, y] = profile(t, front);
      const h = -0.0035 * (1 - ramp(t, 0, 0.07)) + (fine ? 0.0005 * bump(t - 0.09, 0.02) * -1 + 0.00015 * weave(turn * 0.07, y, 1.6) : 0) + (fall ? 0 : 0.0016 * (noise(sin(turn) * 3, front * 3, t * 4) - 0.5));
      o[0] = sin(turn) * (r + h); o[1] = y; o[2] = z + front * (r + h + (front > 0 ? 0.002 : 0.003)); o[3] = t; o[4] = turn;
    },
    paint: (o, s, t, c) => { const k = (1 - 0.22 * bump(t - 0.09, 0.03)) * (1 - 0.45 * ramp(t, 0.78, 1)) * (0.98 + 0.04 * noise(o[4] * 9, t * 9, 4)); for (let i = 0; i < 3; i++) c[i] = tone[i] * k; c[3] = rough; c[4] = 0; },
    bones: (o, w) => { const up = ramp(o[1], 1.47, 1.525) * 0.5; w.neck = up; w.chest = 1 - up; },
  };
}

/** The cuff of the shirt, which comes a finger's breadth out of the sleeve. */
function shirtCuff() {
  const T = unit(sub(JOINT.forearm, JOINT.hand));
  const x = unit([-T[0] * T[2], -T[1] * T[2], 1 - T[2] * T[2]]), y = cross(T, x);
  return {
    name: 'cuff', material: 'shirt', zoom: 1.1, twin: true, cols: steps(14), rows: [0, 0.2, 0.3, 0.62, 1], fold: 0.2,
    at: (s, t, fine, o) => {
      const inner = clip(1 - t / 0.2), e = mix(-0.0135, 0.034, clip((t - 0.2) / 0.8)) + inner * 0.02;
      const a = s * TAU, front = cos(a);
      const r = 0.0332 + 0.0078 * max(0, front) * (1 - ramp(e, 0.03, 0.12)) - 0.0035 * ramp(inner, 0, 0.3) - 0.0055 * ramp(e, 0.006, 0.03) + (fine ? 0.00015 * weave(a * 0.03, e, 1.6) - 0.0004 * bump(e + 0.008, 0.0009) : 0);
      for (let k = 0; k < 3; k++) o[k] = JOINT.hand[k] + T[k] * e + (x[k] * front + y[k] * sin(a)) * r;
      o[5] = e; o[7] = inner;
    },
    paint: (o, s, t, c) => { for (let i = 0; i < 3; i++) c[i] = SHIRT[i] * (1 - 0.14 * bump(o[5] + 0.008, 0.0011)) * (1 - 0.35 * o[7]); c[3] = 0.82; c[4] = 0; },
    bones: (o, w) => { const palm = 0.22 * (1 - ramp(o[5], 0, 0.045)) + 0.05 * (1 - ramp(o[5], -0.013, 0)); w.handL = palm; w.forearmL = 1 - palm; },
  };
}

/** The bones of trousers, and of what hangs beside them: each leg moves its own side. The hem lies on the foot or its shoe, so it goes all the way with it. */
const legBones = (o, w) => {
  const y = o[1], s = o[0] < 0 ? 'R' : 'L';
  const thigh = ramp(-y, -0.985, -0.83), shin = ramp(-y, -0.56, -0.424), foot = ramp(-y, -0.21, -0.095);
  w.pelvis = 1 - thigh; w[`thigh${s}`] = thigh * (1 - shin); w[`shin${s}`] = thigh * shin * (1 - foot); w[`foot${s}`] = thigh * shin * foot;
};
/** Tzitzis that come out from under a jacket: at its hem they move with it, and further down with the leg beside them. */
const besideLeg = (o, w) => {
  const jacket = {}, leg = {};
  suitBones(o, jacket); legBones(o, leg);
  const k = mix(0.45, 1, ramp(-o[1], -0.805, -0.745));
  for (const n of new Set([...Object.keys(jacket), ...Object.keys(leg)])) w[n] = mix(jacket[n] ?? 0, leg[n] ?? 0, k);
};
/** The left leg of the trousers. Its top lies under the jacket, where the two legs meet. */
function trousers({ tone, seed, hem = 0.052 }) {
  const [X, Z, wide, front, back] = [
    [[0.04, 0.0975], [0.49, 0.0955], [0.8, 0.095], [1.02, 0.09]], [[0.04, -0.008], [0.25, -0.012], [0.49, 0.003], [0.7, 0.004], [1.02, -0.002]],
    [[0.04, 0.0725], [0.2, 0.0675], [0.49, 0.0735], [0.7, 0.0815], [0.86, 0.087], [1.02, 0.085]], [[0.04, 0.0965], [0.2, 0.0805], [0.49, 0.079], [0.7, 0.089], [0.86, 0.0985], [1.02, 0.104]],
    [[0.04, 0.1195], [0.1, 0.1165], [0.2, 0.103], [0.36, 0.088], [0.49, 0.082], [0.7, 0.092], [0.86, 0.107], [1.02, 0.108]]].map((list) => curve(list));
  const lap = 0.045;
  return {
    name: 'trouser', material: 'trousers', zoom: 0.85, twin: true, cols: steps(20), rows: [0, lap, ...steps(16).slice(1).map((r) => lap + (1 - lap) * r)], fold: lap,
    at: (s, t, fine, o) => {
      const a = s * TAU, dx = -cos(a), dz = sin(a);
      const inner = clip(1 - t / lap), u = clip((t - lap) / (1 - lap));
      // The hem is a little higher over the foot than at the heel, where it falls behind the shoe.
      const y = mix(hem + (dz > 0 ? 0.018 : 0.011) * dz, 1.005, u) + inner * 0.03;
      const [cx, cz] = [X(y), Z(y)];
      let px = Math.sign(dx) * abs(dx) ** 0.95 * wide(y), pz = Math.sign(dz) * abs(dz) ** 0.95 * (dz > 0 ? front(y) : back(y));
      let r = hypot(px, pz);
      const [ux, uz] = [px / r, pz / r];
      // At the hips the two legs share one round shape.
      const k = ramp(y, 0.79, 0.93);
      if (k > 0) {
        const [A, B] = [0.176, (uz > 0 ? 0.106 : 0.112)];
        const [qa, qb, qc] = [(ux / A) ** 2 + (uz / B) ** 2, (cx * ux) / A ** 2, (cx / A) ** 2 - 1];
        r = mix(r, (-qb + sqrt(max(0, qb * qb - qa * qc))) / qa, k);
      }
      // The pressed fold before and behind, some slack at the knee, and the break over the foot.
      const line = ramp(-abs(ux), -0.2, 0) * ramp(-y, -0.84, -0.7);
      let f = 0.0035 * line + 0.6 * crease(cx + ux * 0.1, y, uz * 0.1 + seed, 0.9);
      f += 0.003 * sin(y * 105 + 2.2 * ux + 5 * noise(ux * 1.6, uz * 1.6, y * 7 + seed)) * (0.5 + 0.5 * uz) * bump(y - 0.15, 0.11) + 0.0026 * sin(y * 70 - 3 * abs(ux)) * (0.5 - 0.5 * uz) * bump(y - 0.5, 0.13);
      if (fine) f += 0.00012 * twill(a * 0.075, y) + 0.0012 * ramp(-abs(ux), -0.035, 0) * ramp(-y, -0.84, -0.7) - 0.0007 * bump(abs(uz) - 0.02, 0.018) * (1 - k);
      o[8] = f;
      r += f - 0.006 * ramp(inner, 0, 0.3);
      const middle = mix(0.0035, -0.004, ramp(y, 0.86, 0.91));
      if (ux < 0) r = min(r, (cx - middle) / -ux);
      o[0] = cx + ux * r; o[1] = y; o[2] = cz + uz * r; o[5] = a * 0.075; o[7] = inner;
    },
    paint: (o, s, t, c) => { const g = (0.97 + 0.06 * cloud(o[0] * 9, o[1] * 6, o[2] * 9)) * (1 + 0.07 * twill(o[5], o[1])) * (1 + min(0, o[8]) * 14) * (1 - 0.6 * ramp(o[7], 0, 0.4)); for (let i = 0; i < 3; i++) c[i] = tone[i] * g; c[3] = 0.8; c[4] = 0; },
    bones: legBones,
  };
}

/** A kippah of black velvet: six pieces with a seam between them, and a bound edge. It lies on the hair, a little towards the back. */
function kippah(face) {
  const C = [0, 0.03, -0.014], A = unit([0, cos(0.46), -sin(0.46)]), Z = cross([1, 0, 0], A);
  const RIM = 0.98, lap = 0.07;
  return {
    name: 'kippah', material: 'shirt', zoom: 1.2, cols: steps(24), rows: [0, lap, 0.13, 0.3, 0.48, 0.66, 0.84, 1], fold: lap,
    at: (s, t, fine, o) => {
      const turn = s * TAU, inner = clip(1 - t / lap), u = clip((t - lap) / (1 - lap));
      const b = RIM * (1 - u) - 0.03 * inner;
      const d = [0, 1, 2].map((i) => A[i] * cos(b) + ((i === 0 ? sin(turn) : 0) + Z[i] * cos(turn)) * sin(b));
      const seam = abs(((turn / TAU) * 6 + 0.5) % 1 - 0.5) * (TAU / 6) * sin(b) * 0.098;
      const edge = (RIM - b) * 0.098;
      let h = 0.0046 - 0.0025 * (1 - ramp(edge, 0, 0.012)) - 0.009 * ramp(inner, 0, 0.8) + 0.0012 * ramp(edge, 0, 0.004) * (1 - ramp(edge, 0.006, 0.0095));
      if (fine) h += -0.0008 * bump(seam, 0.0017) * ramp(edge, 0.008, 0.012) - 0.0005 * bump(edge - 0.009, 0.0012) + 0.00025 * (noise(d[0] * 260, d[1] * 260, d[2] * 260) - 0.5);
      const r = reach(face.flesh, C, d, 0.19) + h;
      for (let i = 0; i < 3; i++) o[i] = C[i] + d[i] * r + EYE[i];
      o[3] = seam; o[4] = edge; o[5] = noise(d[0] * 330, d[1] * 330, d[2] * 330); o[6] = cloud(d[0] * 16, d[1] * 16, d[2] * 16);
    },
    paint: (o, s, t, c) => { const k = (0.7 + 0.6 * o[5]) * (0.75 + 0.5 * o[6]) * (1 - 0.5 * bump(o[3], 0.0022) * (o[4] > 0.009 ? 1 : 0)) * (o[4] < 0.008 ? 1.5 : 1); for (let i = 0; i < 3; i++) c[i] = VELVET[i] * k; c[3] = o[4] < 0.008 ? 0.72 : 0.97; c[4] = 0; },
    bones: (o, w) => { w.head = 1; },
  };
}

/** What is sewn on a plain dress: a covered row of buttons down to the waist, a seam across the yoke, and the line of stitches above the hem. */
const sewn = (o) => {
  const [x, y] = [abs(o[0]), o[1]], front = o[2] > 0;
  const button = (((1.435 - y) / 0.066 + 0.5) % 1 + 1) % 1 - 0.5;
  return {
    row: front && y > 0.985 && y < 1.45 ? ramp(-x, -0.0165, -0.015) : 0, stitch: front && y > 0.985 && y < 1.45 ? bump(x - 0.0135, 0.0011) : bump(y - 0.062, 0.0016),
    button: front && y > 1.0 && y < 1.45 ? hypot(x, button * 0.066) : 1, yoke: bump(y - (front ? 1.305 + 0.12 * min(0.1, x) : 1.335), 0.0018) * ramp(-x, -0.175, -0.165),
  };
};

// ---------------------------------------------------------------------------
// The dress of the days of the Mishkan, of Shiloh and Givon, and of the First House
// ---------------------------------------------------------------------------

/** Darker threads in undyed cloth. A dye of the viewer lies over both, so the pattern stays in every colour. */
const shadeBy = (c, k) => { for (let i = 0; i < 3; i++) c[i] *= k; };
/** A woven border along a hem: a broad band of small lozenges between two narrow ones. `d` is the height above the edge, `along` the way beside it. */
const lozenges = (c, d, along) => {
  if (d < 0.012 || d > 0.074) return;
  if (d < 0.018 || (d > 0.024 && d < 0.028) || (d > 0.058 && d < 0.062) || d > 0.068) { shadeBy(c, 0.36); return; }
  if (d < 0.031 || d > 0.055) return;
  const a = abs((((along / 0.024) % 1) + 1) % 1 - 0.5) * 2, b = abs(d - 0.043) / 0.012;
  shadeBy(c, a + b < 0.42 ? 1 : a + b < 1 ? 0.34 : 0.72);
};
/** The sash is woven in one colour, light and dark, in a zigzag between two plain edges. */
const zigzag = (c, along, across) => {
  const m = abs(across - 0.5) * 2, a = abs((((along / 0.021) % 1) + 1) % 1 - 0.5) * 2;
  const k = m > 0.84 ? 0.42 : m > 0.72 ? 1 : abs(m / 0.72 - a) < 0.24 ? 0.4 : 0.92;
  for (let i = 0; i < 3; i++) c[i] = UNDYED[i] * k;
  c[3] = 0.85;
};

/**
 * A tunic that is open at both sides from the sash down, over a longer one. More than half of it is open and it has four corners, so it has tzitzis (Bamidbar
 * 15:38, Devarim 22:12). `under` is the form of the tunic below: both have the same folds and move with the same bones, so neither comes through the other.
 */
function openTunic({ form, folds, belt, tone, trim, seed, legs, material = 'mantle', rows = 11, cols = 46, zoom = 0.8 }) {
  const { shape } = robe({ form, folds, belt, seed, legs });
  const [top, low] = [form.level(belt + 0.004), form.level(belt - 0.012)];
  const paint = (o, s, t, c) => { cloth(c, tone, o, o[8]); trim(o, c); if (o[7] > 0) shadeBy(c, 1 - 0.45 * o[7]); };
  const bones = (o, w) => drape(o, w, { sleeves: 0.55, legs });
  const upper = {
    name: 'tunic', material, zoom, cols: steps(cols), rows: steps(rows), paint, bones,
    at: (s, t, fine, o) => { shape((s - 0.5) * TAU, mix(low, 0, t), fine, o); o[5] = 1; o[6] = 0; o[7] = 0; },
  };
  /** One of the two sheets below the sash. The opening is a hand wide at the hem. */
  const sheet = (name, middle) => {
    const outer = {
      name, material, zoom, cols: [0, 0.035, ...steps(14).slice(1, -1).map((x) => 0.035 + 0.93 * x), 0.965, 1], rows: [0, 0.03, ...steps(8).slice(1).map((x) => 0.03 + 0.97 * x)], paint, bones,
      at: (s, t, fine, o) => {
        const v = mix(1, top, t), gap = mix(0.17, 0.035, ramp(t, 0, 1) ** 0.8);
        const turn = middle + (s - 0.5) * (PI - 2 * gap);
        shape(turn, v, fine, o);
        const side = min(s, 1 - s) * PI * 0.22, up = t * (1 - top) * form.long;
        // The edges are rounded a little towards the cloth below.
        const k = 1 - (0.0035 * (1 - ramp(min(side, up), 0, 0.008))) / hypot(o[0], o[2]);
        o[0] *= k; o[2] *= k;
        o[5] = side; o[6] = up; o[7] = 0;
      },
    };
    return [outer, lining(outer, 0.0045)];
  };
  const [front, back] = [sheet('front', 0), sheet('back', PI)];
  const corner = ([patch], s) => { const o = []; patch.at(s, 0.035, false, o); const r = hypot(o[0], o[2]); return { move: [o[0] * (1 + 0.012 / r), o[1], o[2] * (1 + 0.012 / r)], turn: 0 }; };
  return { form, shape, belt, legs, parts: [upper, ...front, ...back], corners: [corner(front, 0.05), corner(front, 0.95), corner(back, 0.05), corner(back, 0.95)] };
}

/**
 * The simlah of a woman: a broad cloth, close round the neck and over both shoulders. In front it ends below the chest, and behind it falls below the hips.
 * The arms come out under it at the sides. It moves with the gown below it.
 */
const SIMLAH = OUTER.map((q, i) => { const [by, low] = [0.004 + 0.02 * ramp(i, 2, 6), ramp(i, 5, 8)], deep = by + 0.036 * low; return [q[0] + by * 0.35, q[1] + by * 0.35, q[2] + by * 0.35, q[3] + by + 0.027 * low, q[4] + deep, q[5] + deep, q[6]]; });
/** How much the cloth at this height goes with the neck: the collar of the simlah and the veil over it alike, so that neither comes through the other. */
const onNeck = (y) => 0.5 * ramp(y, 1.485, 1.535) + 0.3 * ramp(y, 1.535, 1.575);
function simlah({ tone, stripe, legs, material = 'mantle', seed = 6 }) {
  const form = loft(SIMLAH);
  // In front it is drawn up a little to the left shoulder, so its edge is lower on the right.
  const edge = (turn) => { const c = cos(turn); return 1.222 - (c > 0 ? 0.2 * c ** 2.4 - 0.05 * sin(2 * turn) * c : 0.54 * c ** 6 - 0.03 * bump(c + 0.45, 0.45)) - 0.012 * noise(sin(turn) * 3, c * 3, seed); };
  const fold = 0.045;
  return [{
    name: 'simlah', material, zoom: 0.9, cols: steps(46), rows: [0, fold, 0.13, 0.22, 0.31, 0.4, 0.49, 0.58, 0.67, 0.74, 0.8, 0.86, 0.92, 0.97, 1], fold,
    at: (s, t, fine, o) => {
      const turn = (s - 0.5) * TAU;
      const c = cos(turn);
      const inner = clip(1 - t / fold);
      const low = form.level(edge(turn));
      const u = clip((t - fold) / (0.8 - fold));
      form.at(turn, mix(low, 0.03, u), o);
      const y = o[1];
      let f = 0.004 + hang(turn, y, { n: 13, top: 1.47, deep: 0.03, seed, long: 0.6 }) + 0.0095 * (abs(sin(4.2 * turn - 15 * y + 1.3 * noise(turn * 2, y * 6, seed) + seed)) ** 0.7 - 0.6) * ramp(y, 1.02, 1.16) * ramp(-y, -1.46, -1.4) * ramp(c, 0.05, 0.5);
      f += crease(o[0], y, o[2], fine ? 1 : 0.6) + (fine ? 0.0004 * weave(turn * 0.2, y, 0.8) : 0) - 0.01 * inner;
      form.off(turn, mix(low, 0.03, u), f, o);
      const roll = clip((t - 0.8) / 0.2);
      if (roll > 0) {
        // One soft turn round the neck, up to the jaw all round, so that no neck is seen between it and the veil.
        const h = 0.012 * abs(sin(roll * PI * 1.35 + 0.3 * sin(turn * 2 + 2))) + (fine ? 0.0022 * (noise(sin(turn) * 6, c * 6, roll * 9) - 0.5) : 0);
        const k = mix(0.074, 0.056, ramp(roll, 0.2, 1)) + h * (1 - ramp(roll, 0.86, 1)) - 0.012 * ramp(roll, 0.93, 1);
        const e = [sin(turn) * k, 1.487 + (0.066 + 0.016 * (1 - c * c) - 0.002 * max(0, c)) * roll - 0.012 * c * (1 - roll), -0.017 + c * (k + (c > 0 ? 0.004 + 0.02 * c * roll : 0.006))];
        const m = ramp(roll, 0, 0.22);
        for (let i = 0; i < 3; i++) o[i] = mix(o[i], e[i], m);
      }
      o[1] += inner * 0.03;
      o[5] = u * (low - 0.03) * form.long; o[6] = turn * 0.2; o[7] = inner; o[8] = f - 0.004;
    },
    paint: (o, s, t, c) => {
      cloth(c, tone, o, o[8] * 0.8);
      const d = o[5];
      if (t > fold) stripe(c, d, o[6]);
      if (t > fold && d < 0.008) { const g = 0.6 + 0.55 * noise(s * 900, d * 60, 2); shadeBy(c, g); }
      if (o[7] > 0) shadeBy(c, 1 - 0.5 * ramp(o[7], 0, 0.4));
    },
    bones: (o, w) => {
      const up = onNeck(o[1]);
      drape(o, w, { sleeves: 0, legs });
      // Its sides lie on the arms and rise with them. Behind the shoulders it stays on the back.
      const on = ramp(abs(o[0]), 0.13, 0.255) * ramp(o[1], 1.02, 1.16) * ramp(o[2], -0.175, -0.045), s = o[0] > 0 ? 'L' : 'R';
      for (const k of Object.keys(w)) w[k] *= (1 - up) * (1 - on);
      w[`upperArm${s}`] = 0.8 * on * (1 - up); w[`shoulder${s}`] = 0.2 * on * (1 - up);
      w.neck = up;
    },
  }];
}

/**
 * The part of a head cloth that falls from the back of the head over the neck and the back, in one broad piece with loose folds. Its upper edge lies in the wound
 * part. `spread` is how far round it goes, on the head and on the back, in radians; `form` and `off` are what it lies on, and `nape` is room for a collar below it.
 */
function fall({ tone, stripe, form, off, to, from = 1.63, spread = [1.25, 0.62], half = [0.0855, 0.104], bun = 0, nape = 0, folds = 7, material = 'scarf', seed = 4, cols = 12, rows = steps(11) }) {
  const outer = {
    name: 'fall', material, zoom: 1, cols: steps(cols), rows,
    at: (s, t, fine, o) => {
      const y = mix(to, from, t), u = s * 2 - 1;
      // Behind it leaves the head lower down than at the sides, where it lies close to the neck.
      const lift = nape * (1 - u * u), m = ramp(y, 1.415 + lift, 1.55 + lift);
      const wide = mix(spread[1], spread[0], ramp(y, 1.39, 1.58)) * (1 - 0.06 * noise(y * 9, seed));
      const turn = PI + u * wide;
      const [sn, cs] = [sin(turn), cos(turn)];
      form.at(turn, form.level(min(1.41, y)), o);
      const deep = off + 0.012 * ramp(-y, -1.38, -1.15) + 0.009 * bump(y - 1.46, 0.1);
      const back = [o[0] * (1 + deep / 0.2), o[2] + cs * deep];
      // On the head it lies in the wound cloth, and over the gathered hair.
      const b = bun * cs * cs * ramp(y, 1.52, 1.6);
      const head = [sn * (half[0] - 0.003), EYE[2] - 0.014 + cs * (half[1] - 0.003) - b * 0.8];
      const wave = (0.0055 * (0.5 - abs(sin((u * folds * PI) / 2 + 1.4 * noise(y * 5, seed, u)))) + 0.0014 * sin(u * 5 + y * 19 + seed)) * (1 - ramp(y, 1.55, 1.62)) + (fine ? 0.0014 * (noise(u * 9, y * 30, seed) - 0.5) + 0.0004 * weave(u * wide * 0.17, y) : 0);
      o[0] = mix(back[0], head[0], m) + sn * wave; o[1] = y; o[2] = mix(back[1], head[1], m) + cs * wave;
      o[5] = t * (from - to); o[6] = u * wide * 0.17; o[7] = min(s, 1 - s) * 2 * wide * 0.17; o[8] = wave;
    },
    paint: (o, s, t, c) => { cloth(c, tone, o, min(0, o[8]) * 1.4); stripe(c, o[5], o[6], o[7]); if (o[5] < 0.012) shadeBy(c, 0.6 + 0.6 * noise(s * 520, o[5] * 50, 1)); },
    // Between the back and the head it goes with the neck, as does the collar below it.
    bones: (o, w) => {
      const up = onNeck(o[1]), on = ramp(o[1], 1.54, 1.62);
      drape(o, w, { sleeves: 0, legs: 0 });
      for (const k of Object.keys(w)) w[k] *= (1 - up) * (1 - on);
      w.neck = up * (1 - on); w.head = on;
    },
  };
  return [outer, lining(outer, 0.0035, true)];
}

// ---------------------------------------------------------------------------
// The nine people
// ---------------------------------------------------------------------------

const flip = (p) => [-p[0], p[1], p[2]];
const at0 = (x, y, z) => [x, EYE[1] + y, EYE[2] + z];
/** Heavier locks over the lower edge of a beard that ends `L` below the chin, and a sidelock before each ear (Vayikra 19:27). */
const fringe = (L, W, count, seed) => {
  const list = [];
  for (let i = 0; i < count; i++) {
    const a = (i / (count - 1) - 0.5) * 2;
    const from = at0(a * 0.03 * W, -0.1 - L * 0.62, 0.079 - 0.014 * a * a);
    list.push([from, at0(a * 0.027 * W, -0.156 - L * (1.02 - 0.18 * a * a) - 0.008 * noise(i * 3.7, seed), 0.066 - 0.012 * a * a), 0.0155 * W, seed + i]);
  }
  for (const s of [1, -1]) list.push([at0(s * 0.0725, 0.03, 0.007), at0(s * 0.0705, -0.062, 0.02), 0.0082, seed + 20 + s]);
  return list;
};

function figure(kind) {
  const barefoot = (face, spec = {}) => [...foot(spec, face)];
  if (kind === 'kohen_lavan') {
    const face = withField({ hair: 0x2a1d14, skin: 0xc28c63, beard: { length: 0.034, width: 1, curl: 0.45 }, low: -0.215, neck: 1, browHair: 1, age: 0.15 });
    const folds = { n: 12, top: 1.1, deep: 0.042, seed: 1.3 };
    const gown = robe({ form: loft(BELTED, 0.066), folds, belt: 1.1, tone: LINEN, rows: 24, cols: 52, seed: 1 });
    return {
      kind, tall: 1.75, parts: [face, ear({}, face), ...locks(fringe(0.034, 1, 7, 3), face), ...hand({}, face), ...barefoot(face), gown.patch, sleeve({ tone: LINEN, cap: 0.0085 }),
        sash({ over: gown, y: 1.102, tall: 0.082, turns: 4, pattern: avnet }),
        hanging({ name: 'endL', over: gown, x: 0.026, wide: 0.05, from: 1.075, to: 0.135, pattern: avnet, slant: 0.012 }), hanging({ name: 'endR', over: gown, x: -0.028, wide: 0.05, from: 1.075, to: 0.165, pattern: avnet, slant: -0.014, out: 0.0085 }),
        pebble({ name: 'knot', centre: [0, 1.092, gown.form.at(0, gown.form.level(1.092), [])[2] + 0.013], radii: [0.03, 0.026, 0.017], cols: 9, rows: 5, zoom: 1.6, relief: (l) => 0.1 * sin(l[0] * 7 + l[1] * 4), paint: (o, s, t, c) => { avnet(c, o[0] * 0.9 + 0.01, clip(0.5 + o[4] * 0.55)); c[4] = 0; }, bones: (o, w) => drape(o, w, { legs: 0, sleeves: 0 }) }),
        wrap({ rim: [0.05, 0.026, -0.012], top: 0.166, bands: 5, slope: 0.42, swell: 0.1, thick: 0.0055, crown: [[0, 1], [0.2, 1.05], [0.42, 1.0], [0.62, 0.86], [0.8, 0.62], [0.92, 0.36], [1, 0]] })],
    };
  }
  if (kind === 'kohen_gadol') {
    const face = withField({ hair: 0xb9b4ab, beard: { length: 0.062, width: 1.14, curl: 0.6, tone: 0xcfcbc4 }, skin: 0xba8762, low: -0.243, neck: 1, browHair: 1.25, age: 1, lipTone: 0x99594a, iris: 0x4b3524 });
    const folds = { n: 12, top: 1.1, deep: 0.026, seed: 2.1 };
    // The Kesones of the Kohen Gadol is woven in small boxes (tashbetz, Shemos 28:39).
    const boxes = (turn, y) => 0.0005 * (abs(sin(turn * 62)) + abs(sin(y * 330)));
    const form = loft(BELTED, 0.066);
    const gown = robe({
      name: 'kesones', form, folds, belt: 1.1, tone: LINEN, rows: 16, cols: 34, seed: 2, relief: boxes, zoom: 0.8, loose: 0.5,
      // It moves with the legs and the arms by as much as the Me'il over it.
      legs: 0.74, sleeves: 0.35,
      // The Me'il covers it from the collar down to the knee, but for the two slits at the sides. What nobody sees is left out.
      hole: (s, t) => { const turn = (s - 0.5) * TAU, y = form.at(turn, 1 - clip((t - 0.045) / 0.955), [])[1]; return y > 0.48 && y < 1.4 && abs(abs(turn) - PI / 2) > 0.4; },
    });
    const mitznefes = wrap({ rim: [0.079, 0.05, 0.004], top: 0.176, bands: 7, slope: 0.95, swell: 0.2, thick: 0.0065, crown: [[0, 1], [0.2, 1.16], [0.45, 1.2], [0.68, 1.04], [0.86, 0.66], [1, 0]], half: [0.087, 0.1, 0.104], cols: 28, seed: 8 });
    return {
      kind, tall: 1.78, parts: [face, ear({}, face), ...locks(fringe(0.062, 1.14, 7, 9), face), ...hand({}, face), ...barefoot(face), gown.patch, sleeve({ tone: LINEN, rows: 14, cols: 12, seed: 5, under: 0.35 }), ...vestments(gown, face),
        mitznefes, crownCord(mitznefes, face)],
    };
  }
  if (kind === 'levi') {
    const face = withField({ hair: 0x3f2a1a, skin: 0xb98058, beard: { length: 0.046, width: 0.98, curl: 0.7 }, low: -0.225, neck: 1, browHair: 1.05, age: 0.35, jaw: 0.96, nose: 1.06 });
    const folds = { n: 11, top: 1.1, deep: 0.028, seed: 3.3 };
    const border = (o, turn, c) => { const y = o[1]; if (o[7] === 0 && ((y > 0.105 && y < 0.15) || (y > 0.165 && y < 0.173) || (o[1] > 1.465 - 0.014 * cos(turn)))) tint(c, INDIGO, 0.88); };
    const gown = robe({ form: loft(BELTED, 0.07), folds, belt: 1.09, tone: hex(0xdfd2b8), rows: 20, cols: 46, seed: 3, trim: border, zoom: 0.8, legs: 0.76 });
    const stripes = (o, c) => { const y = o[1]; if ((y > 0.625 && y < 0.655) || (y > 0.67 && y < 0.678) || (y > 0.602 && y < 0.609)) tint(c, INDIGO, 0.86); };
    const cloak = mantle({ tone: hex(0xefe9dc), stripes, folds: { n: 20, top: 1.44, deep: 0.024, seed: 5.1, long: 0.6 } });
    return { kind, tall: 1.75, parts: [face, ear({}, face), ...locks(fringe(0.046, 0.98, 7, 5), face), ...hand({}, face), ...barefoot(face), gown.patch,
      sleeve({ tone: hex(0xdfd2b8), wide: 0.012, cuff: 0.02, seed: 7, trim: (o, c) => { if (o[7] === 0 && ((o[5] > 0.012 && o[5] < 0.036) || (o[5] > 0.044 && o[5] < 0.049))) tint(c, INDIGO, 0.88); } }),
      sash({ over: gown, y: 1.09, tall: 0.06, out: 0.0095, turns: 2, pattern: plainSash(INDIGO, WOOL), cols: 40 }), ...cloak, tassels(cloak, 0.43, 0.56),
      wrap({ nape: 0.13, rim: [0.05, 0.02, -0.022], top: 0.142, bands: 6, slope: 0.8, swell: 0.17, thick: 0.007, tone: hex(0xe9e2d2), seed: 11, stripe: (c, f) => { if (f > 0.72 && f < 0.84) tint(c, INDIGO, 0.8); }, material: 'mantle' })] };
  }
  if (kind === 'pilgrim_man') {
    const face = withField({ hair: 0x1d1510, skin: 0xb67c54, beard: { length: 0.022, width: 1.02, curl: 0.8 }, low: -0.205, neck: 1, browHair: 1.1, age: 0.2, jaw: 1.04, nose: 0.97 });
    const folds = { n: 12, top: 1.1, deep: 0.029, seed: 6.3 };
    const plain = hex(0xe4ded2);
    const gown = robe({ form: loft(BELTED, 0.085), folds, belt: 1.08, tone: plain, rows: 20, cols: 46, seed: 6, zoom: 0.8, legs: 0.76 });
    const stripes = (o, c) => { const y = o[1]; if ((y > 0.64 && y < 0.652) || (y > 0.664 && y < 0.676)) for (let i = 0; i < 3; i++) c[i] *= [0.42, 0.4, 0.42][i]; };
    const cloak = mantle({ tone: hex(0xd3c8b1), stripes, back: 0.4, front: 0.58, folds: { n: 18, top: 1.44, deep: 0.026, seed: 8.4, long: 0.6 }, seed: 9 });
    return { kind, tall: 1.74, parts: [face, ear({}, face), ...locks(fringe(0.022, 1.02, 7, 13), face), ...hand({}, face), ...barefoot(face), gown.patch, sleeve({ tone: plain, wide: 0.008, cuff: 0.024, seed: 9 }),
      sash({ over: gown, y: 1.08, tall: 0.056, out: 0.0095, turns: 2, pattern: plainSash(hex(0x6d4a33), hex(0xb99a72)), cols: 40 }), ...cloak, tassels(cloak, 0.4, 0.58),
      wrap({ nape: 0.14, rim: [0.047, 0.018, -0.026], top: 0.136, bands: 5, slope: 0.7, swell: 0.13, thick: 0.0072, tone: hex(0xd9d1c0), seed: 17, material: 'mantle' })] };
  }
  if (kind === 'shlishi_man') {
    // His hair shows all round the kippah, so the head goes on to the crown.
    const spec = { hair: 0x241910, skin: 0xc4936c, beard: { length: 0.014, width: 0.98, curl: 0.5 }, low: -0.2, top: 0.1225, temples: true, neck: 1, browHair: 1, age: 0.2, jaw: 1, nose: 1 };
    const face = withField(spec);
    face.rows = [...face.rows.filter((t) => t < 0.9), 0.9, 0.925, 0.948, 0.968, 0.985, 1];
    const corner = (x, z) => [{ move: [x, 0.838, z + 0.0035], turn: 0 }, { move: [x, 0.826, z - 0.0035], turn: 2.4 }];
    return { kind, tall: 1.75, tones: { cloth: hex(0x2b3142), trousers: hex(0x2b3142) }, parts: [face, ear({}, face), ...locks(fringe(0.014, 0.98, 7, 31), face), ...hand({}, face), ...barefoot(face, { shin: 0.23 }),
      ...suit({ tone: UNDYED, seed: 4.1 }), sleeve({ tone: UNDYED, wide: 0.0115, thick: -0.002, cuff: 0.001, cap: 0.003, seed: 33 }), shirtCuff(), trousers({ tone: UNDYED, seed: 2.7 }),
      neckband({ material: 'shirt', tone: SHIRT, inside: 0.0602, top: 1.516, low: 1.476, wide: 0.0775, fall: true }), kippah(face),
      // The four corners of his tallis katan hang out below the jacket, two at each side.
      tzitzis([corner(0.1755, 0.054), corner(0.1755, -0.05), corner(-0.1755, 0.054), corner(-0.1755, -0.05)].flat(), { material: 'shirt', techeiles: false, wide: 0.8, bones: besideLeg })] };
  }
  if (kind === 'shlishi_woman') {
    const face = withField({ hair: 0x2c1f17, covered: true, skin: 0xcf9e79, beard: null, low: -0.17, top: 0.092, neck: 0.86, browHair: 0.66, brow: 0.68, jaw: 0.88, nose: 0.86, lips: 1.12, lash: 1.2, full: 1.12, cheek: 0.96, lipTone: 0xa9695a, iris: 0x43382a });
    const relief = (turn, y, o) => { const { row, stitch, button, yoke } = sewn(o); return 0.0009 * row - 0.0004 * stitch - 0.0009 * yoke + 0.0018 * ramp(-button, -0.0068, -0.0048); };
    const seams = (o, turn, c) => { const { row, stitch, button, yoke } = sewn(o); const k = (1 - 0.35 * stitch - 0.45 * yoke) * (1 - 0.4 * bump(row - 0.5, 0.5)) * (1 - 0.4 * bump(button - 0.0068, 0.0014)); for (let i = 0; i < 3; i++) c[i] *= k; };
    const gown = robe({ form: loft([...NECK.slice(0, 3), ...SHOULDERS, ...LOOSE.slice(6)], 0.016), folds: { n: 11, top: 1.3, deep: 0.034, seed: 4.6, long: 1.05 }, tone: UNDYED, rows: 24, cols: 56, seed: 15, relief, trim: seams, legs: 0.6, loose: 0.6 });
    const folded = (c, f, n) => { const k = f > 0.7 ? 0.62 : n % 2 ? 0.86 : 1; for (let i = 0; i < 3; i++) c[i] *= k; };
    const scarf = { tone: UNDYED, material: 'scarf' }, behind = { ...scarf, stripe: UNDYED, form: gown.form, off: 0.026, shut: true };
    return { kind, tall: 1.64, tones: { cloth: hex(0x26364d), scarf: hex(0x77859a) }, parts: [face, ...hand({ handSize: 0.92, grip: 0.8 }, face), ...barefoot(face, { stocking: 0x232227 }), gown.patch,
      sleeve({ tone: UNDYED, wide: 0.016, thick: -0.002, cuff: 0.021, tied: 1, closed: true, cap: 0.003, seed: 19, rows: 16, cols: 14, trim: (o, c) => { if (o[7] === 0) { const k = 1 - 0.4 * bump(o[5] - 0.047, 0.0018); for (let i = 0; i < 3; i++) c[i] *= k; } } }),
      neckband({ material: 'cloth', tone: UNDYED, inside: 0.0515, top: 1.522, low: 1.466, wide: 0.0735, rough: 0.9 }),
      wrap({ inward: 0.55, temple: 0.13, rim: [0.052, -0.027, -0.082], top: 0.134, bands: 3.4, slope: 1.7, thick: 0.0058, crown: [[0, 1], [0.2, 1.045], [0.36, 1.03], [0.5, 0.95], [0.72, 0.68], [0.88, 0.36], [1, 0]], half: [0.0855, 0.1, 0.104], nape: 0.36, bun: 0.05, stripe: folded, cols: 28, rows: 12, seed: 27, ...scarf }),
      ...tail({ x: -0.046, from: [-0.016, 1.584, -0.09], to: 1.2, wide: 0.066, seed: 3, ...behind }), ...tail({ x: 0.044, from: [0.016, 1.58, -0.09], to: 1.26, wide: 0.06, seed: 6, ...behind })] };
  }
  if (kind === 'biblical_man') {
    const face = withField({ hair: 0x2b1b12, skin: 0xb07a50, beard: { length: 0.034, width: 1.05, curl: 0.68 }, low: -0.215, neck: 1, browHair: 1.12, age: 0.28, jaw: 1.02, nose: 1.04 });
    const folds = { n: 12, top: 1.1, deep: 0.03, seed: 9.2 };
    const plain = hex(0xe4ded2), legs = 0.76;
    // The upper end of the under-tunic lies below the sash. One sees it under the hem of the tunic, in the openings at the sides, and at the neck.
    const linen = robe({ name: 'linen', form: loft([...wider(BELTED.slice(9, -1), -0.007), ...wider(BELTED.slice(-1), 0.036)], 0.15), folds, belt: 1.08, tone: plain, rows: 12, cols: 46, seed: 36, zoom: 0.6, legs,
      hole: (s, t) => t > 0.42 && abs(abs(s - 0.5) * TAU - PI / 2) > 0.5 });
    const border = (o, c) => {
      const [side, up] = [o[5], o[6]];
      if (side < 1) { lozenges(c, up, o[0] > 0 === o[2] > 0 ? o[0] - o[2] : o[0] + o[2]); if (side > 0.004 && side < 0.0075 && up > 0.074) shadeBy(c, 0.4); }
      const [x, y] = [o[0], o[1]], collar = hypot(x, o[2] + 0.018) * 0.72 + (1.5 - y) * 0.7;
      if (side === 1 && ((collar < 0.0785 && collar > 0.071) || collar < 0.066)) shadeBy(c, 0.4);
      // It was opened a hand's breadth at the neck and bound.
      if (side === 1 && o[2] > 0 && y > 1.345) { if (abs(x) < 0.0016) shadeBy(c, 0.25); else if (abs(x) < 0.0075) shadeBy(c, 0.5); }
    };
    const tunic = openTunic({ form: loft([...wider(NECK.slice(0, 3), 0.007), ...SHOULDERS, ...wider(BELTED.slice(6, 11), 0.015), ...wider(BELTED.slice(11), 0.028)], 0.4), folds, belt: 1.08, tone: UNDYED, trim: border, seed: 36, legs });
    const cuff = (o, c) => { if (o[7] === 0) lozenges(c, o[5] + 0.004, o[0] + o[2]); };
    const woven = { material: 'sash', over: tunic, pattern: zigzag };
    const wound = (c, f, n) => { if (f > 0.7 && f < 0.78) shadeBy(c, 0.4); if (f > 0.83 && f < 0.87) shadeBy(c, 0.5); if (n % 2) shadeBy(c, 0.93); };
    return { kind, tall: 1.75, arms: 0.085, tones: { mantle: hex(0xa8553a), sash: hex(0x3f5674), scarf: hex(0xb99a62) }, parts: [face, ear({}, face), ...locks(fringe(0.034, 1.05, 7, 43), face), ...hand({}, face), ...barefoot(face), linen.patch,
      neckband({ material: 'cloth', tone: plain, inside: 0.0575, top: 1.512, low: 1.472, wide: 0.076, rough: 0.9 }), ...tunic.parts,
      sleeve({ material: 'mantle', tone: UNDYED, wide: 0.013, thick: -0.002, cuff: 0.03, cap: 0.003, tied: 0.35, closed: true, seed: 41, trim: cuff }),
      sash({ ...woven, y: 1.08, tall: 0.086, turns: 3, out: 0.0105, cols: 42 }),
      hanging({ ...woven, name: 'endL', x: 0.05, wide: 0.046, from: 1.055, to: 0.66, slant: 0.02, rows: 9, clear: 0.005 }), hanging({ ...woven, name: 'endR', x: 0.012, wide: 0.046, from: 1.055, to: 0.71, slant: -0.022, rows: 9, out: 0.0085, clear: 0.005 }),
      pebble({ name: 'knot', material: 'sash', centre: [0.032, 1.074, tunic.form.at(0.17, tunic.form.level(1.074), [])[2] + 0.017], radii: [0.03, 0.027, 0.016], cols: 9, rows: 5, zoom: 1.6, relief: (l) => 0.1 * sin(l[0] * 7 + l[1] * 4), paint: (o, s, t, c) => { zigzag(c, o[0] * 0.9 + 0.01, clip(0.5 + o[4] * 0.55)); c[4] = 0; }, bones: (o, w) => drape(o, w, { legs: 0, sleeves: 0 }) }),
      tzitzis(tunic.corners, { wide: 1.75, bones: (o, w) => drape(o, w, { sleeves: 0, legs }) }),
      wrap({ nape: 0.14, rim: [0.047, 0.014, -0.034], top: 0.127, bands: 3.2, slope: 1.25, swell: 0.11, thick: 0.0072, tone: UNDYED, stripe: wound, seed: 47, material: 'scarf' }),
      ...fall({ tone: UNDYED, form: tunic.form, off: 0.02, to: 1.2, from: 1.625, spread: [0.95, 0.55], bun: 0.016, seed: 5, folds: 5, cols: 10, rows: steps(9), stripe: (c, d) => { if ((d > 0.02 && d < 0.034) || (d > 0.042 && d < 0.047)) shadeBy(c, 0.4); } })] };
  }
  if (kind === 'biblical_woman') {
    // A dark neckband goes from her jaw into the collar and ends above the cloth that closes it, so there is no skin below her face that an eye could find.
    const face = withField({ hair: 0x2c1f17, covered: true, skin: 0xbd8860, beard: null, low: -0.134, banded: true, top: 0.092, neck: 0.86, browHair: 0.72, brow: 0.7, jaw: 0.89, nose: 0.92, lips: 1.08, lash: 1.25, full: 1.08, cheek: 0.93, lipTone: 0x9f5c4b, iris: 0x3d2a1c });
    const legs = 0.6;
    // Its neck reaches up into the collar of the simlah, so that nobody sees her neck between the two from below.
    const gown = robe({ form: loft([[1.556, 1.546, 1.56, 0.058, 0.063, 0.058, -0.018], [1.498, 1.468, 1.505, 0.063, 0.066, 0.063, -0.018], ...LOOSE.slice(1, 5), ...UNDRAWN, ...LOOSE.slice(9)], 0.016), folds: { n: 12, top: 1.22, deep: 0.036, seed: 3.9, long: 0.96 }, tone: UNDYED, rows: 24, cols: 56, seed: 51, legs,
      trim: (o, turn, c) => { if (o[7] === 0) lozenges(c, o[1] - 0.022, turn * 0.29); } });
    const veil = { tone: UNDYED, material: 'scarf' };
    const over = (c, f, n) => { if (n === 0 && f > 0.42 && f < 0.5) shadeBy(c, 0.42); if (n % 2) shadeBy(c, 0.94); };
    const stripes = (c, d) => { if ((d > 0.022 && d < 0.046) || (d > 0.056 && d < 0.062) || (d > 0.01 && d < 0.015)) shadeBy(c, 0.42); };
    return { kind, tall: 1.63, arms: 0.15, tones: { cloth: hex(0x7a4a38), mantle: hex(0xcdb58c), scarf: hex(0x46607a) }, parts: [face, ...hand({ handSize: 0.92, grip: 0.8 }, face), ...barefoot(face, { stocking: 0x26242b }), gown.patch, inlay('atHips', gown, 1), inlay('atCollar', gown, 1.486, { gap: 0.002, deep: 0.02 }),
      sleeve({ tone: UNDYED, wide: 0.02, thick: -0.001, cuff: 0.021, tied: 1, closed: true, seed: 57, rows: 16, cols: 14, trim: (o, c) => { if (o[7] === 0) lozenges(c, o[5] - 0.012, o[0] + o[2]); } }),
      ...simlah({ tone: UNDYED, stripe: stripes, legs, seed: 8 }),
      wrap({ inward: 0.55, temple: 0.13, rim: [0.051, -0.026, -0.078], top: 0.137, bands: 2.6, slope: 1.6, swell: 0.1, thick: 0.0062, half: [0.0855, 0.1, 0.104], nape: 0.36, bun: 0.044, stripe: over, cols: 28, rows: 12, seed: 63, ...veil }),
      ...fall({ ...veil, form: loft(SIMLAH), off: 0.03, to: 1.0, from: 1.66, spread: [1.78, 0.62], bun: 0.044, nape: 0.035, seed: 7, folds: 7, rows: [0, 0.12, 0.26, 0.4, 0.52, 0.6, 0.66, 0.72, 0.78, 0.84, 0.91, 1], stripe: stripes })] };
  }
  // All of her hair is under the cloth, so the model has none.
  const face = withField({ hair: 0x2c1f17, covered: true, skin: 0xc4926b, beard: null, low: -0.17, top: 0.092, neck: 0.86, browHair: 0.74, brow: 0.72, jaw: 0.9, nose: 0.88, lips: 1.1, lash: 1.3, full: 1.1, cheek: 0.9, lipTone: 0xa4604f, iris: 0x4d3420 });
  const folds = { n: 13, top: 1.36, deep: 0.036, seed: 7.7, long: 1.1 };
  const OLIVE = hex(0x8f8a63), SAND = hex(0xcdb58c), WINE = hex(0x7d3f42), CREAM = hex(0xe2d6bd);
  const border = (o, turn, c) => { const y = o[1]; if (o[7] === 0 && ((y > 0.05 && y < 0.082) || (y > 0.096 && y < 0.102) || (y > 0.033 && y < 0.039))) tint(c, WINE, 0.8); };
  const gown = robe({ form: loft(LOOSE, 0.016), folds, tone: OLIVE, rows: 24, cols: 56, seed: 7, trim: border, legs: 0.6 });
  const scarf = (c, f, n) => { if (f > 0.16 && f < 0.24) tint(c, CREAM, 0.8); if (f > 0.3 && f < 0.36) tint(c, CREAM, 0.75); if (n % 2 && f > 0.62 && f < 0.78) tint(c, SAND, 0.85); };
  return { kind, tall: 1.63, parts: [face, ...hand({ handSize: 0.92, grip: 0.8 }, face), ...barefoot(face, { stocking: 0x2b2a31 }), gown.patch,
    sleeve({ tone: OLIVE, wide: 0.021, cuff: 0.021, tied: 1, closed: true, seed: 12, rows: 16, cols: 14, trim: (o, c) => { if (o[7] === 0 && ((o[5] > 0.014 && o[5] < 0.036) || (o[5] > 0.044 && o[5] < 0.049))) tint(c, WINE, 0.8); } }),
    ...shawl({ tone: SAND, stripe: WINE }),
    wrap({ temple: 0.13, rim: [0.051, -0.024, -0.062], top: 0.142, bands: 7, slope: 1.5, swell: 0.1, thick: 0.0065, half: [0.0855, 0.1, 0.104], nape: 0.36, bun: 0.042, tone: WINE, stripe: scarf, material: 'scarf', cols: 28, rows: 12, seed: 23 }),
    ...tail({ x: -0.035, from: [-0.012, 1.588, -0.088], to: 1.1, wide: 0.085, tone: WINE, stripe: CREAM, material: 'scarf', seed: 2 }),
    ...tail({ x: 0.05, from: [0.012, 1.582, -0.086], to: 1.19, wide: 0.075, tone: WINE, stripe: CREAM, material: 'scarf', seed: 5 })] };
}
/** The head, with its field for whatever lies on the brow. */
function withField(spec) {
  const made = head(spec);
  return { ...made, rows: headRows(spec), cols: headCols() };
}
/** Finer lines at the eyes, the nose and the mouth. */
const headCols = () => [0, 0.09, 0.17, 0.235, 0.285, 0.325, 0.355, 0.38, 0.402, 0.42, 0.437, 0.453, 0.468, 0.484, 0.5].flatMap((x) => (x === 0.5 ? [x] : [x, 1 - x])).sort((a, b) => a - b);
function headRows(spec) {
  return spec.beard
    ? [0, 0.05, 0.11, 0.17, 0.23, 0.29, 0.34, 0.385, 0.42, 0.452, 0.482, 0.512, 0.54, 0.57, 0.6, 0.63, 0.66, 0.69, 0.717, 0.744, 0.772, 0.802, 0.835, 0.87, 0.93, 1]
    : [0, 0.06, 0.12, 0.17, 0.22, 0.262, 0.3, 0.335, 0.37, 0.4, 0.43, 0.46, 0.49, 0.525, 0.56, 0.6, 0.64, 0.675, 0.705, 0.735, 0.765, 0.8, 0.835, 0.87, 0.93, 1];
}
/** Tzitzis hang from the two corners behind and from the front corner of each lappet. */
function tassels(cloak, back, front) {
  const of = (name) => cloak.find((p) => p.name === name);
  const corner = (patch, s) => { const o = []; patch.at(s, 0.055, false, o); return { move: [o[0], o[1], o[2] + (o[2] > 0 ? 0.004 : -0.004)], turn: 0 }; };
  return tzitzis([corner(of('back'), 0.045), corner(of('back'), 0.955), corner(of('lappetL'), 0.14), corner(of('lappetR'), 0.86)]);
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
 * The rest of one whose arms lean out from the shoulders by `lean`, in radians, so that his hands hang beside a wide garment and not in it. The hands
 * keep the way they look, as the gait takes it for granted. It gives the places of the bones, and moves a point and its direction as they do.
 */
function armsOut(lean) {
  const J = JOINT, [c, s] = [cos(lean), sin(lean)];
  const about = (p, side) => { const [x, y] = [p[0] - side * J.upperArm[0], p[1] - J.upperArm[1]]; return [side * J.upperArm[0] + x * c - side * y * s, J.upperArm[1] + side * x * s + y * c, p[2]]; };
  const wrist = sub(about(J.hand, 1), J.hand);
  const withHand = (p, side) => add(p, [side * wrist[0], wrist[1], wrist[2]]);
  return {
    bones: BONES.map(([name, parent, head, tail]) => {
      const side = name.endsWith('L') ? 1 : -1, end = name.slice(0, -1);
      if (end === 'hand') return [name, parent, withHand(head, side), withHand(tail, side)];
      if (end === 'forearm') return [name, parent, about(head, side), about(tail, side)];
      return end === 'upperArm' ? [name, parent, head, about(tail, side)] : [name, parent, head, tail];
    }),
    move: (p, n, w) => {
      const all = Object.values(w).reduce((sum, x) => sum + x, 0);
      let [q, m, rest] = [[0, 0, 0], [0, 0, 0], 1];
      for (const side of [1, -1]) {
        const of = side > 0 ? 'L' : 'R', turns = ((w[`upperArm${of}`] ?? 0) + (w[`forearm${of}`] ?? 0)) / all, moves = (w[`hand${of}`] ?? 0) / all;
        q = add(add(q, about(p, side), turns), withHand(p, side), moves);
        m = add(m, [n[0] * c - side * n[1] * s, side * n[0] * s + n[1] * c, n[2]], turns);
        rest -= turns;
      }
      const stays = rest - ((w.handL ?? 0) + (w.handR ?? 0)) / all;
      return [add(q, p, stays), unit(add(m, n, rest))];
    },
  };
}

/** Turns the surfaces of a figure into a plain mesh, its textures (without occlusion) and a dense mesh for Blender. */
function sample(model, size) {
  const scale = model.tall / 1.75;
  const parts = model.parts.map((p) => ({ ...p, cols: Array.isArray(p.cols) ? p.cols : steps(p.cols), rows: Array.isArray(p.rows) ? p.rows : steps(p.rows) }));
  const byName = new Map(parts.map((p) => [p.name, p]));
  const o = new Array(12).fill(0);
  const point = (part, s, t, fine) => { o.fill(0, 3); part.at(s, t, fine, o); return [o[0], o[1], o[2]]; };
  const posed = model.arms ? armsOut(model.arms) : null;

  // ---- The plain grid of each part ----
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
    const centre = (r) => { let q = [0, 0, 0]; for (let k = 0; k < nc - 1; k++) q = add(q, P[r * nc + k], 1 / (nc - 1)); return q; };
    for (let i = 0; i < N.length; i++) {
      let n = N[i];
      const long = hypot(...n);
      const r = floor(i / nc);
      const pole = (r === 0 || r === nr - 1) && hypot(...sub(P[r * nc], P[r * nc + floor(nc / 2)])) < 4e-4 && hypot(...sub(P[r * nc], P[r * nc + floor(nc / 4)])) < 4e-4;
      if (pole) { n = sub(P[r * nc], centre(r === 0 ? 1 : nr - 2)); N[i] = unit(n); if (part.turned) N[i] = N[i].map((x) => -x); } else N[i] = long > 1e-12 ? n.map((x) => x / long) : [0, 1, 0];
      if (part.turned) N[i] = N[i].map((x) => -x);
    }
    const material = (r, c) => {
      if (typeof part.material === 'string') return part.material;
      point(part, (part.cols[c] + part.cols[c + 1]) / 2, (part.rows[r] + part.rows[r + 1]) / 2, true);
      return part.material(o);
    };
    for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) M.push(part.hole?.((part.cols[c] + part.cols[c + 1]) / 2, (part.rows[r] + part.rows[r + 1]) / 2) ? null : material(r, c));
    part.grid = { P, N, W, M, nc, nr };
    let [w, h, a, b] = [0, 0, 0, 0];
    for (let r = 1; r < nr - 1 || r === 1; r++) { let l = 0; for (let c = 1; c < nc; c++) l += hypot(...sub(P[min(nr - 1, r) * nc + c], P[min(nr - 1, r) * nc + c - 1])); w += l; a++; }
    for (let c = 0; c < nc; c += 2) { let l = 0; for (let r = 1; r < nr; r++) l += hypot(...sub(P[r * nc + c], P[(r - 1) * nc + c])); h += l; b++; }
    part.size = [(w / a) * part.zoom, (h / b) * part.zoom];
  }

  // ---- Charts ----
  const pad = max(3, Math.round(size / 205));
  const own = parts.filter((p) => !p.share);
  const spots = pack(own.map((p) => ({ w: p.size[0], h: p.size[1] })), size, pad);
  own.forEach((p, i) => { p.spot = spots[i]; });
  for (const p of parts) if (p.share) p.spot = byName.get(p.share).spot;

  // ---- The plain mesh ----
  const meshes = {};
  /** The other hand, sleeve and foot, for their shade only. */
  const others = { pos: [], tris: [] };
  /** The place in the texture, for both forms. */
  const chartPoint = ({ x, y, w, h, turned }, s, t) => (turned ? [(x + t * h) / size, (y + s * w) / size] : [(x + s * w) / size, (y + t * h) / size]);
  const emit = (part, put, mirror, inside) => {
    const { P, N, W, M, nc, nr } = part.grid;
    const at = new Map();
    const reverse = part.turned !== mirror !== inside;
    const vertex = (mesh, name, i) => {
      const key = `${name}:${i}`;
      if (at.has(key)) return at.get(key);
      let p = P[i], n = N[i];
      if (inside) { const rim = Number(i % nc === 0 || i % nc === nc - 1 || i < nc); p = add(p, n, -(part.inside ?? 0) * (rim ? (part.shut ? 0 : 0.35) : 1)); n = n.map((v) => -v); }
      let bones = W[i];
      if (put) { p = put.at(p); n = put.turnBy(n); const w2 = {}; part.bones([...p, ...new Array(9).fill(0)], w2, 0, 0); bones = w2; }
      if (posed) [p, n] = posed.move(p, n, bones);
      if (mirror) { p = flip(p); n = flip(n); bones = swap(bones); }
      const id = mesh.pos.length / 3;
      mesh.pos.push(p[0] * scale, p[1] * scale, p[2] * scale);
      mesh.nor.push(...n);
      mesh.uv.push(...chartPoint(part.spot, part.cols[i % nc], part.rows[floor(i / nc)]));
      mesh.bones.push(bones);
      at.set(key, id);
      return id;
    };
    for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) {
      const name = M[r * (nc - 1) + c];
      if (!name) continue;
      const mesh = (meshes[name] ??= { pos: [], nor: [], uv: [], bones: [], tris: [] });
      const [a, b, d, e] = [r * nc + c, r * nc + c + 1, (r + 1) * nc + c + 1, (r + 1) * nc + c];
      for (const f of [[a, b, d], [a, d, e]]) {
        const [p, q, z] = f.map((i) => P[i]);
        if (hypot(...cross(sub(q, p), sub(z, p))) < 1e-11) continue;
        const ids = f.map((i) => vertex(mesh, name, i));
        mesh.tris.push(...(reverse ? [ids[0], ids[2], ids[1]] : ids));
      }
    }
  };
  for (const part of parts) {
    const inside = part.inside !== undefined;
    if (part.copies) for (const { move, turn } of part.copies) { const [c, s] = [cos(turn), sin(turn)]; const turnBy = (n) => [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c]; emit(part, { turnBy, at: (p) => add(turnBy(p), move) }, false, inside); } else emit(part, null, false, inside);
    if (part.twin) {
      emit(part, null, true, inside);
      const { nc, nr } = part.grid, base = others.pos.length / 3;
      const P = posed ? part.grid.P.map((p, i) => posed.move(p, part.grid.N[i], part.grid.W[i])[0]) : part.grid.P;
      for (const p of P) others.pos.push(-p[0] * scale, p[1] * scale, p[2] * scale);
      for (let r = 0; r < nr - 1; r++) for (let k = 0; k < nc - 1; k++) { const a = base + r * nc + k; others.tris.push(a, a + 1, a + nc + 1, a, a + nc + 1, a + nc); }
    }
  }

  // ---- The full form at each texel, and the dense mesh ----
  const albedo = Buffer.alloc(size * size * 3), normal = Buffer.alloc(size * size * 3, 128), orm = Buffer.alloc(size * size * 3);
  for (let i = 0; i < size * size; i++) normal[i * 3 + 2] = 255;
  const srgb = new Uint8Array(65536);
  for (let i = 0; i < 65536; i++) { const v = i / 65535; srgb[i] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); }
  const dense = { pos: [], uv: [], quads: [] };
  /** Texels that lie inside another part of the same skin. */
  const buried = new Uint8Array(size * size);
  const c = [0, 0, 0, 0, 0];
  for (const part of own) {
    const { x: X, y: Y, w, h, turned } = part.spot;
    const { P: LP, N: LN, nc } = part.grid;
    const [W, H] = [w + 2, h + 2];
    const F = new Float64Array(W * H * 3);
    const S = new Float64Array(w * h * 5);
    const J = part.joined ? new Array(w * h) : null;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let s = (i - 0.5) / w;
      const t = clip((j - 0.5) / h);
      if (!part.closed) s = clip(s);
      o.fill(0, 3);
      part.at(s, t, true, o);
      const k = j * W + i;
      F[k * 3] = o[0]; F[k * 3 + 1] = o[1]; F[k * 3 + 2] = o[2];
      if (i > 0 && j > 0 && i <= w && j <= h) { c.fill(0); part.paint(o, s, t, c); const q = ((j - 1) * w + i - 1) * 5; for (let m = 0; m < 5; m++) S[q + m] = c[m]; if (J) J[q / 5] = part.joined(o); }
    }
    const colOf = [], rowOf = [];
    for (let i = 0, k = 0; i < w; i++) { const s = (i + 0.5) / w; while (k < part.cols.length - 2 && s > part.cols[k + 1]) k++; colOf.push(k); }
    for (let j = 0, k = 0; j < h; j++) { const t = (j + 0.5) / h; while (k < part.rows.length - 2 && t > part.rows[k + 1]) k++; rowOf.push(k); }
    const write = (i, j, q) => {
      const [column, row] = turned ? [X + j, size - 1 - (Y + i)] : [X + i, size - 1 - (Y + j)];
      const at = (row * size + column) * 3;
      if (column < 0 || column >= size || row < 0 || row >= size) return;
      for (let m = 0; m < 3; m++) { albedo[at + m] = q.a[m]; normal[at + m] = q.n[m]; }
      orm[at + 1] = q.r; orm[at + 2] = q.m;
      if (q.buried) buried[row * size + column] = 1;
    };
    const cells = new Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const g = (a, b) => { const k = (b * W + a) * 3; return [F[k], F[k + 1], F[k + 2]]; };
      let n = cross(sub(g(i + 2, j + 1), g(i, j + 1)), sub(g(i + 1, j + 2), g(i + 1, j)));
      const [ci, cj] = [colOf[i], rowOf[j]];
      const [s0, s1, t0, t1] = [part.cols[ci], part.cols[ci + 1], part.rows[cj], part.rows[cj + 1]];
      const a = ((i + 0.5) / w - s0) / (s1 - s0), b = ((j + 0.5) / h - t0) / (t1 - t0);
      const [i00, i10, i11, i01] = [cj * nc + ci, cj * nc + ci + 1, (cj + 1) * nc + ci + 1, (cj + 1) * nc + ci];
      const first = a >= b;
      const alongS = first ? sub(LP[i10], LP[i00]) : sub(LP[i11], LP[i01]);
      const alongT = first ? sub(LP[i11], LP[i10]) : sub(LP[i01], LP[i00]);
      for (let m = 0; m < 3; m++) { alongS[m] /= (s1 - s0) * w; alongT[m] /= (t1 - t0) * h; }
      const [Pu, Pv] = turned ? [alongT, alongS] : [alongS, alongT];
      const N = unit(first ? [0, 1, 2].map((m) => LN[i00][m] * (1 - a) + LN[i10][m] * (a - b) + LN[i11][m] * b) : [0, 1, 2].map((m) => LN[i00][m] * (1 - b) + LN[i11][m] * a + LN[i01][m] * (b - a)));
      const long = hypot(...n);
      n = long > 1e-16 ? n.map((v) => (part.turned ? -v : v) / long) : N;
      const join = J?.[j * w + i];
      if (join) n = unit(lerp3(n, join.normal, join.near));
      // The frame that the shader of the viewer derives from the place and the texture coordinates.
      const hand = dot(cross(Pu, Pv), N) < 0 ? -1 : 1;
      const T = cross(Pv, N).map((v) => v * hand), B = cross(N, Pu).map((v) => v * hand);
      const [tt, bb, tb] = [dot(T, T), dot(B, B), dot(T, B)];
      const k = 1 / sqrt(max(tt, bb, 1e-30));
      const [nt, nb, up] = [dot(n, T), dot(n, B), max(0.08, dot(n, N))];
      const det = tt * bb - tb * tb;
      let [u, v] = det > 1e-3 * tt * bb ? [(nt * bb - nb * tb) / det / k, (nb * tt - nt * tb) / det / k] : [0, 0];
      const flat = hypot(u, v); if (flat > 2.4 * up) { u *= (2.4 * up) / flat; v *= (2.4 * up) / flat; }
      const l = hypot(u, v, up);
      const q = (j * w + i) * 5;
      cells[j * w + i] = {
        a: [0, 1, 2].map((m) => srgb[Math.round(clip(S[q + m]) * 65535)]),
        n: [u / l, v / l, up / l].map((x) => Math.round((x * 0.5 + 0.5) * 255)), r: Math.round(clip(S[q + 3]) * 255), m: Math.round(clip(S[q + 4]) * 255), buried: join?.buried,
      };
    }
    for (let j = -pad; j < h + pad; j++) for (let i = -pad; i < w + pad; i++) write(i, j, cells[max(0, min(h - 1, j)) * w + (part.closed ? ((i % w) + w) % w : max(0, min(w - 1, i)))]);
    // Dense mesh: one quad for about four by four texels.
    const [dc, dr] = [max(8, min(260, Math.round((w * 1024) / size / 2.2))), max(6, min(260, Math.round((h * 1024) / size / 2.2)))];
    const base = dense.pos.length / 3;
    for (let j = 0; j <= dr; j++) for (let i = 0; i <= dc; i++) { let p = point(part, i / dc, j / dr, true); if (posed) { const w = {}; part.bones([...o], w, i / dc, j / dr); [p] = posed.move(p, [0, 1, 0], w); } dense.pos.push(p[0] * scale, p[1] * scale, p[2] * scale); dense.uv.push(...chartPoint(part.spot, i / dc, j / dr)); }
    for (let j = 0; j < dr; j++) for (let i = 0; i < dc; i++) {
      if (part.hole?.((i + 0.5) / dc, (j + 0.5) / dr)) continue;
      const q = [base + j * (dc + 1) + i, base + j * (dc + 1) + i + 1, base + (j + 1) * (dc + 1) + i + 1, base + (j + 1) * (dc + 1) + i];
      dense.quads.push(...(part.turned ? [q[0], q[3], q[2], q[1]] : q));
    }
  }
  return { meshes, dense, others, albedo, normal, orm, buried, scale, bones: posed?.bones ?? BONES, texel: 1 / (own[0].spot.w / own[0].size[0]) };
}

/** Runs inside Blender: bakes the occlusion of the dressed figure, builds the armature and exports the skinned meshes. */
async function rigInBlender({ kind, dir, meshes, dense, others, bones, bake }) {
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
  const full = await upload('dense', dense.pos, dense.quads, 4, dense.uv);
  const other = await upload('others', others.pos, others.tris, 3, new Array((others.pos.length / 3) * 2).fill(0));

  // ---- Occlusion, by Cycles on the CPU ----
  scene.render.engine = 'CYCLES';
  scene.cycles.device = 'CPU';
  scene.cycles.use_denoising = false;
  scene.cycles.use_adaptive_sampling = false;
  scene.cycles.samples = bake.samples;
  if (!scene.world) scene.world = D.worlds.new('World');
  scene.world.light_settings.distance = 0.16;
  const img = D.images.new('ao', { width: bake.size, height: bake.size, alpha: false, float_buffer: false });
  img.colorspace_settings.name = 'Non-Color';
  const mat = D.materials.new('dense');
  mat.use_nodes = true;
  const n = mat.node_tree.nodes.new('ShaderNodeTexImage');
  n.image = img;
  for (const x of Array.from(mat.node_tree.nodes)) x.select = false;
  n.select = true;
  mat.node_tree.nodes.active = n;
  full.data.materials.append(mat);
  only(full);
  bpy.ops.object.bake({ type: 'AO', margin: Math.round(bake.size / 200), margin_type: 'EXTEND', use_clear: true });
  await ba.image.save({ image: img.name, path: `${dir}/${kind}_ao.png`, raw: true, bit_depth: 8 });
  for (const o of [full, other]) D.objects.remove(o, { do_unlink: true });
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
      const best = Object.entries(w).filter((e) => e[1] > 0.012).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = best.reduce((s, e) => s + e[1], 0);
      if (!(sum > 0)) throw new Error(`${kind} ${name}: a vertex has no bone`);
      for (const [b, x] of best) { lists[b].i.push(v); lists[b].w.push(x / sum); }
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
  return { kind, dense: dense.pos.length / 3, tris: Object.fromEntries(low.map(([name, m]) => [name, m.tris.length / 3])) };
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
const FINISH = { cloth: {}, mantle: { occlusion: 0.98 }, scarf: { occlusion: 0.95 }, meil: { occlusion: 0.97 }, trim: { metal: 1, normal: 0.95 }, gems: { occlusion: 0.6 }, trousers: { occlusion: 0.975 }, shirt: { occlusion: 0.93, normal: 0.9 }, sash: { occlusion: 0.965 }, skin: { normal: 0.9, occlusion: 0.92 }, hair: { normal: 1, occlusion: 0.96 }, eyes: { normal: 0.8, occlusion: 0.9 }, stocking: { occlusion: 0.94 } };

async function writeMaster(kind, made, size, dir, tones = {}) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const document = await io.read(path.join(dir, `${kind}.glb`));
  const ao = await sharp(path.join(dir, `${kind}_ao.png`)).extractChannel(0).blur(0.8).resize(size, size, { kernel: 'cubic' }).raw().toBuffer();
  const { orm, albedo } = made;
  // No light reaches skin that lies inside other skin. Such a texel takes the shade of the nearest one outside, or the meeting line would be black.
  let inside = made.buried;
  // The shade was made at half the size and then made soft, so the black reaches a few texels further.
  for (let n = 0; n < size / 500; n++) { const wide = inside.slice(); for (let i = size; i < wide.length - size; i++) if (inside[i - 1] || inside[i + 1] || inside[i - size] || inside[i + size]) wide[i] = 1; inside = wide; }
  for (let ring = inside, left = true, turns = 0; left && turns < size / 16; turns++) {
    left = false;
    const next = ring.slice();
    for (let i = size; i < ring.length - size; i++) if (ring[i]) {
      let [sum, count] = [0, 0];
      for (const k of [i - 1, i + 1, i - size, i + size]) if (!ring[k]) { sum += ao[k]; count++; }
      if (count) { ao[i] = sum / count; next[i] = 0; left = true; }
    }
    ring = next;
  }
  // The bones open the places under an arm to the light, so the shade has a floor. A little of it also goes into the colour, as dust in the folds.
  for (let i = 0; i < ao.length; i++) { const a = ao[i] / 255; orm[i * 3] = 84 + a * 171; const k = 0.86 + 0.14 * min(1, a * 1.25); for (let m = 0; m < 3; m++) albedo[i * 3 + m] = Math.round(albedo[i * 3 + m] * k); }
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
    material.setDoubleSided(false).setMetallicFactor(finish.metal ?? 0).setRoughnessFactor(1).setBaseColorFactor([...(tones[part] ?? [1, 1, 1]), 1])
      .setBaseColorTexture(maps[0]).setNormalTexture(maps[1]).setMetallicRoughnessTexture(maps[2]).setOcclusionTexture(maps[2])
      // No two materials may be the same, or the compiler joins them, and a dye for the mantle colours the robe too.
      .setNormalScale(finish.normal ?? 1).setOcclusionStrength(finish.occlusion ?? 1);
    for (const info of [material.getBaseColorTextureInfo(), material.getNormalTextureInfo(), material.getMetallicRoughnessTextureInfo(), material.getOcclusionTextureInfo()]) info?.setWrapS(TextureInfo.WrapMode.CLAMP_TO_EDGE).setWrapT(TextureInfo.WrapMode.CLAMP_TO_EDGE);
  }
  const asset = document.getRoot().getAsset();
  asset.copyright = COPYRIGHT;
  asset.generator = 'scripts/baku/author-hero-humans.mjs (Blender 5.3)';
  const glb = await io.writeBinary(document);
  await fs.writeFile(path.join(dir, `${kind}_master.glb`), glb);
  if (!opts.draft) await fs.writeFile(path.join(OUT_DIR, `hero_${kind}_sculpt.glb`), glb);
  return glb.length;
}

const ALL = ['kohen_lavan', 'kohen_gadol', 'levi', 'pilgrim_man', 'pilgrim_woman', 'shlishi_man', 'shlishi_woman', 'biblical_man', 'biblical_woman'];

async function main() {
  const wanted = opts.only ? opts.only.split(',').map((s) => s.trim()) : ALL;
  const unknown = wanted.filter((k) => !ALL.includes(k));
  if (unknown.length) throw new Error(`Unknown figure: ${unknown.join(', ')}`);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mikdash-forge-'));
  const sessions = new Set();
  const clean = async () => {
    // Never leave a Blender process or a scratch file behind.
    await Promise.all([...sessions].map((x) => ba(x, ['session.shutdown'], 30_000).catch(() => {})));
    await fs.rm(dir, { recursive: true, force: true });
  };
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { void clean().finally(() => process.exit(130)); });
  try {
    const size = opts.draft ? 1024 : 2048;
    const queue = [...wanted];
    const work = async () => {
      for (let kind = queue.shift(); kind; kind = queue.shift()) {
        const started = Date.now();
        const model = figure(kind);
        const made = sample(model, size);
        const session = `forge-${kind}-${process.pid}`;
        sessions.add(session);
        const bones = made.bones.map(([n, p, head, tail]) => [n, p, head.map((v) => v * made.scale), tail.map((v) => v * made.scale)]);
        const out = await inBlender(session, dir, kind, rigInBlender, { kind, dir, meshes: made.meshes, dense: made.dense, others: made.others, bones, bake: opts.draft ? { samples: 12, size: 512 } : { samples: 64, size: 1024 } });
        await ba(session, ['session.shutdown'], 30_000).then(() => sessions.delete(session));
        const bytes = await writeMaster(kind, made, size, dir, model.tones);
        if (opts.keep) { await fs.mkdir(opts.keep, { recursive: true }); await fs.copyFile(path.join(dir, `${kind}_master.glb`), path.join(opts.keep, `${kind}.glb`)); }
        const { tris, dense } = JSON.parse(out).result;
        console.log(`hero_${kind}_sculpt: ${Object.values(tris).reduce((a, b) => a + b, 0)} triangles ${JSON.stringify(tris)}, ${(bytes / 1048576).toFixed(2)} MB, dense ${dense}, ${((Date.now() - started) / 1000).toFixed(0)} s`);
      }
    };
    await Promise.all(Array.from({ length: max(1, Number(opts.jobs) || 1) }, work));
  } finally {
    await clean();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
