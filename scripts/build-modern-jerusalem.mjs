/**
 * Offline builder for Modern-Day Reconstructed Real-Aerial 3D Jerusalem (`bayis_shlishi`).
 *
 * Generates three static lazy-loaded assets anchored 1-to-1 to Even HaShtiyah
 * (`31.77808° N, 35.23539° E -> world [-59.52, 0]`):
 *   1. `public/textures/jerusalem-aerial-near.webp`  (3072×3072 q=70, 2400×2400 m Bing Z18)
 *   2. `public/textures/jerusalem-aerial-wide.webp`  (2048×2048 q=68, 8800×8800 m Bing Z15)
 *   3. `public/data/jerusalem-3d-buildings.bin`      (J3DB v2 prism binary from OpenFreeMap Z14)
 *
 * Zero extra npm dependencies: uses Node built-ins, `ffmpeg-static`, and Vite SSR
 * to sample the exact engine `terrainHeightAt(x, z)`, `HERODIAN_WORLD_METERS`, and `MOUNT_APPROACHES`.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import zlib from 'node:zlib';
import ffmpegPath from 'ffmpeg-static';
import { createServer } from 'vite';

const execFileAsync = promisify(execFile);
void execFileAsync;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Exact Even HaShtiyah anchor matching `src/data/herodianMount.ts` & `src/engine/scene.ts`.
const LAT0 = 31.77808;
const LON0 = 35.23539;
const X0 = -59.52;
const Z0 = 0.0;
const EARTH_CIRC_EQ = 40075016.68557849;
const COS_LAT0 = Math.cos((LAT0 * Math.PI) / 180);
const WORLD_CIRC_AT_LAT0 = EARTH_CIRC_EQ * COS_LAT0;

function lonToNormX(lon) {
  return (lon + 180) / 360;
}

function latToNormY(lat) {
  const s = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
}

const NORM_X0 = lonToNormX(LON0);
const NORM_Y0 = latToNormY(LAT0);

function normToWorld(nx, ny) {
  return [
    X0 + (nx - NORM_X0) * WORLD_CIRC_AT_LAT0,
    Z0 + (ny - NORM_Y0) * WORLD_CIRC_AT_LAT0,
  ];
}

function worldToNorm(x, z) {
  return [
    NORM_X0 + (x - X0) / WORLD_CIRC_AT_LAT0,
    NORM_Y0 + (z - Z0) / WORLD_CIRC_AT_LAT0,
  ];
}

const NEAR_SPAN = 2400;
const NEAR_SIZE = 3072;
const NEAR_XMIN = X0 - NEAR_SPAN * 0.5;
const NEAR_ZMIN = Z0 - NEAR_SPAN * 0.5;

const WIDE_SPAN = 8800;
const WIDE_SIZE = 2048;
const WIDE_XMIN = X0 - WIDE_SPAN * 0.5;
const WIDE_ZMIN = Z0 - WIDE_SPAN * 0.5;

const POS_SCALE = 0.15; // Covers ±4915 m at 15 cm Int16 precision

// ---------------------------------------------------------------------------
// Fetch & Image Utilities
// ---------------------------------------------------------------------------

function tileUrl(value, provider) {
  const url = new URL(value);
  const allowed = provider === 'bing'
    ? /^(?:[a-z0-9-]+\.)+(?:virtualearth\.net|bing\.com)$/.test(url.hostname)
    : provider === 'openfreemap' && url.hostname === 'tiles.openfreemap.org';
  if (!allowed || url.protocol !== 'https:' || url.port || url.username || url.password || url.hash) {
    throw new Error('Invalid ' + provider + ' tile URL');
  }
  return url;
}

async function fetchBuffer(value, provider, maxBytes, retries = 3) {
  const url = tileUrl(value, provider);
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        redirect: 'error',
        signal: AbortSignal.timeout(30_000),
        headers: {
          'User-Agent': 'ThirdBeisHaMikdash3D-AssetBuilder/1.0 (https://mikdash.app)',
        },
      });
      if (!res.ok || Number(res.headers.get('content-length')) > maxBytes) {
        await res.body?.cancel();
        throw new Error('Unexpected tile response status or size for ' + url);
      }
      const chunks = [];
      let bytes = 0;
      for await (const chunk of res.body) {
        bytes += chunk.byteLength;
        if (bytes > maxBytes) throw new Error('Tile response too large for ' + url);
        chunks.push(chunk);
      }
      return Buffer.concat(chunks, bytes);
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
    }
  }
  throw lastErr;
}

async function mapLimit(items, concurrency, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (true) {
      const idx = next++;
      if (idx >= items.length) return;
      results[idx] = await worker(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, run));
  return results;
}

function tileToQuadKey(tx, ty, z) {
  let q = '';
  for (let i = z; i > 0; i--) {
    let digit = 0;
    const mask = 1 << (i - 1);
    if ((tx & mask) !== 0) digit += 1;
    if ((ty & mask) !== 0) digit += 2;
    q += digit;
  }
  return q;
}

function spawnFfmpegRaw(args, inputBuf = null) {
  return new Promise((resolve, reject) => {
    const proc = execFile(
      ffmpegPath,
      args,
      { encoding: 'buffer', maxBuffer: 256 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) {
          reject(new Error(`ffmpeg failed: ${err.message}\n${stderr?.toString('utf8') ?? ''}`));
        } else {
          resolve(stdout);
        }
      },
    );
    if (inputBuf && proc.stdin) {
      proc.stdin.on('error', () => {});
      proc.stdin.end(inputBuf);
    }
  });
}

async function decodeTileRowRgb(tilePaths) {
  const args = ['-hide_banner', '-loglevel', 'error'];
  for (const p of tilePaths) args.push('-i', p);
  if (tilePaths.length > 1) {
    args.push('-filter_complex', `hstack=inputs=${tilePaths.length},format=rgb24`);
  } else {
    args.push('-vf', 'format=rgb24');
  }
  args.push('-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1');
  const buf = await spawnFfmpegRaw(args);
  const expected = tilePaths.length * 256 * 256 * 3;
  if (buf.length !== expected) {
    throw new Error(`Unexpected row RGB length: got ${buf.length}, expected ${expected}`);
  }
  return buf;
}

async function encodeRgbToWebp(rgbBuf, width, height, outPath, quality) {
  const args = [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-s',
    `${width}x${height}`,
    '-i',
    'pipe:0',
    '-c:v',
    'libwebp',
    '-quality',
    String(quality),
    '-compression_level',
    '6',
    outPath,
  ];
  await spawnFfmpegRaw(args, rgbBuf);
}

// ---------------------------------------------------------------------------
// Noise & Geometry Helpers
// ---------------------------------------------------------------------------

function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise2(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function pointInPolyXZ(px, pz, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect = (zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / ((zj - zi) || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function minDistToEdgesXZ(px, pz, poly) {
  let minD2 = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][0];
    const az = poly[j][1];
    const bx = poly[i][0];
    const bz = poly[i][1];
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
    const ddx = px - (ax + t * dx);
    const ddz = pz - (az + t * dz);
    const d2 = ddx * ddx + ddz * ddz;
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

/**
 * Fetch Bing Aerial zoom-`z` cascade covering [xMin..xMin+span] × [zMin..zMin+span],
 * resample smoothly to `outSize × outSize` RGB24 aligned to Web Mercator bounds,
 * and apply mottled limestone retouch inside Har HaBayis (4..16 m feather).
 */
async function buildAerialOrthophoto({
  label,
  zoom,
  spanMeters,
  xMin,
  zMin,
  outSize,
  herodianPoly,
  tmpDir,
}) {
  const [nx0, ny0] = worldToNorm(xMin, zMin);
  const [nx1, ny1] = worldToNorm(xMin + spanMeters, zMin + spanMeters);
  const nTiles = 1 << zoom;
  const txMin = Math.floor(nx0 * nTiles);
  const txMax = Math.floor(nx1 * nTiles);
  const tyMin = Math.floor(ny0 * nTiles);
  const tyMax = Math.floor(ny1 * nTiles);
  const cols = txMax - txMin + 1;
  const rows = tyMax - tyMin + 1;
  console.log(`  [${label}] Zoom ${zoom}: fetching ${cols}×${rows} (${cols * rows}) Bing Aerial tiles...`);

  const jobs = [];
  for (let ty = tyMin; ty <= tyMax; ty++) {
    for (let tx = txMin; tx <= txMax; tx++) {
      jobs.push({ tx, ty, file: path.join(tmpDir, `${label}_z${zoom}_${ty}_${tx}.jpg`) });
    }
  }

  let fetchedCount = 0;
  await mapLimit(jobs, 16, async (job) => {
    const q = tileToQuadKey(job.tx, job.ty, zoom);
    const s = (job.tx + job.ty) & 3;
    const url = `https://ecn.t${s}.tiles.virtualearth.net/tiles/a${q}.jpeg?g=14800`;
    const buf = await fetchBuffer(url, 'bing', 2 * 1024 * 1024);
    if (buf.length < 256 || buf[0] !== 0xff || buf[1] !== 0xd8) {
      throw new Error(`Invalid JPEG tile received at z=${zoom} (${job.tx},${job.ty}): bytes=${buf.length}`);
    }
    fs.writeFileSync(job.file, buf);
    fetchedCount += 1;
  });
  console.log(`  [${label}] Downloaded ${fetchedCount} valid JPEG tiles. Decoding rows via ffmpeg...`);

  const rowGroups = [];
  for (let r = 0; r < rows; r++) {
    const rowFiles = [];
    for (let c = 0; c < cols; c++) {
      rowFiles.push(jobs[r * cols + c].file);
    }
    rowGroups.push(rowFiles);
  }
  const decodedRows = await mapLimit(rowGroups, 6, (files) => decodeTileRowRgb(files));
  const mosaicW = cols * 256;
  const mosaicH = rows * 256;
  const mosaic = Buffer.concat(decodedRows);

  for (const job of jobs) fs.unlinkSync(job.file);

  const out = Buffer.alloc(outSize * outSize * 3);
  const srcPxPerOutPx = ((nx1 - nx0) * nTiles * 256) / outSize;
  const tapOff = srcPxPerOutPx > 1.25 ? 0.34 * srcPxPerOutPx : 0;

  const sampleBilinear = (mx, my) => {
    const cx = Math.max(0, Math.min(mosaicW - 1.001, mx));
    const cy = Math.max(0, Math.min(mosaicH - 1.001, my));
    const x0 = cx | 0;
    const y0 = cy | 0;
    const fx = cx - x0;
    const fy = cy - y0;
    const w00 = (1 - fx) * (1 - fy);
    const w10 = fx * (1 - fy);
    const w01 = (1 - fx) * fy;
    const w11 = fx * fy;
    const i00 = (y0 * mosaicW + x0) * 3;
    const i10 = i00 + 3;
    const i01 = i00 + mosaicW * 3;
    const i11 = i01 + 3;
    return [
      mosaic[i00] * w00 + mosaic[i10] * w10 + mosaic[i01] * w01 + mosaic[i11] * w11,
      mosaic[i00 + 1] * w00 + mosaic[i10 + 1] * w10 + mosaic[i01 + 1] * w01 + mosaic[i11 + 1] * w11,
      mosaic[i00 + 2] * w00 + mosaic[i10 + 2] * w10 + mosaic[i01 + 2] * w01 + mosaic[i11 + 2] * w11,
    ];
  };

  for (let py = 0; py < outSize; py++) {
    const v = (py + 0.5) / outSize;
    const wz = zMin + v * spanMeters;
    const ny = ny0 + v * (ny1 - ny0);
    const my = (ny * nTiles - tyMin) * 256;

    for (let px = 0; px < outSize; px++) {
      const u = (px + 0.5) / outSize;
      const wx = xMin + u * spanMeters;
      const nx = nx0 + u * (nx1 - nx0);
      const mx = (nx * nTiles - txMin) * 256;

      let r;
      let g;
      let b;
      if (tapOff > 0) {
        const s0 = sampleBilinear(mx - tapOff, my - tapOff);
        const s1 = sampleBilinear(mx + tapOff, my - tapOff);
        const s2 = sampleBilinear(mx - tapOff, my + tapOff);
        const s3 = sampleBilinear(mx + tapOff, my + tapOff);
        r = (s0[0] + s1[0] + s2[0] + s3[0]) * 0.25;
        g = (s0[1] + s1[1] + s2[1] + s3[1]) * 0.25;
        b = (s0[2] + s1[2] + s2[2] + s3[2]) * 0.25;
      } else {
        [r, g, b] = sampleBilinear(mx, my);
      }

      // Mottled warm Jerusalem limestone retouch strictly inside Har HaBayis (0.5..9 m inward feather),
      // keeping Kotel Plaza, Jewish Quarter, and Southern Excavations 100% untouched.
      if (Math.abs(wx + 60) < 220 && Math.abs(wz) < 300 && pointInPolyXZ(wx, wz, herodianPoly)) {
        const edgeDist = minDistToEdgesXZ(wx, wz, herodianPoly);
        if (edgeDist > 0.5) {
          const blend = Math.min(1, (edgeDist - 0.5) / 8.5);
          const s = blend * blend * (3 - 2 * blend);
          const nBroad = smoothNoise2(wx * 0.035, wz * 0.035) - 0.5;
          const nMid = smoothNoise2(wx * 0.14 + 19.3, wz * 0.14 - 7.1) - 0.5;
          const nFine = hash2(Math.floor(wx), Math.floor(wz)) - 0.5;
          const delta = nBroad * 24 + nMid * 11 + nFine * 8;
          r = r * (1 - s) + (196 + delta) * s;
          g = g * (1 - s) + (184 + delta * 0.94) * s;
          b = b * (1 - s) + (160 + delta * 0.85) * s;
        }
      }

      const o = (py * outSize + px) * 3;
      out[o] = Math.max(0, Math.min(255, Math.round(r)));
      out[o + 1] = Math.max(0, Math.min(255, Math.round(g)));
      out[o + 2] = Math.max(0, Math.min(255, Math.round(b)));
    }
  }

  return out;
}

