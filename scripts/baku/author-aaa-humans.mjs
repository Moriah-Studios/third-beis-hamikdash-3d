#!/usr/bin/env node
/**
 * Author 8 TRUE AAA sculpted, rigged, photoreal-portrait-projected MakeHuman CC0 character masters,
 * 8 skin-locked ethnicity-matched sculpted beard masters, 8 fitted headwear masters,
 * and 5 reusable 512x512 MakeHuman-UV heritage skin maps (`public/textures/mh-skin-*.webp`).
 *
 * Source anatomical base assets (cached by `scripts/baku/fetch-makehuman-cc0.mjs` in `<tmpdir>/mh-cc0/` or `MH_CC0_DIR`):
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
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_DIR = path.join(ROOT, 'assets-src/models');
const TEX_DIR = path.join(ROOT, 'public/textures');
const MH_DIR = process.env.MH_CC0_DIR || path.join(os.tmpdir(), 'mh-cc0');
const SRC_TEX_DIR = path.join(os.tmpdir(), 'aaa-tex-src');
const QA_DIR = path.join(os.tmpdir(), 'baku-humans-qa');
/** Scratch folder of this run. `run()` makes it and removes it. */
let TMP_DIR = '';
const SESSION = 'author-humans';
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync('/home/ml/.local/bin/ba') ? '/home/ml/.local/bin/ba' : 'ba');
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

// Measured normalized landmarks (0..1, top-down y) from `<tmpdir>/mh-cc0/grid-portrait-*.png`.
const PORTRAIT_LANDMARKS = {
  man: { file: 'portrait-man.png', lx: 0.390, rx: 0.608, ey: 0.418, cy: 0.805, cheekRGB: [194, 152, 126], hairRGB: [38, 28, 22] },
  elder: { file: 'portrait-elder.png', lx: 0.383, rx: 0.615, ey: 0.435, cy: 0.850, cheekRGB: [186, 146, 120], hairRGB: [132, 128, 122] },
  woman: { file: 'portrait-woman.png', lx: 0.388, rx: 0.612, ey: 0.445, cy: 0.808, cheekRGB: [198, 160, 134], hairRGB: [40, 29, 23] },
};

const ARCHETYPES = [
  { name: 'human_man_sculpt', kind: 'man', target: 'target_male_young.target', extraTargets: [], skinFile: 'mh-skin-ashkenazi.webp', garment: 'robe', skirtY: 0.25, sleeveEnd: 0.22, previewDye: [0.80, 0.74, 0.62, 1], previewTrim: [0.24, 0.34, 0.50, 1], hairCol: [0.10, 0.07, 0.05] },
  { name: 'human_elder_sculpt', kind: 'elder', target: 'target_male_old.target', extraTargets: [], skinFile: 'mh-skin-elder.webp', garment: 'robe', skirtY: 0.22, sleeveEnd: 0.22, previewDye: [0.30, 0.38, 0.52, 1], previewTrim: [0.58, 0.46, 0.30, 1], hairCol: [0.46, 0.44, 0.42] },
  { name: 'human_woman_sculpt', kind: 'woman', target: 'target_female_young.target', extraTargets: [], skinFile: 'mh-skin-woman.webp', garment: 'dress', skirtY: 0.11, sleeveEnd: 0.22, previewDye: [0.44, 0.24, 0.34, 1], previewTrim: [0.68, 0.60, 0.48, 1], hairCol: [0.12, 0.08, 0.06] },
  { name: 'human_child_sculpt', kind: 'child', target: 'target_male_child.target', extraTargets: [], skinFile: 'mh-skin-woman.webp', garment: 'robe', skirtY: 0.20, sleeveEnd: 0.24, previewDye: [0.26, 0.44, 0.34, 1], previewTrim: [0.62, 0.50, 0.32, 1], hairCol: [0.12, 0.08, 0.05] },
  { name: 'human_man_suit_sculpt', kind: 'suit', target: 'target_male_young.target', extraTargets: [], skinFile: 'mh-skin-ashkenazi.webp', garment: 'suit', skirtY: 0.72, sleeveEnd: 0.06, previewDye: [0.14, 0.17, 0.24, 1], previewTrim: [0.10, 0.12, 0.18, 1], hairCol: [0.10, 0.07, 0.05] },
  { name: 'human_man_kapote_sculpt', kind: 'kapote', target: 'target_male_young.target', extraTargets: [], skinFile: 'mh-skin-ashkenazi.webp', garment: 'kapote', skirtY: 0.30, sleeveEnd: 0.06, previewDye: [0.10, 0.10, 0.13, 1], previewTrim: [0.08, 0.08, 0.10, 1], hairCol: [0.10, 0.07, 0.05] },
  { name: 'human_seated_sculpt', kind: 'seated', target: 'target_male_old.target', extraTargets: [], skinFile: 'mh-skin-elder.webp', garment: 'seated_robe', skirtY: 0.11, sleeveEnd: 0.12, previewDye: [0.28, 0.35, 0.48, 1], previewTrim: [0.56, 0.44, 0.28, 1], hairCol: [0.46, 0.44, 0.42] },
  { name: 'human_seated_suit_sculpt', kind: 'seated_suit', target: 'target_male_young.target', extraTargets: [], skinFile: 'mh-skin-ashkenazi.webp', garment: 'seated_suit', skirtY: 0.72, sleeveEnd: 0.06, previewDye: [0.14, 0.17, 0.24, 1], previewTrim: [0.10, 0.12, 0.18, 1], hairCol: [0.10, 0.07, 0.05] },
  { name: 'human_seated_woman_sculpt', kind: 'seated_woman', target: 'target_female_young.target', extraTargets: [], skinFile: 'mh-skin-woman.webp', garment: 'seated_woman', skirtY: 0.11, sleeveEnd: 0.22, previewDye: [0.36, 0.20, 0.30, 1], previewTrim: [0.68, 0.60, 0.48, 1], hairCol: [0.12, 0.08, 0.06] },
  { name: 'human_grounded_sculpt', kind: 'grounded', target: 'target_male_young.target', extraTargets: [['target_african_male_young.target', 0.35]], skinFile: 'mh-skin-sephardi.webp', garment: 'grounded_robe', skirtY: 0.04, sleeveEnd: 0.16, previewDye: [0.54, 0.42, 0.30, 1], previewTrim: [0.78, 0.72, 0.60, 1], hairCol: [0.10, 0.07, 0.05] },
];

const HERITAGE_FACE_SPECS = [
  {
    key: 'ashkenazi', outFile: 'mh-skin-ashkenazi.webp', srcFile: 'face-ashkenazi-man.webp',
    target: 'target_male_young.target', extraTargets: [], isWoman: false,
    cx: 512, halfIpd: 103, brow: 385, eye: 431, noseBase: 588, mouth: 660,
    cheekRGB: [214, 156, 135], hairRootRGB: [72, 54, 42],
  },
  {
    key: 'sephardi', outFile: 'mh-skin-sephardi.webp', srcFile: 'face-sephardi-man.webp',
    target: 'target_male_young.target', extraTargets: [], isWoman: false,
    cx: 511, halfIpd: 118, brow: 368, eye: 418, noseBase: 578, mouth: 672,
    cheekRGB: [200, 133, 108], hairRootRGB: [56, 42, 34],
  },
  {
    key: 'teimani', outFile: 'mh-skin-teimani.webp', srcFile: 'face-ethiopian-teimani-man.webp',
    target: 'target_male_young.target', extraTargets: [['target_african_male_young.target', 0.35]], isWoman: false,
    cx: 513, halfIpd: 108, brow: 385, eye: 431, noseBase: 588, mouth: 662,
    cheekRGB: [169, 107, 78], hairRootRGB: [44, 34, 28],
  },
  {
    key: 'ethiopian', outFile: 'mh-skin-ethiopian.webp', srcFile: 'face-ethiopian-teimani-man.webp',
    target: 'target_male_young.target', extraTargets: [['target_african_male_young.target', 0.85]], isWoman: false,
    cx: 513, halfIpd: 108, brow: 385, eye: 431, noseBase: 588, mouth: 662,
    cheekRGB: [124, 78, 54], hairRootRGB: [26, 20, 16],
  },
  {
    key: 'elder', outFile: 'mh-skin-elder.webp', srcFile: 'face-elder-sage.webp',
    target: 'target_male_old.target', extraTargets: [], isWoman: false,
    cx: 511, halfIpd: 119, brow: 384, eye: 432, noseBase: 598, mouth: 682,
    cheekRGB: [212, 156, 132], hairRootRGB: [152, 146, 138],
  },
  {
    key: 'woman', outFile: 'mh-skin-woman.webp', srcFile: 'face-woman-modest.webp',
    target: 'target_female_young.target', extraTargets: [], isWoman: true,
    cx: 506, halfIpd: 121, brow: 366, eye: 416, noseBase: 580, mouth: 688,
    cheekRGB: [224, 164, 143], hairRootRGB: [62, 46, 38],
  },
];

const BEARD_LIST = [
  { name: 'beard_stubble_sculpt',   swell: 0.0040, sideSwell: 0.65, mustacheSwell: 0.0020, hang: 0.002, hangWidth: 0.072, jawHangZ: 0.056, minZ: 0.034, taper: 0.35, boxBottom: 0.00, bottomFlare: 0.00, chinForward: -0.04, lockAmp: 0.0006, lockFreq: 250, cheekRise: 0.004, cheekLineDrop: 0.018, cheekTopOffset: -0.012, curlMode: 'straight', tex: 'straight', lockCount: 0,  lockLen: 0.0,   mustWings: 0.45 },
  { name: 'beard_neat_sculpt',      swell: 0.0095, sideSwell: 0.90, mustacheSwell: 0.0038, hang: 0.014, hangWidth: 0.080, jawHangZ: 0.042, taper: 0.22, boxBottom: 0.55, bottomFlare: 0.10, chinForward: -0.02, lockAmp: 0.0012, lockFreq: 215, cheekRise: 0.016, cheekLineDrop: 0.008, cheekTopOffset: -0.004, curlMode: 'straight', tex: 'straight', lockCount: 7,  lockLen: 0.018, mustWings: 0.72 },
  { name: 'beard_ethiopian_sculpt', swell: 0.0135, sideSwell: 1.08, mustacheSwell: 0.0042, hang: 0.018, hangWidth: 0.082, jawHangZ: 0.032, taper: 0.16, boxBottom: 0.70, bottomFlare: 0.16, chinForward:  0.02, lockAmp: 0.0026, lockFreq: 320, cheekRise: 0.016, cheekLineDrop: 0.007, cheekTopOffset: -0.004, curlMode: 'coiled',   tex: 'coiled',   lockCount: 0,  lockLen: 0.0,   mustWings: 0.72 },
  { name: 'beard_sephardi_sculpt',  swell: 0.0138, sideSwell: 0.74, mustacheSwell: 0.0056, hang: 0.044, hangWidth: 0.068, jawHangZ: 0.052, taper: 0.65, boxBottom: 0.00, bottomFlare: 0.02, chinForward: -0.02, lockAmp: 0.0018, lockFreq: 205, cheekRise: 0.012, cheekLineDrop: 0.014, cheekTopOffset: -0.007, curlMode: 'straight', tex: 'straight', lockCount: 11, lockLen: 0.038, mustWings: 1.05 },
  { name: 'beard_teimani_sculpt',   swell: 0.0150, sideSwell: 0.86, mustacheSwell: 0.0048, hang: 0.052, hangWidth: 0.078, jawHangZ: 0.042, taper: 0.30, boxBottom: 0.22, bottomFlare: 0.20, chinForward:  0.02, lockAmp: 0.0025, lockFreq: 235, cheekRise: 0.014, cheekLineDrop: 0.012, cheekTopOffset: -0.006, curlMode: 'teimani',  tex: 'teimani',  withSimanim: true, lockCount: 13, lockLen: 0.046, mustWings: 0.88 },
  { name: 'beard_full_sculpt',      swell: 0.0195, sideSwell: 1.22, mustacheSwell: 0.0060, hang: 0.062, hangWidth: 0.090, jawHangZ: 0.028, taper: 0.22, boxBottom: 0.38, bottomFlare: 0.30, chinForward:  0.06, lockAmp: 0.0026, lockFreq: 185, cheekRise: 0.028, cheekLineDrop: -0.003, cheekTopOffset:  0.004, curlMode: 'wavy',    tex: 'straight', lockCount: 16, lockLen: 0.058, mustWings: 1.05 },
  { name: 'beard_chassidic_sculpt', swell: 0.0265, sideSwell: 1.46, mustacheSwell: 0.0085, hang: 0.096, hangWidth: 0.096, jawHangZ: 0.020, taper: 0.10, boxBottom: 0.88, bottomFlare: 0.46, chinForward:  0.10, lockAmp: 0.0036, lockFreq: 165, cheekRise: 0.036, cheekLineDrop: -0.009, cheekTopOffset:  0.009, curlMode: 'wavy',    tex: 'straight', lockCount: 22, lockLen: 0.088, mustWings: 1.32 },
  { name: 'beard_long_sculpt',      swell: 0.0260, sideSwell: 1.28, mustacheSwell: 0.0082, hang: 0.140, hangWidth: 0.094, jawHangZ: 0.024, taper: 0.18, boxBottom: 0.48, bottomFlare: 0.36, chinForward:  0.07, lockAmp: 0.0040, lockFreq: 165, cheekRise: 0.034, cheekLineDrop: -0.007, cheekTopOffset:  0.007, curlMode: 'wavy',    tex: 'straight', lockCount: 24, lockLen: 0.125, twinWave: true, mustWings: 1.28 },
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

  // Load MakeHuman exact hand + finger vertex set and raw 30-phalanx weights for natural curled hand pre-pass
  const exactHandSet = new Set();
  const fingerWeights = Array.from({ length: verts.length }, () => null);
  for (const [bName, entries] of Object.entries(wRaw)) {
    if (/^(hand|thumb|index|middle|ring|pinky)_/.test(bName)) {
      for (const [vi, wt] of (entries || [])) if (wt > 0.25) exactHandSet.add(vi);
    }
    if (/^(thumb|index|middle|ring|pinky)_0[1-3]_[lr]$/.test(bName)) {
      for (const [vi, wt] of (entries || [])) {
        if (vi >= 0 && vi < verts.length && wt > 1e-4) {
          if (!fingerWeights[vi]) fingerWeights[vi] = {};
          fingerWeights[vi][bName] = (fingerWeights[vi][bName] || 0) + wt;
        }
      }
    }
  }
  return { verts, uvs, bodyFaces, bodySet, vg, vWeights, exactHandSet, fingerWeights, eyeV, eyeT, eyeF, eyeCloseDeltas, loadTarget };
}

/** Hierarchical LBS curl across all 30 MakeHuman phalanx bones (zero extra runtime bones or triangles). */
function applyNaturalFingerCurl(v, vg, fingerWeights) {
  const avgVg = (k) => {
    const idxs = expandRanges(vg[k]);
    let sx = 0, sy = 0, sz = 0;
    for (const i of idxs) { sx += v[i][0]; sy += v[i][1]; sz += v[i][2]; }
    return [sx / idxs.length, sy / idxs.length, sz / idxs.length];
  };
  const fingers = [
    { name: 'index', fIdx: 2, angles: [0.30, 0.40, 0.24] },
    { name: 'middle', fIdx: 3, angles: [0.40, 0.50, 0.30] },
    { name: 'ring', fIdx: 4, angles: [0.50, 0.58, 0.34] },
    { name: 'pinky', fIdx: 5, angles: [0.60, 0.64, 0.38] },
  ];
  const boneXform = {};
  const composeChain = (side, fName, fIdx, curlAxis, angles) => {
    let R = ID3;
    let t = [0, 0, 0];
    for (let ph = 1; ph <= 3; ph++) {
      const piv = avgVg(`joint-${side}-finger-${fIdx}-${ph}`);
      const pivT = add3(mulMat3Vec(R, piv), t);
      const Rloc = rotMatAxisAngle(mulMat3Vec(R, curlAxis), angles[ph - 1]);
      R = mulMat3(Rloc, R);
      t = add3(pivT, mulMat3Vec(Rloc, sub3(t, pivT)));
      boneXform[`${fName}_0${ph}_${side}`] = { R, t };
    }
  };
  for (const side of ['l', 'r']) {
    const indexMcp = avgVg(`joint-${side}-finger-2-1`);
    const midMcp = avgVg(`joint-${side}-finger-3-1`);
    const midTip = avgVg(`joint-${side}-finger-3-4`);
    const pinkyMcp = avgVg(`joint-${side}-finger-5-1`);
    const thumbMcp = avgVg(`joint-${side}-finger-1-1`);
    const thumbTip = avgVg(`joint-${side}-finger-1-4`);
    const handBase = avgVg(`joint-${side}-hand`);
    const innerPalm = add3(avgVg(`joint-${side}-hand-3`), [side === 'l' ? -0.02 : 0.02, -0.02, 0.02]);
    // Keep handBase referenced via sanity check against palm direction
    const acrossRaw = norm3(sub3(pinkyMcp, indexMcp));
    const testTipPos = add3(midMcp, mulMat3Vec(rotMatAxisAngle(acrossRaw, 0.3), sub3(midTip, midMcp)));
    const testTipNeg = add3(midMcp, mulMat3Vec(rotMatAxisAngle(acrossRaw, -0.3), sub3(midTip, midMcp)));
    const curlAxis = dist3(testTipPos, innerPalm) <= dist3(testTipNeg, innerPalm) ? acrossRaw : scale3(acrossRaw, -1);
    for (const f of fingers) {
      composeChain(side, f.name, f.fIdx, curlAxis, f.angles);
    }
    const thumbDir = norm3(sub3(thumbTip, thumbMcp));
    const rawThumbAxis = cross3(thumbDir, sub3(indexMcp, thumbMcp));
    const thumbAxis0 = Math.hypot(rawThumbAxis[0], rawThumbAxis[1], rawThumbAxis[2]) > 1e-6
      ? norm3(rawThumbAxis)
      : norm3(sub3(indexMcp, handBase));
    const tPos = add3(thumbMcp, mulMat3Vec(rotMatAxisAngle(thumbAxis0, 0.3), sub3(thumbTip, thumbMcp)));
    const tNeg = add3(thumbMcp, mulMat3Vec(rotMatAxisAngle(thumbAxis0, -0.3), sub3(thumbTip, thumbMcp)));
    const thumbAxis = dist3(tPos, indexMcp) <= dist3(tNeg, indexMcp) ? thumbAxis0 : scale3(thumbAxis0, -1);
    composeChain(side, 'thumb', 1, thumbAxis, [0.18, 0.24, 0.16]);
  }
  for (let i = 0; i < v.length; i++) {
    const fw = fingerWeights[i];
    if (!fw) continue;
    const p0 = v[i];
    let wSum = 0;
    let sx = 0, sy = 0, sz = 0;
    for (const [bName, w] of Object.entries(fw)) {
      const xf = boneXform[bName];
      if (!xf) continue;
      const tp = add3(mulMat3Vec(xf.R, p0), xf.t);
      sx += tp[0] * w;
      sy += tp[1] * w;
      sz += tp[2] * w;
      wSum += w;
    }
    if (wSum <= 0) continue;
    if (wSum >= 1) {
      v[i] = [sx / wSum, sy / wSum, sz / wSum];
    } else {
      const rem = 1 - wSum;
      v[i] = [sx + p0[0] * rem, sy + p0[1] * rem, sz + p0[2] * rem];
    }
  }
}

function applyMacroTarget(base, targetFile, extraTargets = []) {
  const v = base.verts.map((p) => [p[0], p[1], p[2]]);
  const deltas = base.loadTarget(targetFile);
  for (const [idx, dx, dy, dz] of deltas) {
    if (idx < v.length) {
      v[idx][0] += dx;
      v[idx][1] += dy;
      v[idx][2] += dz;
    }
  }
  for (const [extraFile, wt] of extraTargets) {
    if (!wt) continue;
    const eDeltas = base.loadTarget(extraFile);
    for (const [idx, dx, dy, dz] of eDeltas) {
      if (idx < v.length) {
        v[idx][0] += dx * wt;
        v[idx][1] += dy * wt;
        v[idx][2] += dz * wt;
      }
    }
  }
  let minY = Infinity;
  for (const i of base.bodySet) if (v[i][1] < minY) minY = v[i][1];
  for (let i = 0; i < v.length; i++) v[i][1] -= minY;
  applyNaturalFingerCurl(v, base.vg, base.fingerWeights);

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
function addTrouserLeg(mesh, verts, bodyIdxs, j, side, pad = 0.020, segs = 24, seated = false) {
  const isL = side === 'l';
  const hip = isL ? j.hipL : j.hipR;
  const knee = isL ? j.kneeL : j.kneeR;
  const ank = isL ? j.ankL : j.ankR;
  const bLeg = isL ? 'bone_leg_l' : 'bone_leg_r';
  const bShin = isL ? 'bone_shin_l' : 'bone_shin_r';
  const hemY = ank[1] + 0.032; // stops cleanly above bare ankle/foot (Berachos 9:5!)
  // Ascending Y (ankle hem -> hip) guarantees outward FrontSide normals in addRingLoft!
  const hipTop = seated ? [hip[0] * 0.80, hip[1] + 0.01, hip[2] - 0.04] : [hip[0] * 0.78, hip[1] + 0.04, hip[2] + 0.014];
  const upThigh = lerp3(hip, knee, 0.26);
  const stops = [
    [[ank[0], hemY, ank[2] + 0.006], 0.058 + pad * 0.60, 1.0],
    [lerp3(knee, ank, 0.48),         0.066 + pad * 0.70, 0.76],
    [knee,                           0.070 + pad * 0.75, 0.56],
    [lerp3(hip, knee, 0.66),         0.078 + pad * 0.75, 0.40],
    [[upThigh[0] * 0.90, upThigh[1], upThigh[2] + 0.014], 0.082 + pad * 0.65, 0.18],
    [hipTop,                         0.074 + pad * 0.45, 0.0],
  ];
  const denseStops = [];
  for (let i = 0; i < stops.length; i++) {
    denseStops.push(stops[i]);
    if (i < stops.length - 1) {
      const a = stops[i], b = stops[i + 1];
      denseStops.push([lerp3(a[0], b[0], 0.5), lerp(a[1], b[1], 0.5), lerp(a[2], b[2], 0.5)]);
    }
  }
  let prevU = [1, 0, 0];
  const rings = denseStops.map(([c, r, t], idx) => {
    if (!seated) {
      return {
        c, rx: r * 0.98, rz: r * 1.06,
        foldAmp: t > 0.3 ? 0.0018 : 0.0010, foldFreq: 8, phase: 0,
      };
    }
    const pPrev = denseStops[Math.max(0, idx - 1)][0];
    const pNext = denseStops[Math.min(denseStops.length - 1, idx + 1)][0];
    const tang = norm3(sub3(pNext, pPrev));
    // Project prevU orthogonal to tangent, keeping uAxis x vAxis = -tang for outward FrontSide winding
    const dotTU = dot3(prevU, tang);
    const uRaw = sub3(prevU, scale3(tang, dotTU));
    const uAxis = Math.hypot(uRaw[0], uRaw[1], uRaw[2]) > 1e-4 ? norm3(uRaw) : norm3(cross3([0, 1, 0], tang));
    const vAxis = norm3(cross3(uAxis, tang));
    prevU = uAxis;
    return {
      c, rx: r * 1.00, rz: r * 1.06, uAxis, vAxis,
      foldAmp: t > 0.3 ? 0.0018 : 0.0010, foldFreq: 8, phase: 0,
    };
  });
  addRingLoft(mesh, rings, segs, (_p, tUp) => {
    const wtS = 1 - smoothstep(tUp, 0.32, 0.56);
    if (wtS <= 0.01) return { [bLeg]: 1.0 };
    if (wtS >= 0.99) return { [bShin]: 1.0 };
    return { [bLeg]: 1 - wtS, [bShin]: wtS };
  }, { uScale: 1.6, vScale: 2.0 });
}

/** Smoothly draped box/rib along a curve of 3D points (lapels, gartel ends, necktie, shawls). */
function addStrapMesh(mesh, centerPts, widths, thickness, wFn, segsAround = 10, initOut = [0, 0, 1], outDirs = null, colorFn = null) {
  let prevSide = null;
  const rings = centerPts.map((c, idx) => {
    const prev = centerPts[Math.max(0, idx - 1)];
    const next = centerPts[Math.min(centerPts.length - 1, idx + 1)];
    const tangent = norm3(sub3(next, prev));
    let side, out;
    if (outDirs && outDirs[idx]) {
      const outRaw = outDirs[idx];
      let projOut = sub3(outRaw, scale3(tangent, dot3(outRaw, tangent)));
      if (Math.hypot(projOut[0], projOut[1], projOut[2]) < 1e-4) projOut = initOut;
      out = norm3(projOut);
      side = norm3(cross3(tangent, out));
      prevSide = side;
    } else {
      if (!prevSide) {
        side = cross3(tangent, initOut);
        if (Math.hypot(side[0], side[1], side[2]) < 1e-4) side = cross3(tangent, [0, 1, 0]);
        side = norm3(side);
      } else {
        const proj = dot3(prevSide, tangent);
        side = sub3(prevSide, scale3(tangent, proj));
        if (Math.hypot(side[0], side[1], side[2]) < 1e-4) side = cross3(tangent, initOut);
        side = norm3(side);
      }
      prevSide = side;
      out = norm3(cross3(side, tangent));
    }
    const tIdx = idx / Math.max(1, centerPts.length - 1);
    return {
      c,
      rx: widths[idx] * 0.5,
      rz: Array.isArray(thickness) ? thickness[idx] * 0.5 : thickness * 0.5,
      uAxis: side,
      vAxis: out,
      foldAmp: 0.0004, foldFreq: 4,
      col: mesh.colors ? (a) => (colorFn ? colorFn(tIdx, 0.5 + 0.5 * Math.cos(a)) : [1, 1, 1]) : undefined,
    };
  });
  addRingLoft(mesh, rings, segsAround, wFn, { capStart: true, capEnd: true, uScale: 1.0, vScale: 2.0 });
}

/**
 * Twist-free sculpted beard hair lock/clump along an arbitrary 3D curve (horizontal mustache wings
 * to vertical cascading chin locks) with tapered width+thickness and smooth root->mid->tip AO.
 */
function addBeardLock(mesh, pts, widths, thicknesses, colRoot, colMid, colTip, segs = 6) {
  const startV = mesh.verts.length;
  const rings = pts.map((c, idx) => {
    const prev = pts[Math.max(0, idx - 1)];
    const next = pts[Math.min(pts.length - 1, idx + 1)];
    const tangent = norm3(sub3(next, prev));
    const outRef = norm3([c[0] * 1.1, 0.12, Math.max(0.03, c[2])]);
    let side = cross3(tangent, outRef);
    if (Math.hypot(side[0], side[1], side[2]) < 1e-4) side = cross3(tangent, [0, 1, 0]);
    side = norm3(side);
    const out = norm3(cross3(side, tangent));
    const t = idx / Math.max(1, pts.length - 1);
    const colVal = t < 0.45 ? lerp(colRoot, colMid, t / 0.45) : lerp(colMid, colTip, (t - 0.45) / 0.55);
    return {
      c,
      rx: widths[idx] * 0.5,
      rz: thicknesses[idx] * 0.5,
      uAxis: side,
      vAxis: out,
      col: () => [colVal, colVal, colVal],
    };
  });
  addRingLoft(mesh, rings, segs, null, { capStart: true, capEnd: true, uScale: 1.0, vScale: 6.0 });
  // Map lock UVs cleanly to vertical strand flow (u around perimeter, v root -> tip)
  const nRings = pts.length;
  const stride = segs + 1;
  for (let ri = 0; ri < nRings; ri++) {
    const vCoord = 1 - ri / Math.max(1, nRings - 1);
    for (let j = 0; j < stride; j++) {
      const idx = startV + ri * stride + j;
      if (idx < mesh.uvs.length) mesh.uvs[idx] = [0.2 + (j / segs) * 0.6, vCoord];
    }
  }
}

/**
 * Extract an anatomical cloth shell directly from posed MakeHuman `body` topology!
 * Preserves real sloping shoulders, clavicles, deltoids, sleeves, waist, and hips — ZERO boxy shelves!
 */
function extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, faceFilter, offsetFn, smoothIters = 4, uvCenter = [0, 0], snapBorderFn = null, minCompFaces = 20, keepLargestOnly = false) {
  const rawKept = bodyFaces.filter((f) => faceFilter(f));
  // Connected-component filter: drop disconnected floating wrist/collar scraps (< minCompFaces)
  const vToFaces = new Map();
  for (let fi = 0; fi < rawKept.length; fi++) {
    for (const vi of rawKept[fi].v) {
      let arr = vToFaces.get(vi);
      if (!arr) { arr = []; vToFaces.set(vi, arr); }
      arr.push(fi);
    }
  }
  const visited = new Uint8Array(rawKept.length);
  const comps = [];
  for (let fi = 0; fi < rawKept.length; fi++) {
    if (visited[fi]) continue;
    const comp = [];
    const stack = [fi];
    visited[fi] = 1;
    while (stack.length) {
      const cur = stack.pop();
      comp.push(cur);
      for (const vi of rawKept[cur].v) {
        for (const nb of (vToFaces.get(vi) || [])) {
          if (!visited[nb]) { visited[nb] = 1; stack.push(nb); }
        }
      }
    }
    if (comp.length >= minCompFaces) comps.push(comp);
  }
  const kept = [];
  if (keepLargestOnly && comps.length > 0) {
    comps.sort((a, b) => b.length - a.length);
    for (const idx of comps[0]) kept.push(rawKept[idx]);
  } else {
    for (const comp of comps) {
      for (const idx of comp) kept.push(rawKept[idx]);
    }
  }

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
    const isB = borderV.has(vi);
    const off = offsetFn(p, vi, isB);
    let np = add3(p, scale3(n, off));
    if (isB && snapBorderFn) np = snapBorderFn(np, vi, p);
    const id = mesh.verts.length;
    vMap.set(vi, id);
    origArr.push(vi);
    posArr.push(np);
    mesh.verts.push(np);
    mesh.uvs.push([Math.atan2(p[0] - uvCenter[0], -(p[2] - uvCenter[1])) / Math.PI * 1.4 + 0.5, p[1] * 2.4]);
    mesh.weights.push(vWeights[vi]);
  }
  // Smooth displaced cloth vertices & open borders for razor-clean tailored hems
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
        const k = isB ? 0.36 : 0.38;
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
  // Fill empty bins by circular linear interpolation between nearest populated CCW/CW bins
  const populated = [];
  for (let i = 0; i < segs; i++) if (radii[i] > 0.05) populated.push(i);
  const filled = new Array(segs);
  if (populated.length === 0) {
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU;
      filled[i] = Math.hypot(minRx * Math.cos(a), minRz * Math.sin(a));
    }
  } else {
    for (let i = 0; i < segs; i++) {
      if (radii[i] > 0.05) {
        filled[i] = radii[i];
      } else {
        let prevD = 1;
        while (prevD < segs && radii[(i - prevD + segs) % segs] <= 0.05) prevD++;
        let nextD = 1;
        while (nextD < segs && radii[(i + nextD) % segs] <= 0.05) nextD++;
        const rPrev = radii[(i - prevD + segs) % segs];
        const rNext = radii[(i + nextD) % segs];
        filled[i] = lerp(rPrev, rNext, prevD / (prevD + nextD));
      }
    }
  }
  // Enforce L/R mirror symmetry across X=0 plane when centered
  if (Math.abs(cx) < 0.01) {
    const sym = new Array(segs);
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU;
      const ma = ((Math.PI - a) % TAU + TAU) % TAU;
      const m = Math.round((ma / TAU) * segs) % segs;
      sym[i] = 0.5 * (filled[i] + filled[m]);
    }
    for (let i = 0; i < segs; i++) filled[i] = sym[i];
  }
  // Circular smooth (6 passes) so skirt flows softly without dents
  for (let pass = 0; pass < 6; pass++) {
    const tmp = [...filled];
    for (let i = 0; i < segs; i++) {
      filled[i] = 0.25 * tmp[(i - 1 + segs) % segs] + 0.5 * tmp[i] + 0.25 * tmp[(i + 1) % segs];
    }
  }
  return { cx, cz, y: sampleY, r: filled.map((v) => v + padR), foldAmp };
}

