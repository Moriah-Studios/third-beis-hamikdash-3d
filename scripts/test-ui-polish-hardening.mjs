/**
 * The era transition screen in one language and with safe keyboard focus, bug reports in the words of the page, screenshots
 * that are never black, the admin's broken-image notice, and account deletion that also clears private feedback.
 *
 * It runs the real modules. Code that lives inside `boot()` or the HUD's `bind()` can't be imported, so `evalSlice` cuts that
 * code out of its file and runs it with stand-ins.
 *
 * Run: node scripts/test-ui-polish-hardening.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { createMiniDom, MiniElement, MiniEvent } from './lib/miniDom.mjs';
import { withGlobals } from './test-native-app.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const LANGS = ['en', 'he', 'yi', 'fr', 'ru', 'es'];
const LATIN = /\p{Script=Latin}/u;
const BROKEN = /\[object |undefined|NaN|null|\{\d\}/;

// Members of the DOM that the small stand-in does not have.
Object.assign(MiniElement.prototype, {
  appendChild(node) { this.append(node); return node; },
  blur() { if (this.ownerDocument.activeElement === this) this.ownerDocument.activeElement = this.ownerDocument.body; },
});
for (const [name, get] of [['childElementCount', function count() { return this.children.length; }], ['offsetWidth', () => 560]]) {
  Object.defineProperty(MiniElement.prototype, name, { configurable: true, get });
}

/** Runs the code from `from` up to `to` in `file`, with `names` in scope. `body` makes a function body of it that returns a value. */
function evalSlice(file, from, to, names, body, self) {
  const src = read(file);
  const start = src.indexOf(from);
  const end = src.indexOf(to, start + from.length);
  assert.ok(start >= 0 && end > start, `${file} no longer has the code from "${from}" to "${to}"`);
  assert.equal(src.indexOf(from, start + 1), -1, `"${from}" must name one place in ${file}`);
  const js = stripTypeScriptTypes(`function run() {\n${body(src.slice(start, end))}\n}`, { mode: 'strip' });
  return new Function(...Object.keys(names), `${js}\nreturn run.call(this);`).apply(self, Object.values(names));
}

const vite = await createServer({
  configFile: false, root: ROOT, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
});

// ---- 1 & 2. Era transition screen ----

/** The page while an era changes: `#ui` with the HUD of `lang`, its era menu and its drawer. */
function eraPage(dom) {
  const { document } = dom;
  const make = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    node.append(...children);
    return node;
  };
  const ui = make('div', { id: 'ui' });
  const status = make('p', { id: 'era-status' });
  const hud = make('div', { class: 'hud' });
  /** As `TempleHUD.draw`: every child is a new node. */
  const draw = () => hud.replaceChildren(
    make('header', { class: 'hud-top' },
      make('button', { class: 'hud-brand-trigger', 'data-ref': 'eraTrigger' }),
      make('div', { 'data-ref': 'eraMenu' }, make('button', { 'data-era-pick': 'shiloh', role: 'menuitemradio' }))),
    make('nav', { class: 'hud-rail' }, make('button', { 'data-ref': 'tourButton' })),
    make('aside', { class: 'hud-drawer', 'data-ref': 'drawer', inert: '' }, make('button', { 'data-era': 'shiloh' })),
  );
  draw();
  ui.append(status, hud);
  document.body.append(ui);
  return { ui, status, hud, draw, trigger: () => hud.querySelector('.hud-brand-trigger') };
}

