#!/usr/bin/env node
/**
 * Playwright regression test for interactive loading-screen buttons mid-load.
 *
 * Verifies against the built `dist/` bundle while the app is actively loading:
 *  1. Desktop EN (1280x800): clicking a secondary start option mid-load registers on the first
 *     click, preserves DOM node identity (`===`) and keyboard focus across async `liveSchedule`
 *     hydration, is never overwritten by subsequent `status(msg, pct)` progress updates, supports
 *     changing selection mid-load, and auto-enters the chosen mode with zero second click.
 *  2. Desktop EN (1280x800): clicking primary Enter and pressing keyboard `Enter` mid-load both
 *     queue entry on the first press and auto-enter cleanly when loading finishes.
 *  3. Desktop EN (1280x800): `#loader-engine-bar` controls work mid-load (including `Escape`
 *     focus return), `#loader-slow-live` appears strictly BELOW `#loader-actions` with zero
 *     vertical shift (`bdc84377`), and clicking `#loader-ultra-low` mid-load navigates immediately.
 *  4. Desktop HE RTL (1280x800): RTL direction, pure Hebrew queued feedback (0 Latin), DOM
 *     identity & focus preserved across `liveSchedule`, and clean mid-load auto-entry.
 *  5. Mobile Portrait (390x844, touch, `?lang=fr`): mid-load tap BEFORE locale pack &
 *     `liveSchedule` hydration survives both with strict DOM identity (`===`), `>= 44x44 px` touch
 *     targets, `>= 11 px` font floor, `0` horizontal overflow, and auto-enters Playthrough.
 *  6. Zero uncaught `pageerror`s and zero `console.error` messages across every run.
 *
 * Usage:
 *   npm run build && node scripts/test-loader-interactive.mjs
 *   node scripts/test-loader-interactive.mjs --save-dir /tmp/loader-shots
 */
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { withServer } from './render-stills.mjs';

const { values } = parseArgs({
  options: {
    'save-dir': { type: 'string' },
  },
});
const saveDir = values['save-dir'] ? values['save-dir'] : null;

const LIVE_SCHEDULE_RE = /\/assets\/liveSchedule-[^/]+\.js(?:\?.*)?$/;
const INTERFACE_RE = /\/assets\/interface-[^/]+\.js(?:\?.*)?$/;
const FR_LOCALE_RE = /\/assets\/fr(?:Content)?-[^/]+\.js(?:\?.*)?$/;
// 10 Teves 5787 triggers featuredStoryForDate('asarah_beteves') so liveSchedule exercises promo insertion.
const PROMO_DATE = '2026-12-20T12:00';

