#!/usr/bin/env node
/**
 * Bake canonical 3D sculpted anatomical face normal + cavity AO maps (512x512)
 * and Cycles-rendered layered beard hair-card texture atlas (512x512) using Baku
 * (headless Blender 5.3, strictly CPU Cycles).
 *
 * Outputs (all 512x512 originals — intentionally NOT added to MOBILE_512_KEYS):
 *   public/textures/human-face-anatomical-normal.webp
 *   public/textures/human-face-anatomical-ao.webp
 *   public/textures/beard-hair-cards-albedo.webp
 *   public/textures/beard-hair-cards-alpha.webp
 *   public/textures/beard-hair-cards-normal.webp
 * QA contact previews saved to <tmpdir>/baku-face-hair-qa/.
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
const TEX_DIR = path.join(ROOT, 'public/textures');
/** Scratch folder of this run. `run()` makes it and removes it. */
let TMP_DIR = '';
const QA_DIR = path.join(os.tmpdir(), 'baku-face-hair-qa');
const SESSION = 'bake-face-hair';
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync('/home/ml/.local/bin/ba') ? '/home/ml/.local/bin/ba' : 'ba');
const BA_ENV = { ...process.env, BAKU_RUNTIME_DIR: process.env.BAKU_RUNTIME_DIR || '/tmp/baku' };

const { values: opts } = parseArgs({
  options: {
    'keep-tmp': { type: 'boolean', default: false },
  },
  strict: true,
});

function runBa(args, timeoutMs = 300000) {
  const out = execFileSync(BA_BIN, ['--session', SESSION, ...args], {
    env: BA_ENV,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    timeout: timeoutMs,
  });
  return out.trim() ? JSON.parse(out) : {};
}

