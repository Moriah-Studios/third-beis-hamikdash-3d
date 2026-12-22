#!/usr/bin/env node
/**
 * Starts the offline build of the app (`dist-native/`) in a browser as an Android phone in airplane mode would.
 *
 * No server runs. The files answer at https://localhost, the way Capacitor serves them inside the app, and every request
 * to another host is stopped. `window.Capacitor` is a stand-in that writes down each call. The test fails on a console
 * error, a page error, a local file that is not found, a request to a host other than mikdash.app, or anything that the
 * Content-Security-Policy stops.
 *
 * Usage (after `npm run build:native`):
 *   node scripts/test-native-offline.mjs [--dist dist-native] [--quality ultra_low,medium] [--screenshots <folder>]
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { mkdir, realpath } from 'node:fs/promises';
import { homedir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const APP = 'https://localhost';
const API = 'https://mikdash.app';
const READY_MS = 240_000;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg',
  '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json',
};

const { values: args } = parseArgs({
  options: {
    dist: { type: 'string', default: 'dist-native' },
    quality: { type: 'string', default: 'ultra_low,medium' },
    screenshots: { type: 'string' },
  },
});
const dist = resolve(import.meta.dirname, '..', args.dist);
if (!existsSync(join(dist, 'index.html'))) throw new Error(`${dist} has no index.html. Run "npm run build:native" first.`);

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

/** Runs in the page before its first script: an Android WebView with the Capacitor bridge. */
function androidWebView() {
  const seen = { calls: [], violations: [], listeners: {} };
  Object.defineProperty(window, '__native', { value: seen });
  document.addEventListener('securitypolicyviolation', (event) => {
    seen.violations.push(`${event.violatedDirective} stopped ${event.blockedURI || 'inline code'} (${event.sourceFile}:${event.lineNumber})`);
  });
  // An Android WebView has neither.
  delete window.speechSynthesis;
  delete Navigator.prototype.share;
  const store = {};
  const answers = {
    'MikdashNative.isAvailable': () => ({ available: true, languages: ['en', 'he'] }),
    'MikdashNative.speak': () => ({ outcome: 'done' }),
    'MikdashNative.getSecureItem': ({ key }) => ({ value: store[key] ?? null }),
    'MikdashNative.setSecureItem': ({ key, value }) => { store[key] = value; },
    'MikdashNative.removeSecureItem': ({ key }) => { delete store[key]; },
  };
  const plugin = (name, methods) => Object.fromEntries(methods.map((method) => [method, async (options) => {
    seen.calls.push(`${name}.${method}`);
    return answers[`${name}.${method}`]?.(options ?? {});
  }]));
  window.Capacitor = {
    isNativePlatform: () => true,
    getPlatform: () => 'android',
    Plugins: {
      MikdashNative: plugin('MikdashNative', ['isAvailable', 'speak', 'stop', 'getSecureItem', 'setSecureItem', 'removeSecureItem', 'writeFile', 'saveOrShareFile', 'print']),
      App: { ...plugin('App', ['minimizeApp']), addListener: (event, fn) => { seen.listeners[event] = fn; } },
      Browser: plugin('Browser', ['open']),
      Haptics: plugin('Haptics', ['impact', 'notification']),
      Share: plugin('Share', ['share']),
    },
  };
}

/** A page of the app, with a record of everything that went wrong in it. */
async function openApp(browser) {
  const context = await browser.newContext({
    viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: 'allow',
  });
  const problems = [];
  const stopped = new Set();
  const served = new Set();
  await context.addInitScript(androidWebView);
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== APP) {
      stopped.add(url.href);
      if (url.origin !== API) problems.push(`request to another host: ${url.href}`);
      return route.abort('internetdisconnected');
    }
    // As the local server of Capacitor: an address without a file extension gets index.html.
    const path = decodeURIComponent(url.pathname);
    const file = resolve(dist, `.${path.split('/').at(-1).includes('.') ? path : '/index.html'}`);
    if (!file.startsWith(dist + sep) || !existsSync(file) || !statSync(file).isFile()) {
      problems.push(`not in the app: ${path}`);
      return route.fulfill({ status: 404, body: '' });
    }
    served.add(path);
    return route.fulfill({ status: 200, contentType: TYPES[extname(file)] ?? 'application/octet-stream', body: readFileSync(file) });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  page.on('pageerror', (error) => problems.push(`page error: ${error.stack ?? error.message}`));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    // The browser itself reports each stopped call to mikdash.app. Without a network that is expected.
    const from = message.location().url;
    if (message.text().startsWith('Failed to load resource') && from.startsWith(`${API}/`)) return;
    problems.push(`console error: ${message.text()} (${from})`);
  });
  page.on('requestfailed', (request) => {
    // Leaving a page stops what it was still loading.
    if (request.url().startsWith(APP) && request.failure()?.errorText !== 'net::ERR_ABORTED') problems.push(`failed: ${request.url()} ${request.failure()?.errorText}`);
  });
  const violations = async () => { for (const text of await page.evaluate(() => window.__native.violations.splice(0))) problems.push(`policy: ${text}`); };
  const check = async (step) => {
    await violations();
    assert.deepEqual(problems, [], `${step}:\n  ${problems.join('\n  ')}`);
  };
  const back = () => page.evaluate(() => { window.__native.listeners.backButton({ canGoBack: false }); });
  const calls = (name) => page.evaluate((wanted) => window.__native.calls.filter((call) => call === wanted).length, name);
  return { context, page, stopped, served, check, back, calls };
}

