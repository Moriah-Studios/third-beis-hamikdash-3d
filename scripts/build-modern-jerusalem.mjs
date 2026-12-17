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
          'User-Agent': 'ThirdBeisHaMikdash3D-AssetBuilder/1.0 (https://mikdash.farbreng.org)',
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
// Main Pipeline
// ---------------------------------------------------------------------------

async function main() {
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
    const [mountMod, sceneMod] = await Promise.all([
      vite.ssrLoadModule('/src/data/herodianMount.ts'),
      vite.ssrLoadModule('/src/engine/scene.ts'),
    ]);
    const herodianPoly = mountMod.HERODIAN_WORLD_METERS.perimeter;
    const { terrainHeightAt, MOUNT_APPROACHES } = sceneMod;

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
  } finally {
    await vite.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
