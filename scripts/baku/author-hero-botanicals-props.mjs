#!/usr/bin/env node
/**
 * Mikdash Organic Forge, phase 3: trees of Judea, sacred plants and ornaments, and the things that stand in a street.
 * Eight masters, modelled from nothing but the code in this file.
 *
 *   assets-src/models/judean_olive_sculpt.glb                 Zayis: twisted trunk, forked limbs, airy silver-green crown
 *   assets-src/models/judean_olive_gnarled_sculpt.glb         An olive of many centuries: furrowed, hollow, wide boughs
 *   assets-src/models/judean_cypress_sculpt.glb               Berosh: a slender spire of layered sprays
 *   assets-src/models/judean_date_palm_sculpt.glb             Tamar: scarred trunk, arching fronds, clusters of dates
 *   assets-src/models/temple_golden_vine_cluster_sculpt.glb   Gefen Shel Zahav (Middos 3:8): grapes, leaves, tendrils
 *   assets-src/models/temple_palm_relief_sculpt.glb           Timorah (Yechezkel 41:18) with peturei tzitzim (Melachim I 6:29)
 *   assets-src/models/ritual_arba_minim_sculpt.glb            Arba Minim (Vayikra 23:40, Sukkah 3)
 *   assets-src/models/street_pilgrimage_props_sculpt.glb      A trough, jars and baskets, and a bench for the street of the Olei Regel
 *
 * How a master is made:
 *   1. Node builds every shape twice from one formula: a light one for the viewer, and a dense one with bark, veins, thread and
 *      tool marks. The leaves of a tree stand on flat cards, and each card shows a spray of some hundred modelled leaves.
 *   2. Cycles in Blender 5.3 bakes the dense shapes to the light ones on the CPU: colour, tangent normals, roughness, occlusion,
 *      and for a card the outline of its leaves.
 *   3. Cycles also measures how much sky each corner of the whole model sees. That shade goes into the colours of the corners, so
 *      the inside of a crown is darker than its rim even where one picture serves many cards.
 *   4. Node packs the maps and writes the master as GPL-3.0-or-later.
 *
 * Usage:
 *   node scripts/baku/author-hero-botanicals-props.mjs [--only=olive,gnarled,cypress,palm,vine,relief,minim,street]
 *                                                      [--qa=<dir>] [--jobs=2] [--draft] [--keep=<dir>]
 *
 * `--qa` renders a contact sheet of the masters to a folder. `--draft` bakes small maps with few samples, and leaves the masters of
 * the repository alone. `--keep` copies the masters and their maps to a folder. Then compile them:
 *   node scripts/compile-hero-assets.mjs --only=judean_olive_sculpt,judean_olive_gnarled_sculpt,judean_cypress_sculpt,judean_date_palm_sculpt,temple_golden_vine_cluster_sculpt,temple_palm_relief_sculpt,ritual_arba_minim_sculpt,street_pilgrimage_props_sculpt
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { Document, NodeIO, TextureInfo } from '@gltf-transform/core';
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
    qa: { type: 'string' },
    jobs: { type: 'string', default: '2' },
    draft: { type: 'boolean', default: false },
    keep: { type: 'string' },
  },
  strict: true,
});

// ---------------------------------------------------------------------------
// Numbers
// ---------------------------------------------------------------------------

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => mul(a, 1 / (len(a) || 1));
const mix = (a, b, t) => a.map((x, i) => lerp(x, b[i], t));
/** The same numbers in every run, so that a master can be made again. */
const dice = (seed) => { let s = (seed * 2654435761) >>> 0 || 1; return (a = 1, b) => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; const t = s / 4294967296; return b === undefined ? t * a : a + (b - a) * t; }; };
const hash = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
const noise = (x, y, z) => {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const s = (t) => t * t * (3 - 2 * t);
  const [u, v, w] = [s(x - i), s(y - j), s(z - k)];
  const at = (a, b, c) => hash(i + a, j + b, k + c);
  return lerp(lerp(lerp(at(0, 0, 0), at(1, 0, 0), u), lerp(at(0, 1, 0), at(1, 1, 0), u), v), lerp(lerp(at(0, 0, 1), at(1, 0, 1), u), lerp(at(0, 1, 1), at(1, 1, 1), u), v), w);
};
const fbm = (x, y, z, octaves = 4) => { let [sum, size, all] = [0, 0.5, 0]; for (let o = 0; o < octaves; o++) { sum += noise(x, y, z) * size; all += size; size /= 2; x = x * 2.03 + 17.1; y = y * 2.03 + 5.3; z = z * 2.03 + 9.7; } return sum / all; };
/** Sharp furrows between round ridges: 0 in a furrow, 1 on a ridge. */
const ridges = (x, y, z, octaves = 3) => { let [sum, size, all] = [0, 0.6, 0]; for (let o = 0; o < octaves; o++) { sum += Math.abs(noise(x, y, z) * 2 - 1) * size; all += size; size *= 0.45; x = x * 2.1 + 3.7; y = y * 2.1 + 11.9; z = z * 2.1 + 6.1; } return clamp((sum / all) * 1.7); };

/** A smooth line through points. Returns the place at `t` from 0 to 1. */
const curve = (points) => (t) => {
  const f = clamp(t) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(f)), s = f - i;
  const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * s + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * s * s + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * s * s * s));
};

// ---------------------------------------------------------------------------
// Surfaces. Each is a function (u, v) -> place, with u to the right and v up as one looks at its outer side.
// ---------------------------------------------------------------------------

/** A tube along `line`. `radius(v, angle)` gives its cut. Frames are carried along, so that it never twists by itself. */
function tube(line, radius, { frames = 48, side = [1, 0, 0] } = {}) {
  const list = [];
  let across = side;
  for (let i = 0; i <= frames; i++) {
    const t = i / frames;
    const along = unit(sub(line(Math.min(1, t + 1e-3)), line(Math.max(0, t - 1e-3))));
    across = sub(across, mul(along, dot(across, along)));
    if (len(across) < 1e-3) across = Math.abs(along[1]) < 0.9 ? cross(along, [0, 1, 0]) : cross(along, [1, 0, 0]);
    across = unit(across);
    list.push([across, cross(along, across)]);
  }
  return (u, v) => {
    const f = clamp(v) * frames, i = Math.min(frames - 1, Math.floor(f));
    const [n1, n2] = [0, 1].map((k) => unit(mix(list[i][k], list[i + 1][k], f - i)));
    const a = u * TAU, r = radius(clamp(v), a);
    return add(add(line(v), n1, Math.cos(a) * r), n2, Math.sin(a) * r);
  };
}
/** A turned shape: `profile` is a line of [radius, height] from below to above. */
const turned = (profile, squash = 1) => { const at = curve(profile); return (u, v) => { const [r, y] = at(v), a = u * TAU; return [Math.cos(a) * Math.max(0, r), y, -Math.sin(a) * Math.max(0, r) * squash]; }; };
const ball = ([rx, ry, rz]) => (u, v) => { const a = u * TAU, b = (v - 0.5) * Math.PI; return [Math.cos(b) * Math.cos(a) * rx, Math.sin(b) * ry, -Math.cos(b) * Math.sin(a) * rz]; };
const flat = (w, h) => (u, v) => [(u - 0.5) * w, (v - 0.5) * h, 0];
/** The same surface in another place: a 3x3 turn (as rows of axes x, y, z) and a move. */
const moved = (surface, [x, y, z], to, k = 1) => (u, v) => { const p = surface(u, v); return add(to, add(add(mul(x, p[0] * k), y, p[1] * k), z, p[2] * k)); };
/** Axes with y along `up` and z as near to `front` as it can be. */
const axes = (up, front) => { const y = unit(up); let x = cross(y, front); if (len(x) < 1e-4) x = cross(y, Math.abs(y[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1]); x = unit(x); return [x, y, cross(x, y)]; };
const outward = (surface, u, v) => {
  const e = 1e-3;
  const du = sub(surface(u + e, v), surface(u - e, v)), dv = sub(surface(u, Math.min(1, v + e)), surface(u, Math.max(0, v - e)));
  const n = cross(du, dv);
  return len(n) > 1e-14 ? unit(n) : null;
};

/** A leaf from its stalk at y = 0 to its tip at y = `long`. Its upper side faces +Z. */
const blade = ({ long, wide, fold = 0.25, bend = 0, belly = 0.45, tip = 1 }) => (u, v) => {
  const w = wide * 0.5 * (v < belly ? Math.sin((v / belly) * Math.PI * 0.5) ** 0.75 : Math.cos(((v - belly) / (1 - belly)) * Math.PI * 0.5) ** tip);
  const s = u * 2 - 1;
  return [s * w, v * long * (1 - 0.12 * Math.abs(bend)), Math.abs(s) * w * fold - bend * long * v * v * 0.5];
};

// ---------------------------------------------------------------------------
// Meshes
// ---------------------------------------------------------------------------

/** The light mesh: corners with their places in the picture. `n` gives normals by hand; without it they follow the shape. */
const mesh = () => ({ polys: [] });
const poly = (m, p, uv, n = null) => { m.polys.push({ p, uv, n }); return m; };
const inTile = ([x0, y0, x1, y1], u, v) => [lerp(x0, x1, u), lerp(y0, y1, v)];

/** Lay `nu` by `nv` quads over a surface. `rect` is its place in the picture; `vs` and `us` may set the lines by hand. */
function lay(m, surface, nu, nv, rect, { us = null, vs = null, u = [0, 1], v = [0, 1], uvs = null, normal = null } = {}) {
  const U = us ?? Array.from({ length: nu + 1 }, (_, i) => lerp(u[0], u[1], i / nu));
  const V = vs ?? Array.from({ length: nv + 1 }, (_, i) => lerp(v[0], v[1], i / nv));
  for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < U.length - 1; i++) {
    const corners = [[U[i], V[j]], [U[i + 1], V[j]], [U[i + 1], V[j + 1]], [U[i], V[j + 1]]];
    let p = corners.map(([a, b]) => surface(a, b)), uv = corners.map(([a, b]) => inTile(rect, ...(uvs ? uvs(a, b) : [a, b])));
    // A quad at a pole is a triangle.
    const keep = [0, 1, 2, 3].filter((k) => len(sub(p[k], p[(k + 1) % 4])) > 1e-7);
    if (keep.length < 3) continue;
    p = keep.map((k) => p[k]); uv = keep.map((k) => uv[k]);
    poly(m, p, uv, normal ? p.map(normal) : null);
  }
  return m;
}
const join = (...list) => ({ polys: list.flatMap((m) => m.polys) });
const place = (m, basis, to, k = 1) => { const [x, y, z] = basis; const turn = (p) => add(add(mul(x, p[0]), y, p[1]), z, p[2]); return { polys: m.polys.map(({ p, uv, n }) => ({ p: p.map((q) => add(to, turn(q), k)), uv, n: n && n.map(turn) })) }; };

/** Corners become vertices. Faces that meet at less than `crease` degrees share a soft normal. No normal points behind its own face. */
function finish({ polys }, crease = 50) {
  const key = (p) => p.map((x) => Math.round(x * 2e4)).join();
  const least = Math.cos((crease * Math.PI) / 180);
  const faces = polys.map(({ p }) => { let n = [0, 0, 0]; for (let i = 1; i < p.length - 1; i++) n = add(n, cross(sub(p[i], p[0]), sub(p[i + 1], p[0]))); return { n, d: unit(n) }; });
  const around = new Map();
  polys.forEach(({ p }, f) => p.forEach((q) => { const k = key(q); if (!around.has(k)) around.set(k, []); around.get(k).push(f); }));
  const out = { pos: [], nrm: [], uv: [], index: [], corners: [] };
  const seen = new Map();
  polys.forEach(({ p, uv, n }, f) => {
    const ids = p.map((q, i) => {
      let own = n ? unit(n[i]) : unit(around.get(key(q)).filter((g) => dot(faces[g].d, faces[f].d) >= least).reduce((s, g) => add(s, faces[g].n), [0, 0, 0]));
      const ahead = dot(own, faces[f].d);
      if (ahead < 0.1) own = unit(add(own, faces[f].d, 0.2 - ahead));
      const id = `${key(q)}|${own.map((x) => Math.round(x * 500)).join()}|${uv[i].map((x) => Math.round(x * 2e4)).join()}`;
      if (!seen.has(id)) { seen.set(id, out.pos.length / 3); out.pos.push(...q); out.nrm.push(...own); out.uv.push(...uv[i]); }
      return seen.get(id);
    });
    // Cut a bent quad along the line that leaves both halves on its outer side.
    const front = (a, b, c) => dot(cross(sub(p[b], p[a]), sub(p[c], p[a])), faces[f].n);
    const turn = ids.length === 4 && Math.min(front(1, 2, 3), front(1, 3, 0)) > 0 && Math.min(front(0, 1, 2), front(0, 2, 3)) <= 0 ? 1 : 0;
    for (let i = 1; i < ids.length - 1; i++) out.index.push(ids[turn], ids[(i + turn) % ids.length], ids[(i + 1 + turn) % ids.length]);
  });
  return out;
}

/** The dense mesh. `detail(u, v, p)` gives `h` (metres outward), `c` (linear colour) and `r` (roughness). */
function dense(surface, nu, nv, detail, { u = [0, 1], v = [0, 1] } = {}) {
  const out = { pos: [], fv: [], fs: [], paint: [], rough: [] };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const [a, b] = [lerp(u[0], u[1], i / nu), lerp(v[0], v[1], j / nv)];
    let p = surface(a, b);
    const { h = 0, c, r = 0.8 } = detail(a, b, p);
    if (h) { const n = outward(surface, a, clamp(b, 0.002, 0.998)); if (n) p = add(p, n, h); }
    out.pos.push(...p); out.paint.push(...c); out.rough.push(r);
  }
  const w = nu + 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; out.fv.push(a, a + 1, a + w + 1, a + w); out.fs.push(4); }
  return out;
}
const pile = (list) => {
  const out = { pos: [], fv: [], fs: [], paint: [], rough: [] };
  for (const m of list) { const base = out.pos.length / 3; for (const x of m.pos) out.pos.push(x); for (const x of m.fv) out.fv.push(base + x); for (const x of m.fs) out.fs.push(x); for (const x of m.paint) out.paint.push(x); for (const x of m.rough) out.rough.push(x); }
  return out;
};

/**
 * One picture on the sheet: the dense shapes are baked to the light one. `cut` marks a card, whose empty places are cut out.
 * `back` is the colour that lies behind the leaves, so that no dark line shows at their edge.
 */
const tile = (name, low, high, more = {}) => ({ name, low, high: Array.isArray(high) ? pile(high) : high, cage: 0.02, reach: 0.06, cut: null, ...more });
/** A card of `w` by `h` metres with sprays on it. `shapes` holds dense leaves, all of them within the card and near z = 0. */
function card(name, rect, w, h, shapes, back) {
  const behind = dense(flat(w * 1.02, h * 1.02), 1, 1, () => ({ c: back, r: 0.95 }));
  for (let i = 2; i < behind.pos.length; i += 3) behind.pos[i] = -0.09;
  return tile(name, lay(mesh(), flat(w, h), 1, 1, rect), shapes, { cut: behind, cage: 0.2, reach: 0.4 });
}

// ---------------------------------------------------------------------------
// Trees
// ---------------------------------------------------------------------------

/** Bark of a cylinder: long furrows that turn with the wood. `skin` holds the colours of ridge, furrow and lichen. */
const bark = ({ deep, around = 5, along = 1.1, twist = 0, skin, rough = [0.93, 0.8], seed = 0 }) => (u, v, p, tall = 1) => {
  const a = (u + twist * v) * TAU, y = v * tall;
  const [x, z] = [Math.cos(a) * around, Math.sin(a) * around];
  const wide = ridges(x * 0.5 + seed, y * along, z * 0.5, 2), fine = ridges(x * 1.7 + seed, y * along * 3.1, z * 1.7 + 7, 3);
  const grain = fbm(x * 5, y * 16, z * 5 + seed, 3);
  const h = 0.62 * wide + 0.3 * fine + 0.08 * grain;
  const lichen = ramp(fbm(x * 0.8 + 31, y * 2.2, z * 0.8 + seed, 4), 0.56, 0.68) * ramp(h, 0.35, 0.7);
  let c = mix(skin.furrow, skin.ridge, ramp(h, 0.12, 0.72));
  c = mix(c, skin.lichen, lichen * 0.5);
  return { h: (h - 0.55) * deep, c: mul(c, 0.82 + 0.36 * grain), r: lerp(rough[0], rough[1], h) };
};
const OLIVE_BARK = { ridge: [0.33, 0.285, 0.225], furrow: [0.075, 0.058, 0.042], lichen: [0.42, 0.41, 0.35] };

