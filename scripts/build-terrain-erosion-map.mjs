#!/usr/bin/env node
// Run with node scripts/build-terrain-erosion-map.mjs. RGB are linear masks,
// and alpha is signed relief biased by 128. Image rows run north to south.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { createServer } from 'vite';

const ROOT = resolve(import.meta.dirname, '..');
const OUTPUT = resolve(ROOT, 'public/textures/jerusalem-erosion-mask.webp');
const QA_DIR = '/tmp/erosion-qa';
const SIZE = 1024;
const COUNT = SIZE * SIZE;
const SPAN = 4800;
const X_MIN = -2459.52;
const Z_MIN = -2400;
const CELL = SPAN / SIZE;
const TAPER = 35;
const ROAD_HALF_WIDTH = 22;
const APPROACH_MARGIN = 14;
const DROPLETS = 1_500_000;
const THERMAL_PASSES = 40;

const xAt = (column) => X_MIN + (column + 0.5) * CELL;
const zAt = (row) => Z_MIN + (row + 0.5) * CELL;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
function smoothstep(x) {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

async function loadTerrain() {
  const scenePath = resolve(ROOT, 'src/engine/scene.ts');
  const vite = await createServer({
    root: ROOT,
    configFile: false,
    server: { middlewareMode: true, watch: null, ws: false },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    plugins: [{
      name: 'expose-terrain-apron-width',
      enforce: 'pre',
      transform(code, id, options) {
        if (id === scenePath && options?.ssr) {
          // Expose the private constant in this offline SSR module only.
          return code.replace(/^const APRON_WIDTH\b/m, 'export const APRON_WIDTH');
        }
      },
    }],
  });
  try {
    const { terrainHeightAt, MOUNT_APPROACHES, PLATFORM_HALF, APRON_WIDTH, modernPerimeter } =
      await vite.ssrLoadModule('/src/engine/scene.ts');
    assert.ok(Number.isFinite(PLATFORM_HALF) && Number.isFinite(APRON_WIDTH), 'Missing platform dimensions');
    const apron = Math.max(145, PLATFORM_HALF + APRON_WIDTH);
    const rectangles = [
      [-apron, apron, -apron, apron], // Har HaBayis and apron
      [-195, 160, -290, 290], // Herodian enclosure
      [-125, -45, 800, 880], // Shiloach Pool
      [-275, -195, -290, -212], // Struthion Pool
      [-40, 155, 260, 460], // Ir David
      [-78, 78, 315, 370], // Givati moat
    ];
    for (const approach of MOUNT_APPROACHES) {
      const alongMin = Math.min(approach.from, approach.to) - APPROACH_MARGIN;
      const alongMax = Math.max(approach.from, approach.to) + APPROACH_MARGIN;
      const acrossMin = approach.cross - approach.halfWidth - APPROACH_MARGIN;
      const acrossMax = approach.cross + approach.halfWidth + APPROACH_MARGIN;
      rectangles.push(approach.axis === 'x'
        ? [alongMin, alongMax, acrossMin, acrossMax]
        : [acrossMin, acrossMax, alongMin, alongMax]);
    }
    const road = modernPerimeter(true);
    const base = new Float32Array(COUNT);
    const weight = new Float32Array(COUNT);
    let frozen = 0;
    for (let row = 0; row < SIZE; row++) {
      const z = zAt(row);
      for (let column = 0; column < SIZE; column++) {
        const x = xAt(column);
        const i = row * SIZE + column;
        base[i] = terrainHeightAt(x, z);
        let distance = TAPER;
        for (const [x0, x1, z0, z1] of rectangles) {
          const dx = Math.max(0, x0 - x, x - x1);
          const dz = Math.max(0, z0 - z, z - z1);
          if (dx < distance && dz < distance) distance = Math.min(distance, Math.hypot(dx, dz));
        }
        const nearest = road.nearest(x, z, ROAD_HALF_WIDTH + TAPER);
        if (nearest) distance = Math.min(distance, nearest.distance - ROAD_HALF_WIDTH);
        weight[i] = smoothstep(distance / TAPER);
        if (weight[i] === 0) frozen++;
      }
    }
    assert.ok(frozen > 0 && frozen < COUNT, 'Expected both frozen and erodible terrain');
    return { base, weight, frozen };
  } finally {
    await vite.close();
  }
}

function seededRandom(seed) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 0x100000000;
  };
}

