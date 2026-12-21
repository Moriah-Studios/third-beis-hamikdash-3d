#!/usr/bin/env node
/**
 * Offline Blender 5.3 CPU Cycles + OIDN 2.5.0 Hero Photography Batch Renderer for all 51 Keilim
 * (strictly `scene.cycles.device = 'CPU'`, `AgX`, `OPENIMAGEDENOISE`, clean `session.shutdown` on exit).
 *
 * Features:
 *   - Reads exported binary glTF 2.0 `.glb` files from `<pack-dir>/models/keilim/` (auto-runs
 *     `scripts/export-engine-pack.mjs --eras= --all-keilim --no-meshopt --textures=png` if missing or `--reexport`).
 *   - Scale-invariant 3-point museum studio rig scaled proportionally to each vessel's bounding radius `R`
 *     so tiny vessels (e.g. `tzitz`, `beqa_weight`) and monumental vessels (`mizbeach_haolah`, `yam_shel_shlomo`)
 *     share identical physical exposure and ~72% hero framing.
 *   - Chunks vessels into ~17-vessel `ba script.run` batches clearing all datablocks between renders.
 *   - Composites labeled 9x6 Contact Sheet `<out>/keilim-51-contact-sheet.png` via `sharp`.
 *   - Renders 6 high-resolution (1024x768, 40 samples) Core Sacred Keilim hero stills into `<out>/heroes/`.
 *   - Optional `--raw-compare`: renders Raw Undenoised vs OIDN 2.5.0 Denoised on `menorah` & `aron_habris`.
 *     "Raw" means without the denoiser. Both sides use the same repaired GLB as every other render.
 *   - Normal repair: every render (sheet, heroes, `--raw-compare`) reads its GLB through `glbForBlender()`, which
 *     replaces non-finite and zero-length NORMALs with +Y in a scratch copy and logs the count. The pack is not changed.
 *
 * Usage:
 *   node scripts/baku/render-keilim-cycles.mjs [--pack-dir=<tmpdir>/keilim-pack] [--out=<tmpdir>/keilim-cycles-studio] [--keilim=all|core|id1,id2] [--samples=20] [--raw-compare] [--reexport]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CORE_KEILIM = ['aron_habris', 'menorah', 'shulchan', 'mizbeach_hazahav', 'kiyor', 'mizbeach_haolah'];
const SESSION = 'keilim-cycles-studio';
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync('/home/ml/.local/bin/ba') ? '/home/ml/.local/bin/ba' : 'ba');
const BA_ENV = { ...process.env, BAKU_RUNTIME_DIR: process.env.BAKU_RUNTIME_DIR || '/tmp/baku' };

const { values: opts } = parseArgs({
  options: {
    'pack-dir': { type: 'string', default: path.join(os.tmpdir(), 'keilim-pack') },
    out: { type: 'string', default: path.join(os.tmpdir(), 'keilim-cycles-studio') },
    keilim: { type: 'string', default: 'all' },
    samples: { type: 'string', default: '20' },
    'hero-samples': { type: 'string', default: '40' },
    width: { type: 'string', default: '512' },
    height: { type: 'string', default: '384' },
    'hero-width': { type: 'string', default: '1024' },
    'hero-height': { type: 'string', default: '768' },
    'raw-compare': { type: 'boolean', default: false },
    reexport: { type: 'boolean', default: false },
  },
  strict: false,
});

const PACK_DIR = path.resolve(opts['pack-dir']);
const KEILIM_DIR = path.join(PACK_DIR, 'models/keilim');
const OUT_DIR = path.resolve(opts.out);
const RENDERS_DIR = path.join(OUT_DIR, 'renders');
const HEROES_DIR = path.join(OUT_DIR, 'heroes');
/** Scratch folder of this run. `run()` makes it and removes it. */
let TMP_DIR = '';

const BATCH_SAMPLES = Math.max(4, Number(opts.samples));
const HERO_SAMPLES = Math.max(8, Number(opts['hero-samples']));
const WIDTH = Math.max(128, Number(opts.width));
const HEIGHT = Math.max(128, Number(opts.height));
const HERO_W = Math.max(256, Number(opts['hero-width']));
const HERO_H = Math.max(256, Number(opts['hero-height']));