/** Leaves along a twig, in pairs that turn a quarter from node to node, as those of the olive do. */
function oliveSpray({ w, h, seed, twigs }) {
  const roll = dice(seed);
  const parts = [];
  const stem = (line, r) => parts.push(dense(tube(line, () => r, { frames: 12 }), 5, 10, () => ({ c: [0.21, 0.19, 0.13], r: 0.9 })));
  const inside = (p) => Math.abs(p[0]) < w * 0.47 && Math.abs(p[1]) < h * 0.475;
  const twig = (from, to, sag, spacing) => {
    const line = curve([from, add(mix(from, to, 0.5), [sag, 0, 0.012]), to]);
    stem(line, 0.0035);
    const length = len(sub(to, from));
    const n = Math.max(3, Math.round(length / spacing));
    for (let i = 1; i <= n; i++) {
      const t = i / n, at = line(t), along = unit(sub(line(Math.min(1, t + 0.02)), line(Math.max(0, t - 0.02))));
      const pairs = i === n ? [0, 1, -1] : [1, -1];
      for (const s of pairs) {
        const spread = s * roll(0.55, 1.05);
        const across = unit(cross(along, [0, 0, 1]));
        const way = unit(add(mul(along, Math.cos(spread)), across, Math.sin(spread)));
        const long = roll(0.085, 0.125) * (i === n ? 0.85 : 1), wide = long * roll(0.2, 0.26);
        if (!inside(add(at, way, long))) continue;
        // The olive shows its silver side wherever the wind has turned a leaf.
        const under = roll() < 0.3;
        const tone = roll(0.8, 1.2);
        const [face, rib] = under ? [[0.36, 0.4, 0.3], [0.45, 0.48, 0.36]] : [[0.135, 0.18, 0.078], [0.27, 0.32, 0.17]];
        const tilt = [roll(-0.42, 0.42), roll(-0.42, 0.42), 1];
        const [x, y, z] = axes(way, tilt);
        const leaf = moved(blade({ long, wide, fold: 0.3, bend: roll(-0.25, 0.35), belly: 0.5, tip: 0.9 }), [x, y, z], add(at, [0, 0, roll(-0.02, 0.03)]));
        parts.push(dense(leaf, 4, 7, (u, v) => {
          const mid = 1 - ramp(Math.abs(u * 2 - 1), 0.06, 0.24);
          return { c: mul(mix(face, rib, mid * 0.8), tone * (0.9 + 0.2 * v)), r: under ? 0.97 : 0.9 };
        }));
      }
    }
  };
  for (const [from, to, sag, spacing] of twigs) twig(from.map((x, i) => x * (i ? h : w)).concat(0), to.map((x, i) => x * (i ? h : w)).concat(0), sag * w, spacing ?? 0.034);
  return parts;
}
/** Four sprays on cards of 0.78 by 1.04 m. The numbers are parts of the card: [from], [to], bow, distance of the leaf pairs. */
const OLIVE_SPRAYS = [
  [[[0, -0.46], [0.04, 0.4], 0.05], [[0, -0.34], [-0.36, 0.02], -0.05], [[0.02, -0.22], [0.37, 0.12], 0.05], [[0.03, -0.05], [-0.32, 0.3], -0.03], [[0.04, 0.06], [0.3, 0.36], 0.04], [[0, -0.42], [0.3, -0.24], 0.02], [[0, -0.4], [-0.3, -0.26], 0]],
  [[[-0.1, -0.46], [0.1, 0.42], -0.06], [[-0.08, -0.3], [0.36, -0.08], 0.02], [[-0.1, -0.2], [-0.4, 0.14], -0.04], [[-0.04, 0], [0.38, 0.24], 0.03], [[0, 0.1], [-0.28, 0.38], -0.03], [[-0.1, -0.4], [-0.36, -0.2], 0], [[-0.08, -0.42], [0.26, -0.34], 0]],
  [[[0.08, -0.46], [-0.06, 0.42], 0.07], [[0.1, -0.32], [-0.34, -0.12], -0.02], [[0.1, -0.22], [0.4, 0.04], 0.03], [[0.05, -0.02], [-0.36, 0.2], -0.04], [[0.04, 0.08], [0.34, 0.3], 0.03], [[0, 0.2], [0.18, 0.44], 0.02], [[0.1, -0.4], [0.38, -0.26], 0.02]],
  [[[0, -0.46], [-0.16, 0.36], -0.05], [[0, -0.46], [0.2, 0.38], 0.05], [[-0.04, -0.2], [-0.4, 0], -0.03], [[0.06, -0.2], [0.4, 0], 0.03], [[-0.1, 0], [-0.36, 0.26], -0.02], [[0.12, 0.02], [0.4, 0.24], 0.02], [[0, -0.36], [-0.34, -0.28], 0], [[0, -0.36], [0.34, -0.3], 0]],
];

/**
 * Cards in clumps at the ends of the boughs. A card faces out of its clump and out of the crown, and its corners carry the
 * normals of a round crown: the light then falls over the whole tree, and not on each flat card by itself.
 */
function crown({ clumps, middle, rects, w, h, seed, up = 0.35, lean = 0.55, own = 0.5 }) {
  const roll = dice(seed);
  const m = mesh();
  for (const { at, r, n, size = 1 } of clumps) {
    for (let i = 0; i < n; i++) {
      // Even over the ball of the clump, by the golden angle.
      const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + roll(6);
      const way = unit([Math.sqrt(1 - y * y) * Math.cos(a), y * 0.85 + 0.12, Math.sqrt(1 - y * y) * Math.sin(a)]);
      const out = unit(add(add(mul(way, own), unit(sub(at, middle)), 0.45), [0, 1, 0], up));
      const face = unit(add(out, [roll(-lean, lean), roll(-lean, lean), roll(-lean, lean)]));
      const [x, yy, z] = axes(add([roll(-1, 1), roll(0.1, 1.3), roll(-1, 1)], way, 0.5), face);
      const centre = add(at, way, r * roll(0.62, 1));
      const k = size * roll(0.86, 1.12), flip = roll() < 0.5;
      const rect = rects[Math.floor(roll(rects.length))];
      const [x0, y0, x1, y1] = rect;
      lay(m, moved(flat(w, h), [x, yy, z], centre, k), 1, 1, flip ? [x1, y0, x0, y1] : rect, {
        normal: (p) => unit(add(add(mul(unit(sub(p, at)), own), unit(sub(p, middle)), 0.7), [0, 1, 0], 0.25)),
      });
    }
  }
  return m;
}
/** A card that is seen from behind shows its back. Turn each so that its front looks out of the crown. */
const faceOut = (m) => { for (const q of m.polys) { if (!q.n) continue; const n = cross(sub(q.p[1], q.p[0]), sub(q.p[2], q.p[0])); if (dot(n, q.n.reduce((s, x) => add(s, x), [0, 0, 0])) < 0) { q.p.reverse(); q.uv.reverse(); q.n.reverse(); } } return m; };

const OLIVE_RECTS = [[0.25, 0.5, 0.625, 1], [0.625, 0.5, 1, 1], [0.25, 0, 0.625, 0.5], [0.625, 0, 1, 0.5]];
const TRUNK_RECT = [0.004, 0.256, 0.246, 0.998], LIMB_RECT = [0.004, 0.004, 0.246, 0.246];
const oliveCards = () => OLIVE_SPRAYS.map((twigs, i) => card(`spray${i}`, OLIVE_RECTS[i], 0.78, 1.04, oliveSpray({ w: 0.78, h: 1.04, seed: 11 + i * 7, twigs }), [0.15, 0.19, 0.095]));

/** The trunk and limbs. The trunk has a picture of its own. All limbs share one piece of bark. */
function woodOf({ trunk, trunkSides, trunkRings, limbs, deep, skin = OLIVE_BARK, seed, twist = 0.35, hollow = null }) {
  const [line, radius, tall] = trunk;
  const surface = tube(line, radius);
  const m = lay(mesh(), surface, trunkSides, trunkRings.length - 1, TRUNK_RECT, { vs: trunkRings });
  const low = join(m);
  const coat = bark({ deep, around: 4.6, along: 1.5, twist: twist, skin, seed });
  const tiles = [tile('trunk', low, dense(surface, 220, 300, (u, v, p) => {
    const d = coat(u, v, p, tall);
    if (hollow) {
      for (const [hu, hv, wu, wv, sink] of hollow) {
        const du = ((u - hu + 1.5) % 1) - 0.5;
        const e = Math.hypot(du / wu, (v - hv) / wv) + (fbm(u * 9, v * 14, seed, 3) - 0.5) * 0.4;
        const pit = 1 - ramp(e, 0.55, 1), lip = ramp(e, 0.85, 1.05) * (1 - ramp(e, 1.1, 1.5));
        d.h = d.h * (1 - pit) - sink * pit + lip * deep * 0.7;
        d.c = mix(d.c, [0.022, 0.016, 0.011], pit * 0.94);
      }
    }
    return d;
  }), { cage: deep * 2.6 + (hollow ? 0.05 : 0.02), reach: deep * 7 + (hollow ? 0.34 : 0.05) })];
  const rod = tube((t) => [0, t * 1.5, 0], () => 0.09);
  const limbCoat = bark({ deep: deep * 0.45, around: 3.2, along: 1.6, twist: 0.2, skin, seed: seed + 5 });
  tiles.push(tile('limb', lay(mesh(), rod, 12, 6, LIMB_RECT), dense(rod, 90, 160, (u, v, p) => limbCoat(u, v, p, 1.5)), { cage: 0.03, reach: 0.07 }));
  for (const { points, r, sides, segs } of limbs) {
    const at = curve(points);
    lay(m, tube(at, (v) => lerp(r[0], r[1], v ** 0.8)), sides, segs, LIMB_RECT);
  }
  return { wood: m, tiles };
}

const treeParts = (kind, wood, first, more) => [
  { node: `${kind}_bark`, material: 'bark', mesh: finish(wood, 80) },
  { node: `${kind}_canopy`, material: 'foliage', mesh: finish(faceOut(first)) },
  // Only the hd model has these cards.
  ...(more ? [{ node: `${kind}_canopy_more`, material: 'foliage', mesh: finish(faceOut(more)) }] : []),
];
const TREE_MATERIALS = { bark: { rough: 1, solid: true }, foliage: { rough: 0.86, cut: true } };

/** The trunk ends in a round knuckle between the limbs. */
const crownOff = (v) => Math.sqrt(Math.max(0.02, 1 - ramp(v, 0.86, 1.02) ** 2));

function olive() {
  const root = (v, a) => 1 + 0.75 * (1 - ramp(v, 0, 0.34)) * (0.55 + 0.45 * Math.cos(a * 4 + 0.6 + v * 2)) + 0.13 * Math.cos(a * 3 - v * 5) * (1 - v * 0.5);
  const line = curve([[0.05, -0.066, 0.02], [0, 0.35, 0], [-0.07, 0.85, 0.05], [0.03, 1.3, -0.02], [0.04, 1.62, -0.02]]);
  const limbs = [
    // Three limbs, then two boughs from each.
    { points: [[0.0, 1.32, 0.0], [0.4, 1.95, 0.2], [0.86, 2.62, 0.38], [1.12, 3.25, 0.5]], r: [0.155, 0.05], sides: 6, segs: 4 },
    { points: [[0.0, 1.3, 0.02], [-0.42, 1.92, 0.34], [-0.72, 2.5, 0.72], [-0.86, 3.3, 0.9]], r: [0.15, 0.048], sides: 6, segs: 4 },
    { points: [[0.03, 1.36, -0.03], [-0.1, 2.05, -0.46], [-0.22, 2.7, -0.86], [-0.2, 3.35, -1.08]], r: [0.15, 0.048], sides: 6, segs: 4 },
    { points: [[0.52, 2.12, 0.25], [0.66, 2.7, -0.22], [0.9, 3.15, -0.62]], r: [0.062, 0.026], sides: 4, segs: 2 },
    { points: [[-0.5, 2.05, 0.42], [-1.0, 2.55, 0.12], [-1.34, 3.05, -0.1]], r: [0.062, 0.026], sides: 4, segs: 2 },
    { points: [[-0.12, 2.15, -0.52], [0.1, 2.9, -0.2], [0.05, 3.35, 0.06]], r: [0.06, 0.026], sides: 4, segs: 2 },
    { points: [[-0.66, 2.36, 0.62], [-0.2, 2.85, 1.02], [0.2, 3.1, 1.3]], r: [0.052, 0.022], sides: 4, segs: 2 },
  ];
  const { wood, tiles } = woodOf({
    trunk: [line, (v, a) => lerp(0.225, 0.165, v) * root(v, a) * crownOff(v), 1.7], trunkSides: 9, trunkRings: [0, 0.1, 0.24, 0.46, 0.72, 0.92, 1], limbs, deep: 0.034, seed: 3,
  });
  const clump = (at, r, n, size) => ({ at, r, n, size });
  const [first, more] = [0, 1].map((k) => [
    clump([1.24, 3.5, 0.5], 0.56, [26, 15][k]), clump([-0.92, 3.6, 0.98], 0.56, [26, 15][k]), clump([-0.2, 3.62, -1.2], 0.56, [26, 15][k]),
    clump([1.02, 3.32, -0.78], 0.52, [24, 13][k]), clump([-1.5, 3.3, -0.16], 0.52, [24, 13][k]), clump([0.06, 4.2, 0.04], 0.62, [30, 16][k]),
    clump([0.32, 3.36, 1.42], 0.5, [22, 12][k]), clump([0.66, 4.12, 0.2], 0.5, [20, 11][k]), clump([-0.6, 4.12, -0.3], 0.5, [20, 11][k]), clump([-0.95, 3.5, -0.98], 0.42, [17, 9][k]),
  ]);
  const crownOf = (clumps, seed) => crown({ clumps, middle: [0, 3.0, 0], rects: OLIVE_RECTS, w: 0.78, h: 1.04, seed });
  return { kind: 'olive', asset: 'judean_olive_sculpt', tiles: [...tiles, ...oliveCards()], parts: treeParts('olive', wood, crownOf(first, 5), crownOf(more, 77)), materials: TREE_MATERIALS, shade: { reach: 1.5, floor: 0.34 } };
}

function gnarled() {
  const root = (v, a) => 1 + 0.62 * (1 - ramp(v, 0, 0.42)) * (0.5 + 0.5 * Math.cos(a * 5 + 1.1 - v * 3)) + 0.2 * Math.cos(a * 3 + v * 6) * (1 - 0.4 * v) + 0.1 * Math.cos(a * 7 - v * 4);
  const line = curve([[0.1, 0, 0], [0.02, 0.4, 0.03], [-0.1, 0.9, 0], [0.02, 1.4, -0.05], [0.12, 1.86, -0.02]]);
  const limbs = [
    { points: [[0.1, 1.5, 0], [0.72, 2.1, 0.12], [1.3, 2.42, -0.06], [1.86, 3.0, 0.1]], r: [0.27, 0.075], sides: 7, segs: 5 },
    { points: [[0.02, 1.45, 0.02], [-0.44, 2.14, 0.4], [-0.66, 2.7, 0.92], [-1.0, 3.42, 1.06]], r: [0.25, 0.07], sides: 7, segs: 5 },
    { points: [[0.05, 1.5, -0.06], [-0.26, 2.25, -0.52], [-0.2, 2.86, -1.02], [-0.52, 3.5, -1.3]], r: [0.25, 0.066], sides: 7, segs: 5 },
    { points: [[0.12, 1.6, 0], [0.3, 2.5, 0.08], [0.06, 3.2, -0.06], [0.3, 4.1, 0.0]], r: [0.2, 0.05], sides: 6, segs: 4 },
    { points: [[1.12, 2.36, 0.0], [1.5, 2.62, 0.62], [1.76, 3.2, 1.0]], r: [0.105, 0.04], sides: 5, segs: 3 },
    { points: [[1.3, 2.44, -0.05], [1.62, 2.72, -0.66], [1.66, 3.3, -1.04]], r: [0.1, 0.038], sides: 5, segs: 3 },
    { points: [[-0.55, 2.4, 0.62], [-1.12, 2.8, 0.36], [-1.5, 3.4, 0.1]], r: [0.095, 0.036], sides: 5, segs: 3 },
    { points: [[-0.24, 2.55, -0.74], [0.32, 2.96, -1.1], [0.68, 3.5, -1.3]], r: [0.09, 0.034], sides: 5, segs: 3 },
    { points: [[-0.68, 2.84, 0.96], [-0.1, 3.12, 1.3], [0.3, 3.5, 1.42]], r: [0.08, 0.03], sides: 4, segs: 3 },
  ];
  const { wood, tiles } = woodOf({
    trunk: [line, (v, a) => lerp(0.42, 0.33, v) * root(v, a) * crownOff(v), 1.95], trunkSides: 14, trunkRings: [0, 0.08, 0.19, 0.33, 0.5, 0.68, 0.84, 0.94, 1], limbs, deep: 0.06, seed: 19, twist: 0.5,
    // The heart of an old olive rots away, and the tree lives on in its shell. [round the trunk, up, half sizes, depth]
    hollow: [[0.76, 0.36, 0.085, 0.17, 0.16], [0.2, 0.62, 0.045, 0.06, 0.09], [0.48, 0.3, 0.035, 0.05, 0.07]],
  });
  const clump = (at, r, n) => ({ at, r, n });
  const [first, more] = [0, 1].map((k) => [
    clump([2.0, 3.36, 0.1], 0.58, [26, 26][k]), clump([1.8, 3.5, 1.08], 0.52, [22, 20][k]), clump([1.72, 3.56, -1.12], 0.52, [22, 20][k]),
    clump([-1.08, 3.72, 1.14], 0.56, [24, 22][k]), clump([-0.58, 3.8, -1.36], 0.56, [24, 22][k]), clump([-1.52, 3.64, 0.08], 0.5, [20, 18][k]),
    clump([0.76, 3.8, -1.3], 0.48, [18, 16][k]), clump([0.36, 3.78, 1.44], 0.5, [20, 18][k]), clump([0.32, 4.36, 0.0], 0.62, [28, 24][k]),
    clump([1.1, 4.12, 0.36], 0.52, [20, 18][k]), clump([-0.62, 4.22, 0.1], 0.54, [20, 18][k]), clump([0.98, 3.98, -0.6], 0.46, [15, 14][k]),
  ]);
  const crownOf = (clumps, seed) => crown({ clumps, middle: [0.3, 2.9, 0], rects: OLIVE_RECTS, w: 0.78, h: 1.04, seed });
  return { kind: 'gnarled', asset: 'judean_olive_gnarled_sculpt', tiles: [...tiles, ...oliveCards()], parts: treeParts('olive_gnarled', wood, crownOf(first, 23), crownOf(more, 59)), materials: TREE_MATERIALS, shade: { reach: 1.6, floor: 0.32 } };
}

