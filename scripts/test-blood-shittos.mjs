#!/usr/bin/env node
/**
 * Every reading of Bayis Shlishi in Blood WASM: the generated source, the plan of each preset, the masonry of each flag,
 * its agreement with the TypeScript specs and with kedushahZones.ts, and the live scene in a browser.
 *
 * Usage (after `npm run build:blood` and `npm run build`):
 *   node scripts/test-blood-shittos.mjs [--no-browser] [--dist dist] [--screenshots <folder>]
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { mkdir, realpath } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { homedir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { flattenSpec } from './sync-blood-specs.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const { values: args } = parseArgs({ options: {
  'no-browser': { type: 'boolean' }, dist: { type: 'string', default: 'dist' }, screenshots: { type: 'string' },
} });
const pass = (message) => console.log(`  PASS  ${message}`);

// The first digest is from the original binary. Only detailed plans with the
// Ezras Nashim flag (mask & 1) changed for the galleries, square portal and coping.
const V1_DIGEST = 'd0a17eed35a2173183938d79e49004dc1bac632eda9e1e44a0ea0b28f4295fd1';
const DETAILED_DIGEST = '5b82ebda15fcdc4ac242a40d3d95c7f80919af42d909cf6be426b8732759d057';

// ---------------------------------------------------------------------------
// Without a browser
// ---------------------------------------------------------------------------

/** What the kernel writes for a mask: positions, normals and buckets, copied out of its memory. */
function buildRaw(kernel, flags, amah = 1) {
  const lent = [];
  const alloc = (bytes) => { const at = kernel.blood_alloc(bytes, 16) >>> 0; lent.push([at, bytes]); return at; };
  try {
    const counts = alloc(8);
    assert.equal(kernel.blood_build_bayis_shlishi_counts(flags, counts, 2), 6);
    const [vertices, indices] = new Uint32Array(kernel.memory.buffer, counts, 2).slice();
    const sizes = [vertices * 12, vertices * 12, vertices * 8, indices * 4, 96];
    const [position, normal, uv, index, meta] = sizes.map(alloc);
    assert.equal(kernel.blood_build_bayis_shlishi(flags, amah, position, vertices * 3, normal, vertices * 3, uv, vertices * 2, index, indices, meta, 24), vertices);
    const { buffer } = kernel.memory;
    return {
      vertices, triangles: indices / 3,
      position: new Float32Array(buffer, position, vertices * 3).slice(),
      normal: new Float32Array(buffer, normal, vertices * 3).slice(),
      buckets: new Uint32Array(buffer, meta, 24).slice(),
      bytes: [position, normal, uv, index, meta].map((at, i) => new Uint8Array(buffer, at, sizes[i]).slice()),
    };
  } finally {
    for (const [at, bytes] of lent) kernel.blood_free(at, bytes);
  }
}

/** Positions, normals, UVs, indices and buckets of every mask in both ranges. */
function checkFirstAbi(kernel) {
  const v1 = createHash('sha256'), detailed = createHash('sha256');
  for (let flags = 0; flags < 1024; flags++) {
    const { bytes, vertices, triangles } = buildRaw(kernel, flags, 0.48);
    if (flags === 0) assert.deepEqual([vertices, triangles], [36_360, 18_180]);
    const one = createHash('sha256');
    for (const part of bytes) one.update(part);
    (flags < 512 ? v1 : detailed).update(one.digest());
  }
  assert.equal(v1.digest('hex'), V1_DIGEST, 'A frozen ABI v1 mask changed');
  assert.equal(detailed.digest('hex'), DETAILED_DIGEST, 'A detailed mask changed');
  pass('Masks 0 to 511 match ABI v1 (mask 0: 36,360 vertices, 18,180 triangles), masks 512 to 1023 match the detailed House');
}

/** Every corner of every box of a spec, and the size of every shaft, must be in the bucket of its material. */
function checkSpec(name, pieces, { position, buckets }) {
  const key = (x, y, z) => `${Math.round(x * 500)},${Math.round(y * 500)},${Math.round(z * 500)}`;
  const corners = Array.from({ length: 6 }, (_, k) => {
    const [first, count] = buckets.slice(k * 4, k * 4 + 2);
    const at = new Set();
    for (let v = first * 3; v < (first + count) * 3; v += 3) at.add(key(position[v], position[v + 1], position[v + 2]));
    return at;
  });
  /** A 32-bit coordinate can fall on either side of a rounding edge. */
  const has = (bucket, x, y, z) => [-2e-4, 0, 2e-4].some((dx) => [-2e-4, 0, 2e-4].some((dy) => [-2e-4, 0, 2e-4].some((dz) =>
    corners[bucket].has(key(x + dx, y + dy, z + dz)))));
  for (const [kind, x0, x1, y0, y1, z0, z1] of pieces) {
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const wanted = kind < 8
      ? [x0, x1].flatMap((a) => [y0, y1].flatMap((b) => [z0, z1].map((c) => [a, b, c])))
      : [y0, y1].flatMap((y) => [[x1, y, z], [x0, y, z], [x, y, z1], [x, y, z0]]);
    for (const [a, b, c] of wanted) assert.ok(has(kind % 8, a, b, c), `${name}: no corner at ${a}, ${b}, ${c} in bucket ${kind % 8}`);
  }
}

