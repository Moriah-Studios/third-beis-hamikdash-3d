#!/usr/bin/env node
/**
 * Keilim 3D Studio archaeology check: builds all 30 finds without a browser and compares them with their published records.
 *
 * It reads the finished models, not the source: the lettering that each face carries, the size of each find at its stated scale,
 * the names of its parts and the words of its labels. It also checks the solids and that closing the studio frees everything.
 *
 * Usage: node scripts/test-archaeology-studio-fixes.mjs [--report]
 */
import { resolve } from 'node:path';
import { createServer } from 'vite';
import * as THREE from 'three';

const REPORT = process.argv.includes('--report');
const vite = await createServer({
  root: resolve(import.meta.dirname, '..'), configFile: false, appType: 'custom', logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] },
});
const problems = [];
const check = (ok, message) => { if (!ok) problems.push(message); };
const same = (found, wanted, what) => check(JSON.stringify(found) === JSON.stringify(wanted), `${what}: found ${JSON.stringify(found)}, not ${JSON.stringify(wanted)}`);

const base = await vite.ssrLoadModule('/src/builders/keilimExtraArchaeology.ts');
const more = await vite.ssrLoadModule('/src/builders/keilimExtraArchaeologyMore.ts');
const carving = await vite.ssrLoadModule('/src/builders/stoneCarving.ts');
const { createKeilimInspector } = await vite.ssrLoadModule('/src/builders/keilimInspector.ts');

// Follow the same catalogue and lazy locale lookups used by the Studio, lessons and pins.
const newFinds = ['givon_jar_handle', 'simon_builder_ossuary', 'first_temple_officials_bullae', 'theodotus_inscription'];
const cardId = (id) => id === 'theodotus_inscription' ? 'theodotus_synagogue_inscription' : id;
const court = 'shlishi_ezras_nashim';
const cards = [court, ...newFinds.map(cardId)];
const load = (name) => vite.ssrLoadModule(`/src/data/${name}.ts`);
const { SOURCE_LIBRARY, SOURCE_MAP } = await load('sources');
const { SOURCE_INDEX, SOURCE_INDEX_MAP } = await load('sourcesIndex');
const { SOURCE_IDS } = await load('sourceIds');
const { SOURCE_CERTAINTY } = await load('certainty');
const { KELI_TABLE } = await load('lessonSchema');
const { ensureShittos } = await load('shittahDefaults');
const { sourceDetail } = await vite.ssrLoadModule('/src/ui/sourcesView.ts');
const { metricKey } = await vite.ssrLoadModule('/worker/visitorAnalytics.ts');
const i18n = await load('i18n');
const strings = (v) => typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : [];
const forbidden = /יהוה|YHVH|YHWH/i;
same(SOURCE_LIBRARY.map((e) => e.id), [...SOURCE_IDS], 'source ids in the full catalogue');
same(SOURCE_INDEX.map((e) => e.id), [...SOURCE_IDS], 'source ids in the slim index');
check(!SOURCE_IDS.has('theodotus_inscription'), 'the Studio ID duplicates the Theodotus source');
for (const id of cards) {
  const entry = SOURCE_MAP[id], index = SOURCE_INDEX_MAP[id];
  same([index.titleEn, index.titleHe, index.era, index.citationCount, index.focusAmos],
    [entry.titleEn, entry.titleHe, entry.era, entry.citations.length, entry.focusAmos], `${id}: card/index parity`);
  same(SOURCE_CERTAINTY[id].level, id === court ? 'locked' : 'excavated', `${id}: certainty`);
  if (id === court) continue;
  check(/archaeological context/i.test(SOURCE_CERTAINTY[id].en.reason) && SOURCE_CERTAINTY[id].he.reason.includes('הקשר ארכאולוגי'),
    `${id}: identify the archaeological context on both badges`);
}
for (const id of newFinds) {
  same(base.ARCHAEOLOGY_KEILIM_META[id]?.sourceId, cardId(id), `${id}: Studio source`);
  same(KELI_TABLE.find((item) => item.id === id)?.sourceId, cardId(id), `${id}: lesson and passport`);
  same(metricKey('vessel', id), id, `${id}: analytics`);
}
same(SOURCE_MAP[court].era, 'bayis_shlishi', 'the Third Temple court');
same(SOURCE_MAP.sheni_ezras_nashim.era, 'bayis_sheni', 'the Second Temple court');
for (const [work, ref] of [['Yechezkel', '40:17–19, 23'], ['Rambam, Hilchos Beis HaBechirah', '5:7–9'], ['Likkutei Sichos', '18, 21']]) {
  check(SOURCE_MAP[court].citations.some((c) => c.work === work && c.ref === ref), `the Third Temple court lacks ${work} ${ref}`);
}
await Promise.all([i18n.ensureHebrewSources(), ensureShittos()]);
const summaries = new Map(cards.map((id) => [id, new Set()]));
for (const lang of ['en', 'he', 'es', 'fr', 'ru', 'yi']) {
  await i18n.ensureLocalePack(lang);
  await i18n.ensureLocaleSources(lang);
  const detail = sourceDetail(SOURCE_MAP[court], lang);
  same(detail.match(/data-shittah="ezrasNashim"/g)?.length, 2, `${lang}: both live choices on the Third Temple court card`);
  const displayed = [];
  for (const id of cards) {
    const entry = i18n.getLocalizedSource(id, lang);
    check(entry.title && entry.summary && entry.dimension && entry.citations.length, `${id}: incomplete ${lang} source`);
    summaries.get(id).add(entry.summary);
    displayed.push(entry);
    if (id === court) {
      const dimensions = entry.dimension + ' ' + entry.reconciliation;
      for (const n of [100, 135, 86, 40, 22]) check(dimensions.includes(String(n)), `${lang}: court lacks ${n}`);
      if (lang === 'ru') check(entry.summary.includes('мецора'), 'Russian court card lacks the term мецора');
    }
    if (id === 'theodotus_synagogue_inscription') {
      for (const n of [75, 41, 63, 31]) check(entry.dimension.includes(String(n)), `${lang}: plaque lacks ${n}`);
      if (lang === 'ru') check(entry.title.includes('Теодот') && entry.summary.includes('Теодот'), 'Russian Theodotus spelling');
      if (lang === 'fr' || lang === 'es') check(entry.summary.includes(lang === 'fr' ? 'Kohen' : 'Kóhen'), `${lang}: priestly title`);
    }
    if (id === 'simon_builder_ossuary') for (const text of ['סמונ בנה הכלה', 'בנא הכלה']) check(entry.summary.includes(text), `${lang}: missing ${text}`);
  }
  if (lang !== 'en' && lang !== 'he') {
    const { contextPins: pins, scaleRef } = i18n.getLocaleContent(lang);
    if (lang === 'ru') {
      check(pins.pin_sheni_western_stone_note.includes('Котеля'), 'Russian Western Stone pin lacks the name of the Kotel');
      check(i18n.getLocaleKeliName(lang, 'theodotus_inscription')?.includes('Теодот'), 'Russian Studio plaque spelling');
    }
    for (const id of newFinds) {
      const name = i18n.getLocaleKeliName(lang, id);
      check(name && i18n.getLocaleKeliTitle(lang, id) && i18n.getLocaleSourceTitle(lang, cardId(id)), `${id}: missing ${lang} Studio name or title`);
      displayed.push(name);
    }
    for (const value of [pins.pin_sheni_western_stone_note, scaleRef.stoneLabel]) {
      check(value.includes('250–300') && !/570|517/.test(value), `${lang}: obsolete Western Stone estimate`);
    }
    for (const [key, marker] of [['rishon_beis_hamelech', ''], ['rishon_gihon', '150'], ['sheni_bethesda', '13'], ['shlishi_ritmeyer', '500'], ['sheni_trumpeting', '']]) {
      check(pins[`pin_${key}_title`] && pins[`pin_${key}_note`]?.includes(marker), `${lang}: incorrect ${key} pin`);
    }
    displayed.push(pins, scaleRef.stoneLabel);
  }
  for (const text of strings(displayed)) {
    check(!forbidden.test(text), `${lang}: Divine Name in source or label`);
    if (lang === 'he' || lang === 'yi') check(!/[A-Za-z]/.test(text), `${lang}: Latin in ${text}`);
  }
}
for (const [id, values] of summaries) same(values.size, 6, `${id}: distinct translated summaries`);

