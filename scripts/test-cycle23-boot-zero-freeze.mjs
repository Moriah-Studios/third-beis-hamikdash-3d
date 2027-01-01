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
 *   node scripts/test-cycle23-boot-zero-freeze.mjs --case='cutaway|awaits'   the checks whose name has one of these words
 *   node scripts/test-cycle23-boot-zero-freeze.mjs --only=live --dist=dist --report   measure a build, and do not judge it
 */
import assert from 'node:assert/strict';
import { createReadStream, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, createServer } from 'vite';
import { checkBakeCalls, checkFences, checkInteriorPhotos, checkLazyBake, checkLeftCities, checkLostContext, checkPacer, checkWarmUp } from './lib/bootPacing.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const only = option('only')?.split(',');
const words = option('case') && new RegExp(option('case'));
const report = process.argv.includes('--report');

const failures = [];
const check = async (name, run) => {
  if (words && !words.test(name)) return;
  const from = performance.now();
  try {
    const note = await run();
    console.log(`  PASS  ${name} (${((performance.now() - from) / 1000).toFixed(1)} s)${note ? `\n        ${note}` : ''}`);
  } catch (error) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${String(error?.stack ?? error).split('\n').slice(0, 24).join('\n        ')}`);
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
    await check('the fences of the frames and of the shadow cache are few, and they are freed', async () => checkFences(await load('engine/shaderWarmup'), await load('engine/staticShadowCache')));
    await check('a lost context frees the fences of the frames and of the shadow cache at once, and takes no new ones until it is back', async () => checkLostContext(await load('engine/scene'), await load('engine/shaderWarmup'), await load('engine/staticShadowCache')));
    await check('outdoors no bake of the Sanctuary, inside the House one', async () => {
      checkLazyBake((await load('engine/scene')).TempleEngine);
      checkBakeCalls(readFileSync(path.join(ROOT, 'src/main.ts'), 'utf8'));
    });
    await check('a change of quality while the photos of the Sanctuary load does not lose them, whichever comes first', async () => checkInteriorPhotos(await load('materials/photoTextures'), await load('materials/textures'), await load('materials/shaders')));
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
    await check('a city that the visitor leaves while it is built frees all that it had made', () => checkLeftCities(load));
    await check('the city of Bayis Sheni is built in steps, also when the visitor leaves and comes back', async () => {
      const { buildJerusalemCity } = await load('builders/jerusalemCity');
      const { CityExpansion } = await load('builders/cityErasKit');
      /** How many resources each city holds that is not taken down. */
      const held = new Map(), { own, dispose } = CityExpansion.prototype;
      CityExpansion.prototype.own = function (resource) { held.set(this, (held.get(this) ?? 0) + 1); return own.call(this, resource); };
      CityExpansion.prototype.dispose = function () { held.delete(this); dispose.call(this); };
      const parts = ['herodian-city-landmarks', 'herodian-outer-city', 'city-sheni'];
      let [longest, total, count] = [0, 0, 0];
      const shown = async (run, leave) => {
        const city = buildJerusalemCity(materials, { run });
        const has = (name) => city.group.getObjectByName(name);
        city.setEra('bayis_sheni');
        for (const [away, back] of leave ? [
          [() => city.setEra('givon'), () => city.setEra('bayis_sheni')],
          [() => city.setPresentOnly(true), () => city.setPresentOnly(false)],
        ] : []) {
          // Far enough for the city to have its first meshes.
          for (held.clear(); !held.size; await sleep(1)) ;
          away();
          for (let last = 0; last < count; await sleep(20)) last = count;
          assert.ok(!has('city-sheni') && !has(parts[0]).visible, 'a city is not built for a view that has no place for it');
          assert.deepEqual([...held.values()], [], 'the city that was left keeps nothing of what it had made');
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

/** Serve the built files, and what the build would only copy from `public`. Nobody is signed in. `server.hold` can keep a file back. */
async function serve(dist) {
  const server = createHttpServer(async (request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    await server.hold?.(pathname);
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
  /**
   * Whether the drawer takes input, how much of it the visitor sees (`whole`, `part` or `none`), and whether it has come to rest. A slide
   * that is under way or paused is no rest, and neither is an open drawer that stands beside its place.
   */
  const drawer = probe.drawer = () => {
    const panel = document.querySelector('.hud-drawer'), box = panel.getBoundingClientRect();
    const inView = (from, to, size) => Math.max(0, Math.min(to, size) - Math.max(from, 0));
    const width = inView(box.left, box.right, innerWidth), height = inView(box.top, box.bottom, innerHeight);
    const whole = box.left >= -1 && box.right <= innerWidth + 1 && box.top >= -1 && box.bottom <= innerHeight + 1 && box.width - width <= 1 && box.height - height <= 1;
    const open = !panel.inert && panel.closest('.hud').classList.contains('has-drawer');
    return {
      open,
      seen: !width || !height || !panel.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) ? 'none' : whole ? 'whole' : 'part',
      still: panel.getAnimations().every(({ playState }) => playState === 'finished') && (!open || new DOMMatrix(getComputedStyle(panel).transform).isIdentity),
    };
  };
  // The time stamp of a click is from the moment that the browser got it, so a page that stands still makes it late.
  window.addEventListener('click', ({ timeStamp, isTrusted }) => {
    if (!isTrusted) return;
    const click = { at: timeStamp, before: drawer().open };
    probe.clicks.push(click);
    /** Until the drawer has come to rest, or until the next click. */
    const follow = () => {
      if (probe.clicks.at(-1) !== click) return;
      const { open, seen, still } = click.rest = drawer();
      click.restMs = performance.now() - timeStamp;
      click.settled = still && open === click.after && seen === (open ? 'whole' : 'none');
      if (!click.settled) setTimeout(follow, 30);
    };
    requestAnimationFrame(() => setTimeout(() => {
      click.ms = performance.now() - timeStamp;
      click.after = drawer().open;
      follow();
    }));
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

/** Each click on the settings has to open the drawer or to close it. Then the drawer comes to rest, and the whole of it is on the screen or off it. */
function checkDrawer(clicks) {
  const done = clicks.filter(({ rest }) => rest);
  for (const [i, { before, after, rest }] of done.entries()) {
    assert.equal(after, !before, `click ${i + 1} leaves the drawer ${before ? 'open' : 'closed'}`);
    assert.deepEqual(rest, { open: after, seen: after ? 'whole' : 'none', still: true }, `after click ${i + 1} the drawer comes to rest ${after ? 'on' : 'off'} the screen, and not ${JSON.stringify(rest)}`);
  }
  const opened = done.filter(({ after }) => after).length;
  assert.ok(opened >= 3 && done.length - opened >= 3, `of ${clicks.length} clicks, ${opened} opened the drawer and ${done.length - opened} closed it`);
  return opened;
}

/** Click on the settings `count` times, each time after the drawer has come to rest or had two seconds for it. Give what the page noted. */
async function clickSettings(page, count) {
  const box = await page.locator('[data-rail="settings"]').first().boundingBox();
  await page.evaluate(() => { window.__BOOT__.clicks = []; });
  for (let i = 0; i < count; i++) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForFunction((at) => window.__BOOT__.clicks[at]?.settled, i, { timeout: 2000 }).catch(() => {});
  }
  const clicks = await page.evaluate(() => window.__BOOT__.clicks);
  assert.equal(clicks.length, count, 'each click is noted');
  return clicks;
}

/** `checkDrawer` has to find fault with an open drawer that stays half way, with one that slides on and on, and with a button that does nothing. */
async function checkDrawerFaults(page) {
  if (await page.evaluate(() => window.__BOOT__.drawer().open)) await clickSettings(page, 1);
  for (const [fault, style] of [
    ['stops at 70% of its way', 'transform: translateX(70%) !important; transition: none !important'],
    ['stops a little beside its place', 'transform: translateX(-3px) !important; transition: none !important'],
    ['takes a minute to slide in', 'transition: transform 60s linear !important'],
  ]) {
    const sheet = await page.addStyleTag({ content: `.hud.has-drawer .hud-drawer { ${style} }` });
    const clicks = await clickSettings(page, 2);
    assert.throws(() => checkDrawer(clicks), /after click 1 the drawer comes to rest on the screen/, `this check finds a drawer that ${fault}`);
    await sheet.evaluate((node) => node.remove());
  }
  // Without these styles the same clicks are right, so it was the style that the check found.
  checkDrawer(await clickSettings(page, 6));
  await page.evaluate(() => window.addEventListener('click', (event) => event.stopImmediatePropagation(), { capture: true }));
  const dead = await clickSettings(page, 6);
  assert.throws(() => checkDrawer(dead), /leaves the drawer/, 'this check finds a drawer that does not open');
}

/** Open the site on `device`, and give the page when it is ready for the visitor. */
async function withPage(browser, origin, { query, size, gpu }, { draws = false, limit = 1000 * (option('limit') ?? 240), before }, run) {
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
    await before?.(page);
    await page.goto(`${origin}/?${query}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => ['is-loaded', 'is-ready', 'is-failed'].some((name) => document.body.classList.contains(name)), null, { polling: 50 });
    await page.evaluate(() => (document.querySelector('#loader-enter') ?? document.querySelector('[data-loader-opt="explore"]'))?.click());
    await page.waitForFunction(() => document.body.classList.contains('is-ready'), null, { polling: 50 });
    return await run(page, errors);
  } finally {
    await context.close();
  }
}

