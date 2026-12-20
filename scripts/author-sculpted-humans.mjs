#!/usr/bin/env node
/**
 * Author 6 sculpted, Loop-subdivided, 15-bone-skinned organic hero character GLB
 * masters into `assets-src/models/` for `scripts/compile-hero-assets.mjs`.
 *
 * Output masters:
 *   - human_man_sculpt.glb        (1.752 m — Biblical / Second Temple tunic + draped mantle + sash)
 *   - human_elder_sculpt.glb      (1.700 m — Elder tunic + fuller draped mantle + sash)
 *   - human_woman_sculpt.glb      (1.630 m — Modest A-line dress + waist belt + rounded collar)
 *   - human_child_sculpt.glb      (1.180 m — Youth tunic + sash)
 *   - human_man_suit_sculpt.glb   (1.752 m — Bayis Shlishi tailored suit + shirt + lapels + trousers + tzitzis)
 *   - human_man_kapote_sculpt.glb (1.752 m — Bayis Shlishi Chassidish/Yerushalmi kapote + gartel + trousers + tzitzis)
 *
 * Key upgrades:
 *   - 15-bone humanoid skeleton (`pelvis -> spine -> chest -> neck -> head`, arms/forearms,
 *     legs -> shins -> feet) with smooth dual-bone weights and `socket_headwear`, `socket_beard`,
 *     `socket_hand_r` attachment nodes.
 *   - Separate 2-layer glossy `eyes_cornea` mesh (`eye_cornea_mat`, roughness 0.06) + sculpted
 *     eyelids on `head_sculpt` with a `blink` morph target closing real 3D eyelids.
 *   - Thick folded cuffs & dark recessed inner sleeve lining (zero paper-thin edges).
 *   - Solidified closed shells for draped tallit/mantle wraps & suit lapels (`FrontSide` everywhere).
 *   - Clean dermal micro-pore normal map (masked off eyes/brows — no false pigment bumps),
 *     anatomical 512x512 face ORM map (AO + zone roughness), woven cloth normal + ORM maps,
 *     and smooth vertex `COLOR_0` cavity AO on hands, feet, cuffs & drapery troughs.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'assets-src', 'models');
const TEX_DIR = path.join(ROOT, 'public', 'textures');

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
const spow = (x, p) => Math.sign(x) * Math.abs(x) ** p;

function curve(points) {
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      if (x <= points[i][0]) {
        const [x0, y0] = points[i - 1];
        const [x1, y1] = points[i];
        return lerp(y0, y1, (x - x0) / (x1 - x0 || 1));
      }
    }
    return points[points.length - 1][1];
  };
}

// ---------------------------------------------------------------------------
// Face scan projection (matches `src/builders/kohanim.ts` cylindrical layout)
// ---------------------------------------------------------------------------
const px = (y) => 1 - y / 1024;
function faceScan(pupil, brow, eye, noseBase, mouth) {
  const scale = 0.063 / ((pupil * 2) / 1024);
  return {
    scale,
    v: curve([
      [-0.2, px(mouth) - 0.132 / scale],
      [-0.1, px(mouth) - 0.033 / scale],
      [-0.067, px(mouth)],
      [-0.0465, px(noseBase)],
      [0, px(eye)],
      [0.017, px(brow)],
      [0.05, px(brow) + 0.033 / scale],
      [0.118, px(70)],
    ]),
  };
}

const SIDE_OFFSET = curve([
  [0, 0], [0.6, 0.155], [0.95, 0.2], [1.25, 0.226], [1.6, 0.25], [1.72, 0.27],
  [2.0, 0.4], [2.4, 0.445], [Math.PI, 0.499],
]);

function scanU(scan, phi, x) {
  const a = Math.abs(phi);
  const u = lerp(Math.abs(x) / scan.scale, SIDE_OFFSET(a), smoothstep(a, 0.5, 0.95));
  return clamp(0.5 + Math.sign(x || phi) * u, 0.002, 0.998);
}

const HEAD_TOP = 0.118;
const CHIN = -0.118;
const headHalfWidth = curve([
  [-0.118, 0.047], [-0.1, 0.055], [-0.08, 0.0605], [-0.06, 0.065],
  [-0.04, 0.0692], [-0.02, 0.0728], [0, 0.0752], [0.02, 0.0768], [0.03, 0.077],
]);
const headFront = curve([
  [-0.118, 0.076], [-0.112, 0.085], [-0.1, 0.0885], [-0.085, 0.0875], [-0.07, 0.0895],
  [-0.055, 0.09], [-0.04, 0.0885], [-0.02, 0.0875], [0, 0.0885], [0.02, 0.0925], [0.03, 0.093],
]);
const headBack = curve([
  [-0.118, 0.044], [-0.1, 0.053], [-0.08, 0.0645], [-0.06, 0.0755],
  [-0.04, 0.086], [-0.02, 0.094], [0, 0.0985], [0.02, 0.1], [0.03, 0.1],
]);
const noseRidge = curve([
  [-0.06, 0], [-0.0535, 0.0002], [-0.0495, 0.0022], [-0.0462, 0.0105], [-0.0432, 0.02],
  [-0.0395, 0.0245], [-0.034, 0.0238], [-0.025, 0.0182], [-0.015, 0.0124], [-0.005, 0.0072],
  [0.004, 0.0032], [0.013, 0.0006], [0.02, 0],
]);
const noseWidth = curve([
  [-0.05, 0.0075], [-0.039, 0.0086], [-0.028, 0.0073], [-0.012, 0.006], [0.004, 0.0062], [0.014, 0.009],
]);

const EYE_X = 0.0315;
const EYE_Z = 0.0792;
const eyeOpening = (dx, h) => Math.hypot(dx / 0.0132, (h + 0.0002) / (h > 0 ? 0.0056 : 0.0052));
const eyeSurface = (dx, h) => EYE_Z - (dx * dx + h * h * 1.3) / (2 * 0.0155);

function facialRelief(x, h) {
  const a = Math.abs(x);
  let d = noseRidge(h) * Math.exp(-((a / noseWidth(h)) ** 2.3));
  d += 0.0098 * Math.exp(-(((a - 0.0128) / 0.0052) ** 2) - ((h + 0.0392) / 0.0062) ** 2);
  d -= 0.0016 * Math.exp(-(((a - 0.0205) / 0.003) ** 2) - ((h + 0.04) / 0.008) ** 2);
  d -= 0.0042 * Math.exp(-(((a - 0.0072) / 0.0034) ** 2) - ((h + 0.0478) / 0.0026) ** 2);
  d += 0.0044 * Math.exp(-(((a - 0.026) / 0.019) ** 2) - ((h - 0.0155) / 0.0072) ** 2);
  d -= 0.0074 * Math.exp(-(((a - 0.03) / 0.0165) ** 2) - ((h + 0.001) / 0.0105) ** 2);
  d -= 0.0036 * Math.exp(-(((a - 0.0155) / 0.0055) ** 2) - ((h - 0.001) / 0.008) ** 2);
  d += 0.0048 * Math.exp(-(((a - 0.046) / 0.0165) ** 2) - ((h + 0.023) / 0.0125) ** 2);
  d -= 0.0032 * Math.exp(-(((a - 0.047) / 0.015) ** 2) - ((h + 0.056) / 0.016) ** 2);
  const fold = 0.0195 + clamp((-0.04 - h) / 0.028, 0, 1) * 0.0105;
  d -= 0.0014 * Math.exp(-(((a - fold) / 0.0032) ** 2)) * smoothstep(h, -0.074, -0.06) * (1 - smoothstep(h, -0.046, -0.036));
  d += 0.0052 * Math.exp(-((a / 0.0235) ** 2.6) - ((h + 0.0665) / 0.0155) ** 2);
  const ridge = Math.exp(-(((a - 0.0042) / 0.0017) ** 2)) - 0.9 * Math.exp(-((a / 0.0026) ** 2));
  d += 0.0011 * ridge * Math.exp(-(((h + 0.0555) / 0.0042) ** 2));
  const lip = Math.exp(-((a / 0.0215) ** 4));
  const bow = -0.0622 + 0.0011 * Math.exp(-(((a - 0.0045) / 0.004) ** 2)) - 0.0000035 * (a * 1000) ** 2;
  d += 0.0032 * lip * Math.exp(-(((h - bow) / 0.0031) ** 2));
  d += 0.0038 * lip * Math.exp(-(((h + 0.0724 - a * 0.06) / 0.0036) ** 2));
  d -= 0.0027 * Math.exp(-((a / 0.0245) ** 6)) * Math.exp(-(((h + 0.067) / 0.0013) ** 2));
  d -= 0.0015 * Math.exp(-(((a - 0.0262) / 0.0035) ** 2) - ((h + 0.0675) / 0.004) ** 2);
  d -= 0.003 * Math.exp(-((a / 0.017) ** 2) - ((h + 0.0845) / 0.0052) ** 2);
  d += 0.0054 * Math.exp(-((a / 0.0165) ** 2) - ((h + 0.1025) / 0.0105) ** 2);
  return d;
}

function skullPoint(phi, h, softFace = false) {
  const hh = Math.min(h, 0.03);
  const dome = h > 0.02 ? Math.max(0, 1 - ((h - 0.02) / (HEAD_TOP - 0.02)) ** 2.15) ** 0.47 : 1;
  const s = Math.sin(phi);
  const c = Math.cos(phi);
  const jawTaper = softFace && h < -0.04 ? lerp(1, 0.92, clamp((-0.04 - h) / 0.078, 0, 1)) : 1;
  const x = headHalfWidth(hh) * jawTaper * dome * spow(s, 0.94);
  let z = c > 0 ? headFront(hh) * dome * c ** 0.9 : headBack(hh) * dome * c;
  if (c > 0) {
    const front = smoothstep(c, 0.05, 0.5);
    z += facialRelief(x, h) * (softFace ? 0.84 : 1.0) * front;
    const dx = Math.abs(x) - EYE_X;
    const q = eyeOpening(dx, h);
    if (q < 2.6) {
      const ball = eyeSurface(dx, h);
      // Recessed socket behind cornea so the separate glossy cornea mesh sits cleanly inside sculpted eyelid rims.
      const lid = q < 1 ? -0.0022 : lerp(-0.0002, 0.0014, smoothstep(q, 1, 1.22));
      z = lerp(z, ball + lid, smoothstep(2.6 - q, 0, 1.35));
    }
  }
  return [x, h, z];
}

// ---------------------------------------------------------------------------
// 15-bone humanoid skeleton indices
// ---------------------------------------------------------------------------
const BONE_NAMES = [
  'bone_pelvis',    // 0
  'bone_spine',     // 1
  'bone_chest',     // 2
  'bone_neck',      // 3
  'bone_head',      // 4
  'bone_arm_l',     // 5
  'bone_forearm_l', // 6
  'bone_arm_r',     // 7
  'bone_forearm_r', // 8
  'bone_leg_l',     // 9
  'bone_shin_l',    // 10
  'bone_foot_l',    // 11
  'bone_leg_r',     // 12
  'bone_shin_r',    // 13
  'bone_foot_r',    // 14
];
const PARENT_OF = [-1, 0, 1, 2, 3, 2, 5, 2, 7, 0, 9, 10, 0, 12, 13];

// ---------------------------------------------------------------------------
// Indexed mesh builder with COLOR_0 cavity AO + smooth normals + Loop subdivision
// ---------------------------------------------------------------------------
class MeshBuf {
  constructor() {
    this.pos = [];
    this.uv = [];
    this.col = [];
    this.j = [];
    this.w = [];
    this.idx = [];
  }

  addVertex(x, y, z, u, v, j0 = 0, w0 = 1, j1 = 0, w1 = 0, r = 1, g = 1, b = 1) {
    const id = this.pos.length / 3;
    const sum = w0 + w1 || 1;
    this.pos.push(x, y, z);
    this.uv.push(u, v);
    this.col.push(r, g, b);
    this.j.push(j0, j1, 0, 0);
    this.w.push(w0 / sum, w1 / sum, 0, 0);
    return id;
  }

  addTri(a, b, c) {
    this.idx.push(a, b, c);
  }

  addQuad(a, b, c, d) {
    this.idx.push(a, b, c, a, c, d);
  }
}

function computeNormals(pos, idx) {
  const n = pos.length / 3;
  const nor = new Float32Array(n * 3);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ax = pos[b] - pos[a], ay = pos[b + 1] - pos[a + 1], az = pos[b + 2] - pos[a + 2];
    const bx = pos[c] - pos[a], by = pos[c + 1] - pos[a + 1], bz = pos[c + 2] - pos[a + 2];
    const nx = ay * bz - az * by;
    const ny = az * bx - ax * bz;
    const nz = ax * by - ay * bx;
    nor[a] += nx; nor[a + 1] += ny; nor[a + 2] += nz;
    nor[b] += nx; nor[b + 1] += ny; nor[b + 2] += nz;
    nor[c] += nx; nor[c + 1] += ny; nor[c + 2] += nz;
  }
  for (let i = 0; i < n; i++) {
    const o = i * 3;
    const len = Math.hypot(nor[o], nor[o + 1], nor[o + 2]) || 1;
    nor[o] /= len; nor[o + 1] /= len; nor[o + 2] /= len;
  }
  return nor;
}

/**
 * 1 pass of Loop subdivision preserving boundary edges, UVs, COLOR_0 AO, and joint weights.
 */
