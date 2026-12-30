#!/usr/bin/env node
/**
 * Mikdash Organic Forge v2 — Cycle 20 Track 20B (Batch 2B):
 *   - `assets-src/models/hero_shlishi_woman_sculpt.glb`  (Contemporary Yom Tov Woman — strict P2 tzni'us)
 *   - `assets-src/models/hero_biblical_man_sculpt.glb`   (Mishkan / Shiloh / Givon / Bayis Rishon Israelite Man)
 *   - `assets-src/models/hero_biblical_woman_sculpt.glb` (Mishkan / Shiloh / Givon / Bayis Rishon Israelite Woman — strict P2 tzni'us)
 *
 * Clean-room GPL-3.0-or-later Blender 5.3 pipeline guided by the vetted studio reference sheets:
 *   - `shlishi_woman_45.jpg` & `shlishi_woman_clay_wire.jpg`
 *   - `biblical_man_45.jpg` & `biblical_man_clay_wire.jpg`
 *   - `biblical_woman_45.jpg`
 *
 * How a figure is made:
 *   1. Shapes. Each part (head, hands, feet, garments, head cloths) is a grid of corners from formulas. The formulas give two versions: the coarse grid that
 *      is exported, and the fine surface with folds, seams, weave and skin that the bake writes into the pictures.
 *   2. Closed garments. Materials show their front only, so each garment is a closed surface: a gown and a sleeve turn in at the hem and end in one point
 *      inside, and coat, shawl and hanging head cloths are slabs with two faces and an edge. From below one never looks through them.
 *   3. Laid cloth. The coat and the shawl lie on the gown and its sleeves at a chosen distance, with the bones of the place below them, so they move with it.
 *   4. Joinery. Sleeves are welded into their gowns and closed round the wrists. The band is sewn to the coat, the shawl to the gown at the shoulders, and the
 *      four white-and-techeiles *tzitzis* to the four corners of the coat. All of these joints are made on the number grids of the web files, and
 *      `tack` keeps their corners through the simplifier of the small file.
 *   5. Pictures. Charts in one square, with at least 2.5 times as many pixels per centimetre on the face as on the skirt. Blender 5.3 (Cycles on the CPU) bakes
 *      the ambient light of the dressed figure. Cloth stays matte (roughness of 0.85 and more), and the eyes are wet.
 *   6. Skeleton. The twenty bones of `humanRigGait.ts`, at most four per corner, +Z forward, soles on y = 0, and the dye slots of `sculptedHumanLoader.ts`
 *      (`cloth`, `mantle`, `sash`, `scarf`). The man is barefoot (Berachos 9:5), both women wear dark opaque stockings; the street adds its shoes.
 *   7. Sheets. Clay and wire turntables as `scripts/baku/render-clay-turntable.py` makes them, and the figure in colour from five sides.
 *
 * Usage:
 *   node scripts/baku/author-forge-v2-batch2b-shlishiwoman-biblical.mjs [--only=shlishi_woman,biblical_man,biblical_woman] [--draft] [--render-sheets=.task/track20b-visual] [--no-render]
 *   node scripts/compile-hero-assets.mjs --only=hero_shlishi_woman_sculpt,hero_biblical_man_sculpt,hero_biblical_woman_sculpt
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
const GENERATOR = 'scripts/baku/author-forge-v2-batch2b-shlishiwoman-biblical.mjs (Blender 5.3)';
const BA_TIMEOUT_MS = 900_000;
const ALL = ['shlishi_woman', 'biblical_man', 'biblical_woman'];

const { values: opts } = parseArgs({
  options: {
    only: { type: 'string' },
    draft: { type: 'boolean', default: false },
    'render-sheets': { type: 'string' },
    'no-render': { type: 'boolean', default: false },
    'render-only': { type: 'boolean', default: false },
    // The shapes, seams and weights alone, on the skeleton and in the pictures of the master that is there: seconds instead of minutes, to measure a change.
    light: { type: 'string' },
  },
  strict: true,
});

// ---------------------------------------------------------------------------
// Math, Curves, Noise & SDF Primitives (+Y up, +Z forward, soles y = 0, +X left)
// ---------------------------------------------------------------------------

const { PI, sin, cos, abs, sqrt, hypot, min, max, floor, round } = Math;
const TAU = PI * 2;
const RAD = PI / 180;
const clip = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const mix = (a, b, t) => a + (b - a) * t;
const ramp = (x, a, b) => { const t = clip((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** From 0 to 1 at an even pace, with soft ends: `soft` is the share of each end. */
const glide = (x, a, b, soft = 0.2) => { const t = clip((x - a) / (b - a)), k = 2 * soft * (1 - soft); return t < soft ? (t * t) / k : t > 1 - soft ? 1 - (1 - t) ** 2 / k : (t - soft / 2) / (1 - soft); };
const bump = (x, w) => { const t = clip(1 - abs(x) / w); return t * t * (3 - 2 * t); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const flip = (p) => [-p[0], p[1], p[2]];
const hex = (h) => [16, 8, 0].map((s) => { const c = ((h >> s) & 255) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const steps = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);

const LATTICE = new Float32Array(4096);
const ORDER = new Uint16Array(8192);
{
  let seed = 20261229;
  const next = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 4096; i++) { LATTICE[i] = next(); ORDER[i] = i; }
  for (let i = 4095; i > 0; i--) { const j = floor(next() * (i + 1)); const t = ORDER[i]; ORDER[i] = ORDER[j]; ORDER[j] = t; }
  for (let i = 0; i < 4096; i++) ORDER[i + 4096] = ORDER[i];
}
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
const cloud = (x, y, z) => 0.58 * noise(x, y, z) + 0.28 * noise(x * 2.13 + 7, y * 2.13, z * 2.13) + 0.14 * noise(x * 4.31, y * 4.31 + 5, z * 4.31);
const ridge = (x, y, z = 0) => { const n = abs(2 * noise(x, y, z) - 1); return 1 - (1 - n) * (1 - n); };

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
function leave(field, o, d, far) {
  const p = [0, 0, 0];
  const at = (r) => { p[0] = o[0] + d[0] * r; p[1] = o[1] + d[1] * r; p[2] = o[2] + d[2] * r; return field(p); };
  let [r, last] = [0, 0];
  for (let e = at(0); e < -1e-5; e = at(r)) { last = r; r += min(0.0028, max(-e * 0.9, 3e-5)); if (r > far) return far; }
  for (let i = 0; i < 9 && r - last > 1e-5; i++) { const m = (r + last) / 2; if (at(m) < 0) last = m; else r = m; }
  return r;
}
function reach(field, o, d, far) {
  let r = far;
  const p = [0, 0, 0];
  for (let i = 0; i < 52; i++) {
    p[0] = o[0] + d[0] * r; p[1] = o[1] + d[1] * r; p[2] = o[2] + d[2] * r;
    const e = field(p);
    if (e < 1.8e-5) break;
    r -= max(e * 0.85, 1.8e-5);
    if (r < 0) return 0;
  }
  return r;
}
const about = (axis, x, y, turn, b) => {
  const [c, s] = [cos(b * PI * 0.5), sin(b * PI * 0.5)];
  const [u, v] = [cos(turn) * c, sin(turn) * c];
  return [x[0] * u + y[0] * v + axis[0] * s, x[1] * u + y[1] * v + axis[1] * s, x[2] * u + y[2] * v + axis[2] * s];
};

// ---------------------------------------------------------------------------
// 20-Bone Skeleton Contract (`src/builders/humanRigGait.ts`)
// Exact bone coordinates matching `hero_pilgrim_man_sculpt` (scaled by tall/1.75)
// ---------------------------------------------------------------------------

const EYE = [0, 1.632, 0.008];
const UNDYED = hex(0xeeeeee);
const LINEN = hex(0xe8e0cf);
const TECHEILES = hex(0x194794);
const TZITZIS_WHITE = hex(0xf3ede0);

const JOINT = {
  root: [0, 0, 0], pelvis: [0, 0.935, 0], spine: [0, 1.04, -0.006], chest: [0, 1.2, -0.012], neck: [0, 1.478, -0.02], head: [0, 1.552, -0.012],
  shoulder: [0.045, 1.405, -0.012], upperArm: [0.178, 1.375, -0.006], forearm: [0.2295, 1.086, -0.018], hand: [0.2475, 0.826, 0.031],
  thigh: [0.092, 0.9, 0], shin: [0.095, 0.492, 0.012], foot: [0.097, 0.088, -0.02],
};
const BONES = (() => {
  const J = JOINT;
  const side = (p, s) => [p[0] * s, p[1], p[2]];
  const list = [
    ['root', null, J.root, [0, 0.12, 0]],
    ['pelvis', 'root', J.pelvis, J.spine],
    ['spine', 'pelvis', J.spine, J.chest],
    ['chest', 'spine', J.chest, J.neck],
    ['neck', 'chest', J.neck, J.head],
    ['head', 'neck', J.head, [0, 1.745, -0.012]],
  ];
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    list.push(
      [`shoulder${n}`, 'chest', side(J.shoulder, s), side(J.upperArm, s)],
      [`upperArm${n}`, `shoulder${n}`, side(J.upperArm, s), side(J.forearm, s)],
      [`forearm${n}`, `upperArm${n}`, side(J.forearm, s), side(J.hand, s)],
      [`hand${n}`, `forearm${n}`, side(J.hand, s), side([0.253, 0.73, 0.05], s)],
      [`thigh${n}`, 'pelvis', side(J.thigh, s), side(J.shin, s)],
      [`shin${n}`, `thigh${n}`, side(J.shin, s), side(J.foot, s)],
      [`foot${n}`, `shin${n}`, side(J.foot, s), side([0.1, 0.02, 0.12], s)],
    );
  }
  return list;
})();

const swapBones = (bones) => Object.fromEntries(Object.entries(bones).map(([k, x]) => [
  /[a-z]L$/.test(k) ? `${k.slice(0, -1)}R` : /[a-z]R$/.test(k) ? `${k.slice(0, -1)}L` : k, x,
]));

function armsOut(lean) {
  const J = JOINT, [c, s] = [cos(lean), sin(lean)];
  const aboutS = (p, side) => {
    const [x, y] = [p[0] - side * J.upperArm[0], p[1] - J.upperArm[1]];
    return [side * J.upperArm[0] + x * c - side * y * s, J.upperArm[1] + side * x * s + y * c, p[2]];
  };
  const wrist = sub(aboutS(J.hand, 1), J.hand);
  const withHand = (p, side) => add(p, [side * wrist[0], wrist[1], wrist[2]]);
  return {
    bones: BONES.map(([name, parent, head, tail]) => {
      const side = name.endsWith('L') ? 1 : -1, end = name.slice(0, -1);
      if (end === 'hand') return [name, parent, withHand(head, side), withHand(tail, side)];
      if (end === 'forearm') return [name, parent, aboutS(head, side), aboutS(tail, side)];
      return end === 'upperArm' ? [name, parent, head, aboutS(tail, side)] : [name, parent, head, tail];
    }),
    move: (p, n, w) => {
      const all = Object.values(w).reduce((sum, x) => sum + x, 0) || 1;
      let [q, m, rest] = [[0, 0, 0], [0, 0, 0], 1];
      for (const side of [1, -1]) {
        const of = side > 0 ? 'L' : 'R';
        const turns = ((w[`upperArm${of}`] ?? 0) + (w[`forearm${of}`] ?? 0)) / all;
        const moves = (w[`hand${of}`] ?? 0) / all;
        q = add(add(q, aboutS(p, side), turns), withHand(p, side), moves);
        m = add(m, [n[0] * c - side * n[1] * s, side * n[0] * s + n[1] * c, n[2]], turns);
        rest -= turns;
      }
      const stays = rest - ((w.handL ?? 0) + (w.handR ?? 0)) / all;
      return [add(q, p, stays), unit(add(m, n, rest))];
    },
  };
}

// ---------------------------------------------------------------------------
// Organic Textile & Hair Micro-Textures
// ---------------------------------------------------------------------------

const strands = (u, v, seed) => {
  const w = u + 0.34 * sin(v * 0.55 + noise(u * 0.14, v * 0.21, seed) * 7.2);
  return 0.54 * noise(w, v * 0.17, seed) + 0.31 * noise(w * 2.35, v * 0.31, seed + 9) + 0.15 * noise(w * 5.15, v * 0.52, seed + 21);
};
const weave = (a, b, k = 1) => 0.5 * (noise(a * 880 * k, b * 165 * k, 3) + noise(a * 165 * k, b * 880 * k, 8)) - 0.5;
const slubWeave = (a, b, k = 1) => {
  const fine = weave(a, b, k);
  const slub = (noise(a * 210 * k, b * 28 * k, 17) - 0.5) * 0.45 + (noise(a * 28 * k, b * 210 * k, 23) - 0.5) * 0.45;
  return fine * 0.72 + slub * 0.28;
};
const clothPaint = (c, tone, o, deep = 0, weaveScale = 1, rough = 0.90) => {
  const mottle = 0.945 + 0.105 * cloud(o[0] * 8.5, o[1] * 6.2, o[2] * 8.5);
  const wv = 1 + 0.16 * slubWeave(o[0] + o[2] * 0.72, o[1], weaveScale);
  const shade = 1 + min(0, deep) * 8.2;
  for (let i = 0; i < 3; i++) c[i] = tone[i] * mottle * wv * shade;
  // Strictly matte cloth floor >= 0.945 so WebP YUV420 chroma subsampling keeps EVERY cloth/sash/mantle/scarf texel >= 0.87 (L1)!
  c[3] = max(0.945, clip(rough + 0.015 * (noise(o[0] * 45, o[1] * 45, o[2] * 45) - 0.5)));
  c[4] = 0;
};
const shadeBy = (c, k) => { for (let i = 0; i < 3; i++) c[i] *= k; };
const sewnEdge = (d, along, wide, deep = 1) => 0.00055 * ramp(wide - d, -0.0012, 0.0012) - 0.00085 * deep * bump(d - wide, 0.0015) * (0.72 + 0.28 * sin(along * 1050));

// ---------------------------------------------------------------------------
// Head, face, eyes, ears and beard
// ---------------------------------------------------------------------------

function buildHead(spec) {
  const F = {
    brow: 1, jaw: 1, nose: 1, lips: 1, cheek: 1, full: 0.92, age: 0.12, low: -0.17, top: 0.095,
    neck: 0.95, browHair: 1, beard: null, covered: false, calmEye: false,
    skin: 0xc08a62, hair: 0x241710, iris: 0x3b2414, lipTone: 0xa15e4e, lash: 1.05, zoom: 2.85,
    ...spec,
  };
  const B = F.beard;
  const skin = hex(F.skin), hair = hex(F.hair), beardTone = hex(B?.tone ?? F.hair), iris = hex(F.iris), lipTone = hex(F.lipTone);
  const L = B?.length ?? 0, W = B?.width ?? 1;
  const EX = 0.0316, EY = -0.0012, EZ = 0.0754;
  const q = [0, 0, 0];

  const flesh = (p) => {
    q[0] = abs(p[0]); q[1] = p[1]; q[2] = p[2];
    let d = egg(q, 0, 0.037, -0.015, 0.0760, 0.0882, 0.0980);
    d = smin(d, egg(q, 0, -0.034, 0.0205, 0.0608 * mix(1, F.jaw, 0.52), 0.082, 0.0662), 0.029);
    d = smin(d, egg(q, 0, -0.077, 0.0245, 0.0502 * F.jaw, 0.0382, 0.0545), 0.023);
    d = smin(d, ball(q, 0, -0.100, 0.0718, 0.0158), 0.023);
    // Zygomatic cheekbones & cheek volume
    d = smin(d, egg(q, 0.0455, -0.0245, 0.054, 0.0205, 0.0148 * F.cheek, 0.0222), 0.019);
    d = smin(d, egg(q, 0.0335, -0.0475, 0.0495, 0.0222, 0.0265, 0.0218 * F.full), 0.028);
    // Sculpted brow ridge & glabella plane
    d = smin(d, bar(q, [0.0095, 0.0202, 0.0828], [0.0468, 0.0188, 0.0618], 0.0098 * F.brow, 0.0082 * F.brow), 0.014);
    // Orbital socket & eyeball seat
    d = smax(d, -ball(q, EX - 0.001, -0.0018, 0.1050, 0.0172), 0.0115);
    d = smin(d, ball(q, EX, EY, EZ, 0.0131), 0.0042);
    // Nose bridge, tip, alar wings & nostrils
    const g = F.nose;
    let n = bar(q, [0, 0.0128, 0.0878], [0, -0.0332, 0.0858 + 0.0232 * g], 0.0066, 0.0082 * g);
    n = smin(n, ball(q, 0, -0.0358, 0.0868 + 0.0234 * g, 0.0086 * g), 0.0066);
    n = smin(n, ball(q, 0.0114 * g, -0.0398, 0.0980, 0.0074 * g), 0.0070);
    n = smax(n, -egg(q, 0.0062, -0.0492, 0.1045, 0.0034, 0.0046, 0.0054), 0.0026);
    d = smin(d, n, 0.0090);
    // Mouth barrel, philtrum & sculpted lips
    d = smin(d, egg(q, 0, -0.0624, 0.0740, 0.0270, 0.0200, 0.0208), 0.0155);
    d = smin(d, bar(q, [0, -0.0596, 0.0932], [0.0215, -0.0630, 0.0808], 0.0044 * F.lips, 0.0018), 0.0040);
    d = smin(d, bar(q, [0, -0.0702, 0.0922], [0.0196, -0.0674, 0.0808], 0.0056 * F.lips, 0.0022), 0.0040);
    // Smooth anatomical neck
    return smin(d, bar(q, [0, -0.070, -0.022], [0, -0.30, -0.048], 0.0542 * F.neck, 0.058), 0.021);
  };

  const whiskers = (p) => {
    q[0] = abs(p[0]); q[1] = p[1]; q[2] = p[2];
    let b = bar(q, [0.0680, 0.022, 0.005], [0.0620, -0.030, 0.010], 0.0072, 0.0138);
    b = smin(b, bar(q, [0.0602, -0.030, 0.010], [0.0485, -0.081, 0.039], 0.0130, 0.0170), 0.019);
    b = smin(b, bar(q, [0.0485, -0.081, 0.039], [0, -0.106, 0.070], 0.0170, 0.0220), 0.023);
    b = smin(b, egg(q, 0, -0.108 - L * 0.40, 0.059, 0.050 * W, 0.038 + L * 0.48, 0.036), 0.028);
    b = smin(b, egg(q, 0, -0.116 - L * 0.88, 0.057, 0.034 * W, 0.029, 0.026), 0.040);
    const m = smin(
      bar(q, [0.0024, -0.0522, 0.0982], [0.0260, -0.0634, 0.0820], 0.0064, 0.0052),
      bar(q, [0.0260, -0.0634, 0.0820], [0.0342, -0.088, 0.067], 0.0056, 0.0120),
      0.0078,
    );
    return smin(b, m, 0.0068);
  };
  const both = B ? (p) => smin(flesh(p), whiskers(p), 0.0052) : flesh;
  const axis = (y) => mix(-0.004, -0.032, ramp(-y, 0.05, 0.2));
  const place = curve([
    [0, F.low],
    F.low > -0.15 ? [0.06, (F.low - 0.112) / 2] : [0.05, F.low + 0.02],
    [B ? 0.3 : 0.12, -0.112],
    [0.86, 0.036],
    [1, F.top],
  ]);
  const o3 = [0, 0, 0], ray = [0, 0, 0], p = [0, 0, 0];

  const at = (s, t, fine, o) => {
    const k = 2 * s - 1;
    const turn = PI * k * (0.5 + 0.5 * k * k);
    const y = place(t);
    o3[1] = y; o3[2] = axis(y);
    ray[0] = sin(turn); ray[2] = cos(turn);
    let r = reach(both, o3, ray, 0.19) - (F.covered ? 0 : 0.011 * ramp(-y, 0.112, 0.142) * ramp(-ray[2], 0, 0.6));
    const put = () => { p[0] = ray[0] * r; p[1] = y; p[2] = o3[2] + ray[2] * r; };
    put();
    const side = p[0] < 0 ? -1 : 1;
    const x = abs(p[0]);
    const beard = B ? ramp(flesh(p) - whiskers(p) + 0.0034 * (noise(p[0] * 260, y * 120, 4) - 0.5), -0.0012, 0.0031) : 0;
    const back = ramp(-p[2], -0.010, 0.008) * ramp(y + 0.011 * (noise(p[0] * 330, y * 60, p[2] * 330) - 0.5), -0.082, -0.048);
    const hairline = 0.068 - 0.005 * (noise(p[0] * 300, 2, 6) - 0.5);
    const scalp = F.covered ? 0 : max(back, ramp(y, hairline - 0.004, hairline + 0.004)) * (1 - beard);
    let open = 0, ex = 0, ey = 0, lash = 0, tuft = 0.5, lip = 0;

    if (p[2] > 0.04 && abs(y - EY) < 0.022 && abs(x - EX) < 0.024) {
      ex = x - EX; ey = y - EY - 0.0009 * (ex / 0.0145);
      const f = clip(1 - (ex / 0.0140) ** 2);
      const up = (F.calmEye ? 0.0033 : 0.0040) * F.lash ** 0.35 * f ** 0.64 * (1 - 0.13 * (ex / 0.0140));
      const down = (F.calmEye ? -0.0031 : -0.0035) * f ** 0.80;
      if (fine) {
        open = ramp(ey, down - 0.0003, down + 0.0003) * ramp(up - ey, -0.0003, 0.0003) * (f > 0 ? 1 : 0);
        lash = bump(ey - up - 0.0002, 0.00115) * ramp(f, 0, 0.25) + 0.35 * bump(ey - down + 0.0002, 0.0006) * ramp(f, 0, 0.2);
        const cz = o3[2] - EZ, cx = -EX * side, cy = y - EY;
        const b = ray[0] * cx + ray[2] * cz;
        const R = 0.01225 + 0.0005 * bump(hypot(ex, ey), 0.0062);
        const disc = b * b - (cx * cx + cy * cy + cz * cz - R * R);
        const ballR = disc > 0 ? -b + sqrt(disc) : r - 0.0015;
        const creaseLid = 0.00095 * bump(ey - up - 0.0036, 0.0015) * ramp(f, 0.05, 0.42);
        r = mix(r - creaseLid + 0.0004 * lash, min(ballR, r - 0.0004), open);
        put();
      }
    }
    if (p[2] > 0.06 && y < -0.05 && y > -0.08) {
      const l = clip(1 - (x / 0.0255) ** 2);
      const seam = -0.0652 - 0.0012 * (x / 0.025) ** 2 + 0.0006 * bump(x, 0.006);
      const e = 1 - l, top = 0.0554 + 0.0012 * bump(x, 0.004) + 0.0102 * e ** 1.25, bottom = -0.0754 + 0.0088 * e ** 1.15;
      lip = ramp(y, bottom, bottom + 0.0018) * ramp(-y, top, top + 0.0014) * ramp(l, 0, 0.08) * (1 - beard);
      if (fine) r -= (0.00135 * bump(y - seam, 0.0014) + 0.0003 * noise(p[0] * 900, y * 200, 2) * lip) * ramp(l, 0, 0.3) * (1 - beard);
    }
    if (fine) {
      const hairy = max(beard, scalp);
      if (hairy > 0) {
        const low = ramp(-y, 0.04, 0.16);
        const across = turn * mix(0.075, 0.05, low);
        const curl = (B?.curl ?? 0.4) * beard;
        const lane = across + curl * (0.0155 * (noise(across * 56, y * 39, 5) - 0.5) + 0.006 * (noise(across * 152, y * 112, 15) - 0.5)) + 0.0038 * (noise(across * 30, y * 14, 25) - 0.5);
        const lock = 0.65 * noise(lane * 108, y * 17 + 4 * noise(lane * 108, 3, 8), 12) + 0.35 * noise(lane * 235, y * 31, 22);
        const thread = strands(lane * 630, y * 132, 31);
        tuft = 0.45 * lock + 0.55 * thread;
        r += beard * (0.0086 * (lock - 0.45) * mix(0.42, 1, low) + 0.0023 * (thread - 0.5)) + scalp * (0.0021 + 0.0017 * (thread - 0.5));
      }
      if (hairy < 1) {
        const bare = (1 - hairy) * (1 - open);
        r += bare * (0.00022 * (noise(p[0] * 1500, y * 1500, p[2] * 1500) - 0.5) + 0.00028 * (noise(p[0] * 420, y * 420, 7) - 0.5));
        const naso = (0.00045 + 0.0006 * F.age) * bump((x - 0.0168) * 0.86 - (-0.036 - y) * 0.52, 0.0044) * ramp(-y, 0.034, 0.042) * ramp(y, -0.066, -0.056);
        const bag = 0.00045 * (0.4 + F.age) * bump(ey + 0.0098, 0.0028) * bump(x - EX, 0.016) * (p[2] > 0.05 ? 1 : 0);
        r += -bare * (naso + bag);
      }
      put();
    }
    const arch = 0.0216 + 0.0033 * sin(clip((x - 0.0115) / 0.038) * 2.12) - 0.0023 * ramp(x, 0.04, 0.054);
    const brow = p[2] > 0.03 ? bump(y - arch, 0.0066 * (1 - 0.55 * ramp(x, 0.03, 0.054)) * F.browHair) * ramp(x, 0.0085, 0.015) * ramp(-x, -0.055, -0.045) : 0;
    let comb = 0;
    if (brow > 0) { comb = noise((x * 0.8 - y * 0.75) * 1900, (x + y) * 260, 4); if (fine) { r += brow * (0.0004 + 0.0011 * comb); put(); } }
    o[0] = p[0] + EYE[0]; o[1] = p[1] + EYE[1]; o[2] = p[2] + EYE[2];
    o[3] = beard; o[4] = scalp; o[5] = open; o[6] = ex; o[7] = ey; o[8] = lash; o[9] = tuft; o[10] = lip; o[11] = clip(brow * 1.52) * ramp(comb, -0.05, 0.4);
  };

  const paint = (o, s, t, c) => {
    const x = abs(o[0]), y = o[1] - EYE[1], z = o[2] - EYE[2];
    const blot = 0.94 + 0.12 * cloud(o[0] * 70, y * 70, z * 70);
    const warm = clip(0.55 * bump(hypot(x - 0.044, (y + 0.03) * 1.1), 0.028) + 0.68 * bump(hypot(x, y + 0.036), 0.017) * (z > 0.09 ? 1 : 0) + 0.3 * bump(y + 0.1, 0.02) * bump(x, 0.02)) * (z > 0.03 ? 1 : 0);
    const shade = 0.13 * bump(hypot((x - EX) * 0.8, y - EY + 0.004), 0.021) * (z > 0.05 ? 1 : 0);
    for (let i = 0; i < 3; i++) c[i] = skin[i] * blot * (1 - shade * [0.8, 1, 0.9][i]) * mix(1, [1.07, 0.86, 0.8][i], warm * 0.72);
    c[3] = 0.60 - 0.09 * bump(x, 0.03) * (y > -0.045 ? 1 : 0) + 0.08 * (noise(o[0] * 600, y * 600, 3) - 0.5);
    const lay = (tone, k, rough) => { for (let i = 0; i < 3; i++) c[i] = mix(c[i], tone[i], k); c[3] = mix(c[3], rough, k); };
    if (o[10] > 0) lay(lipTone.map((v) => v * (0.92 + 0.16 * noise(o[0] * 700, y * 160, 5))), o[10] * 0.78, 0.46);
    if (o[11] > 0) lay(hair.map((v) => v * 0.9 + 0.004), min(1, o[11] * 1.15), 0.70);
    const seen = o[3];
    if (seen > 0 || o[4] > 0) {
      const tone = seen >= o[4] ? beardTone : hair;
      const g = mix(0.28, 1.72, ramp(o[9], 0.15, 0.85));
      lay([tone[0] * g + 0.004, tone[1] * g + 0.0035, tone[2] * g + 0.003], ramp(max(seen, o[4]) + 0.28 * (o[9] - 0.5), 0.12, 0.62), 0.66);
    }
    if (o[8] > 0) lay([0.012, 0.008, 0.006], min(1, o[8] * 0.9 * F.lash), 0.60);
    if (o[5] > 0) {
      const d = hypot(o[6] - 0.0005, o[7] - 0.0003);
      const top = 1 - 0.42 * ramp(o[7], 0.0012, 0.0052);
      const eye = [0.56 * top, 0.50 * top, 0.45 * top];
      const inner = ramp(-o[6], 0.0098, 0.013);
      for (let i = 0; i < 3; i++) {
        let v = mix(eye[i] * (0.96 - 0.1 * ramp(abs(o[6]), 0.006, 0.014)), [0.46, 0.20, 0.16][i], inner);
        const rays = 0.65 + 0.7 * noise(Math.atan2(o[7], o[6]) * 9, d * 500, 6);
        v = mix(v, iris[i] * top * rays * mix(1.65, 0.42, ramp(d, 0.0031, 0.0058)), ramp(-d, -0.0061, -0.0055));
        v = mix(v, 0.004, ramp(-d, -0.0027, -0.0021));
        c[i] = mix(c[i], v, o[5]);
      }
      c[3] = mix(c[3], 0.015, o[5]);
    }
    c[4] = 0;
  };

  const bones = (o, w) => {
    const y = o[1] - EYE[1];
    const front = ramp(o[2] - EYE[2], 0.0, 0.05);
    const h = max(ramp(y, -0.125, -0.07), B ? front * ramp(y, -0.4, -0.2) : front * ramp(y, -0.13, -0.09));
    w.head = h; w.neck = (1 - h) * ramp(y, -0.19, -0.13); w.chest = (1 - h) * (1 - ramp(y, -0.19, -0.13));
  };
  const material = (o) => (
    o[3] > 0.5 || o[4] > 0.5
      ? 'hair'
      : hypot(o[0] - Math.sign(o[0]) * EX, o[1] - EYE[1] - EY) < 0.0165 && o[2] - EYE[2] > 0.05
        ? 'eyes'
        : 'skin'
  );
  // Under a tichel or a veil a column goes along the line where the face ends and the covered skin begins, so no face of the mesh is partly on both sides
  const cols = [0, 0.09, F.covered ? 0.148 : 0.17, 0.235, 0.285, 0.325, 0.355, 0.38, 0.402, 0.42, 0.437, 0.453, 0.468, 0.484, 0.5]
    .flatMap((x) => (x === 0.5 ? [x] : [x, 1 - x])).sort((a, b) => a - b);
  const rows = B
    ? [0, 0.055, 0.12, 0.18, 0.24, 0.30, 0.355, 0.40, 0.44, 0.475, 0.51, 0.545, 0.58, 0.615, 0.65, 0.682, 0.712, 0.742, 0.774, 0.808, 0.845, 0.885, 0.94, 1]
    : [0, 0.06, 0.12, 0.17, 0.22, 0.265, 0.305, 0.34, 0.375, 0.405, 0.435, 0.465, 0.495, 0.53, 0.565, 0.605, 0.645, 0.68, 0.712, 0.742, 0.774, 0.808, 0.845, 0.885, 0.94, 1];
  return { name: 'head', at, paint, bones, material, zoom: F.zoom, skin, hair, beardTone, cols, rows };
}