async function checkVeil() {
  const { createEraTransitionVeil, readyVeilLang, ERA_TRANSITION_LOCALES, ERA_VEIL_FADE_OUT_MS, ERA_VEIL_MIN_VISIBLE_MS } = await vite.ssrLoadModule('/src/ui/eraTransitionVeil.ts');
  const { TEMPLE_ERA_MAP } = await vite.ssrLoadModule('/src/data/eras.ts');
  const i18n = await vite.ssrLoadModule('/src/data/i18n.ts');
  const dom = createMiniDom();
  const { document } = dom;
  await withGlobals(dom.globals, async () => {
    const page = eraPage(dom);
    const veil = createEraTransitionVeil({ container: page.ui, statusEl: page.status, eraMap: TEMPLE_ERA_MAP });
    const shown = () => {
      const root = document.querySelector('#era-veil');
      return { root, stage: root.querySelector('.era-veil-stage').textContent, title: root.querySelector('.era-veil-title').textContent };
    };
    const settle = () => { veil.hide(); dom.advance(ERA_VEIL_MIN_VISIBLE_MS + ERA_VEIL_FADE_OUT_MS + 10); assert.equal(veil.isVisible(), false); };

    // M5. The words of `main.ts` for which language is the last complete one.
    const languages = evalSlice('src/main.ts', 'let lang: Lang = resolveInitialLang();', '/** The name of the Beis HaMikdash in view. */',
      { resolveInitialLang: () => 'he', isLocalePackLoaded: i18n.isLocalePackLoaded, baseLang: i18n.baseLang },
      (code) => `${code}\nreturn { switchLang, now: () => ({ lang, fallbackLang: lastLoadedLang }) };`);
    assert.equal(i18n.isLocalePackLoaded('ru'), false, 'This check needs a Russian pack that has not loaded');
    languages.switchLang('ru');
    languages.switchLang('fr');
    languages.switchLang('ru');
    assert.deepEqual(languages.now(), { lang: 'ru', fallbackLang: 'he' }, 'Packs that never arrived must not become the fallback');

    const show = (more = {}) => veil.show({ fromEra: 'mishkan', toEra: 'shiloh', ...languages.now(), ...more });
    show();
    assert.equal(shown().root.lang, 'he');
    assert.equal(shown().stage, ERA_TRANSITION_LOCALES.he.stages.loading);
    assert.doesNotMatch(page.status.textContent, LATIN);
    assert.ok(page.status.textContent.startsWith(ERA_TRANSITION_LOCALES.he.srPrefix));
    settle();

    show({ fallbackLang: 'en' });
    const english = page.status.textContent;
    assert.match(english, /^Transitioning to .*Shiloh/);
    assert.doesNotMatch(english, /\p{Script=Cyrillic}/u, 'No Russian prefix on an English name');
    veil.setLanguage('ru');
    assert.equal(page.status.textContent, english, 'Without the pack nothing changes, not even in part');
    assert.equal(shown().root.lang, 'en');
    await i18n.ensureLocalePack('ru');
    veil.setLanguage('ru');
    assert.equal(shown().root.lang, 'ru');
    assert.equal(shown().stage, ERA_TRANSITION_LOCALES.ru.stages.loading);
    for (const text of [page.status.textContent, shown().title]) {
      assert.match(text, /\p{Script=Cyrillic}/u);
      assert.doesNotMatch(text, LATIN);
    }
    settle();

    // A delayed veil opens in the new language if the pack arrived during the delay.
    assert.equal(i18n.isLocalePackLoaded('es'), false);
    show({ lang: 'es', fallbackLang: 'en', immediate: false, delayMs: 140 });
    await i18n.ensureLocalePack('es');
    dom.advance(140);
    assert.equal(shown().root.lang, 'es');
    settle();
    assert.equal(readyVeilLang('yi', 'fr'), 'he', 'With no complete language the built-in one takes over');
    assert.equal(readyVeilLang('fr', 'yi'), 'en');

    // M6. The HUD's own handler for a choice from the era menu.
    const pick = (detail) => {
      page.draw();
      const calls = [];
      const hud = {
        element: page.hud,
        actions: { state: { era: 'mishkan' }, setEra(era) { calls.push(era); veil.show({ fromEra: 'mishkan', toEra: era, lang: 'en' }); }, refresh() {} },
        setEraMenu(open) { if (!open) document.activeElement.blur(); },
        ref: (name) => page.hud.querySelector(`[data-ref="${name}"]`),
      };
      evalSlice('src/ui/hud.ts', "    for (const item of this.element.querySelectorAll<HTMLElement>('[data-era-pick]')) {\n      item.addEventListener('click'",
        "    click(this.ref('walkMenu')", { signal: undefined }, (code) => code, hud);
      const item = page.hud.querySelector('[data-era-pick]');
      document.byKeyboard = detail === 0;
      if (detail === 0) item.focus();
      item.dispatchEvent(new MiniEvent('click', { detail, bubbles: true }));
      assert.deepEqual(calls, ['shiloh']);
      assert.ok(page.hud.querySelector('.hud-top').inert && veil.isVisible());
      assert.equal(document.activeElement, document.body, 'Nothing under the veil keeps the focus');
    };
    pick(0);
    settle();
    assert.equal(document.activeElement, page.trigger(), 'The keyboard returns to the button that opened the menu');
    document.activeElement.blur();
    pick(1);
    settle();
    assert.equal(document.activeElement, document.body, 'After a mouse click the keys stay with the scene');

    // The HUD draws itself anew in the middle of a transition.
    pick(0);
    const old = page.trigger();
    page.draw();
    assert.equal(page.hud.querySelector('.hud-top').inert, false);
    veil.refreshObscured();
    for (const node of page.hud.children) assert.equal(node.inert, true, `${node.className} must be covered again`);
    page.trigger().focus();
    assert.equal(document.activeElement, document.body);
    settle();
    assert.notEqual(page.trigger(), old);
    assert.equal(document.activeElement, page.trigger(), 'The new button takes the focus of the old one');
    assert.deepEqual(page.hud.children.map((node) => node.inert), [false, false, true], 'The closed drawer stays inert');
    veil.refreshObscured();
    assert.equal(page.hud.querySelector('.hud-top').inert, false, 'Without a veil there is nothing to cover');

    // On a phone the drawer closes behind the choice. It must not come back into the tab order, and its button is out of reach.
    for (const [byKeyboard, expected] of [[true, () => page.trigger()], [false, () => document.body]]) {
      page.draw();
      const drawer = page.hud.querySelector('.hud-drawer');
      page.hud.classList.add('has-drawer');
      drawer.inert = false;
      document.byKeyboard = byKeyboard;
      drawer.querySelector('button').focus();
      show({ lang: 'en' });
      page.hud.classList.remove('has-drawer');
      settle();
      assert.equal(drawer.inert, true, 'A drawer that closed under the veil stays inert');
      assert.equal(document.activeElement, expected());
    }
    veil.dispose();
    assert.equal(dom.timers.size, 0);
  });
  console.log('  PASS  era veil: one complete language at a time, keyboard opener restored, HUD rebuild covered, closed drawer stays inert');
}