function loopSubdivide(buf) {
  const nV = buf.pos.length / 3;
  const { pos, uv, col, j, w, idx } = buf;
  const edgeMap = new Map();
  const adj = Array.from({ length: nV }, () => new Set());
  const eKey = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);

  for (let t = 0; t < idx.length; t += 3) {
    const vs = [idx[t], idx[t + 1], idx[t + 2]];
    for (let k = 0; k < 3; k++) {
      const a = vs[k], b = vs[(k + 1) % 3], opp = vs[(k + 2) % 3];
      adj[a].add(b); adj[b].add(a);
      const key = eKey(a, b);
      let rec = edgeMap.get(key);
      if (!rec) { rec = { a: Math.min(a, b), b: Math.max(a, b), opps: [], mid: -1 }; edgeMap.set(key, rec); }
      rec.opps.push(opp);
    }
  }

  const boundaryAdj = Array.from({ length: nV }, () => []);
  for (const rec of edgeMap.values()) {
    if (rec.opps.length === 1) {
      boundaryAdj[rec.a].push(rec.b);
      boundaryAdj[rec.b].push(rec.a);
    }
  }

  const out = new MeshBuf();
  for (let v = 0; v < nV; v++) {
    const o3 = v * 3, o2 = v * 2, o4 = v * 4;
    const bN = boundaryAdj[v];
    if (bN.length === 2) {
      const a = bN[0] * 3, b = bN[1] * 3;
      out.pos.push(
        0.75 * pos[o3] + 0.125 * (pos[a] + pos[b]),
        0.75 * pos[o3 + 1] + 0.125 * (pos[a + 1] + pos[b + 1]),
        0.75 * pos[o3 + 2] + 0.125 * (pos[a + 2] + pos[b + 2]),
      );
    } else if (adj[v].size >= 3 && bN.length === 0) {
      const n = adj[v].size;
      const beta = n === 3 ? 3 / 16 : 3 / (8 * n);
      let sx = 0, sy = 0, sz = 0;
      for (const nb of adj[v]) {
        sx += pos[nb * 3]; sy += pos[nb * 3 + 1]; sz += pos[nb * 3 + 2];
      }
      const selfW = 1 - n * beta;
      out.pos.push(selfW * pos[o3] + beta * sx, selfW * pos[o3 + 1] + beta * sy, selfW * pos[o3 + 2] + beta * sz);
    } else {
      out.pos.push(pos[o3], pos[o3 + 1], pos[o3 + 2]);
    }
    out.uv.push(uv[o2], uv[o2 + 1]);
    out.col.push(col[o3], col[o3 + 1], col[o3 + 2]);
    out.j.push(j[o4], j[o4 + 1], j[o4 + 2], j[o4 + 3]);
    out.w.push(w[o4], w[o4 + 1], w[o4 + 2], w[o4 + 3]);
  }

  for (const rec of edgeMap.values()) {
    const a = rec.a, b = rec.b;
    let x, y, z;
    if (rec.opps.length === 2) {
      const o0 = rec.opps[0] * 3, o1 = rec.opps[1] * 3;
      x = 0.375 * (pos[a * 3] + pos[b * 3]) + 0.125 * (pos[o0] + pos[o1]);
      y = 0.375 * (pos[a * 3 + 1] + pos[b * 3 + 1]) + 0.125 * (pos[o0 + 1] + pos[o1 + 1]);
      z = 0.375 * (pos[a * 3 + 2] + pos[b * 3 + 2]) + 0.125 * (pos[o0 + 2] + pos[o1 + 2]);
    } else {
      x = 0.5 * (pos[a * 3] + pos[b * 3]);
      y = 0.5 * (pos[a * 3 + 1] + pos[b * 3 + 1]);
      z = 0.5 * (pos[a * 3 + 2] + pos[b * 3 + 2]);
    }
    const u = 0.5 * (uv[a * 2] + uv[b * 2]);
    const v = 0.5 * (uv[a * 2 + 1] + uv[b * 2 + 1]);
    const cr = 0.5 * (col[a * 3] + col[b * 3]);
    const cg = 0.5 * (col[a * 3 + 1] + col[b * 3 + 1]);
    const cb = 0.5 * (col[a * 3 + 2] + col[b * 3 + 2]);
    const map = new Map();
    for (const src of [a, b]) {
      for (let k = 0; k < 4; k++) {
        const wt = w[src * 4 + k] * 0.5;
        if (wt > 1e-5) map.set(j[src * 4 + k], (map.get(j[src * 4 + k]) ?? 0) + wt);
      }
    }
    const top = [...map.entries()].sort((p, q) => q[1] - p[1]).slice(0, 2);
    const j0 = top[0]?.[0] ?? 0, w0 = top[0]?.[1] ?? 1;
    const j1 = top[1]?.[0] ?? j0, w1 = top[1]?.[1] ?? 0;
    rec.mid = out.addVertex(x, y, z, u, v, j0, w0, j1, w1, cr, cg, cb);
  }

  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const ab = edgeMap.get(eKey(a, b)).mid;
    const bc = edgeMap.get(eKey(b, c)).mid;
    const ca = edgeMap.get(eKey(c, a)).mid;
    out.addTri(a, ab, ca);
    out.addTri(ab, b, bc);
    out.addTri(ca, bc, c);
    out.addTri(ab, bc, ca);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Organic drapery & geometry helpers (guaranteed outward CCW FrontSide)
// ---------------------------------------------------------------------------
const crest = (x) => 2 * (0.5 + 0.5 * Math.cos(x)) ** 0.68 - 1;

/** Asymmetric gravity & sash-tension drape returning radial wave & cavity AO shade. */
function clothDrape(a, t, amp, phase = 0, freqA = 7, freqB = 13) {
  const w = a + 0.08 * Math.sin(2 * a + phase) + 0.04 * Math.sin(5 * a - phase * 1.4);
  const wide = crest(freqA * w + 0.6 * Math.sin(t * 4.2 + phase));
  const fine = crest(freqB * w - phase + 0.5 * Math.sin(t * 7.5));
  const wave = (wide * 0.68 + fine * 0.32) * amp;
  const ao = clamp(1 - 0.14 * Math.max(0, -wide) - 0.05 * Math.max(0, -fine), 0.72, 1.02);
  return { rMul: 1 + wave, ao };
}

function addLoftTube(buf, rings, sides, skinFn, uScale = 1, vScale = 1, capBottom = false, capTop = false) {
  let ordered = rings;
  let capLo = capBottom;
  let capHi = capTop;
  if (rings.length >= 2 && rings[rings.length - 1].center[1] < rings[0].center[1]) {
    ordered = [...rings].reverse();
    capLo = capTop;
    capHi = capBottom;
  }
  const rows = [];
  for (let r = 0; r < ordered.length; r++) {
    const ring = ordered[r];
    const rt = r / Math.max(1, ordered.length - 1);
    const row = [];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const pt = ring.at(a, s / sides, rt);
      const x = pt[0], y = pt[1], z = pt[2];
      const cr = pt[3] ?? 1, cg = pt[4] ?? cr, cb = pt[5] ?? cr;
      const [j0, w0, j1, w1] = skinFn(x, y, z, rt, a);
      row.push(buf.addVertex(x, y, z, (s / sides) * uScale, rt * vScale, j0, w0, j1, w1, cr, cg, cb));
    }
    rows.push(row);
  }
  for (let r = 0; r < ordered.length - 1; r++) {
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      buf.addQuad(rows[r][s], rows[r][sn], rows[r + 1][sn], rows[r + 1][s]);
    }
  }
  if (capLo) {
    const [cx, cy, cz] = ordered[0].center;
    const [j0, w0, j1, w1] = skinFn(cx, cy, cz, 0, 0);
    const cId = buf.addVertex(cx, cy, cz, 0.5, 0, j0, w0, j1, w1, ordered[0].capShade ?? 0.65, ordered[0].capShade ?? 0.65, ordered[0].capShade ?? 0.65);
    for (let s = 0; s < sides; s++) buf.addTri(cId, rows[0][(s + 1) % sides], rows[0][s]);
  }
  if (capHi) {
    const last = ordered.length - 1;
    const [cx, cy, cz] = ordered[last].center;
    const [j0, w0, j1, w1] = skinFn(cx, cy, cz, 1, 0);
    const cs = ordered[last].capShade ?? 0.85;
    const cId = buf.addVertex(cx, cy, cz, 0.5, vScale, j0, w0, j1, w1, cs, cs, cs);
    for (let s = 0; s < sides; s++) buf.addTri(cId, rows[last][s], rows[last][(s + 1) % sides]);
  }
}

