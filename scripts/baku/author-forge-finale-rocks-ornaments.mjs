#!/usr/bin/env node
/**
 * Mikdash Organic Forge Finale (Cycle 18 Track 18B):
 * Clean-room Blender 5.3 Cycles CPU authoring + Meshopt runtime compilation for the final 8 legacy sculpts:
 *
 *   1. temple_rosette_sculpt.glb        Carved multi-petal Jerusalem limestone rosette (amos, faces +Z)
 *   2. temple_pomegranate_sculpt.glb    Fluted metallic Rimon with closed 6-point calyx (amos, Y in [-1.02, 1.40])
 *   3. judean_outcrop_crag_sculpt.glb   Stratified Judean Meleke/Mizzy limestone crag (2.6 x 1.4 x 2.1 m)
 *   4. judean_bedrock_ledge_sculpt.glb  Layered horizontal Moriah bedrock terrace ledge (2.6 x 1.2 x 2.0 m)
 *   5. judean_karst_scarp_sculpt.glb    Fissured Kidron/Ophel karst cuesta cliff, +Z face (4.6 x 2.3 x 2.8 m)
 *   6. judean_talus_boulder_sculpt.glb  Angular tumbled Judean limestone talus cluster (2.4 x 1.05 x 2.1 m)
 *   7. judean_maquis_scrub_sculpt.glb   Woody Mediterranean stems + alpha-tested sage/rosemary/thyme leaf cards (1.3 x 0.95 x 1.2 m)
 *   8. judean_tussock_grass_sculpt.glb  Curved golden-straw & olive-green Judean hillside grass blades (1.0 x 0.55 x 1.0 m)
 *
 * Pipeline:
 *   1. Node constructs deterministic parametric `hd` low-poly, `lite` low-poly, and dense `high` sculpt meshes.
 *   2. Headless Blender 5.3 Cycles (CPU via Baku `ba`) bakes tangent-space normals, sRGB albedo, roughness,
 *      ambient occlusion, leaf-card alpha masks, and per-vertex sky occlusion (`COLOR_0`).
 *   3. Node packs clean GPL-3.0-or-later masters to `assets-src/models/<name>.glb` and Meshopt-compressed
 *      WebP runtime tiers to `public/models/hd/<name>.glb` (1024 px) and `public/models/lite/<name>.glb` (512 px).
 *
 * Usage:
 *   node scripts/baku/author-forge-finale-rocks-ornaments.mjs [--only=rosette,pomegranate,crag,ledge,scarp,talus,maquis,tussock]
 *                                                             [--qa=<dir>] [--jobs=2] [--draft]
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { Document, Logger, NodeIO, TextureInfo } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MASTER_DIR = path.join(ROOT, 'assets-src/models');
const LITE_DIR = path.join(ROOT, 'public/models/lite');
const HD_DIR = path.join(ROOT, 'public/models/hd');
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync('/home/ml/.local/bin/ba') ? '/home/ml/.local/bin/ba' : 'ba');
const BA_ENV = { ...process.env, BAKU_RUNTIME_DIR: process.env.BAKU_RUNTIME_DIR || '/tmp/baku' };
const MASTER_COPYRIGHT = 'Copyright (C) contributors of The Third Beis HaMikdash. Clean-room model, GPL-3.0-or-later';
const RUNTIME_COPYRIGHT = `${MASTER_COPYRIGHT} — Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE`;
const GENERATOR = 'scripts/baku/author-forge-finale-rocks-ornaments.mjs (Blender 5.3)';
const BA_TIMEOUT_MS = 600_000;

const { values: opts } = parseArgs({
  options: {
    only: { type: 'string' },
    qa: { type: 'string' },
    jobs: { type: 'string', default: '2' },
    draft: { type: 'boolean', default: false },
  },
  strict: true,
});

// ---------------------------------------------------------------------------
// Deterministic Math & Procedural Noise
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

const dice = (seed) => {
  let s = (seed * 2654435761) >>> 0 || 1;
  return (a = 1, b) => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    const t = s / 4294967296;
    return b === undefined ? t * a : a + (b - a) * t;
  };
};
const hash = (x, y, z) => {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
};
const noise = (x, y, z) => {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const s = (t) => t * t * (3 - 2 * t);
  const [u, v, w] = [s(x - i), s(y - j), s(z - k)];
  const at = (a, b, c) => hash(i + a, j + b, k + c);
  return lerp(
    lerp(lerp(at(0, 0, 0), at(1, 0, 0), u), lerp(at(0, 1, 0), at(1, 1, 0), u), v),
    lerp(lerp(at(0, 0, 1), at(1, 0, 1), u), lerp(at(0, 1, 1), at(1, 1, 1), u), v),
    w,
  );
};
const fbm = (x, y, z, octaves = 4) => {
  let [sum, size, all] = [0, 0.5, 0];
  for (let o = 0; o < octaves; o++) {
    sum += noise(x, y, z) * size; all += size; size *= 0.5;
    x = x * 2.03 + 17.1; y = y * 2.03 + 5.3; z = z * 2.03 + 9.7;
  }
  return sum / all;
};
const ridges = (x, y, z, octaves = 3) => {
  let [sum, size, all] = [0, 0.6, 0];
  for (let o = 0; o < octaves; o++) {
    sum += Math.abs(noise(x, y, z) * 2 - 1) * size; all += size; size *= 0.45;
    x = x * 2.1 + 3.7; y = y * 2.1 + 11.9; z = z * 2.1 + 6.1;
  }
  return clamp((sum / all) * 1.7);
};

const curve = (points) => (t) => {
  const f = clamp(t) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(f)), s = f - i;
  const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
  return b.map((_, k) => 0.5 * (
    2 * b[k]
    + (c[k] - a[k]) * s
    + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * s * s
    + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * s * s * s
  ));
};

// ---------------------------------------------------------------------------
// Parametric Surfaces & Mesh Helpers
// ---------------------------------------------------------------------------

function tube(line, radius, { frames = 40, side = [1, 0, 0] } = {}) {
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

const turned = (profile, squash = 1) => {
  const at = curve(profile);
  return (u, v) => {
    const [r, y] = at(v), a = u * TAU;
    return [Math.cos(a) * Math.max(0, r), y, -Math.sin(a) * Math.max(0, r) * squash];
  };
};
const flat = (w, h) => (u, v) => [(u - 0.5) * w, (v - 0.5) * h, 0];
const moved = (surface, [x, y, z], to, k = 1) => (u, v) => {
  const p = surface(u, v);
  return add(to, add(add(mul(x, p[0] * k), y, p[1] * k), z, p[2] * k));
};
const axes = (up, front) => {
  const y = unit(up);
  let x = cross(y, front);
  if (len(x) < 1e-4) x = cross(y, Math.abs(y[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1]);
  x = unit(x);
  return [x, y, cross(x, y)];
};
const rotXYZ = (ax, ay, az) => {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)];
  const r = (p) => {
    let [x, y, z] = p;
    let t = y * cx - z * sx; z = y * sx + z * cx; y = t;
    t = x * cy + z * sy; z = -x * sy + z * cy; x = t;
    t = x * cz - y * sz; y = x * sz + y * cz; x = t;
    return [x, y, z];
  };
  return [r([1, 0, 0]), r([0, 1, 0]), r([0, 0, 1])];
};
const outward = (surface, u, v) => {
  const e = 1e-3;
  const du = sub(surface(u + e, v), surface(u - e, v));
  const dv = sub(surface(u, Math.min(1, v + e)), surface(u, Math.max(0, v - e)));
  const n = cross(du, dv);
  return len(n) > 1e-14 ? unit(n) : null;
};

const blade = ({ long, wide, fold = 0.25, bend = 0, belly = 0.45, tip = 1 }) => (u, v) => {
  const w = wide * 0.5 * (v < belly
    ? Math.sin((v / belly) * Math.PI * 0.5) ** 0.75
    : Math.cos(((v - belly) / (1 - belly)) * Math.PI * 0.5) ** tip);
  const s = u * 2 - 1;
  return [s * w, v * long * (1 - 0.12 * Math.abs(bend)), Math.abs(s) * w * fold - bend * long * v * v * 0.5];
};

const mesh = () => ({ polys: [] });
const poly = (m, p, uv, n = null) => { m.polys.push({ p, uv, n }); return m; };
const inTile = ([x0, y0, x1, y1], u, v) => [lerp(x0, x1, u), lerp(y0, y1, v)];

function lay(m, surface, nu, nv, rect, { us = null, vs = null, u = [0, 1], v = [0, 1], uvs = null, normal = null, wrapU = false, wrapV = false } = {}) {
  const U = us ?? Array.from({ length: nu + 1 }, (_, i) => lerp(u[0], u[1], i / nu));
  const V = vs ?? Array.from({ length: nv + 1 }, (_, i) => lerp(v[0], v[1], i / nv));
  const evalSurf = (a, b, i, j) => surface(
    wrapU && i === U.length - 1 ? U[0] : a,
    wrapV && j === V.length - 1 ? V[0] : b,
  );
  for (let j = 0; j < V.length - 1; j++) {
    for (let i = 0; i < U.length - 1; i++) {
      const idxCorners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const corners = idxCorners.map(([ci, cj]) => [U[ci], V[cj]]);
      let p = idxCorners.map(([ci, cj]) => evalSurf(U[ci], V[cj], ci, cj));
      let uv = corners.map(([a, b]) => inTile(rect, ...(uvs ? uvs(a, b) : [a, b])));
      const keep = [0, 1, 2, 3].filter((k) => len(sub(p[k], p[(k + 1) % 4])) > 1e-6);
      if (keep.length < 3) continue;
      p = keep.map((k) => p[k]);
      uv = keep.map((k) => uv[k]);
      poly(m, p, uv, normal ? p.map(normal) : null);
    }
  }
  return m;
}
const join = (...list) => ({ polys: list.flatMap((m) => m.polys) });
const faceOut = (m) => {
  for (const q of m.polys) {
    if (!q.n) continue;
    const n = cross(sub(q.p[1], q.p[0]), sub(q.p[2], q.p[0]));
    if (dot(n, q.n.reduce((s, x) => add(s, x), [0, 0, 0])) < 0) {
      q.p.reverse(); q.uv.reverse(); q.n.reverse();
    }
  }
  return m;
};

/** Transform all polygons in a mesh list so their exact union fills target box [[minX,maxX],[minY,maxY],[minZ,maxZ]]. */
function fitMeshesToBox(meshes, targetBox) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const m of meshes) {
    for (const q of m.polys) {
      for (const p of q.p) {
        for (let k = 0; k < 3; k++) {
          if (p[k] < lo[k]) lo[k] = p[k];
          if (p[k] > hi[k]) hi[k] = p[k];
        }
      }
    }
  }
  const scale = [0, 1, 2].map((k) => (targetBox[k][1] - targetBox[k][0]) / Math.max(1e-9, hi[k] - lo[k]));
  const mapPt = (p) => [0, 1, 2].map((k) => targetBox[k][0] + (p[k] - lo[k]) * scale[k]);
  const mapNrm = (n) => unit([n[0] / scale[0], n[1] / scale[1], n[2] / scale[2]]);
  for (const m of meshes) {
    for (const q of m.polys) {
      q.p = q.p.map(mapPt);
      if (q.n) q.n = q.n.map(mapNrm);
    }
  }
  return { lo, hi, scale, mapPt };
}

function finish({ polys }, crease = 55, { noClamp = false } = {}) {
  const key = (p) => p.map((x) => Math.round(x * 2e4)).join();
  const least = Math.cos((crease * Math.PI) / 180);
  const faces = polys.map(({ p }) => {
    let n = [0, 0, 0];
    for (let i = 1; i < p.length - 1; i++) n = add(n, cross(sub(p[i], p[0]), sub(p[i + 1], p[0])));
    return { n, d: unit(n) };
  });
  const around = new Map();
  polys.forEach(({ p }, f) => p.forEach((q) => {
    const k = key(q);
    if (!around.has(k)) around.set(k, []);
    around.get(k).push(f);
  }));
  const out = { pos: [], nrm: [], uv: [], index: [] };
  const seen = new Map();
  polys.forEach(({ p, uv, n }, f) => {
    if (len(faces[f].n) < 1e-11) return;
    const ids = p.map((q, i) => {
      let own = n
        ? unit(n[i])
        : unit(around.get(key(q)).filter((g) => dot(faces[g].d, faces[f].d) >= least).reduce((s, g) => add(s, faces[g].n), [0, 0, 0]));
      const ahead = dot(own, faces[f].d);
      if (!noClamp && ahead < 0.28) own = unit(add(own, faces[f].d, 0.42 - ahead));
      const id = `${key(q)}|${own.map((x) => Math.round(x * 500)).join()}|${uv[i].map((x) => Math.round(x * 2e4)).join()}`;
      if (!seen.has(id)) {
        seen.set(id, out.pos.length / 3);
        out.pos.push(...q);
        out.nrm.push(...own);
        out.uv.push(...uv[i]);
      }
      return seen.get(id);
    });
    const front = (a, b, c) => dot(cross(sub(p[b], p[a]), sub(p[c], p[a])), faces[f].n);
    const turn = ids.length === 4
      && Math.min(front(1, 2, 3), front(1, 3, 0)) > 0
      && Math.min(front(0, 1, 2), front(0, 2, 3)) <= 0 ? 1 : 0;
    for (let i = 1; i < ids.length - 1; i++) {
      const i0 = ids[turn], i1 = ids[(i + turn) % ids.length], i2 = ids[(i + 1 + turn) % ids.length];
      if (i0 === i1 || i1 === i2 || i2 === i0) continue;
      out.index.push(i0, i1, i2);
    }
  });
  return out;
}

