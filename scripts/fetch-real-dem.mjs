#!/usr/bin/env node
/**
 * Bakes the real ground of four places into small tables that ship with the app. Nothing is fetched at runtime.
 *
 * Source: Mapzen Terrain Tiles ("Terrarium" PNG) on the AWS Open Data registry. Over these four places at zoom 12
 * they carry NASA SRTM 1 arc-second (about 30 m), which is in the public domain. See THIRD_PARTY_NOTICES.md.
 *   elevation_m = (R * 256 + G + B / 256) - 32768
 *
 * Usage:
 *   node scripts/fetch-real-dem.mjs            write src/data/jerusalemDem.ts and src/data/earlyErasDem.ts
 *   node scripts/fetch-real-dem.mjs --check    compare the files with a fresh bake and write nothing
 *   node scripts/fetch-real-dem.mjs --report   print the relief of each place and write nothing
 *   --cache <dir>                              keep the downloaded tiles there
 *
 * Every grid is square, north up, with `size` × `size` points `2 * half / (size - 1)` metres apart. Row 0 is the north
 * edge (-Z) and column 0 is the west edge (-X). Heights are decimetres above the datum of the place.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { inflateSync } from 'node:zlib';

const TILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const ZOOM = 12;
const TILE = 256;
const EARTH = 6378137;

/**
 * `datum` is the height above sea level that becomes 0: a surveyed height, or a height measured within `datumReach` metres
 * of `datumAt` (the middle, if it is left out). 'summit' takes the height that one tenth of that ground exceeds, so that a
 * single high pixel does not count, and 'floor' takes the median.
 */
export const PLACES = [
  { id: 'JERUSALEM', file: 'jerusalemDem', name: 'Har HaMoriah, Yerushalayim', lat: 31.7781, lon: 35.2354, half: 5500, size: 49, datum: 743 },
  { id: 'GIVON', file: 'earlyErasDem', name: 'Givon (el-Jib)', lat: 31.8492, lon: 35.1856, half: 2400, size: 65, datum: 'summit', datumReach: 90 },
  { id: 'SHILOH', file: 'earlyErasDem', name: 'Tel Shiloh (Khirbet Seilun)', lat: 32.0558, lon: 35.2896, half: 2400, size: 65, datum: 'summit', datumReach: 90 },
  { id: 'SINAI', file: 'earlyErasDem', name: 'Midbar Sinai (Wadi er-Raha)', lat: 28.556, lon: 33.956, half: 4500, size: 65, datum: 'floor', datumReach: 250,
    // The middle is on the foot of Ras Safsafa. The open plain, on which the camp stands, is north-west of it.
    datumAt: [-250, -1000] },
];

/** Decodes a non-interlaced 8-bit RGB or RGBA PNG, which is all that the tile server sends. */
export function decodePng(bytes) {
  if (bytes.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  const data = [];
  let width = 0, height = 0, channels = 0;
  for (let at = 8; at < bytes.length;) {
    const length = bytes.readUInt32BE(at);
    const type = bytes.toString('latin1', at + 4, at + 8);
    const body = bytes.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      channels = { 2: 3, 6: 4 }[body[9]];
      if (body[8] !== 8 || !channels || body[12]) throw new Error('unsupported PNG format');
    } else if (type === 'IDAT') data.push(body);
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(data));
  const stride = width * channels;
  const pixels = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const left = i >= channels ? pixels[y * stride + i - channels] : 0;
      const up = y ? pixels[(y - 1) * stride + i] : 0;
      const corner = y && i >= channels ? pixels[(y - 1) * stride + i - channels] : 0;
      let guess = 0;
      if (filter === 1) guess = left;
      else if (filter === 2) guess = up;
      else if (filter === 3) guess = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      } else if (filter) throw new Error(`unknown PNG filter ${filter}`);
      pixels[y * stride + i] = raw[y * (stride + 1) + 1 + i] + guess;
    }
  }
  return { width, height, channels, pixels };
}

