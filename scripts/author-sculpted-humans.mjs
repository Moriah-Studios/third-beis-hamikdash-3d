#!/usr/bin/env node
/**
 * Author 4 sculpted, Loop-subdivided, smoothly dual-bone-skinned organic hero
 * character GLB masters into `assets-src/models/` for `scripts/compile-hero-assets.mjs`.
 *
 * Output masters:
 *   - human_man_sculpt.glb    (1.752 m)
 *   - human_elder_sculpt.glb  (1.700 m)
 *   - human_woman_sculpt.glb  (1.630 m)
 *   - human_child_sculpt.glb  (1.180 m)
 *
 * Every master uses organic non-architectural names, zero lights/cameras, FrontSide
 * PBR materials, `asset.generator = 'MikdashSculptAuthor 1.0'`, and a 9-bone skeleton
 * with `socket_headwear`, `socket_beard`, and `socket_hand_r` attachment nodes.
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
  d += 0.0042 * Math.exp(-(((a - 0.026) / 0.019) ** 2) - ((h - 0.0155) / 0.0072) ** 2);
  d -= 0.0072 * Math.exp(-(((a - 0.03) / 0.0165) ** 2) - ((h + 0.001) / 0.0105) ** 2);
  d -= 0.0035 * Math.exp(-(((a - 0.0155) / 0.0055) ** 2) - ((h - 0.001) / 0.008) ** 2);
  d += 0.0046 * Math.exp(-(((a - 0.046) / 0.0165) ** 2) - ((h + 0.023) / 0.0125) ** 2);
  d -= 0.0032 * Math.exp(-(((a - 0.047) / 0.015) ** 2) - ((h + 0.056) / 0.016) ** 2);
  const fold = 0.0195 + clamp((-0.04 - h) / 0.028, 0, 1) * 0.0105;
  d -= 0.0013 * Math.exp(-(((a - fold) / 0.0032) ** 2)) * smoothstep(h, -0.074, -0.06) * (1 - smoothstep(h, -0.046, -0.036));
  d += 0.0052 * Math.exp(-((a / 0.0235) ** 2.6) - ((h + 0.0665) / 0.0155) ** 2);
  const ridge = Math.exp(-(((a - 0.0042) / 0.0017) ** 2)) - 0.9 * Math.exp(-((a / 0.0026) ** 2));
  d += 0.0011 * ridge * Math.exp(-(((h + 0.0555) / 0.0042) ** 2));
  const lip = Math.exp(-((a / 0.0215) ** 4));
  const bow = -0.0622 + 0.0011 * Math.exp(-(((a - 0.0045) / 0.004) ** 2)) - 0.0000035 * (a * 1000) ** 2;
  d += 0.0031 * lip * Math.exp(-(((h - bow) / 0.0031) ** 2));
  d += 0.0037 * lip * Math.exp(-(((h + 0.0724 - a * 0.06) / 0.0036) ** 2));
  d -= 0.0026 * Math.exp(-((a / 0.0245) ** 6)) * Math.exp(-(((h + 0.067) / 0.0013) ** 2));
  d -= 0.0015 * Math.exp(-(((a - 0.0262) / 0.0035) ** 2) - ((h + 0.0675) / 0.004) ** 2);
  d -= 0.003 * Math.exp(-((a / 0.017) ** 2) - ((h + 0.0845) / 0.0052) ** 2);
  d += 0.0052 * Math.exp(-((a / 0.0165) ** 2) - ((h + 0.1025) / 0.0105) ** 2);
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
      const lid = q < 1 ? -0.0012 : lerp(-0.0002, 0.0012, smoothstep(q, 1, 1.22));
      z = lerp(z, ball + lid, smoothstep(2.6 - q, 0, 1.35));
    }
  }
  return [x, h, z];
}

// ---------------------------------------------------------------------------
// Indexed mesh builder + smooth area-weighted normals + Loop subdivision
// ---------------------------------------------------------------------------
class MeshBuf {
  constructor() {
    this.pos = [];
    this.uv = [];
    this.j = [];
    this.w = [];
    this.idx = [];
  }

  addVertex(x, y, z, u, v, j0 = 0, w0 = 1, j1 = 0, w1 = 0) {
    const id = this.pos.length / 3;
    const sum = w0 + w1 || 1;
    this.pos.push(x, y, z);
    this.uv.push(u, v);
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
 * 1 full pass of true Loop subdivision with boundary-preserving rules and
 * joint-weight interpolation (re-normalized to sum to 1.0).
 */
