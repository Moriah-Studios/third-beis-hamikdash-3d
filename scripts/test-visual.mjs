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

      console.log('1/5 Checking mobile HUD layout (joystick vs stage bar + renderer select)...');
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

      console.log('2/5 Checking East Kevesh Shittah + Living Avodah sync...');
      await open('?seq=tamid&stage=daily_terumas_hadeshen&shittah=keveshDirection:east&deterministic=1');
      await snap('02_terumas_east_kevesh');

      console.log('3/5 Checking Keilim Studio (Solomon Cheruvim)...');
      await open('?inspect=solomon_cheruvim&explode=0.5&deterministic=1');
      const studioVisible = await page.evaluate(() => document.body.classList.contains('keilim-studio-active'));
      assert.ok(studioVisible, 'Expected keilim-studio-active body class');
      await snap('03_keilim_solomon');

      console.log('4/5 Checking new 3D animated Tanach & Gemara stories...');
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

      console.log('5/5 Verifying zero uncaught runtime errors...');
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