/** Sprays of the cypress: soft twigs that all climb, thick with scale leaves. */
function cypressSpray({ w, h, seed, tip = false }) {
  const roll = dice(seed);
  const parts = [];
  const twig = (from, way, long, wide, tone) => {
    const [x, y, z] = axes(way, [roll(-0.5, 0.5), roll(-0.5, 0.5), 1]);
    const end = add(from, y, long);
    if (Math.abs(end[0]) > w * 0.47 || end[1] > h * 0.48 || Math.abs(from[0]) > w * 0.47) return;
    parts.push(dense(moved(blade({ long, wide, fold: -0.5, belly: 0.35, tip: 0.8, bend: roll(-0.3, 0.3) }), [x, y, z], add(from, [0, 0, roll(-0.03, 0.04)])), 4, 6, (u, v) => {
      // Small overlapping scales along each twig.
      const scale = 0.5 + 0.5 * Math.sin(v * 38 + Math.abs(u - 0.5) * 9);
      return { c: mul(mix([0.03, 0.052, 0.02], [0.1, 0.15, 0.056], 0.35 * scale + 0.65 * v), tone), r: 0.95 };
    }));
  };
  const n = tip ? 24 : 21;
  for (let i = 0; i <= n; i++) {
    const t = i / n, y = lerp(-0.47, tip ? 0.34 : 0.28, t) * h;
    // The outline of a flame: full below the middle, and pointed above.
    const reach = w * 0.46 * (tip ? Math.min(1, 0.25 + t * 2.4) * Math.sqrt(1 - t) * 0.8 + 0.05 : Math.sin(Math.PI * (0.07 + 0.86 * t ** 0.85)) ** 1.15 * roll(0.72, 1.04));
    const sway = 0.03 * w * Math.sin(t * 7 + seed);
    for (const s of [-1, 1]) {
      const out = [s * roll(0.34, 0.62), 1, 0];
      const long = reach / 0.48;
      const steps = Math.max(2, Math.round(long / 0.045));
      for (let k = 0; k < steps; k++) {
        const at = add([sway, y, 0], unit(out), (k / steps) * long * 0.86);
        const tone = roll(0.7, 1.3) * lerp(0.75, 1.15, k / steps);
        for (const side of [-1, 1]) twig(at, add(out, [side * roll(0.1, 0.5), roll(0, 0.5), 0]), roll(0.09, 0.19), roll(0.02, 0.031), tone);
      }
    }
    twig([sway, y, 0], [roll(-0.15, 0.15), 1, 0], 0.17, 0.036, 1);
  }
  return parts;
}

function cypress() {
  const TRUNK = [0.004, 0.504, 0.121, 0.996], CORE = [0.004, 0.004, 0.121, 0.496];
  const RECTS = [[0.125, 0.5, 0.5625, 1], [0.5625, 0.5, 1, 1], [0.125, 0, 0.5625, 0.5], [0.5625, 0, 1, 0.5]];
  const [w, h] = [0.98, 1.12];
  const roll = dice(41);
  const line = curve([[0, 0, 0], [0.02, 1, 0.01], [0, 2, 0], [0, 3, 0]]);
  const surface = tube(line, (v, a) => lerp(0.19, 0.12, v) * (1 + 0.5 * (1 - ramp(v, 0, 0.16)) * (0.6 + 0.4 * Math.cos(a * 4))));
  const wood = lay(mesh(), surface, 7, 3, TRUNK, { vs: [0, 0.1, 0.4, 1] });
  const coat = bark({ deep: 0.018, around: 3.4, along: 1.2, twist: 0.12, skin: { ridge: [0.28, 0.2, 0.145], furrow: [0.08, 0.052, 0.036], lichen: [0.33, 0.3, 0.25] }, seed: 8 });
  /** How far the crown reaches at a height. */
  const wide = (y) => 0.98 * Math.min(1, 0.7 + 0.3 * ramp(y, 0.15, 2.2)) * (1 - ramp(y, 3.4, 12.4) ** 1.25 * 1.02) * (1 + 0.05 * Math.sin(y * 2.1));
  // Dark twigs inside, so that no sky shows through the middle of the spire.
  const inner = (u, v) => { const y = lerp(0.35, 10.2, v), a = u * TAU, r = v > 0.999 || v < 0.001 ? 0.02 : wide(y) * 0.6 * (1 + 0.1 * Math.sin(a * 3 + y)); return [Math.cos(a) * r, y, -Math.sin(a) * r]; };
  const rod = tube((t) => [0, t * 1.3, 0], () => 0.35);
  const tiles = [
    tile('trunk', join(wood), dense(surface, 120, 200, (u, v, p) => coat(u, v, p, 3)), { cage: 0.05, reach: 0.12 }),
    tile('core', lay(mesh(), rod, 14, 4, CORE), dense(rod, 160, 180, (u, v) => {
      const a = u * TAU, k = ridges(Math.cos(a) * 5, v * 6, Math.sin(a) * 5, 3) * 0.7 + 0.3 * fbm(Math.cos(a) * 16, v * 14, Math.sin(a) * 16, 2);
      return { h: k * 0.04, c: mix([0.02, 0.034, 0.014], [0.07, 0.11, 0.045], k), r: 0.95 };
    }), { cage: 0.07, reach: 0.13 }),
    ...RECTS.map((rect, i) => card(`spray${i}`, rect, w, h, cypressSpray({ w, h, seed: 5 + i * 13, tip: i === 3 }), [0.055, 0.085, 0.032])),
  ];
  const crownOf = (rows, each, turn, size) => {
    const m = mesh();
    for (let j = 0; j < rows; j++) {
      const f = j / (rows - 1), y = lerp(0.46, 10.05, f ** 0.94), r = wide(y);
      const n = Math.max(3, Math.round(each * (0.42 + 0.58 * r)));
      for (let i = 0; i < n; i++) {
        const a = ((i + (j % 2) * 0.5 + turn + roll(-0.16, 0.16)) / n) * TAU;
        const way = [Math.cos(a), 0, Math.sin(a)];
        const k = size * lerp(0.86, 1.1, r) * roll(0.82, 1.16);
        // Each spray leans out at its tip, and lies over the foot of the one above it.
        const slope = (wide(y + 0.6) - wide(y - 0.6)) / 1.2;
        const upward = unit(add([0, 1, 0], way, slope + roll(-0.02, 0.24)));
        const face = unit(add(way, [-way[2] * roll(-0.4, 0.4), roll(-0.1, 0.15), way[0] * roll(-0.4, 0.4)]));
        const spot = add([0, y + roll(-0.3, 0.3), 0], way, Math.max(0.02, r * roll(0.6, 0.86)));
        const rect = RECTS[f > 0.9 ? 3 : Math.floor(roll(3))], [x0, y0, x1, y1] = rect;
        lay(m, moved(flat(w, h), axes(upward, face), spot, k), 1, 1, roll() < 0.5 ? [x1, y0, x0, y1] : rect, { normal: (p) => unit([p[0] - way[0] * 0.12, 0.16 + 0.05 * roll(), p[2] - way[2] * 0.12]) });
      }
    }
    return m;
  };
  // The picture of the core goes up on one ring and down on the next, so each ring has the whole of it.
  const coreLines = [0, 0.1, 0.25, 0.45, 0.65, 0.85, 1];
  const first = join(lay(mesh(), inner, 8, 6, CORE, { vs: coreLines, uvs: (u, v) => [u, coreLines.indexOf(v) % 2 ? 0.98 : 0.02] }), crownOf(18, 14, 0, 1));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI;
    lay(first, moved(flat(w * 0.62, h), axes([0.02, 1, 0], [Math.cos(a), 0, Math.sin(a)]), [0, 10.72, 0], 1), 1, 1, RECTS[3], { normal: (p) => unit([p[0] * 2 + Math.cos(a) * 0.4, 0.4, p[2] * 2 + Math.sin(a) * 0.4]) });
  }
  return { kind: 'cypress', asset: 'judean_cypress_sculpt', tiles, parts: treeParts('cypress', wood, first, crownOf(12, 13, 0.4, 0.92)), materials: TREE_MATERIALS, shade: { reach: 0.9, floor: 0.34 } };
}

/** A frond of the date palm, seen from above: a ribbed stalk and two rows of narrow, folded leaflets. */
function palmFrond({ w, h, seed }) {
  const roll = dice(seed);
  const rib = (t) => [0, lerp(-0.485, 0.4, t) * h, 0.012];
  const parts = [dense(tube(rib, (v) => lerp(0.028, 0.006, v)), 8, 30, (u) => ({ c: mul([0.33, 0.34, 0.12], 0.75 + 0.35 * Math.sin(u * TAU)), r: 0.82 }))];
  const n = 62;
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const t = lerp(0.13, 1, (i + roll(-0.2, 0.2)) / n), at = rib(clamp(t));
    // Short thorns at the foot, the longest leaflets in the middle, and a pointed end.
    const reach = w * 0.47 * (t < 0.24 ? 0.3 + 2.4 * (t - 0.13) : Math.sin(Math.PI * (0.32 + 0.66 * t)) ** 0.7 + 0.12);
    const lean = lerp(0.95, 0.3, t);
    const way = [s * Math.cos(Math.atan(lean)), Math.sin(Math.atan(lean)), roll(-0.16, 0.16)];
    let long = reach / Math.max(0.35, Math.abs(unit(way)[0]));
    long = Math.min(long, (h * 0.485 - at[1]) / Math.max(0.05, unit(way)[1]), 0.62) * roll(0.9, 1);
    const tone = roll(0.75, 1.25), dry = roll() < 0.06;
    parts.push(dense(moved(blade({ long, wide: roll(0.03, 0.04), fold: 0.55, belly: 0.3, tip: 0.7, bend: roll(0, 0.22) }), axes(way, [roll(-0.35, 0.35), 0.1, 1]), at), 4, 9, (u, v) => {
      const mid = 1 - ramp(Math.abs(u * 2 - 1), 0.05, 0.3);
      const green = mix([0.115, 0.165, 0.062], [0.22, 0.27, 0.115], mid * 0.7 + 0.2 * v);
      return { c: mul(mix(green, [0.4, 0.32, 0.16], dry ? 0.8 : ramp(v, 0.86, 1) * 0.6), tone), r: 0.88 };
    }));
  }
  return parts;
}

function palm() {
  const TRUNK = [0.004, 0.254, 0.292, 0.996], DATES = [0.004, 0.004, 0.292, 0.246];
  const RECTS = [[0.3, 0, 0.65, 1], [0.65, 0, 1, 1]];
  const [w, h] = [1.16, 3.3];
  const roll = dice(97);
  const top = 7.3;
  const line = curve([[0.06, -0.1, 0], [0, 1.6, 0.02], [-0.06, 3.6, 0], [0.02, 5.6, -0.03], [0.1, top, 0]]);
  const surface = tube(line, (v, a) => (lerp(0.235, 0.185, ramp(v, 0, 0.7)) + 0.14 * (1 - ramp(v, 0, 0.07)) * (0.8 + 0.2 * Math.cos(a * 6)) + 0.09 * ramp(v, 0.84, 0.96)) * Math.sqrt(Math.max(0.03, 1 - ramp(v, 0.975, 1.004) ** 2)));
  const wood = lay(mesh(), surface, 10, 8, TRUNK, { vs: [0, 0.035, 0.12, 0.34, 0.58, 0.82, 0.92, 0.975, 1] });
  // The scars of the old fronds stand in slanting rows. Each is a lozenge with a thick lower lip.
  const scars = (u, v) => {
    const y = v * 60, [s, t] = [u * 8 + y * 0.5, u * 8 - y * 0.5];
    const [fs, ft] = [s - Math.floor(s), t - Math.floor(t)];
    const edge = Math.min(fs, 1 - fs, ft, 1 - ft) * 2, low = (1 - fs + ft) / 2;
    const own = hash(Math.floor(s) % 8, Math.floor(t) % 8, 3);
    const grain = fbm(u * 60, v * 190, 2, 3), fresh = ramp(v, 0.8, 0.97);
    const lift = ramp(edge, 0.02, 0.42) * (0.3 + 0.7 * low) * (0.75 + 0.5 * own);
    const c = mix(mix([0.07, 0.05, 0.034], [0.34, 0.27, 0.19], lift), [0.36, 0.25, 0.12], fresh * 0.55 * lift);
    return { h: lift * lerp(0.03, 0.062, fresh) - 0.018, c: mul(c, 0.72 + 0.5 * grain), r: 0.93 };
  };
  const lump = ball([0.15, 0.3, 0.15]);
  const dates = [dense(lump, 24, 24, () => ({ c: [0.13, 0.06, 0.018], r: 0.8 }))];
  for (let i = 0; i < 170; i++) {
    const y = 1 - (2 * (i + 0.5)) / 170, a = i * 2.39996;
    const n = [Math.sqrt(1 - y * y) * Math.cos(a), y, Math.sqrt(1 - y * y) * Math.sin(a)];
    const at = [n[0] * 0.155, n[1] * 0.305, n[2] * 0.155], tone = roll(0.7, 1.25), ripe = roll();
    dates.push(dense(moved(ball([0.019, 0.029, 0.019]), axes([roll(-0.4, 0.4), -1, roll(-0.4, 0.4)], n), at), 12, 8, (u, v) => ({ c: mul(mix([0.72, 0.4, 0.07], [0.5, 0.19, 0.035], ripe), tone * (0.8 + 0.3 * v)), r: 0.55 })));
  }
  const tiles = [
    tile('trunk', join(wood), dense(surface, 240, 640, scars), { cage: 0.07, reach: 0.16 }),
    tile('dates', lay(mesh(), lump, 12, 8, DATES), dates, { cage: 0.05, reach: 0.12 }),
    ...RECTS.map((rect, i) => card(`frond${i}`, rect, w, h, palmFrond({ w, h, seed: 3 + i * 17 }), [0.15, 0.2, 0.08])),
  ];
  /** A frond climbs from the heart of the crown and bends down under its own weight. Its two halves stand like an open book. */
  const frond = (m, a, climb, size, rect, turn) => {
    const way = [Math.cos(a), 0, Math.sin(a)], side = [-Math.sin(a), 0, Math.cos(a)];
    const long = h * size, bow = lerp(0.62, 1.15, 1 - ramp(climb, -0.4, 1.3));
    const pts = [];
    let [out, up] = [0.13, 0];
    const steps = 24;
    for (let i = 0; i <= steps; i++) { pts.push([out, up]); const t = i / steps, e = climb - bow * t ** 1.5 * 1.25; out += (Math.cos(e) * long) / steps; up += (Math.sin(e) * long) / steps; }
    const spine = (t) => { const f = clamp(t) * steps, i = Math.min(steps - 1, Math.floor(f)); const [x, y] = mix(pts[i], pts[i + 1], f - i); return add([0.1, top - 0.12 + y, 0], way, x); };
    const half = (w * size) / 2;
    const surfaceOf = (u, v) => {
      const s = u * 2 - 1, c = spine(v), d = unit(sub(spine(Math.min(1, v + 0.03)), spine(Math.max(0, v - 0.03))));
      const over = unit(cross(side, d)), lift = add(mul(over, Math.sign(over[1]) || 1), [0, 0, 0]);
      const roll2 = turn * v;
      const across = add(mul(side, Math.cos(roll2)), lift, Math.sin(roll2));
      return add(add(c, across, -s * half * 0.93), lift, Math.abs(s) * half * 0.36);
    };
    // `lay` looks along u and v: the upper side of the frond must be the front.
    lay(m, surfaceOf, 2, 5, rect, { vs: [0, 0.16, 0.36, 0.57, 0.79, 1], normal: (p) => unit(add(mul(unit(sub(p, [0.1, top - 1.6, 0])), 0.8), [0, 1, 0], 0.6)) });
  };
  const crownOf = (n, seed, from, to) => {
    const m = mesh(), r = dice(seed);
    for (let i = 0; i < n; i++) frond(m, i * 2.39996 + r(-0.14, 0.14), lerp(from, to, (i + 0.5) / n) + r(-0.08, 0.08), r(0.9, 1.02) * lerp(0.86, 1, ramp(i / n, 0, 0.4)), RECTS[i % 2], r(-0.35, 0.35));
    return m;
  };
  const bunches = mesh();
  for (let i = 0; i < 6; i++) {
    const a = i * (TAU / 6) + 0.3 + roll(-0.2, 0.2), way = [Math.cos(a), 0, Math.sin(a)];
    const base = add([0.1, top - 0.16, 0], way, 0.16), end = add([0.1, top - 0.72 + roll(-0.1, 0.1), 0], way, roll(0.58, 0.7));
    const stalk = curve([base, add(add(mix(base, end, 0.5), way, 0.16), [0, 0.24, 0]), end]);
    lay(bunches, tube(stalk, () => 0.018), 3, 3, DATES, { uvs: (u, v) => [u * 0.1 + 0.4, 0.03 + v * 0.05] });
    lay(bunches, moved(lump, axes(add([0, 1, 0], way, -0.12), way), add(end, [0, -0.24, 0]), roll(0.9, 1.1)), 6, 4, DATES);
  }
  const parts = treeParts('palm', wood, crownOf(27, 7, 1.36, -0.42), crownOf(18, 31, 1.2, -0.62));
  parts.push({ node: 'palm_dates', material: 'dates', mesh: finish(bunches, 80) });
  return { kind: 'palm', asset: 'judean_date_palm_sculpt', tiles, parts, materials: { ...TREE_MATERIALS, dates: { rough: 0.8 } }, shade: { reach: 1.1, floor: 0.36 } };
}

