#!/usr/bin/env node
/**
 * Opens the built site (`dist/`) in a headless browser at each kind of address, and uses what loads after the start.
 *
 * The start leaves out the interface, and an address of an earlier era also leaves out the Third House. So each case fails on
 * a console error, a page error, a file that is not found, a script that it needs and did not load, or a Third House that is
 * built when nothing asked for it. `scripts/test.mjs` checks the same parts without a browser.
 *
 * Usage (after `npm run build`):
 *   node scripts/test-boot.mjs [--dist dist] [--only plain,sheni] [--screenshots <folder>]
 */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { mkdir, realpath } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const READY_MS = 240_000;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm',
};
/** The mark that main.ts leaves when it builds the Third House after the start. */
const HOUSE_MARK = 'third-house-built';
const INTERFACE = ['interface', 'flythrough', 'eras', 'grandeur', 'sourcesIndex', 'sourcesView', 'minimap'];

/** `late`: whether the Third House is built after the start. `scripts`: what must have loaded at that point. */
const CASES = [
  { name: 'plain', query: '', scripts: INTERFACE, late: false },
  {
    name: 'sheni', query: 'era=bayis_sheni', scripts: INTERFACE, late: false,
    steps: [
      { does: 'opens the list of sources and one source', run: "app.openTab('sources'); app.openSource('menorah')", late: false },
      { does: 'goes to Bayis Shlishi', run: "await app.setEra('bayis_shlishi')", late: true, inUrl: [], notInUrl: ['era='] },
      { does: 'goes back to Bayis Sheni', run: "await app.setEra('bayis_sheni')", late: true, inUrl: ['era=bayis_sheni'] },
    ],
  },
  { name: 'rishon', query: 'era=bayis_rishon', scripts: INTERFACE, late: false,
    steps: [{ does: 'changes a reading', run: "await app.setShittah({ menorahBranches: 'curved' })", late: true, inUrl: ['era=bayis_rishon'] }] },
  { name: 'ezra', query: 'era=bayis_sheni_ezra&t=5', scripts: INTERFACE, late: false },
  { name: 'shiloh', query: 'era=shiloh', scripts: INTERFACE, late: false },
  { name: 'mishkan', query: 'era=mishkan', scripts: INTERFACE, late: false,
    steps: [{ does: 'opens the Mishkan', run: 'await app.setSanctuaryCutaway(true)' }] },
  { name: 'source', query: 'source=menorah', scripts: INTERFACE, late: false },
  { name: 'story', query: 'story=mishkan_betzalel', scripts: INTERFACE },
  { name: 'deterministic', query: 'deterministic=1', scripts: INTERFACE, late: false,
    steps: [
      { does: 'draws the film at 30 seconds', run: 'app.seek(30); app.renderFrame()', late: false },
      { does: 'starts the daily service', run: "await app.startSequence('tamid', 5); app.renderFrame()", late: false, scripts: ['volumePlume'] },
    ] },
];

const { values: args } = parseArgs({ options: { dist: { type: 'string', default: 'dist' }, only: { type: 'string' }, screenshots: { type: 'string' } } });
const dist = resolve(import.meta.dirname, '..', args.dist);
if (!existsSync(join(dist, 'index.html'))) throw new Error(`${dist} has no index.html. Run "npm run build" first.`);
const wanted = args.only?.split(',');
const cases = CASES.filter(({ name }) => !wanted || wanted.includes(name));
if (!cases.length) throw new Error(`--only takes ${CASES.map(({ name }) => name).join(', ')}`);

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