function dense(surface, nu, nv, detail, { u = [0, 1], v = [0, 1] } = {}) {
  const out = { pos: [], fv: [], fs: [], paint: [], rough: [] };
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const [a, b] = [lerp(u[0], u[1], i / nu), lerp(v[0], v[1], j / nv)];
      let p = surface(a, b);
      const { h = 0, c, r = 0.85 } = detail(a, b, p);
      if (h) {
        const n = outward(surface, a, clamp(b, 0.004, 0.996));
        if (n) p = add(p, n, h);
      }
      out.pos.push(...p);
      out.paint.push(...c);
      out.rough.push(r);
    }
  }
  const w = nu + 1;
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * w + i;
      out.fv.push(a, a + 1, a + w + 1, a + w);
      out.fs.push(4);
    }
  }
  return out;
}

const pile = (list) => {
  const out = { pos: [], fv: [], fs: [], paint: [], rough: [] };
  for (const m of list) {
    const base = out.pos.length / 3;
    for (const x of m.pos) out.pos.push(x);
    for (const x of m.fv) out.fv.push(base + x);
    for (const x of m.fs) out.fs.push(x);
    for (const x of m.paint) out.paint.push(x);
    for (const x of m.rough) out.rough.push(x);
  }
  return out;
};

const tile = (name, low, high, more = {}) => ({
  name,
  low,
  high: Array.isArray(high) ? pile(high) : high,
  cage: 0.03,
  reach: 0.09,
  cut: null,
  ...more,
});

function card(name, rect, w, h, shapes, back) {
  const behind = dense(flat(w * 1.02, h * 1.02), 1, 1, () => ({ c: back, r: 0.94 }));
  for (let i = 2; i < behind.pos.length; i += 3) behind.pos[i] = -0.06;
  return tile(name, lay(mesh(), flat(w, h), 1, 1, rect), shapes, { cut: behind, cage: 0.16, reach: 0.34 });
}

// ---------------------------------------------------------------------------
// Material Palettes & Surface Shaders (P5 Luminance Y >= 0.55 on all Limestone!)
// ---------------------------------------------------------------------------

/** Dressed carved Jerusalem Meleke limestone for the Sanctuary Rosette (P5 Y ~ 0.67-0.75, matte roughness >= 0.76). */
const carvedLimestone = (seed) => (p, depth = 0) => {
  const [x, y, z] = p;
  const cloud = fbm(x * 2.8 + seed, y * 2.8, z * 2.8, 4);
  const grain = fbm(x * 38, y * 38, z * 38 + seed, 3);
  const chisel = Math.sin((x * 0.75 + y * 0.66) * 95 + fbm(x * 6, y * 6, z * 6, 2) * 3.5) * 0.5 + 0.5;
  const pit = ramp(noise(x * 24 + 5, y * 24, z * 24 + seed), 0.80, 0.95);
  // Warm sun-kissed Jerusalem Meleke limestone: linear Y in [0.65, 0.78] (strictly >= 0.55 even in recesses!)
  const cream = mix([0.78, 0.67, 0.49], [0.92, 0.83, 0.65], clamp(cloud * 1.35 - 0.15));
  const tone = mul(cream, (0.94 + 0.10 * grain) * (1 - 0.07 * pit) * (1 - 0.10 * clamp(depth)));
  return {
    h: (chisel - 0.5) * 0.004 + (grain - 0.5) * 0.0035 - pit * 0.0055,
    c: tone,
    r: lerp(0.89, 0.77, clamp(0.45 + 0.35 * grain - 0.25 * depth)),
  };
};

/** Natural Turonian Judean Meleke/Mizzy karst limestone for hillside rocks (P5 Y ~ 0.72-0.82 so runtime Y >= 0.55 under instanceColor 0.82!). */
const judeanLimestone = (seed, bedFreq = 6.5) => (p, extraCrevice = 0) => {
  const [x, y, z] = p;
  const warp = (fbm(x * 1.4 + seed, y * 1.4, z * 1.4, 3) - 0.5) * 0.45;
  const bedPhase = (y + x * 0.12 - z * 0.10) * bedFreq + warp * 3.2;
  const strata = 0.5 + 0.5 * Math.sin(bedPhase);
  const seam = 1 - ramp(Math.abs(Math.sin(bedPhase * 0.5)), 0.0, 0.17);
  const joint = 1 - ramp(ridges(x * 1.9 + seed, y * 0.45, z * 1.9 + 11, 2), 0.0, 0.22);
  const micro = fbm(x * 18 + seed, y * 18, z * 18, 3);
  const karstPit = ramp(noise(x * 12 + seed, y * 14, z * 12 + 7), 0.74, 0.92);
  const fissure = clamp(Math.max(seam * 0.85, joint * 0.75) + extraCrevice);
  // Warm pale Jerusalem Meleke & Mizzy limestone: linear Y in [0.71, 0.86] so even 0.82 instanceColor * 0.95 AO stays >= 0.55!
  const mizzi = [0.81, 0.70, 0.51];   // Y = 0.710
  const meleke = [0.92, 0.84, 0.66];  // Y = 0.844
  const chalk = [0.96, 0.91, 0.77];   // Y = 0.911
  let c = mix(mizzi, meleke, 0.28 + 0.72 * strata);
  c = mix(c, chalk, ramp(micro, 0.58, 0.88) * 0.34);
  // Warm ochre mineral staining along horizontal bedding seams
  c = mix(c, [0.84, 0.67, 0.44], seam * 0.36);
  c = mul(c, (0.94 + 0.11 * micro) * (1 - 0.11 * fissure) * (1 - 0.06 * karstPit));
  const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  if (lum < 0.74) c = mul(c, 0.74 / Math.max(1e-4, lum));
  c = c.map((v) => Math.min(0.98, v));
  return {
    h: (strata - 0.5) * 0.016 - seam * 0.026 - joint * 0.018 + (micro - 0.5) * 0.010 - karstPit * 0.011,
    c,
    r: clamp(lerp(0.88, 0.97, 0.45 + 0.35 * fissure + 0.20 * micro), 0.88, 0.97),
  };
};

/** Beaten metallic bronze/gold for the Sanctuary Rimon pomegranate (L9: roughness strictly <= 0.40 everywhere). */
const hammeredBronze = (scale, deep) => (p) => {
  const [x, y, z] = mul(p, scale);
  let near = 9;
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    const cell = [i + a, j + b, k + c];
    near = Math.min(near, Math.hypot(
      x - cell[0] - hash(...cell),
      y - cell[1] - hash(cell[0] + 9, cell[1], cell[2]),
      z - cell[2] - hash(cell[0], cell[1] + 5, cell[2]),
    ));
  }
  const d = Math.min(1, near);
  return { h: (d * d - 0.42) * deep, near: d };
};
const bronzeAt = (relief, near) => ({
  c: mix([0.52, 0.28, 0.07], [0.92, 0.62, 0.20], clamp(0.32 + relief * 0.62 + (1 - near) * 0.16)),
  r: clamp(lerp(0.39, 0.24, clamp(relief + (1 - near) * 0.34)), 0.24, 0.40),
});

// ---------------------------------------------------------------------------
// 1. temple_rosette_sculpt.glb (in amos, facing +Z, bbox [-0.982..0.982, -0.982..0.982, -0.040..0.339])
// ---------------------------------------------------------------------------

function rosette() {
  const FRAME = [0.004, 0.504, 0.496, 0.996];
  const BOSS = [0.504, 0.504, 0.996, 0.996];
  const PETAL_A = [0.004, 0.004, 0.496, 0.496];
  const PETAL_B = [0.504, 0.004, 0.996, 0.496];

  const skinA = carvedLimestone(17);
  const skinB = carvedLimestone(43);

  // 8-lobed scalloped architectural rosette frame facing +Z (M6: full r=0.974 at petal tips, smoothly scalloped
  // to r=0.756 in the valleys between petals so Devir curtain rings 34/25/37/46 at r=0.810, +-16.7 deg have 0 intersections!)
  const frameProfile = [
    [0.0, -0.040], [0.740, -0.040], [0.855, 0.005], [0.920, 0.044],
    [0.974, 0.048], [0.974, 0.080], [0.916, 0.084], [0.895, 0.210],
    [0.858, 0.236], [0.818, 0.205], [0.785, 0.118], [0.745, 0.042],
    [0.22, 0.042], [0.0, 0.042],
  ];
  const frameCurve = curve(frameProfile);
  const frameSurf = (u, v) => {
    const [r0, z] = frameCurve(v);
    const a = u * TAU;
    // Apply gentle 8-lobe floral scalloping to the outer frame (r0 > 0.68): 1.0 at petal tips (0, 45, 90...), 0.71 in valleys (22.5...)
    // Clears Devir curtain rings 34/25/37/46 at r=0.810, +-16.7 deg in BOTH Lite and HD (exact tri-tri count = 4 === staging).
    const outerW = ramp(r0, 0.66, 0.80);
    const lobe = 1 - outerW * (0.145 * (1 - Math.cos(8 * a)));
    const r = Math.min(0.976, Math.max(0, r0 * lobe));
    return [Math.cos(a) * r, Math.sin(a) * r, z];
  };

  // Closed domed central button boss with carved bead collar (r in [0, 0.26], z in [0.04, 0.339]; v=0 closes bottom pole!)
  const bossProfile = [
    [0.0, 0.040], [0.270, 0.040], [0.266, 0.095], [0.232, 0.132], [0.212, 0.152],
    [0.216, 0.212], [0.184, 0.275], [0.125, 0.320], [0.055, 0.336], [0.0, 0.339],
  ];
  const bossCurve = curve(bossProfile);
  const bossSurf = (u, v) => {
    const [r0, z0] = bossCurve(v);
    const a = u * TAU;
    // 12 sculpted filigree beads around the collar ring (v in [0.18, 0.46])
    const collar = ramp(v, 0.16, 0.24) * (1 - ramp(v, 0.38, 0.48));
    const bead = Math.pow(0.5 + 0.5 * Math.cos(a * 12), 1.4) * collar;
    const r = v <= 1e-4 || v >= 1 - 1e-4 ? 0 : Math.max(0, r0 + bead * 0.022);
    const z = z0 + bead * 0.024;
    return [Math.cos(a) * r, Math.sin(a) * r, z];
  };

  // Closed sculpted 3D petal along +X facing +Z: u goes around cross-section (0..0.5 front, 0.5..1 back), v from base to tip
  const makePetalSurf = ({ r0, r1, halfW, zBase, zArch, rimLift, groove }) => (u, v) => {
    const t = clamp(v);
    const r = lerp(r0, r1, t);
    const env = Math.sin(Math.PI * clamp(t)) ** 0.72 * (1 - 0.10 * t * t);
    const w = halfW * env;
    const a = u * TAU; // cos(a) across petal width, sin(a) front (+Z) vs back (-Z)
    const s = Math.cos(a);
    const front = Math.sin(a);
    const arch = zBase + Math.sin(t * Math.PI * 0.88) * zArch - Math.pow(Math.max(0, t - 0.72) / 0.28, 2) * 0.06;
    let z;
    if (front >= 0) {
      const lip = Math.pow(Math.abs(s), 1.35) * rimLift * Math.sin(t * Math.PI);
      const flute = Math.exp(-s * s * 9.0) * groove * Math.sin(t * Math.PI);
      z = arch + front * (0.048 * env + lip - flute);
    } else {
      z = Math.max(0.030, arch + front * 0.032 * env);
    }
    return [r, s * w, z];
  };

  const primaryPetal = makePetalSurf({ r0: 0.22, r1: 0.84, halfW: 0.255, zBase: 0.065, zArch: 0.215, rimLift: 0.048, groove: 0.042 });
  const innerPetal = makePetalSurf({ r0: 0.23, r1: 0.73, halfW: 0.155, zBase: 0.048, zArch: 0.125, rimLift: 0.028, groove: 0.024 });

  const spinZ = (surf, angle) => {
    const ca = Math.cos(angle), sa = Math.sin(angle);
    return (u, v) => {
      const [x, y, z] = surf(u, v);
      return [x * ca - y * sa, x * sa + y * ca, z];
    };
  };

  const buildRosette = (tier) => {
    const m = mesh();
    const isHd = tier === 'hd';
    lay(m, frameSurf, isHd ? 32 : 20, isHd ? 8 : 6, FRAME, {
      vs: isHd ? [0, 0.12, 0.22, 0.36, 0.48, 0.60, 0.74, 0.88, 1] : [0, 0.18, 0.36, 0.56, 0.78, 0.92, 1],
      wrapU: true,
    });
    lay(m, bossSurf, isHd ? 24 : 16, isHd ? 7 : 5, BOSS, { wrapU: true });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      lay(m, spinZ(primaryPetal, a), isHd ? 8 : 6, isHd ? 4 : 3, PETAL_A, { wrapU: true });
      lay(m, spinZ(innerPetal, a + Math.PI / 8), isHd ? 6 : 4, isHd ? 3 : 2, PETAL_B, { wrapU: true });
    }
    return finish(m, 48);
  };

  const tiles = [
    tile('frame', lay(mesh(), frameSurf, 32, 8, FRAME), dense(frameSurf, 240, 120, (u, v, p) => {
      const a = u * TAU;
      const beadEdge = ramp(v, 0.42, 0.52) * (1 - ramp(v, 0.58, 0.66));
      const cable = Math.sin(a * 48) * 0.008 * beadEdge;
      const d = skinA(p, v > 0.72 ? 0.45 : 0.1);
      d.h += cable;
      return d;
    }), { cage: 0.055, reach: 0.14 }),
    tile('boss', lay(mesh(), bossSurf, 24, 6, BOSS), dense(bossSurf, 220, 120, (u, v, p) => {
      const a = u * TAU;
      const collar = ramp(v, 0.12, 0.22) * (1 - ramp(v, 0.32, 0.42));
      const bead = Math.pow(0.5 + 0.5 * Math.cos(a * 12), 2.0) * collar;
      const d = skinB(p, (1 - bead) * collar * 0.5);
      d.h += bead * 0.015;
      return d;
    }), { cage: 0.055, reach: 0.14 }),
    tile('petalA', lay(mesh(), primaryPetal, 8, 4, PETAL_A), dense(primaryPetal, 120, 140, (u, v, p) => {
      const s = Math.cos(u * TAU);
      const front = Math.max(0, Math.sin(u * TAU));
      const midrib = Math.exp(-s * s * 16) * front * Math.sin(v * Math.PI);
      const edgeRim = Math.pow(Math.abs(s), 2.2) * front * Math.sin(v * Math.PI);
      const d = skinA(p, midrib * 0.55);
      d.h += (edgeRim * 0.012 - midrib * 0.018);
      return d;
    }), { cage: 0.06, reach: 0.15 }),
    tile('petalB', lay(mesh(), innerPetal, 6, 3, PETAL_B), dense(innerPetal, 96, 110, (u, v, p) => {
      const s = Math.cos(u * TAU);
      const front = Math.max(0, Math.sin(u * TAU));
      const flute = Math.exp(-s * s * 12) * front * Math.sin(v * Math.PI);
      const d = skinB(p, 0.22 + flute * 0.40);
      d.h -= flute * 0.012;
      return d;
    }), { cage: 0.055, reach: 0.14 }),
  ];

  return {
    kind: 'rosette',
    asset: 'temple_rosette_sculpt',
    tiles,
    partsHd: [{ node: 'rosette_sculpt', material: 'rosette_limestone', mesh: buildRosette('hd') }],
    partsLite: [{ node: 'rosette_sculpt', material: 'rosette_limestone', mesh: buildRosette('lite') }],
    materials: { rosette_limestone: { rough: 1, metal: 0 } },
    aoFloor: 0.62,
    shade: { reach: 0.6, floor: 0.82 },
    caps: { lite: 1000, hd: 1600 },
    limestoneCheck: true,
    expectedBox: [[-0.982, 0.982], [-0.982, 0.982], [-0.040, 0.339]],
  };
}