/** Both faces of each wall must cover exactly the same bays, leaving five real openings. */
function checkClerestory({ position, normal, buckets }, heichal, high) {
  for (const side of [-1, 1]) {
    const windows = heichal.windows.filter(({ z }) => Math.sign(z[0]) === side);
    const [sill, head] = windows[0].y;
    const [west, east] = heichal.interior.x;
    const bays = [[west, east, 31, sill], [west, east, head, 50.2]];
    let x = west;
    for (const { x: [left, right] } of windows) {
      bays.push([x, left, sill, head]);
      x = right;
    }
    bays.push([x, east, sill, head]);
    // Collect complete quads in the plane, including the adjoining walls over the partition and entrance.
    const faces = (bucket, z, outward) => {
      const [first, count] = buckets.slice(4 * bucket, 4 * bucket + 2);
      const found = [];
      for (let i = first * 3; i < (first + count) * 3; i += 12) {
        if (position[i + 2] !== side * z || normal[i + 2] !== side * outward) continue;
        const x0 = Math.min(position[i], position[i + 6]), x1 = Math.max(position[i], position[i + 6]);
        const y0 = Math.min(position[i + 1], position[i + 7]), y1 = Math.max(position[i + 1], position[i + 7]);
        if (x1 <= -140 || x0 >= -66 || y1 <= 31 || y0 >= Math.fround(50.2)) continue;
        found.push([x0, x1, y0, y1]);
      }
      return found.sort();
    };
    const expected = (rects) => rects.map((rect) => rect.map(Math.fround)).sort();
    assert.deepEqual(faces(2, 14, 1), [], 'Exterior gold above the Ta’im');
    assert.deepEqual(faces(1, 14, 1), expected([...bays, [-140, west, 31, 50.2], [east, -66, 31, 50.2]]), 'Continuous marble around the openings');
    const lining = high ? [...bays, [-134.3, -114, 30, 49.55]] : bays;
    assert.deepEqual(faces(2, 10, -1), expected(lining), 'Gilding must face into the Heichal and upper Devir');
  }
}

