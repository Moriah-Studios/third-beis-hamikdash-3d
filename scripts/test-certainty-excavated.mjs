/**
 * The `excavated` level of certainty: which entries carry it, how each surface shows it, and that it stays apart from the
 * levels of the Torah and Chazal. Run: node scripts/test-certainty-excavated.mjs
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LEVELS = ['explicit', 'derived', 'locked', 'excavated', 'reconstruction'];
const LANGS = ['en', 'he', 'yi', 'fr', 'ru', 'es'];

/** Archaeology whose subject is an estimate, a layout or a comparison. Every other archaeology entry is a find. */
const ESTIMATES = {
  shiloh_town_estimated: 'houses, presses and tents between the excavated places',
  city_estimated_infill: 'houses and walls that fill the open spaces of each city',
  jerusalem_city_walls_circuit: 'the whole circuit, most of it closing lines',
  upper_city_houses: 'colonnaded courts, roofs, street plan and the Xystus terrace',
  jerusalem_citadel_reservoirs: 'the palace, the towers and the hillside, after Josephus',
  ir_david: 'buildings that reconstruct several phases, with an assumed Water Gate',
  eitam_lower_aqueduct: 'the siphon and its riser at the Azarah wall',
  hasmonean_mount_baris_aqueduct: 'the plan of the Baris fortress',
  royal_stoa_opus_sectile: 'floor panels laid out from sifted fragments',
  mount_moriah_bedrock_contours: 'contours drawn between the measured points',
  ritmeyer_500_amah_step: 'a proposed line of the earlier Har HaBayis and its amah',
  bronze_age_portable_tent_engineering: 'a comparison with Egyptian tents, in text only',
};

/** Finds of each kind. These must never fall back to "the artist supplied this". */
const FINDS = [
  'givon_jar_handle', 'simon_builder_ossuary', 'first_temple_officials_bullae', 'theodotus_synagogue_inscription',
  'western_stone_tunnel', 'soreg_warning_stone', 'chizkiyahu_tunnel', 'shiloach_inscription', 'broad_wall', 'nikanor_ossuary_inscription',
  'ketef_hinnom_scrolls', 'siloam_first_temple_dam', 'givati_first_temple_moat', 'givati_first_temple_channel', 'wilsons_arch_public_building',
  'western_wall_plaza_70ce_mikveh', 'eastern_wall_straight_joint', 'se_herodian_vaults_stables', 'cistern_8_great_sea', 'magdala_stone',
  'house_of_bullae', 'tmsp_immer_priestly_bulla', 'beqa_weight', 'tyropoeon_gold_bell', 'great_revolt_shekels_2025_coin',
  'mattityahu_antigonus_menorah_coin', 'qorban_chalk_vessel', 'trumpeting_place_stone', 'kishle_hasmonean_first_wall_2025',
  'robinsons_arch_excavations', 'shiloh_collared_rim_pithoi', 'mount_eival_altar_archaeology', 'givon_and_nov_mishkan_stations',
];