function makeFaceBakeJs() {
  return /* js */ `
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (x, a, b) => {
  const t = clamp((x - a) / (b - a || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
};
const spow = (x, p) => Math.sign(x) * Math.abs(x) ** p;
const g2b = (x, y, z) => [x, -z, y];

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

function clearScene() {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  for (const m of Array.from(D.meshes)) if (m.users === 0) D.meshes.remove(m);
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

function selectOnly(objs) {
  bpy.ops.object.select_all({ action: 'DESELECT' });
  for (const o of objs) o.select_set(true);
  if (objs.length) C.view_layer.objects.active = objs[0];
}

// Canonical scan UV parameters matching kohanim.ts plainHead & author-aaa-humans.mjs
const [pupil, brow, eyePx, noseBase, mouthPx] = [105, 385, 433, 588, 660];
const pxY = (y) => 1 - y / 1024;
const fScale = 0.063 / ((pupil * 2) / 1024);
const scanV = curve([
  [-0.2, pxY(mouthPx) - 0.132 / fScale],
  [-0.1, pxY(mouthPx) - 0.033 / fScale],
  [-0.067, pxY(mouthPx)],
  [-0.0465, pxY(noseBase)],
  [0, pxY(eyePx)],
  [0.017, pxY(brow)],
  [0.05, pxY(brow) + 0.033 / fScale],
  [0.118, pxY(70)],
]);
const SIDE_OFFSET = curve([
  [0, 0], [0.6, 0.155], [0.95, 0.2], [1.25, 0.226], [1.6, 0.25], [1.72, 0.27],
  [2.0, 0.4], [2.4, 0.445], [Math.PI, 0.499],
]);
const scanU = (phi, x) => {
  const a = Math.abs(phi);
  const u = lerp(Math.abs(x) / fScale, SIDE_OFFSET(a), smoothstep(a, 0.5, 0.95));
  return clamp(0.5 + Math.sign(x || phi) * u, 0.002, 0.998);
};
const HEAD_TOP = 0.118, CHIN = -0.118, EYE_X = 0.0315, EYE_Z = 0.0792;
const headHalfW = curve([[-0.118,0.047],[-0.1,0.055],[-0.08,0.0605],[-0.06,0.065],[-0.04,0.0692],[-0.02,0.0728],[0,0.0752],[0.02,0.0768],[0.03,0.077]]);
const headFront = curve([[-0.118,0.076],[-0.112,0.085],[-0.1,0.0885],[-0.085,0.0875],[-0.07,0.0895],[-0.055,0.09],[-0.04,0.0885],[-0.02,0.0875],[0,0.0885],[0.02,0.0925],[0.03,0.093]]);
const headBack = curve([[-0.118,0.044],[-0.1,0.053],[-0.08,0.0645],[-0.06,0.0755],[-0.04,0.086],[-0.02,0.094],[0,0.0985],[0.02,0.1],[0.03,0.1]]);
const noseRidge = curve([[-0.06,0],[-0.0535,0.0002],[-0.0495,0.0022],[-0.0462,0.0105],[-0.0432,0.02],[-0.0395,0.0245],[-0.034,0.0238],[-0.025,0.0182],[-0.015,0.0124],[-0.005,0.0072],[0.004,0.0032],[0.013,0.0006],[0.02,0]]);
const noseW = curve([[-0.05,0.0075],[-0.039,0.0086],[-0.028,0.0073],[-0.012,0.006],[0.004,0.0062],[0.014,0.009]]);
const eyeOpen = (dx, h) => Math.hypot(dx / 0.0132, (h + 0.0002) / (h > 0 ? 0.0056 : 0.0052));
const eyeSurf = (dx, h) => EYE_Z - (dx * dx + h * h * 1.3) / 2 / 0.0155;

function baseFaceRelief(x, h) {
  const a = Math.abs(x);
  let d = noseRidge(h) * Math.exp(-((a / noseW(h)) ** 2.3));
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

// High-frequency crisp anatomical micro/meso delta relief (baked ONLY as normal/AO delta over base head!).
function hiAnatomicalDelta(x, h) {
  const a = Math.abs(x);
  let d = 0;
  // Crisp supraorbital brow crest + glabellar frown notch
  d += 0.0018 * Math.exp(-(((a - 0.025) / 0.016) ** 2) - ((h - 0.0175) / 0.0034) ** 2);
  d -= 0.0014 * Math.exp(-((a / 0.0055) ** 2) - ((h - 0.013) / 0.0055) ** 2);
  // Subtle forehead horizontal expression planes
  d += 0.0005 * Math.sin((h - 0.028) * 340) * Math.exp(-((a / 0.042) ** 2)) * smoothstep(h, 0.022, 0.032) * (1 - smoothstep(h, 0.056, 0.072));
  // Upper eyelid crease, tarsal fold, and lower tear-trough ridge
  const dx = a - EYE_X;
  const q = eyeOpen(dx, h);
  if (q < 2.2) {
    // Upper crease line above eye
    const upCreaseY = 0.0072 - 0.0018 * Math.min(1, (dx / 0.014) ** 2);
    d -= 0.0016 * Math.exp(-((dx / 0.0135) ** 2) - ((h - upCreaseY) / 0.0014) ** 2);
    // Upper lid rim bulge
    d += 0.0014 * Math.exp(-((dx / 0.0125) ** 2) - ((h - (upCreaseY - 0.0022)) / 0.0012) ** 2);
    // Lower lid rim + tear trough
    const loRimY = -0.0058 + 0.0012 * Math.min(1, (dx / 0.013) ** 2);
    d += 0.0011 * Math.exp(-((dx / 0.012) ** 2) - ((h - loRimY) / 0.0014) ** 2);
    d -= 0.0013 * Math.exp(-((dx / 0.014) ** 2) - ((h - (loRimY - 0.0036)) / 0.0022) ** 2);
    // Inner tear duct indentation
    d -= 0.0015 * Math.exp(-(((a - 0.0175) / 0.0024) ** 2) - ((h + 0.0005) / 0.0022) ** 2);
    // Subtle outer crow's-feet creases
    d -= 0.0006 * Math.exp(-(((a - 0.047) / 0.006) ** 2)) * (0.5 + 0.5 * Math.sin(h * 1100)) * smoothstep(Math.abs(h), 0.008, 0.002);
  }
  // Sharper nasal bridge ridge + alar groove + recessed nostril rims
  d += 0.0013 * Math.exp(-((a / 0.0036) ** 2)) * smoothstep(h, -0.043, -0.032) * (1 - smoothstep(h, 0.005, 0.015));
  d -= 0.0016 * Math.exp(-(((a - 0.0172) / 0.0021) ** 2) - ((h + 0.039) / 0.0055) ** 2);
  d -= 0.0024 * Math.exp(-(((a - 0.0074) / 0.0026) ** 2) - ((h + 0.0468) / 0.0019) ** 2);
  d += 0.0009 * Math.exp(-(((a - 0.0126) / 0.0024) ** 2) - ((h + 0.0462) / 0.0020) ** 2);
  // Crisp philtrum columns + cupid's bow & vermilion border
  d += 0.0013 * (Math.exp(-(((a - 0.0040) / 0.0013) ** 2)) - 0.7 * Math.exp(-((a / 0.0022) ** 2))) * Math.exp(-(((h + 0.055) / 0.0046) ** 2));
  const lipM = Math.exp(-((a / 0.021) ** 3.6));
  const bow = -0.0620 + 0.0012 * Math.exp(-(((a - 0.0045) / 0.0034) ** 2)) - 0.000003 * (a * 1000) ** 2;
  d += 0.0016 * lipM * Math.exp(-(((h - bow) / 0.0016) ** 2));
  d -= 0.0021 * Math.exp(-((a / 0.024) ** 5)) * Math.exp(-(((h + 0.0669) / 0.0009) ** 2));
  d += 0.0015 * lipM * Math.exp(-(((h + 0.0725 - a * 0.05) / 0.0019) ** 2));
  // Nasolabial fold crease
  const foldX = 0.0195 + clamp((-0.039 - h) / 0.028, 0, 1) * 0.0115;
  d -= 0.0017 * Math.exp(-(((a - foldX) / 0.0021) ** 2)) * smoothstep(h, -0.076, -0.062) * (1 - smoothstep(h, -0.043, -0.035));
  // Malar cheekbone highlight plane & hollow under cheek
  d += 0.0018 * Math.exp(-(((a - 0.044) / 0.012) ** 2) - ((h + 0.020) / 0.0075) ** 2);
  d -= 0.0012 * Math.exp(-(((a - 0.048) / 0.012) ** 2) - ((h + 0.054) / 0.011) ** 2);
  // Subtle labiomental crease & chin cleft
  d -= 0.0016 * Math.exp(-((a / 0.015) ** 2) - ((h + 0.084) / 0.0032) ** 2);
  d += 0.0015 * Math.exp(-((a / 0.013) ** 2) - ((h + 0.098) / 0.007) ** 2);
  d -= 0.0008 * Math.exp(-((a / 0.0026) ** 2) - ((h + 0.104) / 0.0055) ** 2);
  // Defined mandibular jawline ridge
  const jawH = -0.098 + smoothstep(a, 0.025, 0.065) * 0.036;
  d += 0.0012 * Math.exp(-(((h - jawH) / 0.0045) ** 2)) * smoothstep(a, 0.018, 0.040);
  return d;
}

function buildHeadMesh(name, rows, cols, includeHiDelta) {
  const verts = [], faces = [], faceUvs = [];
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
      const hh = Math.min(Math.max(h, CHIN), 0.03);
      const dome = Math.max(h, CHIN) > 0.02 ? Math.max(0, 1 - ((Math.max(h, CHIN) - 0.02) / (HEAD_TOP - 0.02)) ** 2.15) ** 0.47 : 1;
      const sn = Math.sin(phi), cs = Math.cos(phi);
      let x = headHalfW(hh) * dome * spow(sn, 0.94);
      let y = i === 0 ? HEAD_TOP : Math.max(h, CHIN);
      let z = cs > 0 ? headFront(hh) * dome * cs ** 0.9 : headBack(hh) * dome * cs;
      if (cs > 0) {
        const front = smoothstep(cs, 0.05, 0.5);
        z += baseFaceRelief(x, y) * front;
        if (includeHiDelta) z += hiAnatomicalDelta(x, y) * front;
        const dx = Math.abs(x) - EYE_X;
        const q = eyeOpen(dx, y);
        if (q < 2.6) {
          const ball = eyeSurf(dx, y);
          const lid = q < 1 ? -0.0022 : lerp(-0.0002, 0.0014, smoothstep(q, 1, 1.22));
          z = lerp(z, ball + lid, smoothstep(2.6 - q, 0, 1.35));
          if (includeHiDelta && q >= 0.9 && q < 1.9) {
            // Keep crisp eyelid margin micro-relief outside eye opening
            z += hiAnatomicalDelta(x, y) * smoothstep(q, 0.9, 1.3) * 0.65;
          }
        }
      }
      if (tuck > 0) {
        const k = Math.cos(tuck * Math.PI * 0.5);
        x *= lerp(0.58, 1, k);
        z = lerp(-0.012 + (z + 0.012) * 0.45, z, k);
        y += 0.014 * Math.sin(tuck * Math.PI * 0.5);
      }
      const u = scanU(phi, x);
      const v = clamp(scanV(Math.max(h, CHIN)) - tuck * 0.055, 0.002, 0.998);
      const vIdx = verts.length;
      verts.push(g2b(x, y, z));
      row.push({ vIdx, u, v });
    }
    grid.push(row);
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = grid[i][j], b = grid[i + 1][j], c = grid[i + 1][j + 1], d = grid[i][j + 1];
      faces.push([a.vIdx, b.vIdx, c.vIdx, d.vIdx]);
      faceUvs.push([[a.u, a.v], [b.u, b.v], [c.u, c.v], [d.u, d.v]]);
    }
  }
  // Sculpted ears on both sides (helix, antihelix, concha cavity)
  for (const side of [-1, 1]) {
    const eRows = includeHiDelta ? 10 : 5;
    const eCols = includeHiDelta ? 16 : 8;
    const eGrid = [];
    for (let r = 0; r <= eRows; r++) {
      const rr = r / eRows, eRow = [];
      for (let c = 0; c <= eCols; c++) {
        const a = (c / eCols) * TAU;
        const up = Math.cos(a) * rr, rear = Math.sin(a) * rr;
        const e = rear * 0.017 * (up > 0 ? 1 : 1 - 0.4 * up * up);
        const y = -0.022 + up * 0.030;
        const bowl = Math.exp(-(((rear + 0.12) / 0.4) ** 2) - ((up + 0.12) / 0.36) ** 2);
        let lift = 0.004 * Math.exp(-(((rr - 0.85) / 0.14) ** 2)) - 0.005 * (1 - rr * rr);
        if (includeHiDelta) {
          lift += 0.0022 * Math.exp(-(((rr - 0.89) / 0.09) ** 2)) * smoothstep(rear, -0.35, 0.2);
          lift += 0.0014 * Math.exp(-(((rr - 0.56) / 0.10) ** 2)) * smoothstep(rear, -0.1, 0.3);
          lift -= 0.0024 * bowl;
        }
        const vIdx = verts.length;
        verts.push(g2b(side * (0.070 + (e + 0.016) * 0.50 + lift * 0.75), y, -0.010 - e * 0.78));
        const eu = clamp(0.5 + side * (0.34 + rear * 0.07), 0.02, 0.98);
        const ev = clamp(scanV(y), 0.02, 0.98);
        eRow.push({ vIdx, u: eu, v: ev });
      }
      eGrid.push(eRow);
    }
    for (let r = 0; r < eRows; r++) {
      for (let c = 0; c < eCols; c++) {
        const a = eGrid[r][c], b = eGrid[r][c + 1], cc = eGrid[r + 1][c + 1], d = eGrid[r + 1][c];
        if (side > 0) {
          faces.push([a.vIdx, b.vIdx, cc.vIdx, d.vIdx]);
          faceUvs.push([[a.u, a.v], [b.u, b.v], [cc.u, cc.v], [d.u, d.v]]);
        } else {
          faces.push([a.vIdx, d.vIdx, cc.vIdx, b.vIdx]);
          faceUvs.push([[a.u, a.v], [d.u, d.v], [cc.u, cc.v], [b.u, b.v]]);
        }
      }
    }
  }
  const mesh = D.meshes.new(name);
  mesh.from_pydata(verts, [], faces);
  const uvFlat = [];
  for (let f = 0; f < faceUvs.length; f++) {
    for (const uv of faceUvs[f]) uvFlat.push(uv[0], uv[1]);
  }
  mesh.uv_layers.new({ name: 'UVMap' }).data.foreach_set('uv', uvFlat);
  mesh.polygons.foreach_set('use_smooth', new Array(mesh.polygons.length).fill(true));
  mesh.update();
  const obj = D.objects.new(name, mesh);
  C.scene.collection.objects.link(obj);
  selectOnly([obj]);
  bpy.ops.object.mode_set({ mode: 'EDIT' });
  bpy.ops.mesh.select_all({ action: 'SELECT' });
  bpy.ops.mesh.normals_make_consistent({ inside: false });
  bpy.ops.object.mode_set({ mode: 'OBJECT' });
  return obj;
}

clearScene();
setupCyclesCpu();
const outDir = ${JSON.stringify(TMP_DIR)};
const lowObj = buildHeadMesh('face_low', 32, 40, false);
const hiObj = buildHeadMesh('face_hi', 72, 80, true);
{
  const sub = hiObj.modifiers.new('Sub', { type: 'SUBSURF' });
  sub.levels = 1;
  sub.render_levels = 1;
  selectOnly([hiObj]);
  bpy.ops.object.modifier_apply({ modifier: 'Sub' });
}

// 1. Hi -> Lo Tangent-Space OpenGL Normal Bake (512x512)
const imgN = D.images.new('face_norm', { width: 512, height: 512, alpha: false, float_buffer: false });
imgN.colorspace_settings.name = 'Non-Color';
// Fill neutral tangent normal so unmapped margins are clean (0.5, 0.5, 1.0)
{
  const buf = new Float32Array(512 * 512 * 4);
  for (let i = 0; i < 512 * 512; i++) {
    buf[i * 4] = 0.5;
    buf[i * 4 + 1] = 0.5;
    buf[i * 4 + 2] = 1.0;
    buf[i * 4 + 3] = 1.0;
  }
  imgN.pixels.foreach_set(buf);
}
const matLowN = D.materials.new('mat_low_n');
matLowN.use_nodes = true;
const ntN = matLowN.node_tree;
const tnN = ntN.nodes.new('ShaderNodeTexImage');
tnN.image = imgN;
ntN.nodes.active = tnN;
lowObj.data.materials.append(matLowN);

C.scene.cycles.samples = 4;
C.scene.render.bake.use_selected_to_active = true;
C.scene.render.bake.cage_extrusion = 0.025;
C.scene.render.bake.max_ray_distance = 0.05;
C.scene.render.bake.normal_space = 'TANGENT';
C.scene.render.bake.normal_r = 'POS_X';
C.scene.render.bake.normal_g = 'POS_Y';
C.scene.render.bake.normal_b = 'POS_Z';
C.scene.render.bake.margin = 16;
C.scene.render.bake.margin_type = 'EXTEND';
C.scene.render.bake.use_clear = false;

selectOnly([hiObj, lowObj]);
C.view_layer.objects.active = lowObj;
bpy.ops.object.bake({ type: 'NORMAL' });
await ba.image.save({ image: imgN.name, path: outDir + '/human-face-anatomical-normal.png', raw: true, bit_depth: 8 });

// 2. Hi -> Lo Cavity AO Bake (512x512)
const imgAO = D.images.new('face_ao', { width: 512, height: 512, alpha: false, float_buffer: false });
imgAO.colorspace_settings.name = 'Non-Color';
{
  const buf = new Float32Array(512 * 512 * 4).fill(1.0);
  imgAO.pixels.foreach_set(buf);
}
const matHiAO = D.materials.new('mat_hi_ao');
matHiAO.use_nodes = true;
const ntAO = matHiAO.node_tree;
const outAO = ntAO.nodes.get('Material Output');
const aoNode = ntAO.nodes.new('ShaderNodeAmbientOcclusion');
aoNode.samples = 16;
aoNode.inputs.get('Distance').default_value = 0.06;
const emNode = ntAO.nodes.new('ShaderNodeEmission');
ntAO.links.new(aoNode.outputs.get('AO'), emNode.inputs.get('Color'));
ntAO.links.new(emNode.outputs.get('Emission'), outAO.inputs.get('Surface'));
hiObj.data.materials.clear();
hiObj.data.materials.append(matHiAO);

tnN.image = imgAO;
C.scene.cycles.samples = 8;
C.scene.render.bake.use_clear = false;
selectOnly([hiObj, lowObj]);
C.view_layer.objects.active = lowObj;
bpy.ops.object.bake({ type: 'EMIT' });
await ba.image.save({ image: imgAO.name, path: outDir + '/human-face-anatomical-ao.png', raw: true, bit_depth: 8 });

return { faceTrisHi: hiObj.data.polygons.length, faceTrisLo: lowObj.data.polygons.length };
`;
}