/** Measure the actual front-facing quads in amos. The two triangles of a box face share diagonal 0–2. */
function checkNashim({ position, normal, buckets }, { sidePosts, deck }) {
  const stone = 0, marble = 1, cedar = 5;
  const faces = new Set();
  const supports = [];
  const tops = new Map([10.55, 14.45, 15.25, 14 + 10 / 6].map((y) => [Math.fround(y), []]));
  const westFaces = [];
  const checkOverlap = (plane, rectangles, u0, u1, v0, v1) => {
    for (const [a, b, c, d] of rectangles) {
      assert.ok(u1 <= a || u0 >= b || v1 <= c || v0 >= d,
        `Overlapping faces at ${plane}, spans ${u0}..${u1}, ${v0}..${v1}`);
    }
    rectangles.push([u0, u1, v0, v1]);
  };
  for (const bucket of [stone, marble, cedar]) {
    const [first, count] = buckets.slice(4 * bucket, 4 * bucket + 2);
    for (let i = first * 3; i < (first + count) * 3; i += 12) {
      if (position[i] < 99 || position[i] > 187 || Math.abs(position[i + 2]) > 68) continue;
      const span = (a) => [position[i + a], position[i + a + 6]].sort((u, v) => u - v);
      const [x0, x1] = span(0), [y0, y1] = span(1), [z0, z1] = span(2);
      if (x0 >= 183 && x1 <= 186.6 && y0 < 11 && y1 > 0.07 && z0 < 6 && z1 > -6) {
        assert.fail('The 12 × 11 east portal must stay clear to the flat lintel');
      }
      faces.add([bucket, ...normal.slice(i, i + 3), x0, x1, y0, y1, z0, z1].join());
      if (bucket === marble && normal[i + 1] === 1 && y0 === Math.fround(deck) && x0 >= 125 && x1 <= 161) {
        supports.push([Math.fround((x0 + x1) / 2), Math.fround((z0 + z1) / 2)]);
      }
      // The gate piers and the projecting marble band share the same west-facing plane.
      if (normal[i] === -1 && x0 === Math.fround(99.9)) checkOverlap('x=99.9', westFaces, y0, y1, z0, z1);
      const level = tops.get(y0);
      if (normal[i + 1] === 1 && level) checkOverlap(`y=${y0}`, level, x0, x1, z0, z1);
    }
  }
  const face = (bucket, nx, ny, nz, ...bounds) => {
    const key = [bucket, nx, ny, nz, ...bounds.map(Math.fround)].join();
    assert.ok(faces.has(key), `Ezras Nashim missing face (material, normal, x/y/z spans): ${key}`);
  };
  // Both elevations, including the lintel, must meet the band. No break over the gate.
  for (const [x, direction] of [[183.5, -1], [186, 1]]) {
    face(stone, direction, 0, 0, x, x, 12.1, 14, -6, 6);
    face(stone, direction, 0, 0, x, x, 0, 14, -65, -6);
    face(stone, direction, 0, 0, x, x, 0, 14, 6, 65);
    const at = x + direction * 0.1;
    face(marble, direction, 0, 0, at, at, 14, 14.45, -64.9, 64.9);
  }
  face(cedar, 0, -1, 0, 183.35, 186.15, 11, 11, -7.2, 7.2);
  face(marble, 1, 0, 0, 186.5, 186.5, 12.1, 12.65, -8.3, 8.3);
  face(stone, 1, 0, 0, 185.8, 185.8, 14.45, 15.25, -65.2, 65.2);
  face(marble, 0, 1, 0, 183.6, 185.9, 14 + 10 / 6, 14 + 10 / 6, -65.1, 65.1);
  for (const s of [-1, 1]) {
    const z = (a, b) => s < 0 ? [-b, -a] : [a, b];
    face(marble, 0, 1, 0, 99.9, 186.1, 14.45, 14.45, ...z(64.9, 67.6));
    face(stone, -1, 0, 0, 99.9, 99.9, 4, 24, ...z(11.4, 12.8));
    face(marble, -1, 0, 0, 99.9, 99.9, 14, 14.45, ...z(12.8, 64.9));
    face(marble, 0, 1, 0, 99.9, 102.6, 14.45, 14.45, ...z(12.8, 64.9));
    face(marble, 0, 1, 0, 100.65, 102.6, 14.45, 14.45, ...z(12.5, 12.8));
    face(stone, 0, 0, s, 100, 186, 0, 14, s * 67.5, s * 67.5);
    face(stone, 0, 0, -s, 100, 186, 0, 14, s * 65, s * 65);
    face(cedar, 0, -1, 0, 125, 161, 6.2, 6.2, ...z(61, 65));
    face(cedar, 0, 1, 0, 125, 161, 6.6, 6.6, ...z(61, 65));
    const posts = supports.filter(([, depth]) => Math.sign(depth) === s).sort(([a], [b]) => a - b);
    assert.deepEqual(posts, sidePosts.x.map((x) => [x, Math.fround(s * sidePosts.z)]),
      'The gallery columns must stand on the walking colliders and reach the deck');
    face(marble, 0, 0, -s, 125, 161, 6.6, 8.4, s * 60.95, s * 60.95);
    for (const x of [125, 160.55]) face(marble, 0, 1, 0, x, x + 0.45, 8.4, 8.4, ...z(61.4, 65));
  }
}

/** Compare the jambs and both thicknesses of each folded door with the canonical plan. */
function checkArtzmita(mesh, heichal) {
  const boxes = heichal.doorsArtzmita.map(({ kind, x, y, z, side }) => {
    const outer = Math.max(...z.map(Math.abs));
    const inner = Math.min(...z.map(Math.abs));
    const foot = y[0] + 0.08;
    if (kind === 'mezuzah') return [4, ...x, foot, y[1], side * (inner + 0.02), side * outer];
    // buildArtzmitaDoors leaves 0.02 at the hinge and fold, and 0.012 between leaves.
    // The front stiles are 0.04 behind the raised rails to leave room for the bronze knuckles.
    const back = outer === 5;
    return [2, x[0] + 0.02, x[1] - 0.02, foot, y[1] - 0.08, side * (inner + (back ? 0.012 : 0.04)), side * outer];
  });
  checkSpec('Artzmita', boxes, mesh);
  const { position } = mesh;
  for (let i = 0; i < position.length; i += 3) {
    const x = position[i], y = position[i + 1], z = Math.abs(position[i + 2]);
    if (y <= Math.fround(10.08) || y >= 30) continue;
    assert.ok(!(x >= -72 && x <= -66 && z < 4.75), 'The passage must stay 9.5 amos wide');
    assert.ok(!(x > -72.5 && x < -72 && z > 5.9 && z < 9.6), 'The Tanna Kamma’s inner doors or bare stone remained');
  }
}

