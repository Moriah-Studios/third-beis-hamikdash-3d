#!/usr/bin/env node
/**
 * Author modular AAA sculpted head masters, sacred Bigdei Kehunah headwear masters,
 * and repacked MakeHuman-UV Kohen / Kohen Gadol face textures via Blender 5.3 CPU Cycles
 * (strictly `scene.cycles.device = 'CPU'`, clean `session.shutdown` on exit):
 *
 *   - public/textures/mh-skin-kohen.webp        (512x512, projected from kohen-face-skin.webp)
 *   - public/textures/mh-skin-gadol.webp        (512x512, projected from kohen-gadol-face-skin.webp)
 *   - assets-src/models/human_head_male_sculpt.glb   (origin at joint-head, 8 morphs, eye_l/r pivots, headwear+beard sockets)
 *   - assets-src/models/human_head_woman_sculpt.glb  (origin at joint-head, 8 morphs, eye_l/r pivots, headwear socket only)
 *   - assets-src/models/human_head_child_sculpt.glb  (origin at joint-head, 8 morphs, eye_l/r pivots, headwear socket only)
 *   - assets-src/models/headwear_migbaat_sculpt.glb  (Shemos 28:40 — Kohen Hedyot conical wrapped white tashbetz linen)
 *   - assets-src/models/headwear_mitznefes_sculpt.glb (Shemos 28:37-39 — Kohen Gadol turban clearing Tzitz & Tefillin)
 *
 * Usage:
 *   node scripts/baku/author-aaa-sacred-heads.mjs [--oidn] [--skip-qa]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { NodeIO, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MH_DIR = process.env.MH_CC0_DIR || path.join(os.tmpdir(), 'mh-cc0');
const TEX_DIR = path.join(ROOT, 'public/textures');
const OUT_DIR = path.join(ROOT, 'assets-src/models');
/** Scratch folder of this run. `run()` makes it and removes it. */
let TMP_DIR = '';
const QA_DIR = path.join(os.tmpdir(), 'baku-sacred-heads-qa');
const SESSION = 'author-sacred-heads';
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync('/home/ml/.local/bin/ba') ? '/home/ml/.local/bin/ba' : 'ba');
const TAU = Math.PI * 2;

const { values: opts } = parseArgs({
  options: {
    oidn: { type: 'boolean', default: true },
    'skip-qa': { type: 'boolean', default: false },
  },
  strict: false,
});

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (x, a, b) => {
  const t = clamp((x - a) / (b - a || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
};
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function runBa(args, timeoutMs = 240000) {
  const out = execFileSync(BA_BIN, ['--session', SESSION, ...args], {
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
  });
  return out.trim();
}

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

/** Exact same repacked head UV map as `scripts/baku/author-aaa-humans.mjs` so all mh-skin-*.webp hot-swap seamlessly. */
function remapHeadUv([u, v]) {
  if (u >= 0.56 && v >= 0.142) {
    return [
      0.03 + clamp((v - 0.1487) / 0.6689, 0, 1) * 0.94,
      0.97 - clamp((u - 0.6412) / 0.3523, 0, 1) * 0.87,
    ];
  }
  if (u >= 0.56 && v < 0.142) {
    return [
      0.03 + clamp((u - 0.750) / 0.180, 0, 1) * 0.42,
      0.015 + clamp((v - 0.010) / 0.132, 0, 1) * 0.070,
    ];
  }
  if (u >= 0.18 && u < 0.56 && v >= 0.80) {
    return [
      0.48 + clamp((u - 0.210) / 0.340, 0, 1) * 0.32,
      0.015 + clamp((v - 0.830) / 0.150, 0, 1) * 0.070,
    ];
  }
  if (u < 0.18) {
    return [
      0.83 + clamp((u - 0.010) / 0.145, 0, 1) * 0.14,
      0.015 + clamp((v - 0.545) / 0.092, 0, 1) * 0.070,
    ];
  }
  return [0.5, 0.05];
}

function expandRanges(ranges) {
  const out = [];
  for (const r of ranges) {
    if (Array.isArray(r)) for (let i = r[0]; i <= r[1]; i++) out.push(i);
    else out.push(r);
  }
  return out;
}

function sampleBilinearRGB(buf, w, h, ch, u, vTopDown) {
  const fx = clamp(u, 0, 1) * (w - 1);
  const fy = clamp(vTopDown, 0, 1) * (h - 1);
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
  const tx = fx - x0, ty = fy - y0;
  const o00 = (y0 * w + x0) * ch, o10 = (y0 * w + x1) * ch;
  const o01 = (y1 * w + x0) * ch, o11 = (y1 * w + x1) * ch;
  const out = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    out[c] = lerp(lerp(buf[o00 + c], buf[o10 + c], tx), lerp(buf[o01 + c], buf[o11 + c], tx), ty);
  }
  return out;
}

function dilateGutter(buf, mask, S, ch, passes = 16) {
  for (let p = 0; p < passes; p++) {
    const writes = [];
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = y * S + x;
        if (mask[i]) continue;
        let cnt = 0;
        const sum = new Float64Array(ch);
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= S || ny >= S) continue;
          const ni = ny * S + nx;
          if (!mask[ni]) continue;
          for (let c = 0; c < ch; c++) sum[c] += buf[ni * ch + c];
          cnt++;
        }
        if (cnt > 0) writes.push([i, sum, cnt]);
      }
    }
    if (!writes.length) break;
    for (const [i, sum, cnt] of writes) {
      mask[i] = 1;
      for (let c = 0; c < ch; c++) buf[i * ch + c] = sum[c] / cnt;
    }
  }
}