// ---------------------------------------------------------------------------
// Ornaments of the Bayis, in amos
// ---------------------------------------------------------------------------

/** Beaten gold: shallow hammer marks that overlap, brighter where the hammer struck. The colour is that of the metal itself. */
const hammered = (scale, deep) => (p) => {
  const [x, y, z] = mul(p, scale);
  let near = 9;
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    const cell = [i + a, j + b, k + c];
    near = Math.min(near, Math.hypot(x - cell[0] - hash(...cell), y - cell[1] - hash(cell[0] + 9, cell[1], cell[2]), z - cell[2] - hash(cell[0], cell[1] + 5, cell[2])));
  }
  return { h: (Math.min(1, near) ** 2 - 0.4) * deep, near };
};
const GOLD = [0.86, 0.6, 0.2], WORN_GOLD = [0.6, 0.36, 0.09];
const goldAt = (relief, near) => ({ c: mix(WORN_GOLD, GOLD, clamp(0.35 + relief * 0.65 + (1 - near) * 0.12)), r: lerp(0.46, 0.27, clamp(relief + (1 - near) * 0.3)) });

/** Half the width of a vine leaf in five lobes, by the angle from its tip. */
const vineEdge = (a) => {
  const t = Math.abs(a);
  const lobes = [[0, 1, 0.34], [1.02, 0.86, 0.32], [2.05, 0.66, 0.34]].reduce((most, [at, reach, wide]) => Math.max(most, reach * Math.exp(-(((t - at) / wide) ** 2) * 0.62)), 0);
  return Math.max(0.44 * (1 - ramp(t, 2.5, 3.14) * 0.82), lobes) * (1 + 0.035 * Math.sin(t * 26));
};

function vine() {
  const BERRY = [0.004, 0.504, 0.496, 0.996], LEAF = [0.504, 0.504, 0.996, 0.996], CANE = [0.004, 0.004, 0.996, 0.246];
  const roll = dice(29);
  const beat = hammered(17, 0.0075);
  /** A leaf in polar lines: u goes round, v from the stalk to the edge. The veins of its lobes are raised, as in repousse. */
  const leafAt = (size, cup) => (u, v) => {
    const a = (u - 0.5) * TAU, r = vineEdge(a) * v * size;
    const wave = 0.05 * size * Math.sin(a * 5) * v * v;
    return [Math.sin(a) * r, Math.cos(a) * r, cup * size * (0.22 * (1 - v * v) - 0.1) + wave];
  };
  const veins = (u, v) => {
    const a = (u - 0.5) * TAU;
    let vein = 0;
    for (const at of [0, 1.02, -1.02, 2.05, -2.05]) {
      const off = Math.abs(a - at) * v;
      if (Math.abs(a - at) > 0.6) continue;
      vein = Math.max(vein, (1 - ramp(off, 0.012, 0.055)) * (1 - 0.6 * v));
      const side = Math.abs((v * 7 - Math.abs(a - at) * 6.5) % 1 - 0.5) * 2;
      vein = Math.max(vein, (1 - ramp(side, 0.05, 0.3)) * 0.36 * ramp(off, 0.03, 0.07) * (1 - ramp(Math.abs(a - at), 0.34, 0.5)) * ramp(v, 0.2, 0.4));
    }
    return vein;
  };
  const grape = ball([0.145, 0.158, 0.145]);
  const flatLeaf = leafAt(1, 1);
  const cane = tube((t) => [0, t * 2, 0], () => 0.05);
  const leafUv = (u, v) => { const [x, y] = flatLeaf(u, v); return [0.5 + x * 0.47, 0.5 + (y - 0.06) * 0.47]; };
  const tiles = [
    tile('grape', lay(mesh(), grape, 12, 8, BERRY), dense(grape, 110, 80, (u, v, p) => {
      const b = beat(mul(p, 1.5)), foot = 1 - ramp(v, 0.02, 0.1);
      return { h: b.h * 0.5 - foot * 0.012, ...goldAt(0.75 - foot * 0.9, b.near) };
    }), { cage: 0.03, reach: 0.07 }),
    tile('leaf', lay(mesh(), flatLeaf, 40, 4, LEAF, { uvs: leafUv }), dense(flatLeaf, 260, 90, (u, v, p) => {
      const b = beat(p), vein = veins(u, v);
      return { h: vein * 0.05 + b.h * 0.7, ...goldAt(vein * 0.6 + 0.45 - 0.35 * ramp(v, 0.9, 1), b.near) };
    }), { cage: 0.09, reach: 0.2 }),
    tile('cane', lay(mesh(), cane, 8, 4, CANE), dense(cane, 60, 240, (u, v) => {
      const a = u * TAU, k = ridges(Math.cos(a) * 1.8, v * 3, Math.sin(a) * 1.8, 2);
      return { h: (k - 0.5) * 0.014, ...goldAt(k, 0.6) };
    }), { cage: 0.02, reach: 0.05 }),
  ];
  const parts = { cane: mesh(), leaf: mesh(), berry: mesh() };
  const strand = (points, r, sides, segs) => lay(parts.cane, tube(curve(points), (v) => lerp(r[0], r[1], v)), sides, segs, CANE);
  strand([[0.03, 0.36, -0.02], [-0.02, 0.2, 0.05], [0.02, 0.02, 0.05], [0, -0.32, 0.02]], [0.062, 0.036], 7, 6);
  strand([[0.0, 0.0, 0.05], [0.22, -0.02, 0.1], [0.45, -0.18, 0.1]], [0.034, 0.02], 5, 4);
  // Two tendrils, each of which closes into a coil.
  for (const [from, s, r0, turns, seed] of [[[-0.03, 0.06, 0.05], -1, 0.13, 2.1, 0], [[0.03, 0.12, 0.04], 1, 0.1, 1.8, 1]]) {
    const hub = [s * (0.4 - seed * 0.02), -0.42 + seed * 0.62, 0.2 - seed * 0.06];
    const coil = (t) => { const a = -1.2 + t * turns * TAU, r = r0 * (1 - t * 0.78); return [hub[0] + s * Math.cos(a) * r, hub[1] + Math.sin(a) * r, hub[2] + t * 0.07]; };
    // It swings into the coil without a corner, where the tube would fold over itself.
    const into = add(coil(0), unit(sub(coil(0.01), coil(0))), -0.2);
    const pts = [0, 0.3, 0.55, 0.78].map((t) => mix(mix(from, into, t), mix(into, coil(0), t), t));
    for (let i = 0; i <= 26; i++) pts.push(coil(i / 26));
    strand(pts, [0.02, 0.009], 5, 30);
  }
  // Leaves: a wide one over the shoulder of the bunch on each side, and one that falls in front of the cane.
  const leafOn = (at, tip, face, size) => {
    const [x, y, z] = axes(tip, face);
    const top = lay(mesh(), leafAt(size, 1), 26, 3, LEAF, { vs: [0.02, 0.42, 0.78, 1], uvs: leafUv });
    // The back of the metal sheet closes the leaf. It lies a little behind the front and meets it at the edge.
    const back = lay(mesh(), (u, v) => { const p = leafAt(size, 1)(1 - u, v); return [p[0], p[1], p[2] - 0.045 * size * (1 - v ** 6)]; }, 26, 2, LEAF, { vs: [0.02, 0.6, 1], uvs: (u, v) => leafUv(1 - u, v) });
    parts.leaf = join(parts.leaf, place(join(top, back), [x, y, z], at));
  };
  leafOn([-0.13, 0.1, 0.12], [-0.8, -0.42, 0.05], [-0.25, 0.3, 1], 0.42);
  leafOn([0.17, 0.13, 0.1], [0.85, -0.1, 0], [0.3, 0.3, 1], 0.4);
  leafOn([0.0, 0.08, 0.2], [0.16, -1, 0.3], [0.1, 0.4, 1], 0.33);
  const berry = (at, k) => lay(parts.berry, moved(grape, axes([roll(-0.4, 0.4), 1, roll(-0.4, 0.4)], [0, 0, 1]), at, k), 7, 5, BERRY);
  for (let j = 0; j < 9; j++) {
    const t = j / 8.6, reach = 0.345 * Math.sin(Math.PI * Math.min(1, 0.36 + t * 0.5)) * (1 - t * 0.74) + 0.012;
    const n = j === 8 ? 1 : Math.max(2, Math.round((TAU * reach) / 0.235));
    for (let i = 0; i < n; i++) {
      const a = ((i + (j % 2) * 0.5) / n) * TAU + roll(-0.1, 0.1);
      const y = -0.2 - j * 0.148 + roll(-0.02, 0.02);
      berry([Math.sin(a) * reach * (n === 1 ? 0 : 1), Math.max(y, -1.372), Math.cos(a) * reach * 0.88], roll(0.9, 1.03) * (j > 6 ? 0.9 : 1));
    }
  }
  for (const [x, y, z] of [[0.41, -0.24, 0.16], [0.5, -0.36, 0.03], [0.46, -0.46, 0.18], [0.5, -0.62, 0.08], [0.42, -0.4, -0.06]]) berry([x, y, z], 0.86);
  return {
    kind: 'vine', asset: 'temple_golden_vine_cluster_sculpt', tiles, metal: 1, aoFloor: 0.35,
    parts: [
      { node: 'golden_vine_cluster', material: 'gold', mesh: finish(join(parts.berry), 85) },
      { node: 'golden_vine_leaves', material: 'gold', mesh: finish(parts.leaf, 75) },
      { node: 'golden_vine_tendrils', material: 'gold', mesh: finish(parts.cane, 85) },
    ],
    materials: { gold: { metal: 1 } }, shade: { reach: 0.5, floor: 0.4 },
  };
}

function relief() {
  const STEM = [0.004, 0.004, 0.296, 0.996], FOLD = [0.304, 0.504, 0.496, 0.996], PETAL = [0.504, 0.504, 0.746, 0.996], DATE = [0.754, 0.754, 0.996, 0.996], RIB = [0.304, 0.004, 0.396, 0.496];
  const cut = hammered(5, 0.03);
  const m = { stem: mesh(), fronds: mesh(), blossoms: mesh(), dates: mesh() };
  // The stem: rings of old frond bases, each cut to a row of points, and each stepping out over the one below it.
  const rings = 13, wideAt = (y) => lerp(0.52, 0.37, ramp(y, 0.7, 6.7));
  const stem = (u, v) => {
    const a = u * Math.PI, f = v * rings, i = Math.min(rings - 1, Math.floor(f + 1e-6)), s = clamp(f - i);
    // Three points on the half that shows.
    const zig = Math.abs(((u * 3 + (i % 2) * 0.5) % 1) - 0.5) * 2;
    const tooth = 0.17 * (1 - zig) * (v > 0.001 && v < 0.999 ? 1 : 0);
    const y = 0.72 + (f / rings) * 6.0 + tooth;
    const r = wideAt(y) * (0.9 + 0.19 * ramp(s, 0, 0.82) - (s > 0.9 ? 0.19 * ((s - 0.9) / 0.1) : 0));
    return [Math.cos(a) * r, y, Math.sin(a) * r * 1.18 - 0.02];
  };
  // Seen from the front, u runs from right to left on a half that is turned by `cos`. So the sides change places.
  const front = (f) => (u, v) => f(1 - u, v);
  const lines = [];
  for (let i = 0; i < rings; i++) lines.push(i / rings, (i + 0.88) / rings);
  lines.push(1);
  const halfPi = (profile, deep) => { const at = curve(profile); return front((u, v) => { const [r, y] = at(v), a = u * Math.PI; return [Math.cos(a) * r, y, Math.sin(a) * r * deep]; }); };
  const foot = halfPi([[1.0, 0], [0.98, 0.16], [0.8, 0.34], [0.62, 0.52], [0.5, 0.78]], 0.42);
  lay(m.stem, front(stem), 12, 0, STEM, { vs: lines, uvs: (u, v) => [u, 0.1 + v * 0.86] });
  lay(m.stem, foot, 12, 5, STEM, { uvs: (u, v) => [u, v * 0.1] });
  const collar = halfPi([[0.36, 6.5], [0.5, 6.62], [0.52, 6.8], [0.42, 6.98], [0.02, 7.06]], 0.9);
  lay(m.stem, collar, 10, 4, STEM, { uvs: (u, v) => [u, 0.9 + v * 0.08] });
  // Eleven fronds in a fan, as on the plain palm that stands farther off. Each leaflet has a ridge along its middle.
  const fold = (long, wide, high) => (u, v) => {
    const s = u * 2 - 1, w = wide * 0.5 * (v < 0.34 ? 0.62 + 0.38 * Math.sin((v / 0.34) * Math.PI * 0.5) : Math.cos(((v - 0.34) / 0.66) * Math.PI * 0.5) ** 0.72);
    return [s * w, v * long, high * (1 - Math.abs(s)) * (1 - 0.72 * v * v) - (Math.abs(s) > 0.99 ? 0.03 : 0)];
  };
  const unitFold = fold(1, 0.26, 0.08);
  const count = 11;
  for (let i = 0; i < count; i++) {
    const lean = ((i / (count - 1)) * 2 - 1) * 2, long = 3.02 - Math.abs(lean) * 0.22;
    const ahead = 0.17 - Math.abs(lean) * 0.05 + (i % 2 ? 0.05 : 0);
    const rib = (t) => { const a = lean * (0.55 + 0.55 * t); return [Math.sin(a) * long * t * 0.81, 6.72 + Math.cos(a) * long * t * 1.02, ahead + 0.13 * Math.sin(Math.PI * (0.12 + t * 0.86))]; };
    lay(m.fronds, tube(rib, (v) => lerp(0.075, 0.018, v)), 6, 6, RIB, {});
    const pairs = 11;
    for (let k = 0; k <= pairs; k++) {
      const t = 0.15 + (k / pairs) * 0.83, at = rib(t), next = rib(Math.min(1.02, t + 0.03)), along = unit([next[0] - at[0], next[1] - at[1], 0]);
      const reach = 0.7 * Math.sin(Math.PI * (0.16 + t * 0.76)) ** 0.7;
      for (const s of k === pairs ? [0] : [-1, 1]) {
        const out = [along[1] * s, -along[0] * s, 0];
        const way = unit(add(mul(along, s ? lerp(0.62, 0.95, t) : 1), out, s ? 1 : 0));
        const lift = fold(s ? reach : 0.36, 0.17, 0.062);
        lay(m.fronds, moved(lift, axes(add(way, [0, 0, 1], -0.12), [0, 0, 1]), [at[0], at[1], at[2] - 0.05]), 2, 2, FOLD, { vs: [0, 0.42, 1] });
      }
    }
  }
  // Peturei tzitzim: an open blossom on a stalk on each side of the stem.
  const petal = (long, wide, up) => (u, v) => {
    const s = u * 2 - 1, w = wide * 0.5 * Math.max(0, Math.sin(Math.PI * (0.1 + 0.9 * v ** 0.8))) ** 0.62;
    return [s * w, v * long, up * Math.sin(v * Math.PI * 0.6) + 0.1 * long * (1 - s * s) * Math.sin(Math.PI * v) - (Math.abs(s) > 0.99 && v < 0.99 ? 0.03 : 0)];
  };
  const unitPetal = petal(1, 0.62, 0.16);
  const berry = ball([0.095, 0.14, 0.095]);
  for (const s of [-1, 1]) {
    const at = [s * 1.08, 4.02, 0];
    lay(m.blossoms, tube(curve([[s * 0.4, 2.95, 0.1], [s * 0.72, 3.1, 0.13], [s * 1.0, 3.42, 0.1], [at[0], at[1] - 0.2, 0.08]]), (v) => lerp(0.075, 0.055, v)), 6, 6, RIB);
    for (const [n, long, turn, up, z] of [[6, 0.56, 0.5, 0.06, 0.03], [6, 0.38, 0, 0.13, 0.1]]) for (let i = 0; i < n; i++) {
      const a = ((i + turn) / n) * TAU;
      lay(m.blossoms, moved(petal(long, long * 0.8, up), axes([Math.sin(a), Math.cos(a), 0], [0, 0, 1]), [at[0], at[1], z]), 4, 4, PETAL);
    }
    lay(m.blossoms, moved((u, v) => { const a = u * TAU, r = 0.1 * Math.cos(v * Math.PI * 0.5); return [Math.cos(a) * r, Math.sin(a) * r, 0.09 * Math.sin(v * Math.PI * 0.5)]; }, axes([0, 1, 0], [0, 0, 1]), [at[0], at[1], 0.17]), 10, 3, DATE);
    // Dates hang under the crown on each side: one strand, which goes on from the stalk through the whole bunch, and nine dates that
    // spring from it to the left, to the right and to the front. The end of each date lies in the middle of the strand,
    // and the last date closes it.
    const strand = curve([[s * 0.2, 6.62, 0.34], [s * 0.5, 6.62, 0.36], [s * 0.67, 6.36, 0.27], [s * 0.66, 5.98, 0.19], [s * 0.64, 5.6, 0.15]]);
    lay(m.dates, tube(strand, (v) => lerp(0.05, 0.026, v)), 4, 7, RIB);
    for (const [t, side, ahead, k] of [[0.5, -1.2, 0, 1], [0.52, 1.2, 0, 1], [0.6, 0, 0.8, 1.05], [0.7, -1.1, 0, 1], [0.72, 1.1, 0, 0.97], [0.79, 0, 0.7, 1], [0.88, -0.95, 0, 0.95], [0.9, 0.95, 0, 0.95], [0.945, 0, 0.05, 0.92]]) {
      const up = unit([-side, 1, -ahead]);
      lay(m.dates, moved(berry, axes(up, [0, 0, 1]), add(strand(t), up, -0.135 * k), k), 6, 4, DATE);
    }
  }
  const plain = (amount) => (u, v, p) => { const b = cut(p); return { h: b.h * amount, ...goldAt(0.6, b.near) }; };
  const flatStem = (u, v) => front(stem)(u, v);
  const tiles = [
    tile('stem', lay(mesh(), flatStem, 12, 0, STEM, { vs: lines, uvs: (u, v) => [u, 0.1 + v * 0.86] }), dense(flatStem, 180, 780, (u, v, p) => {
      const b = cut(p), f = v * rings, s = f - Math.floor(f), lines2 = ridges(u * 26, f * 0.6, 3, 2);
      return { h: b.h * 0.5 + (lines2 - 0.5) * 0.02, ...goldAt(0.25 + 0.6 * s, b.near) };
    }), { cage: 0.09, reach: 0.22 }),
    tile('foot', lay(mesh(), foot, 12, 5, STEM, { uvs: (u, v) => [u, v * 0.1] }), dense(foot, 160, 60, plain(0.7)), { cage: 0.06, reach: 0.14 }),
    tile('fold', lay(mesh(), unitFold, 4, 4, FOLD), dense(unitFold, 60, 150, (u, v, p) => {
      const s = Math.abs(u * 2 - 1), b = cut(mul(p, 2.6)), vein = Math.max(1 - ramp(s, 0.03, 0.12), 0.35 * (1 - ramp(Math.abs(((v * 11 - s * 3) % 1) - 0.5) * 2, 0.1, 0.5)));
      return { h: vein * 0.014 + b.h * 0.12, ...goldAt(1 - s * 0.75, b.near) };
    }), { cage: 0.05, reach: 0.12 }),
    tile('petal', lay(mesh(), unitPetal, 6, 6, PETAL), dense(unitPetal, 90, 120, (u, v, p) => {
      const s = u * 2 - 1, b = cut(mul(p, 2.4)), line = Math.max(1 - ramp(Math.abs(s), 0.02, 0.1), 0.5 * (1 - ramp(Math.abs(Math.abs(s) - 0.45), 0.02, 0.1)));
      return { h: line * 0.018 + b.h * 0.15, ...goldAt(0.45 + 0.5 * v, b.near) };
    }), { cage: 0.06, reach: 0.15 }),
    tile('date', lay(mesh(), berry, 12, 8, DATE), dense(berry, 80, 60, (u, v, p) => { const b = cut(mul(p, 6)); return { h: b.h * 0.12, ...goldAt(0.75, b.near) }; }), { cage: 0.02, reach: 0.05 }),
    tile('rib', lay(mesh(), tube((t) => [0, t, 0], () => 0.05), 8, 4, RIB), dense(tube((t) => [0, t, 0], () => 0.05), 60, 160, (u, v, p) => { const b = cut(mul(p, 4)); return { h: b.h * 0.12, ...goldAt(0.7, b.near) }; }), { cage: 0.015, reach: 0.04 }),
  ];
  return {
    kind: 'relief', asset: 'temple_palm_relief_sculpt', tiles, metal: 1, aoFloor: 0.35,
    parts: [
      { node: 'palm_relief_stem', material: 'gold', mesh: finish(m.stem, 40) },
      { node: 'palm_relief_fronds', material: 'gold', mesh: finish(m.fronds, 40) },
      { node: 'palm_relief_peturei_tzitzim', material: 'gold', mesh: finish(m.blossoms, 50) },
      { node: 'palm_relief_dates', material: 'gold', mesh: finish(m.dates, 80) },
    ],
    materials: { gold: { metal: 1 } }, shade: { reach: 1.4, floor: 0.4 },
  };
}

