#!/usr/bin/env node
/**
 * Regression suite of cycle 22: the blood of the Korbanos as a liquid that Mantaflow solved.
 *
 *   files      the three caches: licence, size, 16-bit indices, closed skins, finite numbers, and a shape that parts and joins as a liquid does
 *   stage      what is drawn: the blood leaves at the lip, goes round the edge of the altar on both walls, stays below the red line and out of the stone,
 *              the Karkov, the staves and the rings, in all eras and at the three sizes of the amah
 *              There too: the hands of the Kohanim, simple and sculpted, hold the bowl at each size, and nothing on the stage moves when the amah grows
 *   life       asked for only when a rite needs it, the same picture for the same moment, everything freed, and the old strands when a file does not come
 *   engine     one-sided, indexed, no lamps, no fallback on WebGPU, and the constants of both shaders are the same objects
 *   dist       (when dist/ is there) not part of the start, and listed for offline use
 *   browser    WebGL2 and WebGPU in Chromium: no error of a shader, and the pictures
 *
 * It decodes the files with a reader of its own and measures the triangles that are drawn, not what the builders say about them.
 *
 *   node scripts/test-cycle22-mantaflow-blood-fluid.mjs [--only "<pattern>"] [--amah 0.48] [--skip-browser] [--capture-dir .task/track22-visual]
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { realpath } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { homedir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { createServer } from 'vite';

const ROOT = resolve(import.meta.dirname, '..');
const AMAH = 0.48;
const { values: args } = parseArgs({ options: { only: { type: 'string' }, 'skip-browser': { type: 'boolean', default: false }, 'capture-dir': { type: 'string', default: '' }, amah: { type: 'string' } } });
/** The sizes of the amah to measure. `--amah` picks one, so that the sizes can be measured at the same time. */
const SIZES = args.amah ? [Number(args.amah)] : [0.48, 0.54, 0.576];
const ONLY = args.only ? new RegExp(args.only, 'i') : null;
/** A whole run measures the stage in one process for each size, at the same time as the other checks. */
const APART = !args.amah && !ONLY;
let [passed, failed] = [0, 0];
/** The stages that the check of now has opened. One that fails does not get to close its own. */
const opened = [];
const check = async (name, fn) => {
  if ((ONLY && !ONLY.test(name)) || (APART && name.startsWith('stage:'))) return;
  const from = performance.now();
  try {
    const note = await fn();
    passed++;
    console.log(`  PASS  ${name}${note ? ` — ${note}` : ''} (${((performance.now() - from) / 1000).toFixed(1)} s)`);
  } catch (error) {
    failed++;
    console.log(`  FAIL  ${name}\n        ${String(error?.stack ?? error).split('\n').slice(0, 8).join('\n        ')}`);
    for (const stage of opened) try { stage.dispose(); } catch { /* it was closed */ }
  }
  opened.length = 0;
};

// ---------------------------------------------------------------------------
// A reader of the files, written from the description of the format and not from the one of the app
// ---------------------------------------------------------------------------

const RITES = ['zerikah', 'shefichah', 'hazaah'];
const fileOf = (rite) => join(ROOT, `public/models/fluid/korbanos_${rite}_flip.bin`);

function decode(rite) {
  const zipped = readFileSync(fileOf(rite));
  const raw = zlib.gunzipSync(zipped);
  assert.equal(raw.toString('latin1', 0, 8), 'MKFLIP01');
  const length = raw.readUInt32LE(8);
  const header = JSON.parse(raw.toString('utf8', 12, 12 + length));
  let at = 12 + length;
  const stream = (n) => { const s = raw.subarray(at, at + n); assert.equal(s.length, n); at += n; return s; };
  const clips = header.clips.map((clip) => {
    const verts = clip.verts.reduce((a, b) => a + b, 0), corners = 3 * clip.tris.reduce((a, b) => a + b, 0);
    const place = [0, 1, 2].map(() => {
      const [low, high] = [stream(verts), stream(verts)], out = [];
      let last = 0;
      for (let i = 0; i < verts; i++) { const z = low[i] + 256 * high[i]; last = (last + (z % 2 ? -(z + 1) / 2 : z / 2) + 65536) % 65536; out.push(last); }
      return out;
    });
    const bytes = Array.from({ length: 6 }, () => { const s = stream(verts), out = []; let last = 0; for (let i = 0; i < verts; i++) { last = (last + s[i]) % 256; out.push(last); } return out; });
    const [low, high] = [stream(corners), stream(corners)];
    const signed = (x) => (x > 127 ? x - 256 : x);
    let [v0, c0] = [0, 0];
    const frames = clip.times.map((time, k) => {
      const n = clip.verts[k], m = 3 * clip.tris[k];
      const places = Array.from({ length: n }, (_, i) => [0, 1, 2].map((a) => header.origin[a] + place[a][v0 + i] * header.step));
      const speeds = Array.from({ length: n }, (_, i) => [3, 4, 5].map((a) => signed(bytes[a][v0 + i]) * header.speedStep));
      const turns = Array.from({ length: n }, (_, i) => [signed(bytes[0][v0 + i]), signed(bytes[1][v0 + i])]);
      const deep = Array.from({ length: n }, (_, i) => bytes[2][v0 + i] * header.deepStep);
      const index = [];
      let next = 0;
      for (let i = 0; i < m; i++) { const back = low[c0 + i] + 256 * high[c0 + i]; index.push(next - back); if (!back) next++; }
      v0 += n; c0 += m;
      return { time, places, speeds, turns, deep, index, used: next };
    });
    return { ...clip, frames, wetMap: clip.wet ? [...stream(clip.wet.cols * clip.wet.rows)] : null };
  });
  assert.equal(at, raw.length, 'bytes are left over');
  return { zipped, header, clips };
}
const files = Object.fromEntries(RITES.filter((rite) => existsSync(fileOf(rite))).map((rite) => [rite, decode(rite)]));