/** Right-handed arbitrary-axis loft guaranteeing outward CCW FrontSide normals (`u x v` along `+r`). */
function addAxisLoft(buf, rings, sides, skinFn, uScale = 1, vScale = 1, capStart = false, capEnd = false) {
  const rows = [];
  for (let r = 0; r < rings.length; r++) {
    const { c, u, v, ru, rv, shade = 1, rosy = 0 } = rings[r];
    const rt = r / Math.max(1, rings.length - 1);
    const row = [];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      const x = c[0] + ca * ru * u[0] + sa * rv * v[0];
      const y = c[1] + ca * ru * u[1] + sa * rv * v[1];
      const z = c[2] + ca * ru * u[2] + sa * rv * v[2];
      const [j0, w0, j1, w1] = skinFn(x, y, z, rt);
      const sr = shade * (1 + rosy * 0.06);
      const sg = shade * (1 - rosy * 0.04);
      const sb = shade * (1 - rosy * 0.06);
      row.push(buf.addVertex(x, y, z, (s / sides) * uScale, rt * vScale, j0, w0, j1, w1, sr, sg, sb));
    }
    rows.push(row);
  }
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      buf.addQuad(rows[r][s], rows[r][sn], rows[r + 1][sn], rows[r + 1][s]);
    }
  }
  if (capStart) {
    const { c, shade = 0.85 } = rings[0];
    const [j0, w0, j1, w1] = skinFn(c[0], c[1], c[2], 0);
    const cId = buf.addVertex(c[0], c[1], c[2], 0.5, 0, j0, w0, j1, w1, shade, shade, shade);
    for (let s = 0; s < sides; s++) buf.addTri(cId, rows[0][(s + 1) % sides], rows[0][s]);
  }
  if (capEnd) {
    const last = rings.length - 1;
    const { c, shade = 0.90 } = rings[last];
    const [j0, w0, j1, w1] = skinFn(c[0], c[1], c[2], 1);
    const cId = buf.addVertex(c[0], c[1], c[2], 0.5, vScale, j0, w0, j1, w1, shade, shade, shade);
    for (let s = 0; s < sides; s++) buf.addTri(cId, rows[last][s], rows[last][(s + 1) % sides]);
  }
}

/**
 * Add a closed solidified cloth shell (outer face + inner face + perimeter edge strip) so
 * `FrontSide` renders solid thickness from every angle without culling or razor edges.
 * `gridPts[r][c] = { p:[x,y,z], n:[nx,ny,nz], u, v, ao }`, oriented with `r` downward (`-Y`), `c` increasing (`+X`/`+theta`).
 */
function addSolidClothShell(buf, gridPts, thickness, skinFn, innerShade = 0.72) {
  const rows = gridPts.length;
  const cols = gridPts[0].length;
  const outerIds = Array.from({ length: rows }, () => new Array(cols));
  const innerIds = Array.from({ length: rows }, () => new Array(cols));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const { p, n, u, v, ao = 1 } = gridPts[r][c];
      const [j0, w0, j1, w1] = skinFn(p[0], p[1], p[2]);
      outerIds[r][c] = buf.addVertex(p[0], p[1], p[2], u, v, j0, w0, j1, w1, ao, ao, ao * 0.985);
      const ia = ao * innerShade;
      innerIds[r][c] = buf.addVertex(
        p[0] - n[0] * thickness,
        p[1] - n[1] * thickness,
        p[2] - n[2] * thickness,
        u, v, j0, w0, j1, w1, ia, ia, ia * 0.98,
      );
    }
  }
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      buf.addQuad(outerIds[r][c], outerIds[r + 1][c], outerIds[r + 1][c + 1], outerIds[r][c + 1]);
      buf.addQuad(innerIds[r][c], innerIds[r][c + 1], innerIds[r + 1][c + 1], innerIds[r + 1][c]);
    }
  }
  // Stitch perimeter walls
  for (let c = 0; c < cols - 1; c++) {
    buf.addQuad(outerIds[0][c], outerIds[0][c + 1], innerIds[0][c + 1], innerIds[0][c]);
    buf.addQuad(outerIds[rows - 1][c + 1], outerIds[rows - 1][c], innerIds[rows - 1][c], innerIds[rows - 1][c + 1]);
  }
  for (let r = 0; r < rows - 1; r++) {
    buf.addQuad(outerIds[r + 1][0], outerIds[r][0], innerIds[r][0], innerIds[r + 1][0]);
    buf.addQuad(outerIds[r][cols - 1], outerIds[r + 1][cols - 1], innerIds[r + 1][cols - 1], innerIds[r][cols - 1]);
  }
}

function ellipseRing(cx, cy, cz, rx, rz, foldAmp = 0, foldFreq = 7, phase = 0, baseAo = 1.0, creaseFn = null, capShade = 0.72) {
  return {
    center: [cx, cy, cz],
    capShade,
    at: (a, _u, rt) => {
      const drape = foldAmp > 0 ? clothDrape(a, rt, foldAmp, phase, foldFreq, foldFreq * 2 - 1) : { rMul: 1, ao: 1 };
      const superSq = 0.94;
      const sx = spow(Math.sin(a), superSq);
      const czv = spow(Math.cos(a), superSq);
      const extra = creaseFn ? creaseFn(a) : 1;
      const ao = clamp(baseAo * drape.ao * (1 - 0.08 * Math.abs(Math.sin(a)) * bell(rt, 0.7, 0.2)), 0.40, 1.04);
      return [cx + sx * rx * drape.rMul * extra, cy, cz + czv * rz * drape.rMul * extra, ao, ao * 0.992, ao * 0.98];
    },
  };
}

/** Add a sleeve with a thick rounded folded cuff lip and dark recessed inner lining (`FrontSide` solid). */
function addThickSleeve(buf, rings, sides, skinFn, uScale = 1, vScale = 1) {
  addLoftTube(buf, rings, sides, skinFn, uScale, vScale, false, true);
  // `rings` is ordered top->bottom in callers; find lowest (cuff) ring
  const ordered = rings[rings.length - 1].center[1] < rings[0].center[1] ? [...rings].reverse() : rings;
  const cuff = ordered[0];
  const above = ordered[1];
  const [cx, cy, cz] = cuff.center;
  const [ax, ay, az] = above.center;
  const upH = Math.max(0.036, (ay - cy) * 0.55);
  const lipIn = {
    center: [cx, cy - 0.0025, cz],
    at: (a, u, rt) => {
      const p = cuff.at(a, u, rt);
      const dx = p[0] - cx, dz = p[2] - cz;
      return [cx + dx * 0.94, cy - 0.0025, cz + dz * 0.94, 0.88, 0.86, 0.84];
    },
  };
  const turnUp = {
    center: [cx, cy + 0.006, cz],
    at: (a, u, rt) => {
      const p = cuff.at(a, u, rt);
      const dx = p[0] - cx, dz = p[2] - cz;
      return [cx + dx * 0.84, cy + 0.006, cz + dz * 0.84, 0.58, 0.56, 0.54];
    },
  };
  const liningDeep = {
    center: [lerp(cx, ax, 0.35), cy + upH, lerp(cz, az, 0.35)],
    at: (a, u, rt) => {
      const p = cuff.at(a, u, rt);
      const dx = p[0] - cx, dz = p[2] - cz;
      return [lerp(cx, ax, 0.35) + dx * 0.62, cy + upH, lerp(cz, az, 0.35) + dz * 0.62, 0.24, 0.22, 0.20];
    },
  };
  // Winding reverses on the inner sleeve wall so its normals face radially inward/down toward the cuff opening!
  const ringOrder = [liningDeep, turnUp, lipIn, cuff];
  const rows = ringOrder.map((ring, r) => {
    const rt = r / (ringOrder.length - 1);
    const row = [];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const pt = ring.at(a, s / sides, rt);
      const [j0, w0, j1, w1] = skinFn(pt[0], pt[1], pt[2], 0, a);
      row.push(buf.addVertex(pt[0], pt[1], pt[2], (s / sides) * uScale, 0.05 * rt, j0, w0, j1, w1, pt[3], pt[4], pt[5]));
    }
    return row;
  });
  for (let r = 0; r < rows.length - 1; r++) {
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      // Opposite winding from outer sleeve so interior cuff wall faces inward & down!
      buf.addQuad(rows[r][sn], rows[r][s], rows[r + 1][s], rows[r + 1][sn]);
    }
  }
}

/** Add a draped asymmetrical shoulder mantle / tallit wrap as a closed solidified cloth shell. */
function addDrapedMantle(buf, spec, skinFn) {
  const { wScale, hScale, pelvisY, headY, skirtBottom } = spec;
  const rows = 9, cols = 20;
  const topY = headY - 0.044 * hScale;
  const botY = Math.max(skirtBottom + 0.14 * hScale, pelvisY - 0.36 * hScale);
  const grid = [];
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const yBase = lerp(topY, botY, v);
    const row = [];
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      // Wraps from front-right (theta ≈ 0.34) around the back (PI) to front-left (TAU - 0.34)
      const theta = lerp(0.36, TAU - 0.36, u);
      const s = Math.sin(theta), co = Math.cos(theta);
      const rx = (v < 0.2 ? lerp(0.132, 0.236, v / 0.2) : lerp(0.236, 0.258, (v - 0.2) / 0.8)) * wScale;
      const rz = (v < 0.2 ? lerp(0.105, 0.156, v / 0.2) : lerp(0.156, 0.205, (v - 0.2) / 0.8)) * wScale;
      const drape = clothDrape(theta, v, 0.036 * v, 0.7, 6, 11);
      const asymDrop = 0.065 * Math.sin(u * Math.PI) * v * hScale;
      const px0 = s * rx * drape.rMul;
      const py0 = yBase - asymDrop;
      const pz0 = -0.008 + co * rz * drape.rMul;
      const nl = Math.hypot(s, co) || 1;
      row.push({ p: [px0, py0, pz0], n: [s / nl, 0.12 * (1 - v), co / nl], u: u * 2.0, v: v * 1.4, ao: drape.ao * lerp(0.98, 0.90, v) });
    }
    grid.push(row);
  }
  addSolidClothShell(buf, grid, 0.011 * wScale, skinFn, 0.70);
}

/** Add sculpted 3D notched suit lapels as closed solidified panels. */
function addSuitLapels(buf, spec, chestZBase, topY, botY, skinFn) {
  const { wScale } = spec;
  for (const side of [-1, 1]) {
    const grid = [];
    const rs = 4, cs = 2;
    for (let r = 0; r <= rs; r++) {
      const v = r / rs;
      const y = lerp(topY, botY, v);
      const innerX = lerp(0.068, 0.012, v) * wScale;
      const outerX = lerp(0.118, 0.048, v) * wScale + (r === 1 ? 0.014 * wScale : 0);
      const zOut = chestZBase + lerp(-0.010, 0.016, Math.sin(v * Math.PI * 0.78));
      const row = [];
      for (let c = 0; c <= cs; c++) {
        const u = c / cs;
        // Keep columns ordered left->right so outer face faces +Z
        const colIdx = side > 0 ? u : 1 - u;
        const sx = side * lerp(innerX, outerX, colIdx);
        const sz = zOut + (1 - colIdx) * 0.010 - colIdx * 0.006;
        row.push({ p: [sx, y, sz], n: [side * 0.18, 0.08, 0.98], u: colIdx * 0.3, v: v * 0.6, ao: lerp(0.84, 0.98, 1 - u * 0.5) });
      }
      grid.push(row);
    }
    addSolidClothShell(buf, grid, 0.008, skinFn, 0.65);
  }
}

