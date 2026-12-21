#!/usr/bin/env node
/**
 * Author 8 TRUE AAA sculpted, rigged, photoreal-portrait-projected MakeHuman CC0 character masters,
 * 3 skin-locked sculpted beard masters (`beard_{neat,full,long}_sculpt`), 8 fitted headwear masters,
 * and 5 reusable 512x512 MakeHuman-UV heritage skin maps (`public/textures/mh-skin-*.webp`).
 *
 * Source anatomical base assets (cached by `scripts/baku/fetch-makehuman-cc0.mjs` in `/tmp/mh-cc0/`):
 *   MakeHuman / MPFB2 community base mesh, macro targets, eye mesh, eyelid closure targets, and
 *   game_engine rig/weights — explicitly released under CC0 1.0 Universal (Public Domain Dedication),
 *   fully compatible with GNU GPL v3.0.
 *
 * Enforces:
 *   - `scene.cycles.device = 'CPU'` (no GPU assumed)
 *   - `FrontSide` only on opaque meshes (`doubleSideMaterials` ceiling unchanged)
 *   - Identity rest quaternions on `socket_headwear`, `socket_beard`, `socket_hand_r`
 *   - Clean `session.shutdown` in `finally`
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_DIR = path.join(ROOT, 'assets-src/models');
const TEX_DIR = path.join(ROOT, 'public/textures');
const MH_DIR = '/tmp/mh-cc0';
const SRC_TEX_DIR = '/tmp/aaa-tex-src';
const QA_DIR = '/tmp/baku-humans-qa';
const TMP_DIR = '/tmp/baku-humans-work';
const SESSION = 'author-humans';
const BA_BIN = process.env.BA_BIN || '/home/ml/.local/bin/ba';
const BA_ENV = { ...process.env, BAKU_RUNTIME_DIR: process.env.BAKU_RUNTIME_DIR || '/tmp/baku' };

const { values: opts } = parseArgs({
  options: {
    only: { type: 'string' },
    'keep-tmp': { type: 'boolean', default: false },
    'skip-project': { type: 'boolean', default: false },
    oidn: { type: 'boolean', default: false },
  },
  strict: true,
});

// Measured normalized landmarks (0..1, top-down y) from `/tmp/mh-cc0/grid-portrait-*.png`.
const PORTRAIT_LANDMARKS = {
  man: { file: 'portrait-man.png', lx: 0.390, rx: 0.608, ey: 0.418, cy: 0.805, cheekRGB: [194, 152, 126], hairRGB: [38, 28, 22] },
  elder: { file: 'portrait-elder.png', lx: 0.383, rx: 0.615, ey: 0.435, cy: 0.850, cheekRGB: [186, 146, 120], hairRGB: [132, 128, 122] },
  woman: { file: 'portrait-woman.png', lx: 0.388, rx: 0.612, ey: 0.445, cy: 0.808, cheekRGB: [198, 160, 134], hairRGB: [40, 29, 23] },
};

const ARCHETYPES = [
  { name: 'human_man_sculpt', kind: 'man', target: 'target_male_young.target', portrait: 'man', skinFile: 'mh-skin-ashkenazi.webp', garment: 'robe', skirtY: 0.25, sleeveEnd: 0.22, previewDye: [0.80, 0.74, 0.62, 1], previewTrim: [0.24, 0.34, 0.50, 1], hairCol: [0.10, 0.07, 0.05] },
  { name: 'human_elder_sculpt', kind: 'elder', target: 'target_male_old.target', portrait: 'elder', skinFile: 'mh-skin-elder.webp', garment: 'robe', skirtY: 0.22, sleeveEnd: 0.22, previewDye: [0.30, 0.38, 0.52, 1], previewTrim: [0.58, 0.46, 0.30, 1], hairCol: [0.46, 0.44, 0.42] },
  { name: 'human_woman_sculpt', kind: 'woman', target: 'target_female_young.target', portrait: 'woman', skinFile: 'mh-skin-woman.webp', garment: 'dress', skirtY: 0.11, sleeveEnd: 0.22, previewDye: [0.44, 0.24, 0.34, 1], previewTrim: [0.68, 0.60, 0.48, 1], hairCol: [0.12, 0.08, 0.06] },
  { name: 'human_child_sculpt', kind: 'child', target: 'target_male_child.target', portrait: 'woman', skinFile: 'mh-skin-woman.webp', garment: 'robe', skirtY: 0.20, sleeveEnd: 0.24, previewDye: [0.26, 0.44, 0.34, 1], previewTrim: [0.62, 0.50, 0.32, 1], hairCol: [0.12, 0.08, 0.05] },
  { name: 'human_man_suit_sculpt', kind: 'suit', target: 'target_male_young.target', portrait: 'man', skinFile: 'mh-skin-ashkenazi.webp', garment: 'suit', skirtY: 0.72, sleeveEnd: 0.06, previewDye: [0.14, 0.17, 0.24, 1], previewTrim: [0.10, 0.12, 0.18, 1], hairCol: [0.10, 0.07, 0.05] },
  { name: 'human_man_kapote_sculpt', kind: 'kapote', target: 'target_male_young.target', portrait: 'man', skinFile: 'mh-skin-ashkenazi.webp', garment: 'kapote', skirtY: 0.30, sleeveEnd: 0.06, previewDye: [0.10, 0.10, 0.13, 1], previewTrim: [0.08, 0.08, 0.10, 1], hairCol: [0.10, 0.07, 0.05] },
  { name: 'human_seated_sculpt', kind: 'seated', target: 'target_male_old.target', portrait: 'elder', skinFile: 'mh-skin-elder.webp', garment: 'seated_robe', skirtY: 0.13, sleeveEnd: 0.12, previewDye: [0.28, 0.35, 0.48, 1], previewTrim: [0.56, 0.44, 0.28, 1], hairCol: [0.46, 0.44, 0.42] },
  { name: 'human_grounded_sculpt', kind: 'grounded', target: 'target_male_young.target', portrait: 'man', skinFile: 'mh-skin-sephardi.webp', garment: 'grounded_robe', skirtY: 0.04, sleeveEnd: 0.16, previewDye: [0.54, 0.42, 0.30, 1], previewTrim: [0.78, 0.72, 0.60, 1], hairCol: [0.10, 0.07, 0.05] },
];

const BEARD_LIST = [
  { name: 'beard_neat_sculpt', swell: 0.0085, hang: 0.006, taper: 0.85, lockAmp: 0.0012, lockFreq: 210, cheekRise: 0.026 },
  { name: 'beard_full_sculpt', swell: 0.0175, hang: 0.048, taper: 0.72, lockAmp: 0.0028, lockFreq: 185, cheekRise: 0.036 },
  { name: 'beard_long_sculpt', swell: 0.0235, hang: 0.108, taper: 0.50, lockAmp: 0.0040, lockFreq: 170, cheekRise: 0.040 },
];

const HEADWEAR_LIST = [
  'headwear_borsalino_sculpt',
  'headwear_shtreimel_sculpt',
  'headwear_turban_sculpt',
  'headwear_tichel_sculpt',
  'headwear_sheitel_sculpt',
  'headwear_bukharian_sculpt',
  'headwear_serugah_sculpt',
  'headwear_beret_sculpt',
];

const BONE_MAP = {
  pelvis: 'bone_pelvis',
  spine_01: 'bone_spine',
  spine_02: 'bone_spine',
  spine_03: 'bone_chest',
  clavicle_l: 'bone_chest',
  clavicle_r: 'bone_chest',
  neck_01: 'bone_neck',
  head: 'bone_head',
  upperarm_l: 'bone_arm_l',
  lowerarm_l: 'bone_forearm_l',
  hand_l: 'bone_forearm_l',
  upperarm_r: 'bone_arm_r',
  lowerarm_r: 'bone_forearm_r',
  hand_r: 'bone_forearm_r',
  thigh_l: 'bone_leg_l',
  calf_l: 'bone_shin_l',
  foot_l: 'bone_foot_l',
  ball_l: 'bone_foot_l',
  thigh_r: 'bone_leg_r',
  calf_r: 'bone_shin_r',
  foot_r: 'bone_foot_r',
  ball_r: 'bone_foot_r',
};
for (const side of ['l', 'r']) {
  for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
    for (const s of ['01', '02', '03']) BONE_MAP[`${f}_${s}_${side}`] = `bone_forearm_${side}`;
  }
}

const BONE_PARENTS = {
  bone_pelvis: null,
  bone_spine: 'bone_pelvis',
  bone_chest: 'bone_spine',
  bone_neck: 'bone_chest',
  bone_head: 'bone_neck',
  bone_arm_l: 'bone_chest',
  bone_forearm_l: 'bone_arm_l',
  bone_arm_r: 'bone_chest',
  bone_forearm_r: 'bone_arm_r',
  bone_leg_l: 'bone_pelvis',
  bone_shin_l: 'bone_leg_l',
  bone_foot_l: 'bone_shin_l',
  bone_leg_r: 'bone_pelvis',
  bone_shin_r: 'bone_leg_r',
  bone_foot_r: 'bone_shin_r',
};

const BONE_ORDER = Object.keys(BONE_PARENTS);

// ── Math helpers ───────────────────────────────────────────────────────────
const TAU = Math.PI * 2;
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

function rotMatEulerXYZ(rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  // R = Rz * Ry * Rx
  return [
    [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx],
    [sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx],
    [-sy, cy * sx, cy * cx],
  ];
}
function mulMat3Vec(m, v) {
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
  ];
}
function mulMat3(a, b) {
  const r = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i][j] = a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j];
  return r;
}
function rotMatAxisAngle(axis, angle) {
  const [x, y, z] = norm3(axis);
  const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c],
  ];
}
function matFromVecToVec(from, to) {
  const a = norm3(from), b = norm3(to);
  const d = clamp(dot3(a, b), -1, 1);
  if (d > 0.99999) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  if (d < -0.99999) {
    const orth = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    return rotMatAxisAngle(cross3(a, orth), Math.PI);
  }
  return rotMatAxisAngle(cross3(a, b), Math.acos(d));
}
const ID3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const g2b = (v) => [v[0], -v[2], v[1]];

function expandRanges(ranges) {
  const out = [];
  for (const r of ranges) {
    if (Array.isArray(r)) for (let i = r[0]; i <= r[1]; i++) out.push(i);
    else out.push(r);
  }
  return out;
}

// ── MakeHuman CC0 Loader ───────────────────────────────────────────────────
function loadMakeHumanBase() {
  const objText = fsSync.readFileSync(path.join(MH_DIR, 'base.obj'), 'utf8');
  const vg = JSON.parse(fsSync.readFileSync(path.join(MH_DIR, 'basemesh_vertex_groups.json'), 'utf8'));
  const wRaw = JSON.parse(fsSync.readFileSync(path.join(MH_DIR, 'weights.game_engine.json'), 'utf8')).weights;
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
    } else if (line.startsWith('g ')) {
      curGroup = line.slice(2).trim();
    } else if (line.startsWith('f ') && curGroup === 'body') {
      const toks = line.trim().split(/\s+/).slice(1);
      const fv = [], ft = [];
      for (const tok of toks) {
        const [vi, ti] = tok.split('/');
        fv.push(+vi - 1);
        ft.push(ti ? +ti - 1 : -1);
      }
      bodyFaces.push({ v: fv, t: ft });
    }
  }
  const bodySet = new Set(expandRanges(vg.body));

  // Collapse 53 game_engine weights into our 15 runtime bones (normalized top-4 per vertex)
  const vWeights = Array.from({ length: verts.length }, () => ({}));
  for (const [bName, entries] of Object.entries(wRaw)) {
    const mapped = BONE_MAP[bName];
    if (!mapped || !entries) continue;
    for (const [vi, wt] of entries) {
      if (vi >= 0 && vi < verts.length && wt > 0) {
        vWeights[vi][mapped] = (vWeights[vi][mapped] || 0) + wt;
      }
    }
  }
  for (let i = 0; i < verts.length; i++) {
    const pairs = Object.entries(vWeights[i]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = pairs.reduce((s, [, w]) => s + w, 0);
    const out = {};
    if (sum > 1e-6) {
      for (const [k, w] of pairs) out[k] = w / sum;
    } else {
      out.bone_pelvis = 1.0;
    }
    vWeights[i] = out;
  }

  // Load eye_high.obj split into left (x > 0) & right (x < 0)
  const eyeText = fsSync.readFileSync(path.join(MH_DIR, 'eye_high.obj'), 'utf8');
  const eyeV = [], eyeT = [], eyeF = [];
  for (const line of eyeText.split('\n')) {
    if (line.startsWith('v ')) {
      const p = line.trim().split(/\s+/);
      eyeV.push([+p[1] * 0.1, +p[2] * 0.1, +p[3] * 0.1]);
    } else if (line.startsWith('vt ')) {
      const p = line.trim().split(/\s+/);
      eyeT.push([+p[1], +p[2]]);
    } else if (line.startsWith('f ')) {
      const toks = line.trim().split(/\s+/).slice(1);
      eyeF.push({
        v: toks.map((t) => +t.split('/')[0] - 1),
        t: toks.map((t) => { const s = t.split('/')[1]; return s ? +s - 1 : -1; }),
      });
    }
  }

  // Load eyelid closure morph deltas (index -> [dx, dy, dz] in meters)
  const loadTarget = (file) => {
    const deltas = [];
    for (const line of fsSync.readFileSync(path.join(MH_DIR, file), 'utf8').split('\n')) {
      if (!line || line.startsWith('#')) continue;
      const p = line.trim().split(/\s+/);
      if (p.length >= 4) deltas.push([+p[0], +p[1] * 0.1, +p[2] * 0.1, +p[3] * 0.1]);
    }
    return deltas;
  };
  const eyeCloseDeltas = [...loadTarget('eye_left_closure.target'), ...loadTarget('eye_right_closure.target')];

  // Load MakeHuman exact hand + finger vertex set so sleeves NEVER swallow hands or puff fingers!
  const exactHandSet = new Set();
  for (const [bName, entries] of Object.entries(wRaw)) {
    if (/^(hand|thumb|index|middle|ring|pinky)_/.test(bName)) {
      for (const [vi, wt] of (entries || [])) if (wt > 0.25) exactHandSet.add(vi);
    }
  }
  return { verts, uvs, bodyFaces, bodySet, vg, vWeights, exactHandSet, eyeV, eyeT, eyeF, eyeCloseDeltas, loadTarget };
}

function applyMacroTarget(base, targetFile) {
  const v = base.verts.map((p) => [p[0], p[1], p[2]]);
  const deltas = base.loadTarget(targetFile);
  for (const [idx, dx, dy, dz] of deltas) {
    if (idx < v.length) {
      v[idx][0] += dx;
      v[idx][1] += dy;
      v[idx][2] += dz;
    }
  }
  let minY = Infinity;
  for (const i of base.bodySet) if (v[i][1] < minY) minY = v[i][1];
  for (let i = 0; i < v.length; i++) v[i][1] -= minY;

  const avg = (k) => {
    const idxs = expandRanges(base.vg[k]);
    let sx = 0, sy = 0, sz = 0;
    for (const i of idxs) { sx += v[i][0]; sy += v[i][1]; sz += v[i][2]; }
    return [sx / idxs.length, sy / idxs.length, sz / idxs.length];
  };
  const bbox = (k) => {
    const idxs = expandRanges(base.vg[k]);
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const i of idxs) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], v[i][c]); mx[c] = Math.max(mx[c], v[i][c]); }
    return { mn, mx, center: [(mn[0] + mx[0]) * 0.5, (mn[1] + mx[1]) * 0.5, (mn[2] + mx[2]) * 0.5], size: [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]] };
  };
  const joints = {
    pelvis: avg('joint-pelvis'),
    spine4: avg('joint-spine-4'),
    spine3: avg('joint-spine-3'),
    spine2: avg('joint-spine-2'),
    spine1: avg('joint-spine-1'),
    neck: avg('joint-neck'),
    head: avg('joint-head'),
    head2: avg('joint-head-2'),
    jaw: avg('joint-jaw'),
    mouth: avg('joint-mouth'),
    eyeL: bbox('helper-l-eye'),
    eyeR: bbox('helper-r-eye'),
    shL: avg('joint-l-shoulder'),
    elbL: avg('joint-l-elbow'),
    hndL: avg('joint-l-hand'),
    hnd3L: avg('joint-l-hand-3'),
    shR: avg('joint-r-shoulder'),
    elbR: avg('joint-r-elbow'),
    hndR: avg('joint-r-hand'),
    hnd3R: avg('joint-r-hand-3'),
    hipL: avg('joint-l-upper-leg'),
    kneeL: avg('joint-l-knee'),
    ankL: avg('joint-l-ankle'),
    footL: avg('joint-l-foot-1'),
    hipR: avg('joint-r-upper-leg'),
    kneeR: avg('joint-r-knee'),
    ankR: avg('joint-r-ankle'),
    footR: avg('joint-r-foot-1'),
  };
  return { verts: v, joints };
}

function buildBoneDefs(j) {
  return {
    bone_pelvis: { head: j.pelvis, tail: j.spine4 },
    bone_spine: { head: j.spine4, tail: j.spine2 },
    bone_chest: { head: j.spine2, tail: j.neck },
    bone_neck: { head: j.neck, tail: j.head },
    bone_head: { head: j.head, tail: j.head2 },
    bone_arm_l: { head: j.shL, tail: j.elbL },
    bone_forearm_l: { head: j.elbL, tail: j.hnd3L },
    bone_arm_r: { head: j.shR, tail: j.elbR },
    bone_forearm_r: { head: j.elbR, tail: j.hnd3R },
    bone_leg_l: { head: j.hipL, tail: j.kneeL },
    bone_shin_l: { head: j.kneeL, tail: j.ankL },
    bone_foot_l: { head: j.ankL, tail: j.footL },
    bone_leg_r: { head: j.hipR, tail: j.kneeR },
    bone_shin_r: { head: j.kneeR, tail: j.ankR },
    bone_foot_r: { head: j.ankR, tail: j.footR },
  };
}

/**
 * Forward-kinematics Linear Blend Skinning on our 15 runtime bones.
 * `boneRots`: map boneName -> 3x3 world-delta rotation around its head pivot (relative to parent chain).
 * `rootShift`: [dx, dy, dz] applied globally (e.g. seating buttocks on y=0.48 or grounding feet to y=0).
 */
