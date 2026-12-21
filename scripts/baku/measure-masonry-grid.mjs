#!/usr/bin/env node
/**
 * Measure exact mortar seams, drafted ashlar margins, and notched flagstone corner inlays
 * on the 2K photographic albedos so Baku/Blender builds 1:1 pixel-aligned 3D geometry.
 *
 * Outputs:
 *   scripts/baku/masonry-grids.json
 *   <tmpdir>/baku-qa/grid-overlay-limestone.png  (with --qa or default)
 *   <tmpdir>/baku-qa/grid-overlay-pavement.png
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TEX_DIR = path.join(ROOT, 'public/textures');
const OUT_JSON = path.join(ROOT, 'scripts/baku/masonry-grids.json');
const QA_DIR = path.join(os.tmpdir(), 'baku-qa');

function rgbToLum(data, i, c) {
  return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
}

/** Merge wrap-around peaks/valleys within minDist on a circular axis of length N. */
function findCircularValleys(profile, n, minDist, threshold) {
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p = profile[(i - 1 + n) % n];
    const q = profile[(i + 1) % n];
    if (profile[i] < threshold && profile[i] <= p && profile[i] <= q) {
      raw.push({ pos: i, val: profile[i] });
    }
  }
  const merged = [];
  for (const item of raw) {
    if (!merged.length || item.pos - merged[merged.length - 1].pos > minDist) {
      merged.push(item);
    } else if (item.val < merged[merged.length - 1].val) {
      merged[merged.length - 1] = item;
    }
  }
  if (merged.length > 1 && merged[0].pos + n - merged[merged.length - 1].pos <= minDist) {
    if (merged[0].val <= merged[merged.length - 1].val) merged.pop();
    else merged.shift();
  }
  return merged.sort((a, b) => a.pos - b.pos);
}

/** Refine seam center and full width (FWHM-like) around an approximate valley index. */
function measureSeam(profile, n, approxPos, searchHalf = 14) {
  let minIdx = approxPos;
  let minVal = Infinity;
  for (let d = -searchHalf; d <= searchHalf; d++) {
    const idx = (approxPos + d + n) % n;
    if (profile[idx] < minVal) {
      minVal = profile[idx];
      minIdx = idx;
    }
  }
  // Baseline = median of samples 20..36 px away from center
  const baseSamples = [];
  for (let d = 20; d <= 36; d++) {
    baseSamples.push(profile[(minIdx + d) % n], profile[(minIdx - d + n) % n]);
  }
  baseSamples.sort((a, b) => a - b);
  const base = baseSamples[Math.floor(baseSamples.length * 0.5)];
  const cut = minVal + (base - minVal) * 0.45;
  let lo = 0;
  let hi = 0;
  while (lo < searchHalf && profile[(minIdx - lo - 1 + n) % n] < cut) lo++;
  while (hi < searchHalf && profile[(minIdx + hi + 1) % n] < cut) hi++;
  // Weighted centroid of pixels below cut
  let sw = 0;
  let sx = 0;
  for (let d = -lo; d <= hi; d++) {
    const w = Math.max(0.01, base - profile[(minIdx + d + n) % n]);
    sw += w;
    sx += w * d;
  }
  const center = (minIdx + sx / sw + n) % n;
  return { center, width: lo + hi + 1, minVal, base };
}

/** Draw a 1px horizontal or vertical line directly onto an RGB buffer. */
function drawHLine(buf, w, h, y, x0, x1, color, thick = 1) {
  const [r, g, b] = color;
  for (let dy = -Math.floor(thick / 2); dy <= Math.floor((thick - 1) / 2); dy++) {
    const py = ((Math.round(y) + dy) % h + h) % h;
    for (let x = Math.round(x0); x <= Math.round(x1); x++) {
      const px = ((x % w) + w) % w;
      const i = (py * w + px) * 3;
      buf[i] = r;
      buf[i + 1] = g;
      buf[i + 2] = b;
    }
  }
}

function drawVLine(buf, w, h, x, y0, y1, color, thick = 1) {
  const [r, g, b] = color;
  for (let dx = -Math.floor(thick / 2); dx <= Math.floor((thick - 1) / 2); dx++) {
    const px = ((Math.round(x) + dx) % w + w) % w;
    for (let y = Math.round(y0); y <= Math.round(y1); y++) {
      const py = ((y % h) + h) % h;
      const i = (py * w + px) * 3;
      buf[i] = r;
      buf[i + 1] = g;
      buf[i + 2] = b;
    }
  }
}

