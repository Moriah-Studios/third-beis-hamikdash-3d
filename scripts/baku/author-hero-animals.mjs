#!/usr/bin/env node
/**
 * Author 4 AAA textured Korbanos animal masters via Vite SSR anatomical base + headless Blender 5.3 CPU Cycles
 * (strictly `scene.cycles.device = 'CPU'`, clean `session.shutdown` on exit, organic names only):
 *   - assets-src/models/korban_lamb_sculpt.glb  (Keves: sculptBeast anatomy + 1024px baked curly wool PBR)
 *   - assets-src/models/korban_bull_sculpt.glb  (Par: sculptBeast anatomy + 1024px baked brushed hide PBR)
 *   - assets-src/models/korban_goat_sculpt.glb  (Sa'ir: sculptBeast anatomy + 1024px baked coarse hair PBR)
 *   - assets-src/models/korban_dove_sculpt.glb  (Tor/Ben Yonah: continuous Blender sculpt, attached beak, layered wings, fan tail, 4 splayed toes + baked plumage PBR)
 *
 * Usage:
 *   node scripts/baku/author-hero-animals.mjs [--skip-qa]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Document, NodeIO } from '@gltf-transform/core';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_DIR = path.join(ROOT, 'assets-src/models');
/** Scratch folder of this run. `run()` makes it and removes it. */
let TMP_DIR = '';
const QA_DIR = path.join(os.tmpdir(), 'baku-animals-qa');
const SESSION = 'author-animals';
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync('/home/ml/.local/bin/ba') ? '/home/ml/.local/bin/ba' : 'ba');
const BA_ENV = { ...process.env, BAKU_RUNTIME_DIR: process.env.BAKU_RUNTIME_DIR || '/tmp/baku' };

const { values: opts } = parseArgs({
  options: { 'skip-qa': { type: 'boolean', default: false } },
  strict: false,
});

function runBa(args, timeoutMs = 420000) {
  return execFileSync(BA_BIN, ['--session', SESSION, ...args], {
    env: BA_ENV,
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
  }).trim();
}

async function writeBaseBeastGlb(kind, hideGeo, hornGeo, outPath) {
  const doc = new Document();
  const buf = doc.createBuffer();
  const scene = doc.createScene(kind);

  const addMesh = (meshName, geo) => {
    const pos = geo.getAttribute('position');
    const nrm = geo.getAttribute('normal');
    const col = geo.getAttribute('color');
    const idx = geo.getIndex();

    const posArr = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      posArr[i * 3] = pos.getX(i);
      posArr[i * 3 + 1] = pos.getY(i);
      posArr[i * 3 + 2] = pos.getZ(i);
    }
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', doc.createAccessor(`${meshName}_pos`).setType('VEC3').setArray(posArr).setBuffer(buf));

    if (nrm) {
      const nrmArr = new Float32Array(nrm.count * 3);
      for (let i = 0; i < nrm.count; i++) {
        nrmArr[i * 3] = nrm.getX(i);
        nrmArr[i * 3 + 1] = nrm.getY(i);
        nrmArr[i * 3 + 2] = nrm.getZ(i);
      }
      prim.setAttribute('NORMAL', doc.createAccessor(`${meshName}_nrm`).setType('VEC3').setArray(nrmArr).setBuffer(buf));
    }
    if (col) {
      const colArr = new Float32Array(col.count * 3);
      for (let i = 0; i < col.count; i++) {
        colArr[i * 3] = Math.max(0, Math.min(1, col.getX(i)));
        colArr[i * 3 + 1] = Math.max(0, Math.min(1, col.getY(i)));
        colArr[i * 3 + 2] = Math.max(0, Math.min(1, col.getZ(i)));
      }
      prim.setAttribute('COLOR_0', doc.createAccessor(`${meshName}_col`).setType('VEC3').setArray(colArr).setBuffer(buf));
    }
    if (idx) {
      const raw = idx.array;
      const idxArr = pos.count > 65535 ? new Uint32Array(raw) : new Uint16Array(raw);
      prim.setIndices(doc.createAccessor(`${meshName}_idx`).setType('SCALAR').setArray(idxArr).setBuffer(buf));
    }
    const mesh = doc.createMesh(meshName).addPrimitive(prim);
    scene.addChild(doc.createNode(meshName).setMesh(mesh));
  };

  addMesh(`${kind}_coat`, hideGeo);
  addMesh(`${kind}_horns_hooves`, hornGeo);

  const io = new NodeIO();
  await io.write(outPath, doc);
}

async function exportAnatomicalBases() {
  const vite = await createServer({
    root: ROOT,
    configFile: path.join(ROOT, 'vite.config.ts'),
    server: { middlewareMode: true, watch: { ignored: () => true } },
    appType: 'custom',
    logLevel: 'error',
  });
  try {
    const mod = await vite.ssrLoadModule('/src/builders/avodahSequences.ts');
    for (const kind of ['lamb', 'bull', 'goat']) {
      const { hide, horn } = mod.buildBeastGeometryForBake(kind);
      const outPath = path.join(TMP_DIR, `base_${kind}.glb`);
      await writeBaseBeastGlb(kind, hide, horn, outPath);
      const hTris = (hide.index ? hide.index.count : hide.getAttribute('position').count) / 3;
      const kTris = (horn.index ? horn.index.count : horn.getAttribute('position').count) / 3;
      console.log(`   Exported base_${kind}.glb: hide=${hTris} tris, horn=${kTris} tris`);
      hide.dispose();
      horn.dispose();
    }
  } finally {
    await vite.close();
  }
}

