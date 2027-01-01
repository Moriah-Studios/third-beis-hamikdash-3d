#!/usr/bin/env node
/**
 * The two people switches of Settings, and the three ways to the feedback window, in the built site (`dist/`).
 *
 *  words      The labels in the six languages, and the switches in the messages of the Unreal bridge.
 *  people     Har HaBayis in every era, by day and at night: who goes with which switch, what he holds, and whose voices are heard.
 *  watch      Every post of the watch in every era, and the patrol on its round: the pointer finds each man, and he is drawn from near by.
 *  legacy     A host of the HUD that has only the one switch of before.
 *  desktop    1440x900. The rail button, focus, a change of language while the window is open, Settings, the keyboard,
 *             and a choice that a reload at a higher quality keeps.
 *  mobile     390x844 and 844x390 by touch, and narrow phones. The dock button, its size, overlaps, and Settings.
 *  compare    The bar that compares two Shittos on four phones in the six languages: nothing covers the dock or any button,
 *             also in the film, on foot and in a service.
 *  loading    The module of the living Avodah comes late. The promise of a switch settles when its people stand in the scene.
 *  scene      Who stands in the scene for each pair of switches, through changes of era, a guided service and real clicks.
 *  distant    What the renderer gets of the far men of Bayis Sheni at low quality: few triangles, and nobody where no man stands.
 *  high       The shadows of the men come back with them while the camera stands still. Only high and ultra have a near shadow map.
 *  ultra_low  A choice that comes before the quality, and what leaving ultra_low brings back.
 *
 * Every check that somebody is hidden comes after one that the same group was in view, so a renamed group fails.
 *
 * Usage (after `npm run build`):
 *   node scripts/test-settings-people-toggles.mjs [--only words,people,watch,legacy,desktop,mobile,compare,loading,scene,distant,high,ultra_low] [--save-dir <folder>]
 */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { withServer } from './render-stills.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const { values: args } = parseArgs({
  options: { only: { type: 'string' }, 'save-dir': { type: 'string', default: '.task/settings-people-proofs' } }, strict: true,
});
const shots = resolve(ROOT, args['save-dir']);
await mkdir(shots, { recursive: true });

const LANGS = ['en', 'he', 'es', 'fr', 'ru', 'yi'];
const RTL = ['he', 'yi'];
const LABELS = {
  showKohanimToggle: { en: "Kohanim & Levi'im", he: 'כהנים ולויים', es: 'Kohanim y Leviím', fr: 'Kohanim et Léviim', ru: 'Коэны и левиты', yi: 'כהנים און לויים' },
  showOtherPeopleToggle: {
    en: 'Other People & Visitors', he: 'מבקרים ועולי רגל', es: 'Visitantes y peregrinos', fr: 'Visiteurs et pèlerins', ru: 'Посетители и паломники', yi: 'באַזוכער און עולי רגל',
  },
  feedback: { en: 'Feedback', he: 'משוב', es: 'Comentarios', fr: 'Retours', ru: 'Обратная связь', yi: 'פידבעק' },
};
const KEYS = { showKohanim: 'tb_show_kohanim', showOtherPeople: 'tb_show_other_people' };
/** What `look` looks for: the name of a node and, if the node holds more than is meant, which of its meshes count. */
const GROUPS = {
  kohanim: ['Kohanim and Leviim'], ambient: ['Ambient living Avodah'],
  // The 24 posts and those who learn in the porticoes. The pointer finds a group of people by this shape, which is there only with them.
  watch: ['har-habayis target: har_watch_24_posts'], learners: ['har-habayis target: har_torah_porticoes'], furniture: ['har-habayis: stone'],
  pilgrims: ['jerusalem-pilgrims', '-people$|^aliyah-laregel'], stalls: ['jerusalem-pilgrims', '-merged$'], ridge: ['city-pilgrim-stream-ridge'],
};
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

const only = args.only?.split(',');
const say = (part, text) => console.log(`  PASS  ${part}: ${text}`);

const sources = () => createServer({ root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });

// ------------------------------------------------------------------ words
async function words() {
  const vite = await sources();
  try {
    const { ensureLocalePack } = await vite.ssrLoadModule('/src/data/i18n.ts');
    const { t } = await vite.ssrLoadModule('/src/ui/words.ts');
    for (const lang of LANGS) await ensureLocalePack(lang);
    for (const [key, wanted] of Object.entries(LABELS)) {
      for (const lang of LANGS) {
        const text = t(lang, key);
        assert.equal(text, wanted[lang], `${lang}.${key}`);
        if (RTL.includes(lang)) assert.doesNotMatch(text, /[A-Za-z]/, `${lang}.${key} must have no Latin letters`);
        if (lang !== 'en') assert.notEqual(text, t('en', key), `${lang}.${key} must not fall back to English`);
      }
    }
    say('words', 'both switches and Feedback are translated in the six languages');

    const { parseUeInboundEvent } = await vite.ssrLoadModule('/src/ueHud/bridge.ts');
    const sync = (flags) => parseUeInboundEvent({ type: 'stateSync', ...flags });
    const given = { showPeople: true, showKohanim: false, showOtherPeople: true };
    const read = sync(given);
    for (const [flag, on] of Object.entries(given)) {
      assert.equal(read?.[flag], on, `stateSync must carry ${flag}`);
      assert.equal(sync({ [flag]: 'yes' }), null, `stateSync must refuse a ${flag} that is not true or false`);
    }
    say('words', 'the Unreal bridge reads both switches and the older one, and refuses other values');
  } finally {
    await vite.close();
  }
}