async function checkKernel() {
  execFileSync(process.execPath, ['scripts/sync-blood-specs.mjs', '--check'], { cwd: ROOT, stdio: 'pipe' });
  pass('dimensions.blood and shittos_gen.blood match the TypeScript specs');

  const { instance: { exports: kernel }, module } = await WebAssembly.instantiate(readFileSync(join(ROOT, 'public/wasm/mikdash-blood.wasm')));
  assert.deepEqual(WebAssembly.Module.imports(module), [], 'The kernel asks nothing of the page');
  kernel.__wasm_call_ctors?.();
  checkFirstAbi(kernel);

  const vite = await createServer({
    root: ROOT, configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true },
  });
  try {
    const load = (path) => vite.ssrLoadModule(path);
    const { BLOOD_FLAGS, bloodPlan, kedushahFlags, loadBloodRuntime } = await load('/src/engine/bloodWasm.ts');
    const { DEFAULT_SHITTAH } = await load('/src/data/shittahDefaults.ts');
    const { SHITTAH_CONTROLS, SHITTAH_PRESETS } = await load('/src/data/shittos.ts');
    const { kedushahAreas, kedushahZoneAt } = await load('/src/data/kedushahZones.ts');
    const { BASE_AMAH_METERS, toCanonicalAmos } = await load('/src/data/units.ts');
    const { SHITTAH_SPECS, EZRAS_NASHIM_THIRD } = await load('/src/specs/shittos.ts');
    const { RAMCHAL_334_SPEC } = await load('/src/specs/ramchalMasterPlan.ts');
    const { LISHKOS_RAMCHAL, HEICHAL } = await load('/src/data/dimensions.ts');
    const T = await load('three');
    const base = BLOOD_FLAGS.omitAltar | BLOOD_FLAGS.detailedMasonry;

    const rebbe = bloodPlan(SHITTAH_PRESETS.find(({ id }) => id === 'rambam_rebbe').options);
    assert.equal(rebbe, 843);
    checkNashim(buildRaw(kernel, rebbe), EZRAS_NASHIM_THIRD);
    pass('Ezras Nashim: continuous coping without corner overlaps, square east gate, closed side walls and unbroken galleries');

    const folding = BLOOD_FLAGS.heichalDoorsRabbiYehudah;
    assert.equal(folding, 524288);
    assert.equal(bloodPlan({ ...DEFAULT_SHITTAH, heichalDoors: 'tanna_kamma' }), base);
    assert.equal(bloodPlan({ ...DEFAULT_SHITTAH, heichalDoors: 'rabbi_yehudah' }), base | folding);
    for (const flags of [512, 520, 523, base | folding, base | folding | BLOOD_FLAGS.devirCeiling40]) {
      const mesh = buildRaw(kernel, flags);
      checkClerestory(mesh, HEICHAL, flags & BLOOD_FLAGS.devirCeiling40);
      if (flags & folding) checkArtzmita(mesh, HEICHAL);
    }
    pass('Marble exterior and gold interior around all ten windows, four posts and eight folded half-leaves within the jambs');

    // 1. The kernel builds what the specs say, piece by piece, from the specs themselves and not from the generated file.
    const flat = (spec) => flattenSpec(spec, toCanonicalAmos, BASE_AMAH_METERS);
    const boxes = LISHKOS_RAMCHAL.flatMap(({ lower, upper, pillars, lane }) =>
      [[0, lower], [0, upper], [3, lane], ...pillars.map((b) => [1, b])].map(([k, { x, y, z }]) => [k, ...x, ...y, ...z]));
    for (const [name, flags, pieces] of [
      ['devir_40', BLOOD_FLAGS.devirCeiling40, flat(SHITTAH_SPECS.devir_40)],
      ['ritzpah_on_columns', BLOOD_FLAGS.ritzpahOnColumns, flat(SHITTAH_SPECS.ritzpah_on_columns)],
      ['ramchal_master_plan_334', BLOOD_FLAGS.masterRamchal, flat(RAMCHAL_334_SPEC)],
      ['lishkos_ramchal', BLOOD_FLAGS.lishkosRamchal, boxes],
    ]) {
      checkSpec(name, pieces, buildRaw(kernel, base | flags));
      pass(`${name}: all ${pieces.length} boxes and shafts stand where the spec puts them, in the right material`);
    }

    // 2. Every preset and every flag, through the bridge that the app uses.
    const runtime = await loadBloodRuntime(kernel);
    const material = (name, tileMeters = [1, 1]) => Object.assign(new T.MeshStandardMaterial({ name }), { userData: { tileMeters } });
    const library = Object.fromEntries(['jerusalemLimestone', 'avneiShish', 'pureGold', 'courtyardPavement', 'corinthianBronze', 'lebanonCedar',
      'goldCheruvimRelief', 'marbleWaveWall'].map((name) => [name, material(name)]));
    const names = Object.keys(BLOOD_FLAGS);
    const build = (label, flags) => {
      const on = Object.fromEntries(names.map((name) => [name, (flags & BLOOD_FLAGS[name]) !== 0]));
      const { group, stats, dispose } = runtime.buildBayisShlishi(library, { ...on, amahMeters: 0.48 });
      assert.equal(stats.flags, flags, label);
      assert.ok(stats.triangles > 0 && group.children.length === stats.meshes, `${label}: an empty plan`);
      let freed = 0;
      for (const { geometry, name } of group.children) {
        geometry.addEventListener('dispose', () => { freed++; });
        for (const attribute of [...Object.values(geometry.attributes), geometry.index]) {
          assert.ok(attribute.array.every(Number.isFinite), `${label}: ${name} has a number that is not finite`);
          assert.equal(attribute.array.buffer.byteLength, attribute.array.byteLength, `${label}: ${name} holds more memory than it uses`);
        }
        const { normal } = geometry.attributes;
        for (let i = 0; i < normal.count; i++) {
          const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
          assert.ok(Math.abs(length - 1) < 1e-5, `${label}: a normal of ${length} in ${name}`);
        }
      }
      const { meshes, triangles } = stats;
      const plates = group.children.filter((mesh) => mesh.isInstancedMesh);
      assert.equal(plates.length, flags & BLOOD_FLAGS.kolehOrevPlates ? 2 : 0, `${label}: the plates of the roof`);
      const holder = new T.Group().add(group);
      dispose();
      assert.deepEqual([freed, holder.children.length], [meshes, 0], `${label}: dispose() must free every geometry and leave the scene`);
      return { triangles, meshes };
    };

    assert.equal(SHITTAH_PRESETS.length, 15);
    let places = 0;
    for (const { id, options } of SHITTAH_PRESETS) {
      const flags = bloodPlan(options);
      assert.notEqual(flags, null, `${id} has no plan`);
      const { triangles } = build(id, flags);
      const bits = kedushahFlags(options);
      const areas = kedushahAreas('bayis_shlishi', options);
      const edges = (axis) => [...new Set([0, ...areas.flatMap((area) => [area[`${axis}0`], area[`${axis}1`]]).filter(Number.isFinite).flatMap((p) => [p - 1e-6, p, p + 1e-6])])];
      const zs = edges('z');
      const agree = (x, z) => {
        const expected = kedushahZoneAt('bayis_shlishi', x, z, options).level;
        assert.equal(runtime.kedushahLevel('bayis_shlishi', x, z, bits), expected, `${id}: the level of kedushah at ${x}, ${z}`);
        places++;
      };
      for (const x of edges('x')) for (const z of zs) agree(x, z);
      for (let x = -270; x <= 270; x += 9) for (let z = -270; z <= 270; z += 9) agree(x, z);
      const on = names.filter((name) => flags & BLOOD_FLAGS[name] && !(base & BLOOD_FLAGS[name]));
      pass(`${id.padEnd(24)} flags ${String(flags).padStart(6)}  ${triangles.toLocaleString('en').padStart(7)} triangles  ${on.join(', ') || 'the default plan'}`);
    }
    pass(`The level of kedushah agrees with kedushahZones.ts at ${places.toLocaleString('en')} places over the 15 presets`);

    const house = build('the default plan', base);
    for (const name of names.filter((flag) => BLOOD_FLAGS[flag] > 512)) {
      const { triangles } = build(name, base | BLOOD_FLAGS[name]);
      assert.notEqual(triangles, house.triangles, `${name} changes nothing`);
      pass(`${name.padEnd(20)} ${String(BLOOD_FLAGS[name]).padStart(6)}  ${triangles.toLocaleString('en').padStart(7)} triangles`);
    }

    // 3. Every choice that the panel of the Shittos offers has a plan, on its own and within each preset. The choices that
    //    change the plan have one in every combination, and each of those plans builds. An unknown choice has none.
    const starts = [DEFAULT_SHITTAH, ...SHITTAH_PRESETS.map(({ options }) => ({ ...DEFAULT_SHITTAH, ...options }))];
    const choices = {};
    let asked = 0;
    for (const { key, values } of SHITTAH_CONTROLS) {
      for (const options of starts) {
        const masks = values.map((value) => bloodPlan({ ...options, [key]: value }));
        assert.ok(!masks.includes(null), `${key} has a choice without a plan`);
        if (new Set(masks).size > 1) choices[key] = values;
        asked += masks.length;
      }
    }
    assert.deepEqual(Object.keys(choices).sort(), ['devirCeiling', 'evenHashtiyah', 'ezrasNashim', 'gateEilim', 'heichalDoors', 'keveshDirection', 'kolehOrev', 'lishkosHakodesh', 'masterLayout',
      'nikanorStepsCurve', 'outerCourt', 'ritzpah', 'shlishiUlamPortalWidth', 'soregMaterial', 'westernBuilding'], 'The choices that change the plan');
    pass(`${SHITTAH_CONTROLS.length} choices of the panel, over the default and each preset: ${asked.toLocaleString('en')} masks, and none is null`);
    let every = [DEFAULT_SHITTAH];
    for (const [name, values] of Object.entries(choices)) every = every.flatMap((options) => values.map((value) => ({ ...options, [name]: value })));
    const plans = new Set(every.map((options) => bloodPlan(options)));
    assert.ok(!plans.has(null), 'A known combination of readings has no plan');
    const outer = BLOOD_FLAGS.openYard | BLOOD_FLAGS.ritzpahOnColumns | BLOOD_FLAGS.gateEilim60 | BLOOD_FLAGS.soregChel | BLOOD_FLAGS.soregCedar;
    for (const flags of plans) {
      assert.ok(!(flags & BLOOD_FLAGS.masterRamchal && flags & outer), `${flags}: the plan of Mishkanei Elyon has its own Outer Court`);
      assert.ok(!(flags & BLOOD_FLAGS.soregCedar) || flags & BLOOD_FLAGS.soregChel, `${flags}: slats without a Soreg`);
      assert.ok(!(flags & BLOOD_FLAGS.straightNikanorSteps) || flags & BLOOD_FLAGS.ezrasNashimThird, `${flags}: steps without a court`);
      const counts = kernel.blood_alloc(8, 4);
      assert.equal(kernel.blood_build_bayis_shlishi_counts(flags, counts, 2), 6);
      kernel.blood_free(counts, 8);
    }
    for (const name of Object.keys(choices)) assert.equal(bloodPlan({ ...DEFAULT_SHITTAH, [name]: 'none of the known' }), null, `An unknown ${name} must leave the standard House`);
    pass(`${every.length.toLocaleString('en')} combinations of readings give ${plans.size.toLocaleString('en')} plans, and none is null`);
    runtime.dispose();
    for (const mat of Object.values(library)) mat.dispose();
  } finally {
    await vite.close();
  }
}