const library = new Map();
const materials = new Proxy({}, {
  get(_, key) {
    if (key === 'tiled') return () => materials.jerusalemLimestone;
    if (!library.has(key)) library.set(key, new THREE.MeshStandardMaterial({ name: String(key) }));
    return library.get(key);
  },
});

// ---------------------------------------------------------------------------
// Build every find once
// ---------------------------------------------------------------------------

const ids = [...base.ARCHAEOLOGY_KEILIM_IDS];
check(ids.length === 30 && new Set(ids).size === 30, `the studio has ${ids.length} archaeology finds, not 30`);
same(Object.keys(base.ARCHAEOLOGY_KEILIM_META).sort(), [...ids].sort(), 'the catalogue and the list of finds');

const finds = new Map();
for (const id of ids) {
  const parts = new Map();
  const { root, ...layout } = base.buildArchaeologyArtifact(id, materials, (info, group) => parts.set(info.id, { info, group }), () => {});
  root.updateMatrixWorld(true);
  finds.set(id, { root, parts, layout });
}
const meshes = (id, part) => {
  const found = [];
  const from = part ? finds.get(id).parts.get(part)?.group : finds.get(id).root;
  if (!from) { problems.push(`${id}: there is no part ${part}`); return found; }
  from.traverse((node) => { if (node.isMesh) found.push(node); });
  return found;
};
const lettered = (id, part) => meshes(id, part).filter((node) => node.material.userData.inscription);
const lettering = (id, part) => lettered(id, part).flatMap((node) => node.material.userData.inscription);

// ---------------------------------------------------------------------------
// What the finds say
// ---------------------------------------------------------------------------