function makeBlenderScript() {
  return /* js */ `
const outDir = ${JSON.stringify(TMP_DIR)};
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

function clearScene() {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  for (const m of Array.from(D.meshes)) if (m.users === 0) D.meshes.remove(m);
  for (const mat of Array.from(D.materials)) if (mat.users === 0) D.materials.remove(mat);
  for (const img of Array.from(D.images)) if (img.users === 0) D.images.remove(img);
}

function selectOnly(objs) {
  bpy.ops.object.select_all({ action: 'DESELECT' });
  for (const o of objs) o.select_set(true);
  if (objs.length) C.view_layer.objects.active = objs[0];
}

function setupBakeEngine(samples) {
  C.scene.render.engine = 'CYCLES';
  C.scene.cycles.device = 'CPU';
  C.scene.cycles.samples = samples;
  C.scene.cycles.use_denoising = false;
  C.scene.cycles.use_adaptive_sampling = false;
  C.scene.render.bake.margin = 10;
  C.scene.render.bake.margin_type = 'EXTEND';
  C.scene.render.bake.use_clear = true;
  C.scene.render.bake.normal_space = 'TANGENT';
  C.scene.render.bake.normal_r = 'POS_X';
  C.scene.render.bake.normal_g = 'POS_Y';
  C.scene.render.bake.normal_b = 'POS_Z';
  C.scene.render.bake.use_pass_direct = false;
  C.scene.render.bake.use_pass_indirect = false;
  C.scene.render.bake.use_pass_color = true;
}

function recalcOutward(obj) {
  selectOnly([obj]);
  bpy.ops.object.mode_set({ mode: 'EDIT' });
  bpy.ops.mesh.select_all({ action: 'SELECT' });
  bpy.ops.mesh.normals_make_consistent({ inside: false });
  bpy.ops.object.mode_set({ mode: 'OBJECT' });
}

function smartUnwrap(obj, margin = 0.015) {
  selectOnly([obj]);
  if (obj.data.uv_layers.length === 0) obj.data.uv_layers.new({ name: 'UVMap' });
  bpy.ops.object.mode_set({ mode: 'EDIT' });
  bpy.ops.mesh.select_all({ action: 'SELECT' });
  bpy.ops.uv.smart_project({ angle_limit: 1.15, island_margin: margin, scale_to_bounds: false });
  bpy.ops.object.mode_set({ mode: 'OBJECT' });
}

function makeTargetImg(name, res, srgb) {
  const img = D.images.new(name, { width: res, height: res, alpha: false, float_buffer: false });
  img.colorspace_settings.name = srgb ? 'sRGB' : 'Non-Color';
  return img;
}

function attachActiveBakeNode(mat, img) {
  const nt = mat.node_tree;
  let n = nt.nodes.get('__bake_target__');
  if (!n) {
    n = nt.nodes.new('ShaderNodeTexImage');
    n.name = '__bake_target__';
  }
  n.image = img;
  for (const node of Array.from(nt.nodes)) node.select = false;
  n.select = true;
  nt.nodes.active = n;
  return n;
}

async function bakePbrAndRebind(obj, prefix, res, buildProcMat, metallic = 0.0, normalStrength = 0.85, removeVcol = true) {
  const procMat = buildProcMat();
  obj.data.materials.clear();
  obj.data.materials.append(procMat);

  const imgAlb = makeTargetImg(prefix + '_alb', res, true);
  const imgNrm = makeTargetImg(prefix + '_nrm', res, false);
  const imgRgh = makeTargetImg(prefix + '_rgh', res, false);

  setupBakeEngine(12);
  selectOnly([obj]);

  attachActiveBakeNode(procMat, imgAlb);
  bpy.ops.object.bake({ type: 'DIFFUSE' });

  attachActiveBakeNode(procMat, imgRgh);
  bpy.ops.object.bake({ type: 'ROUGHNESS' });

  attachActiveBakeNode(procMat, imgNrm);
  bpy.ops.object.bake({ type: 'NORMAL' });

  const albPath = outDir + '/' + prefix + '_alb.png';
  const rghPath = outDir + '/' + prefix + '_rgh.png';
  const nrmPath = outDir + '/' + prefix + '_nrm.png';
  await ba.image.save({ image: imgAlb.name, path: albPath, raw: true, bit_depth: 8 });
  await ba.image.save({ image: imgRgh.name, path: rghPath, raw: true, bit_depth: 8 });
  await ba.image.save({ image: imgNrm.name, path: nrmPath, raw: true, bit_depth: 8 });

  // Clean glTF Principled BSDF wired strictly to baked images (no procedural nodes left!)
  const mat = D.materials.new(prefix + '_mat');
  mat.use_nodes = true;
  const nt = mat.node_tree;
  const bsdf = nt.nodes.get('Principled BSDF');
  bsdf.inputs.get('Metallic').default_value = metallic;

  const tAlb = nt.nodes.new('ShaderNodeTexImage');
  tAlb.image = D.images.load(albPath);
  tAlb.image.colorspace_settings.name = 'sRGB';
  nt.links.new(tAlb.outputs.get('Color'), bsdf.inputs.get('Base Color'));

  const tRgh = nt.nodes.new('ShaderNodeTexImage');
  tRgh.image = D.images.load(rghPath);
  tRgh.image.colorspace_settings.name = 'Non-Color';
  nt.links.new(tRgh.outputs.get('Color'), bsdf.inputs.get('Roughness'));

  const tNrm = nt.nodes.new('ShaderNodeTexImage');
  tNrm.image = D.images.load(nrmPath);
  tNrm.image.colorspace_settings.name = 'Non-Color';
  const nm = nt.nodes.new('ShaderNodeNormalMap');
  nm.inputs.get('Strength').default_value = normalStrength;
  nt.links.new(tNrm.outputs.get('Color'), nm.inputs.get('Color'));
  nt.links.new(nm.outputs.get('Normal'), bsdf.inputs.get('Normal'));

  obj.data.materials.clear();
  obj.data.materials.append(mat);

  if (removeVcol && obj.data.color_attributes && obj.data.color_attributes.length > 0) {
    while (obj.data.color_attributes.length > 0) {
      obj.data.color_attributes.remove(obj.data.color_attributes[0]);
    }
  }
  return mat;
}

function makeQuadrupedCoatProcMat(kind, colAttrName) {
  const mat = D.materials.new(kind + '_proc_coat');
  mat.use_nodes = true;
  const nt = mat.node_tree;
  const bsdf = nt.nodes.get('Principled BSDF');
  bsdf.inputs.get('Metallic').default_value = 0.0;

  const vcol = nt.nodes.new('ShaderNodeVertexColor');
  if (colAttrName) vcol.layer_name = colAttrName;
  const texCoord = nt.nodes.new('ShaderNodeTexCoord');
  const mapping = nt.nodes.new('ShaderNodeMapping');
  nt.links.new(texCoord.outputs.get('Object'), mapping.inputs.get('Vector'));

  if (kind === 'lamb') {
    mapping.inputs.get('Scale').default_value = [18.0, 18.0, 18.0];
    const vor = nt.nodes.new('ShaderNodeTexVoronoi');
    vor.feature = 'F1';
    vor.inputs.get('Scale').default_value = 3.2;
    nt.links.new(mapping.outputs.get('Vector'), vor.inputs.get('Vector'));
    const noi = nt.nodes.new('ShaderNodeTexNoise');
    noi.inputs.get('Scale').default_value = 5.5;
    noi.inputs.get('Detail').default_value = 6.0;
    noi.inputs.get('Roughness').default_value = 0.65;
    nt.links.new(mapping.outputs.get('Vector'), noi.inputs.get('Vector'));

    const woolH = nt.nodes.new('ShaderNodeMath');
    woolH.operation = 'MULTIPLY_ADD';
    woolH.inputs[1].default_value = 0.65;
    nt.links.new(vor.outputs.get('Distance'), woolH.inputs[0]);
    nt.links.new(noi.outputs.get('Fac'), woolH.inputs[2]);

    const rampCol = nt.nodes.new('ShaderNodeValToRGB');
    rampCol.color_ramp.elements[0].position = 0.25;
    rampCol.color_ramp.elements[0].color = [0.80, 0.77, 0.72, 1.0];
    rampCol.color_ramp.elements[1].position = 0.98;
    rampCol.color_ramp.elements[1].color = [1.0, 0.99, 0.96, 1.0];
    nt.links.new(woolH.outputs.get('Value'), rampCol.inputs.get('Fac'));

    const mix = nt.nodes.new('ShaderNodeMix');
    mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY';
    mix.inputs.get('Factor').default_value = 0.55;
    nt.links.new(vcol.outputs.get('Color'), mix.inputs.get('A'));
    nt.links.new(rampCol.outputs.get('Color'), mix.inputs.get('B'));
    nt.links.new(mix.outputs.get('Result'), bsdf.inputs.get('Base Color'));

    const rMap = nt.nodes.new('ShaderNodeMapRange');
    rMap.inputs.get('From Min').default_value = 0.2;
    rMap.inputs.get('From Max').default_value = 1.2;
    rMap.inputs.get('To Min').default_value = 0.84;
    rMap.inputs.get('To Max').default_value = 0.96;
    nt.links.new(woolH.outputs.get('Value'), rMap.inputs.get('Value'));
    nt.links.new(rMap.outputs.get('Result'), bsdf.inputs.get('Roughness'));

    const bump = nt.nodes.new('ShaderNodeBump');
    bump.inputs.get('Strength').default_value = 0.52;
    bump.inputs.get('Distance').default_value = 0.018;
    nt.links.new(woolH.outputs.get('Value'), bump.inputs.get('Height'));
    nt.links.new(bump.outputs.get('Normal'), bsdf.inputs.get('Normal'));
  } else if (kind === 'bull') {
    mapping.inputs.get('Scale').default_value = [14.0, 42.0, 14.0];
    const noi = nt.nodes.new('ShaderNodeTexNoise');
    noi.inputs.get('Scale').default_value = 2.8;
    noi.inputs.get('Detail').default_value = 7.0;
    noi.inputs.get('Roughness').default_value = 0.62;
    nt.links.new(mapping.outputs.get('Vector'), noi.inputs.get('Vector'));

    const mot = nt.nodes.new('ShaderNodeTexNoise');
    mot.inputs.get('Scale').default_value = 4.2;
    mot.inputs.get('Detail').default_value = 3.0;
    nt.links.new(texCoord.outputs.get('Object'), mot.inputs.get('Vector'));

    const rampCol = nt.nodes.new('ShaderNodeValToRGB');
    rampCol.color_ramp.elements[0].position = 0.28;
    rampCol.color_ramp.elements[0].color = [0.78, 0.72, 0.68, 1.0];
    rampCol.color_ramp.elements[1].position = 0.78;
    rampCol.color_ramp.elements[1].color = [1.0, 0.96, 0.92, 1.0];
    nt.links.new(noi.outputs.get('Fac'), rampCol.inputs.get('Fac'));

    const mix = nt.nodes.new('ShaderNodeMix');
    mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY';
    mix.inputs.get('Factor').default_value = 0.42;
    nt.links.new(vcol.outputs.get('Color'), mix.inputs.get('A'));
    nt.links.new(rampCol.outputs.get('Color'), mix.inputs.get('B'));
    nt.links.new(mix.outputs.get('Result'), bsdf.inputs.get('Base Color'));

    const rMap = nt.nodes.new('ShaderNodeMapRange');
    rMap.inputs.get('From Min').default_value = 0.25;
    rMap.inputs.get('From Max').default_value = 0.75;
    rMap.inputs.get('To Min').default_value = 0.56;
    rMap.inputs.get('To Max').default_value = 0.74;
    nt.links.new(mot.outputs.get('Fac'), rMap.inputs.get('Value'));
    nt.links.new(rMap.outputs.get('Result'), bsdf.inputs.get('Roughness'));

    const bump = nt.nodes.new('ShaderNodeBump');
    bump.inputs.get('Strength').default_value = 0.26;
    bump.inputs.get('Distance').default_value = 0.006;
    nt.links.new(noi.outputs.get('Fac'), bump.inputs.get('Height'));
    nt.links.new(bump.outputs.get('Normal'), bsdf.inputs.get('Normal'));
  } else {
    // Goat coarse hair
    mapping.inputs.get('Scale').default_value = [12.0, 32.0, 12.0];
    const noi = nt.nodes.new('ShaderNodeTexNoise');
    noi.inputs.get('Scale').default_value = 3.5;
    noi.inputs.get('Detail').default_value = 8.0;
    noi.inputs.get('Roughness').default_value = 0.68;
    nt.links.new(mapping.outputs.get('Vector'), noi.inputs.get('Vector'));

    const rampCol = nt.nodes.new('ShaderNodeValToRGB');
    rampCol.color_ramp.elements[0].position = 0.28;
    rampCol.color_ramp.elements[0].color = [0.76, 0.73, 0.70, 1.0];
    rampCol.color_ramp.elements[1].position = 0.78;
    rampCol.color_ramp.elements[1].color = [1.0, 0.97, 0.94, 1.0];
    nt.links.new(noi.outputs.get('Fac'), rampCol.inputs.get('Fac'));

    const mix = nt.nodes.new('ShaderNodeMix');
    mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY';
    mix.inputs.get('Factor').default_value = 0.50;
    nt.links.new(vcol.outputs.get('Color'), mix.inputs.get('A'));
    nt.links.new(rampCol.outputs.get('Color'), mix.inputs.get('B'));
    nt.links.new(mix.outputs.get('Result'), bsdf.inputs.get('Base Color'));

    const rMap = nt.nodes.new('ShaderNodeMapRange');
    rMap.inputs.get('From Min').default_value = 0.2;
    rMap.inputs.get('From Max').default_value = 0.8;
    rMap.inputs.get('To Min').default_value = 0.78;
    rMap.inputs.get('To Max').default_value = 0.92;
    nt.links.new(noi.outputs.get('Fac'), rMap.inputs.get('Value'));
    nt.links.new(rMap.outputs.get('Result'), bsdf.inputs.get('Roughness'));

    const bump = nt.nodes.new('ShaderNodeBump');
    bump.inputs.get('Strength').default_value = 0.36;
    bump.inputs.get('Distance').default_value = 0.010;
    nt.links.new(noi.outputs.get('Fac'), bump.inputs.get('Height'));
    nt.links.new(bump.outputs.get('Normal'), bsdf.inputs.get('Normal'));
  }
  return mat;
}

function makeHornHoofEyeProcMat(kind, colAttrName) {
  const mat = D.materials.new(kind + '_proc_horn');
  mat.use_nodes = true;
  const nt = mat.node_tree;
  const bsdf = nt.nodes.get('Principled BSDF');
  bsdf.inputs.get('Metallic').default_value = 0.0;

  const vcol = nt.nodes.new('ShaderNodeVertexColor');
  if (colAttrName) vcol.layer_name = colAttrName;
  nt.links.new(vcol.outputs.get('Color'), bsdf.inputs.get('Base Color'));

  // Obsidian eyes (luminance < 0.015) stay glossy 0.08; keratin horns/hooves get striated semi-matte 0.38..0.56
  const sep = nt.nodes.new('ShaderNodeSeparateColor');
  nt.links.new(vcol.outputs.get('Color'), sep.inputs.get('Color'));
  const eyeMask = nt.nodes.new('ShaderNodeMapRange');
  eyeMask.clamp = true;
  eyeMask.inputs.get('From Min').default_value = 0.008;
  eyeMask.inputs.get('From Max').default_value = 0.024;
  eyeMask.inputs.get('To Min').default_value = 0.08;
  eyeMask.inputs.get('To Max').default_value = 0.46;
  nt.links.new(sep.outputs.get('Red'), eyeMask.inputs.get('Value'));

  const texCoord = nt.nodes.new('ShaderNodeTexCoord');
  const wave = nt.nodes.new('ShaderNodeTexWave');
  wave.wave_type = 'BANDS';
  wave.bands_direction = 'Z';
  wave.inputs.get('Scale').default_value = 18.0;
  wave.inputs.get('Distortion').default_value = 2.0;
  nt.links.new(texCoord.outputs.get('Object'), wave.inputs.get('Vector'));

  nt.links.new(eyeMask.outputs.get('Result'), bsdf.inputs.get('Roughness'));
  const bump = nt.nodes.new('ShaderNodeBump');
  bump.inputs.get('Strength').default_value = 0.14;
  bump.inputs.get('Distance').default_value = 0.004;
  nt.links.new(wave.outputs.get('Fac'), bump.inputs.get('Height'));
  nt.links.new(bump.outputs.get('Normal'), bsdf.inputs.get('Normal'));
  return mat;
}

function exportGlb(objs, fileName) {
  selectOnly(objs);
  bpy.ops.export_scene.gltf({
    filepath: outDir + '/' + fileName,
    export_format: 'GLB',
    use_selection: true,
    export_yup: true,
    export_apply: true,
    export_texcoords: true,
    export_normals: true,
    export_materials: 'EXPORT',
    export_image_format: 'WEBP',
    export_image_quality: 88,
  });
}

function decimateObj(obj, targetTris) {
  const curTris = Array.from(obj.data.polygons).reduce((s, p) => s + Math.max(1, p.vertices.length - 2), 0);
  if (curTris <= targetTris) return curTris;
  const mod = obj.modifiers.new('Decimate', 'DECIMATE');
  mod.decimate_type = 'COLLAPSE';
  mod.ratio = Math.max(0.12, targetTris / curTris);
  selectOnly([obj]);
  bpy.ops.object.modifier_apply({ modifier: 'Decimate' });
  return Array.from(obj.data.polygons).reduce((s, p) => s + Math.max(1, p.vertices.length - 2), 0);
}

// Helpers for Dove sculpt (glTF (x, yUp, zFwd) -> Blender (x, -zFwd, yUp))
const g2b = (x, y, z) => [x, -z, y];

function addLoftStations(mb, stations, segs, capStart = true, capEnd = true) {
  const rings = [];
  for (let i = 0; i < stations.length; i++) {
    const [cx, cy, cz, rx, ryUp, ryDn] = stations[i];
    const row = [];
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * TAU;
      const sa = Math.sin(a), ca = Math.cos(a);
      row.push(mb.verts.length);
      mb.verts.push(g2b(cx + sa * rx, cy + ca * (ca >= 0 ? ryUp : ryDn), cz));
    }
    rings.push(row);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const jn = (j + 1) % segs;
      mb.faces.push([rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j]]);
    }
  }
  if (capStart) {
    const s0 = stations[0];
    const c0 = mb.verts.length; mb.verts.push(g2b(s0[0], s0[1], s0[2]));
    for (let j = 0; j < segs; j++) mb.faces.push([c0, rings[0][(j + 1) % segs], rings[0][j]]);
  }
  if (capEnd) {
    const sN = stations[stations.length - 1];
    const cN = mb.verts.length; mb.verts.push(g2b(sN[0], sN[1], sN[2]));
    for (let j = 0; j < segs; j++) mb.faces.push([cN, rings[rings.length - 1][j], rings[rings.length - 1][(j + 1) % segs]]);
  }
}

function addCurvedFeather(mb, root, tip, width, arch, sideRoll, nU = 6, nV = 4) {
  const dx = tip[0] - root[0], dy = tip[1] - root[1], dz = tip[2] - root[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  const fx = dx / len, fy = dy / len, fz = dz / len;
  // Build local frame (up roughly +Y, right perpendicular)
  let rx = fy * 0 - fz * 1, ry = fz * 0 - fx * 0, rz = fx * 1 - fy * 0;
  const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
  let ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;
  const cr = Math.cos(sideRoll), sr = Math.sin(sideRoll);
  const wX = rx * cr + ux * sr, wY = ry * cr + uy * sr, wZ = rz * cr + uz * sr;
  const nX = ux * cr - rx * sr, nY = uy * cr - ry * sr, nZ = uz * cr - rz * sr;

  const base = mb.verts.length;
  for (let i = 0; i <= nU; i++) {
    const u = i / nU;
    const w = width * Math.pow(Math.sin(Math.PI * Math.min(1, 0.14 + u * 0.86)), 0.72) * (1 - 0.15 * u);
    const camber = Math.sin(u * Math.PI) * arch;
    const cx = root[0] + dx * u + nX * camber;
    const cy = root[1] + dy * u + nY * camber;
    const cz = root[2] + dz * u + nZ * camber;
    for (let j = 0; j <= nV; j++) {
      const s = (j / nV) * 2 - 1;
      const cup = -s * s * width * 0.18 * Math.sin(u * Math.PI);
      mb.verts.push(g2b(cx + wX * s * w + nX * cup, cy + wY * s * w + nY * cup, cz + wZ * s * w + nZ * cup));
    }
  }
  const stride = nV + 1;
  for (let i = 0; i < nU; i++) {
    for (let j = 0; j < nV; j++) {
      const a = base + i * stride + j;
      mb.faces.push([a, a + 1, a + stride + 1, a + stride]);
    }
  }
}

function addTubeG(mb, pts, radii, segs = 8) {
  const rings = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], pp = pts[Math.max(0, i - 1)], pn = pts[Math.min(pts.length - 1, i + 1)];
    let tx = pn[0] - pp[0], ty = pn[1] - pp[1], tz = pn[2] - pp[2];
    const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    const refX = Math.abs(ty) < 0.85 ? 0 : 1, refY = Math.abs(ty) < 0.85 ? 1 : 0;
    let bx = ty * 0 - tz * refY, by = tz * refX - tx * 0, bz = tx * refY - ty * refX;
    const bl = Math.hypot(bx, by, bz) || 1; bx /= bl; by /= bl; bz /= bl;
    const nx = by * tz - bz * ty, ny = bz * tx - bx * tz, nz = bx * ty - by * tx;
    const r = Array.isArray(radii) ? radii[i] : radii;
    const row = [];
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * TAU, ca = Math.cos(a), sa = Math.sin(a);
      row.push(mb.verts.length);
      mb.verts.push(g2b(p[0] + (bx * ca + nx * sa) * r, p[1] + (by * ca + ny * sa) * r, p[2] + (bz * ca + nz * sa) * r));
    }
    rings.push(row);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const jn = (j + 1) % segs;
      mb.faces.push([rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]]);
    }
  }
  const c0 = mb.verts.length; mb.verts.push(g2b(...pts[0]));
  for (let j = 0; j < segs; j++) mb.faces.push([c0, rings[0][(j + 1) % segs], rings[0][j]]);
  const pN = pts[pts.length - 1];
  const cN = mb.verts.length; mb.verts.push(g2b(...pN));
  for (let j = 0; j < segs; j++) mb.faces.push([cN, rings[rings.length - 1][j], rings[rings.length - 1][(j + 1) % segs]]);
}

function addSphereG(mb, cx, cy, cz, rx, ry, rz, lat = 6, lon = 10) {
  const top = mb.verts.length; mb.verts.push(g2b(cx, cy + ry, cz));
  const rings = [];
  for (let i = 1; i < lat; i++) {
    const th = (i / lat) * Math.PI, st = Math.sin(th), ct = Math.cos(th);
    const row = [];
    for (let j = 0; j < lon; j++) {
      const ph = (j / lon) * TAU;
      row.push(mb.verts.length);
      mb.verts.push(g2b(cx + Math.cos(ph) * st * rx, cy + ct * ry, cz + Math.sin(ph) * st * rz));
    }
    rings.push(row);
  }
  const bot = mb.verts.length; mb.verts.push(g2b(cx, cy - ry, cz));
  for (let j = 0; j < lon; j++) {
    const jn = (j + 1) % lon;
    mb.faces.push([top, rings[0][jn], rings[0][j]]);
    mb.faces.push([bot, rings[rings.length - 1][j], rings[rings.length - 1][jn]]);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < lon; j++) {
      const jn = (j + 1) % lon;
      mb.faces.push([rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j]]);
    }
  }
}

function makeMeshObj(name, mb, smooth = true) {
  const mesh = D.meshes.new(name + '_mesh');
  mesh.from_pydata(mb.verts, [], mb.faces);
  mesh.polygons.foreach_set('use_smooth', new Array(mesh.polygons.length).fill(smooth));
  mesh.update();
  const obj = D.objects.new(name, mesh);
  C.scene.collection.objects.link(obj);
  return obj;
}

const results = {};

// 1-3) Bake anatomical sculptBeast bases (lamb, bull, goat) with rich CPU Cycles PBR
const quadConfigs = [
  ['lamb', 11000, 3200, 1024, 512, 0.90],
  ['bull', 10500, 3200, 1024, 512, 0.72],
  ['goat', 10500, 3200, 1024, 512, 0.80],
];
for (const [kind, targetCoatTris, targetHornTris, coatRes, hornRes, nrmStr] of quadConfigs) {
  clearScene();
  bpy.ops.import_scene.gltf({ filepath: outDir + '/base_' + kind + '.glb' });
  const coatObj = D.objects.get(kind + '_coat') || Array.from(D.objects).find((o) => o.type === 'MESH' && o.name.includes('coat'));
  const hornObj = D.objects.get(kind + '_horns_hooves') || Array.from(D.objects).find((o) => o.type === 'MESH' && o.name.includes('horn'));
  if (!coatObj || !hornObj) throw new Error('Missing imported mesh for ' + kind);

  const coatAttr = coatObj.data.color_attributes && coatObj.data.color_attributes.length ? coatObj.data.color_attributes[0].name : null;
  const hornAttr = hornObj.data.color_attributes && hornObj.data.color_attributes.length ? hornObj.data.color_attributes[0].name : null;

  const coatTris = decimateObj(coatObj, targetCoatTris);
  const hornTris = decimateObj(hornObj, targetHornTris);
  for (const o of [coatObj, hornObj]) {
    o.data.polygons.foreach_set('use_smooth', new Array(o.data.polygons.length).fill(true));
    o.data.update();
    recalcOutward(o);
    smartUnwrap(o, 0.015);
  }
  await bakePbrAndRebind(coatObj, kind + '_coat', coatRes, () => makeQuadrupedCoatProcMat(kind, coatAttr), 0.0, nrmStr, true);
  await bakePbrAndRebind(hornObj, kind + '_horn', hornRes, () => makeHornHoofEyeProcMat(kind, hornAttr), 0.0, 0.45, true);
  exportGlb([coatObj, hornObj], 'korban_' + kind + '_sculpt.glb');
  results[kind] = { coatTris, hornTris, coatAttr, hornAttr };
}

// 4) korban_dove_sculpt.glb — continuous head-to-beak-to-rump body + layered feather wings + fan tail + splayed toes on y=0
clearScene();
{
  // A) Body, arched neck, head & seamless cere+beak base (one smooth manifold!)
  const bodyMb = { verts: [], faces: [] };
  addLoftStations(bodyMb, [
    [0, 0.112, -0.105, 0.016, 0.012, 0.010],
    [0, 0.115, -0.070, 0.036, 0.028, 0.028],
    [0, 0.118, -0.022, 0.049, 0.042, 0.044],
    [0, 0.125,  0.028, 0.052, 0.048, 0.054],
    [0, 0.142,  0.068, 0.039, 0.040, 0.044],
    [0, 0.172,  0.088, 0.028, 0.030, 0.032],
    [0, 0.200,  0.095, 0.024, 0.025, 0.027],
    [0, 0.214,  0.102, 0.022, 0.022, 0.023],
    [0, 0.212,  0.120, 0.013, 0.012, 0.012],
    [0, 0.209,  0.126, 0.008, 0.008, 0.007], // joins seamlessly into beak base!
  ], 18);
  const bodyObj = makeMeshObj('dove_body', bodyMb, true);
  const subB = bodyObj.modifiers.new('Subsurf', 'SUBSURF');
  subB.levels = 1; subB.render_levels = 1;
  selectOnly([bodyObj]); bpy.ops.object.modifier_apply({ modifier: 'Subsurf' });
  recalcOutward(bodyObj);

  // B) Sculpted layered wings (coverts + 5 curved overlapping primary flight feathers per flank) & 7-feather fan tail
  const feathMb = { verts: [], faces: [] };
  for (const s of [-1, 1]) {
    // Upper wing covert shield hugging torso seamlessly
    addCurvedFeather(feathMb, [s * 0.034, 0.148, 0.046], [s * 0.048, 0.118, -0.090], 0.042, 0.018, s * 1.15, 7, 4);
    for (let k = 0; k < 5; k++) {
      const t = k / 4;
      addCurvedFeather(
        feathMb,
        [s * lerp(0.036, 0.024, t), lerp(0.140, 0.116, t), lerp(0.032, -0.028, t)],
        [s * lerp(0.044, 0.014, t), lerp(0.116, 0.105, t), lerp(-0.088, -0.145, t)],
        lerp(0.019, 0.012, t),
        0.008,
        s * lerp(1.18, 0.55, t),
        6, 3,
      );
    }
  }
  // 7 overlapping fan tail feathers emerging from rump
  for (let i = -3; i <= 3; i++) {
    const f = i / 3;
    addCurvedFeather(feathMb, [f * 0.012, 0.114, -0.085], [f * 0.056, 0.098 - Math.abs(f) * 0.005, -0.220 + Math.abs(f) * 0.018], 0.016, 0.004, f * 0.14, 6, 3);
  }
  const feathObj = makeMeshObj('dove_feathers', feathMb, true);
  const solidF = feathObj.modifiers.new('Solidify', 'SOLIDIFY');
  solidF.thickness = 0.0038; solidF.offset = 0.0; solidF.use_rim = true;
  selectOnly([feathObj]); bpy.ops.object.modifier_apply({ modifier: 'Solidify' });
  recalcOutward(feathObj);

  selectOnly([bodyObj, feathObj]);
  C.view_layer.objects.active = bodyObj;
  bpy.ops.object.join();
  const plumObj = C.view_layer.objects.active;
  plumObj.name = 'dove_plumage';
  smartUnwrap(plumObj, 0.02);

  // C) Attached beak (rooted inside z=0.118 cere — zero gap!), glossy eyes, feathered thighs + coral legs & 4 splayed toes flat on y=0
  const beakFeetMb = { verts: [], faces: [] };
  // Root beak at z=0.115 straight inside head/cere so zero air gap from any angle!
  addTubeG(beakFeetMb, [[0, 0.210, 0.114], [0, 0.209, 0.128], [0, 0.206, 0.142], [0, 0.202, 0.153]], [0.0095, 0.0072, 0.0045, 0.0014], 10);
  // Legs + 3 forward toes + 1 rear hallux flat on y = 0.002..0.005
  for (const s of [-1, 1]) {
    const lx = s * 0.020;
    addTubeG(beakFeetMb, [[lx, 0.088, 0.002], [lx * 1.05, 0.044, -0.008], [lx * 1.08, 0.007, 0.006]], [0.0068, 0.0044, 0.0038], 8);
    const fx = lx * 1.08, fz = 0.006;
    for (const [ang, len] of [[-0.45, 0.026], [0.0, 0.032], [0.45, 0.026]]) {
      addTubeG(beakFeetMb, [[fx, 0.006, fz], [fx + Math.sin(ang) * len * 0.6, 0.004, fz + Math.cos(ang) * len * 0.6], [fx + Math.sin(ang) * len, 0.0025, fz + Math.cos(ang) * len]], [0.0034, 0.0026, 0.0014], 6);
    }
    addTubeG(beakFeetMb, [[fx, 0.006, fz], [fx, 0.0035, fz - 0.019]], [0.0032, 0.0016], 6);
  }
  const beakFeetObj = makeMeshObj('dove_beak_feet', beakFeetMb, true);
  recalcOutward(beakFeetObj);
  smartUnwrap(beakFeetObj, 0.03);

  const eyeMb = { verts: [], faces: [] };
  for (const s of [-1, 1]) addSphereG(eyeMb, s * 0.0195, 0.215, 0.106, 0.0048, 0.0048, 0.0052, 6, 8);
  const eyeObj = makeMeshObj('dove_eyes', eyeMb, true);
  recalcOutward(eyeObj);

  // Silky dove plumage baked shader (warm pearl-cream + fine feather-barb normal)
  await bakePbrAndRebind(plumObj, 'dove_plum', 512, () => {
    const mat = D.materials.new('dove_plum_proc');
    mat.use_nodes = true;
    const nt = mat.node_tree;
    const bsdf = nt.nodes.get('Principled BSDF');
    const tc = nt.nodes.new('ShaderNodeTexCoord');
    const mp = nt.nodes.new('ShaderNodeMapping');
    mp.inputs.get('Scale').default_value = [28.0, 12.0, 28.0];
    nt.links.new(tc.outputs.get('Object'), mp.inputs.get('Vector'));
    const noi = nt.nodes.new('ShaderNodeTexNoise');
    noi.inputs.get('Scale').default_value = 3.8;
    noi.inputs.get('Detail').default_value = 6.0;
    nt.links.new(mp.outputs.get('Vector'), noi.inputs.get('Vector'));
    const ramp = nt.nodes.new('ShaderNodeValToRGB');
    ramp.color_ramp.elements[0].position = 0.2;
    ramp.color_ramp.elements[0].color = [0.80, 0.77, 0.72, 1.0];
    ramp.color_ramp.elements[1].position = 0.8;
    ramp.color_ramp.elements[1].color = [0.95, 0.93, 0.89, 1.0];
    nt.links.new(noi.outputs.get('Fac'), ramp.inputs.get('Fac'));
    nt.links.new(ramp.outputs.get('Color'), bsdf.inputs.get('Base Color'));
    bsdf.inputs.get('Roughness').default_value = 0.82;
    const bump = nt.nodes.new('ShaderNodeBump');
    bump.inputs.get('Strength').default_value = 0.22;
    bump.inputs.get('Distance').default_value = 0.004;
    nt.links.new(noi.outputs.get('Fac'), bump.inputs.get('Height'));
    nt.links.new(bump.outputs.get('Normal'), bsdf.inputs.get('Normal'));
    return mat;
  }, 0.0, 0.65, false);

  const bfMat = D.materials.new('dove_beak_feet_mat');
  bfMat.use_nodes = true;
  bfMat.node_tree.nodes.get('Principled BSDF').inputs.get('Base Color').default_value = [0.68, 0.36, 0.30, 1.0];
  bfMat.node_tree.nodes.get('Principled BSDF').inputs.get('Roughness').default_value = 0.56;
  beakFeetObj.data.materials.append(bfMat);

  const eyeMat = D.materials.new('dove_eye_mat');
  eyeMat.use_nodes = true;
  eyeMat.node_tree.nodes.get('Principled BSDF').inputs.get('Base Color').default_value = [0.02, 0.015, 0.012, 1.0];
  eyeMat.node_tree.nodes.get('Principled BSDF').inputs.get('Roughness').default_value = 0.06;
  eyeObj.data.materials.append(eyeMat);

  exportGlb([plumObj, beakFeetObj, eyeObj], 'korban_dove_sculpt.glb');
  results.dove = {
    plumTris: Array.from(plumObj.data.polygons).reduce((s, p) => s + Math.max(1, p.vertices.length - 2), 0),
    feetTris: Array.from(beakFeetObj.data.polygons).reduce((s, p) => s + Math.max(1, p.vertices.length - 2), 0),
  };
}

// Isolated 12-panel Blender 5.3 CPU Cycles + OIDN QA contact sheet
if (${!opts['skip-qa']}) {
  clearScene();
  C.scene.render.engine = 'CYCLES';
  C.scene.cycles.device = 'CPU';
  C.scene.cycles.samples = 16;
  C.scene.cycles.use_denoising = true;
  C.scene.cycles.denoiser = 'OPENIMAGEDENOISE';
  C.scene.view_settings.view_transform = 'AgX';
  const world = D.worlds.new('QaWorld'); world.use_nodes = true;
  world.node_tree.nodes.get('Background').inputs.get('Color').default_value = [0.76, 0.80, 0.86, 1.0];
  world.node_tree.nodes.get('Background').inputs.get('Strength').default_value = 0.9;
  C.scene.world = world;
  const sunD = D.lights.new('Sun', { type: 'SUN' }); sunD.energy = 3.2; sunD.color = [1.0, 0.95, 0.86];
  const sun = D.objects.new('Sun', sunD); sun.rotation_euler = [0.85, 0.25, -0.60]; C.scene.collection.objects.link(sun);
  const cases = [
    ['Lamb', 'korban_lamb_sculpt.glb', 0.38, 1.38],
    ['Bull', 'korban_bull_sculpt.glb', 0.72, 3.2],
    ['Goat', 'korban_goat_sculpt.glb', 0.48, 1.85],
    ['Dove', 'korban_dove_sculpt.glb', 0.12, 0.54],
  ];
  const views = [];
  for (let i = 0; i < cases.length; i++) {
    const [lbl, file, cz, dist] = cases[i];
    // Wide spacing so zero neighboring animals appear in any frame!
    const xOff = i * 40.0;
    const before = new Set(Array.from(D.objects));
    bpy.ops.import_scene.gltf({ filepath: outDir + '/' + file });
    for (const o of Array.from(D.objects)) if (!before.has(o) && !o.parent) o.location = [o.location[0] + xOff, o.location[1], o.location[2]];
    views.push({ label: lbl + ' front', location: [xOff, -dist, cz + dist * 0.22], target: [xOff, 0, cz], lens: 55 });
    views.push({ label: '3/4', location: [xOff + dist * 0.72, -dist * 0.72, cz + dist * 0.24], target: [xOff, 0, cz], lens: 55 });
    views.push({ label: 'side', location: [xOff + dist * 1.05, 0, cz + dist * 0.10], target: [xOff, 0, cz], lens: 55 });
  }
  await ba.render.contact_sheet({ path: outDir + '/animals-sheet.png', preset: 'scene', tile_width: 320, tile_height: 260, views });
}
return results;
`;
}

async function main() {
  await fs.mkdir(QA_DIR, { recursive: true });
  console.log('1) Exporting anatomical sculptBeast bases via Vite SSR...');
  await exportAnatomicalBases();

  console.log('2) Baking CPU Cycles PBR textures & authoring Dove via Blender 5.3...');
  const jsPath = path.join(TMP_DIR, 'author_animals.js');
  fsSync.writeFileSync(jsPath, makeBlenderScript());
  try {
    runBa(['session.reset']);
    const out = runBa(['script.run', '--root', TMP_DIR, '--path', jsPath, '--timeout_ms', '420000']);
    console.log(out);
    for (const nm of ['korban_lamb_sculpt', 'korban_bull_sculpt', 'korban_goat_sculpt', 'korban_dove_sculpt']) {
      await fs.copyFile(path.join(TMP_DIR, `${nm}.glb`), path.join(OUT_DIR, `${nm}.glb`));
    }
    if (!opts['skip-qa']) {
      await fs.copyFile(path.join(TMP_DIR, 'animals-sheet.png'), path.join(QA_DIR, 'animals-sheet.png'));
      console.log(`Saved QA sheet: ${path.join(QA_DIR, 'animals-sheet.png')}`);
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