// ---------------------------------------------------------------------------
// In a browser
// ---------------------------------------------------------------------------

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm',
};

/**
 * What the viewer switches through. `takes` are the areas of shittahVisuals.ts that the kernel takes over, so nothing in
 * them may be in view. `from` and `to` are the camera in amos.
 */
const DOOR_VIEW = { from: [-83, 17, -4], to: [-70, 19, 2], fov: 78 };
const VIEWS = [
  { name: 'default', set: {}, from: [330, 260, 300], to: [-40, 10, 0] },
  { name: 'south-taim', set: {}, from: [-101, 46, 80], to: [-101, 36, 14] },
  { name: 'heichal-tanna-kamma', ...DOOR_VIEW, set: { heichalDoors: 'tanna_kamma' }, takes: ['heichal-doors-tanna-kamma'] },
  { name: 'heichal-rabbi-yehudah', ...DOOR_VIEW, set: { heichalDoors: 'rabbi_yehudah' }, takes: ['heichal-doors-rabbi-yehudah'] },
  { name: 'ramchal', preset: 'ramchal_mishkanei_elyon', takes: ['ramchal_master_plan_334', 'lishkos_ramchal_compact'], from: [300, 250, 260], to: [-10, 10, 0] },
  { name: 'ramchal-gate', preset: 'ramchal_mishkanei_elyon', takes: ['ramchal_master_plan_334'], from: [230, 24, 34], to: [130, 26, 0] },
  { name: 'devir-40', set: { devirCeiling: 'amos_40' }, takes: ['devir_40'], from: [-115, 15, 6], to: [-133, 40, -6], fov: 75 },
  { name: 'devir-40-outside', set: { devirCeiling: 'amos_40' }, takes: ['devir_40'], from: [-190, 70, 110], to: [-115, 35, 0] },
  { name: 'nashim-convex', set: { ezrasNashim: 'included' }, takes: ['ezras_nashim_third', 'ezras_nashim_steps_convex'], from: [165, 26, 34], to: [102, 4, 0] },
  { name: 'nashim-east', preset: 'rambam_rebbe', takes: ['ezras_nashim_third'], from: [197, 13.95, 9], to: [185, 14.1, 0], fov: 56 },
  { name: 'nashim-galleries', preset: 'rambam_rebbe', takes: ['ezras_nashim_third'], from: [73, 118, 0], to: [144, 5, 0], fov: 53 },
  { name: 'nashim-straight', set: { ezrasNashim: 'included', nikanorStepsCurve: 'tiferes_full_width' }, takes: ['ezras_nashim_third', 'ezras_nashim_steps_convex', 'ezras_nashim_steps_full_width'], from: [165, 26, 34], to: [102, 4, 0] },
  { name: 'soreg-limestone', set: { outerCourt: 'soreg_chel' }, takes: ['soreg_chel'], from: [140, 5, 24], to: [120, 1, 16] },
  { name: 'soreg-cedar', set: { outerCourt: 'soreg_chel', soregMaterial: 'wooden_slats' }, takes: ['soreg_chel'], from: [140, 5, 24], to: [120, 1, 16] },
  { name: 'ritzpah-on-columns', set: { ritzpah: 'on_columns' }, takes: ['ritzpah_on_columns'], from: [165, 16, 60], to: [210, 9, 90] },
  { name: 'roof-plates', set: { kolehOrev: 'rashi_plates' }, takes: [], from: [-20, 128, 70], to: [-70, 110, 0] },
];

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    for (const path of [process.env.PLAYWRIGHT_MODULE, join(homedir(), '.local/share/mise/installs/npm-playwright/latest/node_modules/playwright/index.mjs')]) {
      if (path && existsSync(path)) return import(pathToFileURL(await realpath(path)).href);
    }
    throw new Error('Playwright is missing. Run: npm install --no-save playwright && npx playwright install chromium', { cause: error });
  }
}