function runBa(args, timeoutMs = 420000) {
  return execFileSync(BA_BIN, ['--session', SESSION, ...args], {
    env: BA_ENV,
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
  }).trim();
}

/** Write a scratch copy with non-finite and zero-length NORMALs set to +Y, so that Blender's glTF importer accepts it. Without any, the source is used. */
const gltfIo = new NodeIO().registerExtensions(ALL_EXTENSIONS);
async function prepareGlbForBlender(id, srcPath) {
  const doc = await gltfIo.read(srcPath);
  let fixed = 0;
  for (const m of doc.getRoot().listMeshes()) {
    for (const p of m.listPrimitives()) {
      const n = p.getAttribute('NORMAL');
      if (!n) continue;
      // `getElement` and `setElement` also decode and encode quantized normals.
      const v = [0, 0, 0];
      for (let i = 0; i < n.getCount(); i++) {
        n.getElement(i, v);
        const length = Math.hypot(...v);
        if (Number.isFinite(length) && length >= 1e-6) continue;
        n.setElement(i, [0, 1, 0]);
        fixed++;
      }
    }
  }
  if (!fixed) return srcPath;
  const cleanPath = path.join(TMP_DIR, `clean_${id}.glb`);
  await gltfIo.write(cleanPath, doc);
  console.log(`   [sanitize] Replaced ${fixed} non-finite or zero-length NORMAL(s) in ${id}.glb -> ${cleanPath}`);
  return cleanPath;
}

const preparedGlbs = new Map();
/** The GLB that every render of vessel `id` must use. It is checked and repaired once for each run. */
function glbForBlender(id) {
  let glb = preparedGlbs.get(id);
  if (!glb) preparedGlbs.set(id, (glb = prepareGlbForBlender(id, path.join(KEILIM_DIR, `${id}.glb`))));
  return glb;
}