const waitReady = (page) => page.waitForFunction(() => document.body.classList.contains('is-ready') || document.body.classList.contains('is-failed'), null, { timeout: READY_MS });

async function testFirstStart(browser, quality) {
  const app = await openApp(browser);
  const { page, check, back, calls, served, stopped } = app;
  const started = Date.now();
  await page.goto(`${APP}/?quality=${quality}`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-loader-enter]').waitFor();

  // Before the scene: the legal links open over the page, and Back closes them.
  await page.locator('#loader-license a[href*="privacy"]').click();
  await page.frameLocator('dialog iframe').locator('h1').first().waitFor();
  await back();
  await page.waitForFunction(() => !document.querySelector('dialog'));
  assert.equal(await calls('App.minimizeApp'), 0, 'Back closed the privacy policy and nothing else');
  // With nothing open, Back leaves the app. It does not start the scene, as Escape does.
  await back();
  await page.waitForFunction(() => window.__native.calls.includes('App.minimizeApp'));
  assert.equal(await page.evaluate(() => document.body.classList.contains('is-ready')), false);
  await check(`${quality}, opening screen`);

  await page.locator('[data-loader-enter]').click();
  await waitReady(page);
  assert.equal(await page.evaluate(() => document.body.classList.contains('is-failed')), false, 'the scene starts without a network');
  const seconds = ((Date.now() - started) / 1000).toFixed(0);
  assert.equal(await page.evaluate(() => document.querySelector('#app canvas').getContext('webgl2') instanceof WebGL2RenderingContext), true, 'the scene uses WebGL 2');
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0, 'the app has no service worker');

  // Back closes one window at a time, and then leaves.
  await page.evaluate(() => { window.__native.calls.length = 0; });
  const drawer = page.locator('.src-panel[data-panel="settings"]');
  await page.evaluate(() => document.querySelector('[data-rail="settings"], [data-tab="settings"]').click());
  await drawer.waitFor({ state: 'visible' });
  await back();
  await drawer.waitFor({ state: 'hidden' });
  assert.equal(await calls('App.minimizeApp'), 0, 'Back closed the settings and did not leave the app');
  await page.waitForTimeout(4000);
  if (args.screenshots) {
    await mkdir(args.screenshots, { recursive: true });
    // A picture can take minutes when the processor draws the scene. It is not part of the test.
    await page.screenshot({ path: join(args.screenshots, `native-${quality}.png`) }).catch(() => console.log(`    no screenshot of ${quality}: too slow here`));
  }
  await check(`${quality}, scene`);
  assert.equal([...stopped].every((url) => url.startsWith(`${API}/`)), true);
  console.log(`ok  first start without a network, quality ${quality}: ready after ${seconds} s, ${served.size} local files, 0 errors, calls to mikdash.app stopped: ${stopped.size}`);
  await app.context.close();
}