/** Runs in the page: what is in the scene now. */
function readScene(takes) {
  const { scene, renderer } = window.__TEMPLE_APP__.debugProfileScene();
  const inView = (object) => { for (let at = object; at; at = at.parent) if (!at.visible) return false; return true; };
  const blood = scene.getObjectByName('blood-bayis-shlishi-arch');
  /** Every geometry of the kernel that the scene has shown, and whether it was freed. */
  const shown = window.bloodGeometries ??= new Map();
  for (const { geometry, name } of blood?.children ?? []) {
    if (shown.has(geometry)) continue;
    shown.set(geometry, name);
    geometry.addEventListener('dispose', () => shown.set(geometry, null));
  }
  const lights = [];
  scene.traverse((part) => { if (part.isLight && inView(part)) lights.push(part.uuid); });
  /** The trim of the Ramchal plan is a group without a name, and stays. */
  const left = takes.flatMap((name) => {
    const area = scene.getObjectByName(name);
    if (!area?.children.length) return [`${name} is not in the scene`];
    return area.children.filter((part) => inView(part) && (part.isMesh || part.name)).map((part) => `${name}/${part.name}`);
  });
  return {
    left, lights: lights.length, shown: shown.size, held: [...shown.values()].filter(Boolean), geometries: renderer.info.memory.geometries,
    blood: blood && { meshes: blood.children.length, inView: inView(blood), names: blood.children.map(({ name }) => name) },
    chip: document.querySelector('.hud-blood')?.textContent ?? null,
  };
}