function makeBatchRenderScript(jobs) {
  return /* js */ `
const jobs = ${JSON.stringify(jobs)};

function clearScene() {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  for (const m of Array.from(D.meshes)) if (m.users === 0) D.meshes.remove(m);
  for (const mat of Array.from(D.materials)) if (mat.users === 0) D.materials.remove(mat);
  for (const img of Array.from(D.images)) if (img.users === 0) D.images.remove(img);
  for (const l of Array.from(D.lights)) if (l.users === 0) D.lights.remove(l);
  for (const cam of Array.from(D.cameras)) if (cam.users === 0) D.cameras.remove(cam);
  for (const w of Array.from(D.worlds)) if (w.users === 0) D.worlds.remove(w);
}

function transformPoint(m, p) {
  return [
    m[0][0] * p[0] + m[0][1] * p[1] + m[0][2] * p[2] + m[0][3],
    m[1][0] * p[0] + m[1][1] * p[1] + m[1][2] * p[2] + m[1][3],
    m[2][0] * p[0] + m[2][1] * p[1] + m[2][2] * p[2] + m[2][3],
  ];
}

function computeBounds(objs) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  let found = false;
  for (const o of objs) {
    if (o.type !== 'MESH' || !o.bound_box) continue;
    const m = o.matrix_world;
    for (let k = 0; k < 8; k++) {
      const c = o.bound_box[k];
      const pt = transformPoint(m, [c[0], c[1], c[2]]);
      if (pt[0] < minX) minX = pt[0];
      if (pt[1] < minY) minY = pt[1];
      if (pt[2] < minZ) minZ = pt[2];
      if (pt[0] > maxX) maxX = pt[0];
      if (pt[1] > maxY) maxY = pt[1];
      if (pt[2] > maxZ) maxZ = pt[2];
      found = true;
    }
  }
  if (!found) return { minX: -0.5, minY: -0.5, minZ: 0, maxX: 0.5, maxY: 0.5, maxZ: 1 };
  return { minX, minY, minZ, maxX, maxY, maxZ };
}

function lookAtEuler(loc, target) {
  // Blender camera looks along -Z with +Y up.
  let fx = target[0] - loc[0], fy = target[1] - loc[1], fz = target[2] - loc[2];
  const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
  const yaw = Math.atan2(fy, fx) - Math.PI * 0.5;
  const pitch = Math.asin(Math.max(-1, Math.min(1, fz))) + Math.PI * 0.5;
  return [pitch, 0.0, yaw];
}

const out = [];
for (const job of jobs) {
  clearScene();
  bpy.ops.import_scene.gltf({ filepath: job.glb });
  C.view_layer.update();

  const imported = Array.from(D.objects).filter((o) => o.type === 'MESH');
  const roots = Array.from(D.objects).filter((o) => !o.parent);
  const bb = computeBounds(imported);
  const cx = (bb.minX + bb.maxX) * 0.5;
  const cy = (bb.minY + bb.maxY) * 0.5;
  for (const r of roots) {
    r.location = [r.location[0] - cx, r.location[1] - cy, r.location[2] - bb.minZ];
  }
  C.view_layer.update();

  const dx = Math.max(0.02, bb.maxX - bb.minX);
  const dy = Math.max(0.02, bb.maxY - bb.minY);
  const dz = Math.max(0.02, bb.maxZ - bb.minZ);
  const R = Math.max(0.05, 0.5 * Math.hypot(dx, dy, dz));
  const cz = dz * 0.48;

  // Warm museum studio world + matte Jerusalem limestone pedestal floor at z = 0
  const world = D.worlds.new('StudioWorld');
  world.use_nodes = true;
  const bg = world.node_tree.nodes.get('Background');
  bg.inputs.get('Color').default_value = [0.16, 0.145, 0.125, 1.0];
  bg.inputs.get('Strength').default_value = 0.85;
  C.scene.world = world;

  bpy.ops.mesh.primitive_plane_add({ size: R * 14.0, location: [0, 0, 0] });
  const floor = C.view_layer.objects.active;
  floor.name = 'studio_floor';
  const fMat = D.materials.new('studio_stone');
  fMat.use_nodes = true;
  const fBsdf = fMat.node_tree.nodes.get('Principled BSDF');
  fBsdf.inputs.get('Base Color').default_value = [0.58, 0.53, 0.46, 1.0];
  fBsdf.inputs.get('Roughness').default_value = 0.88;
  floor.data.materials.append(fMat);

  // Scale-invariant 3-point museum softboxes (energy proportional to R^2 so every vessel gets identical exposure!)
  const addSoftbox = (name, loc, color, powerFactor, sizeFactor) => {
    const ld = D.lights.new(name, { type: 'AREA' });
    ld.color = color;
    ld.energy = powerFactor * R * R;
    ld.size = sizeFactor * R;
    const lo = D.objects.new(name, ld);
    lo.location = loc;
    lo.rotation_euler = lookAtEuler(loc, [0, 0, cz]);
    C.scene.collection.objects.link(lo);
  };
  addSoftbox('KeySoftbox', [1.85 * R, -2.25 * R, 2.25 * R], [1.0, 0.90, 0.76], 48.0, 1.6);
  addSoftbox('CoolFill', [-2.25 * R, -1.25 * R, 1.45 * R], [0.80, 0.88, 1.0], 24.0, 2.0);
  addSoftbox('WarmRim', [-0.85 * R, 2.05 * R, 2.55 * R], [1.0, 0.96, 0.88], 34.0, 1.4);

  // 3/4 hero camera framing bounding sphere cleanly with ~15% breathing margin
  const az = (-32 * Math.PI) / 180;
  const el = (22 * Math.PI) / 180;
  const dist = R * 3.15;
  const camLoc = [
    dist * Math.cos(el) * Math.sin(az),
    -dist * Math.cos(el) * Math.cos(az),
    cz + dist * Math.sin(el),
  ];
  const camData = D.cameras.new('HeroCam');
  camData.lens = 50.0;
  camData.clip_start = Math.max(0.002, R * 0.02);
  camData.clip_end = Math.max(100.0, R * 40.0);
  const camObj = D.objects.new('HeroCam', camData);
  camObj.location = camLoc;
  camObj.rotation_euler = lookAtEuler(camLoc, [0, 0, cz]);
  C.scene.collection.objects.link(camObj);
  C.scene.camera = camObj;

  C.scene.render.engine = 'CYCLES';
  C.scene.cycles.device = 'CPU';
  C.scene.cycles.samples = job.samples;
  C.scene.cycles.use_denoising = job.denoise !== false;
  if (job.denoise !== false) C.scene.cycles.denoiser = 'OPENIMAGEDENOISE';
  C.scene.view_settings.view_transform = 'AgX';
  C.scene.view_settings.exposure = 0.25;
  C.scene.render.resolution_x = job.width;
  C.scene.render.resolution_y = job.height;
  C.scene.render.resolution_percentage = 100;
  C.scene.render.image_settings.file_format = 'PNG';
  C.scene.render.filepath = job.out;

  bpy.ops.render.render({ write_still: true });
  out.push({ id: job.id, out: job.out, radius: Number(R.toFixed(3)), meshes: imported.length });
}
return out;
`;
}