const INSCRIPTIONS = [
  ['givon_jar_handle', 'inscribed_handle', ['גבען גדר']],
  ['simon_builder_ossuary', 'long_inscription', ['סמונ בנה הכלה']],
  ['simon_builder_ossuary', 'end_inscription', ['סמונ', 'בנא הכלה']],
  ['first_temple_officials_bullae', 'gemaryahu', ['לגמריהו', '## שפן']],
  ['first_temple_officials_bullae', 'yehuchal', ['ליהוכל ב', 'ן שלמיהו', 'בן שבי']],
  ['theodotus_inscription', 'greek_dedication', [
    'Θ#ΟΔΟΤΟΣΟΥΕΤΤΗΝΟΥΙΕΡΕΥΣΚΑΙ', 'Α#ΧΙΣΥΝΑΓΩΓΟΣΥΙΟΣΑΡΧΙΣΥΝ###', 'Γ#ΥΥΙΩΝΟΣΑΡΧΙΣΥΝ#ΓΩΓΟΥΩΚΟ',
    'ΔΟΜΗΣΕΤΗΝΣΥΝΑΓΩΓΗΝΕΙΣΑΝ##ΝΩ', 'Σ#ΝΝΟΜΟΥΚΑΙΕΙΣ#ΙΔΑΧ#ΝΕΝΤΟΛΩΝΚΑΙ', 'Τ#ΝΞΕΝΩΝΑΚΑ###ΔΩΜΑΤΑΚΑΙΤΑΧΡΗ',
    'Σ#ΗΡΙΑΤΩΝΥΔΑΤΩΝΕΙΣΚΑΤΑΛΥΜΑΤΟΙ', 'Σ#ΡΗΖΟΥΣΙΝΑΠΟΤΗΣΞΕ#ΗΣΗΝΕΘΕΜΕ', 'Λ##ΣΑΝΟΙΠΑΤΕΡΕΣ#ΥΤΟΥΚΑΙΟΙΠΡΕ', 'Σ#ΥΤΕΡΟΙΚΑΙΣΙΜΩΝ#ΔΗΣ',
  ]],
  ['nikanor_ossuary', 'bilingual_inscription', ['ΟΣΤΑ ΤΩΝ ΤΟΥ ΝΕΙΚΑ', 'ΝΟΡΟΣ ΑΛΕΞΑΝΔΡΕΩΣ', 'ΠΟΙΗΣΑΝΤΟΣ ΤΑΣ ΘΥΡΑΣ', 'נקנר אלכסא']],
  ['tmsp_immer_yedayah_bullae', 'bulla_immer', ['#ליהו', '# אמר']],
  ['tmsp_immer_yedayah_bullae', 'bulla_yedayah', ['ליד#יה', '# עשיהו']],
  ['great_revolt_shekel_set', 'half_shekel_year1_chalice', ['חצי השקל', 'א']],
  ['great_revolt_shekel_set', 'half_shekel_year1_pomegranates', ['ירושלם קדשה']],
  ['great_revolt_shekel_set', 'shekel_year3_chalice', ['שקל ישראל', 'שג']],
  ['great_revolt_shekel_set', 'shekel_year3_pomegranates', ['ירושלים הקדושה']],
  ['mattityahu_antigonus_coin', 'coin_menorah_side', ['ΒΑΣΙΛΕΩΣ ΑΝΤΙΓΟΝΟΥ']],
  ['mattityahu_antigonus_coin', 'coin_shulchan_side', ['מתתיה כהן גדול']],
  ['yehud_yrslm_stamp_handles', 'handle_yrslm', [...'ירשלם']],
  ['yehud_yrslm_stamp_handles', 'handle_yehud', ['יהד']],
  ['daka_leyah_seal', 'purity_token', ['דכא', 'ליה']],
  ['qorban_chalk_vessel', 'qorban_sherd', ['קרבן']],
];
const plain = (line) => line.replaceAll('Ϲ', 'Σ');
for (const [id, part, wanted] of INSCRIPTIONS) same(lettering(id, part).map(plain), wanted, `${id} · ${part}`);

const SOREG = ['ΘΕΝΑ ΑΛΛ', 'ΝΤΟΣ ΤΟΥ Π', 'ΤΟΥ ΚΑΙ', 'ΗΦΘΗ ΑΥ', 'ΙΑ ΤΟ ΕΞ', 'ΘΑΝΑΤ'];
const soregFaces = lettered('soreg_warning_stone').map((node) => node.material.userData.inscription.map((line) => line.replaceAll('#', '')));
check(soregFaces.some((lines) => JSON.stringify(lines) === JSON.stringify(SOREG)), `the 1935 fragment does not carry its six lines: ${JSON.stringify(soregFaces)}`);

const siloam = lettering('shiloach_inscription');
same(siloam, [...carving.SHILOACH_LINES], 'the Shiloach inscription');
check(siloam[2]?.endsWith('ובימ.ה'), 'line 3 of the Shiloach inscription lacks the point before its last letter');
check(siloam[4]?.endsWith('.ומ#'), 'line 5 of the Shiloach inscription does not mark its lost last letter');

for (const id of ids) for (const line of lettering(id)) {
  const letters = [...line].filter((ch) => !'#. '.includes(ch));
  const greek = letters.filter((ch) => /[Ͱ-Ͽ]/u.test(ch));
  const hebrew = letters.filter((ch) => /[א-ת]/u.test(ch));
  check(greek.length === letters.length || hebrew.length === letters.length, `${id}: “${line}” mixes scripts or uses a look-alike letter`);
  check(!line.includes('יהוה'), `${id}: “${line}” exposes the Divine Name`);
}

// ---------------------------------------------------------------------------
// How large the finds are, in millimetres on the object itself
// ---------------------------------------------------------------------------

