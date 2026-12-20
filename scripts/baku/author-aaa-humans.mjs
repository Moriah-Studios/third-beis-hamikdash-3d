#!/usr/bin/env node
/**
 * Author 6 AAA sculpted, cloth-simulated, Cycles-AO-baked, 15-bone-rigged organic hero character
 * masters AND 4 modular Blender-sculpted headwear masters using Baku (headless Blender 5.3, CPU Cycles).
 *
 * Strictly uses organic character/garment names so `scripts/compile-hero-assets.mjs` accepts
 * every master without architectural-word collisions.
 * Enforces `scene.cycles.device = 'CPU'` and calls `session.shutdown` cleanly in `finally`.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_DIR = path.join(ROOT, 'assets-src/models');
const TEX_DIR = path.join(ROOT, 'public/textures');
const QA_DIR = '/tmp/baku-humans-qa';
const TMP_DIR = '/tmp/baku-humans-work';
const SESSION = 'author-humans';
const BA_BIN = process.env.BA_BIN || '/home/ml/.local/bin/ba';
const BA_ENV = { ...process.env, BAKU_RUNTIME_DIR: process.env.BAKU_RUNTIME_DIR || '/tmp/baku' };

const { values: opts } = parseArgs({
  options: {
    only: { type: 'string' },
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

const ARCHETYPES = [
  {
    name: 'human_man_sculpt',
    kind: 'man',
    faceFile: 'kohen-face-skin.webp',
    scanParams: [105, 385, 433, 588, 660],
    hScale: 1.0, wScale: 1.0, headScale: 1.0,
    shoulderX: 0.172, pelvisY: 0.82, spineY: 1.02, chestY: 1.24, neckY: 1.46, headY: 1.524,
    upperArmLen: 0.285, foreArmLen: 0.275, hipX: 0.095, legLen: 0.82, skirtBottom: 0.15,
    softFace: false, armSpread: 0.145, previewDye: [0.85, 0.80, 0.70, 1],
  },
  {
    name: 'human_elder_sculpt',
    kind: 'elder',
    faceFile: 'face-elder-sage.webp',
    scanParams: [111, 386, 440, 600, 680],
    hScale: 0.97, wScale: 0.99, headScale: 1.01,
    shoulderX: 0.165, pelvisY: 0.79, spineY: 0.99, chestY: 1.20, neckY: 1.41, headY: 1.475,
    upperArmLen: 0.275, foreArmLen: 0.265, hipX: 0.093, legLen: 0.79, skirtBottom: 0.13,
    softFace: false, armSpread: 0.135, previewDye: [0.34, 0.42, 0.56, 1],
  },
  {
    name: 'human_woman_sculpt',
    kind: 'woman',
    faceFile: 'face-woman-modest.webp',
    scanParams: [122, 356, 422, 592, 688],
    hScale: 0.93, wScale: 0.90, headScale: 0.94,
    shoulderX: 0.146, pelvisY: 0.76, spineY: 0.95, chestY: 1.15, neckY: 1.36, headY: 1.418,
    upperArmLen: 0.260, foreArmLen: 0.248, hipX: 0.088, legLen: 0.76, skirtBottom: 0.075,
    softFace: true, armSpread: 0.125, previewDye: [0.46, 0.28, 0.36, 1],
  },
  {
    name: 'human_child_sculpt',
    kind: 'child',
    faceFile: 'face-woman-modest.webp',
    childTint: true,
    scanParams: [122, 356, 422, 592, 688],
    hScale: 0.67, wScale: 0.76, headScale: 0.84,
    shoulderX: 0.122, pelvisY: 0.54, spineY: 0.68, chestY: 0.81, neckY: 0.95, headY: 0.995,
    upperArmLen: 0.185, foreArmLen: 0.175, hipX: 0.072, legLen: 0.54, skirtBottom: 0.12,
    softFace: true, armSpread: 0.155, previewDye: [0.28, 0.46, 0.36, 1],
  },
  {
    name: 'human_man_suit_sculpt',
    kind: 'suit',
    faceFile: 'kohen-face-skin.webp',
    scanParams: [105, 385, 433, 588, 660],
    hScale: 1.0, wScale: 1.0, headScale: 1.0,
    shoulderX: 0.176, pelvisY: 0.82, spineY: 1.02, chestY: 1.24, neckY: 1.46, headY: 1.524,
    upperArmLen: 0.285, foreArmLen: 0.275, hipX: 0.095, legLen: 0.82, skirtBottom: 0.15,
    softFace: false, armSpread: 0.15, previewDye: [0.14, 0.16, 0.22, 1],
  },
  {
    name: 'human_man_kapote_sculpt',
    kind: 'kapote',
    faceFile: 'kohen-face-skin.webp',
    scanParams: [105, 385, 433, 588, 660],
    hScale: 1.0, wScale: 1.0, headScale: 1.0,
    shoulderX: 0.174, pelvisY: 0.82, spineY: 1.02, chestY: 1.24, neckY: 1.46, headY: 1.524,
    upperArmLen: 0.285, foreArmLen: 0.275, hipX: 0.095, legLen: 0.82, skirtBottom: 0.15,
    softFace: false, armSpread: 0.145, previewDye: [0.12, 0.12, 0.14, 1],
  },
];

const HEADWEAR_LIST = [
  'headwear_borsalino_sculpt',
  'headwear_shtreimel_sculpt',
  'headwear_turban_sculpt',
  'headwear_tichel_sculpt',
];

function makeSharedHelpersJs() {
  return /* js */ `
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (x, a, b) => {
  const t = clamp((x - a) / (b - a || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
};
const spow = (x, p) => Math.sign(x) * Math.abs(x) ** p;
const norm3 = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross3 = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

// glTF Y-up (+X left, +Y up, +Z front) -> Blender Z-up (+X left, -Y front, +Z up)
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

class MB {
  constructor() {
    this.verts = [];
    this.faces = [];
    this.faceUvs = [];
    this.weights = [];
    this.pinWeights = [];
    this.vCols = [];
  }
  addV(bx, by, bz, wMap = null, pin = 0, col = [1, 1, 1, 1]) {
    const id = this.verts.length;
    this.verts.push([bx, by, bz]);
    this.weights.push(wMap);
    this.pinWeights.push(pin);
    this.vCols.push(col);
    return id;
  }
  addQuad(a, b, c, d, uvA, uvB, uvC, uvD) {
    this.faces.push([a, b, c, d]);
    this.faceUvs.push([uvA, uvB, uvC, uvD]);
  }
  addTri(a, b, c, uvA, uvB, uvC) {
    this.faces.push([a, b, c]);
    this.faceUvs.push([uvA, uvB, uvC]);
  }
}

function buildObjFromMB(name, mb, mat, smooth = true, addColorAttr = true) {
  const mesh = D.meshes.new(name);
  mesh.from_pydata(mb.verts, [], mb.faces);
  const uvFlat = [];
  for (let f = 0; f < mb.faceUvs.length; f++) {
    const fu = mb.faceUvs[f];
    for (let k = 0; k < fu.length; k++) uvFlat.push(fu[k][0], fu[k][1]);
  }
  if (uvFlat.length === mesh.loops.length * 2) {
    const uvLayer = mesh.uv_layers.new({ name: 'UVMap' });
    uvLayer.data.foreach_set('uv', uvFlat);
  }
  if (addColorAttr && mb.vCols.length === mb.verts.length) {
    const ca = mesh.color_attributes.new({ name: 'Col', type: 'BYTE_COLOR', domain: 'POINT' });
    const flat = new Float32Array(mb.verts.length * 4);
    for (let i = 0; i < mb.verts.length; i++) {
      const c = mb.vCols[i];
      flat[i * 4] = clamp(c[0]);
      flat[i * 4 + 1] = clamp(c[1]);
      flat[i * 4 + 2] = clamp(c[2]);
      flat[i * 4 + 3] = 1.0;
    }
    ca.data.foreach_set('color', flat);
  }
  mesh.polygons.foreach_set('use_smooth', new Array(mesh.polygons.length).fill(smooth));
  mesh.update();
  if (mat) mesh.materials.append(mat);
  const obj = D.objects.new(name, mesh);
  C.scene.collection.objects.link(obj);

  const boneGroups = new Map();
  const ensureGroup = (gName) => {
    let g = boneGroups.get(gName);
    if (!g) { g = obj.vertex_groups.new({ name: gName }); boneGroups.set(gName, g); }
    return g;
  };
  let hasAnyPin = false;
  for (let i = 0; i < mb.verts.length; i++) {
    if (mb.pinWeights[i] > 0) hasAnyPin = true;
    const wm = mb.weights[i];
    if (!wm) continue;
    const entries = Object.entries(wm).filter(([, w]) => w > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = entries.reduce((s, [, w]) => s + w, 0);
    if (sum <= 0) continue;
    for (const [bName, w] of entries) ensureGroup(bName).add([i], w / sum, 'REPLACE');
  }
  if (hasAnyPin) {
    const pg = obj.vertex_groups.new({ name: 'pin' });
    for (let i = 0; i < mb.verts.length; i++) {
      if (mb.pinWeights[i] > 0) pg.add([i], clamp(mb.pinWeights[i]), 'REPLACE');
    }
  }
  return obj;
}

function selectOnly(objs) {
  bpy.ops.object.select_all({ action: 'DESELECT' });
  for (const o of objs) o.select_set(true);
  if (objs.length) C.view_layer.objects.active = objs[0];
}

function recalcNormals(obj) {
  selectOnly([obj]);
  bpy.ops.object.mode_set({ mode: 'EDIT' });
  bpy.ops.mesh.select_all({ action: 'SELECT' });
  bpy.ops.mesh.normals_make_consistent({ inside: false });
  bpy.ops.object.mode_set({ mode: 'OBJECT' });
}

function applySubsurf(obj, levels = 1) {
  const s = obj.modifiers.new('Sub', { type: 'SUBSURF' });
  s.levels = levels;
  s.render_levels = levels;
  selectOnly([obj]);
  bpy.ops.object.modifier_apply({ modifier: 'Sub' });
}

/**
 * Loft closed rings with guaranteed OUTWARD normals in Blender Z-up!
 * Using x = rx * cos(a), by = +rz * sin(a) winds CCW around +Z so (a -> a+da) x (i -> i+di) points strictly OUTWARD.
 */
function addTubeLoft(mb, rings, segs, skinFn, options = {}) {
  const {
    uRepeat = 1, vScale = 1, capStart = false, capEnd = false,
    pinFn = null, colFn = null, seamFold = 0,
  } = options;
  const nR = rings.length;
  const rows = [];
  for (let i = 0; i < nR; i++) {
    const rg = rings[i];
    const tV = (i / Math.max(1, nR - 1)) * vScale;
    const row = [];
    for (let j = 0; j <= segs; j++) {
      const frac = j / segs;
      const a = frac * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      let wave = 1 + (rg.foldAmp || 0) * (
        0.58 * Math.sin(a * (rg.foldFreq || 7) + (rg.phase || 0)) +
        0.28 * Math.cos(a * ((rg.foldFreq || 7) + 4) - (rg.phase || 0) * 1.4) +
        0.14 * Math.sin(a * 3 + (rg.phase || 0) * 0.7)
      );
      if (seamFold) wave += seamFold * Math.exp(-(((Math.cos(a)) ** 2) * 20));
      const lx = rg.rx * ca * wave;
      const ly = rg.rz * sa * wave;
      const [bx, by, bz] = rg.basis
        ? [
            rg.c[0] + rg.basis.u[0] * lx + rg.basis.v[0] * ly,
            rg.c[1] + rg.basis.u[1] * lx + rg.basis.v[1] * ly,
            rg.c[2] + rg.basis.u[2] * lx + rg.basis.v[2] * ly,
          ]
        : [rg.c[0] + lx, rg.c[1] + ly, rg.c[2]];
      const wm = skinFn ? skinFn(bx, by, bz, i, a) : null;
      const pin = pinFn ? pinFn(i / Math.max(1, nR - 1), a) : 0;
      const shade = rg.shade ?? 1.0;
      const col = colFn ? colFn(i / Math.max(1, nR - 1), a, shade) : [shade, shade, shade, 1];
      const vIdx = mb.addV(bx, by, bz, wm, pin, col);
      row.push({ vIdx, u: frac * uRepeat, v: tV });
    }
    rows.push(row);
  }
  for (let i = 0; i < nR - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j];
      // Guaranteed outward winding for CCW ring ascending along +w!
      mb.addQuad(a.vIdx, b.vIdx, c.vIdx, d.vIdx, [a.u, a.v], [b.u, b.v], [c.u, c.v], [d.u, d.v]);
    }
  }
  if (capStart) {
    const r0 = rings[0];
    const cId = mb.addV(r0.c[0], r0.c[1], r0.c[2], skinFn ? skinFn(r0.c[0], r0.c[1], r0.c[2], 0, 0) : null, 0, [r0.shade ?? 0.9, r0.shade ?? 0.9, r0.shade ?? 0.9, 1]);
    for (let j = 0; j < segs; j++) {
      const a = rows[0][j], b = rows[0][j + 1];
      mb.addTri(cId, b.vIdx, a.vIdx, [0.5, 0], [b.u, b.v], [a.u, a.v]);
    }
  }
  if (capEnd) {
    const r1 = rings[nR - 1];
    const cId = mb.addV(r1.c[0], r1.c[1], r1.c[2], skinFn ? skinFn(r1.c[0], r1.c[1], r1.c[2], nR - 1, 0) : null, 0, [r1.shade ?? 0.9, r1.shade ?? 0.9, r1.shade ?? 0.9, 1]);
    for (let j = 0; j < segs; j++) {
      const a = rows[nR - 1][j], b = rows[nR - 1][j + 1];
      mb.addTri(cId, a.vIdx, b.vIdx, [0.5, vScale], [a.u, a.v], [b.u, b.v]);
    }
  }
}

function addBoxPanel(mb, corners8, skinFn, uScale = 1, vScale = 1, shade = 1.0) {
  const ids = corners8.map((p) => mb.addV(p[0], p[1], p[2], skinFn ? skinFn(p[0], p[1], p[2]) : null, 0, [shade, shade, shade, 1]));
  const faces = [
    [0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7],
    [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0],
  ];
  for (const [a, b, c, d] of faces) {
    mb.addQuad(ids[a], ids[b], ids[c], ids[d], [0, 0], [uScale, 0], [uScale, vScale], [0, vScale]);
  }
}

function basisAlong(dir) {
  const w = norm3(dir);
  const ref = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm3(cross3(ref, w));
  const v = norm3(cross3(w, u));
  return { u, v, w };
}

function makeMat(name, baseColor, metallic, roughness, normalImg = null, ormImg = null, normalScale = 0.48) {
  const mat = D.materials.new(name);
  mat.use_nodes = true;
  mat.use_backface_culling = true;
  const nt = mat.node_tree;
  const bsdf = nt.nodes.get('Principled BSDF');
  bsdf.inputs.get('Base Color').default_value = [...baseColor, 1.0];
  bsdf.inputs.get('Metallic').default_value = metallic;
  bsdf.inputs.get('Roughness').default_value = roughness;
  if (normalImg) {
    const texN = nt.nodes.new('ShaderNodeTexImage');
    texN.image = normalImg;
    const nmap = nt.nodes.new('ShaderNodeNormalMap');
    nmap.inputs.get('Strength').default_value = normalScale;
    nt.links.new(texN.outputs.get('Color'), nmap.inputs.get('Color'));
    nt.links.new(nmap.outputs.get('Normal'), bsdf.inputs.get('Normal'));
  }
  if (ormImg) {
    const texO = nt.nodes.new('ShaderNodeTexImage');
    texO.image = ormImg;
    const sep = nt.nodes.new('ShaderNodeSeparateColor');
    nt.links.new(texO.outputs.get('Color'), sep.inputs.get('Color'));
    nt.links.new(sep.outputs.get('Green'), bsdf.inputs.get('Roughness'));
    nt.links.new(sep.outputs.get('Blue'), bsdf.inputs.get('Metallic'));
  }
  return mat;
}

function bakeClothSim(clothObj, colliderObj, frames = 16, stiffness = 24, bending = 1.1) {
  if (colliderObj) {
    colliderObj.modifiers.new('Collision', { type: 'COLLISION' });
    colliderObj.collision.thickness_outer = 0.012;
    colliderObj.collision.cloth_friction = 3.0;
  }
  const cm = clothObj.modifiers.new('Cloth', { type: 'CLOTH' });
  cm.settings.vertex_group_mass = 'pin';
  cm.settings.quality = 6;
  cm.settings.mass = 0.28;
  cm.settings.tension_stiffness = stiffness;
  cm.settings.compression_stiffness = Math.max(10, stiffness * 0.78);
  cm.settings.shear_stiffness = 9;
  cm.settings.bending_stiffness = bending;
  cm.settings.air_damping = 2.0;
  cm.collision_settings.use_self_collision = false;
  cm.collision_settings.distance_min = 0.010;
  C.scene.frame_set(1);
  for (let f = 1; f <= frames; f++) C.scene.frame_set(f);
  selectOnly([clothObj]);
  bpy.ops.object.modifier_apply({ modifier: 'Cloth' });
  C.scene.frame_set(1);
  if (colliderObj) {
    const colMod = colliderObj.modifiers.get('Collision');
    if (colMod) colliderObj.modifiers.remove(colMod);
  }
}

/**
 * Clean single-sided Cycles raytraced Ambient Occlusion bake (NO cage self-intersection black spots!).
 * Packs R = AO (smooth [aoFloor..1.0]), G = zone roughness [roughMax..roughMin], B = 0.
 * Uses 256x256 to keep compiled GLBs lean (~350-500 kB hd, ~200-320 kB lite).
 */
async function bakeCleanAOORM(obj, size, aoDistance, aoFloor, roughMin, roughMax, tag) {
  setupCyclesCpu();
  const imgAO = D.images.new(tag + '_ao', { width: size, height: size, alpha: false, float_buffer: false });
  imgAO.colorspace_settings.name = 'Non-Color';
  const mat = D.materials.new(tag + '_ao_mat');
  mat.use_nodes = true;
  const nt = mat.node_tree;
  const out = nt.nodes.get('Material Output');
  const ao = nt.nodes.new('ShaderNodeAmbientOcclusion');
  ao.samples = 16;
  ao.inputs.get('Distance').default_value = aoDistance;
  const em = nt.nodes.new('ShaderNodeEmission');
  nt.links.new(ao.outputs.get('AO'), em.inputs.get('Color'));
  nt.links.new(em.outputs.get('Emission'), out.inputs.get('Surface'));
  const target = nt.nodes.new('ShaderNodeTexImage');
  target.image = imgAO;
  nt.nodes.active = target;

  const oldMats = Array.from(obj.data.materials);
  obj.data.materials.clear();
  obj.data.materials.append(mat);
  C.scene.render.bake.use_selected_to_active = false;
  C.scene.render.bake.margin = 6;
  C.scene.render.bake.margin_type = 'EXTEND';
  C.scene.render.bake.use_clear = true;
  C.scene.cycles.samples = 4;
  selectOnly([obj]);
  bpy.ops.object.bake({ type: 'EMIT' });
  const aoPath = outDir + '/' + tag + '_ao.png';
  await ba.image.save({ image: imgAO.name, path: aoPath, raw: true, bit_depth: 8 });

  obj.data.materials.clear();
  for (const m of oldMats) obj.data.materials.append(m);
  D.materials.remove(mat);
  D.images.remove(imgAO);

  const aoImg = D.images.load(aoPath, { check_existing: false });
  const w = aoImg.size[0], h = aoImg.size[1];
  const srcPx = new Float32Array(aoImg.pixels);
  const ormImg = D.images.new(tag + '_orm', { width: w, height: h, alpha: false, float_buffer: false });
  ormImg.colorspace_settings.name = 'Non-Color';
  const dstPx = new Float32Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    const rawAo = clamp(srcPx[o], 0, 1);
    const aoVal = lerp(aoFloor, 1.0, Math.pow(rawAo, 0.75));
    const roughVal = lerp(roughMax, roughMin, aoVal);
    dstPx[o] = aoVal;
    dstPx[o + 1] = roughVal;
    dstPx[o + 2] = 0.0;
    dstPx[o + 3] = 1.0;
  }
  ormImg.pixels.foreach_set(dstPx);
  D.images.remove(aoImg);
  return ormImg;
}

function attachMaterialMaps(mat, baseRgba, metallic, roughness, normImg, ormImg, normalScale = 0.45) {
  const nt = mat.node_tree;
  const bsdf = nt.nodes.get('Principled BSDF');
  bsdf.inputs.get('Base Color').default_value = baseRgba;
  bsdf.inputs.get('Metallic').default_value = metallic;
  bsdf.inputs.get('Roughness').default_value = roughness;
  if (normImg) {
    const tn = nt.nodes.new('ShaderNodeTexImage');
    tn.image = normImg;
    const nm = nt.nodes.new('ShaderNodeNormalMap');
    nm.inputs.get('Strength').default_value = normalScale;
    nt.links.new(tn.outputs.get('Color'), nm.inputs.get('Color'));
    nt.links.new(nm.outputs.get('Normal'), bsdf.inputs.get('Normal'));
  }
  if (ormImg) {
    const to = nt.nodes.new('ShaderNodeTexImage');
    to.image = ormImg;
    const sep = nt.nodes.new('ShaderNodeSeparateColor');
    nt.links.new(to.outputs.get('Color'), sep.inputs.get('Color'));
    nt.links.new(sep.outputs.get('Green'), bsdf.inputs.get('Roughness'));
  }
}
`;
}