function erosionBrush(radius) {
  const offsets = [];
  const coefficients = [];
  let sum = 0;
  for (let z = -radius; z <= radius; z++) {
    for (let x = -radius; x <= radius; x++) {
      const coefficient = 1 - Math.hypot(x, z) / radius;
      if (coefficient > 0) {
        offsets.push(z * SIZE + x);
        coefficients.push(coefficient);
        sum += coefficient;
      }
    }
  }
  return {
    offsets: Int32Array.from(offsets),
    coefficients: Float32Array.from(coefficients, (value) => value / sum),
  };
}

function hydraulicErosion(height, weight) {
  const radius = 3;
  const { offsets, coefficients } = erosionBrush(radius);
  const flux = new Float32Array(COUNT);
  const random = seededRandom(0x40d20e45);
  const inertia = 0.24;
  const evaporation = 0.027;
  const edge = SIZE - radius;
  const deposit = (i, fraction, sediment) => {
    const amount = fraction * sediment * weight[i];
    height[i] += amount;
    return amount;
  };

  for (let drop = 0; drop < DROPLETS; drop++) {
    let x = radius + random() * (edge - radius);
    let z = radius + random() * (edge - radius);
    let dx = 0;
    let dz = 0;
    let speed = 1;
    let water = 1;
    let sediment = 0;
    for (let step = 0; step < 105 && water > 0.05; step++) {
      const ix = x | 0;
      const iz = z | 0;
      const i = iz * SIZE + ix;
      const u = x - ix;
      const v = z - iz;
      const nw = height[i];
      const ne = height[i + 1];
      const sw = height[i + SIZE];
      const se = height[i + SIZE + 1];
      const north = nw + (ne - nw) * u;
      const south = sw + (se - sw) * u;
      const oldHeight = north + (south - north) * v;
      dx = dx * inertia - ((ne - nw) * (1 - v) + (se - sw) * v) * (1 - inertia);
      dz = dz * inertia - (south - north) * (1 - inertia);
      const length = Math.sqrt(dx * dx + dz * dz);
      if (length < 1e-6) break;
      dx /= length;
      dz /= length;

      const a = (1 - u) * (1 - v);
      const b = u * (1 - v);
      const c = (1 - u) * v;
      const d = u * v;
      flux[i] += water * a;
      flux[i + 1] += water * b;
      flux[i + SIZE] += water * c;
      flux[i + SIZE + 1] += water * d;

      const nextX = x + dx;
      const nextZ = z + dz;
      if (nextX < radius || nextX >= edge || nextZ < radius || nextZ >= edge) break;
      const j = (nextZ | 0) * SIZE + (nextX | 0);
      const nextU = nextX - (nextX | 0);
      const nextV = nextZ - (nextZ | 0);
      const nextNorth = height[j] + (height[j + 1] - height[j]) * nextU;
      const nextSouth = height[j + SIZE] + (height[j + SIZE + 1] - height[j + SIZE]) * nextU;
      const fall = oldHeight - (nextNorth + (nextSouth - nextNorth) * nextV);
      const capacity = Math.max(fall, 0.025) * speed * water * 1.7;
      if (fall <= 0 || sediment > capacity) {
        const available = fall <= 0 ? Math.min(-fall, sediment) : 0.24 * (sediment - capacity);
        sediment -= deposit(i, a, available) + deposit(i + 1, b, available)
          + deposit(i + SIZE, c, available) + deposit(i + SIZE + 1, d, available);
        // A droplet that cannot spill from a basin ends its path here.
        if (fall <= 0 && available < -fall) break;
      } else {
        const available = Math.min(0.11 * (capacity - sediment), fall, 0.65);
        for (let k = 0; k < offsets.length; k++) {
          const cell = i + offsets[k];
          const amount = available * coefficients[k] * weight[cell];
          height[cell] -= amount;
          sediment += amount;
        }
      }
      speed = Math.sqrt(Math.max(0.04, Math.min(20.25, speed * speed + fall * 1.8)));
      water *= 1 - evaporation;
      x = nextX;
      z = nextZ;
    }
  }
  return flux;
}