function rasterizeHeadTriangles(S, headFaces, headUvs, origUvs, verts, vNorm, shadeFn) {
  const accum = new Float32Array(S * S * 3);
  const mask = new Uint8Array(S * S);
  const edge = (ax, ay, bx, by, px, py) => (px - ax) * (by - ay) - (py - ay) * (bx - ax);
  for (const f of headFaces) {
    const tris = f.v.length === 4 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]];
    for (const [ia, ib, ic] of tris) {
      const va = f.v[ia], vb = f.v[ib], vc = f.v[ic];
      const ta = f.t[ia], tb = f.t[ib], tc = f.t[ic];
      const ua = headUvs[ta], ub = headUvs[tb], uc = headUvs[tc];
      const oa = origUvs[ta], ob = origUvs[tb], oc = origUvs[tc];
      const ax = ua[0] * (S - 1), ay = (1 - ua[1]) * (S - 1);
      const bx = ub[0] * (S - 1), by = (1 - ub[1]) * (S - 1);
      const cx = uc[0] * (S - 1), cy = (1 - uc[1]) * (S - 1);
      const area = edge(ax, ay, bx, by, cx, cy);
      if (Math.abs(area) < 1e-4) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx)) - 1);
      const x1 = Math.min(S - 1, Math.ceil(Math.max(ax, bx, cx)) + 1);
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)) - 1);
      const y1 = Math.min(S - 1, Math.ceil(Math.max(ay, by, cy)) + 1);
      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          const w0 = edge(bx, by, cx, cy, px + 0.5, py + 0.5) / area;
          const w1 = edge(cx, cy, ax, ay, px + 0.5, py + 0.5) / area;
          const w2 = 1 - w0 - w1;
          if (w0 < -0.02 || w1 < -0.02 || w2 < -0.02) continue;
          const P = [
            verts[va][0] * w0 + verts[vb][0] * w1 + verts[vc][0] * w2,
            verts[va][1] * w0 + verts[vb][1] * w1 + verts[vc][1] * w2,
            verts[va][2] * w0 + verts[vb][2] * w1 + verts[vc][2] * w2,
          ];
          const N = norm3([
            vNorm[va][0] * w0 + vNorm[vb][0] * w1 + vNorm[vc][0] * w2,
            vNorm[va][1] * w0 + vNorm[vb][1] * w1 + vNorm[vc][1] * w2,
            vNorm[va][2] * w0 + vNorm[vb][2] * w1 + vNorm[vc][2] * w2,
          ]);
          const uOrig = oa[0] * w0 + ob[0] * w1 + oc[0] * w2;
          const vOrig = oa[1] * w0 + ob[1] * w1 + oc[1] * w2;
          const rgb = shadeFn(P, N, uOrig, vOrig);
          const idx = py * S + px;
          mask[idx] = 1;
          accum[idx * 3] = rgb[0];
          accum[idx * 3 + 1] = rgb[1];
          accum[idx * 3 + 2] = rgb[2];
        }
      }
    }
  }
  return { accum, mask };
}

function loadMakeHumanHeads() {
  const objText = fsSync.readFileSync(path.join(MH_DIR, 'base.obj'), 'utf8');
  const vg = JSON.parse(fsSync.readFileSync(path.join(MH_DIR, 'basemesh_vertex_groups.json'), 'utf8'));
  const verts = [];
  const uvs = [];
  const bodyFaces = [];
  let curGroup = '';
  for (const line of objText.split('\n')) {
    if (line.startsWith('v ')) {
      const p = line.trim().split(/\s+/);
      verts.push([+p[1] * 0.1, +p[2] * 0.1, +p[3] * 0.1]);
    } else if (line.startsWith('vt ')) {
      const p = line.trim().split(/\s+/);
      uvs.push([+p[1], +p[2]]);
    } else if (line.startsWith('g ') || line.startsWith('o ')) {
      curGroup = line.trim().slice(2).trim();
    } else if (line.startsWith('f ') && curGroup === 'body') {
      const parts = line.trim().split(/\s+/).slice(1).map((tok) => tok.split('/'));
      bodyFaces.push({ v: parts.map((x) => +x[0] - 1), t: parts.map((x) => +x[1] - 1) });
    }
  }
  const bodySet = new Set();
  for (const f of bodyFaces) for (const vi of f.v) bodySet.add(vi);
  const headUvs = uvs.map(remapHeadUv);
  const loadTarget = (file) => {
    const out = [];
    for (const line of fsSync.readFileSync(path.join(MH_DIR, file), 'utf8').split('\n')) {
      if (!line || line.startsWith('#')) continue;
      const p = line.trim().split(/\s+/);
      if (p.length >= 4) out.push([+p[0], +p[1] * 0.1, +p[2] * 0.1, +p[3] * 0.1]);
    }
    return out;
  };
  return { verts, uvs, headUvs, bodyFaces, bodySet, vg, loadTarget };
}

function applyTarget(mh, targetFile) {
  const v = mh.verts.map((p) => [p[0], p[1], p[2]]);
  for (const [i, dx, dy, dz] of mh.loadTarget(targetFile)) {
    if (i < v.length) { v[i][0] += dx; v[i][1] += dy; v[i][2] += dz; }
  }
  let minY = Infinity;
  for (const i of mh.bodySet) if (v[i][1] < minY) minY = v[i][1];
  for (let i = 0; i < v.length; i++) v[i][1] -= minY;
  const avg = (k) => {
    const idxs = expandRanges(mh.vg[k]);
    let sx = 0, sy = 0, sz = 0;
    for (const i of idxs) { sx += v[i][0]; sy += v[i][1]; sz += v[i][2]; }
    return [sx / idxs.length, sy / idxs.length, sz / idxs.length];
  };
  const bbox = (k) => {
    const idxs = expandRanges(mh.vg[k]);
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const i of idxs) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], v[i][c]); mx[c] = Math.max(mx[c], v[i][c]); }
    return { center: [(mn[0] + mx[0]) * 0.5, (mn[1] + mx[1]) * 0.5, (mn[2] + mx[2]) * 0.5], size: [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]] };
  };
  const vNorm = v.map(() => [0, 0, 0]);
  for (const f of mh.bodyFaces) {
    const e1 = sub3(v[f.v[1]], v[f.v[0]]);
    const e2 = sub3(v[f.v[2]], v[f.v[0]]);
    const n = cross3(e1, e2);
    for (const vi of f.v) { vNorm[vi][0] += n[0]; vNorm[vi][1] += n[1]; vNorm[vi][2] += n[2]; }
  }
  for (let i = 0; i < vNorm.length; i++) vNorm[i] = norm3(vNorm[i]);
  return {
    verts: v,
    vNorm,
    joints: { neck: avg('joint-neck'), head: avg('joint-head'), eyeL: bbox('helper-l-eye'), eyeR: bbox('helper-r-eye') },
  };
}