function drawRect(buf, w, h, x0, y0, x1, y1, color, thick = 2) {
  drawHLine(buf, w, h, y0, x0, x1, color, thick);
  drawHLine(buf, w, h, y1, x0, x1, color, thick);
  drawVLine(buf, w, h, x0, y0, y1, color, thick);
  drawVLine(buf, w, h, x1, y0, y1, color, thick);
}

async function measureLimestone() {
  const file = path.join(TEX_DIR, 'jerusalem-limestone-ashlar.webp');
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;

  const rowMean = new Float32Array(h);
  for (let y = 0; y < h; y++) {
    let s = 0;
    for (let x = 0; x < w; x++) s += rgbToLum(data, (y * w + x) * c, c);
    rowMean[y] = s / w;
  }
  const avgLum = rowMean.reduce((a, b) => a + b, 0) / h;
  const hValleys = findCircularValleys(rowMean, h, 100, avgLum - 18);
  const hSeams = hValleys.map((v) => measureSeam(rowMean, h, v.pos, 16));

  // Detect drafted inner bevel trough per horizontal seam (usually 18..42 px from mortar center)
  const marginCandidates = [];
  for (const seam of hSeams) {
    for (const dir of [-1, 1]) {
      let bestD = 26;
      let bestL = Infinity;
      for (let d = 14; d <= 42; d++) {
        const py = (Math.round(seam.center) + dir * d + h) % h;
        if (rowMean[py] < bestL) {
          bestL = rowMean[py];
          bestD = d;
        }
      }
      if (bestL < seam.base - 6) marginCandidates.push(bestD);
    }
  }
  marginCandidates.sort((a, b) => a - b);
  const hMarginPx = marginCandidates.length ? marginCandidates[Math.floor(marginCandidates.length / 2)] : 28;

  // For each row between consecutive hSeams (wrapping around), find vertical mortar seams
  const rows = [];
  for (let r = 0; r < hSeams.length; r++) {
    const y0 = hSeams[r].center;
    const y1 = r + 1 < hSeams.length ? hSeams[r + 1].center : hSeams[0].center + h;
    const sy0 = Math.round(y0 + 48);
    const sy1 = Math.round(y1 - 48);
    const colMean = new Float32Array(w);
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = sy0; y < sy1; y++) s += rgbToLum(data, ((y % h) * w + x) * c, c);
      colMean[x] = s / Math.max(1, sy1 - sy0);
    }
    const cAvg = colMean.reduce((a, b) => a + b, 0) / w;
    const vValleys = findCircularValleys(colMean, w, 150, cAvg - 18);
    const vSeams = vValleys.map((v) => measureSeam(colMean, w, v.pos, 16));

    // Also measure drafted vertical margin distance
    const vMarginCandidates = [];
    for (const vs of vSeams) {
      for (const dir of [-1, 1]) {
        let bestD = 26;
        let bestL = Infinity;
        for (let d = 14; d <= 42; d++) {
          const px = (Math.round(vs.center) + dir * d + w) % w;
          if (colMean[px] < bestL) {
            bestL = colMean[px];
            bestD = d;
          }
        }
        if (bestL < vs.base - 6) vMarginCandidates.push(bestD);
      }
    }
    vMarginCandidates.sort((a, b) => a - b);
    const vMarginPx = vMarginCandidates.length ? vMarginCandidates[Math.floor(vMarginCandidates.length / 2)] : hMarginPx;

    rows.push({
      rowIndex: r,
      y0Px: +y0.toFixed(2),
      y1Px: +y1.toFixed(2),
      y0: +(y0 / h).toFixed(6),
      y1: +(y1 / h).toFixed(6),
      hMortarPx: +hSeams[r].width.toFixed(2),
      vSeamsPx: vSeams.map((s) => +s.center.toFixed(2)),
      vSeams: vSeams.map((s) => +(s.center / w).toFixed(6)),
      vMortarPx: +(vSeams.reduce((a, s) => a + s.width, 0) / Math.max(1, vSeams.length)).toFixed(2),
      vMarginPx,
    });
  }

  // Measure exact horizontal mortar width on the ashlar texture (slightly wider floor for dark core + bevel)
  const hMortarWidths = hSeams.map((s) => s.width).sort((a, b) => a - b);
  const vMortarWidths = rows.map((r) => r.vMortarPx).sort((a, b) => a - b);
  const medianHMortar = Math.max(8, hMortarWidths[Math.floor(hMortarWidths.length / 2)]);
  const medianVMortar = Math.max(8, vMortarWidths[Math.floor(vMortarWidths.length / 2)]);
  const vMargins = rows.map((r) => r.vMarginPx).sort((a, b) => a - b);
  const medianVMargin = vMargins[Math.floor(vMargins.length / 2)];

  // Build normalized blocks array (each block covers [x0, x1] in [0..1], possibly > 1 for wrap)
  const blocks = [];
  for (const row of rows) {
    const xs = row.vSeams;
    for (let i = 0; i < xs.length; i++) {
      const x0 = xs[i];
      const x1 = i + 1 < xs.length ? xs[i + 1] : xs[0] + 1;
      blocks.push({
        row: row.rowIndex,
        col: i,
        x0: +x0.toFixed(6),
        x1: +x1.toFixed(6),
        y0: row.y0,
        y1: row.y1,
      });
    }
  }

  // Overlay QA PNG
  const overlay = Buffer.from(data.subarray(0, w * h * 3));
  if (c === 4) {
    for (let i = 0; i < w * h; i++) {
      overlay[i * 3] = data[i * 4];
      overlay[i * 3 + 1] = data[i * 4 + 1];
      overlay[i * 3 + 2] = data[i * 4 + 2];
    }
  }
  const marginX = medianVMargin;
  const marginY = hMarginPx;
  const halfMH = medianHMortar * 0.5;
  const halfMV = medianVMortar * 0.5;
  for (const b of blocks) {
    const px0 = b.x0 * w;
    const px1 = b.x1 * w;
    const py0 = b.y0 * h;
    const py1 = b.y1 * h;
    // Red: block outer edge (just outside mortar)
    drawRect(overlay, w, h, px0 + halfMV, py0 + halfMH, px1 - halfMV, py1 - halfMH, [255, 40, 40], 2);
    // Cyan: inner drafted margin crease (boss edge)
    drawRect(overlay, w, h, px0 + marginX, py0 + marginY, px1 - marginX, py1 - marginY, [0, 230, 255], 2);
  }
  await sharp(overlay, { raw: { width: w, height: h, channels: 3 } })
    .png()
    .toFile(path.join(QA_DIR, 'grid-overlay-limestone.png'));

  return {
    file: 'jerusalem-limestone-ashlar.webp',
    width: w,
    height: h,
    worldSizeM: [11.5, 9.2],
    mortarHalfU: +(halfMV / w).toFixed(6),
    mortarHalfV: +(halfMH / h).toFixed(6),
    mortarPx: { h: +medianHMortar.toFixed(2), v: +medianVMortar.toFixed(2) },
    draftMarginU: +(marginX / w).toFixed(6),
    draftMarginV: +(marginY / h).toFixed(6),
    draftMarginPx: { h: marginY, v: medianVMargin },
    rowCount: rows.length,
    blocks,
    rows,
  };
}