/** Add smooth torso/waist/chest/neck dual-bone skinning function. */
function makeTorsoSkin(pelvisY, spineY, chestY, neckY, headY) {
  return (_x, y) => {
    if (y < pelvisY + 0.10) {
      const w1 = smoothstep(y, pelvisY - 0.12, pelvisY + 0.10);
      return [0, 1 - w1, 1, w1];
    }
    if (y < chestY + 0.08) {
      const w2 = smoothstep(y, spineY + 0.06, chestY + 0.08);
      return [1, 1 - w2, 2, w2];
    }
    if (y < headY - 0.02) {
      const w3 = smoothstep(y, neckY - 0.06, neckY + 0.04) * 0.65;
      return [2, 1 - w3, 3, w3];
    }
    const w4 = smoothstep(y, neckY + 0.01, headY + 0.02) * 0.5;
    return [3, 1 - w4, 4, w4];
  };
}

/** Add smooth articulated leg/shin/foot dual-bone skinning function. */
function makeLegSkin(pelvisY, kneeY, ankleY, isLeft) {
  const bLeg = isLeft ? 9 : 12;
  const bShin = isLeft ? 10 : 13;
  const bFoot = isLeft ? 11 : 14;
  return (_x, y) => {
    if (y > pelvisY - 0.06) {
      const wL = smoothstep(y, pelvisY + 0.05, pelvisY - 0.06);
      return [0, 1 - wL, bLeg, wL];
    }
    if (y > kneeY + 0.06) return [bLeg, 1, 0, 0];
    if (y > kneeY - 0.07) {
      const wS = smoothstep(y, kneeY + 0.06, kneeY - 0.07);
      return [bLeg, 1 - wS, bShin, wS];
    }
    if (y > ankleY + 0.04) return [bShin, 1, 0, 0];
    const wF = smoothstep(y, ankleY + 0.04, ankleY - 0.03);
    return [bShin, 1 - wF, bFoot, wF];
  };
}

function addArticulatedTrousers(buf, spec, topY, botY, skinForSide) {
  const { hipX, pelvisY, wScale } = spec;
  const kneeY = pelvisY * 0.51;
  const ankleY = 0.072;
  for (const side of [1, -1]) {
    const lx = side * hipX * 1.02;
    const crease = (a) => 1 + 0.04 * Math.cos(a * 2);
    const rings = [
      ellipseRing(lx, botY, -0.008, 0.076 * wScale, 0.088 * wScale, 0.012, 5, side * 0.4, 0.80, crease),
      ellipseRing(lx, lerp(botY, kneeY, 0.50), -0.006, 0.084 * wScale, 0.094 * wScale, 0.014, 5, 0.2, 0.90, crease),
      ellipseRing(lx, kneeY, -0.002, 0.094 * wScale, 0.102 * wScale, 0.016, 6, 0.5, 0.94, crease),
      ellipseRing(lx, lerp(kneeY, topY, 0.52), 0.0, 0.104 * wScale, 0.114 * wScale, 0.012, 5, 0.7, 0.96, crease),
      ellipseRing(lx, topY, 0.0, 0.110 * wScale, 0.120 * wScale, 0.008, 4, 0.1, 0.90),
    ];
    addLoftTube(buf, rings, 12, skinForSide(side > 0), 1.0, 1.5, true, true);
    // Crisp folded trouser cuff rim + inner lining above bare ankle
    const inLip = ellipseRing(lx, botY + 0.004, -0.008, 0.068 * wScale, 0.078 * wScale, 0, 4, 0, 0.52);
    const inDeep = ellipseRing(lx, botY + 0.048, -0.008, 0.048 * wScale, 0.056 * wScale, 0, 4, 0, 0.28);
    const r0 = rings[0];
    const rows = [inDeep, inLip, r0].map((rg) => {
      const row = [];
      for (let s = 0; s < 12; s++) {
        const a = (s / 12) * TAU;
        const p = rg.at(a, s / 12, 0);
        const [j0, w0, j1, w1] = skinForSide(side > 0)(p[0], p[1], p[2], 0);
        row.push(buf.addVertex(p[0], p[1], p[2], s / 12, 0.08, j0, w0, j1, w1, p[3], p[4], p[5]));
      }
      return row;
    });
    for (let r = 0; r < rows.length - 1; r++) {
      for (let s = 0; s < 12; s++) {
        const sn = (s + 1) % 12;
        buf.addQuad(rows[r][sn], rows[r][s], rows[r + 1][s], rows[r + 1][sn]);
      }
    }
  }
}

function addTzitzisStrings(buf, spec, topY, botY, xBase) {
  const { wScale } = spec;
  const skinFn = (_x, y) => {
    const w1 = smoothstep(y, spec.pelvisY - 0.14, spec.pelvisY + 0.12);
    return [0, 1 - w1, 1, w1];
  };
  for (const side of [1, -1]) {
    for (const [dz, lenMul] of [[-0.022, 0.96], [0.0, 1.0], [0.022, 0.92]]) {
      const bx = side * xBase * wScale;
      const yEnd = lerp(topY, botY, lenMul);
      addLoftTube(buf, [
        ellipseRing(bx + side * 0.004, yEnd, dz, 0.0055 * wScale, 0.0045 * wScale, 0, 4, 0, 0.92),
        ellipseRing(bx, lerp(yEnd, topY, 0.5), dz * 0.9, 0.0042 * wScale, 0.0038 * wScale, 0, 4, 0, 0.98),
        ellipseRing(bx - side * 0.004, topY, dz * 0.75, 0.0052 * wScale, 0.0046 * wScale, 0, 4, 0, 0.95),
      ], 5, skinFn, 0.3, 0.6, true, false);
    }
  }
}

function addWhiteShirtCollarAndV(buf, spec, vBottomY, collarY, chestZ) {
  const { wScale, chestY, neckY, headY } = spec;
  const torsoSkin = makeTorsoSkin(spec.pelvisY, spec.spineY, chestY, neckY, headY);
  // Subtle curved white shirt V-front tucked cleanly inside the jacket opening
  const rows = 5, cols = 6;
  const grid = [];
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const y = lerp(collarY + 0.015, vBottomY, v);
    const halfW = lerp(0.068, 0.008, v) * wScale;
    const row = [];
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const s = u * 2 - 1;
      const x = s * halfW;
      const z = chestZ + lerp(-0.012, 0.004, v) + (1 - s * s) * 0.012;
      row.push({ p: [x, y, z], n: [s * 0.2, 0.1, 0.98], u: u * 0.5, v: v * 0.5, ao: lerp(0.95, 0.88, v * 0.5 + Math.abs(s) * 0.25) });
    }
    grid.push(row);
  }
  addSolidClothShell(buf, grid, 0.006, torsoSkin, 0.82);

  // Folded dress shirt collar band around the neck
  addLoftTube(buf, [
    ellipseRing(0, collarY - 0.018, -0.002, 0.088 * wScale, 0.082 * wScale, 0, 4, 0, 0.94),
    ellipseRing(0, collarY + 0.020, -0.002, 0.080 * wScale, 0.076 * wScale, 0, 4, 0, 0.98),
  ], 14, torsoSkin, 1.0, 0.25, false, false);
}