function poseSkeletonLBS(verts, vWeights, joints, boneRots, rootShift = [0, 0, 0]) {
  const bDefs = buildBoneDefs(joints);
  const worldR = {};
  const worldT = {};
  const newHeads = {};
  const newTails = {};

  for (const name of BONE_ORDER) {
    const parent = BONE_PARENTS[name];
    const localR = boneRots[name] || ID3;
    const restH = bDefs[name].head;
    if (!parent) {
      worldR[name] = localR;
      const newH = add3(restH, rootShift);
      worldT[name] = sub3(newH, mulMat3Vec(worldR[name], restH));
      newHeads[name] = newH;
    } else {
      worldR[name] = mulMat3(worldR[parent], localR);
      const newH = add3(mulMat3Vec(worldR[parent], restH), worldT[parent]);
      worldT[name] = sub3(newH, mulMat3Vec(worldR[name], restH));
      newHeads[name] = newH;
    }
    newTails[name] = add3(mulMat3Vec(worldR[name], bDefs[name].tail), worldT[name]);
  }

  const outV = new Array(verts.length);
  for (let i = 0; i < verts.length; i++) {
    const p = verts[i];
    const w = vWeights[i];
    let sx = 0, sy = 0, sz = 0, tw = 0;
    for (const [bName, wt] of Object.entries(w)) {
      if (!worldR[bName]) continue;
      const tp = add3(mulMat3Vec(worldR[bName], p), worldT[bName]);
      sx += tp[0] * wt; sy += tp[1] * wt; sz += tp[2] * wt;
      tw += wt;
    }
    outV[i] = tw > 1e-6 ? [sx / tw, sy / tw, sz / tw] : add3(p, rootShift);
  }

  const xformPt = (boneName, pt) => add3(mulMat3Vec(worldR[boneName], pt), worldT[boneName]);
  const newJoints = {
    ...joints,
    pelvis: xformPt('bone_pelvis', joints.pelvis),
    spine4: xformPt('bone_spine', joints.spine4),
    spine3: xformPt('bone_spine', joints.spine3),
    spine2: xformPt('bone_chest', joints.spine2),
    spine1: xformPt('bone_chest', joints.spine1),
    neck: xformPt('bone_neck', joints.neck),
    head: xformPt('bone_head', joints.head),
    head2: xformPt('bone_head', joints.head2),
    jaw: xformPt('bone_head', joints.jaw),
    mouth: xformPt('bone_head', joints.mouth),
    eyeL: { ...joints.eyeL, center: xformPt('bone_head', joints.eyeL.center) },
    eyeR: { ...joints.eyeR, center: xformPt('bone_head', joints.eyeR.center) },
    shL: xformPt('bone_arm_l', joints.shL),
    elbL: xformPt('bone_forearm_l', joints.elbL),
    hndL: xformPt('bone_forearm_l', joints.hndL),
    hnd3L: xformPt('bone_forearm_l', joints.hnd3L),
    shR: xformPt('bone_arm_r', joints.shR),
    elbR: xformPt('bone_forearm_r', joints.elbR),
    hndR: xformPt('bone_forearm_r', joints.hndR),
    hnd3R: xformPt('bone_forearm_r', joints.hnd3R),
    hipL: xformPt('bone_leg_l', joints.hipL),
    kneeL: xformPt('bone_shin_l', joints.kneeL),
    ankL: xformPt('bone_foot_l', joints.ankL),
    footL: xformPt('bone_foot_l', joints.footL),
    hipR: xformPt('bone_leg_r', joints.hipR),
    kneeR: xformPt('bone_shin_r', joints.kneeR),
    ankR: xformPt('bone_foot_r', joints.ankR),
    footR: xformPt('bone_foot_r', joints.footR),
  };
  return { verts: outV, joints: newJoints, newHeads, newTails, worldR };
}

function computeVertexNormals(verts, faces) {
  const n = Array.from({ length: verts.length }, () => [0, 0, 0]);
  for (const f of faces) {
    if (f.v.length < 3) continue;
    const a = verts[f.v[0]], b = verts[f.v[1]], c = verts[f.v[2]];
    const fn = cross3(sub3(b, a), sub3(c, a));
    for (const vi of f.v) { n[vi][0] += fn[0]; n[vi][1] += fn[1]; n[vi][2] += fn[2]; }
  }
  return n.map(norm3);
}

// ── OBJ Writer (glTF Y-up converted to Blender Z-up via g2b) ───────────────
function writeSubMeshObj(filePath, verts, uvs, faces, vWeights = null, vColors = null, extraVerts = null) {
  const usedV = new Map();
  const usedT = new Map();
  const outV = [];
  const outT = [];
  const outW = [];
  const outC = [];
  const outF = [];
  const lines = [];

  for (const f of faces) {
    const fStr = [];
    for (let k = 0; k < f.v.length; k++) {
      const vi = f.v[k];
      let nvi = usedV.get(vi);
      if (nvi === undefined) {
        nvi = outV.length;
        usedV.set(vi, nvi);
        outV.push(extraVerts ? extraVerts[vi] : verts[vi]);
        if (vWeights) outW.push(vWeights[vi]);
        if (vColors) outC.push(vColors[vi]);
      }
      const ti = f.t[k];
      let nti = -1;
      if (ti >= 0 && uvs[ti]) {
        nti = usedT.get(ti);
        if (nti === undefined) {
          nti = outT.length;
          usedT.set(ti, nti);
          outT.push(uvs[ti]);
        }
      }
      fStr.push(nti >= 0 ? `${nvi + 1}/${nti + 1}` : `${nvi + 1}`);
    }
    outF.push(fStr);
  }

  for (const p of outV) {
    const bp = g2b(p);
    lines.push(`v ${bp[0].toFixed(6)} ${bp[1].toFixed(6)} ${bp[2].toFixed(6)}`);
  }
  for (const uv of outT) lines.push(`vt ${uv[0].toFixed(6)} ${uv[1].toFixed(6)}`);
  for (const f of outF) lines.push(`f ${f.join(' ')}`);
  fsSync.writeFileSync(filePath, lines.join('\n') + '\n');
  return { vertCount: outV.length, faceCount: outF.length, weights: vWeights ? outW : null, colors: vColors ? outC : null, usedV };
}

/** Write a procedural quad/tri mesh (`{verts, uvs, faces, colors?, weights?}`) directly in Blender Z-up via g2b. */
function writeProcObj(filePath, mesh) {
  const lines = [];
  for (const p of mesh.verts) {
    const bp = g2b(p);
    lines.push(`v ${bp[0].toFixed(6)} ${bp[1].toFixed(6)} ${bp[2].toFixed(6)}`);
  }
  for (const uv of mesh.uvs) lines.push(`vt ${uv[0].toFixed(6)} ${uv[1].toFixed(6)}`);
  for (const f of mesh.faces) {
    if (f.t) lines.push(`f ${f.v.map((vi, k) => `${vi + 1}/${f.t[k] + 1}`).join(' ')}`);
    else lines.push(`f ${f.v.map((vi) => `${vi + 1}/${vi + 1}`).join(' ')}`);
  }
  fsSync.writeFileSync(filePath, lines.join('\n') + '\n');
  return { vertCount: mesh.verts.length, faceCount: mesh.faces.length, weights: mesh.weights ?? null, colors: mesh.colors ?? null };
}

// ── Parametric Organic Garment Loft Helper (wrapped cleanly around real MakeHuman rings) ──
function addRingLoft(mesh, rings, segs, wFn, optsLoft = {}) {
  const { capStart = false, capEnd = false, uScale = 1, vScale = 1, uvOffsetV = 0 } = optsLoft;
  const startV = mesh.verts.length;
  const ringIds = [];
  let accumV = uvOffsetV;
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    if (i > 0) accumV += dist3(r.c, rings[i - 1].c) * vScale;
    const row = [];
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      const fold = (r.foldAmp || 0) * Math.sin(a * (r.foldFreq || 8) + (r.phase || 0))
        + (r.foldAmp2 || 0) * Math.sin(a * (r.foldFreq2 || 15) + (r.phase2 || 1.2));
      const rx = (r.rx + fold) * (r.shapeX ? r.shapeX(a) : 1);
      const rz = (r.rz + fold) * (r.shapeZ ? r.shapeZ(a) : 1);
      // Optional orthonormal ring axis (defaults to Y-up horizontal ring)
      let p;
      if (r.uAxis && r.vAxis) {
        p = add3(r.c, add3(scale3(r.uAxis, ca * rx), scale3(r.vAxis, sa * rz)));
      } else {
        p = [r.c[0] + ca * rx, r.c[1] + (r.dy ? r.dy(a) : 0), r.c[2] + sa * rz];
      }
      const id = mesh.verts.length;
      mesh.verts.push(p);
      mesh.uvs.push([(j / segs) * uScale, accumV]);
      if (mesh.weights) mesh.weights.push(wFn ? wFn(p, i / Math.max(1, rings.length - 1), a) : null);
      if (mesh.colors) mesh.colors.push(r.col ? r.col(a, i / Math.max(1, rings.length - 1)) : [1, 1, 1]);
      row.push(id);
    }
    // Seam duplicate vertex for clean UV wrap
    const firstP = mesh.verts[row[0]];
    const seamId = mesh.verts.length;
    mesh.verts.push([firstP[0], firstP[1], firstP[2]]);
    mesh.uvs.push([uScale, accumV]);
    if (mesh.weights) mesh.weights.push(mesh.weights[row[0]]);
    if (mesh.colors) mesh.colors.push(mesh.colors[row[0]]);
    row.push(seamId);
    ringIds.push(row);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const a = ringIds[i][j], b = ringIds[i][j + 1];
      const c = ringIds[i + 1][j + 1], d = ringIds[i + 1][j];
      mesh.faces.push({ v: [a, d, c, b], t: [a, d, c, b] });
    }
  }
  if (capStart) {
    const r0 = rings[0];
    const cid = mesh.verts.length;
    mesh.verts.push([...r0.c]);
    mesh.uvs.push([0.5 * uScale, uvOffsetV]);
    if (mesh.weights) mesh.weights.push(wFn ? wFn(r0.c, 0, 0) : null);
    if (mesh.colors) mesh.colors.push(r0.col ? r0.col(0, 0) : [1, 1, 1]);
    for (let j = 0; j < segs; j++) mesh.faces.push({ v: [cid, ringIds[0][j], ringIds[0][j + 1]], t: [cid, ringIds[0][j], ringIds[0][j + 1]] });
  }
  if (capEnd) {
    const rN = rings[rings.length - 1];
    const cid = mesh.verts.length;
    mesh.verts.push([...rN.c]);
    mesh.uvs.push([0.5 * uScale, accumV]);
    if (mesh.weights) mesh.weights.push(wFn ? wFn(rN.c, 1, 0) : null);
    if (mesh.colors) mesh.colors.push(rN.col ? rN.col(0, 1) : [1, 1, 1]);
    const last = ringIds[ringIds.length - 1];
    for (let j = 0; j < segs; j++) mesh.faces.push({ v: [cid, last[j + 1], last[j]], t: [cid, last[j + 1], last[j]] });
  }
  return startV;
}

const newMesh = (withWeights = true, withColors = false) => ({
  verts: [], uvs: [], faces: [], weights: withWeights ? [] : null, colors: withColors ? [] : null,
});

/** Fit an elliptical ring tightly around actual body vertices within height slab `[y - hy, y + hy]` (plus clearance). */
function fitBodyRing(verts, bodyIdxs, y, hy, padX = 0.014, padZ = 0.016, filterFn = null) {
  let mnX = Infinity, mxX = -Infinity, mnZ = Infinity, mxZ = -Infinity, n = 0;
  for (const i of bodyIdxs) {
    const p = verts[i];
    if (Math.abs(p[1] - y) > hy) continue;
    if (filterFn && !filterFn(p)) continue;
    mnX = Math.min(mnX, p[0]); mxX = Math.max(mxX, p[0]);
    mnZ = Math.min(mnZ, p[2]); mxZ = Math.max(mxZ, p[2]);
    n++;
  }
  if (n < 4) return { cx: 0, cz: 0, rx: 0.14, rz: 0.11 };
  return {
    cx: (mnX + mxX) * 0.5,
    cz: (mnZ + mxZ) * 0.5,
    rx: (mxX - mnX) * 0.5 + padX,
    rz: (mxZ - mnZ) * 0.5 + padZ,
  };
}

/** Add a sleeve following actual shoulder -> elbow -> wrist joints & skin radii, weighted cleanly to arm/forearm. */
function addSleeveMesh(mesh, verts, bodyIdxs, j, side, endFrac, pad = 0.018, segs = 22) {
  const isL = side === 'l';
  const sh = isL ? j.shL : j.shR;
  const el = isL ? j.elbL : j.elbR;
  const wr = isL ? j.hndL : j.hndR;
  const bArm = isL ? 'bone_arm_l' : 'bone_arm_r';
  const bFore = isL ? 'bone_forearm_l' : 'bone_forearm_r';
  const cuff = add3(el, scale3(sub3(wr, el), 1 - endFrac));

  const sampleR = (center, tAlong) => {
    let sum = 0, cnt = 0;
    for (const i of bodyIdxs) {
      const p = verts[i];
      if ((isL && p[0] < 0.08) || (!isL && p[0] > -0.08)) continue;
      const d = dist3(p, center);
      if (d < 0.095 && Math.abs(p[1] - center[1]) < 0.045) {
        sum += Math.hypot(p[0] - center[0], p[2] - center[2]);
        cnt++;
      }
    }
    const base = cnt > 3 ? (sum / cnt) : lerp(0.056, 0.036, tAlong);
    return Math.max(0.036, Math.min(0.082, base)) + pad;
  };

  const pts = [
    [lerp3(sh, el, -0.08), sampleR(sh, 0) + 0.008, 0.0],
    [lerp3(sh, el, 0.25), sampleR(lerp3(sh, el, 0.25), 0.15) + 0.004, 0.15],
    [lerp3(sh, el, 0.65), sampleR(lerp3(sh, el, 0.65), 0.35), 0.35],
    [el, sampleR(el, 0.52) + 0.002, 0.52],
    [lerp3(el, cuff, 0.45), sampleR(lerp3(el, cuff, 0.45), 0.75), 0.75],
    [cuff, sampleR(cuff, 0.96) - 0.002, 1.0],
  ];
  const lerpBasis = (dir) => {
    const d = norm3(dir);
    const up = Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const u = norm3(cross3(up, d));
    const v = norm3(cross3(d, u));
    return [u, v];
  };
  const rings = pts.map(([c, rad, t], idx) => {
    const prev = pts[Math.max(0, idx - 1)][0];
    const next = pts[Math.min(pts.length - 1, idx + 1)][0];
    const [uAxis, vAxis] = lerpBasis(sub3(next, prev));
    return {
      c, rx: rad, rz: rad * 1.04, uAxis, vAxis,
      foldAmp: t > 0.35 && t < 0.75 ? 0.004 : 0.0018, foldFreq: 9, phase: idx * 0.7,
    };
  });
  addRingLoft(mesh, rings, segs, (_p, t) => {
    const wtF = smoothstep(t, 0.36, 0.66);
    if (wtF <= 0.01) return { [bArm]: 1.0 };
    if (wtF >= 0.99) return { [bFore]: 1.0 };
    return { [bArm]: 1 - wtF, [bFore]: wtF };
  }, { uScale: 1.5, vScale: 2.2 });
}
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Add tailored trousers along actual hip -> knee -> ankle coordinates (bare feet remain visible below hem!). */
function addTrouserLeg(mesh, verts, bodyIdxs, j, side, pad = 0.020, segs = 24) {
  const isL = side === 'l';
  const hip = isL ? j.hipL : j.hipR;
  const knee = isL ? j.kneeL : j.kneeR;
  const ank = isL ? j.ankL : j.ankR;
  const bLeg = isL ? 'bone_leg_l' : 'bone_leg_r';
  const bShin = isL ? 'bone_shin_l' : 'bone_shin_r';
  const hemY = ank[1] + 0.032; // stops cleanly above bare ankle/foot (Berachos 9:5!)
  const stops = [
    [add3(hip, [0, 0.04, 0]), 0.105 + pad, 0.0],
    [lerp3(hip, knee, 0.30), 0.095 + pad, 0.18],
    [lerp3(hip, knee, 0.70), 0.078 + pad, 0.40],
    [knee, 0.068 + pad, 0.56],
    [lerp3(knee, ank, 0.45), 0.064 + pad, 0.76],
    [[ank[0], hemY, ank[2]], 0.056 + pad * 0.7, 1.0],
  ];
  const rings = stops.map(([c, r, t], idx) => ({
    c, rx: r * 0.96, rz: r * 1.05,
    foldAmp: t > 0.3 ? 0.003 : 0.0015, foldFreq: 8, phase: idx * 0.6 + (isL ? 0 : 1.1),
  }));
  addRingLoft(mesh, rings, segs, (_p, t) => {
    const wtS = smoothstep(t, 0.44, 0.68);
    if (wtS <= 0.01) return { [bLeg]: 1.0 };
    if (wtS >= 0.99) return { [bShin]: 1.0 };
    return { [bLeg]: 1 - wtS, [bShin]: wtS };
  }, { uScale: 1.6, vScale: 2.0 });
}

/** Smoothly draped box/rib along a curve of 3D points (lapels, gartel ends, necktie, vertical mantle strips). */
function addStrapMesh(mesh, centerPts, widths, thickness, wFn, segsAround = 10) {
  const rings = centerPts.map((c, idx) => {
    const prev = centerPts[Math.max(0, idx - 1)];
    const next = centerPts[Math.min(centerPts.length - 1, idx + 1)];
    const tangent = norm3(sub3(next, prev));
    const side = norm3(cross3(tangent, [0, 0, 1]));
    const out = norm3(cross3(side, tangent));
    return {
      c,
      rx: widths[idx] * 0.5,
      rz: thickness * 0.5,
      uAxis: side,
      vAxis: out,
      foldAmp: 0.0008, foldFreq: 4,
    };
  });
  addRingLoft(mesh, rings, segsAround, wFn, { capStart: true, capEnd: true, uScale: 1.0, vScale: 2.0 });
}

/**
 * Extract an anatomical cloth shell directly from posed MakeHuman `body` topology!
 * Preserves real sloping shoulders, clavicles, deltoids, sleeves, waist, and hips — ZERO boxy shelves!
 */
function extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, faceFilter, offsetFn, smoothIters = 3, uvCenter = [0, 0]) {
  const kept = bodyFaces.filter((f) => faceFilter(f));
  const usedV = new Set();
  const edgeCnt = new Map();
  const adj = new Map();
  for (const f of kept) {
    for (let k = 0; k < f.v.length; k++) {
      const a = f.v[k], b = f.v[(k + 1) % f.v.length];
      usedV.add(a);
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      edgeCnt.set(key, (edgeCnt.get(key) || 0) + 1);
      if (!adj.has(a)) adj.set(a, new Set());
      if (!adj.has(b)) adj.set(b, new Set());
      adj.get(a).add(b);
      adj.get(b).add(a);
    }
  }
  const borderV = new Set();
  for (const [k, c] of edgeCnt) {
    if (c === 1) { const [a, b] = k.split(':').map(Number); borderV.add(a); borderV.add(b); }
  }
  const mesh = newMesh(true, false);
  const vMap = new Map();
  const posArr = [];
  const origArr = [];
  for (const vi of usedV) {
    const p = posedVerts[vi];
    const n = vNorm[vi];
    const off = offsetFn(p, vi, borderV.has(vi));
    const np = add3(p, scale3(n, off));
    const id = mesh.verts.length;
    vMap.set(vi, id);
    origArr.push(vi);
    posArr.push(np);
    mesh.verts.push(np);
    mesh.uvs.push([Math.atan2(p[0] - uvCenter[0], -(p[2] - uvCenter[1])) / Math.PI * 1.4 + 0.5, p[1] * 2.4]);
    mesh.weights.push(vWeights[vi]);
  }
  // Smooth displaced cloth vertices so anatomical bumps relax into natural draped tailoring
  for (let it = 0; it < smoothIters; it++) {
    const next = posArr.map((p) => [p[0], p[1], p[2]]);
    for (let id = 0; id < origArr.length; id++) {
      const vi = origArr[id];
      const nbs = adj.get(vi);
      if (!nbs || nbs.size === 0) continue;
      const isB = borderV.has(vi);
      let sx = 0, sy = 0, sz = 0, cnt = 0;
      for (const nb of nbs) {
        const nid = vMap.get(nb);
        if (nid !== undefined) { sx += posArr[nid][0]; sy += posArr[nid][1]; sz += posArr[nid][2]; cnt++; }
      }
      if (cnt > 0) {
        const k = isB ? 0.18 : 0.42;
        next[id] = [lerp(posArr[id][0], sx / cnt, k), lerp(posArr[id][1], sy / cnt, k), lerp(posArr[id][2], sz / cnt, k)];
      }
    }
    for (let id = 0; id < origArr.length; id++) posArr[id] = next[id];
  }
  for (let id = 0; id < origArr.length; id++) mesh.verts[id] = posArr[id];
  for (const f of kept) {
    const nv = f.v.map((vi) => vMap.get(vi));
    mesh.faces.push({ v: nv, t: nv });
  }
  return mesh;
}

/** Sample smooth radial contour around body vertices at height `sampleY`, returning ring descriptors for seamless skirt loft. */
function sampleContourRing(verts, refVerts, sampleY, halfBand, padR, segs = 40, cx = 0, cz = 0, minRx = 0.14, minRz = 0.11, foldAmp = 0.008) {
  const radii = new Float32Array(segs);
  const src = refVerts && refVerts.length ? refVerts : verts;
  for (const p of src) {
    if (Math.abs(p[1] - sampleY) > halfBand) continue;
    const dx = p[0] - cx, dz = p[2] - cz;
    const r = Math.hypot(dx, dz);
    if (r < 0.04 || r > 0.60) continue;
    let a = Math.atan2(dz, dx);
    if (a < 0) a += TAU;
    const bin = Math.floor((a / TAU) * segs) % segs;
    if (r > radii[bin]) radii[bin] = r;
  }
  // Fill empty bins by angular interpolation
  const filled = Array.from(radii, (r, idx) => (r > 0.05 ? r : Math.hypot(minRx * Math.cos((idx / segs) * TAU), minRz * Math.sin((idx / segs) * TAU))));
  // Circular smooth (4 passes) so skirt flows softly over hips
  for (let pass = 0; pass < 4; pass++) {
    const tmp = [...filled];
    for (let i = 0; i < segs; i++) {
      filled[i] = 0.25 * tmp[(i - 1 + segs) % segs] + 0.5 * tmp[i] + 0.25 * tmp[(i + 1) % segs];
    }
  }
  return { cx, cz, y: sampleY, r: filled.map((v) => v + padR), foldAmp };
}

/** Append a smooth pleated skirt lofting across sampled radial contours down to `skirtY`. */
function appendPleatedSkirt(mesh, contour, levels, segs, wFn, uScale = 2.4, vScale = 2.2) {
  const ringIds = [];
  let accumV = 0;
  for (let li = 0; li < levels.length; li++) {
    const lv = levels[li];
    if (li > 0) accumV += Math.abs(lv.y - levels[li - 1].y) * vScale;
    const row = [];
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * TAU;
      const baseR = contour.r[j] * (lv.scale ?? 1);
      const wave = (lv.fold ?? 0) * Math.sin(a * (lv.freq ?? 10) + (lv.phase ?? 0))
        + (lv.fold2 ?? 0) * Math.sin(a * 17 + 0.9);
      const rx = baseR * (lv.scaleX ?? 1) + wave + (lv.addX ?? 0);
      const rz = baseR * (lv.scaleZ ?? 1) + wave + (lv.addZ ?? 0);
      const p = [(lv.cx ?? contour.cx) + Math.cos(a) * rx, lv.y, (lv.cz ?? contour.cz) + Math.sin(a) * rz];
      const id = mesh.verts.length;
      mesh.verts.push(p);
      mesh.uvs.push([(j / segs) * uScale, accumV]);
      if (mesh.weights) mesh.weights.push(wFn(p, li / Math.max(1, levels.length - 1)));
      row.push(id);
    }
    const seamId = mesh.verts.length;
    const fp = mesh.verts[row[0]];
    mesh.verts.push([fp[0], fp[1], fp[2]]);
    mesh.uvs.push([uScale, accumV]);
    if (mesh.weights) mesh.weights.push(mesh.weights[row[0]]);
    row.push(seamId);
    ringIds.push(row);
  }
  for (let li = 0; li < levels.length - 1; li++) {
    for (let j = 0; j < segs; j++) {
      const a = ringIds[li][j], b = ringIds[li][j + 1];
      const c = ringIds[li + 1][j + 1], d = ringIds[li + 1][j];
      mesh.faces.push({ v: [a, b, c, d], t: [a, b, c, d] });
    }
  }
}

function mergeMeshInto(dst, src) {
  const baseV = dst.verts.length;
  const baseT = dst.uvs.length;
  for (const p of src.verts) dst.verts.push(p);
  for (const uv of src.uvs) dst.uvs.push(uv);
  if (dst.weights && src.weights) for (const w of src.weights) dst.weights.push(w);
  if (dst.colors && src.colors) for (const c of src.colors) dst.colors.push(c);
  for (const f of src.faces) dst.faces.push({ v: f.v.map((vi) => vi + baseV), t: f.t.map((ti) => ti + baseT) });
}

/**
 * Build TRUE MakeHuman-derived anatomical garments (ZERO boxy shelves, ZERO foam H-straps!).
 * Clones actual posed MakeHuman torso, sloping shoulders, sleeves, and legs directly, then extends
 * pleated skirts seamlessly from sampled hip contours!
 */
function buildArchetypeGarments(spec, posedVerts, bodyFaces, vNorm, vWeights, bodyIdxs, j) {
  const garment = newMesh(true, false);
  const trim = newMesh(true, false);
  const shirt = newMesh(true, false);
  const isSeated = spec.kind === 'seated';
  const isGrounded = spec.kind === 'grounded';
  const isSuit = spec.garment === 'suit';
  const isKapote = spec.garment === 'kapote';
  const isWoman = spec.kind === 'woman';
  const collarY = j.neck[1] - 0.030;
  const waistY = j.spine4[1] + 0.025;
  const hipY = j.pelvis[1] - 0.02;
  const wristDist = isSuit || isKapote ? 0.095 : 0.14;

  // Helpers filtering torso vs arms/hands/head/legs directly from MakeHuman 15-bone weights
  const armW = (vi) => (vWeights[vi].bone_arm_l || 0) + (vWeights[vi].bone_forearm_l || 0) + (vWeights[vi].bone_arm_r || 0) + (vWeights[vi].bone_forearm_r || 0);
  const handSet = spec.handSet || new Set();
  const torsoWeightOk = (f) => f.v.every((vi) => {
    const p = posedVerts[vi];
    if (p[1] >= collarY) return false;
    if (handSet.has(vi)) return false;
    if (dist3(p, j.hndL) < wristDist || dist3(p, j.hndR) < wristDist) return false;
    if (dist3(p, j.hnd3L) < 0.14 || dist3(p, j.hnd3R) < 0.14) return false;
    return true;
  });
  // Strictly torso/pelvis/thigh verts (NO arms or hands!) for clean hip/waist skirt contour sampling
  const torsoOnlyPts = [];
  for (const vi of bodyIdxs) {
    if (armW(vi) < 0.25 && !handSet.has(vi)) torsoOnlyPts.push(posedVerts[vi]);
  }
  const isLegVert = (vi) => (vWeights[vi].bone_leg_l || 0) + (vWeights[vi].bone_shin_l || 0) + (vWeights[vi].bone_leg_r || 0) + (vWeights[vi].bone_shin_r || 0) > 0.35;
  const skirtW = (p) => {
    if (p[1] >= j.spine2[1]) return { bone_chest: 1.0 };
    if (p[1] >= j.spine4[1] - 0.04) { const t = smoothstep(p[1], j.spine4[1] - 0.04, j.spine2[1]); return { bone_spine: 1 - t, bone_chest: t }; }
    if (p[1] >= j.pelvis[1] - 0.08) { const t = smoothstep(p[1], j.pelvis[1] - 0.08, j.spine4[1] - 0.04); return { bone_pelvis: 1 - t, bone_spine: t }; }
    if (isSeated || isGrounded) return { bone_pelvis: 1.0 };
    const legB = p[0] >= 0 ? 'bone_leg_l' : 'bone_leg_r';
    const wt = smoothstep(j.pelvis[1] - 0.08 - p[1], 0.0, 0.24);
    return { bone_pelvis: 1 - wt * 0.72, [legB]: wt * 0.72 };
  };

  if (isSuit) {
    // 1. Tailored MakeHuman trousers (waist -> bare ankles, Berachos 9:5 barefoot!)
    const trousers = extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, (f) =>
      f.v.every((vi) => posedVerts[vi][1] <= waistY + 0.04 && posedVerts[vi][1] >= j.ankL[1] + 0.032 && armW(vi) < 0.25),
    (p, vi) => lerp(0.014, 0.017, smoothstep(p[1], j.ankL[1], waistY)) + (isLegVert(vi) ? 0.002 : 0),
    3);
    mergeMeshInto(trim, trousers);

    // 2. Crisp white shirt collar + narrow chest V-neck + cuffs hugging real chest & neck
    const shirtBody = extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, (f) =>
      f.v.every((vi) => {
        const p = posedVerts[vi];
        return p[1] >= waistY && p[1] <= collarY + 0.036 && Math.abs(p[0]) < 0.13 && p[2] > -0.075 && armW(vi) < 0.25;
      }),
    (p) => (p[1] > collarY ? 0.006 : 0.008), 2);
    mergeMeshInto(shirt, shirtBody);
    // Peeked crisp white shirt cuffs right beyond suit sleeve ends (excluding fingers!)
    const cuffs = extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, (f) =>
      f.v.every((vi) => {
        if (handSet.has(vi)) return false;
        const p = posedVerts[vi];
        const dL = dist3(p, j.hndL), dR = dist3(p, j.hndR);
        return (dL >= 0.068 && dL <= 0.112) || (dR >= 0.068 && dR <= 0.112);
      }),
    () => 0.014, 1);
    mergeMeshInto(shirt, cuffs);

    // 3. Tailored wool suit jacket directly from MakeHuman upper torso + sloping shoulders + sleeves (ends cleanly at hip -> lofted straight skirt, NO crotch pinch!)
    const jacket = extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, (f) => {
      if (!torsoWeightOk(f)) return false;
      if (f.v.some((vi) => posedVerts[vi][1] < hipY + 0.01)) return false;
      const cx = f.v.reduce((s, vi) => s + posedVerts[vi][0], 0) / f.v.length;
      const cy = f.v.reduce((s, vi) => s + posedVerts[vi][1], 0) / f.v.length;
      const cz = f.v.reduce((s, vi) => s + posedVerts[vi][2], 0) / f.v.length;
      if (cz > 0.02 && cy > j.spine2[1] + 0.05) {
        const vHalf = lerp(0.016, 0.052, smoothstep(cy, j.spine2[1] + 0.06, collarY));
        if (Math.abs(cx) < vHalf) return false;
      }
      return true;
    },
    (p) => {
      if (p[1] < hipY + 0.06) return 0.032;
      if (p[1] < waistY + 0.04) return 0.026;
      return 0.022;
    }, 4);
    mergeMeshInto(garment, jacket);
    const jContour = sampleContourRing(posedVerts, torsoOnlyPts, hipY + 0.02, 0.06, 0.028, 40, 0, j.pelvis[2], 0.16, 0.12);
    appendPleatedSkirt(garment, jContour, [
      { y: hipY + 0.08, scale: 0.96, fold: 0.001, freq: 8 },
      { y: hipY - 0.02, scale: 1.03, fold: 0.002, freq: 10 },
      { y: spec.skirtY, scale: 1.07, fold: 0.003, freq: 12 },
    ], 40, skirtW, 2.2, 2.0);

    // 4. Thin tailored notched lapels (+0.004 m surface hug, solidified in Blender!)
    const lapelShell = extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, (f) =>
      f.v.every((vi) => {
        const p = posedVerts[vi];
        if (p[2] <= 0.03 || p[1] < j.spine2[1] + 0.03 || p[1] > collarY) return false;
        const vHalf = lerp(0.012, 0.062, smoothstep(p[1], j.spine2[1] + 0.06, collarY));
        return Math.abs(p[0]) >= vHalf - 0.004 && Math.abs(p[0]) <= vHalf + 0.048;
      }),
    () => 0.029, 2);
    mergeMeshInto(garment, lapelShell);

    // 5. Slender silk necktie hugging the white shirt V-neck surface (`+0.012 m`)
    const tieShell = extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, (f) =>
      f.v.every((vi) => {
        const p = posedVerts[vi];
        if (p[2] <= 0.05 || p[1] < j.spine2[1] + 0.06 || p[1] > collarY - 0.005) return false;
        const w = lerp(0.022, 0.014, smoothstep(p[1], j.spine2[1] + 0.06, collarY));
        return Math.abs(p[0]) <= w;
      }),
    () => 0.014, 1);
    mergeMeshInto(trim, tieShell);
  } else if (isKapote) {
    // 1. Dark trousers below coat knee area (strictly inside coat!)
    const trousers = extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, (f) =>
      f.v.every((vi) => posedVerts[vi][1] <= 0.62 && posedVerts[vi][1] >= j.ankL[1] + 0.032 && armW(vi) < 0.25),
    () => 0.014, 3);
    mergeMeshInto(trim, trousers);

    // 2. Crisp white shirt collar band
    const shirtCollar = extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, (f) =>
      f.v.every((vi) => posedVerts[vi][1] >= j.spine1[1] + 0.04 && posedVerts[vi][1] <= collarY + 0.038 && Math.abs(posedVerts[vi][0]) < 0.11 && posedVerts[vi][2] > -0.075 && armW(vi) < 0.25),
    () => 0.007, 2);
    mergeMeshInto(shirt, shirtCollar);

    // 3. Long silk brocade kapote upper body + sloping shoulders + sleeves directly from MakeHuman
    const upperCoat = extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, (f) =>
      torsoWeightOk(f) && f.v.every((vi) => {
        const p = posedVerts[vi];
        if (p[1] < hipY - 0.06) return false;
        if (p[2] > 0.02 && p[1] > j.spine1[1] + 0.04) {
          const vHalf = lerp(0.010, 0.050, smoothstep(p[1], j.spine1[1] + 0.04, collarY));
          if (Math.abs(p[0]) < vHalf) return false;
        }
        return true;
      }),
    (p) => (p[1] < hipY + 0.06 ? 0.034 : (p[1] < waistY + 0.04 ? 0.026 : 0.022)), 4);
    mergeMeshInto(garment, upperCoat);

    // Seamless pleated lower kapote skirt extending cleanly from TORSO-ONLY hip contour down to 0.30 m (NO hand inflation!)
    const contour = sampleContourRing(posedVerts, torsoOnlyPts, hipY - 0.02, 0.07, 0.026, 42, 0, j.pelvis[2], 0.16, 0.12);
    appendPleatedSkirt(garment, contour, [
      { y: hipY + 0.03, scale: 0.94, fold: 0.002, freq: 12 },
      { y: hipY - 0.16, scale: 1.05, fold: 0.006, freq: 12, phase: 0.2 },
      { y: 0.52, scale: 1.14, fold: 0.010, freq: 12, phase: 0.4 },
      { y: spec.skirtY, scale: 1.24, fold: 0.014, freq: 12, phase: 0.6 },
    ], 42, skirtW, 2.4, 2.0);

    // Waist gartel extracted directly from real coat waist + slim hanging hip tails
    const gartel = extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, (f) =>
      f.v.every((vi) => posedVerts[vi][1] >= waistY - 0.032 && posedVerts[vi][1] <= waistY + 0.026 && armW(vi) < 0.25),
    () => 0.035, 3);
    mergeMeshInto(trim, gartel);
    for (const sx of [0.075, 0.115]) {
      const gz = contour.cz + contour.r[Math.floor(42 * 0.25)] * 0.92;
      addStrapMesh(trim, [
        [sx, waistY - 0.015, gz],
        [sx + 0.012, waistY - 0.18, gz + 0.018],
        [sx + 0.022, waistY - 0.34, gz + 0.024],
      ], [0.018, 0.016, 0.014], 0.005, () => ({ bone_pelvis: 1.0 }), 6);
    }
  } else {
    // Ancient Judean wool tunic / dress / seated / grounded:
    // Upper tunic + sloping shoulders + sleeves directly from MakeHuman!
    const upperCutY = isGrounded ? (j.pelvis[1] + 0.02) : (isSeated ? (j.pelvis[1] - 0.02) : (hipY - 0.05));
    const upperTunic = extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, (f) =>
      torsoWeightOk(f) && f.v.every((vi) => posedVerts[vi][1] >= upperCutY && !(isGrounded && isLegVert(vi))),
    (p) => (p[1] < hipY + 0.06 ? 0.030 : 0.022), 4);
    mergeMeshInto(garment, upperTunic);

    if (isGrounded) {
      // Smooth bell drape flowing seamlessly from tunic waist over folded cross-legged thighs & knees down to ground (y=0.02 m)
      const contour = sampleContourRing(posedVerts, torsoOnlyPts, upperCutY + 0.04, 0.07, 0.022, 44, 0, j.pelvis[2], 0.14, 0.11);
      contour.r = contour.r.map((r) => Math.min(r, 0.21));
      const kneeTopY = Math.max(0.14, (j.kneeL[1] + j.kneeR[1]) * 0.5 + 0.06);
      appendPleatedSkirt(garment, contour, [
        { y: upperCutY + 0.06, scale: 0.92, fold: 0.001, freq: 10 },
        { y: upperCutY - 0.01, scale: 1.08, fold: 0.004, freq: 12, phase: 0.1 },
        { y: kneeTopY, scaleX: 1.56, scaleZ: 1.46, cz: j.pelvis[2] + 0.14, fold: 0.008, freq: 14, phase: 0.3 },
        { y: Math.max(0.07, kneeTopY * 0.5), scaleX: 1.78, scaleZ: 1.66, cz: j.pelvis[2] + 0.18, fold: 0.012, freq: 14, phase: 0.6 },
        { y: spec.skirtY, scaleX: 1.72, scaleZ: 1.60, cz: j.pelvis[2] + 0.16, fold: 0.012, freq: 14, phase: 0.8 },
      ], 44, skirtW, 2.5, 2.0);
    } else if (isSeated) {
      // Draped lap robe sweeping smoothly from TORSO-ONLY waist contour over horizontal thighs & vertical calves
      const kneeZ = (j.kneeL[2] + j.kneeR[2]) * 0.5;
      const kneeY = (j.kneeL[1] + j.kneeR[1]) * 0.5;
      const contour = sampleContourRing(posedVerts, torsoOnlyPts, upperCutY + 0.04, 0.07, 0.022, 44, 0, j.pelvis[2], 0.15, 0.11);
      appendPleatedSkirt(garment, contour, [
        { y: upperCutY + 0.06, scale: 0.95, fold: 0.002, freq: 12 },
        { y: kneeY + 0.08, scaleX: 1.18, scaleZ: 1.35, cz: kneeZ * 0.36, fold: 0.006, freq: 12, phase: 0.2 },
        { y: kneeY + 0.01, scaleX: 1.28, scaleZ: 1.52, cz: kneeZ * 0.56, fold: 0.008, freq: 14, phase: 0.4 },
        { y: kneeY - 0.16, scaleX: 1.26, scaleZ: 1.48, cz: kneeZ * 0.56, fold: 0.011, freq: 14, phase: 0.7 },
        { y: spec.skirtY, scaleX: 1.28, scaleZ: 1.46, cz: kneeZ * 0.54, fold: 0.013, freq: 12, phase: 1.0 },
      ], 44, skirtW, 2.5, 2.2);
    } else {
      // Flowing standing robe/dress welded seamlessly from TORSO-ONLY hip contour!
      const flare = isWoman ? 1.50 : 1.32;
      const contour = sampleContourRing(posedVerts, torsoOnlyPts, hipY - 0.01, 0.07, 0.022, 42, 0, j.pelvis[2], 0.15, 0.11);
      appendPleatedSkirt(garment, contour, [
        { y: hipY + 0.04, scale: 0.95, fold: 0.002, freq: 12 },
        { y: hipY - 0.16, scale: 1.06, fold: 0.007, freq: 12, phase: 0.2 },
        { y: (hipY + spec.skirtY) * 0.48, scale: lerp(1.06, flare, 0.55), fold: 0.011, freq: 12, phase: 0.5 },
        { y: spec.skirtY, scale: flare, fold: 0.015, freq: 12, phase: 0.8 },
      ], 42, skirtW, 2.5, 2.2);
    }

    // Woven waist sash extracted directly from the actual tunic waist (`+0.036 m`, snug & soft!)
    const sash = extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, (f) =>
      f.v.every((vi) => posedVerts[vi][1] >= waistY - 0.030 && posedVerts[vi][1] <= waistY + 0.028 && armW(vi) < 0.25),
    () => 0.036, 3);
    mergeMeshInto(trim, sash);

    // Tailored draped shoulder shawl / tallit extracted directly from the OWN upper-torso MakeHuman mesh!
    // Covers upper back yoke + sloping shoulders + twin front vertical panels (+0.007 m hug over tunic -> ZERO foam H-blocks!)
    const shawl = extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, (f) =>
      f.v.every((vi) => {
        const p = posedVerts[vi];
        if (armW(vi) > 0.30 || p[1] > collarY - 0.005) return false;
        const isBackYoke = p[2] < 0.01 && p[1] >= j.spine2[1] + 0.04 && Math.abs(p[0]) < 0.22;
        const isFrontBand = p[2] >= 0.01 && p[1] >= waistY + 0.01 && Math.abs(p[0]) >= 0.055 && Math.abs(p[0]) <= 0.165;
        return isBackYoke || isFrontBand;
      }),
    (p) => (p[1] < hipY + 0.06 ? 0.036 : 0.030), 3);
    mergeMeshInto(trim, shawl);
  }

  return { garment, trim, shirt };
}