/** How many bodies of blood there are, how much blood it is, and how many edges do not have just two faces. */
function shapeOf({ places, index }) {
  const up = places.map((_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const edges = new Map();
  let volume = 0;
  for (let t = 0; t < index.length; t += 3) {
    const c = [index[t], index[t + 1], index[t + 2]], [p, q, r] = c.map((i) => places[i]);
    up[top(c[1])] = top(c[0]); up[top(c[2])] = top(c[0]);
    for (let k = 0; k < 3; k++) { const [a, b] = [c[k], c[(k + 1) % 3]], key = Math.min(a, b) * 65536 + Math.max(a, b), both = edges.get(key) ?? [0, 0]; both[a < b ? 0 : 1]++; edges.set(key, both); }
    volume += (p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6;
  }
  return { bodies: new Set(places.map((_, i) => top(i))).size, volume, open: [...edges.values()].filter(([a, b]) => a !== 1 || b !== 1).length };
}

/** Where the skin of a frame cuts the plane across the wall at `z`: segments as [x, y, x, y], x away from the wall. */
function slice({ places, index }, z) {
  const out = [];
  for (let t = 0; t < index.length; t += 3) {
    const cut = [];
    for (let k = 0; k < 3; k++) {
      const [a, b] = [places[index[t + k]], places[index[t + ((k + 1) % 3)]]];
      if ((a[2] < z) === (b[2] < z)) continue;
      const u = (z - a[2]) / (b[2] - a[2]);
      cut.push(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u);
    }
    if (cut.length === 4) out.push(cut);
  }
  return out;
}
/**
 * Lines of sight from the room down into the corner between the wall and the floor, at three slopes: each ends on the wall, half a millimetre higher than the
 * one before, up to 30 mm. It returns the heights of those that meet no blood on their way. null = there is no film on the wall here, or no pool before it.
 */
function gapsAbove(line, floor) {
  const met = (h, slope, far = Infinity) => line.some(([ax, ay, bx, by]) => {
    const [a, b] = [ay - floor - h - slope * ax, by - floor - h - slope * bx];
    if ((a < 0) === (b < 0)) return false;
    const x = ax + ((bx - ax) * a) / (a - b);
    return x > 0.001 && x < far;
  });
  if (![0.035, 0.04, 0.045].every((h) => met(h, 0, 0.02)) || !line.some(([ax, ay]) => ax > 0.03 && ax < 0.05 && ay < floor + 0.02)) return null;
  const open = [];
  for (let h = 0.0005; h <= 0.03; h += 0.0005) if (![0.3, 1, 3].every((slope) => met(h + 1e-6, slope))) open.push(h);
  return open;
}

if (!args.amah) console.log('=== Cycle 22: Mantaflow FLIP blood of the Korbanos ===');
const others = !APART ? [] : SIZES.map((size) => new Promise((done) => {
  const child = spawn(process.execPath, [import.meta.filename, '--skip-browser', '--amah', String(size), '--only', '^stage:'], { stdio: ['ignore', 'pipe', 'inherit'] });
  let text = '';
  child.stdout.setEncoding('utf8').on('data', (part) => { text += part; });
  child.on('close', (code) => done({ size, code, text }));
}));

await check('files: three caches with their licence in plain text, together at most 1 400 000 bytes', () => {
  assert.deepEqual(Object.keys(files), RITES, 'a cache is missing');
  let total = 0;
  for (const rite of RITES) {
    const { zipped, header } = files[rite];
    total += zipped.length;
    assert.ok(zipped[3] & 16, `${rite}: the gzip header has no comment`);
    const note = zipped.toString('latin1', 10, zipped.indexOf(0, 10));
    assert.match(note, /SPDX-License-Identifier: GPL-3\.0-or-later/);
    assert.match(note, /Mantaflow FLIP[^]*Blender/);
    assert.equal(header.license, 'GPL-3.0-or-later');
    assert.equal(header.rite, rite);
    assert.equal(header.solver, 'Mantaflow FLIP');
    assert.match(header.blender, /^5\.3/);
    // Blood: its density, its viscosity (3.5 to 4.5 mPa s) and a real surface tension.
    const { density, viscosity, surfaceTension, flipRatio } = header.physics;
    assert.ok(density > 1040 && density < 1070 && viscosity >= 0.0035 && viscosity <= 0.0045 && surfaceTension > 0.05 && surfaceTension < 0.065 && flipRatio === 0.97);
  }
  assert.ok(total <= 1_400_000, `${total} bytes`);
  return RITES.map((rite) => `${rite} ${(files[rite].zipped.length / 1024).toFixed(0)} KB`).join(', ') + `, together ${total} bytes`;
});

await check('files: every frame is a closed skin of finite corners with 16-bit indices, no triangle without an area, normals that look outward, and blood behind each corner', () => {
  let [frames, triangles, most, least] = [0, 0, 0, Infinity];
  const flat = [];
  for (const rite of RITES) for (const clip of files[rite].clips) for (const f of clip.frames) {
    const where = `${rite}/${clip.name} at ${f.time.toFixed(3)} s`;
    frames++;
    triangles += f.index.length / 3;
    most = Math.max(most, f.index.length / 3);
    assert.ok(f.places.length > 3 && f.places.length < 65536 && f.used === f.places.length, `${where}: corners that no triangle has`);
    assert.ok(f.index.every((i) => i >= 0 && i < f.places.length), `${where}: index`);
    assert.ok(f.places.flat().every((x) => Number.isFinite(x) && Math.abs(x) < 3), `${where}: place`);
    assert.ok(f.speeds.flat().every((x) => Number.isFinite(x) && Math.abs(x) <= 6.4), `${where}: speed`);
    assert.ok(f.deep.every((x) => x > 0 && x <= 0.0511), `${where}: thickness`);
    const { volume, open } = shapeOf(f);
    assert.equal(open, 0, `${where}: ${open} edges are not closed`);
    assert.ok(volume > 0, `${where}: the skin is inside out`);
    // The stored normals against those of the faces.
    let [along, all] = [0, 0];
    for (let t = 0; t < f.index.length; t += 3) {
      const [p, q, r] = [0, 1, 2].map((k) => new THREE.Vector3(...f.places[f.index[t + k]]));
      const face = q.sub(p).cross(r.sub(p));
      least = Math.min(least, face.length() / 2);
      // Two corners on neighbouring places of the grid of 0.2 mm span 2e-8 m^2 at least.
      if (!(face.length() / 2 > 1e-9)) flat.push(`${where}: triangle ${t / 3}`);
      for (let k = 0; k < 3; k++) {
        const [u, v] = f.turns[f.index[t + k]].map((x) => x / 127);
        const n = new THREE.Vector3(u, v, 1 - Math.abs(u) - Math.abs(v));
        if (n.z < 0) n.set((1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1), n.z);
        const share = n.normalize().dot(face);
        assert.ok(Number.isFinite(share));
        along += share;
        all += face.length();
      }
    }
    assert.ok(along > 0.75 * all, `${where}: normals look away from their faces (${(along / all).toFixed(2)})`);
  }
  assert.deepEqual(flat, [], 'triangles without an area');
  assert.ok(most <= 3400, `${most} triangles in one frame`);
  return `${frames} frames, ${triangles} triangles, at most ${most} in one, the smallest of ${(least * 1e6).toFixed(3)} mm^2`;
});

await check('files: the throw is one sheet that strikes, parts into drops and runs down both walls: no frame is the last one bent', () => {
  const [clip] = files.zerikah.clips;
  const at = (time) => clip.frames.reduce((a, b) => (Math.abs(b.time - time) < Math.abs(a.time - time) ? b : a));
  const steps = clip.frames.slice(1).filter((f, k) => f.places.length !== clip.frames[k].places.length || f.index.length !== clip.frames[k].index.length).length;
  assert.ok(steps > 0.9 * (clip.frames.length - 1), `only ${steps} frames have triangles of their own`);
  const [launch, flight] = [shapeOf(at(0.1)), shapeOf(at(clip.impact * 0.75))];
  const bodies = clip.frames.filter((f) => f.time > clip.impact).map((f) => shapeOf(f).bodies);
  const splash = Math.max(...bodies);
  assert.equal(launch.bodies, 1, 'the sheet leaves the bowl in one piece');
  assert.ok(flight.bodies <= 4, `the sheet falls apart in the air: ${flight.bodies} parts`);
  assert.ok(splash >= 8, `a splash has many drops, not ${splash}`);
  // It is broad and thin on its way, and not a rope: its breadth against its thickness.
  const sheet = at(clip.impact * 0.6);
  const across = sheet.places.map(([x, , z]) => (x - z) * Math.SQRT1_2);
  const breadth = Math.max(...across) - Math.min(...across), thick = [...sheet.deep].sort((a, b) => a - b)[sheet.deep.length >> 1];
  assert.ok(breadth > 0.1 && breadth > 3 * thick, `breadth ${breadth.toFixed(3)} m, thickness ${thick.toFixed(3)} m`);
  // And it is no slab either. Seen from above it is a leaf: narrow at its head and in its tail. Seen along the throw it is hollow, as the lip of the bowl is
  // round: its two sides are higher than its middle. And nothing presses it flat: hardly any of it lies in one level.
  const [on, up] = [sheet.places.map(([x, , z]) => (x + z) * Math.SQRT1_2), sheet.places.map((p) => p[1])], [far, near] = [Math.max(...on), Math.min(...on)];
  const wide = (from, to) => { const here = across.filter((_, i) => on[i] >= near + from * (far - near) && on[i] <= near + to * (far - near)); return Math.max(...here) - Math.min(...here); };
  const [head, body, tail] = [wide(0, 0.12), Math.max(...[0.2, 0.3, 0.4, 0.5, 0.6, 0.7].map((x) => wide(x, x + 0.1))), wide(0.8, 1)];
  assert.ok(head < 0.55 * body && tail < 0.55 * body, `the sheet is ${(head * 100).toFixed(0)} cm broad at its head, ${(body * 100).toFixed(0)} in its middle and ${(tail * 100).toFixed(0)} in its tail`);
  const middle = (Math.max(...across) + Math.min(...across)) / 2, mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  // The height of the sheet over its own arc, in the part in which it is broad.
  const broad = sheet.places.map((_, i) => i).filter((i) => on[i] > near + 0.25 * (far - near) && on[i] < near + 0.65 * (far - near));
  const hollow = mean(broad.filter((i) => Math.abs(across[i] - middle) > 0.36 * body).map((i) => up[i])) - mean(broad.filter((i) => Math.abs(across[i] - middle) < 0.12 * body).map((i) => up[i]));
  assert.ok(hollow > 0.01, `the sides of the sheet lie ${(hollow * 1000).toFixed(0)} mm above its middle`);
  const top = Math.max(...up), level = clip.frames.filter((f) => f.time > 0.2 && f.time < clip.impact).map((f) => { const high = Math.max(...f.places.map((p) => p[1])); return f.places.filter((p) => p[1] > high - 0.003).length / f.places.length; });
  assert.ok(Math.max(...level) < 0.05, `${(Math.max(...level) * 100).toFixed(0)} % of the sheet lie in one level at its top (${top.toFixed(2)} m)`);
  // Blood goes neither lost nor grows on its way.
  const volumes = clip.frames.filter((f) => f.time > 0.2 && f.time < clip.impact * 0.95).map((f) => shapeOf(f).volume);
  assert.ok(Math.max(...volumes) < 1.8 * Math.min(...volumes), `the volume goes from ${(Math.min(...volumes) * 1e6).toFixed(0)} to ${(Math.max(...volumes) * 1e6).toFixed(0)} ml`);
  return `${clip.frames.length} frames, 1 body at the lip, up to ${splash} in the splash, ${(breadth * 100).toFixed(0)} cm broad and ${(thick * 1000).toFixed(0)} mm thick in the air (head ${(head * 100).toFixed(0)}, tail ${(tail * 100).toFixed(0)} cm), its sides ${(hollow * 1000).toFixed(0)} mm above its middle, ${(volumes[0] * 1e6).toFixed(0)} ml`;
});

await check('files: in its own frame the throw leaves the lip, strikes the edge, covers both walls and is never in the stone', () => {
  const [clip] = files.zerikah.clips;
  const lip = new THREE.Vector3(...clip.from);
  const first = Math.min(...clip.frames.filter((f) => f.time <= 0.1).flatMap((f) => f.places.map((p) => lip.distanceTo(new THREE.Vector3(...p)))));
  assert.ok(first <= 0.015, `the blood begins ${(first * 1000).toFixed(1)} mm from the lip`);
  let deepest = Infinity;
  const reach = { x: [0, 0, 0], z: [0, 0, 0] };
  for (const f of clip.frames) {
    for (let t = 0; t < f.index.length; t += 3) {
      const p = [0, 1, 2].map((k) => f.places[f.index[t + k]]);
      for (let a = 0; a <= 4; a++) for (let b = 0; a + b <= 4; b++) {
        const [x, y, z] = [0, 1, 2].map((k) => (p[0][k] * a + p[1][k] * b + p[2][k] * (4 - a - b)) / 4);
        // The stone is where both are below 0.
        deepest = Math.min(deepest, Math.max(x, z));
        for (const [near, along, side] of [[x, -z, reach.x], [z, -x, reach.z]]) if (near < 0.01 && along > 0) { side[0] = Math.max(side[0], along); side[1] = Math.max(side[1], y); side[2] = Math.min(side[2], y); }
      }
    }
  }
  assert.ok(deepest > -0.0005, `blood is ${(-deepest * 1000).toFixed(2)} mm in the stone`);
  for (const [side, [along, up, down]] of Object.entries(reach)) assert.ok(along > 0.14 && up > 0.03 && down < -0.3, `wall ${side}: ${along.toFixed(2)} m along, ${up.toFixed(2)} up, ${down.toFixed(2)} down`);
  // Where blood has lain the stone stays wet, so the map of the wet stone must reach as far as the blood does.
  const { x, y, cell, cols, rows } = clip.wet;
  for (const [side, [along, up, down]] of Object.entries(reach)) assert.ok(along <= Math.min(-x, x + (cols - 1) * cell) && up <= y + (rows - 1) * cell && down >= y, `wall ${side}: blood lies beyond the map of the wet stone`);
  return `starts ${(first * 1000).toFixed(1)} mm from the lip; reaches ${Object.values(reach).map(([a, u, d]) => `${(a * 100).toFixed(0)} cm along, ${(u * 100).toFixed(0)} up, ${(-d * 100).toFixed(0)} down`).join(' and ')}`;
});

/**
 * The places without blood near the line in which the wall `x = 0` and the floor meet, as one sees them from `degrees` above the floor, when blood is all
 * round them. They are looked for on a grid of half a millimetre, up to 3 cm above and below that line in the picture.
 */
function dryPlaces(f, floor, degrees) {
  const [size, wide, high] = [0.0005, 640, 120], [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  const seen = new Uint8Array(wide * high), spots = f.places.map(([x, y, z]) => [z / size + wide / 2, ((y - floor) * cos - x * sin) / size + high / 2]);
  for (let t = 0; t < f.index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => spots[f.index[t + k]]), area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-9) continue;
    const [x0, x1, y0, y1] = [Math.min(a[0], b[0], c[0]), Math.max(a[0], b[0], c[0]), Math.min(a[1], b[1], c[1]), Math.max(a[1], b[1], c[1])];
    for (let y = Math.max(0, Math.ceil(y0)); y <= Math.min(high - 1, y1); y++) for (let x = Math.max(0, Math.ceil(x0)); x <= Math.min(wide - 1, x1); x++) {
      const p = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area, q = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / area;
      if (p >= -1e-6 && q >= -1e-6 && p + q <= 1 + 1e-6) seen[y * wide + x] = 1;
    }
  }
  const found = [];
  for (let start = 0; start < seen.length; start++) {
    if (seen[start]) continue;
    const list = [start];
    let [free, sum] = [false, 0];
    seen[start] = 1;
    for (let i = 0; i < list.length; i++) {
      const x = list[i] % wide, y = (list[i] - x) / wide;
      sum += x;
      free ||= !x || !y || x === wide - 1 || y === high - 1;
      for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (u >= 0 && v >= 0 && u < wide && v < high && !seen[v * wide + u]) { seen[v * wide + u] = 1; list.push(v * wide + u); }
    }
    // Two or three points of the grid are no more than a grazed side of a triangle.
    if (!free && list.length > 3) found.push({ area: list.length * size * size * 1e6, z: (sum / list.length - wide / 2) * size });
  }
  return found;
}

await check('files: the two pours go round without a jump, and the flick is a thread that is pinched into drops', () => {
  const notes = [];
  const names = files.shefichah.clips.map((c) => c.name).sort();
  assert.deepEqual(names, ['floor', 'wall']);
  for (const clip of files.shefichah.clips) {
    assert.ok(clip.loop);
    const volumes = clip.frames.map((f) => shapeOf(f).volume), [a, b] = [volumes.at(-1), volumes[0]];
    assert.ok(Math.abs(a - b) < 0.2 * Math.max(a, b), `${clip.name}: ${(a * 1e6).toFixed(0)} ml becomes ${(b * 1e6).toFixed(0)} ml where it begins again`);
    // The stream is unbroken from the lip to the stone in nearly every frame.
    const tall = clip.frames.filter((f) => { const ys = f.places.map((p) => p[1]); return Math.max(...ys) > clip.from[1] - 0.02 && Math.min(...ys) < 0.03; });
    assert.equal(tall.length, clip.frames.length, `${clip.name}: the pour does not reach from the lip to the stone`);
    const loose = clip.frames.filter((f) => shapeOf(f).bodies !== 1).map((f) => f.time.toFixed(3));
    assert.deepEqual(loose, [], `${clip.name}: the stream and the pool are not one body`);
    notes.push(`${clip.name} ${clip.frames.length} frames of one body`);
  }
  // On the wall what runs down must go over into the pool all along the line in which the wall and the floor meet, and not at one place only.
  const wall = files.shefichah.clips.find((c) => c.name === 'wall'), floor = Math.min(...wall.frames.flatMap((f) => f.places.map((p) => p[1])));
  let looked = 0;
  for (const f of wall.frames) for (let z = -0.12; z < 0.121; z += 0.01) {
    // At its two sides the film ends in a round edge above the floor, so it must reach a centimetre farther on both sides.
    const line = slice(f, z), open = gapsAbove(line, floor);
    if (!open || ![-0.01, 0.01].every((d) => gapsAbove(slice(f, z + d), floor))) continue;
    looked++;
    assert.deepEqual(open, [], `wall at ${f.time.toFixed(3)} s, ${(z * 100).toFixed(0)} cm along the wall: no blood between the film and the pool at the heights ${open.map((x) => (x * 1000).toFixed(1)).join(', ')} mm`);
  }
  assert.ok(looked > 8 * wall.frames.length, `the film was found at only ${looked} places`);
  // Beside the film the pool may bend back to the wall. There too no dry place may be left open that blood encloses.
  for (const f of wall.frames) for (const degrees of [25, 45, 65]) {
    const open = dryPlaces(f, floor, degrees);
    assert.deepEqual(open, [], `wall at ${f.time.toFixed(3)} s, seen from ${degrees} degrees above: dry places enclosed by blood at the crease: ${open.map(({ area, z }) => `${area.toFixed(1)} mm^2 at ${(z * 100).toFixed(1)} cm`).join(', ')}`);
  }
  notes.push(`${looked} places of the crease without a gap, and no dry place that blood encloses`);
  const [flick] = files.hazaah.clips;
  const bodies = flick.frames.map((f) => shapeOf(f).bodies);
  assert.equal(bodies[0], 1);
  assert.ok(Math.max(...bodies) >= 4, `the thread comes apart into ${Math.max(...bodies)} drops`);
  assert.ok(bodies.at(-1) >= 3);
  return `${notes.join(', ')}; the flick goes from 1 body to ${Math.max(...bodies)}`;
});

// ---------------------------------------------------------------------------
// The stage as it is drawn
// ---------------------------------------------------------------------------

const pen = new Proxy({}, {
  get: (own, key) => own[key] ?? (key === 'getImageData' || key === 'createImageData' ? (...size) => ({ width: size.at(-2), height: size.at(-1), data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
    : key === 'measureText' ? () => ({ width: 8 }) : () => pen),
  set: (own, key, value) => { own[key] = value; return true; },
});
globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };
const warn = console.warn;
console.warn = (...words) => { if (!/did not load|parameter 'map' has value of undefined|aerial/i.test(String(words[0]))) warn(...words); };

// The sculpted people come as GLB files, and Node has neither an image decoder nor requests for local paths. Nobody looks at their cloth here.
globalThis.ProgressEvent ??= class extends Event { constructor(type, init = {}) { super(type); Object.assign(this, { lengthComputable: false, loaded: 0, total: 0 }, init); } };
globalThis.ImageBitmap ??= class { constructor() { this.width = this.height = 4; } close() {} };
globalThis.createImageBitmap ??= async () => new ImageBitmap();
globalThis.window ??= {};
const NodeRequest = globalThis.Request;
globalThis.Request = class extends NodeRequest { constructor(input, init) { super(typeof input === 'string' && input.startsWith('/') ? `https://mikdash.app${input}` : input, init); } };

/** The network: only the caches and the sculpts come over it. `mode` can break the caches. */
const net = { asked: [], mode: 'ok' };
globalThis.fetch = async (request) => {
  const { pathname } = new URL(typeof request === 'string' ? request : request.url, 'https://mikdash.app');
  if (/^\/models\/(?:lite|hd)\/[\w-]+\.glb$/.test(pathname) && existsSync(join(ROOT, 'public', pathname))) return new Response(readFileSync(join(ROOT, 'public', pathname)), { status: 200 });
  net.asked.push(pathname);
  if (!/^\/models\/fluid\/korbanos_\w+_flip\.bin$/.test(pathname)) return new Response('', { status: 404 });
  if (net.mode === 'offline') throw new TypeError('Failed to fetch');
  if (net.mode === 'missing') return new Response('', { status: 404 });
  const bytes = readFileSync(join(ROOT, 'public', pathname));
  return new Response(net.mode === 'broken' ? bytes.subarray(0, bytes.length >> 1) : net.mode === 'other' ? zlib.gzipSync('<!doctype html>') : bytes, { status: 200 });
};
const unhandled = [];
process.on('unhandledRejection', (error) => unhandled.push(String(error?.message ?? error)));

const vite = await createServer({
  root: ROOT, configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] },
  plugins: [{ name: 'peek-variants', transform(code, id) { return id.endsWith('/src/builders/shittahVisuals.ts') ? `${code}\nexport { VARIANT_VISIBILITY as __variants };` : undefined; } }],
});
const load = (name) => vite.ssrLoadModule(`/src/${name}.ts`);
const seen = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
const isLiquid = (o) => o.isMesh && /:fluid-/.test(o.name) && seen(o);
const meshes = (root, wanted) => { const list = []; root.traverse((o) => { if (wanted(o)) list.push(o); }); return list; };
const pause = () => new Promise((r) => setTimeout(r, 5));
/** Gives up after `seconds`, but not before a good many tries: on a machine that is busy with other work a single try can take seconds. */
const until = async (done, seconds = 20) => { const end = performance.now() + seconds * 1000; for (let tries = 0; !done(); tries++) { assert.ok(performance.now() < end || tries < 400, 'waited too long'); await pause(); } };

/** The triangles of a mesh as they are drawn, in the world: nine numbers each. */
function drawn(mesh, near = null) {
  const out = [], { index, attributes: { position }, drawRange } = mesh.geometry;
  const end = Math.min(index ? index.count : position.count, drawRange.start + drawRange.count), m = new THREE.Matrix4(), v = new THREE.Vector3();
  const places = new Float64Array(position.count * 3), [low, high] = near ? [near.min.toArray(), near.max.toArray()] : [];
  mesh.updateWorldMatrix(true, false);
  for (let k = 0; k < (mesh.isInstancedMesh ? mesh.count : 1); k++) {
    if (mesh.isInstancedMesh) { mesh.getMatrixAt(k, m); m.premultiply(mesh.matrixWorld); } else m.copy(mesh.matrixWorld);
    for (let i = 0; i < position.count; i++) v.fromBufferAttribute(position, i).applyMatrix4(m).toArray(places, i * 3);
    for (let i = drawRange.start; i < end; i += 3) {
      const [a, b, c] = [0, 1, 2].map((j) => 3 * (index ? index.getX(i + j) : i + j));
      let away = false;
      if (near) for (let d = 0; d < 3 && !away; d++) away = Math.max(places[a + d], places[b + d], places[c + d]) < low[d] || Math.min(places[a + d], places[b + d], places[c + d]) > high[d];
      if (!away) for (const p of [a, b, c]) out.push(places[p], places[p + 1], places[p + 2]);
    }
  }
  return out;
}
/** The corners of a mesh that its triangles use, each once, in the world: three numbers each. */
function cornersOf(mesh) {
  const { index, attributes: { position }, drawRange } = mesh.geometry, out = [], v = new THREE.Vector3();
  const used = index ? new Set(index.array.slice(drawRange.start, Math.min(index.count, drawRange.start + drawRange.count))) : Array.from({ length: position.count }, (_, i) => i);
  mesh.updateWorldMatrix(true, false);
  for (const i of used) { v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld); out.push(v.x, v.y, v.z); }
  return out;
}
/** The app measures a mesh once and hides it where that box is out of view (`visibility.ts`). So the box must hold the blood of every moment. */
const holds = (mesh, samples, where) => {
  const box = mesh.geometry.boundingBox?.clone().applyMatrix4(mesh.matrixWorld).expandByScalar(1e-4), all = samples.reduce((b, l) => (l.length ? b.union(boxOf(l)) : b), new THREE.Box3());
  assert.ok(box?.containsBox(all), `${where}: the blood leaves the box by which the app decides whether to draw it: ${JSON.stringify([box, all])}`);
  const { x, y, z } = box.getSize(new THREE.Vector3());
  assert.ok(Math.max(x, y, z) < 5, `${where}: that box is ${Math.max(x, y, z).toFixed(1)} m wide`);
};
/**
 * How far the nearest of these corners is from the nearest of these triangles, in the world: three and nine numbers each. The corners come in the order of
 * how far they are from the box of all triangles, so that it can stop early, and a ball about each triangle lets most of the triangles pass.
 */