// ---------------------------------------------------------------------------
// Arba Minim, in metres
// ---------------------------------------------------------------------------

/**
 * The bunch stands on y = 0 as the holder sees it who looks along -Z: three hadassim at the right (+X), two aravos at the left (-X),
 * the spine of the lulav toward the holder (+Z), and the esrog beside it at the left (Sukkah 37b, Shulchan Aruch O.C. 651:1-2).
 */
function minim() {
  const LULAV = [0.004, 0.004, 0.196, 0.996], MYRTLE = [0.204, 0.504, 0.346, 0.996], WILLOW = [0.354, 0.504, 0.446, 0.996], FOLDED = [0.454, 0.504, 0.546, 0.996];
  const WEAVE = [0.204, 0.254, 0.546, 0.496], TWIG = [0.204, 0.004, 0.296, 0.246], RED_TWIG = [0.304, 0.004, 0.396, 0.246], KNOT = [0.404, 0.004, 0.546, 0.246], ESROG = [0.554, 0.254, 0.996, 0.996], PITOM = [0.554, 0.004, 0.766, 0.246];
  const m = Object.fromEntries(['lulav', 'koishiklech', 'hadas_leaves', 'hadas_stems', 'aravah_leaves', 'aravah_stems', 'esrog', 'pitom'].map((k) => [k, mesh()]));
  const roll = dice(613);
  // The closed palm branch: folded leaves that lie one on another along the spine, and the twin middle leaf whole to its tip.
  const body = (u, v) => {
    const a = u * TAU, y = v * 0.92;
    const wide = v < 0.2 ? lerp(0.0125, 0.0165, v / 0.2) : lerp(0.0165, 0.0016, ramp(v, 0.42, 1) ** 1.15);
    const thick = wide * lerp(0.74, 0.9, v);
    // A keel: the spine is a ridge toward the holder.
    return [Math.cos(a) * wide, y, -Math.sin(a) * thick * (Math.sin(a) < 0 ? 1.12 : 0.86)];
  };
  lay(m.lulav, body, 10, 9, LULAV, { vs: [0, 0.1, 0.22, 0.36, 0.5, 0.63, 0.75, 0.86, 0.95, 1] });
  const folded = (long, wide) => (u, v) => { const s = u * 2 - 1, w = wide * 0.5 * (v < 0.12 ? 0.55 + 0.45 * (v / 0.12) : Math.cos(((v - 0.12) / 0.88) * Math.PI * 0.5) ** 0.55); return [s * w, v * long, w * 0.85 * (1 - s * s) - w * 0.2]; };
  const unitFolded = folded(0.4, 0.016);
  for (let i = 0; i < 16; i++) {
    const s = i % 2 ? 1 : -1, row = Math.floor(i / 2);
    const y = 0.3 + row * 0.052, a = s * roll(0.5, 1.2) + Math.PI / 2 * 0;
    const long = Math.min(0.36, 0.9 - y) * roll(0.86, 0.96);
    const w = lerp(0.0165, 0.0016, ramp(y / 0.92, 0.42, 1) ** 1.15);
    const out = [s * Math.cos(a * 0.4), 0, Math.sin(a * 0.4) * (row % 2 ? 1 : -1)];
    lay(m.lulav, moved(folded(long, 0.0155), axes([-out[0] * (w / long) * 0.55, 1, -out[2] * (w / long) * 0.55], out), [out[0] * w * 0.86, y, out[2] * w * 0.72]), 2, 4, FOLDED, { vs: [0, 0.14, 0.45, 0.78, 1] });
  }
  // Closed leaves, with an upper and a lower side.
  const leafPair = (to, surface, nu, vs, rect) => {
    lay(to, surface, nu, 0, rect, { vs });
    // The lower side meets the upper one at the edge, at the foot and at the tip, and lies half a millimetre below it along the middle.
    const down = surface(0.5, 0.42), side = unit(cross(sub(surface(0.9, 0.42), down), sub(surface(0.5, 0.6), down)));
    lay(to, (u, v) => add(surface(1 - u, v), side, -0.0011 * (1 - Math.abs(u * 2 - 1)) * Math.sin(Math.PI * clamp(v))), nu, 0, rect, { vs, uvs: (u, v) => [1 - u, v] });
  };
  const myrtle = (k) => blade({ long: 0.042 * k, wide: 0.0195 * k, fold: 0.28, bend: 0.35, belly: 0.42, tip: 0.85 });
  const willow = (k) => blade({ long: 0.082 * k, wide: 0.0115 * k, fold: 0.22, bend: 0.4, belly: 0.4, tip: 0.8 });
  // Three hadassim. Three leaves spring from one ring, and each ring covers the foot of the next (Sukkah 32b).
  for (let h = 0; h < 3; h++) {
    const [x0, z0] = [0.0265 + h * 0.0085, (h - 1) * 0.0135];
    // The holder draws the stems together, and above it they part.
    const line = curve([[x0 * 0.78, 0.02, z0 * 0.5], [x0 * 0.87, 0.16, z0 * 0.6], [x0 + 0.006 + h * 0.002, 0.3, z0 * 1.2], [x0 + 0.013 + h * 0.004, 0.43, z0 * 1.5]]);
    lay(m.hadas_stems, tube(line, (v) => lerp(0.0036, 0.0018, v)), 5, 5, TWIG);
    for (let k = 0; k < 14; k++) {
      const t = 0.45 + (k / 13) * 0.54, at = line(t), along = unit(sub(line(Math.min(1, t + 0.02)), line(t - 0.02)));
      const [x, , z] = axes(along, [0, 0, 1]);
      for (let w = 0; w < 3; w++) {
        const a = (w / 3) * TAU + (k % 2) * (Math.PI / 3) + roll(-0.1, 0.1), out = add(mul(x, Math.cos(a)), z, Math.sin(a));
        const way = add(mul(along, k === 13 ? 1.5 : 1.05), out, 0.62);
        leafPair(m.hadas_leaves, moved(myrtle(roll(0.92, 1.08) * lerp(1.04, 0.76, k / 13)), axes(way, add(mul(out, -0.6), along, 1)), add(at, out, 0.0018)), 2, [0, 0.42, 1], MYRTLE);
      }
    }
  }
  // Two aravos: a red stem, and long leaves with a smooth edge (Sukkah 33b-34a).
  for (let h = 0; h < 2; h++) {
    const [x0, z0] = [-0.03 - h * 0.0115, (h - 0.5) * 0.019];
    const line = curve([[x0 * 0.78, 0.02, z0 * 0.5], [x0 * 0.87, 0.16, z0 * 0.6], [x0 - 0.008, 0.28, z0 * 1.2], [x0 - 0.02, 0.4, z0 * 1.5]]);
    lay(m.aravah_stems, tube(line, (v) => lerp(0.0033, 0.0016, v)), 5, 5, RED_TWIG);
    for (let k = 0; k < 17; k++) {
      const t = 0.45 + (k / 16) * 0.55, at = line(t), along = unit(sub(line(Math.min(1, t + 0.02)), line(t - 0.02)));
      const [x, , z] = axes(along, [0, 0, 1]);
      const a = k * 2.39996 + h, out = add(mul(x, Math.cos(a)), z, Math.sin(a) * 0.8);
      const way = add(mul(along, k === 16 ? 2.4 : 1.15), out, 0.55);
      leafPair(m.aravah_leaves, moved(willow(roll(0.88, 1.08) * lerp(1.05, 0.78, k / 16)), axes(way, add(mul(out, -0.5), along, 1)), add(at, out, 0.0015)), 2, [0, 0.4, 0.75, 1], WILLOW);
    }
  }
  // The holder, woven of palm leaves, and two rings of the same leaf higher on the lulav.
  const sleeve = (u, v) => {
    const a = u * TAU, y = lerp(0.098, 0.2, v), lip = 0.0022 * Math.sin(Math.PI * clamp((v - 0.0) * 1.0));
    const [rx, rz] = [Math.cos(a) > 0 ? 0.0575 : 0.0515, 0.0265];
    // Pinched between its three pockets: the lulav in the middle, and a kind at each side.
    const x = Math.cos(a) * rx, pinch = 1 - 0.13 * Math.exp(-(((Math.abs(x) - 0.021) / 0.007) ** 2));
    const grip = lerp(0.86, 1.02, v) + lip;
    return [x * grip, y, -Math.sin(a) * rz * pinch * grip * (Math.abs(Math.cos(a)) > 0.75 ? 0.92 : 1)];
  };
  lay(m.koishiklech, sleeve, 20, 3, WEAVE);
  // The inner face, so that one can look into the holder from above.
  lay(m.koishiklech, (u, v) => { const p = sleeve(1 - u, v); return [p[0] * 0.95, p[1], p[2] * 0.93]; }, 20, 1, WEAVE);
  const ring = (y, k) => (u, v) => { const a = u * TAU, p = body(u, y / 0.92), b = v * TAU, r = 0.0032; const n = unit([Math.cos(a), 0, -Math.sin(a)]); const c = [p[0] * k, y, p[2] * k]; return add(add(c, n, 0.0012 + Math.cos(b) * r * 0.7), [0, 1, 0], Math.sin(b) * r * 1.25); };
  for (const y of [0.236, 0.279]) lay(m.koishiklech, ring(y, 1), 12, 5, KNOT);
  // The esrog: a wide foot, a waist, a shoulder that climbs to the pitom. Its skin is full of bumps (Sukkah 34b-36a).
  const [ex, ez] = [-0.15, 0.035];
  const skin = (() => { const at = curve([[0.0, 0.0125], [0.012, 0.0085], [0.028, 0.0105], [0.0425, 0.027], [0.0482, 0.05], [0.0478, 0.071], [0.0452, 0.09], [0.0438, 0.108], [0.0402, 0.13], [0.031, 0.152], [0.0195, 0.171], [0.0112, 0.184], [0.0058, 0.1908], [0.0, 0.1928]]); return (u, v) => { const [r, y] = at(v), a = u * TAU, wave = 1 + 0.03 * Math.cos(a * 5 + 0.6) * ramp(v, 0.1, 0.3) * (1 - ramp(v, 0.75, 1)); return [Math.cos(a) * Math.max(0, r) * wave, y, -Math.sin(a) * Math.max(0, r) * wave]; }; })();
  lay(m.esrog, moved(skin, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [ex, 0, ez]), 18, 15, ESROG);
  // The stalk (oketz) lies in the hollow of the foot, and the pitom with its shoshanta is whole. Both are closed, and each begins
  // some millimetres inside the closed fruit, so that nothing opens between them.
  const stalk = turned([[0.0, 0.0005], [0.0046, 0.0008], [0.0043, 0.006], [0.0055, 0.0135], [0.0, 0.0155]]);
  const crownlet = turned([[0.0, 0.1825], [0.0062, 0.1845], [0.0052, 0.1905], [0.0042, 0.196], [0.0036, 0.203], [0.0042, 0.21], [0.0088, 0.2155], [0.0092, 0.2205], [0.0055, 0.2235], [0.0, 0.2215]]);
  for (const [f, rows] of [[stalk, 4], [crownlet, 10]]) lay(m.pitom, moved(f, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [ex, 0, ez]), 8, rows, PITOM);

  const greenLeaf = (face, vein, side, dots) => (u, v) => {
    const s = Math.abs(u * 2 - 1), mid = 1 - ramp(s, 0.03, 0.16), branch = (1 - ramp(Math.abs(((v * side - s * 1.7) % 1 + 1) % 1 - 0.5) * 2, 0.05, 0.4)) * 0.45 * (1 - mid);
    const grain = fbm(u * 30, v * 60, side, 3), dot2 = dots && noise(u * 46, v * 90, 3) > 0.8 ? 0.35 : 0;
    return { h: -mid * 0.0003 + branch * 0.00012, c: mul(mix(face, vein, clamp(mid * 0.75 + branch * 0.5 + dot2)), 0.8 + 0.4 * grain), r: lerp(0.52, 0.68, grain) };
  };
  const unitMyrtle = myrtle(1), unitWillow = willow(1);
  const rod = tube((t) => [0, t * 0.2, 0], () => 0.0034);
  const twigSkin = (dark, light) => (u, v) => { const a = u * TAU, k = fbm(Math.cos(a) * 3, v * 34, Math.sin(a) * 3, 4), knot = Math.max(0, 1 - Math.abs((v * 6) % 1 - 0.5) * 12); return { h: (k - 0.5) * 0.0005 + knot * 0.0006, c: mix(dark, light, k), r: 0.75 }; };
  const straw = (across, along, up) => {
    // Two sets of strips at a slant. At each crossing one goes over the other.
    const [s, t] = [across + along, across - along];
    const [fs, ft] = [s - Math.floor(s), t - Math.floor(t)];
    const over = (Math.floor(s) + Math.floor(t)) % 2 === 0;
    const [a, b] = over ? [fs, ft] : [ft, fs];
    const strip = Math.sin(Math.PI * a) ** 0.5, bend = 0.55 + 0.45 * Math.sin(Math.PI * b);
    const fibre = noise(over ? across * 24 + along * 24 : across * 24 - along * 24, over ? 1 : 7, up);
    return { k: strip * bend, fibre };
  };
  const strawSkin = (nu, nv) => (u, v) => { const { k, fibre } = straw(u * nu, v * nv, 1); return { h: k * 0.0011 - 0.0006, c: mul(mix([0.2, 0.155, 0.055], [0.62, 0.54, 0.26], k), 0.78 + 0.4 * fibre), r: 0.7 }; };
  const tiles = [
    tile('lulav', lay(mesh(), body, 10, 9, LULAV, { vs: [0, 0.1, 0.22, 0.36, 0.5, 0.63, 0.75, 0.86, 0.95, 1] }), dense(body, 150, 420, (u, v) => {
      const a = u * TAU, spine = ramp(-Math.sin(a), 0.72, 0.96) * (1 - ramp(v, 0.52, 0.7));
      // Slanting edges of the folded leaves, closer to upright near the tip.
      const line = (Math.abs(Math.cos(a)) * 1.5 + v * 11) % 1, edge = 1 - ramp(Math.min(line, 1 - line), 0.0, 0.1);
      const fibre = noise(u * 90, v * 8, 2);
      const green = mix([0.085, 0.18, 0.038], [0.22, 0.345, 0.09], 0.3 + 0.7 * fibre);
      return { h: spine * 0.0014 - edge * 0.0011 * (1 - spine), c: mix(mix(green, [0.42, 0.48, 0.17], spine * 0.7), [0.34, 0.33, 0.12], (1 - ramp(v, 0.0, 0.16)) * 0.7 + edge * 0.3), r: 0.58 };
    }), { cage: 0.004, reach: 0.01 }),
    tile('folded', lay(mesh(), unitFolded, 2, 4, FOLDED, { vs: [0, 0.14, 0.45, 0.78, 1] }), dense(unitFolded, 40, 200, (u, v) => { const s = Math.abs(u * 2 - 1), f = noise(u * 24, v * 10, 4), slit = 1 - ramp(s, 0.02, 0.1); return { h: -slit * 0.0004, c: mix(mul(mix([0.11, 0.22, 0.05], [0.25, 0.38, 0.1], f), 1 - slit * 0.35), [0.44, 0.44, 0.17], ramp(v, 0.94, 1) * 0.7), r: 0.56 }; }), { cage: 0.004, reach: 0.01 }),
    tile('myrtle', lay(mesh(), unitMyrtle, 2, 0, MYRTLE, { vs: [0, 0.42, 1] }), dense(unitMyrtle, 60, 110, greenLeaf([0.075, 0.175, 0.045], [0.2, 0.31, 0.1], 9, true)), { cage: 0.004, reach: 0.01 }),
    tile('willow', lay(mesh(), unitWillow, 2, 0, WILLOW, { vs: [0, 0.4, 0.75, 1] }), dense(unitWillow, 50, 170, greenLeaf([0.13, 0.23, 0.06], [0.33, 0.42, 0.15], 15, false)), { cage: 0.006, reach: 0.014 }),
    tile('weave', lay(mesh(), sleeve, 20, 3, WEAVE), dense(sleeve, 360, 150, strawSkin(11, 3.4)), { cage: 0.004, reach: 0.01 }),
    tile('knot', lay(mesh(), ring(0.236, 1), 12, 5, KNOT), dense(ring(0.236, 1), 200, 60, strawSkin(16, 2)), { cage: 0.002, reach: 0.005 }),
    tile('twig', lay(mesh(), rod, 8, 3, TWIG), dense(rod, 40, 160, twigSkin([0.12, 0.085, 0.04], [0.25, 0.23, 0.1])), { cage: 0.002, reach: 0.005 }),
    tile('red-twig', lay(mesh(), rod, 8, 3, RED_TWIG), dense(rod, 40, 160, twigSkin([0.2, 0.05, 0.03], [0.4, 0.15, 0.07])), { cage: 0.002, reach: 0.005 }),
    tile('esrog', lay(mesh(), skin, 18, 15, ESROG), dense(skin, 300, 360, (u, v) => {
      const a = u * TAU, tall = v * 5.2, [x, z] = [Math.cos(a) * 2.4, Math.sin(a) * 2.4];
      const swell = fbm(x * 1.9, tall * 1.9, z * 1.9, 3), lumps = fbm(x * 5, tall * 5, z * 5, 2);
      const pore = noise(x * 24, tall * 24, z * 24) > 0.74 ? 1 : 0;
      const green = (1 - ramp(v, 0.04, 0.2)) * 0.25 + ramp(v, 0.9, 1) * 0.3;
      return { h: ((swell - 0.5) * 0.0062 + (lumps - 0.5) * 0.0032) * ramp(v, 0.02, 0.12) * (1 - ramp(v, 0.93, 1)) - pore * 0.00022, c: mul(mix(mix([0.74, 0.5, 0.045], [0.88, 0.68, 0.1], swell * 0.5 + lumps * 0.5), [0.5, 0.52, 0.09], green), 1 - pore * 0.12), r: lerp(0.4, 0.5, lumps) };
    }), { cage: 0.006, reach: 0.016 }),
    tile('pitom', lay(mesh(), crownlet, 8, 10, PITOM), dense(crownlet, 60, 120, (u, v) => { const k = fbm(u * 14, v * 22, 5, 3); return { h: (k - 0.5) * 0.0007, c: mix([0.16, 0.085, 0.035], [0.42, 0.29, 0.12], k), r: 0.85 }; }), { cage: 0.003, reach: 0.007 }),
  ];
  const parts = Object.entries(m).map(([name, part]) => ({ node: `arba_${name}`, material: 'plants', mesh: finish(part, 65) }));
  return { kind: 'minim', asset: 'ritual_arba_minim_sculpt', tiles, parts, aoFloor: 0.3, materials: { plants: {} }, shade: { reach: 0.06, floor: 0.42 } };
}