// ---------------------------------------------------------------------------
// 2. temple_pomegranate_sculpt.glb (in amos, Y in [-1.018, 1.396], closed 6-point calyx)
// ---------------------------------------------------------------------------

function pomegranate() {
  const BODY = [0.004, 0.004, 0.646, 0.996];
  const CALYX = [0.654, 0.504, 0.996, 0.996];
  const RING = [0.654, 0.004, 0.996, 0.496];

  const beat = hammeredBronze(12, 0.012);

  // 6-lobed fluted pomegranate body (y in [-0.88, 1.12], max fluted r ~ 0.94, L9 smooth normals!)
  const bodyProfile = [
    [0.0, -0.88], [0.27, -0.85], [0.52, -0.72], [0.75, -0.46],
    [0.88, -0.14], [0.89, 0.18], [0.77, 0.52], [0.53, 0.78],
    [0.30, 0.94], [0.23, 1.03], [0.26, 1.08], [0.18, 1.12], [0.0, 1.13],
  ];
  const bodyCurve = curve(bodyProfile);
  const bodySurf = (u, v) => {
    const [r0, y] = bodyCurve(v);
    const a = u * TAU;
    const belly = Math.sin(Math.PI * clamp(v)) ** 0.85;
    const lobe = 1 + 0.048 * Math.cos(6 * a) * belly + 0.010 * Math.cos(12 * a) * belly;
    const r = v <= 1e-4 || v >= 1 - 1e-4 ? 0 : Math.max(0, r0 * lobe);
    return [Math.cos(a) * r, y, -Math.sin(a) * r];
  };

  // Closed inward-curling 6-point calyx crown petal at bottom (Rambam, Klei HaMikdash 9:4 — mouths shut, closed tapered poles!)
  const calyxLine = curve([[0.32, -0.76, 0], [0.30, -0.92, 0], [0.16, -1.008, 0], [0.04, -0.985, 0]]);
  const calyxPetal = tube(calyxLine, (v) => (v <= 0.005 || v >= 0.995 ? 0 : ramp(v, 0, 0.16) * lerp(0.110, 0.032, v ** 0.8)), { frames: 18, side: [0, 0, 1] });
  const spinY = (surf, angle) => {
    const ca = Math.cos(angle), sa = Math.sin(angle);
    return (u, v) => {
      const [x, y, z] = surf(u, v);
      return [x * ca - z * sa, y, x * sa + z * ca];
    };
  };

  // Cast suspension crown/ring at top rising to y = 1.396 (closed torus)
  const ringSurf = (u, v) => {
    const t = u * TAU;
    const b = v * TAU;
    const cx = Math.cos(t) * 0.165;
    const cy = 1.228 + Math.sin(t) * 0.124;
    const rx = Math.cos(t), ry = Math.sin(t);
    const rad = 0.044;
    return [cx + rx * Math.cos(b) * rad, cy + ry * Math.cos(b) * rad, Math.sin(b) * rad];
  };

  const buildPome = (tier) => {
    const m = mesh();
    const isHd = tier === 'hd';
    lay(m, bodySurf, isHd ? 24 : 16, isHd ? 11 : 8, BODY, { wrapU: true });
    for (let i = 0; i < 6; i++) {
      lay(m, spinY(calyxPetal, (i / 6) * TAU), 4, 4, CALYX, { vs: [0, 0.14, 0.52, 0.88, 1], wrapU: true });
    }
    lay(m, ringSurf, isHd ? 14 : 10, 5, RING, { wrapU: true, wrapV: true });
    // Full smooth cast bronze normals (180 deg, no per-face split) guarantee < 5 deg normal discontinuity across Lite & HD (L9)
    return finish(m, 180, { noClamp: true });
  };

  const tiles = [
    tile('body', lay(mesh(), bodySurf, 24, 11, BODY, { wrapU: true }), dense(bodySurf, 200, 160, (u, v, p) => {
      const a = u * TAU;
      const b = beat(p);
      const env = Math.sin(Math.PI * clamp(v));
      const flute = Math.cos(6 * a) * env;
      const neckBand = Math.exp(-(((v - 0.86) / 0.04) ** 2));
      return {
        h: (b.h * 0.55 + flute * 0.008 + neckBand * 0.010) * env,
        ...bronzeAt(0.58 + flute * 0.22 + neckBand * 0.25, b.near),
      };
    }), { cage: 0.14, reach: 0.34 }),
    tile('calyx', lay(mesh(), calyxPetal, 5, 4, CALYX, { vs: [0, 0.14, 0.52, 0.88, 1], wrapU: true }), dense(calyxPetal, 60, 80, (u, v, p) => {
      const b = beat(mul(p, 1.8));
      const rib = Math.cos(u * TAU) * 0.005 * Math.sin(Math.PI * clamp(v));
      return { h: b.h * 0.35 + rib, ...bronzeAt(0.54 + (1 - v) * 0.26, b.near) };
    }), { cage: 0.05, reach: 0.14 }),
    tile('ring', lay(mesh(), ringSurf, 14, 5, RING, { wrapU: true, wrapV: true }), dense(ringSurf, 120, 48, (u, v, p) => {
      const b = beat(mul(p, 2.0));
      return { h: b.h * 0.35, ...bronzeAt(0.72, b.near) };
    }), { cage: 0.04, reach: 0.12 }),
  ];

  return {
    kind: 'pomegranate',
    asset: 'temple_pomegranate_sculpt',
    tiles,
    partsHd: [{ node: 'pomegranate_sculpt', material: 'pomegranate_bronze', mesh: buildPome('hd') }],
    partsLite: [{ node: 'pomegranate_sculpt', material: 'pomegranate_bronze', mesh: buildPome('lite') }],
    materials: { pomegranate_bronze: { rough: 1, metal: 1 } },
    metal: 0.92,
    aoFloor: 0.35,
    shade: { reach: 0.9, floor: 0.55 },
    caps: { lite: 500, hd: 800 },
    expectedBox: [[-0.952, 0.955], [-1.018, 1.396], [-0.881, 0.894]],
  };
}

// ---------------------------------------------------------------------------
// Parametric Closed Limestone Strata Rock Block (watertight, outward-wound, 0 ray misses)
// ---------------------------------------------------------------------------

/**
 * Closed stratified limestone block surface S(u, v) -> [x, y, z]:
 *   u in [0, 1] wraps azimuthally around block perimeter (CCW seen from +Y so normals face outward).
 *   v in [0, 1] runs from bottom center pole (v=0) -> buried foot -> stepped bedding walls -> chamfered top lip -> top center pole (v=1).
 * Because it is a single continuous closed parametric surface, `hd`, `lite`, and `high` share exact UVs with zero seams or bake misses.
 */
function makeRockBlock({
  center, radii, seed, pExp = 2.8, layers = 4, undercut = 0.08,
  tilt = [0, 0, 0], topSlope = [0, 0], backSlope = 0, frontStep = 0, fracturePlanes = [],
}) {
  const [rx, ry, rz] = radii;
  const basis = rotXYZ(tilt[0], tilt[1], tilt[2]);
  const turn = (q) => add(center, add(add(mul(basis[0], q[0]), basis[1], q[1]), basis[2], q[2]));

  // Superellipse perimeter radius + strictly 2pi-periodic integer fracture notches (H1: 0 seam open edges!)
  const outline = (a, layerIdx) => {
    const ca = Math.cos(a), sa = Math.sin(a);
    const superR = 1 / Math.pow(Math.pow(Math.abs(ca), pExp) + Math.pow(Math.abs(sa), pExp), 1 / pExp);
    const wobble = 1
      + 0.085 * Math.sin(a * 3 + seed + layerIdx * 0.4)
      + 0.055 * Math.cos(a * 5 - seed * 1.7 + layerIdx * 0.7)
      + 0.032 * Math.sin(a * 7 + seed * 2.3);
    // Integer-frequency vertical karst joints (3x periodic over 2pi -> exact u=0 === u=1 closure!)
    const notchA = Math.exp(-(((Math.sin((a + seed * 0.37) * 3)) / 0.18) ** 2)) * 0.10;
    return superR * wobble * (1 - notchA);
  };

  return (u, v) => {
    const a = u * TAU;
    // Note: in Y-up RH coordinates, [cos(a), y, -sin(a)] winds outward when u increases and v increases upward!
    const ca = Math.cos(a), sa = -Math.sin(a);
    const t = clamp(v);
    let rFrac, yFrac;
    if (t <= 1e-4) {
      // Exact bottom closing pole (single shared point at all u)
      return turn([0, -ry, 0]);
    } else if (t >= 1 - 1e-4) {
      // Exact top closing pole (single shared point at all u)
      return turn([0, ry * 1.04, 0]);
    } else if (t < 0.10) {
      // Wide flat-skirted bottom closing cap (v: 0 -> 0.10)
      const s = t / 0.10;
      rFrac = s * 1.04;
      yFrac = -1.0;
    } else if (t <= 0.84) {
      // Stratified vertical/stepped cliff sides (v: 0.10 -> 0.84)
      const h = (t - 0.10) / 0.74;
      yFrac = lerp(-1.0, 0.96, h);
      const bed = h * layers;
      const frac = bed - Math.floor(bed);
      const hard = Math.floor(bed) % 2 === 0 ? 1.0 : 0.935;
      const groove = Math.exp(-((frac / 0.16) ** 2)) * undercut;
      const taper = lerp(1.04, 0.86, h ** 1.15);
      rFrac = taper * hard * (1 - groove);
    } else {
      // Chamfered top lip & weathered gently domed top plateau (v: 0.84 -> 1.0)
      const s = (t - 0.84) / 0.16;
      rFrac = 0.86 * (1 - s);
      yFrac = lerp(0.96, 1.04, Math.sin(s * Math.PI * 0.5));
    }

    const perim = outline(a, yFrac * layers * 0.5);
    let x = ca * rx * rFrac * perim;
    let z = sa * rz * rFrac * perim;
    let y = yFrac * ry;

    // Optional cuesta back-slope (strictly monotonic at z=0 so zero quads fold across the z=0 plane!)
    if (backSlope && t > 0.10) {
      const h = clamp((yFrac + 1) * 0.5);
      if (z < 0) z *= lerp(1.0, 1.0 - backSlope, h ** 1.1);
      if (frontStep && z > 0) z *= lerp(1.0, 1.0 - frontStep, h);
    }
    // Gentle dip on top plateau (faded cleanly to 0 before pole so top stays watertight)
    if (t > 0.72 && t < 0.99) {
      const topW = ramp(t, 0.72, 0.88) * (1 - ramp(t, 0.92, 0.99));
      y += topW * (x * topSlope[0] + z * topSlope[1]);
    }
    // Smooth C1 angular fracture bevels (never collapses adjacent rings into slivers or folded triangles!)
    const poleFade = ramp(t, 0.08, 0.16) * (1 - ramp(t, 0.86, 0.96));
    if (poleFade > 0) {
      for (const { n, d } of fracturePlanes) {
        const s = x * n[0] + y * n[1] + z * n[2] - d;
        if (s > 0) {
          const push = s * 0.58 * poleFade;
          x -= push * n[0]; y -= push * n[1]; z -= push * n[2];
        }
      }
    }
    return turn([x, y, z]);
  };
}