function nearest(corners, triangles) {
  const t = new THREE.Triangle(), p = new THREE.Vector3(), at = new THREE.Vector3(), balls = new Float64Array((triangles.length / 9) * 4);
  for (let i = 0, o = 0; i < triangles.length; i += 9, o += 4) {
    for (let k = 0; k < 3; k++) balls[o + k] = (triangles[i + k] + triangles[i + k + 3] + triangles[i + k + 6]) / 3;
    for (let j = 0; j < 9; j += 3) balls[o + 3] = Math.max(balls[o + 3], Math.hypot(triangles[i + j] - balls[o], triangles[i + j + 1] - balls[o + 1], triangles[i + j + 2] - balls[o + 2]));
  }
  const box = boxOf(triangles), order = Array.from({ length: corners.length / 3 }, (_, i) => [i * 3, box.distanceToPoint(p.fromArray(corners, i * 3))]).sort((a, b) => a[1] - b[1]);
  let best = Infinity;
  for (const [i, least] of order) {
    if (least >= best) break;
    const [x, y, z] = [corners[i], corners[i + 1], corners[i + 2]];
    for (let o = 0; o < balls.length; o += 4) {
      const most = best + balls[o + 3];
      if ((x - balls[o]) ** 2 + (y - balls[o + 1]) ** 2 + (z - balls[o + 2]) ** 2 >= most * most) continue;
      const j = (o / 4) * 9;
      t.a.fromArray(triangles, j); t.b.fromArray(triangles, j + 3); t.c.fromArray(triangles, j + 6);
      best = Math.min(best, t.closestPointToPoint(p.fromArray(corners, i), at).distanceTo(p));
    }
  }
  return best;
}
/** How far the nearest of these corners is from the nearest of those. */
function cornerToCorner(some, others) {
  const box = boxOf(others).expandByScalar(0.03), p = new THREE.Vector3();
  let best = Infinity;
  for (let i = 0; i < some.length; i += 3) if (box.containsPoint(p.fromArray(some, i))) for (let j = 0; j < others.length; j += 3) best = Math.min(best, (p.x - others[j]) ** 2 + (p.y - others[j + 1]) ** 2 + (p.z - others[j + 2]) ** 2);
  return Math.sqrt(best);
}
const boxOf = (list) => {
  const [low, high] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (let i = 0; i < list.length; i++) { const x = list[i], k = i % 3; if (x < low[k]) low[k] = x; if (x > high[k]) high[k] = x; }
  return new THREE.Box3(new THREE.Vector3(...low), new THREE.Vector3(...high));
};

/** How many triangles of `a` go through one of `b`. */
function crossings(a, b) {
  const [ab, ac, d, s, h, w] = Array.from({ length: 6 }, () => new THREE.Vector3());
  const pierces = (l, p, q, t, j) => {
    ab.set(t[j + 3] - t[j], t[j + 4] - t[j + 1], t[j + 5] - t[j + 2]); ac.set(t[j + 6] - t[j], t[j + 7] - t[j + 1], t[j + 8] - t[j + 2]);
    d.set(l[q] - l[p], l[q + 1] - l[p + 1], l[q + 2] - l[p + 2]); s.set(l[p] - t[j], l[p + 1] - t[j + 1], l[p + 2] - t[j + 2]);
    const det = ab.dot(h.crossVectors(d, ac));
    if (Math.abs(det) < 1e-18) return false;
    const u = s.dot(h) / det; w.crossVectors(s, ab);
    const v = d.dot(w) / det, k = ac.dot(w) / det;
    return u >= 0 && v >= 0 && u + v <= 1 && k >= 0 && k <= 1;
  };
  /** The box about each triangle of a list: three lowest numbers and three highest. */
  const boxes = (l) => { const out = new Float64Array((l.length / 9) * 6); for (let i = 0, o = 0; i < l.length; i += 9, o += 6) for (let k = 0; k < 3; k++) { out[o + k] = Math.min(l[i + k], l[i + k + 3], l[i + k + 6]); out[o + k + 3] = Math.max(l[i + k], l[i + k + 3], l[i + k + 6]); } return out; };
  const apart = (p, i, q, j) => p[i] > q[j + 3] || p[i + 3] < q[j] || p[i + 1] > q[j + 4] || p[i + 4] < q[j + 1] || p[i + 2] > q[j + 5] || p[i + 5] < q[j + 2];
  const [mine, theirs, all] = [boxes(a), boxes(b), boxOf(a)], whole = [...all.min, ...all.max];
  const close = Array.from({ length: b.length / 9 }, (_, j) => j).filter((j) => !apart(whole, 0, theirs, j * 6));
  let count = 0;
  for (let i = 0; i < a.length / 9; i++) for (const j of close) {
    if (apart(mine, i * 6, theirs, j * 6)) continue;
    let hit = false;
    for (let e = 0; e < 9 && !hit; e += 3) hit = pierces(a, i * 9 + e, i * 9 + ((e + 3) % 9), b, j * 9) || pierces(b, j * 9 + e, j * 9 + ((e + 3) % 9), a, i * 9);
    if (hit) { count++; break; }
  }
  return count;
}

const { createMaterialLibrary } = await load('materials/textures');
const { buildKorbanosStage } = await load('builders/korbanosStage');
const { DEFAULT_SEQUENCE_STATE, INDIVIDUAL_KORBAN_SEQUENCE_IDS, getSequenceForEra } = await load('data/sequences');
const { DEFAULT_SHITTAH } = await load('data/shittahDefaults');
const { ERA_LAYOUT } = await load('data/eraLayout');
const { MIZBEACH_HAOLAH } = await load('data/dimensions');
const fluid = await load('builders/bloodFluidCache');
const library = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
let world = null;
/** As in the app, the altars and the stage hang in one scene: the stage looks there for the reading that is shown. */
const scene = new THREE.Scene();
/** The altars as they are built. They are only needed where the blood is measured against the stone. */
const altars = async () => {
  if (world) return world;
  const { buildTempleArchitecture } = await load('builders/templeArchitecture'), { buildSacredVessels } = await load('builders/sacredVessels'), { buildTempleEras } = await load('builders/templeEras');
  const { __variants: variants } = await load('builders/shittahVisuals');
  const third = new THREE.Group().add(buildTempleArchitecture(library).group, buildSacredVessels(library).group), eras = buildTempleEras(library, [third], { persistentGeometryCache: false });
  scene.add(third, eras.group);
  world = {
    show(era, scale, reading = {}) {
      const shittah = { ...DEFAULT_SHITTAH, ...reading };
      // An era is built out of parts of the Third as they stand, so that is done at the first size, as in the app (`atBaseScale` in main.ts).
      for (const o of [third, eras.group]) { o.scale.setScalar(1); o.updateMatrix(); o.updateMatrixWorld(true); }
      eras.setEra(era);
      eras.applyShittah(shittah);
      eras.group.traverse((o) => { if (Object.hasOwn(variants, o.name)) o.visible = variants[o.name](shittah); });
      const root = era === 'bayis_shlishi' ? third : eras.group;
      root.scale.setScalar(scale);
      // The group of the earlier eras does not do this by itself.
      root.updateMatrix();
      root.updateMatrixWorld(true);
      return root;
    },
  };
  return world;
};