// ------------------------------------------------------------------ people
/** The Kohanim and Levi'im of Har HaBayis. Whoever is not one of these goes with the other switch. */
const SERVING = ['watch_levi', 'ish_har_habayis', 'wood_inspector_kohen', 'metzora_kohen', 'sotah_kohen'];
const ERAS = ['bayis_shlishi', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_rishon', 'shiloh', 'mishkan', 'givon'];
const PICK = 'har-habayis target: ';
/** The people of Har HaBayis, from the sources. */
async function crowd(vite) {
  const THREE = await vite.ssrLoadModule('three');
  const { buildHarHabayisLife } = await vite.ssrLoadModule('/src/builders/harHabayisLife.ts');
  const stone = new THREE.MeshStandardMaterial();
  stone.userData.tileMeters = [1, 1];
  return { THREE, life: buildHarHabayisLife({ avneiShish: stone, jerusalemLimestone: stone, pureGold: stone, lebanonCedar: stone, corinthianBronze: stone }) };
}
async function people() {
  const vite = await sources();
  try {
    const { THREE, life } = await crowd(vite);
    const stations = life.group.children.flatMap(({ name }) => (name.startsWith(PICK) ? [name.slice(PICK.length)] : []));
    assert.ok(stations.length >= 10, `every group of people has a shape for the pointer: ${stations}`);
    const matrix = new THREE.Matrix4();
    const see = (kohanim, others) => {
      life.setPeopleShown(kohanim, others);
      const seen = new Map();
      for (const station of stations) for (let i = 0; i < 420; i++) {
        const state = life.getPersonWorldState(`${station}:${i}`);
        if (state) seen.set(`${station}:${i}`, state.personaId);
      }
      // How many copies of each part are drawn: bodies, hands, torches, flames, and the shadows under the feet.
      const parts = {};
      life.group.traverseVisible((mesh) => {
        if (!mesh.isInstancedMesh || mesh.name.startsWith(PICK)) return;
        let drawn = 0;
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix);
          if (Math.abs(matrix.determinant()) > 1e-9) drawn++;
        }
        if (drawn) parts[mesh.name.replace('har-habayis: ', '')] = drawn;
      });
      const furniture = ['stone', 'bronze', 'wares'].map((name) => life.group.getObjectByName(`har-habayis: ${name}`)).map((mesh) => (mesh?.visible ? mesh.geometry.getAttribute('position')?.count ?? 0 : 0));
      const picked = Object.fromEntries(stations.map((station) => [station, life.group.getObjectByName(PICK + station).visible]));
      return { seen, parts, furniture, picked };
    };
    const names = (seen) => [...seen].map(([key, persona]) => `${key} ${persona}`).sort();
    let torches = 0;
    for (const era of ERAS) for (const time of ['day', 'twilight']) {
      const at = `${era} ${time}`;
      life.setEra(era);
      life.setTimeOfDay(time);
      const both = see(true, true);
      const kohanim = see(true, false);
      const others = see(false, true);
      const nobody = see(false, false);
      const serves = ([, persona]) => SERVING.includes(persona);
      assert.deepEqual(names(kohanim.seen), names([...both.seen].filter(serves)), `${at}: the Kohanim and Levi'im, and nobody else, go with the first switch`);
      assert.deepEqual(names(others.seen), names([...both.seen].filter((one) => !serves(one))), `${at}: everyone else goes with the second switch`);
      assert.equal(nobody.seen.size, 0, `${at}: nobody is left when both are off`);
      const posts = ({ seen }) => [...seen.keys()].filter((key) => key.startsWith('har_watch_24_posts:')).length;
      assert.ok(posts(both) >= 24 && posts(kohanim) === posts(both) && posts(others) === 0, `${at}: the 24 posts go with the first switch: ${[both, kohanim, others].map(posts)}`);
      assert.deepEqual([both, kohanim, others, nobody].map(({ picked }) => picked.har_watch_24_posts), [true, true, false, false], `${at}: the pointer finds no hidden watch`);
      for (const key of both.seen.keys()) assert.equal(life.interactWithPerson(key), false, `${at}: nobody hidden answers`);
      // What stays with both off (the fires under the pots) is in all four. All the rest belongs to one of the two.
      for (const part of Object.keys(both.parts)) {
        const [all, one, two, none] = [both, kohanim, others, nobody].map(({ parts }) => parts[part] ?? 0);
        assert.equal(all - none, (one - none) + (two - none), `${at}: ${part} must go with the one who holds it: ${[all, one, two, none]}`);
      }
      for (const { parts } of [others, nobody]) assert.deepEqual([parts.torchHead, parts.glow], [undefined, undefined], `${at}: no torch without its guard`);
      torches += both.parts.torchHead ?? 0;
      for (const one of [kohanim, others, nobody]) assert.deepEqual(one.furniture, both.furniture, `${at}: the benches, the tables and the chests stay`);
      assert.deepEqual(names(see(true, true).seen), names(both.seen), `${at}: everyone comes back as he was`);
    }
    assert.ok(torches > 100, `the guards of the night hold torches: ${torches}`);
    life.dispose();
    say('people', 'in seven eras, by day and at night, everyone goes with one of the two switches and takes along what he holds, and the furniture stays');

    const { AUDIO_SCRIPTS_EN } = await vite.ssrLoadModule('/src/data/audioScriptsEn.ts');
    const { isHeard } = await vite.ssrLoadModule('/src/engine/spatialSoundscape.ts');
    const heard = (kohanim, others) => [false, true].flatMap((night) => AUDIO_SCRIPTS_EN
      .filter((script) => isHeard(script, { era: 'bayis_sheni', night, holyDay: false, kohanim, others })).map(({ id }) => id)).sort();
    const ALONE = {
      kohanim: ['leviim_tuning', 'night_watch', 'wood_chamber'],
      others: ['beis_din_har_habayis', 'mourner_comforted', 'porticoes_water_pouring'],
    };
    // In all the others a Kohen or a Levi speaks with somebody else. In `family_ascending` it is the Levi at the gate.
    const MIXED = ['beis_din_azarah', 'family_ascending', 'metzora_nikanor', 'new_mother_birds', 'sanhedrin_lineage', 'sanhedrin_ruling', 'thirteen_shofaros'];
    const everything = [...ALONE.kohanim, ...ALONE.others, ...MIXED].sort();
    assert.deepEqual(AUDIO_SCRIPTS_EN.map(({ id }) => id).sort(), everything, 'a new conversation must be added to one of the three lists');
    assert.deepEqual(heard(), everything, 'a host without the switches hears all of them');
    assert.deepEqual(heard(true, true), everything);
    assert.deepEqual(heard(true, false), ALONE.kohanim, 'with the Kohanim and Levi’im alone');
    assert.deepEqual(heard(false, true), ALONE.others, 'with the others alone');
    assert.deepEqual(heard(false, false), [], 'nobody is overheard when both are off');
    for (const { id, speakerEn, kohenOrLevi } of AUDIO_SCRIPTS_EN.flatMap(({ lines }) => lines)) {
      if (/Kohen|Levi/.test(speakerEn)) assert.equal(kohenOrLevi, true, `${id}: ${speakerEn} goes with the first switch`);
    }
    say('people', 'a conversation is overheard only while everyone who speaks in it is shown');
  } finally {
    await vite.close();
  }
}

// ------------------------------------------------------------------ watch
async function watch() {
  const vite = await sources();
  try {
    const { THREE, life } = await crowd(vite);
    const { SourcePicker } = await vite.ssrLoadModule('/src/engine/sourcePicker.ts');
    const scene = new THREE.Scene().add(life.group);
    const camera = new THREE.PerspectiveCamera(25, 1.5, 0.05, 2000);
    // One picker for all eras, as in the app. It keeps the boxes of what it has seen.
    const picker = new SourcePicker([life.group], camera);
    const men = () => Array.from({ length: 420 }, (_, i) => life.getPersonWorldState(`har_watch_24_posts:${i}`)).filter(Boolean);
    const sides = [0, 1, 2, 3].map((i) => new THREE.Vector3(Math.cos(i * Math.PI / 2), 0, Math.sin(i * Math.PI / 2)));
    /** Look at the middle of his body from `away` metres. */
    const face = ({ x, y, z }, side, away) => {
      camera.position.set(x, y + 1.1, z).addScaledVector(side, away);
      camera.lookAt(x, y + 0.8, z);
      camera.updateMatrixWorld(true);
    };
    const found = (man) => sides.some((side) => {
      face(man, side, 1.4);
      return picker.pickHit(0, 0)?.personKey === man.personKey;
    });
    const bodies = [];
    life.group.traverse((mesh) => { if (mesh.isInstancedMesh && !mesh.name.startsWith(PICK)) bodies.push(mesh); });
    const frustum = new THREE.Frustum();
    const view = new THREE.Matrix4();
    const at = new THREE.Vector3();
    /** Whether three draws all of him from this side. It asks the sphere of each mesh, and a mesh holds one part of many people. */
    const whole = (man, side, time) => {
      face(man, side, 4);
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      life.updateForView(time, frustum, camera, 600);
      const parts = bodies.filter((mesh) => {
        for (let i = 0; mesh.visible && i < mesh.count; i++) {
          mesh.getMatrixAt(i, view);
          if (Math.abs(view.determinant()) > 1e-9 && at.setFromMatrixPosition(view).applyMatrix4(mesh.matrixWorld).distanceTo(man) < 1.5) return true;
        }
        return false;
      });
      return parts.length >= 4 && parts.every((mesh) => !mesh.frustumCulled || frustum.intersectsObject(mesh));
    };
    const counts = [];
    for (const era of ERAS) for (const [time, wanted] of [['day', 24], ['twilight', 27]]) {
      const here = `${era} ${time}`;
      life.setEra(era);
      life.setTimeOfDay(time);
      // The patrol of the night is somewhere else each time.
      for (const second of time === 'day' ? [0] : [0, 130, 410, 790, 1210]) {
        life.update(second);
        scene.updateMatrixWorld(true);
        const posts = men();
        assert.equal(posts.length, wanted, `${here}: the men of the watch`);
        const lost = (list) => list.map(({ personKey, x, z }) => `${personKey} at ${Math.round(x)}, ${Math.round(z)} m`);
        assert.deepEqual(lost(posts.filter((man) => !found(man))), [], `${here}, second ${second}: the pointer must find every man of the watch`);
        if (!second) assert.deepEqual(lost(posts.filter((man) => !sides.every((side) => whole(man, side, second)))), [], `${here}: every man of the watch must be drawn from each side`);
        if (!second) counts.push(`${here} ${posts.length}`);
        life.setPeopleShown(false, true);
        assert.deepEqual(posts.filter(found), [], `${here}: the pointer finds no hidden watch`);
        life.setPeopleShown(true, true);
      }
    }
    life.dispose();
    say('watch', `the pointer finds every man of the watch, and he is drawn from each side: ${counts.join(', ')}`);
  } finally {
    await vite.close();
  }
}