function makeBeardAtlasJs() {
  return /* js */ `
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;

function clearScene() {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  for (const m of Array.from(D.meshes)) if (m.users === 0) D.meshes.remove(m);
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

clearScene();
setupCyclesCpu();
const outDir = ${JSON.stringify(TMP_DIR)};

// Deterministic RNG for reproducible beard hair cards
let seed = 5786;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

// Build ~2,800 tapered curved strand ribbons across [-0.5..0.5] x [-0.5..0.5]
// Top y=+0.5 is dense opaque root base (v=1); bottom y=-0.5 is tapered feathered wisps (v=0).
const verts = [], faces = [], colAlb = [], colNorm = [];
const strandCount = 2800;
const segs = 7;

for (let s = 0; s < strandCount; s++) {
  const layer = s < 950 ? 0 : s < 2250 ? 1 : 2;
  const zBase = layer === 0 ? -0.04 : layer === 1 ? 0.0 : 0.03;
  const z = zBase + rand() * 0.025;
  const x0 = (rand() - 0.5) * 1.04;
  // Staggered organic hair length: dense across top 60%, tapered wisps reaching bottom
  const len = layer === 0
    ? 0.42 + rand() * 0.36
    : layer === 1
      ? 0.54 + rand() * 0.42
      : 0.62 + rand() * 0.42;
  const yStart = 0.52 - rand() * (layer === 2 ? 0.14 : 0.06);
  const wRoot = layer === 0 ? 0.011 : layer === 1 ? 0.0072 : 0.0044;
  const freq = 3.2 + rand() * 4.5;
  const phase = rand() * TAU;
  const amp = (layer === 0 ? 0.009 : 0.014 + rand() * 0.018);
  const drift = (rand() - 0.5) * 0.045;
  // Neutral warm-gray melanin tone so runtime mat.color cleanly tints black/brown/auburn/silver
  const tone = layer === 0 ? lerp(0.36, 0.58, rand()) : layer === 1 ? lerp(0.50, 0.84, rand()) : lerp(0.62, 0.96, rand());
  const warmR = clamp(tone * (1.03 + (rand() - 0.5) * 0.04));
  const warmG = clamp(tone * 0.99);
  const warmB = clamp(tone * 0.94);

  const rowIds = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = yStart - t * len;
    const x = x0 + Math.sin(t * freq + phase) * amp * Math.pow(t, 0.75) + drift * t * t;
    const dxDt = Math.cos(t * freq + phase) * freq * amp * Math.pow(t + 0.02, 0.75) + 2 * drift * t;
    const dyDt = -len;
    const tLen = Math.hypot(dxDt, dyDt) || 1;
    // Outward tangent tilt encoded along strand direction
    const tx = dxDt / tLen, ty = dyDt / tLen;
    // Smooth tapered width down to crisp tip
    const taper = Math.pow(Math.max(0, 1 - t), 0.72) * (0.85 + 0.15 * (1 - t));
    const hw = wRoot * Math.max(0.08, taper);
    // Root-to-tip shading: slightly darker roots for depth, brighter mid-shaft sheen
    const rShade = lerp(0.66, 1.0, Math.min(1, t * 2.2)) * lerp(1.0, 0.88, Math.pow(t, 2.5));
    const cR = clamp(warmR * rShade), cG = clamp(warmG * rShade), cB = clamp(warmB * rShade);

    const aId = verts.length;
    const bId = aId + 1;
    const cId = aId + 2;
    verts.push([x - hw, y, z], [x, y, z + hw * 0.6], [x + hw, y, z]);
    colAlb.push([cR, cG, cB, 1], [clamp(cR * 1.12), clamp(cG * 1.12), clamp(cB * 1.12), 1], [cR, cG, cB, 1]);
    // Cylindrical cross-section tangent normal (OpenGL +X right, +Y up, +Z out) + slight flow tilt
    const fTilt = clamp(-tx * 0.25, -0.25, 0.25);
    const nL = [-0.74, fTilt * 0.4 + 0.04 * ty, 0.66];
    const nM = [0.0, fTilt + 0.02, 0.99];
    const nR = [0.74, fTilt * 0.4 - 0.04 * ty, 0.66];
    colNorm.push(
      [nL[0] * 0.5 + 0.5, nL[1] * 0.5 + 0.5, nL[2] * 0.5 + 0.5, 1],
      [nM[0] * 0.5 + 0.5, nM[1] * 0.5 + 0.5, nM[2] * 0.5 + 0.5, 1],
      [nR[0] * 0.5 + 0.5, nR[1] * 0.5 + 0.5, nR[2] * 0.5 + 0.5, 1],
    );
    rowIds.push([aId, bId, cId]);
  }
  for (let i = 0; i < segs; i++) {
    const r0 = rowIds[i], r1 = rowIds[i + 1];
    faces.push([r0[0], r1[0], r1[1], r0[1]]);
    faces.push([r0[1], r1[1], r1[2], r0[2]]);
  }
}

const mesh = D.meshes.new('beard_strands');
mesh.from_pydata(verts, [], faces);
const caAlb = mesh.color_attributes.new({ name: 'Alb', type: 'FLOAT_COLOR', domain: 'POINT' });
const caNorm = mesh.color_attributes.new({ name: 'Nrm', type: 'FLOAT_COLOR', domain: 'POINT' });
const albFlat = new Float32Array(verts.length * 4);
const nrmFlat = new Float32Array(verts.length * 4);
for (let i = 0; i < verts.length; i++) {
  for (let c = 0; c < 4; c++) {
    albFlat[i * 4 + c] = colAlb[i][c];
    nrmFlat[i * 4 + c] = colNorm[i][c];
  }
}
caAlb.data.foreach_set('color', albFlat);
caNorm.data.foreach_set('color', nrmFlat);
mesh.update();

const obj = D.objects.new('beard_strands', mesh);
C.scene.collection.objects.link(obj);

// Add subtle top dense backing band so upper beard roots never show background gaps
const bgMesh = D.meshes.new('beard_root_band');
bgMesh.from_pydata(
  [[-0.54, 0.54, -0.06], [0.54, 0.54, -0.06], [0.54, 0.16, -0.06], [-0.54, 0.16, -0.06]],
  [],
  [[0, 1, 2, 3]],
);
bgMesh.update();
const bgObj = D.objects.new('beard_root_band', bgMesh);
C.scene.collection.objects.link(bgObj);
const bgMat = D.materials.new('bg_root_mat');
bgMat.use_nodes = true;
{
  const nt = bgMat.node_tree;
  const out = nt.nodes.get('Material Output');
  const em = nt.nodes.new('ShaderNodeEmission');
  em.inputs.get('Color').default_value = [0.40, 0.39, 0.37, 1];
  const bsdfTrans = nt.nodes.new('ShaderNodeBsdfTransparent');
  const mix = nt.nodes.new('ShaderNodeMixShader');
  const tc = nt.nodes.new('ShaderNodeTexCoord');
  const sep = nt.nodes.new('ShaderNodeSeparateXYZ');
  const mr = nt.nodes.new('ShaderNodeMapRange');
  mr.inputs.get('From Min').default_value = 0.0;
  mr.inputs.get('From Max').default_value = 0.85;
  mr.clamp = true;
  nt.links.new(tc.outputs.get('Generated'), sep.inputs.get('Vector'));
  nt.links.new(sep.outputs.get('Y'), mr.inputs.get('Value'));
  nt.links.new(mr.outputs.get('Result'), mix.inputs.get('Fac'));
  nt.links.new(bsdfTrans.outputs.get('BSDF'), mix.inputs.get('Shader'));
  nt.links.new(em.outputs.get('Emission'), mix.inputs.get(2));
  nt.links.new(mix.outputs.get('Shader'), out.inputs.get('Surface'));
}
bgObj.data.materials.append(bgMat);

// Orthographic camera looking straight at XY plane
const camData = D.cameras.new('OrthoCam');
camData.type = 'ORTHO';
camData.ortho_scale = 1.0;
const cam = D.objects.new('OrthoCam', camData);
cam.location = [0, 0, 1.0];
cam.rotation_euler = [0, 0, 0];
C.scene.collection.objects.link(cam);
C.scene.camera = cam;
C.scene.render.resolution_x = 512;
C.scene.render.resolution_y = 512;
C.scene.render.resolution_percentage = 100;
C.scene.render.image_settings.file_format = 'PNG';
C.scene.render.image_settings.color_mode = 'RGBA';
C.scene.render.film_transparent = true;
C.scene.cycles.samples = 8;

const makeEmitAttrMat = (name, attrName) => {
  const m = D.materials.new(name);
  m.use_nodes = true;
  const nt = m.node_tree;
  const out = nt.nodes.get('Material Output');
  const attr = nt.nodes.new('ShaderNodeAttribute');
  attr.attribute_name = attrName;
  const em = nt.nodes.new('ShaderNodeEmission');
  nt.links.new(attr.outputs.get('Color'), em.inputs.get('Color'));
  nt.links.new(em.outputs.get('Emission'), out.inputs.get('Surface'));
  return m;
};

// Render 1: Albedo + Alpha (film_transparent captures clean feathered Cycles alpha!)
obj.data.materials.clear();
obj.data.materials.append(makeEmitAttrMat('mat_alb', 'Alb'));
C.scene.render.filepath = outDir + '/beard_albedo_rgba.png';
bpy.ops.render.render({ write_still: true });

// Render 2: Cylindrical Strand Normal (opaque flat OpenGL baseline behind strands)
const normPlaneMesh = D.meshes.new('norm_bg');
normPlaneMesh.from_pydata([[-0.6, -0.6, -0.10], [0.6, -0.6, -0.10], [0.6, 0.6, -0.10], [-0.6, 0.6, -0.10]], [], [[0, 1, 2, 3]]);
normPlaneMesh.update();
const normPlane = D.objects.new('norm_bg', normPlaneMesh);
C.scene.collection.objects.link(normPlane);
const normBgMat = D.materials.new('norm_bg_mat');
normBgMat.use_nodes = true;
{
  const nt = normBgMat.node_tree;
  const out = nt.nodes.get('Material Output');
  const em = nt.nodes.new('ShaderNodeEmission');
  em.inputs.get('Color').default_value = [0.5, 0.5, 1.0, 1.0];
  nt.links.new(em.outputs.get('Emission'), out.inputs.get('Surface'));
}
normPlane.data.materials.append(normBgMat);
bgObj.hide_render = true;
C.scene.render.film_transparent = false;
obj.data.materials.clear();
obj.data.materials.append(makeEmitAttrMat('mat_nrm', 'Nrm'));
C.scene.render.filepath = outDir + '/beard_normal.png';
bpy.ops.render.render({ write_still: true });

return { strandCount, tris: mesh.polygons.length };
`;
}

