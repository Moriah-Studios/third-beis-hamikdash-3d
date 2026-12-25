#!/usr/bin/env node
/** Build first. One browser, one page at a time. Screenshots stay in memory unless --save-dir is requested. */
import assert from 'node:assert/strict';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';
import { createServer } from 'vite';
import { dist, root, withServer } from './render-stills.mjs';

const { values } = parseArgs({ options: { 'save-dir': { type: 'string' } } });
const saveDir = values['save-dir'];
if (saveDir) await mkdir(saveDir, { recursive: true });
const html = await readFile(join(dist, 'index.html'), 'utf8');
assert.doesNotMatch(html, /dailyLearning/i);
const scripts = [...html.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+\.js)"/g)].map(([, file]) => file);
assert.ok(scripts.length > 5);
const lazy = (await readdir(join(dist, 'assets'))).find((file) => /^dailyLearning-[\w-]+\.js$/.test(file));
assert.ok(lazy, 'Expected a separate schedule chunk');
const marker = 'daf_temurah_2_5';
assert.ok((await readFile(join(dist, 'assets', lazy), 'utf8')).includes(marker));
let bytes = 0;
for (const file of scripts) {
  const code = await readFile(join(dist, file), 'utf8');
  assert.ok(!code.includes(marker) && !code.includes(lazy), file);
  bytes += gzipSync(code, { level: 9 }).length;
}
assert.ok(bytes <= 665_000, 'Startup script budget exceeded');
console.log(`Startup: ${scripts.length} scripts, ${bytes} bytes gzip, calendar deferred.`);

const vite = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
let schedule;
try {
  schedule = await vite.ssrLoadModule('/src/data/dailyLearning.ts');
  const { learningDestinations } = await vite.ssrLoadModule('/src/ui/dailyLearningPanel.ts');
  const rules = [...schedule.DAF_YOMI_HIGHLIGHT_RULES, ...schedule.RAMBAM_HIGHLIGHT_RULES,
    ...schedule.CHUMASH_ALIYAH_RULES, ...Object.values(schedule.CHUMASH_PARASHAH_FALLBACKS)];
  for (const { action } of rules) {
    const destinations = learningDestinations(action);
    const route = (kind) => destinations.find((target) => target.action.kind === kind)?.action;
    assert.ok(destinations.every((target) => target.era === action.era && target.sourceId === action.sourceId));
    assert.equal(route('story')?.storyId, action.storyId);
    assert.equal(route('sequence')?.sequenceId, action.sequenceId);
    assert.equal(route('sequence')?.stageId, action.stageId);
    assert.equal(route('event')?.eventId, action.eventId);
    assert.equal(route('event')?.stepId, action.stepId);
    assert.equal(route('keilim')?.vesselId, action.keliId);
    assert.ok(route('view').focus.pos.every(Number.isFinite));
    assert.equal(route('view').preset, action.era === 'bayis_shlishi' ? action.cameraPreset : undefined);
  }
  console.log(`Verified ${rules.length} multi-destination links.`);
} finally { await vite.close(); }

const tracks = ['daf_yomi', 'rambam_3', 'rambam_1', 'chumash'];
const panel = '[data-panel="daily"]';
const daily = '[data-tab="daily"]';
const sources = '[data-rail="sources"]';
const ready = '.hud.has-drawer [data-view="daily"] .daily-study';
const active = '[data-track][aria-selected="true"]';
const iso = '2026-12-25';

async function verifyReadings(page, lang, date, israel = false) {
  const day = schedule.getDailyLearningDay(date, { israel });
  assert.equal(await page.locator('.daily-date time').innerText(), date);
  assert.deepEqual(await page.locator('.daily-tracks strong').allTextContents(),
    [day.dafYomi, day.rambam3, day.rambam1, day.chumash].map((reading) => reading.citation[lang]));
}

async function checkLayout(page, lang, mobile) {
  const result = await page.locator('.hud-drawer').evaluate((drawer) => {
    const study = drawer.querySelector('[data-panel="daily"]');
    const visible = [...drawer.querySelectorAll('button,summary')].filter((node) => node.getClientRects().length);
    const small = visible.filter((node) => node.offsetWidth < 44 || node.offsetHeight < 44);
    const text = [drawer.querySelector('.hud-source-subtabs').innerText, study.innerText,
      ...[...study.querySelectorAll('[aria-label]')].map((node) => node.ariaLabel)].join(' ');
    const fonts = [...study.querySelectorAll('*')].filter((node) => node.getClientRects().length)
      .map((node) => parseFloat(getComputedStyle(node).fontSize));
    return {
      dir: getComputedStyle(study).direction, text, minFont: Math.min(...fonts),
      overflow: [document.documentElement, drawer, study, ...visible].filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((node) => [node.className, node.scrollWidth, node.clientWidth]),
      small: small.map((node) => [node.outerHTML.slice(0, 90), node.offsetWidth, node.offsetHeight]),
    };
  });
  const rtl = ['he', 'yi'].includes(lang);
  assert.equal(result.dir, rtl ? 'rtl' : 'ltr');
  if (rtl) assert.doesNotMatch(result.text, /[A-Za-z]/);
  assert.ok(result.minFont >= 11);
  assert.deepEqual(result.overflow, [], `Overflow: ${JSON.stringify(result.overflow)}`);
  if (mobile) assert.deepEqual(result.small, [], `Small targets: ${JSON.stringify(result.small)}`);
}