function buildArchetypeGeometry(spec) {
  const {
    kind, hScale, wScale, headScale, shoulderX, pelvisY, spineY, chestY, neckY, headY,
    upperArmLen, foreArmLen, hipX, legLen, skirtBottom, softFace, scan,
  } = spec;
  const armY = chestY + 0.18 * hScale;
  const foreY = armY - upperArmLen;
  const kneeY = pelvisY * 0.51;
  const ankleY = 0.072;

  const restWorld = [
    [0, 0, 0],                    // 0 bone_pelvis
    [0, pelvisY, 0],              // 1 bone_spine
    [0, chestY, 0],               // 2 bone_chest
    [0, neckY, 0],                // 3 bone_neck
    [0, headY, 0],                // 4 bone_head
    [shoulderX, armY, -0.006],    // 5 bone_arm_l
    [shoulderX, foreY, -0.006],   // 6 bone_forearm_l
    [-shoulderX, armY, -0.006],   // 7 bone_arm_r
    [-shoulderX, foreY, -0.006],  // 8 bone_forearm_r
    [hipX, pelvisY, 0],           // 9 bone_leg_l
    [hipX, kneeY, 0],             // 10 bone_shin_l
    [hipX, ankleY, -0.010],       // 11 bone_foot_l
    [-hipX, pelvisY, 0],          // 12 bone_leg_r
    [-hipX, kneeY, 0],            // 13 bone_shin_r
    [-hipX, ankleY, -0.010],      // 14 bone_foot_r
  ];

  const torsoSkin = makeTorsoSkin(pelvisY, spineY, chestY, neckY, headY);
  const legSkin = (isLeft) => makeLegSkin(pelvisY, kneeY, ankleY, isLeft);
  const armSkin = (isLeft) => {
    const bArm = isLeft ? 5 : 7;
    const bFore = isLeft ? 6 : 8;
    return (_x, y) => {
      if (y > armY - 0.05) {
        const wChest = smoothstep(y, armY - 0.05, armY + 0.03) * 0.44;
        return [bArm, 1 - wChest, 2, wChest];
      }
      const wFore = smoothstep(y, foreY + 0.048, foreY - 0.048);
      return [bArm, 1 - wFore, bFore, wFore];
    };
  };

  let garment = new MeshBuf();
  let trim = new MeshBuf();
  let shirt = null;

  const isSuit = kind === 'suit';
  const isKapote = kind === 'kapote';
  const isModernTailored = isSuit || isKapote;
  const collarY = neckY + 0.010 * hScale;

  if (isModernTailored) {
    shirt = new MeshBuf();
    const jacketBot = isKapote ? pelvisY - 0.34 * hScale : pelvisY - 0.06 * hScale;
    const chestZ = 0.130 * wScale;
    // Main tailored jacket or below-knee silk kapote/bekishe torso
    const coatRows = isKapote
      ? [
          [jacketBot, 0.228 * wScale, 0.184 * wScale, 0.032, 0.3, 0.84],
          [lerp(jacketBot, pelvisY, 0.48), 0.206 * wScale, 0.160 * wScale, 0.022, 0.4, 0.90],
          [pelvisY + 0.04 * hScale, 0.186 * wScale, 0.138 * wScale, 0.014, 0.6, 0.95],
          [pelvisY + 0.18 * hScale, 0.172 * wScale, 0.128 * wScale, 0.010, 0.7, 0.96],
          [chestY + 0.02 * hScale, 0.198 * wScale, 0.134 * wScale, 0.010, 0.8, 0.99],
          [armY - 0.01 * hScale, 0.214 * wScale, 0.130 * wScale, 0.008, 0.9, 1.00],
          [armY + 0.055 * hScale, 0.206 * wScale, 0.120 * wScale, 0.006, 1.0, 0.98],
          [neckY - 0.020 * hScale, 0.122 * wScale, 0.094 * wScale, 0.004, 1.1, 0.95],
          [collarY - 0.008 * hScale, 0.090 * wScale, 0.078 * wScale, 0.002, 1.2, 0.92],
        ]
      : [
          [jacketBot, 0.200 * wScale, 0.146 * wScale, 0.018, 0.2, 0.88],
          [pelvisY + 0.06 * hScale, 0.184 * wScale, 0.134 * wScale, 0.010, 0.5, 0.95],
          [pelvisY + 0.18 * hScale, 0.176 * wScale, 0.128 * wScale, 0.008, 0.7, 0.96],
          [chestY + 0.02 * hScale, 0.198 * wScale, 0.134 * wScale, 0.008, 0.85, 0.99],
          [armY - 0.01 * hScale, 0.214 * wScale, 0.130 * wScale, 0.006, 0.95, 1.00],
          [armY + 0.055 * hScale, 0.208 * wScale, 0.120 * wScale, 0.005, 1.05, 0.98],
          [neckY - 0.020 * hScale, 0.122 * wScale, 0.094 * wScale, 0.004, 1.15, 0.95],
          [collarY - 0.008 * hScale, 0.090 * wScale, 0.078 * wScale, 0.002, 1.2, 0.92],
        ];
    addLoftTube(garment, coatRows.map(([y, rx, rz, amp, ph, ao]) => ellipseRing(0, y, -0.004, rx, rz, amp, 7, ph, ao)), 20, torsoSkin, 2.0, 2.0, true, false);
    const vBottom = pelvisY + (isKapote ? 0.34 : 0.38) * hScale;
    addSuitLapels(garment, spec, chestZ, collarY - 0.005, vBottom - 0.02 * hScale, torsoSkin);

    // Articulated tailored trousers on `trim_mat` (so Dati Leumi `kind==='shirt'` can tint shirt vs navy slacks separately!)
    const trouserTop = isKapote ? jacketBot + 0.08 * hScale : jacketBot + 0.06 * hScale;
    addArticulatedTrousers(trim, spec, trouserTop, 0.102, legSkin);
    if (isKapote) {
      // Silk gartel waist band + side knot + fringed tails on `trim_mat`
      const gy = pelvisY + 0.12 * hScale;
      addLoftTube(trim, [
        ellipseRing(0, gy - 0.026, -0.004, 0.184 * wScale, 0.140 * wScale, 0.008, 6, 0, 0.92),
        ellipseRing(0, gy + 0.026, -0.004, 0.184 * wScale, 0.140 * wScale, 0.008, 6, 0, 0.96),
      ], 16, torsoSkin, 2.0, 0.2, false, false);
      // Gartel side knot + two hanging tails on left hip
      addLoftTube(trim, [
        ellipseRing(0.08 * wScale, gy - 0.022, 0.138 * wScale, 0.024 * wScale, 0.018 * wScale, 0, 4, 0, 0.88),
        ellipseRing(0.08 * wScale, gy + 0.022, 0.138 * wScale, 0.024 * wScale, 0.018 * wScale, 0, 4, 0, 0.98),
      ], 8, torsoSkin, 0.4, 0.4, true, true);
      for (const [dx, len] of [[-0.014, 0.24], [0.015, 0.29]]) {
        addLoftTube(trim, [
          ellipseRing(0.08 * wScale + dx, gy - len * hScale, 0.142 * wScale, 0.012 * wScale, 0.009 * wScale, 0, 4, 0, 0.84),
          ellipseRing(0.08 * wScale + dx * 0.6, gy - 0.01, 0.138 * wScale, 0.011 * wScale, 0.008 * wScale, 0, 4, 0, 0.96),
        ], 6, torsoSkin, 0.2, 0.6, true, true);
      }
    } else {
      // Belt around waist on `trim_mat`
      const by = pelvisY + 0.12 * hScale;
      addLoftTube(trim, [
        ellipseRing(0, by - 0.022, -0.004, 0.180 * wScale, 0.134 * wScale, 0.006, 6, 0, 0.90),
        ellipseRing(0, by + 0.022, -0.004, 0.180 * wScale, 0.134 * wScale, 0.006, 6, 0, 0.96),
      ], 16, torsoSkin, 2.0, 0.2, false, false);
    }

    // Crisp white dress shirt collar, V-front, cuffs & dangling braided tzitzis on `shirt_mat`
    addWhiteShirtCollarAndV(shirt, spec, vBottom, collarY - 0.008, chestZ);
    const tzTop = jacketBot + 0.04 * hScale;
    const tzBot = Math.max(0.18, jacketBot - 0.20 * hScale);
    addTzitzisStrings(shirt, spec, tzTop, tzBot, 0.175);
  } else {
    // Draped historical tunic (man, elder, woman, child) with organic gravity/blousing folds
    const isWoman = kind === 'woman';
    const rowDefs = [
      [skirtBottom, (isWoman ? 0.258 : 0.236) * wScale, (isWoman ? 0.214 : 0.194) * wScale, 0.044, 0.0, 0.86],
      [lerp(skirtBottom, pelvisY, 0.38), (isWoman ? 0.232 : 0.214) * wScale, (isWoman ? 0.184 : 0.168) * wScale, 0.032, 0.2, 0.92],
      [lerp(skirtBottom, pelvisY, 0.72), (isWoman ? 0.206 : 0.198) * wScale, (isWoman ? 0.158 : 0.150) * wScale, 0.020, 0.35, 0.96],
      [pelvisY + 0.02, (isWoman ? 0.184 : 0.186) * wScale, (isWoman ? 0.138 : 0.140) * wScale, 0.015, 0.5, 0.92],
      [pelvisY + 0.16 * hScale, (isWoman ? 0.162 : 0.170) * wScale, (isWoman ? 0.122 : 0.126) * wScale, 0.012, 0.65, 0.94],
      [chestY + 0.04 * hScale, (isWoman ? 0.186 : 0.192) * wScale, (isWoman ? 0.138 : 0.134) * wScale, 0.010, 0.8, 0.99],
      [armY - 0.01 * hScale, (isWoman ? 0.198 : 0.212) * wScale, 0.128 * wScale, 0.008, 0.95, 1.00],
      [armY + 0.055 * hScale, (isWoman ? 0.190 : 0.205) * wScale, 0.120 * wScale, 0.006, 1.05, 0.98],
      [neckY - 0.024 * hScale, 0.118 * wScale, 0.092 * wScale, 0.004, 1.15, 0.94],
      [collarY - 0.010 * hScale, 0.086 * wScale, 0.074 * wScale, 0.002, 1.2, 0.92],
    ];
    addLoftTube(garment, rowDefs.map(([y, rx, rz, amp, ph, ao]) => ellipseRing(0, y, -0.004, rx, rz, amp, 7, ph, ao)), 22, torsoSkin, 2.0, 2.2, true, false);

    // Trim collar band, waist sash (+ knot & hanging ends), and lower hem band
    addLoftTube(trim, [
      ellipseRing(0, collarY - 0.024, -0.004, 0.098 * wScale, 0.086 * wScale, 0, 4, 0, 0.92),
      ellipseRing(0, collarY + 0.012, -0.004, 0.092 * wScale, 0.080 * wScale, 0, 4, 0, 0.98),
    ], 16, torsoSkin, 2.0, 0.25, false, false);

    const beltY = pelvisY + 0.13 * hScale;
    addLoftTube(trim, [
      ellipseRing(0, beltY - 0.030, -0.004, (isWoman ? 0.172 : 0.184) * wScale, (isWoman ? 0.130 : 0.138) * wScale, 0.01, 6, 0, 0.90),
      ellipseRing(0, beltY + 0.030, -0.004, (isWoman ? 0.172 : 0.184) * wScale, (isWoman ? 0.130 : 0.138) * wScale, 0.01, 6, 0, 0.96),
    ], 18, torsoSkin, 2.0, 0.25, false, false);

    // Knotted sash side accent on men, elders & women
    const kx = 0.072 * wScale, kz = (isWoman ? 0.128 : 0.138) * wScale;
    addLoftTube(trim, [
      ellipseRing(kx, beltY - 0.022, kz, 0.022 * wScale, 0.018 * wScale, 0, 4, 0, 0.88),
      ellipseRing(kx, beltY + 0.022, kz, 0.022 * wScale, 0.018 * wScale, 0, 4, 0, 0.98),
    ], 8, torsoSkin, 0.4, 0.4, true, true);
    for (const [dx, len] of [[-0.013, 0.22], [0.015, 0.28]]) {
      addLoftTube(trim, [
        ellipseRing(kx + dx, beltY - len * hScale, kz + 0.008, 0.012 * wScale, 0.009 * wScale, 0, 4, 0, 0.86),
        ellipseRing(kx + dx * 0.5, beltY - 0.01, kz, 0.011 * wScale, 0.008 * wScale, 0, 4, 0, 0.96),
      ], 6, torsoSkin, 0.2, 0.6, true, true);
    }

    // Lower hem border band
    addLoftTube(trim, [
      ellipseRing(0, skirtBottom + 0.004, -0.004, (isWoman ? 0.264 : 0.244) * wScale, (isWoman ? 0.220 : 0.202) * wScale, 0.042, 7, 0.0, 0.86),
      ellipseRing(0, skirtBottom + 0.068, -0.004, (isWoman ? 0.260 : 0.240) * wScale, (isWoman ? 0.216 : 0.198) * wScale, 0.038, 7, 0.05, 0.94),
    ], 20, torsoSkin, 2.0, 0.3, false, false);

    // Asymmetrical draped tallit/mantle wrap on adult men & elders (closed solidified shell)
    if (kind === 'man' || kind === 'elder') {
      addDrapedMantle(trim, spec, torsoSkin);
    }
  }

  // Tapered sleeves with thick folded cuff rim & dark recessed inner sleeve wall on both arms
  for (const side of [1, -1]) {
    const sx = side * shoulderX * 0.96;
    const isLeft = side > 0;
    const sFn = armSkin(isLeft);
    const slim = isModernTailored ? 0.88 : 1.0;
    const sr = 0.069 * wScale * slim;
    const er = 0.055 * wScale * slim;
    const wr = 0.043 * wScale * slim;
    const sleeveRings = [
      ellipseRing(sx - side * 0.010, armY + 0.048, -0.006, sr * 0.84, sr * 0.90, 0.012, 5, side, 0.92),
      ellipseRing(sx, armY + 0.010, -0.006, sr * 0.98, sr * 0.98, 0.016, 5, side, 0.96),
      ellipseRing(sx + side * 0.014, armY - upperArmLen * 0.44, -0.004, sr * 0.92, sr * 0.92, 0.022, 6, 0.4, 0.94),
      ellipseRing(sx + side * 0.020, foreY + 0.02, -0.002, er, er, 0.022, 6, 0.9, 0.96),
      ellipseRing(sx + side * 0.022, foreY - foreArmLen * 0.48, 0.006, lerp(er, wr, 0.55), lerp(er, wr, 0.55), 0.018, 5, 1.3, 0.96),
      ellipseRing(sx + side * 0.024, foreY - foreArmLen + 0.022, 0.010, wr, wr, 0.014, 5, 1.8, 0.94),
    ];
    addThickSleeve(garment, sleeveRings, 12, sFn, 1.0, 1.0);

    // Wrist cuff accent (crisp white shirt peek on tailored suits/kapotes, woven trim band on tunics)
    const cuffY = foreY - foreArmLen + 0.020;
    const cuffTarget = shirt ?? trim;
    addLoftTube(cuffTarget, [
      ellipseRing(sx + side * 0.024, cuffY - (shirt ? 0.022 : 0.014), 0.010, wr * (shirt ? 0.96 : 1.06), wr * (shirt ? 0.96 : 1.06), 0, 4, 0, shirt ? 0.98 : 0.92),
      ellipseRing(sx + side * 0.024, cuffY + 0.018, 0.010, wr * (shirt ? 0.98 : 1.08), wr * (shirt ? 0.98 : 1.08), 0, 4, 0, shirt ? 0.96 : 0.98),
    ], 12, sFn, 1.0, 0.2, false, false);
  }

  garment = loopSubdivide(garment);
  trim = loopSubdivide(trim);
  if (shirt) shirt = loopSubdivide(shirt);

  // ── 3. Sculpted head + neck with cylindrical face scan UVs + blink morph target ──
  const head = new MeshBuf();
  const hCenterY = headY + 0.076 * headScale;
  const rows = 32;
  const cols = 40;
  const grid = [];
  const blinkDeltas = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const h = lerp(HEAD_TOP, CHIN - 0.032, t);
    const isTuck = h < CHIN;
    const tuck = isTuck ? (CHIN - h) / 0.032 : 0;
    const row = [];
    for (let j = 0; j <= cols; j++) {
      const s = (j / cols) * 2 - 1;
      const phi = Math.PI * (0.4 * s + 0.6 * s ** 3);
      let [x, y, z] = skullPoint(phi, i === 0 ? HEAD_TOP : Math.max(h, CHIN), softFace);
      if (tuck > 0) {
        const k = Math.cos(tuck * Math.PI * 0.5);
        x *= lerp(0.58, 1, k);
        z = lerp(-0.012 + (z + 0.012) * 0.45, z, k);
        y += 0.014 * Math.sin(tuck * Math.PI * 0.5);
      }
      const front = Math.max(0, Math.cos(phi));
      const ax = Math.abs(x);
      // Soft vertex cavity AO matching inner eye corners, under-nose, under-chin & sides
      let ao = 1.0 - 0.22 * Math.exp(-(((ax - 0.0155) / 0.007) ** 2) - ((h - 0.001) / 0.007) ** 2) * smoothstep(front, 0.35, 0.85);
      ao *= 1.0 - 0.20 * Math.exp(-((ax / 0.013) ** 2) - ((h + 0.049) / 0.004) ** 2) * smoothstep(front, 0.35, 0.85);
      ao *= 1.0 - 0.32 * tuck;
      const u = scanU(scan, phi, x);
      const v = 1 - clamp(scan.v(Math.max(h, CHIN)) - tuck * 0.055, 0.002, 0.998);
      const wy = hCenterY + y * headScale;
      const wHead = smoothstep(y, -0.135, -0.072);
      const vid = head.addVertex(x * headScale, wy, z * headScale, u, v, 4, wHead, 3, 1 - wHead, ao, ao * 0.99, ao * 0.98);
      row.push(vid);

      // Compute blink morph target delta: smoothly close upper eyelids over cornea dome
      let dy = 0, dz = 0;
      if (front > 0.25 && !isTuck) {
        const dx = Math.abs(x) - EYE_X;
        const q = eyeOpening(dx, h);
        if (q < 2.1 && h > -0.0015 && h < 0.011) {
          const targetY = -0.0022 - 0.0014 * Math.min(1, (dx / 0.0135) ** 2);
          const fall = Math.exp(-((dx / 0.014) ** 2)) * (1 - smoothstep(h, 0.004, 0.011));
          dy = (targetY - h) * fall * 0.95 * headScale;
          dz = 0.0022 * fall * headScale;
        }
      }
      blinkDeltas.push(0, dy, dz);
    }
    grid.push(row);
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      head.addQuad(grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]);
    }
  }
  // Sculpted ears matching scan ear flaps
  for (const side of [-1, 1]) {
    const eRows = 5, eCols = 8;
    const earGrid = [];
    for (let r = 0; r <= eRows; r++) {
      const rr = r / eRows;
      const eRow = [];
      for (let c = 0; c <= eCols; c++) {
        const a = (c / eCols) * TAU;
        const up = Math.cos(a) * rr;
        const rear = Math.sin(a) * rr;
        const halfW = 0.017 * (up > 0 ? 1 : 1 - 0.4 * up * up);
        const e = rear * halfW;
        const y = -0.022 + up * 0.030;
        const bowl = Math.exp(-(((rear + 0.12) / 0.4) ** 2) - ((up + 0.12) / 0.36) ** 2);
        const lift = 0.004 * Math.exp(-(((rr - 0.85) / 0.14) ** 2)) - 0.005 * (1 - rr * rr);
        const ex = side * (0.070 + (e + 0.016) * 0.50 + lift * 0.75) * headScale;
        const ey = hCenterY + y * headScale;
        const ez = (-0.010 - e * 0.78) * headScale;
        const eu = clamp(0.5 + side * (0.34 + rear * 0.07), 0.02, 0.98);
        const ev = 1 - clamp(scan.v(y), 0.02, 0.98);
        const eao = 1.0 - 0.28 * bowl;
        eRow.push(head.addVertex(ex, ey, ez, eu, ev, 4, 1, 3, 0, eao, eao * 0.95, eao * 0.93));
        blinkDeltas.push(0, 0, 0);
      }
      earGrid.push(eRow);
    }
    for (let r = 0; r < eRows; r++) {
      for (let c = 0; c < eCols; c++) {
        if (side > 0) head.addQuad(earGrid[r][c], earGrid[r][c + 1], earGrid[r + 1][c + 1], earGrid[r + 1][c]);
        else head.addQuad(earGrid[r][c], earGrid[r + 1][c], earGrid[r + 1][c + 1], earGrid[r][c + 1]);
      }
    }
  }

  // Separate glossy 2-layer cornea eyes mesh with baked upper-lid shadow & dark limbal ring in COLOR_0
  const eyes = new MeshBuf();
  const eyeRings = 4, eyeSpokes = 16;
  for (const side of [-1, 1]) {
    const eRows = [];
    for (let r = 0; r <= eyeRings; r++) {
      const rr = (r / eyeRings) * 1.05;
      const eRow = [];
      for (let s = 0; s <= eyeSpokes; s++) {
        const a = (s / eyeSpokes) * TAU;
        const dx = 0.0132 * rr * Math.sin(a);
        const h = -0.0002 + rr * Math.cos(a) * (Math.cos(a) > 0 ? 0.0056 : 0.0052);
        const cornea = 0.0010 * Math.max(0, 1 - (dx * dx + h * h) / 0.0064 ** 2);
        const ex = side * (EYE_X + dx);
        const ez = eyeSurface(dx, h) + cornea + 0.0002;
        const eu = clamp(0.5 + ex / scan.scale, 0.002, 0.998);
        const ev = 1 - clamp(scan.v(h), 0.002, 0.998);
        const irisR = Math.hypot(dx, h);
        let k = 1 - 0.34 * smoothstep(h, 0.0010, 0.0054);
        k *= lerp(0.74, 1.0, smoothstep(irisR, 0.0042, 0.0060));
        const limbal = smoothstep(irisR, 0.0050, 0.0058) * (1 - smoothstep(irisR, 0.0058, 0.0066));
        k *= 1 - 0.34 * limbal;
        eRow.push(eyes.addVertex(ex * headScale, hCenterY + h * headScale, ez * headScale, eu, ev, 4, 1, 3, 0, k, k, k));
      }
      eRows.push(eRow);
    }
    for (let r = 0; r < eyeRings; r++) {
      for (let s = 0; s < eyeSpokes; s++) {
        // Outward +Z winding (center r=0 out to rim, angle clockwise in X/Y => (r+1,s) x (r,s+1))
        eyes.addQuad(eRows[r][s], eRows[r][s + 1], eRows[r + 1][s + 1], eRows[r + 1][s]);
      }
    }
  }

  // ── 4. Sculpted anatomical 5-fingered hands & 5-toed bare feet (Berachos 9:5) ──
  const limbs = new MeshBuf();
  const X = [1, 0, 0];
  const Y = [0, 1, 0];
  const negZ = [0, 0, -1];
  for (const side of [1, -1]) {
    const isLeft = side > 0;
    const foreBone = isLeft ? 6 : 8;
    const hx = side * shoulderX * 0.96 + side * 0.024;
    const hy = foreY - foreArmLen + 0.014;
    const hz = 0.010;
    const handSkin = () => [foreBone, 1, 0, 0];

    // Contoured palm loft with subtle palm crease & wrist AO
    addLoftTube(limbs, [
      ellipseRing(hx, hy - 0.072 * headScale, hz + 0.004, 0.042 * headScale, 0.018 * headScale, 0, 4, 0, 0.94),
      ellipseRing(hx, hy - 0.040 * headScale, hz + 0.003, 0.040 * headScale, 0.021 * headScale, 0, 4, 0, 0.98),
      ellipseRing(hx, hy - 0.012 * headScale, hz + 0.001, 0.032 * headScale, 0.021 * headScale, 0, 4, 0, 0.95),
      ellipseRing(hx, hy + 0.012 * headScale, hz, 0.026 * headScale, 0.020 * headScale, 0, 4, 0, 0.80),
    ], 10, handSkin, 1, 1, true, true);

    // 4 distinct snug tapered fingers with warm fingertip tint & inter-finger root AO
    const fingerSpecs = [
      [-side * 0.024, 0.068, 0.0110],
      [-side * 0.008, 0.076, 0.0116],
      [side * 0.008, 0.070, 0.0108],
      [side * 0.022, 0.056, 0.0094],
    ];
    for (const [xOff, fLen, fRad] of fingerSpecs) {
      const fx = hx + xOff * headScale;
      const rootY = hy - 0.066 * headScale;
      const l = fLen * headScale;
      const r0 = fRad * headScale;
      addAxisLoft(limbs, [
        { c: [fx, rootY - l, hz + 0.016 * headScale], u: X, v: negZ, ru: r0 * 0.80, rv: r0 * 0.72, shade: 1.0, rosy: 0.9 },
        { c: [fx, rootY - l * 0.66, hz + 0.012 * headScale], u: X, v: negZ, ru: r0 * 0.90, rv: r0 * 0.84, shade: 0.99, rosy: 0.3 },
        { c: [fx, rootY - l * 0.34, hz + 0.007 * headScale], u: X, v: negZ, ru: r0 * 0.98, rv: r0 * 0.92, shade: 0.96, rosy: 0.1 },
        { c: [fx, rootY, hz + 0.004 * headScale], u: X, v: negZ, ru: r0 * 1.04, rv: r0 * 0.98, shade: 0.84, rosy: 0 },
      ], 6, handSkin, 0.5, 0.8, true, true);
    }

    const tx = hx - side * 0.032 * headScale;
    const ty = hy - 0.028 * headScale;
    const tRad = 0.0105 * headScale;
    addAxisLoft(limbs, [
      { c: [tx - side * 0.024 * headScale, ty - 0.054 * headScale, hz + 0.026 * headScale], u: X, v: negZ, ru: tRad * 0.68, rv: tRad * 0.64, shade: 1.0, rosy: 0.9 },
      { c: [tx - side * 0.016 * headScale, ty - 0.028 * headScale, hz + 0.016 * headScale], u: X, v: negZ, ru: tRad * 0.92, rv: tRad * 0.88, shade: 0.98, rosy: 0.2 },
      { c: [tx, ty, hz + 0.006 * headScale], u: X, v: negZ, ru: tRad * 1.18, rv: tRad * 1.08, shade: 0.86, rosy: 0 },
    ], 6, handSkin, 0.5, 0.6, true, true);

    // Sculpted bare foot bound smoothly to `shin` & `foot` bones
    const bShin = isLeft ? 10 : 13;
    const bFoot = isLeft ? 11 : 14;
    const fx = side * hipX;
    const ankleSkin = (_x, y) => {
      const wF = smoothstep(y, ankleY + 0.04, ankleY - 0.03);
      return [bShin, 1 - wF, bFoot, wF];
    };
    const footSkin = () => [bFoot, 1, 0, 0];

    addLoftTube(limbs, [
      ellipseRing(fx, 0.036, -0.016, 0.036 * wScale, 0.044 * wScale, 0, 4, 0, 0.90),
      ellipseRing(fx, 0.072, -0.012, 0.042 * wScale, 0.042 * wScale, 0, 4, 0, 0.98),
      ellipseRing(fx, 0.132, -0.010, 0.039 * wScale, 0.043 * wScale, 0, 4, 0, 0.88),
      ellipseRing(fx, legLen * 0.26, -0.006, 0.048 * wScale, 0.052 * wScale, 0, 4, 0, 0.72),
    ], 10, ankleSkin, 1, 1, true, true);

    addAxisLoft(limbs, [
      { c: [fx, 0.028, -0.055 * headScale], u: X, v: Y, ru: 0.028 * wScale, rv: 0.028 * wScale, shade: 0.88 },
      { c: [fx, 0.034, -0.022 * headScale], u: X, v: Y, ru: 0.034 * wScale, rv: 0.034 * wScale, shade: 0.96 },
      { c: [fx, 0.038, 0.025 * headScale], u: X, v: Y, ru: 0.036 * wScale, rv: 0.036 * wScale, shade: 1.0 },
      { c: [fx, 0.028, 0.072 * headScale], u: X, v: Y, ru: 0.044 * wScale, rv: 0.026 * wScale, shade: 0.98 },
      { c: [fx, 0.020, 0.106 * headScale], u: X, v: Y, ru: 0.045 * wScale, rv: 0.018 * wScale, shade: 0.90 },
    ], 10, footSkin, 1, 1, true, true);

    const toeSpecs = [
      [-side * 0.027, 0.044, 0.0115],
      [-side * 0.008, 0.041, 0.0086],
      [side * 0.009, 0.035, 0.0079],
      [side * 0.023, 0.029, 0.0071],
      [side * 0.036, 0.023, 0.0062],
    ];
    for (const [xOff, tLen, tRad] of toeSpecs) {
      const tx0 = fx + xOff * wScale;
      const baseZ = 0.098 * headScale;
      const l = tLen * headScale;
      const r0 = tRad * headScale;
      addAxisLoft(limbs, [
        { c: [tx0, r0 + 0.002, baseZ], u: X, v: Y, ru: r0 * 1.05, rv: r0 * 0.96, shade: 0.84 },
        { c: [tx0, r0 * 0.95 + 0.002, baseZ + l * 0.62], u: X, v: Y, ru: r0 * 0.94, rv: r0 * 0.88, shade: 0.98, rosy: 0.25 },
        { c: [tx0, r0 * 0.82 + 0.002, baseZ + l], u: X, v: Y, ru: r0 * 0.72, rv: r0 * 0.68, shade: 1.0, rosy: 0.85 },
      ], 6, footSkin, 0.4, 0.4, true, true);
    }
  }

  return { restWorld, foreArmLen, garment, trim, shirt, head, blinkDeltas, eyes, limbs };
}

