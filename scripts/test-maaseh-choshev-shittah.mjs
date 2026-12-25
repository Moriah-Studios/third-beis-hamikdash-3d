#!/usr/bin/env node
/**
 * Standalone verification suite for Track 10C (post-Opus 5.6 audit):
 * Ma'aseh Choshev Shittah (`maasehChoshevWeave` — 2 authentic primary opinions:
 * Rashi/Gur Aryeh/Mizrachi/Sifsei Chachamim vs. Rambam 8:15/Kesef Mishneh/Mishneh LaMelech/Malbim),
 * vetted-texture alias mirror swap (`choshevTextures.ts`), zero-flicker photo reloads,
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

const assertNoRambanAttribution = (value, label) => {
  for (const text of flatStrings(value)) {
    assert.doesNotMatch(text, /Ramban|Rambán|Рамбан|רמב״ן/i, `${label}: non-existent Ramban attribution found in "${text}"`);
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

  // 1. Shittah control (2 primary opinions), defaults, presets, diff & all-7-era mappings
  console.log('1. Checking maasehChoshevWeave Shittah control (2 opinions), presets, diff & era mappings...');
  assert.equal(defaults.DEFAULT_SHITTAH.maasehChoshevWeave, 'rashi_lion_eagle');
  assert.deepEqual(
    [...defaults.SHITTAH_KEYS],
    shittos.SHITTAH_CONTROLS.map((c) => c.key),
    'SHITTAH_KEYS must match SHITTAH_CONTROLS order',
  );
  const ctrl = shittos.SHITTAH_CONTROLS.find((c) => c.key === 'maasehChoshevWeave');
  assert.ok(ctrl, 'maasehChoshevWeave control missing from SHITTAH_CONTROLS');
  assert.equal(ctrl.zone, 'sanctuary');
  assert.deepEqual([...ctrl.values], ['rashi_lion_eagle', 'rambam_matched_faces']);
  assert.ok(ctrl.en.optionA && ctrl.en.optionB && !ctrl.en.optionC, 'EN must define exactly 2 primary options');
  assert.ok(ctrl.he.optionA && ctrl.he.optionB && !ctrl.he.optionC, 'HE must define exactly 2 primary options');
  assertZeroLatin(ctrl.he, 'SHITTAH_CONTROLS.maasehChoshevWeave.he');
  assertCleanContent([ctrl.en, ctrl.he], 'SHITTAH_CONTROLS.maasehChoshevWeave');
  assertNoRambanAttribution([ctrl.en, ctrl.he], 'SHITTAH_CONTROLS.maasehChoshevWeave');

  // Verify halachic accuracy of both options (C1, H-A, L-B)
  assert.match(ctrl.en.optionA.label, /Rashi.*Gur Aryeh.*Mizrachi/i, 'optionA must align Gur Aryeh & Mizrachi with Rashi');
  assert.doesNotMatch(ctrl.en.optionA.description, /single-sided needlework/i, 'H-A: Rashi rokem is NOT single-sided needlework');
  assert.match(ctrl.en.optionA.description, /needlework that shows the same figure on both sides/i, 'H-A: must state Rashi Yoma 72b same-figure-both-sides rokem');
  assert.doesNotMatch(ctrl.he.optionA.description, /מעשה מחט הנראה מצד אחד בלבד/, 'H-A: HE Rashi rokem must not be single-sided');
  assert.match(ctrl.he.optionA.description, /שכצורתו מכאן כך צורתו מכאן/, 'H-A: HE must quote Rashi Yoma 72b same-figure-both-sides rokem');
  assert.match(ctrl.en.optionB.description, /ba’arigah|woven on the loom/i, 'optionB must reflect Rambam 8:15 woven rokem');
  assert.match(ctrl.en.optionB.description, /naming no specific animal/i, 'L-B: must note Rambam names no specific animal');
  assert.match(ctrl.en.optionB.description, /same woven figure on both front and back faces/i);
  assert.match(ctrl.en.optionB.description, /illustrative.*lion/i, 'L-B: must label rendered lion as illustrative');
  assert.match(ctrl.he.optionB.description, /באריגה/, 'HE optionB must mention באריגה for Rambam 8:15');
  assert.match(ctrl.he.optionB.description, /ארי מכאן וארי מכאן/, 'HE optionB must cite Malbim/Mishneh LaMelech');
  assert.match(ctrl.he.optionB.description, /בלי לפרש.*בעל חי/, 'L-B: HE must note Rambam names no specific animal');
  assert.match(ctrl.he.optionB.description, /ההמחשה/, 'L-B: HE must label rendered lion as illustrative');

  // Presets wired cleanly: rambam_rebbe -> rambam_matched_faces, ramban_mishkan -> default (no Ramban override!)
  const rambamRebbe = shittos.SHITTAH_PRESETS.find((p) => p.id === 'rambam_rebbe');
  const rambanMishkan = shittos.SHITTAH_PRESETS.find((p) => p.id === 'ramban_mishkan');
  assert.equal(rambamRebbe?.options.maasehChoshevWeave, 'rambam_matched_faces');
  assert.equal(rambanMishkan?.options.maasehChoshevWeave, 'rashi_lion_eagle', 'ramban_mishkan must not carry a fabricated Ramban weave override');

  // Diff row
  const diffRambam = diffMod.diffShittahOptions(
    defaults.DEFAULT_SHITTAH,
    { ...defaults.DEFAULT_SHITTAH, maasehChoshevWeave: 'rambam_matched_faces' },
    'rambam_yechezkel',
    'rambam_rebbe',
  );
  assert.equal(diffRambam.rows.length, 1);
  assertZeroLatin(diffRambam.rows[0].deltaHe, 'shittahDiff.maasehChoshevWeave.he');
  assertCleanContent(diffRambam.rows[0], 'shittahDiff.maasehChoshevWeave');
  assertNoRambanAttribution(diffRambam.rows[0], 'shittahDiff.maasehChoshevWeave');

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
  console.log(`  PASS  SHITTAH_CONTROLS (${shittos.SHITTAH_CONTROLS.length} total), 2-opinion control, presets, diff & all 7 eras verified.`);

  // 2. Source entry registration, enrichment, certainty, C1/C2/M4/L2 accuracy & EN/HE parity
  console.log('2. Checking maaseh_choshev_weave & enriched source cards (EN/HE)...');
  assert.ok(sourceIdsMod.SOURCE_IDS.has('maaseh_choshev_weave'), 'SOURCE_IDS missing maaseh_choshev_weave');
  const idxEntry = sourcesIdxMod.SOURCE_INDEX_MAP.maaseh_choshev_weave;
  assert.ok(idxEntry, 'SOURCE_INDEX_MAP missing maaseh_choshev_weave');
  const enEntry = sourcesMod.SOURCE_MAP.maaseh_choshev_weave;
  assert.ok(enEntry, 'SOURCE_MAP missing maaseh_choshev_weave');
  assert.equal(idxEntry.citationCount, enEntry.citations.length, 'citationCount mismatch in sourcesIndex.ts');
  assert.equal(enEntry.citations.length, 8, 'Expected 8 primary Torah citations on maaseh_choshev_weave');
  const heEntry = sourcesHeMod.SOURCE_ENTRIES_HE.maaseh_choshev_weave;
  assert.ok(heEntry, 'SOURCE_ENTRIES_HE missing maaseh_choshev_weave');
  assert.equal(heEntry.citations.length, enEntry.citations.length);
  assertZeroLatin(heEntry, 'SOURCE_ENTRIES_HE.maaseh_choshev_weave');
  assertCleanContent([enEntry, heEntry], 'maaseh_choshev_weave');
  assertNoRambanAttribution([enEntry, heEntry], 'maaseh_choshev_weave');

  // Verify C1/H-A/H-B/M4/L-B/L-C/L2 specifics on maaseh_choshev_weave
  assert.doesNotMatch(enEntry.summary, /Rishonim/i, 'L2: must not call Gur Aryeh / Mizrachi Rishonim');
  assert.doesNotMatch(heEntry.summary, /בראשונים/, 'L2: must not call Gur Aryeh / Mizrachi ראשונים');
  assert.match(enEntry.summary, /by weaving \(ba’arigah\)/i, 'C1: must state Rambam 8:15 woven rokem');
  assert.match(heEntry.summary, /נעשים באריגה/, 'C1: HE must state Rambam 8:15 woven rokem');
  assert.match(heEntry.citations[4].note, /משני צדדין פנים ואחור/, 'C1: HE Rambam 8:15 citation must quote פנים ואחור');
  assert.match(enEntry.reconciliation, /single double-sided sheet/i, 'M4: must note single double-sided Yerios canopy honestly');
  assert.match(heEntry.reconciliation, /כיריעה דו־צדדית אחת/, 'M4: HE must note single double-sided Yerios canopy honestly');

  // H-A: Rashi's ma'aseh rokem is same-figure-both-sides needlework (NOT single-sided); Yoma 72b not glossed as one-sided
  const enCardBlob = flatStrings(enEntry).join(' ');
  const heCardBlob = flatStrings(heEntry).join(' ');
  assert.doesNotMatch(enCardBlob, /single-sided needlework|one-sided ma’aseh rokem/i, 'H-A: EN must never describe Rashi rokem or Yoma 72b partzuf echad as one-sided');
  assert.doesNotMatch(heCardBlob, /מעשה מחט הנראה מצד אחד בלבד/, 'H-A: HE must never describe Rashi rokem as single-sided');
  assert.match(enEntry.summary, /needlework that shows the same figure on both sides/i, 'H-A: EN summary must state Rashi same-figure-both-sides rokem');
  assert.match(enEntry.citations[2].note, /needlework that shows the same figure on both sides/i, 'H-A: EN Rashi citation must state same-figure-both-sides rokem');
  assert.match(heEntry.summary, /שכצורתו מכאן כך צורתו מכאן/, 'H-A: HE summary must quote Rashi Yoma 72b');
  assert.match(heEntry.citations[2].note, /שכצורתו מכאן כך צורתו מכאן/, 'H-A: HE Rashi citation must quote Yoma 72b');

  // H-B: Kesef Mishneh 8:15 only explains Rambam reads Gemara literally while Rashi interprets differently
  assert.doesNotMatch(enEntry.citations[5].note, /woven rather than needlework|underscores/i, 'H-B: Kesef Mishneh does not underscore woven rokem');
  assert.match(enEntry.citations[5].note, /reads the Gemara literally.*Rashi interprets it differently/i, 'H-B: Kesef Mishneh must state literal reading vs Rashi');
  assert.doesNotMatch(heEntry.citations[5].note, /באריגה ולא במחט|ומדגיש/, 'H-B: HE Kesef Mishneh must not claim woven-rokem emphasis');
  assert.match(heEntry.citations[5].note, /כפשטה.*בעניין אחר/, 'H-B: HE Kesef Mishneh must quote כפשטה vs בעניין אחר');

  // L-B & L-C: Rambam names no specific animal (illustrative lion); Mizrachi lav davka vs Sifsei Chachamim davka (no Yechezkel 1:10 attribution to Sifsei Chachamim)
  assert.match(enEntry.reconciliation, /illustrative.*lion/i, 'L-B: EN reconciliation must label lion weave as illustrative');
  assert.match(heEntry.reconciliation, /ההמחשה/, 'L-B: HE reconciliation must label lion weave as illustrative');
  assert.match(enEntry.citations[3].note, /Mizrachi.*lav davka.*Sifsei Chachamim.*davka/i, 'L-C: EN must distinguish Mizrachi lav davka vs Sifsei Chachamim davka');
  assert.match(heEntry.citations[3].note, /מזרחי.*לאו דווקא.*שפתי חכמים.*דווקא/, 'L-C: HE must distinguish Mizrachi לאו דווקא vs Sifsei Chachamim דווקא');
  assert.doesNotMatch(enCardBlob, /Sifsei Chachamim.*Yechezkel/i, 'L-C: do not claim Sifsei Chachamim cites Yechezkel 1:10');
  assert.doesNotMatch(heCardBlob, /שפתי חכמים.*יחזקאל/, 'L-C: HE do not claim Sifsei Chachamim cites Yechezkel 1:10');
  assert.doesNotMatch(flatStrings(sourcesMod.SOURCE_MAP.paroches).join(' '), /Sifsei Chachamim citing Yechezkel/i, 'L-C: paroches EN must not attribute Yechezkel 1:10 to Sifsei Chachamim');
  assert.doesNotMatch(flatStrings(sourcesHeMod.SOURCE_ENTRIES_HE.paroches).join(' '), /שפתי חכמים על פי יחזקאל/, 'L-C: paroches HE must not attribute Yechezkel 1:10 to Sifsei Chachamim');

  // L2: Divrei HaYamim II 1:3-6 citation note in givon_bamah_gedolah must stay concise (no padded weave dispute)
  const givonEn = sourcesMod.SOURCE_MAP.givon_bamah_gedolah;
  const givonDivrei = givonEn.citations.find((c) => c.work === 'Divrei HaYamim II' && c.ref === '1:3–6');
  assert.ok(givonDivrei, 'givon_bamah_gedolah missing Divrei HaYamim II 1:3–6 citation');
  assert.doesNotMatch(givonDivrei.note, /choshev|Rashi|Rambam|Gur Aryeh|Mizrachi/i, 'L2: Divrei HaYamim II 1:3-6 note must not pad weave dispute');

  const cert = certaintyMod.SOURCE_CERTAINTY.maaseh_choshev_weave;
  assert.ok(cert, 'SOURCE_CERTAINTY missing maaseh_choshev_weave');
  assert.equal(cert.level, 'locked');
  assertZeroLatin(cert.he, 'SOURCE_CERTAINTY.maaseh_choshev_weave.he');
  assertCleanContent(cert, 'SOURCE_CERTAINTY.maaseh_choshev_weave');
  assertNoRambanAttribution(cert, 'SOURCE_CERTAINTY.maaseh_choshev_weave');

  // Verify all 5 cards explain Rashi (+ Gur Aryeh/Mizrachi) and Rambam (+ Malbim/Kesef Mishneh/Mishneh LaMelech) with 0 Ramban
  for (const id of ['maaseh_choshev_weave', 'paroches', 'mishkan_kerashim_coverings', 'mishkan_roof_drapery', 'givon_bamah_gedolah']) {
    const en = sourcesMod.SOURCE_MAP[id];
    const he = en.hebrew ?? sourcesHeMod.SOURCE_ENTRIES_HE[id];
    assert.ok(en && he, `Missing EN/HE source card for ${id}`);
    const enBlob = flatStrings(en).join(' ');
    const heBlob = flatStrings(he).join(' ');
    assert.match(enBlob, /Rashi/i, `${id} EN must explain Rashi`);
    assert.match(enBlob, /Gur Aryeh/i, `${id} EN must explain Gur Aryeh`);
    assert.match(enBlob, /Mizrachi/i, `${id} EN must explain Mizrachi`);
    assert.match(enBlob, /Rambam/i, `${id} EN must explain Rambam`);
    assert.match(enBlob, /Malbim/i, `${id} EN must explain Malbim`);
    assert.match(heBlob, /רש״י/, `${id} HE must explain רש״י`);
    assert.match(heBlob, /גור אריה/, `${id} HE must explain גור אריה`);
    assert.match(heBlob, /מזרחי/, `${id} HE must explain מזרחי`);
    assert.match(heBlob, /רמב״ם/, `${id} HE must explain רמב״ם`);
    assert.match(heBlob, /מלבי״ם/, `${id} HE must explain מלבי״ם`);
    assertZeroLatin(he, `HE.${id}`);
    assertCleanContent([en, he], `source.${id}`);
    assertNoRambanAttribution([en, he], `source.${id}`);
  }
  console.log(`  PASS  SOURCE_ENTRIES (${sourcesMod.SOURCE_ENTRIES.length} total, SOURCE_INDEX ${sourcesIdxMod.SOURCE_INDEX.length}) & all 5 cards verified (C1/C2/M4/L2).`);

  // 3. All 4 extra locales (`es`, `fr`, `ru`, `yi`) parity + 0 Latin in Yiddish + 0 Ramban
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
    assert.equal(opts.length, 2, `${lang}: expected 2 option labels`);
    for (const opt of opts) assert.ok(typeof opt === 'string' && opt.trim().length > 0, `${lang}: empty option label`);

    const sums = contentData[`${up}_SHITTAH_SUMMARIES`].maasehChoshevWeave;
    assert.equal(sums?.length, 2, `${lang}: expected 2 shittahSummaries`);
    const title = contentData[`${up}_SOURCE_TITLES`].maaseh_choshev_weave;
    assert.ok(title?.trim().length > 0, `${lang}: missing SOURCE_TITLES.maaseh_choshev_weave`);

    for (const sid of ['maaseh_choshev_weave', 'paroches', 'mishkan_kerashim_coverings', 'mishkan_roof_drapery', 'givon_bamah_gedolah']) {
      const entry = sourcesPack[sid];
      assert.ok(entry?.title && entry?.summary, `${lang}: missing localized source ${sid}`);
      assertCleanContent(entry, `${lang}.${sid}`);
      assertNoRambanAttribution(entry, `${lang}.${sid}`);
      if (lang === 'yi') assertZeroLatin(entry, `yi.${sid}`);
    }

    assertCleanContent([locCtrl, sums, title], `${lang}.maasehChoshevWeave`);
    assertNoRambanAttribution([locCtrl, sums, title], `${lang}.maasehChoshevWeave`);
    // H-A across all 4 extra locales: reject one-sided needlework wording for Rashi's rokem
    const locBlob = flatStrings([sums, sourcesPack.maaseh_choshev_weave]).join(' ');
    assert.doesNotMatch(
      locBlob,
      /aguja de una sola cara|aiguille d’une seule face|односторонней вышивки иглой|מעשה מחט אויף איין זייט/i,
      `H-A (${lang}): Rashi rokem must not be described as single-sided needlework`,
    );
    if (lang === 'yi') {
      assertZeroLatin([locCtrl, sums, title], 'yi.maasehChoshevWeave');
    }

    // Runtime i18n lookup check
    await i18nMod.ensureLocalePack(lang);
    await i18nMod.ensureLocaleSources(lang);
    const localizedCtrl = i18nMod.localizeShittahControl(lang, ctrl);
    assert.notEqual(localizedCtrl.title, ctrl.en.title, `${lang}: localizeShittahControl title fell back to EN`);
    assert.equal(localizedCtrl.options.length, 2);
    const localizedCard = i18nMod.getLocalizedSource('maaseh_choshev_weave', lang);
    assert.notEqual(localizedCard.summary, enEntry.summary, `${lang}: getLocalizedSource fell back to EN`);
  }
  console.log('  PASS  All 6 languages (en, he, yi, fr, ru, es) verified with 0 Latin in HE/YI, 0 Ramban, and 0 forbidden/reverence issues.');

  // 4. Changelog 1.42.0 check
  console.log('4. Checking changelog.ts 1.42.0...');
  const cl = changelogMod.CHANGELOG_ENTRIES.find((e) => e.version === '1.42.0');
  assert.ok(cl, 'changelog.ts missing 1.42.0');
  assert.equal(cl.en.length, cl.he.length);
  assertZeroLatin([cl.title.he, cl.date.he, cl.he], 'changelog[1.42.0].he');
  assertCleanContent(cl, 'changelog[1.42.0]');
  assertNoRambanAttribution(cl, 'changelog[1.42.0]');
  assert.doesNotMatch(cl.en.join(' '), /\bPass\s*#?\d+|\.ts\b|\.mjs\b/i, 'changelog must remain plain-language');
  console.log('  PASS  changelog.ts 1.42.0 verified.');

  // 5. Texture swap lifecycle, vetted lion mirror, zero-flicker reload, fallback & L1 guards
  console.log('5. Checking choshevTextures.ts vetted mirror, reload isolation, L1 guards & 0-leak disposal...');
  const mkTex = (name, byte = 120) => {
    const t = new THREE.DataTexture(new Uint8Array([byte, 110, 100, 255]), 1, 1, THREE.RGBAFormat);
    t.name = name;
    return t;
  };
  const origLionMap = mkTex('paroches-lion-v4', 40);
  const origLionNorm = mkTex('paroches-lion-norm', 128);
  const origLionOrm = mkTex('paroches-lion-orm', 220);
  const origEagleMap = mkTex('paroches-eagle-v4', 90);
  const origEagleNorm = mkTex('paroches-eagle-norm', 127);
  const origEagleOrm = mkTex('paroches-eagle-orm', 210);
  const origYeriosMap = mkTex('yerios-tapestry-v3', 70);

  const parochesTapestry = new THREE.MeshPhysicalMaterial({
    name: 'parochesTapestry',
    map: origLionMap,
    normalMap: origLionNorm,
    aoMap: origLionOrm,
    roughnessMap: origLionOrm,
    metalnessMap: origLionOrm,
    roughness: 0.88,
    metalness: 0,
  });
  const parochesBackTapestry = new THREE.MeshPhysicalMaterial({
    name: 'parochesBackTapestry',
    map: origEagleMap,
    normalMap: origEagleNorm,
    aoMap: origEagleOrm,
    roughnessMap: origEagleOrm,
    metalnessMap: origEagleOrm,
    roughness: 0.88,
    metalness: 0,
  });
  const eraYeriosMat = new THREE.MeshStandardMaterial({
    name: 'era-yerios',
    map: origYeriosMap,
    roughness: 0.9,
    metalness: 0,
  });
  const mockMaterials = { parochesTapestry, parochesBackTapestry };
  const root = new THREE.Group();
  const yeriosMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), eraYeriosMat);
  root.add(yeriosMesh);

  // 5a. Default rashi_lion_eagle is a zero-allocation no-op
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rashi_lion_eagle');
  assert.equal(parochesTapestry.map, origLionMap);
  assert.equal(parochesBackTapestry.map, origEagleMap);
  assert.equal(eraYeriosMat.map, origYeriosMap);

  // 5b. Switch to rambam_matched_faces -> back mirrors vetted lion via shared-source alias; era-yerios untouched
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rambam_matched_faces');
  const mirroredMap = parochesBackTapestry.map;
  const mirroredNorm = parochesBackTapestry.normalMap;
  const mirroredOrm = parochesBackTapestry.aoMap;
  assert.ok(mirroredMap && mirroredMap !== origLionMap, 'Back map must be an isolated alias wrapper');
  assert.equal(mirroredMap.source, origLionMap.source, 'Rambam back face must share vetted lion image source');
  assert.equal(mirroredNorm.source, origLionNorm.source, 'Rambam back normalMap must match vetted lion normal');
  assert.equal(mirroredOrm.source, origLionOrm.source, 'Rambam back ORM must match vetted lion ORM');
  assert.equal(parochesBackTapestry.roughnessMap, mirroredOrm, 'Packed ORM slots should share one deduplicated alias');
  assert.equal(parochesBackTapestry.metalnessMap, mirroredOrm);
  assert.equal(parochesBackTapestry.metalness, 0, 'Strictly zero metallic/gold thread');
  assert.equal(eraYeriosMat.map, origYeriosMap, 'M4: era-yerios single canopy sheet must remain untouched');

  // 5c. Switch back to rashi_lion_eagle -> restores exact eagle maps & disposes aliases cleanly
  let aliasDisposed = 0;
  for (const a of new Set([mirroredMap, mirroredNorm, mirroredOrm])) {
    a.addEventListener('dispose', () => { aliasDisposed += 1; });
  }
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rashi_lion_eagle');
  assert.equal(aliasDisposed, 3, 'All 3 alias wrappers must dispose on restore');
  assert.equal(parochesBackTapestry.map, origEagleMap);
  assert.equal(parochesBackTapestry.normalMap, origEagleNorm);
  assert.equal(parochesBackTapestry.aoMap, origEagleOrm);
  assert.equal(choshevMod.isTextureUsable(origLionMap), true, 'Disposing aliases must never dispose front lion map');

  // 5d. Zero-flicker photo reload (M2): both faces upgrade WITHOUT pre-download restore
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rambam_matched_faces');
  const hdLionMap = mkTex('paroches-lion-v4-hd', 44);
  const hdEagleMap = mkTex('paroches-eagle-v4-hd', 94);
  let supersededOrigEagleDisposed = false;
  origEagleMap.addEventListener('dispose', () => { supersededOrigEagleDisposed = true; });
  // Simulate photoTextures.ts upgrading both materials (calling dispose on old back alias)
  parochesBackTapestry.map.dispose();
  parochesTapestry.map = hdLionMap;
  parochesBackTapestry.map = hdEagleMap;
  assert.equal(choshevMod.isTextureUsable(origLionMap), true, 'Partial/full back alias dispose must never harm front map');
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rambam_matched_faces');
  assert.equal(supersededOrigEagleDisposed, true, 'Superseded low-res eagle saved before reload must dispose cleanly (0 GPU leaks)');
  assert.equal(parochesBackTapestry.map.source, hdLionMap.source, 'Active Rambam mode must re-mirror newly loaded HD lion');
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rashi_lion_eagle');
  assert.equal(parochesBackTapestry.map, hdEagleMap, 'Restoring Rashi after HD upgrade must restore newly loaded HD eagle');

  // 5e. Partial failure reload: parochesTapestry fails (keeps hdLionMap), parochesBackTapestry loads eagle2 & disposes back alias
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rambam_matched_faces');
  const eagle2 = mkTex('paroches-eagle-v4-retry', 96);
  parochesBackTapestry.map.dispose(); // simulates disposeMaps(parochesBackTapestry)
  parochesBackTapestry.map = eagle2;
  assert.equal(choshevMod.isTextureUsable(hdLionMap), true, 'Front hdLionMap must survive back-face disposeMaps()');
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rambam_matched_faces');
  assert.equal(parochesBackTapestry.map.source, hdLionMap.source, 'Rambam mode stays intact after partial reload');

  // 5f. L1 guard: front.map missing or zero-width closed ImageBitmap does not crash or bind broken map
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rashi_lion_eagle');
  const closedBitmapTex = new THREE.Texture({ width: 0, height: 0 });
  assert.equal(choshevMod.isTextureUsable(closedBitmapTex), false, 'Zero-width image must be rejected as unusable');
  parochesTapestry.map = closedBitmapTex;
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rambam_matched_faces');
  assert.equal(parochesBackTapestry.map, eagle2, 'Unusable front map must not clobber valid back map');

  // L1 guard: saved back texture externally disposed before restore -> safely restores null instead of dead texture
  parochesTapestry.map = hdLionMap;
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rambam_matched_faces');
  eagle2.dispose();
  assert.equal(choshevMod.isTextureUsable(eagle2), false);
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rashi_lion_eagle');
  assert.equal(parochesBackTapestry.map, null, 'Disposed saved back map must never be rebound');

  // 5g. Teardown disposal check (0 leaks)
  const freshEagleMap = mkTex('paroches-eagle-v4-teardown', 98);
  parochesBackTapestry.map = freshEagleMap;
  choshevMod.applyMaasehChoshevWeave(root, mockMaterials, 'rambam_matched_faces');
  let teardownDisposed = 0;
  const activeBackAliases = new Set([
    parochesBackTapestry.map,
    parochesBackTapestry.normalMap,
    parochesBackTapestry.aoMap,
  ].filter(Boolean));
  for (const a of activeBackAliases) {
    a.addEventListener('dispose', () => { teardownDisposed += 1; });
  }
  choshevMod.disposeMaasehChoshevTextures();
  assert.equal(teardownDisposed, activeBackAliases.size, 'disposeMaasehChoshevTextures must dispose all active aliases');
  assert.equal(parochesBackTapestry.map, freshEagleMap);

  // Cleanup mock objects
  for (const t of [origLionMap, origLionNorm, origLionOrm, origEagleMap, origEagleNorm, origEagleOrm, origYeriosMap, hdLionMap, hdEagleMap, freshEagleMap, closedBitmapTex]) {
    t.dispose();
  }
  yeriosMesh.geometry.dispose();
  parochesTapestry.dispose();
  parochesBackTapestry.dispose();
  eraYeriosMat.dispose();

  // 6. Static guardrail audit on choshevTextures.ts & main.ts (M1/M2/Performance)
  const choshevSrc = readFileSync(resolve(ROOT, 'src/materials/choshevTextures.ts'), 'utf8');
  assert.doesNotMatch(choshevSrc, /new THREE\.PointLight\(/);
  assert.doesNotMatch(choshevSrc, /\.toNonIndexed\(/);
  assert.doesNotMatch(choshevSrc, /\.subarray\(/);
  assert.doesNotMatch(choshevSrc, /THREE\.DoubleSide/);
  assert.doesNotMatch(choshevSrc, /new THREE\.ShaderMaterial\(/);
  assert.doesNotMatch(choshevSrc, /@ts-ignore|@ts-nocheck/);
  assert.doesNotMatch(choshevSrc, /CanvasTexture|drawWovenStar|drawWovenRosette/i, 'M1: must use vetted tapestry textures, not synthetic stars/rosettes');
  const mainSrc = readFileSync(resolve(ROOT, 'src/main.ts'), 'utf8');
  assert.doesNotMatch(mainSrc, /restoreMaasehChoshevOriginals/, 'M2: main.ts must never pre-restore before async photo downloads');
  assert.match(
    mainSrc,
    /reloadPhotorealisticTextures\(\s*materials,\s*engine\.renderer,\s*toMaterialQuality\(quality\),\s*maps,\s*syncMaasehChoshevWeave,?\s*\)/,
    'L-A: main.ts must pass syncMaasehChoshevWeave callback into reloadPhotorealisticTextures',
  );
  const photoSrc = readFileSync(resolve(ROOT, 'src/materials/photoTextures.ts'), 'utf8');
  const reloadIdx = photoSrc.indexOf('export async function reloadPhotorealisticTextures');
  const reloadBody = photoSrc.slice(reloadIdx);
  const applyIdx = reloadBody.indexOf('applyBaseUpgrades(materials, photos');
  const cbIdx = reloadBody.indexOf('onBaseUpgradesApplied?.()');
  const charAwaitIdx = reloadBody.indexOf('await Promise.all(lastCharacterTargets');
  assert.ok(applyIdx > 0 && cbIdx > applyIdx && cbIdx < charAwaitIdx, 'L-A: onBaseUpgradesApplied must run synchronously after applyBaseUpgrades and before awaiting character photos');
  console.log('  PASS  choshevTextures.ts vetted mirror, zero-flicker reload, L1/L-A guards, 0-leak disposal & static guardrails verified.');

  console.log('\nALL MA’ASEH CHOSHEV SHITTAH & SOURCES CHECKS PASSED.');
} finally {
  await vite.close();
}