function createRouteGate(page, urlRegex) {
  let released = false;
  let hits = 0;
  const releaseWaiters = [];
  const hitWaiters = [];

  const release = () => {
    if (released) return;
    released = true;
    while (releaseWaiters.length) releaseWaiters.shift()();
  };

  const waitForHit = (timeoutMs = 20_000) => {
    if (hits > 0) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for route ${urlRegex}`)), timeoutMs);
      hitWaiters.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  };

  const ready = page.route(urlRegex, async (route) => {
    hits++;
    while (hitWaiters.length) hitWaiters.shift()();
    if (!released) {
      await new Promise((resolve) => releaseWaiters.push(resolve));
    }
    await route.continue().catch(() => {});
  });

  return { ready, release, waitForHit, getHits: () => hits };
}

async function checkNoOverflow(page, label) {
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(ov <= 1, `${label}: horizontal overflow ${ov}px`);
}

async function checkMinFont(page, label) {
  const tiny = await page.evaluate(() => {
    const bad = [];
    const walker = document.createTreeWalker(document.getElementById('loader') || document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const text = node.nodeValue?.trim();
      if (!text) continue;
      const el = node.parentElement;
      if (!el || el.closest('[hidden], [inert], .sr-only, script, style, svg')) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const px = parseFloat(cs.fontSize);
      if (px > 0 && px < 10.95) bad.push(`${el.className || el.tagName}:${px.toFixed(2)}px:"${text.slice(0, 24)}"`);
    }
    return bad;
  });
  assert.deepEqual(tiny, [], `${label}: visible loader text below 11px:\n${tiny.join('\n')}`);
}

async function main() {
  if (saveDir) await mkdir(saveDir, { recursive: true });

  await withServer(async ({ chromium, url }) => {
    const browser = await chromium.launch({
      headless: true,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
    });
    const errors = [];

    async function withTestPage(label, contextOpts, fn) {
      const context = await browser.newContext(contextOpts);
      await context.addInitScript(() => {
        try { window.localStorage.setItem('mikdash_walkthrough_v1', 'done'); } catch {}
      });
      const page = await context.newPage();
      page.setDefaultTimeout(60_000);
      page.on('pageerror', (err) => errors.push(`${label} [pageerror]: ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`${label} [console.error]: ${msg.text()}`);
      });
      const snap = async (name) => {
        if (saveDir) await page.screenshot({ path: join(saveDir, `${name}.png`) });
      };
      try {
        await fn(page, snap);
      } finally {
        await page.unrouteAll({ behavior: 'ignoreErrors' }).catch(() => {});
        await context.close();
      }
    }

    try {
      console.log('1/5 Desktop EN (1280x800): secondary option mid-load, liveSchedule DOM identity & focus, status non-overwrite, mind-change & auto-entry...');
      await withTestPage('EN_secondary', { viewport: { width: 1280, height: 800 } }, async (page, snap) => {
        const liveGate = createRouteGate(page, LIVE_SCHEDULE_RE);
        const ifaceGate = createRouteGate(page, INTERFACE_RE);
        await Promise.all([liveGate.ready, ifaceGate.ready]);

        try {
          await page.goto(`${url}?lang=en&quality=ultra_low&liveDate=${encodeURIComponent(PROMO_DATE)}`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-menu="more"]', { state: 'visible' });
          await liveGate.waitForHit();

          // Confirm still actively loading before clicking.
          const preState = await page.evaluate(() => ({
            loaded: document.body.classList.contains('is-loaded'),
            ready: document.body.classList.contains('is-ready'),
          }));
          assert.equal(preState.loaded, false, 'Expected app to still be loading before click');
          assert.equal(preState.ready, false, 'Expected app not ready yet before click');

          // Open secondary options menu mid-load and snapshot DOM references.
          await page.click('[data-loader-menu="more"]');
          await page.waitForSelector('#loader-menu-more:not([hidden])');
          await page.evaluate(() => {
            window.__loaderNodes = {
              enter: document.querySelector('[data-loader-enter]'),
              more: document.querySelector('[data-loader-menu="more"]'),
              olehRegel: document.querySelector('[data-loader-opt="oleh_regel"]'),
              keilim: document.querySelector('[data-loader-opt="keilim_studio"]'),
              explore: document.querySelector('[data-loader-opt="explore"]'),
              engineToggle: document.querySelector('[data-loader-engine-toggle]'),
              webglBtn: document.querySelector('[data-loader-renderer="webgl"]'),
              privacyLink: document.querySelector('#loader-license a[href="/privacy"]'),
            };
          });

          // First click on secondary option while loading.
          await page.click('[data-loader-opt="oleh_regel"]');
          const afterFirstClick = await page.evaluate(() => ({
            olehPressed: document.querySelector('[data-loader-opt="oleh_regel"]')?.getAttribute('aria-pressed'),
            enterPressed: document.querySelector('[data-loader-enter]')?.getAttribute('aria-pressed'),
            queuedClass: document.getElementById('loader-status-row')?.classList.contains('is-queued'),
            statusText: document.getElementById('loader-status')?.textContent?.trim() ?? '',
            activeIsOleh: document.activeElement === window.__loaderNodes.olehRegel,
          }));
          assert.equal(afterFirstClick.olehPressed, 'true', 'First click must immediately mark oleh_regel aria-pressed="true"');
          assert.equal(afterFirstClick.enterPressed, 'false', 'Enter button must stay unpressed when secondary option chosen');
          assert.equal(afterFirstClick.queuedClass, true, 'Status row must reflect queued visual state');
          assert.ok(
            afterFirstClick.statusText.includes('Oleh Regel on Pesach') && afterFirstClick.statusText.includes('Opens as soon as it is ready'),
            `Expected queued option status text, got: "${afterFirstClick.statusText}"`,
          );
          assert.equal(afterFirstClick.activeIsOleh, true, 'Focus must be on clicked oleh_regel button');
          await snap('01_desktop_en_queued');

          // Release liveSchedule while boot continues toward interface gate; promo inserts and status ticks advance.
          liveGate.release();
          await page.waitForSelector('[data-loader-opt="featured_story"]', { state: 'visible' });
          await page.waitForFunction(() => Number(document.getElementById('loader-progress')?.getAttribute('aria-valuenow') ?? '0') >= 70);

          const afterHydration = await page.evaluate(() => {
            const n = window.__loaderNodes;
            return {
              enterSame: document.querySelector('[data-loader-enter]') === n.enter,
              moreSame: document.querySelector('[data-loader-menu="more"]') === n.more,
              olehSame: document.querySelector('[data-loader-opt="oleh_regel"]') === n.olehRegel,
              keilimSame: document.querySelector('[data-loader-opt="keilim_studio"]') === n.keilim,
              exploreSame: document.querySelector('[data-loader-opt="explore"]') === n.explore,
              engineSame: document.querySelector('[data-loader-engine-toggle]') === n.engineToggle,
              webglSame: document.querySelector('[data-loader-renderer="webgl"]') === n.webglBtn,
              privacySame: document.querySelector('#loader-license a[href="/privacy"]') === n.privacyLink,
              focusPreserved: document.activeElement === n.olehRegel,
              olehPressed: document.querySelector('[data-loader-opt="oleh_regel"]')?.getAttribute('aria-pressed'),
              statusText: document.getElementById('loader-status')?.textContent?.trim() ?? '',
              progress: Number(document.getElementById('loader-progress')?.getAttribute('aria-valuenow') ?? '0'),
              stillLoading: !document.body.classList.contains('is-loaded') && !document.body.classList.contains('is-ready'),
            };
          });
          for (const key of ['enterSame', 'moreSame', 'olehSame', 'keilimSame', 'exploreSame', 'engineSame', 'webglSame', 'privacySame']) {
            assert.equal(afterHydration[key], true, `DOM node identity lost during liveSchedule hydration: ${key}`);
          }
          assert.equal(afterHydration.focusPreserved, true, 'Keyboard focus was lost across liveSchedule hydration');
          assert.equal(afterHydration.olehPressed, 'true', 'Queued selection was lost across liveSchedule hydration');
          assert.equal(afterHydration.stillLoading, true, 'App should still be loading behind interface gate');
          assert.ok(afterHydration.progress >= 70, `Expected progress >= 70, got ${afterHydration.progress}`);
          assert.ok(
            afterHydration.statusText.includes('Oleh Regel on Pesach') && afterHydration.statusText.includes('Opens as soon as it is ready'),
            `Subsequent status(msg, pct) overwrote queued feedback: "${afterHydration.statusText}"`,
          );

          // Change mind mid-load to Keilim 3D Studio.
          await page.click('[data-loader-opt="keilim_studio"]');
          const afterSwitch = await page.evaluate(() => ({
            olehPressed: document.querySelector('[data-loader-opt="oleh_regel"]')?.getAttribute('aria-pressed'),
            keilimPressed: document.querySelector('[data-loader-opt="keilim_studio"]')?.getAttribute('aria-pressed'),
            statusText: document.getElementById('loader-status')?.textContent?.trim() ?? '',
          }));
          assert.equal(afterSwitch.olehPressed, 'false', 'Previous selection must clear when changing mind mid-load');
          assert.equal(afterSwitch.keilimPressed, 'true', 'New selection must immediately activate');
          assert.ok(
            afterSwitch.statusText.includes('Keilim 3D Studio') && afterSwitch.statusText.includes('Opens as soon as it is ready'),
            `Expected updated queued status for Keilim 3D Studio, got: "${afterSwitch.statusText}"`,
          );

          // Finish boot and verify automatic entry with zero second click.
          ifaceGate.release();
          await page.waitForFunction(() => document.body.classList.contains('is-ready') && document.body.classList.contains('keilim-studio-active'));
        } finally {
          liveGate.release();
          ifaceGate.release();
        }
      });

      console.log('2/5 Desktop EN (1280x800): primary Enter click & keyboard Enter key mid-load auto-entry...');
      await withTestPage('EN_enter_click', { viewport: { width: 1280, height: 800 } }, async (page) => {
        const ifaceGate = createRouteGate(page, INTERFACE_RE);
        await ifaceGate.ready;
        try {
          await page.goto(`${url}?lang=en&quality=ultra_low`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-enter]', { state: 'visible' });
          assert.equal(await page.evaluate(() => document.body.classList.contains('is-loaded')), false);

          await page.click('[data-loader-enter]');
          await page.waitForFunction(() => Number(document.getElementById('loader-progress')?.getAttribute('aria-valuenow') ?? '0') >= 54);
          const mid = await page.evaluate(() => ({
            pressed: document.querySelector('[data-loader-enter]')?.getAttribute('aria-pressed'),
            title: document.querySelector('[data-loader-enter-title]')?.textContent?.trim() ?? '',
            statusText: document.getElementById('loader-status')?.textContent?.trim() ?? '',
            ready: document.body.classList.contains('is-ready'),
          }));
          assert.equal(mid.pressed, 'true', 'Primary Enter must immediately mark aria-pressed="true" mid-load');
          assert.ok(mid.title.includes('Opens as soon as it is ready'), `Expected opensSoon button label, got: "${mid.title}"`);
          assert.ok(mid.statusText.includes('Selected'), `Expected queued status preserved past 54%, got: "${mid.statusText}"`);
          assert.equal(mid.ready, false);

          ifaceGate.release();
          await page.waitForFunction(() => document.body.classList.contains('is-ready'));
        } finally {
          ifaceGate.release();
        }
      });

      await withTestPage('EN_enter_key', { viewport: { width: 1280, height: 800 } }, async (page) => {
        const ifaceGate = createRouteGate(page, INTERFACE_RE);
        await ifaceGate.ready;
        try {
          await page.goto(`${url}?lang=en&quality=ultra_low`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-enter]', { state: 'visible' });
          await page.evaluate(() => {
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
          });
          await page.keyboard.press('Enter');
          const mid = await page.evaluate(() => ({
            pressed: document.querySelector('[data-loader-enter]')?.getAttribute('aria-pressed'),
            statusText: document.getElementById('loader-status')?.textContent?.trim() ?? '',
            loaded: document.body.classList.contains('is-loaded'),
          }));
          assert.equal(mid.loaded, false);
          assert.equal(mid.pressed, 'true', 'Pressing Enter mid-load must queue primary entry immediately');
          assert.ok(mid.statusText.includes('Selected'), `Expected queued status on Enter key, got: "${mid.statusText}"`);

          ifaceGate.release();
          await page.waitForFunction(() => document.body.classList.contains('is-ready'));
        } finally {
          ifaceGate.release();
        }
      });

      console.log('3/5 Desktop EN (1280x800): engine bar mid-load, #loader-slow-live layout stability (bdc84377) & Ultra-Low switch...');
      await withTestPage('EN_slow_and_engine', { viewport: { width: 1280, height: 800 } }, async (page, snap) => {
        const ifaceGate = createRouteGate(page, INTERFACE_RE);
        await ifaceGate.ready;
        try {
          await page.goto(`${url}?lang=en&quality=low`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-enter]', { state: 'visible' });

          const beforeRect = await page.evaluate(() => document.getElementById('loader-actions')?.getBoundingClientRect().toJSON());
          assert.ok(beforeRect && beforeRect.height > 0, 'Expected visible #loader-actions before slow prompt');

          // Exercise #loader-engine-bar controls mid-load.
          await page.click('[data-loader-engine-toggle]');
          await page.waitForSelector('#loader-engine-panel:not([hidden])');
          await page.click('[data-loader-blood="kernel"]');
          const bloodMid = await page.evaluate(() => ({
            kernelPressed: document.querySelector('[data-loader-blood="kernel"]')?.getAttribute('aria-pressed'),
            stored: window.localStorage.getItem('mikdash-experimental-blood'),
          }));
          assert.equal(bloodMid.kernelPressed, 'true', 'Blood kernel button must activate on first click mid-load');
          assert.equal(bloodMid.stored, 'kernel', 'Blood kernel choice must persist immediately');
          await page.click('[data-loader-blood="off"]');
          assert.equal(await page.evaluate(() => document.querySelector('[data-loader-blood="off"]')?.getAttribute('aria-pressed')), 'true');

          const hasGpu = await page.evaluate(() => 'gpu' in navigator);
          if (!hasGpu) {
            await page.click('[data-loader-renderer="webgpu"]');
            const noteText = await page.evaluate(() => document.querySelector('[data-loader-engine-note]')?.textContent?.trim() ?? '');
            assert.ok(noteText.length > 0, 'Expected immediate unsupported WebGPU feedback note mid-load');
          }

          // Escape closes engine panel cleanly and returns focus to toggle.
          await page.keyboard.press('Escape');
          const afterEsc = await page.evaluate(() => ({
            panelHidden: Boolean(document.getElementById('loader-engine-panel')?.hidden),
            focusedToggle: document.activeElement === document.querySelector('[data-loader-engine-toggle]'),
          }));
          assert.equal(afterEsc.panelHidden, true, 'Escape must collapse engine panel mid-load');
          assert.equal(afterEsc.focusedToggle, true, 'Escape must restore focus to engine toggle');

          // Wait for 5.5 s slow-load prompt to appear while interface chunk stays gated.
          await page.waitForSelector('#loader-slow:not([hidden])', { timeout: 15_000 });
          const afterLayout = await page.evaluate(() => ({
            actions: document.getElementById('loader-actions')?.getBoundingClientRect().toJSON(),
            slow: document.getElementById('loader-slow-live')?.getBoundingClientRect().toJSON(),
            btnText: document.getElementById('loader-ultra-low')?.textContent?.trim() ?? '',
          }));
          assert.ok(afterLayout.actions && afterLayout.slow, 'Expected bounding rects for #loader-actions and #loader-slow-live');
          assert.ok(
            Math.abs(afterLayout.actions.top - beforeRect.top) <= 0.5,
            `#loader-actions shifted vertically when #loader-slow appeared: before=${beforeRect.top}, after=${afterLayout.actions.top}`,
          );
          assert.ok(
            afterLayout.slow.top >= afterLayout.actions.bottom - 1,
            `#loader-slow-live must stay BELOW #loader-actions: actions.bottom=${afterLayout.actions.bottom}, slow.top=${afterLayout.slow.top}`,
          );
          assert.ok(afterLayout.btnText.length > 0, 'Expected localized label on #loader-ultra-low button');
          await snap('02_desktop_en_slow_prompt');

          // Click #loader-ultra-low mid-load and confirm immediate navigation to ultra_low WebGL.
          const navPromise = page.waitForURL((u) => u.searchParams.get('quality') === 'ultra_low' && u.searchParams.get('renderer') === 'webgl');
          await page.click('#loader-ultra-low');
          await navPromise;
          ifaceGate.release();
          const storedQuality = await page.evaluate(() => window.localStorage.getItem('tbhm_quality'));
          assert.equal(storedQuality, 'ultra_low', 'Ultra-Low button must persist tbhm_quality=ultra_low');
          await page.waitForSelector('[data-loader-enter]', { state: 'visible' });
        } finally {
          ifaceGate.release();
        }
      });

      console.log('4/5 Desktop HE RTL (1280x800): pure Hebrew queued feedback, DOM identity & auto-entry...');
      await withTestPage('HE_rtl_midload', { viewport: { width: 1280, height: 800 } }, async (page, snap) => {
        const liveGate = createRouteGate(page, LIVE_SCHEDULE_RE);
        const ifaceGate = createRouteGate(page, INTERFACE_RE);
        await Promise.all([liveGate.ready, ifaceGate.ready]);

        try {
          await page.goto(`${url}?lang=he&quality=ultra_low&liveDate=${encodeURIComponent(PROMO_DATE)}`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-menu="more"]', { state: 'visible' });
          await liveGate.waitForHit();

          const rootAttrs = await page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir }));
          assert.equal(rootAttrs.lang, 'he');
          assert.equal(rootAttrs.dir, 'rtl');
          await checkNoOverflow(page, 'HE_rtl_midload');

          await page.click('[data-loader-menu="more"]');
          await page.waitForSelector('#loader-menu-more:not([hidden])');
          await page.evaluate(() => {
            window.__heNodes = {
              enter: document.querySelector('[data-loader-enter]'),
              explore: document.querySelector('[data-loader-opt="explore"]'),
            };
          });
          await page.click('[data-loader-opt="explore"]');
          await snap('03_desktop_he_rtl_queued');

          liveGate.release();
          await page.waitForSelector('[data-loader-opt="featured_story"]', { state: 'visible' });
          await page.waitForFunction(() => Number(document.getElementById('loader-progress')?.getAttribute('aria-valuenow') ?? '0') >= 70);

          const heMid = await page.evaluate(() => ({
            enterSame: document.querySelector('[data-loader-enter]') === window.__heNodes.enter,
            exploreSame: document.querySelector('[data-loader-opt="explore"]') === window.__heNodes.explore,
            focusPreserved: document.activeElement === window.__heNodes.explore,
            pressed: document.querySelector('[data-loader-opt="explore"]')?.getAttribute('aria-pressed'),
            statusText: document.getElementById('loader-status')?.textContent?.trim() ?? '',
          }));
          assert.equal(heMid.enterSame, true, 'HE Enter button DOM identity lost');
          assert.equal(heMid.exploreSame, true, 'HE Explore button DOM identity lost');
          assert.equal(heMid.focusPreserved, true, 'HE keyboard focus lost across liveSchedule');
          assert.equal(heMid.pressed, 'true', 'HE queued state lost');
          assert.ok(heMid.statusText.includes('סיור חופשי') && !/[A-Za-z]/.test(heMid.statusText),
            `HE queued status must be 100% pure Hebrew naming the selection, got: "${heMid.statusText}"`);

          ifaceGate.release();
          await page.waitForFunction(() => document.body.classList.contains('is-ready'));
        } finally {
          liveGate.release();
          ifaceGate.release();
        }
      });

      console.log('5/5 Mobile Portrait (390x844, touch, ?lang=fr): locale + liveSchedule hydration mid-load, >=44px targets, >=11px fonts & auto-entry...');
      await withTestPage('Mobile_390_fr', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, async (page, snap) => {
        const frGate = createRouteGate(page, FR_LOCALE_RE);
        const liveGate = createRouteGate(page, LIVE_SCHEDULE_RE);
        const ifaceGate = createRouteGate(page, INTERFACE_RE);
        await Promise.all([frGate.ready, liveGate.ready, ifaceGate.ready]);

        try {
          await page.goto(`${url}?lang=fr&quality=ultra_low&liveDate=${encodeURIComponent(PROMO_DATE)}`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-menu="more"]', { state: 'visible' });
          await frGate.waitForHit();

          // Tap secondary menu & option BEFORE fr locale pack or liveSchedule resolve.
          await page.tap('[data-loader-menu="more"]');
          await page.waitForSelector('#loader-menu-more:not([hidden])');
          await page.evaluate(() => {
            window.__mobNodes = {
              enter: document.querySelector('[data-loader-enter]'),
              more: document.querySelector('[data-loader-menu="more"]'),
              olehRegel: document.querySelector('[data-loader-opt="oleh_regel"]'),
              engineToggle: document.querySelector('[data-loader-engine-toggle]'),
            };
          });
          await page.tap('[data-loader-opt="oleh_regel"]');
          assert.equal(
            await page.evaluate(() => document.querySelector('[data-loader-opt="oleh_regel"]')?.getAttribute('aria-pressed')),
            'true',
            'Mobile tap before locale pack load must immediately mark selection queued',
          );

          // Release locale pack + liveSchedule while boot continues toward interface gate.
          frGate.release();
          liveGate.release();
          await page.waitForSelector('[data-loader-opt="featured_story"]', { state: 'visible' });
          await page.waitForFunction(() => {
            const txt = document.getElementById('loader-status')?.textContent ?? '';
            const pct = Number(document.getElementById('loader-progress')?.getAttribute('aria-valuenow') ?? '0');
            return txt.includes('Pèlerin à Pessa’h') && txt.includes('S’ouvre dès que c’est prêt') && pct >= 70;
          });

          const mobMid = await page.evaluate(() => ({
            enterSame: document.querySelector('[data-loader-enter]') === window.__mobNodes.enter,
            moreSame: document.querySelector('[data-loader-menu="more"]') === window.__mobNodes.more,
            olehSame: document.querySelector('[data-loader-opt="oleh_regel"]') === window.__mobNodes.olehRegel,
            engineSame: document.querySelector('[data-loader-engine-toggle]') === window.__mobNodes.engineToggle,
            olehPressed: document.querySelector('[data-loader-opt="oleh_regel"]')?.getAttribute('aria-pressed'),
            statusText: document.getElementById('loader-status')?.textContent?.trim() ?? '',
          }));
          assert.equal(mobMid.enterSame && mobMid.moreSame && mobMid.olehSame && mobMid.engineSame, true,
            `Mobile DOM nodes were replaced across fr locale + liveSchedule hydration: ${JSON.stringify(mobMid)}`);
          assert.equal(mobMid.olehPressed, 'true', 'Mobile queued selection lost after locale hydration');

          // Expand engine panel too so touch target audit covers every interactive loader control.
          await page.tap('[data-loader-engine-toggle]');
          await page.waitForSelector('#loader-engine-panel:not([hidden])');
          await checkNoOverflow(page, 'Mobile_390_fr');
          await checkMinFont(page, 'Mobile_390_fr');

          const smallTargets = await page.evaluate(() => {
            const bad = [];
            for (const el of document.querySelectorAll('#loader button, #loader select')) {
              if (el.closest('[hidden], [inert]')) continue;
              const cs = getComputedStyle(el);
              if (cs.display === 'none' || cs.visibility === 'hidden') continue;
              const r = el.getBoundingClientRect();
              if (r.width < 43.5 || r.height < 43.5) {
                bad.push(`${el.className || el.id || el.tagName}: ${r.width.toFixed(1)}x${r.height.toFixed(1)}`);
              }
            }
            return bad;
          });
          assert.deepEqual(smallTargets, [], `Mobile loader touch targets < 44x44px:\n${smallTargets.join('\n')}`);

          // Verify mobile menu grid stays single-column (no implicit multi-column squeeze).
          const menuWidths = await page.evaluate(() => {
            const menu = document.getElementById('loader-menu-more');
            const menuW = menu?.getBoundingClientRect().width ?? 0;
            const narrow = [];
            for (const child of menu?.querySelectorAll(':scope > .loader-opt, :scope > .loader-play-group, :scope > .loader-featured-btn') ?? []) {
              const r = child.getBoundingClientRect();
              if (r.width < menuW - 24) narrow.push(`${child.className}: ${r.width.toFixed(1)} / ${menuW.toFixed(1)}`);
            }
            return { menuW, narrow };
          });
          assert.deepEqual(menuWidths.narrow, [], `Mobile loader menu items squeezed below single-column width: ${JSON.stringify(menuWidths)}`);
          await snap('04_mobile_390_fr_queued');

          // Release interface gate and verify automatic Playthrough entry with zero second tap.
          ifaceGate.release();
          await page.waitForFunction(() => document.body.classList.contains('is-ready') && Boolean(document.querySelector('.pt-compass:not([hidden])')));
        } finally {
          frGate.release();
          liveGate.release();
          ifaceGate.release();
        }
      });

      assert.equal(errors.length, 0, `Console/page errors detected:\n${errors.join('\n')}`);
      console.log('ALL INTERACTIVE LOADER MID-LOAD TESTS PASSED (0 errors).');
    } finally {
      await browser.close();
    }
  });
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
