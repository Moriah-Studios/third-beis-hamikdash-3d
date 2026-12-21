/**
 * Pixel-level image diff, linear-light RMSE, brightest-fraction highlight error,
 * and visual triptych utilities backed by `sharp` (zero extra dependencies).
 */
import { createHash } from 'node:crypto';
import { mkdir, readdir } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import sharp from 'sharp';

export const DEFAULT_DIFF_GAIN = 16;

const DIVIDER_RGB = [24, 24, 27];

/** Exact IEC 61966-2-1 sRGB byte (0..255) to linear-light value (0..1). */
export function srgbByteToLinear(byte) {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Precomputed 256-entry sRGB byte to linear-light lookup table. */
export const SRGB_TO_LINEAR = Float64Array.from({ length: 256 }, (_, i) => srgbByteToLinear(i));

function roundTo(value, decimals) {
  if (!Number.isFinite(value)) return null;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function sha256Hex(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function validatePositiveInt(value, label) {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new Error(`${label} must be a positive integer (got ${value})`);
  }
}

function validateRgbBuffer(buf, expectedBytes, label) {
  if (!buf || typeof buf.length !== 'number') {
    throw new Error(`${label} must be a Buffer or Uint8Array`);
  }
  if (buf.length !== expectedBytes) {
    throw new Error(`${label} length mismatch: expected ${expectedBytes} bytes, got ${buf.length}`);
  }
}

/**
 * Compute sRGB and linear-light difference metrics between two packed RGB buffers.
 * Buffer A is the reference used to select the brightest `highlightFraction` pixels
 * by Rec.709 linear luminance.
 */
export function computePixelMetrics(bufA, bufB, width, height, options = {}) {
  validatePositiveInt(width, 'width');
  validatePositiveInt(height, 'height');
  const pixelCount = width * height;
  const channelCount = pixelCount * 3;
  validateRgbBuffer(bufA, channelCount, 'bufA');
  validateRgbBuffer(bufB, channelCount, 'bufB');

  const highlightFraction = options.highlightFraction ?? 0.10;
  const gain = options.gain ?? DEFAULT_DIFF_GAIN;
  const buildDiff = Boolean(options.buildDiff);

  if (!Number.isFinite(highlightFraction) || highlightFraction <= 0 || highlightFraction > 1) {
    throw new Error(`highlightFraction must be in (0, 1] (got ${highlightFraction})`);
  }
  if (!Number.isFinite(gain) || gain <= 0) {
    throw new Error(`gain must be a finite number > 0 (got ${gain})`);
  }

  const sha256A = sha256Hex(bufA);
  const sha256B = sha256Hex(bufB);
  const exactMatch = sha256A === sha256B;

  const diffHist = new Uint32Array(256);
  const lumHist = new Uint32Array(65536);
  const lumBins = new Uint16Array(pixelCount);
  const diffBuffer = buildDiff ? Buffer.allocUnsafe(channelCount) : null;

  let absSum = 0;
  let sqSum = 0;
  let linearSqSum = 0;
  let maxAbsChannelDiff = 0;
  let channelsOver2 = 0;

  for (let p = 0; p < pixelCount; p++) {
    const i = p * 3;
    const rA = bufA[i];
    const gA = bufA[i + 1];
    const bA = bufA[i + 2];
    const rB = bufB[i];
    const gB = bufB[i + 1];
    const bB = bufB[i + 2];

    const dR = Math.abs(rA - rB);
    const dG = Math.abs(gA - gB);
    const dB = Math.abs(bA - bB);

    absSum += dR + dG + dB;
    sqSum += dR * dR + dG * dG + dB * dB;

    if (dR > maxAbsChannelDiff) maxAbsChannelDiff = dR;
    if (dG > maxAbsChannelDiff) maxAbsChannelDiff = dG;
    if (dB > maxAbsChannelDiff) maxAbsChannelDiff = dB;

    if (dR > 2) channelsOver2 += 1;
    if (dG > 2) channelsOver2 += 1;
    if (dB > 2) channelsOver2 += 1;

    diffHist[dR] += 1;
    diffHist[dG] += 1;
    diffHist[dB] += 1;

    const lRA = SRGB_TO_LINEAR[rA];
    const lGA = SRGB_TO_LINEAR[gA];
    const lBA = SRGB_TO_LINEAR[bA];
    const eR = lRA - SRGB_TO_LINEAR[rB];
    const eG = lGA - SRGB_TO_LINEAR[gB];
    const eB = lBA - SRGB_TO_LINEAR[bB];
    linearSqSum += eR * eR + eG * eG + eB * eB;

    const lum = Math.min(1, Math.max(0, 0.2126 * lRA + 0.7152 * lGA + 0.0722 * lBA));
    const bin = Math.round(lum * 65535);
    lumBins[p] = bin;
    lumHist[bin] += 1;

    if (diffBuffer) {
      const aR = Math.round(gain * dR);
      const aG = Math.round(gain * dG);
      const aB = Math.round(gain * dB);
      diffBuffer[i] = aR > 255 ? 255 : aR;
      diffBuffer[i + 1] = aG > 255 ? 255 : aG;
      diffBuffer[i + 2] = aB > 255 ? 255 : aB;
    }
  }

  const targetCount = Math.max(1, Math.ceil(pixelCount * highlightFraction));
  let cumPixels = 0;
  let cutoffBin = 65535;
  for (let bin = 65535; bin >= 0; bin--) {
    cumPixels += lumHist[bin];
    if (cumPixels >= targetCount) {
      cutoffBin = bin;
      break;
    }
  }
  const highlightLuminanceCutoff = cutoffBin / 65535;

  let highlightPixelCount = 0;
  let hlLinearSqSum = 0;
  let hlAbsSum = 0;
  for (let p = 0; p < pixelCount; p++) {
    if (lumBins[p] < cutoffBin) continue;
    highlightPixelCount += 1;
    const i = p * 3;
    const rA = bufA[i];
    const gA = bufA[i + 1];
    const bA = bufA[i + 2];
    const rB = bufB[i];
    const gB = bufB[i + 1];
    const bB = bufB[i + 2];
    hlAbsSum += Math.abs(rA - rB) + Math.abs(gA - gB) + Math.abs(bA - bB);
    const eR = SRGB_TO_LINEAR[rA] - SRGB_TO_LINEAR[rB];
    const eG = SRGB_TO_LINEAR[gA] - SRGB_TO_LINEAR[gB];
    const eB = SRGB_TO_LINEAR[bA] - SRGB_TO_LINEAR[bB];
    hlLinearSqSum += eR * eR + eG * eG + eB * eB;
  }

  const p99Target = Math.ceil(channelCount * 0.99);
  let cumChannels = 0;
  let p99ChannelDiff = 0;
  for (let d = 0; d <= 255; d++) {
    cumChannels += diffHist[d];
    if (cumChannels >= p99Target) {
      p99ChannelDiff = d;
      break;
    }
  }

  const mae = absSum / channelCount;
  const mse = sqSum / channelCount;
  const rmse = Math.sqrt(mse);
  const psnrDb = mse === 0 ? Infinity : 20 * Math.log10(255 / rmse);
  const channelsOver2Pct = (channelsOver2 / channelCount) * 100;
  const linearRmse = Math.sqrt(linearSqSum / channelCount);
  const highlightLinearRmse = Math.sqrt(hlLinearSqSum / (highlightPixelCount * 3));
  const highlightMae = hlAbsSum / (highlightPixelCount * 3);

  return {
    metrics: {
      width,
      height,
      pixelCount,
      channelCount,
      sha256A,
      sha256B,
      exactMatch,
      psnrDb,
      mae,
      mse,
      rmse,
      p99ChannelDiff,
      maxAbsChannelDiff,
      channelsOver2,
      channelsOver2Pct,
      linearRmse,
      highlightFraction,
      highlightPixelCount,
      highlightLuminanceCutoff,
      highlightLinearRmse,
      highlightMae,
    },
    diffBuffer,
  };
}

/** Build an amplified per-channel absolute difference RGB buffer. */
export function buildAmplifiedDiffRgb(bufA, bufB, gain = DEFAULT_DIFF_GAIN) {
  if (!bufA || !bufB || bufA.length !== bufB.length) {
    throw new Error(`Buffer length mismatch: ${bufA?.length ?? 'missing'} vs ${bufB?.length ?? 'missing'}`);
  }
  if (!Number.isFinite(gain) || gain <= 0) {
    throw new Error(`gain must be a finite number > 0 (got ${gain})`);
  }
  const out = Buffer.allocUnsafe(bufA.length);
  for (let i = 0; i < bufA.length; i++) {
    const val = Math.round(gain * Math.abs(bufA[i] - bufB[i]));
    out[i] = val > 255 ? 255 : val;
  }
  return out;
}

/** Build a horizontal [A | divider | B | divider | diff] RGB triptych buffer. */
export function buildTriptychRgb(bufA, bufB, diffBuf, width, height, dividerPx = 2) {
  validatePositiveInt(width, 'width');
  validatePositiveInt(height, 'height');
  if (!Number.isSafeInteger(dividerPx) || dividerPx < 0) {
    throw new Error(`dividerPx must be a non-negative integer (got ${dividerPx})`);
  }
  const expected = width * height * 3;
  validateRgbBuffer(bufA, expected, 'bufA');
  validateRgbBuffer(bufB, expected, 'bufB');
  validateRgbBuffer(diffBuf, expected, 'diffBuf');

  const outWidth = width * 3 + dividerPx * 2;
  const rowBytes = width * 3;
  const outRowBytes = outWidth * 3;
  const buffer = Buffer.allocUnsafe(outRowBytes * height);
  const [divR, divG, divB] = DIVIDER_RGB;

  for (let y = 0; y < height; y++) {
    const srcOff = y * rowBytes;
    let dstOff = y * outRowBytes;

    bufA.copy(buffer, dstOff, srcOff, srcOff + rowBytes);
    dstOff += rowBytes;

    for (let d = 0; d < dividerPx; d++) {
      buffer[dstOff++] = divR;
      buffer[dstOff++] = divG;
      buffer[dstOff++] = divB;
    }

    bufB.copy(buffer, dstOff, srcOff, srcOff + rowBytes);
    dstOff += rowBytes;

    for (let d = 0; d < dividerPx; d++) {
      buffer[dstOff++] = divR;
      buffer[dstOff++] = divG;
      buffer[dstOff++] = divB;
    }

    diffBuf.copy(buffer, dstOff, srcOff, srcOff + rowBytes);
  }

  return { buffer, width: outWidth, height };
}

/** Load an image file as packed 3-channel 8-bit sRGB raw pixels. */
export async function loadRgbImage(filePath) {
  const { data, info } = await sharp(filePath)
    .toColourspace('srgb')
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (info.channels === 1) {
    const expanded = Buffer.allocUnsafe(info.width * info.height * 3);
    for (let p = 0; p < info.width * info.height; p++) {
      const v = data[p];
      expanded[p * 3] = v;
      expanded[p * 3 + 1] = v;
      expanded[p * 3 + 2] = v;
    }
    return { data: expanded, width: info.width, height: info.height };
  }

  if (info.channels !== 3) {
    throw new Error(`Expected 3-channel RGB image after decode for ${filePath}, got ${info.channels}`);
  }
  return { data, width: info.width, height: info.height };
}

/** Save a packed 3-channel RGB buffer to a PNG file, creating parent directories. */
export async function saveRgbPng(rgbBuf, width, height, outPath) {
  validatePositiveInt(width, 'width');
  validatePositiveInt(height, 'height');
  validateRgbBuffer(rgbBuf, width * height * 3, 'rgbBuf');
  await mkdir(dirname(outPath), { recursive: true });
  await sharp(rgbBuf, { raw: { width, height, channels: 3 } })
    .png({ compressionLevel: 6 })
    .toFile(outPath);
}

/** Evaluate optional threshold limits against computed pixel metrics. */
export function evaluateThresholds(metrics, thresholds = {}) {
  const t = thresholds ?? {};
  const failures = [];

  if (Number.isFinite(t.minPsnrDb) && Number.isFinite(metrics.psnrDb) && metrics.psnrDb < t.minPsnrDb) {
    failures.push(`PSNR ${metrics.psnrDb.toFixed(3)} dB < min ${t.minPsnrDb} dB`);
  }
  if (Number.isFinite(t.maxMae) && metrics.mae > t.maxMae) {
    failures.push(`MAE ${metrics.mae.toFixed(4)} > max ${t.maxMae}`);
  }
  if (Number.isFinite(t.maxLinearRmse) && metrics.linearRmse > t.maxLinearRmse) {
    failures.push(`linear RMSE ${metrics.linearRmse.toFixed(6)} > max ${t.maxLinearRmse}`);
  }
  if (Number.isFinite(t.maxHighlightLinearRmse) && metrics.highlightLinearRmse > t.maxHighlightLinearRmse) {
    failures.push(`highlight linear RMSE ${metrics.highlightLinearRmse.toFixed(6)} > max ${t.maxHighlightLinearRmse}`);
  }
  if (Number.isFinite(t.maxChannelDiff) && metrics.maxAbsChannelDiff > t.maxChannelDiff) {
    failures.push(`max channel diff ${metrics.maxAbsChannelDiff} > max ${t.maxChannelDiff}`);
  }

  return { passed: failures.length === 0, failures };
}

/** Convert metrics into JSON-safe rounded values (`Infinity` PSNR becomes `null`). */
export function serializeMetrics(metrics) {
  return {
    ...metrics,
    psnrDb: metrics.psnrDb === Infinity ? null : roundTo(metrics.psnrDb, 3),
    mae: roundTo(metrics.mae, 4),
    mse: roundTo(metrics.mse, 6),
    rmse: roundTo(metrics.rmse, 4),
    channelsOver2Pct: roundTo(metrics.channelsOver2Pct, 4),
    linearRmse: roundTo(metrics.linearRmse, 6),
    highlightLuminanceCutoff: roundTo(metrics.highlightLuminanceCutoff, 6),
    highlightLinearRmse: roundTo(metrics.highlightLinearRmse, 6),
    highlightMae: roundTo(metrics.highlightMae, 6),
  };
}

/** Compare two image files, optionally saving amplified diff and triptych PNGs. */
export async function compareImages(pathA, pathB, options = {}) {
  const gain = options.gain ?? DEFAULT_DIFF_GAIN;
  const highlightFraction = options.highlightFraction ?? 0.10;
  const diffPath = options.diffPath ?? null;
  const triptychPath = options.triptychPath ?? null;
  const thresholds = options.thresholds ?? null;

  const [imgA, imgB] = await Promise.all([loadRgbImage(pathA), loadRgbImage(pathB)]);
  if (imgA.width !== imgB.width || imgA.height !== imgB.height) {
    throw new Error(
      `Image dimensions differ: ${pathA} is ${imgA.width}x${imgA.height}, ${pathB} is ${imgB.width}x${imgB.height}`,
    );
  }

  const needDiff = Boolean(diffPath || triptychPath);
  const { metrics, diffBuffer } = computePixelMetrics(imgA.data, imgB.data, imgA.width, imgA.height, {
    highlightFraction,
    gain,
    buildDiff: needDiff,
  });

  if (diffPath && diffBuffer) {
    await saveRgbPng(diffBuffer, imgA.width, imgA.height, diffPath);
  }
  if (triptychPath && diffBuffer) {
    const triptych = buildTriptychRgb(imgA.data, imgB.data, diffBuffer, imgA.width, imgA.height);
    await saveRgbPng(triptych.buffer, triptych.width, triptych.height, triptychPath);
  }

  const evaluation = evaluateThresholds(metrics, thresholds);
  return { pathA, pathB, metrics, evaluation, diffPath, triptychPath };
}

async function listPngFiles(dirPath) {
  const entries = await readdir(dirPath, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && extname(entry.name).toLowerCase() === '.png')
    .map((entry) => entry.name)
    .sort();
}

/** Compare all matched `.png` files between two directories. */
export async function compareDirectories(dirA, dirB, options = {}) {
  const [filesA, filesB] = await Promise.all([listPngFiles(dirA), listPngFiles(dirB)]);
  const setA = new Set(filesA);
  const setB = new Set(filesB);

  const matched = filesA.filter((name) => setB.has(name));
  const onlyInA = filesA.filter((name) => !setB.has(name));
  const onlyInB = filesB.filter((name) => !setA.has(name));

  const outDir = options.outDir ?? null;
  const writeDiff = options.writeDiff !== false;
  const writeTriptych = options.writeTriptych !== false;

  const results = [];
  for (const name of matched) {
    const result = await compareImages(join(dirA, name), join(dirB, name), {
      gain: options.gain ?? DEFAULT_DIFF_GAIN,
      highlightFraction: options.highlightFraction ?? 0.10,
      diffPath: outDir && writeDiff ? join(outDir, 'diff', name) : null,
      triptychPath: outDir && writeTriptych ? join(outDir, 'triptych', name) : null,
      thresholds: options.thresholds ?? null,
    });
    results.push({ name, ...result });
  }

  let worstPsnrDb = Infinity;
  let maxMae = 0;
  let maxLinearRmse = 0;
  let maxHighlightLinearRmse = 0;
  let maxAbsChannelDiff = 0;
  let exactMatches = 0;

  for (const r of results) {
    const m = r.metrics;
    if (m.psnrDb < worstPsnrDb) worstPsnrDb = m.psnrDb;
    if (m.mae > maxMae) maxMae = m.mae;
    if (m.linearRmse > maxLinearRmse) maxLinearRmse = m.linearRmse;
    if (m.highlightLinearRmse > maxHighlightLinearRmse) maxHighlightLinearRmse = m.highlightLinearRmse;
    if (m.maxAbsChannelDiff > maxAbsChannelDiff) maxAbsChannelDiff = m.maxAbsChannelDiff;
    if (m.exactMatch) exactMatches += 1;
  }

  const summary = {
    worstPsnrDb: results.length > 0 ? worstPsnrDb : null,
    maxMae,
    maxLinearRmse,
    maxHighlightLinearRmse,
    maxAbsChannelDiff,
    exactMatches,
  };

  const allowExtra = Boolean(options.allowExtra);
  const passed = matched.length > 0
    && results.every((r) => r.evaluation.passed)
    && (allowExtra || (onlyInA.length === 0 && onlyInB.length === 0));

  return {
    dirA,
    dirB,
    matchedCount: matched.length,
    onlyInA,
    onlyInB,
    results,
    summary,
    passed,
  };
}

function formatPsnr(value, exactMatch) {
  if (value === Infinity || (value === null && exactMatch)) return 'inf';
  if (value === null || value === undefined || !Number.isFinite(value)) return 'n/a';
  return value.toFixed(2);
}

/** Format comparison rows as an aligned ASCII metrics table. */
export function formatMetricsTable(rows) {
  const headers = ['View', 'PSNR (dB)', 'MAE', 'p99', 'Max', '>2 ch', 'Lin RMSE', 'Top10% Lin', 'Status'];
  const data = rows.map((row) => {
    const m = row.metrics;
    const status = row.evaluation?.passed === false ? 'FAIL' : 'PASS';
    return [
      String(row.label ?? row.name ?? 'image'),
      formatPsnr(m.psnrDb, m.exactMatch),
      m.mae.toFixed(4),
      String(m.p99ChannelDiff),
      String(m.maxAbsChannelDiff),
      `${m.channelsOver2} (${m.channelsOver2Pct.toFixed(2)}%)`,
      m.linearRmse.toFixed(6),
      m.highlightLinearRmse.toFixed(6),
      status,
    ];
  });

  const widths = headers.map((h, col) => Math.max(h.length, ...data.map((r) => r[col].length)));
  const fmtRow = (cells) => cells.map((cell, col) => (col === 0 || col === 8 ? cell.padEnd(widths[col]) : cell.padStart(widths[col]))).join(' | ');
  const sep = widths.map((w) => '-'.repeat(w)).join('-+-');

  return [fmtRow(headers), sep, ...data.map(fmtRow)].join('\n');
}