function thermalErosion(height, weight) {
  const dryHeight = height.slice();
  const change = new Float32Array(COUNT);
  const orthogonal = Math.tan(38 * Math.PI / 180) * CELL;
  const diagonal = orthogonal * Math.SQRT2;

  function transfer(i, j, threshold) {
    const difference = height[i] - height[j];
    const excess = Math.abs(difference) - threshold;
    if (excess <= 0) return;
    // The two endpoints exchange the same mass. A pinned endpoint seals the edge.
    const amount = Math.sign(difference) * excess * 0.1 * Math.min(weight[i], weight[j]);
    change[i] -= amount;
    change[j] += amount;
  }

  for (let pass = 0; pass < THERMAL_PASSES; pass++) {
    change.fill(0);
    for (let row = 0; row < SIZE; row++) {
      for (let column = 0; column < SIZE; column++) {
        const i = row * SIZE + column;
        if (weight[i] === 0) continue;
        // Process each undirected edge once against the previous pass's heights.
        if (column + 1 < SIZE) transfer(i, i + 1, orthogonal);
        if (row + 1 === SIZE) continue;
        transfer(i, i + SIZE, orthogonal);
        if (column > 0) transfer(i, i + SIZE - 1, diagonal);
        if (column + 1 < SIZE) transfer(i, i + SIZE + 1, diagonal);
      }
    }
    for (let i = 0; i < COUNT; i++) height[i] += change[i];
  }

  // Signed delta identifies both thermal detachment and its downslope deposits.
  for (let i = 0; i < COUNT; i++) dryHeight[i] = height[i] - dryHeight[i];
  return dryHeight;
}

function smoothRelief(relief) {
  // A separable binomial filter preserves signed heights in metres. Smooth
  // before measuring curvature so isolated droplet marks do not dominate it.
  const kernel = [1, 8, 28, 56, 70, 56, 28, 8, 1];
  const radius = 4;
  const horizontal = new Float32Array(COUNT);
  const smoothed = new Float32Array(COUNT);
  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const x = Math.max(0, Math.min(SIZE - 1, column + k));
        sum += relief[row * SIZE + x] * kernel[k + radius];
      }
      horizontal[row * SIZE + column] = sum / 256;
    }
  }
  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const z = Math.max(0, Math.min(SIZE - 1, row + k));
        sum += horizontal[z * SIZE + column] * kernel[k + radius];
      }
      smoothed[row * SIZE + column] = sum / 256;
    }
  }
  return smoothed;
}