function escapeXml(s) {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function labelSvg(text, width, height) {
  return Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${width}" height="${height}" fill="#1b1814"/>
  <text x="8" y="${Math.round(height * 0.68)}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${Math.max(11, Math.round(height * 0.48))}" fill="#e8dcc4">${escapeXml(text)}</text>
</svg>`);
}

async function composeContactSheet(items, outPath) {
  const cols = 9;
  const rows = Math.ceil(items.length / cols);
  const tileW = 240;
  const tileH = 180;
  const capH = 26;
  const cellW = tileW + 8;
  const cellH = tileH + capH + 8;
  const totalW = cols * cellW + 8;
  const totalH = rows * cellH + 8;

  const layers = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const left = 8 + col * cellW;
    const top = 8 + row * cellH;
    const imgBuf = await sharp(it.out).resize(tileW, tileH, { fit: 'cover' }).png().toBuffer();
    layers.push({ input: imgBuf, left, top });
    layers.push({ input: labelSvg(it.id, tileW, capH), left, top: top + tileH });
  }
  await sharp({
    create: { width: totalW, height: totalH, channels: 3, background: { r: 16, g: 14, b: 12 } },
  })
    .composite(layers)
    .png()
    .toFile(outPath);
}

async function composeRawCompare(pairs, outPath) {
  const tileW = 512;
  const tileH = 384;
  const capH = 32;
  const gap = 12;
  const totalW = tileW * 2 + gap * 3;
  const totalH = pairs.length * (tileH + capH + gap) + gap;
  const layers = [];
  for (let r = 0; r < pairs.length; r++) {
    const p = pairs[r];
    const top = gap + r * (tileH + capH + gap);
    const rawBuf = await sharp(p.raw).resize(tileW, tileH).png().toBuffer();
    const oidnBuf = await sharp(p.oidn).resize(tileW, tileH).png().toBuffer();
    layers.push({ input: rawBuf, left: gap, top });
    layers.push({ input: labelSvg(`${p.id} — Raw Undenoised (${p.samples} spp)`, tileW, capH), left: gap, top: top + tileH });
    layers.push({ input: oidnBuf, left: gap * 2 + tileW, top });
    layers.push({ input: labelSvg(`${p.id} — OIDN 2.5.0 Denoised (${p.samples} spp)`, tileW, capH), left: gap * 2 + tileW, top: top + tileH });
  }
  await sharp({
    create: { width: totalW, height: totalH, channels: 3, background: { r: 16, g: 14, b: 12 } },
  })
    .composite(layers)
    .png()
    .toFile(outPath);
}

async function main() {
  await fs.mkdir(RENDERS_DIR, { recursive: true });
  await fs.mkdir(HEROES_DIR, { recursive: true });

  const hasPack = fsSync.existsSync(KEILIM_DIR) && fsSync.readdirSync(KEILIM_DIR).some((f) => f.endsWith('.glb'));
  if (!hasPack || opts.reexport) {
    console.log(`Exporting all 51 Keilim GLBs into ${PACK_DIR}...`);
    execFileSync(process.execPath, [
      path.join(ROOT, 'scripts/export-engine-pack.mjs'),
      '--eras=',
      '--all-keilim',
      '--no-meshopt',
      '--textures=png',
      `--out=${PACK_DIR}`,
    ], { stdio: 'inherit', cwd: ROOT });
  }

  const allFiles = (await fs.readdir(KEILIM_DIR)).filter((f) => f.endsWith('.glb')).sort();
  const allIds = allFiles.map((f) => f.slice(0, -4));
  let selectedIds = allIds;
  if (opts.keilim === 'core') selectedIds = CORE_KEILIM.filter((id) => allIds.includes(id));
  else if (opts.keilim !== 'all') selectedIds = opts.keilim.split(',').map((s) => s.trim()).filter((id) => allIds.includes(id));
  if (!selectedIds.length) throw new Error(`No matching Keilim found for --keilim=${opts.keilim}`);

  console.log(`Rendering ${selectedIds.length} Keilim via Blender 5.3 CPU Cycles + OIDN 2.5.0 (${WIDTH}x${HEIGHT}, ${BATCH_SAMPLES} spp)...`);
  try {
    const rendered = [];
    const CHUNK = 17;
    for (let i = 0; i < selectedIds.length; i += CHUNK) {
      const slice = selectedIds.slice(i, i + CHUNK);
      const jobs = [];
      for (const id of slice) jobs.push({
        id,
        glb: await glbForBlender(id),
        out: path.join(RENDERS_DIR, `${id}.png`),
        width: WIDTH,
        height: HEIGHT,
        samples: BATCH_SAMPLES,
        denoise: true,
      });
      const jsPath = path.join(TMP_DIR, `batch_${i}.js`);
      fsSync.writeFileSync(jsPath, makeBatchRenderScript(jobs));
      runBa(['session.reset']);
      const res = runBa(['script.run', '--root', TMP_DIR, '--path', jsPath, '--timeout_ms', '420000']);
      console.log(`   Chunk ${Math.floor(i / CHUNK) + 1}/${Math.ceil(selectedIds.length / CHUNK)} (${slice.length} vessels): ${res.slice(0, 160)}`);
      for (const j of jobs) rendered.push({ id: j.id, out: j.out });
    }

    const coreToHero = CORE_KEILIM.filter((id) => selectedIds.includes(id));
    if (coreToHero.length) {
      console.log(`Rendering ${coreToHero.length} high-res Core Sacred Keilim hero stills (${HERO_W}x${HERO_H}, ${HERO_SAMPLES} spp)...`);
      const heroJobs = [];
      for (const id of coreToHero) heroJobs.push({
        id,
        glb: await glbForBlender(id),
        out: path.join(HEROES_DIR, `${id}.png`),
        width: HERO_W,
        height: HERO_H,
        samples: HERO_SAMPLES,
        denoise: true,
      });
      const heroJs = path.join(TMP_DIR, 'heroes.js');
      fsSync.writeFileSync(heroJs, makeBatchRenderScript(heroJobs));
      runBa(['session.reset']);
      runBa(['script.run', '--root', TMP_DIR, '--path', heroJs, '--timeout_ms', '420000']);
      console.log(`   Saved hero portraits in ${HEROES_DIR}`);
    }

    if (opts['raw-compare']) {
      console.log('Rendering Raw Undenoised vs OIDN 2.5.0 comparison (menorah & aron_habris)...');
      const cmpIds = ['menorah', 'aron_habris'].filter((id) => allIds.includes(id));
      const cmpJobs = [];
      for (const id of cmpIds) {
        const glb = await glbForBlender(id);
        cmpJobs.push({ id, glb, out: path.join(TMP_DIR, `cmp_${id}_raw.png`), width: 640, height: 480, samples: 16, denoise: false });
        cmpJobs.push({ id, glb, out: path.join(TMP_DIR, `cmp_${id}_oidn.png`), width: 640, height: 480, samples: 16, denoise: true });
      }
      const cmpJs = path.join(TMP_DIR, 'raw_compare.js');
      fsSync.writeFileSync(cmpJs, makeBatchRenderScript(cmpJobs));
      runBa(['session.reset']);
      runBa(['script.run', '--root', TMP_DIR, '--path', cmpJs, '--timeout_ms', '300000']);
      const pairs = cmpIds.map((id) => ({
        id,
        samples: 16,
        raw: path.join(TMP_DIR, `cmp_${id}_raw.png`),
        oidn: path.join(TMP_DIR, `cmp_${id}_oidn.png`),
      }));
      const cmpOut = path.join(OUT_DIR, 'raw-vs-oidn-compare.png');
      await composeRawCompare(pairs, cmpOut);
      console.log(`   Saved Raw vs OIDN comparison: ${cmpOut}`);
    }

    const sheetName = selectedIds.length === 51 ? 'keilim-51-contact-sheet.png' : `keilim-${selectedIds.length}-contact-sheet.png`;
    const sheetOut = path.join(OUT_DIR, sheetName);
    await composeContactSheet(rendered, sheetOut);
    console.log(`Saved contact sheet: ${sheetOut}`);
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