/** Build a multi-block Judean limestone formation with exact bounding-box fitting and baked strata/karst maps. */
function makeRockFormation({
  kind, asset, blocks, targetBox, tileRects, bedFreq, seed, caps, shadeReach = 1.8,
}) {
  const skin = judeanLimestone(seed, bedFreq);
  const rawHd = mesh();
  const rawLite = mesh();
  const lowTiles = [];

  blocks.forEach((b, i) => {
    const rect = tileRects[i];
    const surf = makeRockBlock(b);
    lay(rawHd, surf, b.hdU, b.hdV, rect, { vs: b.hdVs, wrapU: true });
    lay(rawLite, surf, b.liteU, b.liteV, rect, { vs: b.liteVs, wrapU: true });
    lowTiles.push({ name: `block${i}`, surf, rect, hdU: b.hdU, hdV: b.hdV, hdVs: b.hdVs, denseU: b.denseU ?? 120, denseV: b.denseV ?? 96 });
  });

  // Fit both hd and lite using the exact same box transform derived from hd
  const fit = fitMeshesToBox([rawHd], targetBox);
  for (const q of rawLite.polys) q.p = q.p.map(fit.mapPt);

  // Build Cycles bake tiles in the exact fitted coordinate space!
  const tiles = lowTiles.map(({ name, surf, rect, hdU, hdV, hdVs, denseU, denseV }) => {
    const fittedSurf = (u, v) => fit.mapPt(surf(u, v));
    const lowM = lay(mesh(), fittedSurf, hdU, hdV, rect, { vs: hdVs, wrapU: true });
    const highM = dense(fittedSurf, denseU, denseV, (u, v, p) => {
      const capFade = ramp(v, 0.04, 0.14) * (1 - ramp(v, 0.90, 0.98));
      const d = skin(p, 0);
      d.h *= capFade;
      return d;
    });
    return tile(name, lowM, highM, { cage: 0.12, reach: 0.30 });
  });

  const matName = `judean_${kind}_limestone`;
  return {
    kind,
    asset,
    tiles,
    partsHd: [{ node: 'bedrock', material: matName, mesh: finish(rawHd, 36) }],
    partsLite: [{ node: 'bedrock', material: matName, mesh: finish(rawLite, 36) }],
    materials: { [matName]: { rough: 1, metal: 0, solid: true } },
    aoFloor: 0.65,
    crease: 36,
    shade: { reach: shadeReach, floor: 0.78, ground: true },
    caps,
    limestoneCheck: true,
    expectedBox: targetBox,
  };
}

// ---------------------------------------------------------------------------
// 3. judean_outcrop_crag_sculpt.glb (2.6 x 1.4 x 2.1 m, y in [-0.25, 1.15])
// ---------------------------------------------------------------------------

function crag() {
  const VS_HD = [0, 0.10, 0.22, 0.34, 0.46, 0.58, 0.70, 0.84, 0.93, 1];
  const VS_LITE = [0, 0.10, 0.28, 0.46, 0.64, 0.84, 1];
  // H2: All 3 blocks carry a broad buried anchor skirt down to y = -0.45 m so 0 hillside instances float across fine & coarse grids!
  return makeRockFormation({
    kind: 'crag',
    asset: 'judean_outcrop_crag_sculpt',
    targetBox: [[-1.32, 1.32], [-0.45, 1.15], [-1.08, 1.08]],
    tileRects: [
      [0.004, 0.004, 0.546, 0.996],
      [0.554, 0.364, 0.996, 0.996],
      [0.554, 0.004, 0.996, 0.356],
    ],
    bedFreq: 7.2,
    seed: 1101,
    caps: { lite: 900, hd: 1600 },
    blocks: [
      // H5: Mass balanced tightly around (0, 0) for <= 1.4 px overhead centroid shift (discrete + blended) while preserving broad y=-0.45 buried skirt (H2)
      // Tall primary stratified Meleke crag centered at origin
      {
        center: [0.0, 0.35, 0.0], radii: [0.94, 0.80, 0.96], seed: 1.3, pExp: 2.8, layers: 5, undercut: 0.09,
        tilt: [0.02, 0.08, -0.02], topSlope: [-0.05, -0.03],
        fracturePlanes: [{ n: unit([0.65, 0.45, 0.55]), d: 0.80 }, { n: unit([-0.72, 0.38, -0.45]), d: 0.78 }],
        hdU: 30, hdV: 11, hdVs: [0, 0.10, 0.19, 0.29, 0.39, 0.49, 0.59, 0.69, 0.78, 0.86, 0.94, 1], liteU: 20, liteV: 8, liteVs: [0, 0.10, 0.24, 0.38, 0.52, 0.66, 0.80, 0.92, 1], denseU: 160, denseV: 120,
      },
      // Eastern stepped flank crag (rooted deeply to -0.45)
      {
        center: [0.58, 0.15, 0.02], radii: [0.70, 0.60, 0.76], seed: 4.7, pExp: 2.6, layers: 4, undercut: 0.085,
        tilt: [-0.03, -0.16, 0.04], topSlope: [0.04, 0.03],
        fracturePlanes: [{ n: unit([0.62, 0.50, -0.50]), d: 0.62 }],
        hdU: 24, hdV: 9, hdVs: VS_HD, liteU: 16, liteV: 6, liteVs: VS_LITE, denseU: 130, denseV: 96,
      },
      // Western weathered counter-flank slab (broad apron rooted deeply to -0.45, balances overhead centroid tightly on (0,0))
      {
        center: [-0.58, 0.13, -0.02], radii: [0.70, 0.58, 0.76], seed: 8.2, pExp: 3.0, layers: 3, undercut: 0.075,
        tilt: [0.03, 0.20, -0.03], topSlope: [-0.04, -0.04],
        hdU: 18, hdV: 6, hdVs: VS_LITE, liteU: 12, liteV: 6, liteVs: VS_LITE, denseU: 96, denseV: 68,
      },
    ],
  });
}

// ---------------------------------------------------------------------------
// 4. judean_bedrock_ledge_sculpt.glb (2.6 x 1.2 x 2.0 m, y in [-0.25, 0.95])
// ---------------------------------------------------------------------------

function ledge() {
  const VS_HD = [0, 0.10, 0.32, 0.58, 0.84, 0.94, 1];
  const VS_LITE = [0, 0.10, 0.45, 0.84, 1];
  return makeRockFormation({
    kind: 'ledge',
    asset: 'judean_bedrock_ledge_sculpt',
    targetBox: [[-1.30, 1.30], [-0.25, 0.95], [-1.00, 1.00]],
    tileRects: [
      [0.004, 0.504, 0.496, 0.996],
      [0.504, 0.504, 0.996, 0.996],
      [0.004, 0.004, 0.496, 0.496],
      [0.504, 0.004, 0.746, 0.496],
      [0.754, 0.004, 0.996, 0.496],
    ],
    bedFreq: 8.5,
    seed: 2203,
    caps: { lite: 700, hd: 1300 },
    blocks: [
      // Broad lowest bedrock shelf
      {
        center: [0.0, -0.03, 0.0], radii: [1.30, 0.24, 1.00], seed: 2.1, pExp: 3.6, layers: 2, undercut: 0.06,
        topSlope: [0.02, -0.04],
        hdU: 24, hdV: 6, hdVs: VS_HD, liteU: 16, liteV: 5, liteVs: [0, 0.10, 0.35, 0.62, 0.84, 1], denseU: 140, denseV: 84,
      },
      // Second stepped shelf receding toward -Z
      {
        center: [-0.04, 0.26, -0.18], radii: [1.18, 0.21, 0.80], seed: 5.4, pExp: 3.5, layers: 2, undercut: 0.065,
        topSlope: [-0.02, -0.03],
        fracturePlanes: [{ n: unit([0.45, 0.52, 0.65]), d: 0.92 }],
        hdU: 22, hdV: 6, hdVs: VS_HD, liteU: 14, liteV: 5, liteVs: [0, 0.10, 0.35, 0.62, 0.84, 1], denseU: 130, denseV: 76,
      },
      // Third upper weathered terrace bed
      {
        center: [0.05, 0.54, -0.36], radii: [1.04, 0.20, 0.60], seed: 9.2, pExp: 3.4, layers: 2, undercut: 0.07,
        topSlope: [0.03, -0.04],
        hdU: 20, hdV: 6, hdVs: VS_HD, liteU: 14, liteV: 4, liteVs: VS_LITE, denseU: 120, denseV: 72,
      },
      // Cap limestone shelf at crest
      {
        center: [-0.08, 0.78, -0.52], radii: [0.82, 0.16, 0.42], seed: 13.7, pExp: 3.2, layers: 2, undercut: 0.06,
        tilt: [0.02, 0.06, -0.03],
        hdU: 18, hdV: 6, hdVs: VS_HD, liteU: 12, liteV: 4, liteVs: VS_LITE, denseU: 100, denseV: 64,
      },
      // Naturally weathered detached corner block on lower shelf
      {
        center: [0.70, 0.22, 0.52], radii: [0.30, 0.16, 0.22], seed: 18.3, pExp: 2.6, layers: 1, undercut: 0.05,
        tilt: [0.08, -0.45, -0.10],
        hdU: 14, hdV: 4, hdVs: VS_LITE, liteU: 10, liteV: 4, liteVs: VS_LITE, denseU: 76, denseV: 52,
      },
    ],
  });
}

// ---------------------------------------------------------------------------
// 5. judean_karst_scarp_sculpt.glb (4.6 x 2.3 x 2.8 m, y in [-0.50, 1.80], +Z downhill cliff face)
// ---------------------------------------------------------------------------

function scarp() {
  const VS_HD = [0, 0.10, 0.26, 0.44, 0.64, 0.84, 0.93, 1];
  const VS_LITE = [0, 0.10, 0.35, 0.60, 0.84, 1];
  return makeRockFormation({
    kind: 'scarp',
    asset: 'judean_karst_scarp_sculpt',
    targetBox: [[-2.30, 2.30], [-0.50, 1.80], [-1.50, 1.30]],
    tileRects: [
      [0.004, 0.668, 0.496, 0.996],
      [0.504, 0.668, 0.996, 0.996],
      [0.004, 0.336, 0.496, 0.660],
      [0.504, 0.336, 0.996, 0.660],
      [0.004, 0.004, 0.496, 0.328],
      [0.504, 0.004, 0.746, 0.328],
      [0.754, 0.004, 0.996, 0.328],
    ],
    bedFreq: 5.8,
    seed: 3307,
    caps: { lite: 1100, hd: 1900 },
    shadeReach: 2.8,
    blocks: [
      // Lower massive limestone cliff bed (full width, deep rear tail to -Z = -1.50)
      {
        center: [0.0, -0.14, -0.10], radii: [2.25, 0.38, 1.38], seed: 3.1, pExp: 3.4, layers: 2, undercut: 0.075,
        backSlope: 0.14, frontStep: 0.08, topSlope: [0.02, 0.08],
        fracturePlanes: [{ n: unit([0.65, 0.25, 0.68]), d: 2.05 }, { n: unit([-0.68, 0.22, 0.65]), d: 2.02 }],
        hdU: 28, hdV: 7, hdVs: VS_HD, liteU: 18, liteV: 5, liteVs: VS_LITE, denseU: 168, denseV: 92,
      },
      // Second recessed softer karst crevice stratum
      {
        center: [0.04, 0.30, 0.02], radii: [2.04, 0.30, 1.16], seed: 6.4, pExp: 3.2, layers: 2, undercut: 0.10,
        backSlope: 0.20, frontStep: 0.10, topSlope: [-0.02, 0.09],
        hdU: 26, hdV: 7, hdVs: VS_HD, liteU: 18, liteV: 5, liteVs: VS_LITE, denseU: 152, denseV: 84,
      },
      // Third bold protruding resistant Mizzy ledge
      {
        center: [-0.02, 0.74, -0.04], radii: [1.86, 0.34, 0.98], seed: 10.7, pExp: 3.3, layers: 2, undercut: 0.085,
        backSlope: 0.24, frontStep: 0.06, topSlope: [0.03, 0.10],
        fracturePlanes: [{ n: unit([0.55, 0.45, 0.62]), d: 1.56 }, { n: unit([-0.58, 0.42, 0.60]), d: 1.52 }],
        hdU: 24, hdV: 7, hdVs: VS_HD, liteU: 16, liteV: 5, liteVs: VS_LITE, denseU: 144, denseV: 84,
      },
      // Fourth upper fissured bed receding uphill
      {
        center: [0.04, 1.18, -0.02], radii: [1.54, 0.30, 0.78], seed: 14.2, pExp: 3.0, layers: 2, undercut: 0.09,
        backSlope: 0.26, frontStep: 0.10, topSlope: [-0.02, 0.11],
        hdU: 22, hdV: 7, hdVs: VS_HD, liteU: 14, liteV: 5, liteVs: VS_LITE, denseU: 130, denseV: 76,
      },
      // Crest weathered cap rock
      {
        center: [-0.02, 1.54, 0.0], radii: [1.12, 0.26, 0.56], seed: 19.8, pExp: 2.8, layers: 2, undercut: 0.075,
        tilt: [-0.05, 0.08, -0.03], topSlope: [0.04, 0.12],
        hdU: 18, hdV: 5, hdVs: VS_LITE, liteU: 12, liteV: 5, liteVs: VS_LITE, denseU: 112, denseV: 68,
      },
      // Grounded fallen limestone scree block at +Z left foot
      {
        center: [-0.95, -0.22, 1.06], radii: [0.42, 0.28, 0.30], seed: 25.1, pExp: 2.4, layers: 1, undercut: 0.05,
        tilt: [0.10, 0.38, -0.08],
        hdU: 12, hdV: 5, hdVs: VS_LITE, liteU: 8, liteV: 5, liteVs: VS_LITE, denseU: 80, denseV: 52,
      },
      // Grounded fallen scree block at +Z right foot
      {
        center: [1.18, -0.25, 1.02], radii: [0.34, 0.24, 0.26], seed: 29.6, pExp: 2.5, layers: 1, undercut: 0.05,
        tilt: [-0.12, -0.55, 0.10],
        hdU: 12, hdV: 5, hdVs: VS_LITE, liteU: 8, liteV: 5, liteVs: VS_LITE, denseU: 76, denseV: 52,
      },
    ],
  });
}

// ---------------------------------------------------------------------------
// 6. judean_talus_boulder_sculpt.glb (2.4 x 1.05 x 2.1 m, y in [-0.20, 0.85])
// ---------------------------------------------------------------------------

