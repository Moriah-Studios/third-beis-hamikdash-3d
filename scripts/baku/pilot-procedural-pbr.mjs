#!/usr/bin/env node
/**
 * 4D Clifford-torus mathematically seamless procedural PBR material pilot via headless Blender 5.3 CPU Cycles
 * (strictly `scene.cycles.device = 'CPU'`, clean `session.shutdown` on exit, NEVER modifies vetted `public/textures/`).
 *
 * Why Blender 5.3 CPU Cycles instead of Material Maker v1.8 on Linux CI/headless hosts:
 *   Material Maker v1.8 Linux archive
 *   (URL: https://github.com/RodZill4/material-maker/releases/download/1.8/material_maker_1_8_linux.tar.gz,
 *    SHA-256: 8e8eb7050e75086cfafeb4ddc0b09c4fe117f529693e611d6fccca1651e913b3, Godot Engine v4.7.2)
 *   empirically requires an X11/Wayland display server or Xvfb to compile & execute GPU shader graphs:
 *   its `--headless` dummy display driver writes 0 output files and segfaults after reading base libraries.
 *   Blender 5.3 CPU Cycles runs 100% headless with zero display server, and 4D Clifford-torus UV projection
 *   `(r*cos(2pi*u), r*sin(2pi*u), r*cos(2pi*v), W=r*sin(2pi*v))` produces exact mathematically periodic tiling.
 *
 * Materials synthesized (pilot output -> <tmpdir>/pbr-pilot-out/):
 *   - corinthian-bronze-patina (Nechoshes Mutz'hav: burnished golden-bronze ridges, dark oxidized bronze crevices)
 *   - beaten-sanctuary-gold    (Zahav Tahor: hand-beaten planishing hammer dimples + fine brushed sheen)
 *   - copper-kiyor-patina      (Mar'os HaTzov'os: warm mirror-burnished rose-copper bronze + subtle hammered basin ripples)
 *
 * Usage:
 *   node scripts/baku/pilot-procedural-pbr.mjs [--only=<comma-list>] [--size=1024] [--out=<tmpdir>/pbr-pilot-out] [--qa-dir=<tmpdir>/pbr-pilot-qa] [--skip-qa]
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
const SESSION = 'pbr-pilot';
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync('/home/ml/.local/bin/ba') ? '/home/ml/.local/bin/ba' : 'ba');
const BA_ENV = { ...process.env, BAKU_RUNTIME_DIR: process.env.BAKU_RUNTIME_DIR || '/tmp/baku' };

const ALL_MATERIALS = [
  {
    name: 'corinthian-bronze-patina',
    label: 'Corinthian Bronze Patina',
    normalStrength: 1.6,
    compareBase: 'corinthian-bronze-patina',
    compareHasOrmh: true,
    compareHasNormal: true,
  },
  {
    name: 'beaten-sanctuary-gold',
    label: 'Beaten Sanctuary Gold',
    normalStrength: 1.1,
    compareBase: 'beaten-gold-detail',
    compareHasOrmh: false,
    compareHasNormal: true,
  },
  {
    name: 'copper-kiyor-patina',
    label: 'Copper Kiyor Patina',
    normalStrength: 1.3,
    compareBase: null,
    compareHasOrmh: false,
    compareHasNormal: false,
  },
];

const { values: opts } = parseArgs({
  options: {
    only: { type: 'string' },
    size: { type: 'string', default: '1024' },
    out: { type: 'string', default: path.join(os.tmpdir(), 'pbr-pilot-out') },
    'qa-dir': { type: 'string', default: path.join(os.tmpdir(), 'pbr-pilot-qa') },
    'skip-qa': { type: 'boolean', default: false },
  },
  strict: false,
});

const SIZE = Number(opts.size);
if (![512, 1024, 2048].includes(SIZE)) {
  throw new Error(`--size must be 512, 1024, or 2048 (received ${opts.size})`);
}
const OUT_DIR = path.resolve(opts.out);
const QA_DIR = path.resolve(opts['qa-dir']);
const SELECTED = opts.only
  ? ALL_MATERIALS.filter((m) => opts.only.split(',').map((s) => s.trim()).includes(m.name))
  : ALL_MATERIALS;
if (!SELECTED.length) throw new Error(`No matching pilot material for --only=${opts.only}`);

function runBa(args, timeoutMs = 300000) {
  return execFileSync(BA_BIN, ['--session', SESSION, ...args], {
    env: BA_ENV,
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
  }).trim();
}

/**
 * Exact periodic Scharr tangent-space OpenGL Normal (+X right, +Y up = -dH/dy, +Z outward)
 * computed directly from a 16-bit grayscale height PNG wrapping seamlessly across all edges.
 */