/** Append a smooth pleated skirt lofting across sampled radial contours down to `skirtY`. */
function appendPleatedSkirt(mesh, contour, levelsIn, segs, wFn, uScale = 2.4, vScale = 2.2) {
  const levels = [];
  for (let i = 0; i < levelsIn.length; i++) {
    const a = levelsIn[i];
    levels.push(a);
    if (i < levelsIn.length - 1) {
      const b = levelsIn[i + 1];
      const sub = Math.max(1, Math.ceil(Math.abs(b.y - a.y) / 0.09));
      for (let k = 1; k < sub; k++) {
        const t = k / sub;
        levels.push({
          y: lerp(a.y, b.y, t),
          scale: lerp(a.scale ?? 1, b.scale ?? 1, t),
          scaleX: lerp(a.scaleX ?? 1, b.scaleX ?? 1, t),
          scaleZ: lerp(a.scaleZ ?? 1, b.scaleZ ?? 1, t),
          cx: a.cx !== undefined || b.cx !== undefined ? lerp(a.cx ?? contour.cx, b.cx ?? contour.cx, t) : undefined,
          cz: a.cz !== undefined || b.cz !== undefined ? lerp(a.cz ?? contour.cz, b.cz ?? contour.cz, t) : undefined,
          fold: lerp(a.fold ?? 0, b.fold ?? 0, t),
          fold2: lerp(a.fold2 ?? 0, b.fold2 ?? 0, t),
          addX: lerp(a.addX ?? 0, b.addX ?? 0, t),
          addZ: lerp(a.addZ ?? 0, b.addZ ?? 0, t),
          freq: a.freq ?? b.freq ?? 10,
        });
      }
    }
  }
  const uInt = Math.max(1, Math.round(uScale));
  const ringIds = [];
  let accumV = 0;
  for (let li = 0; li < levels.length; li++) {
    const lv = levels[li];
    if (li > 0) accumV += Math.abs(lv.y - levels[li - 1].y) * vScale;
    const row = [];
    for (let j = 0; j < segs; j++) {
      const a = -Math.PI * 0.5 + (j / segs) * TAU;
      const aPos = ((a % TAU) + TAU) % TAU;
      const cIdx = Math.round((aPos / TAU) * contour.r.length) % contour.r.length;
      const baseR = contour.r[cIdx] * (lv.scale ?? 1);
      const wave = (lv.fold ?? 0) * Math.sin(a * (lv.freq ?? 10))
        + (lv.fold2 ?? 0) * Math.sin(a * 17 + 0.9);
      const rx = baseR * (lv.scaleX ?? 1) + wave + (lv.addX ?? 0);
      const rz = baseR * (lv.scaleZ ?? 1) + wave + (lv.addZ ?? 0);
      const p = [(lv.cx ?? contour.cx) + Math.cos(a) * rx, lv.y, (lv.cz ?? contour.cz) + Math.sin(a) * rz];
      const id = mesh.verts.length;
      mesh.verts.push(p);
      mesh.uvs.push([(j / segs) * uInt, accumV]);
      if (mesh.weights) mesh.weights.push(wFn(p, li / Math.max(1, levels.length - 1)));
      row.push(id);
    }
    const seamId = mesh.verts.length;
    const fp = mesh.verts[row[0]];
    mesh.verts.push([fp[0], fp[1], fp[2]]);
    mesh.uvs.push([uInt, accumV]);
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
  const tallis = newMesh(true, true);
  const tallisMantle = newMesh(true, true);
  // Deep solemn sea-indigo Techeiles (#142A5C -> linear RGB; Murex trunculus / Rashi Bamidbar 15:38)
  const TALLIS_WHITE = [0.87, 0.84, 0.76];
  const TECHEILES_LIN = [0.006, 0.019, 0.105];
  const TECHEILES_BAND = [0.008, 0.024, 0.120];
  const addTzitzisTassel = (dst, topPt, len, outDir, wFn) => {
    const out = norm3(outDir);
    const side = norm3(cross3([0, 1, 0], out));
    // Small white tallis corner fabric tab (0.016 m)
    const tabRings = [
      { c: [topPt[0], topPt[1] - 0.016, topPt[2]], rx: 0.0085, rz: 0.0042, col: () => TALLIS_WHITE },
      { c: [topPt[0], topPt[1] + 0.004, topPt[2]], rx: 0.0110, rz: 0.0052, col: () => TALLIS_WHITE },
    ];
    addRingLoft(dst, tabRings, 5, wFn, { capStart: true, capEnd: true, uScale: 1, vScale: 2 });
    // Wrapped gedil upper coil (28% of length) alternating ivory & techeiles chulios
    const coilTopY = topPt[1] - 0.014;
    const coilBotY = coilTopY - len * 0.28;
    const coilC = [topPt[0] + out[0] * 0.005, 0, topPt[2] + out[2] * 0.005];
    const coilRings = [];
    for (let ci = 0; ci <= 4; ci++) {
      const t = ci / 4;
      const col = ci % 2 === 1 ? TECHEILES_LIN : TALLIS_WHITE;
      coilRings.push({ c: [coilC[0], lerp(coilBotY, coilTopY, t), coilC[2]], rx: 0.0058, rz: 0.0058, col: () => col });
    }
    addRingLoft(dst, coilRings, 5, wFn, { capStart: true, capEnd: true, uScale: 1, vScale: 3 });
    // 4 slender hanging anaf cords (3 ivory white + 1 vivid ptil techeiles), splayed outward along outDir
    const cordLen = len * 0.72;
    const spread = [-0.012, -0.004, 0.004, 0.012];
    for (let k = 0; k < 4; k++) {
      const cRgb = k === 2 ? TECHEILES_LIN : TALLIS_WHITE;
      const sOff = spread[k];
      const bow = 0.014 + (k % 2) * 0.006;
      const pTop = [coilC[0] + side[0] * (sOff * 0.28), coilBotY + 0.002, coilC[2] + side[2] * (sOff * 0.28)];
      const pMid = [coilC[0] + out[0] * (bow * 0.65) + side[0] * (sOff * 0.75), coilBotY - cordLen * 0.52, coilC[2] + out[2] * (bow * 0.65) + side[2] * (sOff * 0.75)];
      const pBot = [coilC[0] + out[0] * bow + side[0] * sOff, coilBotY - cordLen - (k % 2) * 0.008, coilC[2] + out[2] * bow + side[2] * sOff];
      addRingLoft(dst, [
        { c: pBot, rx: 0.0033, rz: 0.0033, col: () => cRgb },
        { c: pMid, rx: 0.0030, rz: 0.0030, col: () => cRgb },
        { c: pTop, rx: 0.0028, rz: 0.0028, col: () => cRgb },
      ], 5, wFn, { capStart: true, capEnd: false, uScale: 1, vScale: 4 });
    }
  };
  const isSeated = spec.kind === 'seated' || spec.kind === 'seated_suit' || spec.kind === 'seated_woman';
  const isSeatedSuit = spec.garment === 'seated_suit';
  const isGrounded = spec.kind === 'grounded';
  const isSuit = spec.garment === 'suit' || isSeatedSuit;
  const isKapote = spec.garment === 'kapote';
  const isWoman = spec.kind === 'woman' || spec.kind === 'seated_woman';
  const collarY = j.neck[1] - 0.030;
  const waistY = j.spine4[1] + 0.025;
  const hipY = j.pelvis[1] - 0.02;
  const wristDist = isSuit || isKapote ? 0.095 : 0.14;

  // Helpers filtering torso vs arms/hands/head/legs directly from MakeHuman 15-bone weights
  const armW = (vi) => (vWeights[vi].bone_arm_l || 0) + (vWeights[vi].bone_forearm_l || 0) + (vWeights[vi].bone_arm_r || 0) + (vWeights[vi].bone_forearm_r || 0);
  const neckW = (vi) => (vWeights[vi].bone_neck || 0) + (vWeights[vi].bone_head || 0);
  const handSet = spec.handSet || new Set();
  const torsoWeightOk = (f) => f.v.every((vi) => {
    const p = posedVerts[vi];
    if (neckW(vi) > 0.45) return false;
    if (p[1] >= j.neck[1] + 0.025) return false;
    if (handSet.has(vi)) return false;
    if (((vWeights[vi].bone_forearm_l || 0) > 0.25) && (dist3(p, j.hndL) < wristDist || dist3(p, j.hnd3L) < 0.14)) return false;
    if (((vWeights[vi].bone_forearm_r || 0) > 0.25) && (dist3(p, j.hndR) < wristDist || dist3(p, j.hnd3R) < 0.14)) return false;
    return true;
  });
  const isLegVert = (vi) => (vWeights[vi].bone_leg_l || 0) + (vWeights[vi].bone_shin_l || 0) + (vWeights[vi].bone_foot_l || 0) + (vWeights[vi].bone_leg_r || 0) + (vWeights[vi].bone_shin_r || 0) + (vWeights[vi].bone_foot_r || 0) > 0.35;
  // Strictly torso/pelvis/thigh verts (NO arms, hands, neck or head!) plus trunkOnlyPts (no legs/feet) & neckOnlyIdxs
  const torsoOnlyPts = [];
  const torsoOnlyIdxs = [];
  const trunkOnlyPts = [];
  const neckOnlyIdxs = [];
  for (const vi of bodyIdxs) {
    const p = posedVerts[vi];
    if (armW(vi) < 0.25 && !handSet.has(vi)) {
      if (neckW(vi) <= 0.45 && p[1] < j.neck[1] + 0.025) {
        torsoOnlyPts.push(p);
        torsoOnlyIdxs.push(vi);
        if (!isLegVert(vi)) trunkOnlyPts.push(p);
      }
      if (Math.abs(p[0]) < 0.095 && p[1] >= collarY - 0.015 && p[1] <= j.neck[1] + 0.035) {
        neckOnlyIdxs.push(vi);
      }
    }
  }
  const skirtW = (p) => {
    if (p[1] >= j.spine2[1]) return { bone_chest: 1.0 };
    if (p[1] >= j.spine4[1] - 0.04) { const t = smoothstep(p[1], j.spine4[1] - 0.04, j.spine2[1]); return { bone_spine: 1 - t, bone_chest: t }; }
    if (p[1] >= j.pelvis[1] - 0.08) { const t = smoothstep(p[1], j.pelvis[1] - 0.08, j.spine4[1] - 0.04); return { bone_pelvis: 1 - t, bone_spine: t }; }
    if (isSeated || isGrounded) return { bone_pelvis: 1.0 };
    const legB = p[0] >= 0 ? 'bone_leg_l' : 'bone_leg_r';
    const wt = smoothstep(j.pelvis[1] - 0.08 - p[1], 0.0, 0.24);
    return { bone_pelvis: 1 - wt * 0.72, [legB]: wt * 0.72 };
  };

  // Real torso surface samplers so collars, lapels, ties, sashes & shawls never clip or leave gaps!
  const frontZ = (x, y, fallback = 0.10) => {
    let mz = -1e9;
    for (const p of trunkOnlyPts) {
      if (p[2] > 0 && Math.abs(p[0] - x) < 0.035 && Math.abs(p[1] - y) < 0.035 && p[2] > mz) mz = p[2];
    }
    return mz > -1e8 ? mz : fallback;
  };
  const garmentMaxZAt = (x, y, fallback = 0.14) => {
    let mz = -1e9;
    for (const p of garment.verts) {
      if (Math.abs(p[0] - x) < 0.06 && Math.abs(p[1] - y) < 0.08 && p[2] > mz) mz = p[2];
    }
    return mz > -1e8 ? mz : fallback;
  };
  const garmentMaxXAt = (y, fallback = 0.18) => {
    let mx = 0;
    for (const p of garment.verts) {
      if (Math.abs(p[1] - y) < 0.08 && Math.abs(p[0]) > mx) mx = Math.abs(p[0]);
    }
    return mx > 0 ? mx : fallback;
  };
  const backZ = (x, y, fallback = -0.09) => {
    let mz = 1e9;
    for (const p of trunkOnlyPts) {
      if (p[2] < 0 && Math.abs(p[0] - x) < 0.038 && Math.abs(p[1] - y) < 0.038 && p[2] < mz) mz = p[2];
    }
    return mz < 1e8 ? mz : fallback;
  };
  const topShoulderY = (x, z, fallback = collarY - 0.01) => {
    let my = -1e9;
    for (const p of trunkOnlyPts) {
      if (p[1] > collarY - 0.16 && p[1] < j.neck[1] + 0.022 && Math.abs(p[0] - x) < 0.036 && Math.abs(p[2] - z) < 0.045 && p[1] > my) my = p[1];
    }
    return my > -1e8 ? my : fallback;
  };

  // Build a smooth closed contour-derived belt/sash/gartel band wrapping torso cleanly
  const addContourBand = (dst, yMid, halfH, pad, segs = 40, wFn = () => ({ bone_spine: 0.5, bone_pelvis: 0.5 }), thick = 0.008) => {
    const cRing = sampleContourRing(posedVerts, trunkOnlyPts, yMid, 0.055, pad, segs, 0, j.pelvis[2], 0.14, 0.11, 0.002);
    const ringPts = (y, dr) => cRing.r.map((r, idx) => {
      const a = (idx / segs) * TAU;
      return [cRing.cx + Math.cos(a) * (r + dr), y, cRing.cz + Math.sin(a) * (r + dr)];
    });
    const levels = [
      ringPts(yMid - halfH, -thick * 0.6),
      ringPts(yMid - halfH * 0.72, thick * 0.5),
      ringPts(yMid + halfH * 0.72, thick * 0.5),
      ringPts(yMid + halfH, -thick * 0.6),
    ];
    const ids = [];
    for (let li = 0; li < levels.length; li++) {
      const row = [];
      for (let s = 0; s < segs; s++) {
        const p = levels[li][s];
        const id = dst.verts.length;
        dst.verts.push(p);
        dst.uvs.push([(s / segs) * 2.2, li / (levels.length - 1)]);
        if (dst.weights) dst.weights.push(wFn(p));
        row.push(id);
      }
      ids.push(row);
    }
    for (let li = 0; li < ids.length - 1; li++) {
      for (let s = 0; s < segs; s++) {
        const sn = (s + 1) % segs;
        const a = ids[li][s], b = ids[li][sn], c = ids[li + 1][sn], d = ids[li + 1][s];
        dst.faces.push({ v: [a, d, c, b], t: [a, d, c, b] });
      }
    }
    return cRing;
  };

  // Crisp folded upright white dress shirt collar + smooth chest V-placket + white cuffs (used on suit & kapote)
  const addCrispDressShirt = (vBottomY) => {
    const neckR = fitBodyRing(posedVerts, neckOnlyIdxs.length >= 6 ? neckOnlyIdxs : torsoOnlyIdxs, j.neck[1] - 0.008, 0.024, 0.004, 0.005);
    neckR.rx = Math.min(neckR.rx, 0.066);
    neckR.rz = Math.min(neckR.rz, 0.070);
    const colSegs = 32;
    const cDy = (a) => -0.010 * Math.sin(a);
    const cRows = [
      { y: j.neck[1] - 0.020, rx: neckR.rx + 0.006, rz: neckR.rz + 0.007 },
      { y: j.neck[1] - 0.006, rx: neckR.rx + 0.002, rz: neckR.rz + 0.003 },
      { y: j.neck[1] + 0.016, rx: neckR.rx + 0.001, rz: neckR.rz + 0.002 },
      { y: j.neck[1] + 0.018, rx: neckR.rx + 0.005, rz: neckR.rz + 0.006 },
      { y: j.neck[1] - 0.002, rx: neckR.rx + 0.007, rz: neckR.rz + 0.008 },
    ];
    addRingLoft(shirt, cRows.map((r) => ({ c: [neckR.cx, r.y, neckR.cz], rx: r.rx, rz: r.rz, dy: cDy })), colSegs, () => ({ bone_neck: 0.72, bone_chest: 0.28 }), { uScale: 2.0, vScale: 1.0 });

    // Clean smooth white chest placket panel strictly inside the jacket V-neck (zero jagged quads!)
    const pPts = [];
    const pWidths = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      const y = lerp(vBottomY - 0.01, collarY + 0.006, t);
      pPts.push([0, y, frontZ(0, y, 0.105) + 0.014]);
      pWidths.push(lerp(0.044, 0.096, Math.pow(t, 0.85)));
    }
    addStrapMesh(shirt, pPts, pWidths, 0.007, () => ({ bone_chest: 1.0 }), 10);

    // Crisp white shirt cuff rings peeking right beyond sleeve ends
    for (const [isL, sh, el, wr, bFore] of [[true, j.shL, j.elbL, j.hndL, 'bone_forearm_l'], [false, j.shR, j.elbR, j.hndR, 'bone_forearm_r']]) {
      const dir = norm3(sub3(wr, el));
      const up = Math.abs(dir[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      const uAxis = norm3(cross3(up, dir));
      const vAxis = norm3(cross3(dir, uAxis));
      const cA = add3(wr, scale3(dir, -0.095));
      const cB = add3(wr, scale3(dir, -0.068));
      addRingLoft(shirt, [
        { c: cA, rx: 0.044, rz: 0.044, uAxis, vAxis },
        { c: cB, rx: 0.042, rz: 0.042, uAxis, vAxis },
      ], 20, () => ({ [bFore]: 1.0 }), { uScale: 1.5, vScale: 1.0 });
    }
  };

  // Snap open sleeve cuff vertices onto clean perpendicular ring planes (removes jagged forearm zigzags!)
  const snapCuff = (np, _vi, origP) => {
    for (const [el, wr] of [[j.elbL, j.hndL], [j.elbR, j.hndR]]) {
      const d = dist3(origP, wr);
      if (d < 0.16 && Math.abs(origP[0]) > 0.10) {
        const dir = norm3(sub3(wr, el));
        const proj = dot3(sub3(origP, wr), dir);
        if (proj < -0.072 && proj > -0.145) {
          const targetProj = isSuit || isKapote ? -0.092 : -0.125;
          return add3(np, scale3(dir, targetProj - proj));
        }
      }
    }
    return np;
  };

  if (isSuit) {
    // 1. Real tailored wool trousers (waist -> bare ankles, Berachos 9:5 barefoot!)
    addTrouserLeg(trim, posedVerts, bodyIdxs, j, 'l', 0.012, 24, isSeatedSuit);
    addTrouserLeg(trim, posedVerts, bodyIdxs, j, 'r', 0.012, 24, isSeatedSuit);
    // Clean pelvic waist block joining both slacks smoothly inside jacket
    const pRing = sampleContourRing(posedVerts, torsoOnlyPts, hipY + 0.04, 0.06, 0.022, 32, 0, j.pelvis[2], 0.15, 0.11, 0.002);
    const pLevels = isSeatedSuit ? [hipY - 0.06, hipY + 0.00, hipY + 0.05] : [hipY - 0.12, hipY - 0.04, hipY + 0.01];
    addRingLoft(trim, pLevels.map((yy, li) => ({
      c: [pRing.cx, yy, pRing.cz + (isSeatedSuit ? 0.036 : 0.010)],
      rx: Math.min(isSeatedSuit ? 0.128 : 0.140, Math.max(...pRing.r) * (isSeatedSuit ? 0.68 : (li === 0 ? 0.78 : 0.72))),
      rz: Math.min(isSeatedSuit ? 0.080 : 0.092, Math.max(...pRing.r) * (isSeatedSuit ? 0.44 : (li === 0 ? 0.56 : 0.50))),
    })), 32, () => ({ bone_pelvis: 1.0 }), { uScale: 1.6, vScale: 1.0 });

    // 2. Crisp folded white dress shirt collar + smooth chest V-placket + cuffs
    const vBotY = j.spine2[1] + 0.05;
    addCrispDressShirt(vBotY);

    // 3. Tailored wool suit jacket with clean snapped V-neck, collar & cuffs + straight-hemmed lower skirt
    const vHalfAt = (y) => lerp(0.018, 0.058, smoothstep(y, vBotY, collarY));
    const jacket = extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, (f) => {
      if (!torsoWeightOk(f)) return false;
      if (f.v.some((vi) => posedVerts[vi][1] < hipY - 0.01 || (isSeatedSuit && isLegVert(vi)))) return false;
      const cx = f.v.reduce((s, vi) => s + posedVerts[vi][0], 0) / f.v.length;
      const cy = f.v.reduce((s, vi) => s + posedVerts[vi][1], 0) / f.v.length;
      const cz = f.v.reduce((s, vi) => s + posedVerts[vi][2], 0) / f.v.length;
      if (cz > 0.02 && cy > vBotY && Math.abs(cx) < vHalfAt(cy)) return false;
      return true;
    },
    (p) => (p[1] < hipY + 0.06 ? 0.032 : (p[1] < waistY + 0.04 ? 0.026 : 0.022)),
    4, [0, 0],
    (np, vi, origP) => {
      if (origP[2] > j.neck[2] + 0.01 && origP[1] > collarY - 0.020 && Math.abs(origP[0]) < 0.10) return [np[0], Math.min(np[1], j.neck[1] - 0.014), np[2]];
      if (origP[1] < hipY + 0.01 && armW(vi) < 0.25) return [np[0], hipY, np[2]];
      if (origP[2] > 0.02 && origP[1] > vBotY && Math.abs(origP[0]) < 0.095) {
        const tgt = vHalfAt(origP[1]);
        if (Math.abs(origP[0]) < tgt + 0.030) return [Math.sign(origP[0] || 1) * tgt, np[1], np[2]];
      }
      return snapCuff(np, vi, origP);
    }, 20, true);
    mergeMeshInto(garment, jacket);
    const jContour = sampleContourRing(posedVerts, isSeatedSuit ? trunkOnlyPts : torsoOnlyPts, isSeatedSuit ? waistY : hipY + 0.02, 0.06, 0.034, 44, 0, j.pelvis[2], 0.16, 0.12);
    if (isSeatedSuit) {
      const kneeZ = (j.kneeL[2] + j.kneeR[2]) * 0.5;
      appendPleatedSkirt(garment, jContour, [
        { y: waistY + 0.04, scaleX: 0.96, scaleZ: 0.98, fold: 0.0005, freq: 8 },
        { y: hipY + 0.05, scaleX: 1.10, scaleZ: 1.14, cz: j.pelvis[2] + 0.015, fold: 0.001, freq: 8 },
        { y: hipY - 0.03, scaleX: 1.18, scaleZ: 1.22, cz: j.pelvis[2] + kneeZ * 0.16, fold: 0.0015, freq: 10 },
        { y: hipY - 0.09, scaleX: 1.22, scaleZ: 1.26, cz: j.pelvis[2] + kneeZ * 0.22, fold: 0.002, freq: 10 },
      ], 44, skirtW, 2.2, 2.0);
    } else {
      appendPleatedSkirt(garment, jContour, [
        { y: hipY + 0.08, scale: 0.84, fold: 0.0005, freq: 8 },
        { y: hipY + 0.00, scale: 0.98, fold: 0.001, freq: 8 },
        { y: lerp(hipY, spec.skirtY, 0.55), scale: 1.03, fold: 0.0015, freq: 10 },
        { y: spec.skirtY, scale: 1.05, fold: 0.002, freq: 12 },
      ], 44, skirtW, 2.2, 2.0);
    }

    // 4. Clean tapered notched lapels framing the V-neck (zero jagged raw-quad strips!)
    for (const s of [-1, 1]) {
      const lPts = [];
      const lW = [];
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        const y = lerp(vBotY + 0.005, collarY + 0.006, t);
        const x = s * (vHalfAt(y) + lerp(0.008, 0.024, t));
        lPts.push([x, y, frontZ(x, y, 0.105) + 0.028]);
        lW.push(lerp(0.018, 0.044, Math.sin(t * Math.PI * 0.85)));
      }
      addStrapMesh(garment, lPts, lW, 0.010, () => ({ bone_chest: 1.0 }), 8);
    }

    // 5. Crisp tailored silk necktie (knot at collar -> tapered blade down white chest placket!)
    const tiePts = [];
    const tieW = [];
    const tieT = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const y = lerp(collarY + 0.014, vBotY - 0.02, t);
      tiePts.push([0, y, frontZ(0, y, 0.105) + 0.025 + (t < 0.16 ? 0.004 : 0)]);
      tieW.push(t < 0.16 ? lerp(0.026, 0.020, t / 0.16) : t < 0.82 ? lerp(0.020, 0.040, (t - 0.16) / 0.66) : lerp(0.040, 0.010, (t - 0.82) / 0.18));
      tieT.push(t < 0.16 ? 0.016 : 0.007);
    }
    addStrapMesh(trim, tiePts, tieW, tieT, () => ({ bone_chest: 1.0 }), 8);

    // Modern Bayis Shlishi Tallit Katan hip tzitzis with deep #142A5C Techeiles
    const jMaxX = Math.max(...jContour.r) * (isSeatedSuit ? 1.16 : 1.04);
    for (const s of [-1, 1]) {
      const legB = s >= 0 ? 'bone_leg_l' : 'bone_leg_r';
      const tzY = isSeatedSuit ? hipY - 0.04 : spec.skirtY + 0.02;
      const tzZ = isSeatedSuit ? j.pelvis[2] + 0.08 : 0.02;
      addTzitzisTassel(tallis, [s * (jMaxX + 0.014), tzY, tzZ], isSeatedSuit ? 0.16 : 0.18, [s * 0.95, 0, 0.3], () => ({ bone_pelvis: isSeatedSuit ? 1.0 : 0.75, ...(isSeatedSuit ? {} : { [legB]: 0.25 }) }));
    }
  } else if (isKapote) {
    // 1. Real tailored dark trousers below coat knee height
    addTrouserLeg(trim, posedVerts, bodyIdxs, j, 'l', 0.010, 22);
    addTrouserLeg(trim, posedVerts, bodyIdxs, j, 'r', 0.010, 22);

    // 2. Crisp folded white dress shirt collar + smooth chest V-placket + cuffs
    const vBotY = j.spine1[1] + 0.04;
    addCrispDressShirt(vBotY);

    // 3. Long silk brocade kapote upper body + clean V-snapped collar/cuffs + pleated lower skirt
    const vHalfAt = (y) => lerp(0.012, 0.052, smoothstep(y, vBotY, collarY));
    const upperCoat = extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, (f) =>
      torsoWeightOk(f) && f.v.every((vi) => {
        const p = posedVerts[vi];
        if (p[1] < hipY - 0.06) return false;
        if (p[2] > 0.02 && p[1] > vBotY && Math.abs(p[0]) < vHalfAt(p[1])) return false;
        return true;
      }),
    (p) => (p[1] < hipY + 0.06 ? 0.034 : (p[1] < waistY + 0.04 ? 0.026 : 0.022)),
    4, [0, 0],
    (np, vi, origP) => {
      if (origP[2] > j.neck[2] + 0.01 && origP[1] > collarY - 0.020 && Math.abs(origP[0]) < 0.10) return [np[0], Math.min(np[1], j.neck[1] - 0.014), np[2]];
      if (origP[1] < hipY - 0.03 && armW(vi) < 0.25) return [np[0], hipY - 0.04, np[2]];
      if (origP[2] > 0.02 && origP[1] > vBotY && Math.abs(origP[0]) < 0.095) {
        const tgt = vHalfAt(origP[1]);
        if (Math.abs(origP[0]) < tgt + 0.030) return [Math.sign(origP[0] || 1) * tgt, np[1], np[2]];
      }
      return snapCuff(np, vi, origP);
    }, 20, true);
    mergeMeshInto(garment, upperCoat);

    // Seamless pleated lower kapote skirt extending cleanly from TORSO-ONLY hip contour down to 0.30 m
    const contour = sampleContourRing(posedVerts, torsoOnlyPts, hipY - 0.02, 0.07, 0.034, 44, 0, j.pelvis[2], 0.16, 0.12);
    appendPleatedSkirt(garment, contour, [
      { y: hipY + 0.08, scale: 0.84, fold: 0.001, freq: 12 },
      { y: hipY - 0.04, scale: 0.99, fold: 0.003, freq: 12 },
      { y: hipY - 0.20, scale: 1.08, fold: 0.006, freq: 12, phase: 0.2 },
      { y: 0.52, scale: 1.16, fold: 0.010, freq: 12, phase: 0.4 },
      { y: spec.skirtY, scale: 1.24, fold: 0.014, freq: 12, phase: 0.6 },
    ], 44, skirtW, 2.4, 2.0);

    // Clean slender lapels on kapote front V-neck
    for (const s of [-1, 1]) {
      const lPts = [];
      const lW = [];
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        const y = lerp(vBotY + 0.005, collarY + 0.006, t);
        const x = s * (vHalfAt(y) + lerp(0.006, 0.018, t));
        lPts.push([x, y, frontZ(x, y, 0.105) + 0.028]);
        lW.push(lerp(0.015, 0.032, Math.sin(t * Math.PI * 0.85)));
      }
      addStrapMesh(garment, lPts, lW, 0.009, () => ({ bone_chest: 1.0 }), 8);
    }

    // Smooth woven silk gartel hugging waist cleanly (zero jagged sawtooth cut!) + twin slim draped hip tails
    const gRing = addContourBand(trim, waistY, 0.020, 0.024, 42, () => ({ bone_spine: 0.5, bone_pelvis: 0.5 }), 0.006);
    for (const sx of [0.068, 0.104]) {
      const gz = gRing.cz + gRing.r[Math.floor(42 * 0.25)] * 0.96;
      addStrapMesh(trim, [
        [sx, waistY - 0.015, gz],
        [sx + 0.010, waistY - 0.18, gz + 0.018],
        [sx + 0.018, waistY - 0.34, gz + 0.024],
      ], [0.018, 0.016, 0.013], 0.006, () => ({ bone_pelvis: 1.0 }), 6);
    }

    // Modern Chassidish / Yerushalmi / Brisker Tallit Katan hip tzitzis with canonical Techeiles (#234CA4)
    const kMaxX = Math.max(Math.max(...gRing.r), garmentMaxXAt(waistY - 0.18, 0.20)) + 0.022;
    for (const s of [-1, 1]) {
      const legB = s >= 0 ? 'bone_leg_l' : 'bone_leg_r';
      addTzitzisTassel(tallis, [s * kMaxX, waistY - 0.12, 0.055], 0.20, [s * 0.95, 0, 0.3], () => ({ bone_pelvis: 0.8, [legB]: 0.2 }));
    }
  } else {
    // Ancient Judean wool tunic / dress / seated / grounded:
    // Extend upperTunic well below skirt's top overlap ring so ZERO waist gap ever appears!
    const upperCutY = (isGrounded || isSeated) ? (j.pelvis[1] + 0.01) : (waistY - 0.07);
    const upperTunic = extractBodyShell(posedVerts, bodyFaces, vNorm, vWeights, (f) =>
      torsoWeightOk(f) && f.v.every((vi) => posedVerts[vi][1] >= upperCutY && !((isGrounded || isSeated) && isLegVert(vi))),
    (p) => (p[1] < hipY + 0.06 ? 0.030 : 0.022),
    4, [0, 0],
    (np, vi, origP) => {
      if (origP[2] > j.neck[2] + 0.01 && origP[1] > j.neck[1] - 0.030 && Math.abs(origP[0]) < 0.090) {
        const neckLineY = j.neck[1] - 0.018 - 0.010 * smoothstep(origP[2] - j.neck[2], 0.01, 0.07);
        return [np[0], Math.min(np[1], neckLineY), np[2]];
      }
      if (origP[1] < upperCutY + 0.03 && armW(vi) < 0.25) return [np[0], upperCutY, np[2]];
      return snapCuff(np, vi, origP);
    }, 20, true);
    mergeMeshInto(garment, upperTunic);

    // Snug tucked neckline hem trim band hugging the base of the neck cleanly (zero floating halo or back pinch!)
    const neckR = fitBodyRing(posedVerts, neckOnlyIdxs.length >= 6 ? neckOnlyIdxs : torsoOnlyIdxs, j.neck[1] - 0.006, 0.024, 0.005, 0.005);
    neckR.rx = Math.min(neckR.rx, spec.kind === 'child' ? 0.058 : isWoman ? 0.064 : 0.072);
    neckR.rz = Math.min(neckR.rz, spec.kind === 'child' ? 0.060 : isWoman ? 0.068 : 0.076);
    const trimDy = (a) => -0.008 * Math.sin(a);
    addRingLoft(trim, [
      { c: [neckR.cx, j.neck[1] - 0.032, neckR.cz], rx: neckR.rx + 0.015, rz: neckR.rz + 0.015, dy: trimDy },
      { c: [neckR.cx, j.neck[1] - 0.015, neckR.cz], rx: neckR.rx + 0.007, rz: neckR.rz + 0.007, dy: trimDy },
      { c: [neckR.cx, j.neck[1] - 0.003, neckR.cz], rx: neckR.rx + 0.003, rz: neckR.rz + 0.003, dy: trimDy },
      { c: [neckR.cx, j.neck[1] + 0.005, neckR.cz], rx: neckR.rx + 0.001, rz: neckR.rz + 0.001, dy: trimDy },
    ], 36, (_p, t) => ({ bone_chest: lerp(0.90, 0.55, t), bone_neck: lerp(0.10, 0.45, t) }), { uScale: 2.2, vScale: 1.0 });

    if (isGrounded) {
      // Seamless cross-legged bell drape overlapping cleanly over waist (ZERO air gap!)
      const contour = sampleContourRing(posedVerts, trunkOnlyPts, waistY, 0.06, 0.022, 44, 0, j.pelvis[2], 0.15, 0.11);
      contour.r = contour.r.map((r) => Math.min(r, 0.21));
      const kneeTopY = Math.min(waistY - 0.05, Math.max(0.18, (j.kneeL[1] + j.kneeR[1]) * 0.5 + 0.05));
      appendPleatedSkirt(garment, contour, [
        { y: waistY + 0.03, scale: 0.88, fold: 0.001, freq: 10 },
        { y: lerp(waistY, kneeTopY, 0.45), scaleX: 1.16, scaleZ: 1.14, cz: j.pelvis[2] + 0.04, fold: 0.004, freq: 12, phase: 0.15 },
        { y: kneeTopY, scaleX: 1.48, scaleZ: 1.38, cz: j.pelvis[2] + 0.11, fold: 0.008, freq: 14, phase: 0.35 },
        { y: lerp(kneeTopY, spec.skirtY, 0.52), scaleX: 1.72, scaleZ: 1.60, cz: j.pelvis[2] + 0.16, fold: 0.011, freq: 14, phase: 0.60 },
        { y: spec.skirtY, scaleX: 1.74, scaleZ: 1.62, cz: j.pelvis[2] + 0.16, fold: 0.012, freq: 14, phase: 0.80 },
      ], 44, skirtW, 2.5, 2.0);
    } else if (isSeated) {
      // Contoured organic lap drape sweeping over seated thighs & knees (NO stiff square pillow box!)
      const kneeZ = (j.kneeL[2] + j.kneeR[2]) * 0.5;
      const kneeY = (j.kneeL[1] + j.kneeR[1]) * 0.5;
      const contour = sampleContourRing(posedVerts, trunkOnlyPts, waistY, 0.06, 0.022, 44, 0, j.pelvis[2], 0.15, 0.11);
      appendPleatedSkirt(garment, contour, [
        { y: waistY + 0.03, scale: 0.88, fold: 0.001, freq: 12 },
        { y: kneeY + 0.09, scaleX: 1.14, scaleZ: 1.26, cz: kneeZ * 0.42, fold: 0.005, freq: 12, phase: 0.2 },
        { y: kneeY + 0.01, scaleX: 1.22, scaleZ: 1.38, cz: kneeZ * 0.68, fold: 0.008, freq: 14, phase: 0.4 },
        { y: kneeY - 0.16, scaleX: 1.38, scaleZ: 1.36, cz: kneeZ * 0.80, fold: 0.011, freq: 14, phase: 0.7 },
        { y: spec.skirtY, scaleX: 1.40, scaleZ: 1.34, cz: kneeZ * 0.80, fold: 0.013, freq: 12, phase: 1.0 },
      ], 44, skirtW, 2.5, 2.2);
    } else {
      // Flowing standing robe/dress overlapping seamlessly with waist sash!
      const flare = isWoman ? 1.50 : 1.32;
      const contour = sampleContourRing(posedVerts, trunkOnlyPts, waistY - 0.02, 0.06, 0.022, 44, 0, j.pelvis[2], 0.15, 0.11);
      appendPleatedSkirt(garment, contour, [
        { y: waistY + 0.04, scale: 0.88, fold: 0.001, freq: 8 },
        { y: hipY - 0.10, scale: 1.06, fold: 0.004, freq: 8, phase: 0.2 },
        { y: (hipY + spec.skirtY) * 0.48, scale: lerp(1.06, flare, 0.55), fold: 0.006, freq: 8, phase: 0.5 },
        { y: spec.skirtY, scale: flare, fold: 0.008, freq: 8, phase: 0.8 },
      ], 44, skirtW, 2.5, 2.2);
    }

    // Smooth woven waist sash belt wrapping cleanly over the waist seam (ZERO jagged raw-quad belt!)
    addContourBand(trim, waistY, 0.020, 0.034, 42, () => ({ bone_spine: 0.5, bone_pelvis: 0.5 }), 0.006);

    // Smooth parametric thick open-front draped Tallis cloak (razor-straight #142A5C Techeiles bands, clears waist sash cleanly)
    if (!isWoman) {
      const shMidY = (j.shL[1] + j.shR[1]) * 0.5;
      const mantleHemY = isGrounded ? (waistY - 0.04) : isSeated ? (waistY - 0.08) : (hipY - 0.16);
      const shoulderBaseY = shMidY - 0.02;
      const collarTopY = j.neck[1] - 0.006;
      const shPts = bodyIdxs
        .filter((i) => armW(i) < 0.75 || Math.min(dist3(posedVerts[i], j.shL), dist3(posedVerts[i], j.shR)) < 0.18)
        .map((i) => posedVerts[i]);
      const cShoulder = sampleContourRing(posedVerts, shPts, shoulderBaseY, 0.07, 0.032, 44, 0, j.spine2[2], 0.19, 0.12);
      const cChest = sampleContourRing(posedVerts, trunkOnlyPts, j.spine2[1], 0.07, 0.048, 44, 0, j.spine2[2], 0.16, 0.12);
      const cWaist = sampleContourRing(posedVerts, trunkOnlyPts, waistY, 0.07, 0.050, 44, 0, j.pelvis[2], 0.16, 0.12);
      const sampleR = (contour, ang) => {
        const a = ((ang % TAU) + TAU) % TAU;
        const f = (a / TAU) * contour.r.length;
        const i0 = Math.floor(f) % contour.r.length;
        const i1 = (i0 + 1) % contour.r.length;
        return lerp(contour.r[i0], contour.r[i1], f - Math.floor(f));
      };
      const garmentTopY = (x, z, fallback) => {
        let my = -1e9;
        for (const p of garment.verts) {
          if (p[1] > shMidY - 0.06 && Math.hypot(p[0] - x, p[2] - z) < 0.055 && p[1] > my) my = p[1];
        }
        return my > -1e8 ? my : fallback;
      };
      const neckRx = spec.kind === 'child' ? 0.068 : 0.082;
      const neckRz = spec.kind === 'child' ? 0.066 : 0.078;
      const neckCz = j.neck[2];
      // Clean vertical-panel rings (plain natural cream wool across back & hem; twin vertical #142A5C border bands via uStops!)
      const flatLevels = [
        mantleHemY,
        lerp(mantleHemY, j.spine2[1], 0.35),
        lerp(mantleHemY, j.spine2[1], 0.70),
        j.spine2[1],
        shoulderBaseY,
      ]
        .filter((yy, idx, arr) => idx === 0 || yy > arr[idx - 1] + 0.002)
        .map((y) => ({ y, col: TALLIS_WHITE, isDome: false, domeT: 0 }));
      const domeLevels = [0.22, 0.44, 0.66, 0.85, 1.0].map((domeT) => ({
        y: lerp(shoulderBaseY, collarTopY, domeT),
        col: TALLIS_WHITE,
        isDome: true,
        domeT,
      }));
      const yLevels = [...flatLevels, ...domeLevels];

      // Historically accurate 1st–2nd c. CE Judean wool mantle border: twin slender vertical #142A5C bands down left/right front edges only
      const uStops = [
        [0.000, TALLIS_WHITE],
        [0.024, TALLIS_WHITE],
        [0.026, TECHEILES_BAND],
        [0.044, TECHEILES_BAND],
        [0.046, TALLIS_WHITE],
        [0.056, TALLIS_WHITE],
        [0.058, TECHEILES_BAND],
        [0.064, TECHEILES_BAND],
        [0.066, TALLIS_WHITE],
        ...Array.from({ length: 19 }, (_, k) => [lerp(0.11, 0.89, k / 18), TALLIS_WHITE]),
        [0.934, TALLIS_WHITE],
        [0.936, TECHEILES_BAND],
        [0.942, TECHEILES_BAND],
        [0.944, TALLIS_WHITE],
        [0.954, TALLIS_WHITE],
        [0.956, TECHEILES_BAND],
        [0.974, TECHEILES_BAND],
        [0.976, TALLIS_WHITE],
        [1.000, TALLIS_WHITE],
      ];
      const cols = uStops.length - 1;
      const cloakThick = 0.007;
      const outerIds = [];
      const innerIds = [];
      const cloakW = (p) => {
        if (p[1] >= j.spine2[1]) {
          if (p[1] > shMidY - 0.06 && Math.abs(p[0]) > 0.14) {
            const armB = p[0] >= 0 ? 'bone_arm_l' : 'bone_arm_r';
            return { bone_chest: 0.70, [armB]: 0.30 };
          }
          return { bone_chest: 1.0 };
        }
        if (p[1] >= j.spine4[1] - 0.04) {
          const tw = smoothstep(p[1], j.spine4[1] - 0.04, j.spine2[1]);
          return { bone_spine: 1 - tw, bone_chest: tw };
        }
        if (isSeated || isGrounded) return { bone_pelvis: 1.0 };
        const legB = p[0] >= 0 ? 'bone_leg_l' : 'bone_leg_r';
        const wl = smoothstep(j.spine4[1] - 0.04 - p[1], 0.0, 0.22) * 0.35;
        return { bone_pelvis: 1 - wl, [legB]: wl };
      };

      let accumV = 0;
      let prevRingY = new Float32Array(cols + 1).fill(mantleHemY - 0.01);
      for (let li = 0; li < yLevels.length; li++) {
        const lv = yLevels[li];
        if (li > 0) accumV += Math.max(0.002, lv.y - yLevels[li - 1].y) * 2.0;
        const tUp = lv.isDome ? lerp(0.85, 1.0, lv.domeT) : (lv.y - mantleHemY) / Math.max(0.01, collarTopY - mantleHemY);
        const gapHalf = lv.isDome ? lerp(0.40, 0.36, lv.domeT) : lerp(0.42, 0.40, smoothstep(lv.y, j.spine2[1], shoulderBaseY));
        const angStart = Math.PI * 0.5 + gapHalf;
        const angEnd = Math.PI * 0.5 + TAU - gapHalf;
        const rowGeom = [];
        const rawY = new Float32Array(cols + 1);
        for (let ci = 0; ci <= cols; ci++) {
          const [uFrac, colStripe] = uStops[ci];
          const ang = lerp(angStart, angEnd, uFrac);
          const ca = Math.cos(ang), sa = Math.sin(ang);
          let cx = 0, cz = 0, rBase = 0, yCol = lv.y;
          if (!lv.isDome) {
            if (lv.y <= waistY + 0.04) {
              const flare = isSeated || isGrounded ? 0.012 : 0.014;
              const tf = smoothstep(lv.y, mantleHemY, waistY + 0.04);
              cx = cWaist.cx;
              cz = cWaist.cz + (isSeated ? lerp(0.025, 0, tf) : 0);
              rBase = sampleR(cWaist, ang) + flare * (1 - tf);
            } else if (lv.y <= j.spine2[1]) {
              const tb = smoothstep(lv.y, waistY + 0.04, j.spine2[1]);
              cx = lerp(cWaist.cx, cChest.cx, tb);
              cz = lerp(cWaist.cz, cChest.cz, tb);
              rBase = lerp(sampleR(cWaist, ang), sampleR(cChest, ang), tb);
            } else {
              const ts = smoothstep(lv.y, j.spine2[1], shoulderBaseY);
              cx = lerp(cChest.cx, cShoulder.cx, ts);
              cz = lerp(cChest.cz, cShoulder.cz, ts);
              rBase = lerp(sampleR(cChest, ang), sampleR(cShoulder, ang), ts);
            }
          } else {
            const dt = lv.domeT;
            const rNeck = Math.hypot(neckRx * ca, neckRz * sa);
            cx = lerp(cShoulder.cx, 0, dt);
            cz = lerp(cShoulder.cz, neckCz, dt);
            rBase = lerp(sampleR(cShoulder, ang), rNeck, dt);
            const px = cx + ca * rBase, pz = cz + sa * rBase;
            const gtY = garmentTopY(px, pz, lerp(shoulderBaseY, collarTopY - 0.004, dt));
            yCol = dt >= 1.0 ? Math.min(collarTopY, gtY + 0.012) : gtY + 0.015;
          }
          const fold = 0.0035 * Math.sin(ang * 8) * (1 - tUp * 0.85);
          const rOut = rBase + fold;
          const rIn = Math.max(0.04, rOut - cloakThick);
          rawY[ci] = yCol;
          rowGeom.push({ uFrac, ca, sa, cx, cz, rOut, rIn, colStripe });
        }
        if (lv.isDome) {
          for (let pass = 0; pass < 3; pass++) {
            const tmp = new Float32Array(rawY);
            for (let ci = 1; ci < cols; ci++) rawY[ci] = 0.25 * tmp[ci - 1] + 0.5 * tmp[ci] + 0.25 * tmp[ci + 1];
          }
          for (let ci = 0; ci <= cols; ci++) rawY[ci] = Math.max(prevRingY[ci] + 0.006, rawY[ci]);
        }
        prevRingY = rawY;
        const outRow = [];
        const innRow = [];
        for (let ci = 0; ci <= cols; ci++) {
          const { uFrac, ca, sa, cx, cz, rOut, rIn, colStripe } = rowGeom[ci];
          const yy = rawY[ci];
          const pOut = [cx + ca * rOut, yy, cz + sa * rOut];
          const pIn = [cx + ca * rIn, yy, cz + sa * rIn];
          const vCol = (lv.isDome && lv.domeT >= 0.85) ? TALLIS_WHITE : colStripe;
          const oi = tallisMantle.verts.length;
          tallisMantle.verts.push(pOut);
          tallisMantle.uvs.push([uFrac * 2.0, accumV]);
          tallisMantle.weights.push(cloakW(pOut));
          tallisMantle.colors.push(vCol);
          outRow.push(oi);
          const ii = tallisMantle.verts.length;
          tallisMantle.verts.push(pIn);
          tallisMantle.uvs.push([uFrac * 2.0, accumV]);
          tallisMantle.weights.push(cloakW(pIn));
          tallisMantle.colors.push(vCol);
          innRow.push(ii);
        }
        outerIds.push(outRow);
        innerIds.push(innRow);
      }
      const pushQ = (a, b, c, d) => tallisMantle.faces.push({ v: [a, b, c, d], t: [a, b, c, d] });
      const nL = outerIds.length;
      for (let i = 0; i < nL - 1; i++) {
        for (let ci = 0; ci < cols; ci++) {
          // Outer (+nOut) & inner (-nOut) strictly FrontSide
          pushQ(outerIds[i][ci], outerIds[i + 1][ci], outerIds[i + 1][ci + 1], outerIds[i][ci + 1]);
          pushQ(innerIds[i][ci], innerIds[i][ci + 1], innerIds[i + 1][ci + 1], innerIds[i + 1][ci]);
        }
        // Front vertical edges (-tJ at ci=0, +tJ at ci=cols)
        pushQ(outerIds[i][0], innerIds[i][0], innerIds[i + 1][0], outerIds[i + 1][0]);
        pushQ(innerIds[i][cols], outerIds[i][cols], outerIds[i + 1][cols], innerIds[i + 1][cols]);
      }
      for (let ci = 0; ci < cols; ci++) {
        // Bottom hem (-Y) & top collar (+Y)
        pushQ(innerIds[0][ci], outerIds[0][ci], outerIds[0][ci + 1], innerIds[0][ci + 1]);
        pushQ(innerIds[nL - 1][ci], innerIds[nL - 1][ci + 1], outerIds[nL - 1][ci + 1], outerIds[nL - 1][ci]);
      }
      const frontHemAngR = Math.PI * 0.5 - 0.42;
      const frontHemR = sampleR(cWaist, frontHemAngR) + (isSeated || isGrounded ? 0.012 : 0.014);
      const frontCornerX = Math.abs(Math.cos(frontHemAngR) * frontHemR);
      const frontCornerZ = cWaist.cz + Math.sin(frontHemAngR) * frontHemR;
      const cloakHipMaxR = Math.max(...cWaist.r) + 0.018;
      if (isSeated) {
        const kneeY = (j.kneeL[1] + j.kneeR[1]) * 0.5;
        for (const s of [-1, 1]) {
          const sx = s * 0.155;
          const sz = garmentMaxZAt(sx, kneeY - 0.04, 0.44) + 0.024;
          addTzitzisTassel(tallis, [sx, kneeY + 0.02, sz], 0.17, [s * 0.35, 0, 0.94], () => ({ bone_pelvis: 1.0 }));
        }
      } else if (isGrounded) {
        const kneeTopY = Math.min(waistY - 0.05, Math.max(0.18, (j.kneeL[1] + j.kneeR[1]) * 0.5 + 0.05));
        for (const s of [-1, 1]) {
          const sx = s * 0.195;
          const sz = garmentMaxZAt(sx, kneeTopY - 0.04, 0.34) + 0.024;
          addTzitzisTassel(tallis, [sx, kneeTopY + 0.02, sz], 0.15, [s * 0.45, 0, 0.89], () => ({ bone_pelvis: 1.0 }));
        }
      } else {
        const tzLen = spec.kind === 'child' ? 0.15 : 0.19;
        for (const s of [-1, 1]) {
          const legB = s >= 0 ? 'bone_leg_l' : 'bone_leg_r';
          const wCorner = () => ({ bone_pelvis: 0.7, [legB]: 0.3 });
          addTzitzisTassel(tallis, [s * (frontCornerX + 0.008), mantleHemY + 0.005, frontCornerZ + 0.012], tzLen, [s * 0.25, 0, 0.96], wCorner);
          addTzitzisTassel(tallis, [s * (cloakHipMaxR + 0.012), mantleHemY + 0.005, -0.05], tzLen, [s * 0.95, 0, -0.3], wCorner);
        }
      }
    }
  }

  return { garment, trim, shirt, tallis, tallisMantle };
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
    const arch = (isWoman ? 0.090 : 0.086) - Math.pow(Math.abs(rx) / 0.074, 2) * 0.030;
    const sideY = isWoman ? 0.036 : 0.016;
    const napeY = isWoman ? -0.012 : -0.014;
    // Smooth continuous hairline: forehead arch -> temple/sideburn -> gentle arch over ear -> nape
    const tFront = smoothstep(rz, 0.018, 0.056);
    const tBack = smoothstep(-rz, 0.005, 0.045);
    const earArch = Math.abs(rx) > 0.058 ? smoothstep(0.024 - Math.abs(rz + 0.002), 0.0, 0.020) * (isWoman ? 0.022 : 0.028) : 0;
    const lineY = lerp(lerp(sideY, arch, tFront), napeY, tBack) + earArch;
    return ry >= lineY;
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
  // 2x gentle tangential fairing on hairline boundary only so temple curves read smoothly under hats
  const sAdj = Array.from({ length: mesh.verts.length }, () => new Set());
  const sEdges = new Map();
  for (const f of mesh.faces) {
    for (let k = 0; k < f.v.length; k++) {
      const a = f.v[k], b = f.v[(k + 1) % f.v.length];
      sAdj[a].add(b); sAdj[b].add(a);
      const ek = a < b ? `${a}:${b}` : `${b}:${a}`;
      sEdges.set(ek, (sEdges.get(ek) || 0) + 1);
    }
  }
  const sBorder = new Set();
  for (const [ek, cnt] of sEdges) if (cnt === 1) { const [a, b] = ek.split(':').map(Number); sBorder.add(a); sBorder.add(b); }
  for (let it = 0; it < 2; it++) {
    const next = mesh.verts.map((p) => [p[0], p[1], p[2]]);
    for (const id of sBorder) {
      const nbs = sAdj[id];
      if (!nbs.size) continue;
      let sx = 0, sy = 0, sz = 0;
      for (const nb of nbs) { sx += mesh.verts[nb][0]; sy += mesh.verts[nb][1]; sz += mesh.verts[nb][2]; }
      next[id] = [lerp(mesh.verts[id][0], sx / nbs.size, 0.30), lerp(mesh.verts[id][1], sy / nbs.size, 0.30), lerp(mesh.verts[id][2], sz / nbs.size, 0.30)];
    }
    for (const id of sBorder) mesh.verts[id] = next[id];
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
  // Face-centroid filtering on exact measured male_young anatomy (prevents philtrum culling & pinched ear tabs!)
  const cheekDrop = cfg.cheekLineDrop ?? 0;
  const minZ = cfg.minZ ?? 0.014;
  const isBeardFace = (f) => {
    let sx = 0, sy = 0, sz = 0, nx = 0, ny = 0, nz = 0;
    const cnt = f.v.length;
    for (const vi of f.v) {
      const p = targetVerts[vi];
      const n = vNorm[vi];
      sx += p[0] - hd[0]; sy += p[1] - hd[1]; sz += p[2] - hd[2];
      nx += n[0]; ny += n[1]; nz += n[2];
    }
    const cx = sx / cnt, cy = sy / cnt, cz = sz / cnt;
    const ax = Math.abs(cx);
    if (cz < minZ || ax > 0.077 || cy > 0.024) return false;
    const fn = norm3([nx, ny, nz]);
    const radDir = norm3([cx * 1.15, (cy - 0.01) * 0.55, cz]);
    if (dot3(fn, radDir) < 0.12) return false;

    // Reject inner mouth cavity faces behind the lips
    if (ax < 0.028 && cz < 0.095 && cy > -0.038 && cy < -0.020) return false;

    // 1. Smooth elliptical lip cutout matching measured mouth parting (ry = -31.5 mm)
    const lipEll = Math.hypot(ax / 0.0225, (cy + 0.0315) / 0.0072);
    if (cz > 0.092 && lipEll < 1.0) return false;

    // 2. Connected full 3D mustache across philtrum (keeps 11 mm tall upper-lip quads cleanly!)
    if (ax <= 0.044 && cz >= 0.082 && cy <= -0.0105 - (ax / 0.044) * 0.008 && cy >= (ax <= 0.023 ? -0.0255 : -0.046)) {
      return true;
    }

    // 3. Single continuous cheek-to-sideburn curve (NO separate pinched sideburnOk box tab!)
    if (cz >= minZ && cy <= cfg.cheekRise) {
      if (cz > 0.114 && cy > -0.036) return false;
      const tBack = smoothstep(0.096 - cz, 0.0, 0.068);
      const tSide = smoothstep(ax, 0.024, 0.068);
      const midCheek = smoothstep(ax, 0.028, 0.045) * (1 - smoothstep(ax, 0.054, 0.068));
      const cheekMax = lerp(-0.028, 0.016, Math.max(tSide * 0.72, tBack * 0.88)) - cheekDrop * midCheek + (cfg.cheekTopOffset ?? 0);
      const neckMin = lerp(-0.090, -0.046, smoothstep(0.092 - cz, 0.020, 0.072));
      if (cy <= cheekMax && cy >= neckMin) return true;
    }
    return false;
  };

  // Extract outer beard faces and keep ONLY the largest connected component (removes detached earlobe patches)
  const rawKept = mhBase.bodyFaces.filter(isBeardFace);
  const vToBeardFaces = new Map();
  for (let fi = 0; fi < rawKept.length; fi++) {
    for (const vi of rawKept[fi].v) {
      let arr = vToBeardFaces.get(vi);
      if (!arr) { arr = []; vToBeardFaces.set(vi, arr); }
      arr.push(fi);
    }
  }
  const bVis = new Uint8Array(rawKept.length);
  let bestComp = [];
  for (let fi = 0; fi < rawKept.length; fi++) {
    if (bVis[fi]) continue;
    const comp = [];
    const stack = [fi];
    bVis[fi] = 1;
    while (stack.length) {
      const cur = stack.pop();
      comp.push(cur);
      for (const vi of rawKept[cur].v) {
        for (const nb of (vToBeardFaces.get(vi) || [])) {
          if (!bVis[nb]) { bVis[nb] = 1; stack.push(nb); }
        }
      }
    }
    if (comp.length > bestComp.length) bestComp = comp;
  }
  const kept = bestComp.map((idx) => rawKept[idx]);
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

  // Build solid FrontSide sculpted outer beard with separate mustache volume & soft recessed borders
  const mesh = newMesh(false, true);
  const vMap = new Map();
  for (const vi of usedV) {
    const p = targetVerts[vi];
    const rx = p[0] - hd[0], ry = p[1] - hd[1], rz = p[2] - hd[2];
    const ax = Math.abs(rx);
    const n = vNorm[vi];
    const isBorder = borderSet.has(vi);
    const isLipEdge = isBorder && ax <= 0.028 && rz > 0.092 && ry >= -0.042 && ry <= -0.020;
    const isUpperCheek = ry >= -0.044 && rz >= 0.042;
    const featherRings = isUpperCheek ? 5.0 : 3.5;
    const dNorm = clamp((distBFS.get(vi) || 0) / featherRings, 0, 1);
    const edgeFeather = Math.pow(smoothstep(dNorm, 0.0, isUpperCheek ? 1.0 : 0.85), isUpperCheek ? 1.85 : 1.15);

    const jawZ0 = cfg.jawHangZ ?? 0.038;
    const jawFocus = smoothstep(ry, -0.020, -0.066) * smoothstep(rz, jawZ0, 0.098);
    const sideFactor = lerp(1.0, cfg.sideSwell ?? 1.0, smoothstep(ax, 0.024, 0.062));
    const mustDist = isBorder
      ? (isLipEdge ? 0.0005 : -0.0006)
      : (0.0018 + (cfg.mustacheSwell ?? 0.004) * (0.45 + 0.55 * (1 - ax / 0.044)));
    const baseClear = cfg.swell <= 0.006 ? 0.0010 : 0.0004;
    const bodyDist = isBorder
      ? (isLipEdge ? 0.0004 : -0.0008)
      : (baseClear + edgeFeather * cfg.swell * (0.42 + 0.58 * jawFocus) * sideFactor);
    const mustBlend = (ax <= 0.042 && rz > 0.084) ? smoothstep(ry, -0.028, -0.021) : 0;

    let lockWave = 0;
    if (cfg.curlMode === 'coiled') {
      lockWave = Math.sin(rx * 340) * Math.cos(ry * 320) * cfg.lockAmp * edgeFeather;
    } else if (cfg.curlMode === 'teimani') {
      lockWave = Math.sin(rx * 240 + ry * 140) * cfg.lockAmp * edgeFeather * (0.45 + 0.55 * jawFocus);
    } else if (cfg.curlMode === 'wavy') {
      lockWave = (Math.sin(rx * cfg.lockFreq) * 0.65 + Math.sin(rx * cfg.lockFreq * 1.9 + 1.3) * 0.35) * cfg.lockAmp * edgeFeather * (0.35 + 0.65 * jawFocus);
    } else {
      lockWave = Math.sin(rx * cfg.lockFreq) * 0.55 * cfg.lockAmp * edgeFeather * (0.35 + 0.65 * jawFocus);
    }
    const outDist = lerp(bodyDist, mustDist, mustBlend) + lockWave;

    // Jaw-wide gravity hang: boxBottom squares Chassidic/Ethiopian/neat hems; low boxBottom tapers Sephardi/Garibaldi!
    const hangZone = smoothstep(ry, -0.034, -0.072) * smoothstep(rz, jawZ0, 0.092) * edgeFeather;
    const cosW = Math.max(0, Math.cos(clamp(ax / (cfg.hangWidth || 0.082), 0, 1) * Math.PI * 0.5));
    const widthTaper = lerp(Math.pow(cosW, cfg.taper), Math.pow(cosW, 0.12), cfg.boxBottom ?? 0);
    const hemWave = cfg.twinWave
      ? (1 + 0.09 * Math.sin(rx * 135) + 0.05 * Math.cos(rx * 220))
      : cfg.curlMode === 'wavy'
        ? (1 + 0.12 * Math.sin(rx * cfg.lockFreq * 0.85) + 0.06 * Math.cos(rx * cfg.lockFreq * 1.45))
        : cfg.curlMode === 'teimani'
          ? (1 + 0.09 * Math.sin(rx * cfg.lockFreq * 0.95))
          : (1 + 0.04 * Math.sin(rx * cfg.lockFreq * 0.85));
    const hangDrop = cfg.hang * hangZone * (0.35 + 0.65 * widthTaper) * hemWave;
    const zDrape = hangDrop * (cfg.chinForward ?? 0);

    const lateralFlare = 1 + (cfg.bottomFlare ?? 0) * hangZone * (0.35 + 0.65 * smoothstep(ax, 0.006, 0.045));
    const localP = [rx * lateralFlare + n[0] * outDist, ry + n[1] * outDist * 0.45 - hangDrop, rz + n[2] * outDist + zDrape];
    const id = mesh.verts.length;
    vMap.set(vi, id);
    mesh.verts.push(localP);
    // Vertical hair-growth UVs matching straight / wavy / coiled beard textures
    const u = rx * 9.5 + 0.5;
    const v = clamp((0.03 - localP[1]) / (0.12 + cfg.hang), 0, 1);
    mesh.uvs.push([u, 1 - v]);
    // Soft upper-cheek root blending (no dark marker outline on cheeks!) with rich lower-jaw AO
    const aoFloor = isUpperCheek ? 0.94 : 0.58;
    const rootAO = lerp(aoFloor, 1.0, smoothstep(dNorm, 0.0, 0.55) * (0.80 + 0.20 * (1 - clamp(hangDrop / Math.max(0.01, cfg.hang), 0, 1) * 0.28)));
    mesh.colors.push([rootAO, rootAO, rootAO]);
  }
  for (const f of kept) {
    const nv = f.v.map((vi) => vMap.get(vi));
    mesh.faces.push({ v: nv, t: nv });
  }
  // 4x tangential fairing on beard interior & cheekline boundary (softens cutout edges)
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
  for (let it = 0; it < 4; it++) {
    const next = mesh.verts.map((p) => [p[0], p[1], p[2]]);
    for (let id = 0; id < mesh.verts.length; id++) {
      const nbs = bAdj[id];
      if (!nbs.size) continue;
      let sx = 0, sy = 0, sz = 0;
      for (const nb of nbs) { sx += mesh.verts[nb][0]; sy += mesh.verts[nb][1]; sz += mesh.verts[nb][2]; }
      const k = bBorder.has(id) ? 0.36 : 0.24;
      next[id] = [lerp(mesh.verts[id][0], sx / nbs.size, k), lerp(mesh.verts[id][1], sy / nbs.size, k), lerp(mesh.verts[id][2], sz / nbs.size, k)];
    }
    for (let id = 0; id < mesh.verts.length; id++) mesh.verts[id] = next[id];
  }

  const anchorPool = mesh.verts.filter((v) => v[1] < -0.046 && v[2] > 0.046);
  const findBeardAnchor = (tx, ty, tz) => {
    let best = null, bestD = 1e9;
    for (const v of anchorPool) {
      const d = (v[0] - tx) ** 2 * 1.4 + (v[1] - ty) ** 2 + (v[2] - tz) ** 2;
      if (d < bestD) { bestD = d; best = v; }
    }
    if (!best) return [tx, ty, tz];
    const dx = -best[0], dy = -0.055 - best[1], dz = 0.040 - best[2];
    const dl = Math.hypot(dx, dy, dz) || 1;
    return [best[0] + (dx / dl) * 0.0050, best[1] + (dy / dl) * 0.0050, best[2] + (dz / dl) * 0.0050];
  };

  // Layer 2A: Sculpted 3D arching mustache wings framing upper lip cleanly (twist-free!)
  if (cfg.mustWings > 0) {
    const mw = cfg.mustWings;
    for (const s of [-1, 1]) {
      const mPts = [
        [s * 0.003, -0.0155, 0.115],
        [s * 0.010, -0.0170, 0.1155 + 0.0015 * mw],
        [s * 0.018, -0.0205, 0.113 + 0.0015 * mw],
        [s * 0.025, -0.0265, 0.106 + 0.0005 * mw],
        [s * 0.030, -0.0335, 0.097],
      ];
      const mWidths = [0.006 * mw, 0.0085 * mw, 0.009 * mw, 0.0075 * mw, 0.0045 * mw].map((v) => clamp(v, 0.0035, 0.0115));
      const mThick = [0.0035 * mw, 0.0052 * mw, 0.0055 * mw, 0.0045 * mw, 0.0025 * mw].map((v) => clamp(v, 0.0020, 0.0068));
      addBeardLock(mesh, mPts, mWidths, mThick, 0.62, 0.88, 0.80, 6);
    }
  }

  // Layer 2B: Staggered sculpted 3D hair locks anchored directly into beard core!
  if ((cfg.lockCount || 0) > 0) {
    const count = cfg.lockCount;
    const baseLen = cfg.lockLen || 0.03;
    for (let li = 0; li < count; li++) {
      const uFrac = count === 1 ? 0 : (li / (count - 1)) * 2 - 1; // -1..+1 across jaw front
      const maxAng = cfg.hang >= 0.055 ? 0.78 : 0.62;
      const ang = uFrac * maxAng;
      const axFrac = Math.abs(uFrac);
      const hash = Math.sin(li * 12.9898 + count * 78.233) * 43758.5453;
      const rnd = hash - Math.floor(hash);
      const cosW = Math.max(0, Math.cos(clamp(axFrac * 0.88, 0, 1) * Math.PI * 0.5));
      const widthProf = lerp(Math.pow(cosW, cfg.taper), Math.pow(cosW, 0.14), cfg.boxBottom ?? 0);
      const twinDip = cfg.twinWave ? (0.90 + 0.16 * Math.abs(Math.sin(uFrac * Math.PI * 1.1))) : 1.0;

      const r0 = findBeardAnchor(Math.sin(ang) * 0.052, -0.052 - 0.020 * cosW + (rnd - 0.5) * 0.005, Math.cos(ang) * 0.056 + 0.044);

      const len = baseLen * (0.45 + 0.60 * widthProf) * (0.90 + 0.24 * rnd) * twinDip;
      const sway = (rnd - 0.5) * (cfg.curlMode === 'wavy' ? 0.011 : 0.005);
      const fwd = (cfg.chinForward ?? 0) * len * 0.72 + 0.002 + (cfg.swell * 0.25) * cosW;
      const tone = lerp(0.86, 1.04, rnd);

      const pts = [
        r0,
        [r0[0] * 0.99 + sway * 0.25, r0[1] - len * 0.30, r0[2] + fwd * 0.85],
        [r0[0] * 0.94 + sway * 0.68, r0[1] - len * 0.68, r0[2] + fwd * 0.62],
        [r0[0] * 0.88 + sway,        r0[1] - len,        r0[2] + fwd * 0.28],
      ];
      const wBase = clamp(0.011 + cfg.swell * 0.36, 0.010, 0.021) * (0.85 + 0.22 * (1 - axFrac));
      const tBase = clamp(wBase * 0.62, 0.006, 0.014);
      addBeardLock(
        mesh, pts,
        [wBase * 0.32, wBase * 0.88, wBase * 0.68, wBase * 0.22],
        [tBase * 0.28, tBase * 0.84, tBase * 0.60, tBase * 0.18],
        0.58 * tone, 0.86 * tone, 0.74 * tone, 6,
      );
    }
  }

  // Authentic Teimani curled simanim (peyos) added AFTER fairing so tight spiral silhouette stays crisp
  if (cfg.withSimanim) {
    for (const s of [-1, 1]) {
      const pts = [];
      const widths = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const baseX = lerp(0.075, 0.068, Math.pow(t, 1.05));
        const baseZ = lerp(0.028, 0.036, t);
        const spiral = t * TAU * 2.75;
        pts.push([s * (baseX + 0.0028 * Math.sin(spiral)), lerp(0.046, -0.044, t), baseZ + 0.0038 * Math.cos(spiral)]);
        widths.push(lerp(0.0115, 0.0075, t));
      }
      const startV = mesh.verts.length;
      addStrapMesh(mesh, pts, widths, 0.0095, null, 8);
      for (let vi = startV; vi < mesh.verts.length; vi++) {
        const tCol = clamp((0.046 - mesh.verts[vi][1]) / 0.090, 0, 1);
        const cVal = lerp(0.62, 0.92, tCol);
        mesh.colors[vi] = [cVal, cVal, cVal];
      }
    }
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

  // Measured MakeHuman skull + hair reference (relative to joint-head):
  //   male_young (+5 mm hair): y=0.080 -> rx=0.076, rz=0.105, cz=+0.009; topY=0.1525
  //   female_young (headScale=0.94): target male-scale rx=0.078, rz=0.102, cz=+0.008, topY=0.149

  // 1. Borsalino fedora (closed 4 mm snap-brim, pinched teardrop crown, center-dent bash, ribbon bow)
  {
    const brimDy = (a) => -0.013 * Math.sin(a) + 0.009 * Math.max(0, -Math.sin(a)) - 0.003 * Math.cos(a) * Math.cos(a) - 0.004 * (1 - Math.sin(a));
    const hat = newMesh(false, false);
    addRingLoft(hat, [
      // Watertight underside -> rolled outer edge -> topside -> pinched crown -> teardrop bash
      { c: [0, 0.072, 0.009], rx: 0.078, rz: 0.104, dy: (a) => -0.004 * Math.sin(a) - 0.004 * (1 - Math.sin(a)) },
      { c: [0, 0.069, 0.009], rx: 0.112, rz: 0.128, dy: (a) => brimDy(a) * 0.55 },
      { c: [0, 0.071, 0.009], rx: 0.138, rz: 0.152, dy: brimDy },
      { c: [0, 0.073, 0.009], rx: 0.140, rz: 0.154, dy: brimDy },
      { c: [0, 0.075, 0.009], rx: 0.138, rz: 0.152, dy: brimDy },
      { c: [0, 0.073, 0.009], rx: 0.112, rz: 0.128, dy: (a) => brimDy(a) * 0.55 },
      { c: [0, 0.074, 0.009], rx: 0.079, rz: 0.105, dy: (a) => -0.002 * Math.sin(a) - 0.004 * (1 - Math.sin(a)) },
      { c: [0, 0.098, 0.009], rx: 0.079, rz: 0.105, shapeX: (a) => 1 - 0.03 * Math.max(0, Math.sin(a)) },
      { c: [0, 0.130, 0.009], rx: 0.075, rz: 0.100, shapeX: (a) => 1 - 0.11 * Math.max(0, Math.sin(a)) },
      { c: [0, 0.158, 0.008], rx: 0.068, rz: 0.092, shapeX: (a) => 1 - 0.16 * Math.max(0, Math.sin(a)), dy: (a) => -0.004 * Math.cos(a) * Math.cos(a) },
      { c: [0, 0.168, 0.007], rx: 0.052, rz: 0.074, shapeX: (a) => 1 - 0.15 * Math.max(0, Math.sin(a)), dy: (a) => -0.011 * Math.cos(a) * Math.cos(a) + 0.004 * Math.sin(a) },
      { c: [0, 0.160, 0.006], rx: 0.018, rz: 0.040 },
    ], 64, null, { capEnd: true, uScale: 2.0, vScale: 2.0 });
    const band = newMesh(false, false);
    addRingLoft(band, [
      { c: [0, 0.074, 0.009], rx: 0.0825, rz: 0.1085, dy: (a) => -0.002 * Math.sin(a) - 0.004 * (1 - Math.sin(a)) },
      { c: [0, 0.097, 0.009], rx: 0.0815, rz: 0.1075, shapeX: (a) => 1 - 0.03 * Math.max(0, Math.sin(a)) },
    ], 64, null, { uScale: 2.0, vScale: 1.0 });
    // Folded satin grosgrain knot/bow on left side (+X)
    addStrapMesh(band, [
      [0.082, 0.085, -0.006],
      [0.084, 0.085, 0.012],
      [0.082, 0.085, 0.030],
    ], [0.018, 0.024, 0.018], 0.008, null, 8);
    specs.headwear_borsalino_sculpt = [
      { name: 'borsalino_crown', file: writeMesh(outDir, 'hw_borsalino_crown', hat), mat: 'hat_mat' },
      { name: 'borsalino_band', file: writeMesh(outDir, 'hw_borsalino_band', band), mat: 'band_mat' },
    ];
  }

  // 2. Shtreimel (proportionate plush sable fur halo, recessed velvet dome, cheek-hugging peyos)
  {
    const shDy = (a) => 0.005 * Math.sin(a) - 0.005;
    const fur = newMesh(false, false);
    addRingLoft(fur, [
      { c: [0, 0.066, 0.009], rx: 0.078, rz: 0.104, dy: shDy },
      { c: [0, 0.072, 0.009], rx: 0.114, rz: 0.126, dy: shDy, foldAmp: 0.003, foldFreq: 18 },
      { c: [0, 0.096, 0.008], rx: 0.124, rz: 0.136, dy: (a) => shDy(a) * 0.6, foldAmp: 0.005, foldFreq: 18, phase: 0.4, foldAmp2: 0.002, foldFreq2: 31 },
      { c: [0, 0.126, 0.007], rx: 0.122, rz: 0.134, foldAmp: 0.005, foldFreq: 18, phase: 0.9, foldAmp2: 0.002, foldFreq2: 29 },
      { c: [0, 0.150, 0.007], rx: 0.108, rz: 0.120, foldAmp: 0.003, foldFreq: 16, phase: 1.3 },
      { c: [0, 0.156, 0.007], rx: 0.085, rz: 0.096 },
    ], 48, null, { capEnd: true, uScale: 3.0, vScale: 2.5 });
    const cap = newMesh(false, false);
    addRingLoft(cap, [
      { c: [0, 0.154, 0.007], rx: 0.086, rz: 0.098 },
      { c: [0, 0.165, 0.007], rx: 0.068, rz: 0.078 },
      { c: [0, 0.170, 0.007], rx: 0.036, rz: 0.042 },
      { c: [0, 0.171, 0.007], rx: 0.012, rz: 0.014 },
    ], 36, null, { capEnd: true });
    const peyos = newMesh(false, false);
    for (const s of [-1, 1]) {
      const pts = [];
      const widths = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const baseX = lerp(0.075, 0.068, Math.pow(t, 1.05));
        const baseZ = lerp(0.025, 0.034, t);
        const spiral = t * TAU * 2.0;
        pts.push([s * (baseX + 0.0025 * Math.sin(spiral)), lerp(0.068, -0.038, t), baseZ + 0.0030 * Math.cos(spiral)]);
        widths.push(lerp(0.012, 0.007, t));
      }
      addStrapMesh(peyos, pts, widths, 0.009, null, 8);
    }
    specs.headwear_shtreimel_sculpt = [
      { name: 'shtreimel_fur', file: writeMesh(outDir, 'hw_shtreimel_fur', fur), mat: 'fur_mat' },
      { name: 'shtreimel_cap', file: writeMesh(outDir, 'hw_shtreimel_cap', cap), mat: 'velvet_cap_mat' },
      { name: 'shtreimel_peyos', file: writeMesh(outDir, 'hw_shtreimel_peyos', peyos), mat: 'peyos_mat' },
    ];
  }

  // 3. Turban (snug linen cap curving down around temples/occiput + 4 crisp overlapping diagonal wrap bands)
  {
    const turbDy = (a) => 0.012 * Math.sin(a) - 0.010 * (1 - Math.sin(a));
    const tb = newMesh(false, false);
    addRingLoft(tb, [
      { c: [0, 0.068, 0.008], rx: 0.078, rz: 0.104, dy: turbDy },
      { c: [0, 0.098, 0.008], rx: 0.082, rz: 0.108, dy: (a) => turbDy(a) * 0.65 },
      { c: [0, 0.132, 0.006], rx: 0.074, rz: 0.096, dy: (a) => turbDy(a) * 0.30 },
      { c: [0, 0.156, 0.004], rx: 0.048, rz: 0.064 },
      { c: [0, 0.160, 0.003], rx: 0.018, rz: 0.024 },
    ], 48, null, { capEnd: true, uScale: 2.5, vScale: 2.5 });
    const bandSpecs = [
      { y: 0.078, rx: 0.087, rz: 0.112, h: 0.014, tilt: 0.11, phase: 0.2 },
      { y: 0.095, rx: 0.093, rz: 0.118, h: 0.015, tilt: -0.10, phase: 1.1 },
      { y: 0.113, rx: 0.094, rz: 0.119, h: 0.015, tilt: 0.11, phase: 2.0 },
      { y: 0.131, rx: 0.086, rz: 0.111, h: 0.013, tilt: -0.09, phase: 2.9 },
    ];
    for (let idx = 0; idx < bandSpecs.length; idx++) {
      const bs = bandSpecs[idx];
      const bDy = (a) => Math.cos(a) * bs.tilt * 0.085 + turbDy(a) * (1 - idx * 0.22);
      const innerRx = idx === 0 ? bs.rx - 0.010 : bs.rx - 0.009;
      const innerRz = idx === 0 ? bs.rz - 0.010 : bs.rz - 0.009;
      addRingLoft(tb, [
        { c: [0, bs.y - bs.h, 0.008], rx: innerRx, rz: innerRz, dy: bDy },
        { c: [0, bs.y - bs.h * 0.85, 0.008], rx: bs.rx, rz: bs.rz, dy: bDy, foldAmp: 0.0012, foldFreq: 14, phase: bs.phase },
        { c: [0, bs.y + bs.h * 0.85, 0.008], rx: bs.rx, rz: bs.rz, dy: bDy, foldAmp: 0.0015, foldFreq: 16, phase: bs.phase + 0.5 },
        { c: [0, bs.y + bs.h, 0.008], rx: bs.rx - 0.009, rz: bs.rz - 0.009, dy: bDy },
      ], 48, null, { uScale: 3.0, vScale: 2.0 });
    }
    specs.headwear_turban_sculpt = [
      { name: 'turban_wrap', file: writeMesh(outDir, 'hw_turban_wrap', tb), mat: 'turban_mat' },
    ];
  }

  // 4. Tichel (graceful draped headscarf + soft forehead twist band + gathered nape bun & short tails)
  {
    const rimDy = (a) => 0.026 * Math.sin(a) + 0.014 * Math.pow(Math.cos(a), 2);
    const tc = newMesh(false, false);
    addRingLoft(tc, [
      { c: [0, 0.050, 0.007], rx: 0.085, rz: 0.109, dy: rimDy },
      { c: [0, 0.086, 0.007], rx: 0.087, rz: 0.110, dy: (a) => rimDy(a) * 0.55, foldAmp: 0.0018, foldFreq: 10 },
      { c: [0, 0.120, 0.005], rx: 0.081, rz: 0.102, foldAmp: 0.0024, foldFreq: 10, phase: 0.4 },
      { c: [0, 0.146, 0.003], rx: 0.058, rz: 0.073, foldAmp: 0.0014, foldFreq: 8 },
      { c: [0, 0.158, 0.002], rx: 0.020, rz: 0.026 },
    ], 48, null, { capEnd: true, uScale: 2.2, vScale: 2.2 });
    const band = newMesh(false, false);
    addRingLoft(band, [
      { c: [0, 0.053, 0.007], rx: 0.087, rz: 0.111, dy: rimDy },
      { c: [0, 0.069, 0.008], rx: 0.091, rz: 0.115, dy: (a) => rimDy(a) * 0.82, foldAmp: 0.0014, foldFreq: 12 },
      { c: [0, 0.087, 0.008], rx: 0.090, rz: 0.114, dy: (a) => rimDy(a) * 0.62, foldAmp: 0.0012, foldFreq: 12, phase: 0.6 },
      { c: [0, 0.097, 0.007], rx: 0.085, rz: 0.109, dy: (a) => rimDy(a) * 0.46 },
    ], 48, null, { uScale: 2.5, vScale: 2.0 });
    // Gathered knotted nape bun tucked organically against occiput
    const bun = newMesh(false, false);
    addRingLoft(bun, [
      { c: [0, 0.022, -0.092], rx: 0.018, rz: 0.014 },
      { c: [0, 0.036, -0.098], rx: 0.048, rz: 0.029, foldAmp: 0.002, foldFreq: 8 },
      { c: [0, 0.052, -0.100], rx: 0.052, rz: 0.032, foldAmp: 0.002, foldFreq: 8, phase: 0.5 },
      { c: [0, 0.068, -0.094], rx: 0.038, rz: 0.024 },
      { c: [0, 0.078, -0.086], rx: 0.014, rz: 0.012 },
    ], 24, null, { capStart: true, capEnd: true, uScale: 1.5, vScale: 1.5 });
    // Two short soft draped scarf tails resting flush against the nape
    for (const s of [-1, 1]) {
      addStrapMesh(bun, [
        [s * 0.018, 0.036, -0.095],
        [s * 0.024, 0.002, -0.094],
        [s * 0.020, -0.034, -0.089],
      ], [0.028, 0.032, 0.022], 0.011, null, 10);
    }
    specs.headwear_tichel_sculpt = [
      { name: 'tichel_crown', file: writeMesh(outDir, 'hw_tichel_crown', tc), mat: 'tichel_mat' },
      { name: 'tichel_band', file: writeMesh(outDir, 'hw_tichel_band', band), mat: 'tichel_mat' },
      { name: 'tichel_tail', file: writeMesh(outDir, 'hw_tichel_tail', bun), mat: 'tichel_mat' },
    ];
  }

  // 5. Sheitel (single continuous seamless center-parted shoulder-length hair surface — zero visor ledge!)
  {
    const sh = newMesh(false, false);
    const cols = 56;
    const rows = 15;
    const yTop = 0.158;
    const yDomeBase = 0.088;
    const crownZ = 0.004;

    const profileAt = (a, s, inset = 0) => {
      const dFront = Math.abs(Math.atan2(Math.cos(a), Math.sin(a))); // 0 at +Z forehead, PI/2 ears, PI back
      const faceCurve = Math.pow(smoothstep(dFront, 0.14, 0.86), 1.25);
      const yBot = lerp(0.082, -0.105, faceCurve);
      const y = lerp(yTop, yBot, Math.pow(s, 1.15));

      // Smooth dome above yDomeBase -> flowing shoulder drape clearing ears (0.089) cleanly below
      const uDome = clamp((y - yDomeBase) / (yTop - yDomeBase), 0, 1);
      const domeScale = Math.sqrt(Math.max(0.015, 1 - uDome * uDome));
      let rxBase, rzBase, cz;
      if (y >= yDomeBase) {
        rxBase = 0.085 * domeScale;
        rzBase = 0.105 * domeScale;
        cz = lerp(0.007, crownZ, uDome);
      } else {
        const tDrop = clamp((yDomeBase - y) / (yDomeBase - (-0.105)), 0, 1);
        const earBulge = Math.sin(tDrop * Math.PI * 0.78);
        rxBase = lerp(0.085, 0.089, tDrop) + 0.010 * earBulge; // reaches ~0.096 over ears, tapers gently to 0.089 at hem
        rzBase = lerp(0.105, 0.096, tDrop) + 0.004 * earBulge;
        cz = lerp(0.007, -0.002, tDrop);
      }
      // Gentle center-part groove on top + natural hairline tuck right onto forehead skin (zero floating overhang!)
      const partGroove = 0.0028 * Math.exp(-Math.pow(Math.cos(a) / 0.16, 2)) * smoothstep(y, 0.075, 0.135) * (1 - uDome * 0.65);
      const hairlineTuck = smoothstep(s, 0.78, 1.0) * (1 - smoothstep(dFront, 0.12, 0.62));
      const tuckScale = lerp(1.0, 0.91, hairlineTuck);
      const waveAmt = smoothstep(yDomeBase - y, 0.0, 0.065) * (1 - hairlineTuck);
      const wave = (0.0028 * Math.sin(a * 14 + (yDomeBase - y) * 18) + 0.0014 * Math.cos(a * 22 - (yDomeBase - y) * 14)) * waveAmt;

      const rx = Math.max(0.006, (rxBase + wave) * tuckScale - inset);
      const rz = Math.max(0.008, (rzBase + wave) * tuckScale - inset);
      const py = y - partGroove;
      return [Math.cos(a) * rx, py, cz + Math.sin(a) * rz];
    };

    // Outer continuous surface: rows 0 (apex) -> rows (hem), descending Y -> outward winding [r0[j], r0[j+1], r1[j+1], r1[j]]
    const outerRows = [];
    for (let ri = 0; ri <= rows; ri++) {
      const s = ri === 0 ? 0.025 : ri / rows;
      const row = [];
      for (let j = 0; j <= cols; j++) {
        const a = (j / cols) * TAU;
        const pt = profileAt(a, s, 0);
        const id = sh.verts.length;
        sh.verts.push(pt);
        sh.uvs.push([(j / cols) * 3.6, (yTop - pt[1]) * 5.2]);
        row.push(id);
      }
      outerRows.push(row);
    }
    // Cap crown apex cleanly (outward +Y)
    const apexId = sh.verts.length;
    sh.verts.push([0, yTop, crownZ]);
    sh.uvs.push([1.8, 0]);
    for (let j = 0; j < cols; j++) {
      sh.faces.push({ v: [apexId, outerRows[0][j + 1], outerRows[0][j]], t: [apexId, outerRows[0][j + 1], outerRows[0][j]] });
    }
    for (let ri = 0; ri < rows; ri++) {
      for (let j = 0; j < cols; j++) {
        const a = outerRows[ri][j], b = outerRows[ri][j + 1];
        const c = outerRows[ri + 1][j + 1], d = outerRows[ri + 1][j];
        sh.faces.push({ v: [a, b, c, d], t: [a, b, c, d] });
      }
    }
    // Folded watertight inner shell (hem s=1 -> tucked back up to s=0.56 inside skull, 8 mm inset)
    const innerSteps = [1.0, 0.88, 0.72, 0.56];
    const innerRows = [];
    for (const s of innerSteps) {
      const row = [];
      for (let j = 0; j <= cols; j++) {
        const a = (j / cols) * TAU;
        const pt = profileAt(a, s, 0.008);
        const id = sh.verts.length;
        sh.verts.push(pt);
        sh.uvs.push([(j / cols) * 3.6, (yTop - pt[1]) * 5.2]);
        row.push(id);
      }
      innerRows.push(row);
    }
    // Downward hem rim stitch (outer[rows] -> inner[0])
    for (let j = 0; j < cols; j++) {
      const o0 = outerRows[rows][j], o1 = outerRows[rows][j + 1];
      const i0 = innerRows[0][j], i1 = innerRows[0][j + 1];
      sh.faces.push({ v: [o0, o1, i1, i0], t: [o0, o1, i1, i0] });
    }
    // Inner ascending wall (inward-facing FrontSide: visible under hem from low camera angles)
    for (let ri = 0; ri < innerRows.length - 1; ri++) {
      for (let j = 0; j < cols; j++) {
        const a = innerRows[ri][j], b = innerRows[ri][j + 1];
        const c = innerRows[ri + 1][j + 1], d = innerRows[ri + 1][j];
        sh.faces.push({ v: [a, b, c, d], t: [a, b, c, d] });
      }
    }
    specs.headwear_sheitel_sculpt = [
      { name: 'sheitel_hair', file: writeMesh(outDir, 'hw_sheitel_hair', sh), mat: 'sheitel_mat' },
    ];
  }

  // 6. Bukharian kippah (snug tilted embroidered pillbox + slim gold braid bands)
  {
    const tilt = (a) => 0.010 * Math.sin(a);
    const bk = newMesh(false, false);
    addRingLoft(bk, [
      { c: [0, 0.088, 0.006], rx: 0.079, rz: 0.102, dy: tilt },
      { c: [0, 0.118, 0.005], rx: 0.077, rz: 0.099, dy: (a) => tilt(a) * 0.9 },
      { c: [0, 0.146, 0.003], rx: 0.073, rz: 0.094, dy: (a) => tilt(a) * 0.7 },
      { c: [0, 0.156, 0.002], rx: 0.048, rz: 0.062 },
      { c: [0, 0.160, 0.001], rx: 0.016, rz: 0.018 },
    ], 48, null, { capEnd: true, uScale: 2.0, vScale: 2.0 });
    const braid = newMesh(false, false);
    for (const [yy, rx, rz, zz, tf] of [[0.091, 0.0805, 0.1035, 0.006, 1.0], [0.143, 0.0745, 0.0955, 0.003, 0.72]]) {
      addRingLoft(braid, [
        { c: [0, yy - 0.0035, zz], rx, rz, dy: (a) => tilt(a) * tf },
        { c: [0, yy + 0.0035, zz], rx, rz, dy: (a) => tilt(a) * tf },
      ], 48, null, { uScale: 2.0, vScale: 1.0 });
    }
    specs.headwear_bukharian_sculpt = [
      { name: 'bukharian_crown', file: writeMesh(outDir, 'hw_bukharian_crown', bk), mat: 'bukharian_mat' },
      { name: 'bukharian_braid', file: writeMesh(outDir, 'hw_bukharian_braid', braid), mat: 'bukharian_gold_mat' },
    ];
  }

  // 7. Kippah Serugah (crown-hugging tilted ellipsoid kippah with tucked 3.5 mm rolled rim + polar knit UVs!)
  {
    const sr = newMesh(false, false);
    const C = [0, 0.068, 0.005];
    const Rx = 0.082, Ry = 0.092, Rz = 0.111;
    const tiltX = -0.20; // tilts apex ~11.5° backward so front stays off forehead & rear stays proud of hair!
    const ct = Math.cos(tiltX), st = Math.sin(tiltX);
    const xform = (lx, ly, lz) => [C[0] + lx, C[1] + ly * ct - lz * st, C[2] + ly * st + lz * ct];
    const segs = 48;
    // Ascending profile: tucked inner rim -> rolled edge -> outer dome rising up to apex
    const phis = [
      [0.98, -0.0020],
      [1.02, 0.0010],
      [1.00, 0.0032],
      [0.82, 0.0026],
      [0.62, 0.0024],
      [0.42, 0.0022],
      [0.20, 0.0020],
      [0.04, 0.0018],
    ];
    const rows = [];
    for (const [phi, dr] of phis) {
      const sp = Math.sin(phi), cp = Math.cos(phi);
      const row = [];
      for (let j = 0; j < segs; j++) {
        const a = (j / segs) * TAU;
        const p = xform((Rx + dr) * sp * Math.cos(a), (Ry + dr) * cp, (Rz + dr) * sp * Math.sin(a));
        const id = sr.verts.length;
        sr.verts.push(p);
        const rUv = clamp(phi / 1.02, 0, 1) * 0.48;
        sr.uvs.push([0.5 + rUv * Math.cos(a), 0.5 + rUv * Math.sin(a)]);
        row.push(id);
      }
      rows.push(row);
    }
    for (let i = 0; i < rows.length - 1; i++) {
      for (let j = 0; j < segs; j++) {
        const jn = (j + 1) % segs;
        const a = rows[i][j], b = rows[i][jn];
        const c = rows[i + 1][jn], d = rows[i + 1][j];
        sr.faces.push({ v: [a, d, c, b], t: [a, d, c, b] });
      }
    }
    const apexId = sr.verts.length;
    sr.verts.push(xform(0, Ry + 0.0018, 0));
    sr.uvs.push([0.5, 0.5]);
    const topRow = rows[rows.length - 1];
    for (let j = 0; j < segs; j++) {
      const jn = (j + 1) % segs;
      sr.faces.push({ v: [apexId, topRow[jn], topRow[j]], t: [apexId, topRow[jn], topRow[j]] });
    }
    specs.headwear_serugah_sculpt = [
      { name: 'serugah_dome', file: writeMesh(outDir, 'hw_serugah_dome', sr), mat: 'serugah_mat' },
    ];
  }

  // 8. Beret (snug ribbed wool headband + soft rounded wool crown draped gently back-left + tiny top stem)
  {
    const br = newMesh(false, false);
    const bTilt = (a) => 0.008 * Math.sin(a);
    addRingLoft(br, [
      { c: [0.0,   0.080, 0.007],  rx: 0.077, rz: 0.101, dy: bTilt },
      { c: [0.0,   0.094, 0.007],  rx: 0.078, rz: 0.102, dy: bTilt },
      { c: [0.004, 0.099, 0.002],  rx: 0.096, rz: 0.109, dy: (a) => bTilt(a) * 0.5 },
      { c: [0.011, 0.118, -0.006], rx: 0.104, rz: 0.112, foldAmp: 0.002, foldFreq: 9 },
      { c: [0.012, 0.144, -0.008], rx: 0.096, rz: 0.104, foldAmp: 0.0018, foldFreq: 9, phase: 0.4 },
      { c: [0.011, 0.155, -0.007], rx: 0.056, rz: 0.062 },
      { c: [0.010, 0.158, -0.006], rx: 0.012, rz: 0.014 },
    ], 48, null, { capEnd: true, uScale: 2.0, vScale: 2.0 });
    // Classic small wool beret stem tab on crown center
    addRingLoft(br, [
      { c: [0.010, 0.157, -0.006], rx: 0.0055, rz: 0.0055 },
      { c: [0.010, 0.166, -0.006], rx: 0.0045, rz: 0.0045 },
    ], 12, null, { capEnd: true });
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

// ── Deterministic Head-Only UV Repack + Cylindrical Heritage Face Baker ────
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

/**
 * Repack MakeHuman head+neck UVs onto `[0, 1]^2` with positive Jacobian (upright +90° rotation,
 * zero mirroring): forehead UP, chin DOWN, ~5.5x more face texels at 512x512.
 * All 8 archetypes share `mh.uvs`, so runtime `mh-skin-*.webp` hot-swaps stay 100% aligned.
 */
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
    const top = lerp(buf[o00 + c], buf[o10 + c], tx);
    const bot = lerp(buf[o01 + c], buf[o11 + c], tx);
    out[c] = lerp(top, bot, ty);
  }
  return out;
}