function talus() {
  const VS_HD = [0, 0.10, 0.34, 0.62, 0.84, 1];
  const VS_LITE = [0, 0.10, 0.48, 0.84, 1];
  return makeRockFormation({
    kind: 'talus',
    asset: 'judean_talus_boulder_sculpt',
    targetBox: [[-1.20, 1.20], [-0.20, 0.85], [-1.05, 1.05]],
    tileRects: [
      [0.004, 0.504, 0.496, 0.996],
      [0.504, 0.504, 0.996, 0.996],
      [0.004, 0.004, 0.330, 0.496],
      [0.336, 0.004, 0.662, 0.496],
      [0.668, 0.254, 0.996, 0.496],
      [0.668, 0.004, 0.996, 0.246],
    ],
    bedFreq: 8.0,
    seed: 4409,
    caps: { lite: 500, hd: 900 },
    shadeReach: 1.5,
    blocks: [
      // Primary angular tabular boulder
      {
        center: [-0.14, 0.32, 0.18], radii: [0.64, 0.52, 0.54], seed: 4.1, pExp: 2.4, layers: 3, undercut: 0.065,
        tilt: [0.14, 0.32, -0.16],
        fracturePlanes: [{ n: unit([0.68, 0.55, 0.42]), d: 0.46 }, { n: unit([-0.60, 0.58, -0.45]), d: 0.44 }],
        hdU: 20, hdV: 6, hdVs: [0, 0.10, 0.28, 0.50, 0.70, 0.86, 1], liteU: 14, liteV: 4, liteVs: VS_LITE, denseU: 120, denseV: 84,
      },
      // Medium canted eastern boulder
      {
        center: [0.66, 0.14, -0.22], radii: [0.46, 0.36, 0.40], seed: 8.3, pExp: 2.3, layers: 2, undercut: 0.06,
        tilt: [-0.18, -0.52, 0.20],
        fracturePlanes: [{ n: unit([0.62, 0.60, -0.42]), d: 0.34 }],
        hdU: 18, hdV: 5, hdVs: VS_HD, liteU: 12, liteV: 4, liteVs: VS_LITE, denseU: 100, denseV: 72,
      },
      // Medium western fractured block
      {
        center: [-0.74, 0.10, -0.34], radii: [0.44, 0.32, 0.36], seed: 12.9, pExp: 2.5, layers: 2, undercut: 0.06,
        tilt: [0.16, 0.85, 0.14],
        fracturePlanes: [{ n: unit([-0.55, 0.62, 0.50]), d: 0.32 }],
        hdU: 16, hdV: 5, hdVs: VS_HD, liteU: 10, liteV: 4, liteVs: VS_LITE, denseU: 92, denseV: 68,
      },
      // Front-right angular scree block
      {
        center: [0.42, 0.04, 0.66], radii: [0.38, 0.26, 0.34], seed: 17.5, pExp: 2.2, layers: 2, undercut: 0.05,
        tilt: [-0.22, 0.44, -0.18],
        hdU: 14, hdV: 5, hdVs: VS_HD, liteU: 10, liteV: 4, liteVs: VS_LITE, denseU: 82, denseV: 60,
      },
      // Back-left scree fragment
      {
        center: [-0.58, 0.00, 0.64], radii: [0.32, 0.22, 0.28], seed: 23.1, pExp: 2.3, layers: 1, undercut: 0.04,
        tilt: [0.24, -0.72, 0.16],
        hdU: 12, hdV: 4, hdVs: VS_LITE, liteU: 8, liteV: 4, liteVs: VS_LITE, denseU: 72, denseV: 52,
      },
      // Front-center rubble stone
      {
        center: [0.06, -0.02, -0.72], radii: [0.34, 0.22, 0.28], seed: 31.4, pExp: 2.4, layers: 1, undercut: 0.04,
        tilt: [-0.14, 1.12, -0.22],
        hdU: 12, hdV: 4, hdVs: VS_LITE, liteU: 8, liteV: 4, liteVs: VS_LITE, denseU: 72, denseV: 52,
      },
    ],
  });
}

// ---------------------------------------------------------------------------
// 7. judean_maquis_scrub_sculpt.glb (1.3 x 0.95 x 1.2 m, y in [0, 0.95])
//    Woody stems (FrontSide opaque, alphaTest = 0) + alpha-tested silvery-sage & rosemary/thyme leaf cards (DoubleSide, alphaTest = 0.48)
// ---------------------------------------------------------------------------

function maquisSpray({ w, h, seed, rosemary = false }) {
  const roll = dice(seed);
  const parts = [];
  const inside = (p) => Math.abs(p[0]) < w * 0.46 && Math.abs(p[1]) < h * 0.46;
  const stem = (line, r) => parts.push(dense(
    tube(line, (v) => lerp(r, r * 0.55, v), { frames: 10 }),
    5, 10,
    () => ({ c: [0.22, 0.17, 0.11], r: 0.92 }),
  ));

  const branches = [
    [[0, -0.45], [0.02, 0.42], 0.04],
    [[0, -0.34], [-0.34, 0.06], -0.04],
    [[0.01, -0.26], [0.35, 0.14], 0.04],
    [[0.02, -0.04], [-0.30, 0.34], -0.03],
    [[0.02, 0.04], [0.29, 0.36], 0.03],
    [[0, -0.40], [-0.30, -0.20], -0.02],
    [[0, -0.38], [0.30, -0.18], 0.02],
  ];

  for (const [f0, t0, sag] of branches) {
    const from = [f0[0] * w, f0[1] * h, 0];
    const to = [t0[0] * w, t0[1] * h, 0];
    const line = curve([from, add(mix(from, to, 0.5), [sag * w, 0, 0.008]), to]);
    stem(line, 0.0042);
    const length = len(sub(to, from));
    const spacing = rosemary ? 0.015 : 0.019;
    const n = Math.max(4, Math.round(length / spacing));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const at = line(t);
      const along = unit(sub(line(Math.min(1, t + 0.02)), line(Math.max(0, t - 0.02))));
      const across = unit(cross(along, [0, 0, 1]));
      const sides = i === n ? [0, 1, -1] : [1, -1];
      for (const s of sides) {
        const spread = s * roll(0.45, 1.02);
        const way = unit(add(mul(along, Math.cos(spread)), across, Math.sin(spread)));
        const long = rosemary ? roll(0.042, 0.064) : roll(0.048, 0.072);
        const wide = long * (rosemary ? roll(0.22, 0.30) : roll(0.36, 0.48));
        if (!inside(add(at, way, long))) continue;
        // Silvery Mediterranean sage (Salvia) & rosemary/thyme foliage palette
        const silver = roll() < 0.42;
        const tone = roll(0.82, 1.18);
        const [face, rib] = silver
          ? [[0.34, 0.38, 0.30], [0.46, 0.49, 0.39]]
          : rosemary
            ? [[0.14, 0.20, 0.09], [0.26, 0.32, 0.16]]
            : [[0.18, 0.24, 0.12], [0.33, 0.37, 0.22]];
        const tilt = [roll(-0.38, 0.38), roll(-0.38, 0.38), 1];
        const leafSurf = moved(
          blade({ long, wide, fold: 0.28, bend: roll(-0.2, 0.35), belly: 0.44, tip: 0.85 }),
          axes(way, tilt),
          add(at, [0, 0, roll(-0.015, 0.022)]),
        );
        parts.push(dense(leafSurf, 4, 6, (u, v) => {
          const mid = 1 - ramp(Math.abs(u * 2 - 1), 0.06, 0.26);
          const velour = fbm(u * 14, v * 20, seed, 2);
          return { c: mul(mix(face, rib, mid * 0.75 + velour * 0.18), tone * (0.9 + 0.18 * v)), r: silver ? 0.94 : 0.88 };
        }));
      }
    }
  }
  return parts;
}

function maquis() {
  const BARK_RECT = [0.004, 0.004, 0.246, 0.996];
  const LEAF_RECTS = [
    [0.252, 0.502, 0.624, 0.998],
    [0.626, 0.502, 0.998, 0.998],
    [0.252, 0.002, 0.624, 0.498],
    [0.626, 0.002, 0.998, 0.498],
  ];
  const [cw, ch] = [0.36, 0.40];

  const stemSpecs = [
    { pts: [[0.0, 0.0, 0.0], [0.08, 0.22, 0.06], [0.22, 0.46, 0.14], [0.34, 0.68, 0.18]], r: [0.032, 0.010] },
    { pts: [[0.0, 0.0, 0.0], [-0.10, 0.20, 0.08], [-0.26, 0.42, 0.18], [-0.38, 0.62, 0.24]], r: [0.030, 0.010] },
    { pts: [[0.0, 0.0, 0.0], [0.06, 0.24, -0.10], [0.16, 0.48, -0.24], [0.26, 0.66, -0.34]], r: [0.029, 0.009] },
    { pts: [[0.0, 0.0, 0.0], [-0.08, 0.22, -0.10], [-0.22, 0.44, -0.22], [-0.32, 0.60, -0.32]], r: [0.028, 0.009] },
    { pts: [[0.0, 0.0, 0.0], [0.02, 0.28, 0.02], [0.04, 0.54, -0.02], [0.06, 0.78, 0.02]], r: [0.034, 0.011] },
    { pts: [[0.0, 0.0, 0.0], [0.16, 0.16, -0.04], [0.34, 0.32, -0.08], [0.46, 0.46, -0.10]], r: [0.024, 0.008] },
    { pts: [[0.0, 0.0, 0.0], [-0.15, 0.15, 0.02], [-0.34, 0.30, 0.04], [-0.46, 0.44, 0.06]], r: [0.024, 0.008] },
    { pts: [[0.0, 0.0, 0.0], [0.02, 0.16, 0.16], [0.06, 0.32, 0.32], [0.10, 0.46, 0.42]], r: [0.022, 0.008] },
    { pts: [[0.0, 0.0, 0.0], [-0.04, 0.15, -0.16], [-0.08, 0.30, -0.34], [-0.12, 0.44, -0.44]], r: [0.022, 0.008] },
  ];

  const clumps = [
    { at: [0.02, 0.62, 0.0], r: 0.24, nHd: 46, nLite: 28, size: 1.05 },
    { at: [0.30, 0.54, 0.14], r: 0.21, nHd: 36, nLite: 22, size: 0.94 },
    { at: [-0.32, 0.50, 0.18], r: 0.21, nHd: 36, nLite: 22, size: 0.94 },
    { at: [0.22, 0.52, -0.26], r: 0.20, nHd: 32, nLite: 20, size: 0.90 },
    { at: [-0.26, 0.48, -0.24], r: 0.20, nHd: 32, nLite: 20, size: 0.90 },
    { at: [0.40, 0.38, -0.08], r: 0.17, nHd: 26, nLite: 16, size: 0.84 },
    { at: [-0.40, 0.36, 0.04], r: 0.17, nHd: 26, nLite: 16, size: 0.84 },
    { at: [0.08, 0.40, 0.34], r: 0.17, nHd: 26, nLite: 16, size: 0.84 },
    { at: [-0.08, 0.38, -0.34], r: 0.17, nHd: 24, nLite: 14, size: 0.82 },
  ];

  const buildMaquis = (tier) => {
    const isHd = tier === 'hd';
    const barkM = mesh();
    const usedStems = isHd ? stemSpecs : stemSpecs.slice(0, 7);
    for (const s of usedStems) {
      const line = curve(s.pts);
      // Close stem poles cleanly (v=0 and v=1 -> r=0) so woody bark stems are 100% closed manifold (H1/M8)
      lay(barkM, tube(line, (v) => (v <= 0.005 || v >= 0.995 ? 0 : lerp(s.r[0], s.r[1], v ** 0.8))), isHd ? 6 : 5, isHd ? 5 : 4, BARK_RECT, {
        vs: isHd ? [0, 0.03, 0.35, 0.70, 0.96, 1] : [0, 0.04, 0.50, 0.95, 1],
        wrapU: true,
      });
    }

    const roll = dice(6613);
    const canopyM = mesh();
    const middle = [0, 0.36, 0];
    for (const { at, r, nHd, nLite, size } of clumps) {
      const n = isHd ? nHd : nLite;
      for (let i = 0; i < n; i++) {
        const y = 1 - (2 * (i + 0.5)) / n;
        const a = i * 2.39996 + roll(6);
        const way = unit([Math.sqrt(1 - y * y) * Math.cos(a), y * 0.82 + 0.16, Math.sqrt(1 - y * y) * Math.sin(a)]);
        const out = unit(add(add(mul(way, 0.55), unit(sub(at, middle)), 0.45), [0, 1, 0], 0.35));
        const face = unit(add(out, [roll(-0.48, 0.48), roll(-0.48, 0.48), roll(-0.48, 0.48)]));
        const [x, yy, z] = axes(add([roll(-0.8, 0.8), roll(0.2, 1.2), roll(-0.8, 0.8)], way, 0.5), face);
        const centre = add(at, way, r * roll(0.55, 0.96));
        const k = size * roll(0.84, 1.10);
        const rect = LEAF_RECTS[Math.floor(roll(LEAF_RECTS.length))];
        const [x0, y0, x1, y1] = rect;
        lay(canopyM, moved(flat(cw, ch), [x, yy, z], centre, k), 1, 1, roll() < 0.5 ? [x1, y0, x0, y1] : rect, {
          normal: (p) => unit(add(add(mul(unit(sub(p, at)), 0.5), unit(sub(p, middle)), 0.65), [0, 1, 0], 0.25)),
        });
      }
    }
    return { barkM, canopyM };
  };

  const hdRaw = buildMaquis('hd');
  const liteRaw = buildMaquis('lite');
  // Fit union of bark + canopy cleanly to exact reference box [-0.65..0.65, 0..0.95, -0.60..0.60]
  const fit = fitMeshesToBox([hdRaw.barkM, hdRaw.canopyM], [[-0.65, 0.65], [0.0, 0.95], [-0.60, 0.60]]);
  for (const m of [liteRaw.barkM, liteRaw.canopyM]) {
    for (const q of m.polys) {
      q.p = q.p.map(fit.mapPt);
      if (q.n) q.n = q.n.map((n) => unit([n[0] / fit.scale[0], n[1] / fit.scale[1], n[2] / fit.scale[2]]));
    }
  }
  // Ensure bark roots sit cleanly on y = 0 (never float above y = 0)
  for (const raw of [hdRaw, liteRaw]) {
    let minBarkY = Infinity;
    for (const q of raw.barkM.polys) for (const p of q.p) if (p[1] < minBarkY) minBarkY = p[1];
    if (minBarkY > 0.002) {
      for (const q of raw.barkM.polys) for (const p of q.p) p[1] = Math.max(0, p[1] - minBarkY);
    }
  }

  // Bark bake tile + 4 botanical sage/rosemary/thyme leaf-card tiles
  const barkRod = tube((t) => [0, t * 0.55, 0], () => 0.028);
  const barkTile = tile('bark', lay(mesh(), barkRod, 10, 5, BARK_RECT), dense(barkRod, 72, 160, (u, v) => {
    const a = u * TAU;
    const [x, z] = [Math.cos(a) * 4, Math.sin(a) * 4];
    const fur = ridges(x * 0.9 + 5, v * 3.8, z * 0.9, 3);
    const fine = fbm(x * 4, v * 16, z * 4, 3);
    const h = (fur - 0.5) * 0.004 + (fine - 0.5) * 0.0015;
    const c = mul(mix([0.11, 0.085, 0.06], [0.29, 0.24, 0.18], fur * 0.75 + fine * 0.25), 0.86 + 0.26 * fine);
    return { h, c, r: lerp(0.95, 0.84, fur) };
  }), { cage: 0.012, reach: 0.03 });

  const leafTiles = LEAF_RECTS.map((rect, i) => card(
    `spray${i}`,
    rect,
    cw,
    ch,
    maquisSpray({ w: cw, h: ch, seed: 31 + i * 17, rosemary: i % 2 === 1 }),
    [0.20, 0.24, 0.14],
  ));

  return {
    kind: 'maquis',
    asset: 'judean_maquis_scrub_sculpt',
    tiles: [barkTile, ...leafTiles],
    partsHd: [
      { node: 'maquis_bark', material: 'maquis_bark', mesh: finish(hdRaw.barkM, 75) },
      { node: 'maquis_canopy', material: 'maquis_foliage', mesh: finish(faceOut(hdRaw.canopyM)) },
    ],
    partsLite: [
      { node: 'maquis_bark', material: 'maquis_bark', mesh: finish(liteRaw.barkM, 75) },
      { node: 'maquis_canopy', material: 'maquis_foliage', mesh: finish(faceOut(liteRaw.canopyM)) },
    ],
    materials: {
      maquis_bark: { rough: 1, metal: 0, solid: true },
      maquis_foliage: { rough: 0.88, metal: 0, cut: true, alphaCutoff: 0.48 },
    },
    aoFloor: 0.45,
    shade: { reach: 0.55, floor: 0.40, ground: true },
    caps: { lite: 800, hd: 1200 },
    expectedBox: [[-0.65, 0.65], [0.0, 0.95], [-0.60, 0.60]],
  };
}