const SACRED_SKINS = [
  {
    key: 'kohen', outFile: 'mh-skin-kohen.webp', srcFile: 'kohen-face-skin.webp',
    target: 'target_male_young.target',
    cx: 512, halfIpd: 109, brow: 385, eye: 434, noseBase: 582, mouth: 678,
    cheekRGB: [198, 152, 126], hairRootRGB: [48, 36, 28],
  },
  {
    key: 'gadol', outFile: 'mh-skin-gadol.webp', srcFile: 'kohen-gadol-face-skin.webp',
    target: 'target_male_old.target',
    cx: 512, halfIpd: 113, brow: 398, eye: 445, noseBase: 602, mouth: 696,
    cheekRGB: [196, 149, 123], hairRootRGB: [110, 102, 96],
  },
];

async function bakeSacredSkins(mh) {
  const S = 1024;
  for (const spec of SACRED_SKINS) {
    const morph = applyTarget(mh, spec.target);
    const j = morph.joints;
    const collarY = j.neck[1] - 0.058;
    const headFaces = mh.bodyFaces.filter((f) => f.v.reduce((s, vi) => s + morph.verts[vi][1], 0) / f.v.length >= collarY);
    const eyeY = (j.eyeL.center[1] + j.eyeR.center[1]) * 0.5;
    const ipd = Math.max(0.045, Math.abs(j.eyeL.center[0] - j.eyeR.center[0]));
    const normScale = 0.063 / ipd;
    const scale = 0.063 / ((spec.halfIpd * 2) / 1024);
    const vCurve = curve([
      [-0.20, spec.mouth + (0.132 / scale) * 1024],
      [-0.10, spec.mouth + (0.033 / scale) * 1024],
      [-0.067, spec.mouth],
      [-0.0465, spec.noseBase],
      [0.0, spec.eye],
      [0.017, spec.brow],
      [0.05, spec.brow - (0.033 / scale) * 1024],
      [0.118, 70],
    ]);
    const { data: srcBuf, info: srcInfo } = await sharp(path.join(TEX_DIR, spec.srcFile))
      .removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const sw = srcInfo.width, sh = srcInfo.height, sch = srcInfo.channels;
    const lidL = sampleBilinearRGB(srcBuf, sw, sh, sch, (spec.cx + spec.halfIpd) / 1024, (spec.eye - 26) / 1024);
    const lidR = sampleBilinearRGB(srcBuf, sw, sh, sch, (spec.cx - spec.halfIpd) / 1024, (spec.eye - 26) / 1024);
    const lidSkin = [(lidL[0] + lidR[0]) * 0.45, (lidL[1] + lidR[1]) * 0.45, (lidL[2] + lidR[2]) * 0.45];
    const cleanU0 = (spec.cx + spec.halfIpd * 0.95) / 1024;
    const cleanV0 = ((spec.eye + spec.noseBase) * 0.52) / 1024;
    const avgClean = [0, 0, 0];
    for (let gy = -2; gy <= 2; gy++) for (let gx = -2; gx <= 2; gx++) {
      const s = sampleBilinearRGB(srcBuf, sw, sh, sch, clamp(cleanU0 + gx * 0.0075, 0.02, 0.98), clamp(cleanV0 + gy * 0.0075, 0.02, 0.98));
      avgClean[0] += s[0]; avgClean[1] += s[1]; avgClean[2] += s[2];
    }
    avgClean[0] /= 25; avgClean[1] /= 25; avgClean[2] /= 25;
    const cleanSkinSample = (P) => {
      const nHash = Math.sin(P[0] * 3173 + P[1] * 5417 + P[2] * 7919) * 43758.5453;
      const grain = ((nHash - Math.floor(nHash)) - 0.5) * 6.0;
      const ryLoc = P[1] - j.head[1];
      const upperW = smoothstep(ryLoc, -0.02, 0.06);
      const neckFade = smoothstep(-0.06 - ryLoc, 0.0, 0.08);
      return [
        clamp((avgClean[0] + grain) * lerp(1.0, 1.02, upperW) * lerp(1.0, 0.94, neckFade), 0, 255),
        clamp((avgClean[1] + grain) * lerp(1.0, 1.00, upperW) * lerp(1.0, 0.94, neckFade), 0, 255),
        clamp((avgClean[2] + grain) * lerp(1.0, 0.98, upperW) * lerp(1.0, 0.96, neckFade), 0, 255),
      ];
    };
    const scalpBase = [0, 1, 2].map((c) => lerp(spec.cheekRGB[c], spec.hairRootRGB[c], 0.22));
    const { accum, mask } = rasterizeHeadTriangles(S, headFaces, mh.headUvs, mh.uvs, morph.verts, morph.vNorm, (P, N, uOrig, vOrig) => {
      if (uOrig < 0.18) return [spec.cheekRGB[0] * 0.42, spec.cheekRGB[1] * 0.42, spec.cheekRGB[2] * 0.42];
      if ((uOrig >= 0.56 && vOrig < 0.142) || (uOrig >= 0.18 && uOrig < 0.56 && vOrig >= 0.80)) return cleanSkinSample(P);
      const rx = P[0] - j.head[0], ry = P[1] - j.head[1], rz = P[2] - j.head[2], ax = Math.abs(rx);
      const dy = (P[1] - eyeY) * normScale;
      const phi = Math.atan2(rx, rz), aPhi = Math.abs(phi);
      const uOff = Math.min((ax * normScale) / scale, 0.255);
      const srcU = clamp(spec.cx / 1024 + Math.sign(rx || phi) * uOff, 0.002, 0.998);
      let col = sampleBilinearRGB(srcBuf, sw, sh, sch, srcU, vCurve(dy) / 1024);
      const upperFactor = smoothstep(ry, -0.015, 0.005);
      const blendMask = clamp(Math.max(
        upperFactor * smoothstep(aPhi, 0.56, 0.86),
        (1 - upperFactor) * Math.max(smoothstep(aPhi, 0.95, 1.25), smoothstep(-0.068 - ry, 0.0, 0.030)),
        smoothstep(aPhi, 1.28, 1.56),
      ), 0, 1);
      if (blendMask > 0.01) {
        const cleanCol = cleanSkinSample(P);
        col = [lerp(col[0], cleanCol[0], blendMask), lerp(col[1], cleanCol[1], blendMask), lerp(col[2], cleanCol[2], blendMask)];
      }
      if (rz > 0.055 && Math.abs(P[1] - eyeY) < 0.015) {
        const eyeC = rx >= 0 ? j.eyeL.center : j.eyeR.center;
        const eDist = Math.hypot((P[0] - eyeC[0]) / 0.017, (P[1] - eyeC[1]) / 0.0095);
        if (eDist < 0.95) {
          const blend = 1 - smoothstep(eDist, 0.52, 0.95);
          const lash = (P[1] >= eyeC[1] - 0.001 && eDist >= 0.66 && eDist <= 0.94) ? lerp(1.0, 0.74, 1 - Math.abs(eDist - 0.80) / 0.14) : 1.0;
          col = [0, 1, 2].map((c) => lerp(col[c], lidSkin[c], blend) * lash);
        }
      }
      let hlDist;
      if (rz > 0.042) hlDist = ry - (0.088 - Math.pow(ax / 0.075, 2) * 0.032);
      else if (rz >= -0.015) hlDist = ry - 0.014;
      else hlDist = ry - -0.012;
      if (hlDist > -0.006 && !(ax > 0.068 && ry < 0.050 && rz > -0.022 && rz < 0.018)) {
        const hMask = smoothstep(hlDist, -0.006, 0.008);
        col = [0, 1, 2].map((c) => lerp(col[c], scalpBase[c], hMask));
      }
      if (ax > 0.065 && ry > -0.028 && ry < 0.055 && rz > -0.028 && rz < 0.024) {
        const earMask = smoothstep(ax, 0.065, 0.072) * smoothstep(ry, -0.028, -0.020) * (1 - smoothstep(ry, 0.048, 0.055)) * smoothstep(rz, -0.028, -0.020) * (1 - smoothstep(rz, 0.016, 0.024));
        const concha = 0.84 + 0.16 * clamp(dot3(N, norm3([Math.sign(rx || 1), 0, 0.35])), 0, 1);
        const earRGB = [spec.cheekRGB[0] * 0.98 * concha, spec.cheekRGB[1] * 0.91 * concha, spec.cheekRGB[2] * 0.88 * concha];
        col = [0, 1, 2].map((c) => lerp(col[c], earRGB[c], earMask));
      }
      return col;
    });
    dilateGutter(accum, mask, S, 3, 16);
    const rawU8 = Buffer.alloc(S * S * 3);
    for (let i = 0; i < S * S; i++) {
      const o = i * 3;
      for (let c = 0; c < 3; c++) rawU8[o + c] = mask[i] ? clamp(Math.round(accum[o + c]), 0, 255) : spec.cheekRGB[c];
    }
    const outWebp = path.join(TEX_DIR, spec.outFile);
    await sharp(rawU8, { raw: { width: S, height: S, channels: 3 } }).resize(512, 512, { kernel: 'lanczos3' }).webp({ quality: 86 }).toFile(outWebp);
    await sharp(outWebp).png().toFile(path.join(TMP_DIR, `mh-skin-${spec.key}.png`));
    const st = await fs.stat(outWebp);
    console.log(`   Baked ${spec.outFile} from ${spec.srcFile}: ${(st.size / 1024).toFixed(1)} kB`);
  }
}