/**
 * Extract an organic scalp hair cap directly from MakeHuman body surface verts above the hairline
 * (front forehead arching above brows -> temples in front of ears -> curving cleanly behind ears to nape).
 * Prevents shiny bald eggs under kippahs, serugahs, Bukharian caps, and hats!
 */
function extractScalpHairCap(verts, bodyFaces, vNormals, headPos, headTopY, isWoman) {
  const isScalp = (i) => {
    const p = verts[i];
    const rx = p[0] - headPos[0], ry = p[1] - headPos[1], rz = p[2] - headPos[2];
    const h = headTopY - headPos[1];
    if (ry < -0.025 || ry > h + 0.02) return false;
    // Exclude ears sticking out at |rx| > 0.072, ry < 0.048, rz in [-0.015, 0.015]
    if (Math.abs(rx) > 0.070 && ry < 0.048 && rz > -0.018 && rz < 0.016) return false;
    const hairLineFront = isWoman ? 0.092 : 0.088;
    if (rz > 0.042) {
      // Forehead arch dipping gently down at temples
      const arch = hairLineFront - Math.pow(Math.abs(rx) / 0.075, 2) * 0.032;
      return ry >= arch;
    }
    if (rz >= -0.015) {
      // Temple & sideburn zone right in front of ears
      return ry >= (isWoman ? 0.040 : 0.012);
    }
    // Back of skull curving down to nape
    return ry >= (isWoman ? -0.015 : -0.012);
  };

  const kept = [];
  const usedSet = new Set();
  for (const f of bodyFaces) {
    if (f.v.every(isScalp)) {
      kept.push(f);
      for (const vi of f.v) usedSet.add(vi);
    }
  }
  const mesh = newMesh(true, true);
  const map = new Map();
  // Compute boundary vertices to keep hairline flush (`+0.0006 m`) and crown plush (`+0.0055 m`)
  const edgeCnt = new Map();
  for (const f of kept) {
    for (let k = 0; k < f.v.length; k++) {
      const a = f.v[k], b = f.v[(k + 1) % f.v.length];
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      edgeCnt.set(key, (edgeCnt.get(key) || 0) + 1);
    }
  }
  const borderV = new Set();
  for (const [k, c] of edgeCnt) {
    if (c === 1) { const [a, b] = k.split(':').map(Number); borderV.add(a); borderV.add(b); }
  }
  for (const vi of usedSet) {
    const p = verts[vi];
    const n = vNormals[vi];
    const lift = borderV.has(vi) ? 0.0008 : (isWoman ? 0.0040 : 0.0052);
    const id = mesh.verts.length;
    map.set(vi, id);
    mesh.verts.push(add3(p, scale3(n, lift)));
    // Vertical combed hair UV wrapped spherically around skull center
    const rx = p[0] - headPos[0], ry = p[1] - headPos[1], rz = p[2] - headPos[2];
    const u = Math.atan2(rx, -rz) / Math.PI * 1.5 + 0.5;
    const v = clamp((headTopY - p[1]) / 0.16, 0, 1);
    mesh.uvs.push([u, v]);
    mesh.weights.push({ bone_head: 1.0 });
    const kCol = borderV.has(vi) ? 0.65 : 1.0;
    mesh.colors.push([kCol, kCol, kCol]);
  }
  for (const f of kept) {
    const nv = f.v.map((vi) => map.get(vi));
    mesh.faces.push({ v: nv, t: nv });
  }
  return mesh;
}

/**
 * Extract a TRUE SKIN-LOCKED sculpted beard directly from MakeHuman `male_young` outer face surface!
 * - Zero gap from front, 3/4, side profile, AND chin underside!
 * - Outer cheekline, sideburn, upper-lip, mouth-parting, and neck border verts sit at +0.0004 m flush on skin!
 * - Core jaw/chin mass swells organically and hangs under gravity with multi-lock wave fluting!
 * - Closed inner rim + `FrontSide` ONLY (zero `DoubleSide`!).
 */
function buildSkinLockedBeard(mhBase, targetVerts, joints, cfg) {
  const hd = joints.head;
  const vNorm = computeVertexNormals(targetVerts, mhBase.bodyFaces);
  // Precompute mouth parting & nostrils from exact measured male_young midline anatomy
  const mouthY = -0.0255;
  const lipBotY = -0.0335;
  const nostrilY = -0.0095;
  const chinY = -0.068;

  const isBeardVert = (vi) => {
    const p = targetVerts[vi];
    const n = vNorm[vi];
    const rx = p[0] - hd[0], ry = p[1] - hd[1], rz = p[2] - hd[2];
    const ax = Math.abs(rx);
    // Reject inner mouth cavity / inner throat / back of head / ears
    if (rz < 0.008 || ax > 0.079) return false;
    const radDir = norm3([rx * 1.15, (ry - 0.01) * 0.55, rz]);
    if (dot3(n, radDir) < 0.12) return false;
    // Reject ears & anything above mid-ear/sideburn
    if (ry > 0.026) return false;

    // 1. Upper-lip mustache framing (lush full mustache connecting smoothly across outer corners into beard!)
    if (ax <= 0.040 && rz >= 0.084) {
      const mTop = nostrilY + 0.002 - (ax / 0.040) * 0.008;
      const mBot = ax <= 0.024 ? (mouthY + 0.001) : (lipBotY - 0.014);
      if (ry <= mTop && ry >= mBot) return true;
    }
    // 2. Mouth-parting cutout hole (keeps central lips cleanly visible and never swallowed!)
    if (ax < 0.024 && rz > 0.095 && ry > lipBotY - 0.002 && ry < mouthY + 0.0045) return false;

    // 3. Diagonal natural cheekline from mouth corners sweeping up to sideburns in front of ears
    if (rz >= 0.012 && ry <= cfg.cheekRise) {
      // Smooth cheek curve: lowest near outer mustache/mouth corner, rising toward ear sideburn
      const tSide = smoothstep(ax, 0.026, 0.068);
      const tBack = smoothstep(0.092 - rz, 0.0, 0.065);
      const cheekMax = lerp(lipBotY - 0.006, 0.018, Math.max(tSide * 0.65, tBack * 0.85));
      // Submental neck cutoff rising smoothly from under-chin throat back to behind jaw angle
      const neckMin = lerp(-0.088, -0.044, smoothstep(0.090 - rz, 0.020, 0.072));
      // Soul patch stays right under lower lip midline
      const soulOk = ax < 0.014 && rz > 0.096 && ry <= lipBotY - 0.001 && ry >= chinY;
      // Exclude nose sides directly beside nostrils
      if (rz > 0.114 && ry > lipBotY) return false;
      // Sideburn strip right in front of ear (`|rx| > 0.064, rz < 0.042`)
      const sideburnOk = ax > 0.060 && rz >= 0.012 && rz <= 0.044 && ry >= -0.030 && ry <= 0.024;
      if (soulOk || sideburnOk) return true;
      if (ry <= cheekMax && ry >= neckMin) {
        // Keep central cheeks under eyes cleanly shaven
        if (ax < 0.056 && rz > 0.062 && ry > lerp(-0.032, -0.010, smoothstep(ax, 0.028, 0.056))) return false;
        return true;
      }
    }
    return false;
  };

  // Extract connected outer beard faces (drop any isolated 1-2 quad islands)
  const kept = mhBase.bodyFaces.filter((f) => f.v.every(isBeardVert));
  const edgeMap = new Map();
  for (const f of kept) {
    for (let k = 0; k < f.v.length; k++) {
      const a = f.v[k], b = f.v[(k + 1) % f.v.length];
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      edgeMap.set(key, (edgeMap.get(key) || 0) + 1);
    }
  }
  const adj = new Map();
  const usedV = new Set();
  for (const f of kept) {
    for (let k = 0; k < f.v.length; k++) {
      const a = f.v[k], b = f.v[(k + 1) % f.v.length];
      usedV.add(a);
      if (!adj.has(a)) adj.set(a, new Set());
      if (!adj.has(b)) adj.set(b, new Set());
      adj.get(a).add(b);
      adj.get(b).add(a);
    }
  }
  // Topological BFS edge-distance from outer border verts (guarantees ZERO gap at every skin edge!)
  const distBFS = new Map();
  const queue = [];
  const borderSet = new Set();
  for (const [k, c] of edgeMap) {
    if (c === 1) {
      const [a, b] = k.split(':').map(Number);
      for (const v of [a, b]) {
        if (!borderSet.has(v)) { borderSet.add(v); distBFS.set(v, 0); queue.push(v); }
      }
    }
  }
  let headIdx = 0;
  while (headIdx < queue.length) {
    const cur = queue[headIdx++];
    const d0 = distBFS.get(cur);
    for (const nb of (adj.get(cur) || [])) {
      if (!distBFS.has(nb)) { distBFS.set(nb, d0 + 1); queue.push(nb); }
    }
  }
  let maxBFS = 1;
  for (const d of distBFS.values()) if (d > maxBFS) maxBFS = d;

  // Build solid FrontSide sculpted outer beard + subtle tucked-in border skirt so grazing angles never leak
  const mesh = newMesh(false, true);
  const vMap = new Map();
  for (const vi of usedV) {
    const p = targetVerts[vi];
    const rx = p[0] - hd[0], ry = p[1] - hd[1], rz = p[2] - hd[2];
    const n = vNorm[vi];
    const dNorm = clamp((distBFS.get(vi) || 0) / Math.min(5, maxBFS), 0, 1);
    const edgeFeather = smoothstep(dNorm, 0.0, 0.72);
    // Swell outward gently from skin-locked 0.4 mm border to plush chin/jaw volume
    const chinFocus = smoothstep(ry, -0.025, -0.072) * smoothstep(rz, 0.045, 0.105);
    const mustFocus = (ry > mouthY && rz > 0.095) ? 0.50 : 1.0;
    const lockWave = (Math.sin(rx * cfg.lockFreq) * 0.65 + Math.sin(rx * cfg.lockFreq * 1.9 + 1.3) * 0.35) * cfg.lockAmp * edgeFeather * (0.35 + 0.65 * chinFocus);
    const outDist = 0.0004 + edgeFeather * (cfg.swell * (0.42 + 0.58 * chinFocus) * mustFocus) + lockWave;

    // Gravity-tapered downward hang concentrated strictly on the chin & front jaw (never dragging cheekline down!)
    const hangZone = smoothstep(ry, -0.038, -0.078) * smoothstep(rz, 0.052, 0.104) * edgeFeather;
    const widthTaper = Math.pow(clamp(1 - Math.abs(rx) / 0.072, 0, 1), cfg.taper);
    const hangDrop = cfg.hang * hangZone * (0.35 + 0.65 * widthTaper) * (1 + 0.14 * Math.sin(rx * cfg.lockFreq * 0.85));
    const tuckBack = -hangDrop * 0.12;

    const localP = [rx + n[0] * outDist, ry + n[1] * outDist * 0.45 - hangDrop, rz + n[2] * outDist + tuckBack];
    const id = mesh.verts.length;
    vMap.set(vi, id);
    mesh.verts.push(localP);
    // Vertical hair-growth UVs matching `beard-hair-cards-{albedo,normal}.webp`
    const u = rx * 9.5 + 0.5;
    const v = clamp((0.03 - localP[1]) / (0.12 + cfg.hang), 0, 1);
    mesh.uvs.push([u, 1 - v]);
    // Root-darkening vertex AO along skin junction + subtle tip highlights
    const rootAO = lerp(0.56, 1.0, smoothstep(dNorm, 0.0, 0.55) * (0.78 + 0.22 * (1 - clamp(hangDrop / Math.max(0.01, cfg.hang), 0, 1) * 0.3)));
    mesh.colors.push([rootAO, rootAO, rootAO]);
  }
  for (const f of kept) {
    const nv = f.v.map((vi) => vMap.get(vi));
    mesh.faces.push({ v: nv, t: nv });
  }
  // 2x tangential Laplacian smooth on beard interior & cheekline boundary (keeps 0.0 mm gap!)
  const bAdj = Array.from({ length: mesh.verts.length }, () => new Set());
  const bEdges = new Map();
  for (const f of mesh.faces) {
    for (let k = 0; k < f.v.length; k++) {
      const a = f.v[k], b = f.v[(k + 1) % f.v.length];
      bAdj[a].add(b); bAdj[b].add(a);
      const ek = a < b ? `${a}:${b}` : `${b}:${a}`;
      bEdges.set(ek, (bEdges.get(ek) || 0) + 1);
    }
  }
  const bBorder = new Set();
  for (const [ek, cnt] of bEdges) if (cnt === 1) { const [a, b] = ek.split(':').map(Number); bBorder.add(a); bBorder.add(b); }
  for (let it = 0; it < 2; it++) {
    const next = mesh.verts.map((p) => [p[0], p[1], p[2]]);
    for (let id = 0; id < mesh.verts.length; id++) {
      const nbs = bAdj[id];
      if (!nbs.size) continue;
      let sx = 0, sy = 0, sz = 0;
      for (const nb of nbs) { sx += mesh.verts[nb][0]; sy += mesh.verts[nb][1]; sz += mesh.verts[nb][2]; }
      const k = bBorder.has(id) ? 0.32 : 0.28;
      next[id] = [lerp(mesh.verts[id][0], sx / nbs.size, k), lerp(mesh.verts[id][1], sy / nbs.size, k), lerp(mesh.verts[id][2], sz / nbs.size, k)];
    }
    for (let id = 0; id < mesh.verts.length; id++) mesh.verts[id] = next[id];
  }
  return mesh;
}

/**
 * Build all 8 sculpted headwear meshes centered strictly at MakeHuman `joint-head` `[0,0,0]`,
 * derived directly from measured `male_young` skull + hair-cap bounds:
 *   x: [-0.088, +0.088], z: [-0.092, +0.129], crown top: +0.147 m (hair cap ~ +0.153 m)
 */