const ERAS = ['mishkan', 'shiloh', 'givon', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'];
/** The stage at one stage of a rite, in the realistic view. */
function open(era, rite, stageId, scale = 1, stage = buildKorbanosStage(library, null)) {
  const sequence = getSequenceForEra(rite, era), index = sequence.stages.findIndex((s) => s.id === stageId);
  assert.ok(index >= 0, `${era}: ${rite} has no stage ${stageId}`);
  opened.push(stage);
  scene.add(stage.group);
  stage.group.scale.setScalar(scale);
  stage.apply({ ...DEFAULT_SEQUENCE_STATE, ...sequence.stages[index].sceneState, active: true, sequenceId: rite, stageIndex: index, realism: 'realistic' }, era, 'realistic');
  const at = (t) => { stage.update(t); stage.group.updateMatrixWorld(true); };
  const liquids = (pattern = /:fluid-/) => meshes(stage.group, (o) => o.isMesh && pattern.test(o.name));
  /** Lets the time run until so many liquids of this name are in the scene. The files come in any order. */
  const ready = async (count = 1, pattern = /:fluid-/) => { await until(() => { at(0); return liquids(pattern).length >= count; }); at(0); return liquids(pattern); };
  return { stage, at, liquids, ready };
}

/**
 * The stone about a place, as it is drawn: the triangles of the altar near `box`. The net of bronze about the altar of the wilderness hangs before its wall,
 * and blood goes through its meshes, so its wires count as a thing of their own. Its corner posts are solid, and the blood strikes them.
 */
function stoneNear(root, box) {
  const [stone, net, posts] = [[], [], []];
  root.traverse((o) => {
    if (!o.isMesh || !seen(o) || !o.geometry?.attributes.position || /shadow/i.test(`${o.name} ${o.material?.name}`) || o.material?.transparent) return;
    let own = stone;
    for (let p = o; p; p = p.parent) if (/michbar|machbar/.test(p.name)) own = o.isInstancedMesh ? net : posts;
    o.geometry.boundingBox ?? o.geometry.computeBoundingBox();
    if (!o.isInstancedMesh && !new THREE.Box3().copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).intersectsBox(box)) return;
    for (const x of drawn(o, box)) own.push(x);
  });
  return { stone, net, posts };
}
/** Where a level ray from `from` along `way` first meets one of these triangles: how far it is, or Infinity. */
function firstHit(list, from, way) {
  const ray = new THREE.Ray(from, way), [a, b, c, at] = Array.from({ length: 4 }, () => new THREE.Vector3());
  let near = Infinity;
  for (let i = 0; i < list.length; i += 9) if (ray.intersectTriangle(a.fromArray(list, i), b.fromArray(list, i + 3), c.fromArray(list, i + 6), false, at)) near = Math.min(near, at.distanceTo(from));
  return near;
}
/** Places on every triangle, no farther apart than a quarter of its sides. */
function onTriangles(list, at) {
  for (let i = 0; i < list.length; i += 9) for (let a = 0; a <= 4; a++) for (let b = 0; a + b <= 4; b++) {
    const c = 4 - a - b;
    at((list[i] * a + list[i + 3] * b + list[i + 6] * c) / 4, (list[i + 1] * a + list[i + 4] * b + list[i + 7] * c) / 4, (list[i + 2] * a + list[i + 5] * b + list[i + 8] * c) / 4);
  }
}

// The red line of the stone altars, in amos of each era: Middos 3:1, five amos above the pavement. The altar of the wilderness has none, but its middle parts
// the blood above from that below as well (Zevachim 53a, 59b): 1.5 amos by the reading of three amos, and 5 by that of ten.
const redLine = (era, height) => (height ? (height === 'r_yose_10' ? 5 : 1.5) : era === 'bayis_rishon' ? 5 : ERA_LAYOUT[era].altar[1] + (MIZBEACH_HAOLAH.chutHasikra.y - MIZBEACH_HAOLAH.position[1]));
const low = (era) => era === 'mishkan' || era === 'shiloh' || era === 'givon';
/** How long the bowl pours, in seconds of the cache. */
const POURS = 0.17;
/** What holds or touches a thing may be this far from its surface: 3 mm of the world, and not more where the amah is larger. */
const TOUCH = 0.003;
/** The same at the rim of the bowl from corner to corner, as the review measured it. The corners of the bowl lie some millimetres apart, so this is always more. */
const CORNERS = 0.010;

for (const era of ERAS) await check(`stage: ${era}: the throw stays on the lip while the bowl pours, and covers both walls of the edge where they can be seen, below the red line, and never enters the stone (3 sizes of the amah)`, async () => {
  const notes = [], launch = { most: 0, jump: 0, least: Infinity, looked: 0, coarse: 0 };
  let corners = 0;
  for (const amah of SIZES) for (const height of low(era) ? ['r_yehudah_3', 'r_yose_10'] : [null]) {
    const scale = amah / AMAH, root = (await altars()).show(era, scale, height ? { mishkanAltarHeight: height } : {});
    const { stage, at, ready } = open(era, 'korban_olah', 'olah_2_zerikah', scale);
    const throws = await ready(2, /:fluid-zerikah$/), skins = meshes(stage.group, (o) => o.isMesh && /:wet-zerikah$/.test(o.name) && seen(o));
    assert.ok(throws.length === 2 && throws.every((o) => seen(o.parent)) && skins.length === 2, 'two throws, that are four gifts');
    const [ax, , az] = ERA_LAYOUT[era].altar.map((x) => x * amah);
    // One whole throw, in steps that are not those of the frames.
    const moments = Array.from({ length: 24 }, (_, i) => 520 + i * 0.1093);
    for (const [k, [sx, sz]] of [[1, -1], [-1, 1]].entries()) {
      const where = `${amah}${height ? ` ${height}` : ''} ${k ? 'south-west' : 'north-east'}`, mesh = throws[k];
      // How wet each corner of the skin of wet stone is at its wettest.
      const skin = skins[k], damp = new Float64Array(skin.geometry.attributes.position.count);
      const samples = moments.map((t) => {
        at(t);
        const { color } = skin.geometry.attributes;
        for (let v = 0; v < damp.length; v++) damp[v] = Math.max(damp[v], color.getW(v));
        return seen(mesh) ? drawn(mesh) : [];
      });
      assert.ok(samples.filter((l) => l.length).length > 18, `${where}: there is hardly any blood`);
      assert.ok(samples.every((l) => l.every(Number.isFinite)), where);
      const all = samples.reduce((box, l) => box.union(boxOf(l)), new THREE.Box3());
      holds(mesh, samples, where);
      const { stone, net, posts } = stoneNear(root, all.clone().union(boxOf(drawn(skin))).expandByScalar(0.06));
      assert.ok(stone.length > 0, `${where}: the altar was not found`);
      // The two walls, 0.35 m from the edge, at the height where the blood spreads: found by rays from outside.
      const mid = lowestTouch(samples, ax, az, sx, sz);
      const edge = { x: 0, z: 0 };
      const probe = (axis) => {
        const from = new THREE.Vector3(axis === 'x' ? all.max.x + 1 : 0, mid, 0), way = new THREE.Vector3();
        from.x = axis === 'x' ? (sx > 0 ? all.max.x + 0.5 : all.min.x - 0.5) : edge.x - sx * 0.35;
        from.z = axis === 'z' ? (sz > 0 ? all.max.z + 0.5 : all.min.z - 0.5) : edge.z - sz * 0.35;
        way[axis] = axis === 'x' ? -sx : -sz;
        const far = firstHit(stone, from, way);
        return Number.isFinite(far) ? from[axis] + way[axis] * far : NaN;
      };
      // First a guess of the edge from the size of the altar, then the walls themselves.
      const half = { mishkan: 2.5, shiloh: 2.5, givon: 2.5, bayis_rishon: 13 }[era] ?? MIZBEACH_HAOLAH.widths[1] / 2;
      edge.x = ax + sx * half * amah; edge.z = az + sz * half * amah;
      const walls = { x: probe('x'), z: probe('z') };
      for (const axis of ['x', 'z']) assert.ok(Math.abs(walls[axis] - edge[axis]) < 0.02 * scale, `${where}: the wall ${axis} is at ${walls[axis]} and not at ${edge[axis]}`);
      let [behind, high] = [Infinity, -Infinity];
      const covered = { x: new Map(), z: new Map() };
      for (const list of samples) onTriangles(list, (x, y, z) => {
        const [dx, dz] = [(x - walls.x) * sx, (z - walls.z) * sz];
        behind = Math.min(behind, Math.max(dx, dz));
        if (Math.max(dx, dz) < 0.03) high = Math.max(high, y);
        // Places of 4 cm on each wall that blood has touched.
        if (dx < 0.012 && dz < 0) covered.x.set(Math.floor(dz / 0.04) * 1000 + Math.floor(y / 0.04), [x, y, z]);
        if (dz < 0.012 && dx < 0) covered.z.set(Math.floor(dx / 0.04) * 1000 + Math.floor(y / 0.04), [x, y, z]);
      });
      assert.ok(behind > -0.0015 * scale, `${where}: blood is ${(-behind * 1000).toFixed(1)} mm in the stone`);
      const enough = low(era) ? 8 : 25;
      // Whatever stands more than 2 cm before each wall may hide the blood on it: above all the bank of earth of the ramp, on the south of the altar of the
      // wilderness. A place counts only when nothing lies between it and the open court before its wall.
      const before = { x: [], z: [] }, open = new THREE.Vector3(), way = new THREE.Vector3();
      for (let i = 0; i < stone.length; i += 9) {
        if (Math.max(...[0, 3, 6].map((j) => (stone[i + j] - walls.x) * sx)) > 0.02) before.x.push(...stone.slice(i, i + 9));
        if (Math.max(...[2, 5, 8].map((j) => (stone[i + j] - walls.z) * sz)) > 0.02) before.z.push(...stone.slice(i, i + 9));
      }
      const free = (axis, x, y, z) => firstHit(before[axis], open.set(x, y, z), way.set(axis === 'x' ? sx : 0, 0, axis === 'z' ? sz : 0)) === Infinity;
      const wet = Object.fromEntries(['x', 'z'].map((axis) => [axis, [...covered[axis].values()].filter((p) => free(axis, ...p)).length]));
      for (const axis of ['x', 'z']) assert.ok(wet[axis] >= enough, `${where}: blood can be seen on the wall ${axis} in only ${wet[axis]} places of ${covered[axis].size}`);
      // The skin of wet stone lies on the two walls too: before the stone, before the bank, and dark at places on both.
      const sheen = { x: new Set(), z: new Set() }, spot = new THREE.Vector3();
      const close = stone.filter((_, i) => { const j = i - (i % 9); return Math.max(...[0, 3, 6].map((m) => Math.max((stone[j + m] - walls.x) * sx, (stone[j + m + 2] - walls.z) * sz))) < 0.02; });
      let [buried, inside] = [0, 0];
      for (let v = 0; v < damp.length; v++) {
        spot.fromBufferAttribute(skin.geometry.attributes.position, v).applyMatrix4(skin.matrixWorld);
        const [dx, dz] = [(spot.x - walls.x) * sx, (spot.z - walls.z) * sz], axis = dz >= dx ? 'z' : 'x';
        // From 10 cm outside straight back to it, or over the edge: the stone must not come first. The edge of the stone altars is a little blunted.
        way.set(axis === 'x' || Math.abs(dx - dz) < 0.03 ? -sx : 0, 0, axis === 'z' || Math.abs(dx - dz) < 0.03 ? -sz : 0).normalize();
        if (firstHit(close, open.copy(spot).addScaledVector(way, -0.1), way) < 0.0985) inside++;
        if (!free(axis, spot.x, spot.y, spot.z)) buried++;
        else if (damp[v] > 0.15) sheen[axis].add(Math.floor((axis === 'x' ? dz : dx) / 0.04) * 1000 + Math.floor(spot.y / 0.04));
      }
      assert.equal(buried, 0, `${where}: ${buried} of ${damp.length} corners of the wet stone lie behind what stands before the wall`);
      assert.equal(inside, 0, `${where}: ${inside} corners of the wet stone lie in it`);
      for (const axis of ['x', 'z']) assert.ok(sheen[axis].size >= enough, `${where}: the wall ${axis} shines wet in only ${sheen[axis].size} places`);
      corners++;
      assert.ok(high < redLine(era, height) * amah, `${where}: blood at ${(high / amah).toFixed(2)} amos lies above the middle of the altar`);
      // Against every thing that stands out of the walls: Yesod, Karkov, staves, rings and brackets. The wall itself may be grazed by what lies on it.
      const proud = [];
      for (let i = 0; i < stone.length; i += 9) {
        const out = [0, 3, 6].map((j) => Math.max((stone[i + j] - walls.x) * sx, (stone[i + j + 2] - walls.z) * sz));
        if (Math.max(...out) > 0.004 * scale) proud.push(...stone.slice(i, i + 9));
      }
      const hits = samples.reduce((n, l) => n + crossings(l, proud), 0);
      assert.equal(hits, 0, `${where}: ${hits} triangles of blood go through what stands before the wall`);
      // The post is a square bar, so how deep a place lies in it is how far the nearest of its faces is. Its edge is held to the same measure as that of the stone.
      const bar = posts.length ? boxOf(posts) : null;
      let inPost = 0;
      if (bar) for (const l of samples) onTriangles(l, (x, y, z) => { inPost = Math.max(inPost, Math.min(x - bar.min.x, bar.max.x - x, y - bar.min.y, bar.max.y - y, z - bar.min.z, bar.max.z - z)); });
      if (bar) assert.ok(bar.getSize(new THREE.Vector3()).x < 0.15 * amah, `${where}: more than one post`);
      assert.ok(inPost < 0.0015 * scale, `${where}: blood is ${(inPost * 1000).toFixed(1)} mm in the corner post of the net`);
      const inNet = net.length ? samples.reduce((n, l) => n + crossings(l, net), 0) : 0;
      notes.push(`${where}: ${wet.x}+${wet.z} places wet, ${sheen.x.size}+${sheen.z.size} shine, up to ${(high / amah).toFixed(2)} amos, ${(behind * 1000).toFixed(1)} mm${bar ? `, ${(inPost * 1000).toFixed(1)} mm in the post` : ''}${net.length ? `, ${inNet} through the meshes of the net` : ''}`);
      // Where it leaves the bowl: the place of the forward rim, measured on the bowl that is drawn.
      const bowls = meshes(stage.group, (o) => o.isMesh && seen(o) && /zerikah-mizrak/.test(o.parent?.name ?? '') && !/blood/.test(o.name));
      assert.ok(bowls.length > 0, 'no bowl');
      const gap = () => (seen(mesh) ? nearest(cornersOf(mesh), bowls.flatMap((bowl) => drawn(bowl))) : Infinity);
      // The bowl pours for 0.17 s of the cache (`pours` in the recipe of the bake), and the last frame of that time stays in view until the next one comes. Which
      // frame is drawn can be read from its number of triangles. So this is the whole time from the first picture of the throw to the last one with the bowl.
      const { times, tris } = files.zerikah.clips.find((clip) => clip.name === 'corner'), pours = times.filter((time) => time <= POURS).length;
      assert.ok(pours >= 5 && new Set(tris.slice(0, pours + 1)).size === pours + 1, 'the frames cannot be told apart');
      const frameAt = (t) => { at(t); return seen(mesh) ? tris.indexOf(mesh.geometry.drawRange.count / 3) : -1; };
      let began = 520;
      while (frameAt(began) !== 0) { began += 0.002; assert.ok(began < 523, `${where}: the throw does not begin`); }
      // Back to its very first picture, to a tenth of a millisecond.
      while (frameAt(began - 0.0001) === 0) began -= 0.0001;
      const gaps = [], shown = new Set();
      // A thousand pictures in a second: at whatever moments a screen shows its pictures, it shows none that is not within half a millisecond of one of these.
      for (let t = began, frame; (frame = frameAt(t)) >= 0 && frame < pours; t += 0.001) {
        gaps.push(gap());
        shown.add(frame);
        const coarse = cornerToCorner(cornersOf(mesh), bowls.flatMap(cornersOf));
        assert.ok(coarse <= CORNERS, `${where}: ${gaps.length - 1} ms after the throw began the nearest corners of the blood and of the bowl are ${(coarse * 1000).toFixed(2)} mm apart`);
        launch.coarse = Math.max(launch.coarse, coarse);
      }
      const most = Math.max(...gaps), jump = Math.max(...gaps.slice(1).map((x, i) => Math.abs(x - gaps[i])));
      assert.ok(shown.size === pours && gaps.length > 60, `${where}: only ${shown.size} of ${pours} frames in ${gaps.length} ms`);
      assert.ok(most <= TOUCH, `${where}: ${gaps.indexOf(most)} ms after the throw began the blood is ${(most * 1000).toFixed(2)} mm from the rim of the bowl, while it pours for ${gaps.length} ms`);
      // Then it goes, once and for all: 60 pictures a second.
      const after = Array.from({ length: 12 }, (_, i) => { at(began + gaps.length / 1000 + i / 60); return gap(); }), gone = after.findIndex((x) => x > TOUCH);
      assert.ok(gone >= 0 && after.slice(gone).every((x, i, all) => x > (all[i - 1] ?? 0)), `${where}: the sheet comes back to the bowl: ${after.map((x) => (x * 1000).toFixed(1)).join(', ')} mm`);
      launch.most = Math.max(launch.most, most); launch.jump = Math.max(launch.jump, jump); launch.least = Math.min(launch.least, gaps.length); launch.looked += gaps.length;
    }
    stage.dispose();
  }
  notes.push(`${corners} corners; the bowl pours for ${launch.least} ms or more, and in each of these ${launch.looked} ms the sheet hangs on the rim: at most ${(launch.most * 1000).toFixed(2)} mm away (${(launch.coarse * 1000).toFixed(2)} mm from corner to corner), and in a millisecond that changes by at most ${(launch.jump * 1000).toFixed(2)} mm`);
  return notes.join('; ');
});
/** The height in the middle of what touches the walls. */
function lowestTouch(samples) {
  const late = samples.filter((l) => l.length).at(-1), box = boxOf(late);
  return (box.min.y + box.max.y) / 2;
}