/** Extract standalone head-only GLB (origin = joint-head [0,0,0], zero armature, 8 morphs, centered eye pivots). */
async function extractHeadMaster(srcArchName, outHeadName, includeBeardSocket) {
  const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR)).registerExtensions(ALL_EXTENSIONS);
  const doc = await io.readBinary(await fs.readFile(path.join(OUT_DIR, `${srcArchName}.glb`)));
  const root = doc.getRoot();
  const nodes = root.listNodes();
  const parentOf = new Map();
  for (const n of nodes) for (const c of n.listChildren()) parentOf.set(c, n);
  const qMul = (a, b) => [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
  const qRot = (q, v) => { const c = [-q[0],-q[1],-q[2],q[3]]; const r = qMul(qMul(q,[v[0],v[1],v[2],0]),c); return [r[0],r[1],r[2]]; };
  const worldXf = (node) => {
    const t = node.getTranslation();
    const r = node.getRotation();
    const p = parentOf.get(node);
    if (!p) return { t: [...t], r: [...r] };
    const pw = worldXf(p);
    const rt = qRot(pw.r, t);
    return { t: [pw.t[0] + rt[0], pw.t[1] + rt[1], pw.t[2] + rt[2]], r: qMul(pw.r, r) };
  };

  const headBone = nodes.find((n) => n.getName() === 'bone_head');
  if (!headBone) throw new Error(`Missing bone_head in ${srcArchName}`);
  const headPos = worldXf(headBone).t;
  const keepNames = new Set(['head_sculpt', 'scalp_hair', `${srcArchName}_eye_l`, `${srcArchName}_eye_r`]);
  const scene = root.listScenes()[0];
  const headGroup = doc.createNode(outHeadName);
  scene.addChild(headGroup);

  for (const n of nodes) {
    const nm = n.getName();
    if (!keepNames.has(nm)) continue;
    const isEye = nm.endsWith('_eye_l') || nm.endsWith('_eye_r');
    const wx = worldXf(n);
    const newNode = doc.createNode(isEye ? (nm.endsWith('_eye_l') ? `${outHeadName}_eye_l` : `${outHeadName}_eye_r`) : nm);
    newNode.setMesh(n.getMesh());
    if (isEye) {
      newNode.setTranslation(sub3(wx.t, headPos));
      newNode.setRotation([0, 0, 0, 1]);
    } else {
      // Shift skinned head/scalp vertices from character world space to bone_head-local [0,0,0]
      for (const prim of n.getMesh().listPrimitives()) {
        const pos = prim.getAttribute('POSITION');
        const arr = pos.getArray();
        for (let i = 0; i < arr.length; i += 3) {
          arr[i] -= headPos[0];
          arr[i + 1] -= headPos[1];
          arr[i + 2] -= headPos[2];
          // Tuck lower shoulder/collar flange smoothly inside neck cylinder so it never pokes through tunic collars
          if (nm === 'head_sculpt' && arr[i + 1] < -0.092) {
            const t = clamp((-0.092 - arr[i + 1]) / 0.055, 0, 1);
            const r = Math.hypot(arr[i], arr[i + 2]);
            const maxR = lerp(0.068, 0.052, t);
            if (r > maxR) {
              const sc = maxR / r;
              arr[i] *= sc;
              arr[i + 2] *= sc;
            }
            if (arr[i + 1] < -0.145) arr[i + 1] = -0.145;
          }
        }
        pos.setArray(arr);
        prim.setAttribute('JOINTS_0', null);
        prim.setAttribute('WEIGHTS_0', null);
      }
      newNode.setTranslation([0, 0, 0]);
      newNode.setRotation([0, 0, 0, 1]);
    }
    headGroup.addChild(newNode);
  }

  // Add clean identity sockets anchored directly at joint-head [0,0,0]
  const hwSock = doc.createNode('socket_headwear');
  hwSock.setTranslation([0, 0, 0]);
  headGroup.addChild(hwSock);
  if (includeBeardSocket) {
    const bdSock = doc.createNode('socket_beard');
    bdSock.setTranslation([0, 0, 0]);
    headGroup.addChild(bdSock);
  }

  // Detach original armature & body nodes so prune removes them cleanly
  for (const child of [...scene.listChildren()]) {
    if (child !== headGroup) scene.removeChild(child);
  }
  await doc.transform(prune({ keepLeaves: true, keepExtras: true, keepAttributes: false, keepSolidTextures: false }));

  const outPath = path.join(OUT_DIR, `${outHeadName}.glb`);
  const bin = await io.writeBinary(doc);
  await fs.writeFile(outPath, bin);
  const headMesh = doc.getRoot().listMeshes().find((m) => m.getName() === 'head_sculpt_mesh');
  console.log(`   Extracted ${outHeadName}.glb: ${(bin.length / 1024).toFixed(1)} kB (morphs=${headMesh?.getExtras()?.targetNames?.length ?? 0})`);
}