async function checkShortcuts() {
  const { TempleHUD } = await vite.ssrLoadModule('/src/ui/hud.ts');
  const dom = createMiniDom();
  await withGlobals(dom.globals, () => {
    const calls = [];
    const note = (name) => () => { calls.push(name); };
    const state = { eraVeiled: false, sequence: null, studyModalOpen: false, sanctuaryCutaway: false };
    const hud = Object.assign(Object.create(TempleHUD.prototype), {
      element: dom.document.createElement('div'), lang: 'en', currentMode: 'full', drawerOpen: false, drawers: null,
      film: { mode: 'cinematic', walking: false, time: 0, toggle: note('play'), seek: note('seek'), setMode: note('mode'), setWalking: note('walk') },
      actions: { state, refresh() {}, openSearch: note('search'), dismissTopOverlay() { calls.push('dismiss'); return true; } },
    });
    for (const name of ['toggleTab', 'openShortcuts', 'cycle', 'sound', 'toggleWalk', 'setDrawer', 'setMore']) hud[name] = note(name);
    const KEYS = {
      KeyL: 'l', KeyS: 's', KeyI: 'i', KeyV: 'v', KeyE: 'e', KeyM: 'm', KeyH: 'h', KeyC: 'c', KeyF: 'f', Slash: '?', Space: ' ', Escape: 'Escape', ArrowRight: 'ArrowRight',
    };
    const press = (code, key, more = {}) => {
      calls.length = 0;
      const event = new MiniEvent('keydown', { code, key, cancelable: true, shiftKey: key === '?', ...more });
      event.target = dom.document.body;
      hud.onKey(event);
      return calls.join();
    };
    state.eraVeiled = true;
    for (const [code, key] of Object.entries(KEYS)) assert.equal(press(code, key), '', `${key} must do nothing under the era veil`);
    assert.equal(press('KeyK', 'k', { ctrlKey: true }), '');
    assert.equal(press('Slash', '/'), '');
    state.eraVeiled = false;
    assert.deepEqual(['KeyL', 'KeyS', 'KeyM', 'Slash', 'Escape'].map((code) => press(code, KEYS[code])), ['toggleTab', 'toggleTab', 'sound', 'openShortcuts', 'dismiss']);
    assert.equal(press('KeyK', 'k', { ctrlKey: true }), 'search');
    // The Unreal HUD has no veil and does not give the field.
    delete state.eraVeiled;
    assert.equal(press('KeyL', 'l'), 'toggleTab');
  });
  assert.match(read('src/main.ts'), /get eraVeiled\(\) \{ return eraVeil\?\.isVisible\(\) \?\? false; \}/, 'main.ts must tell the HUD about the veil');
  console.log('  PASS  shortcuts: no key opens anything under the era veil, and all of them work after it');
}

// ---- 3 & 4. Bug reports ----

