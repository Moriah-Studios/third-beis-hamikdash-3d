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

async function checkVisibilityAndWallClamping(vite) {
  const THREE = await import('three');
  const { AMAH } = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const { VisibilitySet, HOUSES } = await vite.ssrLoadModule('/src/engine/visibility.ts');
  const { WalkGround } = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');

  // 1. Bayis Sheni & Ezra Amah Traksin portals cover both opposite-folded Yoma 5:1 openings (south +Z and north -Z).
  for (const era of ['bayis_sheni', 'bayis_sheni_ezra']) {
    const portal = HOUSES[era].portals[2];
    assert.ok(portal, `Expected PORTALS[2] in ${era}`);
    assert.ok(portal.containsPoint(new THREE.Vector3(-113.5 * AMAH, 25 * AMAH, 8 * AMAH)), `${era} PORTALS[2] must cover south (+Z) Amah Traksin opening`);
    assert.ok(portal.containsPoint(new THREE.Vector3(-113.5 * AMAH, 25 * AMAH, -8 * AMAH)), `${era} PORTALS[2] must cover north (-Z) Amah Traksin opening`);
  }

  // 2. Moving-figure inside classification across all 6 eras + cutaway override.
  const stubRenderer = { shadowMap: { render: () => {}, autoUpdate: true, needsUpdate: true } };
  const scene = new THREE.Scene();
  const vis = new VisibilitySet(scene, stubRenderer);
  const sun = new THREE.Vector3(0.4, 0.8, 0.4).normalize();
  const makeFigure = (xAmos, floorAmos, zAmos, zPadM = 0) => {
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.7, 0.4), new THREE.MeshBasicMaterial());
    group.add(mesh);
    group.position.set(xAmos * AMAH, floorAmos * AMAH, zAmos * AMAH);
    group.updateWorldMatrix(true, true);
    // Replicate kohanim.ts double-padding (-0.55 m below floor, plus Menorah Z expansion).
    const bounds = new THREE.Box3(
      new THREE.Vector3((xAmos - 0.8) * AMAH, floorAmos * AMAH - 0.55, zAmos * AMAH - 0.6 - zPadM),
      new THREE.Vector3((xAmos + 0.8) * AMAH, floorAmos * AMAH + 2.0, zAmos * AMAH + 0.6 + zPadM),
    );
    group.userData.worldBounds = bounds;
    return { group, mesh };
  };

  const eraChecks = [
    { era: 'bayis_shlishi', x: -100, floor: 9, z: 7.5, zPadM: 1.2, cam: [-98, 16, 24], look: [-98, 12, 0] },
    { era: 'bayis_sheni', x: -100, floor: 22.08, z: 7.5, zPadM: 1.2, cam: [-98, 28, 24], look: [-98, 25, 0] },
    { era: 'bayis_sheni_ezra', x: -100, floor: 22.08, z: 7.5, zPadM: 1.2, cam: [-98, 28, 24], look: [-98, 25, 0] },
    { era: 'bayis_rishon', x: -100, floor: 0.08, z: 0, zPadM: 0, cam: [-98, 8, 24], look: [-98, 4, 0] },
    { era: 'mishkan', x: -110, floor: 0.04, z: 0, zPadM: 0, cam: [-110, 5, 16], look: [-110, 3, 0] },
    { era: 'shiloh', x: -110, floor: 0.04, z: 0, zPadM: 0, cam: [-110, 5, 16], look: [-110, 3, 0] },
  ];

  for (const spec of eraChecks) {
    const root = new THREE.Group();
    const insideFig = makeFigure(spec.x, spec.floor, spec.z, spec.zPadM);
    const outsideFig = makeFigure(spec.cam[0], spec.floor + 2, spec.cam[2] - 6, 0);
    root.add(insideFig.group, outsideFig.group);
    scene.add(root);
    vis.setEra(spec.era);
    vis.add(root);

    const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 1000);
    cam.position.set(...spec.cam.map((v) => v * AMAH));
    cam.lookAt(...spec.look.map((v) => v * AMAH));
    cam.updateMatrixWorld();
    vis.update(cam, sun, 0.1, 720);

    assert.equal(insideFig.mesh.layers.mask, 0, `${spec.era}: padded interior Kohen must be culled from exterior side view`);
    assert.equal(outsideFig.mesh.layers.mask, 1, `${spec.era}: exterior figure must remain visible`);

    if (spec.era === 'bayis_shlishi') {
      cam.position.set(-98 * AMAH, 43 * AMAH, 24 * AMAH);
      cam.lookAt(-98 * AMAH, 12 * AMAH, 0);
      cam.updateMatrixWorld();
      vis.setCutaway(true);
      vis.update(cam, sun, 0.1, 720);
      assert.equal(insideFig.mesh.layers.mask, 1, 'Sanctuary cutaway must keep interior figures visible from z=24');
      vis.setCutaway(false);
    }

    vis.remove(root);
    scene.remove(root);
    insideFig.mesh.geometry.dispose();
    insideFig.mesh.material.dispose();
    outsideFig.mesh.geometry.dispose();
    outsideFig.mesh.material.dispose();
  }

  // 3. WalkGround.rayWallClearFraction blocks Heichal/Partition walls, ignores vessels and origin-containing solids.
  const ground = new WalkGround();
  const wallFrac = ground.rayWallClearFraction(-95, 13, 0, -95, 13, 15, 0.75);
  assert.ok(wallFrac < 1 && wallFrac * 15 < 10, `Expected Heichal south wall hit inside z<10, got frac=${wallFrac}`);
  const partFrac = ground.rayWallClearFraction(-105, 13, 5, -120, 13, 5, 0.75);
  assert.ok(partFrac < 1 && -105 - partFrac * 15 > -112, `Expected Partition wall hit before x=-112, got frac=${partFrac}`);
  assert.equal(ground.rayWallClearFraction(-92, 10.5, 0, -98, 10.5, 0, 0.75), 1, 'Mizbeach HaZahav must not block orbit camera');
  assert.equal(ground.rayWallClearFraction(-98, 10.5, -7.5, -102, 10.5, -7.5, 0.75), 1, 'Shulchan must not block orbit camera');
  assert.equal(ground.rayWallClearFraction(-113, 13, 2.1, -113, 13, 0, 0.75), 1, 'Origin-containing Paroches solid must be skipped');
  assert.equal(ground.hitsTallWall(-95, 13, 10.5, 0.75), true, 'South Heichal wall must be flagged by hitsTallWall');
  assert.equal(ground.hitsTallWall(-95, 10.5, 0, 0.75), false, 'Mizbeach HaZahav must not be flagged as tall wall');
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
    await checkVisibilityAndWallClamping(vite);
    const defaultKeys = Object.keys(shittosMod.DEFAULT_SHITTAH).sort();
    const controlKeys = shittosMod.SHITTAH_CONTROLS.map((c) => c.key).sort();
    assert.equal(shittosMod.SHITTAH_CONTROLS.length, 18, 'Expected 18 Shittos controls');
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
    const { SHITTAH_CONTROLS, SHITTAH_PRESETS, DEFAULT_SHITTAH, shittahChoice, shittahChoices } = shittosMod;
    for (const control of SHITTAH_CONTROLS) {
      const { key, values } = control;
      assert.ok(values.length >= 2, `${key}: a control needs two or more options`);
      assert.equal(new Set(values).size, values.length, `${key}: repeated option`);
      assert.equal(values[0], DEFAULT_SHITTAH[key], `${key}: the first option must be the default`);
      for (const lang of ['en', 'he']) {
        const choices = shittahChoices(control, lang);
        assert.equal(choices.length, values.length, `${key}: ${lang} needs one text for each option`);
        for (const { label, description, citation } of choices) {
          assert.ok(label.trim() && description.trim() && citation.trim(), `${key}: ${lang} has an empty label, description or citation`);
          if (lang === 'he') assert.ok(!/[A-Za-z]/.test(label + description + citation), `${key}: Latin letters in Hebrew`);
        }
        values.forEach((value, i) => assert.equal(shittahChoice(control, lang, { ...DEFAULT_SHITTAH, [key]: value }), choices[i], `${key}: wrong ${lang} text for ${value}`));
      }
      for (const { id, options } of SHITTAH_PRESETS) assert.ok(values.includes(options[key]), `${id}: unknown value for ${key}`);
    }
    assert.equal(SHITTAH_CONTROLS.find(({ key }) => key === 'vesselOrientation').values.length, 3, 'vesselOrientation must have three options');
    const { AMAH_STANDARDS } = await vite.ssrLoadModule('/src/data/units.ts');
    assert.deepEqual([...SHITTAH_CONTROLS.find(({ key }) => key === 'amahStandard').values], Object.keys(AMAH_STANDARDS), 'amahStandard must offer every standard');

    console.log('5/5 Verifying stories, commentaries, playthroughs, events & UI Hebrew strings...');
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
    const { STORY_COMMENTARIES } = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
    assert.deepEqual(Object.keys(STORY_COMMENTARIES).sort(), Object.keys(storiesMod.TANACH_STORIES).sort());
    checkAllHeFields(STORY_COMMENTARIES, 'STORY_COMMENTARIES');
    assert.doesNotMatch(JSON.stringify(STORY_COMMENTARIES),
      /sefaria|septuagint|התרגום היווני|תרגום השבעים|ulam_steps_10|(?:10|ten)[\s-]+steps?[^.!?]{0,24}\bulam\b|\bulam\b[^.!?]{0,24}(?:10|ten)[\s-]+steps?|(?:עשר|עשרת)\s+(?:מעלות|מדרגות)\s+(?:ה?אולם|של האולם)|אולם[^.!?]{0,24}(?:עשר|עשרת)\s+(?:מעלות|מדרגות)/i,
      'Forbidden source or Ulam step count in story commentaries');
    const { STORY_GROUPS, STORY_MENU } = grandeurMod;
    assert.deepEqual(STORY_MENU.map(s => s.id).sort(), Object.keys(storiesMod.TANACH_STORIES).sort());
    assert.deepEqual(STORY_GROUPS.map(g => STORY_MENU.filter(s => s.group === g.id).length), [3, 4, 3, 7, 2]);
    const { PASSPORT_STORY_IDS } = await vite.ssrLoadModule('/src/data/progressStore.ts');
    assert.deepEqual(PASSPORT_STORY_IDS, STORY_MENU.map(s => s.id));
    const sceneIds = new Set();
    const validSourceIds = new Set(Object.keys(sourcesMod.SOURCE_MAP));
    let sceneCount = 0;
    for (const story of storyList) {
      const commentaryCount = STORY_COMMENTARIES[story.id].length;
      assert.ok(commentaryCount >= 3 && commentaryCount <= 4, `Expected 3–4 commentaries for ${story.id}`);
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