/** Reads heights above sea level at any latitude and longitude, bilinearly between pixels. */
function elevationReader(cache) {
  const tiles = new Map();
  const tile = (x, y) => {
    const key = `${ZOOM}/${x}/${y}`;
    if (!tiles.has(key)) tiles.set(key, load(key));
    return tiles.get(key);
  };
  const load = async (key) => {
    const kept = cache && join(cache, `${key.replaceAll('/', '-')}.png`);
    if (kept && existsSync(kept)) return decodePng(readFileSync(kept));
    const response = await fetch(`${TILES}/${key}.png`);
    if (!response.ok) throw new Error(`${key}: HTTP ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (kept) writeFileSync(kept, bytes);
    return decodePng(bytes);
  };
  const pixel = async (px, py) => {
    const { channels, pixels } = await tile(Math.floor(px / TILE), Math.floor(py / TILE));
    const i = ((py % TILE) * TILE + (px % TILE)) * channels;
    return pixels[i] * 256 + pixels[i + 1] + pixels[i + 2] / 256 - 32768;
  };
  return async (lat, lon) => {
    const world = TILE * 2 ** ZOOM;
    const sin = Math.sin((lat * Math.PI) / 180);
    // Pixel centres are at half steps.
    const x = ((lon + 180) / 360) * world - 0.5;
    const y = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * world - 0.5;
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - x0, y - y0];
    const [a, b, c, d] = await Promise.all([pixel(x0, y0), pixel(x0 + 1, y0), pixel(x0, y0 + 1), pixel(x0 + 1, y0 + 1)]);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
}

/** One height for each point of the grid. A point takes the mean of the ground around it, so that no single pixel stands for a whole cell. */
async function sample(place, read) {
  const { lat, lon, half, size } = place;
  const step = (2 * half) / (size - 1);
  const [perLat, perLon] = [180 / (Math.PI * EARTH), 180 / (Math.PI * EARTH * Math.cos((lat * Math.PI) / 180))];
  const at = (x, z) => read(lat - z * perLat, lon + x * perLon);
  const taps = [-0.3, 0, 0.3];
  const heights = new Float64Array(size * size);
  for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
    let sum = 0;
    for (const dz of taps) for (const dx of taps) sum += await at(-half + (col + dx) * step, -half + (row + dz) * step);
    heights[row * size + col] = sum / 9;
  }
  let datum = place.datum;
  if (typeof datum === 'string') {
    const near = [];
    const [ox, oz] = place.datumAt ?? [0, 0];
    for (let z = -place.datumReach; z <= place.datumReach; z += 15) for (let x = -place.datumReach; x <= place.datumReach; x += 15) {
      if (Math.hypot(x, z) <= place.datumReach) near.push(await at(ox + x, oz + z));
    }
    near.sort((a, b) => a - b);
    datum = near[Math.floor(near.length * (place.datum === 'summit' ? 0.9 : 0.5))];
    datum = Math.round(datum * 10) / 10;
  }
  return { ...place, datum, decimetres: Int16Array.from(heights, (h) => Math.round((h - datum) * 10)) };
}

/**
 * The first point of each row is a difference from the row above, and the others from the point before. Small numbers
 * repeat, so the text compresses well.
 */
export function encode(decimetres, size) {
  const deltas = new Int16Array(decimetres.length);
  for (let i = 0; i < decimetres.length; i++) deltas[i] = decimetres[i] - (i % size ? decimetres[i - 1] : i ? decimetres[i - size] : 0);
  const bytes = Buffer.alloc(deltas.length * 2);
  // All low bytes come before all high bytes, which are nearly all 0 or 255.
  deltas.forEach((d, i) => { bytes[i] = d & 255; bytes[deltas.length + i] = (d >> 8) & 255; });
  return bytes.toString('base64');
}

const literal = (place) => `/** ${place.name}: ${place.lat}° N, ${place.lon}° E. 0 is ${place.datum} m above sea level. */
export const ${place.id}_DEM = demGrid(${place.half}, ${place.size}, '${encode(place.decimetres, place.size)}');
${place.datumAt ? `/** Where its datum was measured, in metres east and south of the middle. */
export const ${place.id}_DATUM_AT = [${place.datumAt.join(', ')}] as const;
` : ''}`;
const header = (what) => `// Generated by scripts/fetch-real-dem.mjs. Do not edit by hand.
// ${what}
// NASA SRTM 1 arc-second heights (public domain), read from Mapzen Terrain Tiles. See THIRD_PARTY_NOTICES.md.
import { demGrid } from './demGrid';

`;

function report({ name, half, size, datum, decimetres }) {
  const step = (2 * half) / (size - 1);
  let [low, high] = [0, 0];
  decimetres.forEach((h, i) => { if (h < decimetres[low]) low = i; if (h > decimetres[high]) high = i; });
  const where = (i) => `${(decimetres[i] / 10).toFixed(1)} m at x ${Math.round(-half + (i % size) * step)}, z ${Math.round(-half + Math.floor(i / size) * step)}`;
  return `${name}: datum ${datum} m, ${size}×${size} every ${step.toFixed(1)} m, lowest ${where(low)}, highest ${where(high)}`;
}

async function main(args) {
  const cache = args.includes('--cache') ? resolve(args[args.indexOf('--cache') + 1]) : null;
  if (cache) mkdirSync(cache, { recursive: true });
  const read = elevationReader(cache);
  const places = [];
  for (const place of PLACES) {
    places.push(await sample(place, read));
    console.log(report(places.at(-1)));
  }
  if (args.includes('--report')) return places;
  const root = join(import.meta.dirname, '..');
  const files = {
    jerusalemDem: 'The hills round Yerushalayim. The scene loads this at the start, so it stays small.',
    earlyErasDem: 'The ground of Givon, Shiloh and Sinai. Only the lazily loaded eras may import it, never a module of the start.',
  };
  let stale = 0;
  for (const [file, what] of Object.entries(files)) {
    const path = join(root, 'src/data', `${file}.ts`);
    const text = header(what) + places.filter((place) => place.file === file).map(literal).join('\n');
    if (args.includes('--check')) {
      const same = existsSync(path) && readFileSync(path, 'utf8') === text;
      if (!same) stale++;
      console.log(`${same ? 'same' : 'DIFFERENT'}  src/data/${file}.ts`);
    } else {
      writeFileSync(path, text);
      console.log(`wrote src/data/${file}.ts (${text.length} bytes)`);
    }
  }
  if (stale) process.exitCode = 1;
  return places;
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) await main(process.argv.slice(2));
