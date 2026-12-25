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

/** The digest of all 1,024 masks of the first ABI, as the kernel built them before it knew any other reading. */
const V1_DIGEST = 'dce5136348fb8eba0a642144d0bb1a2da6608b6a9a07bc1712e19a9eb128f8ea';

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

/** The masks 0 to 1023, vertex for vertex. A change here breaks what the first ABI promised. */
function checkFirstAbi(kernel) {
  const all = createHash('sha256');
  for (let flags = 0; flags < 1024; flags++) {
    const { bytes, vertices, triangles } = buildRaw(kernel, flags, 0.48);
    if (flags === 0) assert.deepEqual([vertices, triangles], [36_360, 18_180]);
    const one = createHash('sha256');
    for (const part of bytes) one.update(part);
    all.update(one.digest());
  }
  assert.equal(all.digest('hex'), V1_DIGEST, 'A mask below 1024 no longer builds what it built before');
  pass('Masks 0 to 1023 are bit-identical to the first ABI (mask 0: 36,360 vertices, 18,180 triangles)');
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
    const { SHITTAH_SPECS } = await load('/src/specs/shittos.ts');
    const { RAMCHAL_334_SPEC } = await load('/src/specs/ramchalMasterPlan.ts');
    const { LISHKOS_RAMCHAL } = await load('/src/data/dimensions.ts');
    const T = await load('three');
    const base = BLOOD_FLAGS.omitAltar | BLOOD_FLAGS.detailedMasonry;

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
    assert.deepEqual(Object.keys(choices).sort(), ['devirCeiling', 'evenHashtiyah', 'ezrasNashim', 'gateEilim', 'keveshDirection', 'kolehOrev', 'lishkosHakodesh', 'masterLayout',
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
const VIEWS = [
  { name: 'default', set: {}, from: [330, 260, 300], to: [-40, 10, 0] },
  { name: 'ramchal', preset: 'ramchal_mishkanei_elyon', takes: ['ramchal_master_plan_334', 'lishkos_ramchal_compact'], from: [300, 250, 260], to: [-10, 10, 0] },
  { name: 'ramchal-gate', preset: 'ramchal_mishkanei_elyon', takes: ['ramchal_master_plan_334'], from: [230, 24, 34], to: [130, 26, 0] },
  { name: 'devir-40', set: { devirCeiling: 'amos_40' }, takes: ['devir_40'], from: [-115, 15, 6], to: [-133, 40, -6], fov: 75 },
  { name: 'devir-40-outside', set: { devirCeiling: 'amos_40' }, takes: ['devir_40'], from: [-190, 70, 110], to: [-115, 35, 0] },
  { name: 'nashim-convex', set: { ezrasNashim: 'included' }, takes: ['ezras_nashim_third', 'ezras_nashim_steps_convex'], from: [165, 26, 34], to: [102, 4, 0] },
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
    page.on('pageerror', (error) => problems.push(`page error: ${error.stack ?? error.message}`));
    await page.goto(`http://127.0.0.1:${server.address().port}/?blood=1`, { waitUntil: 'domcontentloaded' });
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
    await show(VIEWS[0]);
    await mode('off');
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