function buildEar(face) {
  const at = (s, t, fine, o) => {
    const a = s * TAU;
    const rho = t < 0.6 ? t / 0.6 : 1 - (t - 0.6) / 0.4;
    const back = ramp(t, 0.57, 0.68);
    const lobe = 1 - 0.3 * ramp(-sin(a), 0.1, 0.95);
    const X = cos(a) * 0.0166 * lobe * rho, Y = (sin(a) * 0.031 + 0.0015) * rho;
    const rim = bump(rho - 0.88, 0.2) * ramp(sin(a) - 0.5 * cos(a), -0.75, 0.1);
    let h = (1 - back) * (0.0034 * rim - 0.0086 * bump(hypot(X - 0.003, Y + 0.004), 0.0125) + 0.0024 * bump(hypot(X + 0.0045, (Y - 0.004) * 0.5) - 0.004, 0.0045)) - back * (0.0045 + 0.004 * (1 - rho));
    if (!fine) h *= 0.82;
    const out = 0.074 + h + 0.42 * (0.0125 - X) * 0.62;
    o[0] = out; o[1] = EYE[1] - 0.008 + Y * 0.985 - X * 0.17; o[2] = EYE[2] - 0.014 + X * 0.985 + Y * -0.17;
    o[3] = h; o[4] = back;
  };
  const paint = (o, s, t, c) => {
    const k = 0.88 + 14 * min(0, o[3] + 0.002) + 0.1 * noise(o[1] * 200, o[2] * 200, 1);
    c[0] = face.skin[0] * k * 1.04; c[1] = face.skin[1] * k * 0.88; c[2] = face.skin[2] * k * 0.83; c[3] = 0.58; c[4] = 0;
  };
  return { name: 'ear', at, paint, bones: (o, w) => { w.head = 1; }, material: 'skin', zoom: 1.45, twin: true, cols: 10, rows: [0, 0.3, 0.5, 0.6, 0.72, 1] };
}

function buildBeardLocks(face, L, W, seed) {
  const at0 = (x, y, z) => [x, EYE[1] + y, EYE[2] + z];
  const list = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 2;
    const from = at0(a * 0.031 * W, -0.096 - L * 0.45, 0.076 - 0.015 * a * a);
    list.push([from, at0(a * 0.028 * W, -0.138 - L * (0.95 - 0.18 * a * a) - 0.005 * noise(i * 3.7, seed), 0.066 - 0.013 * a * a), 0.0138 * W, seed + i]);
  }
  for (const s of [1, -1]) list.push([at0(s * 0.0725, 0.026, 0.007), at0(s * 0.0702, -0.060, 0.020), 0.0080, seed + 20 + s]);
  return list.map(([from, to, wide, sd], i) => {
    const mid = add(lerp3(from, to, 0.5), [0, 0, 0.004]);
    const axis = unit(sub(to, from));
    const x = unit(cross(axis, [0, 0, 1])), y = cross(axis, x);
    return {
      name: `lock${i}`, material: 'hair', zoom: 1.3, cols: 6, rows: [0, 0.25, 0.52, 0.78, 1],
      at: (s, t, fine, o) => {
        const c = add(add([0, 0, 0], from, (1 - t) * (1 - t)), add([0, 0, 0], mid, 1), 2 * t * (1 - t));
        const e = add(c, to, t * t);
        const a = s * TAU;
        let r = wide * (0.45 + 2.15 * t * (1 - t)) * (1 - t * t) ** 0.6 + 0.0002;
        const h = fine ? 0.4 * noise(s * 7 + 0.8 * sin(t * 5), t * 3, sd) + 0.6 * strands(s * wide * 5200, t * 11, sd) : 0.5;
        if (fine) r *= 0.82 + 0.36 * h;
        for (let k = 0; k < 3; k++) o[k] = e[k] + x[k] * cos(a) * r * 1.1 + y[k] * sin(a) * r * 0.7 + (k === 0 ? 0.0011 * sin(t * 7 + sd) : 0);
        o[9] = h;
      },
      paint: (o, s, t, c) => {
        const g = mix(0.28, 1.72, ramp(o[9], 0.15, 0.85));
        for (let k = 0; k < 3; k++) c[k] = face.beardTone[k] * g + 0.004;
        c[3] = 0.66; c[4] = 0;
      },
      bones: (o, w) => { w.head = 1; },
    };
  });
}

// ---------------------------------------------------------------------------
// Hands, with a wrist that ends as a ball inside the cuff
// ---------------------------------------------------------------------------