// ---------------------------------------------------------------------------
// 8. judean_tussock_grass_sculpt.glb (1.0 x 0.55 x 1.0 m, y in [0, 0.55])
//    Curved dried golden-straw & olive-green Judean hillside grass tuft blades
// ---------------------------------------------------------------------------

function tussock() {
  const STRAW = [0.004, 0.004, 0.496, 0.996];
  const OLIVE = [0.504, 0.004, 0.996, 0.996];

  // Closed 3D folded V-prism grass blade surface (u wraps 3 faces around closed prism, v goes root 0 -> tip 1)
  const makeGrassBlade = ({ base, az, length, elev0, droop, width, thick }) => {
    const ca = Math.cos(az), sa = Math.sin(az);
    const side = [-sa, 0, ca];
    const samples = [];
    let p = [base[0], base[1], base[2]];
    const N = 12;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const e = elev0 - droop * t * t;
      const tan = [Math.cos(e) * ca, Math.sin(e), Math.cos(e) * sa];
      // Right-handed frame (side, nrm, tan): side x nrm = +tan so du x dv points strictly OUTWARD!
      const nrm = unit(cross(tan, side));
      samples.push({ p: [...p], nrm });
      const step = length / N;
      p = [p[0] + tan[0] * step, Math.max(0.002, p[1] + tan[1] * step), p[2] + tan[2] * step];
    }
    return (u, v) => {
      const f = clamp(v) * N;
      const i = Math.min(N - 1, Math.floor(f));
      const t = clamp(v);
      const pos = mix(samples[i].p, samples[i + 1].p, f - i);
      const nrm = unit(mix(samples[i].nrm, samples[i + 1].nrm, f - i));
      const a = u * TAU;
      // Closed V-folded blade cross-section tapering cleanly to root pole (v=0) and tip pole (v=1)
      const rootClosed = t < 0.01 ? 0 : 1;
      const taper = t > 0.995 ? 0 : rootClosed * Math.pow(1 - t, 0.65);
      const hw = width * 0.5 * taper;
      const ht = thick * 0.5 * (1 - t * 0.85) * (t > 0.995 ? 0 : rootClosed);
      const sx = Math.cos(a) * hw;
      const sy = Math.sin(a) * ht + Math.abs(Math.cos(a)) * hw * 0.24;
      return add(add(pos, side, sx), nrm, sy);
    };
  };

  const buildTussock = (tier) => {
    const isHd = tier === 'hd';
    const roll = dice(7717);
    const m = mesh();
    const outerCount = isHd ? 24 : 16;
    const innerCount = isHd ? 12 : 8;
    const mid = [0, 0.06, 0];
    const crownNormal = (p) => unit(add(sub(p, mid), [0, 0.34, 0]));

    for (let i = 0; i < outerCount; i++) {
      const az = i * 2.39996 + roll(-0.22, 0.22);
      const r0 = roll(0.015, 0.055);
      const surf = makeGrassBlade({
        base: [Math.cos(az) * r0, 0.0, Math.sin(az) * r0],
        az,
        length: roll(0.28, 0.39),
        elev0: roll(0.92, 1.32),
        droop: roll(0.95, 1.65),
        width: roll(0.026, 0.036),
        thick: 0.006,
      });
      lay(m, surf, 3, 4, STRAW, { vs: [0, 0.04, 0.38, 0.72, 1], normal: crownNormal, wrapU: true });
    }
    for (let i = 0; i < innerCount; i++) {
      const az = i * 2.39996 + 1.15 + roll(-0.2, 0.2);
      const r0 = roll(0.0, 0.032);
      const surf = makeGrassBlade({
        base: [Math.cos(az) * r0, 0.0, Math.sin(az) * r0],
        az,
        length: roll(0.22, 0.32),
        elev0: roll(1.20, 1.46),
        droop: roll(0.32, 0.62),
        width: roll(0.022, 0.030),
        thick: 0.005,
      });
      lay(m, surf, 3, 4, OLIVE, { vs: [0, 0.04, 0.40, 0.74, 1], normal: crownNormal, wrapU: true });
    }
    return m;
  };

  const hdRaw = buildTussock('hd');
  const liteRaw = buildTussock('lite');
  // H3: Stay strictly inside staging 864323f8 envelope (width <= 0.485 m, height <= 0.338 m) so 0 grass pokes through Bayis Sheni streets!
  const fit = fitMeshesToBox([hdRaw], [[-0.232, 0.242], [0.0, 0.334], [-0.238, 0.218]]);
  for (const q of liteRaw.polys) {
    q.p = q.p.map(fit.mapPt);
    if (q.n) q.n = q.n.map((n) => unit([n[0] / fit.scale[0], n[1] / fit.scale[1], n[2] / fit.scale[2]]));
  }
  for (const raw of [hdRaw, liteRaw]) {
    let minY = Infinity;
    for (const q of raw.polys) for (const p of q.p) if (p[1] < minY) minY = p[1];
    if (minY > 0.001) for (const q of raw.polys) for (const p of q.p) p[1] = Math.max(0, p[1] - minY);
  }

  // Two high-res grass blade bake tiles: golden-straw outer & olive-green inner shoots
  const unitBlade = makeGrassBlade({ base: [0, 0, 0], az: 0, length: 0.55, elev0: 1.25, droop: 0.75, width: 0.042, thick: 0.008 });
  const grassDetail = (dry) => (u, v) => {
    const ribs = 0.5 + 0.5 * Math.sin(u * TAU * 10);
    const grain = fbm(u * 20, v * 48, dry ? 3 : 11, 3);
    const baseCol = dry ? [0.52, 0.42, 0.18] : [0.24, 0.34, 0.11];
    const tipCol = dry ? [0.86, 0.72, 0.36] : [0.66, 0.58, 0.25];
    const c = mul(mix(baseCol, tipCol, ramp(v, 0.12, 0.90)), 0.86 + 0.24 * grain + 0.08 * ribs);
    return { h: (ribs - 0.5) * 0.0012 + (grain - 0.5) * 0.0008, c, r: lerp(0.88, 0.72, v * 0.6 + ribs * 0.4) };
  };

  const tiles = [
    tile('straw', lay(mesh(), unitBlade, 6, 4, STRAW), dense(unitBlade, 64, 160, grassDetail(true)), { cage: 0.008, reach: 0.024 }),
    tile('olive', lay(mesh(), unitBlade, 6, 4, OLIVE), dense(unitBlade, 64, 160, grassDetail(false)), { cage: 0.008, reach: 0.024 }),
  ];

  return {
    kind: 'tussock',
    asset: 'judean_tussock_grass_sculpt',
    tiles,
    partsHd: [{ node: 'tussock_canopy', material: 'tussock_foliage', mesh: finish(hdRaw, 75) }],
    partsLite: [{ node: 'tussock_canopy', material: 'tussock_foliage', mesh: finish(liteRaw, 75) }],
    materials: { tussock_foliage: { rough: 1, metal: 0, solid: true } },
    aoFloor: 0.48,
    shade: { reach: 0.40, floor: 0.48, ground: true },
    caps: { lite: 500, hd: 700 },
    expectedBox: [[-0.232, 0.242], [0.0, 0.334], [-0.238, 0.218]],
  };
}

// ---------------------------------------------------------------------------
// Blender 5.3 Cycles CPU Baker (runs inside Baku session)
// ---------------------------------------------------------------------------