function writeProcObj(filePath, mesh) {
  const lines = ['# Procedural sacred headwear OBJ'];
  for (const v of mesh.verts) lines.push(`v ${v[0].toFixed(5)} ${v[1].toFixed(5)} ${v[2].toFixed(5)}`);
  for (const uv of mesh.uvs) lines.push(`vt ${uv[0].toFixed(5)} ${uv[1].toFixed(5)}`);
  for (const f of mesh.faces) lines.push('f ' + f.v.map((vi, k) => `${vi + 1}/${f.t[k] + 1}`).join(' '));
  fsSync.writeFileSync(filePath, lines.join('\n') + '\n');
}

function addRingLoft(mesh, rings, segs, optsLoft = {}) {
  const { capStart = false, capEnd = false, uScale = 1, vScale = 1 } = optsLoft;
  const ringIds = [];
  let accumV = 0;
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    if (i > 0) accumV += dist3(r.c, rings[i - 1].c) * vScale;
    const row = [];
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * TAU;
      const fold = (r.foldAmp || 0) * Math.sin(a * (r.foldFreq || 12) + (r.phase || 0));
      const p = [
        r.c[0] + Math.cos(a) * (r.rx + fold),
        r.c[1] + (r.dy ? r.dy(a) : 0),
        r.c[2] + Math.sin(a) * (r.rz + fold),
      ];
      const id = mesh.verts.length;
      mesh.verts.push(p);
      mesh.uvs.push([(j / segs) * uScale, accumV]);
      row.push(id);
    }
    const fp = mesh.verts[row[0]];
    const seamId = mesh.verts.length;
    mesh.verts.push([...fp]);
    mesh.uvs.push([uScale, accumV]);
    row.push(seamId);
    ringIds.push(row);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const a = ringIds[i][j], b = ringIds[i][j + 1], c = ringIds[i + 1][j + 1], d = ringIds[i + 1][j];
      mesh.faces.push({ v: [a, d, c, b], t: [a, d, c, b] });
    }
  }
  if (capStart) {
    const r0 = rings[0];
    const cid = mesh.verts.length;
    mesh.verts.push([...r0.c]);
    mesh.uvs.push([0.5 * uScale, 0]);
    for (let j = 0; j < segs; j++) mesh.faces.push({ v: [cid, ringIds[0][j], ringIds[0][j + 1]], t: [cid, ringIds[0][j], ringIds[0][j + 1]] });
  }
  if (capEnd) {
    const rN = rings[rings.length - 1];
    const cid = mesh.verts.length;
    mesh.verts.push([...rN.c]);
    mesh.uvs.push([0.5 * uScale, accumV]);
    for (let j = 0; j < segs; j++) mesh.faces.push({ v: [cid, ringIds[rings.length - 1][j + 1], ringIds[rings.length - 1][j]], t: [cid, ringIds[rings.length - 1][j + 1], ringIds[rings.length - 1][j]] });
  }
}