/** Open the site, and keep opening and closing the settings until all has loaded. */
export async function measure(browser, origin, device, { clicks = true, limit = 1000 * (option('limit') ?? 240), after, ...options } = {}) {
  return withPage(browser, origin, device, { limit, ...options }, async (page, errors) => {
    const from = Date.now(), box = await page.locator('[data-rail="settings"]').first().boundingBox();
    assert.ok(box, 'the button of the settings is on the screen');
    // The clicks keep their own time. One that waited for the page to answer would never fall into a freeze. On a busy computer the drawer
    // can need 0.9 s to come to rest.
    const clicking = !clicks ? undefined : setInterval(() => {
      if (Date.now() - from < WINDOW) page.mouse.click(box.x + box.width / 2, box.y + box.height / 2).catch(() => {});
    }, 1200);
    let parts = await partsOf(page), idle = 0, doneAt = null;
    const complete = ({ vessels, people, city, modern, life, gold }) => vessels && people && city && modern && life && gold;
    while (Date.now() - from < WINDOW + 1000 || (doneAt === null && Date.now() - from < limit)) {
      await page.waitForTimeout(700);
      parts = await partsOf(page);
      if (report) process.stdout.write(`\r        ${Math.round((Date.now() - from) / 1000)} s ${JSON.stringify(parts)}`);
      if (complete(parts)) { if (++idle === 2) doneAt ??= Date.now() - from; } else idle = 0;
    }
    clearInterval(clicking);
    await page.waitForTimeout(600);
    const { long, at, clicks: answers, speed } = await page.evaluate(() => window.__BOOT__);
    const extra = await after?.(page);
    const start = at['is-loaded'] ?? at['is-ready'];
    const later = long.filter(([when]) => when >= start && when < start + WINDOW), ever = long.filter(([when]) => when >= start);
    const worst = ever.reduce((most, one) => (one[1] > most[1] ? one : most), [start, 0]);
    const given = answers.filter((click) => click.at >= start), waits = given.map(({ ms }) => ms).sort((a, b) => a - b);
    return {
      bootMs: Math.round(start), tbtMs: Math.round(later.reduce((sum, [, ms]) => sum + Math.max(0, ms - 50), 0)), maxLongTaskMs: Math.round(Math.max(0, ...later.map(([, ms]) => ms))),
      maxEverMs: Math.round(worst[1]), maxEverAtMs: Math.round(worst[0] - start), clicks: waits.length, opened: given.filter((click) => click.after).length, clickMedianMs: Math.round(waits[waits.length >> 1] ?? 0), clickMaxMs: Math.round(waits.at(-1) ?? 0), restMaxMs: Math.round(Math.max(0, ...given.map(({ restMs }) => restMs ?? 0))),
      completeMs: doneAt, speedMs: Math.round(speed), parts, errors, answers: given, ...extra,
    };
  });
}