function buildHands(face, { handSize = 1, grip = 1, wristStart = 0.004, cantOut = 0.03 } = {}) {
  const k = handSize, k0 = handSize, BALL = 0.0155;
  const W = JOINT.hand;
  const A = unit([cantOut, -0.965, 0.2]);
  const N = unit(sub([-1, 0, -0.12], [A[0] * dot([-1, 0, -0.12], A), A[1] * dot([-1, 0, -0.12], A), A[2] * dot([-1, 0, -0.12], A)]));
  const T = unit(cross(A, N))[2] > 0 ? unit(cross(A, N)) : unit(cross(N, A));
  const world = (p, o) => { for (let i = 0; i < 3; i++) o[i] = W[i] + (A[i] * p[0] + T[i] * p[1] + N[i] * p[2]) * k; };
  const chain = (start, turn, lengths, bends, radii) => {
    const points = [start];
    let bend = 0;
    lengths.forEach((l, i) => { bend += bends[i] * RAD; const p = points[i]; points.push([p[0] + cos(bend) * cos(turn) * l, p[1] + sin(turn) * l, p[2] + sin(bend) * l]); });
    return { points, radii };
  };
  const fingers = [
    chain([0.08, 0.027, -0.0008], 0.05, [0.049, 0.0245, 0.0195], [13 * grip, 17 * grip, 12 * grip], [0.0091, 0.0083, 0.0074, 0.0062]),
    chain([0.084, 0.009, -0.0015], 0.01, [0.0535, 0.0275, 0.021], [15 * grip, 19 * grip, 13 * grip], [0.0093, 0.0085, 0.0076, 0.0063]),
    chain([0.0805, -0.0089, -0.0008], -0.03, [0.05, 0.026, 0.0205], [18 * grip, 21 * grip, 14 * grip], [0.0088, 0.008, 0.0071, 0.006]),
    chain([0.073, -0.0253, 0.001], -0.09, [0.0415, 0.0195, 0.018], [21 * grip, 23 * grip, 14 * grip], [0.0078, 0.007, 0.0062, 0.0053]),
  ];
  const thumb = { points: [[0.02, 0.025, 0.006], [0.05, 0.0425, 0.0135], [0.0745, 0.0525, 0.0195], [0.0955, 0.0555, 0.0245]], radii: [0.0135, 0.0112, 0.0093, 0.0074] };
  const palmField = (p) => {
    let d = smin(egg(p, 0.05, 0.003, 0, 0.056, 0.0375, 0.0125), egg(p, 0.071, 0.0005, -0.001, 0.032, 0.0395, 0.0118), 0.012);
    d = smin(d, egg(p, 0.038, 0.0215, 0.006, 0.034, 0.0165, 0.0112), 0.014);
    d = smin(d, egg(p, 0.044, -0.0235, 0.004, 0.036, 0.0135, 0.0098), 0.014);
    const thick = mix(0.0168, 0.0116, ramp(p[0], -0.012, 0.055));
    return smin(d, max((hypot(p[1] / 0.0255, p[2] / thick) - 1) * thick, p[0] - 0.062), 0.014);
  };
  const digit = (f) => (p) => { let d = 1; for (let i = 0; i < 3; i++) d = smin(d, bar(p, f.points[i], f.points[i + 1], f.radii[i], f.radii[i + 1]), 0.003); return d; };
  const roots = (p) => { let d = palmField(p); for (const f of fingers) d = smin(d, bar(p, f.points[0], f.points[1], f.radii[0], f.radii[1]), 0.0065); return smin(d, bar(p, thumb.points[0], thumb.points[1], thumb.radii[0], thumb.radii[1]), 0.012); };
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
  const whole = (p) => { let d = palmField(p); for (const f of fingers) d = smin(d, digit(f)(p), 0.0065); return smin(d, digit(thumb)(p), 0.012); };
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
    c[3] = 0.60; c[4] = 0;
    if (nail > 0) { const pink = [0.62, 0.36, 0.29]; for (let i = 0; i < 3; i++) c[i] = mix(c[i], pink[i] * (face.skin[0] / 0.53), nail * 0.8); c[3] = mix(c[3], 0.36, nail); }
  };
  // The hand and its wrist go with `handL` alone, so that they turn as one piece inside the cuff
  const bones = (o, w) => { w.handL = 1; };
  const p = [0, 0, 0];
  const patches = [{
    name: 'palm', material: 'skin', zoom: 1.45, twin: true, cols: 11, rows: [0, 0.045, 0.09, 0.2, 0.36, 0.52, 0.66, 0.78, 0.88, 1], bones,
    at: (s, t, fine, o) => {
      // The wrist ends in a ball round the joint, so the hand turns in the cuff and stays on the point of its lining.
      const b = ramp(t, 0.74, 1.02) * 0.999, dome = clip(t / 0.09);
      const uT = clip((t - 0.08) / 0.78);
      const start = [mix(wristStart, 0.076, uT), 0.001, 0];
      const d = about([1, 0, 0], [0, 1, 0], [0, 0, 1], s * TAU, b);
      let r = min(leave(roots, start, d, 0.055), leave(palmField, start, d, 0.055) + 0.003);
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      r -= 0.0035 * tuck(p);
      // The wrist is round about the joint of the hand, so it fills the cuff alike at every bend
      r *= 1 - 0.36 * ramp(-p[0], -0.024, 0.002);
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      if (dome < 1) { const k = sin((dome * PI) / 2); p[0] = mix(-BALL / k0, start[0], 1 - cos((dome * PI) / 2)); p[1] *= k; p[2] *= k; r *= k; }
      let line = 0, vein = 0;
      if (p[2] > 0.002) { line = 0.7 * bump(p[0] - 0.066 - 0.22 * p[1] - 8 * p[1] * p[1], 0.0022) + 0.6 * bump(p[0] - 0.052 + 0.35 * p[1], 0.002) + 0.7 * bump(hypot(p[0] - 0.012, p[1] - 0.03) - 0.036, 0.0022); } else {
        for (const y of [0.0275, 0.0092, -0.0092, -0.0255]) vein = max(vein, bump(p[1] * (0.55 + 4.8 * p[0]) - y * 0.98, 0.0042) * ramp(p[0], 0.015, 0.04) * ramp(-p[0], -0.1, -0.08));
      }
      if (fine) { r += -0.0006 * line + 0.0009 * vein + 0.00035 * (noise(p[0] * 700, p[1] * 700, p[2] * 700) - 0.5); if (dome === 1) for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r; }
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
      name: `finger${n}`, material: 'skin', zoom: 1.5, twin: true, cols: isThumb ? 7 : 6, rows: [0, 0.12, 0.28, 0.46, 0.62, 0.78, 0.9, 1], bones,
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

// ---------------------------------------------------------------------------
// Feet and shins: bare for the Biblical man, in dark opaque stockings for the women
// ---------------------------------------------------------------------------

function buildFeet(face, { stocking = null, shinTop = 0.36 } = {}) {
  const F = JOINT.foot;
  const cloth = stocking ? hex(stocking) : null;
  const toes = [
    [-0.0215, 0.0135, 0.116, -0.0245, 0.0125, 0.1655, 0.0132],
    [-0.002, 0.0125, 0.122, -0.001, 0.0105, 0.1685, 0.0097],
    [0.0135, 0.0115, 0.117, 0.0165, 0.0098, 0.1585, 0.0091],
    [0.0275, 0.0108, 0.108, 0.0315, 0.0092, 0.1455, 0.0086],
    [0.0395, 0.0102, 0.096, 0.0445, 0.009, 0.1285, 0.0083],
  ];
  const shape = (p) => {
    let d = smin(egg(p, 0.001, 0.034, -0.046, 0.0315, 0.036, 0.034), bar(p, [0.001, 0.042, -0.03], [0.004, 0.027, 0.07], 0.03, 0.0255), 0.02);
    d = smin(d, egg(p, 0.008, 0.017, 0.092, 0.0455, 0.0185, 0.034), 0.02);
    d = smin(d, bar(p, [-0.001, 0.084, -0.008], [-0.007, 0.032, 0.088], 0.0265, 0.0175), 0.022);
    return smax(d, -(p[1] - 0.0002), 0.004);
  };
  const ankle = (p) => smin(
    smin(bar(p, [0, 0.075, -0.018], [0, 0.2, -0.026], 0.0335, 0.039), bar(p, [0, 0.2, -0.026], [0, 0.42, -0.028], 0.039, 0.053), 0.02),
    smin(ball(p, 0.029, 0.083, -0.018, 0.0105), ball(p, -0.028, 0.09, -0.012, 0.0112), 0.004),
    0.01,
  );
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
    if (cloth) {
      const w = 1 + 0.42 * weave(o[0] + o[2], o[1], 0.85);
      for (let i = 0; i < 3; i++) c[i] = cloth[i] * g * w;
      c[3] = 0.94; c[4] = 0;
      return;
    }
    const low = ramp(-o[1], -0.02, -0.004);
    for (let i = 0; i < 3; i++) c[i] = face.skin[i] * g * 0.95 * mix(1, [0.86, 0.72, 0.64][i], 0.6 * low) * mix(1, [1.04, 0.86, 0.82][i], o[3]);
    c[3] = 0.65; c[4] = 0;
    if (o[4] > 0) { for (let i = 0; i < 3; i++) c[i] = mix(c[i], [0.6, 0.38, 0.3][i] * (face.skin[0] / 0.53), 0.75 * o[4]); c[3] = mix(c[3], 0.42, o[4]); }
  };
  const bones = (o, w) => { const h = ramp(-o[1], -0.135, -0.075); w.footL = h; w.shinL = 1 - h; };
  const put = (o) => { o[0] = p[0] + F[0]; o[1] = max(0, p[1] - (cloth ? 0 : 0.0006)); o[2] = p[2] + F[2]; };
  const material = cloth ? 'stocking' : 'skin';
  return [{
    name: 'foot', material, zoom: cloth ? 0.72 : 1.15, twin: true, cols: 13, rows: cloth ? steps(9) : [0, 0.11, 0.24, 0.40, 0.56, 0.70, 0.78, 0.86, 0.93, 1], bones, paint,
    at: (s, t, fine, o) => {
      const z = mix(-0.052, 0.128, clip((t - 0.13) / 0.62));
      const b = t < 0.24 ? -(1 - ramp(t, -0.03, 0.24)) * 0.999 : ramp(t, 0.62, 1.03) * 0.999;
      const start = [0.006 * ramp(z, 0.02, 0.1), 0.0185 - 0.007 * ramp(z, 0.05, 0.12), z];
      const d = about([0, 0, 1], [1, 0, 0], [0, 1, 0], s * TAU, b);
      const r = leave(whole, start, d, 0.09);
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      let nail = 0;
      if (!cloth) for (const q of toes) nail = max(nail, ramp(p[1], q[4] + q[6] * 0.4, q[4] + q[6] * 0.62) * bump(p[0] - q[3], q[6] * 1.02) ** 0.4 * ramp(p[2], q[5] - q[6] * 0.5, q[5] - q[6] * 0.3) * (1 - ramp(p[2], q[5] + q[6] * 0.55, q[5] + q[6] * 0.7)));
      if (fine) {
        const h = cloth ? 0.0003 * weave(p[0] + p[2], p[1], 0.6) : 0.0004 * nail + 0.0004 * (noise(p[0] * 500, p[1] * 500, p[2] * 500) - 0.5);
        for (let i = 0; i < 3; i++) p[i] += d[i] * h;
      }
      put(o); o[3] = 0.6 * ramp(p[2], 0.1, 0.15) + 0.5 * bump(p[2] + 0.06, 0.03); o[4] = nail;
    },
  }, {
    name: 'shin', material, zoom: 0.55, twin: true, cols: 9, rows: steps(4), bones, paint,
    at: (s, t, fine, o) => {
      const y = mix(0.058, shinTop, t);
      const start = [0, y, -0.02];
      const d = [cos(-s * TAU), 0, sin(-s * TAU)];
      const r = leave(leg, start, d, 0.075) + (fine ? 0.0004 * (noise(d[0] * 40, y * 400, d[2] * 40) - 0.5) : 0) - 0.0012 * (1 - ramp(t, 0, 0.2));
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      put(o); o[3] = 0; o[4] = 0;
    },
  }];
}

// ---------------------------------------------------------------------------
// Forms of the body garments, their folds and their bones
// ---------------------------------------------------------------------------

const NECK = [
  [1.498, 1.468, 1.505, 0.061, 0.055, 0.061, -0.018],
  [1.475, 1.451, 1.485, 0.085, 0.069, 0.077, -0.018],
  [1.453, 1.433, 1.461, 0.122, 0.083, 0.095, -0.018],
  [1.427, 1.405, 1.429, 0.160, 0.097, 0.109, -0.016],
  [1.389, 1.366, 1.385, 0.187, 0.109, 0.118, -0.013],
  [1.330, 1.318, 1.328, 0.196, 0.121, 0.123, -0.010],
  [1.250, 1.246, 1.250, 0.194, 0.128, 0.122, -0.008],
];
const BELTED = [
  ...NECK,
  [1.180, 1.176, 1.180, 0.188, 0.131, 0.119, -0.006],
  [1.145, 1.142, 1.145, 0.181, 0.126, 0.115, -0.005],
  [1.100, 1.100, 1.100, 0.167, 0.112, 0.105, -0.004],
  [1.050, 1.050, 1.050, 0.175, 0.119, 0.113, -0.004],
  [0.940, 0.940, 0.940, 0.190, 0.133, 0.133, -0.003],
  [0.750, 0.750, 0.750, 0.203, 0.150, 0.152, 0.000],
  [0.450, 0.450, 0.450, 0.217, 0.174, 0.174, 0.004],
  [0.200, 0.200, 0.200, 0.231, 0.193, 0.189, 0.006],
];
const wider = (rings, by) => rings.map((r) => [r[0] + by * 0.35, r[1] + by * 0.35, r[2] + by * 0.35, r[3] + by, r[4] + by, r[5] + by, r[6]]);

function loft(rings, hem = null, { square = 0 } = {}) {
  const list = hem === null ? rings : [
    ...rings.filter((r) => r[1] > hem + 0.02),
    [hem, hem, hem, ...rings.at(-1).slice(3).map((x, i) => x + (i < 3 ? (rings.at(-1)[0] - hem) * 0.055 : 0))],
  ];
  let long = 0;
  const rows = list.map((r, i) => {
    if (i) { const b = list[i - 1]; long += 0.5 * (hypot(r[0] - b[0], r[3] - b[3]) + hypot(r[1] - b[1], r[4] - b[4])); }
    return [long, ...r];
  });
  for (const r of rows) r[0] /= long;
  const [yS, yF, yB, a, f, b, z] = [1, 2, 3, 4, 5, 6, 7].map((k) => curve(rows, k));
  const at = (turn, v, o) => {
    const c = cos(turn), s = sin(turn);
    const y0 = yS(v) + ((c > 0 ? yF(v) : yB(v)) - yS(v)) * c * c;
    const sq = square ? square * ramp(-y0, -0.34, -0.06) : 0;
    o[0] = a(v) * Math.sign(s) * abs(s) ** (0.9 - sq);
    o[2] = z(v) + (c > 0 ? f(v) : -b(v)) * abs(c) ** (0.93 - sq);
    o[1] = y0;
    return o;
  };
  const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0], D = [0, 0, 0];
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

const hang = (turn, y, { n, top, deep, seed, long = 0.9 }) => {
  const g = ramp(top - y, 0, long);
  const phase = n * turn + 0.9 * sin(2 * turn + seed) + 2.5 * (noise(sin(turn) * 1.7 + seed, cos(turn) * 1.7, y * 0.9) - 0.5) + 0.68 * sin(turn * 3 + y * 2.2 + seed * 2);
  const x = 0.5 - 0.5 * cos(phase);
  return deep * (0.18 + 0.82 * g) * (0.76 + 0.48 * noise(sin(turn) * 2, cos(turn) * 2, seed)) * (0.62 - x ** 1.6);
};
const crease = (x, y, z, k = 1) => 0.0031 * k * (abs(noise(x * 13 + 4, y * 7, z * 13) - 0.5) * 2 - 0.5) + 0.0014 * k * (noise(x * 34, y * 15 + z * 9, z * 34) - 0.5);
const fineLinenFolds = (turn, y, seed, k = 1) => {
  const [a, b] = [sin(turn), cos(turn)];
  const low = ramp(-y, -0.95, -0.28);
  let f = 0.0045 * low * (ridge(a * 7.2 + 11, b * 7.2 + seed, y * 0.75) - 0.62) + 0.0020 * low * (ridge(a * 15 + 3, b * 15 + seed, y * 0.95) - 0.6);
  const high = ramp(y, 1.12, 1.24) * ramp(-y, -1.45, -1.39);
  f += 0.0030 * high * (ridge(a * 5.2 + y * 3.2 * (a > 0 ? 1 : -1), b * 5.2 + seed, y * 4.2) - 0.62);
  f += 0.0016 * (ridge(a * 3.6 + seed, b * 3.6, y * 15) - 0.55);
  return f * k;
};

/**
 * How a loose cloth goes with the bones.
 *   `heart`: heights between which the spine takes over from the pelvis, and the chest from the spine. `mid`: how much of the way of the shins the cloth before and
 *   behind the gap between the legs goes along, where 1 is all of it.
 */
function drape(o, w, { legs = 0.78, sleeves = 0.55, splitSpan = 0.06, hemLeg = 1, armX = [0.125, 0.215], armY = [1.2, 1.37], heart = [0.96, 1.08, 1.1, 1.24], mid = 0.4 } = {}) {
  const x = o[0], y = o[1];
  const top = ramp(abs(x), ...armX) * ramp(y, ...armY) * sleeves * 0.62;
  const s = x > 0 ? 'L' : 'R';
  const left = ramp(x, -splitSpan, splitSpan);
  const g = mix(legs, hemLeg, ramp(-y, -0.5, -0.3)) * ramp(-y, -0.97, -0.62);
  const chest = ramp(y, heart[2], heart[3]), belly = ramp(y, heart[0], heart[1]);
  const rest = 1 - g - top;
  w[`upperArm${s}`] = top;
  w.chest = rest * chest; w.spine = rest * (1 - chest) * belly; w.pelvis = rest * (1 - chest) * (1 - belly);
  const loose = mix(mid, 1, ramp(abs(x), 0, 0.06)), shin = loose * ramp(-y, -0.62, -0.4), foot = ramp(-y, -0.34, -0.04);
  for (const [n, k] of [['L', left], ['R', 1 - left]]) {
    w[`thigh${n}`] = g * k * (1 - shin);
    w[`shin${n}`] = g * k * shin * (1 - foot);
    w[`foot${n}`] = g * k * shin * foot;
  }
}

/**
 * A hanging cloth with two sides, as one slab: `thick` apart in the middle, and together in its edges. With `seam` its upper edge, which is sewn into the cloth
 * that is wound round the head, has two open sides in there. Row 0 of `sheet` is the hem.
 */
function twoSided(sheet, thick, seam = false) {
  const { cols } = sheet, rows = seam ? sheet.rows.map((v) => 1 - v).reverse() : sheet.rows, [a, b, c, d] = [0, 1, 2, 3].map(() => new Array(12).fill(0)), e = 0.004;
  const height = (t) => { const v = t > 0.5 ? 2 * (1 - t) : 2 * t; return seam ? 1 - v : v; };
  return {
    ...sheet, closedSlab: true, turnedHem: seam, rows: [...rows.map((v) => v / 2), ...rows.slice(0, -1).map((v) => 1 - v / 2).reverse()],
    at: (s, t, fine, o) => {
      const under = t > 0.5, v = height(t);
      const open = min(ramp(s, 0, cols[1]), ramp(1 - s, 0, 1 - cols.at(-2)), v / sheet.rows[1], seam ? 1 : (1 - v) / (1 - sheet.rows.at(-2)), 1);
      sheet.at(min(1, s + e), v, false, a); sheet.at(max(0, s - e), v, false, b); sheet.at(s, min(1, v + e), false, c); sheet.at(s, max(0, v - e), false, d);
      let n = unit(cross(sub(a, b), sub(c, d)));
      sheet.at(s, v, fine && !under, o);
      if (n[0] * o[0] + n[2] * o[2] < 0) n = n.map((x) => -x);
      for (let k = 0; k < 3; k++) o[k] += n[k] * (under ? -0.5 : 0.5) * thick * open;
      o[7] = under ? 1 : 0;
    },
    paint: (o, s, t, c) => { sheet.paint(o, s, height(t), c); if (o[7]) shadeBy(c, 0.7); },
  };
}

// ---------------------------------------------------------------------------
// Hanging and wound cloths
// ---------------------------------------------------------------------------

/**
 * A cloth that is wound round the head: tichel, head cloth or veil. Below its rim it turns in and ends inside the head and the neck, so it is closed from below.
 * Where a collar stands up inside it, it goes through that collar and so is closed against it. With a gap between the two one saw the side of the neck from below.
 * `zoom` gives it more pixels, as it is near the face.
 */
function buildWrap({ name = 'hat', material = 'scarf', rim, top, half = [0.0855, 0.1, 0.104], swell = 0.11, crown = null, bands = 3.6, slope = 1.5, thick = 0.0058, tone = UNDYED, stripe = null, cols = 28, rows = 12, zoom = 1.95, seed = 5, nape = 0.36, temple = 0.12, bun = 0, knot = null, arch = 1, inward = 0.55, weaveScale = 1.1 }) {
  const wide = curve(crown ?? [[0, 1], [0.22, 1 + swell * 0.8], [0.5, 1 + swell], [0.72, 0.9], [0.88, 0.56], [1, 0]]);
  const tall = curve([[0, 0], [0.22, 0.3], [0.5, 0.66], [0.72, 0.88], [0.88, 0.98], [1, 1]]);
  return {
    name, material, zoom, wound: true, cols: Array.isArray(cols) ? cols : steps(cols),
    rows: [0, ...(inward > 0.2 ? [0.044] : []), ...(Array.isArray(rows) ? rows : steps(rows - 1)).map((r) => 0.055 + 0.945 * r)],
    fold: 0.055,
    at: (s, t, fine, o) => {
      const turn = (s - 0.5) * TAU;
      const [sn, cs] = [sin(turn), cos(turn)];
      const inner = clip(1 - t / 0.055), u = clip((t - 0.055) / 0.945);
      const low = rim[1] + ((cs > 0 ? rim[0] : rim[2]) - rim[1]) * (cs > 0 ? 1 - (sn * sn) ** arch : cs * cs);
      const round = noise(sn * 2 + seed, cs * 2, u * 3);
      const lane = u * bands + slope * cs + 0.30 * (round - 0.5);
      const f = lane - floor(lane), n = floor(lane);
      const roll = 1 - abs(2 * f - 1) ** 2.6;
      let h = thick * (roll - 0.35) + thick * 0.48 * (1 - f);
      h *= ramp(-u, -1, -0.78);
      if (!fine) h *= 0.82;
      else h += 0.0011 * (noise(sn * 7 + n * 3, cs * 7, f * 3.2 + n) - 0.5) * 2 + 0.0007 * sin(f * 17 + 9 * noise(sn * 3, cs * 3, n * 2.7)) * roll * noise(sn * 5, cs * 5, n + 9) + 0.00032 * slubWeave(turn * 0.09, u * 0.2, weaveScale);
      const k = wide(u) * (1 - inward * ramp(inner, 0, 0.6)) * (1 - (cs < 0 ? nape * cs * cs * (1 - ramp(u, 0, 0.32)) : 0)) * (1 - temple * sn * sn * (1 - ramp(u, 0, 0.26)));
      o[0] = sn * (half[0] * k + h);
      o[2] = EYE[2] - 0.014 + cs * ((cs > 0 ? half[1] : half[2]) * k + h);
      o[1] = EYE[1] + low + (top - low) * tall(u) + inner * 0.006 + h * 0.4 * u;
      if (bun && cs < 0) {
        const b = bun * cs * cs * ramp(u, 0.03, 0.24) * ramp(-u, -0.74, -0.32);
        o[2] -= b; o[1] -= b * 0.28;
      }
      o[3] = f; o[4] = n; o[7] = inner; o[8] = h - thick * 0.4; o[5] = turn; o[6] = u;
      if (knot && cs < 0 && u > 0) {
        // The bun is the same cloth: seen from the middle of the head, the surface goes from the wrap over to the far side of an egg at the back
        const { y, z, half: [a, b, c], crease: soft = 0.009 } = knot, from = EYE[2] - 0.014, dy = (o[1] - EYE[1] - y) / b, dz = from - EYE[2] - z;
        const A = (sn / a) ** 2 + (cs / c) ** 2, B = (dz * cs) / (c * c), C = dy * dy + (dz / c) ** 2 - 1, D = B * B - A * C;
        const spin = Math.atan2(dy, (sn * -B) / A / a), out = hypot(dy, (sn * -B) / A / a), wound = out * 2.2 + spin / TAU * 2, g = wound - floor(wound);
        const coil = 0.0042 * (1 - abs(2 * g - 1) ** 2.4 - 0.5) * ramp(out, 0.1, 0.4) * (fine ? 1 : 0.8);
        const r = hypot(o[0], o[2] - from), far = (-B + (D > 0 ? sqrt(D) : -1.6 * sqrt(-D))) / A + coil, on = ramp(far - r, -0.004, 0.004), to = smax(r, far, soft) / max(r, 1e-6);
        o[0] *= to; o[2] = from + (o[2] - from) * to;
        if (on > 0.5) { o[3] = g; o[4] = floor(wound) + 6; o[6] = 0.6; }
        o[8] = mix(o[8], coil, on) - 0.0022 * bump(far - r, 0.008);
      }
    },
    paint: (o, s, t, c) => {
      clothPaint(c, tone, o, o[8] * 0.65, weaveScale, 0.90);
      if (stripe) stripe(c, o[3], o[4], o[5], o[6]);
      const g = mix(0.66, 1, ramp(o[3], 0, 0.1)) * (1 - 0.5 * ramp(o[7], 0, 0.5));
      shadeBy(c, g);
    },
    bones: (o, w) => { w.head = 1; },
  };
}

// ---------------------------------------------------------------------------
// One-piece gown: hem, skirt lined to above the legs, body, collar and armholes in one closed cloth, and the sleeve that is sewn into it
// ---------------------------------------------------------------------------

const levelBy = (test) => { let [lo, hi] = [0, 1]; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (test(m)) lo = m; else hi = m; } return (lo + hi) / 2; };
const along = (table, x) => { let i = 0; while (i < table.length - 2 && x > table[i + 1][0]) i++; const [a, b] = [table[i], table[i + 1]], t = clip((x - a[0]) / (b[0] - a[0])); return a.map((v, k) => mix(v, b[k], t)); };

/** On the arm the upper arm is the strongest bone. What the chest has too much goes to the shoulder, which turns with it. */
function armLeads(w, from = 1 / 3) {
  for (const s of ['L', 'R']) {
    const arm = w[`upperArm${s}`] ?? 0, much = (w.chest ?? 0) - 0.96 * arm;
    if (arm < from || much <= 0) continue;
    const most = min(much, 0.96 * arm - (w[`shoulder${s}`] ?? 0));
    w.chest -= much; w[`shoulder${s}`] = (w[`shoulder${s}`] ?? 0) + most; if (much > most) w.spine = (w.spine ?? 0) + much - most;
  }
  return w;
}

/** The bones of a gown: those of the skirt and body, and round the neck those of the neck and head, as the skin there has them. */
function gownBones(o, w, spec) {
  drape(o, w, spec);
  const y = o[1] - EYE[1], near = 1 - ramp(hypot(o[0], o[2] + 0.018), 0.078, 0.115);
  if (near <= 0 || y < -0.22) return;
  const front = ramp(o[2] - EYE[2], 0.0, 0.05);
  const h = near * max(ramp(y, -0.125, -0.07), front * ramp(y, -0.13, -0.09)), k = near * ramp(y, -0.19, -0.13) * 0.92;
  for (const n in w) w[n] *= (1 - h) * (1 - k);
  w.head = (w.head ?? 0) + h;
  w.neck = (w.neck ?? 0) + (1 - h) * k;
}

/**
 * A gown is one closed surface. From below one looks at the lining of the skirt, which goes up from the hem to a point above the legs, so there is no direction
 * from which one looks through it, in any pose. The collar turns in and ends in a point in the neck. Each armhole is a frame of whole faces that are left out;
 * `armhole` lists its corners, from the front over the shoulder to the back and under the arm.
 * The pull of a raised arm is spread over a hand's breadth on both sides of the seam (`armX`, `armY`), so the cloth in front of the shoulder does not turn over.
 *   `rows`: how many rows from the hem to the armpit, or their heights. `cavity`: heights of the point and of the rings of the lining. `hug`: how much closer to the cloth the rings are behind and before each leg. `pit`: height of the armpit. `top`: how far from the middle the seam is on the shoulder.
 */
function buildGown({ name, form, folds, seed = 1, tone = UNDYED, trim = null, cols = 44, rows = 15, pit = 1.205, top = 0.135, across = 3, legs = 0.62, splitSpan = 0.06, hemLeg = 1, sleeves = 0.75, armX = [-0.005, 0.225], armY = [0.99, 1.295], loose = 0.52, zoom = 0.78, weaveScale = 1.05, rough = 0.91, cavity = [[0.098, 0.016], [0.18, 0.018], [0.264, 0.020], [0.347, 0.020], [0.43, 0.022], [0.51, 0.024], [0.594, 0.026], [0.68, 0.030], [0.77]], bowl = 0.66, collarRows = 3, hug = 0, fat = null, dense = 0, collarKept = 4, heart, mid }) {
  const lap = 0.05, turned = 0.03, q = [0, 0, 0];
  const sideAt = (v) => form.at(PI / 2, v, q);
  const vPit = levelBy((v) => sideAt(v)[1] > pit), vTop = levelBy((v) => sideAt(v)[0] < top), vNeck = levelBy((v) => sideAt(v)[0] < 0.066);
  // The point in which the collar ends inside: one place for all columns
  const tip = sideAt(0)[1] - 0.034;
  const shape = (turn, v, fine, o) => {
    form.at(turn, v, o);
    const y = o[1];
    let f = hang(turn, y, folds) * (ramp(-y, -1.47, -1.36) * 0.9 + 0.1);
    const x = crease(o[0], y, o[2], loose) * ramp(-y, -1.47, -1.4);
    f += fine ? x : 0.7 * x;
    if (fine) {
      f += fineLinenFolds(turn, y, seed, loose * 0.85) * (0.15 + 0.85 * ramp(v * form.long, 0.015, 0.055));
      f += sewnEdge((1 - v) * form.long, turn * 0.24, 0.018) + 0.00035 * slubWeave(o[0] + o[2] * 0.7, y, weaveScale);
    }
    o[8] = f;
    form.off(turn, v, f + (fat?.(turn, y) ?? 0), o);
  };
  const lower = Array.isArray(rows) ? [...rows.map((y) => form.level(y)), vPit] : steps(rows).map((k) => mix(1, vPit, k));
  // The rings of the lining are at the heights of the rows outside it, and its faces are split the same way
  const ring = (y) => lower.reduce((m, v) => (abs(v - form.level(y)) < abs(m - form.level(y)) ? v : m));
  const peak = cavity.at(-1)[0], inner = [[0, 1, 0, 1], ...cavity.slice(0, -1).map(([y, gap], i) => [(i + 1) / cavity.length, ring(y), gap, 1]), [1, form.level(peak), 0, 0]];
  const levels = [...lower, ...[1, 2, 3, 4].map((k) => mix(vPit, vTop, k / 4)), ...[1, 2].map((k) => mix(vTop, vNeck, k / 2)), ...steps(collarRows).slice(1).map((k) => mix(vNeck, 0, k))];
  const rowOf = (v) => lap + (1 - lap - turned) * (1 - v);
  const rowList = [...inner.map(([k]) => lap * (1 - k)).reverse().slice(0, -1), ...levels.map(rowOf), 1 - turned * 0.5, 1];
  rowList[inner.length - 1] = lap; rowList[rowList.length - 3] = 1 - turned;
  const r0 = inner.length - 2 + lower.length, r1 = r0 + 4, middle = (cols * 3) / 4, [c0, c1] = [middle - across, middle + across];
  // Before and behind the gap between the legs the columns are closer together: there the cloth goes from one leg to the other. The odd ones lie half-way (`refine`)
  const even = (c) => { const x = c / cols, m = round(x * 2) / 2, d = abs(x - m); return m + Math.sign(x - m) * d * (1 - (dense || 0.24) * (1 - ramp(d, 0.02, 0.16))); };
  const colList = steps(cols).map((x, c) => (c % 2 ? (even(c - 1) + even(c + 1)) / 2 : even(c)));
  const [s0, s1, t0, t1] = [colList[c0], colList[c1], rowList[r0], rowList[r1]];
  const legRows = rowList.indexOf(rowOf(ring(0.95))), between = (c) => min(c, abs(c - cols / 2), cols - c) < 2; // the cloth between the legs
  const around = [];
  for (let r = r0 + 2; r < r1; r++) around.push([r, c0]);
  for (let c = c0; c < c1; c++) around.push([r1, c]);
  for (let r = r1; r > r0; r--) around.push([r, c1]);
  for (let c = c1; c > c0; c--) around.push([r0, c]);
  for (let r = r0; r < r0 + 2; r++) around.push([r, c0]);
  const spec = { legs, splitSpan, hemLeg, sleeves, armX, armY, heart, mid };
  const patch = {
    name, material: 'cloth', zoom, cols: colList, rows: rowList, fold: lap, lined: true,
    skip: (r, c) => c % 2 === 1 && (r === 0 || (r <= legRows && between(c))), refine: (r, c) => c % 2 === 1 && r < rowList.length - collarKept && !(r >= r0 && r <= r1 && ((c > c0 && c < c1) || (cols - c > c0 && cols - c < c1))) && 'c',
    fine: (r) => r >= inner.length - 1,
    hole: (s, t) => t > t0 && t < t1 && ((s > s0 && s < s1) || (s > 1 - s1 && s < 1 - s0)),
    at: (s, t, fine, o) => {
      const turn = (s - 0.5) * TAU;
      if (t < lap) {
        // The finest folds of the cloth go deeper than its corners: in the fine surface the lining makes room for them
        const k = 1 - t / lap, [, v, wide, share] = along(inner, k), gap = wide + (fine ? 0.005 * ramp(k, 0, 0.03) : 0);
        shape(turn, v, false, o);
        o[9] = o[0] * share; o[11] = o[2] * share;
// Before and behind the legs it lies straight behind the cloth, at the sides beside it: when one leg goes forward and the other back, the two stay side by side
        const [a, b] = [sin(turn), cos(turn)], far = gap * (1 - hug * ramp(abs(a), 0.2, 0.42));
        o[0] = share * (o[0] - far * a * ramp(abs(a), 0.35, 0.85)); o[2] = share * (o[2] - far * b);
        o[7] = k; o[1] = mix(peak, o[1], ramp(share, 0, 0.6));
        return;
      }
      const u = clip((t - (1 - turned)) / turned);
      shape(turn, u > 0 ? 0 : 1 - clip((t - lap) / (1 - lap - turned)), fine, o);
      o[7] = 0;
      if (u > 0) {
        const k = u < 0.5 ? mix(1, 0.72, u * 2) : mix(0.72, 0, u * 2 - 1);
        o[0] *= k; o[2] = -0.018 + (o[2] + 0.018) * k; o[1] = u < 0.5 ? o[1] - 0.032 * u : mix(o[1] - 0.016, tip, u * 2 - 1); o[7] = 0.2 + u;
      }
    },
    paint: (o, s, t, c) => {
      clothPaint(c, tone, o, o[8], weaveScale, rough);
      if (trim && !o[7]) trim(o, (s - 0.5) * TAU, c);
      if (o[7] > 0) shadeBy(c, 1 - 0.72 * ramp(o[7], 0, 0.4));
    },
    // The lining has the bones of the cloth outside it, so the two stay apart in the stride. Its top goes with the legs as one bowl, so it does not fold into itself in a bow
    bones: (o, w, s, t) => gownBones(t < lap ? [o[9], min(o[1], bowl), o[11]] : o, w, spec),
  };
  const o = new Array(12).fill(0);
  const loop = around.map(([r, c]) => { patch.at(colList[c], rowList[r], false, o); return [o[0], o[1], o[2]]; });
  const bodyX = (y) => { let x = 0; for (const a of [-0.5, -0.3, -0.15, 0, 0.15, 0.3, 0.5]) for (const s of [1, -1]) { shape(s * (PI / 2 + a), levelBy((v) => form.at(PI / 2 + a, v, q)[1] > y), false, o); x = max(x, abs(o[0])); } return x; };
  /** The row at this height. */
  const rowAt = (y) => rowList.indexOf(rowOf(ring(y)));
  return { form, legs, shape, patch, rowAt, armhole: { around, loop, cols, r0, r1 }, bodyX, spec };
}

/**
 * A sleeve that is sewn into the armhole of `gown`. It goes up along the arm to under the armpit, and from there in a bow over the shoulder to the seam, whose
 * corners and bones it shares. In the cuff it turns back in, and closes round the wrist: the point of its lining rests on the ball of the wrist (`joinSleeve`).
 *   `size`: rows of [way from the wrist, front, back, outside, inside] in metres; `out`: how far from the bones the middle of the cloth is.
 *   `sewn`: over how much of the way to the seam the arm gives its pull over to the gown. `led`: whether the upper arm stays the strongest bone up to the seam.
 */
function buildSetInSleeve({ name = 'sleeve', gown, material = 'cloth', tone = UNDYED, size, out, cuff = -0.007, under = 1.079, seed = 2, trim = null, rows = 7, zoom = 0.85, weaveScale = 1.05, rough = 0.91, room = [0.0115, 0.014], rise = 1.06, high: top = 0.09, ball = 0.0155, cup = 0.62, lean = 0, sink = null, full = 6 + rows, rim = 5, sewn = 1, led = false }) {
  const J = JOINT, { loop } = gown.armhole, n = loop.length;
  const low = hypot(...sub(J.hand, J.forearm)), high = hypot(...sub(J.forearm, J.upperArm));
  const line = (e) => (e < low ? lerp3(J.hand, J.forearm, e / low) : lerp3(J.forearm, J.upperArm, (e - low) / high));
  const end = levelBy((e) => line(e)[1] < under), body = [];
  for (let i = 0; i <= 24; i++) { const e = mix(cuff, end, i / 24); body.push([e, gown.bodyX(line(e)[1])]); }
  const middles = [];
  for (let i = 0; i <= 12; i++) {
    const e = mix(cuff, end, i / 12), p = line(e), inside = along(size, e)[4], beside = along(body, e)[1] + mix(room[1], room[0], ramp(e, end - 0.12, end)) + inside;
    const x = J.upperArm[0] + (beside - J.upperArm[0] - (J.upperArm[1] - p[1]) * sin(lean)) / cos(lean);
    middles.push([e, max(p[0] + along(out, e)[1], x), p[1], p[2]]);
  }
  const axis = [1, 2, 3].map((k) => curve(middles.map((m) => [m[0] - cuff, m[k]])));
  const capLong = hypot(...sub(J.upperArm, line(end))) - 0.05;
  const back = 0.075, tube = 0.66, c = [0, 0, 0], d = [0, 0, 0];
  const lining = [[0, ball, 0], [0.38, 0.03, cup], [0.66, 0.028, mix(cup, 1, 0.58)], [0.9, cuff + 0.004, 0.93], [1, cuff, 1]];
  const ring = (a, e, k, fine, o) => {
    const x0 = e - cuff;
    for (let i = 0; i < 3; i++) { c[i] = axis[i](max(0, x0)); d[i] = axis[i](min(end - cuff, x0 + 0.012)) - axis[i](max(0, x0 - 0.012)); }
    const T = unit(d), X = unit([-T[0] * T[2], -T[1] * T[2], 1 - T[2] * T[2]]), Y = cross(T, X), [front, side] = [cos(a), sin(a)];
    const [, f, b, u, i2] = along(size, e), bend = 1 - ramp(abs(e - low), 0.01, 0.105), free = ramp(e - cuff, 0.006, 0.075) * (1 - ramp(e, end - 0.05, end));
    const rings = bend * (0.35 + 0.65 * front) * sin(e * 185 + 2.1 * sin(a + 0.6) + 8 * noise(front * 1.3 + seed, side * 1.3, e * 11)) * (0.4 + 1.1 * noise(front * 2 + 4, side * 2 + seed, e * 16));
    const long = 0.5 - (0.5 - 0.5 * cos(4 * a + e * 11 + 3 * noise(front * 1.2, side * 1.2 + seed, e * 5))) ** 1.5;
    let h = (0.2 + 0.8 * free) * (0.0026 * rings + 0.0032 * long) * (1 - 0.5 * ramp(-side, 0, 0.4));
    const x2 = crease(front * 0.05 + seed, e * 1.1, side * 0.05, 0.72) * free;
    h += fine ? x2 + 0.00032 * slubWeave(a * 0.045, e, weaveScale) + sewnEdge(e - cuff, a * 0.036, 0.015) : 0.6 * x2;
    o[8] = 0.0026 * rings + 0.0034 * long;
    const [zz, xx] = [front > 0 ? f : b, side > 0 ? u : i2], r = 1 / hypot(front / zz, side / xx) + h - (sink?.(front, side, e) ?? 0);
    for (let j = 0; j < 3; j++) o[j] = c[j] + (X[j] * front + Y[j] * side) * r * k;
    return T;
  };
  const from = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  return {
    name, material, zoom, twin: true, fold: back, cols: steps(n), ball, refine: (r, c) => c % 2 === 1 && r > rim && r <= full && 'c', fine: (r) => r <= 10,
    rows: [...lining.slice(0, -1).map(([k]) => back * k), back, ...steps(rows).slice(1).map((k) => mix(back, tube, k)), ...[1, 2, 3, 4].map((k) => mix(tube, 1, k / 4))],
    at: (s, t, fine, o) => {
      const a = s * TAU;
      o[6] = 0; o[7] = 0;
      if (t < back) {
        const [k, e, share] = along(lining, t / back);
        ring(a, e, share, false, o); o[7] = 1 - k; o[5] = e;
        return;
      }
      const at = (((s % 1) + 1) % 1) * n, j = min(n - 1, floor(at)), l = lerp3(loop[j], loop[(j + 1) % n], at - j);
      [o[9], o[10], o[11]] = l;
      if (t <= tube) { o[5] = mix(cuff, end, (t - back) / (tube - back)); ring(a, o[5], 1, fine, o); return; }
      const u = (t - tube) / (1 - tube);
      const T = ring(a, end, 1, fine, from), lift = max(0, l[1] - from[1]) * rise, turn = add(from, T, lift / max(0.5, T[1]));
      for (let k = 0; k < 3; k++) o[k] = (1 - u) ** 2 * from[k] + 2 * u * (1 - u) * turn[k] + u * u * l[k];
      o[8] = from[8] * (1 - u); o[5] = end; o[6] = u;
    },
    paint: (o, s, t, k) => {
      clothPaint(k, tone, o, o[8], weaveScale, rough);
      if (trim && !o[7]) trim(o, k);
      if (o[7] > 0) shadeBy(k, 1 - 0.72 * ramp(o[7], 0, 0.35));
      if (o[6] > 0.93) shadeBy(k, 1 - 0.14 * bump(o[6] - 0.985, 0.03));
    },
    bones: (o, w) => {
      const e = o[5] + o[6] * capLong, over = ramp(e, end - top, end + capLong * sewn), up = glide(e, low - 0.12, low + 0.165, 0.15);
      if (over > 0) { gownBones([o[9], o[10], o[11]], w, gown.spec); for (const b in w) w[b] *= over; }
      w.forearmL = (w.forearmL ?? 0) + (1 - over) * (1 - up);
      w.upperArmL = (w.upperArmL ?? 0) + (1 - over) * up;
      if (led && o[6] > 0 && o[6] < 0.99) armLeads(w);
    },
  };
}

/** Sews both sleeves into the gown and rests the point of each lining on the ball of the wrist. */
function joinSleeves(api, gown, sleeve, ground = gown.patch.name) {
  const { around, cols } = gown.armhole, last = sleeve.rows.length - 1;
  for (const side of [0, 1]) {
    around.forEach(([r, c], j) => api.weld(api.ids(sleeve.name, last, j, side), api.ids(ground, r, side ? cols - c : c)));
    const [tip, wrist] = [api.ids(sleeve.name, 0, 0, side), api.ids('palm', 0, 0, side)];
    for (const at of api.same(tip)) api.shine(at, [0, -1, 0]);
    api.seat(tip, wrist, [0, 1, 0]);
    // The two points have the same bones, half of the hand and half of the forearm, so they stay together when the hand turns, and wrist and lining both give way a little
    const [hand, forearm] = side ? ['handR', 'forearmR'] : ['handL', 'forearmL'];
    for (const at of [...api.same(tip), ...api.same(wrist)]) at.mesh.bones[at.id] = { [hand]: 0.51, [forearm]: 0.49 };
    api.tack(tip); api.tack(wrist);
  }
}
/** The light on the two points of a gown: the lining of the skirt looks down, the cup in the collar looks up. */
function finishGown(api, gown) {
  const { name, rows } = gown.patch;
  for (const at of api.same(api.ids(name, 0, 0))) api.shine(at, [0, -1, 0]);
  for (const at of api.same(api.ids(name, rows.length - 1, 2))) api.shine(at, [0, 1, 0]);
}

/**
 * The outside of a gown with its sleeves as one surface, for a garment that lies over it: `on(p)` gives the nearest place, the way out of the cloth there and its
 * bones. What is laid at a distance from it with the same bones moves with it and stays outside it.
 */
function outsideOf(gown, sleeve) {
  const at = new Map(), points = [], faces = [], o = new Array(12).fill(0);
  const add1 = (part, s, t, side) => {
    o.fill(0); part.at(s, t, false, o);
    const p = side ? [-o[0], o[1], o[2]] : [o[0], o[1], o[2]], key = p.map((x) => round(x * 1e5)).join();
    if (!at.has(key)) {
      let w = {};
      part.bones([...o], w, s, t);
      if (side) w = swapBones(w);
      at.set(key, points.push({ p, n: [0, 0, 0], w }) - 1);
    }
    return at.get(key);
  };
  const lay = (part, from, to, side) => {
    const list = [];
    for (let r = from; r < to; r++) for (let c = 0; c < part.cols.length - 1; c++) {
      const [s0, s1, t0, t1] = [part.cols[c], part.cols[c + 1], part.rows[r], part.rows[r + 1]];
      if (part.hole?.((s0 + s1) / 2, (t0 + t1) / 2)) continue;
      const q = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]].map(([s, t]) => add1(part, s, t, side));
      list.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
    }
    let vote = 0;
    const normals = list.map(([a, b, c]) => cross(sub(points[b].p, points[a].p), sub(points[c].p, points[a].p)));
    const middle = (y) => { const near = list.flat().map((k) => points[k].p).filter((p) => abs(p[1] - y) < 0.03); return near.reduce((m, p) => add(m, p, 1 / near.length), [0, 0, 0]); };
    for (let k = 0; k < list.length; k += 7) vote += Math.sign(dot(normals[k], sub(points[list[k][0]].p, middle(points[list[k][0]].p[1])))) * hypot(...normals[k]);
    list.forEach((f, k) => { const n = normals[k].map((x) => x * Math.sign(vote)); faces.push(f); for (const v of f) points[v].n = add(points[v].n, n); });
  };
  lay(gown.patch, gown.patch.rows.indexOf(gown.patch.fold), gown.patch.rows.length - 3, 0);
  for (const side of [0, 1]) lay(sleeve, sleeve.rows.indexOf(sleeve.fold), sleeve.rows.length - 1, side);
  for (const q of points) q.n = unit(q.n);
  const boxes = faces.map((f) => { const p = f.map((k) => points[k].p); return [0, 1, 2].map((k) => [min(...p.map((x) => x[k])), max(...p.map((x) => x[k]))]); });
  const nearest = (p, [a, b, c]) => {
    const [ab, ac, ap] = [sub(b, a), sub(c, a), sub(p, a)], [d1, d2] = [dot(ab, ap), dot(ac, ap)];
    if (d1 <= 0 && d2 <= 0) return [1, 0, 0];
    const bp = sub(p, b), [d3, d4] = [dot(ab, bp), dot(ac, bp)];
    if (d3 >= 0 && d4 <= d3) return [0, 1, 0];
    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) { const k = d1 / (d1 - d3); return [1 - k, k, 0]; }
    const cp = sub(p, c), [d5, d6] = [dot(ab, cp), dot(ac, cp)];
    if (d6 >= 0 && d5 <= d6) return [0, 0, 1];
    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) { const k = d2 / (d2 - d6); return [1 - k, 0, k]; }
    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const k = (d4 - d3) / (d4 - d3 + (d5 - d6)); return [0, 1 - k, k]; }
    const k = va + vb + vc;
    return [va / k, vb / k, vc / k];
  };
  const on = (p) => {
    let least = Infinity, best = null;
    faces.forEach((f, i) => {
      let far = 0;
      for (let k = 0; k < 3; k++) { const [l, h] = boxes[i][k], d = max(l - p[k], p[k] - h, 0); far += d * d; }
      if (far >= least) return;
      const c = f.map((k) => points[k].p), m = nearest(p, c), q = [0, 1, 2].map((k) => m[0] * c[0][k] + m[1] * c[1][k] + m[2] * c[2][k]), d = sub(p, q), l = dot(d, d);
      if (l < least) { least = l; best = { f, m, q }; }
    });
    const w = {}; let n = [0, 0, 0];
    best.f.forEach((k, j) => { n = add(n, points[k].n, best.m[j]); for (const b in points[k].w) w[b] = (w[b] ?? 0) + points[k].w[b] * best.m[j]; });
    return { p: best.q, n: unit(n), w };
  };
  return { on, points, faces };
}