/** The real `feedbackDiagnostics` of `main.ts` over a scene that is made up here. */
function diagnosticsOf(mods, { moment, guide = null, following = false, active = 'explore', busy = false, zoneIds = [0, 0] }) {
  const { getKedushahZone, worldMetersToTempleAmos } = mods;
  const vec = (x, y, z) => ({ x, y, z, toArray: () => [x, y, z] });
  const spots = [vec(96, 12, 40), vec(-30, 6, -2)];
  const closed = { active: false };
  const names = {
    film: { view: { position: spots[zoneIds[0]], target: spots[zoneIds[1]] }, mode: active === 'film' ? 'cinematic' : 'explore', walking: active === 'walk', solarHour: 15.76, lighting: busy ? 'tamid_afternoon' : 'auto' },
    temples: { scale: { x: 1 } }, worldMetersToTempleAmos, getKedushahZone, era: 'bayis_shlishi', shittah: { amahStandard: 'chazon_ish' },
    engine: { camera: { fov: 47.36 } }, vr: { isPresenting: active === 'vr' },
    keilimUi: { active: active === 'studio' }, keilimStage: { currentId: 'menorah' },
    studioCatalog: [{ id: 'menorah', shortTitle: { en: 'Menorah', he: 'מנורה' } }],
    storyTheater: active === 'story' ? { active: true, getVrView: () => ({ id: 'akeidah', storyTitle: 'עקידת יצחק', sceneCountLabel: '2/7', sceneTitle: 'Untranslated' }) } : closed,
    playthroughCtrl: active === 'playthrough' ? { active: true, currentMode: 'overhead', getVrView: () => ({ id: 'bikkurim', title: 'ביכורים', stepLabel: '1/5', stationName: '' }) } : closed,
    guidedTour: active === 'tour' ? { active: true, getVrView: () => ({ id: 'classic', tourTitle: 'סיור', stopTitle: 'המזבח' }) } : closed,
    cutawayOn: busy, classroom: { enabled: busy }, kedushahOn: busy, scaleRefOn: busy, existingPlatformOn: busy, matmoniyosOn: busy, rishonBroadWall: busy,
    compareBar: { isOpen: () => busy }, showKohanim: !busy, showOtherPeople: !busy, immersiveUi: !busy, realismMode: busy ? 'realistic' : 'classroom', today: busy ? 'overlay' : 'off', todayOpacity: 0.45,
    moment, following, liveHourOn: busy, sequence: guide && { id: guide.id, stage: 1 }, guideIn: () => guide,
    actions: { state: { isNight: busy, visualContext: busy ? { subterranean: true, certainty: true, sightlines: true, eraGhost: true, findPins: true, horizonCompass: true, stratigraphy: true, stationsJourney: true } : undefined } },
    encodeShittah: () => 'amahStandard:chazon_ish', getPublicPageUrl: () => 'https://mikdash.app/',
  };
  return evalSlice('src/main.ts', '  const feedbackDiagnostics = ', '  /** The measuring ruler loads on first use. */', names, (code) => `${code}\nreturn feedbackDiagnostics();`);
}