/**
 * The most that each number may be on a computer that does the fixed piece of work in `SPEED` ms. Here a desktop now has a longest
 * task of 0.13 s and a TBT of 0.4 s. Before this work they were 3.5 s and 11.5 s.
 */
const SPEED = 110;
const LIMITS = { maxLongTaskMs: 600, tbtMs: 2000, clickMaxMs: 1500, maxEverMs: 1200 };

/** Every reading that a switch in the vessels shows, in the vessels that are in the scene and in no others. */
const readingsShown = (page) => page.evaluate(() => {
  const shown = {};
  window.__TEMPLE_APP__.debugProfileScene().scene.getObjectByName('Sacred vessels')?.traverse(({ userData, visible }) => {
    for (const key of ['lechemShape', 'menorahBase', 'aronPoles']) if (userData[key] && visible) (shown[key] ??= []).push(userData[key]);
  });
  return Object.fromEntries(Object.entries(shown).map(([key, all]) => [key, [...new Set(all)].join()]));
});

/** The vessels are built once, also when the first frame needs them, and a reading changes the ones that the visitor sees. */
async function checkVessels(page, thirdHouse = true) {
  // The vessels are the first of the parts that follow the first frame, so by then they have come, once or twice.
  // In an earlier era the Kohanim of the Third House are still built in Stage 2, and stay hidden under `syncKohanimShown`.
  await page.waitForFunction((showThird) => {
    const { scene } = window.__TEMPLE_APP__.debugProfileScene();
    const kohanim = scene.getObjectByName('Kohanim and Leviim');
    const kohanimReady = showThird ? !!kohanim?.visible : (kohanim?.children.length ?? 0) > 0 && !kohanim?.visible;
    return kohanimReady && !!scene.getObjectByName('jerusalem-city')?.visible
      && performance.getEntriesByType('resource').some(({ name }) => /beaten-gold-detail-normal/.test(name));
  }, thirdHouse, { polling: 300 });
  await page.waitForTimeout(1000);
  assert.deepEqual(await readingsShown(page), { lechemShape: 'rambam_box', menorahBase: 'rambam_tripod', aronPoles: 'rashi_long' });
  const other = { lechemShape: 'rashi_boat', menorahBase: 'rashi_box', aronPoles: 'ramban_short' };
  await page.evaluate((options) => window.__TEMPLE_APP__.setShittah(options), other);
  assert.deepEqual(await readingsShown(page), other, 'the vessels in the scene take the reading');
  assert.equal(await page.evaluate(() => performance.getEntriesByName('sacred-vessels-build').length), 1, 'the vessels are built once');
}