// ---------------------------------------------------------------------------
// The street of the Olei Regel, in metres
// ---------------------------------------------------------------------------

/**
 * Three groups that stand on y = 0, each around its own centre: a trough for the travellers and their animals, jars and baskets on a
 * low stone, and a bench. Every stone goes 0.34 m into the ground, so that no corner hangs in the air where a street falls away.
 */
const FOOT = -0.34;
/** Dressed limestone of Jerusalem: the marks of a toothed chisel, small pits, pale and dry. */
const limestone = (seed) => (p, wear = 0) => {
  const [x, y, z] = p;
  const cloud = fbm(x * 2.2 + seed, y * 2.2, z * 2.2, 4), grain = fbm(x * 42, y * 42, z * 42 + seed, 3);
  // The strokes go one way over a hand's breadth, and then another.
  const turn = noise(x * 3.1 + seed, y * 3.1, z * 3.1 + 4) * 1.6 - 0.4;
  const stroke = Math.sin(((x + z) * Math.cos(turn) + y * Math.sin(turn)) * 210 + fbm(x * 9, y * 9, z * 9, 2) * 5) * 0.5 + 0.5;
  const pit = ramp(noise(x * 27 + 3, y * 27, z * 27 + seed), 0.8, 0.94);
  const damp = clamp(wear);
  const c = mix(mix([0.67, 0.585, 0.43], [0.83, 0.755, 0.61], clamp(cloud * 1.5 - 0.25)), [0.7, 0.56, 0.36], ramp(fbm(x * 1.3 + 40, y * 3, z * 1.3 + seed, 3), 0.58, 0.8) * 0.4);
  const held = ramp(noise(x * 11 + seed, y * 17, z * 11), 0.35, 0.7);
  return { h: (stroke - 0.5) * 0.0013 * held * (1 - damp) + (grain - 0.5) * 0.0018 - pit * 0.004, c: mul(c, (0.93 + 0.14 * grain) * (1 - 0.16 * pit) * (1 - 0.12 * damp)), r: lerp(0.93, 0.82, damp) };
};
/** Fired clay with the lines of the wheel, a pale slip that has worn off, and soot-free. */
const clay = (seed, base = [0.5, 0.235, 0.115]) => (u, v, tall, ribs) => {
  const a = u * TAU, [x, z] = [Math.cos(a) * 2, Math.sin(a) * 2];
  const slip = ramp(fbm(x * 1.4 + seed, v * tall * 6, z * 1.4, 4), 0.42, 0.62), grain = fbm(x * 18, v * tall * 60, z * 18 + seed, 3);
  const wheel = Math.sin(v * tall * 420) * 0.5 + 0.5;
  return { h: ribs + (wheel - 0.5) * 0.0005 + (grain - 0.5) * 0.0014, c: mul(mix(base, [0.68, 0.47, 0.29], slip * 0.62), 0.82 + 0.34 * grain), r: lerp(0.9, 0.82, slip) };
};
/** A basket of rushes: upright rods, and strands that go before one and behind the next. */
const wicker = (rods, rows, seed) => (u, v) => {
  const s = u * rods, t = v * rows, i = Math.floor(s), j = Math.floor(t);
  const swing = Math.cos((s - 0.5) * Math.PI) * (j % 2 ? -1 : 1);
  const strand = Math.sqrt(Math.max(0, 1 - (((t - j) - 0.5) * 2) ** 2));
  const rod = Math.max(0, 1 - Math.abs((s - i) - 0.5) * 5);
  const k = Math.max(strand * (0.55 + 0.45 * swing), rod * 0.62);
  const tone = 0.76 + 0.42 * hash(j, Math.floor(s / 7), seed) * (0.7 + 0.3 * noise(s * 3, t * 5, seed));
  return { h: k * 0.0095 - 0.005, c: mul(mix([0.12, 0.078, 0.03], [0.55, 0.4, 0.19], ramp(k, 0.15, 0.85)), tone), r: 0.85 };
};
/** A block with rounded edges. Each of its faces is a square of lines (a, b) from -1 to 1. */
function block([w, h, d], round, sides) {
  const half = [w / 2, h / 2, d / 2];
  const FACES = { front: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], back: [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], right: [[0, 0, -1], [0, 1, 0], [1, 0, 0]], left: [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], top: [[1, 0, 0], [0, 0, -1], [0, 1, 0]] };
  return sides.map((name) => {
    const [x, y, z] = FACES[name];
    const surface = (u, v) => {
      const q = add(add(z, x, u * 2 - 1), y, v * 2 - 1).map((k, i) => k * half[i]);
      const inner = q.map((k, i) => clamp(k, -(half[i] - round), half[i] - round));
      return add(inner, unit(sub(q, inner)), round);
    };
    const size = [x, y].map((axis) => Math.abs(dot(axis, half)) * 2);
    const lines = size.map((k) => [0, (round * 0.72) / k, 1 - (round * 0.72) / k, 1]);
    return { name, surface, size, lines };
  });
}