function loopSubdivide(buf) {
  const nV = buf.pos.length / 3;
  const { pos, uv, j, w, idx } = buf;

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
  // Even vertices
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
    out.j.push(j[o4], j[o4 + 1], j[o4 + 2], j[o4 + 3]);
    out.w.push(w[o4], w[o4 + 1], w[o4 + 2], w[o4 + 3]);
  }

  // Odd edge vertices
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
    // Merge top-2 bone weights from endpoints `a` and `b`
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
    rec.mid = out.addVertex(x, y, z, u, v, j0, w0, j1, w1);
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
// Parametric sculpted body parts per archetype
// ---------------------------------------------------------------------------
function addLoftTube(buf, rings, sides, skinFn, uScale = 1, vScale = 1, capBottom = false, capTop = false) {
  let ordered = rings;
  let capLo = capBottom;
  let capHi = capTop;
  if (rings.length >= 2 && rings[rings.length - 1].center[1] < rings[0].center[1]) {
    ordered = [...rings].reverse();
    capLo = capTop;
    capHi = capBottom;
  }
  const start = [];
  for (let r = 0; r < ordered.length; r++) {
    const ring = ordered[r];
    const row = [];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const [x, y, z] = ring.at(a, s / sides);
      const [j0, w0, j1, w1] = skinFn(x, y, z, r / Math.max(1, ordered.length - 1));
      row.push(buf.addVertex(x, y, z, (s / sides) * uScale, (r / Math.max(1, ordered.length - 1)) * vScale, j0, w0, j1, w1));
    }
    start.push(row);
  }
  for (let r = 0; r < ordered.length - 1; r++) {
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      buf.addQuad(start[r][s], start[r][sn], start[r + 1][sn], start[r + 1][s]);
    }
  }
  if (capLo) {
    const [cx, cy, cz] = ordered[0].center;
    const [j0, w0, j1, w1] = skinFn(cx, cy, cz, 0);
    const cId = buf.addVertex(cx, cy, cz, 0.5, 0, j0, w0, j1, w1);
    for (let s = 0; s < sides; s++) buf.addTri(cId, start[0][(s + 1) % sides], start[0][s]);
  }
  if (capHi) {
    const last = ordered.length - 1;
    const [cx, cy, cz] = ordered[last].center;
    const [j0, w0, j1, w1] = skinFn(cx, cy, cz, 1);
    const cId = buf.addVertex(cx, cy, cz, 0.5, vScale, j0, w0, j1, w1);
    for (let s = 0; s < sides; s++) buf.addTri(cId, start[last][s], start[last][(s + 1) % sides]);
  }
}

/**
 * Right-handed arbitrary-axis loft helper: guarantees 100% outward CCW FrontSide normals
 * for vertical sleeves/fingers, angled thumbs, and horizontal toes alike.
 * `rings`: array of `{ c: [x,y,z], u: [ux,uy,uz], v: [vx,vy,vz], ru, rv }` where `u x v` points along `+r`.
 */
function addAxisLoft(buf, rings, sides, skinFn, uScale = 1, vScale = 1, capStart = false, capEnd = false) {
  const rows = [];
  for (let r = 0; r < rings.length; r++) {
    const { c, u, v, ru, rv } = rings[r];
    const row = [];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      const x = c[0] + ca * ru * u[0] + sa * rv * v[0];
      const y = c[1] + ca * ru * u[1] + sa * rv * v[1];
      const z = c[2] + ca * ru * u[2] + sa * rv * v[2];
      const [j0, w0, j1, w1] = skinFn(x, y, z, r / Math.max(1, rings.length - 1));
      row.push(buf.addVertex(x, y, z, (s / sides) * uScale, (r / Math.max(1, rings.length - 1)) * vScale, j0, w0, j1, w1));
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
    const { c } = rings[0];
    const [j0, w0, j1, w1] = skinFn(c[0], c[1], c[2], 0);
    const cId = buf.addVertex(c[0], c[1], c[2], 0.5, 0, j0, w0, j1, w1);
    for (let s = 0; s < sides; s++) buf.addTri(cId, rows[0][(s + 1) % sides], rows[0][s]);
  }
  if (capEnd) {
    const last = rings.length - 1;
    const { c } = rings[last];
    const [j0, w0, j1, w1] = skinFn(c[0], c[1], c[2], 1);
    const cId = buf.addVertex(c[0], c[1], c[2], 0.5, vScale, j0, w0, j1, w1);
    for (let s = 0; s < sides; s++) buf.addTri(cId, rows[last][s], rows[last][(s + 1) % sides]);
  }
}

