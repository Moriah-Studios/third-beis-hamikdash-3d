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
import * as TWG from 'three/webgpu';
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
    assert.equal(fakeShader.uniforms.uTbHerodianDetail, shadersMod.SHARED_DETAIL_MAPS.herodianDetail, 'Herodian detail uniform must bind directly to SHARED_DETAIL_MAPS.herodianDetail (active on low/medium/high/ultra, bypass only ultra_low)');
    const sceneSrc = readFileSync('src/engine/scene.ts', 'utf8');
    assert.ok(sceneSrc.includes("SHARED_DETAIL_MAPS.herodianDetail.value = preset === 'ultra_low' ? 0 : 1"), 'scene.ts must enable herodianDetail on low/medium/high/ultra and bypass only ultra_low');
    assert.ok(fakeShader.fragmentShader.includes('fwidth('), 'compiled Herodian fragment shader must use analytical fwidth() AA');
    assert.ok(fakeShader.fragmentShader.includes('tbEvalHerodianAshlar('), 'compiled Herodian fragment shader must evaluate procedural coursing & drafted margins');
    assert.ok(fakeShader.fragmentShader.includes('tbHViewT') && fakeShader.fragmentShader.includes('tbHViewB'), 'compiled Herodian fragment shader must perturb normals strictly in view-space wall tangent frame');
    assert.ok(fakeShader.fragmentShader.includes('textureGrad(') && fakeShader.fragmentShader.includes('tbHGrainUv'), 'compiled Herodian fragment shader must sample joint-free interior limestone grain via textureGrad');
    assert.ok(!fakeShader.fragmentShader.includes('texture2D( normalMap, vNormalMapUv )'), 'compiled Herodian fragment shader must replace USE_NORMALMAP_TANGENTSPACE normalMap lookup so old 4x8 photo seams never ghost through Herodian blocks');
    assert.ok(fakeShader.fragmentShader.includes('uTbHerodianDetail'), 'compiled Herodian fragment shader must gate on uTbHerodianDetail for low-tier bypass');
    // M4 + M5: seam-free procedural fallback (no painted brick-grid sampling) + non-mirrored grain UV + exact 0.130/0.055 gradient scale.
    assert.ok(fakeShader.fragmentShader.includes('tbHProcFallback') && fakeShader.fragmentShader.includes('vec4( 0.5, 0.5, 1.0, 1.0 )'), 'M4: GLSL shader must neutralize painted brick normalMap/map during procedural fallback');
    assert.ok(!fakeShader.fragmentShader.includes('vec2 tri = 1.0 - abs(fract('), 'M5: GLSL grain UV must be non-mirrored to preserve tangent-space normal handedness');
    assert.ok(fakeShader.fragmentShader.includes('vec2(0.130 / 3.7, 0.055 / 1.14)'), 'M5: GLSL grain gradient scale must match [0.24..0.76]/4=0.130 and [0.28..0.72]/8=0.055');

    // M3 + M4 + M5 WebGPU TSL parity: single evaluation per fragment, low-tier hActive <= 0.01 early-out,
    // zero WGSL reserved keyword `active`, non-mirrored UV, procedural fallback, and +1.00 tangent alignment with applyBoxUV.
    const tslSrc = readFileSync('src/materials/tslShaders.ts', 'utf8');
    assert.ok(tslSrc.includes('fn herodianAshlarEval(') && tslSrc.includes('if (hActive <= 0.01)'), 'M3: TSL must use single-eval herodianAshlarEval with immediate hActive <= 0.01 bypass');
    assert.ok(!/fn\s+herodianAshlarEval\s*\([^)]*\bactive\s*:/.test(tslSrc), 'M3 (High): WGSL must NEVER declare reserved keyword parameter `active`');
    assert.equal((tslSrc.match(/herodianAshlarEval\(/g) || []).length, 2, 'M3: herodianAshlarEval must appear exactly once in definition and once in createMacroStandardMaterial');
    assert.ok(!tslSrc.includes('herodianAshlarMetrics(') && !tslSrc.includes('herodianAshlarColorMod(') && !tslSrc.includes('herodianAshlarRelief('), 'M3: legacy 4x split WGSL wrappers must be removed');
    assert.ok(tslSrc.includes('vec2(0.130 / 3.7, 0.055 / 1.14)') && !tslSrc.includes('let tri = vec2f(1.0) - abs(fract('), 'M5: TSL grain UV must match non-mirrored GLSL UV and exact 0.130/0.055 gradient scale');
    assert.ok(fakeShader.fragmentShader.includes('vec3(tbWorldN.z, 0.0, -tbWorldN.x)') && fakeShader.fragmentShader.includes('cross(tbWorldN, tbHWallT)'), 'M5: GLSL wall tangent must match applyBoxUV right-handed frame (+1.00)');
    assert.ok(tslSrc.includes('vec3(hWallN.z, float(0), hWallN.x.negate())') && tslSrc.includes('cross(hWallN, hWallT)'), 'M5: TSL wall tangent must match applyBoxUV right-handed frame (+1.00)');

    // M5 mathematical proof on real applyBoxUV rendered triangles across all 4 cardinal wall faces:
    // dot(grainTangent, boxUvTangent) === +1.00 and dot(grainBitangent, boxUvBitangent) === +1.00!
    {
      const box = texturesMod.applyBoxUV(new THREE.BoxGeometry(10, 6, 10), texturesMod.TILE_METERS.jerusalemLimestone);
      const pos = box.getAttribute('position');
      const uvAttr = box.getAttribute('uv');
      const seenNormals = new Set();
      const [p0, p1, p2, e1, e2, n] = Array.from({ length: 6 }, () => new THREE.Vector3());
      for (let i = 0; i < pos.count; i += 3) {
        p0.fromBufferAttribute(pos, i);
        p1.fromBufferAttribute(pos, i + 1);
        p2.fromBufferAttribute(pos, i + 2);
        e1.subVectors(p1, p0);
        e2.subVectors(p2, p0);
        n.crossVectors(e1, e2).normalize();
        if (Math.abs(n.y) > 0.5) continue; // vertical walls only
        const du1 = uvAttr.getX(i + 1) - uvAttr.getX(i);
        const dv1 = uvAttr.getY(i + 1) - uvAttr.getY(i);
        const du2 = uvAttr.getX(i + 2) - uvAttr.getX(i);
        const dv2 = uvAttr.getY(i + 2) - uvAttr.getY(i);
        const det = du1 * dv2 - dv1 * du2;
        assert.ok(Math.abs(det) > 1e-8, 'vertical wall triangle must have non-degenerate UV');
        const boxT = new THREE.Vector3().addScaledVector(e1, dv2 / det).addScaledVector(e2, -dv1 / det).normalize();
        const boxB = new THREE.Vector3().addScaledVector(e1, -du2 / det).addScaledVector(e2, du1 / det).normalize();
        const shaderT = new THREE.Vector3(n.z, 0, -n.x).normalize();
        const shaderB = new THREE.Vector3().crossVectors(n, shaderT).normalize();
        const dotT = shaderT.dot(boxT);
        const dotB = shaderB.dot(boxB);
        assert.ok(Math.abs(dotT - 1.0) < 1e-5, `M5: wall normal (${n.x},${n.y},${n.z}) grain tangent dot must be +1.00, got ${dotT}`);
        assert.ok(Math.abs(dotB - 1.0) < 1e-5, `M5: wall normal (${n.x},${n.y},${n.z}) grain bitangent dot must be +1.00, got ${dotB}`);
        seenNormals.add(`${Math.round(n.x)},${Math.round(n.z)}`);
      }
      assert.equal(seenNormals.size, 4, 'M5: must verify all 4 cardinal walls (South, North, East, West)');
      box.dispose();
    }

    // Verify WebGPU TSL parity (0 fallbacks) AND compile real WGSL via WGSLNodeBuilder to prove:
    //  - 0 reserved WGSL `active` parameter
    //  - EXACTLY 1 runtime call to `herodianAshlarEval(` per fragment (total occurrences = 2: 1 def + 1 call)
    const bridge = tslMod.createTslSceneBridge({ skyUniforms: {} });
    const testMesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 1), hooked);
    const upgradedScene = new THREE.Scene();
    upgradedScene.add(testMesh);
    bridge.upgradeObject(upgradedScene);
    const tslMat = testMesh.material;
    assert.ok(tslMat && tslMat !== hooked, 'upgradeObject must upgrade tb-herodian-ashlar into a TSL node material');
    assert.ok(!tslMat.userData?.tslFallback, 'WebGPU TSL Herodian upgrade must incur 0 tslFallback');
    assert.equal(bridge.upgradedCount, 1, 'TSL bridge must register the upgraded Herodian material');
    assert.ok(tslMat.colorNode && tslMat.normalNode && tslMat.roughnessNode, 'TSL Herodian material must attach colorNode, normalNode, and roughnessNode');
    {
      const stubRenderer = new TWG.WebGPURenderer({ canvas: { width: 64, height: 64, style: {}, addEventListener() {}, removeEventListener() {} } });
      stubRenderer._bindings = { getSharedBindGroup: (g) => g };
      const wgslBuilder = stubRenderer.backend.createNodeBuilder(testMesh, stubRenderer);
      wgslBuilder.camera = new THREE.PerspectiveCamera();
      wgslBuilder.scene = upgradedScene;
      wgslBuilder.build();
      const emittedWgsl = wgslBuilder.fragmentShader;
      assert.ok(!/fn\s+herodianAshlarEval\s*\([^)]*\bactive\s*:/.test(emittedWgsl), 'M3 (High): emitted WGSL must not contain reserved keyword `active`');
      const wgslOcc = (emittedWgsl.match(/herodianAshlarEval\s*\(/g) || []).length;
      assert.equal(wgslOcc, 2, `M3: emitted WGSL must have exactly 1 def + 1 single call to herodianAshlarEval (expected 2 occurrences, got ${wgslOcc})`);
      assert.ok(emittedWgsl.includes('tbHFwSY = clamp( fwidth( tbHWorldSY )'), 'M3: emitted WGSL must evaluate fwidth(tbHWorldSY) in uniform control flow');
    }
    baseStone.dispose();
    testMesh.geometry.dispose();
    bridge.dispose();

    // Verify monumental TILE_METERS.jerusalemLimestone (11.5 × 9.2 m) and existingPlatform.ts integration + M6 pre-Herodian East Wall separation.
    assert.deepEqual([...texturesMod.TILE_METERS.jerusalemLimestone], [11.5, 9.2], 'TILE_METERS.jerusalemLimestone must stay at monumental [11.5, 9.2] m');
    const existingSrc = readFileSync('src/builders/existingPlatform.ts', 'utf8');
    assert.ok(existingSrc.includes('addHerodianDraftedAshlar('), 'existingPlatform.ts must apply addHerodianDraftedAshlar to retaining walls');
    assert.ok(/HERODIAN_TILE\b[\s\S]{0,60}TILE_METERS\.jerusalemLimestone/.test(existingSrc), 'existingPlatform.ts must bind HERODIAN_TILE to TILE_METERS.jerusalemLimestone');
    assert.ok(!/tile:\s*number\s*\|\s*readonly\s*\[number,\s*number\]\s*=\s*4\.8/.test(existingSrc), 'shrunken 4.8 m default tile must be removed from retaining wall helpers');
    const hadDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
    const stub2d = new Proxy(
      {
        createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
        getImageData: (_x, _y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
        createRadialGradient: () => ({ addColorStop: () => {} }),
        createLinearGradient: () => ({ addColorStop: () => {} }),
      },
      { get: (t, k) => (k in t ? t[k] : () => {}) },
    );
    globalThis.document = { createElement: () => ({ width: 128, height: 128, getContext: () => stub2d }) };
    let builtPlatform;
    try {
      builtPlatform = platformMod.buildExistingPlatform(mats);
    } finally {
      if (hadDoc) Object.defineProperty(globalThis, 'document', hadDoc);
      else delete globalThis.document;
    }
    const herodianWallsMesh = builtPlatform.group.getObjectByName('existing-herodian-walls');
    const preHerodianMesh = builtPlatform.group.getObjectByName('existing-preherodian-east-wall');
    assert.ok(herodianWallsMesh && herodianWallsMesh.material?.customProgramCacheKey?.() === 'tb-herodian-ashlar', 'existing-herodian-walls must carry tb-herodian-ashlar');
    assert.ok(preHerodianMesh && preHerodianMesh.material, 'M6: existing-preherodian-east-wall must exist as a separate mesh north of the Straight Joint');
    assert.equal(preHerodianMesh.material.name, 'existing-preherodian-stone', 'M6: pre-Herodian East Wall must use distinct existing-preherodian-stone material');
    assert.ok(!preHerodianMesh.material.userData?.tsl?.herodianAshlar, 'M6: pre-Herodian East Wall must NOT carry Herodian drafted-margin shader');
    assert.ok(preHerodianMesh.material.roughness >= 0.88, 'M6: pre-Herodian East Wall must remain matte');
    const preColor = preHerodianMesh.material.color;
    const preLuma = 0.2126 * preColor.r + 0.7152 * preColor.g + 0.0722 * preColor.b;
    assert.ok(preLuma >= 0.55, `M6: pre-Herodian stone tint linear luminance ${preLuma.toFixed(3)} must stay >= 0.55`);
    assert.equal(preHerodianMesh.userData.sourceId, 'eastern_wall_straight_joint', 'M6: pre-Herodian East Wall must tag eastern_wall_straight_joint');
    builtPlatform.dispose();
    console.log('  PASS  Herodian drafted-margin shader (WebGL2 GLSL + WebGPU TSL 1x/low-tier guard + seam-free fallback + M6 East Wall seam)');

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

    // M2: kiyorSpigots 12-spigot labels & titles must stay mechanism-neutral across all 6 languages
    // so selecting rambam_holding_tank never contradicts the spigots chip with "wheel" wording!
    const spigotsCtrl = shittosMod.SHITTAH_CONTROLS.find((c) => c.key === 'kiyorSpigots');
    assert.ok(spigotsCtrl, 'kiyorSpigots control must exist');
    const wheelWordRe = /(?<![\p{L}])(?:wheel|winch|rueda|torno|roue|treuil|колес\p{L}*|ворот\p{L}*)(?![\p{L}])|ראָד|גלגל/iu;
    assert.ok(!wheelWordRe.test(spigotsCtrl.en.title + ' ' + spigotsCtrl.en.optionA.label), `M2: EN kiyorSpigots must stay mechanism-neutral: ${spigotsCtrl.en.optionA.label}`);
    assert.ok(!wheelWordRe.test(spigotsCtrl.he.title + ' ' + spigotsCtrl.he.optionA.label), `M2: HE kiyorSpigots must stay mechanism-neutral: ${spigotsCtrl.he.optionA.label}`);
    checkPureHebrew(spigotsCtrl.he.optionA.label + spigotsCtrl.he.optionA.description + spigotsCtrl.he.optionB.description, 'shittos.he.kiyorSpigots');
    const spigotsDiff = diffMod.diffShittahOptions(
      { ...defaultsMod.DEFAULT_SHITTAH, kiyorSpigots: 'ben_katin_12' },
      { ...defaultsMod.DEFAULT_SHITTAH, kiyorSpigots: 'original_2' },
      'rambam_yechezkel',
      'malbim',
    ).rows.find((d) => d.key === 'kiyorSpigots');
    assert.ok(spigotsDiff && !wheelWordRe.test(spigotsDiff.deltaEn + ' ' + spigotsDiff.deltaHe), `M2: shittahDiff kiyorSpigots must stay mechanism-neutral: ${spigotsDiff?.deltaEn}`);
    for (const [lng, title, optA] of [
      ['es', locales.es.LOCALE_ES.shittahControls.kiyorSpigots.title, locales.es.LOCALE_ES.shittahControls.kiyorSpigots.options.ben_katin_12],
      ['fr', locales.fr.LOCALE_FR.shittahControls.kiyorSpigots.title, locales.fr.LOCALE_FR.shittahControls.kiyorSpigots.options[0]],
      ['ru', locales.ru.LOCALE_RU.shittahControls.kiyorSpigots.title, locales.ru.LOCALE_RU.shittahControls.kiyorSpigots.options.ben_katin_12],
      ['yi', locales.yi.LOCALE_YI.shittahControls.kiyorSpigots.title, locales.yi.LOCALE_YI.shittahControls.kiyorSpigots.options[0]],
    ]) {
      assert.ok(!wheelWordRe.test(title + ' ' + optA), `M2: ${lng} kiyorSpigots must stay mechanism-neutral: ${title} / ${optA}`);
      if (lng === 'yi') checkPureHebrew(title + optA + locales.yiData.YI_SHITTAH_SUMMARIES.kiyorSpigots.join(''), 'yi.kiyorSpigots');
    }

    // L1 + M2 + M7: Load Kiyor directly via createKeilimInspector (NO optional skip!) and assert unconditionally on
    // `loaded.kli` and `loaded.parts` across pedestal readings, Rambam holding reservoir, and legacy canonicalization.
    const studioInspector = inspectorMod.createKeilimInspector(mats, { localClippingEnabled: false });
    try {
      // 1. Default open_box_tosafos + rashi_winch_wheel
      inspectorMod.setKeilimStudioShittah({ ...defaultsMod.DEFAULT_SHITTAH, kiyorPedestalShape: 'open_box_tosafos', kiyorSpigots: 'ben_katin_12', kiyorMuchni: 'rashi_winch_wheel' });
      const loadedBox = studioInspector.load('kiyor');
      const kanoBox = loadedBox.parts.find((p) => p.id === 'kano');
      const basinCard = loadedBox.parts.find((p) => p.id === 'kiyor_basin');
      const wheelCard = loadedBox.parts.find((p) => p.id === 'muchni');
      assert.ok(kanoBox && basinCard && wheelCard, 'L1: loaded Kiyor parts must include kano, kiyor_basin, and muchni');
      assert.ok(!/Catchment|trough|ניקוז/i.test(kanoBox.name.en + kanoBox.detail.en + kanoBox.name.he + kanoBox.detail.he), 'L1: Studio kano card must not mention Catchment Ring / marble trough');
      assert.ok(/Open-Topped Box/i.test(kanoBox.name.en) && /Tosafos/i.test(kanoBox.detail.en) && /illustrative/i.test(kanoBox.detail.en), 'L1: Studio kano card must show Open-Topped Box, cite Tosafos, and label illustrative');
      assert.ok(/illustrative/i.test(basinCard.detail.en), 'L1: Studio kiyor_basin card must carry main-card illustrative qualification');
      assert.ok(/Pulley Wheel/i.test(wheelCard.name.en), 'L1: rashi_winch_wheel reading must show Pulley Wheel part metadata');
      checkPureHebrew(kanoBox.name.he + kanoBox.detail.he + kanoBox.citation.he, 'studio.kano.box.he');
      checkPureHebrew(basinCard.name.he + basinCard.detail.he + basinCard.citation.he, 'studio.kiyor_basin.he');

      // 2. overturned_pot_tosafos + rambam_holding_tank (M2!)
      inspectorMod.setKeilimStudioShittah({ ...defaultsMod.DEFAULT_SHITTAH, kiyorPedestalShape: 'overturned_pot_tosafos', kiyorSpigots: 'ben_katin_12', kiyorMuchni: 'rambam_holding_tank' });
      const loadedTank = studioInspector.load('kiyor');
      const kanoPot = loadedTank.parts.find((p) => p.id === 'kano');
      const tankCard = loadedTank.parts.find((p) => p.id === 'muchni');
      assert.ok(kanoPot && tankCard, 'L1/M2: loaded Kiyor holding-tank parts must include kano and muchni');
      assert.ok(/Overturned Hollow Pot/i.test(kanoPot.name.en) && /Tosafos/i.test(kanoPot.detail.en) && /illustrative/i.test(kanoPot.detail.en), 'L1: overturned_pot_tosafos card must describe overturned hollow pot per Tosafos');
      assert.ok(!/Wheel 3½|Pulley Wheel/i.test(loadedTank.kli.measure.en + ' ' + loadedTank.kli.subtitle.en + ' ' + tankCard.name.en + ' ' + tankCard.measure.en), 'M2: rambam_holding_tank must NEVER show Wheel 3½ or Pulley Wheel');
      assert.ok(/holding reservoir/i.test(loadedTank.kli.measure.en) && /Holding Reservoir/i.test(tankCard.name.en), 'M2: rambam_holding_tank must show reservoir-specific measure and part metadata');
      assert.ok(!/גלגל/.test(loadedTank.kli.measure.he + ' ' + tankCard.name.he), 'M2: rambam_holding_tank HE must not call reservoir a wheel');
      checkPureHebrew(loadedTank.kli.measure.he + loadedTank.kli.subtitle.he + loadedTank.kli.summary.he, 'studio.kiyor.rambam_holding_tank.he');
      checkPureHebrew(kanoPot.name.he + kanoPot.detail.he + tankCard.name.he + tankCard.measure.he + tankCard.detail.he + tankCard.citation.he, 'studio.kiyor.pot_tank.he');

      // 3. M7: Legacy kiyorPedestalShape canonicalization via canonicalizeShittah & setKeilimStudioShittah!
      const canonLegacy = defaultsMod.canonicalizeShittah({ kiyorPedestalShape: 'inverted_bell_rim' });
      assert.equal(canonLegacy.kiyorPedestalShape, 'overturned_pot_tosafos', 'M7: canonicalizeShittah must map inverted_bell_rim -> overturned_pot_tosafos');
      assert.equal(defaultsMod.canonicalizeShittah({ kiyorPedestalShape: 'flared_trumpet' }).kiyorPedestalShape, 'open_box_tosafos', 'M7: canonicalizeShittah must map flared_trumpet -> open_box_tosafos');
      assert.equal(defaultsMod.canonicalizeShittah({ kiyorPedestalShape: 'cylindrical_column' }).kiyorPedestalShape, 'open_box_tosafos', 'M7: canonicalizeShittah must map cylindrical_column -> open_box_tosafos');
      inspectorMod.setKeilimStudioShittah({ ...defaultsMod.DEFAULT_SHITTAH, kiyorPedestalShape: 'inverted_bell_rim' });
      const loadedLegacy = studioInspector.load('kiyor');
      assert.ok(/Overturned Hollow Pot/i.test(loadedLegacy.parts.find((p) => p.id === 'kano').name.en), 'M7: setKeilimStudioShittah must canonicalize legacy inverted_bell_rim');
    } finally {
      studioInspector.dispose();
      mats.dispose();
    }

    // M8: Verify all 4 non-EN/HE locale overlay packs translate ALL updated Kiyor Studio cards & parts cleanly!
    const overlayPacks = {
      es: await vite.ssrLoadModule('/src/data/locales/esContent.ts'),
      fr: await vite.ssrLoadModule('/src/data/locales/frContent.ts'),
      ru: await vite.ssrLoadModule('/src/data/locales/ruContent.ts'),
      yi: await vite.ssrLoadModule('/src/data/locales/yiContent.ts'),
    };
    for (const [lng, mod] of Object.entries(overlayPacks)) {
      const pack = mod.LOCALE_CONTENT;
      for (const cardKey of ['kiyor', 'kiyor:two_dadim', 'kiyor:rambam_holding_tank']) {
        const c = pack.keilimCards?.[cardKey];
        assert.ok(c?.subtitle && c?.measure && c?.summary && c?.citation, `M8: ${lng} missing keilimCards['${cardKey}'] fields`);
        checkCleanText(c.subtitle + ' ' + c.measure + ' ' + c.summary, `M8.${lng}.keilimCards.${cardKey}`);
        if (lng === 'yi') checkPureHebrew((c.title || '') + c.subtitle + c.measure + c.summary + c.citation, `M8.yi.keilimCards.${cardKey}`);
      }
      for (const partKey of ['kano', 'kano:overturned_pot_tosafos', 'kiyor_basin', 'dadim', 'dadim:original_2', 'muchni', 'muchni:rambam_holding_tank']) {
        const p = pack.keilimParts?.[partKey];
        assert.ok(p?.name && p?.measure && p?.detail && p?.citation, `M8: ${lng} missing keilimParts['${partKey}'] fields`);
        checkCleanText(p.name + ' ' + p.measure + ' ' + p.detail, `M8.${lng}.keilimParts.${partKey}`);
        if (lng === 'yi') checkPureHebrew(p.name + p.measure + p.detail + p.citation, `M8.yi.keilimParts.${partKey}`);
      }
      assert.ok(!/Wheel 3½|Pulley Wheel|רועד|ראָד/i.test(pack.keilimCards['kiyor:rambam_holding_tank'].measure + ' ' + pack.keilimParts['muchni:rambam_holding_tank'].name), `M2/M8: ${lng} rambam_holding_tank must not call reservoir a wheel`);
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
      // 3A-0. H1 Early-Boot Base-Only CSS Resilience (hold ONLY deferred HUD main.css, NEVER block base.css!)
      //       Proves webglcontextlost handler is registered BEFORE awaiting hudStylesTask!
      // ---------------------------------------------------------------------
      {
        const indexHtml = readFileSync('dist/index.html', 'utf8');
        const baseCssMatch = indexHtml.match(/href="\.\/assets\/(main-[^"]+\.css)"/);
        assert.ok(baseCssMatch, 'H1: could not locate base CSS href in dist/index.html');
        const baseCssFile = baseCssMatch[1];

        const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });
        await ctx.addInitScript(() => { try { window.localStorage.setItem('mikdash_walkthrough_v1', 'done'); } catch {} });
        const page = await ctx.newPage();
        page.setDefaultTimeout(30_000);
        page.on('pageerror', (err) => errors.push(`H1-early-boot [pageerror]: ${err.message}`));

        let heldHudCssCount = 0;
        let baseCssLoaded = false;
        let releaseHudCss = null;
        await page.route(/\/assets\/main-[^/]+\.css$/, async (route) => {
          const reqUrl = route.request().url();
          if (reqUrl.endsWith(`/${baseCssFile}`)) {
            baseCssLoaded = true;
            await route.continue();
          } else {
            heldHudCssCount++;
            await new Promise((resolve) => { releaseHudCss = resolve; });
            await route.abort().catch(() => {});
          }
        });

        await page.goto(`${url}?lang=en&quality=ultra_low&autoplay=0`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#app canvas', { timeout: 20_000 });
        await page.waitForFunction(() => Boolean(document.querySelector('#app canvas')), { timeout: 20_000 });
        // Give boot() a brief tick to reach `await Promise.all([..., hudStylesTask])` while HUD main.css is held!
        await page.waitForTimeout(300);
        assert.equal(baseCssLoaded, true, 'H1: base.css from dist/index.html must load normally');
        assert.ok(heldHudCssCount >= 1, 'H1: deferred HUD main.css request must be intercepted and held pending');

        // Dispatch webglcontextlost while deferred main.css is STILL pending (never resolved)!
        await page.evaluate(() => {
          const canvas = document.querySelector('#app canvas');
          if (!canvas) throw new Error('Missing #app canvas');
          canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
        });
        await page.waitForSelector('#webgl-lost-banner', { timeout: 6_000 });

        const earlyCheck = await page.evaluate(() => {
          const banner = document.getElementById('webgl-lost-banner');
          const loader = document.getElementById('loader');
          if (!banner || !loader) return { ok: false, reason: 'missing banner or loader' };
          const zBanner = Number(getComputedStyle(banner).zIndex);
          const zLoader = Number(getComputedStyle(loader).zIndex);
          const btns = [...banner.querySelectorAll('button')];
          const issues = [];
          if (document.body.classList.contains('is-ready')) issues.push('expected body:not(.is-ready) during early boot');
          if (zLoader !== 60) issues.push(`base.css not applied: #loader z-index=${zLoader}`);
          if (zBanner < 66) issues.push(`#webgl-lost-banner z-index=${zBanner} < 66 under base.css only`);
          if (btns.length !== 2) issues.push(`expected 2 recovery buttons, got ${btns.length}`);
          for (const [i, b] of btns.entries()) {
            const r = b.getBoundingClientRect();
            const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
            if (!hit || (hit !== b && !b.contains(hit))) issues.push(`early btn[${i}] blocked by ${hit?.tagName}#${hit?.id}`);
          }
          return { ok: issues.length === 0, issues };
        });
        assert.equal(earlyCheck.ok, true, `H1 early-boot base-only CSS failed: ${(earlyCheck.issues || [earlyCheck.reason]).join('; ')}`);
        if (releaseHudCss) releaseHudCss();
        await page.unrouteAll({ behavior: 'ignoreErrors' });
        await ctx.close();
        console.log('  PASS  H1 early-boot WebGL context loss shows clickable #webgl-lost-banner with base.css only while deferred main.css is withheld!');
      }

      // ---------------------------------------------------------------------
      // 3A. Boot-state WebGL Recovery Banner (P6-01, P6-02 & H2) across 6 langs × 4 viewports (24 cells)
      //     + coexistence with #sw-update-banner + live lang switch + H2 Enter key test + focus restore
      // ---------------------------------------------------------------------
      console.log('3/4 Live Chromium P6-01/P6-02/H2: boot-state WebGL recovery banner (6 langs × 4 viewports + SW coexistence + Enter key + focus restore)...');
      const LANGS = ['en', 'he', 'yi', 'fr', 'ru', 'es'];
      const GROUPS = [
        { coarse: false, startLang: 'en', viewports: [{ tag: 'desktop-1280x800', width: 1280, height: 800 }] },
        {
          coarse: true,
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

        // H2: Real keyboard Enter on focused Reload, Ultra-Low, and SW-update buttons must activate the button
        // natively and NEVER trigger the loader's global Enter shortcut (body must remain :not(.is-ready))!
        if (!grp.coarse) {
          for (const targetSel of ['#webgl-lost-banner button:nth-of-type(1)', '#webgl-lost-banner button:nth-of-type(2)', '#sw-update-banner']) {
            await page.evaluate((sel) => {
              window.__h2Activated = false;
              const el = document.querySelector(sel);
              if (!(el instanceof HTMLElement)) throw new Error(`H2 missing ${sel}`);
              const intercept = (ev) => {
                window.__h2Activated = true;
                ev.preventDefault();
                ev.stopImmediatePropagation();
              };
              el.addEventListener('click', intercept, { capture: true, once: true });
              el.focus();
            }, targetSel);
            await page.keyboard.press('Enter');
            const h2Res = await page.evaluate(() => ({
              activated: Boolean(window.__h2Activated),
              enteredScene: document.body.classList.contains('is-ready'),
            }));
            assert.equal(h2Res.activated, true, `H2: Enter on focused ${targetSel} must natively click the button`);
            assert.equal(h2Res.enteredScene, false, `H2: Enter on focused ${targetSel} must NOT enter the scene via loader shortcut`);
          }
          console.log('  PASS  H2 keyboard Enter activates focused #webgl-lost-banner & #sw-update-banner buttons without loader shortcut hijack!');
        }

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

        // Verify the live scene contains our Herodian drafted-margin shader on `existing-herodian-walls`
        // AND our distinct non-Herodian pre-Herodian East Wall on `existing-preherodian-east-wall` (M6)!
        const wallMatCheck = await page.evaluate(() => {
          const { scene } = window.__TEMPLE_APP__.debugProfileScene();
          const mesh = scene.getObjectByName('existing-herodian-walls');
          const pre = scene.getObjectByName('existing-preherodian-east-wall');
          if (!mesh || !mesh.material) return { found: false };
          const mat = mesh.material;
          return {
            found: true,
            visible: mesh.visible,
            cacheKey: typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey() : '',
            flagged: Boolean(mat.userData?.tsl?.herodianAshlar),
            roughness: mat.roughness,
            preFound: Boolean(pre && pre.material),
            preName: pre?.material?.name || '',
            preFlagged: Boolean(pre?.material?.userData?.tsl?.herodianAshlar),
          };
        });
        assert.equal(wallMatCheck.found, true, 'existing-herodian-walls mesh must exist when existingPlatform is enabled');
        assert.equal(wallMatCheck.cacheKey, 'tb-herodian-ashlar', 'live existing-herodian-walls must use tb-herodian-ashlar shader');
        assert.equal(wallMatCheck.flagged, true, 'live existing-herodian-walls must carry userData.tsl.herodianAshlar');
        assert.ok(wallMatCheck.roughness >= 0.80, `live Herodian wall roughness must stay matte (>=0.80), got ${wallMatCheck.roughness}`);
        assert.equal(wallMatCheck.preFound, true, 'M6: live existing-preherodian-east-wall mesh must exist');
        assert.equal(wallMatCheck.preName, 'existing-preherodian-stone', 'M6: live pre-Herodian East Wall must use existing-preherodian-stone');
        assert.equal(wallMatCheck.preFlagged, false, 'M6: live pre-Herodian East Wall must NOT use Herodian drafted-margin shader');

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

        // 4. Keilim Studio Kiyor — M7 legacy canonicalization (`inverted_bell_rim` -> `overturned_pot_tosafos`) + chip highlight!
        await page.evaluate(async () => {
          const app = window.__TEMPLE_APP__;
          await app.setShittah({ kiyorPedestalShape: 'inverted_bell_rim' });
          await app.renderFrame();
          await app.renderFrame();
        });
        const legacyChipCheck = await page.evaluate(() => {
          const c0 = document.querySelector('[data-ki-shittah="kiyorPedestalShape"][data-ki-shittah-opt="0"]');
          const c1 = document.querySelector('[data-ki-shittah="kiyorPedestalShape"][data-ki-shittah-opt="1"]');
          return {
            c0Pressed: c0?.getAttribute('aria-pressed'),
            c1Pressed: c1?.getAttribute('aria-pressed'),
            kanoText: document.querySelector('[data-ki-part-card="kano"]')?.textContent || '',
          };
        });
        assert.equal(legacyChipCheck.c0Pressed, 'false', 'M7: legacy inverted_bell_rim must deactivate chip 0');
        assert.equal(legacyChipCheck.c1Pressed, 'true', 'M7: legacy inverted_bell_rim must canonicalize and activate chip 1 (overturned_pot_tosafos)');
        assert.ok(/Overturned Hollow Pot/i.test(legacyChipCheck.kanoText) && !/Catchment/i.test(legacyChipCheck.kanoText), `Studio kano card should reflect overturned_pot_tosafos without Catchment Ring, got: ${legacyChipCheck.kanoText}`);
        if (saveDir) await page.screenshot({ path: join(saveDir, '04-kiyor-overturned-pot.png') });

        // 5. M2 + M8: Live Studio Rambam holding reservoir & 4-locale (es/fr/ru/yi) localization verification!
        await page.evaluate(async () => {
          const app = window.__TEMPLE_APP__;
          await app.setShittah({ kiyorPedestalShape: 'overturned_pot_tosafos', kiyorMuchni: 'rambam_holding_tank' });
          await app.renderFrame();
        });
        for (const [lng, expectKano, expectMuchni] of [
          ['es', /Olla hueca invertida/i, /Depósito de reserva/i],
          ['fr', /Marmite creuse renversée/i, /Réservoir de retenue/i],
          ['ru', /Перевёрнутый полый котёл/i, /Накопительный резервуар/i],
          ['yi', /איבערגעדרייטער פּוסטער טאָפּ/, /וואַסער־טאַנק/],
        ]) {
          await page.evaluate(async (targetLang) => {
            await window.__TEMPLE_APP__.setLanguage(targetLang);
          }, lng);
          await page.waitForFunction(({ targetLang, exp }) => {
            const kano = document.querySelector('[data-ki-part-card="kano"]')?.textContent || '';
            return new RegExp(exp, 'i').test(kano) && document.documentElement.lang === targetLang;
          }, { targetLang: lng, exp: expectKano.source });
          const locDom = await page.evaluate(() => ({
            measure: document.querySelector('.ki-measure-pill')?.textContent || '',
            subtitle: document.querySelector('.ki-subtitle')?.textContent || '',
            summary: document.querySelector('.ki-kli-summary')?.textContent || '',
            kano: document.querySelector('[data-ki-part-card="kano"]')?.textContent || '',
            muchni: document.querySelector('[data-ki-part-card="muchni"]')?.textContent || '',
          }));
          assert.match(locDom.kano, expectKano, `M8 (${lng}): kano must render localized overturned pot label`);
          assert.match(locDom.muchni, expectMuchni, `M2/M8 (${lng}): muchni must render localized Rambam holding reservoir label`);
          assert.ok(!/Wheel 3½|Pulley Wheel|Overturned Hollow Pot|Holding Reservoir/i.test(locDom.measure + ' ' + locDom.subtitle + ' ' + locDom.summary + ' ' + locDom.kano + ' ' + locDom.muchni), `M8 (${lng}): must have zero English fallback in Studio Kiyor UI`);
          if (lng === 'yi') {
            checkPureHebrew(locDom.measure + locDom.subtitle + locDom.summary + locDom.kano + locDom.muchni, 'M8.yi.liveStudio');
          }
        }

        await ctx.close();
      }
      console.log('  PASS  Pointer-aware copy (narrow mouse, wide touch, convertible live switch, minimap) and live 3D visual checks!');
    } finally {
      await browser.close();
    }

    // -----------------------------------------------------------------------
    // 3C. Real Chromium WebGPU Pipeline Validation on `existing-platform-stone [TSL]` (M3 High + Medium!)
    //     Proves WGSL compiles & renders cleanly on Chromium WebGPU with 0 shader/pipeline/GPU validation errors!
    // -----------------------------------------------------------------------
    console.log('5/5 Live Chromium WebGPU validation: Bayis Shlishi + existing-herodian-walls (`herodianAshlarEval`)...');
    const gpuBrowser = await chromium.launch({
      headless: true,
      executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
      args: [
        '--disable-dev-shm-usage',
        '--enable-unsafe-swiftshader',
        '--enable-unsafe-webgpu',
        '--use-angle=vulkan',
        '--disable-gpu-watchdog',
        '--enable-features=Vulkan',
        '--use-vulkan=swiftshader',
        '--disable-gpu-sandbox',
      ],
    });
    const gpuErrors = [];
    try {
      const page = await gpuBrowser.newPage({ viewport: { width: 256, height: 144 }, deviceScaleFactor: 1 });
      page.setDefaultTimeout(180_000);
      page.on('pageerror', (err) => gpuErrors.push(`webgpu [pageerror]: ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error' || /WGSL|GPUValidation|\[Invalid|uncaptured|reserved keyword/i.test(msg.text())) {
          gpuErrors.push(`webgpu [console]: ${msg.text().slice(0, 800)}`);
        }
      });
      await page.addInitScript(() => {
        const list = (window.__gpuValidationErrors = []);
        if (typeof GPUAdapter !== 'undefined' && GPUAdapter.prototype?.requestDevice) {
          const orig = GPUAdapter.prototype.requestDevice;
          GPUAdapter.prototype.requestDevice = async function (...args) {
            const dev = await orig.apply(this, args);
            dev.addEventListener('uncapturederror', ({ error }) => list.push(error.message));
            void dev.lost.then(({ reason, message }) => list.push(`Device lost (${reason}): ${message}`));
            return dev;
          };
        }
      });
      await page.goto(`${url}?renderer=webgpu&force_sw_webgpu=1&era=bayis_shlishi&quality=high&hud=hidden&deterministic=1&autoplay=0&lang=en`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
      const kotelMidX = (mount.robinson[0] + mount.wilson[0]) * 0.5;
      const kotelMidZ = (mount.robinson[1] + mount.wilson[1]) * 0.5;
      const kotelY = levels.barclaySill + 4.5;
      const webgpuCheck = await page.evaluate(async ({ wx, wz, wy }) => {
        const app = window.__TEMPLE_APP__;
        await app.ready;
        const report = await app.getGpuReport();
        await app.setExistingPlatform(true);
        app.setSolarHour(15.4);
        app.setCamera([wx - 16, wy + 2.2, wz + 11], [wx, wy + 4.8, wz - 6], 46);
        const { renderer, scene } = app.debugProfileScene();
        for (let i = 0; i < 2; i++) {
          await app.renderFrame();
          if (renderer.backend?.device?.queue?.onSubmittedWorkDone) {
            await renderer.backend.device.queue.onSubmittedWorkDone();
          }
          await new Promise((r) => requestAnimationFrame(r));
        }
        const walls = scene.getObjectByName('existing-herodian-walls');
        const pre = scene.getObjectByName('existing-preherodian-east-wall');
        return {
          backend: report.activeBackend,
          fallback: report.fallbackReason ?? null,
          wallsMatName: walls?.material?.name || '',
          wallsFallback: Boolean(walls?.material?.userData?.tslFallback),
          preMatName: pre?.material?.name || '',
          deviceErrors: window.__gpuValidationErrors || [],
        };
      }, { wx: kotelMidX, wz: kotelMidZ, wy: kotelY });
      assert.equal(webgpuCheck.backend, 'webgpu', `M3: expected real WebGPU backend, got ${webgpuCheck.backend} (${webgpuCheck.fallback})`);
      assert.ok(webgpuCheck.wallsMatName.includes('[TSL]'), `M3: existing-herodian-walls must render with TSL material on WebGPU, got ${webgpuCheck.wallsMatName}`);
      assert.equal(webgpuCheck.wallsFallback, false, 'M3: existing-herodian-walls must incur 0 tslFallback on WebGPU');
      assert.ok(webgpuCheck.preMatName.includes('existing-preherodian-stone'), `M6: pre-Herodian wall must render on WebGPU, got ${webgpuCheck.preMatName}`);
      assert.deepEqual(webgpuCheck.deviceErrors, [], `M3 (High): WebGPU GPUValidation/WGSL errors on existing-platform-stone:\n${webgpuCheck.deviceErrors.join('\n')}`);
      assert.deepEqual(gpuErrors, [], `M3 (High): WebGPU console/page errors:\n${gpuErrors.join('\n')}`);
      await page.close();
      console.log('  PASS  Live Chromium WebGPU rendered existing-herodian-walls (`herodianAshlarEval`) with 0 WGSL/GPUValidation errors!');
    } finally {
      await gpuBrowser.close();
    }

    assert.deepEqual(errors, [], `Uncaught errors during live browser checks:\n${errors.join('\n')}`);
  });
}

const geoCtx = await runModuleChecks();
await runBrowserChecks(geoCtx);
console.log('PASS  All Track 11B-2 Herodian shader, Kiyor Tosafos 22a, and P6 boot/pointer UI checks passed!');
