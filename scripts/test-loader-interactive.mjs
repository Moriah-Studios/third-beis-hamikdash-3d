#!/usr/bin/env node
/**
 * Playwright regression test for interactive loading-screen buttons mid-load.
 *
 * Verifies against the built `dist/` bundle while the app is actively loading:
 *  1. Desktop EN (1280x800): secondary option mid-load first click, DOM node identity (`===`) &
 *     focus preserved across `liveSchedule` hydration, status non-overwrite, mind-change & auto-entry.
 *  2. Split-tap mid-gesture layout stability (Desktop mouse + real Mobile 390x844 CDP touch):
 *     - `pointerdown` on Live -> `liveSchedule` resolves -> `pointerup` queues Live (never wrong mode!)
 *     - `pointerdown` on Explore -> `#loader-slow` timer fires -> `pointerup` opens Explore cleanly
 *     - `touchstart` on Enter (390x844) -> `boot()` completes loading->ready -> `touchend` enters cleanly (0px jump!)
 *     - Idle loading -> `body.is-loaded` transition keeps `#loader-actions` at 0px vertical shift.
 *  3. Primary Enter click, keyboard `Enter`, single-layer LIFO `Escape` stack (Engine -> Explore),
 *     and deep-link `Escape` for Engine panel (`bypassLoaderPicker === true`).
 *  4. Engine bar mid-load, `#loader-slow-live` strictly below `#loader-actions` (`bdc84377`),
 *     `#loader-ultra-low` immediate switch, and WebGL failure recovery focus + FR->HE re-localization.
 *  5. Desktop HE RTL (1280x800): pure Hebrew queued feedback (0 Latin), DOM identity & auto-entry.
 *  6. Mobile 390x844 (`?lang=fr`) + Tablet 768x1024 (LTR & RTL coarse touch): pure target-language
 *     queued feedback BEFORE locale pack hydration, single-column mobile menu, `>= 44x44 px` touch
 *     targets including legal footer `<a>` links, `>= 11 px` font floor, `0` overflow & auto-entry.
 *  7. Zero uncaught `pageerror`s and zero `console.error` messages across every non-failure run.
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

async function checkTouchTargets(page, label, minPx = 43.5) {
  const smallTargets = await page.evaluate((minSize) => {
    const bad = [];
    for (const el of document.querySelectorAll('#loader button, #loader select, #loader a')) {
      if (el.closest('[hidden], [inert]')) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width < minSize || r.height < minSize) {
        bad.push(`${el.tagName}.${el.className || el.id || el.getAttribute('href') || ''}: ${r.width.toFixed(1)}x${r.height.toFixed(1)}`);
      }
    }
    return bad;
  }, minPx);
  assert.deepEqual(smallTargets, [], `${label}: loader touch targets < ${minPx}px:\n${smallTargets.join('\n')}`);
}

async function main() {
  if (saveDir) await mkdir(saveDir, { recursive: true });

  await withServer(async ({ chromium, url }) => {
    const browser = await chromium.launch({
      headless: true,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
    });
    const errors = [];

    async function withTestPage(label, contextOpts, fn, { allowErrors = false } = {}) {
      const context = await browser.newContext(contextOpts);
      await context.addInitScript(() => {
        try { window.localStorage.setItem('mikdash_walkthrough_v1', 'done'); } catch {}
      });
      const page = await context.newPage();
      page.setDefaultTimeout(60_000);
      if (!allowErrors) {
        page.on('pageerror', (err) => errors.push(`${label} [pageerror]: ${err.message}`));
        page.on('console', (msg) => {
          if (msg.type() === 'error') errors.push(`${label} [console.error]: ${msg.text()}`);
        });
      }
      const snap = async (name) => {
        if (saveDir) await page.screenshot({ path: join(saveDir, `${name}.png`) });
      };
      try {
        await fn(page, snap, context);
      } finally {
        await page.unrouteAll({ behavior: 'ignoreErrors' }).catch(() => {});
        await context.close();
      }
    }

    try {
      console.log('1/6 Desktop EN (1280x800): secondary option mid-load, liveSchedule DOM identity & focus, status non-overwrite, mind-change & auto-entry...');
      await withTestPage('EN_secondary', { viewport: { width: 1280, height: 800 } }, async (page, snap) => {
        const liveGate = createRouteGate(page, LIVE_SCHEDULE_RE);
        const ifaceGate = createRouteGate(page, INTERFACE_RE);
        await Promise.all([liveGate.ready, ifaceGate.ready]);

        try {
          await page.goto(`${url}?lang=en&quality=ultra_low&liveDate=${encodeURIComponent(PROMO_DATE)}`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-menu="more"]', { state: 'visible' });
          await liveGate.waitForHit();

          const preState = await page.evaluate(() => ({
            loaded: document.body.classList.contains('is-loaded'),
            ready: document.body.classList.contains('is-ready'),
          }));
          assert.equal(preState.loaded, false, 'Expected app to still be loading before click');
          assert.equal(preState.ready, false, 'Expected app not ready yet before click');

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

          ifaceGate.release();
          await page.waitForFunction(() => document.body.classList.contains('is-ready') && document.body.classList.contains('keilim-studio-active'));
        } finally {
          liveGate.release();
          ifaceGate.release();
        }
      });

      console.log('2/6 Split-tap mid-gesture immunity (Desktop mouse + Mobile 390x844 real touch: promo, slow prompt, loading->ready)...');
      // 2a: Desktop mouse pointerdown on Live -> liveSchedule resolves -> pointerup queues Live (NOT featured_story).
      await withTestPage('SplitTap_desktop_promo', { viewport: { width: 1280, height: 800 } }, async (page) => {
        const liveGate = createRouteGate(page, LIVE_SCHEDULE_RE);
        const ifaceGate = createRouteGate(page, INTERFACE_RE);
        await Promise.all([liveGate.ready, ifaceGate.ready]);
        try {
          await page.goto(`${url}?lang=en&quality=ultra_low&liveDate=${encodeURIComponent(PROMO_DATE)}`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-menu="more"]', { state: 'visible' });
          await liveGate.waitForHit();
          await page.click('[data-loader-menu="more"]');
          await page.waitForSelector('[data-loader-opt="live"]', { state: 'visible' });
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(280);

          const liveBox = await page.locator('[data-loader-opt="live"]').boundingBox();
          assert.ok(liveBox, 'Expected bounding box for live option');
          await page.mouse.move(liveBox.x + liveBox.width / 2, liveBox.y + liveBox.height / 2);
          await page.mouse.down();

          // Release liveSchedule while mouse button is held down on Live.
          liveGate.release();
          await page.waitForTimeout(350);
          const whileHeld = await page.evaluate(() => ({
            hasPromo: Boolean(document.querySelector('[data-loader-opt="featured_story"]')),
            liveTop: document.querySelector('[data-loader-opt="live"]')?.getBoundingClientRect().top ?? -1,
          }));
          assert.equal(whileHeld.hasPromo, false, 'featured_story must defer insertion while pointer is held down');
          assert.ok(Math.abs(whileHeld.liveTop - liveBox.y) <= 0.5, `Live shifted while held: ${liveBox.y} -> ${whileHeld.liveTop}`);

          await page.mouse.up();
          await page.waitForSelector('[data-loader-opt="featured_story"]', { state: 'visible' });
          const afterUp = await page.evaluate(() => ({
            livePressed: document.querySelector('[data-loader-opt="live"]')?.getAttribute('aria-pressed'),
            promoPressed: document.querySelector('[data-loader-opt="featured_story"]')?.getAttribute('aria-pressed'),
            statusText: document.getElementById('loader-status')?.textContent?.trim() ?? '',
          }));
          assert.equal(afterUp.livePressed, 'true', 'Desktop split-tap must queue Live on pointerup');
          assert.equal(afterUp.promoPressed, 'false', 'Desktop split-tap must NOT click deferred featured_story');
          assert.ok(afterUp.statusText.includes('Happening Right Now'), `Expected Live queued status, got "${afterUp.statusText}"`);
        } finally {
          liveGate.release();
          ifaceGate.release();
        }
      });

      // 2b: Real Mobile 390x844 CDP 2.75s touch hold on Live -> liveSchedule resolves -> touchEnd queues Live (NOT featured_story).
      await withTestPage('SplitTap_mobile_touch_promo_long_hold', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, async (page, _snap, context) => {
        const liveGate = createRouteGate(page, LIVE_SCHEDULE_RE);
        const ifaceGate = createRouteGate(page, INTERFACE_RE);
        await Promise.all([liveGate.ready, ifaceGate.ready]);
        const cdp = await context.newCDPSession(page);
        try {
          await page.goto(`${url}?lang=en&quality=ultra_low&liveDate=${encodeURIComponent(PROMO_DATE)}`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-menu="more"]', { state: 'visible' });
          await liveGate.waitForHit();
          await page.tap('[data-loader-menu="more"]');
          await page.waitForSelector('[data-loader-opt="live"]', { state: 'visible' });
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(280);

          const liveBox = await page.locator('[data-loader-opt="live"]').boundingBox();
          assert.ok(liveBox, 'Expected mobile bounding box for live option');
          const tx = Math.round(liveBox.x + liveBox.width / 2);
          const ty = Math.round(liveBox.y + liveBox.height / 2);

          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [{ x: tx, y: ty, id: 1 }],
          });
          liveGate.release();
          // Hold for 2.75s (well past the former 2.5s timeout): promo must stay deferred for the entire hold!
          await page.waitForTimeout(2750);
          const whileHeld = await page.evaluate(() => ({
            hasPromo: Boolean(document.querySelector('[data-loader-opt="featured_story"]')),
            liveTop: document.querySelector('[data-loader-opt="live"]')?.getBoundingClientRect().top ?? -1,
          }));
          assert.equal(whileHeld.hasPromo, false, '2.75s mobile touch hold must keep featured_story deferred for entire hold');
          assert.ok(Math.abs(whileHeld.liveTop - liveBox.y) <= 0.5, `Mobile Live shifted during 2.75s hold: ${liveBox.y} -> ${whileHeld.liveTop}`);

          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await page.waitForSelector('[data-loader-opt="featured_story"]', { state: 'visible' });
          const afterTouch = await page.evaluate(() => ({
            livePressed: document.querySelector('[data-loader-opt="live"]')?.getAttribute('aria-pressed'),
            promoPressed: document.querySelector('[data-loader-opt="featured_story"]')?.getAttribute('aria-pressed'),
            statusText: document.getElementById('loader-status')?.textContent?.trim() ?? '',
          }));
          assert.equal(afterTouch.livePressed, 'true', '2.75s mobile touch hold must queue Live on release');
          assert.equal(afterTouch.promoPressed, 'false', '2.75s mobile touch hold must NOT accidentally select featured_story');
          assert.ok(afterTouch.statusText.includes('Happening Right Now'), `Expected Live queued status on touch, got "${afterTouch.statusText}"`);
        } finally {
          liveGate.release();
          ifaceGate.release();
          await cdp.detach().catch(() => {});
        }
      });

      // 2b-fr: Real Mobile 390x844 FR locale pack hydration arriving between touchStart and touchEnd on Live + idle FR loading->is-loaded 0px shift.
      await withTestPage('SplitTap_mobile_fr_locale_hydration', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, async (page, _snap, context) => {
        const frGate = createRouteGate(page, FR_LOCALE_RE);
        const liveGate = createRouteGate(page, LIVE_SCHEDULE_RE);
        const ifaceGate = createRouteGate(page, INTERFACE_RE);
        await Promise.all([frGate.ready, liveGate.ready, ifaceGate.ready]);
        const cdp = await context.newCDPSession(page);
        try {
          await page.goto(`${url}?lang=fr&quality=ultra_low&liveDate=${encodeURIComponent(PROMO_DATE)}`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-menu="more"]', { state: 'visible' });
          await frGate.waitForHit();
          await page.tap('[data-loader-menu="more"]');
          await page.waitForSelector('[data-loader-opt="live"]', { state: 'visible' });
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(280);

          const liveBox = await page.locator('[data-loader-opt="live"]').boundingBox();
          assert.ok(liveBox, 'Expected mobile FR bounding box for live option');
          const tx = Math.round(liveBox.x + liveBox.width / 2);
          const ty = Math.round(liveBox.y + liveBox.height / 2);

          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [{ x: tx, y: ty, id: 1 }],
          });
          // Release French locale pack while touch is held down on Live.
          frGate.release();
          await page.waitForTimeout(450);
          const whileHeld = await page.evaluate(() => ({
            liveTop: document.querySelector('[data-loader-opt="live"]')?.getBoundingClientRect().top ?? -1,
          }));
          assert.ok(Math.abs(whileHeld.liveTop - liveBox.y) <= 0.5,
            `FR locale hydration shifted Live while held: ${liveBox.y} -> ${whileHeld.liveTop}`);

          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await page.waitForFunction(() => document.querySelector('[data-loader-opt="live"]')?.getAttribute('aria-pressed') === 'true');
          const afterFrTouch = await page.evaluate(() => ({
            livePressed: document.querySelector('[data-loader-opt="live"]')?.getAttribute('aria-pressed'),
            statusText: document.getElementById('loader-status')?.textContent?.trim() ?? '',
          }));
          assert.equal(afterFrTouch.livePressed, 'true', 'FR locale hydration split-tap must queue Live');
          assert.ok(
            afterFrTouch.statusText.includes('En ce moment au Temple') && afterFrTouch.statusText.includes('S’ouvre dès que c’est prêt'),
            `Expected pure FR Live queued status, got "${afterFrTouch.statusText}"`,
          );
        } finally {
          frGate.release();
          liveGate.release();
          ifaceGate.release();
          await cdp.detach().catch(() => {});
        }
      });

      // Idle FR loading -> body.is-loaded at 390x844 must keep Enter at 0px vertical shift (even across 1-line/2-line FR status).
      await withTestPage('Idle_mobile_fr_loading_to_loaded', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, async (page) => {
        const ifaceGate = createRouteGate(page, INTERFACE_RE);
        await ifaceGate.ready;
        try {
          await page.goto(`${url}?lang=fr&quality=ultra_low`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-enter]', { state: 'visible' });
          await page.evaluate(() => document.fonts.ready);
          await page.waitForFunction(() => Number(document.getElementById('loader-progress')?.getAttribute('aria-valuenow') ?? '0') >= 70);
          const loadingTop = await page.evaluate(() => document.querySelector('[data-loader-enter]')?.getBoundingClientRect().top ?? -1);
          ifaceGate.release();
          await page.waitForFunction(() => document.body.classList.contains('is-loaded'));
          const loadedTop = await page.evaluate(() => document.querySelector('[data-loader-enter]')?.getBoundingClientRect().top ?? -1);
          assert.ok(Math.abs(loadedTop - loadingTop) <= 0.5,
            `FR 390x844 Enter jumped on loading->is-loaded: ${loadingTop} -> ${loadedTop}`);
        } finally {
          ifaceGate.release();
        }
      });

      // 2c: Desktop pointerdown on Explore -> 5.5s slow prompt fires -> pointerup still opens Explore, then slow prompt reveals.
      await withTestPage('SplitTap_slow_prompt_explore', { viewport: { width: 1280, height: 800 } }, async (page) => {
        const ifaceGate = createRouteGate(page, INTERFACE_RE);
        await ifaceGate.ready;
        try {
          const startedAt = Date.now();
          await page.goto(`${url}?lang=en&quality=low`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-menu="more"]', { state: 'visible' });
          await page.evaluate(() => document.fonts.ready);
          // Wait until ~4.0s from navigation, confirm #loader-slow has not appeared yet, then hold Explore past the 5.5s timer.
          const waitUntil4s = Math.max(0, 4000 - (Date.now() - startedAt));
          if (waitUntil4s > 0) await page.waitForTimeout(waitUntil4s);
          assert.equal(await page.evaluate(() => Boolean(document.getElementById('loader-slow')?.hidden)), true,
            'Expected #loader-slow still hidden before starting held press at ~4s');
          const moreBox = await page.locator('[data-loader-menu="more"]').boundingBox();
          assert.ok(moreBox, 'Expected bounding box for Explore button');
          await page.mouse.move(moreBox.x + moreBox.width / 2, moreBox.y + moreBox.height / 2);
          await page.mouse.down();
          await page.waitForTimeout(1900);
          const whileHeld = await page.evaluate(() => ({
            slowHidden: Boolean(document.getElementById('loader-slow')?.hidden),
            moreTop: document.querySelector('[data-loader-menu="more"]')?.getBoundingClientRect().top ?? -1,
          }));
          assert.equal(whileHeld.slowHidden, true, '#loader-slow must defer reveal while user holds Explore button');
          assert.ok(Math.abs(whileHeld.moreTop - moreBox.y) <= 0.5, `Explore button shifted while held: ${moreBox.y} -> ${whileHeld.moreTop}`);

          await page.mouse.up();
          await page.waitForSelector('#loader-menu-more:not([hidden])');
          await page.waitForSelector('#loader-slow:not([hidden])');
          assert.equal(
            await page.evaluate(() => document.querySelector('[data-loader-menu="more"]')?.getAttribute('aria-expanded')),
            'true',
            'Held press on Explore across 5.5s timer must still open Explore menu',
          );
        } finally {
          ifaceGate.release();
        }
      });

      // 2d: Mobile 390x844 portrait touchStart on Enter -> boot finishes loading->ready -> touchEnd enters cleanly (0px shift!),
      // plus idle loading -> body.is-loaded vertical stability check.
      await withTestPage('SplitTap_mobile_loading_to_ready', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, async (page, snap, context) => {
        const ifaceGate = createRouteGate(page, INTERFACE_RE);
        await ifaceGate.ready;
        const cdp = await context.newCDPSession(page);
        try {
          await page.goto(`${url}?lang=en&quality=ultra_low`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-enter]', { state: 'visible' });
          await page.evaluate(() => document.fonts.ready);
          await page.waitForFunction(() => Number(document.getElementById('loader-progress')?.getAttribute('aria-valuenow') ?? '0') >= 70);

          const enterBox = await page.locator('[data-loader-enter]').boundingBox();
          assert.ok(enterBox, 'Expected mobile bounding box for Enter button');
          const tx = Math.round(enterBox.x + enterBox.width / 2);
          const ty = Math.round(enterBox.y + enterBox.height / 2);

          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [{ x: tx, y: ty, id: 1 }],
          });
          // Release interface gate so boot finishes while touch is held down on Enter.
          ifaceGate.release();
          await page.evaluate(() => window.__TEMPLE_APP__.ready);
          await page.waitForTimeout(150);

          const whileHeld = await page.evaluate(() => ({
            enterTop: document.querySelector('[data-loader-enter]')?.getBoundingClientRect().top ?? -1,
            ready: document.body.classList.contains('is-ready'),
          }));
          assert.equal(whileHeld.ready, false, 'App should wait for touch release before entering');
          assert.ok(Math.abs(whileHeld.enterTop - enterBox.y) <= 0.5,
            `Mobile Enter shifted during held loading->ready: ${enterBox.y} -> ${whileHeld.enterTop}`);

          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await page.waitForFunction(() => document.body.classList.contains('is-ready'));
        } finally {
          ifaceGate.release();
          await cdp.detach().catch(() => {});
        }
      });

      // Also verify idle loading -> body.is-loaded produces 0px Enter shift on portrait 390x844.
      await withTestPage('Idle_mobile_loading_to_loaded', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, async (page, snap) => {
        const ifaceGate2 = createRouteGate(page, INTERFACE_RE);
        await ifaceGate2.ready;
        try {
          await page.goto(`${url}?lang=en&quality=ultra_low`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-enter]', { state: 'visible' });
          await page.evaluate(() => document.fonts.ready);
          const loadingTop = await page.evaluate(() => document.querySelector('[data-loader-enter]')?.getBoundingClientRect().top ?? -1);
          ifaceGate2.release();
          await page.waitForFunction(() => document.body.classList.contains('is-loaded'));
          const loadedTop = await page.evaluate(() => document.querySelector('[data-loader-enter]')?.getBoundingClientRect().top ?? -1);
          assert.ok(Math.abs(loadedTop - loadingTop) <= 0.5,
            `Mobile Enter jumped on loading->is-loaded: ${loadingTop} -> ${loadedTop}`);
          await snap('05_mobile_390_loaded');
        } finally {
          ifaceGate2.release();
        }
      });

      console.log('3/6 Desktop EN (1280x800): primary Enter click, keyboard Enter, LIFO Escape stack & deep-link Escape...');
      await withTestPage('EN_enter_and_escape', { viewport: { width: 1280, height: 800 } }, async (page) => {
        const ifaceGate = createRouteGate(page, INTERFACE_RE);
        await ifaceGate.ready;
        try {
          await page.goto(`${url}?lang=en&quality=ultra_low`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-enter]', { state: 'visible' });

          // Open Engine FIRST, then Explore SECOND -> Escape must close Explore first, then Engine.
          await page.click('[data-loader-engine-toggle]');
          await page.waitForSelector('#loader-engine-panel:not([hidden])');
          await page.click('[data-loader-menu="more"]');
          await page.waitForSelector('#loader-menu-more:not([hidden])');

          await page.keyboard.press('Escape');
          const afterEsc1 = await page.evaluate(() => ({
            moreHidden: Boolean(document.getElementById('loader-menu-more')?.hidden),
            engineHidden: Boolean(document.getElementById('loader-engine-panel')?.hidden),
            focusOnMore: document.activeElement === document.querySelector('[data-loader-menu="more"]'),
          }));
          assert.equal(afterEsc1.moreHidden, true, '1st Escape must close most recently opened panel (Explore)');
          assert.equal(afterEsc1.engineHidden, false, '1st Escape must leave earlier Engine panel open');
          assert.equal(afterEsc1.focusOnMore, true, '1st Escape must restore focus to Explore toggle');

          await page.keyboard.press('Escape');
          const afterEsc2 = await page.evaluate(() => ({
            engineHidden: Boolean(document.getElementById('loader-engine-panel')?.hidden),
            focusOnEngine: document.activeElement === document.querySelector('[data-loader-engine-toggle]'),
          }));
          assert.equal(afterEsc2.engineHidden, true, '2nd Escape must close Engine panel');
          assert.equal(afterEsc2.focusOnEngine, true, '2nd Escape must restore focus to Engine toggle');

          // Primary Enter click mid-load.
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

      // Deep-link Escape (bypassLoaderPicker === true) must still close #loader-engine-panel
      await withTestPage('EN_deeplink_escape', { viewport: { width: 1280, height: 800 } }, async (page) => {
        const ifaceGateDeep = createRouteGate(page, INTERFACE_RE);
        await ifaceGateDeep.ready;
        try {
          await page.goto(`${url}?era=mishkan&quality=ultra_low`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-engine-toggle]', { state: 'visible' });
          await page.click('[data-loader-engine-toggle]');
          await page.waitForSelector('#loader-engine-panel:not([hidden])');
          await page.keyboard.press('Escape');
          const deepEsc = await page.evaluate(() => ({
            panelHidden: Boolean(document.getElementById('loader-engine-panel')?.hidden),
            focusOnToggle: document.activeElement === document.querySelector('[data-loader-engine-toggle]'),
          }));
          assert.equal(deepEsc.panelHidden, true, 'Deep-link Escape must close Engine panel');
          assert.equal(deepEsc.focusOnToggle, true, 'Deep-link Escape must restore focus to Engine toggle');
        } finally {
          ifaceGateDeep.release();
        }
      });

      console.log('4/6 Desktop EN (1280x800): engine bar, #loader-slow-live (bdc84377) + Ultra-Low switch & WebGL failure recovery focus/re-localization...');
      await withTestPage('EN_slow_and_engine', { viewport: { width: 1280, height: 800 } }, async (page, snap) => {
        const ifaceGate = createRouteGate(page, INTERFACE_RE);
        await ifaceGate.ready;
        try {
          await page.goto(`${url}?lang=en&quality=low`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-loader-enter]', { state: 'visible' });

          const beforeRect = await page.evaluate(() => document.getElementById('loader-actions')?.getBoundingClientRect().toJSON());
          assert.ok(beforeRect && beforeRect.height > 0, 'Expected visible #loader-actions before slow prompt');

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

          await page.keyboard.press('Escape');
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

      // Medium #4: WebGL boot failure recovery focus + FR -> HE live re-localization.
      await withTestPage('Failure_recovery_focus_and_i18n', { viewport: { width: 1280, height: 800 } }, async (page, snap) => {
        await page.addInitScript(() => {
          const orig = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
            if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') return null;
            return orig.call(this, type, ...rest);
          };
        });
        await page.goto(`${url}?lang=fr&quality=ultra_low`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => document.body.classList.contains('is-failed'), undefined, { timeout: 20_000 });

        const frFailed = await page.evaluate(() => {
          window.__errNodes = {
            reload: document.querySelector('[data-loader-error-reload]'),
            safe: document.querySelector('[data-loader-error-safe]'),
          };
          return {
            focusOnReload: document.activeElement === window.__errNodes.reload,
            statusText: document.getElementById('loader-status')?.textContent?.trim() ?? '',
            hintText: document.querySelector('[data-loader-error-hint]')?.textContent?.trim() ?? '',
            reloadText: window.__errNodes.reload?.textContent?.trim() ?? '',
          };
        });
        assert.equal(frFailed.focusOnReload, true, 'WebGL failure recovery must focus primary recovery button instead of BODY');
        assert.ok(frFailed.hintText.includes('accélération matérielle'), `Expected French error hint, got: "${frFailed.hintText}"`);

        // Switch language from FR -> HE while body.is-failed is active.
        await page.selectOption('[data-loader-lang-select]', 'he');
        await page.waitForFunction(() => document.documentElement.lang === 'he' && document.documentElement.dir === 'rtl');
        const heFailed = await page.evaluate(() => ({
          reloadSame: document.querySelector('[data-loader-error-reload]') === window.__errNodes.reload,
          safeSame: document.querySelector('[data-loader-error-safe]') === window.__errNodes.safe,
          focusInLoader: Boolean(document.getElementById('loader')?.contains(document.activeElement)),
          statusText: document.getElementById('loader-status')?.textContent?.trim() ?? '',
          hintText: document.querySelector('[data-loader-error-hint]')?.textContent?.trim() ?? '',
          reloadText: document.querySelector('[data-loader-error-reload]')?.textContent?.trim() ?? '',
          safeText: document.querySelector('[data-loader-error-safe]')?.textContent?.trim() ?? '',
        }));
        assert.equal(heFailed.reloadSame, true, 'Failure reload button must re-localize in place');
        assert.equal(heFailed.safeSame, true, 'Failure safe-mode button must re-localize in place');
        assert.equal(heFailed.focusInLoader, true, 'Focus must stay inside #loader after failure language switch');
        assert.ok(heFailed.statusText.length > 0 && !/[A-Za-z]/.test(heFailed.statusText),
          `HE failure status must be pure Hebrew, got: "${heFailed.statusText}"`);
        assert.ok(heFailed.hintText.length > 0 && !/[A-Za-z]/.test(heFailed.hintText),
          `HE failure hint must be pure Hebrew, got: "${heFailed.hintText}"`);
        assert.ok(heFailed.reloadText.length > 0 && !/[A-Za-z]/.test(heFailed.reloadText),
          `HE reload button must be pure Hebrew, got: "${heFailed.reloadText}"`);
        if (heFailed.safeText) {
          assert.ok(!/[A-Za-z]/.test(heFailed.safeText), `HE safe-mode button must be pure Hebrew, got: "${heFailed.safeText}"`);
        }
        await snap('06_desktop_he_failed_recovery');
      }, { allowErrors: true });

      console.log('5/6 Desktop HE RTL (1280x800): pure Hebrew queued feedback, DOM identity & auto-entry...');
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

      console.log('6/6 Mobile 390x844 (?lang=fr eager pure-FR pre-hydration) & Tablet 768x1024 (LTR/RTL >=44px incl. legal footer)...');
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
          // Medium #6: Even BEFORE frGate resolves, queued feedback must be pure French (no mixed English).
          const preHydrationFr = await page.evaluate(() => ({
            pressed: document.querySelector('[data-loader-opt="oleh_regel"]')?.getAttribute('aria-pressed'),
            statusText: document.getElementById('loader-status')?.textContent?.trim() ?? '',
            subText: document.querySelector('[data-loader-opt="oleh_regel"] .loader-opt-sub')?.textContent?.trim() ?? '',
            badgeText: document.getElementById('loader-state-badge')?.textContent?.trim() ?? '',
          }));
          assert.equal(preHydrationFr.pressed, 'true', 'Mobile tap before locale pack load must immediately mark selection queued');
          assert.ok(
            preHydrationFr.statusText.includes('Pèlerin à Pessa’h') && preHydrationFr.statusText.includes('S’ouvre dès que c’est prêt'),
            `Pre-hydration FR queued status must not mix English, got: "${preHydrationFr.statusText}"`,
          );
          assert.equal(preHydrationFr.subText, 'S’ouvre dès que c’est prêt', `Pre-hydration FR sub must be pure French, got: "${preHydrationFr.subText}"`);
          assert.ok(preHydrationFr.badgeText.includes('Chargement'), `Pre-hydration FR badge must be French, got: "${preHydrationFr.badgeText}"`);

          // Release locale pack + liveSchedule while boot continues toward interface gate.
          frGate.release();
          liveGate.release();
          await page.waitForSelector('[data-loader-opt="featured_story"]', { state: 'visible' });
          await page.waitForFunction(() => Number(document.getElementById('loader-progress')?.getAttribute('aria-valuenow') ?? '0') >= 70);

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
          assert.ok(mobMid.statusText.includes('Pèlerin à Pessa’h') && mobMid.statusText.includes('S’ouvre dès que c’est prêt'));

          await page.tap('[data-loader-engine-toggle]');
          await page.waitForSelector('#loader-engine-panel:not([hidden])');
          await checkNoOverflow(page, 'Mobile_390_fr');
          await checkMinFont(page, 'Mobile_390_fr');
          await checkTouchTargets(page, 'Mobile_390_fr');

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

          ifaceGate.release();
          await page.waitForFunction(() => document.body.classList.contains('is-ready') && Boolean(document.querySelector('.pt-compass:not([hidden])')));
        } finally {
          frGate.release();
          liveGate.release();
          ifaceGate.release();
        }
      });

      // Medium #7: Tablet 768x1024 coarse pointer (LTR & RTL) — all controls including footer legal links >= 44x44px.
      for (const tabletLang of ['en', 'he']) {
        await withTestPage(`Tablet_768_${tabletLang}`, { viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true }, async (page, snap) => {
          const ifaceGate = createRouteGate(page, INTERFACE_RE);
          await ifaceGate.ready;
          try {
            await page.goto(`${url}?lang=${tabletLang}&quality=ultra_low`, { waitUntil: 'domcontentloaded' });
            await page.waitForSelector('[data-loader-enter]', { state: 'visible' });
            await page.tap('[data-loader-engine-toggle]');
            await page.waitForSelector('#loader-engine-panel:not([hidden])');
            await checkNoOverflow(page, `Tablet_768_${tabletLang}`);
            await checkMinFont(page, `Tablet_768_${tabletLang}`);
            await checkTouchTargets(page, `Tablet_768_${tabletLang}`);
            if (tabletLang === 'he') await snap('07_tablet_768_he');
          } finally {
            ifaceGate.release();
          }
        });
      }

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