const box = (id, parts, tilt = 0) => {
  const all = new THREE.Box3();
  const [point, turn] = [new THREE.Vector3(), new THREE.Matrix4().makeRotationX(tilt)];
  for (const part of parts) for (const node of meshes(id, part)) {
    const { position } = node.geometry.attributes;
    for (let i = 0; i < position.count; i++) all.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld).applyMatrix4(turn));
  }
  return all.getSize(new THREE.Vector3()).toArray().map((side) => side * 1000);
};
/** Width, height and depth, with `null` for a measure that no source gives. */
const SIZES = [
  ['givon_jar_handle', ['inscribed_handle', 'broken_ends'], 6, [70, 34, null], 1],
  ['simon_builder_ossuary', ['limestone_chest', 'flat_lid'], 1, [590, 330, 280], 2],
  ['first_temple_officials_bullae', ['yehuchal'], 24, [10, null, null], 0.4],
  ['theodotus_inscription', ['limestone_slab'], 1, [750, 410, null], 3],
  ['theodotus_inscription', ['greek_dedication'], 1, [630, 310, null], 4],
  ['nikanor_ossuary', ['ossuary_chest'], 1, [780, 310, 280], 4],
  ['armon_hanatziv_capital', ['capital_body', 'volute_reliefs'], 1, [530, 490, 350], 4],
  ['qeiyafa_limestone_shrine', ['shrine_box', 'recessed_portal', 'triglyph_frieze'], 1, [210, 350, 260], 4],
  ['shiloh_limestone_altar_horn', ['horn_block'], 1, [235, 380, null], 6],
  ['shiloh_ceramic_pomegranate', ['pomegranate_body', 'calyx_petals'], 7, [29, 43, null], 0.8],
  ['shiloh_ceramic_pomegranate', ['calyx_petals'], 7, [17, null, null], 0.8],
  ['ophel_herodian_sundial', ['sundial_block'], 8, [50, 50, null], 0.5],
  ['tmsp_immer_yedayah_bullae', ['bulla_yedayah'], 18, [13, 11, null], 0.6, 0.22],
  ['mattityahu_antigonus_coin', ['coin_menorah_side'], 20, [16, 16, null], 1],
  ['mattityahu_antigonus_coin', ['coin_shulchan_side'], 20, [16, 16, null], 1],
  ['great_revolt_shekel_set', ['half_shekel_year1_chalice'], 14, [19.5, 19.5, null], 0.5, 0.1],
  ['great_revolt_shekel_set', ['shekel_year3_chalice'], 14, [22.25, 22.25, null], 0.6, 0.1],
  ['daka_leyah_seal', ['purity_token'], 16, [20, 20, null], 1.2, 0.25],
];
for (const [id, parts, scale, wanted, slack, tilt] of SIZES) {
  const found = box(id, parts, tilt).map((side) => side / scale);
  wanted.forEach((side, axis) => check(side === null || Math.abs(found[axis] - side) <= slack, `${id} · ${parts.join('+')}: ${'whd'[axis]} is ${found[axis].toFixed(1)} mm, not ${side}`));
  const { measure } = base.ARCHAEOLOGY_KEILIM_META[id];
  if (scale > 1) for (const text of [measure.en, measure.he]) check(new RegExp(`(×|פי )${scale}(?!\\d)`).test(text), `${id}: “${text}” does not state the scale of ${scale}`);
}
const MEASURES = {
  nikanor_ossuary: '78 × 28 × 31', armon_hanatziv_capital: '53 × 49 × 35', shiloh_limestone_altar_horn: '38 × 23.5',
  shiloh_ceramic_pomegranate: '43 × 29', ophel_herodian_sundial: '5 × 5', qeiyafa_limestone_shrine: '35 × 21 × 26',
};
for (const [id, text] of Object.entries(MEASURES)) for (const lang of ['en', 'he']) {
  check(base.ARCHAEOLOGY_KEILIM_META[id].measure[lang].includes(text), `${id}: the ${lang} measure does not say ${text}`);
}

// ---------------------------------------------------------------------------
// How the finds are shaped
// ---------------------------------------------------------------------------