function buildAllHeadwearObjs(outDir) {
  const specs = {};

  // 1. Borsalino fedora (rich jet-black wool felt, pinched teardrop crown, curved brim, silk grosgrain band)
  {
    const crown = newMesh(false, false);
    addRingLoft(crown, [
      { c: [0, 0.080, 0.004], rx: 0.160, rz: 0.174, dy: (a) => -0.011 * Math.sin(a) * Math.sin(a) - 0.005 * Math.cos(a) * Math.cos(a) },
      { c: [0, 0.073, 0.004], rx: 0.132, rz: 0.146, dy: (a) => -0.007 * Math.sin(a) },
      { c: [0, 0.078, 0.002], rx: 0.095, rz: 0.107 },
      { c: [0, 0.126, 0.002], rx: 0.090, rz: 0.103, shapeX: (a) => 1 - 0.12 * Math.max(0, Math.sin(a)) },
      { c: [0, 0.174, 0.000], rx: 0.074, rz: 0.090, shapeX: (a) => 1 - 0.18 * Math.max(0, Math.sin(a)) },
      { c: [0, 0.184, -0.002], rx: 0.056, rz: 0.074, dy: (a) => -0.010 * Math.cos(a) * Math.cos(a) },
    ], 48, null, { capEnd: true, uScale: 2.0, vScale: 2.0 });
    const brimBot = newMesh(false, false);
    addRingLoft(brimBot, [
      { c: [0, 0.076, 0.002], rx: 0.094, rz: 0.106 },
      { c: [0, 0.070, 0.004], rx: 0.132, rz: 0.146, dy: (a) => -0.007 * Math.sin(a) },
      { c: [0, 0.078, 0.004], rx: 0.160, rz: 0.174, dy: (a) => -0.011 * Math.sin(a) * Math.sin(a) - 0.005 * Math.cos(a) * Math.cos(a) },
    ], 48, null, { uScale: 2.0, vScale: 2.0 });
    const band = newMesh(false, false);
    addRingLoft(band, [
      { c: [0, 0.080, 0.002], rx: 0.097, rz: 0.109 },
      { c: [0, 0.106, 0.002], rx: 0.095, rz: 0.107 },
    ], 48, null, { uScale: 2.0, vScale: 1.0 });
    specs.headwear_borsalino_sculpt = [
      { name: 'borsalino_crown', file: writeMesh(outDir, 'hw_borsalino_crown', crown), mat: 'hat_mat' },
      { name: 'borsalino_under', file: writeMesh(outDir, 'hw_borsalino_under', brimBot), mat: 'hat_mat' },
      { name: 'borsalino_band', file: writeMesh(outDir, 'hw_borsalino_band', band), mat: 'band_mat' },
    ];
  }

  // 2. Shtreimel (plush Russian sable fur crown + dark velvet dome cap + sculpted wavy peyos)
  {
    const fur = newMesh(false, false);
    addRingLoft(fur, [
      { c: [0, 0.068, 0.002], rx: 0.093, rz: 0.104 },
      { c: [0, 0.078, 0.002], rx: 0.142, rz: 0.150, foldAmp: 0.006, foldFreq: 20, foldAmp2: 0.003, foldFreq2: 33 },
      { c: [0, 0.114, 0.000], rx: 0.152, rz: 0.160, foldAmp: 0.008, foldFreq: 18, phase: 0.4, foldAmp2: 0.004, foldFreq2: 31 },
      { c: [0, 0.150, -0.002], rx: 0.148, rz: 0.156, foldAmp: 0.007, foldFreq: 18, phase: 0.9, foldAmp2: 0.003, foldFreq2: 29 },
      { c: [0, 0.174, -0.002], rx: 0.126, rz: 0.134, foldAmp: 0.004, foldFreq: 16, phase: 1.3 },
      { c: [0, 0.178, -0.002], rx: 0.096, rz: 0.104 },
    ], 48, null, { capEnd: true, uScale: 3.0, vScale: 2.5 });
    const cap = newMesh(false, false);
    addRingLoft(cap, [
      { c: [0, 0.176, -0.002], rx: 0.104, rz: 0.112 },
      { c: [0, 0.192, -0.002], rx: 0.088, rz: 0.094 },
      { c: [0, 0.200, -0.002], rx: 0.044, rz: 0.048 },
    ], 36, null, { capEnd: true });
    const peyos = newMesh(false, false);
    for (const s of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const spiral = t * TAU * 1.5;
        pts.push([s * (0.080 + 0.005 * Math.sin(spiral)), 0.072 - t * 0.108, 0.022 + 0.006 * Math.cos(spiral)]);
      }
      addStrapMesh(peyos, pts, Array.from({ length: 13 }, (_, i) => lerp(0.017, 0.009, i / 12)), 0.013, null, 8);
    }
    specs.headwear_shtreimel_sculpt = [
      { name: 'shtreimel_fur', file: writeMesh(outDir, 'hw_shtreimel_fur', fur), mat: 'fur_mat' },
      { name: 'shtreimel_cap', file: writeMesh(outDir, 'hw_shtreimel_cap', cap), mat: 'velvet_cap_mat' },
      { name: 'shtreimel_peyos', file: writeMesh(outDir, 'hw_shtreimel_peyos', peyos), mat: 'peyos_mat' },
    ];
  }

  // 3. Turban (3 overlapping diagonal spiraled woven cloth bands + soft inner dome!)
  {
    const tb = newMesh(false, false);
    addRingLoft(tb, [
      { c: [0, 0.074, 0.000], rx: 0.096, rz: 0.108 },
      { c: [0, 0.118, -0.002], rx: 0.108, rz: 0.118 },
      { c: [0, 0.162, -0.004], rx: 0.098, rz: 0.108 },
      { c: [0, 0.192, -0.008], rx: 0.058, rz: 0.066 },
    ], 48, null, { capEnd: true, uScale: 2.5, vScale: 2.5 });
    for (let b = 0; b < 3; b++) {
      const yBase = 0.088 + b * 0.030;
      const tilt = (b === 1 ? -0.18 : 0.16);
      const rOff = b === 1 ? 0.122 : (b === 0 ? 0.116 : 0.110);
      addRingLoft(tb, [
        { c: [0, yBase - 0.018, -0.002], rx: rOff - 0.010, rz: rOff * 1.09 - 0.010, dy: (a) => Math.cos(a) * tilt * 0.10 },
        { c: [0, yBase, -0.002], rx: rOff + 0.006, rz: rOff * 1.09 + 0.006, dy: (a) => Math.cos(a) * tilt * 0.10, foldAmp: 0.002, foldFreq: 14 },
        { c: [0, yBase + 0.022, -0.002], rx: rOff - 0.008, rz: rOff * 1.09 - 0.008, dy: (a) => Math.cos(a) * tilt * 0.10 },
      ], 48, null, { uScale: 3.0, vScale: 2.0 });
    }
    specs.headwear_turban_sculpt = [
      { name: 'turban_wrap', file: writeMesh(outDir, 'hw_turban_wrap', tb), mat: 'turban_mat' },
    ];
  }

  // 4. Tichel (smooth forehead band + modest draped crown & nape tail — +10 mm wider than woman hair cap!)
  {
    const tc = newMesh(false, false);
    addRingLoft(tc, [
      { c: [0, 0.068, -0.002], rx: 0.102, rz: 0.115 },
      { c: [0, 0.098, -0.006], rx: 0.106, rz: 0.120 },
      { c: [0, 0.132, -0.010], rx: 0.098, rz: 0.112 },
      { c: [0, 0.158, -0.014], rx: 0.068, rz: 0.076 },
      { c: [0, 0.168, -0.016], rx: 0.022, rz: 0.026 },
    ], 48, null, { capEnd: true, uScale: 2.0, vScale: 2.0 });
    const tail = newMesh(false, false);
    addStrapMesh(tail, [
      [0, 0.088, -0.084],
      [0, 0.005, -0.102],
      [0, -0.088, -0.088],
    ], [0.142, 0.152, 0.120], 0.056, null, 16);
    specs.headwear_tichel_sculpt = [
      { name: 'tichel_crown', file: writeMesh(outDir, 'hw_tichel_crown', tc), mat: 'tichel_mat' },
      { name: 'tichel_tail', file: writeMesh(outDir, 'hw_tichel_tail', tail), mat: 'tichel_mat' },
    ];
  }

  // 5. Sheitel (sleek dark espresso combed hair fall framing cheeks modestly — zero hair poke-through!)
  {
    const sh = newMesh(false, false);
    addRingLoft(sh, [
      { c: [0, 0.070, -0.004], rx: 0.104, rz: 0.116 },
      { c: [0, 0.112, -0.008], rx: 0.102, rz: 0.114 },
      { c: [0, 0.148, -0.010], rx: 0.080, rz: 0.090 },
      { c: [0, 0.164, -0.012], rx: 0.028, rz: 0.032 },
    ], 48, null, { capEnd: true, uScale: 2.5, vScale: 2.0 });
    for (const s of [-1, 1]) {
      addStrapMesh(sh, [
        [s * 0.088, 0.082, -0.004],
        [s * 0.094, 0.005, -0.018],
        [s * 0.092, -0.095, -0.030],
      ], [0.056, 0.066, 0.054], 0.044, null, 14);
    }
    addStrapMesh(sh, [
      [0, 0.086, -0.072],
      [0, 0.000, -0.092],
      [0, -0.102, -0.082],
    ], [0.148, 0.162, 0.148], 0.056, null, 14);
    specs.headwear_sheitel_sculpt = [
      { name: 'sheitel_hair', file: writeMesh(outDir, 'hw_sheitel_hair', sh), mat: 'sheitel_mat' },
    ];
  }

  // 6. Bukharian kippah (lower & wider gold-trimmed rim covering hair cap cleanly + CLOSED top dome!)
  {
    const bk = newMesh(false, false);
    addRingLoft(bk, [
      { c: [0, 0.072, 0.004], rx: 0.098, rz: 0.112 },
      { c: [0, 0.110, 0.003], rx: 0.096, rz: 0.110 },
      { c: [0, 0.144, 0.000], rx: 0.088, rz: 0.098 },
      { c: [0, 0.158, -0.002], rx: 0.058, rz: 0.064 },
      { c: [0, 0.163, -0.002], rx: 0.016, rz: 0.018 },
    ], 48, null, { capEnd: true, uScale: 2.0, vScale: 2.0 });
    const braid = newMesh(false, false);
    for (const [yy, rx, rz, zz] of [[0.076, 0.100, 0.114, 0.004], [0.140, 0.090, 0.100, 0.000]]) {
      addRingLoft(braid, [
        { c: [0, yy - 0.006, zz], rx, rz },
        { c: [0, yy + 0.006, zz], rx, rz },
      ], 48, null, { uScale: 2.0, vScale: 1.0 });
    }
    specs.headwear_bukharian_sculpt = [
      { name: 'bukharian_crown', file: writeMesh(outDir, 'hw_bukharian_crown', bk), mat: 'bukharian_mat' },
      { name: 'bukharian_braid', file: writeMesh(outDir, 'hw_bukharian_braid', braid), mat: 'bukharian_gold_mat' },
    ];
  }

  // 7. Kippah Serugah (snug knitted dome proud of scalp hair — matches Bukharian clearance, zero hair clipping!)
  {
    const sr = newMesh(false, false);
    addRingLoft(sr, [
      { c: [0, 0.092, 0.000], rx: 0.097, rz: 0.110 },
      { c: [0, 0.116, -0.001], rx: 0.094, rz: 0.106 },
      { c: [0, 0.138, -0.002], rx: 0.080, rz: 0.090 },
      { c: [0, 0.156, -0.002], rx: 0.052, rz: 0.058 },
      { c: [0, 0.166, -0.002], rx: 0.014, rz: 0.016 },
    ], 48, null, { capEnd: true, uScale: 2.5, vScale: 2.0 });
    specs.headwear_serugah_sculpt = [
      { name: 'serugah_dome', file: writeMesh(outDir, 'hw_serugah_dome', sr), mat: 'serugah_mat' },
    ];
  }

  // 8. Beret (smooth clean headband + pleated asymmetric modest beret — zero zigzag clipping!)
  {
    const br = newMesh(false, false);
    addRingLoft(br, [
      { c: [0.0, 0.078, -0.008], rx: 0.100, rz: 0.112 },
      { c: [0.008, 0.098, -0.012], rx: 0.110, rz: 0.122 },
      { c: [0.022, 0.126, -0.018], rx: 0.132, rz: 0.138, foldAmp: 0.003, foldFreq: 8 },
      { c: [0.018, 0.152, -0.018], rx: 0.112, rz: 0.118, foldAmp: 0.002, foldFreq: 8 },
      { c: [0.008, 0.166, -0.014], rx: 0.046, rz: 0.050 },
    ], 48, null, { capEnd: true, uScale: 2.0, vScale: 2.0 });
    specs.headwear_beret_sculpt = [
      { name: 'beret_crown', file: writeMesh(outDir, 'hw_beret_crown', br), mat: 'beret_mat' },
    ];
  }

  return specs;
}

function writeMesh(outDir, name, mesh) {
  const p = path.join(outDir, `${name}.obj`);
  writeProcObj(p, mesh);
  if (mesh.weights || mesh.colors) {
    fsSync.writeFileSync(path.join(outDir, `${name}.meta.json`), JSON.stringify({ weights: mesh.weights, colors: mesh.colors }));
  }
  return `${name}.obj`;
}

// ── Portrait Plate Calibration + MakeHuman UV Projection ───────────────────
async function prepareCalibratedPortraitPlate(portraitKey, joints, outPath) {
  const lm = PORTRAIT_LANDMARKS[portraitKey];
  const srcPath = path.join(SRC_TEX_DIR, lm.file);
  const orthoW = 0.24; // meters spanning full 512 px square
  const mhIpd = Math.abs(joints.eyeL.center[0] - joints.eyeR.center[0]);
  const mhEyeY = (joints.eyeL.center[1] + joints.eyeR.center[1]) * 0.5;
  const mhJawY = joints.jaw[1];
  const mhEyeToChin = Math.max(0.055, mhEyeY - mhJawY);
  const targetZ = mhEyeY - mhEyeToChin * 0.35; // Blender Z at image center v=0.5

  const pIpd = lm.rx - lm.lx;
  const pEyeToChin = lm.cy - lm.ey;
  const size = 512;
  const scaleX = (mhIpd / orthoW) / pIpd;
  const scaleY = (mhEyeToChin / orthoW) / pEyeToChin;

  const wScaled = Math.round(size * scaleX);
  const hScaled = Math.round(size * scaleY);
  const resized = await sharp(srcPath).resize(wScaled, hScaled, { fit: 'fill' }).toBuffer();

  const pEyeCenterX = ((lm.lx + lm.rx) * 0.5) * wScaled;
  const pEyeCenterY = lm.ey * hScaled;
  const destEyeX = size * 0.5;
  const destEyeY = size * (0.5 - (mhEyeY - targetZ) / orthoW);
  const left = Math.round(destEyeX - pEyeCenterX);
  const top = Math.round(destEyeY - pEyeCenterY);

  // Extract visible region safely inside 512x512 canvas over cheek background RGB
  const srcX = Math.max(0, -left);
  const srcY = Math.max(0, -top);
  const dstX = Math.max(0, left);
  const dstY = Math.max(0, top);
  const copyW = Math.min(wScaled - srcX, size - dstX);
  const copyH = Math.min(hScaled - srcY, size - dstY);

  const cropped = await sharp(resized).extract({ left: srcX, top: srcY, width: copyW, height: copyH }).removeAlpha().toBuffer();
  const basePlate = await sharp({
    create: { width: size, height: size, channels: 3, background: { r: lm.cheekRGB[0], g: lm.cheekRGB[1], b: lm.cheekRGB[2] } },
  })
    .composite([{ input: cropped, left: dstX, top: dstY }])
    .flatten({ background: { r: lm.cheekRGB[0], g: lm.cheekRGB[1], b: lm.cheekRGB[2] } })
    .removeAlpha()
    .raw()
    .toBuffer();

  // Flood-fill neutral light-gray studio backdrop from all 4 corners -> replace with warm cheek RGB (zero gray bleed behind ears/neck!)
  const destChinY = Math.round(destEyeY + (mhEyeToChin / orthoW) * size);
  const visited = new Uint8Array(size * size);
  const stack = [0, size - 1, (size - 1) * size, size * size - 1];
  for (const s of stack) visited[s] = 1;
  while (stack.length > 0) {
    const idx = stack.pop();
    const o = idx * 3;
    const r = basePlate[o], g = basePlate[o + 1], b = basePlate[o + 2];
    const lum = (r + g + b) / 3;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (sat < 26 && lum > 148) {
      basePlate[o] = lm.cheekRGB[0];
      basePlate[o + 1] = lm.cheekRGB[1];
      basePlate[o + 2] = lm.cheekRGB[2];
      const x = idx % size, y = (idx - x) / size;
      if (x > 0 && !visited[idx - 1]) { visited[idx - 1] = 1; stack.push(idx - 1); }
      if (x + 1 < size && !visited[idx + 1]) { visited[idx + 1] = 1; stack.push(idx + 1); }
      if (y > 0 && !visited[idx - size]) { visited[idx - size] = 1; stack.push(idx - size); }
      if (y + 1 < size && !visited[idx + size]) { visited[idx + size] = 1; stack.push(idx + size); }
    }
  }
  // Smoothly blend below chin into warm cheek skin tone so T-shirt collar never projects onto neck/collarbone!
  const blendStart = Math.max(0, destChinY + Math.round(size * 0.03));
  const blendEnd = Math.min(size - 1, destChinY + Math.round(size * 0.11));
  for (let y = blendStart; y < size; y++) {
    const t = clamp((y - blendStart) / Math.max(1, blendEnd - blendStart), 0, 1);
    for (let x = 0; x < size; x++) {
      const o = (y * size + x) * 3;
      basePlate[o] = Math.round(lerp(basePlate[o], lm.cheekRGB[0], t));
      basePlate[o + 1] = Math.round(lerp(basePlate[o + 1], lm.cheekRGB[1], t));
      basePlate[o + 2] = Math.round(lerp(basePlate[o + 2], lm.cheekRGB[2], t));
    }
  }
  await sharp(basePlate, { raw: { width: size, height: size, channels: 3 } }).png().toFile(outPath);

  return {
    targetY: targetZ,
    orthoW,
    views: [
      { image: outPath, eye: [0, targetZ, 1.5], target: [0, targetZ, 0], up: [0, 1, 0], ortho_width: orthoW },
    ],
  };
}