function dilateGutter(buf, mask, S, ch, passes = 16) {
  const nextBuf = new Float32Array(buf);
  const nextMask = new Uint8Array(mask);
  for (let pass = 0; pass < passes; pass++) {
    let changed = 0;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const idx = y * S + x;
        if (mask[idx]) continue;
        let cnt = 0;
        let sr = 0, sg = 0, sb = 0;
        const x0 = Math.max(0, x - 1), x1 = Math.min(S - 1, x + 1);
        const y0 = Math.max(0, y - 1), y1 = Math.min(S - 1, y + 1);
        for (let ny = y0; ny <= y1; ny++) {
          for (let nx = x0; nx <= x1; nx++) {
            const ni = ny * S + nx;
            if (!mask[ni]) continue;
            const no = ni * ch;
            sr += buf[no];
            if (ch > 1) { sg += buf[no + 1]; sb += buf[no + 2]; }
            cnt++;
          }
        }
        if (cnt > 0) {
          const o = idx * ch;
          nextBuf[o] = sr / cnt;
          if (ch > 1) { nextBuf[o + 1] = sg / cnt; nextBuf[o + 2] = sb / cnt; }
          nextMask[idx] = 1;
          changed++;
        }
      }
    }
    buf.set(nextBuf);
    mask.set(nextMask);
    if (!changed) break;
  }
}