function sampleBufferRGB(buf, size, xMin, zMin, span, wx, wz) {
  const u = (wx - xMin) / span;
  const v = (wz - zMin) / span;
  if (u < 0 || u >= 1 || v < 0 || v >= 1) return null;
  const px = Math.max(0, Math.min(size - 1, Math.floor(u * size)));
  const py = Math.max(0, Math.min(size - 1, Math.floor(v * size)));
  const o = (py * size + px) * 3;
  return [buf[o], buf[o + 1], buf[o + 2]];
}

// ---------------------------------------------------------------------------
// Minimal Pure-Node Mapbox Vector Tile (MVT) Decoder
// ---------------------------------------------------------------------------

function makeReader(buf, start = 0, end = buf.length) {
  let pos = start;
  const readVarintBig = () => {
    let result = 0n;
    let shift = 0n;
    while (pos < end) {
      const b = buf[pos++];
      result |= BigInt(b & 0x7f) << shift;
      if ((b & 0x80) === 0) return result;
      shift += 7n;
    }
    return result;
  };
  const readVarint = () => Number(readVarintBig());
  const readBytes = () => {
    const len = readVarint();
    const s = pos;
    pos += len;
    return [s, pos];
  };
  const skip = (wire) => {
    if (wire === 0) readVarintBig();
    else if (wire === 1) pos += 8;
    else if (wire === 2) pos += readVarint();
    else if (wire === 5) pos += 4;
    else throw new Error(`Unsupported wire type ${wire}`);
  };
  return {
    get pos() { return pos; },
    get end() { return end; },
    readVarintBig,
    readVarint,
    readBytes,
    skip,
  };
}

function decodeMvtValue(buf, start, end) {
  const r = makeReader(buf, start, end);
  while (r.pos < r.end) {
    const tag = r.readVarint();
    const field = tag >>> 3;
    const wire = tag & 7;
    if (field === 1 && wire === 2) {
      const [s, e] = r.readBytes();
      return buf.toString('utf8', s, e);
    }
    if (field === 2 && wire === 5) {
      const v = buf.readFloatLE(r.pos);
      r.skip(wire);
      return v;
    }
    if (field === 3 && wire === 1) {
      const v = buf.readDoubleLE(r.pos);
      r.skip(wire);
      return v;
    }
    if (field === 4 && wire === 0) return Number(r.readVarintBig());
    if (field === 5 && wire === 0) return Number(r.readVarintBig());
    if (field === 6 && wire === 0) {
      const v = r.readVarintBig();
      return Number((v >> 1n) ^ -(v & 1n));
    }
    if (field === 7 && wire === 0) return r.readVarint() !== 0;
    r.skip(wire);
  }
  return null;
}

function decodeMvtBuildingFeatures(rawBuf) {
  const buf = rawBuf[0] === 0x1f && rawBuf[1] === 0x8b ? zlib.gunzipSync(rawBuf) : rawBuf;
  const tileReader = makeReader(buf);
  const out = [];

  while (tileReader.pos < tileReader.end) {
    const tag = tileReader.readVarint();
    if ((tag >>> 3) !== 3 || (tag & 7) !== 2) {
      tileReader.skip(tag & 7);
      continue;
    }
    const [ls, le] = tileReader.readBytes();
    const layerReader = makeReader(buf, ls, le);
    let layerName = '';
    let extent = 4096;
    const keys = [];
    const values = [];
    const featureSlices = [];

    while (layerReader.pos < layerReader.end) {
      const ltag = layerReader.readVarint();
      const lfield = ltag >>> 3;
      const lwire = ltag & 7;
      if (lfield === 1 && lwire === 2) {
        const [s, e] = layerReader.readBytes();
        layerName = buf.toString('utf8', s, e);
      } else if (lfield === 2 && lwire === 2) {
        featureSlices.push(layerReader.readBytes());
      } else if (lfield === 3 && lwire === 2) {
        const [s, e] = layerReader.readBytes();
        keys.push(buf.toString('utf8', s, e));
      } else if (lfield === 4 && lwire === 2) {
        const [s, e] = layerReader.readBytes();
        values.push(decodeMvtValue(buf, s, e));
      } else if (lfield === 5 && lwire === 0) {
        extent = layerReader.readVarint();
      } else {
        layerReader.skip(lwire);
      }
    }

    if (layerName !== 'building') continue;

    for (const [fsStart, fsEnd] of featureSlices) {
      const fr = makeReader(buf, fsStart, fsEnd);
      const tags = [];
      let geomType = 0;
      const geom = [];

      while (fr.pos < fr.end) {
        const ftag = fr.readVarint();
        const ffield = ftag >>> 3;
        const fwire = ftag & 7;
        if (ffield === 2 && fwire === 2) {
          const [s, e] = fr.readBytes();
          const pr = makeReader(buf, s, e);
          while (pr.pos < pr.end) tags.push(pr.readVarint());
        } else if (ffield === 3 && fwire === 0) {
          geomType = fr.readVarint();
        } else if (ffield === 4 && fwire === 2) {
          const [s, e] = fr.readBytes();
          const pr = makeReader(buf, s, e);
          while (pr.pos < pr.end) geom.push(pr.readVarint());
        } else {
          fr.skip(fwire);
        }
      }

      if (geomType !== 3 || geom.length === 0) continue;

      const props = {};
      for (let i = 0; i + 1 < tags.length; i += 2) {
        const k = keys[tags[i]];
        const v = values[tags[i + 1]];
        if (k !== undefined) props[k] = v;
      }
      if (props.hide_3d) continue;

      const rings = [];
      let cur = [];
      let cx = 0;
      let cy = 0;
      let i = 0;
      while (i < geom.length) {
        const cmdInt = geom[i++];
        const cmd = cmdInt & 7;
        const count = cmdInt >>> 3;
        if (cmd === 1 || cmd === 2) {
          for (let k = 0; k < count && i + 1 < geom.length; k++) {
            const dx = geom[i++];
            const dy = geom[i++];
            cx += (dx >>> 1) ^ -(dx & 1);
            cy += (dy >>> 1) ^ -(dy & 1);
            if (cmd === 1) {
              if (cur.length >= 3) rings.push(cur);
              cur = [[cx, cy]];
            } else {
              cur.push([cx, cy]);
            }
          }
        } else if (cmd === 7) {
          if (cur.length >= 3) rings.push(cur);
          cur = [];
        }
      }
      if (cur.length >= 3) rings.push(cur);

      const outerRings = [];
      for (const ring of rings) {
        let area2 = 0;
        for (let r = 0; r < ring.length; r++) {
          const a = ring[r];
          const b = ring[(r + 1) % ring.length];
          area2 += a[0] * b[1] - b[0] * a[1];
        }
        if (area2 > 0) outerRings.push(ring);
      }

      if (outerRings.length > 0) {
        out.push({
          extent,
          rings: outerRings,
          renderHeight: Number(props.render_height ?? 9),
          renderMinHeight: Number(props.render_min_height ?? 0),
          colour: typeof props.colour === 'string' ? props.colour : null,
        });
      }
    }
  }

  return out;
}

// ---------------------------------------------------------------------------
// Polygon Simplification & Robust Ear-Clipping Triangulation
// ---------------------------------------------------------------------------

function signedAreaXZ(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a * 0.5;
}

function pointSegDistSq(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-8) return (px - ax) ** 2 + (pz - az) ** 2;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return (px - (ax + t * dx)) ** 2 + (pz - (az + t * dz)) ** 2;
}

function dpSlice(pts, start, end, epsSq, keep) {
  const ax = pts[start][0];
  const az = pts[start][1];
  const bx = pts[end][0];
  const bz = pts[end][1];
  let maxD2 = 0;
  let best = -1;
  for (let i = start + 1; i < end; i++) {
    const d2 = pointSegDistSq(pts[i][0], pts[i][1], ax, az, bx, bz);
    if (d2 > maxD2) {
      maxD2 = d2;
      best = i;
    }
  }
  if (maxD2 > epsSq && best >= 0) {
    keep[best] = 1;
    dpSlice(pts, start, best, epsSq, keep);
    dpSlice(pts, best, end, epsSq, keep);
  }
}