async function packChannels(base, height, weight, flux, talus) {
  const signals = Array.from({ length: 4 }, () => Buffer.alloc(COUNT));
  const [drainageMask, bedrockMask, talusMask, gullyMask] = signals;
  gullyMask.fill(128);
  const relief = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    assert.ok(Number.isFinite(height[i]) && Number.isFinite(flux[i]), `Invalid simulation at texel ${i}`);
    relief[i] = height[i] - base[i];
    if (weight[i] === 0) assert.equal(relief[i], 0, `Frozen height changed at texel ${i}`);
  }

  const smoothed = smoothRelief(relief);
  const reliefRadius = 3;
  for (let row = 0; row < SIZE; row++) {
    const north = Math.max(0, row - 1);
    const south = Math.min(SIZE - 1, row + 1);
    const reliefNorth = Math.max(0, row - reliefRadius) * SIZE;
    const reliefSouth = Math.min(SIZE - 1, row + reliefRadius) * SIZE;
    for (let column = 0; column < SIZE; column++) {
      const i = row * SIZE + column;
      if (weight[i] === 0) continue;
      const west = Math.max(0, column - 1);
      const east = Math.min(SIZE - 1, column + 1);
      const w = row * SIZE + west;
      const e = row * SIZE + east;
      const n = north * SIZE + column;
      const s = south * SIZE + column;
      const crossFlux = (flux[w] + flux[e] + flux[n] + flux[s]) * 0.25;
      const drainage = Math.log1p(Math.max(0, (0.7 * flux[i] + 0.3 * crossFlux) - 4) / 5) / Math.log1p(60);
      const slopeX = (base[e] - base[w]) / (CELL * (east - west));
      const slopeZ = (base[s] - base[n]) / (CELL * (south - north));
      const grade = Math.hypot(slopeX, slopeZ);
      const erosion = Math.max(0, -relief[i], -talus[i]);
      const exposure = smoothstep((grade - 0.12) / 0.36) * (1 - Math.exp(-erosion / 0.25));
      const scree = 1 - Math.exp(-Math.max(0, talus[i]) / 0.24);

      drainageMask[i] = Math.round(255 * clamp01(drainage));
      bedrockMask[i] = Math.round(255 * exposure);
      talusMask[i] = Math.round(255 * scree);

      const reliefWest = row * SIZE + Math.max(0, column - reliefRadius);
      const reliefEast = row * SIZE + Math.min(SIZE - 1, column + reliefRadius);
      const neighbors = smoothed[reliefNorth + column] + smoothed[reliefSouth + column]
        + smoothed[reliefWest] + smoothed[reliefEast];
      const curvature = smoothed[i] - 0.25 * neighbors;
      const incision = Math.min(0, smoothed[i]) * 0.08;
      gullyMask[i] = Math.round(128 + 120 * Math.tanh((curvature + incision) / 0.85));
    }
  }

  // Suppress droplet-scale noise before encoding. Filter the planes separately
  // so relief is never treated as opacity and thin scree deposits stay visible.
  const sigmas = [1.3, 1.3, 0.8, 2.5];
  const [drainage, bedrock, scree, gully] = await Promise.all(signals.map((signal, i) =>
    sharp(signal, { raw: { width: SIZE, height: SIZE, channels: 1 } })
      .blur(sigmas[i]).greyscale().raw().toBuffer()));
  const rgba = Buffer.alloc(COUNT * 4);
  const reliefStep = 12;
  for (let i = 0; i < COUNT; i++) {
    const offset = i * 4;
    // Reapply the taper after filtering. The extra RGB falloff at the pin edge
    // limits chroma spill from WebP's subsampling into protected texels.
    const w = weight[i];
    const rgbWeight = w * w;
    rgba[offset] = Math.round(rgbWeight * drainage[i]);
    rgba[offset + 1] = Math.round(rgbWeight * bedrock[i]);
    rgba[offset + 2] = Math.round(rgbWeight * scree[i]);
    // Quantize relief symmetrically around neutral to fit the texture budget.
    const deviation = w * (gully[i] - 128);
    const magnitude = Math.max(0, Math.abs(deviation) - 4);
    rgba[offset + 3] = 128 + Math.sign(deviation) * reliefStep * Math.round(magnitude / reliefStep);
  }
  return rgba;
}