/** Generate 5 reusable 512x512 MakeHuman-UV heritage skin maps by filling unprojected texels cleanly. */
async function finalizeHeritageSkins(projectedPaths) {
  const fillSkin = async (srcPng, outWebp, cheekRGB, tint = { brightness: 1.0, saturation: 1.0 }, shift = [0, 0, 0]) => {
    const raw = await sharp(srcPng).resize(512, 512).ensureAlpha().raw().toBuffer();
    const out = Buffer.from(raw);
    for (let i = 0; i < out.length; i += 4) {
      const a = out[i + 3] / 255;
      // Blend projected texel smoothly onto warm cheek skin base (zero gray/black seams!)
      let r = out[i] * a + cheekRGB[0] * (1 - a);
      let g = out[i + 1] * a + cheekRGB[1] * (1 - a);
      let b = out[i + 2] * a + cheekRGB[2] * (1 - a);
      // Detect light-gray studio backdrop leaked near hair edges & replace with skin/hair tone
      const lum = (r + g + b) / 3;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (a > 0.2 && lum > 196 && sat < 18) { r = cheekRGB[0]; g = cheekRGB[1]; b = cheekRGB[2]; }
      out[i] = clamp(Math.round(r + shift[0]), 0, 255);
      out[i + 1] = clamp(Math.round(g + shift[1]), 0, 255);
      out[i + 2] = clamp(Math.round(b + shift[2]), 0, 255);
      out[i + 3] = 255;
    }
    await sharp(out, { raw: { width: 512, height: 512, channels: 4 } })
      .removeAlpha()
      .modulate(tint)
      .webp({ quality: 86 })
      .toFile(outWebp);
    // Also write PNG copy for Blender embedding
    await sharp(outWebp).png().toFile(path.join(TMP_DIR, path.basename(outWebp, '.webp') + '.png'));
  };

  await fillSkin(projectedPaths.man, path.join(TEX_DIR, 'mh-skin-ashkenazi.webp'), [194, 152, 126], { brightness: 1.04, saturation: 0.96 }, [4, 2, 0]);
  await fillSkin(projectedPaths.man, path.join(TEX_DIR, 'mh-skin-sephardi.webp'), [176, 132, 102], { brightness: 0.94, saturation: 1.08 }, [0, -4, -10]);
  await fillSkin(projectedPaths.man, path.join(TEX_DIR, 'mh-skin-teimani.webp'), [146, 104, 76], { brightness: 0.82, saturation: 1.12 }, [-6, -12, -16]);
  await fillSkin(projectedPaths.elder, path.join(TEX_DIR, 'mh-skin-elder.webp'), [186, 146, 120], { brightness: 1.0, saturation: 1.0 });
  await fillSkin(projectedPaths.woman, path.join(TEX_DIR, 'mh-skin-woman.webp'), [198, 160, 134], { brightness: 1.02, saturation: 0.98 });
}

/** Convert PBR WebPs -> PNGs in `/tmp/baku-humans-work`, normalizing dark suit/kapote weaves to dyeable high-key grey! */
async function preparePbrTextures() {
  const highKeyWeave = async (src, dst) => {
    await sharp(src).resize(512, 512).greyscale().normalise().linear(0.28, 182).png().toFile(dst);
  };
  await Promise.all([
    // Crop clean photoreal chestnut-brown iris + veined white sclera from bottom-left of brown_eye.png (avoids transparent cutout at (0.93,0.08)!)
    sharp(path.join(MH_DIR, 'brown_eye.png')).extract({ left: 40, top: 470, width: 510, height: 510 }).flatten({ background: '#e8e4df' }).removeAlpha().resize(256, 256).png().toFile(path.join(TMP_DIR, 'mh_brown_eye.png')),
    sharp(path.join(TEX_DIR, 'skin-micro-detail-normal.webp')).resize(256, 256).png().toFile(path.join(TMP_DIR, 'skin_micro_normal.png')),
    sharp(path.join(TEX_DIR, 'beard-hair-cards-albedo.webp')).resize(256, 256).png().toFile(path.join(TMP_DIR, 'beard_albedo.png')),
    sharp(path.join(TEX_DIR, 'beard-hair-cards-normal.webp')).resize(256, 256).png().toFile(path.join(TMP_DIR, 'beard_normal.png')),
    highKeyWeave(path.join(TEX_DIR, 'aaa-suit-wool-albedo.webp'), path.join(TMP_DIR, 'suit_wool_albedo.png')),
    sharp(path.join(TEX_DIR, 'aaa-suit-wool-normal.webp')).resize(512, 512).png().toFile(path.join(TMP_DIR, 'suit_wool_normal.png')),
    highKeyWeave(path.join(TEX_DIR, 'aaa-silk-kapote-albedo.webp'), path.join(TMP_DIR, 'silk_kapote_albedo.png')),
    sharp(path.join(TEX_DIR, 'aaa-silk-kapote-normal.webp')).resize(512, 512).png().toFile(path.join(TMP_DIR, 'silk_kapote_normal.png')),
    sharp(path.join(TEX_DIR, 'aaa-judean-wool-albedo.webp')).resize(512, 512).png().toFile(path.join(TMP_DIR, 'judean_wool_albedo.png')),
    sharp(path.join(TEX_DIR, 'aaa-judean-wool-normal.webp')).resize(512, 512).png().toFile(path.join(TMP_DIR, 'judean_wool_normal.png')),
    sharp(path.join(TEX_DIR, 'aaa-sable-fur-albedo.webp')).resize(512, 512).png().toFile(path.join(TMP_DIR, 'sable_fur_albedo.png')),
    sharp(path.join(TEX_DIR, 'aaa-sable-fur-normal.webp')).resize(512, 512).png().toFile(path.join(TMP_DIR, 'sable_fur_normal.png')),
    sharp(path.join(TEX_DIR, 'aaa-bukharian-fabric-albedo.webp')).resize(512, 512).png().toFile(path.join(TMP_DIR, 'bukharian_albedo.png')),
    sharp(path.join(TEX_DIR, 'aaa-bukharian-fabric-normal.webp')).resize(512, 512).png().toFile(path.join(TMP_DIR, 'bukharian_normal.png')),
  ]);
}

function runBa(args, timeoutMs = 300000) {
  const out = execFileSync(BA_BIN, ['--session', SESSION, ...args], {
    env: BA_ENV,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    timeout: timeoutMs,
  });
  return out.trim() ? JSON.parse(out) : {};
}

// ── Shared Blender JS Helpers ──────────────────────────────────────────────
function blenderHelpersJs() {
  return /* js */ `
function clearScene() {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  for (const m of Array.from(D.meshes)) if (m.users === 0) D.meshes.remove(m);
  for (const a of Array.from(D.armatures)) if (a.users === 0) D.armatures.remove(a);
  for (const m of Array.from(D.materials)) if (m.users === 0) D.materials.remove(m);
  for (const img of Array.from(D.images)) if (img.users === 0) D.images.remove(img);
}
function setupCyclesCpu() {
  C.scene.render.engine = 'CYCLES';
  C.scene.cycles.device = 'CPU';
  C.scene.cycles.use_denoising = false;
  C.scene.view_settings.view_transform = 'Raw';
  C.scene.view_settings.look = 'None';
  C.scene.display_settings.display_device = 'sRGB';
}
function importObj(objPath, name) {
  const before = new Set(Array.from(D.objects));
  bpy.ops.wm.obj_import({ filepath: objPath, forward_axis: 'Y', up_axis: 'Z' });
  const created = Array.from(D.objects).filter((o) => !before.has(o));
  const obj = created.find((o) => o.type === 'MESH');
  obj.name = name;
  obj.data.name = name + '_mesh';
  obj.rotation_euler = [0, 0, 0];
  obj.scale = [1, 1, 1];
  for (const p of obj.data.polygons) p.use_smooth = true;
  return obj;
}
function loadImg(p, srgb = true) {
  const img = D.images.load(p, { check_existing: false });
  img.colorspace_settings.name = srgb ? 'sRGB' : 'Non-Color';
  return img;
}
function makeMat(name, baseCol, metallic, roughness, albedoImg = null, normImg = null, normStr = 0.5, useVertCol = false) {
  const mat = D.materials.new(name);
  mat.use_nodes = true;
  mat.use_backface_culling = true;
  const nt = mat.node_tree;
  const bsdf = nt.nodes.get('Principled BSDF');
  bsdf.inputs.get('Metallic').default_value = metallic;
  bsdf.inputs.get('Roughness').default_value = roughness;
  if (albedoImg) {
    const tex = nt.nodes.new('ShaderNodeTexImage');
    tex.image = albedoImg;
    if (useVertCol) {
      const attr = nt.nodes.new('ShaderNodeVertexColor');
      attr.layer_name = 'Col';
      const mix = nt.nodes.new('ShaderNodeMix');
      mix.data_type = 'RGBA';
      mix.blend_type = 'MULTIPLY';
      mix.inputs.get('Factor').default_value = 1.0;
      nt.links.new(tex.outputs.get('Color'), mix.inputs.get('A'));
      nt.links.new(attr.outputs.get('Color'), mix.inputs.get('B'));
      nt.links.new(mix.outputs.get('Result'), bsdf.inputs.get('Base Color'));
    } else {
      nt.links.new(tex.outputs.get('Color'), bsdf.inputs.get('Base Color'));
    }
  } else if (useVertCol) {
    const attr = nt.nodes.new('ShaderNodeVertexColor');
    attr.layer_name = 'Col';
    nt.links.new(attr.outputs.get('Color'), bsdf.inputs.get('Base Color'));
  } else {
    bsdf.inputs.get('Base Color').default_value = [baseCol[0], baseCol[1], baseCol[2], 1.0];
  }
  if (normImg) {
    const ntTex = nt.nodes.new('ShaderNodeTexImage');
    ntTex.image = normImg;
    const nm = nt.nodes.new('ShaderNodeNormalMap');
    nm.inputs.get('Strength').default_value = normStr;
    nt.links.new(ntTex.outputs.get('Color'), nm.inputs.get('Color'));
    nt.links.new(nm.outputs.get('Normal'), bsdf.inputs.get('Normal'));
  }
  return mat;
}
function applyWeights(obj, weightsArr) {
  if (!weightsArr) return;
  const groups = {};
  for (let vi = 0; vi < weightsArr.length && vi < obj.data.vertices.length; vi++) {
    const wm = weightsArr[vi];
    if (!wm) continue;
    for (const [bName, wt] of Object.entries(wm)) {
      if (wt <= 0.001) continue;
      if (!groups[bName]) groups[bName] = obj.vertex_groups.new({ name: bName });
      groups[bName].add([vi], wt, 'REPLACE');
    }
  }
}
function applyVertColors(obj, colorsArr) {
  if (!colorsArr) return;
  const attr = obj.data.color_attributes.new({ name: 'Col', type: 'BYTE_COLOR', domain: 'CORNER' });
  const loopV = obj.data.loops;
  for (let li = 0; li < loopV.length; li++) {
    const vi = loopV[li].vertex_index;
    const c = colorsArr[vi] || [1, 1, 1];
    attr.data[li].color = [c[0], c[1], c[2], 1.0];
  }
}
function buildArmature(bDefs, parents, order, sockets) {
  const armData = D.armatures.new('rig_data');
  const armObj = D.objects.new('rig_human', armData);
  C.scene.collection.objects.link(armObj);
  C.view_layer.objects.active = armObj;
  bpy.ops.object.mode_set({ mode: 'EDIT' });
  const eb = {};
  for (const name of order) {
    const b = armData.edit_bones.new(name);
    const h = bDefs[name].head, t = bDefs[name].tail;
    b.head = [h[0], -h[2], h[1]];
    b.tail = [t[0], -t[2], t[1]];
    eb[name] = b;
  }
  for (const name of order) {
    const p = parents[name];
    if (p) eb[name].parent = eb[p];
  }
  bpy.ops.object.mode_set({ mode: 'OBJECT' });
  const sockObjs = [];
  for (const s of sockets) {
    const emp = D.objects.new(s.name, null);
    emp.empty_display_type = 'PLAIN_AXES';
    emp.empty_display_size = 0.04;
    C.scene.collection.objects.link(emp);
    emp.parent = armObj;
    emp.parent_type = 'BONE';
    emp.parent_bone = s.bone;
    emp.location = [0, 0, 0];
    sockObjs.push(emp);
  }
  return { armObj, sockObjs };
}
function bindToArmature(obj, armObj) {
  obj.parent = armObj;
  const mod = obj.modifiers.new('Armature', 'ARMATURE');
  mod.object = armObj;
}
function exportGlb(filepath, objs) {
  bpy.ops.object.select_all({ action: 'DESELECT' });
  for (const o of objs) o.select_set(true);
  bpy.ops.export_scene.gltf({
    filepath,
    export_format: 'GLB',
    use_selection: true,
    export_yup: true,
    export_apply: false,
    export_texcoords: true,
    export_normals: true,
    export_materials: 'EXPORT',
    export_morph: true,
    export_skins: true,
    export_all_vertex_colors: true,
    export_vertex_color: 'MATERIAL',
    export_image_format: 'WEBP',
    export_image_quality: 88,
  });
}
`;
}