function makeHumanAuthorJs(spec) {
  return /* js */ `
clearScene();
setupCyclesCpu();
C.scene.name = 'human_scene';

const spec = ${JSON.stringify(spec)};
const outDir = ${JSON.stringify(TMP_DIR)};
const {
  kind, hScale, wScale, headScale, shoulderX, pelvisY, chestY, neckY, headY,
  upperArmLen, foreArmLen, hipX, legLen, skirtBottom, softFace, armSpread, scanParams,
} = spec;
const armY = chestY + 0.16 * hScale;
const foreY = armY - Math.cos(armSpread) * upperArmLen;
const elbowX = shoulderX + Math.sin(armSpread) * upperArmLen;
const wristX = elbowX + Math.sin(armSpread * 0.50) * foreArmLen;
const wristY = foreY - Math.cos(armSpread * 0.50) * foreArmLen;
const kneeY = pelvisY * 0.51;
const ankleY = 0.072;

const boneDefs = [
  ['bone_pelvis',    null,              [0, 0, 0]],
  ['bone_spine',     'bone_pelvis',     [0, pelvisY, 0]],
  ['bone_chest',     'bone_spine',      [0, chestY, 0]],
  ['bone_neck',      'bone_chest',      [0, neckY, 0]],
  ['bone_head',      'bone_neck',       [0, headY, 0]],
  ['bone_arm_l',     'bone_chest',      [shoulderX, armY, -0.006]],
  ['bone_forearm_l', 'bone_arm_l',      [elbowX, foreY, -0.004]],
  ['bone_arm_r',     'bone_chest',      [-shoulderX, armY, -0.006]],
  ['bone_forearm_r', 'bone_arm_r',      [-elbowX, foreY, -0.004]],
  ['bone_leg_l',     'bone_pelvis',     [hipX, pelvisY, 0]],
  ['bone_shin_l',    'bone_leg_l',      [hipX, kneeY, 0]],
  ['bone_foot_l',    'bone_shin_l',     [hipX, ankleY, -0.010]],
  ['bone_leg_r',     'bone_pelvis',     [-hipX, pelvisY, 0]],
  ['bone_shin_r',    'bone_leg_r',      [-hipX, kneeY, 0]],
  ['bone_foot_r',    'bone_shin_r',     [-hipX, ankleY, -0.010]],
];

const skinTorso = (_bx, _by, bz) => {
  if (bz < pelvisY + 0.06) {
    const t = smoothstep(bz, pelvisY - 0.08, pelvisY + 0.14);
    return { bone_pelvis: 1 - t, bone_spine: t };
  }
  if (bz < chestY - 0.02) {
    const t = smoothstep(bz, pelvisY + 0.08, chestY);
    return { bone_spine: 1 - t, bone_chest: t };
  }
  const tN = smoothstep(bz, neckY - 0.05, neckY + 0.02);
  return { bone_chest: 1 - tN, bone_neck: tN };
};
const skinArm = (isLeft) => (bx, _by, bz) => {
  const bArm = isLeft ? 'bone_arm_l' : 'bone_arm_r';
  const bFore = isLeft ? 'bone_forearm_l' : 'bone_forearm_r';
  const ax = Math.abs(bx);
  if (ax < shoulderX * 0.92 && bz > armY - 0.06) {
    const wC = smoothstep(shoulderX - ax, 0, 0.045) * 0.50;
    return { [bArm]: 1 - wC, bone_chest: wC };
  }
  const wF = smoothstep(bz, foreY + 0.052, foreY - 0.048);
  return { [bArm]: 1 - wF, [bFore]: wF };
};
const skinLeg = (isLeft) => (_bx, _by, bz) => {
  const bLeg = isLeft ? 'bone_leg_l' : 'bone_leg_r';
  const bShin = isLeft ? 'bone_shin_l' : 'bone_shin_r';
  const bFoot = isLeft ? 'bone_foot_l' : 'bone_foot_r';
  if (bz > pelvisY - 0.03) {
    const wP = smoothstep(bz, pelvisY - 0.03, pelvisY + 0.08) * 0.55;
    return { [bLeg]: 1 - wP, bone_pelvis: wP };
  }
  if (bz > kneeY - 0.05) {
    const wS = smoothstep(bz, kneeY + 0.055, kneeY - 0.055);
    return { [bLeg]: 1 - wS, [bShin]: wS };
  }
  const wFt = smoothstep(bz, ankleY + 0.045, ankleY - 0.025);
  return { [bShin]: 1 - wFt, [bFoot]: wFt };
};

const clothMicroImg = D.images.load(outDir + '/woven-cloth-detail-normal.png', { check_existing: false });
clothMicroImg.colorspace_settings.name = 'Non-Color';
const skinMicroImg = D.images.load(outDir + '/skin-micro-detail-normal.png', { check_existing: false });
skinMicroImg.colorspace_settings.name = 'Non-Color';
const linenAlbImg = D.images.load(outDir + '/linen_albedo.png', { check_existing: false });
const faceImg = D.images.load(outDir + '/' + spec.name + '_face.png', { check_existing: false });

const isSuit = kind === 'suit';
const isKapote = kind === 'kapote';
const isModernTailored = isSuit || isKapote;
const isWoman = kind === 'woman';
const collarY = neckY + 0.012 * hScale;

// ── 1. Smooth Conical Hull Collider (prevents cloth pinching into leg gap!) ──
const colMb = new MB();
addTubeLoft(colMb, [
  { c: g2b(0, skirtBottom + 0.02, 0), rx: 0.165 * wScale, rz: 0.125 * wScale },
  { c: g2b(0, kneeY, 0), rx: 0.158 * wScale, rz: 0.118 * wScale },
  { c: g2b(0, pelvisY, 0), rx: 0.156 * wScale, rz: 0.110 * wScale },
  { c: g2b(0, pelvisY + 0.16 * hScale, 0), rx: 0.142 * wScale, rz: 0.098 * wScale },
  { c: g2b(0, chestY + 0.02 * hScale, 0), rx: 0.166 * wScale, rz: 0.106 * wScale },
  { c: g2b(0, armY + 0.01 * hScale, 0), rx: 0.172 * wScale, rz: 0.098 * wScale },
  { c: g2b(0, neckY, 0), rx: 0.068 * wScale, rz: 0.066 * wScale },
], 18, null, { capStart: true, capEnd: true });
const colliderObj = buildObjFromMB('cloth_collider', colMb, null, true, false);
recalcNormals(colliderObj);

// ── 2. Cloth-Simulated Torso with Sloped Anatomical Shoulders ──
const garmentMat = makeMat('garment_mat', [1, 1, 1], 0.0, 0.88, clothMicroImg, null, 0.45);
const trimMat = makeMat('trim_mat', [1, 1, 1], 0.02, 0.86, clothMicroImg, null, 0.35);
const shirtMat = isModernTailored ? makeMat('shirt_mat', [0.965, 0.957, 0.933], 0.0, 0.74, clothMicroImg, null, 0.25) : null;

const garmentMb = new MB();
const jacketBot = isKapote ? pelvisY - 0.36 * hScale : pelvisY - 0.10 * hScale;
const torsoRows = isModernTailored ? (isKapote ? [
  [jacketBot, 0.232, 0.178, 0.036, 0.4, 0.85],
  [lerp(jacketBot, pelvisY, 0.36), 0.212, 0.158, 0.026, 0.55, 0.90],
  [lerp(jacketBot, pelvisY, 0.70), 0.194, 0.142, 0.018, 0.7, 0.94],
  [pelvisY + 0.04 * hScale, 0.180, 0.130, 0.012, 0.8, 0.96],
  [pelvisY + 0.15 * hScale, 0.164, 0.120, 0.008, 0.9, 0.95],
  [pelvisY + 0.27 * hScale, 0.180, 0.126, 0.008, 1.0, 0.98],
  [chestY + 0.01 * hScale, 0.196, 0.132, 0.006, 1.1, 0.99],
  [armY - 0.01 * hScale, 0.204, 0.120, 0.004, 1.15, 1.0],
  [armY + 0.035 * hScale, 0.186, 0.106, 0.003, 1.2, 0.99],
  [neckY - 0.036 * hScale, 0.134, 0.090, 0.002, 1.25, 0.96],
  [collarY - 0.010 * hScale, 0.088, 0.072, 0.001, 1.3, 0.93],
] : [
  [jacketBot, 0.202, 0.148, 0.018, 0.3, 0.89],
  [pelvisY + 0.03 * hScale, 0.186, 0.134, 0.012, 0.5, 0.94],
  [pelvisY + 0.15 * hScale, 0.172, 0.124, 0.008, 0.7, 0.96],
  [pelvisY + 0.28 * hScale, 0.184, 0.130, 0.007, 0.9, 0.98],
  [chestY + 0.01 * hScale, 0.198, 0.132, 0.005, 1.0, 0.99],
  [armY - 0.01 * hScale, 0.206, 0.120, 0.004, 1.1, 1.0],
  [armY + 0.035 * hScale, 0.188, 0.106, 0.003, 1.15, 0.99],
  [neckY - 0.036 * hScale, 0.134, 0.090, 0.002, 1.2, 0.96],
  [collarY - 0.010 * hScale, 0.088, 0.072, 0.001, 1.25, 0.93],
]) : [
  [skirtBottom, isWoman ? 0.268 : 0.240, isWoman ? 0.214 : 0.192, 0.044, 0.1, 0.86],
  [lerp(skirtBottom, pelvisY, 0.28), isWoman ? 0.244 : 0.222, isWoman ? 0.194 : 0.174, 0.036, 0.25, 0.90],
  [lerp(skirtBottom, pelvisY, 0.58), isWoman ? 0.218 : 0.204, isWoman ? 0.170 : 0.158, 0.026, 0.4, 0.94],
  [lerp(skirtBottom, pelvisY, 0.84), isWoman ? 0.194 : 0.190, isWoman ? 0.146 : 0.144, 0.018, 0.55, 0.96],
  [pelvisY + 0.02 * hScale, isWoman ? 0.180 : 0.182, isWoman ? 0.134 : 0.136, 0.012, 0.65, 0.93],
  [pelvisY + 0.14 * hScale, isWoman ? 0.156 : 0.164, isWoman ? 0.118 : 0.122, 0.008, 0.75, 0.93],
  [pelvisY + 0.28 * hScale, isWoman ? 0.174 : 0.180, isWoman ? 0.130 : 0.128, 0.010, 0.85, 0.98],
  [chestY + 0.02 * hScale, isWoman ? 0.186 : 0.194, isWoman ? 0.132 : 0.132, 0.008, 0.95, 0.99],
  [armY - 0.01 * hScale, isWoman ? 0.190 : 0.202, 0.118, 0.005, 1.05, 1.0],
  [armY + 0.035 * hScale, isWoman ? 0.172 : 0.184, 0.104, 0.003, 1.15, 0.98],
  [neckY - 0.036 * hScale, isWoman ? 0.122 : 0.130, 0.088, 0.002, 1.2, 0.95],
  [collarY - 0.010 * hScale, 0.084, 0.070, 0.001, 1.25, 0.93],
];
addTubeLoft(garmentMb, torsoRows.map(([y, rx, rz, foldAmp, phase, shade]) => ({
  c: g2b(0, y, -0.004), rx: rx * wScale, rz: rz * wScale, foldAmp, foldFreq: 8, phase, shade,
})), 24, skinTorso, {
  uRepeat: 2.0, vScale: 2.0,
  pinFn: (tv) => (tv > 0.65 ? 1.0 : Math.abs(tv - 0.45) < 0.07 ? 0.95 : smoothstep(tv, 0.30, 0.65) * 0.35),
});
const torsoObj = buildObjFromMB('garment_torso_cloth', garmentMb, garmentMat, true, true);
bakeClothSim(torsoObj, colliderObj, isWoman || isKapote ? 18 : 14, isSuit ? 28 : 20, isSuit ? 1.4 : 0.9);
// Bake clean single-sided Cycles AO BEFORE Solidify so zero backface black spots!
const gOrm = await bakeCleanAOORM(torsoObj, 256, 0.26, 0.62, 0.80, 0.94, spec.name + '_g');
{
  const sol = torsoObj.modifiers.new('Solidify', { type: 'SOLIDIFY' });
  sol.thickness = isSuit ? 0.007 : 0.006;
  sol.offset = 1.0;
  sol.use_rim = true;
  selectOnly([torsoObj]);
  bpy.ops.object.modifier_apply({ modifier: 'Solidify' });
  recalcNormals(torsoObj);
}

// Separated A-pose sleeves with rounded deltoid shoulder cap & deep shadowed cuffs
const sleeveMb = new MB();
for (const side of [1, -1]) {
  const isLeft = side > 0;
  const sFn = skinArm(isLeft);
  const slim = isModernTailored ? 0.86 : 0.98;
  const sr = 0.064 * wScale * slim;
  const er = 0.052 * wScale * slim;
  const wr = 0.040 * wScale * slim;
  const dirUpper = g2b(side * (elbowX - shoulderX), foreY - armY, 0.002);
  const dirFore = g2b(side * (wristX - elbowX), wristY - foreY, 0.014);
  const bUpper = basisAlong(dirUpper);
  const bFore = basisAlong(dirFore);
  const bMid = basisAlong([dirUpper[0] + dirFore[0], dirUpper[1] + dirFore[1], dirUpper[2] + dirFore[2]]);
  const cuffEndG = [side * wristX, wristY + 0.022, 0.012];
  addTubeLoft(sleeveMb, [
    { c: g2b(side * (shoulderX - 0.028), armY + 0.026, -0.006), basis: bUpper, rx: sr * 0.78, rz: sr * 0.86, foldAmp: 0.010, shade: 0.94 },
    { c: g2b(side * (shoulderX + 0.004), armY - 0.024, -0.005), basis: bUpper, rx: sr * 1.02, rz: sr * 0.98, foldAmp: 0.020, shade: 0.98 },
    { c: g2b(side * lerp(shoulderX, elbowX, 0.52), lerp(armY, foreY, 0.52), -0.004), basis: bUpper, rx: lerp(sr, er, 0.52), rz: lerp(sr, er, 0.52), foldAmp: 0.028, phase: 0.6, shade: 0.96 },
    { c: g2b(side * elbowX, foreY + 0.014, -0.002), basis: bMid, rx: er * 1.04, rz: er * 1.02, foldAmp: 0.034, phase: 1.2, shade: 0.96 },
    { c: g2b(side * lerp(elbowX, wristX, 0.5), lerp(foreY, wristY, 0.5), 0.006), basis: bFore, rx: lerp(er, wr, 0.52), rz: lerp(er, wr, 0.52), foldAmp: 0.022, phase: 1.8, shade: 0.97 },
    { c: g2b(cuffEndG[0], cuffEndG[1], cuffEndG[2]), basis: bFore, rx: wr * 1.04, rz: wr * 1.04, foldAmp: 0.014, phase: 2.3, shade: 0.95 },
    { c: g2b(cuffEndG[0], cuffEndG[1] - 0.005, cuffEndG[2]), basis: bFore, rx: wr * 0.94, rz: wr * 0.94, shade: 0.78 },
    { c: g2b(cuffEndG[0], cuffEndG[1] + 0.015, cuffEndG[2]), basis: bFore, rx: wr * 0.70, rz: wr * 0.70, shade: 0.40 },
    { c: g2b(cuffEndG[0], cuffEndG[1] + 0.060, cuffEndG[2]), basis: bFore, rx: wr * 0.36, rz: wr * 0.36, shade: 0.16 },
  ], 14, sFn, { uRepeat: 1.0, vScale: 1.0 });
}

// Crisp angled tailored lapels sitting cleanly OUTSIDE chest surface!
if (isModernTailored) {
  const chestZ = 0.144 * wScale;
  const vBot = pelvisY + (isKapote ? 0.34 : 0.38) * hScale;
  const colTop = collarY - 0.012 * hScale;
  for (const side of [1, -1]) {
    const pTopIn = g2b(side * 0.036 * wScale, colTop, chestZ - 0.048 * wScale);
    const pTopOut = g2b(side * 0.094 * wScale, colTop - 0.026, chestZ - 0.026 * wScale);
    const pMidOut = g2b(side * 0.096 * wScale, lerp(vBot, colTop, 0.54), chestZ + 0.014 * wScale);
    const pMidIn = g2b(side * 0.044 * wScale, lerp(vBot, colTop, 0.54), chestZ + 0.012 * wScale);
    const pBotOut = g2b(side * 0.032 * wScale, vBot, chestZ + 0.022 * wScale);
    const pBotIn = g2b(side * 0.008 * wScale, vBot, chestZ + 0.018 * wScale);
    const backD = 0.012 * wScale;
    addBoxPanel(sleeveMb, [
      pTopIn, pTopOut, pMidOut, pMidIn,
      [pTopIn[0], pTopIn[1] + backD, pTopIn[2]], [pTopOut[0], pTopOut[1] + backD, pTopOut[2]],
      [pMidOut[0], pMidOut[1] + backD, pMidOut[2]], [pMidIn[0], pMidIn[1] + backD, pMidIn[2]],
    ], skinTorso, 0.5, 0.8, 0.96);
    addBoxPanel(sleeveMb, [
      pMidIn, pMidOut, pBotOut, pBotIn,
      [pMidIn[0], pMidIn[1] + backD, pMidIn[2]], [pMidOut[0], pMidOut[1] + backD, pMidOut[2]],
      [pBotOut[0], pBotOut[1] + backD, pBotOut[2]], [pBotIn[0], pBotIn[1] + backD, pBotIn[2]],
    ], skinTorso, 0.4, 0.7, 0.94);
  }
}
const sleeveObj = buildObjFromMB('garment_sleeves', sleeveMb, garmentMat, true, true);
recalcNormals(sleeveObj);
selectOnly([torsoObj, sleeveObj]);
C.view_layer.objects.active = torsoObj;
bpy.ops.object.join();
torsoObj.name = 'body_garment';
torsoObj.data.name = 'body_garment';

// ── 2b. Trim Mesh: Trousers / Belt / Gartel / Diagonal Tallit Shawl / Sash / Hem ──
const trimMb = new MB();
const shirtMb = isModernTailored ? new MB() : null;
if (isModernTailored) {
  const trouserTop = jacketBot + 0.07 * hScale;
  for (const side of [1, -1]) {
    const isLeft = side > 0;
    const fx = side * hipX;
    addTubeLoft(trimMb, [
      { c: g2b(fx, 0.088, -0.008), rx: 0.068 * wScale, rz: 0.076 * wScale, foldAmp: 0.018, phase: side, shade: 0.86 },
      { c: g2b(fx, lerp(0.088, kneeY, 0.5), -0.005), rx: 0.076 * wScale, rz: 0.082 * wScale, foldAmp: 0.014, phase: side * 0.8, shade: 0.93 },
      { c: g2b(fx, kneeY, 0.0), rx: 0.084 * wScale, rz: 0.088 * wScale, foldAmp: 0.016, phase: side * 0.5, shade: 0.96 },
      { c: g2b(fx, lerp(kneeY, trouserTop, 0.55), 0.0), rx: 0.092 * wScale, rz: 0.098 * wScale, foldAmp: 0.012, phase: side * 0.3, shade: 0.95 },
      { c: g2b(fx, trouserTop, 0.0), rx: 0.096 * wScale, rz: 0.102 * wScale, foldAmp: 0.006, shade: 0.90 },
    ], 16, skinLeg(isLeft), { seamFold: 0.05 });
  }
  const by = pelvisY + 0.12 * hScale;
  addTubeLoft(trimMb, [
    { c: g2b(0, by - (isKapote ? 0.028 : 0.020), -0.004), rx: 0.174 * wScale, rz: 0.128 * wScale, foldAmp: 0.006, shade: 0.90 },
    { c: g2b(0, by + (isKapote ? 0.028 : 0.020), -0.004), rx: 0.174 * wScale, rz: 0.128 * wScale, foldAmp: 0.006, shade: 0.96 },
  ], 20, skinTorso);
  if (isKapote) {
    const kx = 0.080 * wScale, kz = 0.130 * wScale;
    addTubeLoft(trimMb, [
      { c: g2b(kx, by - 0.024, kz), rx: 0.022 * wScale, rz: 0.018 * wScale, shade: 0.88 },
      { c: g2b(kx, by + 0.024, kz), rx: 0.022 * wScale, rz: 0.018 * wScale, shade: 0.98 },
    ], 10, skinTorso, { capStart: true, capEnd: true });
    for (const [dx, len] of [[-0.014, 0.25], [0.016, 0.30]]) {
      addTubeLoft(trimMb, [
        { c: g2b(kx + dx, by - len * hScale, kz + 0.008), rx: 0.011 * wScale, rz: 0.008 * wScale, shade: 0.84 },
        { c: g2b(kx + dx * 0.5, by - 0.008, kz), rx: 0.010 * wScale, rz: 0.007 * wScale, shade: 0.96 },
      ], 8, skinTorso, { capStart: true, capEnd: true });
    }
  }
  const chestZ = 0.138 * wScale;
  const vBot = pelvisY + (isKapote ? 0.34 : 0.38) * hScale;
  addTubeLoft(shirtMb, [
    { c: g2b(0, collarY - 0.024, -0.004), rx: 0.086 * wScale, rz: 0.072 * wScale, shade: 0.96 },
    { c: g2b(0, collarY + 0.018, -0.004), rx: 0.080 * wScale, rz: 0.068 * wScale, shade: 0.99 },
  ], 18, skinTorso);
  addBoxPanel(shirtMb, [
    g2b(-0.044 * wScale, collarY - 0.010, chestZ - 0.016), g2b(0.044 * wScale, collarY - 0.010, chestZ - 0.016),
    g2b(0.014 * wScale, vBot, chestZ + 0.014), g2b(-0.014 * wScale, vBot, chestZ + 0.014),
    g2b(-0.044 * wScale, collarY - 0.010, chestZ - 0.034), g2b(0.044 * wScale, collarY - 0.010, chestZ - 0.034),
    g2b(0.014 * wScale, vBot, chestZ - 0.008), g2b(-0.014 * wScale, vBot, chestZ - 0.008),
  ], skinTorso, 0.5, 0.8, 0.98);
  for (const side of [1, -1]) {
    const isLeft = side > 0;
    const cuffEndG = [side * wristX, wristY + 0.012, 0.012];
    const bFore = basisAlong(g2b(side * (wristX - elbowX), wristY - foreY, 0.014));
    addTubeLoft(shirtMb, [
      { c: g2b(cuffEndG[0], cuffEndG[1] - 0.014, cuffEndG[2]), basis: bFore, rx: 0.035 * wScale, rz: 0.035 * wScale, shade: 0.99 },
      { c: g2b(cuffEndG[0], cuffEndG[1] + 0.022, cuffEndG[2]), basis: bFore, rx: 0.036 * wScale, rz: 0.036 * wScale, shade: 0.95 },
    ], 12, skinArm(isLeft));
    const tzTop = jacketBot + 0.05 * hScale, tzBot = Math.max(0.18, jacketBot - 0.21 * hScale);
    for (const zOff of [-0.014, 0.014]) {
      addTubeLoft(shirtMb, [
        { c: g2b(side * 0.168 * wScale, tzBot, zOff), rx: 0.0045, rz: 0.0045, shade: 0.95 },
        { c: g2b(side * 0.164 * wScale, tzTop, zOff * 0.7), rx: 0.0055, rz: 0.0055, shade: 0.92 },
      ], 6, skinTorso, { capStart: true, capEnd: true });
    }
  }
} else {
  // Historical collar, waist sash + knot + tails, hem border, cuffs & graceful diagonal shoulder shawl!
  addTubeLoft(trimMb, [
    { c: g2b(0, collarY - 0.024, -0.004), rx: 0.094 * wScale, rz: 0.080 * wScale, shade: 0.92 },
    { c: g2b(0, collarY + 0.014, -0.004), rx: 0.086 * wScale, rz: 0.074 * wScale, shade: 0.98 },
  ], 18, skinTorso);
  const beltY = pelvisY + 0.13 * hScale;
  addTubeLoft(trimMb, [
    { c: g2b(0, beltY - 0.030, -0.004), rx: (isWoman ? 0.168 : 0.178) * wScale, rz: (isWoman ? 0.126 : 0.134) * wScale, foldAmp: 0.008, shade: 0.90 },
    { c: g2b(0, beltY + 0.030, -0.004), rx: (isWoman ? 0.168 : 0.178) * wScale, rz: (isWoman ? 0.126 : 0.134) * wScale, foldAmp: 0.008, shade: 0.96 },
  ], 20, skinTorso);
  const kx = 0.072 * wScale, kz = (isWoman ? 0.128 : 0.136) * wScale;
  addTubeLoft(trimMb, [
    { c: g2b(kx, beltY - 0.022, kz), rx: 0.022 * wScale, rz: 0.016 * wScale, shade: 0.88 },
    { c: g2b(kx, beltY + 0.022, kz), rx: 0.022 * wScale, rz: 0.016 * wScale, shade: 0.98 },
  ], 10, skinTorso, { capStart: true, capEnd: true });
  for (const [dx, len] of [[-0.014, 0.24], [0.016, 0.29]]) {
    addTubeLoft(trimMb, [
      { c: g2b(kx + dx, beltY - len * hScale, kz + 0.008), rx: 0.011 * wScale, rz: 0.008 * wScale, shade: 0.84 },
      { c: g2b(kx + dx * 0.5, beltY - 0.008, kz), rx: 0.010 * wScale, rz: 0.007 * wScale, shade: 0.96 },
    ], 8, skinTorso, { capStart: true, capEnd: true });
  }
  addTubeLoft(trimMb, [
    { c: g2b(0, skirtBottom + 0.002, -0.004), rx: (isWoman ? 0.272 : 0.244) * wScale, rz: (isWoman ? 0.218 : 0.196) * wScale, foldAmp: 0.044, phase: 0.1, shade: 0.86 },
    { c: g2b(0, skirtBottom + 0.064, -0.004), rx: (isWoman ? 0.262 : 0.236) * wScale, rz: (isWoman ? 0.210 : 0.188) * wScale, foldAmp: 0.040, phase: 0.15, shade: 0.94 },
  ], 24, skinTorso);
  for (const side of [1, -1]) {
    const isLeft = side > 0;
    const cuffEndG = [side * wristX, wristY + 0.018, 0.012];
    const bFore = basisAlong(g2b(side * (wristX - elbowX), wristY - foreY, 0.014));
    addTubeLoft(trimMb, [
      { c: g2b(cuffEndG[0], cuffEndG[1] - 0.012, cuffEndG[2]), basis: bFore, rx: 0.043 * wScale, rz: 0.043 * wScale, shade: 0.92 },
      { c: g2b(cuffEndG[0], cuffEndG[1] + 0.022, cuffEndG[2]), basis: bFore, rx: 0.045 * wScale, rz: 0.045 * wScale, shade: 0.98 },
    ], 12, skinArm(isLeft));
  }
  // Graceful diagonal tallit/mantle shawl over left shoulder (+X) down across torso toward right hip (-X)
  if (kind === 'man' || kind === 'elder') {
    const sashPath = [];
    for (let k = 0; k <= 14; k++) {
      const t = k / 14;
      const a = lerp(0.15, Math.PI * 1.42, t);
      const y = lerp(armY + 0.018 * hScale, pelvisY + 0.08 * hScale, Math.sin(t * Math.PI * 0.85));
      const rx = 0.208 * wScale, rz = 0.146 * wScale;
      sashPath.push({
        c: g2b(Math.sin(a) * rx, y, Math.cos(a) * rz),
        rx: 0.048 * wScale * (0.85 + 0.25 * Math.sin(t * Math.PI)),
        rz: 0.016 * wScale,
        foldAmp: 0.08, foldFreq: 5, phase: t * 2.5, shade: 0.94,
      });
    }
    addTubeLoft(trimMb, sashPath, 10, skinTorso, { capStart: true, capEnd: true });
  }
}
const trimObj = buildObjFromMB('garment_trim', trimMb, trimMat, true, true);
recalcNormals(trimObj);
let shirtObj = null;
if (shirtMb) {
  shirtObj = buildObjFromMB('shirt_details', shirtMb, shirtMat, true, true);
  recalcNormals(shirtObj);
}
const tOrm = await bakeCleanAOORM(trimObj, 256, 0.22, 0.64, 0.78, 0.93, spec.name + '_t');

// Bind baked Cycles ORM + Baku woven cloth normal + linen albedo!
attachMaterialMaps(garmentMat, [1, 1, 1, 1], 0.0, 1.0, clothMicroImg, gOrm, 0.45);
{
  const nt = garmentMat.node_tree;
  const tl = nt.nodes.new('ShaderNodeTexImage');
  tl.image = linenAlbImg;
  nt.links.new(tl.outputs.get('Color'), nt.nodes.get('Principled BSDF').inputs.get('Base Color'));
}
attachMaterialMaps(trimMat, [1, 1, 1, 1], 0.02, 1.0, clothMicroImg, tOrm, 0.35);

D.objects.remove(colliderObj, { do_unlink: true });

// ── 3. Sculpted Anatomical Head + Ears + Shape Key \`blink\` + Glossy Cornea Eyes ──
const [pupil, brow, eyePx, noseBase, mouthPx] = scanParams;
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
const eyeSurf = (dx, h) => EYE_Z - (dx * dx + h * h * 1.3) / (2 * 0.0155);
function faceRelief(x, h) {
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
function skullPt(phi, h) {
  const hh = Math.min(h, 0.03);
  const dome = h > 0.02 ? Math.max(0, 1 - ((h - 0.02) / (HEAD_TOP - 0.02)) ** 2.15) ** 0.47 : 1;
  const s = Math.sin(phi), c = Math.cos(phi);
  const jawTaper = softFace && h < -0.04 ? lerp(1, 0.92, clamp((-0.04 - h) / 0.078, 0, 1)) : 1;
  const x = headHalfW(hh) * jawTaper * dome * spow(s, 0.94);
  let z = c > 0 ? headFront(hh) * dome * c ** 0.9 : headBack(hh) * dome * c;
  if (c > 0) {
    const front = smoothstep(c, 0.05, 0.5);
    z += faceRelief(x, h) * (softFace ? 0.84 : 1.0) * front;
    const dx = Math.abs(x) - EYE_X;
    const q = eyeOpen(dx, h);
    if (q < 2.6) {
      const ball = eyeSurf(dx, h);
      const lid = q < 1 ? -0.0022 : lerp(-0.0002, 0.0014, smoothstep(q, 1, 1.22));
      z = lerp(z, ball + lid, smoothstep(2.6 - q, 0, 1.35));
    }
  }
  return [x, h, z];
}

const headMb = new MB();
const hCenterY = headY + 0.076 * headScale;
const hRows = 32, hCols = 40;
const hGrid = [], blinkOffsets = [];
for (let i = 0; i <= hRows; i++) {
  const t = i / hRows;
  const h = lerp(HEAD_TOP, CHIN - 0.032, t);
  const isTuck = h < CHIN;
  const tuck = isTuck ? (CHIN - h) / 0.032 : 0;
  const row = [];
  for (let j = 0; j <= hCols; j++) {
    const s = (j / hCols) * 2 - 1;
    const phi = Math.PI * (0.4 * s + 0.6 * s ** 3);
    let [x, y, z] = skullPt(phi, i === 0 ? HEAD_TOP : Math.max(h, CHIN));
    if (tuck > 0) {
      const k = Math.cos(tuck * Math.PI * 0.5);
      x *= lerp(0.58, 1, k);
      z = lerp(-0.012 + (z + 0.012) * 0.45, z, k);
      y += 0.014 * Math.sin(tuck * Math.PI * 0.5);
    }
    const front = Math.max(0, Math.cos(phi));
    const ax = Math.abs(x);
    let ao = 1.0 - 0.22 * Math.exp(-(((ax - 0.0155) / 0.007) ** 2) - ((h - 0.001) / 0.007) ** 2) * smoothstep(front, 0.35, 0.85);
    ao *= 1.0 - 0.20 * Math.exp(-((ax / 0.013) ** 2) - ((h + 0.049) / 0.004) ** 2) * smoothstep(front, 0.35, 0.85);
    ao *= 1.0 - 0.32 * tuck;
    const u = scanU(phi, x);
    const v = clamp(scanV(Math.max(h, CHIN)) - tuck * 0.055, 0.002, 0.998);
    const bp = g2b(x * headScale, hCenterY + y * headScale, z * headScale);
    const wH = smoothstep(y, -0.135, -0.072);
    row.push({ vIdx: headMb.addV(bp[0], bp[1], bp[2], { bone_head: wH, bone_neck: 1 - wH }, 0, [ao, ao * 0.99, ao * 0.98, 1]), u, v });
    let dgy = 0, dgz = 0;
    if (front > 0.25 && !isTuck) {
      const dx = Math.abs(x) - EYE_X;
      const q = eyeOpen(dx, h);
      if (q < 2.1 && h > -0.0015 && h < 0.011) {
        const targetY = -0.0022 - 0.0014 * Math.min(1, (dx / 0.0135) ** 2);
        const fall = Math.exp(-((dx / 0.014) ** 2)) * (1 - smoothstep(h, 0.004, 0.011));
        dgy = (targetY - h) * fall * 0.95 * headScale;
        dgz = 0.0022 * fall * headScale;
      }
    }
    blinkOffsets.push(g2b(0, dgy, dgz));
  }
  hGrid.push(row);
}
for (let i = 0; i < hRows; i++) {
  for (let j = 0; j < hCols; j++) {
    const a = hGrid[i][j], b = hGrid[i + 1][j], c = hGrid[i + 1][j + 1], d = hGrid[i][j + 1];
    headMb.addQuad(a.vIdx, b.vIdx, c.vIdx, d.vIdx, [a.u, a.v], [b.u, b.v], [c.u, c.v], [d.u, d.v]);
  }
}
for (const side of [-1, 1]) {
  const eRows = 5, eCols = 8, eGrid = [];
  for (let r = 0; r <= eRows; r++) {
    const rr = r / eRows, eRow = [];
    for (let c = 0; c <= eCols; c++) {
      const a = (c / eCols) * TAU;
      const up = Math.cos(a) * rr, rear = Math.sin(a) * rr;
      const e = rear * 0.017 * (up > 0 ? 1 : 1 - 0.4 * up * up);
      const y = -0.022 + up * 0.030;
      const bowl = Math.exp(-(((rear + 0.12) / 0.4) ** 2) - ((up + 0.12) / 0.36) ** 2);
      const lift = 0.004 * Math.exp(-(((rr - 0.85) / 0.14) ** 2)) - 0.005 * (1 - rr * rr);
      const bp = g2b(side * (0.070 + (e + 0.016) * 0.50 + lift * 0.75) * headScale, hCenterY + y * headScale, (-0.010 - e * 0.78) * headScale);
      const eu = clamp(0.5 + side * (0.34 + rear * 0.07), 0.02, 0.98);
      const ev = clamp(scanV(y), 0.02, 0.98);
      const eao = 1.0 - 0.28 * bowl;
      eRow.push({ vIdx: headMb.addV(bp[0], bp[1], bp[2], { bone_head: 1 }, 0, [eao, eao * 0.95, eao * 0.93, 1]), u: eu, v: ev });
      blinkOffsets.push([0, 0, 0]);
    }
    eGrid.push(eRow);
  }
  for (let r = 0; r < eRows; r++) {
    for (let c = 0; c < eCols; c++) {
      const a = eGrid[r][c], b = eGrid[r][c + 1], cc = eGrid[r + 1][c + 1], d = eGrid[r + 1][c];
      if (side > 0) headMb.addQuad(a.vIdx, b.vIdx, cc.vIdx, d.vIdx, [a.u, a.v], [b.u, b.v], [cc.u, cc.v], [d.u, d.v]);
      else headMb.addQuad(a.vIdx, d.vIdx, cc.vIdx, b.vIdx, [a.u, a.v], [d.u, d.v], [cc.u, cc.v], [b.u, b.v]);
    }
  }
}

const skinMat = makeMat('skin_mat', [1, 1, 1], 0.0, 0.56, skinMicroImg, null, 0.35);
{
  const nt = skinMat.node_tree;
  const texF = nt.nodes.new('ShaderNodeTexImage');
  texF.image = faceImg;
  nt.links.new(texF.outputs.get('Color'), nt.nodes.get('Principled BSDF').inputs.get('Base Color'));
}
const headObj = buildObjFromMB('head_sculpt', headMb, skinMat, true, true);
const hOrm = await bakeCleanAOORM(headObj, 256, 0.14, 0.64, 0.44, 0.68, spec.name + '_h');
{
  const nt = skinMat.node_tree;
  const to = nt.nodes.new('ShaderNodeTexImage');
  to.image = hOrm;
  const sep = nt.nodes.new('ShaderNodeSeparateColor');
  nt.links.new(to.outputs.get('Color'), sep.inputs.get('Color'));
  nt.links.new(sep.outputs.get('Green'), nt.nodes.get('Principled BSDF').inputs.get('Roughness'));
}
headObj.shape_key_add({ name: 'Basis', from_mix: false });
const skBlink = headObj.shape_key_add({ name: 'blink', from_mix: false });
skBlink.value = 0.0;
for (let i = 0; i < blinkOffsets.length; i++) {
  const b = headMb.verts[i], d = blinkOffsets[i];
  skBlink.data[i].co = [b[0] + d[0], b[1] + d[1], b[2] + d[2]];
}

// Separate glossy cornea eyes
const eyeMb = new MB();
for (const side of [-1, 1]) {
  const eRows = [];
  for (let r = 0; r <= 4; r++) {
    const rr = (r / 4) * 1.05, eRow = [];
    for (let s = 0; s <= 16; s++) {
      const a = (s / 16) * TAU;
      const dx = 0.0132 * rr * Math.sin(a);
      const h = -0.0002 + rr * Math.cos(a) * (Math.cos(a) > 0 ? 0.0056 : 0.0052);
      const cornea = 0.0010 * Math.max(0, 1 - (dx * dx + h * h) / 0.0064 ** 2);
      const ex = side * (EYE_X + dx);
      const ez = eyeSurf(dx, h) + cornea + 0.0002;
      const eu = clamp(0.5 + ex / fScale, 0.002, 0.998);
      const ev = clamp(scanV(h), 0.002, 0.998);
      const irisR = Math.hypot(dx, h);
      let k = 1 - 0.34 * smoothstep(h, 0.0010, 0.0054);
      k *= lerp(0.74, 1.0, smoothstep(irisR, 0.0042, 0.0060));
      k *= 1 - 0.34 * smoothstep(irisR, 0.0050, 0.0058) * (1 - smoothstep(irisR, 0.0058, 0.0066));
      const bp = g2b(ex * headScale, hCenterY + h * headScale, ez * headScale);
      eRow.push({ vIdx: eyeMb.addV(bp[0], bp[1], bp[2], { bone_head: 1 }, 0, [k, k, k, 1]), u: eu, v: ev });
    }
    eRows.push(eRow);
  }
  for (let r = 0; r < 4; r++) {
    for (let s = 0; s < 16; s++) {
      const a = eRows[r][s], b = eRows[r][s + 1], cc = eRows[r + 1][s + 1], d = eRows[r + 1][s];
      eyeMb.addQuad(a.vIdx, b.vIdx, cc.vIdx, d.vIdx, [a.u, a.v], [b.u, b.v], [cc.u, cc.v], [d.u, d.v]);
    }
  }
}
const eyeMat = makeMat('eye_cornea_mat', [1, 1, 1], 0.0, 0.06);
{
  const nt = eyeMat.node_tree;
  const tf = nt.nodes.new('ShaderNodeTexImage');
  tf.image = faceImg;
  nt.links.new(tf.outputs.get('Color'), nt.nodes.get('Principled BSDF').inputs.get('Base Color'));
}
const eyeObj = buildObjFromMB('eyes_cornea', eyeMb, eyeMat, true, true);
recalcNormals(eyeObj);

// ── 4. Sculpted Anatomical 5-Fingered Hands & Bare Feet (Berachos 9:5) ──
const limbsMb = new MB();
for (const side of [1, -1]) {
  const isLeft = side > 0;
  const bForeName = isLeft ? 'bone_forearm_l' : 'bone_forearm_r';
  const handW = () => ({ [bForeName]: 1 });
  const hx = side * wristX, hy = wristY + 0.012, hz = 0.012;
  const bFore = basisAlong(g2b(side * (wristX - elbowX), wristY - foreY, 0.014));
  addTubeLoft(limbsMb, [
    { c: g2b(hx, hy - 0.072 * headScale, hz + 0.004), basis: bFore, rx: 0.041 * headScale, rz: 0.018 * headScale, shade: 0.94 },
    { c: g2b(hx, hy - 0.040 * headScale, hz + 0.003), basis: bFore, rx: 0.040 * headScale, rz: 0.021 * headScale, shade: 0.98 },
    { c: g2b(hx, hy - 0.010 * headScale, hz + 0.001), basis: bFore, rx: 0.032 * headScale, rz: 0.021 * headScale, shade: 0.95 },
    { c: g2b(hx, hy + 0.016 * headScale, hz), basis: bFore, rx: 0.026 * headScale, rz: 0.020 * headScale, shade: 0.80 },
  ], 10, handW, { capStart: true, capEnd: true });
  for (const [xOff, fLen, fRad] of [[-side*0.024,0.070,0.0110],[-side*0.008,0.078,0.0116],[side*0.008,0.072,0.0108],[side*0.022,0.058,0.0094]]) {
    const fx = hx + xOff * headScale, ry = hy - 0.066 * headScale, l = fLen * headScale, r0 = fRad * headScale;
    addTubeLoft(limbsMb, [
      { c: g2b(fx, ry - l, hz + 0.018 * headScale), rx: r0 * 0.78, rz: r0 * 0.70, shade: 1.0 },
      { c: g2b(fx, ry - l * 0.65, hz + 0.012 * headScale), rx: r0 * 0.90, rz: r0 * 0.84, shade: 0.99 },
      { c: g2b(fx, ry - l * 0.32, hz + 0.007 * headScale), rx: r0 * 0.98, rz: r0 * 0.92, shade: 0.96 },
      { c: g2b(fx, ry, hz + 0.004 * headScale), rx: r0 * 1.04, rz: r0 * 0.98, shade: 0.84 },
    ], 6, handW, { capStart: true, capEnd: true });
  }
  const tx = hx - side * 0.032 * headScale, ty = hy - 0.026 * headScale, tr = 0.0106 * headScale;
  addTubeLoft(limbsMb, [
    { c: g2b(tx - side * 0.024 * headScale, ty - 0.054 * headScale, hz + 0.026 * headScale), rx: tr * 0.70, rz: tr * 0.64, shade: 1.0 },
    { c: g2b(tx - side * 0.016 * headScale, ty - 0.028 * headScale, hz + 0.016 * headScale), rx: tr * 0.92, rz: tr * 0.88, shade: 0.98 },
    { c: g2b(tx, ty, hz + 0.006 * headScale), rx: tr * 1.18, rz: tr * 1.06, shade: 0.86 },
  ], 6, handW, { capStart: true, capEnd: true });

  const bShin = isLeft ? 'bone_shin_l' : 'bone_shin_r';
  const bFoot = isLeft ? 'bone_foot_l' : 'bone_foot_r';
  const footW = () => ({ [bFoot]: 1 });
  const ankleW = (_bx, _by, bz) => {
    const wf = smoothstep(bz, ankleY + 0.04, ankleY - 0.03);
    return { [bShin]: 1 - wf, [bFoot]: wf };
  };
  const fx = side * hipX;
  addTubeLoft(limbsMb, [
    { c: g2b(fx, 0.036, -0.016), rx: 0.036 * wScale, rz: 0.044 * wScale, shade: 0.90 },
    { c: g2b(fx, 0.072, -0.012), rx: 0.042 * wScale, rz: 0.042 * wScale, shade: 0.98 },
    { c: g2b(fx, 0.132, -0.010), rx: 0.039 * wScale, rz: 0.043 * wScale, shade: 0.88 },
    { c: g2b(fx, legLen * 0.25, -0.006), rx: 0.048 * wScale, rz: 0.052 * wScale, shade: 0.72 },
  ], 10, ankleW, { capStart: true, capEnd: true });
  const bFootAxis = basisAlong(g2b(0, 0, 1));
  addTubeLoft(limbsMb, [
    { c: g2b(fx, 0.028, -0.055 * headScale), basis: bFootAxis, rx: 0.028 * wScale, rz: 0.028 * wScale, shade: 0.88 },
    { c: g2b(fx, 0.034, -0.022 * headScale), basis: bFootAxis, rx: 0.034 * wScale, rz: 0.034 * wScale, shade: 0.96 },
    { c: g2b(fx, 0.038, 0.025 * headScale), basis: bFootAxis, rx: 0.036 * wScale, rz: 0.036 * wScale, shade: 1.0 },
    { c: g2b(fx, 0.028, 0.072 * headScale), basis: bFootAxis, rx: 0.044 * wScale, rz: 0.026 * wScale, shade: 0.98 },
    { c: g2b(fx, 0.020, 0.106 * headScale), basis: bFootAxis, rx: 0.045 * wScale, rz: 0.018 * wScale, shade: 0.90 },
  ], 10, footW, { capStart: true, capEnd: true });
  for (const [xOff, tLen, tRad] of [[-side*0.027,0.044,0.0115],[-side*0.008,0.041,0.0086],[side*0.009,0.035,0.0079],[side*0.023,0.029,0.0071],[side*0.036,0.023,0.0062]]) {
    const tx0 = fx + xOff * wScale, bz0 = 0.098 * headScale, l = tLen * headScale, r0 = tRad * headScale;
    addTubeLoft(limbsMb, [
      { c: g2b(tx0, r0 + 0.002, bz0), basis: bFootAxis, rx: r0 * 1.05, rz: r0 * 0.96, shade: 0.84 },
      { c: g2b(tx0, r0 * 0.95 + 0.002, bz0 + l * 0.62), basis: bFootAxis, rx: r0 * 0.94, rz: r0 * 0.88, shade: 0.98 },
      { c: g2b(tx0, r0 * 0.82 + 0.002, bz0 + l), basis: bFootAxis, rx: r0 * 0.72, rz: r0 * 0.68, shade: 1.0 },
    ], 6, footW, { capStart: true, capEnd: true });
  }
}
const limbsMat = makeMat('skin_limbs_mat', [1, 1, 1], 0.0, 0.56, skinMicroImg, null, 0.35);
const limbsObj = buildObjFromMB('hands_feet_skin', limbsMb, limbsMat, true, true);
recalcNormals(limbsObj);

// ── 5. Exact 15-Bone Armature (identity rest quaternions!) + Sockets ──
const armData = D.armatures.new('rig_root');
const armObj = D.objects.new('rig_root', armData);
C.scene.collection.objects.link(armObj);
selectOnly([armObj]);
bpy.ops.object.mode_set({ mode: 'EDIT' });
const ebMap = {};
for (const [bName, parentName, gPos] of boneDefs) {
  const b = armData.edit_bones.new(bName);
  const hp = g2b(gPos[0], gPos[1], gPos[2]);
  b.head = hp;
  b.tail = [hp[0], hp[1], hp[2] + 0.08];
  b.roll = 0;
  if (parentName) b.parent = ebMap[parentName];
  ebMap[bName] = b;
}
bpy.ops.object.mode_set({ mode: 'OBJECT' });

// Sockets store their exact bone-relative offsets; a tiny post-export GLB patch clears bone-tail rotation to exact identity!
const addSocketWorld = (sName, parentBone, worldGltfPos) => {
  const e = D.objects.new(sName, null);
  C.scene.collection.objects.link(e);
  const wp = g2b(worldGltfPos[0], worldGltfPos[1], worldGltfPos[2]);
  e.parent = armObj;
  e.parent_type = 'BONE';
  e.parent_bone = parentBone;
  C.view_layer.update();
  const m = D.objects.get('rig_root').pose.bones.get(parentBone).matrix.copy();
  e.matrix_world = [[1,0,0,wp[0]],[0,1,0,wp[1]],[0,0,1,wp[2]],[0,0,0,1]];
  return e;
};
const sHead = addSocketWorld('socket_headwear', 'bone_head', [0, headY + 0.076 * headScale, 0]);
const sBeard = addSocketWorld('socket_beard', 'bone_head', [0, headY + 0.076 * headScale, 0]);
const sHandR = addSocketWorld('socket_hand_r', 'bone_forearm_r', [-wristX, wristY - 0.02, 0.055]);

const skinMeshes = [torsoObj, trimObj, headObj, eyeObj, limbsObj];
if (shirtObj) skinMeshes.push(shirtObj);
for (const mObj of skinMeshes) {
  const am = mObj.modifiers.new('Armature', { type: 'ARMATURE' });
  am.object = armObj;
  mObj.parent = armObj;
}

const lintRes = await ba.scene.lint({ rig: true, rig_max_influences: 4, objects: ['body_garment', 'head_sculpt', 'hands_feet_skin'] });
selectOnly([armObj, ...skinMeshes, sHead, sBeard, sHandR]);
C.view_layer.objects.active = armObj;
bpy.ops.export_scene.gltf({
  filepath: outDir + '/' + spec.name + '.glb',
  export_format: 'GLB',
  use_selection: true,
  export_yup: true,
  export_apply: false,
  export_skins: true,
  export_morph: true,
  export_normals: true,
  export_texcoords: true,
  export_attributes: true,
  export_vertex_color: 'MATERIAL',
  export_materials: 'EXPORT',
  export_image_format: 'AUTO',
});
return {
  name: spec.name,
  tris: skinMeshes.reduce((s, o) => s + o.data.polygons.length, 0),
  rigWarnings: (lintRes?.issues ?? []).length,
};
`;
}

