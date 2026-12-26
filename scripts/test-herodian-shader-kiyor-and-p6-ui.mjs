#!/usr/bin/env node
/**
 * Cycle 11 Track 11B-2 behavioral regression suite:
 *  1. Hybrid Procedural Irregular Herodian Drafted-Margin Retaining-Wall Shader (WebGL2 GLSL + WebGPU TSL parity,
 *     monumental course/block dimensions, low-tier bypass, existingPlatform.ts monumental UV scale & matte luminance).
 *  2. P1-03 Kiyor Pedestal Tosafos (Zevachim 22a) options, backwards-compatible legacy migration, zero unsourced
 *     water-collector ring or catchment trough, Studio part-card qualifications, pure HE/YI & 6-language sync.
 *  3. P6-01 & P6-02 Live Chromium boot-state WebGL recovery banner hit-testing (`document.elementFromPoint`)
 *     while `#loader` is visible (`body:not(.is-ready)`), base-only CSS resilience, `body.is-ready` state,
 *     coexistence with `#sw-update-banner`, 0 RTL/viewport clipping across 6 langs × 4 viewports (24 cells),
 *     `>= 44×44 px` coarse touch targets, live language re-localization, and focus restoration on dismissal.
 *  4. P6-03, P6-04, P6-05 Live Chromium pointer-aware copy (narrow fine-pointer mouse vs. wide coarse-pointer touch,
 *     live convertible touch↔mouse switching, minimap/certainty/HUD/curricula/playthrough/account 6-lang audit).
 *
 * Usage:
 *   npm run build && node scripts/test-herodian-shader-kiyor-and-p6-ui.mjs
 *   node scripts/test-herodian-shader-kiyor-and-p6-ui.mjs --save-dir .task/track11b2-visual
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import * as THREE from 'three';
import { createServer } from 'vite';
import { withServer } from './render-stills.mjs';

const { values } = parseArgs({
  options: {
    'save-dir': { type: 'string' },
  },
});
const saveDir = values['save-dir'] || null;

const FORBIDDEN_DIVINE_RE = /\b(Yahweh|Jehovah)\b/i;
const LATIN_RE = /[A-Za-z]/;

function checkPureHebrew(text, label) {
  assert.ok(!LATIN_RE.test(text), `${label}: contains Latin characters -> ${JSON.stringify(text)}`);
}

function checkCleanText(text, label) {
  assert.ok(!FORBIDDEN_DIVINE_RE.test(text), `${label}: forbidden Divine-Name spelling -> ${JSON.stringify(text)}`);
}

// ===========================================================================
// PART 1 & PART 2 — Module-level behavioral verification via Vite SSR
// ===========================================================================
async function runModuleChecks() {
  const vite = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, watch: null, ws: false },
  });

  try {
    console.log('1/4 Herodian drafted-margin retaining-wall shader (GLSL + WebGPU TSL parity + monumental scale)...');
    const herodianMod = await vite.ssrLoadModule('/src/materials/herodianAshlarShader.ts');
    const tslMod = await vite.ssrLoadModule('/src/materials/tslShaders.ts');
    const shadersMod = await vite.ssrLoadModule('/src/materials/shaders.ts');
    const platformMod = await vite.ssrLoadModule('/src/builders/existingPlatform.ts');
    const mountMod = await vite.ssrLoadModule('/src/data/herodianMount.ts');

    const { HERODIAN_ASHLAR_PARAMS, GLSL_HERODIAN_ASHLAR, addHerodianDraftedAshlar } = herodianMod;
    // Verify monumental Herodian course & block proportions.
    assert.ok(HERODIAN_ASHLAR_PARAMS.bandHeight >= 10.5 && HERODIAN_ASHLAR_PARAMS.bandHeight <= 12.5, 'bandHeight should cover ~10 monumental courses (~11.4 m)');
    assert.ok(HERODIAN_ASHLAR_PARAMS.spanWidth >= 22.0 && HERODIAN_ASHLAR_PARAMS.spanWidth <= 30.0, 'spanWidth should span irregular 1.8–9 m Herodian blocks');
    assert.ok(HERODIAN_ASHLAR_PARAMS.marginMin >= 0.045 && HERODIAN_ASHLAR_PARAMS.marginMax <= 0.08, 'Herodian drafted margins (sitsus) must be ~5–7 cm');
    assert.ok(HERODIAN_ASHLAR_PARAMS.lightJitter * 0.5 <= 0.065, 'Jerusalem limestone stone-to-stone value variation must stay restrained (<= 6.5%)');
    assert.ok(HERODIAN_ASHLAR_PARAMS.roughMin >= 0.78 && HERODIAN_ASHLAR_PARAMS.roughMax <= 0.92, 'Herodian limestone roughness must stay matte (~0.80–0.90)');
    const texturesMod = await vite.ssrLoadModule('/src/materials/textures.ts');
    const mats = texturesMod.createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4 } });
    const baseStone = mats.jerusalemLimestone.clone();
    baseStone.onBeforeCompile = mats.jerusalemLimestone.onBeforeCompile;
    baseStone.customProgramCacheKey = mats.jerusalemLimestone.customProgramCacheKey;
    const hooked = addHerodianDraftedAshlar(baseStone);
    assert.equal(hooked.customProgramCacheKey(), 'tb-herodian-ashlar', 'cacheKey must be tb-herodian-ashlar');
    assert.equal(hooked.userData.tsl?.herodianAshlar, true, 'userData.tsl.herodianAshlar flag must be set');
    assert.equal(hooked.side, THREE.FrontSide, 'architectural stone must remain FrontSide');

    // Run onBeforeCompile against Three.js's real MeshStandardMaterial GLSL templates!
    const fakeShader = {
      uniforms: {},
      vertexShader: THREE.ShaderLib.standard.vertexShader,
      fragmentShader: THREE.ShaderLib.standard.fragmentShader,
    };
    hooked.onBeforeCompile(fakeShader, {});
    assert.equal(fakeShader.uniforms.uTbHerodianDetail, shadersMod.SHARED_DETAIL_MAPS.groundDetail, 'Herodian detail uniform must bind directly to SHARED_DETAIL_MAPS.groundDetail for automatic low-tier bypass');
    assert.ok(fakeShader.fragmentShader.includes('fwidth('), 'compiled Herodian fragment shader must use analytical fwidth() AA');
    assert.ok(fakeShader.fragmentShader.includes('tbEvalHerodianAshlar('), 'compiled Herodian fragment shader must evaluate procedural coursing & drafted margins');
    assert.ok(fakeShader.fragmentShader.includes('tbHViewT') && fakeShader.fragmentShader.includes('tbHViewB'), 'compiled Herodian fragment shader must perturb normals strictly in view-space wall tangent frame');
    assert.ok(fakeShader.fragmentShader.includes('textureGrad(') && fakeShader.fragmentShader.includes('tbHGrainUv'), 'compiled Herodian fragment shader must sample joint-free interior limestone grain via textureGrad');
    assert.ok(!fakeShader.fragmentShader.includes('texture2D( normalMap, vNormalMapUv )'), 'compiled Herodian fragment shader must replace USE_NORMALMAP_TANGENTSPACE normalMap lookup so old 4x8 photo seams never ghost through Herodian blocks');
    assert.ok(fakeShader.fragmentShader.includes('uTbHerodianDetail'), 'compiled Herodian fragment shader must gate on uTbHerodianDetail for low-tier bypass');

    // Verify WebGPU TSL parity (0 fallbacks, node material with colorNode, normalNode, roughnessNode).
    const bridge = tslMod.createTslSceneBridge({ skyUniforms: {} });
    const testMesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 1), hooked);
    const upgradedGroup = new THREE.Group();
    upgradedGroup.add(testMesh);
    bridge.upgradeObject(upgradedGroup);
    const tslMat = testMesh.material;
    assert.ok(tslMat && tslMat !== hooked, 'upgradeObject must upgrade tb-herodian-ashlar into a TSL node material');
    assert.ok(!tslMat.userData?.tslFallback, 'WebGPU TSL Herodian upgrade must incur 0 tslFallback');
    assert.equal(bridge.upgradedCount, 1, 'TSL bridge must register the upgraded Herodian material');
    assert.ok(tslMat.colorNode && tslMat.normalNode && tslMat.roughnessNode, 'TSL Herodian material must attach colorNode, normalNode, and roughnessNode');
    baseStone.dispose();
    testMesh.geometry.dispose();
    bridge.dispose();
    mats.dispose();

    // Verify monumental TILE_METERS.jerusalemLimestone (11.5 × 9.2 m) and existingPlatform.ts integration.
    assert.deepEqual([...texturesMod.TILE_METERS.jerusalemLimestone], [11.5, 9.2], 'TILE_METERS.jerusalemLimestone must stay at monumental [11.5, 9.2] m');
    const existingSrc = readFileSync('src/builders/existingPlatform.ts', 'utf8');
    assert.ok(existingSrc.includes('addHerodianDraftedAshlar('), 'existingPlatform.ts must apply addHerodianDraftedAshlar to retaining walls');
    assert.ok(/HERODIAN_TILE\b[\s\S]{0,60}TILE_METERS\.jerusalemLimestone/.test(existingSrc), 'existingPlatform.ts must bind HERODIAN_TILE to TILE_METERS.jerusalemLimestone');
    assert.ok(!/tile:\s*number\s*\|\s*readonly\s*\[number,\s*number\]\s*=\s*4\.8/.test(existingSrc), 'shrunken 4.8 m default tile must be removed from retaining wall helpers');
    console.log('  PASS  Herodian drafted-margin shader (WebGL2 GLSL + WebGPU TSL 0-fallback parity + monumental existingPlatform scale)');

    console.log('2/4 P1-03 Kiyor pedestal Tosafos (Zevachim 22a), legacy migration, zero catchment ring, 6-lang sync...');
    const defaultsMod = await vite.ssrLoadModule('/src/data/shittahDefaults.ts');
    const shittosMod = await vite.ssrLoadModule('/src/data/shittos.ts');
    const diffMod = await vite.ssrLoadModule('/src/data/shittahDiff.ts');
    const vesselsMod = await vite.ssrLoadModule('/src/builders/sacredVessels.ts');
    const inspectorMod = await vite.ssrLoadModule('/src/builders/keilimInspector.ts');
    const locales = {
      es: await vite.ssrLoadModule('/src/data/locales/es.ts'),
      fr: await vite.ssrLoadModule('/src/data/locales/fr.ts'),
      ru: await vite.ssrLoadModule('/src/data/locales/ru.ts'),
      yi: await vite.ssrLoadModule('/src/data/locales/yi.ts'),
      esData: await vite.ssrLoadModule('/src/data/locales/esContentData.ts'),
      frData: await vite.ssrLoadModule('/src/data/locales/frContentData.ts'),
      ruData: await vite.ssrLoadModule('/src/data/locales/ruContentData.ts'),
      yiData: await vite.ssrLoadModule('/src/data/locales/yiContentData.ts'),
    };

    assert.equal(defaultsMod.DEFAULT_SHITTAH.kiyorPedestalShape, 'open_box_tosafos', 'default kiyorPedestalShape must be open_box_tosafos');
    const kiyorCtrl = shittosMod.SHITTAH_CONTROLS.find((c) => c.key === 'kiyorPedestalShape');
    assert.ok(kiyorCtrl, 'kiyorPedestalShape control must exist');
    assert.deepEqual([...kiyorCtrl.values], ['open_box_tosafos', 'overturned_pot_tosafos'], 'kiyorPedestalShape must expose only the two Tosafos Zevachim 22a readings');

    // Legacy alias migration (both URL/storage resolveShittahValue & runtime normalizeKiyorPedestal).
    for (const [legacy, expected] of [
      ['flared_trumpet', 'open_box_tosafos'],
      ['cylindrical_column', 'open_box_tosafos'],
      ['trumpet', 'open_box_tosafos'],
      ['fluted_column', 'open_box_tosafos'],
      ['inverted_bell_rim', 'overturned_pot_tosafos'],
      ['inverted_bell', 'overturned_pot_tosafos'],
      ['open_box_tosafos', 'open_box_tosafos'],
      ['overturned_pot_tosafos', 'overturned_pot_tosafos'],
    ]) {
      assert.equal(shittosMod.resolveShittahValue('kiyorPedestalShape', legacy), expected, `resolveShittahValue(${legacy}) -> ${expected}`);
      assert.equal(vesselsMod.normalizeKiyorPedestal(legacy), expected, `normalizeKiyorPedestal(${legacy}) -> ${expected}`);
    }

    // Verify authentic wording, zero unsupported attributions, pure HE/YI across all 6 languages.
    const unsupportedRe = /Tiferes Yisrael|Tiféret|Tiféreth|Тиферет|תפארת ישראל|Netziv|Netsiv|Нецив|נצי״ב|Ha’amek Davar|trumpet|trompette|trompeta|раструб|טרומייט|catch-rim|catchment|con reborde colector|à rebord récupérateur|с улавливающим бортиком|אויפכאַפּ|אגן הניקוז/i;
    for (const opt of [kiyorCtrl.en.optionA, kiyorCtrl.en.optionB]) {
      assert.ok(!unsupportedRe.test(opt.label + ' ' + opt.description + ' ' + opt.citation), `Unsupported Kiyor EN text: ${opt.label}`);
      assert.ok(/Tosafos/i.test(opt.description) && /22a/i.test(opt.citation), 'EN option must cite Tosafos Zevachim 22a');
      assert.ok(/illustrative/i.test(opt.description), 'EN option must label exact profile/dimensions illustrative');
      checkCleanText(opt.label + ' ' + opt.description, 'shittos.en.kiyorPedestalShape');
    }
    for (const opt of [kiyorCtrl.he.optionA, kiyorCtrl.he.optionB]) {
      checkPureHebrew(opt.title ?? '', 'shittos.he.title');
      checkPureHebrew(opt.label, 'shittos.he.label');
      checkPureHebrew(opt.description, 'shittos.he.description');
      checkPureHebrew(opt.citation, 'shittos.he.citation');
      assert.ok(!unsupportedRe.test(opt.label + ' ' + opt.description), `Unsupported Kiyor HE text: ${opt.label}`);
      assert.ok(opt.description.includes('תוספות') && opt.description.includes('להמחשה'), 'HE option must cite Tosafos and label illustrative');
    }
    checkPureHebrew(kiyorCtrl.he.title, 'shittos.he.kiyorPedestalShape.title');
    const diffRes = diffMod.diffShittahOptions(
      { ...defaultsMod.DEFAULT_SHITTAH, kiyorPedestalShape: 'open_box_tosafos' },
      { ...defaultsMod.DEFAULT_SHITTAH, kiyorPedestalShape: 'overturned_pot_tosafos' },
      'rambam_yechezkel',
      'malbim',
    );
    const kiyorDiff = diffRes.rows.find((d) => d.key === 'kiyorPedestalShape');
    assert.ok(kiyorDiff, 'diffShittahOptions must produce a diff row for kiyorPedestalShape');
    checkPureHebrew(kiyorDiff.deltaHe, 'shittahDiff.kiyorPedestalShape.deltaHe');
    assert.ok(!unsupportedRe.test(kiyorDiff.deltaEn + ' ' + kiyorDiff.deltaHe), `Unsupported shittahDiff text: ${kiyorDiff.deltaEn}`);
    assert.ok(/Tosafos/i.test(kiyorDiff.deltaEn) && kiyorDiff.deltaHe.includes('תוספות'), 'shittahDiff must cite Tosafos in EN & HE');
    assert.deepEqual(Object.keys(locales.es.LOCALE_ES.shittahControls.kiyorPedestalShape.options), ['open_box_tosafos', 'overturned_pot_tosafos']);
    assert.deepEqual(Object.keys(locales.ru.LOCALE_RU.shittahControls.kiyorPedestalShape.options), ['open_box_tosafos', 'overturned_pot_tosafos']);
    assert.equal(locales.fr.LOCALE_FR.shittahControls.kiyorPedestalShape.options.length, 2);
    assert.equal(locales.yi.LOCALE_YI.shittahControls.kiyorPedestalShape.options.length, 2);
    for (const opt of locales.yi.LOCALE_YI.shittahControls.kiyorPedestalShape.options) {
      checkPureHebrew(opt, 'yi.kiyorPedestalShape.option');
      assert.ok(!unsupportedRe.test(opt), `Unsupported YI option: ${opt}`);
    }
    for (const [langKey, arr] of [
      ['es', locales.esData.ES_SHITTAH_SUMMARIES.kiyorPedestalShape],
      ['fr', locales.frData.FR_SHITTAH_SUMMARIES.kiyorPedestalShape],
      ['ru', locales.ruData.RU_SHITTAH_SUMMARIES.kiyorPedestalShape],
      ['yi', locales.yiData.YI_SHITTAH_SUMMARIES.kiyorPedestalShape],
    ]) {
      assert.equal(arr.length, 2, `${langKey}ContentData kiyorPedestalShape must have 2 descriptions`);
      for (const s of arr) {
        assert.ok(!unsupportedRe.test(s), `Unsupported ${langKey}ContentData Kiyor detail: ${s}`);
        checkCleanText(s, `${langKey}ContentData.kiyorPedestalShape`);
        if (langKey === 'yi') checkPureHebrew(s, 'yiContentData.kiyorPedestalShape');
      }
    }

    // Build Kiyor pedestal geometry directly for both readings and verify bounds + zero runoff catch-rim / water ring.
    const dummyBronze = new THREE.MeshStandardMaterial({ color: 0xb8864b });
    for (const [mode, maxRAllowed] of [['open_box_tosafos', 1.75], ['overturned_pot_tosafos', 1.48]]) {
      const grp = new THREE.Group();
      vesselsMod.kiyorPedestal(grp, dummyBronze, mode);
      const box = new THREE.Box3().setFromObject(grp);
      assert.ok(Math.abs(box.min.y) < 0.02 && Math.abs(box.max.y - 1.0) < 0.02, `${mode}: height must be [0..1] amah, got [${box.min.y.toFixed(3)}..${box.max.y.toFixed(3)}]`);
      let maxR = 0;
      let ringGeoCount = 0;
      grp.traverse((obj) => {
        if (!obj.isMesh) return;
        if (obj.geometry.type === 'RingGeometry') ringGeoCount++;
        const pos = obj.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          const r = Math.hypot(pos.getX(i), pos.getZ(i));
          if (r > maxR) maxR = r;
        }
        obj.geometry.dispose();
      });
      assert.equal(ringGeoCount, 0, `${mode}: must contain ZERO RingGeometry runoff water rings`);
      assert.ok(maxR <= maxRAllowed, `${mode}: max radial extent ${maxR.toFixed(3)} exceeds ${maxRAllowed} (unsourced wide catch-rim/trough!)`);
    }
    dummyBronze.dispose();

    // Verify Keilim Studio Kiyor part cards carry main-card qualification and zero Catchment Ring wording.
    const kiyorParts = inspectorMod.PARTS_BY_KLI?.kiyor;
    if (kiyorParts) {
      const kanoCard = kiyorParts.find((p) => p.id === 'kano');
      const basinCard = kiyorParts.find((p) => p.id === 'kiyor_basin');
      assert.ok(kanoCard && basinCard, 'PARTS_BY_KLI.kiyor must have kano and kiyor_basin');
      assert.ok(!/Catchment|trough|ניקוז/i.test(kanoCard.name.en + kanoCard.detail.en + kanoCard.name.he + kanoCard.detail.he), 'Studio kano card must not mention Catchment Ring / marble trough');
      assert.ok(/Tosafos/i.test(kanoCard.detail.en) && /illustrative/i.test(kanoCard.detail.en), 'Studio kano card must cite Tosafos and label illustrative');
      assert.ok(/illustrative/i.test(basinCard.detail.en), 'Studio kiyor_basin card must carry main-card illustrative qualification');
      checkPureHebrew(kanoCard.name.he + kanoCard.detail.he + kanoCard.citation.he, 'studio.kano.he');
      checkPureHebrew(basinCard.name.he + basinCard.detail.he + basinCard.citation.he, 'studio.kiyor_basin.he');
    }

    // Verify Appendix C static sync (all 6 languages, zero forbidden names, pure HE/YI, curricula <-> ruStarterShiurim key parity).
    const curriculaMod = await vite.ssrLoadModule('/src/data/curricula.ts');
    const ruStarterMod = await vite.ssrLoadModule('/src/data/locales/ruStarterShiurim.ts');
    const minigameMod = await vite.ssrLoadModule('/src/data/playthroughMinigameText.ts');
    const i18nMod = await vite.ssrLoadModule('/src/data/i18n.ts');
    for (const lesson of curriculaMod.STARTER_SHIURIM) {
      for (const stop of lesson.stops) {
        if (stop.challenge?.kind === 'find3d') {
          const enPrompt = stop.challenge.prompt.en;
          assert.ok(!/\bclick\b/i.test(enPrompt), `curricula find3d prompt still contains "click": ${enPrompt}`);
          assert.ok(Object.hasOwn(ruStarterMod.RU_STARTER_SHIURIM, enPrompt), `ruStarterShiurim missing exact English key: ${enPrompt}`);
          checkPureHebrew(stop.challenge.prompt.he, 'curricula.find3d.he');
        }
      }
    }
    assert.ok(!/\btap\b/i.test(minigameMod.MINIGAME_TEXT_BILINGUAL.en.lamb.goal), 'lamb.goal EN must be neutral (no "tap")');
    assert.ok(!/\btap\b/i.test(minigameMod.MINIGAME_TEXT_BILINGUAL.en.trumpets.goal2), 'trumpets.goal2 EN must be neutral (no "tap")');
    assert.ok(!/\btap\b/i.test(minigameMod.MINIGAME_TEXT_BILINGUAL.en.trumpets.longMsg), 'trumpets.longMsg EN must be neutral (no "tap")');
    for (const key of ['nightHintTooltip', 'nightHintManualTooltip', 'walkthroughExploreBody', 'measureFirst', 'measureSecond', 'help', 'clickHint', 'tipHint', 'welcomeExploreToast', 'soundAutoplayBlocked', 'liveReturn']) {
      const enVal = i18nMod.t('en', key);
      const heVal = i18nMod.t('he', key);
      assert.ok(!/\b(click|tap)\b/i.test(enVal), `i18n EN ${key} still pointer-specific: ${enVal}`);
      checkPureHebrew(heVal, `i18n HE ${key}`);
      const yiVal = locales.yi.LOCALE_YI.messages[key];
      if (yiVal) {
        checkPureHebrew(yiVal, `yi.ts ${key}`);
        assert.ok(!yiVal.includes('מיטן מויז'), `yi.ts ${key} still mentions mouse ("מיטן מויז")`);
      }
    }
    console.log('  PASS  Kiyor Tosafos Zevachim 22a options, legacy migration, zero catchment ring, and Appendix C 6-lang sync');

    return { mount: mountMod.HERODIAN_WORLD_METERS, levels: mountMod.mountLevels(mountMod.MOUNT_DECK.existing) };
  } finally {
    await vite.close();
  }
}

// ===========================================================================
// PART 3 — Live Headless Chromium Tests (P6-01..P6-05) & Visual Captures
// ===========================================================================
async function runBrowserChecks({ mount, levels }) {
  if (saveDir) await mkdir(saveDir, { recursive: true });

  await withServer(async ({ chromium, url }) => {
    const browser = await chromium.launch({
      headless: true,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
    });
    const errors = [];

    try {
      // ---------------------------------------------------------------------
      // 3A. Boot-state WebGL Recovery Banner (P6-01 & P6-02) across 6 langs × 4 viewports (24 cells)
      //     + base-only CSS resilience + coexistence with #sw-update-banner + live lang switch + focus restore
      // ---------------------------------------------------------------------
      console.log('3/4 Live Chromium P6-01/P6-02: boot-state WebGL recovery banner (6 langs × 4 viewports + base-only + SW coexistence + focus restore)...');
      const LANGS = ['en', 'he', 'yi', 'fr', 'ru', 'es'];
      // Two browser contexts: (1) fine-pointer desktop with main.css aborted (proves base-only resilience!)
      // and (2) coarse-pointer touch resized across 390×844, 844×390, and 320×568 (all 24 lang×viewport cells!).
      const GROUPS = [
        { coarse: false, blockMainCss: true, startLang: 'en', viewports: [{ tag: 'desktop-1280x800', width: 1280, height: 800 }] },
        {
          coarse: true,
          blockMainCss: false,
          startLang: 'he',
          viewports: [
            { tag: 'mobile-390x844', width: 390, height: 844 },
            { tag: 'landscape-844x390', width: 844, height: 390 },
            { tag: 'narrow-320x568', width: 320, height: 568 },
          ],
        },
      ];

      for (const grp of GROUPS) {
        const firstVp = grp.viewports[0];
        const context = await browser.newContext({
          viewport: { width: firstVp.width, height: firstVp.height },
          hasTouch: grp.coarse,
          isMobile: grp.coarse,
        });
        await context.addInitScript(() => {
          try { window.localStorage.setItem('mikdash_walkthrough_v1', 'done'); } catch {}
        });
        const page = await context.newPage();
        page.setDefaultTimeout(60_000);
        page.on('pageerror', (err) => errors.push(`P6-${firstVp.tag} [pageerror]: ${err.message}`));

        if (grp.blockMainCss) {
          await page.route(/\/assets\/main-[^/]+\.css$/, (route) => route.abort());
        }

        // Open on the real loader (NO bypassLoaderPicker — keep body:not(.is-ready)!)
        await page.goto(`${url}?lang=${grp.startLang}&quality=ultra_low&autoplay=0`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
        await page.evaluate(() => window.__TEMPLE_APP__.ready);
        await page.waitForSelector('#loader:not([hidden])');
        const isBoot = await page.evaluate(() => !document.body.classList.contains('is-ready'));
        assert.equal(isBoot, true, `${firstVp.tag}: expected body:not(.is-ready) while loader is open`);

        await page.evaluate(() => {
          const btn = document.querySelector('#loader-enter') || document.querySelector('#loader button');
          if (btn instanceof HTMLElement) btn.focus();
        });

        await page.evaluate(() => {
          const canvas = document.querySelector('#app canvas');
          if (!canvas) throw new Error('Missing #app canvas');
          canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
          if (!document.getElementById('sw-update-banner')) {
            const sw = document.createElement('button');
            sw.id = 'sw-update-banner';
            sw.type = 'button';
            sw.className = 'sw-update-banner hud-panel notranslate';
            sw.textContent = 'New version ready — tap to refresh';
            document.body.appendChild(sw);
          }
        });
        await page.waitForSelector('#webgl-lost-banner', { timeout: 8_000 });

        for (const vp of grp.viewports) {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          for (const lng of LANGS) {
            await page.evaluate((targetLang) => {
              window.__TEMPLE_APP__.setLanguage(targetLang);
            }, lng);
            await page.waitForFunction((targetLang) => {
              const el = document.getElementById('webgl-lost-banner');
              return el && el.lang === targetLang;
            }, lng);

            const check = await page.evaluate(({ expectCoarse, targetLang }) => {
              const banner = document.getElementById('webgl-lost-banner');
              const sw = document.getElementById('sw-update-banner');
              if (!banner) return { ok: false, reason: 'missing #webgl-lost-banner' };
              const btns = [...banner.querySelectorAll('button')];
              if (btns.length !== 2) return { ok: false, reason: `expected 2 buttons, got ${btns.length}` };
              const br = banner.getBoundingClientRect();
              const vw = window.innerWidth;
              const vh = window.innerHeight;
              const issues = [];
              if (br.left < -0.5 || br.right > vw + 0.5 || br.top < -0.5 || br.bottom > vh + 0.5) {
                issues.push(`banner clipped: [${br.left.toFixed(1)},${br.top.toFixed(1)}..${br.right.toFixed(1)},${br.bottom.toFixed(1)}] vs ${vw}x${vh}`);
              }
              const expectRtl = targetLang === 'he' || targetLang === 'yi';
              if (banner.dir !== (expectRtl ? 'rtl' : 'ltr')) {
                issues.push(`banner dir=${banner.dir}, expected ${expectRtl ? 'rtl' : 'ltr'}`);
              }
              if (expectRtl && /[A-Za-z]/.test(banner.textContent || '')) {
                issues.push(`Latin leaked into RTL recovery banner: ${banner.textContent}`);
              }
              if (sw) {
                const sr = sw.getBoundingClientRect();
                const overlapX = Math.min(br.right, sr.right) - Math.max(br.left, sr.left);
                const overlapY = Math.min(br.bottom, sr.bottom) - Math.max(br.top, sr.top);
                if (overlapX > 0 && overlapY > 0) {
                  issues.push(`overlaps #sw-update-banner by ${overlapX.toFixed(1)}x${overlapY.toFixed(1)}px`);
                }
              }
              for (const [idx, b] of btns.entries()) {
                const r = b.getBoundingClientRect();
                if (r.left < -0.5 || r.right > vw + 0.5 || r.top < -0.5 || r.bottom > vh + 0.5) {
                  issues.push(`btn[${idx}] clipped: [${r.left.toFixed(1)},${r.top.toFixed(1)}..${r.right.toFixed(1)},${r.bottom.toFixed(1)}]`);
                }
                if (expectCoarse && (r.width < 43.5 || r.height < 43.5)) {
                  issues.push(`btn[${idx}] coarse touch target too small: ${r.width.toFixed(1)}x${r.height.toFixed(1)}`);
                }
                const pts = [
                  [(r.left + r.right) / 2, (r.top + r.bottom) / 2],
                  [r.left + 4, r.top + 4],
                  [r.right - 4, r.top + 4],
                  [r.left + 4, r.bottom - 4],
                  [r.right - 4, r.bottom - 4],
                ];
                for (const [px, py] of pts) {
                  const hit = document.elementFromPoint(px, py);
                  if (!hit || (hit !== b && !b.contains(hit))) {
                    issues.push(`btn[${idx}] blocked at (${px.toFixed(0)},${py.toFixed(0)}) by ${hit ? hit.tagName + '#' + hit.id + '.' + hit.className : 'null'}`);
                  }
                }
              }
              const zBoot = Number(getComputedStyle(banner).zIndex);
              return { ok: issues.length === 0, issues, zBoot };
            }, { expectCoarse: grp.coarse, targetLang: lng });

            assert.equal(check.ok, true, `Boot-state ${vp.tag} [${lng}] failed:\n  ${(check.issues || [check.reason]).join('\n  ')}`);
            assert.ok(check.zBoot >= 66, `Boot-state ${vp.tag} [${lng}]: expected z-index >= 66, got ${check.zBoot}`);

            if (saveDir && vp.tag === 'desktop-1280x800' && lng === 'en') {
              await page.screenshot({ path: join(saveDir, '05-boot-webgl-lost-en-desktop.png') });
            }
            if (saveDir && vp.tag === 'mobile-390x844' && lng === 'he') {
              await page.screenshot({ path: join(saveDir, '06-boot-webgl-lost-he-mobile.png') });
            }
          }
        }

        const focusRestored = await page.evaluate(() => {
          const btn = document.querySelector('#webgl-lost-banner button');
          if (!(btn instanceof HTMLElement)) return false;
          btn.focus();
          const focusedBefore = document.activeElement === btn;
          const canvas = document.querySelector('#app canvas');
          canvas.dispatchEvent(new Event('webglcontextrestored'));
          const gone = !document.getElementById('webgl-lost-banner');
          const restored = document.activeElement instanceof HTMLElement && document.activeElement.closest('#loader') !== null;
          return focusedBefore && gone && restored;
        });
        assert.equal(focusRestored, true, `${firstVp.tag}: dismissing recovery alert must remove banner and restore focus to #loader`);

        if (grp.blockMainCss) {
          await page.unrouteAll({ behavior: 'ignoreErrors' });
        }
        await page.evaluate(() => {
          document.body.classList.add('is-ready');
          const canvas = document.querySelector('#app canvas');
          canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
        });
        await page.waitForSelector('#webgl-lost-banner', { timeout: 8_000 });
        for (const vp of grp.viewports) {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          for (const lng of ['en', 'he']) {
            await page.evaluate((targetLang) => window.__TEMPLE_APP__.setLanguage(targetLang), lng);
            const readyCheck = await page.evaluate(({ expectCoarse }) => {
              const banner = document.getElementById('webgl-lost-banner');
              const btns = [...banner.querySelectorAll('button')];
              const z = Number(getComputedStyle(banner).zIndex);
              const vw = window.innerWidth;
              const issues = [];
              if (z >= 60) issues.push(`post-ready z-index stayed elevated at ${z}`);
              for (const [i, b] of btns.entries()) {
                const r = b.getBoundingClientRect();
                if (r.left < -0.5 || r.right > vw + 0.5) issues.push(`post-ready btn[${i}] clipped`);
                if (expectCoarse && (r.width < 43.5 || r.height < 43.5)) issues.push(`post-ready btn[${i}] < 44px`);
                const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
                if (!hit || (hit !== b && !b.contains(hit))) issues.push(`post-ready btn[${i}] blocked`);
              }
              return { ok: issues.length === 0, issues };
            }, { expectCoarse: grp.coarse });
            assert.equal(readyCheck.ok, true, `Post-ready ${vp.tag} [${lng}] failed: ${readyCheck.issues.join('; ')}`);
          }
        }
        await context.close();
      }
      console.log('  PASS  All 24 boot-state cells (6 langs × 4 viewports), base-only CSS, SW coexistence, focus restore, and post-ready checks!');

      // ---------------------------------------------------------------------
      // 3B. Pointer-Aware Copy (P6-03..P6-05) + Live 3D Visual Review Captures
      // ---------------------------------------------------------------------
      console.log('4/4 Live Chromium pointer-aware copy (narrow mouse vs. wide touch + convertible switch) & 3D visual checks...');
      // (a) Narrow fine-pointer desktop mouse (640x800, hasTouch: false) -> MUST show mouse wording in Keilim Studio!
      {
        const ctx = await browser.newContext({ viewport: { width: 640, height: 800 }, hasTouch: false, isMobile: false });
        await ctx.addInitScript(() => { try { window.localStorage.setItem('mikdash_walkthrough_v1', 'done'); } catch {} });
        const page = await ctx.newPage();
        page.setDefaultTimeout(60_000);
        page.on('pageerror', (err) => errors.push(`narrow-mouse [pageerror]: ${err.message}`));
        await page.goto(`${url}?era=bayis_shlishi&quality=low&deterministic=1&autoplay=0&lang=en`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
        await page.evaluate(async () => {
          const app = window.__TEMPLE_APP__;
          await app.ready;
          await app.openKeilimStudio('kiyor', 0);
        });
        await page.waitForSelector('.ki-overlay:not([hidden])');
        // On compact 640x800 dock, open the Controls tab so [data-ki-hint] is visibly displayed on screen!
        await page.click('.ki-mobile-tabs [data-ki-dock-tab="controls"]');
        await page.waitForSelector('[data-ki-hint]', { state: 'visible' });
        const narrowMouseHint = await page.textContent('[data-ki-hint]');
        assert.ok(/Scroll/i.test(narrowMouseHint) && /Click/i.test(narrowMouseHint), `Narrow mouse window (640x800 fine pointer) must show desktop mouse hint, got: ${narrowMouseHint}`);
        assert.ok(!/Pinch|Tap/i.test(narrowMouseHint), `Narrow mouse window must NOT show touch wording, got: ${narrowMouseHint}`);

        // Verify live convertible switch: touch pointerdown -> mobileHint, then mouse pointerdown -> studioHint!
        await page.evaluate(() => {
          const root = document.querySelector('.ki-overlay');
          root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
        });
        const afterTouch = await page.textContent('[data-ki-hint]');
        assert.ok(/Pinch/i.test(afterTouch) && /Tap/i.test(afterTouch), `Convertible touch pointerdown must switch hint to touch wording, got: ${afterTouch}`);
        await page.evaluate(() => {
          const root = document.querySelector('.ki-overlay');
          root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }));
        });
        const afterMouse = await page.textContent('[data-ki-hint]');
        assert.ok(/Scroll/i.test(afterMouse) && /Click/i.test(afterMouse), `Convertible mouse pointerdown must switch hint back to mouse wording, got: ${afterMouse}`);

        // Also check live minimap aria-labels (Expand map / Collapse map, neutral canvas aria)!
        await page.evaluate(async () => {
          window.__TEMPLE_APP__.closeKeilimStudio();
        });
        await page.waitForSelector('.temple-minimap .mm-toggle', { state: 'visible' });
        const mmInfo = await page.evaluate(() => ({
          toggleAria: document.querySelector('.temple-minimap .mm-toggle')?.getAttribute('aria-label') || '',
          canvasAria: document.querySelector('.temple-minimap canvas')?.getAttribute('aria-label') || '',
        }));
        assert.ok(/Expand map|Collapse map/.test(mmInfo.toggleAria), `Minimap toggle must use neutral Expand/Collapse map, got: ${mmInfo.toggleAria}`);
        assert.ok(!/\b(tap|click)\b/i.test(mmInfo.toggleAria), `Minimap toggle must not say tap/click: ${mmInfo.toggleAria}`);
        assert.ok(!/\bclick\b/i.test(mmInfo.canvasAria) && /arrow keys/i.test(mmInfo.canvasAria), `Minimap canvas aria must be neutral + arrow keys, got: ${mmInfo.canvasAria}`);
        await ctx.close();
      }

      // (b) Wide coarse-pointer tablet (1024x768, hasTouch: true) -> MUST show touch wording in Keilim Studio!
      {
        const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });
        await ctx.addInitScript(() => { try { window.localStorage.setItem('mikdash_walkthrough_v1', 'done'); } catch {} });
        const page = await ctx.newPage();
        page.setDefaultTimeout(60_000);
        page.on('pageerror', (err) => errors.push(`wide-touch [pageerror]: ${err.message}`));
        await page.goto(`${url}?era=bayis_shlishi&quality=low&deterministic=1&autoplay=0&lang=en`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
        await page.evaluate(async () => {
          const app = window.__TEMPLE_APP__;
          await app.ready;
          await app.openKeilimStudio('kiyor', 0);
        });
        await page.waitForSelector('.ki-overlay:not([hidden])');
        await page.waitForSelector('[data-ki-hint]', { state: 'visible' });
        const wideTouchHint = await page.textContent('[data-ki-hint]');
        assert.ok(/Pinch/i.test(wideTouchHint) && /Tap/i.test(wideTouchHint), `Wide touchscreen (1024x768 coarse pointer) must show touch wording, got: ${wideTouchHint}`);
        await ctx.close();
      }

      // (c) High-quality Desktop 1280x800 3D Visual Verification & Review Screenshots (Kotel, Southern Steps, Kiyor open_box & overturned_pot)!
      {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
        await ctx.addInitScript(() => { try { window.localStorage.setItem('mikdash_walkthrough_v1', 'done'); } catch {} });
        const page = await ctx.newPage();
        page.setDefaultTimeout(90_000);
        page.on('pageerror', (err) => errors.push(`visual-3d [pageerror]: ${err.message}`));
        page.on('console', (msg) => {
          if (msg.type() === 'error') errors.push(`visual-3d [console.error]: ${msg.text()}`);
        });

        await page.goto(`${url}?era=bayis_shlishi&quality=high&hud=hidden&deterministic=1&autoplay=0&lang=en`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));

        // 1. Kotel (Western Wall) close-up with existing Herodian platform enabled (raking golden afternoon light!).
        const kotelMidX = (mount.robinson[0] + mount.wilson[0]) * 0.5;
        const kotelMidZ = (mount.robinson[1] + mount.wilson[1]) * 0.5;
        const kotelY = levels.barclaySill + 4.5; // ~ -12.6 m (eye-level above Kotel Plaza!)
        await page.evaluate(async ({ wx, wz, wy }) => {
          const app = window.__TEMPLE_APP__;
          await app.ready;
          await app.setExistingPlatform(true);
          app.setSolarHour(15.4);
          // Place camera 16 m west of Kotel wall face, angled ~35 deg northeast to graze drafted margins!
          app.setCamera([wx - 16, wy + 2.2, wz + 11], [wx, wy + 4.8, wz - 6], 46);
          await app.renderFrame();
          await app.renderFrame();
        }, { wx: kotelMidX, wz: kotelMidZ, wy: kotelY });

        // Verify the live scene contains our Herodian drafted-margin shader material on `existing-herodian-walls`!
        const wallMatCheck = await page.evaluate(() => {
          const { scene } = window.__TEMPLE_APP__.debugProfileScene();
          const mesh = scene.getObjectByName('existing-herodian-walls');
          if (!mesh || !mesh.material) return { found: false };
          const mat = mesh.material;
          return {
            found: true,
            visible: mesh.visible,
            cacheKey: typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey() : '',
            flagged: Boolean(mat.userData?.tsl?.herodianAshlar),
            roughness: mat.roughness,
          };
        });
        assert.equal(wallMatCheck.found, true, 'existing-herodian-walls mesh must exist when existingPlatform is enabled');
        assert.equal(wallMatCheck.cacheKey, 'tb-herodian-ashlar', 'live existing-herodian-walls must use tb-herodian-ashlar shader');
        assert.equal(wallMatCheck.flagged, true, 'live existing-herodian-walls must carry userData.tsl.herodianAshlar');
        assert.ok(wallMatCheck.roughness >= 0.80, `live Herodian wall roughness must stay matte (>=0.80), got ${wallMatCheck.roughness}`);

        if (saveDir) await page.screenshot({ path: join(saveDir, '01-kotel-herodian-closeup.png') });

        // 2. Southern Wall & Huldah Steps close-up (oblique sun grazing Double & Triple Gate masonry).
        const sX = (mount.doubleGate[0] + mount.tripleGate[0]) * 0.5;
        const sZ = (mount.doubleGate[1] + mount.tripleGate[1]) * 0.5;
        const sY = levels.huldahSill;
        await page.evaluate(async ({ sx, sz, sy }) => {
          const app = window.__TEMPLE_APP__;
          app.setSolarHour(10.2);
          app.setCamera([sx - 18, sy + 2.5, sz + 26], [sx + 4, sy + 5.5, sz], 48);
          await app.renderFrame();
          await app.renderFrame();
        }, { sx: sX, sz: sZ, sy: sY });
        if (saveDir) await page.screenshot({ path: join(saveDir, '02-southern-steps-herodian.png') });

        // 3. Keilim Studio Kiyor — open_box_tosafos (default) + verify card text live!
        await page.evaluate(async () => {
          const app = window.__TEMPLE_APP__;
          app.setHudMode('full');
          await app.setShittah({ kiyorPedestalShape: 'open_box_tosafos' });
          await app.openKeilimStudio('kiyor', 0);
          await app.renderFrame();
          await app.renderFrame();
        });
        await page.waitForSelector('.ki-overlay:not([hidden])');
        const kanoBoxText = await page.textContent('[data-ki-part-card="kano"]');
        assert.ok(/Open-Topped Box/i.test(kanoBoxText) && !/Catchment/i.test(kanoBoxText), `Studio kano card should reflect open_box_tosafos without Catchment Ring, got: ${kanoBoxText}`);
        if (saveDir) await page.screenshot({ path: join(saveDir, '03-kiyor-open-box.png') });

        // 4. Keilim Studio Kiyor — overturned_pot_tosafos + verify card text live!
        await page.evaluate(async () => {
          const app = window.__TEMPLE_APP__;
          await app.setShittah({ kiyorPedestalShape: 'overturned_pot_tosafos' });
          await app.renderFrame();
          await app.renderFrame();
        });
        const kanoPotText = await page.textContent('[data-ki-part-card="kano"]');
        assert.ok(/Overturned Hollow Pot/i.test(kanoPotText) && !/Catchment/i.test(kanoPotText), `Studio kano card should reflect overturned_pot_tosafos without Catchment Ring, got: ${kanoPotText}`);
        if (saveDir) await page.screenshot({ path: join(saveDir, '04-kiyor-overturned-pot.png') });

        await ctx.close();
      }
      console.log('  PASS  Pointer-aware copy (narrow mouse, wide touch, convertible live switch, minimap) and live 3D visual checks!');
    } finally {
      await browser.close();
    }

    assert.deepEqual(errors, [], `Uncaught errors during live browser checks:\n${errors.join('\n')}`);
  });
}

const geoCtx = await runModuleChecks();
await runBrowserChecks(geoCtx);
console.log('PASS  All Track 11B-2 Herodian shader, Kiyor Tosafos 22a, and P6 boot/pointer UI checks passed!');