/** The parts of Yerushalayim in the days of Bayis Sheni, each with its number of meshes and whether it is in view. */
const cityOfSheni = (page) => page.evaluate(() => Object.fromEntries(['city-sheni', 'herodian-city-landmarks', 'herodian-outer-city'].map((name) => {
  const root = window.__TEMPLE_APP__.debugProfileScene().scene.getObjectByName(name);
  let meshes = 0, shown = !!root;
  for (let up = root; up; up = up.parent) shown &&= up.visible;
  root?.traverse((node) => { if (node.isMesh) meshes++; });
  return [name, { meshes, shown }];
})));

/** Before the app starts: look at the scene in every frame that it draws, and count the frames that show what belongs to our days. */
const watchFrames = (page) => page.addInitScript(() => {
  const seen = window.__FRAMES__ = { drawn: 0, withCity: 0, ofToday: 0 };
  const TODAY = ['modern-day-jerusalem', 'modern-perimeter', 'present-day-religious-landmarks'];
  const visible = (node) => { for (let up = node; up; up = up.parent) if (!up.visible) return false; return !!node; };
  const hook = () => {
    let scene;
    try { ({ scene } = window.__TEMPLE_APP__.debugProfileScene()); } catch { setTimeout(hook, 5); return; }
    const before = scene.onBeforeRender;
    scene.onBeforeRender = function (...args) {
      seen.drawn++;
      if (visible(scene.getObjectByName('jerusalem-city'))) seen.withCity++;
      if (TODAY.some((name) => visible(scene.getObjectByName(name)))) seen.ofToday++;
      return before.apply(this, args);
    };
  };
  setTimeout(hook, 0);
});

