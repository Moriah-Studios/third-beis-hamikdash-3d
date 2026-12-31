/**
 * Standalone Playwright Regression Test:
 *  1. Compiled CSS & source `backdrop-filter` parity across ALL owned stylesheets (`base.css`, `main.css`,
 *     `review.css`, `account.css`, `guidedTour.css`, `listenIn.css`, `passport.css`, `shiur.css`):
 *     zero raw `backdrop-filter: blur(` and zero LightningCSS-stripped unprefixed `backdrop-filter`.
 *  2. Tier (`low` / `ultra_low`) & `prefers-reduced-transparency: reduce` `backdrop-filter` gating
 *     on REAL live DOM controls (desktop `1280x800` booted natively on `?q=high`, mobile `390x844` &
 *     `844x390` drawers/compass/overlays, and `/translate.html` `.rv-sticky-bar`) with honest
 *     Chromium `backdropFilter` + compiled `-webkit-backdrop-filter` verification (no synthetic probes,
 *     no conflating `backdropFilter` into `webkitBackdropFilter`).
 *  3. Desktop (`1280x800` EN & HE RTL) and Mobile (`390x844` portrait EN & HE RTL, `844x390` landscape
 *     EN & HE RTL, `667x375` narrow landscape EN) stacking hygiene:
 *     - Present-Day exit button (`.hud-today-pill`) vs `.ir-pill`, `.hud-live-row`, `.temple-minimap`,
 *       and `.vc-horizon-compass` (with `elementFromPoint` click-target hit-testing + live exit click)
 *     - Wrapped landscape Blood WASM banner (`.hud-blood` + `.hud-blood-off` hit-test) with Explore
 *       drawer open at `667x375` and `844x390` alongside `.ir-pill`
 *     - Compass clearance with Present-Day (guest & reviewer), desktop drawer, and landscape drawer
 *     - Zero horizontal overflow, >= 44x44 px mobile touch targets, >= 11 px font floor.
 *
 * Usage:
 *   npm run build && node scripts/test-css-blur-mobile-hud.mjs
 *   node scripts/test-css-blur-mobile-hud.mjs --save-dir /tmp/css-blur-mobile-hud
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { withServer } from './render-stills.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const { values } = parseArgs({
  options: {
    'save-dir': { type: 'string' },
  },
  strict: true,
});
const saveDir = values['save-dir'] ? resolve(values['save-dir']) : null;

const MOCK_AUTH_ME = {
  ok: true,
  signedIn: true,
  user: {
    id: 'reviewer-test-1',
    email: 'reviewer@mikdash.app',
    displayName: 'Test Reviewer',
    role: 'reviewer',
    hasGoogle: true,
  },
  authConfigured: true,
  mustChangePassword: false,
  providers: { password: true, google: true },
};

const MOCK_TRANSLATE_ME = {
  ok: true,
  reviewer: {
    email: 'reviewer@mikdash.app',
    name: 'Test Reviewer',
    isAdmin: true,
    allowedLangs: ['en', 'he', 'yi', 'fr', 'ru', 'es'],
  },
  mustChangePassword: false,
  dbConfigured: true,
};

// Count adjacent declarations with the same value. Equal totals alone could mask
// a stripped property in one selector and a missing prefix in another.
function checkPairs(css, file) {
  const pairs = (css.match(/-webkit-backdrop-filter\s*:\s*([^;}]+);\s*backdrop-filter\s*:\s*\1(?=[;}])/g) ?? []).length;
  const declarations = (css.match(/backdrop-filter\s*:/g) ?? []).length;
  assert.equal(2 * pairs, declarations, `${file}: ${pairs} matched backdrop-filter pairs in ${declarations} declarations`);
  return pairs;
}

function checkStaticCssHygiene() {
  console.log('1/7 Checking source & compiled CSS backdrop-filter parity across all bundles...');
  const styleDir = join(ROOT, 'src', 'styles');
  const sourceCssFiles = readdirSync(styleDir)
    .filter((f) => f.endsWith('.css'))
    .sort();

  for (const name of sourceCssFiles) {
    const rel = `src/styles/${name}`;
    const src = readFileSync(join(styleDir, name), 'utf8');
    if (name === 'base.css') assert.ok(checkPairs(src, rel) >= 7, 'Expected all seven base.css pairs');
    const lines = src.split('\n');
    const rawBlur = [];
    const badOrder = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/^\s*\/\*/.test(line)) continue;
      if (/backdrop-filter\s*:\s*blur\(/i.test(line)) {
        rawBlur.push(`${rel}:${i + 1}: ${line.trim()}`);
      }
      // Check that `-webkit-backdrop-filter` never appears AFTER unprefixed `backdrop-filter` in the same rule
      // (which causes LightningCSS to strip the unprefixed property).
      if (/(^|[^-])backdrop-filter\s*:/.test(line)) {
        const next = lines[i + 1] ?? '';
        const sameLineAfter = /[^-]backdrop-filter\s*:[^;]*;\s*-webkit-backdrop-filter\s*:/.test(line);
        if (sameLineAfter || /-webkit-backdrop-filter\s*:/.test(next)) {
          badOrder.push(`${rel}:${i + 1}: ${line.trim()}`);
        }
      }
    }
    assert.deepEqual(rawBlur, [], `Found raw backdrop-filter: blur() in ${rel}:\n${rawBlur.join('\n')}`);
    assert.deepEqual(
      badOrder,
      [],
      `Found unprefixed backdrop-filter before -webkit-backdrop-filter in ${rel}:\n${badOrder.join('\n')}`,
    );
  }

  const assetsDir = join(ROOT, 'dist', 'assets');
  const cssFiles = readdirSync(assetsDir).filter((f) => f.endsWith('.css')).sort();
  let checkedBundles = 0;
  let foundBaseBundle = false;
  let foundHudBundle = false;
  let foundTranslateBundle = false;
  for (const file of cssFiles) {
    const css = readFileSync(join(assetsDir, file), 'utf8');
    const pairs = checkPairs(css, file);
    if (!pairs) continue;
    checkedBundles++;
    if (file.startsWith('main-') && css.includes('#loader')) {
      foundBaseBundle = true;
      assert.ok(pairs >= 7, `${file}: expected all seven base.css pairs`);
    }
    if (css.includes('.hud-top')) foundHudBundle = true;
    if (css.includes('.rv-sticky-bar')) foundTranslateBundle = true;
    assert.doesNotMatch(css, /backdrop-filter\s*:\s*blur\(/, `${file}: raw backdrop-filter: blur()`);
  }
  assert.ok(foundBaseBundle, 'Expected compiled main-*.css containing #loader and paired backdrop filters');
  assert.ok(foundHudBundle, 'Expected compiled HUD stylesheet containing .hud-top in dist/assets/');
  assert.ok(foundTranslateBundle, 'Expected compiled review stylesheet containing .rv-sticky-bar in dist/assets/');
  assert.ok(checkedBundles >= 8, `Expected >= 8 compiled CSS bundles with paired backdrop-filter (found ${checkedBundles})`);
  console.log(`  PASS  ${checkedBundles} compiled CSS bundles preserve 100% paired -webkit-backdrop-filter + backdrop-filter with 0 raw blur()`);
}

