import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HAS_LATIN = /[A-Za-z]/;

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walkFiles(full, exts, out);
    } else if (!exts || exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function assertPureHebrewValue(value, trace) {
  if (typeof value === 'string') {
    assert.ok(value.trim().length > 0, `Empty Hebrew string at ${trace}`);
    assert.ok(!HAS_LATIN.test(value), `Latin characters found in Hebrew text at ${trace}: ${JSON.stringify(value)}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertPureHebrewValue(item, `${trace}[${idx}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      assertPureHebrewValue(v, `${trace}.${k}`);
    }
  }
}

function checkAllHeFields(node, trace) {
  if (Array.isArray(node)) {
    node.forEach((item, idx) => checkAllHeFields(item, `${trace}[${idx}]`));
    return;
  }
  if (!node || typeof node !== 'object') return;
  for (const [k, v] of Object.entries(node)) {
    if (k === 'he') {
      assertPureHebrewValue(v, `${trace}.he`);
    } else {
      checkAllHeFields(v, `${trace}.${k}`);
    }
  }
}

function checkInlineHeLiterals(filePath) {
  const rel = path.relative(ROOT, filePath);
  const src = fs.readFileSync(filePath, 'utf8');
  const re = /\bhe\s*:\s*(['"])((?:\\.|(?!\1)[^\\])*)\1/g;
  for (const match of src.matchAll(re)) {
    const val = match[2];
    assert.ok(val.trim().length > 0, `Empty inline he literal in ${rel}`);
    assert.ok(!HAS_LATIN.test(val), `Latin characters in inline he literal in ${rel}: ${JSON.stringify(val)}`);
  }
}

async function checkSceneBatches(vite) {
  const THREE = await import('three');
  const { AMAH } = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const { MATMONIYOS_CAMERA, buildMatmoniyosCutaway } = await vite.ssrLoadModule('/src/builders/matmoniyosCutaway.ts');
  const { buildHarHabayisLife } = await vite.ssrLoadModule('/src/builders/harHabayisLife.ts');
  const { SourcePicker } = await vite.ssrLoadModule('/src/engine/sourcePicker.ts');
  const base = new THREE.MeshStandardMaterial();
  base.userData.tileMeters = [1, 1];
  const library = { avneiShish: base, jerusalemLimestone: base, pureGold: base, lebanonCedar: base, corinthianBronze: base };
  const vault = buildMatmoniyosCutaway(library);
  const life = buildHarHabayisLife(library);
  const scene = new THREE.Scene();
  scene.matrixAutoUpdate = false;
  scene.add(vault.group, life.group);
  scene.updateMatrixWorld();
  const { pos, target, fov } = MATMONIYOS_CAMERA;
  const camera = new THREE.PerspectiveCamera(fov, 16 / 9, 0.35, 2000);
  camera.position.fromArray(pos).multiplyScalar(AMAH);
  camera.lookAt(new THREE.Vector3(...target).multiplyScalar(AMAH));
  camera.updateMatrixWorld();
  vault.update(1);
  assert.equal(new SourcePicker([vault.group], camera).pick(0, 0), 'even_hashtiyah');

  // An off-screen crowd must be intact when the exporter requests a full pose.
  const robe = life.group.getObjectByName('har-habayis: robe');
  const { count, geometry } = robe;
  assert.ok(count > 0);
  camera.position.set(0, 500, 0);
  camera.lookAt(0, 600, 0);
  camera.updateMatrixWorld();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  life.updateForView(1, frustum, camera, 360);
  assert.equal(robe.count, 0);
  life.update(1);
  assert.equal(robe.count, count);
  assert.equal(robe.geometry, geometry);
  life.dispose();
  vault.dispose();
  assert.equal(scene.children.length, 0);
  base.dispose();
}

async function main() {
  console.log('1/5 Running TypeScript typecheck...');
  execFileSync(path.join(ROOT, 'node_modules', '.bin', 'tsc'), ['--noEmit'], { cwd: ROOT, stdio: 'inherit' });

  console.log('2/5 Checking zero Sefaria & zero 10-step / Septuagint references...');
  const textFiles = [
    ...walkFiles(path.join(ROOT, 'src'), ['.ts', '.css', '.html', '.json']),
    ...walkFiles(path.join(ROOT, 'docs'), ['.md', '.txt']),
    ...(fs.existsSync(path.join(ROOT, 'README.md')) ? [path.join(ROOT, 'README.md')] : []),
  ];
  for (const file of textFiles) {
    const rel = path.relative(ROOT, file);
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(!/sefaria/i.test(content), `Forbidden Sefaria reference in ${rel}`);
    assert.ok(!/Septuagint|התרגום היווני|ulam_steps_10/i.test(content), `Forbidden 10-step / Septuagint reference in ${rel}`);
  }

  console.log('3/5 Loading live data modules via Vite SSR...');
  const vite = await createServer({
    root: ROOT,
    server: { middlewareMode: true },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    logLevel: 'silent',
  });

  try {
    const [
      sourcesMod,
      sourcesHeMod,
      i18nMod,
      shittosMod,
      erasMod,
      storiesMod,
      playthroughsMod,
      worldDataMod,
      grandeurMod,
      eventsMod,
    ] = await Promise.all([
      vite.ssrLoadModule('/src/data/sources.ts'),
      vite.ssrLoadModule('/src/data/sourcesHe.ts'),
      vite.ssrLoadModule('/src/data/i18n.ts'),
      vite.ssrLoadModule('/src/data/shittos.ts'),
      vite.ssrLoadModule('/src/data/eras.ts'),
      vite.ssrLoadModule('/src/data/stories.ts'),
      vite.ssrLoadModule('/src/data/playthroughs.ts'),
      vite.ssrLoadModule('/src/data/playthroughWorldData.ts'),
      vite.ssrLoadModule('/src/data/grandeur.ts'),
      vite.ssrLoadModule('/src/data/events.ts'),
    ]);

    console.log('4/5 Verifying source parity, Shittos invariants & pure Hebrew...');
    const enIds = sourcesMod.SOURCE_ENTRIES.map((e) => e.id).sort();
    const heIds = Object.keys(sourcesHeMod.SOURCE_ENTRIES_HE).sort();
    const textIds = Object.keys(sourcesHeMod.SOURCE_TEXTS_HE).sort();
    assert.deepEqual(heIds, enIds, 'SOURCE_ENTRIES_HE IDs do not match SOURCE_ENTRIES');
    assert.deepEqual(textIds, enIds, 'SOURCE_TEXTS_HE IDs do not match SOURCE_ENTRIES');

    await i18nMod.ensureHebrewSources();
    for (const id of enIds) {
      assert.deepEqual(i18nMod.getLocalizedSource(id, 'he'), sourcesHeMod.SOURCE_ENTRIES_HE[id], `Lazy Hebrew lookup mismatch for ${id}`);
    }

    assertPureHebrewValue(i18nMod.UI_STRINGS.he, 'UI_STRINGS.he');
    assertPureHebrewValue(i18nMod.CHAPTER_HE, 'CHAPTER_HE');
    assertPureHebrewValue(i18nMod.POI_HE, 'POI_HE');
    assertPureHebrewValue(sourcesHeMod.SOURCE_ENTRIES_HE, 'SOURCE_ENTRIES_HE');

    const { ULAM } = await vite.ssrLoadModule('/src/data/dimensions.ts');
    const ulam = erasMod.TEMPLE_ERA_MAP.bayis_shlishi.highlights.find(({ id }) => id === 'shlishi-ulam');
    assert.equal(ULAM.stairs.length, 12);
    assert.match(ulam.en.detail, /twelve steps/i);
    assert.match(ulam.he.detail, /שתים עשרה מעלות/);

    await checkSceneBatches(vite);
    const defaultKeys = Object.keys(shittosMod.DEFAULT_SHITTAH).sort();
    const controlKeys = shittosMod.SHITTAH_CONTROLS.map((c) => c.key).sort();
    assert.equal(shittosMod.SHITTAH_CONTROLS.length, 14, 'Expected 14 Shittos controls');
    assert.deepEqual(controlKeys, defaultKeys, 'SHITTAH_CONTROLS keys do not match DEFAULT_SHITTAH');
    assert.ok(!('ulamSteps' in shittosMod.DEFAULT_SHITTAH), 'ulamSteps must not exist in DEFAULT_SHITTAH');
    assert.equal(shittosMod.DEFAULT_SHITTAH.ezrasNashim, 'omitted', 'DEFAULT_SHITTAH.ezrasNashim must default to omitted');
    for (const presetId of ['rambam_rebbe', 'tosefos_yom_tov']) {
      const preset = shittosMod.SHITTAH_PRESETS.find((p) => p.id === presetId);
      assert.ok(preset, `Missing preset ${presetId}`);
      assert.equal(preset.options.ezrasNashim, 'included', `${presetId} must include ezrasNashim`);
    }
    checkAllHeFields(shittosMod.SHITTAH_PRESETS, 'SHITTAH_PRESETS');
    checkAllHeFields(shittosMod.SHITTAH_CONTROLS, 'SHITTAH_CONTROLS');

    console.log('5/5 Verifying stories, playthroughs, events & UI Hebrew strings...');
    const validCues = new Set([
      'shiloh_whisper',
      'shofar_fanfare',
      'levitical_choir',
      'celestial_fire',
      'ketores_hush',
      'bikkurim_flute',
      'ruin_wind',
      'geulah_chorus',
    ]);
    const storyList = Object.values(storiesMod.TANACH_STORIES);
    assert.equal(storyList.length, 19, 'Expected 19 stories');
    const { STORY_GROUPS, STORY_MENU } = grandeurMod;
    assert.deepEqual(STORY_MENU.map(s => s.id).sort(), Object.keys(storiesMod.TANACH_STORIES).sort());
    assert.deepEqual(STORY_GROUPS.map(g => STORY_MENU.filter(s => s.group === g.id).length), [3, 4, 3, 7, 2]);
    const { PASSPORT_STORY_IDS } = await vite.ssrLoadModule('/src/data/progressStore.ts');
    assert.deepEqual(PASSPORT_STORY_IDS, STORY_MENU.map(s => s.id));
    const sceneIds = new Set();
    const validSourceIds = new Set(Object.keys(sourcesMod.SOURCE_MAP));
    let sceneCount = 0;
    for (const story of storyList) {
      checkAllHeFields(story, `TANACH_STORIES.${story.id}`);
      assert.equal(story.scenes.length, 4, story.id);
      for (const scene of story.scenes) {
        assert.ok(!sceneIds.has(scene.id), `Duplicate scene ${scene.id}`);
        sceneIds.add(scene.id);
        sceneCount += 1;
        assert.ok(Object.hasOwn(erasMod.TEMPLE_ERA_MAP, scene.era), `Invalid era ${scene.era} in story scene ${scene.id}`);
        assert.ok(validCues.has(scene.audioCue), `Missing or invalid audioCue ${scene.audioCue} in story scene ${scene.id}`);
        assert.ok(scene.glide.length >= 2, `Expected >=2 glide keyframes in story scene ${scene.id}`);
        if (scene.sourceId) assert.ok(validSourceIds.has(scene.sourceId), `Invalid sourceId ${scene.sourceId} in story scene ${scene.id}`);
      }
    }
    assert.equal(sceneCount, 76, 'Expected 76 story scenes across 19 stories');

    const checkSourceIds = (node, trace) => {
      if (Array.isArray(node)) { node.forEach((v, i) => checkSourceIds(v, `${trace}[${i}]`)); return; }
      if (!node || typeof node !== 'object') return;
      for (const [k, v] of Object.entries(node)) {
        if (k === 'sourceId' && typeof v === 'string') {
          assert.ok(validSourceIds.has(v), `Invalid sourceId ${v} at ${trace}.sourceId`);
        } else {
          checkSourceIds(v, `${trace}.${k}`);
        }
      }
    };
    checkSourceIds(playthroughsMod.PLAYTHROUGHS, 'PLAYTHROUGHS');
    checkSourceIds(worldDataMod, 'playthroughWorldData');

    checkAllHeFields(playthroughsMod.PLAYTHROUGHS, 'PLAYTHROUGHS');
    checkAllHeFields(playthroughsMod.PLAYTHROUGH_SUMMARIES, 'PLAYTHROUGH_SUMMARIES');
    checkAllHeFields(worldDataMod, 'playthroughWorldData');
    checkAllHeFields(grandeurMod, 'grandeur');
    checkAllHeFields(eventsMod, 'events');

    // New data modules: pure Hebrew in every `he` field and valid sourceIds in the exported data.
    const newDataModules = {};
    for (const name of ['guidedTours', 'parshaLinks', 'kedushahZones', 'curricula', 'storiesExtraEarly', 'storiesExtraLater']) {
      newDataModules[name] = await vite.ssrLoadModule(`/src/data/${name}.ts`);
      checkAllHeFields(newDataModules[name], name);
      checkSourceIds(newDataModules[name], name);
    }
    assert.ok(newDataModules.guidedTours.GUIDED_TOURS.length > 0, 'Expected guided tours');
    assert.ok(newDataModules.curricula.STARTER_SHIURIM.length > 0, 'Expected starter shiurim');
    assert.ok(Object.keys(newDataModules.parshaLinks.PARSHA_SPOTLIGHTS).length > 0, 'Expected parsha spotlights');

    // Exercise both lazy scene registries, including skips between the two casts.
    const { createStoryStage } = await vite.ssrLoadModule('/src/builders/storyStage.ts');
    const stage = createStoryStage();
    try {
      const extras = { ...newDataModules.storiesExtraEarly.EARLY_EXTRA_STORIES, ...newDataModules.storiesExtraLater.LATER_EXTRA_STORIES };
      for (const story of Object.values(extras)) {
        assert.equal(storiesMod.TANACH_STORIES[story.id], story);
        for (const scene of story.scenes) {
          stage.setScene(scene.id, (x, z, y = 0) => [x, y, z]);
          assert.ok(stage.group.children.length, `Missing staging for ${scene.id}`);
          for (const t of [0, scene.durationSec / 2, scene.durationSec]) {
            stage.update(t, t);
            stage.group.updateMatrixWorld(true);
            stage.group.traverse(o => {
              assert.ok(o.matrixWorld.elements.every(Number.isFinite), `Invalid transform in ${scene.id}`);
              if (o.isInstancedMesh) assert.ok(o.instanceMatrix.array.every(Number.isFinite), `Invalid instances in ${scene.id}`);
            });
          }
        }
      }
    } finally {
      stage.dispose();
    }
    assert.equal(stage.group.children.length, 0);

    // Builder sources: inline `he:` literals and literal sourceId strings.
    const checkSourceIdLiterals = (rel) => {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      for (const m of src.matchAll(/\bsourceId\s*:\s*(['"])([^'"]+)\1/g)) {
        assert.ok(validSourceIds.has(m[2]), `Invalid sourceId ${m[2]} in ${rel}`);
      }
    };
    const extraBuilders = [
      'src/builders/keilimExtraArchitecture.ts',
      'src/builders/keilimExtraService.ts',
      'src/builders/keilimExtraSpecialist.ts',
    ];
    for (const rel of [...extraBuilders, ...Object.keys(newDataModules).map((n) => `src/data/${n}.ts`)]) {
      checkInlineHeLiterals(path.join(ROOT, rel));
      checkSourceIdLiterals(rel);
    }

    for (const rel of [
      'src/builders/storyStage.ts',
      'src/builders/storyStageExtraEarly.ts',
      'src/builders/storyStageExtraLater.ts',
      'src/builders/keilimInspector.ts',
      'src/ui/keilimInspectorUi.ts',
      'src/ui/playthroughOverlay.ts',
      'src/ui/storyTheater.ts',
      'src/engine/vrController.ts',
    ]) {
      checkInlineHeLiterals(path.join(ROOT, rel));
    }

    console.log(`ALL CHECKS PASSED (${enIds.length} sources, ${sceneCount} story scenes, ${shittosMod.SHITTAH_CONTROLS.length} shittos controls, 0 Latin in Hebrew).`);
  } finally {
    await vite.close();
  }
}

main().catch((err) => {
  console.error('\nTEST FAILURE:', err?.stack ?? err);
  process.exit(1);
});