for (const [name, rite, id, pattern, strands, room] of [
  ['the blood of a bird on the lower wall', 'korban_chatas_haof', 'chatas_haof_1_melikah', /:fluid-zerikah$/, /:blood-(stream|film)$/, 0.4],
  ['the pour of the Bechor, the Maaser and the Pesach on the wall', 'korban_bechor_maaser', 'bechor_2_pouring_eating', /:fluid-shefichah$/, /:blood-(pour|film|tears)$/, 0.12],
  ['the Shirayim on the Yesod', 'korban_olah', 'olah_2_zerikah', /:fluid-shefichah$/, /:blood-(pour|pool)$/, 0.12],
]) await check(`stage: ${name}: finite, before the stone, and clear of the Karkov`, async () => {
  let [measured, far, skins, looked, least] = [0, 0, 0, 0, Infinity];
  for (const era of ERAS) for (const amah of SIZES) for (const height of low(era) ? ['r_yehudah_3', 'r_yose_10'] : [null]) {
    const where = `${era} ${amah}${height ? ` ${height}` : ''}`, scale = amah / AMAH, root = (await altars()).show(era, scale, height ? { mishkanAltarHeight: height } : {});
    const { stage, at, ready } = open(era, rite, id, scale), [mesh] = await ready(1, pattern);
    const samples = Array.from({ length: 9 }, (_, i) => { at(520 + i * 0.171); return seen(mesh) ? drawn(mesh) : []; });
    assert.ok(samples.filter((l) => l.length).length >= 6 && samples.every((l) => l.every(Number.isFinite)), where);
    const all = samples.reduce((box, l) => box.union(boxOf(l)), new THREE.Box3()), { stone, posts } = stoneNear(root, all.clone().expandByScalar(0.03));
    assert.ok(stone.length > 0, `${where}: no stone was found`);
    holds(mesh, samples, where);
    // The liquid is where the strands were that it takes the place of: they keep the shape that they had when it came.
    const before = meshes(mesh.parent, (o) => o.isMesh && o.userData.liquid && strands.test(o.name)).map((o) => boxOf(drawn(o)));
    assert.ok(before.length >= 2, `${where}: nothing gave place to the liquid`);
    const old = before.reduce((a, b) => a.union(b)), away = Math.max(...['x', 'y', 'z'].flatMap((k) => [Math.abs(old.min[k] - all.min[k]), Math.abs(old.max[k] - all.max[k])]));
    far = Math.max(far, away / scale);
    assert.ok(away < room * scale, `${where}: the liquid is ${away.toFixed(2)} m away from where the blood was: ${JSON.stringify([old, all])}`);
    const hits = samples.reduce((n, l) => n + crossings(l, stone) + (posts.length ? crossings(l, posts) : 0), 0);
    const total = samples.reduce((n, l) => n + l.length / 9, 0);
    assert.equal(hits, 0, `${where}: ${hits} of ${total} triangles go through the stone`);
    measured += total;
    if (rite === 'korban_bechor_maaser') {
      // The wall is wet about the blood: a skin of dark, shining stone, that is there from the first picture on.
      const [skin] = meshes(mesh.parent, (o) => o.isMesh && /:wet-shefichah$/.test(o.name)), wall = ERA_LAYOUT[era].altar[0] * amah - (low(era) ? 2.5 : era === 'bayis_rishon' ? 13 : MIZBEACH_HAOLAH.widths[1] / 2) * amah;
      assert.ok(skin && seen(skin), `${where}: the wall about the pour is not wet`);
      const { position, color, normal } = skin.geometry.attributes, spot = new THREE.Vector3();
      let [area, wet] = [0, 0];
      const list = drawn(skin);
      for (let i = 0; i < list.length; i += 9) area += new THREE.Triangle(...[0, 3, 6].map((j) => new THREE.Vector3().fromArray(list, i + j))).getArea();
      for (let v = 0; v < position.count; v++) {
        spot.fromBufferAttribute(position, v).applyMatrix4(skin.matrixWorld);
        assert.ok(wall - spot.x > 0 && wall - spot.x < 0.003 * scale, `${where}: the wet stone lies ${((wall - spot.x) * 1000).toFixed(1)} mm before the wall`);
        if (color.getW(v) > 0.15) { wet++; assert.ok(normal.getX(v) < -0.9, `${where}: the wet stone does not look out of the wall`); }
      }
      assert.ok(area > 0.05 * scale * scale && wet >= 60, `${where}: the wet stone is ${(area * 1e4).toFixed(0)} cm^2 with ${wet} dark places`);
      skins++;
      least = Math.min(least, wet);
      // The stream, the film and the pool are one body at every moment, and nobody can look in between them where the wall and the floor meet.
      const floor = all.min.y;
      for (let i = 0; i < 6; i++) {
        at(520 + i * 0.0834);
        const l = drawn(mesh), places = Array.from({ length: l.length / 3 }, (_, v) => [wall - l[v * 3], l[v * 3 + 1], l[v * 3 + 2]]), index = places.map((_, v) => v);
        assert.equal(shapeOf({ places: [...mesh.geometry.attributes.position.array.slice(0, 3 * (1 + Math.max(...mesh.geometry.index.array.slice(0, mesh.geometry.drawRange.count))))].reduce((a, x, k) => (k % 3 ? a.at(-1).push(x) : a.push([x]), a), []), index: [...mesh.geometry.index.array.slice(0, mesh.geometry.drawRange.count)] }).bodies, 1, `${where}: the pour is in two pieces at ${i * 0.0834} s`);
        const middle = (all.min.z + all.max.z) / 2;
        for (const d of [-0.04, -0.02, 0, 0.02, 0.04]) {
          const open = gapsAbove(slice({ places, index }, middle + d), floor);
          if (!open) continue;
          looked++;
          assert.deepEqual(open, [], `${where}: one sees between the film and the pool, ${d * 100} cm from the middle, at ${i * 0.0834} s`);
        }
      }
    }
    stage.dispose();
  }
  if (skins) assert.ok(looked > 15 * skins, `the crease was found at only ${looked} places`);
  return `${measured} triangles in ${ERAS.length} eras, at most ${(far * 100).toFixed(0)} cm from the edges of the strands before${skins ? `; ${skins} wet walls with ${least} dark places or more, ${looked} places of the crease without a gap` : ''}`;
});
await check('stage: the flick leaves the finger and comes to where the strands of the drop came', async () => {
  for (const era of ERAS) {
    const { stage: made, at, ready } = open(era, 'korban_chatas_pnimis', 'pnimis_2_heichal'), [mesh] = await ready(1, /:fluid-hazaah$/);
    const boxes = [];
    // The hand stops for the first time 1.13 s after its first stroke began, and the blood flies for 0.6 s.
    for (let t = 1.14; t < 1.74; t += 0.04) { at(t); if (seen(mesh)) boxes.push(boxOf(drawn(mesh))); }
    holds(mesh, Array.from({ length: 90 }, (_, i) => { at(i * 0.137); return seen(mesh) ? drawn(mesh) : []; }), era);
    assert.ok(boxes.length > 12 && boxes.every((b) => [...b.min, ...b.max].every(Number.isFinite)), `${era}: the flick is not there`);
    const [a, b] = [boxes[2].getCenter(new THREE.Vector3()), boxes.at(-3).getCenter(new THREE.Vector3())];
    assert.ok(a.distanceTo(b) > 0.3, `${era}: the flick goes only ${a.distanceTo(b).toFixed(2)} m`);
    made.dispose();
  }
  return `${ERAS.length} eras`;
});