function rasterizeHeadTriangles(S, headFaces, headUvs, origUvs, verts, vNorm, shadeFn) {
  const ch = 3;
  const accum = new Float32Array(S * S * ch);
  const mask = new Uint8Array(S * S);

  const drawTri = (i0, i1, i2, t0, t1, t2) => {
    const uv0 = headUvs[t0], uv1 = headUvs[t1], uv2 = headUvs[t2];
    if (!uv0 || !uv1 || !uv2) return;
    // glTF / Three.js `flipY = false`: v=1 -> top row (py=0), v=0 -> bottom row (py=S-1).
    const x0 = uv0[0] * (S - 1), y0 = (1 - uv0[1]) * (S - 1);
    const x1 = uv1[0] * (S - 1), y1 = (1 - uv1[1]) * (S - 1);
    const x2 = uv2[0] * (S - 1), y2 = (1 - uv2[1]) * (S - 1);
    const denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
    if (Math.abs(denom) < 1e-8) return;
    const invD = 1 / denom;

    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2) - 0.5));
    const maxX = Math.min(S - 1, Math.ceil(Math.max(x0, x1, x2) + 0.5));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2) - 0.5));
    const maxY = Math.min(S - 1, Math.ceil(Math.max(y0, y1, y2) + 0.5));

    const p0 = verts[i0], p1 = verts[i1], p2 = verts[i2];
    const n0 = vNorm[i0], n1 = vNorm[i1], n2 = vNorm[i2];
    const ou0 = origUvs[t0]?.[0] ?? 0.5;
    const ou1 = origUvs[t1]?.[0] ?? 0.5;
    const ou2 = origUvs[t2]?.[0] ?? 0.5;
    const ov0 = origUvs[t0]?.[1] ?? 0.5;
    const ov1 = origUvs[t1]?.[1] ?? 0.5;
    const ov2 = origUvs[t2]?.[1] ?? 0.5;

    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const w0 = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) * invD;
        const w1 = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) * invD;
        const w2 = 1 - w0 - w1;
        if (w0 < -0.002 || w1 < -0.002 || w2 < -0.002) continue;
        const P = [
          p0[0] * w0 + p1[0] * w1 + p2[0] * w2,
          p0[1] * w0 + p1[1] * w1 + p2[1] * w2,
          p0[2] * w0 + p1[2] * w1 + p2[2] * w2,
        ];
        const N = norm3([
          n0[0] * w0 + n1[0] * w1 + n2[0] * w2,
          n0[1] * w0 + n1[1] * w1 + n2[1] * w2,
          n0[2] * w0 + n1[2] * w1 + n2[2] * w2,
        ]);
        const uOrig = ou0 * w0 + ou1 * w1 + ou2 * w2;
        const vOrig = ov0 * w0 + ov1 * w1 + ov2 * w2;
        const col = shadeFn(P, N, uOrig, vOrig);
        const idx = py * S + px;
        const o = idx * ch;
        accum[o] = col[0];
        accum[o + 1] = col[1];
        accum[o + 2] = col[2];
        mask[idx] = 1;
      }
    }
  };

  for (const f of headFaces) {
    if (f.v.length === 3) {
      drawTri(f.v[0], f.v[1], f.v[2], f.t[0], f.t[1], f.t[2]);
    } else if (f.v.length >= 4) {
      drawTri(f.v[0], f.v[1], f.v[2], f.t[0], f.t[1], f.t[2]);
      drawTri(f.v[0], f.v[2], f.v[3], f.t[0], f.t[2], f.t[3]);
    }
  }
  return { accum, mask };
}

