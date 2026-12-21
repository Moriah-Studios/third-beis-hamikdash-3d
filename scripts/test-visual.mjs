/**
 * Automated Headless Chromium Visual & Mobile HUD Smoke Test.
 *
 * Verifies the built `dist/` bundle across key views & mobile touch layout:
 *  - Zero uncaught page errors
 *  - Mobile thumbstick (`.hud-pad`) clears the Sequence Stage bar (`.hud-stage`) with >= 4 px gap
 *  - Settings Renderer selector (`webgl` / `webgpu`) renders cleanly
 *  - East Kevesh Shittah syncs cleanly with `daily_terumas_hadeshen`
 *  - New Tanach & Gemara 3D animated stories launch cleanly with zero errors
 *  - Keilim Studio (`solomon_cheruvim`) renders cleanly
 *
 * Usage:
 *   npm run build && npm run test:visual
 *   node scripts/test-visual.mjs --save-dir /tmp/smoke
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

async function main() {
  if (saveDir) await mkdir(saveDir, { recursive: true });

  await withServer(async ({ chromium, url }) => {
    const browser = await chromium.launch({
      headless: true,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
    });
    try {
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
        await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__), { timeout: 30000 });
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
      await page.waitForFunction(() => document.querySelector('.hud')?.classList.contains('is-chrome-quiet'), { timeout: 25000 });
      await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.hud-top')).opacity) < 0.5, { timeout: 10000 });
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

      console.log('Verifying zero uncaught runtime errors...');
      assert.equal(errors.length, 0, `Uncaught page errors:\n${errors.join('\n')}`);
      await context.close();
      console.log('ALL VISUAL & MOBILE HUD SMOKE CHECKS PASSED.');
    } finally {
      await browser.close();
    }
  });
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