async function checkReports() {
  const i18n = await vite.ssrLoadModule('/src/data/i18n.ts');
  for (const lang of LANGS) await i18n.ensureLocalePack(lang);
  const { FeedbackModal, describeLive, describeScene, feedbackWord } = await vite.ssrLoadModule('/src/ui/feedbackModal.ts');
  const { t } = await vite.ssrLoadModule('/src/ui/words.ts');
  const { getLiveMikdashMoment } = await vite.ssrLoadModule('/src/data/liveSchedule.ts');
  const { getKedushahZone } = await vite.ssrLoadModule('/src/ui/minimap.ts');
  const { worldMetersToTempleAmos } = await vite.ssrLoadModule('/src/data/units.ts');
  const { getSequenceForEra } = await vite.ssrLoadModule('/src/data/sequences.ts');
  const { getEventForEra } = await vite.ssrLoadModule('/src/data/events.ts');
  for (const lang of LANGS) await Promise.all([i18n.ensureLocaleAvodah(lang), i18n.ensureLocaleEvents(lang)]);
  const mods = { getKedushahZone, worldMetersToTempleAmos };

  // A weekday morning, a night, Shabbos, Yom Kippur, Sukkos and a fast.
  const dates = ['2026-12-24T07:00:00Z', '2026-12-24T22:00:00Z', '2026-12-26T09:00:00Z', '2026-09-21T09:00:00Z', '2026-09-27T09:00:00Z', '2026-07-23T09:00:00Z'];
  const moments = dates.map((date) => getLiveMikdashMoment(new Date(date)));
  assert.equal(typeof moments[0].hebrewDate, 'object', 'The date of the calendar is an object, so it may not go into text as it is');
  for (const moment of moments) {
    for (const lang of LANGS) {
      const lines = [true, false].map((following) => describeLive({ moment, following }, lang));
      assert.notEqual(lines[0], lines[1]);
      for (const line of lines) {
        assert.ok(line.includes(moment.hebrewDate.formatted[lang]), line);
        assert.doesNotMatch(line, BROKEN);
        if (i18n.isRtlLang(lang)) assert.doesNotMatch(line, LATIN);
      }
    }
  }
  assert.match(describeLive({ moment: moments[0], following: true }, 'en'), /^Live: \d+ Teves 5787 · .+ \(scene follows it\)$/);

  const FIELDS = ['location', 'cameraAmos', 'cameraMeters', 'navigationMode', 'activeActivity', 'sequenceSummary', 'lighting', 'amahStandard', 'overlays'];
  // The name of what is open comes in the language of the page as well, for a daily rite and for a festival.
  const guides = [getSequenceForEra('tamid', 'bayis_shlishi'), getEventForEra('pesach', 'bayis_shlishi')];
  for (const guide of guides) {
    const lines = LANGS.map((lang) => describeScene(diagnosticsOf(mods, { moment: null, guide }).scene, lang).sequenceSummary);
    assert.equal(new Set(lines).size, LANGS.length, lines.join('\n'));
    LANGS.forEach((lang, i) => {
      assert.ok(lines[i].endsWith(` · ${t(lang, 'stageOf', 2, guide.stages.length)}`), lines[i]);
      if (lang !== 'en') assert.ok(!lines[i].includes(guide.en.title), lines[i]);
    });
  }
  assert.equal(describeScene(diagnosticsOf(mods, { moment: null }).scene, 'en').sequenceSummary, '');

  const dom = createMiniDom();
  dom.window.cancelAnimationFrame = () => {};
  await withGlobals(dom.globals, () => {
    let context;
    const modal = new FeedbackModal(() => context);
    const preview = dom.document.createElement('p');
    Object.assign(modal, { opened: true, render() {}, node: () => preview, field: () => ({ value: '' }) });
    modal.values = { ...modal.values, title: 'כותרת' };
    for (const active of ['vr', 'studio', 'story', 'playthrough', 'tour', 'film', 'walk', 'explore']) {
      for (const busy of [false, true]) {
        for (const lang of LANGS) {
          const trace = `${lang} ${active}${busy ? ' busy' : ''}`;
          const rtl = i18n.isRtlLang(lang);
          const diag = diagnosticsOf(mods, { moment: moments[0], guide: guides[Number(busy)], following: busy, active, busy, zoneIds: busy ? [0, 1] : [0, 0] });
          const scene = describeScene(diag.scene, lang);
          assert.deepEqual(Object.keys(scene).sort(), [...FIELDS].sort());
          for (const field of FIELDS) {
            if (field !== 'overlays' || busy) assert.ok(scene[field].trim(), `${trace} ${field}`);
            assert.doesNotMatch(scene[field], BROKEN, `${trace} ${field}`);
            if (rtl) assert.doesNotMatch(scene[field], LATIN, `${trace} ${field}: ${scene[field]}`);
          }
          assert.ok(scene.lighting.startsWith('15:45'), scene.lighting);

          // The same words reach the preview, the copied report and the sent report.
          context = {
            lang, shareUrl: 'https://mikdash.app/?at=1,2,3', era: i18n.baseLang(lang) === 'he' ? 'בית המקדש השלישי' : 'Third', quality: t(lang, 'high'),
            shittahSummary: '', sequenceSummary: '', renderer: 'WebGL2', ...diag,
          };
          modal.lang = lang;
          modal.rendered = false;
          modal.setLanguage(lang);
          modal.syncPreview();
          const body = modal.body();
          const sent = modal.payload().context;
          for (const field of FIELDS) if (scene[field]) assert.ok(scene[field].startsWith(sent[field].replace(/…$/, '')), `${trace} ${field}: ${sent[field]}`);
          assert.equal('scene' in sent, false, 'The endpoint takes text');
          for (const text of [body, preview.innerHTML, JSON.stringify(sent)]) assert.doesNotMatch(text, /\[object |undefined|NaN/, trace);
          for (const field of ['location', 'navigationMode', 'activeActivity', 'lighting', 'cameraAmos']) assert.ok(body.includes(scene[field].slice(0, 60)), `${trace} ${field}`);
          if (rtl) {
            // Links, code and the `dir="ltr"` chips hold data that has no translation. All the rest is Hebrew or Yiddish.
            const words = body.replace(/`[^`]*`/g, '').replace(/https?:\S+/g, '');
            assert.doesNotMatch(words, LATIN, `${trace}\n${words}`);
            const chips = preview.innerHTML.replace(/<span dir="ltr">[^<]*<\/span>/g, '').replace(/<[^>]+>/g, '');
            assert.doesNotMatch(chips, LATIN, `${trace}\n${chips}`);
          } else {
            assert.ok(scene.navigationMode.trim() && sent.amahStandard.includes('57'), trace);
          }
        }
      }
    }
    // Text from the Unreal HUD still works: an id of the amah, and no scene.
    context = { lang: 'he', shareUrl: '', era: 'x', quality: '', shittahSummary: '', sequenceSummary: '', amahStandard: 'rav_moshe_54' };
    modal.rendered = false;
    modal.setLanguage('he');
    assert.doesNotMatch(modal.payload().context.amahStandard, LATIN);
    modal.dispose();
  });
  console.log(`  PASS  report text: ${moments.length} calendar moments and 8 activities in 6 languages, no [object Object], pure Hebrew and Yiddish`);
  return { FeedbackModal, feedbackWord };
}

async function checkCapture({ FeedbackModal, feedbackWord }) {
  const { isBlankFrame } = await vite.ssrLoadModule('/src/ui/feedbackModal.ts');
  const frame = (paint) => Uint8ClampedArray.from({ length: 64 * 64 * 4 }, (_, i) => paint(Math.floor(i / 4))[i % 4]);
  const FRAMES = {
    lost: frame(() => [0, 0, 0, 255]), cleared: frame(() => [0, 0, 0, 0]), noise: frame((i) => [i % 3, 0, 1, 255]),
    night: frame((i) => (i % 97 ? [3, 4, 9, 255] : [120, 90, 40, 255])), lamp: frame((i) => (i === 2000 ? [40, 30, 10, 255] : [0, 0, 0, 255])),
  };
  assert.deepEqual(Object.fromEntries(Object.entries(FRAMES).map(([name, px]) => [name, isBlankFrame(px)])),
    { lost: true, cleared: true, noise: true, night: false, lamp: false });
  assert.equal(isBlankFrame([]), true, 'No pixels, no picture');

  // The view as `main.ts` gives it.
  const viewOf = (gpu) => {
    const canvas = { width: 1280, height: 720 };
    const names = {
      engine: { render() { gpu.rendered = (gpu.rendered ?? 0) + 1; if (gpu.dies) gpu.lost = true; }, renderer: { domElement: canvas, getContext: () => (gpu.webgpu ? {} : { isContextLost: () => Boolean(gpu.lost) }) } },
    };
    const guard = evalSlice('src/main.ts', '  let gpuLost = false;', '  const actions: HudActions = {', names,
      (code) => `${code}\nreturn { viewLost, report: (lost) => { gpuLost = lost; } };`);
    if (gpu.reported) guard.report(true);
    return evalSlice('src/main.ts', '    captureFeedbackView: () => {', '    startSequence, goLive,', { ...names, viewLost: guard.viewLost },
      (code) => `return {\n${code}\n};`).captureFeedbackView;
  };

  const dom = createMiniDom();
  dom.window.cancelAnimationFrame = () => {};
  await withGlobals({ ...dom.globals, FileReader: class { readAsDataURL() { this.result = 'data:image/jpeg;base64,/9j/'; this.onload(); } } }, async () => {
    const create = dom.document.createElement.bind(dom.document);
    let pixels = FRAMES.night;
    dom.document.createElement = (tag) => (tag === 'canvas' ? {
      width: 0, height: 0,
      getContext: () => ({ fillRect() {}, drawImage() {}, getImageData: () => ({ data: pixels }) }),
      toBlob: (done) => done(new Blob(['jpeg'], { type: 'image/jpeg' })),
    } : create(tag));
    const modal = new FeedbackModal(() => ({ lang: 'en' }));
    dom.document.body.append(modal.element);
    modal.opened = true;
    for (const [tag, name] of [['div', 'image'], ['p', 'imageStatus'], ['p', 'imageError']]) {
      const node = create(tag);
      node.dataset.fb = name;
      if (name === 'image') node.append(create('img'));
      modal.element.append(node);
    }
    const error = modal.node('imageError');
    const failures = [
      ['a context that was lost before', { lost: true }, FRAMES.night], ['a context that the render finds lost', { dies: true }, FRAMES.night],
      ['a lost WebGPU device', { webgpu: true, reported: true }, FRAMES.night],
      ['a black canvas', {}, FRAMES.lost], ['a cleared canvas', { webgpu: true }, FRAMES.cleared],
    ];
    for (const lang of LANGS) {
      modal.lang = lang;
      for (const [what, gpu, seen] of failures) {
        pixels = seen;
        await modal.attachImage(viewOf({ ...gpu }));
        assert.equal(modal.screenshot, null, `${what} must not attach a picture`);
        assert.equal(modal.node('image').hidden, true);
        assert.equal(error.textContent, feedbackWord(lang, 'captureError'), `${what} in ${lang}`);
        if (lang === 'he' || lang === 'yi') assert.doesNotMatch(error.textContent, LATIN);
        assert.equal(modal.processing, false);
      }
    }
    for (const webgpu of [false, true]) {
      modal.screenshot = null;
      pixels = FRAMES.night;
      const gpu = { webgpu };
      await modal.attachImage(viewOf(gpu));
      assert.equal(modal.screenshot.data, '/9j/', 'A dark night scene is a picture');
      assert.equal(error.textContent, '');
      assert.equal(gpu.rendered, 1);
    }
    modal.dispose();
  });
  assert.match(read('src/main.ts'), /engine\.setContextLostHandler\(\(lost\) => \{\s*gpuLost = lost;/, 'main.ts must remember a lost WebGPU device');
  console.log('  PASS  capture: a lost or black view shows the message in 6 languages, and a night scene still attaches');
}

// ---- 5. Admin ----

async function checkAdminImage() {
  const dom = createMiniDom();
  const { document } = dom;
  document.getElementById = () => null;
  document.createTextNode = (text) => text;
  await withGlobals(dom.globals, async () => {
    const { feedbackAttachments } = await vite.ssrLoadModule('/src/admin/main.ts');
    const panel = feedbackAttachments({ id: 7, hasScreenshot: true, screenshotMime: 'image/png', consoleLogs: '', consoleLogCount: 0 });
    document.body.append(panel);
    const all = (selector) => panel.querySelectorAll(selector);
    const [control, image] = [(name) => panel.querySelector(`[data-control="${name}"]`), () => all('img')[0]];
    assert.equal(all('img').length, 0, 'The private image waits until the panel opens');
    panel.open = true;
    panel.dispatchEvent(new MiniEvent('toggle'));
    const url = '/api/admin/feedback/7/screenshot';
    assert.equal(image().src, url);
    assert.equal(control('screenshot').getAttribute('href'), url);

    control('screenshot').focus();
    image().dispatchEvent(new MiniEvent('error'));
    assert.equal(all('a').length, 0, 'No link to the picture that failed');
    const alert = panel.querySelector('[role="alert"]');
    assert.match(alert.textContent, /Could not load this screenshot/);
    assert.equal(alert.closest('a'), null);
    const retry = control('retry-screenshot');
    assert.equal(retry.localName, 'button');
    assert.equal(document.activeElement, retry, 'The focus goes to the way forward');

    // The new image is not on the page before it has loaded, so watch it as it is made.
    const made = [];
    const create = document.createElement.bind(document);
    document.createElement = (tag) => { const node = create(tag); if (tag === 'img') made.push(node); return node; };
    retry.click();
    assert.equal(retry.getAttribute('aria-disabled'), 'true');
    retry.click();
    assert.equal(made.length, 1, 'One request at a time');
    assert.notEqual(made[0].src, url, 'A retry must get past the cached answer');
    assert.equal(new URL(made[0].src, 'https://mikdash.app').pathname, url);
    made[0].dispatchEvent(new MiniEvent('error'));
    assert.equal(retry.hasAttribute('aria-disabled'), false);
    assert.match(alert.textContent, /Could not load/);
    retry.click();
    assert.notEqual(made[1].src, made[0].src);
    made[1].dispatchEvent(new MiniEvent('load'));
    assert.equal(image(), made[1]);
    assert.equal(document.activeElement, control('screenshot'));
    assert.equal(control('download').getAttribute('download'), 'feedback-7.png');
    assert.equal(control('retry-screenshot'), null);
  });
  console.log('  PASS  admin: a broken screenshot shows text and a working retry, and no dead link');
}

// ---- 6. Account deletion ----

function memoryD1(migrations = () => true) {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const file of fs.readdirSync(path.join(ROOT, 'migrations')).filter((name) => name.endsWith('.sql')).sort()) if (migrations(file)) db.exec(read(`migrations/${file}`));
  const prepare = (sql) => {
    let args = [];
    const now = () => {
      const statement = db.prepare(sql);
      if (/^\s*(SELECT|WITH|PRAGMA)|RETURNING/i.test(sql)) return { results: statement.all(...args), success: true, meta: {} };
      const { changes, lastInsertRowid } = statement.run(...args);
      return { results: [], success: true, meta: { changes: Number(changes), last_row_id: Number(lastInsertRowid) } };
    };
    const bound = { bind(...values) { args = values; return bound; }, async first() { return now().results[0] ?? null; }, async all() { return now(); }, async run() { return now(); }, now };
    return bound;
  };
  return {
    db, prepare,
    async batch(statements) {
      db.exec('BEGIN');
      try { const out = statements.map((s) => s.now()); db.exec('COMMIT'); return out; } catch (error) { db.exec('ROLLBACK'); throw error; }
    },
  };
}

async function checkDeletion() {
  const { default: worker } = await vite.ssrLoadModule('/worker/index.ts');
  const { recordFeedbackContact } = await vite.ssrLoadModule('/worker/adminApi.ts');
  let address = 10;
  const PASSWORD = 'Mikdash#Pass!2026';
  const site = async (DB) => {
    const env = { ASSETS: { fetch: async () => new Response('ok') }, DB, SESSION_SECRET: '0123456789abcdef'.repeat(3), EMAIL: { send: async () => ({ messageId: 'm' }) }, EMAIL_FROM: 'noreply@mikdash.app' };
    const send = (route, method, body, cookie = '') => worker.fetch(new Request(`https://mikdash.app${route}`, {
      method, headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', 'CF-Connecting-IP': `203.0.113.${address++}`, Cookie: cookie }, body: JSON.stringify(body),
    }), env);
    const register = async (email, verified) => {
      const res = await send('/auth/register', 'POST', { email, password: PASSWORD, name: 'Reporter', emailConsent: true });
      assert.equal(res.status, 201);
      DB.db.prepare('UPDATE users SET email_verified = ? WHERE email = ?').run(verified ? 1 : 0, email);
      const { id } = DB.db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      return { id, cookie: res.headers.getSetCookie().find((c) => c.startsWith('__Host-mikdash_session=')).split(';')[0] };
    };
    return { send, register, remove: (cookie, password = PASSWORD) => send('/api/account', 'DELETE', { password }, cookie) };
  };
  const report = (more) => ({
    userId: null, name: 'Reporter', email: '', accountEmail: '', category: 'bug', title: 'Public title', excerpt: 'Public words', publicIssueNumber: 5, publicIssueUrl: 'https://example.org/5',
    sourceId: '', era: 'mishkan', pageUrl: '', screenshotMime: 'image/png', screenshotData: Uint8Array.of(0x89, 0x50, 0x4e, 0x47), consoleLogs: 'private log', ...more,
  });

  const DB = memoryD1();
  const { register, remove } = await site(DB);
  const me = await register('sender@example.org', true);
  const other = await register('other@example.org', true);
  const rows = {
    linked: { userId: me.id, email: 'reply@example.net', accountEmail: 'sender@example.org' }, byEmail: { email: 'Sender@Example.org' }, byAccount: { accountEmail: 'sender@example.org' },
    stranger: { userId: other.id, email: 'other@example.org', accountEmail: 'other@example.org' }, similar: { email: 'xsender@example.org' }, anonymous: { name: '' },
  };
  for (const row of Object.values(rows)) assert.equal((await recordFeedbackContact(DB, report(row))).saved, true);
  DB.db.exec("UPDATE feedback_contacts SET last_reply_subject = 'Re: Reporter', last_reply_body = 'Dear Reporter'");
  const table = () => Object.fromEntries(DB.db.prepare('SELECT * FROM feedback_contacts ORDER BY id').all().map((row, i) => [Object.keys(rows)[i], { ...row }]));
  const before = table();
  assert.equal((await remove(me.cookie, 'wrong')).status, 401);
  assert.deepEqual(table(), before, 'A refused deletion clears nothing');

  // One batch: if the account can't be deleted, its reports stay as they are.
  DB.db.exec("CREATE TRIGGER keep_users BEFORE DELETE ON users BEGIN SELECT RAISE(ABORT, 'kept'); END");
  const silence = { ...console, error() {} };
  await withGlobals({ console: silence }, async () => assert.ok((await remove(me.cookie)).status >= 500));
  assert.deepEqual(table(), before);
  DB.db.exec('DROP TRIGGER keep_users');

  assert.equal((await remove(me.cookie)).status, 200);
  const after = table();
  for (const name of ['linked', 'byEmail', 'byAccount']) {
    const { user_id, name: sender, email, account_email, console_logs, last_reply_subject, last_reply_body, screenshot_data, screenshot_mime, screenshot_size, ...rest } = after[name];
    assert.deepEqual([user_id, screenshot_data, screenshot_mime, screenshot_size], [null, null, null, null], name);
    assert.deepEqual([sender, email, account_email, console_logs, last_reply_subject, last_reply_body], ['', '', '', '', '', ''], name);
    assert.deepEqual([rest.title, rest.excerpt, rest.public_issue_number, rest.status], ['Public title', 'Public words', 5, 'open'], 'The public report stays');
  }
  for (const name of ['stranger', 'similar', 'anonymous']) assert.deepEqual(after[name], before[name], `${name} belongs to somebody else`);
  assert.equal(DB.db.prepare("SELECT COUNT(*) AS n FROM users WHERE email = 'sender@example.org'").get().n, 0);

  // Anybody can sign up with the address of another person. Without verification it must not reach that person's reports.
  const imposter = await register('victim@example.org', false);
  assert.equal((await recordFeedbackContact(DB, report({ email: 'victim@example.org' }))).saved, true);
  assert.equal((await recordFeedbackContact(DB, report({ userId: imposter.id }))).saved, true);
  assert.equal((await remove(imposter.cookie)).status, 200);
  const [mine, victim] = DB.db.prepare('SELECT * FROM feedback_contacts ORDER BY id DESC LIMIT 2').all();
  assert.equal(victim.email, 'victim@example.org');
  assert.equal(victim.console_logs, 'private log');
  assert.equal(mine.console_logs, '');

  // Databases that have not had the later migrations.
  for (const [what, keep, columns] of [
    ['no feedback table', (file) => !/feedback/.test(file), null], ['no reply or attachment columns', (file) => !/0008|0010/.test(file), ['name', 'email', 'account_email']],
    ['no attachment columns', (file) => !/0010/.test(file), ['name', 'email', 'account_email', 'last_reply_body']],
  ]) {
    const old = memoryD1(keep);
    const { register: join, remove: leave } = await site(old);
    const user = await join('sender@example.org', true);
    if (columns) old.db.prepare("INSERT INTO feedback_contacts (user_id, name, email, account_email, category, title) VALUES (?, 'Reporter', 'sender@example.org', 'sender@example.org', 'bug', 'T')").run(user.id);
    assert.equal((await leave(user.cookie)).status, 200, what);
    if (columns) {
      const row = old.db.prepare('SELECT * FROM feedback_contacts').get();
      for (const column of columns) assert.equal(row[column], '', `${what}: ${column}`);
      assert.equal(row.title, 'T');
    }
  }

  const privacy = read('public/privacy.html').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
  for (const fact of [/screenshot/i, /log of recent browser messages/, /Only site administrators can view them/, /100 most recent screenshots/, /older than 30 days/,
    /Deleting your account also clears the private feedback/, /not deleted automatically/]) assert.match(privacy, fact);
  console.log('  PASS  account deletion: linked and verified-address feedback cleared in one batch, others untouched, older databases work, privacy page says so');
}

console.log('UI, era veil and feedback hardening');
try {
  await checkVeil();
  await checkShortcuts();
  await checkCapture(await checkReports());
  await checkAdminImage();
  // The Worker counts its requests in the cache of the edge.
  await withGlobals({ caches: { default: { match: async () => undefined, put: async () => {} } } }, checkDeletion);
  console.log('ALL PASS');
} finally {
  await vite.close();
}