function makeHeadwearAuthorJs() {
  return /* js */ `
const outDir = ${JSON.stringify(TMP_DIR)};
const results = {};

async function finishHat(name, objs) {
  const main = objs[0];
  if (objs.length > 1) {
    selectOnly(objs);
    C.view_layer.objects.active = main;
    bpy.ops.object.join();
  }
  main.name = name;
  main.data.name = name;
  selectOnly([main]);
  const r = await ba.export.glb({ path: outDir + '/' + name + '.glb', objects: [main.name] });
  results[name] = { bytes: r.bytes, tris: r.triangles };
}

// 1. headwear_borsalino_sculpt (smooth pinched fedora + curved snap brim + grosgrain ribbon & side bow)
clearScene();
setupCyclesCpu();
{
  const feltNorm = D.images.load(outDir + '/woven-cloth-detail-normal.png', { check_existing: false });
  feltNorm.colorspace_settings.name = 'Non-Color';
  const mb = new MB();
  const brimPts = [
    [0.162, 0.044], [0.150, 0.032], [0.126, 0.026], [0.098, 0.030],
    [0.092, 0.036], [0.091, 0.096], [0.084, 0.122], [0.064, 0.136],
    [0.032, 0.130], [0.004, 0.124],
  ];
  const segs = 36, rows = [];
  for (let i = 0; i < brimPts.length; i++) {
    const [r, gy] = brimPts[i], row = [];
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * TAU;
      let gx = Math.cos(a) * r * 0.95, gz = Math.sin(a) * r * 1.10, y = gy;
      if (i <= 2) y += -0.011 * Math.sin(a) + 0.004 * Math.cos(a * 2);
      if (i >= 6 && gz > 0.01) {
        const k = clamp((gy - 0.08) / 0.055) * clamp((gz - 0.01) / 0.08);
        gx *= 1 - 0.22 * k;
      }
      if (i >= 7) y -= Math.exp(-((gx / 0.028) ** 2)) * 0.014;
      const bp = g2b(gx, y, gz);
      row.push({ vIdx: mb.addV(bp[0], bp[1], bp[2]), u: (j / segs) * 2.5, v: i / (brimPts.length - 1) });
    }
    rows.push(row);
  }
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j];
      mb.addQuad(a.vIdx, d.vIdx, c.vIdx, b.vIdx, [a.u, a.v], [d.u, d.v], [c.u, c.v], [b.u, b.v]);
    }
  }
  const feltMat = makeMat('hat_mat', [0.08, 0.085, 0.105], 0.0, 0.90, feltNorm, null, 0.45);
  const hatObj = buildObjFromMB('borsalino_crown', mb, feltMat, true, false);
  const sol = hatObj.modifiers.new('Solidify', { type: 'SOLIDIFY' });
  sol.thickness = 0.0045;
  sol.use_rim = true;
  selectOnly([hatObj]);
  bpy.ops.object.modifier_apply({ modifier: 'Solidify' });
  recalcNormals(hatObj);

  const rMb = new MB();
  addTubeLoft(rMb, [
    { c: g2b(0, 0.036, 0), rx: 0.091, rz: 0.105 },
    { c: g2b(0, 0.059, 0), rx: 0.090, rz: 0.104 },
  ], 32);
  for (const s of [-1, 1]) {
    const bp = g2b(0.091, 0.047, s * 0.014);
    addBoxPanel(rMb, [
      [bp[0], bp[1] - 0.011, bp[2] - 0.007], [bp[0] + 0.008, bp[1] - 0.011, bp[2] - 0.007],
      [bp[0] + 0.008, bp[1] + 0.011, bp[2] - 0.007], [bp[0], bp[1] + 0.011, bp[2] - 0.007],
      [bp[0], bp[1] - 0.011, bp[2] + 0.007], [bp[0] + 0.008, bp[1] - 0.011, bp[2] + 0.007],
      [bp[0] + 0.008, bp[1] + 0.011, bp[2] + 0.007], [bp[0], bp[1] + 0.011, bp[2] + 0.007],
    ], null, 0.3, 0.3, 1.0);
  }
  const ribMat = makeMat('band_mat', [0.03, 0.032, 0.04], 0.0, 0.36);
  const ribObj = buildObjFromMB('borsalino_band', rMb, ribMat, true, false);
  recalcNormals(ribObj);
  await finishHat('headwear_borsalino_sculpt', [hatObj, ribObj]);
}

// 2. headwear_shtreimel_sculpt (smooth continuous lush scalloped plush fur crown + velvet cap + peyos!)
clearScene();
setupCyclesCpu();
{
  const furNorm = D.images.load(outDir + '/woven-cloth-detail-normal.png', { check_existing: false });
  furNorm.colorspace_settings.name = 'Non-Color';
  const mb = new MB();
  // Lush continuous multi-ring crown sculpted with organic 16-lobe plush fur scallop — ZERO black gaps!
  addTubeLoft(mb, [
    { c: g2b(0, 0.032, 0), rx: 0.094, rz: 0.100, foldAmp: 0.018, foldFreq: 16 },
    { c: g2b(0, 0.044, 0), rx: 0.146, rz: 0.154, foldAmp: 0.055, foldFreq: 16, phase: 0.1 },
    { c: g2b(0, 0.070, 0), rx: 0.166, rz: 0.174, foldAmp: 0.072, foldFreq: 16, phase: 0.2 },
    { c: g2b(0, 0.098, 0), rx: 0.168, rz: 0.176, foldAmp: 0.076, foldFreq: 16, phase: 0.3 },
    { c: g2b(0, 0.126, 0), rx: 0.160, rz: 0.168, foldAmp: 0.064, foldFreq: 16, phase: 0.2 },
    { c: g2b(0, 0.146, 0), rx: 0.136, rz: 0.144, foldAmp: 0.036, foldFreq: 16, phase: 0.1 },
    { c: g2b(0, 0.152, 0), rx: 0.112, rz: 0.118, foldAmp: 0.012, foldFreq: 12 },
  ], 48, null, { capEnd: true });
  const furMat = makeMat('fur_mat', [0.36, 0.22, 0.14], 0.0, 0.94, furNorm, null, 0.85);
  const furObj = buildObjFromMB('shtreimel_fur', mb, furMat, true, false);
  recalcNormals(furObj);

  const cMb = new MB();
  addTubeLoft(cMb, [
    { c: g2b(0, 0.138, 0), rx: 0.116, rz: 0.122 },
    { c: g2b(0, 0.158, 0), rx: 0.104, rz: 0.110 },
  ], 24, null, { capEnd: true });
  const capMat = makeMat('cap_mat', [0.055, 0.055, 0.07], 0.0, 0.88);
  const capObj = buildObjFromMB('shtreimel_cap', cMb, capMat, true, false);
  recalcNormals(capObj);

  const pMb = new MB();
  for (const s of [-1, 1]) {
    const pPts = [];
    for (let k = 0; k <= 7; k++) {
      const t = k / 7;
      pPts.push({
        c: g2b(s * (0.084 + 0.005 * Math.sin(t * TAU * 1.5)), 0.028 - t * 0.105, 0.022 + 0.006 * Math.cos(t * TAU * 1.5)),
        rx: lerp(0.0085, 0.0052, t), rz: lerp(0.0085, 0.0052, t),
      });
    }
    addTubeLoft(pMb, pPts, 8, null, { capStart: true, capEnd: true });
  }
  const peyosMat = makeMat('peyos_mat', [0.16, 0.10, 0.07], 0.0, 0.86);
  const peyosObj = buildObjFromMB('shtreimel_peyos', pMb, peyosMat, true, false);
  recalcNormals(peyosObj);
  await finishHat('headwear_shtreimel_sculpt', [furObj, capObj, peyosObj]);
}

// 3. headwear_turban_sculpt (smooth 5-band spiraled linen Migba'as / turban)
clearScene();
setupCyclesCpu();
{
  const linNorm = D.images.load(outDir + '/woven-cloth-detail-normal.png', { check_existing: false });
  linNorm.colorspace_settings.name = 'Non-Color';
  const mb = new MB();
  for (let w = 0; w < 5; w++) {
    const t = w / 4, baseY = 0.036 + w * 0.026;
    const r = lerp(0.098, 0.072, t * 0.72) + Math.sin(t * Math.PI) * 0.024;
    const tilt = (w % 2 === 0 ? 1 : -1) * 0.008;
    addTubeLoft(mb, [
      { c: g2b(tilt * 0.4, baseY - 0.015, -0.006), rx: r * 0.94, rz: r * 1.02, foldAmp: 0.024, foldFreq: 9, phase: w * 1.1 },
      { c: g2b(tilt * 0.6, baseY, -0.004), rx: r * 1.04, rz: r * 1.12, foldAmp: 0.030, foldFreq: 9, phase: w * 1.25 },
      { c: g2b(tilt * 0.4, baseY + 0.018, -0.004), rx: r * 0.96, rz: r * 1.04, foldAmp: 0.022, foldFreq: 9, phase: w * 1.4 },
    ], 28, null, { capStart: w === 0, capEnd: w === 4 });
  }
  addTubeLoft(mb, [
    { c: g2b(0, 0.146, -0.006), rx: 0.068, rz: 0.072 },
    { c: g2b(0, 0.172, -0.006), rx: 0.036, rz: 0.038 },
  ], 20, null, { capEnd: true });
  const tMat = makeMat('turban_mat', [0.88, 0.84, 0.76], 0.0, 0.88, linNorm, null, 0.55);
  const tObj = buildObjFromMB('turban_wrap', mb, tMat, true, false);
  recalcNormals(tObj);
  await finishHat('headwear_turban_sculpt', [tObj]);
}

// 4. headwear_tichel_sculpt (smooth fitted modest headscarf + twisted crown band + pleated rear drape)
clearScene();
setupCyclesCpu();
{
  const linNorm = D.images.load(outDir + '/woven-cloth-detail-normal.png', { check_existing: false });
  linNorm.colorspace_settings.name = 'Non-Color';
  const mb = new MB();
  addTubeLoft(mb, [
    { c: g2b(0, 0.024, -0.012), rx: 0.092, rz: 0.104, foldAmp: 0.012, foldFreq: 8 },
    { c: g2b(0, 0.056, -0.014), rx: 0.098, rz: 0.112, foldAmp: 0.018, foldFreq: 8, phase: 0.3 },
    { c: g2b(0, 0.088, -0.016), rx: 0.094, rz: 0.106, foldAmp: 0.018, foldFreq: 8, phase: 0.6 },
    { c: g2b(0, 0.116, -0.016), rx: 0.078, rz: 0.088, foldAmp: 0.014, foldFreq: 7, phase: 0.9 },
    { c: g2b(0, 0.136, -0.018), rx: 0.046, rz: 0.052, foldAmp: 0.008, foldFreq: 6, phase: 1.2 },
  ], 32, null, { capEnd: true });
  addTubeLoft(mb, [
    { c: g2b(0, -0.145, -0.082), rx: 0.090, rz: 0.036, foldAmp: 0.075, foldFreq: 8, phase: 0.2 },
    { c: g2b(0, -0.072, -0.086), rx: 0.086, rz: 0.042, foldAmp: 0.055, foldFreq: 8, phase: 0.5 },
    { c: g2b(0, 0.008, -0.078), rx: 0.082, rz: 0.048, foldAmp: 0.038, foldFreq: 7, phase: 0.8 },
    { c: g2b(0, 0.064, -0.056), rx: 0.080, rz: 0.050, foldAmp: 0.018, foldFreq: 6, phase: 1.1 },
  ], 22, null, { capStart: true, capEnd: true });
  addTubeLoft(mb, [
    { c: g2b(0, 0.040, 0.003), rx: 0.096, rz: 0.106, foldAmp: 0.036, foldFreq: 11, phase: 1.5 },
    { c: g2b(0, 0.068, 0.001), rx: 0.099, rz: 0.108, foldAmp: 0.036, foldFreq: 11, phase: 2.1 },
  ], 28);
  const mat = makeMat('tichel_mat', [0.22, 0.34, 0.50], 0.0, 0.86, linNorm, null, 0.45);
  const obj = buildObjFromMB('tichel_wrap', mb, mat, true, false);
  recalcNormals(obj);
  await finishHat('headwear_tichel_sculpt', [obj]);
}

return results;
`;
}

