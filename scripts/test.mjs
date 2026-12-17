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

// ---------------------------------------------------------------------------
// Kodesh, Devir & Keruvim Accuracy Guardrails
// Permanent halachic-accuracy assertions. Each group is reported on its own line; any failure fails the suite.
// ---------------------------------------------------------------------------

/** Removes // and block comments so that a rule is checked against code, not against prose that mentions it. */
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
}

/** The text of `function name(...) { ... }`, found by matching braces, or throws if the function is missing. */
function functionSource(src, name) {
  const head = new RegExp(`(?:export\\s+)?function\\s+${name}\\s*\\(`).exec(src);
  assert.ok(head, `function ${name} not found`);
  const open = src.indexOf('{', src.indexOf('):', head.index) >= 0 ? src.indexOf('):', head.index) : head.index);
  assert.ok(open >= 0, `body of ${name} not found`);
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) return src.slice(head.index, i + 1);
  }
  throw new Error(`unbalanced braces in ${name}`);
}

/** The text from `function from(` up to (not including) `function until(`, e.g. the whole of one era builder. */
function sourceBetween(src, from, until) {
  const a = src.search(new RegExp(`function\\s+${from}\\s*\\(`));
  const b = src.search(new RegExp(`function\\s+${until}\\s*\\(`));
  assert.ok(a >= 0 && b > a, `Could not isolate ${from}..${until}`);
  return src.slice(a, b);
}