function ellipseRing(cx, cy, cz, rx, rz, foldAmp = 0, foldFreq = 10, phase = 0) {
  return {
    center: [cx, cy, cz],
    at: (a) => {
      const wave = 1 + foldAmp * (Math.sin(a * foldFreq + phase) * 0.7 + Math.sin(a * (foldFreq * 2 - 1) - phase) * 0.3);
      return [cx + Math.sin(a) * rx * wave, cy, cz + Math.cos(a) * rz * wave];
    },
  };
}

function buildArchetypeGeometry(spec) {
  const { hScale, wScale, headScale, shoulderX, pelvisY, spineY, headY, upperArmLen, foreArmLen, hipX, legLen, skirtBottom, softFace, scan } = spec;
  const armY = spineY + 0.54 * hScale;
  const foreY = armY - upperArmLen;
  const restWorld = [
    [0, 0, 0],                   // 0 bone_pelvis
    [0, pelvisY, 0],             // 1 bone_spine
    [0, headY, 0],               // 2 bone_head
    [shoulderX, armY, -0.006],   // 3 bone_arm_l
    [shoulderX, foreY, -0.006],  // 4 bone_forearm_l
    [-shoulderX, armY, -0.006],  // 5 bone_arm_r
    [-shoulderX, foreY, -0.006], // 6 bone_forearm_r
    [hipX, pelvisY, 0],          // 7 bone_leg_l
    [-hipX, pelvisY, 0],         // 8 bone_leg_r
  ];

  // ── 1. Sculpted garment body + sleeves ─────────────────────────────────────
  let garment = new MeshBuf();
  const robeRows = [];
  const rowDefs = [
    [skirtBottom, 0.235 * wScale, 0.195 * wScale, 0.048, 0.0],
    [lerp(skirtBottom, pelvisY, 0.42), 0.215 * wScale, 0.168 * wScale, 0.036, 0.2],
    [pelvisY + 0.01, 0.190 * wScale, 0.142 * wScale, 0.022, 0.4],
    [pelvisY + 0.16 * hScale, 0.166 * wScale, 0.122 * wScale, 0.012, 0.6],
    [pelvisY + 0.34 * hScale, 0.190 * wScale, 0.132 * wScale, 0.014, 0.8],
    [armY - 0.01 * hScale, 0.212 * wScale, 0.128 * wScale, 0.010, 0.95],
    [armY + 0.055 * hScale, 0.205 * wScale, 0.120 * wScale, 0.008, 1.05],
    [headY - 0.055 * hScale, 0.118 * wScale, 0.092 * wScale, 0.005, 1.15],
    [headY - 0.022 * hScale, 0.082 * wScale, 0.072 * wScale, 0.004, 1.2],
  ];
  for (const [y, rx, rz, amp, ph] of rowDefs) {
    robeRows.push(ellipseRing(0, y, -0.004, rx, rz, amp, 9, ph));
  }
  addLoftTube(garment, robeRows, 20, (_x, y) => {
    // Smooth waist bend between spine (1) and pelvis (0)
    const wSpine = smoothstep(y, pelvisY - 0.08, pelvisY + 0.16);
    if (y > headY - 0.08) {
      const wHead = smoothstep(y, headY - 0.08, headY + 0.02) * 0.45;
      return [1, 1 - wHead, 2, wHead];
    }
    return [1, wSpine, 0, 1 - wSpine];
  }, 2.0, 2.0, true, false);

  // Tapered sleeves on left (3/4) & right (5/6) arms nested cleanly into flat rounded shoulder shelf
  for (const side of [1, -1]) {
    const sx = side * shoulderX * 0.96;
    const armBone = side > 0 ? 3 : 5;
    const foreBone = side > 0 ? 4 : 6;
    const sr = 0.070 * wScale;
    const er = 0.056 * wScale;
    const wr = 0.044 * wScale;
    const sleeveRings = [
      ellipseRing(sx - side * 0.012, armY + 0.048, -0.006, sr * 0.84, sr * 0.90, 0.015, 5, side),
      ellipseRing(sx, armY + 0.010, -0.006, sr * 0.98, sr * 0.98, 0.02, 5, side),
      ellipseRing(sx + side * 0.014, armY - upperArmLen * 0.44, -0.004, sr * 0.92, sr * 0.92, 0.028, 6, 0.4),
      ellipseRing(sx + side * 0.020, foreY + 0.02, -0.002, er, er, 0.025, 6, 0.9),
      ellipseRing(sx + side * 0.022, foreY - foreArmLen * 0.48, 0.006, lerp(er, wr, 0.55), lerp(er, wr, 0.55), 0.02, 5, 1.3),
      ellipseRing(sx + side * 0.024, foreY - foreArmLen + 0.02, 0.010, wr, wr, 0.018, 5, 1.8),
    ];
    addLoftTube(garment, sleeveRings, 10, (_x, y) => {
      if (y > armY - 0.05) {
        const wTorso = smoothstep(y, armY - 0.05, armY + 0.02) * 0.42;
        return [armBone, 1 - wTorso, 1, wTorso];
      }
      const wFore = smoothstep(y, foreY + 0.045, foreY - 0.045);
      return [armBone, 1 - wFore, foreBone, wFore];
    }, 1.0, 1.0, true, true);
  }
  garment = loopSubdivide(garment);

  // ── 2. Garment trim (collar band, waist belt/sash, lower hem band, cuffs) ──
  let trim = new MeshBuf();
  const collarY = headY - 0.018 * hScale;
  addLoftTube(trim, [
    ellipseRing(0, collarY - 0.022, -0.004, 0.100 * wScale, 0.088 * wScale),
    ellipseRing(0, collarY + 0.014, -0.004, 0.094 * wScale, 0.082 * wScale),
  ], 16, () => [1, 0.72, 2, 0.28], 2.0, 0.3, false, false);

  const beltY = pelvisY + 0.14 * hScale;
  addLoftTube(trim, [
    ellipseRing(0, beltY - 0.028, -0.004, 0.194 * wScale, 0.148 * wScale, 0.01, 8),
    ellipseRing(0, beltY + 0.028, -0.004, 0.194 * wScale, 0.148 * wScale, 0.01, 8),
  ], 16, () => [1, 0.85, 0, 0.15], 2.0, 0.25, false, false);

  addLoftTube(trim, [
    ellipseRing(0, skirtBottom + 0.004, -0.004, 0.246 * wScale, 0.206 * wScale, 0.045, 9, 0.0),
    ellipseRing(0, skirtBottom + 0.068, -0.004, 0.242 * wScale, 0.202 * wScale, 0.042, 9, 0.05),
  ], 18, () => [0, 0.8, 1, 0.2], 2.0, 0.3, false, false);

  for (const side of [1, -1]) {
    const sx = side * shoulderX + side * 0.020;
    const foreBone = side > 0 ? 4 : 6;
    const cuffY = foreY - foreArmLen + 0.022;
    addLoftTube(trim, [
      ellipseRing(sx, cuffY - 0.018, 0.010, 0.047 * wScale, 0.047 * wScale),
      ellipseRing(sx, cuffY + 0.020, 0.010, 0.049 * wScale, 0.049 * wScale),
    ], 10, () => [foreBone, 1, 0, 0], 1.0, 0.2, false, false);
  }
  trim = loopSubdivide(trim);

  // ── 3. Sculpted head + neck with cylindrical face scan UVs ─────────────────
  const head = new MeshBuf();
  const hCenterY = headY + 0.076 * headScale;
  const rows = 30;
  const cols = 38;
  const grid = [];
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
      const u = scanU(scan, phi, x);
      // glTF TEXCOORD_0 uses v=0 at the image top (flipY = false).
      const v = 1 - clamp(scan.v(Math.max(h, CHIN)) - tuck * 0.055, 0.002, 0.998);
      const wy = hCenterY + y * headScale;
      const wHead = smoothstep(y, -0.135, -0.075);
      row.push(head.addVertex(x * headScale, wy, z * headScale, u, v, 2, wHead, 1, 1 - wHead));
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
        const lift = 0.004 * Math.exp(-(((rr - 0.85) / 0.14) ** 2)) - 0.005 * (1 - rr * rr);
        const ex = side * (0.070 + (e + 0.016) * 0.50 + lift * 0.75) * headScale;
        const ey = hCenterY + y * headScale;
        const ez = (-0.010 - e * 0.78) * headScale;
        const eu = clamp(0.5 + side * (0.34 + rear * 0.07), 0.02, 0.98);
        const ev = 1 - clamp(scan.v(y), 0.02, 0.98);
        eRow.push(head.addVertex(ex, ey, ez, eu, ev, 2, 1, 1, 0));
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

  // ── 4. Sculpted anatomical 5-fingered hands & 5-toed bare feet (Berachos 9:5) ──
  const limbs = new MeshBuf();
  const X = [1, 0, 0];
  const Y = [0, 1, 0];
  const Z = [0, 0, 1];
  const negZ = [0, 0, -1];
  for (const side of [1, -1]) {
    const foreBone = side > 0 ? 4 : 6;
    const hx = side * shoulderX * 0.96 + side * 0.024;
    const hy = foreY - foreArmLen + 0.015;
    const hz = 0.010;
    const handSkin = () => [foreBone, 1, 0, 0];

    // Contoured palm loft (wider metacarpal knuckle bar + fuller wrist taper; ascending along +Y)
    addLoftTube(limbs, [
      ellipseRing(hx, hy - 0.072 * headScale, hz + 0.004, 0.042 * headScale, 0.018 * headScale), // knuckle bar
      ellipseRing(hx, hy - 0.040 * headScale, hz + 0.003, 0.040 * headScale, 0.021 * headScale), // palm pad
      ellipseRing(hx, hy - 0.012 * headScale, hz + 0.001, 0.032 * headScale, 0.021 * headScale), // heel of palm
      ellipseRing(hx, hy + 0.008 * headScale, hz, 0.026 * headScale, 0.020 * headScale),         // wrist into cuff
    ], 10, handSkin, 1, 1, true, true);

    // 4 distinct snug tapered fingers hanging downward with relaxed inward curl toward palm (+Z)
    const fingerSpecs = [
      // [xOff, len, baseR] — index (inner -side), middle, ring, pinky (outer +side)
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
      // Ascending from fingertip -> knuckle (so +r is +Y, outward CCW!)
      addAxisLoft(limbs, [
        { c: [fx, rootY - l, hz + 0.016 * headScale], u: X, v: negZ, ru: r0 * 0.80, rv: r0 * 0.72 },
        { c: [fx, rootY - l * 0.66, hz + 0.012 * headScale], u: X, v: negZ, ru: r0 * 0.90, rv: r0 * 0.84 },
        { c: [fx, rootY - l * 0.34, hz + 0.007 * headScale], u: X, v: negZ, ru: r0 * 0.98, rv: r0 * 0.92 },
        { c: [fx, rootY, hz + 0.004 * headScale], u: X, v: negZ, ru: r0 * 1.04, rv: r0 * 0.98 },
      ], 6, handSkin, 0.5, 0.8, true, true);
    }

    // Opposing angled thumb emerging from inner palm edge (-side) angling inward & forward (+Z)
    const tx = hx - side * 0.032 * headScale;
    const ty = hy - 0.028 * headScale;
    const tRad = 0.0105 * headScale;
    addAxisLoft(limbs, [
      { c: [tx - side * 0.024 * headScale, ty - 0.054 * headScale, hz + 0.026 * headScale], u: X, v: negZ, ru: tRad * 0.68, rv: tRad * 0.64 },
      { c: [tx - side * 0.016 * headScale, ty - 0.028 * headScale, hz + 0.016 * headScale], u: X, v: negZ, ru: tRad * 0.92, rv: tRad * 0.88 },
      { c: [tx, ty, hz + 0.006 * headScale], u: X, v: negZ, ru: tRad * 1.18, rv: tRad * 1.08 },
    ], 6, handSkin, 0.5, 0.6, true, true);

    // Sculpted bare foot (ankle malleoli -> heel -> raised arch/instep -> forefoot ball -> 5 graduated toes)
    const legBone = side > 0 ? 7 : 8;
    const fx = side * hipX;
    const footSkin = () => [legBone, 1, 0, 0];
    // Lower shin & ankle rising into garment hem (ascending along +Y)
    addLoftTube(limbs, [
      ellipseRing(fx, 0.036, -0.016, 0.036 * wScale, 0.044 * wScale),
      ellipseRing(fx, 0.072, -0.012, 0.042 * wScale, 0.042 * wScale), // malleoli ankle bulge
      ellipseRing(fx, 0.130, -0.010, 0.038 * wScale, 0.042 * wScale),
      ellipseRing(fx, legLen * 0.25, -0.006, 0.046 * wScale, 0.050 * wScale),
    ], 10, footSkin, 1, 1, true, true);

    // Heel -> arch -> forefoot ball loft along +Z (u=X, v=Y => u x v = +Z outward CCW!)
    addAxisLoft(limbs, [
      { c: [fx, 0.028, -0.055 * headScale], u: X, v: Y, ru: 0.028 * wScale, rv: 0.028 * wScale },
      { c: [fx, 0.034, -0.022 * headScale], u: X, v: Y, ru: 0.034 * wScale, rv: 0.034 * wScale },
      { c: [fx, 0.038, 0.025 * headScale], u: X, v: Y, ru: 0.036 * wScale, rv: 0.036 * wScale }, // arched instep
      { c: [fx, 0.028, 0.072 * headScale], u: X, v: Y, ru: 0.044 * wScale, rv: 0.026 * wScale }, // wide forefoot ball
      { c: [fx, 0.020, 0.106 * headScale], u: X, v: Y, ru: 0.045 * wScale, rv: 0.018 * wScale }, // toe base ridge
    ], 10, footSkin, 1, 1, true, true);

    // 5 distinct graduated bare toes extending along +Z (big toe on medial inner side -side)
    const toeSpecs = [
      // [xOff, len, r]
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
        { c: [tx0, r0 + 0.002, baseZ], u: X, v: Y, ru: r0 * 1.05, rv: r0 * 0.96 },
        { c: [tx0, r0 * 0.95 + 0.002, baseZ + l * 0.62], u: X, v: Y, ru: r0 * 0.94, rv: r0 * 0.88 },
        { c: [tx0, r0 * 0.82 + 0.002, baseZ + l], u: X, v: Y, ru: r0 * 0.72, rv: r0 * 0.68 },
      ], 6, footSkin, 0.4, 0.4, true, true);
    }
  }

  return { restWorld, armY, foreY, garment, trim, head, limbs };
}