/**
 * Directly bake all 5 heritage MakeHuman-UV skin maps from the vetted 1024x1024 seamless
 * cylindrical wraps in `public/textures/face-*.webp` (1024x1024 supersampled -> 512x512 Lanczos3),
 * plus one shared 512x512 linear zone-roughness map (`mh_head_roughness.png`).
 */
async function bakeHeritageHeadSkins(mh, headUvs) {
  const S = 1024;
  for (const spec of HERITAGE_FACE_SPECS) {
    const morph = applyMacroTarget(mh, spec.target, spec.extraTargets);
    const j = morph.joints;
    const collarY = j.neck[1] - 0.058;
    const headFaces = mh.bodyFaces.filter((f) => {
      const avgY = f.v.reduce((s, vi) => s + morph.verts[vi][1], 0) / f.v.length;
      return avgY >= collarY;
    });
    const vNorm = computeVertexNormals(morph.verts, mh.bodyFaces);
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
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const sw = srcInfo.width, sh = srcInfo.height, sch = srcInfo.channels;
    const lidSkinL = sampleBilinearRGB(srcBuf, sw, sh, sch, (spec.cx + spec.halfIpd) / 1024, (spec.eye - 26) / 1024);
    const lidSkinR = sampleBilinearRGB(srcBuf, sw, sh, sch, (spec.cx - spec.halfIpd) / 1024, (spec.eye - 26) / 1024);
    const lidSkin = [
      (lidSkinL[0] + lidSkinR[0]) * 0.45,
      (lidSkinL[1] + lidSkinR[1]) * 0.45,
      (lidSkinL[2] + lidSkinR[2]) * 0.45,
    ];
    const cleanU0 = (spec.cx + spec.halfIpd * 0.95) / 1024;
    const cleanV0 = ((spec.eye + spec.noseBase) * 0.52) / 1024;
    const avgCleanRGB = [0, 0, 0];
    for (let gy = -2; gy <= 2; gy++) {
      for (let gx = -2; gx <= 2; gx++) {
        const s = sampleBilinearRGB(srcBuf, sw, sh, sch, clamp(cleanU0 + gx * 0.0075, 0.02, 0.98), clamp(cleanV0 + gy * 0.0075, 0.02, 0.98));
        avgCleanRGB[0] += s[0]; avgCleanRGB[1] += s[1]; avgCleanRGB[2] += s[2];
      }
    }
    avgCleanRGB[0] /= 25; avgCleanRGB[1] /= 25; avgCleanRGB[2] /= 25;
    if (spec.key === 'ethiopian') {
      const lum = (avgCleanRGB[0] * 0.299 + avgCleanRGB[1] * 0.587 + avgCleanRGB[2] * 0.114) / 255;
      const gain = lum > 0.02 ? (Math.pow(clamp(lum, 0.05, 0.98), 1.18) / lum) * 0.88 : 0.88;
      avgCleanRGB[0] = clamp(28 + avgCleanRGB[0] * gain * 0.86, 28, 225);
      avgCleanRGB[1] = clamp(18 + avgCleanRGB[1] * gain * 0.78, 18, 200);
      avgCleanRGB[2] = clamp(13 + avgCleanRGB[2] * gain * 0.69, 13, 185);
    }
    const cleanSkinSample = (P) => {
      const nHash = Math.sin(P[0] * 3173 + P[1] * 5417 + P[2] * 7919) * 43758.5453;
      const grain = ((nHash - Math.floor(nHash)) - 0.5) * 6.0;
      const ryLoc = P[1] - j.head[1];
      const upperW = smoothstep(ryLoc, -0.02, 0.06);
      const neckFade = smoothstep(-0.06 - ryLoc, 0.0, 0.08);
      return [
        clamp((avgCleanRGB[0] + grain) * lerp(1.0, 1.02, upperW) * lerp(1.0, 0.94, neckFade), 0, 255),
        clamp((avgCleanRGB[1] + grain) * lerp(1.0, 1.00, upperW) * lerp(1.0, 0.94, neckFade), 0, 255),
        clamp((avgCleanRGB[2] + grain) * lerp(1.0, 0.98, upperW) * lerp(1.0, 0.96, neckFade), 0, 255),
      ];
    };
    const hairLineFront = spec.isWoman ? 0.092 : 0.088;
    const scalpBase = [
      lerp(spec.cheekRGB[0], spec.hairRootRGB[0], 0.22),
      lerp(spec.cheekRGB[1], spec.hairRootRGB[1], 0.22),
      lerp(spec.cheekRGB[2], spec.hairRootRGB[2], 0.22),
    ];

    const { accum, mask } = rasterizeHeadTriangles(S, headFaces, headUvs, mh.uvs, morph.verts, vNorm, (P, N, uOrig, vOrig) => {
      // 4. Inner eye-socket / cavity swatches -> dark shadowed skin
      if (uOrig < 0.18) {
        return [spec.cheekRGB[0] * 0.42, spec.cheekRGB[1] * 0.42, spec.cheekRGB[2] * 0.42];
      }
      // 5. Lower collar & nape UV islands -> smooth clean skin (zero beard/mouth bleed!)
      if ((uOrig >= 0.56 && vOrig < 0.142) || (uOrig >= 0.18 && uOrig < 0.56 && vOrig >= 0.80)) {
        return cleanSkinSample(P);
      }
      const rx = P[0] - j.head[0];
      const ry = P[1] - j.head[1];
      const rz = P[2] - j.head[2];
      const ax = Math.abs(rx);
      const dy = (P[1] - eyeY) * normScale;
      const phi = Math.atan2(rx, rz);
      const aPhi = Math.abs(phi);
      // Monotonic forward-face projection (zero eyebrow backward-stretch across temples!)
      const uFront = (ax * normScale) / scale;
      const uOff = Math.min(uFront, 0.255);
      const srcU = clamp(spec.cx / 1024 + Math.sign(rx || phi) * uOff, 0.002, 0.998);
      const srcYpx = vCurve(dy);
      let col = sampleBilinearRGB(srcBuf, sw, sh, sch, srcU, srcYpx / 1024);

      // Warm deep East-African melanin calibration for dedicated Ethiopian skin (sculpted midtones, NOT a flat grey multiply)
      if (spec.key === 'ethiopian') {
        const lum = (col[0] * 0.299 + col[1] * 0.587 + col[2] * 0.114) / 255;
        const lift = Math.pow(clamp(lum, 0.05, 0.98), 1.18);
        const gain = lum > 0.02 ? (lift / lum) * 0.88 : 0.88;
        col = [
          clamp(28 + col[0] * gain * 0.86, 28, 225),
          clamp(18 + col[1] * gain * 0.78, 18, 200),
          clamp(13 + col[2] * gain * 0.69, 13, 185),
        ];
      }

      // Blend upper temples, outer lower jaw/neck, and nape cleanly into photographic cheek-skin pores
      const upperFactor = smoothstep(ry, -0.015, 0.005);
      const upperTempleMask = upperFactor * smoothstep(aPhi, 0.56, 0.86);
      const lowerSideMask = (1 - upperFactor) * Math.max(
        smoothstep(aPhi, 0.95, 1.25),
        smoothstep(-0.068 - ry, 0.0, 0.030),
      );
      const napeMask = smoothstep(-rz, -0.005, 0.032);
      const cleanMask = Math.max(upperTempleMask, lowerSideMask, napeMask);
      if (cleanMask > 0.001) {
        const cs = cleanSkinSample(P);
        col = [lerp(col[0], cs[0], cleanMask), lerp(col[1], cs[1], cleanMask), lerp(col[2], cs[2], cleanMask)];
      }

      // 1. Tight eye-slit cleanup (preserves natural upper-lid crease depth & crow's feet!)
      for (const eyeC of [j.eyeL.center, j.eyeR.center]) {
        if (P[2] <= eyeC[2] - 0.005) continue;
        const eDist = Math.hypot((P[0] - eyeC[0]) / 0.0128, (P[1] - eyeC[1]) / 0.0058);
        if (eDist < 1.0) {
          const blend = 1 - smoothstep(eDist, 0.62, 1.00);
          const upperLash = (P[1] >= eyeC[1] - 0.001 && eDist >= 0.66 && eDist <= 0.94)
            ? lerp(1.0, 0.74, 1 - Math.abs(eDist - 0.80) / 0.14)
            : 1.0;
          col = [
            lerp(col[0], lidSkin[0], blend) * upperLash,
            lerp(col[1], lidSkin[1], blend) * upperLash,
            lerp(col[2], lidSkin[2], blend) * upperLash,
          ];
        }
      }

      // 2. Clean scalp hairline (prevents 2D hair peeking behind 3D scalp_hair cap)
      let hlDist;
      if (rz > 0.042) {
        const arch = hairLineFront - Math.pow(ax / 0.075, 2) * 0.032;
        hlDist = ry - arch;
      } else if (rz >= -0.015) {
        hlDist = ry - (spec.isWoman ? 0.040 : 0.014);
      } else {
        hlDist = ry - (spec.isWoman ? -0.015 : -0.012);
      }
      if (hlDist > -0.006 && !(ax > 0.068 && ry < 0.050 && rz > -0.022 && rz < 0.018)) {
        const hMask = smoothstep(hlDist, -0.006, 0.008);
        col = [
          lerp(col[0], scalpBase[0], hMask),
          lerp(col[1], scalpBase[1], hMask),
          lerp(col[2], scalpBase[2], hMask),
        ];
      }

      // 3. Clean rosy ear skin with gentle concha cavity shading
      if (ax > 0.065 && ry > -0.028 && ry < 0.055 && rz > -0.028 && rz < 0.024) {
        const eX = smoothstep(ax, 0.065, 0.072);
        const eY = smoothstep(ry, -0.028, -0.020) * (1 - smoothstep(ry, 0.048, 0.055));
        const eZ = smoothstep(rz, -0.028, -0.020) * (1 - smoothstep(rz, 0.016, 0.024));
        const earMask = eX * eY * eZ;
        const concha = 0.84 + 0.16 * clamp(dot3(N, norm3([Math.sign(rx || 1), 0, 0.35])), 0, 1);
        const earRGB = [
          spec.cheekRGB[0] * 0.98 * concha,
          spec.cheekRGB[1] * 0.91 * concha,
          spec.cheekRGB[2] * 0.88 * concha,
        ];
        col = [
          lerp(col[0], earRGB[0], earMask),
          lerp(col[1], earRGB[1], earMask),
          lerp(col[2], earRGB[2], earMask),
        ];
      }

      return col;
    });

    dilateGutter(accum, mask, S, 3, 16);
    const rawU8 = Buffer.alloc(S * S * 3);
    for (let i = 0; i < S * S; i++) {
      const o = i * 3;
      if (mask[i]) {
        rawU8[o] = clamp(Math.round(accum[o]), 0, 255);
        rawU8[o + 1] = clamp(Math.round(accum[o + 1]), 0, 255);
        rawU8[o + 2] = clamp(Math.round(accum[o + 2]), 0, 255);
      } else {
        rawU8[o] = spec.cheekRGB[0];
        rawU8[o + 1] = spec.cheekRGB[1];
        rawU8[o + 2] = spec.cheekRGB[2];
      }
    }
    const outWebp = path.join(TEX_DIR, spec.outFile);
    await sharp(rawU8, { raw: { width: S, height: S, channels: 3 } })
      .resize(512, 512, { kernel: 'lanczos3' })
      .webp({ quality: 86 })
      .toFile(outWebp);
    await sharp(outWebp).png().toFile(path.join(TMP_DIR, path.basename(spec.outFile, '.webp') + '.png'));
    const st = await fs.stat(outWebp);
    console.log(`   Baked ${spec.outFile} from ${spec.srcFile}: ${(st.size / 1024).toFixed(1)} kB`);
  }
  await bakeHeadRoughness(mh, headUvs);
}

