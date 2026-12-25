#!/usr/bin/env node
/**
 * Standalone verification suite for Track 10C:
 * Ma'aseh Choshev Shittah (`maasehChoshevWeave`), four-yarn procedural texture swap,
 * primary source entry (`maaseh_choshev_weave`), and enriched Paroches/Mishkan/Givon
 * source cards across all 6 languages (`en`, `he`, `yi`, `fr`, `ru`, `es`).
 *
 * Usage: node scripts/test-maaseh-choshev-shittah.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { createServer } from 'vite';

const ROOT = resolve(import.meta.dirname, '..');
const PACKS = ['es', 'fr', 'ru', 'yi'];
const ALL_ERAS = ['mishkan', 'shiloh', 'givon', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'];

const vite = await createServer({
  root: ROOT,
  configFile: false,
  appType: 'custom',
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
});

const flatStrings = (value, out = []) => {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => flatStrings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => flatStrings(v, out));
  return out;
};

const assertZeroLatin = (value, label) => {
  for (const text of flatStrings(value)) {
    assert.ok(text.trim().length > 0, `${label}: empty string`);
    assert.doesNotMatch(text, /[A-Za-z]/, `${label}: unexpected Latin in "${text}"`);
  }
};

const assertCleanContent = (value, label) => {
  for (const text of flatStrings(value)) {
    assert.doesNotMatch(text, /sefaria|septuagint|ulam_steps_10/i, `${label}: forbidden reference in "${text}"`);
    assert.doesNotMatch(text, /יהוה|YHVH|YHWH/i, `${label}: full Divine Name exposed in "${text}"`);
    assert.doesNotMatch(text, /\bGod\b|\bDieu\b|\bDios\b/u, `${label}: unhyphenated Divine Name in "${text}"`);
  }
};

try {
  const load = (rel) => vite.ssrLoadModule(`/src/${rel}.ts`);

  const defaults = await load('data/shittahDefaults');
  const shittos = await load('data/shittos');
  const diffMod = await load('data/shittahDiff');
  const sourcesView = await load('ui/sourcesView');
  const sourcesMod = await load('data/sources');
  const sourcesHeMod = await load('data/sourcesHe');
  const sourcesIdxMod = await load('data/sourcesIndex');
  const sourceIdsMod = await load('data/sourceIds');
  const certaintyMod = await load('data/certainty');
  const changelogMod = await load('data/changelog');
  const choshevMod = await load('materials/choshevTextures');
  const i18nMod = await load('data/i18n');

  // 1. Shittah control, defaults, presets, diff, and all-7-era mappings
  console.log('1. Checking maasehChoshevWeave Shittah control, presets, diff & era mappings...');
  assert.equal(defaults.DEFAULT_SHITTAH.maasehChoshevWeave, 'rashi_lion_eagle');
  assert.deepEqual(
    [...defaults.SHITTAH_KEYS],
    shittos.SHITTAH_CONTROLS.map((c) => c.key),
    'SHITTAH_KEYS must match SHITTAH_CONTROLS order',
  );
  const ctrl = shittos.SHITTAH_CONTROLS.find((c) => c.key === 'maasehChoshevWeave');
  assert.ok(ctrl, 'maasehChoshevWeave control missing from SHITTAH_CONTROLS');
  assert.equal(ctrl.zone, 'sanctuary');
  assert.deepEqual(
    [...ctrl.values],
    ['rashi_lion_eagle', 'rambam_unspecified_two_faces', 'ramban_matched_faces'],
  );
  assert.ok(ctrl.en.optionA && ctrl.en.optionB && ctrl.en.optionC, 'EN must define all 3 options');
  assert.ok(ctrl.he.optionA && ctrl.he.optionB && ctrl.he.optionC, 'HE must define all 3 options');
  assertZeroLatin(ctrl.he, 'SHITTAH_CONTROLS.maasehChoshevWeave.he');
  assertCleanContent(ctrl.en, 'SHITTAH_CONTROLS.maasehChoshevWeave.en');
  assertCleanContent(ctrl.he, 'SHITTAH_CONTROLS.maasehChoshevWeave.he');

  // Presets wired cleanly
  const rambamRebbe = shittos.SHITTAH_PRESETS.find((p) => p.id === 'rambam_rebbe');
  const rambanMishkan = shittos.SHITTAH_PRESETS.find((p) => p.id === 'ramban_mishkan');
  assert.equal(rambamRebbe?.options.maasehChoshevWeave, 'rambam_unspecified_two_faces');
  assert.equal(rambanMishkan?.options.maasehChoshevWeave, 'ramban_matched_faces');

  // Diff rows for both alternate options
  const diffRambam = diffMod.diffShittahOptions(
    defaults.DEFAULT_SHITTAH,
    { ...defaults.DEFAULT_SHITTAH, maasehChoshevWeave: 'rambam_unspecified_two_faces' },
    'rambam_yechezkel',
    'rambam_rebbe',
  );
  const diffRamban = diffMod.diffShittahOptions(
    defaults.DEFAULT_SHITTAH,
    { ...defaults.DEFAULT_SHITTAH, maasehChoshevWeave: 'ramban_matched_faces' },
    'rambam_yechezkel',
    'ramban_mishkan',
  );
  assert.equal(diffRambam.rows.length, 1);
  assert.equal(diffRamban.rows.length, 1);
  assertZeroLatin([diffRambam.rows[0].deltaHe, diffRamban.rows[0].deltaHe], 'shittahDiff.maasehChoshevWeave.he');
  assertCleanContent([diffRambam.rows[0], diffRamban.rows[0]], 'shittahDiff.maasehChoshevWeave');

  // All 7 eras mapped in readingShownIn + cameras in all 6 earlier eras
  for (const era of ALL_ERAS) {
    assert.equal(sourcesView.readingShownIn('maasehChoshevWeave', era), true, `readingShownIn must be true for ${era}`);
    if (era !== 'bayis_shlishi') {
      assert.ok(sourcesView.sharedReadingView('maasehChoshevWeave', era), `sharedReadingView missing for ${era}`);
    }
  }
  for (const sid of ['maaseh_choshev_weave', 'paroches', 'mishkan_kerashim_coverings', 'mishkan_roof_drapery', 'givon_bamah_gedolah']) {
    assert.ok(sourcesView.SHITTAH_SOURCE_LINKS.maasehChoshevWeave.includes(sid), `SHITTAH_SOURCE_LINKS missing ${sid}`);
  }
  console.log(`  PASS  SHITTAH_CONTROLS (${shittos.SHITTAH_CONTROLS.length} total), presets, diff & all 7 eras verified.`);

  // 2. Source entry registration, enrichment, certainty, and EN/HE parity
  console.log('2. Checking maaseh_choshev_weave & enriched source cards (EN/HE)...');
  assert.ok(sourceIdsMod.SOURCE_IDS.has('maaseh_choshev_weave'), 'SOURCE_IDS missing maaseh_choshev_weave');
  const idxEntry = sourcesIdxMod.SOURCE_INDEX_MAP.maaseh_choshev_weave;
  assert.ok(idxEntry, 'SOURCE_INDEX_MAP missing maaseh_choshev_weave');
  const enEntry = sourcesMod.SOURCE_MAP.maaseh_choshev_weave;
  assert.ok(enEntry, 'SOURCE_MAP missing maaseh_choshev_weave');
  assert.equal(idxEntry.citationCount, enEntry.citations.length, 'citationCount mismatch in sourcesIndex.ts');
  assert.equal(enEntry.citations.length, 7, 'Expected 7 primary Torah citations on maaseh_choshev_weave');
  const heEntry = sourcesHeMod.SOURCE_ENTRIES_HE.maaseh_choshev_weave;
  assert.ok(heEntry, 'SOURCE_ENTRIES_HE missing maaseh_choshev_weave');
  assert.equal(heEntry.citations.length, enEntry.citations.length);
  assertZeroLatin(heEntry, 'SOURCE_ENTRIES_HE.maaseh_choshev_weave');
  assertCleanContent([enEntry, heEntry], 'maaseh_choshev_weave');

  const cert = certaintyMod.SOURCE_CERTAINTY.maaseh_choshev_weave;
  assert.ok(cert, 'SOURCE_CERTAINTY missing maaseh_choshev_weave');
  assert.equal(cert.level, 'locked');
  assertZeroLatin(cert.he, 'SOURCE_CERTAINTY.maaseh_choshev_weave.he');
  assertCleanContent(cert, 'SOURCE_CERTAINTY.maaseh_choshev_weave');

  // Verify all 4 enriched existing cards explain Rashi, Rambam/Gur Aryeh/Mizrachi, and Ramban in EN & HE
  for (const id of ['maaseh_choshev_weave', 'paroches', 'mishkan_kerashim_coverings', 'mishkan_roof_drapery', 'givon_bamah_gedolah']) {
    const en = sourcesMod.SOURCE_MAP[id];
    const he = en.hebrew ?? sourcesHeMod.SOURCE_ENTRIES_HE[id];
    assert.ok(en && he, `Missing EN/HE source card for ${id}`);
    const enBlob = flatStrings(en).join(' ');
    const heBlob = flatStrings(he).join(' ');
    assert.match(enBlob, /Rashi/i, `${id} EN must explain Rashi`);
    assert.match(enBlob, /Rambam/i, `${id} EN must explain Rambam`);
    assert.match(enBlob, /Gur Aryeh/i, `${id} EN must explain Gur Aryeh`);
    assert.match(enBlob, /Mizrachi/i, `${id} EN must explain Mizrachi`);
    assert.match(enBlob, /Ramban/i, `${id} EN must explain Ramban`);
    assert.match(heBlob, /רש״י/, `${id} HE must explain רש״י`);
    assert.match(heBlob, /רמב״ם/, `${id} HE must explain רמב״ם`);
    assert.match(heBlob, /גור אריה/, `${id} HE must explain גור אריה`);
    assert.match(heBlob, /מזרחי/, `${id} HE must explain מזרחי`);
    assert.match(heBlob, /רמב״ן/, `${id} HE must explain רמב״ן`);
    assertZeroLatin(he, `HE.${id}`);
    assertCleanContent([en, he], `source.${id}`);
  }
  console.log(`  PASS  SOURCE_ENTRIES (${sourcesMod.SOURCE_ENTRIES.length} total, SOURCE_INDEX ${sourcesIdxMod.SOURCE_INDEX.length}) & all 5 cards verified in EN/HE.`);

  // 3. All 4 extra locales (`es`, `fr`, `ru`, `yi`) parity + 0 Latin in Yiddish
  console.log('3. Checking es, fr, ru, yi locales & runtime i18n overlays...');
  for (const lang of PACKS) {
    const up = lang.toUpperCase();
    const basePack = (await load(`data/locales/${lang}`)).default;
    const contentData = await load(`data/locales/${lang}ContentData`);
    const sourcesPack = (await load(`data/locales/${lang}Sources`)).LOCALE_SOURCES;

    const locCtrl = basePack.shittahControls.maasehChoshevWeave;
    assert.ok(locCtrl?.title, `${lang}: missing shittahControls.maasehChoshevWeave.title`);
    const opts = Array.isArray(locCtrl.options)
      ? locCtrl.options
      : ctrl.values.map((v) => locCtrl.options[v]);
    assert.equal(opts.length, 3, `${lang}: expected 3 option labels`);
    for (const opt of opts) assert.ok(typeof opt === 'string' && opt.trim().length > 0, `${lang}: empty option label`);

    const sums = contentData[`${up}_SHITTAH_SUMMARIES`].maasehChoshevWeave;
    assert.equal(sums?.length, 3, `${lang}: expected 3 shittahSummaries`);
    const title = contentData[`${up}_SOURCE_TITLES`].maaseh_choshev_weave;
    assert.ok(title?.trim().length > 0, `${lang}: missing SOURCE_TITLES.maaseh_choshev_weave`);

    for (const sid of ['maaseh_choshev_weave', 'paroches', 'mishkan_kerashim_coverings', 'mishkan_roof_drapery', 'givon_bamah_gedolah']) {
      const entry = sourcesPack[sid];
      assert.ok(entry?.title && entry?.summary, `${lang}: missing localized source ${sid}`);
      assertCleanContent(entry, `${lang}.${sid}`);
      if (lang === 'yi') assertZeroLatin(entry, `yi.${sid}`);
    }

    assertCleanContent([locCtrl, sums, title], `${lang}.maasehChoshevWeave`);
    if (lang === 'yi') {
      assertZeroLatin([locCtrl, sums, title], 'yi.maasehChoshevWeave');
    }

    // Runtime i18n lookup check
    await i18nMod.ensureLocalePack(lang);
    await i18nMod.ensureLocaleSources(lang);
    const localizedCtrl = i18nMod.localizeShittahControl(lang, ctrl);
    assert.notEqual(localizedCtrl.title, ctrl.en.title, `${lang}: localizeShittahControl title fell back to EN`);
    assert.equal(localizedCtrl.options.length, 3);
    const localizedCard = i18nMod.getLocalizedSource('maaseh_choshev_weave', lang);
    assert.notEqual(localizedCard.summary, enEntry.summary, `${lang}: getLocalizedSource fell back to EN`);
  }
  console.log('  PASS  All 6 languages (en, he, yi, fr, ru, es) verified with 0 Latin in HE/YI and 0 forbidden/reverence issues.');

  // 4. Changelog 1.42.0 check
  console.log('4. Checking changelog.ts 1.42.0...');
  const cl = changelogMod.CHANGELOG_ENTRIES.find((e) => e.version === '1.42.0');
  assert.ok(cl, 'changelog.ts missing 1.42.0');
  assert.equal(cl.en.length, cl.he.length);
  assertZeroLatin([cl.title.he, cl.date.he, cl.he], 'changelog[1.42.0].he');
  assertCleanContent(cl, 'changelog[1.42.0]');
  assert.doesNotMatch(cl.en.join(' '), /\bPass\s*#?\d+|\.ts\b|\.mjs\b/i, 'changelog must remain plain-language');
  console.log('  PASS  changelog.ts 1.42.0 verified.');

  // 5. Texture swap lifecycle, distinct/matched faces, photo-upgrade preservation & leak-free disposal
  console.log('5. Checking choshevTextures.ts swap, photo-upgrade preservation & disposal...');
  const mkTex = (name) => {
    const t = new THREE.DataTexture(new Uint8Array([120, 110, 100, 255]), 1, 1, THREE.RGBAFormat);
    t.name = name;
    return t;
  };
  const origFrontMap = mkTex('orig-paroches-lion');
  const origFrontNorm = mkTex('orig-paroches-lion-norm');
  const origFrontOrm = mkTex('orig-paroches-lion-orm');
  const origBackMap = mkTex('orig-paroches-eagle');
  const origBackNorm = mkTex('orig-paroches-eagle-norm');
  const origYeriosMap = mkTex('orig-yerios-v3');
  const origYeriosNorm = mkTex('orig-yerios-v3-norm');

  const parochesTapestry = new THREE.MeshPhysicalMaterial({
    name: 'parochesTapestry',
    map: origFrontMap,
    normalMap: origFrontNorm,
    aoMap: origFrontOrm,
    roughnessMap: origFrontOrm,
    metalnessMap: origFrontOrm,
    roughness: 0.88,
    metalness: 0,
  });
  const parochesBackTapestry = new THREE.MeshPhysicalMaterial({
    name: 'parochesBackTapestry',
    map: origBackMap,
    normalMap: origBackNorm,
    roughness: 0.88,
    metalness: 0,
  });
  const eraYeriosMat = new THREE.MeshStandardMaterial({
    name: 'era-yerios',
    map: origYeriosMap,
    normalMap: origYeriosNorm,
    roughness: 0.9,
    metalness: 0,
  });
  const mockMaterials = {
    parochesTapestry,
    parochesBackTapestry,
    jerusalemLimestone: new THREE.MeshStandardMaterial({ name: 'jerusalemLimestone' }),
  };
  const root = new THREE.Group();
  const yeriosMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), eraYeriosMat);
  root.add(yeriosMesh);

  // 5a. Default rashi_lion_eagle leaves originals completely untouched
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rashi_lion_eagle');
  assert.equal(parochesTapestry.map, origFrontMap);
  assert.equal(parochesBackTapestry.map, origBackMap);
  assert.equal(eraYeriosMat.map, origYeriosMap);

  // 5b. Switch to rambam_unspecified_two_faces -> distinct front & back + tiling yerios, matte 0 metalness
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rambam_unspecified_two_faces');
  const rambamFront = parochesTapestry.map;
  const rambamBack = parochesBackTapestry.map;
  const rambamYerios = eraYeriosMat.map;
  assert.notEqual(rambamFront, origFrontMap, 'Rambam front must replace original lion map');
  assert.notEqual(rambamBack, origBackMap, 'Rambam back must replace original eagle map');
  assert.notEqual(rambamFront, rambamBack, 'Rambam front and back MUST be distinct designs (shnei partzufim)');
  assert.notEqual(rambamYerios, origYeriosMap, 'Rambam yerios must replace original era-yerios map');
  assert.equal(rambamYerios.wrapS, THREE.RepeatWrapping);
  assert.equal(rambamYerios.wrapT, THREE.RepeatWrapping);
  assert.equal(parochesTapestry.metalness, 0);
  assert.equal(parochesBackTapestry.metalness, 0);
  assert.equal(eraYeriosMat.metalness, 0);
  assert.ok(parochesTapestry.roughness >= 0.85 && eraYeriosMat.roughness >= 0.85, 'Four-yarn cloth must stay matte');
  assert.equal(parochesTapestry.aoMap, null, 'Old lion AO map cleared so no silhouette bleeds through');

  // 5c. Switch to ramban_matched_faces -> IDENTICAL front & back texture!
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'ramban_matched_faces');
  const rambanFront = parochesTapestry.map;
  const rambanBack = parochesBackTapestry.map;
  const rambanYerios = eraYeriosMat.map;
  assert.equal(rambanFront, rambanBack, 'Ramban front and back MUST share the exact same matched texture');
  assert.notEqual(rambanFront, origFrontMap);
  assert.notEqual(rambanFront, rambamFront);
  assert.notEqual(rambanYerios, rambamYerios);
  assert.equal(rambanYerios.wrapS, THREE.RepeatWrapping);

  // 5d. Switch back to rashi_lion_eagle -> restores exact original textures & PBR slots
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rashi_lion_eagle');
  assert.equal(parochesTapestry.map, origFrontMap);
  assert.equal(parochesTapestry.normalMap, origFrontNorm);
  assert.equal(parochesTapestry.aoMap, origFrontOrm);
  assert.equal(parochesBackTapestry.map, origBackMap);
  assert.equal(eraYeriosMat.map, origYeriosMap);
  assert.equal(eraYeriosMat.normalMap, origYeriosNorm);

  // 5e. Simulate asynchronous photo upgrade while alternate Shittah is active
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rambam_unspecified_two_faces');
  choshevMod.restoreMaasehChoshevOriginals(root, mockMaterials);
  const upgradedPhotoMap = mkTex('upgraded-paroches-lion-hd');
  parochesTapestry.map = upgradedPhotoMap;
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rambam_unspecified_two_faces');
  assert.equal(parochesTapestry.map, rambamFront, 'Active Rambam weave must not be overwritten by photo upgrade');
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rashi_lion_eagle');
  assert.equal(parochesTapestry.map, upgradedPhotoMap, 'Restoring Rashi must restore the upgraded HD photo texture');

  // 5f. Track disposal counts on teardown (0 leaks!)
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'ramban_matched_faces');
  const generatedSet = new Set([
    rambamFront,
    rambamBack,
    rambamYerios,
    rambanFront,
    rambanYerios,
    parochesTapestry.normalMap,
  ]);
  let disposedCount = 0;
  for (const tex of generatedSet) {
    tex.addEventListener('dispose', () => { disposedCount += 1; });
  }
  choshevMod.disposeMaasehChoshevTextures();
  assert.equal(disposedCount, generatedSet.size, `Expected all ${generatedSet.size} generated textures disposed, got ${disposedCount}`);
  assert.equal(parochesTapestry.map, upgradedPhotoMap, 'Teardown must restore original map');
  assert.equal(eraYeriosMat.map, origYeriosMap, 'Teardown must restore era-yerios map');

  // Cleanup mock objects
  for (const t of [origFrontMap, origFrontNorm, origFrontOrm, origBackMap, origBackNorm, origYeriosMap, origYeriosNorm, upgradedPhotoMap]) {
    t.dispose();
  }
  yeriosMesh.geometry.dispose();
  parochesTapestry.dispose();
  parochesBackTapestry.dispose();
  eraYeriosMat.dispose();
  mockMaterials.jerusalemLimestone.dispose();

  // 6. Static architecture & performance guardrail check on choshevTextures.ts
  const choshevSrc = readFileSync(resolve(ROOT, 'src/materials/choshevTextures.ts'), 'utf8');
  assert.doesNotMatch(choshevSrc, /new THREE\.PointLight\(/);
  assert.doesNotMatch(choshevSrc, /\.toNonIndexed\(/);
  assert.doesNotMatch(choshevSrc, /\.subarray\(/);
  assert.doesNotMatch(choshevSrc, /THREE\.DoubleSide/);
  assert.doesNotMatch(choshevSrc, /new THREE\.ShaderMaterial\(/);
  assert.doesNotMatch(choshevSrc, /@ts-ignore|@ts-nocheck/);
  assert.ok(choshevSrc.includes('#28548a') && choshevSrc.includes('#6e2c52') && choshevSrc.includes('#9a2626') && choshevSrc.includes('#dfd4be'));
  console.log('  PASS  choshevTextures.ts swap, photo-upgrade safety, 0-leak disposal & static guardrails verified.');

  console.log('\nALL MA’ASEH CHOSHEV SHITTAH & SOURCES CHECKS PASSED.');
} finally {
  await vite.close();
}