// ---------------------------------------------------------------------------
// Texture preparation helpers
// ---------------------------------------------------------------------------
async function makeNormalPng(srcPath, strength, size = 512) {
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

async function prepareLinenAlbedo() {
  return sharp(path.join(TEX_DIR, 'tashbetz-linen.webp'))
    .resize(512, 512, { fit: 'cover' })
    .greyscale()
    .linear(0.28, 184) // Bright subtle weave (~0.88–0.98) so per-person dye tinting preserves crisp fabric texture.
    .png()
    .toBuffer();
}

function attachMesh(doc, buffer, name, meshBuf, material, skin) {
  const posArr = new Float32Array(meshBuf.pos);
  const idxArr = new Uint32Array(meshBuf.idx);
  const norArr = computeNormals(posArr, idxArr);
  const uvArr = new Float32Array(meshBuf.uv);
  const jArr = new Uint16Array(meshBuf.j);
  const wArr = new Float32Array(meshBuf.w);

  const prim = doc.createPrimitive()
    .setMode(4)
    .setMaterial(material)
    .setAttribute('POSITION', doc.createAccessor(`${name}_pos`).setType('VEC3').setArray(posArr).setBuffer(buffer))
    .setAttribute('NORMAL', doc.createAccessor(`${name}_nor`).setType('VEC3').setArray(norArr).setBuffer(buffer))
    .setAttribute('TEXCOORD_0', doc.createAccessor(`${name}_uv`).setType('VEC2').setArray(uvArr).setBuffer(buffer))
    .setAttribute('JOINTS_0', doc.createAccessor(`${name}_j0`).setType('VEC4').setArray(jArr).setBuffer(buffer))
    .setAttribute('WEIGHTS_0', doc.createAccessor(`${name}_w0`).setType('VEC4').setArray(wArr).setBuffer(buffer))
    .setIndices(doc.createAccessor(`${name}_idx`).setType('SCALAR').setArray(idxArr).setBuffer(buffer));

  const mesh = doc.createMesh(name).addPrimitive(prim);
  return doc.createNode(name).setMesh(mesh).setSkin(skin);
}

async function writeArchetype(spec, linenPng, linenNormPng, skinMicroNormPng) {
  const doc = new Document();
  doc.getRoot().getAsset().generator = 'MikdashSculptAuthor 1.0';
  const buf = doc.createBuffer();

  const faceSrc = path.join(TEX_DIR, spec.faceFile);
  let faceChain = sharp(faceSrc).resize(1024, 1024, { fit: 'cover' });
  if (spec.childTint) faceChain = faceChain.modulate({ brightness: 1.05, saturation: 0.94 });
  const facePng = await faceChain.png().toBuffer();
  const faceNormPng = await makeNormalPng(faceSrc, spec.childTint ? 1.1 : 1.5, 512);

  const faceTex = doc.createTexture('face_albedo').setMimeType('image/png').setImage(facePng);
  const faceNormTex = doc.createTexture('face_normal').setMimeType('image/png').setImage(faceNormPng);
  const linenTex = doc.createTexture('linen_albedo').setMimeType('image/png').setImage(linenPng);
  const linenNormTex = doc.createTexture('linen_normal').setMimeType('image/png').setImage(linenNormPng);

  const garmentMat = doc.createMaterial('garment_mat')
    .setBaseColorFactor([1, 1, 1, 1])
    .setBaseColorTexture(linenTex)
    .setNormalTexture(linenNormTex)
    .setNormalScale(0.55)
    .setRoughnessFactor(0.84)
    .setMetallicFactor(0)
    .setDoubleSided(false);

  const trimMat = doc.createMaterial('trim_mat')
    .setBaseColorFactor([1, 1, 1, 1])
    .setNormalTexture(linenNormTex)
    .setNormalScale(0.45)
    .setRoughnessFactor(0.72)
    .setMetallicFactor(0.04)
    .setDoubleSided(false);

  const skinMat = doc.createMaterial('skin_mat')
    .setBaseColorFactor([1, 1, 1, 1])
    .setBaseColorTexture(faceTex)
    .setNormalTexture(faceNormTex)
    .setNormalScale(0.55)
    .setRoughnessFactor(0.58)
    .setMetallicFactor(0)
    .setDoubleSided(false);

  const skinMicroNormTex = doc.createTexture('skin_micro_normal').setMimeType('image/png').setImage(skinMicroNormPng);
  const limbsMat = doc.createMaterial('skin_limbs_mat')
    .setBaseColorFactor([1, 1, 1, 1])
    .setNormalTexture(skinMicroNormTex)
    .setNormalScale(0.40)
    .setRoughnessFactor(0.58)
    .setMetallicFactor(0)
    .setDoubleSided(false);

  const built = buildArchetypeGeometry(spec);
  const { restWorld } = built;

  // 9-bone hierarchy with exact inverse bind matrices
  const boneNames = [
    'bone_pelvis', 'bone_spine', 'bone_head',
    'bone_arm_l', 'bone_forearm_l',
    'bone_arm_r', 'bone_forearm_r',
    'bone_leg_l', 'bone_leg_r',
  ];
  const parentOf = [-1, 0, 1, 1, 3, 1, 5, 0, 0];
  const joints = boneNames.map((name, i) => {
    const [wx, wy, wz] = restWorld[i];
    const p = parentOf[i];
    const [px0, py0, pz0] = p >= 0 ? restWorld[p] : [0, 0, 0];
    return doc.createNode(name).setTranslation([wx - px0, wy - py0, wz - pz0]);
  });
  for (let i = 1; i < joints.length; i++) joints[parentOf[i]].addChild(joints[i]);

  // Sockets for modular community headwear, layered hair-card beards, and handheld props
  const socketHeadwear = doc.createNode('socket_headwear').setTranslation([0, 0.076 * spec.headScale, 0]);
  const socketBeard = doc.createNode('socket_beard').setTranslation([0, 0.076 * spec.headScale, 0]);
  const socketHandR = doc.createNode('socket_hand_r').setTranslation([0, -spec.foreArmLen - 0.02, 0.05]);
  joints[2].addChild(socketHeadwear).addChild(socketBeard);
  joints[6].addChild(socketHandR);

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
    .addChild(attachMesh(doc, buf, 'head_sculpt', built.head, skinMat, skin))
    .addChild(attachMesh(doc, buf, 'hands_feet_skin', built.limbs, limbsMat, skin));

  doc.createScene('human_scene').addChild(rigRoot);

  const io = new NodeIO();
  const glb = await io.writeBinary(doc);
  const outFile = path.join(OUT_DIR, `${spec.name}.glb`);
  await fs.writeFile(outFile, glb);
  const tris = (built.garment.idx.length + built.trim.idx.length + built.head.idx.length + built.limbs.idx.length) / 3;
  console.log(`Authored ${path.relative(ROOT, outFile)}: ${glb.byteLength} bytes, ${tris} triangles`);
}

const ARCHETYPES = [
  {
    name: 'human_man_sculpt',
    faceFile: 'kohen-face-skin.webp',
    scan: faceScan(105, 385, 433, 588, 660),
    hScale: 1.0, wScale: 1.0, headScale: 1.0,
    shoulderX: 0.168, pelvisY: 0.82, spineY: 0.82, headY: 1.524,
    upperArmLen: 0.285, foreArmLen: 0.275, hipX: 0.095, legLen: 0.82, skirtBottom: 0.16,
    softFace: false,
  },
  {
    name: 'human_elder_sculpt',
    faceFile: 'face-elder-sage.webp',
    scan: faceScan(111, 386, 440, 600, 680),
    hScale: 0.97, wScale: 0.98, headScale: 1.01,
    shoulderX: 0.162, pelvisY: 0.79, spineY: 0.79, headY: 1.475,
    upperArmLen: 0.275, foreArmLen: 0.265, hipX: 0.092, legLen: 0.79, skirtBottom: 0.14,
    softFace: false,
  },
  {
    name: 'human_woman_sculpt',
    faceFile: 'face-woman-modest.webp',
    scan: faceScan(122, 356, 422, 592, 688),
    hScale: 0.93, wScale: 0.92, headScale: 0.94,
    shoulderX: 0.148, pelvisY: 0.76, spineY: 0.76, headY: 1.418,
    upperArmLen: 0.260, foreArmLen: 0.248, hipX: 0.088, legLen: 0.76, skirtBottom: 0.08,
    softFace: true,
  },
  {
    name: 'human_child_sculpt',
    faceFile: 'face-woman-modest.webp',
    childTint: true,
    scan: faceScan(122, 356, 422, 592, 688),
    hScale: 0.67, wScale: 0.76, headScale: 0.84,
    shoulderX: 0.122, pelvisY: 0.54, spineY: 0.54, headY: 0.995,
    upperArmLen: 0.185, foreArmLen: 0.175, hipX: 0.072, legLen: 0.54, skirtBottom: 0.12,
    softFace: true,
  },
];

await fs.mkdir(OUT_DIR, { recursive: true });
const linenPng = await prepareLinenAlbedo();
const linenNormPng = await makeNormalPng(path.join(TEX_DIR, 'tashbetz-linen.webp'), 1.1, 512);
const skinMicroNormPng = await makeNormalPng(path.join(TEX_DIR, 'skin-micro-detail.webp'), 0.85, 256);
for (const spec of ARCHETYPES) {
  await writeArchetype(spec, linenPng, linenNormPng, skinMicroNormPng);
}