/** Columns of guide places from lines that go from the neck to the hem: `columns` counts lines, `down` goes from 0 at the hem to 1 at the neck. */
function alongLines(lines, columns, down) {
  const guide = (list, x) => {
    const i = min(list.length - 2, floor(x)), t = x - i, [a, b, c, d] = [list[max(0, i - 1)], list[i], list[i + 1], list[min(list.length - 1, i + 2)]];
    return b.map((_, k) => b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k]))));
  };
  return columns.map((x) => down.map((v) => guide(lines.map((l) => guide(l, (1 - v) * (l.length - 1))), x)));
}

/**
 * A cloth that lies on another one (`outsideOf`): one closed slab. Its upper and its under side meet in every edge, also round a slit or an armhole, so it has no
 * open side anywhere.
 *   `nodes`: a guide place for each column and row, near the cloth below; `down`: the rows, 0 at the hem and 1 at the neck; `skip(column, row)`: no cloth here.
 *   `spare(column, row)`: only the fine file has this corner, on both sides (`betweenOf`).
 *   `out(s, v, p)`: how far the middle of the slab is from the cloth below; `thick`: half of its thickness; `ring`: the last column is the first one again.
 */
function buildLaidCloth({ name, material = 'mantle', over, nodes, down, at = steps(nodes.length - 1), skip = () => false, ring = false, out, thick = 0.003, folds = () => 0, tone = UNDYED, zoom = 0.88, weaveScale = 0.88, rough = 0.91, paint = null, settle = null, spare = () => null, clear = 0.011, whole = false }) {
  const FINE = 4, rows = [...down.map((v) => v / 2), ...down.slice(0, -1).map((v) => 1 - v / 2).reverse()], [nc, nr] = [nodes.length, down.length], [nu, nv] = [(nc - 1) * FINE + 1, (nr - 1) * FINE + 1];
  const none = (c, r) => (ring ? false : c < 0 || c >= nc - 1) || r < 0 || r >= nr - 1 || skip(ring ? (c + nc - 1) % (nc - 1) : c, r);
  const base = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const [c, w] = [min(nc - 2, floor(i / FINE)), min(nr - 2, floor(j / FINE))], [a, b] = [i / FINE - c, j / FINE - w];
    base.push(over.on(lerp3(lerp3(nodes[c][w], nodes[c + 1][w], a), lerp3(nodes[c][w + 1], nodes[c + 1][w + 1], a), b)));
  }
  // The way out is smoothed over the neighbours in the same cloth, so it lies over a crease and does not go down into it
  const step = (i, j, a, b) => {
    const [x, y] = [ring ? (i + a + nu - 1) % (nu - 1) : i + a, j + b];
    if (x < 0 || y < 0 || x >= nu || y >= nv) return j * nu + i;
    const cells = [-0.5, 0.5].map((side) => (a ? none(floor((i + a / 2) / FINE), floor((j + side) / FINE)) : none(floor((i + side) / FINE), floor((j + b / 2) / FINE))));
    return cells[0] && cells[1] ? j * nu + i : y * nu + x;
  };
  if (settle) {
    // The cloth settles: it is drawn smooth and pushed out of the garment below, by turns, and so are its bones. It then spans the hollow between arm and back, and
    // has no sharp crease in which its two sides could meet. The left half is worked out, the right half is its mirror image.
    const { rounds, pull, edge, blend } = settle, middle = (nu - 1) / 2, sv = (k) => { const [x, y] = [(k % nu) / FINE, floor(k / nu) / FINE], [c, w] = [min(nc - 2, floor(x)), min(nr - 2, floor(y))]; return [mix(at[c], at[c + 1], x - c), mix(down[w], down[w + 1], y - w)]; };
    const half = base.map((_, k) => k).filter((k) => k % nu <= middle), other = (k) => k - (k % nu) + nu - 1 - (k % nu);
    const guides = base.map((_, k) => { const [i, j] = [k % nu, floor(k / nu)], [c, w] = [min(nc - 2, floor(i / FINE)), min(nr - 2, floor(j / FINE))], [a, b] = [i / FINE - c, j / FINE - w]; return lerp3(lerp3(nodes[c][w], nodes[c + 1][w], a), lerp3(nodes[c][w + 1], nodes[c + 1][w + 1], a), b); });
    const pairs = half.map((k) => { const [i, j] = [k % nu, floor(k / nu)]; return [[step(i, j, -1, 0), step(i, j, 1, 0)], [step(i, j, 0, -1), step(i, j, 0, 1)]].filter(([a, b]) => a !== k && b !== k); });
    let place = guides.map((p) => [...p]);
    const push = () => { for (const k of half) { const near = over.on(place[k]), d = dot(sub(place[k], near.p), near.n), want = out(...sv(k), place[k]); if (d < want) place[k] = add(place[k], near.n, want - d); if (k % nu === middle) place[k][0] = 0; place[other(k)] = flip(place[k]); } };
    push();
    for (let round = 0; round < rounds; round++) {
      for (let again = 0; again < 6; again++) {
        const next = half.map((k, m) => { let q = place[k]; for (const [a, b] of pairs[m]) q = add(q, sub(lerp3(place[a], place[b], 0.5), place[k]), 0.45); return lerp3(q, guides[k], [0.4, edge(...sv(k)), pull(...sv(k))][pairs[m].length]); });
        half.forEach((k, m) => { place[k] = next[m]; if (k % nu === middle) place[k][0] = 0; place[other(k)] = flip(place[k]); });
      }
      push();
    }
    // Between the lines that the simpler file keeps the cloth is straight. Where it comes too close to the garment below, the lines beside it move out
    const keptC = nodes.map((_, c) => c).filter((c) => spare(c, 0) !== 'c'), keptR = down.map((_, w) => w).filter((w) => spare(0, w) !== 'r');
    const within = (list, x) => { let q = 0; while (q < list.length - 2 && x >= list[q + 1] * FINE) q++; return [list[q] * FINE, list[q + 1] * FINE]; };
    if (keptC.length < nc || keptR.length < nr) for (let round = 0; round < 24; round++) for (const k of half) {
      const [i, j] = [k % nu, floor(k / nu)], [i0, i1] = within(keptC, i), [j0, j1] = within(keptR, j), [a, b] = [(i - i0) / (i1 - i0), (j - j0) / (j1 - j0)];
      if (none(floor((i0 + 0.5) / FINE), floor((j0 + 0.5) / FINE)) || none(floor((i1 - 0.5) / FINE), floor((j0 + 0.5) / FINE))) continue;
      const ends = [[j0 * nu + i0, (1 - a) * (1 - b)], [j0 * nu + i1, a * (1 - b)], [j1 * nu + i0, (1 - a) * b], [j1 * nu + i1, a * b]].filter(([, x]) => x > 0.01), all = ends.reduce((t, [, x]) => t + x * x, 0);
      const p = ends.reduce((q, [e, x]) => add(q, place[e], x), [0, 0, 0]), near = over.on(p), d = dot(sub(p, near.p), near.n), want = min(out(...sv(k), p), typeof clear === 'function' ? clear(...sv(k)) : clear);
      if (d < want) for (const [e, x] of ends) { place[e] = add(place[e], near.n, ((want - d) * x) / all * 0.6); if (e % nu === middle) place[e][0] = 0; place[other(e)] = flip(place[e]); }
    }
    let bones = place.map((p, k) => (k % nu <= middle ? over.on(p).w : null));
    half.forEach((k) => { bones[other(k)] = swapBones(bones[k]); });
    for (let round = 0; round < blend; round++) {
      const next = new Array(bones.length);
      half.forEach((k, m) => { const w = {}; for (const [q, share] of [[k, 1 - 0.4 * pairs[m].length], ...pairs[m].flat().map((q) => [q, 0.2])]) for (const b in bones[q]) w[b] = (w[b] ?? 0) + bones[q][b] * share; next[k] = w; next[other(k)] = swapBones(w); });
      bones = next;
    }
    base.forEach((b, k) => {
      const [i, j] = [k % nu, floor(k / nu)], [a, c, d, e] = [step(i, j, 1, 0), step(i, j, -1, 0), step(i, j, 0, 1), step(i, j, 0, -1)], n = unit(cross(sub(place[a], place[c]), sub(place[d], place[e])));
      b.p = place[k]; b.w = armLeads(bones[k], 0.27); b.n = dot(n, b.n) < 0 ? n.map((x) => -x) : n;
    });
  }
  for (let turn = 0; turn < (settle?.even ?? 3); turn++) {
    const n = base.map((_, k) => { const [i, j] = [k % nu, floor(k / nu)]; let m = [0, 0, 0]; for (const [a, b] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) m = add(m, base[step(i, j, a, b)].n); return unit(m); });
    n.forEach((x, k) => { base[k].n = x; });
  }
  const full = nodes.map((_, c) => down.map((_v, w) => Number(![[c - 1, w - 1], [c, w - 1], [c - 1, w], [c, w]].some(([a, b]) => none(a, b)))));
  const find = (s, v) => {
    let c = 0; while (c < nc - 2 && s > at[c + 1]) c++;
    let w = 0; while (w < nr - 2 && v > down[w + 1]) w++;
    const [a, b] = [clip((s - at[c]) / (at[c + 1] - at[c])), clip((v - down[w]) / (down[w + 1] - down[w]))], [x, y] = [(c + a) * FINE, (w + b) * FINE], [i, j] = [min(nu - 2, floor(x + 1e-9)), min(nv - 2, floor(y + 1e-9))];
    return {
      near: [[j * nu + i, (1 - x + i) * (1 - y + j)], [j * nu + i + 1, (x - i) * (1 - y + j)], [(j + 1) * nu + i, (1 - x + i) * (y - j)], [(j + 1) * nu + i + 1, (x - i) * (y - j)]].filter(([, k]) => k > 1e-9),
      open: mix(mix(full[c][w], full[c + 1][w], a), mix(full[c][w + 1], full[c + 1][w + 1], a), b),
    };
  };
  const side = (t) => (t > 0.5 ? [2 * (1 - t), -1] : [2 * t, 1]);
  const row = (v) => { let w = 0; while (w < nr - 2 && v > down[w + 1]) w++; return w; };
  return {
    name, material, zoom, whole, cols: at, rows, down, closedSlab: true, laid: true, brink: new Set(nodes.map((_, c) => c).filter((c) => down.some((_v, w) => w < nr - 1 && none(c - 1, w) !== none(c, w)))), refine: (r, c) => spare(c, min(r, 2 * nr - 2 - r)),
    hole: (s, t) => { let c = 0; while (c < nc - 2 && s > at[c + 1]) c++; return skip(c, row(side(t)[0])); },
    at: (s, t, fine, o) => {
      const [v, way] = side(t), { near, open } = find(ring ? ((s % 1) + 1) % 1 : clip(s), v);
      let [p, n] = [[0, 0, 0], [0, 0, 0]];
      for (const [k, m] of near) { p = add(p, base[k].p, m); n = add(n, base[k].n, m); }
      n = unit(n);
      const f = folds(s, v, p), h = (settle ? 0 : out(s, v, p)) + f + way * thick * open;
      for (let k = 0; k < 3; k++) o[k] = p[k] + n[k] * h;
      o[3] = v; o[4] = s; o[5] = open; o[7] = way < 0 ? 0.6 : 0; o[8] = f;
      if (fine) o[9] = (way > 0 ? f + 0.00035 * slubWeave(p[0] + p[2] * 0.6, p[1], weaveScale) : -f) * ramp(open, 0, 1);
    },
    paint: (o, s, t, c) => {
      if (paint) paint(o, c);
      else { clothPaint(c, tone, o, o[8] * 0.85, weaveScale, rough); if (o[5] < 0.22) shadeBy(c, 0.87); }
      if (o[7] > 0) shadeBy(c, 0.77);
    },
    bones: (o, w, s, t) => { for (const [k, m] of find(ring ? ((s % 1) + 1) % 1 : clip(s), side(t)[0]).near) for (const b in base[k].w) w[b] = (w[b] ?? 0) + base[k].w[b] * m; },
  };
}

// ---------------------------------------------------------------------------
// Character 1: `hero_shlishi_woman_sculpt` (`shlishi_woman_45.jpg` & `shlishi_woman_clay_wire.jpg`)
// ---------------------------------------------------------------------------

// A loose dress without a belt (`shlishi_woman_45.jpg`): from the bust to the ground it only gets wider. At the height of the hands it is narrow enough to
// leave them free, and front and back have room for the stride. The collar goes up under the tichel.
const SHLISHI_DRESS = [
  [1.578, 1.556, 1.594, 0.0495, 0.0510, 0.0505, -0.018],
  [1.548, 1.530, 1.562, 0.0505, 0.0520, 0.0515, -0.018],
  [1.508, 1.494, 1.518, 0.0570, 0.0560, 0.0590, -0.018],
  [1.474, 1.462, 1.486, 0.0840, 0.0700, 0.0770, -0.018],
  [1.450, 1.436, 1.458, 0.1280, 0.0860, 0.0940, -0.016],
  [1.408, 1.394, 1.412, 0.1600, 0.1000, 0.1060, -0.014],
  [1.345, 1.335, 1.345, 0.1700, 0.1180, 0.1160, -0.010],
  [1.250, 1.246, 1.250, 0.1740, 0.1340, 0.1280, -0.006],
  [1.100, 1.100, 1.100, 0.1790, 0.1540, 0.1460, -0.002],
  [0.900, 0.900, 0.900, 0.1890, 0.1800, 0.1740, 0.000],
  [0.740, 0.740, 0.740, 0.2080, 0.2060, 0.2020, 0.002],
  [0.600, 0.600, 0.600, 0.2570, 0.2350, 0.2330, 0.003],
  [0.320, 0.320, 0.320, 0.2752, 0.2540, 0.2460, 0.005],
  [0.015, 0.015, 0.015, 0.2766, 0.2566, 0.2720, 0.005],
];

function assembleShlishiWoman() {
  const face = buildHead({
    hair: 0x2c1f17, covered: true, calmEye: true, skin: 0xcfa07b, beard: null,
    low: -0.142, top: 0.092, neck: 0.85, browHair: 0.66, brow: 0.68, jaw: 0.88,
    nose: 0.86, lips: 1.12, lash: 1.18, full: 1.10, cheek: 0.96, lipTone: 0xa86758, iris: 0x433528, zoom: 2.85,
  });

  const dressForm = loft(SHLISHI_DRESS, null, { square: 0.16 });
  const dressFolds = { n: 12, top: 1.26, deep: 0.006, seed: 4.6, long: 1.10 };
  const dressTrim = (o, turn, c) => {
    if (o[7] === 0) {
      const y = o[1];
      if (y > 1.490 && y < 1.512) shadeBy(c, 0.92);
      if (y > 0.042 && y < 0.049) shadeBy(c, 0.93);
    }
  };
  const gown = buildGown({ name: 'dress', form: dressForm, folds: dressFolds, seed: 15, trim: dressTrim, heart: [0.9, 1.02, 1.02, 1.16], mid: 0.8, rows: [0.015, 0.098, 0.18, 0.264, 0.347, 0.43, 0.51, 0.594, 0.68, 0.79, 0.85, 0.91, 1.03, 1.12], cavity: [[0.098, 0.010], [0.18, 0.013], [0.264, 0.015], [0.347, 0.016], [0.43, 0.016], [0.51, 0.015], [0.594, 0.014], [0.68, 0.018], [0.77]] });
  const sleeve = buildSetInSleeve({
    gown, seed: 19, cuff: 0.004, sewn: 1.5, out: [[-0.02, 0.004], [0.08, 0.012], [0.265, 0.018], [0.42, 0.016]],
    size: [[-0.02, 0.058, 0.050, 0.050, 0.038], [0.04, 0.056, 0.047, 0.048, 0.036], [0.13, 0.047, 0.045, 0.047, 0.036], [0.265, 0.050, 0.049, 0.049, 0.038], [0.42, 0.053, 0.053, 0.052, 0.040]],
    trim: (o, c) => { if (o[5] > 0.010 && o[5] < 0.016) shadeBy(c, 0.91); },
  });

  const tichelPattern = (c, f, n, turn, u) => {
    const band = n % 2 === 0 ? 1.0 : 0.87;
    const creaseShade = f > 0.74 ? 0.70 : 1.0;
    const contrastBand = (u > 0.14 && u < 0.42 && cos(turn) > -0.25) ? 0.92 : 1.0;
    shadeBy(c, band * creaseShade * contrastBand);
  };
  // The bun is modelled in the wrap itself, so nothing goes through anything. The rim runs lower from the ear back and is closed against the collar of the dress.
  const half = [0, 7, 14, 21, 27, 33, 42, 55, 70, 85, 100, 115, 130, 145, 162, 180].map((x) => x / 360);
  const tichel = buildWrap({
    name: 'tichel', material: 'scarf', inward: 0.60, temple: 0.25, arch: 1.4,
    rim: [0.056, -0.092, -0.116], top: 0.135, bands: 3.8, slope: 1.65, thick: 0.0056,
    crown: [[0, 1], [0.20, 1.05], [0.38, 1.03], [0.54, 0.94], [0.74, 0.68], [0.88, 0.36], [1, 0]],
    half: [0.0855, 0.100, 0.104], nape: 0.38, bun: 0.012, stripe: tichelPattern,
    knot: { y: -0.022, z: -0.118, half: [0.050, 0.047, 0.044] },
    cols: [...half, ...half.slice(0, -1).reverse().map((x) => 1 - x)],
    rows: [0, 0.06, 0.11, 0.155, 0.20, 0.26, 0.32, 0.38, 0.43, 0.50, 0.58, 0.67, 0.78, 0.89, 1], seed: 27, zoom: 2.05,
  });

  return {
    kind: 'shlishi_woman',
    tall: 1.64,
    arms: 0, // The arms hang as those of the pilgrims (`test-cycle17a`)
    tones: { cloth: hex(0x323149), scarf: hex(0x6e8099) },
    parts: [
      face,
      ...buildHands(face, { handSize: 0.92, grip: 0.30, wristStart: 0.008, cantOut: 0.03 }),
      ...buildFeet(face, { stocking: 0x202025 }),
      gown.patch,
      sleeve,
      tichel,
    ],
    join: (api) => {
      finishGown(api, gown);
      for (const name of ['cloth', 'skin']) api.pin(api.meshes[name], name);
      joinSleeves(api, gown, sleeve);
    },
  };
}

// ---------------------------------------------------------------------------
// Character 2: `hero_biblical_man_sculpt` (`biblical_man_45.jpg` & `biblical_man_clay_wire.jpg`)
// ---------------------------------------------------------------------------

/** Linen under-tunic: drawn in at the waist by the sash, wide enough for the stride below it. */
const BIBLICAL_LINEN = [
  [1.532, 1.512, 1.542, 0.0560, 0.0575, 0.0570, -0.018],
  [1.512, 1.494, 1.524, 0.0585, 0.0595, 0.0600, -0.018],
  [1.490, 1.472, 1.500, 0.0660, 0.0620, 0.0660, -0.018],
  ...wider(NECK.slice(1), -0.014),
  ...wider(BELTED.slice(7, 9), -0.018),
  ...wider(BELTED.slice(9, 12), -0.014),
  ...wider(BELTED.slice(12, 13), -0.006),
  ...wider(BELTED.slice(13, 14), 0.009),
  ...wider(BELTED.slice(14), 0.019),
];

/**
 * Woollen coat (`biblical_man_45.jpg`): one cloth over both shoulders, open in front from the neck to the hem and at the sides, so it has four corners. It lies on the
 * linen with its bones. Guide places in metres at 1.75 m for the left half, from the front edge over the shoulder to the middle of the back. Each line goes from the
 * neck to where front, cape and back part; the lines of the cape go on over the upper arm.
 */