async function packNormalOrmhAndTile(spec, rawDir, outDir, qaDir) {
  const albPath = path.join(rawDir, `${spec.name}_alb.png`);
  const hgtPath = path.join(rawDir, `${spec.name}_hgt.png`);
  const aoPath = path.join(rawDir, `${spec.name}_ao.png`);
  const rghPath = path.join(rawDir, `${spec.name}_rgh.png`);
  const metPath = path.join(rawDir, `${spec.name}_met.png`);

  const hRaw = await sharp(hgtPath).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = hRaw.info.width;
  const H = hRaw.info.height;
  const hCh = hRaw.info.channels;
  const is16 = hRaw.info.depth === 'ushort';
  const hDiv = is16 ? 65535.0 : 255.0;
  const hBuf = is16
    ? new Uint16Array(hRaw.data.buffer, hRaw.data.byteOffset, W * H * hCh)
    : hRaw.data;
  const hAt = (x, y) => {
    const xx = (x + W) % W;
    const yy = (y + H) % H;
    return hBuf[(yy * W + xx) * hCh] / hDiv;
  };

  const nrmData = Buffer.alloc(W * H * 3);
  const gain = spec.normalStrength * (W / 128.0);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const hTL = hAt(x - 1, y - 1), hT = hAt(x, y - 1), hTR = hAt(x + 1, y - 1);
      const hL = hAt(x - 1, y), hR = hAt(x + 1, y);
      const hBL = hAt(x - 1, y + 1), hB = hAt(x, y + 1), hBR = hAt(x + 1, y + 1);
      // Periodic Scharr gradient in image coords (+x right, +y down)
      const dX = ((3 * hTR + 10 * hR + 3 * hBR) - (3 * hTL + 10 * hL + 3 * hBL)) / 32.0;
      const dY = ((3 * hBL + 10 * hB + 3 * hBR) - (3 * hTL + 10 * hT + 3 * hTR)) / 32.0;
      // OpenGL tangent-space: +X right = -dH/dx, +Y up = +dH/dy_image (i.e. -dH/dy_uv), +Z out
      let nx = -dX * gain;
      let ny = dY * gain;
      let nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      const idx = (y * W + x) * 3;
      nrmData[idx] = Math.round(Math.max(0, Math.min(255, (nx * 0.5 + 0.5) * 255)));
      nrmData[idx + 1] = Math.round(Math.max(0, Math.min(255, (ny * 0.5 + 0.5) * 255)));
      nrmData[idx + 2] = Math.round(Math.max(0, Math.min(255, (nz * 0.5 + 0.5) * 255)));
    }
  }

  const readGray8 = async (p) => {
    const r = await sharp(p).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { buf: r.data, ch: r.info.channels };
  };
  const [aoR, rghR, metR] = await Promise.all([readGray8(aoPath), readGray8(rghPath), readGray8(metPath)]);
  const ormhData = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    ormhData[i * 4 + 0] = aoR.buf[i * aoR.ch];
    ormhData[i * 4 + 1] = rghR.buf[i * rghR.ch];
    ormhData[i * 4 + 2] = metR.buf[i * metR.ch];
    ormhData[i * 4 + 3] = Math.round(hAt(i % W, Math.floor(i / W)) * 255);
  }

  const albOut = path.join(outDir, `${spec.name}.webp`);
  const nrmOut = path.join(outDir, `${spec.name}-normal.webp`);
  const ormhOut = path.join(outDir, `${spec.name}-ormh.webp`);
  await sharp(albPath).removeAlpha().webp({ quality: 92 }).toFile(albOut);
  await sharp(nrmData, { raw: { width: W, height: H, channels: 3 } }).webp({ lossless: true }).toFile(nrmOut);
  await sharp(ormhData, { raw: { width: W, height: H, channels: 4 } }).webp({ lossless: true, exact: true }).toFile(ormhOut);

  // Build 2x2 tiled seam-check preview (albedo left + normal right, 512px each half -> 1024x512)
  const tileHalf = 256;
  const albTile = await sharp(albOut).resize(tileHalf, tileHalf).toBuffer();
  const nrmTile = await sharp(nrmOut).resize(tileHalf, tileHalf).toBuffer();
  const tileOut = path.join(qaDir, `tile2x2-${spec.name}.png`);
  await sharp({
    create: { width: tileHalf * 4, height: tileHalf * 2, channels: 3, background: { r: 24, g: 24, b: 24 } },
  })
    .composite([
      { input: albTile, left: 0, top: 0 },
      { input: albTile, left: tileHalf, top: 0 },
      { input: albTile, left: 0, top: tileHalf },
      { input: albTile, left: tileHalf, top: tileHalf },
      { input: nrmTile, left: tileHalf * 2, top: 0 },
      { input: nrmTile, left: tileHalf * 3, top: 0 },
      { input: nrmTile, left: tileHalf * 2, top: tileHalf },
      { input: nrmTile, left: tileHalf * 3, top: tileHalf },
    ])
    .png()
    .toFile(tileOut);

  // Also save PNG copies for clean Cycles A/B re-import
  await sharp(nrmData, { raw: { width: W, height: H, channels: 3 } }).png().toFile(path.join(rawDir, `${spec.name}_nrm_gl.png`));
  return { albOut, nrmOut, ormhOut, tileOut };
}

