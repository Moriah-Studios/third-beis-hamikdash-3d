#!/usr/bin/env node
/**
 * Bake photometric PBR companion maps (tangent-space OpenGL Normal + linear RGBA ORMH)
 * for 10 hero surfaces plus `beaten-gold-detail-normal.webp` using Baku (`ba texture delight --pbr`).
 *
 * Original vetted albedo `.webp` files in `public/textures/` are NEVER modified.
 * Outputs:
 *   public/textures/<base>-normal.webp      (1024x1024 RGB, OpenGL +X/+Y/+Z)
 *   public/textures/<base>-ormh.webp        (1024x1024 RGBA: R=AO, G=Roughness mult, B=Metalness, A=Height)
 *   public/textures/beaten-gold-detail-normal.webp (512x512 RGB)
 *   <tmpdir>/baku-hero-qa/tile2x2-*.png    (2x2 tiled QA previews)
 *
 * Usage:
 *   node scripts/baku/bake-hero-pbr.mjs [--only=<base>] [--keep-tmp]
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
const QA_DIR = path.join(os.tmpdir(), 'baku-hero-qa');
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync('/home/ml/.local/bin/ba') ? '/home/ml/.local/bin/ba' : 'ba');
const BA_ENV = { ...process.env, BAKU_RUNTIME_DIR: process.env.BAKU_RUNTIME_DIR || '/tmp/baku' };

const { values: opts } = parseArgs({
  options: {
    only: { type: 'string' },
    'keep-tmp': { type: 'boolean', default: false },
  },
  strict: true,
});

const HERO_SPECS = [
  {
    base: 'gold-cheruvim-relief-v4', size: 1024, strength: 0.65, specSuppress: 0.5,
    metal: 'all', aoMin: 0.42, roughRange: [0.64, 1.0], metalRange: [0.78, 1.0],
    normalGain: 1.35, tileable: true, pom: true,
  },
  {
    base: 'altar-whitewash', size: 1024, strength: 0.80, specSuppress: 0.55,
    metal: 'none', aoMin: 0.62, roughRange: [0.88, 1.0], metalRange: [0, 0],
    normalGain: 1.15, tileable: true, pom: true,
  },
  {
    base: 'jerusalem-marble-wave', size: 1024, strength: 0.72, specSuppress: 0.60,
    metal: 'none', aoMin: 0.50, roughRange: [0.56, 0.98], metalRange: [0, 0],
    normalGain: 1.25, tileable: true, pom: false,
  },
  {
    base: 'avnei-shish-marble', size: 1024, strength: 0.70, specSuppress: 0.60,
    metal: 'none', aoMin: 0.72, roughRange: [0.58, 0.96], metalRange: [0, 0],
    normalGain: 0.85, tileable: true, pom: false,
  },
  {
    base: 'avnei-kachal-marble', size: 1024, strength: 0.70, specSuppress: 0.60,
    metal: 'none', aoMin: 0.72, roughRange: [0.60, 0.96], metalRange: [0, 0],
    normalGain: 0.85, tileable: true, pom: false,
  },
  {
    base: 'avnei-marmora-marble', size: 1024, strength: 0.70, specSuppress: 0.60,
    metal: 'none', aoMin: 0.72, roughRange: [0.60, 0.96], metalRange: [0, 0],
    normalGain: 0.85, tileable: true, pom: false,
  },
  {
    base: 'corinthian-bronze-patina', size: 1024, strength: 0.68, specSuppress: 0.50,
    metal: 'all', aoMin: 0.46, roughRange: [0.56, 1.0], metalRange: [0.72, 1.0],
    normalGain: 1.10, tileable: true, pom: false,
  },
  {
    base: 'lebanon-cedar', size: 1024, strength: 0.78, specSuppress: 0.55,
    metal: 'none', aoMin: 0.48, roughRange: [0.66, 1.0], metalRange: [0, 0],
    normalGain: 1.35, tileable: true, pom: true,
  },
  // Yoma 71b: Paroches uses 4 woven yarns with strictly zero gold thread (metalness = 0).
  {
    base: 'paroches-lion-v4', size: 1024, strength: 0.65, specSuppress: 0.45,
    metal: 'none', aoMin: 0.76, roughRange: [0.86, 1.0], metalRange: [0, 0],
    normalGain: 1.05, tileable: false, pom: false,
  },
  {
    base: 'paroches-eagle-v4', size: 1024, strength: 0.65, specSuppress: 0.45,
    metal: 'none', aoMin: 0.76, roughRange: [0.86, 1.0], metalRange: [0, 0],
    normalGain: 1.05, tileable: false, pom: false,
  },
  // Sacred garments (Bigdei Kehunah): photometric PBR normals + AO/roughness (albedo untouched).
  {
    base: 'tashbetz-linen', size: 512, strength: 0.72, specSuppress: 0.50,
    metal: 'none', aoMin: 0.74, roughRange: [0.84, 1.0], metalRange: [0, 0],
    normalGain: 0.90, tileable: true, pom: false,
  },
  {
    base: 'avnet-embroidery', size: 512, strength: 0.70, specSuppress: 0.45,
    metal: 'none', aoMin: 0.68, roughRange: [0.80, 1.0], metalRange: [0, 0],
    normalGain: 1.10, tileable: true, pom: false,
  },
  {
    base: 'choshen-breastplate', size: 1024, strength: 0.68, specSuppress: 0.55,
    metal: 'all', aoMin: 0.54, roughRange: [0.38, 0.92], metalRange: [0.22, 0.85],
    normalGain: 1.25, tileable: false, pom: false,
  },
];

const DETAIL_SPECS = [
  { base: 'beaten-gold-detail', size: 512, strength: 0.65, specSuppress: 0.50, normalGain: 1.15, tileable: true },
  { base: 'stone-micro-detail', size: 512, strength: 0.72, specSuppress: 0.50, normalGain: 1.35, tileable: true },
  { base: 'skin-micro-detail', size: 512, strength: 0.68, specSuppress: 0.55, normalGain: 0.55, tileable: true },
  { base: 'woven-cloth-detail', size: 512, strength: 0.70, specSuppress: 0.50, normalGain: 0.95, tileable: true },
];

const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;

/** Smoothly mirror-blend opposite wrap edges over `feather` px so tiled maps show zero border seam. */
function featherSeam(buf, w, h, feather = 4) {
  const out = new Float32Array(buf);
  for (let y = 0; y < h; y++) {
    for (let d = 0; d < feather; d++) {
      const a = 0.25 * (1 + Math.cos((Math.PI * d) / feather));
      const iL = y * w + d;
      const iR = y * w + (w - 1 - d);
      const vL = out[iL];
      const vR = out[iR];
      out[iL] = lerp(vL, vR, a);
      out[iR] = lerp(vR, vL, a);
    }
  }
  for (let x = 0; x < w; x++) {
    for (let d = 0; d < feather; d++) {
      const a = 0.25 * (1 + Math.cos((Math.PI * d) / feather));
      const iT = d * w + x;
      const iB = (h - 1 - d) * w + x;
      const vT = out[iT];
      const vB = out[iB];
      out[iT] = lerp(vT, vB, a);
      out[iB] = lerp(vB, vT, a);
    }
  }
  return out;
}

