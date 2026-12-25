/**
 * Standalone Playwright Regression Test:
 *  1. Tier (`low` / `ultra_low`) & `prefers-reduced-transparency: reduce` `backdrop-filter` gating
 *     across desktop immersive HUD (`1280x800` booted natively on `?q=high`), mobile drawers/compass
 *     (`390x844` & `844x390`), and Review Workbench (`/translate.html` `.rv-sticky-bar`) with
 *     positive blur controls on `high`.
 *  2. Desktop (`1280x800` EN & HE RTL) and Mobile (`390x844` portrait EN/HE RTL, `844x390` landscape
 *     EN/HE RTL) top-chrome stacking hygiene: zero overlaps among `.hud-top`, `.hud-live-row`
 *     (`.hud-live` "Live Now" + `.hud-blood` Blood WASM banner), `.temple-minimap` compass badge,
 *     `.ir-pill` inline reviewer controls, `.vc-horizon-compass`, `.hud-modes-float`, and `.hud-rail`;
 *     zero horizontal overflow; >= 44x44 px mobile touch targets; >= 11 px font floor.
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

function checkStaticCssHygiene() {
  console.log('1/5 Checking source & compiled CSS backdrop-filter hygiene...');
  for (const rel of ['src/styles/main.css', 'src/styles/review.css']) {
    const src = readFileSync(join(ROOT, rel), 'utf8');
    const lines = src.split('\n');
    const rawBlur = [];
    const badOrder = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/^\s*\/\*/.test(line)) continue;
      if (/backdrop-filter\s*:\s*blur\(/i.test(line)) {
        rawBlur.push(`${rel}:${i + 1}: ${line.trim()}`);
      }
      if (/(^|[^-])backdrop-filter\s*:/.test(line)) {
        const prev = lines[i - 1] ?? '';
        if (!/-webkit-backdrop-filter\s*:/.test(prev) && !/-webkit-backdrop-filter\s*:/.test(line)) {
          badOrder.push(`${rel}:${i + 1}: ${line.trim()}`);
        }
      }
    }
    assert.deepEqual(rawBlur, [], `Found raw backdrop-filter: blur() in ${rel}:\n${rawBlur.join('\n')}`);
    assert.deepEqual(
      badOrder,
      [],
      `Found backdrop-filter without preceding -webkit-backdrop-filter (LightningCSS drops unprefixed otherwise) in ${rel}:\n${badOrder.join('\n')}`,
    );
  }

  const assetsDir = join(ROOT, 'dist', 'assets');
  const cssFiles = readdirSync(assetsDir).filter((f) => f.endsWith('.css'));
  const mainCssFiles = cssFiles.filter((f) => /^main-.*\.css$/.test(f));
  const translateCssFiles = cssFiles.filter((f) => /^translate-.*\.css$/.test(f));
  assert.ok(mainCssFiles.length >= 1, 'Expected compiled main-*.css in dist/assets/');
  assert.ok(translateCssFiles.length >= 1, 'Expected compiled translate-*.css in dist/assets/');

  let foundMainHudCss = false;
  for (const file of mainCssFiles) {
    const css = readFileSync(join(assetsDir, file), 'utf8');
    if (!css.includes('.hud-top')) continue;
    foundMainHudCss = true;
    const webkitCount = (css.match(/-webkit-backdrop-filter:/g) ?? []).length;
    const unprefixedCount = (css.match(/(^|[^-])backdrop-filter:/g) ?? []).length;
    const rawBlurCount = (css.match(/backdrop-filter\s*:\s*blur\(/g) ?? []).length;
    assert.ok(
      webkitCount > 0 && unprefixedCount === webkitCount,
      `${file}: expected equal webkit (${webkitCount}) and unprefixed (${unprefixedCount}) backdrop-filter counts`,
    );
    assert.equal(rawBlurCount, 0, `${file}: expected 0 raw backdrop-filter: blur() after tokenization`);
  }
  assert.ok(foundMainHudCss, 'Expected compiled HUD stylesheet containing .hud-top in dist/assets/');

  for (const file of translateCssFiles) {
    const css = readFileSync(join(assetsDir, file), 'utf8');
    const webkitCount = (css.match(/-webkit-backdrop-filter:/g) ?? []).length;
    const unprefixedCount = (css.match(/(^|[^-])backdrop-filter:/g) ?? []).length;
    const rawBlurCount = (css.match(/backdrop-filter\s*:\s*blur\(/g) ?? []).length;
    assert.ok(
      webkitCount >= 3 && unprefixedCount === webkitCount,
      `${file}: expected >= 3 paired webkit/unprefixed backdrop-filter declarations (got ${webkitCount}/${unprefixedCount})`,
    );
    assert.equal(rawBlurCount, 0, `${file}: expected 0 raw backdrop-filter: blur()`);
  }
  console.log('  PASS  Source & compiled dist CSS preserve paired -webkit-backdrop-filter + backdrop-filter with 0 raw blur()');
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
  await page.waitForSelector('.hud-top', { state: 'visible', timeout: 15_000 });
  // If ?live=1 auto-entered a daily Avodah stage, exit the stage so Explore mode shows the full
  // top-chrome stack (header + Live Now pill + Blood WASM banner + compass badge + reviewer bar).
  const hasStage = await page.evaluate(() => Boolean(document.querySelector('.hud.has-stage')));
  if (hasStage) {
    await page.click('[data-ref="stageExit"]');
    await page.waitForFunction(() => !document.querySelector('.hud.has-stage'), undefined, { timeout: 10_000 });
  }
  await page.waitForTimeout(300);
}

async function enableHorizonCompass(page) {
  await page.click('[data-rail="views"]');
  await page.waitForSelector('[data-lens="horizonCompass"]', { state: 'visible', timeout: 10_000 });
  const pressed = await page.getAttribute('[data-lens="horizonCompass"]', 'aria-pressed');
  if (pressed !== 'true') await page.click('[data-lens="horizonCompass"]');
  await page.waitForSelector('.vc-horizon-compass:not([hidden])', { state: 'visible', timeout: 15_000 });
  await page.click('[data-ref="inspectorClose"]');
  await page.waitForTimeout(250);
}

async function takeShot(page, name) {
  if (!saveDir) return;
  await page.screenshot({ path: join(saveDir, `${name}.png`), timeout: 90_000 });
}

async function readBlurStates(page, selectors) {
  return page.evaluate((sels) => {
    const readOne = (el) => {
      const cs = getComputedStyle(el);
      const bf = cs.backdropFilter || cs.getPropertyValue('backdrop-filter') || 'none';
      const rawWbf = cs.getPropertyValue('-webkit-backdrop-filter') || cs.webkitBackdropFilter || '';
      const wbf = rawWbf || bf;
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
    assert.ok(
      entry.wbf !== 'none' && /blur\(/i.test(entry.wbf),
      `${label}: expected non-none webkitBackdropFilter on ${sel} (high positive control), got "${entry.wbf}"`,
    );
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
    assert.equal(
      entry.wbf,
      'none',
      `${label}: expected webkitBackdropFilter="none" on ${entry.sel}, got "${entry.wbf}"`,
    );
  }
}

function rectsOverlap(a, b, tolerance = 1) {
  return a.left < b.right - tolerance
    && a.right > b.left + tolerance
    && a.top < b.bottom - tolerance
    && a.bottom > b.top + tolerance;
}

async function auditViewportLayout(page, { name, expectRtl, checkTouchTargets, expectHorizonCompass }) {
  const report = await page.evaluate(({ checkTouchTargets: checkTouch, expectHorizonCompass: wantCompass }) => {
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
      '.temple-minimap',
      '.ir-pill',
      ...(wantCompass ? ['.vc-horizon-compass'] : []),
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
    for (const rootSel of ['.hud-top', '.hud-live-row', '.ir-pill', '.hud-rail', '.hud-modes-float']) {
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
      smallTargets,
      smallFonts,
    };
  }, { checkTouchTargets, expectHorizonCompass });

  if (expectRtl) {
    assert.equal(report.dir, 'rtl', `${name}: expected dir="rtl", got "${report.dir}"`);
  }
  assert.ok(
    report.scrollWidth <= report.innerWidth + 1,
    `${name}: horizontal overflow detected (scrollWidth=${report.scrollWidth} > innerWidth=${report.innerWidth})`,
  );

  const bySel = new Map(report.widgets.map((w) => [w.sel, w]));
  for (const required of ['.hud-top', '.hud-live-row', '.temple-minimap', '.ir-pill', '.hud-modes-float', '.hud-rail']) {
    assert.ok(bySel.has(required), `${name}: expected ${required} to be visible`);
  }
  assert.ok(report.live, `${name}: expected .hud-live ("Live Now") to be visible`);
  assert.ok(report.blood, `${name}: expected .hud-blood (Blood WASM banner) to be visible`);
  if (expectHorizonCompass) {
    assert.ok(bySel.has('.vc-horizon-compass'), `${name}: expected .vc-horizon-compass to be visible`);
  }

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

async function main() {
  if (saveDir) await mkdir(saveDir, { recursive: true });
  checkStaticCssHygiene();

  await withServer(async ({ chromium, url }) => {
    const browser = await chromium.launch({
      headless: true,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
    });
    const pageErrors = [];
    try {
      // ------------------------------------------------------------------
      // 2/5 Desktop 1280x800: native ?q=high positive blur control + low / ultra_low / reduced-transparency
      //     + Desktop EN layout & screenshot
      // ------------------------------------------------------------------
      console.log('2/5 Testing desktop 1280x800 backdrop-filter gating (high vs low, ultra_low, reduced-transparency)...');
      {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        const page = await ctx.newPage();
        page.on('pageerror', (err) => pageErrors.push(`desktop-en: ${err.message}`));
        await installReviewerMocks(page);

        const qs = '?era=bayis_shlishi&deterministic=1&autoplay=0&q=high&live=1&liveDate=2026-06-15T10:30:00Z&blood=1&inlineReview=1';
        await openViewer(page, url, qs);
        await page.waitForSelector('.hud-live:not([hidden])', { state: 'visible', timeout: 15_000 });
        await page.waitForSelector('.hud-blood', { state: 'visible', timeout: 15_000 });
        await page.waitForSelector('.ir-pill:not([hidden])', { state: 'visible', timeout: 15_000 });
        await enableHorizonCompass(page);

        const desktopEnReport = await auditViewportLayout(page, {
          name: 'desktop-1280x800-en',
          expectRtl: false,
          checkTouchTargets: false,
          expectHorizonCompass: true,
        });

        // Mount split-pill probes inside .hud-top to directly exercise the (0,5,0) desktop immersive selectors
        // (.hud-lang-select, .hud-guide, .hud-modes, .hud-more) alongside live HUD chrome.
        await page.evaluate(() => {
          const top = document.querySelector('.hud-top');
          if (top) {
            for (const [tag, cls, testId] of [
              ['select', 'hud-lang-select', 'probe-lang'],
              ['button', 'hud-guide', 'probe-guide'],
              ['div', 'hud-modes', 'probe-modes'],
              ['button', 'hud-more', 'probe-more'],
            ]) {
              const el = document.createElement(tag);
              el.className = cls;
              el.dataset.blurProbe = testId;
              top.appendChild(el);
            }
          }
        });

        const desktopSelectors = [
          '.hud-top',
          '.hud-top .hud-brand',
          '.hud-top [data-blur-probe="probe-lang"]',
          '.hud-top [data-blur-probe="probe-guide"]',
          '.hud-top [data-blur-probe="probe-modes"]',
          '.hud-top [data-blur-probe="probe-more"]',
          '.hud-top .hud-search-btn',
          '.hud-top .hud-quick-sound',
          '.hud-top .hud-quick',
          '.hud-modes-float',
          '.hud-rail',
          '.hud-drawer',
          '.hud-era-menu',
          '.hud-live',
          '.hud-blood',
          '.ir-pill',
          '.vc-horizon-compass',
        ];
        const expectedDesktopBlurred = [
          '.hud-top',
          '.hud-top [data-blur-probe="probe-lang"]',
          '.hud-top [data-blur-probe="probe-guide"]',
          '.hud-top [data-blur-probe="probe-modes"]',
          '.hud-top [data-blur-probe="probe-more"]',
          '.hud-modes-float',
          '.hud-rail',
          '.hud-era-menu',
          '.hud-live',
          '.hud-blood',
          '.ir-pill',
          '.vc-horizon-compass',
        ];

        const highSnap = await readBlurStates(page, desktopSelectors);
        assert.equal(highSnap.quality, 'high', 'Expected native high tier on ?q=high');
        assertHasBlur(highSnap, expectedDesktopBlurred, 'desktop high');

        await page.evaluate(() => { document.documentElement.dataset.quality = 'low'; });
        assertZeroBlur(await readBlurStates(page, desktopSelectors), 'desktop data-quality=low');

        await page.evaluate(() => { document.documentElement.dataset.quality = 'ultra_low'; });
        assertZeroBlur(await readBlurStates(page, desktopSelectors), 'desktop data-quality=ultra_low');

        await page.evaluate(() => { document.documentElement.dataset.quality = 'high'; });
        const client = await ctx.newCDPSession(page);
        await client.send('Emulation.setEmulatedMedia', {
          features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
        });
        const rtSnap = await readBlurStates(page, desktopSelectors);
        assert.equal(rtSnap.reducedTransparency, true, 'Expected CDP prefers-reduced-transparency: reduce to match');
        assertZeroBlur(rtSnap, 'desktop prefers-reduced-transparency: reduce');

        const leaked = await page.evaluate(() => {
          const hits = [];
          for (const el of document.querySelectorAll('.hud, .hud *, .ir-root *, .vc-horizon-compass')) {
            const bf = getComputedStyle(el).backdropFilter;
            if (bf && bf !== 'none') hits.push(`${el.tagName}.${el.className}: ${bf}`);
          }
          return hits;
        });
        assert.deepEqual(leaked, [], `Desktop reduced-transparency leaked backdrop-filter:\n${leaked.join('\n')}`);

        // Remove synthetic probes; visual desktop EN screenshot is captured on the fast deterministic page in Step 4.
        await page.evaluate(() => {
          for (const el of document.querySelectorAll('[data-blur-probe]')) el.remove();
        });
        console.log(`  PASS  Desktop 1280x800 EN native ?q=high blur gating + layout (${desktopEnReport.widgets.length} widgets, 0 overlaps)`);
        await ctx.close();
      }

      // ------------------------------------------------------------------
      // 3/5 Review Workbench (/translate.html) .rv-sticky-bar blur gating
      // ------------------------------------------------------------------
      console.log('3/5 Testing /translate.html .rv-sticky-bar backdrop-filter gating...');
      {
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

        const rvHigh = await readBlurStates(page, ['.rv-sticky-bar']);
        assertHasBlur(rvHigh, ['.rv-sticky-bar'], '/translate.html default');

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
        await ctx.close();
      }

      // ------------------------------------------------------------------
      // 4/5 Desktop EN & HE RTL (1280x800) layout & screenshot capture
      // ------------------------------------------------------------------
      console.log('4/5 Testing Desktop EN & HE RTL (1280x800)...');
      for (const locale of [
        { id: '01_desktop_1280x800_en', lang: 'en', rtl: false },
        { id: '02_desktop_1280x800_he_rtl', lang: 'he', rtl: true },
      ]) {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        const page = await ctx.newPage();
        page.on('pageerror', (err) => pageErrors.push(`${locale.id}: ${err.message}`));
        await installReviewerMocks(page);

        const qs = `?lang=${locale.lang}&era=bayis_shlishi&deterministic=1&autoplay=0&live=1&liveDate=2026-06-15T10:30:00Z&blood=1&inlineReview=1`;
        await openViewer(page, url, qs);
        await page.waitForSelector('.hud-live:not([hidden])', { state: 'visible', timeout: 15_000 });
        await page.waitForSelector('.hud-blood', { state: 'visible', timeout: 15_000 });
        await page.waitForSelector('.ir-pill:not([hidden])', { state: 'visible', timeout: 15_000 });
        await enableHorizonCompass(page);

        const rep = await auditViewportLayout(page, {
          name: locale.id,
          expectRtl: locale.rtl,
          checkTouchTargets: false,
          expectHorizonCompass: true,
        });
        await takeShot(page, locale.id);
        console.log(`  PASS  ${locale.id} (${rep.widgets.length} widgets, 0 overlaps, 0 overflow)`);
        await ctx.close();
      }

      // ------------------------------------------------------------------
      // 5/5 Mobile Portrait (390x844) & Landscape (844x390) in EN & HE RTL
      //     (reuse one touch page per language across portrait + landscape for speed)
      // ------------------------------------------------------------------
      console.log('5/5 Testing Mobile Portrait (390x844) & Landscape (844x390) in EN & HE RTL + mobile blur gating...');
      for (const locale of [
        { lang: 'en', rtl: false, testBlur: true },
        { lang: 'he', rtl: true, testBlur: false },
      ]) {
        const ctx = await browser.newContext({
          viewport: { width: 390, height: 844 },
          hasTouch: true,
          isMobile: true,
        });
        const page = await ctx.newPage();
        page.on('pageerror', (err) => pageErrors.push(`mobile-${locale.lang}: ${err.message}`));
        await installReviewerMocks(page);

        const qs = `?lang=${locale.lang}&era=bayis_shlishi&deterministic=1&autoplay=0&live=1&liveDate=2026-06-15T10:30:00Z&blood=1&inlineReview=1`;
        await openViewer(page, url, qs);
        await page.waitForSelector('.hud-live:not([hidden])', { state: 'visible', timeout: 15_000 });
        await page.waitForSelector('.hud-blood', { state: 'visible', timeout: 15_000 });
        await page.waitForSelector('.ir-pill:not([hidden])', { state: 'visible', timeout: 15_000 });
        await page.waitForSelector('.temple-minimap', { state: 'visible', timeout: 15_000 });

        // Portrait 390x844 without Horizon Compass
        const pBase = await auditViewportLayout(page, {
          name: `mobile-portrait-390x844-${locale.lang}-base`,
          expectRtl: locale.rtl,
          checkTouchTargets: true,
          expectHorizonCompass: false,
        });
        await takeShot(page, `03_mobile_portrait_390x844_${locale.lang}`);

        // Portrait 390x844 WITH Horizon Compass
        await enableHorizonCompass(page);
        const pCompass = await auditViewportLayout(page, {
          name: `mobile-portrait-390x844-${locale.lang}-compass`,
          expectRtl: locale.rtl,
          checkTouchTargets: true,
          expectHorizonCompass: true,
        });
        await takeShot(page, `04_mobile_portrait_390x844_${locale.lang}_compass`);

        if (locale.testBlur) {
          // Verify mobile bottom-sheet drawer + compact compass badge + top-chrome blur gating
          await page.click('[data-rail="explore"]');
          await page.waitForTimeout(250);
          const mobSels = [
            '.hud-top',
            '.hud-live',
            '.hud-blood',
            '.temple-minimap',
            '.ir-pill',
            '.hud-modes-float',
            '.hud-rail',
            '.vc-horizon-compass',
            '.hud-drawer',
          ];
          await page.evaluate(() => { document.documentElement.dataset.quality = 'high'; });
          assertHasBlur(await readBlurStates(page, mobSels), mobSels, 'mobile portrait high');

          await page.evaluate(() => { document.documentElement.dataset.quality = 'low'; });
          assertZeroBlur(await readBlurStates(page, mobSels), 'mobile portrait low');

          await page.evaluate(() => { document.documentElement.dataset.quality = 'ultra_low'; });
          assertZeroBlur(await readBlurStates(page, mobSels), 'mobile portrait ultra_low');

          await page.evaluate(() => { document.documentElement.dataset.quality = 'high'; });
          const client = await ctx.newCDPSession(page);
          await client.send('Emulation.setEmulatedMedia', {
            features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
          });
          const mobRt = await readBlurStates(page, mobSels);
          assert.equal(mobRt.reducedTransparency, true);
          assertZeroBlur(mobRt, 'mobile portrait prefers-reduced-transparency: reduce');
          await client.send('Emulation.setEmulatedMedia', {
            features: [{ name: 'prefers-reduced-transparency', value: 'no-preference' }],
          });
          await page.evaluate(() => { document.documentElement.dataset.quality = 'low'; });
          await page.click('[data-ref="inspectorClose"]');
          await page.waitForTimeout(250);
        }

        // Rotate same mobile touch page to Landscape 844x390
        await page.setViewportSize({ width: 844, height: 390 });
        await page.waitForTimeout(350);
        const lCompass = await auditViewportLayout(page, {
          name: `mobile-landscape-844x390-${locale.lang}-compass`,
          expectRtl: locale.rtl,
          checkTouchTargets: true,
          expectHorizonCompass: true,
        });
        await takeShot(page, `05_mobile_landscape_844x390_${locale.lang}_compass`);

        if (locale.testBlur) {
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
          `  PASS  Mobile ${locale.lang.toUpperCase()} portrait (${pBase.widgets.length}/${pCompass.widgets.length} widgets) & landscape (${lCompass.widgets.length} widgets): 0 overlaps, all targets >= 44px, all fonts >= 11px`,
        );
        await ctx.close();
      }
    } finally {
      await browser.close();
    }

    assert.deepEqual(pageErrors, [], `Uncaught page errors:\n${pageErrors.join('\n')}`);
  });

  console.log('\nALL CSS BLUR GATING & MOBILE HUD STACKING CHECKS PASSED.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