const COAT_YOKE = [
  [[0.058, 1.468, 0.047], [0.063, 1.422, 0.087], [0.061, 1.362, 0.106]],
  [[0.065, 1.478, 0.033], [0.089, 1.425, 0.077], [0.091, 1.365, 0.099]],
  [[0.068, 1.483, 0.022], [0.113, 1.422, 0.066], [0.128, 1.350, 0.092]],
  [[0.072, 1.485, 0.010], [0.134, 1.424, 0.048], [0.153, 1.345, 0.078]],
  [[0.075, 1.487, 0.000], [0.148, 1.426, 0.028], [0.174, 1.352, 0.062]],
  [[0.078, 1.488, -0.010], [0.158, 1.426, 0.008], [0.200, 1.378, 0.024]],
  [[0.079, 1.489, -0.021], [0.162, 1.426, -0.012], [0.212, 1.378, -0.012]],
  [[0.077, 1.490, -0.033], [0.158, 1.426, -0.036], [0.198, 1.376, -0.050]],
  [[0.073, 1.491, -0.046], [0.146, 1.424, -0.060], [0.172, 1.350, -0.084]],
  [[0.065, 1.492, -0.060], [0.128, 1.422, -0.082], [0.154, 1.345, -0.100]],
  [[0.050, 1.494, -0.073], [0.094, 1.420, -0.102], [0.108, 1.352, -0.119]],
  [[0.028, 1.495, -0.082], [0.050, 1.418, -0.112], [0.054, 1.362, -0.126]],
  [[0.000, 1.495, -0.086], [0.000, 1.418, -0.116], [0.000, 1.362, -0.130]],
];
const COAT_CAPE = [
  [[0.174, 1.352, 0.062], [0.189, 1.308, 0.060], [0.202, 1.250, 0.050]],
  [[0.200, 1.378, 0.024], [0.238, 1.290, 0.034], [0.258, 1.195, 0.030]],
  [[0.212, 1.378, -0.012], [0.256, 1.280, -0.012], [0.278, 1.165, -0.014]],
  [[0.198, 1.376, -0.050], [0.238, 1.290, -0.054], [0.256, 1.185, -0.060]],
  [[0.172, 1.350, -0.084], [0.181, 1.300, -0.080], [0.190, 1.235, -0.072]],
];
/** Below the shoulder: height, half of the opening in front, and how far round the front and the back panel go (degrees from the middle of the front). */
const COAT_PANELS = [
  [0.415, 0.052, 75, 105], [0.50, 0.0495, 76.3, 103.3], [0.585, 0.048, 77.1, 101.8], [0.67, 0.0465, 79.25, 99.75], [0.755, 0.0455, 81.4, 97.6], [0.83, 0.045, 83, 96], [0.905, 0.045, 84.5, 94.5],
  [1.045, 0.047, 86, 93], [1.086, 0.049, 86, 93], [1.127, 0.051, 80, 102], [1.20, 0.055, 53, 110], [1.275, 0.057, 47, 121],
];

function buildBiblicalCoat(over, form) {
  const front = [0, 0.75, 1.5, 2.25, 3], cape = [4, 4.66, 5.33, 6, 6.66, 7.33, 8], back = [9, 9.6, 10.2, 10.8, 11.4, 12];
  const half = [...front, ...cape, ...back], n = half.length - 1, below = COAT_PANELS.length, [f1, b0] = [front.length - 1, n + 1 - back.length];
  const yoke = alongLines(COAT_YOKE, half, [0, 0.27, 0.52, 0.77, 1]), arm = alongLines(COAT_CAPE, cape.map((x) => x - 4), [0.10, 0.36, 0.70]);
  const round1 = (turn, y) => { const p = [0, 0, 0]; form.at(turn, form.level(y), p); return p; };
  // Behind, the column next to the middle is the one of the linen: there the cloth goes from the one leg to the other
  const turnOf = (k, [y, open, side, rear]) => (k === n ? PI : k > f1 ? mix(rear, 161.7, (k - b0) / (n - 1 - b0)) * RAD : mix(levelBy((t) => round1(t * 1.5, y)[0] < open) * 1.5, side * RAD, half[k] / 3));
  // The four corners are a little higher than the hem between them
  const panel = (k, w) => round1(turnOf(k, COAT_PANELS[w]), COAT_PANELS[w][0] + (w === 0 && (k === f1 || k === b0) ? 0.002 : 0));
  const left = half.map((x, k) => [...COAT_PANELS.map((_, w) => (k > f1 && k < b0 ? arm[k - f1 - 1][max(0, w - below + 3)] : panel(k, w))), ...yoke[k]]);
  const nodes = [...left, ...left.slice(0, -1).reverse().map((l) => l.map(flip))];
  const wide = half.slice(1).map((x, k) => (k === f1 || k === b0 - 1 ? 0.5 : x - half[k])), at = [0];
  for (const w of [...wide, ...wide.slice().reverse()]) at.push(at.at(-1) + w);
  const down = [...COAT_PANELS.map(([y]) => (y - 0.415) / 1.2), 0.79, 0.845, 0.90, 0.95, 1];
  const part = (c, r) => { const k = min(c, 2 * n - 1 - c); return r < below && (k === f1 || k === b0 - 1 || (k > f1 && k < b0 - 1 && r < below - 3)); };
  // At a distance from the linen: close at the waist, freer towards the hem, between the legs, over the arm and behind the shoulder
  const out = (p) => 0.0095 + 0.017 * (1 - ramp(p[1], 0.45, 0.95)) + 0.002 * ramp(p[1], 1.14, 1.3) + 0.028 * ramp(abs(p[0]), 0.205, 0.27) * ramp(p[1], 1.1, 1.2)
    + 0.009 * ramp(-p[2], 0.005, 0.05) * ramp(abs(p[0]), 0.12, 0.17) * ramp(p[1], 1.15, 1.25) + 0.008 * ramp(abs(p[0]), 0.13, 0.17) * ramp(p[1], 1.2, 1.3) + 0.014 * ramp(p[2], -0.01, 0.03) * ramp(abs(p[0]), 0.16, 0.19) * ramp(p[1], 1.2, 1.28)
    + 0.026 * ramp(-p[2], 0.1, 0.14) * (1 - ramp(abs(p[0]), 0.03, 0.08)) * (1 - ramp(p[1], 0.65, 0.8)) + 0.006 * ramp(p[2], 0.1, 0.14) * (1 - ramp(abs(p[0]), 0.08, 0.14)) * (1 - ramp(p[1], 0.65, 0.8));
  const onArm = (s) => { const x = min(s, 1 - s) * at.at(-1); return ramp(x, at[f1], at[f1 + 1]) * ramp(-x, -at[b0], -at[b0 - 1]); };
  const coat = buildLaidCloth({
    name: 'coat', over, nodes, down, at: at.map((x) => x / at.at(-1)), skip: part, spare: (c, w) => { const k = min(c, 2 * n - c); return (k > f1 && k < b0 ? k % 2 === 0 : k % 2 === 1) && k !== n && 'c'; }, zoom: 0.8, weaveScale: 0.9, thick: 0.0026,
    settle: { rounds: 12, pull: (s, v) => mix(1, 0.02, max(onArm(s), ramp(v, 0.6, 0.75))), edge: (s, v) => mix(1, mix(0.05, 0.3, ramp(v, 0.93, 1)), max(onArm(s), ramp(v, 0.6, 0.75))), blend: 6 },
    out: (s, v, p) => out(p), clear: (s, v) => 0.011 * max(onArm(s), ramp(v, 0.6, 0.66)),
    folds: (s, v, p) => 0.0018 * sin(p[0] * 62 + 2.2 * noise(p[0] * 6, p[1] * 3, p[2] * 6)) * (ramp(abs(p[1] - 1.086), 0.05, 0.2)),
  });
  // The four corners are the outer ends of the front and of the back panel at the hem. `turns`: where its columns are at the waist
  const waist = COAT_PANELS.find(([y]) => y === 1.086), turns = half.map((x, k) => turnOf(k, waist));
  return { coat, corners: [f1, b0, 2 * n - b0, 2 * n - f1], out, turns: [...turns.slice(0, f1 + 1), ...turns.slice(b0)], parted: f1 + 1, };
}

/** One of the four *tzitzis*: a knotted cord of white and *techeiles* threads with loose ends. It hangs from its corner of the coat, along the linen and clear of it. */
function buildBiblicalTzitzis(over, coat, corners) {
  const place = (column) => { const o = new Array(12).fill(0); coat.at(coat.cols[column], 0, false, o); return [o[0], o[1], o[2]]; };
  return {
    name: 'tzitzis', material: 'trim', zoom: 1.65, cols: steps(6), rows: [0, 0.04, 0.32, 0.58, 0.66, 0.82, 0.95, 1],
    copies: corners.map((column) => { const p = place(column), { n } = over.on(p); return { move: p, turn: Math.atan2(n[0], n[2]) }; }),
    at: (s, t, fine, o) => {
      const a = s * TAU, cord = ramp(t, 0.55, 0.62), end = ramp(t, 0, 0.03) * ramp(-t, -1, -0.955);
      const r = mix(0.0082 * (0.74 + 0.3 * ramp(-t, -0.55, -0.05)), 0.0044 + 0.0020 * abs(sin((t - 0.62) * 39.3)), cord) * end;
      const flute = fine ? abs(sin(a * 4 + t * mix(3, 48, cord))) : 0.82;
      o[0] = cos(-a) * r * (0.76 + 0.24 * flute);
      o[1] = -(1 - t) * 0.205;
      o[2] = 0.010 * ramp(1 - t, 0.02, 0.5) + sin(-a) * r * (0.76 + 0.24 * flute);
      o[3] = floor((((a * 4 + t * mix(3, 48, cord)) / PI) % 8 + 8) % 8);
      o[4] = flute; o[5] = cord;
    },
    paint: (o, s, t, c) => {
      const blue = o[3] === 2 || o[3] === 5 || (o[5] > 0.5 && (o[3] === 0 || o[3] === 4)), tone = blue ? TECHEILES : TZITZIS_WHITE;
      for (let i = 0; i < 3; i++) c[i] = tone[i] * mix(0.62, 1.0, o[4]);
      c[3] = 0.90; c[4] = 0;
    },
    bones: (o, w) => Object.assign(w, over.on(o).w),
  };
}

/** Woven sash: a band round the coat, a knot left of the middle and two ends that hang in front of the coat. All of it lies on the linen at a fixed distance, with its bones. */
function buildBiblicalSash(over, form, { out, turns, parted }) {
  const weaveOf = (c, along, across) => {
    const m = abs(across - 0.5) * 2, a = abs((((along / 0.024) % 1) + 1) % 1 - 0.5) * 2;
    const k = m > 0.84 ? 0.45 : m > 0.72 ? 1 : abs(m / 0.72 - a) < 0.24 ? 0.44 : 0.92;
    for (let i = 0; i < 3; i++) c[i] = UNDYED[i] * k;
    c[3] = 0.945; c[4] = 0;
  };
  const [low, high, laid, knotX] = [1.046, 1.126, 0.0185, 0.040];
  const front = (x, y) => { const p = [0, 0, 0], v = form.level(y); form.at(Math.sign(x) * levelBy((t) => form.at(t * 1.5, v, p)[0] < abs(x)) * 1.5, v, p); return p; };
  // Its columns are those of the coat, so each stitch goes straight from the one to the other
  const half = [0, ...turns.slice(0, -1), PI];
  const around = [...half, ...half.slice(0, -1).reverse().map((t) => TAU - t)], down = [0, 0.16, 0.5, 0.84, 1];
  const band = buildLaidCloth({
    name: 'sashBand', material: 'sash', whole: true, over, ring: true, down, zoom: 1.5, thick: 0.0028,
    at: around.map((t) => t / TAU), nodes: around.map((t) => down.map((v) => { const p = [0, 0, 0]; form.at(t, form.level(mix(low, high, v)), p); return p; })),
    out: () => laid,
    folds: (s, v) => 0.0008 * sin(v * TAU * 1.5 + 0.8 * sin(s * TAU)),
    paint: (o, c) => { weaveOf(c, o[4] * 1.02, o[3]); shadeBy(c, 1 + 0.18 * weave(o[4], o[1], 1.35)); },
  });
  const seat = over.on(front(knotX, 1.082)), middle = add(seat.p, seat.n, laid + 0.0045), side = unit(cross([0, 1, 0], seat.n)), up = cross(seat.n, side);
  const knot = {
    name: 'sashKnot', material: 'sash', zoom: 1.5, cols: steps(8), rows: steps(5),
    at: (s, t, fine, o) => {
      const a = s * TAU, b = (t - 0.5) * PI, l = [sin(a) * cos(b), sin(b), cos(a) * cos(b)], k = 1 + (fine ? 0.07 * sin(l[0] * 7 + l[1] * 4) : 0);
      for (let i = 0; i < 3; i++) o[i] = middle[i] + side[i] * l[0] * 0.028 * k + up[i] * l[1] * 0.030 * k + seat.n[i] * l[2] * (l[2] < 0 ? 0.0075 : 0.0135) * k;
      o[3] = l[0]; o[4] = clip(0.5 + l[1] * 0.55);
    },
    paint: (o, s, t, c) => weaveOf(c, o[3] * 0.028, o[4]),
    bones: (o, w) => Object.assign(w, over.on(o).w),
  };
  const end = (name, way, hem, slant) => {
    const top = 1.072, lines = [0, 0.2, 0.8, 1], rows = [0, 0.06, 0.36, 0.66, 0.86, 1];
    return buildLaidCloth({
      name, material: 'sash', whole: true, over, down: rows, at: lines, zoom: 1.5, thick: 0.0018,
      nodes: lines.map((u) => rows.map((v) => {
        const y = mix(hem, top, v), wide = mix(0.019, 0.036, ramp(top - y, 0.02, 0.10)), x = knotX + way * mix(0.0115, 0.021, ramp(top - y, 0.02, 0.10)) + slant * (top - y);
        return front(x + (u - 0.5) * wide, y);
      })),
      out: (s, v, p) => mix(out(p) + 0.0135, 0.0265, ramp(p[1], 0.99, 1.05)),
      paint: (o, c) => { weaveOf(c, o[1], o[4]); if (o[3] < 0.05 && abs(sin(o[4] * 34)) < 0.35) shadeBy(c, 0.55); shadeBy(c, 1 + 0.18 * weave(o[0], o[1], 1.35)); },
    });
  };
  return { band, stitches: half.flatMap((_, c) => (![3, 8, 10, 11].includes(c) ? [] : c === half.length - 1 ? [c] : [c, around.length - 1 - c])), parts: [band, knot, end('sashEndL', 1, 0.655, 0.018), end('sashEndR', -1, 0.705, -0.020)] };
}

function assembleBiblicalMan() {
  const face = buildHead({
    hair: 0x261810, skin: 0xb27b52, beard: { length: 0.026, width: 0.98, curl: 0.72 },
    low: -0.165, top: 0.10, neck: 1.0, browHair: 1.12, age: 0.22, jaw: 1.03, nose: 1.04, zoom: 2.8,
  });
  const linenTrim = (o, turn, c) => {
    if (o[2] > 0 && o[1] > 1.395 && abs(o[0]) < 0.0035) shadeBy(c, 0.65);
    if (o[1] > 0.165 && o[1] < 0.175) shadeBy(c, 0.92);
  };
  // The coat is laid on a smooth form. The linen has its folds inside that form, and is taken in at the front and the back of the shoulder: when the arms go up, it has room there
  const dress = (taken, deep) => {
    const gown = buildGown({
      name: 'underTunic', form: loft(BIBLICAL_LINEN, 0.145), folds: { n: 10, top: 1.04, deep, seed: 9.2 }, tone: LINEN, seed: 36, legs: 0.74, loose: deep * 45, trim: linenTrim,
      pit: 1.1905, sleeves: 0.7831, armX: [0.01, 0.21], armY: [1.02, 1.297], cols: 32, across: 2, rows: [0.145, 0.25, 0.365, 0.48, 0.62, 0.74, 0.83, 0.905, 1.06, 1.12], cavity: [[0.25, 0.011], [0.365, 0.012], [0.48, 0.013], [0.62, 0.015], [0.76]], hug: 0.55, collarRows: 2,
      fat: (turn, y) => -deep * 0.8 * ramp(-y, -1.06, -0.8) - taken * 0.25 * (cos(turn) > 0 ? ramp(-y, -1.3, -1.2) : ramp(-y, -1.46, -1.42)) * ramp(y, 0.42, 0.5) * ramp(abs(turn), 0.35, 0.55) - taken * ramp(abs(sin(turn)), 0.55, 0.85) * ramp(abs(cos(turn)), 0.02, 0.2) * (cos(turn) > 0 ? ramp(y, 1.16, 1.25) : ramp(y, 1.1, 1.2)) * ramp(-y, -1.43, -1.39),
    });
    const sleeve = buildSetInSleeve({
      gown, tone: LINEN, seed: 41, cuff: 0.004, under: 1.0885, room: [0.0104, 0.0134], rise: 0.969, cup: 0.70, lean: 0.152, out: [[-0.02, 0.004], [0.08, 0.012], [0.265, 0.018], [0.42, 0.016]],
      size: [[-0.02, 0.060, 0.052, 0.052, 0.037], [0.04, 0.059, 0.050, 0.051, 0.037], [0.13, 0.052, 0.049, 0.050, 0.040], [0.265, 0.053, 0.052, 0.051, 0.040], [0.42, 0.056, 0.056, 0.054, 0.042]],
      trim: (o, c) => { if (o[5] > 0.010 && o[5] < 0.016) shadeBy(c, 0.91); },
      sink: (front, side, e) => taken * max(ramp(e, 0.29, 0.35) * ramp(front, -0.1, 0.5), ramp(e, 0.31, 0.37) * ramp(-front, -0.1, 0.5), ramp(e, 0.30, 0.39) * ramp(side, -0.6, 0.2)),
    });
    return { gown, sleeve };
  };
  const { gown, sleeve } = dress(0.022, 0.013), full = dress(0, 0.001), over = outsideOf(full.gown, full.sleeve);
  const { coat, corners, ...worn } = buildBiblicalCoat(over, full.gown.form), sash = buildBiblicalSash(over, full.gown.form, worn), tzitzis = buildBiblicalTzitzis(over, coat, corners);

  // Linen head cloth: wound round the head, with one end that hangs down behind (`biblical_man_45.jpg`)
  const headWrapStripe = (c, f, n) => {
    if (f > 0.72 && f < 0.80) shadeBy(c, 0.84);
    if (n % 2) shadeBy(c, 0.94);
  };
  const headWrap = buildWrap({
    name: 'headcloth', material: 'scarf', inward: 0.60, nape: 0.14,
    rim: [0.047, 0.015, -0.032], top: 0.128, bands: 3.4, slope: 1.25, swell: 0.11, thick: 0.0070,
    tone: UNDYED, stripe: headWrapStripe, cols: 22, rows: 11, seed: 47, zoom: 1.95,
  });

  // Its upper edge lies inside the wound cloth
  const fall = twoSided({
    name: 'headclothFall', material: 'scarf', whole: true, zoom: 1.45,
    cols: [0, 0.07, 0.26, 0.50, 0.74, 0.93, 1],
    rows: [0, 0.12, 0.26, 0.42, 0.58, 0.74, 0.88, 1],
    at: (s, t, fine, o) => {
      const u = s * 2 - 1;
      // The lower edge is longest behind and goes up to both sides
      const hemY = 1.318 + 0.055 * (abs(abs(u) - 0.45) / 0.55) ** 1.3 + 0.008 * sin(u * 2.2);
      const y = mix(hemY, 1.622, t);
      const m = ramp(y, 1.44, 1.56);
      // Gathered at the nape, and about 145 mm wide below it
      const wide = mix(0.42, 0.66, ramp(y, 1.34, 1.58)) * (0.86 + 0.14 * bump(y - 1.43, 0.12));
      const turn = PI + u * wide;
      const [sn, cs] = [sin(turn), cos(turn)];
      const backP = [];
      gown.form.at(turn, gown.form.level(smin(1.42, y, 0.08)), backP);
      const deep = 0.050 + 0.012 * ramp(-y, -1.42, -1.32) + 0.010 * bump(y - 1.47, 0.09);
      const back = [backP[0] * (1 + deep / 0.21), backP[2] + cs * deep];
      const headPt = [sn * 0.080, EYE[2] - 0.014 + cs * 0.097];
      const gatherFold = (0.0058 * (0.5 - abs(sin((u * 4 * PI) / 2 + 1.1 * noise(y * 5, 5, u)))) + 0.0014 * sin(u * 6 + y * 16 + 5)) * (1 - ramp(y, 1.55, 1.62));
      const micro = fine ? 0.0004 * slubWeave(u * wide * 0.17, y, 1.1) : 0;
      o[0] = mix(back[0], headPt[0], m) + sn * (gatherFold + micro);
      o[1] = y;
      o[2] = mix(back[1], headPt[1], m) + cs * (gatherFold + micro);
      o[5] = t * (1.622 - hemY);
      o[8] = gatherFold;
    },
    paint: (o, s, t, c) => {
      clothPaint(c, UNDYED, o, min(0, o[8]) * 1.25, 1.1, 0.90);
      if (o[5] > 0.015 && o[5] < 0.028) shadeBy(c, 0.85);
    },
    bones: (o, w) => {
      const on = ramp(o[1], 1.53, 1.61);
      const nk = ramp(o[1], 1.46, 1.54) * (1 - on) * 0.45;
      drape(o, w, { sleeves: 0, legs: 0 });
      for (const k of Object.keys(w)) w[k] *= (1 - on - nk);
      w.neck = nk; w.head = on;
    },
  }, 0.0042);

  return {
    kind: 'biblical_man',
    tall: 1.75,
    arms: 0.152, // How much farther the arms lean out than those of the pilgrims, in radians (`test-cycle18a`)
    tones: { mantle: hex(0x6d683b), sash: hex(0x9a3d2c), scarf: hex(0xe3d8c2) },
    parts: [
      face,
      buildEar(face),
      ...buildBeardLocks(face, 0.026, 0.98, 43),
      ...buildHands(face, { handSize: 1.0, grip: 0.92, wristStart: 0.004 }),
      ...buildFeet(face),
      gown.patch, sleeve, coat, ...sash.parts, tzitzis, headWrap, fall,
    ],
    join: (api) => {
      finishGown(api, gown);
      for (const name of ['cloth', 'skin', 'mantle', 'sash', 'trim']) api.pin(api.meshes[name], name);
      joinSleeves(api, gown, sleeve);
      // Each corner of the coat holds one of the *tzitzis*, with the bones of that corner
      const hung = corners.map((column, copy) => [api.ids('tzitzis', tzitzis.rows.length - 1, 1, copy), api.ids('coat', 0, column)]);
      for (const [top, corner] of hung) for (const at of api.same(top)) at.mesh.bones[at.id] = { ...corner.mesh.bones[corner.id] };
      api.hang(hung);
      for (const at of hung.flat()) api.tack(at, 0.0016, true); // at a corner there are too few faces to hold it by cuts
      // The band is sewn to the coat all round
      const inner = sash.band.rows.length - 1 - 2;
      for (const column of sash.stitches) api.stitch(api.ids('sashBand', inner, column), api.meshes.mantle, 'mantle');
    },
  };
}

// ---------------------------------------------------------------------------
// Character 3: `hero_biblical_woman_sculpt` (`biblical_woman_45.jpg`)
// ---------------------------------------------------------------------------

const onNeckBiblical = (y) => 0.5 * ramp(y, 1.485, 1.535) + 0.3 * ramp(y, 1.535, 1.575);

// Loose gown to the ground: the sides stand clear of the leaning arms, front and back have room for the stride
const BIBLICAL_GOWN = [
  [1.578, 1.556, 1.594, 0.0560, 0.0600, 0.0530, -0.018],
  [1.548, 1.530, 1.562, 0.0575, 0.0610, 0.0540, -0.018],
  [1.508, 1.494, 1.518, 0.0620, 0.0640, 0.0610, -0.018],
  [1.474, 1.462, 1.486, 0.0850, 0.0710, 0.0780, -0.018],
  [1.450, 1.436, 1.458, 0.1280, 0.0860, 0.0940, -0.016],
  [1.408, 1.394, 1.412, 0.1600, 0.1010, 0.1080, -0.014],
  [1.345, 1.335, 1.345, 0.1720, 0.1210, 0.1190, -0.010],
  [1.250, 1.246, 1.250, 0.1790, 0.1400, 0.1320, -0.006],
  [1.100, 1.100, 1.100, 0.1930, 0.1610, 0.1490, -0.002],
  [0.900, 0.900, 0.900, 0.2150, 0.1880, 0.1780, 0.000],
  [0.600, 0.600, 0.600, 0.2560, 0.2240, 0.2160, 0.003],
  [0.300, 0.300, 0.300, 0.2820, 0.2450, 0.2400, 0.005],
  [0.015, 0.015, 0.015, 0.2980, 0.2560, 0.2520, 0.006],
];

/**
 * Open woollen shawl (*simlah*, `biblical_woman_45.jpg`): one cloth from the hem of the left front over the shoulder, the upper arm and the back to the right front.
 * It lies on the gown and its sleeves with their bones, so it goes with the shoulders in every pose. Guide places in metres at 1.75 m, for the left half from the
 * front edge to the middle of the back; each line goes from the neck to the hem.
 */
const SIMLAH_LINES = [
  [[0.058, 1.482, 0.057], [0.066, 1.36, 0.134], [0.070, 1.20, 0.164], [0.073, 1.00, 0.194], [0.076, 0.80, 0.219]],
  [[0.069, 1.485, 0.042], [0.090, 1.38, 0.127], [0.098, 1.21, 0.160], [0.103, 1.00, 0.187], [0.110, 0.80, 0.212]],
  [[0.077, 1.488, 0.026], [0.108, 1.395, 0.108], [0.117, 1.24, 0.153], [0.124, 1.02, 0.178], [0.137, 0.80, 0.198]],
  [[0.081, 1.490, 0.012], [0.120, 1.415, 0.084], [0.128, 1.34, 0.115], [0.132, 1.23, 0.137], [0.141, 1.09, 0.153]],
  [[0.084, 1.491, 0.002], [0.134, 1.430, 0.046], [0.150, 1.411, 0.060], [0.157, 1.390, 0.070], [0.161, 1.366, 0.080]],
  [[0.087, 1.492, -0.012], [0.156, 1.425, 0.024], [0.184, 1.393, 0.036], [0.197, 1.367, 0.043], [0.205, 1.339, 0.048]],
  [[0.086, 1.493, -0.031], [0.174, 1.42, -0.006], [0.234, 1.34, -0.006], [0.258, 1.25, -0.009], [0.272, 1.145, -0.013]],
  [[0.082, 1.494, -0.046], [0.164, 1.42, -0.062], [0.212, 1.33, -0.078], [0.230, 1.26, -0.084], [0.240, 1.180, -0.086]],
  [[0.074, 1.495, -0.063], [0.138, 1.42, -0.095], [0.160, 1.345, -0.118], [0.168, 1.255, -0.130], [0.165, 1.130, -0.143]],
  [[0.055, 1.496, -0.082], [0.104, 1.41, -0.125], [0.124, 1.29, -0.145], [0.136, 1.17, -0.152], [0.140, 1.050, -0.160]],
  [[0.028, 1.497, -0.094], [0.054, 1.41, -0.135], [0.062, 1.27, -0.150], [0.068, 1.13, -0.158], [0.074, 0.990, -0.168]],
  [[0.000, 1.497, -0.098], [0.000, 1.41, -0.138], [0.000, 1.27, -0.152], [0.000, 1.12, -0.160], [0.000, 0.975, -0.172]],
];