function street() {
  const m = { trough: mesh(), jars: mesh(), bench: mesh() };
  const tiles = [];
  const roll = dice(70);
  const at0 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  /** A block with one place in the picture for each of its faces. Faces that share a place are baked once. */
  const stone = (part, name, dims, centre, faces, { round = 0.022, seed = 1, wear = () => 0, chip = 0.007, margin = 0, done = new Set() } = {}) => {
    const skin = limestone(seed);
    for (const { name: face, surface, lines, size } of block(dims, round, Object.keys(faces))) {
      const rect = faces[face], put = moved(surface, at0, centre), key = rect.join();
      lay(m[part], put, 0, 0, rect, { us: lines[0], vs: lines[1] });
      if (done.has(key)) continue;
      done.add(key);
      const dots = (k) => Math.max(40, Math.round(size[k] * 210));
      tiles.push(tile(`${name}-${face}`, lay(mesh(), put, 0, 0, rect, { us: lines[0], vs: lines[1] }), dense(put, dots(0), dots(1), (u, v, p) => {
        const d = skin(p, wear(p));
        // Edges that hands and hems have rounded, with a chip here and there.
        const side = Math.min(u, 1 - u) * size[0], end = Math.min(v, 1 - v) * size[1];
        const near = 1 - ramp(Math.min(side, end), 0, 0.03), nick = ramp(fbm(p[0] * 13 + seed, p[1] * 13, p[2] * 13, 3), 0.6, 0.76);
        d.h -= near * nick * chip + margin * (1 - ramp(side, 0.03, 0.045));
        return d;
      }), { cage: 0.016 + margin, reach: 0.04 + margin * 2 }));
    }
    return done;
  };

  // ---- The trough: one block, hollowed out. Its lines go from the foot, over the rim, to the middle of its floor.
  const [TW, TD] = [1.62, 0.6];
  const troughLines = [[TW / 2 + 0.012, TD / 2 + 0.012, FOOT], [TW / 2 + 0.012, TD / 2 + 0.012, 0.1], [TW / 2 - 0.006, TD / 2 - 0.006, 0.13], [TW / 2 - 0.006, TD / 2 - 0.006, 0.52], [TW / 2 - 0.024, TD / 2 - 0.024, 0.548], [TW / 2 - 0.095, TD / 2 - 0.095, 0.546], [TW / 2 - 0.118, TD / 2 - 0.118, 0.525], [TW / 2 - 0.155, TD / 2 - 0.155, 0.41]];
  /** The parts of the way round a rectangle with round corners: how long each is, and a place on it. */
  const legsOf = (x, z, r) => {
    const [a, b] = [x - r, z - r], arc = (Math.PI / 2) * r;
    return [[b, (t) => [x, -t]], [arc, (t) => [a + Math.cos(t / r) * r, -b - Math.sin(t / r) * r]], [2 * a, (t) => [a - t, -z]], [arc, (t) => [-a - Math.sin(t / r) * r, -b - Math.cos(t / r) * r]], [2 * b, (t) => [-x, -b + t]], [arc, (t) => [-a - Math.cos(t / r) * r, b + Math.sin(t / r) * r]], [2 * a, (t) => [-a + t, z]], [arc, (t) => [a + Math.sin(t / r) * r, b + Math.cos(t / r) * r]], [b, (t) => [x, b - t]]];
  };
  // Every line round the trough turns its corners at the same u, so that the few faces of the model lie on the fine ones.
  const outer = legsOf(TW / 2, TD / 2, 0.06), way = outer.reduce((sum, [l]) => sum + l, 0);
  const roundRect = (u, x, z, r) => {
    let s = ((u % 1) + 1) % 1 * way, i = 0;
    while (i < outer.length - 1 && s > outer[i][0] + 1e-9) s -= outer[i++][0];
    const [long, place] = legsOf(x, z, r)[i];
    return place(clamp(s / outer[i][0]) * long);
  };
  const span = troughLines.map((_, i) => i / (troughLines.length - 1));
  const troughAt = (u, v) => {
    const f = clamp(v) * (troughLines.length - 1), i = Math.min(troughLines.length - 2, Math.floor(f));
    const [x, z, y] = mix(troughLines[i], troughLines[i + 1], f - i);
    const [px, pz] = roundRect(u, x, z, 0.06);
    return [px, y, pz];
  };
  // Lines round the trough: on both sides of each corner, and in the middle of the corner.
  const around = (() => { const [a, b, r] = [TW / 2 - 0.06, TD / 2 - 0.06, 0.06], arc = (Math.PI / 2) * r, all = 4 * (a + b) + 4 * arc; const us = [0]; let s = b; for (const leg of [2 * a, 2 * b, 2 * a, b]) { us.push(s, s + arc / 2, s + arc); if (leg === 2 * a) us.push(s + arc + a); s += arc + leg; } return [...us, all].map((x) => x / all); })();
  // In the picture, the tall outer side gets the most room.
  const troughV = [0, 0.2, 0.225, 0.6, 0.64, 0.74, 0.78, 1];
  const TROUGH = [0.004, 0.604, 0.746, 0.996];
  const troughUv = (u, v) => [u, (() => { const f = clamp(v) * 7, i = Math.min(6, Math.floor(f)); return lerp(troughV[i], troughV[i + 1], f - i); })()];
  const layTrough = (to) => lay(to, troughAt, 0, 0, TROUGH, { us: around, vs: span, uvs: troughUv });
  layTrough(m.trough);
  const troughSkin = limestone(11);
  tiles.push(tile('trough', layTrough(mesh()), dense(troughAt, 700, 230, (u, v, p) => {
    const rim = ramp(p[1], 0.47, 0.545), inside = v > 5.4 / 7 ? 1 : 0;
    const d = troughSkin(p, inside * 0.9 + rim * 0.5);
    const nick = ramp(fbm(p[0] * 12, p[1] * 12, p[2] * 12 + 3, 3), 0.62, 0.76);
    d.h -= nick * 0.008 * Math.max(0, 1 - Math.abs(p[1] - 0.535) / 0.03);
    // A dark line where the water stands, and green below it.
    const wet = inside * (1 - ramp(p[1], 0.452, 0.485));
    d.c = mix(d.c, [0.27, 0.27, 0.18], wet * 0.7);
    return d;
  }), { cage: 0.02, reach: 0.05 }));
  // Still water, dark because the trough is deep.
  const WATER = [0.604, 0.404, 0.746, 0.596];
  const water = (u, v) => [(u - 0.5) * (TW - 0.27), 0.455, (0.5 - v) * (TD - 0.27)];
  lay(m.trough, water, 1, 1, WATER);
  tiles.push(tile('water', lay(mesh(), water, 1, 1, WATER), dense(water, 90, 40, (u, v) => { const k = fbm(u * 9, v * 4, 2, 3); return { h: (k - 0.5) * 0.0035, c: mix([0.05, 0.085, 0.075], [0.1, 0.14, 0.115], k), r: 0.16 }; }), { cage: 0.02, reach: 0.05 }));

  // ---- The bench: a slab on two blocks.
  const [LONG, SEAT, END, LEG] = [[0.004, 0.554, 0.596, 0.596], [0.004, 0.404, 0.596, 0.546], [0.754, 0.954, 0.996, 0.996], [0.754, 0.604, 0.876, 0.946]];
  // The slab has no lower face: nobody can look at it from below.
  stone('bench', 'seat', [1.7, 0.13, 0.46], [0, 0.4, 0], { front: LONG, back: LONG, top: SEAT, right: END, left: END }, { seed: 23, wear: (p) => ramp(p[1], 0.44, 0.465) * (1 - ramp(Math.abs(p[2]), 0.1, 0.24)) });
  const legs = new Set();
  for (const s of [-1, 1]) stone('bench', 'leg', [0.3, 0.36 - FOOT, 0.4], [s * 0.58, (0.36 + FOOT) / 2, 0], { front: LEG, back: LEG, right: LEG, left: LEG }, { seed: 31, round: 0.02, margin: 0.005, done: legs });

  // ---- Jars and baskets on a low stone.
  const [KERB, SLAB] = [[0.004, 0.354, 0.596, 0.396], [0.004, 0.154, 0.596, 0.346]];
  stone('jars', 'base', [1.5, 0.09 - FOOT, 0.78], [0, (0.09 + FOOT) / 2, 0], { front: KERB, back: KERB, right: KERB, left: KERB, top: SLAB }, { seed: 47, round: 0.026, wear: (p) => ramp(p[1], 0.07, 0.085) * 0.6 });
  // `turned` gives a smooth line; ribs come from the wheel, and only on the belly.
  const JAR = [0.604, 0.104, 0.796, 0.396], SLIM = [0.804, 0.104, 0.996, 0.396], REED = [0.254, 0.004, 0.596, 0.146], REED_RIM = [0.884, 0.604, 0.996, 0.746], FRUIT = [0.604, 0.004, 0.696, 0.096], FIG = [0.704, 0.004, 0.796, 0.096], HANDLE = [0.004, 0.004, 0.246, 0.046];
  const jarLine = [[0.02, 0.0], [0.1, 0.012], [0.165, 0.07], [0.205, 0.18], [0.205, 0.31], [0.182, 0.42], [0.12, 0.5], [0.068, 0.535], [0.062, 0.575], [0.078, 0.602], [0.066, 0.612], [0.05, 0.6], [0.046, 0.55]];
  const slimLine = [[0.01, 0.0], [0.034, 0.02], [0.05, 0.09], [0.098, 0.2], [0.128, 0.34], [0.126, 0.47], [0.096, 0.58], [0.05, 0.64], [0.041, 0.72], [0.043, 0.78], [0.058, 0.806], [0.047, 0.815], [0.034, 0.8], [0.031, 0.74]];
  const [jar, slim] = [turned(jarLine), turned(slimLine)];
  const ribbed = (from, to, count, deep) => (v) => { const on = ramp(v, from, from + 0.06) * (1 - ramp(v, to - 0.06, to)); return on * deep * (Math.abs(Math.sin(v * count * Math.PI)) - 0.6); };
  for (const [name, surface, rect, tall, ribs, seed, base] of [['jar', jar, JAR, 0.61, ribbed(0.16, 0.56, 22, 0.007), 3, [0.5, 0.235, 0.115]], ['slim', slim, SLIM, 0.81, ribbed(0.2, 0.56, 26, 0.0055), 8, [0.56, 0.29, 0.14]]]) {
    const skin = clay(seed, base);
    const low = (to, f) => lay(to, f, 14, 13, rect);
    tiles.push(tile(name, low(mesh(), surface), dense(surface, 220, 420, (u, v) => { const d = skin(u, v, tall, ribs(v)); if (v > 0.92) d.c = mul(d.c, 1 - 0.75 * ramp(v, 0.93, 0.99)); return d; }), { cage: 0.02, reach: 0.045 }));
  }
  const handleSkin = clay(5);
  const strap = tube((t) => [0, t * 0.3, 0], () => 0.016);
  tiles.push(tile('handle', lay(mesh(), strap, 6, 4, HANDLE, { uvs: (u, v) => [v, u] }), dense(strap, 40, 160, (u, v) => handleSkin(u, v, 0.3, 0)), { cage: 0.008, reach: 0.02 }));
  const jarAt = (surface, rect, basis, to, k, handles) => {
    lay(m.jars, moved(surface, basis, to, k), 12, 0, rect, { vs: surface === jar ? [0, 0.08, 0.17, 0.27, 0.38, 0.47, 0.55, 0.63, 0.75, 0.83, 0.92, 1] : [0, 0.08, 0.17, 0.27, 0.37, 0.46, 0.54, 0.62, 0.75, 0.83, 0.93, 1] });
    for (const s of [-1, 1]) {
      const line = curve(handles.map(([x, y]) => [x * s, y, 0]));
      lay(m.jars, moved(tube(line, () => 0.0135, { side: [0, 0, 1] }), basis, to, k), 5, 5, HANDLE, { uvs: (u, v) => [v, u] });
    }
  };
  // The upper side of the low stone, as the light mesh has it: its rounded edges begin a little lower than the full 9 cm.
  const TOP = 0.0882;
  const spin = (a, tilt = 0, toward = 0) => { const up = [Math.sin(tilt) * Math.cos(toward), Math.cos(tilt), Math.sin(tilt) * Math.sin(toward)]; return axes(up, [Math.sin(a), 0, Math.cos(a)]); };
  const jarHandles = [[0.064, 0.565], [0.135, 0.575], [0.182, 0.5], [0.178, 0.4]], slimHandles = [[0.042, 0.77], [0.1, 0.785], [0.128, 0.7], [0.104, 0.565]];
  // The vessels stand with the edge of their foot on the stone, and their round undersides lie in it.
  jarAt(jar, JAR, spin(0.5), [-0.5, TOP - 0.0125, -0.1], 1, jarHandles);

  const basket = (r0, r1, tall) => turned([[0.02, 0], [r0 * 0.9, 0.004], [r0, 0.02], [lerp(r0, r1, 0.45), tall * 0.45], [r1, tall]]);
  const bigBasket = basket(0.155, 0.225, 0.27);
  tiles.push(tile('basket', lay(mesh(), bigBasket, 24, 8, REED), dense(bigBasket, 520, 160, wicker(44, 17, 5)), { cage: 0.02, reach: 0.045 }));
  const hoop = (r, y, thick) => (u, v) => { const a = u * TAU, b = v * TAU; return [Math.cos(a) * (r + Math.cos(b) * thick), y + Math.sin(b) * thick, -Math.sin(a) * (r + Math.cos(b) * thick)]; };
  const unitHoop = hoop(0.225, 0.27, 0.014);
  tiles.push(tile('hoop', lay(mesh(), unitHoop, 24, 8, REED_RIM), dense(unitHoop, 420, 60, (u, v) => { const s = (u * 46 + v) % 1, k = Math.sin(Math.PI * s) ** 0.6; return { h: k * 0.005 - 0.003, c: mul(mix([0.13, 0.085, 0.035], [0.57, 0.42, 0.2], k), 0.8 + 0.35 * hash(Math.floor(u * 46 + v), 1, 2)), r: 0.85 }; }), { cage: 0.012, reach: 0.03 }));
  const pome = turned([[0.0, 0], [0.026, 0.004], [0.041, 0.028], [0.038, 0.055], [0.017, 0.072], [0.0135, 0.082], [0.02, 0.095], [0.006, 0.084]]);
  tiles.push(tile('pomegranate', lay(mesh(), pome, 12, 9, FRUIT), dense(pome, 90, 130, (u, v) => { const k = fbm(u * 9, v * 9, 2, 4), top = ramp(v, 0.62, 0.8); return { h: 0.0025 * (Math.abs(Math.cos(u * TAU * 3)) - 0.5) * (1 - top), c: mix(mix([0.36, 0.03, 0.026], [0.55, 0.13, 0.05], k), [0.42, 0.2, 0.075], top * 0.8), r: 0.5 }; }), { cage: 0.008, reach: 0.02 }));
  const fig = turned([[0.0, 0], [0.018, 0.002], [0.027, 0.018], [0.02, 0.038], [0.008, 0.052], [0.004, 0.06]]);
  tiles.push(tile('fig', lay(mesh(), fig, 10, 6, FIG), dense(fig, 90, 90, (u, v) => { const k = ridges(u * 12, v * 1.4, 3, 2); return { h: (k - 0.5) * 0.0014, c: mix(mix([0.09, 0.03, 0.06], [0.2, 0.085, 0.1], k), [0.3, 0.33, 0.12], ramp(v, 0.7, 1)), r: 0.7 }; }), { cage: 0.006, reach: 0.015 }));
  const basketAt = (x, z, k, fruit, fruitRect, rings, size, sides, rows) => {
    const to = [x, TOP - 0.0055, z];
    lay(m.jars, moved(bigBasket, spin(roll(6)), to, k), 16, 0, REED, { vs: [0, 0.25, 0.5, 0.75, 1] });
    lay(m.jars, moved(hoop(0.223, 0.27, 0.013), at0, to, k), 16, 5, REED_RIM);
    // The inner side, down to a bed of the same fruit that fills the basket from side to side.
    const inner = (v) => bigBasket(0, v)[0] * 0.95, low = 0.8;
    lay(m.jars, (u, v) => { const p = bigBasket(u, lerp(1, low, v)); return add(to, [p[0] * 0.95, p[1], p[2] * 0.95], k); }, 16, 1, REED, { uvs: (u, v) => [u, lerp(0.8, 1, v)] });
    const bed = bigBasket(0, low)[1];
    lay(m.jars, (u, v) => { const a = u * TAU, r = (1 - v) * inner(low); return add(to, [Math.cos(a) * r, bed + 0.03 * Math.sin(v * Math.PI / 2), -Math.sin(a) * r], k); }, 16, 0, fruitRect, { vs: [0, 1], uvs: (u, v) => [u, lerp(0.15, 0.5, v)] });
    // The fruit lies in rings, inside the rim. Its underside lies on the bed and on other fruit, where nobody can look, and is left out. Each crown looks up or to the middle, never through the weave.
    for (const { n, r, y, turn } of rings) for (let i = 0; i < n; i++) {
      const a = turn + (i + roll(-0.12, 0.12)) / n * TAU, [c, s] = [Math.cos(a), Math.sin(a)], into = roll(-0.05, 0.75), side = roll(-0.7, 0.7);
      const up = unit([-c * into - s * side, 1, -s * into + c * side]), heart = 0.032 * size;
      lay(m.jars, moved(fruit, axes(up, [Math.sin(roll(6)), 0.1, Math.cos(roll(6))]), add(to, sub([c * r, y, s * r], mul(up, heart)), k), k * size), sides, 0, fruitRect, { vs: rows });
    }
  };
  basketAt(0.03, 0.09, 1, pome, FRUIT, [{ n: 7, r: 0.142, y: 0.262, turn: 0.2 }, { n: 3, r: 0.066, y: 0.315, turn: 0.9 }], 1.42, 7, [0.16, 0.31, 0.46, 0.62, 0.86]);
  basketAt(0.5, 0.05, 0.84, fig, FIG, [{ n: 8, r: 0.15, y: 0.258, turn: 0.1 }, { n: 5, r: 0.075, y: 0.3, turn: 0.5 }], 1.65, 6, [0.22, 0.42, 0.66, 1]);
  // Slim jars cannot stand by themselves: one leans on the wide jar's side of the first basket, and one between the two baskets.
  for (const [foot, over, tilt] of [[[-0.22, -0.27], [0.03, 0.09], 0.27], [[0.29, -0.28], [0.5, 0.05], 0.25]]) {
    const toward = Math.atan2(over[1] - foot[1], over[0] - foot[0]);
    jarAt(slim, SLIM, spin(toward + Math.PI / 2, tilt, toward), [foot[0], TOP - 0.012, foot[1]], 0.94, slimHandles);
  }
  return {
    kind: 'street', asset: 'street_pilgrimage_props_sculpt', tiles, aoFloor: 0.45, crease: 62,
    parts: [
      // `at` is the place of a group in this file. The viewer seats each group by itself, around its own centre.
      { node: 'street_trough', material: 'props', mesh: finish(m.trough, 62), at: [-1.85, 0, -0.1] },
      { node: 'street_jars_baskets', material: 'props', mesh: finish(m.jars, 62), at: [0, 0, 0] },
      { node: 'street_bench', material: 'props', mesh: finish(m.bench, 62), at: [1.95, 0, -0.1] },
    ],
    materials: { props: {} }, shade: { reach: 0.4, floor: 0.55, ground: true },
  };
}
// ---------------------------------------------------------------------------
// Blender. This function travels there as text, so it uses nothing from above.
// ---------------------------------------------------------------------------

async function bakeInBlender({ kind, tiles, parts, sizes, samples, shade, dir }) {
  const started = Date.now();
  const times = {};
  const lap = (name) => { times[name] = ((Date.now() - started) / 1000).toFixed(1); };
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  /** Blender counts Z as up: (x, y, z) of the viewer is (x, -z, y) there. */
  const toBlender = (p) => { const q = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { q[i] = p[i]; q[i + 1] = -p[i + 2]; q[i + 2] = p[i + 1]; } return q; };
  const upload = async (name, mesh) => {
    const o = D.objects.new(name, D.meshes.new(name));
    C.scene.collection.objects.link(o);
    const fv = mesh.index ?? mesh.fv, fs = mesh.fs ?? new Array(fv.length / 3).fill(3);
    let uvs;
    if (mesh.uv) { uvs = new Float32Array(fv.length * 2); fv.forEach((v, i) => { uvs[i * 2] = mesh.uv[v * 2]; uvs[i * 2 + 1] = mesh.uv[v * 2 + 1]; }); }
    await bulk.mesh_upload({ object: name, positions: toBlender(mesh.pos), face_vertices: Int32Array.from(fv), face_sizes: Int32Array.from(fs), smooth: true, ...(uvs ? { uvs } : {}) });
    if (mesh.nrm) { const n = toBlender(mesh.nrm); o.data.normals_split_custom_set_from_vertices(Array.from({ length: n.length / 3 }, (_, i) => [n[i * 3], n[i * 3 + 1], n[i * 3 + 2]])); }
    if (mesh.paint) {
      const count = mesh.pos.length / 3;
      const attribute = (id, values) => { const a = o.data.attributes.new({ name: id, type: 'FLOAT_COLOR', domain: 'POINT' }); a.data.foreach_set('color', values); };
      const [paint, look] = [new Float32Array(count * 4), new Float32Array(count * 4)];
      for (let i = 0; i < count; i++) { for (let k = 0; k < 3; k++) paint[i * 4 + k] = mesh.paint[i * 3 + k]; paint[i * 4 + 3] = 1; look[i * 4] = mesh.rough[i]; look[i * 4 + 3] = 1; }
      attribute('Paint', paint); attribute('Look', look);
    }
    return o;
  };
  const only = (...objs) => { bpy.ops.object.select_all({ action: 'DESELECT' }); for (const o of objs) o.select_set(true); C.view_layer.objects.active = objs[0]; };
  const drop = (o) => { const d = o.data; D.objects.remove(o, { do_unlink: true }); D.meshes.remove(d); };
  const material = (name, build) => { const m = D.materials.new(name); m.use_nodes = true; build(m.node_tree, m.node_tree.nodes.get('Principled BSDF')); return m; };

  const paint = material('paint', (nt, surface) => {
    const attr = (name) => { const n = nt.nodes.new('ShaderNodeAttribute'); n.attribute_name = name; return n.outputs.get('Color'); };
    const parts = nt.nodes.new('ShaderNodeSeparateColor');
    nt.links.new(attr('Look'), parts.inputs.get('Color'));
    surface.inputs.get('Metallic').default_value = 0;
    nt.links.new(attr('Paint'), surface.inputs.get('Base Color'));
    nt.links.new(parts.outputs[0], surface.inputs.get('Roughness'));
  });
  /** White leaves before a black card: the outline. */
  const glow = (name, x) => material(name, (nt) => { const e = nt.nodes.new('ShaderNodeEmission'); e.inputs.get('Color').default_value = [x, x, x, 1]; nt.links.new(e.outputs.get('Emission'), nt.nodes.get('Material Output').inputs.get('Surface')); });
  const [white, black] = [glow('white', 1), glow('black', 0)];
  const sheet = material('sheet', (nt) => { const n = nt.nodes.new('ShaderNodeTexImage'); n.name = 'target'; for (const x of Array.from(nt.nodes)) x.select = false; n.select = true; nt.nodes.active = n; });

  const scene = C.scene;
  scene.render.engine = 'CYCLES';
  scene.cycles.device = 'CPU';
  scene.cycles.use_denoising = false;
  scene.cycles.use_adaptive_sampling = false;
  scene.render.bake.use_pass_direct = false;
  scene.render.bake.use_pass_indirect = false;
  scene.render.bake.use_pass_color = true;
  if (!scene.world) scene.world = D.worlds.new('World');
  const images = {};
  const cuts = tiles.some((t) => t.cut);
  for (const [name, size, fill] of [['albedo', sizes.colour, [0.2, 0.2, 0.2, 1]], ['normal', sizes.colour, [0.5, 0.5, 1, 1]], ['rough', sizes.orm, [0.9, 0.9, 0.9, 1]], ['ao', sizes.orm, [1, 1, 1, 1]], ...(cuts ? [['mask', sizes.colour, [1, 1, 1, 1]]] : [])]) {
    const img = D.images.new(`${kind}_${name}`, { width: size, height: size, alpha: false, float_buffer: false });
    img.colorspace_settings.name = name === 'albedo' ? 'sRGB' : 'Non-Color';
    img.generated_color = fill;
    images[name] = img;
  }
  const bake = (type, img, count, low, highs, t, more = {}) => {
    scene.cycles.samples = count;
    sheet.node_tree.nodes.get('target').image = img;
    only(low, ...highs);
    bpy.ops.object.bake({ type, use_selected_to_active: true, cage_extrusion: t.cage, max_ray_distance: t.reach, margin: Math.max(2, Math.round(img.size[0] / 256)), margin_type: 'EXTEND', use_clear: false, ...more });
  };
  for (const t of tiles) {
    const low = await upload(`low_${t.name}`, t.low);
    low.data.materials.append(sheet);
    const high = await upload(`high_${t.name}`, t.high);
    high.data.materials.append(paint);
    const highs = [high];
    if (t.cut) { const back = await upload(`back_${t.name}`, t.cut); back.data.materials.append(paint); highs.push(back); }
    scene.world.light_settings.distance = t.hollow ?? t.reach;
    bake('DIFFUSE', images.albedo, samples.colour, low, highs, t);
    bake('NORMAL', images.normal, samples.colour, low, highs, t);
    bake('ROUGHNESS', images.rough, 2, low, highs, t);
    bake('AO', images.ao, samples.ao, low, highs, t);
    if (t.cut) {
      high.data.materials[0] = white;
      highs[1].data.materials[0] = black;
      bake('EMIT', images.mask, samples.colour, low, highs, t, { margin: 0 });
    }
    for (const o of [low, ...highs]) drop(o);
    lap(t.name);
  }
  for (const [name, img] of Object.entries(images)) await ba.image.save({ image: img.name, path: `${dir}/${kind}_${name}.png`, raw: true, bit_depth: 8 });

  // How much sky does each corner of the model see? A tiny face stands on every corner and looks along its normal.
  const leafy = material('leafy', (nt, surface) => {
    if (!cuts) return;
    const n = nt.nodes.new('ShaderNodeTexImage');
    n.image = images.mask;
    nt.links.new(n.outputs.get('Color'), surface.inputs.get('Alpha'));
  });
  const solid = material('solid', () => {});
  const shades = [];
  for (const part of parts) { const o = await upload(`part_${part.node}`, part.mesh); o.data.materials.append(part.cut ? leafy : solid); }
  // The ground takes the lower half of the sky. Things in the hand and carvings on a wall have none.
  if (shade.ground) { const g = 60; const o = await upload('ground', { pos: [-g, 0, -g, -g, 0, g, g, 0, g, g, 0, -g], fv: [0, 1, 2, 3], fs: [4] }); o.data.materials.append(solid); }
  scene.world.light_settings.distance = shade.reach;
  scene.render.bake.target = 'VERTEX_COLORS';
  scene.cycles.samples = samples.shade;
  for (const part of parts) {
    const { pos, nrm } = part.mesh, n = pos.length / 3;
    const size = shade.reach * 0.002, lift = shade.reach * 0.006;
    const probe = { pos: [], fv: [], fs: [] };
    for (let i = 0; i < n; i++) {
      const N = [nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]];
      const s = Math.abs(N[1]) < 0.9 ? [N[2], 0, -N[0]] : [0, -N[2], N[1]];
      const l = Math.hypot(s[0], s[1], s[2]) || 1;
      const x = s.map((v) => v / l), y = [N[1] * x[2] - N[2] * x[1], N[2] * x[0] - N[0] * x[2], N[0] * x[1] - N[1] * x[0]];
      for (const [a, b] of [[-1, -1], [1, -1], [0, 1]]) for (let k = 0; k < 3; k++) probe.pos.push(pos[i * 3 + k] + N[k] * lift + (x[k] * a + y[k] * b) * size);
      probe.fv.push(i * 3, i * 3 + 1, i * 3 + 2); probe.fs.push(3);
    }
    const o = await upload('probe', probe);
    o.data.materials.append(solid);
    const layer = o.data.color_attributes.new({ name: 'Shade', type: 'FLOAT_COLOR', domain: 'POINT' });
    o.data.color_attributes.active_color = layer;
    only(o);
    bpy.ops.object.bake({ type: 'AO' });
    const got = new Float32Array(n * 3 * 4);
    o.data.color_attributes.get('Shade').data.foreach_get('color', got);
    shades.push(Array.from({ length: n }, (_, i) => Math.round(((got[i * 12] + got[i * 12 + 4] + got[i * 12 + 8]) / 3) * 1000) / 1000));
    drop(o);
  }
  lap('shade');
  return { times, shades };
}