async function checkKodeshDevirKeruvimGuardrails(vite) {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const archSrc = read('src/builders/templeArchitecture.ts');
  const erasSrc = read('src/builders/templeEras.ts');
  const vesselsSrc = read('src/builders/sacredVessels.ts');
  const rishonSrc = functionSource(erasSrc, 'buildRishon');
  const ezraSrc = functionSource(erasSrc, 'buildEzra');
  const sheniSrc = functionSource(erasSrc, 'buildSheni');
  const devirSrc = functionSource(archSrc, 'buildDevir');
  const checks = [];
  const check = (label, fn) => checks.push([label, fn]);

  // 1. No bare wood inside the Heichal or the Devir. I Melachim 6:22; Rambam, Beis HaBechirah 1:12 (everything overlaid with gold).
  check('1. Zero bare cedar (inCedar) in the Heichal, Devir, carved registers, Paroches pillars and Heichal doors', () => {
    const interiors = ['buildHeichal', 'buildDevir', 'carvedRegister', 'buildCurtain', 'doorFrame'];
    for (const name of interiors) {
      const body = stripComments(functionSource(archSrc, name));
      assert.ok(!/inCedar|lebanon_cedar|lebanonCedar/.test(body), `${name} in templeArchitecture.ts must not use bare cedar (inCedar); the Kodesh and Devir are overlaid with gold (I Melachim 6:22, Beis HaBechirah 1:12)`);
    }
    // The leaves of the Heichal doors are built inside buildUlam, so check their look there.
    const leafLook = /look0\s*=\s*\{[^}]*\}/.exec(stripComments(functionSource(archSrc, 'buildUlam')));
    assert.ok(leafLook, 'Heichal door-leaf look (look0) not found in buildUlam');
    assert.ok(!/inCedar/.test(leafLook[0]), `Heichal door leaves must not have bare cedar frames: ${leafLook[0]}`);
  });

  // 2. Shkufim Atumim of Bayis Rishon are narrow inside and wide outside. I Melachim 6:4; Menachos 86b.
  check('2. Bayis Rishon Shkufim Atumim splay: narrow inside, wide outside', () => {
    const inverted = /narrow\s+(?:outside|without|externally)\s*(?:,|and)?\s*(?:and\s+)?(?:wide|broad)\s+(?:inside|within|internally)/i;
    assert.ok(!inverted.test(rishonSrc), 'buildRishon describes the windows as narrow outside and wide inside; Menachos 86b says narrow inside and wide outside');
    assert.ok(!inverted.test(erasSrc), 'templeEras.ts must not describe any window as narrow outside and wide inside');
  });

  // 3. Kodesh vessel placement of the Mishkan and Shiloh. Rashi Shemos 26:35; Yoma 33b.
  check('3. Mishkan & Shiloh: Shulchan–Menorah line and golden altar in the inner western half of the Kodesh', async () => {
    const { ERA_LAYOUT } = await vite.ssrLoadModule('/src/data/eras.ts');
    for (const era of ['mishkan', 'shiloh']) {
      const { vesselsX, incenseX } = ERA_LAYOUT[era];
      assert.ok(vesselsX < -109, `${era}.vesselsX (${vesselsX}) must lie in the inner western half of the Kodesh (-119..-99): < -109`);
      assert.ok(incenseX < -109, `${era}.incenseX (${incenseX}) must lie in the inner western half of the Kodesh (-119..-99): < -109`);
      assert.ok(incenseX > vesselsX, `${era}: the golden altar (${incenseX}) must stand slightly east of the Shulchan–Menorah line (${vesselsX}), Yoma 33b`);
    }
  });

  // 4. Keruvim dimensions and era isolation.
  check('4a. Kapores Keruvim are 10 tefachim (10/6 amos) high; Solomon\'s are 10 amos high with 5-amah wings (20 amos in all)', async () => {
    const { ARON } = await vite.ssrLoadModule('/src/data/dimensions.ts');
    assert.equal(ARON.cheruvim.length, 2, 'Expected two Kapores Keruvim');
    for (const c of ARON.cheruvim) assert.ok(Math.abs(c.size[1] - 10 / 6) < 1e-9, `Kapores Keruv height ${c.size[1]} must be 10 tefachim = 10/6 amos (Sukkah 5b)`);
    assert.equal(ARON.solomonCheruvim.length, 2, 'Expected two Keruvim of Shlomo');
    let span = 0;
    for (const c of ARON.solomonCheruvim) {
      assert.equal(c.size[1], 10, 'Keruv of Shlomo must be 10 amos high (I Melachim 6:23)');
      assert.equal(c.wingLength, 5, 'Each wing of a Keruv of Shlomo reaches 5 amos (I Melachim 6:24)');
      span += 2 * c.wingLength;
      for (const tip of c.wingTips) assert.ok(Math.abs(tip[2]) <= 10, `Wing tip ${tip} lies outside the 20-amah Devir`);
    }
    assert.equal(span, 20, 'Four wings of 5 amos must span the 20 amos of the Devir (I Melachim 6:27)');
  });
  check('4b. Bayis Sheni & Ezra Devir hold only the Even HaShtiyah (3/24 amah) and the opposite-folded double Parochos; no Aron or Keruvim', async () => {
    const { KODESH_HAKODASHIM } = await vite.ssrLoadModule('/src/data/dimensions.ts');
    assert.ok(Math.abs(KODESH_HAKODASHIM.evenHashtiyah.y[1] - KODESH_HAKODASHIM.evenHashtiyah.y[0] - 3 / 24) < 1e-9, 'Even HaShtiyah must rise 3/24 amah (3 etzba\'os, Yoma 5:2)');
    for (const [era, src] of [['bayis_sheni_ezra', ezraSrc], ['bayis_sheni', sheniSrc]]) {
      const code = stripComments(src);
      for (const banned of [/\baron\s*\(/, /Aron HaBris/, /Kapores/, /Cheruv/i, /Keruv/i, /Mateh Aharon/, /Luchos/, /Tzintzenes/, /ARON\.(?:cheruvim|solomon)/]) {
        assert.ok(!banned.test(code), `${era} Devir must be empty of Aron and Keruvim, found ${banned}`);
      }
      assert.ok(/Kodesh HaKodashim: even_hashtiyah/.test(code), `${era} must show the Even HaShtiyah`);
      assert.ok(/sheni_empty_devir/.test(code), `${era} must mark the empty Devir`);
      assert.ok(/Yoma 5:1/.test(src) && /Amah Traksin/.test(src) && /w\.about\('paroches'/.test(code), `${era} must build the opposite-folded double Parochos with the Amah Traksin (Yoma 5:1)`);
    }
  });

  // 5. Folding doors of the Devir, not bare cutouts. I Melachim 6:31–32; Yechezkel 41:23–25.
  check('5. Devir folding doors exist in Bayis Shlishi (buildDevir) and Bayis Rishon (buildRishon)', () => {
    const doorMarker = /doorLeaf\s*\(|devir[\s_.-]*doors?|devirLeaf|devirLeaves/i;
    assert.ok(doorMarker.test(stripComments(devirSrc)), 'buildDevir (templeArchitecture.ts) must construct Devir folding doors (doorLeaf(...) or a devir door part), not a bare doorway');
    assert.ok(doorMarker.test(stripComments(rishonSrc)), 'buildRishon (templeEras.ts) must construct Devir folding doors (doorLeaf(...) or a devir door part), not a bare doorway');
  });

  // 6. No non-Torah iconography; check both woven faces.
  check('6. Zero Avodah Zarah iconography; v4 Paroches faces and v3 Keruv/Yerios textures', () => {
    // "halo" is also the glow mesh of a lamp flame, so it is only banned in the files that draw Keruvim and walls.
    const iconography = /\b(?:seraph(?:im)?|angels?|praying hands|folded hands|four-winged|genie|church|byzantine)\b/i;
    const keruvIconography = /\b(?:seraph(?:im)?|angels?|halos?|praying hands|folded hands|four-winged|genie|church|byzantine)\b/i;
    const cheruvFunctions = ['kaporesCheruv', 'solomonCheruvFigure', 'solomonCheruvWing', 'cheruvim'].map((n) => functionSource(vesselsSrc, n)).join('\n');
    const scanned = {
      'templeArchitecture.ts': [archSrc, keruvIconography],
      'templeEras.ts': [erasSrc, iconography],
      'sacredVessels.ts (Keruv builders)': [cheruvFunctions, keruvIconography],
      'photoTextures.ts': [read('src/materials/photoTextures.ts'), iconography],
    };
    for (const [file, [src, banned]] of Object.entries(scanned)) {
      const hit = banned.exec(stripComments(src));
      assert.ok(!hit, `${file} contains non-Torah iconography "${hit?.[0]}"`);
    }
    const photos = read('src/materials/photoTextures.ts');
    const textures = fs.readdirSync(path.join(ROOT, 'public/textures'));
    for (const name of ['gold-cheruvim-relief-v3', 'yerios-tapestry-v3', 'paroches-lion-v4', 'paroches-eagle-v4']) {
      assert.ok(textures.includes(`${name}.webp`), `Missing ${name}.webp`);
      assert.ok(photos.includes(`'${name}'`), `Missing runtime reference to ${name}`);
    }
    for (const file of walkFiles(path.join(ROOT, 'src'), ['.ts'])) {
      const code = fs.readFileSync(file, 'utf8');
      for (const match of code.matchAll(/(?:gold-cheruvim-relief|yerios-tapestry|paroches-lion|paroches-eagle)[\w-]*\.webp/g)) {
        assert.ok(match[0].endsWith(match[0].startsWith('paroches') ? '-v4.webp' : '-v3.webp'), match[0]);
      }
      assert.doesNotMatch(code, /paroches-tapestry-v|-v2\.webp/, `Legacy texture in ${file}`);
    }
    assert.ok(!textures.some((f) => /-v2\.webp$/.test(f) || /angel|seraph/i.test(f)), 'public/textures must not hold legacy -v2 or angel textures');
  });

  check('7. Gilded pillars, daily Teni, Yom Kippur floor heights and Constitution', async () => {
    assert.doesNotMatch(read('src/builders/shittahVisuals.ts'), /inCedar/);
    const ketores = read('src/builders/avodahSequences.ts').match(/const ketoresOnTheFloor = [\s\S]*?\n  };/);
    assert.ok(ketores && ketores[0].includes('teniBasket'));
    assert.doesNotMatch(ketores[0], /sideTable|goldenPan|firePan/);
    assert.doesNotMatch(read('CONSTITUTION.md'), /sefaria/i);
    const { getEraRitePlaceAmos } = await vite.ssrLoadModule('/src/data/sequences.ts');
    const { ERA_LAYOUT } = await vite.ssrLoadModule('/src/data/eras.ts');
    const stone = ERA_LAYOUT.bayis_sheni.levels.ulam + 0.08 + 3 / 24;
    for (const [era, y] of Object.entries({
      mishkan: 0.04, shiloh: 0.06, bayis_rishon: 0.08, bayis_sheni_ezra: stone, bayis_sheni: stone, bayis_shlishi: 9,
    })) assert.equal(getEraRitePlaceAmos('pan', era).pos[1], y, era);
  });

  const failures = [];
  console.log('\nKodesh, Devir & Keruvim Accuracy Guardrails');
  for (const [label, fn] of checks) {
    try {
      await fn();
      console.log(`  PASS  ${label}`);
    } catch (err) {
      console.log(`  FAIL  ${label}\n        ${String(err?.message ?? err).split('\n')[0]}`);
      failures.push(`${label}: ${err?.message ?? err}`);
    }
  }
  assert.equal(failures.length, 0, `Kodesh, Devir & Keruvim Accuracy Guardrails failed (${failures.length}/${checks.length}):\n - ${failures.join('\n - ')}`);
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

    await checkKodeshDevirKeruvimGuardrails(vite);

    console.log(`ALL CHECKS PASSED (${enIds.length} sources, ${sceneCount} story scenes, ${shittosMod.SHITTAH_CONTROLS.length} shittos controls, 0 Latin in Hebrew).`);
  } finally {
    await vite.close();
  }
}

main().catch((err) => {
  console.error('\nTEST FAILURE:', err?.stack ?? err);
  process.exit(1);
});