// Over the arm the lines stand closer
const ARM_COLUMNS = [0, 1, 2, 3, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 9, 10];

function assembleBiblicalWoman() {
  const face = buildHead({
    hair: 0x2c1f17, covered: true, calmEye: true, skin: 0xbd8860, beard: null,
    low: -0.140, top: 0.092, neck: 0.85, browHair: 0.72, brow: 0.70, jaw: 0.89,
    nose: 0.92, lips: 1.08, lash: 1.18, full: 1.08, cheek: 0.93, lipTone: 0x9f5c4b, iris: 0x3d2a1c, zoom: 2.85,
  });
  const legs = 0.6;
  // Under the shawl the gown is taken in a little at the front and the back of the shoulder: when the arms go up, its folds have room there
  const dress = (taken) => {
    const gown = buildGown({
      name: 'gown', form: loft(BIBLICAL_GOWN), folds: { n: 12, top: 1.24, deep: 0.013, seed: 3.9, long: 0.98 }, seed: 51, legs, weaveScale: 1.0, rows: [0.015, 0.12, 0.23, 0.33, 0.42, 0.51, 0.61, 0.71, 0.82, 0.93, 1.03, 1.12], cavity: [[0.12, 0.014], [0.23, 0.016], [0.33, 0.017], [0.42, 0.017], [0.51, 0.016], [0.61, 0.015], [0.71]],
      trim: (o, turn, c) => { if (o[1] > 0.035 && o[1] < 0.044) shadeBy(c, 0.91); },
      fat: (turn, y) => -taken * ramp(abs(sin(turn)), 0.55, 0.85) * ramp(abs(cos(turn)), 0.1, 0.3) * (cos(turn) > 0 ? ramp(y, 1.22, 1.3) : ramp(y, 1.1, 1.2)) * ramp(-y, -1.43, -1.39),
    });
    const sleeve = buildSetInSleeve({
      gown, seed: 57, cuff: 0.004, lean: 0.15, led: true, out: [[-0.02, 0.004], [0.08, 0.012], [0.265, 0.018], [0.42, 0.016]],
      size: [[-0.02, 0.060, 0.052, 0.052, 0.042], [0.04, 0.058, 0.049, 0.050, 0.040], [0.13, 0.049, 0.047, 0.049, 0.038], [0.265, 0.051, 0.050, 0.050, 0.039], [0.42, 0.054, 0.054, 0.053, 0.041]],
      trim: (o, c) => { if (o[5] > 0.010 && o[5] < 0.016) shadeBy(c, 0.91); },
      sink: (front, side, e) => taken * max(ramp(e, 0.29, 0.35) * ramp(front, -0.1, 0.5), ramp(e, 0.31, 0.37) * ramp(-front, -0.1, 0.5), ramp(e, 0.30, 0.39) * ramp(side, -0.6, 0.2)),
    });
    return { gown, sleeve };
  };
  const { gown, sleeve } = dress(0.018), full = dress(0);
  const down = [0, 0.05, 0.16, 0.28, 0.40, 0.52, 0.62, 0.72, 0.81, 0.89, 0.95, 1], columns = [...ARM_COLUMNS, 11, ...ARM_COLUMNS.map((x) => 22 - x).reverse()];
  const simlah = buildLaidCloth({
    name: 'simlah', over: outsideOf(full.gown, full.sleeve), down, at: columns.map((x) => x / 22), thick: 0.0034, spare: (c) => [5, 7, 9, 11, 13].includes(min(c, columns.length - 1 - c)) && 'c',
    nodes: alongLines([...SIMLAH_LINES, ...SIMLAH_LINES.slice(0, -1).reverse().map((l) => l.map(flip))], columns, down),
    out: (s, v, p) => 0.0115 + 0.024 * (1 - ramp(v, 0, 0.5)) + 0.009 * (1 - ramp(p[1], 0.8, 0.95)) + 0.009 * ramp(-p[2], 0.005, 0.05) * ramp(abs(p[0]), 0.12, 0.17) * ramp(v, 0.3, 0.6) + 0.004 * ramp(-p[2], 0.05, 0.1) * ramp(-p[1], -1.42, -1.36) + 0.012 * ramp(abs(p[0]), 0.10, 0.14) * ramp(p[1], 1.15, 1.3),
    settle: { rounds: 12, pull: () => 0.02, edge: (s) => 0.02 + 0.15 * (1 - ramp(min(s, 1 - s) * 22, 1.6, 2.6)), blend: 10, even: 3 },
    folds: (s, v, p) => 0.0026 * sin(s * 58 + 2.4 * noise(p[0] * 5, p[1] * 4, p[2] * 5)) * ramp(1 - v, 0.15, 0.6),
  });

  // Linen veil (`biblical_woman_45.jpg`): wound round the head over the ears, the sides of the jaw and the nape, and closed below; one end hangs down behind
  const veilPattern = (c, f, n) => {
    if (n === 0 && f > 0.42 && f < 0.52) shadeBy(c, 0.87);
    if (n % 2) shadeBy(c, 0.95);
  };
  const veilWrap = buildWrap({
    name: 'veilWrap', material: 'scarf', inward: 0.70, temple: 0.13,
    rim: [0.052, -0.070, -0.132], top: 0.137, bands: 2.6, slope: 1.60, swell: 0.10, thick: 0.0062,
    half: [0.0855, 0.100, 0.104], nape: 0.42, bun: 0.040, stripe: veilPattern,
    cols: 28, rows: 12, seed: 63, zoom: 2.0,
  });

  // Its upper edge lies inside the wound cloth and stays open there. It hangs clear of the shawl, a little to the left
  const veilFall = twoSided({
    name: 'veilFall', material: 'scarf', zoom: 1.35,
    cols: [0, 0.05, 0.16, 0.30, 0.50, 0.70, 0.84, 0.95, 1],
    rows: [0, 0.12, 0.26, 0.42, 0.56, 0.68, 0.78, 0.86, 0.93, 1],
    at: (s, t, fine, o) => {
      const u = s * 2 - 1;
      const hemY = 1.21 + 0.068 * (u * u) + 0.012 * sin(u * 3.8 + 0.8);
      const y = mix(hemY, 1.655, t);
      const lift = 0.028 * (1 - u * u), m = ramp(y, 1.43 + lift, 1.56 + lift);
      const wide = mix(0.38, 0.92, ramp(y, 1.34, 1.58)) * (1 - 0.04 * noise(y * 8, 7));
      const skew = -0.16 * (1 - ramp(y, 1.42, 1.58));
      const turn = PI + skew + u * wide;
      const [sn, cs] = [sin(turn), cos(turn)];
      gown.form.at(turn, gown.form.level(smin(1.41, y, 0.08)), o);
      // Behind the shawl, also when the head turns
      const deep = 0.066 + 0.012 * ramp(-y, -1.40, -1.21) + 0.014 * bump(y - 1.43, 0.12);
      const back = [o[0] * (1 + deep / 0.21), o[2] + cs * deep];
      const b = 0.040 * cs * cs * ramp(y, 1.52, 1.60);
      const headPt = [sn * (0.0855 - 0.0045), EYE[2] - 0.014 + cs * (0.104 - 0.0045) - b * 0.8];
      const wave = (0.0045 * (0.5 - abs(sin((u * 4.5 * PI) / 2 + 1.2 * noise(y * 5, 7, u)))) + 0.0012 * sin(u * 5 + y * 16 + 7)) * (1 - ramp(y, 1.55, 1.62))
        + (fine ? 0.0010 * (noise(u * 9, y * 28, 7) - 0.5) + 0.0004 * slubWeave(u * wide * 0.17, y, 1.05) : 0);
      o[0] = mix(back[0], headPt[0], m) + sn * wave;
      o[1] = y;
      o[2] = mix(back[1], headPt[1], m) + cs * wave;
      o[5] = t * (1.655 - hemY);
      o[8] = wave;
    },
    paint: (o, s, t, c) => {
      clothPaint(c, UNDYED, o, min(0, o[8]) * 1.25, 1.05, 0.90);
      if (o[5] > 0.015 && o[5] < 0.028) shadeBy(c, 0.87);
    },
    bones: (o, w) => {
      const up = 0.5 * ramp(o[1], 1.38, 1.535) + 0.3 * ramp(o[1], 1.535, 1.575), on = ramp(o[1], 1.51, 1.63);
      drape(o, w, { sleeves: 0, legs: 0 });
      for (const k of Object.keys(w)) w[k] *= (1 - up) * (1 - on);
      w.neck = up * (1 - on); w.head = on;
    },
  }, 0.0052, true);

  return {
    kind: 'biblical_woman',
    tall: 1.63,
    arms: 0.15, // How much farther the arms lean out than those of the pilgrims, in radians (`test-cycle18a`)
    tones: { cloth: hex(0xa2663c), mantle: hex(0x7c765a), scarf: hex(0xdfd5be) },
    parts: [
      face,
      ...buildHands(face, { handSize: 0.92, grip: 0.82, wristStart: 0.004 }),
      ...buildFeet(face, { stocking: 0x26211e }),
      gown.patch,
      sleeve,
      simlah,
      veilWrap,
      veilFall,
    ],
    join: (api) => {
      finishGown(api, gown);
      for (const name of ['cloth', 'skin', 'mantle']) api.pin(api.meshes[name], name);
      joinSleeves(api, gown, sleeve);
      // A hidden stitch on top of each shoulder holds the shawl to the gown
      const under = simlah.rows.length - 1 - simlah.down.indexOf(0.81), n = simlah.cols.length - 1;
      for (const column of [8, n - 8]) api.stitch(api.ids('simlah', under, column), api.meshes.cloth, 'cloth');
      // Under the ends of the shawl the gown keeps a row, or the small file is flat there and comes through when she leans and a leg goes forward
      for (const c of [2, 4]) for (const side of [-1, 1]) api.tack(api.ids('gown', gown.rowAt(0.788), 22 + side * c));
    },
  };
}

function assembleModel(kind) {
  if (kind === 'shlishi_woman') return assembleShlishiWoman();
  if (kind === 'biblical_man') return assembleBiblicalMan();
  if (kind === 'biblical_woman') return assembleBiblicalWoman();
  throw new Error(`Unknown model kind: ${kind}`);
}

// ---------------------------------------------------------------------------
// Joinery: where one garment or limb is sewn to, or rests on, another
// ---------------------------------------------------------------------------

/**
 * The places that the web file gives to a mesh: whole steps of 1/8191 of half its longest side, counted from the middle of its box (KHR_mesh_quantization, as
 * glTF-Transform writes it). Two meshes have two such grids, up to 0.1 mm apart. Where two of them must touch, `seat` looks for a place that is on both.
 */
function gridOf(mesh) {
  const [low, high] = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]];
  mesh.pos.forEach((x, i) => { low[i % 3] = min(low[i % 3], Math.fround(x)); high[i % 3] = max(high[i % 3], Math.fround(x)); });
  const half = max(...high.map((x, k) => (x - low[k]) / 2)), middle = low.map((x, k) => x + (high[k] - x) / 2);
  return (p) => p.map((x, k) => {
    const at = (Math.fround(x) - middle[k]) / half, n = round(abs(at) * 8191);
    return middle[k] + (Math.sign(at) * half * ((n << 2) | (n >> 11))) / 32767;
  });
}

/**
 * Tools to sew parts together after all of them have their corners. Places are in metres of the finished figure.
 *  - `ids(part, row, col, side)`: the corner of a part; `side` 1 is the twin or the second copy.
 *  - `weld(a, b)`: corner `a` takes the place and the bones of `b`, and both take the light of both: a seam that no pose opens.
 *  - `tack(at)`: a hidden face of 1 to 2 mm at a corner, inside the cloth (the mean way to its neighbours, so in a hem it goes up between the two layers). Its open edge makes the simplifier of the small file leave the corner where it is.
 *  - `seat(a, b, way)`: `a` rests on `b` 0.012 mm away, on the grids of both files, so that they touch and never cross.
 */