/** Build a 2x2 tiled PNG QA contact sheet for seamless border verification. */
async function writeTile2x2(rawBuf, w, h, channels, outPath) {
  const half = Math.floor(w / 2);
  const tile = await sharp(rawBuf, { raw: { width: w, height: h, channels } })
    .resize(half, half)
    .png()
    .toBuffer();
  await sharp({
    create: { width: half * 2, height: half * 2, channels, background: { r: 0, g: 0, b: 0, alpha: 1 } },
  })
    .composite([
      { input: tile, left: 0, top: 0 },
      { input: tile, left: half, top: 0 },
      { input: tile, left: 0, top: half },
      { input: tile, left: half, top: half },
    ])
    .png()
    .toFile(outPath);
}

function runDelight(inputPng, outDir, strength, specSuppress) {
  execFileSync(BA_BIN, [
    'texture', 'delight', inputPng,
    '--out', outDir, '--pbr',
    '--strength', String(strength),
    '--specular-suppress', String(specSuppress),
  ], { env: BA_ENV, stdio: ['ignore', 'pipe', 'pipe'] });
}

function computeStats(arr, w, h) {
  const n = w * h;
  let mn = Infinity;
  let mx = -Infinity;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const v = arr[i];
    if (v < mn) mn = v;
    if (v > mx) mx = v;
    sum += v;
  }
  return { min: mn, max: mx, span: Math.max(1e-6, mx - mn), mean: sum / n };
}