function makeBakeScript(names, size) {
  return /* js */ `
const rawDir = ${JSON.stringify(TMP_DIR)};
const names = ${JSON.stringify(names)};
const SIZE = ${size};
const TAU = Math.PI * 2;

function clearScene() {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  for (const m of Array.from(D.meshes)) if (m.users === 0) D.meshes.remove(m);
  for (const mat of Array.from(D.materials)) if (mat.users === 0) D.materials.remove(mat);
  for (const img of Array.from(D.images)) if (img.users === 0) D.images.remove(img);
}

/**
 * Project flat [0,1]x[0,1] UVs onto a 4D Clifford torus (Vec3=(r*cos(2pi*u), r*sin(2pi*u), r*cos(2pi*v)), W=r*sin(2pi*v)).
 * Every 4D Noise / 4D Voronoi texture evaluated at (Vec3, W) tiles 100% seamlessly across both U and V edges!
 */
function buildTorus4D(nt, radius) {
  const tc = nt.nodes.new('ShaderNodeTexCoord');
  const sep = nt.nodes.new('ShaderNodeSeparateXYZ');
  nt.links.new(tc.outputs.get('UV'), sep.inputs.get('Vector'));

  const makeTrig = (srcOut, op) => {
    const mul = nt.nodes.new('ShaderNodeMath');
    mul.operation = 'MULTIPLY';
    mul.inputs[1].default_value = TAU;
    nt.links.new(srcOut, mul.inputs[0]);
    const tr = nt.nodes.new('ShaderNodeMath');
    tr.operation = op;
    nt.links.new(mul.outputs.get('Value'), tr.inputs[0]);
    const sc = nt.nodes.new('ShaderNodeMath');
    sc.operation = 'MULTIPLY';
    sc.inputs[1].default_value = radius;
    nt.links.new(tr.outputs.get('Value'), sc.inputs[0]);
    return sc.outputs.get('Value');
  };

  const uCos = makeTrig(sep.outputs.get('X'), 'COSINE');
  const uSin = makeTrig(sep.outputs.get('X'), 'SINE');
  const vCos = makeTrig(sep.outputs.get('Y'), 'COSINE');
  const vSin = makeTrig(sep.outputs.get('Y'), 'SINE');

  const comb = nt.nodes.new('ShaderNodeCombineXYZ');
  nt.links.new(uCos, comb.inputs.get('X'));
  nt.links.new(uSin, comb.inputs.get('Y'));
  nt.links.new(vCos, comb.inputs.get('Z'));
  return { vec: comb.outputs.get('Vector'), w: vSin };
}

function addNoise4D(nt, t4, scale, detail, roughness) {
  const n = nt.nodes.new('ShaderNodeTexNoise');
  n.noise_dimensions = '4D';
  n.inputs.get('Scale').default_value = scale;
  n.inputs.get('Detail').default_value = detail;
  n.inputs.get('Roughness').default_value = roughness;
  nt.links.new(t4.vec, n.inputs.get('Vector'));
  nt.links.new(t4.w, n.inputs.get('W'));
  return n;
}

function addVoronoi4D(nt, t4, scale, feature = 'F1', smoothness = 0.25) {
  const v = nt.nodes.new('ShaderNodeTexVoronoi');
  v.voronoi_dimensions = '4D';
  v.feature = feature;
  v.inputs.get('Scale').default_value = scale;
  if (feature === 'SMOOTH_F1') v.inputs.get('Smoothness').default_value = smoothness;
  nt.links.new(t4.vec, v.inputs.get('Vector'));
  nt.links.new(t4.w, v.inputs.get('W'));
  return v;
}

function makeRange(nt, src, f0, f1, t0, t1) {
  const m = nt.nodes.new('ShaderNodeMapRange');
  m.clamp = true;
  m.inputs.get('From Min').default_value = f0;
  m.inputs.get('From Max').default_value = f1;
  m.inputs.get('To Min').default_value = t0;
  m.inputs.get('To Max').default_value = t1;
  nt.links.new(src, m.inputs.get('Value'));
  return m.outputs.get('Result');
}

function makeMath(nt, op, a, bValOrSock, cValOrSock = null) {
  const m = nt.nodes.new('ShaderNodeMath');
  m.operation = op;
  if (typeof a === 'number') m.inputs[0].default_value = a;
  else nt.links.new(a, m.inputs[0]);
  if (bValOrSock !== null && bValOrSock !== undefined) {
    if (typeof bValOrSock === 'number') m.inputs[1].default_value = bValOrSock;
    else nt.links.new(bValOrSock, m.inputs[1]);
  }
  if (cValOrSock !== null && cValOrSock !== undefined) {
    if (typeof cValOrSock === 'number') m.inputs[2].default_value = cValOrSock;
    else nt.links.new(cValOrSock, m.inputs[2]);
  }
  return m.outputs.get('Value');
}

function makeRampColor(nt, src, c0, c1, p0 = 0.25, p1 = 0.80) {
  const r = nt.nodes.new('ShaderNodeValToRGB');
  r.color_ramp.elements[0].position = p0;
  r.color_ramp.elements[0].color = [...c0, 1.0];
  r.color_ramp.elements[1].position = p1;
  r.color_ramp.elements[1].color = [...c1, 1.0];
  nt.links.new(src, r.inputs.get('Fac'));
  return r.outputs.get('Color');
}

function buildGraph(nt, matName) {
  if (matName === 'corinthian-bronze-patina') {
    const tA = buildTorus4D(nt, 1.0);
    const tB = buildTorus4D(nt, 2.0);
    const hammer = addVoronoi4D(nt, tA, 5.2, 'SMOOTH_F1', 0.30);
    const castVar = addNoise4D(nt, tA, 3.2, 8.0, 0.65);
    const microPit = addNoise4D(nt, tB, 9.0, 10.0, 0.72);
    const h1 = makeMath(nt, 'MULTIPLY_ADD', hammer.outputs.get('Distance'), -0.58, 0.78);
    const h2 = makeMath(nt, 'MULTIPLY_ADD', castVar.outputs.get('Fac'), 0.48, h1);
    const hRaw = makeMath(nt, 'MULTIPLY_ADD', microPit.outputs.get('Fac'), 0.22, h2);
    const height = makeRange(nt, hRaw, 0.32, 1.28, 0.0, 1.0);
    // Warm golden-bronze burnished ridges vs antique dark oxidized bronze crevices (Nechoshes Mutz'hav)
    const albedo = makeRampColor(nt, height, [0.28, 0.16, 0.06], [0.76, 0.52, 0.24], 0.22, 0.80);
    const ao = makeRange(nt, height, 0.05, 0.62, 0.45, 1.0);
    const rough = makeRange(nt, height, 0.10, 0.90, 0.56, 0.26);
    const metal = makeRange(nt, height, 0.08, 0.68, 0.86, 0.96);
    return { albedo, height, ao, rough, metal };
  }
  if (matName === 'beaten-sanctuary-gold') {
    const tA = buildTorus4D(nt, 1.0);
    const tB = buildTorus4D(nt, 2.5);
    const dimpleLg = addVoronoi4D(nt, tA, 4.6, 'SMOOTH_F1', 0.34);
    const dimpleSm = addVoronoi4D(nt, tB, 5.5, 'F1', 0.15);
    const brush = addNoise4D(nt, tB, 14.0, 6.0, 0.58);
    const h1 = makeMath(nt, 'MULTIPLY_ADD', dimpleLg.outputs.get('Distance'), -0.62, 0.82);
    const h2 = makeMath(nt, 'MULTIPLY_ADD', dimpleSm.outputs.get('Distance'), -0.18, h1);
    const hRaw = makeMath(nt, 'MULTIPLY_ADD', brush.outputs.get('Fac'), 0.14, h2);
    const height = makeRange(nt, hRaw, 0.16, 0.92, 0.0, 1.0);
    const albedo = makeRampColor(nt, height, [0.68, 0.48, 0.16], [0.92, 0.72, 0.28], 0.18, 0.82);
    const ao = makeRange(nt, height, 0.0, 0.65, 0.74, 1.0);
    const rough = makeRange(nt, height, 0.05, 0.95, 0.40, 0.20);
    const metal = makeRange(nt, height, 0.0, 1.0, 0.95, 1.0);
    return { albedo, height, ao, rough, metal };
  }
  // copper-kiyor-patina (Mar'os HaTzov'os mirror-burnished rose-copper bronze)
  const tA = buildTorus4D(nt, 1.0);
  const tB = buildTorus4D(nt, 2.0);
  const ripple = addVoronoi4D(nt, tA, 4.2, 'SMOOTH_F1', 0.42);
  const mineral = addNoise4D(nt, tA, 2.8, 7.0, 0.62);
  const micro = addNoise4D(nt, tB, 11.0, 6.0, 0.55);
  const h1 = makeMath(nt, 'MULTIPLY_ADD', ripple.outputs.get('Distance'), -0.45, 0.72);
  const h2 = makeMath(nt, 'MULTIPLY_ADD', mineral.outputs.get('Fac'), 0.36, h1);
  const hRaw = makeMath(nt, 'MULTIPLY_ADD', micro.outputs.get('Fac'), 0.16, h2);
  const height = makeRange(nt, hRaw, 0.28, 1.08, 0.0, 1.0);
  const albedo = makeRampColor(nt, height, [0.38, 0.18, 0.12], [0.82, 0.46, 0.30], 0.20, 0.82);
  const ao = makeRange(nt, height, 0.0, 0.60, 0.58, 1.0);
  const rough = makeRange(nt, height, 0.10, 0.90, 0.44, 0.18);
  const metal = makeRange(nt, height, 0.05, 0.75, 0.90, 0.98);
  return { albedo, height, ao, rough, metal };
}

clearScene();
C.scene.render.engine = 'CYCLES';
C.scene.cycles.device = 'CPU';
C.scene.cycles.samples = 4;
C.scene.cycles.use_denoising = false;
C.scene.cycles.use_adaptive_sampling = false;
C.scene.render.bake.margin = 0;
C.scene.render.bake.use_clear = true;
// IMPORTANT: Standard view transform for noiseless Emission channel baking!
C.scene.view_settings.view_transform = 'Raw';

bpy.ops.mesh.primitive_plane_add({ size: 2.0, location: [0, 0, 0] });
const plane = C.view_layer.objects.active;
plane.name = 'bake_plane';

const done = {};
for (const matName of names) {
  const mat = D.materials.new(matName + '_proc');
  mat.use_nodes = true;
  const nt = mat.node_tree;
  for (const n of Array.from(nt.nodes)) nt.nodes.remove(n);
  const out = nt.nodes.new('ShaderNodeOutputMaterial');
  const emit = nt.nodes.new('ShaderNodeEmission');
  nt.links.new(emit.outputs.get('Emission'), out.inputs.get('Surface'));
  const channels = buildGraph(nt, matName);

  const bakeNode = nt.nodes.new('ShaderNodeTexImage');
  bakeNode.name = '__target__';
  for (const n of Array.from(nt.nodes)) n.select = false;
  bakeNode.select = true;
  nt.nodes.active = bakeNode;

  plane.data.materials.clear();
  plane.data.materials.append(mat);
  bpy.ops.object.select_all({ action: 'DESELECT' });
  plane.select_set(true);
  C.view_layer.objects.active = plane;

  const bakeOne = async (suffix, socket, srgb, bitDepth) => {
    const img = D.images.new(matName + '_' + suffix, { width: SIZE, height: SIZE, alpha: false, float_buffer: bitDepth === 16 });
    img.colorspace_settings.name = srgb ? 'sRGB' : 'Non-Color';
    bakeNode.image = img;
    nt.links.new(socket, emit.inputs.get('Color'));
    bpy.ops.object.bake({ type: 'EMIT' });
    const p = rawDir + '/' + matName + '_' + suffix + '.png';
    await ba.image.save({ image: img.name, path: p, raw: true, bit_depth: bitDepth });
    D.images.remove(img);
    return p;
  };

  await bakeOne('alb', channels.albedo, true, 8);
  await bakeOne('hgt', channels.height, false, 16);
  await bakeOne('ao', channels.ao, false, 8);
  await bakeOne('rgh', channels.rough, false, 8);
  await bakeOne('met', channels.metal, false, 8);
  done[matName] = true;
}
return done;
`;
}