function channelStats(data, weight) {
  const histograms = Array.from({ length: 4 }, () => new Uint32Array(256));
  const frozenMax = [0, 0, 0, 0];
  const centerMax = [0, 0, 0, 0];
  for (let i = 0; i < COUNT; i++) {
    const center = Math.abs(xAt(i % SIZE)) <= 110 && Math.abs(zAt(Math.floor(i / SIZE))) <= 110;
    if (center) assert.equal(weight[i], 0, 'Center must be pinned');
    for (let ch = 0; ch < 4; ch++) {
      const value = data[i * 4 + ch];
      histograms[ch][value]++;
      if (weight[i] === 0) {
        const deviation = ch === 3 ? Math.abs(value - 128) : value;
        frozenMax[ch] = Math.max(frozenMax[ch], deviation);
        if (center) centerMax[ch] = Math.max(centerMax[ch], deviation);
      }
    }
  }
  const quantile = (histogram, p) => {
    const rank = Math.max(1, Math.ceil(p * COUNT));
    let pixels = 0;
    for (let value = 0; value < 256; value++) {
      pixels += histogram[value];
      if (pixels >= rank) return value;
    }
  };
  return {
    channels: Object.fromEntries(histograms.map((histogram, i) => ['RGBA'[i], {
      min: quantile(histogram, 0),
      p50: quantile(histogram, 0.50),
      p95: quantile(histogram, 0.95),
      max: quantile(histogram, 1),
    }])),
    centerMax,
    frozenMax,
  };
}

async function writeDebugPreview(data) {
  // Four opaque grayscale panels: R G on top, B A below. Alpha is shown as data.
  const width = SIZE * 2;
  const preview = Buffer.alloc(width * width);
  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      const input = (row * SIZE + column) * 4;
      const top = row * width + column;
      const bottom = top + SIZE * width;
      preview[top] = data[input];
      preview[top + SIZE] = data[input + 1];
      preview[bottom] = data[input + 2];
      preview[bottom + SIZE] = data[input + 3];
    }
  }
  await sharp(preview, { raw: { width, height: width, channels: 1 } })
    .png()
    .toFile(resolve(QA_DIR, 'channels.png'));
}

async function main() {
  const start = performance.now();
  const { base, weight, frozen } = await loadTerrain();
  const height = base.slice();
  const flux = hydraulicErosion(height, weight);
  const talus = thermalErosion(height, weight);
  const rgba = await packChannels(base, height, weight, flux, talus);
  await mkdir(QA_DIR, { recursive: true });
  const candidate = resolve(QA_DIR, 'jerusalem-erosion-mask.webp');
  await sharp(rgba, { raw: { width: SIZE, height: SIZE, channels: 4 } })
    .webp({ quality: 88, alphaQuality: 92, smartSubsample: false, effort: 6 })
    .toFile(candidate);

  const original = await readFile(candidate);
  const { data, info } = await sharp(original).raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [SIZE, SIZE, 4]);
  const stats = channelStats(data, weight);
  await writeDebugPreview(data);
  // Match the linear 512px branch of mobileTextures() in vite.config.ts.
  const mobile = await sharp(original)
    .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 78, alphaQuality: 78, smartSubsample: false, effort: 6 })
    .toBuffer({ resolveWithObject: true });
  console.log(JSON.stringify({
    runtimeSeconds: Number(((performance.now() - start) / 1000).toFixed(2)),
    originalBytes: original.length,
    mobileBytes: mobile.data.length,
    frozenTexels: frozen,
    ...stats,
  }, null, 2));

  assert.ok(original.length < 350_000, `Original is ${original.length} bytes`);
  assert.deepEqual([mobile.info.width, mobile.info.height, mobile.info.channels], [512, 512, 4]);
  assert.ok(mobile.data.length < original.length, 'Mobile WebP must be smaller than the original');
  assert.ok(stats.centerMax.every((max, ch) => max <= (ch === 3 ? 3 : 2)),
    `Compressed core is outside the frozen tolerance (RGBA deviation ${stats.centerMax})`);
  assert.ok(stats.channels.R.p95 > 20 && stats.channels.R.max > 120, 'Insufficient drainage signal');
  assert.ok(stats.channels.G.max > 120 && stats.channels.B.max > 120, 'Insufficient bedrock or talus signal');
  assert.ok(stats.channels.A.min < 96 && stats.channels.A.max > 160, 'Relief needs both gullies and ridge lips');
  await writeFile(OUTPUT, original);
}

await main();