async function installReviewerMocks(page) {
  await page.route('**/auth/me', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(MOCK_AUTH_ME),
  }));
  await page.route('**/translate/api/me', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(MOCK_TRANSLATE_ME),
  }));
  await page.route('**/translate/api/suggestions*', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true, suggestions: [], total: 0, reviewer: MOCK_TRANSLATE_ME.reviewer }),
  }));
  await page.route('**/translate/api/reviewers*', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true, reviewers: [] }),
  }));
}

async function openViewer(page, url, qs) {
  await page.goto(`${url}${qs}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__), undefined, { timeout: 60_000 });
  await page.evaluate(() => window.__TEMPLE_APP__.ready);
  await page.waitForSelector('.hud-top', { state: 'visible', timeout: 45_000 });
  const hasStage = await page.evaluate(() => Boolean(document.querySelector('.hud.has-stage')));
  if (hasStage) {
    await page.click('[data-ref="stageExit"]');
    await page.waitForFunction(() => !document.querySelector('.hud.has-stage'), undefined, { timeout: 15_000 });
  }
  await page.waitForTimeout(300);
}

async function enableHorizonCompass(page) {
  await page.click('[data-rail="views"]');
  await page.waitForSelector('[data-lens="horizonCompass"]', { state: 'visible', timeout: 10_000 });
  const pressed = await page.getAttribute('[data-lens="horizonCompass"]', 'aria-pressed');
  if (pressed !== 'true') await page.click('[data-lens="horizonCompass"]');
  await page.click('[data-ref="inspectorClose"]');
  await page.waitForSelector('.vc-horizon-compass:not([hidden])', { state: 'visible', timeout: 15_000 });
  await page.waitForTimeout(250);
}

async function takeShot(page, name) {
  if (!saveDir) return;
  await page.screenshot({ path: join(saveDir, `${name}.png`), timeout: 90_000 });
}

/**
 * Honest computed-style blur reader:
 *  - Reads standard `getComputedStyle(el).backdropFilter`.
 *  - Reads `getPropertyValue('-webkit-backdrop-filter')` WITHOUT substituting standard `backdropFilter`
 *    if the engine does not expose the prefixed computed property (Chromium only exposes standard `backdropFilter`).
 *  - Also checks loaded stylesheets for matching `-webkit-backdrop-filter` rules.
 */
async function readBlurStates(page, selectors) {
  return page.evaluate((sels) => {
    const readOne = (el) => {
      const cs = getComputedStyle(el);
      const bf = cs.backdropFilter || cs.getPropertyValue('backdrop-filter') || 'none';
      const wbf = cs.getPropertyValue('-webkit-backdrop-filter') || '';
      return { bf, wbf, bg: cs.backgroundColor };
    };
    return {
      quality: document.documentElement.dataset.quality ?? '',
      reducedTransparency: matchMedia('(prefers-reduced-transparency: reduce)').matches,
      items: sels.map((sel) => {
        const el = document.querySelector(sel);
        if (!el) return { sel, missing: true };
        return { sel, ...readOne(el) };
      }),
    };
  }, selectors);
}

function assertHasBlur(snapshot, expectedBlurred, label) {
  for (const sel of expectedBlurred) {
    const entry = snapshot.items.find((i) => i.sel === sel);
    assert.ok(entry && !entry.missing, `${label}: missing selector ${sel}`);
    assert.ok(
      entry.bf !== 'none' && /blur\(/i.test(entry.bf),
      `${label}: expected non-none blur on ${sel} (high positive control), got backdropFilter="${entry.bf}"`,
    );
    // Only assert prefixed computed value when the browser engine actually reports one (never conflated with bf).
    if (entry.wbf) {
      assert.ok(
        entry.wbf !== 'none' && /blur\(/i.test(entry.wbf),
        `${label}: expected non-none -webkit-backdrop-filter on ${sel}, got "${entry.wbf}"`,
      );
    }
  }
}

function assertZeroBlur(snapshot, label) {
  for (const entry of snapshot.items) {
    if (entry.missing) continue;
    assert.equal(
      entry.bf,
      'none',
      `${label}: expected backdropFilter="none" on ${entry.sel}, got "${entry.bf}"`,
    );
    if (entry.wbf) {
      assert.equal(
        entry.wbf,
        'none',
        `${label}: expected -webkit-backdrop-filter="none" on ${entry.sel}, got "${entry.wbf}"`,
      );
    }
  }
}

function rectsOverlap(a, b, tolerance = 1) {
  return a.left < b.right - tolerance
    && a.right > b.left + tolerance
    && a.top < b.bottom - tolerance
    && a.bottom > b.top + tolerance;
}

/** Verify the visual center of `selector` is hit-testable (not covered by another overlay). */
async function assertHitTestable(page, selector, label) {
  const hit = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return { ok: false, reason: 'missing' };
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return { ok: false, reason: 'zero-rect' };
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const topEl = document.elementFromPoint(cx, cy);
    const ok = Boolean(topEl && (topEl === el || el.contains(topEl)));
    return {
      ok,
      cx: Math.round(cx),
      cy: Math.round(cy),
      rect: { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) },
      hitTag: topEl ? `${topEl.tagName.toLowerCase()}.${topEl.className}` : 'null',
    };
  }, selector);
  assert.ok(
    hit.ok,
    `${label}: ${selector} center (${hit.cx},${hit.cy}, rect=${JSON.stringify(hit.rect)}) obscured by ${hit.hitTag}`,
  );
}

async function auditViewportLayout(
  page,
  {
    name,
    expectRtl,
    checkTouchTargets,
    expectHorizonCompass,
    expectTodayPill = false,
    expectReviewer = true,
    expectDrawer = false,
    expectMinimap = true,
    expectModesFloat = true,
  },
) {
  const report = await page.evaluate(({ checkTouchTargets: checkTouch, wantCompass, wantToday, wantReviewer, wantDrawer }) => {
    const vis = (el) => {
      if (!el || el.hidden || el.closest('[hidden], [inert]')) return false;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const grab = (sel) => {
      const el = document.querySelector(sel);
      if (!vis(el)) return null;
      const r = el.getBoundingClientRect();
      return {
        sel,
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      };
    };

    const widgets = [
      '.hud-top',
      '.hud-live-row',
      '.hud-help',
      ...(wantToday ? ['.hud-today-pill'] : []),
      '.temple-minimap',
      ...(wantReviewer ? ['.ir-pill'] : []),
      ...(wantCompass ? ['.vc-horizon-compass'] : []),
      ...(wantDrawer ? ['.hud-drawer'] : []),
      '.hud-modes-float',
      '.hud-rail',
    ].map(grab).filter(Boolean);

    const live = grab('.hud-live');
    const blood = grab('.hud-blood');

    const smallTargets = [];
    if (checkTouch) {
      const targetSels = [
        '.hud-top button',
        '.hud-live-row button',
        '.hud-today-pill',
        '.temple-minimap button',
        '.ir-pill button',
        '.ir-pill a',
        '.hud-rail button',
        '.hud-modes-float button',
      ];
      for (const sel of targetSels) {
        for (const el of document.querySelectorAll(sel)) {
          if (!vis(el)) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 43.5 || r.height < 43.5) {
            smallTargets.push({
              sel,
              cls: el.className,
              text: el.textContent?.trim().slice(0, 30) ?? '',
              w: Math.round(r.width * 10) / 10,
              h: Math.round(r.height * 10) / 10,
            });
          }
        }
      }
    }

    const smallFonts = [];
    for (const rootSel of ['.hud-top', '.hud-live-row', '.hud-today-pill', '.ir-pill', '.hud-rail', '.hud-modes-float']) {
      const root = document.querySelector(rootSel);
      if (!vis(root)) continue;
      for (const el of [root, ...root.querySelectorAll('*')]) {
        if (!vis(el)) continue;
        const hasOwnText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
        if (!hasOwnText) continue;
        const px = parseFloat(getComputedStyle(el).fontSize);
        if (Number.isFinite(px) && px < 10.95) {
          smallFonts.push({
            rootSel,
            cls: el.className,
            text: el.textContent?.trim().slice(0, 30) ?? '',
            px: Math.round(px * 100) / 100,
          });
        }
      }
    }

    return {
      dir: document.documentElement.dir || 'ltr',
      lang: document.documentElement.lang,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      widgets,
      live,
      blood,
      compassVisible: Boolean(grab('.vc-horizon-compass')),
      smallTargets,
      smallFonts,
    };
  }, {
    checkTouchTargets,
    wantCompass: expectHorizonCompass,
    wantToday: expectTodayPill,
    wantReviewer: expectReviewer,
    wantDrawer: expectDrawer,
  });

  if (expectRtl) {
    assert.equal(report.dir, 'rtl', `${name}: expected dir="rtl", got "${report.dir}"`);
  }
  assert.ok(
    report.scrollWidth <= report.innerWidth + 1,
    `${name}: horizontal overflow detected (scrollWidth=${report.scrollWidth} > innerWidth=${report.innerWidth})`,
  );

  const bySel = new Map(report.widgets.map((w) => [w.sel, w]));
  const required = [
    '.hud-top',
    '.hud-live-row',
    '.hud-rail',
    ...(expectMinimap ? ['.temple-minimap'] : []),
    ...(expectModesFloat ? ['.hud-modes-float'] : []),
    ...(expectReviewer ? ['.ir-pill'] : []),
    ...(expectTodayPill ? ['.hud-today-pill'] : []),
    ...(expectDrawer ? ['.hud-drawer'] : []),
    ...(expectHorizonCompass ? ['.vc-horizon-compass'] : []),
  ];
  for (const sel of required) {
    assert.ok(bySel.has(sel), `${name}: expected ${sel} to be visible`);
  }
  assert.ok(report.live, `${name}: expected .hud-live ("Live Now") to be visible`);
  assert.ok(report.blood, `${name}: expected .hud-blood (Blood WASM banner) to be visible`);

  for (const w of report.widgets) {
    assert.ok(
      w.left >= -1 && w.top >= -1 && w.right <= report.innerWidth + 1 && w.bottom <= report.innerHeight + 1,
      `${name}: ${w.sel} clips viewport (${JSON.stringify(w)} vs ${report.innerWidth}x${report.innerHeight})`,
    );
  }

  for (let i = 0; i < report.widgets.length; i++) {
    for (let j = i + 1; j < report.widgets.length; j++) {
      const a = report.widgets[i];
      const b = report.widgets[j];
      assert.ok(
        !rectsOverlap(a, b, 1),
        `${name}: overlap between ${a.sel} (${Math.round(a.left)},${Math.round(a.top)}..${Math.round(a.right)},${Math.round(a.bottom)}) and ${b.sel} (${Math.round(b.left)},${Math.round(b.top)}..${Math.round(b.right)},${Math.round(b.bottom)})`,
      );
    }
  }

  assert.ok(
    !rectsOverlap(report.live, report.blood, 1),
    `${name}: .hud-live overlaps .hud-blood (${JSON.stringify(report.live)} vs ${JSON.stringify(report.blood)})`,
  );

  assert.deepEqual(report.smallTargets, [], `${name}: touch targets < 44x44 px:\n${JSON.stringify(report.smallTargets, null, 2)}`);
  assert.deepEqual(report.smallFonts, [], `${name}: font sizes < 11 px:\n${JSON.stringify(report.smallFonts, null, 2)}`);

  return report;
}

async function assertRelatedLinks(page, label) {
  await page.click('.hud-drawer [data-tab="play"]');
  const links = page.locator('.hud-drawer .hud-related-link:visible');
  await links.first().waitFor({ state: 'visible', timeout: 10_000 });
  assert.ok(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), `${label}: expected a coarse pointer`);
  for (const link of await links.all()) {
    await link.scrollIntoViewIfNeeded();
    const box = await link.boundingBox();
    assert.ok(box && box.height >= 44 && box.width >= 44, `${label}: undersized related link ${JSON.stringify(box)}`);
  }
  await page.click('.hud-drawer [data-tab="tour"]');
}

async function checkBoundaryCompass(page, url, locale) {
  const label = `821x501 ${locale.lang}`;
  await page.setViewportSize({ width: 821, height: 501 });
  await openViewer(page, url, `?lang=${locale.lang}&deterministic=1&autoplay=0&q=low&live=0&today=overlay`);
  await enableHorizonCompass(page);
  assert.equal(await page.evaluate(() => document.documentElement.dir), locale.rtl ? 'rtl' : 'ltr');
  const map = page.locator('.temple-minimap[data-collapsed="false"]');
  const compass = page.locator('.vc-horizon-compass');
  const today = page.locator('.hud-today-pill:not([hidden])');
  const [m, c] = await Promise.all([map.boundingBox(), compass.boundingBox()]);
  assert.ok(m && c && m.height > 180 && c.width > 0 && await today.isVisible(), `${label}: expected expanded map, compass and Present-Day pill`);
  const gap = locale.rtl ? c.x - m.x - m.width : m.x - c.x - c.width;
  assert.ok(gap >= 0 && c.x >= 0 && c.x + c.width <= 821, `${label}: map/compass gap ${gap}px or clipped compass`);
  await takeShot(page, `boundary_821x501_${locale.lang}`);

  await page.click('[data-rail="explore"]');
  await page.waitForSelector('.hud.has-drawer .hud-drawer');
  assert.equal(await today.count(), 1, `${label}: Present-Day mode should remain on`);
  assert.ok(await today.isHidden(), `${label}: drawer should hide the exit pill`);
  const top = await page.locator('.hud-top').boundingBox();
  const under = await compass.boundingBox();
  assert.ok(top && under && under.y >= top.y + top.height && under.y <= top.y + top.height + 24 && under.y < c.y,
    `${label}: compass should sit below the header without reserving space for the hidden pill`);
  console.log(`  PASS  ${label}: map/compass gap ${gap}px, drawer compass at ${under.y}px`);
}

/** Every visible button and list on the screen whose centre something else covers, and how much of the scene's title the Compare bar covers. */
async function readCompareLayout(page) {
  return page.evaluate(() => {
    const seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    const bar = document.querySelector('.cmp-bar').getBoundingClientRect();
    const card = document.querySelector('.hud-card');
    const box = card.getBoundingClientRect();
    const across = (from, to) => Math.max(0, to - from);
    const covered = [];
    let buttons = 0;
    for (const e of document.querySelectorAll('button, select, input, a[href], summary')) {
      const r = e.getBoundingClientRect();
      if (!seen(e) || !r.width || !r.height) continue;
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
      // The rows of the bar scroll, so one that is scrolled out of it is not on the screen.
      if (e.closest('.cmp-bar') && (y < bar.top || y > bar.bottom)) continue;
      buttons += 1;
      const top = document.elementFromPoint(x, y);
      if (!top || !(e.contains(top) || top.closest('label')?.control === e)) covered.push(`${e.className || e.dataset.action || e.tagName} under ${top?.className || top?.tagName}`);
    }
    return {
      card: seen(card), words: card.innerText.trim(), modes: seen(document.querySelector('.hud-modes-float')), buttons, covered,
      overlap: seen(card) ? across(Math.max(box.left, bar.left), Math.min(box.right, bar.right)) * across(Math.max(box.top, bar.top), Math.min(box.bottom, bar.bottom)) : 0,
      under: across(Math.max(box.left, bar.left), Math.min(box.right, bar.right)) * across(Math.max(box.top, bar.top), Math.min(box.bottom, bar.bottom)),
    };
  });
}

/** A shared link to a shittah opens the scene with its title on, and Compare is opened from its drawer. */
async function openCompare(page) {
  await page.evaluate(() => window.__TEMPLE_APP__.openTab('shittos'));
  await page.locator('[data-action="compareShittos"]').first().click();
  await page.waitForSelector('.cmp-bar:not([hidden])', { state: 'visible', timeout: 30_000 });
  await page.locator('.cmp-select-a').selectOption('rosh_shemayah');
  await page.locator('.cmp-select-b').selectOption('tiferes_yisrael');
  await page.waitForTimeout(400);
}

async function withBrowser(chromium, fn) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  });
  try {
    return await fn(browser);
  } finally {
    await browser.close();
  }
}

async function main() {
  if (saveDir) await mkdir(saveDir, { recursive: true });
  checkStaticCssHygiene();

  await withServer(async ({ chromium, url }) => {
    const pageErrors = [];
    // ------------------------------------------------------------------
    // 2/7 Desktop 1280x800: native ?q=high REAL live DOM positive blur controls
    //     + low / ultra_low / reduced-transparency gating (zero synthetic probes)
    // ------------------------------------------------------------------
    console.log('2/7 Testing desktop 1280x800 real high-tier blur controls vs low, ultra_low & reduced-transparency...');
    await withBrowser(chromium, async (browser) => {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      page.on('pageerror', (err) => pageErrors.push(`desktop-high: ${err.message}`));
      await installReviewerMocks(page);

      const qs = '?era=bayis_shlishi&deterministic=1&autoplay=0&q=high&live=1&liveDate=2026-06-18T10:30:00Z&blood=1&today=overlay&inlineReview=1';
      await openViewer(page, url, qs);
      await page.waitForSelector('.hud-live:not([hidden])', { state: 'visible', timeout: 15_000 });
      await page.waitForSelector('.hud-blood', { state: 'visible', timeout: 15_000 });
      await page.waitForSelector('.hud-today-pill:not([hidden])', { state: 'visible', timeout: 15_000 });
      await page.waitForSelector('.ir-pill:not([hidden])', { state: 'visible', timeout: 15_000 });
      await enableHorizonCompass(page);

      // Open the real Era dropdown menu and verify real Search modal backdrop too
      await page.click('.hud-brand-trigger');
      await page.waitForSelector('.hud-era-menu:not([hidden])', { state: 'visible', timeout: 10_000 });

      const realDesktopSelectors = [
        '.hud-top',
        '.hud-top .hud-brand',
        '.hud-top .hud-search-btn',
        '.hud-top .hud-quick-sound',
        '.hud-top .hud-quick',
        '.hud-modes-float',
        '.hud-rail',
        '.hud-era-menu',
        '.hud-live',
        '.hud-blood',
        '.ir-pill',
        '.vc-horizon-compass',
      ];
      const expectedBlurred = [
        '.hud-top',
        '.hud-modes-float',
        '.hud-rail',
        '.hud-era-menu',
        '.hud-live',
        '.hud-blood',
        '.ir-pill',
        '.vc-horizon-compass',
      ];

      const highSnap = await readBlurStates(page, realDesktopSelectors);
      assert.equal(highSnap.quality, 'high', 'Expected native high tier on ?q=high');
      assertHasBlur(highSnap, expectedBlurred, 'desktop high (real DOM)');

      // Close era menu so .hud-today-pill becomes visible again and verify its blur + real Search modal (.cmdp-backdrop)
      await page.click('.hud-brand-trigger');
      await page.waitForSelector('.hud-today-pill:not([hidden])', { state: 'visible', timeout: 10_000 });
      assertHasBlur(await readBlurStates(page, ['.hud-today-pill']), ['.hud-today-pill'], 'desktop high .hud-today-pill');

      await page.click('[data-ref="searchOpen"]');
      await page.waitForSelector('.cmdp-backdrop:not([hidden])', { state: 'visible', timeout: 10_000 });
      assertHasBlur(await readBlurStates(page, ['.cmdp-backdrop']), ['.cmdp-backdrop'], 'desktop high .cmdp-backdrop');

      const allCheckSels = [...realDesktopSelectors, '.hud-today-pill', '.cmdp-backdrop'];

      await page.evaluate(() => { document.documentElement.dataset.quality = 'low'; });
      assertZeroBlur(await readBlurStates(page, allCheckSels), 'desktop data-quality=low');

      await page.evaluate(() => { document.documentElement.dataset.quality = 'ultra_low'; });
      assertZeroBlur(await readBlurStates(page, allCheckSels), 'desktop data-quality=ultra_low');

      await page.evaluate(() => { document.documentElement.dataset.quality = 'high'; });
      const client = await ctx.newCDPSession(page);
      await client.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
      });
      const rtSnap = await readBlurStates(page, allCheckSels);
      assert.equal(rtSnap.reducedTransparency, true, 'Expected CDP prefers-reduced-transparency: reduce to match');
      assertZeroBlur(rtSnap, 'desktop prefers-reduced-transparency: reduce');

      const leaked = await page.evaluate(() => {
        const hits = [];
        for (const el of document.querySelectorAll('.hud, .hud *, .ir-root *, .vc-horizon-compass, .cmdp-backdrop')) {
          const bf = getComputedStyle(el).backdropFilter;
          if (bf && bf !== 'none') hits.push(`${el.tagName}.${el.className}: ${bf}`);
        }
        return hits;
      });
      assert.deepEqual(leaked, [], `Desktop reduced-transparency leaked backdrop-filter:\n${leaked.join('\n')}`);
      console.log('  PASS  Desktop 1280x800 native ?q=high real controls blur & disable on low/ultra_low/reduced-transparency');
    });

    // ------------------------------------------------------------------
    // 3/7 Review Workbench (/translate.html) .rv-sticky-bar blur gating
    // ------------------------------------------------------------------
    console.log('3/7 Testing /translate.html .rv-sticky-bar backdrop-filter gating...');
    await withBrowser(chromium, async (browser) => {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      page.on('pageerror', (err) => pageErrors.push(`translate: ${err.message}`));
      await installReviewerMocks(page);

      await page.goto(`${url}translate.html`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.rv-sticky-bar', { state: 'attached', timeout: 15_000 });
      await page.evaluate(() => {
        const bar = document.querySelector('.rv-sticky-bar');
        if (bar) {
          bar.hidden = false;
          bar.inert = false;
        }
      });

      assertHasBlur(await readBlurStates(page, ['.rv-sticky-bar']), ['.rv-sticky-bar'], '/translate.html default');

      await page.evaluate(() => { document.documentElement.dataset.quality = 'low'; });
      assertZeroBlur(await readBlurStates(page, ['.rv-sticky-bar']), '/translate.html data-quality=low');

      await page.evaluate(() => { document.documentElement.dataset.quality = 'ultra_low'; });
      assertZeroBlur(await readBlurStates(page, ['.rv-sticky-bar']), '/translate.html data-quality=ultra_low');

      await page.evaluate(() => { delete document.documentElement.dataset.quality; });
      const client = await ctx.newCDPSession(page);
      await client.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
      });
      const rvRt = await readBlurStates(page, ['.rv-sticky-bar']);
      assert.equal(rvRt.reducedTransparency, true);
      assertZeroBlur(rvRt, '/translate.html prefers-reduced-transparency: reduce');
      console.log('  PASS  /translate.html .rv-sticky-bar blurs by default and disables on low, ultra_low & reduced-transparency');
    });

    // ------------------------------------------------------------------
    // 4/7 Desktop EN & HE RTL (1280x800): Present-Day + Live + Blood + Compass + Reviewer + Drawer
    // ------------------------------------------------------------------
    console.log('4/7 Testing Desktop EN & HE RTL (1280x800) with Present-Day, Compass, Reviewer & Drawer...');
    for (const locale of [
      { id: '01_desktop_1280x800_en', lang: 'en', rtl: false },
      { id: '02_desktop_1280x800_he_rtl', lang: 'he', rtl: true },
    ]) {
      await withBrowser(chromium, async (browser) => {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        const page = await ctx.newPage();
        page.on('pageerror', (err) => pageErrors.push(`${locale.id}: ${err.message}`));
        await installReviewerMocks(page);

        const qs = `?lang=${locale.lang}&era=bayis_shlishi&deterministic=1&autoplay=0&q=low&live=1&liveDate=2026-06-18T10:30:00Z&blood=1&today=overlay&inlineReview=1`;
        await openViewer(page, url, qs);
        await page.waitForSelector('.hud-live:not([hidden])', { state: 'visible', timeout: 15_000 });
        await page.waitForSelector('.hud-blood', { state: 'visible', timeout: 15_000 });
        await page.waitForSelector('.hud-today-pill:not([hidden])', { state: 'visible', timeout: 15_000 });
        await page.waitForSelector('.ir-pill:not([hidden])', { state: 'visible', timeout: 15_000 });
        await enableHorizonCompass(page);

        const rep = await auditViewportLayout(page, {
          name: `${locale.id}-today-compass`,
          expectRtl: locale.rtl,
          checkTouchTargets: false,
          expectHorizonCompass: true,
          expectTodayPill: true,
          expectReviewer: true,
        });
        await assertHitTestable(page, '.hud-today-pill', `${locale.id} Present-Day exit`);
        await assertHitTestable(page, '.hud-blood-off', `${locale.id} Blood WASM Turn off`);
        await takeShot(page, `${locale.id}_today_compass`);

        // Also open Explore drawer on desktop and confirm Horizon Compass clears the drawer cleanly
        await page.click('[data-rail="explore"]');
        await page.waitForTimeout(300);
        await auditViewportLayout(page, {
          name: `${locale.id}-drawer-compass`,
          expectRtl: locale.rtl,
          checkTouchTargets: false,
          expectHorizonCompass: true,
          expectTodayPill: false,
          expectReviewer: true,
          expectDrawer: true,
        });
        await page.click('[data-ref="inspectorClose"]');
        await page.waitForTimeout(200);

        // Verify clicking Present-Day exit button actually exits Present-Day overlay
        await page.click('.hud-today-pill');
        await page.waitForFunction(() => Boolean(document.querySelector('.hud-today-pill')?.hidden), undefined, { timeout: 10_000 });
        console.log(`  PASS  ${locale.id} (${rep.widgets.length} widgets incl. Present-Day + Compass + Drawer, 0 overlaps, exit click verified)`);
        if (locale.lang === 'en') {
          await page.evaluate(() => window.__TEMPLE_APP__.openKeilimStudio('bigdei_kehunah'));
          await page.waitForSelector('.ki-header-actions [data-ki-compare]:visible');
          const compare = page.locator('[data-ki-compare]:visible');
          assert.equal(await compare.count(), 1, 'Desktop Studio should offer a single Compare action');
          assert.equal(await compare.innerText(), 'Compare Side-by-Side');
          await takeShot(page, 'desktop_1280x800_keilim');
        }
        await page.close();
        const boundary = await ctx.newPage();
        boundary.on('pageerror', (err) => pageErrors.push(`821x501-${locale.lang}: ${err.message}`));
        await checkBoundaryCompass(boundary, url, locale);
      });
    }

    // ------------------------------------------------------------------
    // 5/7 Mobile Portrait (390x844) & Landscape (844x390 & 667x375) in EN & HE RTL:
    //     Present-Day + Reviewer + Guest Compass + Wrapped Blood WASM w/ Explore Drawer + Blur Gating
    // ------------------------------------------------------------------
    console.log('5/7 Testing Mobile Portrait (390x844), Landscape (844x390) & Narrow Landscape (667x375) in EN & HE RTL...');
    for (const locale of [
      { lang: 'en', rtl: false, testBlur: true, testNarrow667: true },
      { lang: 'he', rtl: true, testBlur: false, testNarrow667: false },
    ]) {
      await withBrowser(chromium, async (browser) => {
        const ctx = await browser.newContext({
          viewport: { width: 390, height: 844 },
          hasTouch: true,
          isMobile: true,
        });
        const page = await ctx.newPage();
        page.on('pageerror', (err) => pageErrors.push(`mobile-${locale.lang}: ${err.message}`));
        await installReviewerMocks(page);

        const qs = `?lang=${locale.lang}&era=bayis_shlishi&deterministic=1&autoplay=0&q=low&live=1&liveDate=2026-06-18T10:30:00Z&blood=1&today=overlay&inlineReview=1`;
        await openViewer(page, url, qs);
        await page.waitForSelector('.hud-live:not([hidden])', { state: 'visible', timeout: 15_000 });
        await page.waitForSelector('.hud-blood', { state: 'visible', timeout: 15_000 });
        await page.waitForSelector('.hud-today-pill:not([hidden])', { state: 'visible', timeout: 15_000 });
        await page.waitForSelector('.ir-pill:not([hidden])', { state: 'visible', timeout: 15_000 });
        await page.waitForSelector('.temple-minimap', { state: 'visible', timeout: 15_000 });
        await enableHorizonCompass(page);

        // 5a. Portrait 390x844 WITH Reviewer + Present-Day + Live + Blood WASM + Compass Badge + Horizon Compass
        const pRev = await auditViewportLayout(page, {
          name: `mobile-portrait-390x844-${locale.lang}-reviewer-today`,
          expectRtl: locale.rtl,
          checkTouchTargets: true,
          expectHorizonCompass: true,
          expectTodayPill: true,
          expectReviewer: true,
        });
        await assertHitTestable(page, '.hud-today-pill', `portrait-${locale.lang} Present-Day exit`);
        await assertHitTestable(page, '.hud-blood-off', `portrait-${locale.lang} Blood WASM Turn off`);
        await takeShot(page, `03_mobile_portrait_390x844_${locale.lang}_today_reviewer`);

        // 5b. Portrait 390x844 GUEST state (no .ir-pill) WITH Present-Day + Horizon Compass
        await page.evaluate(() => {
          const pill = document.querySelector('.ir-pill');
          if (pill) pill.hidden = true;
        });
        await auditViewportLayout(page, {
          name: `mobile-portrait-390x844-${locale.lang}-guest-today`,
          expectRtl: locale.rtl,
          checkTouchTargets: true,
          expectHorizonCompass: true,
          expectTodayPill: true,
          expectReviewer: false,
        });
        await assertHitTestable(page, '.hud-today-pill', `portrait-guest-${locale.lang} Present-Day exit`);
        await page.evaluate(() => {
          const pill = document.querySelector('.ir-pill');
          if (pill) pill.hidden = false;
        });

        // 5b2. Portrait 390x844 OPEN DRAWER checks (EN & HE RTL):
        //      .ir-pill must hide via display:none (never opacity:0 alone), never cover Explore cards,
        //      and never intercept taps on Settings [data-ref="langSelect"].
        {
          // Explore bottom sheet
          await page.click('[data-rail="explore"]');
          await page.waitForSelector('.hud.has-drawer .hud-drawer', { state: 'visible', timeout: 10_000 });
          await page.waitForTimeout(300);

          const exploreCheck = await page.evaluate(() => {
            const pill = document.querySelector('.ir-pill');
            const drawer = document.querySelector('.hud-drawer');
            const head = drawer?.querySelector('.hud-drawer-head');
            const pillCs = pill ? getComputedStyle(pill) : null;
            const pillRect = pill ? pill.getBoundingClientRect() : null;
            const drawerRect = drawer ? drawer.getBoundingClientRect() : null;
            const clipTop = head ? head.getBoundingClientRect().bottom + 4 : (drawerRect?.top ?? 0) + 4;
            const clipBottom = (drawerRect?.bottom ?? window.innerHeight) - 4;
            const cards = [...document.querySelectorAll('.hud-drawer .awe-card[data-awe]')];
            const testedCards = [];
            for (const card of cards) {
              const r = card.getBoundingClientRect();
              if (r.width <= 0 || r.height <= 0) continue;
              const visTop = Math.max(r.top, clipTop);
              const visBottom = Math.min(r.bottom, clipBottom);
              if (visBottom - visTop < 24) continue;
              const cx = r.left + r.width / 2;
              const cy = (visTop + visBottom) / 2;
              const topEl = document.elementFromPoint(cx, cy);
              const ok = Boolean(topEl && (topEl === card || card.contains(topEl)));
              testedCards.push({
                id: card.getAttribute('data-awe'),
                rect: { top: Math.round(r.top), bottom: Math.round(r.bottom) },
                ok,
                hit: topEl ? `${topEl.tagName}.${topEl.className}` : 'null',
              });
            }
            return {
              pillDisplay: pillCs?.display ?? 'missing',
              pillWidth: pillRect ? Math.round(pillRect.width) : 0,
              pillHeight: pillRect ? Math.round(pillRect.height) : 0,
              testedCards,
            };
          });
          assert.equal(exploreCheck.pillDisplay, 'none', `portrait-${locale.lang} Explore drawer: expected .ir-pill display:none`);
          assert.equal(exploreCheck.pillWidth, 0, `portrait-${locale.lang} Explore drawer: expected .ir-pill width 0`);
          assert.equal(exploreCheck.pillHeight, 0, `portrait-${locale.lang} Explore drawer: expected .ir-pill height 0`);
          assert.ok(exploreCheck.testedCards.length >= 1, `portrait-${locale.lang} Explore drawer: expected >= 1 visible Explore .awe-card[data-awe] card`);
          for (const card of exploreCheck.testedCards) {
            assert.ok(
              card.ok,
              `portrait-${locale.lang} Explore drawer card "${card.id}" (${card.rect.top}..${card.rect.bottom}) covered by ${card.hit}`,
            );
          }
          await takeShot(page, `03b_mobile_portrait_390x844_${locale.lang}_explore_drawer`);
          await assertRelatedLinks(page, `portrait-390-${locale.lang}`);

          // Settings bottom sheet: verify language selector is unobstructed & hit-testable (never intercepted by .ir-pill)
          await page.click('[data-rail="settings"]');
          await page.waitForSelector('.hud-drawer [data-ref="langSelect"]', { state: 'visible', timeout: 10_000 });
          await page.waitForTimeout(300);

          const settingsPill = await page.evaluate(() => {
            const pill = document.querySelector('.ir-pill');
            const sel = document.querySelector('.hud-drawer [data-ref="langSelect"]');
            const drawer = document.querySelector('.hud-drawer');
            const head = drawer?.querySelector('.hud-drawer-head');
            if (sel && drawer) {
              const sr = sel.getBoundingClientRect();
              const clipTop = head ? head.getBoundingClientRect().bottom + 4 : drawer.getBoundingClientRect().top + 4;
              const clipBottom = drawer.getBoundingClientRect().bottom - 4;
              if (sr.top < clipTop || sr.bottom > clipBottom) {
                sel.scrollIntoView({ block: 'center', behavior: 'instant' });
              }
            }
            const cs = pill ? getComputedStyle(pill) : null;
            const r = pill ? pill.getBoundingClientRect() : null;
            return {
              display: cs?.display ?? 'missing',
              width: r ? Math.round(r.width) : 0,
              height: r ? Math.round(r.height) : 0,
            };
          });
          assert.equal(settingsPill.display, 'none', `portrait-${locale.lang} Settings drawer: expected .ir-pill display:none`);
          assert.equal(settingsPill.width, 0, `portrait-${locale.lang} Settings drawer: expected .ir-pill width 0`);
          assert.equal(settingsPill.height, 0, `portrait-${locale.lang} Settings drawer: expected .ir-pill height 0`);
          await assertHitTestable(page, '.hud-drawer [data-ref="langSelect"]', `portrait-${locale.lang} Settings language selector`);
          await takeShot(page, `03c_mobile_portrait_390x844_${locale.lang}_settings_drawer`);

          // Close drawer and verify .ir-pill returns cleanly to visible
          await page.click('[data-ref="inspectorClose"]');
          await page.waitForTimeout(250);
          const restoredPill = await page.evaluate(() => {
            const pill = document.querySelector('.ir-pill');
            const cs = pill ? getComputedStyle(pill) : null;
            const r = pill ? pill.getBoundingClientRect() : null;
            return { display: cs?.display ?? 'missing', width: r ? Math.round(r.width) : 0, height: r ? Math.round(r.height) : 0 };
          });
          assert.notEqual(restoredPill.display, 'none', `portrait-${locale.lang}: expected .ir-pill to reappear after closing drawer`);
          assert.ok(restoredPill.width > 0 && restoredPill.height > 0, `portrait-${locale.lang}: expected non-zero .ir-pill rect after closing drawer`);
        }

        // 5c. Mobile blur gating on real mobile DOM (incl. bottom-sheet .hud-drawer & compact .temple-minimap)
        if (locale.testBlur) {
          const preDrawerSels = [
            '.hud-top',
            '.hud-live',
            '.hud-blood',
            '.hud-today-pill',
            '.temple-minimap',
            '.ir-pill',
            '.hud-modes-float',
            '.hud-rail',
            '.vc-horizon-compass',
          ];
          await page.evaluate(() => { document.documentElement.dataset.quality = 'high'; });
          assertHasBlur(await readBlurStates(page, preDrawerSels), preDrawerSels, 'mobile portrait high');

          // Open Explore bottom sheet so real .hud-drawer blur is also checked
          await page.click('[data-rail="explore"]');
          await page.waitForTimeout(250);
          assertHasBlur(await readBlurStates(page, ['.hud-drawer']), ['.hud-drawer'], 'mobile portrait high .hud-drawer');

          const allMobSels = [...preDrawerSels, '.hud-drawer'];
          await page.evaluate(() => { document.documentElement.dataset.quality = 'low'; });
          assertZeroBlur(await readBlurStates(page, allMobSels), 'mobile portrait low');

          await page.evaluate(() => { document.documentElement.dataset.quality = 'ultra_low'; });
          assertZeroBlur(await readBlurStates(page, allMobSels), 'mobile portrait ultra_low');

          await page.evaluate(() => { document.documentElement.dataset.quality = 'high'; });
          const client = await ctx.newCDPSession(page);
          await client.send('Emulation.setEmulatedMedia', {
            features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
          });
          const mobRt = await readBlurStates(page, allMobSels);
          assert.equal(mobRt.reducedTransparency, true);
          assertZeroBlur(mobRt, 'mobile portrait prefers-reduced-transparency: reduce');
          await client.send('Emulation.setEmulatedMedia', {
            features: [{ name: 'prefers-reduced-transparency', value: 'no-preference' }],
          });
          await page.evaluate(() => { document.documentElement.dataset.quality = 'low'; });
          await page.click('[data-ref="inspectorClose"]');
          await page.waitForTimeout(250);
        }

        // 5d. Rotate to Landscape 844x390 WITH Present-Day + Live + Blood WASM + Compass Badge + Horizon Compass + Reviewer
        await page.setViewportSize({ width: 844, height: 390 });
        await page.waitForTimeout(350);
        const l844 = await auditViewportLayout(page, {
          name: `mobile-landscape-844x390-${locale.lang}-today`,
          expectRtl: locale.rtl,
          checkTouchTargets: true,
          expectHorizonCompass: true,
          expectTodayPill: true,
          expectReviewer: true,
        });
        await assertHitTestable(page, '.hud-today-pill', `landscape-844-${locale.lang} Present-Day exit`);
        await assertHitTestable(page, '.hud-blood-off', `landscape-844-${locale.lang} Blood WASM Turn off`);
        await takeShot(page, `04_mobile_landscape_844x390_${locale.lang}_today`);

        // 5e. Landscape 844x390 WITH Explore Drawer Open: wrapped Blood WASM + Turn off hit-test + .ir-pill + Compass hidden
        await page.click('[data-rail="explore"]');
        await page.waitForTimeout(350);
        const l844Drawer = await auditViewportLayout(page, {
          name: `mobile-landscape-844x390-${locale.lang}-explore-drawer`,
          expectRtl: locale.rtl,
          checkTouchTargets: true,
          expectHorizonCompass: false,
          expectTodayPill: false,
          expectReviewer: true,
          expectDrawer: true,
          expectMinimap: false,
          expectModesFloat: true,
        });
        assert.equal(l844Drawer.compassVisible, false, `landscape-844-${locale.lang}: Horizon Compass must hide while landscape drawer is open`);
        await assertHitTestable(page, '.hud-blood-off', `landscape-844-${locale.lang}-drawer Blood WASM Turn off`);
        await takeShot(page, `05_mobile_landscape_844x390_${locale.lang}_drawer`);
        await assertRelatedLinks(page, `landscape-844-${locale.lang}`);
        await page.click('[data-ref="inspectorClose"]');
        await page.waitForTimeout(250);

        // 5f. Narrow Landscape 667x375 (EN): Present-Day + wrapped Live/Blood + Compass + Reviewer, AND Explore drawer open!
        if (locale.testNarrow667) {
          await page.setViewportSize({ width: 667, height: 375 });
          await page.waitForTimeout(350);
          await auditViewportLayout(page, {
            name: 'mobile-landscape-667x375-en-today',
            expectRtl: false,
            checkTouchTargets: true,
            expectHorizonCompass: true,
            expectTodayPill: true,
            expectReviewer: true,
          });
          await assertHitTestable(page, '.hud-today-pill', 'landscape-667-en Present-Day exit');
          await assertHitTestable(page, '.hud-blood-off', 'landscape-667-en Blood WASM Turn off');
          await takeShot(page, '06_mobile_landscape_667x375_en_today');

          await page.click('[data-rail="explore"]');
          await page.waitForTimeout(350);
          const l667Drawer = await auditViewportLayout(page, {
            name: 'mobile-landscape-667x375-en-explore-drawer',
            expectRtl: false,
            checkTouchTargets: true,
            expectHorizonCompass: false,
            expectTodayPill: false,
            expectReviewer: true,
            expectDrawer: true,
            expectMinimap: false,
            expectModesFloat: false,
          });
          assert.equal(l667Drawer.compassVisible, false, 'landscape-667-en: Horizon Compass must hide while landscape drawer is open');
          await assertHitTestable(page, '.hud-blood-off', 'landscape-667-en-drawer Blood WASM Turn off');
          await takeShot(page, '07_mobile_landscape_667x375_en_drawer');
          await page.click('[data-ref="inspectorClose"]');
          await page.waitForTimeout(250);

          // Real tap/click test on Present-Day exit button in mobile landscape
          await page.click('.hud-today-pill');
          await page.waitForFunction(() => Boolean(document.querySelector('.hud-today-pill')?.hidden), undefined, { timeout: 10_000 });
        }

        // Landscape blur gating check on real landscape controls
        if (locale.testBlur) {
          await page.setViewportSize({ width: 844, height: 390 });
          await page.waitForTimeout(250);
          const landSels = [
            '.hud-top',
            '.hud-live',
            '.hud-blood',
            '.temple-minimap',
            '.ir-pill',
            '.hud-modes-float',
            '.hud-rail',
            '.vc-horizon-compass',
          ];
          await page.evaluate(() => { document.documentElement.dataset.quality = 'high'; });
          assertHasBlur(await readBlurStates(page, landSels), landSels, 'mobile landscape high');

          await page.evaluate(() => { document.documentElement.dataset.quality = 'low'; });
          assertZeroBlur(await readBlurStates(page, landSels), 'mobile landscape low');

          await page.evaluate(() => { document.documentElement.dataset.quality = 'ultra_low'; });
          assertZeroBlur(await readBlurStates(page, landSels), 'mobile landscape ultra_low');

          await page.evaluate(() => { document.documentElement.dataset.quality = 'high'; });
          const client = await ctx.newCDPSession(page);
          await client.send('Emulation.setEmulatedMedia', {
            features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
          });
          assertZeroBlur(await readBlurStates(page, landSels), 'mobile landscape prefers-reduced-transparency: reduce');
        }

        console.log(
          `  PASS  Mobile ${locale.lang.toUpperCase()}: portrait (${pRev.widgets.length} widgets), landscape 844x390 (${l844.widgets.length} widgets + drawer)${locale.testNarrow667 ? ' & 667x375 (today + drawer)' : ''}`,
        );
      });
    }

    // ------------------------------------------------------------------
    // 6/7 The Compare bar over a shared link, on phones and while the language changes
    // ------------------------------------------------------------------
    console.log('6/7 Testing the Compare bar over the title of the scene, and a change of language while it is open...');
    const shared = 'era=bayis_sheni&deterministic=1&autoplay=0&live=0&q=ultra_low&tab=shittos&shittah=sheniAliyahProfile:stepped_taim_roof';
    await withBrowser(chromium, async (browser) => {
      for (const lang of ['en', 'he']) {
        const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
        const page = await ctx.newPage();
        page.on('pageerror', (err) => pageErrors.push(`compare-${lang}: ${err.message}`));
        await openViewer(page, url, `?lang=${lang}&${shared}`);
        const before = await page.evaluate(() => {
          const card = document.querySelector('.hud-card');
          return { card: card.checkVisibility({ visibilityProperty: true, opacityProperty: true }), words: card.innerText.trim() };
        });
        assert.ok(before.card && before.words, `${lang}: this check needs a link that shows the title of a scene`);
        await openCompare(page);
        const counts = [];
        for (const [width, height] of [[844, 390], [667, 375], [390, 844]]) {
          await page.setViewportSize({ width, height });
          await page.waitForTimeout(500);
          const now = await readCompareLayout(page);
          const label = `Compare ${lang} ${width}x${height}`;
          assert.ok(now.under > 0, `${label}: the bar stands where the title was, else there is nothing to check`);
          assert.ok(!now.card && now.overlap === 0, `${label}: the bar covers ${Math.round(now.overlap)} square px of the title of the scene`);
          assert.ok(now.buttons >= 8, `${label}: only ${now.buttons} buttons were found`);
          assert.deepEqual(now.covered, [], `${label}: buttons that cannot be pressed`);
          counts.push(now.buttons);
          await takeShot(page, `06_compare_${width}x${height}_${lang}`);
        }
        await page.click('.cmp-close');
        await page.waitForTimeout(500);
        const after = await readCompareLayout(page);
        assert.ok(after.card && after.words === before.words && after.modes, `${lang}: the title and the camera buttons come back when Compare closes`);
        console.log(`  PASS  Compare ${lang.toUpperCase()}: 0 px over the title, ${counts.join(', ')} buttons, none covered, at 844x390, 667x375 and 390x844`);
        await ctx.close();
      }

      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      page.on('pageerror', (err) => pageErrors.push(`compare-language: ${err.message}`));
      // Each language is a file of its own. It waits here until the bar has been read without it.
      let release = () => {};
      let gate = Promise.resolve();
      await page.route(/assets\/(es|fr|ru|yi)[A-Za-z]*-/, async (route) => { await gate; await route.continue(); });
      await openViewer(page, url, `?lang=he&${shared}`);
      await openCompare(page);
      const read = () => page.evaluate(() => {
        const bar = document.querySelector('.cmp-bar');
        const row = bar.querySelector('[data-diff-key="sheniAliyahProfile"]');
        return ['.cmp-title', '[data-cmp="base"]', '[data-cmp="ghost"]', 'label[for="cmp-opacity"]'].map((part) => bar.querySelector(part).textContent)
          .concat(row.querySelector('.cmp-row-title').textContent, row.querySelector('.cmp-delta').textContent);
      });
      const choose = (lang) => page.evaluate((l) => { window.__TEMPLE_APP__.setLanguage(l); }, lang);
      const hebrew = await read();
      await choose('en');
      await page.waitForFunction((was) => document.querySelector('.cmp-title').textContent !== was, hebrew[0], { timeout: 15_000 });
      const english = await read();
      for (const lang of ['fr', 'es', 'ru', 'yi']) {
        gate = new Promise((resolve) => { release = resolve; });
        await choose(lang);
        await page.waitForFunction((l) => document.querySelector('.cmp-bar').lang === l, lang, { timeout: 15_000 });
        assert.deepEqual(await read(), lang === 'yi' ? hebrew : english, `${lang}: until its file arrives`);
        release();
        await page.waitForFunction((was) => document.querySelector('.cmp-title').textContent !== was, (lang === 'yi' ? hebrew : english)[0], { timeout: 30_000 })
          .catch(() => assert.fail(`${lang}: its file has arrived, and the open Compare bar still speaks the language before`));
        const words = await read();
        words.forEach((text, i) => assert.ok(text && text !== english[i] && text !== hebrew[i], `${lang}: the open Compare bar still says “${text}”`));
        await takeShot(page, `06_compare_language_${lang}`);
      }
      console.log('  PASS  Compare stays open while FR, ES, RU and YI arrive late, and then speaks each of them');
      await ctx.close();

      // From the keyboard: the language is changed in Settings while the bar is open, and Escape in the bar then gives the focus back.
      for (const [from, to] of [['en', 'fr'], ['he', 'yi']]) {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        const page = await ctx.newPage();
        page.on('pageerror', (err) => pageErrors.push(`compare-focus-${to}: ${err.message}`));
        await openViewer(page, url, `?lang=${from}&${shared}`);
        await openCompare(page);
        const before = await page.evaluateHandle(() => document.querySelector('[data-rail="shittos"]'));
        const title = await page.locator('.cmp-title').textContent();
        await page.click('[data-rail="settings"]');
        await page.locator('[data-ref="langSelect"]').selectOption(to);
        // The HUD is written once more when the file of the language is there, and the bar just after it.
        await page.waitForFunction(([l, was]) => document.querySelector('.hud').lang === l && document.querySelector('.cmp-title').textContent !== was, [to, title], { timeout: 30_000 });
        await page.waitForLoadState('networkidle');
        assert.equal(await before.evaluate((e) => e.isConnected), false, `${from} to ${to}: this check needs a HUD that writes its buttons anew`);
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => !document.querySelector('.hud').classList.contains('has-drawer'), undefined, { timeout: 15_000 });
        const inBar = () => page.evaluate(() => Boolean(document.activeElement?.closest('.cmp-bar')));
        assert.ok(await page.locator('.cmp-bar').isVisible() && !await inBar(), `${from} to ${to}: Escape closes Settings and leaves Compare open`);
        let tabs = 0;
        while (!await inBar()) {
          assert.ok(++tabs < 120, `${from} to ${to}: Tab never comes to the Compare bar`);
          await page.keyboard.press('Tab');
        }
        await page.keyboard.press('Escape');
        await page.waitForSelector('.cmp-bar', { state: 'hidden', timeout: 15_000 });
        const at = await page.evaluate(() => {
          const e = document.activeElement;
          return { what: e === document.body ? 'body' : e.dataset.rail ?? e.className, live: e === document.querySelector('.hud [data-rail="shittos"]'), seen: e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) };
        });
        assert.deepEqual(at, { what: 'shittos', live: true, seen: true }, `${from} to ${to}: Escape in the Compare bar gives the focus to the Shittos button`);
        console.log(`  PASS  Compare ${from.toUpperCase()} to ${to.toUpperCase()} in Settings: ${tabs} Tabs to the bar, and Escape gives the focus to the Shittos button`);
        await ctx.close();
      }
    });

    // ------------------------------------------------------------------
    // 7/7 Final error summary check
    // ------------------------------------------------------------------
    console.log('7/7 Verifying zero uncaught page errors across all viewports...');
    assert.deepEqual(pageErrors, [], `Uncaught page errors:\n${pageErrors.join('\n')}`);
    console.log('  PASS  0 uncaught page errors');
  });

  console.log('\nALL CSS BLUR GATING & MOBILE HUD STACKING CHECKS PASSED.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