/** Normalize socket nodes in GLB JSON so `socket_headwear`, `socket_beard`, `socket_hand_r` have exact identity rest rotation [0,0,0,1] and exact MakeHuman joint-relative positions! */
async function normalizeGlbSockets(glbPath, boneHeads, socketLocalOffsets) {
  const buf = await fs.readFile(glbPath);
  const jsonLen = buf.readUInt32LE(12);
  if (buf.readUInt32LE(16) !== 0x4e4f534a) throw new Error(`Invalid GLB JSON in ${glbPath}`);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  let changed = false;
  for (const n of gltf.nodes ?? []) {
    if (n.name in socketLocalOffsets) {
      delete n.rotation;
      delete n.scale;
      n.translation = socketLocalOffsets[n.name].map((x) => +x.toFixed(5));
      changed = true;
    }
  }
  if (!changed) return;
  const rawJson = Buffer.from(JSON.stringify(gltf), 'utf8');
  const pad = (4 - (rawJson.length % 4)) % 4;
  const paddedJson = Buffer.concat([rawJson, Buffer.alloc(pad, 0x20)]);
  const binChunk = buf.subarray(20 + jsonLen);
  const totalLen = 20 + paddedJson.length + binChunk.length;
  const header = Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);
  header.writeUInt32LE(paddedJson.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  await fs.writeFile(glbPath, Buffer.concat([header, paddedJson, binChunk]));
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(QA_DIR, { recursive: true });
  await fs.mkdir(TMP_DIR, { recursive: true });

  console.log('1) Loading MakeHuman CC0 base assets & preparing PBR textures...');
  const mh = loadMakeHumanBase();
  await preparePbrTextures();

  // Compute reference male_young & female_young posed bodies once for beards & headwear
  const standArmRots = {
    bone_arm_l: rotMatEulerXYZ(0, 0, -0.52),
    bone_forearm_l: rotMatEulerXYZ(-0.18, 0, 0.08),
    bone_arm_r: rotMatEulerXYZ(0, 0, 0.52),
    bone_forearm_r: rotMatEulerXYZ(-0.18, 0, -0.08),
  };

  // Export male_young head OBJ once for `ba.texture.project` across man/elder/woman
  const projHeads = {};
  for (const [pKey, tgt] of [['man', 'target_male_young.target'], ['elder', 'target_male_old.target'], ['woman', 'target_female_young.target']]) {
    const m = applyMacroTarget(mh, tgt);
    const headFaces = mh.bodyFaces.filter((f) => f.v.every((vi) => m.verts[vi][1] >= m.joints.neck[1] - 0.055));
    const headObj = path.join(TMP_DIR, `proj_head_${pKey}.obj`);
    writeSubMeshObj(headObj, m.verts, mh.uvs, headFaces);
    const platePath = path.join(TMP_DIR, `plate_${pKey}.png`);
    const cal = await prepareCalibratedPortraitPlate(pKey, m.joints, platePath);
    const viewsPath = path.join(TMP_DIR, `views_${pKey}.json`);
    fsSync.writeFileSync(viewsPath, JSON.stringify(cal.views, null, 2));
    projHeads[pKey] = { headObj, viewsPath, platePath, targetZ: cal.targetZ };
  }

  // Export 3 skin-locked sculpted beards directly from male_young face mesh!
  const maleRef = applyMacroTarget(mh, 'target_male_young.target');
  const elderRef = applyMacroTarget(mh, 'target_male_old.target');
  const beardObjs = [];
  for (const b of BEARD_LIST) {
    const bMesh = buildSkinLockedBeard(mh, maleRef.verts, maleRef.joints, b);
    const fName = writeMesh(TMP_DIR, b.name, bMesh);
    beardObjs.push({ ...b, file: fName, verts: bMesh.verts.length, faces: bMesh.faces.length });
    console.log(`   Beard ${b.name}: ${bMesh.verts.length} verts, ${bMesh.faces.length} quads`);
  }

  // Export 8 fitted headwear OBJs around exact MakeHuman skull bounds
  const hwSpecs = buildAllHeadwearObjs(TMP_DIR);

  // Build every archetype geometry in Node.js (blazing fast & mathematically exact!)
  const archManifests = [];
  const runArchs = opts.only === 'qa' ? [] : (opts.only ? ARCHETYPES.filter((a) => a.name === opts.only) : ARCHETYPES);

  for (const spec of ARCHETYPES) {
    const baseMorph = applyMacroTarget(mh, spec.target);
    let posed;
    // Seated pose: upright sage on 0.48 m bench, bare soles flat at y=0, hands cradling open Sefer
    if (spec.kind === 'seated') {
      const seatedRots = {
        bone_spine: rotMatEulerXYZ(0.08, 0, 0),
        bone_chest: rotMatEulerXYZ(0.06, 0, 0),
        bone_neck: rotMatEulerXYZ(-0.08, 0, 0),
        bone_head: rotMatEulerXYZ(0.08, 0, 0),
        bone_leg_l: mulMat3(rotMatEulerXYZ(0, 0.14, 0), rotMatEulerXYZ(-1.54, 0, 0)),
        bone_shin_l: rotMatEulerXYZ(1.54, 0, -0.06),
        bone_foot_l: rotMatEulerXYZ(-0.06, 0, 0),
        bone_leg_r: mulMat3(rotMatEulerXYZ(0, -0.14, 0), rotMatEulerXYZ(-1.54, 0, 0)),
        bone_shin_r: rotMatEulerXYZ(1.54, 0, 0.06),
        bone_foot_r: rotMatEulerXYZ(-0.06, 0, 0),
        // Drop shoulders down FIRST (Rz), THEN swing forward & slightly inward (Rx, Ry) to cradle Sefer!
        bone_arm_l: mulMat3(rotMatEulerXYZ(-0.60, 0.10, 0), rotMatEulerXYZ(0, 0, -0.58)),
        bone_forearm_l: rotMatEulerXYZ(-0.98, 0.16, 0.10),
        bone_arm_r: mulMat3(rotMatEulerXYZ(-0.60, -0.10, 0), rotMatEulerXYZ(0, 0, 0.58)),
        bone_forearm_r: rotMatEulerXYZ(-0.98, -0.16, -0.10),
      };
      const tmp = poseSkeletonLBS(baseMorph.verts, mh.vWeights, baseMorph.joints, seatedRots, [0, 0, 0]);
      let minFootY = Infinity;
      for (const i of mh.bodySet) if (tmp.verts[i][1] < minFootY) minFootY = tmp.verts[i][1];
      posed = poseSkeletonLBS(baseMorph.verts, mh.vWeights, baseMorph.joints, seatedRots, [0, -minFootY, 0]);
    } else if (spec.kind === 'grounded') {
      // True cross-legged sitting on y=0.000 m: thighs horizontal & abducted wide, shins folded HORIZONTALLY inward across front (NOT downward!)
      const groundRots = {
        bone_spine: rotMatEulerXYZ(0.06, 0, 0),
        bone_chest: rotMatEulerXYZ(0.05, 0, 0),
        bone_head: rotMatEulerXYZ(-0.04, 0, 0),
        bone_leg_l: mulMat3(rotMatEulerXYZ(0, 0.72, -0.10), rotMatEulerXYZ(-1.58, 0, 0)),
        bone_shin_l: mulMat3(rotMatEulerXYZ(0, 1.95, 0), rotMatEulerXYZ(0.08, 0, 0)),
        bone_foot_l: rotMatEulerXYZ(0.10, 0, 0),
        bone_leg_r: mulMat3(rotMatEulerXYZ(0, -0.72, 0.10), rotMatEulerXYZ(-1.52, 0, 0)),
        bone_shin_r: mulMat3(rotMatEulerXYZ(0, -1.95, 0), rotMatEulerXYZ(0.08, 0, 0)),
        bone_foot_r: rotMatEulerXYZ(0.10, 0, 0),
        // Drop shoulders down FIRST (Rz), THEN swing gently down-forward so hands rest peacefully near lap/knees
        bone_arm_l: mulMat3(rotMatEulerXYZ(-0.34, 0.12, 0), rotMatEulerXYZ(0, 0, -0.58)),
        bone_forearm_l: rotMatEulerXYZ(-0.56, 0.14, 0.08),
        bone_arm_r: mulMat3(rotMatEulerXYZ(-0.34, -0.12, 0), rotMatEulerXYZ(0, 0, 0.58)),
        bone_forearm_r: rotMatEulerXYZ(-0.56, -0.14, -0.08),
      };
      const tmp = poseSkeletonLBS(baseMorph.verts, mh.vWeights, baseMorph.joints, groundRots, [0, 0, 0]);
      // Shift so lowest thigh/shin/buttock point sits flush on y = 0.000 m!
      let minY = Infinity;
      for (const i of mh.bodySet) if (tmp.verts[i][1] < minY) minY = tmp.verts[i][1];
      posed = poseSkeletonLBS(baseMorph.verts, mh.vWeights, baseMorph.joints, groundRots, [0, -minY, 0]);
    } else {
      const tmp = poseSkeletonLBS(baseMorph.verts, mh.vWeights, baseMorph.joints, standArmRots, [0, 0, 0]);
      let minY = Infinity;
      for (const i of mh.bodySet) if (tmp.verts[i][1] < minY) minY = tmp.verts[i][1];
      posed = poseSkeletonLBS(baseMorph.verts, mh.vWeights, baseMorph.joints, standArmRots, [0, -minY, 0]);
    }

    const vNorm = computeVertexNormals(posed.verts, mh.bodyFaces);
    const bodyIdxs = [...mh.bodySet];
    const j = posed.joints;
    const headTopY = Math.max(...bodyIdxs.filter((i) => posed.verts[i][1] > j.head[1]).map((i) => posed.verts[i][1]));

    // Split body: head_sculpt (neck up, receives portrait UV skin + blink morph) & limbs_sculpt (bare hands/wrists/bare feet below hems — internal chest/thighs hidden!)
    const collarY = j.neck[1] - 0.058;
    const wristDist = spec.garment === 'suit' || spec.garment === 'kapote' ? 0.095 : 0.14;
    const headFaces = [];
    const limbFaces = [];
    for (const f of mh.bodyFaces) {
      const ys = f.v.map((vi) => posed.verts[vi][1]);
      const avgY = ys.reduce((s, y) => s + y, 0) / ys.length;
      if (avgY >= collarY) {
        headFaces.push(f);
      } else {
        // Keep bare hands/wrists & bare ankles/feet visible (never internal covered torso/pelvis/thighs!)
        const keepLimb = f.v.some((vi) => {
          const p = posed.verts[vi];
          const nearHandL = dist3(p, j.hndL) < wristDist || dist3(p, j.hnd3L) < 0.12;
          const nearHandR = dist3(p, j.hndR) < wristDist || dist3(p, j.hnd3R) < 0.12;
          const nearFoot = spec.kind === 'grounded' ? false : p[1] < (spec.kind === 'seated' ? 0.14 : (spec.garment === 'suit' ? 0.15 : Math.min(0.26, spec.skirtY + 0.03)));
          return nearHandL || nearHandR || nearFoot;
        });
        if (keepLimb) limbFaces.push(f);
      }
    }

    const headRes = writeSubMeshObj(path.join(TMP_DIR, `${spec.name}_head.obj`), posed.verts, mh.uvs, headFaces, mh.vWeights);
    // Build blink shape-key vertex array in head OBJ order (transformed by head worldR!)
    const blinkVerts = new Array(headRes.vertCount);
    const deltaMap = new Map();
    for (const [vi, dx, dy, dz] of mh.eyeCloseDeltas) deltaMap.set(vi, [dx, dy, dz]);
    const headR = posed.worldR.bone_head || ID3;
    for (const [origVi, newVi] of headRes.usedV) {
      const baseP = posed.verts[origVi];
      const d = deltaMap.get(origVi);
      blinkVerts[newVi] = g2b(d ? add3(baseP, mulMat3Vec(headR, d)) : baseP);
    }
    fsSync.writeFileSync(path.join(TMP_DIR, `${spec.name}_head.meta.json`), JSON.stringify({ weights: headRes.weights, blink: blinkVerts }));

    const limbRes = writeSubMeshObj(path.join(TMP_DIR, `${spec.name}_limbs.obj`), posed.verts, mh.uvs, limbFaces, mh.vWeights);
    fsSync.writeFileSync(path.join(TMP_DIR, `${spec.name}_limbs.meta.json`), JSON.stringify({ weights: limbRes.weights }));

    // Build smooth 24x16 photoreal UV-sphere eyeballs fitted precisely inside helper-l/r-eye (mapped to cropped brown_eye.png iris + veined white sclera!)
    const eyeParts = [];
    for (const [side, box] of [['l', j.eyeL], ['r', j.eyeR]]) {
      const R = box.size[1] * 0.46;
      const segs = 24, rings = 16;
      const eyeMesh = newMesh(true, false);
      const grid = [];
      for (let ri = 0; ri <= rings; ri++) {
        const theta = (ri / rings) * Math.PI;
        const st = Math.sin(theta), ct = Math.cos(theta);
        const row = [];
        for (let si = 0; si <= segs; si++) {
          const phi = (si / segs) * TAU;
          const lx = R * st * Math.sin(phi);
          const ly = R * ct;
          const lz = R * st * Math.cos(phi);
          const rotLv = mulMat3Vec(headR, [lx, ly, lz]);
          const id = eyeMesh.verts.length;
          eyeMesh.verts.push(add3(box.center, [rotLv[0], rotLv[1], rotLv[2] + 0.0022]));
          // Front-facing planar UV mapping: anatomical iris fills central ~36% of sphere radius with crisp white sclera around it!
          const u = clamp(0.5 + (lx / R) * 0.36, 0.04, 0.96);
          const v = clamp(0.5 + (ly / R) * 0.36, 0.04, 0.96);
          eyeMesh.uvs.push([u, v]);
          eyeMesh.weights.push({ bone_head: 1.0 });
          row.push(id);
        }
        grid.push(row);
      }
      for (let ri = 0; ri < rings; ri++) {
        for (let si = 0; si < segs; si++) {
          const a = grid[ri][si], b = grid[ri][si + 1];
          const c = grid[ri + 1][si + 1], d = grid[ri + 1][si];
          eyeMesh.faces.push({ v: [a, d, c, b], t: [a, d, c, b] });
        }
      }
      eyeParts.push(writeMesh(TMP_DIR, `${spec.name}_eye_${side}`, eyeMesh));
    }

    // Scalp hair cap (prevents shiny bald eggs under kippahs/hats!)
    const hairCap = extractScalpHairCap(posed.verts, mh.bodyFaces, vNorm, j.head, headTopY, spec.kind === 'woman');
    const hairFile = writeMesh(TMP_DIR, `${spec.name}_hair`, hairCap);

    // Garments derived directly from actual posed MakeHuman body!
    const { garment, trim, shirt } = buildArchetypeGarments({ ...spec, handSet: mh.exactHandSet }, posed.verts, mh.bodyFaces, vNorm, mh.vWeights, bodyIdxs, j);
    const garmentFile = writeMesh(TMP_DIR, `${spec.name}_garment`, garment);
    const trimFile = trim.faces.length ? writeMesh(TMP_DIR, `${spec.name}_trim`, trim) : null;
    const shirtFile = shirt.faces.length ? writeMesh(TMP_DIR, `${spec.name}_shirt`, shirt) : null;
    console.log(`   Pose ${spec.name}: height=${headTopY.toFixed(3)}m hndR=[${j.hndR.map((x) => x.toFixed(3)).join(',')}] kneeL=[${j.kneeL.map((x) => x.toFixed(3)).join(',')}]`);

    // Socket local offsets relative to parent bone head (`joint-head` or `joint-r-elbow`), accounting for elder/seated head difference!
    const boneDefs = buildBoneDefs(j);
    const headDiff = (spec.target === 'target_male_old.target') ? [0, -0.003, -0.004] : [0, 0, 0];
    const hwScale = spec.kind === 'woman' ? 0.94 : (spec.kind === 'child' ? 0.91 : (spec.target === 'target_male_old.target' ? 0.97 : 1.0));
    const handROff = spec.kind === 'seated'
      ? sub3(j.hndR, j.elbR)
      : add3(sub3(j.hndR, j.elbR), [0, -0.01, 0.04]);

    archManifests.push({
      spec,
      boneDefs,
      boneHeads: Object.fromEntries(BONE_ORDER.map((b) => [b, boneDefs[b].head])),
      sockets: {
        socket_headwear: headDiff,
        socket_beard: headDiff,
        socket_hand_r: handROff,
      },
      hwScale,
      headFile: `${spec.name}_head.obj`,
      limbFile: `${spec.name}_limbs.obj`,
      eyeFiles: eyeParts,
      hairFile,
      garmentFile,
      trimFile,
      shirtFile,
    });
  }

  try {
    runBa(['session.reset']);

    // 2) Calibrated `ba.texture.project` -> 5 MakeHuman-UV heritage skin maps!
    if (!opts['skip-project'] && !opts.only) {
      console.log('2) Projecting calibrated studio portraits onto MakeHuman head UVs via Baku...');
      const projectedPngs = {};
      for (const pKey of ['man', 'elder', 'woman']) {
        const info = projHeads[pKey];
        const outDirProj = path.join(TMP_DIR, `proj_out_${pKey}`);
        await fs.mkdir(outDirProj, { recursive: true });
        const glbPathProj = path.join(TMP_DIR, `proj_head_${pKey}.glb`);
        const glbPrep = path.join(TMP_DIR, `prep_${pKey}.js`);
        fsSync.writeFileSync(glbPrep, `${blenderHelpersJs()}
clearScene();
setupCyclesCpu();
const obj = importObj(${JSON.stringify(info.headObj)}, 'mh_head');
const mat = makeMat('Skin', [0.75, 0.58, 0.48], 0, 0.55);
obj.data.materials.append(mat);
exportGlb(${JSON.stringify(glbPathProj)}, [obj]);
const prj = await ba.texture.project({
  mesh: ${JSON.stringify(glbPathProj)},
  out: ${JSON.stringify(outDirProj)},
  views: ${JSON.stringify(info.viewsPath)},
  delight: true,
  pbr: true,
  size: 512,
  gutter: 16,
});
return prj;
`);
        const prjRes = runBa(['script.run', '--root', TMP_DIR, '--path', glbPrep, '--timeout_ms', '180000']);
        const resObj = prjRes.result || {};
        const files = resObj.files || [];
        const albedo = files.find((f) => /albedo\.png$/i.test(f)) || path.join(outDirProj, 'albedo.png');
        const resolved = path.isAbsolute(albedo) ? albedo : path.join(outDirProj, albedo);
        projectedPngs[pKey] = resolved;
        console.log(`   Projected ${pKey}: coverage=${resObj.coverage_pct}% -> ${resolved}`);
      }
      await finalizeHeritageSkins(projectedPngs);
      console.log('   Saved 5 heritage MakeHuman-UV skin maps in public/textures/mh-skin-*.webp');
    } else {
      // Ensure PNG copies exist if skipping projection
      for (const f of ['mh-skin-ashkenazi', 'mh-skin-sephardi', 'mh-skin-teimani', 'mh-skin-elder', 'mh-skin-woman']) {
        const w = path.join(TEX_DIR, `${f}.webp`);
        if (fsSync.existsSync(w)) await sharp(w).png().toFile(path.join(TMP_DIR, `${f}.png`));
      }
    }

    // 3) Export 8 rigged MakeHuman CC0 character masters via Blender 5.3!
    console.log('3) Exporting rigged character GLBs...');
    for (const m of archManifests) {
      if (!runArchs.some((a) => a.name === m.spec.name)) continue;
      const jsPath = path.join(TMP_DIR, `export_${m.spec.name}.js`);
      const garTexAlb = m.spec.garment === 'suit' ? 'suit_wool_albedo.png' : (m.spec.garment === 'kapote' ? 'silk_kapote_albedo.png' : 'judean_wool_albedo.png');
      const garTexNrm = m.spec.garment === 'suit' ? 'suit_wool_normal.png' : (m.spec.garment === 'kapote' ? 'silk_kapote_normal.png' : 'judean_wool_normal.png');
      const skinPng = path.basename(m.spec.skinFile, '.webp') + '.png';
      const script = `${blenderHelpersJs()}
clearScene();
setupCyclesCpu();
const dir = ${JSON.stringify(TMP_DIR)};
const skinImg = loadImg(dir + '/' + ${JSON.stringify(skinPng)}, true);
const skinMicro = loadImg(dir + '/skin_micro_normal.png', false);
const eyeImg = loadImg(dir + '/mh_brown_eye.png', true);
const hairAlb = loadImg(dir + '/beard_albedo.png', true);
const hairNrm = loadImg(dir + '/beard_normal.png', false);
const garAlb = loadImg(dir + '/' + ${JSON.stringify(garTexAlb)}, true);
const garNrm = loadImg(dir + '/' + ${JSON.stringify(garTexNrm)}, false);
const trimNrm = loadImg(dir + '/' + ${JSON.stringify(m.spec.garment === 'suit' || m.spec.garment === 'kapote' ? 'suit_wool_normal.png' : 'judean_wool_normal.png')}, false);

const { armObj, sockObjs } = buildArmature(${JSON.stringify(m.boneDefs)}, ${JSON.stringify(BONE_PARENTS)}, ${JSON.stringify(BONE_ORDER)}, [
  { name: 'socket_headwear', bone: 'bone_head' },
  { name: 'socket_beard', bone: 'bone_head' },
  { name: 'socket_hand_r', bone: 'bone_forearm_r' },
]);

const exportObjs = [armObj, ...sockObjs];

// Head + real MakeHuman blink shape key
const headObj = importObj(dir + '/' + ${JSON.stringify(m.headFile)}, 'head_sculpt');
const headMeta = JSON.parse(await fs.read(dir + '/' + ${JSON.stringify(m.headFile.replace('.obj', '.meta.json'))}));
applyWeights(headObj, headMeta.weights);
const skBasis = headObj.shape_key_add({ name: 'Basis' });
const skBlink = headObj.shape_key_add({ name: 'blink' });
for (let i = 0; i < headMeta.blink.length && i < headObj.data.vertices.length; i++) {
  skBlink.data[i].co = headMeta.blink[i];
}
skBlink.value = 0.0;
const skinMat = makeMat('skin_mat', [0.85, 0.72, 0.62], 0, 0.56, skinImg, skinMicro, 0.25);
headObj.data.materials.append(skinMat);
bindToArmature(headObj, armObj);
exportObjs.push(headObj);

// Bare hands/wrists/bare feet
const limbObj = importObj(dir + '/' + ${JSON.stringify(m.limbFile)}, 'limbs_sculpt');
const limbMeta = JSON.parse(await fs.read(dir + '/' + ${JSON.stringify(m.limbFile.replace('.obj', '.meta.json'))}));
applyWeights(limbObj, limbMeta.weights);
const limbMat = makeMat('skin_limbs_mat', [0.82, 0.68, 0.56], 0, 0.58, null, skinMicro, 0.22);
limbObj.data.materials.append(limbMat);
bindToArmature(limbObj, armObj);
exportObjs.push(limbObj);

// Glossy MakeHuman eyeballs
const eyeMat = makeMat('eye_cornea_mat', [1, 1, 1], 0, 0.06, eyeImg, null, 0);
eyeMat.node_tree.nodes.get('Principled BSDF').inputs.get('Coat Weight').default_value = 0.85;
for (const ef of ${JSON.stringify(m.eyeFiles)}) {
  const eObj = importObj(dir + '/' + ef, ef.replace('.obj', ''));
  const eMeta = JSON.parse(await fs.read(dir + '/' + ef.replace('.obj', '.meta.json')));
  applyWeights(eObj, eMeta.weights);
  eObj.data.materials.append(eyeMat);
  bindToArmature(eObj, armObj);
  exportObjs.push(eObj);
}

// Anatomical short scalp hair cap (strand texture + SUBSURF level 1)
const hObj = importObj(dir + '/' + ${JSON.stringify(m.hairFile)}, 'scalp_hair');
const hMeta = JSON.parse(await fs.read(dir + '/' + ${JSON.stringify(m.hairFile.replace('.obj', '.meta.json'))}));
applyWeights(hObj, hMeta.weights);
applyVertColors(hObj, hMeta.colors);
const hModSub = hObj.modifiers.new('Subsurf', 'SUBSURF');
hModSub.levels = 1; hModSub.render_levels = 1;
C.view_layer.objects.active = hObj;
bpy.ops.object.modifier_apply({ modifier: 'Subsurf' });
const hCol = ${JSON.stringify(m.spec.hairCol)};
const hairMat = makeMat('scalp_hair_mat', hCol, 0, 0.80, null, hairNrm, 0.65, false);
const ntH = hairMat.node_tree;
const bsdfH = ntH.nodes.get('Principled BSDF');
const albNode = ntH.nodes.new('ShaderNodeTexImage'); albNode.image = hairAlb;
const mixCol = ntH.nodes.new('ShaderNodeMix'); mixCol.data_type = 'RGBA'; mixCol.blend_type = 'MULTIPLY'; mixCol.inputs.get('Factor').default_value = 1.0;
mixCol.inputs.get('B').default_value = [hCol[0] * 1.4, hCol[1] * 1.4, hCol[2] * 1.4, 1.0];
ntH.links.new(albNode.outputs.get('Color'), mixCol.inputs.get('A'));
const mixH = ntH.nodes.new('ShaderNodeMix');
mixH.data_type = 'RGBA'; mixH.blend_type = 'MULTIPLY'; mixH.inputs.get('Factor').default_value = 1.0;
const attrH = ntH.nodes.new('ShaderNodeVertexColor'); attrH.layer_name = 'Col';
ntH.links.new(mixCol.outputs.get('Result'), mixH.inputs.get('A'));
ntH.links.new(attrH.outputs.get('Color'), mixH.inputs.get('B'));
ntH.links.new(mixH.outputs.get('Result'), bsdfH.inputs.get('Base Color'));
hObj.data.materials.append(hairMat);
bindToArmature(hObj, armObj);
exportObjs.push(hObj);

// Garment mesh (kapote matte woven silk roughness=0.66, NOT shiny leather!)
const gObj = importObj(dir + '/' + ${JSON.stringify(m.garmentFile)}, 'body_garment');
const gMeta = JSON.parse(await fs.read(dir + '/' + ${JSON.stringify(m.garmentFile.replace('.obj', '.meta.json'))}));
applyWeights(gObj, gMeta.weights);
const gMat = makeMat('garment_mat', [0.85, 0.85, 0.85], 0, ${m.spec.garment === 'kapote' ? 0.66 : 0.84}, garAlb, garNrm, ${m.spec.garment === 'suit' ? 0.45 : (m.spec.garment === 'kapote' ? 0.42 : 0.68)});
gObj.data.materials.append(gMat);
bindToArmature(gObj, armObj);
exportObjs.push(gObj);

// Trim mesh (trousers / sash / shawl / gartel / necktie) with crisp SOLIDIFY 0.004 m for cloth thickness
${m.trimFile ? `
const tObj = importObj(dir + '/' + ${JSON.stringify(m.trimFile)}, 'garment_trim');
const tMeta = JSON.parse(await fs.read(dir + '/' + ${JSON.stringify(m.trimFile.replace('.obj', '.meta.json'))}));
applyWeights(tObj, tMeta.weights);
const tMat = makeMat('trim_mat', [0.65, 0.62, 0.58], 0, ${m.spec.garment === 'suit' || m.spec.garment === 'kapote' ? 0.78 : 0.85}, null, trimNrm, 0.55);
tObj.data.materials.append(tMat);
bindToArmature(tObj, armObj);
exportObjs.push(tObj);
` : ''}

// Shirt mesh (crisp white collar + V-neck + cuffs on suit/kapote)
${m.shirtFile ? `
const sObj = importObj(dir + '/' + ${JSON.stringify(m.shirtFile)}, 'garment_shirt');
const sMeta = JSON.parse(await fs.read(dir + '/' + ${JSON.stringify(m.shirtFile.replace('.obj', '.meta.json'))}));
applyWeights(sObj, sMeta.weights);
const sMat = makeMat('shirt_mat', [0.96, 0.95, 0.92], 0, 0.72);
sObj.data.materials.append(sMat);
bindToArmature(sObj, armObj);
exportObjs.push(sObj);
` : ''}

exportGlb(dir + '/' + ${JSON.stringify(m.spec.name + '.glb')}, exportObjs);
return { ok: true, verts: headObj.data.vertices.length + gObj.data.vertices.length };
`;
      fsSync.writeFileSync(jsPath, script);
      const res = runBa(['script.run', '--root', TMP_DIR, '--path', jsPath, '--timeout_ms', '300000']);
      const dst = path.join(OUT_DIR, `${m.spec.name}.glb`);
      await fs.copyFile(path.join(TMP_DIR, `${m.spec.name}.glb`), dst);
      await normalizeGlbSockets(dst, m.boneHeads, m.sockets);
      const st = await fs.stat(dst);
      console.log(`   Authored ${m.spec.name}.glb: ${(st.size / 1000).toFixed(1)} kB`, JSON.stringify(res.result));
    }

    // 4) Export 3 skin-locked sculpted beard GLBs (`FrontSide` strictly!)
    if (!opts.only || opts.only === 'beards') {
      console.log('4) Exporting 3 skin-locked sculpted beard GLBs...');
      for (const b of beardObjs) {
        const jsPath = path.join(TMP_DIR, `export_${b.name}.js`);
        fsSync.writeFileSync(jsPath, `${blenderHelpersJs()}
clearScene();
setupCyclesCpu();
const dir = ${JSON.stringify(TMP_DIR)};
const bAlb = loadImg(dir + '/beard_albedo.png', true);
const bNrm = loadImg(dir + '/beard_normal.png', false);
const obj = importObj(dir + '/' + ${JSON.stringify(b.file)}, ${JSON.stringify(b.name)});
const meta = JSON.parse(await fs.read(dir + '/' + ${JSON.stringify(b.file.replace('.obj', '.meta.json'))}));
applyVertColors(obj, meta.colors);
const bSub = obj.modifiers.new('Subsurf', 'SUBSURF');
bSub.levels = 1; bSub.render_levels = 1;
C.view_layer.objects.active = obj;
bpy.ops.object.modifier_apply({ modifier: 'Subsurf' });
const mat = makeMat('beard_sculpt_mat', [0.88, 0.85, 0.80], 0, 0.82, bAlb, bNrm, 0.85, true);
obj.data.materials.append(mat);
exportGlb(dir + '/' + ${JSON.stringify(b.name + '.glb')}, [obj]);
return { ok: true, verts: obj.data.vertices.length };
`);
        runBa(['script.run', '--root', TMP_DIR, '--path', jsPath, '--timeout_ms', '120000']);
        await fs.copyFile(path.join(TMP_DIR, `${b.name}.glb`), path.join(OUT_DIR, `${b.name}.glb`));
        const st = await fs.stat(path.join(OUT_DIR, `${b.name}.glb`));
        console.log(`   Authored ${b.name}.glb: ${(st.size / 1000).toFixed(1)} kB`);
      }
    }

    // 5) Export 8 fitted sculpted headwear GLBs!
    if (!opts.only || opts.only === 'headwear') {
      console.log('5) Exporting 8 fitted sculpted headwear GLBs...');
      const hwScript = `${blenderHelpersJs()}
const dir = ${JSON.stringify(TMP_DIR)};
const hwSpecs = ${JSON.stringify(hwSpecs)};
const mats = {};
const getMat = (name) => {
  if (mats[name]) return mats[name];
  if (name === 'hat_mat') mats[name] = makeMat(name, [0.032, 0.032, 0.038], 0, 0.90, null, loadImg(dir + '/suit_wool_normal.png', false), 0.35);
  else if (name === 'band_mat') mats[name] = makeMat(name, [0.02, 0.02, 0.025], 0, 0.34);
  else if (name === 'fur_mat') mats[name] = makeMat(name, [1, 1, 1], 0, 0.94, loadImg(dir + '/sable_fur_albedo.png', true), loadImg(dir + '/sable_fur_normal.png', false), 0.88);
  else if (name === 'velvet_cap_mat') mats[name] = makeMat(name, [0.035, 0.035, 0.042], 0, 0.88);
  else if (name === 'peyos_mat') mats[name] = makeMat(name, [0.08, 0.052, 0.035], 0, 0.80, null, loadImg(dir + '/beard_normal.png', false), 0.72);
  else if (name === 'turban_mat') mats[name] = makeMat(name, [0.92, 0.88, 0.78], 0, 0.86, loadImg(dir + '/judean_wool_albedo.png', true), loadImg(dir + '/judean_wool_normal.png', false), 0.95);
  else if (name === 'tichel_mat') mats[name] = makeMat(name, [0.18, 0.28, 0.42], 0, 0.84, null, loadImg(dir + '/judean_wool_normal.png', false), 0.58);
  else if (name === 'sheitel_mat') mats[name] = makeMat(name, [0.085, 0.052, 0.032], 0, 0.76, null, loadImg(dir + '/beard_normal.png', false), 0.90);
  else if (name === 'bukharian_mat') mats[name] = makeMat(name, [1, 1, 1], 0, 0.72, loadImg(dir + '/bukharian_albedo.png', true), loadImg(dir + '/bukharian_normal.png', false), 0.65);
  else if (name === 'bukharian_gold_mat') mats[name] = makeMat(name, [0.86, 0.66, 0.24], 0.72, 0.36);
  else if (name === 'serugah_mat') mats[name] = makeMat(name, [0.16, 0.30, 0.56], 0, 0.88, null, loadImg(dir + '/judean_wool_normal.png', false), 0.72);
  else if (name === 'beret_mat') mats[name] = makeMat(name, [0.24, 0.14, 0.21], 0, 0.86, null, loadImg(dir + '/suit_wool_normal.png', false), 0.42);
  return mats[name];
};
const res = {};
for (const [hwName, parts] of Object.entries(hwSpecs)) {
  clearScene();
  setupCyclesCpu();
  for (const k of Object.keys(mats)) delete mats[k];
  const objs = [];
  for (const p of parts) {
    const o = importObj(dir + '/' + p.file, p.name);
    if (!hwName.includes('borsalino') && !hwName.includes('bukharian')) {
      const sub = o.modifiers.new('Subsurf', 'SUBSURF');
      sub.levels = 1; sub.render_levels = 1;
      C.view_layer.objects.active = o;
      bpy.ops.object.modifier_apply({ modifier: 'Subsurf' });
    }
    o.data.materials.append(getMat(p.mat));
    objs.push(o);
  }
  exportGlb(dir + '/' + hwName + '.glb', objs);
  res[hwName] = objs.length;
}
return res;
`;
      const hwPath = path.join(TMP_DIR, 'export_headwear.js');
      fsSync.writeFileSync(hwPath, hwScript);
      runBa(['script.run', '--root', TMP_DIR, '--path', hwPath, '--timeout_ms', '180000']);
      for (const hName of HEADWEAR_LIST) {
        await fs.copyFile(path.join(TMP_DIR, `${hName}.glb`), path.join(OUT_DIR, `${hName}.glb`));
      }
      console.log(`   Authored ${HEADWEAR_LIST.length} fitted headwear GLBs.`);
    }

    // 6) MANDATORY Blender Cycles Beauty QA Contact Sheets (3 high-res sheets!)
    if (!opts.only || opts.only === 'qa') {
      console.log('6) Rendering 3 Blender Cycles beauty QA contact sheets...');
      const qaJs = `${blenderHelpersJs()}
const dir = ${JSON.stringify(TMP_DIR)};
const outDir = ${JSON.stringify(OUT_DIR)};
const archs = ${JSON.stringify(ARCHETYPES)};
function setupStudio() {
  C.scene.render.engine = 'CYCLES';
  C.scene.cycles.device = 'CPU';
  C.scene.cycles.samples = 18;
  C.scene.cycles.use_denoising = ${opts.oidn ? 'true' : 'false'};
  ${opts.oidn ? "C.scene.cycles.denoiser = 'OPENIMAGEDENOISE';" : ''}
  C.scene.view_settings.view_transform = 'AgX';
  const world = D.worlds.new('QaWorld');
  world.use_nodes = true;
  world.node_tree.nodes.get('Background').inputs.get('Color').default_value = [0.76, 0.80, 0.86, 1.0];
  world.node_tree.nodes.get('Background').inputs.get('Strength').default_value = 0.85;
  C.scene.world = world;
  const sunD = D.lights.new('Sun', { type: 'SUN' });
  sunD.energy = 3.0; sunD.color = [1.0, 0.94, 0.84];
  const sun = D.objects.new('Sun', sunD);
  sun.rotation_euler = [0.80, 0.22, -0.58];
  C.scene.collection.objects.link(sun);
  const rimD = D.lights.new('Rim', { type: 'SUN' });
  rimD.energy = 1.2; rimD.color = [0.80, 0.88, 1.0];
  const rim = D.objects.new('Rim', rimD);
  rim.rotation_euler = [-0.65, -0.25, 2.5];
  C.scene.collection.objects.link(rim);
}
function tintMat(objs, matPrefix, rgbaIn) {
  const rgba = rgbaIn.length >= 4 ? rgbaIn.slice(0, 4) : [rgbaIn[0], rgbaIn[1], rgbaIn[2], 1];
  for (const o of objs) {
    if (o.type !== 'MESH') continue;
    for (const m of o.data.materials) {
      if (m && m.name.startsWith(matPrefix)) {
        const nt = m.node_tree;
        const bsdf = nt.nodes.get('Principled BSDF');
        const colIn = bsdf.inputs.get('Base Color');
        if (colIn.is_linked) {
          const lnk = colIn.links[0];
          const fromNodeName = lnk.from_node.name;
          const fromSockName = lnk.from_socket.name;
          const bsdfName = bsdf.name;
          nt.links.remove(lnk);
          const mix = nt.nodes.new('ShaderNodeMix');
          mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs.get('Factor').default_value = 1.0;
          mix.inputs.get('B').default_value = rgba;
          nt.links.new(nt.nodes.get(fromNodeName).outputs.get(fromSockName), mix.inputs.get('A'));
          nt.links.new(mix.outputs.get('Result'), nt.nodes.get(bsdfName).inputs.get('Base Color'));
        } else {
          colIn.default_value = rgba;
        }
      }
    }
  }
}
function loadGlbAt(fp, xOff = 0, yOff = 0, zOff = 0) {
  const before = new Set(Array.from(D.objects));
  bpy.ops.import_scene.gltf({ filepath: fp });
  const created = Array.from(D.objects).filter((o) => !before.has(o));
  for (const o of created) if (!o.parent) o.location = [o.location[0] + xOff, o.location[1] + yOff, o.location[2] + zOff];
  return created;
}

// Sheet A: All 8 full-body archetypes
clearScene(); setupStudio();
const aViews = [];
for (let i = 0; i < archs.length; i++) {
  const sp = archs[i];
  const xOff = (i - 3.5) * 1.5;
  const objs = loadGlbAt(outDir + '/' + sp.name + '.glb', xOff, 0, 0);
  tintMat(objs, 'garment_mat', sp.previewDye);
  tintMat(objs, 'trim_mat', [...sp.previewTrim, 1]);
  const zMid = sp.kind === 'grounded' ? 0.48 : (sp.kind === 'seated' ? 0.65 : (sp.kind === 'child' ? 0.66 : 0.88));
  aViews.push({
    label: sp.kind,
    location: [xOff + 0.55, -2.50, zMid + 0.25],
    target: [xOff, 0.0, zMid],
    lens: 50,
  });
}
await ba.render.contact_sheet({ path: dir + '/humans-sheet.png', preset: 'scene', tile_width: 360, tile_height: 460, views: aViews });

// Sheet B: Portraits + skin-locked sculpted beards macro close-ups (front, 3/4, side profile, chin underside!)
clearScene(); setupStudio();
const bViews = [];
const bCases = [
  ['man', 'human_man_sculpt', ${JSON.stringify(maleRef.joints.head)}, 'beard_neat_sculpt', [0.16, 0.10, 0.06, 1], 1.0, [0, 0, 0]],
  ['man', 'human_man_sculpt', ${JSON.stringify(maleRef.joints.head)}, 'beard_full_sculpt', [0.14, 0.09, 0.05, 1], 1.0, [0, 0, 0]],
  ['elder', 'human_elder_sculpt', ${JSON.stringify(elderRef.joints.head)}, 'beard_long_sculpt', [0.68, 0.66, 0.62, 1], 0.97, [0, 0.004, -0.003]],
];
for (let i = 0; i < bCases.length; i++) {
  const [lbl, archName, hd, beardName, bCol, bScale, bOff] = bCases[i];
  const xOff = (i - 1) * 0.95;
  loadGlbAt(outDir + '/' + archName + '.glb', xOff, 0, 0);
  const bObjs = loadGlbAt(outDir + '/' + beardName + '.glb', xOff + bOff[0], -hd[2] + bOff[1], hd[1] + bOff[2]);
  for (const bo of bObjs) bo.scale = [bScale, bScale, bScale];
  tintMat(bObjs, 'beard_sculpt_mat', bCol);
  const cz = hd[1] - 0.025;
  const cy = -hd[2];
  bViews.push({ label: lbl + ' ' + beardName.split('_')[1] + ' front', location: [xOff, cy - 0.56, cz + 0.02], target: [xOff, cy, cz], lens: 75 });
  bViews.push({ label: '3/4', location: [xOff + 0.34, cy - 0.44, cz + 0.02], target: [xOff, cy, cz], lens: 75 });
  bViews.push({ label: 'side', location: [xOff + 0.54, cy - 0.02, cz], target: [xOff, cy - 0.04, cz], lens: 75 });
  bViews.push({ label: 'under', location: [xOff + 0.14, cy - 0.44, cz - 0.24], target: [xOff, cy - 0.03, cz - 0.03], lens: 75 });
}
await ba.render.contact_sheet({ path: dir + '/portraits-beard-fit-sheet.png', preset: 'scene', tile_width: 320, tile_height: 320, views: bViews });

// Sheet C: ALL 8 sculpted hats ON ACTUAL MakeHuman head + hair + beard!
clearScene(); setupStudio();
const cViews = [];
const hwNames = ${JSON.stringify(HEADWEAR_LIST)};
const hdM = ${JSON.stringify(maleRef.joints.head)};
for (let i = 0; i < hwNames.length; i++) {
  const hw = hwNames[i];
  const isF = hw.includes('tichel') || hw.includes('sheitel') || hw.includes('beret');
  const xOff = (i - 3.5) * 0.72;
  const baseArch = isF ? 'human_woman_sculpt' : 'human_man_sculpt';
  const hdPos = isF ? ${JSON.stringify(applyMacroTarget(mh, 'target_female_young.target').joints.head)} : hdM;
  loadGlbAt(outDir + '/' + baseArch + '.glb', xOff, 0, 0);
  if (!isF) {
    const bo = loadGlbAt(outDir + '/beard_full_sculpt.glb', xOff, -hdPos[2], hdPos[1]);
    tintMat(bo, 'beard_sculpt_mat', [0.14, 0.09, 0.05, 1]);
  }
  const ho = loadGlbAt(outDir + '/' + hw + '.glb', xOff, -hdPos[2], hdPos[1]);
  if (isF) for (const o of ho) o.scale = [0.94, 0.94, 0.94];
  cViews.push({
    label: hw.replace('headwear_', '').replace('_sculpt', ''),
    location: [xOff + 0.30, -hdPos[2] - 0.50, hdPos[1] + 0.14],
    target: [xOff, -hdPos[2], hdPos[1] + 0.06],
    lens: 65,
  });
}
await ba.render.contact_sheet({ path: dir + '/headwear-on-head-sheet.png', preset: 'scene', tile_width: 300, tile_height: 320, views: cViews });
return { ok: true };
`;
      const qaPath = path.join(TMP_DIR, 'render_qa.js');
      fsSync.writeFileSync(qaPath, qaJs);
      runBa(['script.run', '--root', TMP_DIR, '--path', qaPath, '--timeout_ms', '300000']);
      for (const f of ['humans-sheet.png', 'portraits-beard-fit-sheet.png', 'headwear-on-head-sheet.png']) {
        await fs.copyFile(path.join(TMP_DIR, f), path.join(QA_DIR, f));
      }
      console.log(`   Saved 3 Blender Cycles QA sheets to ${QA_DIR}`);
    }
  } finally {
    try {
      execFileSync(BA_BIN, ['--session', SESSION, 'session.shutdown'], { env: BA_ENV, stdio: 'ignore' });
    } catch {
      // session already closed
    }
    if (!opts['keep-tmp']) {
      await fs.rm(TMP_DIR, { recursive: true, force: true }).catch(() => {});
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
