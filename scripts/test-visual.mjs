/**
 * Automated Headless Chromium Visual & Mobile HUD Smoke Test.
 *
 * Verifies the built `dist/` bundle across key views & mobile touch layout:
 *  - Zero uncaught page errors
 *  - Mobile thumbstick (`.hud-pad`) clears the Sequence Stage bar (`.hud-stage`) with >= 4 px gap
 *  - Settings Renderer selector (`webgl` / `webgpu`) renders cleanly
 *  - East Kevesh Shittah syncs cleanly with `daily_terumas_hadeshen`
 *  - New Tanach & Gemara 3D animated stories launch cleanly with zero errors
 *  - Part 2 UX Audit Regression Matrix (UX-060): 1440×900 en (H1, >=11px floor, single-layer Esc),
 *    1280×720 ru (Cyrillic webfonts, loader lang clip, Kedushah lang), 1280×720 fr (minimap fit,
 *    Kedushah lang), 768×1024 he (RTL, >=44px touch targets, >=11px floor), 390×844 yi (RTL loader
 *    & Kedushah), 390×844 en (vc-journey-strip >=300px, auto-dismiss, Playthrough >=44px & era
 *    select width, 44px hud-restore), 844×390 en (subtabs mask none, stage/rail clearance)
 *
 * Usage:
 *   npm run build && npm run test:visual
 *   node scripts/test-visual.mjs --save-dir /tmp/smoke
 *   node scripts/test-visual.mjs --ux-only --save-dir /tmp/ux
 */
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { withServer } from './render-stills.mjs';

const { values } = parseArgs({
  options: {
    'save-dir': { type: 'string' },
    'ux-only': { type: 'boolean', default: false },
  },
});
const saveDir = values['save-dir'] ? values['save-dir'] : null;
const uxOnly = Boolean(values['ux-only']);