/** True when a line of sight runs through a part without meeting it. */
const clear = (id, part, from, along) => !new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...along)).intersectObjects(meshes(id, part), false).length;
{
  const id = 'simon_builder_ossuary';
  const chest = meshes(id, 'limestone_chest');
  const lid = new THREE.Box3().setFromObject(finds.get(id).parts.get('flat_lid').group);
  const heightAt = (x, z, dir) => new THREE.Raycaster(
    new THREE.Vector3(x, dir > 0 ? 0 : 1, z), new THREE.Vector3(0, dir, 0),
  ).intersectObjects(chest, false)[0]?.point.y;
  const floor = heightAt(0, 0, 1);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const foot = heightAt(end * 0.265, side * 0.115, 1);
      check(floor - foot > 0.01 && floor - foot < 0.04, 'the ossuary needs four short feet');
    }
    check(Math.abs(heightAt(0, side * 0.125, 1) - floor) < 0.005, 'the feet cannot be solid runners');
    const top = heightAt(0, side * 0.128, -1);
    check(top > lid.min.y + 0.005 && top < lid.max.y, 'the lid sits between raised long walls');
    check(Math.abs(heightAt(side * 0.283, 0, -1) - lid.min.y) < 0.002, 'the sliding lid rests on both ends');
  }
  check(lid.min.z > -0.117 && lid.max.z < 0.117, 'the lid must clear the long walls');
  const [dx, dy, dz] = finds.get(id).parts.get('flat_lid').info.explodeOffset;
  check(dx > 0.1 && dy === finds.get(id).parts.get('limestone_chest').info.explodeOffset[1] && dz === 0,
    'the lid should slide along the chest');
}
{
  const { normal, uv } = lettered('givon_jar_handle')[0].geometry.attributes;
  const seam = new Map();
  let pairs = 0;
  for (let i = 0; i < uv.count; i++) {
    if (uv.getY(i) !== 0 && uv.getY(i) !== 1) continue;
    const key = uv.getX(i);
    const n = new THREE.Vector3().fromBufferAttribute(normal, i);
    if (seam.has(key)) {
      pairs++;
      check(seam.get(key).dot(n) > 0.99999, 'Givon handle has a crease along its UV seam');
    } else seam.set(key, n);
  }
  check(pairs && pairs === seam.size, 'missing pairs of UV seam vertices on the Givon handle');
}
{
  const id = 'shiloh_ceramic_pomegranate';
  const [whole, mm] = [new THREE.Box3().setFromObject(finds.get(id).parts.get('calyx_petals').group), 0.007];
  const eye = whole.min.y + 36.5 * mm;
  check(clear(id, 'pomegranate_body', [0, eye, 1], [0, 0, -1]), 'the pomegranate is not pierced from front to back');
  for (const [x, y] of [[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]]) check(clear(id, 'pomegranate_body', [x * mm, eye + y * mm, 1], [0, 0, -1]), 'the hole in the pomegranate is narrower than 3 mm');
  for (const [x, y] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) check(!clear(id, 'pomegranate_body', [x * mm, eye + y * mm, 1], [0, 0, -1]), 'the hole in the pomegranate is wider than 3 mm');
  check(!clear(id, 'pomegranate_body', [0, whole.min.y + 24 * mm, 1], [0, 0, -1]), 'the pomegranate has no body');
}

/** The separate bodies in a mesh, each as the middle of its corners. */
function bodies(node) {
  const { position } = node.geometry.attributes;
  const { index } = node.geometry;
  const [spots, parent] = [new Map(), []];
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const corner = Array.from({ length: position.count }, (_, i) => {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 2e5)).join();
    if (!spots.has(key)) { spots.set(key, parent.length); parent.push(parent.length); }
    return spots.get(key);
  });
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    const [x, y, z] = [0, 1, 2].map((k) => find(corner[index ? index.getX(i + k) : i + k]));
    parent[y] = x;
    parent[find(z)] = x;
  }
  const boxes = new Map();
  for (let i = 0; i < position.count; i++) {
    const body = find(corner[i]);
    if (!boxes.has(body)) boxes.set(body, new THREE.Box3());
    boxes.get(body).expandByPoint(new THREE.Vector3().fromBufferAttribute(position, i));
  }
  return [...boxes.values()];
}
{
  const size = new THREE.Vector3();
  const upright = meshes('qeiyafa_limestone_shrine', 'triglyph_frieze').flatMap(bodies).filter((bar) => bar.getSize(size).y > 0.04 && size.x < 0.01);
  const x = upright.map((bar) => bar.getCenter(new THREE.Vector3()).x).sort((a, b) => a - b);
  check(x.length === 21, `the shrine has ${x.length} upright bars, not 21`);
  const steps = x.slice(1).map((v, i) => v - x[i]);
  const between = steps.filter((_, i) => i % 3 === 2);
  const within = steps.filter((_, i) => i % 3 !== 2);
  check(Math.min(...between) > 1.3 * Math.max(...within), 'the bars of the shrine do not stand in seven groups of three');
}

