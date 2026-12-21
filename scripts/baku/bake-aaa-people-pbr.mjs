#!/usr/bin/env node
/**
 * Process studio-generated Nano Banana textile/fur sources in `<tmpdir>/aaa-tex-src/`
 * through Baku (`ba texture delight --pbr`) into seamless 512x512 WebP PBR maps
 * in `public/textures/`:
 *   aaa-{sable-fur,suit-wool,silk-kapote,judean-wool,bukharian-fabric}-{albedo,normal}.webp
 *
 * All outputs are native 512x512 lazy-loaded character textures (0 bytes at startup;
 * intentionally NOT added to MOBILE_512_KEYS or vite.config.ts MOBILE_TEXTURES).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC_DIR = path.join(os.tmpdir(), 'aaa-tex-src');
const TEX_DIR = path.join(ROOT, 'public/textures');
/** Scratch folder of this run. `run()` makes it and removes it. */
let TMP_DIR = '';
const QA_DIR = path.join(os.tmpdir(), 'aaa-pbr-qa');
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync('/home/ml/.local/bin/ba') ? '/home/ml/.local/bin/ba' : 'ba');
const BA_ENV = { ...process.env, BAKU_RUNTIME_DIR: process.env.BAKU_RUNTIME_DIR || '/tmp/baku' };

const SPECS = [
  { key: 'aaa-sable-fur', src: 'sable-fur-src.png', strength: 0.72, specSuppress: 0.55, normalGain: 1.45, tileable: true },
  { key: 'aaa-suit-wool', src: 'suit-wool-src.png', strength: 0.72, specSuppress: 0.55, normalGain: 1.05, tileable: true },
  { key: 'aaa-silk-kapote', src: 'silk-kapote-src.png', strength: 0.70, specSuppress: 0.50, normalGain: 1.10, tileable: true },
  { key: 'aaa-judean-wool', src: 'judean-wool-src.png', strength: 0.74, specSuppress: 0.55, normalGain: 1.15, tileable: true },
  { key: 'aaa-bukharian-fabric', src: 'bukharian-fabric-src.png', strength: 0.72, specSuppress: 0.50, normalGain: 1.25, tileable: true },
];

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);

function featherEdges(buf, w, h, ch, feather = 10) {
  const out = Buffer.from(buf);
  for (let y = 0; y < h; y++) {
    for (let d = 0; d < feather; d++) {
      const a = 0.5 * (1 + Math.cos((Math.PI * d) / feather)) * 0.5;
      for (let c = 0; c < ch; c++) {
        const iL = (y * w + d) * ch + c;
        const iR = (y * w + (w - 1 - d)) * ch + c;
        const vL = out[iL];
        const vR = out[iR];
        out[iL] = Math.round(lerp(vL, vR, a));
        out[iR] = Math.round(lerp(vR, vL, a));
      }
    }
  }
  for (let x = 0; x < w; x++) {
    for (let d = 0; d < feather; d++) {
      const a = 0.5 * (1 + Math.cos((Math.PI * d) / feather)) * 0.5;
      for (let c = 0; c < ch; c++) {
        const iT = (d * w + x) * ch + c;
        const iB = ((h - 1 - d) * w + x) * ch + c;
        const vT = out[iT];
        const vB = out[iB];
        out[iT] = Math.round(lerp(vT, vB, a));
        out[iB] = Math.round(lerp(vB, vT, a));
      }
    }
  }
  return out;
}

async function processOne(spec) {
  const srcPath = path.join(SRC_DIR, spec.src);
  const workDir = path.join(TMP_DIR, spec.key);
  const inputPng = path.join(workDir, 'input.png');
  const outDir = path.join(workDir, 'pbr');
  await fs.mkdir(outDir, { recursive: true });
  await sharp(srcPath).resize(512, 512, { fit: 'cover', kernel: 'lanczos3' }).removeAlpha().png().toFile(inputPng);

  execFileSync(BA_BIN, [
    'texture', 'delight', inputPng,
    '--out', outDir, '--pbr',
    '--strength', String(spec.strength),
    '--specular-suppress', String(spec.specSuppress),
  ], { env: BA_ENV, stdio: ['ignore', 'pipe', 'pipe'] });

  const albPath = path.join(outDir, 'albedo.png');
  const albFile = await fs.access(albPath).then(() => albPath, () => inputPng);
  const [aRaw, nRaw] = await Promise.all([
    sharp(albFile).resize(512, 512).removeAlpha().raw().toBuffer({ resolveWithObject: true }),
    sharp(path.join(outDir, 'normal.png')).resize(512, 512).removeAlpha().raw().toBuffer({ resolveWithObject: true }),
  ]);

  const aBuf = spec.tileable ? featherEdges(aRaw.data, 512, 512, 3, 12) : aRaw.data;
  const nFeat = spec.tileable ? featherEdges(nRaw.data, 512, 512, 3, 8) : nRaw.data;
  const nBuf = Buffer.alloc(512 * 512 * 3);
  for (let i = 0; i < 512 * 512; i++) {
    const x = (nFeat[i * 3] / 127.5 - 1) * spec.normalGain;
    const y = (nFeat[i * 3 + 1] / 127.5 - 1) * spec.normalGain;
    const z = 1.0;
    const inv = 1 / Math.hypot(x, y, z);
    nBuf[i * 3] = Math.round(clamp((x * inv) * 0.5 + 0.5) * 255);
    nBuf[i * 3 + 1] = Math.round(clamp((y * inv) * 0.5 + 0.5) * 255);
    nBuf[i * 3 + 2] = Math.round(clamp((z * inv) * 0.5 + 0.5) * 255);
  }

  const outAlb = path.join(TEX_DIR, `${spec.key}-albedo.webp`);
  const outNorm = path.join(TEX_DIR, `${spec.key}-normal.webp`);
  await Promise.all([
    sharp(aBuf, { raw: { width: 512, height: 512, channels: 3 } }).webp({ quality: 86, effort: 6 }).toFile(outAlb),
    sharp(nBuf, { raw: { width: 512, height: 512, channels: 3 } }).webp({ quality: 90, smartSubsample: false, effort: 6 }).toFile(outNorm),
  ]);
  const [sa, sn] = await Promise.all([fs.stat(outAlb), fs.stat(outNorm)]);
  console.log(`  ${spec.key}: albedo=${(sa.size / 1024).toFixed(1)}kB, normal=${(sn.size / 1024).toFixed(1)}kB`);
  return { aBuf, nBuf };
}

async function main() {
  await fs.mkdir(QA_DIR, { recursive: true });
  const tiles = [];
  for (const spec of SPECS) {
    const { aBuf, nBuf } = await processOne(spec);
    const aTile = await sharp(aBuf, { raw: { width: 512, height: 512, channels: 3 } }).resize(256, 256).png().toBuffer();
    const nTile = await sharp(nBuf, { raw: { width: 512, height: 512, channels: 3 } }).resize(256, 256).png().toBuffer();
    tiles.push(aTile, nTile);
  }
  const comp = tiles.map((input, i) => ({
    input,
    left: Math.floor(i / 2) * 256,
    top: (i % 2) * 256,
  }));
  await sharp({ create: { width: SPECS.length * 256, height: 512, channels: 4, background: { r: 16, g: 16, b: 20, alpha: 1 } } })
    .composite(comp)
    .png()
    .toFile(path.join(QA_DIR, 'aaa-people-pbr-qa.png'));
  console.log(`QA sheet: ${path.join(QA_DIR, 'aaa-people-pbr-qa.png')}`);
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