function makeAbSheetScript(abRows, qaPath) {
  return /* js */ `
const rows = ${JSON.stringify(abRows)};
const outPath = ${JSON.stringify(qaPath)};

function clearScene() {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  for (const m of Array.from(D.meshes)) if (m.users === 0) D.meshes.remove(m);
  for (const mat of Array.from(D.materials)) if (mat.users === 0) D.materials.remove(mat);
  for (const img of Array.from(D.images)) if (img.users === 0) D.images.remove(img);
}

function makeMatFromMaps(name, cfg) {
  const mat = D.materials.new(name);
  mat.use_nodes = true;
  const nt = mat.node_tree;
  const bsdf = nt.nodes.get('Principled BSDF');
  const tc = nt.nodes.new('ShaderNodeTexCoord');
  const mp = nt.nodes.new('ShaderNodeMapping');
  mp.inputs.get('Scale').default_value = [cfg.tile, cfg.tile, 1.0];
  nt.links.new(tc.outputs.get('UV'), mp.inputs.get('Vector'));

  if (cfg.alb) {
    const tA = nt.nodes.new('ShaderNodeTexImage');
    tA.image = D.images.load(cfg.alb);
    tA.image.colorspace_settings.name = 'sRGB';
    nt.links.new(mp.outputs.get('Vector'), tA.inputs.get('Vector'));
    nt.links.new(tA.outputs.get('Color'), bsdf.inputs.get('Base Color'));
  } else {
    bsdf.inputs.get('Base Color').default_value = [0.90, 0.70, 0.27, 1.0];
  }
  if (cfg.ormh) {
    const tO = nt.nodes.new('ShaderNodeTexImage');
    tO.image = D.images.load(cfg.ormh);
    tO.image.colorspace_settings.name = 'Non-Color';
    nt.links.new(mp.outputs.get('Vector'), tO.inputs.get('Vector'));
    const sep = nt.nodes.new('ShaderNodeSeparateColor');
    nt.links.new(tO.outputs.get('Color'), sep.inputs.get('Color'));
    nt.links.new(sep.outputs.get('Green'), bsdf.inputs.get('Roughness'));
    nt.links.new(sep.outputs.get('Blue'), bsdf.inputs.get('Metallic'));
  } else {
    bsdf.inputs.get('Metallic').default_value = cfg.metallic;
    bsdf.inputs.get('Roughness').default_value = cfg.roughness;
  }
  if (cfg.nrm) {
    const tN = nt.nodes.new('ShaderNodeTexImage');
    tN.image = D.images.load(cfg.nrm);
    tN.image.colorspace_settings.name = 'Non-Color';
    nt.links.new(mp.outputs.get('Vector'), tN.inputs.get('Vector'));
    const nm = nt.nodes.new('ShaderNodeNormalMap');
    nm.inputs.get('Strength').default_value = cfg.nrmStrength;
    nt.links.new(tN.outputs.get('Color'), nm.inputs.get('Color'));
    nt.links.new(nm.outputs.get('Normal'), bsdf.inputs.get('Normal'));
  }
  return mat;
}

clearScene();
C.scene.render.engine = 'CYCLES';
C.scene.cycles.device = 'CPU';
C.scene.cycles.samples = 24;
C.scene.cycles.use_denoising = true;
C.scene.cycles.denoiser = 'OPENIMAGEDENOISE';
C.scene.view_settings.view_transform = 'AgX';

const world = D.worlds.new('PbrQaWorld'); world.use_nodes = true;
world.node_tree.nodes.get('Background').inputs.get('Color').default_value = [0.22, 0.21, 0.19, 1.0];
world.node_tree.nodes.get('Background').inputs.get('Strength').default_value = 0.7;
C.scene.world = world;

const mkArea = (name, loc, rot, energy, size, col) => {
  const ld = D.lights.new(name, { type: 'AREA' });
  ld.energy = energy; ld.size = size; ld.color = col;
  const lo = D.objects.new(name, ld);
  lo.location = loc; lo.rotation_euler = rot;
  C.scene.collection.objects.link(lo);
};
mkArea('Key', [5.0, -5.0, 5.5], [0.78, 0.0, 0.72], 420.0, 3.6, [1.0, 0.92, 0.80]);
mkArea('Fill', [-5.5, -3.5, 3.8], [1.05, 0.0, -0.95], 160.0, 4.5, [0.78, 0.88, 1.0]);
mkArea('Rim', [-1.5, 5.0, 5.0], [-0.85, 0.0, 0.25], 200.0, 3.5, [1.0, 0.96, 0.88]);

const views = [];
for (let i = 0; i < rows.length; i++) {
  const r = rows[i];
  const xOff = i * 24.0;
  // Build beveled sphere + 2x2 tiled architectural slab side-by-side per slot
  bpy.ops.mesh.primitive_uv_sphere_add({ segments: 48, ring_count: 24, radius: 0.72, location: [xOff - 0.78, 0, 0.72] });
  const sph = C.view_layer.objects.active;
  sph.name = 'sph_' + i;
  sph.data.polygons.foreach_set('use_smooth', new Array(sph.data.polygons.length).fill(true));
  sph.data.update();
  const mat = makeMatFromMaps('mat_' + i, r);
  sph.data.materials.append(mat);

  bpy.ops.mesh.primitive_plane_add({ size: 1.55, location: [xOff + 0.82, 0, 0.78], rotation: [Math.PI / 2, 0, 0] });
  const slab = C.view_layer.objects.active;
  slab.name = 'slab_' + i;
  const solid = slab.modifiers.new('Solidify', 'SOLIDIFY');
  solid.thickness = 0.08;
  bpy.ops.object.modifier_apply({ modifier: 'Solidify' });
  const matSlab = makeMatFromMaps('mat_slab_' + i, { ...r, tile: 2.0 });
  slab.data.materials.append(matSlab);

  views.push({
    label: r.label,
    location: [xOff + 0.05, -3.55, 1.38],
    target: [xOff + 0.05, 0, 0.74],
    lens: 48,
  });
}
await ba.render.contact_sheet({ path: outPath, preset: 'scene', tile_width: 460, tile_height: 310, views });
return { tiles: views.length };
`;
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(QA_DIR, { recursive: true });

  console.log(`1) Baking ${SELECTED.length} mathematically seamless 4D Clifford-torus PBR graphs at ${SIZE}x${SIZE} via Blender 5.3 CPU Cycles...`);
  const bakeJs = path.join(TMP_DIR, 'bake_pbr.js');
  fsSync.writeFileSync(bakeJs, makeBakeScript(SELECTED.map((m) => m.name), SIZE));
  try {
    runBa(['session.reset']);
    console.log(runBa(['script.run', '--root', TMP_DIR, '--path', bakeJs, '--timeout_ms', '300000']));

    console.log('2) Computing exact periodic Scharr OpenGL normals + packing linear RGBA ORMH + 2x2 tile previews...');
    const packed = new Map();
    for (const spec of SELECTED) {
      const res = await packNormalOrmhAndTile(spec, TMP_DIR, OUT_DIR, QA_DIR);
      packed.set(spec.name, res);
      console.log(`   Packed ${spec.name}: albedo + OpenGL normal + linear ORMH + tile2x2`);
    }

    if (!opts['skip-qa']) {
      console.log('3) Rendering Blender 5.3 CPU Cycles + OIDN 2.5.0 A/B comparison sheet...');
      const abRows = [];
      for (const spec of SELECTED) {
        if (spec.compareBase) {
          const curAlb = path.join(TMP_DIR, `cur_${spec.compareBase}_alb.png`);
          const curNrm = path.join(TMP_DIR, `cur_${spec.compareBase}_nrm.png`);
          const curOrmh = path.join(TMP_DIR, `cur_${spec.compareBase}_ormh.png`);
          await sharp(path.join(TEX_DIR, `${spec.compareBase}.webp`)).png().toFile(curAlb);
          if (spec.compareHasNormal) {
            await sharp(path.join(TEX_DIR, `${spec.compareBase}-normal.webp`)).png().toFile(curNrm);
          }
          if (spec.compareHasOrmh) {
            await sharp(path.join(TEX_DIR, `${spec.compareBase}-ormh.webp`)).png().toFile(curOrmh);
          }
          abRows.push({
            label: `${spec.label} (A: Current)`,
            alb: spec.compareBase === 'beaten-gold-detail' ? null : curAlb,
            nrm: spec.compareHasNormal ? curNrm : null,
            ormh: spec.compareHasOrmh ? curOrmh : null,
            metallic: 0.96,
            roughness: 0.28,
            tile: 1.0,
            nrmStrength: 1.0,
          });
        }
        abRows.push({
          label: `${spec.label} (B: 4D Pilot)`,
          alb: path.join(TMP_DIR, `${spec.name}_alb.png`),
          nrm: path.join(TMP_DIR, `${spec.name}_nrm_gl.png`),
          ormh: path.join(TMP_DIR, `${spec.name}_ormh_tmp.png`),
          metallic: 0.95,
          roughness: 0.30,
          tile: 1.0,
          nrmStrength: 1.0,
        });
        await sharp(packed.get(spec.name).ormhOut).png().toFile(path.join(TMP_DIR, `${spec.name}_ormh_tmp.png`));
      }
      const qaJs = path.join(TMP_DIR, 'render_ab.js');
      const tmpSheet = path.join(TMP_DIR, 'pbr-pilot-ab-sheet.png');
      fsSync.writeFileSync(qaJs, makeAbSheetScript(abRows, tmpSheet));
      runBa(['session.reset']);
      console.log(runBa(['script.run', '--root', TMP_DIR, '--path', qaJs, '--timeout_ms', '300000']));
      await fs.copyFile(tmpSheet, path.join(QA_DIR, 'pbr-pilot-ab-sheet.png'));
      console.log(`Saved A/B sheet: ${path.join(QA_DIR, 'pbr-pilot-ab-sheet.png')}`);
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