/**
 * Before the app starts: a GPU that does not say when a link is done, and that never gets to the fence of the shadow cache or to a frame
 * after it while `hold` is set. It counts the fences by the method that asked for them, the questions about a fence of an earlier context,
 * and how often the shadow cache takes its copy (`copies`) and uses it (`uses`).
 */
const watchFences = (page) => page.addInitScript(() => {
  const live = new Map(), gl = WebGL2RenderingContext.prototype, { fenceSync, deleteSync, getSyncParameter, getExtension, blitFramebuffer } = gl;
  const caller = (names) => names.exec(new Error().stack)?.[1];
  const gpu = window.__GPU__ = {
    hold: true, context: 0, frames: [], madeWhileLost: 0, stale: 0, copies: 0, uses: 0,
    waiting: () => Object.fromEntries(['note', 'queueIsEmpty'].map((name) => [name, [...live.values()].filter(({ who }) => who === name).length])),
  };
  window.addEventListener('webglcontextrestored', () => { gpu.context++; }, { capture: true });
  gl.getExtension = function (name) { return name === 'KHR_parallel_shader_compile' ? null : getExtension.call(this, name); };
  gl.fenceSync = function (...args) {
    const fence = fenceSync.apply(this, args), who = caller(/\b(note|queueIsEmpty)\b/);
    if (!who) return fence;
    if (who === 'note') gpu.frames.push(performance.now());
    if (this.isContextLost()) gpu.madeWhileLost++;
    if (fence) live.set(fence, { who, context: this.isContextLost() ? null : gpu.context });
    return fence;
  };
  gl.deleteSync = function (fence) { live.delete(fence); deleteSync.call(this, fence); };
  gl.getSyncParameter = function (fence, name) {
    const one = live.get(fence);
    if (one && one.context !== gpu.context) gpu.stale++;
    return one && gpu.hold && gpu.waiting().queueIsEmpty ? this.UNSIGNALED : getSyncParameter.call(this, fence, name);
  };
  gl.blitFramebuffer = function (...args) {
    if (args[8] === this.DEPTH_BUFFER_BIT) {
      const who = caller(/\b(storeStatic)\b/) ?? caller(/\.(draw)\b/);
      if (who) gpu[who === 'draw' ? 'uses' : 'copies']++;
    }
    return blitFramebuffer.apply(this, args);
  };
});

/**
 * Runs in the page, with the warm-up of the page and a canvas of its own, so that each error is one of the warm-up. Three parts are made
 * ready. At `stage` the context is lost and comes back before the next step.
 */
async function loseWarmUp(stage) {
  const { THREE } = window.__TEMPLE_APP__.debugProfileScene();
  const { warmUp } = await import(performance.getEntriesByType('resource').find(({ name }) => /\/shaderWarmup-/.test(name)).name);
  const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2'), { getExtension, getSyncParameter } = WebGL2RenderingContext.prototype;
  const at = { fence: 0, uniforms: 0, textures: 0 };
  // Nobody says when a link is done, so the warm-up waits behind a fence. At the first stage that one is never passed.
  gl.getExtension = (name) => (name === 'KHR_parallel_shader_compile' ? null : getExtension.call(gl, name));
  gl.getSyncParameter = (...args) => { at.fence++; return stage === 'fence' ? gl.UNSIGNALED : getSyncParameter.apply(gl, args); };
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl }), scene = new THREE.Scene().add(new THREE.AmbientLight()), camera = new THREE.PerspectiveCamera();
  const host = {
    activeBackend: 'webgl2', renderer,
    linkShaders: (part) => renderer.compileAsync(part, camera, scene),
    uploadTexture: (texture) => { at.textures++; renderer.initTexture(texture); },
  };
  const parts = [THREE.MeshBasicMaterial, THREE.MeshLambertMaterial, THREE.MeshStandardMaterial].map((Material) => {
    const map = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    map.needsUpdate = true;
    return new THREE.Mesh(new THREE.BoxGeometry(), new Material({ map }));
  });
  const errors = [], take = () => { const found = []; for (let error; (error = gl.getError()) !== gl.NO_ERROR;) found.push(error); return found; };
  const counted = new WeakSet(), lost = getExtension.call(gl, 'WEBGL_lose_context');
  const event = (name) => new Promise((resolve) => { canvas.addEventListener(name, resolve, { once: true }); });
  let steps = 0, after = 0, reached = false;
  for (const warm = warmUp(host, [new THREE.Group().add(...parts)]); !warm.next().done && steps < 2000;) {
    errors.push(...take());
    if (reached) after++; else steps++;
    for (const program of renderer.info.programs) if (!counted.has(program)) {
      counted.add(program);
      const { getUniforms } = program;
      program.getUniforms = () => { at.uniforms++; return getUniforms.call(program); };
    }
    await sleep(12);
    if (reached || !at[stage]) continue;
    reached = true;
    const [gone, back] = [event('webglcontextlost'), event('webglcontextrestored')];
    lost.loseContext();
    await gone;
    await sleep(0);
    lost.restoreContext();
    await back;
    // What three.js itself did while it set up the new context is no matter here.
    take();
  }
  errors.push(...take());
  renderer.dispose();
  lost.loseContext();
  return { steps, after, errors, reached };
}