function buildNormalRgb(nRaw, w, h, gain, tileable) {
  const nC = nRaw.info.channels;
  let nx = new Float32Array(w * h);
  let ny = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    nx[i] = (nRaw.data[i * nC] / 127.5 - 1) * gain;
    ny[i] = (nRaw.data[i * nC + 1] / 127.5 - 1) * gain;
  }
  if (tileable) {
    nx = featherSeam(nx, w, h, 4);
    ny = featherSeam(ny, w, h, 4);
  }
  const rgb = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    const x = nx[i];
    const y = ny[i];
    const z = 1.0;
    const len = Math.hypot(x, y, z) || 1;
    rgb[i * 3] = Math.round(clamp((x / len) * 0.5 + 0.5) * 255);
    rgb[i * 3 + 1] = Math.round(clamp((y / len) * 0.5 + 0.5) * 255);
    rgb[i * 3 + 2] = Math.round(clamp((z / len) * 0.5 + 0.5) * 255);
  }
  return rgb;
}

async function bakeHero(spec) {
  const srcPath = path.join(TEX_DIR, `${spec.base}.webp`);
  const workDir = path.join(TMP_DIR, spec.base);
  const inputPng = path.join(workDir, 'input.png');
  const outDir = path.join(workDir, 'pbr');
  await fs.mkdir(outDir, { recursive: true });
  await sharp(srcPath).resize(spec.size, spec.size, { kernel: 'lanczos3' }).removeAlpha().png().toFile(inputPng);

  runDelight(inputPng, outDir, spec.strength, spec.specSuppress);

  const [nRaw, cRaw, rRaw, hRaw] = await Promise.all([
    sharp(path.join(outDir, 'normal.png')).raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true }),
    sharp(path.join(outDir, 'cavity.png')).raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true }),
    sharp(path.join(outDir, 'roughness.png')).raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true }),
    sharp(path.join(outDir, 'height.png')).raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true }),
  ]);

  const { width: w, height: h } = nRaw.info;
  const normalBuf = buildNormalRgb(nRaw, w, h, spec.normalGain, spec.tileable);

  let aoArr = new Float32Array(w * h);
  let rArr = new Float32Array(w * h);
  let hArr = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    aoArr[i] = cRaw.data[i * cRaw.info.channels] / 255;
    rArr[i] = rRaw.data[i * rRaw.info.channels] / 255;
    hArr[i] = hRaw.data[i * hRaw.info.channels] / 255;
  }
  if (spec.tileable) {
    aoArr = featherSeam(aoArr, w, h, 4);
    rArr = featherSeam(rArr, w, h, 4);
    hArr = featherSeam(hArr, w, h, 4);
  }
  const aoSt = computeStats(aoArr, w, h);
  const rSt = computeStats(rArr, w, h);
  const hSt = computeStats(hArr, w, h);

  const ormhBuf = Buffer.alloc(w * h * 4);
  const ormhVis = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    const aoNorm = clamp((aoArr[i] - aoSt.min) / aoSt.span);
    const rNorm = clamp((rArr[i] - rSt.min) / rSt.span);
    const hNorm = clamp((hArr[i] - hSt.min) / hSt.span);

    const ao = lerp(spec.aoMin, 1.0, Math.pow(aoNorm, 0.85));
    let rough = lerp(spec.roughRange[0], spec.roughRange[1], rNorm);
    let metal = 0;
    if (spec.metal === 'all') {
      metal = lerp(spec.metalRange[0], spec.metalRange[1], aoNorm);
      rough = clamp(rough + (1 - aoNorm) * 0.25, spec.roughRange[0], spec.roughRange[1]);
    }
    const oB = Math.round(clamp(ao) * 255);
    const rB = Math.round(clamp(rough) * 255);
    const mB = Math.round(clamp(metal) * 255);
    const hB = spec.pom ? Math.round(clamp(hNorm) * 255) : 255;
    ormhBuf[i * 4] = oB;
    ormhBuf[i * 4 + 1] = rB;
    ormhBuf[i * 4 + 2] = mB;
    ormhBuf[i * 4 + 3] = hB;
    ormhVis[i * 3] = oB;
    ormhVis[i * 3 + 1] = rB;
    ormhVis[i * 3 + 2] = mB;
  }

  const normalOut = path.join(TEX_DIR, `${spec.base}-normal.webp`);
  const ormhOut = path.join(TEX_DIR, `${spec.base}-ormh.webp`);
  await sharp(normalBuf, { raw: { width: w, height: h, channels: 3 } })
    .webp({ quality: 90, smartSubsample: false, effort: 6 })
    .toFile(normalOut);
  await sharp(ormhBuf, { raw: { width: w, height: h, channels: 4 } })
    .webp({ quality: 82, alphaQuality: 80, smartSubsample: false, effort: 6 })
    .toFile(ormhOut);

  await Promise.all([
    writeTile2x2(normalBuf, w, h, 3, path.join(QA_DIR, `tile2x2-${spec.base}-normal.png`)),
    writeTile2x2(ormhVis, w, h, 3, path.join(QA_DIR, `tile2x2-${spec.base}-ormh.png`)),
  ]);

  const [ns, os] = await Promise.all([fs.stat(normalOut), fs.stat(ormhOut)]);
  console.log(`  ${spec.base}: normal=${(ns.size / 1024).toFixed(1)} kB, ormh=${(os.size / 1024).toFixed(1)} kB`);
}