// ---------------------------------------------------------------------------
// Texture generators: clean dermal micro-pores, anatomical skin ORM, cloth normal/ORM
// ---------------------------------------------------------------------------
async function makeNormalPng(srcPath, strength, size = 256) {
  const { data, info } = await sharp(srcPath)
    .resize(size, size, { fit: 'cover' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, ch = info.channels;
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    lum[i] = 0.2126 * data[i * ch] + 0.7152 * data[i * ch + 1] + 0.0722 * data[i * ch + 2];
  }
  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    const yu = (y - 1 + h) % h, yd = (y + 1) % h;
    for (let x = 0; x < w; x++) {
      const xl = (x - 1 + w) % w, xr = (x + 1) % w;
      const gx = (3 * lum[yu * w + xl] + 10 * lum[y * w + xl] + 3 * lum[yd * w + xl]
        - 3 * lum[yu * w + xr] - 10 * lum[y * w + xr] - 3 * lum[yd * w + xr]) / (255 * 16);
      const gy = (3 * lum[yd * w + xl] + 10 * lum[yd * w + x] + 3 * lum[yd * w + xr]
        - 3 * lum[yu * w + xl] - 10 * lum[yu * w + x] - 3 * lum[yu * w + xr]) / (255 * 16);
      const nx = gx * strength, ny = gy * strength, nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const o = (y * w + x) * 4;
      out[o] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      out[o + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      out[o + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      out[o + 3] = 255;
    }
  }
  return sharp(out, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

/** Generate an anatomical 512x512 face ORM texture (R=AO, G=Roughness, B=0) aligned to `scan`. */
async function makeSkinOrmPng(scan, size = 512) {
  const out = Buffer.alloc(size * size * 4);
  const vEye = 1 - scan.v(0);
  const vBrow = 1 - scan.v(0.017);
  const vForehead = Math.max(0.06, vBrow - 0.065);
  const vNose = 1 - scan.v(-0.025);
  const vNostril = 1 - scan.v(-0.047);
  const vLip = 1 - scan.v(-0.069);
  const vChin = 1 - scan.v(-0.102);

  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size; // 0 = top, 1 = bottom (glTF flipY = false)
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const dx = Math.abs(u - 0.5);

      // Zone roughness: T-zone forehead/nose/lip ~0.42, cheeks ~0.55, temples/jaw/neck ~0.68
      const fh = Math.exp(-(((v - vForehead) / 0.065) ** 2)) * Math.exp(-((dx / 0.20) ** 2));
      const nose = Math.exp(-(((v - vNose) / 0.095) ** 2)) * Math.exp(-((dx / 0.036) ** 2));
      const lip = Math.exp(-(((v - vLip) / 0.015) ** 2)) * Math.exp(-((dx / 0.052) ** 2));
      const cheek = Math.exp(-(((v - (vEye + 0.050)) / 0.055) ** 2)) * Math.exp(-(((dx - 0.14) / 0.068) ** 2));
      const polish = clamp(fh * 0.7 + nose * 0.95 + lip * 1.0 + cheek * 0.4, 0, 1);
      const rough = lerp(0.68, 0.42, polish);

      // Subtle anatomical AO: inner eye corners, under brow, nostrils, under lower lip, ear concha, chin/neck crease
      let ao = 1.0;
      ao -= 0.20 * Math.exp(-(((dx - 0.058) / 0.022) ** 2) - ((v - vEye) / 0.022) ** 2);
      ao -= 0.14 * Math.exp(-(((dx - 0.105) / 0.045) ** 2) - ((v - (vEye - 0.018)) / 0.016) ** 2);
      ao -= 0.22 * Math.exp(-(((dx - 0.020) / 0.018) ** 2) - ((v - vNostril) / 0.012) ** 2);
      ao -= 0.16 * Math.exp(-((dx / 0.048) ** 2) - ((v - (vLip + 0.022)) / 0.014) ** 2);
      ao -= 0.18 * Math.exp(-(((dx - 0.34) / 0.040) ** 2) - ((v - (vEye + 0.055)) / 0.055) ** 2);
      ao -= 0.20 * smoothstep(v, vChin + 0.02, vChin + 0.09) * (1 - smoothstep(v, vChin + 0.12, vChin + 0.20));
      ao = clamp(ao, 0.58, 1.0);

      const o = (y * size + x) * 4;
      out[o] = Math.round(ao * 255);
      out[o + 1] = Math.round(rough * 255);
      out[o + 2] = 0;
      out[o + 3] = 255;
    }
  }
  return sharp(out, { raw: { width: size, height: size, channels: 4 } }).png().toBuffer();
}

/** Generate a woven cloth ORM texture (subtle thread-trough AO + roughness 0.78–0.92). */
async function makeClothOrmPng(srcPath, size = 256) {
  const { data, info } = await sharp(srcPath).resize(size, size, { fit: 'cover' }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const h = data[i * info.channels] / 255;
    const ao = clamp(0.84 + h * 0.16, 0.75, 1.0);
    const rough = clamp(0.92 - h * 0.12, 0.76, 0.94);
    const o = i * 4;
    out[o] = Math.round(ao * 255);
    out[o + 1] = Math.round(rough * 255);
    out[o + 2] = 0;
    out[o + 3] = 255;
  }
  return sharp(out, { raw: { width: size, height: size, channels: 4 } }).png().toBuffer();
}

async function prepareLinenAlbedo() {
  return sharp(path.join(TEX_DIR, 'tashbetz-linen.webp'))
    .resize(256, 256, { fit: 'cover' })
    .greyscale()
    .linear(0.28, 184)
    .png()
    .toBuffer();
}

function attachMesh(doc, buffer, name, meshBuf, material, skin, blinkDeltas = null) {
  const posArr = new Float32Array(meshBuf.pos);
  const idxArr = new Uint32Array(meshBuf.idx);
  const norArr = computeNormals(posArr, idxArr);
  const uvArr = new Float32Array(meshBuf.uv);
  const colArr = new Float32Array(meshBuf.col);
  const jArr = new Uint16Array(meshBuf.j);
  const wArr = new Float32Array(meshBuf.w);
  for (const [label, arr] of [['pos', posArr], ['nor', norArr], ['uv', uvArr], ['col', colArr], ['w', wArr]]) {
    for (let i = 0; i < arr.length; i++) {
      if (!Number.isFinite(arr[i])) throw new Error(`Non-finite ${label}[${i}] in mesh "${name}"`);
    }
  }

  const prim = doc.createPrimitive()
    .setMode(4)
    .setMaterial(material)
    .setAttribute('POSITION', doc.createAccessor(`${name}_pos`).setType('VEC3').setArray(posArr).setBuffer(buffer))
    .setAttribute('NORMAL', doc.createAccessor(`${name}_nor`).setType('VEC3').setArray(norArr).setBuffer(buffer))
    .setAttribute('TEXCOORD_0', doc.createAccessor(`${name}_uv`).setType('VEC2').setArray(uvArr).setBuffer(buffer))
    .setAttribute('COLOR_0', doc.createAccessor(`${name}_col`).setType('VEC3').setArray(colArr).setBuffer(buffer))
    .setAttribute('JOINTS_0', doc.createAccessor(`${name}_j0`).setType('VEC4').setArray(jArr).setBuffer(buffer))
    .setAttribute('WEIGHTS_0', doc.createAccessor(`${name}_w0`).setType('VEC4').setArray(wArr).setBuffer(buffer))
    .setIndices(doc.createAccessor(`${name}_idx`).setType('SCALAR').setArray(idxArr).setBuffer(buffer));

  const mesh = doc.createMesh(name).addPrimitive(prim);
  if (blinkDeltas) {
    const target = doc.createPrimitiveTarget()
      .setAttribute('POSITION', doc.createAccessor(`${name}_blink_pos`).setType('VEC3').setArray(new Float32Array(blinkDeltas)).setBuffer(buffer));
    prim.addTarget(target);
    mesh.setExtras({ targetNames: ['blink'] });
  }
  return doc.createNode(name).setMesh(mesh).setSkin(skin);
}

async function writeArchetype(spec, sharedTex) {
  const doc = new Document();
  doc.getRoot().getAsset().generator = 'MikdashSculptAuthor 2.0';
  const buf = doc.createBuffer();

  const faceSrc = path.join(TEX_DIR, spec.faceFile);
  let faceChain = sharp(faceSrc).resize(1024, 1024, { fit: 'cover' });
  if (spec.childTint) faceChain = faceChain.modulate({ brightness: 1.05, saturation: 0.94 });
  const facePng = await faceChain.png().toBuffer();
  const skinOrmPng = await makeSkinOrmPng(spec.scan, 512);

  const faceTex = doc.createTexture('face_albedo').setMimeType('image/png').setImage(facePng);
  const skinOrmTex = doc.createTexture('skin_orm').setMimeType('image/png').setImage(skinOrmPng);
  const skinMicroNormTex = doc.createTexture('skin_micro_normal').setMimeType('image/png').setImage(sharedTex.skinMicroNormPng);
  const linenTex = doc.createTexture('linen_albedo').setMimeType('image/png').setImage(sharedTex.linenPng);
  const linenNormTex = doc.createTexture('linen_normal').setMimeType('image/png').setImage(sharedTex.linenNormPng);
  const clothOrmTex = doc.createTexture('cloth_orm').setMimeType('image/png').setImage(sharedTex.clothOrmPng);

  const garmentMat = doc.createMaterial('garment_mat')
    .setBaseColorFactor([1, 1, 1, 1])
    .setBaseColorTexture(linenTex)
    .setNormalTexture(linenNormTex)
    .setNormalScale(0.45)
    .setOcclusionTexture(clothOrmTex)
    .setMetallicRoughnessTexture(clothOrmTex)
    .setRoughnessFactor(1.0)
    .setMetallicFactor(0)
    .setDoubleSided(false);

  const trimMat = doc.createMaterial('trim_mat')
    .setBaseColorFactor([1, 1, 1, 1])
    .setNormalTexture(linenNormTex)
    .setNormalScale(0.38)
    .setOcclusionTexture(clothOrmTex)
    .setMetallicRoughnessTexture(clothOrmTex)
    .setRoughnessFactor(0.95)
    .setMetallicFactor(0.02)
    .setDoubleSided(false);

  const skinMat = doc.createMaterial('skin_mat')
    .setBaseColorFactor([1, 1, 1, 1])
    .setBaseColorTexture(faceTex)
    // Clean dermal micro-pore normal map instead of Scharr-on-pigment (no false engraved brows/beard bumps!)
    .setNormalTexture(skinMicroNormTex)
    .setNormalScale(0.35)
    .setOcclusionTexture(skinOrmTex)
    .setMetallicRoughnessTexture(skinOrmTex)
    .setRoughnessFactor(1.0)
    .setMetallicFactor(0)
    .setDoubleSided(false);

  const limbsMat = doc.createMaterial('skin_limbs_mat')
    .setBaseColorFactor([1, 1, 1, 1])
    .setNormalTexture(skinMicroNormTex)
    .setNormalScale(0.35)
    .setRoughnessFactor(0.56)
    .setMetallicFactor(0)
    .setDoubleSided(false);

  const eyeCorneaMat = doc.createMaterial('eye_cornea_mat')
    .setBaseColorFactor([1, 1, 1, 1])
    .setBaseColorTexture(faceTex)
    .setRoughnessFactor(0.06)
    .setMetallicFactor(0)
    .setDoubleSided(false);

  const built = buildArchetypeGeometry(spec);
  const { restWorld } = built;

  const joints = BONE_NAMES.map((name, i) => {
    const [wx, wy, wz] = restWorld[i];
    const p = PARENT_OF[i];
    const [px0, py0, pz0] = p >= 0 ? restWorld[p] : [0, 0, 0];
    return doc.createNode(name).setTranslation([wx - px0, wy - py0, wz - pz0]);
  });
  for (let i = 1; i < joints.length; i++) joints[PARENT_OF[i]].addChild(joints[i]);

  // Sockets kept on bone_head (4) and bone_forearm_r (8)
  const socketHeadwear = doc.createNode('socket_headwear').setTranslation([0, 0.076 * spec.headScale, 0]);
  const socketBeard = doc.createNode('socket_beard').setTranslation([0, 0.076 * spec.headScale, 0]);
  const socketHandR = doc.createNode('socket_hand_r').setTranslation([0, -built.foreArmLen - 0.02, 0.05]);
  joints[4].addChild(socketHeadwear).addChild(socketBeard);
  joints[8].addChild(socketHandR);

  const ibm = new Float32Array(joints.length * 16);
  for (let i = 0; i < joints.length; i++) {
    const [wx, wy, wz] = restWorld[i];
    const o = i * 16;
    ibm[o] = 1; ibm[o + 5] = 1; ibm[o + 10] = 1; ibm[o + 15] = 1;
    ibm[o + 12] = -wx; ibm[o + 13] = -wy; ibm[o + 14] = -wz;
  }
  const skin = doc.createSkin('human_skin')
    .setSkeleton(joints[0])
    .setInverseBindMatrices(doc.createAccessor('human_ibm').setType('MAT4').setArray(ibm).setBuffer(buf));
  for (const jn of joints) skin.addJoint(jn);

  const rigRoot = doc.createNode('rig_root')
    .addChild(joints[0])
    .addChild(attachMesh(doc, buf, 'body_garment', built.garment, garmentMat, skin))
    .addChild(attachMesh(doc, buf, 'garment_trim', built.trim, trimMat, skin))
    .addChild(attachMesh(doc, buf, 'head_sculpt', built.head, skinMat, skin, built.blinkDeltas))
    .addChild(attachMesh(doc, buf, 'eyes_cornea', built.eyes, eyeCorneaMat, skin))
    .addChild(attachMesh(doc, buf, 'hands_feet_skin', built.limbs, limbsMat, skin));

  if (built.shirt) {
    const shirtMat = doc.createMaterial('shirt_mat')
      .setBaseColorFactor([0.965, 0.957, 0.933, 1])
      .setNormalTexture(linenNormTex)
      .setNormalScale(0.28)
      .setRoughnessFactor(0.76)
      .setMetallicFactor(0)
      .setDoubleSided(false);
    rigRoot.addChild(attachMesh(doc, buf, 'shirt_details', built.shirt, shirtMat, skin));
  }

  doc.createScene('human_scene').addChild(rigRoot);

  const io = new NodeIO();
  const glb = await io.writeBinary(doc);
  const outFile = path.join(OUT_DIR, `${spec.name}.glb`);
  await fs.writeFile(outFile, glb);
  const tris = (
    built.garment.idx.length +
    built.trim.idx.length +
    (built.shirt ? built.shirt.idx.length : 0) +
    built.head.idx.length +
    built.eyes.idx.length +
    built.limbs.idx.length
  ) / 3;
  console.log(`Authored ${path.relative(ROOT, outFile)}: ${(glb.byteLength / 1000).toFixed(1)} kB, ${tris} tris, ${BONE_NAMES.length} bones`);
}

const ARCHETYPES = [
  {
    name: 'human_man_sculpt',
    kind: 'man',
    faceFile: 'kohen-face-skin.webp',
    scan: faceScan(105, 385, 433, 588, 660),
    hScale: 1.0, wScale: 1.0, headScale: 1.0,
    shoulderX: 0.168, pelvisY: 0.82, spineY: 1.02, chestY: 1.24, neckY: 1.46, headY: 1.524,
    upperArmLen: 0.285, foreArmLen: 0.275, hipX: 0.095, legLen: 0.82, skirtBottom: 0.16,
    softFace: false,
  },
  {
    name: 'human_elder_sculpt',
    kind: 'elder',
    faceFile: 'face-elder-sage.webp',
    scan: faceScan(111, 386, 440, 600, 680),
    hScale: 0.97, wScale: 0.98, headScale: 1.01,
    shoulderX: 0.162, pelvisY: 0.79, spineY: 0.99, chestY: 1.20, neckY: 1.41, headY: 1.475,
    upperArmLen: 0.275, foreArmLen: 0.265, hipX: 0.092, legLen: 0.79, skirtBottom: 0.14,
    softFace: false,
  },
  {
    name: 'human_woman_sculpt',
    kind: 'woman',
    faceFile: 'face-woman-modest.webp',
    scan: faceScan(122, 356, 422, 592, 688),
    hScale: 0.93, wScale: 0.92, headScale: 0.94,
    shoulderX: 0.148, pelvisY: 0.76, spineY: 0.95, chestY: 1.15, neckY: 1.36, headY: 1.418,
    upperArmLen: 0.260, foreArmLen: 0.248, hipX: 0.088, legLen: 0.76, skirtBottom: 0.08,
    softFace: true,
  },
  {
    name: 'human_child_sculpt',
    kind: 'child',
    faceFile: 'face-woman-modest.webp',
    childTint: true,
    scan: faceScan(122, 356, 422, 592, 688),
    hScale: 0.67, wScale: 0.76, headScale: 0.84,
    shoulderX: 0.122, pelvisY: 0.54, spineY: 0.68, chestY: 0.81, neckY: 0.95, headY: 0.995,
    upperArmLen: 0.185, foreArmLen: 0.175, hipX: 0.072, legLen: 0.54, skirtBottom: 0.12,
    softFace: true,
  },
  {
    name: 'human_man_suit_sculpt',
    kind: 'suit',
    faceFile: 'kohen-face-skin.webp',
    scan: faceScan(105, 385, 433, 588, 660),
    hScale: 1.0, wScale: 1.0, headScale: 1.0,
    shoulderX: 0.168, pelvisY: 0.82, spineY: 1.02, chestY: 1.24, neckY: 1.46, headY: 1.524,
    upperArmLen: 0.285, foreArmLen: 0.275, hipX: 0.095, legLen: 0.82, skirtBottom: 0.16,
    softFace: false,
  },
  {
    name: 'human_man_kapote_sculpt',
    kind: 'kapote',
    faceFile: 'kohen-face-skin.webp',
    scan: faceScan(105, 385, 433, 588, 660),
    hScale: 1.0, wScale: 1.0, headScale: 1.0,
    shoulderX: 0.168, pelvisY: 0.82, spineY: 1.02, chestY: 1.24, neckY: 1.46, headY: 1.524,
    upperArmLen: 0.285, foreArmLen: 0.275, hipX: 0.095, legLen: 0.82, skirtBottom: 0.16,
    softFace: false,
  },
];

await fs.mkdir(OUT_DIR, { recursive: true });
const sharedTex = {
  linenPng: await prepareLinenAlbedo(),
  linenNormPng: await makeNormalPng(path.join(TEX_DIR, 'woven-cloth-detail.webp'), 0.9, 256),
  clothOrmPng: await makeClothOrmPng(path.join(TEX_DIR, 'woven-cloth-detail.webp'), 256),
  skinMicroNormPng: await makeNormalPng(path.join(TEX_DIR, 'skin-micro-detail.webp'), 0.70, 256),
};
for (const spec of ARCHETYPES) {
  await writeArchetype(spec, sharedTex);
}