function simplifyPass(ring, eps) {
  const dedup = [];
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i];
    const prev = dedup[dedup.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 0.35) {
      dedup.push(p);
    }
  }
  if (dedup.length >= 2 && Math.hypot(dedup[0][0] - dedup[dedup.length - 1][0], dedup[0][1] - dedup[dedup.length - 1][1]) <= 0.35) {
    dedup.pop();
  }
  if (dedup.length < 3) return null;

  let simplified = dedup;
  if (dedup.length > 4 && eps > 0) {
    let farIdx = 0;
    let farD2 = -1;
    for (let i = 1; i < dedup.length; i++) {
      const d2 = (dedup[i][0] - dedup[0][0]) ** 2 + (dedup[i][1] - dedup[0][1]) ** 2;
      if (d2 > farD2) {
        farD2 = d2;
        farIdx = i;
      }
    }
    const open = [...dedup.slice(farIdx), ...dedup.slice(0, farIdx), dedup[farIdx]];
    const keep = new Uint8Array(open.length);
    keep[0] = 1;
    keep[open.length - 1] = 1;
    const mid = Math.max(1, open.length - 1 - farIdx);
    keep[mid] = 1;
    const epsSq = eps * eps;
    dpSlice(open, 0, mid, epsSq, keep);
    dpSlice(open, mid, open.length - 1, epsSq, keep);
    const out = [];
    for (let i = 0; i < open.length - 1; i++) {
      if (keep[i]) out.push(open[i]);
    }
    if (out.length >= 3) simplified = out;
  }

  const finalPts = [];
  for (let i = 0; i < simplified.length; i++) {
    const a = simplified[(i - 1 + simplified.length) % simplified.length];
    const b = simplified[i];
    const c = simplified[(i + 1) % simplified.length];
    const cross = Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]));
    const base = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (base > 0.1 && cross / base > 0.1) {
      finalPts.push(b);
    }
  }
  const res = finalPts.length >= 3 ? finalPts : simplified;
  // Filter again after removing collinear corners so edges stay >= 0.35 m and unique after quantization
  const clean = [];
  for (const p of res) {
    const prev = clean[clean.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 0.35) clean.push(p);
  }
  if (clean.length >= 2 && Math.hypot(clean[0][0] - clean[clean.length - 1][0], clean[0][1] - clean[clean.length - 1][1]) <= 0.35) {
    clean.pop();
  }
  if (clean.length < 3) return null;
  if (signedAreaXZ(clean) > 0) clean.reverse();
  return clean;
}

function cleanAndSimplifyRing(ring, baseEps) {
  let eps = baseEps;
  let res = simplifyPass(ring, eps);
  while (res && res.length > 128 && eps < 12) {
    eps *= 1.45;
    res = simplifyPass(ring, eps);
  }
  if (!res || res.length > 128 || res.length < 3) return null;
  return res;
}

function triangulateUpwardXZ(pts) {
  const n = pts.length;
  if (n < 3) return [];
  if (n === 3) return [[0, 1, 2]];

  const indices = Array.from({ length: n }, (_, i) => i);
  const tris = [];
  const crossXZ = (ai, bi, ci) => {
    const a = pts[ai];
    const b = pts[bi];
    const c = pts[ci];
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  };
  const pointInTri = (pIdx, ai, bi, ci) => {
    const px = pts[pIdx][0];
    const pz = pts[pIdx][1];
    const ax = pts[ai][0];
    const az = pts[ai][1];
    const bx = pts[bi][0];
    const bz = pts[bi][1];
    const cx = pts[ci][0];
    const cz = pts[ci][1];
    const s1 = (bx - ax) * (pz - az) - (bz - az) * (px - ax);
    const s2 = (cx - bx) * (pz - bz) - (cz - bz) * (px - bx);
    const s3 = (ax - cx) * (pz - cz) - (az - cz) * (px - cx);
    return s1 <= 1e-6 && s2 <= 1e-6 && s3 <= 1e-6;
  };

  let guard = n * n;
  let i = 0;
  while (indices.length > 3 && guard-- > 0) {
    const m = indices.length;
    const prev = indices[(i - 1 + m) % m];
    const curr = indices[i % m];
    const next = indices[(i + 1) % m];
    if (crossXZ(prev, curr, next) < -1e-6) {
      let empty = true;
      for (let k = 0; k < m; k++) {
        const idx = indices[k];
        if (idx === prev || idx === curr || idx === next) continue;
        if (pointInTri(idx, prev, curr, next)) {
          empty = false;
          break;
        }
      }
      if (empty) {
        tris.push([prev, curr, next]);
        indices.splice(i % m, 1);
        i = i % indices.length;
        continue;
      }
    }
    i = (i + 1) % m;
  }

  if (indices.length === 3) {
    if (crossXZ(indices[0], indices[1], indices[2]) < -1e-7) {
      tris.push([indices[0], indices[1], indices[2]]);
    }
  } else if (tris.length === 0) {
    for (let k = 1; k + 1 < n; k++) {
      if (crossXZ(0, k, k + 1) < -1e-6) tris.push([0, k, k + 1]);
    }
  }

  return tris;
}

function parseHexColour(hex) {
  if (!hex) return null;
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// ---------------------------------------------------------------------------
// Multi-Layer MVT Decoder & Full Greater Jerusalem Chunked Builder (`JMCH` v1)
// ---------------------------------------------------------------------------

const FULL_RADIUS_M = 6500;
const FULL_CHUNK_SIZE_M = 1200; // Clean 1.2 km cells -> near chunks < 200 KB each, crisp frustum culling
const FULL_LOCAL_SCALE = 0.05; // 5 cm Int16 precision covering ±1638 m around chunk origin
const FULL_Y_SCALE = 0.05;     // 5 cm Int16 vertical precision covering ±1638 m elevation

function decodeMvtGeometry(geom, isPolygon) {
  const parts = [];
  let cur = [];
  let cx = 0;
  let cy = 0;
  let i = 0;
  const minLen = isPolygon ? 3 : 2;
  while (i < geom.length) {
    const cmdInt = geom[i++];
    const cmd = cmdInt & 7;
    const count = cmdInt >>> 3;
    if (cmd === 1 || cmd === 2) {
      for (let k = 0; k < count && i + 1 < geom.length; k++) {
        const dx = geom[i++];
        const dy = geom[i++];
        cx += (dx >>> 1) ^ -(dx & 1);
        cy += (dy >>> 1) ^ -(dy & 1);
        if (cmd === 1) {
          if (cur.length >= minLen) parts.push(cur);
          cur = [[cx, cy]];
        } else {
          cur.push([cx, cy]);
        }
      }
    } else if (cmd === 7) {
      if (cur.length >= 3) parts.push(cur);
      cur = [];
    }
  }
  if (cur.length >= minLen) parts.push(cur);
  return parts;
}

function decodeMvtMultiLayers(rawBuf) {
  const buf = rawBuf[0] === 0x1f && rawBuf[1] === 0x8b ? zlib.gunzipSync(rawBuf) : rawBuf;
  const tileReader = makeReader(buf);
  const buildings = [];
  const roads = [];
  const greens = [];

  while (tileReader.pos < tileReader.end) {
    const tag = tileReader.readVarint();
    if ((tag >>> 3) !== 3 || (tag & 7) !== 2) {
      tileReader.skip(tag & 7);
      continue;
    }
    const [ls, le] = tileReader.readBytes();
    const layerReader = makeReader(buf, ls, le);
    let layerName = '';
    let extent = 4096;
    const keys = [];
    const values = [];
    const featureSlices = [];

    while (layerReader.pos < layerReader.end) {
      const ltag = layerReader.readVarint();
      const lfield = ltag >>> 3;
      const lwire = ltag & 7;
      if (lfield === 1 && lwire === 2) {
        const [s, e] = layerReader.readBytes();
        layerName = buf.toString('utf8', s, e);
      } else if (lfield === 2 && lwire === 2) {
        featureSlices.push(layerReader.readBytes());
      } else if (lfield === 3 && lwire === 2) {
        const [s, e] = layerReader.readBytes();
        keys.push(buf.toString('utf8', s, e));
      } else if (lfield === 4 && lwire === 2) {
        const [s, e] = layerReader.readBytes();
        values.push(decodeMvtValue(buf, s, e));
      } else if (lfield === 5 && lwire === 0) {
        extent = layerReader.readVarint();
      } else {
        layerReader.skip(lwire);
      }
    }

    if (layerName !== 'building' && layerName !== 'transportation' && layerName !== 'landcover' && layerName !== 'landuse') {
      continue;
    }

    for (const [fsStart, fsEnd] of featureSlices) {
      const fr = makeReader(buf, fsStart, fsEnd);
      let featureId = 0n;
      const tags = [];
      let geomType = 0;
      const geom = [];

      while (fr.pos < fr.end) {
        const ftag = fr.readVarint();
        const ffield = ftag >>> 3;
        const fwire = ftag & 7;
        if (ffield === 1 && fwire === 0) {
          featureId = fr.readVarintBig();
        } else if (ffield === 2 && fwire === 2) {
          const [s, e] = fr.readBytes();
          const pr = makeReader(buf, s, e);
          while (pr.pos < pr.end) tags.push(pr.readVarint());
        } else if (ffield === 3 && fwire === 0) {
          geomType = fr.readVarint();
        } else if (ffield === 4 && fwire === 2) {
          const [s, e] = fr.readBytes();
          const pr = makeReader(buf, s, e);
          while (pr.pos < pr.end) geom.push(pr.readVarint());
        } else {
          fr.skip(fwire);
        }
      }

      if (geom.length === 0) continue;
      const props = {};
      for (let i = 0; i + 1 < tags.length; i += 2) {
        const k = keys[tags[i]];
        const v = values[tags[i + 1]];
        if (k !== undefined) props[k] = v;
      }

      if (layerName === 'building' && geomType === 3) {
        if (props.hide_3d) continue;
        const rings = decodeMvtGeometry(geom, true);
        const outerRings = [];
        for (const ring of rings) {
          let area2 = 0;
          for (let r = 0; r < ring.length; r++) {
            const a = ring[r];
            const b = ring[(r + 1) % ring.length];
            area2 += a[0] * b[1] - b[0] * a[1];
          }
          if (area2 > 0) outerRings.push(ring);
        }
        if (outerRings.length > 0) {
          buildings.push({
            id: featureId,
            extent,
            rings: outerRings,
            renderHeight: Number(props.render_height ?? 9),
            renderMinHeight: Number(props.render_min_height ?? 0),
            colour: typeof props.colour === 'string' ? props.colour : null,
          });
        }
      } else if (layerName === 'transportation' && geomType === 2) {
        if (props.brunnel === 'tunnel') continue;
        const cls = String(props.class ?? '');
        const sub = String(props.subclass ?? '');
        if (!cls || cls.endsWith('_construction')) continue;
        const lines = decodeMvtGeometry(geom, false);
        if (lines.length > 0) {
          roads.push({
            id: featureId,
            extent,
            lines,
            cls,
            sub,
            isBridge: props.brunnel === 'bridge',
          });
        }
      } else if ((layerName === 'landcover' || layerName === 'landuse') && geomType === 3) {
        const cls = String(props.class ?? '');
        const sub = String(props.subclass ?? '');
        let kind = null;
        if (layerName === 'landcover') {
          if (cls === 'wood') kind = 'wood';
          else if (sub === 'park' || sub === 'garden' || sub === 'recreation_ground' || sub === 'village_green') kind = 'park';
          else if (sub === 'orchard') kind = 'orchard';
          else if (sub === 'scrub' || sub === 'meadow' || sub === 'grassland') kind = 'scrub';
        } else if (layerName === 'landuse') {
          if (cls === 'cemetery' || cls === 'park' || cls === 'university' || cls === 'college') kind = 'park';
        }
        if (!kind) continue;
        const rings = decodeMvtGeometry(geom, true);
        const outerRings = [];
        for (const ring of rings) {
          let area2 = 0;
          for (let r = 0; r < ring.length; r++) {
            const a = ring[r];
            const b = ring[(r + 1) % ring.length];
            area2 += a[0] * b[1] - b[0] * a[1];
          }
          if (area2 > 0) outerRings.push(ring);
        }
        if (outerRings.length > 0) {
          greens.push({ extent, rings: outerRings, kind });
        }
      }
    }
  }

  return { buildings, roads, greens };
}

/**
 * Separates Jerusalem Light Rail (`code 6`) from heavy rail (`code 7`, M12 fix).
 */
function classifyRoad(cls, sub) {
  if (sub === 'light_rail' || sub === 'tram' || (cls === 'transit' && sub !== 'rail' && sub !== 'subway')) {
    return { code: 6, priority: 0, halfW: 2.2, yOff: 0.44, lit: 1, trees: true };
  }
  if (cls === 'rail' || sub === 'rail') {
    return { code: 7, priority: 5, halfW: 2.4, yOff: 0.34, lit: 0, trees: false };
  }
  if (cls === 'motorway' || cls === 'trunk') {
    return { code: 0, priority: 1, halfW: 5.6, yOff: 0.42, lit: 1, trees: false };
  }
  if (cls === 'primary') {
    return { code: 1, priority: 2, halfW: 4.8, yOff: 0.40, lit: 1, trees: true };
  }
  if (cls === 'secondary') {
    return { code: 2, priority: 3, halfW: 3.8, yOff: 0.36, lit: 1, trees: true };
  }
  if (cls === 'tertiary') {
    return { code: 3, priority: 4, halfW: 3.0, yOff: 0.32, lit: 0, trees: true };
  }
  if (cls === 'minor' || cls === 'service') {
    return { code: 4, priority: 6, halfW: 2.1, yOff: 0.28, lit: 0, trees: false };
  }
  if (cls === 'path' || cls === 'track') {
    if (sub === 'pedestrian' || sub === 'footway' || sub === 'steps' || sub === 'cycleway') {
      return { code: 5, priority: 7, halfW: 1.35, yOff: 0.24, lit: 0, trees: false };
    }
    return null;
  }
  return null;
}

function simplifyPolyline(pts, eps) {
  if (pts.length <= 2) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  dpSlice(pts, 0, pts.length - 1, eps * eps, keep);
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    if (keep[i]) out.push(pts[i]);
  }
  return out.length >= 2 ? out : [pts[0], pts[pts.length - 1]];
}

