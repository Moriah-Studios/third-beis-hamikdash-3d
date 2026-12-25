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
  for (const [level, least] of [['explicit', 132], ['derived', 11], ['locked', 31]]) {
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
  const DRAWER = '#14110c', LEGEND = '#241e17', PAPER = '#f8f6f1';
  for (const level of LEVELS) {
    // .src-certainty strong: a 16% tint of the colour, on a 9% tint, on the drawer.
    const badge = mix(hud[level], mix(hud[level], DRAWER, 0.09), 0.16);
    assert.ok(contrast(hud[level], badge) >= 4.5, `${level} badge ${contrast(hud[level], badge).toFixed(2)}:1 on the interface`);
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
  controller.dispose();
  pass('lens: five buckets, five tints, estimated parts kept out of the finds, materials restored');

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
  console.log(`\nCERTAINTY CHECKS PASSED · ${count(archaeology, 'excavated')} excavated, ${estimated.length} reconstruction of ${archaeology.length} archaeology entries`);
} finally {
  await vite.close();
}