// ---- colour --------------------------------------------------------------

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const linear = (hex) => rgb(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
const luminance = (hex) => linear(hex).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const mix = (front, back, share) => `#${rgb(front).map((c, i) => Math.round(255 * (c * share + rgb(back)[i] * (1 - share)))
  .toString(16).padStart(2, '0')).join('')}`;
/** Distance in Oklab. 0.02 can just be seen; 0.1 is plain at a glance. */
const distance = (a, b) => {
  const lab = (hex) => {
    const [r, g, b] = linear(hex);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  };
  const [p, q] = [lab(a), lab(b)];
  return Math.hypot(...p.map((v, i) => v - q[i]));
};
const assertDistinct = (name, colors) => {
  for (let i = 0; i < LEVELS.length; i++) for (let j = 0; j < i; j++) {
    const [a, b] = [LEVELS[i], LEVELS[j]];
    const least = a === 'excavated' || b === 'excavated' ? 0.1 : 0.06;
    const d = distance(colors[a], colors[b]);
    assert.ok(d >= least, `${name}: ${a} ${colors[a]} and ${b} ${colors[b]} look alike (${d.toFixed(3)})`);
  }
};

// ---- in the browser, on the built site ------------------------------------

/** Desktop, a short laptop, the width where the map moves to the top, and phones upright and on their side. */
const VIEWPORTS = [
  { id: 'desktop', width: 1440, height: 900 }, { id: 'laptop', width: 1280, height: 720 }, { id: 'narrow', width: 840, height: 700 },
  { id: 'phone', width: 390, height: 844, touch: true }, { id: 'small phone', width: 360, height: 640, touch: true },
  { id: 'landscape', width: 844, height: 390, touch: true }, { id: 'small landscape', width: 667, height: 375, touch: true },
];

/** Runs in the page. `getComputedStyle` alone misses the opacity of a parent and what shows through a glass panel. */
function installProbe() {
  const parse = (text) => {
    const n = (text.match(/-?[\d.]+(?:e-?\d+)?%?/g) ?? []).map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : parseFloat(v)));
    if (/^color\(srgb/.test(text)) return [n[0] * 255, n[1] * 255, n[2] * 255, n[3] ?? 1];
    return /^rgb/.test(text) ? [n[0], n[1], n[2], n[3] ?? 1] : [0, 0, 0, 0];
  };
  const over = (top, under, alpha = top[3] ?? 1) => [0, 1, 2].map((i) => top[i] * alpha + under[i] * (1 - alpha));
  const light = (c) => c.slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  /** Every colour a panel can have: its flat colour, or each stop of its gradient. */
  const surfaces = (style) => {
    const flat = parse(style.backgroundColor);
    const stops = style.backgroundImage.match(/(?:rgba?|color)\([^()]*\)/g)?.map(parse);
    return stops ? stops.map((stop) => [...over(stop, flat), stop[3] + flat[3] * (1 - stop[3])]) : [flat];
  };
  const paint = (chain, under, front) => {
    const [{ style, faces }, ...rest] = chain;
    return faces.flatMap((face) => {
      const back = over(face, under);
      const inner = rest.length ? paint(rest, back, front) : [front === 'text' ? [over(parse(style.color), back), back] : [back, under]];
      const opacity = parseFloat(style.opacity);
      return inner.map(([a, b]) => [over(a, under, opacity), front === 'text' || rest.length ? over(b, under, opacity) : b]);
    });
  };
  const tintOf = (material, tints) => ([0.28, 0.42].includes(material?.emissiveIntensity) ? tints.indexOf(`#${material.emissive.getHexString()}`) : -1);
  const visible = (el) => Boolean(el?.checkVisibility({ visibilityProperty: true, opacityProperty: true })) && !el.closest('[inert]');
  window.certaintyProbe = {
    visible,
    /** The lowest contrast of a text, or of a swatch, over a white and over a black scene. */
    contrast(el, front = 'text') {
      const chain = [];
      // Not the body: the canvas with the scene lies between it and the panels.
      for (let at = el; at && at !== document.body; at = at.parentElement) {
        const style = getComputedStyle(at);
        chain.unshift({ style, faces: surfaces(style) });
      }
      return Math.min(...[[255, 255, 255], [0, 0, 0]].flatMap((scene) => paint(chain, scene, front).map(([a, b]) => ratio(a, b))));
    },
    overlaps() {
      const legend = document.querySelector('.vc-certainty');
      if (!visible(legend)) return [];
      const box = legend.getBoundingClientRect();
      const near = '.hud button, .hud select, .hud a, .temple-minimap, .vc-horizon-compass, .hud-drawer, .hud-modes-float, .hud-top, .hud-rail, .hud-stage, .hud-pad';
      const hits = [...document.querySelectorAll(near)].filter((el) => {
        if (!visible(el)) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.left < box.right - 1 && r.right > box.left + 1 && r.top < box.bottom - 1 && r.bottom > box.top + 1;
      }).map((el) => el.classList[0] || el.getAttribute('aria-label') || el.tagName);
      if (box.left < 0 || box.top < 0 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) hits.push('edge of the screen');
      return [...new Set(hits)];
    },
    counts: () => [...document.querySelectorAll('.vc-certainty-count')].map((el) => Number(el.textContent)),
    /** Meshes that show and wear a tint now, for each level, also where the builders copied one. A figure or a tree counts once. */
    tinted(tints, hiddenToo = false) {
      const found = tints.map(() => 0);
      window.__TEMPLE_APP__.debugProfileScene().scene.traverse((mesh) => {
        for (let at = mesh; at && !hiddenToo; at = at.parent) {
          if (at.parent?.isLOD ? at.parent.levels[0]?.object !== at : !at.visible) return;
        }
        const worn = new Set((mesh.isMesh ? [mesh.material].flat() : []).map((material) => tintOf(material, tints)));
        for (const i of worn) if (i >= 0) found[i] += 1;
      });
      return found;
    },
    /**
     * Joined meshes have parts from several sources. Gives the number of parts, each that wears the tint of another level, and
     * each mesh with faces that no material slot covers, because those are not drawn.
     */
    parts(tints, levelOf) {
      const [estimate, find] = [tints.length - 1, tints.length - 2], wrong = [], gaps = [];
      let seen = 0;
      window.__TEMPLE_APP__.debugProfileScene().scene.traverse(({ name, spans, material, geometry }) => {
        const slots = [material].flat();
        if (!spans || !slots.some((slot) => tintOf(slot, tints) >= 0)) return;
        let drawn = 0;
        for (const { start, count } of geometry.groups) drawn = start === drawn ? start + count : NaN;
        if (Array.isArray(material) && drawn !== (geometry.index ?? geometry.attributes.position).count) gaps.push(name);
        let from = 0;
        for (const { end, source } of spans) {
          const group = geometry.groups.find((g) => g.start <= from * 3 && g.start + g.count >= end * 3);
          const is = tintOf(slots[Array.isArray(material) ? group?.materialIndex ?? -1 : 0], tints);
          from = end;
          if (!source) continue;
          seen += 1;
          if (is !== levelOf[source] && !(levelOf[source] === find && is === estimate)) wrong.push(`${name}: ${source}`);
        }
      });
      return { seen, wrong, gaps };
    },
    /** Joined meshes that are still divided. */
    divided() {
      let left = 0;
      window.__TEMPLE_APP__.debugProfileScene().scene.traverse(({ spans, geometry }) => { if (spans && geometry.groups.length) left += 1; });
      return left;
    },
  };
}