/**
 * Strip bone-tail rotation from `socket_headwear`, `socket_beard`, and `socket_hand_r` directly in the
 * GLB JSON chunk so every socket attaches with exact identity rest rotation [0,0,0,1] in Three.js.
 */
async function normalizeGlbSockets(glbPath, spec) {
  const buf = await fs.readFile(glbPath);
  const jsonLen = buf.readUInt32LE(12);
  const jsonType = buf.readUInt32LE(16);
  if (jsonType !== 0x4e4f534a) throw new Error(`Invalid GLB JSON chunk in ${glbPath}`);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const armY = spec.chestY + 0.16 * spec.hScale;
  const foreY = armY - Math.cos(spec.armSpread) * spec.upperArmLen;
  const elbowX = spec.shoulderX + Math.sin(spec.armSpread) * spec.upperArmLen;
  const wristX = elbowX + Math.sin(spec.armSpread * 0.50) * spec.foreArmLen;
  const wristY = foreY - Math.cos(spec.armSpread * 0.50) * spec.foreArmLen;
  let changed = false;
  for (const n of gltf.nodes ?? []) {
    if (n.name === 'socket_headwear' || n.name === 'socket_beard') {
      delete n.rotation;
      delete n.scale;
      n.translation = [0, +(0.076 * spec.headScale).toFixed(5), 0];
      changed = true;
    } else if (n.name === 'socket_hand_r') {
      delete n.rotation;
      delete n.scale;
      n.translation = [+(-(wristX - elbowX)).toFixed(5), +((wristY - foreY) - 0.02).toFixed(5), 0.059];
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

function makeQaRenderJs(specs) {
  return /* js */ `
clearScene();
C.scene.render.engine = 'CYCLES';
C.scene.cycles.device = 'CPU';
C.scene.cycles.samples = 16;
C.scene.cycles.use_denoising = false;
C.scene.view_settings.view_transform = 'AgX';
const world = D.worlds.new('QaWorld');
world.use_nodes = true;
world.node_tree.nodes.get('Background').inputs.get('Color').default_value = [0.68, 0.74, 0.84, 1.0];
world.node_tree.nodes.get('Background').inputs.get('Strength').default_value = 0.85;
C.scene.world = world;
const sunData = D.lights.new('QaSun', { type: 'SUN' });
sunData.energy = 3.2;
sunData.color = [1.0, 0.92, 0.80];
const sun = D.objects.new('QaSun', sunData);
sun.rotation_euler = [0.75, 0.25, -0.55];
C.scene.collection.objects.link(sun);

const outDir = ${JSON.stringify(TMP_DIR)};
const specs = ${JSON.stringify(specs)};
const views = [];
for (let i = 0; i < specs.length; i++) {
  const sp = specs[i];
  const xOff = (i - (specs.length - 1) / 2) * 1.4;
  const before = new Set(Array.from(D.objects));
  bpy.ops.import_scene.gltf({ filepath: outDir + '/' + sp.name + '.glb' });
  for (const o of Array.from(D.objects)) {
    if (!before.has(o)) {
      if (!o.parent) o.location = [o.location[0] + xOff, o.location[1], o.location[2]];
      if (o.type === 'MESH' && o.name.startsWith('body_garment')) {
        for (const m of o.data.materials) {
          if (m && m.name.startsWith('garment_mat')) {
            const nt = m.node_tree;
            const bsdf = nt.nodes.get('Principled BSDF');
            for (const l of Array.from(nt.links)) if (l.to_socket === bsdf.inputs.get('Base Color')) nt.links.remove(l);
            bsdf.inputs.get('Base Color').default_value = sp.previewDye;
          }
        }
      }
      if (o.type === 'MESH' && o.name.startsWith('garment_trim')) {
        for (const m of o.data.materials) {
          if (m && m.name.startsWith('trim_mat')) {
            const nt = m.node_tree;
            const bsdf = nt.nodes.get('Principled BSDF');
            for (const l of Array.from(nt.links)) if (l.to_socket === bsdf.inputs.get('Base Color')) nt.links.remove(l);
            bsdf.inputs.get('Base Color').default_value = sp.kind === 'suit' || sp.kind === 'kapote' ? [0.10, 0.11, 0.15, 1] : [0.55, 0.36, 0.22, 1];
          }
        }
      }
    }
  }
  views.push({
    label: sp.name.replace('human_', '').replace('_sculpt', ''),
    location: [xOff + 0.55, -2.55, 1.12],
    target: [xOff, 0.0, 0.88],
    lens: 48,
  });
}
await ba.render.contact_sheet({
  path: outDir + '/humans-sheet.png',
  preset: 'scene',
  tile_width: 400,
  tile_height: 480,
  views,
});

clearScene();
C.scene.render.engine = 'CYCLES';
C.scene.cycles.device = 'CPU';
C.scene.cycles.samples = 16;
C.scene.cycles.use_denoising = false;
C.scene.view_settings.view_transform = 'AgX';
C.scene.world = world;
const sunData2 = D.lights.new('QaSun2', { type: 'SUN' });
sunData2.energy = 3.2;
sunData2.color = [1.0, 0.92, 0.80];
const sun2 = D.objects.new('QaSun2', sunData2);
sun2.rotation_euler = [0.75, 0.25, -0.55];
C.scene.collection.objects.link(sun2);
const hNames = ${JSON.stringify(HEADWEAR_LIST)};
const hViews = [];
for (let i = 0; i < hNames.length; i++) {
  const xOff = (i - 1.5) * 0.7;
  const before = new Set(Array.from(D.objects));
  bpy.ops.import_scene.gltf({ filepath: outDir + '/' + hNames[i] + '.glb' });
  for (const o of Array.from(D.objects)) {
    if (!before.has(o) && !o.parent) o.location = [o.location[0] + xOff, o.location[1], o.location[2]];
  }
  hViews.push({
    label: hNames[i].replace('headwear_', '').replace('_sculpt', ''),
    location: [xOff + 0.25, -0.55, 0.14],
    target: [xOff, 0.0, 0.06],
    lens: 50,
  });
}
await ba.render.contact_sheet({
  path: outDir + '/headwear-sheet.png',
  preset: 'scene',
  tile_width: 420,
  tile_height: 360,
  views: hViews,
});
return { ok: true };
`;
}

async function prepareTextures() {
  await Promise.all([
    sharp(path.join(TEX_DIR, 'woven-cloth-detail-normal.webp')).resize(256, 256).png().toFile(path.join(TMP_DIR, 'woven-cloth-detail-normal.png')),
    sharp(path.join(TEX_DIR, 'skin-micro-detail-normal.webp')).resize(256, 256).png().toFile(path.join(TMP_DIR, 'skin-micro-detail-normal.png')),
    sharp(path.join(TEX_DIR, 'tashbetz-linen.webp')).resize(256, 256, { fit: 'cover' }).greyscale().linear(0.28, 184).png().toFile(path.join(TMP_DIR, 'linen_albedo.png')),
  ]);
  for (const spec of ARCHETYPES) {
    let ch = sharp(path.join(TEX_DIR, spec.faceFile)).resize(1024, 1024, { fit: 'cover' });
    if (spec.childTint) ch = ch.modulate({ brightness: 1.05, saturation: 0.94 });
    await ch.png().toFile(path.join(TMP_DIR, `${spec.name}_face.png`));
  }
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(QA_DIR, { recursive: true });
  await fs.mkdir(TMP_DIR, { recursive: true });
  await prepareTextures();

  const helpers = makeSharedHelpersJs();
    const runHumans = opts.only === 'qa' ? [] : (opts.only ? ARCHETYPES.filter((a) => a.name === opts.only) : ARCHETYPES);
    const runHeadwear = opts.only === 'qa' ? false : (!opts.only || opts.only === 'headwear' || HEADWEAR_LIST.includes(opts.only));

  try {
    runBa(['session.reset']);
    for (const spec of runHumans) {
      const sPath = path.join(TMP_DIR, `build_${spec.name}.js`);
      await fs.writeFile(sPath, `${helpers}\n${makeHumanAuthorJs(spec)}`, 'utf8');
      const res = runBa(['script.run', '--root', TMP_DIR, '--path', sPath, '--timeout_ms', '300000']);
      const outPath = path.join(OUT_DIR, `${spec.name}.glb`);
      await fs.copyFile(path.join(TMP_DIR, `${spec.name}.glb`), outPath);
      await normalizeGlbSockets(outPath, spec);
      const st = await fs.stat(outPath);
      console.log(`Authored ${spec.name}.glb: ${(st.size / 1000).toFixed(1)} kB`, JSON.stringify(res.result));
    }

    if (runHeadwear) {
      const sPath = path.join(TMP_DIR, 'build_headwear.js');
      await fs.writeFile(sPath, `${helpers}\n${makeHeadwearAuthorJs()}`, 'utf8');
      const res = runBa(['script.run', '--root', TMP_DIR, '--path', sPath, '--timeout_ms', '300000']);
      for (const hName of HEADWEAR_LIST) {
        await fs.copyFile(path.join(TMP_DIR, `${hName}.glb`), path.join(OUT_DIR, `${hName}.glb`));
      }
      console.log('Authored headwear:', JSON.stringify(res.result));
    }

    if (!opts.only) {
      const qaPath = path.join(TMP_DIR, 'render_qa.js');
      await fs.writeFile(qaPath, `${helpers}\n${makeQaRenderJs(ARCHETYPES)}`, 'utf8');
      runBa(['script.run', '--root', TMP_DIR, '--path', qaPath, '--timeout_ms', '300000']);
      await fs.copyFile(path.join(TMP_DIR, 'humans-sheet.png'), path.join(QA_DIR, 'humans-sheet.png'));
      await fs.copyFile(path.join(TMP_DIR, 'headwear-sheet.png'), path.join(QA_DIR, 'headwear-sheet.png'));
      console.log(`QA contact sheets saved to ${QA_DIR}`);
    }
  } finally {
    try {
      execFileSync(BA_BIN, ['--session', SESSION, 'session.shutdown'], { env: BA_ENV, stdio: 'ignore' });
    } catch {
      // session already stopped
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