function joinery(meshes, byName, scale) {
  // How far what rests on another thing is from it, in metres. In the street, 700 m from the middle of the world, the rounding of the bone weights adds up to 0.02 mm
  const REST = 1.2e-5;
  const ids = (part, row, col, side = 0) => {
    const { grid, placed } = byName.get(part), i = row * grid.nc + col;
    for (const [key, id] of placed[side].at) if (key.endsWith(`:${i}`) && Number(key.split(':')[1]) === i) return { mesh: meshes[key.split(':')[0]], id, name: key.split(':')[0] };
    throw new Error(`${part}: no corner at row ${row}, column ${col}`);
  };
  const place = ({ mesh, id }) => mesh.pos.slice(id * 3, id * 3 + 3);
  const put = ({ mesh, id }, p) => { for (let k = 0; k < 3; k++) mesh.pos[id * 3 + k] = p[k]; };
  const light = ({ mesh, id }) => mesh.nor.slice(id * 3, id * 3 + 3);
  const shine = ({ mesh, id }, n) => { const m = unit(n); for (let k = 0; k < 3; k++) mesh.nor[id * 3 + k] = m[k]; };
  /** All corners of the mesh in the same place: the two sides of a seam in the picture, or a point where a whole row comes together. */
  const same = (at) => {
    const p = place(at), list = [];
    for (let i = 0; i < at.mesh.pos.length / 3; i++) if (hypot(at.mesh.pos[i * 3] - p[0], at.mesh.pos[i * 3 + 1] - p[1], at.mesh.pos[i * 3 + 2] - p[2]) < 1e-7) list.push({ mesh: at.mesh, id: i, name: at.name });
    return list;
  };
  const corner = (at, p, n, bones = at.mesh.bones[at.id]) => {
    const { mesh } = at, id = mesh.pos.length / 3;
    mesh.pos.push(...p); mesh.nor.push(...unit(n)); mesh.uv.push(mesh.uv[at.id * 2], mesh.uv[at.id * 2 + 1]); mesh.bones.push(bones);
    return { mesh, id, name: at.name };
  };
  const face = (a, b, c) => { a.mesh.tris.push(a.id, b.id, c.id); a.mesh.faces.push(a.id, b.id, c.id); a.mesh.sizes.push(3); };
  const tack = (at, long = 0.0016, must = false) => {
    if (!must && same(at).some((x) => x.mesh.held?.has(x.id))) return; // `fasten` holds it
    const n = light(at), p = place(at), { mesh } = at, ids = new Set(same(at).map((x) => x.id));
    let way = [0, 0, 0];
    for (let i = 0; i < mesh.tris.length; i += 3) {
      const t = mesh.tris.slice(i, i + 3);
      if (t.some((k) => ids.has(k))) for (const k of t) if (!ids.has(k)) way = add(way, unit(sub(mesh.pos.slice(k * 3, k * 3 + 3), p)));
    }
    // In a hollow the neighbours stand out from the cloth: there it goes in along the light, but not in an edge, where the upper and the under side meet
    const edge = same(at).some((x) => dot(light(x), n) < 0);
    way = unit(way);
    const into = unit(edge ? way : add(way, n, -max(0, dot(way, n) + 0.2))), side = unit(cross(into, edge ? n : abs(into[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0]));
    const deep = edge ? long / 2 : long, a = corner(at, add(add(p, into, deep), side, deep * 0.4), n), b = corner(at, add(add(p, into, deep), side, -deep * 0.4), n);
    face(at, a, b);
  };
  const weld = (a, b) => {
    const [from, to] = [same(a), same(b)], n = unit(add(light(a), light(b))), p = place(b), bones = b.mesh.bones[b.id];
    for (const at of from) { put(at, p); at.mesh.bones[at.id] = { ...bones }; }
    for (const at of [...from, ...to]) shine(at, n);
  };
  const pin = (mesh, name) => {
    for (let k = 0; k < 3; k++) for (const way of [1, -1]) {
      let best = 0;
      for (let i = 1; i < mesh.bones.length; i++) if (mesh.pos[i * 3 + k] * way > mesh.pos[best * 3 + k] * way) best = i;
      tack({ mesh, id: best, name });
    }
  };
  /**
   * A place near `start` that lies on the grid of `b` and, `gap` further along `dir`, on that of `a`. Each axis has its own steps, of about 0.1 mm, which differ a little
   * between the two meshes: a few steps away the two grids meet. `reach`: how far away it may be, in metres.
   */
  const meet = (a, b, start, dir, gap, reach, axes = [0, 1, 2]) => {
    const [gridA, gridB] = [gridOf(a), gridOf(b)], best = [...start];
    for (const k of axes) {
      let least = Infinity;
      for (let i = -reach / 1e-5; i <= reach / 1e-5; i++) {
        const p = [...start];
        p[k] += i * 1e-5;
        const here = gridB(p)[k], off = abs(gridA(add(p, dir, gap))[k] - here - dir[k] * gap) + abs(here - start[k]) * 1e-3;
        if (off < least) [best[k], least] = [here, off];
      }
    }
    return best;
  };
  const seat = (a, b, way, reach = 0.0015, gap = REST) => {
    const [from, to, dir] = [same(a), same(b), unit(way)], best = meet(a.mesh, b.mesh, place(b), dir, gap, reach);
    for (const at of to) put(at, best);
    for (const at of from) put(at, add(best, dir, gap));
  };
  /**
   * Hangs the tops of a few cords (the highest places of their mesh) on corners of another mesh, 0.012 mm below them. All tops get one height, the upper end of their
   * box, which is on their grid wherever it is; only across is a common place looked for.
   */
  const hang = (pairs, gap = REST) => {
    const y = gridOf(pairs[0][1].mesh)(place(pairs[0][1]))[1];
    for (const [top, corner] of pairs) {
      const start = place(corner), best = meet(top.mesh, corner.mesh, [start[0], y, start[2]], [0, -1, 0], gap, 0.0015, [0, 2]);
      for (const at of same(corner)) put(at, best);
      for (const at of same(top)) put(at, add(best, [0, -gap, 0]));
    }
  };
  /**
   * Holds the lining of a cloth to the garment below it: a thread (one thin face) goes from corner `a` of the lining to the nearest corner of `ground`, rests on it,
   * 0.02 mm away, and has its bones there. It is hidden between the two, holds in every pose, and its open edges keep it in both files.
   */
  const stitch = (a, ground, name) => {
    const p = place(a), b = { mesh: ground, id: 0, name };
    let least = Infinity;
    for (let i = 0; i < ground.bones.length; i++) { const d = hypot(...sub(ground.pos.slice(i * 3, i * 3 + 3), p)); if (d < least) [least, b.id] = [d, i]; }
    const way = sub(p, place(b)), aside = unit(cross(way, [0, 0, 1]));
    const beside = corner(a, add(add(p, aside, 0.003), unit(way), -0.0012), light(a)), end = corner(a, place(b), light(a), { ...ground.bones[b.id] });
    seat(end, b, light(b), 0.0006, 2e-5); tack(b);
    face(a, beside, end);
    return least;
  };
  return { meshes, scale, stitch, ids, place, put, light, shine, same, corner, face, tack, weld, pin, seat, hang, part: (name) => byName.get(name) };
}

// ---------------------------------------------------------------------------
// Packing of the charts, and sampling of the coarse grid and of the fine surface
// ---------------------------------------------------------------------------

function packUVs(charts, size, pad) {
  const attempt = (k) => {
    const list = charts.map((c, i) => ({ i, w: max(6, round(c.w * k)), h: max(6, round(c.h * k)) }))
      .sort((a, b) => max(b.w, b.h) - max(a.w, a.h) || b.w * b.h - a.w * a.h);
    let free = [{ x: 0, y: 0, w: size, h: size }];
    const put = [];
    for (const c of list) {
      let best = null;
      for (const turned of [false, true]) {
        const [w, h] = turned ? [c.h + 2 * pad, c.w + 2 * pad] : [c.w + 2 * pad, c.h + 2 * pad];
        for (const f of free) if (f.w >= w && f.h >= h) {
          const score = min(f.w - w, f.h - h);
          if (!best || score < best.score) best = { score, x: f.x, y: f.y, w, h, turned };
        }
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
  for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; const got = attempt(mid); if (got) { best = got; lo = mid; } else hi = mid; }
  return best;
}

/**
 * The weights as the web file stores them: whole steps of 1/255 for four bones at the most.
 */
function sharesOf(bones) {
  const best = Object.entries(bones).filter((e) => e[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = best.reduce((t, e) => t + e[1], 0);
  if (!(sum > 0)) return null;
  const list = best.map(([b, x]) => ({ b, n: floor((x / sum) * 255), left: ((x / sum) * 255) % 1 }));
  for (const part of [...list].sort((a, b) => b.left - a.left).slice(0, 255 - list.reduce((t, q) => t + q.n, 0))) part.n++;
  return Object.fromEntries(list.filter(({ n }) => n).map(({ b, n }) => [b, n / 255]));
}

/**
 * Makes the simpler file exactly the grid of the kept corners, without one more triangle. The compiler's simplifier never moves a place that has three corners or more,
 * or one from which the picture is cut in more than two directions, and it moves a corner on a cut only along the cut. So the faces round a kept place get two or three
 * corners of their own, which differ by a millionth of the picture. One cut goes to each spare corner beside it, which can then only fall onto this place (`falls`:
 * spare corner -> kept corner); the others go to kept places.
 */
function fasten(mesh, held, falls) {
  const key = (v) => mesh.pos.slice(v * 3, v * 3 + 3).map(Math.fround).join(), { tris } = mesh, faces = new Map(), rowOf = new Map(), spare = new Set(), own = new Map();
  tris.forEach((v, k) => { const q = key(v); (faces.get(q) ?? faces.set(q, []).get(q)).push(k); });
  for (const [v, r] of held) if (faces.has(key(v)) && (!rowOf.has(key(v)) || r % 2)) rowOf.set(key(v), r);
  for (const [v, to] of falls) { spare.add(key(v)); if (to !== undefined) (own.get(key(to)) ?? own.set(key(to), new Set()).get(key(to))).add(key(v)); }
  const next = (k) => (k % 3 === 2 ? k - 2 : k + 1), last = (k) => (k % 3 ? k - 1 : k + 2);
  /** The faces round a place in runs, each from one cut to the next: a cut is where two faces do not share both corners of the edge between them. */
  const runs = (q) => {
    const fan = faces.get(q), after = new Map(), list = [], seen = new Set();
    for (const k of fan) { const m = fan.find((n) => tris[n] === tris[k] && key(tris[next(n)]) === key(tris[last(k)])); if (m !== undefined) after.set(k, m); }
    const led = new Set(after.values());
    for (const k of [...fan.filter((x) => !led.has(x)), ...fan]) if (!seen.has(k)) {
      const run = [k];
      seen.add(k);
      while (after.has(run.at(-1)) && !seen.has(after.get(run.at(-1)))) { run.push(after.get(run.at(-1))); seen.add(run.at(-1)); }
      list.push({ run, ring: after.get(run.at(-1)) === k });
    }
    return list;
  };
  const kinds = (q) => new Set(faces.get(q).map((k) => tris[k])).size;
  /** Whether the simplifier leaves the place alone. */
  const firm = (q) => {
    if (kinds(q) > 2) return true;
    const fan = faces.get(q), open = new Map(), gone = fan.map((k) => [tris[k], tris[next(k)]]), come = fan.map((k) => [tris[last(k)], tris[k]]), note = (id, to) => open.set(id, [...(open.get(id) ?? []), key(to)]);
    for (const [a, b] of gone) if (!come.some(([x, y]) => x === b && y === a)) note(`${a}>`, b);
    for (const [a, b] of come) if (!gone.some(([x, y]) => x === b && y === a)) note(`${b}<`, a);
    const ways = [...open.values()];
    return ways.some((list) => list.length > 1) || (kinds(q) === 1 && ways.length === 2 && ways[0][0] !== ways[1][0]); // a knot of cuts, or the border of the mesh
  };
  /** Cuts one run at the edges to the places `at`. */
  const cut = ({ run, ring }, at) => {
    let spots = run.map((k, i) => i).filter((i) => (ring || i) && at.has(key(tris[next(run[i])])));
    if (spots.length < (ring ? 2 : 1)) return false;
    if (ring) { const [first] = spots; run = [...run.slice(first), ...run.slice(0, first)]; spots = spots.slice(1).map((i) => i - first); }
    const v = tris[run[0]];
    spots.forEach((from, n) => {
      const id = mesh.pos.length / 3;
      for (const list of [mesh.pos, mesh.nor]) list.push(...list.slice(v * 3, v * 3 + 3));
      mesh.uv.push(mesh.uv[v * 2] + 1e-6 * (1 + (id % 7)), mesh.uv[v * 2 + 1]); mesh.bones.push({ ...mesh.bones[v] });
      for (const k of run.slice(from, spots[n + 1])) tris[k] = id;
    });
    return true;
  };
  const places = [...rowOf.keys()];
  for (const odd of [1, 0]) for (const q of places) if (rowOf.get(q) % 2 === odd) {
    const must = own.get(q) ?? new Set();
    for (const { run, ring } of runs(q)) {
      const edges = run.slice(ring ? 0 : 1).map((k) => key(tris[next(k)])), at = new Set(edges.filter((x) => must.has(x)));
      if (!at.size) continue;
      if (ring && at.size < 2) { const i = edges.findIndex((x) => at.has(x)), far = (j) => abs(((j - i + edges.length) % edges.length) - edges.length / 2), other = edges.map((to, j) => ({ to, j })).filter(({ to }) => !spare.has(to)).sort((x, y) => far(x.j) - far(y.j))[0]; if (other) at.add(other.to); }
      cut({ run, ring }, at);
    }
    for (let i = 0; i < 4 && !firm(q); i++) {
      const [found] = runs(q).flatMap(({ run, ring }) => { const edges = run.slice(ring ? 0 : 1).map((k) => key(tris[next(k)])).filter((to) => !spare.has(to)); return edges.length > (ring ? 1 : 0) ? [{ run, ring, edges }] : []; }).sort((x, y) => y.run.length - x.run.length);
      if (!found) break;
      const { edges } = found, half = edges[floor(edges.length / 2)];
      cut(found, new Set(found.ring ? [edges[0], half] : [half]));
    }
  }
}

/** A corner that only the fine file has (`refine`): the two corners of its row ('c') or of its column ('r') between which it lies, and where. */
function betweenOf({ refine, cols, rows, brink }, r, c) {
  const way = refine?.(r, c);
  if (!way) return null;
  const [dr, dc] = way === 'r' ? [1, 0] : [0, 1], nc = cols.length;
  let [a, b] = [1, 1];
  while (refine(r - dr * a, c - dc * a) === way) a++;
  while (refine(r + dr * b, c + dc * b) === way) b++;
  const at = (k) => (dr ? rows[r + k] : cols[c + k]);
  const [from, to] = [(r - dr * a) * nc + c - dc * a, (r + dr * b) * nc + c + dc * b];
  return { way, from, to, share: (at(0) - at(-a)) / (at(b) - at(-a)), onto: b === 1 && (a > 1 || (way === 'c' && brink?.has(c + 1) && !brink.has(c - 1))) ? to : a === 1 ? from : undefined };
}

function sampleForgeV2(model, size, light = false) {
  const scale = model.tall / 1.75;
  const parts = model.parts.map((p) => ({
    ...p,
    cols: Array.isArray(p.cols) ? p.cols : steps(p.cols),
    rows: Array.isArray(p.rows) ? p.rows : steps(p.rows),
  }));
  const byName = new Map(parts.map((p) => [p.name, p]));
  const o = new Array(12).fill(0);
  /**
   * The fine surface of a part, for its textures. A laid cloth is measured from the garment below, which has steep places where a sleeve begins. Its fine surface is
   * therefore its own mesh, with the folds and the weave on it: `o[9]`, how high they are.
   */
  const fineAt = (part, s, t) => {
    part.at(s, t, true, o);
    if (!part.laid) return;
    const { cols, rows, grid: { P, N, nc, nr } } = part, x = part.closed ? ((s % 1) + 1) % 1 : clip(s);
    let [i, j] = [0, 0];
    while (i < nc - 2 && x > cols[i + 1]) i++;
    while (j < nr - 2 && t > rows[j + 1]) j++;
    const [a, b] = [(x - cols[i]) / (cols[i + 1] - cols[i]), (clip(t) - rows[j]) / (rows[j + 1] - rows[j])], k = j * nc + i, mean = (list) => lerp3(lerp3(list[k], list[k + 1], a), lerp3(list[k + nc], list[k + nc + 1], a), b), p = add(mean(P), unit(mean(N)), o[9]);
    for (let m = 0; m < 3; m++) o[m] = p[m];
  };
  const point = (part, s, t, fine) => { o.fill(0, 3); if (fine) fineAt(part, s, t); else part.at(s, t, false, o); return [o[0], o[1], o[2]]; };
  const posed = model.arms ? armsOut(model.arms) : null;

  for (const part of parts) {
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
    // One place, to the last digit, and one set of bones: at the seam of a tube and at a point the corners must stay together in every pose
    for (let r = 0; r < nr; r++) for (let c = 1; c < nc; c++) if (hypot(...sub(P[r * nc + c], P[r * nc])) < 1e-6) { P[r * nc + c] = P[r * nc]; W[r * nc + c] = W[r * nc]; }
    // Some columns and rows are there for the fine file only. They lie on the straight line between their neighbours and have the mean of their bones, so the simpler file can
    // leave out just these for nothing: its lining and its outer side, or the two sides of a slab, then have the same folds as here
    part.spare = [];
    for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) { const place = betweenOf(part, r, c); if (place) part.spare.push({ i: r * nc + c, ...place }); }
    part.spare.sort((a, b) => (a.way === 'r') - (b.way === 'r'));
    const own = new Map();
    for (const { i, from, to, share } of part.spare) {
      const w = {};
      for (const [k, x] of [[from, 1 - share], [to, share]]) for (const b in W[k]) w[b] = (w[b] ?? 0) + W[k][b] * x;
      own.set(i, P[i]);
      P[i] = lerp3(P[from], P[to], share); W[i] = w;
    }
    let vote = 0;
    const e = 0.004;
    for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) {
      const [s, t] = [part.cols[c], part.rows[r]];
      const side = part.closed ? 0 : 1;
      const [s0, s1] = side ? [max(0, s - e), min(1, s + e)] : [s - e, s + e];
      const [t0, t1] = [part.fold !== undefined && abs(t - part.fold) < 1e-6 ? t : max(0, t - e), min(1, t + e)];
      const n = cross(sub(point(part, s1, t, false), point(part, s0, t, false)), sub(point(part, s, t1, false), point(part, s, t0, false)));
      N.push(n);
      const p = P[r * nc + c];
      let from = [0, p[1], p[2] > 0 ? 0 : -0.01];
      if (part.closed && !part.copies) {
        from = [0, 0, 0];
        for (let k = 0; k < nc - 1; k++) from = add(from, P[r * nc + k], 1 / (nc - 1));
        if (hypot(...sub(p, from)) < 1e-5) continue;
      } else if (part.copies) from = part.closed && nr > 2 ? [0, p[1], 0] : [p[0], p[1], -1];
      // The lining looks the other way: only the outside of a gown shows which way is out
      if (part.lined && t < part.fold - 1e-6) continue;
      vote += Math.sign(dot(n, sub(p, from))) * hypot(...n) ** 0.5;
    }
    // A slab has as much cloth that looks in as cloth that looks out: there the sign of what it encloses decides
    if (part.closedSlab) {
      const heart = P.reduce((sum, p) => add(sum, p, 1 / P.length), [0, 0, 0]);
      vote = 0;
      for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) {
        if (part.hole?.((part.cols[c] + part.cols[c + 1]) / 2, (part.rows[r] + part.rows[r + 1]) / 2)) continue;
        const [a, b, d, f] = [r * nc + c, r * nc + c + 1, (r + 1) * nc + c + 1, (r + 1) * nc + c].map((i) => sub(P[i], heart));
        vote += dot(a, cross(b, d)) + dot(a, cross(d, f));
      }
    }
    part.turned = vote < 0;
    // The way out of a slab and of a lining is that of their own faces: beside a slit or an armhole there is no cloth from which one could measure it. So is that of
    // a corner of a wound cloth which happens to lie in the groove between two turns, where the cloth itself goes steeply down
    if (part.closedSlab || part.lined || part.wound) {
      const sum = N.map(() => [0, 0, 0]);
      const own = (r, i, n) => part.closedSlab || (part.lined && part.rows[r] < part.fold - 1e-6) || (part.wound && part.rows[r] > 0.06 && dot(unit(N[i]), unit(n)) < 0.8);
      for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) {
        if (part.hole?.((part.cols[c] + part.cols[c + 1]) / 2, (part.rows[r] + part.rows[r + 1]) / 2)) continue;
        const ids = [r * nc + c, r * nc + c + 1, (r + 1) * nc + c + 1, (r + 1) * nc + c], n = cross(sub(P[ids[2]], P[ids[0]]), sub(P[ids[3]], P[ids[1]]));
        for (const i of ids) sum[i] = add(sum[i], n);
      }
      for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) {
        const i = r * nc + c, other = part.closed && c === 0 ? i + nc - 1 : part.closed && c === nc - 1 ? i - nc + 1 : -1, n = other < 0 ? sum[i] : add(sum[i], sum[other]);
        if (hypot(...n) > 1e-12 && own(r, i, n)) N[i] = n;
      }
    }
    // Where a hanging cloth turns back at its hem, the corners look out as its outer side does: the inner side is hardly ever seen
    if (part.lined) { const r = part.rows.findIndex((t) => abs(t - part.fold) < 1e-6); for (let c = 0; c < nc; c++) { const i = r * nc + c; N[i] = add(unit(N[i + nc]), unit(N[i]), 0.15); } }
    if (part.turnedHem) { const r = part.rows.indexOf(0.5); for (let c = 0; c < nc; c++) { const i = r * nc + c; N[i] = add(unit(N[i - nc]), unit(N[i]), 0.35); } }
    const centre = (r) => { let q = [0, 0, 0]; for (let k = 0; k < nc - 1; k++) q = add(q, P[r * nc + k], 1 / (nc - 1)); return q; };
    for (let i = 0; i < N.length; i++) {
      let n = N[i];
      const long = hypot(...n);
      const r = floor(i / nc);
      const pole = (r === 0 || r === nr - 1) && hypot(...sub(P[r * nc], P[r * nc + floor(nc / 2)])) < 4e-4 && hypot(...sub(P[r * nc], P[r * nc + floor(nc / 4)])) < 4e-4;
      if (pole) {
        n = sub(P[r * nc], centre(r === 0 ? 1 : nr - 2));
        N[i] = unit(n);
        if (part.turned) N[i] = N[i].map((x) => -x);
      } else N[i] = long > 1e-12 ? n.map((x) => x / long) : [0, 1, 0];
      if (part.turned) N[i] = N[i].map((x) => -x);
    }
    // In the outer side of a cloth the corner stands out from that line as far as the cloth itself does there, but it never lies behind it, so it stays clear of what is below
    for (const { i, from, to, share } of part.spare) {
      const high = part.fine?.(floor(i / nc), i % nc) ? dot(sub(own.get(i), P[i]), N[i]) : 0;
      if (high > 2e-4) P[i] = add(P[i], N[i], min(high, 0.012));
      else N[i] = unit(lerp3(N[from], N[to], share));
    }
    const material = (r, c) => {
      if (typeof part.material === 'string') return part.material;
      point(part, (part.cols[c] + part.cols[c + 1]) / 2, (part.rows[r] + part.rows[r + 1]) / 2, true);
      return part.material(o);
    };
    for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) {
      M.push(part.hole?.((part.cols[c] + part.cols[c + 1]) / 2, (part.rows[r] + part.rows[r + 1]) / 2) ? null : material(r, c));
    }
    part.grid = { P, N, W, M, nc, nr };
    let [w, h, a, b] = [0, 0, 0, 0];
    for (let r = 1; r < nr - 1 || r === 1; r++) {
      let l = 0;
      for (let c = 1; c < nc; c++) l += hypot(...sub(P[min(nr - 1, r) * nc + c], P[min(nr - 1, r) * nc + c - 1]));
      w += l; a++;
    }
    for (let c = 0; c < nc; c += 2) {
      let l = 0;
      for (let r = 1; r < nr; r++) l += hypot(...sub(P[r * nc + c], P[(r - 1) * nc + c]));
      h += l; b++;
    }
    part.size = [(w / a) * part.zoom, (h / b) * part.zoom];
  }

  const pad = max(12, round(size / 84));
  const spots = packUVs(parts.map((p) => ({ w: p.size[0], h: p.size[1] })), size, pad);
  parts.forEach((p, i) => { p.spot = spots[i]; });

  const meshes = {};
  const others = { pos: [], tris: [] }, spares = {};
  const chartPoint = ({ x, y, w, h, turned }, s, t) => (turned ? [(x + t * h) / size, (y + s * w) / size] : [(x + s * w) / size, (y + t * h) / size]);

  const emit = (part, put, mirror) => {
    const { P, N, W, M, nc, nr } = part.grid;
    const at = new Map();
    (part.placed ??= []).push({ at, mirror });
    const reverse = part.turned !== mirror;
    for (const { i, from, to, share, onto } of part.spare) for (const name of new Set(M.filter(Boolean))) (spares[name] ??= []).push(() => { const [v, a, b, c] = [i, from, to, onto].map((k) => at.get(`${name}:${k}`)); return [v, a, b, share, c]; });
    const vertex = (mesh, name, i) => {
      const key = `${name}:${i}`;
      if (at.has(key)) return at.get(key);
      let p = P[i], n = N[i];
      let bones = W[i];
      if (put) { p = put.at(p); n = put.turnBy(n); const w2 = {}; part.bones([...p, ...new Array(9).fill(0)], w2, 0, 0); bones = w2; }
      if (posed) [p, n] = posed.move(p, n, bones);
      if (mirror) { p = flip(p); n = flip(n); bones = swapBones(bones); }
      const id = mesh.pos.length / 3;
      mesh.pos.push(p[0] * scale, p[1] * scale, p[2] * scale);
      mesh.nor.push(...n);
      mesh.uv.push(...chartPoint(part.spot, part.cols[i % nc], part.rows[floor(i / nc)]));
      mesh.bones.push(bones);
      if (part.whole || (part.refine && !part.refine(floor(i / nc), i % nc))) (mesh.held ??= new Map()).set(id, floor(i / nc));
      at.set(key, id);
      return id;
    };
    for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) {
      const name = M[r * (nc - 1) + c];
      if (!name) continue;
      const mesh = (meshes[name] ??= { pos: [], nor: [], uv: [], bones: [], faces: [], sizes: [], tris: [] });
      const [a, b, d, e] = [r * nc + c, r * nc + c + 1, (r + 1) * nc + c + 1, (r + 1) * nc + c].map((i) => (part.skip?.(floor(i / nc), i % nc) || (part.refine?.(floor(i / nc), i % nc) && !part.fine?.(floor(i / nc), i % nc)) ? i - 1 : i));
      const [pa, pb, pd, pe] = [P[a], P[b], P[d], P[e]];
      const a1 = hypot(...cross(sub(pb, pa), sub(pd, pa)));
      const a2 = hypot(...cross(sub(pd, pa), sub(pe, pa)));
      if (a1 >= 1e-11 && a2 >= 1e-11) {
        const q = [a, b, d, e].map((i) => vertex(mesh, name, i));
        // On the under side of a slab the rows run back, so its faces are split the other way: upper and under side then have the same folds. Left and right mirror.
        // In a corner of the slab the split goes into the corner. Else the upper and the under side would have the same three places there, all of them in the edge
        const bare = (k) => k < 0 || k > nc - 2 || !M[r * (nc - 1) + k], edge = (t) => abs(t * 2 - round(t * 2)) < 1e-6;
        const rim = part.closedSlab ? (edge(part.rows[r + 1]) ? 1 : edge(part.rows[r]) ? -1 : 0) * (bare(a % nc - 1) ? 1 : bare(b % nc) ? -1 : 0) : 0;
        const altDiag = part.closedSlab ? (rim ? rim > 0 : (part.rows[r] >= 0.5) !== (c < (nc - 1) / 2)) : part.lined ? part.rows[r] < part.fold - 1e-6 : (c === 0 && r === nr - 2) || (c === nc - 2 && r === 0);
        if (altDiag) {
          const two = reverse ? [q[0], q[3], q[1], q[1], q[3], q[2]] : [q[0], q[1], q[3], q[1], q[2], q[3]];
          mesh.faces.push(...two);
          mesh.sizes.push(3, 3);
          mesh.tris.push(...two);
        } else {
          mesh.faces.push(...(reverse ? [q[0], q[3], q[2], q[1]] : q));
          mesh.sizes.push(4);
          mesh.tris.push(...(reverse ? [q[0], q[2], q[1], q[0], q[3], q[2]] : [q[0], q[1], q[2], q[0], q[2], q[3]]));
        }
      } else if (a1 >= 1e-11) {
        const t1 = [a, b, d].map((i) => vertex(mesh, name, i));
        mesh.faces.push(...(reverse ? [t1[0], t1[2], t1[1]] : t1));
        mesh.sizes.push(3);
        mesh.tris.push(...(reverse ? [t1[0], t1[2], t1[1]] : t1));
      } else if (a2 >= 1e-11) {
        const t2 = [a, d, e].map((i) => vertex(mesh, name, i));
        mesh.faces.push(...(reverse ? [t2[0], t2[2], t2[1]] : t2));
        mesh.sizes.push(3);
        mesh.tris.push(...(reverse ? [t2[0], t2[2], t2[1]] : t2));
      }
    }
  };
  for (const part of parts) {
    if (part.copies) {
      for (const { move, turn } of part.copies) {
        const [c, s] = [cos(turn), sin(turn)];
        const turnBy = (n) => [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c];
        emit(part, { turnBy, at: (p) => add(turnBy(p), move) }, false);
      }
    } else emit(part, null, false);
    if (part.twin) {
      emit(part, null, true);
      const { nc, nr } = part.grid, base = others.pos.length / 3;
      const P = part.grid.P.map((p, i) => (posed ? posed.move(p, part.grid.N[i], part.grid.W[i])[0] : p));
      for (const p of P) others.pos.push(-p[0] * scale, p[1] * scale, p[2] * scale);
      for (let r = 0; r < nr - 1; r++) for (let k = 0; k < nc - 1; k++) {
        const a = base + r * nc + k;
        others.tris.push(a, a + 1, a + nc + 1, a, a + nc + 1, a + nc);
      }
    }
  }

  // How far each of these corners stands out: this stays when its neighbours are moved to be joined
  for (const [name, list] of Object.entries(spares)) spares[name] = list.map((find) => find()).filter(([v, a, b]) => v !== undefined && a !== undefined && b !== undefined).map(([v, a, b, share, onto]) => {
    const at = (k) => meshes[name].pos.slice(k * 3, k * 3 + 3), lift = sub(at(v), lerp3(at(a), at(b), share));
    return { v, a, b, share, onto, lift: hypot(...lift) > 1e-6 ? lift : null };
  });
  model.join?.(joinery(meshes, byName, scale));
  for (const [name, mesh] of Object.entries(meshes)) {
    mesh.bones = mesh.bones.map((w, v) => {
      const own = sharesOf(w);
      if (!own) throw new Error(`${model.kind} ${name}: vertex ${v} has no bone weight`);
      return own;
    });
    // Now that everything is joined: a corner between two others has the exact mean of their places and bones
    const falls = new Map();
    for (const { v, a: from, b: to, share, onto, lift } of spares[name] ?? []) {
      const sum = {}, [p, n] = [mesh.pos, mesh.nor].map((list) => lerp3(list.slice(from * 3, from * 3 + 3), list.slice(to * 3, to * 3 + 3), share));
      p.forEach((x, k) => { mesh.pos[v * 3 + k] = x + (lift?.[k] ?? 0); });
      if (!lift) unit(n).forEach((x, k) => { mesh.nor[v * 3 + k] = x; });
      for (const [k, part] of [[from, 1 - share], [to, share]]) for (const [b, x] of Object.entries(mesh.bones[k])) sum[b] = (sum[b] ?? 0) + x * part;
      const most = Object.entries(sum).sort((x, y) => y[1] - x[1]).slice(0, 4), whole = most.reduce((t, [, x]) => t + x, 0);
      mesh.bones[v] = Object.fromEntries(most.map(([b, x]) => [b, x / whole]));
      falls.set(v, onto);
    }
    if (mesh.held) fasten(mesh, mesh.held, falls);
  }
  if (light) return { meshes, scale, bones: posed?.bones ?? BONES };

  const albedo = Buffer.alloc(size * size * 3), normal = Buffer.alloc(size * size * 3, 128), orm = Buffer.alloc(size * size * 3);
  for (let i = 0; i < size * size; i++) { normal[i * 3 + 2] = 255; orm[i * 3] = 255; orm[i * 3 + 1] = 242; }
  const srgb = new Uint8Array(65536);
  for (let i = 0; i < 65536; i++) { const v = i / 65535; srgb[i] = round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); }
  const dense = { pos: [], uv: [], quads: [] };
  const buried = new Uint8Array(size * size);
  const c = [0, 0, 0, 0, 0];

  for (const part of parts) {
    const { x: X, y: Y, w, h, turned } = part.spot;
    const { P: LP, N: LN, nc } = part.grid;
    const [W, H] = [w + 2, h + 2];
    const F = new Float64Array(W * H * 3);
    const S = new Float64Array(w * h * 5), high = part.laid ? new Float64Array(W * H) : null;
    const J = part.joined ? new Array(w * h) : null;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let s = (i - 0.5) / w;
      const t = clip((j - 0.5) / h);
      if (!part.closed) s = clip(s);
      o.fill(0, 3);
      fineAt(part, s, t);
      const k = j * W + i;
      F[k * 3] = o[0]; F[k * 3 + 1] = o[1]; F[k * 3 + 2] = o[2];
      if (high) high[k] = o[9];
      if (i > 0 && j > 0 && i <= w && j <= h) {
        c.fill(0);
        part.paint(o, s, t, c);
        const q = ((j - 1) * w + i - 1) * 5;
        for (let m = 0; m < 5; m++) S[q + m] = c[m];
        if (J) J[q / 5] = part.joined(o);
      }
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
      const N = unit(first
        ? [0, 1, 2].map((m) => LN[i00][m] * (1 - a) + LN[i10][m] * (a - b) + LN[i11][m] * b)
        : [0, 1, 2].map((m) => LN[i00][m] * (1 - b) + LN[i11][m] * a + LN[i01][m] * (b - a)));
      const long = hypot(...n);
      n = long > 1e-16 ? n.map((v) => (part.turned ? -v : v) / long) : N;
      if (high) {
        // The slope of the folds and the weave on the smooth surface of the mesh
        const at = (x, y) => high[y * W + x], face = cross(alongS, alongT), all = dot(face, face), [p, q] = [cross(alongT, face), cross(face, alongS)], [u, v] = [(at(i + 2, j + 1) - at(i, j + 1)) / 2, (at(i + 1, j + 2) - at(i + 1, j)) / 2];
        const slope = [0, 1, 2].map((m) => (u * p[m] + v * q[m]) / max(all, 1e-20)), steep = hypot(...slope);
        n = unit(add(N, slope, steep > 0.45 ? -0.45 / steep : -1));
      }
      const join = J?.[j * w + i];
      if (join) n = unit(lerp3(n, join.normal, join.near));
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
        a: [0, 1, 2].map((m) => srgb[round(clip(S[q + m]) * 65535)]),
        n: [u / l, v / l, up / l].map((x) => round((x * 0.5 + 0.5) * 255)),
        r: round(clip(S[q + 3]) * 255),
        m: round(clip(S[q + 4]) * 255),
        buried: join?.buried,
      };
    }
    for (let j = -pad; j < h + pad; j++) for (let i = -pad; i < w + pad; i++) {
      write(i, j, cells[max(0, min(h - 1, j)) * w + (part.closed ? ((i % w) + w) % w : max(0, min(w - 1, i)))]);
    }

    const [dc, dr] = [max(10, min(220, round((w * 1024) / size / 2.2))), max(8, min(220, round((h * 1024) / size / 2.2)))];
    const emitDenseGrid = (target, put, mirror) => {
      const base = target.pos.length / 3;
      for (let j = 0; j <= dr; j++) for (let i = 0; i <= dc; i++) {
        let p = point(part, i / dc, j / dr, true);
        const bw = {};
        part.bones([...o], bw, i / dc, j / dr);
        if (put) { p = put.at(p); const w2 = {}; part.bones([...p, ...new Array(9).fill(0)], w2, 0, 0); Object.assign(bw, w2); }
        if (posed) [p] = posed.move(p, [0, 1, 0], bw);
        if (mirror) p = flip(p);
        target.pos.push(p[0] * scale, p[1] * scale, p[2] * scale);
        target.uv.push(...chartPoint(part.spot, i / dc, j / dr));
      }
      const rev = part.turned !== mirror;
      for (let j = 0; j < dr; j++) for (let i = 0; i < dc; i++) {
        if (part.hole?.((i + 0.5) / dc, (j + 0.5) / dr)) continue;
        const q = [base + j * (dc + 1) + i, base + j * (dc + 1) + i + 1, base + (j + 1) * (dc + 1) + i + 1, base + (j + 1) * (dc + 1) + i];
        target.quads.push(...(rev ? [q[0], q[3], q[2], q[1]] : q));
      }
    };
    if (part.copies) {
      for (const { move, turn } of part.copies) {
        const [cc, ss] = [cos(turn), sin(turn)];
        const turnBy = (n) => [n[0] * cc + n[2] * ss, n[1], -n[0] * ss + n[2] * cc];
        emitDenseGrid(dense, { at: (p) => add(turnBy(p), move) }, false);
      }
    } else emitDenseGrid(dense, null, false);
  }

  return {
    meshes, dense, others, albedo, normal, orm, buried, scale,
    bones: posed?.bones ?? BONES,
    spots: Object.fromEntries(parts.map((p) => [p.name, { zoom: p.zoom, w: p.spot.w, h: p.spot.h }])),
  };
}

// ---------------------------------------------------------------------------
// Blender 5.3 Execution: Cycles CPU AO Bake + 20-Bone Rigging + Turntable QA
// ---------------------------------------------------------------------------