async function bakeDetail(spec) {
  const srcPath = path.join(TEX_DIR, `${spec.base}.webp`);
  const workDir = path.join(TMP_DIR, spec.base);
  const inputPng = path.join(workDir, 'input.png');
  const outDir = path.join(workDir, 'pbr');
  await fs.mkdir(outDir, { recursive: true });
  await sharp(srcPath).resize(spec.size, spec.size, { kernel: 'lanczos3' }).removeAlpha().png().toFile(inputPng);

  runDelight(inputPng, outDir, spec.strength, spec.specSuppress);
  const nRaw = await sharp(path.join(outDir, 'normal.png')).raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = nRaw.info;
  const normalBuf = buildNormalRgb(nRaw, w, h, spec.normalGain, spec.tileable);
  const normalOut = path.join(TEX_DIR, `${spec.base}-normal.webp`);
  await sharp(normalBuf, { raw: { width: w, height: h, channels: 3 } })
    .webp({ quality: 94, smartSubsample: false, effort: 6 })
    .toFile(normalOut);
  await writeTile2x2(normalBuf, w, h, 3, path.join(QA_DIR, `tile2x2-${spec.base}-normal.png`));
  const ns = await fs.stat(normalOut);
  console.log(`  ${spec.base}-normal: ${(ns.size / 1024).toFixed(1)} kB`);
}

async function main() {
  await fs.mkdir(QA_DIR, { recursive: true });
  try {
    const selected = opts.only ? HERO_SPECS.filter((s) => s.base === opts.only) : HERO_SPECS;
    for (const spec of selected) {
      await bakeHero(spec);
    }
    const details = opts.only ? DETAIL_SPECS.filter((s) => s.base === opts.only) : DETAIL_SPECS;
    for (const d of details) {
      await bakeDetail(d);
    }
    console.log(`\nDone. QA contact sheets in ${QA_DIR}`);
  } finally {
    // Stateless CLI `ba texture delight` does not keep a warm daemon; ensure none lingers.
    try {
      execFileSync(BA_BIN, ['session.shutdown'], { env: BA_ENV, stdio: 'ignore' });
    } catch {
      // no active session to shut down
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