async function liveChecks(tint, levelOf, report) {
  const { withServer } = await import('./render-stills.mjs');
  const only = process.argv.find((arg) => arg.startsWith('--only='))?.slice(7).split(',');
  const wanted = (name) => !only || only.includes(name);
  const open = async (browser, url, { width, height, touch, query = '', draws = false, testMode = true, era = 'bayis_rishon' }) => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: Boolean(touch), isMobile: Boolean(touch) });
    await context.addInitScript(installProbe);
    const page = await context.newPage();
    page.setDefaultTimeout(60_000);
    page.on('pageerror', (error) => report(false, `page error: ${error.message}`));
    page.on('console', (message) => { if (message.type() === 'error') report(false, `console error: ${message.text().slice(0, 200)}`); });
    await page.goto(`${url}?q=ultra_low&era=${era}${testMode ? '&deterministic=1' : ''}${query}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
    await page.evaluate(() => window.__TEMPLE_APP__.ready);
    // Only the era checks need the picture. The others look at the page over it, so they do not wait for the software renderer.
    if (!draws) await page.evaluate(() => { window.__TEMPLE_APP__.debugProfileScene().renderer.render = () => {}; });
    return page;
  };
  const speak = async (page, lang) => {
    await page.evaluate((next) => window.__TEMPLE_APP__.setLanguage(next), lang);
    await page.waitForFunction((next) => document.documentElement.lang === next, lang);
    await page.waitForTimeout(150);
  };
  const lensOn = (page) => page.evaluate(() => window.certaintyProbe.visible(document.querySelector('.vc-certainty')));
  /** Open the lens as a visitor does: Views, then the button. */
  const openFromViews = async (page) => {
    await page.locator('[data-rail="views"]').click();
    await page.locator('.hud-drawer [data-lens="certainty"]').click();
    await page.waitForSelector('.vc-certainty:not([hidden])', { state: 'attached' });
    await page.waitForTimeout(250);
  };
  const pill = (page) => page.locator('.vc-certainty-pill').nth(LEVELS.indexOf('excavated'));

  const layout = (views) => async (browser, url) => {
    const page = await open(browser, url, { ...views[0], query: '&lens=horizonCompass' });
    for (const lang of ['en', 'he', 'es']) for (const view of views) {
      await page.setViewportSize(view);
      const where = `${view.id} ${view.width}x${view.height} ${lang}`;
      const clear = async (state) => {
        await page.waitForTimeout(120);
        const hits = await page.evaluate(() => window.certaintyProbe.overlaps());
        report(!hits.length, `${where}, ${state}: the legend covers ${hits.join(', ')}`);
      };
      await speak(page, lang);
      report(await page.evaluate(() => window.certaintyProbe.visible(document.querySelector('.vc-horizon-compass'))), `${where}: the compass must show`);
      await openFromViews(page);
      await clear('opened from Views');
      await page.evaluate(() => { if (document.querySelector('.hud.has-drawer')) document.querySelector('[data-ref="inspectorClose"]').click(); });
      await page.waitForTimeout(200);
      report(await lensOn(page), `${where}: the legend must show`);
      await pill(page).click({ force: true });
      await clear('Excavated chosen');
      const seen = await page.evaluate(() => {
        const box = document.querySelector('.vc-certainty');
        const small = [...box.querySelectorAll('button')].filter((b) => window.certaintyProbe.visible(b))
          .map((b) => b.getBoundingClientRect()).filter((r) => r.height < 43.5 || r.width < 43.5).length;
        box.scrollTop = 1e4;
        const [outer, note] = [box.getBoundingClientRect(), box.querySelector('.vc-certainty-note').getBoundingClientRect()];
        box.scrollTop = 0;
        const long = [...box.querySelectorAll('.vc-certainty-label')].filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent);
        return { small, long, note: note.height > 0 && note.bottom <= outer.bottom + 1, tall: outer.height };
      });
      report(seen.note && seen.tall >= 120, `${where}: the explanation must be in reach (the legend is ${Math.round(seen.tall)}px tall)`);
      report(!seen.long.length, `${where}: the label runs into its count: ${seen.long.join(', ')}`);
      if (view.touch) report(!seen.small, `${where}: ${seen.small} buttons are smaller than 44px`);
      // The other state of the map: folded on a desktop, open on a phone.
      await page.locator('.mm-toggle').click({ force: true });
      await clear('map toggled');
      await page.locator('.mm-toggle').click({ force: true });
      await page.evaluate(() => window.__TEMPLE_APP__.setVisualContextLens('certainty', false));
    }
    await page.context().close();
  };

  const readable = async (browser, url) => {
    const page = await open(browser, url, { width: 1440, height: 900, query: '&lens=certainty' });
    await page.waitForSelector('.vc-certainty:not([hidden])', { state: 'attached' });
    const chips = () => page.evaluate(() => [...document.querySelectorAll('.vc-certainty-pill')].map((el) => ({
      pressed: el.getAttribute('aria-pressed'),
      label: window.certaintyProbe.contrast(el.querySelector('.vc-certainty-label')),
      count: window.certaintyProbe.contrast(el.querySelector('.vc-certainty-count')),
      swatch: window.certaintyProbe.contrast(el.querySelector('.vc-certainty-swatch'), 'swatch'),
    })));
    for (const filtered of [false, true]) {
      if (filtered) await pill(page).click();
      await page.waitForTimeout(250);
      for (const [i, chip] of (await chips()).entries()) {
        const what = `${LEVELS[i]}${filtered ? ' while Excavated is chosen' : ''}`;
        report(chip.label >= 4.5, `lens label, ${what}: ${chip.label.toFixed(2)}:1`);
        report(chip.count >= 4.5, `lens count, ${what}: ${chip.count.toFixed(2)}:1`);
        report(chip.swatch >= 3, `lens swatch, ${what}: ${chip.swatch.toFixed(2)}:1`);
      }
    }
    // `All` keeps the focus, and leaving the lens gives it back to the button that opened it.
    const focus = () => page.evaluate(() => {
      const el = document.activeElement;
      return el === document.body ? 'BODY' : el.dataset.lens ?? el.dataset.rail ?? (el.closest('.vc-certainty') ? 'legend' : el.className);
    });
    await page.locator('.vc-certainty-reset').focus();
    await page.keyboard.press('Enter');
    report(await focus() === 'legend', `focus after All: ${await focus()}`);
    // Pressing Escape when focus has left the legend still clears the active filter first, then closes on the second Escape.
    await pill(page).click();
    await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    report(await lensOn(page), 'global Escape with filter active must keep the lens open');
    report((await pill(page).getAttribute('aria-pressed')) === 'false', 'global Escape with filter active must clear the filter');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    report(!(await lensOn(page)), 'second global Escape must close the lens');
    await page.evaluate(() => window.__TEMPLE_APP__.setVisualContextLens('certainty', false));
    for (const way of ['Escape', 'close button']) {
      await page.locator('[data-rail="views"]').focus();
      await page.keyboard.press('Enter');
      await page.locator('.hud-drawer [data-lens="certainty"]').focus();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(400);
      await page.locator('.vc-certainty-pill').first().focus();
      if (way === 'Escape') await page.keyboard.press('Escape');
      else {
        const close = page.locator('.vc-certainty-close');
        if (await close.count()) { await close.focus(); await page.keyboard.press('Enter'); } else report(false, 'the legend has no close button');
      }
      await page.waitForTimeout(250);
      report(!(await lensOn(page)), `${way} must close the lens`);
      report(['certainty', 'views'].includes(await focus()), `focus after ${way}: ${await focus()}`);
      if (await lensOn(page)) await page.evaluate(() => window.__TEMPLE_APP__.setVisualContextLens('certainty', false));
      await page.keyboard.press('Escape');
    }
    // The badge on a card, on the drawer of a desktop and on the sheet of a phone.
    for (const [width, height] of [[1440, 900], [390, 844]]) {
      await page.setViewportSize({ width, height });
      for (const [id, level] of [['broad_wall', 'excavated'], ['shiloh_town_estimated', 'reconstruction'], ['har_habayis', null]]) {
        for (const lang of id === 'broad_wall' ? ['en', 'he', 'fr', 'ru', 'es', 'yi'] : ['en']) {
          await speak(page, lang);
          await page.evaluate((source) => window.__TEMPLE_APP__.openSource(source), id);
          await page.waitForSelector('.src-detail .src-certainty strong');
          const card = await page.evaluate(() => {
            const line = document.querySelector('.src-detail .src-certainty');
            const { fontSize } = getComputedStyle(line.querySelector('strong'));
            return { level: line.dataset.certainty, text: line.innerText, font: parseFloat(fontSize),
              badge: window.certaintyProbe.contrast(line.querySelector('strong')), reason: window.certaintyProbe.contrast(line) };
          });
          if (level) report(card.level === level, `${id}: ${card.level} on the card`);
          report(card.badge >= 4.8, `badge of ${card.level} at ${width}px in ${lang}: ${card.badge.toFixed(2)}:1`);
          report(card.reason >= 4.5 && card.font >= 11, `reason of ${card.level} at ${width}px in ${lang}: ${card.reason.toFixed(2)}:1, badge ${card.font}px`);
          if (['fr', 'ru', 'es', 'yi'].includes(lang)) report(!/Archaeological context|הקשר ארכאולוגי/.test(card.text), `${lang} card shows a reason in English or Hebrew: ${card.text.slice(0, 70)}`);
        }
      }
    }
    await page.context().close();
  };

  const blur = async (browser, url) => {
    const page = await open(browser, url, { width: 1000, height: 700, query: '&lens=certainty' });
    await page.waitForSelector('.vc-certainty:not([hidden])', { state: 'attached' });
    const client = await page.context().newCDPSession(page);
    const read = (quality) => page.evaluate((tier) => {
      const before = document.documentElement.dataset.quality;
      document.documentElement.dataset.quality = tier;
      const style = getComputedStyle(document.querySelector('.vc-certainty'));
      const value = style.backdropFilter;
      document.documentElement.dataset.quality = before;
      return value;
    }, quality);
    for (const tier of ['low', 'ultra_low']) report(await read(tier) === 'none', `blur at ${tier}: ${await read(tier)}`);
    report((await read('high')).startsWith('blur('), `blur at high: ${await read('high')}`);
    await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
    report(await page.evaluate(() => matchMedia('(prefers-reduced-transparency: reduce)').matches), 'the browser must emulate reduced transparency');
    report(await read('high') === 'none', `blur with reduced transparency: ${await read('high')}`);
    await page.context().close();
  };

  /** What the legend counts after a change must be what it counts when it is turned off and on again. */
  const follow = (steps, { era = 'bayis_rishon', draws = false, late = false }) => async (browser, url) => {
    const page = await open(browser, url, { width: 640, height: 480, query: '&lens=certainty', draws, era });
    await page.waitForSelector('.vc-certainty:not([hidden])', { state: 'attached' });
    const read = () => page.evaluate((colors) => [window.certaintyProbe.counts(), window.certaintyProbe.tinted(colors)], tint);
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    for (const [name, call, value, differs = true] of steps) {
      const [old] = await read();
      await page.evaluate(([method, next]) => window.__TEMPLE_APP__[method](next), [call, value]);
      await page.waitForTimeout(200);
      // In test mode a frame fills in the people near the camera, one after the other. The lens has caught up when nothing new
      // came for longer than it waits between looks.
      for (let last = '', tries = 0; late && tries < 12; tries++) {
        await page.evaluate(() => window.__TEMPLE_APP__.renderFrame());
        const now = String((await read())[0]);
        if (now === last) break;
        last = now;
        await page.waitForTimeout(1500);
      }
      const [counts, tinted] = await read();
      await page.evaluate(() => window.__TEMPLE_APP__.setVisualContextLens('certainty', false));
      const left = await page.evaluate((colors) => window.certaintyProbe.tinted(colors, true), tint);
      report(!left.some(Boolean), `${name}: ${left} tinted meshes are left after the lens is off`);
      report(!await page.evaluate(() => window.certaintyProbe.divided()), `${name}: joined meshes are still divided after the lens is off`);
      await page.evaluate(() => window.__TEMPLE_APP__.setVisualContextLens('certainty', true));
      const [fresh] = await read();
      report(same(counts, fresh), `${name}: the legend counts ${counts}, but ${fresh} once turned off and on`);
      report(same(counts, tinted), `${name}: the legend counts ${counts}, but the scene has ${tinted} tinted meshes`);
      if (differs) report(!same(old, fresh), `${name}: the counts must differ from those before`);
      const parts = await page.evaluate(([colors, map]) => window.certaintyProbe.parts(colors, map), [tint, levelOf]);
      report(parts.seen > 0 && !parts.wrong.length, `${name}: ${parts.wrong.length} of ${parts.seen} joined parts wear the tint of another level, such as ${parts.wrong[0]}`);
      report(!parts.gaps.length, `${name}: some faces are not drawn in ${parts.gaps.join(', ')}`);
    }
    await page.context().close();
  };
  const eras = follow([
    ['bayis_sheni', 'setEra', 'bayis_sheni'], ['bayis_shlishi', 'setEra', 'bayis_shlishi'],
    ['a Shittah of the Ezras Nashim', 'setShittah', { ezrasNashim: 'included' }],
    ['bayis_rishon', 'setEra', 'bayis_rishon'], ['shiloh', 'setEra', 'shiloh'],
  ], { draws: true });
  /** Changes that load or show parts later than they return. The lens looks for those once a second. */
  const settings = follow([
    ['a higher quality', 'setQuality', 'low'], ['the platform that stands today', 'setExistingPlatform', true],
    ['a larger amah', 'setAmahStandard', 'chazon_ish'], ['a lower quality', 'setQuality', 'ultra_low', false],
  ], { era: 'mishkan', late: true });

  /** Outside test mode the city loads by itself, long after the era. Its buildings must join the lens when they arrive. */
  const city = async (browser, url) => {
    const page = await open(browser, url, { width: 640, height: 400, query: '&autoplay=0', draws: true, testMode: false });
    await page.waitForFunction(() => document.body.classList.contains('is-ready'));
    const cityIsIn = () => { let found = false; window.__TEMPLE_APP__.debugProfileScene().scene.traverse(({ name }) => { found ||= name === 'jerusalem-city'; }); return found; };
    const read = () => page.evaluate((colors) => [window.certaintyProbe.counts(), window.certaintyProbe.tinted(colors)].map(String), tint);
    await page.evaluate(() => window.__TEMPLE_APP__.setVisualContextLens('certainty', true));
    await page.waitForFunction(() => window.certaintyProbe.counts().some(Boolean));
    const [old] = await read();
    report(!await page.evaluate(cityIsIn), 'late city: it must not be there at the start');
    await page.evaluate(() => { void window.__TEMPLE_APP__.exportSharedLayerGLB('terrain_jerusalem').catch(() => {}); });
    await page.waitForFunction(cityIsIn);
    await page.waitForTimeout(1500);
    const [counts, tinted] = await read();
    await page.evaluate(() => { for (const on of [false, true]) window.__TEMPLE_APP__.setVisualContextLens('certainty', on); });
    const [fresh] = await read();
    report(counts !== old, `late city: the legend still counts ${counts}`);
    report(counts === fresh && counts === tinted, `late city: the legend counts ${counts}, the scene has ${tinted} tinted meshes, and off and on gives ${fresh}`);
    await page.context().close();
  };

  await withServer(async ({ chromium, url }) => {
    const browser = await chromium.launch({
      headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
    });
    const jobs = [['eras', eras], ['settings', settings], ['city', city], ['readable', readable], ['blur', blur], ['desktops', layout(VIEWPORTS.filter(({ touch }) => !touch))],
      ['phones', layout(VIEWPORTS.filter(({ touch }) => touch))]].filter(([name]) => wanted(name));
    try {
      // Three pages at once: more would only wait for the processor.
      await Promise.all([0, 1, 2].map(async () => {
        for (let job; (job = jobs.shift());) {
          const start = Date.now();
          await job[1](browser, url).catch((error) => report(false, `${job[0]}: ${error.message.split('\n')[0]}`));
          console.log(`        ${job[0]}, ${Math.round((Date.now() - start) / 1000)} s`);
        }
      }));
    } finally {
      await browser.close();
    }
  });
}

// ---- checks --------------------------------------------------------------

const vite = await createServer({
  root: ROOT, configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
});
const load = (file) => vite.ssrLoadModule(`/src/${file}`);
const pass = (text) => console.log(`  PASS  ${text}`);

try {
  const [sources, table, levels, expansion, view, lens, tags, THREE] = await Promise.all([
    load('data/sources.ts'), load('data/certainty.ts'), load('data/certaintyLevels.ts'), load('data/archaeologyExpansion.ts'),
    load('ui/sourcesView.ts'), load('builders/certaintyLens.ts'), load('engine/sourceTags.ts'), import('three'),
  ]);
  const { SOURCE_LIBRARY, SOURCE_MAP, isArchaeologySource } = sources;
  const { SOURCE_CERTAINTY, getSourceCertainty } = table;
  const { CERTAINTY_META } = levels;

  // 1. The table rates every source, and keeps archaeology apart from the Torah and Chazal.
  assert.deepEqual(Object.keys(CERTAINTY_META), LEVELS, 'the five levels, with the Torah and Chazal first');
  const unmapped = SOURCE_LIBRARY.filter(({ id }) => !Object.hasOwn(SOURCE_CERTAINTY, id)).map(({ id }) => id);
  assert.deepEqual(unmapped, [], `sources without a level: ${unmapped.join(', ')}`);
  const archaeology = SOURCE_LIBRARY.filter(isArchaeologySource);
  const torah = SOURCE_LIBRARY.filter((entry) => !isArchaeologySource(entry));
  const levelOf = ({ id }) => SOURCE_CERTAINTY[id].level;
  for (const entry of archaeology) {
    assert.ok(['excavated', 'reconstruction'].includes(levelOf(entry)), `${entry.id} is archaeology, so it cannot be "${levelOf(entry)}"`);
  }
  for (const entry of torah) assert.notEqual(levelOf(entry), 'excavated', `${entry.id} rests on the Torah and Chazal, not on a dig`);
  const count = (list, level) => list.filter((entry) => levelOf(entry) === level).length;
  // The levels of the Torah and Chazal before `excavated` was added. More may be added; none may be lost.
  // Two of them, `rishon_bronze_altar` and `ezra_stone_timber_courses`, join several statements into one reading, so they are `locked`.
  for (const [level, least] of [['explicit', 130], ['derived', 11], ['locked', 33]]) {
    assert.ok(count(torah, level) >= least, `${level}: ${count(torah, level)} entries, expected at least ${least}`);
  }
  pass(`${SOURCE_LIBRARY.length} sources rated: ${torah.length} Torah and Chazal, ${archaeology.length} archaeology`);

  // 2. Finds are excavated, and only the named estimates are reconstructions.
  const estimated = archaeology.filter((entry) => levelOf(entry) === 'reconstruction').map(({ id }) => id).sort();
  assert.deepEqual(estimated, Object.keys(ESTIMATES).sort(), 'name each archaeology estimate in ESTIMATES, with what is estimated');
  for (const id of FINDS) assert.equal(SOURCE_CERTAINTY[id]?.level, 'excavated', `${id} is a physical find`);
  for (const { id, certainty } of expansion.ARCHAEOLOGY_EXPANSION_ENTRIES) {
    assert.equal(certainty.level, SOURCE_CERTAINTY[id].level, `${id}: its own level and certainty.ts disagree`);
  }
  pass(`archaeology: ${count(archaeology, 'excavated')} excavated, ${estimated.length} reconstruction`);

  // 3. Six languages, with no Latin letters in Hebrew or Yiddish.
  const packs = {};
  for (const lang of LANGS.slice(2)) {
    const content = await load(`data/locales/${lang}Content.ts`);
    packs[lang] = Object.values(content).find((value) => value?.certaintyMeta && value.certaintyLens);
    assert.ok(packs[lang], `${lang}: no content pack`);
  }
  const words = { en: new Set(), he: new Set() };
  for (const level of LEVELS) {
    for (const lang of LANGS) {
      const { label, description } = packs[lang]?.certaintyMeta[level] ?? CERTAINTY_META[level][lang];
      const legend = packs[lang] ? packs[lang].certaintyLens[level] : lens.BUCKET_SPECS[level][lang];
      for (const text of [label, description, legend]) {
        assert.ok(typeof text === 'string' && text.trim(), `${lang}.${level} has an empty text`);
        if (lang === 'he' || lang === 'yi') assert.doesNotMatch(text, /[A-Za-z]/, `${lang}.${level} has Latin letters: ${text}`);
      }
      (words[lang] ??= new Set()).add(label);
    }
  }
  for (const lang of LANGS) assert.equal(words[lang].size, LEVELS.length, `${lang}: two levels share one label`);
  assert.equal(CERTAINTY_META.excavated.en.label, 'Excavated');
  assert.equal(CERTAINTY_META.excavated.he.label, 'נחשף בחפירה');
  assert.match(CERTAINTY_META.excavated.en.description, /never overrides Torah or Chazal/);
  pass(`labels, descriptions and lens legend in ${LANGS.length} languages, 0 Latin in Hebrew and Yiddish`);

  // 4. Five colours that can be told apart, and that can be read on the dark interface and on paper.
  const pick = (from, key) => Object.fromEntries(LEVELS.map((level) => [level, from[level][key]]));
  const [hud, print, tint] = [pick(CERTAINTY_META, 'color'), pick(CERTAINTY_META, 'printColor'), pick(lens.BUCKET_SPECS, 'color')];
  assertDistinct('interface', hud);
  assertDistinct('paper', print);
  assertDistinct('lens', tint);
  const BADGE = '#0d0b08', LEGEND = '#241e17', PAPER = '#f8f6f1';
  for (const level of LEVELS) {
    // .src-certainty strong: a 14% tint of the colour on an opaque ground.
    const badge = mix(hud[level], BADGE, 0.14);
    assert.ok(contrast(hud[level], badge) >= 4.8, `${level} badge ${contrast(hud[level], badge).toFixed(2)}:1 on the interface`);
    assert.ok(contrast(print[level], PAPER) >= 4.5, `${level} ${contrast(print[level], PAPER).toFixed(2)}:1 on paper`);
    assert.ok(contrast(tint[level], LEGEND) >= 3, `${level} swatch ${contrast(tint[level], LEGEND).toFixed(2)}:1 in the lens legend`);
  }
  pass('five distinct colours for the interface, the lens and paper, all at WCAG AA');

  // 5. The list and the card show the level of certainty.ts, also when an entry still holds an older one.
  await levels.ensureCertainty();
  for (const [id, level] of [['western_stone_tunnel', 'excavated'], ['nikanor_ossuary_inscription', 'excavated'],
    ['ketef_hinnom_scrolls', 'excavated'], ['shiloh_town_estimated', 'reconstruction']]) {
    const card = view.sourceDetail(SOURCE_MAP[id], 'en');
    assert.match(card, new RegExp(`data-certainty="${level}"[^>]*--certainty:${hud[level]}`), `${id}: wrong level on the card`);
    assert.ok(view.sourceRows([SOURCE_MAP[id]], 'he').includes(CERTAINTY_META[level].he.label), `${id}: wrong level in the Hebrew list`);
  }
  for (const { id } of archaeology) {
    assert.ok(view.sourceDetail(SOURCE_MAP[id], 'en').includes(`data-certainty="${SOURCE_CERTAINTY[id].level}"`), `${id}: the card disagrees with certainty.ts`);
  }
  const older = archaeology.filter(({ id }) => SOURCE_MAP[id].certainty && SOURCE_MAP[id].certainty.level !== SOURCE_CERTAINTY[id].level);
  assert.equal((view.certaintyKey('en').match(/<li /g) ?? []).length, LEVELS.length, 'the key names every level');
  pass(`source list, source card and key; ${older.length} entries still hold an older level, and none shows it`);

  // 6. The lens gives each level its own tint, and an estimated part never takes the colour of the find.
  const meshFor = (sourceId, { layer, name = '' } = {}) => {
    const mesh = tags.tagSource(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial()), sourceId);
    mesh.name = name;
    if (layer) mesh.userData.cityLayer = layer;
    return mesh;
  };
  const samples = Object.fromEntries(LEVELS.map((level) => [level, meshFor(SOURCE_LIBRARY.find((entry) => levelOf(entry) === level).id)]));
  for (const level of LEVELS) assert.equal(lens.certaintyBucketOf(samples[level]), level);
  for (const { id } of SOURCE_LIBRARY) {
    assert.ok(LEVELS.includes(lens.certaintyBucketOf(meshFor(id))), `${id} has no bucket in the lens`);
  }
  assert.equal(lens.certaintyBucketOf(meshFor('broad_wall', { layer: 'attested', name: 'broad-wall-excavated' })), 'excavated');
  assert.equal(lens.certaintyBucketOf(meshFor('broad_wall', { layer: 'estimated' })), 'reconstruction');
  assert.equal(lens.certaintyBucketOf(meshFor('broad_wall', { name: 'broad-wall-estimated-trace' })), 'reconstruction');
  assert.equal(lens.certaintyBucketOf(meshFor(torah.find((entry) => levelOf(entry) === 'explicit').id, { layer: 'estimated' })), 'explicit',
    'an estimate never lowers a level of the Torah and Chazal');
  assert.equal(lens.certaintyBucketOf(new THREE.Mesh()), null);
  const root = new THREE.Group();
  root.add(...Object.values(samples));
  const before = Object.fromEntries(LEVELS.map((level) => [level, samples[level].material]));
  const controller = lens.createCertaintyLens();
  controller.setActive(true, [root]);
  for (const level of LEVELS) {
    assert.equal(`#${samples[level].material.emissive.getHexString()}`, tint[level], `${level}: wrong tint in the scene`);
  }
  controller.setActive(false);
  for (const level of LEVELS) assert.equal(samples[level].material, before[level], `${level}: the lens must give the material back`);
  // A joined mesh: every face takes the tint of its own source, and goes back to one material and no groups.
  const joined = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  const [torahId, findId] = ['explicit', 'excavated'].map((level) => SOURCE_LIBRARY.find((entry) => levelOf(entry) === level).id);
  joined.spans = [{ end: 5, source: torahId }, { end: 7, source: findId }, { end: 10, source: '' }, { end: 12, source: torahId }];
  joined.geometry.clearGroups();
  tags.tagSource(joined, findId);
  const plain = joined.material;
  controller.setActive(true, [joined]);
  const worn = Array.from({ length: 12 }, (_, face) => {
    const group = joined.geometry.groups.find(({ start, count: length }) => face * 3 >= start && face * 3 < start + length);
    const slot = joined.material[group.materialIndex];
    return slot === plain ? '-' : LEVELS.find((level) => tint[level] === `#${slot.emissive.getHexString()}`)[2];
  }).join('');
  assert.equal(worn, 'pppppcc---pp', 'each part of a joined mesh takes the tint of its own source');
  controller.setActive(false);
  assert.equal(joined.material, plain, 'a joined mesh gets its one material back');
  assert.equal(joined.geometry.groups.length, 0, 'a joined mesh gets its undivided geometry back');
  controller.dispose();
  pass('lens: five buckets, five tints, joined meshes by part, estimated parts kept out of the finds, materials restored');

  // 7. The printed sheet has the key, and uses the colours for paper.
  const { openPrintableSourceSheet } = await load('ui/teacherSheet.ts');
  const shittos = await load('data/shittos.ts');
  let html = '';
  const page = {
    documentElement: {}, title: '', open() {}, close() {}, write(text) { html += text; }, querySelector: () => null,
  };
  const previous = globalThis.window;
  globalThis.window = { open: () => ({ document: page, focus() {}, print() {}, close() {} }), location: { href: 'https://example.invalid/' } };
  try {
    for (const lang of ['en', 'he']) {
      html = '';
      await openPrintableSourceSheet({
        lang, era: 'bayis_sheni', shittah: shittos.DEFAULT_SHITTAH, shareUrl: 'https://example.invalid/',
        sourceIds: ['western_stone_tunnel', 'upper_city_houses', 'har_habayis'],
      });
      const key = html.match(/<ul class="cert-key">[\s\S]*?<\/ul>/)?.[0] ?? '';
      for (const level of LEVELS) {
        assert.ok(key.includes(`--cert:${print[level]}`), `${lang} sheet: the key lacks the colour of ${level}`);
        for (const base of ['en', 'he']) assert.ok(key.includes(CERTAINTY_META[level][base].label), `${lang} sheet: the key lacks ${level} in ${base}`);
      }
      assert.match(html, new RegExp(`cert-row" style="--cert:${print.excavated}"`), `${lang} sheet: the Western Stone is not excavated`);
      assert.match(html, new RegExp(`cert-row" style="--cert:${print.reconstruction}"`), `${lang} sheet: the Upper City houses are not a reconstruction`);
    }
  } finally {
    globalThis.window = previous;
  }
  pass('printed sheet: key of five levels and paper colours, in English and Hebrew');

  assert.equal(getSourceCertainty('no_such_source').level, 'reconstruction', 'an unknown id never counts as a find');
  // 8. The same in a browser, on the built site.
  if (process.argv.includes('--no-live')) console.log('  SKIP  browser checks (--no-live)');
  else {
    const failures = new Set();
    let checked = 0;
    const levelIndex = Object.fromEntries(SOURCE_LIBRARY.map((entry) => [entry.id, LEVELS.indexOf(levelOf(entry))]));
    await liveChecks(LEVELS.map((level) => tint[level]), levelIndex, (ok, text) => {
      checked += 1;
      if (ok || failures.has(text)) return;
      failures.add(text);
      console.log(`  FAIL  ${text}`);
    });
    assert.equal(failures.size, 0, `${failures.size} of ${checked} browser checks failed:\n  ${[...failures].join('\n  ')}`);
    pass(`in the browser: ${checked} checks of layout, contrast, focus, blur and changes of era`);
  }

  console.log(`\nCERTAINTY CHECKS PASSED · ${count(archaeology, 'excavated')} excavated, ${estimated.length} reconstruction of ${archaeology.length} archaeology entries`);
} finally {
  await vite.close();
}