/** The rites with their Kohen Gadol, as the app builds them (`buildAvodahSequences`). His finest skin is laid over his joints. */
const riteScenes = async () => {
  const { buildAvodahSequences } = await load('builders/avodahSequences'), { MEIL_HEMS } = await load('builders/kohanim');
  const plain = () => new THREE.DataTexture(new Uint8Array(4), 1, 1), cloth = new Proxy({ normalFromAlbedo: plain }, { get: (own, name) => own[name] ?? (typeof name === 'string' ? plain() : undefined) });
  const named = (name, ...children) => { const g = new THREE.Group().add(...children); g.name = name; return g; };
  const kohanim = named('', named('gadol', named('body', ...Object.values(MEIL_HEMS).map((name) => named(name, new THREE.Group())))));
  const avodah = buildAvodahSequences(library, cloth, { kohanim }), root = new THREE.Group().add(avodah.group, avodah.eraGroup);
  new THREE.Scene().add(root);
  return { avodah, root };
};
let rites = null;
const withKohenGadol = async () => (rites ??= await riteScenes());
/** Which corners of a skin the bone `name` carries. The files are read once, so this is found once. */
const carried = new WeakMap();
function cornersOn(o, name) {
  const known = carried.get(o.geometry) ?? carried.set(o.geometry, {}).get(o.geometry);
  return (known[name] ??= (() => {
    const { position, skinIndex, skinWeight } = o.geometry.attributes, bone = o.skeleton.bones.findIndex((b) => b.name === name);
    return Array.from({ length: position.count }, (_, i) => i).filter((i) => [0, 1, 2, 3].reduce((n, k) => n + (skinIndex.getComponent(i, k) === bone ? skinWeight.getComponent(i, k) : 0), 0) > 0.6);
  })());
}
/** The corners of a hand that is drawn, in the world: of the simple one, or of the skin that the bone of the hand carries. */
function handOf(man, side) {
  const simple = man.children.find((o) => o.name.endsWith(`:hand${side}`));
  if (seen(simple)) return cornersOf(simple);
  const out = [], p = new THREE.Vector3();
  for (const o of meshes(man, (x) => x.isSkinnedMesh && x.name.endsWith('_skin') && seen(x))) {
    o.skeleton.update();
    for (const i of cornersOn(o, `hand${side}`)) { o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld); out.push(p.x, p.y, p.z); }
  }
  return out;
}
const isSculpt = (o) => o.name.startsWith('sculpted-human-');
// The simple people are those of the lower qualities, and the sculpts those of the high one.
for (const hands of ['simple', 'sculpted']) await check(`stage: Zerikah: the ${hands} hands of both Kohanim hold the Mizrak from its two sides through the whole throw, in every era and at both heights of the altar of bronze`, async () => {
  const { avodah, root } = await riteScenes(), high = new THREE.Group();
  // The stage asks the scene which altar of bronze is shown (Zevachim 59b). Of that altar only the name is needed here.
  high.name = 'mishkan-altar-10';
  root.add(high);
  if (hands === 'sculpted') avodah.setQuality('high');
  let [worst, throws, looked, clock, named] = [0, 0, 0, 40, ''];
  for (const era of ERAS) for (const amah of SIZES) for (const height of low(era) ? ['r_yehudah_3', 'r_yose_10'] : [null]) {
    const scale = amah / AMAH, stages = getSequenceForEra('korban_olah', era).stages, stageIndex = stages.findIndex((s) => s.id === 'olah_2_zerikah');
    high.visible = height === 'r_yose_10';
    root.scale.setScalar(scale);
    root.updateMatrixWorld(true);
    avodah.apply({ ...DEFAULT_SEQUENCE_STATE, ...stages[stageIndex].sceneState, active: true, sequenceId: 'korban_olah', stageIndex, realism: 'realistic' }, era);
    const at = (t) => { clock = t; avodah.update(t); root.updateMatrixWorld(true); };
    at(clock + 0.1);
    const bowls = meshes(root, (o) => !o.isMesh && /:zerikah-mizrak$/.test(o.name) && seen(o));
    assert.equal(bowls.length, 2, `${era} ${amah}: ${bowls.length} bowls`);
    assert.equal(bowls.every((o) => /-10$/.test(o.parent.name)), high.visible, `${era} ${amah}: the throw is not that of the altar that is shown`);
    // The Kohen who stands nearest to a bowl throws it.
    const place = (o) => o.getWorldPosition(new THREE.Vector3()).setY(0), men = meshes(root, (o) => /:gripR$/.test(o.name) && seen(o)).map((o) => o.parent);
    const throwers = bowls.map((bowl) => men.reduce((best, man) => (place(man).distanceTo(place(bowl)) < place(best).distanceTo(place(bowl)) ? man : best)));
    assert.notEqual(throwers[0], throwers[1]);
    const liquids = () => meshes(root, (o) => /:fluid-zerikah$/.test(o.name) && seen(o.parent));
    await until(() => { at(clock + 1 / 2000); return liquids().length === 2 && (hands === 'simple' || throwers.every((man) => man.children.some(isSculpt))); }, 60);
    assert.ok(throwers.every((man) => man.children.some((o) => isSculpt(o) && seen(o)) === (hands === 'sculpted') && seen(man.children.find((o) => o.name.endsWith(':handR'))) === (hands === 'simple')), `${era} ${amah}: these are not the ${hands} people`);
    const { tris } = files.zerikah.clips.find((clip) => clip.name === 'corner');
    // They stand before the north-eastern and before the south-western corner. North is -z, and east is +x.
    const [ax, , az] = ERA_LAYOUT[era].altar.map((x) => x * amah), southWest = bowls.map((bowl) => { const { x, z } = place(bowl); return x < ax && z > az; });
    assert.ok(southWest[0] !== southWest[1] && bowls.every((bowl, k) => { const { x, z } = place(bowl); return southWest[k] || (x > ax && z < az); }), `${era} ${amah}: the bowls are not at these two corners`);
    for (const [k, bowl] of bowls.entries()) {
      const where = `${era} ${amah}${height ? ` ${height}` : ''} ${southWest[k] ? 'south-west' : 'north-east'}`, man = throwers[k], middle = place(bowl);
      const mine = liquids().sort((a, b) => boxOf(drawn(a)).getCenter(new THREE.Vector3()).setY(0).distanceTo(middle) - boxOf(drawn(b)).getCenter(new THREE.Vector3()).setY(0).distanceTo(middle))[0];
      // The throw begins with the first frame of the cache. The first look is 140 ms after that, and then there is one each 50 ms, until the next throw.
      const first = () => seen(mine) && mine.geometry.drawRange.count === 3 * tris[0];
      const end = clock + 6;
      while (first()) at(clock + 0.004);
      while (!first()) { at(clock + 0.004); assert.ok(clock < end, `${where}: the throw does not begin`); }
      const launch = clock;
      for (let i = 1; i < 28; i++) at(launch + i * 0.005);
      for (let ms = 140; ms < 2740; ms += 50) {
        at(launch + ms / 1000);
        const metal = meshes(bowl, (o) => o.isMesh && !/blood/.test(o.name)).flatMap((o) => drawn(o)), inBowl = bowl.matrixWorld.clone().invert(), p = new THREE.Vector3();
        for (const [side, sign] of [['R', -1], ['L', 1]]) {
          const hand = handOf(man, side), gap = nearest(hand, metal);
          assert.ok(hand.length > 60, `${where}: the hand ${side} has no skin`);
          assert.ok(gap <= TOUCH, `${where}: ${ms} ms after the throw began the ${hands} hand ${side} is ${(gap * 1000).toFixed(1)} mm from the Mizrak`);
          // The bowl is 24 cm wide and looks to its own +z: the right hand lies at its right side, and the left hand at its left.
          boxOf(hand).getCenter(p).applyMatrix4(inBowl);
          assert.ok(p.x * sign > 0.06 && p.x * sign < 0.18 && Math.abs(p.z) < 0.09 && p.y > -0.06 && p.y < 0.14, `${where}: ${ms} ms after the throw began the hand ${side} is at ${p.toArray().map((x) => x.toFixed(3))} of the bowl`);
          worst = Math.max(worst, gap);
          if (ms === 140 && era === 'mishkan' && high.visible && southWest[k]) named += ` ${side} ${(gap * 1000).toFixed(2)} mm`;
          looked++;
        }
      }
      throws++;
    }
  }
  avodah.dispose();
  assert.equal(throws, 20 * SIZES.length);
  return `${throws} throws, ${looked} hands, at most ${(worst * 1000).toFixed(2)} mm from the metal; at the tall altar of the Mishkan, south-west, 140 ms after the throw began:${named}`;
});

await check('stage: every rite of the Korbanos: where the amah is larger, each hand, grip, vessel and drop of blood keeps its place on the stage', async () => {
  const stage = buildKorbanosStage(library, null), high = new THREE.Group(), inverse = new THREE.Matrix4(), m = new THREE.Matrix4();
  opened.push(stage);
  high.name = 'mishkan-altar-10';
  const own = new THREE.Scene().add(high, stage.group);
  /** The place of each thing in metres of the stage, and of each corner of what changes its shape. */
  const places = (t, scale) => {
    stage.group.scale.setScalar(scale);
    own.updateMatrixWorld(true);
    stage.update(t);
    own.updateMatrixWorld(true);
    inverse.copy(stage.group.matrixWorld).invert();
    const out = [];
    stage.group.traverse((o) => {
      if (o === stage.group) return;
      const position = o.geometry?.attributes.position;
      out.push({ o, at: m.multiplyMatrices(inverse, o.matrixWorld).toArray(), shape: position?.usage === THREE.DynamicDrawUsage && seen(o) ? position.array.slice() : null });
    });
    return out;
  };
  let [stages, things, hands, shapes] = [0, 0, 0, 0];
  for (const era of ERAS) for (const shown of low(era) ? [false, true] : [false]) for (const rite of [...INDIVIDUAL_KORBAN_SEQUENCE_IDS, 'tamid', 'yom_kippur']) for (const [stageIndex, { id, sceneState }] of getSequenceForEra(rite, era).stages.entries()) {
    high.visible = shown;
    stage.apply({ ...DEFAULT_SEQUENCE_STATE, ...sceneState, active: true, sequenceId: rite, stageIndex, realism: 'realistic' }, era, 'realistic');
    stages++;
    for (const t of [3.21, 7.77]) {
      const before = places(t, 1);
      for (const amah of SIZES) {
        const now = places(t, amah / AMAH);
        assert.equal(now.length, before.length);
        for (const [i, { o, at, shape }] of now.entries()) {
          const was = before[i], where = () => `${era} ${amah} ${id} at ${t} s: ${o.name || o.parent.name}`;
          assert.equal(o, was.o);
          for (let k = 0; k < 16; k++) assert.ok(Math.abs(at[k] - was.at[k]) < 1e-5, `${where()} is moved by ${(1000 * Math.hypot(at[12] - was.at[12], at[13] - was.at[13], at[14] - was.at[14])).toFixed(1)} mm`);
          assert.equal(Boolean(shape), Boolean(was.shape), where());
          if (shape) { shapes++; for (let k = 0; k < shape.length; k++) if (!(Math.abs(shape[k] - was.shape[k]) < 1e-5)) assert.fail(`${where()} has another shape: ${shape[k]} and not ${was.shape[k]}`); }
          if (/:(hand|grip)[RL]$/.test(o.name)) hands++;
          things++;
        }
      }
    }
  }
  stage.dispose();
  assert.ok(stages > 300 && hands > 2000 && shapes > 300, `${stages} stages, ${hands} hands, ${shapes} shapes`);
  return `${stages} stages, ${things} things, among them ${hands} hands and grips, and ${shapes} shapes of blood`;
});

/** The tip of the right forefinger of `him`, on the skin that is drawn: the corner of his right hand that lies farthest before its joint. */
function forefinger(him) {
  let best = null;
  him.traverse((o) => {
    if (!o.isSkinnedMesh || /shadow/i.test(o.name)) return;
    const { position, skinIndex, skinWeight } = o.geometry.attributes, bone = o.skeleton.bones.findIndex((b) => b.name === 'joint: hand R');
    if (bone < 0 || (best && best.size >= position.count)) return;
    const list = Array.from({ length: position.count }, (_, i) => i).filter((i) => skinIndex.getX(i) === bone && skinWeight.getX(i) > 0.99);
    if (list.length) best = { o, list, size: position.count, bone };
  });
  assert.ok(best && best.list.length > 40, 'the right hand has no skin');
  const { o, list, bone } = best, back = o.skeleton.bones[bone].matrixWorld.clone().invert(), p = new THREE.Vector3(), tip = new THREE.Vector3();
  let far = -Infinity;
  for (const i of list) {
    o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld);
    const { x, y, z } = p, along = p.applyMatrix4(back).z;
    if (along > far) { far = along; tip.set(x, y, z); }
  }
  return tip;
}
for (const [name, rite, wanted, count] of [
  ['the Chatas Penimis before the Paroches', 'korban_chatas_pnimis', /^pnimis_2_heichal$/, 7],
  ['Yom Kippur, in the Kodesh HaKodashim and before the Paroches', 'yom_kippur', /hazaos/, 8],
]) await check(`stage: Haza'ah: ${name}: each sprinkling leaves the tip of his right forefinger at the moment at which the hand stops`, async () => {
  const { avodah, root } = await withKohenGadol();
  let [measured, worst, flown] = [0, 0, Infinity];
  for (const era of ERAS) for (const amah of SIZES) for (const [index, { id, sceneState }] of getSequenceForEra(rite, era).stages.entries()) {
    if (!wanted.test(id)) continue;
    const scale = amah / AMAH, where = `${era} ${amah} ${id}`;
    root.scale.setScalar(scale);
    root.updateMatrixWorld(true);
    avodah.apply({ ...DEFAULT_SEQUENCE_STATE, ...sceneState, active: true, sequenceId: rite, stageIndex: index, realism: 'realistic' }, era);
    let t = 0;
    const go = (to) => { t = to; avodah.update(t); root.updateMatrixWorld(true); }, one = (wants) => meshes(root, (o) => wants(o) && seen(o.parent));
    go(0);
    if (!one((o) => /:blood-drop$/.test(o.name)).length) continue;
    await until(() => { go(t + 1 / 2000); return one((o) => /:fluid-hazaah$/.test(o.name)).length > 0; });
    const [mesh] = one((o) => /:fluid-hazaah$/.test(o.name)), him = one((o) => o.userData.activity === 'sprinkling' && o.visible);
    assert.equal(him.length, 1, `${where}: ${him.length} Kohanim sprinkle`);
    // At 60 pictures a second: seven strokes of 1.5 s and the rest after them, which come again and again, or one and seven, which come once.
    let [last, begun, from] = [seen(mesh), [], null];
    const start = t, distances = [];
    for (let i = 1; i <= (count === 7 ? 12 : 15) * 60; i++) {
      go(start + i / 60);
      const now = seen(mesh);
      if (now && !last) {
        const tip = forefinger(him[0]), l = drawn(mesh);
        let near = Infinity;
        for (let k = 0; k < l.length; k += 3) near = Math.min(near, Math.hypot(l[k] - tip.x, l[k + 1] - tip.y, l[k + 2] - tip.z));
        distances.push(near);
        begun.push(t);
        from = tip;
      } else if (now && from && t - begun.at(-1) > 0.4 && t - begun.at(-1) < 0.42) flown = Math.min(flown, boxOf(drawn(mesh)).getCenter(new THREE.Vector3()).distanceTo(from) / scale);
      last = now;
    }
    const most = Math.max(...distances);
    assert.ok(most <= 0.015, `${where}: the blood begins ${distances.map((x) => (x * 1000).toFixed(1)).join(', ')} mm from the tip of the finger`);
    assert.ok(begun.length === count, `${where}: ${begun.length} sprinklings and not ${count}`);
    for (let i = 1; i < begun.length; i++) { const step = begun[i] - begun[i - 1]; assert.ok(Math.abs(step - 1.5) < 0.02 || Math.abs(step - 3) < 0.02, `${where}: ${step.toFixed(2)} s between two sprinklings`); }
    worst = Math.max(worst, most);
    measured++;
  }
  avodah.dispose();
  assert.equal(measured, ERAS.length * SIZES.length * (rite === 'yom_kippur' ? 2 : 1), 'not every place was measured');
  assert.ok(flown > 0.3, `the blood goes only ${flown.toFixed(2)} m`);
  return `${measured} places, ${count} sprinklings at each, at most ${(worst * 1000).toFixed(2)} mm from the tip of the finger in their first picture`;
});

// ---------------------------------------------------------------------------
// Life
// ---------------------------------------------------------------------------

const strands = (stage) => meshes(stage.group, (o) => o.isMesh && /:blood-(stream|film|splash|pour|pool|tears|drop)$/.test(o.name));