/** Shared 512x512 linear zone-roughness map aligned to repacked head UVs. It is a scratch file, so every run makes it. */
async function bakeHeadRoughness(mh, headUvs) {
  const SR = 512;
  const rMorph = applyMacroTarget(mh, 'target_male_young.target', []);
  const rj = rMorph.joints;
  const rCollarY = rj.neck[1] - 0.058;
  const rFaces = mh.bodyFaces.filter((f) => f.v.reduce((s, vi) => s + rMorph.verts[vi][1], 0) / f.v.length >= rCollarY);
  const rNorm = computeVertexNormals(rMorph.verts, mh.bodyFaces);
  const { accum: rAccum, mask: rMask } = rasterizeHeadTriangles(SR, rFaces, headUvs, mh.uvs, rMorph.verts, rNorm, (P, _N, uOrig) => {
    if (uOrig < 0.18) return [0.72 * 255, 0.72 * 255, 0.72 * 255];
    const rx = P[0] - rj.head[0], ry = P[1] - rj.head[1], rz = P[2] - rj.head[2];
    const ax = Math.abs(rx);
    let rough = 0.56;
    if (ax > 0.068 || ry < -0.072 || rz < 0.01 || ry > 0.085) rough = 0.64;
    const tFore = rz > 0.065 && ax < 0.036 && ry > 0.048 && ry < 0.086 ? (1 - smoothstep(ax, 0.018, 0.036)) : 0;
    const tNose = rz > 0.095 && ax < 0.018 && ry > -0.014 && ry < 0.048 ? (1 - smoothstep(ax, 0.008, 0.018)) : 0;
    rough = lerp(rough, 0.45, Math.max(tFore, tNose));
    const lips = rz > 0.090 && ax < 0.024 && ry > -0.040 && ry < -0.020
      ? (1 - smoothstep(Math.hypot(ax / 0.024, (ry + 0.030) / 0.010), 0.55, 1.0))
      : 0;
    rough = lerp(rough, 0.38, lips);
    const g = rough * 255;
    return [g, g, g];
  });
  dilateGutter(rAccum, rMask, SR, 3, 16);
  const rU8 = Buffer.alloc(SR * SR);
  for (let i = 0; i < SR * SR; i++) rU8[i] = rMask[i] ? clamp(Math.round(rAccum[i * 3]), 0, 255) : Math.round(0.60 * 255);
  await sharp(rU8, { raw: { width: SR, height: SR, channels: 1 } })
    .toColourspace('b-w')
    .png()
    .toFile(path.join(TMP_DIR, 'mh_head_roughness.png'));
  console.log('   Baked shared linear zone-roughness map mh_head_roughness.png');
}

/** Generate seamless 256x256 high-key greyscale beard albedo + tangent-space normal map from height function. */
async function writeBeardTexturePair(albPath, nrmPath, heightFn, normalScale = 5.0, baseVal = 140, span = 108) {
  const S = 256;
  const h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      h[y * S + x] = heightFn(x, y, S);
    }
  }
  const alb = Buffer.alloc(S * S * 3);
  const nrm = Buffer.alloc(S * S * 3);
  for (let y = 0; y < S; y++) {
    const ym = (y - 1 + S) % S, yp = (y + 1) % S;
    for (let x = 0; x < S; x++) {
      const xm = (x - 1 + S) % S, xp = (x + 1) % S;
      const hv = clamp(h[y * S + x], 0, 1);
      const v = clamp(Math.round(baseVal + hv * span), 0, 255);
      const o = (y * S + x) * 3;
      alb[o] = v; alb[o + 1] = v; alb[o + 2] = v;

      const dx = (h[y * S + xp] - h[y * S + xm]) * normalScale;
      const dy = (h[yp * S + x] - h[ym * S + x]) * normalScale;
      const inv = 1 / Math.hypot(-dx, -dy, 1);
      nrm[o] = clamp(Math.round((-dx * inv * 0.5 + 0.5) * 255), 0, 255);
      nrm[o + 1] = clamp(Math.round((dy * inv * 0.5 + 0.5) * 255), 0, 255);
      nrm[o + 2] = clamp(Math.round((inv * 0.5 + 0.5) * 255), 0, 255);
    }
  }
  await Promise.all([
    sharp(alb, { raw: { width: S, height: S, channels: 3 } }).png().toFile(albPath),
    sharp(nrm, { raw: { width: S, height: S, channels: 3 } }).png().toFile(nrmPath),
  ]);
}