/** The height map of a carved face, read as 0..1 at a texel, with y up. */
const relief = (node) => {
  const { data, width, height } = node.material.bumpMap.image;
  return { width, height, at: (x, y) => data[(Math.round(y) * width + Math.round(x)) * 4] / 255 };
};
/** How many separate strokes a row of the map crosses. `deep` tells a stroke from the stone. */
const crossings = ({ width, at }, y, deep, from = 0, to = width - 1) => {
  let [count, inside] = [0, false];
  for (let x = from; x <= to; x++) {
    const cut = deep(at(x, y));
    if (cut && !inside) count++;
    inside = cut;
  }
  return count;
};
const incised = (value) => value < 0.5;
const standing = (value) => value > 0.6;
{
  // Cut the shared Paleo-Hebrew glyph by itself. Only its long right stem reaches the baseline.
  const test = new carving.Carving(100, 100);
  const [{ box: { x, y, w, h } }] = test.text(['ג'], { glyphs: carving.KTAV_IVRI, rtl: true, margin: 5, aspect: 1, pen: 0.4 });
  const cut = (u, v) => test.cut[Math.round(y + v * h) * test.w + Math.round(x + u * w)] > 0.5;
  check(cut(0.93, 0) && !cut(0.07, 0) && cut(0, 0.54), 'the Paleo-Hebrew gimel must have a long right stem and a short left arm');
}
{
  const star = relief(lettered('yehud_yrslm_stamp_handles', 'handle_yrslm')[0]);
  let centre = 0;
  for (let y = -52; y <= 52; y++) for (let x = -52; x <= 52; x++) if (Math.hypot(x, y) < 52 && standing(star.at(256 + x, 256 + y))) centre++;
  check(centre === 0, `the centre of the star is not empty: ${centre} raised texels`);
  for (const degrees of [54, 126, 198, 270, 342]) {
    const a = (degrees * Math.PI) / 180;
    let letter = 0;
    for (let y = -30; y <= 30; y++) for (let x = -30; x <= 30; x++) if (standing(star.at(256 + Math.cos(a) * 160 + x, 256 + Math.sin(a) * 160 + y))) letter++;
    check(letter > 150, `the star has no letter in the gap at ${degrees}°`);
  }
}
// Sample the real height maps. An inscription in metadata alone or a flat decal cannot pass.
for (const id of newFinds) for (const node of lettered(id)) {
  const { width, height, at } = relief(node);
  check(Math.min(width, height) >= 400 && node.material.bumpScale > 0, `${id}: low-resolution inscription`);
  const stroke = id === 'first_temple_officials_bullae' ? standing : incised;
  let most = 0;
  for (let y = 0; y < height; y += 3) most = Math.max(most, crossings({ width, at }, y, stroke));
  check(most >= 5, `${id}: only ${most} carved strokes`);
}
{
  const plaque = relief(lettered('theodotus_inscription', 'greek_dedication')[0]);
  let rows = 0, inside = false;
  for (let y = 0; y < plaque.height; y++) {
    const ink = crossings(plaque, y, incised, 125, plaque.width - 60) >= 9;
    if (ink && !inside) rows++;
    inside = ink;
  }
  same(rows, 10, 'Greek lines visible on the plaque');
  for (const row of [0, 1, 2, 9]) {
    const y = 572 - row * 59;
    check(crossings(plaque, y, incised, 19, 57) > 0, `Greek line ${row + 1} must start at the left margin`);
  }
  for (const [left, right] of [[62, 118], [780, 844]]) {
    // Sample the stone between the letter rows to distinguish scars from letter strokes.
    const levels = [5, ...Array.from({ length: 9 }, (_, i) => 70 + i * 59), 610];
    for (const y of levels) {
      check(crossings(plaque, y, incised, left, right) > 0, `Greek panel: interrupted scar near x=${left}, y=${y}`);
    }
  }
  const id = 'first_temple_officials_bullae';
  const stamp = lettered(id, 'gemaryahu')[0];
  const size = new THREE.Box3().setFromObject(stamp).getSize(new THREE.Vector3()).multiplyScalar(1000 / 24);
  check(Math.abs(size.x - 9.5) < 0.2 && Math.abs(size.y - 6.5) < 0.2, 'WSS 470 impression dimensions');
  const field = relief(stamp);
  const middle = Math.round(field.height / 2);
  const rules = [];
  for (let y = middle - 20; y <= middle + 20; y++) {
    let length = 0;
    for (let x = 0; x < field.width; x++) if (standing(field.at(x, y))) length++;
    if (length > field.width * 0.7) rules.push(y);
  }
  check(rules.length && rules.filter((y, i) => !i || rules[i - 1] < y - 1).length === 2, 'double horizontal rule on Gemaryahu’s sealing');
  for (let y = middle + 30; y < middle + 147; y++) {
    const inside = 320 - 295 * Math.sqrt(1 - ((y - middle) / 194) ** 2);
    check(!standing(field.at(inside + 9, y)), 'Gemaryahu’s final vav or dot meets the oval border');
  }
  const unruled = relief(lettered(id, 'yehuchal')[0]);
  for (let y = 0; y < unruled.height; y++) {
    let run = 0;
    for (let x = 0; x < unruled.width; x++) {
      run = standing(unruled.at(x, y)) ? run + 1 : 0;
      if (run > unruled.width / 2) { check(false, 'an extra rule crosses Yehuchal’s bulla'); break; }
    }
  }
}
const facing = (node) => new THREE.Vector3().fromBufferAttribute(node.geometry.attributes.normal, 0).transformDirection(node.matrixWorld).toArray().map(Math.round);
// Cast through each inset face. Its backing must be just behind it, without a
// coplanar surface competing for depth. Givon's letters use the clay's own UVs.
for (const id of newFinds) for (const node of lettered(id)) {
  const bounds = new THREE.Box3().setFromObject(node);
  if (id === 'givon_jar_handle') {
    check(bounds.max.z - bounds.min.z > 0.1, 'the Givon inscription must follow the curved strap');
    continue;
  }
  const normal = new THREE.Vector3(...facing(node));
  const from = bounds.getCenter(new THREE.Vector3()).add(normal);
  const hits = new THREE.Raycaster(from, normal.negate()).intersectObjects(meshes(id), false);
  const backing = hits.find((hit) => hit.object !== node);
  const gap = backing?.distance - hits[0]?.distance;
  check(hits[0]?.object === node && gap > 0.0001 && gap < 0.002, `${id}: carved face gap ${gap} m`);
}
{
  const id = 'ophel_herodian_sundial';
  const back = meshes(id, 'incised_menorah_back').filter((node) => node.material.bumpMap);
  check(back.length === 1, 'the back of the sundial does not have one carved face');
  same(facing(back[0]), [0, 0, -1], 'the Menorah side of the sundial faces');
  check(crossings(relief(back[0]), 390, incised, 90, 420) === 7, `the Menorah on the sundial has ${crossings(relief(back[0]), 390, incised, 90, 420)} branches, not 7`);
  const rear = new THREE.Box3().setFromObject(finds.get(id).parts.get('sundial_block').group).min.z;
  check(Math.abs(new THREE.Box3().setFromObject(back[0]).min.z - rear) < 0.003, 'the Menorah does not lie on the back of the sundial');
  const dial = meshes(id, 'hour_line_dial').filter((node) => node.material.bumpMap);
  const hours = Math.max(...Array.from({ length: 40 }, (_, i) => crossings(relief(dial[0]), 150 + i * 5, incised)));
  check(hours === 11, `the sundial has ${hours} hour lines, not 11`);
  const words = finds.get(id).parts.get('incised_menorah_back').info.detail;
  check(/does not decide/.test(words.en) && /אין בה הכרעה/.test(words.he), 'the Menorah on the sundial is not marked as leaving the halachic dispute open');
}
same(facing(lettered('simon_builder_ossuary', 'long_inscription')[0]), [0, 0, 1], 'Simon’s long side faces');
same(facing(lettered('simon_builder_ossuary', 'end_inscription')[0]), [1, 0, 0], 'Simon’s short side faces');
same(facing(lettered('nikanor_ossuary', 'bilingual_inscription')[0]), [1, 0, 0], 'the inscription of Nikanor faces');