// ------------------------------------------------------------------ legacy
/** The HUD inside Unreal, from the sources, as a host that has `showPeople` and `setShowPeople` and none of the newer names. */
async function legacy({ chromium }) {
  const newer = [/^\s*get showKohanim\(\)/m, /^\s*get showOtherPeople\(\)/m, /^\s*setShowKohanim\(on\) \{/m, /^\s*setShowOtherPeople\(on\) \{/m];
  let removed = 0;
  const vite = await createServer({
    root: ROOT, logLevel: 'error', optimizeDeps: { noDiscovery: true }, server: { host: '127.0.0.1', port: 0, hmr: false, ws: false },
    plugins: [{
      name: 'older-host', enforce: 'pre',
      transform(code, id) {
        if (!/\/src\/ueHud\/main\.ts$/.test(id.split('?')[0])) return undefined;
        return newer.reduce((text, name) => text.replace(name, (found) => {
          removed++;
          return found.replace('how', 'howNot');
        }), code);
      },
    }],
  });
  await vite.listen();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.setDefaultTimeout(60_000);
    await page.goto(`http://127.0.0.1:${vite.httpServer.address().port}/ue-hud.html`, { waitUntil: 'domcontentloaded' });
    await page.click('[data-rail="settings"]');
    await page.waitForSelector(ref('showKohanim'), { state: 'attached' });
    assert.equal(removed, newer.length, 'the host must have lost the four newer names');
    const sent = () => page.evaluate(() => window.__mikdashUeOutbox.map((one) => one.payload ?? one).filter(({ type }) => /^setShow/.test(type)).map(({ type, on }) => `${type} ${on}`));
    const both = async () => [await pressed(page, 'showKohanim'), await pressed(page, 'showOtherPeople')];
    assert.deepEqual(await both(), ['true', 'true']);
    for (const [name, on] of [['showKohanim', false], ['showOtherPeople', true], ['showOtherPeople', false]]) {
      const before = (await sent()).length;
      await page.click(ref(name));
      assert.deepEqual((await sent()).slice(before), [`setShowPeople ${on}`], `a click on ${name} must reach the one switch of the host`);
      assert.deepEqual(await both(), [String(on), String(on)], `both switches must show what the host has after a click on ${name}`);
    }
    say('legacy', 'a host with setShowPeople alone gets every click, and both switches show its state');
  } finally {
    await browser.close();
    await vite.close();
  }
}

// ------------------------------------------------------------------ in the page
async function open(chromium, url, query, options, storage = {}, before = undefined) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  const errors = [];
  try {
    // main.ts shows a headless browser the opening screen alone. This one is to build the scene.
    const context = await browser.newContext({ userAgent: UA, serviceWorkers: 'block', ...options });
    await context.addInitScript((stored) => {
      Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      for (const [key, value] of Object.entries(stored)) localStorage.setItem(key, value);
    }, storage);
    const page = await context.newPage();
    page.setDefaultTimeout(60_000);
    page.on('pageerror', (error) => errors.push(error.stack ?? error.message));
    await before?.(page);
    await visit(page, `${url}${query}`);
    return { browser, page, errors };
  } catch (error) {
    await browser.close();
    throw error;
  }
}
async function visit(page, address) {
  await page.goto(address, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__), undefined, { timeout: 120_000 });
  await page.evaluate(() => window.__TEMPLE_APP__.ready);
}
const ref = (name) => `[data-ref="${name}"]`;
const setLang = async (page, lang) => {
  await page.evaluate((code) => window.__TEMPLE_APP__.setLanguage(code), lang);
  await page.waitForFunction((code) => document.querySelector('.hud')?.lang === code, lang);
};
const focused = (page) => page.evaluate(() => document.activeElement?.dataset?.ref ?? document.activeElement?.dataset?.rail ?? document.activeElement?.tagName);
const pressed = (page, name) => page.getAttribute(ref(name), 'aria-pressed');
const save = (page, name) => page.screenshot({ path: join(shots, `${name}.png`), timeout: 90_000 });
/** The scene alone, read from its canvas in the task that draws it. A screenshot of so heavy a page can take over a minute. */
const sceneNow = (page) => page.evaluate(() => {
  const app = window.__TEMPLE_APP__;
  app.renderFrame();
  return app.debugProfileScene().renderer.domElement.toDataURL('image/png').split(',')[1];
});
/** Four pictures of the scene on one sheet, two in a row. */
const saveSheet = async (page, name, pictures) => {
  const sheet = await page.evaluate(async (list) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 1920, height: 1200 });
    const context = canvas.getContext('2d');
    for (const [i, picture] of list.entries()) {
      context.drawImage(await createImageBitmap(await (await fetch(`data:image/png;base64,${picture}`)).blob()), (i % 2) * 960, Math.floor(i / 2) * 600, 960, 600);
    }
    return canvas.toDataURL('image/png').split(',')[1];
  }, pictures);
  await writeFile(join(shots, `${name}.png`), Buffer.from(sheet, 'base64'));
};
/** How many pixels differ clearly between two pictures, at each place. A place is a list of boxes [left, top, width, height] at 1440x900. */
const differences = (page, one, other, places) => page.evaluate(async ([pictures, areas]) => {
  const [a, b] = await Promise.all(pictures.map(async (picture) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${picture}`)).blob());
    const context = new OffscreenCanvas(1440, 900).getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, 1440, 900);
    return context;
  }));
  return Object.fromEntries(Object.entries(areas).map(([name, boxes]) => {
    let count = 0;
    for (const box of boxes) {
      const [p, q] = [a.getImageData(...box).data, b.getImageData(...box).data];
      for (let i = 0; i < p.length; i += 4) if (Math.max(...[0, 1, 2].map((k) => Math.abs(p[i + k] - q[i + k]))) > 30) count++;
    }
    return [name, count];
  }));
}, [[one, other], places]);
/** The switches as Settings shows them, and as the app keeps them. */
async function expectSwitches(page, kohanim, others, at) {
  const app = await page.evaluate(() => { const a = window.__TEMPLE_APP__; return [a.showKohanim, a.showOtherPeople, a.showPeople]; });
  assert.deepEqual(app, [kohanim, others, kohanim || others], `${at}: the app must keep the switches`);
  if (await page.locator(ref('showKohanim')).count()) {
    await page.waitForFunction(([k, o]) => document.querySelector('[data-ref="showKohanim"]').getAttribute('aria-pressed') === String(k)
      && document.querySelector('[data-ref="showOtherPeople"]').getAttribute('aria-pressed') === String(o), [kohanim, others], { timeout: 5_000 })
      .catch(() => assert.fail(`${at}: aria-pressed must be ${kohanim} and ${others}`));
  }
}

/** The boxes of what stands over the scene. Nothing may leave the window or cover another. */
async function audit(page, at, { touch = false } = {}) {
  const { width, height, scroll, boxes, small } = await page.evaluate((wantTouch) => {
    const box = (el) => {
      if (!el || el.closest('[hidden], [inert]') || getComputedStyle(el).visibility === 'hidden') return null;
      const { left, top, right, bottom } = el.getBoundingClientRect();
      return right - left > 0 && bottom - top > 0 ? { left, top, right, bottom } : null;
    };
    const parts = ['.hud-top', '.hud-live-row', '.temple-minimap', '.hud-modes-float', '.hud-rail', '.hud-stage', '.hud-card', '.hud-today-pill', '.hud-timeline'];
    const buttons = [...document.querySelectorAll('.hud-modes-float button, .hud-rail button')].filter(box);
    return {
      width: innerWidth, height: innerHeight, scroll: document.documentElement.scrollWidth,
      boxes: parts.map((name) => [name, box(document.querySelector(name))]).filter(([, b]) => b),
      small: buttons.flatMap((el) => {
        const b = el.getBoundingClientRect();
        const text = [...el.querySelectorAll('span')].filter((s) => box(s));
        const wrong = [];
        if (wantTouch && (b.width < 44 || b.height < 44)) wrong.push(`${Math.round(b.width)}x${Math.round(b.height)}`);
        if (parseFloat(getComputedStyle(el).fontSize) < 11) wrong.push(getComputedStyle(el).fontSize);
        // The tabs of the rail shorten a long Russian name with dots. The feedback buttons have to show theirs whole.
        if (el.matches('.hud-feedback') && text.some((s) => s.scrollWidth > s.clientWidth + 1 && getComputedStyle(s).display !== 'inline')) wrong.push('cut off');
        return wrong.length ? [`${el.dataset.ref ?? el.dataset.rail}: ${wrong.join(', ')}`] : [];
      }),
    };
  }, touch);
  assert.ok(scroll <= width, `${at}: the page is ${scroll} px wide in a window of ${width}`);
  assert.deepEqual(small, [], `${at}: buttons that are too small or cut off`);
  for (const [i, [name, a]] of boxes.entries()) {
    assert.ok(a.left >= -0.5 && a.right <= width + 0.5 && a.top >= -0.5 && a.bottom <= height + 0.5, `${at}: ${name} leaves the window: ${JSON.stringify(a)}`);
    for (const [other, b] of boxes.slice(i + 1)) {
      const over = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
      assert.ok(!over, `${at}: ${name} covers ${other}: ${JSON.stringify({ a, b })}`);
    }
  }
  const names = boxes.map(([name]) => name);
  for (const name of ['.hud-top', '.hud-modes-float', '.hud-rail', '.temple-minimap']) assert.ok(names.includes(name), `${at}: ${name} must be in view`);
  return new Map(boxes);
}
/** True if a click in the middle of the element reaches it, so nothing covers it and it needs no scrolling. */
const reachable = (page, name) => page.evaluate((selector) => {
  const el = document.querySelector(selector);
  const r = el.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && Boolean(hit) && el.contains(hit);
}, ref(name));

const MODAL = '.fb-modal:not([hidden]) .fb-dialog';
/** Open the feedback window from a button by a real click, and close it with Escape. The focus must come back to `back`. */
async function feedbackFrom(page, name, back, at, { during, touch = false } = {}) {
  if (touch) await page.tap(ref(name));
  else await page.click(ref(name));
  await page.waitForSelector(MODAL, { state: 'visible' });
  assert.ok(await page.evaluate((modal) => document.querySelector(modal).contains(document.activeElement), MODAL), `${at}: the window must take the focus`);
  await during?.();
  assert.ok(await page.locator(MODAL).isVisible(), `${at}: the window must stay open until Escape`);
  await page.keyboard.press('Escape');
  await page.waitForSelector(MODAL, { state: 'detached' });
  assert.equal(await focused(page), back, `${at}: Escape must bring the focus back`);
}

async function openSettings(page, touch) {
  if (!await page.evaluate(() => document.querySelector('.hud').classList.contains('has-drawer'))) {
    if (touch) await page.tap('[data-rail="settings"]');
    else await page.click('[data-rail="settings"]');
  }
  await page.waitForSelector(ref('showKohanim'), { state: 'attached' });
  await page.waitForFunction(() => { // The drawer has slid in and stands still.
    const now = document.querySelector('.hud-drawer').getBoundingClientRect();
    const same = window.drawerWas && ['left', 'top'].every((side) => window.drawerWas[side] === now[side]);
    window.drawerWas = now;
    return same;
  }, undefined, { polling: 120 });
}
const closeSettings = async (page) => {
  await page.click('[data-ref="inspectorClose"]');
  await page.waitForFunction(() => !document.querySelector('.hud').classList.contains('has-drawer'));
};
/** Both switches in Settings: their words, their size, and that on and off look different. */
async function auditSwitches(page, lang, at, minimum) {
  const seen = await page.evaluate((names) => names.map((name) => {
    const el = document.querySelector(`[data-ref="${name}"]`);
    const panel = el.closest('.src-panel').getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return {
      name, text: el.textContent.trim(), width: r.width, height: r.height, font: parseFloat(getComputedStyle(el).fontSize),
      inside: r.left >= panel.left - 0.5 && r.right <= panel.right + 0.5 && el.scrollWidth <= el.clientWidth + 1, dir: getComputedStyle(el).direction,
    };
  }), ['showKohanim', 'showOtherPeople', 'feedback']);
  const label = { showKohanim: 'showKohanimToggle', showOtherPeople: 'showOtherPeopleToggle', feedback: 'feedback' };
  for (const { name, text, width, height, font, inside, dir } of seen) {
    assert.equal(text, LABELS[label[name]][lang], `${at}: the words of ${name}`);
    assert.ok(width >= 44 && height >= minimum, `${at}: ${name} is ${width}x${height}, under ${minimum} px high`);
    assert.ok(font >= 11, `${at}: the letters of ${name} are ${font} px`);
    assert.ok(inside, `${at}: ${name} must fit in the drawer`);
    assert.equal(dir, RTL.includes(lang) ? 'rtl' : 'ltr', `${at}: the direction of ${name}`);
  }
}
const lookOf = (page, name) => page.evaluate((selector) => {
  const { backgroundColor, borderColor } = getComputedStyle(document.querySelector(selector));
  return `${backgroundColor} ${borderColor}`;
}, ref(name));

// ------------------------------------------------------------------ desktop
async function desktop({ chromium, url }) {
  const { browser, page, errors } = await open(chromium, url, '?deterministic=1&autoplay=0&q=low', { viewport: { width: 1440, height: 900 } });
  try {
    await page.waitForSelector('.hud-top', { state: 'visible' });
    assert.equal(await page.evaluate(() => performance.getEntriesByType('resource').filter(({ name }) => /feedbackModal/.test(name)).length), 0,
      'the feedback window must not load before anyone asks for it');
    for (const lang of LANGS) {
      await setLang(page, lang);
      const at = `desktop ${lang}`;
      await audit(page, at);
      const place = await page.evaluate(() => {
        const [rail, gear] = ['[data-ref="feedbackRail"]', '[data-rail="settings"]'].map((s) => document.querySelector(s).getBoundingClientRect());
        return { gap: gear.top - rail.bottom, height: rail.height, dock: document.querySelector('[data-ref="feedbackDock"]').getClientRects().length };
      });
      assert.ok(place.height > 0 && place.gap >= 0 && place.gap < 12, `${at}: Feedback must stand right above Settings, not ${place.gap} px from it`);
      assert.equal(place.dock, 0, `${at}: the dock button is for phones`);
      assert.equal((await page.textContent(ref('feedbackRail'))).trim(), LABELS.feedback[lang]);
      assert.ok(await reachable(page, 'feedbackRail'), `${at}: nothing may cover the rail button`);
    }
    say('desktop', 'Feedback stands above Settings on the rail in the six languages, and nothing overlaps');

    await setLang(page, 'en');
    await feedbackFrom(page, 'feedbackRail', 'feedbackRail', 'desktop en', { during: () => save(page, '07-feedback-desktop-en') });
    // The interface is drawn anew while the window is open, so the button that opened it is gone.
    await feedbackFrom(page, 'feedbackRail', 'feedbackRail', 'desktop en to he', { during: () => setLang(page, 'he') });
    await feedbackFrom(page, 'feedbackRail', 'feedbackRail', 'desktop he');
    say('desktop', 'the rail button opens the window, and Escape returns to it, also after a change of language');

    for (const lang of LANGS) {
      await setLang(page, lang);
      await openSettings(page);
      await auditSwitches(page, lang, `desktop ${lang} Settings`, 38);
      assert.ok(await reachable(page, 'feedback'), `desktop ${lang}: Feedback must be in view at the top of Settings`);
      if (lang === 'en' || lang === 'he') {
        await expectSwitches(page, true, true, `desktop ${lang}`);
        await save(page, lang === 'en' ? '01-settings-desktop-en' : '02-settings-desktop-he-rtl');
      }
    }
    say('desktop', 'Settings shows Feedback first and both switches on, in the six languages');

    await setLang(page, 'en');
    await openSettings(page);
    // The drawer closes under the window, so the focus goes to the button that opened the drawer.
    await feedbackFrom(page, 'feedback', 'settings', 'desktop Settings');
    await openSettings(page);
    const on = await lookOf(page, 'showKohanim');
    await page.focus(ref('showKohanim'));
    await page.keyboard.press('Space');
    await expectSwitches(page, false, true, 'Space on the first switch');
    await page.mouse.move(700, 450);
    await page.waitForFunction(([selector, was]) => {
      const { backgroundColor, borderColor } = getComputedStyle(document.querySelector(selector));
      return `${backgroundColor} ${borderColor}` !== was;
    }, [ref('showKohanim'), on]);
    await page.keyboard.press('Tab');
    assert.equal(await focused(page), 'showOtherPeople', 'Tab must go from one switch to the other');
    await page.keyboard.press('Enter');
    await expectSwitches(page, false, false, 'Enter on the second switch');
    assert.deepEqual(await page.evaluate((keys) => keys.map((key) => localStorage.getItem(key)), Object.values(KEYS)), ['0', '0'], 'both choices are stored');
    say('desktop', 'the keyboard moves between the switches and sets them, and on and off look different');

    await visit(page, `${url}?deterministic=1&autoplay=0&q=high`);
    await expectSwitches(page, false, false, 'after a reload at high quality');
    await openSettings(page);
    await expectSwitches(page, false, false, 'in Settings after a reload at high quality');
    const people = ['kohanim', 'ambient', 'watch', 'learners'];
    // Whoever is switched off at the start is not even loaded, and so null.
    const hidden = await look(page);
    for (const group of people) assert.notEqual(hidden[group], true, `${group} must stay out of view after a reload`);
    await page.evaluate(() => window.__TEMPLE_APP__.setShowPeople(true));
    const shown = await look(page);
    for (const group of people) assert.equal(shown[group], true, `${group} must load when switched on after a reload`);
    say('desktop', 'a reload at high quality keeps both switches off, and nobody is in the scene until they are switched on');
    assert.deepEqual(errors, [], 'errors on the page');
  } finally {
    await browser.close();
  }
}

// ------------------------------------------------------------------ mobile
async function mobile({ chromium, url }) {
  const { browser, page, errors } = await open(chromium, url, '?deterministic=1&autoplay=0&q=low', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const size = async (width, height) => {
    await page.setViewportSize({ width, height });
    await page.waitForFunction((w) => innerWidth === w, width);
  };
  try {
    for (const [width, height] of [[390, 844], [844, 390], [667, 375], [360, 740], [320, 640]]) {
      await size(width, height);
      for (const lang of LANGS) {
        await setLang(page, lang);
        const at = `${width}x${height} ${lang}`;
        const boxes = await audit(page, at, { touch: true });
        const pill = boxes.get('.hud-modes-float');
        assert.ok(pill.bottom - pill.top < 64, `${at}: the dock must stay in one row, not ${pill.bottom - pill.top} px high`);
        const tops = await page.$$eval('.hud-modes-float button', (buttons) => buttons.filter((b) => b.offsetParent).map((b) => b.getBoundingClientRect().top));
        assert.ok(Math.max(...tops) - Math.min(...tops) < 1, `${at}: the buttons of the dock must stand in one line: ${tops}`);
        assert.equal(await page.locator(ref('feedbackRail')).isVisible(), false, `${at}: the rail button is for wide screens`);
        assert.ok(await reachable(page, 'feedbackDock'), `${at}: nothing may cover the dock button`);
        assert.equal(await page.getAttribute(ref('feedbackDock'), 'aria-label'), LABELS.feedback[lang]);
        const word = await page.locator(`${ref('feedbackDock')} span`).isVisible();
        if (width < 380) assert.equal(word, false, `${at}: a narrow phone shows the icon alone`);
        else if (lang === 'en' || lang === 'he') assert.ok(word, `${at}: the word must show where it fits`);
      }
    }
    say('mobile', 'the dock holds Feedback in one row at 44 px or more on five screens in the six languages, and nothing overlaps');

    for (const [width, height, name] of [[390, 844, 'portrait'], [844, 390, 'landscape']]) {
      await size(width, height);
      for (const lang of ['en', 'he']) {
        await setLang(page, lang);
        await save(page, `08-feedback-dock-${name}-${lang}`);
        await feedbackFrom(page, 'feedbackDock', 'feedbackDock', `${name} ${lang}`, { touch: true, during: lang === 'en' ? () => save(page, `09-feedback-${name}`) : undefined });
        await openSettings(page, true);
        await auditSwitches(page, lang, `${name} ${lang} Settings`, 44);
        assert.ok(await reachable(page, 'feedback'), `${name} ${lang}: Feedback must be in view at the top of Settings`);
        if (lang === 'en') await save(page, `10-settings-top-${name}`);
        await page.locator(ref('showOtherPeople')).scrollIntoViewIfNeeded();
        assert.ok(await reachable(page, 'showKohanim') && await reachable(page, 'showOtherPeople'), `${name} ${lang}: both switches can be reached`);
        if (lang === 'en') await save(page, name === 'portrait' ? '03-settings-mobile-portrait' : '04-settings-mobile-landscape');
        await page.tap(ref('showOtherPeople'));
        await expectSwitches(page, true, false, `${name} ${lang} tap`);
        await page.tap(ref('showOtherPeople'));
        await expectSwitches(page, true, true, `${name} ${lang} second tap`);
        await closeSettings(page);
      }
    }
    say('mobile', 'touch opens the window from the dock and sets the switches, held upright and on its side, in English and Hebrew');

    await setLang(page, 'en');
    await page.evaluate(() => window.__TEMPLE_APP__.startSequence('tamid', 0));
    for (const [width, height, name] of [[390, 844, 'portrait'], [844, 390, 'landscape']]) {
      await size(width, height);
      await page.waitForSelector('.hud.has-stage .hud-stage', { state: 'visible' });
      await page.waitForTimeout(300); // The HUD measures the card and lifts the dock over it.
      await audit(page, `${name} with a stage of the service`, { touch: true });
      await save(page, `11-feedback-dock-stage-${name}`);
    }
    say('mobile', 'the dock stands clear of the stage card');

    // Turned to a wide window while it is open: the dock is gone, so the rail button takes the focus.
    await feedbackFrom(page, 'feedbackDock', 'feedbackRail', 'dock, then a wide window', { touch: true, during: () => size(1440, 900) });
    say('mobile', 'the rail button takes the focus when the dock has gone');
    assert.deepEqual(errors, [], 'errors on the page');
  } finally {
    await browser.close();
  }
}

// ------------------------------------------------------------------ compare
/** A click in the middle of each control in view. Those inside a list that scrolls are brought into it first. Returns what a click would miss. */
const covered = (page, touch) => page.evaluate((wantTouch) => {
  const wrong = [];
  const bar = document.querySelector('.cmp-bar');
  const controls = [...document.querySelectorAll('#ui :is(button, select, input, a[href])')]
    .filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !el.closest('[inert], .hud-stage'));
  for (const el of controls) {
    if (bar.contains(el)) el.scrollIntoView({ block: 'nearest' });
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const name = el.dataset.ref ?? el.dataset.rail ?? el.className;
    if (!hit || !(el.contains(hit) || (hit.tagName === 'LABEL' && hit.contains(el)))) wrong.push(`${name} under ${hit?.className || hit?.tagName || 'nothing'}`);
    if (wantTouch && bar.contains(el) && (r.width < 44 || r.height < 44)) wrong.push(`${name} is ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  return { wrong, controls: controls.map((el) => el.dataset.ref ?? el.className) };
}, touch);

const PHONES = [[360, 740], [390, 844], [667, 375], [844, 390]];
async function compare({ chromium, url }) {
  const { browser, page, errors } = await open(chromium, url, '?deterministic=1&autoplay=0&q=low', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const BAR = '.cmp-bar:not([hidden])';
  const boxOf = (selector) => page.evaluate((one) => {
    const el = document.querySelector(one);
    return el?.checkVisibility({ visibilityProperty: true }) ? el.getBoundingClientRect().toJSON() : null;
  }, selector);
  const onPhones = async (langs, at, run) => {
    for (const lang of langs) {
      await setLang(page, lang);
      for (const [width, height] of PHONES) {
        await page.setViewportSize({ width, height });
        await page.waitForFunction((w) => innerWidth === w, width);
        await page.waitForTimeout(120); // The HUD measures the window.
        await run(`${at} ${width}x${height} ${lang}`, `${lang}-${width}x${height}`, height > width);
      }
    }
  };
  try {
    await openSettings(page, true);
    await page.locator(ref('compareShittos')).scrollIntoViewIfNeeded();
    await page.tap(ref('compareShittos'));
    await page.waitForSelector(BAR, { state: 'visible' });
    await onPhones(LANGS, 'Compare', async (at, name) => {
      const { wrong, controls } = await covered(page, true);
      assert.deepEqual(wrong, [], `${at}: every control must answer a tap in its middle`);
      assert.ok(['feedbackDock', 'listenInDock', 'walk'].every((one) => controls.includes(one)), `${at}: the dock must stay in view: ${controls}`);
      const [bar, dock] = [await boxOf(BAR), await boxOf('.hud-modes-float')];
      assert.ok(bar.bottom <= dock.top && bar.height >= 200, `${at}: the bar must stand on top of the dock and have room: ${JSON.stringify({ bar, dock })}`);
      if (/^(en|he)-/.test(name)) await save(page, `13-compare-dock-${name}`);
    });
    say('compare', 'on four phones in the six languages every control answers in its middle, and the dock with Feedback stands under the bar');

    await page.tap(ref('modeFilm'));
    await page.waitForSelector(".hud[data-camera='cinematic']");
    await onPhones(['en', 'he'], 'Compare in the film', async (at) => assert.deepEqual((await covered(page, true)).wrong, [], at));
    await page.tap(ref('modeExplore'));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.tap(ref('walk'));
    await page.waitForSelector('.hud.is-walking');
    await onPhones(['en', 'he'], 'Compare on foot', async (at, name, upright) => {
      const { wrong, controls } = await covered(page, true);
      assert.deepEqual(wrong, [], at);
      if (upright) assert.ok(controls.includes('walkExit'), `${at}: the button that ends the walk must stay in view`);
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.tap(ref('walkExit'));
    await page.evaluate(() => window.__TEMPLE_APP__.startSequence('tamid', 0));
    await page.waitForSelector('.hud.has-stage .hud-stage', { state: 'visible' });
    await onPhones(['en', 'he'], 'a service over Compare', async (at) => {
      assert.equal(await boxOf(BAR), null, `${at}: the bar must make room for the card of the service`);
      // The HUD measures the card and lifts the dock over it.
      for (let i = 0; i < 60 && !(await reachable(page, 'feedbackDock') && await reachable(page, 'stageExit')); i++) await page.waitForTimeout(150);
      assert.ok(await reachable(page, 'feedbackDock') && await reachable(page, 'stageExit'), `${at}: the dock and the card must answer`);
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.tap(ref('stageExit'));
    await page.waitForSelector(BAR, { state: 'visible' });
    say('compare', 'the film, the walk and a service leave every control in reach, and the bar comes back after the service');

    await feedbackFrom(page, 'feedbackDock', 'feedbackDock', 'Feedback beside Compare', { touch: true });
    await page.tap('.cmp-bar .cmp-close');
    await page.waitForSelector('.cmp-bar', { state: 'hidden' });
    assert.equal(await page.evaluate(() => document.body.classList.contains('has-compare')), false, 'closing the bar gives the screen back');
    await audit(page, 'after Compare', { touch: true });
    say('compare', 'Feedback opens beside the bar, and closing the bar brings back the usual screen');
    assert.deepEqual(errors, [], 'errors on the page');
  } finally {
    await browser.close();
  }
}

// ------------------------------------------------------------------ loading
/** The module of the living Avodah is held back. A switch must not be done before the men whom it brings stand in the scene. */
async function loading({ chromium, url }) {
  const cases = [
    ['on', ['setShowKohanim(true)', 'setShowPeople(true)'], true],
    ['off again while it loads', ['setShowKohanim(true)', 'setShowKohanim(false)'], false],
  ];
  for (const [at, calls, stand] of cases) {
    let arrive;
    const asked = new Promise((done) => { arrive = done; });
    let release;
    const gate = new Promise((done) => { release = done; });
    const { browser, page, errors } = await open(chromium, url, '?deterministic=1&autoplay=0&q=low&hour=12', { viewport: { width: 320, height: 200 } }, { [KEYS.showKohanim]: '0', [KEYS.showOtherPeople]: '0' },
      (fresh) => fresh.route(/\/livingAvodah-[^/]*\.js$/, async (route) => {
        arrive();
        await gate;
        await route.continue();
      }));
    try {
      const call = (name) => page.evaluate((one) => {
        const app = window.__TEMPLE_APP__;
        const turn = { settled: false };
        (window.turns ??= []).push(turn);
        turn.promise = new Function('app', `return app.${one}`)(app).then(() => {
          Object.assign(turn, { settled: true, men: app.debugProfileScene().scene.getObjectByName('Ambient living Avodah').children.length });
        });
      }, name);
      await call(calls[0]);
      await Promise.race([asked, page.waitForTimeout(60_000).then(() => assert.fail(`${at}: nobody asked for the module`))]);
      await call(calls[1]);
      await page.waitForTimeout(1_500); // Everything else has come by now.
      const read = () => page.evaluate(() => window.turns.map(({ settled, men }) => ({ settled, men })));
      assert.deepEqual((await read()).filter(({ settled }) => settled), [], `${at}: every call must wait for the module`);
      release();
      await page.evaluate(() => Promise.all(window.turns.map(({ promise }) => promise)));
      const turns = await read();
      const seen = await look(page);
      if (stand) {
        for (const [i, { men }] of turns.entries()) assert.ok(men > 0, `${calls[i]}: the men must stand in the scene in the moment in which the promise settles`);
        assert.deepEqual([seen.kohanim, seen.ambient], [true, true], `${at}: and be in view`);
      } else {
        assert.deepEqual([turns.at(-1).men, seen.kohanim, seen.ambient, seen.anyKohen], [0, false, false, false], `${at}: nobody may come after all`);
      }
      assert.deepEqual(errors, [], 'errors on the page');
    } finally {
      release();
      await browser.close();
    }
  }
  say('loading', 'with a late module setShowPeople(true) and setShowKohanim(true) settle when the men are there, and nobody comes if it was switched off meanwhile');
}

// ------------------------------------------------------------------ scene
/**
 * Whether each group is in view: it and all that holds it are visible, and it has something to draw. Null if it does not exist.
 * It reads the scene and draws nothing, so what the camera happens to miss does not count as hidden, and it takes no time.
 */
const look = (page) => page.evaluate((groups) => {
  const app = window.__TEMPLE_APP__;
  const { scene } = app.debugProfileScene();
  const inView = ([name, parts]) => {
    const node = scene.getObjectByName(name);
    if (!node) return null;
    for (let up = node; up; up = up.parent) if (!up.visible) return false;
    let drawn = 0;
    node.traverseVisible((part) => { if (part.isMesh && (!parts || new RegExp(parts).test(part.name))) drawn++; });
    return drawn > 0;
  };
  let priests = 0; // Every Kohen in view with a task of his own, whether of the hour or of a guided service.
  scene.traverseVisible((part) => { if (part.name.startsWith('kohen: ')) priests++; });
  const { earlierShown, ambientActors } = app.getAvodahState();
  return { ...Object.fromEntries(Object.entries(groups).map(([key, group]) => [key, inView(group)])), doubles: earlierShown.length > 0, ambientActors, anyKohen: priests > 0 };
}, GROUPS);

async function scene({ chromium, url }) {
  const { browser, page, errors } = await open(chromium, url, '?deterministic=1&autoplay=0&q=medium&hour=12', { viewport: { width: 900, height: 560 } });
  const app = (run) => page.evaluate((body) => new Function('app', `return (async () => { ${body} })()`)(window.__TEMPLE_APP__), run);
  const expectLook = async (wanted, at) => {
    const seen = await look(page);
    for (const [group, inView] of Object.entries(wanted)) assert.equal(seen[group], inView, `${at}: ${group} in view must be ${inView}. Seen: ${JSON.stringify(seen)}`);
  };
  try {
    // Bayis Shlishi, by real clicks in Settings.
    await expectSwitches(page, true, true, 'at the start');
    await expectLook({ kohanim: true, ambient: true, watch: true, learners: true, furniture: true }, 'Shlishi, both on');
    await openSettings(page);
    await page.click(ref('showKohanim'));
    await expectSwitches(page, false, true, 'click');
    await expectLook({ kohanim: false, ambient: false, ambientActors: 0, watch: false, learners: true, furniture: true }, 'Shlishi, Kohanim off');
    await page.click(ref('showOtherPeople'));
    await expectLook({ kohanim: false, ambient: false, watch: false, learners: false, furniture: true }, 'Shlishi, both off');
    await page.click(ref('showKohanim'));
    await app('await app.setShowKohanim(true)');
    await expectLook({ kohanim: true, ambient: true, watch: true, learners: false, furniture: true }, 'Shlishi, others off');
    await page.click(ref('showOtherPeople'));
    await expectLook({ kohanim: true, ambient: true, watch: true, learners: true }, 'Shlishi, both on again');
    await closeSettings(page);
    say('scene', 'Bayis Shlishi: each switch hides its own people, the 24 posts go with the Kohanim, and the benches stay');

    // A guided service brings its own people, and when it ends the hidden ones stay hidden.
    await app('await app.setShowPeople(false)');
    await expectLook({ anyKohen: false }, 'before the service, both off');
    await app('await app.startSequence("tamid", 1)');
    await expectLook({ anyKohen: true, ambient: false, watch: false, learners: false }, 'a guided service with both off');
    await app('app.exitSequence(); await app.setShowPeople(false)');
    await expectLook({ anyKohen: false, kohanim: false, ambient: false, watch: false, learners: false }, 'after the service, both off');
    say('scene', 'a guided service still shows its people when both switches are off');

    // Bayis Sheni, reached with everyone hidden. It draws its own copies of the Kohanim, and the city has pilgrims.
    await app('await app.setEra("bayis_sheni")');
    await expectLook({ kohanim: false, doubles: false, ambient: false, watch: false, learners: false, pilgrims: false, furniture: true, stalls: true }, 'Sheni, both off');
    await app('await app.setShowPeople(true)');
    await expectLook({ doubles: true, ambient: true, watch: true, learners: true, pilgrims: true, stalls: true }, 'Sheni, both on');
    await app('app.setHudMode("hidden")');
    await page.setViewportSize({ width: 1440, height: 900 }); // Full size for the pictures alone.
    const views = async () => {
      const pictures = {};
      for (const [name, view] of Object.entries(VIEWS)) {
        await app(`app.setCamera(${view})`);
        pictures[name] = await sceneNow(page);
      }
      return pictures;
    };
    await app('await app.setShowKohanim(false)');
    await expectLook({ kohanim: false, doubles: false, ambient: false, watch: false, learners: true, pilgrims: true, stalls: true, furniture: true }, 'Sheni, Kohanim off');
    const visitorsOnly = await views();
    await app('await app.setShowKohanim(true); await app.setShowOtherPeople(false)');
    await expectLook({ doubles: true, ambient: true, watch: true, learners: false, pilgrims: false, stalls: true, furniture: true }, 'Sheni, others off');
    const kohanimOnly = await views();
    await saveSheet(page, '05-kohanim-off-visitors-on', Object.values(visitorsOnly));
    await saveSheet(page, '06-kohanim-on-visitors-off', Object.values(kohanimOnly));
    // The far men are merged into one mesh, so what the groups say is not enough: the pictures must differ where people stand.
    const changed = {};
    for (const [name, places] of Object.entries(PLACES)) Object.assign(changed, await differences(page, visitorsOnly[name], kohanimOnly[name], places));
    for (const [place, pixels] of Object.entries(changed)) {
      if (STILL.includes(place)) assert.ok(pixels < 20, `Sheni: nothing may change at the ${place}. Pixels: ${JSON.stringify(changed)}`);
      else assert.ok(pixels > 20, `Sheni: the pictures must differ where people stand, as at the ${place}. Pixels: ${JSON.stringify(changed)}`);
    }
    await page.setViewportSize({ width: 900, height: 560 });
    say('scene', `Bayis Sheni: the copies of the Kohanim, the watch and the pilgrims in the streets follow the switches, and the stalls stay. Pixels that changed: ${JSON.stringify(changed)}`);

    // Bayis Rishon with the others off, then on: one more stream of pilgrims comes with that era.
    await app('await app.setEra("bayis_rishon")');
    await expectLook({ doubles: true, watch: true, pilgrims: false }, 'Rishon, others off');
    assert.notEqual((await look(page)).ridge, true, 'Rishon: the stream on the ridge must stay hidden');
    await app('await app.setShowOtherPeople(true)');
    await expectLook({ doubles: true, watch: true, pilgrims: true }, 'Rishon, both on');
    await app('await app.setShowOtherPeople(false); await app.setEra("bayis_sheni")');
    await expectLook({ doubles: true, watch: true, learners: false, pilgrims: false, stalls: true }, 'back in Sheni, others off');
    await app('await app.setShowKohanim(false); await app.setEra("bayis_shlishi")');
    await expectLook({ kohanim: false, ambient: false, watch: false, learners: false }, 'back in Shlishi, both off');
    await app('await app.setShowPeople(true)');
    await expectLook({ kohanim: true, ambient: true, watch: true, learners: true }, 'back in Shlishi, both on');
    say('scene', 'no change of era brings back anyone who is switched off');
    assert.deepEqual(errors, [], 'errors on the page');
  } finally {
    await browser.close();
  }
}

// ------------------------------------------------------------------ distant
/**
 * The triangles of the far men in Bayis Sheni at low quality, in the plainest version and in the one before it. Before there were
 * switches the plainest had 4,032 at 06:30, and the one before it 17,251. The lens is long, because men who are only a few pixels
 * high are not drawn at all.
 */
const FAR = { '[160, 110, 220], [-5, 8, 8], 9': { 6.5: 5_000, 12: 1_700, 21.5: 1_200 }, '[90, 60, 120], [-5, 8, 8], 9': { 6.5: 17_251, 12: 6_500, 21.5: 4_500 } };
async function distant({ chromium, url }) {
  const { browser, page, errors } = await open(chromium, url, '?deterministic=1&autoplay=0&q=low&era=bayis_sheni&hour=6.5', { viewport: { width: 640, height: 400 } });
  /**
   * What the renderer gets of the far men for the picture, and how well it agrees with the men who are there. Everyone keeps within
   * 1.5 m of his own place. A mesh that is visible can still be off the layer of the camera, and then none of it is drawn.
   */
  const batch = () => page.evaluate(() => {
    const app = window.__TEMPLE_APP__;
    const { scene, camera, renderer } = app.debugProfileScene();
    const names = new Set(app.getAvodahState().earlierShown);
    const meshes = [];
    const men = [];
    let triangles = 0;
    const origDirect = renderer.renderBufferDirect.bind(renderer);
    renderer.renderBufferDirect = function (cam, scn, geometry, material, object, group) {
      const before = renderer.info.render.triangles;
      const res = origDirect(cam, scn, geometry, material, object, group);
      if (cam === camera && object?.name === 'distant-era-figures-batch' && object.isMesh && object.layers.test(cam.layers)) {
        const delta = renderer.info.render.triangles - before;
        if (delta > 0) {
          triangles += delta;
          meshes.push(object);
        }
      }
      return res;
    };
    try {
      app.renderFrame();
    } finally {
      renderer.renderBufferDirect = origDirect;
    }
    scene.traverseVisible((part) => {
      if (part.userData.activity !== undefined && names.has(`${part.name}:${part.userData.activity}`)) men.push({ x: part.matrixWorld.elements[12], z: part.matrixWorld.elements[14], drawn: 0 });
    });
    let ghosts = 0;
    for (const mesh of meshes) {
      const at = mesh.geometry.getAttribute('position');
      const point = mesh.position.clone();
      for (let i = 0; i < at.count; i++) {
        point.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld);
        let nearest = null;
        let least = 1.5;
        for (const man of men) {
          const away = Math.hypot(point.x - man.x, point.z - man.z);
          if (away < least) [nearest, least] = [man, away];
        }
        if (nearest) nearest.drawn++;
        else ghosts++;
      }
    }
    return { triangles, ghosts, times: meshes.length, men: men.length, undrawn: men.filter(({ drawn }) => !drawn).length };
  });
  const app = (run) => page.evaluate((body) => new Function('app', `return (async () => { ${body} })()`)(window.__TEMPLE_APP__), run);
  try {
    const counts = [];
    for (const hour of [6.5, 12, 21.5]) for (const [view, most] of Object.entries(FAR)) {
      const at = `${hour} from ${view.slice(0, 14)}`;
      await app(`app.setSolarHour(${hour}); app.setCamera(${view})`);
      const on = await batch();
      counts.push(`${hour}: ${on.triangles} for ${on.men} men`);
      assert.equal(on.times, 1, `${at}: the renderer must get one version of the far men, and once`);
      assert.ok(on.triangles > 0 && on.triangles <= most[hour], `${at}: ${on.triangles} triangles, and no more than ${most[hour]} are allowed`);
      assert.equal(on.ghosts, 0, `${at}: a body is drawn where no man of this hour stands`);
      assert.ok(on.men > 8 && on.undrawn <= 2, `${at}: the men who are there are drawn: ${JSON.stringify(on)}`);
      await app('await app.setShowOtherPeople(false)');
      assert.deepEqual(await batch(), on, `${at}: the Kohanim stay when the others go`);
      await app('await app.setShowKohanim(false)');
      assert.deepEqual(await batch(), { triangles: 0, ghosts: 0, times: 0, men: 0, undrawn: 0 }, `${at}: nobody is drawn when the Kohanim are off`);
      await app('await app.setShowPeople(true)');
      assert.deepEqual(await batch(), on, `${at}: they come back as they were`);
    }
    // Negative control: zeroing drawRange (or starting past index end) must report 0 submitted triangles.
    const negControl = await page.evaluate(() => {
      const app = window.__TEMPLE_APP__;
      const { scene, camera, renderer } = app.debugProfileScene();
      const targets = [];
      scene.traverse((part) => { if (part.name === 'distant-era-figures-batch' && part.isMesh) targets.push([part, { ...part.geometry.drawRange }]); });
      const measure = () => {
        let tris = 0;
        const orig = renderer.renderBufferDirect.bind(renderer);
        renderer.renderBufferDirect = function (cam, scn, geo, mat, obj, grp) {
          const b = renderer.info.render.triangles;
          const r = orig(cam, scn, geo, mat, obj, grp);
          if (cam === camera && obj?.name === 'distant-era-figures-batch' && obj.isMesh && obj.layers.test(cam.layers)) {
            tris += renderer.info.render.triangles - b;
          }
          return r;
        };
        try { app.renderFrame(); } finally { renderer.renderBufferDirect = orig; }
        return tris;
      };
      try {
        for (const [m] of targets) m.geometry.setDrawRange(0, 0);
        const zeroRange = measure();
        for (const [m] of targets) m.geometry.setDrawRange((m.geometry.index?.count ?? 0) + 3, 999);
        const pastEnd = measure();
        return { zeroRange, pastEnd };
      } finally {
        for (const [m, dr] of targets) m.geometry.setDrawRange(dr.start, dr.count);
      }
    });
    assert.deepEqual(negControl, { zeroRange: 0, pastEnd: 0 }, `zero-drawRange negative control failed: ${JSON.stringify(negControl)}`);
    say('distant', `the far men have few triangles at low quality, and none of them is a ghost (zero-drawRange negative control verified). ${counts.join('; ')}`);
    assert.deepEqual(errors, [], 'errors on the page');
  } finally {
    await browser.close();
  }
}

// ------------------------------------------------------------------ high
async function high({ chromium, url }) {
  // Not `deterministic`, which draws every shadow anew in each frame. And no visitors: anyone who walks by has the near map drawn again.
  const { browser, page, errors } = await open(chromium, url, '?autoplay=0&live=0&q=high&hour=12&era=bayis_sheni', { viewport: { width: 480, height: 300 } }, { [KEYS.showOtherPeople]: '0' });
  const after = (run) => page.evaluate(async (body) => {
    await new Function('app', `return ${body}`)(window.__TEMPLE_APP__);
    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
  }, run);
  try {
    await after('app.setCamera([6, 20, 30], [-5, 8, 16], 40)');
    await after('app.setShowKohanim(false)');
    const nobody = await sceneNow(page);
    await after('app.setShowKohanim(true)');
    const changed = await differences(page, nobody, await sceneNow(page), { 'shadows on the Kevesh': [[618, 474, 21, 30], [618, 294, 24, 33], [864, 228, 15, 21]] });
    assert.ok(changed['shadows on the Kevesh'] > 300, `the men must throw a shadow as soon as they are back. Pixels: ${JSON.stringify(changed)}`);
    say('high', `the men who come back have their shadows while the camera stands still. Pixels that changed: ${JSON.stringify(changed)}`);
    assert.deepEqual(errors, [], 'errors on the page');
  } finally {
    await browser.close();
  }
}

// ------------------------------------------------------------------ ultra_low
async function ultraLow({ chromium, url }) {
  // Not `deterministic`: a visitor opens the page this way, and the Kohanim then load after the first picture.
  const { browser, page, errors } = await open(chromium, url, '?autoplay=0&live=0&q=ultra_low', { viewport: { width: 640, height: 400 } }, { [KEYS.showKohanim]: '1' });
  try {
    await expectSwitches(page, true, false, 'ultra_low with the Kohanim chosen');
    await page.evaluate(() => window.__TEMPLE_APP__.setShowKohanim(true));
    let seen = await look(page);
    assert.deepEqual([seen.kohanim, seen.watch, seen.furniture], [true, true, true], 'ultra_low must show the Kohanim whom the viewer chose, and the furniture with them');
    assert.notEqual(seen.learners, true, 'ultra_low leaves the others out until someone asks');
    await page.evaluate(() => window.__TEMPLE_APP__.setShowKohanim(false));
    seen = await look(page);
    assert.deepEqual([seen.kohanim, seen.watch, seen.furniture], [false, false, false], 'with everyone hidden, ultra_low draws no furniture either, as in a fresh start');
    await page.evaluate(() => window.__TEMPLE_APP__.setQuality('low'));
    await expectSwitches(page, false, true, 'after leaving ultra_low');
    seen = await look(page);
    assert.deepEqual([seen.kohanim, seen.watch], [false, false], 'leaving ultra_low must not bring back whom the viewer switched off');
    assert.equal(await page.evaluate((key) => localStorage.getItem(key), KEYS.showOtherPeople), null, 'what comes on by itself is not stored as a choice');
    await page.evaluate(() => window.__TEMPLE_APP__.setShowPeople(false));
    assert.equal((await look(page)).furniture, true, 'at low the furniture stays with everyone hidden');
    await page.evaluate(() => window.__TEMPLE_APP__.setQuality('ultra_low'));
    assert.equal((await look(page)).furniture, false, 'and it goes with the change to ultra_low');
    say('ultra_low', 'a choice comes before the quality, and leaving ultra_low brings back only those without one');
    assert.deepEqual(errors, [], 'errors on the page');
  } finally {
    await browser.close();
  }
}

/** Four places in Bayis Sheni: the Azarah over its south wall, the gate of Nikanor, the watch at the east gate beside a court of 23, and the stalls of the street. */
const VIEWS = {
  azarah: '[30, 44, 52], [4, 6, 8], 50', nikanor: '[9, 8.6, 2], [13, 7.2, -1], 50', watch: '[125, 2.6, 12], [114, 1, -9], 55', street: '[-142, -88, 738], [-152, -96, 752], 50',
};
/** Where people stand in those views, with the bodies and the shadows of three men apart, and places where nobody stands. */
const PLACES = {
  azarah: {
    'men on the Kevesh': [[560, 366, 8, 20], [490, 390, 9, 20], [493, 443, 8, 20]],
    'their shadows': [[569, 378, 7, 11], [501, 401, 8, 12], [502, 453, 9, 13]],
    'men at the rings': [[775, 205, 65, 60]],
    'visitors in the Ezras Nashim': [[1150, 530, 80, 60]],
    'bare floor': [[1100, 600, 60, 60]],
  },
  nikanor: { 'Kohanim in the gate': [[400, 300, 90, 340]] },
  watch: { 'guard of the east gate': [[985, 500, 65, 190]], 'court of 23': [[345, 405, 200, 65]] },
  street: { 'seller at his stall': [[980, 600, 60, 110]], 'awning of a stall': [[1060, 540, 80, 40]] },
};
const STILL = ['bare floor', 'awning of a stall'];

const PARTS = { words, people, watch, legacy, desktop, mobile, compare, loading, scene, distant, high, ultra_low: ultraLow };
const wanted = Object.keys(PARTS).filter((name) => !only || only.includes(name));
if (!wanted.length) throw new Error(`--only takes ${Object.keys(PARTS).join(', ')}`);
const started = Date.now();
const failed = [];
await withServer(async (site) => {
  // Each part has a browser of its own. All at once would slow every one of them down.
  const queue = [...wanted].sort((a, b) => Number(b === 'scene') - Number(a === 'scene'));
  await Promise.all(Array.from({ length: 3 }, async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      try {
        const from = Date.now();
        await PARTS[name](site);
        console.log(`  DONE  ${name} in ${Math.round((Date.now() - from) / 1000)} s`);
      } catch (error) {
        failed.push(name);
        console.error(`  FAIL  ${name}: ${error.stack ?? error}`);
      }
    }
  }));
});
console.log(`${failed.length ? `FAILED: ${failed.join(', ')}` : 'ALL PASS'} in ${Math.round((Date.now() - started) / 1000)} s. Pictures: ${shots}`);
process.exitCode = failed.length ? 1 : 0;