/** Look at all sides of a page, also after one of them had a fault. */
async function lookAt(...sides) {
  const faults = [];
  for (const side of sides) await Promise.resolve().then(side).catch(({ message }) => faults.push(message));
  assert.ok(!faults.length, faults.join('\n        '));
}

/** Starts and changes that a visitor makes while the rest of the scene is still on its way. */
async function guardStarts(browser, origin, server) {
  const desktop = (query) => ({ ...DEVICES.desktop, query });
  await check('a start in Bayis Sheni: the vessels are built once, and no frame shows the Yerushalayim of today', async () => withPage(browser, origin, desktop('quality=medium&era=bayis_sheni'), { before: watchFrames }, async (page, errors) => {
    let frames;
    await lookAt(() => checkVessels(page, false), async () => {
      const { drawn, withCity, ofToday } = frames = await page.evaluate(() => window.__FRAMES__);
      assert.ok(drawn > 20 && withCity > 5, `${drawn} frames, ${withCity} with the city`);
      assert.equal(ofToday, 0, `${ofToday} of ${drawn} frames show the Yerushalayim of today`);
    });
    // The same look at the scene finds today's city where it belongs.
    await page.evaluate(() => window.__TEMPLE_APP__.setEra('bayis_shlishi'));
    await page.waitForFunction(() => window.__FRAMES__.ofToday > 0);
    assert.deepEqual(errors, []);
    return `${frames.drawn} frames, ${frames.withCity} of them with the city`;
  }));
  await check('a start with the cutaway: the vessels are built once, and the gold mirrors the Sanctuary', async () => withPage(browser, origin, desktop('quality=medium&cutaway=1'), {}, async (page, errors) => {
    await lookAt(async () => {
      // The view starts high over the House. On the way in there is a bake in any case.
      const { bakes, ready } = await page.evaluate(() => ({
        bakes: performance.getEntriesByName('interior-reflection-bake').map(({ startTime }) => startTime), ready: Math.min(...Object.values(window.__BOOT__.at)),
      }));
      assert.ok(bakes[0] < ready, `the page is ready after ${Math.round(ready)} ms, and the open Sanctuary is baked after ${bakes.map(Math.round).join() || 'no time'}`);
    }, () => checkVessels(page));
    assert.deepEqual(errors, []);
  }));
  await check('who awaits a change of era gets its whole city', async () => withPage(browser, origin, desktop('quality=medium'), {}, async (page, errors) => {
    await page.evaluate(() => window.__TEMPLE_APP__.setEra('bayis_sheni'));
    const city = await cityOfSheni(page);
    // At this quality the houses of `city-sheni` stand in the place of the plain ones in `herodian-outer-city`.
    for (const [name, { meshes, shown }] of Object.entries(city)) assert.ok(meshes > 0 && shown === (name !== 'herodian-outer-city'), `${name}: ${JSON.stringify(city)}`);
    assert.deepEqual(errors, []);
    return JSON.stringify(city);
  }));
  await check('a context that is lost leaves no fence, and when it comes back the frames and the shadow cache go on', async () => withPage(browser, origin, desktop('quality=medium'), { before: watchFences }, async (page, errors) => {
    await page.waitForFunction(() => { const { note, queueIsEmpty } = window.__GPU__.waiting(); return note && queueIsEmpty; }, null, { polling: 100, timeout: 60_000 });
    const lost = await page.evaluate(async () => {
      const gpu = window.__GPU__, canvas = document.querySelector('#app canvas'), context = window.__CONTEXT__ = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
      // This listener runs after those of the app, in the same event.
      const before = gpu.waiting(), after = new Promise((resolve) => { canvas.addEventListener('webglcontextlost', () => resolve(gpu.waiting()), { once: true }); });
      context.loseContext();
      return { after: await after, before };
    });
    assert.ok(lost.before.note > 0 && lost.before.queueIsEmpty > 0, `before: ${JSON.stringify(lost.before)}`);
    assert.deepEqual(lost.after, { note: 0, queueIsEmpty: 0 }, 'the event leaves no fence');
    // The page goes on with its frames, and the visitor moves the view.
    const without = await page.evaluate(async () => {
      for (let i = 0; i < 40; i++) {
        if (i % 10 === 0) window.__TEMPLE_APP__.setCamera([60 + i, 30, 60], [0, 10, 0], 50);
        await new Promise(requestAnimationFrame);
      }
      const { madeWhileLost, waiting } = window.__GPU__;
      return { madeWhileLost, waiting: waiting() };
    });
    assert.deepEqual(without, { madeWhileLost: 0, waiting: { note: 0, queueIsEmpty: 0 } }, 'the frames of a lost context make no fence');
    const from = await page.evaluate(() => new Promise((resolve) => {
      const gpu = window.__GPU__;
      document.querySelector('#app canvas').addEventListener('webglcontextrestored', () => {
        Object.assign(gpu, { hold: false, frames: [], copies: 0, uses: 0 });
        resolve(performance.now());
      }, { once: true });
      window.__CONTEXT__.restoreContext();
    }));
    await page.waitForFunction(() => { const { frames, copies, uses } = window.__GPU__; return frames.length >= 30 && copies && uses >= 10; }, null, { polling: 100, timeout: 60_000 }).catch(() => {});
    const { frames, copies, uses, stale, speed } = await page.evaluate(() => ({ ...window.__GPU__, speed: window.__BOOT__.speed }));
    const waits = frames.slice(0, 30).map((at, i) => at - (frames[i - 1] ?? from)), told = `${frames.length} frames, the longest wait ${Math.round(Math.max(...waits))} ms, ${copies} copies of the shadows, used ${uses} times`;
    assert.equal(stale, 0, 'nobody asks for a fence of the old context');
    // A queue that waits for a fence of the old context lets one frame go in five seconds.
    assert.ok(frames.length >= 30 && Math.max(...waits) < 4000 * Math.max(1, speed / SPEED), `the frames go on: ${told}`);
    assert.ok(copies > 0 && uses >= 10, `the shadow cache goes on: ${told}`);
    assert.deepEqual(errors, []);
    return told;
  }));
  await check('a warm-up whose context is lost half way ends, and the next context takes none of its calls for an error', async () => withPage(browser, origin, desktop('quality=low'), {}, async (page) => {
    await page.waitForFunction(() => performance.getEntriesByType('resource').some(({ name }) => /\/shaderWarmup-/.test(name)));
    const told = [];
    for (const stage of ['fence', 'uniforms', 'textures']) {
      const { steps, after, errors, reached } = await page.evaluate(loseWarmUp, stage);
      assert.ok(reached, `${stage}: the warm-up gets there in ${steps} steps`);
      assert.deepEqual(errors, [], `${stage}: errors of WebGL`);
      assert.ok(after <= 2, `${stage}: the warm-up goes on for ${after} steps`);
      told.push(`${stage} after ${steps} steps`);
    }
    return told.join(', ');
  }));
  await check('the gold of the page after a change of quality while its photos load', async () => {
    let release, held = 0;
    const open = new Promise((resolve) => { release = resolve; });
    // The photos for the quality of the start are kept back until the next quality has come.
    server.hold = (pathname) => (/beaten-gold-detail-normal/.test(pathname) && held++ === 0 ? open : undefined);
    try {
      return await withPage(browser, origin, desktop('quality=low'), {}, async (page, errors) => {
        for (const end = Date.now() + 120_000; !held; await sleep(100)) assert.ok(Date.now() < end, 'the photos of the Sanctuary were not asked for');
        const asked = () => page.evaluate(() => performance.getEntriesByType('resource').filter(({ name }) => /stone-micro-detail-normal/.test(name)).length);
        const before = await asked();
        await page.evaluate(() => window.__TEMPLE_APP__.setQuality('medium'));
        for (const end = Date.now() + 30_000; await asked() === before && Date.now() < end;) await sleep(100);
        release();
        // The modules of the page are shared, so this is the map that its shaders read.
        const gold = () => page.evaluate(async () => {
          for (const { src, href } of document.querySelectorAll('script[type=module][src], link[rel=modulepreload]')) {
            if (!/photoTextures|canvas-textures|visibility/.test(src ?? href)) continue;
            for (const one of Object.values(await import(src ?? href))) if (one?.beatenGoldNormal) return one.beatenGoldNormal.value.image.width;
          }
          return null;
        });
        let width = await gold();
        assert.notEqual(width, null, 'the page has no map of the beaten gold');
        for (const end = Date.now() + 30_000; width < 512 && Date.now() < end; width = await gold()) await sleep(250);
        // Both loads have ended some time later. Neither may take the map of the other away.
        await page.waitForTimeout(4000);
        width = await gold();
        assert.ok(width >= 512, `the relief of the gold is ${width} px wide`);
        assert.equal(held, 2, 'the photos are asked for once for each quality');
        assert.deepEqual(errors, []);
        return `${width} px, after ${held} requests`;
      });
    } finally {
      release();
      server.hold = undefined;
    }
  });
}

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
      const { answers, ...result } = await measure(browser, origin, { ...DEVICES[name], ...overrides }, {
        draws: process.argv.includes('--draws'),
        // Only the desktop has a quality with mirrors. A change of quality outdoors must not bake them, and the way into the Heichal must.
        after: report ? undefined : name !== 'desktop' ? checkDrawerFaults : async (page) => {
          const bakes = () => page.evaluate(() => performance.getEntriesByName('interior-reflection-bake').length);
          const start = await bakes();
          for (const quality of ['low', 'medium']) {
            await page.evaluate((next) => window.__TEMPLE_APP__.setQuality(next), quality);
            await page.waitForTimeout(2500);
          }
          const changed = await bakes();
          await page.evaluate(() => window.__TEMPLE_APP__.setCamera([-38, 6.6, 0], [-50, 6.6, 0], 60));
          await page.waitForFunction(() => performance.getEntriesByName('interior-reflection-bake').length > 0, null, { timeout: 30_000 }).catch(() => {});
          const bakesInside = await bakes();
          await checkDrawerFaults(page);
          return { bakesAtStart: start, bakesAfterQuality: changed, bakesInside };
        },
      });
      console.log(`        ${JSON.stringify(result)}`);
      if (report) return undefined;
      assert.deepEqual(result.errors, []);
      const slow = Math.max(1, result.speedMs / SPEED);
      assert.ok(result.completeMs !== null, `not all arrived: ${JSON.stringify(result.parts)}`);
      for (const [key, most] of Object.entries(LIMITS)) assert.ok(result[key] <= most * slow, `${key} is ${result[key]}, and at most ${Math.round(most * slow)} is right on this computer`);
      assert.ok(result.clicks >= 8, `only ${result.clicks} clicks were answered`);
      checkDrawer(answers);
      if (name === 'desktop') {
        assert.equal(result.bakesAtStart, 0, 'the start outdoors baked the Sanctuary');
        assert.equal(result.bakesAfterQuality, 0, 'a change of quality outdoors baked the Sanctuary');
        assert.ok(result.bakesInside > 0, 'the Sanctuary was not baked when the visitor went in');
      }
      return undefined;
    });
    if (!report && !option('device')) await guardStarts(browser, origin, server);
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