// ---------------------------------------------------------------------------
// What the labels say
// ---------------------------------------------------------------------------

const words = ids.map((id) => {
  const meta = base.ARCHAEOLOGY_KEILIM_META[id];
  const texts = [...['title', 'shortTitle', 'subtitle', 'measure', 'summary', 'citation'].map((key) => [`${id}.${key}`, meta[key]]),
    ...[...finds.get(id).parts.values()].flatMap(({ info }) => ['name', 'measure', 'detail', 'citation'].map((key) => [`${id}/${info.id}.${key}`, info[key]]))];
  return { id, texts };
});
for (const { texts } of words) for (const [where, text] of texts) {
  check(!forbidden.test(text.en + text.he), `${where}: Divine Name on a part card`);
  check(text.en?.trim() && text.he?.trim(), `${where}: a language is missing`);
  check(!/[A-Za-z]/.test(text.he), `${where}: the Hebrew has Latin letters: ${text.he}`);
  // Hebrew that opens with a bracket needs direction marks inside an English line, or its parts change places.
  check(!/(?:^|[A-Za-z][^א-ת]*)\[[^\]A-Za-z]*[א-ת]/.test(text.en.replace(/\u2067[^\u2069]*\u2069/g, '')), `${where}: Hebrew opens with a bracket and has no direction marks: ${text.en}`);
}
const joined = (id, lang) => words.find((entry) => entry.id === id).texts.map(([, text]) => text[lang]).join('\n');
const LEFT_OUT = {
  nikanor_ossuary: ['נקנור', '72 × 30 × 38'],
  tmsp_immer_yedayah_bullae: ['לאמר', 'פחשר', 'papyrus', 'פפירוס', '[...ל]'],
  mattityahu_antigonus_coin: ['Obverse', 'Reverse', 'פנים המטבע', 'גב המטבע'],
  soreg_warning_stone: ['מלוטשת', 'Rockefeller', 'רוקפלר'],
  qorban_chalk_vessel: ['1969'],
  daka_leyah_seal: ['2004', '×6', 'פי 6'],
  shiloh_ceramic_pomegranate: ['hollow', 'חלול'],
  ophel_herodian_sundial: ['30 × 28 × 26'],
  armon_hanatziv_capital: ['1.05 × 0.52'],
};
for (const [id, wrong] of Object.entries(LEFT_OUT)) for (const text of wrong) {
  check(!`${joined(id, 'en')}\n${joined(id, 'he')}`.includes(text), `${id}: a label still says “${text}”`);
}
const PUT_IN = {
  nikanor_ossuary: ['נקנר אלכסא', 'ΟΣΤΑ ΤΩΝ ΤΟΥ ΝΕΙΚΑ', 'ΝΟΡΟΣ ΑΛΕΞΑΝΔΡΕΩΣ', 'ΠΟΙΗΣΑΝΤΟΣ ΤΑΣ ΘΥΡΑΣ'],
  tmsp_immer_yedayah_bullae: ['[...]ליהו / [בן] אמר', 'ליד[ע]יה', '[בן] עשיהו', 'Some scholars propose', 'woven cloth'],
  great_revolt_shekel_set: ['חצי השקל', 'ירושלם קדשה', 'שקל ישראל', 'ירושלים הקדושה', 'שג'],
  mattityahu_antigonus_coin: ['Menorah side', 'Shulchan side', 'מתתיה כהן גדול', 'ΒΑΣΙΛΕΩΣ ΑΝΤΙΓΟΝΟΥ'],
  soreg_warning_stone: ['Israel Museum', '1936-989', 'מוזיאון ישראל'],
  qorban_chalk_vessel: ['1968'],
  daka_leyah_seal: ['2011'],
};
for (const [id, right] of Object.entries(PUT_IN)) for (const text of right) check(`${joined(id, 'en')}\n${joined(id, 'he')}`.includes(text), `${id}: no label says “${text}”`);
const tray = base.ARCHAEOLOGY_KEILIM_META.mishkan_yarns_specimen_tray.title;
for (const [en, he] of [['Techeiles', 'תכלת'], ['Argaman', 'ארגמן'], ['Tola’as Shani', 'תולעת שני'], ['Shesh', 'שש']]) {
  check(tray.en.includes(en) && tray.he.includes(he), `the yarn tray does not name ${en} in both titles`);
}

