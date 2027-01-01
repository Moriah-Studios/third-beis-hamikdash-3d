#!/usr/bin/env node
/**
 * The page opens fast and answers at once, also in the minute after it opens. Visitors saw it stand still for a minute: the vessels,
 * the Kohanim, Har HaBayis, the city, the gold of the Sanctuary and all their shaders came in a few long tasks after the first frame.
 *
 *   pacer    The long builds share the frames: one short turn in each. A click, a key, a touch or the wheel holds them all back.
 *   warm     The shaders of a new part are linked before it is shown, and the page does not wait for the GPU meanwhile.
 *   bake     Outdoors nobody bakes the mirrors of the Sanctuary, at the start or after a change of quality. Inside the House they are baked.
 *   builders A build in steps makes the same scene as the build in one go, vertex by vertex, and no step holds most of the work.
 *   live     The built site in Chromium, in a window of 1280 x 800 at `medium` and on a phone of 390 x 844 at `low`. While the rest loads
 *            somebody keeps opening and closing the settings for 15 seconds. It measures the time to the start, the longest task in those seconds and at any time,
 *            the total blocking time (TBT, over 15 seconds) and the time from a click to the frame that shows its drawer. Everything arrives in the end.
 *
 * All but the last two have a negative control: the old behaviour has to fail. In `live` the draw calls do nothing, because a browser
 * without a GPU draws on the processor and would measure only that. Everything else is real, the shaders too.
 *
 * Run:
 *   node scripts/test-cycle23-boot-zero-freeze.mjs                   all parts
 *   node scripts/test-cycle23-boot-zero-freeze.mjs --only=live       some parts
 *   node scripts/test-cycle23-boot-zero-freeze.mjs --only=live --dist=dist --report   measure a build, and do not judge it
 */
import assert from 'node:assert/strict';
import { createReadStream, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, createServer } from 'vite';
import { checkBakeCalls, checkLazyBake, checkPacer, checkWarmUp } from './lib/bootPacing.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const only = option('only')?.split(',');
const report = process.argv.includes('--report');

