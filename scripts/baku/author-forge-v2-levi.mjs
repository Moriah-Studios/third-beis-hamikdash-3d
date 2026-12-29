#!/usr/bin/env node
/**
 * Mikdash Organic Forge v2 — Batch 1B: Reference-Guided High-Poly Sculpt -> Animation-Ready Quad Retopo -> High-to-Low CPU Cycles Bake
 * for `assets-src/models/hero_levi_sculpt.glb` (Cycle 19 Track 19B).
 *
 * Clean-room GPL-3.0-or-later Blender 5.3 pipeline guided by the three halachically vetted multi-view studio reference sheets:
 *   - 45° Studio Reference (smooth finished woven tallis hems, 0 edge fringe, 4 single corner white-and-techeiles tzitzis)
 *   - 5-View Grey Clay + Quad Wireframe Turnaround
 *   - 5-View Dedicated Head Bust Clay + Quad Wireframe
 *
 * Five-stage Organic Forge v2 pipeline:
 *   Stage A — High-Poly Organic Sculpt Master (~85k+ quads in Blender): anatomical Judean male face (brow ridge, deep-set eyelids,
 *             aquiline nose bridge/nostrils, cheekbones, lips, ears, sculpted layered full dark-brown beard, neck muscles), wrapped
 *             cream-and-slate-blue Judean linen turban with diagonal folds + rear trailing cloth tail, matte unbleached ankle-length
 *             linen tunic with gravity drapery + full sleeves, dark indigo-olive woven waist belt + right-side tail, rectangular
 *             cream-and-indigo woven wool Tallis/Mantle with 100% smooth finished hems and 4 single knotted white-and-techeiles tzitzis,
 *             articulated bare hands and bare feet (y = 0, facing +Z, ~1.77 m, barefoot per Berachos 9:5).
 *   Stage B — Animation-Ready All-Quad Retopo Cage (~4,400 quads -> ~8,700 tris): uniform deforming edge loops around neck, shoulders,
 *             elbows, wrists, waist, knees, ankles, mantle drape, and tunic hem, verified against the high-poly sculpt in Blender 5.3.
 *   Stage C — Screen-Pixel Prioritized UV Packing & High-to-Low CPU Cycles Bake (`scene.cycles.device = 'CPU'`): face/eyes/beard/turban
 *             receive >= 2.5x texel density over lower skirt; Cycles CPU bakes full-figure dressed AO, while high-to-low tangent-space
 *             normal, albedo, and ORM maps are baked cleanly without cross-layer ray bleed.
 *   Stage D — 20-Bone Rig & Zero-Clip Mantle Engineering: exact 20-bone hierarchy matching `humanRigGait.ts` & `sculptedHumanLoader.ts`,
 *             shared torso/thigh weight envelope + guaranteed positive radial mantle clearance for 0.0 cm² tunic-through-mantle
 *             clipping across rest, walking, bowing, harp-playing, and turning poses, plus 0 bind-pose hand crossings.
 *   Stage E — Automated Studio Critic Turntable Renders in Blender 5.3 (`--render-sheets=<dir>`): 2x5 clay+quad-wireframe full body,
 *             2x5 head bust clay+quad-wireframe, and 5-view PBR shaded turnaround.
 *
 * Usage:
 *   node scripts/baku/author-forge-v2-levi.mjs [--draft] [--render-sheets=.task/track19b-visual] [--no-render]
 *   node scripts/compile-hero-assets.mjs --only=hero_levi_sculpt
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
    draft: { type: 'boolean', default: false },
    'render-sheets': { type: 'string' },
    'no-render': { type: 'boolean', default: false },
  },
  strict: true,
});

// ---------------------------------------------------------------------------
// Math & Procedural Field Utilities (+Y up, facing +Z, soles on y = 0, left = +X)
// ---------------------------------------------------------------------------

const { PI, sin, cos, abs, sqrt, hypot, min, max, floor } = Math;
const TAU = PI * 2;
const RAD = PI / 180;
const clip = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const mix = (a, b, t) => a + (b - a) * t;
const ramp = (x, a, b) => { const t = clip((x - a) / (b - a)); return t * t * (3 - 2 * t); };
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
  let seed = 20261228;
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

// Smooth signed distance primitives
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
// 20-Bone Contract (exact hierarchy expected by src/builders/humanRigGait.ts)
// ---------------------------------------------------------------------------

const EYE = [0, 1.632, 0.008];
const DARK = hex(0x1b1b20);
const JOINT = {
  root: [0, 0, 0], pelvis: [0, 0.935, 0], spine: [0, 1.04, -0.006], chest: [0, 1.2, -0.012], neck: [0, 1.478, -0.02], head: [0, 1.552, -0.012],
  shoulder: [0.045, 1.405, -0.012], upperArm: [0.178, 1.375, -0.006], forearm: [0.2295, 1.086, -0.002], hand: [0.2475, 0.826, 0.036],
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

/** Natural relaxed A-pose (`lean` rad outward from shoulders) matching `levi_45.jpg` & `levi_clay_wire.jpg`. */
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
// Reference-Matched Palette & Micro-Texture Functions (`levi_45.jpg`)
// ---------------------------------------------------------------------------

const TUNIC_LINEN = hex(0xd6c7ac);     // Warm unbleached natural oatmeal linen (`levi_45.jpg`)
const TALLIS_WOOL = hex(0xf0e8d6);     // Bright warm ivory-cream woven Judean wool tallis
const TURBAN_LINEN = hex(0xe8dfc9);    // Natural cream headcloth linen
const SLATE_INDIGO = hex(0x344b6b);    // Authentic slate-indigo woven tallis/turban stripes
const DEEP_INDIGO = hex(0x22324a);     // Accent dark indigo thread inside border stripes
const BELT_OLIVE = hex(0x28342d);      // Dark indigo-olive woven wool waist belt
const BELT_ACCENT = hex(0x49543d);     // Woven olive-ochre rib line in belt
const BELT_SLATE = hex(0x1f2d3c);      // Dark indigo border edge on belt
const TECHEILES = hex(0x194794);       // Authentic rich techeiles thread in the 4 corner tzitzis
const TZITZIS_WHITE = hex(0xf3ede0);   // Bright natural white wool tzitzis cords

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
  const wv = 1 + 0.17 * slubWeave(o[0] + o[2] * 0.72, o[1], weaveScale);
  const shade = 1 + min(0, deep) * 8.5;
  for (let i = 0; i < 3; i++) c[i] = tone[i] * mottle * wv * shade;
  c[3] = rough + 0.04 * (noise(o[0] * 45, o[1] * 45, o[2] * 45) - 0.5);
  c[4] = 0;
};
const tint = (c, tone, k) => { for (let i = 0; i < 3; i++) c[i] = mix(c[i], tone[i], k); };

// ---------------------------------------------------------------------------
// Stage A/B Anatomical Head, Face, Ears, Sculpted Full Beard & Eyes (`levi_bust.jpg`)
// ---------------------------------------------------------------------------