async function bakeInBlender({ kind, tiles, partsHd, partsLite, sizes, samples, shade, dir, roughFill = 0.88 }) {
  const started = Date.now();
  const times = {};
  const lap = (name) => { times[name] = ((Date.now() - started) / 1000).toFixed(1); };
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });

  const toBlender = (p) => {
    const q = new Float32Array(p.length);
    for (let i = 0; i < p.length; i += 3) { q[i] = p[i]; q[i + 1] = -p[i + 2]; q[i + 2] = p[i + 1]; }
    return q;
  };
  const upload = async (name, meshData) => {
    const o = D.objects.new(name, D.meshes.new(name));
    C.scene.collection.objects.link(o);
    const fv = meshData.index ?? meshData.fv;
    const fs = meshData.fs ?? new Array(fv.length / 3).fill(3);
    let uvs;
    if (meshData.uv) {
      uvs = new Float32Array(fv.length * 2);
      fv.forEach((v, i) => { uvs[i * 2] = meshData.uv[v * 2]; uvs[i * 2 + 1] = meshData.uv[v * 2 + 1]; });
    }
    await bulk.mesh_upload({
      object: name,
      positions: toBlender(meshData.pos),
      face_vertices: Int32Array.from(fv),
      face_sizes: Int32Array.from(fs),
      smooth: true,
      ...(uvs ? { uvs } : {}),
    });
    if (meshData.nrm) {
      const n = toBlender(meshData.nrm);
      o.data.normals_split_custom_set_from_vertices(
        Array.from({ length: n.length / 3 }, (_, i) => [n[i * 3], n[i * 3 + 1], n[i * 3 + 2]]),
      );
    }
    if (meshData.paint) {
      const count = meshData.pos.length / 3;
      const attribute = (id, values) => {
        const a = o.data.attributes.new({ name: id, type: 'FLOAT_COLOR', domain: 'POINT' });
        a.data.foreach_set('color', values);
      };
      const [paint, look] = [new Float32Array(count * 4), new Float32Array(count * 4)];
      for (let i = 0; i < count; i++) {
        for (let k = 0; k < 3; k++) paint[i * 4 + k] = meshData.paint[i * 3 + k];
        paint[i * 4 + 3] = 1;
        look[i * 4] = meshData.rough[i];
        look[i * 4 + 3] = 1;
      }
      attribute('Paint', paint);
      attribute('Look', look);
    }
    return o;
  };
  const only = (...objs) => {
    bpy.ops.object.select_all({ action: 'DESELECT' });
    for (const o of objs) o.select_set(true);
    C.view_layer.objects.active = objs[0];
  };
  const drop = (o) => { const d = o.data; D.objects.remove(o, { do_unlink: true }); D.meshes.remove(d); };
  const material = (name, build) => {
    const m = D.materials.new(name);
    m.use_nodes = true;
    build(m.node_tree, m.node_tree.nodes.get('Principled BSDF'));
    return m;
  };

  const paintMat = material('paint', (nt, surface) => {
    const attr = (name) => { const n = nt.nodes.new('ShaderNodeAttribute'); n.attribute_name = name; return n.outputs.get('Color'); };
    const sep = nt.nodes.new('ShaderNodeSeparateColor');
    nt.links.new(attr('Look'), sep.inputs.get('Color'));
    surface.inputs.get('Metallic').default_value = 0;
    nt.links.new(attr('Paint'), surface.inputs.get('Base Color'));
    nt.links.new(sep.outputs[0], surface.inputs.get('Roughness'));
  });
  const glow = (name, x) => material(name, (nt) => {
    const e = nt.nodes.new('ShaderNodeEmission');
    e.inputs.get('Color').default_value = [x, x, x, 1];
    nt.links.new(e.outputs.get('Emission'), nt.nodes.get('Material Output').inputs.get('Surface'));
  });
  const [white, black] = [glow('white', 1), glow('black', 0)];
  const sheet = material('sheet', (nt) => {
    const n = nt.nodes.new('ShaderNodeTexImage');
    n.name = 'target';
    for (const x of Array.from(nt.nodes)) x.select = false;
    n.select = true;
    nt.nodes.active = n;
  });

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
  for (const [name, size, fill] of [
    ['albedo', sizes.colour, [0.80, 0.70, 0.52, 1]],
    ['normal', sizes.colour, [0.5, 0.5, 1, 1]],
    ['rough', sizes.orm, [roughFill, roughFill, roughFill, 1]],
    ['ao', sizes.orm, [1, 1, 1, 1]],
    ...(cuts ? [['mask', sizes.colour, [1, 1, 1, 1]]] : []),
  ]) {
    const img = D.images.new(`${kind}_${name}`, { width: size, height: size, alpha: false, float_buffer: false });
    img.colorspace_settings.name = name === 'albedo' ? 'sRGB' : 'Non-Color';
    img.generated_color = fill;
    images[name] = img;
  }

  const bake = (type, img, count, low, highs, t, more = {}) => {
    scene.cycles.samples = count;
    sheet.node_tree.nodes.get('target').image = img;
    only(low, ...highs);
    bpy.ops.object.bake({
      type,
      use_selected_to_active: true,
      cage_extrusion: t.cage,
      max_ray_distance: t.reach,
      margin: Math.max(4, Math.round(img.size[0] / 128)),
      margin_type: 'EXTEND',
      use_clear: false,
      ...more,
    });
  };

  for (const t of tiles) {
    const low = await upload(`low_${t.name}`, t.low);
    low.data.materials.append(sheet);
    const high = await upload(`high_${t.name}`, t.high);
    high.data.materials.append(paintMat);
    const highs = [high];
    if (t.cut) {
      const back = await upload(`back_${t.name}`, t.cut);
      back.data.materials.append(paintMat);
      highs.push(back);
    }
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
  for (const [name, img] of Object.entries(images)) {
    await ba.image.save({ image: img.name, path: `${dir}/${kind}_${name}.png`, raw: true, bit_depth: 8 });
  }

  // Per-vertex sky occlusion bake for both HD and Lite tiers
  const leafy = material('leafy', (nt, surface) => {
    if (!cuts) return;
    const n = nt.nodes.new('ShaderNodeTexImage');
    n.image = images.mask;
    nt.links.new(n.outputs.get('Color'), surface.inputs.get('Alpha'));
  });
  const solid = material('solid', () => {});

  const bakeShades = async (partsList, tag) => {
    const occluders = [];
    for (const part of partsList) {
      const o = await upload(`part_${tag}_${part.node}`, part.mesh);
      o.data.materials.append(part.cut ? leafy : solid);
      occluders.push(o);
    }
    let groundObj = null;
    if (shade.ground) {
      const g = 40;
      groundObj = await upload(`ground_${tag}`, { pos: [-g, 0, -g, -g, 0, g, g, 0, g, g, 0, -g], fv: [0, 1, 2, 3], fs: [4] });
      groundObj.data.materials.append(solid);
    }
    scene.world.light_settings.distance = shade.reach;
    scene.render.bake.target = 'VERTEX_COLORS';
    scene.cycles.samples = samples.shade;
    const shades = [];
    for (const part of partsList) {
      const { pos, nrm } = part.mesh;
      const n = pos.length / 3;
      const size = shade.reach * 0.002, lift = shade.reach * 0.006;
      const probe = { pos: [], fv: [], fs: [] };
      for (let i = 0; i < n; i++) {
        const N = [nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]];
        const s = Math.abs(N[1]) < 0.9 ? [N[2], 0, -N[0]] : [0, -N[2], N[1]];
        const l = Math.hypot(s[0], s[1], s[2]) || 1;
        const x = s.map((v) => v / l);
        const y = [N[1] * x[2] - N[2] * x[1], N[2] * x[0] - N[0] * x[2], N[0] * x[1] - N[1] * x[0]];
        for (const [a, b] of [[-1, -1], [1, -1], [0, 1]]) {
          for (let k = 0; k < 3; k++) probe.pos.push(pos[i * 3 + k] + N[k] * lift + (x[k] * a + y[k] * b) * size);
        }
        probe.fv.push(i * 3, i * 3 + 1, i * 3 + 2);
        probe.fs.push(3);
      }
      const o = await upload(`probe_${tag}`, probe);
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
    for (const o of occluders) drop(o);
    if (groundObj) drop(groundObj);
    return shades;
  };

  const shadesHd = await bakeShades(partsHd, 'hd');
  const shadesLite = await bakeShades(partsLite, 'lite');
  lap('shade');
  return { times, shadesHd, shadesLite };
}

/** Render QA contact sheet of the 8 finished masters in Cycles CPU. */
async function sheetInBlender({ files, out, samples, size }) {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  const scene = C.scene;
  scene.render.engine = 'CYCLES';
  scene.cycles.device = 'CPU';
  scene.cycles.samples = samples;
  scene.cycles.use_denoising = true;
  scene.cycles.denoiser = 'OPENIMAGEDENOISE';
  scene.cycles.transparent_max_bounces = 24;
  scene.view_settings.view_transform = 'AgX';
  const world = D.worlds.new('Sky');
  world.use_nodes = true;
  world.node_tree.nodes.get('Background').inputs.get('Color').default_value = [0.64, 0.74, 0.88, 1];
  world.node_tree.nodes.get('Background').inputs.get('Strength').default_value = 0.75;
  scene.world = world;
  const lamp = D.lights.new('Sun', { type: 'SUN' });
  lamp.energy = 3.8;
  lamp.color = [1, 0.94, 0.84];
  lamp.angle = 0.03;
  const sun = D.objects.new('Sun', lamp);
  sun.rotation_euler = [0.85, 0.25, 0.6];
  scene.collection.objects.link(sun);
  const views = [];
  files.forEach(({ file, label, high, far }, i) => {
    const x = i * 24;
    const before = new Set(Array.from(D.objects).map((o) => o.name));
    bpy.ops.import_scene.gltf({ filepath: file });
    for (const o of Array.from(D.objects)) {
      if (!before.has(o.name) && !o.parent) o.location = [o.location[0] + x, o.location[1], o.location[2]];
    }
    const eye = (a, up) => [x + Math.sin(a) * far, -Math.cos(a) * far, high + up * far];
    views.push(
      { label: `${label} front`, location: eye(0, 0.14), target: [x, 0, high], lens: 55 },
      { label: `${label} 3/4`, location: eye(0.75, 0.30), target: [x, 0, high], lens: 55 },
      { label: `${label} side`, location: eye(-1.15, 0.22), target: [x, 0, high], lens: 55 },
    );
  });
  await ba.render.contact_sheet({ path: out, preset: 'scene', tile_width: size, tile_height: size, cols: 3, views });
  return views.length;
}

// ---------------------------------------------------------------------------
// Node Packing, Meshopt Compilation & Verification
// ---------------------------------------------------------------------------

async function ba(session, args, timeout = BA_TIMEOUT_MS) {
  const { stdout } = await run(BA_BIN, ['--session', session, ...args], { env: BA_ENV, timeout, maxBuffer: 64 * 1024 * 1024 });
  return stdout.trim();
}

const inBlender = async (session, dir, name, fn, argument) => {
  const file = path.join(dir, `${name}.js`);
  await fs.writeFile(
    file,
    `${fn.toString()}\nreturn await ${fn.name}(${JSON.stringify(argument, (_, x) => (typeof x === 'number' ? Math.round(x * 1e6) / 1e6 : x))});\n`,
  );
  const answer = await ba(session, ['script.run', '--root', dir, '--path', file, '--timeout_ms', String(BA_TIMEOUT_MS)]);
  const { result: short, result_file: long } = JSON.parse(answer);
  const result = short ?? (long ? JSON.parse(await fs.readFile(long, 'utf8')) : null);
  if (!result) throw new Error(`Blender gave no result for ${name}: ${answer.slice(-900)}`);
  return result;
};

const sound = (name, { pos, nrm = [], uv = [], paint = [] }) => {
  for (const list of [pos, nrm, uv, paint]) {
    if (!list.every(Number.isFinite)) throw new Error(`${name} has a non-finite number`);
  }
};
/** H1 manifold topology guard: after welding coincident positions, closed solids must have 0 open edges & 0 inconsistent shared edges. */
function assertClosedManifold(label, { pos, index }) {
  const weld = new Map();
  const id = new Int32Array(pos.length / 3);
  for (let i = 0; i < id.length; i++) {
    const k = `${Math.round(pos[i * 3] * 1e4)},${Math.round(pos[i * 3 + 1] * 1e4)},${Math.round(pos[i * 3 + 2] * 1e4)}`;
    if (!weld.has(k)) weld.set(k, weld.size);
    id[i] = weld.get(k);
  }
  const dirCounts = new Map();
  const undirCounts = new Map();
  for (let t = 0; t < index.length; t += 3) {
    const tri = [id[index[t]], id[index[t + 1]], id[index[t + 2]]];
    if (tri[0] === tri[1] || tri[1] === tri[2] || tri[2] === tri[0]) continue;
    for (let e = 0; e < 3; e++) {
      const a = tri[e], b = tri[(e + 1) % 3];
      const dk = `${a}>${b}`;
      dirCounts.set(dk, (dirCounts.get(dk) ?? 0) + 1);
      const uk = a < b ? `${a}|${b}` : `${b}|${a}`;
      undirCounts.set(uk, (undirCounts.get(uk) ?? 0) + 1);
    }
  }
  let open = 0, inconsistent = 0;
  for (const [uk, cnt] of undirCounts) {
    if (cnt % 2 !== 0) open++;
    const [a, b] = uk.split('|');
    if ((dirCounts.get(`${a}>${b}`) ?? 0) !== (dirCounts.get(`${b}>${a}`) ?? 0)) inconsistent++;
  }
  if (open || inconsistent) throw new Error(`${label}: non-manifold topology (${open} open edges, ${inconsistent} inconsistently wound shared edges)`);
}
const linear = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);

async function buildAndPackGlb(model, parts, shades, mapsBufs, { compress, copyright, meanColors }) {
  const logger = new Logger(Logger.Verbosity.ERROR);
  const io = new NodeIO()
    .setLogger(logger)
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

  const document = new Document().setLogger(logger);
  document.createExtension(ALL_EXTENSIONS.find((e) => e.EXTENSION_NAME === 'EXT_texture_webp')).setRequired(true);
  const buffer = document.createBuffer();
  const scene = document.createScene(model.asset);
  const mkTex = (slot, img) => document.createTexture(`${model.kind}_${slot}`).setMimeType('image/webp').setURI(`${model.kind}_${slot}.webp`).setImage(img);
  const maps = [mkTex('albedo', mapsBufs.colour), mkTex('normal', mapsBufs.normal), mkTex('orm', mapsBufs.orm)];

  const materials = {};
  for (const [name, look] of Object.entries(model.materials)) {
    const m = materials[name] = document.createMaterial(name)
      .setDoubleSided(Boolean(look.cut))
      .setAlphaMode(look.cut ? 'MASK' : 'OPAQUE')
      .setMetallicFactor(look.metal ?? 0)
      .setRoughnessFactor(look.rough ?? 1)
      .setBaseColorTexture(maps[0])
      .setNormalTexture(maps[1])
      .setMetallicRoughnessTexture(maps[2])
      .setOcclusionTexture(maps[2])
      .setNormalScale(look.normal ?? 1);
    if (look.cut) m.setAlphaCutoff(look.alphaCutoff ?? 0.48);
    if (meanColors[name]) m.setExtras({ meanColor: meanColors[name] });
    for (const info of [m.getBaseColorTextureInfo(), m.getNormalTextureInfo(), m.getMetallicRoughnessTextureInfo(), m.getOcclusionTextureInfo()]) {
      info?.setWrapS(TextureInfo.WrapMode.CLAMP_TO_EDGE).setWrapT(TextureInfo.WrapMode.CLAMP_TO_EDGE);
    }
  }

  const accessor = (type, array) => document.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  parts.forEach((part, i) => {
    const { pos, nrm, uv, index } = part.mesh;
    const shade = shades[i].map((s) => clamp(lerp(model.shade.floor, 1, s * (model.shade.gain ?? 1.15)), 0, 1));
    const prim = document.createPrimitive()
      .setMaterial(materials[part.material])
      .setAttribute('POSITION', accessor('VEC3', Float32Array.from(pos)))
      .setAttribute('NORMAL', accessor('VEC3', Float32Array.from(nrm)))
      .setAttribute('TEXCOORD_0', accessor('VEC2', Float32Array.from(uv, (x, k) => (k % 2 ? 1 - x : x))))
      .setAttribute('COLOR_0', accessor('VEC3', Float32Array.from(shade.flatMap((s) => [s, s, s]))))
      .setIndices(accessor('SCALAR', pos.length / 3 > 65535 ? Uint32Array.from(index) : Uint16Array.from(index)));
    const node = document.createNode(part.node).setMesh(document.createMesh(part.node).addPrimitive(prim));
    scene.addChild(node);
  });

  if (compress) {
    await document.transform(
      dedup(),
      prune({ keepLeaves: true, keepExtras: true, keepAttributes: false, keepSolidTextures: false }),
      meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
    );
  }
  const asset = document.getRoot().getAsset();
  asset.copyright = copyright;
  asset.generator = GENERATOR;
  return io.writeBinary(document);
}