/** Author authentic Migba'at (Kohen Hedyot) & Mitznefes (Kohen Gadol) OBJs at joint-head [0,0,0]. */
function buildSacredHeadwearObjs() {
  // 1) Migba'at (Shemos 28:40; Rashi & Rambam Klei HaMikdash 8:19): tall soft conical wrapped white linen cap
  const mig = { verts: [], uvs: [], faces: [] };
  const migDy = (a) => 0.008 * Math.sin(a) - 0.010 * Math.max(0, -Math.sin(a)); // front 0.078m, temples 0.070m, nape 0.060m
  addRingLoft(mig, [
    { c: [0, 0.070, 0.007], rx: 0.078, rz: 0.104, dy: migDy },
    { c: [0, 0.100, 0.006], rx: 0.085, rz: 0.109, dy: (a) => migDy(a) * 0.7 },
    { c: [0, 0.134, 0.003], rx: 0.082, rz: 0.104, dy: (a) => migDy(a) * 0.4 },
    { c: [0, 0.172, 0.000], rx: 0.068, rz: 0.086 },
    { c: [0, 0.204, -0.002], rx: 0.044, rz: 0.056 },
    { c: [0, 0.218, -0.003], rx: 0.018, rz: 0.022 },
  ], 48, { capEnd: true, uScale: 3.0, vScale: 4.0 });
  const migBands = [
    { y: 0.082, rx: 0.088, rz: 0.112, h: 0.014, tilt: 0.08, ph: 0.1 },
    { y: 0.102, rx: 0.094, rz: 0.118, h: 0.015, tilt: -0.07, ph: 0.9 },
    { y: 0.123, rx: 0.094, rz: 0.118, h: 0.015, tilt: 0.07, ph: 1.7 },
    { y: 0.144, rx: 0.088, rz: 0.111, h: 0.014, tilt: -0.06, ph: 2.5 },
    { y: 0.165, rx: 0.078, rz: 0.098, h: 0.013, tilt: 0.06, ph: 3.2 },
    { y: 0.185, rx: 0.064, rz: 0.080, h: 0.012, tilt: -0.05, ph: 4.0 },
  ];
  for (let idx = 0; idx < migBands.length; idx++) {
    const bs = migBands[idx];
    const bDy = (a) => Math.cos(a) * bs.tilt * 0.085 + migDy(a) * Math.max(0.15, 0.8 - idx * 0.14);
    const botRx = idx === 0 ? 0.078 : bs.rx - 0.010;
    const botRz = idx === 0 ? 0.103 : bs.rz - 0.010;
    addRingLoft(mig, [
      { c: [0, bs.y - bs.h, 0.005], rx: botRx, rz: botRz, dy: bDy },
      { c: [0, bs.y - bs.h * 0.72, 0.005], rx: bs.rx, rz: bs.rz, dy: bDy, foldAmp: 0.0014, foldFreq: 16, phase: bs.ph },
      { c: [0, bs.y + bs.h * 0.72, 0.005], rx: bs.rx, rz: bs.rz, dy: bDy, foldAmp: 0.0016, foldFreq: 14, phase: bs.ph + 0.6 },
      { c: [0, bs.y + bs.h, 0.005], rx: bs.rx - 0.010, rz: bs.rz - 0.010, dy: bDy },
    ], 48, { uScale: 3.5, vScale: 2.8 });
  }
  writeProcObj(path.join(TMP_DIR, 'hw_migbaat.obj'), mig);

  // 2) Mitznefes (Shemos 28:37-39; Rambam Klei HaMikdash 8:19): broader rounded turban hugging
  //    temples & occiput snugly with an arched front brow opening over Tzitz (~0.068-0.108m) & Tefillin (~0.119m).
  const mit = { verts: [], uvs: [], faces: [] };
  const frontArch = (a) => Math.pow(Math.max(0, Math.sin(a)), 2.2);
  // Base sits at y=0.068 (front=0.132 m clearing Tefillin shel Rosh top 0.129 m; temples=0.068 m flush; occiput=0.052 m clearing rear nape knot).
  const mitRimDy = (a) => 0.064 * frontArch(a) - 0.016 * Math.max(0, -Math.sin(a));
  addRingLoft(mit, [
    { c: [0, 0.068, 0.000], rx: 0.078, rz: 0.103, dy: mitRimDy },
    { c: [0, 0.104, -0.001], rx: 0.095, rz: 0.116, dy: (a) => mitRimDy(a) * 0.65 },
    { c: [0, 0.142, -0.001], rx: 0.109, rz: 0.129, dy: (a) => mitRimDy(a) * 0.30 },
    { c: [0, 0.175, -0.002], rx: 0.114, rz: 0.134, dy: (a) => mitRimDy(a) * 0.10 },
    { c: [0, 0.226, -0.002], rx: 0.094, rz: 0.110 },
    { c: [0, 0.249, -0.002], rx: 0.062, rz: 0.072 },
    { c: [0, 0.262, -0.002], rx: 0.022, rz: 0.026 },
  ], 52, { capStart: true, capEnd: true, uScale: 3.2, vScale: 4.0 });
  // Seven smooth overlapping elliptical linen windings; tilt decays to 0 and inner lips tuck deep inside the dome so zero horn tips poke out.
  const mitBands = [
    { y: 0.094, rx: 0.098, rz: 0.118, h: 0.018, tilt: 0.045, ph: 0.0, archW: 0.90 },
    { y: 0.120, rx: 0.112, rz: 0.131, h: 0.019, tilt: -0.040, ph: 0.8, archW: 0.64 },
    { y: 0.146, rx: 0.119, rz: 0.138, h: 0.019, tilt: 0.035, ph: 1.6, archW: 0.40 },
    { y: 0.173, rx: 0.121, rz: 0.140, h: 0.019, tilt: -0.026, ph: 2.4, archW: 0.20 },
    { y: 0.199, rx: 0.114, rz: 0.132, h: 0.018, tilt: 0.018, ph: 3.2, archW: 0.08 },
    { y: 0.223, rx: 0.099, rz: 0.115, h: 0.016, tilt: -0.010, ph: 4.0, archW: 0.02 },
    { y: 0.244, rx: 0.074, rz: 0.086, h: 0.013, tilt: 0.0, ph: 4.8, archW: 0.0 },
  ];
  for (let idx = 0; idx < mitBands.length; idx++) {
    const bs = mitBands[idx];
    const bDy = (a) => Math.cos(a) * bs.tilt * 0.085 + mitRimDy(a) * bs.archW;
    const botRx = idx === 0 ? 0.078 : bs.rx - 0.018;
    const botRz = idx === 0 ? 0.103 : bs.rz - 0.018;
    addRingLoft(mit, [
      { c: [0, bs.y - bs.h, -0.002], rx: botRx, rz: botRz, dy: bDy },
      { c: [0, bs.y - bs.h * 0.72, -0.002], rx: bs.rx, rz: bs.rz, dy: bDy, foldAmp: 0.0016, foldFreq: 18, phase: bs.ph },
      { c: [0, bs.y + bs.h * 0.72, -0.002], rx: bs.rx, rz: bs.rz, dy: bDy, foldAmp: 0.0018, foldFreq: 16, phase: bs.ph + 0.5 },
      { c: [0, bs.y + bs.h, -0.002], rx: bs.rx - 0.018, rz: bs.rz - 0.018, dy: bDy },
    ], 52, { uScale: 3.8, vScale: 2.8 });
  }
  writeProcObj(path.join(TMP_DIR, 'hw_mitznefes.obj'), mit);
}