const server = createServer((request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  // The site asks its worker who is signed in. Nobody is.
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
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
const { chromium } = await loadPlaywright();
if (args.screenshots) await mkdir(args.screenshots, { recursive: true });
const preloaded = new Set([...readFileSync(join(dist, 'index.html'), 'utf8').matchAll(/assets\/([^"]+\.js)"/g)].map(([, file]) => file));

const isScript = (name) => (file) => new RegExp(`^${name}-[\\w-]{8,}\\.js$`).test(file);

async function runCase({ name, query, steps = [], ...start }) {
  const problems = [];
  const scripts = new Set();
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  try {
    // main.ts shows a crawler or a headless browser the opening screen alone. This one is to build the scene.
    const context = await browser.newContext({
      viewport: { width: 960, height: 540 }, serviceWorkers: 'block',
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
    });
    await context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
    const page = await context.newPage();
    page.setDefaultTimeout(READY_MS);
    page.on('console', (message) => { if (message.type() === 'error') problems.push(`console error: ${message.text()}`); });
    page.on('pageerror', (error) => problems.push(`page error: ${error.stack ?? error.message}`));
    page.on('response', (response) => {
      const { pathname } = new URL(response.url());
      if (response.status() >= 400) problems.push(`${response.status()}: ${pathname}`);
      else if (pathname.endsWith('.js')) scripts.add(pathname.split('/').pop());
    });

    const check = async (at, { scripts: needed = [], late, inUrl = [], notInUrl = [] }) => {
      for (const part of needed) if (![...scripts].some(isScript(part))) problems.push(`${at}: the script "${part}" did not load`);
      const state = await page.evaluate((mark) => ({
        house: performance.getEntriesByName(mark).length, url: window.__TEMPLE_APP__.getShareUrl(), drawn: window.__TEMPLE_APP__.getStats().triangles,
      }), HOUSE_MARK);
      if (late !== undefined && state.house !== Number(late)) problems.push(`${at}: the Third House was built ${state.house} times after the start, not ${Number(late)}`);
      for (const part of inUrl) if (!state.url.includes(part)) problems.push(`${at}: the shared address ${state.url} must have ${part}`);
      for (const part of notInUrl) if (state.url.includes(part)) problems.push(`${at}: the shared address ${state.url} must not have ${part}`);
      if (!(state.drawn > 10_000)) problems.push(`${at}: only ${state.drawn} triangles were drawn`);
      if (args.screenshots) await page.screenshot({ path: join(args.screenshots, `${name}-${at.replace(/\W+/g, '-')}.png`) });
    };

    const from = Date.now();
    await page.goto(`${origin}/${query ? `?${query}` : ''}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
    await page.evaluate((ms) => Promise.race([
      window.__TEMPLE_APP__.ready, new Promise((_, fail) => { setTimeout(() => fail(new Error('The start took too long')), ms); }),
    ]), READY_MS);
    const ready = Date.now() - from;
    await check('start', start);
    for (const { does, run, ...after } of steps) {
      await page.evaluate((code) => new Function('app', `return (async () => { ${code} })()`)(window.__TEMPLE_APP__), run);
      await page.waitForTimeout(1500);
      await check(does, after);
    }
    return { problems, ready, count: scripts.size };
  } catch (error) {
    problems.push(`stopped: ${error.message}`);
    return { problems, ready: NaN, count: scripts.size };
  } finally {
    await browser.close();
  }
}

let failed = 0;
const bundled = INTERFACE.concat('volumePlume').filter((part) => [...preloaded].some(isScript(part)));
if (bundled.length) {
  failed++;
  console.log(`  FAIL  index.html preloads ${bundled.join(', ')}`);
}
for (const one of cases) {
  const { problems, ready, count } = await runCase(one);
  if (problems.length) failed++;
  console.log(`  ${problems.length ? 'FAIL' : 'PASS'}  ${one.name.padEnd(14)} ?${one.query}  ready in ${(ready / 1000).toFixed(1)} s, ${count} scripts, ${problems.length} problems`);
  for (const { does } of one.steps ?? []) console.log(`          then ${does}`);
  for (const problem of problems.slice(0, 12)) console.log(`        ${problem.slice(0, 700)}`);
}
server.close();
server.closeAllConnections();
console.log(failed ? `\n${failed} FAILED` : `\nALL ${cases.length} ADDRESSES OPEN WITHOUT ERRORS`);
process.exitCode = failed ? 1 : 0;