async function main() {
  if (saveDir) await mkdir(saveDir, { recursive: true });

  await withServer(async ({ chromium, url }) => {
    const browser = await chromium.launch({
      headless: true,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
    });
    try {
      if (!uxOnly) {
        const context = await browser.newContext({
          viewport: { width: 412, height: 915 },
          hasTouch: true,
          isMobile: true,
        });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

        async function open(qs) {
          await page.goto(`${url}${qs}`, { waitUntil: 'domcontentloaded' });
          await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__), undefined, { timeout: 30000 });
          await page.evaluate(() => window.__TEMPLE_APP__.ready);
          await page.waitForTimeout(450);
        }

        async function snap(name) {
          if (saveDir) await page.screenshot({ path: join(saveDir, `${name}.png`) });
        }

        console.log('1/6 Checking mobile HUD layout (joystick vs stage bar + renderer select)...');
        await open('?seq=tamid&stage=daily_terumas_hadeshen&deterministic=1');
        const layout = await page.evaluate(() => {
          const pad = document.querySelector('.hud-pad');
          const stage = document.querySelector('.hud-stage');
          const renderer = document.querySelector('[data-ref="renderer"]');
          const opts = renderer ? [...renderer.querySelectorAll('option')].map((o) => o.value) : [];
          return {
            padRect: pad?.getBoundingClientRect().toJSON() ?? null,
            stageRect: stage?.getBoundingClientRect().toJSON() ?? null,
            rendererOpts: opts,
          };
        });
        assert.ok(layout.padRect && layout.stageRect, 'Expected mobile .hud-pad and .hud-stage');
        assert.ok(
          layout.padRect.bottom <= layout.stageRect.top - 4,
          `Joystick overlaps stage bar: pad.bottom=${layout.padRect.bottom}, stage.top=${layout.stageRect.top}`,
        );
        assert.deepEqual(layout.rendererOpts, ['webgl', 'webgpu'], 'Expected WebGL + WebGPU options in renderer selector');
        await snap('01_mobile_terumas_south');

        console.log('2/6 Checking Birkas Kohanim mobile stage bar, callouts default off & dock clearance...');
        await open('?seq=tamid&stage=daily_birkas_kohanim_shir&deterministic=1');
        const bkLayout = await page.evaluate(() => {
          const stage = document.querySelector('.hud-stage');
          const rail = document.querySelector('.hud-rail');
          const visibleCallouts = [...document.querySelectorAll('.stage-callout')].filter((el) => !el.hidden);
          return {
            stageRect: stage?.getBoundingClientRect().toJSON() ?? null,
            railRect: rail?.getBoundingClientRect().toJSON() ?? null,
            visibleCalloutCount: visibleCallouts.length,
            compact: Boolean(stage?.classList.contains('is-compact')),
          };
        });
        assert.ok(bkLayout.stageRect && bkLayout.railRect, 'Expected .hud-stage and .hud-rail on mobile Birkas Kohanim');
        assert.ok(bkLayout.compact, 'Expected .hud-stage to start compact');
        assert.ok(
          bkLayout.stageRect.bottom <= bkLayout.railRect.top - 4,
          `Stage bar overlaps mobile dock: stage.bottom=${bkLayout.stageRect.bottom}, rail.top=${bkLayout.railRect.top}`,
        );
        assert.ok(
          bkLayout.stageRect.height <= 135,
          `Compact mobile .hud-stage too tall: height=${bkLayout.stageRect.height}`,
        );
        assert.equal(bkLayout.visibleCalloutCount, 0, 'Expected 3D stage callouts hidden by default on load');
        await snap('01b_mobile_birkas_default');

        await page.click('[data-ref="stageToggle"]');
        await page.click('[data-ref="stageLabels"]');
        await page.evaluate(() => window.__TEMPLE_APP__.renderFrame());
        await page.waitForTimeout(200);
        const bkLabelsOn = await page.evaluate(() => {
          const top = document.querySelector('.hud-top')?.getBoundingClientRect().toJSON() ?? null;
          const stage = document.querySelector('.hud-stage')?.getBoundingClientRect().toJSON() ?? null;
          const callouts = [...document.querySelectorAll('.stage-callout')]
            .filter((el) => !el.hidden)
            .map((el) => ({ text: el.textContent?.trim() ?? '', rect: el.getBoundingClientRect().toJSON() }));
          return { top, stage, callouts };
        });
        assert.ok(bkLabelsOn.callouts.length >= 1, 'Expected at least 1 visible callout after toggling Labels on');
        for (const c of bkLabelsOn.callouts) {
          if (bkLabelsOn.top) {
            assert.ok(c.rect.top >= bkLabelsOn.top.bottom - 1, `Callout "${c.text}" overlaps .hud-top`);
          }
          if (bkLabelsOn.stage) {
            assert.ok(c.rect.bottom <= bkLabelsOn.stage.top + 1, `Callout "${c.text}" overlaps .hud-stage`);
          }
        }
        await snap('01c_mobile_birkas_labels_on');

        // Collapse Details again before checking chrome fade behavior on normal load
        console.log('3/6 Checking chrome stays normal on load and fades only after user navigation...');
        await open('?era=bayis_shlishi');
        await page.waitForTimeout(1000);
        const loadChrome = await page.evaluate(() => ({
          quiet: document.querySelector('.hud')?.classList.contains('is-chrome-quiet') ?? false,
          topOpacity: Number(getComputedStyle(document.querySelector('.hud-top')).opacity),
          railOpacity: Number(getComputedStyle(document.querySelector('.hud-rail')).opacity),
        }));
        assert.equal(loadChrome.quiet, false, 'HUD chrome must NOT fade on load before user zooms/drags/navigates');
        assert.ok(loadChrome.topOpacity >= 0.99 && loadChrome.railOpacity >= 0.99, `HUD chrome must be full opacity on load: ${JSON.stringify(loadChrome)}`);
        await snap('01d_mobile_load_normal');

        await page.evaluate(() => {
          const canvas = document.querySelector('canvas');
          canvas?.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true }));
        });
        await page.waitForFunction(() => document.querySelector('.hud')?.classList.contains('is-chrome-quiet'), undefined, { timeout: 25000 });
        await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.hud-top')).opacity) < 0.5, undefined, { timeout: 10000 });
        const fadedChrome = await page.evaluate(() => ({
          topOpacity: Number(getComputedStyle(document.querySelector('.hud-top')).opacity),
          railOpacity: Number(getComputedStyle(document.querySelector('.hud-rail')).opacity),
        }));
        assert.ok(fadedChrome.topOpacity < 0.5 && fadedChrome.railOpacity < 0.5, `Expected faded chrome after wheel: ${JSON.stringify(fadedChrome)}`);

        await page.evaluate(() => {
          const topEl = document.querySelector('.hud-top');
          topEl?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1 }));
        });
        const quietImmediatelyAfterTap = await page.evaluate(() => document.querySelector('.hud')?.classList.contains('is-chrome-quiet') ?? false);
        assert.equal(quietImmediatelyAfterTap, false, 'HUD chrome must immediately wake when user taps .hud-top');
        await page.waitForTimeout(600);
        const quietLaterAfterTap = await page.evaluate(() => document.querySelector('.hud')?.classList.contains('is-chrome-quiet') ?? false);
        assert.equal(quietLaterAfterTap, false, 'HUD chrome must remain normal after waking until user navigates again');

        console.log('4/6 Checking East Kevesh Shittah + Living Avodah sync...');
        await open('?seq=tamid&stage=daily_terumas_hadeshen&shittah=keveshDirection:east&deterministic=1');
        await snap('02_terumas_east_kevesh');

        console.log('5/6 Checking Keilim Studio (Solomon Cheruvim)...');
        await open('?inspect=solomon_cheruvim&explode=0.5&deterministic=1');
        const studioVisible = await page.evaluate(() => document.body.classList.contains('keilim-studio-active'));
        assert.ok(studioVisible, 'Expected keilim-studio-active body class');
        await snap('03_keilim_solomon');

        console.log('6/6 Checking new 3D animated Tanach & Gemara stories...');
        await open('?deterministic=1');
        for (const [id, sceneIdx, file] of [
          ['yehoyada_yoash', 2, '04_story_yoash_crowned'],
          ['rabban_gamliel_shohevah', 1, '05_story_shohevah_torches'],
          ['chanukah_menorah', 2, '06_story_chanukah_kindling'],
        ]) {
          await page.evaluate(async ([storyId, idx]) => {
            await window.__TEMPLE_APP__.startStory(storyId, idx);
            await window.__TEMPLE_APP__.renderFrame();
          }, [id, sceneIdx]);
          await page.waitForTimeout(500);
          const active = await page.evaluate(() => document.body.classList.contains('story-active'));
          assert.ok(active, `Expected story-active for ${id}:${sceneIdx}`);
          await snap(file);
        }

        console.log('Verifying zero uncaught runtime errors in Part 1...');
        assert.equal(errors.length, 0, `Uncaught page errors:\n${errors.join('\n')}`);
        await context.close();
      }

      // Part 2 — Multi-Viewport & Multi-Language UX Audit Regression Matrix (UX-060)
      const uxErrors = [];
      async function withUxPage(label, opts, fn) {
        const ctx = await browser.newContext({ reducedMotion: 'reduce', ...opts });
        await ctx.addInitScript(() => {
          try { window.localStorage.setItem('mikdash_walkthrough_v1', 'done'); } catch {}
        });
        const p = await ctx.newPage();
        p.setDefaultTimeout(60000);
        p.on('pageerror', (err) => uxErrors.push(`${label}: ${err.message}`));
        const snapUx = async (name) => {
          if (saveDir) await p.screenshot({ path: join(saveDir, `${name}.png`) });
        };
        try {
          await fn(p, snapUx);
        } finally {
          await ctx.close();
        }
      }

      const checkNoOverflow = async (p, label) => {
        const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(ov <= 1, `${label}: horizontal overflow ${ov}px`);
      };

      const checkMinFont = async (p, label) => {
        const tiny = await p.evaluate(() => {
          const bad = [];
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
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
        assert.deepEqual(tiny, [], `${label}: visible text below 11px:\n${tiny.join('\n')}`);
      };

      console.log('UX 1/7 Desktop 1440×900 (en/ltr): H1, >=11px floor, single-layer Escape...');
      await withUxPage('UX1_1440_en', { viewport: { width: 1440, height: 900 } }, async (p, snapUx) => {
        await p.goto(`${url}?lang=en&quality=ultra_low`, { waitUntil: 'domcontentloaded' });
        await p.waitForFunction(() => document.body.classList.contains('is-loaded'), undefined, { timeout: 90000 });
        await p.click('[data-loader-enter]');
        await p.waitForFunction(() => document.body.classList.contains('is-ready'), undefined, { timeout: 90000 });
        await p.waitForTimeout(400);
        await checkNoOverflow(p, 'UX1_1440_en');
        await checkMinFont(p, 'UX1_1440_en');
        const boot = await p.evaluate(() => {
          const h1s = [...document.querySelectorAll('h1')].filter((el) => {
            const s = getComputedStyle(el);
            return s.display !== 'none' && s.visibility !== 'hidden' && !el.closest('[inert], [hidden]');
          });
          return {
            h1Count: h1s.length,
            h1Class: h1s[0]?.className ?? '',
            loaderInert: Boolean(document.getElementById('loader')?.inert),
            uiInert: Boolean(document.getElementById('ui')?.inert),
          };
        });
        assert.equal(boot.h1Count, 1, `Expected 1 active h1, got ${boot.h1Count}`);
        assert.equal(boot.h1Class, 'hud-brand-heading', `Expected hud-brand-heading h1, got ${boot.h1Class}`);
        assert.ok(boot.loaderInert && !boot.uiInert, 'Expected #loader inert and #ui interactive');
        await snapUx('07_desktop_1440_en');

        // Single-layer Escape #1: MeasureRuler + CommandPalette
        await p.click('[data-rail="views"]');
        await p.waitForFunction(() => Boolean(document.querySelector('.hud.has-drawer .hud-drawer[data-view="views"] [data-ref="measure"]')), undefined, { timeout: 30000 });
        await p.click('[data-ref="measure"]');
        await p.waitForFunction(() => Boolean(document.querySelector('.measure-pill:not([hidden])')), undefined, { timeout: 30000 });
        await p.click('[data-rail="views"]');
        await p.waitForTimeout(150);
        await p.keyboard.press('/');
        await p.waitForFunction(() => Boolean(document.querySelector('.cmdp-backdrop:not([hidden])')), undefined, { timeout: 30000 });
        await p.keyboard.press('Escape');
        await p.waitForTimeout(200);
        const esc1 = await p.evaluate(() => ({
          cmdpHidden: Boolean(document.querySelector('.cmdp-backdrop')?.hidden),
          rulerHidden: Boolean(document.querySelector('.measure-pill')?.hidden),
        }));
        assert.ok(esc1.cmdpHidden && !esc1.rulerHidden, `Single-layer Esc #1 failed: ${JSON.stringify(esc1)}`);
        await p.keyboard.press('Escape');
        await p.waitForTimeout(200);
        assert.equal(await p.evaluate(() => Boolean(document.querySelector('.measure-pill')?.hidden)), true, 'Second Esc should close MeasureRuler');
      });

      // Single-layer Escape #2 in its own fresh deterministic context: Sanctuary Cutaway + tamid Avodah
      await withUxPage('UX1b_1440_en_cutaway', { viewport: { width: 1440, height: 900 } }, async (p) => {
        await p.goto(`${url}?lang=en&quality=ultra_low&seq=tamid&stage=daily_terumas_hadeshen&deterministic=1`, { waitUntil: 'domcontentloaded' });
        await p.waitForFunction(() => Boolean(window.__TEMPLE_APP__), undefined, { timeout: 60000 });
        await p.evaluate(() => window.__TEMPLE_APP__.ready);
        await p.waitForFunction(() => document.body.classList.contains('is-ready'), undefined, { timeout: 30000 });
        await p.waitForFunction(() => Boolean(document.querySelector('.hud-stage:not([hidden])')), undefined, { timeout: 30000 });
        await p.click('[data-rail="views"]');
        await p.waitForFunction(() => Boolean(document.querySelector('.hud.has-drawer .hud-drawer[data-view="views"] [data-sanctuary-cutaway]')), undefined, { timeout: 30000 });
        await p.click('[data-sanctuary-cutaway]');
        await p.waitForFunction(() => Boolean(document.querySelector('.cutaway-card:not([hidden])')), undefined, { timeout: 30000 });
        await p.keyboard.press('Escape');
        await p.waitForTimeout(200);
        const esc2 = await p.evaluate(() => ({
          cutawayHidden: Boolean(document.querySelector('.cutaway-card')?.hidden),
          stageHidden: Boolean(document.querySelector('.hud-stage')?.hidden),
        }));
        assert.ok(esc2.cutawayHidden && !esc2.stageHidden, `Single-layer Esc #2 failed: ${JSON.stringify(esc2)}`);
      });

      console.log('UX 2/7 Laptop 1280×720 (ru/ltr): Cyrillic webfonts, loader lang bounds, Kedushah lang...');
      await withUxPage('UX2_1280_ru', { viewport: { width: 1280, height: 720 } }, async (p, snapUx) => {
        await p.goto(`${url}?lang=ru&quality=ultra_low`, { waitUntil: 'domcontentloaded' });
        await p.waitForFunction(() => document.body.classList.contains('is-loaded'), undefined, { timeout: 90000 });
        await p.click('[data-loader-menu="more"]');
        await p.waitForTimeout(300);
        await p.evaluate(() => document.fonts.ready);
        const ruLoader = await p.evaluate(() => {
          const cyrillicFontsLoaded = [...document.fonts]
            .filter((f) => f.status === 'loaded' && /U\+0?4[0-9a-f]{2}/i.test(f.unicodeRange))
            .map((f) => `${f.family} (${f.unicodeRange.slice(0, 20)})`);
          const langRect = document.querySelector('.loader-lang-select')?.getBoundingClientRect();
          return {
            cyrillicFontsLoaded,
            langTop: langRect ? Math.round(langRect.top) : -1,
            langBottom: langRect ? Math.round(langRect.bottom) : -1,
          };
        });
        assert.ok(ruLoader.cyrillicFontsLoaded.length > 0, `Expected loaded Cyrillic webfonts for ru, got ${JSON.stringify(ruLoader)}`);
        assert.ok(ruLoader.langTop >= 0 && ruLoader.langBottom <= 720, `Loader language selector clipped: ${JSON.stringify(ruLoader)}`);
        await snapUx('08_laptop_1280_ru_loader');
        await p.click('[data-loader-enter]');
        await p.waitForFunction(() => document.body.classList.contains('is-ready'), undefined, { timeout: 90000 });
        await p.waitForTimeout(350);
        await checkNoOverflow(p, 'UX2_1280_ru');
        await p.click('[data-rail="views"]');
        await p.waitForFunction(() => Boolean(document.querySelector('[data-ref="kedushah"]')), undefined, { timeout: 30000 });
        await p.click('[data-ref="kedushah"]');
        await p.waitForFunction(() => Boolean(document.querySelector('.kedushah-panel:not([hidden])')), undefined, { timeout: 30000 });
        const kpRu = await p.evaluate(() => {
          const el = document.querySelector('.kedushah-panel');
          return { lang: el?.getAttribute('lang'), text: el?.textContent?.slice(0, 260) ?? '' };
        });
        assert.equal(kpRu.lang, 'ru', `Expected ru kedushah-panel lang, got ${kpRu.lang}`);
        assert.ok(!kpRu.text.includes('Outside Jerusalem') && !kpRu.text.includes('Inner service'), `Russian Kedushah leaked English: ${kpRu.text}`);
      });

      console.log('UX 3/7 Laptop 1280×720 (fr/ltr): minimap title fit & Kedushah lang...');
      await withUxPage('UX3_1280_fr', { viewport: { width: 1280, height: 720 } }, async (p, snapUx) => {
        await p.goto(`${url}?lang=fr&quality=ultra_low&era=bayis_shlishi&deterministic=1`, { waitUntil: 'domcontentloaded' });
        await p.waitForFunction(() => Boolean(window.__TEMPLE_APP__), undefined, { timeout: 60000 });
        await p.evaluate(() => window.__TEMPLE_APP__.ready);
        await p.waitForFunction(() => document.body.classList.contains('is-ready'), undefined, { timeout: 30000 });
        await p.waitForTimeout(400);
        await checkNoOverflow(p, 'UX3_1280_fr');
        const mmFit = await p.evaluate(() => {
          const el = document.querySelector('.mm-label');
          return el ? { text: el.textContent?.trim(), sw: el.scrollWidth, cw: el.clientWidth } : null;
        });
        assert.ok(mmFit && mmFit.sw <= mmFit.cw + 1, `French minimap label truncated: ${JSON.stringify(mmFit)}`);
        await p.click('[data-rail="views"]');
        await p.waitForFunction(() => Boolean(document.querySelector('[data-ref="kedushah"]')), undefined, { timeout: 30000 });
        await p.click('[data-ref="kedushah"]');
        await p.waitForFunction(() => Boolean(document.querySelector('.kedushah-panel:not([hidden])')), undefined, { timeout: 30000 });
        const kpFr = await p.evaluate(() => {
          const el = document.querySelector('.kedushah-panel');
          return { lang: el?.getAttribute('lang'), text: el?.textContent?.slice(0, 260) ?? '' };
        });
        assert.equal(kpFr.lang, 'fr', `Expected fr kedushah-panel lang, got ${kpFr.lang}`);
        assert.ok(kpFr.text.includes('Kédoucha') && !kpFr.text.includes('Inner service'), `French Kedushah mismatch: ${kpFr.text}`);
        await snapUx('09_laptop_1280_fr_kedushah');
      });

      console.log('UX 4/7 Tablet 768×1024 (he/rtl): RTL, >=44px targets & >=11px floor...');
      await withUxPage('UX4_768_he', { viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true }, async (p, snapUx) => {
        await p.goto(`${url}?lang=he&quality=ultra_low&era=bayis_shlishi&deterministic=1`, { waitUntil: 'domcontentloaded' });
        await p.waitForFunction(() => Boolean(window.__TEMPLE_APP__), undefined, { timeout: 60000 });
        await p.evaluate(() => window.__TEMPLE_APP__.ready);
        await p.waitForFunction(() => document.body.classList.contains('is-ready'), undefined, { timeout: 30000 });
        await p.waitForTimeout(400);
        assert.equal(await p.evaluate(() => document.documentElement.dir), 'rtl', 'Expected dir=rtl on he');
        await checkNoOverflow(p, 'UX4_768_he');
        await checkMinFont(p, 'UX4_768_he');
        const small = await p.evaluate(() => [...document.querySelectorAll('.hud-rail button, .hud-top-actions button')]
          .filter((el) => getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0)
          .map((el) => ({ name: el.dataset.rail || el.dataset.ref || el.className, h: Math.round(el.getBoundingClientRect().height) }))
          .filter((x) => x.h < 44));
        assert.deepEqual(small, [], `Tablet targets <44px: ${JSON.stringify(small)}`);
        await snapUx('10_tablet_768_he');
      });

      console.log('UX 5/7 Mobile 390×844 (yi/rtl): RTL loader & Kedushah lang...');
      await withUxPage('UX5_390_yi', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, async (p, snapUx) => {
        await p.goto(`${url}?lang=yi&quality=ultra_low`, { waitUntil: 'domcontentloaded' });
        await p.waitForFunction(() => document.body.classList.contains('is-loaded'), undefined, { timeout: 90000 });
        const rootAttrs = await p.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir }));
        assert.equal(rootAttrs.lang, 'yi');
        assert.equal(rootAttrs.dir, 'rtl');
        await checkNoOverflow(p, 'UX5_390_yi_loader');
        await p.click('[data-loader-enter]');
        await p.waitForFunction(() => document.body.classList.contains('is-ready'), undefined, { timeout: 90000 });
        await p.waitForTimeout(350);
        await checkNoOverflow(p, 'UX5_390_yi');
        await p.click('[data-rail="views"]');
        await p.waitForFunction(() => Boolean(document.querySelector('[data-ref="kedushah"]')), undefined, { timeout: 30000 });
        await p.click('[data-ref="kedushah"]');
        await p.waitForFunction(() => Boolean(document.querySelector('.kedushah-panel:not([hidden])')), undefined, { timeout: 30000 });
        const kpYi = await p.evaluate(() => {
          const el = document.querySelector('.kedushah-panel');
          return { lang: el?.getAttribute('lang'), dir: el?.getAttribute('dir') };
        });
        assert.equal(kpYi.lang, 'yi', `Expected yi kedushah-panel lang, got ${kpYi.lang}`);
        assert.equal(kpYi.dir, 'rtl', `Expected rtl kedushah-panel dir, got ${kpYi.dir}`);
        await snapUx('11_mobile_390_yi_kedushah');
      });

      console.log('UX 6/7 Mobile 390×844 (en/ltr): vc-journey-strip, Playthrough >=44px/era width & 44px hud-restore...');
      await withUxPage('UX6_390_en', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, async (p, snapUx) => {
        await p.goto(`${url}?lang=en&quality=ultra_low&era=bayis_shlishi`, { waitUntil: 'domcontentloaded' });
        await p.waitForFunction(() => document.body.classList.contains('is-ready'), undefined, { timeout: 90000 });
        await p.click('[data-rail="views"]');
        await p.waitForFunction(() => Boolean(document.querySelector('[data-lens="stationsJourney"]')), undefined, { timeout: 30000 });
        await p.click('[data-lens="stationsJourney"]');
        await p.waitForFunction(() => Boolean(document.querySelector('.vc-journey-strip:not([hidden])')), undefined, { timeout: 30000 });
        const jRect = await p.evaluate(() => document.querySelector('.vc-journey-strip')?.getBoundingClientRect().toJSON());
        assert.ok(jRect && jRect.width >= 300, `vc-journey-strip too narrow on 390px: ${JSON.stringify(jRect)}`);
        await checkNoOverflow(p, 'UX6_390_en_journey');
        await p.click('[data-rail="views"]');
        await p.waitForTimeout(200);
        await snapUx('12_mobile_390_en_journey');

        // Launch Playthrough -> journey strip auto-dismisses, >=44px controls & widened era select
        await p.click('[data-rail="explore"]');
        await p.waitForFunction(() => Boolean(document.querySelector('[data-tab="play"]')), undefined, { timeout: 30000 });
        await p.click('[data-tab="play"]');
        await p.waitForFunction(() => Boolean(document.querySelector('[data-playthrough]')), undefined, { timeout: 30000 });
        await p.click('[data-playthrough]');
        await p.waitForFunction(() => Boolean(document.querySelector('.pt-compass:not([hidden])')), undefined, { timeout: 30000 });
        await p.waitForTimeout(350);
        const ptCheck = await p.evaluate(() => {
          const jHidden = Boolean(document.querySelector('.vc-journey-strip')?.hidden ?? true);
          const ctrls = [...document.querySelectorAll('.pt-compass .pt-mode-btn, .pt-compass .pt-era-select, .pt-compass .pt-compass-exit')]
            .map((el) => ({ cls: el.className, h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width) }));
          const eraW = document.querySelector('.pt-compass .pt-era-select')?.getBoundingClientRect().width ?? 0;
          const compassRight = Math.round(document.querySelector('.pt-compass')?.getBoundingClientRect().right ?? 0);
          const exitRight = Math.round(document.querySelector('.pt-compass .pt-compass-exit')?.getBoundingClientRect().right ?? 0);
          return { jHidden, ctrls, eraW: Math.round(eraW), compassRight, exitRight };
        });
        assert.equal(ptCheck.jHidden, true, 'vc-journey-strip must auto-dismiss when Playthrough opens');
        for (const c of ptCheck.ctrls) assert.ok(c.h >= 44, `Playthrough control <44px: ${JSON.stringify(c)}`);
        assert.ok(ptCheck.eraW >= 150, `Expected widened .pt-era-select >=150px, got ${ptCheck.eraW}px`);
        assert.ok(ptCheck.exitRight <= ptCheck.compassRight + 1, `Playthrough Exit clipped past .pt-compass: ${JSON.stringify(ptCheck)}`);
        await snapUx('13_mobile_390_en_playthrough');

        await p.click('[data-pt-close]');
        await p.waitForTimeout(250);
        await p.evaluate(() => window.__TEMPLE_APP__.setHudMode('hidden'));
        await p.waitForTimeout(200);
        const restoreRect = await p.evaluate(() => document.querySelector('.hud-restore')?.getBoundingClientRect().toJSON());
        assert.ok(restoreRect && restoreRect.width >= 44 && restoreRect.height >= 44, `.hud-restore too small: ${JSON.stringify(restoreRect)}`);
      });

      console.log('UX 7/7 Landscape 844×390 (en/ltr): subtabs mask none, >=44px rail/top & stage clears rail...');
      await withUxPage('UX7_844_en', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }, async (p, snapUx) => {
        await p.goto(`${url}?lang=en&quality=ultra_low&tab=tour&deterministic=1`, { waitUntil: 'domcontentloaded' });
        await p.waitForFunction(() => Boolean(window.__TEMPLE_APP__), undefined, { timeout: 60000 });
        await p.evaluate(() => window.__TEMPLE_APP__.ready);
        await p.waitForFunction(() => document.body.classList.contains('is-ready'), undefined, { timeout: 30000 });
        await p.waitForTimeout(400);
        await checkNoOverflow(p, 'UX7_844_en');
        const subMask = await p.evaluate(() => {
          const el = document.querySelector('.hud-explore-subtabs');
          const cs = el ? getComputedStyle(el) : null;
          return { mask: cs?.maskImage, webkitMask: cs?.webkitMaskImage };
        });
        assert.equal(subMask.mask, 'none', `Expected .hud-explore-subtabs mask-image: none, got ${JSON.stringify(subMask)}`);
        await snapUx('14_landscape_844_en_tour');

        await p.click('[data-rail="avodah"]');
        await p.waitForFunction(() => Boolean(document.querySelector('[data-sequence]')), undefined, { timeout: 30000 });
        await p.click('[data-sequence]');
        await p.waitForFunction(() => Boolean(document.querySelector('.hud-stage:not([hidden])')), undefined, { timeout: 30000 });
        await p.waitForTimeout(350);
        const ls = await p.evaluate(() => {
          const stageRect = document.querySelector('.hud-stage')?.getBoundingClientRect();
          const railRect = document.querySelector('.hud-rail')?.getBoundingClientRect();
          const exitRect = document.querySelector('.hud-stage .stage-exit-btn')?.getBoundingClientRect();
          const small = [...document.querySelectorAll('.hud-top-actions button, .hud-rail button')]
            .filter((el) => getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0)
            .map((el) => ({ name: el.dataset.ref || el.dataset.rail || el.className, h: Math.round(el.getBoundingClientRect().height) }))
            .filter((x) => x.h < 44);
          return {
            stageRight: stageRect ? Math.round(stageRect.right) : 0,
            railLeft: railRect ? Math.round(railRect.left) : 0,
            exitRight: exitRect ? Math.round(exitRect.right) : 0,
            voiceShown: Boolean(document.querySelector('[data-ref="stageVoice"]')?.getBoundingClientRect().width),
            labelsShown: Boolean(document.querySelector('[data-ref="stageLabels"]')?.getBoundingClientRect().width),
            small,
          };
        });
        assert.deepEqual(ls.small, [], `Landscape buttons <44px: ${JSON.stringify(ls.small)}`);
        assert.ok(ls.stageRight <= ls.railLeft + 1 && ls.exitRight <= ls.railLeft + 1, `Landscape stage overlaps rail: ${JSON.stringify(ls)}`);
        assert.ok(ls.voiceShown && ls.labelsShown, `Expected stage Voice & Labels visible: ${JSON.stringify(ls)}`);
        await snapUx('15_landscape_844_en_stage');
      });

      assert.equal(uxErrors.length, 0, `Uncaught UX Audit page errors:\n${uxErrors.join('\n')}`);
      console.log('ALL VISUAL, MOBILE HUD & MULTI-VIEWPORT UX AUDIT CHECKS PASSED.');
    } finally {
      await browser.close();
    }
  });
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