/** The legal pages over the feedback window, with a keyboard: Tab stays inside, Escape closes one window only. */
async function testLegalViewer(browser, lang, titles) {
  const app = await openApp(browser);
  const { page, check, back } = app;
  await page.goto(`${APP}/?quality=ultra_low&era=bayis_shlishi&lang=${lang}`, { waitUntil: 'domcontentloaded' });
  await waitReady(page);
  await page.evaluate(() => document.querySelector('[data-ref="feedback"]').click());
  const link = (name) => page.locator(`.fb-modal .fb-legal-links a[href="/${name}"]`);
  await link('privacy').waitFor();
  const dialog = page.locator('dialog[open]');
  const inside = page.frameLocator('dialog iframe');
  /** Where the focus is: `button`, `text`, the address of a link in the document, or `outside`. */
  const focus = () => page.evaluate(() => {
    const active = document.activeElement;
    if (active?.matches('dialog button')) return 'button';
    if (!active?.matches('dialog iframe')) return 'outside';
    return active.contentDocument.activeElement?.closest('a')?.getAttribute('href') ?? 'text';
  });
  const title = async () => {
    assert.equal(await dialog.getAttribute('aria-labelledby'), 'legal-page-title');
    const [heading, frame] = await page.evaluate(() => [document.querySelector('#legal-page-title').textContent, document.querySelector('dialog iframe').title]);
    assert.equal(frame, heading);
    return heading;
  };
  const open = async (name) => {
    await link(name).focus();
    await page.keyboard.press('Enter');
    await inside.locator('h1').waitFor();
    assert.equal(await focus(), 'button');
  };
  const onlyFeedbackIsOpen = async (name) => {
    await page.waitForFunction(() => !document.querySelector('dialog'));
    assert.equal(await page.locator('.fb-modal').isVisible(), true, 'the feedback window stays open');
    await page.waitForFunction((href) => document.activeElement?.getAttribute('href') === href, `/${name}`);
  };

  await open('privacy');
  assert.equal(await title(), titles[0]);
  assert.equal(await dialog.getAttribute('dir'), lang === 'he' ? 'rtl' : 'ltr');
  // Forward through every link and around, and back.
  const links = await inside.locator('a[href]').evaluateAll((all) => all.map((one) => one.getAttribute('href')));
  const round = ['text', ...links, 'button'];
  for (const place of [...round, ...round]) {
    await page.keyboard.press('Tab');
    assert.equal(await focus(), place, `Tab goes ${round.join(' > ')}`);
  }
  for (const place of [...links].reverse().concat('button')) {
    await page.keyboard.press('Shift+Tab');
    assert.equal(await focus(), place, 'Shift+Tab goes the other way');
  }
  // Large enough to tap, readable, and scrolling stays in the window.
  const sizes = await page.evaluate(() => {
    const button = document.querySelector('dialog button');
    const { contentDocument: inner, contentWindow: view } = document.querySelector('dialog iframe');
    const style = getComputedStyle(button);
    return {
      targets: [button, ...inner.querySelectorAll('nav a')].map((target) => { const { width, height } = target.getBoundingClientRect(); return Math.min(width, height); }),
      font: [style.fontWeight, parseFloat(style.fontSize), style.fontFamily === getComputedStyle(document.querySelector('dialog')).fontFamily],
      overscroll: [getComputedStyle(document.querySelector('dialog')).overscrollBehaviorY, view.getComputedStyle(inner.documentElement).overscrollBehaviorY, view.getComputedStyle(inner.body).overscrollBehaviorY],
    };
  });
  assert.ok(sizes.targets.length === 4 && sizes.targets.every((size) => size >= 44), `touch targets: ${sizes.targets}`);
  assert.ok(sizes.font[0] === '600' && sizes.font[1] >= 14 && sizes.font[2], `button font: ${sizes.font}`);
  assert.deepEqual(sizes.overscroll, ['contain', 'contain', 'contain']);
  if (args.screenshots) {
    await mkdir(args.screenshots, { recursive: true });
    await page.screenshot({ path: join(args.screenshots, `legal-${lang}.png`) }).catch(() => {});
  }

  // Escape on the button closes the legal page only. The second one closes the feedback window.
  await page.keyboard.press('Escape');
  await onlyFeedbackIsOpen('privacy');

  // The title follows the document, and Escape works while reading.
  await open('terms');
  assert.equal(await title(), titles[1]);
  await inside.locator('nav a[href^="/privacy"]').click();
  await page.waitForFunction((text) => document.querySelector('dialog iframe').title === text, titles[0]);
  assert.equal(await title(), titles[0]);
  await inside.locator('nav a[href^="/license"]').click();
  await page.waitForFunction((text) => document.querySelector('dialog iframe').title === text, titles[2]);
  assert.equal(await title(), titles[2]);
  assert.notEqual(await focus(), 'outside');
  await page.keyboard.press('Escape');
  await onlyFeedbackIsOpen('terms');

  // Back closes one window at a time as well.
  await open('terms');
  await back();
  await onlyFeedbackIsOpen('terms');
  await page.keyboard.press('Escape');
  await page.locator('.fb-modal').waitFor({ state: 'hidden' });
  await check(`legal pages over the feedback window, ${lang}`);
  console.log(`ok  legal pages over the feedback window (${lang}): Tab stays inside, Escape and Back close one window, titles follow`);
  await app.context.close();
}

async function testLegalPages(browser) {
  const app = await openApp(browser);
  for (const [path, text] of [['/privacy.html', 'Privacy'], ['/terms.html', 'Terms'], ['/license.txt', 'GNU GENERAL PUBLIC LICENSE']]) {
    const answer = await app.page.goto(`${APP}${path}`);
    assert.equal(answer.status(), 200, path);
    assert.match(await app.page.locator('body').innerText(), new RegExp(text), path);
    await app.check(path);
  }
  console.log('ok  privacy policy, terms and license open without a network');
  await app.context.close();
}

const { chromium } = await loadPlaywright();
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
});
try {
  await testLegalPages(browser);
  await testLegalViewer(browser, 'en', ['Privacy Policy', 'Terms of Service', 'GNU GPL v3.0 License']);
  await testLegalViewer(browser, 'he', ['מדיניות פרטיות', 'תנאי שימוש', 'רישיון ציבורי כללי גנו גירסה 3']);
  for (const quality of args.quality.split(',')) await testFirstStart(browser, quality);
} finally {
  await browser.close();
}