async function enter(page) {
  await page.locator(sources).click();
  await page.locator(daily).click();
  await page.locator(ready).waitFor();
}

async function verifyActions(page) {
  const click = (selector) => page.locator(selector).click();
  const track = (id) => click(`[data-track="${id}"]`);
  const waitView = async (params) => {
    await page.waitForFunction((wanted) => {
      const query = new URL(window.__TEMPLE_APP__.getShareUrl()).searchParams;
      return Object.entries(wanted).every(([key, value]) => query.get(key) === value);
    }, params);
    assert.equal(await page.locator('.hud.has-drawer').count(), 0);
  };
  await track('daf_yomi');
  await click('[data-daily-source]');
  await page.locator('[data-view="detail"] [data-source-id="arachin_bedek_habayis_rite"]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator(ready).waitFor();
  await page.locator('[data-daily-source]:focus').waitFor();
  await click('[data-jump="event"]');
  await waitView({ era: 'bayis_sheni', event: 'arachin_bedek_habayis', stage: 'ab_hekdesh_court' });
  await enter(page);
  await track('rambam_3');
  await click('[data-jump="story"]');
  await waitView({ era: 'bayis_sheni', story: 'sanhedrin_gazis' });
  await page.keyboard.press('Escape');
  await page.locator('body.story-active').waitFor({ state: 'detached' });
  await enter(page);
  await track('rambam_1');
  await click('[data-jump="keilim"]');
  await waitView({ era: 'bayis_sheni', inspect: 'mizbeach_haolah' });
  await page.evaluate(() => window.__TEMPLE_APP__.closeKeilimStudio());
  await enter(page);
  await track('daf_yomi');
  await click('[data-day="next"]');
  await click('[data-jump="sequence"]');
  await waitView({ era: 'bayis_sheni', seq: 'korbanos' });
  await enter(page);
  await click('[data-jump="view"]');
  await page.waitForFunction(() => {
    const query = new URL(window.__TEMPLE_APP__.getShareUrl()).searchParams;
    return !query.has('seq') && query.has('at') && query.has('look');
  });
  console.log('Opened source, festival stage, story, vessel, sequence and camera in the live viewer.');
}

await withServer(async ({ chromium, url }) => {
  const browser = await chromium.launch({
    headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  });
  try {
    for (const [width, height] of [[390, 844], [844, 390], [1280, 800]]) {
      const mobile = width < 1000;
      const page = await browser.newPage({
        viewport: { width, height }, isMobile: mobile, hasTouch: mobile, timezoneId: 'UTC', serviceWorkers: 'block',
      });
      page.setDefaultTimeout(45000);
      const errors = [];
      page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('response', (res) => { if (res.status() >= 400) errors.push(`${res.status()} ${res.url()}`); });
      const requests = [];
      page.on('request', (req) => { if (req.url().includes('dailyLearning')) requests.push(req.url()); });
      try {
        await page.clock.setFixedTime(new Date(iso + 'T23:30:00Z'));
        const privateBrowsing = width === 844;
        if (privateBrowsing) await page.addInitScript(() => {
          for (const method of ['getItem', 'setItem']) {
            const original = Storage.prototype[method];
            Storage.prototype[method] = function (key, ...args) {
              if (key === 'mikdash-daily-learning') throw new DOMException('Storage blocked', 'SecurityError');
              return original.call(this, key, ...args);
            };
          }
        });
        await page.route('**/dailyLearning-*.js', async (route) => {
          await page.locator('[data-panel="daily"] > [role="status"]').waitFor();
          await route.continue();
        }, { times: 1 });
        await page.goto(url + '?lang=en&q=ultra_low&live=0&deterministic=1', { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
        await page.evaluate(() => window.__TEMPLE_APP__.ready);
        await page.locator(sources).click();
        await page.locator('[data-view="sources"] .src-catalog').waitFor();
        assert.deepEqual(requests, []);
        if (!mobile) {
          await page.keyboard.press('Escape');
          await page.keyboard.press('Control+k');
          await page.locator('.cmdp-input').fill('Daf Yomi');
          const row = page.locator('.cmdp-item').filter({ hasText: 'Today’s Learning' });
          await row.waitFor();
          assert.deepEqual(requests, [], 'Search loaded the daily schedule');
          await row.click();
        } else await page.locator(daily).click();
        await page.locator(ready).waitFor();
        assert.ok(requests.some((req) => req.endsWith(lazy)));
        assert.equal(await page.locator('.hud-rail [data-rail]').count(), 6);
        const click = (selector) => page.locator(selector).click();
        for (const lang of mobile ? ['en', 'he'] : ['en', 'he', 'yi', 'fr', 'ru', 'es']) {
          await page.evaluate((next) => window.__TEMPLE_APP__.setLanguage(next), lang);
          await page.locator(`.hud[lang="${lang}"] .daily-study`).waitFor();
          await verifyReadings(page, lang, iso);
          for (const track of tracks) {
            await click(`[data-track="${track}"]`);
            assert.equal(await page.locator(active).getAttribute('data-track'), track);
            const h = schedule.getDailyLearningDay(iso).highlights.find((item) => item.track === track);
            assert.equal(await page.locator('.daily-highlight h3').textContent(), h.title[lang]);
            assert.equal(await page.locator('.daily-highlight p').textContent(), h.summary[lang]);
            assert.equal(await page.locator('.daily-highlight cite').textContent(), h.citation[lang]);
            assert.equal(await page.locator('[data-relevance]').getAttribute('data-relevance'), h.relevance);
            if (width === 844) {
              const title = await page.locator('.daily-highlight h3').boundingBox();
              assert.ok(title && title.y >= 0 && title.y < height, 'A landscape tap should reveal the reading');
            }
            await checkLayout(page, lang, mobile);
          }
          await page.locator(active).press(['he', 'yi'].includes(lang) ? 'ArrowLeft' : 'ArrowRight');
          assert.equal(await page.locator(active + ':focus').getAttribute('data-track'), 'daf_yomi');
          await page.keyboard.press('Tab');
          await page.locator('[data-jump="event"]:focus').waitFor();
          const related = page.locator('.daily-highlight summary');
          await related.press('Tab');
          assert.ok(await page.locator('.hud-drawer :focus').count(), 'Tab must wrap into the drawer');
          await page.keyboard.press('Shift+Tab');
          assert.ok(await page.locator('.daily-highlight summary:focus').count());
          await related.press('Enter');
          await page.locator('.daily-highlight details button').first().waitFor();
          await checkLayout(page, lang, mobile);
          await related.press('Enter');
          await page.locator(panel).evaluate((el) => { el.scrollTop = 0; });
          await page.evaluate(() => document.fonts.ready);
          if (lang === 'en' || lang === 'he') {
            const path = saveDir && join(saveDir, `daily-${width}-${lang}.png`);
            const shot = await page.screenshot({ path, animations: 'disabled' });
            assert.ok(shot.length > 10000);
          }
          console.log(`${width}×${height} ${lang} passed`);
        }
        await click('[data-day="prev"]');
        await verifyReadings(page, mobile ? 'he' : 'es', '2026-12-24');
        await click('[data-day="today"]');
        await click('[data-day="next"]');
        await verifyReadings(page, mobile ? 'he' : 'es', '2026-12-26');
        await click('[data-day="today"]');
        await click('[data-daily-clock="jerusalem"]');
        await verifyReadings(page, mobile ? 'he' : 'es', '2026-12-26');
        await click('[data-daily-clock="local"]');
        await click('[data-locale="israel"]');
        await click('[data-track="rambam_1"]');
        if (!privateBrowsing) assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('mikdash-daily-learning'))),
          { track: 'rambam_1', israel: true, clock: 'local' });
        await page.keyboard.press('Escape');
        await page.locator('.hud.has-drawer').waitFor({ state: 'detached' });
        await enter(page);
        assert.equal(await page.locator(active).getAttribute('data-track'), 'rambam_1');
        assert.equal(await page.locator('[data-locale="israel"]').getAttribute('aria-pressed'), 'true');
        await page.clock.setFixedTime(new Date('2026-10-03T12:00:00Z'));
        await click('[data-day="today"]');
        await verifyReadings(page, mobile ? 'he' : 'es', '2026-10-03', true);
        await click('[data-locale="diaspora"]');
        await verifyReadings(page, mobile ? 'he' : 'es', '2026-10-03');
        await page.clock.setFixedTime(new Date(iso + 'T12:00:00Z'));
        await click('[data-day="today"]');
        if (!mobile) await verifyActions(page);
        assert.deepEqual(errors, []);
      } catch (error) {
        console.error({ width, errors, requests, text: (await page.locator('.hud-drawer').innerText({ timeout: 2500 }).catch(() => '')).slice(0, 900) });
        throw error;
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
});
console.log('Daily learning UI passed with no page or console errors. Chromium closed.');