/** Runs in the page: whether each part of the House and of the readings is in view, at any depth. */
function readParts() {
  const { scene } = window.__TEMPLE_APP__.debugProfileScene();
  const seen = {};
  for (const root of [scene.getObjectByName('temple-architecture'), scene.getObjectByName('devir_40').parent]) {
    root.traverse((part) => { seen[part.uuid] = [`${part.parent.name}/${part.name}`, part.visible]; });
  }
  return seen;
}

async function checkBrowser() {
  const dist = resolve(ROOT, args.dist);
  if (!existsSync(join(dist, 'index.html'))) throw new Error(`${dist} has no index.html. Run "npm run build" first.`);
  assert.deepEqual(readFileSync(join(dist, 'wasm/mikdash-blood.wasm')), readFileSync(join(ROOT, 'public/wasm/mikdash-blood.wasm')), 'dist has another kernel. Run "npm run build" again.');
  const server = createHttpServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    if (pathname === '/auth/me') {
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ ok: true, signedIn: false, user: null, authConfigured: false, providers: { password: false, google: false } }));
      return;
    }
    if (pathname === '/api/t') {
      response.writeHead(204, { 'Cache-Control': 'no-store' }).end();
      return;
    }
    const file = resolve(dist, `.${pathname === '/' ? '/index.html' : decodeURIComponent(pathname)}`);
    if (!file.startsWith(dist + sep) || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(response);
  });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  const { chromium } = await loadPlaywright();
  if (args.screenshots) await mkdir(args.screenshots, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  const problems = [];
  try {
    const context = await browser.newContext({
      // Chromium draws without a graphics card here, so the window is small when nobody looks. It keeps its size
      // through the test: a larger window draws finer versions of the standard model, and those count as well.
      viewport: args.screenshots ? { width: 960, height: 540 } : { width: 480, height: 270 }, serviceWorkers: 'block',
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
    });
    await context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
    const page = await context.newPage();
    page.setDefaultTimeout(120_000);
    page.on('console', (message) => {
      if (message.type() === 'error' || /Blood/.test(message.text())) problems.push(`console ${message.type()}: ${message.text()}`);
    });
    page.on('response', (response) => {
      if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${response.url()}`);
    });
    page.on('pageerror', (error) => problems.push(`page error: ${error.stack ?? error.message}`));
    // Keep the test server deterministic without analytics traffic.
    await page.goto(`http://127.0.0.1:${server.address().port}/?blood=1&test=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
    await page.evaluate(() => window.__TEMPLE_APP__.ready);
    await page.waitForFunction(() => /\d/.test(document.querySelector('.hud-blood')?.textContent ?? ''));

    // Out of the way of the pictures: the welcome screen, the panels and the evening.
    await page.addStyleTag({ content: 'body > :not(#app), #app > :not(canvas) { opacity: 0 !important; }' });
    await page.evaluate(() => {
      const app = window.__TEMPLE_APP__;
      app.setHudMode('hidden');
      app.setLighting('midday');
    });
    const draw = () => page.evaluate(async () => { await window.__TEMPLE_APP__.renderFrame(); });
    const show = async ({ preset, set, from, to, fov = 55 }) => {
      await page.evaluate(async ([presetId, options, eye, at, angle]) => {
        const app = window.__TEMPLE_APP__;
        await app.setShittah(presetId ?? 'rambam_yechezkel');
        if (options && Object.keys(options).length) await app.setShittah(options);
        app.setCamera(eye.map((v) => v * 0.48), at.map((v) => v * 0.48), angle);
      }, [preset, set, from, to, fov]);
      await draw();
    };
    const mode = async (next) => {
      // The settings are built a moment after the scene.
      await page.waitForSelector(`[data-blood="${next}"]`, { state: 'attached' });
      await page.evaluate((wanted) => document.querySelector(`[data-blood="${wanted}"]`).click(), next);
      await page.waitForFunction((wanted) => {
        const chip = document.querySelector('.hud-blood')?.textContent;
        return wanted === 'off' ? chip === undefined : /\d/.test(chip ?? '');
      }, next);
    };
    /** Off, in the default reading: what the scene holds then, and which parts are in view. */
    const rest = async () => {
      await show(VIEWS[0]);
      const state = await page.evaluate(readScene, []);
      assert.ok(!state.blood && state.chip === null, 'Off leaves the masonry of the kernel or its chip behind');
      return { ...state, parts: await page.evaluate(readParts) };
    };

    // The standard model builds each reading when a viewer first asks for it. Ask for all of them, and count after that.
    await mode('off');
    for (const view of VIEWS) {
      await show(view);
      const { left } = await page.evaluate(readScene, view.takes ?? []);
      assert.ok(!view.takes?.length || left.some((part) => part.includes('/')), `${view.name}: the standard model does not show its own version`);
    }
    const before = await rest();
    await mode('full');
    for (const view of VIEWS) {
      await show(view);
      const state = await page.evaluate(readScene, view.takes ?? []);
      assert.ok(state.blood?.inView && state.blood.meshes >= 6, `${view.name}: the masonry of the kernel does not stand (${state.chip})`);
      assert.deepEqual(state.left, [], `${view.name}: parts of the standard model stand in the masonry of the kernel`);
      assert.equal(state.lights, before.lights, `${view.name}: the number of lights changed, so every material would compile anew`);
      assert.equal(state.blood.names.includes('koleh-orev-nail-plates'), view.name === 'roof-plates', `${view.name}: the plates of the roof`);
      if (args.screenshots) await page.screenshot({ path: join(args.screenshots, `${view.name}.png`) });
    }
    // Switch off while the lazy Artzmita group is still selected. Changing the reading
    // first could conceal a failure to restore its children.
    const folding = VIEWS.find(({ set }) => set?.heichalDoors === 'rabbi_yehudah');
    await show(folding);
    await mode('off');
    await draw();
    const restored = await page.evaluate(readScene, folding.takes);
    assert.ok(restored.left.some((part) => part.includes('/')), 'Off must restore the folded doors');
    const after = await rest();
    if (args.screenshots) await page.screenshot({ path: join(args.screenshots, 'off.png') });
    assert.ok(after.shown >= VIEWS.length * 6);
    assert.deepEqual(after.held, [], 'Off does not free every geometry of the kernel');
    assert.equal(after.geometries, before.geometries, 'The readings of Blood leave geometries behind');
    const changed = Object.entries(before.parts).filter(([id, [, visible]]) => after.parts[id]?.[1] !== visible).map(([, [name]]) => name);
    assert.deepEqual(changed, [], 'Parts of the standard model are not in view as they were before Blood');
    assert.equal(Object.keys(after.parts).length, Object.keys(before.parts).length);
    pass(`${VIEWS.length} views in Chromium, then Off: all ${after.shown} geometries of the kernel freed, ${after.geometries} in the scene as before, ${after.lights} lights throughout, ${Object.keys(after.parts).length} parts back in place`);
    assert.deepEqual(problems, [], 'The page reported problems');
    pass('No error in the console or on the page');
  } catch (error) {
    if (problems.length) console.error(problems.slice(0, 12).join('\n'));
    throw error;
  } finally {
    await browser.close();
    server.close();
    server.closeAllConnections();
  }
}

console.log('Blood WASM: every Shittah of Bayis Shlishi');
// Two separate things, so they run side by side.
const results = await Promise.allSettled([checkKernel(), args['no-browser'] ? undefined : checkBrowser()]);
const failures = results.filter(({ status }) => status === 'rejected').map(({ reason }) => reason);
for (const failure of failures) console.error('\nFAIL', failure?.stack ?? failure);
if (!failures.length) console.log('ALL BLOOD SHITTOS PASS');
process.exit(failures.length ? 1 : 0);