function hashSeed(a, b) {
  const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453123;
  return s - Math.floor(s);
}

async function buildFullModernJerusalem({
  terrainHeightAt,
  MOUNT_APPROACHES,
  fullMod,
}) {
  const {
    buildAllExclusionZones,
    polyToPolyDistance,
    segmentToPolyDistance,
    pointToPolyDistance,
    polygonAreaCentroid,
    isStarShapedPitchedRoof,
    renderedTerrainHeightAt,
    renderedTerrainMinMaxAt,
  } = fullMod;

  const outRoot = path.join(ROOT, 'public/data/jerusalem-modern');
  const chunksDir = path.join(outRoot, 'chunks');
  fs.rmSync(chunksDir, { recursive: true, force: true });
  fs.mkdirSync(chunksDir, { recursive: true });

  console.log('\n[Full City] 1/5 Fetching OpenFreeMap Z14 planet TileJSON...');
  const metadata = await fetchBuffer('https://tiles.openfreemap.org/planet', 'openfreemap', 1024 * 1024);
  const tileJson = JSON.parse(metadata.toString('utf8'));
  const pbfTemplate = tileJson.tiles?.[0];
  if (typeof pbfTemplate !== 'string' || !pbfTemplate.endsWith('/{z}/{x}/{y}.pbf')) {
    throw new Error('Invalid OpenFreeMap TileJSON template');
  }
  tileUrl(pbfTemplate, 'openfreemap');

  const [nx0, ny0] = worldToNorm(X0 - FULL_RADIUS_M, Z0 - FULL_RADIUS_M);
  const [nx1, ny1] = worldToNorm(X0 + FULL_RADIUS_M, Z0 + FULL_RADIUS_M);
  const n14 = 1 << 14;
  const txMin = Math.floor(nx0 * n14);
  const txMax = Math.floor(nx1 * n14);
  const tyMin = Math.floor(ny0 * n14);
  const tyMax = Math.floor(ny1 * n14);
  const tileCoords = [];
  for (let ty = tyMin; ty <= tyMax; ty++) {
    for (let tx = txMin; tx <= txMax; tx++) {
      tileCoords.push({ z: 14, x: tx, y: ty });
    }
  }
  console.log(`[Full City] 2/5 Fetching ${tileCoords.length} OpenFreeMap Z14 tiles (${txMin}..${txMax} x ${tyMin}..${tyMax})...`);

  const decodedTiles = new Array(tileCoords.length);
  await mapLimit(tileCoords, 6, async ({ z, x, y }, idx) => {
    const url = pbfTemplate
      .replace('{z}', String(z))
      .replace('{x}', String(x))
      .replace('{y}', String(y));
    const pbf = await fetchBuffer(url, 'openfreemap', 8 * 1024 * 1024);
    decodedTiles[idx] = { z, x, y, ...decodeMvtMultiLayers(pbf) };
  });

  // Single-source-of-truth full polygon exclusions (C1 + H3 + M10)
  const exclusionZones = buildAllExclusionZones(MOUNT_APPROACHES);
  const buildingHitsExclusion = (ring, minX, maxX, minZ, maxZ) => {
    for (let i = 0; i < exclusionZones.length; i++) {
      const z = exclusionZones[i];
      const pad = z.pad + 0.5;
      if (maxX < z.minX - pad || minX > z.maxX + pad || maxZ < z.minZ - pad || minZ > z.maxZ + pad) continue;
      if (polyToPolyDistance(ring, z.poly) <= pad) return true;
    }
    return false;
  };
  const segmentHitsExclusion = (ax, az, bx, bz, buffer) => {
    const sMinX = Math.min(ax, bx) - buffer;
    const sMaxX = Math.max(ax, bx) + buffer;
    const sMinZ = Math.min(az, bz) - buffer;
    const sMaxZ = Math.max(az, bz) + buffer;
    for (let i = 0; i < exclusionZones.length; i++) {
      const z = exclusionZones[i];
      const pad = z.pad + buffer;
      if (sMaxX < z.minX - z.pad || sMinX > z.maxX + z.pad || sMaxZ < z.minZ - z.pad || sMinZ > z.maxZ + z.pad) continue;
      if (segmentToPolyDistance(ax, az, bx, bz, z.poly) <= pad) return true;
    }
    return false;
  };
  const pointHitsExclusion = (px, pz, buffer) => {
    for (let i = 0; i < exclusionZones.length; i++) {
      const z = exclusionZones[i];
      const pad = z.pad + buffer;
      if (px < z.minX - pad || px > z.maxX + pad || pz < z.minZ - pad || pz > z.maxZ + pad) continue;
      if (pointToPolyDistance(px, pz, z.poly) <= pad) return true;
    }
    return false;
  };

  const chunkOf = (wx, wz) => [
    Math.floor((wx - X0 + FULL_CHUNK_SIZE_M * 0.5) / FULL_CHUNK_SIZE_M),
    Math.floor((wz - Z0 + FULL_CHUNK_SIZE_M * 0.5) / FULL_CHUNK_SIZE_M),
  ];
  const chunkOrigin = (gx, gz) => [X0 + gx * FULL_CHUNK_SIZE_M, Z0 + gz * FULL_CHUNK_SIZE_M];
  const chunkMap = new Map();
  const getChunk = (gx, gz) => {
    const id = `c_${gx}_${gz}`;
    let c = chunkMap.get(id);
    if (!c) {
      const [originX, originZ] = chunkOrigin(gx, gz);
      c = {
        id,
        gx,
        gz,
        originX,
        originZ,
        buildings: [],
        roads: [],
        trees: [],
        roadMeters: 0,
        minX: Infinity,
        maxX: -Infinity,
        minY: Infinity,
        maxY: -Infinity,
        minZ: Infinity,
        maxZ: -Infinity,
      };
      chunkMap.set(id, c);
    }
    return c;
  };
  const expandChunkBounds = (c, x, y, z) => {
    if (x < c.minX) c.minX = x;
    if (x > c.maxX) c.maxX = x;
    if (y < c.minY) c.minY = y;
    if (y > c.maxY) c.maxY = y;
    if (z < c.minZ) c.minZ = z;
    if (z > c.maxZ) c.maxZ = z;
  };

  const qLocal = (val, origin) =>
    Math.max(-32767, Math.min(32767, Math.round((val - origin) / FULL_LOCAL_SCALE)));
  const qY = (val) =>
    Math.max(-32767, Math.min(32767, Math.round(val / FULL_Y_SCALE)));

  // Fast 4 m occupancy grid covering ±6600 m around Even HaShtiyah
  const OCC_HALF = 6600;
  const OCC_CELL = 4;
  const OCC_DIM = Math.ceil((OCC_HALF * 2) / OCC_CELL);
  const occGrid = new Uint8Array(OCC_DIM * OCC_DIM);
  const occIndex = (wx, wz) => {
    const ix = Math.floor((wx - (X0 - OCC_HALF)) / OCC_CELL);
    const iz = Math.floor((wz - (Z0 - OCC_HALF)) / OCC_CELL);
    if (ix < 0 || iz < 0 || ix >= OCC_DIM || iz >= OCC_DIM) return -1;
    return iz * OCC_DIM + ix;
  };
  const markDisc = (wx, wz, radius, bit) => {
    const rCells = Math.ceil(radius / OCC_CELL);
    const cx = Math.floor((wx - (X0 - OCC_HALF)) / OCC_CELL);
    const cz = Math.floor((wz - (Z0 - OCC_HALF)) / OCC_CELL);
    const r2 = radius * radius;
    for (let dz = -rCells; dz <= rCells; dz++) {
      const iz = cz + dz;
      if (iz < 0 || iz >= OCC_DIM) continue;
      for (let dx = -rCells; dx <= rCells; dx++) {
        const ix = cx + dx;
        if (ix < 0 || ix >= OCC_DIM) continue;
        if ((dx * OCC_CELL) ** 2 + (dz * OCC_CELL) ** 2 <= r2) {
          occGrid[iz * OCC_DIM + ix] |= bit;
        }
      }
    }
  };

  console.log('[Full City] 3/5 Extracting deduplicated 3D buildings & draped OSM streets/rail...');
  let keptBuildings = 0;
  let skippedBldgExcluded = 0;
  let skippedBldgSmall = 0;
  let skippedBldgDup = 0;
  let pitchedRoofCount = 0;
  let totalRoadMeters = 0;
  let totalRoadPolys = 0;
  let skippedRoadDupSegs = 0;
  let heavyRailMeters = 0;
  let lightRailMeters = 0;
  const boulevardCandidates = [];

  // Building deduplication structures (H8 fix): exact quantized ring hash + spatial bucket check
  const seenBuildingHashes = new Set();
  const seenBuildingBuckets = new Map();
  const isDuplicateBuilding = (ring, cx, cz, area, h) => {
    const vertsKey = ring
      .map((p) => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`)
      .sort()
      .join(';');
    if (seenBuildingHashes.has(vertsKey)) return true;

    const bx = Math.floor(cx / 4);
    const bz = Math.floor(cz / 4);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const list = seenBuildingBuckets.get(`${bx + dx},${bz + dz}`);
        if (!list) continue;
        for (const prev of list) {
          if (Math.hypot(prev.cx - cx, prev.cz - cz) < 1.8 && Math.abs(prev.h - h) < 1.0) {
            const ratio = prev.area > 0 ? area / prev.area : 0;
            if (ratio >= 0.80 && ratio <= 1.25) return true;
          }
        }
      }
    }
    seenBuildingHashes.add(vertsKey);
    const key = `${bx},${bz}`;
    let list = seenBuildingBuckets.get(key);
    if (!list) {
      list = [];
      seenBuildingBuckets.set(key, list);
    }
    list.push({ cx, cz, area, h });
    return false;
  };

  // --- Layer 1: Deduplicated 3D Buildings ---
  for (const tile of decodedTiles) {
    const nTiles = 1 << tile.z;
    for (const feat of tile.buildings) {
      const ext = feat.extent || 4096;
      for (const rawRing of feat.rings) {
        const worldRing = rawRing.map(([lx, ly]) => {
          const nx = (tile.x + lx / ext) / nTiles;
          const ny = (tile.y + ly / ext) / nTiles;
          return normToWorld(nx, ny);
        });

        let minX = Infinity;
        let maxX = -Infinity;
        let minZ = Infinity;
        let maxZ = -Infinity;
        for (const p of worldRing) {
          if (p[0] < minX) minX = p[0];
          if (p[0] > maxX) maxX = p[0];
          if (p[1] < minZ) minZ = p[1];
          if (p[1] > maxZ) maxZ = p[1];
        }
        const { cx, cz, area: rawArea } = polygonAreaCentroid(worldRing);
        const distFromCenter = Math.hypot(cx - X0, cz - Z0);
        if (distFromCenter > FULL_RADIUS_M) continue;
        if (rawArea < 14) {
          skippedBldgSmall += 1;
          continue;
        }

        if (buildingHitsExclusion(worldRing, minX, maxX, minZ, maxZ)) {
          skippedBldgExcluded += 1;
          continue;
        }

        const eps = distFromCenter < 2000 ? 0.55 : distFromCenter < 4500 ? 0.90 : 1.35;
        const ring = cleanAndSimplifyRing(worldRing, eps);
        if (!ring || ring.length < 3 || ring.length > 128) {
          skippedBldgSmall += 1;
          continue;
        }
        const cleanedMeta = polygonAreaCentroid(ring);
        if (cleanedMeta.area < 10) {
          skippedBldgSmall += 1;
          continue;
        }
        if (buildingHitsExclusion(ring, minX, maxX, minZ, maxZ)) {
          skippedBldgExcluded += 1;
          continue;
        }

        const roofTris = triangulateUpwardXZ(ring);
        if (roofTris.length === 0 || roofTris.length > 126) {
          skippedBldgSmall += 1;
          continue;
        }

        const h = Math.max(4.0, Math.min(185, feat.renderHeight || 9.0));
        const minH = Math.max(0, Math.min(h - 2, feat.renderMinHeight || 0));

        if (isDuplicateBuilding(ring, cleanedMeta.cx, cleanedMeta.cz, cleanedMeta.area, h)) {
          skippedBldgDup += 1;
          continue;
        }

        const [gx, gz] = chunkOf(cleanedMeta.cx, cleanedMeta.cz);
        const chunk = getChunk(gx, gz);
        let fitsChunk = true;
        for (const p of ring) {
          if (Math.abs(p[0] - chunk.originX) > 1580 || Math.abs(p[1] - chunk.originZ) > 1580) {
            fitsChunk = false;
            break;
          }
        }
        if (!fitsChunk) continue;

        // Quantize ring early so star-shaped pitched roof check & terrain grounding use exact decoded coordinates!
        const quantRing = ring.map((p) => [
          chunk.originX + qLocal(p[0], chunk.originX) * FULL_LOCAL_SCALE,
          chunk.originZ + qLocal(p[1], chunk.originZ) * FULL_LOCAL_SCALE,
        ]);

        // Sample fine, coarse, continuous, AND outer-skirt rendered terrain triangles across full footprint
        const cRange = renderedTerrainMinMaxAt(cleanedMeta.cx, cleanedMeta.cz);
        let minGroundY = cRange.min;
        let maxGroundY = cRange.max;
        for (let i = 0; i < quantRing.length; i++) {
          const p = quantRing[i];
          const q = quantRing[(i + 1) % quantRing.length];
          const pr = renderedTerrainMinMaxAt(p[0], p[1]);
          const mr = renderedTerrainMinMaxAt((p[0] + q[0]) * 0.5, (p[1] + q[1]) * 0.5);
          if (pr.min < minGroundY) minGroundY = pr.min;
          if (mr.min < minGroundY) minGroundY = mr.min;
          if (pr.max > maxGroundY) maxGroundY = pr.max;
          if (mr.max > maxGroundY) maxGroundY = mr.max;
        }

        const botY = minGroundY - 6.0;
        const baseY = maxGroundY + minH;
        const topY = Math.max(baseY + 3.6, maxGroundY + h);
        const visibleH = Math.max(3.0, topY - baseY);

        // Classify roof type (strictly star-shaped validation for pitched terracotta roofs — M11 fix!)
        const seed = hashSeed(cleanedMeta.cx * 0.071, cleanedMeta.cz * 0.093);
        const seed2 = hashSeed(cleanedMeta.cx * 0.137 + 4.1, cleanedMeta.cz * 0.053 - 2.7);
        const inHistoricWest = cleanedMeta.cx < -500 && cleanedMeta.cx > -3200 && cleanedMeta.cz > -1400 && cleanedMeta.cz < 1900;
        let roofType = 0;
        if (h >= 28) {
          roofType = 3;
        } else if (
          h >= 4.8 &&
          h <= 13.5 &&
          cleanedMeta.area >= 55 &&
          cleanedMeta.area <= 580 &&
          quantRing.length <= 8 &&
          (inHistoricWest ? seed < 0.36 : seed < 0.14) &&
          isStarShapedPitchedRoof(quantRing).ok
        ) {
          roofType = 1;
          pitchedRoofCount += 1;
        } else if (cleanedMeta.area >= 850 && h >= 11) {
          roofType = 2;
        }

        const osmCol = parseHexColour(feat.colour);
        let wr = 224 + (seed - 0.5) * 24;
        let wg = 208 + (seed - 0.5) * 22 + (seed2 - 0.5) * 8;
        let wb = 178 + (seed - 0.5) * 22 + (seed2 - 0.5) * 10;
        if (roofType === 3) {
          wr = 236 + (seed - 0.5) * 14;
          wg = 228 + (seed - 0.5) * 14;
          wb = 212 + (seed - 0.5) * 14;
        } else if (roofType === 1) {
          wr = 228 + (seed - 0.5) * 16;
          wg = 206 + (seed - 0.5) * 16;
          wb = 170 + (seed - 0.5) * 16;
        }
        if (osmCol) {
          wr = wr * 0.62 + osmCol[0] * 0.38;
          wg = wg * 0.62 + osmCol[1] * 0.38;
          wb = wb * 0.62 + osmCol[2] * 0.38;
        }
        const rByte = Math.max(120, Math.min(250, Math.round(wr)));
        const gByte = Math.max(110, Math.min(242, Math.round(wg)));
        const bByte = Math.max(96, Math.min(228, Math.round(wb)));
        const towerMix6 = Math.max(0, Math.min(63, Math.round(Math.max(0, Math.min(1, (h - 22) / 30)) * 63)));
        const flags = (towerMix6 << 2) | (roofType & 0x03);

        chunk.buildings.push({
          ring: quantRing,
          roofTris,
          botY,
          topY,
          visibleH,
          r: rByte,
          g: gByte,
          b: bByte,
          flags,
        });
        for (const p of quantRing) {
          expandChunkBounds(chunk, p[0], botY, p[1]);
          expandChunkBounds(chunk, p[0], topY, p[1]);
        }
        keptBuildings += 1;

        // Rasterize building footprint (+2.5 m pad) into tree occupancy grid
        const bPad = 2.5;
        const bx0 = Math.floor((minX - bPad - (X0 - OCC_HALF)) / OCC_CELL);
        const bx1 = Math.ceil((maxX + bPad - (X0 - OCC_HALF)) / OCC_CELL);
        const bz0 = Math.floor((minZ - bPad - (Z0 - OCC_HALF)) / OCC_CELL);
        const bz1 = Math.ceil((maxZ + bPad - (Z0 - OCC_HALF)) / OCC_CELL);
        const smallBox = (maxX - minX) <= 28 && (maxZ - minZ) <= 28;
        for (let iz = Math.max(0, bz0); iz <= Math.min(OCC_DIM - 1, bz1); iz++) {
          const wz = (Z0 - OCC_HALF) + (iz + 0.5) * OCC_CELL;
          for (let ix = Math.max(0, bx0); ix <= Math.min(OCC_DIM - 1, bx1); ix++) {
            const wx = (X0 - OCC_HALF) + (ix + 0.5) * OCC_CELL;
            if (smallBox || pointInPolyXZ(wx, wz, quantRing) || minDistToEdgesXZ(wx, wz, quantRing) <= bPad) {
              occGrid[iz * OCC_DIM + ix] |= 1;
            }
          }
        }
      }
    }
  }

  // --- Layer 2: Deduplicated OSM Streets, Avenues, Paths, Light Rail & Heavy Rail ---
  // Collect and sort by priority so tile-boundary overlaps always keep the higher-priority road class.
  const allRoadItems = [];
  for (const tile of decodedTiles) {
    const nTiles = 1 << tile.z;
    for (const feat of tile.roads) {
      const spec = classifyRoad(feat.cls, feat.sub);
      if (!spec) continue;
      allRoadItems.push({ tile, nTiles, feat, spec });
    }
  }
  allRoadItems.sort((a, b) => a.spec.priority - b.spec.priority);

  const seenRoadSegs = new Set();
  const segKey = (ax, az, bx, bz) => {
    const qax = Math.round(ax * 2);
    const qaz = Math.round(az * 2);
    const qbx = Math.round(bx * 2);
    const qbz = Math.round(bz * 2);
    if (qax < qbx || (qax === qbx && qaz <= qbz)) {
      return `${qax},${qaz}|${qbx},${qbz}`;
    }
    return `${qbx},${qbz}|${qax},${qaz}`;
  };

  for (const { tile, nTiles, feat, spec } of allRoadItems) {
    const ext = feat.extent || 4096;
    for (const rawLine of feat.lines) {
      const worldPts = rawLine.map(([lx, ly]) => {
        const nx = (tile.x + lx / ext) / nTiles;
        const ny = (tile.y + ly / ext) / nTiles;
        return normToWorld(nx, ny);
      });
      if (worldPts.length < 2) continue;

      const midPt = worldPts[worldPts.length >> 1];
      const approxDist = Math.hypot(midPt[0] - X0, midPt[1] - Z0);
      if (approxDist > FULL_RADIUS_M + 300) continue;
      if (spec.code === 5 && approxDist > 3200) continue;

      const simpEps = approxDist < 2600 ? 1.0 : 1.6;
      const simplified = simplifyPolyline(worldPts, simpEps);
      const maxStep = approxDist < 2800 ? 14 : 20;

      // Subdivide, check exact buffered segment-polygon exclusions, deduplicate segments, and assign each
      // segment cleanly to ONE chunk by its midpoint (0 duplicate road segments across chunks/tiles!).
      const chunkRuns = []; // Array of { gx, gz, pts }
      let curRun = null;

      const flushRun = () => {
        if (curRun && curRun.pts.length >= 2) {
          chunkRuns.push(curRun);
        }
        curRun = null;
      };

      for (let i = 0; i + 1 < simplified.length; i++) {
        const a = simplified[i];
        const b = simplified[i + 1];
        const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (segLen < 0.4) continue;
        const steps = Math.max(1, Math.ceil(segLen / maxStep));
        for (let s = 0; s < steps; s++) {
          const t0 = s / steps;
          const t1 = (s + 1) / steps;
          const p0x = a[0] + (b[0] - a[0]) * t0;
          const p0z = a[1] + (b[1] - a[1]) * t0;
          const p1x = a[0] + (b[0] - a[0]) * t1;
          const p1z = a[1] + (b[1] - a[1]) * t1;
          const stepLen = Math.hypot(p1x - p0x, p1z - p0z);
          if (stepLen < 0.35) continue;

          const mx = (p0x + p1x) * 0.5;
          const mz = (p0z + p1z) * 0.5;
          const outOfBounds =
            Math.hypot(p0x - X0, p0z - Z0) > FULL_RADIUS_M ||
            Math.hypot(p1x - X0, p1z - Z0) > FULL_RADIUS_M;
          const capPad = Math.min(spec.halfW * 0.42, stepLen * 0.25);
          const roadBuf = spec.halfW + capPad + 0.8;

          if (outOfBounds || segmentHitsExclusion(p0x, p0z, p1x, p1z, roadBuf)) {
            flushRun();
            continue;
          }

          const [gx, gz] = chunkOf(mx, mz);
          const [origX, origZ] = chunkOrigin(gx, gz);
          if (
            Math.abs(p0x - origX) > 1550 ||
            Math.abs(p0z - origZ) > 1550 ||
            Math.abs(p1x - origX) > 1550 ||
            Math.abs(p1z - origZ) > 1550
          ) {
            flushRun();
            continue;
          }

          // Quantize to exact Float32-origin + Float32-scale + Int16 decoded coordinates BEFORE deduplication
          const fOrigX = Math.fround(origX);
          const fOrigZ = Math.fround(origZ);
          const fScale = Math.fround(FULL_LOCAL_SCALE);
          const qp0x = fOrigX + qLocal(p0x, fOrigX) * fScale;
          const qp0z = fOrigZ + qLocal(p0z, fOrigZ) * fScale;
          const qp1x = fOrigX + qLocal(p1x, fOrigX) * fScale;
          const qp1z = fOrigZ + qLocal(p1z, fOrigZ) * fScale;

          const canChain = Boolean(
            curRun &&
            curRun.gx === gx &&
            curRun.gz === gz &&
            curRun.pts.length < 245 &&
            Math.hypot(curRun.pts[curRun.pts.length - 1][0] - qp0x, curRun.pts[curRun.pts.length - 1][1] - qp0z) < 0.01,
          );
          const emitP0x = canChain ? curRun.pts[curRun.pts.length - 1][0] : qp0x;
          const emitP0z = canChain ? curRun.pts[curRun.pts.length - 1][1] : qp0z;
          if (Math.hypot(qp1x - emitP0x, qp1z - emitP0z) < 0.35) {
            flushRun();
            continue;
          }

          const sk = segKey(emitP0x, emitP0z, qp1x, qp1z);
          if (seenRoadSegs.has(sk)) {
            skippedRoadDupSegs += 1;
            flushRun();
            continue;
          }
          seenRoadSegs.add(sk);

          if (canChain) {
            curRun.pts.push([qp1x, qp1z]);
          } else {
            flushRun();
            curRun = { gx, gz, pts: [[emitP0x, emitP0z], [qp1x, qp1z]] };
          }
        }
      }
      flushRun();

      for (const run of chunkRuns) {
        const chunk = getChunk(run.gx, run.gz);
        const rPts = run.pts;
        let alongAccum = 0;
        let polyLen = 0;
        for (let i = 0; i + 1 < rPts.length; i++) {
          const a = rPts[i];
          const b = rPts[i + 1];
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          polyLen += len;
          const stamps = Math.max(1, Math.ceil(len / 3));
          const clearRad = spec.halfW + 2.2;
          for (let k = 0; k <= stamps; k++) {
            const t = k / stamps;
            markDisc(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, clearRad, 2);
          }
          if (spec.trees && len > 0.5) {
            const nx = -(b[1] - a[1]) / len;
            const nz = (b[0] - a[0]) / len;
            const spacing = spec.code <= 2 ? 26 : 34;
            const prevStep = Math.floor(alongAccum / spacing);
            alongAccum += len;
            const nextStep = Math.floor(alongAccum / spacing);
            for (let st = prevStep + 1; st <= nextStep; st++) {
              const distAlong = st * spacing - (alongAccum - len);
              const frac = Math.max(0, Math.min(1, distAlong / len));
              const bx = a[0] + (b[0] - a[0]) * frac;
              const bz = a[1] + (b[1] - a[1]) * frac;
              const off = spec.halfW + 3.4;
              const side = (st & 1) === 0 ? 1 : -1;
              boulevardCandidates.push([bx + nx * off * side, bz + nz * off * side, spec.code === 6 ? 0 : 1]);
              if (spec.code <= 2) {
                boulevardCandidates.push([bx - nx * off * side, bz - nz * off * side, 0]);
              }
            }
          }
        }

        const sampled = rPts.map(([px, pz]) => {
          const py = renderedTerrainHeightAt(px, pz, false) + spec.yOff;
          expandChunkBounds(chunk, px, py, pz);
          return [px, py, pz];
        });

        chunk.roads.push({
          roadClass: spec.code,
          flags: (spec.lit ? 1 : 0) | (feat.isBridge ? 2 : 0),
          points: sampled,
        });
        chunk.roadMeters += polyLen;
        totalRoadMeters += polyLen;
        if (spec.code === 6) lightRailMeters += polyLen;
        if (spec.code === 7) heavyRailMeters += polyLen;
        totalRoadPolys += 1;
      }
    }
  }

  console.log('[Full City] 4/5 Placing grounded OSM forest, park & boulevard trees...');
  let keptTrees = 0;

  const tryPlaceTree = (tx, tz, preferCypressChance) => {
    if (Math.hypot(tx - X0, tz - Z0) > FULL_RADIUS_M) return false;
    // Full canopy clearance against ALL exclusion polygons (Har HaBayis, Kotel, Davidson, landmarks)
    if (pointHitsExclusion(tx, tz, 4.8)) return false;

    const idx = occIndex(tx, tz);
    if (idx < 0 || occGrid[idx] !== 0) return false;

    markDisc(tx, tz, 6.5, 4);
    const [gx, gz] = chunkOf(tx, tz);
    const chunk = getChunk(gx, gz);
    if (Math.abs(tx - chunk.originX) > 1550 || Math.abs(tz - chunk.originZ) > 1550) return false;

    const ty = renderedTerrainHeightAt(tx, tz, false);
    const r1 = hashSeed(tx * 0.193, tz * 0.271);
    const r2 = hashSeed(tx * 0.083 + 11.7, tz * 0.149 - 5.3);
    const isOlivePine = r1 < preferCypressChance ? 0 : 1;
    const variant7 = Math.floor(r2 * 128) & 0x7f;
    const kindByte = (variant7 << 1) | isOlivePine;
    const scaleNorm = isOlivePine === 0 ? 0.35 + r2 * 0.65 : 0.25 + r2 * 0.75;
    const scaleByte = Math.max(0, Math.min(255, Math.round(scaleNorm * 255)));

    chunk.trees.push([tx, ty, tz, scaleByte, kindByte]);
    expandChunkBounds(chunk, tx, ty - 1.8, tz);
    expandChunkBounds(chunk, tx, ty + 11.0, tz);
    keptTrees += 1;
    return true;
  };

  for (const tile of decodedTiles) {
    const nTiles = 1 << tile.z;
    for (const feat of tile.greens) {
      const ext = feat.extent || 4096;
      const spacing = feat.kind === 'wood' ? 20 : feat.kind === 'park' || feat.kind === 'orchard' ? 19 : 36;
      const cypressChance = feat.kind === 'park' ? 0.36 : feat.kind === 'wood' ? 0.24 : 0.18;

      for (const rawRing of feat.rings) {
        const ring = rawRing.map(([lx, ly]) => {
          const nx = (tile.x + lx / ext) / nTiles;
          const ny = (tile.y + ly / ext) / nTiles;
          return normToWorld(nx, ny);
        });
        let minX = Infinity;
        let maxX = -Infinity;
        let minZ = Infinity;
        let maxZ = -Infinity;
        for (const p of ring) {
          if (p[0] < minX) minX = p[0];
          if (p[0] > maxX) maxX = p[0];
          if (p[1] < minZ) minZ = p[1];
          if (p[1] > maxZ) maxZ = p[1];
        }
        const cx = (minX + maxX) * 0.5;
        const cz = (minZ + maxZ) * 0.5;
        if (Math.hypot(cx - X0, cz - Z0) > FULL_RADIUS_M + 400) continue;
        if (Math.abs(signedAreaXZ(ring)) < 120) continue;

        const gx0 = Math.floor(minX / spacing) * spacing;
        const gz0 = Math.floor(minZ / spacing) * spacing;
        for (let z = gz0; z <= maxZ; z += spacing) {
          for (let x = gx0; x <= maxX; x += spacing) {
            const jx = (hashSeed(x * 0.11, z * 0.17) - 0.5) * spacing * 0.72;
            const jz = (hashSeed(x * 0.23 + 3.1, z * 0.13 - 1.9) - 0.5) * spacing * 0.72;
            const px = x + jx;
            const pz = z + jz;
            if (!pointInPolyXZ(px, pz, ring)) continue;
            tryPlaceTree(px, pz, cypressChance);
          }
        }
      }
    }
  }

  for (const [bx, bz, preferCypress] of boulevardCandidates) {
    tryPlaceTree(bx, bz, preferCypress ? 0.34 : 0.48);
  }

  console.log('[Full City] 5/5 Packing JMCH v1 spatial chunks & manifest...');
  const chunksSorted = [...chunkMap.values()]
    .filter((c) => c.buildings.length > 0 || c.roads.length > 0 || c.trees.length > 0)
    .sort((a, b) => Math.hypot(a.originX - X0, a.originZ - Z0) - Math.hypot(b.originX - X0, b.originZ - Z0));

  let totalBytes = 0;
  let maxChunkBytes = 0;
  let maxNearChunkBytes = 0;
  const manifestChunks = [];

  for (const c of chunksSorted) {
    let totalRoofVerts = 0;
    let totalRoofTris = 0;
    let bldgBytes = 0;
    for (const b of c.buildings) {
      totalRoofVerts += b.ring.length;
      totalRoofTris += b.roofTris.length;
      bldgBytes += 12 + 4 * b.ring.length + 3 * b.roofTris.length;
    }
    let totalRoadVerts = 0;
    let roadBytes = 0;
    for (const r of c.roads) {
      totalRoadVerts += r.points.length;
      roadBytes += 4 + 6 * r.points.length;
    }
    const treeBytes = c.trees.length * 8;

    const buf = Buffer.alloc(48 + bldgBytes + roadBytes + treeBytes);
    buf.write('JMCH', 0, 'ascii');
    buf.writeUInt32LE(1, 4);
    buf.writeFloatLE(c.originX, 8);
    buf.writeFloatLE(c.originZ, 12);
    buf.writeFloatLE(FULL_LOCAL_SCALE, 16);
    buf.writeFloatLE(FULL_Y_SCALE, 20);
    buf.writeUInt32LE(c.buildings.length, 24);
    buf.writeUInt32LE(totalRoofVerts, 28);
    buf.writeUInt32LE(totalRoofTris, 32);
    buf.writeUInt32LE(c.roads.length, 36);
    buf.writeUInt32LE(totalRoadVerts, 40);
    buf.writeUInt32LE(c.trees.length, 44);

    let off = 48;
    for (const b of c.buildings) {
      const n = b.ring.length;
      const triCount = b.roofTris.length;
      buf.writeUInt8(n, off++);
      buf.writeUInt8(triCount, off++);
      buf.writeInt16LE(qY(b.botY), off); off += 2;
      buf.writeInt16LE(qY(b.topY), off); off += 2;
      buf.writeUInt16LE(Math.min(65535, Math.round(b.visibleH * 16)), off); off += 2;
      buf.writeUInt8(b.r, off++);
      buf.writeUInt8(b.g, off++);
      buf.writeUInt8(b.b, off++);
      buf.writeUInt8(b.flags, off++);
      for (let i = 0; i < n; i++) {
        buf.writeInt16LE(qLocal(b.ring[i][0], c.originX), off); off += 2;
        buf.writeInt16LE(qLocal(b.ring[i][1], c.originZ), off); off += 2;
      }
      for (let t = 0; t < triCount; t++) {
        const tri = b.roofTris[t];
        buf.writeUInt8(tri[0], off++);
        buf.writeUInt8(tri[1], off++);
        buf.writeUInt8(tri[2], off++);
      }
    }

    for (const r of c.roads) {
      buf.writeUInt8(r.roadClass, off++);
      buf.writeUInt8(r.flags, off++);
      buf.writeUInt16LE(r.points.length, off); off += 2;
      for (const pt of r.points) {
        buf.writeInt16LE(qLocal(pt[0], c.originX), off); off += 2;
        buf.writeInt16LE(qY(pt[1]), off); off += 2;
        buf.writeInt16LE(qLocal(pt[2], c.originZ), off); off += 2;
      }
    }

    for (const tr of c.trees) {
      buf.writeInt16LE(qLocal(tr[0], c.originX), off); off += 2;
      buf.writeInt16LE(qY(tr[1]), off); off += 2;
      buf.writeInt16LE(qLocal(tr[2], c.originZ), off); off += 2;
      buf.writeUInt8(tr[3], off++);
      buf.writeUInt8(tr[4], off++);
    }

    const relFile = `chunks/${c.id}.bin`;
    fs.writeFileSync(path.join(outRoot, relFile), buf);
    totalBytes += buf.length;
    if (buf.length > maxChunkBytes) maxChunkBytes = buf.length;

    const half = FULL_CHUNK_SIZE_M * 0.5;
    const dxNear = Math.max(0, Math.abs(c.originX - X0) - half);
    const dzNear = Math.max(0, Math.abs(c.originZ - Z0) - half);
    const minDistFromMount = Math.hypot(dxNear, dzNear);
    const maxDistFromMount = Math.hypot(Math.abs(c.originX - X0) + half, Math.abs(c.originZ - Z0) + half);
    if (minDistFromMount <= 1600 && buf.length > maxNearChunkBytes) {
      maxNearChunkBytes = buf.length;
    }

    manifestChunks.push({
      id: c.id,
      file: relFile,
      gx: c.gx,
      gz: c.gz,
      originX: Number(c.originX.toFixed(2)),
      originZ: Number(c.originZ.toFixed(2)),
      minDistFromMount: Math.round(minDistFromMount),
      maxDistFromMount: Math.round(maxDistFromMount),
      bytes: buf.length,
      buildings: c.buildings.length,
      roadPolylines: c.roads.length,
      roadKm: Number((c.roadMeters / 1000).toFixed(3)),
      trees: c.trees.length,
      bounds: {
        minX: Number(c.minX.toFixed(1)),
        maxX: Number(c.maxX.toFixed(1)),
        minY: Number(c.minY.toFixed(1)),
        maxY: Number(c.maxY.toFixed(1)),
        minZ: Number(c.minZ.toFixed(1)),
        maxZ: Number(c.maxZ.toFixed(1)),
      },
    });
  }

  const manifest = {
    version: 1,
    format: 'JMCH',
    anchor: { lat: LAT0, lon: LON0, x: X0, z: Z0 },
    radiusMeters: FULL_RADIUS_M,
    chunkSizeMeters: FULL_CHUNK_SIZE_M,
    totals: {
      chunks: manifestChunks.length,
      buildings: keptBuildings,
      roadPolylines: totalRoadPolys,
      roadKm: Number((totalRoadMeters / 1000).toFixed(2)),
      trees: keptTrees,
      totalBytes,
    },
    chunks: manifestChunks,
  };
  const manifestPath = path.join(outRoot, 'manifest.json');
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  console.log('\n=== Full Modern Jerusalem Chunked Build Summary (JMCH v1) ===');
  console.log(`  Chunks: ${manifestChunks.length} (${FULL_CHUNK_SIZE_M} m cells across ±${FULL_RADIUS_M / 1000} km)`);
  console.log(`  Buildings: ${keptBuildings.toLocaleString()} (excluded Mount/Arch/Landmarks: ${skippedBldgExcluded}, deduped: ${skippedBldgDup}, tiny: ${skippedBldgSmall}, star-shaped pitched roofs: ${pitchedRoofCount.toLocaleString()})`);
  console.log(`  Streets & Rail: ${(totalRoadMeters / 1000).toFixed(1)} km across ${totalRoadPolys.toLocaleString()} polylines (Light Rail: ${(lightRailMeters / 1000).toFixed(1)} km, Heavy Rail: ${(heavyRailMeters / 1000).toFixed(1)} km, deduped segs: ${skippedRoadDupSegs.toLocaleString()})`);
  console.log(`  Grounded City Trees: ${keptTrees.toLocaleString()} (forests, parks, orchards & boulevards)`);
  console.log(`  Total raw size: ${(totalBytes / (1024 * 1024)).toFixed(2)} MB | max chunk: ${(maxChunkBytes / 1024).toFixed(1)} KB | max near chunk: ${(maxNearChunkBytes / 1024).toFixed(1)} KB`);
}

// ---------------------------------------------------------------------------
// Main Pipeline
// ---------------------------------------------------------------------------

async function main() {
  const args = new Set(process.argv.slice(2));
  const fullOnly = args.has('--full-city');
  const legacyOnly = args.has('--legacy');
  const runLegacy = !fullOnly;
  const runFull = fullOnly || !legacyOnly;

  fs.mkdirSync(path.join(ROOT, 'public/textures'), { recursive: true });
  fs.mkdirSync(path.join(ROOT, 'public/data'), { recursive: true });
  const tmpDir = fs.mkdtempSync('/tmp/jlm_aerial_');

  console.log('1/4 Loading engine terrain & Herodian Mount geometry via Vite SSR...');
  const vite = await createServer({
    root: ROOT,
    server: { middlewareMode: true },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    logLevel: 'silent',
  });

  try {
    const [mountMod, sceneMod, fullMod] = await Promise.all([
      vite.ssrLoadModule('/src/data/herodianMount.ts'),
      vite.ssrLoadModule('/src/engine/scene.ts'),
      vite.ssrLoadModule('/src/builders/modernJerusalemFull.ts'),
    ]);
    const herodianPoly = mountMod.HERODIAN_WORLD_METERS.perimeter;
    const { terrainHeightAt, MOUNT_APPROACHES } = sceneMod;

    if (runLegacy) {
      console.log('2/4 Building stitched Bing Aerial Z18 & Z15 WebP orthophotos...');
      const nearRgb = await buildAerialOrthophoto({
        label: 'NEAR',
        zoom: 18,
        spanMeters: NEAR_SPAN,
        xMin: NEAR_XMIN,
        zMin: NEAR_ZMIN,
        outSize: NEAR_SIZE,
        herodianPoly,
        tmpDir,
      });
      const nearOutPath = path.join(ROOT, 'public/textures/jerusalem-aerial-near.webp');
      await encodeRgbToWebp(nearRgb, NEAR_SIZE, NEAR_SIZE, nearOutPath, 70);

      const wideRgb = await buildAerialOrthophoto({
        label: 'WIDE',
        zoom: 15,
        spanMeters: WIDE_SPAN,
        xMin: WIDE_XMIN,
        zMin: WIDE_ZMIN,
        outSize: WIDE_SIZE,
        herodianPoly,
        tmpDir,
      });
      const wideOutPath = path.join(ROOT, 'public/textures/jerusalem-aerial-wide.webp');
      await encodeRgbToWebp(wideRgb, WIDE_SIZE, WIDE_SIZE, wideOutPath, 68);

      console.log(`  Wrote ${path.relative(ROOT, nearOutPath)} (${(fs.statSync(nearOutPath).size / 1024).toFixed(1)} KB)`);
      console.log(`  Wrote ${path.relative(ROOT, wideOutPath)} (${(fs.statSync(wideOutPath).size / 1024).toFixed(1)} KB)`);

      console.log('3/4 Fetching OpenFreeMap Z14 building vector tiles...');
      const metadata = await fetchBuffer('https://tiles.openfreemap.org/planet', 'openfreemap', 1024 * 1024);
      const tileJson = JSON.parse(metadata.toString('utf8'));
      const pbfTemplate = tileJson.tiles?.[0];
      if (typeof pbfTemplate !== 'string' || !pbfTemplate.endsWith('/{z}/{x}/{y}.pbf')) {
        throw new Error('Invalid OpenFreeMap TileJSON template');
      }
      tileUrl(pbfTemplate, 'openfreemap');

      const tileCoords = [];
      for (let y = 6664; y <= 6666; y++) {
        for (let x = 9793; x <= 9796; x++) {
          tileCoords.push({ z: 14, x, y });
        }
      }

      const rawFeatures = [];
      await mapLimit(tileCoords, 6, async ({ z, x, y }) => {
        const url = pbfTemplate
          .replace('{z}', String(z))
          .replace('{x}', String(x))
          .replace('{y}', String(y));
        const pbf = await fetchBuffer(url, 'openfreemap', 8 * 1024 * 1024);
        const features = decodeMvtBuildingFeatures(pbf);
        rawFeatures.push({ z, x, y, features });
      });

      const isExcludedPoint = (x, z) => {
        if (Math.abs(x) < 146 && Math.abs(z) < 146) return true;
        if (pointInPolyXZ(x, z, herodianPoly) || minDistToEdgesXZ(x, z, herodianPoly) < 8) return true;
        for (const spec of MOUNT_APPROACHES) {
          const along = spec.axis === 'x' ? x : z;
          const across = spec.axis === 'x' ? z : x;
          const lo = Math.min(spec.from, spec.to) - 16;
          const hi = Math.max(spec.from, spec.to) + 16;
          if (along >= lo && along <= hi && Math.abs(across - spec.cross) <= spec.halfWidth + 14) return true;
        }
        if (x > 62 && x < 154 && z > 268 && z < 430) return true;
        if (x > -68 && x < 46 && z > 274 && z < 318) return true;
        if (x > -46 && x < 22 && z > 594 && z < 666) return true;
        if (x > -176 && x < -10 && z > 270 && z < 610 && Math.abs((x + 22) - (-0.43 * (z - 602))) < 14) return true;
        return false;
      };

      console.log('4/4 Packing J3DB v2 prism binary...');
      const records = [];
      let totalRingsRead = 0;
      let totalRoofVerts = 0;
      let totalRoofTris = 0;
      let totalWallQuads = 0;
      let rejectedMount = 0;
      let rejectedLod = 0;
      let maxWorldAbs = 0;
      let hurvaHeight = null;

      const quantize = (val) => {
        maxWorldAbs = Math.max(maxWorldAbs, Math.abs(val));
        return Math.max(-32767, Math.min(32767, Math.round(val / POS_SCALE)));
      };

      for (const tile of rawFeatures) {
        const nTiles = 1 << tile.z;
        for (const feat of tile.features) {
          const ext = feat.extent || 4096;
          for (const rawRing of feat.rings) {
            totalRingsRead += 1;
            const worldRing = rawRing.map(([lx, ly]) => {
              const nx = (tile.x + lx / ext) / nTiles;
              const ny = (tile.y + ly / ext) / nTiles;
              return normToWorld(nx, ny);
            });

            let cx = 0;
            let cz = 0;
            for (const p of worldRing) {
              cx += p[0];
              cz += p[1];
            }
            cx /= worldRing.length;
            cz /= worldRing.length;

            const distFromCenter = Math.hypot(cx - X0, cz - Z0);
            if (distFromCenter > 4150) {
              rejectedLod += 1;
              continue;
            }

            const rawArea = Math.abs(signedAreaXZ(worldRing));
            if (rawArea < 12) {
              rejectedLod += 1;
              continue;
            }

            const h = Math.max(4.0, Math.min(185, feat.renderHeight || 9));
            const minH = Math.max(0, Math.min(h - 2, feat.renderMinHeight || 0));

            let eps = 0.7;
            if (distFromCenter < 900) {
              if (rawArea < 34 && h < 14) { rejectedLod += 1; continue; }
              eps = 0.7;
            } else if (distFromCenter < 1800) {
              if (rawArea < 95 && h < 16) { rejectedLod += 1; continue; }
              eps = 1.35;
            } else {
              if (rawArea < 280 && h < 20) { rejectedLod += 1; continue; }
              eps = 2.1;
            }

            let blocked = isExcludedPoint(cx, cz);
            if (!blocked) {
              for (const p of worldRing) {
                if (isExcludedPoint(p[0], p[1])) {
                  blocked = true;
                  break;
                }
              }
            }
            if (blocked) {
              rejectedMount += 1;
              continue;
            }

            const ring = cleanAndSimplifyRing(worldRing, eps);
            if (!ring || ring.length < 3 || ring.length > 128 || Math.abs(signedAreaXZ(ring)) < 8) {
              rejectedLod += 1;
              continue;
            }

            const roofTris = triangulateUpwardXZ(ring);
            if (roofTris.length === 0 || roofTris.length > 126) {
              rejectedLod += 1;
              continue;
            }

            let minGroundY = terrainHeightAt(cx, cz);
            let maxGroundY = minGroundY;
            for (const p of ring) {
              const gy = terrainHeightAt(p[0], p[1]);
              if (gy < minGroundY) minGroundY = gy;
              if (gy > maxGroundY) maxGroundY = gy;
            }
            const botY = minGroundY - 4.0;
            const baseY = maxGroundY + minH;
            const topY = Math.max(baseY + 3.5, maxGroundY + h);

            if (Math.hypot(cx - -456, cz - 297) < 35 && h >= 12) {
              if (hurvaHeight === null || topY > hurvaHeight.topY) {
                hurvaHeight = { cx, cz, topY, maxGroundY, h };
              }
            }

            const osmCol = parseHexColour(feat.colour);
            const aerialSample =
              sampleBufferRGB(nearRgb, NEAR_SIZE, NEAR_XMIN, NEAR_ZMIN, NEAR_SPAN, cx, cz) ||
              sampleBufferRGB(wideRgb, WIDE_SIZE, WIDE_XMIN, WIDE_ZMIN, WIDE_SPAN, cx, cz) ||
              [218, 202, 174];
            let wr = osmCol ? osmCol[0] * 0.55 + aerialSample[0] * 0.45 : aerialSample[0];
            let wg = osmCol ? osmCol[1] * 0.55 + aerialSample[1] * 0.45 : aerialSample[1];
            let wb = osmCol ? osmCol[2] * 0.55 + aerialSample[2] * 0.45 : aerialSample[2];
            const lum = 0.299 * wr + 0.587 * wg + 0.114 * wb;
            if (lum < 145) {
              const lift = 145 / Math.max(36, lum);
              wr *= lift;
              wg *= lift;
              wb *= lift;
            }
            const greenCast = !osmCol && wg > wr * 1.01 && wg > wb * 1.06;
            const stoneMix = greenCast ? 0.88 : h >= 28 ? 0.28 : 0.48;
            wr = Math.min(255, Math.round(wr * (1 - stoneMix) + 232 * stoneMix));
            wg = Math.min(255, Math.round(wg * (1 - stoneMix) + 218 * stoneMix));
            wb = Math.min(255, Math.round(wb * (1 - stoneMix) + 190 * stoneMix));
            const towerMixByte = Math.max(0, Math.min(255, Math.round(Math.max(0, Math.min(1, (h - 24) / 28)) * 255)));

            const n = ring.length;
            const triCount = roofTris.length;
            const recBytes = 12 + 4 * n + 3 * triCount;
            const rec = Buffer.alloc(recBytes);
            rec.writeUInt8(n, 0);
            rec.writeUInt8(triCount, 1);
            rec.writeInt16LE(quantize(botY), 2);
            rec.writeInt16LE(quantize(topY), 4);
            rec.writeUInt16LE(Math.min(65535, Math.round(Math.max(0.5, topY - baseY) * 16)), 6);
            rec.writeUInt8(wr, 8);
            rec.writeUInt8(wg, 9);
            rec.writeUInt8(wb, 10);
            rec.writeUInt8(towerMixByte, 11);

            let pOff = 12;
            for (let i = 0; i < n; i++) {
              rec.writeInt16LE(quantize(ring[i][0]), pOff);
              rec.writeInt16LE(quantize(ring[i][1]), pOff + 2);
              pOff += 4;
            }
            for (let t = 0; t < triCount; t++) {
              const tri = roofTris[t];
              rec.writeUInt8(tri[0], pOff);
              rec.writeUInt8(tri[1], pOff + 1);
              rec.writeUInt8(tri[2], pOff + 2);
              pOff += 3;
            }

            records.push(rec);
            totalRoofVerts += n;
            totalRoofTris += triCount;
            totalWallQuads += n;
          }
        }
      }

      const header = Buffer.alloc(28);
      header.write('J3DB', 0, 'ascii');
      header.writeUInt32LE(2, 4);
      header.writeUInt32LE(records.length, 8);
      header.writeUInt32LE(totalRoofVerts, 12);
      header.writeUInt32LE(totalRoofTris, 16);
      header.writeUInt32LE(totalWallQuads, 20);
      header.writeFloatLE(POS_SCALE, 24);

      const bin = Buffer.concat([header, ...records]);
      const binPath = path.join(ROOT, 'public/data/jerusalem-3d-buildings.bin');
      fs.writeFileSync(binPath, bin);

      const totalTris = totalRoofTris + totalWallQuads * 2;
      const landmarks = [
        ['Hurva Synagogue', 31.7754, 35.2312],
        ['Chords Bridge', 31.7891, 35.1995],
        ['Augusta Victoria', 31.7866, 35.2490],
        ['YMCA Tower', 31.7745, 35.2213],
      ].map(([name, lat, lon]) => {
        const [wx, wz] = normToWorld(lonToNormX(lon), latToNormY(lat));
        return `${name}: [${wx.toFixed(1)}, ${terrainHeightAt(wx, wz).toFixed(1)}, ${wz.toFixed(1)}]`;
      });

      console.log('\n=== Modern Jerusalem Asset Build Summary (J3DB v2) ===');
      console.log(`  Input polygons: ${totalRingsRead} | Kept: ${records.length} | Excluded Mount/IrDavid: ${rejectedMount} | LOD skipped: ${rejectedLod}`);
      console.log(`  Triangles: ${totalTris} (roof ${totalRoofTris}, wall ${totalWallQuads * 2}) | max |coord|=${maxWorldAbs.toFixed(1)} m`);
      console.log(`  Binary size: ${(bin.length / 1024).toFixed(1)} KB raw (${(zlib.gzipSync(bin).length / 1024).toFixed(0)} KB gzip)`);
      console.log('  Landmarks:', landmarks.join(' | '));
      if (hurvaHeight) {
        console.log('  Detected Hurva OSM footprint:', hurvaHeight);
      }
    }

    if (runFull) {
      await buildFullModernJerusalem({
        terrainHeightAt,
        MOUNT_APPROACHES,
        fullMod,
      });
    }
  } finally {
    await vite.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