async function rigAndBakeInBlender({ kind, dir, meshes, dense, others, bones, bake }) {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  const scene = C.scene;
  const toBlender = (p) => { const q = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { q[i] = p[i]; q[i + 1] = -p[i + 2]; q[i + 2] = p[i + 1]; } return q; };
  const only = (...objs) => { bpy.ops.object.select_all({ action: 'DESELECT' }); for (const o of objs) o.select_set(true); C.view_layer.objects.active = objs[0]; };
  const uploadPolys = async (name, pos, faces, sizes, uv) => {
    const o = D.objects.new(name, D.meshes.new(name));
    scene.collection.objects.link(o);
    let uvs = null;
    if (uv) {
      uvs = new Float32Array(faces.length * 2);
      faces.forEach((v, i) => { uvs[i * 2] = uv[v * 2]; uvs[i * 2 + 1] = uv[v * 2 + 1]; });
    }
    await bulk.mesh_upload({ object: name, positions: toBlender(pos), face_vertices: Int32Array.from(faces), face_sizes: Int32Array.from(sizes), smooth: true, ...(uvs ? { uvs } : {}) });
    return o;
  };

  // Stage C: Full-Figure Dressed Cycles CPU AO Bake
  const full = await uploadPolys('dense', dense.pos, dense.quads, new Int32Array(dense.quads.length / 4).fill(4), dense.uv);
  const other = await uploadPolys('others', others.pos, others.tris, new Int32Array(others.tris.length / 3).fill(3), new Array((others.pos.length / 3) * 2).fill(0));
  scene.render.engine = 'CYCLES';
  scene.cycles.device = 'CPU';
  scene.cycles.use_denoising = false;
  scene.cycles.use_adaptive_sampling = false;
  scene.cycles.samples = bake.samples;
  if (!scene.world) scene.world = D.worlds.new('World');
  scene.world.light_settings.distance = 0.16;
  const img = D.images.new('ao', { width: bake.size, height: bake.size, alpha: false, float_buffer: false });
  img.colorspace_settings.name = 'Non-Color';
  const bakeMat = D.materials.new('dense_ao');
  bakeMat.use_nodes = true;
  const imgNode = bakeMat.node_tree.nodes.new('ShaderNodeTexImage');
  imgNode.image = img;
  for (const x of Array.from(bakeMat.node_tree.nodes)) x.select = false;
  imgNode.select = true;
  bakeMat.node_tree.nodes.active = imgNode;
  full.data.materials.append(bakeMat);
  only(full);
  bpy.ops.object.bake({ type: 'AO', margin: Math.round(bake.size / 200), margin_type: 'EXTEND', use_clear: true });
  await ba.image.save({ image: img.name, path: `${dir}/${kind}_ao.png`, raw: true, bit_depth: 8 });
  for (const o of [full, other]) D.objects.remove(o, { do_unlink: true });

  // Stage D: Upload Retopo Meshes + Exact 20-Bone Armature (quantized 255ths normalized weights)
  const lowExport = [];
  for (const [name, m] of Object.entries(meshes)) {
    const o = await uploadPolys(`${kind}_${name}`, m.pos, m.tris, new Int32Array(m.tris.length / 3).fill(3), m.uv);
    lowExport.push([name, m, o]);
  }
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
  for (const [name, m, o] of lowExport) {
    const lists = Object.fromEntries(order.map((b) => [b, { i: [], w: [] }]));
    m.bones.forEach((w, v) => {
      for (const [b, x] of Object.entries(w)) { lists[b].i.push(v); lists[b].w.push(x); }
    });
    for (const b of order) o.vertex_groups.new({ name: b });
    await bulk.vertex_groups({
      object: o.name,
      groups: order.filter((b) => lists[b].i.length).map((b) => ({ name: b, indices: Int32Array.from(lists[b].i), weights: Float32Array.from(lists[b].w), mode: 'REPLACE' })),
    });
    const ownNorm = o.data.attributes.new({ name: 'custom_normal', type: 'FLOAT_VECTOR', domain: 'POINT' });
    ownNorm.data.foreach_set('vector', toBlender(m.nor));
    const skin = D.materials.new(`${kind}_${name}`);
    skin.use_nodes = true;
    o.data.materials.append(skin);
    o.data.update();
    o.parent = rig;
    o.modifiers.new('Armature', 'ARMATURE').object = rig;
  }
  only(rig, ...lowExport.map((l) => l[2]));
  bpy.ops.export_scene.gltf({
    filepath: `${dir}/${kind}.glb`, export_format: 'GLB', use_selection: true, export_yup: true, export_apply: false, export_skins: true,
    export_animations: false, export_texcoords: true, export_normals: true, export_tangents: false, export_materials: 'EXPORT', export_all_influences: false,
  });

  return {
    kind,
    denseQuads: dense.quads.length / 4,
    quads: Object.fromEntries(Object.entries(meshes).map(([name, m]) => [name, m.sizes.length])),
    tris: Object.fromEntries(Object.entries(meshes).map(([name, m]) => [name, m.tris.length / 3])),
  };
}

/**
 * Renders clay, wire and colour turntables in Blender with Cycles on the CPU, laid out as `scripts/baku/render-clay-turntable.py` does it.
 */
async function renderTurntableInBlender({ glbPath, outFull, outBust, outPbr, samples }) {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  const scene = C.scene;
  bpy.ops.import_scene.gltf({ filepath: glbPath, import_shading: 'NORMALS' });
  const armatures = Array.from(D.objects).filter((o) => o.type === 'ARMATURE');
  for (const a of armatures) a.data.pose_position = 'REST';
  C.view_layer.update();

  const figure = Array.from(D.objects).filter((o) => o.type === 'MESH' && (armatures.length ? o.parent?.type === 'ARMATURE' : true) && !/^Icosphere/i.test(o.name));
  let minZ = 999, maxZ = -999;
  for (const o of figure) {
    const mw = o.matrix_world;
    const verts = o.data.vertices;
    for (let i = 0; i < verts.length; i++) {
      const v = verts[i].co;
      const wz = mw[2][0] * v[0] + mw[2][1] * v[1] + mw[2][2] * v[2] + mw[2][3];
      if (wz < minZ) minZ = wz;
      if (wz > maxZ) maxZ = wz;
    }
  }
  const height = maxZ - minZ;
  const fullMid = (maxZ + minZ) / 2;
  const bustTall = 0.30 * height;
  const bustMid = maxZ - 0.145 * height;

  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const CLAY_GREY = lin(0x9a / 255);
  const BG_GREY = lin(0x44 / 255);

  const imageOf = (mat, inputName) => {
    if (!mat || !mat.use_nodes) return null;
    const bsdf = Array.from(mat.node_tree.nodes).find((n) => n.type === 'BSDF_PRINCIPLED');
    if (!bsdf) return null;
    const sock = bsdf.inputs.get(inputName);
    if (!sock || !sock.links.length) return null;
    const stack = [sock.links[0].from_node];
    while (stack.length) {
      const node = stack.pop();
      if (node.type === 'TEX_IMAGE' && node.image) return node.image;
      for (const inp of Array.from(node.inputs)) for (const lnk of Array.from(inp.links)) stack.push(lnk.from_node);
    }
    return null;
  };

  const makeClayMat = (srcMat) => {
    const m = D.materials.new(`clay_${srcMat ? srcMat.name : 'plain'}`);
    m.use_nodes = true;
    const tree = m.node_tree;
    for (const n of Array.from(tree.nodes)) tree.nodes.remove(n);
    const out = tree.nodes.new('ShaderNodeOutputMaterial');
    const bsdf = tree.nodes.new('ShaderNodeBsdfPrincipled');
    bsdf.inputs.get('Base Color').default_value = [CLAY_GREY, CLAY_GREY, CLAY_GREY, 1];
    bsdf.inputs.get('Roughness').default_value = 0.62;
    bsdf.inputs.get('Specular IOR Level').default_value = 0.35;
    tree.links.new(bsdf.outputs.get('BSDF'), out.inputs.get('Surface'));
    const normImg = imageOf(srcMat, 'Normal');
    if (normImg) {
      normImg.colorspace_settings.name = 'Non-Color';
      const tex = tree.nodes.new('ShaderNodeTexImage');
      tex.image = normImg;
      const nm = tree.nodes.new('ShaderNodeNormalMap');
      tree.links.new(tex.outputs.get('Color'), nm.inputs.get('Color'));
      tree.links.new(nm.outputs.get('Normal'), bsdf.inputs.get('Normal'));
    }
    const ormImg = imageOf(srcMat, 'Roughness');
    if (ormImg) {
      ormImg.colorspace_settings.name = 'Non-Color';
      const tex = tree.nodes.new('ShaderNodeTexImage');
      tex.image = ormImg;
      const sep = tree.nodes.new('ShaderNodeSeparateColor');
      const mr = tree.nodes.new('ShaderNodeMapRange');
      mr.inputs.get('To Min').default_value = CLAY_GREY * 0.35;
      mr.inputs.get('To Max').default_value = CLAY_GREY * 1.06;
      const comb = tree.nodes.new('ShaderNodeCombineColor');
      tree.links.new(tex.outputs.get('Color'), sep.inputs.get('Color'));
      tree.links.new(sep.outputs.get('Red'), mr.inputs.get('Value'));
      for (const ch of ['Red', 'Green', 'Blue']) tree.links.new(mr.outputs.get('Result'), comb.inputs.get(ch));
      tree.links.new(comb.outputs.get('Color'), bsdf.inputs.get('Base Color'));
    }
    return m;
  };

  const wireMat = D.materials.new('wire_line');
  wireMat.use_nodes = true;
  for (const n of Array.from(wireMat.node_tree.nodes)) wireMat.node_tree.nodes.remove(n);
  const wOut = wireMat.node_tree.nodes.new('ShaderNodeOutputMaterial');
  const wDiff = wireMat.node_tree.nodes.new('ShaderNodeBsdfDiffuse');
  wDiff.inputs.get('Color').default_value = [0.012, 0.012, 0.013, 1];
  wireMat.node_tree.links.new(wDiff.outputs.get('BSDF'), wOut.inputs.get('Surface'));

  // Build quad-reconstructed wireframe copies + clay copies
  const origMats = new Map();
  const clayMats = new Map();
  const wireObjs = [];
  for (const o of figure) {
    origMats.set(o.name, Array.from(o.data.materials));
    for (const m of Array.from(o.data.materials)) if (m && !clayMats.has(m.name)) clayMats.set(m.name, makeClayMat(m));
    const w = o.copy();
    w.data = o.data.copy();
    scene.collection.objects.link(w);
    bpy.ops.object.select_all({ action: 'DESELECT' });
    w.select_set(true);
    C.view_layer.objects.active = w;
    bpy.ops.object.mode_set({ mode: 'EDIT' });
    bpy.ops.mesh.select_all({ action: 'SELECT' });
    bpy.ops.mesh.remove_doubles({ threshold: 2e-5 });
    bpy.ops.mesh.tris_convert_to_quads({ face_threshold: Math.PI / 3, shape_threshold: (75 * Math.PI) / 180 });
    bpy.ops.object.mode_set({ mode: 'OBJECT' });
    w.data.materials.clear();
    w.data.materials.append(wireMat);
    const mod = w.modifiers.new('Wire', 'WIREFRAME');
    mod.thickness = 0.0011 * (height / 1.8);
    mod.offset = 0.3;
    mod.use_even_offset = false;
    mod.use_boundary = true;
    mod.use_replace = true;
    w.hide_render = true;
    wireObjs.push([w, mod]);
  }

  scene.render.engine = 'CYCLES';
  scene.cycles.device = 'CPU';
  scene.cycles.samples = samples;
  scene.cycles.use_adaptive_sampling = true;
  scene.cycles.use_denoising = true;
  scene.cycles.max_bounces = 3;
  scene.cycles.diffuse_bounces = 2;
  scene.cycles.seed = 7;
  scene.view_settings.view_transform = 'Standard';
  scene.view_settings.look = 'None';
  scene.render.image_settings.file_format = 'PNG';
  scene.render.image_settings.color_mode = 'RGB';
  scene.render.film_transparent = false;

  const world = D.worlds.new('studio');
  scene.world = world;
  world.use_nodes = true;
  const wTree = world.node_tree;
  for (const n of Array.from(wTree.nodes)) wTree.nodes.remove(n);
  const wWorldOut = wTree.nodes.new('ShaderNodeOutputWorld');
  const lp = wTree.nodes.new('ShaderNodeLightPath');
  const mixS = wTree.nodes.new('ShaderNodeMixShader');
  const bgCam = wTree.nodes.new('ShaderNodeBackground');
  bgCam.inputs.get('Color').default_value = [BG_GREY, BG_GREY, BG_GREY, 1];
  bgCam.inputs.get('Strength').default_value = 1.0;
  const bgEnv = wTree.nodes.new('ShaderNodeBackground');
  bgEnv.inputs.get('Color').default_value = [0.80, 0.85, 1.0, 1];
  bgEnv.inputs.get('Strength').default_value = 0.36;
  wTree.links.new(lp.outputs.get('Is Camera Ray'), mixS.inputs.get('Fac'));
  wTree.links.new(bgEnv.outputs.get('Background'), mixS.inputs.get(1));
  wTree.links.new(bgCam.outputs.get('Background'), mixS.inputs.get(2));
  wTree.links.new(mixS.outputs.get('Shader'), wWorldOut.inputs.get('Surface'));

  // Studio 4-sun directional rig matching `render-clay-turntable.py`
  const addSun = (name, dirVec, energy, angleDeg) => {
    const ld = D.lights.new(name, 'SUN');
    ld.energy = energy;
    ld.angle = (angleDeg * Math.PI) / 180;
    const lo = D.objects.new(name, ld);
    scene.collection.objects.link(lo);
    const l = Math.hypot(dirVec[0], dirVec[1], dirVec[2]) || 1;
    const dx = dirVec[0] / l, dy = dirVec[1] / l, dz = dirVec[2] / l;
    lo.rotation_euler = [Math.acos(Math.max(-1, Math.min(1, dz))), 0, Math.atan2(-dx, dy)];
  };
  addSun('key', [-0.55, -0.72, 0.72], 2.5, 12);
  addSun('fill', [0.8, -0.75, 0.2], 0.62, 40);
  addSun('rim', [0.7, 0.72, 0.5], 1.7, 14);
  addSun('rim2', [-0.8, 0.75, 0.35], 0.9, 14);

  const camData = D.cameras.new('ortho_cam');
  camData.type = 'ORTHO';
  camData.sensor_fit = 'VERTICAL';
  camData.clip_start = 0.1;
  camData.clip_end = 60;
  const cam = D.objects.new('ortho_cam', camData);
  scene.collection.objects.link(cam);
  scene.camera = cam;
  cam.rotation_euler = [Math.PI / 2, 0, 0];

  // The wires hang on the skeleton too, so they turn with the clay
  for (const [w] of wireObjs) {
    for (const m of Array.from(w.modifiers)) if (m.type === 'ARMATURE') w.modifiers.remove(m);
  }
  const roots = armatures.length ? armatures : figure;

  const renderViews = (prefix, turns, midZ, orthoH, cellW, cellH, useClay, useWire, wireThick) => {
    scene.render.resolution_x = cellW;
    scene.render.resolution_y = cellH;
    camData.ortho_scale = orthoH;
    cam.location = [0, -10, midZ];
    for (const o of figure) {
      o.data.materials.clear();
      const src = origMats.get(o.name);
      for (const m of src) o.data.materials.append(useClay ? clayMats.get(m.name) : m);
    }
    for (const [w, mod] of wireObjs) {
      w.hide_render = !useWire;
      mod.thickness = wireThick;
    }
    const files = [];
    for (let i = 0; i < turns.length; i++) {
      const ang = -(turns[i] * Math.PI) / 180;
      for (const r of roots) r.rotation_euler = [0, 0, ang];
      if (!armatures.length) for (const [w] of wireObjs) w.rotation_euler = [0, 0, ang];
      C.view_layer.update();
      const fp = `${prefix}_${i}.png`;
      scene.render.filepath = fp;
      bpy.ops.render.render({ write_still: true });
      files.push(fp);
    }
    return files;
  };

  const FULL_TURNS = [0, 38, 90, -142, 180];
  const BUST_TURNS = [0, 38, 90, 142, 180];
  const cellW = 268, cellH = 378; // 5 x 268 = 1340 (~1344), 2 x 378 = 756!

  const fullClay = renderViews(`${outFull}_clay`, FULL_TURNS, fullMid, height * 1.12, cellW, cellH, true, false, 0.0012);
  const fullWire = renderViews(`${outFull}_wire`, FULL_TURNS, fullMid, height * 1.12, cellW, cellH, true, true, 0.0012 * (height / 1.8));
  const bustClay = renderViews(`${outBust}_clay`, BUST_TURNS, bustMid, bustTall, cellW, cellH, true, false, 0.00042);
  const bustWire = renderViews(`${outBust}_wire`, BUST_TURNS, bustMid, bustTall, cellW, cellH, true, true, 0.00042 * (height / 1.8));
  const pbrFull = renderViews(`${outPbr}_full`, FULL_TURNS, fullMid, height * 1.12, cellW, cellH, false, false, 0.001);
  const pbrBust = renderViews(`${outPbr}_bust`, BUST_TURNS, bustMid, bustTall, cellW, cellH, false, false, 0.001);

  return { height, cellW, cellH, fullClay, fullWire, bustClay, bustWire, pbrFull, pbrBust };
}

async function ba(session, args, timeout = BA_TIMEOUT_MS) {
  const { stdout } = await run(BA_BIN, ['--session', session, ...args], { env: BA_ENV, timeout, maxBuffer: 32 * 1024 * 1024 });
  return stdout.trim();
}
const inBlender = async (session, dir, name, fn, argument) => {
  const file = path.join(dir, `${name}.js`);
  await fs.writeFile(file, `${fn.toString()}\nreturn await ${fn.name}(${JSON.stringify(argument, (_, x) => (typeof x === 'number' ? Math.round(x * 1e6) / 1e6 : x))});\n`);
  return ba(session, ['script.run', '--root', dir, '--path', file, '--timeout_ms', String(BA_TIMEOUT_MS)]);
};

// Each material has a finish of its own, or glTF-Transform would merge slots that are dyed apart
const FINISH = {
  cloth: { metal: 0, normal: 1.0, occlusion: 1.0 },
  mantle: { metal: 0, normal: 1.0, occlusion: 0.98 },
  scarf: { metal: 0, normal: 1.0, occlusion: 0.95 },
  sash: { metal: 0, normal: 0.96, occlusion: 0.965 },
  trim: { metal: 0, normal: 0.95, occlusion: 0.94 },
  skin: { metal: 0, normal: 0.90, occlusion: 0.92 },
  hair: { metal: 0, normal: 1.0, occlusion: 0.96 },
  eyes: { metal: 0, normal: 0.80, occlusion: 0.90 },
  stocking: { metal: 0, normal: 0.95, occlusion: 0.94 },
};

async function writeMaster(kind, made, size, dir, tones = {}) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const document = await io.read(path.join(dir, `${kind}.glb`));
  const ao = await sharp(path.join(dir, `${kind}_ao.png`)).extractChannel(0).blur(0.8).resize(size, size, { kernel: 'cubic' }).raw().toBuffer();
  const { orm, albedo } = made;
  let inside = made.buried;
  for (let n = 0; n < size / 500; n++) {
    const wide = inside.slice();
    for (let i = size; i < wide.length - size; i++) if (inside[i - 1] || inside[i + 1] || inside[i - size] || inside[i + size]) wide[i] = 1;
    inside = wide;
  }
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
  for (let i = 0; i < ao.length; i++) {
    const a = ao[i] / 255;
    orm[i * 3] = 84 + a * 171;
    const k = 0.86 + 0.14 * min(1, a * 1.25);
    for (let m = 0; m < 3; m++) albedo[i * 3 + m] = round(albedo[i * 3 + m] * k);
  }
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
    material.setDoubleSided(false).setMetallicFactor(finish.metal).setRoughnessFactor(1).setBaseColorFactor([...(tones[part] ?? [1, 1, 1]), 1])
      .setBaseColorTexture(maps[0]).setNormalTexture(maps[1]).setMetallicRoughnessTexture(maps[2]).setOcclusionTexture(maps[2])
      .setNormalScale(finish.normal).setOcclusionStrength(finish.occlusion);
    for (const info of [material.getBaseColorTextureInfo(), material.getNormalTextureInfo(), material.getMetallicRoughnessTextureInfo(), material.getOcclusionTextureInfo()]) {
      info?.setWrapS(TextureInfo.WrapMode.CLAMP_TO_EDGE).setWrapT(TextureInfo.WrapMode.CLAMP_TO_EDGE);
    }
  }
  const asset = document.getRoot().getAsset();
  asset.copyright = COPYRIGHT;
  asset.generator = GENERATOR;
  const glb = await io.writeBinary(document);
  const tmpMaster = path.join(dir, `${kind}_master.glb`);
  await fs.writeFile(tmpMaster, glb);
  if (!opts.draft) await fs.writeFile(path.join(OUT_DIR, `hero_${kind}_sculpt.glb`), glb);
  return { bytes: glb.length, tmpMaster };
}

/** The light way: the new corners, weights and faces on the skeleton, materials and pictures of the master in `from`. */
async function writeLight(kind, made, from, to) {
  const document = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(path.join(from, `hero_${kind}_sculpt.glb`)), root = document.getRoot(), buffer = root.listBuffers()[0];
  const order = root.listSkins()[0].listJoints().map((joint) => joint.getName());
  for (const mesh of root.listMeshes()) {
    const m = made.meshes[mesh.getName().slice(kind.length + 1)] ?? made.meshes[mesh.getName().split('_').pop()], prim = mesh.listPrimitives()[0], n = m.pos.length / 3;
    const joints = new Uint8Array(n * 4), weights = new Float32Array(n * 4);
    m.bones.forEach((w, v) => {
      Object.entries(w).forEach(([b, x], k) => { joints[v * 4 + k] = order.indexOf(b); weights[v * 4 + k] = x; });
    });
    const put = (name, type, array) => prim.setAttribute(name, document.createAccessor().setType(type).setArray(array).setBuffer(buffer));
    put('POSITION', 'VEC3', Float32Array.from(m.pos)); put('NORMAL', 'VEC3', Float32Array.from(m.nor)); put('TEXCOORD_0', 'VEC2', Float32Array.from(m.uv, (x, i) => (i % 2 ? 1 - x : x)));
    put('JOINTS_0', 'VEC4', joints); put('WEIGHTS_0', 'VEC4', weights);
    prim.setIndices(document.createAccessor().setType('SCALAR').setArray(Uint32Array.from(m.tris)).setBuffer(buffer));
  }
  await fs.mkdir(to, { recursive: true });
  await fs.writeFile(path.join(to, `hero_${kind}_sculpt.glb`), await new NodeIO().registerExtensions(ALL_EXTENSIONS).writeBinary(document));
  const tris = Object.fromEntries(Object.entries(made.meshes).map(([name, m]) => [name, m.tris.length / 3]));
  console.log(`${kind}: ${Object.values(tris).reduce((a, b) => a + b, 0)} tris ${JSON.stringify(tris)}`);
}

async function stitchSheet(rows, cellW, cellH, outPath) {
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  const comps = [];
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      comps.push({ input: rows[r][c], left: c * cellW, top: r * cellH });
    }
  }
  await sharp({ create: { width: cellW * rows[0].length, height: cellH * rows.length, channels: 4, background: { r: 68, g: 68, b: 68, alpha: 1 } } })
    .composite(comps)
    .png({ compressionLevel: 7 })
    .toFile(outPath);
}

const SHEET_NAMES = {
  shlishi_woman: ['01-shlishi-woman-clay-wire.png', '02-shlishi-woman-bust.png', '01b-shlishi-woman-pbr.png'],
  biblical_man: ['03-biblical-man-clay-wire.png', '04-biblical-man-bust.png', '03b-biblical-man-pbr.png'],
  biblical_woman: ['05-biblical-woman-clay-wire.png', '06-biblical-woman-bust.png', '05b-biblical-woman-pbr.png'],
};

async function main() {
  const wanted = opts.only ? opts.only.split(',').map((s) => s.trim()).filter(Boolean) : ALL;
  const unknown = wanted.filter((k) => !ALL.includes(k));
  if (unknown.length) throw new Error(`Unknown figure: ${unknown.join(', ')}`);

  if (opts.light) {
    for (const kind of wanted) await writeLight(kind, sampleForgeV2(assembleModel(kind), 2048, true), path.resolve(ROOT, process.env.LIGHT_FROM ?? OUT_DIR), path.resolve(ROOT, opts.light));
    return;
  }

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mikdash-forge-v2-20b-'));
  const renderDir = opts['no-render'] ? null : (opts['render-sheets'] ? path.resolve(ROOT, opts['render-sheets']) : path.join(ROOT, '.task/track20b-visual'));
  const sessions = new Set();
  const clean = async () => {
    await Promise.all([...sessions].map((s) => ba(s, ['session.shutdown'], 30_000).catch(() => {})));
    await fs.rm(dir, { recursive: true, force: true });
  };
  for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => { void clean().finally(() => process.exit(130)); });

  try {
    const size = opts.draft ? 1024 : 2048;
    const bake = opts.draft ? { samples: 16, size: 512 } : { samples: 64, size: 1024 };

    for (const kind of wanted) {
      const started = Date.now();
      const session = `forge-v2-20b-${kind.replace('_', '-')}-${process.pid}`;
      sessions.add(session);
      let glbToRender = path.join(OUT_DIR, `hero_${kind}_sculpt.glb`);

      if (!opts['render-only']) {
        const model = assembleModel(kind);
        const made = sampleForgeV2(model, size);
        const bones = made.bones.map(([n, p, head, tail]) => [n, p, head.map((v) => v * made.scale), tail.map((v) => v * made.scale)]);
        const out = await inBlender(session, dir, `forge_${kind}`, rigAndBakeInBlender, {
          kind, dir, meshes: made.meshes, dense: made.dense, others: made.others, bones, bake,
        });
        const { bytes, tmpMaster } = await writeMaster(kind, made, size, dir, model.tones);
        glbToRender = tmpMaster;
        const res = JSON.parse(out).result;
        const totalTris = Object.values(res.tris).reduce((a, b) => a + b, 0);
        const totalQuads = Object.values(res.quads).reduce((a, b) => a + b, 0);
        const skirtKey = kind === 'shlishi_woman' ? 'dress' : kind === 'biblical_man' ? 'underTunic' : 'gown';
        console.log(`Forge v2 hero_${kind}_sculpt: ${totalQuads} quads -> ${totalTris} tris ${JSON.stringify(res.tris)}, dense ${res.denseQuads} quads, master ${(bytes / 1048576).toFixed(2)} MB, head zoom=${made.spots.head.zoom}x (${made.spots.head.w}x${made.spots.head.h}) vs ${skirtKey}=${made.spots[skirtKey].zoom}x (${made.spots[skirtKey].w}x${made.spots[skirtKey].h}), ${((Date.now() - started) / 1000).toFixed(1)} s`);
      }

      if (renderDir) {
        const [fullName, bustName, pbrName] = SHEET_NAMES[kind];
        const rOut = await inBlender(session, dir, `turntable_${kind}`, renderTurntableInBlender, {
          glbPath: glbToRender,
          outFull: path.join(dir, `${kind}_full`),
          outBust: path.join(dir, `${kind}_bust`),
          outPbr: path.join(dir, `${kind}_pbr`),
          samples: opts.draft ? 12 : 28,
        });
        const r = JSON.parse(rOut).result;
        await stitchSheet([r.fullClay, r.fullWire], r.cellW, r.cellH, path.join(renderDir, fullName));
        await stitchSheet([r.bustClay, r.bustWire], r.cellW, r.cellH, path.join(renderDir, bustName));
        await stitchSheet([r.pbrFull, r.pbrBust], r.cellW, r.cellH, path.join(renderDir, pbrName));
        console.log(`  Turntables written: ${path.relative(ROOT, path.join(renderDir, fullName))}, ${bustName}, ${pbrName}`);
      }

      await ba(session, ['session.shutdown'], 30_000).then(() => sessions.delete(session));
    }
  } finally {
    await clean();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