/** Renders the finished masters side by side, each from three sides. */
async function sheetInBlender({ files, out, samples, size }) {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  const scene = C.scene;
  scene.render.engine = 'CYCLES';
  scene.cycles.device = 'CPU';
  scene.cycles.samples = samples;
  scene.cycles.use_denoising = true;
  scene.cycles.denoiser = 'OPENIMAGEDENOISE';
  scene.cycles.transparent_max_bounces = 32;
  scene.view_settings.view_transform = 'AgX';
  const world = D.worlds.new('Sky');
  world.use_nodes = true;
  world.node_tree.nodes.get('Background').inputs.get('Color').default_value = [0.62, 0.72, 0.86, 1];
  world.node_tree.nodes.get('Background').inputs.get('Strength').default_value = 0.7;
  scene.world = world;
  const lamp = D.lights.new('Sun', { type: 'SUN' });
  lamp.energy = 3.6;
  lamp.color = [1, 0.94, 0.84];
  lamp.angle = 0.03;
  const sun = D.objects.new('Sun', lamp);
  sun.rotation_euler = [0.85, 0.25, 0.6];
  scene.collection.objects.link(sun);
  const views = [];
  files.forEach(({ file, label, high, far }, i) => {
    const x = i * 60;
    const before = new Set(Array.from(D.objects).map((o) => o.name));
    bpy.ops.import_scene.gltf({ filepath: file });
    for (const o of Array.from(D.objects)) if (!before.has(o.name) && !o.parent) o.location = [o.location[0] + x, o.location[1], o.location[2]];
    const eye = (a, up) => [x + Math.sin(a) * far, -Math.cos(a) * far, high + up * far];
    views.push({ label: `${label} front`, location: eye(0, 0.04), target: [x, 0, high], lens: 60 }, { label: `${label} 3/4`, location: eye(0.8, 0.22), target: [x, 0, high], lens: 60 }, { label: `${label} near`, location: eye(-0.5, 0.05).map((v, k) => (v + [x, 0, high][k] * 1.2) / 2.2), target: [x, 0, high], lens: 60 });
  });
  await ba.render.contact_sheet({ path: out, preset: 'scene', tile_width: size, tile_height: size, cols: 3, views });
  return views.length;
}

// ---------------------------------------------------------------------------
// Node side
// ---------------------------------------------------------------------------

async function ba(session, args, timeout = BA_TIMEOUT_MS) {
  const { stdout } = await run(BA_BIN, ['--session', session, ...args], { env: BA_ENV, timeout, maxBuffer: 64 * 1024 * 1024 });
  return stdout.trim();
}
const inBlender = async (session, dir, name, fn, argument) => {
  // The argument travels as a file: a model has more numbers than a command line can hold.
  const file = path.join(dir, `${name}.js`);
  await fs.writeFile(file, `${fn.toString()}\nreturn await ${fn.name}(${JSON.stringify(argument, (_, x) => (typeof x === 'number' ? Math.round(x * 1e6) / 1e6 : x))});\n`);
  const answer = await ba(session, ['script.run', '--root', dir, '--path', file, '--timeout_ms', String(BA_TIMEOUT_MS)]);
  const { result: short, result_file: long } = JSON.parse(answer);
  const result = short ?? (long ? JSON.parse(await fs.readFile(long, 'utf8')) : null);
  if (!result) throw new Error(`Blender gave no result for ${name}: ${answer.slice(-900)}`);
  return result;
};
/** A single NaN would travel to Blender as null, and spoil a whole mesh without a word. */
const sound = (name, { pos, nrm = [], uv = [], paint = [] }) => { for (const list of [pos, nrm, uv, paint]) if (!list.every(Number.isFinite)) throw new Error(`${name} has a number that is not finite`); };

const linear = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);

async function writeMaster(model, shades, dir) {
  const at = (name) => path.join(dir, `${model.kind}_${name}.png`);
  const raw = async (name) => sharp(at(name)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const cuts = model.tiles.some((t) => t.cut);
  const [albedo, rough, ao] = await Promise.all(['albedo', 'rough', 'ao'].map(raw));
  const mask = cuts ? await raw('mask') : null;
  const size = albedo.info.width, small = rough.info.width;
  const picture = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) { for (let k = 0; k < 3; k++) picture[i * 4 + k] = albedo.data[i * 3 + k]; picture[i * 4 + 3] = mask ? mask.data[i * 3] : 255; }
  const maskSmall = mask ? await sharp(at('mask')).removeAlpha().resize(small, small, { kernel: 'cubic' }).raw().toBuffer() : null;
  const packed = Buffer.alloc(small * small * 3);
  for (let i = 0; i < small * small; i++) {
    const cut = maskSmall ? maskSmall[i * 3] / 255 : 1;
    // In a picture with leaves, all three channels are black between them: the viewer uses this map to cut the leaves out as well.
    // Inside a leaf they stay above 0.8, so that the outline alone decides. `metallicFactor` is 0, or the model has no cut.
    const [o, r] = [ao.data[i * 3] / 255, rough.data[i * 3] / 255];
    packed[i * 3] = 255 * cut * (cuts ? lerp(0.8, 1, o) : lerp(model.aoFloor ?? 0.2, 1, o));
    packed[i * 3 + 1] = 255 * cut * r;
    packed[i * 3 + 2] = 255 * (model.metal ?? (cuts ? cut * r : 0));
  }
  const webp = { quality: 97, smartSubsample: true, effort: 5 };
  const [colour, normal, orm] = await Promise.all([
    (cuts ? sharp(picture, { raw: { width: size, height: size, channels: 4 } }) : sharp(at('albedo')).removeAlpha()).webp({ ...webp, alphaQuality: 100, exact: true }).toBuffer(),
    sharp(at('normal')).removeAlpha().webp({ nearLossless: true, quality: 70, effort: 5 }).toBuffer(),
    sharp(packed, { raw: { width: small, height: small, channels: 3 } }).webp(webp).toBuffer(),
  ]);
  /** The mean colour of the picture where a material uses it, in linear light. */
  const meanOf = (rects) => {
    const sum = [0, 0, 0]; let all = 0;
    for (const [x0, y0, x1, y1] of rects) for (let y = Math.floor((1 - Math.max(y0, y1)) * size); y < (1 - Math.min(y0, y1)) * size; y += 2) for (let x = Math.floor(Math.min(x0, x1) * size); x < Math.max(x0, x1) * size; x += 2) {
      const i = (y * size + x) * 4, a = picture[i + 3] / 255;
      if (i < 0 || i >= picture.length) continue;
      for (let k = 0; k < 3; k++) sum[k] += a * linear(picture[i + k] / 255);
      all += a;
    }
    return sum.map((x) => x / Math.max(1e-6, all));
  };

  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const document = new Document();
  document.createExtension(ALL_EXTENSIONS.find((e) => e.EXTENSION_NAME === 'EXT_texture_webp')).setRequired(true);
  const buffer = document.createBuffer(), scene = document.createScene(model.asset);
  const texture = (name, image) => document.createTexture(`${model.kind}_${name}`).setMimeType('image/webp').setURI(`${model.kind}_${name}.webp`).setImage(image);
  const maps = [texture('albedo', colour), texture('normal', normal), texture('orm', orm)];
  const materials = {};
  for (const [name, look] of Object.entries(model.materials)) {
    const m = materials[name] = document.createMaterial(`${model.kind}_${name}`).setDoubleSided(Boolean(look.cut)).setAlphaMode(look.cut ? 'MASK' : 'OPAQUE')
      .setMetallicFactor(look.metal ?? 0).setRoughnessFactor(look.rough ?? 1).setBaseColorTexture(maps[0]).setNormalTexture(maps[1]).setMetallicRoughnessTexture(maps[2]).setOcclusionTexture(maps[2])
      .setNormalScale(look.normal ?? 1);
    if (look.cut) m.setAlphaCutoff(0.4);
    for (const info of [m.getBaseColorTextureInfo(), m.getNormalTextureInfo(), m.getMetallicRoughnessTextureInfo(), m.getOcclusionTextureInfo()]) info?.setWrapS(TextureInfo.WrapMode.CLAMP_TO_EDGE).setWrapT(TextureInfo.WrapMode.CLAMP_TO_EDGE);
  }
  const accessor = (type, array) => document.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const tones = {};
  model.parts.forEach((part, i) => {
    const { pos, nrm, uv, index } = part.mesh;
    const shade = shades[i].map((s) => clamp(lerp(model.shade.floor, 1, s * (model.shade.gain ?? 1.15)), 0, 1));
    const tone = tones[part.material] ??= { sum: 0, n: 0 };
    for (const s of shade) { tone.sum += s; tone.n++; }
    const prim = document.createPrimitive().setMaterial(materials[part.material])
      .setAttribute('POSITION', accessor('VEC3', Float32Array.from(pos))).setAttribute('NORMAL', accessor('VEC3', Float32Array.from(nrm)))
      .setAttribute('TEXCOORD_0', accessor('VEC2', Float32Array.from(uv, (x, k) => (k % 2 ? 1 - x : x)))).setAttribute('COLOR_0', accessor('VEC3', Float32Array.from(shade.flatMap((s) => [s, s, s]))))
      .setIndices(accessor('SCALAR', pos.length / 3 > 65535 ? Uint32Array.from(index) : Uint16Array.from(index)));
    const node = document.createNode(part.node).setMesh(document.createMesh(part.node).addPrimitive(prim));
    scene.addChild(part.at ? document.createNode(`${part.node}_place`).setTranslation(part.at).addChild(node) : node);
  });
  for (const [name, look] of Object.entries(model.materials)) {
    if (!('cut' in look || 'solid' in look) || !tones[name]) continue;
    // The viewer paints a tree in the colours of its grove, and needs to know what the picture and the shade add by themselves.
    const mean = meanOf(model.tiles.filter((t) => Boolean(t.cut) === Boolean(look.cut)).map((t) => t.rect));
    materials[name].setExtras({ meanColor: mean.map((x) => Number((x * (tones[name].sum / tones[name].n)).toFixed(4))) });
  }
  const asset = document.getRoot().getAsset();
  asset.copyright = COPYRIGHT;
  asset.generator = 'scripts/baku/author-hero-botanicals-props.mjs (Blender 5.3)';
  const glb = await io.writeBinary(document);
  const file = path.join(dir, `${model.kind}_master.glb`);
  await fs.writeFile(file, glb);
  if (!opts.draft) await fs.writeFile(path.join(OUT_DIR, `${model.asset}.glb`), glb);
  return { bytes: glb.length, triangles: model.parts.map((p) => `${p.node} ${p.mesh.index.length / 3}`), sizes: { colour: colour.length, normal: normal.length, orm: orm.length } };
}

const MODELS = { olive, gnarled, cypress, palm, vine, relief, minim, street };
/** For the contact sheet: the height that the camera looks at, and its distance. */
const FRAMING = { olive: [2.6, 11.5], gnarled: [2.6, 13], cypress: [5.6, 23], palm: [4.6, 21], vine: [-0.55, 4.4], relief: [4.9, 21], minim: [0.3, 1.5], street: [0.45, 7.5] };

async function main() {
  const wanted = opts.only ? opts.only.split(',').map((s) => s.trim()) : Object.keys(MODELS);
  const unknown = wanted.filter((k) => !(k in MODELS));
  if (unknown.length) throw new Error(`Unknown model: ${unknown.join(', ')}`);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mikdash-forge-'));
  const sessions = new Set();
  try {
    const queue = [...wanted];
    const work = async () => {
      for (let kind = queue.shift(); kind; kind = queue.shift()) {
        const model = MODELS[kind]();
        for (const t of model.tiles) {
          const uv = t.low.polys.flatMap((q) => q.uv);
          t.rect = [Math.min(...uv.map((x) => x[0])), Math.min(...uv.map((x) => x[1])), Math.max(...uv.map((x) => x[0])), Math.max(...uv.map((x) => x[1]))];
        }
        for (const p of model.parts) sound(p.node, p.mesh);
        for (const { name, low, high } of model.tiles) { sound(name, finish(low)); sound(name, high); }
        const session = `forge3-${kind}`;
        sessions.add(session);
        const { times, shades } = await inBlender(session, dir, kind, bakeInBlender, {
          kind, dir, shade: model.shade,
          tiles: model.tiles.map(({ name, low, high, cut, cage, reach, hollow }) => ({ name, low: finish(low, model.crease ?? 80), high, cut, cage, reach, hollow })),
          parts: model.parts.map((p) => ({ node: p.node, mesh: p.at ? { ...p.mesh, pos: p.mesh.pos.map((x, i) => x + p.at[i % 3]) } : p.mesh, cut: Boolean(model.materials[p.material].cut) })),
          sizes: opts.draft ? { colour: 512, orm: 512 } : { colour: model.size ?? 1024, orm: model.size ?? 1024 },
          samples: opts.draft ? { colour: 2, ao: 6, shade: 12 } : { colour: 8, ao: 48, shade: 96 },
        });
        const report = await writeMaster(model, shades, dir);
        if (opts.keep) { await fs.mkdir(opts.keep, { recursive: true }); for (const f of await fs.readdir(dir)) if (f.startsWith(`${kind}_`)) await fs.copyFile(path.join(dir, f), path.join(opts.keep, f)); }
        console.log(`${model.asset}: ${(report.bytes / 1024).toFixed(0)} kB, ${report.triangles.join(', ')} triangles, ${JSON.stringify(report.sizes)} ${JSON.stringify(times)}`);
        await ba(session, ['session.shutdown'], 30_000).then(() => sessions.delete(session));
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, Number(opts.jobs) || 1) }, work));
    if (opts.qa) {
      const out = path.resolve(opts.qa);
      await fs.mkdir(out, { recursive: true });
      sessions.add(`forge3-qa-${wanted[0]}`);
      const files = wanted.map((kind) => ({ file: path.join(dir, `${kind}_master.glb`), label: kind, high: FRAMING[kind][0], far: FRAMING[kind][1] }));
      await inBlender(`forge3-qa-${wanted[0]}`, dir, 'sheet', sheetInBlender, { files, out: path.join(dir, 'sheet.png'), samples: opts.draft ? 8 : 32, size: opts.draft ? 380 : 560 });
      await fs.copyFile(path.join(dir, 'sheet.png'), path.join(out, `phase3-${wanted.join('-')}.png`));
    }
  } finally {
    // Never leave a Blender process or a scratch file behind.
    await Promise.all([...sessions].map((s) => ba(s, ['session.shutdown'], 30_000).catch(() => {})));
    await fs.rm(dir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