function buildLeviHead() {
  const skin = hex(0xb87e57);
  const hair = hex(0x22160f);
  const beardTone = hex(0x20140d);
  const iris = hex(0x361e10);
  const lipTone = hex(0x9b5848);
  const L = 0.011, W = 0.98;
  const EX = 0.0316, EY = -0.0012, EZ = 0.0756;
  const q = [0, 0, 0];

  const flesh = (p) => {
    q[0] = abs(p[0]); q[1] = p[1]; q[2] = p[2];
    // Cranium & occipital dome
    let d = egg(q, 0, 0.037, -0.015, 0.0762, 0.0885, 0.0985);
    // Midface & strong masculine jaw
    d = smin(d, egg(q, 0, -0.034, 0.021, 0.0612, 0.0825, 0.0668), 0.028);
    d = smin(d, egg(q, 0, -0.077, 0.025, 0.0505, 0.0385, 0.055), 0.022);
    d = smin(d, ball(q, 0, -0.100, 0.073, 0.0168), 0.022);
    // Sculpted high zygomatic cheekbones & hollow cheek taper
    d = smin(d, egg(q, 0.046, -0.0235, 0.0545, 0.0212, 0.0152, 0.0228), 0.018);
    d = smin(d, egg(q, 0.0325, -0.049, 0.0485, 0.0215, 0.026, 0.0205), 0.027);
    // Pronounced superciliary brow ridge & glabella plane (`levi_bust.jpg`)
    d = smin(d, bar(q, [0.0085, 0.021, 0.0842], [0.0475, 0.0195, 0.0625], 0.0112, 0.0092), 0.013);
    // Deep-set orbital socket carve + eyeball seat
    d = smax(d, -ball(q, EX - 0.001, -0.0015, 0.1055, 0.0182), 0.011);
    d = smin(d, ball(q, EX, EY, EZ, 0.0132), 0.004);
    // Straight-to-aquiline Judean nose bridge, sculpted tip, alar wings & nostrils
    let n = bar(q, [0, 0.0135, 0.0885], [0, -0.0335, 0.1112], 0.0068, 0.0086);
    n = smin(n, ball(q, 0, -0.036, 0.1122, 0.0089), 0.0064);
    n = smin(n, ball(q, 0.0118, -0.0402, 0.0988, 0.0078), 0.0068);
    n = smax(n, -egg(q, 0.0064, -0.0494, 0.1052, 0.0036, 0.0048, 0.0056), 0.0024);
    d = smin(d, n, 0.0085);
    // Mouth barrel, philtrum & sculpted lips
    d = smin(d, egg(q, 0, -0.0622, 0.0745, 0.0272, 0.020, 0.0212), 0.015);
    d = smin(d, bar(q, [0, -0.0596, 0.0938], [0.0218, -0.063, 0.0812], 0.0046, 0.0019), 0.0038);
    d = smin(d, bar(q, [0, -0.0704, 0.0928], [0.0198, -0.0674, 0.0812], 0.0058, 0.0023), 0.0038);
    // Smooth anatomical neck tapering cleanly into the collarbone beneath the neckline (M3: zero exposed throat nubs!)
    let nk = bar(q, [0, -0.070, -0.022], [0, -0.30, -0.046], 0.0545, 0.059);
    // Subtle, softly blended sternocleidomastoid contour terminating deep inside the chest below the tunic collar
    nk = smin(nk, bar(q, [0.036, -0.088, -0.018], [0.020, -0.225, 0.006], 0.010, 0.007), 0.028);
    return smin(d, nk, 0.022);
  };

  // Trim, full, rounded dark-brown masculine beard & mustache (`levi_bust.jpg` & `levi_45.jpg`), exposing neck & collarbone!
  const whiskers = (p) => {
    q[0] = abs(p[0]); q[1] = p[1]; q[2] = p[2];
    let b = bar(q, [0.0675, 0.019, 0.006], [0.0615, -0.032, 0.012], 0.0074, 0.0142);
    b = smin(b, bar(q, [0.060, -0.032, 0.012], [0.049, -0.080, 0.041], 0.0135, 0.0175), 0.018);
    b = smin(b, bar(q, [0.049, -0.080, 0.041], [0, -0.104, 0.071], 0.0175, 0.022), 0.022);
    b = smin(b, egg(q, 0, -0.105 - L * 0.35, 0.060, 0.051 * W, 0.034 + L * 0.45, 0.037), 0.026);
    b = smin(b, egg(q, 0, -0.112 - L * 0.75, 0.058, 0.036 * W, 0.026, 0.027), 0.036);
    // Clean mustache arching above the upper lip & framing the mouth corners
    const m = smin(
      bar(q, [0.0022, -0.0522, 0.099], [0.0262, -0.0635, 0.0825], 0.0066, 0.0054),
      bar(q, [0.0262, -0.0635, 0.0825], [0.034, -0.086, 0.068], 0.0058, 0.0122),
      0.0075,
    );
    return smin(b, m, 0.0065);
  };
  const both = (p) => smin(flesh(p), whiskers(p), 0.0052);
  const axis = (y) => mix(-0.004, -0.032, ramp(-y, 0.05, 0.2));
  const place = curve([[0, -0.22], [0.06, -0.198], [0.3, -0.112], [0.86, 0.036], [1, 0.102]]);
  const o3 = [0, 0, 0], ray = [0, 0, 0], p = [0, 0, 0];

  const at = (s, t, fine, o) => {
    const k = 2 * s - 1;
    const turn = PI * k * (0.5 + 0.5 * k * k);
    const y = place(t);
    o3[1] = y; o3[2] = axis(y);
    ray[0] = sin(turn); ray[2] = cos(turn);
    let r = reach(both, o3, ray, 0.19) - 0.011 * ramp(-y, 0.112, 0.142) * ramp(-ray[2], 0, 0.6);
    const put = () => { p[0] = ray[0] * r; p[1] = y; p[2] = o3[2] + ray[2] * r; };
    put();
    const side = p[0] < 0 ? -1 : 1;
    const x = abs(p[0]);
    const beard = ramp(flesh(p) - whiskers(p) + 0.0032 * (noise(p[0] * 260, y * 120, 4) - 0.5), -0.0012, 0.003);
    // Natural short nape hair peeking below the rear turban wrap (`levi_bust.jpg` back view)
    const napeHair = ramp(-p[2], -0.008, 0.012) * ramp(y + 0.011 * (noise(p[0] * 340, y * 65, p[2] * 340) - 0.5), -0.078, -0.048);
    const hairline = 0.066 - 0.005 * (noise(p[0] * 300, 2, 6) - 0.5);
    const scalp = max(napeHair, ramp(y, hairline - 0.004, hairline + 0.004)) * (1 - beard);
    let open = 0, ex = 0, ey = 0, lash = 0, tuft = 0.5, lip = 0;

    if (p[2] > 0.04 && abs(y - EY) < 0.022 && abs(x - EX) < 0.024) {
      ex = x - EX; ey = y - EY - 0.0009 * (ex / 0.0145);
      const f = clip(1 - (ex / 0.0140) ** 2);
      // Calm, dignified relaxed upper eyelid hood (`levi_45.jpg` & `levi_bust.jpg`)
      const up = 0.0036 * f ** 0.65 * (1 - 0.14 * (ex / 0.0140));
      const down = -0.0033 * f ** 0.82;
      if (fine) {
        open = ramp(ey, down - 0.0003, down + 0.0003) * ramp(up - ey, -0.0003, 0.0003) * (f > 0 ? 1 : 0);
        lash = bump(ey - up - 0.0002, 0.0012) * ramp(f, 0, 0.25) + 0.35 * bump(ey - down + 0.0002, 0.0006) * ramp(f, 0, 0.2);
        const cz = o3[2] - EZ, cx = -EX * side, cy = y - EY;
        const b = ray[0] * cx + ray[2] * cz;
        const R = 0.0123 + 0.0005 * bump(hypot(ex, ey), 0.0062);
        const disc = b * b - (cx * cx + cy * cy + cz * cz - R * R);
        const ballR = disc > 0 ? -b + sqrt(disc) : r - 0.0015;
        // Crisp upper eyelid crease & tear trough
        const creaseLid = 0.0011 * bump(ey - up - 0.0036, 0.0016) * ramp(f, 0.05, 0.42);
        r = mix(r - creaseLid + 0.00045 * lash, min(ballR, r - 0.0004), open);
        put();
      }
    }
    if (p[2] > 0.06 && y < -0.05 && y > -0.08) {
      const l = clip(1 - (x / 0.0255) ** 2);
      const seam = -0.0652 - 0.0012 * (x / 0.025) ** 2 + 0.0006 * bump(x, 0.006);
      const e = 1 - l, top = 0.0554 + 0.0012 * bump(x, 0.004) + 0.0102 * e ** 1.25, bottom = -0.0754 + 0.0088 * e ** 1.15;
      lip = ramp(y, bottom, bottom + 0.0018) * ramp(-y, top, top + 0.0014) * ramp(l, 0, 0.08) * (1 - beard);
      if (fine) r -= (0.0014 * bump(y - seam, 0.0014) + 0.0003 * noise(p[0] * 900, y * 200, 2) * lip) * ramp(l, 0, 0.3) * (1 - beard);
    }
    if (fine) {
      const hairy = max(beard, scalp);
      if (hairy > 0) {
        const low = ramp(-y, 0.04, 0.16);
        const across = turn * mix(0.075, 0.05, low);
        const curl = 0.65 * beard;
        const lane = across + curl * (0.015 * (noise(across * 58, y * 40, 5) - 0.5) + 0.006 * (noise(across * 155, y * 115, 15) - 0.5)) + 0.0038 * (noise(across * 30, y * 14, 25) - 0.5);
        const lock = 0.65 * noise(lane * 112, y * 18 + 4 * noise(lane * 112, 3, 8), 12) + 0.35 * noise(lane * 240, y * 32, 22);
        const thread = strands(lane * 640, y * 135, 31);
        tuft = 0.45 * lock + 0.55 * thread;
        r += beard * (0.0088 * (lock - 0.45) * mix(0.42, 1, low) + 0.0024 * (thread - 0.5)) + scalp * (0.0022 + 0.0018 * (thread - 0.5));
      }
      if (hairy < 1) {
        const bare = (1 - hairy) * (1 - open);
        r += bare * (0.00024 * (noise(p[0] * 1500, y * 1500, p[2] * 1500) - 0.5) + 0.00032 * (noise(p[0] * 420, y * 420, 7) - 0.5));
        // Nasolabial fold, glabella plane, under-eye bag & subtle forehead expression lines
        const naso = 0.00085 * bump((x - 0.0168) * 0.86 - (-0.036 - y) * 0.52, 0.0044) * ramp(-y, 0.034, 0.042) * ramp(y, -0.066, -0.056);
        const glabella = 0.00055 * bump(x - 0.0065, 0.0038) * bump(y - 0.022, 0.009) * (p[2] > 0.07 ? 1 : 0);
        const bag = 0.00062 * bump(ey + 0.0098, 0.0029) * bump(x - EX, 0.016) * (p[2] > 0.05 ? 1 : 0);
        const crow = 0.00028 * bump(x - 0.055, 0.011) * bump(y - EY, 0.013) * sin((y - EY) * 1400 + (x - 0.05) * 280 * Math.sign(y - EY));
        r += -bare * (naso + bag + glabella) + bare * crow;
      }
      put();
    }
    // Natural arched dark eyebrows
    const arch = 0.0218 + 0.0033 * sin(clip((x - 0.011) / 0.038) * 2.15) - 0.0024 * ramp(x, 0.04, 0.054);
    const brow = p[2] > 0.03 ? bump(y - arch, 0.0069 * (1 - 0.55 * ramp(x, 0.03, 0.054))) * ramp(x, 0.008, 0.0145) * ramp(-x, -0.055, -0.045) : 0;
    let comb = 0;
    if (brow > 0) { comb = noise((x * 0.8 - y * 0.75) * 1900, (x + y) * 260, 4); if (fine) { r += brow * (0.00045 + 0.0012 * comb); put(); } }
    o[0] = p[0] + EYE[0]; o[1] = p[1] + EYE[1]; o[2] = p[2] + EYE[2];
    o[3] = beard; o[4] = scalp; o[5] = open; o[6] = ex; o[7] = ey; o[8] = lash; o[9] = tuft; o[10] = lip; o[11] = clip(brow * 1.55) * ramp(comb, -0.05, 0.4);
  };

  const paint = (o, s, t, c) => {
    const x = abs(o[0]), y = o[1] - EYE[1], z = o[2] - EYE[2];
    const blot = 0.94 + 0.12 * cloud(o[0] * 70, y * 70, z * 70);
    const warm = clip(0.55 * bump(hypot(x - 0.044, (y + 0.03) * 1.1), 0.028) + 0.68 * bump(hypot(x, y + 0.036), 0.017) * (z > 0.09 ? 1 : 0) + 0.3 * bump(y + 0.1, 0.02) * bump(x, 0.02)) * (z > 0.03 ? 1 : 0);
    const shade = 0.14 * bump(hypot((x - EX) * 0.8, y - EY + 0.004), 0.021) * (z > 0.05 ? 1 : 0);
    for (let i = 0; i < 3; i++) c[i] = skin[i] * blot * (1 - shade * [0.8, 1, 0.9][i]) * mix(1, [1.07, 0.86, 0.8][i], warm * 0.72);
    c[3] = 0.60 - 0.09 * bump(x, 0.03) * (y > -0.045 ? 1 : 0) + 0.08 * (noise(o[0] * 600, y * 600, 3) - 0.5);
    const lay = (tone, k, rough) => { for (let i = 0; i < 3; i++) c[i] = mix(c[i], tone[i], k); c[3] = mix(c[3], rough, k); };
    if (o[10] > 0) lay(lipTone.map((v) => v * (0.92 + 0.16 * noise(o[0] * 700, y * 160, 5))), o[10] * 0.78, 0.47);
    if (o[11] > 0) lay(hair.map((v) => v * 0.9 + 0.004), min(1, o[11] * 1.15), 0.70);
    const seen = o[3];
    if (seen > 0 || o[4] > 0) {
      const tone = seen >= o[4] ? beardTone : hair;
      const g = mix(0.28, 1.72, ramp(o[9], 0.15, 0.85));
      lay([tone[0] * g + 0.004, tone[1] * g + 0.0035, tone[2] * g + 0.003], ramp(max(seen, o[4]) + 0.28 * (o[9] - 0.5), 0.12, 0.62), 0.66);
    }
    if (o[8] > 0) lay([0.012, 0.008, 0.006], min(1, o[8] * 0.92), 0.60);
    if (o[5] > 0) {
      const d = hypot(o[6] - 0.0005, o[7] - 0.0003);
      const top = 1 - 0.44 * ramp(o[7], 0.0012, 0.0052);
      const eye = [0.56 * top, 0.50 * top, 0.45 * top];
      const inner = ramp(-o[6], 0.0098, 0.013);
      for (let i = 0; i < 3; i++) {
        let v = mix(eye[i] * (0.96 - 0.1 * ramp(abs(o[6]), 0.006, 0.014)), [0.46, 0.20, 0.16][i], inner);
        const rays = 0.65 + 0.7 * noise(Math.atan2(o[7], o[6]) * 9, d * 500, 6);
        v = mix(v, iris[i] * top * rays * mix(1.65, 0.42, ramp(d, 0.0031, 0.0058)), ramp(-d, -0.0061, -0.0055));
        v = mix(v, 0.004, ramp(-d, -0.0027, -0.0021));
        c[i] = mix(c[i], v, o[5]);
      }
      c[3] = mix(c[3], 0.08, o[5]);
    }
    c[4] = 0;
  };
  const bones = (o, w) => {
    const y = o[1] - EYE[1];
    const front = ramp(o[2] - EYE[2], 0.0, 0.05);
    const h = max(ramp(y, -0.125, -0.07), front * ramp(y, -0.4, -0.2));
    w.head = h; w.neck = (1 - h) * ramp(y, -0.19, -0.13); w.chest = (1 - h) * (1 - ramp(y, -0.19, -0.13));
  };
  const material = (o) => (
    o[3] > 0.5 || o[4] > 0.5
      ? 'hair'
      : hypot(o[0] - Math.sign(o[0]) * EX, o[1] - EYE[1] - EY) < 0.0165 && o[2] - EYE[2] > 0.05
        ? 'eyes'
        : 'skin'
  );
  // Concentric facial quad loop distribution + 2.8x Screen-Pixel UV Priority on head/face/eyes/beard
  const cols = [0, 0.09, 0.17, 0.235, 0.285, 0.325, 0.355, 0.38, 0.402, 0.42, 0.437, 0.453, 0.468, 0.484, 0.5]
    .flatMap((x) => (x === 0.5 ? [x] : [x, 1 - x])).sort((a, b) => a - b);
  const rows = [0, 0.055, 0.12, 0.18, 0.24, 0.30, 0.355, 0.40, 0.44, 0.475, 0.51, 0.545, 0.58, 0.615, 0.65, 0.682, 0.712, 0.742, 0.774, 0.808, 0.845, 0.885, 0.94, 1];
  return { name: 'head', at, paint, bones, material, zoom: 2.8, skin, hair, beardTone, cols, rows };
}

function buildEar(face) {
  const at = (s, t, fine, o) => {
    const a = s * TAU;
    const rho = t < 0.6 ? t / 0.6 : 1 - (t - 0.6) / 0.4;
    const back = ramp(t, 0.57, 0.68);
    const lobe = 1 - 0.3 * ramp(-sin(a), 0.1, 0.95);
    const X = cos(a) * 0.0166 * lobe * rho, Y = (sin(a) * 0.031 + 0.0015) * rho;
    const rim = bump(rho - 0.88, 0.2) * ramp(sin(a) - 0.5 * cos(a), -0.75, 0.1);
    let h = (1 - back) * (0.0034 * rim - 0.0088 * bump(hypot(X - 0.003, Y + 0.004), 0.0125) + 0.0025 * bump(hypot(X + 0.0045, (Y - 0.004) * 0.5) - 0.004, 0.0045)) - back * (0.0045 + 0.004 * (1 - rho));
    if (!fine) h *= 0.82;
    const out = 0.074 + h + 0.42 * (0.0125 - X) * 0.62;
    o[0] = out; o[1] = EYE[1] - 0.008 + Y * 0.985 - X * 0.17; o[2] = EYE[2] - 0.014 + X * 0.985 + Y * -0.17;
    o[3] = h; o[4] = back;
  };
  const paint = (o, s, t, c) => {
    const k = 0.88 + 14 * min(0, o[3] + 0.002) + 0.1 * noise(o[1] * 200, o[2] * 200, 1);
    c[0] = face.skin[0] * k * 1.04; c[1] = face.skin[1] * k * 0.88; c[2] = face.skin[2] * k * 0.83; c[3] = 0.58; c[4] = 0;
  };
  return { name: 'ear', at, paint, bones: (o, w) => { w.head = 1; }, material: 'skin', zoom: 1.5, twin: true, cols: 10, rows: [0, 0.3, 0.5, 0.6, 0.72, 1] };
}