// ---------------------------------------------------------------------------
// The solids
// ---------------------------------------------------------------------------

const [a, c, n, m] = Array.from({ length: 4 }, () => new THREE.Vector3());
for (const [id, { root, parts, layout }] of finds) {
  let [triangles, against, dull] = [0, 0, 0];
  for (const { info, group } of parts.values()) {
    let solids = 0;
    group.traverse((node) => { if (node.isMesh) solids++; });
    check(solids > 0, `${id}: ${info.id} is empty`);
    check(!more.MORE_ARCHAEOLOGY_KEILIM_IDS.includes(id) || info.explodeOffset[1] >= 0, `${id}: ${info.id} explodes into the plinth`);
  }
  root.traverse((node) => {
    check(!node.isLight, `${id}: a light is built into the model`);
    if (!node.isMesh) return;
    const { position, normal } = node.geometry.attributes;
    const { index } = node.geometry;
    check([node.material].flat().every((material) => material.side === THREE.FrontSide), `${id}: a material is not front-sided`);
    for (const value of position.array) if (!Number.isFinite(value)) { check(false, `${id}: a corner is not finite`); break; }
    const count = index?.count ?? position.count;
    triangles += (count / 3) * (node.isInstancedMesh ? node.count : 1);
    const at = (i) => (index ? index.getX(i) : i);
    for (let i = 0; i < count; i += 3) {
      a.fromBufferAttribute(position, at(i));
      n.fromBufferAttribute(position, at(i + 1)).sub(a).cross(c.fromBufferAttribute(position, at(i + 2)).sub(a));
      if (n.length() < 1e-11) continue;
      m.set(0, 0, 0);
      for (const k of [0, 1, 2]) {
        m.add(a.fromBufferAttribute(normal, at(i + k)));
        if (Math.abs(a.length() - 1) > 0.02) dull++;
      }
      if (n.normalize().dot(m.normalize()) < -0.05) against++;
    }
  });
  if (REPORT) console.log(id.padEnd(34), String(Math.round(triangles)).padStart(7), 'triangles', String(against).padStart(4), 'against', String(dull).padStart(4), 'dull', [...parts.keys()].join(' '));
  const budget = newFinds.includes(id) ? 25000 : 80000;
  check(triangles < budget, `${id}: ${Math.round(triangles)} triangles, over the budget of ${budget}`);
  check(against === 0, `${id}: ${against} triangles face against their normals`);
  check(dull === 0, `${id}: ${dull} normals that are not of unit length`);
  layout.disposeExtras?.();
}

// ---------------------------------------------------------------------------
// Every solid, material and map is freed when the next find opens
// ---------------------------------------------------------------------------

const [live, watched, shared] = [new Map(), new WeakSet(), new Set(library.values())];
let freed = 0;
const track = (root, id) => root.traverse((node) => {
  if (!node.isMesh) return;
  const own = [node.geometry, ...[node.material].flat()];
  for (const material of [node.material].flat()) own.push(...Object.values(material).filter((value) => value?.isTexture));
  for (const thing of own) {
    if (shared.has(thing)) continue;
    live.set(thing, `${id}: ${thing.type || thing.constructor.name}`);
    if (watched.has(thing)) continue;
    watched.add(thing);
    thing.addEventListener('dispose', () => { if (live.delete(thing)) freed++; });
  }
});
const stage = createKeilimInspector(materials, { localClippingEnabled: false });
const pivot = stage.group.getObjectByName('KeilimStudioPivot');
for (const id of [...ids, ids[0]]) {
  stage.load(id);
  if (newFinds.includes(id)) {
    const aspect = 390 / 844;
    const { pos, target } = stage.getCameraPreset(aspect, 0);
    const camera = new THREE.PerspectiveCamera(42, aspect, 0.01, 100);
    camera.position.copy(pos);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const p = new THREE.Vector3();
    let edge = 0;
    for (const [part] of finds.get(id).parts) {
      if (part === 'display_plinth') continue;
      for (const node of meshes(id, part)) {
        const { position } = node.geometry.attributes;
        for (let i = 0; i < position.count; i++) {
          p.fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld).project(camera);
          edge = Math.max(edge, Math.abs(p.x));
        }
      }
    }
    check(edge < 0.95 && edge > 0.6, `${id}: portrait framing reaches ${edge} of the screen`);
  }
  check(!live.size, `opening ${id} left ${live.size} live, such as ${[...live.values()].slice(0, 3).join('; ')}`);
  live.clear();
  track(pivot, id);
}
stage.dispose();
check(!live.size, `closing the studio left ${live.size} live, such as ${[...live.values()].slice(0, 3).join('; ')}`);

await vite.close();
if (problems.length) {
  console.error(`FAIL  Studio archaeology: ${problems.length} problems\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}
console.log(`PASS  Studio archaeology: ${ids.length} finds (${INSCRIPTIONS.length + 2} inscriptions, ${SIZES.length} sizes, shapes, labels, solids), and ${freed} solids, materials and maps freed`);
process.exit(0);