async function measurePavement() {
  const file = path.join(TEX_DIR, 'courtyard-pavement.webp');
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;

  const rowMean = new Float32Array(h);
  for (let y = 0; y < h; y++) {
    let s = 0;
    for (let x = 0; x < w; x++) s += rgbToLum(data, (y * w + x) * c, c);
    rowMean[y] = s / w;
  }
  const avgLum = rowMean.reduce((a, b) => a + b, 0) / h;
  const hValleys = findCircularValleys(rowMean, h, 200, avgLum - 25);
  const hSeams = hValleys.map((v) => measureSeam(rowMean, h, v.pos, 18));

  // Detect vertical mortar seams per row (sampling strictly in the middle band away from corner inlays)
  const rows = [];
  for (let r = 0; r < hSeams.length; r++) {
    const y0 = hSeams[r].center;
    const y1 = r + 1 < hSeams.length ? hSeams[r + 1].center : hSeams[0].center + h;
    const sy0 = Math.round(y0 + 160);
    const sy1 = Math.round(y1 - 160);
    const colMean = new Float32Array(w);
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = sy0; y < sy1; y++) s += rgbToLum(data, ((y % h) * w + x) * c, c);
      colMean[x] = s / Math.max(1, sy1 - sy0);
    }
    const cAvg = colMean.reduce((a, b) => a + b, 0) / w;
    const vValleys = findCircularValleys(colMean, w, 300, cAvg - 25);
    const vSeams = vValleys.map((v) => measureSeam(colMean, w, v.pos, 18));
    rows.push({
      rowIndex: r,
      y0Px: +y0.toFixed(2),
      y1Px: +y1.toFixed(2),
      y0: +(y0 / h).toFixed(6),
      y1: +(y1 / h).toFixed(6),
      hMortarPx: +hSeams[r].width.toFixed(2),
      vSeamsPx: vSeams.map((s) => +s.center.toFixed(2)),
      vSeams: vSeams.map((s) => +(s.center / w).toFixed(6)),
      vMortarPx: +(vSeams.reduce((a, s) => a + s.width, 0) / Math.max(1, vSeams.length)).toFixed(2),
    });
  }

  const hMortarWidths = hSeams.map((s) => s.width).sort((a, b) => a - b);
  const vMortarWidths = rows.map((r) => r.vMortarPx).sort((a, b) => a - b);
  const medianHMortar = Math.max(10, hMortarWidths[Math.floor(hMortarWidths.length / 2)]);
  const medianVMortar = Math.max(10, vMortarWidths[Math.floor(vMortarWidths.length / 2)]);
  const halfMH = medianHMortar * 0.5;
  const halfMV = medianVMortar * 0.5;

  const blocks = [];
  for (const row of rows) {
    const xs = row.vSeams;
    for (let i = 0; i < xs.length; i++) {
      const x0 = xs[i];
      const x1 = i + 1 < xs.length ? xs[i + 1] : xs[0] + 1;
      blocks.push({
        row: row.rowIndex,
        col: i,
        x0: +x0.toFixed(6),
        x1: +x1.toFixed(6),
        y0: row.y0,
        y1: row.y1,
      });
    }
  }

  // Test each of the 4 corner slots of every block directly for cool-grey marble inlays
  // and refine their exact outer/inner bounds from the mortar gap between the slab notch and inlay tile.
  const pxAt = (x, y) => {
    const px = ((Math.round(x) % w) + w) % w;
    const py = ((Math.round(y) % h) + h) % h;
    const i = (py * w + px) * c;
    return [data[i], data[i + 1], data[i + 2]];
  };
  const warmthAt = (x, y) => {
    const [r, , b] = pxAt(x, y);
    return r - b;
  };
  const lumAt = (x, y) => {
    const [r, g, b] = pxAt(x, y);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  // Sample average warmth of cream stone in the interior of all blocks
  let stoneWSum = 0;
  let stoneWCnt = 0;
  for (const b of blocks) {
    const mx = (b.x0 + b.x1) * 0.5 * w;
    const my = (b.y0 + b.y1) * 0.5 * h;
    for (let dy = -60; dy <= 60; dy += 8) {
      for (let dx = -120; dx <= 120; dx += 8) {
        stoneWSum += warmthAt(mx + dx, my + dy);
        stoneWCnt++;
      }
    }
  }
  const stoneWarmth = stoneWSum / Math.max(1, stoneWCnt);

  const inlays = [];
  for (const b of blocks) {
    const bx0 = b.x0 * w + halfMV;
    const bx1 = b.x1 * w - halfMV;
    const by0 = b.y0 * h + halfMH;
    const by1 = b.y1 * h - halfMH;

    const corners = [
      { id: 'tl', sx: 1, sy: 1, ox: bx0, oy: by0 },
      { id: 'tr', sx: -1, sy: 1, ox: bx1, oy: by0 },
      { id: 'bl', sx: 1, sy: -1, ox: bx0, oy: by1 },
      { id: 'br', sx: -1, sy: -1, ox: bx1, oy: by1 },
    ];
    for (const cn of corners) {
      // Sample core region [20..76] px in from outer corner
      let ws = 0;
      let ls = 0;
      let n = 0;
      for (let dy = 20; dy <= 76; dy += 4) {
        for (let dx = 20; dx <= 76; dx += 4) {
          ws += warmthAt(cn.ox + cn.sx * dx, cn.oy + cn.sy * dy);
          ls += lumAt(cn.ox + cn.sx * dx, cn.oy + cn.sy * dy);
          n++;
        }
      }
      const meanW = ws / n;
      const meanL = ls / n;
      // Grey marble inlays sit cleanly below l=210 (183..202) while cream limestone corners sit at 221..227
      if (meanL < 210) {
        // Scan outward from core (d=48) up to d=130 to find the inner mortar seam separating inlay from slab notch
        const findInnerEdge = (isX) => {
          let bestD = 90;
          let bestLum = Infinity;
          for (let d = 66; d <= 122; d++) {
            let s = 0;
            for (let t = 22; t <= 72; t += 4) {
              const x = isX ? cn.ox + cn.sx * d : cn.ox + cn.sx * t;
              const y = isX ? cn.oy + cn.sy * t : cn.oy + cn.sy * d;
              s += lumAt(x, y);
            }
            const avg = s / 13;
            if (avg < bestLum) {
              bestLum = avg;
              bestD = d;
            }
          }
          return bestD;
        };
        const edgeX = findInnerEdge(true);
        const edgeY = findInnerEdge(false);
        const tilePad = 4; // half of thin inner grout line
        const notchPad = 6; // outer half of grout line cutting into the flagstone slab
        const x0 = cn.sx > 0 ? bx0 : bx1 - (edgeX - tilePad);
        const x1 = cn.sx > 0 ? bx0 + (edgeX - tilePad) : bx1;
        const y0 = cn.sy > 0 ? by0 : by1 - (edgeY - tilePad);
        const y1 = cn.sy > 0 ? by0 + (edgeY - tilePad) : by1;
        const nx0 = cn.sx > 0 ? b.x0 * w : bx1 - (edgeX + notchPad);
        const nx1 = cn.sx > 0 ? bx0 + (edgeX + notchPad) : b.x1 * w;
        const ny0 = cn.sy > 0 ? b.y0 * h : by1 - (edgeY + notchPad);
        const ny1 = cn.sy > 0 ? by0 + (edgeY + notchPad) : b.y1 * h;
        inlays.push({
          row: b.row,
          col: b.col,
          corner: cn.id,
          x0Px: +x0.toFixed(2),
          x1Px: +x1.toFixed(2),
          y0Px: +y0.toFixed(2),
          y1Px: +y1.toFixed(2),
          x0: +(x0 / w).toFixed(6),
          x1: +(x1 / w).toFixed(6),
          y0: +(y0 / h).toFixed(6),
          y1: +(y1 / h).toFixed(6),
          notchX0: +(nx0 / w).toFixed(6),
          notchX1: +(nx1 / w).toFixed(6),
          notchY0: +(ny0 / h).toFixed(6),
          notchY1: +(ny1 / h).toFixed(6),
        });
      }
    }
  }

  const overlay = Buffer.from(data.subarray(0, w * h * 3));
  if (c === 4) {
    for (let i = 0; i < w * h; i++) {
      overlay[i * 3] = data[i * 4];
      overlay[i * 3 + 1] = data[i * 4 + 1];
      overlay[i * 3 + 2] = data[i * 4 + 2];
    }
  }
  for (const b of blocks) {
    drawRect(overlay, w, h, b.x0 * w + halfMV, b.y0 * h + halfMH, b.x1 * w - halfMV, b.y1 * h - halfMH, [255, 40, 40], 3);
  }
  for (const inl of inlays) {
    drawRect(overlay, w, h, inl.notchX0 * w, inl.notchY0 * h, inl.notchX1 * w, inl.notchY1 * h, [255, 190, 0], 2);
    drawRect(overlay, w, h, inl.x0Px, inl.y0Px, inl.x1Px, inl.y1Px, [0, 230, 255], 3);
  }
  await sharp(overlay, { raw: { width: w, height: h, channels: 3 } })
    .png()
    .toFile(path.join(QA_DIR, 'grid-overlay-pavement.png'));

  return {
    file: 'courtyard-pavement.webp',
    width: w,
    height: h,
    worldSizeM: [5.6, 5.6],
    mortarHalfU: +(halfMV / w).toFixed(6),
    mortarHalfV: +(halfMH / h).toFixed(6),
    mortarPx: { h: +medianHMortar.toFixed(2), v: +medianVMortar.toFixed(2) },
    rowCount: rows.length,
    inlayCount: inlays.length,
    blocks,
    inlays,
    rows,
  };
}

await fs.mkdir(QA_DIR, { recursive: true });
const limestone = await measureLimestone();
const pavement = await measurePavement();
await fs.writeFile(OUT_JSON, JSON.stringify({ limestone, pavement }, null, 2) + '\n');

console.log(`Limestone: ${limestone.rowCount} rows, ${limestone.blocks.length} blocks, mortar=${limestone.mortarPx.h}x${limestone.mortarPx.v}px, margin=${limestone.draftMarginPx.h}x${limestone.draftMarginPx.v}px`);
console.log(`Pavement:  ${pavement.rowCount} rows, ${pavement.blocks.length} blocks, ${pavement.inlayCount} corner inlays, mortar=${pavement.mortarPx.h}x${pavement.mortarPx.v}px`);
console.log(`Wrote ${OUT_JSON} and ${QA_DIR}/grid-overlay-*.png`);