const failures = [];
const check = async (name, run) => {
  const from = performance.now();
  try {
    const note = await run();
    console.log(`  PASS  ${name} (${((performance.now() - from) / 1000).toFixed(1)} s)${note ? `\n        ${note}` : ''}`);
  } catch (error) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${String(error?.stack ?? error).split('\n').slice(0, 12).join('\n        ')}`);
  }
};

// ---------------------------------------------------------------------------------------------------------------------
// Without a browser
// ---------------------------------------------------------------------------------------------------------------------

/** The builders paint on a canvas now and then. Here nobody looks at the pictures, so any answer will do. */
function installPen() {
  const pen = new Proxy({}, {
    get: (_, key) => (key === 'getImageData' || key === 'createImageData' ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
      : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
    set: () => true,
  });
  globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
}

/** One number for all that a part draws: names, places, and the vertices of every mesh. */
function fingerprint(root) {
  let hash = 0, nodes = 0, vertices = 0;
  const mix = (n) => { hash = (Math.imul(hash, 31) + n) | 0; };
  root.updateMatrixWorld(true);
  root.traverse((node) => {
    nodes++;
    for (const letter of node.name) mix(letter.charCodeAt(0));
    for (const n of node.matrixWorld.elements) mix(Math.round(n * 1e4));
    if (node.instanceMatrix) for (const n of node.instanceMatrix.array) mix(Math.round(n * 1e4));
    const { geometry } = node;
    if (!geometry) return;
    vertices += geometry.attributes.position?.count ?? 0;
    for (const attribute of [geometry.index, ...Object.values(geometry.attributes)]) if (attribute?.array) for (let i = 0; i < attribute.array.length; i++) mix(Math.round(attribute.array[i] * 1e4));
  });
  return `${nodes} nodes, ${vertices} vertices, ${hash}`;
}

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function guardWithoutBrowser() {
  console.log('\n=== 1. The builds after the first frame take turns, and nothing bakes outdoors ===');
  installPen();
  const vite = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'silent', optimizeDeps: { noDiscovery: true } });
  const load = (file) => vite.ssrLoadModule(`/src/${file}.ts`);
  try {
    const { drain } = await load('engine/steps');
    await check('one short turn in each frame, and input holds the builds back', async () => checkPacer(await load('engine/pacer'), { drain }));
    await check('new parts come with their shaders linked, and the page does not wait for the GPU', async () => checkWarmUp(await load('engine/shaderWarmup')));
    await check('outdoors no bake of the Sanctuary, inside the House one', async () => {
      checkLazyBake((await load('engine/scene')).TempleEngine);
      checkBakeCalls(readFileSync(path.join(ROOT, 'src/main.ts'), 'utf8'));
    });
    const THREE = await import('three');
    const { createMaterialLibrary } = await load('materials/textures');
    const materials = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
    for (const material of Object.values(materials)) void material?.map;
    const pixel = () => new THREE.DataTexture(new Uint8Array([200, 160, 130, 255]), 1, 1);
    const photos = new Proxy({ normalFromAlbedo: pixel }, { get: (maps, key) => (maps[key] ??= String(key).startsWith('load') ? async () => {} : pixel()) });
    for (const [what, file, name, least, ...rest] of [
      ['the vessels', 'builders/sacredVessels', 'buildSacredVessels', 200],
      ['the Kohanim', 'builders/kohanim', 'buildKohanim', 20, photos],
      ['Har HaBayis', 'builders/harHabayisLife', 'buildHarHabayisLife', 5],
      ['Yerushalayim', 'builders/jerusalemCity', 'buildJerusalemCity', 20],
    ]) await check(`${what} built in steps are the same as ${what} built in one go`, async () => {
      const builder = await load(file);
      const whole = builder[name](materials, ...rest), expected = fingerprint(whole.group);
      const steps = builder[`${name}Steps`](materials, ...rest), times = [];
      for (;;) {
        const from = performance.now(), step = steps.next();
        times.push(performance.now() - from);
        if (!step.done) continue;
        assert.equal(fingerprint(step.value.group), expected);
        break;
      }
      const total = times.reduce((sum, ms) => sum + ms, 0), longest = Math.max(...times);
      assert.ok(times.length >= least, `only ${times.length} steps`);
      // A share and not a time, so that a slow computer does not fail it.
      assert.ok(longest < 50 || longest < total * 0.35, `one step takes ${longest.toFixed(0)} of ${total.toFixed(0)} ms`);
      return `${expected.split(', ').slice(0, 2).join(', ')}; ${times.length} steps, the longest ${longest.toFixed(0)} of ${total.toFixed(0)} ms`;
    });
    await check('the city of Bayis Sheni is built in steps, also when the visitor leaves and comes back', async () => {
      const { buildJerusalemCity } = await load('builders/jerusalemCity');
      const parts = ['herodian-city-landmarks', 'herodian-outer-city', 'city-sheni'];
      let [longest, total, count] = [0, 0, 0];
      const shown = async (run, leave) => {
        const city = buildJerusalemCity(materials, { run });
        const has = (name) => city.group.getObjectByName(name);
        city.setEra('bayis_sheni');
        for (const [away, back] of leave ? [
          [() => city.setEra('mishkan'), () => city.setEra('bayis_sheni')],
          [() => city.setPresentOnly(true), () => city.setPresentOnly(false)],
        ] : []) {
          for (const goal = count + 2000; count < goal; await sleep(1)) ;
          away();
          for (let last = 0; last < count; await sleep(20)) last = count;
          assert.ok(!has('city-sheni') && !has(parts[0]).visible, 'a city is not built for a view that has no place for it');
          back();
        }
        for (const end = performance.now() + 60_000; !has('city-sheni') || !has(parts[0]).visible; await sleep(20)) assert.ok(performance.now() < end, 'the city does not come');
        return parts.map((name) => fingerprint(has(name))).join('; ');
      };
      const expected = await shown(drain);
      const inTurns = async (steps) => {
        for (;;) {
          const from = performance.now();
          const step = steps.next();
          const ms = performance.now() - from;
          [longest, total, count] = [Math.max(longest, ms), total + ms, count + 1];
          if (step.done) return step.value;
          if (count % 100 === 0) await new Promise((resolve) => { setImmediate(resolve); });
        }
      };
      assert.equal(await shown(inTurns, true), expected);
      assert.ok(count >= 10_000, `only ${count} steps`);
      assert.ok(longest < 50 || longest < total * 0.2, `one step takes ${longest.toFixed(0)} of ${total.toFixed(0)} ms`);
      return `${count} steps, the longest ${longest.toFixed(0)} of ${total.toFixed(0)} ms`;
    });
  } finally {
    await vite.close();
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The built site in a browser
// ---------------------------------------------------------------------------------------------------------------------

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary',
};

/** Serve the built files, and what the build would only copy from `public`. Nobody is signed in. */
async function serve(dist) {
  const server = createHttpServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    if (/^\/(auth|api)\//.test(pathname)) {
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ ok: true, signedIn: false, user: null, authConfigured: false, providers: { password: false, google: false } }));
      return;
    }
    const name = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1));
    const file = [dist, path.join(ROOT, 'public')].map((root) => path.join(root, name)).find((one) => existsSync(one) && statSync(one).isFile());
    if (!file) { response.writeHead(404).end(); return; }
    response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(response);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return server;
}

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    for (const file of [process.env.PLAYWRIGHT_MODULE, path.join(homedir(), '.local/share/mise/installs/npm-playwright/latest/node_modules/playwright/index.mjs')]) {
      if (file && existsSync(file)) return import(pathToFileURL(realpathSync(file)).href);
    }
    throw new Error('Playwright is missing. Run: npm install --no-save playwright && npx playwright install chromium', { cause: error });
  }
}

/** Runs in the page before the app. It notes the long tasks, the steps of the start, the clicks and the bakes. */
function installProbe({ gpu, draws }) {
  Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
  performance.setResourceTimingBufferSize(5000);
  const probe = window.__BOOT__ = { long: [], clicks: [], at: {}, speed: 0 };
  // How fast this computer is at this moment, in ms for a fixed piece of work. The limits follow it.
  const from = performance.now();
  for (let i = 0, x = 1; i < 5e6; i++) { x = (x * 48271) % 2147483647; probe.sink = x; }
  probe.speed = performance.now() - from;
  new PerformanceObserver((list) => { for (const { startTime, duration } of list.getEntries()) probe.long.push([startTime, duration]); }).observe({ type: 'longtask', buffered: true });
  new MutationObserver(() => {
    for (const name of ['is-loaded', 'is-ready', 'is-failed']) if (document.body?.classList.contains(name)) probe.at[name] ??= performance.now();
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  // The time stamp of a click is from the moment that the browser got it, so a page that stands still makes it late.
  window.addEventListener('click', ({ timeStamp, isTrusted }) => {
    if (isTrusted) requestAnimationFrame(() => setTimeout(() => probe.clicks.push([timeStamp, performance.now() - timeStamp, !!document.querySelector('.hud-drawer:not([hidden])')])));
  }, { capture: true });
  const gl = WebGL2RenderingContext.prototype, { getParameter } = gl;
  gl.getParameter = function (name) { return name === 37446 ? gpu : name === 37445 ? 'Vendor' : getParameter.call(this, name); };
  if (!draws) for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) gl[name] = () => {};
}

/** What of the scene is there, for who looks at it from outside. */
const partsOf = (page) => page.evaluate(() => {
  const scene = window.__TEMPLE_APP__?.debugProfileScene?.().scene;
  const shown = (name) => {
    const root = scene?.getObjectByName(name);
    let meshes = 0;
    for (let up = root; up; up = up.parent) if (!up.visible) return 0;
    root?.traverse((node) => { if (node.isMesh && node.geometry.attributes.position) meshes++; });
    return meshes;
  };
  const files = performance.getEntriesByType('resource').map(({ name }) => name);
  return {
    vessels: shown('Sacred vessels slot'), people: shown('Kohanim and Leviim slot'), city: shown('jerusalem-city'), modern: shown('modern-jerusalem-walls') + shown('modern-jerusalem-chunks'),
    life: shown('har-habayis-life'), gold: files.filter((name) => /beaten-gold-detail-normal/.test(name)).length,
    bakes: performance.getEntriesByName('interior-reflection-bake').length,
  };
});

const DEVICES = {
  desktop: { query: 'quality=medium', size: { width: 1280, height: 800 }, gpu: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 Direct3D11)' },
  phone: { query: 'quality=low', size: { width: 390, height: 844 }, gpu: 'Adreno (TM) 619' },
};
const WINDOW = 15_000;

/** Open the site, and keep opening and closing the settings until all has loaded. */
export async function measure(browser, origin, { query, size, gpu }, { draws = false, clicks = true, limit = 1000 * (option('limit') ?? 240), after } = {}) {
  const mobile = size.width < 800;
  const context = await browser.newContext({
    viewport: size, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block',
    userAgent: mobile ? 'Mozilla/5.0 (Linux; Android 16; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
      : 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  });
  try {
    await context.addInitScript(installProbe, { gpu, draws });
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(limit);
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${origin}/?${query}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => ['is-loaded', 'is-ready', 'is-failed'].some((name) => document.body.classList.contains(name)), null, { polling: 50 });
    await page.evaluate(() => (document.querySelector('#loader-enter') ?? document.querySelector('[data-loader-opt="explore"]'))?.click());
    await page.waitForFunction(() => document.body.classList.contains('is-ready'), null, { polling: 50 });
    const from = Date.now(), box = await page.locator('[data-rail="settings"]').first().boundingBox();
    assert.ok(box, 'the button of the settings is on the screen');
    // The clicks keep their own time. One that waited for the page to answer would never fall into a freeze.
    const clicking = !clicks ? undefined : setInterval(() => {
      if (Date.now() - from < WINDOW) page.mouse.click(box.x + box.width / 2, box.y + box.height / 2).catch(() => {});
    }, 900);
    let parts = await partsOf(page), idle = 0, doneAt = null;
    const complete = ({ vessels, people, city, modern, life, gold }) => vessels && people && city && modern && life && gold;
    while (Date.now() - from < WINDOW + 1000 || (doneAt === null && Date.now() - from < limit)) {
      await page.waitForTimeout(700);
      parts = await partsOf(page);
      if (report) process.stdout.write(`\r        ${Math.round((Date.now() - from) / 1000)} s ${JSON.stringify(parts)}`);
      if (complete(parts)) { if (++idle === 2) doneAt ??= Date.now() - from; } else idle = 0;
    }
    clearInterval(clicking);
    const { long, at, clicks: answers, speed } = await page.evaluate(() => window.__BOOT__);
    const extra = await after?.(page);
    const start = at['is-loaded'] ?? at['is-ready'];
    const later = long.filter(([when]) => when >= start && when < start + WINDOW), ever = long.filter(([when]) => when >= start);
    const worst = ever.reduce((most, one) => (one[1] > most[1] ? one : most), [start, 0]);
    const waits = answers.filter(([when]) => when >= start).map(([, ms]) => ms).sort((a, b) => a - b);
    return {
      bootMs: Math.round(start), tbtMs: Math.round(later.reduce((sum, [, ms]) => sum + Math.max(0, ms - 50), 0)), maxLongTaskMs: Math.round(Math.max(0, ...later.map(([, ms]) => ms))),
      maxEverMs: Math.round(worst[1]), maxEverAtMs: Math.round(worst[0] - start), clicks: waits.length, opened: answers.filter(([, , open]) => open).length, clickMedianMs: Math.round(waits[waits.length >> 1] ?? 0), clickMaxMs: Math.round(waits.at(-1) ?? 0),
      completeMs: doneAt, speedMs: Math.round(speed), parts, errors, ...extra,
    };
  } finally {
    await context.close();
  }
}

/**
 * The most that each number may be on a computer that does the fixed piece of work in `SPEED` ms. Here a desktop now has a longest
 * task of 0.13 s and a TBT of 0.4 s. Before this work they were 3.5 s and 11.5 s.
 */
const SPEED = 110;
const LIMITS = { maxLongTaskMs: 600, tbtMs: 2000, clickMaxMs: 1500, maxEverMs: 1200 };

async function guardLive() {
  console.log('\n=== 2. The built site in a browser ===');
  const given = option('dist');
  const dist = given ? path.resolve(given) : mkdtempSync(path.join(tmpdir(), 'cycle23-dist-'));
  if (!given) await build({ root: ROOT, logLevel: 'error', build: { outDir: dist, emptyOutDir: true, copyPublicDir: false } });
  const server = await serve(dist), origin = `http://127.0.0.1:${server.address().port}`;
  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  const devices = option('device')?.split(',') ?? Object.keys(DEVICES);
  const overrides = { ...(option('query') ? { query: option('query') } : {}) };
  try {
    for (const name of devices) await check(`${name}: no freeze after the start, a click is answered at once, and everything arrives`, async () => {
      const result = await measure(browser, origin, { ...DEVICES[name], ...overrides }, {
        draws: process.argv.includes('--draws'),
        // Only the desktop has a quality with mirrors. A change of quality outdoors must not bake them, and the way into the Heichal must.
        after: name !== 'desktop' || report ? undefined : async (page) => {
          const bakes = () => page.evaluate(() => performance.getEntriesByName('interior-reflection-bake').length);
          const start = await bakes();
          for (const quality of ['low', 'medium']) {
            await page.evaluate((next) => window.__TEMPLE_APP__.setQuality(next), quality);
            await page.waitForTimeout(2500);
          }
          const changed = await bakes();
          await page.evaluate(() => window.__TEMPLE_APP__.setCamera([-38, 6.6, 0], [-50, 6.6, 0], 60));
          await page.waitForFunction(() => performance.getEntriesByName('interior-reflection-bake').length > 0, null, { timeout: 30_000 }).catch(() => {});
          return { bakesAtStart: start, bakesAfterQuality: changed, bakesInside: await bakes() };
        },
      });
      console.log(`        ${JSON.stringify(result)}`);
      if (report) return undefined;
      assert.deepEqual(result.errors, []);
      const slow = Math.max(1, result.speedMs / SPEED);
      assert.ok(result.completeMs !== null, `not all arrived: ${JSON.stringify(result.parts)}`);
      for (const [key, most] of Object.entries(LIMITS)) assert.ok(result[key] <= most * slow, `${key} is ${result[key]}, and at most ${Math.round(most * slow)} is right on this computer`);
      assert.ok(result.clicks >= 8 && result.opened >= 3, `${result.clicks} clicks were answered, and ${result.opened} of them with an open drawer`);
      if (name === 'desktop') {
        assert.equal(result.bakesAtStart, 0, 'the start outdoors baked the Sanctuary');
        assert.equal(result.bakesAfterQuality, 0, 'a change of quality outdoors baked the Sanctuary');
        assert.ok(result.bakesInside > 0, 'the Sanctuary was not baked when the visitor went in');
      }
      return undefined;
    });
  } finally {
    await browser.close();
    server.close();
    if (!given) rmSync(dist, { recursive: true, force: true });
  }
}

if (!only || only.some((part) => part !== 'live')) await guardWithoutBrowser();
if (!only || only.includes('live')) await guardLive();
console.log(failures.length ? `\n${failures.length} FAILED:\n - ${failures.join('\n - ')}` : '\nAll checks passed.');
process.exit(failures.length ? 1 : 0);