await check('life: no cache is asked for before a rite is in view, and the strands give place only when the liquid is there', async () => {
  net.asked.length = 0;
  const { stage: idle } = open('bayis_shlishi', 'korban_olah', 'olah_1_semichah');
  for (let t = 0; t < 1; t += 0.1) idle.update(t);
  await pause();
  assert.deepEqual(net.asked, [], 'the Semichah and the slaughter need no liquid');
  assert.ok(meshes(idle.group, (o) => /:blood-kabbalah$/.test(o.name) && seen(o)).length > 0, 'the blood of the Kabbalah is still drawn as it was');
  idle.dispose();
  const { stage, at, liquids } = open('bayis_shlishi', 'korban_olah', 'olah_2_zerikah');
  assert.equal(liquids().length, 0);
  let gaps = 0;
  const before = strands(stage).filter((o) => /stream|film/.test(o.name)).length;
  assert.ok(before > 0 && strands(stage).every((o) => !o.userData.liquid));
  for (let t = 0, done = 0; done < 60; t += 1 / 60) {
    at(t);
    const old = strands(stage).filter((o) => /zerikah:blood-(stream|splash)$/.test(o.name)), mine = liquids(/:fluid-zerikah$/);
    // At each moment there is the one or the other, and never both or none.
    for (const o of old) if (seen(o) === Boolean(o.userData.liquid)) gaps++;
    if (old.every((o) => o.userData.liquid)) { done++; assert.ok(mine.length === 2); }
    await pause();
    assert.ok(t < 30, 'the liquid never came');
  }
  assert.equal(gaps, 0);
  assert.deepEqual([...new Set(net.asked)].sort(), ['/models/fluid/korbanos_shefichah_flip.bin', '/models/fluid/korbanos_zerikah_flip.bin']);
  assert.equal(net.asked.length, 2, 'each cache is loaded once, however many rites need it');
  stage.dispose();
  return '2 files for 3 streams';
});

await check('life: the same moment gives the same picture, whatever came before it', async () => {
  const { stage, at, ready, liquids } = open('bayis_sheni', 'korban_olah', 'olah_2_zerikah');
  await ready(3);
  // The corners that are drawn, with their normals. What lies behind them in the buffers is of an older frame.
  const shot = () => liquids().map((m) => {
    const { index, attributes, drawRange } = m.geometry, corners = 1 + Math.max(...index.array.slice(0, drawRange.count));
    return [m.name, m.visible, drawRange.count, ...index.array.slice(0, drawRange.count), ...Object.values(attributes).flatMap((a) => [...a.array.slice(0, corners * a.itemSize)])].join();
  });
  at(1.5);
  const first = shot();
  for (const t of [1.6, 9.2, 0.3, 77.7]) at(t);
  at(1.5);
  assert.deepEqual(shot(), first);
  at(1.52);
  assert.notDeepEqual(shot(), first, 'the blood stands still');
  stage.dispose();
});

await check('life: everything is freed when the stage goes, also when it goes before the file has come', async () => {
  const freed = new Set(), made = new Set();
  const { stage, ready, liquids } = open('bayis_shlishi', 'korban_olah', 'olah_2_zerikah');
  await ready(3);
  const own = meshes(stage.group, (o) => o.isMesh && /:(fluid|wet)-/.test(o.name));
  assert.ok(own.length >= 5, 'three liquids and two wet walls');
  for (const m of own) for (const x of [m.geometry, m.material]) { made.add(x); x.addEventListener('dispose', () => freed.add(x)); }
  assert.ok(fluid.fluidStats().caches === 2 && fluid.fluidStats().materials === 2, JSON.stringify(fluid.fluidStats()));
  stage.dispose();
  assert.equal(freed.size, made.size, `${made.size - freed.size} shapes or materials are left`);
  assert.deepEqual(fluid.fluidStats(), { caches: 0, users: 0, materials: 0 });
  assert.equal(liquids().length, 0);
  const early = open('bayis_shlishi', 'korban_olah', 'olah_2_zerikah');
  early.at(0);
  early.stage.dispose();
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(early.liquids().length, 0, 'a liquid came into a stage that is gone');
  assert.deepEqual(fluid.fluidStats(), { caches: 0, users: 0, materials: 0 });
  return `${made.size} shapes and materials`;
});

await check('life: without the network, without the file, and with a file that is cut off or is something else, the strands stay and nothing throws', async () => {
  for (const mode of ['offline', 'missing', 'broken', 'other']) {
    net.mode = mode;
    const { stage, at, liquids } = open('bayis_shlishi', 'korban_olah', 'olah_2_zerikah');
    for (let i = 0; i < 40; i++) { at(i * 0.11); await pause(); }
    at(0.3);
    assert.equal(liquids().length, 0, mode);
    assert.ok(strands(stage).some((o) => /:blood-stream$/.test(o.name) && seen(o)), `${mode}: the stream is gone`);
    assert.ok(strands(stage).every((o) => !o.userData.liquid), mode);
    stage.dispose();
    assert.deepEqual(fluid.fluidStats(), { caches: 0, users: 0, materials: 0 }, mode);
  }
  net.mode = 'ok';
  // The next one asks again.
  const again = open('bayis_shlishi', 'korban_olah', 'olah_2_zerikah');
  await again.ready(3);
  again.stage.dispose();
  assert.deepEqual(unhandled, []);
  return 'offline, 404, cut off, a web page';
});

await check('life: who failed to get a file and leaves later takes nothing from who asked again and got it', async () => {
  const clean = { caches: 0, users: 0, materials: 0 };
  assert.deepEqual(fluid.fluidStats(), clean);
  net.mode = 'missing';
  const first = fluid.acquireFluidCache('zerikah');
  await assert.rejects(first.cache);
  net.mode = 'ok';
  net.asked.length = 0;
  const second = fluid.acquireFluidCache('zerikah'), cache = await second.cache;
  assert.deepEqual(fluid.fluidStats(), { ...clean, caches: 1, users: 1 });
  first.release();
  assert.deepEqual(fluid.fluidStats(), { ...clean, caches: 1, users: 1 }, 'the one that failed took the cache of the other away');
  const third = fluid.acquireFluidCache('zerikah');
  assert.equal(await third.cache, cache, 'the cache that is in use is not the one that is kept');
  assert.equal(net.asked.length, 1, 'the file was loaded again');
  // Leaving twice is leaving once.
  third.release(); third.release(); first.release();
  assert.deepEqual(fluid.fluidStats(), { ...clean, caches: 1, users: 1 });
  second.release();
  assert.deepEqual(fluid.fluidStats(), clean);
  // The same with two stages: the first opens without the network, the second with it, and then the first one goes.
  net.mode = 'offline';
  const early = open('bayis_shlishi', 'korban_olah', 'olah_2_zerikah');
  for (let i = 0; i < 20; i++) { early.at(i * 0.11); await pause(); }
  net.mode = 'ok';
  const late = open('bayis_shlishi', 'korban_olah', 'olah_2_zerikah');
  await late.ready(3);
  const held = fluid.fluidStats();
  assert.ok(held.caches === 2 && held.users >= 2, JSON.stringify(held));
  early.stage.dispose();
  assert.deepEqual(fluid.fluidStats(), held, 'the stage that got nothing took the caches of the other with it');
  late.at(0.7);
  assert.ok(late.liquids(/:fluid-zerikah$/).every(seen));
  late.stage.dispose();
  assert.deepEqual(fluid.fluidStats(), clean);
  assert.deepEqual(unhandled, []);
});

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------

await check('engine: closed one-sided skins without lamps, and no fallback on WebGPU', async () => {
  const { createTslSceneBridge } = await load('materials/tslShaders');
  const v3 = () => ({ value: new THREE.Vector3() }), color = () => ({ value: new THREE.Color() });
  const bridge = createTslSceneBridge({ skyUniforms: {
    uTime: { value: 0 }, uSunDirection: v3(), uGlowDirection: v3(), uSunRadiance: color(), uZenith: color(), uMiddle: color(), uHorizonSun: color(), uHorizonAnti: color(),
    uGlow: color(), uCloudLit: color(), uCloudShade: color(), uDisc: v3(), uClouds: { value: 0 }, uStars: { value: 0 }, uMist: { value: new THREE.Vector4() },
  } });
  const { stage, ready } = open('bayis_shlishi', 'korban_olah', 'olah_2_zerikah');
  await ready(3);
  const own = meshes(stage.group, (o) => o.isMesh && /:(fluid|wet)-/.test(o.name));
  for (const m of own) {
    assert.equal(m.material.side, THREE.FrontSide, m.name);
    assert.ok('TB_NO_POINT_LIGHTS' in m.material.defines, m.name);
    assert.ok(m.material.isMeshStandardMaterial, m.name);
    const { index, attributes } = m.geometry;
    assert.ok(index.array instanceof Uint16Array && index.count % 2 === 0, `${m.name}: WebGPU takes an index in groups of four bytes`);
    for (const a of [index, ...Object.values(attributes)]) assert.equal(a.array.byteLength, a.array.buffer.byteLength, `${m.name}: a buffer is part of a larger one`);
  }
  const liquid = own.find((m) => /:fluid-/.test(m.name)), source = liquid.material;
  // Clear, wet and glossy.
  assert.ok(source.isMeshPhysicalMaterial && source.roughness >= 0.06 && source.roughness <= 0.1 && source.clearcoat > 0 && !source.transparent);
  // The GLSL finds each place that it changes in the shader of three.js.
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
  source.onBeforeCompile(shader, null);
  for (const part of ['tbRuby = uRuby * exp( - uSigma * tbWay )', 'reflectedLight.directDiffuse += directLight.color * tbRuby', 'diffuseColor.rgb *= uCore + tbRuby', 'roughnessFactor +=']) assert.ok(shader.fragmentShader.includes(part), `the shader has no "${part}"`);
  assert.ok(shader.vertexShader.includes('vFluid = fluid;'));
  // A thin layer lets red through and a thick one is dark: exp(-thickness * sigma).
  const { uSigma, uCore, uRuby } = source.userData.tsl, tone = (d) => ['x', 'y', 'z'].map((k, i) => uCore.value.toArray()[i] + uRuby.value.toArray()[i] * Math.exp(-d * uSigma.value[k]));
  const [thin, thick] = [tone(0.0005), tone(0.02)];
  assert.ok(thin[0] > 5 * thick[0] && thin[0] > 6 * thin[1] && thick[0] < 0.08, `thin ${thin.map((x) => x.toFixed(3))}, thick ${thick.map((x) => x.toFixed(3))}`);
  bridge.upgradeObject(stage.group);
  // A plain material has no shader to translate: three.js draws it on WebGPU as it is. The liquid has one.
  for (const m of own) assert.ok(!m.material.userData.tslFallback && (m.material.isNodeMaterial || m.material.onBeforeCompile === THREE.Material.prototype.onBeforeCompile), `${m.name} falls back`);
  assert.ok(liquid.material.isMeshPhysicalNodeMaterial && liquid.material.colorNode && liquid.material.roughnessNode);
  assert.equal(liquid.material.userData.tsl.uSigma, source.userData.tsl.uSigma, 'both shaders read the same numbers');
  stage.dispose();
  bridge.dispose();
  return `${own.length} meshes`;
});

await check('engine: what came before has no more two-sided materials, lamps or raw shaders in the new files', () => {
  const code = readFileSync(join(ROOT, 'src/builders/bloodFluidCache.ts'), 'utf8');
  for (const bad of ['DoubleSide', 'PointLight(', 'RawShaderMaterial', 'toNonIndexed', '.subarray(']) assert.ok(!code.includes(bad), `bloodFluidCache.ts has ${bad}`);
});

const dist = join(ROOT, 'dist');
await check('dist: the caches are listed for offline use and are not part of the start', () => {
  if (!existsSync(join(dist, 'offline-manifest.json'))) return 'left out: there is no dist/ (npm run build)';
  const { desktopAssets, mobileAssets } = JSON.parse(readFileSync(join(dist, 'offline-manifest.json'), 'utf8'));
  for (const rite of RITES) for (const list of [desktopAssets, mobileAssets]) assert.ok(list.includes(`models/fluid/korbanos_${rite}_flip.bin`), rite);
  const html = readFileSync(join(dist, 'index.html'), 'utf8'), start = [...html.matchAll(/(?:src|href)="[./]*(assets\/[^"]+\.js)"/g)].map((m) => m[1]);
  let bytes = 0;
  for (const name of new Set(start)) { const code = readFileSync(join(dist, name)); bytes += zlib.gzipSync(code, { level: 9 }).length; assert.ok(!code.includes('MKFLIP01'), `${name} has the reader of the caches`); }
  assert.ok(start.length > 0 && bytes <= 665_000, `the start is ${bytes} bytes`);
  assert.ok(readdirSync(join(dist, 'assets')).some((name) => name.endsWith('.js') && readFileSync(join(dist, 'assets', name), 'utf8').includes('MKFLIP01')), 'no chunk has the reader');
  return `start ${bytes} bytes in ${new Set(start).size} scripts`;
});

await vite.close();
for (const { size, code, text } of await Promise.all(others)) {
  const [, right, wrong] = /(\d+) passed, (\d+) failed\s*$/.exec(text) ?? [0, 0, 1];
  console.log(`--- an amah of ${size} m\n${text.replace(/\n+\d+ passed, \d+ failed\s*$/, '')}`);
  passed += Number(right);
  // A process that breaks off, or that has nothing to measure, is a failure too.
  failed += Math.max(Number(wrong), code || !Number(right) ? 1 : 0);
}

// ---------------------------------------------------------------------------
// Browser
// ---------------------------------------------------------------------------