/** Convert PBR WebPs -> PNGs in `TMP_DIR`, normalizing dark suit/kapote weaves to dyeable high-key grey! */
async function preparePbrTextures() {
  const highKeyWeave = async (src, dst) => {
    await sharp(src).resize(512, 512).greyscale().normalise().linear(0.28, 182).png().toFile(dst);
  };
  const skinMicroTile = await sharp(path.join(TEX_DIR, 'skin-micro-detail-normal.webp'))
    .resize(256, 256)
    .png()
    .toBuffer();

  // Crop + brighten photoreal chestnut-brown iris & luminous warm sclera from bottom-left of brown_eye.png
  const eyeRaw = await sharp(path.join(MH_DIR, 'brown_eye.png'))
    .extract({ left: 40, top: 470, width: 510, height: 510 })
    .flatten({ background: '#e8e4df' })
    .removeAlpha()
    .resize(256, 256)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const eyeBuf = Buffer.from(eyeRaw.data);
  const ew = eyeRaw.info.width, eh = eyeRaw.info.height, ec = eyeRaw.info.channels;
  for (let y = 0; y < eh; y++) {
    for (let x = 0; x < ew; x++) {
      const o = (y * ew + x) * ec;
      let r = eyeBuf[o], g = eyeBuf[o + 1], b = eyeBuf[o + 2];
      const rn = Math.hypot(x - 127.5, y - 127.5) / 127.5;
      if (rn > 0.48) {
        // Sclera: lift dull grey to natural warm white with subtle pink corner tinting
        const sr = clamp(r * 1.38 + 2, 0, 240);
        const sg = clamp(g * 1.36, 0, 236);
        const sb = clamp(b * 1.34, 0, 230);
        const corner = smoothstep(rn, 0.78, 1.0);
        const blendS = smoothstep(rn, 0.48, 0.54);
        r = lerp(r, lerp(sr, Math.min(242, sr + 8), corner), blendS);
        g = lerp(g, lerp(sg, Math.max(0, sg - 10), corner), blendS);
        b = lerp(b, lerp(sb, Math.max(0, sb - 12), corner), blendS);
      } else if (rn >= 0.14 && rn <= 0.42) {
        // Warm amber-chestnut mid-iris with crisp dark pupil & natural dark limbal ring
        const innerFade = smoothstep(rn, 0.14, 0.19);
        const limbal = 1 - 0.35 * smoothstep(rn, 0.39, 0.42);
        const ir = clamp((r * 1.55 + 16) * limbal, 0, 255);
        const ig = clamp((g * 2.40 + 26) * limbal, 0, 255);
        const ib = clamp((b * 2.20 + 18) * limbal, 0, 255);
        r = lerp(r, ir, innerFade);
        g = lerp(g, ig, innerFade);
        b = lerp(b, ib, innerFade);
      } else if (rn > 0.42 && rn <= 0.48) {
        // Natural dark limbal border ring transitioning softly into sclera
        const lDip = lerp(0.58, 1.0, smoothstep(rn, 0.44, 0.48));
        r *= lDip; g *= lDip; b *= lDip;
      }
      eyeBuf[o] = clamp(Math.round(r), 0, 255);
      eyeBuf[o + 1] = clamp(Math.round(g), 0, 255);
      eyeBuf[o + 2] = clamp(Math.round(b), 0, 255);
    }
  }

  await Promise.all([
    sharp(eyeBuf, { raw: { width: ew, height: eh, channels: ec } }).png().toFile(path.join(TMP_DIR, 'mh_brown_eye.png')),
    sharp({ create: { width: 512, height: 512, channels: 3, background: { r: 128, g: 128, b: 255 } } })
      .composite([
        { input: skinMicroTile, left: 0, top: 0 },
        { input: skinMicroTile, left: 256, top: 0 },
        { input: skinMicroTile, left: 0, top: 256 },
        { input: skinMicroTile, left: 256, top: 256 },
      ])
      .png()
      .toFile(path.join(TMP_DIR, 'skin_micro_normal.png')),
    // High-key neutral greyscale so all 9 HAIR_RANGE tones (black -> auburn -> silver) tint accurately
    sharp(path.join(TEX_DIR, 'beard-hair-cards-albedo.webp')).resize(256, 256).greyscale().normalise().linear(0.42, 145).png().toFile(path.join(TMP_DIR, 'beard_albedo.png')),
    sharp(path.join(TEX_DIR, 'beard-hair-cards-normal.webp')).resize(256, 256).png().toFile(path.join(TMP_DIR, 'beard_normal.png')),
    // Procedural Teimani S-wave curled lock strands (embedded directly in GLB)
    writeBeardTexturePair(
      path.join(TMP_DIR, 'beard_teimani_albedo.png'),
      path.join(TMP_DIR, 'beard_teimani_normal.png'),
      (x, y, S) => {
        const u = (x / S) * TAU;
        const v = (y / S) * TAU;
        const warp = Math.sin(u * 5.7) * 2.4;
        const fine = 0.5 + 0.5 * Math.sin(v * 9.0 + warp + Math.sin(u * 12) * 0.6);
        const locks = 0.5 + 0.5 * Math.sin(u * 10 + Math.sin(v * 3) * 1.15);
        const strand = 0.5 + 0.5 * Math.sin(u * 26 + Math.sin(v * 6) * 0.9);
        return clamp(0.18 + 0.34 * fine + 0.28 * locks + 0.20 * strand, 0, 1);
      },
      6.0, 135, 115,
    ),
    // Procedural Ethiopian/tightly-coiled micro-curl beard texture (embedded directly in GLB)
    writeBeardTexturePair(
      path.join(TMP_DIR, 'beard_coiled_albedo.png'),
      path.join(TMP_DIR, 'beard_coiled_normal.png'),
      (x, y, S) => {
        const cell = 8;
        let maxRing = 0;
        const warpX = Math.sin((y / S) * TAU * 9) * 1.4 + Math.cos((x / S) * TAU * 7) * 0.9;
        const warpY = Math.cos((x / S) * TAU * 11) * 1.3 + Math.sin((y / S) * TAU * 6) * 0.8;
        const sx = x + warpX, sy = y + warpY;
        const cells = S / cell;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const cx = Math.floor(sx / cell) + ox;
            const cy = Math.floor(sy / cell) + oy;
            const wx = ((cx % cells) + cells) % cells;
            const wy = ((cy % cells) + cells) % cells;
            const h1 = Math.sin(wx * 12.9898 + wy * 78.233) * 43758.5453;
            const h2 = Math.sin(wx * 39.3468 + wy * 11.135) * 24634.6345;
            const h3 = Math.sin(wx * 73.156 + wy * 19.837) * 18541.321;
            const jx = (h1 - Math.floor(h1)) * 0.78 + 0.11;
            const jy = (h2 - Math.floor(h2)) * 0.78 + 0.11;
            const phase = (h3 - Math.floor(h3)) * TAU;
            const rad = cell * (0.48 + (h3 - Math.floor(h3)) * 0.22);
            const dx = (sx - (cx + jx) * cell) / rad;
            const dy = (sy - (cy + jy) * cell) / rad;
            const r = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx);
            const coil = (0.5 + 0.5 * Math.sin(r * 10.5 + ang + phase)) * Math.max(0, 1 - r * 0.78);
            if (coil > maxRing) maxRing = coil;
          }
        }
        const grain1 = 0.5 + 0.5 * Math.sin((x / S) * TAU * 44 + Math.cos((y / S) * TAU * 28) * 1.6);
        const grain2 = 0.5 + 0.5 * Math.cos((y / S) * TAU * 52 - Math.sin((x / S) * TAU * 36) * 1.4);
        return clamp(0.18 + 0.52 * maxRing + 0.16 * grain1 + 0.14 * grain2, 0, 1);
      },
      4.2, 138, 96,
    ),
    highKeyWeave(path.join(TEX_DIR, 'aaa-suit-wool-albedo.webp'), path.join(TMP_DIR, 'suit_wool_albedo.png')),
    sharp(path.join(TEX_DIR, 'aaa-suit-wool-normal.webp')).resize(512, 512).png().toFile(path.join(TMP_DIR, 'suit_wool_normal.png')),
    highKeyWeave(path.join(TEX_DIR, 'aaa-silk-kapote-albedo.webp'), path.join(TMP_DIR, 'silk_kapote_albedo.png')),
    sharp(path.join(TEX_DIR, 'aaa-silk-kapote-normal.webp')).resize(512, 512).png().toFile(path.join(TMP_DIR, 'silk_kapote_normal.png')),
    sharp(path.join(TEX_DIR, 'aaa-judean-wool-albedo.webp')).resize(512, 512).png().toFile(path.join(TMP_DIR, 'judean_wool_albedo.png')),
    sharp(path.join(TEX_DIR, 'aaa-judean-wool-normal.webp')).resize(512, 512).png().toFile(path.join(TMP_DIR, 'judean_wool_normal.png')),
    sharp(path.join(TEX_DIR, 'aaa-judean-wool-albedo.webp')).resize(512, 512).greyscale().normalise().linear(0.24, 198).png().toFile(path.join(TMP_DIR, 'linen_weave_albedo.png')),
    // High-key interlocking knit V-stitch texture pair embedded directly in headwear_serugah_sculpt.glb
    writeBeardTexturePair(
      path.join(TMP_DIR, 'knit_albedo.png'),
      path.join(TMP_DIR, 'knit_normal.png'),
      (x, y, S) => {
        const u = (x / S) * 16;
        const v = (y / S) * 16;
        const fx = u - Math.floor(u) - 0.5;
        const fy = (v - Math.floor(v));
        const chevron = Math.cos((Math.abs(fx) * 2.0 + fy) * TAU);
        const rib = Math.cos(u * TAU);
        const row = Math.cos(v * TAU);
        return clamp(0.45 + 0.28 * chevron + 0.16 * rib + 0.11 * row, 0, 1);
      },
      3.8, 175, 70,
    ),
    sharp(path.join(TEX_DIR, 'aaa-sable-fur-albedo.webp')).resize(512, 512).png().toFile(path.join(TMP_DIR, 'sable_fur_albedo.png')),
    sharp(path.join(TEX_DIR, 'aaa-sable-fur-normal.webp')).resize(512, 512).png().toFile(path.join(TMP_DIR, 'sable_fur_normal.png')),
    sharp(path.join(TEX_DIR, 'aaa-bukharian-fabric-albedo.webp')).resize(512, 512).png().toFile(path.join(TMP_DIR, 'bukharian_albedo.png')),
    sharp(path.join(TEX_DIR, 'aaa-bukharian-fabric-normal.webp')).resize(512, 512).png().toFile(path.join(TMP_DIR, 'bukharian_normal.png')),
  ]);
  // Bake real warm chestnut-brown sheitel_albedo.png (glTF strips Blender ShaderNodeMix!)
  {
    const { data, info } = await sharp(path.join(TMP_DIR, 'beard_albedo.png')).raw().toBuffer({ resolveWithObject: true });
    const out = Buffer.from(data);
    for (let i = 0; i < out.length; i += info.channels) {
      out[i] = Math.round(out[i] * 0.42);
      out[i + 1] = Math.round(out[i + 1] * 0.30);
      out[i + 2] = Math.round(out[i + 2] * 0.22);
    }
    await sharp(out, { raw: { width: info.width, height: info.height, channels: info.channels } }).png().toFile(path.join(TMP_DIR, 'sheitel_albedo.png'));
  }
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
function makeMat(name, baseCol, metallic, roughness, albedoImg = null, normImg = null, normStr = 0.5, useVertCol = false, roughImg = null) {
  const mat = D.materials.new(name);
  mat.use_nodes = true;
  mat.use_backface_culling = true;
  const nt = mat.node_tree;
  const bsdf = nt.nodes.get('Principled BSDF');
  bsdf.inputs.get('Metallic').default_value = metallic;
  bsdf.inputs.get('Roughness').default_value = roughness;
  if (roughImg) {
    const rTex = nt.nodes.new('ShaderNodeTexImage');
    rTex.image = roughImg;
    nt.links.new(rTex.outputs.get('Color'), bsdf.inputs.get('Roughness'));
  }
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
async function normalizeGlbSockets(glbPath, boneHeads, socketLocalOffsets, eyeLocalOffsets = {}) {
  const buf = await fs.readFile(glbPath);
  const jsonLen = buf.readUInt32LE(12);
  if (buf.readUInt32LE(16) !== 0x4e4f534a) throw new Error(`Invalid GLB JSON in ${glbPath}`);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const nodes = gltf.nodes ?? [];
  const parentOf = new Map();
  for (let i = 0; i < nodes.length; i++) {
    for (const c of nodes[i].children ?? []) parentOf.set(c, i);
  }
  const qMul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
  const qConj = (q) => [-q[0], -q[1], -q[2], q[3]];
  const qRotVec = (q, v) => {
    const r = qMul(qMul(q, [v[0], v[1], v[2], 0]), qConj(q));
    return [r[0], r[1], r[2]];
  };
  const worldQ = new Array(nodes.length);
  const getWorldQ = (i) => {
    if (worldQ[i]) return worldQ[i];
    const localQ = nodes[i].rotation ?? [0, 0, 0, 1];
    worldQ[i] = parentOf.has(i) ? qMul(getWorldQ(parentOf.get(i)), localQ) : localQ;
    return worldQ[i];
  };
  let changed = false;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.name in socketLocalOffsets) {
      const qp = parentOf.has(i) ? getWorldQ(parentOf.get(i)) : [0, 0, 0, 1];
      const localOff = qRotVec(qConj(qp), socketLocalOffsets[n.name]);
      delete n.rotation;
      delete n.scale;
      n.translation = localOff.map((x) => +x.toFixed(5));
      changed = true;
    } else if (n.name in eyeLocalOffsets) {
      const qp = parentOf.has(i) ? getWorldQ(parentOf.get(i)) : [0, 0, 0, 1];
      const qInv = qConj(qp);
      const localOff = qRotVec(qInv, eyeLocalOffsets[n.name]);
      n.rotation = qInv.map((x) => +x.toFixed(6));
      delete n.scale;
      n.translation = localOff.map((x) => +x.toFixed(5));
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

  console.log('1) Loading MakeHuman CC0 base assets & preparing PBR textures...');
  const mh = loadMakeHumanBase();
  await preparePbrTextures();

  // Compute reference male_young & female_young posed bodies once for beards & headwear
  const standArmRots = {
    bone_arm_l: rotMatEulerXYZ(-0.04, 0, -0.64),
    bone_forearm_l: rotMatEulerXYZ(-0.20, -0.06, 0.06),
    bone_arm_r: rotMatEulerXYZ(-0.04, 0, 0.64),
    bone_forearm_r: rotMatEulerXYZ(-0.20, 0.06, -0.06),
  };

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

  // Repacked head-only UVs shared identically across all 8 archetypes (limbs keep full-body UVs)
  const headUvs = mh.uvs.map(remapHeadUv);

  // Build every archetype geometry in Node.js (blazing fast & mathematically exact!)
  const archManifests = [];
  const runArchs = opts.only === 'qa'
    ? []
    : (opts.only === 'humans' ? ARCHETYPES : (opts.only ? ARCHETYPES.filter((a) => a.name === opts.only) : ARCHETYPES));

  const loadDeltaMap = (fName) => {
    const map = new Map();
    for (const [vi, dx, dy, dz] of mh.loadTarget(fName)) map.set(vi, [dx, dy, dz]);
    return map;
  };
  const fTargetMaps = {
    noseHump: loadDeltaMap('target_nose_hump.target'),
    noseWide: loadDeltaMap('target_nose_wide.target'),
    cheekL: loadDeltaMap('target_cheek_l_high.target'),
    cheekR: loadDeltaMap('target_cheek_r_high.target'),
    chinProm: loadDeltaMap('target_chin_prom.target'),
    headOval: loadDeltaMap('target_head_oval.target'),
    headRound: loadDeltaMap('target_head_round.target'),
    africanMaleYoung: loadDeltaMap('target_african_male_young.target'),
    africanMaleOld: loadDeltaMap('target_african_male_old.target'),
    africanFemaleYoung: loadDeltaMap('target_african_female_young.target'),
    maleYoung: loadDeltaMap('target_male_young.target'),
    maleOld: loadDeltaMap('target_male_old.target'),
    femaleYoung: loadDeltaMap('target_female_young.target'),
  };
  const getD = (map, vi) => map.get(vi) || [0, 0, 0];

  for (const spec of ARCHETYPES) {
    const baseMorph = applyMacroTarget(mh, spec.target, spec.extraTargets);
    let posed;
    // Seated pose: upright sage on 0.48 m bench, bare soles flat at y=0, hands cradling open Sefer
    if (spec.kind === 'seated' || spec.kind === 'seated_suit' || spec.kind === 'seated_woman') {
      const foreDirR = norm3(sub3(baseMorph.joints.hnd3R, baseMorph.joints.elbR));
      const foreDirL = norm3(sub3(baseMorph.joints.hnd3L, baseMorph.joints.elbL));
      const isWomanSeated = spec.kind === 'seated_woman';
      const seatedRots = {
        bone_spine: rotMatEulerXYZ(isWomanSeated ? 0.05 : 0.08, 0, 0),
        bone_chest: rotMatEulerXYZ(isWomanSeated ? 0.04 : 0.06, 0, 0),
        bone_neck: rotMatEulerXYZ(isWomanSeated ? -0.05 : -0.08, 0, 0),
        bone_head: rotMatEulerXYZ(isWomanSeated ? 0.05 : 0.08, 0, 0),
        bone_leg_l: mulMat3(rotMatEulerXYZ(0, isWomanSeated ? 0.08 : (spec.kind === 'seated_suit' ? 0.06 : 0.14), 0), rotMatEulerXYZ(-1.54, 0, 0)),
        bone_shin_l: rotMatEulerXYZ(1.54, 0, isWomanSeated || spec.kind === 'seated_suit' ? -0.04 : -0.06),
        bone_foot_l: rotMatEulerXYZ(-0.06, 0, 0),
        bone_leg_r: mulMat3(rotMatEulerXYZ(0, isWomanSeated ? -0.08 : (spec.kind === 'seated_suit' ? -0.06 : -0.14), 0), rotMatEulerXYZ(-1.54, 0, 0)),
        bone_shin_r: rotMatEulerXYZ(1.54, 0, isWomanSeated || spec.kind === 'seated_suit' ? 0.04 : 0.06),
        bone_foot_r: rotMatEulerXYZ(-0.06, 0, 0),
        // OPT2 supinated upward-facing palm cradle for men holding Sefer/scroll; serene lap-resting hands for seated woman
        bone_arm_l: isWomanSeated
          ? mulMat3(rotMatEulerXYZ(-0.34, -0.18, 0), rotMatEulerXYZ(0, 0, -0.62))
          : mulMat3(rotMatEulerXYZ(-0.30, -0.24, 0), rotMatEulerXYZ(0, 0, -0.68)),
        bone_forearm_l: isWomanSeated
          ? rotMatEulerXYZ(-0.56, -0.26, 0.06)
          : mulMat3(rotMatEulerXYZ(-0.74, -0.46, 0.06), rotMatAxisAngle(foreDirL, -1.15)),
        bone_arm_r: isWomanSeated
          ? mulMat3(rotMatEulerXYZ(-0.34, 0.18, 0), rotMatEulerXYZ(0, 0, 0.62))
          : mulMat3(rotMatEulerXYZ(-0.30, 0.24, 0), rotMatEulerXYZ(0, 0, 0.68)),
        bone_forearm_r: isWomanSeated
          ? rotMatEulerXYZ(-0.56, 0.26, -0.06)
          : mulMat3(rotMatEulerXYZ(-0.74, 0.46, -0.06), rotMatAxisAngle(foreDirR, 1.15)),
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
        // Drop shoulders down FIRST (Rz), THEN swing down-forward & inward (negative Ry on L, positive Ry on R) onto lap/knees
        bone_arm_l: mulMat3(rotMatEulerXYZ(-0.40, -0.20, 0), rotMatEulerXYZ(0, 0, -0.60)),
        bone_forearm_l: rotMatEulerXYZ(-0.46, -0.22, 0.08),
        bone_arm_r: mulMat3(rotMatEulerXYZ(-0.40, 0.20, 0), rotMatEulerXYZ(0, 0, 0.60)),
        bone_forearm_r: rotMatEulerXYZ(-0.46, 0.22, -0.08),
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
    const wristDist = spec.garment === 'suit' || spec.garment === 'seated_suit' || spec.garment === 'kapote' ? 0.095 : 0.14;
    const isSeatedArch = spec.kind === 'seated' || spec.kind === 'seated_suit' || spec.kind === 'seated_woman';
    const headFaces = [];
    const limbFaces = [];
    const handDirL = norm3(sub3(j.hnd3L, j.hndL));
    const handDirR = norm3(sub3(j.hnd3R, j.hndR));
    for (const f of mh.bodyFaces) {
      const ys = f.v.map((vi) => posed.verts[vi][1]);
      const avgY = ys.reduce((s, y) => s + y, 0) / ys.length;
      if (avgY >= collarY) {
        headFaces.push(f);
      } else {
        // Keep bare hands/wrists & bare ankles/feet visible (never internal covered torso/pelvis/thighs!)
        const keepLimb = f.v.some((vi) => {
          const p = posed.verts[vi];
          const fL = mh.vWeights[vi].bone_forearm_l || 0;
          const fR = mh.vWeights[vi].bone_forearm_r || 0;
          const alongL = dot3(sub3(p, j.hndL), handDirL);
          const alongR = dot3(sub3(p, j.hndR), handDirR);
          const nearHandL = fL > 0.40 && (alongL > 0 ? dist3(p, j.hnd3L) < 0.24 : dist3(p, j.hndL) < wristDist);
          const nearHandR = fR > 0.40 && (alongR > 0 ? dist3(p, j.hnd3R) < 0.24 : dist3(p, j.hndR) < wristDist);
          const nearFoot = spec.kind === 'grounded' ? false : p[1] < (isSeatedArch ? 0.17 : (spec.garment === 'suit' ? 0.15 : Math.min(0.26, spec.skirtY + 0.03)));
          return nearHandL || nearHandR || nearFoot;
        });
        if (keepLimb) limbFaces.push(f);
      }
    }

    const headRes = writeSubMeshObj(path.join(TMP_DIR, `${spec.name}_head.obj`), posed.verts, headUvs, headFaces, mh.vWeights);
    // Build blink, smile & talk shape-key vertex arrays in head OBJ order (transformed by head worldR!)
    const blinkVerts = new Array(headRes.vertCount);
    const smileVerts = new Array(headRes.vertCount);
    const talkVerts = new Array(headRes.vertCount);
    const browVerts = new Array(headRes.vertCount);
    const fSephardiVerts = new Array(headRes.vertCount);
    const fTeimaniVerts = new Array(headRes.vertCount);
    const fEthiopianVerts = new Array(headRes.vertCount);
    const fBroadVerts = new Array(headRes.vertCount);
    const deltaMap = new Map();
    for (const [vi, dx, dy, dz] of mh.eyeCloseDeltas) deltaMap.set(vi, [dx, dy, dz]);
    const headR = posed.worldR.bone_head || ID3;
    const mMouth = baseMorph.joints.mouth;
    const mEyeL = baseMorph.joints.eyeL.center;
    const mEyeR = baseMorph.joints.eyeR.center;
    const mEyeY = (mEyeL[1] + mEyeR[1]) * 0.5;
    const mEyeZ = (mEyeL[2] + mEyeR[2]) * 0.5;
    const browY = mEyeY + 0.022;
    const baseHeadDeltaRef = spec.target === 'target_male_old.target' ? fTargetMaps.maleOld
      : spec.target === 'target_female_young.target' ? fTargetMaps.femaleYoung
      : fTargetMaps.maleYoung;
    const afrHeadDeltaRef = spec.target === 'target_male_old.target' ? fTargetMaps.africanMaleOld
      : spec.target === 'target_female_young.target' ? fTargetMaps.africanFemaleYoung
      : fTargetMaps.africanMaleYoung;
    // Compute head-origin-centered mean delta for African macro target so head never translates
    const headAnchor = baseMorph.joints.head;
    let aSum = [0, 0, 0], aCnt = 0;
    for (const [origVi] of headRes.usedV) {
      const p0 = baseMorph.verts[origVi];
      if (dist3(p0, headAnchor) < 0.065) {
        const df = sub3(getD(afrHeadDeltaRef, origVi), getD(baseHeadDeltaRef, origVi));
        aSum = add3(aSum, df);
        aCnt++;
      }
    }
    const afrMean = aCnt > 0 ? scale3(aSum, 1 / aCnt) : [0, 0, 0];
    const clampDelta = (d, maxMag = 0.0085) => {
      const l = Math.hypot(d[0], d[1], d[2]);
      return l > maxMag ? scale3(d, maxMag / l) : d;
    };
    for (const [origVi, newVi] of headRes.usedV) {
      const baseP = posed.verts[origVi];
      const d = deltaMap.get(origVi);
      blinkVerts[newVi] = g2b(d ? add3(baseP, mulMat3Vec(headR, d)) : baseP);
      const p0 = baseMorph.verts[origVi];
      const mx = p0[0] - mMouth[0];
      const my = p0[1] - mMouth[1];
      const mz = p0[2] - mMouth[2];
      const cornerW = Math.exp(-(((Math.abs(mx) - 0.026) / 0.014) ** 2))
        * Math.exp(-((my / 0.013) ** 2))
        * smoothstep(mz, -0.032, -0.004);
      const cheekW = Math.exp(-(((Math.abs(mx) - 0.036) / 0.018) ** 2))
        * Math.exp(-(((p0[1] - (mEyeY - 0.018)) / 0.015) ** 2))
        * smoothstep(mz, -0.040, -0.006);
      const dSmile = [
        Math.sign(mx || 1) * 0.0014 * cornerW,
        0.0034 * cornerW + 0.0014 * cheekW,
        -0.0022 * cornerW + 0.0010 * cheekW,
      ];
      smileVerts[newVi] = g2b(add3(baseP, mulMat3Vec(headR, dSmile)));
      const jawW = smoothstep(-my, 0.001, 0.009)
        * (1 - smoothstep(-my, 0.032, 0.052))
        * Math.exp(-((mx / 0.030) ** 2))
        * smoothstep(mz, -0.042, -0.006);
      const dTalk = [0, -0.0044 * jawW, -0.0014 * jawW];
      talkVerts[newVi] = g2b(add3(baseP, mulMat3Vec(headR, dTalk)));
      const bw = Math.exp(-(((Math.abs(p0[0]) - 0.016) / 0.016) ** 2))
        * Math.exp(-(((p0[1] - browY) / 0.011) ** 2))
        * smoothstep(p0[2] - mEyeZ, -0.024, 0.004);
      const dBrow = [-Math.sign(p0[0] || 1) * 0.0016 * bw, -0.0026 * bw, 0.0008 * bw];
      browVerts[newVi] = g2b(add3(baseP, mulMat3Vec(headR, dBrow)));

      // Cranial/facial identity morphs: strictly 0 at neck seam, hat crown & eye sockets!
      const neckMask = smoothstep(p0[1] - baseMorph.joints.neck[1], 0.012, 0.048);
      const hatMask = 1 - smoothstep(p0[1] - mEyeY, 0.040, 0.072);
      const dEyeMin = Math.min(dist3(p0, mEyeL), dist3(p0, mEyeR));
      const eyeSafe = smoothstep(dEyeMin, 0.017, 0.028);
      const faceMask = neckMask * hatMask * eyeSafe;
      const dNH = getD(fTargetMaps.noseHump, origVi);
      const dNW = getD(fTargetMaps.noseWide, origVi);
      const dChL = getD(fTargetMaps.cheekL, origVi);
      const dChR = getD(fTargetMaps.cheekR, origVi);
      const dCp = getD(fTargetMaps.chinProm, origVi);
      const dOv = getD(fTargetMaps.headOval, origVi);
      const dRd = getD(fTargetMaps.headRound, origVi);
      const dAfr = sub3(sub3(getD(afrHeadDeltaRef, origVi), getD(baseHeadDeltaRef, origVi)), afrMean);
      const dSeph = clampDelta(scale3([
        0.55 * dNH[0] + 0.40 * (dChL[0] + dChR[0]) + 0.35 * dOv[0],
        0.55 * dNH[1] + 0.40 * (dChL[1] + dChR[1]) + 0.35 * dOv[1],
        0.55 * dNH[2] + 0.40 * (dChL[2] + dChR[2]) + 0.35 * dOv[2],
      ], faceMask));
      const dTeim = clampDelta(scale3([
        0.65 * dOv[0] + 0.45 * dCp[0] + 0.35 * dNH[0],
        0.65 * dOv[1] + 0.45 * dCp[1] + 0.35 * dNH[1],
        0.65 * dOv[2] + 0.45 * dCp[2] + 0.35 * dNH[2],
      ], faceMask));
      const dEth = clampDelta(scale3([
        0.75 * dAfr[0] + 0.45 * dNW[0] + 0.35 * (dChL[0] + dChR[0]),
        0.75 * dAfr[1] + 0.45 * dNW[1] + 0.35 * (dChL[1] + dChR[1]),
        0.75 * dAfr[2] + 0.45 * dNW[2] + 0.35 * (dChL[2] + dChR[2]),
      ], faceMask));
      const dBrd = clampDelta(scale3([
        0.65 * dRd[0] + 0.30 * (dChL[0] + dChR[0]) - 0.25 * dCp[0],
        0.65 * dRd[1] + 0.30 * (dChL[1] + dChR[1]) - 0.25 * dCp[1],
        0.65 * dRd[2] + 0.30 * (dChL[2] + dChR[2]) - 0.25 * dCp[2],
      ], faceMask));
      fSephardiVerts[newVi] = g2b(add3(baseP, mulMat3Vec(headR, dSeph)));
      fTeimaniVerts[newVi] = g2b(add3(baseP, mulMat3Vec(headR, dTeim)));
      fEthiopianVerts[newVi] = g2b(add3(baseP, mulMat3Vec(headR, dEth)));
      fBroadVerts[newVi] = g2b(add3(baseP, mulMat3Vec(headR, dBrd)));
    }
    fsSync.writeFileSync(path.join(TMP_DIR, `${spec.name}_head.meta.json`), JSON.stringify({
      weights: headRes.weights,
      blink: blinkVerts,
      smile: smileVerts,
      talk: talkVerts,
      brow: browVerts,
      face_sephardi: fSephardiVerts,
      face_teimani: fTeimaniVerts,
      face_ethiopian: fEthiopianVerts,
      face_broad: fBroadVerts,
    }));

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
          eyeMesh.verts.push(rotLv);
          // Front-facing planar UV mapping: anatomical 11.5–12.0 mm iris exposes crisp white sclera around it!
          const u = clamp(0.5 + (lx / R) * 0.50, 0.04, 0.96);
          const v = clamp(0.5 + (ly / R) * 0.50, 0.04, 0.96);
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
    const { garment, trim, shirt, tallis, tallisMantle } = buildArchetypeGarments({ ...spec, handSet: mh.exactHandSet }, posed.verts, mh.bodyFaces, vNorm, mh.vWeights, bodyIdxs, j);
    const garmentFile = writeMesh(TMP_DIR, `${spec.name}_garment`, garment);
    const trimFile = trim.faces.length ? writeMesh(TMP_DIR, `${spec.name}_trim`, trim) : null;
    const shirtFile = shirt.faces.length ? writeMesh(TMP_DIR, `${spec.name}_shirt`, shirt) : null;
    const tallisFile = tallis.faces.length ? writeMesh(TMP_DIR, `${spec.name}_tallis`, tallis) : null;
    const tallisMantleFile = tallisMantle.faces.length ? writeMesh(TMP_DIR, `${spec.name}_tallis_mantle`, tallisMantle) : null;
    console.log(`   Pose ${spec.name}: height=${headTopY.toFixed(3)}m hndR=[${j.hndR.map((x) => x.toFixed(3)).join(',')}] kneeL=[${j.kneeL.map((x) => x.toFixed(3)).join(',')}]`);

    // Socket local offsets relative to parent bone head (`joint-head` or `joint-r-elbow`), accounting for elder/seated head difference!
    const boneDefs = buildBoneDefs(j);
    const headDiff = (spec.target === 'target_male_old.target') ? [0, -0.003, -0.004] : [0, 0, 0];
    const hwScale = (spec.kind === 'woman' || spec.kind === 'seated_woman') ? 0.94 : (spec.kind === 'child' ? 0.91 : (spec.target === 'target_male_old.target' ? 0.97 : 1.0));
    const handROff = (spec.kind === 'seated' || spec.kind === 'seated_suit')
      ? sub3(j.hnd3R, j.elbR)
      : add3(sub3(j.hndR, j.elbR), [0, -0.01, 0.04]);
    const eyeLocalOffsets = {
      [`${spec.name}_eye_l`]: add3(sub3(j.eyeL.center, boneDefs.bone_head.head), [0, 0, 0.0022]),
      [`${spec.name}_eye_r`]: add3(sub3(j.eyeR.center, boneDefs.bone_head.head), [0, 0, 0.0022]),
    };

    archManifests.push({
      spec,
      boneDefs,
      boneHeads: Object.fromEntries(BONE_ORDER.map((b) => [b, boneDefs[b].head])),
      sockets: {
        socket_headwear: headDiff,
        socket_beard: headDiff,
        socket_hand_r: handROff,
      },
      eyeLocalOffsets,
      hwScale,
      headFile: `${spec.name}_head.obj`,
      limbFile: `${spec.name}_limbs.obj`,
      eyeFiles: eyeParts,
      hairFile,
      garmentFile,
      trimFile,
      shirtFile,
      tallisFile,
      tallisMantleFile,
    });
  }

  try {
    runBa(['session.reset']);

    // 2) Direct 3D-barycentric cylindrical bake -> 5 crisp repacked-UV heritage skin maps + zone roughness!
    if (!opts['skip-project'] && !opts.only) {
      console.log('2) Baking 5 distinct heritage head skin maps + zone-roughness map onto repacked UVs...');
      await bakeHeritageHeadSkins(mh, headUvs);
    } else {
      for (const f of ['mh-skin-ashkenazi', 'mh-skin-sephardi', 'mh-skin-teimani', 'mh-skin-ethiopian', 'mh-skin-elder', 'mh-skin-woman']) {
        const w = path.join(TEX_DIR, `${f}.webp`);
        if (fsSync.existsSync(w)) await sharp(w).png().toFile(path.join(TMP_DIR, `${f}.png`));
      }
      // A partial run uses the skin maps in `public/textures/` as they are.
      await bakeHeadRoughness(mh, headUvs);
    }

    // 3) Export 8 rigged MakeHuman CC0 character masters via Blender 5.3!
    console.log('3) Exporting rigged character GLBs...');
    for (const m of archManifests) {
      if (!runArchs.some((a) => a.name === m.spec.name)) continue;
      const jsPath = path.join(TMP_DIR, `export_${m.spec.name}.js`);
      const garTexAlb = (m.spec.garment === 'suit' || m.spec.garment === 'seated_suit') ? 'suit_wool_albedo.png' : (m.spec.garment === 'kapote' ? 'silk_kapote_albedo.png' : 'judean_wool_albedo.png');
      const garTexNrm = (m.spec.garment === 'suit' || m.spec.garment === 'seated_suit') ? 'suit_wool_normal.png' : (m.spec.garment === 'kapote' ? 'silk_kapote_normal.png' : 'judean_wool_normal.png');
      const skinPng = path.basename(m.spec.skinFile, '.webp') + '.png';
      const skinSpec = HERITAGE_FACE_SPECS.find((s) => s.outFile === m.spec.skinFile);
      const limbRgb = skinSpec ? skinSpec.cheekRGB.map((c) => +(Math.pow(c / 255, 2.2)).toFixed(3)) : [0.66, 0.34, 0.25];
      const script = `${blenderHelpersJs()}
clearScene();
setupCyclesCpu();
const dir = ${JSON.stringify(TMP_DIR)};
const skinImg = loadImg(dir + '/' + ${JSON.stringify(skinPng)}, true);
const skinRough = loadImg(dir + '/mh_head_roughness.png', false);
const skinMicro = loadImg(dir + '/skin_micro_normal.png', false);
const eyeImg = loadImg(dir + '/mh_brown_eye.png', true);
const hairAlb = loadImg(dir + '/beard_albedo.png', true);
const hairNrm = loadImg(dir + '/beard_normal.png', false);
const garAlb = loadImg(dir + '/' + ${JSON.stringify(garTexAlb)}, true);
const garNrm = loadImg(dir + '/' + ${JSON.stringify(garTexNrm)}, false);
const trimNrm = loadImg(dir + '/' + ${JSON.stringify(m.spec.garment === 'suit' || m.spec.garment === 'seated_suit' || m.spec.garment === 'kapote' ? 'suit_wool_normal.png' : 'judean_wool_normal.png')}, false);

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
const skSmile = headObj.shape_key_add({ name: 'smile' });
for (let i = 0; i < headMeta.smile.length && i < headObj.data.vertices.length; i++) {
  skSmile.data[i].co = headMeta.smile[i];
}
skSmile.value = 0.0;
const skTalk = headObj.shape_key_add({ name: 'talk' });
for (let i = 0; i < headMeta.talk.length && i < headObj.data.vertices.length; i++) {
  skTalk.data[i].co = headMeta.talk[i];
}
skTalk.value = 0.0;
const skBrow = headObj.shape_key_add({ name: 'brow' });
for (let i = 0; i < headMeta.brow.length && i < headObj.data.vertices.length; i++) {
  skBrow.data[i].co = headMeta.brow[i];
}
skBrow.value = 0.0;
for (const fk of ['face_sephardi', 'face_teimani', 'face_ethiopian', 'face_broad']) {
  const skF = headObj.shape_key_add({ name: fk });
  const arr = headMeta[fk];
  for (let i = 0; i < arr.length && i < headObj.data.vertices.length; i++) {
    skF.data[i].co = arr[i];
  }
  skF.value = 0.0;
}
const skinMat = makeMat('skin_mat', [0.85, 0.72, 0.62], 0, 0.56, skinImg, skinMicro, 0.25, false, skinRough);
headObj.data.materials.append(skinMat);
bindToArmature(headObj, armObj);
exportObjs.push(headObj);

// Bare hands/wrists/bare feet
const limbObj = importObj(dir + '/' + ${JSON.stringify(m.limbFile)}, 'limbs_sculpt');
const limbMeta = JSON.parse(await fs.read(dir + '/' + ${JSON.stringify(m.limbFile.replace('.obj', '.meta.json'))}));
applyWeights(limbObj, limbMeta.weights);
const limbMat = makeMat('skin_limbs_mat', ${JSON.stringify(limbRgb)}, 0, 0.58, null, skinMicro, 0.22);
limbObj.data.materials.append(limbMat);
bindToArmature(limbObj, armObj);
exportObjs.push(limbObj);

// Glossy MakeHuman eyeballs
const eyeMat = makeMat('eye_cornea_mat', [1, 1, 1], 0, 0.05, eyeImg, null, 0);
eyeMat.node_tree.nodes.get('Principled BSDF').inputs.get('Coat Weight').default_value = 0.90;
for (const ef of ${JSON.stringify(m.eyeFiles)}) {
  const eObj = importObj(dir + '/' + ef, ef.replace('.obj', ''));
  eObj.data.materials.append(eyeMat);
  eObj.parent = armObj;
  eObj.parent_type = 'BONE';
  eObj.parent_bone = 'bone_head';
  eObj.location = [0, 0, 0];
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
const gMat = makeMat('garment_mat', [0.85, 0.85, 0.85], 0, ${m.spec.garment === 'kapote' ? 0.66 : 0.84}, garAlb, garNrm, ${(m.spec.garment === 'suit' || m.spec.garment === 'seated_suit') ? 0.45 : (m.spec.garment === 'kapote' ? 0.42 : 0.68)});
gObj.data.materials.append(gMat);
bindToArmature(gObj, armObj);
exportObjs.push(gObj);

// Trim mesh (trousers / sash / shawl / gartel / necktie) with crisp SOLIDIFY 0.004 m for cloth thickness
${m.trimFile ? `
const tObj = importObj(dir + '/' + ${JSON.stringify(m.trimFile)}, 'garment_trim');
const tMeta = JSON.parse(await fs.read(dir + '/' + ${JSON.stringify(m.trimFile.replace('.obj', '.meta.json'))}));
applyWeights(tObj, tMeta.weights);
const tMat = makeMat('trim_mat', [0.65, 0.62, 0.58], 0, ${m.spec.garment === 'suit' || m.spec.garment === 'seated_suit' || m.spec.garment === 'kapote' ? 0.78 : 0.85}, null, trimNrm, 0.55);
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

// Dedicated vertex-colored Tallit stole & tzitzis tassels with canonical #234CA4 Techeiles
${m.tallisFile ? `
const talObj = importObj(dir + '/' + ${JSON.stringify(m.tallisFile)}, 'tallis_tzitzis');
const talMeta = JSON.parse(await fs.read(dir + '/' + ${JSON.stringify(m.tallisFile.replace('.obj', '.meta.json'))}));
applyWeights(talObj, talMeta.weights);
applyVertColors(talObj, talMeta.colors);
const talMat = makeMat('tallis_mat', [1, 1, 1], 0, 0.84, null, trimNrm, 0.35, true);
talObj.data.materials.append(talMat);
bindToArmature(talObj, armObj);
exportObjs.push(talObj);
` : ''}

// Broad draped rectangular Tallis mantle (ancient eras; toggled off in modern Bayis Shlishi)
${m.tallisMantleFile ? `
const tmObj = importObj(dir + '/' + ${JSON.stringify(m.tallisMantleFile)}, 'tallis_mantle');
const tmMeta = JSON.parse(await fs.read(dir + '/' + ${JSON.stringify(m.tallisMantleFile.replace('.obj', '.meta.json'))}));
applyWeights(tmObj, tmMeta.weights);
applyVertColors(tmObj, tmMeta.colors);
const tmMat = makeMat('tallis_mantle_mat', [1, 1, 1], 0, 0.85, null, trimNrm, 0.45, true);
tmObj.data.materials.append(tmMat);
bindToArmature(tmObj, armObj);
exportObjs.push(tmObj);
` : ''}

exportGlb(dir + '/' + ${JSON.stringify(m.spec.name + '.glb')}, exportObjs);
return { ok: true, verts: headObj.data.vertices.length + gObj.data.vertices.length };
`;
      fsSync.writeFileSync(jsPath, script);
      const res = runBa(['script.run', '--root', TMP_DIR, '--path', jsPath, '--timeout_ms', '300000']);
      const dst = path.join(OUT_DIR, `${m.spec.name}.glb`);
      await fs.copyFile(path.join(TMP_DIR, `${m.spec.name}.glb`), dst);
      await normalizeGlbSockets(dst, m.boneHeads, m.sockets, m.eyeLocalOffsets);
      const st = await fs.stat(dst);
      console.log(`   Authored ${m.spec.name}.glb: ${(st.size / 1000).toFixed(1)} kB`, JSON.stringify(res.result));
    }

    // 4) Export 8 skin-locked ethnicity-matched sculpted beard GLBs (`FrontSide` strictly!)
    if (!opts.only || opts.only === 'beards') {
      console.log(`4) Exporting ${beardObjs.length} skin-locked sculpted beard GLBs...`);
      for (const b of beardObjs) {
        const albFile = b.tex === 'teimani' ? 'beard_teimani_albedo.png' : (b.tex === 'coiled' ? 'beard_coiled_albedo.png' : 'beard_albedo.png');
        const nrmFile = b.tex === 'teimani' ? 'beard_teimani_normal.png' : (b.tex === 'coiled' ? 'beard_coiled_normal.png' : 'beard_normal.png');
        const jsPath = path.join(TMP_DIR, `export_${b.name}.js`);
        fsSync.writeFileSync(jsPath, `${blenderHelpersJs()}
clearScene();
setupCyclesCpu();
const dir = ${JSON.stringify(TMP_DIR)};
const bAlb = loadImg(dir + '/' + ${JSON.stringify(albFile)}, true);
const bNrm = loadImg(dir + '/' + ${JSON.stringify(nrmFile)}, false);
const obj = importObj(dir + '/' + ${JSON.stringify(b.file)}, ${JSON.stringify(b.name)});
const meta = JSON.parse(await fs.read(dir + '/' + ${JSON.stringify(b.file.replace('.obj', '.meta.json'))}));
applyVertColors(obj, meta.colors);
const bSub = obj.modifiers.new('Subsurf', 'SUBSURF');
bSub.levels = 1; bSub.render_levels = 1;
C.view_layer.objects.active = obj;
bpy.ops.object.modifier_apply({ modifier: 'Subsurf' });
const mat = makeMat('beard_sculpt_mat', [0.88, 0.85, 0.80], 0, 0.72, bAlb, bNrm, 0.85, true);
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
  if (name === 'hat_mat') mats[name] = makeMat(name, [0.025, 0.025, 0.030], 0, 0.92, null, loadImg(dir + '/suit_wool_normal.png', false), 0.32);
  else if (name === 'band_mat') mats[name] = makeMat(name, [0.018, 0.018, 0.022], 0, 0.32);
  else if (name === 'fur_mat') mats[name] = makeMat(name, [1, 1, 1], 0, 0.94, loadImg(dir + '/sable_fur_albedo.png', true), loadImg(dir + '/sable_fur_normal.png', false), 0.88);
  else if (name === 'velvet_cap_mat') mats[name] = makeMat(name, [0.032, 0.032, 0.038], 0, 0.88);
  else if (name === 'peyos_mat') mats[name] = makeMat(name, [0.08, 0.052, 0.035], 0, 0.80, null, loadImg(dir + '/beard_normal.png', false), 0.72);
  else if (name === 'turban_mat') mats[name] = makeMat(name, [0.95, 0.92, 0.84], 0, 0.88, loadImg(dir + '/judean_wool_albedo.png', true), loadImg(dir + '/judean_wool_normal.png', false), 0.70);
  else if (name === 'tichel_mat') mats[name] = makeMat(name, [1, 1, 1], 0, 0.84, loadImg(dir + '/linen_weave_albedo.png', true), loadImg(dir + '/judean_wool_normal.png', false), 0.48);
  else if (name === 'sheitel_mat') mats[name] = makeMat(name, [1, 1, 1], 0, 0.72, loadImg(dir + '/sheitel_albedo.png', true), loadImg(dir + '/beard_normal.png', false), 0.70);
  else if (name === 'bukharian_mat') mats[name] = makeMat(name, [1, 1, 1], 0, 0.72, loadImg(dir + '/bukharian_albedo.png', true), loadImg(dir + '/bukharian_normal.png', false), 0.65);
  else if (name === 'bukharian_gold_mat') mats[name] = makeMat(name, [0.86, 0.66, 0.24], 0.72, 0.36);
  else if (name === 'serugah_mat') mats[name] = makeMat(name, [1, 1, 1], 0, 0.88, loadImg(dir + '/knit_albedo.png', true), loadImg(dir + '/knit_normal.png', false), 0.65);
  else if (name === 'beret_mat') mats[name] = makeMat(name, [1, 1, 1], 0, 0.88, loadImg(dir + '/linen_weave_albedo.png', true), loadImg(dir + '/suit_wool_normal.png', false), 0.42);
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
  C.scene.cycles.samples = 14;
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
  const xOff = (i - (archs.length - 1) * 0.5) * 1.5;
  const objs = loadGlbAt(outDir + '/' + sp.name + '.glb', xOff, 0, 0);
  tintMat(objs, 'garment_mat', sp.previewDye);
  tintMat(objs, 'trim_mat', [...sp.previewTrim, 1]);
  const zMid = sp.kind === 'grounded' ? 0.48 : (sp.kind === 'seated' || sp.kind === 'seated_suit' || sp.kind === 'seated_woman' ? 0.65 : (sp.kind === 'child' ? 0.66 : 0.88));
  aViews.push({
    label: sp.kind,
    location: [xOff + 0.55, -2.50, zMid + 0.25],
    target: [xOff, 0.0, zMid],
    lens: 50,
  });
  aViews.push({
    label: sp.kind + ' back',
    location: [xOff - 0.45, 2.50, zMid + 0.28],
    target: [xOff, 0.0, zMid],
    lens: 50,
  });
}
await ba.render.contact_sheet({ path: dir + '/humans-sheet.png', preset: 'scene', tile_width: 360, tile_height: 460, views: aViews });

function swapSkinImage(objs, imgPath, tintRgba = null) {
  const newImg = imgPath ? loadImg(imgPath, true) : null;
  for (const o of objs) {
    if (o.type !== 'MESH') continue;
    for (const m of o.data.materials) {
      if (m && m.name.startsWith('skin_mat') && m.node_tree) {
        const nt = m.node_tree;
        if (newImg) {
          for (const n of nt.nodes) {
            if (n.type === 'TEX_IMAGE' && n.image && n.image.colorspace_settings.name === 'sRGB') {
              n.image = newImg;
            }
          }
        }
        if (tintRgba) {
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
            mix.inputs.get('B').default_value = tintRgba;
            nt.links.new(nt.nodes.get(fromNodeName).outputs.get(fromSockName), mix.inputs.get('A'));
            nt.links.new(mix.outputs.get('Result'), nt.nodes.get(bsdfName).inputs.get('Base Color'));
          }
        }
      }
    }
  }
}

// Sheet B: ALL 8 AAA multi-layer ethnicity-matched beards (front + 3/4 + side = 24 tiles, 6x4!)
clearScene(); setupStudio();
const bViews = [];
const bCases = [
  ['stubble 2mm',  'human_man_sculpt',   ${JSON.stringify(maleRef.joints.head)},  'beard_stubble_sculpt',   [0.18, 0.12, 0.08, 1], 1.0,  [0, 0, 0],            null, null],
  ['litvish neat', 'human_man_sculpt',   ${JSON.stringify(maleRef.joints.head)},  'beard_neat_sculpt',      [0.28, 0.16, 0.09, 1], 1.0,  [0, 0, 0],            null, null],
  ['ethiopian',    'human_man_sculpt',   ${JSON.stringify(maleRef.joints.head)},  'beard_ethiopian_sculpt', [0.06, 0.05, 0.04, 1], 1.0,  [0, 0, 0],            dir + '/mh-skin-ethiopian.png', null],
  ['sephardi',     'human_man_sculpt',   ${JSON.stringify(maleRef.joints.head)},  'beard_sephardi_sculpt',  [0.34, 0.31, 0.28, 1], 1.0,  [0, 0, 0],            dir + '/mh-skin-sephardi.png', null],
  ['teimani',      'human_man_sculpt',   ${JSON.stringify(maleRef.joints.head)},  'beard_teimani_sculpt',   [0.09, 0.06, 0.04, 1], 1.0,  [0, 0, 0],            dir + '/mh-skin-teimani.png', null],
  ['full auburn',  'human_man_sculpt',   ${JSON.stringify(maleRef.joints.head)},  'beard_full_sculpt',      [0.46, 0.19, 0.09, 1], 1.0,  [0, 0, 0],            null, null],
  ['chassidic',    'human_man_sculpt',   ${JSON.stringify(maleRef.joints.head)},  'beard_chassidic_sculpt', [0.12, 0.08, 0.05, 1], 1.0,  [0, 0, 0],            null, null],
  ['elder long',   'human_elder_sculpt', ${JSON.stringify(elderRef.joints.head)}, 'beard_long_sculpt',      [0.78, 0.76, 0.72, 1], 0.97, [0, 0.004, -0.003],   null, null],
];
for (let i = 0; i < bCases.length; i++) {
  const [lbl, archName, hd, beardName, bCol, bScale, bOff, skinSwap, skinTint] = bCases[i];
  const xOff = (i - 3.5) * 1.40;
  const objs = loadGlbAt(outDir + '/' + archName + '.glb', xOff, 0, 0);
  if (skinSwap || skinTint) swapSkinImage(objs, skinSwap, skinTint);
  const bObjs = loadGlbAt(outDir + '/' + beardName + '.glb', xOff + bOff[0], -hd[2] + bOff[1], hd[1] + bOff[2]);
  for (const bo of bObjs) bo.scale = [bScale, bScale, bScale];
  tintMat(bObjs, 'beard_sculpt_mat', bCol);
  const cz = hd[1] - 0.040;
  const cy = -hd[2];
  bViews.push({ label: lbl + ' front', location: [xOff, cy - 0.62, cz + 0.03], target: [xOff, cy, cz], lens: 72 });
  bViews.push({ label: '3/4', location: [xOff + 0.36, cy - 0.48, cz + 0.03], target: [xOff, cy, cz], lens: 72 });
  bViews.push({ label: 'side', location: [xOff + 0.58, cy - 0.02, cz + 0.01], target: [xOff, cy - 0.04, cz], lens: 72 });
}
await ba.render.contact_sheet({ path: dir + '/portraits-beard-fit-sheet.png', preset: 'scene', tile_width: 240, tile_height: 260, views: bViews });

// Sheet C: ALL 8 sculpted hats ON ACTUAL MakeHuman head + smooth hair + paired beard (front 3/4 + side = 16 tiles!)
clearScene(); setupStudio();
const cViews = [];
const hwNames = ${JSON.stringify(HEADWEAR_LIST)};
const hdM = ${JSON.stringify(maleRef.joints.head)};
const hdF = ${JSON.stringify(applyMacroTarget(mh, 'target_female_young.target').joints.head)};
const hwBeards = {
  headwear_borsalino_sculpt: 'beard_neat_sculpt',
  headwear_shtreimel_sculpt: 'beard_chassidic_sculpt',
  headwear_turban_sculpt: 'beard_full_sculpt',
  headwear_bukharian_sculpt: 'beard_sephardi_sculpt',
  headwear_serugah_sculpt: 'beard_stubble_sculpt',
};
for (let i = 0; i < hwNames.length; i++) {
  const hw = hwNames[i];
  const isF = hw.includes('tichel') || hw.includes('sheitel') || hw.includes('beret');
  const xOff = (i - 3.5) * 1.10;
  const baseArch = isF ? 'human_woman_sculpt' : 'human_man_sculpt';
  const hdPos = isF ? hdF : hdM;
  loadGlbAt(outDir + '/' + baseArch + '.glb', xOff, 0, 0);
  if (!isF && hwBeards[hw]) {
    const bo = loadGlbAt(outDir + '/' + hwBeards[hw] + '.glb', xOff, -hdPos[2], hdPos[1]);
    tintMat(bo, 'beard_sculpt_mat', [0.14, 0.09, 0.05, 1]);
  }
  const ho = loadGlbAt(outDir + '/' + hw + '.glb', xOff, -hdPos[2], hdPos[1]);
  if (isF) for (const o of ho) o.scale = [0.94, 0.94, 0.94];
  if (hw === 'headwear_tichel_sculpt') tintMat(ho, 'tichel_mat', [0.20, 0.32, 0.48, 1]);
  else if (hw === 'headwear_serugah_sculpt') tintMat(ho, 'serugah_mat', [0.14, 0.26, 0.50, 1]);
  else if (hw === 'headwear_beret_sculpt') tintMat(ho, 'beret_mat', [0.24, 0.13, 0.20, 1]);
  const shortLbl = hw.replace('headwear_', '').replace('_sculpt', '');
  cViews.push({
    label: shortLbl + ' 3/4',
    location: [xOff + 0.30, -hdPos[2] - 0.50, hdPos[1] + 0.13],
    target: [xOff, -hdPos[2], hdPos[1] + 0.06],
    lens: 65,
  });
  cViews.push({
    label: shortLbl + ' side',
    location: [xOff + 0.54, -hdPos[2] - 0.02, hdPos[1] + 0.08],
    target: [xOff, -hdPos[2] - 0.01, hdPos[1] + 0.06],
    lens: 65,
  });
}
await ba.render.contact_sheet({ path: dir + '/headwear-on-head-sheet.png', preset: 'scene', tile_width: 280, tile_height: 290, views: cViews });

// Sheet D: All 5 distinct heritage faces + child (clean-shaven, front / 3/4 / side!)
clearScene(); setupStudio();
const dViews = [];
const dCases = [
  ['ashkenazi', 'human_man_sculpt', ${JSON.stringify(maleRef.joints.head)}, null],
  ['sephardi', 'human_man_sculpt', ${JSON.stringify(maleRef.joints.head)}, dir + '/mh-skin-sephardi.png'],
  ['teimani', 'human_grounded_sculpt', ${JSON.stringify(applyMacroTarget(mh, 'target_male_young.target', [['target_african_male_young.target', 0.35]]).joints.head)}, dir + '/mh-skin-teimani.png'],
  ['ethiopian', 'human_man_sculpt', ${JSON.stringify(maleRef.joints.head)}, dir + '/mh-skin-ethiopian.png'],
  ['elder', 'human_elder_sculpt', ${JSON.stringify(elderRef.joints.head)}, null],
  ['woman', 'human_woman_sculpt', ${JSON.stringify(applyMacroTarget(mh, 'target_female_young.target').joints.head)}, null],
  ['child', 'human_child_sculpt', ${JSON.stringify(applyMacroTarget(mh, 'target_male_child.target').joints.head)}, null],
];
for (let i = 0; i < dCases.length; i++) {
  const [lbl, archName, hdRaw, skinSwap] = dCases[i];
  const xOff = (i - (dCases.length - 1) * 0.5) * 1.65;
  const objs = loadGlbAt(outDir + '/' + archName + '.glb', xOff, 0, 0);
  if (skinSwap) swapSkinImage(objs, skinSwap);
  let headObj = objs.find((o) => o.type === 'MESH' && o.name.startsWith('head_sculpt'));
  let cz = hdRaw[1] - 0.015;
  let cy = -hdRaw[2];
  if (headObj && lbl === 'teimani') {
    let maxZ = -1e9, minY = 1e9, maxY = -1e9;
    for (const c of headObj.bound_box) {
      const gz = c[2] + headObj.location[2];
      const gy = c[1] + headObj.location[1];
      if (gz > maxZ) maxZ = gz;
      if (gy < minY) minY = gy;
      if (gy > maxY) maxY = gy;
    }
    cz = maxZ - 0.13;
    cy = (minY + maxY) * 0.5;
  }
  dViews.push({ label: lbl + ' front', location: [xOff, cy - 0.54, cz + 0.02], target: [xOff, cy, cz], lens: 75 });
  dViews.push({ label: '3/4', location: [xOff + 0.32, cy - 0.43, cz + 0.02], target: [xOff, cy, cz], lens: 75 });
  dViews.push({ label: 'side', location: [xOff + 0.52, cy - 0.02, cz], target: [xOff, cy - 0.04, cz], lens: 75 });
}
await ba.render.contact_sheet({ path: dir + '/heritage-faces-sheet.png', preset: 'scene', tile_width: 300, tile_height: 300, views: dViews });
return { ok: true };
`;
      const qaPath = path.join(TMP_DIR, 'render_qa.js');
      fsSync.writeFileSync(qaPath, qaJs);
      runBa(['script.run', '--root', TMP_DIR, '--path', qaPath, '--timeout_ms', '480000']);
      for (const f of ['humans-sheet.png', 'portraits-beard-fit-sheet.png', 'headwear-on-head-sheet.png', 'heritage-faces-sheet.png']) {
        await fs.copyFile(path.join(TMP_DIR, f), path.join(QA_DIR, f));
      }
      console.log(`   Saved 4 Blender Cycles QA sheets to ${QA_DIR}`);
    }
  } finally {
    try {
      execFileSync(BA_BIN, ['--session', SESSION, 'session.shutdown'], { env: BA_ENV, stdio: 'ignore' });
    } catch {
      // session already closed
    }
  }
}

async function run() {
  TMP_DIR = fsSync.mkdtempSync(path.join(os.tmpdir(), 'mikdash-baku-'));
  try {
    await main();
  } finally {
    if (opts['keep-tmp']) console.log(`Kept the work files in ${TMP_DIR}`);
    else fsSync.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