async function main() {
  await fs.mkdir(QA_DIR, { recursive: true });
  await fs.mkdir(TEX_DIR, { recursive: true });

  try {
    runBa(['session.reset']);

    const faceScript = path.join(TMP_DIR, 'bake_face.js');
    await fs.writeFile(faceScript, makeFaceBakeJs(), 'utf8');
    const faceRes = runBa(['script.run', '--root', TMP_DIR, '--path', faceScript, '--timeout_ms', '300000']);
    console.log('Face bake:', JSON.stringify(faceRes.result));

    const beardScript = path.join(TMP_DIR, 'bake_beard.js');
    await fs.writeFile(beardScript, makeBeardAtlasJs(), 'utf8');
    const beardRes = runBa(['script.run', '--root', TMP_DIR, '--path', beardScript, '--timeout_ms', '300000']);
    console.log('Beard atlas render:', JSON.stringify(beardRes.result));

    // Convert raw PNGs -> optimized 512x512 WebP textures + QA PNG previews
    const faceNOut = path.join(TEX_DIR, 'human-face-anatomical-normal.webp');
    const faceAoOut = path.join(TEX_DIR, 'human-face-anatomical-ao.webp');
    const beardAlbOut = path.join(TEX_DIR, 'beard-hair-cards-albedo.webp');
    const beardAlphaOut = path.join(TEX_DIR, 'beard-hair-cards-alpha.webp');
    const beardNormOut = path.join(TEX_DIR, 'beard-hair-cards-normal.webp');

    // Note: Blender `ba.image.save` raw PNG writes bottom-up? No, standard top-down matching texture UV space!
    // Check face normal RGB encoding & save WebP
    await sharp(path.join(TMP_DIR, 'human-face-anatomical-normal.png'))
      .resize(512, 512).removeAlpha()
      .webp({ quality: 92, smartSubsample: false, effort: 6 })
      .toFile(faceNOut);

    // Smooth cavity AO slightly and lift minimum to 0.58 so faces never go muddy/dark
    const aoRaw = await sharp(path.join(TMP_DIR, 'human-face-anatomical-ao.png'))
      .resize(512, 512).greyscale().blur(0.7).raw().toBuffer({ resolveWithObject: true });
    const aoBuf = Buffer.alloc(aoRaw.info.width * aoRaw.info.height);
    for (let i = 0; i < aoBuf.length; i++) {
      const v = aoRaw.data[i] / 255;
      aoBuf[i] = Math.round((0.58 + 0.42 * Math.pow(v, 0.85)) * 255);
    }
    await sharp(aoBuf, { raw: { width: 512, height: 512, channels: 1 } })
      .webp({ quality: 86, effort: 6 })
      .toFile(faceAoOut);

    // Split beard RGBA into albedo (neutral warm-gray RGB composited over mid-gray so mip edges never bleed black) + grayscale alpha
    const bRgba = await sharp(path.join(TMP_DIR, 'beard_albedo_rgba.png'))
      .resize(512, 512).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const bAlb = Buffer.alloc(512 * 512 * 3);
    const bAlp = Buffer.alloc(512 * 512);
    for (let i = 0; i < 512 * 512; i++) {
      const a = bRgba.data[i * 4 + 3] / 255;
      bAlp[i] = bRgba.data[i * 4 + 3];
      // Bleed strand color into transparent gaps using warm neutral gray (#88827a) to prevent dark alpha-test halos
      bAlb[i * 3] = Math.round(bRgba.data[i * 4] * a + 136 * (1 - a));
      bAlb[i * 3 + 1] = Math.round(bRgba.data[i * 4 + 1] * a + 130 * (1 - a));
      bAlb[i * 3 + 2] = Math.round(bRgba.data[i * 4 + 2] * a + 122 * (1 - a));
    }
    await Promise.all([
      sharp(bAlb, { raw: { width: 512, height: 512, channels: 3 } })
        .webp({ quality: 88, effort: 6 }).toFile(beardAlbOut),
      sharp(bAlp, { raw: { width: 512, height: 512, channels: 1 } })
        .webp({ quality: 86, effort: 6 }).toFile(beardAlphaOut),
      sharp(path.join(TMP_DIR, 'beard_normal.png'))
        .resize(512, 512).removeAlpha()
        .webp({ quality: 92, smartSubsample: false, effort: 6 }).toFile(beardNormOut),
    ]);

    // Write 1 QA contact sheet (5 tiles side-by-side) for visual verification
    const tile = async (p, label) => sharp(p).resize(256, 256).png().toBuffer();
    const [t1, t2, t3, t4, t5] = await Promise.all([
      tile(faceNOut), tile(faceAoOut), tile(beardAlbOut), tile(beardAlphaOut), tile(beardNormOut),
    ]);
    await sharp({ create: { width: 1280, height: 256, channels: 4, background: { r: 20, g: 20, b: 24, alpha: 1 } } })
      .composite([
        { input: t1, left: 0, top: 0 },
        { input: t2, left: 256, top: 0 },
        { input: t3, left: 512, top: 0 },
        { input: t4, left: 768, top: 0 },
        { input: t5, left: 1024, top: 0 },
      ])
      .png()
      .toFile(path.join(QA_DIR, 'face-beard-atlas-qa.png'));

    const stats = await Promise.all([faceNOut, faceAoOut, beardAlbOut, beardAlphaOut, beardNormOut].map(async (f) => {
      const s = await fs.stat(f);
      return `${path.basename(f)}=${(s.size / 1024).toFixed(1)}kB`;
    }));
    console.log('Saved 512x512 WebPs:', stats.join(', '));
    console.log(`QA contact sheet: ${path.join(QA_DIR, 'face-beard-atlas-qa.png')}`);
  } finally {
    try {
      execFileSync(BA_BIN, ['--session', SESSION, 'session.shutdown'], { env: BA_ENV, stdio: 'ignore' });
    } catch {
      // session already stopped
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