async function playwright() {
  try { return await import('playwright'); } catch { /* it is not a dependency of the app */ }
  for (const file of [process.env.PLAYWRIGHT_MODULE, join(homedir(), '.local/share/mise/installs/npm-playwright/latest/node_modules/playwright/index.mjs')]) {
    if (file && existsSync(file)) return import(pathToFileURL(await realpath(file)).href);
  }
  throw new Error('Playwright is needed: install it, name it in PLAYWRIGHT_MODULE, or use --skip-browser');
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'];
const GPU = ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--enable-unsafe-webgpu', '--use-angle=vulkan', '--disable-gpu-watchdog', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--disable-gpu-sandbox'];

/**
 * Each view: a rite, its stage, the mesh of the liquid, a moment of the stage, and where the eye stands from the middle of the blood (metres). `corner` is
 * the side of the altar on which it is, as [east, south]. The throw of the north-east corner leaves the bowl 0.63 s before the moment 0 and comes back every 2.6 s.
 */
const THROW = { rite: 'korban_olah', stage: 'olah_2_zerikah', mesh: /:fluid-zerikah$/, corner: [1, -1] };
/** The finger lets go of the blood at 1.13 s. */
const FLICK = { rite: 'korban_chatas_pnimis', stage: 'pnimis_2_heichal', mesh: /:fluid-hazaah$/, corner: [0, 0] };
const VIEWS = {
  launch: { ...THROW, eye: [0.7, 0.45, 0.35], fov: 60, time: 2.15 },
  sheet: { ...THROW, eye: [-0.15, 0.35, -0.85], fov: 50, time: 2.3 },
  splash: { ...THROW, eye: [0.95, 0.35, -1.0], fov: 46, time: 0.1 },
  rivulets: { ...THROW, eye: [0.95, 0.15, -0.9], fov: 46, time: 1.1 },
  pour: { rite: 'korban_bechor_maaser', stage: 'bechor_2_pouring_eating', mesh: /:fluid-shefichah$/, corner: [-1, 1], eye: [-0.55, 0.25, 0.75], fov: 46, time: 0.4 },
  finger: { ...FLICK, eye: [0.07, 0.2, -0.3], fov: 46, time: 1.155 },
  flick: { ...FLICK, eye: [0.12, 0.1, 0.5], fov: 44, time: 1.45 },
};
/** In the page: the liquid of a view that is drawn now, on its corner of the altar. */
const finder = () => {
  window.__liquid = ({ corner }, pattern) => {
    const wanted = new RegExp(pattern), found = [], shown = (o) => !o || (o.visible && shown(o.parent));
    window.__TEMPLE_APP__.debugProfileScene().scene.traverse((o) => { if (o.isMesh && wanted.test(o.name) && Number.isFinite(o.geometry.drawRange.count) && shown(o)) found.push(o); });
    const side = (m) => { m.updateWorldMatrix(true, false); const p = m.position.clone().fromBufferAttribute(m.geometry.attributes.position, 0).applyMatrix4(m.matrixWorld); return p.x * corner[0] + p.z * corner[1]; };
    return found.sort((a, b) => side(b) - side(a))[0] ?? null;
  };
};

/** Draws one view with and without the liquid. It returns the picture, how many points the liquid changes, and their mean colour. */
async function frame(page, v) {
  const draw = (shown) => page.evaluate(async ({ v, pattern, shown }) => {
    const app = window.__TEMPLE_APP__, { renderer } = app.debugProfileScene(), mesh = window.__hidden ?? window.__liquid(v, pattern);
    mesh.updateWorldMatrix(true, false);
    const box = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]], p = mesh.position.clone(), { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) { p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).toArray().forEach((x, k) => { box[0][k] = Math.min(box[0][k], x); box[1][k] = Math.max(box[1][k], x); }); }
    const at = [0, 1, 2].map((k) => (box[0][k] + box[1][k]) / 2);
    app.setCamera(at.map((x, k) => x + v.eye[k]), at, v.fov);
    // The stage sets `visible` of the mesh at each moment, and on WebGPU the material takes it from its source in each frame. So the mesh itself is held hidden.
    window.__hidden = shown ? null : mesh;
    Object.defineProperty(mesh, 'visible', shown ? { value: true, writable: true, enumerable: true, configurable: true } : { get: () => false, set: () => {}, enumerable: true, configurable: true });
    for (let i = 0; i < 2; i++) { await app.renderFrame(); await renderer.backend?.device?.queue?.onSubmittedWorkDone(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }
  }, { v, pattern: v.mesh.source, shown });
  const compare = (without, png) => page.evaluate(async (two) => {
    const [a, b] = await Promise.all(two.map(async (data) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), canvas = new OffscreenCanvas(image.width, image.height), pen = canvas.getContext('2d');
      pen.drawImage(image, 0, 0);
      return pen.getImageData(0, 0, image.width, image.height).data;
    }));
    const sum = [0, 0, 0];
    let points = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) { points++; for (let k = 0; k < 3; k++) sum[k] += b[i + k]; }
    return { points, color: sum.map((x) => Math.round(x / Math.max(1, points))) };
  }, [without.toString('base64'), png.toString('base64')]);
  // On a machine that is busy a picture can still be the one before it. Then the two are the same, and they are taken again.
  for (let i = 0; ; i++) {
    await draw(false);
    const without = await page.screenshot();
    await draw(true);
    const png = await page.screenshot(), seenAs = await compare(without, png);
    if (seenAs.points || i === 3) return { png, ...seenAs };
  }
}
/** Pictures side by side, with a line of text under each. */
const beside = (page, pictures) => page.evaluate(async (list) => {
  const images = await Promise.all(list.map(async ({ data }) => createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())));
  const canvas = new OffscreenCanvas(images.reduce((n, i) => n + i.width, 0), images[0].height + 30), pen = canvas.getContext('2d');
  pen.fillStyle = '#111'; pen.fillRect(0, 0, canvas.width, canvas.height); pen.fillStyle = '#eee'; pen.font = '18px sans-serif';
  let x = 0;
  images.forEach((image, i) => { pen.drawImage(image, x, 0); pen.fillText(list[i].text, x + 12, image.height + 21); x += image.width; });
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.slice(i, i + 32768));
  return btoa(text);
}, pictures.map(({ png, text }) => ({ data: png.toString('base64'), text }))).then((data) => Buffer.from(data, 'base64'));

if (!args['skip-browser']) {
  assert.ok(existsSync(join(dist, 'index.html')), 'there is no dist/: run npm run build first');
  const server = createHttpServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname === '/auth/me') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, signedIn: false, user: null, authConfigured: false, providers: { password: false, google: false } })); return; }
    if (pathname === '/api/t') { res.writeHead(204).end(); return; }
    const file = resolve(dist, `.${pathname === '/' ? '/index.html' : decodeURIComponent(pathname)}`);
    if (!file.startsWith(dist + sep) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { chromium } = await playwright();
  const folder = args['capture-dir'] ? resolve(ROOT, args['capture-dir']) : null;
  if (folder) mkdirSync(folder, { recursive: true });

  /** Opens the app, draws each view, and tells what was drawn and what went wrong. */
  const visit = async (gpu, views, size, finish) => {
    const browser = await chromium.launch({ args: gpu ? GPU : GL, executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
    const [errors, asked] = [[], []];
    try {
      const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1, serviceWorkers: 'block' });
      page.setDefaultTimeout(240_000);
      page.on('pageerror', (e) => errors.push(`page: ${e.message}`));
      page.on('console', (m) => { if (m.type() === 'error' || /WGSL|GPUValidation|\[Invalid|uncaptured|Shader Error|INVALID_OPERATION/i.test(m.text())) errors.push(`console: ${m.text().slice(0, 600)}`); });
      page.on('request', (r) => { if (/\/models\/fluid\//.test(r.url())) asked.push(new URL(r.url()).pathname); });
      await page.addInitScript(finder);
      await page.addInitScript(() => {
        const list = (window.__gpuErrors = []);
        if (typeof GPUAdapter === 'undefined') return;
        const { requestDevice } = GPUAdapter.prototype;
        GPUAdapter.prototype.requestDevice = async function (...rest) { const device = await requestDevice.apply(this, rest); device.addEventListener('uncapturederror', ({ error }) => list.push(error.message)); return device; };
      });
      await page.goto(`http://127.0.0.1:${server.address().port}/?${gpu ? 'renderer=webgpu&force_sw_webgpu=1&' : ''}era=bayis_shlishi&realism=realistic&quality=high&hud=hidden&deterministic=1&autoplay=0&lang=en`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
      const backend = await page.evaluate(async () => { const app = window.__TEMPLE_APP__; await app.ready; app.setLighting('midday'); return (await app.getGpuReport()).activeBackend; });
      assert.deepEqual(asked, [], 'the caches are asked for at the start');
      const shots = {};
      for (const [name, v] of Object.entries(views)) {
        const about = await page.evaluate(async ({ v, pattern, stage }) => {
          const app = window.__TEMPLE_APP__;
          // A seek goes back to the film and closes the rite, so the time is set before the rite is opened.
          app.seek(v.time);
          await app.startSequence(v.rite, stage);
          const end = performance.now() + 60_000;
          const { camera } = app.debugProfileScene(), { x, y, z } = camera.position;
          // Each new camera lets the rite run on by one step of no length.
          while (!window.__liquid(v, pattern)) { app.setCamera([x, y, z], [x, y, z - 1], 50); await new Promise((r) => setTimeout(r, 60)); if (performance.now() > end) return null; }
          const mesh = window.__liquid(v, pattern);
          return { material: mesh.material.name, node: Boolean(mesh.material.isNodeMaterial), fallback: Boolean(mesh.material.userData.tslFallback) };
        }, { v, pattern: v.mesh.source, stage: getSequenceForEra(v.rite, 'bayis_shlishi').stages.findIndex((s) => s.id === v.stage) });
        assert.ok(about, `${name}: the liquid did not come`);
        shots[name] = { ...about, ...(await frame(page, v)) };
      }
      await finish?.(page, shots);
      errors.push(...(await page.evaluate(() => window.__gpuErrors)));
      return { backend, errors, asked, shots };
    } finally { await browser.close(); }
  };

  const size = folder ? { width: 960, height: 600 } : { width: 480, height: 300 };
  const save = (name, png) => { if (folder) writeFileSync(join(folder, name), png); };
  const red = ({ points, color: [r, g, b] }, name) => { assert.ok(points > (size.width * size.height) / 400, `${name}: the liquid changes only ${points} points`); assert.ok(r > 1.6 * g && r > 1.6 * b, `${name}: the blood is ${r} ${g} ${b}`); };
  let gl = null;
  await check('browser: WebGL2: the launch, the sheet, the splash, the rivulets, the pour, the finger and the flick are drawn as blood, without an error', async () => {
    const { backend, errors, asked, shots } = await visit(false, VIEWS, size, async (page, all) => {
      if (folder) save('01-zerikah-midflight-sheet.png', await beside(page, [{ png: all.launch.png, text: 'Zerikah: the sheet hangs on the rim of the bowl while it pours (WebGL2)' }, { png: all.sheet.png, text: 'Zerikah: the sheet on its way to the edge of the altar (WebGL2)' }]));
      save('02-zerikah-corner-impact-splash.png', all.splash.png);
      save('03-zerikah-wall-rivulets.png', all.rivulets.png);
      if (folder) save('04-shefichah-pour-and-hazaah-flick.png', await beside(page, [{ png: all.pour.png, text: 'Shefichah on the wall above the Yesod (WebGL2)' }, { png: all.finger.png, text: 'Hazaah: the blood leaves the tip of the forefinger (WebGL2)' }, { png: all.flick.png, text: 'Hazaah: the thread is pinched into drops (WebGL2)' }]));
    });
    gl = shots;
    assert.match(String(backend), /webgl/i);
    assert.deepEqual(errors, []);
    assert.deepEqual([...asked].sort(), RITES.map((rite) => `/models/fluid/korbanos_${rite}_flip.bin`).sort());
    for (const [name, shot] of Object.entries(shots)) red(shot, name);
    return Object.entries(shots).map(([name, { points, color }]) => `${name} ${points} points of ${color.join(' ')}`).join(', ');
  });
  await check('browser: WebGPU: the same blood through TSL, with no fallback and no complaint of Dawn', async () => {
    const wanted = { splash: VIEWS.splash, pour: VIEWS.pour };
    const { backend, errors, shots } = await visit(true, wanted, size, async (page, all) => {
      if (folder && gl) save('05-webgpu-parity-check.png', await beside(page, [{ png: gl.splash.png, text: 'WebGL2 (GLSL)' }, { png: all.splash.png, text: 'WebGPU (TSL)' }]));
    });
    assert.equal(backend, 'webgpu');
    assert.deepEqual(errors, []);
    for (const [name, shot] of Object.entries(shots)) {
      assert.ok(shot.node && !shot.fallback, `${name}: ${shot.material}`);
      red(shot, name);
      if (gl) {
        const away = Math.max(...shot.color.map((x, k) => Math.abs(x - gl[name].color[k])));
        assert.ok(away <= 30, `${name}: WebGL2 ${gl[name].color.join(' ')}, WebGPU ${shot.color.join(' ')}`);
        assert.ok(Math.abs(shot.points - gl[name].points) < 0.25 * gl[name].points, `${name}: ${gl[name].points} and ${shot.points} points`);
      }
    }
    return Object.entries(shots).map(([name, { points, color }]) => `${name} ${points} points of ${color.join(' ')}${gl ? ` (WebGL2 ${gl[name].color.join(' ')})` : ''}`).join(', ');
  });
  await new Promise((r) => server.close(r));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