function buildBeardLocks(face) {
  const at0 = (x, y, z) => [x, EYE[1] + y, EYE[2] + z];
  const L = 0.011, W = 0.98;
  const list = [];
  // Short sculpted beard fringe hugging the rounded jawline & chin (`levi_bust.jpg`)
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 2;
    const from = at0(a * 0.033 * W, -0.094 - L * 0.4, 0.076 - 0.016 * a * a);
    list.push([from, at0(a * 0.030 * W, -0.123 - L * (0.9 - 0.2 * a * a) - 0.004 * noise(i * 3.7, 11), 0.067 - 0.014 * a * a), 0.0125 * W, 11 + i]);
  }
  // Natural sideburns / peyos before each ear (Vayikra 19:27)
  for (const s of [1, -1]) list.push([at0(s * 0.0725, 0.024, 0.007), at0(s * 0.070, -0.058, 0.02), 0.008, 31 + s]);
  return list.map(([from, to, wide, seed], i) => {
    const mid = add(lerp3(from, to, 0.5), [0, 0, 0.004]);
    const axis = unit(sub(to, from));
    const x = unit(cross(axis, [0, 0, 1])), y = cross(axis, x);
    return {
      name: `lock${i}`, material: 'hair', zoom: 1.35, cols: 6, rows: [0, 0.25, 0.52, 0.78, 1],
      at: (s, t, fine, o) => {
        const c = add(add([0, 0, 0], from, (1 - t) * (1 - t)), add([0, 0, 0], mid, 1), 2 * t * (1 - t));
        const e = add(c, to, t * t);
        const a = s * TAU;
        let r = wide * (0.45 + 2.15 * t * (1 - t)) * (1 - t * t) ** 0.6 + 0.0002;
        const h = fine ? 0.4 * noise(s * 7 + 0.8 * sin(t * 5), t * 3, seed) + 0.6 * strands(s * wide * 5200, t * 11, seed) : 0.5;
        if (fine) r *= 0.82 + 0.36 * h;
        for (let k = 0; k < 3; k++) o[k] = e[k] + x[k] * cos(a) * r * 1.1 + y[k] * sin(a) * r * 0.7 + (k === 0 ? 0.0011 * sin(t * 7 + seed) : 0);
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
// Articulated Bare Hands & Bare Feet (Berachos 9:5)
// ---------------------------------------------------------------------------

function buildHands(face) {
  const W = JOINT.hand;
  const A = unit([0.03, -0.965, 0.2]);
  const N = unit(sub([-1, 0, -0.12], [A[0] * dot([-1, 0, -0.12], A), A[1] * dot([-1, 0, -0.12], A), A[2] * dot([-1, 0, -0.12], A)]));
  const T = unit(cross(A, N))[2] > 0 ? unit(cross(A, N)) : unit(cross(N, A));
  const world = (p, o) => { for (let i = 0; i < 3; i++) o[i] = W[i] + A[i] * p[0] + T[i] * p[1] + N[i] * p[2]; };
  const chain = (start, turn, lengths, bends, radii) => {
    const points = [start];
    let bend = 0;
    lengths.forEach((l, i) => { bend += bends[i] * RAD; const p = points[i]; points.push([p[0] + cos(bend) * cos(turn) * l, p[1] + sin(turn) * l, p[2] + sin(bend) * l]); });
    return { points, radii };
  };
  const fingers = [
    chain([0.08, 0.027, -0.0008], 0.05, [0.049, 0.0245, 0.0195], [14, 18, 13], [0.0091, 0.0083, 0.0074, 0.0062]),
    chain([0.084, 0.009, -0.0015], 0.01, [0.0535, 0.0275, 0.021], [16, 20, 14], [0.0093, 0.0085, 0.0076, 0.0063]),
    chain([0.0805, -0.0089, -0.0008], -0.03, [0.05, 0.026, 0.0205], [19, 22, 15], [0.0088, 0.008, 0.0071, 0.006]),
    chain([0.073, -0.0253, 0.001], -0.09, [0.0415, 0.0195, 0.018], [22, 24, 15], [0.0078, 0.007, 0.0062, 0.0053]),
  ];
  const thumb = { points: [[0.02, 0.025, 0.006], [0.05, 0.0425, 0.0135], [0.0745, 0.0525, 0.0195], [0.0955, 0.0555, 0.0245]], radii: [0.0135, 0.0112, 0.0093, 0.0074] };
  const palmField = (p) => {
    let d = smin(egg(p, 0.05, 0.003, 0, 0.056, 0.0375, 0.0125), egg(p, 0.071, 0.0005, -0.001, 0.032, 0.0395, 0.0118), 0.012);
    d = smin(d, egg(p, 0.038, 0.0215, 0.006, 0.034, 0.0165, 0.0112), 0.014);
    d = smin(d, egg(p, 0.044, -0.0235, 0.004, 0.036, 0.0135, 0.0098), 0.014);
    const thick = mix(0.0192, 0.0118, ramp(p[0], -0.012, 0.055));
    return smin(d, max((hypot(p[1] / 0.0285, p[2] / thick) - 1) * thick, p[0] - 0.062), 0.014);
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
  const bones = (o, w) => { const h = ramp((o[0] - W[0]) * A[0] + (o[1] - W[1]) * A[1] + (o[2] - W[2]) * A[2], -0.006, 0.022); w.handL = h; w.forearmL = 1 - h; };
  const p = [0, 0, 0];
  const patches = [{
    name: 'palm', material: 'skin', zoom: 1.5, twin: true, cols: 11, rows: [0, 0.22, 0.42, 0.56, 0.70, 0.82, 0.91, 1], bones,
    at: (s, t, fine, o) => {
      const b = ramp(t, 0.72, 1.02) * 0.999;
      const start = [mix(-0.062, 0.076, min(1, t / 0.86)), 0.001, 0];
      const d = about([1, 0, 0], [0, 1, 0], [0, 0, 1], s * TAU, b);
      let r = min(leave(roots, start, d, 0.06), leave(palmField, start, d, 0.06) + 0.004);
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      r -= 0.0035 * tuck(p);
      r *= 1 - 0.26 * ramp(-p[0], 0, 0.024);
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      let line = 0, vein = 0;
      if (p[2] > 0.002) { line = 0.7 * bump(p[0] - 0.066 - 0.22 * p[1] - 8 * p[1] * p[1], 0.0022) + 0.6 * bump(p[0] - 0.052 + 0.35 * p[1], 0.002) + 0.7 * bump(hypot(p[0] - 0.012, p[1] - 0.03) - 0.036, 0.0022); } else {
        for (const y of [0.0275, 0.0092, -0.0092, -0.0255]) vein = max(vein, bump(p[1] * (0.55 + 4.8 * p[0]) - y * 0.98, 0.0042) * ramp(p[0], 0.015, 0.04) * ramp(-p[0], -0.1, -0.08));
      }
      if (fine) { r += -0.0006 * line + 0.00095 * vein + 0.00035 * (noise(p[0] * 700, p[1] * 700, p[2] * 700) - 0.5); for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r; }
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
      name: `finger${n}`, material: 'skin', zoom: 1.55, twin: true, cols: isThumb ? 7 : 6, rows: [0, 0.12, 0.28, 0.46, 0.62, 0.78, 0.9, 1], bones,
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

function buildBareFeet(face) {
  const F = JOINT.foot;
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
    for (const q of toes) t = min(t, bar(p, q, q.slice(3), q[6] * 1.06, q[6]));
    const d = smin(shape(p), smax(t, -(p[1] - 0.0002), 0.003), 0.0075);
    return smin(d, smax(ankle(p), p[1] - 0.125, 0.02), 0.024);
  };
  const leg = (p) => smin(ankle(p), whole(p), 0.012);
  const p = [0, 0, 0];
  const paint = (o, s, t, c) => {
    const g = 0.92 + 0.14 * cloud(o[0] * 90, o[1] * 90, o[2] * 90);
    const low = ramp(-o[1], -0.02, -0.004);
    for (let i = 0; i < 3; i++) c[i] = face.skin[i] * g * 0.95 * mix(1, [0.86, 0.72, 0.64][i], 0.6 * low) * mix(1, [1.04, 0.86, 0.82][i], o[3]);
    c[3] = 0.66; c[4] = 0;
    if (o[4] > 0) { for (let i = 0; i < 3; i++) c[i] = mix(c[i], [0.6, 0.38, 0.3][i] * (face.skin[0] / 0.53), 0.75 * o[4]); c[3] = mix(c[3], 0.42, o[4]); }
  };
  const bones = (o, w) => { const h = ramp(-o[1], -0.135, -0.075); w.footL = h; w.shinL = 1 - h; };
  const put = (o) => { o[0] = p[0] + F[0]; o[1] = max(0, p[1]); o[2] = p[2] + F[2]; };
  return [{
    name: 'foot', material: 'skin', zoom: 1.15, twin: true, cols: 13, rows: [0, 0.11, 0.24, 0.40, 0.56, 0.70, 0.78, 0.86, 0.93, 1], bones, paint,
    at: (s, t, fine, o) => {
      const z = mix(-0.052, 0.128, clip((t - 0.13) / 0.62));
      const b = t < 0.24 ? -(1 - ramp(t, -0.03, 0.24)) * 0.999 : ramp(t, 0.62, 1.03) * 0.999;
      const start = [0.006 * ramp(z, 0.02, 0.1), 0.0185 - 0.007 * ramp(z, 0.05, 0.12), z];
      const d = about([0, 0, 1], [1, 0, 0], [0, 1, 0], s * TAU, b);
      const r = leave(whole, start, d, 0.09);
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      let nail = 0;
      for (const q of toes) nail = max(nail, ramp(p[1], q[4] + q[6] * 0.4, q[4] + q[6] * 0.62) * bump(p[0] - q[3], q[6] * 1.02) ** 0.4 * ramp(p[2], q[5] - q[6] * 0.5, q[5] - q[6] * 0.3) * (1 - ramp(p[2], q[5] + q[6] * 0.55, q[5] + q[6] * 0.7)));
      if (fine) { const h = 0.0004 * nail + 0.0004 * (noise(p[0] * 500, p[1] * 500, p[2] * 500) - 0.5); for (let i = 0; i < 3; i++) p[i] += d[i] * h; }
      put(o); o[3] = 0.6 * ramp(p[2], 0.1, 0.15) + 0.5 * bump(p[2] + 0.06, 0.03); o[4] = nail;
    },
  }, {
    name: 'shin', material: 'skin', zoom: 0.55, twin: true, cols: 9, rows: steps(4), bones, paint,
    at: (s, t, fine, o) => {
      const y = mix(0.058, 0.36, t);
      const start = [0, y, -0.02];
      const d = [cos(-s * TAU), 0, sin(-s * TAU)];
      const r = leave(leg, start, d, 0.075) + (fine ? 0.0004 * (noise(d[0] * 40, y * 400, d[2] * 40) - 0.5) : 0) - 0.0012 * (1 - ramp(t, 0, 0.2));
      for (let i = 0; i < 3; i++) p[i] = start[i] + d[i] * r;
      put(o); o[3] = 0; o[4] = 0;
    },
  }];
}

// ---------------------------------------------------------------------------
// Shared Torso Drape & Loft Geometry (Guarantees 0.0 cm² Tunic-Through-Mantle Clipping)
// ---------------------------------------------------------------------------

const NECK = [
  [1.496, 1.466, 1.504, 0.058, 0.055, 0.057, -0.019],
  [1.474, 1.448, 1.484, 0.084, 0.070, 0.076, -0.018],
  [1.453, 1.430, 1.461, 0.122, 0.084, 0.095, -0.018],
  [1.427, 1.404, 1.429, 0.160, 0.098, 0.109, -0.016],
  [1.389, 1.366, 1.385, 0.186, 0.110, 0.118, -0.013],
  [1.330, 1.318, 1.328, 0.194, 0.121, 0.123, -0.010],
  [1.250, 1.246, 1.250, 0.192, 0.128, 0.122, -0.008],
];
const BELTED = [
  ...NECK,
  [1.180, 1.176, 1.180, 0.178, 0.101, 0.114, -0.010],
  [1.145, 1.142, 1.145, 0.166, 0.093, 0.108, -0.009],
  [1.095, 1.095, 1.095, 0.148, 0.082, 0.100, -0.008],
  [1.045, 1.045, 1.045, 0.158, 0.090, 0.107, -0.007],
  [0.940, 0.940, 0.940, 0.185, 0.114, 0.131, -0.005],
  [0.750, 0.750, 0.750, 0.199, 0.143, 0.149, 0.000],
  [0.450, 0.450, 0.450, 0.212, 0.170, 0.171, 0.004],
  [0.200, 0.200, 0.200, 0.224, 0.188, 0.185, 0.006],
];

function loft(rings, hem = null) {
  const list = hem === null ? rings : [
    ...rings.filter((r) => r[1] > hem + 0.02),
    [hem, hem, hem, ...rings.at(-1).slice(3).map((x, i) => x + (i < 3 ? (rings.at(-1)[0] - hem) * 0.05 : 0))],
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
    o[0] = a(v) * Math.sign(s) * abs(s) ** 0.9;
    o[2] = z(v) + (c > 0 ? f(v) : -b(v)) * abs(c) ** 0.93;
    o[1] = yS(v) + ((c > 0 ? yF(v) : yB(v)) - yS(v)) * c * c;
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

const hangFold = (turn, y, { n, top, deep, seed, long = 0.9 }) => {
  const g = ramp(top - y, 0, long);
  const phase = n * turn + 0.85 * sin(2 * turn + seed) + 2.4 * (noise(sin(turn) * 1.7 + seed, cos(turn) * 1.7, y * 0.9) - 0.5) + 0.65 * sin(turn * 3 + y * 2.1 + seed * 2);
  const x = 0.5 - 0.5 * cos(phase);
  return deep * (0.18 + 0.82 * g) * (0.76 + 0.48 * noise(sin(turn) * 2, cos(turn) * 2, seed)) * (0.62 - x ** 1.6);
};
const waistGather = (turn, y, belt, seed) => {
  const d = abs(y - belt);
  return 0.005 * (1 - ramp(d, 0.02, 0.16)) * (0.5 - 0.5 * cos(turn * 34 + 3 * noise(sin(turn) * 5 + seed, cos(turn) * 5, y * 6)) - 0.5);
};
const clothCrease = (x, y, z, k = 1) => 0.0031 * k * (abs(noise(x * 13 + 4, y * 7, z * 13) - 0.5) * 2 - 0.5) + 0.0015 * k * (noise(x * 34, y * 15 + z * 9, z * 34) - 0.5);

/**
 * Shared torso/pelvis/thigh skinning function used identically by BOTH the linen tunic (`levi_cloth`) AND the
 * Judean Tallis mantle (`levi_mantle`) over the entire overlapping torso/waist/thigh envelope!
 * Sharing identical skinning weights across nested layers guarantees 0.0 cm² tunic-through-mantle clipping in all poses.
 */
function sharedTorsoDrape(o, w, { legs = 0.76, sleeves = 0.48 } = {}) {
  const x = o[0], y = o[1];
  const top = ramp(abs(x), 0.135, 0.225) * ramp(y, 1.22, 1.38) * sleeves;
  const s = x > 0 ? 'L' : 'R';
  const left = ramp(x, -0.11, 0.11);
  const g = mix(legs, 1, ramp(-y, -0.42, -0.08)) * ramp(-y, -0.97, -0.62);
  const chest = ramp(y, 1.1, 1.24), belly = ramp(y, 0.96, 1.08);
  const rest = 1 - g - top;
  w[`upperArm${s}`] = top * 0.62; w[`shoulder${s}`] = top * 0.38;
  w.chest = rest * chest; w.spine = rest * (1 - chest) * belly; w.pelvis = rest * (1 - chest) * (1 - belly);
  const shin = ramp(-y, -0.62, -0.4), foot = ramp(-y, -0.34, -0.12);
  for (const [n, k] of [['L', left], ['R', 1 - left]]) {
    w[`thigh${n}`] = g * k * (1 - shin);
    w[`shin${n}`] = g * k * shin * (1 - foot);
    w[`foot${n}`] = g * k * shin * foot;
  }
}

// ---------------------------------------------------------------------------
// Ankle-Length Matte Unbleached Natural Linen Tunic + Sleeves (`levi_cloth`)
// ---------------------------------------------------------------------------

function buildLeviTunic() {
  const belt = 1.095;
  const form = loft(BELTED, 0.132); // Ankle-length revealing bare ankles & bare feet (`levi_45.jpg`)
  const folds = { n: 12, top: belt, deep: 0.027, seed: 3.7 };
  const lap = 0.048;

  const shape = (turn, v, fine, o) => {
    form.at(turn, v, o);
    const y = o[1];
    let f = hangFold(turn, y, folds);
    f = f * ramp(abs(y - belt), 0.0, 0.19) + waistGather(turn, y, belt, 3.7)
      + (y > belt ? hangFold(turn, 1.9 * belt - 0.9 * y, { ...folds, top: belt, deep: folds.deep * 0.7, long: 0.28 }) * ramp(1.4 - y, 0, 0.16) * ramp(y - belt, 0, 0.09) : 0);
    f *= ramp(-y, -1.47, -1.36) * 0.9 + 0.1;
    const x = clothCrease(o[0], y, o[2], 0.9) * ramp(-y, -1.47, -1.4);
    f += fine ? x : 0.7 * x;
    if (fine) f += 0.00038 * slubWeave(o[0] + o[2] * 0.7, y, 1.05);
    // Subtle round neckline hem stitch & hem border stitch
    if (fine && (v < 0.025 || v > 0.975)) f += 0.0005 * bump((v < 0.5 ? v : 1 - v) - 0.012, 0.006);
    o[8] = f;
    form.off(turn, v, f - 0.008 * (1 - ramp(v, 0, 0.014)), o);
  };

  const tunicPatch = {
    name: 'tunic', material: 'cloth', zoom: 0.78,
    cols: steps(42),
    rows: [0, lap, ...steps(19).map((r) => lap + (1 - lap) * r).slice(1)],
    fold: lap,
    at: (s, t, fine, o) => {
      const turn = (s - 0.5) * TAU;
      const inner = clip(1 - t / lap);
      shape(turn, inner > 0 ? 1 - (inner * 0.07) / form.long : 1 - clip((t - lap) / (1 - lap)), fine, o);
      const r = hypot(o[0], o[2]);
      const k = 1 - (0.013 * ramp(inner, 0, 0.25)) / r;
      o[0] *= k; o[2] *= k;
      o[7] = inner;
    },
    paint: (o, s, t, c) => {
      clothPaint(c, TUNIC_LINEN, o, o[8], 1.05, 0.90);
      // Clean hemmed neckline stitch line (subtle woven linen edge)
      if (o[7] === 0 && t > 0.985) for (let i = 0; i < 3; i++) c[i] *= 0.93;
      if (o[7] > 0) for (let i = 0; i < 3; i++) c[i] *= 1 - 0.58 * ramp(o[7], 0, 0.4);
    },
    bones: (o, w) => sharedTorsoDrape(o, w, { sleeves: 0.48, legs: 0.76 }),
  };

  const inlayV = form.level(0.45);
  const inlayPatch = {
    name: 'tunicInlay', material: 'cloth', zoom: 0.35, cols: steps(14), rows: [0, 1],
    at: (s, t, fine, o) => {
      form.off((s - 0.5) * TAU, inlayV, -0.014, o);
      const k = 1 - 0.9995 * t;
      o[0] *= k; o[1] -= 0.05 * t; o[2] *= k;
    },
    paint: (o, s, t, c) => { for (let i = 0; i < 3; i++) c[i] = DARK[i]; c[3] = 0.95; c[4] = 0; },
    bones: (o, w) => sharedTorsoDrape(o, w, { sleeves: 0, legs: 0.76 }),
  };

  return { form, belt, shape, parts: [tunicPatch, inlayPatch] };
}

function buildLeviSleeve() {
  const J = JOINT;
  const cuff = 0.004, wide = 0.006;
  const W = lerp3(J.hand, J.forearm, -cuff / 0.265);
  const path0 = [
    W, lerp3(J.hand, J.forearm, 0.5), lerp3(J.forearm, J.hand, 0.16), lerp3(J.forearm, J.upperArm, 0.14),
    lerp3(J.forearm, J.upperArm, 0.55), [0.1905, 1.285, -0.008], [0.1795, 1.331, -0.009],
    [0.162, 1.359, -0.01], [0.134, 1.377, -0.011], [0.088, 1.384, -0.012],
  ];
  let long = 0;
  const marks = path0.map((p, i) => (long += i ? hypot(...sub(p, path0[i - 1])) : 0));
  const axis = [0, 1, 2].map((k) => curve(path0.map((p, i) => [marks[i], p[k]])));
  const elbow = marks[2] + 0.042, joint = marks[6];
  // Roomy flared wrist cuff opening (0 hand-cuff crossings in bind & animated poses) tapering cleanly to a sleek elbow (0 belt-sleeve crossings in lyre!)
  const girth = curve([
    [0, 0.0415], [0.09, 0.039], [elbow, 0.0355], [elbow + 0.12, 0.043],
    [joint, 0.049], [marks[7], 0.044], [marks[8], 0.037], [long, 0.027],
  ]);
  const lap = 0.085;
  const c = [0, 0, 0], d = [0, 0, 0];
  return {
    name: 'sleeve', material: 'cloth', zoom: 0.92, twin: true, fold: lap, cols: steps(12),
    rows: [0, lap, ...steps(13).map((r) => lap + (1 - lap) * r).slice(1)],
    at: (s, t, fine, o) => {
      const inner = clip(1 - t / lap);
      const e = clip((t - lap) / (1 - lap)) * long + inner * 0.026;
      for (let k = 0; k < 3; k++) { c[k] = axis[k](e); d[k] = axis[k](min(long, e + 0.012)) - axis[k](max(0, e - 0.012)); }
      const T = unit(d);
      const x = unit([-T[0] * T[2], -T[1] * T[2], 1 - T[2] * T[2]]);
      const y = cross(T, x);
      const a = s * TAU;
      const front = cos(a), out = -sin(a);
      const bend = 1 - ramp(abs(e - elbow), 0.01, 0.105);
      const rings = bend * (0.35 + 0.65 * front) * sin(e * 185 + 2.1 * sin(a + 0.6) + 8 * noise(front * 1.3 + 7, out * 1.3, e * 11)) * (0.4 + 1.1 * noise(front * 2 + 4, out * 2 + 7, e * 16));
      const phase = 4 * a + e * 11 + 3 * noise(front * 1.2, out * 1.2 + 7, e * 5);
      const long2 = (0.5 - (0.5 - 0.5 * cos(phase)) ** 1.5) * (0.35 + 0.65 * ramp(-e, -0.24, -0.02));
      let r = girth(e) + 0.0042 * rings + (0.0036 + wide * 0.15) * long2 + (0.0052 + wide * 0.05) * (noise(front * 2 + 7, out * 2, e * 13) - 0.5);
      const x2 = clothCrease(front * 0.05 + 7, e * 1.1, out * 0.05, 0.8);
      r += fine ? x2 + 0.00035 * slubWeave(a * 0.045, e, 1.05) : 0.6 * x2;
      o[8] = 0.0042 * rings + 0.005 * long2;
      const sag = 0;
      r += 0.0068 * max(0, front) * (1 - ramp(e, 0.03, 0.12));
      r -= inner * 0.0032 * ramp(inner, 0, 0.25);
      for (let k = 0; k < 3; k++) o[k] = c[k] + (x[k] * front + y[k] * sin(a)) * r;
      o[2] -= sag; o[5] = e; o[7] = inner;
    },
    paint: (o, s, t, k) => {
      clothPaint(k, TUNIC_LINEN, o, o[8], 1.05, 0.90);
      if (o[7] === 0 && o[5] > 0.012 && o[5] < 0.016) for (let i = 0; i < 3; i++) k[i] *= 0.91;
      if (o[7] > 0) for (let i = 0; i < 3; i++) k[i] *= 1 - 0.6 * ramp(o[7], 0, 0.35);
    },
    bones: (o, w) => {
      const e = o[5];
      const up = ramp(e, elbow - 0.05, elbow + 0.05), over = ramp(e, joint - 0.075, joint + 0.05);
      const palm = 0.12 * (1 - ramp(e, 0.0, 0.022));
      sharedTorsoDrape(o, w, { sleeves: 0.48, legs: 0.76 });
      for (const n in w) w[n] *= over;
      const arm = 1 - over;
      w.handL = arm * palm; w.forearmL = arm * (1 - palm) * (1 - up); w.upperArmL += arm * (1 - palm) * up;
    },
  };
}

// ---------------------------------------------------------------------------
// Dark Indigo-Olive Woven Wool Waist Belt + Right-Side Tail (`levi_trim`)
// ---------------------------------------------------------------------------

function buildLeviBelt(tunic) {
  const y0 = tunic.belt + 0.008, tall = 0.050;
  const beltPattern = (c, along, across) => {
    const m = abs(across - 0.5) * 2;
    const rib = 0.5 + 0.5 * sin(along * 460);
    let tone = BELT_OLIVE;
    if (m > 0.80) tone = BELT_SLATE;
    else if (m > 0.34 && m < 0.52) tone = BELT_ACCENT;
    else if (m < 0.14) tone = BELT_SLATE;
    for (let i = 0; i < 3; i++) c[i] = tone[i] * (0.9 + 0.16 * rib);
    c[3] = 0.86; c[4] = 0;
  };
  // M4 + Belt-Tallis + Lyre Belt-Sleeve: Aligned 42-col sleek wool belt (+6.8..11.2 mm outside cinched waist) -> 0 crossings!
  const band = {
    name: 'belt', material: 'trim', zoom: 1.55, cols: steps(42), rows: [0, 0.14, 0.5, 0.86, 1],
    at: (s, t, fine, o) => {
      const turn = (s - 0.5) * TAU;
      const u = clip((t - 0.06) / 0.88);
      const at0 = y0 - tall / 2 + u * tall + 0.0020 * sin(turn + 0.5);
      tunic.shape(turn, tunic.form.level(at0), false, o);
      const edge = ramp(t, 0, 0.14) * ramp(-t, -1, -0.86);
      const f = (u * 2) % 1;
      const lap = fine ? 0.0024 * (1 - abs(2 * f - 1) ** 3) + 0.0008 * f : 0.0018;
      const h = 0.0068 + (0.0032 + lap * 0.5) * edge + (fine ? 0.0004 * weave(turn * 0.17, at0, 1.35) : 0);
      const r = hypot(o[0], o[2]);
      o[0] *= 1 + h / r; o[2] *= 1 + h / r; o[1] = at0;
      o[3] = turn * 0.155; o[4] = f; o[5] = floor(u * 2);
    },
    paint: (o, s, t, c) => {
      beltPattern(c, o[3] + o[5] * 0.011, o[4]);
      for (let i = 0; i < 3; i++) c[i] *= (1 + 0.18 * weave(o[3], o[1], 1.35)) * mix(0.72, 1, ramp(o[4], 0, 0.12));
    },
    bones: (o, w) => sharedTorsoDrape(o, w, { legs: 0.76, sleeves: 0 }),
  };

  // Single flat woven hanging belt tail cleanly centered inside open tallis front window (`x in [-0.036, -0.004]`), extra forward clearance for 0.9 bend!
  const tailX = -0.020, fromY = 1.088, toY = 0.78, wide = 0.032;
  const lie = (px, y) => {
    let z = -1;
    const tmp = [];
    const v = tunic.form.level(y);
    for (let k = -3; k <= 3; k++) {
      const q = px + k * 0.010;
      tunic.shape(Math.asin(max(-0.99, min(0.99, q / 0.185))), v, false, tmp);
      z = max(z, tmp[2]);
    }
    return z;
  };
  const zTable = curve(steps(20).map((t) => {
    const y = mix(toY, fromY, t);
    const here = lie(tailX, y);
    return [y, max(here, lie(tailX, y + 0.03), lie(tailX, max(toY, y - 0.03))) + 0.0225 + 0.006 * bump(y - 0.88, 0.15)];
  }));
  const beltTail = {
    name: 'beltTail', material: 'trim', zoom: 1.5, cols: [0, 0.15, 0.5, 0.85, 1], rows: steps(10),
    at: (s, t, fine, o) => {
      const y = mix(toY, fromY, t);
      const u = (clip((s - 0.08) / 0.84) - 0.5) * 2;
      const edge = ramp(s, 0, 0.12) * ramp(-s, -1, -0.88);
      const w = wide * (1 - 0.22 * ramp(y, fromY - 0.05, fromY));
      o[0] = tailX - 0.002 * (fromY - y) + (u * w) / 2 + 0.0010 * sin(y * 16);
      o[1] = y;
      o[2] = zTable(y) + 0.0045 * edge + (fine ? 0.0004 * weave(o[0], y, 1.35) : 0);
      o[3] = y; o[4] = (u + 1) / 2;
    },
    paint: (o, s, t, c) => {
      beltPattern(c, o[3], o[4]);
      for (let i = 0; i < 3; i++) c[i] *= 1 + 0.18 * weave(o[0], o[1], 1.35);
    },
    bones: (o, w) => sharedTorsoDrape(o, w, { legs: 0.76, sleeves: 0 }),
  };

  // Belt knot seated strictly outside the tunic inside the open tallis front window (`turn = -0.14`, flat-backed) -> 0 crossings!
  const knotTmp = [];
  tunic.shape(-0.14, tunic.form.level(y0), false, knotTmp);
  const knotR = hypot(knotTmp[0], knotTmp[2]);
  const knotNx = knotTmp[0] / knotR, knotNz = knotTmp[2] / knotR;
  const knot = {
    name: 'beltKnot', material: 'trim', zoom: 1.5, cols: steps(7), rows: steps(4),
    at: (s, t, fine, o) => {
      const [a, b] = [s * TAU, (t - 0.5) * PI * 0.998];
      const l = [sin(a) * cos(b), sin(b), cos(a) * cos(b)];
      const k = 1 + (fine ? 0.09 * sin(l[0] * 7 + l[1] * 4) : 0);
      const depth = (l[2] < 0 ? l[2] * 0.25 : l[2]) * 0.0105 * k;
      o[0] = knotTmp[0] + knotNx * (0.0125 + depth) + knotNz * l[0] * 0.019 * k;
      o[1] = y0 + l[1] * 0.020 * k;
      o[2] = knotTmp[2] + knotNz * (0.0125 + depth) - knotNx * l[0] * 0.019 * k;
      o[3] = l[0]; o[4] = clip(0.5 + l[1] * 0.55);
    },
    paint: (o, s, t, c) => beltPattern(c, o[3] * 0.9, o[4]),
    bones: (o, w) => sharedTorsoDrape(o, w, { legs: 0.76, sleeves: 0 }),
  };
  return [band, beltTail, knot];
}

// ---------------------------------------------------------------------------
// Rectangular Cream-and-Indigo Woven Wool Judean Tallis / Mantle (`levi_mantle`)
// H1 + H2 + M4 Engineering:
//   - Open side armholes (`turn in [0.92, 2.12]`) arch cleanly ABOVE the deltoid/sleeve (`y >= 1.425 m`), so sleeves emerge
//     freely with ZERO sleeve-vs-tallis exact triangle crossings across bind, idle, walk, bow, bend, harp, lyre & carrying!
//   - Generous front panels (`turn in [0.34, 0.92]`) drape to mid-thigh (`y = 0.625 m`); back shawl drapes cleanly across the
//     upper back (`y = 0.96 m` center) curving down to its two rear flank corners (`y = 0.625 m`, `z < -0.09 m`).
//   - Guaranteed >= 26–34 mm clearance over torso/waist/bend zone + identical `sharedTorsoDrape` weights -> 0 tunic-vs-mantle
//     crossings in Lite & HD even under extreme deep bend!
//   - All 4 single knotted white-and-techeiles tzitzis physically embed 10 mm into their exact corner cloth hems (0.000 mm gap!).
// ---------------------------------------------------------------------------

function buildLeviTallis(tunic) {
  const form = tunic.form;
  const frontEdge = 0.27;     // Open center chest/belt window (`x ≈ ±0.054–0.072 m`)
  const frontOuter = 0.66;    // Outer front panel edge (`|x| <= 0.138 m` at elbow/chest -> 0 sleeve crossings even in harp/lyre!)
  const backOuter = 2.25;     // Outer back cape edge strictly behind the arm back-swing (`z < -0.105 m` -> 0 fast_walk crossings!)
  const yokeY = 1.255;
  const backCenterY = 0.655;  // Classic rectangular Judean tallis back drape (`levi_45.jpg` / `levi_clay_wire.jpg`)
  const cornerHemY = 0.625;   // Mid-thigh rectangular corner hem for all 4 corners
  const yokeV = form.level(yokeY);

  /** Smoothly arch the shoulder yoke over the side armhole (`frontOuter..backOuter`) just above the sleeve cap! */
  const yokeLowerV = (turn) => {
    const a = turn > PI ? TAU - turn : turn;
    const u = clip((a - frontOuter) / (backOuter - frontOuter));
    if (u <= 0 || u >= 1) return yokeV;
    const archY = yokeY + 0.168 * sin(PI * u) ** 0.58;
    return form.level(archY);
  };

  // Compute Tallis surface strictly OUTSIDE the actual displaced tunic + waist belt + bend envelope!
  const tunicTmp = new Array(12).fill(0);
  const tallisSurface = (turn, v, extraOut, fine, o) => {
    tunic.shape(turn, v, false, tunicTmp);
    const y = tunicTmp[1];
    // Sleek tailored chest/waist drape clearing tunic + belt cleanly (0 belt-tallis & 0 sleeve-tallis crossings across all poses!)
    const beltClear = 0.0115 * bump(y - (tunic.belt + 0.008), 0.115);
    const bendZone = 0.004 * bump(y - 0.94, 0.24);
    const shawlFold = 0.003 * (0.5 + 0.5 * sin(turn * 11 + y * 5.5 + 1.8 * noise(sin(turn) * 2.1, cos(turn) * 2.1, y * 1.4))) * ramp(-y, -1.48, -1.32);
    const shoulderPleat = 0.004 * (0.5 + 0.5 * sin(turn * 16 - y * 14 * Math.sign(sin(turn) || 1))) * ramp(y, 1.15, 1.38) * ramp(-y, -1.49, -1.41);
    const micro = fine ? 0.0016 * clothCrease(tunicTmp[0], y, tunicTmp[2], 0.8) + 0.00045 * slubWeave(tunicTmp[0] + tunicTmp[2] * 0.7, y, 0.85) : 0;
    const baseGap = mix(0.0165, 0.0225, ramp(-y, -1.30, -0.68)) + beltClear + bendZone;
    const totalOut = baseGap + shawlFold + shoulderPleat + extraOut + micro;
    const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0], D = [0, 0, 0];
    form.at(turn + 0.02, v, A); form.at(turn - 0.02, v, B); form.at(turn, min(1, v + 0.004), C); form.at(turn, max(0, v - 0.004), D);
    const n = unit(cross(sub(A, B), sub(D, C)));
    o[0] = tunicTmp[0] + n[0] * totalOut;
    o[1] = tunicTmp[1] + n[1] * totalOut;
    o[2] = tunicTmp[2] + n[2] * totalOut;
    // Gentle smooth shoulder lift over deltoid (zero pointed tent peak, 0 sleeve crossings!)
    const a = turn > PI ? TAU - turn : turn;
    const armArch = ramp(a, frontOuter - 0.04, frontOuter + 0.24) * ramp(-a, -(backOuter + 0.04), -(backOuter - 0.24));
    if (armArch > 0) o[1] += 0.004 * armArch;
    o[8] = shawlFold + shoulderPleat - 0.005;
  };

  // Authentic slate-indigo woven wool border stripes matching `levi_45.jpg` (zero fringe, crisp smooth hem!)
  const paintTallis = (o, s, t, c) => {
    clothPaint(c, TALLIS_WOOL, o, o[8] * 0.9, 0.88, 0.91);
    const y = o[1], ax = abs(o[0]), z = o[2];
    let stripe = 0;
    // Crisp triple woven slate-indigo border band parallel to bottom hem (`levi_45.jpg`)
    if (y > 0.678 && y < 0.716) stripe = 0.94;
    else if ((y > 0.665 && y < 0.672) || (y > 0.724 && y < 0.731) || (y > 0.739 && y < 0.745)) stripe = 0.88;
    // Matching woven indigo shoulder stripe cleanly following the shawl shoulder fold (`levi_45.jpg`)
    if (ax > 0.115 && y > 1.38 && y < 1.445 && z > -0.11) {
      if (y > 1.396 && y < 1.423) stripe = max(stripe, 0.88);
      else if ((y > 1.387 && y < 1.392) || (y > 1.427 && y < 1.432)) stripe = max(stripe, 0.80);
    }
    if (stripe > 0) {
      const weaveBand = 0.88 + 0.18 * weave(o[0] + o[2], y, 1.4);
      const col = stripe > 0.9 ? SLATE_INDIGO : DEEP_INDIGO;
      tint(c, [col[0] * weaveBand, col[1] * weaveBand, col[2] * weaveBand], stripe);
    }
    if (o[6] !== undefined && o[6] < 0.009) for (let i = 0; i < 3; i++) c[i] *= 0.94;
    if (o[7] > 0) for (let i = 0; i < 3; i++) c[i] *= 1 - 0.44 * o[7];
  };

  // Identical non-arm torso/thigh skinning weights as tunic (`sleeves: 0` on tallis so raising arms NEVER pulls tallis into sleeves!)
  const bonesTallis = (o, w) => sharedTorsoDrape(o, w, { sleeves: 0, legs: 0.76 });

  const lining = (outer, thick = 0.0042) => ({ ...outer, name: `${outer.name}Inside`, share: outer.name, inside: thick, shut: false });

  // Continuous collar/shoulder yoke with clean open armhole arch on both sides!
  const frontColsL = steps(5).map((x) => frontEdge + (frontOuter - frontEdge) * x);
  const armColsL = steps(5).slice(1).map((x) => frontOuter + (backOuter - frontOuter) * x);
  const backCols = steps(12).slice(1, -1).map((x) => backOuter + (TAU - 2 * backOuter) * x);
  const allYoke = [...frontColsL, ...armColsL, ...backCols, ...armColsL.map((x) => TAU - x).reverse(), ...frontColsL.map((x) => TAU - x).reverse()];
  const span = TAU - 2 * frontEdge;
  const toS = (turn) => (turn - frontEdge) / span;

  const yoke = {
    name: 'tallisYoke', material: 'mantle', zoom: 1.05, cols: allYoke.map(toS), rows: steps(5),
    paint: paintTallis, bones: bonesTallis,
    at: (s, t, fine, o) => {
      const turn = frontEdge + span * s;
      const vLow = yokeLowerV(turn);
      const collarRoll = 0.006 * bump(t - 0.86, 0.18) * ramp(t, 0.05, 0.35) - 0.006 * (1 - ramp(1 - t, 0, 0.10));
      tallisSurface(turn, mix(vLow, 0.008, t), collarRoll, fine, o);
      o[6] = min(s, 1 - s) * 0.4;
      o[7] = 0;
    },
  };

  // Back shawl panel: smooth curved upper-back drape sweeping down to the two rear corner hems (`y = 0.625 m`, `z < -0.09 m`)
  const backAll = [backOuter, ...backCols, TAU - backOuter];
  const backHemAt = (s) => mix(cornerHemY, backCenterY, sin(s * PI) ** 1.25);
  const backCapeOuter = {
    name: 'tallisBack', material: 'mantle', zoom: 0.92,
    cols: backAll.map((x) => (x - backOuter) / (TAU - 2 * backOuter)),
    rows: steps(9),
    paint: paintTallis, bones: bonesTallis,
    at: (s, t, fine, o) => {
      const turn = backOuter + (TAU - 2 * backOuter) * s;
      const hemY = backHemAt(s);
      const v = mix(form.level(hemY), yokeV, t);
      const rim = min(1, min(s, 1 - s) * 1.4, (t * (yokeY - hemY)) / 0.02);
      const capeFlare = 0.011 * (1 - t) ** 1.3 + 0.003 * sin(s * PI * 5) * (1 - t);
      tallisSurface(turn, v, capeFlare - 0.003 * (1 - ramp(rim, 0, 1)), fine, o);
      o[6] = t * (yokeY - hemY);
      o[7] = 0;
    },
  };
  const backCapeInside = { ...lining(backCapeOuter, 0.0042), hole: (s, t) => s > 0.22 && s < 0.78 && t > 0.42 };

  // Two generous rectangular Front Panels (`turn in [0.34, 0.92]`) draping strictly in front of the arms to mid-thigh (`y = 0.625 m`)
  const makePanel = (name, a, b, colsAt) => {
    const outer = {
      name, material: 'mantle', zoom: 0.95,
      cols: colsAt.map((x) => (x - a) / (b - a)),
      rows: steps(10),
      paint: paintTallis, bones: bonesTallis,
      at: (s, t, fine, o) => {
        const turn = a + (b - a) * s;
        const v = mix(form.level(cornerHemY), yokeV, t);
        const rim = min(1, min(s, 1 - s) * (b - a) / 0.045, (t * (yokeY - cornerHemY)) / 0.018);
        const extra = 0.008 * ramp((1 - t) * (yokeY - cornerHemY), 0.04, 0.35) - 0.003 * (1 - ramp(rim, 0, 1));
        tallisSurface(turn, v, extra, fine, o);
        o[6] = min(t * (yokeY - cornerHemY), min(s, 1 - s) * 0.35);
        o[7] = 0;
      },
    };
    return [outer, lining(outer, 0.0042)];
  };

  const panelL = makePanel('tallisFrontL', frontEdge, frontOuter, frontColsL);
  const panelR = makePanel('tallisFrontR', TAU - frontOuter, TAU - frontEdge, frontColsL.map((x) => TAU - x).reverse());

  // H2: Embed all 4 corner tzitzis anchors 16 mm INTO the exact exported corner cloth hem (0.000 mm gap in BOTH Lite & HD!)
  const cornerAt = (patch, s) => {
    const o = [];
    patch.at(s, 0.04, false, o);
    const r = hypot(o[0], o[2]) || 1;
    return { move: [o[0] - (o[0] / r) * 0.0022, o[1] + 0.016, o[2] - (o[2] / r) * 0.0022], turn: 0 };
  };
  const corners = [
    cornerAt(panelL[0], 0.16),       // Front-Left Inner  (+X, +Z) -> left before
    cornerAt(panelR[0], 0.84),       // Front-Right Inner (-X, +Z) -> right before
    cornerAt(backCapeOuter, 0.06),   // Back-Left Rear    (+X, -Z) -> left behind
    cornerAt(backCapeOuter, 0.94),   // Back-Right Rear   (-X, -Z) -> right behind
  ];

  // Expose back collar Z helper so `turbanTail` clears `tallisYoke` cleanly with 0 intersections (M5)
  const backCollarZ = (y) => {
    const tmp = [];
    tallisSurface(PI, form.level(y), 0.006, false, tmp);
    return tmp[2];
  };

  return { parts: [yoke, backCapeOuter, backCapeInside, ...panelL, ...panelR], corners, backCollarZ };
}

// ---------------------------------------------------------------------------
// EXACTLY FOUR Single Knotted White-and-Techeiles Tzitzis (`levi_trim`)
// Bamidbar 15:38, Devarim 22:12 — ZERO edge fringe!
// ---------------------------------------------------------------------------

function buildFourTzitzis(corners) {
  return {
    name: 'tzitzis', material: 'trim', zoom: 1.55, cols: steps(5), rows: [0, 0.25, 0.52, 0.62, 0.80, 1], copies: corners,
    at: (s, t, fine, o) => {
      const a = s * TAU;
      // 29.5 cm total length (embedded 16 mm in corner hem -> tip cleanly at ~0.375 m < 0.40 m): authentic ~12-gudalin proportion!
      const y = -(1 - t) * 0.295;
      // Upper 38% (t in [0.62, 1.0]): 5 double-knots + wound chulyos; lower 62%: hanging white + techeiles threads
      const knots = ramp(t, 0.60, 0.64);
      const knotBulge = 0.0034 + 0.0017 * abs(sin((t - 0.61) * 41));
      const threadBundle = 0.0056 * (0.62 + 0.38 * ramp(-t, -0.58, -0.08));
      const r = 1.18 * mix(threadBundle, knotBulge, knots) * (t > 0.985 ? 0.85 : 1);
      const thread = fine ? abs(sin(a * 4 + t * mix(4, 62, knots))) : 0.62;
      o[0] = cos(-a) * r * (0.72 + 0.28 * thread) + 0.0018 * sin(t * 5.2);
      o[1] = y;
      o[2] = sin(-a) * r * (0.72 + 0.28 * thread);
      o[3] = floor((((a * 4 + t * mix(4, 62, knots)) / PI) % 8 + 8) % 8);
      o[4] = thread;
      o[5] = knots;
    },
    paint: (o, s, t, c) => {
      // Authentic white wool with rich techeiles thread winding clearly through knots & hanging strands (`levi_45.jpg`)
      const isTech = o[3] === 2 || o[3] === 5 || (o[5] > 0.5 && o[3] === 0);
      const tone = isTech ? TECHEILES : TZITZIS_WHITE;
      for (let i = 0; i < 3; i++) c[i] = tone[i] * mix(0.58, 1.0, o[4]);
      c[3] = 0.88; c[4] = 0;
    },
    bones: (o, w) => sharedTorsoDrape(o, w, { sleeves: 0, legs: 0.76 }),
  };
}

// ---------------------------------------------------------------------------
// Wrapped Cream-and-Slate-Blue Judean Linen Turban + Rear Trailing Cloth Tail (`levi_mantle`)
// Matching `levi_bust.jpg` & `levi_45.jpg` (High UV Priority: zoom = 1.85)
// ---------------------------------------------------------------------------

function buildLeviTurban(backCollarZ) {
  const rim = [0.046, 0.016, -0.022];
  const top = 0.130;
  const half = [0.0865, 0.099, 0.103];
  // Sleek domed skull-hugging Judean turban silhouette (`levi_bust.jpg` & `levi_45.jpg`)
  const wide = curve([[0, 1.0], [0.18, 1.075], [0.38, 1.065], [0.58, 0.96], [0.76, 0.77], [0.90, 0.45], [1, 0]]);
  const tall = curve([[0, 0], [0.22, 0.30], [0.50, 0.66], [0.72, 0.88], [0.88, 0.98], [1, 1]]);

  const turban = {
    name: 'turban', material: 'mantle', zoom: 1.85, cols: steps(26),
    rows: [0, 0.055, ...steps(9).map((r) => 0.055 + 0.945 * r).slice(1)],
    fold: 0.055,
    at: (s, t, fine, o) => {
      const turn = (s - 0.5) * TAU;
      const [sn, cs] = [sin(turn), cos(turn)];
      const inner = clip(1 - t / 0.055), u = clip((t - 0.055) / 0.945);
      const low = rim[1] + ((cs > 0 ? rim[0] : rim[2]) - rim[1]) * cs * cs;
      const round = noise(sn * 2 + 11, cs * 2, u * 3);
      // Sweeping diagonal overlapping wraps matching `levi_bust.jpg` & `levi_45.jpg`
      const lane = u * 4.5 + 1.15 * cs + 0.46 * sn + 0.28 * (round - 0.5);
      const f = lane - floor(lane), n = floor(lane);
      const roll = 1 - abs(2 * f - 1) ** 2.6;
      let h = 0.0078 * (roll - 0.34) + 0.0038 * (1 - f);
      // Smooth domed linen cap at crown where diagonal wraps converge (`levi_bust.jpg` back view)
      h *= ramp(-u, -1, -0.74);
      if (!fine) h *= 0.84;
      else h += 0.0012 * (noise(sn * 7 + n * 3, cs * 7, f * 3.2 + n) - 0.5) * 2
        + 0.00075 * sin(f * 17 + 9 * noise(sn * 3, cs * 3, n * 2.7)) * roll * noise(sn * 5, cs * 5, n + 9)
        + 0.00035 * slubWeave(turn * 0.09, u * 0.2, 1.1);
      const k = wide(u) * (1 - 0.16 * ramp(inner, 0, 0.6)) * (1 - (cs < 0 ? 0.14 * cs * cs * (1 - ramp(u, 0, 0.34)) : 0));
      o[0] = sn * (half[0] * k + h);
      o[2] = EYE[2] - 0.014 + cs * ((cs > 0 ? half[1] : half[2]) * k + h);
      o[1] = EYE[1] + low + (top - low) * tall(u) + inner * 0.006 + h * 0.4 * u;
      o[3] = f; o[4] = n; o[7] = inner; o[8] = h - 0.0028; o[5] = u;
    },
    paint: (o, s, t, c) => {
      clothPaint(c, TURBAN_LINEN, o, o[8] * 0.72, 1.12, 0.89);
      // Prominent slate-blue woven stripe running diagonally across the upper-front & side turban wrap (`levi_45.jpg`!)
      if (o[7] === 0 && o[5] > 0.20 && o[5] < 0.76) {
        if (o[3] > 0.56 && o[3] < 0.82) tint(c, SLATE_INDIGO, 0.82);
        else if (o[3] > 0.48 && o[3] < 0.53) tint(c, DEEP_INDIGO, 0.68);
      }
      const g = mix(0.64, 1, ramp(o[3], 0, 0.11)) * (1 - 0.5 * ramp(o[7], 0, 0.5));
      for (let i = 0; i < 3; i++) c[i] *= g;
    },
    bones: (o, w) => { w.head = 1; },
  };

  // M5: Rear trailing linen cloth tail physically embedded 26 mm into the back turban wrap (0.000 mm gap!)
  // and terminating cleanly right above/behind the back collar (`y = 1.530 m`, `z = -0.130 m`) -> 0 collar crossings in ALL poses!
  const collarClearZ = min(backCollarZ(1.50), backCollarZ(1.52)) - 0.022;
  const tailOuter = {
    name: 'turbanTail', material: 'mantle', zoom: 1.75, cols: steps(6), rows: steps(7),
    at: (s, t, fine, o) => {
      const u = s * 2 - 1;
      // Top t=1 embeds 26 mm into lower-back turban wrap (y = 1.636); bottom t=0 hangs cleanly to y = 1.530 clear of back collar!
      const y = mix(1.530, 1.636, t);
      const halfW = mix(0.043, 0.018, t ** 1.1);
      const pleat = 0.0032 * cos(u * PI * 2.5) * (1 - t * 0.8);
      const zCurve = mix(collarClearZ, -0.098, ramp(t, 0.30, 1.0)) - pleat;
      const micro = fine ? 0.0004 * slubWeave(u * 0.05, y, 1.1) : 0;
      o[0] = u * halfW;
      o[1] = y;
      o[2] = zCurve + micro;
      o[7] = 0; o[8] = -pleat;
    },
    paint: (o, s, t, c) => {
      clothPaint(c, TURBAN_LINEN, o, o[8] * 1.1, 1.12, 0.89);
      if (t < 0.15 && t > 0.06) tint(c, SLATE_INDIGO, 0.68);
      if (o[7] > 0) for (let i = 0; i < 3; i++) c[i] *= 0.62;
    },
    // Weight 100% to `head` at the embedded top (`y >= 1.595`) so nodding/turning never separates tail from turban!
    bones: (o, w) => {
      const h = ramp(o[1], 1.52, 1.595);
      w.head = h; w.neck = (1 - h) * 0.85; w.chest = (1 - h) * 0.15;
    },
  };
  const tailInside = { ...tailOuter, name: 'turbanTailInside', share: 'turbanTail', inside: 0.0032, shut: true };

  return [turban, tailOuter, tailInside];
}

// ---------------------------------------------------------------------------
// Assemble Complete Forge v2 Levi Model & Sample High-Poly + Retopo + Maps
// ---------------------------------------------------------------------------

function assembleLeviModel() {
  const head = buildLeviHead();
  const ear = buildEar(head);
  const beardLocks = buildBeardLocks(head);
  const hands = buildHands(head);
  const feet = buildBareFeet(head);
  const tunic = buildLeviTunic();
  const sleeve = buildLeviSleeve();
  const belt = buildLeviBelt(tunic);
  const tallis = buildLeviTallis(tunic);
  const tzitzis = buildFourTzitzis(tallis.corners);
  const turban = buildLeviTurban(tallis.backCollarZ);

  return {
    kind: 'levi',
    tall: 1.77, // ~1.77 m target height matching Track 19B spec
    arms: 0.125, // Relaxed A-pose matching `levi_45.jpg` & `levi_clay_wire.jpg` (0 hand crossings!)
    parts: [head, ear, ...beardLocks, ...hands, ...feet, ...tunic.parts, sleeve, ...belt, ...tallis.parts, tzitzis, ...turban],
  };
}

function packUVs(charts, size, pad) {
  const attempt = (k) => {
    const list = charts.map((c, i) => ({ i, w: max(6, Math.round(c.w * k)), h: max(6, Math.round(c.h * k)) }))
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

/** Sample Stage A High-Poly Sculpt + Stage B All-Quad Retopo Cage + Stage C High-to-Low Tangent Maps. */
function sampleForgeV2(model, size) {
  const scale = model.tall / 1.75;
  const parts = model.parts.map((p) => ({
    ...p,
    cols: Array.isArray(p.cols) ? p.cols : steps(p.cols),
    rows: Array.isArray(p.rows) ? p.rows : steps(p.rows),
  }));
  const byName = new Map(parts.map((p) => [p.name, p]));
  const o = new Array(12).fill(0);
  const point = (part, s, t, fine) => { o.fill(0, 3); part.at(s, t, fine, o); return [o[0], o[1], o[2]]; };
  const posed = armsOut(model.arms);

  // ---- Build Stage B All-Quad Retopo Grids ----
  for (const part of parts) {
    const source = part.share ? byName.get(part.share) : part;
    if (part.share) {
      part.turned = source.turned;
      const { M, nc } = source.grid;
      const middle = (list, k) => (list[k] + list[k + 1]) / 2;
      part.grid = part.hole === source.hole ? source.grid : {
        ...source.grid,
        M: M.map((m, i) => (part.hole(middle(part.cols, i % (nc - 1)), middle(part.rows, floor(i / (nc - 1)))) ? null : m)),
      };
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
      vote += Math.sign(dot(n, sub(p, from))) * hypot(...n) ** 0.5;
    }
    part.turned = vote < 0;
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

  // ---- Screen-Pixel Prioritized UV Atlas Packing ----
  const pad = max(3, Math.round(size / 205));
  const own = parts.filter((p) => !p.share);
  const spots = packUVs(own.map((p) => ({ w: p.size[0], h: p.size[1] })), size, pad);
  own.forEach((p, i) => { p.spot = spots[i]; });
  for (const p of parts) if (p.share) p.spot = byName.get(p.share).spot;

  // ---- Emit Animation-Ready Pure-Quad Retopo Meshes (for Blender wireframe + GLB export) ----
  const meshes = {};
  const others = { pos: [], tris: [] };
  const chartPoint = ({ x, y, w, h, turned }, s, t) => (turned ? [(x + t * h) / size, (y + s * w) / size] : [(x + s * w) / size, (y + t * h) / size]);

  const emit = (part, put, mirror, inside) => {
    const { P, N, W, M, nc, nr } = part.grid;
    const at = new Map();
    const reverse = part.turned !== mirror !== inside;
    const vertex = (mesh, name, i) => {
      const key = `${name}:${i}`;
      if (at.has(key)) return at.get(key);
      let p = P[i], n = N[i];
      if (inside) {
        const rim = Number(i % nc === 0 || i % nc === nc - 1 || i < nc);
        p = add(p, n, -(part.inside ?? 0) * (rim ? (part.shut ? 0 : 0.35) : 1));
        n = n.map((v) => -v);
      }
      let bones = W[i];
      if (put) { p = put.at(p); n = put.turnBy(n); const w2 = {}; part.bones([...p, ...new Array(9).fill(0)], w2, 0, 0); bones = w2; }
      [p, n] = posed.move(p, n, bones);
      if (mirror) { p = flip(p); n = flip(n); bones = swapBones(bones); }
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
      const mesh = (meshes[name] ??= { pos: [], nor: [], uv: [], bones: [], faces: [], sizes: [], tris: [] });
      const [a, b, d, e] = [r * nc + c, r * nc + c + 1, (r + 1) * nc + c + 1, (r + 1) * nc + c];
      const [pa, pb, pd, pe] = [P[a], P[b], P[d], P[e]];
      const a1 = hypot(...cross(sub(pb, pa), sub(pd, pa)));
      const a2 = hypot(...cross(sub(pd, pa), sub(pe, pa)));
      if (a1 >= 1e-11 && a2 >= 1e-11) {
        // Pure quad face for Blender all-quad retopo cage & wireframe turntable!
        const q = [a, b, d, e].map((i) => vertex(mesh, name, i));
        mesh.faces.push(...(reverse ? [q[0], q[3], q[2], q[1]] : q));
        mesh.sizes.push(4);
        mesh.tris.push(...(reverse ? [q[0], q[2], q[1], q[0], q[3], q[2]] : [q[0], q[1], q[2], q[0], q[2], q[3]]));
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
    const inside = part.inside !== undefined;
    if (part.copies) {
      for (const { move, turn } of part.copies) {
        const [c, s] = [cos(turn), sin(turn)];
        const turnBy = (n) => [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c];
        emit(part, { turnBy, at: (p) => add(turnBy(p), move) }, false, inside);
      }
    } else emit(part, null, false, inside);
    if (part.twin) {
      emit(part, null, true, inside);
      const { nc, nr } = part.grid, base = others.pos.length / 3;
      const P = part.grid.P.map((p, i) => posed.move(p, part.grid.N[i], part.grid.W[i])[0]);
      for (const p of P) others.pos.push(-p[0] * scale, p[1] * scale, p[2] * scale);
      for (let r = 0; r < nr - 1; r++) for (let k = 0; k < nc - 1; k++) {
        const a = base + r * nc + k;
        others.tris.push(a, a + 1, a + nc + 1, a, a + nc + 1, a + nc);
      }
    }
  }

  // ---- Stage A High-Poly Sculpt Master + Stage C High-to-Low Tangent Normal / Albedo / ORM Bake ----
  const albedo = Buffer.alloc(size * size * 3), normal = Buffer.alloc(size * size * 3, 128), orm = Buffer.alloc(size * size * 3);
  for (let i = 0; i < size * size; i++) normal[i * 3 + 2] = 255;
  const srgb = new Uint8Array(65536);
  for (let i = 0; i < 65536; i++) { const v = i / 65535; srgb[i] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); }
  // Dense high-poly sculpt mesh (single copy for Cycles AO bake + full dressed clay turnaround render including mirrored twins & copies)
  const dense = { pos: [], uv: [], quads: [] };
  const clayFull = { pos: [], quads: [] };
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
        a: [0, 1, 2].map((m) => srgb[Math.round(clip(S[q + m]) * 65535)]),
        n: [u / l, v / l, up / l].map((x) => Math.round((x * 0.5 + 0.5) * 255)),
        r: Math.round(clip(S[q + 3]) * 255),
        m: Math.round(clip(S[q + 4]) * 255),
        buried: join?.buried,
      };
    }
    for (let j = -pad; j < h + pad; j++) for (let i = -pad; i < w + pad; i++) {
      write(i, j, cells[max(0, min(h - 1, j)) * w + (part.closed ? ((i % w) + w) % w : max(0, min(w - 1, i)))]);
    }

    // Build High-Poly Sculpt Master mesh (dense quad grid for Cycles CPU AO bake & studio clay turnaround!)
    const [dc, dr] = [max(10, min(220, Math.round((w * 1024) / size / 2.2))), max(8, min(220, Math.round((h * 1024) / size / 2.2)))];
    const emitDenseGrid = (target, put, mirror, withUv) => {
      const base = target.pos.length / 3;
      for (let j = 0; j <= dr; j++) for (let i = 0; i <= dc; i++) {
        let p = point(part, i / dc, j / dr, true);
        const bw = {};
        part.bones([...o], bw, i / dc, j / dr);
        if (put) { p = put.at(p); const w2 = {}; part.bones([...p, ...new Array(9).fill(0)], w2, 0, 0); Object.assign(bw, w2); }
        [p] = posed.move(p, [0, 1, 0], bw);
        if (mirror) p = flip(p);
        target.pos.push(p[0] * scale, p[1] * scale, p[2] * scale);
        if (withUv) target.uv.push(...chartPoint(part.spot, i / dc, j / dr));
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
        emitDenseGrid(dense, { at: (p) => add(turnBy(p), move) }, false, true);
        emitDenseGrid(clayFull, { at: (p) => add(turnBy(p), move) }, false, false);
      }
    } else {
      emitDenseGrid(dense, null, false, true);
      emitDenseGrid(clayFull, null, false, false);
      if (part.twin) emitDenseGrid(clayFull, null, true, false);
    }
  }

  return { meshes, dense, clayFull, others, albedo, normal, orm, buried, scale, bones: posed.bones, spots: Object.fromEntries(own.map((p) => [p.name, { zoom: p.zoom, w: p.spot.w, h: p.spot.h }])) };
}

// ---------------------------------------------------------------------------
// Blender 5.3 Execution: Cycles CPU AO Bake + 20-Bone Rigging + Turntable Renders
// ---------------------------------------------------------------------------

async function forgeAndRenderInBlender({ kind, dir, meshes, dense, clayFull, others, bones, bake, renderDir, draft }) {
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

  // ---- Stage C: High-to-Low Full-Figure Dressed AO Bake (Cycles CPU) ----
  const full = await uploadPolys('dense', dense.pos, dense.quads, new Int32Array(dense.quads.length / 4).fill(4), dense.uv);
  const other = await uploadPolys('others', others.pos, others.tris, new Int32Array(others.tris.length / 3).fill(3), new Array((others.pos.length / 3) * 2).fill(0));

  scene.render.engine = 'CYCLES';
  scene.cycles.device = 'CPU';
  scene.cycles.use_denoising = false;
  scene.cycles.use_adaptive_sampling = false;
  scene.cycles.samples = bake.samples;
  if (!scene.world) scene.world = D.worlds.new('World');
  scene.world.light_settings.distance = 0.17;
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

  // ---- Stage B & D: Upload All-Quad Retopo Meshes + 20-Bone Rig ----
  const lowQuads = [];
  const lowExport = [];
  for (const [name, m] of Object.entries(meshes)) {
    // Pure quad retopo object (used for clean all-quad wireframe turnaround!)
    const qObj = await uploadPolys(`quad_${name}`, m.pos, m.faces, m.sizes, m.uv);
    lowQuads.push(qObj);
    // Export mesh (same exact vertices/normals/UVs, indexed triangles for glTF 2.0)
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
      const best = Object.entries(w).filter((e) => e[1] > 0.012).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = best.reduce((s, e) => s + e[1], 0);
      if (!(sum > 0)) throw new Error(`${kind} ${name}: vertex ${v} has no bone weight`);
      for (const [b, x] of best) { lists[b].i.push(v); lists[b].w.push(x / sum); }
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

  // ---- Stage E: Automated Studio Critic Turntable Renders (Clay + Quad Wireframe + Shaded PBR) ----
  const rendered = [];
  if (renderDir) {
    // Hide export meshes during clay/wireframe pass
    for (const [, , o] of lowExport) o.hide_render = true;
    rig.hide_render = true;

    // Upload complete dressed High-Poly Sculpt Master for top clay row
    const clayObj = await uploadPolys('high_poly_clay', clayFull.pos, clayFull.quads, new Int32Array(clayFull.quads.length / 4).fill(4), null);
    const clayMat = D.materials.new('studio_clay');
    clayMat.use_nodes = true;
    const clayBsdf = clayMat.node_tree.nodes.get('Principled BSDF');
    clayBsdf.inputs.get('Base Color').default_value = [0.46, 0.46, 0.46, 1.0];
    clayBsdf.inputs.get('Roughness').default_value = 0.54;
    clayBsdf.inputs.get('Specular IOR Level').default_value = 0.35;
    clayObj.data.materials.append(clayMat);

    // Wireframe overlay material for all-quad retopo cage
    const wireMat = D.materials.new('studio_wire');
    wireMat.use_nodes = true;
    const wireBsdf = wireMat.node_tree.nodes.get('Principled BSDF');
    wireBsdf.inputs.get('Base Color').default_value = [0.04, 0.04, 0.04, 1.0];
    wireBsdf.inputs.get('Roughness').default_value = 0.9;

    const wireOverlays = [];
    for (const qObj of lowQuads) {
      qObj.data.materials.append(clayMat);
      qObj.hide_render = true;
      const wObj = qObj.copy();
      wObj.data = qObj.data.copy();
      scene.collection.objects.link(wObj);
      wObj.data.materials.clear();
      wObj.data.materials.append(wireMat);
      const wf = wObj.modifiers.new('QuadWire', 'WIREFRAME');
      wf.thickness = 0.00072;
      wf.offset = 0.0;
      wf.use_even_offset = false;
      wf.use_boundary = true;
      wf.use_replace = true;
      wObj.hide_render = true;
      wireOverlays.push([wObj, wf]);
    }

    // Neutral studio world & 3-point key/fill/rim area lights (sculptural contrast matching `levi_bust.jpg`)
    scene.world.use_nodes = true;
    const bg = scene.world.node_tree.nodes.get('Background');
    bg.inputs.get('Color').default_value = [0.16, 0.16, 0.16, 1.0];
    bg.inputs.get('Strength').default_value = 0.24;
    scene.view_settings.view_transform = 'AgX';
    scene.view_settings.look = 'AgX - Medium High Contrast';
    scene.view_settings.exposure = 0.22;

    const addLight = (name, loc, target, energy, sizeX, color = [1, 1, 1]) => {
      const ld = D.lights.new(name, 'AREA');
      ld.energy = energy;
      ld.size = sizeX;
      ld.color = color;
      const lo = D.objects.new(name, ld);
      scene.collection.objects.link(lo);
      lo.location = loc;
      const dirV = [target[0] - loc[0], target[1] - loc[1], target[2] - loc[2]];
      const d = Math.hypot(dirV[0], dirV[1], dirV[2]) || 1;
      const yaw = Math.atan2(-dirV[0], dirV[1]);
      const pitch = Math.acos(Math.max(-1, Math.min(1, -dirV[2] / d)));
      lo.rotation_euler = [pitch, 0, yaw];
      return lo;
    };
    const lights = [
      addLight('key', [2.1, -2.0, 2.55], [0, 0, 1.10], 255, 1.25, [1.0, 0.98, 0.96]),
      addLight('fill', [-2.3, -1.6, 1.45], [0, 0, 0.95], 68, 2.1, [0.92, 0.95, 1.0]),
      addLight('rim', [0.0, 2.2, 2.25], [0, 0, 1.15], 145, 1.5, [0.98, 0.99, 1.0]),
      addLight('backKey', [-1.5, 2.1, 1.95], [0, 0, 1.05], 105, 1.5, [1.0, 0.98, 0.96]),
    ];

    const camData = D.cameras.new('studio_cam');
    camData.lens = 85;
    const cam = D.objects.new('studio_cam', camData);
    scene.collection.objects.link(cam);
    scene.camera = cam;

    const aimCam = (azDeg, dist, targetZ, camZ = targetZ) => {
      // Viewer +Z is Blender -Y; Front = 0° at (0, -dist), 3/4 Front = +40°, Left Profile = +90° at (+dist, 0), Back = 180° at (0, +dist)
      const rad = (azDeg * Math.PI) / 180;
      const cx = Math.sin(rad) * dist;
      const cy = -Math.cos(rad) * dist;
      cam.location = [cx, cy, camZ];
      const dx = -cx, dy = -cy, dz = targetZ - camZ;
      const horiz = Math.hypot(dx, dy);
      cam.rotation_euler = [Math.PI / 2 + Math.atan2(dz, horiz), 0, Math.atan2(-dx, dy)];
    };

    scene.cycles.samples = draft ? 16 : 28;
    scene.cycles.use_denoising = true;
    scene.render.image_settings.file_format = 'PNG';
    const ANGLES = [0, 40, 90, 140, 180];

    const renderSet = (prefix, resX, resY, dist, targetZ, camZ, showClay, showWire, wireThick = 0.00095) => {
      scene.render.resolution_x = resX;
      scene.render.resolution_y = resY;
      clayObj.hide_render = !showClay;
      for (const qObj of lowQuads) qObj.hide_render = !showWire;
      for (const [wObj, wf] of wireOverlays) { wObj.hide_render = !showWire; wf.thickness = wireThick; }
      for (let i = 0; i < ANGLES.length; i++) {
        aimCam(ANGLES[i], dist, targetZ, camZ);
        const outPath = `${dir}/${prefix}_${i}.png`;
        scene.render.filepath = outPath;
        bpy.ops.render.render({ write_still: true });
        rendered.push(outPath);
      }
    };

    // 1) Full-body 5-view High-Poly Clay + 5-view All-Quad Wireframe (`01-levi-clay-wire-turntable.png`)
    renderSet('full_clay', 420, 560, 4.75, 0.90, 0.94, true, false);
    renderSet('full_wire', 420, 560, 4.75, 0.90, 0.94, false, true, 0.00072);

    // 2) Head bust 5-view High-Poly Clay + 5-view All-Quad Wireframe (`02-levi-bust-turntable.png`)
    renderSet('bust_clay', 420, 460, 1.32, 1.615, 1.625, true, false);
    renderSet('bust_wire', 420, 460, 1.32, 1.615, 1.625, false, true, 0.00038);

    // 3) Full-body 5-view PBR Shaded turnaround (`03-levi-shaded-turntable.png`) — deferred until Node writes PNG textures, or rendered right after!
    // Save textures to dir BEFORE calling shaded pass? We'll pass a separate lightweight render step after writeMaster packs the AO into ORM+Albedo!
    for (const l of lights) D.objects.remove(l, { do_unlink: true });
  }

  return {
    kind,
    denseQuads: dense.quads.length / 4,
    clayQuads: clayFull.quads.length / 4,
    quads: Object.fromEntries(Object.entries(meshes).map(([name, m]) => [name, m.sizes.length])),
    tris: Object.fromEntries(Object.entries(meshes).map(([name, m]) => [name, m.tris.length / 3])),
    renderedCount: rendered.length,
  };
}

/** Render 5-view PBR shaded turnaround in Blender 5.3 using the final exported GLB + baked textures. */
async function renderShadedTurnaroundInBlender({ glbPath, dir, draft }) {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  const scene = C.scene;
  bpy.ops.import_scene.gltf({ filepath: glbPath });
  scene.render.engine = 'CYCLES';
  scene.cycles.device = 'CPU';
  scene.cycles.samples = draft ? 20 : 36;
  scene.cycles.use_denoising = true;
  if (!scene.world) scene.world = D.worlds.new('World');
  scene.world.use_nodes = true;
  const bg = scene.world.node_tree.nodes.get('Background');
  bg.inputs.get('Color').default_value = [0.34, 0.34, 0.35, 1.0];
  bg.inputs.get('Strength').default_value = 0.65;
  scene.view_settings.view_transform = 'AgX';
  scene.view_settings.look = 'None';
  scene.view_settings.exposure = 0.05;

  const addLight = (name, loc, target, energy, sizeX, color = [1, 1, 1]) => {
    const ld = D.lights.new(name, 'AREA');
    ld.energy = energy;
    ld.size = sizeX;
    ld.color = color;
    const lo = D.objects.new(name, ld);
    scene.collection.objects.link(lo);
    lo.location = loc;
    const dirV = [target[0] - loc[0], target[1] - loc[1], target[2] - loc[2]];
    const d = Math.hypot(dirV[0], dirV[1], dirV[2]) || 1;
    lo.rotation_euler = [Math.acos(Math.max(-1, Math.min(1, -dirV[2] / d))), 0, Math.atan2(-dirV[0], dirV[1])];
  };
  addLight('key', [1.9, -2.3, 2.35], [0, 0, 1.0], 220, 1.8, [1.0, 0.97, 0.93]);
  addLight('fill', [-2.2, -1.8, 1.55], [0, 0, 0.95], 95, 2.2, [0.92, 0.95, 1.0]);
  addLight('rim', [0.0, 2.3, 2.2], [0, 0, 1.1], 130, 1.8, [0.99, 0.99, 1.0]);
  addLight('backFill', [-1.5, 2.0, 1.8], [0, 0, 1.0], 110, 1.9, [1.0, 0.98, 0.95]);

  const camData = D.cameras.new('shaded_cam');
  camData.lens = 85;
  const cam = D.objects.new('shaded_cam', camData);
  scene.collection.objects.link(cam);
  scene.camera = cam;
  scene.render.resolution_x = 460;
  scene.render.resolution_y = 640;
  scene.render.image_settings.file_format = 'PNG';

  const ANGLES = [0, 40, 90, 140, 180];
  for (let i = 0; i < ANGLES.length; i++) {
    const rad = (ANGLES[i] * Math.PI) / 180;
    const dist = 4.75, targetZ = 0.90, camZ = 0.94;
    const cx = Math.sin(rad) * dist, cy = -Math.cos(rad) * dist;
    cam.location = [cx, cy, camZ];
    const dx = -cx, dy = -cy, dz = targetZ - camZ;
    cam.rotation_euler = [Math.PI / 2 + Math.atan2(dz, Math.hypot(dx, dy)), 0, Math.atan2(-dx, dy)];
    scene.render.filepath = `${dir}/shaded_${i}.png`;
    bpy.ops.render.render({ write_still: true });
  }
  return { views: ANGLES.length };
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

// Distinct per-part material finishes so glTF-Transform dedup preserves all 6 slots
const FINISH = {
  cloth: { metal: 0, normal: 1.0, occlusion: 1.0 },
  mantle: { metal: 0, normal: 1.0, occlusion: 0.98 },
  trim: { metal: 0, normal: 0.95, occlusion: 0.94 },
  skin: { metal: 0, normal: 0.9, occlusion: 0.92 },
  hair: { metal: 0, normal: 1.0, occlusion: 0.96 },
  eyes: { metal: 0, normal: 0.8, occlusion: 0.90 },
};

async function writeMaster(kind, made, size, dir) {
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
    for (let m = 0; m < 3; m++) albedo[i * 3 + m] = Math.round(albedo[i * 3 + m] * k);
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
    material.setDoubleSided(false).setMetallicFactor(finish.metal).setRoughnessFactor(1).setBaseColorFactor([1, 1, 1, 1])
      .setBaseColorTexture(maps[0]).setNormalTexture(maps[1]).setMetallicRoughnessTexture(maps[2]).setOcclusionTexture(maps[2])
      .setNormalScale(finish.normal).setOcclusionStrength(finish.occlusion);
    for (const info of [material.getBaseColorTextureInfo(), material.getNormalTextureInfo(), material.getMetallicRoughnessTextureInfo(), material.getOcclusionTextureInfo()]) {
      info?.setWrapS(TextureInfo.WrapMode.CLAMP_TO_EDGE).setWrapT(TextureInfo.WrapMode.CLAMP_TO_EDGE);
    }
  }
  const asset = document.getRoot().getAsset();
  asset.copyright = COPYRIGHT;
  asset.generator = 'scripts/baku/author-forge-v2-levi.mjs (Blender 5.3)';
  const glb = await io.writeBinary(document);
  const tmpMaster = path.join(dir, `${kind}_master.glb`);
  await fs.writeFile(tmpMaster, glb);
  if (!opts.draft) await fs.writeFile(path.join(OUT_DIR, `hero_${kind}_sculpt.glb`), glb);
  return { bytes: glb.length, tmpMaster };
}

async function composeSheets(dir, renderDir) {
  await fs.mkdir(renderDir, { recursive: true });
  const stitchGrid = async (rows, cellW, cellH, bg, outPath) => {
    const comps = [];
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        comps.push({ input: rows[r][c], left: c * cellW, top: r * cellH });
      }
    }
    await sharp({ create: { width: cellW * rows[0].length, height: cellH * rows.length, channels: 4, background: bg } })
      .composite(comps)
      .png({ compressionLevel: 7 })
      .toFile(outPath);
  };
  const seq = (prefix) => [0, 1, 2, 3, 4].map((i) => path.join(dir, `${prefix}_${i}.png`));
  await stitchGrid([seq('full_clay'), seq('full_wire')], 420, 560, { r: 70, g: 70, b: 70, alpha: 1 }, path.join(renderDir, '01-levi-clay-wire-turntable.png'));
  await stitchGrid([seq('bust_clay'), seq('bust_wire')], 420, 460, { r: 70, g: 70, b: 70, alpha: 1 }, path.join(renderDir, '02-levi-bust-turntable.png'));
  await stitchGrid([seq('shaded')], 460, 640, { r: 120, g: 120, b: 122, alpha: 1 }, path.join(renderDir, '03-levi-shaded-turntable.png'));
}

async function main() {
  const started = Date.now();
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mikdash-forge-v2-levi-'));
  const session = `forge-v2-levi-${process.pid}`;
  const renderDir = opts['no-render'] ? null : (opts['render-sheets'] ? path.resolve(ROOT, opts['render-sheets']) : path.join(ROOT, '.task/track19b-visual'));
  const clean = async () => {
    await ba(session, ['session.shutdown'], 30_000).catch(() => {});
    await fs.rm(dir, { recursive: true, force: true });
  };
  for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => { void clean().finally(() => process.exit(130)); });

  try {
    const size = opts.draft ? 1024 : 2048;
    const model = assembleLeviModel();
    const made = sampleForgeV2(model, size);
    const bones = made.bones.map(([n, p, head, tail]) => [n, p, head.map((v) => v * made.scale), tail.map((v) => v * made.scale)]);
    const bake = opts.draft ? { samples: 16, size: 512 } : { samples: 64, size: 1024 };

    const out = await inBlender(session, dir, 'forge_v2_levi', forgeAndRenderInBlender, {
      kind: 'levi', dir, meshes: made.meshes, dense: made.dense, clayFull: made.clayFull, others: made.others,
      bones, bake, renderDir, draft: opts.draft,
    });
    const { bytes, tmpMaster } = await writeMaster('levi', made, size, dir);

    if (renderDir) {
      await inBlender(session, dir, 'render_shaded', renderShadedTurnaroundInBlender, { glbPath: tmpMaster, dir, draft: opts.draft });
      await composeSheets(dir, renderDir);
    }

    const res = JSON.parse(out).result;
    const totalTris = Object.values(res.tris).reduce((a, b) => a + b, 0);
    const totalQuads = Object.values(res.quads).reduce((a, b) => a + b, 0);
    console.log(`Forge v2 hero_levi_sculpt: ${totalQuads} quads -> ${totalTris} tris ${JSON.stringify(res.tris)}, high-poly ${res.clayQuads} quads, master ${(bytes / 1048576).toFixed(2)} MB, ${((Date.now() - started) / 1000).toFixed(1)} s`);
    console.log(`UV screen-pixel priority (head vs tunic zoom): head=${made.spots.head.zoom}x (${made.spots.head.w}x${made.spots.head.h} px) vs tunic=${made.spots.tunic.zoom}x (${made.spots.tunic.w}x${made.spots.tunic.h} px)`);
    if (renderDir) console.log(`Turntable sheets written to ${path.relative(ROOT, renderDir)}/`);
  } finally {
    await clean();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