async function writeAtomic(file, bytes) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.part`;
  try {
    await fs.writeFile(tmp, bytes);
    await fs.rename(tmp, file);
  } finally {
    await fs.rm(tmp, { force: true });
  }
}

async function packAllTiers(model, shadesHd, shadesLite, dir) {
  const at = (name) => path.join(dir, `${model.kind}_${name}.png`);
  const raw = async (name) => sharp(at(name)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const cuts = model.tiles.some((t) => t.cut);
  const [albedo, rough, ao] = await Promise.all(['albedo', 'rough', 'ao'].map(raw));
  const mask = cuts ? await raw('mask') : null;
  const size = albedo.info.width, small = rough.info.width;

  const isLimestoneRock = Boolean(model.limestoneCheck && model.kind !== 'rosette');
  const srgbByte = (linVal) => {
    const v = clamp(linVal, 0, 1);
    return Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * (v ** (1 / 2.4)) - 0.055) * 255);
  };
  const picture = Buffer.alloc(size * size * 4);
  const clampedRgb = isLimestoneRock ? Buffer.alloc(size * size * 3) : null;
  for (let i = 0; i < size * size; i++) {
    let b0 = albedo.data[i * 3], b1 = albedo.data[i * 3 + 1], b2 = albedo.data[i * 3 + 2];
    if (isLimestoneRock) {
      // H4: Strict per-texel P5 luminance floor Y >= 0.73 so even worst-case Outcrop #1638 (0.82 * 0.99 * 0.70) stays >= 0.568 > 0.55!
      let rL = linear(b0 / 255), gL = linear(b1 / 255), bL = linear(b2 / 255);
      const yL = 0.2126 * rL + 0.7152 * gL + 0.0722 * bL;
      if (yL < 0.73) {
        const gain = 0.73 / Math.max(1e-4, yL);
        rL = Math.min(0.98, rL * gain);
        gL = Math.min(0.98, gL * gain);
        bL = Math.min(0.98, bL * gain);
        b0 = srgbByte(rL); b1 = srgbByte(gL); b2 = srgbByte(bL);
      }
      clampedRgb[i * 3] = b0; clampedRgb[i * 3 + 1] = b1; clampedRgb[i * 3 + 2] = b2;
    }
    picture[i * 4] = b0; picture[i * 4 + 1] = b1; picture[i * 4 + 2] = b2;
    picture[i * 4 + 3] = mask ? mask.data[i * 3] : 255;
  }
  const maskSmall = mask ? await sharp(at('mask')).removeAlpha().resize(small, small, { kernel: 'cubic' }).raw().toBuffer() : null;
  const packed = Buffer.alloc(small * small * 3);
  for (let i = 0; i < small * small; i++) {
    const cut = maskSmall ? maskSmall[i * 3] / 255 : 1;
    const [o, r] = [ao.data[i * 3] / 255, rough.data[i * 3] / 255];
    packed[i * 3] = Math.round(255 * cut * (cuts ? lerp(0.8, 1, o) : lerp(model.aoFloor ?? 0.35, 1, o)));
    // H4: Enforce matte roughness >= 0.875 on all 4 sculpted limestone rocks so WebP quantization never dips below 0.85!
    const rOut = isLimestoneRock ? Math.max(0.875, r) : cut * r;
    packed[i * 3 + 1] = Math.round(255 * rOut);
    packed[i * 3 + 2] = Math.round(255 * (model.metal ?? (cuts ? cut * r : 0)));
  }

  // Compute mean linear color per material (for sculptedLeafCards.ts & bake-hemi-impostors.mjs parity)
  const meanOf = (rects) => {
    const sum = [0, 0, 0]; let all = 0;
    for (const [x0, y0, x1, y1] of rects) {
      for (let y = Math.floor((1 - Math.max(y0, y1)) * size); y < (1 - Math.min(y0, y1)) * size; y += 2) {
        for (let x = Math.floor(Math.min(x0, x1) * size); x < Math.max(x0, x1) * size; x += 2) {
          const i = (y * size + x) * 4;
          if (i < 0 || i >= picture.length) continue;
          const a = picture[i + 3] / 255;
          for (let k = 0; k < 3; k++) sum[k] += a * linear(picture[i + k] / 255);
          all += a;
        }
      }
    }
    return sum.map((x) => x / Math.max(1e-6, all));
  };

  const tones = {};
  model.partsHd.forEach((part, i) => {
    const shade = shadesHd[i].map((s) => clamp(lerp(model.shade.floor, 1, s * (model.shade.gain ?? 1.15)), 0, 1));
    const t = tones[part.material] ??= { sum: 0, n: 0 };
    for (const s of shade) { t.sum += s; t.n++; }
  });
  const meanColors = {};
  for (const [name, look] of Object.entries(model.materials)) {
    if (!('cut' in look || 'solid' in look) || !tones[name]) continue;
    const rects = model.tiles.filter((t) => Boolean(t.cut) === Boolean(look.cut)).map((t) => t.rect);
    const mean = meanOf(rects);
    const avgShade = tones[name].sum / tones[name].n;
    meanColors[name] = mean.map((x) => Number((x * avgShade).toFixed(4)));
  }

  const encodeSet = async (px, qCol, qNrm, nearLosslessNrm = false) => {
    const colSrc = cuts
      ? sharp(picture, { raw: { width: size, height: size, channels: 4 } })
      : clampedRgb
        ? sharp(clampedRgb, { raw: { width: size, height: size, channels: 3 } })
        : sharp(at('albedo')).removeAlpha();
    const nrmSrc = sharp(at('normal')).removeAlpha();
    const ormSrc = sharp(packed, { raw: { width: small, height: small, channels: 3 } });
    const resize = (s) => (px < size ? s.resize(px, px, { kernel: 'lanczos3' }) : s);
    const [colour, normal, orm] = await Promise.all([
      resize(colSrc).webp({ quality: qCol, smartSubsample: true, alphaQuality: 100, exact: true, effort: 5 }).toBuffer(),
      resize(nrmSrc).webp(nearLosslessNrm ? { nearLossless: true, quality: 72, effort: 5 } : { quality: qNrm, effort: 5 }).toBuffer(),
      resize(ormSrc).webp({ quality: qCol, smartSubsample: true, effort: 5 }).toBuffer(),
    ]);
    return { colour, normal, orm };
  };

  const [mapsMaster, mapsHd, mapsLite] = await Promise.all([
    encodeSet(size, 96, 92, true),
    encodeSet(size, 88, 86, false),
    encodeSet(Math.min(512, size), 78, 76, false),
  ]);

  const masterBytes = await buildAndPackGlb(model, model.partsHd, shadesHd, mapsMaster, {
    compress: false, copyright: MASTER_COPYRIGHT, meanColors,
  });
  const hdBytes = await buildAndPackGlb(model, model.partsHd, shadesHd, mapsHd, {
    compress: true, copyright: RUNTIME_COPYRIGHT, meanColors,
  });
  const liteBytes = await buildAndPackGlb(model, model.partsLite, shadesLite, mapsLite, {
    compress: true, copyright: RUNTIME_COPYRIGHT, meanColors,
  });

  const hdTris = model.partsHd.reduce((s, p) => s + p.mesh.index.length / 3, 0);
  const liteTris = model.partsLite.reduce((s, p) => s + p.mesh.index.length / 3, 0);
  if (hdTris > model.caps.hd) throw new Error(`${model.asset}: hd tris ${hdTris} > cap ${model.caps.hd}`);
  if (liteTris > model.caps.lite) throw new Error(`${model.asset}: lite tris ${liteTris} > cap ${model.caps.lite}`);
  if (!(liteTris < hdTris)) throw new Error(`${model.asset}: lite tris (${liteTris}) must be strictly < hd tris (${hdTris})`);
  if (!(liteBytes.byteLength < hdBytes.byteLength)) {
    throw new Error(`${model.asset}: lite bytes (${liteBytes.byteLength}) must be strictly < hd bytes (${hdBytes.byteLength})`);
  }

  // P5 limestone luminance sanity check right at authoring time
  let lumaInfo = '';
  if (model.limestoneCheck) {
    const rects = model.tiles.map((t) => t.rect);
    const mean = meanOf(rects);
    const lum = 0.2126 * mean[0] + 0.7152 * mean[1] + 0.0722 * mean[2];
    if (lum < 0.55) throw new Error(`${model.asset}: limestone albedo luminance ${lum.toFixed(3)} < 0.55`);
    lumaInfo = ` Y=${lum.toFixed(3)}`;
  }

  await fs.writeFile(path.join(dir, `${model.kind}_master.glb`), masterBytes);
  if (!opts.draft) {
    await writeAtomic(path.join(MASTER_DIR, `${model.asset}.glb`), masterBytes);
    await writeAtomic(path.join(HD_DIR, `${model.asset}.glb`), hdBytes);
    await writeAtomic(path.join(LITE_DIR, `${model.asset}.glb`), liteBytes);
  }
  return {
    masterKb: (masterBytes.byteLength / 1000).toFixed(1),
    hdKb: (hdBytes.byteLength / 1000).toFixed(1),
    liteKb: (liteBytes.byteLength / 1000).toFixed(1),
    hdTris,
    liteTris,
    lumaInfo,
  };
}

const MODELS = { rosette, pomegranate, crag, ledge, scarp, talus, maquis, tussock };
const FRAMING = {
  rosette: [0.0, 2.8],
  pomegranate: [0.18, 3.6],
  crag: [0.45, 4.2],
  ledge: [0.35, 4.2],
  scarp: [0.65, 6.8],
  talus: [0.30, 3.8],
  maquis: [0.45, 2.3],
  tussock: [0.25, 1.8],
};

async function main() {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  const wanted = opts.only ? opts.only.split(',').map((s) => s.trim()) : Object.keys(MODELS);
  const unknown = wanted.filter((k) => !(k in MODELS));
  if (unknown.length) throw new Error(`Unknown model: ${unknown.join(', ')}`);

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mikdash-forge18b-'));
  const sessions = new Set();
  try {
    const queue = [...wanted];
    const work = async () => {
      for (let kind = queue.shift(); kind; kind = queue.shift()) {
        const model = MODELS[kind]();
        for (const t of model.tiles) {
          const uv = t.low.polys.flatMap((q) => q.uv);
          t.rect = [
            Math.min(...uv.map((x) => x[0])),
            Math.min(...uv.map((x) => x[1])),
            Math.max(...uv.map((x) => x[0])),
            Math.max(...uv.map((x) => x[1])),
          ];
        }
        for (const p of [...model.partsHd, ...model.partsLite]) {
          sound(p.node, p.mesh);
          if (!model.materials[p.material].cut) assertClosedManifold(`${model.asset}/${p.node}`, p.mesh);
        }
        if (kind === 'rosette') {
          for (const p of [...model.partsHd, ...model.partsLite]) {
            let maxR = 0;
            for (let i = 0; i < p.mesh.pos.length; i += 3) maxR = Math.max(maxR, Math.hypot(p.mesh.pos[i], p.mesh.pos[i + 1]));
            if (maxR > 0.980) throw new Error(`rosette outer radius ${maxR.toFixed(4)} > 0.980 amos (M6)`);
          }
        }
        for (const { name, low, high } of model.tiles) { sound(name, finish(low)); sound(name, high); }

        const session = `forge18b-${kind}`;
        sessions.add(session);
        const { times, shadesHd, shadesLite } = await inBlender(session, dir, kind, bakeInBlender, {
          kind,
          dir,
          shade: model.shade,
          roughFill: model.metal ? 0.34 : 0.88,
          tiles: model.tiles.map(({ name, low, high, cut, cage, reach, hollow }) => ({
            name,
            low: finish(low, model.crease ?? 60),
            high,
            cut,
            cage,
            reach,
            hollow,
          })),
          partsHd: model.partsHd.map((p) => ({ node: p.node, mesh: p.mesh, cut: Boolean(model.materials[p.material].cut) })),
          partsLite: model.partsLite.map((p) => ({ node: p.node, mesh: p.mesh, cut: Boolean(model.materials[p.material].cut) })),
          sizes: opts.draft ? { colour: 512, orm: 512 } : { colour: 1024, orm: 1024 },
          samples: opts.draft ? { colour: 2, ao: 6, shade: 12 } : { colour: 8, ao: 36, shade: 64 },
        });
        const report = await packAllTiers(model, shadesHd, shadesLite, dir);
        console.log(
          `${model.asset.padEnd(32)} lite ${String(report.liteTris).padStart(4)}/${model.caps.lite} tris (${report.liteKb.padStart(5)} kB) | `
          + `hd ${String(report.hdTris).padStart(4)}/${model.caps.hd} tris (${report.hdKb.padStart(5)} kB) | `
          + `master ${report.masterKb} kB${report.lumaInfo} ${JSON.stringify(times)}`,
        );
        await ba(session, ['session.shutdown'], 30_000).then(() => sessions.delete(session));
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, Number(opts.jobs) || 1) }, work));

    if (opts.qa) {
      const out = path.resolve(opts.qa);
      await fs.mkdir(out, { recursive: true });
      const qaSession = `forge18b-qa-${wanted[0]}`;
      sessions.add(qaSession);
      const files = wanted.map((kind) => ({
        file: path.join(dir, `${kind}_master.glb`),
        label: kind,
        high: FRAMING[kind][0],
        far: FRAMING[kind][1],
      }));
      await inBlender(qaSession, dir, 'sheet', sheetInBlender, {
        files,
        out: path.join(dir, 'sheet.png'),
        samples: opts.draft ? 8 : 24,
        size: opts.draft ? 360 : 480,
      });
      await fs.copyFile(path.join(dir, 'sheet.png'), path.join(out, `forge-finale-${wanted.join('-')}.png`));
      console.log(`QA contact sheet written to ${path.join(out, `forge-finale-${wanted.join('-')}.png`)}`);
    }
  } finally {
    await Promise.all([...sessions].map((s) => ba(s, ['session.shutdown'], 30_000).catch(() => {})));
    await fs.rm(dir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