async function main() {
  await fs.mkdir(QA_DIR, { recursive: true });

  console.log('1) Baking mh-skin-kohen.webp & mh-skin-gadol.webp onto repacked MakeHuman UVs...');
  const mh = loadMakeHumanHeads();
  await bakeSacredSkins(mh);

  console.log('2) Extracting standalone zero-armature head GLB masters (8 morphs, centered eye pivots)...');
  await extractHeadMaster('human_man_sculpt', 'human_head_male_sculpt', true);
  await extractHeadMaster('human_woman_sculpt', 'human_head_woman_sculpt', false);
  await extractHeadMaster('human_child_sculpt', 'human_head_child_sculpt', false);

  console.log('3) Authoring Migba\'at & Mitznefes tashbetz linen headwear masters via Blender 5.3 CPU Cycles...');
  await sharp(path.join(TEX_DIR, 'tashbetz-linen.webp')).png().toFile(path.join(TMP_DIR, 'tashbetz_alb.png'));
  await sharp(path.join(TEX_DIR, 'tashbetz-linen-normal.webp')).png().toFile(path.join(TMP_DIR, 'tashbetz_nrm.png'));
  buildSacredHeadwearObjs();

  try {
    runBa(['session.reset']);
    const hwJs = path.join(TMP_DIR, 'export_sacred_hw.js');
    fsSync.writeFileSync(hwJs, `
function clearScene() {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  for (const m of Array.from(D.meshes)) D.meshes.remove(m);
  for (const mat of Array.from(D.materials)) D.materials.remove(mat);
  for (const img of Array.from(D.images)) D.images.remove(img);
}
function loadImg(p, srgb) {
  const img = D.images.load(p);
  img.colorspace_settings.name = srgb ? 'sRGB' : 'Non-Color';
  return img;
}
function makeLinenMat(name, albImg, nrmImg) {
  const mat = D.materials.new(name);
  mat.use_nodes = true;
  const nt = mat.node_tree;
  const bsdf = nt.nodes.get('Principled BSDF');
  bsdf.inputs.get('Roughness').default_value = 0.86;
  const aNode = nt.nodes.new('ShaderNodeTexImage'); aNode.image = albImg;
  const mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY';
  mix.inputs.get('Factor').default_value = 0.35;
  mix.inputs.get('B').default_value = [0.99, 0.97, 0.93, 1.0];
  nt.links.new(aNode.outputs.get('Color'), mix.inputs.get('A'));
  nt.links.new(mix.outputs.get('Result'), bsdf.inputs.get('Base Color'));
  const nNode = nt.nodes.new('ShaderNodeTexImage'); nNode.image = nrmImg;
  const nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs.get('Strength').default_value = 0.55;
  nt.links.new(nNode.outputs.get('Color'), nm.inputs.get('Color'));
  nt.links.new(nm.outputs.get('Normal'), bsdf.inputs.get('Normal'));
  return mat;
}
const dir = ${JSON.stringify(TMP_DIR)};
const out = {};
for (const [objFile, outName, matName] of [
  ['hw_migbaat.obj', 'headwear_migbaat_sculpt', 'migbaat_mat'],
  ['hw_mitznefes.obj', 'headwear_mitznefes_sculpt', 'mitznefes_mat'],
]) {
  clearScene();
  C.scene.render.engine = 'CYCLES';
  C.scene.cycles.device = 'CPU';
  C.scene.cycles.use_denoising = false;
  bpy.ops.wm.obj_import({ filepath: dir + '/' + objFile, forward_axis: 'NEGATIVE_Z', up_axis: 'Y' });
  const o = C.selected_objects[0];
  o.name = outName;
  bpy.ops.object.shade_smooth();
  const sub = o.modifiers.new('Subsurf', 'SUBSURF');
  sub.levels = 1; sub.render_levels = 1;
  C.view_layer.objects.active = o;
  bpy.ops.object.modifier_apply({ modifier: 'Subsurf' });
  const mat = makeLinenMat(matName, loadImg(dir + '/tashbetz_alb.png', true), loadImg(dir + '/tashbetz_nrm.png', false));
  o.data.materials.append(mat);
  bpy.ops.object.select_all({ action: 'DESELECT' });
  o.select_set(true);
  bpy.ops.export_scene.gltf({
    filepath: dir + '/' + outName + '.glb',
    export_format: 'GLB', use_selection: true, export_yup: true,
    export_apply: false, export_texcoords: true, export_normals: true,
    export_materials: 'EXPORT', export_image_format: 'WEBP', export_image_quality: 88,
  });
  out[outName] = o.data.vertices.length;
}
return out;
`);
    console.log('  ', runBa(['script.run', '--root', TMP_DIR, '--path', hwJs, '--timeout_ms', '180000']));
    for (const nm of ['headwear_migbaat_sculpt', 'headwear_mitznefes_sculpt']) {
      await fs.copyFile(path.join(TMP_DIR, `${nm}.glb`), path.join(OUT_DIR, `${nm}.glb`));
    }

    if (!opts['skip-qa']) {
      console.log('4) Rendering Blender Cycles OIDN QA sheet...');
      const qaJs = path.join(TMP_DIR, 'qa_sacred_heads.js');
      fsSync.writeFileSync(qaJs, `
const dir = ${JSON.stringify(TMP_DIR)};
const outDir = ${JSON.stringify(OUT_DIR)};
for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
for (const m of Array.from(D.meshes)) D.meshes.remove(m);
for (const mat of Array.from(D.materials)) D.materials.remove(mat);
for (const img of Array.from(D.images)) D.images.remove(img);
C.scene.render.engine = 'CYCLES';
C.scene.cycles.device = 'CPU';
C.scene.cycles.samples = 16;
C.scene.cycles.use_denoising = ${opts.oidn ? 'true' : 'false'};
${opts.oidn ? "C.scene.cycles.denoiser = 'OPENIMAGEDENOISE';" : ''}
C.scene.view_settings.view_transform = 'AgX';
const world = D.worlds.new('QaWorld'); world.use_nodes = true;
world.node_tree.nodes.get('Background').inputs.get('Color').default_value = [0.76, 0.80, 0.86, 1.0];
world.node_tree.nodes.get('Background').inputs.get('Strength').default_value = 0.85;
C.scene.world = world;
const sunD = D.lights.new('Sun', { type: 'SUN' }); sunD.energy = 3.0; sunD.color = [1.0, 0.94, 0.84];
const sun = D.objects.new('Sun', sunD); sun.rotation_euler = [0.80, 0.22, -0.58]; C.scene.collection.objects.link(sun);
const rimD = D.lights.new('Rim', { type: 'SUN' }); rimD.energy = 1.2; rimD.color = [0.80, 0.88, 1.0];
const rim = D.objects.new('Rim', rimD); rim.rotation_euler = [0.95, 0.10, 2.55]; C.scene.collection.objects.link(rim);

function loadGlbAt(fp, xOff) {
  const before = new Set(Array.from(D.objects));
  bpy.ops.import_scene.gltf({ filepath: fp });
  const created = Array.from(D.objects).filter((o) => !before.has(o));
  for (const o of created) if (!o.parent) o.location = [o.location[0] + xOff, o.location[1], o.location[2]];
  return created;
}
function swapSkin(objs, imgPath) {
  const img = D.images.load(imgPath); img.colorspace_settings.name = 'sRGB';
  for (const o of objs) if (o.type === 'MESH') for (const m of o.data.materials) {
    if (m && m.name.startsWith('skin_mat') && m.node_tree) {
      for (const n of m.node_tree.nodes) if (n.type === 'TEX_IMAGE' && n.image && n.image.colorspace_settings.name === 'sRGB') n.image = img;
    }
  }
}
function tintMat(objs, prefix, rgba) {
  for (const o of objs) if (o.type === 'MESH') for (const m of o.data.materials) {
    if (m && m.name.startsWith(prefix) && m.node_tree) {
      const bsdf = m.node_tree.nodes.get('Principled BSDF');
      const ci = bsdf.inputs.get('Base Color');
      if (ci.is_linked) {
        const lnk = ci.links[0]; const fn = lnk.from_node.name; const fs = lnk.from_socket.name; const bn = bsdf.name;
        m.node_tree.links.remove(lnk);
        const mix = m.node_tree.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY';
        mix.inputs.get('Factor').default_value = 1.0; mix.inputs.get('B').default_value = rgba;
        m.node_tree.links.new(m.node_tree.nodes.get(fn).outputs.get(fs), mix.inputs.get('A'));
        m.node_tree.links.new(mix.outputs.get('Result'), m.node_tree.nodes.get(bn).inputs.get('Base Color'));
      } else ci.default_value = rgba;
    }
  }
}

const cases = [
  ['Kohen Hedyot', 'human_head_male_sculpt', dir + '/mh-skin-kohen.png', 'beard_full_sculpt', [0.22, 0.14, 0.09, 1], 'headwear_migbaat_sculpt'],
  ['Kohen Gadol',  'human_head_male_sculpt', dir + '/mh-skin-gadol.png', 'beard_long_sculpt', [0.76, 0.74, 0.70, 1], 'headwear_mitznefes_sculpt'],
  ['Levi',         'human_head_male_sculpt', null,                       'beard_sephardi_sculpt', [0.16, 0.11, 0.08, 1], 'headwear_turban_sculpt'],
  ['Story Woman',  'human_head_woman_sculpt', null,                      null, null, 'headwear_tichel_sculpt'],
  ['Story Child',  'human_head_child_sculpt', null,                      null, null, null],
];
const views = [];
for (let i = 0; i < cases.length; i++) {
  const [lbl, hd, sk, bd, bCol, hw] = cases[i];
  const xOff = (i - 2.0) * 1.1;
  const hObjs = loadGlbAt(outDir + '/' + hd + '.glb', xOff);
  if (sk) swapSkin(hObjs, sk);
  if (bd) {
    const bObjs = loadGlbAt(outDir + '/' + bd + '.glb', xOff);
    tintMat(bObjs, 'beard_sculpt_mat', bCol);
  }
  if (hw) loadGlbAt(outDir + '/' + hw + '.glb', xOff);
  const zMid = lbl === 'Kohen Gadol' ? 0.07 : lbl === 'Kohen Hedyot' ? 0.06 : 0.03;
  views.push({ label: lbl + ' front', location: [xOff, -0.62, zMid + 0.02], target: [xOff, 0.0, zMid], lens: 62 });
  views.push({ label: '3/4', location: [xOff + 0.36, -0.50, zMid + 0.02], target: [xOff, 0.0, zMid], lens: 62 });
  views.push({ label: 'side', location: [xOff + 0.60, -0.02, zMid], target: [xOff, 0.0, zMid], lens: 62 });
}
await ba.render.contact_sheet({ path: dir + '/sacred-heads-sheet.png', preset: 'scene', tile_width: 300, tile_height: 300, views });
return { ok: true };
`);
      runBa(['script.run', '--root', TMP_DIR, '--path', qaJs, '--timeout_ms', '240000']);
      await fs.copyFile(path.join(TMP_DIR, 'sacred-heads-sheet.png'), path.join(QA_DIR, 'sacred-heads-sheet.png'));
      console.log(`   Saved QA sheet: ${path.join(QA_DIR, 'sacred-heads-sheet.png')}`);
    }
  } finally {
    try { runBa(['session.shutdown']); } catch { /* ignore */ }
  }
}

async function run() {
  TMP_DIR = fsSync.mkdtempSync(path.join(os.tmpdir(), 'mikdash-baku-'));
  try {
    await main();
  } finally {
    fsSync.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
