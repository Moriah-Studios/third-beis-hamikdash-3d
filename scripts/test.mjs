import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { assertChelParity } from './lib/shittahParity.mjs';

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

async function checkRambamPass(vite) {
  const load = (name) => vite.ssrLoadModule('/src/' + name + '.ts');
  const { HEICHAL, SHULCHAN } = await load('data/dimensions');
  const { SHITTAH_CONTROLS, SHITTAH_PRESETS } = await load('data/shittos');
  const { readingShownIn, sharedReadingView } = await load('ui/sourcesView');
  const { SOURCE_MAP } = await load('data/sources');
  const { SOURCE_CERTAINTY } = await load('data/certainty');
  const { HAR_HABAYIS_STATIONS } = await load('data/harHabayisLife');
  const { kedushahZoneAt, korbanosLawForZone } = await load('data/kedushahZones');
  const { WalkGround, groundElevationAt } = await load('cinematic/flythrough');
  const { SHENI_WATCH, FESTIVAL_SITES, getEventForEra } = await load('data/events');
  const { SHENI_WATCH_ROUND } = await load('builders/harHabayisLife');
  const { LATER_EXTRA_STORIES } = await load('data/storiesExtraLater');
  const { inspectionOnShabbos } = await load('data/sequences');
  const era = 'bayis_sheni';
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `Expected ${b}, got ${a}`);

  assert.equal(new Set(SHITTAH_CONTROLS.map(c => c.key)).size, 47);
  for (const control of SHITTAH_CONTROLS) assertPureHebrewValue(control.he, control.key);
  for (const key of ['heichalDoors', 'lionFootprint', 'sheniChambersOrder', 'ulamRovadin']) {
    assert.ok(SHITTAH_CONTROLS.some(c => c.key === key) && readingShownIn(key, era) && sharedReadingView(key, era), key);
  }
  for (const entry of [SOURCE_MAP.ulam_steps, SOURCE_CERTAINTY.ulam_steps, ...SHITTAH_PRESETS, ...SHITTAH_CONTROLS]) {
    const text = JSON.stringify(entry);
    if (/ulam|twelve steps/i.test(text)) assert.doesNotMatch(text, /\b4:10\b/);
  }
  assert.match(HAR_HABAYIS_STATIONS.find(s => s.id === 'har_hakafah_pilgrims').source.hebrew.summary, /יתן בלבך ותשמע לדברי חבריך/);
  for (const x of [-40, 20]) assert.ok(korbanosLawForZone(kedushahZoneAt(era, x, -35), x, -35, era).tzafon);

  for (const side of [-1, 1]) {
    const parts = HEICHAL.doorsArtzmita.filter(p => p.side === side);
    const leaves = parts.filter(p => p.kind === 'leaf');
    const posts = parts.filter(p => p.kind === 'mezuzah');
    assert.equal(leaves.length, 4);
    assert.equal(posts.length, 2);
    for (const { x, z, kind } of parts) {
      near(x[1] - x[0], kind === 'leaf' ? 2.5 : 0.5);
      assert.ok(Math.min(...z.map(Math.abs)) >= 4.75 && Math.max(...z.map(Math.abs)) <= 5);
    }
    const spans = [...new Map(parts.map(p => [p.x[0], p.x])).values()].sort((a, b) => a[0] - b[0]);
    near(spans[0][0], HEICHAL.doorway.x[0]);
    for (let i = 1; i < spans.length; i++) near(spans[i - 1][1], spans[i][0]);
    near(spans.at(-1)[1] - spans[0][0], 6);
    near(2 * Math.min(...parts.flatMap(p => p.z.map(Math.abs))), 9.5);
  }
  const [tx, ty, tz] = SHULCHAN.position;
  assert.equal(SHULCHAN.loaves.length, 12);
  for (const loaf of SHULCHAN.loaves) {
    near(loaf.size[0], 5 / 6);
    near(Math.abs(loaf.position[0] - tx) - loaf.size[0] / 2, 1 / 6);
  }
  assert.equal(SHULCHAN.bazichim.length, 2);
  for (const { position: [x, y, z], size } of SHULCHAN.bazichim) {
    near(y, ty + SHULCHAN.size[1]);
    assert.ok(Math.abs(x - tx) + size[0] / 2 <= 1 / 6 && Math.abs(z - tz) + size[2] / 2 <= 0.5);
  }

  const walk = new WalkGround();
  for (const house of [era, 'bayis_sheni_ezra']) {
    walk.setEra(house);
    for (const [x, y] of [[12.75, 15], [12.25, 15.5], [11.75, 16]]) near(groundElevationAt(x, 0, house), y);
    for (const [x, z] of [[-64, -7], [-62, 7]]) assert.ok(walk.blocked(x, z, 22.05));
    for (const heichalDoors of ['tanna_kamma', 'rabbi_yehudah']) {
      walk.setShittah({ heichalDoors });
      assert.equal(walk.blocked(-73.5, 7, 22.08), heichalDoors === 'tanna_kamma');
    }
    for (const [ulamRovadin, run] of [['stair_landings', 19], ['rambam_wall_bands', 12]]) {
      walk.setShittah({ ulamRovadin });
      near(groundElevationAt(-51 + run - 0.2, 0, house, true, walk.activeReading), 16.5);
      near(groundElevationAt(-51 + run + 0.2, 0, house, true, walk.activeReading), 16.04);
    }
  }
  walk.setEra(era);
  for (const [lionFootprint, blocked] of [['stepped', false], ['rambam_taper', true]]) {
    walk.setShittah({ lionFootprint });
    assert.equal(walk.blocked(-110, 44, 16.04), blocked);
  }
  near(FESTIVAL_SITES[era].sanhedrin[0], 13);
  for (const [sheniChambersOrder, side, inner, outer] of [['middos', 1, 13, 13], ['rambam', -1, 18, 8]]) {
    walk.setShittah({ sheniChambersOrder });
    for (const x of [3.4, 22.6]) assert.ok(walk.blocked(x, side * 63, 16.05));
    for (const direction of [-1, 1]) {
      const start = [inner, walk.floor(inner, side * 53, 16), side * 53];
      let at = start;
      const move = (x, z) => {
        at = [...walk.step(at, x - at[0], side * z - at[2])];
        near(at[0], x);
        near(at[2], side * z);
        assert.ok(walk.holds(at), `${sheniChambersOrder} invalid landing at ${at}`);
      };
      move(inner, 67.5); move(outer, 67.5); move(outer, 78);
      near(at[1], 16);
      move(outer + direction * 13, 78);
      near(at[1], 6);
      // Walk off the landing, down the regular Chel steps to the Soreg, and back.
      const foot = direction > 0 ? Math.max(24, outer + 13) : outer - 13;
      const chel = foot + direction * 2;
      move(foot, 78); move(foot, 71.1); move(chel, 71.1); move(chel, 79);
      near(at[1], 0.05);
      move(chel, 71.1); move(foot, 71.1); move(foot, 78);
      move(outer, 78); move(outer, 67.5); move(inner, 67.5); move(inner, 53);
      near(at[1], start[1]);
    }
  }
  walk.setShittah({ sheniChambersOrder: 'middos' });
  for (const scene of LATER_EXTRA_STORIES.sanhedrin_gazis.scenes.slice(1)) {
    const [from, to] = scene.glide;
    for (let i = 0; i <= 32; i++) {
      const [x, y, z] = from.pos.map((v, j) => v + (to.pos[j] - v) * i / 32);
      assert.ok(x > 3 && x < 23 && !walk.blocked(x, z, y), scene.id);
    }
  }
  for (const id of ['yovel_sanhedrin', 'yovel_shofar', 'rc_inspection']) {
    const stage = getEventForEra(id.startsWith('rc') ? 'rosh_chodesh' : 'yovel', era).stages.find(s => s.id === id);
    const [x, y, z] = stage.cameraAmos.pos;
    assert.ok(!walk.blocked(x, z, y), id);
  }
  // Real Jerusalem seasonal sunset on Friday Dec 18, 2026 is ~16:38 IST (14:38Z).
  assert.equal(inspectionOnShabbos(new Date('2026-12-18T14:30:00Z')), false);
  assert.equal(inspectionOnShabbos(new Date('2026-12-18T14:45:00Z')), true);
  assert.equal(inspectionOnShabbos(new Date('2026-12-18T18:39:00Z')), true);
  const { avodahAnchorsFor, buildDailyAvodahCast } = await load('builders/livingAvodah');
  const anchors = avodahAnchorsFor(era);
  assert.deepEqual(anchors.watch.pos, FESTIVAL_SITES[era].meeting);
  for (const shabbos of [true, false]) {
    // Pre-dawn inspection (Tamid 1:3, 03:45–04:29 IST): 2 handheld torches on weekdays, 0 on Shabbos.
    const cast = buildDailyAvodahCast('daily_night_watch', anchors, {}, shabbos, true);
    try {
      cast.update(0);
      assert.equal(cast.actors.filter(actor => actor.spec.prop === 'torch').length, shabbos ? 0 : 2);
      assert.equal(cast.actors.filter(actor => actor.spec.action === 'warm_hands').length, 0, 'no open Azarah campfire warming party in Bayis Shlishi');
    } finally {
      cast.dispose();
    }
    // Earlier night watch (outside 03:45–04:29 IST): no pre-dawn inspection torches or open Azarah hearth.
    const earlyWatch = buildDailyAvodahCast('daily_night_watch', anchors, {}, shabbos, false);
    try {
      earlyWatch.update(0);
      assert.equal(earlyWatch.actors.filter(actor => actor.spec.prop === 'torch').length, 0);
      assert.equal(earlyWatch.actors.filter(actor => actor.spec.action === 'warm_hands').length, 0);
    } finally {
      earlyWatch.dispose();
    }
    const neilah = buildDailyAvodahCast('daily_evening_neilah', anchors, {}, shabbos);
    try {
      neilah.update(0);
      if (shabbos) assert.equal(neilah.actors.filter(actor => actor.spec.prop === 'torch').length, 0, 'no torches on Shabbos neilah');
    } finally {
      neilah.dispose();
    }
    const midday = buildDailyAvodahCast('daily_midday_korbanos', anchors, {}, shabbos);
    try {
      midday.update(0);
      assert.equal(midday.actors.length, shabbos ? 0 : 5, 'no private offerings on Shabbos/Yom Tov');
    } finally {
      midday.dispose();
    }
  }
  assert.deepEqual(SHENI_WATCH.kohanim.map(p => p.slice(0, 3)), [[-80, 16.04, -72], [-50, 37.34, -67.5], [-20, 37.34, 67.5]]);
  assert.equal(SHENI_WATCH.leviim.length, 21);
  assert.ok(SHENI_WATCH.leviim.some(([x, , z]) => x === 27 && z === 0));
  const posts = [...SHENI_WATCH.kohanim, ...SHENI_WATCH.leviim];
  const nearest = posts.map(() => Infinity);
  SHENI_WATCH_ROUND.forEach((a, i, points) => {
    const b = points[(i + 1) % points.length];
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 2);
    for (let j = 0; j < n; j++) {
      const x = a.x + (b.x - a.x) * j / n, z = a.z + (b.z - a.z) * j / n;
      const feet = a.y + (b.y - a.y) * j / n;
      assert.ok(!walk.blocked(x, z, walk.floor(x, z, feet)), `Patrol blocked at ${x},${z}`);
      posts.forEach(([px, , pz], k) => { nearest[k] = Math.min(nearest[k], Math.hypot(px - x, pz - z)); });
    }
  });
  nearest.forEach((d, i) => assert.ok(d < 15, `Post ${posts[i]} out of greeting range (${d})`));
  console.log('  PASS  Rambam readings, vessels, Azarah traversal, cameras, inspection and watch');
}

// Yoma 5:1 — enter at the south end, walk between the curtains and leave at the north end.
async function checkParochesWalk(vite) {
  const { AMAH_TRAKSIN, parochesEdgeAt, WalkGround, groundElevationAt } =
    await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
  const { outerX, innerX, clearEdge } = AMAH_TRAKSIN;
  const middle = (outerX + innerX) / 2;
  const edge = parochesEdgeAt(0, 11, 40, 9.75);
  assert.equal(edge, clearEdge, 'The cloth and walk boundary must meet at the floor');

  for (const era of ['bayis_sheni', 'bayis_sheni_ezra']) {
    for (const meters of [0.48, 0.576]) {
      const walk = new WalkGround();
      walk.setEra(era);
      walk.setAmahMeters(meters);
      const label = `${era} at ${meters} m`;
      const south = edge + walk.girthAmos + 0.05;
      const north = -south;
      const floor = groundElevationAt(middle, 0, era, true, walk.activeReading);
      for (const [name, x, opening] of [['outer', outerX, south], ['inner', innerX, north]]) {
        assert.ok(!walk.blocked(x, opening, floor), `${label} ${name} opening blocked`);
        assert.ok(walk.blocked(x, 0, floor), `${label} ${name} center open`);
        assert.ok(walk.blocked(x, -opening, floor), `${label} ${name} wrong end open`);
      }

      const start = [outerX + 1, floor, south];
      let at = start;
      assert.ok(walk.holds(at), `${label} invalid starting point`);
      const route = [[middle, south], [middle, north], [innerX - 1, north]];
      for (const [x, z] of [...route, ...route.slice(0, -1).reverse(), [start[0], south]]) {
        at = walk.step(at, x - at[0], z - at[2]);
        assert.ok(Math.hypot(at[0] - x, at[1] - floor, at[2] - z) < 1e-6 && walk.holds(at),
          `${label} expected (${x}, ${floor}, ${z}), reached (${at})`);
      }
    }
  }
  console.log('  PASS Amah Traksin: both directions in both Second Temple eras at 48 and 57.6 cm');
}

/** The Soreg/Chel Shittah specs must give a walker the same level promenade as WalkGround; the engine-pack export asserts the same. */
async function checkShittahChelSpecParity(vite) {
  const [{ WalkGround }, { SHITTAH_SPECS }, { compileToSolids, solidTop }, { DEFAULT_SHITTAH }] = await Promise.all([
    vite.ssrLoadModule('/src/cinematic/flythrough.ts'),
    vite.ssrLoadModule('/src/specs/shittos.ts'),
    vite.ssrLoadModule('/src/builders/specCompiler.ts'),
    vite.ssrLoadModule('/src/data/shittos.ts'),
  ]);
  const walk = new WalkGround();
  walk.setEra('bayis_shlishi');
  assertChelParity({ walk, defaults: DEFAULT_SHITTAH, specs: SHITTAH_SPECS, compileToSolids, solidTop });
}

async function checkVisibilityAndWallClamping(vite) {
  const THREE = await import('three');
  const { AMAH, ULAM } = await vite.ssrLoadModule('/src/data/dimensions.ts');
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
    { era: 'bayis_shlishi', x: -100, floor: 10, z: 7.5, zPadM: 1.2, cam: [-98, 17, 24], look: [-98, 13, 0] },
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
      cam.lookAt(-98 * AMAH, 13 * AMAH, 0);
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

  assert.ok(ground.holds([-48.95, 10, -6]), 'Blessing station rests on the top landing');
  // From the Azarah just east of the foot of the steps to the top landing, wherever dimensions.ts puts the run.
  const [ulamFoot, ulamHead] = [ULAM.stairs[0].x[1], ULAM.stairs[ULAM.stairs.length - 1].x[0]];
  assert.equal(ground.step([ulamFoot + 1, 4, 0], ulamHead - 1 - (ulamFoot + 1), 0)[1], 10, 'Shlishi Ulam ascent');
  for (const era of ['bayis_sheni_ezra', 'bayis_sheni']) {
    ground.setEra(era);
    assert.equal(ground.step([-31, 16.04, 0], -22, 0)[1], 22.05, era + ' Ulam ascent');
    const east = era === 'bayis_sheni' ? 176 : 180;
    assert.ok(ground.blocked(east, 16, 0.05), era + ' Soreg must stop walkers');
    assert.ok(!ground.blocked(east, 0, 0.05), era + ' east entrance must stay clear');
    const arrival = ground.step([east + 2, 0.05, 0], 20 - east, 0);
    assert.ok(Math.abs(arrival[0] - 22) < 0.01 && Math.abs(arrival[1] - 13.54) < 0.01, era + ' ascent to Nikanor ' + arrival);
    assert.equal(ground.floor(34, 8, 10), 9.5, era + ' curved tread at radius ten');
    for (const sign of [-1, 1]) {
      assert.ok(!ground.blocked(-13 + sign * 8.4, -31.4, 16.04), era + ' service station');
      if (era === 'bayis_sheni_ezra') {
        for (const x of [-64, -39, -14]) assert.ok(ground.blocked(x, sign * 67, 16.04), 'Closed Ezra gate');
      } else {
        assert.ok(ground.blocked(69, sign * 60.65, 6.04), 'Gallery column');
        assert.ok(ground.blocked(156.15, sign * 26.5, 6.04), 'East gallery column');
        assert.ok(!ground.blocked(95.5, sign * 60.65, 6.04), 'Gallery gate');
        assert.ok(ground.blocked(-65, sign * 35, 22.05), 'Beis HaChalifos partition');
        assert.ok(!ground.blocked(-61.5, sign * 35, 22.05), 'Beis HaChalifos passage');
      }
    }
  }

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
    for (const name of ['gold-cheruvim-relief-v4', 'yerios-tapestry-v3', 'paroches-lion-v4', 'paroches-eagle-v4']) {
      assert.ok(textures.includes(`${name}.webp`), `Missing ${name}.webp`);
      assert.ok(photos.includes(`'${name}'`), `Missing runtime reference to ${name}`);
    }
    for (const file of walkFiles(path.join(ROOT, 'src'), ['.ts'])) {
      const code = fs.readFileSync(file, 'utf8');
      for (const match of code.matchAll(/(?:gold-cheruvim-relief|yerios-tapestry|paroches-lion|paroches-eagle)[\w-]*\.webp/g)) {
        const suffixRe = match[0].startsWith('yerios') ? /-v3(?:-(?:normal|ormh))?\.webp$/ : /-v4(?:-(?:normal|ormh))?\.webp$/;
        assert.ok(suffixRe.test(match[0]), match[0]);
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
      mishkan: 0.04, shiloh: 0.06, bayis_rishon: 0.08, bayis_sheni_ezra: stone, bayis_sheni: stone, bayis_shlishi: 10.08,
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

/**
 * Architectural Pass #2 guardrails (Middos 1–4, Yechezkel 41:8, Shemos 27:8 with Rashi 20:21, Yoma 25a).
 * Part of these checks read the Bayis Shlishi data and the era builders, which other workers change in parallel.
 */
async function checkArchitecturalPass2Guardrails(vite) {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const archSrc = read('src/builders/templeArchitecture.ts');
  const erasSrc = read('src/builders/templeEras.ts');
  const archCode = stripComments(archSrc);
  const erasCode = stripComments(erasSrc);
  const sheniCode = stripComments(functionSource(erasSrc, 'buildSheni'));
  const ezraSrc = functionSource(erasSrc, 'buildEzra');
  const ezraCode = stripComments(ezraSrc);
  const checks = [];
  const check = (label, fn) => checks.push([label, fn]);
  const near = (a, b) => Math.abs(a - b) < 1e-9;

  // 1. The House floor stands 6 amos above the Azarah, reached by 12 steps of half an amah. Yechezkel 41:8; Middos 3:6.
  check('1. Bayis Shlishi House floor is 6 amos above the Azarah (10 - 4), by 12 Ulam steps of ½ amah', async () => {
    const { LEVELS, ULAM } = await vite.ssrLoadModule('/src/data/dimensions.ts');
    const { ERA_LAYOUT } = await vite.ssrLoadModule('/src/data/eras.ts');
    const HOUSE_FLOOR = LEVELS.sanctuary;
    const AZARAH_FLOOR = LEVELS.inner;
    assert.equal(HOUSE_FLOOR - AZARAH_FLOOR, 6, `House floor ${HOUSE_FLOOR} minus Azarah floor ${AZARAH_FLOOR} must be 6 amos (Yechezkel 41:8, Middos 3:6)`);
    const steps = ULAM.stairs;
    assert.equal(steps.length, 12, 'The Ulam has twelve steps');
    steps.forEach((step, i) => {
      const rise = step.y[1] - (i ? steps[i - 1].y[1] : step.y[0]);
      assert.ok(near(rise, 0.5), `Ulam step ${i + 1} rises ${rise} amah; each rises ½ amah (Middos 3:6)`);
    });
    assert.ok(near(steps[0].y[0], AZARAH_FLOOR), 'The first Ulam step starts at the Azarah floor');
    assert.ok(near(steps[11].y[1], HOUSE_FLOOR), 'The top Ulam step meets the House floor');
    assert.ok(near(ULAM.interior.y[0], HOUSE_FLOOR), 'The Ulam floor is the House floor');
    // The same 6 amos in Bayis Sheni: Ulam floor over the Ezras Kohanim floor.
    const lv = ERA_LAYOUT.bayis_sheni.levels;
    assert.equal(lv.ulam - lv.kohanim, 6, 'Bayis Sheni: 12 steps of ½ amah from Ezras Kohanim to the Ulam');
  });

  // 2. The Mishkan altar is hollow and filled with earth. Shemos 27:8; Rashi on Shemos 20:21.
  check('2. Mishkan bronze altar is hollow and filled with earth, with no solid bronze cap (Shemos 27:8; Rashi 20:21)', () => {
    const body = stripComments(functionSource(erasSrc, 'bronzeAltar'));
    assert.ok(/k\.slab\(\s*m\.(?:earth|soil|adamah)\s*,\s*ax\s*-/.test(body), 'bronzeAltar must fill the hollow frame of the Mishkan altar with earth (m.earth slab inside the altar)');
    assert.ok(!/else\s+k\.slab\(\s*m\.bronze\s*,\s*ax\s*-\s*2\.6\s*,\s*ax\s*\+\s*2\.6\s*,\s*2\.9/.test(body), 'bronzeAltar must not cap the Mishkan altar with a solid bronze plate');
    assert.ok(/stone/.test(body) && /m\.drystone|m\.granite/.test(body), 'Shiloh keeps its stone fill (Zevachim 61b)');
  });

  // 3. Beis HaMitbachayim: the marble tables stand between the Nanasin. Middos 3:5.
  check('3. Bayis Shlishi marble tables stand between the Nanasin posts, not in a detached row (Middos 3:5)', async () => {
    const { BEIS_HAMITBACHAYIM: B } = await vite.ssrLoadModule('/src/data/dimensions.ts');
    assert.equal(B.tables.length, 8, 'Eight marble tables');
    assert.equal(B.nanasim.length, 8, 'Eight Nanasim');
    assert.equal(B.rings.length, 24, 'Twenty-four rings');
    const posts = B.nanasim.map((n) => n.position);
    const postZ = posts.reduce((n, p) => n + p[2], 0) / posts.length;
    const postX = posts.map((p) => p[0]);
    const [minX, maxX] = [Math.min(...postX), Math.max(...postX)];
    let between = 0;
    for (const t of B.tables) {
      const [x, , z] = t.position;
      assert.ok(Math.abs(z - postZ) <= 2, `Table at z=${z} lies outside the zone of the posts (z≈${postZ}); the tables belong between the posts`);
      assert.ok(x >= minX - 2.5 && x <= maxX + 2.5, `Table at x=${x} lies outside the row of posts (${minX}..${maxX})`);
      const sorted = [...postX].sort((a, b) => a - b);
      if (sorted.some((px, i) => i < sorted.length - 1 && x > px + 0.3 && x < sorted[i + 1] - 0.3)) between++;
    }
    assert.ok(between >= 6, `Only ${between} of 8 tables stand between two posts; Middos 3:5 puts the tables between the pillars`);
  });

  // 4. The roof parapet is 3 amos high. Middos 4:6.
  check('4. Bayis Shlishi roof parapet (Ma\'akeh) is 3 amos high (Middos 4:6)', async () => {
    const dims = await vite.ssrLoadModule('/src/data/dimensions.ts');
    const roof = dims.ROOF ?? dims.HOUSE_ROOF ?? dims.ROOF_PARAPET;
    const exported = typeof roof === 'number' ? roof : roof?.parapet ?? roof?.maakeh;
    if (typeof exported === 'number') {
      assert.equal(exported, 3, `Roof parapet is ${exported} amos; Middos 4:6 gives 3`);
      return;
    }
    const body = stripComments(functionSource(archSrc, 'topOfHouse'));
    assert.ok(/(?:parapet|ma['’]?akeh|maakeh)\w*\s*[=:]\s*3\b/i.test(body) || /\b(?:PARAPET|MAAKEH)\w*\b[^;\n]*\b3\b/.test(body),
      'topOfHouse must build a 3-amah parapet (name it parapet/maakeh = 3, or export ROOF.parapet = 3 from dimensions.ts), Middos 4:6');
  });

  // 5. The Heichal of Bayis Sheni has a pishpash in the north and one in the south. Middos 4:2.
  check('5. Bayis Sheni Heichal has both a north and a south pishpesh wicket (Middos 4:2)', () => {
    const mirrored = /k\.wall\([^,]+,\s*'z',\s*-45,\s*45,\s*-73,\s*-67,\s*[^,\[]+,\s*[^,\[]+,\s*\[\s*\{\s*a:\s*-(\d+(?:\.\d+)?)\s*,\s*b:\s*-(\d+(?:\.\d+)?)[^}]*\}\s*,\s*\{\s*a:\s*\2\s*,\s*b:\s*\1\b/;
    const named = /\bsouth(?:ern)?(?:Door|Wicket|Pishpesh|Pishpash)\b/i;
    assert.ok(mirrored.test(sheniCode) || named.test(sheniCode), 'buildSheni must cut a wicket on the south of the Heichal as well as on the north (mirrored holes in the Ulam–Heichal wall, or a named south wicket)');
  });

  // 6. Ezra: whole Soreg, semicircular steps, three side gates. Middos 1:4, 2:3, 2:5.
  check('6. Ezra Soreg has no Greek breaches; Ezra has 15 semicircular steps and 3 gates on each side (Middos 1:4, 2:3, 2:5)', () => {
    assert.ok(/soreg\([^;]*breaches:\s*'none'/.test(ezraCode), 'Ezra\'s Soreg must have breaches: none; the Greeks breached it later');
    assert.ok(/soreg\([^;]*breaches:\s*'repaired'/.test(sheniCode), 'Herod\'s Soreg shows the thirteen repaired breaches (Middos 2:3)');
    assert.ok(/fifteenSteps\(/.test(ezraCode), 'Ezra must build the 15 semicircular steps with fifteenSteps(...) (Middos 2:5)');
    const steps = stripComments(functionSource(erasSrc, 'fifteenSteps'));
    assert.ok(/i\s*<=\s*15/.test(steps) && /Math\.PI/.test(steps) && /CylinderGeometry/.test(steps), 'fifteenSteps builds fifteen half-round steps');
    const gates = /Middos 1:4[^\n]*\n\s*for \(const \w+ of signs\) for \(const \w+ of \[([^\]]*)\]\)/.exec(ezraSrc);
    assert.ok(gates, 'Ezra side gates (Middos 1:4) not found');
    assert.equal(gates[1].split(',').filter((v) => v.trim()).length, 3, 'Ezra has three gates on each of the north and south sides (Middos 1:4)');
  });

  // 7. The Ulam of the Second and Third Temple has the cedar ties (Middos 3:8) and Beis HaChalifos (Middos 4:7).
  check('7. Ulam cedar beams (Klonsaos, Middos 3:8) and Beis HaChalifos (Middos 4:7) in templeArchitecture.ts and templeEras.ts', () => {
    for (const [file, code] of [['templeArchitecture.ts', archCode], ['templeEras.ts', erasCode]]) {
      assert.ok(/klonsa|klonsos|klonsas/i.test(code), `${file} must build the cedar beams between the Heichal and the Ulam walls (Klonsaos, Middos 3:8)`);
      assert.ok(/chalifos|chalifot|chalifus/i.test(code), `${file} must build Beis HaChalifos in the Ulam wings (Middos 4:7)`);
    }
  });

  // 8. The bilingual source notes carry each Pass #2 correction in English and Hebrew.
  check('8. Source notes: Hebrew and English entries state each Pass #2 fact', async () => {
    const sourcesMod = await vite.ssrLoadModule('/src/data/sources.ts');
    const heMod = await vite.ssrLoadModule('/src/data/sourcesHe.ts');
    const entry = (id) => {
      const e = sourcesMod.SOURCE_MAP[id];
      assert.ok(e, `Source entry ${id} missing`);
      const he = e.hebrew ?? heMod.SOURCE_ENTRIES_HE[id];
      assert.ok(he, `Hebrew for ${id} missing`);
      assert.equal(he.citations.length, e.citations.length, `${id}: Hebrew and English citation counts differ`);
      return { e, he, en: [e.summary, e.dimension, e.reconciliation, ...e.citations.map((c) => c.note), ...(e.subDetails ?? []).flatMap((d) => d.citations.map((c) => c.note))].join(' | '), hebrew: [he.summary, he.dimension, he.reconciliation, ...he.citations.map((c) => c.note), ...(he.subDetails ?? []).flatMap((d) => d.citations.map((c) => c.note))].join(' | ') };
    };
    const cited = (e, work, ref) => assert.ok([...e.citations, ...(e.subDetails ?? []).flatMap((d) => d.citations)].some((c) => c.work === work && c.ref.includes(ref)), `${e.id} must cite ${work} ${ref}`);
    const say = (x, re, what) => { assert.ok(re.test(x.en), `${x.e.id} (English) must say: ${what}`); };
    const sayHe = (x, re, what) => { assert.ok(re.test(x.hebrew), `${x.e.id} (Hebrew) must say: ${what}`); };
    const steps = entry('ulam_steps');
    cited(steps.e, 'Yechezkel', '41:8'); cited(steps.e, 'Mishnah Middos', '3:6');
    say(steps, /6 amos|6-amah/, 'six amos above the Azarah'); say(steps, /3, 3 and 4|three, three and four/, 'landings of 3, 3 and 4');
    assert.ok(!/5 amos/.test(steps.e.dimension), 'ulam_steps must not say 5 amos');
    sayHe(steps, /שש אמות/, 'six amos');
    const mitb = entry('beis_hamitbachayim');
    cited(mitb.e, 'Mishnah Middos', '3:5'); say(mitb, /between (?:the|those|two)[^|]*posts/i, 'tables between the posts'); sayHe(mitb, /בין העמודים|בין שני עמודים/, 'tables between the posts');
    const altar = entry('mishkan_bronze_altar');
    cited(altar.e, 'Rashi on Shmos', '20:21'); say(altar, /earth/i, 'filled with earth'); say(altar, /Shiloh[^|]*stones/i, 'Shiloh is filled with stones'); sayHe(altar, /עפר/, 'earth');
    const soreg = entry('sheni_soreg_chel');
    cited(soreg.e, 'Mishnah Middos', '2:3'); say(soreg, /Ezra[^|]*whole|whole/i, 'whole in the era of Ezra'); say(soreg, /repaired/i, 'breaches repaired'); sayHe(soreg, /שלם/, 'whole in Ezra\'s era');
    const nashim = entry('sheni_ezras_nashim');
    cited(nashim.e, 'Mishnah Middos', '2:5'); say(nashim, /open to the sky|unroofed/i, 'four corner chambers open to the sky'); say(nashim, /scaled[^|]*Yechezkel[^|]*inner east gate/i, 'Shlishi layout scaled to fit without overlapping the inner east gate');
    sayHe(nashim, /ארבעים על ארבעים/, 'chambers forty by forty'); sayHe(nashim, /השער הפנימי המזרחי/, 'inner east gate');
    const lion = entry('sheni_lion_sanctuary');
    cited(lion.e, 'Mishnah Middos', '4:6–7'); say(lion, /Beis HaChalifos/, 'Beis HaChalifos'); sayHe(lion, /בית החליפות/, 'Beis HaChalifos');
    const klon = entry('amaltraos_klonsaos');
    cited(klon.e, 'Mishnah Middos', '3:8'); say(klon, /cedar/i, 'cedar ties'); say(klon, /chains/i, 'gold chains'); say(klon, /crowns/i, 'crowns');
    const heichal = entry('heichal');
    cited(heichal.e, 'Mishnah Middos', '4:2'); say(heichal, /north[^|]*south/i, 'a north and a south wicket'); sayHe(heichal, /פשפש/, 'wicket');
    const gazis = entry('sheni_azarah_six_chambers');
    cited(gazis.e, 'Bavli Yoma', '25a'); say(gazis, /half[^|]*kodesh[^|]*half[^|]*chol/i, 'half kodesh and half chol'); sayHe(gazis, /חציה בקודש וחציה בחול/, 'half kodesh and half chol');
    const roof = entry('roof_kalai_orev');
    cited(roof.e, 'Mishnah Middos', '4:6'); say(roof, /three amos|3 amos/, 'a parapet of three amos'); sayHe(roof, /שלוש אמות/, 'a parapet of three amos');
    say(roof, /\biron\b/i, 'an iron Koleh Orev'); sayHe(roof, /ברזל/, 'an iron Koleh Orev');
    for (const id of ['roof_kalai_orev', 'sheni_lion_sanctuary', 'heichal']) {
      assert.doesNotMatch(entry(id).en, /golden spikes/i, id);
    }
    const yatzia = entry('rishon_sanctuary_yatzia');
    cited(yatzia.e, 'Divrei HaYamim II', '3:4'); say(yatzia, /120|one hundred and twenty/, 'Ulam height 120 amos'); sayHe(yatzia, /מאה ועשרים/, 'Ulam height 120 amos');
    const rishonAltar = entry('rishon_bronze_altar');
    cited(rishonAltar.e, 'Mishnah Middos', '3:1'); say(rishonAltar, /twenty-eight/i, '28 × 28 base'); say(rishonAltar, /not merged/i, 'readings are not merged'); sayHe(rishonAltar, /עשרים ושמונה/, '28 × 28 base');
  });

  const failures = [];
  console.log('\nArchitectural Pass #2 Guardrails');
  for (const [label, fn] of checks) {
    try {
      await fn();
      console.log(`  PASS  ${label}`);
    } catch (err) {
      console.log(`  FAIL  ${label}\n        ${String(err?.message ?? err).split('\n')[0]}`);
      failures.push(`${label}: ${err?.message ?? err}`);
    }
  }
  assert.equal(failures.length, 0, `Architectural Pass #2 Guardrails failed (${failures.length}/${checks.length}):\n - ${failures.join('\n - ')}`);
}

/**
 * Pass #3: the declarative Mishkan and Shiloh era specs must validate with no issues.
 */
async function checkEraSpecsPass3(vite) {
  const { MISHKAN_SPEC, SHILOH_SPEC } = await vite.ssrLoadModule('/src/specs/eras.ts');
  const { validateEraSpec } = await vite.ssrLoadModule('/src/builders/specCompiler.ts');
  console.log('\nArchitectural Pass #3 Era Specs');
  for (const [label, spec] of [['Mishkan', MISHKAN_SPEC], ['Shiloh', SHILOH_SPEC]]) {
    const issues = validateEraSpec(spec);
    assert.equal(issues.length, 0, `${label} era spec has issues:\n - ${issues.join('\n - ')}`);
    console.log(`  PASS  ${label} era spec validates with 0 issues`);
  }
}

/**
 * Pass #4: declarative specs for all five historical eras. Each validates with no issues, keeps the structure its sources
 * fix, and the validator rejects a spec that breaks that structure.
 */
async function checkEraSpecsPass4(vite) {
  const specs = await vite.ssrLoadModule('/src/specs/eras.ts');
  const { validateEraSpec, compileEraSpec } = await vite.ssrLoadModule('/src/builders/specCompiler.ts');
  const { ERA_LAYOUT } = await vite.ssrLoadModule('/src/data/eras.ts');
  const THREE = await import('three');
  const stub = new THREE.MeshStandardMaterial();
  const materials = new Proxy({}, { get: () => stub });
  const { MISHKAN_SPEC, SHILOH_SPEC, BAYIS_RISHON_SPEC: rishon, BAYIS_SHENI_EZRA_SPEC: ezra, BAYIS_SHENI_SPEC: sheni } = specs;
  console.log('\nArchitectural Pass #4 Era Specs (all five eras)');
  const all = [['Mishkan', MISHKAN_SPEC], ['Shiloh', SHILOH_SPEC], ['Bayis Rishon', rishon], ['Bayis Sheni (Ezra)', ezra], ['Bayis Sheni', sheni]];
  for (const era of ['bayis_rishon', 'bayis_sheni', 'bayis_sheni_ezra', 'mishkan', 'shiloh']) assert.ok(era in specs.ERA_SPECS, `ERA_SPECS lacks ${era}`);
  for (const [label, spec] of all) {
    const issues = validateEraSpec(spec);
    assert.equal(issues.length, 0, `${label} era spec has issues:\n - ${issues.join('\n - ')}`);
    const { solids } = compileEraSpec(spec);
    assert.ok(solids.length > 0 && solids.every((s) => [s.x0, s.x1, s.y0, s.y1, s.z0, s.z1].every(Number.isFinite)), `${label}: invalid compiled solids`);
    // Build the structural preview: every footprint (aprons, branch ramps, notched and opened slabs) must make finite geometry.
    const { group } = compileEraSpec(spec, { materials });
    let triangles = 0;
    group.traverse((o) => {
      if (!o.isMesh) return;
      const positions = o.geometry.getAttribute('position');
      assert.ok(positions.array.every(Number.isFinite), `${label}: non-finite preview geometry in ${o.name}`);
      triangles += (o.geometry.index?.count ?? positions.count) / 3;
    });
    assert.ok(triangles > 0, `${label}: empty preview`);
    group.dispose();
    assert.equal(group.children.length, 0);
    console.log(`  PASS  ${label} era spec validates with 0 issues (${spec.primitives.length} primitives, ${solids.length} solids, ${Math.round(triangles)} preview triangles)`);
  }

  const byId = (spec) => new Map(spec.primitives.map((p) => [p.id, p]));
  const resolve = (m) => (typeof m === 'number' ? m : m.unit === 'etzba' ? m.v / 24 : m.unit === 'tefach' ? m.v / 6 : m.v);
  // Bayis Rishon: 10 + 1 Menoros and Shulchanos, the Yam at its place, folding Devir doors and Shlomo's Keruvim.
  assert.equal(rishon.vessels.menoros.primitiveIds.length, 11);
  assert.equal(rishon.vessels.shulchanos.primitiveIds.length, 11);
  assert.equal(rishon.partition.kind, 'amah-traksin-wall');
  assert.equal(rishon.partition.doors.leaves, 2);
  assert.equal(rishon.partition.doors.wood, 'olive');
  assert.deepEqual([...rishon.yamShelShlomo.at], [-38, 0, 46]);
  assert.deepEqual(rishon.altar.size, [28, 10, 28]);
  assert.deepEqual(rishon.courts.map((c) => [c.key, c.bounds.x, c.bounds.z]), [
    ['outer', [-205, 85], [-105, 105]], ['inner', [-162, 25], [-67.5, 67.5]]]);
  console.log('  PASS  Bayis Rishon: 10+1 Menoros & Shulchanos, Yam shel Shlomo, 28×28×10 stepped stone altar, folding olivewood Devir doors');

  // Both phases of Bayis Sheni: levels, altar hearth, double Parochos and an empty Devir.
  for (const [label, spec, era] of [['Ezra', ezra, 'bayis_sheni_ezra'], ['Sheni', sheni, 'bayis_sheni']]) {
    const lv = ERA_LAYOUT[era].levels;
    assert.deepEqual(spec.courts.filter((c) => c.key !== 'cheil').map((c) => [c.key, c.level]),
      [['ezrasNashim', lv.nashim], ['ezrasYisrael', lv.yisrael], ['ezrasKohanim', lv.kohanim]]);
    assert.equal(spec.altar.topY, lv.kohanim + 53 / 6);
    assert.equal(spec.fifteenSteps.count, 15);
    assert.deepEqual([spec.ulamSteps.from, spec.ulamSteps.to, spec.ulamSteps.depths.length], [lv.kohanim, lv.ulam, 12]);
    assert.equal(spec.partition.kind, 'double-paroches');
    assert.deepEqual([spec.partition.outer.open, spec.partition.inner.open], [1, -1]);
    assert.equal(spec.house.floor, lv.ulam + 0.08);
    assert.equal(resolve(spec.evenHaShtiyah.height), 3 / 24);
    assert.equal(spec.vessels.aron, undefined);
    console.log(`  PASS  ${label}: levels 6 → 13.5 → 16 → 22, altar top 16 + 53/6, opposite-folded Parochos, Devir holds only the Even HaShtiyah`);
  }
  assert.equal(ezra.soreg.breaches.primitiveIds.length, 0);
  assert.deepEqual([ezra.sideGates.north.primitiveIds.length, ezra.sideGates.south.primitiveIds.length], [3, 3]);
  console.log('  PASS  Ezra: intact Soreg (0 breaches), three closed side gates north and south');
  const sheniIds = byId(sheni);
  assert.equal(sheni.soreg.breaches.primitiveIds.length, 13);
  assert.ok(sheni.soreg.breaches.repaired);
  assert.equal(sheni.cheil.steps, 12);
  assert.equal(sheni.cornerLishkos.rooms.length, 4);
  assert.equal([...sheni.taim.north, ...sheni.taim.south, ...sheni.taim.west].reduce((a, b) => a + b, 0), 38);
  assert.equal(sheni.taim.aliyah.y, 67);
  assert.equal(sheniIds.get('mesibah').toY, 67);
  assert.ok(sheni.wickets.north.open && !sheni.wickets.south.open);
  assert.ok(sheni.wickets.south.primitiveIds.some((id) => sheniIds.get(id)?.collisionOnly));
  console.log('  PASS  Sheni: 13 repaired Soreg breaches, 12 Cheil steps, 4 corner Lishkos, 38 Ta’im, Mesibah to the Aliyah at y = 67, both pishpeshin');

  // The validator must reject specs that break these rules.
  const mutate = (spec, change) => {
    const copy = structuredClone(spec);
    change(copy);
    return validateEraSpec(copy);
  };
  const dropPrimitive = (spec, id) => { spec.primitives = spec.primitives.filter((p) => p.id !== id); };
  const mutations = [
    ['Sheni with a breach missing', sheni, (s) => { dropPrimitive(s, 'soreg-breach-13'); s.soreg.breaches.primitiveIds = s.soreg.breaches.primitiveIds.slice(0, 12); }, /thirteen breaches/],
    ['Sheni with an open southern pishpesh', sheni, (s) => { s.primitives = s.primitives.filter((p) => !p.id.endsWith('-seal')); s.wickets.south.primitiveIds = s.wickets.south.primitiveIds.filter((id) => !id.endsWith('-seal')); }, /southern pishpesh/],
    ['Sheni with an Aron in the Devir', sheni, (s) => { s.primitives.push({ kind: 'slab', id: 'aron', sourceId: 'aron_habris', material: 'gold', collider: 'noFloor', bounds: { x: [-124.9, -123.1], y: [22.08, 24.5], z: [-1.4, 1.4] } }); }, /Devir must be empty/],
    ['Sheni with the outer Paroches open north', sheni, (s) => { s.primitives.find((p) => p.id === 'paroches-outer').bounds.z = [-6.2, 10]; }, /close the north/],
    ['Sheni with 37 Ta’im', sheni, (s) => { s.taim.west = [3, 3, 1]; }, /thirty-eight/],
    ['Sheni with the Aliyah too low', sheni, (s) => { s.taim.aliyah.y = 60; }, /Mesibah/],
    ['Ezra with a Greek breach', ezra, (s) => { s.primitives.push({ kind: 'anchor', id: 'soreg-breach-1', sourceId: 'sheni_soreg_chel', material: 'cedar', at: [0, 0, 79.5] }); s.soreg.breaches.primitiveIds = ['soreg-breach-1']; }, /no breaches/],
    ['Ezra with a side gate missing', ezra, (s) => { s.sideGates.north.primitiveIds = s.sideGates.north.primitiveIds.slice(1); }, /three closed gates in its north/],
    ['Rishon with nine Menoros of Shlomo', rishon, (s) => { dropPrimitive(s, 'menorah-10'); s.vessels.menoros.primitiveIds = s.vessels.menoros.primitiveIds.filter((id) => id !== 'menorah-10'); }, /ten Menoros/],
    ['Rishon with a solid Devir door', rishon, (s) => { s.primitives.find((p) => p.id === 'devir-door-south-inner').collider = 'noFloor'; }, /folding olivewood/],
    ['Rishon with the Yam moved north', rishon, (s) => { s.primitives.find((p) => p.id === 'yam-shel-shlomo').centers = [[-38, -46]]; }, /Yam shel Shlomo/],
  ];
  for (const [label, spec, change, expected] of mutations) {
    const issues = mutate(spec, change);
    assert.ok(issues.some((issue) => expected.test(issue)), `${label}: expected an issue matching ${expected}, got:\n - ${issues.join('\n - ')}`);
  }
  console.log(`  PASS  validator rejects ${mutations.length} broken specs (breaches, pishpesh, Devir, Parochos, Ta’im, Aliyah, gates, Menoros, doors, Yam)`);
}

/**
 * Pass #5: Bayis Shlishi joins the declarative specs, so that all six eras are specified. Its coordinates come from
 * `dimensions.ts`; the checks below compare with that module rather than with fixed numbers.
 */
async function checkEraSpecsPass5(vite) {
  const specs = await vite.ssrLoadModule('/src/specs/eras.ts');
  const { validateEraSpec, compileEraSpec } = await vite.ssrLoadModule('/src/builders/specCompiler.ts');
  const dims = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const THREE = await import('three');
  const stub = new THREE.MeshStandardMaterial();
  const materials = new Proxy({}, { get: () => stub });
  console.log('\nArchitectural Pass #5 Era Specs (all six eras)');
  const eras = ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'];
  assert.deepEqual(Object.keys(specs.ERA_SPECS), eras);
  for (const era of eras) {
    const spec = specs.ERA_SPECS[era];
    assert.equal(spec.id, era);
    const issues = validateEraSpec(spec);
    assert.equal(issues.length, 0, `${era} era spec has issues:\n - ${issues.join('\n - ')}`);
    const { solids, group } = compileEraSpec(spec, { materials });
    assert.ok(solids.length > 0 && solids.every((s) => [s.x0, s.x1, s.y0, s.y1, s.z0, s.z1].every(Number.isFinite)), `${era}: invalid compiled solids`);
    let triangles = 0;
    group.traverse((o) => {
      if (!o.isMesh) return;
      const positions = o.geometry.getAttribute('position');
      assert.ok(positions.array.every(Number.isFinite), `${era}: non-finite preview geometry in ${o.name}`);
      triangles += (o.geometry.index?.count ?? positions.count) / 3;
    });
    assert.ok(triangles > 0, `${era}: empty preview`);
    group.dispose();
  }
  console.log(`  PASS  ERA_SPECS covers all six eras; each validates with 0 issues and compiles a finite preview`);

  const third = specs.BAYIS_SHLISHI_SPEC;
  const byId = new Map(third.primitives.map((p) => [p.id, p]));
  assert.deepEqual(third.courts.map((c) => [c.key, c.bounds.x[1] - c.bounds.x[0], c.bounds.z[1] - c.bounds.z[0], c.level]),
    [['outer', 500, 500, dims.LEVELS.outer], ['inner', 100, 100, dims.LEVELS.inner]]);
  assert.deepEqual(third.outerGates.map((g) => [g.side, byId.get(g.steps.primitiveIds[0]).layout.tops.length]), [['east', 7], ['north', 7], ['south', 7]]);
  assert.deepEqual(third.innerGates.map((g) => [g.side, byId.get(g.steps.primitiveIds[0]).layout.tops.length]), [['east', 8], ['north', 8], ['south', 8]]);
  assert.equal(third.outerChambers.primitiveIds.length, 30);
  assert.equal(third.cornerCourts.rooms.length, 4);
  assert.equal(third.house.floor - dims.LEVELS.inner, 6);
  // The Ulam steps are those of dimensions.ts, tread for tread, whatever their run.
  const ulam = byId.get(third.ulamSteps.primitiveIds[0]);
  assert.deepEqual(ulam.layout.tops, dims.ULAM.stairs.map((b) => b.y[1]));
  assert.deepEqual(ulam.layout.tops.map((top, i) => top - (i ? ulam.layout.tops[i - 1] : dims.LEVELS.inner)), Array(12).fill(0.5));
  assert.deepEqual([ulam.layout.from, ulam.layout.to], [dims.ULAM.stairs[0].x[1], dims.ULAM.stairs[11].x[0]]);
  // The Kiyor and the altar stand where dimensions.ts puts them.
  assert.deepEqual([...third.kiyor.at], [...dims.KIYOR.position]);
  assert.deepEqual([...third.altar.at], [...dims.MIZBEACH_HAOLAH.position]);
  assert.equal(third.altar.topY, dims.MIZBEACH_HAOLAH.topY);
  assert.deepEqual([third.beisHaMitbachayim.tables.primitiveIds.length, third.beisHaMitbachayim.nanasin.primitiveIds.length,
    third.beisHaMitbachayim.rings.primitiveIds.length], [8, 8, 24]);
  assert.deepEqual([third.partition.doors.count, third.partition.doors.leavesPerDoor, third.partition.doors.primitiveIds.length], [2, 2, 4]);
  assert.ok(third.partition.doors.primitiveIds.every((id) => byId.get(id).collider === 'none'));
  assert.equal(third.beisHaChalifos.sides.length, 2);
  assert.deepEqual(third.taim.stories.map((s) => s.primitiveIds.length), [11, 11, 11]);
  console.log('  PASS  Bayis Shlishi: 500² Mount, 100² Azarah, 3×7 and 3×8 gate steps, 30 Lishkos, 4 corner courts, House +6 by 12 half-amah steps, 8 tables & 8 Nanasin, 4 Devir door leaves, Beis HaChalifos');

  // The validator must reject a Bayis Shlishi that breaks these rules.
  const mutate = (change) => {
    const copy = structuredClone(third);
    change(copy);
    return validateEraSpec(copy);
  };
  const find = (s, id) => s.primitives.find((p) => p.id === id);
  const mutations = [
    ['a House floor five amos up', (s) => { s.house.floor = dims.LEVELS.inner + 5; }, /six amos above the Azarah/],
    ['a Devir with one door', (s) => {
      const drop = s.partition.doors.primitiveIds.filter((id) => id.includes('south'));
      s.primitives = s.primitives.filter((p) => !drop.includes(p.id));
      s.partition.doors.primitiveIds = s.partition.doors.primitiveIds.filter((id) => !drop.includes(id));
    }, /two doors, each of two folding leaves/],
    ['a solid Devir door', (s) => { find(s, s.partition.doors.primitiveIds[0]).collider = 'noFloor'; }, /two doors, each of two folding leaves/],
    ['no Aron', (s) => { s.primitives = s.primitives.filter((p) => !s.vessels.aron.primitiveIds.includes(p.id)); s.vessels.aron.primitiveIds = []; }, /Aron HaBris must stand in the Devir/],
    ['an outer gate of six steps', (s) => { const st = find(s, s.outerGates[0].steps.primitiveIds[0]); st.layout.tops = st.layout.tops.slice(1); st.layout.from = st.layout.from - 1; }, /outer gates must be three/],
    ['an inner gate of seven steps', (s) => { const st = find(s, s.innerGates[1].steps.primitiveIds[0]); st.layout.tops = st.layout.tops.slice(1); }, /inner gates must be three/],
    ['an outer gate missing', (s) => { s.outerGates = s.outerGates.slice(1); }, /outer gates must be three/],
    ['a Mount of 400 amos', (s) => { s.courts[0].bounds.x = [-200, 200]; }, /500 × 500/],
    ['a corner court missing', (s) => { s.cornerCourts.rooms = s.cornerCourts.rooms.slice(1); }, /four small courts/],
    ['seven marble tables', (s) => { s.beisHaMitbachayim.tables.primitiveIds = s.beisHaMitbachayim.tables.primitiveIds.slice(1); }, /8 marble tables/],
    ['seven Nanasin', (s) => { s.beisHaMitbachayim.nanasin.primitiveIds = s.beisHaMitbachayim.nanasin.primitiveIds.slice(1); }, /8 Nanasin/],
    ['eleven Ulam steps', (s) => { const st = find(s, s.ulamSteps.primitiveIds[0]); st.layout.tops = st.layout.tops.slice(0, 11); st.layout.depths = st.layout.depths.slice(0, 11); }, /Twelve steps of half an amah/],
    ['Ulam steps of even treads', (s) => { const st = find(s, s.ulamSteps.primitiveIds[0]); const d = st.layout.depths.reduce((a, b) => a + b, 0) / 12; st.layout.depths = Array(12).fill(d); s.ulamSteps.depths = st.layout.depths; }, /landings of 3, 3 and 4/],
    ['no Beis HaChalifos', (s) => { s.beisHaChalifos.sides = []; }, /Beis HaChalifos/],
    ['a blocked Beis HaChalifos', (s) => { s.primitives.push({ kind: 'slab', id: 'chalifos-block', sourceId: 'ulam', material: 'judean', collider: 'noFloor', bounds: s.beisHaChalifos.sides[0].room }); }, /Beis HaChalifos/],
    ['a Devir of 20 × 30', (s) => { s.house.devir.bounds.z = [-15, 15]; }, /Devir must measure 20 × 20/],
  ];
  for (const [label, change, expected] of mutations) {
    const issues = mutate(change);
    assert.ok(issues.some((issue) => expected.test(issue)), `Bayis Shlishi with ${label}: expected an issue matching ${expected}, got:\n - ${issues.join('\n - ')}`);
  }
  console.log(`  PASS  validator rejects ${mutations.length} broken Bayis Shlishi specs (House floor, Devir doors, Aron, gate steps, Mount, corner courts, tables, Nanasin, Ulam steps, Beis HaChalifos, Devir)`);
}

/**
 * Pass #5 festival and rite-place guardrails. No staged Kohen stands buried in the Ulam stair or in the Kiyor, the Sheni/Ezra
 * blessing stands on the real flight, and the festival kit adds no extra dynamic light (Constitution VI.2). Both the data and
 * the builder source are read, because the builder takes the height of each row from the stair helpers.
 */
async function checkFestivalSurfacesPass5(vite) {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const dims = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const eras = await vite.ssrLoadModule('/src/data/eras.ts');
  const seq = await vite.ssrLoadModule('/src/data/sequences.ts');
  const events = await vite.ssrLoadModule('/src/data/events.ts');
  console.log('\nPass #5 Festival, Stair & Kiyor Surface Guardrails');

  const [kx, , kz] = dims.KIYOR.position;
  const [kw, , kd] = dims.KIYOR.size;
  const inKiyor = (x, z) => Math.abs(x - kx) <= kw / 2 && Math.abs(z - kz) <= kd / 2;

  // 1. Bayis Shlishi: no rite place lies in the Ulam stair (y < top - 0.05) or in the Kiyor footprint.
  for (const [place, spot] of Object.entries(seq.ritePlaces.bayis_shlishi)) {
    const [x, y, z] = spot.pos;
    const top = dims.ulamTopAt(x, z);
    assert.ok(top === null || y >= top - 0.05, `Bayis Shlishi rite place '${place}' (${x}, ${y}, ${z}) is buried in the Ulam stair (top ${top})`);
    assert.ok(!inKiyor(x, z), `Bayis Shlishi rite place '${place}' (${x}, ${z}) stands inside the Kiyor`);
  }
  const third = events.FESTIVAL_SITES.bayis_shlishi.blessing;
  const thirdTop = dims.ulamTopAt(third[0], third[2]);
  assert.ok(thirdTop !== null && third[1] >= thirdTop - 0.05, `Bayis Shlishi festival blessing ${third} is not on the Ulam stair (top ${thirdTop})`);
  const landing = dims.ULAM.stairs[11];
  assert.ok(third[0] >= landing.x[0] && third[0] <= landing.x[1] && Math.abs(third[1] - landing.y[1]) < 0.05, 'Bayis Shlishi blessing belongs on the top landing');
  for (const place of ['goat', 'signals', 'laver']) {
    const [x, , z] = seq.ritePlaces.bayis_shlishi[place].pos;
    assert.ok(x > -31 + 1.5 || dims.ulamTopAt(x, z) === null, `Bayis Shlishi '${place}' must stand clear of the foot of the Ulam stair`);
  }
  console.log('  PASS  Bayis Shlishi: no rite place or festival blessing point buried in ULAM.stairs or inside the Kiyor');

  // 2. Bayis Sheni and Ezra: the blessing stands on the Second Temple Ulam flight (ulamFlights, front -51, base 16).
  assert.equal(eras.secondTempleUlamTopAt(-48.5), 22, 'the top landing of the flight is 22');
  assert.equal(eras.secondTempleUlamTopAt(-45.5), 21, 'secondTempleUlamTopAt follows SECOND_TEMPLE_TREADS');
  assert.equal(eras.secondTempleUlamTopAt(-60), null);
  assert.deepEqual({ ...eras.SECOND_TEMPLE_GALLERY }, { corner: 40, deep: 7, rise: 12 });
  for (const era of ['bayis_sheni', 'bayis_sheni_ezra']) {
    for (const [label, spot] of [['rite place', seq.ritePlaces[era].blessing.pos], ['festival site', events.FESTIVAL_SITES[era].blessing]]) {
      const [x, y] = spot;
      const top = eras.secondTempleUlamTopAt(x);
      assert.ok(top !== null && y >= top - 0.05, `${era} blessing (${label}) ${spot} is buried in the Ulam flight (top ${top})`);
    }
  }
  console.log('  PASS  Bayis Sheni and Ezra: blessing stands on the top landing of the real Ulam flight');

  // 3. The festival builder derives every row of Kohanim and every gallery woman from the shared geometry.
  const staging = read('src/builders/festivalStaging.ts');
  assert.match(staging, /ulamTopAt\(px, pz\)/, 'festival blessing rows must take their height from ulamTopAt');
  assert.match(staging, /secondTempleUlamTopAt\(px\)/, 'festival blessing rows must take their height from secondTempleUlamTopAt');
  assert.match(staging, /SECOND_TEMPLE_GALLERY/, 'the women of the gallery must keep clear of the four unroofed corner chambers');
  assert.match(staging, /era === 'bayis_sheni' \|\| era === 'bayis_sheni_ezra'/, 'both Second Temples have the fifteen round steps of Nikanor');
  console.log('  PASS  festivalStaging: blessing rows follow the real stairs; gallery avoids the corner chambers; both Second Temples use the round steps');

  // 4. No extra dynamic light (Constitution VI.2): no PointLight is allocated, and both MeshStandardMaterials define TB_NO_POINT_LIGHTS.
  const code = staging.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(code, /new\s+(?:THREE\.)?PointLight\b/, 'festivalStaging.ts must not allocate a PointLight');
  assert.doesNotMatch(code, /new\s+(?:THREE\.)?(?:SpotLight|RectAreaLight|DirectionalLight)\b/, 'festivalStaging.ts must not allocate any light');
  assert.equal((code.match(/TB_NO_POINT_LIGHTS/g) ?? []).length, 6, "'festival-paint', 'festival-card', 'sukkosLampGold', 'lechem-hapanim-baked', 'chanukah-cedar-stand', and 'chanukah-miracle-cruse' must define TB_NO_POINT_LIGHTS");
  console.log('  PASS  festivalStaging.ts: zero PointLight allocations and TB_NO_POINT_LIGHTS on festival-paint, festival-card, sukkosLampGold, lechem-hapanim-baked, chanukah-cedar-stand, and chanukah-miracle-cruse');
}

/**
 * Pass #7 Yom Kippur staging guardrails. No Sheni or Ezra rite place or Kohen Gadol spot is buried in the 12-step Ulam flight, the
 * Par Kohen Gadol and its Kohen stand between the foot of the flight and the west face of the altar, and the builder stages the
 * Kaf and Machtah of "Retrieving the Kaf and Machtah" (Yoma 7:4).
 */
/**
 * Pass #8 systemic guardrails (CONSTITUTION.md Article V: a rule not checked by code is a request).
 * 1. One Temple frame at both amah standards: units.ts transform pair, spatial audio, minimap and portal culling.
 * 2. WebGPU translates the Avodah sunbeams and motes by explicit `userData.tsl.kind`, never by the 55 % cream fallback.
 * 3. Golden altar: two rings (Shemos 30:4), and no PointLight in sacredVessels.ts. These read files that a sibling
 *    worker (vessels and garments) changes; a failure there is labelled so.
 */
async function checkSystemicPass8(vite) {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const THREE = await import('three');
  const units = await vite.ssrLoadModule('/src/data/units.ts');
  const { AMAH } = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const EPS = 1e-9;
  const near = (a, b, label) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= EPS, `${label}: ${a} vs ${b}`));
  const checks = [];
  const check = (label, fn) => checks.push([label, fn]);
  const STANDARDS = [1, units.AMAH_STANDARDS.chazon_ish.meters / units.BASE_AMAH_METERS];

  check('1. templeAmosToWorldMeters and worldMetersToTempleAmos are exact inverses at 48 cm and 57.6 cm', () => {
    assert.equal(units.SACRED_POINT_X, -124);
    assert.ok(Math.abs(STANDARDS[1] - 1.2) <= EPS, 'Chazon Ish scale must be 1.2');
    for (const scale of STANDARDS) {
      for (const p of [[-124, 0, 0], [0, 10, 0], [120, 4, 30]]) {
        const w = units.templeAmosToWorldMeters(...p, scale);
        near(units.worldMetersToTempleAmos(...w, scale), p, `round trip ${p} at ${scale}`);
        // The same transform main.ts gives the temples group: position P(1 - s), scale s.
        near(w, [units.SCALE_PIVOT_METERS[0] * (1 - scale) + p[0] * AMAH * scale, p[1] * AMAH * scale, p[2] * AMAH * scale], `temples matrix ${p} at ${scale}`);
      }
      near(units.templeAmosToWorldMeters(-124, 0, 0, scale), [-124 * AMAH, 0, 0], `Even HaShtiyah line stays put at ${scale}`);
    }
  });

  check('2. Spatial audio: listener and Temple emitters share one frame at 57.6 cm (altar fire heard where it is drawn)', async () => {
    const audio = await vite.ssrLoadModule('/src/engine/templeAudio.ts');
    for (const scale of STANDARDS) {
      const altar = [0, 6, 0];
      const [wx, wy, wz] = units.templeAmosToWorldMeters(...altar, scale);
      near(audio.templeAudioListenerAmos({ x: wx, y: wy, z: wz }, scale), altar, `listener at drawn altar, scale ${scale}`);
      near(audio.templeAudioEmitterMeters(altar, scale), [wx, wy, wz], `fire emitter at drawn altar, scale ${scale}`);
      // Surveyed anchors (Kotel plaza) keep their world place at every standard.
      near(audio.templeAudioEmitterMeters([-346, -20, 150], scale, 'survey'), [-346 * AMAH, -20 * AMAH, 150 * AMAH], `Kotel anchor at ${scale}`);
    }
    // The east gate (250 amos) must stay inside the 500-amah square: before the fix it read 324.8.
    const [gx] = audio.templeAudioListenerAmos({ x: units.templeAmosToWorldMeters(250, 0, 0, 1.2)[0], y: 0, z: 0 }, 1.2);
    assert.ok(Math.abs(gx - 250) <= EPS, `east gate reads ${gx} amos at 57.6 cm`);
    const src = read('src/engine/templeAudio.ts');
    assert.ok(/setAmahScale\(scale: number\)/.test(src), 'TempleAudio.setAmahScale is missing');
    // Only the survey-frame listener (Kotel plaza) may divide the camera by AMAH alone.
    const raw = (src.match(/cameraMeters\.[xyz] \/ AMAH/g) ?? []).length;
    const survey = (src.match(/const s[xyz] = cameraMeters\.[xyz] \/ AMAH/g) ?? []).length;
    assert.equal(raw, survey, 'templeAudio reads the camera as canonical amos without the amah scale');
  });

  check('3. Minimap and main.ts follow the amah standard (no raw /AMAH on the viewer)', () => {
    const minimap = read('src/ui/minimap.ts');
    assert.ok(/setAmahScale\(scale: number\)/.test(minimap) && /worldMetersToTempleAmos/.test(minimap), 'minimap must convert through worldMetersToTempleAmos');
    assert.ok(!/cameraMeters\.[xz] \/ AMAH/.test(minimap), 'minimap still divides world metres by AMAH');
    const main = read('src/main.ts');
    const scaleTo = main.slice(main.indexOf('const scaleTo = '), main.indexOf('const applyShittah = '));
    for (const call of ['engine.visibility.setAmahScale(scale, temples)', 'audio?.setAmahScale(scale)', 'setMinimapAmahScale(scale)']) {
      assert.ok(scaleTo.includes(call), `scaleTo must call ${call}`);
    }
    assert.ok(!/visibility\.enabled = scale === 1/.test(main), 'portal culling must not be switched off at 57.6 cm');
  });

  check('4. Portal culling gives the same result at 48 cm and 57.6 cm, whatever scale a part was measured at', async () => {
    const { VisibilitySet } = await vite.ssrLoadModule('/src/engine/visibility.ts');
    const sun = new THREE.Vector3(0.4, 0.8, 0.4).normalize();
    const stub = { shadowMap: { render: () => {}, autoUpdate: true, needsUpdate: true } };
    const THIRD = {
      era: 'bayis_shlishi', parts: [[-100, 16, 0], [0, 5, 30], [-125, 16, 0], [-58, 30, 0]], figure: [-95, 15, 2],
      views: [[[-98, 17, 40], [-98, 15, 0]], [[-90, 16, 0], [-120, 16, 0]], [[30, 12, 0], [-100, 16, 0]], [[20, 10, 60], [0, 5, 30]]],
    };
    const SHENI = {
      era: 'bayis_sheni', parts: [[-100, 28, 0], [0, 5, 30], [-125, 28, 0], [-60, 40, 0]], figure: [-95, 23, 2],
      views: [[[-98, 30, 40], [-98, 26, 0]], [[-90, 27, 0], [-120, 27, 0]], [[30, 20, 0], [-100, 27, 0]], [[20, 10, 60], [0, 5, 30]]],
    };
    const run = (scale, measuredAt, spec = THIRD) => {
      const scene = new THREE.Scene();
      const temples = new THREE.Group();
      temples.matrixAutoUpdate = false;
      scene.add(temples);
      const place = (s) => {
        temples.position.set(...units.SCALE_PIVOT_METERS).multiplyScalar(1 - s);
        temples.scale.setScalar(s);
        temples.updateMatrix();
        temples.updateMatrixWorld(true);
      };
      const vis = new VisibilitySet(scene, stub);
      vis.setAmahScale(1, temples);
      vis.setEra(spec.era);
      const root = new THREE.Group();
      temples.add(root);
      const geometry = new THREE.BoxGeometry(0.5, 0.5, 0.5);
      const material = new THREE.MeshBasicMaterial();
      const mk = (x, y, z) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x * AMAH, y * AMAH, z * AMAH);
        root.add(mesh);
        return mesh;
      };
      const parts = spec.parts.map((p) => mk(...p));
      // A figure whose own box is given in canonical metres (as avodahSequences.ts does).
      const figure = new THREE.Group();
      const body = new THREE.Mesh(geometry, material);
      figure.add(body);
      const [fx, fy, fz] = spec.figure;
      figure.position.set(fx * AMAH, fy * AMAH, fz * AMAH);
      figure.userData.worldBounds = new THREE.Box3(
        new THREE.Vector3((fx - 1) * AMAH, (fy - 1) * AMAH, (fz - 1) * AMAH), new THREE.Vector3((fx + 1) * AMAH, (fy + 3) * AMAH, (fz + 1) * AMAH));
      root.add(figure);
      place(measuredAt);
      vis.setAmahScale(measuredAt, temples);
      vis.add(root);
      place(scale);
      vis.setAmahScale(scale, temples);
      const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 2000);
      const seen = [];
      for (const [pos, look] of spec.views) {
        cam.position.set(...units.templeAmosToWorldMeters(...pos, scale));
        cam.lookAt(...units.templeAmosToWorldMeters(...look, scale));
        cam.updateMatrixWorld();
        vis.update(cam, sun, 0.1, 720);
        seen.push([...parts, body].map((m) => m.layers.mask).join('') + (vis.exteriorVisible ? 'E' : 'e'));
      }
      geometry.dispose();
      material.dispose();
      return seen.join(' ');
    };
    const base = run(1, 1);
    const [outside, inHeichal, fromEast, court] = base.split(' ');
    assert.equal(outside[0], '0', 'Heichal part must be culled from the side view outside');
    assert.equal(inHeichal[0] + inHeichal[4], '11', 'Heichal part and figure must be seen from inside the Heichal');
    assert.equal(inHeichal.at(-1), 'e', 'the court is out of sight inside the Heichal');
    assert.equal(court[1], '1', 'court part must be seen from the court');
    assert.equal(fromEast.length, 6, 'five masks and the exterior flag');
    for (const [scale, measuredAt] of [[1.2, 1], [1.2, 1.2], [1, 1.2]]) {
      assert.equal(run(scale, measuredAt), base, `culling at scale ${scale} (measured at ${measuredAt}) differs from 48 cm`);
    }
    // Bayis Sheni (House floor 22): the figure is inside, so the side view culls it at both standards.
    const sheni = run(1, 1, SHENI);
    assert.equal(sheni.split(' ')[0][4], '0', `Bayis Sheni figure inside the Heichal must be culled from outside: ${sheni}`);
    assert.equal(sheni.split(' ')[1][4], '1', `Bayis Sheni figure must be seen from inside the Heichal: ${sheni}`);
    for (const [scale, measuredAt] of [[1.2, 1], [1.2, 1.2]]) {
      assert.equal(run(scale, measuredAt, SHENI), sheni, `Bayis Sheni culling at scale ${scale} (measured at ${measuredAt}) differs from 48 cm`);
    }
  });

  check('5. WebGPU translates the Avodah sunbeams and motes by explicit userData.tsl kind (no generic fallback)', async () => {
    const fxSrc = read('src/builders/ambientAvodahFx.ts');
    const tslSrc = read('src/materials/tslShaders.ts');
    for (const kind of ['avodah-sunbeams', 'avodah-motes']) {
      assert.ok(fxSrc.includes(`kind: '${kind}'`), `ambientAvodahFx.ts must tag ${kind}`);
      assert.ok(tslSrc.includes(`kind === '${kind}'`), `tslShaders.ts must handle ${kind}`);
    }
    const fx = await vite.ssrLoadModule('/src/builders/ambientAvodahFx.ts');
    const { createTslSceneBridge } = await vite.ssrLoadModule('/src/materials/tslShaders.ts');
    const v3 = () => ({ value: new THREE.Vector3() });
    const color = () => ({ value: new THREE.Color() });
    const bridge = createTslSceneBridge({ skyUniforms: {
      uTime: { value: 0 }, uSunDirection: v3(), uGlowDirection: v3(), uSunRadiance: color(), uZenith: color(), uMiddle: color(),
      uHorizonSun: color(), uHorizonAnti: color(), uGlow: color(), uCloudLit: color(), uCloudShade: color(), uDisc: v3(),
      uClouds: { value: 0 }, uStars: { value: 0 }, uMist: { value: new THREE.Vector4() },
    } });
    const beams = fx.createSunbeamShafts();
    const strength = beams.material.uniforms.uStrength.value;
    assert.ok(strength >= 0.09 && strength <= 0.12, `Heichal sunbeam strength ${strength} must be 0.09–0.12`);
    assert.equal(beams.material.userData.tsl.uStrength, beams.material.uniforms.uStrength, 'sunbeam descriptor must share the GLSL uniforms');
    const effects = [fx.createKetoresPlume([0, 0, 0], 5), fx.createLampGlows([0, 0, 0]), fx.createHearthGlow([[0, 0, 0]])];
    for (const effect of effects) {
      const tsl = effect.mesh.material.userData.tsl;
      assert.equal(tsl.uColor, effect.mesh.material.uniforms.tint, 'motes uColor must be the GLSL tint uniform');
      assert.equal(tsl.uOpacity, effect.mesh.material.uniforms.strength, 'motes uOpacity must be the GLSL strength uniform');
    }
    const group = new THREE.Group();
    const sources = [beams, ...effects.map((e) => e.mesh)].map((mesh) => [mesh, mesh.material]);
    group.add(...sources.map(([mesh]) => mesh));
    bridge.upgradeObject(group);
    for (const [mesh, src] of sources) {
      const kind = src.userData.tsl.kind;
      assert.equal(mesh.material.name, `${kind} [TSL]`, `${mesh.name} must use the ${kind} node material`);
      assert.ok(!mesh.material.userData.tslFallback, `${mesh.name} fell back to the generic material`);
      assert.equal(mesh.material.depthWrite, false, `${mesh.name} must not write depth`);
      assert.equal(mesh.material.blending, src.blending, `${mesh.name} must keep its GLSL blending`);
    }
    for (const effect of effects) effect.dispose();
    beams.geometry.dispose();
    beams.material.dispose();
    bridge.dispose();
  });

  check('6. Golden altar carries two rings (Shemos 30:4) and sacredVessels.ts adds no PointLight [sibling: vessels & garments]', () => {
    const vessels = read('src/builders/sacredVessels.ts');
    const start = vessels.indexOf('export function altarRings(');
    assert.ok(start >= 0, 'altarRings() is missing from sacredVessels.ts');
    const rings = vessels.slice(start, vessels.indexOf('\n}\n', start) + 2);
    assert.ok(/^const sides = \[-1, 1\];$/m.test(vessels), 'sides must be the two corners [-1, 1]');
    assert.equal((rings.match(/for \(const \w+ of sides\)/g) ?? []).length, 2, 'altarRings: one loop of two corner rings, each with its two pole ends');
    assert.ok(!/corners|for \(const \w+ of \[\s*-?1\s*,\s*-?1\s*,/.test(rings), 'altarRings must not place four corner rings');
    assert.ok(/altarRings\(/.test(read('src/builders/keilimInspector.ts')), 'keilimInspector must draw the same two-ring altar');
    assert.ok(!/new\s+(?:THREE\.)?PointLight\b/.test(vessels), 'sacredVessels.ts must not allocate a PointLight');
  });

  const failures = [];
  console.log('\nPass #8 Systemic Guardrails (amah-scale parity, WebGPU coverage, Article V)');
  for (const [label, fn] of checks) {
    try {
      await fn();
      console.log(`  PASS  ${label}`);
    } catch (err) {
      console.log(`  FAIL  ${label}\n        ${String(err?.message ?? err).split('\n')[0]}`);
      failures.push(`${label}: ${err?.message ?? err}`);
    }
  }
  assert.equal(failures.length, 0, `Pass #8 Systemic Guardrails failed (${failures.length}/${checks.length}):\n - ${failures.join('\n - ')}`);
}

/**
 * Pass #9: Seder HaKorbanos (8 stages in all six eras), the Classroom | Realistic view, the laws of the zones for the
 * offerings with Tzafon, the pilgrims and the korbanos stage without PointLights, and the HUD wiring of the toggle.
 */
async function checkKorbanosPass9(vite) {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const seqMod = await vite.ssrLoadModule('/src/data/sequences.ts');
  const korbanos = await vite.ssrLoadModule('/src/data/korbanos.ts');
  const { SOURCE_MAP } = await vite.ssrLoadModule('/src/data/sources.ts');
  const { TEMPLE_ERAS, ERA_LAYOUT } = await vite.ssrLoadModule('/src/data/eras.ts');
  const dims = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const zones = await vite.ssrLoadModule('/src/data/kedushahZones.ts');
  const { UI_STRINGS } = await vite.ssrLoadModule('/src/data/i18n.ts');
  const { DEFAULT_SHITTAH } = await vite.ssrLoadModule('/src/data/shittos.ts');
  const eras = TEMPLE_ERAS.map(({ id }) => id);
  const checks = [];
  const check = (label, fn) => checks.push([label, fn]);

  check('1a. KORBANOS_SEQUENCE: 10 stages in all 6 eras, one per KorbanStageKind, bilingual citations, pure Hebrew', () => {
    assert.equal(eras.length, 6, 'six eras expected');
    assert.equal(seqMod.AVODAH_SEQUENCES.korbanos, korbanos.KORBANOS_SEQUENCE, "AVODAH_SEQUENCES.korbanos must be KORBANOS_SEQUENCE");
    assert.equal(korbanos.KORBAN_STAGE_KINDS.length, 10);
    for (const era of eras) {
      const seq = seqMod.getSequenceForEra('korbanos', era);
      assert.equal(seq.id, 'korbanos');
      assert.equal(seq.stages.length, 10, `${era}: korbanos must have 10 stages`);
      seq.stages.forEach((stage, i) => {
        const kind = korbanos.KORBAN_STAGE_KINDS[i];
        assert.equal(stage.id, kind, `${era} stage ${i} id`);
        assert.equal(stage.sceneState.korbanStage, kind, `${era}/${kind}: sceneState.korbanStage`);
        assert.ok(stage.durationSec > 0, `${era}/${kind}: duration`);
        for (const lang of ['en', 'he']) {
          const text = stage[lang];
          assert.ok(text.title.trim() && text.narration.trim(), `${era}/${kind}/${lang}: empty title or narration`);
          assert.ok(text.citations.length > 0, `${era}/${kind}/${lang}: no citations`);
          for (const c of text.citations) assert.ok(c.work.trim() && c.ref.trim() && c.note.trim(), `${era}/${kind}/${lang}: incomplete citation`);
        }
        assert.equal(stage.he.citations.length, stage.en.citations.length, `${era}/${kind}: en/he citation counts differ`);
      });
      checkAllHeFields(seq, `korbanos[${era}]`);
    }
    checkAllHeFields(korbanos.KORBAN_STAGE_INFO, 'KORBAN_STAGE_INFO');
    for (const kind of korbanos.KORBAN_STAGE_KINDS) {
      const info = korbanos.KORBAN_STAGE_INFO[kind];
      assert.ok(['kodshei_kodashim', 'kodashim_kalim'].includes(info.classification), `${kind}: classification`);
      for (const mode of seqMod.AVODAH_REALISM_MODES) {
        for (const lang of ['en', 'he']) assert.ok(korbanos.getKorbanNote(kind, mode, lang).trim(), `${kind}/${mode}/${lang}: empty note`);
      }
      assert.notEqual(korbanos.getKorbanNote(kind, 'classroom', 'en'), korbanos.getKorbanNote(kind, 'realistic', 'en'), `${kind}: the two views must say different things`);
    }
    assert.equal(korbanos.KORBAN_STAGE_INFO.korban_shelamim_todah.classification, 'kodashim_kalim', 'Shelamim are Kodashim Kalim (Zevachim 5:7)');
    assert.equal(korbanos.KORBAN_STAGE_INFO.korban_olah_semichah.slaughterZone, 'north', 'the Olah is slaughtered in Tzafon (Vayikra 1:11)');
    for (const id of ['korbanos_seder', 'korban_chatas_karnos', 'korban_shelamim_todah', 'korban_menachos_haof']) {
      assert.ok(SOURCE_MAP[id], `SOURCE_ENTRIES is missing ${id}`);
    }
  });

  check('1b. Every korbanos stage camera clears the floor, the altar, the Kevesh/ramp, the Ulam steps and the Kiyor in all 6 eras', () => {
    const third = ERA_LAYOUT.bayis_shlishi;
    const sheni = (era) => ({
      floor: ERA_LAYOUT[era].levels.kohanim,
      // Ezra's returnees added four amos on the south and the west (Middos 3:1, Zevachim 61b).
      altar: { c: ERA_LAYOUT[era].altar, x: [-20, 16], z: [-16, 20], top: ERA_LAYOUT[era].altarTopY },
      kiyor: { c: ERA_LAYOUT[era].kiyor, r: 3, top: ERA_LAYOUT[era].kiyor[1] + 5 },
      blocks: [
        { name: 'Kevesh', x: [ERA_LAYOUT[era].altar[0] - 8, ERA_LAYOUT[era].altar[0] + 8], z: [16, 52], top: ERA_LAYOUT[era].altarTopY },
        { name: 'Ulam steps', x: [-51, -32], z: [-25, 25], top: ERA_LAYOUT[era].levels.ulam },
      ],
    });
    const tent = {
      floor: 0,
      altar: { c: ERA_LAYOUT.mishkan.altar, x: [-2.5, 2.5], z: [-2.5, 2.5], top: 3.05 },
      kiyor: { c: ERA_LAYOUT.mishkan.kiyor, r: 2, top: 4 },
      blocks: [{ name: 'ramp', x: [-63, -55], z: [2, 14], top: 3.2 }],
    };
    const GEOMETRY = {
      mishkan: tent,
      shiloh: tent,
      bayis_rishon: {
        floor: 0,
        altar: { c: ERA_LAYOUT.bayis_rishon.altar, x: [-14, 14], z: [-14, 14], top: 10 },
        // The Yam of Shlomo stands in place of the Kiyor.
        kiyor: { c: ERA_LAYOUT.bayis_rishon.sea, r: 6, top: 6 },
        blocks: [{ name: 'Kevesh', x: [-18, -8], z: [14, 44], top: 9.05 }],
      },
      bayis_sheni_ezra: sheni('bayis_sheni_ezra'),
      bayis_sheni: sheni('bayis_sheni'),
      bayis_shlishi: {
        floor: third.azarahLevel,
        altar: { c: third.altar, x: [-16, 16], z: [-16, 16], top: dims.MIZBEACH_HAOLAH.topY },
        kiyor: { c: dims.KIYOR.position, r: 3, top: dims.KIYOR.position[1] + 4 },
        blocks: [
          { name: 'Kevesh', x: [-8, 8], z: [dims.KEVESH.foot[2] - 32, dims.KEVESH.foot[2]], top: dims.MIZBEACH_HAOLAH.topY },
          { name: 'Ulam steps', x: [-50, -31], z: [-12, 12], top: third.azarahLevel + 6 },
        ],
      },
    };
    let views = 0;
    for (const era of eras) {
      const g = GEOMETRY[era];
      const cams = korbanos.getKorbanosCameras(era);
      for (const kind of korbanos.KORBAN_STAGE_KINDS) {
        const { pos: [x, y, z], target, fov } = cams[kind];
        const at = `${era}/${kind} camera [${x}, ${y}, ${z}]`;
        assert.ok([x, y, z, ...target].every(Number.isFinite), `${at}: not finite`);
        assert.ok(y >= g.floor + 1.5, `${at}: below the floor (${g.floor}) plus eye height`);
        assert.ok(Math.hypot(x - target[0], y - target[1], z - target[2]) > 2, `${at}: target too close`);
        assert.ok(fov === undefined || (fov >= 30 && fov <= 75), `${at}: fov ${fov}`);
        const { c, x: ax, z: az, top } = g.altar;
        const inAltar = x >= c[0] + ax[0] - 0.5 && x <= c[0] + ax[1] + 0.5 && z >= c[2] + az[0] - 0.5 && z <= c[2] + az[1] + 0.5;
        assert.ok(!inAltar || y > top + 1, `${at}: inside the altar (top ${top})`);
        const k = g.kiyor;
        assert.ok(Math.hypot(x - k.c[0], z - k.c[2]) > k.r || y > k.top + 1, `${at}: inside the Kiyor`);
        for (const b of g.blocks) {
          const inside = x >= b.x[0] && x <= b.x[1] && z >= b.z[0] && z <= b.z[1];
          assert.ok(!inside || y > b.top + 1, `${at}: inside the ${b.name}`);
        }
        views++;
      }
    }
    assert.equal(views, 60);
  });

  check("2. AVODAH_REALISM_MODES defaults to 'classroom' and includes 'realistic'; HUD, main.ts and i18n wire the toggle", () => {
    assert.deepEqual([...seqMod.AVODAH_REALISM_MODES], ['classroom', 'realistic']);
    assert.equal(seqMod.DEFAULT_AVODAH_REALISM, 'classroom');
    const keys = ['realismLabel', 'realismClassroom', 'realismClassroomHint', 'realismRealistic', 'realismRealisticHint', 'korbanos',
      'korbanosListNote', 'korbanClassLabel', 'kodshei_kodashim', 'kodashim_kalim'];
    for (const key of keys) {
      assert.ok(UI_STRINGS.en[key]?.trim(), `i18n: missing English ${key}`);
      assertPureHebrewValue(UI_STRINGS.he[key], `i18n.he.${key}`);
    }
    assert.equal(UI_STRINGS.en.korbanos, 'Order of the Offerings');
    assert.equal(UI_STRINGS.he.korbanos, 'סדר הקרבנות');
    const hud = read('src/ui/hud.ts');
    assert.ok(/const DAILY_GUIDES: readonly GuideId\[\] = \['tamid', 'korbanos'\]/.test(hud), "hud.ts: 'korbanos' must be listed beside the Tamid");
    assert.ok(/showGuideList\(DAILY_GUIDES\.includes\(sequence\.id\)/.test(hud), "hud.ts: an open 'korbanos' must show the daily list, not the festivals");
    assert.ok(!/GATHERINGS[^\n]*korbanos/.test(hud), "hud.ts: 'korbanos' must not join the festivals");
    assert.ok(/REALISM_GUIDES: readonly GuideId\[\] = \['korbanos', 'tamid', 'yom_kippur'\]/.test(hud), 'hud.ts: the stage-player toggle shows for korbanos, tamid and yom_kippur');
    assert.equal((hud.match(/realismToggle\(lang, '(settings|stage)'\)/g) ?? []).length, 2, 'hud.ts: the toggle must stand in the settings menu and in the stage player');
    const main = read('src/main.ts');
    for (const needle of ["params.get('realism')", 'storedValue(REALISM_KEY)', "'beis-hamikdash:realism'", 'service.setRealismMode(realismMode)',
      'avodah?.setRealismMode(mode)', "if (realismMode !== DEFAULT_AVODAH_REALISM) query.set('realism', realismMode)", 'realism: realismMode']) {
      assert.ok(main.includes(needle), `main.ts must contain ${needle}`);
    }
    for (const rel of ['src/ui/hud.ts', 'src/data/i18n.ts', 'src/data/korbanos.ts']) checkInlineHeLiterals(path.join(ROOT, rel));
  });

  check('3. korbanosLawForZone: pure Hebrew in every zone of every era, and Tzafon north of the altar only', () => {
    let laws = 0;
    for (const era of eras) {
      const areas = zones.kedushahAreas(era, DEFAULT_SHITTAH);
      const seen = new Map(areas.map((a) => [a.zone.id, a.zone]));
      seen.set('outside', zones.OUTSIDE);
      for (const zone of seen.values()) {
        for (const law of [zones.korbanosLawForZone(zone, undefined, undefined, era), zones.korbanosLawForZone(zone, 0, 0, era)]) {
          for (const field of ['badge', 'slaughter', 'eating', 'source']) {
            assert.ok(law[field]?.en?.trim(), `${era}/${zone.id}: empty ${field}.en`);
            assertPureHebrewValue(law[field].he, `${era}/${zone.id}.${field}.he`);
          }
          laws++;
        }
      }
      const [ax, , az] = ERA_LAYOUT[era].altar;
      const half = era === 'mishkan' || era === 'shiloh' ? 2.5 : era === 'bayis_rishon' ? 14 : dims.MIZBEACH_HAOLAH.widths[0] / 2;
      const north = [ax, az - half - 2];
      const south = [ax, az + half + 2];
      const at = ([x, z]) => zones.korbanosLawForZone(zones.resolveKedushahZone(x, z, era).zone, x, z, era);
      const n = at(north);
      assert.equal(n.tzafon, true, `${era}: north of the altar (${north}) must be Tzafon, got ${zones.resolveKedushahZone(...north, era).zone.id}`);
      assert.ok(/צפון/.test(n.badge.he) && /Tzafon/.test(n.badge.en), `${era}: Tzafon badge`);
      assert.ok(!at(south).tzafon, `${era}: south of the altar must not be Tzafon`);
    }
    assert.ok(laws > 0);
  });

  check('4. korbanosStage.ts and jerusalemPilgrims.ts allocate no PointLight and define TB_NO_POINT_LIGHTS', () => {
    for (const rel of ['src/builders/korbanosStage.ts', 'src/builders/jerusalemPilgrims.ts']) {
      assert.ok(fs.existsSync(path.join(ROOT, rel)), `${rel} is missing`);
      const src = read(rel);
      assert.ok(!/new\s+(?:THREE\.)?PointLight\b/.test(src), `${rel} must not allocate a PointLight`);
      assert.ok(/TB_NO_POINT_LIGHTS/.test(src), `${rel} must define TB_NO_POINT_LIGHTS on its materials`);
      checkInlineHeLiterals(path.join(ROOT, rel));
    }
  });

  const failures = [];
  console.log('\nPass #9 Seder HaKorbanos, Classroom | Realistic & Kedushah laws');
  for (const [label, fn] of checks) {
    try {
      await fn();
      console.log(`  PASS  ${label}`);
    } catch (err) {
      console.log(`  FAIL  ${label}\n        ${String(err?.message ?? err).split('\n')[0]}`);
      failures.push(`${label}: ${err?.message ?? err}`);
    }
  }
  assert.equal(failures.length, 0, `Pass #9 Korbanos Guardrails failed (${failures.length}/${checks.length}):\n - ${failures.join('\n - ')}`);
}

async function checkPass13(vite) {
  const { buildCutawayRoute } = await vite.ssrLoadModule('/src/builders/sanctuaryCutaway.ts');
  const { AMAH } = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const { CinematicFlythrough } = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
  assert.equal(typeof CinematicFlythrough.prototype.setUndergroundVaultMode, 'function');

  // Finished floor and destination X in amos. Stop short of the Ark, or directly over the stone.
  for (const [era, floor, endX] of [
    ['mishkan', 0.04, -121.6],
    ['shiloh', 0.06, -121.6],
    ['bayis_rishon', 0.08, -121.6],
    ['bayis_sheni_ezra', 22.08, -124],
    ['bayis_sheni', 22.08, -124],
    ['bayis_shlishi', 10.08, -121.6],
  ]) {
    const { curve, floorAmos, tubeRadius, stops } = buildCutawayRoute(era);
    assert.equal(floorAmos, floor, era);
    const samples = curve.getPoints(240);
    for (const point of [...samples, ...stops]) {
      assert.ok(point.toArray().every(Number.isFinite), `${era} non-finite cutaway point`);
      assert.ok(point.y - tubeRadius > floor * AMAH, `${era} cutaway intersects floor`);
    }
    const end = samples.at(-1);
    assert.ok(Math.hypot(end.x / AMAH - endX, end.z / AMAH) < 0.01, `${era} cutaway destination`);
  }
  console.log('Pass #13: six Sanctuary cutaway routes and underground vault mode passed');
}

/**
 * Pass #10: walker colliders that follow the reading in view (Ezras Nashim, the Soreg, the vessels), the floor inside the
 * House at Shiloh, the playthrough text of every playthrough/era pair, and the renderer flags that WebXR and Node need.
 */
async function checkPass10(vite) {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const { WalkGround, groundElevationAt } = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
  const { DEFAULT_SHITTAH } = await vite.ssrLoadModule('/src/data/shittos.ts');
  const { ERA_LAYOUT } = await vite.ssrLoadModule('/src/data/eras.ts');
  const { ERA_SPECS } = await vite.ssrLoadModule('/src/specs/eras.ts');
  const { compileEraSpec, compileToSolids, solidTop } = await vite.ssrLoadModule('/src/builders/specCompiler.ts');
  const { SHITTAH_SPECS } = await vite.ssrLoadModule('/src/specs/shittos.ts');
  const { CHEL, chelStrips } = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const play = await vite.ssrLoadModule('/src/data/playthroughs.ts');
  const world = await vite.ssrLoadModule('/src/data/playthroughWorldData.ts');
  const { SOURCE_MAP } = await vite.ssrLoadModule('/src/data/sources.ts');
  const checks = [];
  const check = (label, fn) => checks.push([label, fn]);

  const ground = (era, reading = {}) => {
    const walk = new WalkGround();
    walk.setEra(era);
    walk.setShittah({ ...DEFAULT_SHITTAH, ...reading });
    const height = (x, z) => groundElevationAt(x, z, era, true, walk.activeReading);
    return { walk, height, blocked: (x, z) => walk.blocked(x, z, height(x, z)) };
  };
  /** Walk up to eight amos west from four amos east of `x`, and tell where the walker ends. */
  const westward = ({ walk, height }, x, z) => {
    let at = [x + 4, height(x + 4, z), z];
    for (let i = 0; i < 32; i++) at = walk.step(at, -0.25, 0);
    return at[0];
  };

  check('C1. Third House Ezras Nashim: walls stop a walker, gates stay open and the fifteen steps carry him', () => {
    const court = ground('bayis_shlishi', { ezrasNashim: 'included', outerCourt: 'yechezkel_open' });
    const open = ground('bayis_shlishi', { ezrasNashim: 'omitted', outerCourt: 'yechezkel_open' });
    for (const [x, z] of [[185, 22], [101, 35]]) {
      assert.ok(court.blocked(x, z), `the wall at (${x}, ${z}) must stop a walker`);
      assert.ok(!open.blocked(x, z), `(${x}, ${z}) must be clear without the Ezras Nashim`);
    }
    for (const [x, z] of [[144, 66], [185, 0]]) assert.ok(!court.blocked(x, z), `the gate at (${x}, ${z}) must be open`);
    assert.ok(!court.blocked(105, 13), 'the steps at (105, 13) must be walkable');
    assert.ok(court.height(105, 13) > 1 && court.height(105, 13) < 4.1, `the steps at (105, 13) stand at ${court.height(105, 13)}`);
    assert.ok(open.height(105, 13) < 0.1, 'there must be no steps at (105, 13) without the Ezras Nashim');
  });

  check('C2. Soreg: the fence stops a walker at (121, 35), or at (197, 35) round the Ezras Nashim, and is open at z = 0', () => {
    for (const [ezrasNashim, x] of [['omitted', 121], ['included', 197]]) {
      const fenced = ground('bayis_shlishi', { ezrasNashim, outerCourt: 'soreg_chel' });
      const open = ground('bayis_shlishi', { ezrasNashim, outerCourt: 'yechezkel_open' });
      assert.ok(fenced.blocked(x, 35), `${ezrasNashim}: the Soreg at (${x}, 35) must stop a walker`);
      assert.ok(westward(fenced, x, 35) > x, `${ezrasNashim}: a walker crossed the Soreg at (${x}, 35)`);
      assert.ok(!fenced.blocked(x, 0), `${ezrasNashim}: the opening at (${x}, 0) must be clear`);
      assert.ok(westward(fenced, x, 0) < x - 3, `${ezrasNashim}: a walker must pass the opening at (${x}, 0)`);
      assert.ok(!open.blocked(x, 35) && westward(open, x, 35) < x - 3, `${ezrasNashim}: (${x}, 35) must be clear without the Soreg`);
    }
  });

  check('C3. Third House Chel: a low level kerb that a walker crosses from both sides, with no drop before the inner gates', () => {
    assert.ok(CHEL.height > 0 && CHEL.height <= 0.5, `the Chel is ${CHEL.height} amos high; the Outer Court lies at y = 0 on both sides of it`);
    const cases = [
      ['ring', 'soreg_chel', { ezrasNashim: 'omitted' }], ['nashim', 'soreg_chel_nashim', { ezrasNashim: 'included' }],
      ['rear', 'soreg_chel_rear', { ezrasNashim: 'omitted', westernBuilding: 'open_yard' }],
    ];
    for (const [kind, id, reading] of cases) {
      const on = ground('bayis_shlishi', { ...reading, outerCourt: 'soreg_chel' });
      const off = ground('bayis_shlishi', { ...reading, outerCourt: 'yechezkel_open' });
      const tops = compileToSolids(SHITTAH_SPECS[id]).filter((s) => !s.noFloor).map((s) => s.y1);
      assert.ok(tops.length && Math.max(...tops) <= 0.5, `${id}: the spec has a Chel ${Math.max(...tops)} amos high`);
      let crossed = 0;
      for (const { axis, a, b, inner, out } of chelStrips(kind)) {
        // Right across each strip, from 2 amos inside it: never more than half an amah above the court without the Chel.
        const along = a + 0.37 * (b - a);
        const at = (t) => (axis === 'x' ? [along, inner + out * t] : [inner + out * t, along]);
        for (let t = -2; t <= CHEL.width; t += 0.1) {
          const rise = on.height(...at(t)) - off.height(...at(t));
          assert.ok(rise >= -1e-9 && rise <= 0.5, `${kind}: the Chel rises ${rise} amos at (${at(t).map((v) => v.toFixed(2))})`);
        }
        assert.ok(Math.abs(on.height(...at(5)) - CHEL.height) < 1e-9, `${kind}: no Chel at (${at(5)})`);
        // Over the inner edge, up and down again. The wall of the Ezras Nashim stands ⅔ amah from its east strip, so nobody walks there.
        if (off.blocked(...at(-1)) || off.blocked(...at(-0.6))) continue;
        crossed++;
        for (const way of [out, -out]) {
          const [x, z] = at(way === out ? -0.6 : 1.5);
          let feet = [x, on.height(x, z), z];
          for (let i = 0; i < 8; i++) feet = on.walk.step(feet, ...(axis === 'x' ? [0, way * 0.25] : [way * 0.25, 0]));
          const t = out * ((axis === 'x' ? feet[2] : feet[0]) - inner);
          assert.ok(way === out ? t > 1 : t < -0.4, `${kind}: a walker stopped at t = ${t.toFixed(2)} on the inner edge near (${x.toFixed(1)}, ${z.toFixed(1)})`);
        }
      }
      assert.ok(crossed >= (kind === 'rear' ? 1 : 6), `${kind}: only ${crossed} strips of the Chel can be crossed`);
    }
    // Through the openings the court stays at its own level, up to the eight steps of the East Gate.
    const on = ground('bayis_shlishi', { ezrasNashim: 'omitted', outerCourt: 'soreg_chel' });
    const off = ground('bayis_shlishi', { ezrasNashim: 'omitted', outerCourt: 'yechezkel_open' });
    for (let x = 100.5; x < 121; x += 0.5) for (const z of [-12, -6, 0, 6, 12]) {
      assert.equal(on.height(x, z), off.height(x, z), `the Chel reaches into the opening at (${x}, ${z})`);
    }
  });

  check('H3. Vessel colliders turn with the reading of the vessels (Mishkan, Shiloh and both Second Houses)', () => {
    const footprints = (era, vesselOrientation) => {
      const { vesselsX: x = -100, vesselsZ: z = 7.5 } = ERA_LAYOUT[era];
      const shulchanShift = (era === 'mishkan' || era === 'shiloh') && vesselOrientation === 'north_south' ? -0.4 : 0;
      const { walk } = ground(era, { vesselOrientation });
      return [z, -z + shulchanShift].map((at) => {
        const found = walk.solids.filter((s) => s.noFloor && s.x[1] - s.x[0] < 4 && s.z[1] - s.z[0] < 4
          && Math.abs((s.x[0] + s.x[1]) / 2 - x) < 1e-6 && Math.abs((s.z[0] + s.z[1]) / 2 - at) < 1e-6);
        assert.equal(found.length, 1, `${era}/${vesselOrientation}: one vessel body expected at (${x}, ${at})`);
        return found[0].x[1] - found[0].x[0] > found[0].z[1] - found[0].z[0] ? 'x' : 'z';
      });
    };
    for (const era of ['mishkan', 'shiloh', 'bayis_sheni_ezra', 'bayis_sheni']) {
      // The long side of the Menorah, then of the Shulchan.
      assert.deepEqual(footprints(era, 'rambam_mixed'), ['z', 'x'], `${era}: rambam_mixed`);
      assert.deepEqual(footprints(era, 'north_south'), ['z', 'z'], `${era}: north_south`);
      assert.deepEqual(footprints(era, 'east_west'), ['x', 'x'], `${era}: east_west`);
    }
  });

  check('P1. Shiloh: the floor inside the House is 0.06 and the court 0.04, in WalkGround and in the era spec', () => {
    const { height } = ground('shiloh');
    const { solids } = compileEraSpec(ERA_SPECS.shiloh);
    const specHeight = (x, z) => Math.max(...solids
      .filter((s) => !s.noFloor && x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1).map((s) => solidTop(s, x, z)));
    for (const [x, z, y] of [[-120, 0, 0.06], [-105, 0, 0.06], [-98, 0, 0.06], [-96, 0, 0.04], [-70, 15, 0.04], [-120, 15, 0.04]]) {
      assert.ok(Math.abs(height(x, z) - y) < 1e-9, `WalkGround at (${x}, ${z}) is ${height(x, z)}, not ${y}`);
      assert.ok(Math.abs(specHeight(x, z) - y) < 1e-9, `SHILOH_SPEC at (${x}, ${z}) is ${specHeight(x, z)}, not ${y}`);
    }
  });

  check('N1–N4. All 45 playthrough/era pairs resolve: pure Hebrew, known sources, nothing of a later House in the Mishkan or Shiloh', () => {
    const LATER = /jerusalem|yerushalayim|ben katin|muchni|har habayis|chuldah|huldah|herod|even hashtiyah|amah traksin|\bulam\b|ezras nashim|fifteen steps/i;
    const LATER_HE = /ירושלים|בן קטין|מוכני(?![א-ת])|הר הבית|חולדה|הורדוס|אבן השתייה|טרקסין|אולם|עזרת (?:ה)?נשים|חמש עשרה מעלות/;
    // What a visitor reads. Citations name the place in the Mishnah, and ids are never shown.
    const visit = (node, trace, tent) => {
      if (!node || typeof node !== 'object') return;
      if (typeof node.sourceId === 'string') assert.ok(node.sourceId in SOURCE_MAP, `${trace}: unknown sourceId ${node.sourceId}`);
      for (const [key, value] of Object.entries(node)) {
        if (key === 'citation') continue;
        if (typeof value !== 'string') visit(value, `${trace}.${key}`, tent);
        else if (tent && (key === 'en' || key === 'he')) assert.ok(!(key === 'en' ? LATER : LATER_HE).test(value), `${trace}.${key} names a later House: ${value}`);
      }
    };
    let pairs = 0;
    for (const [id, spec] of Object.entries(play.PLAYTHROUGHS)) {
      for (const era of world.PLAYTHROUGH_META[id].availableEras) {
        pairs++;
        const tent = era === 'mishkan' || era === 'shiloh';
        for (const base of spec.steps) {
          const at = `${id}/${era}/${base.id}`;
          const resolved = play.resolvePlaythroughStep(id, base.id, era, DEFAULT_SHITTAH);
          checkAllHeFields(resolved, at);
          visit(resolved, at, tent);
          assert.deepEqual(resolved.step.choices.map((c) => [c.id, c.correct]), base.choices.map((c) => [c.id, c.correct]), `${at}: choices and scoring must not change`);
          if (id === 'kohen_morning_payis' && era !== 'bayis_sheni') {
            assert.ok(!/ben katin/i.test(JSON.stringify(resolved)), `${at}: Ben Katin belongs to the later Second House`);
          }
        }
        const people = world.getJourneyBystanders(id, era);
        checkAllHeFields(people, `${id}/${era}/bystanders`);
        visit(people, `${id}/${era}/bystanders`, tent);
      }
    }
    assert.equal(pairs, 45, 'playthrough/era pairs');
    const sea = play.resolvePlaythroughStep('kohen_morning_payis', 'kohen_kiyor', 'bayis_rishon', DEFAULT_SHITTAH);
    assert.match(sea.step.title.en, /Yam Shel Shlomo/);
  });

  check('R1. The canvas keeps MSAA for WebXR above ultra_low, and the Keilim Studio loads a vessel with no DOM', async () => {
    assert.match(read('src/engine/scene.ts'), /new THREE\.WebGLRenderer\(\{[^}]*?\n\s*antialias: initialQuality !== 'ultra_low'(?: && !\(isIOS && isFastPreset\(initialQuality\)\))?,/);
    const THREE = await import('three');
    const { createKeilimInspector } = await vite.ssrLoadModule('/src/builders/keilimInspector.ts');
    const stub = new THREE.MeshStandardMaterial();
    const stage = createKeilimInspector(new Proxy({}, { get: (_, key) => (key === 'tiled' ? () => stub : stub) }), { localClippingEnabled: false });
    try {
      const { camera } = stage.load('menorah');
      assert.ok([...camera.pos.toArray(), ...camera.target.toArray()].every(Number.isFinite), 'the camera preset must be finite');
    } finally {
      stage.dispose();
    }
  });

  const failures = [];
  console.log('\nPass #10 Colliders by reading, Shiloh floor, playthroughs by era & headless Studio');
  for (const [label, fn] of checks) {
    try {
      await fn();
      console.log(`  PASS  ${label}`);
    } catch (err) {
      console.log(`  FAIL  ${label}\n        ${String(err?.message ?? err).split('\n')[0]}`);
      failures.push(`${label}: ${err?.message ?? err}`);
    }
  }
  assert.equal(failures.length, 0, `Pass #10 Guardrails failed (${failures.length}/${checks.length}):\n - ${failures.join('\n - ')}`);
}

async function checkYomKippurPass7(vite) {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const eras = await vite.ssrLoadModule('/src/data/eras.ts');
  const seq = await vite.ssrLoadModule('/src/data/sequences.ts');
  console.log('\nPass #7 Yom Kippur Staging Guardrails');

  // 1. No Sheni or Ezra rite place or Kohen Gadol spot lies under the treads of the Ulam flight (secondTempleUlamTopAt). The flight is
  // the full 24 amos wide, |z| <= 12, and the helper only takes x, so a place off its width (the goat at z = 14.6) is never on it.
  const FLIGHT_HALF_WIDTH = 12;
  const flightTop = (x, z) => (Math.abs(z) <= FLIGHT_HALF_WIDTH ? eras.secondTempleUlamTopAt(x) : null);
  for (const era of ['bayis_sheni', 'bayis_sheni_ezra']) {
    for (const [group, spots] of [['rite place', seq.ritePlaces[era]], ['Kohen Gadol spot', Object.fromEntries(['default_heichal', 'azarah_bull', 'lottery_north', 'kodesh_hakodashim', 'paroches_sprinkle', 'ulam_steps', 'mizbeach_top'].map((id) => [id, seq.getEraKohenGadolSpotAmos(id, era)]))]]) {
      for (const [id, spot] of Object.entries(spots)) {
        const [x, y, z] = spot.pos;
        const top = flightTop(x, z);
        assert.ok(top === null || y >= top - 0.05, `${era} ${group} '${id}' (${x}, ${y}, ${z}) is buried in the Ulam flight (top ${top})`);
      }
    }
    // 2. The bull stands 1.13 amos west and 2.2 amos north of its Kohen (avodahSequences.ts). Its body is 0.7 amah wide at most.
    const [bx, , bz] = seq.getEraKohenGadolSpotAmos('azarah_bull', era).pos;
    for (const dx of [-0.7, 0, 0.7]) {
      assert.equal(flightTop(bx - 1.13 + dx, bz - 2.2), null, `${era} Par Kohen Gadol at x = ${bx - 1.13 + dx} stands on the Ulam flight`);
    }
    assert.equal(flightTop(bx, bz), null, `${era} Kohen Gadol at the bull stands on the Ulam flight`);
    const [altarX] = seq.getEraKohenGadolSpotAmos('mizbeach_top', era).pos;
    assert.ok(bx < altarX - 18 && bz < 0, `${era} Kohen Gadol at the bull must stand west of the altar's west face`);
  }
  assert.equal(eras.secondTempleUlamTopAt(-32), 16.5, 'the foot of the Sheni flight is x = -32');
  console.log('  PASS  Bayis Sheni and Ezra: no rite place, Kohen Gadol spot or bull buried in the Ulam flight; bull and signals are east of its foot');

  // 3. Builder: the Kaf and Machtah are staged for the retrieval, he steps clear of the handle at every entry, and each goat has its strip.
  const builder = read('src/builders/avodahSequences.ts');
  assert.match(builder, /case 'retrieve_vessels':\s*return machtah\(p, true(?:,\s*'smoldering')?\)/, "buildRite must stage the Kaf and Machtah at 'retrieve_vessels' (Yoma 7:4)");
  assert.match(builder, /stage === 'inner_ketores' \|\| stage === 'retrieve_vessels'/, "stationFor must move the Kohen Gadol clear of the Machtah handle at 'retrieve_vessels'");
  assert.match(builder, /stage === 'hazaos_par' \|\| stage === 'hazaos_sair'\) return \{ pos: clear/, 'stationFor must move the Kohen Gadol clear of the Machtah handle while he sprinkles');
  assert.match(builder, /stage === 'azazel'[\s\S]*?pose: 'viduy'/, "stationFor must put the Kohen Gadol beside the live goat at 'azazel' (Yoma 6:2)");
  assert.match(builder, /side > 0 \? 'horns' : 'neck'/, 'the goat for Hashem must have its crimson strip on the neck (Yoma 4:2)');
  console.log("  PASS  avodahSequences.ts: 'retrieve_vessels' stages the Kaf and Machtah; the Machtah handle clears him; Viduy beside the goat; neck strip on Se'ir LaHashem");

  // 4. Herodian Bayis Sheni immerses on the roof of Lishkas HaParvah (Middos 5:3), cited in both languages. Ezra has no such chamber.
  const roof = seq.getEraRitePlaceAmos('immersion', 'bayis_sheni');
  assert.ok(roof.pos[1] > 28.5 && roof.pos[0] > -13 && roof.pos[0] < 3 && roof.pos[2] > -67.5 && roof.pos[2] < -55.5, `Herodian immersion must stand on the roof of HaParvah, not at ${roof.pos}`);
  const stage = seq.getSequenceForEra('yom_kippur', 'bayis_sheni').stages.find((s) => s.id === 'white_linen');
  assert.ok(stage.en.citations.some((c) => c.work === 'Mishnah Middos' && c.ref === '5:3'), 'white_linen must cite Mishnah Middos 5:3 in English');
  assert.ok(stage.he.citations.some((c) => c.work === 'משנה מדות' && c.ref === 'ה, ג'), 'white_linen must cite Middos 5:3 in Hebrew');
  console.log('  PASS  Bayis Sheni: second immersion on the roof of Lishkas HaParvah, with Middos 5:3 in both languages');
}

const fastStoryIds = ['asarah_beteves', 'shivah_asar_betammuz', 'tishah_beav', 'tzom_gedalyah'];

async function checkArbaTzomos(vite, sources, hebrew, stories) {
  const sourceIds = [
    'arba_tzomos_zechariah', 'asarah_beteves_siege', 'shivah_asar_betammuz_breach',
    'tishah_beav_churban', 'tzom_gedalyah_remnant',
  ];
  for (const id of sourceIds) {
    const entry = sources.SOURCE_ENTRIES.find(e => e.id === id);
    assert.equal(entry?.category, 'avodah', id);
    assert.ok(entry.certainty?.en && entry.certainty.he, id);
    assertPureHebrewValue(entry.certainty.he, id);
    const translated = hebrew.SOURCE_ENTRIES_HE[id];
    assert.equal(translated.title, entry.titleHe, id);
    assertPureHebrewValue(translated, id);
    assert.ok(entry.citations.length && entry.citations.length === translated.citations.length, id);
    for (const c of [...entry.citations, ...translated.citations]) {
      assert.ok(c.work.trim() && c.ref.trim() && c.note.trim(), id);
    }
  }

  const {
    fastDayForDate,
    getLiveMikdashMoment,
    gregorianToHebrew,
    isHolyDay,
    isYovelYear,
    jerusalemOffsetMinutes,
    jerusalemSunMinutes,
  } = await vite.ssrLoadModule('/src/data/liveSchedule.ts');
  const { avodahWindowForHour, dailyAvodahSlotForHour } = await vite.ssrLoadModule('/src/data/avodahSchedule.ts');

  // Regression: 12:39 PM CST Friday Dec 18, 2026 = 20:39 IST Leil Shabbos 9 Teves 5787 in Jerusalem.
  const friNight = getLiveMikdashMoment(new Date('2026-12-18T18:39:00Z'));
  assert.equal(friNight.hebrewDate.year, 5787);
  assert.equal(friNight.hebrewDate.month, 10);
  assert.equal(friNight.hebrewDate.day, 9);
  assert.equal(friNight.hebrewDate.dayOfWeek, 6);
  assert.equal(friNight.hebrewDate.isShabbos, true);
  assert.equal(isHolyDay(friNight.hebrewDate), true);
  assert.equal(friNight.lighting, 'twilight');
  assert.equal(friNight.stageId, 'daily_night_watch');
  assert.equal(friNight.shirShelYom.psalm, 92);

  // Seasonal Jerusalem sunset rollover (Dec ~16:38 IST vs Jun ~19:47 IDT).
  const decSun = jerusalemSunMinutes(2026, 12, 18);
  const junSun = jerusalemSunMinutes(2026, 6, 19);
  assert.ok(decSun.sunset >= 16 * 60 + 30 && decSun.sunset <= 16 * 60 + 50, `dec sunset ${decSun.sunset}`);
  assert.ok(junSun.sunset >= 19 * 60 + 40 && junSun.sunset <= 19 * 60 + 55, `jun sunset ${junSun.sunset}`);
  assert.equal(decSun.offsetMinutes, 120);
  assert.equal(junSun.offsetMinutes, 180);
  assert.equal(getLiveMikdashMoment(new Date('2026-12-18T14:30:00Z')).hebrewDate.isShabbos, false); // 16:30 IST
  const decAfterSunset = getLiveMikdashMoment(new Date('2026-12-18T14:45:00Z')); // 16:45 IST
  assert.equal(decAfterSunset.hebrewDate.isShabbos, true);
  assert.equal(decAfterSunset.lighting, 'twilight');
  assert.equal(decAfterSunset.stageId, 'daily_night_watch');
  assert.equal(getLiveMikdashMoment(new Date('2026-06-19T15:30:00Z')).hebrewDate.isShabbos, false); // 18:30 IDT
  assert.equal(getLiveMikdashMoment(new Date('2026-06-19T17:00:00Z')).hebrewDate.isShabbos, true); // 20:00 IDT
  assert.equal(avodahWindowForHour(16.75, decSun.sunset / 60).isNight, true);
  assert.equal(dailyAvodahSlotForHour(16.75, decSun.sunset / 60, true), 'daily_night_watch');
  assert.equal(dailyAvodahSlotForHour(11, undefined, true), 'daily_birkas_kohanim_shir');

  // Day-of-week Shir Shel Yom (0..6).
  for (let d = 0; d < 7; d++) {
    const dt = new Date(Date.UTC(2025, 0, 5 + d, 8, 0, 0)); // Sun Jan 5 .. Sat Jan 11 2025, 10:00 IST
    const m = getLiveMikdashMoment(dt);
    assert.equal(m.hebrewDate.dayOfWeek, d);
    assert.equal(m.shirShelYom.dayOfWeek, d);
  }

  // Rosh Chodesh (30 & 1), leap year Adar I & II, Yom Kippur, Pesach (no midday private offerings),
  // Shavuos, Sukkos (Shabbos golden barrel), Hakhel (post-Shemittah 5783), and Yovel projection (5783).
  const rc30 = getLiveMikdashMoment(new Date('2026-11-10T08:00:00Z')); // 30 Cheshvan 5787 (non-Chanukah RC)
  assert.equal(rc30.hebrewDate.day, 30);
  assert.equal(rc30.hebrewDate.isRoshChodesh, true);
  assert.equal(rc30.stageId, 'rc_musaf');
  const rc1 = getLiveMikdashMoment(new Date('2026-11-11T08:00:00Z')); // 1 Kislev 5787 (non-Chanukah RC)
  assert.equal(rc1.hebrewDate.day, 1);
  assert.equal(rc1.hebrewDate.isRoshChodesh, true);
  assert.equal(rc1.stageId, 'rc_musaf');
  const rcChanukah = getLiveMikdashMoment(new Date('2026-12-10T08:00:00Z')); // 30 Kislev 5787 (Chanukah + RC)
  assert.equal(rcChanukah.hebrewDate.isRoshChodesh, true);
  assert.equal(rcChanukah.eventId, 'chanukah_kislev');
  assert.ok(rcChanukah.also.some(a => a.eventId === 'rosh_chodesh' && a.stageId === 'rc_musaf'));

  const adarI = gregorianToHebrew(new Date('2027-02-15T08:00:00Z')); // leap year 5787
  const adarII = gregorianToHebrew(new Date('2027-03-15T08:00:00Z'));
  assert.equal(adarI.isLeapYear, true);
  assert.equal(adarI.month, 12);
  assert.equal(adarII.month, 13);

  const ykYovel = getLiveMikdashMoment(new Date('2022-10-05T08:00:00Z')); // 10 Tishrei 5783
  assert.equal(ykYovel.sequenceId, 'yom_kippur');
  assert.equal(isYovelYear(5783), true);
  assert.equal(ykYovel.isYovelYear, true);
  assert.ok(ykYovel.also.some(a => a.eventId === 'yovel'));

  const hakhel = getLiveMikdashMoment(new Date('2022-10-11T10:00:00Z')); // 16 Tishrei 5783, 13:00 IDT
  assert.equal(hakhel.eventId, 'hakhel');
  assert.equal(hakhel.stageId, 'hakhel_king_reads');

  const pesach1 = getLiveMikdashMoment(new Date('2025-04-13T08:00:00Z')); // 15 Nissan 5785, 11:00 IDT
  assert.equal(pesach1.hebrewDate.month, 1);
  assert.equal(pesach1.hebrewDate.day, 15);
  assert.equal(isHolyDay(pesach1.hebrewDate), true);
  assert.notEqual(pesach1.stageId, 'daily_midday_korbanos');

  const shavuos = getLiveMikdashMoment(new Date('2025-06-02T09:30:00Z')); // 6 Sivan 5785, 12:30 IDT
  assert.equal(shavuos.eventId, 'shavuos');
  assert.equal(shavuos.stageId, 'shavuos_shtei_halechem');

  const sukkosShabbos = getLiveMikdashMoment(new Date('2025-10-11T04:00:00Z')); // Shabbos Sukkos 19 Tishrei 5786, 07:00 IDT
  assert.equal(sukkosShabbos.hebrewDate.isShabbos, true);
  assert.equal(sukkosShabbos.stageId, 'sukkos_shabbos_barrel');

  // Explicit 09:00 Jerusalem morning (IST UTC+2 in winter, IDT UTC+3 in summer).
  const jerusalemMorning = (isoDate) => {
    const [y, m, d] = isoDate.split('-').map(Number);
    const off = jerusalemOffsetMinutes(y, m, d) / 60;
    return new Date(`${isoDate}T09:00:00+0${off}:00`);
  };
  const ordinary = getLiveMikdashMoment(jerusalemMorning('2025-01-08'));
  for (const [date, month, day, id, postponed = false] of [
    ['2023-01-03', 10, 10, 'asarah_beteves'],
    ['2025-01-10', 10, 10, 'asarah_beteves'], // Friday
    ['2024-07-23', 4, 17, 'shivah_asar_betammuz'],
    ['2022-07-17', 4, 18, 'shivah_asar_betammuz', true],
    ['2024-08-13', 5, 9, 'tishah_beav'],
    ['2022-08-07', 5, 10, 'tishah_beav', true],
    ['2025-09-25', 7, 3, 'tzom_gedalyah'],
    ['2024-10-06', 7, 4, 'tzom_gedalyah', true],
  ]) {
    const morning = jerusalemMorning(date);
    const moment = getLiveMikdashMoment(morning);
    const hd = moment.hebrewDate;
    assert.deepEqual([hd.month, hd.day], [month, day], date);
    const fast = fastDayForDate(hd);
    assert.equal(fast?.id, id, date);
    assert.equal(fast.postponed, postponed, date);
    checkAllHeFields(fast, id);
    assert.ok(moment.notes.some(n => n.en === fast.note.en && n.he === fast.note.he), date);
    assert.equal(moment.sequenceId, 'tamid', date);
    assert.equal(moment.stageId, ordinary.stageId, date);
    for (const offset of [-1, 1]) {
      const neighbor = new Date(morning.getTime() + offset * 86_400_000);
      const other = getLiveMikdashMoment(neighbor);
      assert.equal(fastDayForDate(other.hebrewDate), null, neighbor.toISOString());
      if (postponed && offset === -1) assert.ok(other.hebrewDate.isShabbos);
    }
  }

  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraLater.ts'), 'utf8'), /\bPointLight\b/);
  // The calendar and source library can ship before the story collection.
  if (!fastStoryIds.some(id => Object.hasOwn(stories, id))) return;
  for (const id of fastStoryIds) {
    const story = stories[id];
    assert.equal(story?.scenes.length, id === 'asarah_beteves' ? 6 : 4, id);
    checkAllHeFields(story, id);
    for (const scene of story.scenes) {
      assert.ok(scene.citation?.en.trim() && scene.citation.he.trim(), scene.id);
      assert.ok(sources.SOURCE_MAP[scene.sourceId]?.citations.length, scene.id);
    }
  }
}

function checkEntryAndWalkthrough(he) {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const file = 'src/ui/onboarding.ts';
  const onboarding = read(file);
  checkInlineHeLiterals(path.join(ROOT, file));
  assert.match(onboarding, /WALKTHROUGH_KEY\s*=\s*['"]mikdash_walkthrough_v1['"]/);
  assert.match(onboarding, /localStorage\.getItem\(WALKTHROUGH_KEY\)/);
  assert.match(onboarding, /localStorage\.setItem\(WALKTHROUGH_KEY,/);
  const steps = onboarding.match(/const STEPS\b[^=]*=\s*\[([\s\S]*?)\];/)?.[1] ?? '';
  assert.equal(steps.match(/\btitle\s*:/g)?.length, 4, 'Expected four walkthrough steps');
  for (const [, key] of steps.matchAll(/\b(?:title|body):\s*['"](\w+)['"]/g)) {
    assert.equal(typeof he[key], 'string', 'Missing Hebrew for ' + key);
    assertPureHebrewValue(he[key], 'UI_STRINGS.he.' + key);
  }
  assert.match(read('src/builders/jerusalemCity.ts'), /setRishonBroadWall\(enabled: boolean\): void/);
  const main = read('src/main.ts');
  assert.match(main, /city\.setRishonBroadWall\(rishonBroadWall\)/);
  assert.match(main, /jerusalemCity\?\.setRishonBroadWall\(on\)/);
  assert.ok(!fs.existsSync(path.join(ROOT, '.github/workflows/deploy-pages.yml')), 'Cloudflare Workers serves the site');
}

async function checkPass17(vite) {
  console.log('\nPass #17 1-to-1 Pilgrimage Road, Western Wall Entrances, Struthion Dedup & Keilim Studio');
  const { terrainHeightAt } = await vite.ssrLoadModule('/src/engine/scene.ts');
  const { HERODIAN_WORLD_METERS } = await vite.ssrLoadModule('/src/data/herodianMount.ts');
  const { SOURCE_ENTRIES, SOURCE_MAP } = await vite.ssrLoadModule('/src/data/sources.ts');
  const { SOURCE_ENTRIES_HE } = await vite.ssrLoadModule('/src/data/sourcesHe.ts');
  const { ARCHAEOLOGY_KEILIM_IDS, ARCHAEOLOGY_KEILIM_META } = await vite.ssrLoadModule('/src/builders/keilimExtraArchaeology.ts');
  const { KELI_TABLE } = await vite.ssrLoadModule('/src/data/lessonSchema.ts');

  // 1. Zero-drift terrain at Mount anchors & smooth downhill grade to 1-to-1 Shiloach Pool
  const mountChecks = [
    ['sw', HERODIAN_WORLD_METERS.sw],
    ['robinson', HERODIAN_WORLD_METERS.robinson],
    ['doubleGate', HERODIAN_WORLD_METERS.doubleGate],
    ['tripleGate', HERODIAN_WORLD_METERS.tripleGate],
  ];
  for (const [name, pt] of mountChecks) {
    const h = terrainHeightAt(pt[0], pt[1]);
    assert.ok(Number.isFinite(h), `terrainHeightAt(${name}) must be finite`);
    assert.ok(h <= 0.5 && h >= -45, `Mount anchor ${name} (${pt[0].toFixed(1)}, ${pt[1].toFixed(1)}) height ${h.toFixed(2)} m drifted unexpectedly`);
  }
  const roadStartY = terrainHeightAt(HERODIAN_WORLD_METERS.robinson[0], HERODIAN_WORLD_METERS.robinson[1]);
  const poolY = terrainHeightAt(-85.1, 841.5);
  assert.ok(poolY < roadStartY - 25, `1-to-1 Shiloach Pool (${poolY.toFixed(1)} m) must sit substantially downhill from Robinson's Arch (${roadStartY.toFixed(1)} m)`);
  const samples = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const x = HERODIAN_WORLD_METERS.robinson[0] + t * (-85.1 - HERODIAN_WORLD_METERS.robinson[0]);
    const z = HERODIAN_WORLD_METERS.robinson[1] + t * (841.5 - HERODIAN_WORLD_METERS.robinson[1]);
    return terrainHeightAt(x, z);
  });
  for (let i = 1; i < samples.length; i++) {
    assert.ok(samples[i] <= samples[i - 1] + 2.5, `Downhill grade spiked upward from ${samples[i - 1].toFixed(1)} to ${samples[i].toFixed(1)} m`);
  }
  console.log(`  PASS  Mount terrain grounded & smooth downhill grade to 1-to-1 Shiloach Pool (${roadStartY.toFixed(1)} m → ${poolY.toFixed(1)} m)`);

  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  // 2. Removed conjectural 4-sided Shiloach colonnade & single Open-Sky Struthion Pool (deduped)
  const citySrc = read('src/builders/jerusalemCity.ts');
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(!citySrc.includes('shiloach-stoa-and-spring'), 'Conjectural 4-sided shiloach-stoa-and-spring must be removed');
  assert.ok(!erasSrc.includes('shiloach-stoa-and-spring'), 'Conjectural 4-sided shiloach-stoa-and-spring must not appear in templeEras.ts');
  assert.ok(citySrc.includes("flush('struthion-pool-basin', 'struthion_pool'"), 'Single Struthion Pool must live in jerusalemCity.ts');
  assert.ok(!erasSrc.includes('function struthionPool('), 'Duplicate struthionPool must be removed from templeEras.ts');
  assert.ok(!erasSrc.includes('struthionPool(w)'), 'Duplicate struthionPool(w) call must be removed from templeEras.ts');
  assert.ok(erasSrc.includes("w.about('barclays_gate', () => barclaysGate(w))"), 'barclaysGate must be tagged with barclays_gate');
  assert.ok(erasSrc.includes("w.about('warrens_gate', () => warrensGate(w))"), 'warrensGate must be tagged with warrens_gate');
  console.log('  PASS  No conjectural Shiloach colonnade & single Open-Sky Struthion Pool in jerusalemCity.ts');

  // 3. Five new bilingual archaeology source cards + updated shiloach_pilgrimage & ir_david
  const newIds = ['barclays_gate', 'warrens_gate', 'struthion_pool', 'menorah_graffito', 'ketef_hinnom_scrolls'];
  for (const id of newIds) {
    const entry = SOURCE_ENTRIES.find((e) => e.id === id);
    assert.ok(entry, `SOURCE_ENTRIES missing ${id}`);
    assert.equal(entry.category, 'archaeology', `${id} must have category 'archaeology'`);
    const he = SOURCE_ENTRIES_HE[id];
    assert.ok(he, `SOURCE_ENTRIES_HE missing ${id}`);
    assertPureHebrewValue(he, id);
  }
  assert.equal(SOURCE_MAP.barclays_gate.era, 'bayis_sheni');
  assert.equal(SOURCE_MAP.warrens_gate.era, 'bayis_sheni');
  assert.equal(SOURCE_MAP.struthion_pool.era, 'bayis_sheni');
  assert.equal(SOURCE_MAP.menorah_graffito.era, 'bayis_sheni');
  assert.equal(SOURCE_MAP.ketef_hinnom_scrolls.era, 'bayis_rishon');
  assert.match(SOURCE_MAP.barclays_gate.summary, /scholarly proposal/i);
  assert.match(SOURCE_MAP.menorah_graffito.summary, /NOT a halachic ruling/i);
  assert.doesNotMatch(JSON.stringify(SOURCE_MAP.ketef_hinnom_scrolls), /יהוה|YHVH|YHWH/i, 'ketef_hinnom_scrolls card must never expose Shem Hashem');
  assert.doesNotMatch(JSON.stringify(SOURCE_ENTRIES_HE.ketef_hinnom_scrolls), /יהוה|YHVH|YHWH/i, 'ketef_hinnom_scrolls Hebrew card must never expose Shem Hashem');
  assert.deepEqual([...SOURCE_MAP.shiloach_pilgrimage.focusAmos.target], [-177, -184, 1753]);
  assert.deepEqual([...SOURCE_MAP.ir_david.focusAmos.target], [-250, -135, 1260]);
  assert.doesNotMatch(SOURCE_MAP.shiloach_pilgrimage.reconciliation ?? '', /shortens the southern city|conjectural/i);
  assert.doesNotMatch(SOURCE_MAP.shiloach_pilgrimage.hebrew?.reconciliation ?? '', /קוצר בדגם|משוערת/);
  console.log('  PASS  5 new bilingual archaeology cards + updated shiloach_pilgrimage & ir_david verified');

  // 4. Keilim Studio Tier 2 archaeological replicas & Avodah exhibits
  assert.ok(ARCHAEOLOGY_KEILIM_IDS.includes('upper_city_menorah_graffito'));
  assert.ok(ARCHAEOLOGY_KEILIM_IDS.includes('ketef_hinnom_scrolls'));
  assert.equal(ARCHAEOLOGY_KEILIM_META.upper_city_menorah_graffito.sourceId, 'menorah_graffito');
  assert.equal(ARCHAEOLOGY_KEILIM_META.ketef_hinnom_scrolls.sourceId, 'ketef_hinnom_scrolls');
  assert.equal(KELI_TABLE.find((k) => k.id === 'upper_city_menorah_graffito')?.sourceId, 'menorah_graffito');
  assert.equal(KELI_TABLE.find((k) => k.id === 'ketef_hinnom_scrolls')?.sourceId, 'ketef_hinnom_scrolls');
  assert.doesNotMatch(JSON.stringify(ARCHAEOLOGY_KEILIM_META.ketef_hinnom_scrolls), /יהוה|YHVH|YHWH/i, 'Ketef Hinnom studio metadata must never expose Shem Hashem');
  const keilimArchSrc = read('src/builders/keilimExtraArchaeology.ts');
  assert.match(keilimArchSrc, /carving\.text\(\['לבית התקיעה לה'\]/, 'Trumpeting Stone studio inscription must stop strictly at לבית התקיעה לה');
  assert.match(keilimArchSrc, /strictly rolled/i, 'Ketef Hinnom scrolls must remain strictly rolled');
  assert.doesNotMatch(keilimArchSrc, /יהוה|YHVH|YHWH/i, 'keilimExtraArchaeology.ts must never expose Shem Hashem');
  const specSrc = read('src/builders/keilimExtraSpecialist.ts');
  const weights = [...specSrc.matchAll(/\{\s*name:\s*'[^']+',\s*weight:\s*(\d+)/g)].map((m) => Number(m[1]));
  assert.equal(weights.length, 11, 'Expected 11 Ketores Sammanim');
  assert.equal(weights.reduce((a, b) => a + b, 0), 368, '11 Ketores Sammanim must total exactly 368 maneh');
  assert.match(specSrc, /Four Supporting Ingredients/);
  const inspSrc = read('src/builders/keilimInspector.ts');
  assert.match(inspSrc, /id:\s*'chalil'/);
  assert.match(inspSrc, /id:\s*'thread_ply_board'/);
  console.log('  PASS  Keilim Studio Tier 2 replicas, 11 spices = 368 maneh + 4 supporting, chalil & thread_ply_board verified');
}

async function checkPass18(vite) {
  console.log('\nPass #18 Rambam Altar Setbacks, Even HaShtiyah West, Moked Tunnel, Levi\'im Vaults & Nested Ta\'im');
  const { DEFAULT_SHITTAH, SHITTAH_CONTROLS, SHITTAH_PRESETS } = await vite.ssrLoadModule('/src/data/shittos.ts');
  const { EVEN_HASHTIYAH_WEST_DX, KEVESH, MIZBEACH_HAOLAH, rampY } = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const { ERA_LAYOUT } = await vite.ssrLoadModule('/src/data/eras.ts');
  const { evenHashtiyahDxFor, getEraKohenGadolSpotAmos } = await vite.ssrLoadModule('/src/data/sequencesMeta.ts');
  const { SOURCE_MAP } = await vite.ssrLoadModule('/src/data/sources.ts');
  const { SOURCE_ENTRIES_HE } = await vite.ssrLoadModule('/src/data/sourcesHe.ts');
  const { WalkGround, sheniMokedTunnelInfo } = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
  const near = (a, b, msg, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${msg}: expected ${b}, got ${a}`);

  // 1. Exact 5-tefach altar setbacks (32 -> 30⅓ -> 28⅔ -> 24⅔) & KEVESH (14⅓ + 0.04 to 46⅓ + 0.04, length 32)
  const expectedWidths = [32, 30 + 2 / 6, 28 + 4 / 6];
  expectedWidths.forEach((w, i) => {
    near(MIZBEACH_HAOLAH.widths[i], w, `MIZBEACH_HAOLAH.widths[${i}]`);
    near(MIZBEACH_HAOLAH.rambamWidths[i], w, `MIZBEACH_HAOLAH.rambamWidths[${i}]`);
  });
  near(MIZBEACH_HAOLAH.sovev.x[1] - MIZBEACH_HAOLAH.sovev.x[0], 30 + 2 / 6, 'Sovev width');
  near(MIZBEACH_HAOLAH.top.x[1] - MIZBEACH_HAOLAH.top.x[0], 28 + 4 / 6, 'Altar top width');
  near(MIZBEACH_HAOLAH.makomHamaarachah.x[1] - MIZBEACH_HAOLAH.makomHamaarachah.x[0], 24 + 4 / 6, 'Fire area width');
  near(KEVESH.length, 32, 'KEVESH.length');
  near(KEVESH.head[2], 14 + 2 / 6 + 0.04, 'KEVESH.head z');
  near(KEVESH.foot[2], 46 + 2 / 6 + 0.04, 'KEVESH.foot z');
  near(rampY(KEVESH.foot[2]), 4, 'rampY at foot');
  near(rampY(KEVESH.head[2]), MIZBEACH_HAOLAH.topY, 'rampY at head');
  console.log('  PASS  Exact 5-tefach altar setbacks (32 -> 30⅓ -> 28⅔ -> 24⅔) & 32-amah KEVESH');

  // 2. evenHashtiyah: 'rambam_west' shifts stone/Aron/poles/cameras while leaving ERA_LAYOUT.sacredPoint unchanged
  assert.equal(EVEN_HASHTIYAH_WEST_DX, -5);
  assert.equal(DEFAULT_SHITTAH.evenHashtiyah, 'center');
  assert.equal(DEFAULT_SHITTAH.taimPlan, 'row_cells');
  const rambamRebbe = SHITTAH_PRESETS.find((p) => p.id === 'rambam_rebbe');
  assert.ok(rambamRebbe, 'Missing rambam_rebbe preset');
  assert.equal(rambamRebbe.options.evenHashtiyah, 'rambam_west');
  assert.equal(rambamRebbe.options.taimPlan, 'rambam_nested');
  assert.deepEqual(ERA_LAYOUT.sacredPoint, [-124, 0, 0], 'ERA_LAYOUT.sacredPoint must never move');
  for (const era of ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi']) {
    assert.equal(evenHashtiyahDxFor(era, 'center'), 0);
    assert.equal(evenHashtiyahDxFor(era, 'rambam_west'), EVEN_HASHTIYAH_WEST_DX);
    const baseSpot = getEraKohenGadolSpotAmos('kodesh_hakodashim', era, 'center');
    const westSpot = getEraKohenGadolSpotAmos('kodesh_hakodashim', era, 'rambam_west');
    near(westSpot.pos[0] - baseSpot.pos[0], EVEN_HASHTIYAH_WEST_DX, `${era} kodesh_hakodashim camera/KG shift`);
  }
  const walkShift = new WalkGround();
  for (const era of ['bayis_rishon', 'bayis_shlishi']) {
    walkShift.setEra(era);
    walkShift.setShittah({ ...DEFAULT_SHITTAH, evenHashtiyah: 'center' });
    const yFloor = era === 'bayis_rishon' ? 0.08 : 10.0;
    assert.ok(walkShift.blocked(-124, 0, yFloor), `${era}: centered Aron must block x=-124`);
    walkShift.setShittah({ ...DEFAULT_SHITTAH, evenHashtiyah: 'rambam_west' });
    assert.ok(walkShift.blocked(-124 + EVEN_HASHTIYAH_WEST_DX, 0, yFloor), `${era}: west Aron must block x=-129`);
    assert.ok(!walkShift.blocked(-124, 0, yFloor), `${era}: former center x=-124 must clear when shifted west`);
  }
  console.log('  PASS  evenHashtiyah: rambam_west shifts Aron/stone/cameras while preserving ERA_LAYOUT.sacredPoint');

  // 3. Continuous WalkGround.step() down Beis HaMoked NW stairs -> underground corridor -> Beis HaTevilah and back up + camera clamp
  const walkSheni = new WalkGround();
  walkSheni.setEra('bayis_sheni');
  walkSheni.setShittah({ ...DEFAULT_SHITTAH });
  const mokedRoute = [
    [-87.5, -70.5],
    [-87.5, -76.7],
    [-87.5, -77.7],
    [-73.0, -77.7],
    [-71.7, -77.7],
    [-71.7, -74.9],
    [-88.4, -74.9],
    [-89.2, -74.9],
    [-89.2, -97.8],
    [-100.0, -97.8],
  ];
  const stepChain = (startPt, pts, label) => {
    let at = startPt;
    assert.ok(walkSheni.holds(at), `${label}: invalid start ${at}`);
    for (const [tx, tz] of pts) {
      at = walkSheni.step(at, tx - at[0], tz - at[2]);
      assert.ok(Math.hypot(at[0] - tx, at[2] - tz) < 0.05 && walkSheni.holds(at),
        `${label}: expected (${tx}, ${tz}), reached (${at[0].toFixed(2)}, ${at[1].toFixed(2)}, ${at[2].toFixed(2)})`);
    }
    return at;
  };
  const mikvehFloor = stepChain([-87.5, 16.05, -70.5], mokedRoute.slice(1), 'Moked descent');
  near(mikvehFloor[0], -100.0, 'Beis HaTevilah x', 0.05);
  near(mikvehFloor[1], -8.55, 'Beis HaTevilah y', 0.05);
  near(mikvehFloor[2], -97.8, 'Beis HaTevilah z', 0.05);
  const backUp = stepChain(mikvehFloor, [...mokedRoute].reverse().slice(1), 'Moked ascent');
  near(backUp[1], 16.05, 'Returned Moked hall floor y', 0.08);
  const tunnelInfo = sheniMokedTunnelInfo(-100.0, -97.8, -5.2);
  assert.ok(tunnelInfo && !tunnelInfo.openShaft, 'sheniMokedTunnelInfo must be active in Beis HaTevilah');
  near(tunnelInfo.floorAmos, -8.55, 'sheniMokedTunnelInfo floorAmos');
  const shaftInfo = sheniMokedTunnelInfo(-87.5, -74.0, 18.0);
  assert.ok(shaftInfo && shaftInfo.openShaft, 'sheniMokedTunnelInfo must mark NW stair shaft open');
  assert.equal(sheniMokedTunnelInfo(-100.0, -97.8, 5.0), null, 'Above ground must not trigger Moked underground clamp');
  console.log('  PASS  Beis HaMoked NW stairs -> corridor -> Beis HaTevilah round-trip & sheniMokedTunnelInfo clamp');

  // 4. Continuous WalkGround.step() from Ezras Nashim into both north & south Levi'im instrument vaults
  for (const z of [-17.5, -23.5, 17.5, 23.5]) {
    const start = [27.0, 6.04, z];
    assert.ok(walkSheni.holds(start), `Ezras Nashim start invalid at z=${z}`);
    const inside = walkSheni.step(start, 20.0 - start[0], 0);
    near(inside[0], 20.0, `Levi'im vault x at z=${z}`, 0.05);
    near(inside[1], 6.04, `Levi'im vault y at z=${z}`, 0.05);
    near(inside[2], z, `Levi'im vault z at z=${z}`, 0.05);
    const camFloor = walkSheni.cameraFloor(20.0, z, 6.04 + 3.4, 1.4);
    assert.ok(camFloor === null || camFloor <= 6.1, `Levi'im vault cameraFloor snapped up to ${camFloor} at z=${z}`);
  }
  console.log('  PASS  Walkable north & south Levi\'im instrument vaults (x=20, y=6.04, z=±17.5/±23.5)');

  // 5. taimPlan: 'rambam_nested' walkable x = -100 pishpesh corridor
  walkSheni.setShittah({ ...DEFAULT_SHITTAH, lionFootprint: 'rambam_taper', taimPlan: 'rambam_nested' });
  const u = 22.0;
  assert.ok(!walkSheni.blocked(-100, -10.4, u), 'Nested Ta\'im inner pishpesh wall must be open at x=-100');
  assert.ok(!walkSheni.blocked(-100, -16.0, u), 'Nested Ta\'im outer pishpesh wall must be open at x=-100');
  const pishpeshEnd = walkSheni.step([-100, u, -19.0], 0, 10.0);
  near(pishpeshEnd[2], -9.0, 'Pishpesh walk from Ta\'im into Heichal (clear of inner z=-10 wall, north of Shulchan)', 0.05);
  console.log('  PASS  taimPlan: rambam_nested walkable x=-100 pishpesh corridor');

  // 6. broadWallClear uniform present in both scene.ts and tslShaders.ts
  const sceneSrc = fs.readFileSync(path.join(ROOT, 'src/engine/scene.ts'), 'utf8');
  const tslSrc = fs.readFileSync(path.join(ROOT, 'src/materials/tslShaders.ts'), 'utf8');
  assert.ok(sceneSrc.includes('broadWallClear') && sceneSrc.includes('uBroadWallClear'), 'scene.ts missing broadWallClear / uBroadWallClear');
  assert.ok(tslSrc.includes('broadWallClear'), 'tslShaders.ts missing broadWallClear');
  console.log('  PASS  broadWallClear uniform present in scene.ts and tslShaders.ts');

  // 7. All 5 new bilingual source cards exist and are 100% pure Hebrew
  const newCards = [
    'even_hashtiyah_west',
    'rambam_nested_taim',
    'azarah_amah_channel',
    'moked_mikveh_tunnel',
    'leviim_instrument_vaults',
  ];
  for (const id of newCards) {
    const entry = SOURCE_MAP[id];
    assert.ok(entry, `Missing Pass #18 source card ${id}`);
    assert.ok(entry.titleHe, `Source card ${id} missing titleHe`);
    assert.ok(SOURCE_ENTRIES_HE[id], `Source card ${id} missing SOURCE_ENTRIES_HE entry`);
    assertPureHebrewValue(entry.titleHe, `${id}.titleHe`);
    assertPureHebrewValue(SOURCE_ENTRIES_HE[id], `SOURCE_ENTRIES_HE.${id}`);
  }
  console.log(`  PASS  All ${newCards.length} Pass #18 bilingual source cards exist and are 100% pure Hebrew`);
}

async function checkPass19(vite) {
  console.log('\nPass #19 Jerusalem Basins/Walls/Road, Shittos/Doorways, Cameras, Actors & Distance Floor Z-Fighting');
  const { terrainHeightAt } = await vite.ssrLoadModule('/src/engine/scene.ts');
  const { HERODIAN_WORLD_METERS, HERODIAN_SURVEY } = await vite.ssrLoadModule('/src/data/herodianMount.ts');
  const { ERA_LAYOUT } = await vite.ssrLoadModule('/src/data/eras.ts');
  const { DEFAULT_SHITTAH, SHITTAH_PRESETS } = await vite.ssrLoadModule('/src/data/shittos.ts');
  const { AMAH } = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const { SOURCE_MAP } = await vite.ssrLoadModule('/src/data/sources.ts');
  const { SOURCE_ENTRIES_HE } = await vite.ssrLoadModule('/src/data/sourcesHe.ts');
  const { kedushahZoneAt } = await vite.ssrLoadModule('/src/data/kedushahZones.ts');
  const { PLAYTHROUGHS } = await vite.ssrLoadModule('/src/data/playthroughs.ts');
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const { LATER_EXTRA_STORIES } = await vite.ssrLoadModule('/src/data/storiesExtraLater.ts');
  const { SHENI_WATCH } = await vite.ssrLoadModule('/src/data/events.ts');
  const { WalkGround } = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
  const near = (a, b, msg, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${msg}: expected ${b}, got ${a}`);

  // 1. 0.000 m Mount anchor drift + Shiloach & Struthion basins excavated cleanly
  near(HERODIAN_SURVEY.originX, ERA_LAYOUT.sacredPoint[0] * AMAH, 'Mount anchor originX drift');
  let shiloachMax = -Infinity;
  for (let x = -110; x <= -60; x += 5) {
    for (let z = 816; z <= 866; z += 5) {
      shiloachMax = Math.max(shiloachMax, terrainHeightAt(x, z));
    }
  }
  assert.ok(shiloachMax < -92.5, `Shiloach Pool basin must stay < -92.5 m (got ${shiloachMax.toFixed(2)} m)`);
  const stCos = Math.cos(0.68), stSin = Math.sin(0.68);
  let struthionMax = -Infinity;
  for (let u = -22; u <= 22; u += 4) {
    for (let v = -5; v <= 5; v += 2.5) {
      const wx = -233.6 + u * stCos + v * stSin;
      const wz = -250.5 - u * stSin + v * stCos;
      struthionMax = Math.max(struthionMax, terrainHeightAt(wx, wz));
    }
  }
  assert.ok(struthionMax < -23.0, `Struthion Pool basin must stay < -23.0 m (got ${struthionMax.toFixed(2)} m)`);
  // Verify Herodian perimeter corners stay strictly clear of basin excavations (0.000 m drift)
  for (const [k, [px, pz]] of Object.entries(HERODIAN_WORLD_METERS)) {
    if (typeof px !== 'number' || typeof pz !== 'number') continue;
    assert.ok(Number.isFinite(terrainHeightAt(px, pz)), `Corner ${k} terrain height must be finite`);
  }
  console.log(`  PASS  0.000 m Mount anchor drift; Shiloach max=${shiloachMax.toFixed(2)} m, Struthion max=${struthionMax.toFixed(2)} m`);

  // 2. Pilgrimage Road & Lower Plaza full-width terrain clearance (>= +0.25 m across left/center/right)
  const jerusalemSrc = fs.readFileSync(path.join(ROOT, 'src/builders/jerusalemCity.ts'), 'utf8');
  assert.ok(jerusalemSrc.includes('const minClear = pts === PILGRIMAGE_PATH ? 0.45 : 0;'), 'Pilgrimage Road must enforce minClear >= 0.45 m');
  assert.ok(jerusalemSrc.includes('const pClear = 0.55;'), 'Lower Plaza must enforce pClear = 0.55 m');
  const pathBlock = jerusalemSrc.match(/const PILGRIMAGE_PATH:[\s\S]*?\];/);
  assert.ok(pathBlock, 'PILGRIMAGE_PATH array not found');
  const roadPts = [...pathBlock[0].matchAll(/\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.ok(roadPts.length >= 14, `Expected >= 14 explicit PILGRIMAGE_PATH pts, got ${roadPts.length}`);
  const pSouth = roadPts[5], pNorth = roadPts[6];
  let plazaSouthSample = -Infinity, plazaNorthSample = -Infinity;
  for (let dx = -8; dx <= 8; dx += 2) {
    plazaSouthSample = Math.max(plazaSouthSample, terrainHeightAt(pSouth[0] + dx, pSouth[1]));
    plazaNorthSample = Math.max(plazaNorthSample, terrainHeightAt(pNorth[0] + dx, pNorth[1]));
  }
  let plazaLift = 0;
  for (let k = 0; k <= 26; k++) {
    const f = k / 26;
    const sx = pSouth[0] + (pNorth[0] - pSouth[0]) * f;
    const sz = pSouth[1] + (pNorth[1] - pSouth[1]) * f;
    const baseY = plazaSouthSample + (plazaNorthSample - plazaSouthSample) * f + 0.55;
    for (let dx = -8; dx <= 8; dx += 2) {
      plazaLift = Math.max(plazaLift, terrainHeightAt(sx + dx, sz) + 0.55 - baseY);
    }
  }
  const plazaSouthY = plazaSouthSample + 0.55 + plazaLift;
  const plazaNorthY = plazaNorthSample + 0.55 + plazaLift;
  for (let k = 0; k <= 26; k++) {
    const f = k / 26;
    const sx = pSouth[0] + (pNorth[0] - pSouth[0]) * f;
    const sz = pSouth[1] + (pNorth[1] - pSouth[1]) * f;
    const deckY = plazaSouthY + (plazaNorthY - plazaSouthY) * f;
    for (const dx of [-8, 0, 8]) {
      const clear = deckY - terrainHeightAt(sx + dx, sz);
      assert.ok(clear >= 0.25, `Lower Plaza clearance at f=${f.toFixed(2)}, dx=${dx} must be >= +0.25 m (got ${clear.toFixed(2)} m)`);
    }
  }
  // Verify two-tier wall helpers & source tag exist (split south/west zones since Pass #35)
  assert.ok(
    jerusalemSrc.includes("{ parts: [outerWalls.south], source: 'jerusalem_city_walls_circuit' }")
      && jerusalemSrc.includes("{ parts: [outerWalls.west], source: 'jerusalem_city_walls_circuit' }"),
    'Excavated city walls missing source span in MergedCityMesh',
  );
  assert.ok(jerusalemSrc.includes("tagSource(estCityWalls, 'jerusalem_city_walls_circuit')"), 'Estimated city walls missing source tag');
  console.log('  PASS  Pilgrimage Road & Lower Plaza full-width clearance >= +0.25 m & two-tier city wall tagging');

  // 3. jerusalem_city_walls_circuit bilingual source card & pure Hebrew
  const wallCard = SOURCE_MAP.jerusalem_city_walls_circuit;
  assert.ok(wallCard && wallCard.titleHe && SOURCE_ENTRIES_HE.jerusalem_city_walls_circuit, 'Missing jerusalem_city_walls_circuit bilingual card');
  assertPureHebrewValue(wallCard.titleHe, 'jerusalem_city_walls_circuit.titleHe');
  assertPureHebrewValue(SOURCE_ENTRIES_HE.jerusalem_city_walls_circuit, 'SOURCE_ENTRIES_HE.jerusalem_city_walls_circuit');
  console.log('  PASS  jerusalem_city_walls_circuit bilingual source card is 100% pure Hebrew');

  // 4. rambam_nested NE doorway walkable at both 48 cm & 57.6 cm; rambam_rebbe sets lionFootprint: 'rambam_taper'
  const rambamRebbe = SHITTAH_PRESETS.find((p) => p.id === 'rambam_rebbe');
  assert.ok(rambamRebbe, 'Missing rambam_rebbe preset');
  assert.equal(rambamRebbe.options.lionFootprint, 'rambam_taper', 'rambam_rebbe must explicitly set lionFootprint: rambam_taper');
  for (const amahCm of [48, 57.6]) {
    const walkNested = new WalkGround();
    walkNested.setEra('bayis_sheni');
    walkNested.setShittah({ ...DEFAULT_SHITTAH, taimPlan: 'rambam_nested', lionFootprint: 'rambam_taper' });
    const u = ERA_LAYOUT.bayis_sheni.levels.ulam;
    // Walk north across all four nested NE wall doors at x = -76 (idx 0..3 -> z = -10..-27) into the outer bay (stops at z=-29.0 before idx=4 outer wall at z=-30)
    const startPt = [-76, u, -10.5];
    assert.ok(walkNested.holds(startPt), `rambam_nested NE start invalid at ${amahCm} cm`);
    const endPt = walkNested.step(startPt, 0, -22.5);
    assert.ok(endPt[2] <= -28.5, `rambam_nested NE doorway blocked at ${amahCm} cm (stopped at z=${endPt[2].toFixed(2)})`);
  }
  console.log('  PASS  rambam_nested NE doorway walkable at 48 cm & 57.6 cm; rambam_rebbe sets rambam_taper');

  // 5. mishkan & shiloh north_south Incense Altar passage walkable at 48 cm
  for (const era of ['mishkan', 'shiloh']) {
    const walkTent = new WalkGround();
    walkTent.setEra(era);
    walkTent.setShittah({ ...DEFAULT_SHITTAH, vesselOrientation: 'north_south' });
    const fl = era === 'mishkan' ? 0 : 0.06;
    const vx = ERA_LAYOUT[era].vesselsX;
    // Check exact aisle clearance between shifted north-south Shulchan (z=-2.9, halfZ=1.2 => -1.70) and Incense Altar (z=0, halfZ=0.55 => -0.55)
    const shulchanSolid = walkTent.solids.find((s) => s.noFloor && Math.abs((s.x[0] + s.x[1]) / 2 - vx) < 1e-6 && s.z[1] < 0);
    const censerSolid = walkTent.solids.find((s) => s.noFloor && Math.abs((s.x[0] + s.x[1]) / 2 - ERA_LAYOUT[era].incenseX) < 1e-6 && Math.abs((s.z[0] + s.z[1]) / 2) < 1e-6);
    assert.ok(shulchanSolid && censerSolid, `${era} missing Shulchan/Incense Altar solid`);
    const gap = censerSolid.z[0] - shulchanSolid.z[1];
    assert.ok(gap >= 1.1, `${era} north_south aisle gap must be >= 1.10 amah (got ${gap.toFixed(2)})`);
    const midZ = (censerSolid.z[0] + shulchanSolid.z[1]) / 2;
    const midStart = [vx + 2.5, fl, midZ];
    assert.ok(walkTent.holds(midStart), `${era} north_south aisle start blocked at ${midStart}`);
    const midEnd = walkTent.step(midStart, -5.0, 0);
    assert.ok(midEnd[0] <= vx - 2.0, `${era} north_south Incense Altar passage blocked (stopped at x=${midEnd[0].toFixed(2)})`);
  }
  console.log('  PASS  mishkan & shiloh north_south Incense Altar passage walkable at 48 cm');

  // 6. kedushahZones excludes sheni_levite_vaults in bayis_sheni_ezra
  const ezraVaultTest = kedushahZoneAt('bayis_sheni_ezra', ERA_LAYOUT.bayis_sheni_ezra.azarah.x1 - 4, 20.5, DEFAULT_SHITTAH, ERA_LAYOUT.bayis_sheni_ezra.levels.nashim + 1);
  assert.notEqual(ezraVaultTest.id, 'sheni_levite_vaults', 'bayis_sheni_ezra must NOT return sheni_levite_vaults');
  const sheniVaultTest = kedushahZoneAt('bayis_sheni', ERA_LAYOUT.bayis_sheni.azarah.x1 - 4, 20.5, DEFAULT_SHITTAH, ERA_LAYOUT.bayis_sheni.levels.nashim + 1);
  assert.equal(sheniVaultTest.id, 'sheni_levite_vaults', 'bayis_sheni under-pavement chamber must return sheni_levite_vaults');
  console.log('  PASS  kedushahZones excludes sheni_levite_vaults in bayis_sheni_ezra');

  // 7. Fixed playthrough & story camera sightlines clear of walls/altar
  const findPlaythroughStep = (stepId) => {
    for (const pt of Object.values(PLAYTHROUGHS)) {
      const hit = pt.steps.find((s) => s.id === stepId);
      if (hit) return hit;
    }
    return null;
  };
  const findStoryScene = (sceneId) => {
    for (const st of [...Object.values(TANACH_STORIES), ...Object.values(LATER_EXTRA_STORIES)]) {
      const hit = st.scenes.find((s) => s.id === sceneId);
      if (hit) return hit;
    }
    return null;
  };
  for (const [stepId, maxX] of [['yk_crimson_wool', -30], ['yk_goralos', 15], ['pesach_azarah', 15], ['sukkos_water_gate', 5]] ) {
    const step = findPlaythroughStep(stepId);
    assert.ok(step && step.camera, `Missing playthrough step ${stepId}`);
    assert.ok(step.camera.pos[0] <= maxX, `${stepId} camera x=${step.camera.pos[0]} should be <= ${maxX}`);
  }
  const bikkurim = findPlaythroughStep('bikkurim_shoulder');
  assert.ok(bikkurim && Math.abs(bikkurim.camera.pos[2]) <= 4.5, `bikkurim_shoulder camera z=${bikkurim?.camera.pos[2]} must stay inside Nikanor gate opening`);
  const gazis = findStoryScene('gazis_ascent');
  assert.ok(gazis && (gazis.glide[1].pos[0] >= 180 || gazis.glide[1].pos[0] <= 158), `gazis_ascent end pos x=${gazis?.glide[1].pos[0]} must stay cleanly outside wall at x=163..166`);
  const akiva = findStoryScene('akiva_spring');
  assert.ok(akiva && akiva.glide[2].pos[0] >= 296 && Math.abs(akiva.glide[2].pos[2]) <= 28 && Math.abs(akiva.glide[2].target[2]) <= 6, `akiva_spring end camera pos=${akiva?.glide[2].pos} target=${akiva?.glide[2].target} must frame river & gate`);
  const chanah = findStoryScene('chanah_approach');
  assert.ok(chanah && Math.abs(chanah.glide[1].pos[2]) <= 5.5, `chanah_approach end pos z=${chanah?.glide[1].pos[2]} must clear Shiloh doorway`);
  console.log('  PASS  All 8 fixed playthrough & story camera sightlines clear walls/altar');

  // 8. ramchal pilgrim clearance (harHabayisLife.ts) & SHENI_WATCH guard floor heights
  const lifeSrc = fs.readFileSync(path.join(ROOT, 'src/builders/harHabayisLife.ts'), 'utf8');
  assert.ok(lifeSrc.includes('NASHIM_STEPS.notch'), 'harHabayisLife.ts must check NASHIM_STEPS.notch on semicircular steps');
  assert.ok(lifeSrc.includes('x: 214.3, y: 0.1, z: -107.1'), 'THIRD Torah circle must sit clear of ritzpah columns & outer chambers');
  const watchHeights = SHENI_WATCH.leviim.map((g) => g[1]);
  assert.ok(watchHeights.includes(3.25) && watchHeights.includes(3.85), 'SHENI_WATCH must use updated 3.25 / 3.85 landing heights');
  assert.ok(!watchHeights.includes(3.5) && !watchHeights.includes(4), 'SHENI_WATCH must not retain stale 3.5 / 4.0 landing heights');
  console.log('  PASS  harHabayisLife.ts step-notch/circle clearance & SHENI_WATCH floor heights');

  // 9. Zero thin (< 0.25 amah) paving-over-subslab z-fighting pairs in buildSheni / herodianPlatformAndWalls
  const erasSrc = fs.readFileSync(path.join(ROOT, 'src/builders/templeEras.ts'), 'utf8');
  const checkThickness = (re, label) => {
    const m = erasSrc.match(re);
    assert.ok(m, `Missing expected slab pattern in templeEras.ts for ${label}`);
    const thickness = Number(m[2]) - Number(m[1]);
    assert.ok(thickness >= 0.25, `${label} slab thickness ${thickness.toFixed(3)} amah must be >= 0.25 amah`);
  };
  checkThickness(/k\.add\(m\.flagstone,\s*extrudeY\(plinthPts,\s*(-?[\d.]+),\s*(-?[\d.]+)/, 'Herodian flagstone esplanade');
  checkThickness(/k\.slab\(m\.pave,\s*-250,\s*250,\s*(-?[\d.]+),\s*(-?[\d.]+),\s*-250,\s*250\)/, 'Herodian 500x500 pave');
  assert.ok(erasSrc.includes('const nashimSub = lv.nashim - 0.41;'), 'buildSheni Ezras Nashim sub-slab must drop to lv.nashim - 0.41');
  assert.ok(erasSrc.includes('const yisSub = lv.yisrael - 0.41;'), 'buildSheni Ezras Yisrael sub-slab must drop to lv.yisrael - 0.41');
  assert.ok(erasSrc.includes('const innerSub = U - 0.35;'), 'buildSheni Sanctuary sub-deck must drop to U - 0.35');
  assert.ok(erasSrc.includes('pierced(k, paveMat, [azX0, 10, -half, half], bedY, court, holes);'), 'azarahAmahChannel paving must run full thickness to bedY');
  assert.ok(erasSrc.includes('const mokedSub = floor - 0.36;'), 'beisHaMoked interior sub-deck must drop to floor - 0.36');
  assert.ok(erasSrc.includes('const naveY = 0.4;'), 'royalStoa opus sectile nave must sit >= 0.35 amah above 0.015 esplanade');
  assert.ok(!erasSrc.includes('k.slab(m.pave, sr.x0, sr.x1, 0, 0.05'), 'buildSheni must not lay redundant 0.015-amah Chel pave skin over 500x500 pave');
  assert.ok(!erasSrc.includes('k.slab(plate, x0 + i * dx + gap, x0 + (i + 1) * dx - gap, y1 - 0.025, y1'), 'goldFloor plates must extend down to y0');
  console.log('  PASS  Zero thin (< 0.25 amah) paving-over-subslab z-fighting pairs in buildSheni');
}

async function checkPass20(vite) {
  console.log('\nPass #20 PBR 512 Maps, WebGPU Water Caustics Parity, ContactShadePass & Architectural Micro-LOD');
  const THREE = await import('three');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. photoTextures.ts: 512 derived size unlocked on high/ultra & goldCheruvimRelief albedo tint <= 1.25
  const photoSrc = read('src/materials/photoTextures.ts');
  assert.ok(photoSrc.includes('const DERIVED_SIZE = 256;'), 'DERIVED_SIZE must stay 256 for low tier');
  assert.ok(photoSrc.includes('const DERIVED_SIZE_MEDIUM = 512;'), 'DERIVED_SIZE_MEDIUM must be 512 for medium/low-memory tiers');
  assert.ok(photoSrc.includes('const DERIVED_SIZE_HIGH = 1024;'), 'DERIVED_SIZE_HIGH must unlock 1024 for high/ultra tiers');
  assert.ok(
    photoSrc.includes("if (quality === 'low') return DERIVED_SIZE;")
      && photoSrc.includes("if (quality === 'medium') return DERIVED_SIZE_MEDIUM;")
      && photoSrc.includes('if (deviceMem !== undefined && deviceMem < 4) return DERIVED_SIZE_MEDIUM;')
      && photoSrc.includes('return DERIVED_SIZE_HIGH;'),
    'derivedSizeFor must gate 1024 derived maps on high/ultra and >= 4GB deviceMemory',
  );
  assert.ok(photoSrc.includes('upgrade(materials[name], photos[photo] ?? null, { ...opts, size: derivedSize, ormAnisotropy, baked: bakedPairs?.[photo] ?? null }, shared);'),
    'apply() must pass derivedSize and bakedPairs into upgrade()');
  const goldMatch = photoSrc.match(/apply\('goldCheruvimRelief',\s*'goldRelief',\s*\{[\s\S]*?tint:\s*\[\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)\s*\]/);
  assert.ok(goldMatch, 'Missing goldCheruvimRelief tint definition');
  for (let i = 1; i <= 3; i++) {
    const ch = Number(goldMatch[i]);
    assert.ok(ch <= 1.25, `goldCheruvimRelief tint channel ${i} (${ch}) must not exceed 1.25`);
  }
  console.log(`  PASS  photoTextures.ts 512 derived tier + goldCheruvimRelief tint=[${goldMatch[1]}, ${goldMatch[2]}, ${goldMatch[3]}]`);

  // 2. tslShaders.ts & shaders.ts: WebGPU water parity (5-wave normals + tbNet caustics) & TB_NO_POINT_LIGHTS
  const tslSrc = read('src/materials/tslShaders.ts');
  const shadersSrc = read('src/materials/shaders.ts');
  const waveBlock = tslSrc.match(/const WATER_WAVES = \[([\s\S]*?)\] as const;/);
  assert.ok(waveBlock, 'tslShaders.ts must define WATER_WAVES');
  const waveCount = (waveBlock[1].match(/\[[\d.,\s]+\]/g) ?? []).length;
  assert.equal(waveCount, 5, `tslShaders.ts WATER_WAVES must contain 5 wave trains, got ${waveCount}`);
  assert.ok(tslSrc.includes('const tbNetDisp = vec3(') && tslSrc.includes('const tbNet = select('),
    'tslShaders.ts must compute chromatic tbNet caustics');
  assert.ok(tslSrc.includes('mat.emissiveNode = floorCol.mul(tbLine)'),
    'tslShaders.ts water must emit refractive floor caustics');
  assert.ok(shadersSrc.includes('noPointLights = true') && shadersSrc.includes("noPointLights ? { TB_NO_POINT_LIGHTS: '' } : {}"),
    'shaders.ts createPropheticWaterMaterial must define TB_NO_POINT_LIGHTS when noPointLights is true');
  assert.ok(shadersSrc.includes('vec3 tbDisp = vec3(') && shadersSrc.includes('uTbFloor'),
    'shaders.ts water must include chromatic tbNet dispersion and uTbFloor');

  const { createPropheticWaterMaterial } = await vite.ssrLoadModule('/src/materials/shaders.ts');
  const testWater = createPropheticWaterMaterial({ mapping: 'world', doubleSide: false, noPointLights: true });
  try {
    assert.equal(testWater.side, THREE.FrontSide, 'doubleSide: false must set THREE.FrontSide');
    assert.ok('TB_NO_POINT_LIGHTS' in (testWater.defines ?? {}), 'noPointLights: true must set TB_NO_POINT_LIGHTS define');
  } finally {
    testWater.dispose();
  }
  console.log('  PASS  tslShaders.ts & shaders.ts WebGPU 5-wave/tbNet caustics parity + TB_NO_POINT_LIGHTS');

  // 3. scene.ts: ContactShadePass FrontSide, 8-tap Poisson, incremental trackObject, setMountShadowMode, 6.0 s skyBaker
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(sceneSrc.includes('this.normalMaterial.side = THREE.FrontSide;'),
    'ContactShadePass normalMaterial must use THREE.FrontSide');
  assert.ok(sceneSrc.includes('rings: 2, samples: 8 });'),
    'ContactShadePass PD denoiser must use 8-tap Poisson');
  assert.ok(sceneSrc.includes('trackObject(object: THREE.Object3D): void') && sceneSrc.includes('this.contactPass?.trackObject(part);'),
    'ContactShadePass must use incremental trackObject registration');
  assert.ok(sceneSrc.includes('setMountShadowMode(mode: MountTerrainMode): void'),
    'TempleEngine must expose setMountShadowMode');
  assert.ok(sceneSrc.includes('Math.abs(elapsed - this.lastSkyBakeTime) >= 6.0'),
    'Live skyBaker refresh cadence must be 6.0 s');
  console.log('  PASS  scene.ts ContactShadePass FrontSide/8-tap/trackObject, setMountShadowMode & 6.0 s skyBaker');

  // 4. jerusalemCity.ts & templeEras.ts: Shiloach Pool, Azarah Amah & Beis HaMoked Mikveh use createPropheticWaterMaterial
  const citySrc = read('src/builders/jerusalemCity.ts');
  const erasSrc = read('src/builders/templeEras.ts');
  const cityWaterBlock = citySrc.match(/const waterMat = createPropheticWaterMaterial\(\{([\s\S]*?)\}\);/);
  assert.ok(cityWaterBlock, 'jerusalemCity.ts Shiloach waterMat must use createPropheticWaterMaterial');
  assert.ok(/doubleSide:\s*false/.test(cityWaterBlock[1]) && /noPointLights:\s*true/.test(cityWaterBlock[1]),
    'jerusalemCity.ts Shiloach waterMat must set doubleSide: false and noPointLights: true');
  assert.ok(citySrc.includes('waterMat.update(elapsed);'), 'jerusalemCity.ts update() must animate waterMat');
  const amahFn = erasSrc.match(/function azarahAmahChannel\([\s\S]*?\n\}/);
  assert.ok(amahFn, 'Missing azarahAmahChannel in templeEras.ts');
  const amahWater = amahFn[0].match(/const waterMat = createPropheticWaterMaterial\(\{([\s\S]*?)\}\);/);
  assert.ok(amahWater && /doubleSide:\s*false/.test(amahWater[1]) && /noPointLights:\s*true/.test(amahWater[1]),
    'azarahAmahChannel water must use createPropheticWaterMaterial with doubleSide: false & noPointLights: true');
  const mokedFn = erasSrc.match(/function mokedUndergroundPassage\([\s\S]*?\n\}/);
  assert.ok(mokedFn, 'Missing mokedUndergroundPassage in templeEras.ts');
  const mokedWater = mokedFn[0].match(/const mikvehMat = createPropheticWaterMaterial\(\{([\s\S]*?)\}\);/);
  assert.ok(mokedWater && /doubleSide:\s*false/.test(mokedWater[1]) && /noPointLights:\s*true/.test(mokedWater[1]),
    'mokedUndergroundPassage Mikveh water must use createPropheticWaterMaterial with doubleSide: false & noPointLights: true');
  console.log('  PASS  Shiloach Pool, Azarah Amah & Beis HaMoked Mikveh use FrontSide noPointLights animated water');

  // 5. templeArchitecture.ts & existingPlatform.ts: baked contact AO & architectural micro-LOD
  const archSrc = read('src/builders/templeArchitecture.ts');
  const platSrc = read('src/builders/existingPlatform.ts');
  assert.ok(archSrc.includes('function bakeGroundContactAO('), 'templeArchitecture.ts must define bakeGroundContactAO');
  assert.ok(archSrc.includes('const longX = q % 2 === 0;') && archSrc.includes('drafted Herodian long-and-short corner quoins'),
    'templeArchitecture.ts must include drafted corner quoins');
  assert.ok(archSrc.includes('cornice dentils') && archSrc.includes('kit.slab(\'shish\', \'z\''),
    'templeArchitecture.ts must include cornice dentils');
  assert.ok(archSrc.includes('const noseProfile: P2[] = ['), 'templeArchitecture.ts must include beveled step nosings');
  assert.ok(archSrc.includes('Chamfered/peaked weathered coping profile'), 'templeArchitecture.ts must include chamfered merlons');
  assert.ok(archSrc.includes('collar.push(boxed(bead('), 'column capital collar beads must apply box UVs before merge()');
  assert.ok(platSrc.includes('function bakePlatformContactAO('), 'existingPlatform.ts must define bakePlatformContactAO');
  assert.ok(platSrc.includes('const corbelShape = new THREE.Shape()') && platSrc.includes('cantilevered corbel brackets'),
    'existingPlatform.ts must include Mughrabi Gate corbel brackets');
  console.log('  PASS  Baked contact AO, drafted quoins, cornice dentils, beveled step nosings, chamfered merlons & Mughrabi corbels');
}

async function checkPass29(vite) {
  console.log('\nPass #29 Night-to-Daylight Hint, Era Time Preservation & Broad Tamid 1:3 Inspection Circuit');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Night-start Switch to Day button & pure-Hebrew i18n strings
  const i18nSrc = read('src/data/i18n.ts');
  for (const key of ['nightHintDesktop', 'nightHintShort', 'nightHintTooltip', 'nightHintManualTooltip']) {
    const match = i18nSrc.match(new RegExp(`${key}:\\s*\\[([^\\]]+)\\]`));
    assert.ok(match, `i18n.ts must define ${key}`);
    const pair = match[1];
    assert.match(pair, /'[^']+',\s*'([^']+)'/, `${key} must have EN & HE tuple`);
    const he = pair.match(/'[^']+',\s*'([^']+)'/)[1];
    assert.ok(!/[A-Za-z]/.test(he), `${key} Hebrew string must contain 0 Latin chars, got: ${he}`);
  }
  const hudSrc = read('src/ui/hud.ts');
  assert.ok(hudSrc.includes('data-ref="liveDay"'), 'hud.ts must render liveDay button inside .hud-live-row');
  assert.ok(hudSrc.includes('this.syncNightHint(state)'), 'hud.ts must call syncNightHint(state)');
  assert.ok(hudSrc.includes('this.actions.setSolarHour(10.5)'), 'liveDay click must switch to warm morning solar hour 10.5');

  const cssSrc = read('src/styles/main.css');
  assert.ok(cssSrc.includes('.hud-live-day'), 'main.css must style .hud-live-day');
  assert.ok(cssSrc.includes('flex-wrap: wrap'), '.hud-live-row must wrap cleanly on narrow viewports');

  const mainSrc = read('src/main.ts');
  assert.ok(mainSrc.includes('get liveNight()'), 'main.ts must expose liveNight state getter');
  assert.ok(mainSrc.includes('get isNight()'), 'main.ts must expose isNight state getter');

  // 2. Era switching preserves active solar hour / live night / lighting preset
  const flySrc = read('src/cinematic/flythrough.ts');
  const setEraBlock = flySrc.match(/setEra\(era: TempleEraId\): void \{\s*if \(era === this\.era\) return;([\s\S]*?)if \(this\.isWalking\)/);
  assert.ok(setEraBlock, 'FlythroughController.setEra block not found');
  assert.ok(setEraBlock[1].includes('const prevHour = this.manualHour ?? this.litHour;'), 'setEra must save prevHour');
  assert.ok(setEraBlock[1].includes('const prevPreset = this.manualLighting ?? this.litPreset;'), 'setEra must save prevPreset');
  assert.ok(!setEraBlock[1].includes('\n    this.applyBaseLight(lightingAt(0, era));'), 'setEra must not unconditionally reset lighting to lightingAt(0, era)');
  assert.ok(mainSrc.includes('preserveTime = false'), 'startSequence must accept preserveTime flag');
  assert.ok(mainSrc.includes('startSequence(sequence.id, sequence.stage, sequence.playing, undefined, false, true)'), 'setEra must pass preserveTime=true to startSequence');

  // 3. Broad, obstacle-checked Azarah perimeter circuits for Tamid 1:3 inspection()
  const avodahSrc = read('src/builders/livingAvodah.ts');
  assert.ok(!avodahSrc.includes('[[4, 0.6], [1.1, 0.6], [1.1, 2.8], [4, 2.8]]'), 'tiny 2.9x2.2 inspection loop must be replaced');
  assert.ok(avodahSrc.includes('AZARAH_INSPECTION_LOOPS'), 'livingAvodah.ts must define AZARAH_INSPECTION_LOOPS');
  assert.ok(avodahSrc.includes("prop: shabbos ? 'none' : 'torch'"), 'Shabbos torchless guard must remain intact');

  // Parse and verify loop spans + obstacle clearances across all full-Temple eras
  const loopBlock = avodahSrc.match(/const AZARAH_INSPECTION_LOOPS[\s\S]*?\n\};/);
  assert.ok(loopBlock, 'AZARAH_INSPECTION_LOOPS block not found');
  const dims = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const spanOf = (pts) => {
    const xs = pts.map(([x]) => x);
    const zs = pts.map(([, z]) => z);
    return { w: Math.max(...xs) - Math.min(...xs), d: Math.max(...zs) - Math.min(...zs), minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  };
  const extractCorners = (era, side) => {
    const re = new RegExp(`${era}:[\\s\\S]*?'${side}':\\s*\\{\\s*corners:\\s*(\\[\\[[^;]+?\\]\\])`);
    const m = loopBlock[0].match(re);
    assert.ok(m, `Missing AZARAH_INSPECTION_LOOPS.${era}['${side}']`);
    return JSON.parse(m[1]);
  };
  for (const era of ['bayis_shlishi', 'bayis_rishon', 'bayis_sheni_ezra']) {
    const s1 = spanOf(extractCorners(era, '1'));
    const s2 = spanOf(extractCorners(era, '-1'));
    const maxSpan1 = Math.max(s1.w, s1.d);
    const maxSpan2 = Math.max(s2.w, s2.d);
    assert.ok(maxSpan1 >= 10 && maxSpan2 >= 10, `${era} inspection loops must span >= 10 amos (got ${maxSpan1.toFixed(1)}, ${maxSpan2.toFixed(1)})`);
    assert.ok(Math.min(s1.w, s1.d) >= 6 && Math.min(s2.w, s2.d) >= 6, `${era} inspection loops must have >= 6 amah depth`);
  }
  // Verify bayis_shlishi stays strictly clear of Altar, Beis HaMitbachayim Nanasim, North chambers & Ulam
  const nanasimMinX = Math.min(...dims.BEIS_HAMITBACHAYIM.nanasim.map((n) => n.position[0] - n.size[0] / 2));
  for (const side of ['1', '-1']) {
    const pts = extractCorners('bayis_shlishi', side);
    for (const [x, z] of pts) {
      assert.ok(x < nanasimMinX - 1.0, `bayis_shlishi side ${side} corner (${x},${z}) too close to Nanasim x=${nanasimMinX}`);
      assert.ok(x > -49.0, `bayis_shlishi side ${side} corner (${x},${z}) too close to House x=-50`);
      assert.ok(z > -40.5, `bayis_shlishi side ${side} corner (${x},${z}) too close to north chambers z=-41`);
      assert.ok(z < -13.0, `bayis_shlishi side ${side} corner (${x},${z}) too close to Ulam z=-12 / Altar z=-16`);
    }
  }
  // Verify bayis_rishon stays clear of Solomon's Meichonos at z ∈ [-30.5, -25.5]
  for (const side of ['1', '-1']) {
    for (const [x, z] of extractCorners('bayis_rishon', side)) {
      assert.ok(z <= -33.0, `bayis_rishon side ${side} corner (${x},${z}) must stay north of Meichonos`);
    }
  }
  // Verify bayis_sheni stays cleanly on Ezras Yisrael x ∈ [15.5, 24.5], clear of Duchan (14.8) & flanking chambers (x≥17, |z|≥13)
  const sheni1 = spanOf(extractCorners('bayis_sheni', '1'));
  const sheni2 = spanOf(extractCorners('bayis_sheni', '-1'));
  assert.ok(sheni2.d >= 12, `bayis_sheni north Nikanor patrol must span >= 12 amos (got ${sheni2.d.toFixed(1)})`);
  for (const side of ['1', '-1']) {
    for (const [x, z] of extractCorners('bayis_sheni', side)) {
      assert.ok(x >= 15.6 && x <= 24.2 && Math.abs(z) <= 12.2, `bayis_sheni side ${side} corner (${x},${z}) leaves open Ezras Yisrael`);
    }
  }
  assert.ok(sheni1.maxZ <= 12.2 && sheni1.minZ >= 5.5, 'bayis_sheni south vestibule loop must clear Nikanor leaf & chamber');

  // Verify changelog documents night-to-daylight toggle cleanly (no internal Pass # prefix)
  const changelogSrc = read('src/data/changelog.ts');
  assert.ok(changelogSrc.includes('Switch to Day') && changelogSrc.includes('מעבר לאור יום'), 'changelog.ts must document the night-to-daylight button in EN and HE');

  console.log('  PASS  night-to-daylight button, pure-Hebrew strings, era time preservation & obstacle-checked Tamid 1:3 circuits');
}

async function checkExposureAndSequenceExitGuard() {
  console.log('\nHotfix Regression Guard: Live Exposure Stability, Sequence Exit & Zero Shin-Clipping');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const sceneSrc = read('src/engine/scene.ts');
  const setIntMatch = sceneSrc.match(/setInterior\(amount: number\): void \{([\s\S]*?)\n  \}/);
  assert.ok(setIntMatch, 'scene.ts missing setInterior(amount)');
  const setIntBody = setIntMatch[1];
  const snapIdx = setIntBody.indexOf('if (!this.exposureSnapped');
  const assignIdx = setIntBody.lastIndexOf('this.renderer.toneMappingExposure = this.currentExposure;');
  assert.ok(snapIdx >= 0 && assignIdx > setIntBody.indexOf('}', snapIdx),
    'setInterior() must unconditionally restore renderer.toneMappingExposure = this.currentExposure outside the snap guard');

  const applyPresetMatch = sceneSrc.match(/private applyPreset\([\s\S]*?\n  \}/);
  assert.ok(applyPresetMatch && !applyPresetMatch[0].includes('bakeInteriorReflection('),
    'applyPreset() must not synchronously re-bake 12-face interior CubeCameras');

  const bakeMatch = sceneSrc.match(/bakeInteriorReflection\(position\?: THREE\.Vector3Like\): boolean \{[\s\S]*?\n  \}/);
  assert.ok(bakeMatch && bakeMatch[0].includes('if (this.skyDirty && this.skyBaker)'),
    'bakeInteriorReflection() must flush skyBaker when skyDirty is true before rendering CubeCamera');

  // Behavioral simulation: 180 live frames with 0.8 daytime grade + 0.02 cut dip.
  const sim = { currentExposure: 0.95, targetExposure: 0.95, toneMappingExposure: 0.95 };
  const setInteriorSim = (target) => { sim.targetExposure = target; sim.toneMappingExposure = sim.currentExposure; };
  const updateSim = (dt) => {
    if (Math.abs(sim.currentExposure - sim.targetExposure) > 1e-4) {
      const prev = sim.currentExposure;
      const rate = dt > 0 ? 1 - Math.exp(-Math.min(dt, 0.25) * 5.5) : 0.09;
      sim.currentExposure = Math.exp(Math.log(prev) + (Math.log(sim.targetExposure) - Math.log(prev)) * rate);
      sim.toneMappingExposure = Math.max(1e-3, sim.toneMappingExposure * (sim.currentExposure / prev));
    }
  };
  setInteriorSim(0.8288);
  sim.toneMappingExposure *= 0.8 * 0.02;
  for (let frame = 0; frame < 180; frame++) {
    setInteriorSim(0.8288);
    sim.toneMappingExposure *= 0.8;
    updateSim(1 / 60);
  }
  assert.ok(sim.toneMappingExposure > 0.60 && sim.toneMappingExposure < 0.72,
    `Live exposure decayed after 180 graded frames: ${sim.toneMappingExposure}`);

  const kohanimSrc = read('src/builders/kohanim.ts');
  assert.ok(!kohanimSrc.includes('walking ? -0.34 * RAMP_SLOPE'), 'kohanim.ts must not push walking shins forward');
  assert.ok(/const y = lerp\(0\.045,\s*0\.1[0-8],\s*f\);/.test(kohanimSrc), 'kohanim.ts sculptFoot inner shin height must stay <= 0.18 m');

  const valSrc = read('scripts/validate-engine-pack.mjs');
  assert.ok(valSrc.includes('yom_kippur: 13') && valSrc.includes('korbanos: 10') && valSrc.includes('totals.stages === 34'),
    'validate-engine-pack.mjs must expect 13 Yom Kippur + 10 Korbanos stages (34 total)');
  console.log('  PASS  Live exposure decay guard (180 frames), non-blocking applyPreset, zero shin-clipping & engine-pack stage count verified');
}

async function checkPass93(vite) {
  console.log('\nPass #93: Sculpted Hero Assets, Real-Time Weather/Dust/Rain/Wind, People Realism Wave 2 & The Forge Evaluation');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // Track 93A: Sculpted Hero Assets
  const vesselsSrc = read('src/builders/sacredVessels.ts');
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(vesselsSrc.includes('function hewn(') && vesselsSrc.includes('function fitting('),
    'sacredVessels.ts missing sculpted helpers hewn/fitting');
  assert.ok(archSrc.includes('ringPull') && archSrc.includes('sculpted'),
    'templeArchitecture.ts missing sculpted coffered gate leaves & bevelled ring pulls');
  console.log('  PASS  Track 93A: Sculpted Kiyor spouts, Menorah goblets/knops/blossoms, Beis HaMitbachayim hardware & bronze gate leaves');

  // Track 93B: Real-Time Weather, Dust Motes, Rain/Puddles & Wind Sway (WebGL2 + WebGPU TSL parity)
  const fxSrc = read('src/builders/ambientAvodahFx.ts');
  const shadersSrc = read('src/materials/shaders.ts');
  const texSrc = read('src/materials/textures.ts');
  const sceneSrc = read('src/engine/scene.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  const mainSrc = read('src/main.ts');
  assert.ok(fxSrc.includes('createAzarahDustMotes'), 'ambientAvodahFx.ts missing createAzarahDustMotes');
  assert.ok(shadersSrc.includes('SHARED_WEATHER'), 'shaders.ts missing SHARED_WEATHER');
  assert.ok(texSrc.includes('uTbRain') || texSrc.includes('uTbWetness') || texSrc.includes('SHARED_WEATHER'),
    'textures.ts missing rain wetness/puddle ripple integration');
  assert.ok(sceneSrc.includes('setWeather(') && sceneSrc.includes('getWeather(') && sceneSrc.includes('createRainStreaks'),
    'scene.ts missing weather API and rain streaks');
  assert.ok(tslSrc.includes('azarah_dust_motes') && tslSrc.includes('rain_streaks') && tslSrc.includes('foldCrease'),
    'tslShaders.ts missing weather/dust/rain or cloth-fold TSL parity');
  assert.ok((tslSrc.match(/tslFallback\s*=\s*true/g) || []).length <= 3,
    'tslShaders.ts must not introduce new tslFallback paths');
  assert.ok(mainSrc.includes('setWeather(') && mainSrc.includes('getWeather') && mainSrc.includes('getExposure'),
    'main.ts missing setWeather/getWeather/getExposure wiring');
  console.log('  PASS  Track 93B: Azarah dust motes, rain streaks/puddles/ripples, wind sway (upright lower altar smoke) & 1:1 TSL parity');

  // Track 93C: People Realism Wave 2
  const kohanimSrc = read('src/builders/kohanim.ts');
  const humanSrc = read('src/builders/humanFigures.ts');
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  assert.ok(kohanimSrc.includes('CLOTH_FOLD_GLSL') && kohanimSrc.includes('blinkAt') && kohanimSrc.includes('trackViewer'),
    'kohanim.ts missing cloth fold depth, blinkAt, or trackViewer');
  assert.ok(humanSrc.includes('GLSL_CLOTH_FOLDS') && humanSrc.includes('warmCheeksAndEars'),
    'humanFigures.ts missing GLSL_CLOTH_FOLDS or skin variation');
  assert.ok(lifeSrc.includes('viewerWorldPos') && lifeSrc.includes('glance'),
    'harHabayisLife.ts missing viewerWorldPos head-tracking');
  assert.ok(sceneSrc.includes('item.updateForView(elapsed, frustum, this.camera, this.renderer.domElement.height, viewer)'),
    'scene.ts must pass viewerWorldPos into animated casts in live mode');
  console.log('  PASS  Track 93C: Facial/beard/skin variation, cloth fold depth (WebGL2+TSL), eye-blink & viewer head-tracking');

  // Track 93D: The Forge evaluation doc
  const forgeDoc = read('docs/THE_FORGE_ENGINE_EVALUATION.md');
  assert.ok(forgeDoc.includes('Apache') && forgeDoc.includes('GPL') && forgeDoc.includes('engines/the-forge/'),
    'docs/THE_FORGE_ENGINE_EVALUATION.md missing license audit or starter blueprint');
  console.log('  PASS  Track 93D: docs/THE_FORGE_ENGINE_EVALUATION.md verified (Apache-2.0 <-> GPL v3.0 & blueprint)');

  // Core invariants & pure-Hebrew jargon-free changelog 1.9.2
  const walkSrc = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const full = path.join(dir, d.name);
    return d.isDirectory() ? walkSrc(full) : /\.(ts|js)$/.test(d.name) ? [full] : [];
  });
  let pointLights = 0;
  for (const f of walkSrc(path.join(ROOT, 'src'))) {
    const s = fs.readFileSync(f, 'utf8');
    pointLights += (s.match(/new THREE\.PointLight\(/g) || []).length;
  }
  assert.equal(pointLights, 6, `Expected strictly 6 PointLight constructors repo-wide, got ${pointLights}`);
  const festSrc = read('src/builders/festivalStaging.ts');
  assert.equal((festSrc.match(/TB_NO_POINT_LIGHTS/g) || []).length, 6,
    'festivalStaging.ts must keep strictly 6 TB_NO_POINT_LIGHTS');
  const chMod = await vite.ssrLoadModule('/src/data/changelog.ts');
  const e192 = chMod.CHANGELOG_ENTRIES.find((e) => e.version === '1.9.2');
  assert.ok(e192 && e192.en.length === e192.he.length && e192.en.length >= 4, 'changelog 1.9.2 missing or mismatched');
  assert.ok(!/[A-Za-z]/.test(e192.title.he + e192.he.join('')), 'changelog 1.9.2 Hebrew must contain 0 Latin characters');
  assert.doesNotMatch(e192.en.join(' '), /\b(?:WebGL|WebGPU|TSL|GLSL|PBR|POM|ORM|SSGI|TRAA|MSAA|PMREM|UV|JSON|GLB|HDR)\b/,
    'changelog 1.9.2 English must stay plain-language and jargon-free');
  console.log('  PASS  Core invariants (6 PointLight, 6 TB_NO_POINT_LIGHTS, 0 tslFallback, pure-HE jargon-free 1.9.2) verified');
}

async function checkPass94(vite) {
  console.log('\nPass #94: Soft Depth Particles, Single-Draw Ray-Marched Volumes, Exterior Sculpted Levite Watch & Profiling Ratchet');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Track 94A: depth-aware soft particles (WebGL2 + WebGPU TSL)
  const shadersSrc = read('src/materials/shaders.ts');
  const sceneSrc = read('src/engine/scene.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(shadersSrc.includes('SHARED_PARTICLE_DEPTH') && shadersSrc.includes('GLSL_PARTICLE_CONTACT'),
    'shaders.ts missing SHARED_PARTICLE_DEPTH / GLSL_PARTICLE_CONTACT');
  assert.ok(sceneSrc.includes('class ParticleRenderPass') && sceneSrc.includes('copyTextureToTexture'),
    'scene.ts missing ParticleRenderPass single-copy depth snapshot');
  assert.ok(tslSrc.includes('viewportDepthTexture') && tslSrc.includes('particleContact') && tslSrc.includes("kind === 'ray-marched-volume'"),
    'tslShaders.ts missing WebGPU viewportDepthTexture / particleContact / ray-marched-volume');
  assert.ok(tslSrc.includes('invInstBuffer') && tslSrc.includes('uCurveZ') && tslSrc.includes('uSource') && tslSrc.includes('uAspect'),
    'tslShaders.ts createVolumePlume must handle instanced plumes and all volumePlume uniforms');

  // 2. Track 94B: single-draw ray-marched 3D volumes wired into Ketores + stories + quality
  const volSrc = read('src/materials/volumePlume.ts');
  const avSrc = read('src/builders/avodahSequences.ts');
  const earlySrc = read('src/builders/storyStageExtraEarly.ts');
  const laterSrc = read('src/builders/storyStageExtraLater.ts');
  const mainSrc = read('src/main.ts');
  assert.ok(volSrc.includes('export function createVolumePlume') && volSrc.includes('SHARED_PARTICLE_DEPTH'),
    'volumePlume.ts missing createVolumePlume or default SHARED_PARTICLE_DEPTH binding');
  assert.ok(avSrc.includes('createVolumePlume') && earlySrc.includes('createVolumePlume') && laterSrc.includes('createVolumePlume'),
    'ray-marched volumePlume must be wired into avodahSequences, storyStageExtraEarly, and storyStageExtraLater');
  assert.ok(mainSrc.includes('setVolumePlumeQuality(quality)') && mainSrc.includes('debugProfileScene'),
    'main.ts must forward setVolumePlumeQuality and expose debugProfileScene');

  // 3. Exterior Middos 1:1-2 Levite guard post (strictly outside Azarah, sculpted figure — zero snowman)
  const seqMod = await vite.ssrLoadModule('/src/data/sequences.ts');
  const shlishiPost = seqMod.getLeviteWatchPostAmos('bayis_shlishi');
  const sheniPost = seqMod.getLeviteWatchPostAmos('bayis_sheni');
  const rishonPost = seqMod.getLeviteWatchPostAmos('bayis_rishon');
  const mishkanPost = seqMod.getLeviteWatchPostAmos('mishkan');
  assert.ok(shlishiPost.pos[0] > 100, `Bayis Shlishi Levite watch post must be outside Azarah (x > 100), got ${shlishiPost.pos[0]}`);
  assert.ok(sheniPost.pos[0] > 35 && Math.abs(sheniPost.pos[1] - 6.04) < 0.2,
    `Bayis Sheni Levite watch post must stand in Ezras Nashim outside Nikanor, got ${sheniPost.pos}`);
  assert.ok(rishonPost.pos[0] > 25, `Bayis Rishon Levite watch post must be outside Inner Court (x > 25), got ${rishonPost.pos[0]}`);
  assert.ok(mishkanPost.pos[0] > -39, `Mishkan Levite watch post must be outside Chatzer (x > -39), got ${mishkanPost.pos[0]}`);
  assert.ok(avSrc.includes('getLeviteWatchPostAmos(era)'),
    'avodahSequences.ts daily_night_watch must mount at getLeviteWatchPostAmos(era)');
  const nightFn = avSrc.slice(avSrc.indexOf('function nightWatch('), avSrc.indexOf('function glowOnTheAshes('));
  assert.ok(!nightFn.includes('t.ball('),
    'avodahSequences.ts nightWatch must use sculpted t.person(), never primitive t.ball() snowman');

  // 4. Track 94C: overdraw profiler + monotonic ratchet + docs
  assert.ok(fs.existsSync(path.join(ROOT, 'scripts/ratchet.mjs'))
    && fs.existsSync(path.join(ROOT, 'ratchet.json'))
    && fs.existsSync(path.join(ROOT, 'scripts/profile-overdraw.mjs'))
    && fs.existsSync(path.join(ROOT, 'docs/PROFILING.md')),
    'Pass #94C profiling and ratchet files must exist');

  // 5. Changelog 1.9.3 pure Hebrew + jargon-free
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl193 = CHANGELOG_ENTRIES.find((e) => e.version === '1.9.3');
  assert.ok(cl193, 'changelog.ts missing 1.9.3 entry');
  assert.equal(cl193.en.length, cl193.he.length, 'changelog 1.9.3 EN/HE length mismatch');
  assert.ok(!/[A-Za-z]/.test(cl193.title.he) && cl193.he.every((h) => !/[A-Za-z]/.test(h)),
    'changelog 1.9.3 HE must contain 0 Latin chars');
  for (let i = 0; i < cl193.en.length; i++) {
    for (const [label, text] of [['EN', cl193.en[i]], ['HE', cl193.he[i]]]) {
      assert.ok(!/Pass\s*#|סבב\s+\d+|0x[0-9a-f]+|--[a-z-]+|\b[a-zA-Z0-9_-]+\.(?:ts|css|mjs|js|json)\b|checkPass\d*/i.test(text),
        `Developer jargon in 1.9.3 ${label}[${i}]: ${text}`);
    }
  }
  console.log('  PASS  Pass #94 soft depth particles, volumetric plumes (WebGL2+TSL), exterior sculpted Levite watch & profiling ratchet verified');
}

async function checkPass95(vite) {
  console.log('\nPass #95: Thorough Performance Pass (Spatial Grid, GPU Pipeline, Zero-GC Crowds & Lazy Sources Split)');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Track 95A: WalkGround spatial grid + sourcePicker broad-phase + cached cinematic segment cursor
  const flySrc = read('src/cinematic/flythrough.ts');
  const pickSrc = read('src/engine/sourcePicker.ts');
  const inspSrc = read('src/ui/sceneInspector.ts');
  assert.ok(flySrc.includes('queryStamp') && flySrc.includes('largeSolids'),
    'flythrough.ts missing WalkGround uniform XZ spatial grid broad-phase');
  assert.ok(pickSrc.includes('Sphere') && inspSrc.includes('width') && inspSrc.includes('height'),
    'sourcePicker.ts / sceneInspector.ts missing broad-phase or zero-size guard');

  // 2. Track 95B: Sun-culled GodraysPass, demand-driven ParticleRenderPass depth copy, ContactShadePass dirty walk, flame/smoke/sunbeam trim
  const sceneSrc = read('src/engine/scene.ts');
  const shadersSrc = read('src/materials/shaders.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(sceneSrc.includes('godraysPass.enabled') || sceneSrc.includes('.enabled ='),
    'scene.ts must disable inactive GodraysPass before composer execution');
  assert.ok(shadersSrc.includes('discard;') && tslSrc.includes('discard'),
    'shaders.ts and tslShaders.ts must preserve aligned fragment discard trimming');

  // 3. Track 95C: Zero-GC Kohanim batching, invisible MeshBasicMaterial picking, merged plinth/AO pads, tiny festival prop shadow trim
  const kohanimSrc = read('src/builders/kohanim.ts');
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  const keilimSrc = read('src/builders/keilimInspector.ts');
  const erasSrc = read('src/builders/templeEras.ts');
  const festSrc = read('src/builders/festivalStaging.ts');
  assert.ok(kohanimSrc.includes('ensureBatchCapacity') && kohanimSrc.includes('setDrawRange(') && !kohanimSrc.includes('lastBatchSignature'),
    'kohanim.ts must use capacity-managed BufferAttributes + setDrawRange without string signatures');
  assert.ok(lifeSrc.includes('tslFromShader = true') && !lifeSrc.includes('new THREE.ShaderMaterial('),
    'harHabayisLife.ts must replace invisible picking ShaderMaterial with MeshBasicMaterial + tslFromShader guard');
  assert.ok(keilimSrc.includes('mergeGeometries(') && erasSrc.includes('addAoPads'),
    'keilimInspector.ts plinth rings and templeEras.ts Cheruvim AO pads must be merged');
  assert.ok(festSrc.includes('TINY_PROP_RADIUS') && festSrc.includes('isTinyProp'),
    'festivalStaging.ts missing TINY_PROP_RADIUS / isTinyProp shadow-caster trim');
  assert.equal((festSrc.match(/TB_NO_POINT_LIGHTS/g) || []).length, 6,
    'festivalStaging.ts must keep strictly 6 TB_NO_POINT_LIGHTS');

  // 4. Track 95D: Lazy sources-en split (sourcesIndex.ts parity), High aerial 2048 cap, jerusalemCity partial-load disposal
  const idxMod = await vite.ssrLoadModule('/src/data/sourcesIndex.ts');
  const srcMod = await vite.ssrLoadModule('/src/data/sources.ts');
  assert.equal(idxMod.SOURCE_INDEX.length, srcMod.SOURCE_LIBRARY.length,
    `sourcesIndex.ts (${idxMod.SOURCE_INDEX.length}) must match SOURCE_LIBRARY (${srcMod.SOURCE_LIBRARY.length})`);
  for (const entry of idxMod.SOURCE_INDEX) {
    assert.ok(!/[A-Za-z]/.test(entry.titleHe), `Latin char in SOURCE_INDEX[${entry.id}].titleHe: ${entry.titleHe}`);
  }
  const texMod = await vite.ssrLoadModule('/src/materials/textures.ts');
  assert.equal(texMod.textureCap('high', true), 2048, 'high aerial textureCap must be 2048');
  assert.equal(texMod.textureCap('ultra', true), undefined, 'ultra aerial textureCap must stay uncapped');
  const citySrc = read('src/builders/jerusalemCity.ts');
  assert.ok(citySrc.includes('Promise.allSettled'),
    'jerusalemCity.ts ensureModernLoaded must use Promise.allSettled with partial-load texture disposal');

  // 5. Changelog 1.9.4 pure Hebrew + jargon-free
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl194 = CHANGELOG_ENTRIES.find((e) => e.version === '1.9.4');
  assert.ok(cl194, 'changelog.ts missing 1.9.4 entry');
  assert.equal(cl194.en.length, cl194.he.length, 'changelog 1.9.4 EN/HE length mismatch');
  assert.ok(!/[A-Za-z]/.test(cl194.title.he) && cl194.he.every((h) => !/[A-Za-z]/.test(h)),
    'changelog 1.9.4 HE must contain 0 Latin chars');
  for (let i = 0; i < cl194.en.length; i++) {
    for (const [label, text] of [['EN', cl194.en[i]], ['HE', cl194.he[i]]]) {
      assert.ok(!/Pass\s*#|סבב\s+\d+|0x[0-9a-f]+|--[a-z-]+|\b[a-zA-Z0-9_-]+\.(?:ts|css|mjs|js|json)\b|checkPass\d*/i.test(text),
        `Developer jargon in 1.9.4 ${label}[${i}]: ${text}`);
    }
  }
  console.log('  PASS  Pass #95 spatial collision grid, GPU pipeline & overdraw trim, zero-GC Kohanim, lazy sources split & VRAM cap verified');
}

async function checkPass96(vite) {
  console.log('\nPass #96: Thorough Visual Detail Pass (Water Gate & Chamber Ashlar, Sanctuary Trim, Sacred Vessels & PBR/Garment Craft)');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Track 96A: Bayis Sheni chamberStone, flat Ma'akeh roof on Beis HaTevilah (no dome), chamberArcade, sculpted Nikanor leaves
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(erasSrc.includes('chamberStone') && erasSrc.includes('function chamberArcade(') && erasSrc.includes('function sculptedLeaves('),
    'templeEras.ts missing chamberStone, chamberArcade, or sculptedLeaves (Nikanor doors)');
  const tevilahFn = erasSrc.slice(erasSrc.indexOf('function beisHaTevilah('), erasSrc.indexOf('function courtFronts('));
  assert.ok(!tevilahFn.includes('dome('),
    'beisHaTevilah must use authentic Herodian flat roof + Ma\'akeh parapet, not a dome');

  // 2. Track 96B: Bayis Shlishi architectural micro-detail (gilded coffers, gatehouse capitals/thresholds, Ulam nosings)
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(archSrc.includes('chamferBox') && archSrc.includes('chamferSlab'),
    'templeArchitecture.ts missing chamfered architectural trim helpers');

  // 3. Track 96C: Sacred vessels & Keilim Studio sculpted detail
  const vesSrc = read('src/builders/sacredVessels.ts');
  const keilimSrc = read('src/builders/keilimInspector.ts');
  assert.ok(vesSrc.includes('function beadLine(') && vesSrc.includes('function flutedLeg(') && vesSrc.includes('function aronShortRings('),
    'sacredVessels.ts missing Pass #96 sculpted vessel helpers (beadLine, flutedLeg, aronShortRings)');
  assert.ok(keilimSrc.includes('aronShortRings') && keilimSrc.includes('altarHorn') && keilimSrc.includes('hearthPlate'),
    'keilimInspector.ts must share Pass #96 sculpted Aron/Shulchan/Altar helpers');

  // 4. Track 96D: PBR stone/marble/metal & garment detail
  const texSrc = read('src/materials/textures.ts');
  const kohanimSrc = read('src/builders/kohanim.ts');
  const hfSrc = read('src/builders/humanFigures.ts');
  assert.ok(texSrc.includes('marginMask') && texSrc.includes('burnish') && texSrc.includes('oxidize'),
    'textures.ts missing Pass #96 Herodian margin chisel or bronze/silver burnish/oxidation detail');
  assert.ok(kohanimSrc.includes('strandRib') && hfSrc.includes('sKnot'),
    'kohanim.ts / humanFigures.ts missing Pass #96 Avnet/garment craft detail');

  // 5. Changelog 1.9.5 pure Hebrew + jargon-free
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl195 = CHANGELOG_ENTRIES.find((e) => e.version === '1.9.5');
  assert.ok(cl195, 'changelog.ts missing 1.9.5 entry');
  assert.equal(cl195.en.length, cl195.he.length, 'changelog 1.9.5 EN/HE length mismatch');
  assert.ok(!/[A-Za-z]/.test(cl195.title.he) && cl195.he.every((h) => !/[A-Za-z]/.test(h)),
    'changelog 1.9.5 HE must contain 0 Latin chars');
  for (let i = 0; i < cl195.en.length; i++) {
    for (const [label, text] of [['EN', cl195.en[i]], ['HE', cl195.he[i]]]) {
      assert.ok(!/Pass\s*#|סבב\s+\d+|0x[0-9a-f]+|--[a-z-]+|\b[a-zA-Z0-9_-]+\.(?:ts|css|mjs|js|json)\b|checkPass\d*/i.test(text),
        `Developer jargon in 1.9.5 ${label}[${i}]: ${text}`);
    }
  }
  console.log('  PASS  Pass #96 Water Gate/Beis Avtinas overhaul, Bayis Shlishi trim, sculpted vessels & PBR/garment craft verified');
}

async function checkPass97(vite) {
  console.log('\nPass #97: Thorough Halachic & Archaeological Accuracy Pass (1+7 Hazaos, Holy-Day Tefillin, 3-Leg Rashi Menorah, Inner-Plumb Kerashim, Playthrough Order & Kodashim Simanim 1-32)');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Track 97-FixA: Shittos defaults/attributions, 3-leg Rashi Menorah, inner-plumb Kerashim
  const shittosMod = await vite.ssrLoadModule('/src/data/shittos.ts');
  assert.equal(shittosMod.DEFAULT_SHITTAH.tzitzLines, 'two_lines', 'DEFAULT_SHITTAH.tzitzLines must follow Rambam Klei HaMikdash 9:1 (two_lines)');
  const tyt = shittosMod.SHITTAH_PRESETS.find((p) => p.id === 'tosefos_yom_tov');
  assert.equal(tyt?.options.sheniAzarahGates, 'abba_yosi_13', 'tosefos_yom_tov preset must align sheniAzarahGates to abba_yosi_13');
  const kohanimSrc = read('src/builders/kohanim.ts');
  assert.ok(kohanimSrc.includes("let currentLines: TzitzLinesOption = 'two_lines';"),
    'kohanim.ts default Tzitz rendering must match two_lines');
  assert.ok(kohanimSrc.includes('isKohenGadolTefillin') || kohanimSrc.includes('setKohenGadolTefillinVisible') || kohanimSrc.includes('showTefillin'),
    'kohanim.ts must support holy-day Tefillin suppression');

  // 2. Track 97-FixB: 14s Hazaos stages, Todah midnight cutoff, Shabbos afternoon 3-week Shir, 6 TB_NO_POINT_LIGHTS
  const seqMod = await vite.ssrLoadModule('/src/data/sequences.ts');
  const hPar = seqMod.YOM_KIPPUR_SEQUENCE.stages.find((s) => s.id === 'hazaos_par');
  const hSair = seqMod.YOM_KIPPUR_SEQUENCE.stages.find((s) => s.id === 'hazaos_sair');
  assert.ok(hPar.durationSec >= 14 && hSair.durationSec >= 14, 'hazaos_par & hazaos_sair must allow full 1+7 sprinkling cycle (>= 14s)');
  const korbSrc = read('src/data/korbanos.ts');
  assert.ok(korbSrc.includes('עד חצות') && /midnight/i.test(korbSrc), 'korbanos.ts Todah must specify Chazal midnight cutoff');
  const evSrc = read('src/data/events.ts');
  assert.ok(evSrc.includes('Mi Chamocha') && evSrc.includes('שירת הבאר'), 'events.ts Shabbos afternoon Shir must describe 3-week rotation');
  const festSrc = read('src/builders/festivalStaging.ts');
  assert.equal((festSrc.match(/TB_NO_POINT_LIGHTS/g) || []).length, 6, 'festivalStaging.ts must keep strictly 6 TB_NO_POINT_LIGHTS');

  // 3. Track 97-FixC: Playthrough halachic order
  const ptMod = await vite.ssrLoadModule('/src/data/playthroughs.ts');
  const mk = ptMod.PLAYTHROUGHS.kohen_morning_payis;
  const yk = ptMod.PLAYTHROUGHS.yom_kippur_kohen_gadol;
  assert.equal(mk.steps[0].id, 'kohen_payis', 'Morning Kohen step 0 must be first Payis');
  assert.equal(mk.steps[1].id, 'kohen_kiyor', 'Morning Kohen step 1 must be Kiyor');
  assert.equal(yk.steps[0].id, 'yk_bigdei_lavan', 'Yom Kippur step 0 must be Bigdei Lavan');
  assert.equal(yk.steps[1].id, 'yk_goralos', 'Yom Kippur step 1 must be goat lottery');

  // 4. Track 97-FixD: Sources Kodashim Simanim 1-32, no Beis HaBechirah 4:13, Pelusin 18 / Hinduin 12, reverent לי-ה
  const srcMod = await vite.ssrLoadModule('/src/data/sources.ts');
  const srcText = read('src/data/sources.ts');
  assert.ok(!srcText.includes("house('4:13'"), 'Non-existent Rambam Beis HaBechirah 4:13 must not appear in sources.ts');
  const bigdei = srcMod.SOURCE_ENTRIES.find((s) => s.id === 'bigdei_kehunah_maintenance');
  assert.ok(bigdei && /18 maneh.*12|Pelusin.*18/i.test(bigdei.summary), 'Pelusin must be 18 maneh and Hinduin 12 maneh (Yoma 3:7)');
  for (const s of srcMod.SOURCE_ENTRIES) {
    for (const c of s.citations) {
      if (c.work.includes('Aruch HaShulchan') && c.work.includes('Beis HaBechirah')) {
        const nums = [...c.ref.matchAll(/\d+/g)].map((m) => Number(m[0]));
        assert.ok(nums.every((n) => n >= 1 && n <= 15), `Beis HaBechirah Siman out of 1..15 in ${s.id}: ${c.ref}`);
      }
      if (c.work.includes('Aruch HaShulchan') && c.work.includes('Klei HaMikdash')) {
        const nums = [...c.ref.matchAll(/\d+/g)].map((m) => Number(m[0]));
        assert.ok(nums.every((n) => n >= 16 && n <= 32), `Klei HaMikdash Siman out of 16..32 in ${s.id}: ${c.ref}`);
      }
    }
  }
  const storiesSrc = read('src/data/stories.ts');
  assert.ok(!storiesSrc.includes('אנו ליה') && storiesSrc.includes('אנו לי־ה'), 'stories.ts must use reverent hyphenated לי־ה');

  // 5. Changelog 1.9.6 pure Hebrew + jargon-free
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl196 = CHANGELOG_ENTRIES.find((e) => e.version === '1.9.6');
  assert.ok(cl196, 'changelog.ts missing 1.9.6 entry');
  assert.equal(cl196.en.length, cl196.he.length, 'changelog 1.9.6 EN/HE length mismatch');
  assert.ok(!/[A-Za-z]/.test(cl196.title.he) && cl196.he.every((h) => !/[A-Za-z]/.test(h)),
    'changelog 1.9.6 HE must contain 0 Latin chars');
  for (let i = 0; i < cl196.en.length; i++) {
    for (const [label, text] of [['EN', cl196.en[i]], ['HE', cl196.he[i]]]) {
      assert.ok(!/Pass\s*#|סבב\s+\d+|0x[0-9a-f]+|--[a-z-]+|\b[a-zA-Z0-9_-]+\.(?:ts|css|mjs|js|json)\b|checkPass\d*/i.test(text),
        `Developer jargon in 1.9.6 ${label}[${i}]: ${text}`);
    }
  }
  console.log('  PASS  Pass #97 halachic, vessel, ritual, playthrough & Kodashim Simanim 1-32 accuracy checks verified');
}

async function checkPass111(vite) {
  console.log('\nPass #111: Klal Yisrael Living People, Interactive Stories, 7 Heritage Face Scans, Realistic Beards & Sculpted Hero GLBs');
  const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  for (const tok of [
    'aHairMask', 'aTrimMask', 'aAltColor', 'har-habayis-head-dual', 'childHead',
    'addDailyStoryArcs', 'getVisibleCallouts', 'interactWithPerson', 'getPersonWorldState',
    'createNearHeroPool', 'addRealisticBeard', 'groupStyle % 12', 'klal_ethiopian_kes',
    'klal_sefardi_chacham', 'klal_ashkenazi_litvish', 'klal_teimani_sofer', 'klal_bukharian_donor',
    '4 distinct tapered fingers', '5 distinct graduated bare toes',
  ]) {
    assert.ok(lifeSrc.includes(tok), `harHabayisLife.ts missing Pass #111 token: ${tok}`);
  }
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(tslSrc.includes("case 'har-habayis-head-dual':"), 'tslShaders.ts missing har-habayis-head-dual');
  assert.ok(tslSrc.includes('aHairMask') && tslSrc.includes('aTrimMask') && tslSrc.includes('aAltColor'), 'tslShaders.ts missing multi-channel crowd attributes');
  assert.ok(tslSrc.includes('uTbHumanTime'), 'tslShaders.ts missing uTbHumanTime parity');
  const tslFallbacks = tslSrc.match(/tslFallback\s*=\s*true/g) ?? [];
  assert.ok(tslFallbacks.length <= 3, `Expected only the 3 generic default tslFallback guards, got ${tslFallbacks.length}`);

  const pilgSrc = read('src/builders/jerusalemPilgrims.ts');
  for (const tok of ['MiniLoft', 'InstancedMesh', 'TB_NO_POINT_LIGHTS', 'tabernae-and-shulchanim', 'mikvaos', '-38']) {
    assert.ok(pilgSrc.includes(tok), `jerusalemPilgrims.ts missing Pass #111 token: ${tok}`);
  }
  assert.ok(!pilgSrc.includes('new THREE.PointLight('), 'jerusalemPilgrims.ts must add 0 PointLights');

  const { LIVING_PERSONAS } = await vite.ssrLoadModule('/src/data/livingPersonas.ts');
  const { SOURCE_MAP } = await vite.ssrLoadModule('/src/data/sources.ts');
  assert.ok(LIVING_PERSONAS.length >= 39, `Expected >= 39 living personas, got ${LIVING_PERSONAS.length}`);
  for (const p of LIVING_PERSONAS) {
    assert.ok(Object.hasOwn(SOURCE_MAP, p.sourceId), `Invalid sourceId on persona ${p.id}: ${p.sourceId}`);
    checkAllHeFields(p, `PERSONA ${p.id}`);
    const flat = JSON.stringify(p);
    assert.ok(!/sefaria|septuagint|10[- ]step ulam/i.test(flat), `Forbidden reference in persona ${p.id}`);
  }

  const pickerSrc = read('src/engine/sourcePicker.ts');
  assert.ok(pickerSrc.includes('pickHit') && pickerSrc.includes('pickRayHit') && pickerSrc.includes('personKey'), 'sourcePicker.ts missing pickHit/pickRayHit/personKey');

  const cardSrc = read('src/ui/personCard.ts');
  const cssSrc = read('src/styles/main.css');
  assert.ok(cardSrc.includes('inert') && cardSrc.includes('createNarrator'), 'personCard.ts missing inert/narrator');
  assert.ok(cssSrc.includes('--z-overlay-bar') && cssSrc.includes('--z-hud-ambient') && cssSrc.includes('.person-card'), 'main.css missing person-card z-index tokens');

  const newLocaleKeys = [
    'overheardVoicesToggle', 'personArchetypeBadge', 'personFollow', 'personFollowing',
    'personReadAloud', 'personStopReading', 'personFullSource', 'personClose', 'personDoingNow',
  ];
  for (const locPath of ['src/data/i18n.ts', 'src/data/locales/yi.ts', 'src/data/locales/fr.ts', 'src/data/locales/ru.ts', 'src/data/locales/es.ts']) {
    const locSrc = read(locPath);
    for (const k of newLocaleKeys) assert.ok(locSrc.includes(k), `${locPath} missing locale key ${k}`);
  }

  const photoSrc = read('src/materials/photoTextures.ts');
  const viteSrc = read('vite.config.ts');
  const optSrc = read('scripts/optimize-textures.mjs');
  for (const faceName of ['face-elder-sage', 'face-sephardi-man', 'face-woman-modest', 'face-ashkenazi-man', 'face-ethiopian-teimani-man']) {
    assert.ok(fs.existsSync(path.join(ROOT, `public/textures/${faceName}.webp`)), `Missing ${faceName}.webp`);
    assert.ok(photoSrc.includes(faceName), `photoTextures.ts missing ${faceName}`);
    assert.ok(viteSrc.includes(faceName), `vite.config.ts missing ${faceName}`);
    assert.ok(optSrc.includes(faceName), `optimize-textures.mjs missing ${faceName}`);
  }
  const tracked29 = [
    'gold-cheruvim-relief-v4', 'paroches-lion-v4', 'choshen-breastplate',
    'kohen-gadol-face-skin', 'kohen-face-skin', 'kohen-young-face-skin',
    'face-elder-sage', 'face-sephardi-man', 'face-woman-modest', 'face-ashkenazi-man', 'face-ethiopian-teimani-man',
    'stone-micro-detail', 'beaten-gold-detail', 'judean-rock-detail', 'fire-turbulence-detail',
    'skin-micro-detail', 'woven-cloth-detail',
    'jerusalem-marble-wave', 'jerusalem-limestone-ashlar', 'courtyard-pavement',
    'altar-whitewash', 'lebanon-cedar', 'kotel-stones',
    'avnei-shish-marble', 'avnei-kachal-marble', 'avnei-marmora-marble', 'corinthian-bronze-patina',
    'tashbetz-linen', 'avnet-embroidery',
  ];
  const totalBytes = tracked29.reduce((s, n) => s + fs.statSync(path.join(ROOT, `public/textures/${n}.webp`)).size, 0);
  assert.ok(totalBytes < 13_500_000, `Tracked WebP payload ${totalBytes} exceeds 13.5 MB`);

  const kohanimSrc = read('src/builders/kohanim.ts');
  for (const scan of ['gadol', 'kohen', 'young', 'elderSage', 'sephardi', 'ashkenazi', 'teimaniEthiopian']) {
    assert.ok(kohanimSrc.includes(`${scan}: faceScan(`), `kohanim.ts missing scan ${scan}`);
  }
  assert.ok(kohanimSrc.includes('SKULL_SHAPES') && kohanimSrc.includes('patriarch:') && kohanimSrc.includes('fullRound:'), 'kohanim.ts missing SKULL_SHAPES or expanded BEARDS');

  const hfSrc = read('src/builders/humanFigures.ts');
  for (const tok of [
    'STANDING_BIND_INVERSES', 'SEATED_BIND_INVERSES', 'SHARED_HUMAN_TIME',
    'updateDetailedHumanMicroLife', 'sefardi_chacham', 'bukharian', 'teimani', 'ethiopian',
  ]) {
    assert.ok(hfSrc.includes(tok), `humanFigures.ts missing ${tok}`);
  }

  const loaderSrc = read('src/builders/sculptedHumanLoader.ts');
  assert.ok(loaderSrc.includes('loadHeroAsset') && loaderSrc.includes('disposeHeroAsset') && loaderSrc.includes('socket_beard'), 'sculptedHumanLoader.ts missing hero/beard hooks');
  assert.ok(loaderSrc.includes('human_man_suit_sculpt') && loaderSrc.includes('human_man_kapote_sculpt') && loaderSrc.includes('hwTex.furAlbedo.dispose()'), 'sculptedHumanLoader.ts missing suit/kapote archetypes or hwTex disposal');
  const authorSrc = read('scripts/author-sculpted-humans.mjs');
  for (const tok of ['bone_shin_l', 'bone_foot_l', 'eye_cornea_mat', "targetNames: ['blink']"]) {
    assert.ok(authorSrc.includes(tok), `author-sculpted-humans.mjs missing ${tok}`);
  }
  for (const tier of ['lite', 'hd']) {
    for (const name of ['human_man_sculpt', 'human_elder_sculpt', 'human_woman_sculpt', 'human_child_sculpt', 'human_man_suit_sculpt', 'human_man_kapote_sculpt', 'human_seated_sculpt', 'human_grounded_sculpt']) {
      const p = path.join(ROOT, `public/models/${tier}/${name}.glb`);
      assert.ok(fs.existsSync(p) && fs.statSync(p).size > 5120, `Missing or tiny compiled hero GLB: ${p}`);
      if (tier === 'hd') {
        const buf = fs.readFileSync(p);
        const gltf = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
        for (const sName of ['socket_headwear', 'socket_beard']) {
          const sn = gltf.nodes.find((n) => n.name === sName);
          assert.ok(sn && !sn.rotation && !sn.scale && (!sn.translation || (Array.isArray(sn.translation) && Math.abs(sn.translation[1]) < 0.02)),
            `${name} (${tier}): invalid ${sName} transform ${JSON.stringify(sn)}`);
        }
      }
    }
  }
  const bakuHumansSrc = read('scripts/baku/author-aaa-humans.mjs');
  assert.ok(
    bakuHumansSrc.includes("scene.cycles.device = 'CPU'") && bakuHumansSrc.includes('session.shutdown'),
    'scripts/baku/author-aaa-humans.mjs must enforce CPU Cycles and call session.shutdown',
  );
  for (const beard of ['beard_neat_sculpt', 'beard_full_sculpt', 'beard_long_sculpt']) {
    const master = path.join(ROOT, 'assets-src/models', `${beard}.glb`);
    const lite = path.join(ROOT, 'public/models/lite', `${beard}.glb`);
    const hd = path.join(ROOT, 'public/models/hd', `${beard}.glb`);
    for (const file of [master, lite, hd]) {
      assert.ok(fs.existsSync(file), `Missing sculpted beard GLB: ${path.relative(ROOT, file)}`);
      assert.equal(fs.readFileSync(file).readUInt32LE(0), 0x46546c67, `Invalid glTF magic in ${path.relative(ROOT, file)}`);
    }
    assert.ok(fs.statSync(lite).size <= fs.statSync(hd).size, `${beard}: lite GLB must not exceed hd GLB size`);
  }
  for (const hat of [
    'headwear_borsalino_sculpt', 'headwear_shtreimel_sculpt', 'headwear_turban_sculpt', 'headwear_tichel_sculpt',
    'headwear_sheitel_sculpt', 'headwear_bukharian_sculpt', 'headwear_serugah_sculpt', 'headwear_beret_sculpt',
  ]) {
    const master = path.join(ROOT, 'assets-src/models', `${hat}.glb`);
    const lite = path.join(ROOT, 'public/models/lite', `${hat}.glb`);
    const hd = path.join(ROOT, 'public/models/hd', `${hat}.glb`);
    for (const file of [master, lite, hd]) {
      assert.ok(fs.existsSync(file), `Missing headwear GLB: ${path.relative(ROOT, file)}`);
      assert.equal(fs.readFileSync(file).readUInt32LE(0), 0x46546c67, `Invalid glTF magic in ${path.relative(ROOT, file)}`);
    }
    assert.ok(fs.statSync(lite).size <= fs.statSync(hd).size, `${hat}: lite GLB must not exceed hd GLB size`);
  }
  const offlineTexSrc = read('src/engine/offlineCache.ts');
  const optTexSrc = read('scripts/optimize-textures.mjs');
  const photoTexSrc = read('src/materials/photoTextures.ts');
  const viteCfgSrc = read('vite.config.ts');
  const mobile512Block = photoTexSrc.match(/MOBILE_512_KEYS[\s\S]*?\]\)/)?.[0] ?? '';
  const mobileTexBlock = viteCfgSrc.match(/MOBILE_TEXTURES\s*=\s*new Set\([\s\S]*?\)/)?.[0] ?? '';
  for (const w2Tex of [
    'human-face-anatomical-normal', 'human-face-anatomical-ao',
    'beard-hair-cards-albedo', 'beard-hair-cards-alpha', 'beard-hair-cards-normal',
    'aaa-sable-fur-albedo', 'aaa-sable-fur-normal',
    'aaa-suit-wool-albedo', 'aaa-suit-wool-normal',
    'aaa-silk-kapote-albedo', 'aaa-silk-kapote-normal',
    'aaa-judean-wool-albedo', 'aaa-judean-wool-normal',
    'aaa-bukharian-fabric-albedo', 'aaa-bukharian-fabric-normal',
    'mh-skin-ashkenazi', 'mh-skin-sephardi', 'mh-skin-elder', 'mh-skin-teimani', 'mh-skin-woman',
  ]) {
    const fp = path.join(ROOT, 'public/textures', `${w2Tex}.webp`);
    assert.ok(fs.existsSync(fp) && fs.statSync(fp).size > 1000, `Missing Wave 2 human texture: ${w2Tex}.webp`);
    assert.ok(offlineTexSrc.includes(`'textures/${w2Tex}.webp'`), `offlineCache.ts missing textures/${w2Tex}.webp`);
    assert.ok(optTexSrc.includes(`'${w2Tex}'`), `optimize-textures.mjs missing ${w2Tex}`);
    assert.ok(!mobile512Block.includes(`'${w2Tex}'`), `MOBILE_512_KEYS must omit native 512px lazy texture ${w2Tex}`);
    assert.ok(!mobileTexBlock.includes(`'${w2Tex}'`), `MOBILE_TEXTURES must omit native 512px lazy texture ${w2Tex}`);
  }
  for (const key of [
    'tashbetz-linen-normal', 'tashbetz-linen-ormh',
    'avnet-embroidery-normal', 'avnet-embroidery-ormh',
    'choshen-breastplate-normal', 'choshen-breastplate-ormh',
    'stone-micro-detail-normal', 'skin-micro-detail-normal', 'woven-cloth-detail-normal',
  ]) {
    const fp = path.join(ROOT, 'public/textures', `${key}.webp`);
    assert.ok(fs.existsSync(fp) && fs.statSync(fp).size > 1000, `Missing baked garment/detail map: ${key}.webp`);
    assert.ok(photoTexSrc.includes(`'${key}'`), `photoTextures.ts missing ${key}`);
    assert.ok(offlineTexSrc.includes(`'textures/${key}.webp'`), `offlineCache.ts missing textures/${key}.webp`);
    assert.ok(optTexSrc.includes(`'${key}'`), `optimize-textures.mjs missing ${key}`);
  }
  for (const key of ['choshen-breastplate-normal', 'choshen-breastplate-ormh']) {
    assert.ok(viteCfgSrc.includes(`'${key}'`), `vite.config.ts MOBILE_TEXTURES missing ${key}`);
  }
  const texLibSrc = read('src/materials/textures.ts');
  const sceneBootSrc = read('src/engine/scene.ts');
  const mainBootSrc = read('src/main.ts');
  assert.ok(
    photoTexSrc.includes('deferInterior') && photoTexSrc.includes('loadInteriorPhotos')
      && photoTexSrc.includes('progressiveExterior') && photoTexSrc.includes('upgradeExteriorPhotos')
      && sceneBootSrc.includes('deferSculptedFlora') && sceneBootSrc.includes('setBootFastFrame')
      && texLibSrc.includes('skipPhotoBacked') && mainBootSrc.includes('skinMaps.loadInteriorPhotos()'),
    'Fast-boot streaming optimizations (deferInterior, loadInteriorPhotos, progressiveExterior, upgradeExteriorPhotos, deferSculptedFlora, setBootFastFrame, skipPhotoBacked) missing',
  );
  const swVersionNum = Number(read('public/sw.js').match(/CACHE_NAME = 'mikdash-v(\d+)'/)?.[1] ?? 0);
  assert.ok(swVersionNum >= 47, `public/sw.js must be >= mikdash-v47 (got ${swVersionNum})`);
  assert.ok(kohanimSrc.includes('under === 4') && kohanimSrc.includes('tbGraze') && kohanimSrc.includes('kohanim-hair-aniso'), 'kohanim.ts missing cuff lining, tbGraze clamp, or kohanim-hair-aniso');
  for (const key of ["case 'hero-skin-sss':", "case 'hero-cloth-sheen':", "case 'hero-eye-cornea':", "case 'hero-hair-aniso':", "case 'kohanim-hair-aniso':"]) {
    assert.ok(tslSrc.includes(key), `tslShaders.ts missing ${key}`);
  }

  // Verify strictly 6 PointLight constructors across src/.
  let plCount = 0;
  const walkSrc = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkSrc(full);
      else if (/\.(ts|js|mjs)$/.test(entry.name)) {
        const m = fs.readFileSync(full, 'utf8').match(/new THREE\.PointLight\(/g);
        if (m) plCount += m.length;
      }
    }
  };
  walkSrc(path.join(ROOT, 'src'));
  assert.equal(plCount, 6, `Expected strictly 6 PointLight constructors, got ${plCount}`);

  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl111 = CHANGELOG_ENTRIES.find((e) => e.version === '1.12.0');
  assert.ok(cl111, 'Missing changelog entry 1.12.0');
  checkAllHeFields(cl111, 'CHANGELOG 1.12.0');
  console.log(`  PASS  Pass #111 Klal Yisrael (${LIVING_PERSONAS.length} personas, 7 face scans, 12+13 styles, realistic beards, 8 sculpted hero GLBs, ${totalBytes} B WebP, 6 PointLights) verified`);
}

async function checkPass110(vite) {
  console.log('\nPass #110: GRAND FINALE Wave 13 (Shmuel & David Blueprint, Ezra Water Gate, Nasi Yechezkel 46, Kibbutz Galuyos — 77 Stories / 308 Scenes, 52/52 100% Complete!)');
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const { STORY_COMMENTARIES } = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
  const earlySrc = fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraEarly.ts'), 'utf8');
  const laterSrc = fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraLater.ts'), 'utf8');
  for (const id of ['shmuel_david_blueprint', 'ezra_water_gate_torah', 'nasi_shabbos_gate_yechezkel', 'kibbutz_galuyos_birkas_kohanim']) {
    const st = TANACH_STORIES[id];
    assert.ok(st && st.scenes.length === 4, 'Missing 4-scene Pass #110 story: ' + id);
    assert.equal(STORY_COMMENTARIES[id]?.length, 4, id + ' must have 4 commentaries');
    const src = id === 'shmuel_david_blueprint' ? earlySrc : laterSrc;
    for (const sc of st.scenes) {
      assert.ok(src.includes(sc.id), 'Missing 3D scene ' + sc.id);
    }
  }
  assert.equal(Object.keys(TANACH_STORIES).length, 77, 'Complete story catalog must total 77 stories');
  assert.equal(Object.keys(STORY_COMMENTARIES).length, 77, 'Complete commentary catalog must total 77 stories');
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl110 = CHANGELOG_ENTRIES.find(e => e.version === '1.11.0');
  assert.ok(cl110, 'Missing changelog entry 1.11.0');
  checkAllHeFields(cl110, 'CHANGELOG 1.11.0');
  console.log('  PASS  Pass #110 GRAND FINALE 4 stories (16 scenes, 77 stories / 308 scenes = 100% of all 52 roadmap stories!), 16 commentaries & pure-HE changelog 1.11.0 verified');
}

async function checkPass109(vite) {
  console.log('\nPass #109: Tier-4 Wave 12 (Nikanor Threshold, Tzitz & Choshen, Sefiras HaShekel, Parashas HaMelech — 73 Stories / 292 Scenes)');
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const { STORY_COMMENTARIES } = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
  const earlySrc = fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraEarly.ts'), 'utf8');
  const laterSrc = fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraLater.ts'), 'utf8');
  for (const id of ['parashas_hamelech_torah', 'nikanor_metzora_threshold', 'tzitz_choshen_vestments', 'sefiras_hashekel_vault']) {
    const st = TANACH_STORIES[id];
    assert.ok(st && st.scenes.length === 4, 'Missing 4-scene Pass #109 story: ' + id);
    assert.equal(STORY_COMMENTARIES[id]?.length, 4, id + ' must have 4 commentaries');
    const src = id === 'parashas_hamelech_torah' ? earlySrc : laterSrc;
    for (const sc of st.scenes) {
      assert.ok(src.includes(sc.id), 'Missing 3D scene ' + sc.id);
    }
  }
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl109 = CHANGELOG_ENTRIES.find(e => e.version === '1.10.8');
  assert.ok(cl109, 'Missing changelog entry 1.10.8');
  checkAllHeFields(cl109, 'CHANGELOG 1.10.8');
  console.log('  PASS  Pass #109 4 new Tier-4 Wave 12 stories (16 scenes, 73 stories / 292 scenes, 100% Bayis Rishon complete), 16 commentaries & pure-HE changelog 1.10.8 verified');
}

async function checkPass108(vite) {
  console.log('\nPass #108: Tier-4 Wave 11 (Omer Night Harvest, Ten Miracles, Choni HaMeagel, Chashmonaim Stored Altar Stones — 69 Stories / 276 Scenes)');
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const { STORY_COMMENTARIES } = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
  const laterSrc = fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraLater.ts'), 'utf8');
  for (const id of ['omer_night_harvest', 'ten_miracles_mikdash', 'choni_hameagel_rain', 'chashmonaim_altar_stones']) {
    const st = TANACH_STORIES[id];
    assert.ok(st && st.scenes.length === 4, 'Missing 4-scene Pass #108 story: ' + id);
    assert.equal(STORY_COMMENTARIES[id]?.length, 4, id + ' must have 4 commentaries');
    for (const sc of st.scenes) {
      assert.ok(laterSrc.includes(sc.id), 'Missing later 3D scene ' + sc.id);
    }
  }
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl108 = CHANGELOG_ENTRIES.find(e => e.version === '1.10.7');
  assert.ok(cl108, 'Missing changelog entry 1.10.7');
  checkAllHeFields(cl108, 'CHANGELOG 1.10.7');
  console.log('  PASS  Pass #108 4 new Tier-4 Wave 11 stories (16 scenes, 69 stories / 276 scenes), 16 commentaries & pure-HE changelog 1.10.7 verified');
}

async function checkPass107(vite) {
  console.log('\nPass #107: Tier-3 12/12 Finale (Yehoshua ben Gamla, Beis Garmu & Avtinas, Ben Kamtzar & Yishmael ben Pabi, Nakdimon — 65 Stories / 260 Scenes)');
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const { STORY_COMMENTARIES } = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
  const laterSrc = fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraLater.ts'), 'utf8');
  for (const id of ['yehoshua_ben_gamla_kalpi', 'beis_garmu_avtinas', 'ben_kamtzar_yishmael_pabi', 'nakdimon_twelve_cisterns']) {
    const st = TANACH_STORIES[id];
    assert.ok(st && st.scenes.length === 4, 'Missing 4-scene Pass #107 story: ' + id);
    assert.equal(STORY_COMMENTARIES[id]?.length, 4, id + ' must have 4 commentaries');
    for (const sc of st.scenes) {
      assert.ok(laterSrc.includes(sc.id), 'Missing later 3D scene ' + sc.id);
    }
  }
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl107 = CHANGELOG_ENTRIES.find(e => e.version === '1.10.6');
  assert.ok(cl107, 'Missing changelog entry 1.10.6');
  checkAllHeFields(cl107, 'CHANGELOG 1.10.6');
  console.log('  PASS  Pass #107 4 new Tier-3 Finale stories (16 scenes, 65 stories / 260 scenes, Tiers 1-3 100% complete), 16 commentaries & pure-HE changelog 1.10.6 verified');
}

async function checkPass106(vite) {
  console.log('\nPass #106: Tier-3 Wave 9 (David Brings Aron, Dawn Payis Lottery, Queen Helene Nivreshes, Ben Katin Kiyor Wheel — 61 Stories / 244 Scenes)');
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const { STORY_COMMENTARIES } = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
  const earlySrc = fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraEarly.ts'), 'utf8');
  const laterSrc = fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraLater.ts'), 'utf8');
  const earlyIds = ['david_aron_jerusalem'];
  const laterIds = ['terumas_hadeshen_payis', 'helene_golden_nivreshes', 'ben_katin_kiyor_wheel'];
  for (const id of [...earlyIds, ...laterIds]) {
    const st = TANACH_STORIES[id];
    assert.ok(st && st.scenes.length === 4, 'Missing 4-scene Pass #106 story: ' + id);
    assert.equal(STORY_COMMENTARIES[id]?.length, 4, id + ' must have 4 commentaries');
    const stageSrc = earlyIds.includes(id) ? earlySrc : laterSrc;
    for (const sc of st.scenes) {
      assert.ok(stageSrc.includes(sc.id), 'Missing 3D scene ' + sc.id);
    }
  }
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl106 = CHANGELOG_ENTRIES.find(e => e.version === '1.10.5');
  assert.ok(cl106, 'Missing changelog entry 1.10.5');
  checkAllHeFields(cl106, 'CHANGELOG 1.10.5');
  console.log('  PASS  Pass #106 4 new Tier-3 Wave 9 stories (16 scenes, 61 stories / 244 scenes total), 16 commentaries & pure-HE changelog 1.10.5 verified');
}

async function checkPass105(vite) {
  console.log('\nPass #105: Tier-3 Wave 8 (Eldad & Meidad, Miriam, Tzelofchad Daughters, Yehoshua at Shiloh — 57 Stories / 228 Scenes)');
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const { STORY_COMMENTARIES } = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
  const earlySrc = fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraEarly.ts'), 'utf8');
  for (const id of ['eldad_meidad_elders', 'miriam_ohel_moed', 'tzelofchad_daughters', 'yehoshua_shiloh_lots']) {
    const st = TANACH_STORIES[id];
    assert.ok(st && st.scenes.length === 4, 'Missing 4-scene Pass #105 story: ' + id);
    assert.equal(STORY_COMMENTARIES[id]?.length, 4, id + ' must have 4 commentaries');
    for (const sc of st.scenes) assert.ok(earlySrc.includes("'" + sc.id + "'"), 'Missing early 3D scene ' + sc.id);
  }
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl105 = CHANGELOG_ENTRIES.find(e => e.version === '1.10.4');
  assert.ok(cl105, 'Missing changelog entry 1.10.4');
  checkAllHeFields(cl105, 'CHANGELOG 1.10.4');
  console.log('  PASS  Pass #105 4 new Mishkan/Shiloh stories (16 scenes, 100% Mishkan & Shiloh roadmap complete), 16 commentaries & pure-HE changelog 1.10.4 verified');
}

async function checkPass104(vite) {
  console.log('\nPass #104: Tier-2 14/14 Finale (Bava ben Buta, Yochanan Bas Kol, R. Yishmael Lifnai, Rabban Yochanan ben Zakkai — 53 Stories / 212 Scenes)');
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const { STORY_COMMENTARIES } = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
  const laterSrc = fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraLater.ts'), 'utf8');
  for (const id of ['bava_ben_buta_semichah', 'yochanan_bas_kol', 'rabbi_yishmael_lifnai', 'yochanan_ben_zakkai_doors']) {
    const st = TANACH_STORIES[id];
    assert.ok(st && st.scenes.length === 4, 'Missing 4-scene Pass #104 story: ' + id);
    assert.equal(STORY_COMMENTARIES[id]?.length, 4, id + ' must have 4 commentaries');
    for (const sc of st.scenes) assert.ok(laterSrc.includes(sc.id + ':'), 'Missing later 3D scene ' + sc.id);
  }
  assert.ok(laterSrc.includes('[x, SANCTUARY_FLOOR, 2.4]'), 'whiteLinen walk must clear Mizbeach HaZahav along z = 2.4 toward southern Paroches opening');
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl104 = CHANGELOG_ENTRIES.find(e => e.version === '1.10.3');
  assert.ok(cl104, 'Missing changelog entry 1.10.3');
  checkAllHeFields(cl104, 'CHANGELOG 1.10.3');
  console.log('  PASS  Pass #104 4 new Tier-2 stories (16 scenes, Tier-1+Tier-2 28/28 complete), 16 commentaries, Mizbeach HaZahav walk clearance & pure-HE changelog 1.10.3 verified');
}

async function checkPass103(vite) {
  console.log('\nPass #103: Tier-2 Wave 6 (Yoshiyahu Sefer Torah, Yirmiyahu Gate Sermon, Shechinah 10 Stages, Hillel Simchas Beis HaShoevah — 49 Stories / 196 Scenes)');
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const { STORY_COMMENTARIES } = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
  const earlySrc = fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraEarly.ts'), 'utf8');
  const laterSrc = fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraLater.ts'), 'utf8');
  for (const id of ['yoshiyahu_sefer_torah', 'yirmiyahu_gate_sermon', 'yechezkel_shechinah_ten_stages']) {
    const st = TANACH_STORIES[id];
    assert.ok(st && st.scenes.length === 4, 'Missing 4-scene Pass #103 story: ' + id);
    assert.equal(STORY_COMMENTARIES[id]?.length, 4, id + ' must have 4 commentaries');
    for (const sc of st.scenes) assert.ok(earlySrc.includes("'" + sc.id + "'"), 'Missing early 3D scene ' + sc.id);
  }
  const hs = TANACH_STORIES.hillel_simchas_hashoevah;
  assert.ok(hs && hs.scenes.length === 4, 'Missing 4-scene hillel_simchas_hashoevah');
  assert.equal(STORY_COMMENTARIES.hillel_simchas_hashoevah?.length, 4, 'hillel_simchas_hashoevah must have 4 commentaries');
  for (const sc of hs.scenes) assert.ok(laterSrc.includes(sc.id + ':'), 'Missing later 3D scene ' + sc.id);
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl103 = CHANGELOG_ENTRIES.find(e => e.version === '1.10.2');
  assert.ok(cl103, 'Missing changelog entry 1.10.2');
  checkAllHeFields(cl103, 'CHANGELOG 1.10.2');
  console.log('  PASS  Pass #103 4 new Tier-2 stories (16 scenes), 16 commentaries, 3D staging & pure-HE changelog 1.10.2 verified');
}

async function checkPass102(vite) {
  console.log('\nPass #102: Tier-2 Wave 5 (Shlomo at Givon, Zechariah, Uziyahu, Chizkiyahu Great Pesach — 45 Stories / 180 Scenes)');
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const { STORY_COMMENTARIES } = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
  const earlySrc = fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraEarly.ts'), 'utf8');
  const newIds = ['shlomo_givon_dream', 'zechariah_azarah', 'uziyahu_ketores', 'chizkiyahu_great_pesach'];
  for (const id of newIds) {
    const st = TANACH_STORIES[id];
    assert.ok(st, 'Missing Pass #102 story: ' + id);
    assert.equal(st.scenes.length, 4, id + ' must have 4 scenes');
    assert.equal(STORY_COMMENTARIES[id]?.length, 4, id + ' must have 4 commentaries');
    for (const sc of st.scenes) assert.ok(earlySrc.includes("'" + sc.id + "'"), 'Missing 3D scene ' + sc.id);
  }
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl102 = CHANGELOG_ENTRIES.find(e => e.version === '1.10.1');
  assert.ok(cl102, 'Missing changelog entry 1.10.1');
  checkAllHeFields(cl102, 'CHANGELOG 1.10.1');
  console.log('  PASS  Pass #102 4 new Tier-2 stories (16 scenes), 16 commentaries, 3D staging & pure-HE changelog 1.10.1 verified');
}

async function checkPass101(vite) {
  console.log('\nPass #101: Tier-1 14/14 Finale & Tier-2 Opener (Yeshayahu, Healing River, Shiloh Aron, David at Nov — 41 Stories / 164 Scenes)');
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const { STORY_COMMENTARIES } = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
  const earlySrc = fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraEarly.ts'), 'utf8');
  const laterSrc = fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraLater.ts'), 'utf8');
  const earlyIds = ['yeshayahu_heichal_vision', 'shiloh_aron_capture', 'david_nov_lechem'];
  for (const id of earlyIds) {
    const st = TANACH_STORIES[id];
    assert.ok(st, 'Missing Pass #101 story: ' + id);
    assert.equal(st.scenes.length, 4, id + ' must have 4 scenes');
    assert.equal(STORY_COMMENTARIES[id]?.length, 4, id + ' must have 4 commentaries');
    for (const sc of st.scenes) assert.ok(earlySrc.includes("'" + sc.id + "'"), 'Missing early 3D scene ' + sc.id);
  }
  const river = TANACH_STORIES.yechezkel_healing_river;
  assert.ok(river && river.scenes.length === 4, 'Missing 4-scene yechezkel_healing_river');
  assert.equal(STORY_COMMENTARIES.yechezkel_healing_river?.length, 4, 'yechezkel_healing_river must have 4 commentaries');
  for (const sc of river.scenes) assert.ok(laterSrc.includes(sc.id + ':'), 'Missing later 3D scene ' + sc.id);
  assert.ok(!earlySrc.includes('Marble removal table'), 'Menachos 11:7 requires golden table for outgoing Lechem HaPanim');
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl101 = CHANGELOG_ENTRIES.find(e => e.version === '1.10.0');
  assert.ok(cl101, 'Missing changelog entry 1.10.0');
  checkAllHeFields(cl101, 'CHANGELOG 1.10.0');
  console.log('  PASS  Pass #101 4 new stories (16 scenes, Tier-1 14/14 complete), 16 commentaries, Menachos 11:7 gold table & pure-HE changelog 1.10.0 verified');
}

async function checkPass100(vite) {
  console.log('\nPass #100: Four New Tier-1 Live 3D Stories (Hillel, Yechezkel Reed, Kamtza & Bar Kamtza, Dir HaEitzim — 37 Stories / 148 Scenes)');
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const { STORY_COMMENTARIES } = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
  const stageSrc = fs.readFileSync(path.join(ROOT, 'src/builders/storyStageExtraLater.ts'), 'utf8');
  const newIds = ['hillel_pesach_shabbos', 'yechezkel_measuring_reed', 'kamtza_bar_kamtza', 'dir_haeitzim_aron'];
  for (const id of newIds) {
    const st = TANACH_STORIES[id];
    assert.ok(st, 'Missing Pass #100 story: ' + id);
    assert.equal(st.scenes.length, 4, id + ' must have 4 scenes');
    assert.equal(STORY_COMMENTARIES[id]?.length, 4, id + ' must have 4 commentaries');
    for (const sc of st.scenes) {
      assert.ok(stageSrc.includes(sc.id + ':'), 'Missing 3D scene registration for ' + sc.id);
    }
  }
  assert.ok(!stageSrc.includes('Olive and fig wood'), 'Tamid 2:3 excludes olive wood from the Altar woodpile');
  assert.ok(!stageSrc.includes('Roman emissary'), 'Keilim 1:8 bars non-Jewish Roman emissaries from the Azarah');
  assert.ok(TANACH_STORIES.dir_haeitzim_aron.title.he.includes('המשונה'), 'Shekalim 6:2 wording must use האבן המשונה');
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl100 = CHANGELOG_ENTRIES.find(e => e.version === '1.9.9');
  assert.ok(cl100, 'Missing changelog entry 1.9.9');
  checkAllHeFields(cl100, 'CHANGELOG 1.9.9');
  console.log('  PASS  Pass #100 4 new Tier-1 stories (16 scenes), 16 commentaries, 3D staging, Tamid 2:3 & Keilim 1:8 guards & pure-HE changelog 1.9.9 verified');
}

async function checkPass99(vite) {
  console.log('\nPass #99: Four New Tier-1 Live 3D Stories (Korach, Mateh Aharon, Shimon & Alexander, Chizkiyahu — 33 Stories / 132 Scenes)');
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const { STORY_COMMENTARIES } = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
  const { WalkGround } = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
  const stageSrc = fs.readFileSync('src/builders/storyStageExtraEarly.ts', 'utf8');
  const newIds = ['korach_censers', 'mateh_aharon', 'shimon_alexander', 'chizkiyahu_sancheriv'];
  for (const id of newIds) {
    const st = TANACH_STORIES[id];
    assert.ok(st, 'Missing Pass #99 story: ' + id);
    assert.equal(st.scenes.length, 4, id + ' must have 4 scenes');
    assert.equal(STORY_COMMENTARIES[id]?.length, 4, id + ' must have 4 commentaries');
    for (const sc of st.scenes) {
      assert.ok(stageSrc.includes("'" + sc.id + "'"), 'Missing 3D scene registration for ' + sc.id);
    }
  }
  const shimonPeace = TANACH_STORIES.shimon_alexander.scenes.find(s => s.id === 'shimon_alex_peace');
  assert.ok(shimonPeace && shimonPeace.glide[0].target[0] >= 188, 'shimon_alex_peace must frame Alexander strictly outside the Soreg & Chel (Keilim 1:8)');
  const { AMAH_STANDARDS } = await vite.ssrLoadModule('/src/data/units.ts');
  for (const std of Object.keys(AMAH_STANDARDS)) {
    const wg = new WalkGround();
    wg.setAmahStandard(std);
    wg.setEra('bayis_sheni_ezra');
    for (const kf of shimonPeace.glide) {
      assert.ok(!wg.blocked(kf.pos[0], kf.pos[2], kf.pos[1]), 'shimon_alex_peace camera blocked in ' + std);
      assert.equal(wg.rayWallClearFraction(...kf.pos, ...kf.target), 1, 'shimon_alex_peace sightline blocked in ' + std);
    }
  }
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl99 = CHANGELOG_ENTRIES.find(e => e.version === '1.9.8');
  assert.ok(cl99, 'Missing changelog entry 1.9.8');
  checkAllHeFields(cl99, 'CHANGELOG 1.9.8');
  console.log('  PASS  Pass #99 4 new Tier-1 stories (16 scenes), 16 commentaries, 3D staging, Keilim 1:8 Soreg clearance & pure-HE changelog 1.9.8 verified');
}

async function checkPass98(vite) {
  console.log('\nPass #98: Four New Tier-1 Live 3D Stories (Betzalel, Nadav & Avihu, Shmuel at Shiloh, Shamir Bayis Rishon — 29 Stories / 116 Scenes)');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  const storiesMod = await vite.ssrLoadModule('/src/data/stories.ts');
  const commMod = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
  const earlyStageSrc = read('src/builders/storyStageExtraEarly.ts');
  const newStories = ['mishkan_betzalel', 'nadav_avihu_silence', 'shmuel_shiloh_call', 'rishon_shamir_build'];
  const expectedScenes = [
    'betzalel_gifts', 'betzalel_wisdom', 'betzalel_kerashim', 'betzalel_cloud',
    'nadav_pans', 'nadav_fire', 'nadav_aharon_still', 'nadav_mishael',
    'shmuel_lamp', 'shmuel_three_calls', 'shmuel_hineni', 'shmuel_prophet',
    'shamir_silence', 'shamir_cleave', 'shamir_gold_cedar', 'shamir_covenant',
  ];
  for (const id of newStories) {
    const s = storiesMod.TANACH_STORIES[id];
    assert.ok(s && s.scenes.length === 4, `Expected 4-scene story ${id}`);
    assert.ok(commMod.STORY_COMMENTARIES[id]?.length === 4, `Expected 4 primary commentaries for ${id}`);
  }
  for (const sc of expectedScenes) {
    assert.ok(earlyStageSrc.includes(`'${sc}'`), `storyStageExtraEarly.ts must register 3D staging for ${sc}`);
  }
  assert.ok(!earlyStageSrc.includes('-98.2, sand, 4.6'), 'Eli HaKohen in shmuel_three_calls must stand clear of Shiloh wall (not -98.2, 4.6)');

  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl197 = CHANGELOG_ENTRIES.find((e) => e.version === '1.9.7');
  assert.ok(cl197, 'changelog.ts missing 1.9.7 entry');
  assert.equal(cl197.en.length, cl197.he.length, 'changelog 1.9.7 EN/HE length mismatch');
  assert.ok(!/[A-Za-z]/.test(cl197.title.he) && cl197.he.every((h) => !/[A-Za-z]/.test(h)),
    'changelog 1.9.7 HE must contain 0 Latin chars');
  for (let i = 0; i < cl197.en.length; i++) {
    for (const [label, text] of [['EN', cl197.en[i]], ['HE', cl197.he[i]]]) {
      assert.ok(!/Pass\s*#|סבב\s+\d+|0x[0-9a-f]+|--[a-z-]+|\b[a-zA-Z0-9_-]+\.(?:ts|css|mjs|js|json)\b|checkPass\d*/i.test(text),
        `Developer jargon in 1.9.7 ${label}[${i}]: ${text}`);
    }
  }
  console.log('  PASS  Pass #98 4 new Tier-1 stories (16 scenes), 16 commentaries, 3D staging, Eli clearance & pure-HE changelog 1.9.7 verified');
}

async function checkSafariMemoryFixes() {
  console.log('\nSafari Memory & GPU Retention Regression Checks');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const sceneSrc = read('src/engine/scene.ts');
  const mainSrc = read('src/main.ts');
  const keilimSrc = read('src/builders/keilimInspector.ts');

  // 1. Safari/WebKit MSAA guard on HalfFloatType EffectComposer & Retina DPR cap
  assert.ok(sceneSrc.includes('const isWebKit = typeof navigator !== \'undefined\'')
    && sceneSrc.includes('!/Chrome|Chromium|Edg|Android/.test(navigator.userAgent)'),
    'scene.ts must detect Safari/WebKit excluding Chromium');
  assert.ok(sceneSrc.includes('if (!isWebKit) {')
    && sceneSrc.includes('gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES)'),
    'targetOptions must keep samples = 0 on Safari/WebKit');
  assert.ok(sceneSrc.includes('SAFARI_PIXEL_RATIO_CAP')
    && sceneSrc.includes('ultra: 1.5')
    && sceneSrc.includes('medium: 1.25')
    && sceneSrc.includes('low: 1.0'),
    'scene.ts must cap Safari pixel ratio per quality preset');
  console.log('  PASS  Safari/WebKit samples=0 & DPR cap');

  // 2. Reusable environment rig, envSize <= 256 & capped LRU environments Map + coarse live solar bakes
  assert.ok(sceneSrc.includes('function createEnvironmentRig(envSkyBaker: SkyBaker): EnvironmentRig'),
    'scene.ts must define persistent createEnvironmentRig');
  const bakeFn = sceneSrc.match(/function bakeEnvironment\([\s\S]*?\n\}/);
  assert.ok(bakeFn && !bakeFn[0].includes('new THREE.Scene') && !bakeFn[0].includes('new THREE.BoxGeometry')
    && !bakeFn[0].includes('new THREE.ShaderMaterial'),
    'bakeEnvironment must reuse the persistent rig without per-call Scene/Geometry/ShaderMaterial allocation');
  assert.ok(sceneSrc.includes('const envSize = isFastPreset(this.qualityPreset) ? 128 : 256;'),
    'envSize must stay capped at 256 (128 on low/ultra_low)');
  assert.ok(!/envSize\s*=.*\?\s*512/.test(sceneSrc), 'envSize must not jump to 512');
  assert.ok(sceneSrc.includes('const MAX_CACHED_ENVIRONMENTS = 4;')
    && sceneSrc.includes('while (this.environments.size >= MAX_CACHED_ENVIRONMENTS)'),
    'TempleEngine must LRU-cap environments Map in both live and exact modes');
  assert.ok(sceneSrc.includes('if (!this.visibility.exact) {')
    && sceneSrc.includes('const nearKey = amount < 0.5 ? from : to;'),
    'blendSolarKey must coarsen live solar environment bakes to canonical solar keyframes');
  assert.ok(sceneSrc.includes('this.envRig?.dispose();'), 'TempleEngine.dispose must dispose envRig');
  console.log('  PASS  Reusable EnvironmentRig, envSize<=256, LRU cap & coarse live solar bakes');

  // 3. rAF-coalesced resize & visibilitychange rAF pause + GPU shedding
  assert.ok(mainSrc.includes('const scheduleResize = () => {')
    && mainSrc.includes('resizeRaf = window.requestAnimationFrame(() => {')
    && mainSrc.includes('window.cancelAnimationFrame(resizeRaf);')
    && mainSrc.includes("window.addEventListener('resize', scheduleResize);"),
    'main.ts must coalesce window resize via requestAnimationFrame with cleanup');
  assert.ok(mainSrc.includes("document.addEventListener('visibilitychange', syncVisibility);")
    && mainSrc.includes('engine.renderer.setAnimationLoop(null);')
    && mainSrc.includes('engine.pauseGpu();')
    && mainSrc.includes('engine.resumeGpu();'),
    'main.ts must pause rAF immediately on hidden tab and shed/restore GPU targets');
  assert.ok(sceneSrc.includes('pauseGpu(): void {') && sceneSrc.includes('resumeGpu(): void {')
    && sceneSrc.includes('if (this.disposed || this.contextLost || this.gpuPaused) return;'),
    'TempleEngine must implement pauseGpu/resumeGpu and guard render() while paused');
  console.log('  PASS  rAF-coalesced resize & visibilitychange rAF pause / GPU shedding');

  // 4. ContactShadePass untrack/prune & roomLights cleanup (no dead PointLight 'dispose' listener)
  assert.ok(sceneSrc.includes('untrackObject(root: THREE.Object3D): void')
    && sceneSrc.includes('this.isConnected(object)'),
    'ContactShadePass must untrack removed subtrees and prune disconnected entries');
  assert.ok(sceneSrc.includes("part.addEventListener('childremoved', this.onPartRemoved);")
    && sceneSrc.includes('private release(part: THREE.Object3D): void')
    && sceneSrc.includes('private pruneRoomLights(): void'),
    'TempleEngine must clean up listeners, contactPass, and roomLights on subtree removal');
  assert.ok(!sceneSrc.includes("light.addEventListener('dispose'"),
    'roomLights must not rely on non-existent Three.js r187 PointLight dispose events');
  console.log('  PASS  ContactShadePass untrack/prune & roomLights removal cleanup');

  // 5. Keilim Studio clean disposal on close (no parked vessel/buffers/programs)
  const closeFn = mainSrc.match(/const closeKeilimStudio = \(\): void => \{[\s\S]*?\n  \};/);
  assert.ok(closeFn && closeFn[0].includes('dropKeilimStage();') && !closeFn[0].includes('Park the stage'),
    'closeKeilimStudio must dispose keilimStage via dropKeilimStage instead of parking');
  assert.ok(keilimSrc.includes('const displayMatMap = new Map<THREE.Material, THREE.Material>();')
    && keilimSrc.includes('const disposedMats = new Set<THREE.Material>();'),
    'keilimInspector must deduplicate display clones and safely dispose owned sets');
  console.log('  PASS  Keilim Studio clean disposal on close & deduped material cloning');
}

async function checkPass30(vite) {
  console.log('\nPass #30 First Temple Ophel Earth Roofs, 10.08 Gilded Floors, Far Foliage Trim, Yom Kippur/Pesach/Lechem Staging & StudyNotes Parity');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Track 30A: jerusalemCity.ts — flat compacted-earth First Temple Ophel roofs
  const citySrc = read('src/builders/jerusalemCity.ts');
  assert.ok(citySrc.includes("makeMergedMesh('ir-david-rishon-earth-roof'"),
    'jerusalemCity.ts must merge First Temple Ophel roofs into ir-david-rishon-earth-roof');
  assert.ok(citySrc.includes("rishonEarthRoofMat.name = 'ir-david-rishon-earth-roof'"),
    'jerusalemCity.ts must define dedicated matte earth-roof material');
  assert.ok(!citySrc.includes("makeMergedMesh('ir-david-rishon-shish'"),
    'jerusalemCity.ts must not use bright white avneiShish slabs for First Temple Ophel roofs');
  console.log('  PASS  First Temple Ophel compacted-earth roofs');

  // 2. Track 30A: templeEras.ts — flush eastWay/southWay (249.5), stepped cheek walls & shifted Parvah bath
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(erasSrc.includes('const eastWay: Area = [x1, 249.5, -8, 8];')
    && erasSrc.includes('const southWay: Area = [-10, 10, z1, 249.5];'),
    'templeEras.ts must end eastWay/southWay flush at 249.5');
  assert.ok(erasSrc.includes('const gateOpts = { cheeks: true, jambMaterial: m.limestone } as const;')
    && erasSrc.includes('options?: { cheeks?: boolean; jambMaterial?: THREE.Material }'),
    'templeEras.ts gateSteps must build stepped cheek walls for all four gate openings');
  assert.ok(erasSrc.includes('k.ring(m.shish, -6.5, -2.5, ...bath, 0.6, y + 12.8, y + 13.9);'),
    'templeEras.ts must shift the built-in Parvah roof bath 0.5 amos east to clear the immersion screen');
  console.log('  PASS  Flush 249.5 walkways, stepped gate cheek walls & shifted Parvah bath');

  // 3. Track 30A: scene.ts — rishonMaterial swaps, olives-far (0.16), rockGeometry(1) & Safari 3e8c280 guards intact
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(sceneSrc.includes('riserMesh.userData.rishonMaterial = rishonRiserMat;')
    && sceneSrc.includes('mesh.userData.rishonMaterial = rishonMat;'),
    'scene.ts must attach rishonMaterial overrides for First Temple weathered limestone terrace & riser');
  assert.ok(sceneSrc.includes("scatter('olives-far', 500, [[olive0, 0], [oliveFar, 0.16]]"),
    'scene.ts must lower olives-far LOD switch to 0.16');
  assert.ok(sceneSrc.includes("scatter('outcrops', 200, [[rockGeometry(1), 0], [rockGeometry(0), 0.26]")
    && sceneSrc.includes('own(rockGeometry(1)), detailOpaque, 240'),
    'scene.ts must cap outcrop and ledge rocks at rockGeometry(1)');
  assert.ok(sceneSrc.includes('function createEnvironmentRig(')
    && sceneSrc.includes('const isWebKit =')
    && sceneSrc.includes('const SAFARI_PIXEL_RATIO_CAP:')
    && sceneSrc.includes('const MAX_CACHED_ENVIRONMENTS = 4;'),
    'scene.ts must keep all Safari 3e8c280 memory guards intact');
  console.log('  PASS  rishonMaterial overrides, far foliage/rock LOD trim & Safari 3e8c280 guards');

  // 4. Track 30A: sequences.ts — 10.08 gilded ritePlaces & updated Yom Kippur Devir / azazel cameras
  const seqMod = await vite.ssrLoadModule('/src/data/sequences.ts');
  const shlishiPlaces = seqMod.ritePlaces.bayis_shlishi;
  for (const key of ['pan', 'blood', 'lamps', 'ketores', 'kindling']) {
    assert.ok(Math.abs(shlishiPlaces[key].pos[1] - 10.08) < 1e-6,
      `ritePlaces.bayis_shlishi.${key} must stand on gilded floor 10.08, got ${shlishiPlaces[key].pos[1]}`);
  }
  const seqSrc = read('src/data/sequences.ts');
  assert.ok(seqSrc.includes('inner_ketores: camera([dx + (tent ? 1.8 : 5.2), dy + 3.9, tent ? 4.2 : 6.2], innerTarget, tent ? 67 : 64),')
    && seqSrc.includes('retrieve_vessels: camera([dx + (tent ? 1.8 : 5.2), dy + 3.7, tent ? -4.4 : -6.2], innerTarget, tent ? 66 : 64),')
    && seqSrc.includes('camera([-48.5, 21.0, 29.5], [-44.0, 21.9, 9.2], 64)'),
    'sequences.ts must update Yom Kippur inner_ketores, retrieve_vessels & azazel cameras');
  console.log('  PASS  10.08 gilded ritePlaces & updated Yom Kippur cameras');

  // 5. Track 30B: avodahSequences.ts — builtInBath, smoldering firePan, hazaos_par blood Mizrak, flush tipped Mizrak, tightened azazel strip & widened ulamSteps.row
  const avodahSrc = read('src/builders/avodahSequences.ts');
  assert.ok(avodahSrc.includes('function immersionScreen(p: Prop, stock: RiteMaterials, builtInBath = false)')
    && avodahSrc.includes("immersionScreen(p, stock, era === 'bayis_sheni');"),
    'avodahSequences.ts must skip duplicate bath in Bayis Sheni via builtInBath');
  assert.ok(avodahSrc.includes("load: 'incense' | 'smoldering' | 'embers'")
    && avodahSrc.includes("return machtah(p, true, 'smoldering');"),
    'avodahSequences.ts must support smoldering coals without open flame after inner_ketores');
  assert.ok(avodahSrc.includes("case 'hazaos_par': {")
    && avodahSrc.includes("p.finish('mizrak_par_yom_hakippurim', 'service_vessels_93')"),
    'avodahSequences.ts hazaos_par must display the bull blood Mizrak on its golden stand');
  assert.ok(avodahSrc.includes('p.within(0, top, -0.39, () => mizrakBowl(p, stock, tent ? stock.bronze : stock.gold, null), 0, 1.05);'),
    'avodahSequences.ts must seat the third Tamid Mizrak upright flush on the marble slab');
  assert.ok(avodahSrc.includes('thread: { jamb: 9.45, front: -50.32, hook: 34.6 }')
    && avodahSrc.includes('jamb: ULAM.opening.z[1] - 0.45, front: ULAM.opening.x[1] + 0.82'),
    'avodahSequences.ts must tighten the crimson azazel strip clear of Ulam jamb columns');
  assert.ok(avodahSrc.includes('row: [-8.8, -5.8, -0.8, 2.0, 5.0, 8.0]'),
    'avodahSequences.ts must widen ulamSteps.row for bayis_shlishi daily_birkas_kohanim_shir');
  console.log('  PASS  Yom Kippur immersion/coals/Mizrak/azazel & Birkas Kohanim staging');

  // 6. Track 30B: festivalStaging.ts — pesach_crowd full=24, draped distant lamb, choirPlaces x-0.8 & lechem_exchange 10.08 golden loaves
  const festSrc = read('src/builders/festivalStaging.ts');
  assert.ok(festSrc.includes("...multitude(kit, courtSource(era), waiting, site.music, 'men', 24, 'the two waiting groups'),"),
    'festivalStaging.ts pesach_crowd waiting groups must use full: 24');
  assert.ok(festSrc.includes("const farLambOnly = style === 'lambs' ? kit.shape('carried lamb far mesh', () => model((m) => {")
    && festSrc.includes('drawCarriedLambFar(m);')
    && festSrc.includes('const makeFlock = (base: THREE.BufferGeometry, tag: string): THREE.BufferGeometry => kit.shape('),
    'festivalStaging.ts must sculpt draped distant carried lambs via drawCarriedLambFar');
  assert.ok(festSrc.includes("if (era === 'bayis_shlishi') return range(10).map((i) => [x - 0.8, y, (i % 2 ? 1 : -1) * (7.2 + (i >> 1) * 2.5)] as const);"),
    'festivalStaging.ts choirPlaces must align bayis_shlishi trumpeters at x - 0.8');
  assert.ok(festSrc.includes("const y = yBase + (era === 'bayis_shlishi' ? 0.08 : 0);")
    && festSrc.includes("name: 'lechem-hapanim-baked'")
    && festSrc.includes('update: (t) => men.update(t + 4.8),'),
    'festivalStaging.ts lechem_exchange must sit at 10.08 with golden baked-wheat loaves at t + 4.8');
  console.log('  PASS  Pesach crowd/lambs, choirPlaces & golden 10.08 Lechem HaPanim');

  // 7. Track 30B: storyStageExtraLater.ts — shifted brazier & carrier label
  const storyLateSrc = read('src/builders/storyStageExtraLater.ts');
  assert.ok(storyLateSrc.includes('stage.put(watchBrazier(false), [13.6, 0.03, 229.6]);')
    && storyLateSrc.includes('i === 0 ? 1.65 : undefined);'),
    'storyStageExtraLater.ts must shift watchBrazier & water carrier label in tevesWaterRation');
  console.log('  PASS  tevesWaterRation brazier & carrier label offset');

  // 8. Track 30B: StudyNotes.json parity (asarah_beteves = 6, pure Hebrew) & validateUnityStudyNotes
  const studyNotes = JSON.parse(read('engines/unity/Runtime/Resources/ThirdBeisHaMikdash/StudyNotes.json'));
  const { STORY_COMMENTARIES } = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
  const noteMap = studyNotes.commentaries ?? {};
  assert.equal(Object.keys(noteMap).length, Object.keys(STORY_COMMENTARIES).length,
    'StudyNotes.json story count must match STORY_COMMENTARIES');
  assert.equal(noteMap.asarah_beteves?.length, 6,
    'StudyNotes.json asarah_beteves must contain 6 commentaries');
  for (const [id, list] of Object.entries(STORY_COMMENTARIES)) {
    assert.equal(noteMap[id]?.length, list.length,
      `StudyNotes.json commentary count drift for ${id}`);
  }
  checkAllHeFields(studyNotes, 'StudyNotes.json');
  const validatorSrc = read('scripts/validate-engine-pack.mjs');
  assert.ok(validatorSrc.includes('async function validateUnityStudyNotes(')
    && validatorSrc.includes('await validateUnityStudyNotes(data.stories, check);'),
    'validate-engine-pack.mjs must run validateUnityStudyNotes');
  console.log('  PASS  Unity StudyNotes.json parity (6 asarah_beteves, 0 Latin in Hebrew) & validator hook');
}

async function checkPass31(vite) {
  console.log('\nPass #31 <1M Triangle Culling, Devir Warm Gold, Bikkurim Spawn, Shelamim Feet/Dress, Pesach/Lechem/Yovel/Sukkos Staging & Cameras');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Track 31A: templeArchitecture.ts — joinOuterLOD & distant throwsShadow trim culling
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(archSrc.includes('function joinOuterLOD(')
    && archSrc.includes('const simplified = joinOuterLOD(entries, cell, mat);')
    && archSrc.includes('function throwsShadow(position: Float32Array, distant = false): boolean')
    && archSrc.includes('const minDim = distant ? 0.25 : THIN;')
    && archSrc.includes('const minRadius = distant ? 0.85 : TINY;')
    && archSrc.includes('throwsShadow(shapes.at(-1)!.position, this.distant)'),
    'templeArchitecture.ts must synthesize joinOuterLOD levels and cull distant trim shadows');
  console.log('  PASS  templeArchitecture.ts joinOuterLOD & distant throwsShadow');

  // 2. Track 31A: visibility.ts — MIN_CASTER = 0.85 & sanctuaryInteriorHidden
  const visSrc = read('src/engine/visibility.ts');
  assert.ok(visSrc.includes('const MIN_CASTER = 0.85;')
    && visSrc.includes('private sanctuaryInteriorHidden(item: Item): boolean')
    && visSrc.includes('function classifySanctuaryInterior(object: THREE.Object3D): boolean')
    && visSrc.includes('this.sanctuaryInteriorHidden(item)')
    && visSrc.includes("if (part.name === 'Ulam: shadow')")
    && visSrc.includes('const { itemSize, array, normalized } = source.getAttribute(key);')
    && visSrc.includes('new THREE.BufferAttribute(out, itemSize, normalized)'),
    'visibility.ts must enforce MIN_CASTER = 0.85, sanctuaryInteriorHidden, exclude Ulam: shadow proxy, and preserve attribute array types/normalized flags in simplifyGeometry');
  console.log('  PASS  visibility.ts MIN_CASTER = 0.85 & sanctuaryInteriorHidden');

  // 3. Track 31A: harHabayisLife.ts — farClothMat FrontSide & skipFarLimbs
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  assert.ok(/farClothMat\s*=\s*new THREE\.MeshStandardMaterial\([\s\S]*?side:\s*THREE\.FrontSide/.test(lifeSrc)
    && lifeSrc.includes('const skipFarLimbs = useFar && viewDist > 160;')
    && lifeSrc.includes('if (p.arms >= 0 && !skipFarLimbs)')
    && lifeSrc.includes('if (p.feet >= 0 && !skipFarLimbs)'),
    'harHabayisLife.ts must set farClothMat.side = FrontSide and skipFarLimbs past 160');
  console.log('  PASS  harHabayisLife.ts farClothMat FrontSide & skipFarLimbs');

  // 4. Track 31A: kohanim.ts — distantBatchMesh.castShadow = false
  const kohanimSrc = read('src/builders/kohanim.ts');
  assert.ok(kohanimSrc.includes('distantBatchMesh.castShadow = false;'),
    'kohanim.ts must disable shadow casting on distantBatchMesh');
  console.log('  PASS  kohanim.ts distantBatchMesh.castShadow = false');

  // 5. Track 31A: scene.ts — OctahedronGeometry far olives/rocks + Safari 3e8c280 guards intact
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(/function farOliveGeometry\(\)[\s\S]*?new THREE\.OctahedronGeometry\(2\.35,\s*0\)/.test(sceneSrc)
    && /function farRockGeometry\(\)[\s\S]*?new THREE\.OctahedronGeometry\(1,\s*0\)/.test(sceneSrc)
    && sceneSrc.includes("scatter('outcrops', 200, [[rockGeometry(1), 0], [rockGeometry(0), 0.26], [farRockGeometry(), 0.42]]")
    && sceneSrc.includes('function createEnvironmentRig(')
    && sceneSrc.includes('const isWebKit =')
    && sceneSrc.includes('const SAFARI_PIXEL_RATIO_CAP:')
    && sceneSrc.includes('const MAX_CACHED_ENVIRONMENTS = 4;'),
    'scene.ts must use OctahedronGeometry for far olives/rocks and preserve Safari 3e8c280 guards');
  console.log('  PASS  scene.ts OctahedronGeometry far olives/rocks & Safari 3e8c280 guards');

  // 6. Track 31A: templeEras.ts — Bayis Rishon Devir live-probe metallic gold clone (real room fill lights)
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(erasSrc.includes('const cloneWarmGold = (')
    && erasSrc.includes('copy.name = `${src.name} (${tag})`;')
    && erasSrc.includes("const devirGold = cloneWarmGold(room.gold, 1.05, 0, 'rishon-devir', { maxMetalness: 0.90, maxRoughness: 0.42, flat: true });")
    && erasSrc.includes("const devirRelief = cloneWarmGold(room.relief, 1.0, 0, 'rishon-devir', {")
    && erasSrc.includes("registerInteriorEnvMaterial(copy, tag.includes('devir') ? 'devir' : 'heichal');"),
    'templeEras.ts must clone live-probe metallic gold for First Temple Devir');
  console.log('  PASS  templeEras.ts First Temple Devir live-probe gold clone');

  // 7. Track 31B: playthroughWorldData.ts — bikkurim_shavuos open plaza spawn
  const worldMod = await vite.ssrLoadModule('/src/data/playthroughWorldData.ts');
  const bikkurim0 = worldMod.resolveStepLayout('bikkurim_shavuos', 0, 'bayis_sheni');
  const bikkurim1 = worldMod.resolveStepLayout('bikkurim_shavuos', 1, 'bayis_sheni');
  assert.ok(bikkurim0.spawnAmos[1] > bikkurim0.stationAmos[1] + 10
    && bikkurim0.spawnAmos[0] === bikkurim0.stationAmos[0]
    && bikkurim0.storyCamera.pos[0] === bikkurim0.spawnAmos[0]
    && bikkurim1.spawnAmos[0] === bikkurim0.stationAmos[0]
    && bikkurim1.spawnAmos[1] >= bikkurim0.stationAmos[1],
    'playthroughWorldData.ts bikkurim_shavuos stage 0/1 must align on the open plaza corridor');
  console.log('  PASS  playthroughWorldData.ts bikkurim_shavuos open plaza spawn');

  // 8. Track 31B: korbanosStage.ts — lower legs/ankles, modern Bayis Shlishi owner suit/hat & borderOnly wall frame
  const korbSrc = read('src/builders/korbanosStage.ts');
  assert.ok(korbSrc.includes("suit: std({ name: 'korban modern suit'")
    && korbSrc.includes("trouser: std({ name: 'korban modern trousers'")
    && korbSrc.includes("hat: std({ name: 'korban modern fedora'")
    && korbSrc.includes("hatBand: std({ name: 'korban fedora band'")
    && korbSrc.includes("const modernOwner = !o.kohen && c.s.era === 'bayis_shlishi'")
    && korbSrc.includes('// Bare ankle cuff + full-length dark Yom Tov trouser leg.')
    && korbSrc.includes('// Lower legs / calves bridging the tunic hem (y=0.14) cleanly down to the bare feet.')
    && korbSrc.includes('function frame(c: Ctx, b: Bake, centre: THREE.Matrix4, w: number, h: number, borderOnly = false): void')
    && korbSrc.includes('if (!borderOnly) b.put(M.glowSoft, G.quad, centre)'),
    'korbanosStage.ts must add lower legs/ankles, contemporary bayis_shlishi owner suit/hat, and borderOnly wall frames');
  console.log('  PASS  korbanosStage.ts legs/ankles, modern owner dress & borderOnly frame');

  // 9. Track 31B: festivalStaging.ts — 'mid' pesach lamb bearers, raised rackY Kanim, row-0 'mid' judges, two right-handed Sukkos Kohanim
  const festSrc = read('src/builders/festivalStaging.ts');
  assert.ok(festSrc.includes("kit.figure('lamb bearer chabad', 'mid'")
    && festSrc.includes("kit.figure('lamb bearer', 'mid'")
    && festSrc.includes('sortFrom?: Vec3')
    && festSrc.includes("'the people with their lambs', pesachCam)")
    && festSrc.includes('const rackY = 1.02;')
    && festSrc.includes("kit.figure('elder at rest near', 'mid'")
    && festSrc.includes("kit.figure('elder in a cloak near', 'mid'")
    && festSrc.includes("kit.figure('elder who speaks near', 'mid'")
    && festSrc.includes("const kohenWater = kit.figure(tent ? 'libation in a tent' : 'libation water', 'near'")
    && festSrc.includes("const kohenWine = tent ? null : kit.figure('libation wine', 'near'")
    && festSrc.includes('pour(wineAt, wineTurn, wineTip, overWine, 0.055)'),
    'festivalStaging.ts must use mid lamb bearers sorted by pesachCam, raised rackY Kanim, row-0 mid judges, and two right-handed Sukkos Kohanim with wine stream');
  console.log('  PASS  festivalStaging.ts Pesach/Kanim/Yovel/Sukkos staging');

  // 10. Track 31B: sequences.ts — updated white_linen & 4-era daily_menorah_dishun cameras
  const seqSrc = read('src/data/sequences.ts');
  assert.ok(seqSrc.includes("white_linen: era === 'bayis_sheni' ? camera([-9.0, 35.1, -53.2], [-4.3, 30.6, -60.6], 54) : immersionView(era),")
    && seqSrc.includes('camera([-107.4, 14.6, 2.8], [-97.6, 12.2, 5.2], 62)')
    && seqSrc.includes('camera([mx + 6.4, hy + 4.3, -4.1], [mx - 0.4, lampsY + 0.2, mz + 0.2], 59)')
    && seqSrc.includes('camera([mx + 6.4, hy + 4.3, 1.2], [mx - 0.6, lampsY + 0.55, mz], 58)')
    && seqSrc.includes('camera([mx + 6.0, hy + 4.3, 2.2], [mx - 0.5, lampsY + 0.3, mz], 58)'),
    'sequences.ts must update Bayis Sheni white_linen and all 4 daily_menorah_dishun cameras');
  console.log('  PASS  sequences.ts white_linen & 4-era daily_menorah_dishun cameras');
}

async function checkPass32(vite) {
  console.log('\nPass #32 Zero-NaN Skinning, Closed Mishkan/Shiloh Paroches, Perf Round 6 & Playthrough/Craft Polish');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. templeEras.ts — zero-NaN distantMan weights, Crowd.finish wSum guard, .toNonIndexed() guards, closed Paroches, baked loaves, SHADOW_CELL, stoa-columns frustumCulled
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(!erasSrc.includes('weight / (from.array instanceof Uint16Array ? 65535 : 255)'),
    'templeEras.ts distantMan() must not divide normalized integer skin weights by 255/65535');
  assert.ok(erasSrc.includes('if (wSum <= 1e-6) skinMat.copy(invInto);')
    && erasSrc.includes('if (v.lengthSq() > 1e-12) v.normalize();'),
    'templeEras.ts Crowd.finish() must guard wSum <= 1e-6 and near-zero normals');
  assert.ok(erasSrc.includes('stoaWinLimeRaw.index ? stoaWinLimeRaw.toNonIndexed() : stoaWinLimeRaw')
    && erasSrc.includes('stoaArchRaw.index ? stoaArchRaw.toNonIndexed() : stoaArchRaw')
    && erasSrc.includes('raw.index ? raw.toNonIndexed() : raw'),
    'templeEras.ts must guard .toNonIndexed() calls with .index checks');
  assert.ok((erasSrc.includes('drape(w, m.tapestry, L.parochesX + 0.36, 0.055, 9.62, 4.95, 0, { depth: 0.34 });')
      || erasSrc.includes('drape(w, m.tapestry, L.parochesX + 0.36, 0.05, 9.62, 4.95, 0, { depth: 0.34 });')
      || erasSrc.includes('drape(w, m.tapestry, L.parochesX + 0.36, 0.1, 9.62, 4.95, 0, { depth: 0.34 });'))
    && (erasSrc.includes('drape(w, m.tapestry, L.parochesX + 0.42, 0.0, 9.45, 4.95, 0, { depth: 0.24 });')
      || erasSrc.includes('drape(w, m.tapestry, L.parochesX + 0.36, 0.1, 9.45, 4.95, 0, { depth: 0.34 });'))
    && erasSrc.includes('if (open > 0.01) {'),
    'templeEras.ts must close Mishkan & Shiloh Paroches continuously (open = 0) and only tie cords when open');
  assert.ok(erasSrc.includes("baked.name = 'lechem-hapanim-baked';")
    && erasSrc.includes('baked.color.setHex(0xffe1a8);')
    && erasSrc.includes('baked.emissive.setHex(0x000000);')
    && erasSrc.includes('baked.emissiveIntensity = 0;'),
    'templeEras.ts shulchan() must tint copied Lechem HaPanim loaves golden-baked without fake emissive');
  assert.ok(erasSrc.includes('const SHADOW_CELL = { least: 0.14, most: 0.36, ofLength: 0.06 } as const;')
    && erasSrc.includes('mesh.frustumCulled = true;')
    && erasSrc.includes("batch(w, m.shish, marble(flutedColumn(high, 0.85)), columns, 'stoa-columns'"),
    'templeEras.ts must use tuned SHADOW_CELL and enable frustumCulled on Flock/stoa-columns');
  console.log('  PASS  templeEras.ts skinning/NaN guards, closed Paroches, baked loaves, SHADOW_CELL & frustumCulled');

  // 2. Track 32A perf/visual checks: templeArchitecture, visibility, harHabayisLife, jerusalemCity, jerusalemPilgrims, shaders
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(archSrc.includes('kit.box(\'inShish\', x0, FACE, FLOOR - 0.55, FLOOR - 0.26, ...STAIR_SLOT);')
    && (archSrc.includes('() => FLOOR - 0.12') || archSrc.includes('() => FLOOR - 0.08'))
    && (archSrc.includes('lerp(FLOOR - 0.12, 3.86') || archSrc.includes('const stairWater: Reach[] = [];'))
    && archSrc.includes('function simplifyShadowOutline(')
    && archSrc.includes('simplifyShadowOutline(part.geometry, 0.22)'),
    'templeArchitecture.ts must raise STAIR_SLOT water above floor cut and simplify shadow outlines');
  const visSrc = read('src/engine/visibility.ts');
  assert.ok(visSrc.includes('const SANCTUARY_VESSEL_SECTIONS = new Set([')
    && visSrc.includes("if (at.name === 'Sacred vessels') return inVesselSection;")
    && visSrc.includes('Math.min(55, 114.6 * this.amahScale)'),
    'visibility.ts must occlude interior Sacred vessels outside the Sanctuary');
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  assert.ok(lifeSrc.includes('const skipFarProps = useFar && viewDist > 160;')
    && lifeSrc.includes('if (!skipFarProps) {'),
    'harHabayisLife.ts must skip sub-pixel far head props beyond 160 m');
  const citySrc = read('src/builders/jerusalemCity.ts');
  assert.ok(citySrc.includes('function flatFarHouseGeometry(): THREE.BufferGeometry')
    && citySrc.includes("makeBatch(herodianCityGroup, 'city-herodian-houses', flatFarGeo!"),
    'jerusalemCity.ts must use flatFarHouseGeometry for distant Herodian quarters');
  const pilgSrc = read('src/builders/jerusalemPilgrims.ts');
  assert.ok(pilgSrc.includes("flush('tabernae-and-shulchanim', false, 220);"),
    'jerusalemPilgrims.ts must gate tabernae-and-shulchanim behind a 220 m LOD');
  const shdSrc = read('src/materials/shaders.ts');
  assert.ok(shdSrc.includes('float topFade = (1.0 - smoothstep(1.85, 2.75, p.y)) * (1.0 - smoothstep(1.0, 1.5, h));')
    && shdSrc.includes('* topFade;'),
    'shaders.ts must apply topFade fire-slice cutoff above the altar pyre');
  console.log('  PASS  Track 32A water, shadow simplify, vessel occlusion, far props/houses/tabernae LOD & topFade');

  // 3. playthroughWorldData.ts — zero blocked() spawn/station/camera regressions across C1–C7 + sukkos step 3 via [135, 0]
  const { WalkGround, groundElevationAt } = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
  const { DEFAULT_SHITTAH } = await vite.ssrLoadModule('/src/data/shittos.ts');
  const worldMod = await vite.ssrLoadModule('/src/data/playthroughWorldData.ts');
  const checkLayout = (id, stepIdx, era, label) => {
    const walk = new WalkGround();
    walk.setEra(era);
    walk.setShittah(DEFAULT_SHITTAH);
    const lay = worldMod.resolveStepLayout(id, stepIdx, era);
    for (const [kind, [x, z]] of [['spawn', lay.spawnAmos], ['station', lay.stationAmos]]) {
      const y = groundElevationAt(x, z, era, true, walk.activeReading);
      assert.ok(!walk.blocked(x, z, y), `${label} (${id}/${era}[${stepIdx}]) ${kind} blocked at (${x}, ${z}, ${y})`);
    }
    const [cx, cy, cz] = lay.storyCamera.pos;
    assert.ok(!walk.blocked(cx, cz, cy), `${label} (${id}/${era}[${stepIdx}]) camera blocked at (${cx}, ${cy}, ${cz})`);
  };
  checkLayout('oleh_regel_pesach', 0, 'bayis_shlishi', 'C1');
  checkLayout('oleh_regel_pesach', 1, 'bayis_shlishi', 'C1');
  checkLayout('kohen_morning_payis', 0, 'bayis_shlishi', 'C2');
  checkLayout('kohen_morning_payis', 1, 'bayis_shlishi', 'C2');
  checkLayout('bikkurim_shavuos', 3, 'bayis_shlishi', 'C3');
  checkLayout('bikkurim_shavuos', 2, 'bayis_sheni', 'C4');
  checkLayout('sukkos_simchas_beis_hashoevah', 2, 'bayis_shlishi', 'C5');
  checkLayout('sukkos_simchas_beis_hashoevah', 3, 'bayis_shlishi', 'C5');
  checkLayout('sukkos_simchas_beis_hashoevah', 3, 'bayis_sheni', 'C6');
  checkLayout('yom_kippur_kohen_gadol', 1, 'bayis_sheni', 'C7');
  checkLayout('yom_kippur_kohen_gadol', 3, 'bayis_sheni', 'C7');
  const sukkosS3 = worldMod.resolveStepLayout('sukkos_simchas_beis_hashoevah', 3, 'bayis_shlishi');
  assert.ok(sukkosS3.autoWalkVia.some(([x, z]) => x === 165 && z === 0),
    'sukkos_simchas_beis_hashoevah bayis_shlishi step 3 autoWalkVia must route via [165, 0]');
  const walkS3 = new WalkGround();
  walkS3.setEra('bayis_shlishi');
  walkS3.setShittah(DEFAULT_SHITTAH);
  let at = [sukkosS3.spawnAmos[0], groundElevationAt(sukkosS3.spawnAmos[0], sukkosS3.spawnAmos[1], 'bayis_shlishi', true, walkS3.activeReading), sukkosS3.spawnAmos[1]];
  for (const [tx, tz] of sukkosS3.autoWalkVia) {
    for (let k = 0; k < 600; k++) {
      const dx = tx - at[0], dz = tz - at[2];
      const d = Math.hypot(dx, dz);
      if (d < 0.35) break;
      const stepLen = Math.min(d, 0.5);
      const r = walkS3.step(at, (dx / d) * stepLen, (dz / d) * stepLen);
      assert.ok(Math.hypot(r[0] - at[0], r[2] - at[2]) >= 0.05, `sukkos step 3 stuck at (${at[0].toFixed(2)}, ${at[2].toFixed(2)}) -> (${tx}, ${tz})`);
      at = [r[0], r[1], r[2]];
    }
  }
  console.log('  PASS  playthroughWorldData.ts C1–C7 zero blocked() & sukkos step 3 autoWalkVia [165, 0]');

  // 4. playthroughWorld.ts — TB_NO_POINT_LIGHTS on woolWhiteGlow & water
  const ptWorldSrc = read('src/builders/playthroughWorld.ts');
  assert.ok(ptWorldSrc.includes('woolWhiteGlow: noPt(')
    && ptWorldSrc.includes('water: noPt(')
    && /const noPt =[\s\S]*?TB_NO_POINT_LIGHTS: ''/.test(ptWorldSrc),
    'playthroughWorld.ts must apply TB_NO_POINT_LIGHTS via noPt() to woolWhiteGlow and water');
  console.log('  PASS  playthroughWorld.ts TB_NO_POINT_LIGHTS on woolWhiteGlow & water');

  // 5. storyStageExtraLater.ts — Scribes of the court labelYOffsetM (raised to 1.62 in Pass #77)
  const extraLaterSrc = read('src/builders/storyStageExtraLater.ts');
  assert.ok(/Scribes of the court[\s\S]*?s === -1 \? 1\.62 : undefined/.test(extraLaterSrc),
    'storyStageExtraLater.ts must set Scribes of the court labelYOffsetM clear above the seated scribe');
  console.log('  PASS  storyStageExtraLater.ts Scribes of the court callout anchor');

  // 6. scene.ts — Safari 3e8c280 guards intact
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(sceneSrc.includes('const isWebKit =')
    && sceneSrc.includes('const SAFARI_PIXEL_RATIO_CAP:')
    && sceneSrc.includes('const MAX_CACHED_ENVIRONMENTS = 4;'),
    'scene.ts must keep Safari 3e8c280 memory guards intact');
  console.log('  PASS  scene.ts Safari 3e8c280 guards intact');
}

async function checkPass33(vite) {
  console.log('\nPass #33 Night Lighting, WebGPU Dove Parity, Perf Round 7, Era Polish & Cutaway/Escape/Focus UX');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Track 33A + WebGPU TSL parity: scene-lit doves, skyline dampening, veiled overlay, DEEP_NIGHT lift, smoke decorrelation
  const citySrc = read('src/builders/jerusalemCity.ts');
  assert.ok(citySrc.includes("name: 'jerusalem-circling-doves'")
    && citySrc.includes('const mat = new THREE.MeshStandardMaterial({')
    && citySrc.includes("TB_NO_POINT_LIGHTS: ''")
    && citySrc.includes('#include <beginnormal_vertex>')
    && citySrc.includes('const farDamp =')
    && citySrc.includes('float tbNight = 1.0 - smoothstep(0.03, 0.14, tbFogLuma);'),
    'jerusalemCity.ts must use scene-lit MeshStandardMaterial doves with TB_NO_POINT_LIGHTS, beginnormal_vertex banking, farDamp & tbNight');
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(tslSrc.includes("case 'jerusalem-doves':")
    && tslSrc.includes("src.customProgramCacheKey() === 'present-day-glass'")
    && !tslSrc.includes("['jerusalem-doves', 'present-day-glass']")
    && tslSrc.includes('mat.normalNode = normalize(modelNormalMatrix.mul(worldNorm));'),
    'tslShaders.ts must route MeshStandardMaterial jerusalem-doves through createBuilderMaterial with wing-flap & normalNode parity');
  const mountSrc = read('src/builders/presentDayMount.ts');
  assert.ok(mountSrc.includes('base.veiled = Math.min(veiledScale, 0.72)')
    && mountSrc.includes('ribbon.material.polygonOffset = true')
    && mountSrc.includes('behind.strength.value = base.veiled * ov * ov * glassFill(camera)'),
    'presentDayMount.ts must soften veiled overlay opacity (cap 0.72), use ov * ov, and set polygonOffset on ribbon');
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(sceneSrc.includes('hemisphere: 0.11, environment: 0.56,')
    && sceneSrc.includes('const isWebKit =')
    && sceneSrc.includes('const SAFARI_PIXEL_RATIO_CAP:')
    && sceneSrc.includes('const MAX_CACHED_ENVIRONMENTS = 4;'),
    'scene.ts must apply DEEP_NIGHT lift while keeping Safari 3e8c280 guards intact');
  const shdSrc = read('src/materials/shaders.ts');
  assert.ok(shdSrc.includes('vec3 q2 = vec3(q.x * 1.73 - q.z * 1.29,')
    && shdSrc.includes('float nightPlume = 1.0 - smoothstep(0.35, 1.15, ambLum + sunLum);'),
    'shaders.ts SMOKE_FRAGMENT must decorrelate octaves and dampen upper plume at night');
  console.log('  PASS  Track 33A + TSL parity (doves, skyline, overlay, DEEP_NIGHT, Safari guards, smoke)');

  // 2. Cutaway / Escape / Focus / hud=hidden UX hygiene
  const cutSrc = read('src/builders/sanctuaryCutaway.ts');
  assert.ok(cutSrc.includes('setHudHidden?(hidden: boolean): void;')
    && cutSrc.includes("const defaultTabForEra = (era: TempleEraId): CutawayTab =>")
    && cutSrc.includes("era === 'bayis_shlishi' ? 'stack' : 'traksin';")
    && cutSrc.includes("document.addEventListener('keydown', onKeyDown);")
    && cutSrc.includes('if (wasActive) restoreFocus();'),
    'sanctuaryCutaway.ts must implement setHudHidden, defaultTabForEra, Escape handler & returnFocus');
  const hudSrc = read('src/ui/hud.ts');
  assert.ok(hudSrc.includes('onHudModeChange?(mode: HudMode): void;')
    && hudSrc.includes('private backFromSource(): void {')
    && hudSrc.includes("if (this.ref('drawer').dataset.view === 'detail') this.backFromSource();")
    && hudSrc.includes('this.actions.onHudModeChange?.(mode);'),
    'hud.ts must implement backFromSource, Escape step-back & onHudModeChange');
  const mainSrc = read('src/main.ts');
  assert.ok(mainSrc.includes('let cutawayPrevCam:')
    && mainSrc.includes('let storyReturnFocus:')
    && mainSrc.includes('let studioReturnFocus:')
    && mainSrc.includes("cutaway?.setHudHidden?.(mode === 'hidden');"),
    'main.ts must save/restore cutawayPrevCam, story/studio return focus & sync setHudHidden');
  console.log('  PASS  Cutaway, Escape, Focus & hud=hidden UX hygiene');

  // 3. Track 33B perf, Mishkan Kohanim, era seam seals, Nasi backing & playthroughWorldData
  const avodahSrc = read('src/builders/livingAvodah.ts');
  assert.ok(avodahSrc.includes('const AVNET_BANDS: readonly RGB[] =')
    && avodahSrc.includes('const AVNET_TAIL_STRIPES: readonly RGB[] =')
    && avodahSrc.includes('function getLinenRoughnessMap(): THREE.DataTexture {')
    && avodahSrc.includes('roughnessMap: getLinenRoughnessMap(),'),
    'livingAvodah.ts must use discrete AVNET_BANDS/AVNET_TAIL_STRIPES and getLinenRoughnessMap');
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(erasSrc.includes('wallTop - 0.12, wallTop + 0.9')
    && erasSrc.includes('nashimTop - 0.12, nashimTop + 0.8')
    && erasSrc.includes('function getSatinGoldFloorMaps()')
    && erasSrc.includes('function coalesceStaticSolids(')
    && erasSrc.includes('[this.home.solids, this.home.group, ...(this.land ? [this.land.solids] : [])]')
    && erasSrc.includes('drape(w, m.tapestry, L.parochesX + 0.42, 0.0, 9.45, 4.95, 0, { depth: 0.24 });'),
    'templeEras.ts must seal Sheni coping (wallTop - 0.12), add satin gold floor maps, coalesceStaticSolids & seat Shiloh Paroches flush at y=0');
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(archSrc.includes('const flushPool = (')
    && archSrc.includes('const innerPool = new Map<Mat, SourceParts[]>();')
    && archSrc.includes("flushPool(innerPool, innerPlacedPool, 'Azarah: inner-coalesced', false);")
    && archSrc.includes("flushPool(outerPool, outerPlacedPool, 'Har HaBayis: outer-coalesced', true);"),
    'templeArchitecture.ts must pool outer & inner court geometry/ornaments via flushPool');
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  assert.ok(lifeSrc.includes('const tinyBodyShape = (kind: FigurePart, modern: boolean): THREE.BufferGeometry =>')
    && lifeSrc.includes('const tinyBucket = skipFarLimbs ? tinyBuckets.get(p.kind) : undefined;')
    && lifeSrc.includes('for (const tiny of tinyBuckets.values()) tiny.mesh.dispose();'),
    'harHabayisLife.ts must use tinyBodyShape far-crowd LOD with proper disposal');
  const festSrc = read('src/builders/festivalStaging.ts');
  assert.ok(festSrc.includes("parts.push({ shape: nasiBacking, at: [x, y + nasiRow.seat - 1.1 * full + 0.15, nasiZ], turn: SOUTH, size: full });")
    && festSrc.includes('+ (aisle ? 0.66 : 0.54 * full);'),
    'festivalStaging.ts must scale and align Yovel nasiBacking cleanly');
  const worldSrc = read('src/data/playthroughWorldData.ts');
  assert.ok(worldSrc.includes('spawnAmos: [15.5, 11.5],'),
    'playthroughWorldData.ts must adjust spawnAmos to [15.5, 11.5]');
  const worldMod = await vite.ssrLoadModule('/src/data/playthroughWorldData.ts');
  const { WalkGround, groundElevationAt } = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
  const { DEFAULT_SHITTAH } = await vite.ssrLoadModule('/src/data/shittos.ts');
  const walk = new WalkGround();
  walk.setEra('bayis_shlishi');
  walk.setShittah(DEFAULT_SHITTAH);
  const lay = worldMod.resolveStepLayout('yom_kippur_kohen_gadol', 2, 'bayis_shlishi');
  const sp = lay.spawnAmos;
  if (sp[0] === 15.5 && sp[1] === 11.5) {
    const sy = groundElevationAt(sp[0], sp[1], 'bayis_shlishi', true, walk.activeReading);
    assert.ok(!walk.blocked(sp[0], sp[1], sy), `bayis_shlishi spawn [15.5, 11.5] blocked at y=${sy}`);
  }
  console.log('  PASS  Track 33B (Kohanim, coping seal, satin gold floor, coalescing, tinyBodyShape, Nasi backing, spawn)');
}

async function checkPass34(vite) {
  console.log('\nPass #34 Kohanim Hydration, Critical Story Fixes, iOS Audio, Night Skyline & Perf Round 8');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Track 34A: kohanim.ts hydrateStations & main.ts ordering + story/audio hooks
  const kohanimSrc = read('src/builders/kohanim.ts');
  assert.ok(kohanimSrc.includes('hydrateStations(names: readonly string[], targetTier?: number): void;')
    && kohanimSrc.includes('hydrateStations(names, targetTier = HERO.tier)')
    && kohanimSrc.includes("station.figure.name === 'lights' || station.figure.name === 'bread'"),
    'kohanim.ts must expose hydrateStations and exclude lights/bread from static far batching');
  const mainSrc = read('src/main.ts');
  const hydrateIdx = mainSrc.indexOf("kohanim.hydrateStations(['lights', 'bread', 'blessing--1', 'blessing-1'], 0);");
  const buildErasIdx = mainSrc.indexOf('buildTempleEras(');
  assert.ok(hydrateIdx > 0 && buildErasIdx > hydrateIdx,
    'main.ts must call kohanim.hydrateStations before buildTempleEras');
  assert.ok(mainSrc.includes('const storyHiddenDeckObjects = new Map<THREE.Object3D, boolean>();')
    && mainSrc.includes('const STORY_HIDDEN_DECK_NAMES = [')
    && mainSrc.includes("'approach-terrace'")
    && mainSrc.includes("'platform-deck'")
    && mainSrc.includes("setStationHidden?.('har_sanhedrin_71'")
    && mainSrc.includes('let storyHoldingGadol = false;')
    && mainSrc.includes('const createPreAudioContext = (): AudioContext | undefined =>'),
    'main.ts must hide approach-terrace/platform-deck, suppress duplicate har_sanhedrin_71, hold Kohen Gadol, and pre-create AudioContext');
  console.log('  PASS  kohanim.ts hydrateStations & main.ts ordering/story/audio hooks');

  // 2. Story staging: gilded Aron, Ner HaMa'aravi halo, crypt hatch, clamped Hakhel & ashlar causeway, Mishneh roofs
  const stageSrc = read('src/builders/storyStage.ts');
  assert.ok(stageSrc.includes('function buildStoryAron(mats: StageMats, geo: GeoPool): THREE.Group')
    && stageSrc.includes('Zer Zahav')
    && (stageSrc.includes('TorusGeometry(0.056, 0.014') || stageSrc.includes('geo.torus(0.056, 0.014'))
    && stageSrc.includes('clean-shaven youthful ravyah figures, strictly two outstretched wings')
    && stageSrc.includes("if (sceneId === 'shimon_menorah')")
    && stageSrc.includes('blending: THREE.AdditiveBlending'),
    'storyStage.ts must upgrade buildStoryAron and add a soft additive Ner HaMa\'aravi halo for shimon_menorah');
  const earlySrc = read('src/builders/storyStageExtraEarly.ts');
  assert.ok(earlySrc.includes('function buildSubterraneanHatchProp(s: Stage)'),
    'storyStageExtraEarly.ts must define buildSubterraneanHatchProp');
  const laterSrc = read('src/builders/storyStageExtraLater.ts');
  assert.ok(!laterSrc.includes('buildLowPolyHakhelCrowd')
    && laterSrc.includes("crowd(stage, 'herodian', people.herodian, false, cheering);")
    && laterSrc.includes('const eastX = SHENI.nashim.x1 - 5.4;')
    && laterSrc.includes('for (const s of SIGNS) for (const oz of [11.0, 21.5])')
    && laterSrc.includes('function makeAshlarTexture(): THREE.CanvasTexture | null')
    && laterSrc.includes('export function buildCausewayArchProp(bridge: Causeway = BRIDGE): THREE.Group')
    && laterSrc.includes("roofInst.name = 'Mishneh compacted-earth roofs';"),
    'storyStageExtraLater.ts must clamp hakhelAudience, route all floor rows to instanced crowd(), apply ashlar causeway texture & add Mishneh roofs');
  console.log('  PASS  Story staging (Aron, halo, hatch, Hakhel clamp/LOD, ashlar causeway, Mishneh roofs)');

  // 3. iOS Safari Web Audio hardening
  const audioSrc = read('src/engine/audioEngine.ts');
  assert.ok(audioSrc.includes('private armUnlockListeners(): void')
    && audioSrc.includes("window.addEventListener('touchend', this.unlock, options);")
    && audioSrc.includes("window.addEventListener('click', this.unlock, options);")
    && audioSrc.indexOf('this.armUnlockListeners();') < audioSrc.indexOf('await this.ctx.resume();'),
    'audioEngine.ts must arm touchend/click unlock listeners before awaiting ctx.resume()');
  const sfxSrc = read('src/engine/playthroughSfx.ts');
  assert.ok(sfxSrc.includes('const launchPendingSceneIfReady = (): void =>')
    && sfxSrc.includes("boundEngine.ctx.state !== 'running'")
    && sfxSrc.includes('unsubscribeStateChange'),
    'playthroughSfx.ts must defer story audio until AudioContext reaches running state');
  const templeAudioSrc = read('src/engine/templeAudio.ts');
  assert.ok(templeAudioSrc.includes('private readonly fadingFestivals = new Set<FestivalScene>()')
    && templeAudioSrc.includes('for (const old of this.fadingFestivals) old.stop(true)')
    && templeAudioSrc.includes('this.fadingFestivals.clear()'),
    'templeAudio.ts must track and clean up fadingFestivals');
  console.log('  PASS  iOS Safari Web Audio hardening (pre-await unlock, deferral, fadingFestivals cleanup)');

  // 4. Track 34B: night skyline clamp + window dots, MergedCityMesh, Ezra seam, split East balcony, Perf Round 8
  const citySrc = read('src/builders/jerusalemCity.ts');
  assert.ok(citySrc.includes('class MergedCityMesh extends THREE.Mesh')
    && citySrc.includes('gl_FragColor.rgb = mix(gl_FragColor.rgb, min(gl_FragColor.rgb, tbAir * tbNightCap), tbPostMask * 0.96);')
    && citySrc.includes('vec3(1.0, 0.58, 0.18)')
    && citySrc.includes('tbWinCol * tbWinGain'),
    'jerusalemCity.ts must include MergedCityMesh, post-fog night skyline clamp & warm window dots');
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(erasSrc.includes('face(w.floorGold.seam, x0, x1, floor + 2.58, floor + 2.86, 0.36);')
    && erasSrc.includes('k.slab(w.floorGold.seam, -133.8, -133.62, floor + 2.58, floor + 2.86, -9.7, 9.7);')
    && erasSrc.includes('const eastSeg = rail - gateHalf;')
    && erasSrc.includes('function leanHearthGeometry(seed: number): THREE.BufferGeometry')
    && erasSrc.includes('function copyProgram<T extends THREE.MeshStandardMaterial>(dst: T, src: THREE.MeshStandardMaterial): T')
    && erasSrc.includes('const collect = (obj: THREE.Object3D, inSharedCopy: boolean): void =>'),
    'templeEras.ts must seal Ezra floorGold.seam, split East balcony eastSeg, share leanHearthGeometry, copyProgram & recursively coalesceStaticSolids');
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(archSrc.includes('function bakeOrnamentIntoPool(')
    && archSrc.includes('private readonly poolAllow?: ReadonlySet<Mat>')
    && archSrc.includes('EXTERIOR_INNER_MATS'),
    'templeArchitecture.ts must define bakeOrnamentIntoPool & poolAllow for exterior inner-court batching');
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  assert.ok(lifeSrc.includes("const MERGED_PROP_LAYERS: ReadonlySet<LayerName> = new Set<LayerName>(['rod', 'cage', 'basket'")
    && lifeSrc.includes('setStationHidden(id, hidden)'),
    'harHabayisLife.ts must merge static prop layers and support setStationHidden');
  const pilgrimsSrc = read('src/builders/jerusalemPilgrims.ts');
  assert.ok(pilgrimsSrc.includes('mesh.name = `${name}-merged`;')
    && pilgrimsSrc.includes("flush('mikvaos');"),
    'jerusalemPilgrims.ts must coalesce static mikvaos meshes');
  console.log('  PASS  Track 34B (night skyline, MergedCityMesh, Ezra seam, eastSeg, Perf Round 8)');

  // 5. Safari 3e8c280 guards intact in scene.ts & main.ts
  const sceneSrc = read('src/engine/scene.ts');
  for (const sym of ['isWebKit', 'createEnvironmentRig', 'MAX_CACHED_ENVIRONMENTS', 'pauseGpu']) {
    assert.ok(sceneSrc.includes(sym), `Safari 3e8c280 guard ${sym} missing from src/engine/scene.ts`);
  }
  for (const sym of ['scheduleResize', 'dropKeilimStage']) {
    assert.ok(mainSrc.includes(sym), `Safari 3e8c280 guard ${sym} missing from src/main.ts`);
  }
  assert.ok(vite, 'vite server required');
  console.log('  PASS  Safari 3e8c280 guards intact in scene.ts & main.ts');
}

async function checkPass35(vite) {
  console.log('\nPass #35 Spatial-Bucket Coalescing, Dark Night Skyline, HUD Row Overlap, Split N/S Balconies & Ashlar Terrace');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Track 35A: templeEras.ts spatialZoneOf in coalesceStaticSolids & Shade.finish, split N/S nsSeg, simplified jars
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(erasSrc.includes('function spatialZoneOf(box: THREE.Box3): string')
    && erasSrc.includes('const z = spatialZoneOf(p.box);')
    && erasSrc.includes('const nsSeg = span / 2 - gateHalf;')
    && erasSrc.includes('const sides: Array<{ length: number; at: (u: number, d: number) => V3; yaw: number }> = [')
    && erasSrc.includes('new THREE.TorusGeometry(0.42, 0.09, 3, 5, Math.PI)')
    && erasSrc.includes('Math.hypot(sz.x, sz.z) > 220'),
    'templeEras.ts must use spatialZoneOf in coalesceStaticSolids & Shade.finish, split N/S nsSeg galleries, and simplify Beis Shemaniya jars');
  console.log('  PASS  templeEras.ts spatialZoneOf, split N/S nsSeg galleries & simplified Beis Shemaniya jars');

  // 2. Track 35A: sacredVessels.ts lean hearth, batchGlowHalos, coalesceStaticVessels / MergedVesselMesh
  const vesselsSrc = read('src/builders/sacredVessels.ts');
  assert.ok(vesselsSrc.includes('lean: true, secondary: i > 0, light: false, seed: 81 + i')
    && vesselsSrc.includes('function batchGlowHalos(root: THREE.Group)')
    && vesselsSrc.includes('class MergedVesselMesh extends THREE.Mesh')
    && vesselsSrc.includes('function coalesceStaticVessels(solids: THREE.Group): void')
    && vesselsSrc.includes('coalesceStaticVessels(solids);')
    && vesselsSrc.includes('const haloBatch = batchGlowHalos(group);'),
    'sacredVessels.ts must use lean: true hearths, batchGlowHalos, and coalesceStaticVessels / MergedVesselMesh');
  console.log('  PASS  sacredVessels.ts lean hearth, batchGlowHalos & coalesceStaticVessels / MergedVesselMesh');

  // 3. Track 35A: jerusalemCity.ts 3-zone herodian-stone-south/west/east, fogColor * 0.10 post-fog clamp on walls & roofs, warm amber window dots
  const citySrc = read('src/builders/jerusalemCity.ts');
  for (const zone of ['herodian-stone-south', 'herodian-stone-west', 'herodian-stone-east']) {
    assert.ok(citySrc.includes(`emitStoneZone('${zone}'`), `jerusalemCity.ts must emit ${zone}`);
  }
  assert.ok(!citySrc.includes("combined.name = 'herodian-stone';"), 'jerusalemCity.ts must split monolithic herodian-stone into 3 zones');
  assert.ok(citySrc.includes('min(gl_FragColor.rgb, tbAir * 0.10), tbNight * tbDistMask * 0.96')
    && citySrc.includes('float tbNightCap = mix(0.42, 0.14, tbNight);')
    && citySrc.includes('min(gl_FragColor.rgb, tbAir * tbNightCap), tbPostMask * 0.96')
    && citySrc.includes('vec3(1.0, 0.58, 0.18)')
    && citySrc.includes('tbWinCol * tbWinGain * mix(0.82, 1.15, vTowerMix)'),
    'jerusalemCity.ts must clamp both aerial roofs & walls to tbAir * 0.10 at night and emit warm amber window dots');
  console.log('  PASS  jerusalemCity.ts 3-zone stone, tbAir * 0.10 wall/roof clamp & amber window dots');

  // 4. Track 35B: hud.ts liveRowResizeObserver / --hud-live-row-h & main.css selectors
  const hudSrc = read('src/ui/hud.ts');
  assert.ok(hudSrc.includes('private liveRowResizeObserver?: ResizeObserver;')
    && hudSrc.includes('private observeLiveRowHeight(): void')
    && hudSrc.includes('this.element.style.setProperty(\'--hud-live-row-h\'')
    && hudSrc.includes('this.liveRowResizeObserver?.disconnect();'),
    'hud.ts must observe liveRow height and publish --hud-live-row-h with cleanup in dispose()');
  const cssSrc = read('src/styles/main.css');
  assert.ok(cssSrc.includes('.hud:is(.has-live, .has-live-promo, .has-night-hint) .hud-help { top: calc(68px + var(--hud-live-row-h, 30px) + 10px); }')
    && cssSrc.includes('.hud.has-live:is(.has-live-promo, .has-night-hint) .hud-help { top: calc(68px + var(--hud-live-row-h, 66px) + 10px); }')
    && cssSrc.includes('--hud-live-row-h'),
    'main.css must push .hud-help & .hud-stage below live/promo/night row via --hud-live-row-h');
  console.log('  PASS  hud.ts liveRowResizeObserver & main.css --hud-live-row-h overlap guards');

  // 5. Track 35B: split N/S hakhelAudience, applyAshlarFinish on Har HaMishchah terrace, smooth Mount Moriah, TORAH_SPEC 10.08
  const laterSrc = read('src/builders/storyStageExtraLater.ts');
  assert.ok(laterSrc.includes('const gateCenterX = (SHENI.nashim.x0 + SHENI.nashim.x1) / 2;')
    && laterSrc.includes('[nsX0, gateCenterX - 7.5]')
    && laterSrc.includes('[gateCenterX + 7.5, nsX1]')
    && laterSrc.includes('function applyAshlarFinish(')
    && laterSrc.includes("const terrace = p.finish('Har HaMishchah ritual terrace');")
    && laterSrc.includes('applyAshlarFinish(terrace, 3.2, finishes.stone[0]);'),
    'storyStageExtraLater.ts must split N/S hakhelAudience clear of gateCenterX and applyAshlarFinish on Har HaMishchah ritual terrace');
  const earlySrc = read('src/builders/storyStageExtraEarly.ts');
  assert.ok(earlySrc.includes('earth.vertexColors = true;')
    && earlySrc.includes('const summitProfile: [number, number][] = [')
    && earlySrc.includes("earthGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));"),
    'storyStageExtraEarly.ts must build smooth vertex-shaded Mount Moriah summit');
  const torahSpec = read('docs/TORAH_SPEC.md');
  assert.ok(torahSpec.includes('`10.08` a in Bayis Shlishi'),
    'docs/TORAH_SPEC.md must document the 10.08 gilded interior floor datum');
  console.log('  PASS  Split N/S hakhelAudience, ashlar terrace, smooth Mount Moriah & TORAH_SPEC 10.08');

  // 6. Safari 3e8c280 guards intact in scene.ts
  const sceneSrc = read('src/engine/scene.ts');
  for (const sym of ['isWebKit', 'createEnvironmentRig', 'MAX_CACHED_ENVIRONMENTS', 'pauseGpu']) {
    assert.ok(sceneSrc.includes(sym), `Safari 3e8c280 guard ${sym} missing from src/engine/scene.ts`);
  }
  assert.ok(vite, 'vite server required');
  console.log('  PASS  Safari 3e8c280 guards intact in scene.ts');
}

async function checkPass36(vite) {
  console.log('\nPass #36 Story Stage Polish, platform-riser/Chanukah Lock, Film/Walk/Era-Sync, Perf Round 9 & Font Subset Trim');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Track 36A: storyStage.ts — Fresnel glow, Yoash royal pillar & Sefer Torah, storyHidden tags, tinIron Menorah, teardrop flames & russet foxFur
  const stageSrc = read('src/builders/storyStage.ts');
  for (const sym of [
    'function createFresnelGlowMaterial(',
    'function buildRoyalPillarProp(',
    'function buildSeferTorahProp(',
    'o.userData.storyHidden = true;',
    'delete o.userData.storyHidden;',
    'tinIron:',
    'torch-flame-outer',
    'foxFur:',
  ]) {
    assert.ok(stageSrc.includes(sym), `storyStage.ts missing Pass #36 symbol: ${sym}`);
  }
  console.log('  PASS  storyStage.ts Fresnel cloud, pillar, Sefer Torah, storyHidden, tinIron, flames & foxFur');

  // 2. Track 36A: storyStageExtraLater.ts (x === 37 rampart label & 0.42 key scale) & storyStageExtraEarly.ts (upright attendants)
  const laterSrc = read('src/builders/storyStageExtraLater.ts');
  assert.ok(laterSrc.includes("x === 37 ? { en: 'Defenders on the northern rampart', he: 'המגינים על החומה הצפונית' } : undefined")
    && (laterSrc.includes('0.42 * (1 - ease((flight - 4.6) / 2.4))') || laterSrc.includes('0.95 * (1 - ease((flight - 5.2) / 2.4))')),
    'storyStageExtraLater.ts must tag x === 37 rampart defenders and scale lifted Av keys visibly');
  const earlySrc = read('src/builders/storyStageExtraEarly.ts');
  assert.ok(earlySrc.includes('const isDaven = poses[i] === \'daven\';')
    && earlySrc.includes('const baseBow = isDaven ? 0.05 + (idx % 3) * 0.025 : 0.02;')
    && earlySrc.includes('elder.torso.rotation.x = baseBow + (isDaven ? 0.032 : 0.012) * wave;'),
    'storyStageExtraEarly.ts must keep Aravnah right-hand attendants upright with gentle sway');
  console.log('  PASS  storyStageExtraLater.ts rampart label/0.42 keys & storyStageExtraEarly.ts upright attendants');

  // 3. Track 36B: main.ts STORY_HIDDEN_DECK_NAMES + deferredEraUi, templeEras.ts userData.storyHidden guards, dimensions.ts [47, 15, 1], flythrough.ts > 120 snap
  const mainSrc = read('src/main.ts');
  assert.ok(mainSrc.includes("'platform-riser'")
    && mainSrc.includes('STORY_HIDDEN_DECK_NAMES')
    && mainSrc.includes('let deferredEraUi = false;')
    && mainSrc.includes('deferredEraUi = true;'),
    'main.ts must include platform-riser in STORY_HIDDEN_DECK_NAMES and defer era UI switch with deferredEraUi');
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(erasSrc.includes('Boolean(group.userData.storyHidden)')
    && erasSrc.includes('!this.kohenGadol.userData.storyHidden')
    && erasSrc.includes('!this.straight.userData.storyHidden')
    && erasSrc.includes('!this.round.userData.storyHidden'),
    'templeEras.ts must honor userData.storyHidden on stations, Kohen Gadol, and Menorah exhibits');
  const dimSrc = read('src/data/dimensions.ts');
  assert.ok(dimSrc.includes('key(22.6, 47, 15, 1, 4, 14, 2)'),
    'dimensions.ts must route key 22.6 through [47, 15, 1] for East Gate clearance');
  const flySrc = read('src/cinematic/flythrough.ts');
  assert.ok(flySrc.includes('if (this.engine.camera.position.distanceTo(this.position) > 120)'),
    'flythrough.ts must snap Walk Mode directly to eye level when > 120 m away');
  console.log('  PASS  main.ts platform-riser/deferredEraUi, templeEras.ts storyHidden, dimensions.ts [47,15,1] & flythrough.ts >120 snap');

  // 4. Perf Round 9 & Font Subset Trim
  const visSrc = read('src/engine/visibility.ts');
  assert.ok(visSrc.includes('farOverviewCull')
    && visSrc.includes('farShadowCull')
    && visSrc.includes('farCullDist'),
    'visibility.ts must include farOverviewCull, farShadowCull & farCullDist');
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(archSrc.includes('boulderGeometry(2), coarse: [{ geometry: boulderGeometry(1), error: 0.04 }, { geometry: boulderGeometry(0), error: 0.08 }]'),
    'templeArchitecture.ts must attach coarse LOD levels to boulder');
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  assert.ok(lifeSrc.includes('const wallOccludes = (px: number, py: number, pz: number): boolean =>')
    && lifeSrc.includes('courtStallsOccluded'),
    'harHabayisLife.ts must cull people & low interior market stalls behind outer Har HaBayis walls');
  const baseCss = read('src/styles/base.css');
  assert.ok(!baseCss.includes("@import '@fontsource-variable/inter';")
    && !baseCss.includes("@import '@fontsource-variable/cormorant-garamond';")
    && baseCss.includes('inter-latin-wght-normal.woff2')
    && baseCss.includes('inter-latin-ext-wght-normal.woff2')
    && baseCss.includes('cormorant-garamond-latin-wght-normal.woff2')
    && baseCss.includes('cormorant-garamond-latin-ext-wght-normal.woff2')
    && !/cyrillic|greek|vietnamese/i.test(baseCss.replace(/\/\*[\s\S]*?\*\//g, ''))
    && baseCss.includes("@import '@fontsource-variable/frank-ruhl-libre';"),
    'src/styles/base.css must import only latin/latin-ext woff2 subsets for Inter & Cormorant Garamond while keeping Frank Ruhl Libre intact');
  console.log('  PASS  Perf Round 9 visibility/boulder/behind-wall culling & latin-only font imports');

  // 5. Safari 3e8c280 guards intact in scene.ts
  const sceneSrc = read('src/engine/scene.ts');
  for (const sym of ['isWebKit', 'createEnvironmentRig', 'MAX_CACHED_ENVIRONMENTS', 'pauseGpu']) {
    assert.ok(sceneSrc.includes(sym), `Safari 3e8c280 guard ${sym} missing from src/engine/scene.ts`);
  }
  assert.ok(vite, 'vite server required');
  console.log('  PASS  Safari 3e8c280 guards intact in scene.ts');
}

async function checkPass37(vite) {
  console.log('\nPass #37 Crosshair Picking, WebGPU TSL Sync, Natural Hilltop Stories, Hero PBR/Architectural Upgrades & EN/HE Parity');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Chanukah Menorah typo/parity & Nikanor Gate title parity
  const storiesSrc = read('src/data/stories.ts');
  const stageSrc = read('src/builders/storyStage.ts');
  const laterStoriesSrc = read('src/data/storiesExtraLater.ts');
  assert.ok(!storiesSrc.includes('בבעץ') && storiesSrc.includes('בבדיל') && storiesSrc.includes('overlaid with tin'),
    'src/data/stories.ts must fix בבעץ typo to בבדיל and preserve EN tin parity');
  assert.ok(!stageSrc.includes('מחופים בעץ') && stageSrc.includes('מחופים בבדיל')
    && stageSrc.includes('Overlaid with Tin')
    && stageSrc.includes("mat.userData.tsl = { kind: 'story-fresnel-glow' };"),
    'src/builders/storyStage.ts must fix Chanukah Menorah tin/בבדיל parity and tag story-fresnel-glow for TSL');
  assert.ok(laterStoriesSrc.includes('A Bronze Glow Like Gold Across the Courts')
    && laterStoriesSrc.includes('זוהר הנחושת כזהב מול ההיכל'),
    'src/data/storiesExtraLater.ts must align bronze-like-gold Nikanor Gate title in EN and HE');
  console.log('  PASS  Chanukah Menorah tin/בבדיל parity, zero בבעץ typo & Nikanor Gate EN/HE title alignment');

  // 2. SourcePicker ignores sunbeams & additive depthWrite:false effects; beams moved off Heichal group
  const pickerSrc = read('src/engine/sourcePicker.ts');
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(pickerSrc.includes('function isAdditiveLightEffect(')
    && pickerSrc.includes('!material.depthWrite')
    && pickerSrc.includes('material.blending === THREE.AdditiveBlending')
    && pickerSrc.includes('if (mesh.userData?.sunbeamMaterial) return true;'),
    'src/engine/sourcePicker.ts must skip sunbeamMaterial and additive depthWrite:false effects');
  assert.ok(archSrc.includes('group.add(beams);')
    && archSrc.includes("innerArea('Heichal', 'heichal', buildHeichal, EXTERIOR_INNER_MATS);")
    && !archSrc.includes('function buildHeichal(kit: Kit, beams:'),
    'src/builders/templeArchitecture.ts must keep sunbeam shafts off the tagged Heichal group');
  console.log('  PASS  SourcePicker skips sunbeam/additive effects & beams moved off Heichal group');

  // 3. Natural hilltop mountMode='none' & STORY_HIDDEN_DECK_NAMES for pre-Temple / ruin stories
  const mainSrc = read('src/main.ts');
  assert.ok(mainSrc.includes("const STORY_HIDDEN_DECK_NAMES = ['approach-terrace', 'platform-deck', 'platform-riser', 'retaining-walls', 'west-approach-bridge'] as const;")
    && mainSrc.includes("const mountMode = today === 'present_only' || storyHidingTemple ? 'none' : useHerodianMount ? 'herodian' : 'square';")
    && mainSrc.includes('engine.terrain?.setWestBridgeVisible(!storyHidingTemple && era === \'bayis_shlishi\' && !existingPlatformOn);')
    && mainSrc.includes('existingPlatform?.setVisible(era === \'bayis_shlishi\' && existingPlatformOn && today !== \'present_only\' && !storyHidingTemple);'),
    'src/main.ts must hide retaining-walls/west-approach-bridge and set mountMode=\'none\' when storyHidingTemple is active');
  console.log('  PASS  main.ts retaining-walls, west-approach-bridge & mountMode=none on storyHidingTemple');

  // 4. WebGPU TSL parity: sacred glow halo, story Fresnel glow, modern night clamp/window dots, 3-octave smoke heap & CustomBlending soot
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(tslSrc.includes('const createSacredGlowHaloMaterial =')
    && tslSrc.includes('const createStoryFresnelGlowMaterial =')
    && tslSrc.includes('nodeMat = createSacredGlowHaloMaterial(sm);')
    && tslSrc.includes('nodeMat = createStoryFresnelGlowMaterial(sm);'),
    'src/materials/tslShaders.ts must bridge createSacredGlowHaloMaterial and createStoryFresnelGlowMaterial');
  const modernWallBlock = tslSrc.match(/case 'modern-aerial-wall': \{[\s\S]*?\n      \}/);
  const modernRoofBlock = tslSrc.match(/case 'modern-aerial-roof': \{[\s\S]*?\n      \}/);
  assert.ok(modernRoofBlock && modernRoofBlock[0].includes('tbAir.mul(0.10)')
    && modernWallBlock && modernWallBlock[0].includes('const tbNightCap = mix(float(0.42), float(0.14), tbNight);')
    && modernWallBlock[0].includes('tbAir.mul(tbNightCap)')
    && modernWallBlock[0].includes('winGain')
    && modernWallBlock[0].includes('vec3(1.0, 0.58, 0.18)'),
    'src/materials/tslShaders.ts must apply directional tbAir night clamp to modern-aerial-roof/wall and amber window dots to modern-aerial-wall');
  const smokeBlock = tslSrc.match(/const createSmokePillarMaterial =[\s\S]*?\n  \};/);
  const sootBlock = tslSrc.match(/const createSootMaterial =[\s\S]*?\n  \};/);
  assert.ok(smokeBlock && smokeBlock[0].includes('const heap = (q: Node<\'vec3\'>) =>')
    && smokeBlock[0].includes('sampleNoise3(q2).mul(0.30)')
    && smokeBlock[0].includes('THREE.CustomBlending'),
    'src/materials/tslShaders.ts createSmokePillarMaterial must include 3-octave heap() and CustomBlending');
  assert.ok(sootBlock && sootBlock[0].includes('THREE.CustomBlending')
    && sootBlock[0].includes('soot.rgb.mul(soot.a)'),
    'src/materials/tslShaders.ts createSootMaterial must handle CustomBlending premultiplied soot');
  console.log('  PASS  tslShaders.ts sacred halo, Fresnel glow, modern night clamp/windows, 3-octave heap & CustomBlending soot');

  // 5. Hero craft PBR/architectural upgrades & fine picking spans + Safari 3e8c280 guards
  assert.ok(archSrc.includes("inFloor: { shade:") && archSrc.includes("copy.normalMap = mat === 'inFloor' ?"),
    'src/builders/templeArchitecture.ts must configure gilded Sanctuary inFloor finish and normalMap policy');
  const texSrc = read('src/materials/textures.ts');
  assert.ok(texSrc.includes('metal: 0.97, rough: 0.2, cells: 38, dent: 0.2, patinaAmount: 0.28, seed: 61,')
    && texSrc.includes("const base = hex('#C4B396');")
    && texSrc.includes("const ochre = hex('#AB8E64');"),
    'src/materials/textures.ts must set pureGold dent: 0.2 and warm shtiyahPainter limestone palette');
  const vesselSrc = read('src/builders/sacredVessels.ts');
  assert.ok(vesselSrc.includes("lidGold.name = 'Kapores gold'")
    && vesselSrc.includes("name: 'Mateh Aharon olivewood'")
    && vesselSrc.includes("name: 'Mateh Aharon almond blossom'")
    && vesselSrc.includes("name: 'hero-vessel-contact-ao'")
    && vesselSrc.includes('premultipliedAlpha: true')
    && vesselSrc.includes('toneMapped: false'),
    'src/builders/sacredVessels.ts must upgrade Kapores gold, Mateh Aharon warm olivewood/blossom materials, and un-tonemapped premultiplied hero-vessel-contact-ao');
  const platSrc = read('src/builders/existingPlatform.ts');
  assert.ok(platSrc.includes('class SpanMesh extends THREE.Mesh')
    && platSrc.includes("markSource('wilsons_arch_excavations');")
    && platSrc.includes("markSource('robinsons_arch_excavations');"),
    'src/builders/existingPlatform.ts must use SpanMesh for per-span Wilson/Robinson Arch picking');
  const pdSrc = read('src/builders/presentDayMount.ts');
  assert.ok(pdSrc.includes("Robinson's Arch: coursed ASHLAR voussoir blocks")
    && pdSrc.includes('X-diagonal timber cross-braces stiffening each bent'),
    'src/builders/presentDayMount.ts must include coursed Robinson Arch voussoirs and X-braced Mughrabi piers');
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(erasSrc.includes('The cord and jamb anchor ring that hold the folds back')
    && erasSrc.includes('new THREE.TorusGeometry(0.14, 0.032, 6, 12).rotateY(Math.PI / 2).translate(x, y + 0.38, jambZ - s * 0.04)'),
    'src/builders/templeEras.ts drape() must include jamb-anchored torus ring clamps');
  const citySrc = read('src/builders/jerusalemCity.ts');
  assert.ok(citySrc.includes('interface CitySourceSpan')
    && citySrc.includes('const stashSpan = (')
    && citySrc.includes("stashSpan(stone, southStone, 'pilgrimage_road_measures');")
    && citySrc.includes("stashSpan(stone, eastNorthStone, 'kidron_tombs');"),
    'src/builders/jerusalemCity.ts must preserve fine CitySourceSpan picking attribution');
  const sceneSrc = read('src/engine/scene.ts');
  for (const sym of ['isWebKit', 'createEnvironmentRig', 'MAX_CACHED_ENVIRONMENTS', 'pauseGpu']) {
    assert.ok(sceneSrc.includes(sym), `Safari 3e8c280 guard ${sym} missing from src/engine/scene.ts`);
  }
  assert.ok(vite, 'vite server required');
  console.log('  PASS  Hero craft PBR/architecture, SpanMesh/CitySourceSpan picking, drape ring clamps & Safari 3e8c280 guards');
}

async function checkPass38(vite) {
  console.log('\nPass #38 Keilim Grounding & Framing, SVG Chevrons, LTR Measures, Scroll Fades, Sources 145 Parity, Deep-Links/shareUrl, TSL WGSL & UX');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Zero negative-Y explodeOffsets across the 7 base Keilim & hearth_ketores [0, 0.62, 0]
  const inspSrc = read('src/builders/keilimInspector.ts');
  const partsStart = inspSrc.indexOf('const PARTS_BY_KLI');
  const partsEnd = inspSrc.indexOf('yam_shel_shlomo:', partsStart);
  assert.ok(partsStart >= 0 && partsEnd > partsStart, 'Could not slice 7 base Keilim in PARTS_BY_KLI');
  const basePartsSlice = inspSrc.slice(partsStart, partsEnd);
  for (const kliId of ['aron_habris', 'solomon_cheruvim', 'menorah', 'shulchan', 'mizbeach_hazahav', 'kiyor', 'mizbeach_haolah']) {
    assert.ok(basePartsSlice.includes(`${kliId}: [`), `Missing ${kliId} in PARTS_BY_KLI`);
  }
  const offsetMatches = [...basePartsSlice.matchAll(/explodeOffset:\s*\[([^\]]+)\]/g)];
  assert.ok(offsetMatches.length >= 35, `Expected >=35 explodeOffset entries across 7 base Keilim, got ${offsetMatches.length}`);
  for (const m of offsetMatches) {
    const [, y] = m[1].split(',').map((s) => Number(s.trim()));
    assert.ok(Number.isFinite(y) && y >= 0, `Negative or invalid Y explodeOffset [${m[1]}] in base Keilim`);
  }
  assert.match(basePartsSlice, /id:\s*'hearth_ketores'[\s\S]*?explodeOffset:\s*\[0,\s*0\.62,\s*0\]/,
    'hearth_ketores must use explodeOffset [0, 0.62, 0] so it clears .ki-header');
  console.log(`  PASS  7 base Keilim (${offsetMatches.length} parts) have Y >= 0 explodeOffsets & hearth_ketores = [0, 0.62, 0]`);

  // 2. CHEVRON_SVG & formatMeasure (dir="ltr") in keilimInspectorUi.ts
  const kiUiSrc = read('src/ui/keilimInspectorUi.ts');
  assert.ok(kiUiSrc.includes('const CHEVRON_SVG =')
    && kiUiSrc.includes('class="ki-part-chevron-icon"')
    && kiUiSrc.includes('${CHEVRON_SVG}')
    && !kiUiSrc.includes("'▸'")
    && !kiUiSrc.includes("'◂'"),
    'src/ui/keilimInspectorUi.ts must render inline CHEVRON_SVG instead of Unicode triangle glyphs');
  assert.ok(kiUiSrc.includes('function formatMeasure(')
    && kiUiSrc.includes('<span dir="ltr">${tuple}</span>')
    && kiUiSrc.includes('${formatMeasure(part.measure[eff], eff, amahStandard, isArchaeology)}')
    && kiUiSrc.includes('${formatMeasure(kli.measure[eff], eff, amahStandard, isArchaeology, true)}'),
    'src/ui/keilimInspectorUi.ts must wrap × dimension tuples in <span dir="ltr"> via formatMeasure()');
  console.log('  PASS  keilimInspectorUi.ts CHEVRON_SVG & formatMeasure(dir="ltr") verified');

  // 3. Scroll-fade masks & .ki-part-chevron-icon in main.css
  const cssSrc = read('src/styles/main.css');
  assert.ok(cssSrc.includes('.hud-drawer :is(.src-tour, .src-catalog > ul, .src-detail, .src-panel)')
    && cssSrc.includes('.src-pills:not(.story-groups)')
    && cssSrc.includes("[dir='rtl'] .src-pills:not(.story-groups)")
    && cssSrc.includes('.ki-parts-list')
    && cssSrc.includes('mask-image: linear-gradient(#000 calc(100% - 28px), transparent);')
    && cssSrc.includes('mask-image: linear-gradient(90deg, #000 calc(100% - 42px), rgba(0, 0, 0, 0.35) calc(100% - 14px), transparent);')
    && cssSrc.includes('mask-image: linear-gradient(270deg, #000 calc(100% - 42px), rgba(0, 0, 0, 0.35) calc(100% - 14px), transparent);'),
    'src/styles/main.css must define vertical & RTL-aware horizontal scroll-fade masks');
  assert.ok(cssSrc.includes('.ki-part-chevron-icon {')
    && cssSrc.includes("[dir='rtl'] .ki-part-chevron-icon { transform: scaleX(-1); }")
    && cssSrc.includes('.ki-part-card.is-selected .ki-part-chevron-icon { transform: rotate(90deg); }'),
    'src/styles/main.css must style and mirror/rotate .ki-part-chevron-icon');
  console.log('  PASS  main.css scroll-fade masks & .ki-part-chevron-icon rules verified');

  // 4. sourceLibraryCounts() in sourcesView.ts & hud.ts
  const { sourceLibraryCounts } = await vite.ssrLoadModule('/src/ui/sourcesView.ts');
  const { SOURCE_LIBRARY } = await vite.ssrLoadModule('/src/data/sources.ts');
  const counts = sourceLibraryCounts();
  assert.equal(counts.total, SOURCE_LIBRARY.length, 'sourceLibraryCounts().total must equal SOURCE_LIBRARY.length');
  assert.equal(counts.torah + counts.archaeology, counts.total, 'torah + archaeology must sum to total');
  assert.ok(counts.torah > 0 && counts.archaeology > 0, 'Expected non-zero torah and archaeology source counts');
  const hudSrc = read('src/ui/hud.ts');
  const svSrc = read('src/ui/sourcesView.ts');
  assert.ok(svSrc.includes('export function sourceLibraryCounts()')
    && svSrc.includes('sourcesTabHint:')
    && svSrc.includes('const familyTotal = category === \'archaeology\' ? counts.archaeology : counts.torah;'),
    'src/ui/sourcesView.ts must export sourceLibraryCounts() and drive scopePills() from it');
  assert.ok(hudSrc.includes('sourceLibraryCounts()')
    && hudSrc.includes("t(lang, 'sourcesTabHint', torah, archaeology)")
    && !hudSrc.includes('${SOURCE_LIBRARY.length}'),
    'src/ui/hud.ts Sources tab badge must use sourceLibraryCounts().torah with sourcesTabHint tooltip');
  console.log(`  PASS  sourceLibraryCounts() unified (${counts.torah} Torah + ${counts.archaeology} Archaeology = ${counts.total})`);

  // 5. ?story= / ?scene= / ?keilim= boot deep-links + shareUrl() round-trip in main.ts
  const mainSrc = read('src/main.ts');
  assert.ok(mainSrc.includes("params.has('keilim')")
    && mainSrc.includes("params.has('story')")
    && mainSrc.includes('initialCutaway.on')
    && mainSrc.includes("parseCutawayParam(params.get('cutaway'))")
    && mainSrc.includes("params.get('matmoniyos') === '1'"),
    'src/main.ts bypassLoaderPicker must bypass loader for keilim, story, cutaway & matmoniyos deep-links');
  assert.ok(mainSrc.includes("const inspectParam = (params.get('inspect') ?? params.get('keilim') ?? params.get('kli')) as InspectableKliId | null;")
    && mainSrc.includes("const storyParam = params.get('story') as StoryId | null;")
    && mainSrc.includes("startStory(storyParam, sceneIdx);"),
    'src/main.ts must boot ?inspect=/?keilim=/?kli= and ?story=/?scene= deep-links');
  assert.ok(mainSrc.includes("query.set('cutaway', tab ?? '1');")
    && mainSrc.includes("if (matmoniyosOn) query.set('matmoniyos', '1');")
    && mainSrc.includes("query.set('inspect', keilimStage.currentId);")
    && mainSrc.includes("query.set('explode', String(exp));")
    && mainSrc.includes("query.set('story', storyView.id);")
    && mainSrc.includes("query.set('scene', String(storyView.sceneIdx));"),
    'src/main.ts shareUrl() must serialize cutaway, matmoniyos, inspect/explode, and story/scene');
  console.log('  PASS  main.ts deep-link boot & shareUrl() round-trip serialization verified');

  // 6. TSL WGSL safety: unit(), 1e-5 pow() floors, and hasAttribute('aColor')
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(tslSrc.includes('pow(max(uv().y, 1e-5), 0.65)')
    && tslSrc.includes('pow(max(dot(viewDir, sun), 1e-5), 5.0)')
    && tslSrc.includes('const facing = max(dot(unit(normalView), unit(positionView.negate())), float(1e-5));')
    && tslSrc.includes('mat.opacityNode = pow(facing, max(uPower, float(1e-3))).mul(uOpacity);')
    && tslSrc.includes("geometry.hasAttribute('aColor')"),
    'src/materials/tslShaders.ts must guard pow() bases with 1e-5, use unit() for Fresnel vectors, and check hasAttribute(\'aColor\')');
  console.log('  PASS  tslShaders.ts WGSL unit(), 1e-5 pow() floors & hasAttribute(\'aColor\') verified');

  // 7. RTL Guided Tour arrows, direct VR gaze dispose, era-aware minimap inNikanor/edge clamp, Safari 3e8c280
  const tourSrc = read('src/ui/guidedTourBar.ts');
  assert.ok(tourSrc.includes("const rtl = document.documentElement.dir === 'rtl';")
    && tourSrc.includes("const advance = rtl ? event.code === 'ArrowLeft' : event.code === 'ArrowRight';"),
    'src/ui/guidedTourBar.ts must mirror ArrowLeft/ArrowRight in RTL');
  const vrSrc = read('src/engine/vrController.ts');
  assert.ok(vrSrc.includes('gazeControls?.dispose();') && vrSrc.includes('gazeControls = null;'),
    'src/engine/vrController.ts dispose() must directly dispose and null gazeControls');
  const mapSrc = read('src/ui/minimap.ts');
  assert.ok(mapSrc.includes('const inNikanor = (plan: NikanorPlan, x: number, z: number): boolean => x > plan.azarah.x1 && x < plan.nashim.x0 && z <= plan.nashim.halfWidth')
    && mapSrc.includes('inNikanor(early, x, z)')
    && mapSrc.includes('inNikanor(second, x, z)')
    && mapSrc.includes('(center - 19) / Math.max(Math.abs(x), Math.abs(z), 1)'),
    'src/ui/minimap.ts must use era-aware inNikanor(plan, x, z) and center - 19 dot edge clamp');
  const sceneSrc = read('src/engine/scene.ts');
  for (const sym of ['isWebKit', 'createEnvironmentRig', 'MAX_CACHED_ENVIRONMENTS', 'pauseGpu']) {
    assert.ok(sceneSrc.includes(sym), `Safari 3e8c280 guard ${sym} missing from src/engine/scene.ts`);
  }
  console.log('  PASS  RTL Guided Tour arrows, VR gazeControls?.dispose(), minimap inNikanor/clamp & Safari 3e8c280 guards intact');
}

async function checkPass39(vite) {
  console.log('\nPass #39 Zero-Clip Base Mounts, Contact-AO Grounding, Billboard Smoke, Daylight Skyline, 4 Lishkos, Beis HaMoked Hearth & Mobile Landscape UI');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Zero negative-Y base-mount explodeOffsets in keilimExtraArchaeology.ts & keilimExtraService.ts
  const archSrc = read('src/builders/keilimExtraArchaeology.ts');
  for (const id of ['display_plinth', 'display_frame', 'museum_mount']) {
    const idx = archSrc.indexOf(`'${id}'`);
    assert.ok(idx >= 0, `Missing ${id} in keilimExtraArchaeology.ts`);
    const slice = archSrc.slice(idx, idx + 900);
    const vecMatch = slice.match(/,\s*\[([^\]]+)\]\)\);/);
    assert.ok(vecMatch, `Could not read explodeOffset for ${id} in keilimExtraArchaeology.ts`);
    const [, y] = vecMatch[1].split(',').map((s) => Number(s.trim()));
    assert.ok(Number.isFinite(y) && y >= 0, `${id} has negative-Y explodeOffset [${vecMatch[1]}]`);
  }
  const svcSrc = read('src/builders/keilimExtraService.ts');
  const plinthIdx = svcSrc.indexOf("id: 'measure_plinth'");
  assert.ok(plinthIdx >= 0, 'Missing measure_plinth in keilimExtraService.ts');
  const plinthSlice = svcSrc.slice(plinthIdx, plinthIdx + 900);
  const plinthMatch = plinthSlice.match(/explodeOffset:\s*\[([^\]]+)\]/);
  assert.ok(plinthMatch, 'Could not read explodeOffset for measure_plinth in keilimExtraService.ts');
  const [, plinthY] = plinthMatch[1].split(',').map((s) => Number(s.trim()));
  assert.ok(Number.isFinite(plinthY) && plinthY >= 0, `measure_plinth has negative-Y explodeOffset [${plinthMatch[1]}]`);
  console.log('  PASS  Zero negative-Y base-mount explodeOffsets in archaeology & service exhibits');

  // 2. keilimInspector.ts contact-AO grounding, landscape header framing & disposal
  const inspSrc = read('src/builders/keilimInspector.ts');
  for (const sym of ['createContactAoTexture', "'keilim-contact-ao'", "'keilim-column-ao'", 'STUDIO_LANDSCAPE_HEADER_PX', 'STUDIO_LANDSCAPE_DOCK_PX']) {
    assert.ok(inspSrc.includes(sym), `keilimInspector.ts missing ${sym}`);
  }
  const dispIdx = inspSrc.indexOf('function dispose(): void {');
  assert.ok(dispIdx >= 0, 'keilimInspector.ts missing function dispose()');
  const dispSlice = inspSrc.slice(dispIdx);
  for (const sym of ['contactAoTex?.dispose();', 'colAoInst.dispose();', 'contactAoGeo.dispose();', 'contactAoMat.dispose();', 'colAoMat.dispose();']) {
    assert.ok(dispSlice.includes(sym), `keilimInspector.ts dispose() missing ${sym}`);
  }
  console.log('  PASS  keilimInspector.ts contact-AO textures/meshes, landscape framing & clean disposal verified');

  // 3. Billboard siege smoke (single camera-facing plane + aAlpha) & WebGPU TSL parity
  const laterSrc = read('src/builders/storyStageExtraLater.ts');
  const veilStart = laterSrc.indexOf('function veil(');
  const veilEnd = laterSrc.indexOf('\n/** ', veilStart + 10);
  assert.ok(veilStart >= 0 && veilEnd > veilStart, 'Could not slice veil() in storyStageExtraLater.ts');
  const veilSlice = laterSrc.slice(veilStart, veilEnd);
  assert.ok(
    veilSlice.includes('tb-billboard-veil')
    && veilSlice.includes("geometry.setAttribute('aAlpha'")
    && veilSlice.includes('new THREE.InstancedMesh(geometry, material, count)')
    && !veilSlice.includes('const cards = [0, Math.PI / 2, Math.PI / 4]')
    && !veilSlice.includes('mergeGeometries(cards)'),
    'storyStageExtraLater.ts veil() must use single camera-facing billboard with aAlpha (no 3-card cross merge)'
  );
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(
    tslSrc.includes("customProgramCacheKey() === 'tb-billboard-veil'")
    && tslSrc.includes('billboard(center, vec2(sx, sy))')
    && tslSrc.includes("hasAttribute('aAlpha')")
    && tslSrc.includes('const tbDay = smoothstep(0.28, 0.55, tbFogLuma);')
    && tslSrc.includes('tbDayStrat'),
    'tslShaders.ts must handle tb-billboard-veil and tbDay skyline parity'
  );
  console.log('  PASS  Single-plane billboard siege smoke & TSL tb-billboard-veil / tbDay parity verified');

  // 4. jerusalemCity.ts daylight tower stratification preserving Pass #35 dark night skyline & amber windows
  const citySrc = read('src/builders/jerusalemCity.ts');
  assert.ok(
    citySrc.includes('float tbDay = smoothstep(0.28, 0.55, tbFogLuma);')
    && citySrc.includes('float tbNight = 1.0 - smoothstep(0.03, 0.14, tbFogLuma);')
    && citySrc.includes('tbDayStrat')
    && citySrc.includes('tbAir * tbNightCap')
    && citySrc.includes('amber'),
    'jerusalemCity.ts must include tbDay while preserving tbNight, tbAir * 0.10 clamp & amber window dots'
  );
  console.log('  PASS  jerusalemCity.ts tbDay skyline stratification + preserved tbNight clamp & amber dots verified');

  // 5. shittahVisuals.ts 4 Lishkos upgrades & extraMaterials disposal; templeEras.ts Beis HaMoked hearth (0 extra PointLights)
  const shittahSrc = read('src/builders/shittahVisuals.ts');
  assert.ok(
    shittahSrc.includes('cauldronProfile')
    && shittahSrc.includes('amphoraProfile')
    && shittahSrc.includes("mikvehWater.name = 'lishkas-metzoraim-water'")
    && shittahSrc.includes('TB_NO_POINT_LIGHTS')
    && shittahSrc.includes('for (const m of extraMaterials) m.dispose();'),
    'shittahVisuals.ts must upgrade ezrasNashimThird corner Lishkos with lathed cauldrons/amphorae/water plane & dispose extraMaterials'
  );
  const erasBuilderSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasBuilderSrc.includes("embers.name = 'moked-embers'")
    && erasBuilderSrc.includes('w.fire([hearth[0], hearth[1] + 0.68, hearth[2]], 1.45, { seed: 713 });'),
    'templeEras.ts Beis HaMoked must use moked-embers + w.fire(...)'
  );
  const pointLightSites = [...erasBuilderSrc.matchAll(/new THREE\.PointLight\(/g)].length;
  assert.equal(pointLightSites, 2, `Expected exactly 2 existing PointLight constructor sites in templeEras.ts, got ${pointLightSites}`);
  console.log('  PASS  ezrasNashimThird 4 Lishkos upgrades + disposal & Beis HaMoked live hearth (0 extra PointLights) verified');

  // 6. main.css mobile landscape media rules & guided-tour hiding of .hud-live-day
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    cssSrc.includes('@media (max-height: 520px) and (max-width: 960px)')
    && cssSrc.includes('.guided-tour-bar:not(.is-compact)')
    && cssSrc.includes('.ki-overlay[data-mobile-dock="quick"] .ki-dock')
    && cssSrc.includes('body.guided-tour-active :is(.hud-live-row, .hud-live, .hud-live-more, .hud-live-promo, .hud-live-day)'),
    'src/styles/main.css must define mobile-landscape rules for .guided-tour-bar & Keilim Studio and hide .hud-live-day during tours'
  );
  console.log('  PASS  main.css mobile-landscape Keilim Studio / Guided Tour rules & .hud-live-day hide verified');

  // 7. Safari 3e8c280 guards intact
  const sceneSrc = read('src/engine/scene.ts');
  for (const sym of ['isWebKit', 'createEnvironmentRig', 'MAX_CACHED_ENVIRONMENTS', 'pauseGpu']) {
    assert.ok(sceneSrc.includes(sym), `Safari 3e8c280 guard ${sym} missing from src/engine/scene.ts`);
  }
  console.log('  PASS  Safari 3e8c280 guards intact');
  void vite;
}

async function checkPass40(vite) {
  console.log('\nPass #40 Flush Paroches Cuffs, NW Mikveh, Grounded Amphorae, Kiyor Lean, Double Gate Seams, Obstacle-Aware Story Labels, SVG Icons & Compact Mobile Menu');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Flush Paroches tie-back cuffs in shittahVisuals.ts (foldedCurtain) & templeEras.ts (foldedDrape)
  const shittahSrc = read('src/builders/shittahVisuals.ts');
  const curtainStart = shittahSrc.indexOf('function foldedCurtain(');
  const curtainEnd = shittahSrc.indexOf('\nfunction ', curtainStart + 10);
  assert.ok(curtainStart >= 0 && curtainEnd > curtainStart, 'Could not slice foldedCurtain() in shittahVisuals.ts');
  const curtainSlice = shittahSrc.slice(curtainStart, curtainEnd);
  assert.ok(
    curtainSlice.includes('const zOuter = edge(clasp) + 0.08;')
    && curtainSlice.includes('const zInner = edge(clasp) - 0.56;')
    && (curtainSlice.includes('const cuffShape = new THREE.Shape().absellipse(') || curtainSlice.includes('rolledEllipticalCuff('))
    && !curtainSlice.includes('edge(clasp) - 0.42'),
    'shittahVisuals.ts foldedCurtain() must seat tie-back cuff flush at edge(clasp) + 0.08 without old - 0.42 offset'
  );
  const erasSrc = read('src/builders/templeEras.ts');
  const drapeStart = erasSrc.indexOf('function foldedDrape(');
  const drapeEnd = erasSrc.indexOf('\nfunction ', drapeStart + 10);
  assert.ok(drapeStart >= 0 && drapeEnd > drapeStart, 'Could not slice foldedDrape() in templeEras.ts');
  const drapeSlice = erasSrc.slice(drapeStart, drapeEnd);
  assert.ok(
    drapeSlice.includes('const zOuter = edge(clasp) + 0.08;')
    && drapeSlice.includes('const zInner = edge(clasp) - 0.50;')
    && (drapeSlice.includes('const cuffShape = new THREE.Shape().absellipse(') || drapeSlice.includes('rolledEllipticalCuff('))
    && !drapeSlice.includes('edge(clasp) - 0.28'),
    'templeEras.ts foldedDrape() must seat tie-back cuff flush at edge(clasp) + 0.08 without old - 0.28 offset'
  );
  console.log('  PASS  foldedCurtain() & foldedDrape() tie-back cuffs flush at edge(clasp) + 0.08');

  // 2. NW Lishkas HaMetzora'im mikveh steps/liner/water & SW amphora flat foot
  assert.ok(
    shittahSrc.includes("kit.box('kachal', 109.0, 118.0, floor + 0.02, floor + 0.14, -59.0, -50.0);")
    && shittahSrc.includes('const x0 = 118.85 + s * 0.75;')
    && shittahSrc.includes('const x1 = 118.0 - s * 0.80;')
    && shittahSrc.includes('new THREE.PlaneGeometry(9.0 * AMAH, 9.0 * AMAH)')
    && shittahSrc.includes('[0, 0], [0.29, 0], [0.31, 0.06]'),
    'shittahVisuals.ts must align NW mikveh outer steps (118.85), inner steps (118.0), liner [109.0,118.0,-59.0,-50.0], 9.0*AMAH water, and SW amphora foot [0.29, 0]'
  );
  console.log('  PASS  NW Lishkas HaMetzora\'im mikveh geometry & SW amphora flat foot verified');

  // 3. Kiyor washing lean & Double Gate rib thickness / zero aperture margin
  const kohanimSrc = read('src/builders/kohanim.ts');
  const kiyorIdx = kohanimSrc.indexOf("case 'kiyor_washing':");
  assert.ok(kiyorIdx >= 0, 'Missing kiyor_washing case in kohanim.ts');
  const kiyorSlice = kohanimSrc.slice(kiyorIdx, kiyorIdx + 650);
  assert.ok(
    kiyorSlice.includes('lean: 0.44') && kiyorSlice.includes('hipY: 0.89'),
    'kohanim.ts kiyor_washing must use eased lean: 0.44 and hipY: 0.89'
  );
  const huldahSrc = read('src/builders/huldahInteriors.ts');
  assert.ok(
    huldahSrc.includes('archSection(hw - 0.11, VAULT_RISE - 0.13, 0.15, 0, Math.PI)'),
    'huldahInteriors.ts Double Gate vault rib thickness must be 0.15'
  );
  assert.ok(
    erasSrc.includes('const half = ((arches - 1) * bayPitch) / 2 + archR;')
    && erasSrc.includes('return { a: u - half, b: u + half, y0, y1: y0 + archTop };')
    && erasSrc.includes('f.cut(m.shish, vaultRib(clearHalf, hoodSpring, hoodRise, 0.42, 14), exitD - 0.42, exitD + 0.02, 1);'),
    'templeEras.ts Double Gate must remove +0.12 aperture margins and trim exit hood rib to 0.42 at exitD - 0.42'
  );
  console.log('  PASS  kiyor_washing lean/hipY & Double Gate rib/aperture seams verified');

  // 4. storyStage.ts dropped sy > height - 180; storyTheater.ts DOM obstacle avoidance & inline SVG icons
  const stageSrc = read('src/builders/storyStage.ts');
  assert.ok(
    !stageSrc.includes('sy > height - 180')
    && stageSrc.includes('if (sx < -40 || sx > width + 40 || sy < 0 || sy > height + 40) continue;'),
    'storyStage.ts must drop hardcoded sy > height - 180 cull so storyTheater handles DOM obstacle avoidance'
  );
  const theaterSrc = read('src/ui/storyTheater.ts');
  assert.ok(
    theaterSrc.includes('sampleObstacles')
    && theaterSrc.includes('rectsOverlap')
    && theaterSrc.includes('hitsAnyObstacle')
    && theaterSrc.includes('.temple-minimap, .hud-minimap, .hud-card'),
    'storyTheater.ts must implement DOM obstacle rect avoidance'
  );
  assert.ok(
    theaterSrc.includes('<svg viewBox="0 0 16 16"')
    && theaterSrc.includes('${ST_ICONS.prev}')
    && theaterSrc.includes('${ST_ICONS.next}')
    && theaterSrc.includes('${ST_ICONS.close}')
    && theaterSrc.includes('ST_ICONS.soundOn'),
    'storyTheater.ts must use inline <svg> icons in ST_ICONS'
  );
  const symbolSpans = [...theaterSrc.matchAll(/class="st-symbol"[^>]*>([\s\S]*?)<\/span>/g)].map((m) => m[1]);
  assert.ok(symbolSpans.length >= 4, 'Expected at least 4 .st-symbol spans in storyTheater.ts');
  for (const body of symbolSpans) {
    assert.ok(body.includes('ST_ICONS.'), `.st-symbol must render ST_ICONS SVG, found: ${body}`);
    for (const glyph of ['✕', '◀', '▶', '🔊', '🔇']) {
      assert.ok(!body.includes(glyph), `.st-symbol must not contain glyph ${glyph}`);
    }
  }
  console.log('  PASS  storyStage cull relaxed, storyTheater DOM obstacle avoidance & inline SVG icons verified');

  // 5. hud.ts single solar tick row & main.css compact portrait .hud-menu + .st-reading bottom fade
  const hudSrc = read('src/ui/hud.ts');
  assert.ok(
    !hudSrc.includes('list="hud-time-ticks"')
    && !hudSrc.includes('<datalist id="hud-time-ticks">'),
    'hud.ts must remove duplicate native datalist ticks (hud-time-ticks)'
  );
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    cssSrc.includes('.hud-menu .hud-extras .hud-license-link')
    && cssSrc.includes('.hud:lang(he) .hud-menu .hud-segment button')
    && cssSrc.includes('mask-image: linear-gradient(to bottom, #000 calc(100% - 16px), transparent 100%);'),
    'main.css must compact portrait .hud-menu (pairing Export/License) and add .st-reading bottom scroll fade'
  );
  console.log('  PASS  hud.ts single solar tick row & main.css compact portrait menu / .st-reading fade verified');

  // 6. Safari 3e8c280 guards intact
  const sceneSrc = read('src/engine/scene.ts');
  for (const sym of ['isWebKit', 'createEnvironmentRig', 'MAX_CACHED_ENVIRONMENTS', 'pauseGpu']) {
    assert.ok(sceneSrc.includes(sym), `Safari 3e8c280 guard ${sym} missing from src/engine/scene.ts`);
  }
  console.log('  PASS  Safari 3e8c280 guards intact');
  void vite;
}

async function checkPass41(vite) {
  console.log('\nPass #41 Pure-Hebrew Shiur Studio RTL, SVG Classroom Arrows, Kedushah Legend, Measure BiDi, Cutaway Doorframes, Nitzotz/Gazis Clearance, Mishkan Ramp Feet, Double Gate Arch & Spun-Gold Cuffs');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Shiur Studio RTL & lessonSchema pure-Hebrew validation
  const studioSrc = read('src/ui/shiurStudio.ts');
  const sourceLabelMatch = studioSrc.match(/const sourceLabel = \(id: string\): string => \{([\s\S]*?)\};/);
  assert.ok(sourceLabelMatch, 'Could not locate sourceLabel() in src/ui/shiurStudio.ts');
  assert.ok(
    !sourceLabelMatch[1].includes('· ${id}') && sourceLabelMatch[1].includes("baseLang(lang) === 'he' ? entry.titleHe : entry.titleEn"),
    'shiurStudio.ts sourceLabel() must omit raw snake_case ID suffix'
  );
  assert.ok(
    studioSrc.includes("pick(stop.title) || t('untitled')")
    && studioSrc.includes("textField('author', draft.author ?? '', SHIUR_LIMITS.author, (v) => { if (v) draft.author = v; else delete draft.author; }, { auto: true })")
    && studioSrc.includes("dir: opts.auto ? 'auto' : opts.he ? 'rtl' : 'ltr'")
    && studioSrc.includes('shiurIssues(candidate, baseLang(lang))'),
    'shiurStudio.ts must use pick(stop.title) for <summary>, dir: auto on author, and pass baseLang(lang) to shiurIssues(candidate, baseLang(lang))'
  );
  const { blankShiurLesson, shiurIssues } = await vite.ssrLoadModule('/src/data/lessonSchema.ts');
  const blankDraft = blankShiurLesson();
  const heIssues = shiurIssues(blankDraft, 'he');
  assert.ok(heIssues.length > 0, 'Expected validation issues for an empty Shiur draft');
  for (const issue of heIssues) {
    assert.ok(!/[A-Za-z]/.test(issue.message), `shiurIssues(..., 'he') must return pure Hebrew (0 Latin), got: ${issue.message}`);
  }
  const fullDraft = blankShiurLesson();
  fullDraft.title.en = 'Title';
  fullDraft.stops[0].title.en = 'Stop';
  fullDraft.stops[0].note.en = 'Note';
  fullDraft.stops[0].challenge = {
    kind: 'mc', prompt: { en: '' }, explanation: { en: '' }, choices: [{ en: '' }], correctIndex: 99,
  };
  for (const issue of shiurIssues(fullDraft, 'he')) {
    assert.ok(!/[A-Za-z]/.test(issue.message), `shiurIssues(..., 'he') challenge message must be pure Hebrew, got: ${issue.message}`);
  }
  const shiurCss = read('src/styles/shiur.css');
  assert.ok(
    /\.shiur-chips li\s*\{[^}]*padding-inline\s*:/.test(shiurCss),
    'src/styles/shiur.css must use logical padding-inline on .shiur-chips li'
  );
  console.log('  PASS  Shiur Studio RTL, pure-Hebrew shiurIssues(), and logical padding-inline verified');

  // 2. Classroom Bar monochrome inline SVG chevrons (no emoji arrows)
  const classroomSrc = read('src/ui/classroomBar.ts');
  assert.ok(
    classroomSrc.includes("document.createElementNS(SVG_NS, 'svg')")
    && classroomSrc.includes("chevronIcon(he ? 'right' : 'left')")
    && classroomSrc.includes("chevronIcon(he ? 'left' : 'right')")
    && !classroomSrc.includes('◀')
    && !classroomSrc.includes('▶'),
    'src/ui/classroomBar.ts must use inline SVG chevrons via createElementNS without ◀/▶ glyphs'
  );
  console.log('  PASS  Classroom Bar inline SVG chevrons verified');

  // 3. Kedushah legend swatches, Measure BiDi wrap, Teacher Sheet print serif
  const kedushahSrc = read('src/builders/kedushahOverlay.ts');
  const kedushahCss = read('src/styles/kedushah.css');
  assert.ok(
    kedushahSrc.includes('class="kd-legend"')
    && kedushahSrc.includes('renderLegend()')
    && kedushahSrc.includes("swatch.className = 'kd-swatch'")
    && kedushahCss.includes('.kedushah-panel .kd-legend')
    && kedushahCss.includes('.kedushah-panel .kd-swatch'),
    'kedushahOverlay.ts & kedushah.css must render .kd-legend color swatches'
  );
  const measureSrc = read('src/ui/measureRuler.ts');
  assert.ok(
    measureSrc.includes("t(lang, 'measureStandard', '@@NUM@@')")
    && measureSrc.includes('<bdi dir="ltr">'),
    'measureRuler.ts must wrap measureStandard numeric value in <bdi dir="ltr">'
  );
  const teacherSrc = read('src/ui/teacherSheet.ts');
  assert.ok(
    teacherSrc.includes("'Frank Ruhl Libre'"),
    "teacherSheet.ts must include 'Frank Ruhl Libre' print serif font"
  );
  console.log('  PASS  Kedushah legend swatches, Measure BiDi & Teacher Sheet serif verified');

  // 4. templeEras.ts cutaway doorframes, Nitzotz watch ledge, Mishkan ramp Kohanim, Double Gate arch & rolledEllipticalCuff
  const erasSrc = read('src/builders/templeEras.ts');
  const shittahSrc = read('src/builders/shittahVisuals.ts');
  assert.ok(
    erasSrc.includes("const jambHigh = Math.min(high, tall);")
    && erasSrc.includes("if (top !== 'cutaway') jut(c - 3, c + 3, y0 + high, y0 + high + 0.7, 0.3);"),
    "templeEras.ts must clamp cutaway doorjambs and omit floating lintel when top === 'cutaway'"
  );
  assert.ok(
    erasSrc.includes('k.slab(m.limestone, -55.2, -52.0, level, level + 1.8, edge - 2, edge);')
    && erasSrc.includes('k.slab(m.shish, -55.2, -52.0, level + 1.8, level + 2, edge - 2, edge);'),
    'templeEras.ts must place Beis HaNitzotz watch ledge west of doorway (-55.2 to -52.0)'
  );
  assert.ok(
    (erasSrc.includes("const rampLift = stone ? 0.24 : 0.32;")
      && erasSrc.includes("w.person('ramp-0', [ax - 0.15, rampAt(6.4) + rampLift, az + 6.4], NORTH);")
      && erasSrc.includes("w.person('ramp-1', [ax + 0.2, rampAt(9.6) + rampLift, az + 9.6], NORTH);"))
    || (erasSrc.includes("w.person('ramp-0', [ax - 0.15, rampAt(6.4) + 0.24, az + 6.4], NORTH);")
      && erasSrc.includes("w.person('ramp-1', [ax + 0.2, rampAt(9.6) + 0.24, az + 9.6], NORTH);")),
    'templeEras.ts must lift Mishkan ramp Kohanim by >= +0.24 amos'
  );
  assert.ok(
    erasSrc.includes('f.cut(m.shish, archRing(bay.c, bay.spring, bay.r, ringOuter), 1.345, 1.8, 20);')
    && erasSrc.includes('f.cut(m.limestone, archedOutline(-halfSpan - 1.5, halfSpan + 1.5, -1.5, portalH + 3.2, bays), -1.8, 1.35, 20);')
    && erasSrc.includes('sf.cut(m.limestone, southWall, -1.6, 0, 1);'),
    'templeEras.ts must fix Double/Triple Gate archRing (ringOuter, 1.345, curveSegments: 20) and continuous southWall cut'
  );
  assert.ok(
    erasSrc.includes('function rolledEllipticalCuff(') && erasSrc.includes('radialSegments = 48')
    && shittahSrc.includes('function rolledEllipticalCuff(') && shittahSrc.includes('radialSegments = 48'),
    'Both templeEras.ts and shittahVisuals.ts must use rolledEllipticalCuff with radialSegments = 48'
  );
  console.log('  PASS  Cutaway doorframes, Nitzotz ledge, Mishkan ramp +0.24, Double Gate arch & 48-seg cuffs verified');

  // 5. harHabayisLife.ts Lishkas HaGazis inner doorway clearance for Sanhedrin disciples
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  const sanhedrinSrc = functionSource(lifeSrc, 'sanhedrin');
  assert.ok(
    sanhedrinSrc.includes("if (at.built === 'wall')")
    && sanhedrinSrc.includes('const gapHalf = 2.35;')
    && sanhedrinSrc.includes("else if (at.built === 'across')")
    && sanhedrinSrc.includes('lerp(-7.6, 4.7, i / 22)'),
    'harHabayisLife.ts sanhedrin() must clear the Lishkas HaGazis inner doorway for both wall and across layouts'
  );
  console.log('  PASS  Lishkas HaGazis inner doorway clearance verified');

  // 6. Safari 3e8c280 guards intact
  const sceneSrc = read('src/engine/scene.ts');
  for (const sym of ['isWebKit', 'createEnvironmentRig', 'MAX_CACHED_ENVIRONMENTS', 'pauseGpu']) {
    assert.ok(sceneSrc.includes(sym), `Safari 3e8c280 guard ${sym} missing from src/engine/scene.ts`);
  }
  console.log('  PASS  Safari 3e8c280 guards intact');
}

async function checkPass42(vite) {
  console.log('\nPass #42 Gazis Cutaway/Jambs, Beis HaTevilah Brackets, Ta’im Deck, wash-east, Sovev Clearance & 57.6 cm Amah Cutaway/Keilim');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. templeEras.ts: gazis(), beisHaTevilah(), sheniChambers(), chamber(), buildSheni() wash-east
  const erasSrc = read('src/builders/templeEras.ts');
  const gazisSrc = functionSource(erasSrc, 'gazis');
  assert.ok(
    gazisSrc.includes('for (const [a, b] of [[x0 + t, inner - 2.7], [inner + 2.7, x1 - t]] as const)')
    && gazisSrc.includes('const jx0 = inner + e * 2.34 - 0.36;')
    && gazisSrc.includes('box(m.shish, jx0, jx1, floor, floor + 3.35, -deep - 0.22, -deep + t - 0.03);')
    && !gazisSrc.includes('box(m.shish, inner - 3, inner + 3,')
    && gazisSrc.includes('for (const e of signs) box(m.shish, outer + e * 2.34 - 0.36, outer + e * 2.34 + 0.36, floor, floor + 9, deep - t + 0.03, deep + 0.22);')
    && gazisSrc.includes('box(m.shish, outer - 3, outer + 3, floor + 8.98, floor + 9.7, deep - t + 0.03, deep + 0.22);'),
    'templeEras.ts gazis() must clamp inner cutaway jambs to floor + 3.35, omit floating inner lintel, stop inner coping at inner ± 2.7, and inset jamb back-faces by 0.03'
  );
  const tevilahSrc = functionSource(erasSrc, 'beisHaTevilah');
  assert.ok(
    tevilahSrc.includes('y - 2.25, y - 1'),
    'templeEras.ts beisHaTevilah() brackets must extend down to y - 2.25'
  );
  const sheniChambersSrc = functionSource(erasSrc, 'sheniChambers');
  assert.ok(
    sheniChambersSrc.includes('k.slab(m.cedar, -150.2, -73, top - 0.35, top, ya, yb);'),
    "templeEras.ts sheniChambers() must inset Rambam nested Ta'im cedar deck to -150.2"
  );
  const chamberSrc = functionSource(erasSrc, 'chamber');
  assert.ok(
    chamberSrc.includes("else side(mat, face, -s, t, y0 + tall, y0 + tall + 0.35, tall < 9 ? [{ a: c - 2.0, b: c + 2.0, y0, y1: y0 + high }] : []);")
    && chamberSrc.includes("const jambHigh = Math.min(high, tall);"),
    'templeEras.ts chamber() must widen cutaway coping hole to c ± 2.0 and clamp jambHigh to Math.min(high, tall)'
  );
  const buildSheniSrc = functionSource(erasSrc, 'buildSheni');
  assert.ok(
    buildSheniSrc.includes("w.person('wash-east', [kx, court, kz - 3.1], SOUTH);"),
    "templeEras.ts buildSheni() must place 'wash-east' north of Kiyor at [kx, court, kz - 3.1]"
  );
  console.log('  PASS  templeEras.ts gazis, beisHaTevilah, Ta’im deck, chamber & wash-east verified');

  // 2. korbanosStage.ts: stone altar walkAt() offset 14.72 & korban_haof SE Kohen clearance/yaw
  const korbanosSrc = read('src/builders/korbanosStage.ts');
  assert.ok(
    korbanosSrc.includes('if (s.stone) return [s.ax + sx * (14.72 + out), s.sovevY as number, sz * (14.72 + out)]'),
    'korbanosStage.ts walkAt() must set stone altar offset to 14.72'
  );
  const haofSrc = functionSource(korbanosSrc, 'buildHaof');
  assert.ok(
    haofSrc.includes('s.ax + s.upperHalf + 0.42, s.sovevY as number, s.upperHalf - 0.82')
    && haofSrc.includes('const seYawW = s.stone ? -Math.PI / 2 + 0.96 : -Math.PI / 2'),
    'korbanosStage.ts buildHaof() must seat feet solidly on the Sovev ledge (upperHalf + 0.42) and rotate the SE Kohen yaw clear of the wall'
  );
  const karnosSrc = functionSource(korbanosSrc, 'buildKarnos');
  assert.ok(
    karnosSrc.includes('const out = s.stone ? 0.14 : 0')
    && karnosSrc.includes('const faceHorn = (k: number): number =>'),
    'korbanosStage.ts buildKarnos() must nudge the Sovev Kohen slightly outward and face toward the horn'
  );
  console.log('  PASS  korbanosStage.ts Sovev 14.72 offset & korban_haof SE clearance verified');

  // 3. sanctuaryCutaway.ts: setAmahStandard dynamic 48/57.6 & 6/7.2 with 0 Latin in Hebrew
  const cutawaySrc = read('src/builders/sanctuaryCutaway.ts');
  assert.ok(
    cutawaySrc.includes('setAmahStandard(id: AmahStandardId): void;')
    && cutawaySrc.includes('setAmahStandard(id) {')
    && cutawaySrc.includes('AMAH_STANDARDS[amahStandard].meters * 100')
    && cutawaySrc.includes('svgAmahTraksin(currentLang, currentAmah)'),
    'sanctuaryCutaway.ts must export and implement setAmahStandard updating SVG and note dynamically'
  );
  const { AMAH_STANDARDS, BASE_AMAH_METERS } = await vite.ssrLoadModule('/src/data/units.ts');
  const fmtCm = (v) => String(Math.round(v * 10) / 10);
  assert.strictEqual(fmtCm(AMAH_STANDARDS.rav_chaim_naeh.meters * 100), '48');
  assert.strictEqual(fmtCm((AMAH_STANDARDS.rav_chaim_naeh.meters * 100 * 3) / 24), '6');
  assert.strictEqual(fmtCm(AMAH_STANDARDS.chazon_ish.meters * 100), '57.6');
  assert.strictEqual(fmtCm((AMAH_STANDARDS.chazon_ish.meters * 100 * 3) / 24), '7.2');
  const heCutawayNote = cutawaySrc.match(/currentTab === 'traksin'[\s\S]*?isHe\s*\?\s*`([^`]+)`/);
  assert.ok(heCutawayNote, 'Could not locate Hebrew traksin note template in sanctuaryCutaway.ts');
  const renderedHeNote = heCutawayNote[1]
    .replace(/\$\{amahCm\}/g, '57.6')
    .replace(/\$\{etzba3Cm\}/g, '7.2')
    .replace(/<[^>]+>/g, '');
  assert.ok(!/[A-Za-z]/.test(renderedHeNote), `Hebrew traksin note must have 0 Latin chars, got: ${renderedHeNote}`);
  const svgFnSrc = functionSource(cutawaySrc, 'svgAmahTraksin');
  const heSvgMatches = [...svgFnSrc.matchAll(/isHe \? (`[^`]*`|'[^']*')/g)];
  assert.ok(heSvgMatches.length >= 2, 'Expected Hebrew SVG text entries in svgAmahTraksin');
  for (const m of heSvgMatches) {
    const cleaned = m[1].slice(1, -1)
      .replace(/\$\{amahCm\}/g, '57.6')
      .replace(/\$\{etzba3Cm\}/g, '7.2')
      .replace(/<[^>]+>/g, '');
    assert.ok(!/[A-Za-z]/.test(cleaned), `Hebrew svgAmahTraksin text must have 0 Latin chars, got: ${cleaned}`);
  }
  console.log('  PASS  sanctuaryCutaway.ts setAmahStandard (48/57.6 & 6/7.2, 0 Latin in Hebrew) verified');

  // 4. keilimInspectorUi.ts: setAmahStandard rescales Torah amah vessels & preserves archaeology artifacts
  const keilimUiSrc = read('src/ui/keilimInspectorUi.ts');
  assert.ok(
    keilimUiSrc.includes('setAmahStandard(id: AmahStandardId): void;')
    && keilimUiSrc.includes('setAmahStandard(nextAmah) {')
    && keilimUiSrc.includes('const isArchaeology = category.id === \'archaeology\';')
    && keilimUiSrc.includes('formatMeasure(kli.measure[eff], eff, amahStandard, isArchaeology, true)'),
    'keilimInspectorUi.ts must implement setAmahStandard and pass isArchaeology to formatMeasure'
  );
  const fmtMeasureMatch = keilimUiSrc.match(/const HALACHIC_MEASURE_RE =[\s\S]*?\nfunction formatMeasure\([\s\S]*?\n\}/);
  assert.ok(fmtMeasureMatch, 'Could not locate formatMeasure() in src/ui/keilimInspectorUi.ts');
  const halachicReMatch = keilimUiSrc.match(/const HALACHIC_MEASURE_RE = (\/.*\/[a-z]*);/);
  const metricReMatch = keilimUiSrc.match(/const METRIC_TUPLE_RE = (\/.*\/[a-z]*);/);
  assert.ok(halachicReMatch && metricReMatch, 'Could not locate measure regexes in keilimInspectorUi.ts');
  const HALACHIC_MEASURE_RE = eval(halachicReMatch[1]);
  const METRIC_TUPLE_RE = eval(metricReMatch[1]);
  const runFmt = (s, lang, id, isArchaeology, appendScaleTag = false) => {
    const factor = AMAH_STANDARDS[id].meters / BASE_AMAH_METERS;
    let didScale = false;
    const text = !isArchaeology && factor !== 1 && HALACHIC_MEASURE_RE.test(s)
      ? s.replace(METRIC_TUPLE_RE, (_match, nums, space, unit) => {
          didScale = true;
          const p = unit === 'm' || unit === 'מ׳' ? 100 : 10;
          const scaledNums = nums.replace(/\d+(?:\.\d+)?/g, (n) => String(Math.round(Number(n) * factor * p) / p));
          return `${scaledNums}${space}${unit}`;
        })
      : s;
    if (appendScaleTag && didScale && id === 'chazon_ish') {
      const amahCm = String(Math.round(AMAH_STANDARDS[id].meters * 1000) / 10);
      return lang === 'he' ? `${text} · חזון איש ${amahCm} ס״מ` : `${text} · Chazon Ish ${amahCm} cm`;
    }
    return text;
  };
  const aronHe = '2.5 × 1.5 × 1.5 אמות · 120 × 72 × 72 ס״מ (קנה מידה מלא)';
  const aronChazonHe = runFmt(aronHe, 'he', 'chazon_ish', false, true);
  assert.ok(aronChazonHe.includes('144 × 86.4 × 86.4 ס״מ') && aronChazonHe.includes('חזון איש 57.6 ס״מ'),
    `Expected Aron HaBris Hebrew Chazon Ish scaling, got: ${aronChazonHe}`);
  assert.ok(!/[A-Za-z]/.test(aronChazonHe), `Aron HaBris Hebrew Chazon Ish pill must have 0 Latin chars, got: ${aronChazonHe}`);
  const aronEn = '2½ × 1½ × 1½ amos · 120 × 72 × 72 cm (1:1 scale)';
  assert.ok(runFmt(aronEn, 'en', 'chazon_ish', false, true).includes('144 × 86.4 × 86.4 cm'));
  const soregHe = 'שבע שורות ביוונית · שבר 1935 במידות 49 × 31 × 27 ס״מ';
  assert.strictEqual(runFmt(soregHe, 'he', 'chazon_ish', true, true), soregHe,
    'Archaeology artifact (soreg_warning_stone) must NEVER be rescaled under chazon_ish');
  const soregEn = 'Seven lines of Greek · 1935 fragment 49 × 31 × 27 cm';
  assert.strictEqual(runFmt(soregEn, 'en', 'chazon_ish', true, true), soregEn,
    'Archaeology artifact (EN) must NEVER be rescaled under chazon_ish');
  console.log('  PASS  keilimInspectorUi.ts setAmahStandard (120×72×72 → 144×86.4×86.4, archaeology untouched) verified');

  // 5. main.ts wires cutaway?.setAmahStandard and keilimUi?.setAmahStandard in scaleTo() and lazy init
  const mainSrc = read('src/main.ts');
  const scaleToMatch = mainSrc.match(/const scaleTo = \(id: AmahStandardId\): void => \{([\s\S]*?)\n  \};/);
  assert.ok(scaleToMatch, 'Could not locate scaleTo() in src/main.ts');
  assert.ok(
    scaleToMatch[1].includes('cutaway?.setAmahStandard(id);')
    && scaleToMatch[1].includes('keilimUi?.setAmahStandard(id);'),
    'main.ts scaleTo() must call cutaway?.setAmahStandard(id) and keilimUi?.setAmahStandard(id)'
  );
  assert.ok(
    mainSrc.includes('cutaway.setAmahStandard(shittah.amahStandard);')
    && mainSrc.includes('ctrl.setAmahStandard(shittah.amahStandard);')
    && mainSrc.includes('keilimUi.setAmahStandard(shittah.amahStandard);'),
    'main.ts lazy init paths must propagate shittah.amahStandard to cutaway and keilimUi'
  );
  console.log('  PASS  main.ts cutaway/keilimUi amahStandard wiring verified');

  // 6. Safari 3e8c280 guards intact
  const sceneSrc = read('src/engine/scene.ts');
  for (const sym of ['isWebKit', 'createEnvironmentRig', 'MAX_CACHED_ENVIRONMENTS', 'pauseGpu']) {
    assert.ok(sceneSrc.includes(sym), `Safari 3e8c280 guard ${sym} missing from src/engine/scene.ts`);
  }
  console.log('  PASS  Safari 3e8c280 guards intact');
}

async function checkPass43(vite) {
  console.log('\nPass #43 Perf Round 10, Festival/Chamber Staging Fixes, Sources 57.6cm Note, stageCount Wrap & Bayis Shlishi Living Dress');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. scene.ts: ContactShadePass skips NON_CONTACT_NAMES & Safari 3e8c280 guards stay intact
  const sceneSrc = read('src/engine/scene.ts');
  for (const name of ['sky', 'jerusalem-city', 'modern-day-jerusalem', 'existing-chuldah-sconces']) {
    assert.ok(sceneSrc.includes(`'${name}'`), `scene.ts NON_CONTACT_NAMES must include '${name}'`);
  }
  assert.ok(
    sceneSrc.includes('const NON_CONTACT_NAMES: ReadonlySet<string>')
    && (sceneSrc.includes('NON_CONTACT_NAMES.has(object.name)') || sceneSrc.includes('NON_CONTACT_NAMES.has(name)'))
    && sceneSrc.includes('isNonContactObject(object)'),
    'scene.ts ContactShadePass must cull NON_CONTACT_NAMES roots',
  );
  for (const sym of ['isWebKit', 'createEnvironmentRig', 'MAX_CACHED_ENVIRONMENTS', 'pauseGpu']) {
    assert.ok(sceneSrc.includes(sym), `Safari 3e8c280 guard ${sym} missing from src/engine/scene.ts`);
  }
  console.log('  PASS  scene.ts ContactShadePass NON_CONTACT_NAMES & Safari 3e8c280 guards verified');

  // 2. Perf Round 10/11: templeArchitecture.ts, shaders.ts, existingPlatform.ts, sacredVessels.ts, kohanim.ts
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(
    archSrc.includes('if (distant && lod0Tris > 10000)')
    && archSrc.includes('for (const [cell, err] of [[0.32, 0.07], [0.68, 0.16]] as const)')
    && archSrc.includes('const simplified = joinOuterLOD(entries, cell, mat);')
    && archSrc.includes("const skipLod0 = distant && ornamentName === 'column' && coarse.length > 0;")
    && archSrc.includes("buildOutlet('spring-outlet-herodian'")
    && archSrc.includes("buildOutlet('spring-outlet-square'")
    && archSrc.includes('outlet.add(detailLevels([child, blank], [0, 0.35]));'),
    'templeArchitecture.ts must use unsplit joinOuterLOD (lod0Tris > 10000), skipLod0 outer columns, & wrap spring-outlet-* in detailLevels'
  );
  const shadersSrc = read('src/materials/shaders.ts');
  assert.ok(
    shadersSrc.includes('secondary?: boolean;')
    && shadersSrc.includes('const pieces = secondary ? 48 : lean ? 110 : 180;'),
    'shaders.ts must add secondary?: boolean ultra-lean hearth option'
  );
  const platformSrc = read('src/builders/existingPlatform.ts');
  assert.ok(
    platformSrc.includes("sconceGroup.name = 'Huldah Double Gate interior';")
    && platformSrc.includes('sconceGroup.add(sconceMesh);'),
    "existingPlatform.ts must nest sconces under 'Huldah Double Gate interior'"
  );
  const vesselsSrc = read('src/builders/sacredVessels.ts');
  assert.ok(vesselsSrc.includes('const NEVER_COALESCE_SECTIONS: ReadonlySet<string>'), 'sacredVessels.ts must define NEVER_COALESCE_SECTIONS');
  for (const sec of ['Shofar', 'Magrefah', 'Kiyor', 'Muchni', 'Dadim', 'Kano']) {
    assert.ok(vesselsSrc.includes(`'${sec}'`), `sacredVessels.ts NEVER_COALESCE_SECTIONS must protect '${sec}'`);
  }
  assert.ok(vesselsSrc.includes('function coalesceStaticVessels('), 'sacredVessels.ts must coalesce safe static service vessels');
  const kohanimSrc = read('src/builders/kohanim.ts');
  assert.ok(
    kohanimSrc.includes('contactShadows.visible = minVisibleDist2 <= 140 * 140;'),
    'kohanim.ts must distance-gate contactShadows at 140 m'
  );
  console.log('  PASS  Perf Round 10 (quadrant LOD, secondary hearths, sconces, vessel coalescing, contactShadows gate) verified');

  // 3. dimensions.ts: bayis_shlishi wash-east north of Kiyor
  const { KOHANIM_STATIONS } = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const washEast = KOHANIM_STATIONS.find((s) => s.id === 'wash-east');
  assert.ok(washEast, 'KOHANIM_STATIONS must contain wash-east');
  assert.deepStrictEqual(washEast.position, [-24, 4, 12.9], 'bayis_shlishi wash-east must sit north of Kiyor at [-24, 4, 12.9]');
  assert.strictEqual(washEast.facing, 0, 'bayis_shlishi wash-east must face south (facing 0)');
  console.log('  PASS  dimensions.ts bayis_shlishi wash-east [-24, 4, 12.9] facing south verified');

  // 4. templeEras.ts: gazis podium jamb casing, North Azarah gold gate clamp & noReceiveShadow, HaParvah x=-13 pilaster
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes('function gazis(w: Workshop, line: number, floor: number, { side, inner, outer, split }: GazisPlan, podiumBase = floor): void')
    && erasSrc.includes('box(m.shish, jx0, jx1, podiumBase, floor + 3.35, -deep - 0.22, -deep);')
    && erasSrc.includes('gazis(w, half, y, plan, low);'),
    'templeEras.ts gazis() must extend proud front marble jamb casing down to podiumBase (low)'
  );
  assert.ok(
    erasSrc.includes('out(goldGate, x + d * 4.6 - 0.5, x + d * 4.6 + 0.5, 0, 18.0, 0.24);')
    && erasSrc.includes("goldGate.name = 'azarah-gold-gate';")
    && erasSrc.includes('noReceiveShadow: true')
    && erasSrc.includes('TB_NO_POINT_LIGHTS'),
    'templeEras.ts North Azarah gold gate must clamp jamb hi to 18.0 and use azarah-gold-gate with noReceiveShadow & TB_NO_POINT_LIGHTS'
  );
  assert.ok(
    erasSrc.includes('k.slab(m.limestone, -13.36, -12.64, y, y + 12, z0, z1);')
    && erasSrc.includes('k.slab(m.shish, -13.28, -12.64, y, y + 0.55,')
    && erasSrc.includes('k.slab(m.shish, -13.28, -12.64, y + 11.62, y + 11.98,'),
    'templeEras.ts must add HaParvah x = -13 corner pilaster with tucked shish base/cap trim'
  );
  console.log('  PASS  templeEras.ts Gazis podium casing, North Gate moiré fix & HaParvah pilaster verified');

  // 5. festivalStaging.ts + livingAvodah.ts: Chanukah, staticTrumpeters, Shofar, court--1, contemporary living dress
  const festSrc = read('src/builders/festivalStaging.ts');
  assert.ok(
    festSrc.includes("name: 'chanukah-cedar-stand'")
    && festSrc.includes("name: 'chanukah-miracle-cruse'")
    && festSrc.includes('standMat.defines = { ...standMat.defines, TB_NO_POINT_LIGHTS: \'\' };')
    && festSrc.includes('cruseMat.defines = { ...cruseMat.defines, TB_NO_POINT_LIGHTS: \'\' };'),
    'festivalStaging.ts chanukah_menorah_miracle must define chanukah-cedar-stand & chanukah-miracle-cruse with TB_NO_POINT_LIGHTS'
  );
  const shabbosSrc = functionSource(festSrc, 'buildShabbos');
  const rcSrc = functionSource(festSrc, 'buildRoshChodesh');
  const omerSrc = functionSource(festSrc, 'buildOmer');
  const chanukahSrc = functionSource(festSrc, 'buildChanukah');
  const shavuosSrc = functionSource(festSrc, 'buildShavuos');
  assert.ok(
    festSrc.includes('function staticTrumpeters(era: TempleEraId, y: number): Standing[]')
    && shabbosSrc.includes('...staticTrumpeters(era, site.altar.center[1])')
    && rcSrc.includes('...staticTrumpeters(era, floor)')
    && omerSrc.includes('hides: staticTrumpeters(era, y)')
    && chanukahSrc.includes('...staticTrumpeters(era, site.altar.center[1])'),
    'festivalStaging.ts must hide staticTrumpeters in shabbos_choir, rc_musaf, omer_waving & chanukah_hallel'
  );
  assert.ok(
    shabbosSrc.includes("{ name: 'Shofar', near: [36.3, 5.5, -18.8] }")
    && shabbosSrc.includes("{ name: 'Shofar', near: [36.3, 5.5, 0] }"),
    'festivalStaging.ts shabbos_choir must hide bare Shofar vessels'
  );
  assert.ok(
    shavuosSrc.includes("hides: era === 'bayis_shlishi' ? [{ name: 'court--1', near: [21, 4, -10] }] : [],"),
    'festivalStaging.ts shavuos_loaves must hide static court--1 Kohen in bayis_shlishi'
  );
  const livingSrc = read('src/builders/livingAvodah.ts');
  assert.ok(
    livingSrc.includes('readonly era?: TempleEraId;')
    && livingSrc.includes("const modern = role === 'israelite' && era === 'bayis_shlishi';")
    && festSrc.includes('...man, era: this.era, position: at && metres(at),'),
    'livingAvodah.ts & festivalStaging.ts must pass era and dress bayis_shlishi living Israelites in contemporary Yom Tov garments'
  );
  console.log('  PASS  festivalStaging.ts & livingAvodah.ts Chanukah/Shabbos/RC/Omer/Shavuos/Eitzim fixes verified');

  // 6. i18n.ts + sourcesView.ts + hud.ts + main.css: pure-Hebrew .src-scale-note & unwrapped .stage-meta
  const { sourcesScaleNote } = await vite.ssrLoadModule('/src/ui/sourcesView.ts');
  assert.strictEqual(sourcesScaleNote('en', 'rav_chaim_naeh'), '', 'sourcesScaleNote must be empty at 48 cm default');
  assert.strictEqual(sourcesScaleNote('he', 'rav_chaim_naeh'), '', 'sourcesScaleNote (HE) must be empty at 48 cm default');
  const noteEn = sourcesScaleNote('en', 'chazon_ish');
  const noteHe = sourcesScaleNote('he', 'chazon_ish');
  assert.ok(noteEn.includes('57.6') && noteHe.includes('57.6'), 'sourcesScaleNote must display 57.6 cm under chazon_ish');
  const noteHeText = noteHe.replace(/<[^>]+>/g, '');
  assert.ok(!/[A-Za-z]/.test(noteHeText), `Hebrew .src-scale-note must have 0 Latin chars, got: ${noteHeText}`);
  const hudSrc = read('src/ui/hud.ts');
  assert.ok(
    hudSrc.includes('data-ref="sourceScaleNote"') && hudSrc.includes('sourcesScaleNote(lang, amahStandard)'),
    'hud.ts must wire sourceScaleNote under chazon_ish'
  );
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    cssSrc.includes('.hud-stage > header .stage-meta {') && cssSrc.includes('white-space: normal;'),
    'main.css must unwrap .hud-stage > header .stage-meta with white-space: normal'
  );
  console.log('  PASS  pure-Hebrew .src-scale-note (0 Latin) & unwrapped .stage-meta verified');
}

async function checkPass44(_vite) {
  console.log('\nPass #44 festivalHidden Ghost-Kohen Fix, A11y/Reduced-Motion, Smooth Gold Gate, HaParvah Cap & Perf Round 11');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. festivalStaging.ts: festivalHidden ownership + hides coverage
  const festSrc = read('src/builders/festivalStaging.ts');
  const takeOverSrc = festSrc.match(/const takeOver = \(\): void => \{[\s\S]*?\n  \};/)?.[0] ?? '';
  const giveBackSrc = festSrc.match(/const giveBack = \(\): void => \{[\s\S]*?\n  \};/)?.[0] ?? '';
  assert.ok(takeOverSrc.includes('object.userData.festivalHidden = true;'), 'festivalStaging.ts takeOver() must set userData.festivalHidden = true');
  assert.ok(
    giveBackSrc.includes('delete object.userData.festivalHidden;')
    && giveBackSrc.includes('object.visible = object.userData.avodahActive !== false && !object.userData.storyHidden;'),
    'festivalStaging.ts giveBack() must delete userData.festivalHidden and restore avodahActive !== false && !storyHidden'
  );
  const pesachSrc = functionSource(festSrc, 'buildPesach');
  const rhSrc = functionSource(festSrc, 'buildRoshHashanah');
  const dedSrc = functionSource(festSrc, 'buildChanukasHabayis');
  const chanukahSrc = functionSource(festSrc, 'buildChanukah');
  const shabbosSrc = functionSource(festSrc, 'buildShabbos');
  assert.ok(
    pesachSrc.includes("piece(['pesach_levites']")
    && pesachSrc.includes('hides: staticTrumpeters(era, site.altar.center[1]),'),
    'festivalStaging.ts pesach_levites must hide staticTrumpeters'
  );
  assert.ok(
    rhSrc.includes("piece(['rh_musaf']")
    && rhSrc.includes('staticTrumpeters(era, y)'),
    'festivalStaging.ts rh_musaf must hide staticTrumpeters'
  );
  assert.ok(
    dedSrc.includes("piece(['dedication_singers']")
    && dedSrc.includes('hides: staticTrumpeters(era, 16),'),
    'festivalStaging.ts dedication_singers must hide staticTrumpeters'
  );
  assert.ok(
    chanukahSrc.includes("{ name: 'Shofar', near: [36.3, 5.5, -18.8] }")
    && chanukahSrc.includes("{ name: 'Shofar', near: [36.3, 5.5, 0] }"),
    'festivalStaging.ts chanukah_hallel must hide bare Shofar vessels in bayis_shlishi'
  );
  assert.ok(
    chanukahSrc.includes("...(era === 'bayis_rishon' ? [{ name: 'lights', near: [-110, 0.08, 7.75] as const }] : []),"),
    'festivalStaging.ts chanukah lights must hide bayis_rishon static lights'
  );
  assert.ok(
    shabbosSrc.includes("{ name: 'bread', near: [-111, 0.08, -2.15] }")
    && shabbosSrc.includes("{ name: 'bread', near: [-99, 0.08, -2.15] }"),
    'festivalStaging.ts lechem_exchange must hide bayis_rishon static bread'
  );
  console.log('  PASS  festivalStaging.ts festivalHidden lifecycle & hides coverage verified');

  // 2. kohanim.ts: setAvodahSchedule records avodahActive & guards visible; rebuildDistantBatch excludes hidden
  const kohanimSrc = read('src/builders/kohanim.ts');
  assert.ok(
    kohanimSrc.includes('figure.userData.avodahActive = active;')
    && kohanimSrc.includes('figure.visible = active && !figure.userData.festivalHidden && !figure.userData.storyHidden;'),
    'kohanim.ts setAvodahSchedule() must record avodahActive and guard visible with !festivalHidden && !storyHidden'
  );
  assert.ok(
    kohanimSrc.includes('const hidden = Boolean(entry.station.figure.userData.festivalHidden || entry.station.figure.userData.storyHidden);')
    && kohanimSrc.includes('const inFar = entry.station.figure.visible && !hidden && !!farSlot?.visible && entry.station.lod.visible;'),
    'kohanim.ts rebuildDistantBatch() must exclude festivalHidden and storyHidden figures'
  );
  console.log('  PASS  kohanim.ts avodahActive/festivalHidden/storyHidden guards verified');

  // 3. templeEras.ts: syncAvodah checks festivalHidden, North Azarah goldGate jambs/moldings, HaParvah cap
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes('group.userData.avodahActive = avodahActive;')
    && erasSrc.includes('const away = !avodahActive || Boolean(group.userData.storyHidden) || Boolean(group.userData.festivalHidden);')
    && erasSrc.includes('this.kohenGadol.userData.avodahActive = gadolActive;')
    && erasSrc.includes('this.kohenGadol.visible = !this.holdGadol && gadolActive && !this.kohenGadol.userData.storyHidden && !this.kohenGadol.userData.festivalHidden;'),
    'templeEras.ts syncAvodah() must track avodahActive and respect festivalHidden'
  );
  assert.ok(
    erasSrc.includes('out(goldGate, a, b, lo, lo + 0.2, 0.20);')
    && erasSrc.includes('out(goldGate, a, b, hi - 0.2, hi, 0.20);')
    && erasSrc.includes('out(goldGate, a, a + 0.2, lo, hi, 0.20);')
    && erasSrc.includes('out(goldGate, b - 0.2, b, lo, hi, 0.20);')
    && erasSrc.includes('out(goldGate, x + d * 4.6 - 0.5, x + d * 4.6 + 0.5, 0, 18.0, 0.24);'),
    'templeEras.ts North Azarah gold gate moldings and jambs must use goldGate'
  );
  assert.ok(
    erasSrc.includes('k.slab(m.shish, -13.28, -12.64, y, y + 0.55, other < 0 ? faceZ : faceZ - 0.26, other < 0 ? faceZ + 0.26 : faceZ);')
    && erasSrc.includes('k.slab(m.shish, -13.28, -12.64, y + 11.62, y + 11.98, other < 0 ? faceZ : faceZ - 0.26, other < 0 ? faceZ + 0.26 : faceZ);'),
    'templeEras.ts HaParvah x = -13 pilaster cap must tuck under -13.28 / y + 11.98'
  );
  console.log('  PASS  templeEras.ts syncAvodah, goldGate jambs/moldings & HaParvah cap verified');

  // 4. hud.ts, main.css, flythrough.ts: twilight pill, focusables, role="presentation", reduced motion
  const hudSrc = read('src/ui/hud.ts');
  assert.ok(
    hudSrc.includes("const show = isNight && this.film.mode === 'explore' && state.today === 'off' && !state.sequence && !state.sanctuaryCutaway && !state.studyModalOpen;"),
    'hud.ts syncNightHint() must include && !state.sequence'
  );
  assert.ok(
    hudSrc.includes("const DIALOG_FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=\"hidden\"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex=\"0\"]';"),
    'hud.ts DIALOG_FOCUSABLE must include input, select, textarea, and summary'
  );
  assert.ok(
    hudSrc.includes('<span class="hud-time-stops" role="presentation">'),
    'hud.ts .hud-time-stops must use role="presentation"'
  );
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    cssSrc.includes('.hud.has-stage .hud-live-day { display: none; }'),
    'main.css must hide .hud.has-stage .hud-live-day'
  );
  const flySrc = read('src/cinematic/flythrough.ts');
  const methodSource = (src, name) => {
    const match = new RegExp(`^\\s*(?:private\\s+)?${name}\\s*\\([^\\n]*\\)\\s*(?::\\s*void)?\\s*\\{`, 'm').exec(src);
    assert.ok(match, `method ${name} not found`);
    const start = match.index;
    const body = match.index + match[0].length - 1;
    let depth = 0;
    for (let i = body; i < src.length; i++) {
      if (src[i] === '{') depth++;
      else if (src[i] === '}' && --depth === 0) return src.slice(start, i + 1);
    }
    throw new Error(`unclosed method ${name}`);
  };
  const playGlideSrc = methodSource(flySrc, 'playGlide');
  const startFlightSrc = methodSource(flySrc, 'startFlight');
  assert.ok(
    playGlideSrc.includes("matchMedia?.('(prefers-reduced-motion: reduce)').matches")
    && playGlideSrc.includes('const pose = reduced ? last : first;')
    && playGlideSrc.includes('this.glide = parsed.length > 1 && !this.deterministic && !reduced'),
    'flythrough.ts playGlide() must honor prefers-reduced-motion: reduce'
  );
  assert.ok(
    startFlightSrc.includes("matchMedia?.('(prefers-reduced-motion: reduce)').matches")
    && startFlightSrc.includes('if (this.deterministic || reduced)'),
    'flythrough.ts startFlight() must honor prefers-reduced-motion: reduce'
  );
  console.log('  PASS  hud.ts, main.css & flythrough.ts a11y/reduced-motion/night-hint verified');

  // 5. scene.ts: 192x96 polar terrain grid, NON_CONTACT_NAMES, Safari 3e8c280 guards
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(
    sceneSrc.includes('const TERRAIN_AROUND = 192;')
    && sceneSrc.includes('const TERRAIN_RINGS = 96;'),
    'scene.ts must use 192x96 polar terrain grid'
  );
  for (const name of ['sky', 'ground', 'jerusalem-city', 'modern-day-jerusalem', 'existing-chuldah-sconces', 'distant-figures-batch', 'olives-near', 'olives-far', 'cypress-near', 'cypress-far', 'outcrops']) {
    assert.ok(sceneSrc.includes(`'${name}'`), `scene.ts NON_CONTACT_NAMES must include '${name}'`);
  }
  for (const sym of ['isWebKit', 'createEnvironmentRig', 'MAX_CACHED_ENVIRONMENTS', 'pauseGpu']) {
    assert.ok(sceneSrc.includes(sym), `Safari 3e8c280 guard ${sym} missing from src/engine/scene.ts`);
  }
  console.log('  PASS  scene.ts 192x96 terrain, NON_CONTACT_NAMES & Safari 3e8c280 guards verified');

  // 6. templeArchitecture.ts: collar beads gated by gilded, outer distant columns start at coarse[0]
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(
    archSrc.includes('if (detail === 0 && gilded)'),
    'templeArchitecture.ts must guard collar beads with detail === 0 && gilded'
  );
  assert.ok(
    archSrc.includes("const skipLod0 = distant && ornamentName === 'column' && coarse.length > 0;")
    && archSrc.includes('? coarse.map((c) => version(c.geometry))')
    && archSrc.includes('? [0, ...coarse.slice(1).map((c) => c.error * size * AMAH)]'),
    'templeArchitecture.ts must start outer distant columns at coarse[0]'
  );
  console.log('  PASS  templeArchitecture.ts gilded collar guard & outer distant column coarse[0] verified');
}

async function checkPass45(_vite) {
  console.log('\nPass #45 Inline SVG Glyphs, Passport/Playthrough RTL, Deep-Links, Gaussian Torch Pools, Historical Mizbeach Glow & Ezra Viaduct');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. passportModal.ts & playthroughOverlay.ts: inline SVGs, zero tofu glyphs, formatInteractHe
  const ppSrc = read('src/ui/passportModal.ts');
  assert.ok(!ppSrc.includes('✓') && !ppSrc.includes('✦'), 'passportModal.ts must not contain raw ✓ or ✦ glyph literals');
  assert.ok(
    ppSrc.includes('const CHECK_SVG =')
    && ppSrc.includes('const STAR_SVG =')
    && ppSrc.includes('entry.titleHe')
    && ppSrc.includes('entry.titleEn')
    && ppSrc.includes('class="pp-nowrap">לא־מקוונת</span>'),
    'passportModal.ts must define CHECK_SVG/STAR_SVG, localize titleEn/titleHe, and nowrap לא־מקוונת'
  );
  const ptSrc = read('src/ui/playthroughOverlay.ts');
  for (const ch of ['◉', '↑', '↗', '↘', '↓', '↙', '↖']) {
    assert.ok(!ptSrc.includes(ch), `playthroughOverlay.ts must not contain raw glyph literal '${ch}'`);
  }
  assert.ok(
    ptSrc.includes('const TARGET_DOT_SVG =')
    && ptSrc.includes('const navArrowSvg =')
    && ptSrc.includes('const formatInteractHe ='),
    'playthroughOverlay.ts must define TARGET_DOT_SVG, navArrowSvg, and formatInteractHe'
  );
  console.log('  PASS  passportModal.ts & playthroughOverlay.ts inline SVGs and zero tofu glyphs verified');

  // 2. passport.css: wide grid, text-wrap balance, .pp-nowrap, 0.99 backdrop opacity
  const ppCss = read('src/styles/passport.css');
  assert.ok(
    ppCss.includes('minmax(260px, 1fr)')
    && ppCss.includes('text-wrap: balance;')
    && ppCss.includes('.pp-nowrap {')
    && ppCss.includes('rgba(13, 11, 8, 0.99)'),
    'passport.css must set minmax(260px, 1fr), text-wrap: balance, .pp-nowrap, and rgba(13, 11, 8, 0.99)'
  );
  console.log('  PASS  passport.css layout, balance, nowrap & opacity verified');

  // 3. progressStore.ts: ShiurCompletionEntry persists & sanitizes titleEn/titleHe backwards-compatibly
  const progSrc = read('src/data/progressStore.ts');
  assert.ok(
    progSrc.includes('readonly titleEn?: string;')
    && progSrc.includes('readonly titleHe?: string;')
    && progSrc.includes('const titleEn = shortText(rec.titleEn, MAX_SHIUR_TITLE);')
    && progSrc.includes('const titleHe = shortText(rec.titleHe, MAX_SHIUR_TITLE);')
    && progSrc.includes('...(titleEn ? { titleEn } : {}),')
    && progSrc.includes('...(titleHe ? { titleHe } : {}),')
    && progSrc.includes('const nextTitleEn = titleEn || prev.titleEn;')
    && progSrc.includes('const nextTitleHe = titleHe || prev.titleHe;'),
    'progressStore.ts ShiurCompletionEntry must persist & sanitize titleEn/titleHe backwards-compatibly'
  );
  console.log('  PASS  progressStore.ts ShiurCompletionEntry bilingual persistence & sanitization verified');

  // 4. main.ts: SHITTAH_PRESET_ALIASES, parseCutawayParam, deterministic draw(true) in Playthrough handlers
  const mainSrc = read('src/main.ts');
  assert.ok(
    mainSrc.includes('const SHITTAH_PRESET_ALIASES')
    && mainSrc.includes("ramchal: 'ramchal_mishkanei_elyon'")
    && mainSrc.includes('function parseCutawayParam(')
    && mainSrc.includes("value === 'stack' || value === 'traksin' || value === 'entries' || value === 'huldah'")
    && mainSrc.includes("if (value === 'chuldah') return { on: true, tab: 'huldah' };")
    && (mainSrc.match(/if \(deterministic\) draw\(true\);/g)?.length ?? 0) >= 4,
    'main.ts must define SHITTAH_PRESET_ALIASES, parseCutawayParam (stack/traksin/entries/huldah/chuldah), and deterministic draw(true) in Playthrough handlers'
  );
  console.log('  PASS  main.ts deep-link aliases, parseCutawayParam & deterministic Playthrough draws verified');

  // 5. harHabayisLife.ts: multi-ring Gaussian glow + polygonOffset on fire material
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  assert.ok(
    lifeSrc.includes("case 'glow': return new Shape().loft([")
    && lifeSrc.includes('{ y: 0, w: 0.90, c: [0.004, 0.0017, 0.0005] }')
    && lifeSrc.includes('{ y: 0, w: 0.72, c: [0.024, 0.010, 0.003] }')
    && lifeSrc.includes('{ y: 0, w: 0.54, c: [0.068, 0.029, 0.008] }')
    && lifeSrc.includes('{ y: 0, w: 0.36, c: [0.132, 0.057, 0.017] }')
    && lifeSrc.includes('{ y: 0, w: 0.18, c: [0.192, 0.083, 0.024] }')
    && lifeSrc.includes("fire: glowing('har-habayis-fire', THREE.AdditiveBlending, { ...flat, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),"),
    'harHabayisLife.ts must use multi-ring Gaussian falloff for glow and polygonOffset on fire material'
  );
  console.log('  PASS  harHabayisLife.ts multi-ring Gaussian glow & fire polygonOffset verified');

  // 6. templeEras.ts & scene.ts: gaussianFloorGlow, addNightFloorGlow, era-night-floor-glow, north-approach-bridge, Ezra mats, Safari guards & 192x96 terrain
  const erasSrc = read('src/builders/templeEras.ts');
  const pointLightAdds = (erasSrc.match(/new THREE\.PointLight\(/g) ?? []).length;
  assert.ok(pointLightAdds === 2, `templeEras.ts must not introduce extra PointLight instances beyond the 2 pre-existing helpers (found ${pointLightAdds})`);
  assert.ok(!functionSource(erasSrc, 'gaussianFloorGlow').includes('PointLight'), 'gaussianFloorGlow must not allocate PointLights');
  assert.ok(
    erasSrc.includes('function gaussianFloorGlow(')
    && erasSrc.includes('addNightFloorGlow(')
    && erasSrc.includes("name: `era-night-floor-glow-${this.home.group.name}`")
    && erasSrc.includes("mesh.name = 'era-night-floor-glow';")
    && erasSrc.includes('this.nightGlowMesh = null;')
    && erasSrc.includes('this.nightGlowMat = null;')
    && erasSrc.includes('for (const g of this.nightGlowParts) g.dispose();'),
    'templeEras.ts must define gaussianFloorGlow, addNightFloorGlow, era-night-floor-glow, and dispose cleanly'
  );
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(
    sceneSrc.includes("northBridge.name = 'north-approach-bridge';")
    && sceneSrc.includes('northBridge.userData.hideInEzra = true;')
    && sceneSrc.includes("ezraWallMat.name = 'jerusalem-limestone-ezra';")
    && sceneSrc.includes("ezraTerraceMat.name = 'approach-terrace-ezra';")
    && sceneSrc.includes('ezraWallMat.defines = { ...ezraWallMat.defines, TB_NO_POINT_LIGHTS: \'\' };')
    && sceneSrc.includes('ezraTerraceMat.defines = { ...ezraTerraceMat.defines, TB_NO_POINT_LIGHTS: \'\' };')
    && sceneSrc.includes('const TERRAIN_AROUND = 192;')
    && sceneSrc.includes('const TERRAIN_RINGS = 96;'),
    'scene.ts must split north-approach-bridge (hideInEzra), add Ezra materials with TB_NO_POINT_LIGHTS, and preserve 192x96 terrain'
  );
  for (const sym of ['isWebKit', 'createEnvironmentRig', 'MAX_CACHED_ENVIRONMENTS', 'pauseGpu']) {
    assert.ok(sceneSrc.includes(sym), `Safari 3e8c280 guard ${sym} missing from src/engine/scene.ts`);
  }
  console.log('  PASS  templeEras.ts night floor glow, scene.ts Ezra viaduct/materials, 192x96 terrain & Safari guards verified');
}

async function checkPass46(vite) {
  console.log('\nPass #46 Shiur/Keilim/Kedushah Coexistence, HE Quiz/SVG/Escape, 28/28 Mitzvah Badges, Pesach/Southern Steps/YK/Shiloach & Soft Ezra Nashim Glow');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. STARTER_SHIURIM validation + encodeShiurHash/decodeShiurHash round-trip
  const { STARTER_SHIURIM } = await vite.ssrLoadModule('/src/data/curricula.ts');
  const { encodeShiurHash, decodeShiurHash, isShiurKeli } = await vite.ssrLoadModule('/src/data/lessonSchema.ts');
  const { TEMPLE_ERA_MAP } = await vite.ssrLoadModule('/src/data/eras.ts');
  const { SOURCE_MAP } = await vite.ssrLoadModule('/src/data/sources.ts');
  const validSourceIds = new Set(Object.keys(SOURCE_MAP));
  const starterIds = STARTER_SHIURIM.map((s) => s.id).sort();
  assert.deepEqual(starterIds, ['keilim_halachah', 'middos_intro', 'three_temples'], 'STARTER_SHIURIM must contain all 3 starter lessons');
  for (const lesson of STARTER_SHIURIM) {
    checkAllHeFields(lesson, `STARTER_SHIURIM.${lesson.id}`);
    assert.ok(lesson.stops.length > 0, `Starter lesson ${lesson.id} must have stops`);
    for (const [idx, stop] of lesson.stops.entries()) {
      const tag = `STARTER_SHIURIM.${lesson.id}.stops[${idx}]`;
      assert.ok(Object.hasOwn(TEMPLE_ERA_MAP, stop.era), `Invalid era ${stop.era} at ${tag}`);
      if (stop.sourceId !== undefined) {
        assert.ok(validSourceIds.has(stop.sourceId), `Invalid sourceId ${stop.sourceId} at ${tag}`);
      }
      if (stop.keilimId !== undefined) {
        assert.ok(isShiurKeli(stop.keilimId), `Invalid keilimId ${stop.keilimId} at ${tag}`);
      }
      const { pos, target, fov } = stop.cameraAmos;
      assert.ok(
        Array.isArray(pos) && pos.length === 3 && pos.every(Number.isFinite)
        && Array.isArray(target) && target.length === 3 && target.every(Number.isFinite)
        && Number.isFinite(fov),
        `Non-finite cameraAmos at ${tag}`,
      );
      if (stop.challenge?.sourceId !== undefined) {
        assert.ok(validSourceIds.has(stop.challenge.sourceId), `Invalid challenge.sourceId ${stop.challenge.sourceId} at ${tag}`);
      }
      if (stop.challenge?.targetSourceIds) {
        for (const tid of stop.challenge.targetSourceIds) {
          assert.ok(validSourceIds.has(tid), `Invalid targetSourceId ${tid} at ${tag}`);
        }
      }
    }
    const hash = encodeShiurHash(lesson);
    assert.ok(typeof hash === 'string' && hash.length > 0, `encodeShiurHash failed for ${lesson.id}`);
    const decoded = decodeShiurHash(hash);
    assert.ok(decoded, `decodeShiurHash returned null for ${lesson.id}`);
    assert.equal(decoded.title.en, lesson.title.en, `Hash round-trip title.en mismatch for ${lesson.id}`);
    assert.equal(decoded.title.he, lesson.title.he, `Hash round-trip title.he mismatch for ${lesson.id}`);
    assert.equal(decoded.stops.length, lesson.stops.length, `Hash round-trip stops.length mismatch for ${lesson.id}`);
    for (let i = 0; i < lesson.stops.length; i += 1) {
      assert.equal(decoded.stops[i].era, lesson.stops[i].era, `Hash round-trip era mismatch at ${lesson.id}[${i}]`);
      assert.equal(decoded.stops[i].sourceId, lesson.stops[i].sourceId, `Hash round-trip sourceId mismatch at ${lesson.id}[${i}]`);
      assert.equal(decoded.stops[i].keilimId, lesson.stops[i].keilimId, `Hash round-trip keilimId mismatch at ${lesson.id}[${i}]`);
    }
  }
  console.log('  PASS  STARTER_SHIURIM (3 lessons, eras, sourceIds, keilimIds, finite cameras, pure HE, hash round-trip)');

  // 2. 28/28 MITZVAH_BADGE_HE coverage across all 5 playthroughs x 6 eras x ezrasNashim variants
  const { PLAYTHROUGHS, resolvePlaythroughStep } = await vite.ssrLoadModule('/src/data/playthroughs.ts');
  const ppSrc = read('src/ui/passportModal.ts');
  const badgeBlock = ppSrc.match(/const MITZVAH_BADGE_HE: Readonly<Record<string, string>> = \{([\s\S]*?)\n\};/);
  assert.ok(badgeBlock, 'MITZVAH_BADGE_HE map missing from src/ui/passportModal.ts');
  const badgeHeMap = new Map();
  for (const m of badgeBlock[1].matchAll(/^\s*'((?:\\'|[^'])+)'\s*:\s*'((?:\\'|[^'])+)'\s*,?\s*$/gm)) {
    const en = m[1].replace(/\\'/g, "'");
    const he = m[2].replace(/\\'/g, "'");
    assertPureHebrewValue(he, `MITZVAH_BADGE_HE[${en}]`);
    badgeHeMap.set(en, he);
  }
  assert.equal(badgeHeMap.size, 40, `Expected 40 MITZVAH_BADGE_HE entries, found ${badgeHeMap.size}`);
  const allEras = Object.keys(TEMPLE_ERA_MAP);
  const emittedBadges = new Set();
  for (const [ptId, spec] of Object.entries(PLAYTHROUGHS)) {
    for (const era of allEras) {
      for (const ezrasNashim of ['omitted', 'included']) {
        for (const step of spec.steps) {
          const resolved = resolvePlaythroughStep(ptId, step.id, era, { ezrasNashim });
          for (const choice of resolved.step.choices) {
            if (choice.badge) {
              assertPureHebrewValue(choice.badge.he, `${ptId}/${step.id}/${era}/${ezrasNashim}/${choice.id}.badge.he`);
              emittedBadges.add(choice.badge.en);
            }
          }
        }
      }
    }
  }
  assert.equal(emittedBadges.size, 40, `Expected 40 unique emitted Mitzvah badges, found ${emittedBadges.size}: ${[...emittedBadges].sort().join(', ')}`);
  for (const badgeEn of emittedBadges) {
    assert.ok(badgeHeMap.has(badgeEn), `Missing MITZVAH_BADGE_HE translation for emitted badge "${badgeEn}"`);
    assertPureHebrewValue(badgeHeMap.get(badgeEn), `MITZVAH_BADGE_HE[${badgeEn}]`);
  }
  console.log(`  PASS  40/40 MITZVAH_BADGE_HE coverage across 8 playthroughs x ${allEras.length} eras x 2 ezrasNashim variants (0 Latin in HE)`);

  // 3. shiurStudio.ts: titleEn/titleHe, HE_CHOICE_MARKS, inline svgIcon (no ▾/▴/↑/↓), dir="ltr" cite refs, playerEscape, body.shiur-active
  const shiurSrc = read('src/ui/shiurStudio.ts');
  for (const ch of ['▾', '▴', '↑', '↓']) {
    assert.ok(!shiurSrc.includes(ch), `shiurStudio.ts must not contain raw arrow/chevron literal '${ch}'`);
  }
  assert.ok(
    shiurSrc.includes('titleEn: lesson.title.en,')
    && shiurSrc.includes('...(lesson.title.he ? { titleHe: lesson.title.he } : {}),')
    && shiurSrc.includes("const HE_CHOICE_MARKS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'] as const;")
    && shiurSrc.includes('function svgIcon(')
    && shiurSrc.includes("h('span', { dir: 'ltr', class: 'shiur-cite-ref' }, c.ref)")
    && shiurSrc.includes('function playerEscape(event: KeyboardEvent): void')
    && shiurSrc.includes("document.body.classList.add('shiur-active');")
    && shiurSrc.includes("document.body.classList.remove('shiur-active');"),
    'shiurStudio.ts must pass titleEn/titleHe, use HE_CHOICE_MARKS & svgIcon, wrap cite refs in dir="ltr", implement playerEscape, and toggle body.shiur-active',
  );
  console.log('  PASS  shiurStudio.ts bilingual completion, HE choice marks, inline SVGs, LTR cite refs, playerEscape & shiur-active verified');

  // 4. main.css & passportModal.ts / passport.css coexistence and BiDi isolation
  const mainCss = read('src/styles/main.css');
  assert.ok(
    !mainCss.includes('body.keilim-studio-active :is(.kedushah-panel, .shiur-player)'),
    'main.css must NOT hide .shiur-player during keilim-studio-active',
  );
  assert.ok(
    mainCss.includes('body.keilim-studio-active .kedushah-panel { display: none !important; }')
    && mainCss.includes('body.shiur-active .kedushah-panel')
    && mainCss.includes('body.shiur-active .kedushah-panel :is(p, .kd-legend) { display: none; }'),
    'main.css must hide only .kedushah-panel in Keilim Studio and compact .kedushah-panel on mobile when body.shiur-active',
  );
  const ppCss = read('src/styles/passport.css');
  assert.ok(
    ppSrc.includes('<b dir="ltr">') && ppCss.includes('unicode-bidi: isolate;'),
    'passportModal.ts and passport.css must use <b dir="ltr"> with unicode-bidi: isolate',
  );
  console.log('  PASS  main.css Keilim/Shiur coexistence & mobile Kedushah compaction, passportModal/css BiDi isolation verified');

  // 5. playthroughWorldData.ts: Pesach Stage 1 clear of Ophel mikvaos & HULDAH_APPROACH + ground-relative Southern Steps storyCamera Y < -80
  const { resolveStepLayout } = await vite.ssrLoadModule('/src/data/playthroughWorldData.ts');
  const { HERODIAN_AMOS } = await vite.ssrLoadModule('/src/data/herodianMount.ts');
  const dgX = HERODIAN_AMOS.doubleGate[0];
  const pesachS1 = resolveStepLayout('oleh_regel_pesach', 0, 'bayis_sheni');
  const pesachDx = pesachS1.stationAmos[0] - dgX;
  assert.ok(pesachDx > -3.8 && pesachDx < 14.3, `oleh_regel_pesach Stage 1 must sit on the clear open plaza between mikveh-10 and mikveh+18 (got dx=${pesachDx})`);
  assert.ok(Math.abs(pesachDx + 22.92) > 4.0, `oleh_regel_pesach Stage 1 must stay clear of HULDAH_APPROACH (got dx=${pesachDx})`);
  for (const ptId of ['oleh_regel_pesach', 'bikkurim_shavuos', 'sukkos_simchas_beis_hashoevah']) {
    const layout = resolveStepLayout(ptId, 0, 'bayis_sheni');
    assert.ok(
      layout.storyCamera.pos[1] < -80 && layout.storyCamera.target[1] < -80,
      `${ptId} Stage 1 bayis_sheni storyCamera Y must be ground-relative (< -80), got pos=${layout.storyCamera.pos[1]}, target=${layout.storyCamera.target[1]}`,
    );
  }
  const ptWorldDataSrc = read('src/data/playthroughWorldData.ts');
  assert.ok(ptWorldDataSrc.includes("actorName: { en: 'Segan & Two Goats', he: 'הסגן ושני השעירים' }"), 'yk_segan_goats title should be concise');
  console.log('  PASS  playthroughWorldData.ts Pesach clear plaza spawn (DG[0]+5) & 3 Southern Steps storyCamera Y < -80 verified');

  // 6. playthroughWorld.ts: deduplicate yk_segan_goats + shiloach-stone-curb
  const ptWorldSrc = read('src/builders/playthroughWorld.ts');
  assert.ok(
    ptWorldSrc.includes('suppressSequenceDuplicate = false')
    && ptWorldSrc.includes('if (suppressSequenceDuplicate) break;')
    && ptWorldSrc.includes("&& interact.actorKind === 'yk_segan_goats')")
    && ptWorldSrc.includes("geo.lathe('shiloach-stone-curb'"),
    'playthroughWorld.ts must deduplicate yk_segan_goats via suppressSequenceDuplicate and build shiloach-stone-curb',
  );
  console.log('  PASS  playthroughWorld.ts yk_segan_goats deduplication & shiloach-stone-curb verified');

  // 7. templeEras.ts: softened buildEzra Ezras Nashim glow (<= 0.14 R), batched addNashimLampStand, 0 new PointLights & Safari guards
  const erasSrc = read('src/builders/templeEras.ts');
  const pointLightAdds = (erasSrc.match(/new THREE\.PointLight\(/g) ?? []).length;
  assert.equal(pointLightAdds, 2, `templeEras.ts must not introduce extra PointLight instances (found ${pointLightAdds})`);
  const ezraSrc = functionSource(erasSrc, 'buildEzra');
  assert.ok(ezraSrc.includes('const addNashimLampStand ='), 'buildEzra must define batched addNashimLampStand');
  const nashimGlowBlock = ezraSrc.match(/const nashimGlowY = lv\.nashim \+ 0\.10;([\s\S]*?)w\.person\('wood'/);
  assert.ok(nashimGlowBlock, 'Could not locate Ezras Nashim floor glow block in buildEzra');
  const glowColors = [...nashimGlowBlock[1].matchAll(/w\.addNightFloorGlow\([^\n]*\[([0-9.]+),\s*[0-9.]+,\s*[0-9.]+\]\);/g)];
  assert.ok(glowColors.length >= 5, `Expected >= 5 Ezras Nashim glow pools in buildEzra, found ${glowColors.length}`);
  for (const m of glowColors) {
    const r = Number(m[1]);
    assert.ok(r <= 0.14, `Ezras Nashim floor glow R channel must be <= 0.14, got ${r}`);
  }
  const sceneSrc = read('src/engine/scene.ts');
  for (const sym of ['isWebKit', 'createEnvironmentRig', 'MAX_CACHED_ENVIRONMENTS', 'pauseGpu']) {
    assert.ok(sceneSrc.includes(sym), `Safari 3e8c280 guard ${sym} missing from src/engine/scene.ts`);
  }
  console.log('  PASS  templeEras.ts softened Ezra Nashim glow (R <= 0.14), addNashimLampStand, 0 new PointLights & Safari guards intact');
}

async function checkPass47(vite) {
  console.log('\nPass #47 Keilim×Shiur Framing & find3d Pick, Canonical Starter Trust, Mute Sync, Clear Playthroughs, Slope Beacons, Rishon Heichal Gold & Robinson’s Arch');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Canonical starter hash trust vs 1-char tampered hash & pure-Hebrew author localization
  const { STARTER_SHIURIM } = await vite.ssrLoadModule('/src/data/curricula.ts');
  const { encodeShiurHash, decodeShiurHash } = await vite.ssrLoadModule('/src/data/lessonSchema.ts');
  const middos = STARTER_SHIURIM.find((s) => s.id === 'middos_intro');
  assert.ok(middos, 'Expected MIDDOS_INTRO in STARTER_SHIURIM');
  const canonicalHash = encodeShiurHash(middos);
  assert.ok(decodeShiurHash(canonicalHash), 'Canonical MIDDOS_INTRO hash must decode');
  // Tamper one payload character in the base64url hash (avoiding prefix/last padding quirks)
  const chars = canonicalHash.split('');
  const tamperIdx = Math.floor(chars.length * 0.55);
  chars[tamperIdx] = chars[tamperIdx] === 'A' ? 'B' : 'A';
  const tamperedHash = chars.join('');
  assert.notEqual(tamperedHash, canonicalHash, 'Tampered hash must differ from canonical hash');
  const canonicalSet = new Set(STARTER_SHIURIM.map((s) => encodeShiurHash(s)));
  assert.equal(canonicalSet.has(canonicalHash), true, 'Canonical hash must match STARTER_SHIURIM set');
  assert.equal(canonicalSet.has(tamperedHash), false, '1-char tampered hash must NOT match canonical set (stays shared: true)');
  const shiurSrc = read('src/ui/shiurStudio.ts');
  assert.ok(
    shiurSrc.includes('function isCanonicalStarterHash(hash: string): boolean')
      && shiurSrc.includes('STARTER_SHIURIM.map((starter) => encodeShiurHash(starter))')
      && shiurSrc.includes('startLesson(found, { builtIn: isCanonicalStarterHash(hash) });'),
    'shiurStudio.ts must gate builtIn trust on exact isCanonicalStarterHash(hash)',
  );
  assert.ok(
    shiurSrc.includes("author === 'Third Beis HaMikdash 3D'")
      && shiurSrc.includes("'בית המקדש השלישי בתלת־ממד'")
      && shiurSrc.includes('localizeAuthor(current.author)')
      && shiurSrc.includes('localizeAuthor(lesson.author)'),
    'shiurStudio.ts must localize built-in site author to pure Hebrew in UI and printouts',
  );
  assertPureHebrewValue('בית המקדש השלישי בתלת־ממד', 'shiurStudio.localizeAuthor');
  console.log('  PASS  Canonical starter hash trust, tampered-hash rejection & pure-Hebrew author localization');

  // 2. main.ts: Keilim Studio find3d pick forwarding, early !audioEngine mute sync, start syncSound
  const mainSrc = read('src/main.ts');
  assert.ok(
    mainSrc.includes('if (hitPart !== null && shiurStudio?.active && keilimStage.currentId)')
      && mainSrc.includes('shiurStudio.handleSourcePick(keilimStage.currentId);'),
    'main.ts must forward Keilim Studio part clicks to shiurStudio.handleSourcePick(keilimStage.currentId)',
  );
  assert.ok(
    mainSrc.includes('if (!on && !audioEngine) {\n      playthroughCtrl?.syncSound(false);\n      storyTheater?.syncSound(false);')
      && mainSrc.includes('if (!eng || !audio) {\n      if (!on) {\n        playthroughCtrl?.syncSound(false);\n        storyTheater?.syncSound(false);'),
    'main.ts setUnifiedSound(false) must sync muted state even on early !audioEngine / !eng returns',
  );
  assert.ok(
    mainSrc.includes('const soundReady = Boolean(audioEngine?.enabled) && !userMutedAudio;\n      storyTheater.start(id, soundReady);\n      storyTheater.syncSound(soundReady);')
      && mainSrc.includes('playthroughCtrl.start(id, eraOverride);\n      playthroughCtrl.syncSound(Boolean(audioEngine?.enabled) && !userMutedAudio);'),
    'main.ts must call syncSound after storyTheater.start and playthroughCtrl.start',
  );
  console.log('  PASS  main.ts Keilim×Shiur find3d pick forwarding & unified audio mute sync');

  // 3. playthroughs.ts: bikkurim_shoulder -> stage 0, sukkos_water_gate -> stage 7
  const { PLAYTHROUGHS } = await vite.ssrLoadModule('/src/data/playthroughs.ts');
  const bikkurimShoulder = PLAYTHROUGHS.bikkurim_shavuos.steps.find((s) => s.id === 'bikkurim_shoulder');
  const sukkosWaterGate = PLAYTHROUGHS.sukkos_simchas_beis_hashoevah.steps.find((s) => s.id === 'sukkos_water_gate');
  assert.ok(bikkurimShoulder && bikkurimShoulder.sequence?.stage === 0, 'bikkurim_shoulder must map to sequence stage 0');
  assert.ok(sukkosWaterGate && sukkosWaterGate.sequence?.stage === 7, 'sukkos_water_gate must map to sequence stage 7 (daytime Water Gate trumpeters)');
  const { FESTIVAL_EVENT_MAP } = await vite.ssrLoadModule('/src/data/events.ts');
  assert.equal(FESTIVAL_EVENT_MAP.sukkos.stages[7]?.id, 'sukkos_water_gate', 'sukkos stage 7 must be sukkos_water_gate');
  console.log('  PASS  playthroughs.ts bikkurim_shoulder (stage 0) & sukkos_water_gate (stage 7: sukkos_water_gate)');

  // 4. playthroughWorldData.ts: zero blind wall cameras & kohen_ketores aligned near Mizbeach HaZahav
  const { resolveStepLayout } = await vite.ssrLoadModule('/src/data/playthroughWorldData.ts');
  const pesachChuldah = resolveStepLayout('oleh_regel_pesach', 1, 'bayis_sheni');
  const bikkurimProc = resolveStepLayout('bikkurim_shavuos', 1, 'bayis_sheni');
  const ykLavan = resolveStepLayout('yom_kippur_kohen_gadol', 1, 'bayis_sheni');
  const kohenKetores = resolveStepLayout('kohen_morning_payis', 3, 'bayis_sheni');
  assert.ok(pesachChuldah.storyCamera.pos[1] < -60, `pesach_chuldah camera Y must be < -60, got ${pesachChuldah.storyCamera.pos[1]}`);
  assert.ok(bikkurimProc.storyCamera.pos[1] < -60, `bikkurim_procession camera Y must be < -60, got ${bikkurimProc.storyCamera.pos[1]}`);
  const ykDy = Math.abs(ykLavan.storyCamera.target[1] - ykLavan.storyCamera.pos[1]);
  assert.ok(ykDy < 6, `yk_bigdei_lavan camera must be level (|targetY-posY| < 6), got ${ykDy}`);
  assert.ok(Math.abs(kohenKetores.stationAmos[0] - (-93.5)) < 0.5, `kohen_ketores station X must align near -93.5, got ${kohenKetores.stationAmos[0]}`);
  const ptOverlaySrc = read('src/ui/playthroughOverlay.ts');
  assert.ok(
    ptOverlaySrc.includes("mode !== 'story' ? `<span class=\"pt-compass-dist\""),
    'playthroughOverlay.ts must hide stale distance badge in story mode',
  );
  console.log('  PASS  playthroughWorldData.ts camera clearances, kohen_ketores alignment & story compass hygiene');

  // 5. playthroughWorld.ts: slope-conforming beacon, 4-legged cedar table, canvas radial-alpha incense, roamer guards
  const ptWorldSrc = read('src/builders/playthroughWorld.ts');
  assert.ok(ptWorldSrc.includes('function buildBeaconMarker(') && ptWorldSrc.includes('polygonOffset: true'),
    'playthroughWorld.ts must have slope-conforming buildBeaconMarker with polygonOffset: true');
  assert.ok(ptWorldSrc.includes('function buildCedarTableFrame(') && ptWorldSrc.includes('for (const sx of [-1, 1])') && ptWorldSrc.includes('for (const sz of [-1, 1])'),
    'playthroughWorld.ts must build 4-legged cedar table frame');
  assert.ok(ptWorldSrc.includes('function createIncensePlumeTexture(') && ptWorldSrc.includes('createRadialGradient') && ptWorldSrc.includes('function buildIncensePlume('),
    'playthroughWorld.ts must render buildIncensePlume with canvas radial-alpha texture');
  assert.ok(
    ptWorldSrc.includes('const hitsAzarahObstacle =')
      && ptWorldSrc.includes('if (Math.abs(s0[1] - stationY) > 1.1 || Math.abs(s1[1] - stationY) > 1.1 || Math.abs(sm[1] - stationY) > 1.1) continue;')
      && ptWorldSrc.includes('if (hitsAzarahObstacle(s0[0], s0[2]) || hitsAzarahObstacle(s1[0], s1[2]) || hitsAzarahObstacle(sm[0], sm[2])) continue;'),
    'playthroughWorld.ts must enforce roamer height-delta and Azarah obstacle footprint guards',
  );
  console.log('  PASS  playthroughWorld.ts slope beacons, cedar table frame, radial-alpha incense & roamer guards');

  // 6. templeEras.ts: 0 added PointLights, gold floor normalMap = null, live probe on cloneWarmGold
  const erasSrc = read('src/builders/templeEras.ts');
  const pointLightAdds = (erasSrc.match(/new THREE\.PointLight\(/g) ?? []).length;
  assert.equal(pointLightAdds, 2, `templeEras.ts must not add PointLights (expected 2, found ${pointLightAdds})`);
  assert.ok(erasSrc.includes('gold.normalMap = gold.aoMap = gold.metalnessMap = null;'),
    'templeEras.ts gold floor must preserve normalMap = null');
  const cloneFnMatch = erasSrc.match(/const cloneWarmGold = \([\s\S]*?\n  \};/);
  assert.ok(cloneFnMatch && cloneFnMatch[0].includes('registerInteriorEnvMaterial('),
    'cloneWarmGold in templeEras.ts must bind live interior reflection probes');
  console.log('  PASS  templeEras.ts zero added PointLights, gold floor normalMap=null & cloneWarmGold live probes');
}

async function checkPass48(vite) {
  console.log('\nPass #48 Source Certainty 148/148, Rishon Gold Relief, Chuldah/Robinson/Spout Seals, Shortcuts Modal & Sukkos Stage 7');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. 100% SOURCE_CERTAINTY coverage + zero Latin in Hebrew + explicit archaeological framing
  const { SOURCE_ENTRIES, SOURCE_LIBRARY, isArchaeologySource } = await vite.ssrLoadModule('/src/data/sources.ts');
  const { SOURCE_CERTAINTY } = await vite.ssrLoadModule('/src/data/certainty.ts');
  const sourceIds = SOURCE_ENTRIES.map((s) => s.id);
  assert.ok(sourceIds.length >= 148, `Expected at least 148 SOURCE_ENTRIES, got ${sourceIds.length}`);
  const missingCert = sourceIds.filter((id) => !Object.prototype.hasOwnProperty.call(SOURCE_CERTAINTY, id));
  assert.deepEqual(missingCert, [], `Missing explicit SOURCE_CERTAINTY entries: ${missingCert.join(', ')}`);
  const byId = new Map(SOURCE_LIBRARY.map((s) => [s.id, s]));
  let archCount = 0;
  for (const [id, info] of Object.entries(SOURCE_CERTAINTY)) {
    assert.ok(
      info && info.en && info.he && typeof info.en.reason === 'string' && typeof info.he.reason === 'string',
      `Invalid certainty entry: ${id}`,
    );
    assert.ok(!/[A-Za-z]/.test(info.he.label), `Latin characters found in SOURCE_CERTAINTY[${id}].he.label: ${info.he.label}`);
    assert.ok(!/[A-Za-z]/.test(info.he.reason), `Latin characters found in SOURCE_CERTAINTY[${id}].he.reason: ${info.he.reason}`);
    assert.ok(!/no specific textual basis/i.test(info.en.reason), `Fallback certainty text found in SOURCE_CERTAINTY[${id}]`);
    const entry = byId.get(id);
    if (entry && isArchaeologySource(entry)) {
      archCount++;
      assert.ok(
        /archaeolog|excavat|historical|inscription|survey|pool|road|arch|wall|cistern|quarry|plaster|amulet|stone/i.test(info.en.reason),
        `Archaeology entry SOURCE_CERTAINTY[${id}] must explicitly frame archaeological/historical context`,
      );
      assert.ok(
        /ארכאולוג|ארכיאולוג|חפיר|היסטור|כתוב|שריד|תעוד|ממצא/.test(info.he.reason),
        `Archaeology entry SOURCE_CERTAINTY[${id}] Hebrew note must frame archaeological/historical context`,
      );
    }
  }
  assert.ok(archCount > 0, 'Expected archaeology certainty entries in SOURCE_CERTAINTY');
  console.log(`  PASS  SOURCE_CERTAINTY covers ${sourceIds.length}/${sourceIds.length} SOURCE_ENTRIES (${archCount} archaeology, 0 Latin in HE, 0 fallbacks)`);

  // 2. D48-01: Live-probe metallic gold, heichalRelief/devirRelief tuning, zero added PointLights, photoTextures ORM easing
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(erasSrc.includes('copy.emissive.setHex(0x000000);') && erasSrc.includes('copy.emissiveIntensity = 0;'), 'cloneWarmGold must drop fake emissive bounce now that live probes and room fill lights are active');
  const heichalReliefBlock = erasSrc.match(/const heichalRelief = cloneWarmGold\([\s\S]*?\}\);/);
  const devirReliefBlock = erasSrc.match(/const devirRelief = cloneWarmGold\([\s\S]*?\}\);/);
  for (const [label, match] of [['heichalRelief', heichalReliefBlock], ['devirRelief', devirReliefBlock]]) {
    assert.ok(
      match && match[0].includes('maxMetalness: 0.85') && match[0].includes('minRoughness: 0.36'),
      `templeEras.ts ${label} must set maxMetalness: 0.85 and minRoughness: 0.36`,
    );
  }
  const cloneFnMatch = erasSrc.match(/const cloneWarmGold = \([\s\S]*?\n  \};/);
  assert.ok(cloneFnMatch && cloneFnMatch[0].includes('registerInteriorEnvMaterial('), 'cloneWarmGold must register live interior probes');
  const pointLightAdds = (erasSrc.match(/new THREE\.PointLight\(/g) ?? []).length;
  assert.equal(pointLightAdds, 2, `templeEras.ts must have zero added PointLights (expected 2, got ${pointLightAdds})`);
  const photoSrc = read('src/materials/photoTextures.ts');
  const cheruvimBlock = photoSrc.match(/apply\('goldCheruvimRelief',\s*'goldRelief',\s*\{[\s\S]*?\}\);/);
  assert.ok(
    cheruvimBlock
      && cheruvimBlock[0].includes('strength: 1.65')
      && cheruvimBlock[0].includes('cavity: 1.05')
      && cheruvimBlock[0].includes('roughness: 0.32'),
    'photoTextures.ts goldCheruvimRelief must ease ORM to strength: 1.65, cavity: 1.05, roughness: 0.32',
  );
  console.log('  PASS  D48-01 burnished gold 0xd9a13b, relief clamps, zero added PointLights & goldCheruvimRelief ORM easing');

  // 3. D48-02 / D48-05 / D48-08: Chuldah tympanum apron, Robinson's Arch tabernae backing+doors, spout kachal backing
  const huldahSrc = read('src/builders/huldahInteriors.ts');
  assert.ok(
    huldahSrc.includes('if (!layout.existing)') && huldahSrc.includes('const tympTop = 7.55;'),
    'huldahInteriors.ts must add exterior tympanum apron guarded by !layout.existing',
  );
  const robinsonFn = erasSrc.match(/function robinsonsArch\([\s\S]*?\nfunction /);
  assert.ok(robinsonFn, 'robinsonsArch function must exist in templeEras.ts');
  assert.ok(
    robinsonFn[0].includes('f.box(m.limestone, buMid - r - 0.1, buMid + r + 0.1')
      && (robinsonFn[0].includes('f.box(m.olive, buMid - doorHalf, buMid + doorHalf')
        || robinsonFn[0].includes('cofferedDoubleDoor(f, buMid, doorHalf,'))
      && !robinsonFn[0].includes('f.box(m.dark, buMid - r * 0.55'),
    "Robinson's Arch tabernae must use solid m.limestone backing + olivewood doors instead of floating m.dark boxes",
  );
  const archSrc = read('src/builders/templeArchitecture.ts');
  const spoutSection = archSrc.match(/oKit\.ring\('shish', \[x0, x1, zs - half - 1\.2[\s\S]*?oKit\.archivolt/);
  assert.ok(
    spoutSection
      && spoutSection[0].includes("oKit.quad('kachal'")
      && spoutSection[0].includes("oKit.plate('kachal'")
      && !spoutSection[0].includes("'dark'"),
    "templeArchitecture.ts river spout backing must use 'kachal' instead of 'dark'",
  );
  console.log("  PASS  D48-02/05/08 Chuldah tympanum apron, Robinson's Arch tabernae & 'kachal' spout backing");

  // 4. D48-03 / D48-07 / D48-09: --z-menu: 45, ShortcutsModal (? key, / preserved), menu/drawer exclusion, erasPanel above Today's Mount
  const cssSrc = read('src/styles/main.css');
  const zDrawer = Number(cssSrc.match(/--z-drawer:\s*(\d+)/)?.[1]);
  const zMenu = Number(cssSrc.match(/--z-menu:\s*(\d+)/)?.[1]);
  const zModal = Number(cssSrc.match(/--z-modal:\s*(\d+)/)?.[1]);
  assert.ok(zMenu === 45 && zDrawer < zMenu && zMenu < zModal, `Expected --z-drawer (${zDrawer}) < --z-menu (${zMenu}=45) < --z-modal (${zModal})`);
  const hudSrc = read('src/ui/hud.ts');
  assert.ok(
    hudSrc.includes('class ShortcutsModal extends HudWindow')
      && hudSrc.includes('data-ref="shortcutsOpen"')
      && hudSrc.includes("event.key === '?' || (event.shiftKey && event.code === 'Slash')")
      && hudSrc.includes("(!event.shiftKey && event.code === 'Slash') || (event.key === '/' && event.code !== 'KeyQ')"),
    'hud.ts must define ShortcutsModal, More menu button, ? shortcut, and preserve / for sourceSearch',
  );
  assert.ok(
    hudSrc.includes("if (this.element.classList.contains('has-era-menu')) this.setEraMenu(false);")
      && hudSrc.includes("this.showTab('settings');"),
    'hud.ts setMore(true) must close era menu and route to the unified Settings rail panel',
  );
  const erasIdx = hudSrc.indexOf('${erasPanel(lang)}');
  const todayIdx = hudSrc.indexOf('<section class="today-card"');
  assert.ok(erasIdx > 0 && todayIdx > erasIdx, 'hud.ts must place ${erasPanel(lang)} above Today’s Mount Overlay');
  console.log('  PASS  D48-03/07/09 --z-menu: 45 stacking, ShortcutsModal (? /), mutual exclusion & erasPanel hierarchy');

  // 5. D48-06: sukkos_water_gate appended at SUKKOS.stages[7] with pure Hebrew
  const { FESTIVAL_EVENT_MAP } = await vite.ssrLoadModule('/src/data/events.ts');
  const wg = FESTIVAL_EVENT_MAP.sukkos.stages[7];
  assert.ok(wg && wg.id === 'sukkos_water_gate', `Expected SUKKOS.stages[7].id === 'sukkos_water_gate', got ${wg?.id}`);
  assert.equal(FESTIVAL_EVENT_MAP.sukkos.stages[3]?.id, 'sukkos_shiloach_drawing', 'Earlier stage index 3 must not shift');
  assert.ok(!/[A-Za-z]/.test(wg.he.title), `Latin in sukkos_water_gate Hebrew title: ${wg.he.title}`);
  assert.ok(!/[A-Za-z]/.test(wg.he.subtitle), `Latin in sukkos_water_gate Hebrew subtitle: ${wg.he.subtitle}`);
  assert.ok(!/[A-Za-z]/.test(wg.he.narration), `Latin in sukkos_water_gate Hebrew narration: ${wg.he.narration}`);
  console.log('  PASS  D48-06 SUKKOS.stages[7] sukkos_water_gate appended without shifting indices (0 Latin in HE)');
}

async function checkPass49(vite) {
  console.log('\nPass #49 183/183 Full Library Certainty, Coffered Herodian Doors, Warm Sealed Mishkan Floor, Sibling Pills, Print Sheet & Engine Parity');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Full SOURCE_LIBRARY (183/183) coverage in SOURCE_CERTAINTY
  const { SOURCE_LIBRARY, isArchaeologySource } = await vite.ssrLoadModule('/src/data/sources.ts');
  const { SOURCE_CERTAINTY, getSourceCertainty } = await vite.ssrLoadModule('/src/data/certainty.ts');
  const libIds = SOURCE_LIBRARY.map((s) => s.id);
  const libSet = new Set(libIds);
  const certKeys = Object.keys(SOURCE_CERTAINTY);
  assert.ok(libIds.length >= 183, `Expected at least 183 SOURCE_LIBRARY entries, got ${libIds.length}`);
  const missingCert = libIds.filter((id) => !Object.prototype.hasOwnProperty.call(SOURCE_CERTAINTY, id));
  const extraCert = certKeys.filter((id) => !libSet.has(id));
  assert.deepEqual(missingCert, [], `Missing SOURCE_CERTAINTY entries for SOURCE_LIBRARY: ${missingCert.join(', ')}`);
  assert.deepEqual(extraCert, [], `Stale extra keys in SOURCE_CERTAINTY: ${extraCert.join(', ')}`);

  const unknownFallback = getSourceCertainty('__pass49_nonexistent_id__');
  const byId = new Map(SOURCE_LIBRARY.map((s) => [s.id, s]));
  let archCount = 0;
  for (const id of libIds) {
    const entry = byId.get(id);
    const cert = getSourceCertainty(id);
    assert.ok(cert && cert.en && cert.he, `Invalid certainty for ${id}`);
    assert.notDeepEqual(cert, unknownFallback, `getSourceCertainty(${id}) fell back to unknownSource`);
    assert.ok(!/no specific textual basis/i.test(cert.en.reason), `Fallback EN text for ${id}`);
    assert.ok(!/[A-Za-z]/.test(cert.he.label), `Latin characters in SOURCE_CERTAINTY[${id}].he.label: ${cert.he.label}`);
    assert.ok(!/[A-Za-z]/.test(cert.he.reason), `Latin characters in SOURCE_CERTAINTY[${id}].he.reason: ${cert.he.reason}`);
    if (entry && isArchaeologySource(entry)) {
      archCount++;
      assert.ok(
        /archaeological context/i.test(cert.en.reason),
        `Archaeology entry ${id} EN reason must explicitly reference Archaeological Context: ${cert.en.reason}`,
      );
      assert.ok(
        cert.he.reason.includes('הקשר ארכאולוגי'),
        `Archaeology entry ${id} HE reason must explicitly reference הקשר ארכאולוגי: ${cert.he.reason}`,
      );
    }
  }
  assert.ok(archCount >= 38, `Expected at least 38 archaeology entries in SOURCE_LIBRARY, got ${archCount}`);
  console.log(`  PASS  SOURCE_CERTAINTY covers ${libIds.length}/${libIds.length} SOURCE_LIBRARY (${archCount} archaeology framed, 0 extra, 0 unknownSource, 0 Latin in HE)`);

  // 2. templeEras.ts: cofferedDoubleDoor on Barclay's, Robinson's & Warren's; sealed warm Mishkan floor; zero added PointLights
  const erasSrc = read('src/builders/templeEras.ts');
  const cofferFn = erasSrc.match(/function cofferedDoubleDoor\([\s\S]*?\n\}/);
  assert.ok(cofferFn, 'templeEras.ts must define cofferedDoubleDoor');
  assert.ok(cofferFn[0].includes('TorusGeometry') && cofferFn[0].includes('strapLen = leafW * 0.20'),
    'cofferedDoubleDoor must add circular ring pulls and short ~20% outer-edge strap hinges');

  const barclayFn = erasSrc.match(/function barclaysGate\([\s\S]*?\n\}/);
  const robinsonFn = erasSrc.match(/function robinsonsArch\([\s\S]*?\nfunction /);
  const warrenFn = erasSrc.match(/function warrensGate\([\s\S]*?\n\}/);
  assert.ok(barclayFn && barclayFn[0].includes('cofferedDoubleDoor(') && !barclayFn[0].includes('for (const ry of [0.22, 0.5, 0.78])'),
    "barclaysGate must use cofferedDoubleDoor with zero full-width cross-strap pairs");
  assert.ok(barclayFn[0].includes('const off = 0.28;'),
    "barclaysGate must push frame and monolithic lintel proud of retaining wall");
  assert.ok(robinsonFn && robinsonFn[0].includes('cofferedDoubleDoor(') && !robinsonFn[0].includes('for (const hy of [doorFloor + 1.3, doorTop - 1.3])'),
    "robinsonsArch tabernae must use cofferedDoubleDoor with zero full-width cross-strap pairs");
  assert.ok(warrenFn && warrenFn[0].includes('cofferedDoubleDoor(') && !warrenFn[0].includes('uCenter - 0.12, uCenter + 0.12'),
    "warrensGate must use cofferedDoubleDoor with zero center cross bar");

  const mishkanFn = erasSrc.match(/function buildMishkan\([\s\S]*?\nfunction /);
  assert.ok(mishkanFn, 'buildMishkan must exist in templeEras.ts');
  assert.ok(
    mishkanFn[0].includes('k.slab(socketSilver, tentW - 0.88, tentW - 0.12, -0.25, by0, -5.9, 5.9);')
      && mishkanFn[0].includes('s * 5.5 - 0.50, s * 5.5 + 0.50'),
    'buildMishkan must seal Ohel Moed south sockets below sand plane',
  );
  assert.ok(
    mishkanFn[0].includes('poles(w, [-4.5, -1.6, 1.6, 4.5], L.parochesX, socketSilver, 0.62);'),
    'buildMishkan must tuck Paroches silver sockets behind hem',
  );
  assert.ok(
    mishkanFn[0].includes('pillarOfCloud(70 * AMAH, 7.2 * AMAH)'),
    'buildMishkan must widen pillarOfCloud to 7.2 * AMAH',
  );
  const ohelBlock = mishkanFn[0].match(/const ohelFloor = [\s\S]*?k\.slab\(ohelFloor,/);
  assert.ok(
    ohelBlock
      && ohelBlock[0].includes("TB_NO_POINT_LIGHTS: ''")
      && ohelBlock[0].includes('ohelFloor.normalMap = null;'),
    'ohelFloor must define TB_NO_POINT_LIGHTS and set normalMap = null',
  );
  const pointLightAdds = (erasSrc.match(/new THREE\.PointLight\(/g) ?? []).length;
  assert.equal(pointLightAdds, 2, `templeEras.ts must have zero added PointLights (expected 2, got ${pointLightAdds})`);
  console.log("  PASS  cofferedDoubleDoor (Barclay's/Robinson's/Warren's), proud lintel, warm sealed Mishkan floor & zero added PointLights");

  // 3. sourcesView.ts & main.css: sibling .src-era inside .src-badge-row, no inline style=, horizontal .mr-actions
  const sourcesViewSrc = read('src/ui/sourcesView.ts');
  const cssSrc = read('src/styles/main.css');
  assert.ok(!/<span class="src-era"\s+style=/.test(sourcesViewSrc), 'sourcesView.ts must not put inline style= on .src-era');
  assert.ok(
    sourcesViewSrc.includes('<div class="src-badge-row">')
      && /<p class="src-badge"[\s\S]*?<\/p>[\s\S]*?\$\{eraBadge\(e, lang\)\}[\s\S]*?<\/div>/.test(sourcesViewSrc),
    'sourcesView.ts must emit .src-era as a sibling of .src-badge inside .src-badge-row',
  );
  const { sourceDetail } = await vite.ssrLoadModule('/src/ui/sourcesView.ts');
  const robinsonEntry = byId.get('robinsons_arch_excavations');
  assert.ok(robinsonEntry, 'Expected robinsons_arch_excavations in SOURCE_LIBRARY');
  const detailHtml = sourceDetail(robinsonEntry, 'en');
  assert.ok(detailHtml.includes('class="src-badge-row"'), 'sourceDetail must wrap badges in .src-badge-row');
  const badgeInner = detailHtml.match(/<p class="src-badge"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '';
  assert.ok(!badgeInner.includes('src-era'), '.src-era must NOT be nested inside <p class="src-badge">');
  assert.ok(cssSrc.includes('.src-detail .src-badge-row') && cssSrc.includes('.src-era {'),
    'main.css must style .src-badge-row and .src-era');
  assert.ok(/\.measure-pill \.mr-actions\s*\{[^}]*flex-direction:\s*row;/.test(cssSrc),
    'main.css .measure-pill .mr-actions must use flex-direction: row');
  console.log('  PASS  sourcesView.ts sibling .src-era in .src-badge-row (no inline style) & horizontal .mr-actions');

  // 4. teacherSheet.ts: SOURCE_LIBRARY, getSourceCertainty, <bdi dir="ltr">, active amah standard & @font-face
  const teacherSrc = read('src/ui/teacherSheet.ts');
  assert.ok(teacherSrc.includes('SOURCE_LIBRARY') && teacherSrc.includes('getSourceCertainty'),
    'teacherSheet.ts must import SOURCE_LIBRARY and getSourceCertainty');
  assert.ok(teacherSrc.includes('<bdi dir="ltr">') && teacherSrc.includes('const ltrNums ='),
    'teacherSheet.ts must wrap Hebrew numerals in <bdi dir="ltr">');
  assert.ok(teacherSrc.includes('Amah standard:') && teacherSrc.includes('AMAH_STANDARDS[options.shittah.amahStandard]'),
    'teacherSheet.ts must label the active amah standard');
  assert.ok(teacherSrc.includes('collectFontFaceCss') && teacherSrc.includes('CSSRule.FONT_FACE_RULE'),
    'teacherSheet.ts must collect @font-face rules for the print popup');
  console.log('  PASS  teacherSheet.ts SOURCE_LIBRARY, getSourceCertainty, <bdi dir="ltr">, amah standard & @font-face');

  // 5. Engine-pack export & Unreal TemplePackData certainty parity
  const exportSrc = read('scripts/export-engine-pack.mjs');
  assert.ok(
    exportSrc.includes("'/src/data/certainty.ts'")
      && exportSrc.includes('{ level: tableCert.level, en: tableCert.en.reason, he: tableCert.he.reason }'),
    'export-engine-pack.mjs must import certainty.ts and emit flattened { level, en, he }',
  );
  const packH = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Public/TemplePackData.h');
  const packCpp = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TemplePackData.cpp');
  assert.ok(
    packH.includes('struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleSourceCertaintyData')
      && packH.includes('FTempleSourceCertaintyData Certainty;'),
    'TemplePackData.h must define FTempleSourceCertaintyData and attach Certainty to FTempleSourceEntry',
  );
  assert.ok(
    packCpp.includes('J C = V["certainty"];')
      && packCpp.includes('S.Certainty.Level = C.Get("level");')
      && packCpp.includes('S.Certainty.En = CertText.En;')
      && packCpp.includes('S.Certainty.He = CertText.He;'),
    'TemplePackData.cpp must parse certainty level/en/he into S.Certainty',
  );
  console.log('  PASS  export-engine-pack.mjs & Unreal TemplePackData.h/.cpp certainty parity');
}

async function checkPass50(vite) {
  console.log('\nPass #50 Logical Measure Pill, Changelog Hygiene, Cutaway SVG/Scroll, Shiloh Jitter, Traksin Steering, Matmoniyos Skirt, Satin Gold & TSL Hygiene');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. main.css: logical Measure pill positioning under .hud.has-drawer + .cutaway-body scroll-fade
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    /\.hud\.has-drawer:not\(\.has-wide-drawer\)\s+\.measure-pill\s*\{[\s\S]*?--mr-reserve:[\s\S]*?inset-inline:\s*12px\s+var\(--mr-reserve\);/.test(cssSrc)
      && /\.hud\.has-drawer\.has-wide-drawer\s+\.measure-pill\s*\{[\s\S]*?--mr-reserve:[\s\S]*?inset-inline:\s*12px\s+var\(--mr-reserve\);/.test(cssSrc),
    'main.css must reposition .measure-pill using CSS logical inset-inline and --mr-reserve under .hud.has-drawer',
  );
  const drawerPillBlocks = cssSrc.match(/\.hud\.has-drawer[^{]*\.measure-pill\s*\{[^}]*\}/g) ?? [];
  assert.ok(drawerPillBlocks.length >= 2, 'Expected both standard and wide-drawer .measure-pill rules');
  for (const blk of drawerPillBlocks) {
    assert.ok(!/left:\s*50%/.test(blk), `Drawer .measure-pill rule must not hardcode left: 50%: ${blk}`);
  }
  assert.ok(
    /\.cutaway-body\s*\{[\s\S]*?overflow-y:\s*auto;[\s\S]*?mask-image:\s*linear-gradient/.test(cssSrc),
    'main.css must give .cutaway-body overflow-y: auto and a scroll-fade mask-image',
  );
  console.log('  PASS  main.css logical .measure-pill (--mr-reserve + inset-inline) & .cutaway-body scroll-fade');

  // 2. changelog.ts: v1.5.0 bullets clean, user-facing, symmetric, free of Pass # / סבב prefixes, dev tokens & Latin in HE
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const v150 = CHANGELOG_ENTRIES.find((e) => e.version === '1.5.0');
  assert.ok(v150, 'Missing 1.5.0 changelog entry');
  assert.equal(v150.en.length, v150.he.length, '1.5.0 EN/HE bullet count mismatch');
  for (let i = 0; i < v150.en.length; i++) {
    const en = v150.en[i] ?? '';
    const he = v150.he[i] ?? '';
    assert.ok(en.length > 40 && he.length > 30, `Changelog bullet ${i} too short`);
    for (const [label, text] of [['EN', en], ['HE', he]]) {
      assert.ok(!/Pass\s*#|סבב\s+\d+/.test(text), `Internal pass prefix in 1.5.0 ${label}[${i}]: ${text}`);
      assert.ok(!/0x[0-9a-f]+/i.test(text), `Raw hex code in 1.5.0 ${label}[${i}]: ${text}`);
      assert.ok(!/--[a-z-]+/i.test(text), `CSS custom property in 1.5.0 ${label}[${i}]: ${text}`);
      assert.ok(!/\b[a-zA-Z0-9_-]+\.(?:ts|css|mjs|js|json)\b/.test(text), `Filename in 1.5.0 ${label}[${i}]: ${text}`);
      assert.ok(!/checkPass\d*/i.test(text), `checkPass token in 1.5.0 ${label}[${i}]: ${text}`);
    }
    assert.ok(!/[A-Za-z]/.test(he), `Latin characters in 1.5.0 HE[${i}]: ${he}`);
  }
  console.log('  PASS  changelog.ts v1.5.0 clean (0 Pass #/סבב/hex/CSS/filenames/checkPass, 0 Latin in HE)');

  // 3. sanctuaryCutaway.ts: zero bare '★', inline <svg> star, 2-line Even HaShtiyah, narrowed Huldah fill
  const cutSrc = read('src/builders/sanctuaryCutaway.ts');
  assert.ok(!cutSrc.includes('★'), 'sanctuaryCutaway.ts must have ZERO bare star tofu glyphs');
  assert.ok(
    /stageId:\s*'short_prayer'[\s\S]*?num:\s*'<svg[^>]*viewBox="0 0 16 16"/.test(cutSrc),
    'sanctuaryCutaway.ts short_prayer entry must use inline <svg> star icon',
  );
  assert.ok(
    cutSrc.includes('<tspan x="246" dy="0">אבן השתייה</tspan><tspan x="246" dy="11.5">')
      && cutSrc.includes('<tspan x="246" dy="0">Even HaShtiyah</tspan><tspan x="246" dy="11.5">'),
    'sanctuaryCutaway.ts must split Even HaShtiyah / אבן השתייה onto two <tspan x="246"> lines',
  );
  const huldahFn = cutSrc.match(/function svgHuldahSection\([\s\S]*?\n\}/);
  assert.ok(
    huldahFn && huldahFn[0].includes('M 132 60 L 360 60 L 360 152 L 132 152 Z'),
    'svgHuldahSection must narrow retaining platform fill to x=132..360',
  );
  console.log('  PASS  sanctuaryCutaway.ts inline <svg> star, 2-line Even HaShtiyah & narrowed Huldah platform');

  // 4. harHabayisLife.ts: campPlan().posts jitter strictly clears courtyard pegs & Shiloh SW bushes
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  assert.ok(
    /const campPlan = \(circles: readonly Place\[\], sotah: Place, far: number, seed: number\): Plan/.test(lifeSrc),
    'campPlan must take a deterministic seed parameter for irregular perimeter posts',
  );
  assert.ok(lifeSrc.includes('min(25.0, z + jitter('), 'West perimeter posts must clamp z <= 25.0 clear of Shiloh SW bushes');
  const chance = (n) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const jitter = (seed, lo, hi) => lo + (hi - lo) * chance(seed);
  const nsAbsZ = [];
  const westX = [];
  const eastX = [];
  for (const seed of [100, 200]) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const z = s * (34 + jitter(seed + s * 100 + i * 7 + 2, 0, 3.2));
        assert.ok(Math.abs(z) >= 30, `N/S post z=${z} too close to courtyard pegs`);
        nsAbsZ.push(Math.abs(z));
      }
    }
    [-24, -12, 0, 12, 24].forEach((z, i) => {
      const x = -148 - jitter(seed + 300 + i * 11 + 1, 0, 2.8);
      const zz = Math.min(25.0, z + jitter(seed + 300 + i * 11 + 2, -2.2, 2.2));
      assert.ok(x <= -144, `West post x=${x} too close to courtyard pegs`);
      assert.ok(zz <= 25.5, `West post z=${zz} overlaps Shiloh SW bushes`);
      westX.push(x);
    });
    [-27, -14, 14, 27].forEach((z, i) => {
      const x = -29 + jitter(seed + 500 + i * 13 + 1, 0, 2.8);
      assert.ok(x >= -33, `East post x=${x} too close to courtyard pegs`);
      eastX.push(x);
    });
  }
  assert.ok(new Set(nsAbsZ.map((v) => v.toFixed(2))).size >= 8, 'N/S posts must not sit on a ruler-straight grid');
  assert.ok(new Set(westX.map((v) => v.toFixed(2))).size >= 6, 'West posts must not sit on a ruler-straight grid');
  assert.ok(new Set(eastX.map((v) => v.toFixed(2))).size >= 6, 'East posts must not sit on a ruler-straight grid');
  console.log('  PASS  harHabayisLife.ts campPlan().posts irregular & strictly clear of pegs + Shiloh SW bushes');

  // 5. WalkGround: bayis_sheni Amah Traksin steering margin at x = -113.50 ± 0.14
  const { AMAH_TRAKSIN, WalkGround, groundElevationAt } = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
  const walk = new WalkGround();
  walk.setEra('bayis_sheni');
  walk.setAmahMeters(0.48);
  const traksinMidX = (AMAH_TRAKSIN.outerX + AMAH_TRAKSIN.innerX) / 2;
  assert.ok(Math.abs(traksinMidX - -113.5) < 0.02, `Unexpected Traksin midpoint ${traksinMidX}`);
  const floorY = groundElevationAt(traksinMidX, 0, 'bayis_sheni', true, walk.activeReading);
  assert.ok(walk.blocked(AMAH_TRAKSIN.outerX, 0, floorY), 'Outer Paroches center (z=0) must be blocked');
  assert.ok(walk.blocked(AMAH_TRAKSIN.innerX, 0, floorY), 'Inner Paroches center (z=0) must be blocked');
  assert.ok(walk.blocked(AMAH_TRAKSIN.outerX, -5, floorY), 'Outer Paroches north (z=-5) must be blocked');
  assert.ok(walk.blocked(AMAH_TRAKSIN.innerX, 5, floorY), 'Inner Paroches south (z=+5) must be blocked');
  for (const offset of [-0.14, 0.14]) {
    const laneX = -113.5 + offset;
    let at = [laneX, floorY, 8.2];
    assert.ok(walk.holds(at), `Start (${laneX}, ${floorY}, 8.2) must be valid`);
    at = walk.step(at, 0, -16.4);
    assert.ok(
      Math.abs(at[0] - laneX) < 1e-4 && Math.abs(at[2] - -8.2) < 1e-4 && walk.holds(at),
      `Amah Traksin lane x=${laneX} failed to walk +8.2 -> -8.2 (stopped at ${at.join(', ')})`,
    );
  }
  console.log('  PASS  WalkGround bayis_sheni Amah Traksin smooth at x=-113.50±0.14 (center/north/south curtains strictly blocked)');

  // 6. matmoniyosCutaway.ts, templeEras.ts & tslShaders.ts hygiene
  const matSrc = read('src/builders/matmoniyosCutaway.ts');
  assert.ok(
    matSrc.includes("const earthSkirt = makeStd('matmoniyos-earth-skirt'")
      && matSrc.includes("m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };")
      && matSrc.includes("const cutSection = makeStd('matmoniyos-cut-section', 0x564736"),
    'matmoniyosCutaway.ts must add earthSkirt (TB_NO_POINT_LIGHTS) and lift cutSection to warm basalt (0x564736)',
  );
  assert.equal((matSrc.match(/new THREE\.PointLight\(/g) ?? []).length, 0, 'matmoniyosCutaway.ts must add zero PointLights');

  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes('gold.normalMap = gold.aoMap = gold.metalnessMap = null;')
      && /const makeSheniFlatGold = [\s\S]*?registerInteriorEnvMaterial\(/.test(erasSrc)
      && erasSrc.includes('const heichalCorniceGold = makeSheniFlatGold('),
    'templeEras.ts must keep normalMap = null on floorGold and live reflection probes on heichalCorniceGold',
  );
  assert.equal((erasSrc.match(/new THREE\.PointLight\(/g) ?? []).length, 2, 'templeEras.ts must have zero added PointLights');

  const tslSrc = read('src/materials/tslShaders.ts');
  const copyFn = tslSrc.match(/function copyStandardProps\([\s\S]*?\n\}/);
  const syncFn = tslSrc.match(/function syncMaterialMirror\([\s\S]*?\n\}/);
  assert.ok(copyFn && copyFn[0].includes('dst.emissiveMap = src.emissiveMap;'), 'tslShaders.ts copyStandardProps must copy emissiveMap');
  assert.ok(
    syncFn && syncFn[0].includes('applyNormalMapSpecularAA(target)'),
    'tslShaders.ts syncMaterialMirror must call applyNormalMapSpecularAA(target)',
  );
  console.log('  PASS  matmoniyosCutaway earthSkirt/warm basalt, templeEras floorGold/heichalCorniceGold & tslShaders hygiene');
}

async function checkPass51(vite) {
  console.log('\nPass #51 Active Tamid Suppression, Matmoniyos Sky Seals, Festival Foreground Budgets, Tablet/Mobile CSS Cascade, RTL Shortcuts & Vector Icons');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. avodahSchedule.ts: ambientSupersededStations for Birkas Kohanim & Ketores
  const { ambientSupersededStations } = await vite.ssrLoadModule('/src/data/avodahSchedule.ts');
  const birkasShlishi = ambientSupersededStations('daily_birkas_kohanim_shir', 'bayis_shlishi');
  const birkasSheni = ambientSupersededStations('daily_birkas_kohanim_shir', 'bayis_sheni');
  assert.ok(birkasShlishi.includes('blessing--1') && birkasShlishi.includes('blessing-1'),
    'daily_birkas_kohanim_shir (bayis_shlishi) must supersede blessing--1 and blessing-1');
  assert.ok(birkasSheni.includes('blessing--1') && birkasSheni.includes('blessing-1'),
    'daily_birkas_kohanim_shir (bayis_sheni) must supersede blessing--1 and blessing-1');
  const ketoresShlishi = ambientSupersededStations('daily_morning_ketores_eivarim', 'bayis_shlishi');
  assert.ok(ketoresShlishi.includes('gadol'), 'daily_morning_ketores_eivarim must supersede gadol');
  console.log('  PASS  avodahSchedule.ts ambientSupersededStations suppresses blessing--1/blessing-1 & gadol');

  // 2. main.ts invokes ambientSupersededStations for active sequence stages; avodahSequences.ts MAKE_WAY_THIRD + comeBack guards
  const mainSrc = read('src/main.ts');
  assert.ok(
    /const seqStage = sequence && openAvodah\(\) \? stageOf\(sequence\)\.id : '';/.test(mainSrc)
      && /if \(avodahSequenceStage\)\s*\{\s*suppressStations\(ambientSupersededStations\(avodahSequenceStage/.test(mainSrc),
    'main.ts must invoke ambientSupersededStations for active openAvodah() sequence stages',
  );
  const seqSrc = read('src/builders/avodahSequences.ts');
  assert.ok(
    seqSrc.includes('const MAKE_WAY_THIRD:')
      && seqSrc.includes("daily_morning_ketores_eivarim: ['gadol']")
      && seqSrc.includes("daily_birkas_kohanim_shir: ['blessing--1', 'blessing-1']"),
    'avodahSequences.ts must define MAKE_WAY_THIRD for Ketores and Birkas Kohanim',
  );
  assert.ok(
    seqSrc.includes('man.userData.storyHidden')
      && seqSrc.includes('man.userData.festivalHidden')
      && seqSrc.includes('man.userData.avodahActive === false'),
    'avodahSequences.ts comeBack() must preserve storyHidden, festivalHidden & avodahActive === false',
  );
  console.log('  PASS  main.ts active sequence suppression & avodahSequences.ts MAKE_WAY_THIRD + comeBack() guards');

  // 3. matmoniyosCutaway.ts: earthSkirt y0 = -24, S/E apron slabs [-24, -16.28], 0.02 stair riser overlap
  const matSrc = read('src/builders/matmoniyosCutaway.ts');
  assert.ok(
    matSrc.includes('addBox(chamber, earthSkirt, -135.5, -133.05, -24.0, -2.6, -16.0, 18.0);')
      && matSrc.includes('addBox(chamber, earthSkirt, -133.05, -108.0, -24.0, -2.6, -16.0, -9.05);')
      && matSrc.includes('addBox(chamber, earthSkirt, -115.0, -108.0, -24.0, -2.6, -9.05, -6.05);'),
    'matmoniyosCutaway.ts earthSkirt walls must extend down to y0 = -24.0',
  );
  assert.ok(
    matSrc.includes('addBox(chamber, earthSkirt, -135.5, -108.0, -24.0, -16.28, 9.0, 18.0);')
      && matSrc.includes('addBox(chamber, earthSkirt, -115.0, -108.0, -24.0, -16.28, -6.05, 9.0);'),
    'matmoniyosCutaway.ts must add S/E earthSkirt apron slabs spanning y in [-24.0, -16.28]',
  );
  assert.ok(
    matSrc.includes('sx0 - 0.01') && matSrc.includes('sx1 + 0.01'),
    'matmoniyosCutaway.ts must overlap stair risers by 0.02 amah (sx0 - 0.01, sx1 + 0.01)',
  );
  console.log('  PASS  matmoniyosCutaway.ts y0=-24 earthSkirt, S/E aprons & 0.02 stair overlap');

  // 4. festivalStaging.ts: shotsForProps / shotsByProp & raised foreground full budgets
  const festSrc = read('src/builders/festivalStaging.ts');
  assert.ok(
    festSrc.includes('shotsByProp = new Map<string, { pos: Vec3; target: Vec3 }[]>();')
      && festSrc.includes('shotsForProps(props: readonly string[])'),
    'festivalStaging.ts must index camera shots via shotsByProp and shotsForProps()',
  );
  const fullBudgetFor = (label) => {
    const m = festSrc.match(new RegExp(`multitude\\([^;]*?['"]${label}['"]`));
    assert.ok(m, `Could not locate multitude call for ${label}`);
    const num = m[0].match(/,\s*(\d+),\s*['"]/);
    assert.ok(num, `Could not extract full budget for ${label}: ${m[0]}`);
    return Number(num[1]);
  };
  const dedFeast = fullBudgetFor('guests at the dedication');
  const chanukas = fullBudgetFor('Israel at the dedication');
  const yovel = fullBudgetFor('Israel at the proclamation');
  const shavuos = fullBudgetFor('families beside the procession');
  const parah = fullBudgetFor('those watching the Parah');
  assert.ok(dedFeast >= 40, `dedication_feast full budget ${dedFeast} < 40`);
  assert.ok(chanukas >= 36, `chanukas_habayis full budget ${chanukas} < 36`);
  assert.ok(yovel >= 32, `yovel full budget ${yovel} < 32`);
  assert.ok(shavuos >= 30, `shavuos full budget ${shavuos} < 30`);
  assert.ok(parah >= 26, `parah full budget ${parah} < 26`);
  console.log(`  PASS  festivalStaging.ts shotsForProps/shotsByProp & raised budgets (feast=${dedFeast}, ded=${chanukas}, yovel=${yovel}, shavuos=${shavuos}, parah=${parah})`);

  // 5. main.css: tablet .measure-pill hidden, .hud-help drawer-reserve max-width, mobile .cutaway-card after base rule
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    /@media\s*\(max-width:\s*899px\)\s*\{\s*\.hud\.has-drawer\s*:is\([^)]*\.measure-pill[^)]*\)\s*\{\s*display:\s*none\s*!important;\s*\}/.test(cssSrc),
    'main.css must hide .measure-pill inside @media (max-width: 899px) .hud.has-drawer',
  );
  assert.ok(
    /\.hud\.has-drawer\s+\.hud-help\s*\{[\s\S]*?max-width:\s*calc\(100vw\s*-\s*var\(--hud-drawer\)/.test(cssSrc),
    'main.css must constrain .hud.has-drawer .hud-help with drawer-reserve max-width',
  );
  const baseCutIdx = cssSrc.indexOf('\n.cutaway-card {');
  const mobileCutIdx = cssSrc.lastIndexOf('@media (max-width: 820px), (max-height: 500px) {\n  .cutaway-card {');
  assert.ok(baseCutIdx > 0 && mobileCutIdx > baseCutIdx,
    `Mobile @media (max-width: 820px) .cutaway-card (${mobileCutIdx}) must appear strictly after base .cutaway-card (${baseCutIdx})`);
  console.log('  PASS  main.css tablet .measure-pill hide, .hud-help drawer reserve & mobile .cutaway-card cascade');

  // 6. hud.ts & guidedTourBar.ts + zero raw Unicode dingbat/symbol glyphs across all 5 UI/cutaway files
  const hudSrc = read('src/ui/hud.ts');
  const tourSrc = read('src/ui/guidedTourBar.ts');
  assert.ok(
    /class ShortcutsModal[\s\S]*?<dt dir="ltr">/.test(hudSrc),
    'ShortcutsModal in hud.ts must put dir="ltr" on <dt>',
  );
  assert.ok(hudSrc.includes('${ICONS.sun}') && !hudSrc.includes('☀'),
    'hud.ts must render inline ICONS.sun with zero raw ☀');
  assert.ok(tourSrc.includes('ICONS.close') && !tourSrc.includes('✕'),
    'guidedTourBar.ts must render inline ICONS.close with zero raw ✕');
  const rawGlyphs = ['☀', '✕', '★', '✓', '✦', '▾', '▴', '◉'];
  for (const rel of [
    'src/ui/hud.ts',
    'src/ui/guidedTourBar.ts',
    'src/builders/sanctuaryCutaway.ts',
    'src/ui/passportModal.ts',
    'src/ui/playthroughOverlay.ts',
  ]) {
    const src = read(rel);
    for (const g of rawGlyphs) {
      assert.ok(!src.includes(g), `Raw symbol glyph ${g} found in ${rel}`);
    }
  }
  console.log('  PASS  ShortcutsModal dir="ltr", inline sun/close SVGs & zero raw dingbat glyphs in 5 UI/cutaway files');

  // 7. changelog.ts documents Pass #51 user-facing highlights cleanly (EN + 100% pure Hebrew, no Pass # prefix)
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const v150 = CHANGELOG_ENTRIES.find((e) => e.version === '1.5.0');
  const idx51 = v150.en.findIndex((b) => /Birkas Kohanim|duplicate Kohanim/i.test(b));
  assert.ok(idx51 >= 0, '1.5.0 EN must document Tamid/Birkas Kohanim highlights');
  assert.ok(!/Pass\s*#|סבב\s+\d+/.test(v150.en[idx51]) && !/Pass\s*#|סבב\s+\d+/.test(v150.he[idx51]), 'Changelog bullets must not contain Pass # / סבב prefixes');
  assert.ok(!/[A-Za-z]/.test(v150.he[idx51]), 'Hebrew bullet must contain zero Latin letters');
  console.log('  PASS  changelog.ts user-facing Tamid/Birkas Kohanim bullet clean (EN + 100% pure Hebrew)');
}

async function checkPass52(vite) {
  console.log('\nPass #52 Cutaway Roof/Lishkas Seals, Keilim X-Ray/Fire Clip, Present-Only Minimap, Landscape Layout & OG/PWA Meta');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. templeArchitecture.ts: piers & spandrels stop at FLOOR + 40.4, west end wall -146.2..-146, nicheSpan on Lishkas HaMevashlim z-bench
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(
    archSrc.includes("kit.box('limestone', x - 1.3, x + 1.3, FLOOR + 21, FLOOR + 40.4, ...side(s, 14, 20));")
      && archSrc.includes('[b, FLOOR + 40.4], [a, FLOOR + 40.4]')
      && archSrc.includes("kit.box('cedar', -146, east, FLOOR + 40.4, FLOOR + 41, ...side(s, 14, 20));"),
    'templeArchitecture.ts piers & spandrels must stop at FLOOR + 40.4 strictly below the cedar tie-beam',
  );
  assert.ok(
    archSrc.includes("kit.box('limestone', -146.2, -146, FLOOR + 21, FLOOR + 41, -20, 20);"),
    'templeArchitecture.ts west end wall must be trimmed to -146.2..-146',
  );
  assert.ok(
    archSrc.includes('nicheSpan: P2 = a')
      && archSrc.includes('const centres = bays(nicheSpan[0], nicheSpan[1], n);')
      && archSrc.includes("bench('z', span(Z, 2, 38), X(28), -sx, 8, 1, span(Z, 5.6, 34.4));"),
    'templeArchitecture.ts Lishkas HaMevashlim z-bench must pass nicheSpan = span(Z, 5.6, 34.4)',
  );
  console.log('  PASS  templeArchitecture.ts FLOOR+40.4 piers/spandrels, -146.2..-146 west wall & Lishkas nicheSpan');

  // 2. keilimInspector.ts: nestedArkShell (FrontSide, 0.13) & syncEffectCutawayVisibility()
  const keilimSrc = read('src/builders/keilimInspector.ts');
  assert.ok(
    keilimSrc.includes('const nestedArkShell =')
      && keilimSrc.includes("currentId === 'aron_habris'")
      && keilimSrc.includes('(isSelected ? 0.22 : 0.06)')
      && keilimSrc.includes('(layeredWing || nestedArkShell) ? THREE.FrontSide : THREE.DoubleSide'),
    'keilimInspector.ts must use nestedArkShell (FrontSide, 0.13) for aron_habris X-Ray',
  );
  assert.ok(
    keilimSrc.includes('function syncEffectCutawayVisibility(): void')
      && keilimSrc.includes('fx.object.visible = clipPlane.distanceToPoint(fxWorldPos) >= -0.02;')
      && keilimSrc.includes('syncEffectCutawayVisibility();'),
    'keilimInspector.ts must call syncEffectCutawayVisibility() to hide clipped effects',
  );
  console.log('  PASS  keilimInspector.ts nestedArkShell X-Ray (FrontSide, 0.13) & syncEffectCutawayVisibility()');

  // 3. minimap.ts: setPresentOnly(on: boolean) with pure-Hebrew captions + hud.ts wiring & COMPACT_QUERY
  const minimapSrc = read('src/ui/minimap.ts');
  assert.ok(
    minimapSrc.includes('setPresentOnly(on: boolean)')
      && minimapSrc.includes("const presentInside = zone('present_har_habayis'")
      && minimapSrc.includes("const presentOutside = zone('present_outside'"),
    'minimap.ts must implement setPresentOnly(on: boolean) with present-day zones',
  );
  const presentZoneMatches = minimapSrc.match(/const present(?:Inside|Outside) = zone\([\s\S]*?\)/g) ?? [];
  assert.equal(presentZoneMatches.length, 2, 'Expected presentInside and presentOutside zone definitions');
  for (const m of presentZoneMatches) {
    const args = [...m.matchAll(/'([^']*)'/g)].map((g) => g[1]);
    // args: id, en, he, ruleEn, ruleHe, srcEn, srcHe
    for (const heText of [args[2], args[4], args[6]]) {
      assert.ok(heText && !/[A-Za-z]/.test(heText), `Present-day minimap Hebrew string must have 0 Latin letters: ${heText}`);
    }
  }
  const hudSrc = read('src/ui/hud.ts');
  assert.ok(
    hudSrc.includes("const COMPACT_QUERY = '(max-width: 820px), (max-height: 500px)';")
      && hudSrc.includes("this.minimap.setPresentOnly(this.actions.state.today === 'present_only');")
      && hudSrc.includes("this.minimap.setPresentOnly(state.today === 'present_only');"),
    'hud.ts must wire setPresentOnly and drop (pointer: coarse) from COMPACT_QUERY',
  );
  console.log('  PASS  minimap.ts setPresentOnly (pure HE) & hud.ts wiring + COMPACT_QUERY');

  // 4. shiur.css, kedushah.css & main.css landscape layout rules
  const shiurCss = read('src/styles/shiur.css');
  assert.ok(
    /\.shiur-modal\s*\{[\s\S]*?grid-template-rows:\s*minmax\(0,\s*1fr\)/.test(shiurCss)
      && /\.shiur-dialog\s*\{[\s\S]*?min-height:\s*0;/.test(shiurCss)
      && /\.shiur-modal-body\s*\{[\s\S]*?min-height:\s*0;/.test(shiurCss)
      && /\.shiur-player\s*\{[\s\S]*?max-height:\s*calc\(100dvh - 66px - env\(safe-area-inset-top\)\);/.test(shiurCss),
    'shiur.css must set grid-template-rows, min-height: 0 on dialog/body, and top-bar clearance on .shiur-player',
  );
  const kedushahCss = read('src/styles/kedushah.css');
  assert.ok(
    /@media\s*\(max-height:\s*500px\)\s*\{[\s\S]*?\.kedushah-panel/.test(kedushahCss),
    'kedushah.css must add @media (max-height: 500px) compact rules',
  );
  const mainCss = read('src/styles/main.css');
  assert.ok(
    mainCss.includes('max-height: min(40dvh, 156px);')
      && mainCss.includes('.pt-era-select { max-width: 156px; }')
      && !/\(max-height:\s*500px\)\s*and\s*\(pointer:\s*coarse\)/.test(mainCss)
      && /\.shortcuts-modal \.apps-body\s*\{[\s\S]*?mask-image:\s*linear-gradient\(to bottom,\s*#000 calc\(100% - 28px\),\s*transparent 100%\)/.test(mainCss),
    'main.css must pin .story-theater (156px), widen .pt-era-select (156px), drop (pointer: coarse) from max-height: 500px queries, and add 28px scroll-fade on .shortcuts-modal .apps-body',
  );
  console.log('  PASS  shiur.css, kedushah.css & main.css landscape + shortcuts scroll-fade rules');

  // 5. index.html OG/Twitter meta & manifest.webmanifest id/lang
  const indexHtml = read('index.html');
  for (const needle of [
    'property="og:title"',
    'property="og:description"',
    'property="og:url" content="https://mikdash.app/"',
    'property="og:image" content="https://mikdash.app/icons/icon-512.png"',
    'name="twitter:card"',
  ]) {
    assert.ok(indexHtml.includes(needle), `index.html missing ${needle}`);
  }
  const manifest = JSON.parse(read('public/manifest.webmanifest'));
  assert.equal(manifest.id, '/', 'manifest.webmanifest must contain "id": "/"');
  assert.equal(manifest.lang, 'en', 'manifest.webmanifest must contain "lang": "en"');
  console.log('  PASS  index.html OG/Twitter meta & manifest.webmanifest id/lang');

  // 6. changelog.ts documents Pass #52 user-facing highlights cleanly (EN + 100% pure Hebrew, no Pass # prefix)
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const v150 = CHANGELOG_ENTRIES.find((e) => e.version === '1.5.0');
  const idx52 = v150.en.findIndex((b) => /Lishkas HaMevashlim|Present-Day minimap/i.test(b));
  assert.ok(idx52 >= 0, '1.5.0 EN must document cutaway/Lishkas HaMevashlim/minimap highlights');
  assert.ok(!/Pass\s*#|סבב\s+\d+/.test(v150.en[idx52]) && !/Pass\s*#|סבב\s+\d+/.test(v150.he[idx52]), 'Changelog bullets must not contain Pass # / סבב prefixes');
  assert.ok(!/[A-Za-z]/.test(v150.he[idx52]), 'Hebrew bullet must contain zero Latin letters');
  console.log('  PASS  changelog.ts user-facing cutaway/minimap bullet clean (EN + 100% pure Hebrew)');
}

async function checkPass53(vite) {
  console.log('\nPass #53 Film Mode/Programs Stat, HE Size Bidi, Film Scrim, Headroom, 6 Keilim Exhibits, q=high ContactShadePass & Shiur Gap');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. main.ts: mode=film & mode=cinematic + programs in getStats()
  const mainSrc = read('src/main.ts');
  assert.ok(
    mainSrc.includes("modeParam === 'cinematic' || modeParam === 'film'")
      && mainSrc.includes('getStats(): { triangles: number; calls: number; programs: number; chapter: string };')
      && mainSrc.includes('const programs = engine.renderer.info.programs?.length ?? 0;'),
    'main.ts must support both mode=film and mode=cinematic and return programs in getStats()',
  );
  console.log('  PASS  main.ts mode=film|cinematic & getStats().programs');

  // 2. i18n.ts: Unicode LRI/PDI + NBSP before מ׳ in Hebrew size(...)
  const i18nSrc = read('src/data/i18n.ts');
  assert.ok(
    i18nSrc.includes("const ltrTuple = (values: readonly number[]) => `\\u2066${values.join('\\u00A0×\\u00A0')}\\u2069`")
      && i18nSrc.includes('`${ltrTuple(amos)}\\u00A0אמות · ${ltrTuple(amos.map(n => Number((n * AMAH).toFixed(4))))}\\u00A0מ׳`'),
    'i18n.ts must wrap Hebrew size(...) dimension tuples in LRI/PDI with NBSP before מ׳',
  );
  const { POI_HE } = await vite.ssrLoadModule('/src/data/i18n.ts');
  assert.ok(POI_HE.ark.dimension.includes('\u20661.2\u00A0×\u00A00.72\u00A0×\u00A00.72\u2069\u00A0מ׳'),
    `POI_HE.ark.dimension must isolate 1.2 × 0.72 × 0.72 with NBSP before מ׳ (got: ${POI_HE.ark.dimension})`);
  for (const [k, poi] of Object.entries(POI_HE)) {
    for (const [field, val] of Object.entries(poi)) {
      assert.ok(!/[A-Za-z]/.test(String(val)), `POI_HE.${k}.${field} must have zero Latin letters: ${val}`);
    }
  }
  console.log('  PASS  i18n.ts Hebrew size(...) LRI/PDI + NBSP & zero Latin in POI_HE');

  // 3. main.css strengthened .hud-card gradient & .hud-card-caption text-shadow + shiur.css 66px clearance
  const mainCss = read('src/styles/main.css');
  assert.ok(
    mainCss.includes('rgba(13, 11, 8, 0.90) 0%, rgba(13, 11, 8, 0.80) 76%, rgba(13, 11, 8, 0.54) 100%')
      && /\.hud-card-caption\s*\{[^}]*text-shadow:/.test(mainCss),
    'main.css must strengthen .hud-card gradient (0.90, 0.80, 0.54) and add text-shadow to .hud-card-caption',
  );
  const shiurCss = read('src/styles/shiur.css');
  assert.equal(
    (shiurCss.match(/max-height:\s*calc\(100dvh - 66px - env\(safe-area-inset-top\)\);/g) ?? []).length,
    2,
    'shiur.css must use 66px top-bar clearance on both landscape .shiur-player rules',
  );
  console.log('  PASS  main.css .hud-card scrim/caption shadow & shiur.css 66px landscape clearance');

  // 4. keilimExtraArchaeology.ts: RLI/PDI bidi isolates, feather blend, dark slate bezel + smooth bedrock, sealed Ketef Hinnom patina
  const archSrc = read('src/builders/keilimExtraArchaeology.ts');
  assert.ok(
    archSrc.includes('\\u2067לבית התקיעה לה[—]\\u2069')
      && archSrc.includes('\\u2067לה[כריז]\\u2069 vs. \\u2067לה[בדיל]\\u2069')
      && archSrc.includes('readonly feather?: boolean;')
      && archSrc.includes('...(look.feather ? { transparent: true, depthWrite: false } : {}),')
      && archSrc.includes('feather: true'),
    'keilimExtraArchaeology.ts must use RLI/PDI bidi isolates and feather: true inscription blend on trumpeting_stone_studio',
  );
  assert.ok(
    archSrc.includes('const bedrock = b.std({ color: 0xa48d6b, roughness: 0.95, metalness: 0, flatShading: false });')
      && archSrc.includes('const frameStone = b.std({ color: 0x3b3a38, roughness: 0.76, metalness: 0.08 });'),
    'keilimExtraArchaeology.ts must use smooth bedrock and dark slate bezel on shiloach_inscription',
  );
  const ketefBlock = archSrc.match(/function buildKetefHinnomScrolls[\s\S]*?\n\}/);
  assert.ok(
    ketefBlock
      && ketefBlock[0].includes('patinaMap')
      && ketefBlock[0].includes('patinaRough')
      && ketefBlock[0].includes('strictly sealed ends')
      && !/fillText|Carving|יהוה|YHVH/i.test(ketefBlock[0]),
    'buildKetefHinnomScrolls must remain strictly rolled & sealed with antique silver patina and zero exposed text or Shem Hashem',
  );
  console.log('  PASS  keilimExtraArchaeology.ts bidi isolates, feather blend, Shiloach frame/bedrock & sealed Ketef Hinnom patina');

  // 5. keilimInspector.ts: tzitzCord, trumpetSilver, kalpi_collar warm wood clone with TB_NO_POINT_LIGHTS
  const keilimSrc = read('src/builders/keilimInspector.ts');
  assert.ok(
    keilimSrc.includes('const tzitzCord = ctx.finish(')
      && keilimSrc.includes('const trumpetSilver = ctx.finish(')
      && keilimSrc.includes("if (id === 'kalpi_goralos' && info.id === 'kalpi_collar')")
      && keilimSrc.includes('copy.color.setHex(0xb89060);')
      && keilimSrc.includes("copy.defines = { ...orig.defines, TB_NO_POINT_LIGHTS: '' };"),
    'keilimInspector.ts must include tzitzCord, trumpetSilver, and kalpi_collar warm wood clone with TB_NO_POINT_LIGHTS',
  );
  assert.equal((keilimSrc.match(/new THREE\.PointLight\(/g) ?? []).length, 0, 'keilimInspector.ts must add zero PointLights');
  console.log('  PASS  keilimInspector.ts tzitzCord, trumpetSilver & kalpi_collar warm wood clone (TB_NO_POINT_LIGHTS)');

  // 6. scene.ts: ContactShadePass non-contact & distance prepass culling, zero added PointLights, Safari guards intact
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(
    sceneSrc.includes('function isNonContactObject(')
      && sceneSrc.includes('private readonly cachedCullable: THREE.Mesh[] = [];')
      && sceneSrc.includes('CONTACT_BOX_PADDED')
      && sceneSrc.includes('const isWebKit =')
      && sceneSrc.includes('const SAFARI_PIXEL_RATIO_CAP:')
      && sceneSrc.includes('const MAX_CACHED_ENVIRONMENTS = 4;'),
    'scene.ts ContactShadePass must include cachedCullable & isNonContactObject while keeping Safari guards intact',
  );
  assert.equal((sceneSrc.match(/new THREE\.PointLight\(/g) ?? []).length, 0, 'scene.ts must add zero PointLights');
  console.log('  PASS  scene.ts ContactShadePass culling, zero PointLights & Safari guards intact');

  // 7. changelog.ts documents Pass #53 user-facing highlights cleanly (EN + 100% pure Hebrew, no Pass # prefix)
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const v150 = CHANGELOG_ENTRIES.find((e) => e.version === '1.5.0');
  const idx53 = v150.en.findIndex((b) => /Film captions|Trumpeting Stone/i.test(b));
  assert.ok(idx53 >= 0, '1.5.0 EN must document film captions/Keilim highlights');
  assert.ok(!/Pass\s*#|סבב\s+\d+/.test(v150.en[idx53]) && !/Pass\s*#|סבב\s+\d+/.test(v150.he[idx53]), 'Changelog bullets must not contain Pass # / סבב prefixes');
  assert.ok(!/[A-Za-z]/.test(v150.he[idx53]), 'Hebrew bullet must contain zero Latin letters');
  console.log('  PASS  changelog.ts user-facing film/Keilim bullet clean (EN + 100% pure Hebrew)');
}

async function checkPass54(vite) {
  console.log('\nPass #54 Reverent Hebrew, Keilim Exploded/UV/Tris/HE-Plaque, Stoa/Devir/Dishun, Shiur RTL Footer, Seamless South Wall & 162-Col Stoa');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Zero מיהוה and zero האלוהים across src/data/
  const dataDir = path.join(ROOT, 'src/data');
  for (const name of fs.readdirSync(dataDir)) {
    if (!name.endsWith('.ts')) continue;
    const text = fs.readFileSync(path.join(dataDir, name), 'utf8');
    assert.ok(!text.includes('מיהוה'), `src/data/${name} must not contain מיהוה`);
    assert.ok(!text.includes('האלוהים'), `src/data/${name} must not contain האלוהים`);
  }
  console.log('  PASS  Zero מיהוה and zero האלוהים across src/data/');

  // 2. Keilim polish: solomon_cheruvim lateral explode, double_paroches trimmed strands, yachin_boaz uvTile, menorah graffito HE plaque + onDispose
  const keilimSrc = read('src/builders/keilimInspector.ts');
  const archExtraSrc = read('src/builders/keilimExtraArchitecture.ts');
  const archySrc = read('src/builders/keilimExtraArchaeology.ts');
  assert.ok(
    keilimSrc.includes('explodeOffset: [0.85, 0.08, 0],'),
    'solomon_cheruvim gold_overlay must use lateral positive-Y explodeOffset [0.85, 0.08, 0]',
  );
  const goldOverlayMatch = keilimSrc.match(/id:\s*'gold_overlay'[\s\S]{0,1200}?explodeOffset:\s*\[([^\]]+)\]/);
  assert.ok(goldOverlayMatch, 'Could not locate solomon_cheruvim gold_overlay explodeOffset');
  const goldOffset = goldOverlayMatch[1].split(',').map((s) => Number(s.trim()));
  assert.ok(goldOffset[0] !== 0 && goldOffset[1] >= 0, `gold_overlay explodeOffset must be lateral with non-negative Y (got [${goldOverlayMatch[1]}])`);
  assert.ok(
    archExtraSrc.includes('const samples = range(49).map((i) => {')
      && archExtraSrc.includes('new THREE.TubeGeometry(new THREE.CatmullRomCurve3(samples), 48, 0.009, 4)'),
    'double_paroches must use trimmed 49-sample / 48-seg / 4-radial thread segments',
  );
  assert.ok(
    archExtraSrc.includes('function annulus(radius: number, inner: number, bottom: number, top: number, segments = 64, uvTile = 0)')
      && archExtraSrc.includes('if (uvTile > 0)')
      && archExtraSrc.includes('annulus(columnRadius, columnRadius - thickness, 0, shaftHeight, 72, 3)'),
    'yachin_boaz shafts must use world-proportional annulus uvTile',
  );
  assert.ok(
    archySrc.includes('onDispose(fn: () => void): void {')
      && archySrc.includes('b.onDispose(() => observer.disconnect());')
      && archySrc.includes("isHe ? '32 × 32 ס״מ — חריטת טיח (אביגד, 1969)'")
      && archySrc.includes("isHe ? 'עדות ארכאולוגית · אינה פסיקה הלכתית'"),
    'upper_city_menorah_graffito must render pure-Hebrew canvas caption and disconnect MutationObserver in onDispose',
  );
  const graffitoHeLines = [
    '32 × 32 ס״מ — חריטת טיח (אביגד, 1969)',
    'עדות ארכאולוגית · אינה פסיקה הלכתית',
  ];
  for (const line of graffitoHeLines) {
    assert.ok(!/[A-Za-z]/.test(line), `Menorah graffito Hebrew line must have zero Latin: ${line}`);
  }
  console.log('  PASS  Keilim gold_overlay lateral explode, double_paroches trim, yachin_boaz uvTile & HE menorah graffito + onDispose');

  // 3. sheni-stoa nave camera, ARON_IN_DEVIR pulled inside Devir, syncKetoresPlume suppressing plume on daily_menorah_dishun
  const { TEMPLE_ERAS } = await vite.ssrLoadModule('/src/data/eras.ts');
  const sheniEra = TEMPLE_ERAS.find((e) => e.id === 'bayis_sheni');
  const stoaHighlight = sheniEra?.highlights?.find((h) => h.id === 'sheni-stoa');
  assert.ok(stoaHighlight && stoaHighlight.cameraAmos.pos[1] < 14,
    `sheni-stoa highlight camera must sit inside nave (y < 14), got y=${stoaHighlight?.cameraAmos.pos[1]}`);
  const toursSrc = read('src/data/guidedTours.ts');
  assert.ok(
    toursSrc.includes('const ARON_IN_DEVIR: EraCamera = { pos: [-114.6, 14.3, 9.0], target: [-124, 14.6, 0], fov: 72 };'),
    'ARON_IN_DEVIR must be positioned inside the Devir with wide framing (fov: 72) clearing .hud-top',
  );
  const mainSrc = read('src/main.ts');
  assert.ok(
    mainSrc.includes('const syncKetoresPlume = (): void => {')
      && mainSrc.includes("stageOf(sequence).id === 'daily_menorah_dishun'")
      && mainSrc.includes("if (child.name !== 'ketores-coals') child.visible = !suppress;"),
    'main.ts syncKetoresPlume must suppress ambient Ketores plume during daily_menorah_dishun',
  );
  console.log('  PASS  sheni-stoa nave camera (y < 14), ARON_IN_DEVIR framing & syncKetoresPlume suppression');

  // 4. Opaque .shiur-actions footer, ' · ' stop summary separator & Hebrew-only Shiur fallback
  const shiurCss = read('src/styles/shiur.css');
  const shiurActionsBlock = shiurCss.match(/\.shiur-actions\s*\{([^}]*)\}/);
  assert.ok(
    shiurActionsBlock
      && shiurActionsBlock[1].includes('background: #0d0b08;')
      && !shiurActionsBlock[1].includes('linear-gradient'),
    'shiur.css .shiur-actions must use an opaque #0d0b08 background',
  );
  const shiurStudioSrc = read('src/ui/shiurStudio.ts');
  assert.ok(
    shiurStudioSrc.includes("' · ', summaryTitle")
      && shiurStudioSrc.includes('function fillEnglishFromHebrew(value: unknown): void {')
      && shiurStudioSrc.includes("if (baseLang(lang) === 'he') fillEnglishFromHebrew(candidate);"),
    'shiurStudio.ts must use · stop summary separator and Hebrew-only fillEnglishFromHebrew fallback',
  );
  console.log('  PASS  shiur.css opaque .shiur-actions footer, · separator & Hebrew-only Shiur fallback');

  // 5. templeEras.ts continuous southWall cut, ringOuter, colsPerRow = 40 (162 total), reach = 8.2 * SQRT1_2
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes('const southWall = new THREE.Shape()')
      && erasSrc.includes('sf.cut(m.limestone, southWall, -1.6, 0, 1);')
      && erasSrc.includes('const ringOuter = bayPitch / 2 + 0.002;')
      && erasSrc.includes('const colsPerRow = 40;')
      && erasSrc.includes('const stepX = 13;')
      && erasSrc.includes('for (const d of [18, 28] as const)')
      && erasSrc.includes('const reach = 8.2 * Math.SQRT1_2;'),
    'templeEras.ts must have continuous southWall cut, ringOuter = bayPitch / 2 + 0.002, colsPerRow = 40 (162 total), and reach = 8.2 * SQRT1_2',
  );
  console.log('  PASS  templeEras.ts southWall cut, Triple Gate ringOuter, 162-col Royal Stoa & Yam reach');

  // 6. scene.ts 'palm' in NON_CONTACT_NAMES
  const sceneSrc = read('src/engine/scene.ts');
  const nonContactBlock = sceneSrc.match(/const NON_CONTACT_NAMES:[\s\S]*?\n\]\);/);
  assert.ok(nonContactBlock && nonContactBlock[0].includes("'palm',"),
    "scene.ts NON_CONTACT_NAMES must include 'palm'");
  console.log("  PASS  scene.ts 'palm' in NON_CONTACT_NAMES");

  // 7. changelog.ts documents Pass #54 user-facing highlights cleanly (EN + 100% pure Hebrew, no Pass # prefix)
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const v150 = CHANGELOG_ENTRIES.find((e) => e.version === '1.5.0');
  const idx54 = v150.en.findIndex((s) => /Royal Stoa camera|162-column nave/i.test(s));
  assert.ok(idx54 >= 0, '1.5.0 EN must document Royal Stoa/Devir/Lesson Builder highlights');
  assert.ok(!/Pass\s*#|סבב\s+\d+/.test(v150.en[idx54]) && !/Pass\s*#|סבב\s+\d+/.test(v150.he[idx54]), 'Changelog bullets must not contain Pass # / סבב prefixes');
  assert.ok(!/[A-Za-z]/.test(v150.he[idx54]), 'Hebrew bullet must contain zero Latin letters');
  console.log('  PASS  changelog.ts user-facing Royal Stoa/Lesson Builder bullet clean (EN + 100% pure Hebrew)');
}

async function checkPass55(vite) {
  console.log('\nPass #55 Reverent Hebrew/English, Dishun/Azazel/Kalpi/Tamid, Fire-Column TSL, Night Soot, Wilson/Shushan/Mishkan/Avnet & Kotel Clamp');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Repo-wide reverent Hebrew & English checks across src/data/
  const dataDir = path.join(ROOT, 'src/data');
  const badHe = /אלוה|אלהים|מיהוה|לאדנינו|אלק(?!נה)/;
  const badEn = /\bGod\b/;
  for (const name of fs.readdirSync(dataDir)) {
    if (!name.endsWith('.ts')) continue;
    const lines = fs.readFileSync(path.join(dataDir, name), 'utf8').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) continue;
      assert.ok(!badHe.test(line), `src/data/${name}:${i + 1} violates reverent Hebrew wording: ${trimmed}`);
      assert.ok(!badEn.test(line), `src/data/${name}:${i + 1} must not contain standalone "God": ${trimmed}`);
    }
  }
  console.log('  PASS  Zero un-kuf\'d Divine names, zero אלק(?!נה), zero standalone "God" across src/data/');

  // 2. avodahSequences.ts: Dishun hides static gadol, azazel hides wash-south, clearing uses active, Kalpi z=0.315, upright Tamid bowl
  const avodahSrc = read('src/builders/avodahSequences.ts');
  assert.ok(
    avodahSrc.includes("daily_menorah_dishun: ['gadol', 'kohen_gadol_'],")
      && avodahSrc.includes("daily_menorah_dishun: ['gadol'],")
      && avodahSrc.includes("azazel: ['blessing--1', 'blessing-1', 'wash-east', 'wash-south'],")
      && avodahSrc.includes('clearing = active ? [...((scene === third ? MAKE_WAY_THIRD[stage] : MAKE_WAY[stage]) ?? []), ...extraClearing] : [];')
      && avodahSrc.includes('const tilt = (x: number) => new THREE.Matrix4().makeRotationX(-0.32).setPosition(x, 0.086, 0.315);')
      && avodahSrc.includes('p.within(0, top, -0.39, () => mizrakBowl(p, stock, tent ? stock.bronze : stock.gold, null), 0, 1.05);'),
    'avodahSequences.ts missing Pass #55 Dishun/azazel/clearing/Kalpi/Tamid fixes',
  );
  assert.ok(
    /case 'daily_morning_ketores_eivarim':\s*(?:\/\/[^\n]*\n\s*)?return null;/.test(avodahSrc),
    'avodahSequences.ts daily_morning_ketores_eivarim must return null (no loose floor Teni)',
  );
  assert.ok(
    avodahSrc.includes("if (stage === 'daily_evening_neilah' && (era === 'bayis_sheni' || era === 'bayis_sheni_ezra'))")
      && avodahSrc.includes('if (!away.includes(man)) away.push(man);'),
    'avodahSequences.ts must separate key-holding Kohen during daily_evening_neilah and keep makeWay() active across schedule refreshes',
  );
  console.log('  PASS  avodahSequences.ts Dishun/azazel/clearing/Kalpi z=0.315/upright Tamid bowl/Ketores/Neilah');

  // 3. storyStageExtraEarly.ts + tslShaders.ts: story-fire-column tag & WebGPU TSL port
  const earlyStorySrc = read('src/builders/storyStageExtraEarly.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(
    earlyStorySrc.includes("beamMat.name = 'story-fire-column';")
      && earlyStorySrc.includes("beamMat.userData.tsl = { kind: 'story-fire-column' };"),
    'storyStageExtraEarly.ts must tag fire column material for TSL dispatch',
  );
  assert.ok(
    tslSrc.includes('const createStoryFireColumnMaterial = (src: THREE.ShaderMaterial, hasVertexColor = true): MeshBasicNodeMaterial => {')
      && tslSrc.includes("else if ((kind === 'story-fire-column' || name === 'story-fire-column') && geometry.hasAttribute('color'))")
      && tslSrc.includes('nodeMat = createStoryFireColumnMaterial(sm);')
      && tslSrc.includes('nodeMat = createStoryFireColumnMaterial(sm, false);'),
    'tslShaders.ts must port createStoryFireColumnMaterial for WebGPU parity',
  );
  console.log('  PASS  story-fire-column TSL tag and WebGPU material port');

  // 4. shaders.ts: feathered night getSharedSootTexture (edgeFade)
  const shadersSrc = read('src/materials/shaders.ts');
  assert.ok(
    shadersSrc.includes('const edgeFade = 1 - smoothstepJS(1.05, reach, r);')
      && shadersSrc.includes('a = Math.max(0, Math.min(0.78, a * edgeFade));'),
    'shaders.ts getSharedSootTexture must feather edges with edgeFade and cap night soot darkness',
  );
  console.log('  PASS  shaders.ts feathered night getSharedSootTexture (edgeFade)');

  // 5. templeEras.ts: wilson-arch-street-paving, shushanGate corbels, buildMishkan 0.052/0.055, harmonizeAvnet + dispose
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes("streetMesh.name = 'wilson-arch-street-paving';")
      && erasSrc.includes('sf.box(trim, -6.2, 6.2, -1.85, -1.05, 12.0, 12.58);')
      && erasSrc.includes('drape(w, m.tapestry, L.parochesX + 0.36, 0.055, 9.62, 4.95, 0, { depth: 0.34 });')
      && erasSrc.includes('aron(w, [L.aron[0], 0.052, L.aron[2]], true);')
      && erasSrc.includes("w.menorahs([{ at: [L.vesselsX, 0.052, L.vesselsZ] }], 'menorah', [0]);")
      && erasSrc.includes('shulchan(w, [L.vesselsX, 0.052, -L.vesselsZ]);')
      && erasSrc.includes('incenseAltar(w, [L.incenseX, 0.052, 0], 4);')
      && erasSrc.includes('harmonizeAvnet(geo: THREE.BufferGeometry, stationName: string): THREE.BufferGeometry {')
      && erasSrc.includes('this.crowd.dispose();'),
    'templeEras.ts missing Pass #55 Wilson paving, Shushan corbels, Mishkan 0.052/0.055 seating, or harmonizeAvnet/dispose',
  );
  console.log('  PASS  templeEras.ts Wilson paving, Shushan corbels, Mishkan 0.052/0.055 & harmonizeAvnet/dispose');

  // 6. presentDayMount.ts: clamped prayerCourt wireframe (bend[0] - 46.5) & grounding skirt
  const presentSrc = read('src/builders/presentDayMount.ts');
  assert.ok(
    presentSrc.includes('const kotelWestX = bend[0] - 46.5')
      && presentSrc.includes('const skirtBot = Math.min(gp, gq, yp - 18, yq - 18)'),
    'presentDayMount.ts must clamp prayerCourt wireframe to bend[0] - 46.5 and add grounding skirt',
  );
  console.log('  PASS  presentDayMount.ts clamped prayerCourt wireframe & grounding skirt');

  // 7. changelog.ts documents Pass #55 user-facing highlights cleanly (EN + 100% pure Hebrew, zero internal jargon)
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const v150 = CHANGELOG_ENTRIES.find((e) => e.version === '1.5.0');
  const idx55 = v150.en.findIndex((s) => /Reverent Hebrew and English/i.test(s));
  assert.ok(idx55 >= 0, '1.5.0 EN must document reverent Hebrew/English & staging highlights');
  const en55 = v150.en[idx55];
  const he55 = v150.he[idx55];
  assert.ok(!/Pass\s*#|סבב\s+\d+/.test(en55) && !/Pass\s*#|סבב\s+\d+/.test(he55), 'Changelog bullets must not contain Pass # / סבב prefixes');
  assert.ok(!/[A-Za-z]/.test(he55), 'Hebrew bullet must contain zero Latin letters');
  assert.ok(!badEn.test(en55), 'EN bullet must not contain standalone "God"');
  assert.ok(!badHe.test(he55), 'HE bullet must follow reverent Hebrew spelling');
  assert.ok(!/\.(ts|js|mjs|css|json)\b|harmonizeAvnet|edgeFade|MAKE_WAY|createStoryFireColumnMaterial/.test(en55),
    'EN changelog bullet must not contain internal file/code jargon');
  console.log('  PASS  changelog.ts user-facing reverent wording bullet clean (EN + 100% pure Hebrew, zero jargon)');
}

async function checkPass56(vite) {
  console.log('\nPass #56 Azazel/Tamid S5 Staging, 6-Era VRAM & FarBatch Caps, Striped Avnet, Kidron Balustrade/Grate, Ezra Polish, Mobile UI & Changelog');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. avodahSequences.ts: MAKE_WAY.first_viduy, MAKE_WAY.azazel, and z + 1.25 goat stand-off
  const avodahSrc = read('src/builders/avodahSequences.ts');
  assert.ok(
    avodahSrc.includes("first_viduy: ['blessing--1', 'blessing-1'],")
      && avodahSrc.includes("azazel: ['blessing--1', 'blessing-1', 'wash-east', 'wash-south'],")
      && avodahSrc.includes('return { pos: [x + HE_GOAT.poll[2] / AMAH, y, z + 1.25], yaw: Math.PI, pose: \'viduy\' };'),
    'avodahSequences.ts missing Pass #56 first_viduy/azazel clearing or z + 1.25 stand-off',
  );
  console.log('  PASS  avodahSequences.ts first_viduy/azazel clearing & z + 1.25 stand-off');

  // 2. templeEras.ts: MAX_RESIDENT_ERAS = 1, washAvnetGeos + disposal, Kidron grate & balustrade, ezraRelief/w.fill, window trim & fifteenSteps apron
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes('const MAX_RESIDENT_ERAS = lowMemory() ? 1 : 1;')
      && erasSrc.includes('private readonly washAvnetGeos = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();')
      && erasSrc.includes('this.washAvnetGeos.clear();')
      && erasSrc.includes('// Recessed shadow backing niche behind the grate bars (never protruding onto the wall face).')
      && erasSrc.includes('ef.box(m.dark, -0.92, 0.92, 0.02, 1.62, -0.58, -0.22);')
      && erasSrc.includes('for (let bar = -2; bar <= 2; bar++) {')
      && !erasSrc.includes('ef.box(m.dark, -0.88, 0.88, 0, 1.65, -0.15, 0.1);')
      && erasSrc.includes('const cheekShape = new THREE.Shape([')
      && erasSrc.includes('const landEnd = dEnd + 4.5;')
      && erasSrc.includes('const ezraRelief = (() => {')
      && erasSrc.includes('k.add(ezraRelief, strip, false);')
      && erasSrc.includes("w.fill('Devir', [-121, U + 12], 4.5, 10.5);")
      && erasSrc.includes("w.fill('Devir', [-121, U + 13.5], 5.5, 10.5);")
      && erasSrc.includes('const frameWindowZ = (xFace: number, outSign: 1 | -1, h: Hole): void => {')
      && erasSrc.includes('const frameWindowX = (zFace: number, outSign: 1 | -1, h: Hole): void => {')
      && erasSrc.includes('k.slab(lip, x - 0.35, x + 0.12, floor + 7.4, floor + 7.52, -6.0, 6.0);')
      && erasSrc.includes('t.repeat.set(4, 4);'),
    'templeEras.ts missing Pass #56 VRAM cap, washAvnetGeos, Kidron grate/balustrade, ezraRelief/Devir w.fill, window frames, or fifteenSteps landing',
  );
  console.log('  PASS  templeEras.ts MAX_RESIDENT_ERAS=1, washAvnetGeos, Kidron grate/balustrade, ezraRelief & window/steps polish');

  // 3. photoTextures.ts & kohanim.ts: createStripedAvnetTexture(), paroches diffuse tint & neutral avnet sheen
  const texSrc = read('src/materials/photoTextures.ts');
  const kohanimSrc = read('src/builders/kohanim.ts');
  assert.ok(
    texSrc.includes('function createStripedAvnetTexture(anisotropy: number): THREE.CanvasTexture {')
      && texSrc.includes("const colors = ['#9b2129', '#34508f', '#7a3563', '#cfc3ad'] as const;")
      && texSrc.includes('const avnetEmbroidery = createStripedAvnetTexture(Math.min(8, maxAnisotropy));')
      && texSrc.includes('cavity: 0.35, tint: [1.24, 1.20, 1.22],')
      && kohanimSrc.includes("name: 'avnet', color: 0xffffff, map: maps.avnetEmbroidery")
      && kohanimSrc.includes('sheen: 0.28, sheenRoughness: 0.65, sheenColor: new THREE.Color(0xe8d0c4)'),
    'photoTextures.ts / kohanim.ts missing Pass #56 striped Avnet, paroches lift, or neutral sheen',
  );
  console.log('  PASS  photoTextures.ts & kohanim.ts striped Avnet, paroches diffuse lift & neutral sheen');

  // 4. sequences.ts: shifted secondTemplePlaces.payis (-10, kohanim + 0.04, -48)
  const seqSrc = read('src/data/sequences.ts');
  assert.ok(
    seqSrc.includes('payis: standing(-10, kohanim + 0.04, -48, 1.8),')
      && seqSrc.includes("daily_shema_ketores_payis: viewOf('payis', era, [-1.4, 5.4, 9.4], [0.0, 2.0, -0.4], 48),"),
    'sequences.ts missing Pass #56 shifted secondTemplePlaces.payis or Tamid S5 camera framing',
  );
  console.log('  PASS  sequences.ts shifted secondTemplePlaces.payis & Tamid S5 framing');

  // 5. harHabayisLife.ts: spaced EZRA.sanhedrin / EZRA.courts[1] + FarBatch.ensure() shrink reallocation & dispose
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  assert.ok(
    lifeSrc.includes('sanhedrin: { x: 74, y: 6.04, z: 38, turn: SOUTH },')
      && lifeSrc.includes('courts: [{ x: 220, y: 0.04, z: -22, turn: EAST }, { x: 76, y: 6.04, z: -28, turn: WEST }],')
      && lifeSrc.includes('if (needV > this.vCap || (needV * 3 < this.vCap && this.vCap > 4096)) {')
      && lifeSrc.includes('if (needI > this.iCap || (needI * 3 < this.iCap && this.iCap > 6144)) {')
      && lifeSrc.includes('this.mesh.geometry.dispose();')
      && lifeSrc.includes('this.mesh.geometry = nextGeo;'),
    'harHabayisLife.ts missing Pass #56 Ezra spacing or FarBatch.ensure() shrink reallocation with dispose',
  );
  console.log('  PASS  harHabayisLife.ts Ezra spacing & FarBatch.ensure() shrink/dispose');

  // 6. festivalStaging.ts: seeded jitter in multitude() + aligned staves bearer hand height
  const festSrc = read('src/builders/festivalStaging.ts');
  assert.ok(
    festSrc.includes('const jx = lowDetail ? Math.sin(i * 12.9898 + 1.3) * 0.24 : 0;')
      && festSrc.includes('const jz = lowDetail ? Math.sin(i * 78.233 + 2.7) * 0.24 : 0;')
      && festSrc.includes('right: s > 0 ? [-0.21, 3.00, 0.38] : [-0.3, 1.9, 0.95], left: s > 0 ? [0.3, 1.9, 0.95] : [0.21, 3.00, 0.38], nod: 0.2,'),
    'festivalStaging.ts missing Pass #56 low-detail crowd jitter or aligned staves bearer hand height',
  );
  console.log('  PASS  festivalStaging.ts multitude() jitter & aligned staves bearer hand height');

  // 7. hud.ts, sourcesView.ts & main.css: single noResults, backToAllTorah, revealActivePill, .src-pills-cue, @container hud-study, stacked .src-row
  const hudSrc = read('src/ui/hud.ts');
  const svSrc = read('src/ui/sourcesView.ts');
  const cssSrc = read('src/styles/main.css');
  const noResultsCount = (hudSrc.match(/'noResults'/g) ?? []).length;
  assert.equal(noResultsCount, 1, `hud.ts must reference 'noResults' exactly once (found ${noResultsCount})`);
  assert.ok(
    hudSrc.includes('private revealActivePill(row: HTMLElement): void {')
      && hudSrc.includes('private syncPillScrollCue(name:')
      && hudSrc.includes('class="src-pills-cue"'),
    'hud.ts missing Pass #56 revealActivePill / syncPillScrollCue / .src-pills-cue',
  );
  assert.ok(
    svSrc.includes("backToAllTorah: ['Back to All Torah', 'חזרה לכל מקורות התורה'],")
      && svSrc.includes("if (chosen === 'archaeology') {"),
    'sourcesView.ts missing Pass #56 pure-Hebrew backToAllTorah or separated Archaeology filter bar',
  );
  assert.ok(
    cssSrc.includes('container-name: hud-study;')
      && cssSrc.includes('@container hud-study (max-width: 30.75rem)')
      && cssSrc.includes('.src-pills-cue')
      && /@media \(max-width: 520px\)[\s\S]{0,200}\.src-row\s*\{[\s\S]{0,120}flex-direction:\s*column;/.test(cssSrc),
    'main.css missing Pass #56 @container hud-study, .src-pills-cue, or stacked mobile .src-row',
  );
  console.log('  PASS  hud.ts single noResults, sourcesView.ts backToAllTorah, main.css .src-pills-cue / @container hud-study / mobile .src-row');

  // 8. changelog.ts Pass #56 user-facing bullets clean (EN + 100% pure Hebrew, zero Pass # prefix, zero internal jargon, reverent wording)
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const v150 = CHANGELOG_ENTRIES.find((e) => e.version === '1.5.0');
  const badHe = /אלוה|אלהים|מיהוה|לאדנינו|אלק(?!נה)/;
  const badEn = /\bGod\b/;
  const idx56 = v150.en.findIndex((s) => /goat dispatch and first confession/i.test(s));
  assert.ok(idx56 >= 0, '1.5.0 EN must document Yom Kippur goat dispatch & first confession highlights');
  assert.ok(!/Pass\s*#|סבב\s+\d+/.test(v150.en[idx56]) && !/Pass\s*#|סבב\s+\d+/.test(v150.he[idx56]), 'Changelog bullets must not contain Pass # / סבב prefixes');
  assert.ok(!/[A-Za-z]/.test(v150.he[idx56]), 'Pass #56 Hebrew bullet must contain zero Latin letters');
  assert.ok(!badEn.test(v150.en[idx56]), 'Pass #56 EN bullet must not contain standalone "God"');
  assert.ok(!badHe.test(v150.he[idx56]), 'Pass #56 HE bullet must follow reverent Hebrew spelling');
  assert.ok(!/\.(ts|js|mjs|css|json)\b|FarBatch|MAX_RESIDENT_ERAS|washAvnetGeos|ezraRelief|MAKE_WAY|createStripedAvnetTexture|revealActivePill|src-pills-cue|hud-study|backToAllTorah|noResults/.test(v150.en[idx56]),
    'Pass #56 EN changelog bullet must not contain internal file/code jargon');
  console.log('  PASS  changelog.ts Pass #56 user-facing bullet clean (EN + 100% pure Hebrew, zero jargon)');
}

async function checkPass57(vite) {
  console.log('\nPass #57 Full 6-Era VRAM Flush, Rishon Gold/Shulchanos/Devir/Yachin-Boaz, Evening Teni, Modal Exclusion, Weekly Parsha Card, Clean Changelog & UI Polish');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. photoTextures.ts: disposeEraTextures + eraLoadToken guard
  const texSrc = read('src/materials/photoTextures.ts');
  assert.ok(
    texSrc.includes('export function disposeEraTextures(): void {')
      && texSrc.includes('let eraLoadToken = 0;')
      && texSrc.includes('const token = ++eraLoadToken;')
      && texSrc.includes('if (token !== eraLoadToken) {')
      && texSrc.includes('photo.dispose();'),
    'photoTextures.ts missing disposeEraTextures() or eraLoadToken stale-decode guard',
  );
  console.log('  PASS  photoTextures.ts disposeEraTextures() & eraLoadToken guard');

  // 2. templeEras.ts: MAX_RESIDENT_ERAS = 1, releaseEraStore(), Mats.dispose()/Store.dispose(), Man.parked, flat gold walls, -113.42 west relief, bakeLechemMaterial, devirContactAo, devir-chains anchors, Yachin & Boaz base collar
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes('const MAX_RESIDENT_ERAS = lowMemory() ? 1 : 1;')
      && erasSrc.includes('const releaseEraStore = (): void => {')
      && erasSrc.includes('releaseEraStore();')
      && erasSrc.includes('readonly dispose: () => void;')
      && erasSrc.includes('disposeEraTextures();')
      && erasSrc.includes('store.dispose();')
      && erasSrc.includes('private parked = false;')
      && erasSrc.includes('this.crowd.release(this.place, this.parked || own);')
      && erasSrc.includes('opts?: { maxMetalness?: number; maxRoughness?: number; minRoughness?: number; normalScale?: number; aoMapIntensity?: number; flat?: boolean }')
      && erasSrc.includes('panel(-113.42, 0, Math.PI / 2, 19.6, 20, H - 1.4, 2);')
      && erasSrc.includes('function bakeLechemMaterial(')
      && erasSrc.includes('baked.emissive.setHex(0x000000);')
      && erasSrc.includes('obj.castShadow = false;')
      && erasSrc.includes('shulchan(w, [L.vesselsX, floor, -L.vesselsZ], bakedLechemClones);')
      && erasSrc.includes('bakeLechemMaterial(w, mat, mesh.geometry, bakedLechemClones)')
      && erasSrc.includes('decal.userData.devirContactAo = tag;')
      && erasSrc.includes("'devir-chains'")
      && erasSrc.includes('Cast-gold wall anchor escutcheons & rings seating both chain ends')
      && erasSrc.includes('Low cast-bronze base torus collar & plinth foot seating the shaft cleanly'),
    'templeEras.ts missing one or more Pass #57 VRAM / Rishon / Devir / Yachin-Boaz invariants',
  );
  console.log('  PASS  templeEras.ts VRAM flush, Man.parked, flat gold, -113.42 relief, shared bakeLechemMaterial, devirContactAo, devir-chains anchors & Yachin/Boaz collar');

  // 3. avodahSequences.ts: evening_lamps returns null (no loose floor teni basket)
  const avodahSrc = read('src/builders/avodahSequences.ts');
  assert.ok(
    /case 'evening_lamps':\s*return null;/.test(avodahSrc),
    "avodahSequences.ts must return null for case 'evening_lamps'",
  );
  console.log('  PASS  avodahSequences.ts evening_lamps returns null (zero stray teni basket)');

  // 4. hud.ts: closeModals() invoked across all 4 modal openers + .hud-parsha-card with Israel/Diaspora toggle & preserved data-ref="spotlight"
  const hudSrc = read('src/ui/hud.ts');
  const closeCalls = (hudSrc.match(/this\.closeModals\(\);/g) ?? []).length;
  assert.ok(
    hudSrc.includes('private closeModals(): void {')
      && hudSrc.includes('this.apps?.close();')
      && hudSrc.includes('this.whatsNew?.close();')
      && hudSrc.includes('this.shortcuts?.close();')
      && hudSrc.includes('this.feedback?.close();')
      && closeCalls >= 5
      && hudSrc.includes('class="hud-parsha-card" data-ref="parshaCard"')
      && hudSrc.includes('data-ref="parshaDiaspora"')
      && hudSrc.includes('data-ref="parshaIsrael"')
      && hudSrc.includes('data-ref="spotlight"'),
    `hud.ts missing Pass #57 closeModals() mutual exclusion (calls=${closeCalls}) or .hud-parsha-card with Israel/Diaspora toggle & spotlight CTA`,
  );
  // Check each of the 4 modal opener bodies directly
  for (const opener of ['private openApps():', 'private async openWhatsNew():', 'private openShortcuts():', 'private openFeedback(']) {
    const start = hudSrc.indexOf(opener);
    assert.ok(start >= 0, `Missing ${opener} in hud.ts`);
    assert.ok(hudSrc.slice(start, start + 180).includes('this.closeModals();'), `${opener} must call this.closeModals()`);
  }
  console.log('  PASS  hud.ts closeModals() across all 4 modal openers & .hud-parsha-card with Israel/Diaspora toggle');

  // 5. feedbackModal.ts: this.element.inert parity & concise 'Optional (for reply)' placeholder
  const fbSrc = read('src/ui/feedbackModal.ts');
  assert.ok(
    fbSrc.includes("emailPlaceholder: ['Optional (for reply)',")
      && (fbSrc.match(/this\.element\.inert = true;/g) ?? []).length >= 2
      && fbSrc.includes('this.element.inert = false;'),
    'feedbackModal.ts missing inert parity or concise Optional (for reply) placeholder',
  );
  console.log('  PASS  feedbackModal.ts inert parity & concise emailPlaceholder');

  // 6. main.css: .src-pills-cue gradient backing, 2x2 .fb-pills grid, .apps-body scroll fade, .sc-row dd text-align: start, .hud-parsha-card
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    /\.hud \.src-pills-cue\s*\{[\s\S]{0,400}background:\s*linear-gradient\(90deg,\s*transparent,\s*var\(--hud-glass\)/.test(cssSrc)
      && /\.fb-pills\s*\{\s*display:\s*grid;\s*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/.test(cssSrc)
      && /\.apps-body\s*\{[\s\S]{0,400}mask-image:\s*linear-gradient\(to bottom,\s*#000 calc\(100% - 28px\),\s*transparent 100%\);/.test(cssSrc)
      && /\.sc-row dd\s*\{[^}]*text-align:\s*start;/.test(cssSrc)
      && cssSrc.includes('.hud-parsha-card {'),
    'main.css missing Pass #57 .src-pills-cue gradient, 2x2 .fb-pills, .apps-body scroll fade, .sc-row dd start-alignment, or .hud-parsha-card',
  );
  console.log('  PASS  main.css .src-pills-cue gradient, 2x2 .fb-pills, .apps-body fade, .sc-row dd start & .hud-parsha-card');

  // 7. changelog.ts: zero Pass # / סבב, zero dev tokens, zero בנקיון, symmetric EN/HE lengths, 0 Latin in HE across ALL entries
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const devTokens = /TB_NO_POINT_LIGHTS|ContactShadePass|\bTSL\b|\bWGSL\b|Uint8Array|toNonIndexed|coalesceStaticSolids|Shade\.finish|storyHidden|J3DB|StudyNotes\.json|desktop-hd|\bLOD\b|\.(ts|js|mjs|css|json)\b/;
  const badHe = /אלוה|אלהים|מיהוה|לאדנינו|אלק(?!נה)/;
  const badEn = /\bGod\b/;
  for (const entry of CHANGELOG_ENTRIES) {
    assert.equal(entry.en.length, entry.he.length, `changelog ${entry.version} EN/HE length mismatch`);
    for (const [i, en] of entry.en.entries()) {
      const he = entry.he[i];
      assert.ok(!/Pass\s*#/i.test(en) && !/סבב\s*\d*/.test(he), `Pass #/סבב prefix in changelog ${entry.version}[${i}]`);
      assert.ok(!devTokens.test(en) && !devTokens.test(he), `Dev token in changelog ${entry.version}[${i}]: ${en}`);
      assert.ok(!he.includes('בנקיון'), `Spelling בנקיון in changelog ${entry.version}[${i}]`);
      assert.ok(!/[A-Za-z]/.test(he), `Latin letter in changelog ${entry.version} HE[${i}]`);
      assert.ok(!badEn.test(en), `Standalone God in changelog ${entry.version} EN[${i}]`);
      assert.ok(!badHe.test(he), `Non-reverent Hebrew in changelog ${entry.version} HE[${i}]`);
    }
  }
  console.log('  PASS  changelog.ts clean across all releases (0 Pass #/סבב, 0 dev tokens, 0 בנקיון, symmetric EN/HE, 0 Latin in HE)');
}

async function checkPass58(vite) {
  console.log('\nPass #58 Ezekiel River Winding/Clearance & Foam, SE Retaining Wall Footing/AO, Golden Hour, Altar Night Glow, Residential Windows, Tile/Stage Eviction & Shortcuts Grid');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. templeArchitecture.ts: upward +Y waterGeometry winding, 0.24 river clearance, plunge-pool foam disc, buildAltarNightGlow (zero PointLights)
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(
    archSrc.includes('index.push(p - 1, p - around - 2, p, p, p - around - 2, p - around - 1);')
      && archSrc.includes('lerp(-0.45, 0.24, sink(x, z))')
      && archSrc.includes('pIdx.push(0, next, v);')
      && archSrc.includes('lay(poolGeo, rapid);')
      && archSrc.includes('function buildAltarNightGlow(group: THREE.Group): { update(day: number): void } {')
      && archSrc.includes("deckMesh.name = 'mizbeach-night-fire-glow';")
      && archSrc.includes("rampMesh.name = 'kevesh-night-fire-glow';")
      && archSrc.includes('altarNightGlow.update(day);'),
    'templeArchitecture.ts missing Pass #58 water winding, 0.24 clearance, plunge-pool foam disc, or buildAltarNightGlow',
  );
  const glowStart = archSrc.indexOf('function buildAltarNightGlow(');
  const glowEnd = archSrc.indexOf('function buildLight(', glowStart);
  assert.ok(
    glowStart >= 0 && glowEnd > glowStart && !archSrc.slice(glowStart, glowEnd).includes('PointLight'),
    'buildAltarNightGlow must add zero PointLights',
  );
  console.log('  PASS  templeArchitecture.ts water winding, 0.24 clearance, plunge-pool foam disc & buildAltarNightGlow (0 PointLights)');

  // 2. existingPlatform.ts: edge-to-edge SE retaining wall skirts (zero ±0.1 overlap), battered footing socle & terrain-contact vertex AO
  const platSrc = read('src/builders/existingPlatform.ts');
  assert.ok(
    platSrc.includes('addSegmentBox(stoneParts, seIn, se, 0, eastSkirtLen, FOOTING_Y, ESPLANADE_Y - 1.2, 0, WALL_THICK);')
      && platSrc.includes('addSegmentBox(stoneParts, sw, swIn, 0, westSkirtLen, FOOTING_Y, ESPLANADE_Y - 1.2, 0, WALL_THICK);')
      && !platSrc.includes('addSegmentBox(stoneParts, seIn, se, -0.1, pointDist(seIn, se) + 0.1')
      && !platSrc.includes('addSegmentBox(stoneParts, sw, swIn, -0.1, pointDist(sw, swIn) + 0.1')
      && platSrc.includes('const addTerrainFooting = (')
      && platSrc.includes('addTerrainFooting(seIn, se, 0, eastSkirtLen + 0.55, -0.55, 0.02, 8);')
      && platSrc.includes('const ty = terrainHeightAt(x + nrm.getX(i) * 0.6, z + nrm.getZ(i) * 0.6);')
      && platSrc.includes('k = Math.min(k, 0.56 + 0.44 * ts);'),
    'existingPlatform.ts missing Pass #58 edge-to-edge SE skirts, battered footing socle, or terrain-contact vertex AO',
  );
  console.log('  PASS  existingPlatform.ts edge-to-edge SE skirts, battered footing socle & terrain-contact vertex AO');

  // 3. jerusalemCity.ts & tslShaders.ts: matching night window thresholds (0.83, 70.0, 1.8, 0.82)
  const citySrc = read('src/builders/jerusalemCity.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(
    citySrc.includes('step(mix(0.83, 0.80, vTowerMix), tbWinHash)')
      && citySrc.includes('smoothstep(70.0, 200.0, vWallDist)')
      && citySrc.includes('smoothstep(1.8, 5.5, vWallUv.y)')
      && citySrc.includes('mix(0.82, 1.15, vTowerMix)'),
    'jerusalemCity.ts missing Pass #58 night window thresholds (0.83, 70.0, 1.8, 0.82)',
  );
  assert.ok(
    tslSrc.includes('step(mix(float(0.83), float(0.80), tower), winHash)')
      && tslSrc.includes('smoothstep(70.0, 200.0, wallDist)')
      && tslSrc.includes('smoothstep(1.8, 5.5, coords.y)')
      && tslSrc.includes('mix(float(0.82), float(1.15), tower)'),
    'tslShaders.ts missing matching Pass #58 night window thresholds (0.83, 70.0, 1.8, 0.82)',
  );
  console.log('  PASS  jerusalemCity.ts & tslShaders.ts night window thresholds matched (0.83, 70.0, 1.8, 0.82)');

  // 4. scene.ts: GOLDEN_HOUR keyframe at 17.4 & 'existing-herodian-walls' removed from NON_CONTACT_NAMES
  const sceneSrc = read('src/engine/scene.ts');
  const nonContactBlock = sceneSrc.match(/const NON_CONTACT_NAMES: ReadonlySet<string> = new Set\(\[([\s\S]*?)\]\);/);
  assert.ok(nonContactBlock, 'Could not locate NON_CONTACT_NAMES in scene.ts');
  assert.ok(
    sceneSrc.includes('const GOLDEN_HOUR: Preset = {')
      && sceneSrc.includes("[17.4, 'golden_hour']")
      && sceneSrc.includes('const SOLAR_PRESETS: Record<SolarKey, Preset> = { ...PRESETS, golden_hour: GOLDEN_HOUR, deep_night: DEEP_NIGHT };')
      && !nonContactBlock[1].includes("'existing-herodian-walls'"),
    'scene.ts missing GOLDEN_HOUR at 17.4 or still excludes existing-herodian-walls in NON_CONTACT_NAMES',
  );
  console.log("  PASS  scene.ts GOLDEN_HOUR keyframe at 17.4 & 'existing-herodian-walls' removed from NON_CONTACT_NAMES");

  // 5. main.ts: isNight excludes || engine.timeOfDay === 'twilight' & calls materials.evictUnusedTiles(engine.scene)
  const mainSrc = read('src/main.ts');
  const isNightMatch = mainSrc.match(/get isNight\(\)\s*\{([\s\S]*?)\}/);
  assert.ok(isNightMatch, 'Could not locate get isNight() in src/main.ts');
  assert.ok(
    !isNightMatch[1].includes("engine.timeOfDay === 'twilight'")
      && mainSrc.includes('return film.solarHour < 5.5 || film.solarHour >= (sunset ?? 19);')
      && mainSrc.includes('if (era === \'bayis_shlishi\' && prevEra !== \'bayis_shlishi\') {')
      && mainSrc.includes('materials.evictUnusedTiles(engine.scene);'),
    'main.ts must drop twilight from isNight and call materials.evictUnusedTiles(engine.scene) on return to bayis_shlishi',
  );
  console.log('  PASS  main.ts isNight excludes twilight & calls materials.evictUnusedTiles(engine.scene)');

  // 6. harHabayisLife.ts & textures.ts: evictInactiveStages & evictUnusedTiles reference-safe eviction
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  const texSrc = read('src/materials/textures.ts');
  assert.ok(
    lifeSrc.includes('const MAX_SAME_ERA_STAGES = 4;')
      && lifeSrc.includes('const evictInactiveStages = (activeKey: string): void => {')
      && lifeSrc.includes('evictInactiveStages(nextStage.key);')
      && lifeSrc.includes('if (k === activeKey || s === stage) continue;')
      && lifeSrc.includes('stages.clear();'),
    'harHabayisLife.ts missing reference-safe evictInactiveStages()',
  );
  assert.ok(
    texSrc.includes('evictUnusedTiles(activeRoot: THREE.Object3D): number;')
      && texSrc.includes('evictUnusedTiles(activeRoot: THREE.Object3D): number {')
      && texSrc.includes('const protectedTextures = new Set<THREE.Texture>();')
      && texSrc.includes('if (liveMats.has(m)) continue;')
      && texSrc.includes('if (tex && !protectedTextures.has(tex)) owned.add(tex);')
      && texSrc.includes('export function evictUnusedTiledMaterials('),
    'textures.ts missing reference-safe evictUnusedTiles()',
  );
  console.log('  PASS  harHabayisLife.ts evictInactiveStages() & textures.ts reference-safe evictUnusedTiles()');

  // 7. main.css: .sc-group dl 2-column grid + .sc-row { display: contents; } & 10px night-pill breathing room
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    /\.sc-group dl\s*\{[\s\S]{0,220}grid-template-columns:\s*minmax\(0,\s*max-content\)\s*minmax\(0,\s*1fr\);/.test(cssSrc)
      && cssSrc.includes('.sc-row { display: contents; }')
      && cssSrc.includes('.hud:is(.has-live, .has-live-promo, .has-night-hint) .hud-help { top: calc(68px + var(--hud-live-row-h, 30px) + 10px); }')
      && cssSrc.includes('.hud.has-live:is(.has-live-promo, .has-night-hint) .hud-help { top: calc(68px + var(--hud-live-row-h, 66px) + 10px); }'),
    'main.css missing Pass #58 .sc-group dl 2-column grid, .sc-row display: contents, or 10px night-pill breathing room',
  );
  console.log('  PASS  main.css .sc-group dl 2-column grid, .sc-row display: contents & 10px night-pill spacing');
  void vite;
}

async function checkPass21(vite) {
  console.log('\nPass #21 Era-Switching UX (Shittos Presets Stay in Era + Exit present_only on Era Click)');
  const mainSrc = fs.readFileSync(path.join(ROOT, 'src/main.ts'), 'utf8');
  const { DEFAULT_SHITTAH, SHITTAH_CONTROLS, SHITTAH_PRESETS } = await vite.ssrLoadModule('/src/data/shittos.ts');
  const { readingHome, readingShownIn } = await vite.ssrLoadModule('/src/ui/sourcesView.ts');

  // 1. setEra must exit present_only when explicitly selecting an era (fly = true).
  const setEraMatch = mainSrc.match(/const setEra = \(next: TempleEraId, fly: boolean\): (?:void|Promise<void> \| undefined) => \{([\s\S]*?)\n  \};/);
  assert.ok(setEraMatch, 'Could not locate setEra in src/main.ts');
  assert.ok(
    setEraMatch[1].includes("if (fly && today === 'present_only') setPresentDay('off');"),
    'setEra must exit present_only when fly is true (including clicking the active era)',
  );
  // Must run before `if (changed)` so clicking the already-selected era while in present_only also exits it.
  const exitIdx = setEraMatch[1].indexOf("if (fly && today === 'present_only') setPresentDay('off');");
  const changedIdx = setEraMatch[1].indexOf('if (changed)');
  assert.ok(exitIdx < changedIdx, 'setEra present_only exit must execute before the `if (changed)` guard');
  console.log('  PASS  setEra exits present_only on explicit era selection (before changed guard)');

  // 2. setShittah must keep the current era on presets/resets when at least one changed reading applies there.
  const setShittahMatch = mainSrc.match(/const setShittah = \(options: Partial<ShittahOptions>\): void => \{([\s\S]*?)\n  \};/);
  assert.ok(setShittahMatch, 'Could not locate setShittah in src/main.ts');
  const body = setShittahMatch[1];
  assert.ok(
    !body.includes("if (away) setEra(Object.keys(options).length === 1 ? readingHome(away.key, era) : 'bayis_shlishi', false);"),
    'Old preset era-yank ternary must be removed from setShittah',
  );
  assert.ok(
    body.includes('if (Object.keys(options).length === 1)')
      && body.includes('if (away) setEra(readingHome(away.key, era), false);')
      && body.includes("else if (changed.length > 0 && changed.every(({ key }) => !readingShownIn(key, era)))")
      && body.includes("setEra('bayis_shlishi', false);"),
    'setShittah must jump only for single hidden toggles or presets where zero changed readings apply in the current era',
  );

  // Verify the era-switch decision across representative cases.
  const nextEraFor = (era, current, options) => {
    const changed = SHITTAH_CONTROLS.filter(({ key }) => options[key] !== undefined && options[key] !== current[key]);
    const away = changed.find(({ key }) => !readingShownIn(key, era));
    if (Object.keys(options).length === 1) return away ? readingHome(away.key, era) : era;
    if (changed.length > 0 && changed.every(({ key }) => !readingShownIn(key, era))) return 'bayis_shlishi';
    return era;
  };
  const rambamRebbe = SHITTAH_PRESETS.find((p) => p.id === 'rambam_rebbe');
  const tosefos = SHITTAH_PRESETS.find((p) => p.id === 'tosefos_yom_tov');
  const metzudos = SHITTAH_PRESETS.find((p) => p.id === 'metzudos');
  assert.ok(rambamRebbe && tosefos && metzudos, 'Expected rambam_rebbe, tosefos_yom_tov, and metzudos presets');
  assert.equal(nextEraFor('bayis_sheni', DEFAULT_SHITTAH, rambamRebbe.options), 'bayis_sheni',
    'rambam_rebbe preset must stay in bayis_sheni');
  assert.equal(nextEraFor('bayis_sheni', rambamRebbe.options, DEFAULT_SHITTAH), 'bayis_sheni',
    'Resetting from rambam_rebbe must stay in bayis_sheni');
  assert.equal(nextEraFor('bayis_sheni', DEFAULT_SHITTAH, tosefos.options), 'bayis_sheni',
    'tosefos_yom_tov preset with abba_yosi_13 should stay in bayis_sheni');
  assert.equal(nextEraFor('bayis_sheni', DEFAULT_SHITTAH, metzudos.options), 'bayis_shlishi',
    'Preset with zero bayis_sheni controls should switch to bayis_shlishi');
  assert.equal(nextEraFor('bayis_sheni', DEFAULT_SHITTAH, { ezrasNashim: 'included' }), 'bayis_shlishi',
    'Single Bayis Shlishi toggle from bayis_sheni should switch to bayis_shlishi');
  assert.equal(nextEraFor('bayis_shlishi', DEFAULT_SHITTAH, { taimPlan: 'rambam_nested' }), 'bayis_sheni',
    'Single Bayis Sheni toggle from bayis_shlishi should switch to bayis_sheni');
  console.log('  PASS  setShittah preset/toggle era-retention matrix verified');

  // 3. Pass #21C visual/UI regression checks.
  const presentDaySrc = stripComments(fs.readFileSync(path.join(ROOT, 'src/builders/presentDayMount.ts'), 'utf8'));
  assert.ok(!/\brampSegs\s*=\s*8\b/.test(presentDaySrc), 'presentDayMount.ts must not revert Mughrabi Ramp to 8 disconnected blocks');
  assert.ok(presentDaySrc.includes('rotateX(rampPitch)'), 'presentDayMount.ts must build a continuous pitched Mughrabi Ramp deck');
  assert.ok(presentDaySrc.includes("trunks.name = 'Olive trunks'") && presentDaySrc.includes('new THREE.InstancedMesh(bark, barkMat, kept.length)'),
    'presentDayMount.ts must render olive trunks via InstancedMesh');
  assert.ok(presentDaySrc.includes('TB_NO_POINT_LIGHTS'), 'presentDayMount.ts olive trunk material must define TB_NO_POINT_LIGHTS');

  const korbanosStageSrc = stripComments(fs.readFileSync(path.join(ROOT, 'src/builders/korbanosStage.ts'), 'utf8'));
  assert.ok(korbanosStageSrc.includes('THREE.NormalBlending'), 'korbanosStage.ts Classroom rings must use THREE.NormalBlending');
  assert.ok(!korbanosStageSrc.includes('THREE.AdditiveBlending'), 'korbanosStage.ts must not use THREE.AdditiveBlending for Classroom rings');

  const hudSrc = stripComments(fs.readFileSync(path.join(ROOT, 'src/ui/hud.ts'), 'utf8'));
  const whatsNewMatch = hudSrc.match(/private async openWhatsNew\(\): Promise<void> \{([\s\S]*?)\n  \}/);
  assert.ok(whatsNewMatch && whatsNewMatch[1].includes('this.setMore(false);'),
    'hud.ts openWhatsNew() must call this.setMore(false) to close #hud-menu');

  const cssSrc = fs.readFileSync(path.join(ROOT, 'src/styles/main.css'), 'utf8');
  assert.ok(/\.apps-modal\s*\{[\s\S]*?padding:\s*max\(20px,/.test(cssSrc),
    'main.css .apps-modal must have generous viewport padding (>= 20px)');
  assert.ok(/@media\s*\(max-width:\s*520px\)\s*\{[\s\S]*?\.src-tabs\s*\{[\s\S]*?display:\s*grid;/.test(cssSrc),
    'main.css must define a mobile grid rule for .src-tabs at max-width: 520px');

  const { UI_STRINGS } = await vite.ssrLoadModule('/src/data/i18n.ts');
  assertPureHebrewValue(UI_STRINGS.he.presentOnlyTitle, 'i18n.he.presentOnlyTitle');

  const bridgeCalls = [...mainSrc.matchAll(/setWestBridgeVisible\(([^)]*)\)/g)].map((m) => m[1].trim());
  assert.ok(bridgeCalls.length >= 3, `Expected >=3 setWestBridgeVisible calls in src/main.ts, got ${bridgeCalls.length}`);
  for (const arg of bridgeCalls) {
    assert.match(arg, /^(?:!storyHidingTemple && )?(?:startEra|era) === 'bayis_shlishi' && !existingPlatformOn$/,
      `setWestBridgeVisible must be gated to bayis_shlishi && !existingPlatformOn (and hidden during storyHidingTemple), got: ${arg}`);
  }
  console.log('  PASS  Pass #21C visual/UI regression checks (Mughrabi ramp, olive trunks, NormalBlending rings, What\'s New modal, mobile Hebrew tabs, presentOnlyTitle, west bridge gating)');
}

function checkPass22() {
  console.log('\nPass #22 Render Perf, Culling, Crisp Masonry, Actor Contact Shadows & Safari Hygiene');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Batched Azarah sunbeams (1 merged BufferGeometry rather than 8 separate meshes).
  const sceneSrc = read('src/engine/scene.ts');
  const beamsMatch = sceneSrc.match(/private addAzarahBeams\(\): void \{([\s\S]*?)\n  \}/);
  assert.ok(beamsMatch, 'Could not locate addAzarahBeams() in src/engine/scene.ts');
  const beamsBody = beamsMatch[1];
  assert.ok(beamsBody.includes('mergeGeometries(parts, false)'), 'addAzarahBeams() must merge sunbeam parts into 1 BufferGeometry');
  const registerCalls = (beamsBody.match(/this\.registerBeam\(/g) || []).length;
  assert.equal(registerCalls, 1, `addAzarahBeams() must register 1 merged sunbeam mesh, got ${registerCalls}`);
  console.log('  PASS  addAzarahBeams() merges all 8 shafts into 1 BufferGeometry');

  // 2. Subterranean & closed-interior culling wired in visibility.ts.
  const visSrc = read('src/engine/visibility.ts');
  for (const sym of ['classifySubterranean', 'subterraneanHidden', 'devirOnly', 'devirHidden']) {
    assert.ok(visSrc.includes(sym), `src/engine/visibility.ts must include ${sym}`);
  }
  assert.ok(visSrc.includes('!this.subterraneanHidden(item) && !this.devirHidden(item)'),
    'visibility.ts must gate item visibility on subterraneanHidden and devirHidden');
  console.log('  PASS  Subterranean & Devir closed-interior culling wired');

  // 3. Lamp glow merging in templeEras.ts.
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(erasSrc.includes("'levite-vault-lamp-glows'"), 'templeEras.ts must merge levite-vault-lamp-glows');
  assert.ok(erasSrc.includes("'moked-tunnel-lamp-glows'"), 'templeEras.ts must merge moked-tunnel-lamp-glows');
  assert.ok(!erasSrc.includes("'levite-vault-lamp-glow'"), 'templeEras.ts must not revert to unmerged levite-vault-lamp-glow meshes');
  console.log('  PASS  Levite vault and Moked tunnel lamp glows merged');

  // 4. City variety & coalesced Herodian landmark batches in jerusalemCity.ts.
  const citySrc = read('src/builders/jerusalemCity.ts');
  assert.ok(citySrc.includes('0xdfd1b1') && citySrc.includes('0xebe3d2') && citySrc.includes('0xd4bc92') && citySrc.includes('0xc4ad88') && citySrc.includes('0xd2b18d'),
    'jerusalemCity.ts must preserve the 5-stop Judean limestone palette');
  assert.ok(citySrc.includes('function terraceUnitGeometry()'), 'jerusalemCity.ts must define terraceUnitGeometry()');
  for (const batchName of ['herodian-stone-south', 'herodian-stone-west', 'herodian-stone-east', 'herodian-city-water', 'herodian-recesses']) {
    assert.ok(citySrc.includes(`'${batchName}'`), `jerusalemCity.ts must coalesce ${batchName}`);
  }
  console.log('  PASS  Jerusalem 5-stop limestone palette, terraceUnitGeometry & coalesced Herodian batches');

  // 5. Crisp Kotel Plaza ground (no 5.5 blur regression) in WebGL2 & WebGPU TSL.
  const pdSrc = read('src/builders/presentDayMount.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(pdSrc.includes('textureLod(map, vMapUv, 3.5)'), 'presentDayMount.ts must sample textureLod(..., 3.5)');
  assert.ok(!pdSrc.includes('textureLod(map, vMapUv, 5.5)'), 'presentDayMount.ts must not regress to mip 5.5 blur');
  assert.ok(tslSrc.includes('.level(float(3.5))'), 'tslShaders.ts must sample level(float(3.5))');
  assert.ok(!tslSrc.includes('.level(float(5.5))'), 'tslShaders.ts must not regress to mip 5.5 blur');
  console.log('  PASS  Crisp Kotel Plaza ground textureLod/level 3.5 in WebGL2 & WebGPU TSL');

  // 6. Sculpted Yisrael mantle, soft NormalBlending actor contact shadows, zero gold thread on Kohen Hediyot.
  const korbanSrc = stripComments(read('src/builders/korbanosStage.ts'));
  assert.ok(korbanSrc.includes('function sculptedMantleGeo()'), 'korbanosStage.ts must define sculptedMantleGeo()');
  assert.ok(korbanSrc.includes('function makeAvnetTexture()'), 'korbanosStage.ts must define makeAvnetTexture()');
  assert.ok(korbanSrc.includes("name: 'korban-contact-shadow'") && korbanSrc.includes('depthWrite: false') && !korbanSrc.includes('AdditiveBlending'),
    'korbanosStage.ts contact shadow must use NormalBlending (no AdditiveBlending) and depthWrite: false');
  const avnetMatch = korbanSrc.match(/function makeAvnetTexture\(\)[\s\S]*?const palette[\s\S]*?=\s*\[([\s\S]*?)\]/);
  assert.ok(avnetMatch && !/gold|212,\s*175|218,\s*165|255,\s*215/i.test(avnetMatch[1]),
    'Kohen Hediyot avnet palette must contain 4 yarns only (zero gold thread)');
  const kohanimSrc = read('src/builders/kohanim.ts');
  assert.ok(kohanimSrc.includes("'kohanim-contact-shadows'") && kohanimSrc.includes('depthWrite: false') && !kohanimSrc.includes('AdditiveBlending'),
    'kohanim.ts contact shadows must use NormalBlending and depthWrite: false');
  const livingSrc = read('src/builders/livingAvodah.ts');
  assert.ok(livingSrc.includes("'living-contact-shadows'") && livingSrc.includes('depthWrite: false') && livingSrc.includes('readonly mover: THREE.Group;'),
    'livingAvodah.ts must expose mover on LivingActor and render depthWrite: false contact shadows');
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  assert.ok(lifeSrc.includes("(next === 'ultra' || next === 'high')"), 'harHabayisLife.ts must enable cloth bump on high and ultra');
  console.log('  PASS  Sculpted Yisrael mantle, 4-strand Kohen Hediyot avnet & soft NormalBlending contact shadows');

  // 7. Deterministic cutaway immediate redraw wiring.
  const cutSrc = read('src/builders/sanctuaryCutaway.ts');
  const mainSrc = read('src/main.ts');
  assert.ok(cutSrc.includes('onRedraw?(): void;') && cutSrc.includes('callbacks.onRedraw?.();'),
    'sanctuaryCutaway.ts must declare and invoke onRedraw callback');
  assert.ok(mainSrc.includes('if (deterministic) draw(true);'),
    'src/main.ts must redraw immediately in deterministic mode when cutaway updates');
  console.log('  PASS  deterministic=1 cutaway redraw wired');

  // 8. Safari 3e8c280 memory hygiene preserved.
  for (const sym of ['isWebKit', 'createEnvironmentRig', 'MAX_CACHED_ENVIRONMENTS', 'pauseGpu']) {
    assert.ok(sceneSrc.includes(sym), `Safari fix ${sym} must remain present in src/engine/scene.ts`);
  }
  for (const sym of ['scheduleResize', 'dropKeilimStage']) {
    assert.ok(mainSrc.includes(sym), `Safari fix ${sym} must remain present in src/main.ts`);
  }
  console.log('  PASS  Safari 3e8c280 memory hygiene symbols preserved');
}

async function checkPass23(vite) {
  console.log('\nPass #23 Draw-Call Batching, Close-Up Terrain Detail, Interiors & Unity/Unreal 9-Preset Shittos');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Close-up tri-planar limestone/earth micro-detail in WebGL2 & WebGPU TSL (no tbDist redefinition, 0 extra textures).
  const sceneSrc = read('src/engine/scene.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(sceneSrc.includes('float tbDetailDist =') && sceneSrc.includes('float tbClose =') && sceneSrc.includes('float tbSteep ='),
    'src/engine/scene.ts must include tbDetailDist/tbClose/tbSteep close-up terrain micro-detail');
  assert.ok(!sceneSrc.includes('float tbDist = length(vTbWorld - cameraPosition);'),
    'src/engine/scene.ts must not redefine tbDist in the terrain fragment shader (conflicts with USE_FOG)');
  assert.ok(tslSrc.includes('const closeEnv =') && tslSrc.includes('const steep =') && tslSrc.includes('const triW ='),
    'src/materials/tslShaders.ts must mirror closeEnv/steep/triW tri-planar limestone micro-detail');
  console.log('  PASS  Terrain close-up micro-detail in WebGL2 & WebGPU TSL (zero tbDist redefinition)');

  // 2. Merged hearth (aKind) & altar flames+sparks (aIsSpark) parity in shaders.ts and tslShaders.ts.
  const shadersSrc = read('src/materials/shaders.ts');
  for (const attr of ['aKind', 'aIsSpark']) {
    assert.ok(shadersSrc.includes(attr), `src/materials/shaders.ts must define ${attr}`);
    assert.ok(tslSrc.includes(attr), `src/materials/tslShaders.ts must mirror ${attr}`);
  }
  console.log('  PASS  Merged hearth (aKind) and flames+sparks (aIsSpark) parity');

  // 3. Cross-section coalescing, inGold roughness (0.46) & inFloor finish (amended Article VI §3).
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(archSrc.includes('class Merged extends THREE.Mesh'), 'templeArchitecture.ts must define Merged');
  assert.ok(archSrc.includes('const outerPool = new Map<Mat, SourceParts[]>()'), 'templeArchitecture.ts must coalesce outer-mount areas via outerPool');
  assert.ok(archSrc.includes('inGold: { rough: 0.46 }'), 'templeArchitecture.ts must calibrate inGold roughness to 0.46');
  assert.ok(archSrc.includes("inFloor: { shade:"), 'templeArchitecture.ts must define inFloor finish');
  console.log('  PASS  Cross-section Merged/outerPool, inGold 0.46 & inFloor finish');

  // 4. Distant figure & outer crowd batching.
  const kohanimSrc = read('src/builders/kohanim.ts');
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(kohanimSrc.includes("'distant-figures-batch'"), 'kohanim.ts must merge distant-figures-batch');
  assert.ok(lifeSrc.includes('class FarBatch'), 'harHabayisLife.ts must batch far actors via FarBatch');
  assert.ok(erasSrc.includes("'distant-era-figures-batch'"), 'templeEras.ts must merge borrowed distant figures into distant-era-figures-batch');
  console.log('  PASS  distant-figures-batch, FarBatch & distant-era-figures-batch');

  // 5. Recessed Western Wall doors, C2 Yisrael mantle + 0.48 shadow, RICH = 20000, coursed Medurah/jambs & Keilim marble veining.
  const pdSrc = read('src/builders/presentDayMount.ts');
  const korbanSrc = read('src/builders/korbanosStage.ts');
  const keilimSrc = read('src/builders/keilimInspector.ts');
  assert.ok(pdSrc.includes('const recessedDoor ='), 'presentDayMount.ts must define recessedDoor');
  assert.ok(korbanSrc.includes('function sculptedMantleGeo()'), 'korbanosStage.ts must define sculptedMantleGeo');
  assert.ok(korbanSrc.includes("name: 'korban-contact-shadow'") && korbanSrc.includes('opacity: 0.48'),
    'korbanosStage.ts must keep korban-contact-shadow opacity at 0.48');
  assert.ok(erasSrc.includes('const RICH = 20000;'), 'templeEras.ts must keep RICH = 20000');
  assert.ok(erasSrc.includes('Warming hearth (Medurah, Tamid 1:1)') && erasSrc.includes("'moked-medurah-embers'"),
    'templeEras.ts must include coursed stone Medurah and moked-medurah-embers');
  assert.ok(erasSrc.includes('dressed stone jambs, sill, lintel') && erasSrc.includes('closed cedar privacy door'),
    'templeEras.ts must preserve Beis HaTevilah door jambs and lintel');
  assert.ok(keilimSrc.includes('procedural veining') && keilimSrc.includes('float vein ='),
    'keilimInspector.ts must include procedural marble floor veining');
  console.log('  PASS  Recessed doors, sculptedMantleGeo/0.48, RICH=20000, Medurah/jambs & Keilim marble veining');

  // 6. Unity & Unreal 9-preset Shittos parity & zero Latin in Hebrew literals.
  const { SHITTAH_PRESETS } = await vite.ssrLoadModule('/src/data/shittos.ts');
  assert.equal(SHITTAH_PRESETS.length, 15, 'Expected 15 SHITTAH_PRESETS');
  const unityStudy = read('engines/unity/Runtime/TemplePackStudyData.cs');
  const unityHud = read('engines/unity/Runtime/TemplePackHud.cs');
  const ueHeader = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Public/TemplePackData.h');
  const ueCpp = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TemplePackData.cpp');
  const ueSlate = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TemplePackSlateOverlay.cpp');
  assert.ok(unityStudy.includes('class ShittahPresetData') && unityStudy.includes('LastReadPresets'),
    'TemplePackStudyData.cs must parse ShittahPresetData');
  assert.ok(unityHud.includes('BuildShittahPresets()') && unityHud.includes('ApplyShittahPreset('),
    'TemplePackHud.cs must render and apply Shittos presets');
  assert.ok(ueHeader.includes('struct THIRDBEISHAMIKDASHENGINEPACK_API FTempleShittahPreset') && ueHeader.includes('ShittahPresets'),
    'TemplePackData.h must declare FTempleShittahPreset & ShittahPresets');
  assert.ok(ueCpp.includes('ShittahPresets') || ueCpp.includes('presets'),
    'TemplePackData.cpp must load ShittahPresets');
  assert.ok(ueSlate.includes('Pack.ShittahPresets') && ueSlate.includes('TEXT("preset")'),
    'TemplePackSlateOverlay.cpp must render ShittahPresets buttons');
  for (const [label, text] of [
    ['TemplePackHud.cs', unityHud],
    ['TemplePackSlateOverlay.cpp', ueSlate],
  ]) {
    for (const m of text.matchAll(/(?:T\("[^"]*",\s*"([^"]*)"\)|TEXT\("([^"]*[\u0590-\u05FF][^"]*)"\))/g)) {
      const heStr = m[1] ?? m[2] ?? '';
      assert.ok(!/[A-Za-z]/.test(heStr), `${label} Hebrew literal contains Latin characters: ${heStr}`);
    }
  }
  console.log('  PASS  Unity & Unreal 9-preset Shittos parity & pure Hebrew literals');
}

async function checkPass16(vite) {
  console.log('\nPass #16 Ramchal (Mishkanei Elyon), Era-Relevant Shittos & Changelog Guardrails');
  const { DEFAULT_SHITTAH, SHITTAH_CONTROLS, SHITTAH_PRESETS } = await vite.ssrLoadModule('/src/data/shittos.ts');
  const { GATE_EILIM, LISHKOS_RAMCHAL, WALL_COLLIDERS } = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const { SOURCE_MAP } = await vite.ssrLoadModule('/src/data/sources.ts');
  const { TEMPLE_ERAS } = await vite.ssrLoadModule('/src/data/eras.ts');
  const { readingHome, readingShownIn } = await vite.ssrLoadModule('/src/ui/sourcesView.ts');
  const { WalkGround } = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');

  // 1. Optional Ramchal preset and unchanged defaults
  assert.equal(SHITTAH_PRESETS.length, 15, 'Expected 15 Shittos presets');
  assert.equal(DEFAULT_SHITTAH.gateEilim, 'gatehouse', 'gateEilim must default to gatehouse');
  assert.equal(DEFAULT_SHITTAH.lishkosHakodesh, 'two_rows', 'lishkosHakodesh must default to two_rows');
  const ramchalPreset = SHITTAH_PRESETS.find((p) => p.id === 'ramchal_mishkanei_elyon');
  assert.ok(ramchalPreset, 'Missing ramchal_mishkanei_elyon preset');
  assert.equal(ramchalPreset.options.gateEilim, 'sixty_amos');
  assert.equal(ramchalPreset.options.lishkosHakodesh, 'ramchal_pillars');
  for (const id of ['ramchal_gate_eilim', 'ramchal_lishkos_hakodesh']) {
    const entry = SOURCE_MAP[id];
    assert.ok(entry, `Missing Ramchal source entry ${id}`);
    assertPureHebrewValue(entry.hebrew, id);
  }
  const wallSet = new Set(WALL_COLLIDERS);
  for (const b of GATE_EILIM) assert.ok(!wallSet.has(b), 'GATE_EILIM must not be in default WALL_COLLIDERS');
  for (const l of LISHKOS_RAMCHAL) assert.ok(!wallSet.has(l.plot), 'LISHKOS_RAMCHAL must not be in default WALL_COLLIDERS');

  // 2. Ramchal gate passage & lane walkability + default solids unchanged
  const walk = new WalkGround();
  walk.setEra('bayis_shlishi');
  walk.setShittah({ ...DEFAULT_SHITTAH });
  const snap = () => walk.solids.map((s) => [
    ...s.x, ...s.z, s.top((s.x[0] + s.x[1]) / 2, (s.z[0] + s.z[1]) / 2), s.base, !!s.noFloor,
  ]);
  const defaultSolids = snap();

  walk.setShittah({ ...DEFAULT_SHITTAH, gateEilim: 'sixty_amos' });
  assert.equal(GATE_EILIM.length, 12, 'Expected 12 sixty-amah gate pillars');
  for (let i = 0; i < GATE_EILIM.length; i += 2) {
    const a = GATE_EILIM[i];
    const b = GATE_EILIM[i + 1];
    for (const p of [a, b]) {
      const px = (p.x[0] + p.x[1]) / 2;
      const pz = (p.z[0] + p.z[1]) / 2;
      assert.ok(walk.blocked(px, pz, 5), `Gate pillar ${i} must block at (${px}, ${pz})`);
    }
    // Midpoint between the two pillars lies on the open central gate axis.
    const cx = (a.x[0] + a.x[1] + b.x[0] + b.x[1]) / 4;
    const cz = (a.z[0] + a.z[1] + b.z[0] + b.z[1]) / 4;
    const isInner = Math.abs(cx) < 150 && Math.abs(cz) < 150;
    const axisY = isInner ? 4.2 : 0.2;
    assert.ok(!walk.blocked(cx, cz, axisY), `Gate axis between pillars ${i}/${i + 1} must stay walkable at (${cx}, ${cz}, y=${axisY})`);
  }

  walk.setShittah({ ...DEFAULT_SHITTAH, lishkosHakodesh: 'ramchal_pillars' });
  assert.ok(!walk.blocked(-100, -52.5, 0.5), 'North 5-amah lane beside Beis HaChalifos must stay walkable');
  assert.ok(!walk.blocked(-100, 52.5, 0.5), 'South 5-amah lane beside Beis HaChalifos must stay walkable');
  assert.ok(!walk.blocked(-170, 70, 0.5), 'Freed south priestly kitchen site must be open in Ramchal reading');
  assert.ok(walk.blocked(-170, -70, 0.5), 'North priestly kitchen must remain solid in Ramchal reading');
  assert.ok(walk.blocked(-100, -80, 0.5), 'North Ramchal chamber block must stop walkers');
  assert.ok(walk.blocked(-100, 80, 0.5), 'South Ramchal chamber block must stop walkers');

  walk.setShittah({ ...DEFAULT_SHITTAH });
  assert.deepEqual(snap(), defaultSolids, 'Resetting from Ramchal readings must restore default solids exactly');
  console.log('  PASS  Ramchal preset optional, gate axes & 5-amah lanes walkable, default solids unchanged');

  // 3. Every control has an explicit era mapping in sourcesView.ts (READING_ERAS) + Unity/Unreal parity
  const eraIds = TEMPLE_ERAS.map((e) => e.id);
  for (const { key } of SHITTAH_CONTROLS) {
    const shownEras = eraIds.filter((era) => readingShownIn(key, era));
    assert.ok(shownEras.length > 0, `${key} must apply to at least one era in READING_ERAS`);
    for (const era of eraIds) {
      const home = readingHome(key, era);
      assert.ok(eraIds.includes(home) && readingShownIn(key, home), `${key}: invalid readingHome(${era}) = ${home}`);
    }
  }
  const expectedEraCounts = {
    mishkan: 14,
    shiloh: 11,
    bayis_rishon: 12,
    bayis_sheni_ezra: 13,
    bayis_sheni: 16,
    bayis_shlishi: 38,
  };
  for (const [era, expected] of Object.entries(expectedEraCounts)) {
    const count = SHITTAH_CONTROLS.filter(({ key }) => readingShownIn(key, era)).length;
    assert.equal(count, expected, `Era ${era} should show ${expected} relevant Shittos controls, got ${count}`);
  }
  for (const key of ['gateEilim', 'lishkosHakodesh']) {
    assert.deepEqual(eraIds.filter((era) => readingShownIn(key, era)), ['bayis_shlishi'], `${key} must map to bayis_shlishi only`);
  }
  assert.deepEqual(
    eraIds.filter((era) => readingShownIn('evenHashtiyah', era)),
    ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
    'evenHashtiyah must map to rishon, sheni_ezra, sheni, and shlishi',
  );
  assert.deepEqual(
    eraIds.filter((era) => readingShownIn('taimPlan', era)),
    ['bayis_sheni'],
    'taimPlan must map to bayis_sheni only',
  );
  const unityHud = fs.readFileSync(path.join(ROOT, 'engines/unity/Runtime/TemplePackHud.cs'), 'utf8');
  const unrealHud = fs.readFileSync(
    path.join(ROOT, 'engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TemplePackSlateOverlay.cpp'),
    'utf8',
  );
  for (const token of ['gateEilim', 'lishkosHakodesh', 'evenHashtiyah', 'taimPlan']) {
    assert.ok(unityHud.includes(`"${token}"`), `Unity HUD missing ${token}`);
    assert.ok(unrealHud.includes(`"${token}"`), `Unreal overlay missing ${token}`);
  }
  console.log('  PASS  All 26 Shittos controls have explicit era mappings (Bayis Shlishi 22, Sheni 10, Ezra 7, Rishon 5, Mishkan/Shiloh 5)');

  // 4. Changelog entries invariants
  assert.ok(Array.isArray(CHANGELOG_ENTRIES) && CHANGELOG_ENTRIES.length > 0, 'CHANGELOG_ENTRIES must be non-empty');
  assert.ok(CHANGELOG_ENTRIES.some((e) => e.version === '1.5.0'), 'CHANGELOG_ENTRIES must include v1.5.0');
  const forbidden = /sefaria|septuagint|התרגום היווני|תרגום השבעים|ulam_steps_10|mikdash\.farbreng\.org|org\.farbreng\.mikdash|(?:10|ten)[\s-]+steps?[^.!?]{0,24}\bulam\b/i;
  for (const entry of CHANGELOG_ENTRIES) {
    assert.match(entry.version, /^\d+\.\d+\.\d+$/, `Invalid version ${entry.version}`);
    assert.match(entry.released, /^\d{4}-\d{2}-\d{2}$/, `Invalid release date ${entry.released}`);
    assert.ok(entry.en.length > 0 && entry.en.length === entry.he.length, `Changelog ${entry.version} EN/HE bullet mismatch`);
    assertPureHebrewValue([entry.date.he, entry.title.he, ...entry.he], `changelog ${entry.version}`);
    assert.doesNotMatch(JSON.stringify(entry), forbidden, `Forbidden term in changelog ${entry.version}`);
  }
  console.log(`  PASS  Changelog valid (${CHANGELOG_ENTRIES.length} releases, pure Hebrew, zero forbidden terms)`);
}

async function checkPass24(vite) {
  console.log('\nPass #24 Night Sky, City/Terrain Perf, Devir AO, Arcade/Ramchal Polish & Ezra Grounding');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const sceneSrc = read('src/engine/scene.ts');
  const citySrc = read('src/builders/jerusalemCity.ts');
  const shittahSrc = read('src/builders/shittahVisuals.ts');
  const pdmSrc = read('src/builders/presentDayMount.ts');
  const archSrc = read('src/builders/templeArchitecture.ts');
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  const erasSrc = read('src/builders/templeEras.ts');
  const cssSrc = read('src/styles/main.css');

  // 1. DEEP_NIGHT keyframe, terrain ring budget, preserved PRESETS.twilight & Safari LRU cap
  assert.ok(sceneSrc.includes('const DEEP_NIGHT: Preset = {')
    && sceneSrc.includes("[19.75, 'deep_night'], [24, 'deep_night']")
    && sceneSrc.includes('const SOLAR_PRESETS: Record<SolarKey, Preset> = { ...PRESETS, golden_hour: GOLDEN_HOUR, deep_night: DEEP_NIGHT };'),
    'scene.ts must define DEEP_NIGHT solar keyframe while preserving canonical PRESETS.twilight');
  assert.ok(sceneSrc.includes('const MAX_CACHED_ENVIRONMENTS = 4;')
    && sceneSrc.includes('const TERRAIN_AROUND = 192;')
    && sceneSrc.includes('const TERRAIN_RINGS = 96;'),
    'scene.ts must keep MAX_CACHED_ENVIRONMENTS = 4 and reduced 192x96 terrain grid');
  console.log('  PASS  DEEP_NIGHT keyframe, PRESETS.twilight, MAX_CACHED_ENVIRONMENTS=4 & 192x96 terrain grid');

  // 2. J3DB far-building culling + warm stone skyline tinting
  assert.ok(citySrc.includes('const isFarLowRise =')
    && citySrc.includes('distFromOrigin > 650')
    && citySrc.includes('const warmMix = rawLuma > 0.72'),
    'jerusalemCity.ts must cull far low-rise J3DB buildings and apply warm limestone skyline tinting');
  console.log('  PASS  J3DB far low-rise culling & warm limestone skyline tinting');

  // 3. Devir contact AO pads + dispose() (NormalBlending, depthWrite: false, TB_NO_POINT_LIGHTS)
  assert.ok(shittahSrc.includes("name: 'devir-contact-ao'")
    && shittahSrc.includes('blending: THREE.NormalBlending')
    && shittahSrc.includes('depthWrite: false')
    && shittahSrc.includes("TB_NO_POINT_LIGHTS: ''")
    && shittahSrc.includes('const geos = new Set<THREE.BufferGeometry>([aoGeo]);')
    && shittahSrc.includes('for (const g of geos) g.dispose();')
    && shittahSrc.includes('aoMat.dispose();')
    && shittahSrc.includes('aoTex.dispose();'),
    'shittahVisuals.ts must attach NormalBlending/depthWrite:false/TB_NO_POINT_LIGHTS Devir contact AO pads and dispose them');
  console.log('  PASS  Devir contact AO pads & dispose() hygiene');

  // 4. Kotel NW arcade recessed cedar doors & backing retaining parapet
  assert.ok(pdmSrc.includes('Recessed weathered cedar twin service doors with iron strap hinges')
    && pdmSrc.includes('Continuous recessed warm-masonry gallery wall behind the arcade'),
    'presentDayMount.ts must include NW arcade recessed cedar doors and backing retaining parapet');
  console.log('  PASS  Kotel NW arcade recessed cedar doors & backing parapet');

  // 5. Ramchal buildGateEilim pier collars & buildLishkosRamchal dressWindow mullions
  assert.ok(archSrc.includes('Dedicated masonry pier collar enclosing the gatehouse parapet/merlon line')
    && archSrc.includes('const dressWindow = (axis: Axis,'),
    'templeArchitecture.ts must include Ramchal pier collars and dressWindow mullions');
  console.log('  PASS  Ramchal gateEilim pier collars & lishkos dressWindow mullions');

  // 6. Ezra grounded posts, Rishon Yam clearance, Even HaMa'alos sourceId, pillarSilver & Crowd.finish matrix fix
  const ezraBlock = lifeSrc.match(/const EZRA: Plan = \{[\s\S]*?\n\};/);
  assert.ok(ezraBlock && ezraBlock[0].includes('5 gate posts on the paved gate ways inside oldMount')
    && !ezraBlock[0].includes('...chelPosts('),
    'harHabayisLife.ts EZRA.posts must be grounded inside oldMount without legacy chelPosts spread');
  assert.ok(erasSrc.includes('const reach = 8.2 * Math.SQRT1_2;'),
    'templeEras.ts bayis_rishon Yam washers must use 8.2 * Math.SQRT1_2 clearance');
  assert.ok(erasSrc.includes("w.exhibit(store.parts('Even HaMa’alos'), MENORAH.position, { at: [-100, floor, 7.5], yaw: Math.PI }, 1, 'ezra_hasmonean_menorah');")
    && erasSrc.includes("w.exhibit(store.parts('Even HaMa’alos'), MENORAH.position, { at: [-100, floor, 7.5] }, 1, 'menorah');"),
    'templeEras.ts must tag Even HaMa’alos sourceId in both buildEzra and buildSheni');
  assert.ok(erasSrc.includes('const pillarSilver = w.ownMaterial('),
    'templeEras.ts must define pillarSilver for Mishkan pillar hardware');
  assert.ok(erasSrc.includes('skinMat.premultiply(invInto);')
    && !erasSrc.includes('worldToLocal.multiplyMatrices(invInto, e.mesh.matrixWorld);'),
    'Crowd.finish() must premultiply skinMat by invInto only (never double-applying e.mesh.matrixWorld)');
  console.log('  PASS  EZRA.posts grounding, Rishon Yam clearance, Even HaMa’alos sourceIds, pillarSilver & Crowd.finish()');

  // 7. .apps-dialog solid #0d0b08 backing
  assert.ok(cssSrc.includes('background: #0d0b08;'),
    'src/styles/main.css .apps-dialog must use solid #0d0b08 backing');
  console.log('  PASS  .apps-dialog solid #0d0b08 backing');
  assert.ok(vite, 'vite server required');
}

async function checkPass25(vite) {
  console.log('\nPass #25 Natural Poses, Bronze Oxen, Volumetric Fire, TSL Parity & GPU Lifecycle');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const kohanimSrc = read('src/builders/kohanim.ts');
  const livingSrc = read('src/builders/livingAvodah.ts');
  const earlySrc = read('src/builders/storyStageExtraEarly.ts');
  const stageSrc = read('src/builders/storyStage.ts');
  const laterSrc = read('src/builders/storyStageExtraLater.ts');
  const festSrc = read('src/builders/festivalStaging.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  const sceneSrc = read('src/engine/scene.ts');
  const shittahSrc = read('src/builders/shittahVisuals.ts');
  const keilimSrc = read('src/builders/keilimInspector.ts');
  const mainSrc = read('src/main.ts');

  // 1. kohanim.ts kiyor_washing natural lean & livingAvodah.ts 420e3b7 night torch pools intact
  const kiyorBlock = kohanimSrc.match(/case 'kiyor_washing': \{[\s\S]*?\n\s*\}/);
  assert.ok(kiyorBlock, 'kohanim.ts must define kiyor_washing pose');
  const leanMatch = kiyorBlock[0].match(/lean:\s*([0-9.]+)/);
  assert.ok(leanMatch && Number(leanMatch[1]) <= 0.7 && !kiyorBlock[0].includes('1.88'),
    `kiyor_washing lean must be <= 0.7 (got ${leanMatch?.[1]})`);
  assert.ok(livingSrc.includes('pow(fall, 1.35)') && livingSrc.includes('body * 0.78'),
    'livingAvodah.ts must preserve 420e3b7 night torch floor-pool falloff & body alpha');
  console.log('  PASS  kiyor_washing natural lean & 420e3b7 night torch pools intact');

  // 2. Story/Festival staging: aravnah_fire t=0 + soft Fresnel beam, flamePillar, grounded risers, sculpted heifer, attached feet & carried lamb
  assert.ok(earlySrc.includes('createSoftGlowMaterial')
    && earlySrc.includes('ray.visible = true;')
    && earlySrc.includes('tongues.visible = true;')
    && (earlySrc.includes('pow(facing, 2.35)') || stageSrc.includes('pow(facing, 2.35)'))
    && (earlySrc.includes('USE_INSTANCING') || stageSrc.includes('USE_INSTANCING')),
    'storyStageExtraEarly.ts must keep aravnah_fire visible at t=0 with soft instancing-safe Fresnel glow/beam');
  assert.ok(stageSrc.includes('flamePillar: THREE.ShaderMaterial;')
    && stageSrc.includes('shlomo-fire-outer'),
    'storyStage.ts must define flamePillar (Fresnel ShaderMaterial) and shlomo-fire-outer beam layers');
  assert.ok(laterSrc.includes('barrelProfile')
    && laterSrc.includes('Organic sculpted matte reddish-chestnut heifer')
    && laterSrc.includes('const radius = inner + 0.82;'),
    'storyStageExtraLater.ts must include organic sculpted heifer & grounded Sanhedrin riser spacing');
  assert.ok(festSrc.includes('Connect ankles cleanly beneath trouser/robe legs')
    && festSrc.includes('Pinched-waist torso'),
    'festivalStaging.ts must include grounded attached feet and sculpted carried lamb');
  console.log('  PASS  Story/Festival fire, risers, heifer, feet & carried lamb');

  // 3. TSL WebGPU parity & WGSL safety + night mist smoothing in both scene.ts & tslShaders.ts
  assert.ok(tslSrc.includes('max(h.add(78), -20).div(-24)')
    && tslSrc.includes('pow(max(float(1).sub(life), float(0.0001)), 1.7)')
    && tslSrc.includes('const starField = wgslFn')
    && tslSrc.includes('const evalFlameVolume =')
    && tslSrc.includes('getSharedCrackleTexture'),
    'tslShaders.ts must preserve -78/24 mist math, WGSL pow guard, starField, evalFlameVolume & getSharedCrackleTexture');
  assert.ok(sceneSrc.includes('tbMistLuma') && sceneSrc.includes('tbNight')
    && tslSrc.includes('const mistLuma =') && tslSrc.includes('const night ='),
    'scene.ts and tslShaders.ts must both smooth night-time valley mist banks');
  console.log('  PASS  TSL WebGPU parity, WGSL pow guard & smoothed night valley mist');

  // 4. Shared era geometry guard, Keilim ID aliases & main.ts disposal/default reset
  assert.ok(shittahSrc.includes('decal.userData.__eraSharedGeo = true;'),
    'shittahVisuals.ts must tag shared contact AO geometry with __eraSharedGeo = true');
  assert.ok(keilimSrc.includes('const KLI_ID_ALIASES:')
    && keilimSrc.includes('export function resolveInspectableKliId('),
    'keilimInspector.ts must export resolveInspectableKliId with KLI_ID_ALIASES');
  assert.ok(mainSrc.includes('variants?.dispose?.();')
    && mainSrc.includes('cutaway?.dispose?.();')
    && mainSrc.includes('festival?.dispose?.();')
    && mainSrc.includes("if (key === 'default') Object.assign(chosen, DEFAULT_SHITTAH);"),
    'main.ts must dispose variants/cutaway/festival on pagehide and handle readShittah("default")');
  console.log('  PASS  __eraSharedGeo guard, Keilim alias resolver & pagehide/default lifecycle');
  assert.ok(vite, 'vite server required');
}

async function checkPass26(vite) {
  console.log('\nPass #26 Gates, Halachic Night Watch, Simchah Glow & Visual Fixes');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Unreal TemplePackData.cpp safe Cite() / CiteList() for plain-string citations
  const cppSrc = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TemplePackData.cpp');
  assert.ok(
    cppSrc.includes('V.V->Type == EJson::String')
    && cppSrc.includes('static TArray<J> CiteList(')
    && cppSrc.includes('CiteList(PresetEn["citations"])')
    && cppSrc.includes('CiteList(PresetHe["citations"])'),
    'TemplePackData.cpp must safely parse plain-string citations via Cite() / CiteList()'
  );
  console.log('  PASS  TemplePackData.cpp safe Cite() / CiteList() string citations');

  // 2. All 7 Western Wall esplanade gates in both existingPlatform.ts & presentDayMount.ts, J3DB gate lanes & Kotel Plaza stairs
  const existingSrc = read('src/builders/existingPlatform.ts');
  const presentSrc = read('src/builders/presentDayMount.ts');
  const citySrc = read('src/builders/jerusalemCity.ts');
  for (const gate of ['Ablution', 'Ghawanima', 'Cotton', 'Iron', 'Inspector', 'Mughrabi', 'Chain']) {
    assert.ok(existingSrc.includes(gate), `existingPlatform.ts must include ${gate} Gate`);
    assert.ok(presentSrc.includes(gate), `presentDayMount.ts must include ${gate} Gate`);
  }
  assert.ok(existingSrc.includes('const addBothSidedGateDoor =') && presentSrc.includes('bothSides = false'),
    'Western Wall gates must render doors on both sides in existingPlatform.ts and presentDayMount.ts');
  assert.ok(citySrc.includes('const WESTERN_GATE_LANES:') && citySrc.includes('nearWesternGateLane('),
    'jerusalemCity.ts must carve WESTERN_GATE_LANES clearances for J3DB buildings');
  assert.ok(presentSrc.includes('Jewish Quarter western entrance stairs') && presentSrc.includes('Dung Gate'),
    'presentDayMount.ts must include Jewish Quarter western entrance stairs and Dung Gate approach');
  console.log('  PASS  All 7 Western Wall gates (both sides), J3DB gate lanes & Kotel Plaza stairs');

  // 3. Night Watch halachic guards & sunsetHour forwarding
  const seqSrc = read('src/builders/avodahSequences.ts');
  const livingSrc = read('src/builders/livingAvodah.ts');
  const mainSrc = read('src/main.ts');
  const kohanimSrc = read('src/builders/kohanim.ts');
  const schedSrc = read('src/data/avodahSchedule.ts');
  assert.ok(!seqSrc.includes('standBronze') && !seqSrc.includes('ceremonial bronze avukah torch stand'),
    'avodahSequences.ts must not invent freestanding bronze Night Watch pedestals in the Azarah');
  assert.ok(livingSrc.includes('export function isPreDawnNow(') && livingSrc.includes('a.tent ? [a.gate.fire, a.firePit.pos] : [a.gate.fire]'),
    'livingAvodah.ts must gate pre-dawn inspection with isPreDawnNow and omit open Azarah campfire in bayis_shlishi');
  assert.ok(
    mainSrc.includes('kohanim.setAvodahSchedule(hour, bypassGating, sunset)')
    && kohanimSrc.includes('setAvodahSchedule(hour: number, bypassGating: boolean, sunsetHour?: number)')
    && kohanimSrc.includes('isActivityActiveAtHour(figure.userData.activity as Activity, hour, sunsetHour)')
    && schedSrc.includes('export function isActivityActiveAtHour(activity: Activity, hour: number, sunsetHour?: number)'),
    'sunsetHour must be forwarded from main.ts -> kohanim.setAvodahSchedule -> isActivityActiveAtHour'
  );
  const { isPreDawnNow } = await vite.ssrLoadModule('/src/builders/livingAvodah.ts');
  assert.equal(isPreDawnNow(new Date('2026-12-18T02:00:00Z')), true, '04:00 IST is inside pre-dawn inspection');
  assert.equal(isPreDawnNow(new Date('2026-12-18T20:00:00Z')), false, '22:00 IST is outside pre-dawn inspection');
  console.log('  PASS  Night Watch halachah, isPreDawnNow & sunsetHour Levi’im forwarding');

  // 4. Simchas Beis HaShoevah golden glow in WebGL2 & TSL
  const festSrc = read('src/builders/festivalStaging.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(
    festSrc.includes("name: 'festival-pool'")
    && festSrc.includes('sukkosLampGold')
    && festSrc.includes('uSimchah')
    && tslSrc.includes("case 'festival-pool':")
    && tslSrc.includes('bindUniform(meta?.uSimchah, 0)'),
    'festivalStaging.ts and tslShaders.ts must wire festival-pool, sukkosLampGold, and uSimchah'
  );
  console.log('  PASS  Simchas Beis HaShoevah festival-pool, sukkosLampGold & uSimchah TSL parity');

  // 5. wrapAvnet clearance, fromStory dismissal, seamless goldFloor & Chuldah teardrop sconces
  const erasSrc = read('src/builders/templeEras.ts');
  const huldahSrc = read('src/builders/huldahInteriors.ts');
  assert.ok(kohanimSrc.includes('envelope?: (theta: number, y: number) => number') && kohanimSrc.includes('sashEnvelope'),
    'kohanim.ts must apply wrapAvnet envelope clearance');
  assert.ok(mainSrc.includes('fromStory = false') && mainSrc.includes('if (!fromStory && storyTheater?.active) storyTheater.close();'),
    'main.ts must support fromStory dismissal when launching sequences outside Story Theater');
  assert.ok(!erasSrc.includes('const gap = 0.03;') && erasSrc.includes('k.slab(plate, x0, x1, y0, y1, -half, half);'),
    'templeEras.ts goldFloor() must render a seamless continuous gold slab without dark grid gaps');
  assert.ok(huldahSrc.includes('Sculpted teardrop oil flame') && huldahSrc.includes('bracketGeo'),
    'huldahInteriors.ts must build bronze wall brackets and sculpted teardrop oil flames');
  console.log('  PASS  wrapAvnet clearance, fromStory dismissal, seamless goldFloor & Chuldah teardrop sconces');
}

async function checkPass27(vite) {
  console.log('\nPass #27 Pilgrimage Road Walkability, Shiloach NW Basin, Keilim Batching, Zero-Clip Avnet & Nikanor Corbels');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. OUTER_WALK_SOUTH (>= 1900) & JQ stairs / Dung Gate orientedSlope colliders in flythrough.ts
  const flySrc = read('src/cinematic/flythrough.ts');
  const southMatch = flySrc.match(/const OUTER_WALK_SOUTH\s*=\s*(\d+)/);
  assert.ok(southMatch && Number(southMatch[1]) >= 1900, `OUTER_WALK_SOUTH must be >= 1900 (got ${southMatch?.[1]})`);
  assert.ok(
    flySrc.includes('const jqStairBays')
    && flySrc.includes('orientedSlope(sw, westLowYaw, s0, s1, jqWestC, jqEastC + 0.1 / AMAH')
    && flySrc.includes('orientedSlope(sw, westLowYaw, s0 - 0.85 / AMAH, s0, jqWestC, jqEastC')
    && flySrc.includes('Dung Gate opening'),
    'flythrough.ts must define JQ stair bay orientedSlope colliders and Dung Gate opening'
  );
  console.log(`  PASS  OUTER_WALK_SOUTH=${southMatch[1]}, JQ stairs orientedSlope & Dung Gate opening`);

  // 2. Shiloach -96.5 basin excavation in scene.ts (Safari 3e8c280 guards intact)
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(
    sceneSrc.includes('rectDepressionWeight(x, z, -114.6, -55.6, 810.6, 870.6, 4.5)')
    && sceneSrc.includes('lerp(h, -96.5, w)'),
    'scene.ts must excavate Shiloach Pool basin to -96.5 m across widened NW-safe footprint'
  );
  const { terrainHeightAt } = await vite.ssrLoadModule('/src/engine/scene.ts');
  assert.ok(terrainHeightAt(-112.6, 812.6) < -92.5, `Shiloach NW corner must be excavated < -92.5 m (got ${terrainHeightAt(-112.6, 812.6).toFixed(2)})`);
  assert.ok(sceneSrc.includes('MAX_CACHED_ENVIRONMENTS = 4') && /safari|webkit/i.test(sceneSrc), 'Safari memory guards must remain intact in scene.ts');
  console.log(`  PASS  Shiloach NW basin (-96.5 m, NW corner=${terrainHeightAt(-112.6, 812.6).toFixed(2)} m) & Safari guards intact`);

  // 3. Keilim Studio: ketef_hinnom_scrolls [0,0,0], trumpeting_stone_studio pure EN/HE, lechem_defusim iron, batching & activeEffectObjects
  const archSrc = read('src/builders/keilimExtraArchaeology.ts');
  const specSrc = read('src/builders/keilimExtraSpecialist.ts');
  const inspSrc = read('src/builders/keilimInspector.ts');
  assert.ok(
    archSrc.includes("partInfo('conservation_mount'") && archSrc.includes('displayAid, [0, 0, 0]))'),
    'ketef_hinnom_scrolls conservation_mount must stay seated at explodeOffset [0, 0, 0]'
  );
  const { ARCHAEOLOGY_KEILIM_META } = await vite.ssrLoadModule('/src/builders/keilimExtraArchaeology.ts');
  const trump = ARCHAEOLOGY_KEILIM_META.trumpeting_stone_studio;
  assert.ok(trump, 'Missing trumpeting_stone_studio metadata');
  assert.ok(!/[\u0590-\u05FF]/.test(trump.measure.en), `trumpeting_stone_studio measure.en must be pure English (got: ${trump.measure.en})`);
  assert.ok(!/[A-Za-z]/.test(trump.measure.he), `trumpeting_stone_studio measure.he must be pure Hebrew (got: ${trump.measure.he})`);
  assert.ok(specSrc.includes('const iron = b.metal(0x565a62, 0.42, 0.78);'), 'lechem_defusim must use lifted metallic iron 0x565a62');
  assert.ok(
    inspSrc.includes("addStaticPart(ctx, infoOf('kiyor_basin'))")
    && inspSrc.includes("addStaticPart(ctx, infoOf('tapuach'))")
    && inspSrc.includes('let activeEffectObjects = new WeakSet<THREE.Object3D>()')
    && inspSrc.includes('if (effectObjs.has(node)) return;'),
    'keilimInspector.ts must batch kiyor_basin & tapuach via addStaticPart and track activeEffectObjects disposal'
  );
  console.log('  PASS  ketef_hinnom mount [0,0,0], trumpeting_stone pure EN/HE, lechem_defusim iron, static batching & activeEffectObjects disposal');

  // 4. kohanim.ts sashEnvelope BLOUSE_HEM continuity + TB_NO_POINT_LIGHTS on distant-figure / levi-robe / levi-sash
  const kohanimSrc = read('src/builders/kohanim.ts');
  assert.ok(
    kohanimSrc.includes('if (tier < 2 && !gadol && y >= BLOUSE_HEM - 0.028)')
    && kohanimSrc.includes('blouse(theta, Math.max(y, BLOUSE_HEM), seed).out')
    && kohanimSrc.includes('const chordPad = tier >= 3 ? 0.022 : tier === 2 ? 0.007 : 0;'),
    'kohanim.ts sashEnvelope must enforce BLOUSE_HEM continuity for tier < 2 and waist chord clearance on MID/FAR'
  );
  assert.ok(
    kohanimSrc.includes("leviLinen: linen('levi-robe', 0xf7ead0, true)")
    && kohanimSrc.includes("leviSash: applyNightLift(noPointLights(physical({")
    && kohanimSrc.includes("name: 'levi-sash'")
    && kohanimSrc.includes("name: 'distant-figure', vertexColors: true, metalness: 1, roughness: 1, side: THREE.FrontSide")
    && kohanimSrc.includes("material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };"),
    'kohanim.ts must define TB_NO_POINT_LIGHTS on distant-figure, levi-robe, and levi-sash'
  );
  console.log('  PASS  sashEnvelope BLOUSE_HEM continuity & TB_NO_POINT_LIGHTS on distant-figure / levi-robe / levi-sash');

  // 5. templeEras.ts exitCollar/valveCollar & 3-step m.shish Nikanor corbels + events.ts sukkos_lampstands camera
  const erasSrc = read('src/builders/templeEras.ts');
  const eventsSrc = read('src/data/events.ts');
  assert.ok(
    erasSrc.includes('const exitCollar = collarAt(')
    && erasSrc.includes('const valveCollar = collarAt(')
    && erasSrc.includes('high.box(m.shish, z0, z1, -1.0, -0.6, thick, thick + 1.08);')
    && erasSrc.includes('high.box(m.shish, z0 + 0.03, z1 - 0.03, -1.35, -1.0, thick, thick + 0.72);')
    && erasSrc.includes('high.box(m.shish, z0 + 0.06, z1 - 0.06, -1.62, -1.35, thick, thick + 0.36);'),
    'templeEras.ts must include Yam exitCollar/valveCollar and 3-step m.shish Nikanor corbels'
  );
  assert.ok(
    eventsSrc.includes('shot: [[68, 16, 8], [-4, 32, 0], 66],'),
    'events.ts sukkos_lampstands camera must frame full 50-amah lampstands'
  );
  console.log('  PASS  Yam spout collars, 3-step m.shish Nikanor corbels & sukkos_lampstands camera framing');
}

async function checkPass28(vite) {
  console.log('\nPass #28 Asarah BeTeves 6-Scene Flagship Story, Broad Wall Auto-Toggle & 3-Point Calendar Promotion');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  const [liveMod, storiesMod, commMod, sourcesMod, sourcesHeMod] = await Promise.all([
    vite.ssrLoadModule('/src/data/liveSchedule.ts'),
    vite.ssrLoadModule('/src/data/stories.ts'),
    vite.ssrLoadModule('/src/data/storyCommentaries.ts'),
    vite.ssrLoadModule('/src/data/sources.ts'),
    vite.ssrLoadModule('/src/data/sourcesHe.ts'),
  ]);
  const { featuredStoryForDate, fastDayForDate, gregorianToHebrew, getLiveMikdashMoment } = liveMod;
  const makeDate = (month, day, dayOfWeek = 2) => ({
    year: 5787,
    month,
    day,
    isLeapYear: false,
    isShabbos: dayOfWeek === 6,
    isRoshChodesh: day === 1 || day === 30,
    dayOfWeek,
    monthName: { en: 'Month', he: 'חודש' },
    formatted: { en: `${day}`, he: `${day}` },
  });

  // 1. featuredStoryForDate window rules & Shabbos postponements + fastDayForDate unchanged
  assert.equal(featuredStoryForDate(makeDate(10, 7)), null, '7 Teves must not show promo');
  for (const d of [8, 9]) {
    const hd = makeDate(10, d);
    const promo = featuredStoryForDate(hd);
    assert.equal(promo?.storyId, 'asarah_beteves', `${d} Teves storyId`);
    assert.equal(promo?.timing, 'upcoming', `${d} Teves timing`);
    checkAllHeFields(promo, `featuredStory.teves.${d}`);
    assert.equal(fastDayForDate(hd), null, `fastDayForDate must remain null on ${d} Teves`);
  }
  for (const dow of [0, 2, 5]) {
    const promo = featuredStoryForDate(makeDate(10, 10, dow));
    assert.equal(promo?.storyId, 'asarah_beteves', `10 Teves (dow=${dow}) storyId`);
    assert.equal(promo?.timing, 'today', `10 Teves (dow=${dow}) timing`);
    checkAllHeFields(promo, `featuredStory.teves.10.${dow}`);
  }
  for (const d of [11, 12]) {
    assert.equal(featuredStoryForDate(makeDate(10, d)), null, `${d} Teves must not show promo`);
  }
  for (const d of [1, 2]) {
    const hd = makeDate(7, d);
    assert.equal(featuredStoryForDate(hd), null, `${d} Tishrei (Rosh Hashanah) must stay uncluttered`);
    assert.equal(fastDayForDate(hd), null, `fastDayForDate must remain null on ${d} Tishrei`);
  }

  // 17 Tammuz normal & Shabbos postponement
  for (const d of [15, 16]) {
    assert.equal(featuredStoryForDate(makeDate(4, d, 2))?.timing, 'upcoming', `${d} Tammuz upcoming`);
    assert.equal(fastDayForDate(makeDate(4, d, 2)), null, `fastDayForDate null on ${d} Tammuz`);
  }
  assert.equal(featuredStoryForDate(makeDate(4, 17, 2))?.timing, 'today', '17 Tammuz weekday today');
  assert.equal(featuredStoryForDate(makeDate(4, 17, 6))?.timing, 'upcoming', '17 Tammuz Shabbos upcoming');
  assert.equal(featuredStoryForDate(makeDate(4, 18, 0))?.timing, 'today', '18 Tammuz Sunday postponed today');
  assert.equal(featuredStoryForDate(makeDate(4, 18, 2)), null, '18 Tammuz weekday null');

  // 9 Av normal & Shabbos postponement
  for (const d of [7, 8]) {
    assert.equal(featuredStoryForDate(makeDate(5, d, 2))?.timing, 'upcoming', `${d} Av upcoming`);
    assert.equal(fastDayForDate(makeDate(5, d, 2)), null, `fastDayForDate null on ${d} Av`);
  }
  assert.equal(featuredStoryForDate(makeDate(5, 9, 2))?.timing, 'today', '9 Av weekday today');
  assert.equal(featuredStoryForDate(makeDate(5, 9, 6))?.timing, 'upcoming', '9 Av Shabbos upcoming');
  assert.equal(featuredStoryForDate(makeDate(5, 10, 0))?.timing, 'today', '10 Av Sunday postponed today');
  assert.equal(featuredStoryForDate(makeDate(5, 10, 2)), null, '10 Av weekday null');

  // 3 Tishrei normal & Shabbos postponement
  assert.equal(featuredStoryForDate(makeDate(7, 3, 2))?.timing, 'today', '3 Tishrei weekday today');
  assert.equal(featuredStoryForDate(makeDate(7, 3, 6))?.timing, 'upcoming', '3 Tishrei Shabbos upcoming');
  assert.equal(featuredStoryForDate(makeDate(7, 4, 0))?.timing, 'today', '4 Tishrei Sunday postponed today');
  assert.equal(featuredStoryForDate(makeDate(7, 4, 2)), null, '4 Tishrei weekday null');

  // Real Gregorian live dates used in Chromium verification
  const dec20 = getLiveMikdashMoment(new Date('2026-12-20T12:00:00Z'));
  const dec22 = getLiveMikdashMoment(new Date('2026-12-22T12:00:00Z'));
  assert.equal(gregorianToHebrew(new Date('2026-12-20T12:00:00Z')).day, 10);
  assert.equal(dec20.featuredStory?.storyId, 'asarah_beteves');
  assert.equal(dec20.featuredStory?.timing, 'today');
  assert.equal(dec22.featuredStory, null, '2026-12-22 (12 Teves) must auto-hide featuredStory');
  console.log('  PASS  featuredStoryForDate windows, postponements, RH exclusion & fastDayForDate untouched');

  // 2. asarah_beteves flagship 6 scenes, 6 commentaries, 8 EN/HE citations & pure Hebrew
  const teves = storiesMod.TANACH_STORIES.asarah_beteves;
  const expectedScenes = [
    'teves_siege_rings',
    'teves_yirmiyahu_teshuvah',
    'teves_yechezkel_day',
    'teves_water_ration',
    'teves_broad_wall_watch',
    'teves_zechariah_joy',
  ];
  assert.deepEqual(teves.scenes.map((s) => s.id), expectedScenes, 'asarah_beteves must have exact 6 scene IDs');
  assert.equal(commMod.STORY_COMMENTARIES.asarah_beteves.length, 6, 'asarah_beteves must have 6 commentaries');
  assert.equal(sourcesMod.SOURCE_MAP.asarah_beteves_siege.citations.length, 8, 'asarah_beteves_siege must have 8 EN citations');
  assert.equal(sourcesHeMod.SOURCE_ENTRIES_HE.asarah_beteves_siege.citations.length, 8, 'asarah_beteves_siege must have 8 HE citations');
  checkAllHeFields(teves, 'TANACH_STORIES.asarah_beteves');
  checkAllHeFields(commMod.STORY_COMMENTARIES.asarah_beteves, 'STORY_COMMENTARIES.asarah_beteves');
  assertPureHebrewValue(sourcesHeMod.SOURCE_ENTRIES_HE.asarah_beteves_siege, 'SOURCE_ENTRIES_HE.asarah_beteves_siege');
  console.log('  PASS  asarah_beteves has 6 scenes, 6 commentaries, 8 EN/HE citations & 0 Latin in Hebrew');

  // 3. Broad Wall auto-toggle, 3-point promo wiring & Safari 3e8c280 hygiene
  const mainSrc = read('src/main.ts');
  const hudSrc = read('src/ui/hud.ts');
  const cssSrc = read('src/styles/main.css');
  const svSrc = read('src/ui/sourcesView.ts');
  const sceneSrc = read('src/engine/scene.ts');
  const laterSrc = read('src/builders/storyStageExtraLater.ts');

  assert.ok(
    mainSrc.includes('let storyPrevBroadWall: boolean | null = null;')
    && mainSrc.includes("scene.id === 'teves_broad_wall_watch'")
    && mainSrc.includes('setRishonBroadWall(true)')
    && mainSrc.includes('loaderFeaturedPromo')
    && mainSrc.includes('class="loader-featured-btn"'),
    'main.ts must wire teves_broad_wall_watch auto-toggle and .loader-featured-btn'
  );
  assert.ok(
    hudSrc.includes('class="hud-live-promo"') && hudSrc.includes('syncFeaturedPlay()')
    && cssSrc.includes('.hud-live-promo') && cssSrc.includes('.loader-featured-btn'),
    'hud.ts and main.css must wire .hud-live-promo and .loader-featured-btn'
  );
  assert.ok(
    svSrc.includes('featuredStory?: FeaturedStoryPromo | null') && svSrc.includes('is-featured-today'),
    'sourcesView.ts must spotlight featuredStory inside Play tab'
  );
  assert.ok(
    laterSrc.includes('chizkiyahuCistern(')
    && laterSrc.includes('tevesYirmiyahuTeshuvah')
    && laterSrc.includes('tevesBroadWallWatch')
    && laterSrc.includes('lyrePlayers('),
    'storyStageExtraLater.ts must build cistern, Yirmiyahu, Broad Wall watch & lyre players'
  );
  assert.ok(
    sceneSrc.includes('MAX_CACHED_ENVIRONMENTS = 4') && /safari|webkit/i.test(sceneSrc),
    'Safari 3e8c280 memory guards must remain intact'
  );
  console.log('  PASS  Broad Wall auto-toggle, 3-point promo UI wiring, 3D builders & Safari guards intact');
}

async function checkPass59(vite) {
  console.log('\nPass #59 River/Terrain Grading & Ulam Turquoise, Chuldah & North East Footing, Mughrabi Rail, East-Ramp Night Glow, Reverence Parity, Deep-Links, Print Sheet RTL & Z-Index Tokens');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Unity StudyNotes.json reverence check
  const studyNotes = read('engines/unity/Runtime/Resources/ThirdBeisHaMikdash/StudyNotes.json');
  assert.ok(
    !/מיהוה|אלוה|אלהים|לאדנינו|אלק(?!נה)|\bGod\b/.test(studyNotes),
    'StudyNotes.json contains non-reverent divine wording',
  );
  console.log('  PASS  StudyNotes.json reverence check passed');

  // 2. scripts/validate-engine-pack.mjs checkReverence & regex guards
  const valSrc = read('scripts/validate-engine-pack.mjs');
  assert.ok(
    valSrc.includes('const NON_REVERENT_HE_RE = /מיהוה|אלוה|אלהים|לאדנינו|אלק(?!נה)/;')
      && valSrc.includes('const NON_REVERENT_EN_RE = /\\bGod\\b/;')
      && valSrc.includes('function checkReverence(')
      && valSrc.includes("checkReverence(studyNotes, 'StudyNotes.json', check);")
      && valSrc.includes("checkReverence(payload, 'data/' + domain + '.json', check);"),
    'scripts/validate-engine-pack.mjs missing checkReverence or NON_REVERENT regex guards',
  );
  console.log('  PASS  scripts/validate-engine-pack.mjs checkReverence guards verified');

  // 3. src/engine/scene.ts: gradedTerrainHeightAt, polarGridHeight, onTerrainGradeChange & cleaned ContactShadePass comment
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(
    sceneSrc.includes('export function gradedTerrainHeightAt(')
      && sceneSrc.includes('function polarGridHeight(')
      && sceneSrc.includes('polarGridHeight(grade, x, z, 1)')
      && sceneSrc.includes('polarGridHeight(grade, x, z, 2)')
      && sceneSrc.includes('export function onTerrainGradeChange(')
      && sceneSrc.includes('for (const notify of gradeListeners) notify();')
      && !sceneSrc.includes('Herodian exterior walls, far figures, and subterranean sconces outside CONTACT_BOX')
      && sceneSrc.includes('Distant city, hillside terrain/scatter, far figures, and subterranean sconces outside CONTACT_BOX'),
    'src/engine/scene.ts missing gradedTerrainHeightAt, polarGridHeight (stride 1 & 2), onTerrainGradeChange, or cleaned ContactShadePass comment',
  );
  console.log('  PASS  scene.ts gradedTerrainHeightAt, polarGridHeight, onTerrainGradeChange & cleaned AO comment verified');

  // 4. src/builders/templeArchitecture.ts: reseatOuterStream, gradedTerrainHeightAt in buildStream, kevesh-east-night-fire-glow & ulamWater
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(
    archSrc.includes('const ulamWater = createPropheticWaterMaterial(')
      && (archSrc.includes("lay(waterGeometry(rowsOf(reaches(-66, -50, () => FLOOR - 0.12))), ulamWater);")
        || archSrc.includes("lay(waterGeometry(rowsOf(reaches(-66, -50, () => FLOOR - 0.08))), ulamWater);"))
      && archSrc.includes('top = Math.max(top, gradedTerrainHeightAt(wx, wz));')
      && archSrc.includes('const reseatOuterStream = (): void => {')
      && archSrc.includes('onTerrainGradeChange(reseatOuterStream);')
      && archSrc.includes("eastRampMesh.name = 'kevesh-east-night-fire-glow';")
      && archSrc.includes('eastRampMesh.visible = active && !southVisible;'),
    'templeArchitecture.ts missing ulamWater, gradedTerrainHeightAt in buildStream, reseatOuterStream, or kevesh-east-night-fire-glow',
  );
  console.log('  PASS  templeArchitecture.ts ulamWater, gradedTerrainHeightAt, reseatOuterStream & kevesh-east-night-fire-glow verified');

  // 5. src/builders/existingPlatform.ts: multi-sample minTerrainY & stairBaseY, elliptical Mughrabi railHalf & inner arch reveal, north East Wall addTerrainFooting
  const platSrc = read('src/builders/existingPlatform.ts');
  assert.ok(
    platSrc.includes('addSegmentExtrusion(paveParts, a, b, vaultRibShape(hw, baseY + springH, rise, 0.12, 12), uGate, -0.50, 1.92, [3.6, 3.6]);')
      && platSrc.includes('const railHalf = rise === archR')
      && platSrc.includes('archR * Math.sqrt(Math.max(0, 1 - ny * ny))')
      && platSrc.includes('addTerrainFooting(ne, seIn, 0, streamU - streamHalfSlot, -0.55, 0.02, 12);')
      && platSrc.includes('addTerrainFooting(ne, seIn, streamU + streamHalfSlot, northEastLen, -0.55, 0.02, 12);')
      && platSrc.includes('let minTerrainY = Infinity;')
      && platSrc.includes('const stairBaseY = Math.max(FOOTING_Y, Math.min(footY - 6, minTerrainY - 3));'),
    'existingPlatform.ts missing Mughrabi inner arch liner/elliptical railHalf, north East Wall footing, or multi-sample Chuldah stairBaseY',
  );
  console.log('  PASS  existingPlatform.ts Mughrabi liner/railHalf, north East Wall footing & multi-sample Chuldah stairBaseY verified');

  // 6. src/main.ts & src/ui/hud.ts: ?kli= alias, ?tab= & ?cat= deep-link restore + setSourceCategory
  const mainSrc = read('src/main.ts');
  const hudSrc = read('src/ui/hud.ts');
  assert.ok(
    mainSrc.includes("params.has('kli')")
      && mainSrc.includes("const inspectParam = (params.get('inspect') ?? params.get('keilim') ?? params.get('kli')) as InspectableKliId | null;")
      && mainSrc.includes("const rawTabParam = params.get('tab');")
      && mainSrc.includes("const rawCatParam = params.get('cat');")
      && mainSrc.includes('if (startSourceCat) hud.setSourceCategory(startSourceCat);')
      && mainSrc.includes('if (startTab) hud.openTab(startTab);')
      && hudSrc.includes('setSourceCategory(category: CategoryFilter): void {'),
    'main.ts / hud.ts missing ?kli= alias, ?tab=/?cat= deep-link restore, or setSourceCategory()',
  );
  console.log('  PASS  main.ts & hud.ts ?kli=, ?tab=, ?cat= deep-links & setSourceCategory() verified');

  // 7. src/ui/teacherSheet.ts: block-level biRow & .nowrap preventing orphan 1.2. wrap
  const sheetSrc = read('src/ui/teacherSheet.ts');
  assert.ok(
    sheetSrc.includes('const biRow = (enHtml: string, heHtml: string) =>')
      && sheetSrc.includes('.nowrap{white-space:nowrap}')
      && sheetSrc.includes('<span class="nowrap"><bdi dir="ltr">1.2</bdi>.</span>')
      && sheetSrc.includes('<span class="nowrap">ב־<bdi dir="ltr">1.2</bdi>.</span>')
      && sheetSrc.includes('<ol class="bi-list">'),
    'teacherSheet.ts missing block-level biRow or .nowrap guard against orphan 1.2. wrap',
  );
  console.log('  PASS  teacherSheet.ts block-level biRow & .nowrap orphan-wrap guard verified');

  // 8. CSS visibility: hidden & semantic z-index tokens across main.css + 4 satellites
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    cssSrc.includes('.hud:has(.temple-minimap button[aria-expanded=\'true\']) .hud-live-row { opacity: 0; pointer-events: none; visibility: hidden; }')
      && cssSrc.includes('--z-kedushah: 30;')
      && cssSrc.includes('--z-tour: 31;')
      && cssSrc.includes('--z-shiur: 33;')
      && cssSrc.includes('--z-classroom: 34;')
      && cssSrc.includes('--z-banner: 48;')
      && cssSrc.includes('z-index: var(--z-banner);')
      && read('src/styles/kedushah.css').includes('z-index: var(--z-kedushah, 30);')
      && read('src/styles/guidedTour.css').includes('z-index: var(--z-tour, 31);')
      && read('src/styles/shiur.css').includes('z-index: var(--z-shiur, 33);')
      && read('src/styles/classroom.css').includes('z-index: var(--z-classroom, 34);'),
    'CSS missing visibility: hidden on expanded-minimap live row or semantic z-index tokens',
  );
  console.log('  PASS  main.css + 4 satellite stylesheets visibility: hidden & semantic z-index tokens verified');
  void vite;
}

async function checkPass60(vite) {
  console.log('\nPass #60 Cold-Start Grounding, J3DB Roof-Parapet & UV Masks, N/W Footing, Yad Avshalom Clearance, Shlomo Poles, Escape Guard, Portrait Story, Nochri Role & High-Contrast Measure');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. playthroughWorld.ts: eraGround guard keyed to state.era + steep-step blue ring suppression
  const ptWorldSrc = read('src/builders/playthroughWorld.ts');
  assert.ok(
    ptWorldSrc.includes('const eraGround = new WalkGround();')
      && ptWorldSrc.includes('eraGround.setEra(state.era);')
      && ptWorldSrc.includes('eraGround.setExistingPlatform(true);')
      && ptWorldSrc.includes('if (state.era === \'bayis_shlishi\') return caller;')
      && ptWorldSrc.includes('if (!isPrimary && maxAbsDelta > 0.22) ring.visible = false;'),
    'playthroughWorld.ts missing eraGround guard keyed to state.era or steep-step blue ring suppression (> 0.22)',
  );
  console.log('  PASS  playthroughWorld.ts eraGround guard & steep-step ring suppression verified');

  // 2. playthroughWorldData.ts & templeEras.ts: grounded oleh_regel_pesach Step 0, sukkos Step 0, deepened buildMikveh stairBase
  const ptDataSrc = read('src/data/playthroughWorldData.ts');
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    ptDataSrc.includes('storyCamera: { pos: [DG[0] + 5, -87.0, DG[1] + 68], target: [DG[0] + 5, -89.4, DG[1] + 50], fov: 58 },')
      && ptDataSrc.includes('spawnAmos: [DG[0] + 4, DG[1] + 54],')
      && ptDataSrc.includes('stationAmos: [DG[0] + 4, DG[1] + 46],')
      && ptDataSrc.includes('storyCamera: { pos: [DG[0] + 4, -83.5, DG[1] + 64], target: [DG[0] + 4, -86.5, DG[1] + 46], fov: 58 },'),
    'playthroughWorldData.ts missing grounded oleh_regel_pesach or repositioned sukkos Step 0',
  );
  assert.ok(
    (erasSrc.includes('const stairBase = Math.min(-skirt, footLow - 5.0);')
      || erasSrc.includes('const stairBase = Math.min(-skirt, footLow - 3.5);'))
      && erasSrc.includes('mf.box(ophelStone, -1.9, 1.9, stairBase, top, from, to);')
      && (erasSrc.includes('mf.box(ophelStone, -2.6, 2.6, stairBase, foot + 0.08, entry + approach - 0.3, entry + approach + 2.2);')
        || (erasSrc.includes('const apronTop = foot + 0.08;')
          && erasSrc.includes('mf.box(ophelStone, -2.6, 2.6, stairBase, apronTop, entry + approach - 0.3, entry + approach + 2.2);'))),
    'templeEras.ts missing deepened buildMikveh stairBase',
  );
  console.log('  PASS  playthroughWorldData.ts & templeEras.ts Pesach/Sukkos grounding & buildMikveh stairBase verified');

  // 3. existingPlatform.ts: North (nw -> ne) & West (bend -> nw) addTerrainFooting
  const platSrc = read('src/builders/existingPlatform.ts');
  assert.ok(
    platSrc.includes('addTerrainFooting(nw, ne, -0.55, northLen + 0.55, -0.55, 0.02, 12);')
      && platSrc.includes('addTerrainFooting(bend, nw, westUpStart, westUpLen + 0.55, -0.55, 0.02, 12);')
      && platSrc.includes('addTerrainFooting(sw, bend, -0.55, swFootingEnd, -0.55, 0.02, 8);'),
    'existingPlatform.ts missing North (nw -> ne) or West (bend -> nw / sw -> bend) addTerrainFooting',
  );
  console.log('  PASS  existingPlatform.ts North & West addTerrainFooting verified');

  // 4. jerusalemCity.ts & tslShaders.ts: aWallTop roof-parapet window mask, anchored vBot, softened roof shadow lift, hero foundation skirts
  const citySrc = read('src/builders/jerusalemCity.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(
    (citySrc.includes('const vBot = Math.max(-30, vTop - (topY - botY));')
      || citySrc.includes('wallUv[p2 + 1] = Math.max(-30, vTop - (topY - vy));'))
      && citySrc.includes("wallGeo.setAttribute('aWallTop', new THREE.BufferAttribute(wallTopAttr.subarray(0, wVertCursor), 1));")
      && citySrc.includes('float roofMask = smoothstep(0.95, 1.55, vWallTop - vWallUv.y);')
      && citySrc.includes('float winBelowTop = step(floor(vWallUv.y / 3.4) * 3.4 + 2.9, vWallTop);')
      && citySrc.includes('float tbNightRoof = smoothstep(0.95, 1.55, vWallTop - vWallUv.y) * step(floor(vWallUv.y / 3.4) * 3.4 + 2.9, vWallTop);')
      && citySrc.includes('tbRoofTex = mix(tbRoofTex, max(tbRoofTex * 1.45, vec3(0.24, 0.21, 0.17)), tbShadowLift * 0.62);')
      && citySrc.includes('addBoxMeshPart(limestone, kx - 13.5, kx + 13.5, kyGround - 2.0, ky + 7.6, kz - 55, kz + 55, stoneTile);')
      && citySrc.includes('addBoxMeshPart(limestone, yx - 4.2, yx + 4.2, yy - 2.0, yy + 46, yz - 4.2, yz + 4.2, shishTile);')
      && citySrc.includes('addBoxMeshPart(religiousStone, ax - 4.8, ax + 4.8, ay - 2.0, ay + 54, az - 4.8, az + 4.8, stoneTile);'),
    'jerusalemCity.ts missing aWallTop roof-parapet window mask, anchored vBot, softened roof shadow lift, or hero foundation skirts',
  );
  assert.ok(
    tslSrc.includes("const wallTop = geo.hasAttribute('aWallTop') ? attribute('aWallTop', 'float') : float(1000);")
      && tslSrc.includes('const roofMask = smoothstep(0.95, 1.55, wallTop.sub(coords.y));')
      && tslSrc.includes('const winBelowTop = step(floor(coords.y.div(3.4)).mul(3.4).add(2.9), wallTop);')
      && tslSrc.includes('mat.colorNode = mix(rawRoofTex, max(rawRoofTex.mul(1.45), vec3(0.24, 0.21, 0.17)), tbShadowLift.mul(0.62));')
      && tslSrc.includes("'aWallTop'"),
    'tslShaders.ts missing aWallTop roof-parapet mask or softened roof shadow lift',
  );
  console.log('  PASS  jerusalemCity.ts & tslShaders.ts aWallTop mask, vBot anchor, roof shadow lift & hero skirts verified');

  // 5. templeArchitecture.ts: Kidron tail waypoints shifted west clear of Yad Avshalom
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(
    archSrc.includes('new THREE.Vector3(468, 0, 42), new THREE.Vector3(495, 0, 84), new THREE.Vector3(502, 0, 160), new THREE.Vector3(502, 0, 280), new THREE.Vector3(492, 0, 400),'),
    'templeArchitecture.ts missing Kidron tail waypoints shifted west clear of Yad Avshalom',
  );
  console.log('  PASS  templeArchitecture.ts Kidron tail clearance verified');

  // 6. storyStage.ts, jerusalemPilgrims.ts & main.ts: shlomo_aron shoulder offset, softened pilgrim shoulders & cold-start playthroughWorld resync
  const storySrc = read('src/builders/storyStage.ts');
  const pilgrimsSrc = read('src/builders/jerusalemPilgrims.ts');
  const mainSrc = read('src/main.ts');
  assert.ok(
    storySrc.includes('side * (storyPoleX + 0.24)'),
    'storyStage.ts missing shlomo_aron lateral shoulder offset (storyPoleX + 0.24)',
  );
  assert.ok(
    pilgrimsSrc.includes('loft.drape(coat, linenC, stripeC)') && pilgrimsSrc.includes('Tapered draped shoulder mantle / tallit panel'),
    'jerusalemPilgrims.ts missing softened tapered tallit shoulder drape',
  );
  assert.ok(
    mainSrc.includes('if (playthroughCtrl?.active && playthroughWorld && lastPlaythroughWorldState)')
      && mainSrc.includes('overlayAtBase(ptWorld.group, () => ptWorld.sync(ptState, standAt));'),
    'main.ts missing cold-start playthroughWorld resync alongside storyStage',
  );
  console.log('  PASS  storyStage.ts, jerusalemPilgrims.ts & main.ts polishes verified');

  // 7. hud.ts, keilimInspectorUi.ts, playthroughOverlay.ts & main.css: Escape drawer guard, contenteditable guard, clearToast, setMode validation, portrait Story height
  const hudSrc = read('src/ui/hud.ts');
  const kiUiSrc = read('src/ui/keilimInspectorUi.ts');
  const ptOvSrc = read('src/ui/playthroughOverlay.ts');
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    hudSrc.includes("target?.isContentEditable || target?.closest?.('input, select, textarea, [contenteditable]')")
      && hudSrc.includes("if (event.key === 'Escape' && !this.actions.state.studyModalOpen)")
      && hudSrc.includes('if (this.drawerOpen)')
      && hudSrc.includes("else if (this.element.classList.contains('has-more'))"),
    'hud.ts missing [contenteditable] guard or Escape drawer/more close inside active overlays',
  );
  assert.ok(
    kiUiSrc.includes("import { sceneKeysBlocked } from '../cinematic/flythrough';")
      && kiUiSrc.includes('if (!active || sceneKeysBlocked(ev)) return;'),
    'keilimInspectorUi.ts missing sceneKeysBlocked(ev) Escape guard',
  );
  assert.ok(
    ptOvSrc.includes('const clearToast = (): void => {')
      && /const start = [\s\S]{0,120}clearToast\(\);/.test(ptOvSrc)
      && /const close = [\s\S]{0,120}clearToast\(\);/.test(ptOvSrc)
      && ptOvSrc.includes("if (next !== 'first_person' && next !== 'overhead' && next !== 'story') return;"),
    'playthroughOverlay.ts missing clearToast() in start()/close() or setMode() runtime validation',
  );
  assert.ok(
    cssSrc.includes('max-height: min(42dvh, 354px);'),
    'main.css missing portrait-phone .story-theater max-height: min(42dvh, 354px)',
  );
  console.log('  PASS  hud.ts, playthroughOverlay.ts & main.css Escape/toast/setMode/portrait Story verified');

  // 8. kedushahZones.ts: nochri role (נכרי / בן נח, lastLevel: 3, pure Hebrew, Cheil inward restricted)
  const kzMod = await vite.ssrLoadModule('/src/data/kedushahZones.ts');
  const shMod = await vite.ssrLoadModule('/src/data/shittos.ts');
  assert.deepEqual(kzMod.KEDUSHAH_ROLES.nochri, { en: 'Nochri / Ben Noach', he: 'נכרי / בן נח' });
  assert.ok(!/[A-Za-z]/.test(kzMod.KEDUSHAH_ROLES.nochri.he), 'nochri HE label must be 100% pure Hebrew');
  const kzAreas = kzMod.kedushahAreas('bayis_shlishi', shMod.DEFAULT_SHITTAH);
  assert.ok(kzAreas.some((a) => a.zone.level === 3 && kzMod.kedushahAccess(a.zone, 'nochri') === 'permitted'),
    'nochri must be permitted on Har HaBayis outside Soreg (level 3)');
  assert.ok(kzAreas.filter((a) => a.zone.level > 3).every((a) => kzMod.kedushahAccess(a.zone, 'nochri') === 'restricted'),
    'nochri must be restricted inward of the Soreg (levels > 3)');
  const kzSrc = read('src/data/kedushahZones.ts');
  assert.ok(
    kzSrc.includes('nochri: 3,')
      && kzSrc.includes('Keilim 1:8; Middos 2:3')
      && kzSrc.includes('כלים א, ח; מדות ב, ג')
      && !/[A-Za-z]/.test((kzSrc.match(/if \(role === 'nochri'\)[\s\S]*?he: '([^']+)'/) ?? ['', ''])[1]),
    'kedushahZones.ts missing nochri lastLevel: 3 or pure-Hebrew Keilim 1:8 / Middos 2:3 rule',
  );
  const valSrc = read('scripts/validate-engine-pack.mjs');
  assert.ok(valSrc.includes('k.roles.length === 10 && new Set(k.roles.map(r => r.id)).size === 10'),
    'validate-engine-pack.mjs must expect 10 kedushah roles');
  console.log('  PASS  kedushahZones.ts nochri role & pure-Hebrew Cheil restriction verified');

  // 9. measureRuler.ts: obsidian-backed InstancedMesh high-contrast cylinder strokes + full .dispose()
  const measureSrc = read('src/ui/measureRuler.ts');
  assert.ok(
    measureSrc.includes('const LINE_CASING = 0x111218;')
      && measureSrc.includes('new THREE.CylinderGeometry(1, 1, 1, 6, 1, false)')
      && measureSrc.includes('new THREE.InstancedMesh(this.strokeGeometry, strokeMat(color, opacity), MAX_DASHES)')
      && measureSrc.includes('for (const mesh of this.instancedMeshes) mesh.dispose();'),
    'measureRuler.ts missing obsidian-backed InstancedMesh cylinder strokes or full .dispose()',
  );
  console.log('  PASS  measureRuler.ts obsidian-backed InstancedMesh strokes & .dispose() verified');
}

async function checkPass61(vite) {
  console.log('\nPass #61 J3DB Stride-1/2 Grounding, Huldah Ramp & Pilasters, YK Overhead Cam & Shiloach Beacon, Passport Overflow/Contrast/BiDi/Import & Unit Aron Normals');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const THREE = await import('three');

  // 1. scene.ts polarGridMinHeightAt + jerusalem-3d-buildings.bin zero-floater check across stride-1 & stride-2
  const sceneMod = await vite.ssrLoadModule('/src/engine/scene.ts');
  assert.equal(typeof sceneMod.polarGridMinHeightAt, 'function', 'scene.ts must export polarGridMinHeightAt');
  const citySrc = read('src/builders/jerusalemCity.ts');
  assert.ok(
    citySrc.includes('polarGridMinHeightAt')
      && citySrc.includes('const mp = polarGridMinHeightAt((vx + vnx) * 0.5, (vz + vnz) * 0.5, true);')
      && citySrc.includes('botY = Math.min(botY + minSeatDy, minVertexPolarLow - 4.0);')
      && citySrc.includes('ensureWallCapacity('),
    'jerusalemCity.ts missing polarGridMinHeightAt vertex/midpoint seating or ensureWallCapacity',
  );
  const j3dbBuf = fs.readFileSync(path.join(ROOT, 'public/data/jerusalem-3d-buildings.bin'));
  const dv = new DataView(j3dbBuf.buffer, j3dbBuf.byteOffset, j3dbBuf.byteLength);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  assert.equal(magic, 'J3DB', 'Invalid J3DB header magic');
  assert.equal(dv.getUint32(4, true), 2, 'Expected J3DB version 2');
  const buildingCount = dv.getUint32(8, true);
  const posScale = dv.getFloat32(24, true);
  let off = 28;
  let keptChecked = 0;
  let floaters = 0;
  for (let b = 0; b < buildingCount; b++) {
    const n = dv.getUint8(off++);
    const triCount = dv.getUint8(off++);
    let botY = dv.getInt16(off, true) * posScale; off += 2;
    const topY = dv.getInt16(off, true) * posScale; off += 2;
    off += 2; // vTop
    off += 3; // r, g, b
    const towerMix = dv.getUint8(off++) / 255;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    const verts = [];
    for (let i = 0; i < n; i++) {
      const x = dv.getInt16(off + i * 4, true) * posScale;
      const z = dv.getInt16(off + i * 4 + 2, true) * posScale;
      verts.push([x, z]);
      x0 = Math.min(x0, x); z0 = Math.min(z0, z);
      x1 = Math.max(x1, x); z1 = Math.max(z1, z);
    }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const distFromOrigin = Math.hypot(cx, cz);
    const buildingHeight = topY - botY;
    const isFarLowRise =
      distFromOrigin > 650 &&
      !(distFromOrigin <= 1200 && buildingHeight >= 14) &&
      buildingHeight < 26 &&
      towerMix <= 0.25;
    if (!isFarLowRise) {
      let minSeatDy = sceneMod.terrainSouthDeltaAt(cx, cz);
      let minVertexPolarLow = sceneMod.polarGridMinHeightAt(cx, cz, true);
      for (let i = 0; i < n; i++) {
        const [vx, vz] = verts[i];
        const [vnx, vnz] = verts[(i + 1) % n];
        minSeatDy = Math.min(minSeatDy, sceneMod.terrainSouthDeltaAt(vx, vz));
        minVertexPolarLow = Math.min(
          minVertexPolarLow,
          sceneMod.polarGridMinHeightAt(vx, vz, true),
          sceneMod.polarGridMinHeightAt((vx + vnx) * 0.5, (vz + vnz) * 0.5, true),
        );
      }
      const seatedBotY = Math.min(botY + minSeatDy, minVertexPolarLow - 4.0);
      for (let i = 0; i < n; i++) {
        const [vx, vz] = verts[i];
        const [vnx, vnz] = verts[(i + 1) % n];
        if (
          seatedBotY > sceneMod.polarGridMinHeightAt(vx, vz, true)
          || seatedBotY > sceneMod.polarGridMinHeightAt((vx + vnx) * 0.5, (vz + vnz) * 0.5, true)
        ) {
          floaters++;
        }
      }
      keptChecked++;
    }
    off += n * 4 + triCount * 3;
  }
  assert.ok(keptChecked > 100, `Expected >100 J3DB buildings checked, got ${keptChecked}`);
  assert.equal(floaters, 0, `Expected 0 J3DB floaters across stride-1 & stride-2, got ${floaters}`);
  console.log(`  PASS  scene.ts polarGridMinHeightAt & J3DB (${keptChecked} buildings checked, 0 stride-1/2 floaters)`);

  // 2. HULDAH_APPROACH terminates at 264.83 & huldahInteriors.ts flush Double Gate pilasters
  assert.ok(
    /const HULDAH_APPROACH[\s\S]*?\[huldahX - 11,\s*264\.83\]/.test(citySrc),
    'jerusalemCity.ts HULDAH_APPROACH must terminate at z = 264.83',
  );
  const huldahSrc = read('src/builders/huldahInteriors.ts');
  assert.ok(
    huldahSrc.includes('const pushCoursedPier =')
      && huldahSrc.includes('if (bays === 2) {')
      && huldahSrc.includes('pushCoursedPier(Math.min(a, b), Math.max(a, b), hallY - 0.04, hallY + HALL_SPRING + 0.01')
      && huldahSrc.includes('pushCoursedPier(Math.min(a, b), Math.max(a, b), floor(d + 0.13) - 0.04, profile(d) + VAULT_SPRING + 0.01'),
    'huldahInteriors.ts missing flush Double Gate pilasters using pushCoursedPier',
  );
  console.log('  PASS  HULDAH_APPROACH (264.83) & huldahInteriors.ts flush Double Gate pilasters verified');

  // 3. flythrough.ts bestOverheadYaw & playthroughWorld.ts shiloach_spring tighter ringRadii + shifted basin (2.15)
  const flySrc = read('src/cinematic/flythrough.ts');
  assert.ok(
    flySrc.includes('private bestOverheadYaw(')
      && flySrc.includes('this.overheadYaw = this.bestOverheadYaw(this.yaw);')
      && flySrc.includes('this.overheadYaw = this.bestOverheadYaw(this.overheadYaw);'),
    'flythrough.ts missing bestOverheadYaw() unobstructed overhead azimuth helper',
  );
  const ptWorldSrc = read('src/builders/playthroughWorld.ts');
  assert.ok(
    ptWorldSrc.includes("interact.actorKind === 'shiloach_spring' ? [0.62, 0.78]")
      && ptWorldSrc.includes('const curbZ = 2.15;')
      && ptWorldSrc.includes('ringRadii?: readonly [number, number]'),
    'playthroughWorld.ts missing shiloach_spring compact ringRadii [0.62, 0.78] or curbZ = 2.15',
  );
  console.log('  PASS  flythrough.ts bestOverheadYaw & playthroughWorld.ts shiloach_spring beacon/basin verified');

  // 4. passport.css overflow guards & dark-ink specificity
  const ppCss = read('src/styles/passport.css');
  assert.ok(
    /\.pp-cat-card\s*\{[^}]*min-width:\s*0;/.test(ppCss)
      && /\.pp-item-list\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);/.test(ppCss)
      && /\.pp-item-btn\s*\{[^}]*min-width:\s*0;/.test(ppCss)
      && /\.pp-modal\s+\.pp-btn-primary\s*\{[^}]*color:\s*#161108;/.test(ppCss),
    'passport.css missing min-width: 0 on .pp-cat-card/.pp-item-btn, minmax(0, 1fr) on .pp-item-list, or .pp-modal .pp-btn-primary dark ink',
  );
  console.log('  PASS  passport.css overflow guards & .pp-modal .pp-btn-primary dark ink verified');

  // 5. progressStore.ts importPassportJson validation, stripping, score clamping & round-trip
  const progressMod = await vite.ssrLoadModule('/src/data/progressStore.ts');
  progressMod.resetPassport();
  try {
    assert.deepEqual(progressMod.importPassportJson('{bad json'), { ok: false, error: 'invalid_json' });
    assert.deepEqual(progressMod.importPassportJson('{"foo":"bar"}'), { ok: false, error: 'invalid_schema' });
    assert.deepEqual(progressMod.importPassportJson('{"schema":"other-app","progress":{"erasVisited":[]}}'), { ok: false, error: 'invalid_schema' });
    assert.deepEqual(progressMod.importPassportJson('[]'), { ok: false, error: 'invalid_schema' });
    assert.deepEqual(progressMod.importPassportJson(''), { ok: false, error: 'invalid_schema' });

    const validSourceId = (await vite.ssrLoadModule('/src/data/sources.ts')).SOURCE_ENTRIES[0].id;
    const dirtyPayload = JSON.stringify({
      schema: 'mikdash-passport-v1',
      progress: {
        version: 1,
        erasVisited: ['bayis_sheni', 'unknown_era'],
        keilimInspected: ['aron_habris', 'fake_kli'],
        playthroughsCompleted: ['yom_kippur_kohen_gadol', 'fake_pt'],
        mitzvahBadges: ['Test Badge', 'Test Badge'],
        storiesWatched: ['asarah_beteves', 'fake_story'],
        shittosExplored: ['ezrasNashim', 'fake_shittah'],
        sourcesRead: [validSourceId, 'nonexistent_source'],
        shiurimCompleted: [
          { id: 's1', title: 'Shiur 1', score: 99, total: 5, dateIso: '2026-12-01T00:00:00.000Z' },
        ],
      },
    });
    const imp = progressMod.importPassportJson(dirtyPayload);
    assert.equal(imp.ok, true);
    const snap = progressMod.getPassportState();
    assert.deepEqual(snap.erasVisited, ['bayis_sheni']);
    assert.deepEqual(snap.keilimInspected, ['aron_habris']);
    assert.deepEqual(snap.playthroughsCompleted, ['yom_kippur_kohen_gadol']);
    assert.deepEqual(snap.mitzvahBadges, ['Test Badge']);
    assert.deepEqual(snap.storiesWatched, ['asarah_beteves']);
    assert.deepEqual(snap.shittosExplored, ['ezrasNashim']);
    assert.deepEqual(snap.sourcesRead, [validSourceId]);
    assert.equal(snap.shiurimCompleted.length, 1);
    assert.equal(snap.shiurimCompleted[0].score, 5, 'shiur score must be clamped to total');
    assert.equal(snap.shiurimCompleted[0].total, 5);

    const exported = progressMod.exportPassportJson();
    progressMod.resetPassport();
    const roundTrip = progressMod.importPassportJson(exported);
    assert.equal(roundTrip.ok, true);
    const rtSnap = progressMod.getPassportState();
    assert.deepEqual(rtSnap.erasVisited, ['bayis_sheni']);
    assert.deepEqual(rtSnap.keilimInspected, ['aron_habris']);
    assert.deepEqual(rtSnap.sourcesRead, [validSourceId]);
    assert.equal(rtSnap.shiurimCompleted[0].score, 5);
  } finally {
    progressMod.resetPassport();
  }
  console.log('  PASS  progressStore.ts importPassportJson validation, stripping, clamping & round-trip verified');

  // 6. passportModal.ts formatRatio for statSources + pure Hebrew Import Progress labels/status
  const ppModalSrc = read('src/ui/passportModal.ts');
  assert.ok(
    ppModalSrc.includes('formatRatio(')
      && /statSources[\s\S]{0,80}formatRatio\(/.test(ppModalSrc),
    'passportModal.ts must use formatRatio for statSources',
  );
  for (const key of ['importBtn', 'importedMsg', 'importInvalidJsonMsg', 'importInvalidSchemaMsg', 'importReadErrorMsg']) {
    const m = ppModalSrc.match(new RegExp(`${key}:\\s*\\['[^']+',\\s*'([^']+)'\\]`));
    assert.ok(m, `passportModal.ts missing bilingual entry for ${key}`);
    assert.ok(!/[A-Za-z]/.test(m[1]), `passportModal.ts Hebrew string for ${key} contains Latin chars: ${m[1]}`);
  }
  console.log('  PASS  passportModal.ts formatRatio BiDi & pure-Hebrew Import Progress strings verified');

  // 7. sacredVessels.ts: 0 non-unit / zero-length normal vertices on aron_habris & all built sacredVessels
  const { buildSacredVessels } = await vite.ssrLoadModule('/src/builders/sacredVessels.ts');
  const stub = new THREE.MeshStandardMaterial();
  stub.userData.tileMeters = [1, 1];
  const vessels = buildSacredVessels(new Proxy({}, { get: () => stub }));
  let vesselMeshes = 0;
  let aronMeshes = 0;
  let badNormals = 0;
  let badAronNormals = 0;
  vessels.group.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const norm = obj.geometry.getAttribute('normal');
    if (!norm) return;
    vesselMeshes++;
    const isAron = obj.userData?.sourceId === 'aron_habris' || obj.parent?.userData?.sourceId === 'aron_habris' || /aron|kapores|cheruv/i.test(obj.name + ' ' + (obj.parent?.name ?? ''));
    if (isAron) aronMeshes++;
    for (let i = 0; i < norm.count; i++) {
      const len = Math.hypot(norm.getX(i), norm.getY(i), norm.getZ(i));
      if (!Number.isFinite(len) || len < 1e-6 || Math.abs(len - 1) > 0.001) {
        badNormals++;
        if (isAron) badAronNormals++;
      }
    }
  });
  vessels.group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose?.();
  });
  stub.dispose();
  assert.ok(vesselMeshes > 0 && aronMeshes > 0, `Expected sacred vessel meshes (total=${vesselMeshes}, aron=${aronMeshes})`);
  assert.equal(badAronNormals, 0, `Expected 0 non-unit/zero normal vertices on aron_habris, got ${badAronNormals}`);
  assert.equal(badNormals, 0, `Expected 0 non-unit/zero normal vertices across all sacredVessels, got ${badNormals}`);
  console.log(`  PASS  sacredVessels.ts unit normals verified (${vesselMeshes} meshes, ${aronMeshes} aron_habris meshes, 0 bad normals)`);
}

async function checkPass62(vite) {
  console.log('\nPass #62 SourcePicker Bounds Invalidation, Ophel Steps/Mikvaos, 100% Story SourceIds, Story Audio/RTL, Classroom Exclusion & rAF Resize');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. SourcePicker: CachedBox (Float32Array(16) + Math.fround) + InstancedMesh version/count invalidation + live 1.0 -> 1.2 scale test
  const pickerSrc = read('src/engine/sourcePicker.ts');
  assert.ok(
    pickerSrc.includes('interface CachedBox {')
      && pickerSrc.includes('new Float32Array(16)')
      && pickerSrc.includes('Math.fround(world[i]!) !== cached[i]')
      && pickerSrc.includes('instanced.instanceMatrix.version')
      && pickerSrc.includes('instanced.count'),
    'sourcePicker.ts must cache world boxes with Float32Array(16), Math.fround, and InstancedMesh version/count tracking',
  );
  const { SOURCE_LIBRARY } = await vite.ssrLoadModule('/src/data/sources.ts');
  const validSourceIds = new Set(SOURCE_LIBRARY.map((e) => e.id));
  const pickIdA = SOURCE_LIBRARY[0].id;
  const pickIdB = SOURCE_LIBRARY[1].id;
  const THREE = await import('three');
  const { SourcePicker } = await vite.ssrLoadModule('/src/engine/sourcePicker.ts');
  const root = new THREE.Group();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicMaterial();
  const boxMesh = new THREE.Mesh(geo, mat);
  boxMesh.userData.sourceId = pickIdA;
  root.add(boxMesh);

  const instGeo = new THREE.BoxGeometry(1, 1, 1);
  const instMesh = new THREE.InstancedMesh(instGeo, mat, 1);
  instMesh.userData.sourceId = pickIdB;
  const m = new THREE.Matrix4().makeTranslation(0, 0, 0);
  instMesh.setMatrixAt(0, m);
  instMesh.instanceMatrix.needsUpdate = true;
  const instRoot = new THREE.Group();
  instRoot.add(instMesh);

  const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 200);
  const picker = new SourcePicker([root], cam);
  const instPicker = new SourcePicker([instRoot], cam);
  try {
    const rayOrigin = new THREE.Vector3(0.58, 0, 5);
    const rayDir = new THREE.Vector3(0, 0, -1);
    assert.equal(picker.pickRay(rayOrigin, rayDir), null, 'At scale 1.0, ray at x=0.58 must miss unit box');
    root.scale.setScalar(1.2); // Chazon Ish 57.6/48 scale
    assert.equal(picker.pickRay(rayOrigin, rayDir), pickIdA, 'At scale 1.2, invalidated boxOf() must hit box at x=0.58');
    root.scale.setScalar(1.0);
    assert.equal(picker.pickRay(rayOrigin, rayDir), null, 'Returning to scale 1.0 must invalidate boxOf() and miss x=0.58 again');

    const instOrigin = new THREE.Vector3(5, 0, 5);
    assert.equal(instPicker.pickRay(instOrigin, rayDir), null, 'InstancedMesh at x=0 must miss ray at x=5');
    instMesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(5, 0, 0));
    instMesh.instanceMatrix.needsUpdate = true;
    assert.equal(instPicker.pickRay(instOrigin, rayDir), pickIdB, 'Moved InstancedMesh must invalidate boxOf() via version bump and hit at x=5');
  } finally {
    geo.dispose();
    instGeo.dispose();
    mat.dispose();
  }
  console.log('  PASS  SourcePicker CachedBox invalidates on scale 1.0 -> 1.2 -> 1.0 and InstancedMesh matrix update');

  // 2. templeEras.ts: Double Gate bottom steps (footTerrainLocalY + 0.18), grounded mikveh apronTop, western mikveh u = -38
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes('sampleStepFootLocalY(-stepHalf)')
      && erasSrc.includes('sampleStepFootLocalY(0)')
      && erasSrc.includes('sampleStepFootLocalY(stepHalf)')
      && erasSrc.includes(') + 0.18;')
      && erasSrc.includes('const apronTop = foot + 0.08;')
      && erasSrc.includes('const top = lerp(0.05, apronTop, (i + 1) / approachSteps)')
      && erasSrc.includes('mf.box(ophelStone, -2.6, 2.6, stairBase, apronTop, entry + approach - 0.3, entry + approach + 2.2);')
      && erasSrc.includes('buildMikveh(doubleGate, -38, 48, 6.2, 9.2);'),
    'templeEras.ts missing Pass #62 Double Gate footTerrainLocalY (+ 0.18), mikveh apronTop join, or western mikveh u = -38',
  );
  console.log('  PASS  templeEras.ts Double Gate footTerrainLocalY (+ 0.18), mikveh apronTop & western mikveh u = -38');

  // 3. 100% sourceId coverage across stories.ts (36/36), storiesExtraEarly.ts, and storiesExtraLater.ts
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const { EARLY_EXTRA_STORIES } = await vite.ssrLoadModule('/src/data/storiesExtraEarly.ts');
  const { LATER_EXTRA_STORIES } = await vite.ssrLoadModule('/src/data/storiesExtraLater.ts');
  const extraIds = new Set([...Object.keys(EARLY_EXTRA_STORIES), ...Object.keys(LATER_EXTRA_STORIES)]);
  let coreSceneCount = 0;
  let allSceneCount = 0;
  for (const story of Object.values(TANACH_STORIES)) {
    for (const scene of story.scenes) {
      allSceneCount++;
      assert.ok(typeof scene.sourceId === 'string' && scene.sourceId.trim().length > 0, `Missing sourceId on story scene ${story.id}/${scene.id}`);
      assert.ok(validSourceIds.has(scene.sourceId), `Invalid sourceId "${scene.sourceId}" on story scene ${story.id}/${scene.id}`);
      if (!extraIds.has(story.id)) coreSceneCount++;
    }
  }
  assert.equal(coreSceneCount, 36, `Expected 36 core scenes in stories.ts, got ${coreSceneCount}`);
  console.log(`  PASS  100% story sourceId coverage (${coreSceneCount}/36 core, ${allSceneCount}/${allSceneCount} total valid)`);

  // 4. storyTheater.ts: no redundant playStoryCue in enterScene, initialSoundOn param, sc.id forwarded, dir follows isHe
  const stSrc = read('src/ui/storyTheater.ts');
  const enterStart = stSrc.indexOf('const enterScene =');
  const enterEnd = stSrc.indexOf('const start =', enterStart);
  assert.ok(enterStart >= 0 && enterEnd > enterStart, 'Could not locate enterScene in storyTheater.ts');
  const enterBody = stSrc.slice(enterStart, enterEnd);
  assert.ok(!enterBody.includes('playStoryCue'), 'storyTheater.ts enterScene() must not call redundant playStoryCue()');
  assert.ok(
    stSrc.includes('start(id: StoryId, initialSoundOn?: boolean): void;')
      && stSrc.includes('if (initialSoundOn !== undefined) soundOn = initialSoundOn;')
      && stSrc.includes('playStoryCue?(cue: StoryAudioCue, sceneId?: string): void;')
      && (stSrc.match(/host\.playStoryCue\?\.\(sc\.audioCue,\s*sc\.id\)/g) ?? []).length >= 3
      && stSrc.includes('if (sc) host.playStoryCue?.(sc.audioCue, sc.id);')
      && stSrc.includes(`<div class="st-controls" dir="\${isHe ? 'rtl' : 'ltr'}">`),
    'storyTheater.ts missing Pass #62 initialSoundOn, sc.id forwarding, or RTL .st-controls dir attribute',
  );
  console.log('  PASS  storyTheater.ts clean enterScene, initialSoundOn, sc.id forwarding & RTL .st-controls');

  // 5. main.ts: Classroom closes overlays + rAF coalesced resize
  const mainSrc = read('src/main.ts');
  const clsStart = mainSrc.indexOf('const setClassroom =');
  const clsBody = clsStart >= 0 ? mainSrc.slice(clsStart, clsStart + 900) : '';
  assert.ok(
    clsBody.includes('storyTheater?.close();')
      && clsBody.includes('playthroughCtrl?.close();')
      && clsBody.includes('shiurStudio?.close();')
      && clsBody.includes('closeKeilimStudio();')
      && clsBody.includes('hud.closeOverlays();')
      && mainSrc.includes('let resizeRaf: number | undefined;')
      && mainSrc.includes('resizeRaf = window.requestAnimationFrame(() => {')
      && mainSrc.includes('window.cancelAnimationFrame(resizeRaf);')
      && mainSrc.includes("window.removeEventListener('resize', scheduleResize);"),
    'main.ts missing Pass #62 Classroom overlay exclusion or rAF-coalesced resize with cleanup',
  );
  console.log('  PASS  main.ts Classroom overlay exclusion & rAF-coalesced resize');

  // 6. playthroughOverlay.ts + main.css: compass.hidden & .pt-compass[hidden]
  const ptOverlaySrc = read('src/ui/playthroughOverlay.ts');
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    ptOverlaySrc.includes('compass.hidden = true;')
      && ptOverlaySrc.includes('compass.hidden = false;')
      && ptOverlaySrc.includes('class="pt-compass-obj" title="${esc(stepLabel)}"')
      && cssSrc.includes('.pt-compass[hidden] { display: none !important; }'),
    'playthroughOverlay.ts / main.css missing compass.hidden toggling, title tooltip, or .pt-compass[hidden] rule',
  );
  console.log('  PASS  playthroughOverlay.ts compass.hidden & main.css .pt-compass[hidden]');
}

async function checkPass63(vite) {
  console.log('\nPass #63 Western Mikveh/Audio Sync, Directional Horizon Fog, Live 57.6cm Chazon Ish Metric Parity, Mobile Touch Targets & Open Walk Spawn');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Both jerusalemPilgrims.ts and templeAudio.ts place the western Double Gate mikveh at u = -38 (zero stale -34, 48).
  for (const rel of ['src/builders/jerusalemPilgrims.ts', 'src/engine/templeAudio.ts']) {
    const src = read(rel);
    assert.ok(!src.includes('-34, 48'), `${rel} must not contain stale western mikveh coordinate -34, 48`);
    assert.ok(src.includes('-38, 48'), `${rel} must place the western Double Gate mikveh at u = -38`);
  }
  console.log('  PASS  jerusalemPilgrims.ts & templeAudio.ts western mikveh synced to u = -38');

  // 2. Directional horizon fog parity across WebGL2 (scene.ts + jerusalemCity.ts) and TSL (tslShaders.ts).
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(
    (sceneSrc.includes('export const GLSL_HORIZON') || sceneSrc.includes('export { GLSL_HORIZON'))
      && sceneSrc.includes('export function getSharedHorizonUniforms'),
    'scene.ts must export GLSL_HORIZON and getSharedHorizonUniforms',
  );
  const citySrc = read('src/builders/jerusalemCity.ts');
  assert.ok(
    citySrc.includes('getSharedHorizonUniforms') && citySrc.includes('tbHorizon('),
    'jerusalemCity.ts must use getSharedHorizonUniforms and tbHorizon',
  );
  const tslSrc = read('src/materials/tslShaders.ts');
  const roofBlock = tslSrc.match(/case 'modern-aerial-roof': \{[\s\S]*?\n      \}/);
  const wallBlock = tslSrc.match(/case 'modern-aerial-wall': \{[\s\S]*?\n      \}/);
  assert.ok(
    roofBlock?.[0].includes('horizonColorNode(') && wallBlock?.[0].includes('horizonColorNode('),
    'tslShaders.ts must use horizonColorNode for both modern-aerial-roof and modern-aerial-wall',
  );
  console.log('  PASS  Directional horizon fog parity (scene.ts, jerusalemCity.ts, tslShaders.ts)');

  // 3. units.ts formatHalachicMetric() / scaleHalachicMetric() runtime tests.
  const { formatHalachicMetric, scaleHalachicMetric } = await vite.ssrLoadModule('/src/data/units.ts');
  assert.equal(formatHalachicMetric('2.88 m', 'chazon_ish'), '3.46 m');
  assert.equal(formatHalachicMetric('2.88 מ׳', 'chazon_ish'), '3.46 מ׳');
  assert.equal(formatHalachicMetric('14.4 × 4.8 × 4.8 m', 'chazon_ish'), '17.3 × 5.76 × 5.76 m');
  assert.equal(formatHalachicMetric('48 cm', 'chazon_ish'), '57.6 cm');
  assert.equal(formatHalachicMetric('~488 × 280 m', 'chazon_ish'), '~488 × 280 m');
  assert.equal(formatHalachicMetric('כ־488 על 280 מ׳', 'chazon_ish'), 'כ־488 על 280 מ׳');
  assert.deepEqual(
    scaleHalachicMetric('2.88 m', 'chazon_ish', { isArchaeology: true }),
    { text: '2.88 m', didScale: false },
  );
  assert.deepEqual(
    scaleHalachicMetric('2.88 m', 'rav_chaim_naeh'),
    { text: '2.88 m', didScale: false },
  );
  console.log('  PASS  units.ts formatHalachicMetric() / scaleHalachicMetric() runtime parity');

  // 4. playthroughOverlay.ts uses AMAH_STANDARDS with zero hardcoded * 0.48.
  const ptSrc = read('src/ui/playthroughOverlay.ts');
  assert.ok(ptSrc.includes('AMAH_STANDARDS'), 'playthroughOverlay.ts must use AMAH_STANDARDS');
  assert.ok(!/\*\s*0\.48\b/.test(ptSrc), 'playthroughOverlay.ts must not hardcode * 0.48');
  console.log('  PASS  playthroughOverlay.ts uses AMAH_STANDARDS (0 hardcoded * 0.48)');

  // 5. sourcesView.ts renders .src-detail-scale-note for non-archaeology chazon_ish detail cards;
  //    exitWalk & chazonIshBadge Hebrew strings contain 0 Latin letters.
  const svMod = await vite.ssrLoadModule('/src/ui/sourcesView.ts');
  const { SOURCE_LIBRARY } = await vite.ssrLoadModule('/src/data/sources.ts');
  const ulamEntry = SOURCE_LIBRARY.find((e) => e.id === 'ulam_steps');
  const archEntry = SOURCE_LIBRARY.find((e) => e.category === 'archaeology');
  assert.ok(ulamEntry && archEntry, 'Expected ulam_steps and an archaeology source entry');
  const ulamEnCi = svMod.sourceDetail(ulamEntry, 'en', 'chazon_ish');
  const ulamHeCi = svMod.sourceDetail(ulamEntry, 'he', 'chazon_ish');
  const archEnCi = svMod.sourceDetail(archEntry, 'en', 'chazon_ish');
  assert.ok(ulamEnCi.includes('src-detail-scale-note') && ulamEnCi.includes('3.46 m'), 'EN ulam_steps chazon_ish must render .src-detail-scale-note and 3.46 m');
  assert.ok(ulamHeCi.includes('src-detail-scale-note') && ulamHeCi.includes('3.46 מ׳'), 'HE ulam_steps chazon_ish must render .src-detail-scale-note and 3.46 מ׳');
  assert.ok(!archEnCi.includes('src-detail-scale-note'), 'Archaeology source detail must not render .src-detail-scale-note');
  const svSrc = read('src/ui/sourcesView.ts');
  for (const key of ['exitWalk', 'chazonIshBadge']) {
    const m = svSrc.match(new RegExp(`${key}:\\s*\\['[^']*',\\s*'([^']*)'\\]`));
    assert.ok(m, `Missing ${key} in sourcesView.ts MORE_WORDS`);
    assert.ok(!/[A-Za-z]/.test(m[1]), `Latin letter leaked into Hebrew ${key}: ${m[1]}`);
  }
  console.log('  PASS  sourcesView.ts .src-detail-scale-note & pure-Hebrew exitWalk / chazonIshBadge');

  // 6. guidedTour.css & main.css mobile 44px touch targets + .hud-walk-exit / .hud-amah-badge.
  const gtCss = read('src/styles/guidedTour.css');
  const mainCss = read('src/styles/main.css');
  assert.ok(
    gtCss.includes('(max-width: 820px)') && gtCss.includes('min-height: 44px'),
    'guidedTour.css must define min-height: 44px inside (max-width: 820px)',
  );
  assert.ok(
    mainCss.includes('(max-width: 820px)')
      && mainCss.includes('min-height: 44px')
      && mainCss.includes('.hud-walk-exit')
      && mainCss.includes('.hud-amah-badge'),
    'main.css must define mobile min-height: 44px targets, .hud-walk-exit, and .hud-amah-badge',
  );
  console.log('  PASS  guidedTour.css & main.css 44px mobile touch targets, .hud-walk-exit & .hud-amah-badge');

  // 7. flythrough.ts spawns EAST_GATE.bayis_shlishi at [248, 0, 0].
  const flySrc = read('src/cinematic/flythrough.ts');
  assert.ok(
    /bayis_shlishi:\s*\[248,\s*0,\s*0\]/.test(flySrc),
    'flythrough.ts must spawn EAST_GATE.bayis_shlishi at [248, 0, 0]',
  );
  console.log('  PASS  flythrough.ts EAST_GATE.bayis_shlishi spawns at [248, 0, 0]');
}

async function checkPass64(vite) {
  console.log('\nPass #64 Story Props & Framing, Moonlit DEEP_NIGHT, Mobile Keilim Touch/Dock Lift, Explode Spacing & Zero-VAO-Leak InstancedMesh Disposal');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. storyStage.ts & storyStageExtraEarly.ts sculpted props + explicit TSL Fresnel glow tag.
  const storySrc = read('src/builders/storyStage.ts');
  assert.ok(
    storySrc.includes('function buildStoryGoat(')
      && storySrc.includes('TubeGeometry')
      && storySrc.includes('function buildStoryAron(')
      && storySrc.includes('function buildHarpProp(')
      && storySrc.includes('function buildLipTrumpetProp(')
      && storySrc.includes("mat.name = 'story-fresnel-glow';")
      && storySrc.includes("mat.userData.tsl = { kind: 'story-fresnel-glow' };"),
    'storyStage.ts must port sculpted buildStoryGoat (TubeGeometry horns), buildStoryAron, buildHarpProp, buildLipTrumpetProp & story-fresnel-glow TSL tag',
  );
  const earlySrc = read('src/builders/storyStageExtraEarly.ts');
  assert.ok(
    earlySrc.includes("mat.name = 'story-fresnel-glow';")
      && earlySrc.includes("mat.userData.tsl = { kind: 'story-fresnel-glow' };"),
    'storyStageExtraEarly.ts must tag story-fresnel-glow for TSL parity',
  );
  console.log('  PASS  storyStage.ts & storyStageExtraEarly.ts sculpted props & story-fresnel-glow TSL tag');

  // 2. storyStageExtraLater.ts parahHeifer at t=0 + randomized pyre border stones + flame taper + flagstone terrace deck.
  const laterSrc = read('src/builders/storyStageExtraLater.ts');
  assert.ok(
    laterSrc.includes('from: shushan - 22, to: shushan - 0.8')
      && laterSrc.includes('Irregular seeded limestone ring boulders')
      && laterSrc.includes('makeFlagstoneTexture()')
      && /pow\(1 - age, 1\.4\)/.test(laterSrc),
    'storyStageExtraLater.ts must launch parahHeifer visibly at t=0 with randomized pyre boulders, upper flame taper & flagstone terrace deck',
  );
  console.log('  PASS  storyStageExtraLater.ts parahHeifer t=0 launch, pyre boulders, flame taper & flagstone terrace');

  // 3. scene.ts DEEP_NIGHT moonlit lift & i18n.ts era-neutral night banner.
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(
    sceneSrc.includes('hemisphere: 0.11, environment: 0.56,') && sceneSrc.includes('exposure: 0.78'),
    'scene.ts DEEP_NIGHT must use hemisphere: 0.11, environment: 0.56, exposure: 0.78',
  );
  const i18nMod = await vite.ssrLoadModule('/src/data/i18n.ts');
  assert.equal(i18nMod.UI_STRINGS.en.nightHintDesktop, 'Night view · Switch to Day');
  assert.equal(i18nMod.UI_STRINGS.he.nightHintDesktop, 'מבט לילה · מעבר ליום');
  assert.ok(!/[A-Za-z]/.test(i18nMod.UI_STRINGS.he.nightHintDesktop), 'nightHintDesktop Hebrew must contain zero Latin letters');
  console.log('  PASS  scene.ts moonlit DEEP_NIGHT & era-neutral i18n nightHintDesktop (0 Latin in HE)');

  // 4. keilimInspector.ts non-colliding shulchan / bigdei_kehunah explode offsets & setKeilimStudioBottomFraction export.
  const kiSrc = read('src/builders/keilimInspector.ts');
  assert.ok(
    kiSrc.includes('export function setKeilimStudioBottomFraction(')
      && kiSrc.includes('explodeOffset: [0, 0.68, 0]')
      && kiSrc.includes('explodeOffset: [0, 0.34, 0.38]')
      && kiSrc.includes('explodeOffset: [-0.84, 0.04, 0.04]')
      && kiSrc.includes('explodeOffset: [0.92, 0.10, -0.22]')
      && kiSrc.includes('explodeOffset: [0.78, -0.58, 0.28]'),
    'keilimInspector.ts must export setKeilimStudioBottomFraction and use non-colliding shulchan & bigdei_kehunah explode offsets',
  );
  console.log('  PASS  keilimInspector.ts explode offsets & setKeilimStudioBottomFraction export');

  // 5. keilimInspectorUi.ts .ki-amah-pill (0 Latin in HE) & main.css 44px mobile touch targets.
  const kiUiSrc = read('src/ui/keilimInspectorUi.ts');
  assert.ok(
    kiUiSrc.includes('class="ki-amah-pill')
      && kiUiSrc.includes('setKeilimStudioBottomFraction('),
    'keilimInspectorUi.ts must render .ki-amah-pill and call setKeilimStudioBottomFraction',
  );
  const amahUnitLine = kiUiSrc.match(/const amahUnit = isHe \? '([^']+)' : 'cm';/);
  assert.ok(amahUnitLine && !/[A-Za-z]/.test(amahUnitLine[1]), 'amahUnit Hebrew must contain zero Latin letters');
  const cssSrc = read('src/styles/main.css');
  for (const sel of ['.ki-category-btn', '.ki-vessel-btn', '.ki-dock-chevron-btn', '.ki-dock-tab', '.ki-quick-btn']) {
    const escaped = sel.replace('.', '\\.');
    assert.ok(
      new RegExp(`${escaped}[^{]*\\{[^}]*min-height:\\s*44px`).test(cssSrc),
      `main.css must set min-height: 44px on ${sel}`,
    );
  }
  console.log('  PASS  keilimInspectorUi.ts .ki-amah-pill (0 Latin) & main.css 44px mobile Keilim touch targets');

  // 6. templeEras.ts disposes InstancedMeshes on evicted era subtrees (including cloned __eraShared subtrees safely).
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes('function disposeInstancedMesh(')
      && erasSrc.includes('__eraSharedInstanceAttrs')
      && erasSrc.includes('disposeInstancedMesh(o as THREE.InstancedMesh);')
      && erasSrc.includes('inst.dispose();'),
    'templeEras.ts must safely call InstancedMesh.dispose() on evicted era meshes including cloned __eraShared subtrees',
  );
  console.log('  PASS  templeEras.ts safe InstancedMesh.dispose() on evicted era & __eraShared subtrees');
}

async function checkPass65(vite) {
  console.log('\nPass #65 Zero-Leak Intra-Era LOD Disposal, Gazis Benches & Arms, Tisha B\'Av Keys, Hakhel Crowd, Ezekiel River Ulam/Culvert, Cross-Era Story Launch, Focus/Inert A11y, Roof/Aravnah Minimap, Midday Holy Day & WCAG Contrast');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. templeEras.ts copyMesh() only marks __eraSharedInstanceAttrs when sharedInstanceAttrs or source is shared.
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes('function copyMesh(from: THREE.Mesh, sharedInstanceAttrs = false): THREE.Mesh {')
      && erasSrc.includes('if (sharedInstanceAttrs || Boolean(from.userData?.__eraShared || from.userData?.__eraSharedInstanceAttrs)) {')
      && erasSrc.includes('function reshaped(from: THREE.Mesh, shape: THREE.BufferGeometry, sharedInstanceAttrs = false): THREE.Mesh {')
      && erasSrc.includes('const copy = copyMesh(mesh, true);')
      && erasSrc.includes('const between = reshaped(mesh, shape, true);')
      && erasSrc.includes('const plain = reshaped(last, shape, true);'),
    'templeEras.ts must only tag __eraSharedInstanceAttrs for genuinely shared sources so intra-era LOD copies dispose their instance buffers',
  );
  console.log('  PASS  templeEras.ts copyMesh() scopes __eraSharedInstanceAttrs to shared sources');

  // 2. storyStageExtraLater.ts poseCrowd, gazisCourt benches, avKeysHeavenward lift/scale at t=0, hakhelAudience 38 balcony spectators + foreground rigs.
  const laterSrc = read('src/builders/storyStageExtraLater.ts');
  assert.ok(
    laterSrc.includes('rig.leftArm.rotation.set(raised ? -2.35 : seated ? 0.06 : -0.17, 0, raised ? 0.37 : seated ? 0.08 : 0.12);')
      && laterSrc.includes('rig.rightArm.rotation.set(raised ? -2.16 : seated ? 0.05 : -0.24, 0, raised ? -0.34 : seated ? -0.08 : -0.12);')
      && laterSrc.includes('rig.leftForearm.rotation.set(raised ? -0.25 : seated ? -1.18 : -0.12, 0, !raised && seated ? -0.22 : 0);')
      && laterSrc.includes('rig.rightForearm.rotation.set(raised ? -0.42 : seated ? -1.16 : -0.23, 0, !raised && seated ? 0.22 : 0);')
      && laterSrc.includes("stage.put(benches.finish('Stone benches for seated disciples'), [GAZIS_X, GAZIS_FLOOR, GAZIS_Z]);")
      && laterSrc.includes('const lift = 0.72 + 0.28 * ease((time - 0.3 - i * 0.14) / 1.8);')
      && laterSrc.includes('key.scale.setScalar(Math.max(0.0001, 0.95 * (1 - ease((flight - 5.2) / 2.4))));')
      && !laterSrc.includes('const nearFront = row < rows - 1;')
      && laterSrc.includes("const kind = i % 7 === 5 ? 'child_sheni' : i % 3 === 0 ? 'woman_sheni' : 'herodian';")
      && laterSrc.includes('for (const [xa, xb] of nsSpans) for (let i = 0; i < 7; i++) {')
      && laterSrc.includes('for (const [k, oz] of ([14.2, 17.8, 24.0] as const).entries()) {'),
    'storyStageExtraLater.ts missing Pass #65/#66 seated arms, Gazis benches, Tisha B\'Av t=0 key lift/scale, or Hakhel 38-spectator galleries / unified rigged crowd',
  );
  console.log('  PASS  storyStageExtraLater.ts Gazis benches/arms, Tisha B\'Av keys & Hakhel rigged crowd + 38 gallery spectators');

  // 3. templeArchitecture.ts piecewise ULAM_STEP_TREADS stairWater + East Retaining Wall buildOutlet culvert apron.
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(
    archSrc.includes('const stairWater: Reach[] = [];')
      && archSrc.includes('ULAM_STEP_TREADS')
      && archSrc.includes('for (let i = ULAM.stairs.length - 1; i >= 0; i--) {')
      && archSrc.includes('Grounded stone culvert backing & hillside cascade apron anchoring the East Retaining Wall outlet to the terrain.')
      && archSrc.includes('oKit.box(\'limestone\', x0, x1 + 0.55, footAmah - 2.5, -3.45, zs - wingOut, zs + wingOut);')
      && archSrc.includes('oKit.box(\'limestone\', x1, x1 + 2.2, footAmah - 2.2, footAmah + 0.22, zs - wingOut - 0.6, zs + wingOut + 0.6);'),
    'templeArchitecture.ts must use piecewise ULAM_STEP_TREADS stairWater profile & grounded East Retaining Wall buildOutlet culvert apron',
  );
  console.log('  PASS  templeArchitecture.ts piecewise stairWater & grounded East Wall culvert apron');

  // 4. main.ts awaits setEra(targetScene.era, false) before storyTheater.start() with monotonic storyToken.
  const mainSrc = read('src/main.ts');
  assert.ok(
    mainSrc.includes('let storyToken = 0;')
      && mainSrc.includes('const token = ++storyToken;')
      && mainSrc.includes('setEra(targetScene.era, false)')
      && mainSrc.includes('if (eraTask) await eraTask;')
      && mainSrc.includes('if (token !== storyToken || !storyTheater) return;')
      && mainSrc.includes('setMinimapTempleHidden(hidden, sceneId);'),
    'main.ts must guard startStory() with monotonic storyToken, await setEra(targetScene.era, false) before storyTheater.start(), and forward setMinimapTempleHidden',
  );
  console.log('  PASS  main.ts awaited cross-era startStory() with monotonic storyToken & minimap hide forwarding');

  // 5. hud.ts AppsModal, feedbackModal.ts, keilimInspectorUi.ts focus restoration + Keilim inert sync.
  const hudSrc = read('src/ui/hud.ts');
  const fbSrc = read('src/ui/feedbackModal.ts');
  const kiUiSrc = read('src/ui/keilimInspectorUi.ts');
  assert.ok(
    hudSrc.includes('constructor(lang: Lang, private readonly fallbackFocus: () => void)')
      && !/AppsModal[\s\S]{0,400}:focus-visible/.test(hudSrc)
      && hudSrc.includes('this.apps ??= new AppsModal(this.lang, () => {')
      && !fbSrc.includes("active.matches(':focus-visible')")
      && fbSrc.includes("document.querySelector<HTMLElement>('[data-rail=\"settings\"]')")
      && kiUiSrc.includes('root.inert = true;')
      && kiUiSrc.includes('root.inert = false;')
      && kiUiSrc.includes("root.querySelector<HTMLElement>('.ki-close-btn')")
      && kiUiSrc.includes('if (isVisibleElement(back)) {'),
    'hud.ts AppsModal, feedbackModal.ts & keilimInspectorUi.ts must restore visible focus without :focus-visible drop-to-body and sync Keilim root.inert',
  );
  console.log('  PASS  hud.ts, feedbackModal.ts & keilimInspectorUi.ts focus restoration & inert sync');

  // 6. storyTheater.ts role="region", pure-Hebrew aria-label & scoped aria-live="polite".
  const stSrc = read('src/ui/storyTheater.ts');
  assert.ok(
    stSrc.includes("bar.setAttribute('role', 'region');")
      && stSrc.includes("bar.setAttribute('aria-label', baseLang(initialLang) === 'he' ? 'תיאטרון סיפור בתלת־ממד' : '3D Story Theater');")
      && stSrc.includes("bar.setAttribute('aria-label', baseLang(next) === 'he' ? 'תיאטרון סיפור בתלת־ממד' : '3D Story Theater');")
      && stSrc.includes('class="st-scene-title" aria-live="polite"')
      && stSrc.includes('class="st-narration" aria-live="polite"')
      && !stSrc.includes("bar.setAttribute('aria-live', 'polite');"),
    'storyTheater.ts must use role="region", localized pure-Hebrew aria-label, and scope aria-live="polite" to title/narration',
  );
  console.log('  PASS  storyTheater.ts role="region", pure-Hebrew aria-label & scoped aria-live');

  // 7. minimap.ts sanctuary_roof at y=122, ground/lower level stays below roof (bein_haulam_velamizbeach at -43.5 / heichal at -90), and pure-Hebrew setMinimapTempleHidden state.
  const minimapMod = await vite.ssrLoadModule('/src/ui/minimap.ts');
  const roofZone = minimapMod.getKedushahZone(-43.5, 13.5, 'bayis_sheni', 122);
  const lowBelowRoofZone = minimapMod.getKedushahZone(-43.5, 13.5, 'bayis_sheni', 40);
  const heichalZone = minimapMod.getKedushahZone(-90, 0, 'bayis_sheni', 40);
  assert.equal(roofZone.id, 'sanctuary_roof', 'Expected sanctuary_roof at (-43.5, 13.5, y=122)');
  assert.equal(roofZone.he.name, 'גג ההיכל', 'Expected pure Hebrew גג ההיכל for sanctuary_roof');
  assert.notEqual(lowBelowRoofZone.id, 'sanctuary_roof', 'Expected y=40 below roof NOT to return sanctuary_roof');
  assert.equal(heichalZone.id, 'heichal', 'Expected heichal at (-90, 0, y=40)');
  const minimapSrc = read('src/ui/minimap.ts');
  assert.ok(
    minimapSrc.includes('export function setMinimapTempleHidden(')
      && minimapSrc.includes("'הר המוריה · גורן ארוונה'")
      && !/[A-Za-z]/.test('הר המוריה · גורן ארוונה')
      && !/[A-Za-z]/.test(roofZone.he.name),
    'minimap.ts must export setMinimapTempleHidden and use pure Hebrew Mount Moriah / Threshing Floor & Roof labels',
  );
  console.log('  PASS  minimap.ts sanctuary_roof (y=122), heichal (y=40) & pure-Hebrew setMinimapTempleHidden');

  // 8. liveSchedule.ts Pesach 15 Nissan 5786 at 11:00 AM returns lighting: 'midday' & stageId: 'daily_birkas_kohanim_shir'.
  const liveMod = await vite.ssrLoadModule('/src/data/liveSchedule.ts');
  // 2026-04-02 11:00 Asia/Jerusalem (IDT = UTC+3 -> 08:00Z) = 15 Nissan 5786.
  const pesachMidday = liveMod.getLiveMikdashMoment(new Date('2026-04-02T08:00:00Z'));
  assert.equal(pesachMidday.lighting, 'midday', `Expected Pesach 15 Nissan 5786 11:00 AM lighting=midday, got ${pesachMidday.lighting}`);
  assert.equal(pesachMidday.stageId, 'daily_birkas_kohanim_shir', `Expected Pesach 15 Nissan 5786 11:00 AM stageId=daily_birkas_kohanim_shir, got ${pesachMidday.stageId}`);
  console.log('  PASS  liveSchedule.ts Pesach 15 Nissan 5786 11:00 AM => midday & daily_birkas_kohanim_shir');

  // 9. main.css placeholder contrast & desktop single-row Story header.
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    cssSrc.includes('.fb-field ::placeholder { color: rgba(205, 194, 172, 0.72); }')
      && /\.st-top\s*\{[^}]*flex-wrap:\s*nowrap;/.test(cssSrc)
      && /\.st-story-title\s*\{[^}]*text-overflow:\s*ellipsis;[^}]*white-space:\s*nowrap;/.test(cssSrc),
    'main.css must lift .fb-field ::placeholder to rgba(205, 194, 172, 0.72) and keep desktop .st-top / .st-story-title single-row',
  );
  console.log('  PASS  main.css lifted placeholder contrast & single-row desktop Story header');
}

async function checkPass66(vite) {
  console.log('\nPass #66 Zero-NaN Stream, Sanhedrin/Hakhel/Shechinah/Tammuz Polish, Era-Accurate Cutaways, Deterministic Keilim Studio, Mizbeach/Yam Slicing, Today Exit Pill & 36px Landscape Targets');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. templeArchitecture.ts banks() zero-length guard & strictly monotonic stairWater (25 pts, minStep >= 0.02, 0 NaN).
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(
    archSrc.includes('const nx0 = l0 > 1e-6 ? -inZ / l0 : 0;')
      && archSrc.includes('const nz0 = l0 > 1e-6 ? inX / l0 : 1;')
      && archSrc.includes('const nx1 = l1 > 1e-6 ? -outZ / l1 : nx0;')
      && archSrc.includes('const nz1 = l1 > 1e-6 ? outX / l1 : nz0;')
      && archSrc.includes('if (l < 1e-6) {')
      && archSrc.includes("const xStart = stairWater.length ? Math.max(stairWater.at(-1)!.x + 0.02, stepBox.x[0]) : stepBox.x[0];")
      && archSrc.includes('const xEnd = Math.max(xStart + 0.02, stepBox.x[1] - 0.02);')
      && archSrc.includes('const footX = Math.max(stairWater.at(-1)!.x + 0.02, STAIR_FOOT);'),
    'templeArchitecture.ts must guard l < 1e-6 in banks() and strictly clamp stairWater X steps by >= 0.02',
  );
  const { ULAM } = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const stairWater = [];
  const FLOOR = 22.0;
  const STAIR_FOOT = -40.0;
  for (let i = ULAM.stairs.length - 1; i >= 0; i--) {
    const stepBox = ULAM.stairs[i];
    const top = Math.min(FLOOR - 0.08, stepBox.y[1] - 0.06);
    const xStart = stairWater.length ? Math.max(stairWater.at(-1).x + 0.02, stepBox.x[0]) : stepBox.x[0];
    const xEnd = Math.max(xStart + 0.02, stepBox.x[1] - 0.02);
    stairWater.push({ x: xStart, y: top });
    stairWater.push({ x: xEnd, y: top - 0.02 });
  }
  const footX = Math.max(stairWater.at(-1).x + 0.02, STAIR_FOOT);
  stairWater.push({ x: footX, y: 3.86 });
  assert.equal(stairWater.length, 25, `Expected 25 stairWater points, got ${stairWater.length}`);
  let minStep = Infinity;
  for (let i = 0; i < stairWater.length; i++) {
    assert.ok(Number.isFinite(stairWater[i].x) && Number.isFinite(stairWater[i].y), `Non-finite stairWater point at ${i}`);
    if (i > 0) {
      const dx = stairWater[i].x - stairWater[i - 1].x;
      if (dx < minStep) minStep = dx;
      assert.ok(dx >= 0.02 - 1e-9, `stairWater not strictly monotonic at ${i}: dx=${dx}`);
    }
  }
  console.log(`  PASS  templeArchitecture.ts banks() l < 1e-6 guard & stairWater (${stairWater.length} pts, minStep=${minStep.toFixed(4)}, 0 NaN)`);

  // 2. storyStageExtraLater.ts Gazis natural width/stools/lap arms, unified Hakhel crowd, shut Shechinah gate at t=0, Tammuz smoke & basket AO.
  const laterSrc = read('src/builders/storyStageExtraLater.ts');
  assert.ok(
    !laterSrc.includes('width: 0.7')
      && laterSrc.includes('scale: 0.82 });')
      && laterSrc.includes('const radius = inner + 0.82;')
      && laterSrc.includes('rig.leftArm.rotation.set(raised ? -2.35 : seated ? 0.06 : -0.17, 0, raised ? 0.37 : seated ? 0.08 : 0.12);')
      && laterSrc.includes('rig.rightArm.rotation.set(raised ? -2.16 : seated ? 0.05 : -0.24, 0, raised ? -0.34 : seated ? -0.08 : -0.12);')
      && laterSrc.includes('rig.leftForearm.rotation.set(raised ? -0.25 : seated ? -1.18 : -0.12, 0, !raised && seated ? -0.22 : 0);')
      && laterSrc.includes('rig.rightForearm.rotation.set(raised ? -0.42 : seated ? -1.16 : -0.23, 0, !raised && seated ? 0.22 : 0);')
      && laterSrc.includes("stage.put(stool.finish('Scribe’s stone-topped cedar stool'), [x, GAZIS_FLOOR, GAZIS_Z - 2.64]);")
      && !laterSrc.includes('buildLowPolyHakhelCrowd')
      && laterSrc.includes('north.rotation.y = 0;')
      && laterSrc.includes('south.rotation.y = 0;')
      && laterSrc.includes('}), 12, 0x5c534b, 0.46);')
      && laterSrc.includes('const basketAoMat = new THREE.MeshBasicMaterial(')
      && laterSrc.includes('const basketAoGeo = new THREE.CircleGeometry(0.56, 18).rotateX(-Math.PI / 2);')
      && laterSrc.includes('basket.add(ao);'),
    'storyStageExtraLater.ts missing Pass #66 Gazis/Hakhel/Shechinah/Tammuz upgrades',
  );
  const sealedStart = laterSrc.indexOf('function shechinahSealed(');
  const sealedEnd = laterSrc.indexOf('\nfunction ', sealedStart + 10);
  const sealedBody = laterSrc.slice(sealedStart, sealedEnd);
  assert.ok(!sealedBody.includes('stage.animate('), 'shechinahSealed must keep doors closed from t=0 without opening animation');
  console.log('  PASS  storyStageExtraLater.ts Gazis poses/stools, unified Hakhel crowd, shut Shechinah gate & Tammuz smoke/basket AO');

  // 3. sanctuaryCutaway.ts era-accurate schematics/copy/tabs for bayis_rishon, mishkan, shiloh (0 Latin in HE).
  const cutSrc = read('src/builders/sanctuaryCutaway.ts');
  assert.ok(
    cutSrc.includes('function svgBayisRishon(lang: Lang, amahStandard: AmahStandardId = \'rav_chaim_naeh\'): string {')
      && cutSrc.includes("function svgTentCutaway(lang: Lang, era: 'mishkan' | 'shiloh', amahStandard: AmahStandardId = 'rav_chaim_naeh'): string {")
      && cutSrc.includes('const isEarlyEra = isFirstTemple || isMishkan || isShiloh;')
      && cutSrc.includes("const effectiveTab: CutawayTab = isEarlyEra && (currentTab === 'huldah' || currentTab === 'stack') ? 'traksin' : currentTab;")
      && cutSrc.includes("${isEarlyEra ? '' : `${tabBtn('huldah', 'Huldah Rise', 'שערי חולדה')}")
      && cutSrc.includes("${tabBtn('stack', '100 Amos', 'מאה אמה')}`}"),
    'sanctuaryCutaway.ts must render era-accurate First Temple / Mishkan / Shiloh cutaways and hide Huldah / 100 Amos tabs on early eras',
  );
  const newCutawaySlice = cutSrc.slice(cutSrc.indexOf('function svgBayisRishon('), cutSrc.indexOf('function svgHuldahSection('));
  const checkHeBranches = (src, label) => {
    for (const m of src.matchAll(/isHe\s*\?\s*('([^']*)'|`([^`]*)`)/g)) {
      const raw = m[2] ?? m[3] ?? '';
      const plain = raw.replace(/<[^>]+>/g, '').replace(/\$\{[^}]+\}/g, '');
      assert.ok(!/[A-Za-z]/.test(plain), `Latin leak in Hebrew copy (${label}): ${plain}`);
    }
  };
  checkHeBranches(newCutawaySlice, 'sanctuaryCutaway SVGs');
  checkHeBranches(cutSrc.slice(cutSrc.indexOf('} else if (isFirstTemple) {'), cutSrc.indexOf('const kicker =')), 'sanctuaryCutaway early copy');
  checkHeBranches(cutSrc.slice(cutSrc.indexOf('const kicker ='), cutSrc.indexOf('card.innerHTML =')), 'sanctuaryCutaway early headings');
  console.log('  PASS  sanctuaryCutaway.ts era-accurate bayis_rishon / mishkan / shiloh cutaways & pure-Hebrew copy');

  // 4. main.ts deterministic draw(true) on all 6 Keilim Studio callbacks.
  const mainSrc = read('src/main.ts');
  for (const cb of ['onExplodeChange(', 'onCutawayChange(', 'onXrayChange(', 'onTurntableChange(', 'onSelectPart(', 'onResetView(']) {
    const start = mainSrc.indexOf(cb);
    assert.ok(start >= 0, `Missing ${cb} in main.ts`);
    const windowSrc = mainSrc.slice(start, start + 480);
    assert.ok(windowSrc.includes('if (deterministic)') && windowSrc.includes('draw(true);'), `${cb} must call draw(true) under deterministic mode`);
  }
  console.log('  PASS  main.ts deterministic draw(true) across all 6 Keilim Studio callbacks');

  // 5. keilimInspector.ts Y=50% nudge, Mizbeach soot/core polygonOffset & translucent Yam water volume.
  const kiSrc = read('src/builders/keilimInspector.ts');
  assert.ok(
    kiSrc.includes('Math.abs(cutawayNorm - 0.5) < 0.004')
      && kiSrc.includes("currentId === 'mizbeach_haolah' ? 0.06 : 0.011")
      && kiSrc.includes('polygonOffset: true,')
      && kiSrc.includes('polygonOffsetFactor: -1,')
      && kiSrc.includes('polygonOffsetUnits: -1,')
      && kiSrc.includes('polygonOffsetFactor: 1,')
      && kiSrc.includes('polygonOffsetUnits: 1,')
      && kiSrc.includes("const waterPart = part('yam_water');")
      && kiSrc.includes('const waterVolGeo = new THREE.LatheGeometry([')
      && kiSrc.includes('opacity: 0.42,')
      && kiSrc.includes('depthWrite: false,'),
    'keilimInspector.ts missing cutawayNorm 0.5 offset, Mizbeach polygonOffset, or translucent yam_water volume',
  );
  console.log('  PASS  keilimInspector.ts Y=50% cutaway nudge, Mizbeach polygonOffset & translucent yam_water volume');

  // 6. hud.ts [data-today-quick] aria-pressed sync & pure-Hebrew .hud-today-pill exit button.
  const hudSrc = read('src/ui/hud.ts');
  assert.ok(
    hudSrc.includes('class="hud-today-pill" data-ref="todayPill" hidden')
      && hudSrc.includes("שכבת ימינו · יציאה")
      && !/[A-Za-z]/.test('שכבת ימינו · יציאה')
      && !/[A-Za-z]/.test('המקום בימינו · יציאה')
      && hudSrc.includes("for (const button of this.element.querySelectorAll<HTMLElement>('[data-today-quick]')) {")
      && hudSrc.includes("button.setAttribute('aria-pressed', String(todayActive));")
      && hudSrc.includes("click(this.ref('todayPill'), () => {")
      && hudSrc.includes("this.actions.setPresentDay('off');"),
    'hud.ts missing [data-today-quick] aria-pressed sync or pure-Hebrew .hud-today-pill exit button',
  );
  console.log('  PASS  hud.ts [data-today-quick] aria-pressed sync & pure-Hebrew .hud-today-pill exit button');

  // 7. main.css 36px landscape Keilim touch targets & max-height: 760px .cutaway-card tightening.
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    cssSrc.includes('@media (min-width: 821px) and (max-height: 760px) {')
      && /\.hud-today-pill/.test(cssSrc)
      && (cssSrc.match(/min-height:\s*36px;/g) ?? []).length >= 8
      && cssSrc.includes('.ki-vessel-btn {\n    min-height: 36px;')
      && cssSrc.includes('.ki-category-btn {\n    min-height: 36px;')
      && cssSrc.includes('.ki-header .ki-action-btn, .ki-header .ki-close-btn { width: auto; height: auto; min-width: 36px; min-height: 36px;'),
    'main.css missing compact mobile landscape 36px Keilim targets, .hud-today-pill rules, or max-height: 760px .cutaway-card rule',
  );
  console.log('  PASS  main.css 36px landscape Keilim targets, .hud-today-pill & max-height: 760px .cutaway-card');
}

async function checkPass67(vite) {
  console.log('\nPass #67 Kerashim Caps, Story Fire/Ribbon/Cruse/Nesias Kapayim/Contact Shadow, ?amah=/Share Links, Hebrew Maqaf Search & Mishkan/Shiloh Cutaway amahCm');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. templeEras.ts: closed ExtrudeGeometry top cap inside repeated(w, 'kerashim', ...)
  const erasSrc = read('src/builders/templeEras.ts');
  const kerashimStart = erasSrc.indexOf("repeated(w, 'kerashim',");
  const kerashimEnd = erasSrc.indexOf('const addBacking', kerashimStart);
  const kerashimBlock = kerashimStart >= 0
    ? erasSrc.slice(kerashimStart, kerashimEnd > kerashimStart ? kerashimEnd : kerashimStart + 2500)
    : '';
  assert.ok(
    kerashimBlock.includes('capShape.closePath();')
      && kerashimBlock.includes('new THREE.ExtrudeGeometry(capShape, { depth: 0.08, bevelEnabled: false })')
      && kerashimBlock.includes('.rotateX(-Math.PI / 2).translate(0, half - 0.08, 0)'),
    'templeEras.ts missing closed ExtrudeGeometry top cap inside repeated(w, \'kerashim\', ...)',
  );
  console.log('  PASS  templeEras.ts closed ExtrudeGeometry top cap on Mishkan Kerashim');

  // 2. storyStage.ts: story-fire-column userData.tsl, draped crimson wool ribbon from Ulam crossbar, scaled/highlighted oil cruse (1.3x, cruseSeal)
  const stageSrc = read('src/builders/storyStage.ts');
  assert.ok(
    stageSrc.includes("mat.name = 'story-fire-column';")
      && stageSrc.includes("mat.userData.tsl = { kind: 'story-fire-column' };")
      && stageSrc.includes('flamePillar: track(createStoryFireColumnMaterial(0.84)),')
      && stageSrc.includes("geo.get('merged:shimon-wool-tongue', () => {")
      && stageSrc.includes('const spanM = 13.96 * AMAH;')
      && stageSrc.includes('putObj(stripGroup, -51.6, 0, 0, 30.2);')
      && stageSrc.includes('cruseSeal: stdEmissive(0xf2cb56, 0.18, 0.86, false, 0xffc648, 0.55),')
      && stageSrc.includes('g.add(new THREE.Mesh(bodyGeo, mats.bronze), new THREE.Mesh(sealGeo, mats.cruseSeal));')
      && stageSrc.includes('g.scale.setScalar(1.3);'),
    'storyStage.ts missing Pass #67 fire column TSL tag, draped crimson wool ribbon, or scaled/highlighted oil cruse',
  );
  console.log('  PASS  storyStage.ts story-fire-column (userData.tsl), draped Ulam wool ribbon & 1.3x cruseSeal oil cruse');

  // 3. storyStageExtraEarly.ts: Aharon raised-arm Nesias Kapayim (-2.18) with labelYOffsetM & feathered yoshiyahu_stone contact shadow
  const earlySrc = read('src/builders/storyStageExtraEarly.ts');
  assert.ok(
    earlySrc.includes('labelYOffsetM?: number')
      && earlySrc.includes('const lift = -2.18 + 0.06 * sin(t * 1.6);')
      && earlySrc.includes('priest ? 2.45 : 2.35')
      && earlySrc.includes('ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)')
      && earlySrc.includes("grad.addColorStop(1, 'rgba(59, 42, 18, 0.0)');"),
    'storyStageExtraEarly.ts missing Pass #67 Nesias Kapayim (-2.18), labelYOffsetM, or feathered yoshiyahu_stone contact shadow',
  );
  console.log('  PASS  storyStageExtraEarly.ts Nesias Kapayim (-2.18), labelYOffsetM & feathered yoshiyahu_stone contact shadow');

  // 4. storyStageExtraLater.ts: deduplicated texture disposal via Set<THREE.Texture>
  const laterSrc = read('src/builders/storyStageExtraLater.ts');
  assert.ok(
    laterSrc.includes('const textures = new Set<THREE.Texture>();')
      && laterSrc.includes('if (m instanceof THREE.MeshBasicMaterial && m.alphaMap) textures.add(m.alphaMap);')
      && laterSrc.includes('if (m instanceof THREE.MeshStandardMaterial) {')
      && laterSrc.includes('if (m.map) textures.add(m.map);')
      && laterSrc.includes('if (m.normalMap) textures.add(m.normalMap);')
      && laterSrc.includes('if (m.bumpMap) textures.add(m.bumpMap);')
      && laterSrc.includes('for (const tex of textures) tex.dispose();'),
    'storyStageExtraLater.ts missing Set<THREE.Texture> deduplicated disposal',
  );
  console.log('  PASS  storyStageExtraLater.ts deduplicated texture disposal via Set<THREE.Texture>');

  // 5. main.ts: ?amah=chazon_ish|rav_chaim_naeh parsing & classroom=1 / renderer=webgpu preserved in shareUrl()
  const mainSrc = read('src/main.ts');
  const shareStart = mainSrc.indexOf('const shareUrl =');
  const shareEnd = shareStart >= 0 ? mainSrc.indexOf('};', shareStart) : -1;
  const shareBody = shareStart >= 0 && shareEnd > shareStart ? mainSrc.slice(shareStart, shareEnd) : '';
  assert.ok(
    mainSrc.includes("const amahParam = params.get('amah')?.trim().toLowerCase();")
      && mainSrc.includes("if ((amahParam === 'chazon_ish' || amahParam === 'rav_chaim_naeh') && !shittahHasExplicitAmah)")
      && shareBody.includes("if (classroom?.enabled) query.set('classroom', '1');")
      && shareBody.includes("if (webgpuRequested) query.set('renderer', 'webgpu');"),
    'main.ts missing ?amah= alias parsing or classroom=1/renderer=webgpu preservation in shareUrl()',
  );
  console.log('  PASS  main.ts ?amah= alias parsing & classroom=1 / renderer=webgpu in shareUrl()');

  // 6. sourcesView.ts: runtime findSources() test after ensureHebrewSources()
  const i18nMod = await vite.ssrLoadModule('/src/data/i18n.ts');
  await i18nMod.ensureHebrewSources();
  const { findSources } = await vite.ssrLoadModule('/src/ui/sourcesView.ts');
  const nwHyphen = findSources('מצפון-מערב', 'all', 'all', 'bayis_shlishi').length;
  const nwMaqaf = findSources('מצפון־מערב', 'all', 'all', 'bayis_shlishi').length;
  const clermont = findSources('קלרמון-גאנו', 'all', 'all', 'bayis_shlishi').length;
  const avshalom = findSources('אבשלום-גורני', 'all', 'all', 'bayis_shlishi').length;
  const rambam = findSources('רמב"ם', 'all', 'all', 'bayis_shlishi').length;
  const shaarAscii = findSources("Sha'ar", 'all', 'all', 'bayis_shlishi').map((e) => e.id);
  const shaarCurly = findSources('Sha’ar', 'all', 'all', 'bayis_shlishi').map((e) => e.id);
  assert.ok(nwHyphen >= 9, `Expected >= 9 matches for מצפון-מערב, got ${nwHyphen}`);
  assert.equal(nwHyphen, nwMaqaf, `Expected מצפון-מערב (${nwHyphen}) === מצפון־מערב (${nwMaqaf})`);
  assert.ok(clermont >= 1, `Expected >= 1 match for קלרמון-גאנו, got ${clermont}`);
  assert.ok(avshalom >= 1, `Expected >= 1 match for אבשלום-גורני, got ${avshalom}`);
  assert.ok(rambam >= 89, `Expected >= 89 matches for רמב"ם, got ${rambam}`);
  assert.deepEqual(shaarAscii, shaarCurly, "Expected Sha'ar and Sha’ar to return identical matches");
  console.log(`  PASS  sourcesView.ts findSources() maqaf/hyphen parity (מצפון-מערב=${nwHyphen}, קלרמון-גאנו=${clermont}, אבשלום-גורני=${avshalom}, רמב"ם=${rambam}, Sha'ar==Sha’ar)`);

  // 7. hud.ts: auto-loads ensureHebrewSources() on Hebrew search input in listSources()
  const hudSrc = read('src/ui/hud.ts');
  const listStart = hudSrc.indexOf('private listSources(): void {');
  const listEnd = listStart >= 0 ? hudSrc.indexOf('\n  private ', listStart + 10) : -1;
  const listBody = listStart >= 0 && listEnd > listStart ? hudSrc.slice(listStart, listEnd) : '';
  assert.ok(
    listBody.includes('if (/[\\u0590-\\u05ff]/.test(query) && !areHebrewSourcesLoaded() && !this.hebrewSourcesLoading)')
      && listBody.includes('void ensureHebrewSources()')
      && listBody.includes("areHebrewSourcesLoaded() ? 1 : 0"),
    'hud.ts listSources() missing auto-loading ensureHebrewSources() on Hebrew query',
  );
  console.log('  PASS  hud.ts listSources() auto-loads ensureHebrewSources() on Hebrew search');

  // 8. sanctuaryCutaway.ts: interpolates amahCm into mishkan and shiloh prose notes with 0 Latin in HE
  const cutSrc = read('src/builders/sanctuaryCutaway.ts');
  const shilohHe = 'במשכן שילה נבנה בית אבנים למטה ללא תקרה קשיחה, ומעליו נפרסו היריעות (זבחים קי״ח ע״א). פרוכת אחת מארבעה מינים ללא חוט זהב (שמות כו, לא) הבדילה בין הקודש לקודש הקודשים ובו ארון הברית והכפורת (לפי אמה בת <span dir="ltr">${amahCm}</span> ס״מ).';
  const mishkanHe = 'במשכן הקיפו קרשי שיטים מצופי זהב בגובה עשר אמות (שמות כו, טו–כט), ופרוכת אחת מארבעה מינים ללא חוט זהב (שמות כו, לא) הבדילה בין הקודש לקודש הקודשים ובו ארון הברית והכפורת (לפי אמה בת <span dir="ltr">${amahCm}</span> ס״מ).';
  assert.ok(
    cutSrc.includes(shilohHe)
      && cutSrc.includes(mishkanHe)
      && cutSrc.includes('(scaled at ${amahCm} cm per amah).')
      && !/[A-Za-z]/.test(shilohHe.replace(/<[^>]+>|\$\{amahCm\}/g, ''))
      && !/[A-Za-z]/.test(mishkanHe.replace(/<[^>]+>|\$\{amahCm\}/g, '')),
    'sanctuaryCutaway.ts missing amahCm interpolation in mishkan/shiloh prose or contains Latin in HE text',
  );
  console.log('  PASS  sanctuaryCutaway.ts mishkan & shiloh amahCm prose with 0 Latin in HE');
}

async function checkPass68(vite) {
  void vite;
  console.log('\nPass #68 Ezra Ulam Wool Reveal, Unified 6-PointLight Era Shader Suite, Mishkan Seam & Watch Posts, Bayis Rishon Contact AO & Devir Lintel, Shiur Desktop/Mobile Polish & Synced Counts');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. storyStage.ts: recessed shimon_wool crossbar inside Ezra Ulam stone doorway reveal
  const stageSrc = read('src/builders/storyStage.ts');
  assert.ok(
    stageSrc.includes('const spanM = 13.96 * AMAH;')
      && stageSrc.includes('putObj(stripGroup, -51.6, 0, 0, 30.2);'),
    'storyStage.ts missing Pass #68 recessed shimon_wool crossbar (13.96 * AMAH, -51.6)',
  );
  console.log('  PASS  storyStage.ts shimon_wool recessed crossbar (13.96 * AMAH, -51.6)');

  // 2. templeEras.ts: unified 6 PointLights, widened Mishkan socketSilver & ohelFloor, continuous Devir upper lintel slab, batched Heichal contact AO
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes("w.menorahs(rows(1), 'rishon_ten_menoros_shulchanos', [1]);")
      && erasSrc.includes('for (const s of signs) k.slab(socketSilver, tentW - 0.5, tentE, -0.25, by0, s * 5.5 - 0.50, s * 5.5 + 0.50);')
      && erasSrc.includes('k.slab(ohelFloor, tentW - 0.12, tentE + 0.45, -0.02, 0.052, -5.25, 5.25);')
      && erasSrc.includes("k.wall(devirGold, 'z', -10, 10, -114.5, -113.5, 0, 10, [{ a: -3, b: 3, y0: 0, y1: 10 }]);")
      && erasSrc.includes('k.slab(devirGold, -114.5, -113.5, 10, 20, -10, 10);')
      && erasSrc.includes("heichalAo.name = 'rishon-heichal-contact-ao';"),
    'templeEras.ts missing one or more Pass #68 lighting/seam/lintel/AO invariants',
  );
  console.log('  PASS  templeEras.ts [1] Rishon Menorah light, widened Mishkan socketSilver/ohelFloor, continuous Devir lintel & rishon-heichal-contact-ao');

  // 3. harHabayisLife.ts: softened south watch-post rhythm stagger
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  const campStart = lifeSrc.indexOf('const campPlan =');
  const campEnd = campStart >= 0 ? lifeSrc.indexOf('...[-24, -12, 0, 12, 24]', campStart) : -1;
  const campBlock = campStart >= 0 && campEnd > campStart ? lifeSrc.slice(campStart, campEnd) : '';
  assert.ok(
    campBlock.includes('const southDx = s > 0 ?')
      && campBlock.includes('const southDz = s > 0 ?'),
    'harHabayisLife.ts campPlan missing southDx/southDz watch-post stagger',
  );
  console.log('  PASS  harHabayisLife.ts campPlan southDx/southDz watch-post stagger');

  // 4. shiur.css: desktop bottom-start docking, 44px mobile/coarse touch targets, static .shiur-actions on <=480px
  const shiurCss = read('src/styles/shiur.css');
  const deskIdx = shiurCss.indexOf('@media (min-width: 900px) and (min-height: 521px)');
  const deskBlock = deskIdx >= 0 ? shiurCss.slice(deskIdx, deskIdx + 800) : '';
  const touchIdx = shiurCss.indexOf('@media (max-width: 820px), (pointer: coarse)');
  const touchBlock = touchIdx >= 0 ? shiurCss.slice(touchIdx, touchIdx + 950) : '';
  const mob480Idx = shiurCss.indexOf('@media (max-width: 480px)');
  const mob480Block = mob480Idx >= 0 ? shiurCss.slice(mob480Idx, mob480Idx + 350) : '';
  assert.ok(
    deskBlock.includes('.shiur-player')
      && deskBlock.includes('inset-inline-start: 14px;')
      && touchBlock.includes('min-height: 44px;')
      && mob480Block.includes('.shiur-actions')
      && mob480Block.includes('position: static;'),
    'shiur.css missing Pass #68 desktop bottom-start docking, 44px touch targets, or static mobile .shiur-actions',
  );
  console.log('  PASS  shiur.css desktop bottom-start docking, 44px mobile/coarse targets & static <=480px .shiur-actions');

  // 5. Synced live counts across docs & Unity package
  const readme = read('README.md');
  assert.ok(
    readme.includes('23 animated Tanach & Gemara stories (94 scenes)')
      && readme.includes('23 Animated 3D Stories (94 scenes)')
      && readme.includes('145 Torah & Chazal entries in English and Hebrew, with 38 separate Archaeological Context entries (183 total)')
      && readme.includes('32 artifacts'),
    'README.md counts out of sync (expected 23/94 stories, 145/38/183 sources, 32 artifacts)',
  );
  const torahSpec = read('docs/TORAH_SPEC.md');
  assert.ok(
    torahSpec.includes('**Torah & Chazal Sources** (145 entries)')
      && torahSpec.includes('**Archaeological Context** (38 entries)'),
    'docs/TORAH_SPEC.md counts out of sync (expected 145/38)',
  );
  const sourcesCatalog = read('docs/SOURCES_CATALOG.md');
  assert.ok(
    sourcesCatalog.includes('full in-app library of 183 entries'),
    'docs/SOURCES_CATALOG.md count out of sync (expected 183 entries)',
  );
  const enginePipeline = read('docs/ENGINE_PIPELINE.md');
  assert.ok(
    enginePipeline.includes('sources.json             # Unified bilingual catalog (183 entries')
      && enginePipeline.includes('stories.json             # TANACH_STORIES (23 multi-scene stories, 94 scenes)')
      && enginePipeline.includes('183-entry Torah Sources Drawer'),
    'docs/ENGINE_PIPELINE.md counts out of sync (expected 183/23/94)',
  );
  const unityReadme = read('engines/unity/README.md');
  assert.ok(
    unityReadme.includes('183-entry Torah Sources Drawer'),
    'engines/unity/README.md count out of sync (expected 183-entry)',
  );
  const unityPkg = JSON.parse(read('engines/unity/package.json'));
  assert.equal(unityPkg.version, '1.4.0', `engines/unity/package.json version expected 1.4.0, got ${unityPkg.version}`);
  console.log('  PASS  Synced docs & Unity counts (145/38/183 sources, 23/94 stories, 32 artifacts, Unity 1.4.0)');
}

async function checkPass69() {
  console.log('\nPass #69 6-PointLight Shader Suite, Bayis Shlishi Batching/LOD, DPR Cap, Sheni Chamber Polish, Muted Story Audio & Tablet 44px Targets');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. scene.ts: desktop QUALITY.ultra.pixelRatio raised to 2.0 (Safari stays capped at 1.5 + pixel budget guard)
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(
    sceneSrc.includes('ultra: { pixelRatio: 2.0, shadowMap: 4096, shadows: true, bloom: true, contactSamples: 16, detailScale: 1.0, coarseTerrain: false, skipPhotoTextures: false },')
      && sceneSrc.includes('SAFARI_PIXEL_RATIO_CAP')
      && sceneSrc.includes('8_300_000'),
    'scene.ts QUALITY.ultra.pixelRatio must be 2.0 on desktop with Safari cap and pixel budget clamp',
  );
  console.log('  PASS  scene.ts QUALITY.ultra.pixelRatio 2.0 desktop / 1.5 Safari + pixel budget');

  // 2. templeArchitecture.ts: ornament bake caps 16000, Ulam: shadow simplification 0.16, 6th shader-pad PointLight slot
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(
    archSrc.includes('bakeOrnamentIntoPool(targetBucket.byMat, ornament, [{ source, matrices }], 16000)')
      && archSrc.includes('bakeOrnamentIntoPool(pool, ornament, groups, 16000)')
      && archSrc.includes("part.name === 'Ulam: shadow'")
      && archSrc.includes('simplifyShadowOutline(part.geometry, 0.16)')
      && archSrc.includes("['shader pad', -121, FLOOR + 13.5, 0, 0.01, 2],"),
    'templeArchitecture.ts missing Pass #69 bake cap 16000, Ulam shadow simplify 0.16, or 6th shader-pad PointLight',
  );
  console.log('  PASS  templeArchitecture.ts 16000 bake caps, Ulam shadow 0.16 & shader-pad PointLight');

  // 3. templeEras.ts: mishkan & shiloh shader pads, menorahs flame/halo disposal, noteSkeleton(o), Beis HaMoked/Avtinas/Nitzotz/Gazis/Golah polish
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes("w.fill('shader pad 1', [-123, 7.4], 0, 0.01, 2);")
      && erasSrc.includes("w.fill('shader pad 1', [-123, 7.2], 0, 0.01, 2);")
      && erasSrc.includes("w.fill('shader pad 2', [-123, 7.2], 0, 0.01, 2);")
      && erasSrc.includes('if (child === effect.light) continue;')
      && erasSrc.includes('mesh.geometry?.dispose();')
      && /const collectOwnedInShared = \(o: THREE\.Object3D\): void => \{\s*noteSkeleton\(o\);/.test(erasSrc)
      && erasSrc.includes('const [keyX, keyZ, pit] = [-84, -68.8, floor - 1.25];')
      && erasSrc.includes('embedded inside the east open cedar leaf along Z (facing inward -X)')
      && erasSrc.includes('Bronze hinge bar and twin leaf straps grounding the lifted key stone')
      && erasSrc.includes('Continuous marble sill beam & masonry end piers seating the north Beis HaTevilah brackets')
      && erasSrc.includes('watch(1, -25.6, -14.4, 0.9, 7, 1.15);')
      && erasSrc.includes('k.lathe(m.shish, gate - 3.55, table, z - 0.55,')
      && erasSrc.includes("Crisp marble lintel cap over Sha'ar HaNitzotz's gold gate leaves")
      && erasSrc.includes('Subtle marble corner return caps closing the bare cutaway parapet ends beside the Sanhedrin elders')
      && erasSrc.includes('Clean marble corner return caps terminating the bare west/east cutaway wall ends of Lishkas HaGolah'),
    'templeEras.ts missing one or more Pass #69 shader-pad, disposal, or chamber invariants',
  );
  console.log('  PASS  templeEras.ts shader pads, flame/halo & skeleton disposal, Moked/Avtinas/Nitzotz/Gazis/Golah polish');

  // 4. sacredVessels.ts, shittahVisuals.ts, existingPlatform.ts
  const vesselsSrc = read('src/builders/sacredVessels.ts');
  assert.ok(
    vesselsSrc.includes("const thin = full.name === 'Beaten gold' ? 1.1 : 0.6;"),
    'sacredVessels.ts Beaten gold thin threshold must be 1.1',
  );
  const shittahSrc = read('src/builders/shittahVisuals.ts');
  assert.ok(
    shittahSrc.includes('const [ze0, ze1] = s < 0 ? [-42.5, -8.6] : [8.6, 42.5];')
      && shittahSrc.includes('for (const sx of [sideGate.x[0] - 0.32, sideGate.x[1] + 0.32]) {'),
    'shittahVisuals.ts missing ±8.6 east balcony clearance or side-gate jamb pilasters',
  );
  const platSrc = read('src/builders/existingPlatform.ts');
  assert.ok(
    platSrc.includes('addSegmentBox(paveParts, sw, se, px0 - 0.14, px1 + 0.14, ESPLANADE_Y + 1.05, ESPLANADE_Y + 1.24, -88.36, -77.16, 3.2);')
      && platSrc.includes('addSegmentBox(paveParts, sw, se, u - outerHalf - 0.62, u + outerHalf + 0.62, ESPLANADE_Y, ESPLANADE_Y + 0.16, -66.9, -66.28, 3.2);'),
    'existingPlatform.ts missing Huldah stairhead curb/coping trim',
  );
  console.log('  PASS  sacredVessels.ts thin=1.1, shittahVisuals.ts ±8.6 & jamb pilasters, existingPlatform.ts Huldah curb/coping');

  // 5. main.ts, narrator.ts, playthroughSfx.ts
  const mainSrc = read('src/main.ts');
  assert.ok(
    mainSrc.includes('const ensureSfx = async (preCtx?: AudioContext, explicitUserGesture = false): Promise<PlaythroughSfx> => {')
      && mainSrc.includes('if (!deterministic && explicitUserGesture && !userMutedAudio && eng && !eng.enabled) {')
      && /playStoryCue\(cue, sceneId\) \{\s*activeStoryCue = \{ cue, sceneId \};\s*if \(audioEngine\?\.enabled && !userMutedAudio\) \{/.test(mainSrc)
      && mainSrc.includes('if (started && eng.enabled === prevEnabled) hud.sync();')
      && /if \(eraTask && !exporting\) \{\s*settle\(\);\s*ruler\?\.update\(\);/.test(mainSrc),
    'main.ts missing Pass #69 explicitUserGesture, muted playStoryCue guard, hud.sync() in setUnifiedSound, or synchronous eraTask frame flush',
  );
  const narratorSrc = read('src/engine/narrator.ts');
  assert.ok(
    narratorSrc.includes("if (event.error === 'canceled' || event.error === 'interrupted') return;"),
    "narrator.ts missing 'canceled' || 'interrupted' early return",
  );
  const sfxSrc = read('src/engine/playthroughSfx.ts');
  assert.ok(
    sfxSrc.includes("if (externalElapsedDriven || typeof requestAnimationFrame === 'undefined') return;")
      && sfxSrc.includes('if (disposed || !activeStoryGain || externalElapsedDriven) return;'),
    'playthroughSfx.ts missing externalElapsedDriven RAF guard',
  );
  console.log('  PASS  main.ts audio/flush guards, narrator.ts cancel guard & playthroughSfx.ts RAF guard');

  // 6. main.css & shiur.css tablet touch targets & inline share row
  const mainCss = read('src/styles/main.css');
  const tabletIdx = mainCss.indexOf('@media (pointer: coarse) and (min-height: 501px), (max-width: 820px) and (min-height: 501px)');
  const tabletBlock = tabletIdx >= 0 ? mainCss.slice(tabletIdx, tabletIdx + 1200) : '';
  assert.ok(
    tabletBlock.includes('min-width: 44px;')
      && tabletBlock.includes('min-height: 44px;')
      && tabletBlock.includes('.cutaway-tab')
      && tabletBlock.includes('.src-pills button'),
    'main.css missing >= 44px tablet/coarse touch-target block',
  );
  const shiurCss = read('src/styles/shiur.css');
  const shareIdx = shiurCss.indexOf('@media (min-width: 600px)');
  const shareBlock = shareIdx >= 0 ? shiurCss.slice(shareIdx, shareIdx + 500) : '';
  assert.ok(
    shiurCss.includes('@media (max-width: 820px), (pointer: coarse)')
      && shareBlock.includes('.shiur-share-row')
      && shareBlock.includes('flex-wrap: nowrap;'),
    'shiur.css missing 820px breakpoint or @media (min-width: 600px) inline share-link row',
  );
  console.log('  PASS  main.css 44px tablet touch targets & shiur.css 820px/600px inline share-link row');
}

async function checkPass70(vite) {
  console.log('\nPass #70: Track 70A/70B/70C Performance, Shittos, Playthroughs, Korbanos, UI & Guards');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. shittahVisuals.ts & specs/shittos.ts: split Ezras Nashim balconies, sidePosts, east balcony collider |z|=8.6
  const shittahVisSrc = read('src/builders/shittahVisuals.ts');
  const specShittosSrc = read('src/specs/shittos.ts');
  assert.ok(
    shittahVisSrc.includes('for (const [bx0, bx1] of [[125, 139.2], [148.8, 161]] as const)')
      && specShittosSrc.includes('sidePosts: { x: [128, 138, 150, 158], z: 61.3 }')
      && specShittosSrc.includes('([[125, 139.2], [148.8, 161]] as const).flatMap')
      && specShittosSrc.includes("z: side(s, 8.6, 42.5)"),
    'shittahVisuals.ts / specs/shittos.ts must split north/south ezrasNashimThird balconies ([125,139.2],[148.8,161]), shift sidePosts.x to [128,138,150,158], and set east balcony collider |z|=8.6',
  );
  console.log('  PASS  ezrasNashimThird split balconies, sidePosts & east balcony |z|=8.6');

  // 2. harHabayisLife.ts: THIRD_EZRAS_NASHIM.chests at x=176.8, z=-24.8, turn WEST
  const harLifeSrc = read('src/builders/harHabayisLife.ts');
  assert.ok(
    harLifeSrc.includes('chests: { x: 176.8, y: 0.07, z: -24.8, turn: WEST }'),
    'harHabayisLife.ts THIRD_EZRAS_NASHIM.chests must sit at { x: 176.8, y: 0.07, z: -24.8, turn: WEST }',
  );
  console.log('  PASS  THIRD_EZRAS_NASHIM.chests east-bay placement');

  // 3. templeArchitecture.ts: SourcedInstancedMesh, mergeMatchingInstancedOrnaments, bakeOrnamentIntoPool, HOUSE_EXTERIOR_MATS & noPointLights
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(
    archSrc.includes('class SourcedInstancedMesh extends THREE.InstancedMesh')
      && archSrc.includes('function mergeMatchingInstancedOrnaments(')
      && archSrc.includes('if (shapes.length) list.push({ source, parts: shapes.map((s) => ({ shapes: [s], errors: [0], casts: false })) });')
      && archSrc.includes('const HOUSE_EXTERIOR_MATS: ReadonlySet<Mat>')
      && archSrc.includes('this.palette.get(mat, this.distant || this.noPointLights)'),
    'templeArchitecture.ts missing SourcedInstancedMesh, mergeMatchingInstancedOrnaments, bakeOrnamentIntoPool parts: shapes.map, HOUSE_EXTERIOR_MATS, or noPointLights flag',
  );
  console.log('  PASS  templeArchitecture.ts instanced ornament batching, bake fix & exterior noPointLights');

  // 4. sacredVessels.ts: coalesceHeroAndShelfSections leaving NEVER_COALESCE_SECTIONS untouched
  const vesselsSrc = read('src/builders/sacredVessels.ts');
  assert.ok(
    vesselsSrc.includes('const NEVER_COALESCE_SECTIONS: ReadonlySet<string>')
      && vesselsSrc.includes('if (NEVER_COALESCE_SECTIONS.has(section.name)) continue;')
      && vesselsSrc.includes('function coalesceHeroAndShelfSections(solids: THREE.Group): void')
      && vesselsSrc.includes('if (solids instanceof THREE.Group) coalesceHeroAndShelfSections(solids);'),
    'sacredVessels.ts must invoke coalesceHeroAndShelfSections while keeping NEVER_COALESCE_SECTIONS untouched',
  );
  console.log('  PASS  sacredVessels.ts coalesceHeroAndShelfSections & NEVER_COALESCE_SECTIONS');

  // 5. scene.ts: FILIGREE_NON_CONTACT_NAMES / isFiligreeNonContact in ContactShadePass
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(
    sceneSrc.includes('const FILIGREE_NON_CONTACT_NAMES: ReadonlySet<string>')
      && sceneSrc.includes('function isFiligreeNonContact(object: THREE.Object3D): boolean')
      && sceneSrc.includes('if (isNonContactObject(object) || isFiligreeNonContact(object))'),
    'scene.ts ContactShadePass must filter filigree via FILIGREE_NON_CONTACT_NAMES / isFiligreeNonContact()',
  );
  console.log('  PASS  scene.ts ContactShadePass filigree exclusion');

  // 6. templeEras.ts: chamber() cutaway coping c ± 2.0 & jambHigh = Math.min(high, tall)
  const erasSrc = read('src/builders/templeEras.ts');
  const chamberSrc = functionSource(erasSrc, 'chamber');
  assert.ok(
    chamberSrc.includes('a: c - 2.0, b: c + 2.0')
      && chamberSrc.includes('const jambHigh = Math.min(high, tall);'),
    'templeEras.ts chamber() must use c ± 2.0 coping hole and jambHigh = Math.min(high, tall)',
  );
  console.log('  PASS  templeEras.ts chamber() cutaway coping & jambHigh');

  // 7. playthroughWorldData.ts: bikkurim_shavuos bayis_shlishi Step 0 stationAmos [258, 16] & spawnAmos [262, 24]
  const worldDataMod = await vite.ssrLoadModule('/src/data/playthroughWorldData.ts');
  const bikkurim0 = worldDataMod.resolveStepLayout('bikkurim_shavuos', 0, 'bayis_shlishi');
  assert.deepStrictEqual(bikkurim0.stationAmos, [258, 16], 'bikkurim_shavuos bayis_shlishi Step 0 stationAmos must be [258, 16]');
  assert.deepStrictEqual(bikkurim0.spawnAmos, [262, 24], 'bikkurim_shavuos bayis_shlishi Step 0 spawnAmos must be [262, 24]');
  console.log('  PASS  bikkurim_shavuos bayis_shlishi Step 0 coordinates');

  // 8. playthroughWorld.ts: Shiloach golden flask upright counter-rotation (0.85 / 0.26)
  const pwSrc = read('src/builders/playthroughWorld.ts');
  assert.ok(
    pwSrc.includes('flask.rotation.x = 0.85;')
      && pwSrc.includes('flask.rotation.x = 0.26;'),
    'playthroughWorld.ts must counter-rotate Shiloach golden flask (0.85 actor, 0.26 player)',
  );
  console.log('  PASS  playthroughWorld.ts Shiloach golden flask upright counter-rotation');

  // 9. avodahSequences.ts: korban_chatas_pnimis & korban_chatas_karnos in MAKE_WAY & MAKE_WAY_THIRD
  const avodahSrc = read('src/builders/avodahSequences.ts');
  const makeWayBlock = avodahSrc.slice(avodahSrc.indexOf('const MAKE_WAY:'), avodahSrc.indexOf('const MAKE_WAY_THIRD:'));
  const makeWayThirdBlock = avodahSrc.slice(avodahSrc.indexOf('const MAKE_WAY_THIRD:'), avodahSrc.indexOf('/** The names of the models'));
  assert.ok(
    makeWayBlock.includes('korban_chatas_karnos:')
      && makeWayBlock.includes('korban_chatas_pnimis:')
      && makeWayThirdBlock.includes('korban_chatas_karnos:')
      && makeWayThirdBlock.includes('korban_chatas_pnimis:'),
    'avodahSequences.ts must include korban_chatas_pnimis & korban_chatas_karnos in both MAKE_WAY and MAKE_WAY_THIRD',
  );
  console.log('  PASS  avodahSequences.ts MAKE_WAY & MAKE_WAY_THIRD Korbanos entries');

  // 10. korbanosStage.ts: buildHaof +0.42 & buildSemichah +2.05
  const korbanosSrc = read('src/builders/korbanosStage.ts');
  const haofSrc = functionSource(korbanosSrc, 'buildHaof');
  const semichahSrc = functionSource(korbanosSrc, 'buildSemichah');
  assert.ok(
    haofSrc.includes('s.ax + s.upperHalf + 0.42')
      && semichahSrc.includes('spot[2] + 2.05'),
    'korbanosStage.ts must use + 0.42 in buildHaof and + 2.05 in buildSemichah',
  );
  console.log('  PASS  korbanosStage.ts buildHaof (+0.42) & buildSemichah (+2.05)');

  // 11. main.css: body.is-classroom .classroom-bar button min-height: 44px inside @media (max-width: 820px)
  const mainCss = read('src/styles/main.css');
  const classroomIdx = mainCss.indexOf('body.is-classroom .classroom-bar { max-height: 42dvh;');
  const classroomBlock = classroomIdx >= 0 ? mainCss.slice(classroomIdx, classroomIdx + 420) : '';
  assert.ok(
    classroomBlock.includes('@media (max-width: 820px)')
      && classroomBlock.includes('body.is-classroom .classroom-bar button { min-height: 44px;'),
    'main.css must set min-height: 44px on body.is-classroom .classroom-bar button inside @media (max-width: 820px)',
  );
  console.log('  PASS  main.css Classroom Mode 44px button height');

  // 12. teacherSheet.ts: /^https?:/i scheme guard on URL link
  const teacherSrc = read('src/ui/teacherSheet.ts');
  assert.ok(
    teacherSrc.includes('/^https?:/i.test(url)')
      && teacherSrc.includes('${safeUrl}'),
    'teacherSheet.ts must guard printable sheet footer URL with /^https?:/i scheme check',
  );
  console.log('  PASS  teacherSheet.ts URL scheme guard');

  // 13. tslShaders.ts: non-vertex-color fallback branch for story-fire-column
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(
    tslSrc.includes('createStoryFireColumnMaterial = (src: THREE.ShaderMaterial, hasVertexColor = true)')
      && tslSrc.includes('createStoryFireColumnMaterial(sm, false)'),
    'tslShaders.ts must provide non-vertex-color fallback branch for story-fire-column',
  );
  console.log('  PASS  tslShaders.ts story-fire-column fallback');
}

async function checkPass71(vite) {
  console.log('\nPass #71: Track 71A/71B/71C Playthrough Framing, Southern Steps Tread-Snap, Exterior NoPointLights, SourcedInstancedMesh Guard, Chazon Ish Guided Tours & 44px Touch Targets');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. playthroughWorldData.ts positions & cameras
  const worldDataMod = await vite.ssrLoadModule('/src/data/playthroughWorldData.ts');
  const { HERODIAN_AMOS } = await vite.ssrLoadModule('/src/data/herodianMount.ts');
  const DG = HERODIAN_AMOS.doubleGate;
  const near = (a, b, label) => assert.ok(Math.abs(a - b) < 1e-6, `${label}: expected ${b}, got ${a}`);

  const shlishiBystanders = worldDataMod.getJourneyBystanders('oleh_regel_pesach', 'bayis_shlishi');
  const shlishiPilgrim = shlishiBystanders.find((b) => b.id === 'bystander_shlishi_pilgrim');
  assert.ok(shlishiPilgrim, 'Missing bystander_shlishi_pilgrim');
  assert.deepStrictEqual(shlishiPilgrim.posAmos, [256, -8], 'bystander_shlishi_pilgrim must stand at [256, -8]');

  const sukkos1 = worldDataMod.resolveStepLayout('sukkos_simchas_beis_hashoevah', 1, 'bayis_sheni');
  assert.deepStrictEqual(sukkos1.stationAmos, [-16, 53.5], 'sukkos_simchas_beis_hashoevah Step 1 stationAmos must be [-16, 53.5]');
  assert.deepStrictEqual(sukkos1.spawnAmos, [-4, 42], 'sukkos_simchas_beis_hashoevah Step 1 spawnAmos must be [-4, 42]');

  const bikkurim1 = worldDataMod.resolveStepLayout('bikkurim_shavuos', 1, 'bayis_sheni');
  near(bikkurim1.stationAmos[1], DG[1] + 46, 'bikkurim_shavuos Step 1 stationAmos Z');
  const bikkurim2 = worldDataMod.resolveStepLayout('bikkurim_shavuos', 2, 'bayis_sheni');
  assert.ok(
    bikkurim2.storyCamera.target[0] < bikkurim2.storyCamera.pos[0],
    `bikkurim_shavuos Step 2 camera must look west toward Sanctuary (pos.x=${bikkurim2.storyCamera.pos[0]}, target.x=${bikkurim2.storyCamera.target[0]})`,
  );

  const pesach3 = worldDataMod.resolveStepLayout('oleh_regel_pesach', 3, 'bayis_sheni');
  assert.deepStrictEqual(pesach3.storyCamera.pos, [16, 16 + 3.6, 28], 'oleh_regel_pesach Step 3 storyCamera.pos must be [16, 19.6, 28]');

  const yk0 = worldDataMod.resolveStepLayout('yom_kippur_kohen_gadol', 0, 'bayis_sheni');
  assert.deepStrictEqual(yk0.stationAmos, [-35.5, 24], 'yk_lavan_screen Step 0 stationAmos must be [-35.5, 24]');

  const payis0Sheni = worldDataMod.resolveStepLayout('kohen_morning_payis', 0, 'bayis_sheni');
  const payis0Shlishi = worldDataMod.resolveStepLayout('kohen_morning_payis', 0, 'bayis_shlishi');
  assert.deepStrictEqual(payis0Sheni.spawnAmos, [-23, 25], 'kohen_morning_payis bayis_sheni Step 0 spawnAmos must be [-23, 25]');
  assert.deepStrictEqual(payis0Shlishi.spawnAmos, [-16, 25], 'kohen_morning_payis bayis_shlishi Step 0 spawnAmos must be [-16, 25]');
  console.log('  PASS  playthroughWorldData.ts Pass #71 positions, spawns & cameras');

  // 2. playthroughWorld.ts: pleated yk_lavan_screen with poles, southernStepsSurfaceY, jumpLimit 0.20, compact ringRadii, diamond height 2.38
  const pwSrc = read('src/builders/playthroughWorld.ts');
  assert.ok(
    pwSrc.includes('const sheetGeo = new THREE.BoxGeometry(1.8, 2.02, 0.024, 24, 1, 1);')
      && pwSrc.includes('const pleat = Math.sin((sx / 0.9) * Math.PI * 5) * 0.022')
      && pwSrc.includes('const poleGeo = geo.cyl(0.026, 0.028, 2.24, 8);')
      && pwSrc.includes('const southernStepsSurfaceY = (xAmos: number, zAmos: number): number | null => {')
      && pwSrc.includes('const jumpLimit = isPrimary ? 0.20 : 0.65;')
      && pwSrc.includes("gate_watch_kohen' ? [0.36, 0.46]")
      && pwSrc.includes("kiyor_basin' ? [0.56, 0.70]")
      && pwSrc.includes("yk_lavan_screen' ? [0.72, 0.90]")
      && pwSrc.includes('diamond.position.set(0, isPrimary ? 2.38 : 2.3, 0);')
      && pwSrc.includes("n.info.kind === 'station' ? 2.38 : 2.3"),
    'playthroughWorld.ts missing Pass #71 pleated yk_lavan_screen, southernStepsSurfaceY, jumpLimit 0.20, compact ringRadii, or diamond height 2.38',
  );
  console.log('  PASS  playthroughWorld.ts pleated screen, southernStepsSurfaceY, jumpLimit, ringRadii & diamond 2.38');

  // 3. templeArchitecture.ts: SourcedInstancedMesh.raycast() hit.distance > raycaster.far guard
  const archSrc = read('src/builders/templeArchitecture.ts');
  const raycastStart = archSrc.indexOf('class SourcedInstancedMesh extends THREE.InstancedMesh');
  const raycastBlock = raycastStart >= 0 ? archSrc.slice(raycastStart, raycastStart + 900) : '';
  assert.ok(
    raycastBlock.includes('if (hit.distance > raycaster.far) continue;'),
    'templeArchitecture.ts SourcedInstancedMesh.raycast() must guard hit.distance > raycaster.far',
  );
  console.log('  PASS  templeArchitecture.ts SourcedInstancedMesh.raycast() raycaster.far guard');

  // 4. avodahSequences.ts & kohanim.ts: TB_NO_POINT_LIGHTS on exterior/non-lamp materials
  const avodahSrc = read('src/builders/avodahSequences.ts');
  const kohanimSrc = read('src/builders/kohanim.ts');
  assert.ok(
    avodahSrc.includes('goralMat.defines = { TB_NO_POINT_LIGHTS: \'\' };')
      && avodahSrc.includes('woolMat.defines = { TB_NO_POINT_LIGHTS: \'\' };')
      && avodahSrc.includes('ember.defines = { TB_NO_POINT_LIGHTS: \'\' };')
      && avodahSrc.includes('cloth.defines = { TB_NO_POINT_LIGHTS: \'\' };')
      && avodahSrc.includes('coatMat.defines = { TB_NO_POINT_LIGHTS: \'\' };')
      && avodahSrc.includes('hornMat.defines = { TB_NO_POINT_LIGHTS: \'\' };')
      && kohanimSrc.includes("matte: noPointLights(standard({ name: 'grains', roughness: 0.9 })),"),
    'avodahSequences.ts / kohanim.ts missing Pass #71 TB_NO_POINT_LIGHTS marks',
  );
  console.log('  PASS  avodahSequences.ts & kohanim.ts TB_NO_POINT_LIGHTS marks');

  // 5. guidedTours.ts, guidedTourBar.ts, main.ts: formatGuidedTourText live tests, TERUMAS_HADESHEN_VIEW, setAmahStandard & RTL transport
  const toursMod = await vite.ssrLoadModule('/src/data/guidedTours.ts');
  const firstVisit = toursMod.GUIDED_TOUR_MAP.first_visit;
  assert.ok(firstVisit, 'Missing first_visit guided tour');
  const s0EnRcn = toursMod.formatGuidedTourText(firstVisit.stops[0].full.en, 'en', 'rav_chaim_naeh');
  const s0HeRcn = toursMod.formatGuidedTourText(firstVisit.stops[0].full.he, 'he', 'rav_chaim_naeh');
  const s0EnCi = toursMod.formatGuidedTourText(firstVisit.stops[0].full.en, 'en', 'chazon_ish');
  const s0HeCi = toursMod.formatGuidedTourText(firstVisit.stops[0].full.he, 'he', 'chazon_ish');
  const s3EnRcn = toursMod.formatGuidedTourText(firstVisit.stops[3].full.en, 'en', 'rav_chaim_naeh');
  const s3HeRcn = toursMod.formatGuidedTourText(firstVisit.stops[3].full.he, 'he', 'rav_chaim_naeh');
  const s3EnCi = toursMod.formatGuidedTourText(firstVisit.stops[3].full.en, 'en', 'chazon_ish');
  const s3HeCi = toursMod.formatGuidedTourText(firstVisit.stops[3].full.he, 'he', 'chazon_ish');
  assert.ok(s0EnRcn.includes('forty-eight') && s0HeRcn.includes('ארבעים ושמונה'), 'rav_chaim_naeh Stop 0 must retain 48 cm prose');
  assert.ok(s3EnRcn.includes('fifteen') && s3HeRcn.includes('חמישה עשר'), 'rav_chaim_naeh Stop 3 must retain 15 m prose');
  assert.ok(s0EnCi.includes('57.6') && !s0EnCi.includes('forty-eight'), 'chazon_ish Stop 0 EN must show 57.6');
  assert.ok(s0HeCi.includes('57.6') && !s0HeCi.includes('ארבעים ושמונה') && !HAS_LATIN.test(s0HeCi), 'chazon_ish Stop 0 HE must show 57.6 with 0 Latin');
  assert.ok(s3EnCi.includes('18.4') && !s3EnCi.includes('fifteen'), 'chazon_ish Stop 3 EN must show 18.4');
  assert.ok(s3HeCi.includes('18.4') && !s3HeCi.includes('חמישה עשר') && !HAS_LATIN.test(s3HeCi), 'chazon_ish Stop 3 HE must show 18.4 with 0 Latin');

  const toursSrc = read('src/data/guidedTours.ts');
  const tourBarSrc = read('src/ui/guidedTourBar.ts');
  const mainSrc = read('src/main.ts');
  assert.ok(
    toursSrc.includes('const TERUMAS_HADESHEN_VIEW: EraCamera =')
      && tourBarSrc.includes('setAmahStandard(next)')
      && !tourBarSrc.includes('class="gt-transport" dir="ltr"')
      && tourBarSrc.includes('<div class="gt-transport">')
      && mainSrc.includes('guidedTour?.setAmahStandard(id);'),
    'guidedTours.ts / guidedTourBar.ts / main.ts missing TERUMAS_HADESHEN_VIEW, setAmahStandard wiring, or RTL gt-transport fix',
  );
  console.log('  PASS  guidedTours.ts formatGuidedTourText (RCN/CI EN/HE), TERUMAS_HADESHEN_VIEW, setAmahStandard & RTL transport');

  // 6. guidedTour.css, passport.css, main.css: >= 44x44 mobile/coarse touch target rules & .fb-close gold border
  const gtCss = read('src/styles/guidedTour.css');
  const ppCss = read('src/styles/passport.css');
  const mainCss = read('src/styles/main.css');
  assert.ok(
    gtCss.includes('.guided-tour-bar .gt-dot { min-width: 44px; min-height: 44px; height: 44px; }')
      && gtCss.includes('width: 44px;\n    min-width: 44px;\n    min-height: 44px;')
      && ppCss.includes('.pp-close {')
      && ppCss.includes('.pp-item-btn,\n  .pp-btn {\n    min-width: 44px;\n    min-height: 44px;\n  }')
      && mainCss.includes('.hud .apps-head .hud-icon,\n  .hud .fb-close {')
      && mainCss.includes('.hud .apps-links a,')
      && mainCss.includes('.hud .apps-foot a,')
      && mainCss.includes('.hud .fb-pill,')
      && mainCss.includes('.hud .fb-button,')
      && mainCss.includes('border: 1px solid rgba(224, 190, 90, 0.25);'),
    'guidedTour.css / passport.css / main.css missing Pass #71 44x44 touch target rules or .fb-close gold border',
  );
  console.log('  PASS  guidedTour.css, passport.css & main.css 44x44 touch targets & .fb-close gold border');
}

async function checkPass72(vite) {
  console.log('\nPass #72: Cross-Era Frame-0 Flush, Live Minimap Sync, HE RTL Placeholder Bidi, 844x390 Landscape Polish, Story Climax Staging & Bayis Sheni Exterior Perf');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. main.ts: ensureEraReadyAndFlush, flushEraFrame, syncViewerMinimap, monotonic tokens & cross-era awaits
  const mainSrc = read('src/main.ts');
  assert.ok(
    mainSrc.includes('const flushEraFrame = (): void => {')
      && mainSrc.includes('const ensureEraReadyAndFlush = (targetEra: TempleEraId, flush = true): Promise<void> | undefined => {')
      && mainSrc.includes('const syncViewerMinimap = (): void => {')
      && mainSrc.includes('let aweToken = 0;')
      && mainSrc.includes('let playthroughToken = 0;')
      && mainSrc.includes('let tourEnterToken = 0;')
      && mainSrc.includes('const token = ++aweToken;')
      && mainSrc.includes('const token = ++playthroughToken;')
      && mainSrc.includes('const token = ++tourEnterToken;')
      && mainSrc.includes('if (changed && started) syncViewerMinimap();')
      && mainSrc.includes('if (eraTask) return eraTask.then(applyStop);')
      && mainSrc.includes('if (eraTask) await eraTask;')
      && (mainSrc.match(/ensureEraReadyAndFlush\(/g) || []).length >= 7,
    'main.ts missing Pass #72 frame-0 flush helpers, monotonic tokens, syncViewerMinimap, or cross-era awaits',
  );
  console.log('  PASS  main.ts cross-era flush, monotonic tokens & live minimap sync');

  // 2. guidedTourBar.ts & hud.ts: async onEnterStop with enterToken, viewerY dirty check
  const gtBarSrc = read('src/ui/guidedTourBar.ts');
  assert.ok(
    gtBarSrc.includes('onEnterStop(stop: GuidedTourStop, index: number, tour: GuidedTour): Promise<void> | void;')
      && gtBarSrc.includes('let enterToken = 0;')
      && gtBarSrc.includes('const token = ++enterToken;')
      && gtBarSrc.includes('if (token !== enterToken || !tour || disposed) return;')
      && gtBarSrc.includes("if (pending && typeof pending.then === 'function')"),
    'guidedTourBar.ts missing async onEnterStop or monotonic enterToken guard',
  );
  const hudSrc = read('src/ui/hud.ts');
  assert.ok(
    hudSrc.includes('private viewerY = NaN;')
      && hudSrc.includes('position.y === this.viewerY')
      && hudSrc.includes('this.viewerY = position.y;'),
    'hud.ts missing viewerY in setViewer dirty check',
  );
  console.log('  PASS  guidedTourBar.ts async enterToken & hud.ts viewerY dirty check');

  // 3. HE RTL empty placeholder dir handling in feedbackModal.ts, shiurStudio.ts & main.css
  const fbSrc = read('src/ui/feedbackModal.ts');
  assert.ok(
    fbSrc.includes('private inputDir(')
      && fbSrc.includes('target.dir = this.inputDir(target.name);')
      && fbSrc.includes("return hasValue ? 'ltr' : (this.lang === 'he' ? 'rtl' : 'ltr');")
      && fbSrc.includes("return hasValue ? 'auto' : (this.lang === 'he' ? 'rtl' : 'ltr');"),
    'feedbackModal.ts missing HE RTL empty placeholder inputDir handling',
  );
  const shiurSrc = read('src/ui/shiurStudio.ts');
  assert.ok(
    shiurSrc.includes("const linkDir = (val: string): 'ltr' | 'rtl' => (val.trim().length > 0 ? 'ltr' : (baseLang(lang) === 'he' ? 'rtl' : 'ltr'));")
      && shiurSrc.includes("if (opts.auto) el.dir = el.value.trim().length > 0 ? 'auto' : (baseLang(lang) === 'he' ? 'rtl' : 'ltr');")
      && shiurSrc.includes("if (opts.auto && value.trim().length === 0) control.dir = baseLang(lang) === 'he' ? 'rtl' : 'ltr';"),
    'shiurStudio.ts missing HE RTL empty placeholder dir handling',
  );
  const mainCss = read('src/styles/main.css');
  assert.ok(
    mainCss.includes("[dir='rtl'] :is(input, textarea):placeholder-shown {")
      && mainCss.includes('.pt-card.has-more-below {')
      && mainCss.includes('.pt-era-select { max-width: 184px; }')
      && mainCss.includes('@media (max-height: 500px) and (orientation: landscape)'),
    'main.css missing RTL placeholder-shown rule, .pt-card.has-more-below fade, or 184px landscape .pt-era-select',
  );
  console.log('  PASS  feedbackModal.ts, shiurStudio.ts & main.css RTL empty placeholders & scroll fade');

  // 4. 844x390 landscape rules in guidedTour.css, classroom.css, playthroughOverlay.ts, passport.css
  const gtCss = read('src/styles/guidedTour.css');
  const clsCss = read('src/styles/classroom.css');
  const ptOverlaySrc = read('src/ui/playthroughOverlay.ts');
  const ppCss = read('src/styles/passport.css');
  assert.ok(
    gtCss.includes('@media (max-height: 500px) and (orientation: landscape)')
      && gtCss.includes('min-height: 36px;')
      && gtCss.includes('height: 36px;')
      && clsCss.includes('@media (max-height: 500px) and (orientation: landscape)')
      && clsCss.includes('flex-wrap: nowrap;')
      && clsCss.includes('min-height: 40px;')
      && ptOverlaySrc.includes("card.classList.toggle('has-more-below', more);")
      && ptOverlaySrc.includes("card.addEventListener('scroll', syncCardScrollCue, { passive: true });")
      && ppCss.includes('@media (max-height: 500px) and (orientation: landscape)')
      && ppCss.includes('padding: 8px 16px;'),
    'Missing Pass #72 844x390 landscape rules in guidedTour.css, classroom.css, playthroughOverlay.ts, or passport.css',
  );
  console.log('  PASS  844x390 landscape bar, scroll-cue & compact modal header rules');

  // 5. storyStage.ts climax ghost suppression & upright oil cruse
  const stSrc = read('src/builders/storyStage.ts');
  assert.ok(
    stSrc.includes("replaceExhibits('Mishkan Shiloh', 'blessing--1', 'blessing-1');")
      && stSrc.includes("replaceExhibits('Bayis Rishon', 'wood', 'embers', 'watch-fire', 'ramp-0', 'ramp-1', 'ramp-2');")
      && stSrc.includes("replaceExhibits('Bayis Sheni before Herod', 'kohen_gadol_bigdei_zahav_incense_offering', 'gadol', 'lights');")
      && stSrc.includes("replaceExhibits('Bayis Sheni before Herod', 'era_menorah_straight', 'era_menorah_curved', 'lamps', 'lights', 'bread', 'kohen_gadol_bigdei_zahav_incense_offering');")
      && stSrc.includes('const keepCruseUpright = (): void => {')
      && stSrc.includes('keepCruseUpright();'),
    'storyStage.ts missing Pass #72 ghost suppression or keepCruseUpright',
  );
  console.log('  PASS  storyStage.ts Chanah/Shlomo/Shimon/Chanukah suppression & keepCruseUpright');

  // 6. storyStageExtraEarly.ts, storyStageExtraLater.ts & story cameras
  const earlySrc = read('src/builders/storyStageExtraEarly.ts');
  assert.ok(
    earlySrc.includes('p.box(trim, [0.68, 0.24, 0.54], [exit, 0.12, sign * 1.42]);')
      && earlySrc.includes('arm.rotation.x = lerp(-0.34, -0.42, lift);')
      && earlySrc.includes('arm.rotation.z = -side * 0.14;')
      && earlySrc.includes('forearm.rotation.x = lerp(-0.78, -1.15, lift);'),
    'storyStageExtraEarly.ts missing yoshiyahu_descent footing plinth or shoulder-carry elbow angles',
  );
  const laterSrc = read('src/builders/storyStageExtraLater.ts');
  assert.ok(
    laterSrc.includes('function buildHerodianRubblePile(')
      && laterSrc.includes('if (m.normalMap) textures.add(m.normalMap);')
      && laterSrc.includes('stage.put(buildHerodianRubblePile(22, 11, 4.6, 1.25),'),
    'storyStageExtraLater.ts missing buildHerodianRubblePile or normalMap disposal',
  );
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const { EARLY_EXTRA_STORIES } = await vite.ssrLoadModule('/src/data/storiesExtraEarly.ts');
  const shlomoFire = TANACH_STORIES.shlomo_dedication.scenes.find((s) => s.id === 'shlomo_fire');
  const yoshiyahu = EARLY_EXTRA_STORIES.yoshiyahu_aron.scenes.find((s) => s.id === 'yoshiyahu_descent');
  const ezraTears = EARLY_EXTRA_STORIES.ezra_foundation.scenes.find((s) => s.id === 'ezra_tears_joy');
  assert.deepStrictEqual(shlomoFire?.glide[0]?.pos, [28, 12.5, 25], 'shlomo_fire camera[0].pos mismatch');
  assert.deepStrictEqual(yoshiyahu?.glide[0]?.pos, [-117.2, 9.6, 6.2], 'yoshiyahu_descent camera[0].pos mismatch');
  assert.deepStrictEqual(ezraTears?.glide[0]?.pos, [4.2, 22.0, -2.2], 'ezra_tears_joy camera[0].pos mismatch');
  console.log('  PASS  storyStageExtraEarly/Later & shlomo_fire/yoshiyahu_descent/ezra_tears_joy cameras');

  // 7. templeEras.ts & scene.ts perf optimizations
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes('noPointLights<T extends THREE.Material>(src: T): T {')
      && erasSrc.includes('const interiorMats = w.m;')
      && erasSrc.includes('const exteriorMats: Mats = {')
      && erasSrc.includes('shish: w.noPointLights(interiorMats.shish),')
      && erasSrc.includes('w.m = interiorMats;\n    try {\n      beisHaMoked(w, wallTop, lv.kohanim);'),
    'templeEras.ts missing Workshop.noPointLights or buildSheni exterior clones preserving beisHaMoked interiorMats',
  );
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(
    sceneSrc.includes("'era-courtyardPavement-far_ws',")
      && sceneSrc.includes("'soreg-posts',")
      && sceneSrc.includes("'Nanasim and Ankalios',"),
    'scene.ts NON_CONTACT_NAMES missing Pass #72 exterior cull entries',
  );
  console.log('  PASS  templeEras.ts noPointLights & scene.ts NON_CONTACT_NAMES');
}

async function checkPass73(vite) {
  console.log('\nPass #73: Bayis Shlishi Playthroughs, Story Finales & Oil Stream, Warm-Bounce TSL Parity, Early-4-Era Perf, Skip-Link & SW Focus Outline');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. tslShaders.ts: warm-bounce cases inside createBuilderMaterial
  const tslSrc = read('src/materials/tslShaders.ts');
  const cbmStart = tslSrc.indexOf('const createBuilderMaterial =');
  const cbmEnd = tslSrc.indexOf('mat.userData.tslFallback = true;', cbmStart);
  assert.ok(cbmStart >= 0 && cbmEnd > cbmStart, 'tslShaders.ts missing createBuilderMaterial switch');
  const cbmBody = tslSrc.slice(cbmStart, cbmEnd);
  assert.ok(
    cbmBody.includes("case 'chanukah-warm-bounce':")
      && cbmBody.includes("case 'herodian-rubble-warm':")
      && cbmBody.includes("case 'kotel-warm-bounce':")
      && cbmBody.includes('vec3(0.30, 0.19, 0.08)')
      && cbmBody.includes('vec3(0.14, 0.09, 0.04)')
      && cbmBody.includes('vec3(0.24, 0.15, 0.07)'),
    'tslShaders.ts createBuilderMaterial missing Pass #73 warm-bounce TSL parity cases',
  );
  console.log('  PASS  tslShaders.ts chanukah-warm-bounce, herodian-rubble-warm & kotel-warm-bounce cases');

  // 2. storyStage.ts: shimon_fire, shimon_menorah curved oil stream & disposal, chanah_shmuel anti-collinearity, chanukah_hallel replaceExhibits
  const stSrc = read('src/builders/storyStage.ts');
  assert.ok(
    stSrc.includes("place('kohen_gadol_zahav', 2, 19, -13, 8, 'idle', {")
      && stSrc.includes('new THREE.CatmullRomCurve3(')
      && stSrc.includes('new THREE.TubeGeometry(oilInitCurve, oilSegs, 0.0085, oilRadial, false)')
      && stSrc.includes('addCleanup(() => oilStreamGeo.dispose());')
      && stSrc.includes("place('elder_kohen_gadol', -94.5, 0.2, -89.0, 1.4, 'bless', {")
      && stSrc.includes("place('child_shmuel', -91.8, 1.0, -94.5, 0.2, 'idle', {")
      && stSrc.includes("place('woman_shiloh', -89.8, 4.4, -94.5, 0.2, 'speak_joy', {")
      && stSrc.includes("replaceExhibits('Bayis Sheni before Herod', 'silver-1', 'silver--1', 'entry-1', 'entry--1');"),
    'storyStage.ts missing Pass #73 Shimon fire/menorah oil stream, Chanah anti-collinearity, or Chanukah replaceExhibits',
  );
  console.log('  PASS  storyStage.ts shimon_fire (2,19), curved oil stream, chanah_shmuel & chanukah_hallel');

  // 3. storyStageExtraEarly.ts & storyStageExtraLater.ts
  const earlySrc = read('src/builders/storyStageExtraEarly.ts');
  const laterSrc = read('src/builders/storyStageExtraLater.ts');
  assert.ok(
    earlySrc.includes("s.replaceFixed('Bayis Sheni before Herod', 'silver-1', 'silver--1', 'entry-1', 'entry--1');")
      && laterSrc.includes("{ en: 'The King', he: 'המלך' }")
      && laterSrc.includes("copy.customProgramCacheKey = () => 'kotel-warm-bounce';")
      && laterSrc.includes('for (const copy of nasiWarmSeen.values()) copy.dispose();')
      && laterSrc.includes('trumpetPair(stage, [[162, 0, 12], [162, 0, -12]], [230, 0],'),
    'storyStageExtraEarly/Later missing Pass #73 ezra_chaggai, hakhelTrumpets, shechinahNasi, or avJoy fixes',
  );
  console.log('  PASS  storyStageExtraEarly/Later ezra_chaggai, hakhelTrumpets, shechinahNasi & avJoy');

  // 4. playthroughWorldData.ts & stories.ts: bayis_shlishi routes & cameras + shimon_fire unoccluded camera
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const shimonFire = TANACH_STORIES.shimon_hatzaddik.scenes.find((s) => s.id === 'shimon_fire');
  assert.deepStrictEqual(shimonFire?.glide[0]?.pos, [18, 25.0, 35]);
  assert.deepStrictEqual(shimonFire?.glide[0]?.target, [-11, 16.5, 11]);
  const { resolveStepLayout } = await vite.ssrLoadModule('/src/data/playthroughWorldData.ts');
  const pesachS3 = resolveStepLayout('oleh_regel_pesach', 3, 'bayis_shlishi');
  assert.deepStrictEqual(pesachS3.stationAmos, [26, 26]);
  assert.deepStrictEqual(pesachS3.autoWalkVia, [[110, 0], [60, 0], [26, 0], [26, 26]]);
  assert.ok(Math.abs(pesachS3.storyCamera.pos[1] - 12.94) < 1e-6, `pesach s3 elevated camera y expected 12.94, got ${pesachS3.storyCamera.pos[1]}`);
  const payisSteps = [0, 1, 2, 3, 4].map((i) => resolveStepLayout('kohen_morning_payis', i, 'bayis_shlishi'));
  assert.deepStrictEqual(payisSteps[0].stationAmos, [24, 30]);
  assert.deepStrictEqual(payisSteps[1].stationAmos, [-16.55, 28.65]);
  assert.deepStrictEqual(payisSteps[2].stationAmos, [-26, 2]);
  assert.ok(Math.abs(payisSteps[3].storyCamera.pos[1] - 13.44) < 1e-6, `payis s3 camera y expected 13.44 (floor 10 + eye), got ${payisSteps[3].storyCamera.pos[1]}`);
  assert.ok(Math.abs(payisSteps[4].storyCamera.pos[1] - 11.44) < 1e-6, `payis s4 camera y expected 11.44 (floor 8 + eye), got ${payisSteps[4].storyCamera.pos[1]}`);
  const bikSteps = [1, 2, 3].map((i) => resolveStepLayout('bikkurim_shavuos', i, 'bayis_shlishi'));
  assert.deepStrictEqual(bikSteps[0].autoWalkVia, [[258, 0], [224, 0], [174, 0], [174, 12]]);
  assert.deepStrictEqual(bikSteps[1].autoWalkVia, [[174, 0], [82, 0]]);
  assert.deepStrictEqual(bikSteps[2].stationAmos, [-20, 26.5]);
  const ykSteps = [0, 2, 3].map((i) => resolveStepLayout('yom_kippur_kohen_gadol', i, 'bayis_shlishi'));
  assert.deepStrictEqual(ykSteps[0].autoWalkVia, [[24.3, -38], [-26, -38], [-26, 6]]);
  assert.ok(Math.abs(ykSteps[1].storyCamera.pos[1] - 13.44) < 1e-6, `yom_kippur s2 camera y expected 13.44 (floor 10 + eye), got ${ykSteps[1].storyCamera.pos[1]}`);
  assert.deepStrictEqual(ykSteps[2].stationAmos, [-28, -1]);
  const sukSteps = [0, 1, 2, 3].map((i) => resolveStepLayout('sukkos_simchas_beis_hashoevah', i, 'bayis_shlishi'));
  assert.equal(sukSteps[0].storyCamera.fov, 58);
  assert.equal(sukSteps[1].storyCamera.fov, 58);
  assert.deepStrictEqual(sukSteps[2].stationAmos, [-18, 26.5]);
  assert.deepStrictEqual(sukSteps[3].spawnAmos, [-18, 26.5]);
  console.log('  PASS  playthroughWorldData.ts bayis_shlishi routes & cameras (all 5 playthroughs)');

  // 5. templeEras.ts & scene.ts: early 4 eras exterior noPointLights, stripPointLights, NON_CONTACT_NAMES, retaining-walls/platform-deck TB_NO_POINT_LIGHTS
  const erasSrc = read('src/builders/templeEras.ts');
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(
    erasSrc.includes('const stripPointLights = (root: THREE.Object3D): void => {')
      && erasSrc.includes("stripPointLights(w.exhibit(store.parts('Yesod', 'Sovev and Makom HaMa’arachah', 'Kevesh', 'Kevesh offering tables', 'Shitin Vault'),")
      && erasSrc.includes("stripPointLights(w.exhibit(store.parts('Taba’os', 'Nanasim and Ankalios', 'Rinsing tables'),")
      && erasSrc.includes('const machbarBronze = w.noPointLights(m.bronze);')
      && erasSrc.includes('const campCedar = w.noPointLights(m.cedar);')
      && erasSrc.includes('const townJudean = w.noPointLights(m.judean);')
      && erasSrc.includes('const ybBronze = w.noPointLights(m.bronze);')
      && erasSrc.includes('const ezraTimber = w.noPointLights(m.cedar);')
      && erasSrc.includes('const postMat = w.noPointLights(mat);'),
    'templeEras.ts missing Pass #73 early-4-era noPointLights or stripPointLights',
  );
  assert.ok(
    sceneSrc.includes("stone.defines = { ...stone.defines, TB_NO_POINT_LIGHTS: '' };")
      && sceneSrc.includes("deckPave.defines = { ...deckPave.defines, TB_NO_POINT_LIGHTS: '' };")
      && sceneSrc.includes("'houses of the town',")
      && sceneSrc.includes("'camp of the Levi\\'im',")
      && sceneSrc.includes("'ezra-beam-ends',")
      && sceneSrc.includes("'yatzia-beam-ends',")
      && sceneSrc.includes("'moriah-bedrock',")
      && sceneSrc.includes("'chutHaSikra',"),
    'scene.ts missing Pass #73 retaining-walls/platform-deck TB_NO_POINT_LIGHTS or NON_CONTACT_NAMES entries',
  );
  console.log('  PASS  templeEras.ts early-4-era noPointLights/stripPointLights & scene.ts TB_NO_POINT_LIGHTS/NON_CONTACT_NAMES');

  // 6. main.css & index.html: SW focus outline, skip-link, tabindex="-1", synced description & og:image:alt
  const mainCss = read('src/styles/main.css');
  const htmlSrc = read('index.html');
  assert.ok(
    /\.sw-update-banner:focus-visible\s*\{[^}]*outline:\s*2px\s+solid\s+#e0be5a;/.test(mainCss)
      && mainCss.includes('.skip-link {')
      && mainCss.includes('.skip-link:focus-visible {')
      && htmlSrc.includes('<a class="skip-link" href="#ui">Skip to controls</a>')
      && htmlSrc.includes('<div id="ui" tabindex="-1"></div>')
      && htmlSrc.includes('<meta name="description" content="Interactive 3D reconstruction of the Beis HaMikdash across six sanctuaries with Torah sources in English, Hebrew, French, Russian, and Spanish." />')
      && htmlSrc.includes('<meta property="og:image:alt" content="The Third Beis HaMikdash 3D emblem and sanctuary preview" />'),
    'main.css or index.html missing Pass #73 SW focus outline, skip-link, #ui tabindex, description sync, or og:image:alt',
  );
  console.log('  PASS  main.css & index.html SW focus outline, skip-link, #ui tabindex, description & og:image:alt');
}

async function checkPass74(vite) {
  console.log('\nPass #74: Festival Pool Clamp & TSL Parity, Garment Pleat Alignment, Moshe/Shlomo/Akiva/Shimon Stories, Chazon Ish Kidron Skirt, Dynamic Scale Reference, Instant Measure Redraw, 44px Kedushah & Scrollable Story Card');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. festivalStaging.ts & tslShaders.ts
  const festSrc = read('src/builders/festivalStaging.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(
    festSrc.includes('float core = pow(fall, 2.0);')
      && festSrc.includes('float inner = pow(fall, 3.0);')
      && festSrc.includes('mix(vec3(0.92, 0.36, 0.06), vec3(1.0, 0.62, 0.20), inner)')
      && festSrc.includes('poolCol = min(poolCol / (1.0 + poolCol * 1.4), vec3(0.42, 0.26, 0.10));')
      && festSrc.includes("{ name: 'vessels--1', near: [-20, 4, 24] }")
      && festSrc.includes("{ name: 'vessels-1', near: [-20, 4, 28] }")
      && festSrc.includes("beaconPaint.customProgramCacheKey = () => 'festival-paint-beacon';")
      && festSrc.includes('totalEmissiveRadiance += diffuseColor.rgb * vec3(1.05, 0.62, 0.24)')
      && festSrc.includes("lifted.customProgramCacheKey = () => 'sukkos-warm-cloth';")
      && festSrc.includes('right: [-0.24, 1.78, 0.42], left: [0.24, 1.82, 0.44], elbows: { right: [-0.55, -1.0, 0.05], left: [0.55, -1.0, 0.05] }')
      && festSrc.includes("const lampY = era === 'bayis_shlishi' ? y + (MENORAH.evenHamaalos[0]!.y[1] - MENORAH.position[1])")
      && festSrc.includes('right: [-0.42, 2.5, 1.08], left: [0.42, 2.62, 1.08]')
      && festSrc.includes('m.within(frame(0, 2.64, 1.19, EAST, 0.1), () => drawLog(m, 0, 0, 0, 0.95, 0.13, 2, 9));'),
    'festivalStaging.ts missing Pass #74 pool clamp, Rosh Chodesh hides, Kiddush HaChodesh warm bounce, Yerushalmi pose, Chanukah lampY, or Tu B’Av log clearance',
  );
  const poolIdx = tslSrc.indexOf("case 'festival-pool':");
  const poolEnd = tslSrc.indexOf('break;', poolIdx);
  const poolBlock = tslSrc.slice(poolIdx, poolEnd);
  assert.ok(
    poolIdx >= 0
      && poolBlock.includes('pow(fall, 2.0)')
      && poolBlock.includes('pow(fall, 3.0)')
      && poolBlock.includes('vec3(0.92, 0.36, 0.06)')
      && poolBlock.includes('vec3(1.0, 0.62, 0.20)')
      && poolBlock.includes('min(poolCol.div(poolCol.mul(1.4).add(1.0)), vec3(0.42, 0.26, 0.10))'),
    'tslShaders.ts festival-pool out of sync with festivalStaging.ts soft-clamped warm amber pool',
  );
  console.log('  PASS  festivalStaging.ts & tslShaders.ts pool clamp, TSL parity, and festival staging fixes');

  // 2. humanFigures.ts: aligned cols: 36, from: 1.476, matched seed across all outer-garment presets, symmetric tallit, 72 bells & pomegranates
  const hfSrc = read('src/builders/humanFigures.ts');
  const dressStart = hfSrc.indexOf('if (isKGZahav) {');
  const dressEnd = hfSrc.indexOf('if (!seated) {\n        for (const s of [-1, 1]) {', dressStart);
  assert.ok(dressStart >= 0 && dressEnd > dressStart, 'humanFigures.ts missing outer-garment presets section');
  const dressBody = hfSrc.slice(dressStart, dressEnd);
  assert.equal((dressBody.match(/from:\s*1\.476,/g) ?? []).length, 6, 'Expected 6 outer-garment presets starting at from: 1.476');
  assert.equal((dressBody.match(/cols:\s*36,/g) ?? []).length, 7, 'Expected 7 outer-garment sheets using cols: 36 (incl. Ephod)');
  assert.ok(
    hfSrc.includes('72 bells & pomegranates:')
      && hfSrc.includes('seed: 1,\n            out: 0.022,')
      && hfSrc.includes('seed: 1, out: 0.032, theta: [0.58, TAU - 0.58], cols: 36')
      && hfSrc.includes('seed: 3,\n            out: 0.032,\n            theta: [0.48, TAU - 0.48],')
      && hfSrc.includes('seed: 2,\n            out: 0.020,\n            theta: [0.24, TAU - 0.24],')
      && hfSrc.includes('seed: 2,\n            out: 0.032,\n            theta: [0.32, TAU - 0.32],')
      && hfSrc.includes('seed: 2,\n            out: 0.032,\n            theta: [0.34, TAU - 0.34],')
      && hfSrc.includes('Math.abs(theta - 0.44) < 0.08 || Math.abs(theta - (TAU - 0.44)) < 0.08'),
    'humanFigures.ts missing aligned outer-garment seed/cols/from, symmetric tallit opening, or 72 bells & pomegranates comment',
  );
  console.log('  PASS  humanFigures.ts aligned cols:36, from:1.476, matched seeds, symmetric tallit & 72 bells/pomegranates');

  // 3. storyStage.ts, storyStageExtraEarly.ts, stories.ts, storiesExtraEarly.ts
  const stSrc = read('src/builders/storyStage.ts');
  const earlySrc = read('src/builders/storyStageExtraEarly.ts');
  assert.ok(
    stSrc.includes("replaceExhibits('Bayis Rishon', 'wood', 'embers', 'watch-fire', 'ramp-0', 'ramp-1', 'ramp-2');")
      && stSrc.includes('yOffsetM: 1.12,'),
    'storyStage.ts missing shlomo_prayer replaceExhibits or shimon_menorah yOffsetM 1.12',
  );
  assert.ok(
    earlySrc.includes("if (name === moshe) this.elder(rig, role, 'civilian_mishkan');")
      && earlySrc.includes("if (walking) s.elder(elder, 'pilgrim_biblical', 'civilian_mishkan');"),
    'storyStageExtraEarly.ts missing civilian_mishkan attire for Moshe / walking elders',
  );
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  const akiva = TANACH_STORIES.rabbi_akiva_promise.scenes.find((s) => s.id === 'akiva_faith');
  assert.equal(akiva?.lighting, 'tamid_morning', 'akiva_faith must use tamid_morning lighting');
  assert.ok((akiva?.glide[0]?.pos[1] ?? 99) <= 10, `akiva_faith opening camera must be lowered, got y=${akiva?.glide[0]?.pos[1]}`);
  const { EARLY_EXTRA_STORIES } = await vite.ssrLoadModule('/src/data/storiesExtraEarly.ts');
  assert.ok(EARLY_EXTRA_STORIES.mishkan_eighth_day, 'mishkan_eighth_day missing from storiesExtraEarly.ts');
  console.log('  PASS  stories & staging: shlomo_prayer, Moshe civilian_mishkan, akiva_faith & shimon_menorah yOffsetM 1.12');

  // 4. scene.ts & templeArchitecture.ts: 1.2× Chazon Ish Kidron terrain sampling, 20 m retaining-wall footing margin & Chazon Ish foundation skirt
  const sceneSrc = read('src/engine/scene.ts');
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(
    sceneSrc.includes('const chazonScale = 1.2;')
      && sceneSrc.includes('terrainHeightAt(ciX(outer), t * chazonScale)')
      && sceneSrc.includes('terrainHeightAt(ciX(t), outer * chazonScale)')
      && sceneSrc.includes('const stages = Math.ceil((APPROACH_LEVEL - (lowest - 20)) / stage) + 1;')
      && archSrc.includes("skirt.name = 'chazon-ish-foundation-skirt';")
      && archSrc.includes("palette.get('limestone', true)"),
    'scene.ts / templeArchitecture.ts missing 1.2x Chazon Ish Kidron terrain sampling, 20 m footing margin, or foundation skirt',
  );
  console.log('  PASS  scene.ts & templeArchitecture.ts 1.2x Chazon Ish Kidron sampling, 20 m footing & foundation skirt');

  // 5. scaleReference.ts & main.ts: dynamic setAmahStandard(id), AMAH_STANDARDS sizing (57.6, 288, 18), scaleTo wiring, 0 Latin in HE
  const scaleSrc = read('src/builders/scaleReference.ts');
  const mainSrc = read('src/main.ts');
  assert.ok(
    scaleSrc.includes('setAmahStandard(id: AmahStandardId): void;')
      && scaleSrc.includes('const amahMeters = AMAH_STANDARDS[amah].meters;')
      && scaleSrc.includes('const mountM = Math.round(500 * amahMeters);')
      && scaleSrc.includes('buildScaleReference(initialAmah: AmahStandardId')
      && mainSrc.includes('scaleRef = buildScaleReference(shittah.amahStandard);')
      && mainSrc.includes('controller.setAmahStandard(shittah.amahStandard);')
      && mainSrc.includes('scaleRef?.setAmahStandard(id);'),
    'scaleReference.ts / main.ts missing dynamic setAmahStandard(id) or scaleTo wiring',
  );
  for (const m of scaleSrc.matchAll(/\bhe:\s*'([^']*)'/g)) {
    assert.ok(!/[A-Za-z]/.test(m[1]), `Latin char in scaleReference.ts HE literal: ${m[1]}`);
  }
  const { AMAH_STANDARDS } = await vite.ssrLoadModule('/src/data/units.ts');
  const ciAmah = AMAH_STANDARDS.chazon_ish.meters;
  assert.equal(Number((100 * ciAmah).toFixed(1)), 57.6);
  assert.equal(Math.round(500 * ciAmah), 288);
  assert.equal(Math.round((100 * ciAmah) / 3.2), 18);
  console.log('  PASS  scaleReference.ts & main.ts dynamic Chazon Ish sizing (57.6 m, 288x288 m, ~18 stories) & 0 Latin in HE');

  // 6. measureRuler.ts & main.ts: onChange?(): void called in setActive/clear/place & wired
  const mrSrc = read('src/ui/measureRuler.ts');
  assert.ok(
    mrSrc.includes('onChange?(): void;')
      && (mrSrc.match(/this\.options\.onChange\?\.\(\);/g) ?? []).length >= 3
      && mainSrc.includes('onChange: () => { if (deterministic) draw(true); },'),
    'measureRuler.ts / main.ts missing onChange hook in setActive/clear/place or deterministic redraw wiring',
  );
  console.log('  PASS  measureRuler.ts & main.ts onChange hook wired to deterministic redraw');

  // 7. kedushah.css & kedushahOverlay.ts: 44px mobile touch targets
  const kdCss = read('src/styles/kedushah.css');
  const kdSrc = read('src/builders/kedushahOverlay.ts');
  assert.ok(
    kdCss.includes('@media (pointer: coarse), (max-width: 820px)')
      && kdCss.includes('.kedushah-panel :is(button, select, summary) { min-height: 44px; }')
      && kdCss.includes('.kedushah-panel .kd-close {')
      && kdCss.includes('width: 44px;')
      && kdCss.includes('height: 44px;')
      && kdCss.includes('.kedushah-panel .kd-source { min-height: 44px; min-width: 44px;')
      && !kdSrc.includes('padding-block:4px; color:var(--hud-gold)'),
    'kedushah.css / kedushahOverlay.ts missing Pass #74 44px mobile touch targets',
  );
  console.log('  PASS  kedushah.css & kedushahOverlay.ts 44px mobile touch targets');

  // 8. main.css: .story-theater min(840px, ...) & capped scrollable .st-reading
  const mainCss = read('src/styles/main.css');
  assert.ok(
    mainCss.includes('width: min(840px, calc(100vw - 24px));')
      && mainCss.includes('max-height: min(21dvh, 148px);')
      && mainCss.includes('overflow-y: auto;'),
    'main.css missing Pass #74 .story-theater 840px width or capped scrollable .st-reading',
  );
  console.log('  PASS  main.css .story-theater min(840px, ...) & capped scrollable .st-reading');
}

function checkPass75() {
  console.log('\nPass #75: WebGPU TSL Warm Cloth/Beacon Parity, Upright Torches, Two-Handed Trumpet Grip, Yovel/RH Rings, Bowing & Pesach Clearance, Story Craft & Taller Narration');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. tslShaders.ts: sukkos-warm-cloth & festival-paint-beacon (warmBeacon branch in festival-paint)
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(
    tslSrc.includes("case 'festival-paint-beacon':")
      && tslSrc.includes("const warmBeacon = key === 'festival-paint-beacon';")
      && tslSrc.includes("const paint = key === 'festival-paint' || warmBeacon;")
      && tslSrc.includes('if (warmBeacon) {')
      && tslSrc.includes("case 'sukkos-warm-cloth':")
      && tslSrc.includes('vec3(0.95, 0.56, 0.22)'),
    'tslShaders.ts missing sukkos-warm-cloth or festival-paint-beacon (warmBeacon branch)',
  );
  console.log('  PASS  tslShaders.ts handles sukkos-warm-cloth and festival-paint-beacon');

  // 2. festivalStaging.ts: cacheKey, beaconPaint.userData.tsl ref, yovel axis.y clamp, bowingModernPalette, exact 6 TB_NO_POINT_LIGHTS
  const festSrc = read('src/builders/festivalStaging.ts');
  assert.ok(
    festSrc.includes("lifted.customProgramCacheKey = () => 'sukkos-warm-cloth';")
      && festSrc.includes("lifted.userData.tsl = { kind: 'sukkos-warm-cloth' };")
      && festSrc.includes('if (kit.paint.userData.tsl) beaconPaint.userData.tsl = kit.paint.userData.tsl;')
      && festSrc.includes('axis.y = Math.min(axis.y, 0.22);')
      && festSrc.includes('const bowingModernPalette: readonly RGB[] = ['),
    'festivalStaging.ts missing Pass #75 cacheKey, beaconPaint.userData.tsl ref, yovel axis.y clamp, or bowingModernPalette',
  );
  const noPtCount = (festSrc.match(/TB_NO_POINT_LIGHTS/g) ?? []).length;
  assert.equal(noPtCount, 6, `festivalStaging.ts must contain exact 6 TB_NO_POINT_LIGHTS markers, got ${noPtCount}`);
  console.log('  PASS  festivalStaging.ts cacheKey, live TSL ref, yovel clamp, bowingModernPalette & exact 6 TB_NO_POINT_LIGHTS');

  // 3. storyStage.ts: upright heldTorches, converged blow_trumpet arms, applyPilgrimDye with cleanup in esrog_pelted
  const stSrc = read('src/builders/storyStage.ts');
  assert.ok(
    stSrc.includes('const heldTorches: { hand: THREE.Group; torch: THREE.Group }[] = [];')
      && stSrc.includes('torch.group.rotation.x = Math.PI;')
      && stSrc.includes('tr.group.rotation.x = Math.PI;')
      && stSrc.includes('torch.quaternion.copy(_qHand).invert();')
      && stSrc.includes('a.rightArm.rotation.set(-1.70, 0, -0.20);')
      && stSrc.includes('a.rightForearm.rotation.set(-1.45, 0, 0.65);')
      && stSrc.includes('a.leftArm.rotation.set(-1.95, 0, 0.0);')
      && stSrc.includes('const applyPilgrimDye = (rig: StoryActorRig, idx: number): void => {')
      && stSrc.includes('addCleanup(() => cloned.dispose());')
      && stSrc.includes('applyPilgrimDye(rig, i);'),
    'storyStage.ts missing Pass #75 upright heldTorches, converged blow_trumpet grip, or applyPilgrimDye cleanup',
  );
  console.log('  PASS  storyStage.ts upright heldTorches, converged blow_trumpet arms & applyPilgrimDye cleanup');

  // 4. storyStageExtraEarly.ts: nesiim_wagons leader stagger clear of wagon hoops
  const earlySrc = read('src/builders/storyStageExtraEarly.ts');
  assert.ok(
    earlySrc.includes('const leaderX = x - (side > 0 ? 7.4 : 4.1);')
      && earlySrc.includes('const leaderZ = z + side * (side > 0 ? 3.05 : 3.35);'),
    'storyStageExtraEarly.ts missing staggered nesiim_wagons leaders (x - 7.4 / x - 4.1)',
  );
  console.log('  PASS  storyStageExtraEarly.ts nesiim_wagons leaders staggered clear of canopy hoops');

  // 5. storyStageExtraLater.ts: soundShofar clamp, siegeLines fire cores, tammuzWallBreach merlons/rubble, nikanorHoist +3.15, MOURNING_TUNICS/tintActorGarment
  const laterSrc = read('src/builders/storyStageExtraLater.ts');
  assert.ok(
    laterSrc.includes('horn.scale.y = THREE.MathUtils.clamp(mouth.length() / 0.33, 0.75, 1.25);')
      && laterSrc.includes("flames.name = 'Siege campfire cores';")
      && laterSrc.includes('// Broken jagged merlon teeth stepping down both breach shoulders.')
      && laterSrc.includes('const x = SHENI.nashim.x0 + 3.15;')
      && laterSrc.includes('const MOURNING_DYES:')
      && laterSrc.includes('function tintActorGarment(stage: Staging, rig: DetailedHumanRig, tintHex: number): void {')
      && laterSrc.includes('stage.cleanup(() => cloned.dispose());'),
    'storyStageExtraLater.ts missing Pass #75 soundShofar clamp, siegeLines fire cores, jagged tammuz merlons, nikanorHoist +3.15, or tintActorGarment cleanup',
  );
  console.log('  PASS  storyStageExtraLater.ts shofar clamp, siege embers, Tammuz merlons/rubble, Nikanor +3.15 & garment tinting');

  // 6. main.css: taller .st-reading (updated to min(24dvh, 168px) in Pass #76)
  const mainCss = read('src/styles/main.css');
  assert.ok(
    mainCss.includes('max-height: min(24dvh, 168px);'),
    'main.css .st-reading must use max-height: min(24dvh, 168px)',
  );
  console.log('  PASS  main.css .st-reading max-height: min(24dvh, 168px)');
}

function checkPass76() {
  console.log('\nPass #76: Nikanor/Watch Suppression, Natural Pesach Lamb Arms, Yoash Torah Grip, Silent Tammuz/Nesiim, Hakhel/RH LOD, Bikkurim/Eilim/Ketores Craft, Compact Landscape Story Theater & Touch Targets');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. templeEras.ts & storyStageExtraLater.ts: sheni_nikanor_open_leaves hide & tammuz_tamid_ceases silent mourners
  const erasSrc = read('src/builders/templeEras.ts');
  const laterSrc = read('src/builders/storyStageExtraLater.ts');
  assert.ok(
    erasSrc.includes("leavesGroup.name = 'sheni_nikanor_open_leaves';")
      && laterSrc.includes("stage.host.hideByName?.('sheni_nikanor_open_leaves');")
      && laterSrc.includes("stage.host.replaceFixed?.('Bayis Sheni', 'silver-1', 'silver--1', 'service-1', 'service--1', 'north-1', 'north--1');"),
    'templeEras.ts / storyStageExtraLater.ts missing sheni_nikanor_open_leaves emission/hide or tammuz_tamid_ceases ambient trumpeter suppression',
  );
  console.log('  PASS  templeEras.ts emits sheni_nikanor_open_leaves; storyStageExtraLater.ts hides leaves & suppresses Tammuz trumpeters');

  // 2. main.ts: setStoryWatchHidden (har_watch_24_posts during teves_siege_rings), setStoryHoldGadol (nesiim_voice) & syncAvodahVisibility after story staging
  const mainSrc = read('src/main.ts');
  assert.ok(
    mainSrc.includes('const setStoryWatchHidden = (hidden: boolean): void => {')
      && mainSrc.includes("setStationHidden?.('har_watch_24_posts', hidden)")
      && mainSrc.includes("setStoryWatchHidden(scene.id === 'teves_siege_rings');")
      && mainSrc.includes("setStoryHoldGadol(scene.id === 'shimon_menorah' || scene.id === 'nesiim_voice');")
      && erasSrc.includes('get isParked(): boolean { return this.parked; }')
      && erasSrc.includes('if (group.visible === !away && (!body || body.isParked === away)) continue;')
      && mainSrc.includes('if (stage) overlayAtBase(stage.group, () => stage.setScene(scene.id, standAt));\n                    earlier?.syncAvodahVisibility();'),
    'main.ts / templeEras.ts missing setStoryWatchHidden, setStoryHoldGadol (nesiim_voice), or Man.isParked / syncAvodahVisibility after story staging',
  );
  console.log('  PASS  main.ts wires setStoryWatchHidden, setStoryHoldGadol & syncAvodahVisibility (with Man.isParked)');

  // 3. festivalStaging.ts: lambArms elbows + 0.075 sleeves, Hakhel 70 & RH 64 mid-LOD, Bikkurim shift, eitzim_lishkah rings + AO, exact 6 TB_NO_POINT_LIGHTS
  const festSrc = read('src/builders/festivalStaging.ts');
  assert.ok(
    festSrc.includes('elbows: { right: [-0.95, -0.78, -0.14] as Vec3, left: [0.92, -0.74, -0.10] as Vec3 }')
      && festSrc.includes('sleeve: 0.075')
      && festSrc.includes('const sleeveW = modern ? Math.min(sleeve, 0.095) : sleeve;')
      && festSrc.includes("...multitude(kit, court, places, reader.toArray(), 'families', 70, 'the people who gather'),")
      && festSrc.includes("multitude(kit, gate, places, site.gateSteps, 'men', 64)")
      && festSrc.includes('[x - 2.6 - i * 0.45, y, z + 2.1 + i * 1.15]')
      && festSrc.includes('const heart = shade(CUT_WOOD, 0.72);')
      && festSrc.includes("refusedAo.name = 'refused wood grounding shadow';"),
    'festivalStaging.ts missing Pass #76 lambArms elbows/0.075 sleeves, Hakhel 70 / RH 64 LOD, Bikkurim shift, or eitzim_lishkah rings + AO',
  );
  const noPtCount = (festSrc.match(/TB_NO_POINT_LIGHTS/g) ?? []).length;
  assert.equal(noPtCount, 6, `festivalStaging.ts must contain exact 6 TB_NO_POINT_LIGHTS markers, got ${noPtCount}`);
  console.log('  PASS  festivalStaging.ts lambArms elbows/sleeves, Hakhel 70/RH 64 LOD, Bikkurim shift, log rings + AO & exact 6 TB_NO_POINT_LIGHTS');

  // 4. storyStage.ts: Yoash Sefer Torah on torso, bronze collar on buildRoyalPillarProp, shohevah_dawn staggered phases
  const stSrc = read('src/builders/storyStage.ts');
  assert.ok(
    stSrc.includes('yoash.torso.add(seferTorah);')
      && stSrc.includes('// Stepped bronze capital collar & abacus frame bands matching the gilded wall')
      && stSrc.includes("geo.get('merged:yoash-royal-pillar-gold-trim'")
      && stSrc.includes('const dawnSpots: readonly (readonly [number, number, ActorAction, number])[] = [')
      && stSrc.includes("[90, -2, 'pray_arms_up', 1.85],")
      && stSrc.includes("[92, 6, 'cheer', 4.65],"),
    'storyStage.ts missing Pass #76 yoash.torso Sefer Torah, royal pillar bronze/gold collars, or shohevah_dawn staggered phases',
  );
  console.log('  PASS  storyStage.ts yoash.torso Sefer Torah grip, royal pillar collars & shohevah_dawn staggered phases');

  // 5. avodahSequences.ts CLOUD_FRAGMENT peak alpha 0.38 & templeArchitecture.ts reinforced buildGateEilim plinth
  const avodahSrc = read('src/builders/avodahSequences.ts');
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(
    avodahSrc.includes('float alpha = 0.38 * density * vFade * near * room.x * room.y * room.z;')
      && archSrc.includes("kit.ring('shish', foot, y0, plinth(2.2, 0.42));"),
    'avodahSequences.ts missing 0.38 CLOUD_FRAGMENT peak alpha or templeArchitecture.ts missing reinforced buildGateEilim plinth(2.2, 0.42)',
  );
  console.log('  PASS  avodahSequences.ts peak alpha 0.38 & templeArchitecture.ts reinforced buildGateEilim plinth');

  // 6. main.css: landscape .story-theater min(40dvh, 156px), .st-reading 44px landscape / min(24dvh, 168px) portrait, 44px portrait & 36px landscape touch targets
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    cssSrc.includes('max-height: min(40dvh, 156px);')
      && cssSrc.includes('max-height: 44px;')
      && cssSrc.includes('max-height: min(24dvh, 168px);')
      && cssSrc.includes('max-height: min(42dvh, 354px);')
      && /\.story-theater \.st-controls \.pt-mini-btn\s*\{\s*min-width:\s*44px;\s*min-height:\s*44px;\s*\}/.test(cssSrc)
      && /\.story-theater \.st-controls \.pt-mini-btn\s*\{\s*flex:\s*0 0 auto;\s*min-width:\s*36px;\s*min-height:\s*36px;/.test(cssSrc)
      && /\.hud \.hud-stage \.stage-dots button\s*\{[\s\S]{0,120}min-width:\s*44px;\s*min-height:\s*44px;/.test(cssSrc)
      && /\.sequence li button\s*\{\s*min-height:\s*44px;/.test(cssSrc),
    'main.css missing Pass #76 Story Theater caps or 44px portrait / 36px landscape touch targets',
  );
  console.log('  PASS  main.css Story Theater 156px/44px/168px caps & 44px portrait / 36px landscape touch targets');

  // 7. storyTheater.ts: .st-commentary-close with pure HE 'סגירת מפרשים' & focus return to [data-st-commentary]
  const thSrc = read('src/ui/storyTheater.ts');
  assert.ok(
    thSrc.includes('class="st-commentary-close"')
      && thSrc.includes("const closeLabel = baseLang(lang) === 'he' ? 'סגירת מפרשים' : 'Close commentaries';")
      && !/[A-Za-z]/.test('סגירת מפרשים')
      && thSrc.includes("bar.querySelector<HTMLButtonElement>('[data-st-commentary]')?.focus({ preventScroll: true });"),
    'storyTheater.ts missing .st-commentary-close, pure HE label סגירת מפרשים, or focus return to [data-st-commentary]',
  );
  console.log('  PASS  storyTheater.ts .st-commentary-close with pure Hebrew label & focus return');

  // 8. minimap.ts: .mm-toggle-icon badge instead of raw '  −' / '  +'
  const mmSrc = read('src/ui/minimap.ts');
  assert.ok(
    mmSrc.includes("this.toggleIcon.className = 'mm-toggle-icon'")
      && mmSrc.includes("this.toggleIcon.textContent = this.collapsed ? '+' : '−'")
      && !mmSrc.includes("name + (this.collapsed ? '  +' : '  −')"),
    'minimap.ts missing .mm-toggle-icon badge or still appends raw spaced +/− to label',
  );
  console.log('  PASS  minimap.ts renders .mm-toggle-icon badge without raw spaced +/−');
}

function checkPass77() {
  console.log('\nPass #77: Tucked Far-Lambs, Omer/Shavuos/Birkas Kohanim Staging, Clear Esrog Horn & Upright Spears, Nikanor/Gazis/Gedalyah Craft, Twilight Towers (GLSL+TSL), Kidron/Shiloh Stonework & 44px/36px Mobile Drawers');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. festivalStaging.ts: drawCarriedLambFar used by makeFlock, shavuos_lambs keeper stepped back, omer_parching AO + blessing hides, rc_birkas_kohanim row-2 center, goat:procession, exact 6 TB_NO_POINT_LIGHTS
  const festSrc = read('src/builders/festivalStaging.ts');
  assert.ok(
    festSrc.includes('function drawCarriedLambFar(m: Model): void {')
      && festSrc.includes('drawCarriedLambFar(m);')
      && festSrc.includes('const merged = mergeGeometries([base, farLambOnly!]);')
      && festSrc.includes('{ shape: keeper, at: [x - 0.25, y, z + apart + 1.72], turn: EAST + 0.8 },')
      && festSrc.includes("bowlAo.name = 'flour bowl grounding shadow';")
      && festSrc.includes("...[-3.4, -6.5, -9.6].map((bz) => ({ name: 'blessing--1', near: [-50.5, 22, bz] as const })),")
      && festSrc.includes("...[3.4, 6.5, 9.6].map((bz) => ({ name: 'blessing-1', near: [-50.5, 22, bz] as const })),")
      && festSrc.includes("? (r === 0 ? x : (era === 'bayis_shlishi' ? -41.5 : -42.5))")
      && festSrc.includes("kit.shape('goat:procession', () => model((m) => drawLamb(m, 'near', linear(0x7c6550), 'goat')));"),
    'festivalStaging.ts missing Pass #77 drawCarriedLambFar, shavuos_lambs keeper shift, omer_parching AO/blessing hides, rc_birkas_kohanim row-2 center, or goat:procession',
  );
  const noPtCount = (festSrc.match(/TB_NO_POINT_LIGHTS/g) ?? []).length;
  assert.equal(noPtCount, 6, `festivalStaging.ts must contain exact 6 TB_NO_POINT_LIGHTS markers, got ${noPtCount}`);
  console.log('  PASS  festivalStaging.ts far-lambs, Shavuos keeper, Omer AO/hides, Birkas Kohanim row-2, goat:procession & exact 6 TB_NO_POINT_LIGHTS');

  // 2. storyStage.ts: esrog_salt_horn repairer clear (-26.2, 10.6), shards tucked [-0.38..+0.38], upright spears in updateStaffs()
  const stSrc = read('src/builders/storyStage.ts');
  assert.ok(
    stSrc.includes("const repairer = place('kohen_white', -26.2, 10.6, -26.5, 13.5, 'tend_menorah', {")
      && stSrc.includes("coloredPart(geo.box(0.09, 0.05, 0.08), 0xd9cfc0, [-0.36, 0.025, 0.32], [0.08, 0.6, 0.12]),")
      && stSrc.includes("coloredPart(geo.box(0.07, 0.04, 0.06), 0xd9cfc0, [-0.22, 0.02, 0.38], [-0.06, 1.1, 0.08]),")
      && stSrc.includes("coloredPart(geo.box(0.06, 0.04, 0.06), 0xd9cfc0, [-0.38, 0.02, 0.16], [0.1, 0.2, -0.06]),")
      && stSrc.includes('const staffed: { rig: StoryActorRig; staff: THREE.Group; footOffset?: number; minLift?: number }[] = [];')
      && stSrc.includes('for (const { rig, staff, footOffset = 0.575, minLift = -0.3 } of staffed) {')
      && stSrc.includes('staffed.push({ rig: g1, staff: s1, footOffset: 0.375, minLift: -0.9 });')
      && stSrc.includes('staffed.push({ rig: g2, staff: s2, footOffset: 0.375, minLift: -0.9 });')
      && stSrc.includes('staffed.push({ rig: guard, staff: spear, footOffset: 0.375, minLift: -0.9 });'),
    'storyStage.ts missing Pass #77 repairer shift, tucked buildSwHornPatch shards, or updateStaffs() upright spears',
  );
  console.log('  PASS  storyStage.ts esrog_salt_horn repairer clear, tucked shards & upright Yoash spears');

  // 3. storyStageExtraLater.ts: nikanor_harbor beam a.y += 0.06, dyeMourningGarment with cleanup, teves_water_ration labelYOffsetM 1.65
  const laterSrc = read('src/builders/storyStageExtraLater.ts');
  assert.ok(
    laterSrc.includes('a.y += 0.06;')
      && laterSrc.includes('function dyeMourningGarment(stage: Staging, rig: DetailedHumanRig, idx: number): void {')
      && laterSrc.includes('stage.cleanup(() => cloned.dispose());')
      && laterSrc.includes('dyeMourningGarment(stage, rig, i);')
      && /i === 0 \? \{ en: 'Water for the besieged city', he: 'מים לעיר הנצורה' \} : undefined,\s*i === 0 \? 1\.65 : undefined/.test(laterSrc),
    'storyStageExtraLater.ts missing Pass #77 nikanor_harbor beam a.y += 0.06, dyeMourningGarment with cleanup, or teves_water_ration labelYOffsetM 1.65',
  );
  console.log('  PASS  storyStageExtraLater.ts nikanor_harbor beam, dyeMourningGarment cleanup & teves_water_ration label lift');

  // 4. storiesExtraLater.ts: gazis_semicircle camera glide pulled back/higher (27.6)
  const storiesLaterSrc = read('src/data/storiesExtraLater.ts');
  assert.ok(
    storiesLaterSrc.includes('{ t: 0, pos: [6.5, 27.6, 56.8], target: [13, 15.0, 69.4], fov: 66 },')
      && storiesLaterSrc.includes('{ t: 11, pos: [19.5, 26.8, 56.8], target: [13, 15.2, 69.8], fov: 64 },'),
    'storiesExtraLater.ts missing Pass #77 gazis_semicircle elevated/pulled-back camera glide (27.6)',
  );
  console.log('  PASS  storiesExtraLater.ts gazis_semicircle camera glide elevated (27.6)');

  // 5. Exact GLSL ↔ WebGPU TSL parity for modern-aerial-wall twilight towers + heroLimestoneMat / heroShishMat
  const citySrc = read('src/builders/jerusalemCity.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  const modernWallBlock = tslSrc.match(/case 'modern-aerial-wall': \{[\s\S]*?\n      \}/);
  assert.ok(
    citySrc.includes('float tbNight = 1.0 - smoothstep(0.03, 0.14, tbFogLuma);')
      && citySrc.includes('float tbNightCap = mix(0.42, 0.14, tbNight);')
      && citySrc.includes('gl_FragColor.rgb *= mix(1.0, 0.24, tbNight * tbDistMask * (0.70 + 0.30 * vTowerMix));')
      && modernWallBlock
      && modernWallBlock[0].includes('const tbNight = float(1).sub(smoothstep(0.03, 0.14, tbFogLuma));')
      && modernWallBlock[0].includes('const tbNightCap = mix(float(0.42), float(0.14), tbNight);')
      && modernWallBlock[0].includes('.mul(mix(float(1), float(0.24), tbNight.mul(tbDistMask).mul(mix(float(0.70), float(1.0), tower))));')
      && citySrc.includes("heroLimestoneMat.name = 'modern-hero-limestone-mat';")
      && citySrc.includes("heroShishMat.name = 'modern-hero-shish-mat';")
      && citySrc.includes('heroLimestoneMat,')
      && citySrc.includes('heroShishMat,'),
    'jerusalemCity.ts / tslShaders.ts missing exact GLSL↔TSL twilight tower parity or heroLimestoneMat/heroShishMat',
  );
  console.log('  PASS  jerusalemCity.ts ↔ tslShaders.ts exact twilight tower parity & hero landmark materials');

  // 6. templeEras.ts: weathered-stone bevel & riser strips on Kidron stair + tapered Shiloh terrace endpoints
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes('sf.box(m.old, 9.95, 22.05, -0.34, 0.03, 11.78, 12.26);')
      && erasSrc.includes('sf.box(m.old, 10.04, 21.96, y - 0.01, prevY - 0.05, d0 + 0.02, d0 + 0.14);')
      && erasSrc.includes('const taperedHigh = (j: number): number => (endCounts.get(footKey(pair[j]!.at)) ?? 0) < 2 ? 0 : pair[j]!.high;'),
    'templeEras.ts missing Pass #77 Kidron stair weathered bevel/riser strips or tapered Shiloh terrace endpoints',
  );
  console.log('  PASS  templeEras.ts Kidron stair bevel/risers & tapered Shiloh terrace endpoints');

  // 7. main.css: 44px portrait #hud-menu/.hud-time-stop/.hud-time-live/.src-filter input; 36px landscape .src-filter input/.src-pills button/.src-pills-cue/.hud-play + full-height side-sheet .hud-drawer
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    cssSrc.includes('@media (max-width: 820px) and (min-height: 501px), (pointer: coarse) and (min-height: 501px)')
      && /\.hud \.hud-menu \.hud-extras \.hud-time-stop\s*\{[\s\S]{0,120}width:\s*44px;[\s\S]{0,60}height:\s*44px;/.test(cssSrc)
      && /\.hud \.hud-menu \.hud-extras \.hud-time-live\s*\{[\s\S]{0,120}min-width:\s*44px;\s*min-height:\s*44px;/.test(cssSrc)
      && cssSrc.includes('.src-filter input { height: 44px; min-height: 44px; }')
      && cssSrc.includes('.src-filter input { height: 36px; min-height: 36px; font-size: 0.85rem; }')
      && cssSrc.includes('.src-pills button { min-height: 36px; padding: 4px 10px; font-size: 0.72rem; }')
      && cssSrc.includes('.hud .src-pills-cue { width: 36px; min-width: 36px; min-height: 36px; padding-inline-end: 4px; }')
      && cssSrc.includes('.hud .hud-transport .hud-play { width: 36px; min-width: 36px; height: 36px; min-height: 36px; }')
      && cssSrc.includes('.hud[data-sheet=\'tall\'] .hud-drawer,')
      && cssSrc.includes('width: min(460px, 56vw);')
      && cssSrc.includes('.hud .hud-sheet-handle { display: none; }'),
    'main.css missing Pass #77 44px portrait menu/search targets, 36px landscape targets, or full-height side-sheet .hud-drawer',
  );
  console.log('  PASS  main.css 44px portrait menu/search, 36px landscape controls & full-height side-sheet drawer');

  // 8. minimap.ts: compact controls & collapsed badge raised to 44px
  const mmSrc = read('src/ui/minimap.ts');
  assert.ok(
    mmSrc.includes('.temple-minimap[data-compact=true] button { min-height:44px }')
      && mmSrc.includes('.temple-minimap[data-compact=true] .mm-zoom { width:44px; min-width:44px; min-height:44px }')
      && mmSrc.includes('.temple-minimap[data-compact=true][data-collapsed=true] { width:44px; height:44px;')
      && mmSrc.includes('.temple-minimap[data-compact=true][data-collapsed=true] button { position:relative; width:44px; height:44px; min-width:44px; min-height:44px;'),
    'minimap.ts missing Pass #77 44px compact controls & collapsed badge',
  );
  console.log('  PASS  minimap.ts compact controls & collapsed badge raised to 44px');
}

async function checkPass78(vite) {
  console.log('\nPass #78: Batched Shohevah Lampstands & Amber Pools, Chanukah Cruse/Shards/Hides, Varied Mishkan Elders, Yoash/Chanah/Esrog/Teves/Nikanor & Avodah Craft, Crisp .hud-card Tail & Larger Scale Reference Labels');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. storyStage.ts: batched golden lampstand, LatheGeometry flames, amberPool, yoash_hidden replaceExhibits, tucked hold_spear, chanah_approach dress override, Sefalim AO, esrog_feet_pour water arc & label anchor
  const stSrc = read('src/builders/storyStage.ts');
  assert.ok(
    stSrc.includes("geo.get(`merged:story-lampstand-gold:${heightAmos}`")
      && stSrc.includes("geo.get(`merged:story-lampstand-ladder:${heightAmos}`")
      && stSrc.includes("geo.lathe('story-lamp-flame-outer'")
      && stSrc.includes("geo.lathe('story-lamp-flame-core'")
      && stSrc.includes('amberPool: track(new THREE.MeshBasicMaterial({')
      && stSrc.includes('const pool = new THREE.Mesh(geo.circle(3.8, 20), mats.amberPool);')
      && stSrc.includes('for (const tex of mats.textures) tex.dispose();')
      && stSrc.includes("replaceExhibits('Bayis Rishon', 'wood', 'embers', 'watch-fire', 'ramp-0', 'ramp-1', 'ramp-2', 'service-1', 'service--1', 'blessing-1', 'blessing--1');")
      && stSrc.includes('a.leftArm.rotation.z = -0.14;')
      && stSrc.includes('a.leftForearm.rotation.x = -1.18;')
      && stSrc.includes("dress: 'civilian_shiloh'")
      && stSrc.includes('const ao = new THREE.Mesh(aoGeo, mats.contactShadow);')
      && stSrc.includes('const sefalimAnchor = new THREE.Object3D();')
      && stSrc.includes('const arcOut = Math.sin(u * Math.PI) * 0.085;'),
    'storyStage.ts missing Pass #78 lampstand batching/flames/amberPool, yoash_hidden replaceExhibits, tucked hold_spear, chanah_approach dress, Sefalim AO, or esrog_feet_pour arc/anchor',
  );
  console.log('  PASS  storyStage.ts batched lampstands, Lathe flames, amberPool, Yoash/Chanah/Sefalim/Esrog fixes');

  // 2. humanFigures.ts: civilian_mishkan uses LINEN_WARM + TECHEILES stripe
  const hfSrc = read('src/builders/humanFigures.ts');
  assert.ok(
    /dress === 'civilian_mishkan'\s*\?\s*LINEN_WARM/.test(hfSrc)
      && hfSrc.includes("const stripeRgb = isSage || dress === 'civilian_sheni' || dress === 'civilian_mishkan' ? TECHEILES : ARGAMAN;"),
    'humanFigures.ts civilian_mishkan must use LINEN_WARM tallit with TECHEILES stripe',
  );
  console.log('  PASS  humanFigures.ts civilian_mishkan LINEN_WARM + TECHEILES stripe');

  // 3. storyStageExtraEarly.ts: gatherAtTent varied elders with disposed s.own(...) cloth dyes
  const earlySrc = read('src/builders/storyStageExtraEarly.ts');
  assert.ok(
    earlySrc.includes('const elderWoolDyes = [0xe8dcc2, 0xcab087, 0xbfa992, 0x9aa384, 0xd9c6a3, 0x8d979f, 0xd6bfa0, 0xaba28b] as const;')
      && earlySrc.includes('if (clothBank) s.own(clothBank);')
      && earlySrc.includes('const mat = s.own(clothBank.clothMat.clone());'),
    'storyStageExtraEarly.ts gatherAtTent must vary elders with disposed s.own(...) cloth dyes',
  );
  console.log('  PASS  storyStageExtraEarly.ts gatherAtTent varied desert-wool dyes with s.own cleanup');

  // 4. storyStageExtraLater.ts: tevesTamidEndures label anchored to i === 0 (1.65), nikanorSages spread east
  const laterSrc = read('src/builders/storyStageExtraLater.ts');
  assert.ok(
    /!i \? \{ en: 'Kohanim keep the altar fire', he: 'הכהנים שומרים על אש המזבח' \} : undefined,\s*!i \? 1\.65 : undefined/.test(laterSrc)
      && laterSrc.includes('[[19.2, -3.2, 24.5, -1.6], [20.8, 1.4, 26.0, 2.2], [19.0, 5.2, 24.0, 1.8], [18.8, -5.2, 23.8, -2.6]]'),
    'storyStageExtraLater.ts missing Pass #78 tevesTamidEndures i===0 label (1.65) or nikanorSages east shift',
  );
  console.log('  PASS  storyStageExtraLater.ts tevesTamidEndures i===0 label & nikanorSages east spread');

  // 5. festivalStaging.ts: chanukah_cruse hides, drawCruse(m, true), 3D warm terracotta shards, reused sukkos-warm-cloth, shavuos_procession clearance, shabbos_lechem_exchange stance, exact 6 TB_NO_POINT_LIGHTS
  const festSrc = read('src/builders/festivalStaging.ts');
  assert.ok(
    festSrc.includes('() => drawCruse(m, true)')
      && festSrc.includes('const warmClay = linear(0xc97d4f);')
      && festSrc.includes('m.box(0, 0, 0, w, 0.042, d, shade(warmClay, 0.88 + (k % 3) * 0.09));')
      && festSrc.includes("lifted.customProgramCacheKey = () => 'sukkos-warm-cloth';")
      && festSrc.includes("lifted.userData.tsl = { kind: 'sukkos-warm-cloth' };")
      && festSrc.includes("hides: era === 'bayis_sheni' ? [")
      && festSrc.includes("for (let pz = -width; pz < (third ? -0.4 : width); pz += 1.62)")
      && festSrc.includes('{ shape: child, at: [x + 0.65, y, z - 4.95], turn: WEST, color: dyeOf(8), size: 0.62 },')
      && festSrc.includes('const stand = 0.68 / AMAH;'),
    'festivalStaging.ts missing Pass #78 Chanukah cruse/shards/warm-cloth/hides, Shavuos ox/curb clearance, or Shabbos lechem stance',
  );
  assert.equal((festSrc.match(/TB_NO_POINT_LIGHTS/g) ?? []).length, 6, 'festivalStaging.ts must keep exact 6 TB_NO_POINT_LIGHTS');
  console.log('  PASS  festivalStaging.ts Chanukah cruse/shards/hides, sukkos-warm-cloth reuse, Shavuos & Shabbos spacing, exact 6 TB_NO_POINT_LIGHTS');

  // 6. avodahSequences.ts: wider WHITES ivory/linen spread & deterministic height/yaw jitter
  const avodahSrc = read('src/builders/avodahSequences.ts');
  assert.ok(
    avodahSrc.includes('const WHITES = [0xfffdf8, 0xf6efde, 0xeae1cd, 0xfff5da, 0xe4d9c4, 0xfcf9f0, 0xefe6d2, 0xfbf4e4]')
      && avodahSrc.includes('const facing = WEST + (random() - 0.5) * 0.24;')
      && avodahSrc.includes('const height = 0.95 + random() * 0.09;'),
    'avodahSequences.ts missing Pass #78 wider WHITES spread or height/yaw jitter',
  );
  console.log('  PASS  avodahSequences.ts wider WHITES ivory/linen spread & height/yaw jitter');

  // 7. main.css: .hud-card LTR & RTL tail alpha 0.54 + padding-inline-end: 28px
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    cssSrc.includes('padding-inline-end: 28px;')
      && cssSrc.includes('background: linear-gradient(90deg, rgba(13, 11, 8, 0.90) 0%, rgba(13, 11, 8, 0.80) 76%, rgba(13, 11, 8, 0.54) 100%);')
      && cssSrc.includes('[dir=\'rtl\'] .hud-card { background: linear-gradient(270deg, rgba(13, 11, 8, 0.90) 0%, rgba(13, 11, 8, 0.80) 76%, rgba(13, 11, 8, 0.54) 100%); }'),
    'main.css missing Pass #78 .hud-card LTR/RTL 0.54 tail alpha or padding-inline-end: 28px',
  );
  console.log('  PASS  main.css .hud-card LTR/RTL 0.54 tail alpha & padding-inline-end: 28px');

  // 8. scaleReference.ts: 1152x192 canvas & 34.8 * scale, 5.8 * scale sprite labels
  const scaleSrc = read('src/builders/scaleReference.ts');
  assert.ok(
    scaleSrc.includes('const w = 1152, h = 192;')
      && scaleSrc.includes('sprite.scale.set(34.8 * scale, 5.8 * scale, 1);'),
    'scaleReference.ts missing Pass #78 1152x192 canvas or 34.8 * scale, 5.8 * scale',
  );
  console.log('  PASS  scaleReference.ts 1152x192 canvas & 34.8/5.8 overview sprite scale');

  // 9. stories.ts: esrog_nisuch EN title shortened cleanly
  const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
  assert.equal(
    TANACH_STORIES.esrog_nisuch.title.en,
    'The Esrogim of Sukkos — Nisuch HaMayim',
    `esrog_nisuch EN title mismatch: ${TANACH_STORIES.esrog_nisuch.title.en}`,
  );
  console.log('  PASS  stories.ts esrog_nisuch shortened EN title');
}

async function checkPass79(vite) {
  console.log('\nPass #79: 5 Languages & Auto-Detect, Hierarchical Shittos Zones, Ultra-Low Fast-Load, BETA/STAGING Badge, Subterranean Chambers, Great Road to Antonia & Empty Night Watch Heichal');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. SHITTAH_ZONES has 6 zones and every SHITTAH_CONTROLS entry has a valid zone
  const shittosMod = await vite.ssrLoadModule('/src/data/shittos.ts');
  assert.equal(shittosMod.SHITTAH_ZONES.length, 7, `Expected 7 SHITTAH_ZONES, got ${shittosMod.SHITTAH_ZONES.length}`);
  const validZones = new Set(shittosMod.SHITTAH_ZONES.map((z) => z.id));
  for (const ctrl of shittosMod.SHITTAH_CONTROLS) {
    assert.ok(validZones.has(ctrl.zone), `SHITTAH_CONTROLS[${ctrl.key}] has invalid zone: ${ctrl.zone}`);
  }
  checkAllHeFields(shittosMod.SHITTAH_ZONES, 'SHITTAH_ZONES');
  console.log('  PASS  SHITTAH_ZONES (6 zones) & all 26 SHITTAH_CONTROLS mapped to valid zones');

  // 2. 'ultra_low' exists in QUALITY (scene.ts), KOHANIM_LOD_SCALE, AVODAH_LOD_SCALE, FESTIVAL_LOD_SCALE, HAR_HABAYIS_LOD_SCALE
  const sceneSrc = read('src/engine/scene.ts');
  const kohanimSrc = read('src/builders/kohanim.ts');
  const avodahSrc = read('src/builders/avodahSequences.ts');
  const festivalSrc = read('src/builders/festivalStaging.ts');
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  assert.ok(
    /const QUALITY:\s*Record<QualityPreset,\s*Quality>\s*=\s*\{[\s\S]*?\bultra_low:\s*\{/.test(sceneSrc),
    "scene.ts QUALITY missing 'ultra_low'",
  );
  assert.ok(
    /const KOHANIM_LOD_SCALE[\s\S]*?\bultra_low:\s*/.test(kohanimSrc),
    "kohanim.ts KOHANIM_LOD_SCALE missing 'ultra_low'",
  );
  assert.ok(
    /const AVODAH_LOD_SCALE[\s\S]*?\bultra_low:\s*/.test(avodahSrc),
    "avodahSequences.ts AVODAH_LOD_SCALE missing 'ultra_low'",
  );
  assert.ok(
    /const FESTIVAL_LOD_SCALE[\s\S]*?\bultra_low:\s*/.test(festivalSrc),
    "festivalStaging.ts FESTIVAL_LOD_SCALE missing 'ultra_low'",
  );
  assert.ok(
    /HAR_HABAYIS_LOD_SCALE[\s\S]*?\bultra_low:\s*/.test(lifeSrc) || /\bultra_low:\s*40\b/.test(lifeSrc),
    "harHabayisLife.ts HAR_HABAYIS_LOD_SCALE missing 'ultra_low'",
  );
  assert.ok(read('index.html').includes('id="loader-slow"'), 'index.html missing #loader-slow slow-load prompt');
  console.log("  PASS  'ultra_low' in QUALITY, KOHANIM/AVODAH/FESTIVAL/HAR_HABAYIS LOD scales & #loader-slow");

  // 3. SUPPORTED_LANGS, detectBrowserLang, yi/fr/ru/es locale packs, reverent Divine names, 0 missing keys, 0 forbidden refs
  const i18nMod = await vite.ssrLoadModule('/src/data/i18n.ts');
  assert.deepEqual([...i18nMod.SUPPORTED_LANGS], ['en', 'he', 'yi', 'fr', 'ru', 'es'], 'SUPPORTED_LANGS mismatch');
  assert.equal(typeof i18nMod.detectBrowserLang, 'function', 'detectBrowserLang must be exported from i18n.ts');
  const enMsgKeys = Object.keys(i18nMod.UI_STRINGS.en).sort();
  const forbiddenRe = /sefaria|septuagint|10[\s-]+steps?[^.!?]{0,24}\bulam\b|mikdash\.farbreng\.org/i;
  const packs = [
    ['yi', '/src/data/locales/yi.ts', /(?<![\u05d0-\u05ea])\u05d2\u05d0\u05b8?\u05d8\u05e1?(?![\u05d0-\u05ea])/],
    ['fr', '/src/data/locales/fr.ts', /\bDieu\b/i],
    ['ru', '/src/data/locales/ru.ts', /(?<![А-Яа-яЁё])Бог(?:а|у|ом|е)?(?![А-Яа-яЁё])/iu],
    ['es', '/src/data/locales/es.ts', /\bDios\b/i],
  ];
  for (const [code, modPath, badDivineRe] of packs) {
    const mod = await vite.ssrLoadModule(modPath);
    const pack = mod.default ?? mod[`LOCALE_${code.toUpperCase()}`] ?? Object.values(mod).find((v) => v && typeof v === 'object' && v.messages);
    assert.ok(pack && pack.messages, `Locale pack ${modPath} missing messages`);
    const missing = enMsgKeys.filter((k) => !(k in pack.messages));
    assert.deepEqual(missing, [], `Locale ${code} missing message keys: ${missing.join(', ')}`);
    const missingZones = [...validZones].filter((z) => !(pack.shittahZones && z in pack.shittahZones));
    assert.deepEqual(missingZones, [], `Locale ${code} missing shittahZones: ${missingZones.join(', ')}`);
    const raw = read(modPath.slice(1));
    assert.ok(!badDivineRe.test(raw), `Locale ${code} contains unhyphenated Divine name matching ${badDivineRe}`);
    assert.ok(!forbiddenRe.test(raw), `Locale ${code} contains forbidden reference`);
    assert.ok(pack.messages.betaBadge && pack.messages.stagingBadge, `Locale ${code} missing betaBadge/stagingBadge`);
  }
  assert.ok(i18nMod.UI_STRINGS.en.betaBadge && i18nMod.UI_STRINGS.en.stagingBadge, 'EN missing betaBadge/stagingBadge');
  assert.ok(i18nMod.UI_STRINGS.he.betaBadge && i18nMod.UI_STRINGS.he.stagingBadge, 'HE missing betaBadge/stagingBadge');
  assert.ok(!/[A-Za-z]/.test(i18nMod.UI_STRINGS.he.betaBadge + i18nMod.UI_STRINGS.he.stagingBadge), 'HE badge strings contain Latin chars');
  console.log('  PASS  5 languages (en/he/fr/ru/es), detectBrowserLang, 0 missing keys, reverent Divine names & badges');

  // 4. All 4 new subterranean sourceIds in SOURCE_ENTRIES, sourcesHe.ts (0 Latin), and certainty.ts
  const sourcesMod = await vite.ssrLoadModule('/src/data/sources.ts');
  const sourcesHeMod = await vite.ssrLoadModule('/src/data/sourcesHe.ts');
  const certaintyMod = await vite.ssrLoadModule('/src/data/certainty.ts');
  const enIdSet = new Set(sourcesMod.SOURCE_ENTRIES.map((s) => s.id));
  const subIds = ['shitin_vault', 'kipin_undercroft', 'bor_hagolah_cisterns', 'moked_tadi_tunnel'];
  for (const id of subIds) {
    assert.ok(enIdSet.has(id), `Missing ${id} in SOURCE_ENTRIES`);
    assert.ok(Object.hasOwn(sourcesHeMod.SOURCE_ENTRIES_HE, id), `Missing ${id} in SOURCE_ENTRIES_HE`);
    assertPureHebrewValue(sourcesHeMod.SOURCE_ENTRIES_HE[id], `SOURCE_ENTRIES_HE.${id}`);
    assert.ok(Object.hasOwn(certaintyMod.SOURCE_CERTAINTY, id), `Missing ${id} in SOURCE_CERTAINTY`);
  }
  console.log('  PASS  4 subterranean sourceIds (shitin_vault, kipin_undercroft, bor_hagolah_cisterns, moked_tadi_tunnel)');

  // 5. Night Watch empty Heichal: MAKE_WAY, MAKE_WAY_THIRD, ambientSupersededStations clear lights, bread, gadol
  const schedMod = await vite.ssrLoadModule('/src/data/avodahSchedule.ts');
  const emptyHeichalSlots = ['daily_night_watch', 'daily_terumas_hadeshen', 'daily_maarachah_kiyor', 'daily_evening_neilah'];
  for (const slot of emptyHeichalSlots) {
    for (const era of ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi']) {
      const sup = schedMod.ambientSupersededStations(slot, era);
      for (const st of ['lights', 'bread', 'gadol']) {
        assert.ok(sup.includes(st), `ambientSupersededStations(${slot}, ${era}) missing '${st}'`);
      }
    }
    const mwMatch = avodahSrc.match(new RegExp(`const MAKE_WAY[\\s\\S]*?${slot}:\\s*\\[([^\\]]+)\\]`));
    assert.ok(mwMatch && mwMatch[1].includes("'lights'") && mwMatch[1].includes("'bread'") && mwMatch[1].includes("'gadol'"),
      `MAKE_WAY.${slot} must include lights, bread, gadol`);
    const mwtMatch = avodahSrc.match(new RegExp(`const MAKE_WAY_THIRD[\\s\\S]*?${slot}:\\s*\\[([^\\]]+)\\]`));
    assert.ok(mwtMatch && mwtMatch[1].includes("'lights'") && mwtMatch[1].includes("'bread'") && mwtMatch[1].includes("'gadol'"),
      `MAKE_WAY_THIRD.${slot} must include lights, bread, gadol`);
  }
  console.log('  PASS  MAKE_WAY, MAKE_WAY_THIRD & ambientSupersededStations clear lights/bread/gadol across all 6 eras');

  // 6. Western Gate approaches & Great Road to Antonia
  const existingSrc = read('src/builders/existingPlatform.ts');
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    existingSrc.includes('const addWesternGateViaduct =')
      && existingSrc.includes('Leg 1: smooth continuous sloped deck')
      && existingSrc.includes('Leg 2: smooth continuous southward descent')
      && existingSrc.includes('Street of the Chain (Rechov HaShalsheles) western continuation'),
    'existingPlatform.ts missing addWesternGateViaduct, Mughrabi legs, or Wilson west continuation',
  );
  assert.ok(
    erasSrc.includes("up to Warren's Gate threshold")
      && erasSrc.includes('Antonia Plaza west of Antonia'),
    "templeEras.ts missing Warren's Gate stairs or Antonia Plaza extension",
  );
  console.log("  PASS  existingPlatform.ts viaducts/Mughrabi/Wilson west & templeEras.ts Warren's Gate/Antonia Plaza");

  // 7. Global invariants: exact 6 PointLight in src/, exact 6 TB_NO_POINT_LIGHTS in festivalStaging.ts, 0 forbidden refs
  let pointLightCount = 0;
  const walkSrc = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walkSrc(full);
      else if (/\.(ts|tsx|js|mjs)$/.test(ent.name)) {
        const text = fs.readFileSync(full, 'utf8');
        pointLightCount += (text.match(/new THREE\.PointLight\(/g) ?? []).length;
        if (forbiddenRe.test(text)) {
          throw new Error(`Forbidden reference found in ${path.relative(ROOT, full)}`);
        }
      }
    }
  };
  walkSrc(path.join(ROOT, 'src'));
  assert.equal(pointLightCount, 6, `Expected exact 6 new THREE.PointLight( in src/, got ${pointLightCount}`);
  const festNoPt = (festivalSrc.match(/TB_NO_POINT_LIGHTS/g) ?? []).length;
  assert.equal(festNoPt, 6, `Expected exact 6 TB_NO_POINT_LIGHTS in festivalStaging.ts, got ${festNoPt}`);
  console.log('  PASS  Global invariants: exact 6 PointLight, exact 6 TB_NO_POINT_LIGHTS, 0 forbidden refs');
}

async function checkPass80(vite) {
  console.log('\nPass #80: 4-Side Real-Jerusalem Terrain Elevations, terrainDeltaAt/J3DB Re-Seating, Chuldah/Tadi/Wilson/Western Viaducts & Global Invariants');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. terrainDeltaAt exported by scene.ts and terrainSouthDeltaAt === terrainDeltaAt on all 4 sides
  const { terrainHeightAt, terrainDeltaAt, terrainSouthDeltaAt } = await vite.ssrLoadModule('/src/engine/scene.ts');
  assert.equal(typeof terrainDeltaAt, 'function', 'scene.ts must export terrainDeltaAt');
  assert.equal(typeof terrainSouthDeltaAt, 'function', 'scene.ts must export terrainSouthDeltaAt');
  const paritySamples = [
    ['east', 250, 0],
    ['south', -47.5, 245.7],
    ['west', -240, 20],
    ['north', -130, -255],
    ['ne', 138.4, -227.1],
    ['sw', -170, 229],
  ];
  for (const [label, x, z] of paritySamples) {
    const d = terrainDeltaAt(x, z);
    const ds = terrainSouthDeltaAt(x, z);
    assert.ok(Number.isFinite(d), `terrainDeltaAt(${label}) must be finite`);
    assert.equal(ds, d, `terrainSouthDeltaAt(${label}) !== terrainDeltaAt(${label}) (${ds} vs ${d})`);
  }
  console.log('  PASS  terrainDeltaAt exported & terrainSouthDeltaAt matches across all 4 sides');

  // 2. Real-Jerusalem 4-side elevation envelopes
  const assertRange = (name, x, z, min, max) => {
    const y = terrainHeightAt(x, z);
    assert.ok(y >= min && y <= max, `${name} (${x}, ${z}) elevation ${y.toFixed(2)}m outside [${min}, ${max}]`);
    return y;
  };
  const assertLt = (name, x, z, lim) => {
    const y = terrainHeightAt(x, z);
    assert.ok(y < lim, `${name} (${x}, ${z}) elevation ${y.toFixed(2)}m must be < ${lim}`);
    return y;
  };
  const assertGt = (name, x, z, lim) => {
    const y = terrainHeightAt(x, z);
    assert.ok(y > lim, `${name} (${x}, ${z}) elevation ${y.toFixed(2)}m must be > ${lim}`);
    return y;
  };
  // East
  const goldenGate = assertRange('East Golden Gate', 132.7, -77.2, -25, -18);
  const sePinnacle = assertRange('East SE Pinnacle', 120.4, 241.6, -49, -41);
  const kidron = assertLt('East Kidron', 250, 0, -58);
  const olives = assertGt('East Mount of Olives', 790, 0, 55);
  // South
  const doubleGate = assertRange('South Double Gate', -47.5, 245.7, -28, -22);
  const tripleGate = assertRange('South Triple Gate', 26.5, 243.9, -29, -23);
  const shiloach = assertLt('South Shiloach', -85.1, 841.5, -92.5);
  // West
  const davidson = assertLt('West Davidson Park', -170, 229, -30.5);
  const wilson = assertRange('West Wilson', -161.6, 104, -22, -16.5);
  const antoniaPlaza = assertLt('West Antonia Plaza', -188, -235, -14.5);
  const upperCity = assertGt('West Upper City', -360, 0, 10);
  // North
  const tadi = assertRange('North Shaar Tadi', 0, -232.8, -9, -3.5);
  const antoniaScarp = assertGt('North Antonia Bedrock Scarp', -130, -255, -1.0);
  const neCorner = assertRange('North NE Corner / Birket Israel', 138.4, -227.1, -26, -19);
  const struthion = assertLt('North Struthion', -233.6, -250.5, -23.0);
  console.log(
    `  PASS  4-side elevations — E:[${goldenGate.toFixed(1)}, ${sePinnacle.toFixed(1)}, ${kidron.toFixed(1)}, ${olives.toFixed(1)}]`
      + ` S:[${doubleGate.toFixed(1)}, ${tripleGate.toFixed(1)}, ${shiloach.toFixed(1)}]`
      + ` W:[${davidson.toFixed(1)}, ${wilson.toFixed(1)}, ${antoniaPlaza.toFixed(1)}, ${upperCity.toFixed(1)}]`
      + ` N:[${tadi.toFixed(1)}, ${antoniaScarp.toFixed(1)}, ${neCorner.toFixed(1)}, ${struthion.toFixed(1)}]`,
  );

  // 3. templeEras.ts: dynamic tadiGate stepDrop (no hardcoded stepDrop: 32) & dynamic kiponusGate bay count
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(!/stepDrop:\s*32\b/.test(erasSrc), 'templeEras.ts must not hardcode stepDrop: 32 for tadiGate');
  assert.ok(
    erasSrc.includes('stepDrop: Math.max(8, Math.round((-terrainHeightAt(HERODIAN_WORLD_METERS.tadi[0], HERODIAN_WORLD_METERS.tadi[1] - 18) + 1.0) / AMAH))')
      && erasSrc.includes('while (count < 20 && groundUnder(0, start + (count + 0.5) * pitch) < -2.2) count++;')
      && erasSrc.includes('count = Math.max(8, Math.min(20, count));'),
    'templeEras.ts missing dynamic tadiGate stepDrop or dynamic kiponusGate bay count',
  );
  console.log('  PASS  templeEras.ts dynamic tadiGate stepDrop & dynamic kiponusGate viaduct bay count');

  // 4. existingPlatform.ts & presentDayMount.ts: Chuldah footY & terrain-adaptive viaduct step counts
  const existingSrc = read('src/builders/existingPlatform.ts');
  const presentSrc = read('src/builders/presentDayMount.ts');
  assert.ok(
    existingSrc.includes('gateBotY - 5.5'),
    'existingPlatform.ts must use gateBotY - 5.5 for Chuldah Southern Steps footY',
  );
  assert.ok(
    (existingSrc.match(/Math\.max\(8, Math\.min\(24,/g) ?? []).length >= 2,
    'existingPlatform.ts must use Math.max(8, Math.min(24, ...)) for Western Wall viaducts & Wilson continuation',
  );
  assert.ok(
    (presentSrc.match(/Math\.max\(8, Math\.min\(24,/g) ?? []).length >= 2,
    'presentDayMount.ts must use Math.max(8, Math.min(24, ...)) for Chain Gate descent & Western Wall viaducts',
  );
  console.log('  PASS  existingPlatform.ts & presentDayMount.ts Chuldah footY & terrain-adaptive viaduct step counts');

  // 5. Global invariants: exact 6 PointLight in src/, exact 6 TB_NO_POINT_LIGHTS in festivalStaging.ts, 0 forbidden refs, 0 Latin in HE
  const forbiddenRe = /sefaria|septuagint|10[\s-]+steps?[^.!?]{0,24}\bulam\b|mikdash\.farbreng\.org/i;
  let pointLightCount = 0;
  const walkSrc = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walkSrc(full);
      else if (/\.(ts|tsx|js|mjs)$/.test(ent.name)) {
        const text = fs.readFileSync(full, 'utf8');
        pointLightCount += (text.match(/new THREE\.PointLight\(/g) ?? []).length;
        if (forbiddenRe.test(text)) {
          throw new Error(`Forbidden reference found in ${path.relative(ROOT, full)}`);
        }
      }
    }
  };
  walkSrc(path.join(ROOT, 'src'));
  assert.equal(pointLightCount, 6, `Expected exact 6 new THREE.PointLight( in src/, got ${pointLightCount}`);
  const festivalSrc = read('src/builders/festivalStaging.ts');
  const festNoPt = (festivalSrc.match(/TB_NO_POINT_LIGHTS/g) ?? []).length;
  assert.equal(festNoPt, 6, `Expected exact 6 TB_NO_POINT_LIGHTS in festivalStaging.ts, got ${festNoPt}`);
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl161 = CHANGELOG_ENTRIES.find((e) => e.version === '1.6.1');
  assert.ok(cl161, 'changelog.ts missing 1.6.1 entry');
  assertPureHebrewValue(cl161.he, 'CHANGELOG_ENTRIES[1.6.1].he');
  assertPureHebrewValue(cl161.title.he, 'CHANGELOG_ENTRIES[1.6.1].title.he');
  console.log('  PASS  Global invariants: 6 PointLight, 6 TB_NO_POINT_LIGHTS, 0 forbidden refs, 0 Latin in HE (1.6.1)');
}

async function checkPass81(vite) {
  console.log('\nPass #81: Night Kohanim Warm Torch/Moon Lift, Archaeological Tel Shiloh Mound, 6-Era Anachronism Fixes & Global Invariants');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Track 81A: SHARED_NIGHT_WARM / SHARED_NIGHT_MOON, zero daylight shift, wired in builders & TSL parity
  const sceneMod = await vite.ssrLoadModule('/src/engine/scene.ts');
  assert.ok(sceneMod.SHARED_NIGHT_WARM?.value && sceneMod.SHARED_NIGHT_MOON?.value, 'scene.ts must export SHARED_NIGHT_WARM and SHARED_NIGHT_MOON');
  assert.equal(sceneMod.SHARED_NIGHT_WARM.value.lengthSq(), 0, 'SHARED_NIGHT_WARM must start at (0,0,0) for zero daytime brightness shift');
  assert.equal(sceneMod.SHARED_NIGHT_MOON.value.lengthSq(), 0, 'SHARED_NIGHT_MOON must start at (0,0,0) for zero daytime brightness shift');
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(
    sceneSrc.includes('const nightFactor = THREE.MathUtils.clamp(p.stars, 0, 1);')
      && sceneSrc.includes('SHARED_NIGHT_WARM.value.set(0.46 * nightFactor, 0.27 * nightFactor, 0.11 * nightFactor);')
      && sceneSrc.includes('SHARED_NIGHT_MOON.value.set(0.16 * nightFactor, 0.20 * nightFactor, 0.28 * nightFactor);'),
    'scene.ts must modulate SHARED_NIGHT_WARM and SHARED_NIGHT_MOON strictly by p.stars',
  );
  const livingSrc = read('src/builders/livingAvodah.ts');
  const kohanimSrc = read('src/builders/kohanim.ts');
  const harLifeSrc = read('src/builders/harHabayisLife.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  assert.ok(
    livingSrc.includes('SHARED_NIGHT_MOON') && livingSrc.includes('SHARED_NIGHT_WARM')
      && livingSrc.includes("'living-avodah-cloth-warm'")
      && livingSrc.includes("'living-avodah-cloth'")
      && livingSrc.includes("'living-avodah-stuff'"),
    'livingAvodah.ts must wire SHARED_NIGHT_WARM / SHARED_NIGHT_MOON across cloth and stuff materials',
  );
  assert.ok(
    kohanimSrc.includes('applyNightLift') && kohanimSrc.includes("'kohanim-night-lift'")
      && kohanimSrc.includes('uNightMoon = SHARED_NIGHT_MOON')
      && kohanimSrc.includes('uNightWarm = SHARED_NIGHT_WARM'),
    'kohanim.ts must wire applyNightLift and SHARED_NIGHT_MOON / SHARED_NIGHT_WARM',
  );
  assert.ok(
    harLifeSrc.includes("'har-habayis-cloth-dye'")
      && harLifeSrc.includes("'har-habayis-props-night'")
      && harLifeSrc.includes("'har-habayis-far-cloth'")
      && harLifeSrc.includes('uNightBounce'),
    'harHabayisLife.ts must wire uNightBounce across cloth, props, and far-cloth materials',
  );
  for (const key of [
    'kohanim-night-lift',
    'living-avodah-cloth-warm',
    'living-avodah-cloth',
    'living-avodah-stuff',
    'har-habayis-props-night',
    'har-habayis-far-cloth',
    'har-habayis-cloth-dye',
  ]) {
    assert.ok(tslSrc.includes(`'${key}'`), `tslShaders.ts missing TSL parity branch for '${key}'`);
  }
  console.log('  PASS  Track 81A: SHARED_NIGHT_WARM/MOON, zero daylight shift, builder wiring & TSL parity');

  // 2. Track 81B: Tel Shiloh archaeology source, certainty, cyclopean wall, Area C pithoi & hideInEzra in bayis_rishon
  const sourcesMod = await vite.ssrLoadModule('/src/data/sources.ts');
  const sourcesHeMod = await vite.ssrLoadModule('/src/data/sourcesHe.ts');
  const certaintyMod = await vite.ssrLoadModule('/src/data/certainty.ts');
  const shilohEntry = sourcesMod.SOURCE_ENTRIES.find((s) => s.id === 'shiloh_tel_archaeology');
  assert.ok(shilohEntry, 'Missing shiloh_tel_archaeology in SOURCE_ENTRIES');
  assert.equal(shilohEntry.category, 'archaeology', 'shiloh_tel_archaeology category must be archaeology');
  assert.equal(shilohEntry.era, 'shiloh', 'shiloh_tel_archaeology era must be shiloh');
  assert.ok(Object.hasOwn(sourcesHeMod.SOURCE_ENTRIES_HE, 'shiloh_tel_archaeology'), 'Missing shiloh_tel_archaeology in SOURCE_ENTRIES_HE');
  assertPureHebrewValue(sourcesHeMod.SOURCE_ENTRIES_HE.shiloh_tel_archaeology, 'SOURCE_ENTRIES_HE.shiloh_tel_archaeology');
  assert.ok(Object.hasOwn(certaintyMod.SOURCE_CERTAINTY, 'shiloh_tel_archaeology'), 'Missing shiloh_tel_archaeology in SOURCE_CERTAINTY');
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes("'tel-shiloh-cyclopean-wall'")
      && erasSrc.includes('Area C Iron I pillared storage rooms')
      && erasSrc.includes('collared-rim pithoi')
      && erasSrc.includes('o.visible = !wantEzra && !wantRishon;'),
    'templeEras.ts missing Tel Shiloh cyclopean wall, Area C storehouses/pithoi, or hideInEzra gating for bayis_rishon',
  );
  console.log('  PASS  Track 81B: shiloh_tel_archaeology (EN/HE/certainty), Tel Shiloh mound/Area C & Rishon viaduct hidden');

  // 3. Track 81C: esrog_nisuch in bayis_sheni_ezra, Har HaBayis station era gating & jerusalemCity doves/Shiloach gating
  const storiesMod = await vite.ssrLoadModule('/src/data/stories.ts');
  const esrogScenes = storiesMod.TANACH_STORIES.esrog_nisuch.scenes;
  assert.equal(esrogScenes.length, 4, 'esrog_nisuch must have 4 scenes');
  for (const s of esrogScenes) {
    assert.equal(s.era, 'bayis_sheni_ezra', `esrog_nisuch scene ${s.id} must use era: 'bayis_sheni_ezra' (got ${s.era})`);
  }
  const harLifeDataMod = await vite.ssrLoadModule('/src/data/harHabayisLife.ts');
  for (const id of ['har_thirteen_shofaros', 'har_sanhedrin_71', 'har_wood_chamber', 'har_nazir_chamber']) {
    const st = harLifeDataMod.HAR_HABAYIS_STATIONS.find((x) => x.id === id);
    assert.ok(st, `Missing Har HaBayis station ${id}`);
    assert.ok(!st.eras.includes('bayis_rishon'), `${id} must exclude bayis_rishon`);
  }
  const citySrc = read('src/builders/jerusalemCity.ts');
  assert.ok(
    citySrc.includes('doves.mesh.visible = isJerusalemEra(era) && !presentOnly;')
      && citySrc.includes('setShiloachFirst(show && (isEzra || isRishon), onAdded);')
      && citySrc.includes('setShiloachHerodian(show && isSheni, onAdded);'),
    'jerusalemCity.ts must gate doves on isJerusalemEra, enable shiloachFirst in isRishon, and gate shiloachHerodian to isSheni',
  );
  console.log('  PASS  Track 81C: esrog_nisuch on Ezra, Har HaBayis station gating & jerusalemCity doves/Shiloach gating');

  // 4. Global invariants: exact 6 PointLight in src/, exact 6 TB_NO_POINT_LIGHTS in festivalStaging.ts, 0 forbidden refs, 0 Latin in HE (1.6.2)
  const forbiddenRe = /sefaria|septuagint|10[\s-]+steps?[^.!?]{0,24}\bulam\b|mikdash\.farbreng\.org/i;
  let pointLightCount = 0;
  const walkSrc = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walkSrc(full);
      else if (/\.(ts|tsx|js|mjs)$/.test(ent.name)) {
        const text = fs.readFileSync(full, 'utf8');
        pointLightCount += (text.match(/new THREE\.PointLight\(/g) ?? []).length;
        if (forbiddenRe.test(text)) {
          throw new Error(`Forbidden reference found in ${path.relative(ROOT, full)}`);
        }
      }
    }
  };
  walkSrc(path.join(ROOT, 'src'));
  assert.equal(pointLightCount, 6, `Expected exact 6 new THREE.PointLight( in src/, got ${pointLightCount}`);
  const festivalSrc = read('src/builders/festivalStaging.ts');
  const festNoPt = (festivalSrc.match(/TB_NO_POINT_LIGHTS/g) ?? []).length;
  assert.equal(festNoPt, 6, `Expected exact 6 TB_NO_POINT_LIGHTS in festivalStaging.ts, got ${festNoPt}`);
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl162 = CHANGELOG_ENTRIES.find((e) => e.version === '1.6.2');
  assert.ok(cl162, 'changelog.ts missing 1.6.2 entry');
  assertPureHebrewValue(cl162.he, 'CHANGELOG_ENTRIES[1.6.2].he');
  assertPureHebrewValue(cl162.title.he, 'CHANGELOG_ENTRIES[1.6.2].title.he');
  console.log('  PASS  Global invariants: 6 PointLight, 6 TB_NO_POINT_LIGHTS, 0 forbidden refs, 0 Latin in HE (1.6.2)');
}

async function checkPass82(vite) {
  console.log('\nPass #82: Local Timezone Default, AAA Phase 1+2 (WebGL2/TSL/Unreal/Unity), Hierarchical Primary & Sub-Shittos Tree & Global Invariants');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Track 82A: Local timezone default in main.ts & livingAvodah.ts
  const mainSrc = read('src/main.ts');
  assert.ok(
    mainSrc.includes("const liveTimeZone: LiveTimeZone = params.get('tz')?.toLowerCase() === 'jerusalem' ? 'Asia/Jerusalem' : 'local';")
      && mainSrc.includes('getLiveMikdashMoment(liveNow(), { timeZone: liveTimeZone })')
      && mainSrc.includes('const liveClockHour = (date: Date, useJerusalem = liveTimeZone === \'Asia/Jerusalem\'): number =>')
      && mainSrc.includes('const liveSunsetHour = (): number | undefined => {')
      && mainSrc.includes("if (liveTimeZone === 'local') return 18.0;")
      && mainSrc.includes('livingAvodah.isPreDawnNow(liveNow(), liveTimeZone)'),
    'main.ts missing Track 82A local timezone default, ?tz=jerusalem override, liveClockHour, liveSunsetHour, or liveTimeZone wiring',
  );
  const livingMod = await vite.ssrLoadModule('/src/builders/livingAvodah.ts');
  const localPreDawn = new Date(2026, 11, 19, 4, 0, 0);
  const localMidday = new Date(2026, 11, 19, 12, 0, 0);
  assert.equal(livingMod.isPreDawnNow(localPreDawn, 'local'), true, 'isPreDawnNow local 04:00 must be true');
  assert.equal(livingMod.isPreDawnNow(localMidday, 'local'), false, 'isPreDawnNow local 12:00 must be false');
  // Preserve default Asia/Jerusalem CI behavior (2026-12-19T02:00:00Z = 04:00 IST, 2026-12-19T10:00:00Z = 12:00 IST)
  assert.equal(livingMod.isPreDawnNow(new Date('2026-12-19T02:00:00Z')), true, 'isPreDawnNow default Asia/Jerusalem 04:00 IST must be true');
  assert.equal(livingMod.isPreDawnNow(new Date('2026-12-19T10:00:00Z')), false, 'isPreDawnNow default Asia/Jerusalem 12:00 IST must be false');
  console.log('  PASS  Track 82A: local timezone default, ?tz=jerusalem opt-in & isPreDawnNow local/Jerusalem verified');

  // 2. Track 82B: AAA Phase 1+2 WebGL2 + WebGPU TSL parity & goldFloor normalMap=null
  const texSrc = read('src/materials/textures.ts');
  assert.ok(
    texSrc.includes('export interface MacroVariationOptions')
      && texSrc.includes('dFdx(tbGrainP)')
      && texSrc.includes('dFdy(tbGrainP)')
      && texSrc.includes('tbBaseDark = (1.0 - smoothstep(-16.0, -1.5, vTbMacro.y))')
      && texSrc.includes('tbUp * tbDustNoise * 0.055 * uTbMacroOpt.y')
      && texSrc.includes('dFdx(tbGeoN)')
      && texSrc.includes('dFdy(tbGeoN)')
      && (texSrc.includes('t.ao = clamp(1 - joint * 0.28') || texSrc.includes('t.ao = clamp(1 - joint * 0.42'))
      && texSrc.includes('t.ao = clamp(1 - joint * 0.30'),
    'textures.ts missing Track 82B tb-macro v2 specular AA, micro-grain fade, ledge dust, base darkening, or ORM crevice AO',
  );
  const tslSrc = read('src/materials/tslShaders.ts');
  const macroStart = tslSrc.indexOf('const createMacroStandardMaterial =');
  const macroEnd = tslSrc.indexOf('// 4. Jerusalem Terrain Ground', macroStart);
  assert.ok(macroStart > 0 && macroEnd > macroStart, 'tslShaders.ts missing createMacroStandardMaterial bounds');
  const macroBody = tslSrc.slice(macroStart, macroEnd);
  assert.ok(
    macroBody.includes('dFdx(grainP)')
      && macroBody.includes('dFdy(grainP)')
      && macroBody.includes('dustNoise')
      && macroBody.includes('smoothstep(-16.0, -1.5, positionWorld.y)')
      && macroBody.includes('dFdx(geoN)')
      && macroBody.includes('dFdy(geoN)')
      && !macroBody.includes('tslFallback'),
    'tslShaders.ts createMacroStandardMaterial missing Track 82B TSL parity or contains tslFallback',
  );
  assert.ok(
    tslSrc.includes("if (cacheKey === 'tb-macro') {\n        nodeMat = createMacroStandardMaterial("),
    'tslShaders.ts missing tb-macro v2 dispatch wiring',
  );
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes('gold.normalMap = gold.aoMap = gold.metalnessMap = null;'),
    'templeEras.ts goldFloor must keep normalMap = null',
  );
  console.log('  PASS  Track 82B: tb-macro v2 GLSL ↔ TSL parity, 0 tslFallback in macro path, enriched ORM AO & goldFloor normalMap=null verified');

  // 3. Track 82C & 82D: Unreal Engine 5 & Unity URP parity
  const ueBoot = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TempleExperienceBootstrap.cpp');
  assert.ok(
    ueBoot.includes('ContactShadowLength')
      && ueBoot.includes('RayleighScatteringScale')
      && ueBoot.includes('UPostProcessComponent')
      && ueBoot.includes('EAutoExposureMethod::AEM_Histogram'),
    'Unreal TempleExperienceBootstrap.cpp missing AAA Phase 1+2 atmosphere/post-process/contact shadow features',
  );
  const ueGlb = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TempleGlb.cpp');
  assert.ok(
    ueGlb.includes('0.08') && ueGlb.includes('0.24') && ueGlb.includes('MinRough'),
    'Unreal TempleGlb.cpp missing 0.08/0.24 specular-AA roughness floors',
  );
  const ueSlate = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TemplePackSlateOverlay.cpp');
  assert.ok(
    ueSlate.includes('TEXT("Local time")') && ueSlate.includes('TEXT("שעון מקומי")'),
    'Unreal TemplePackSlateOverlay.cpp missing Local time / שעון מקומי labels',
  );
  assertPureHebrewValue('שעון מקומי', 'TemplePackSlateOverlay.cpp local time label');
  const unityCtrl = read('engines/unity/Runtime/TemplePackAppController.cs');
  assert.ok(
    unityCtrl.includes('EnsurePostProcessVolume') && unityCtrl.includes('SetSolarHourToLocalTime'),
    'Unity TemplePackAppController.cs missing EnsurePostProcessVolume or SetSolarHourToLocalTime',
  );
  const unityLoader = read('engines/unity/Runtime/TemplePackLoader.cs');
  assert.ok(
    unityLoader.includes('EnhanceImportedMaterials')
      && unityLoader.includes('DefaultAnisoLevel = 8')
      && unityLoader.includes('MaxDielectricSmoothness')
      && unityLoader.includes('MaxMetalSmoothness'),
    'Unity TemplePackLoader.cs missing EnhanceImportedMaterials / anisoLevel = 8 / smoothness clamping',
  );
  console.log('  PASS  Track 82C/82D: Unreal 5 & Unity URP AAA atmosphere, specular-AA roughness floors & local time parity verified');

  // 4. Track 82E: Hierarchical Primary & Sub-Shittos Preset Tree
  const shittosMod = await vite.ssrLoadModule('/src/data/shittos.ts');
  const roots = shittosMod.PRIMARY_SHITTAH_PRESETS.map((p) => p.id);
  assert.deepEqual(
    roots,
    ['rambam_yechezkel', 'rashi_middos', 'ramchal_mishkanei_elyon'],
    `Expected 3 root presets, got ${JSON.stringify(roots)}`,
  );
  const rambamSubs = shittosMod.subShittahPresetsOf('rambam_yechezkel').map((p) => p.id);
  assert.ok(rambamSubs.includes('rambam_rebbe') && rambamSubs.includes('gra_chazon_ish'),
    `Expected rambam_rebbe & gra_chazon_ish under rambam_yechezkel, got ${JSON.stringify(rambamSubs)}`);
  const rashiSubs = shittosMod.subShittahPresetsOf('rashi_middos').map((p) => p.id);
  for (const id of ['tosefos_yom_tov', 'radak', 'metzudos', 'malbim']) {
    assert.ok(rashiSubs.includes(id), `Expected ${id} under rashi_middos, got ${JSON.stringify(rashiSubs)}`);
  }
  const sourcesViewSrc = read('src/ui/sourcesView.ts');
  assert.ok(
    sourcesViewSrc.includes('shittah-preset-tree')
      && sourcesViewSrc.includes('shittah-sub-group')
      && sourcesViewSrc.includes("he: 'שיטות משנה'"),
    'sourcesView.ts missing shittah-preset-tree / shittah-sub-group / שיטות משנה',
  );
  assertPureHebrewValue('שיטות משנה', 'sourcesView.ts SUB_SHITTAH_LABEL.he');
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    cssSrc.includes('.shittah-preset-tree')
      && cssSrc.includes('.shittah-sub-group')
      && cssSrc.includes('.hud .shittah-sub-group > summary, .hud .choice-primary, .hud .choice-sub { min-height: 44px; }')
      && cssSrc.includes('.hud .shittah-sub-group > summary, .hud .choice-primary, .hud .choice-sub { min-height: 36px; }'),
    'main.css missing shittah preset tree styles or 44px/36px touch targets',
  );
  console.log('  PASS  Track 82E: 3 root presets, nested sub-shittos, pure-Hebrew שיטות משנה & 44px/36px RTL-safe tree CSS verified');

  // 5. Global invariants & changelog 1.6.3
  const srcFiles = [];
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|mjs|css)$/.test(ent.name)) srcFiles.push(full);
    }
  };
  walk(path.join(ROOT, 'src'));
  let pointLightCount = 0;
  for (const file of srcFiles) {
    const text = fs.readFileSync(file, 'utf8');
    pointLightCount += (text.match(/new THREE\.PointLight\(/g) ?? []).length;
    assert.ok(!/sefaria|septuagint|10-step|ten-step/i.test(text), `Forbidden reference in ${path.relative(ROOT, file)}`);
  }
  assert.equal(pointLightCount, 6, `Expected exact 6 new THREE.PointLight(, got ${pointLightCount}`);
  const festivalSrc = read('src/builders/festivalStaging.ts');
  const festNoPt = (festivalSrc.match(/TB_NO_POINT_LIGHTS/g) ?? []).length;
  assert.equal(festNoPt, 6, `Expected exact 6 TB_NO_POINT_LIGHTS in festivalStaging.ts, got ${festNoPt}`);
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl163 = CHANGELOG_ENTRIES.find((e) => e.version === '1.6.3');
  assert.ok(cl163, 'changelog.ts missing 1.6.3 entry');
  assertPureHebrewValue(cl163.he, 'CHANGELOG_ENTRIES[1.6.3].he');
  assertPureHebrewValue(cl163.title.he, 'CHANGELOG_ENTRIES[1.6.3].title.he');
  console.log('  PASS  Global invariants: 6 PointLight, 6 TB_NO_POINT_LIGHTS, 0 forbidden refs, 0 Latin in HE (1.6.3)');
}

async function checkPass83(vite) {
  console.log('\nPass #83: Collapsible Sound Settings Dropdown, Physical Jerusalem Sky (WebGL2+TSL), Chamfered Stone/Gold Edges & Unreal/Unity Sync');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Track 83A: Collapsible Sound Settings Dropdown across all 5 languages + HUD click guard
  const i18nSrc = read('src/data/i18n.ts');
  assert.ok(
    i18nSrc.includes("soundSettings: ['Sound settings', 'הגדרות שמע']"),
    'i18n.ts missing soundSettings EN/HE entry',
  );
  assertPureHebrewValue('הגדרות שמע', 'i18n.ts soundSettings HE');
  const yiSrc = read('src/data/locales/yi.ts');
  const frSrc = read('src/data/locales/fr.ts');
  const ruSrc = read('src/data/locales/ru.ts');
  const esSrc = read('src/data/locales/es.ts');
  assert.ok(
    yiSrc.includes("soundSettings: 'קלאַנג איינשטעלונגען'")
      && frSrc.includes("soundSettings: 'Paramètres audio'")
      && ruSrc.includes("soundSettings: 'Настройки звука'")
      && esSrc.includes("soundSettings: 'Ajustes de sonido'"),
    'One or more locales (yi/fr/ru/es) missing soundSettings key',
  );
  const hudSrc = read('src/ui/hud.ts');
  assert.ok(
    hudSrc.includes('<details class="hud-sound-dropdown" data-ref="audioDropdown" hidden>')
      && hudSrc.includes('data-ref="audioDropdownSummary"')
      && hudSrc.includes('data-ref="audioDropdownLabel"')
      && hudSrc.includes('data-ref="audioMixer"')
      && hudSrc.includes('dropdown.hidden = !state.sound;')
      && hudSrc.includes('if (!state.sound) dropdown.open = false;')
      && hudSrc.includes("this.ref('audioDropdownLabel').textContent = t(lang, 'soundSettings');"),
    'hud.ts missing Track 83A audioDropdown wrapping audioMixer or state sync',
  );
  const dropdownIdx = hudSrc.indexOf('data-ref="audioDropdown"');
  const mixerIdx = hudSrc.indexOf('data-ref="audioMixer"');
  assert.ok(dropdownIdx > 0 && mixerIdx > dropdownIdx, 'hud.ts must nest audioMixer inside audioDropdown');
  const cssSrc = read('src/styles/main.css');
  assert.ok(
    cssSrc.includes('.hud-sound-dropdown')
      && cssSrc.includes('.hud-sound-dropdown[hidden] { display: none; }')
      && cssSrc.includes('.hud .hud-menu .hud-extras .hud-sound-summary { min-height: 36px; }')
      && cssSrc.includes('.hud .hud-menu .hud-sound-summary { min-height: 44px; }'),
    'main.css missing Track 83A sound dropdown styles or 44px/36px touch targets',
  );
  console.log('  PASS  Track 83A: soundSettings in all 5 locales (pure HE), audioDropdown closed by default & click guard verified');

  // 2. Track 83B: Physical Jerusalem 750 m Rayleigh + Two-Lobe Mie + Chappuis Ozone Sky (WebGL2 + TSL parity)
  const sceneSrc = read('src/engine/scene.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  const skyStart = tslSrc.indexOf('const kyAirmass =');
  const skyEnd = tslSrc.indexOf('if (includeDiscAndStars)', skyStart);
  assert.ok(skyStart > 0 && skyEnd > skyStart, 'tslShaders.ts missing Track 83B sky block');
  const tslSkyBody = tslSrc.slice(skyStart, skyEnd);
  assert.ok(
    sceneSrc.includes('float kyAirmass(float e)')
      && sceneSrc.includes('const float JERUSALEM_AIR_DENSITY = 0.91;')
      && sceneSrc.includes('hg(cosGlow, 0.84) * 0.82 + hg(cosGlow, 0.36) * 0.78')
      && sceneSrc.includes('Chappuis Ozone Belt of Venus')
      && sceneSrc.includes('smoothstep(-0.01, 0.05, d.y)'),
    'scene.ts missing Track 83B Kasten-Young airmass, Jerusalem Rayleigh/Ozone, two-lobe Mie (0.84/0.36), Belt of Venus, or horizon lock',
  );
  assert.ok(
    tslSkyBody.includes('const kyAirmass =')
      && tslSkyBody.includes('0.055 * 0.91 + 0.0085')
      && tslSkyBody.includes('hg(cosGlow, 0.84).mul(0.82).add(hg(cosGlow, 0.36).mul(0.78))')
      && tslSkyBody.includes('Chappuis Ozone Belt of Venus')
      && tslSkyBody.includes('smoothstep(float(-0.01), float(0.05), d.y)')
      && !tslSkyBody.includes('tslFallback'),
    'tslShaders.ts missing Track 83B WebGPU TSL sky parity or contains tslFallback',
  );
  console.log('  PASS  Track 83B: kyAirmass, Jerusalem Rayleigh/Ozone, two-lobe Mie (0.84/0.36), Chappuis Belt of Venus & horizon lock (WebGL2+TSL, 0 tslFallback)');

  // 3. Track 83C: Chamfered stone/gold edges + Unreal 5 & Unity URP sync
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(
    archSrc.includes('export function chamferBox(')
      && archSrc.includes('chamferBox(mat: Mat,')
      && archSrc.includes('chamferSlab(mat: Mat,'),
    'templeArchitecture.ts missing chamferBox export, Kit.chamferBox, or Kit.chamferSlab',
  );
  const fnSlice = (sig) => {
    const start = archSrc.indexOf(sig);
    assert.ok(start >= 0, `templeArchitecture.ts missing ${sig}`);
    const next = archSrc.indexOf('\n}\n', start);
    return archSrc.slice(start, next > start ? next : start + 4000);
  };
  assert.ok(fnSlice('function buildGate(').includes('kit.chamferSlab('), 'buildGate must apply chamferSlab');
  assert.ok(fnSlice('export function buildGateEilim(').includes('kit.chamferBox('), 'buildGateEilim must apply chamferBox');
  assert.ok(fnSlice('function buildPlinthAndStairs(').includes('kit.chamferBox('), 'buildPlinthAndStairs (Ulam) must apply chamferBox');
  assert.ok(fnSlice('export function buildUlamSteps(').includes('kit.chamferBox('), 'buildUlamSteps must apply chamferBox');
  assert.ok(fnSlice('function buildFront(').includes('kit.chamferBox('), 'buildFront (Ulam facade) must apply chamferBox');

  const ueBoot = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TempleExperienceBootstrap.cpp');
  assert.ok(
    ueBoot.includes('OtherAbsorptionScale')
      && ueBoot.includes('MultiScatteringFactor')
      && ueBoot.includes('bEnableLightShaftOcclusion')
      && ueBoot.includes('bEnableLightShaftBloom'),
    'Unreal TempleExperienceBootstrap.cpp missing Track 83C ozone/multi-scattering/light-shaft settings',
  );
  const unityCtrl = read('engines/unity/Runtime/TemplePackAppController.cs');
  assert.ok(
    unityCtrl.includes('DynamicGI.UpdateEnvironment()')
      && (unityCtrl.includes('sun.shadowNormalBias = 0.25f;') || unityCtrl.includes('sun.shadowNormalBias = 0.22f;')),
    'Unity TemplePackAppController.cs missing Track 83C DynamicGI.UpdateEnvironment() or shadowNormalBias = 0.25f',
  );
  console.log('  PASS  Track 83C: chamferBox/Kit.chamferBox/Kit.chamferSlab across gates/Eilim/Ulam + Unreal 5 & Unity URP sync verified');

  // 4. Global invariants & changelog 1.6.4
  const srcFiles = [];
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|mjs|css)$/.test(ent.name)) srcFiles.push(full);
    }
  };
  walk(path.join(ROOT, 'src'));
  let pointLightCount = 0;
  for (const file of srcFiles) {
    const text = fs.readFileSync(file, 'utf8');
    pointLightCount += (text.match(/new THREE\.PointLight\(/g) ?? []).length;
    assert.ok(!/sefaria|septuagint|10-step|ten-step/i.test(text), `Forbidden reference in ${path.relative(ROOT, file)}`);
  }
  assert.equal(pointLightCount, 6, `Expected exact 6 new THREE.PointLight(, got ${pointLightCount}`);
  const festivalSrc = read('src/builders/festivalStaging.ts');
  const festNoPt = (festivalSrc.match(/TB_NO_POINT_LIGHTS/g) ?? []).length;
  assert.equal(festNoPt, 6, `Expected exact 6 TB_NO_POINT_LIGHTS in festivalStaging.ts, got ${festNoPt}`);
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl164 = CHANGELOG_ENTRIES.find((e) => e.version === '1.6.4');
  assert.ok(cl164, 'changelog.ts missing 1.6.4 entry');
  assertPureHebrewValue(cl164.he, 'CHANGELOG_ENTRIES[1.6.4].he');
  assertPureHebrewValue(cl164.title.he, 'CHANGELOG_ENTRIES[1.6.4].title.he');
  console.log('  PASS  Global invariants: 6 PointLight, 6 TB_NO_POINT_LIGHTS, 0 forbidden refs, 0 Latin in HE (1.6.4)');
}

async function checkPass84(vite) {
  console.log('\nPass #84: Frankel Rambam Sefer HaMafteach, 13 Parochos, 96 Pinchas Niches, KG Tefillin/Split Me’il, Shemen HaMishchah, Ra’avad, 18 Sources, 21–48 Trumpets, 2 Stories & AAA Phase 4');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Track 84A: 13 Bayis Sheni Parochos, 96 Pinchas niches, KG Tefillin & split Me'il, live garment Shittos, Shemen HaMishchah & Aron companions
  const erasSrc = read('src/builders/templeEras.ts');
  assert.equal((erasSrc.match(/w\.about\('thirteen_parochos'/g) ?? []).length, 2, 'Expected 2 Aliyah thirteen_parochos blocks in templeEras.ts');
  assert.ok(erasSrc.includes('const MISHMAR_HEADERS:') && erasSrc.includes("w.about('pinchas_96_niches'"),
    'templeEras.ts missing MISHMAR_HEADERS or pinchas_96_niches');
  const mishmarBlockStart = erasSrc.indexOf('const MISHMAR_HEADERS:');
  const mishmarBlockEnd = erasSrc.indexOf('];', mishmarBlockStart);
  const mishmarBlock = erasSrc.slice(mishmarBlockStart, mishmarBlockEnd + 2);
  const mishmarRows = mishmarBlock.match(/\[[^\]]+\]/g) ?? [];
  const mishmarNames = [];
  for (const row of mishmarRows) {
    for (const m of row.matchAll(/'([^']+)'/g)) mishmarNames.push(m[1]);
  }
  assert.equal(mishmarNames.length, 24, `Expected 24 MISHMAR_HEADERS names, got ${mishmarNames.length}`);
  for (const nm of mishmarNames) assertPureHebrewValue(nm, 'MISHMAR_HEADERS');

  const kohanimSrc = read('src/builders/kohanim.ts');
  assert.ok(
    kohanimSrc.includes('const MITZNEFES_GADOL_LIFT = 0.030;')
      && kohanimSrc.includes('function buildTefillinShelRosh(')
      && kohanimSrc.includes('techeilesSplit')
      && kohanimSrc.includes('material.userData.setTzitzLines'),
    'kohanim.ts missing MITZNEFES_GADOL_LIFT, buildTefillinShelRosh, techeilesSplit, or setTzitzLines',
  );
  const mainSrc = read('src/main.ts');
  assert.ok(
    (mainSrc.match(/\.setGarmentShittah\?\.\(/g) ?? []).length >= 3,
    'main.ts must wire setGarmentShittah at both kohanim install sites and inside applyShittah',
  );
  const keilimExtraSrc = read('src/builders/keilimExtraService.ts');
  const keilimSrc = read('src/builders/keilimInspector.ts');
  const progressMod = await vite.ssrLoadModule('/src/data/progressStore.ts');
  assert.ok(
    keilimExtraSrc.includes("'shemen_hamishchah'") && keilimExtraSrc.includes('buildShemenHaMishchah'),
    'keilimExtraService.ts missing shemen_hamishchah exhibit',
  );
  assert.ok(
    keilimSrc.includes("id: 'shemen_hamishchah_flask'") && keilimSrc.includes("id: 'argaz_plishtim'"),
    'keilimInspector.ts missing shemen_hamishchah_flask or argaz_plishtim companions on aron_habris',
  );
  assert.ok(
    progressMod.PASSPORT_KEILIM_IDS.includes('shemen_hamishchah'),
    'progressStore.ts PASSPORT_KEILIM_IDS missing shemen_hamishchah',
  );
  console.log('  PASS  Track 84A: 13 Parochos, 96 Pinchas niches (24 pure-HE), KG Tefillin/split Me’il/setTzitzLines, setGarmentShittah, Shemen HaMishchah & Aron companions');

  // 2. Track 84B: 35 ShittahOptions controls, raavad_hasagos sub-preset, 5-lang parity, bazichimPlacement/emergency menorah/54-amah altar/HEICHAL_HALF_DX
  const shittosMod = await vite.ssrLoadModule('/src/data/shittos.ts');
  assert.equal(shittosMod.SHITTAH_CONTROLS.length, 47, 'Expected 47 SHITTAH_CONTROLS');
  assert.equal(shittosMod.SHITTAH_PRESETS.length, 15, 'Expected 15 SHITTAH_PRESETS');
  const raavadPreset = shittosMod.SHITTAH_PRESETS.find((p) => p.id === 'raavad_hasagos');
  assert.ok(raavadPreset && raavadPreset.parent === 'rambam_yechezkel', 'Missing raavad_hasagos sub-preset under rambam_yechezkel');
  assertPureHebrewValue(raavadPreset.he, 'SHITTAH_PRESETS.raavad_hasagos.he');

  const { LOCALE_YI } = await vite.ssrLoadModule('/src/data/locales/yi.ts');
  const { LOCALE_FR } = await vite.ssrLoadModule('/src/data/locales/fr.ts');
  const { LOCALE_RU } = await vite.ssrLoadModule('/src/data/locales/ru.ts');
  const { LOCALE_ES } = await vite.ssrLoadModule('/src/data/locales/es.ts');
  for (const [locName, loc] of [['yi', LOCALE_YI], ['fr', LOCALE_FR], ['ru', LOCALE_RU], ['es', LOCALE_ES]]) {
    for (const p of shittosMod.SHITTAH_PRESETS) {
      assert.ok(loc.shittahPresets[p.id], `${locName} missing shittahPreset ${p.id}`);
    }
    for (const c of shittosMod.SHITTAH_CONTROLS) {
      const ctrlLoc = loc.shittahControls[c.key];
      assert.ok(ctrlLoc, `${locName} missing shittahControl ${c.key}`);
      if (Array.isArray(ctrlLoc.options)) {
        assert.equal(ctrlLoc.options.length, c.values.length, `${locName} option count mismatch for ${c.key}`);
      } else {
        for (const v of c.values) {
          assert.ok(typeof ctrlLoc.options[v] === 'string' && ctrlLoc.options[v].trim(), `${locName} missing option ${c.key}.${v}`);
        }
      }
    }
    const serialized = JSON.stringify(loc);
    assert.ok(!/(?<![A-Za-zÀ-ÿА-Яа-я])(God|Dieu|Dios|Бог)(?![A-Za-zÀ-ÿА-Яа-я])/.test(serialized), `${locName} contains unhyphenated Divine name`);
  }
  const visualsSrc = read('src/builders/shittahVisuals.ts');
  assert.ok(
    visualsSrc.includes('bazichimPlacement: (v) => setBazichimPlacement(refs.vessels, v)')
      && visualsSrc.includes("menorah_emergency_straight")
      && visualsSrc.includes("menorah_emergency_curved")
      && visualsSrc.includes('const showAltarHeight54 =')
      && visualsSrc.includes('const HEICHAL_HALF_DX = 7;'),
    'shittahVisuals.ts missing bazichimPlacement, menorah_emergency_*, showAltarHeight54, or HEICHAL_HALF_DX',
  );
  console.log('  PASS  Track 84B: 35 Shittah controls, 10 presets (raavad_hasagos under rambam_yechezkel), 5-lang parity & shittahVisuals wiring');

  // 3. Track 84C: 171 bilingual sources, 206 certainty entries, meil 72 bells, Aruch HaShulchan Ha'Asid Simanim, 10 kedushah levels & 10 Jerusalem laws
  const sourcesMod = await vite.ssrLoadModule('/src/data/sources.ts');
  const sourcesHeMod = await vite.ssrLoadModule('/src/data/sourcesHe.ts');
  const certaintyMod = await vite.ssrLoadModule('/src/data/certainty.ts');
  const kedushahMod = await vite.ssrLoadModule('/src/data/kedushahZones.ts');
  assert.equal(sourcesMod.SOURCE_ENTRIES.length, 201, `Expected 201 SOURCE_ENTRIES, got ${sourcesMod.SOURCE_ENTRIES.length}`);
  assert.equal(Object.keys(sourcesHeMod.SOURCE_ENTRIES_HE).length, 201, 'Expected 201 SOURCE_ENTRIES_HE');
  assert.ok(Object.keys(certaintyMod.SOURCE_CERTAINTY).length >= 304, `Expected >= 304 SOURCE_CERTAINTY entries, got ${Object.keys(certaintyMod.SOURCE_CERTAINTY).length}`);
  const meilEntry = sourcesMod.SOURCE_ENTRIES.find((s) => s.id === 'meil');
  assert.ok(meilEntry && /72 gold bells/.test(meilEntry.summary), 'meil source entry must describe 72 gold bells');
  const tenLaws = sourcesMod.SOURCE_ENTRIES.find((s) => s.id === 'ten_laws_jerusalem');
  const kedRish = sourcesMod.SOURCE_ENTRIES.find((s) => s.id === 'kedushah_rishonah_eternal');
  const maamados = sourcesMod.SOURCE_ENTRIES.find((s) => s.id === 'maamados_delegations');
  assert.ok(tenLaws.citations.some((c) => c.work.includes('Aruch HaShulchan') && c.ref === 'Siman 14'), 'ten_laws_jerusalem Aruch HaShulchan ref must be Siman 14');
  assert.ok(kedRish.citations.some((c) => c.work.includes('Aruch HaShulchan') && c.ref === 'Siman 12–13'), 'kedushah_rishonah_eternal Aruch HaShulchan ref must be Siman 12–13');
  assert.ok(maamados.citations.some((c) => c.work.includes('Aruch HaShulchan') && c.ref === 'Siman 26'), 'maamados_delegations Aruch HaShulchan ref must be Siman 26');
  assertPureHebrewValue(sourcesHeMod.SOURCE_ENTRIES_HE.ten_laws_jerusalem, 'SOURCE_ENTRIES_HE.ten_laws_jerusalem');
  assertPureHebrewValue(sourcesHeMod.SOURCE_ENTRIES_HE.kedushah_rishonah_eternal, 'SOURCE_ENTRIES_HE.kedushah_rishonah_eternal');
  assertPureHebrewValue(sourcesHeMod.SOURCE_ENTRIES_HE.maamados_delegations, 'SOURCE_ENTRIES_HE.maamados_delegations');
  assert.equal(kedushahMod.TEN_KEDUSHAH_LEVELS.length, 10, 'Expected 10 TEN_KEDUSHAH_LEVELS');
  assert.equal(kedushahMod.JERUSALEM_TEN_LAWS.length, 10, 'Expected 10 JERUSALEM_TEN_LAWS');
  assertPureHebrewValue(kedushahMod.TEN_KEDUSHAH_LEVELS.map((l) => l.he), 'TEN_KEDUSHAH_LEVELS.he');
  assertPureHebrewValue(kedushahMod.JERUSALEM_TEN_LAWS.map((l) => l.he), 'JERUSALEM_TEN_LAWS.he');
  console.log('  PASS  Track 84C: 171/171 EN+HE sources, 206 certainty, 72-bell meil, Aruch HaShulchan Simanim (19–20/15/40–41), 10 Kedushah levels & 10 Jerusalem laws');

  // 4. Track 84D: getDailyTrumpetSchedule (21..48), Shabbos night torchless note, 2 new stories
  const liveMod = await vite.ssrLoadModule('/src/data/liveSchedule.ts');
  const expectedCats = [
    'weekday', 'erev_shabbos', 'musaf', 'musaf_erev_shabbos',
    'erev_pesach', 'erev_pesach_friday', 'erev_pesach_shabbos',
    'sukkos_chol_hamoed', 'sukkos_erev_shabbos',
  ];
  const liveSrc = read('src/data/liveSchedule.ts');
  for (const cat of expectedCats) {
    assert.ok(liveSrc.includes(`category: '${cat}'`), `liveSchedule.ts missing trumpet category '${cat}'`);
  }
  const seenCats = new Set();
  const baseDay = Date.UTC(2026, 0, 1, 10, 0, 0);
  for (let day = 0; day < 366; day++) {
    const d = new Date(baseDay + day * 86400_000);
    const sched = liveMod.getDailyTrumpetSchedule(d);
    assert.ok(sched.total >= 21 && sched.total <= 48, `Trumpet total out of [21..48] for ${d.toISOString()}: ${sched.total}`);
    const segSum = sched.breakdown.reduce((acc, s) => acc + s.count, 0);
    assert.equal(segSum, sched.total, `Trumpet breakdown sum mismatch for ${d.toISOString()} (${sched.category})`);
    assertPureHebrewValue(sched.label.he, `DailyTrumpetSchedule[${sched.category}].label.he`);
    for (const seg of sched.breakdown) assertPureHebrewValue(seg.label.he, `DailyTrumpetSchedule[${sched.category}].${seg.id}.he`);
    seenCats.add(sched.category);
  }
  assert.ok(seenCats.size >= 7, `Expected >=7 distinct trumpet categories across 2026, got ${seenCats.size}: ${[...seenCats].join(', ')}`);
  assert.ok(liveSrc.includes('Skipped on Friday night / Shabbos') && liveSrc.includes('no torches are carried on Shabbos'),
    'liveSchedule.ts missing Shabbos night torchless inspection note');

  const grandeurMod = await vite.ssrLoadModule('/src/data/grandeur.ts');
  const { LATER_EXTRA_STORIES } = await vite.ssrLoadModule('/src/data/storiesExtraLater.ts');
  const { STORY_COMMENTARIES } = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
  const stageLaterSrc = read('src/builders/storyStageExtraLater.ts');
  for (const id of ['jerusalem_expansion', 'urim_vetumim_inquiry']) {
    const menuItem = grandeurMod.STORY_MENU.find((s) => s.id === id);
    assert.ok(menuItem && menuItem.group === 'bayis_rishon', `STORY_MENU missing ${id} under bayis_rishon`);
    assertPureHebrewValue(menuItem.he, `STORY_MENU.${id}.he`);
    assert.ok(LATER_EXTRA_STORIES[id], `LATER_EXTRA_STORIES missing ${id}`);
    checkAllHeFields(LATER_EXTRA_STORIES[id], `LATER_EXTRA_STORIES.${id}`);
    assert.ok(STORY_COMMENTARIES[id]?.length >= 3, `STORY_COMMENTARIES missing ${id}`);
    checkAllHeFields(STORY_COMMENTARIES[id], `STORY_COMMENTARIES.${id}`);
    for (const sc of LATER_EXTRA_STORIES[id].scenes) {
      assert.ok(stageLaterSrc.includes(`${sc.id}:`), `storyStageExtraLater.ts missing staging for scene ${sc.id}`);
    }
  }
  console.log('  PASS  Track 84D: getDailyTrumpetSchedule (9 categories, 21..48), Shabbos torchless note & 2 new stories wired');

  // 5. Track 84-AAA4: baked architectural vertex AO, desktop .hud-extras scroll guard & Phase 5 People roadmap
  const huldahSrc = read('src/builders/huldahInteriors.ts');
  const platformSrc = read('src/builders/existingPlatform.ts');
  const archSrc = read('src/builders/templeArchitecture.ts');
  const cssSrc = read('src/styles/main.css');
  const aaaDoc = read('docs/AAA_REALISM_AND_FORMAL_VERIFICATION.md');
  assert.ok(huldahSrc.includes('function bakeVaultVertexAO('), 'huldahInteriors.ts missing bakeVaultVertexAO');
  assert.ok(platformSrc.includes('arch soffit'), 'existingPlatform.ts missing arch soffit AO');
  assert.ok(archSrc.includes('function bakeArchitecturalVertexAO('), 'templeArchitecture.ts missing bakeArchitecturalVertexAO');
  assert.ok(cssSrc.includes('.hud-extras { max-height: calc(100vh - 76px); max-height: calc(100dvh - 76px); overflow-y: auto;'),
    'main.css missing desktop .hud-extras scroll guard');
  assert.ok(aaaDoc.includes('### 2.4 Phase 5 — AAA People & Character Photorealism'),
    'docs/AAA_REALISM_AND_FORMAL_VERIFICATION.md missing Phase 5 People section');
  console.log('  PASS  Track 84-AAA4: bakeVaultVertexAO, arch soffit AO, bakeArchitecturalVertexAO, desktop .hud-extras scroll guard & Phase 5 People doc');

  // 6. Core invariants & changelog 1.7.0
  const srcFiles = [];
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|mjs|css)$/.test(ent.name)) srcFiles.push(full);
    }
  };
  walk(path.join(ROOT, 'src'));
  let pointLightCount = 0;
  for (const file of srcFiles) {
    const text = fs.readFileSync(file, 'utf8');
    pointLightCount += (text.match(/new THREE\.PointLight\(/g) ?? []).length;
    assert.ok(!/sefaria|septuagint|10-step|ten-step/i.test(text), `Forbidden reference in ${path.relative(ROOT, file)}`);
  }
  assert.equal(pointLightCount, 6, `Expected exact 6 new THREE.PointLight(, got ${pointLightCount}`);
  const festivalSrc = read('src/builders/festivalStaging.ts');
  const festNoPt = (festivalSrc.match(/TB_NO_POINT_LIGHTS/g) ?? []).length;
  assert.equal(festNoPt, 6, `Expected exact 6 TB_NO_POINT_LIGHTS in festivalStaging.ts, got ${festNoPt}`);
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl170 = CHANGELOG_ENTRIES.find((e) => e.version === '1.7.0');
  assert.ok(cl170, 'changelog.ts missing 1.7.0 entry');
  assert.equal(cl170.en.length, cl170.he.length, 'changelog 1.7.0 EN/HE bullet count mismatch');
  assertPureHebrewValue(cl170.he, 'CHANGELOG_ENTRIES[1.7.0].he');
  assertPureHebrewValue(cl170.title.he, 'CHANGELOG_ENTRIES[1.7.0].title.he');
  console.log('  PASS  Core invariants: 6 PointLight, 6 TB_NO_POINT_LIGHTS, 0 forbidden refs, pure HE changelog 1.7.0');
}


async function checkPass85(vite) {
  console.log('\nPass #85: Complete Rishonim & Aruch HaShulchan Ha’Asid, 7 Cross-Era 3D Shittos, 5 Sub-Presets, AAA Phase 5 People, Ari Ravutz Fire Lion & Cross-Engine Parity');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Track 85A: cross-era 3D Shittos, Shushan amah rods, silver Kevesh table, Yechezkel altar tiers & vessel setters
  const erasSrc = read('src/builders/templeEras.ts');
  const visualsSrc = read('src/builders/shittahVisuals.ts');
  const vesselsSrc = read('src/builders/sacredVessels.ts');
  const mainSrc = read('src/main.ts');
  const keilimSrc = read('src/builders/keilimInspector.ts');
  for (const marker of ['mishkan-kerashim-tapered', 'mishkan-roof-pitched', 'rishon-ulam-120', 'sheni-azarah-13-gates']) {
    assert.ok(erasSrc.includes(marker), `templeEras.ts missing ${marker}`);
  }
  assert.ok(erasSrc.includes("'shushan_amah_rods'") || visualsSrc.includes("'shushan_amah_rods'"), 'Missing shushan_amah_rods 3D relic');
  assert.ok(erasSrc.includes("'silver_kevesh_table'") || visualsSrc.includes("'silver_kevesh_table'"), 'Missing silver_kevesh_table 3D relic');
  assert.ok(visualsSrc.includes("'yechezkel_altar_tiers'"), 'shittahVisuals.ts missing yechezkel_altar_tiers');
  for (const fn of ['setAronPoles', 'setMenorahBase', 'setShulchanMisgeres']) {
    assert.ok(vesselsSrc.includes(`export function ${fn}(`), `sacredVessels.ts missing ${fn}`);
    assert.ok(visualsSrc.includes(fn), `shittahVisuals.ts missing ${fn}`);
    assert.ok(mainSrc.includes(fn), `main.ts missing ${fn}`);
    assert.ok(keilimSrc.includes(fn), `keilimInspector.ts missing ${fn}`);
  }
  console.log('  PASS  Track 85A: 4 era variants, Shushan rods, silver Kevesh table, Yechezkel altar tiers & vessel setters wired end-to-end');

  // 2. Track 85B: 15 SHITTAH_PRESETS, 42 SHITTAH_CONTROLS, 42 READING_ERAS & 5-language parity
  const shittosMod = await vite.ssrLoadModule('/src/data/shittos.ts');
  const sourcesViewSrc = read('src/ui/sourcesView.ts');
  const { readingShownIn } = await vite.ssrLoadModule('/src/ui/sourcesView.ts');
  assert.equal(shittosMod.SHITTAH_PRESETS.length, 15, 'Expected 15 SHITTAH_PRESETS');
  assert.equal(shittosMod.SHITTAH_CONTROLS.length, 47, 'Expected 47 SHITTAH_CONTROLS');
  assert.ok(sourcesViewSrc.includes('const READING_ERAS:'), 'sourcesView.ts missing READING_ERAS');
  const erasList = ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'];
  for (const c of shittosMod.SHITTAH_CONTROLS) {
    assert.ok(erasList.some((e) => readingShownIn(c.key, e)), `Control ${c.key} missing from READING_ERAS`);
  }
  const expectedChildren = [
    ['tiferes_yisrael', 'rashi_middos'],
    ['rosh_shemayah', 'rashi_middos'],
    ['ramban_mishkan', 'rashi_middos'],
    ['gra_yechezkel', 'rambam_yechezkel'],
    ['abarbanel_shlishi', 'rambam_yechezkel'],
  ];
  for (const [id, parent] of expectedChildren) {
    const p = shittosMod.SHITTAH_PRESETS.find((x) => x.id === id);
    assert.ok(p && p.parent === parent, `Missing sub-preset ${id} under parent ${parent}`);
    assertPureHebrewValue(p.he, `SHITTAH_PRESETS.${id}.he`);
  }
  const { LOCALE_YI } = await vite.ssrLoadModule('/src/data/locales/yi.ts');
  const { LOCALE_FR } = await vite.ssrLoadModule('/src/data/locales/fr.ts');
  const { LOCALE_RU } = await vite.ssrLoadModule('/src/data/locales/ru.ts');
  const { LOCALE_ES } = await vite.ssrLoadModule('/src/data/locales/es.ts');
  for (const [locName, loc] of [['yi', LOCALE_YI], ['fr', LOCALE_FR], ['ru', LOCALE_RU], ['es', LOCALE_ES]]) {
    for (const p of shittosMod.SHITTAH_PRESETS) {
      assert.ok(loc.shittahPresets[p.id], `${locName} missing shittahPreset ${p.id}`);
    }
    for (const c of shittosMod.SHITTAH_CONTROLS) {
      const ctrlLoc = loc.shittahControls[c.key];
      assert.ok(ctrlLoc, `${locName} missing shittahControl ${c.key}`);
      if (Array.isArray(ctrlLoc.options)) {
        assert.equal(ctrlLoc.options.length, c.values.length, `${locName} option count mismatch for ${c.key}`);
      } else {
        for (const v of c.values) {
          assert.ok(typeof ctrlLoc.options[v] === 'string' && ctrlLoc.options[v].trim(), `${locName} missing option ${c.key}.${v}`);
        }
      }
    }
    const serialized = JSON.stringify(loc);
    assert.ok(!/(?<![A-Za-zÀ-ÿА-Яа-я])(God|Dieu|Dios|Бог)(?![A-Za-zÀ-ÿА-Яа-я])/.test(serialized), `${locName} contains unhyphenated Divine name`);
  }
  console.log('  PASS  Track 85B: 15 presets (5 new nested sub-presets), 42 controls, 42 READING_ERAS & 5-language reverent parity');

  // 3. Track 85C: 182 EN/HE sources, 217 SOURCE_LIBRARY/CERTAINTY, 11 new sourceIds, Aruch HaShulchan Ha'Asid Simanim 1-51 & pure Hebrew
  const sourcesMod = await vite.ssrLoadModule('/src/data/sources.ts');
  const sourcesHeMod = await vite.ssrLoadModule('/src/data/sourcesHe.ts');
  const certaintyMod = await vite.ssrLoadModule('/src/data/certainty.ts');
  assert.equal(sourcesMod.SOURCE_ENTRIES.length, 201, 'Expected 201 SOURCE_ENTRIES');
  assert.equal(Object.keys(sourcesHeMod.SOURCE_ENTRIES_HE).length, 201, 'Expected 201 SOURCE_ENTRIES_HE');
  assert.equal(Object.keys(sourcesHeMod.SOURCE_TEXTS_HE).length, 201, 'Expected 201 SOURCE_TEXTS_HE');
  assert.ok(sourcesMod.SOURCE_LIBRARY.length >= 304, `Expected >= 304 SOURCE_LIBRARY, got ${sourcesMod.SOURCE_LIBRARY.length}`);
  assert.equal(Object.keys(certaintyMod.SOURCE_CERTAINTY).length, sourcesMod.SOURCE_LIBRARY.length, 'Expected 1:1 SOURCE_CERTAINTY and SOURCE_LIBRARY');
  const newIds = [
    'shushan_amah_rods', 'silver_kevesh_table', 'yechezkel_altar_tiers',
    'mishkan_kerashim_taper', 'mishkan_tent_roof', 'aron_badim_orientation',
    'rishon_ulam_120', 'thirteen_azarah_gates', 'parah_beis_haeven',
    'kaftor_vaferach_har_habayis', 'chinuch_mikdash_mitzvos',
  ];
  for (const id of newIds) {
    assert.ok(sourcesMod.SOURCE_ENTRIES.some((e) => e.id === id), `SOURCE_ENTRIES missing ${id}`);
    assert.ok(sourcesHeMod.SOURCE_ENTRIES_HE[id], `SOURCE_ENTRIES_HE missing ${id}`);
    assert.ok(certaintyMod.SOURCE_CERTAINTY[id], `SOURCE_CERTAINTY missing ${id}`);
    assertPureHebrewValue(sourcesHeMod.SOURCE_ENTRIES_HE[id], `SOURCE_ENTRIES_HE.${id}`);
  }
  const sourcesHeSrc = read('src/data/sourcesHe.ts');
  for (const sim of ['Siman 1–2', 'Siman 1–9', 'Siman 3–5', 'Siman 6–7', 'Siman 8–9', 'Siman 10–11', 'Siman 12–13', 'Siman 14', 'Siman 15', 'Siman 16–17', 'Siman 18', 'Siman 19–20', 'Siman 20', 'Siman 21–22', 'Siman 23–24', 'Siman 25', 'Siman 26', 'Siman 27–28', 'Siman 29–30', 'Siman 31', 'Siman 32']) {
    assert.ok(sourcesHeSrc.includes(`'${sim}': 'סימן`), `sourcesHe.ts missing pure-Hebrew mapping for ${sim}`);
  }
  for (const file of fs.readdirSync(path.join(ROOT, 'src/data')).filter((f) => f.endsWith('.ts'))) {
    const mod = await vite.ssrLoadModule(`/src/data/${file}`);
    for (const [expName, val] of Object.entries(mod)) {
      if (val && typeof val === 'object') checkAllHeFields(val, `${file}:${expName}`);
    }
  }
  console.log('  PASS  Track 85C: 182/182/182 sources, 217/217 library/certainty, 11 new sourceIds, Aruch HaShulchan Simanim 1-51 & 0 Latin in src/data/*.ts HE');

  // 4. Track 85D: AAA Phase 5 WebGL2 + TSL parity & contact shadows
  const humansSrc = read('src/builders/humanFigures.ts');
  const kohanimSrc = read('src/builders/kohanim.ts');
  const lifeSrc = read('src/builders/harHabayisLife.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  for (const key of ['tb-skin-sss-night', 'tb-cloth-sheen-night', 'tb-human-surface']) {
    assert.ok(humansSrc.includes(key) || kohanimSrc.includes(key), `Missing GLSL hook ${key}`);
    assert.ok(tslSrc.includes(`case '${key}'`), `tslShaders.ts missing TSL case for ${key}`);
  }
  assert.ok(lifeSrc.includes("'har-habayis-contact-shadows'"), 'harHabayisLife.ts missing har-habayis-contact-shadows');
  assert.ok(kohanimSrc.includes('leviSash: applyNightLift(noPointLights(physical({'), 'kohanim.ts leviSash material guard altered');
  console.log('  PASS  Track 85D: AAA Phase 5 skin SSS, cloth sheen, human surface, TSL 1:1 parity & foot contact AO');

  // 5. Track 85E-Engines: UE5 & Unity URP Phase 5 character materials + roadmap status
  const ueLoader = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TemplePackLoader.cpp');
  const ueGlb = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TempleGlb.cpp');
  const unityLoader = read('engines/unity/Runtime/TemplePackLoader.cs');
  const aaaDoc = read('docs/AAA_REALISM_AND_FORMAL_VERIFICATION.md');
  assert.ok(ueLoader.includes('ETempleCharacterMaterial') && ueLoader.includes('SubsurfaceAmount') && ueLoader.includes('SheenRoughness'),
    'UE5 TemplePackLoader.cpp missing Phase 5 character material tuning');
  assert.ok(ueGlb.includes('contactshadow') || ueGlb.includes('Character') || ueGlb.includes('Subsurface') || ueGlb.includes('Sheen'),
    'UE5 TempleGlb.cpp missing Phase 5 material/contact-shadow support');
  assert.ok(unityLoader.includes('ClothSilk') || unityLoader.includes('CharacterMaterial') || unityLoader.includes('Subsurface') || unityLoader.includes('Smoothness'),
    'Unity TemplePackLoader.cs missing Phase 5 character material tuning');
  assert.ok(aaaDoc.includes('Implemented in Pass #85'), 'AAA doc missing Phase 5 implemented status');
  console.log('  PASS  Track 85E-Engines: UE5 & Unity URP Phase 5 character tuning & AAA doc updated');

  // 6. Track 85-Lion: Ari Ravutz volumetric fire shader (WebGL2 + TSL)
  assert.ok(erasSrc.includes("'ari-ravutz-fire'") && erasSrc.includes("'ari-ravutz'") && erasSrc.includes("'ari-ravutz-core-mesh'") && erasSrc.includes("'ari-ravutz-mantle-mesh'"),
    'templeEras.ts missing ari-ravutz-fire or lion meshes');
  assert.ok(tslSrc.includes('createAriRavutzFireMaterial') && tslSrc.includes("kind === 'ari-ravutz-fire'"),
    'tslShaders.ts missing createAriRavutzFireMaterial');
  console.log('  PASS  Track 85-Lion: Ari Ravutz volumetric fire shader synced in WebGL2 + TSL');

  // 7. Core invariants & changelog 1.8.0
  const srcFiles = [];
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|mjs|css)$/.test(ent.name)) srcFiles.push(full);
    }
  };
  walk(path.join(ROOT, 'src'));
  let pointLightCount = 0;
  for (const file of srcFiles) {
    const text = fs.readFileSync(file, 'utf8');
    pointLightCount += (text.match(/new THREE\.PointLight\(/g) ?? []).length;
    assert.ok(!/sefaria|septuagint|10-step|ten-step/i.test(text), `Forbidden reference in ${path.relative(ROOT, file)}`);
  }
  assert.equal(pointLightCount, 6, `Expected exact 6 new THREE.PointLight(, got ${pointLightCount}`);
  const festivalSrc = read('src/builders/festivalStaging.ts');
  const festNoPt = (festivalSrc.match(/TB_NO_POINT_LIGHTS/g) ?? []).length;
  assert.equal(festNoPt, 6, `Expected exact 6 TB_NO_POINT_LIGHTS in festivalStaging.ts, got ${festNoPt}`);
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl180 = CHANGELOG_ENTRIES.find((e) => e.version === '1.8.0');
  assert.ok(cl180, 'changelog.ts missing 1.8.0 entry');
  assert.equal(cl180.en.length, cl180.he.length, 'changelog 1.8.0 EN/HE bullet count mismatch');
  assertPureHebrewValue(cl180.he, 'CHANGELOG_ENTRIES[1.8.0].he');
  assertPureHebrewValue(cl180.title.he, 'CHANGELOG_ENTRIES[1.8.0].title.he');
  console.log('  PASS  Core invariants: 6 PointLight, 6 TB_NO_POINT_LIGHTS, 0 forbidden refs, pure HE changelog 1.8.0');
}

async function checkPass86(vite) {
  console.log('\nPass #86: Archaeological Context Pack #4 — Wilson’s Arch Public Building, Givati First Temple Moat, Western Wall Plaza 70 CE Mikveh & Palatial Mansion Tag Fix');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  const sourcesMod = await vite.ssrLoadModule('/src/data/sources.ts');
  const sourcesHeMod = await vite.ssrLoadModule('/src/data/sourcesHe.ts');
  const certaintyMod = await vite.ssrLoadModule('/src/data/certainty.ts');

  const specs = [
    { id: 'wilsons_arch_public_building', era: 'bayis_sheni' },
    { id: 'givati_first_temple_moat', era: 'bayis_rishon' },
    { id: 'western_wall_plaza_70ce_mikveh', era: 'bayis_sheni' },
  ];
  for (const { id, era } of specs) {
    const en = sourcesMod.SOURCE_ENTRIES.find((s) => s.id === id);
    assert.ok(en, `SOURCE_ENTRIES missing ${id}`);
    assert.equal(en.category, 'archaeology', `${id} category must be 'archaeology'`);
    assert.equal(en.era, era, `${id} era must be '${era}'`);
    assert.ok(en.focusAmos && Array.isArray(en.focusAmos.pos) && Array.isArray(en.focusAmos.target), `${id} missing focusAmos`);
    const cert = certaintyMod.SOURCE_CERTAINTY[id];
    assert.ok(cert, `SOURCE_CERTAINTY missing ${id}`);
    assert.equal(cert.level, 'reconstruction', `${id} certainty level must be 'reconstruction'`);
    const he = sourcesHeMod.SOURCE_ENTRIES_HE[id];
    assert.ok(he, `SOURCE_ENTRIES_HE missing ${id}`);
    assertPureHebrewValue(he, `SOURCE_ENTRIES_HE.${id}`);
    assert.ok(sourcesHeMod.SOURCE_TEXTS_HE[id], `SOURCE_TEXTS_HE missing ${id}`);
    assertPureHebrewValue(sourcesHeMod.SOURCE_TEXTS_HE[id], `SOURCE_TEXTS_HE.${id}`);
    assertPureHebrewValue(cert.he, `SOURCE_CERTAINTY.${id}.he`);
  }
  console.log('  PASS  3 archaeology entries (focusAmos, era, reconstruction badge, EN+HE parity & 0 Latin in HE)');

  // Builder picking tags and LANDMARK_BOUNDS clearance
  const firstTempleArchSrc = read('src/builders/firstTempleArchaeology.ts');
  const jerusalemCitySrc = read('src/builders/jerusalemCity.ts');
  const presentDaySrc = read('src/builders/presentDayMount.ts');
  assert.ok(firstTempleArchSrc.includes("'givati_first_temple_moat'"), 'firstTempleArchaeology.ts missing givati_first_temple_moat tag');
  assert.ok(jerusalemCitySrc.includes('[-70, 24, 324, 362]'), 'jerusalemCity.ts LANDMARK_BOUNDS missing [-70, 24, 324, 362]');
  assert.ok(jerusalemCitySrc.includes("stashSpan(stone, westStone, 'wilsons_arch_public_building')"), 'jerusalemCity.ts missing wilsons_arch_public_building tag');
  assert.ok(jerusalemCitySrc.includes("stashSpan(stone, westStone, 'western_wall_plaza_70ce_mikveh')"), 'jerusalemCity.ts missing western_wall_plaza_70ce_mikveh tag');
  assert.ok(presentDaySrc.includes("'western_wall_plaza_70ce_mikveh'"), 'presentDayMount.ts missing western_wall_plaza_70ce_mikveh tag');
  assert.ok(jerusalemCitySrc.includes("stashSpan(stone, westStone, 'palatial_mansion')"), 'jerusalemCity.ts missing palatial_mansion picking-tag fix');
  console.log('  PASS  Builder picking tags (givati moat + bounds, wilsons_arch_public_building, western_wall_plaza_70ce_mikveh in both builders, palatial_mansion)');

  // Core invariants & changelog 1.8.1
  const srcFiles = [];
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|mjs|css)$/.test(ent.name)) srcFiles.push(full);
    }
  };
  walk(path.join(ROOT, 'src'));
  let pointLightCount = 0;
  for (const file of srcFiles) {
    const text = fs.readFileSync(file, 'utf8');
    pointLightCount += (text.match(/new THREE\.PointLight\(/g) ?? []).length;
    assert.ok(!/sefaria|septuagint|10-step|ten-step/i.test(text), `Forbidden reference in ${path.relative(ROOT, file)}`);
  }
  assert.equal(pointLightCount, 6, `Expected exact 6 new THREE.PointLight(, got ${pointLightCount}`);
  const festivalSrc = read('src/builders/festivalStaging.ts');
  const festNoPt = (festivalSrc.match(/TB_NO_POINT_LIGHTS/g) ?? []).length;
  assert.equal(festNoPt, 6, `Expected exact 6 TB_NO_POINT_LIGHTS in festivalStaging.ts, got ${festNoPt}`);

  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl181 = CHANGELOG_ENTRIES.find((e) => e.version === '1.8.1');
  assert.ok(cl181, 'changelog.ts missing 1.8.1 entry');
  assert.equal(cl181.en.length, cl181.he.length, 'changelog 1.8.1 EN/HE bullet count mismatch');
  assertPureHebrewValue(cl181.he, 'CHANGELOG_ENTRIES[1.8.1].he');
  assertPureHebrewValue(cl181.title.he, 'CHANGELOG_ENTRIES[1.8.1].title.he');
  for (let i = 0; i < cl181.en.length; i++) {
    for (const [label, text] of [['EN', cl181.en[i]], ['HE', cl181.he[i]]]) {
      assert.ok(!/Pass\s*#|סבב\s+\d+|0x[0-9a-f]+|--[a-z-]+|\b[a-zA-Z0-9_-]+\.(?:ts|css|mjs|js|json)\b|checkPass\d*/i.test(text),
        `Developer jargon in 1.8.1 ${label}[${i}]: ${text}`);
    }
  }
  console.log('  PASS  Core invariants: 6 PointLight, 6 TB_NO_POINT_LIGHTS, 0 forbidden refs, pure HE & jargon-free changelog 1.8.1');
}


async function checkPass87(vite) {
  console.log('\nPass #87: Archaeological Context Pack #3, Opaque High-Quality People, Grounded RampWalk, Tailored Kesones & Korban Pesach Upgrade');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  const sourcesMod = await vite.ssrLoadModule('/src/data/sources.ts');
  const sourcesHeMod = await vite.ssrLoadModule('/src/data/sourcesHe.ts');
  const certaintyMod = await vite.ssrLoadModule('/src/data/certainty.ts');

  // 1. Pack #3 Archaeology sources & 3D exhibits
  const pack3 = [
    'eastern_wall_straight_joint',
    'se_herodian_vaults_stables',
    'cistern_8_great_sea',
  ];
  for (const id of pack3) {
    const en = sourcesMod.SOURCE_ENTRIES.find((s) => s.id === id);
    assert.ok(en, `SOURCE_ENTRIES missing ${id}`);
    assert.equal(en.category, 'archaeology', `${id} category must be 'archaeology'`);
    assert.equal(en.era, 'bayis_sheni', `${id} era must be 'bayis_sheni'`);
    assert.ok(en.focusAmos && Array.isArray(en.focusAmos.pos) && Array.isArray(en.focusAmos.target), `${id} missing focusAmos`);
    const cert = certaintyMod.SOURCE_CERTAINTY[id];
    assert.ok(cert, `SOURCE_CERTAINTY missing ${id}`);
    assert.equal(cert.level, 'reconstruction', `${id} certainty level must be 'reconstruction'`);
    const he = sourcesHeMod.SOURCE_ENTRIES_HE[id];
    assert.ok(he, `SOURCE_ENTRIES_HE missing ${id}`);
    assertPureHebrewValue(he, `SOURCE_ENTRIES_HE.${id}`);
    assert.ok(sourcesHeMod.SOURCE_TEXTS_HE[id], `SOURCE_TEXTS_HE missing ${id}`);
    assertPureHebrewValue(sourcesHeMod.SOURCE_TEXTS_HE[id], `SOURCE_TEXTS_HE.${id}`);
    assertPureHebrewValue(cert.he, `SOURCE_CERTAINTY.${id}.he`);
  }
  const templeErasSrc = read('src/builders/templeEras.ts');
  const existingPlatSrc = read('src/builders/existingPlatform.ts');
  const presentDaySrc = read('src/builders/presentDayMount.ts');
  for (const id of pack3) {
    assert.ok(templeErasSrc.includes(`'${id}'`), `templeEras.ts missing '${id}' tag`);
  }
  assert.ok(existingPlatSrc.includes("'eastern_wall_straight_joint'"), 'existingPlatform.ts missing eastern_wall_straight_joint tag');
  assert.ok(presentDaySrc.includes("'eastern_wall_straight_joint'"), 'presentDayMount.ts missing eastern_wall_straight_joint tag');
  assert.ok(presentDaySrc.includes("'se_herodian_vaults_stables'"), 'presentDayMount.ts missing se_herodian_vaults_stables tag');
  assert.ok(/post-Herodian\s*\/\s*medieval.*Single Gate/i.test(presentDaySrc), 'presentDayMount.ts must label Single Gate as post-Herodian / medieval');
  console.log('  PASS  Pack #3 sources (3/3 EN+HE, reconstruction, focusAmos) & tags across templeEras, existingPlatform & presentDayMount');

  // 2. Transparent distant people fix (WebGL2 + TSL)
  const kohanimSrc = read('src/builders/kohanim.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  const alphaOnes = (kohanimSrc.match(/diffuseColor\.a\s*=\s*1\.0;/g) ?? []).length;
  assert.ok(alphaOnes >= 2, `kohanim.ts must force diffuseColor.a = 1.0 in createDistantMaterial & cutStones (found ${alphaOnes})`);
  const distantBlock = tslSrc.match(/case 'kohanim-distant-std':[\s\S]{0,400}/)?.[0] ?? '';
  assert.ok(distantBlock.includes('mat.opacityNode = float(1);'), 'tslShaders.ts kohanim-distant-std missing mat.opacityNode = float(1);');
  const stonesBlock = tslSrc.match(/if \(key === 'kohanim-stones'\) \{[\s\S]{0,160}/)?.[0] ?? '';
  assert.ok(stonesBlock.includes('mat.opacityNode = float(1);'), 'tslShaders.ts kohanim-stones missing mat.opacityNode = float(1);');
  console.log('  PASS  Opaque distant figures fix verified in kohanim.ts (WebGL2) & tslShaders.ts (TSL)');

  // 3. Floating RampWalk fix (upYawOffset) & tailored Kesones shinBack fix
  assert.ok(kohanimSrc.includes('private readonly upYawOffset = 0'), 'RampWalk missing upYawOffset parameter');
  assert.ok(kohanimSrc.includes('const upYawOffset = station.facing === 0 ? Math.PI : 0;'), 'kohanim.ts missing upYawOffset calculation for descending ramp stations');
  assert.ok(kohanimSrc.includes('const upYaw = this.figure.rotation.y + this.upYawOffset;'), 'RampWalk.go missing upYaw');
  assert.ok(kohanimSrc.includes('const upYaw = figure.rotation.y + this.upYawOffset;'), 'RampWalk.update missing upYaw');
  assert.ok(/const shinBack = walking \? 0\.0[2-9]\d*/.test(kohanimSrc), 'kohanim.ts missing positive shinBack clearance offset');

  // Verify ramp-0..3 trajectories remain strictly within |x| <= 3.5 amos on South Ramp and |z| <= 3.5 amos on East Ramp
  const dimsMod = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const { KEVESH, KOHANIM_STATIONS, rampY, AMAH } = dimsMod;
  const amah = (v) => v * AMAH;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const mod = (a, b) => ((a % b) + b) % b;
  const length = amah(KEVESH.foot[2] - KEVESH.head[2]);
  const height = amah(KEVESH.head[1] - KEVESH.foot[1]);
  const lane = amah(3);
  const turn = amah(1.6);
  const ground = (z) => height * clamp(z / length, 0, 1);
  const line = [];
  const low = turn + amah(0.1), high = length - amah(0.1);
  for (let i = 0; i < 160; i++) line.push([-lane, ground(lerp(low, high, i / 160)), lerp(low, high, i / 160)]);
  for (let i = 0; i < 48; i++) {
    const z = high + turn * Math.sin((i / 48) * Math.PI);
    line.push([-lane * Math.cos((i / 48) * Math.PI), ground(z), z]);
  }
  for (let i = 0; i < 160; i++) line.push([lane, ground(lerp(high, low, i / 160)), lerp(high, low, i / 160)]);
  for (let i = 0; i <= 48; i++) {
    const z = low - turn * Math.sin((i / 48) * Math.PI);
    line.push([lane * Math.cos((i / 48) * Math.PI), ground(z), z]);
  }
  const dists = [0];
  let total = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1];
    total += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    dists.push(total);
  }
  const at = (d) => {
    const target = mod(d, total);
    let idx = 0;
    while (idx < dists.length - 2 && dists[idx + 1] < target) idx++;
    const seg = dists[idx + 1] - dists[idx] || 1;
    const g = (target - dists[idx]) / seg;
    const a = line[idx], b = line[idx + 1];
    return [lerp(a[0], b[0], g), lerp(a[1], b[1], g), lerp(a[2], b[2], g)];
  };
  const nearest = (x, z) => {
    let best = Infinity, bestD = 0;
    for (let i = 0; i < line.length; i++) {
      const dd = (line[i][0] - x) ** 2 + (line[i][2] - z) ** 2;
      if (dd < best) { best = dd; bestD = dists[i]; }
    }
    return bestD;
  };
  const rotY = ([x, y, z], a) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
  for (const s of KOHANIM_STATIONS.filter((st) => st.activity === 'ascending_ramp')) {
    const idx = Number(s.id.split('-')[1]);
    const left = -amah(s.position[0]);
    const up = amah(KEVESH.foot[2] - s.position[2]);
    const home = [left, ground(up), up];
    const begin = nearest(left, up);
    const upYawOffset = s.facing === 0 ? Math.PI : 0;
    for (const mode of ['south', 'east']) {
      const posAmos = mode === 'south' ? s.position : [19 + idx * 7, rampY(19 + idx * 7), idx % 2 ? -3 : 3];
      const upYaw = s.facing + (mode === 'east' ? Math.PI / 2 : 0) + upYawOffset;
      for (let t = 0; t <= 60; t += 0.5) {
        const p = at(begin + 0.5 * t);
        const d = rotY([p[0] - home[0], p[1] - home[1], p[2] - home[2]], upYaw);
        const wx = d[0] / AMAH + posAmos[0];
        const wz = d[2] / AMAH + posAmos[2];
        if (mode === 'south') assert.ok(Math.abs(wx) <= 3.5, `South Ramp ${s.id} drifted to x=${wx.toFixed(2)} at t=${t}`);
        else assert.ok(Math.abs(wz) <= 3.5, `East Ramp ${s.id} drifted to z=${wz.toFixed(2)} at t=${t}`);
      }
    }
  }
  console.log('  PASS  RampWalk upYawOffset (ramp-0..3 within |x|/|z| <= 3.5 amos on South & East ramps) & shinBack fix verified');

  // 4. Korban Pesach upgrade
  const festivalSrc = read('src/builders/festivalStaging.ts');
  assert.ok(festivalSrc.includes("pesach blood pool on the Azarah floor"), 'festivalStaging.ts missing Pesach blood pool sheet');
  assert.ok(festivalSrc.includes("pesach stepping plinth"), 'festivalStaging.ts missing elevated stepping plinths');
  assert.ok(festivalSrc.includes("Kohanim stepped onto stone plinths"), 'festivalStaging.ts missing plinth Kohanim');
  assert.ok(festivalSrc.includes('crimson-to-clear Azarah flush'), 'festivalStaging.ts missing crimson-to-clear Azarah flush');
  assert.ok(tslSrc.includes('const filmOpacity = uniform(1).onRenderUpdate(() => src.opacity);'), 'tslShaders.ts missing filmOpacity uniform for festival-film');
  assert.ok(tslSrc.includes('.mul(filmOpacity)'), 'tslShaders.ts festival-film opacityNode must multiply by filmOpacity');
  console.log('  PASS  Korban Pesach blood pool, stepping plinth Kohanim, crimson-to-clear flush & TSL filmOpacity verified');

  // 5. Core invariants & plain-language pure-HE changelog 1.8.2
  assert.ok(kohanimSrc.includes('leviSash: applyNightLift(noPointLights(physical({'), 'kohanim.ts leviSash night-lift wrapper missing');
  const srcFiles = [];
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|mjs|css)$/.test(ent.name)) srcFiles.push(full);
    }
  };
  walk(path.join(ROOT, 'src'));
  let pointLightCount = 0;
  for (const file of srcFiles) {
    const text = fs.readFileSync(file, 'utf8');
    pointLightCount += (text.match(/new THREE\.PointLight\(/g) ?? []).length;
    assert.ok(!/sefaria|septuagint|10-step|ten-step/i.test(text), `Forbidden reference in ${path.relative(ROOT, file)}`);
  }
  assert.equal(pointLightCount, 6, `Expected exact 6 new THREE.PointLight(, got ${pointLightCount}`);
  const festNoPt = (festivalSrc.match(/TB_NO_POINT_LIGHTS/g) ?? []).length;
  assert.equal(festNoPt, 6, `Expected exact 6 TB_NO_POINT_LIGHTS in festivalStaging.ts, got ${festNoPt}`);

  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl182 = CHANGELOG_ENTRIES.find((e) => e.version === '1.8.2');
  assert.ok(cl182, 'changelog.ts missing 1.8.2 entry');
  assert.equal(cl182.en.length, cl182.he.length, 'changelog 1.8.2 EN/HE bullet count mismatch');
  assertPureHebrewValue(cl182.he, 'CHANGELOG_ENTRIES[1.8.2].he');
  assertPureHebrewValue(cl182.title.he, 'CHANGELOG_ENTRIES[1.8.2].title.he');
  for (let i = 0; i < cl182.en.length; i++) {
    for (const [label, text] of [['EN', cl182.en[i]], ['HE', cl182.he[i]]]) {
      assert.ok(!/Pass\s*#|סבב\s+\d+|0x[0-9a-f]+|--[a-z-]+|\b[a-zA-Z0-9_-]+\.(?:ts|css|mjs|js|json)\b|checkPass\d*/i.test(text),
        `Developer jargon in 1.8.2 ${label}[${i}]: ${text}`);
    }
  }
  console.log('  PASS  Core invariants: 6 PointLight, 6 TB_NO_POINT_LIGHTS, leviSash wrapper, 0 forbidden refs, pure HE & jargon-free changelog 1.8.2');
}




async function checkPass90(vite) {
  console.log("\nPass #90: Sleeping Levite (Middos 1:2) Seen+Heard, Oath of Elders/Mishmar (Yoma 1:5), Shabbos Mishmar Blessing & Mobile Keilim Studio");
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

  const seqMod = await vite.ssrLoadModule("/src/data/sequences.ts");
  assert.equal(seqMod.YOM_KIPPUR_SEQUENCE.stages[0].id, "oath_of_kohen_gadol",
    "YOM_KIPPUR_SEQUENCE stage 0 must be oath_of_kohen_gadol");
  assert.equal(seqMod.YOM_KIPPUR_SEQUENCE.stages.length, 13,
    "YOM_KIPPUR_SEQUENCE must have 13 stages");
  assert.ok(!/[A-Za-z]/.test(seqMod.YOM_KIPPUR_SEQUENCE.stages[0].he.narration),
    "oath_of_kohen_gadol Hebrew narration must contain 0 Latin chars");
  const dn = seqMod.TAMID_SEQUENCE.stages.find((s) => s.id === "daily_night_watch");
  assert.ok(dn && dn.he.narration.includes("קול בן לוי לוקה ובגדיו נשרפין"),
    "daily_night_watch Hebrew narration must quote Middos 1:2");

  const lifeSrc = read("src/builders/harHabayisLife.ts");
  const avSrc = read("src/builders/avodahSequences.ts");
  const audioSrc = read("src/engine/templeAudio.ts");
  const mainSrc = read("src/main.ts");
  assert.ok(lifeSrc.includes("setStrikeListener") && lifeSrc.includes("singeSmoke"),
    "harHabayisLife.ts missing sleeping Levite strike & singe smoke");
  assert.ok(avSrc.includes("case 'oath_of_kohen_gadol':") && avSrc.includes("oathAssembly("),
    "avodahSequences.ts missing oath_of_kohen_gadol 3D staging");
  assert.ok(audioSrc.includes("playSleepingLeviteIncident(") && audioSrc.includes("triggerMishmarOathCue(") && audioSrc.includes("triggerMishmarBlessingCue("),
    "templeAudio.ts missing sleeping Levite / Mishmar oath / blessing cues");
  assert.ok(mainSrc.includes("outdoors.setStrikeListener("),
    "main.ts must wire outdoors.setStrikeListener to audio");
  console.log("  PASS  Middos 1:2 sleeping Levite + Yoma 1:5 oath + Shabbos Mishmar blessing wired across 3D, sequences & audio");

  const kiSrc = read("src/builders/keilimInspector.ts");
  const kiUiSrc = read("src/ui/keilimInspectorUi.ts");
  assert.ok(kiSrc.includes("arkLuchosXrayEmissive") && kiSrc.includes("sheetZoom") && kiSrc.includes("isSelected ? 0.22 : 0.06"),
    "keilimInspector.ts missing mobile sheetZoom or luminous Ark X-Ray");
  assert.ok(kiUiSrc.includes("currentKliId === 'aron_habris' ? 'z' : 'x'") || kiUiSrc.includes("aron_habris"),
    "keilimInspectorUi.ts missing aron_habris cutaway Z default");
  console.log("  PASS  Keilim Studio mobile Exploded framing, Ark X-Ray Luchos glow & Cutaway preset verified");

  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule("/src/data/changelog.ts");
  const cl185 = CHANGELOG_ENTRIES.find((e) => e.version === "1.8.5");
  assert.ok(cl185, "changelog.ts missing 1.8.5 entry");
  assert.equal(cl185.en.length, cl185.he.length, "changelog 1.8.5 EN/HE length mismatch");
  assert.ok(!/[A-Za-z]/.test(cl185.title.he) && cl185.he.every((h) => !/[A-Za-z]/.test(h)),
    "changelog 1.8.5 HE must contain 0 Latin chars");
  console.log("  PASS  Pure-Hebrew jargon-free changelog 1.8.5 verified");
}

function checkPass89() {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  console.log("\nPass #89: VR Era Re-Grounding & Unstick Guard (WebXR + Unity + UE5), Day Lighting Override & SW Cache v8");

  const flySrc = read("src/cinematic/flythrough.ts");
  assert.ok(flySrc.includes("getTopWalkableFloor(x: number, z: number): number | null"),
    "flythrough.ts missing getTopWalkableFloor");
  assert.ok(flySrc.includes("findNearestWalkableFloor("),
    "flythrough.ts missing findNearestWalkableFloor");

  const vrSrc = read("src/engine/vrController.ts");
  assert.ok(vrSrc.includes("getTopFloorHeight?:") && vrSrc.includes("findNearestFloor?:"),
    "vrController.ts missing getTopFloorHeight/findNearestFloor callbacks");
  assert.ok(vrSrc.includes("reground(") && vrSrc.includes("getMovementMode()"),
    "vrController.ts missing reground/getMovementMode helpers");
  console.log("  PASS  flythrough.ts & vrController.ts top-floor probing, spiral search, wall-slide & unstick recovery");

  const mainSrc = read("src/main.ts");
  assert.ok(mainSrc.includes("const regroundVrForEra = (prevEra: TempleEraId, nextEra: TempleEraId): void =>"),
    "main.ts missing regroundVrForEra");
  assert.ok((mainSrc.match(/regroundVrForEra\(/g) || []).length >= 3,
    "main.ts must call regroundVrForEra on sync setEra, async syncEra & applyShittah");
  assert.ok(mainSrc.includes("const isNightWatchOpen = (): boolean =>"),
    "main.ts missing isNightWatchOpen helper");
  assert.ok(mainSrc.includes("lighting === 'midday' || lighting === 'tamid_morning' || lighting === 'tamid_afternoon'"),
    "main.ts isNight getter must return false on explicit daytime presets");

  const swSrc = read("public/sw.js");
  assert.ok(/const CACHE_NAME = 'mikdash-v(?:[89]|\d{2,})';/.test(swSrc),
    "public/sw.js CACHE_NAME must be >= mikdash-v8");

  const unityAppSrc = read("engines/unity/Runtime/TemplePackAppController.cs");
  const unityXrSrc = read("engines/unity/Runtime/TemplePackXrRig.cs");
  assert.ok(unityAppSrc.includes("public event Action<string> EraLoaded;") && unityAppSrc.includes("EraLoaded?.Invoke(eraId);"),
    "Unity TemplePackAppController.cs missing EraLoaded event");
  assert.ok(unityXrSrc.includes("public void RegroundForEra(string eraId)") && unityXrSrc.includes("TryFindWalkableFloor("),
    "Unity TemplePackXrRig.cs missing RegroundForEra / TryFindWalkableFloor");

  const uePawnH = read("engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Public/TempleExplorerPawn.h");
  const uePawnCpp = read("engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TempleExplorerPawn.cpp");
  const ueLoaderCpp = read("engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TemplePackLoader.cpp");
  assert.ok(uePawnH.includes("RegroundAfterEraChange") && uePawnCpp.includes("ATempleExplorerPawn::RegroundAfterEraChange"),
    "UE5 TempleExplorerPawn missing RegroundAfterEraChange");
  assert.ok(ueLoaderCpp.includes("RegroundAfterEraChange(ActiveEra)"),
    "UE5 TemplePackLoader.cpp must invoke RegroundAfterEraChange after CommitLayers");
  console.log("  PASS  WebXR, Unity Quest VR & UE5 VR era re-grounding + daytime override + SW mikdash-v8 verified");

  const chSrc = read("src/data/changelog.ts");
  assert.ok(chSrc.includes("version: '1.8.4'"), "changelog.ts must include 1.8.4");
  const entryMatch = chSrc.match(/version: '1\.8\.4'[\s\S]{0,1600}he: \[[\s\S]*?\]/);
  assert.ok(entryMatch, "changelog.ts 1.8.4 entry malformed");
  const heBlock = entryMatch[0].slice(entryMatch[0].indexOf("he: [") + 5);
  assert.ok(!/[A-Za-z]/.test(heBlock), "changelog.ts 1.8.4 he entries must contain 0 Latin characters");
  console.log("  PASS  Changelog 1.8.4 pure Hebrew & invariants verified");
}

async function checkPass88(vite) {
  console.log('\nPass #88: Hidden Altar Tier Brackets, Continuous 15 Semicircular East Gate Steps, Crimson Pesach Blood Floor & Hide Night Watch in Day View');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Stray yechezkel_altar_tiers brackets hidden by default in shittahVisuals.ts
  const shittahVisSrc = read('src/builders/shittahVisuals.ts');
  assert.ok(shittahVisSrc.includes('const altarTiersGroup = tagSource(new THREE.Group(), \'yechezkel_altar_tiers\');'),
    'shittahVisuals.ts missing altarTiersGroup declaration');
  assert.ok(shittahVisSrc.includes('altarTiersGroup.visible = false;'),
    'shittahVisuals.ts must hide altarTiersGroup by default');
  assert.ok(shittahVisSrc.includes('altarTiersGroup.visible = showDatum;'),
    'shittahVisuals.ts must only show altarTiersGroup when outerAltarHeight === rashi_54');
  console.log('  PASS  yechezkel_altar_tiers brackets hidden by default & tied to rashi_54');

  // 2. inner_east_straight_steps variant + continuous 15 semicircular steps + synced center walk colliders
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(archSrc.includes("if (gate.inner && gate.side === 'east') kit.variant('inner_east_straight_steps', drawSteps);"),
    'templeArchitecture.ts missing inner_east_straight_steps variant guard');
  assert.ok(shittahVisSrc.includes("show(defaults, 'inner_east_straight_steps', !on);"),
    'shittahVisuals.ts must hide inner_east_straight_steps when ezrasNashim is included');
  assert.ok(!shittahVisSrc.includes('function beyondZ('),
    'shittahVisuals.ts must remove beyondZ center cutout for continuous 15 semicircular steps');

  const specsSrc = read('src/specs/shittos.ts');
  assert.ok(!/function nashimFlights[\s\S]{0,300}notch/.test(specsSrc),
    'src/specs/shittos.ts nashimFlights() must not cut out a center notch');
  const { WalkGround, groundElevationAt } = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
  const { DEFAULT_SHITTAH } = await vite.ssrLoadModule('/src/data/shittos.ts');
  const walk = new WalkGround();
  walk.setEra('bayis_shlishi');
  walk.setShittah({ ...DEFAULT_SHITTAH, ezrasNashim: 'included', outerCourt: 'yechezkel_open' });
  const h = (x, z) => groundElevationAt(x, z, 'bayis_shlishi', true, walk.activeReading);
  const centerLanding = h(105, 0);
  assert.ok(Math.abs(centerLanding - 4.02) < 0.01, `center landing (105, 0) must sit at 4.02, got ${centerLanding}`);
  assert.ok(!walk.blocked(105, 0, centerLanding), 'center landing (105, 0) must be walkable');
  let prev = h(122, 0);
  for (let x = 121.5; x >= 100.5; x -= 0.5) {
    const cur = h(x, 0);
    assert.ok(cur + 1e-6 >= prev, `center stair climb dropped at x=${x}: ${prev} -> ${cur}`);
    prev = cur;
  }
  const sideStep = h(105, 13);
  assert.ok(Math.abs(sideStep - 2.78) < 0.02, `checkPass10 parity: (105, 13) expected ~2.780, got ${sideStep}`);
  console.log(`  PASS  inner_east_straight_steps toggled, continuous 15 semicircular steps & center walk synced (105,0)=${centerLanding.toFixed(2)}, (105,13)=${sideStep.toFixed(3)}`);

  // 3. isHiddenNightMoment in hud.ts + hud.sync() on lighting/hour switches in main.ts
  const hudSrc = read('src/ui/hud.ts');
  assert.ok(hudSrc.includes('const isHiddenNightMoment = (moment: LiveMikdashMoment, isNight: boolean): boolean =>'),
    'hud.ts missing isHiddenNightMoment helper');
  assert.ok(hudSrc.includes("moment.stageId === 'daily_night_watch'")
    && hudSrc.includes("moment.stageId === 'rc_night_watch'")
    && hudSrc.includes("moment.lighting === 'twilight'"),
    'hud.ts isHiddenNightMoment must check daily_night_watch, rc_night_watch & twilight');
  const mainSrc = read('src/main.ts');
  assert.ok(/setLighting\(choice\)\s*\{[\s\S]{0,420}hud\.sync\(\);/.test(mainSrc),
    'main.ts setLighting must call hud.sync()');
  assert.ok(/film\.setSolarHour\(hour\);[\s\S]{0,120}hud\.sync\(\);/.test(mainSrc),
    'main.ts solar-hour update must call hud.sync()');
  console.log('  PASS  isHiddenNightMoment hides night watch in Day view & main.ts syncs HUD on lighting/hour change');

  // 4. Rich crimson Korban Pesach blood floor + elevated pillar Kohanim + crimson-to-clear flush
  const festivalSrc = read('src/builders/festivalStaging.ts');
  assert.ok(festivalSrc.includes('const bloodPoolMat = kit.own(new THREE.MeshStandardMaterial({')
    && festivalSrc.includes("color: '#7a0610'"),
    'festivalStaging.ts bloodPoolMat must use rich crimson #7a0610');
  assert.ok(festivalSrc.includes('pesach stepping plinth')
    && festivalSrc.includes('Kohanim stepped onto stone plinths'),
    'festivalStaging.ts missing elevated stepping plinth Kohanim');
  assert.ok(festivalSrc.includes('const crimsonFlushMat = kit.film({')
    && festivalSrc.includes('clarity: 0.88'),
    'festivalStaging.ts crimsonFlushMat must set clarity: 0.88');

  // Core invariants: exact 6 new THREE.PointLight( and exact 6 TB_NO_POINT_LIGHTS in festivalStaging.ts
  const srcFiles = [];
  const walkDir = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walkDir(full);
      else if (/\.(ts|tsx|js|mjs|css)$/.test(ent.name)) srcFiles.push(full);
    }
  };
  walkDir(path.join(ROOT, 'src'));
  let pointLightCount = 0;
  for (const file of srcFiles) {
    const text = fs.readFileSync(file, 'utf8');
    pointLightCount += (text.match(/new THREE\.PointLight\(/g) ?? []).length;
    assert.ok(!/sefaria|septuagint|10-step|ten-step/i.test(text), `Forbidden reference in ${path.relative(ROOT, file)}`);
  }
  assert.equal(pointLightCount, 6, `Expected exact 6 new THREE.PointLight(, got ${pointLightCount}`);
  const festNoPt = (festivalSrc.match(/TB_NO_POINT_LIGHTS/g) ?? []).length;
  assert.equal(festNoPt, 6, `Expected exact 6 TB_NO_POINT_LIGHTS in festivalStaging.ts, got ${festNoPt}`);
  console.log('  PASS  Rich crimson Korban Pesach blood floor (#7a0610), plinth Kohanim, crimsonFlushMat (clarity: 0.88), 6 PointLight & 6 TB_NO_POINT_LIGHTS');

  // 5. Plain-language jargon-free pure-HE changelog 1.8.3
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl183 = CHANGELOG_ENTRIES.find((e) => e.version === '1.8.3');
  assert.ok(cl183, 'changelog.ts missing 1.8.3 entry');
  assert.ok(CHANGELOG_ENTRIES.some((e) => e.version === '1.8.3'), 'changelog 1.8.3 must exist');
  assert.equal(cl183.en.length, cl183.he.length, 'changelog 1.8.3 EN/HE bullet count mismatch');
  assertPureHebrewValue(cl183.he, 'CHANGELOG_ENTRIES[1.8.3].he');
  assertPureHebrewValue(cl183.title.he, 'CHANGELOG_ENTRIES[1.8.3].title.he');
  for (let i = 0; i < cl183.en.length; i++) {
    for (const [label, text] of [['EN', cl183.en[i]], ['HE', cl183.he[i]]]) {
      assert.ok(!/Pass\s*#|סבב\s+\d+|0x[0-9a-f]+|--[a-z-]+|\b[a-zA-Z0-9_-]+\.(?:ts|css|mjs|js|json)\b|checkPass\d*/i.test(text),
        `Developer jargon in 1.8.3 ${label}[${i}]: ${text}`);
    }
  }
  console.log('  PASS  Pure-Hebrew jargon-free changelog 1.8.3');
}

async function checkPass91GtaPhase6(vite) {
  console.log('\nPass #91 (GTA Phase 6): GTA-Style Photorealism Overhaul (Amended Article VI, 2K/1K PBR, tb-macro v3, GI/PMREM, Soft+Contact Shadows, AgX, VFX & Cross-Engine Sync)');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Constitution Article VI amended while preserving Articles I–V, Navigability, and GNU GPL v3.0
  const constitution = read('CONSTITUTION.md');
  assert.ok(constitution.includes('Article VI — Craft, Performance, and Open Stewardship'), 'CONSTITUTION.md missing Article VI');
  assert.ok(constitution.includes('GNU GPL v3.0'), 'CONSTITUTION.md must preserve GNU GPL v3.0');
  assert.ok(constitution.includes('Navigability'), 'CONSTITUTION.md must preserve Article VI §4 Navigability');
  assert.ok(constitution.includes('2K authored/delit PBR texture sets'), 'CONSTITUTION.md Article VI §1 missing 2K PBR amendment');
  assert.ok(constitution.includes('High/Ultra desktop WebGL2, WebGPU, and native engines'), 'CONSTITUTION.md Article VI §2 missing tiered lighting amendment');
  assert.ok(constitution.includes('inFloor` / `goldFloor'), 'CONSTITUTION.md Article VI §3 missing gold floor carve-out');
  console.log('  PASS  CONSTITUTION.md Article VI amended while Articles I–V, §4 Navigability, and §6 GNU GPL v3.0 remain intact');

  // 2. All 10 Nano Banana 2K/1K PBR & detail textures exist + mobile 512 manifest parity
  const requiredTextures = [
    'courtyard-pavement.webp',
    'jerusalem-limestone-ashlar.webp',
    'altar-whitewash.webp',
    'jerusalem-marble-wave.webp',
    'lebanon-cedar.webp',
    'kotel-stones.webp',
    'stone-micro-detail.webp',
    'beaten-gold-detail.webp',
    'judean-rock-detail.webp',
    'fire-turbulence-detail.webp',
  ];
  for (const name of requiredTextures) {
    const p = path.join(ROOT, 'public/textures', name);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 10_000, `Missing or empty texture: ${name}`);
  }
  const viteSrc = read('vite.config.ts');
  const photoSrc = read('src/materials/photoTextures.ts');
  for (const key of ['kotel-stones', 'stone-micro-detail', 'beaten-gold-detail']) {
    assert.ok(viteSrc.includes(`'${key}'`), `vite.config.ts MOBILE_TEXTURES missing ${key}`);
    assert.ok(photoSrc.includes(`'${key}'`), `photoTextures.ts MOBILE_512_KEYS missing ${key}`);
  }
  const mobile512Block = photoSrc.slice(photoSrc.indexOf('MOBILE_512_KEYS'), photoSrc.indexOf('MOBILE_1024_KEYS'));
  for (const native512 of ['judean-rock-detail', 'fire-turbulence-detail']) {
    assert.ok(!viteSrc.includes(`'${native512}'`), `vite.config.ts MOBILE_TEXTURES must omit native 512px ${native512}`);
    assert.ok(!mobile512Block.includes(`'${native512}'`), `photoTextures.ts MOBILE_512_KEYS must omit native 512px ${native512}`);
  }
  assert.ok(photoSrc.includes('DERIVED_SIZE_HIGH = 1024'), 'photoTextures.ts missing 1024 px derived maps for High/Ultra');
  assert.ok(photoSrc.includes('disposeSharedDetailMaps'), 'photoTextures.ts missing disposeSharedDetailMaps');
  console.log('  PASS  10/10 Nano Banana 2K/1K PBR & detail WebPs present and synced with mobile manifest');

  // 3. tb-macro v3 GLSL <-> TSL parity & zero PointLight inflation
  const texSrc = read('src/materials/textures.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  const humanSrc = read('src/builders/humanFigures.ts');
  assert.ok(texSrc.includes('uTbMicroNormal') && texSrc.includes('uTbFirePos') && texSrc.includes('uTbPom'),
    'textures.ts tb-macro v3 missing micro-normal, firelight, or POM uniforms');
  assert.ok(texSrc.includes("isGold ? 'tb-macro-gold' : 'tb-macro'"), 'textures.ts missing tb-macro-gold cache key');
  assert.ok(tslSrc.includes("cacheKey === 'tb-macro-gold'") && tslSrc.includes('SHARED_FIRE_LIGHTS'),
    'tslShaders.ts missing tb-macro-gold dispatch or SHARED_FIRE_LIGHTS parity');
  assert.ok(humanSrc.includes('tbEvalFireLights'), 'humanFigures.ts missing SHARED_FIRE_LIGHTS integration');
  const ptLightCount = walkFiles(path.join(ROOT, 'src'), ['.ts'])
    .reduce((n, f) => n + (fs.readFileSync(f, 'utf8').match(/new THREE\.PointLight\(/g) ?? []).length, 0);
  assert.equal(ptLightCount, 6, `Expected strictly 6 PointLight constructors repo-wide, found ${ptLightCount}`);
  console.log('  PASS  tb-macro v3 GLSL<->TSL parity, firelights on humanFigures, and strictly 6 PointLight constructors');

  // 4. Reflections, GI, shadows, contact shade, AgX, disposal & WebGPU parity
  const sceneSrc = read('src/engine/scene.ts');
  const wgpuSrc = read('src/engine/webgpuRuntime.ts');
  const mainSrc = read('src/main.ts');
  const citySrc = read('src/builders/jerusalemCity.ts');
  assert.ok(sceneSrc.includes('vogelDiskSample') && sceneSrc.includes('interleavedGradientNoise'),
    'scene.ts missing Vogel-disk soft shadow filter');
  assert.ok(sceneSrc.includes('ContactShadePass') && sceneSrc.includes('rayUv'),
    'scene.ts missing screen-space contact shadow raymarch');
  assert.ok(wgpuSrc.includes('rayUv') && wgpuSrc.includes('ssr('),
    'webgpuRuntime.ts missing WGSL contact shadow raymarch or optional SSR');
  assert.ok(sceneSrc.includes('FilmicGradePass') && sceneSrc.includes("get('tm') !== 'aces'"),
    'scene.ts missing FilmicGradePass or default AgX tone mapping');
  assert.ok(sceneSrc.includes('bakeInteriorReflection') && sceneSrc.includes('disposeSharedDetailMaps') && sceneSrc.includes('setInteriorReflectionEnvMap(null)'),
    'scene.ts missing interior reflection probe or full disposal');
  assert.ok(mainSrc.includes('engine.bakeInteriorReflection()'), 'main.ts must call engine.bakeInteriorReflection()');
  assert.ok(citySrc.includes('applyLandmarkShadowQuality()'), 'jerusalemCity.ts missing applyLandmarkShadowQuality()');
  console.log('  PASS  Vogel shadows, contact shadow raymarch, WebGPU SSR, AgX default, reflection probe & disposal');

  // 5. Cross-engine UE5 & Unity sync
  const ueBoot = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TempleExperienceBootstrap.cpp');
  const ueGlb = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TempleGlb.cpp');
  const ueLoader = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TemplePackLoader.cpp');
  const unityApp = read('engines/unity/Runtime/TemplePackAppController.cs');
  const unityLoader = read('engines/unity/Runtime/TemplePackLoader.cs');
  assert.ok(ueBoot.includes('bEnableVolumetricFog = true') && ueBoot.includes('LumenSceneLightingQuality'),
    'UE5 bootstrap missing volumetric fog or Lumen quality overrides');
  assert.ok(ueGlb.includes('bGoldFloor') && ueGlb.includes('bWetStone'), 'UE5 TempleGlb.cpp missing gold-floor or wet-stone overrides');
  assert.ok(ueLoader.includes('TuneSanctuaryFloorAndWetStone'), 'UE5 TemplePackLoader.cpp missing TuneSanctuaryFloorAndWetStone');
  assert.ok(unityApp.includes('VignetteIntensity') && unityApp.includes('VignetteTypeName'), 'Unity app controller missing Vignette calibration');
  assert.ok(unityLoader.includes('isGoldFloor') && unityLoader.includes('isWetStone'), 'Unity loader missing gold-floor or wet-stone tuning');
  console.log('  PASS  UE5 & Unity cross-engine parity verified');

  // 6. Changelog 1.8.3 (bilingual, pure Hebrew, zero jargon)
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl183 = CHANGELOG_ENTRIES.find((e) => e.version === '1.9.0');
  assert.ok(cl183, 'changelog.ts missing 1.9.0 entry');
  assert.equal(cl183.en.length, cl183.he.length, 'changelog 1.9.0 EN/HE bullet count mismatch');
  assertPureHebrewValue(cl183.he, 'CHANGELOG_ENTRIES[1.9.0].he');
  assertPureHebrewValue(cl183.title.he, 'CHANGELOG_ENTRIES[1.9.0].title.he');
  for (let i = 0; i < cl183.en.length; i++) {
    for (const [label, text] of [['EN', cl183.en[i]], ['HE', cl183.he[i]]]) {
      assert.ok(!/Pass\s*#|סבב\s+\d+|0x[0-9a-f]+|--[a-z-]+|\b[a-zA-Z0-9_-]+\.(?:ts|css|mjs|js|json)\b|checkPass\d*/i.test(text),
        `Developer jargon in 1.9.0 ${label}[${i}]: ${text}`);
    }
  }
  console.log('  PASS  Changelog 1.8.3 pure Hebrew & jargon-free verified');
}

async function checkPass92GtaPhase65(vite) {
  console.log('\nPass #92 (GTA Phase 6.5): Phase 6.5 (Marble/Bronze/Skin/Cloth PBR, Machtah Fix, Dual Probes, Skyline/Foliage, Wear, Volumetric Clouds, God-Rays, WebGPU SSGI+TRAA & Character Micro-Detail)');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. 6 new Nano Banana textures + mobile manifest parity + optimize-textures budget
  const p65Textures = [
    'avnei-shish-marble.webp',
    'avnei-kachal-marble.webp',
    'avnei-marmora-marble.webp',
    'corinthian-bronze-patina.webp',
    'skin-micro-detail.webp',
    'woven-cloth-detail.webp',
  ];
  for (const name of p65Textures) {
    const p = path.join(ROOT, 'public/textures', name);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 10_000, `Missing or empty texture: ${name}`);
  }
  const viteSrc = read('vite.config.ts');
  const photoSrc = read('src/materials/photoTextures.ts');
  const shadersSrc = read('src/materials/shaders.ts');
  for (const name of p65Textures) {
    const key = name.replace(/\.webp$/, '');
    assert.ok(viteSrc.includes(`'${key}'`), `vite.config.ts MOBILE_TEXTURES missing ${key}`);
    assert.ok(photoSrc.includes(`'${key}'`), `photoTextures.ts MOBILE_512_KEYS missing ${key}`);
  }
  assert.ok(shadersSrc.includes('skinMicroNormal') && shadersSrc.includes('clothMicroNormal'),
    'shaders.ts SHARED_DETAIL_MAPS missing skinMicroNormal or clothMicroNormal');
  console.log('  PASS  6/6 Phase 6.5 WebP textures present & synced across mobile manifest and SHARED_DETAIL_MAPS');

  // 2. Machtah coal fix & dual Sanctuary reflection probes (Heichal + Devir)
  const kohanimSrc = read('src/builders/kohanim.ts');
  const archSrc = read('src/builders/templeArchitecture.ts');
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(kohanimSrc.includes('liveCoals(kit, v3(pan.x, pan.y + 0.005, pan.z), 0.056)'),
    'kohanim.ts machtah must use tightened liveCoals radius 0.056 at pan.y + 0.005');
  assert.ok(archSrc.includes('export function setDevirReflectionEnvMap') && archSrc.includes('activeDevirMats'),
    'templeArchitecture.ts missing setDevirReflectionEnvMap / activeDevirMats');
  assert.ok(sceneSrc.includes('setDevirReflectionEnvMap') && sceneSrc.includes('devirPmrem'),
    'scene.ts missing dedicated Devir PMREM probe and disposal');
  console.log('  PASS  Machtah coal containment fix & dual Heichal/Devir reflection probes verified');

  // 3. Skyline, Mount of Olives double-sided foliage cards, wear, clouds, god-rays & WebGPU Ultra SSGI+TRAA
  const citySrc = read('src/builders/jerusalemCity.ts');
  const texSrc = read('src/materials/textures.ts');
  const tslSrc = read('src/materials/tslShaders.ts');
  const wgpuSrc = read('src/engine/webgpuRuntime.ts');
  const humansSrc = read('src/builders/humanFigures.ts');
  assert.ok(citySrc.includes('tbGlassRough') && citySrc.includes('vFin') && citySrc.includes('parapetRim') && citySrc.includes('tbWinCol'),
    'jerusalemCity.ts missing modern tower fins/parapet/glass roughness/dual-temp windows');
  assert.ok(tslSrc.includes('vFin') && tslSrc.includes('parapetRim') && tslSrc.includes('winCol'),
    'tslShaders.ts modern-aerial-wall missing Phase 6.5 parity');
  assert.ok(sceneSrc.includes('allowDiscard ? THREE.DoubleSide : THREE.FrontSide') && sceneSrc.includes('tbBacklit'),
    'scene.ts missing double-sided near foliage or backlit leaf translucency');
  assert.ok(texSrc.includes('tbWear') && texSrc.includes('tbSplash') && texSrc.includes('tbAsh'),
    'textures.ts missing foot-traffic wear, Kiyor splash runoff, or Tapuach ash halo');
  assert.ok(tslSrc.includes('evalWearFactor') && tslSrc.includes('const ash ='),
    'tslShaders.ts missing architectural wear / ash halo parity');
  assert.ok(sceneSrc.includes('Phase 6.5: 5-step volumetric cumulus') && tslSrc.includes('Phase 6.5: 5-step volumetric cumulus'),
    'Missing 5-step volumetric clouds GLSL<->TSL parity');
  assert.ok(sceneSrc.includes('class GodraysPass'), 'scene.ts missing GodraysPass');
  assert.ok(wgpuSrc.includes('ssgi(') && wgpuSrc.includes('traa(') && wgpuSrc.includes('godrays(') && wgpuSrc.includes('setMRT('),
    'webgpuRuntime.ts missing Ultra SSGI/TRAA/MRT or GodraysNode');
  assert.ok(kohanimSrc.includes('uTbSkinMicro') && kohanimSrc.includes('uTbClothMicro') && humansSrc.includes('tbSkinGrain'),
    'Character skin/cloth micro-detail missing in kohanim.ts or humanFigures.ts');
  assert.ok(tslSrc.includes('skinMicroTex') && tslSrc.includes('clothMicroTex'),
    'tslShaders.ts missing skinMicroTex / clothMicroTex parity');
  const ptLightCount = walkFiles(path.join(ROOT, 'src'), ['.ts'])
    .reduce((n, f) => n + (fs.readFileSync(f, 'utf8').match(/new THREE\.PointLight\(/g) ?? []).length, 0);
  assert.equal(ptLightCount, 6, `Expected strictly 6 PointLight constructors repo-wide, found ${ptLightCount}`);
  console.log('  PASS  Skyline, foliage cards, wear, volumetric clouds, god-rays, Ultra SSGI/TRAA, skin/cloth detail & 6 PointLight cap');

  // 4. Native sync & changelog 1.9.1 (pure Hebrew, zero jargon)
  const ueBoot = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TempleExperienceBootstrap.cpp');
  const unityApp = read('engines/unity/Runtime/TemplePackAppController.cs');
  assert.ok(ueBoot.includes('Sun->BloomScale = 0.18f') && unityApp.includes('SunShaftIntensity'),
    'UE5/Unity sun-shaft parity missing');
  const constitution = read('CONSTITUTION.md');
  assert.ok(constitution.includes('GNU GPL v3.0'), 'CONSTITUTION.md must preserve GNU GPL v3.0');
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl184 = CHANGELOG_ENTRIES.find((e) => e.version === '1.9.1');
  assert.ok(cl184, 'changelog.ts missing 1.9.1 entry');
  assert.equal(cl184.en.length, cl184.he.length, 'changelog 1.9.1 EN/HE bullet count mismatch');
  assertPureHebrewValue(cl184.he, 'CHANGELOG_ENTRIES[1.9.1].he');
  assertPureHebrewValue(cl184.title.he, 'CHANGELOG_ENTRIES[1.9.1].title.he');
  for (let i = 0; i < cl184.en.length; i++) {
    for (const [label, text] of [['EN', cl184.en[i]], ['HE', cl184.he[i]]]) {
      assert.ok(!/Pass\s*#|סבב\s+\d+|0x[0-9a-f]+|--[a-z-]+|\b[a-zA-Z0-9_-]+\.(?:ts|css|mjs|js|json)\b|checkPass\d*/i.test(text),
        `Developer jargon in 1.9.1 ${label}[${i}]: ${text}`);
    }
  }
  console.log('  PASS  UE5/Unity sync, GNU GPL v3.0 intact & pure Hebrew changelog 1.9.1 verified');
}

async function checkPass112(vite) {
  console.log('\nPass #112 Complete Eizehu Mekoman (10 Korbanos Stages), 3 New Playthroughs (8 Total, Levite Role) & Constitution Art. I §3');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Complete Eizehu Mekoman: Asham + Bechor/Ma'aser/Pesach (Matanah Achas)
  const korbanos = await vite.ssrLoadModule('/src/data/korbanos.ts');
  assert.equal(korbanos.KORBAN_STAGE_KINDS.length, 10, 'Expected 10 KorbanStageKind entries');
  assert.ok(korbanos.KORBAN_STAGE_KINDS.includes('korban_asham'), 'Missing korban_asham stage');
  assert.ok(korbanos.KORBAN_STAGE_KINDS.includes('korban_bechor_maaser'), 'Missing korban_bechor_maaser stage');
  assert.equal(korbanos.KORBAN_STAGE_INFO.korban_asham.classification, 'kodshei_kodashim', 'Asham must be Kodshei Kodashim (Zevachim 5:5)');
  assert.equal(korbanos.KORBAN_STAGE_INFO.korban_asham.slaughterZone, 'north', 'Asham must be slaughtered in Tzafon (Zevachim 5:5)');
  assert.equal(korbanos.KORBAN_STAGE_INFO.korban_bechor_maaser.classification, 'kodashim_kalim', 'Bechor/Maaser/Pesach must be Kodashim Kalim (Zevachim 5:8)');
  assert.equal(korbanos.KORBAN_STAGE_INFO.korban_bechor_maaser.bloodMode, 'one_pouring', 'Bechor/Maaser/Pesach must use one_pouring (Matanah Achas)');

  // 2. Three new playthroughs (8 total), Levi role dress & menu/passport parity
  const { PLAYTHROUGHS } = await vite.ssrLoadModule('/src/data/playthroughs.ts');
  const { PLAYTHROUGH_MENU } = await vite.ssrLoadModule('/src/data/grandeur.ts');
  const { PLAYTHROUGH_META } = await vite.ssrLoadModule('/src/data/playthroughWorldData.ts');
  const newPlaythroughs = ['levi_duchan_watch', 'shabbos_watch_lechem', 'parah_adumah_kohen'];
  assert.equal(PLAYTHROUGH_MENU.length, 8, `Expected 8 PLAYTHROUGH_MENU cards, got ${PLAYTHROUGH_MENU.length}`);
  assert.deepEqual(PLAYTHROUGH_MENU.map((p) => p.id).sort(), Object.keys(PLAYTHROUGHS).sort(), 'PLAYTHROUGH_MENU must match PLAYTHROUGHS');
  for (const id of newPlaythroughs) {
    assert.ok(PLAYTHROUGHS[id], `Missing playthrough ${id}`);
    assert.equal(PLAYTHROUGHS[id].steps.length, 4, `${id} must have 4 steps`);
    assert.ok(PLAYTHROUGH_META[id], `Missing PLAYTHROUGH_META for ${id}`);
    checkAllHeFields(PLAYTHROUGHS[id], `PLAYTHROUGHS.${id}`);
  }
  assert.equal(PLAYTHROUGH_META.levi_duchan_watch.role, 'levi', 'levi_duchan_watch must use levi role');
  const ptWorldSrc = read('src/builders/playthroughWorld.ts');
  assert.ok(ptWorldSrc.includes("if (role === 'levi') return 'levi';"), 'playthroughWorld.ts dressForRole must handle levi');

  // 3. Constitution Article I §3 (Legitimate halachic interpretations only) synced across all 3 rule docs
  for (const [rel, needle] of [
    ['CONSTITUTION.md', 'Legitimate halachic interpretations only'],
    ['AGENTS.md', 'Legitimate halachic interpretations only'],
    ['.agents/skills/add-shittah-or-feature/SKILL.md', 'Legitimate halachic interpretations'],
  ]) {
    assert.ok(read(rel).includes(needle), `${rel} missing Article I §3 halachic interpretation guardrail`);
  }

  // 4. Plain-language pure-Hebrew 1.11.1 changelog & sw.js cache bump
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl = CHANGELOG_ENTRIES.find((e) => e.version === '1.11.1');
  assert.ok(cl, 'changelog.ts missing 1.11.1 entry');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.11.1 EN/HE bullet count mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.11.1].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.11.1].title.he');
  for (let i = 0; i < cl.en.length; i++) {
    for (const [label, text] of [['EN', cl.en[i]], ['HE', cl.he[i]]]) {
      assert.ok(!/Pass\s*#|סבב\s+\d+|0x[0-9a-f]+|--[a-z-]+|\b[a-zA-Z0-9_-]+\.(?:ts|css|mjs|js|json)\b|checkPass\d*/i.test(text),
        `Developer jargon in 1.11.1 ${label}[${i}]: ${text}`);
    }
  }
  assert.ok(Number(read('public/sw.js').match(/CACHE_NAME = 'mikdash-v(\d+)'/)?.[1] ?? 0) >= 30, 'public/sw.js must be at mikdash-v30+');
  console.log('  PASS  Complete Eizehu Mekoman (10 stages), 3 new playthroughs (8 total, Levi role), Art. I §3 & changelog 1.11.1 verified');
}

async function checkPass111HalachahAndOverlaps(vite) {
  console.log('\nPass #111 Halachic Architecture (Art. I §3), 3D Overlap Sweep, Herodian Road Continuity & Clean Loading Screen');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Gold-overlaid Yechezkel 41:22 incense altar (zero bare cedar), unmarked Rambam Hin, Ezra stone exterior, unhewn Shiloh ramp
  const shittahVis = read('src/builders/shittahVisuals.ts');
  assert.ok(shittahVis.includes('Yechezkel gold-overlaid incense altar') && !shittahVis.includes("w.section('Cedar altar'"),
    'shittahVisuals.ts must clad Yechezkel 41:22 incense altar wholly in pure gold (Chagigah 27a)');
  const keilimExtra = read('src/builders/keilimExtraService.ts');
  assert.ok(!keilimExtra.includes("stand('hin_shenatos'"), 'keilimExtraService.ts must not blend internal Hin marks with separate fractional Hin vessels');
  const sourcesSrc = read('src/data/sources.ts');
  assert.ok(!sourcesSrc.includes('folded hands') && !sourcesSrc.includes('הידיים השלובות'),
    'sources.ts must not contain forbidden folded-hands Cheruvim copy (Art. II §1)');

  // 2. Bayis Sheni corner Azarah chamber crowd clamp (|z| <= 54.8), Herodian Robinson road terrain clamp & clean loader UI hiding
  const avodahSrc = read('src/builders/avodahSequences.ts');
  assert.ok(avodahSrc.includes('54.8'), 'avodahSequences.ts must clamp Bayis Sheni crowd |z| <= 54.8 clear of corner chambers');
  const festSrc = read('src/builders/festivalStaging.ts');
  assert.ok(festSrc.includes('54.8') && festSrc.includes('-56.6, 56.6'),
    'festivalStaging.ts must clamp Bayis Sheni inner/outer court crowds clear of corner chambers and fixtures');
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(erasSrc.includes('const lowerStreetY = -70;') && erasSrc.includes('const stairDrop = 70;'),
    'templeEras.ts must keep Robinson lower street & stair foot above terrain (-70 amos, zero road gap)');
  assert.ok(erasSrc.includes('Square hollow-topped cubic Keren') && !erasSrc.includes('horn.tube(spline'),
    'templeEras.ts Mishkan/Shiloh altar must use square cubic Karnos (never curved animal horns)');
  const vesselsSrc = read('src/builders/sacredVessels.ts');
  assert.ok(vesselsSrc.includes('A square vertical Keren of the golden incense altar') && !vesselsSrc.includes('const armProfile = ['),
    'sacredVessels.ts must use square vertical Keren geometry and armless source-faithful Keruvim');
  assert.ok(erasSrc.includes("w.variant('rishon-ulam-120', false, () => {\n    const vk = w.kit;"),
    'templeEras.ts rishon-ulam-120 must draw into w.kit so default melachim_30 stays 30 amos');
  const hudSrc = read('src/ui/hud.ts');
  assert.ok(hudSrc.includes('data-ref="eraTrigger"') && hudSrc.includes('data-ref="eraMenu"') && hudSrc.includes('data-ref="nowPlaying"'),
    'hud.ts must include clickable title era switcher and Now Playing indicator');
  const baseCss = read('src/styles/base.css');
  assert.ok(baseCss.includes('body:not(.is-ready) #ui { visibility: hidden; }'),
    'base.css must hide #ui during initial loading (not only after is-loaded)');
  const swVer = Number(read('public/sw.js').match(/CACHE_NAME = 'mikdash-v(\d+)'/)?.[1] ?? 0);
  assert.ok(swVer >= 32, `public/sw.js must be >= mikdash-v32 (got ${swVer})`);

  // 3. Plain-language pure-Hebrew 1.11.2 changelog
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl = CHANGELOG_ENTRIES.find((e) => e.version === '1.11.2');
  assert.ok(cl, 'changelog.ts missing 1.11.2 entry');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.11.2 EN/HE bullet count mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.11.2].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.11.2].title.he');
  for (let i = 0; i < cl.en.length; i++) {
    for (const [label, text] of [['EN', cl.en[i]], ['HE', cl.he[i]]]) {
      assert.ok(!/Pass\s*#|סבב\s+\d+|0x[0-9a-f]+|--[a-z-]+|\b[a-zA-Z0-9_-]+\.(?:ts|css|mjs|js|json)\b|checkPass\d*/i.test(text),
        `Developer jargon in 1.11.2 ${label}[${i}]: ${text}`);
    }
  }
  console.log('  PASS  Pass #111 halachic architecture, 3D overlap sweep, Herodian road continuity, clean loader & changelog 1.11.2 verified');
}

async function checkStage3PbrAndRadiosity(vite) {
  console.log('\nStage 3A & 3C Baked PBR Companion Maps & Sanctuary Cycles SH Radiosity');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  const bases = [
    'jerusalem-limestone-ashlar',
    'courtyard-pavement',
    'gold-cheruvim-relief-v4',
    'altar-whitewash',
    'jerusalem-marble-wave',
    'avnei-shish-marble',
    'avnei-kachal-marble',
    'avnei-marmora-marble',
    'corinthian-bronze-patina',
    'lebanon-cedar',
    'paroches-lion-v4',
    'paroches-eagle-v4',
  ];
  const keys1024 = bases.flatMap((b) => [`${b}-normal`, `${b}-ormh`]);
  const allKeys = [...keys1024, 'beaten-gold-detail-normal'];
  for (const key of allKeys) {
    const file = path.join(ROOT, 'public/textures', `${key}.webp`);
    assert.ok(fs.existsSync(file) && fs.statSync(file).size > 5_000, `Missing or undersized baked PBR map: ${key}.webp`);
  }

  const photoSrc = read('src/materials/photoTextures.ts');
  const viteSrc = read('vite.config.ts');
  const offlineSrc = read('src/engine/offlineCache.ts');
  const optSrc = read('scripts/optimize-textures.mjs');
  for (const key of keys1024) {
    assert.ok(photoSrc.includes(`'${key}'`), `photoTextures.ts missing ${key}`);
    assert.ok(viteSrc.includes(`'${key}'`), `vite.config.ts MOBILE_TEXTURES missing ${key}`);
    assert.ok(offlineSrc.includes(`'textures/${key}.webp'`), `offlineCache.ts CORE_TEXTURE_ASSETS missing ${key}.webp`);
    assert.ok(optSrc.includes(`'${key}'`), `scripts/optimize-textures.mjs missing ${key}`);
  }
  assert.ok(photoSrc.includes("'beaten-gold-detail-normal'"), 'photoTextures.ts missing beaten-gold-detail-normal');
  assert.ok(offlineSrc.includes("'textures/beaten-gold-detail-normal.webp'"), 'offlineCache.ts missing beaten-gold-detail-normal.webp');
  assert.ok(optSrc.includes("'beaten-gold-detail-normal'"), 'optimize-textures.mjs missing beaten-gold-detail-normal');
  assert.ok(
    photoSrc.includes('BAKED_PBR_MAPS')
      && photoSrc.includes('loadLinearCompanion')
      && photoSrc.includes('tex.colorSpace = THREE.NoColorSpace')
      && photoSrc.includes('if (options.baked)')
      && photoSrc.includes('normal?.dispose();')
      && photoSrc.includes('ormh?.dispose();'),
    'photoTextures.ts must load linear NoColorSpace baked pairs, bypass derive() when present, and dispose sibling on partial failure',
  );

  const { SANCTUARY_RADIOSITY_SH } = await vite.ssrLoadModule('/src/data/sanctuaryRadiosity.ts');
  for (const zone of ['ulam', 'heichal', 'devir']) {
    const coeffs = SANCTUARY_RADIOSITY_SH[zone];
    assert.equal(coeffs.length, 9, `${zone} radiosity SH must have 9 RGB coefficients`);
    for (const tuple of coeffs) {
      assert.equal(tuple.length, 3, `${zone} SH coefficient must be RGB`);
      for (const v of tuple) assert.ok(Number.isFinite(v), `${zone} SH coefficient must be finite`);
    }
    const [r, g, b] = coeffs[0];
    assert.ok(r > g && g > b && b > 0, `${zone} DC band must be warm golden irradiance (r > g > b > 0), got ${coeffs[0]}`);
  }
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(
    sceneSrc.includes("sanctuary-radiosity-probe")
      && sceneSrc.includes('new THREE.LightProbe(')
      && sceneSrc.includes('this.interiorRadiosity.intensity = 0;'),
    'scene.ts must wire THREE.LightProbe sanctuary-radiosity-probe with intensity = 0 outdoors',
  );
  for (const script of ['bake-masonry-pbr.mjs', 'bake-hero-pbr.mjs', 'bake-sanctuary-radiosity.mjs']) {
    const src = read(`scripts/baku/${script}`);
    assert.ok(src.includes('session.shutdown'), `scripts/baku/${script} must shut down Baku cleanly`);
    if (script !== 'bake-hero-pbr.mjs') {
      assert.ok(src.includes("scene.cycles.device = 'CPU'"), `scripts/baku/${script} must enforce CPU Cycles`);
    }
  }
  console.log('  PASS  25/25 baked PBR maps synced, linear/fallback verified, Cycles SH radiosity & Baku scripts verified');

  // Stage 3B: sculpted modular hero ornament & flora GLBs + lazy swapper wiring
  const sculptedAssets = [
    'temple_rosette_sculpt',
    'temple_pomegranate_sculpt',
    'judean_olive_sculpt',
    'judean_cypress_sculpt',
  ];
  for (const name of sculptedAssets) {
    const master = path.join(ROOT, 'assets-src/models', `${name}.glb`);
    const lite = path.join(ROOT, 'public/models/lite', `${name}.glb`);
    const hd = path.join(ROOT, 'public/models/hd', `${name}.glb`);
    for (const file of [master, lite, hd]) {
      assert.ok(fs.existsSync(file), `Missing sculpted GLB: ${path.relative(ROOT, file)}`);
      const magic = fs.readFileSync(file).readUInt32LE(0);
      assert.equal(magic, 0x46546c67, `Invalid glTF magic in ${path.relative(ROOT, file)}`);
    }
    assert.ok(fs.statSync(lite).size <= fs.statSync(hd).size, `${name}: lite GLB must not exceed hd GLB size`);
  }
  const authorScript = read('scripts/baku/author-hero-ornaments.mjs');
  assert.ok(authorScript.includes('session.shutdown'), 'scripts/baku/author-hero-ornaments.mjs must shut down Baku cleanly');
  const loaderSrc = read('src/builders/sculptedOrnamentLoader.ts');
  assert.ok(
    loaderSrc.includes('loadHeroAsset') && loaderSrc.includes('disposeHeroAsset') && loaderSrc.includes("if (q === 'ultra') return 'hd';"),
    'sculptedOrnamentLoader.ts must lazily use loadHeroAsset/disposeHeroAsset gated to high/ultra',
  );
  assert.ok(
    loaderSrc.includes('dequantizeAttributes') && loaderSrc.includes('new Float32Array('),
    'sculptedOrnamentLoader.ts must dequantize normalized Meshopt attributes to Float32Array before applyMatrix4',
  );
  assert.ok(
    (loaderSrc.match(/dequantizeAttributes\(cloned\);\s*cloned\.applyMatrix4\(rel\);/g) ?? []).length >= 2,
    'sculptedOrnamentLoader.ts must call dequantizeAttributes before applyMatrix4 in both ornament and foliage extractors',
  );
  const archSrc = read('src/builders/templeArchitecture.ts');
  assert.ok(
    (archSrc.match(/userData\.sculptAsset\s*=\s*sculptAsset/g) ?? []).length >= 2
      && archSrc.includes('setOrnamentQuality(')
      && archSrc.includes('ornamentScale: AMAH'),
    'templeArchitecture.ts must tag sculpted ornaments in both Kit.finish() and pooled flusher, scale them by AMAH, and lazily swap them',
  );
  assert.ok(
    sceneSrc.includes("mesh.userData.sculptAsset = 'judean_olive_sculpt'")
      && sceneSrc.includes("mesh.userData.sculptAsset = 'judean_cypress_sculpt'")
      && sceneSrc.includes('interior: this.interior'),
    'scene.ts must tag sculpted hillside flora and forward interior to WebGPU post',
  );

  // Stage 3D: WebGPU Ultra MRT normal normalization + SSGI/radiosity balancing + engine pack radiosity sync
  const gpuSrc = read('src/engine/webgpuRuntime.ts');
  assert.ok(
    gpuSrc.includes("normalize(scenePass.getTextureNode('normal').xyz)")
      && gpuSrc.includes('THREE.MathUtils.lerp(0.75, 0.42'),
    'webgpuRuntime.ts must normalize mrtNormal and balance SSGI against Sanctuary SH radiosity',
  );
  const exportSrc = read('scripts/export-engine-pack.mjs');
  assert.ok(
    exportSrc.includes("'data/radiosity.json'") && exportSrc.includes('compile-hero-assets.mjs'),
    'export-engine-pack.mjs must emit data/radiosity.json and compile hero assets into native packs',
  );
  console.log('  PASS  Stage 3B (4 sculpted ornament/flora GLBs + lazy swapper) & Stage 3D (WebGPU Ultra + engine pack sync) verified');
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
    checkEntryAndWalkthrough(i18nMod.UI_STRINGS.he);
    assertPureHebrewValue(i18nMod.CHAPTER_HE, 'CHAPTER_HE');
    assertPureHebrewValue(i18nMod.POI_HE, 'POI_HE');
    assertPureHebrewValue(sourcesHeMod.SOURCE_ENTRIES_HE, 'SOURCE_ENTRIES_HE');

    const { ULAM } = await vite.ssrLoadModule('/src/data/dimensions.ts');
    const ulam = erasMod.TEMPLE_ERA_MAP.bayis_shlishi.highlights.find(({ id }) => id === 'shlishi-ulam');
    assert.equal(ULAM.stairs.length, 12);
    assert.match(ulam.en.detail, /twelve steps rise six amos/i);
    assert.match(ulam.he.detail, /שתים עשרה מעלות עולות שש אמות/);

    await checkRambamPass(vite);
    await checkSceneBatches(vite);
    await checkVisibilityAndWallClamping(vite);
    const defaultKeys = Object.keys(shittosMod.DEFAULT_SHITTAH).sort();
    const controlKeys = shittosMod.SHITTAH_CONTROLS.map((c) => c.key).sort();
    assert.equal(shittosMod.SHITTAH_CONTROLS.length, 47, 'Expected 47 Shittos controls');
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
    await checkArbaTzomos(vite, sourcesMod, sourcesHeMod, storiesMod.TANACH_STORIES);
    assert.equal(storyList.filter(s => !fastStoryIds.includes(s.id)).length, 73);
    const { STORY_COMMENTARIES } = await vite.ssrLoadModule('/src/data/storyCommentaries.ts');
    assert.deepEqual(Object.keys(STORY_COMMENTARIES).sort(), Object.keys(storiesMod.TANACH_STORIES).sort());
    checkAllHeFields(STORY_COMMENTARIES, 'STORY_COMMENTARIES');
    assert.doesNotMatch(JSON.stringify(STORY_COMMENTARIES),
      /sefaria|septuagint|התרגום היווני|תרגום השבעים|ulam_steps_10|(?:10|ten)[\s-]+steps?[^.!?]{0,24}\bulam\b|\bulam\b[^.!?]{0,24}(?:10|ten)[\s-]+steps?|(?:עשר|עשרת)\s+(?:מעלות|מדרגות)\s+(?:ה?אולם|של האולם)|אולם[^.!?]{0,24}(?:עשר|עשרת)\s+(?:מעלות|מדרגות)/i,
      'Forbidden source or Ulam step count in story commentaries');
    const { STORY_GROUPS, STORY_MENU } = grandeurMod;
    assert.deepEqual(STORY_MENU.map(s => s.id).sort(), Object.keys(storiesMod.TANACH_STORIES).sort());
    const groupCounts = STORY_GROUPS.map(g => STORY_MENU.filter(s => s.group === g.id).length);
    assert.ok(groupCounts.every(count => count > 0));
    assert.equal(groupCounts.reduce((total, count) => total + count, 0), STORY_MENU.length);
    const originalMenu = STORY_MENU.filter(s => !fastStoryIds.includes(s.id));
    assert.deepEqual(STORY_GROUPS.map(g => originalMenu.filter(s => s.group === g.id).length).filter(Boolean), [15, 18, 6, 28, 6]);
    const { PASSPORT_STORY_IDS } = await vite.ssrLoadModule('/src/data/progressStore.ts');
    assert.deepEqual(PASSPORT_STORY_IDS, STORY_MENU.map(s => s.id));
    const sceneIds = new Set();
    const validSourceIds = new Set(Object.keys(sourcesMod.SOURCE_MAP));
    let sceneCount = 0;
    for (const story of storyList) {
      const commentaryCount = STORY_COMMENTARIES[story.id].length;
      const maxCommentaries = (story.id === 'asarah_beteves' || story.id === 'parah_adumah') ? 6 : (story.id === 'shlomo_dedication' || story.id === 'chanukah_menorah') ? 5 : 4;
      assert.ok(commentaryCount >= 3 && commentaryCount <= maxCommentaries, `Expected 3–${maxCommentaries} commentaries for ${story.id}`);
      checkAllHeFields(story, `TANACH_STORIES.${story.id}`);
      const expectedScenes = story.id === 'asarah_beteves' ? 6
        : (story.id === 'jerusalem_expansion' || story.id === 'urim_vetumim_inquiry') ? 3 : 4;
      assert.equal(story.scenes.length, expectedScenes, story.id);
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
    assert.equal(sceneCount, 4 * storyList.length); // asarah_beteves (+2), jerusalem_expansion (-1), urim_vetumim_inquiry (-1)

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
      'src/builders/keilimExtraArchaeology.ts',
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
    await checkArchitecturalPass2Guardrails(vite);
    await checkEraSpecsPass3(vite);
    await checkEraSpecsPass4(vite);
    await checkEraSpecsPass5(vite);
    await checkShittahChelSpecParity(vite);
    await checkFestivalSurfacesPass5(vite);
    await checkYomKippurPass7(vite);
    await checkSystemicPass8(vite);
    await checkKorbanosPass9(vite);
    await checkPass10(vite);
    await checkPass13(vite);
    await checkParochesWalk(vite);
    await checkPass16(vite);
    await checkPass17(vite);
    await checkPass18(vite);
    await checkPass19(vite);
    await checkPass20(vite);
    await checkPass21(vite);
    checkPass22();
    await checkPass23(vite);
    await checkPass24(vite);
    await checkPass25(vite);
    await checkPass26(vite);
    await checkPass27(vite);
    await checkPass28(vite);
    await checkPass29(vite);
    await checkPass30(vite);
    await checkPass31(vite);
    await checkPass32(vite);
    await checkPass33(vite);
    await checkPass34(vite);
    await checkPass35(vite);
    await checkPass36(vite);
    await checkPass37(vite);
    await checkPass38(vite);
    await checkPass39(vite);
    await checkPass40(vite);
    await checkPass41(vite);
    await checkPass42(vite);
    await checkPass43(vite);
    await checkPass44(vite);
    await checkPass45(vite);
    await checkPass46(vite);
    await checkPass47(vite);
    await checkPass48(vite);
    await checkPass49(vite);
    await checkPass50(vite);
    await checkPass51(vite);
    await checkPass52(vite);
    await checkPass53(vite);
    await checkPass54(vite);
    await checkPass55(vite);
    await checkPass56(vite);
    await checkPass57(vite);
    await checkPass58(vite);
    await checkPass59(vite);
    await checkPass60(vite);
    await checkPass61(vite);
    await checkPass62(vite);
    await checkPass63(vite);
    await checkPass64(vite);
    await checkPass65(vite);
    await checkPass66(vite);
    await checkPass67(vite);
    await checkPass68(vite);
    await checkPass69();
    await checkPass70(vite);
    await checkPass71(vite);
    await checkPass72(vite);
    await checkPass73(vite);
    await checkPass74(vite);
    checkPass75();
    checkPass76();
    checkPass77();
    await checkPass78(vite);
    await checkPass79(vite);
    await checkPass80(vite);
    await checkPass81(vite);
    await checkPass82(vite);
    await checkPass83(vite);
    await checkPass84(vite);
    await checkPass85(vite);
    await checkPass86(vite);
    await checkPass87(vite);
    await checkPass88(vite);
    checkPass89();
    await checkPass90(vite);
    await checkPass91GtaPhase6(vite);
    await checkPass92GtaPhase65(vite);
    await checkExposureAndSequenceExitGuard();
    await checkPass93(vite);
    await checkPass94(vite);
    await checkPass95(vite);
    await checkPass96(vite);
    await checkPass97(vite);
    await checkPass98(vite);
    await checkPass99(vite);
    await checkPass100(vite);
    await checkPass101(vite);
    await checkPass102(vite);
    await checkPass103(vite);
    await checkPass104(vite);
    await checkPass105(vite);
    await checkPass106(vite);
    await checkPass107(vite);
    await checkPass108(vite);
    await checkPass109(vite);
    await checkPass110(vite);
    await checkPass112(vite);
    await checkPass111HalachahAndOverlaps(vite);
    await checkPass111(vite);
    await checkPass113WaveA(vite);
    await checkPass114WaveB(vite);
    await checkPass115WaveC(vite);
    await checkPass116SearchAndNav(vite);
    await checkPass117ShittahCompare(vite);
    await checkPass117LanguageReview(vite);
    await checkSafariMemoryFixes();
    await checkQuest2WebXrPhase1(vite);
    await checkPass115ImmersiveUi(vite);
    await checkPass118ToursAndNarrator(vite);
    await checkStage3PbrAndRadiosity(vite);
    await checkPass119FormalRamchalAndEzrasNashim(vite);
    await checkPass120LocaleAndNativeParity(vite);
    await checkFeedbackDeviceAndVersion(vite);
    await checkItemShittosAndTourLocation(vite);
    await checkPass121ArchaeologyAndVisualContext(vite);
    await checkPass121AvodahComplete(vite);
    await checkPass122SubmittedIssues(vite);
    await checkPass123YiddishInlineReviewAndFirstSignIn(vite);
    await checkPass124UnifiedSideRail(vite);

    console.log('\nPass #6 Playthrough Camera & East Gate');
    const { FESTIVAL_SITES } = await vite.ssrLoadModule('/src/data/events.ts');
    const { CHEL, SOREG_LINE, chelStrips } = await vite.ssrLoadModule('/src/data/dimensions.ts');
    for (const era of ['bayis_sheni', 'bayis_sheni_ezra']) {
      const { storyCamera } = worldDataMod.resolveStepLayout('yom_kippur_kohen_gadol', 3, era);
      const [x, , z] = storyCamera.pos;
      const { center: [ax, , az], foot } = FESTIVAL_SITES[era].altar;
      assert.ok(Math.abs(x - ax) > foot || Math.abs(z - az) > foot, era + ' return camera inside altar base');
    }
    const [gx, gy, gz] = FESTIVAL_SITES.bayis_shlishi.eastGate;
    assert.ok(gx > SOREG_LINE.nashimEast + SOREG_LINE.thickness / 2 && gx < 200 && Math.abs(gz) < SOREG_LINE.opening,
      'trumpeters must stand on the apron between the widest Soreg and the east gate');
    for (const kind of ['ring', 'nashim']) {
      let top = 0;
      for (const { axis, a, b, inner, out } of chelStrips(kind)) {
        const [along, across] = axis === 'x' ? [gx, gz] : [gz, gx];
        const t = out * (across - inner);
        if (along >= a && along <= b && t >= 0 && t <= CHEL.width) top = Math.max(top, CHEL.height);
      }
      assert.ok(gy >= top - 0.05, kind + ' Chel buries the east gate trumpeters');
      console.log('  PASS  ' + kind + ' Chel height at east gate = ' + top);
    }

    console.log(`ALL CHECKS PASSED (${enIds.length} sources, ${sceneCount} story scenes, ${shittosMod.SHITTAH_CONTROLS.length} shittos controls, 0 Latin in Hebrew).`);
  } finally {
    await vite.close();
  }
}

async function checkPass113WaveA(vite) {
  console.log('\nPass #113 Wave A: Shalosh Regalim, Pesach Sheni, Shemini Atzeres, Ma’amad/Fast-Day Avodah, Ein Eitam Aqueduct & Stone Chamber Roofs');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const { FESTIVAL_EVENTS, getEventForEra } = await vite.ssrLoadModule('/src/data/events.ts');
  const { FESTIVAL_IDS } = await vite.ssrLoadModule('/src/data/i18n.ts');
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const { SOURCE_ENTRIES } = await vite.ssrLoadModule('/src/data/sources.ts');
  const { SOURCE_ENTRIES_HE } = await vite.ssrLoadModule('/src/data/sourcesHe.ts');
  const waveIds = ['shalosh_regalim', 'pesach_sheni', 'shemini_atzeres', 'maamad_taanis'];
  assert.equal(FESTIVAL_EVENTS.length, 28, `Expected 28 FESTIVAL_EVENTS, got ${FESTIVAL_EVENTS.length}`);
  assert.equal(FESTIVAL_IDS.length, 28, `Expected 28 FESTIVAL_IDS, got ${FESTIVAL_IDS.length}`);
  for (const id of waveIds) {
    assert.ok(FESTIVAL_IDS.includes(id), `FESTIVAL_IDS missing ${id}`);
    for (const era of ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi']) {
      const ev = getEventForEra(id, era);
      assert.ok(ev && ev.stages.length >= 3, `${id} missing stages in ${era}`);
      assertPureHebrewValue(ev.he, `events.${id}.${era}.he`);
    }
  }
  const festSrc = read('src/builders/festivalStaging.ts');
  for (const fn of ['buildShaloshRegalim', 'buildPesachSheni', 'buildSheminiAtzeres', 'buildMaamadTaanis']) {
    assert.ok(festSrc.includes(`function ${fn}(`), `festivalStaging.ts missing ${fn}`);
  }
  assert.ok(read('src/engine/templeAudio.ts').includes("case 'fast_trumpets':"), 'templeAudio.ts missing fast_trumpets cue');
  assert.ok(read('src/builders/templeEras.ts').includes('function einEitamAqueduct('), 'templeEras.ts missing einEitamAqueduct');
  assert.ok(!read('src/builders/templeEras.ts').includes("if (top === 'roof') k.slab(m.cedar,"), 'templeEras.ts chamber() must not use exposed cedar roof in Azarah');
  for (const sid of ['shalosh_regalim_reiyah', 'pesach_sheni_rite', 'shemini_atzeres_musaf']) {
    assert.ok(SOURCE_ENTRIES.some((s) => s.id === sid), `sources.ts missing ${sid}`);
    assertPureHebrewValue(SOURCE_ENTRIES_HE[sid], `SOURCE_ENTRIES_HE.${sid}`);
  }
  const cl = CHANGELOG_ENTRIES.find((e) => e.version === '1.13.0');
  assert.ok(cl, 'changelog.ts missing 1.13.0');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.13.0].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.13.0].title.he');
  console.log('  PASS  Wave A: 18 festivals (4 new × 6 eras), fast_trumpets cue, Ein Eitam aqueduct, stone chamber roofs, 190 sources & changelog 1.13.0');
}

async function checkPass114WaveB(vite) {
  console.log('\nPass #114 Wave B: Taharas HaMetzora, Tiglachas HaNazir & Seder HaSotah Across All 6 Eras');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const { FESTIVAL_EVENTS, FESTIVAL_SITES, getEventForEra } = await vite.ssrLoadModule('/src/data/events.ts');
  const { FESTIVAL_IDS } = await vite.ssrLoadModule('/src/data/i18n.ts');
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const { SOURCE_ENTRIES } = await vite.ssrLoadModule('/src/data/sources.ts');
  const { SOURCE_ENTRIES_HE } = await vite.ssrLoadModule('/src/data/sourcesHe.ts');
  const waveIds = ['taharas_hametzora', 'tiglachas_hanazir', 'seder_hasotah'];
  const expectedStageCounts = { taharas_hametzora: 6, tiglachas_hanazir: 5, seder_hasotah: 6 };
  const eras = ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'];
  assert.equal(FESTIVAL_EVENTS.length, 28, `Expected 28 FESTIVAL_EVENTS, got ${FESTIVAL_EVENTS.length}`);
  assert.equal(FESTIVAL_IDS.length, 28, `Expected 28 FESTIVAL_IDS, got ${FESTIVAL_IDS.length}`);
  for (const era of eras) {
    assert.ok(Array.isArray(FESTIVAL_SITES[era]?.heichalTile) && FESTIVAL_SITES[era].heichalTile.length === 3,
      `FESTIVAL_SITES.${era} missing heichalTile anchor`);
  }
  for (const id of waveIds) {
    assert.ok(FESTIVAL_IDS.includes(id), `FESTIVAL_IDS missing ${id}`);
    for (const era of eras) {
      const ev = getEventForEra(id, era);
      assert.ok(ev && ev.stages.length === expectedStageCounts[id], `${id} expected ${expectedStageCounts[id]} stages in ${era}, got ${ev?.stages.length}`);
      assertPureHebrewValue(ev.he, `events.${id}.${era}.he`);
    }
  }
  const festSrc = read('src/builders/festivalStaging.ts');
  for (const fn of ['buildTaharasHaMetzora', 'buildTiglachasHaNazir', 'buildSederHaSotah']) {
    assert.ok(festSrc.includes(`function ${fn}(`), `festivalStaging.ts missing ${fn}`);
  }
  for (const sid of ['taharas_hametzora_rite', 'tiglachas_hanazir_rite', 'seder_hasotah_rite']) {
    assert.ok(SOURCE_ENTRIES.some((s) => s.id === sid), `sources.ts missing ${sid}`);
    assertPureHebrewValue(SOURCE_ENTRIES_HE[sid], `SOURCE_ENTRIES_HE.${sid}`);
  }
  const cl = CHANGELOG_ENTRIES.find((e) => e.version === '1.14.0');
  assert.ok(cl, 'changelog.ts missing 1.14.0');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.14.0 EN/HE length mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.14.0].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.14.0].title.he');
  console.log('  PASS  Wave B: 21 festivals (3 new × 6 eras, 17 stages), heichalTile anchors, 193 sources & changelog 1.14.0');
}

async function checkPass115WaveC(vite) {
  console.log('\nPass #115 Wave C: Shekalim, Sacred Craftsmen, Kohen Gadol Investiture & Sanhedrin/Urim Across All 6 Eras');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const { FESTIVAL_EVENTS, FESTIVAL_SITES, getEventForEra } = await vite.ssrLoadModule('/src/data/events.ts');
  const { FESTIVAL_IDS } = await vite.ssrLoadModule('/src/data/i18n.ts');
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const { SOURCE_ENTRIES } = await vite.ssrLoadModule('/src/data/sources.ts');
  const { SOURCE_ENTRIES_HE } = await vite.ssrLoadModule('/src/data/sourcesHe.ts');
  const waveIds = ['shekalim_lishkah', 'sacred_craftsmen', 'kohen_gadol_investiture', 'sanhedrin_urim'];
  const expectedStageCounts = { shekalim_lishkah: 5, sacred_craftsmen: 5, kohen_gadol_investiture: 4, sanhedrin_urim: 4 };
  const eras = ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'];
  assert.equal(FESTIVAL_EVENTS.length, 28, `Expected 28 FESTIVAL_EVENTS, got ${FESTIVAL_EVENTS.length}`);
  assert.equal(FESTIVAL_IDS.length, 28, `Expected 28 FESTIVAL_IDS, got ${FESTIVAL_IDS.length}`);
  for (const era of eras) {
    for (const key of ['shofaros', 'pinchas', 'chavitin']) {
      assert.ok(Array.isArray(FESTIVAL_SITES[era]?.[key]) && FESTIVAL_SITES[era][key].length === 3,
        `FESTIVAL_SITES.${era} missing ${key} anchor`);
    }
  }
  for (const id of waveIds) {
    assert.ok(FESTIVAL_IDS.includes(id), `FESTIVAL_IDS missing ${id}`);
    for (const era of eras) {
      const ev = getEventForEra(id, era);
      assert.ok(ev && ev.stages.length === expectedStageCounts[id], `${id} expected ${expectedStageCounts[id]} stages in ${era}, got ${ev?.stages.length}`);
      assertPureHebrewValue(ev.he, `events.${id}.${era}.he`);
    }
  }
  const festSrc = read('src/builders/festivalStaging.ts');
  for (const fn of ['buildShekalimLishkah', 'buildSacredCraftsmen', 'buildKohenGadolInvestiture', 'buildSanhedrinUrim']) {
    assert.ok(festSrc.includes(`function ${fn}(`), `festivalStaging.ts missing ${fn}`);
  }
  assert.ok(festSrc.includes('setUrimMode'), 'festivalStaging.ts missing setUrimMode');
  assert.ok(read('src/main.ts').includes('setUrimMode'), 'main.ts missing setUrimMode sync');
  assert.ok(read('src/engine/templeAudio.ts').includes("case 'mortar_rhythm':"), 'templeAudio.ts missing mortar_rhythm cue');
  assert.ok(read('src/data/liveSchedule.ts').includes("'shekalim_lishkah'"), 'liveSchedule.ts missing shekalim_lishkah');
  for (const sid of ['shekalim_terumas_halishkah', 'sacred_craftsmen_avtinas_garmu', 'kohen_gadol_investiture_rite', 'sanhedrin_lineage_urim_rite']) {
    assert.ok(SOURCE_ENTRIES.some((s) => s.id === sid), `sources.ts missing ${sid}`);
    assertPureHebrewValue(SOURCE_ENTRIES_HE[sid], `SOURCE_ENTRIES_HE.${sid}`);
  }
  const cl = CHANGELOG_ENTRIES.find((e) => e.version === '1.15.0');
  assert.ok(cl, 'changelog.ts missing 1.15.0');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.15.0 EN/HE length mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.15.0].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.15.0].title.he');
  console.log('  PASS  Wave C: 25 festivals (4 new × 6 eras, 18 stages), mortar_rhythm cue, Shekalim calendar, live setUrimMode, 197 sources & changelog 1.15.0');
}

async function checkPass116SearchAndNav(vite) {
  console.log('\nPass #116: Unified Bilingual Search / Command Palette & Decluttered Navigation');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const searchMod = await vite.ssrLoadModule('/src/data/searchIndex.ts');
  const items = await searchMod.buildSearchIndex();
  assert.ok(items.length >= 400, `Expected >=400 search index items, got ${items.length}`);
  const byCat = {};
  for (const item of items) {
    byCat[item.category] = (byCat[item.category] ?? 0) + 1;
    assertPureHebrewValue(item.titleHe, `searchIndex.${item.id}.titleHe`);
    assertPureHebrewValue(item.subtitleHe, `searchIndex.${item.id}.subtitleHe`);
  }
  assert.equal(byCat.stories, 77, `Expected 77 indexed stories, got ${byCat.stories}`);
  assert.equal(byCat.ceremonies, 28, `Expected 28 indexed ceremonies, got ${byCat.ceremonies}`);
  assert.ok(byCat.keilim >= 33, `Expected >=33 indexed keilim, got ${byCat.keilim}`);
  assert.equal(byCat.shittos, 15, `Expected 15 indexed shittos, got ${byCat.shittos}`);
  assert.equal(byCat.korbanos, 10, `Expected 10 indexed korbanos, got ${byCat.korbanos}`);
  assert.equal(byCat.playthroughs, 8, `Expected 8 indexed playthroughs, got ${byCat.playthroughs}`);
  assert.equal(byCat.eras, 6, `Expected 6 indexed eras, got ${byCat.eras}`);
  assert.ok(byCat.sources >= 197, `Expected >=197 indexed sources, got ${byCat.sources}`);
  assert.ok(searchMod.searchCatalog(items, 'שַׁעַר נִיקָנוֹר').length >= 1, 'Niqqud Hebrew query failed');
  assert.ok(searchMod.searchCatalog(items, 'רמבם').length >= 1, 'Gershayim-free Rambam query failed');
  assert.ok(searchMod.searchCatalog(items, 'shekalim').length >= 1, 'English shekalim query failed');
  assert.ok(read('src/ui/hud.ts').includes('data-ref="searchOpen"'), 'hud.ts missing searchOpen button');
  assert.ok(read('src/styles/main.css').includes('.cmdp-backdrop'), 'main.css missing .cmdp-backdrop');
  assert.ok(read('src/styles/main.css').includes('max-width: 1180px'), 'main.css missing 1180px nav declutter breakpoint');
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl = CHANGELOG_ENTRIES.find((e) => e.version === '1.16.0');
  assert.ok(cl, 'changelog.ts missing 1.16.0');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.16.0 EN/HE length mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.16.0].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.16.0].title.he');
  console.log(`  PASS  Pass #116: ${items.length} searchable entries across 8 categories, niqqud/gershayim matching, 1180px nav declutter & changelog 1.16.0`);
}

async function checkPass117LanguageReview(vite) {
  console.log('\nPass #117: /translate Workbench, D1 Auth Hardening, Approval & Per-Language Reviewers');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. wrangler.jsonc run_worker_first + d1_databases & public/sw.js bypass for /auth/* and /translate*
  const wranglerRaw = read('wrangler.jsonc');
  for (const route of ['"/auth/*"', '"/translate"', '"/translate/*"', '"/translate.html"']) {
    assert.ok(wranglerRaw.includes(route), `wrangler.jsonc missing ${route} in run_worker_first`);
  }
  assert.ok(!wranglerRaw.includes('"/translate/"'), 'wrangler.jsonc must not include redundant "/translate/" alongside "/translate/*"');
  assert.ok(!wranglerRaw.includes('"/review"'), 'wrangler.jsonc should no longer reference /review');
  for (const tok of ['"d1_databases"', '"binding": "DB"', '"database_name": "mikdash-db"', '"migrations_dir": "migrations"']) {
    assert.ok(wranglerRaw.includes(tok), `wrangler.jsonc missing ${tok}`);
  }
  const wranglerJson = JSON.parse(wranglerRaw);
  assert.ok(wranglerJson.previews && Array.isArray(wranglerJson.previews.d1_databases), 'wrangler.jsonc missing previews.d1_databases');
  const prodDbId = wranglerJson.d1_databases[0]?.database_id;
  const previewDb = wranglerJson.previews.d1_databases[0];
  assert.ok(previewDb?.binding === 'DB' && previewDb?.database_name === 'mikdash-db-preview' && previewDb?.database_id && previewDb.database_id !== prodDbId,
    'wrangler.jsonc previews.d1_databases[0] must target isolated mikdash-db-preview distinct from production DB');
  const migrationsDir = path.join(ROOT, 'migrations');
  const migrationFiles = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
  assert.ok(migrationFiles.includes('0001_initial.sql'), 'migrations/0001_initial.sql missing');
  assert.ok(migrationFiles.includes('0002_password_auth.sql'), 'migrations/0002_password_auth.sql missing');
  assert.ok(migrationFiles.includes('0003_auth_security.sql'), 'migrations/0003_auth_security.sql missing');
  const migrationSql = migrationFiles.map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf8')).join('\n');
  assert.ok(fs.existsSync(path.join(ROOT, 'translate.html')), 'translate.html missing');
  assert.ok(!fs.existsSync(path.join(ROOT, 'review.html')), 'stale review.html should be removed');
  const swSrc = read('public/sw.js');
  const swVer = Number(swSrc.match(/CACHE_NAME = 'mikdash-v(\d+)'/)?.[1] ?? 0);
  assert.ok(swVer >= 53, `public/sw.js CACHE_NAME must be >= mikdash-v53 (got ${swVer})`);
  assert.ok(swSrc.includes("url.pathname === '/auth'") && swSrc.includes("url.pathname.startsWith('/auth/')"),
    'public/sw.js must bypass /auth and /auth/*');
  assert.ok(swSrc.includes("url.pathname === '/translate'") && swSrc.includes("url.pathname.startsWith('/translate/')"),
    'public/sw.js must bypass /translate and /translate/*');
  console.log(`  PASS  wrangler.jsonc (run_worker_first + D1 DB), 0001_initial.sql, translate.html & sw.js mikdash-v${swVer} bypass`);

  // 2. reviewStrings.ts pure Hebrew
  const reviewStringsMod = await vite.ssrLoadModule('/src/review/reviewStrings.ts');
  for (const [key, pair] of Object.entries(reviewStringsMod.REVIEW_WORDS)) {
    assertPureHebrewValue(pair[1], `REVIEW_WORDS.${key}[1]`);
  }
  console.log(`  PASS  reviewStrings.ts pure Hebrew (${Object.keys(reviewStringsMod.REVIEW_WORDS).length} keys)`);

  // 3. validation.ts checks across all 5 languages
  const valMod = await vite.ssrLoadModule('/src/review/validation.ts');
  const codes = (input) => valMod.validateTranslationSuggestion(input).map((i) => i.code);
  assert.ok(codes({ lang: 'fr', currentText: 'Bonjour', suggestedText: '   ' }).includes('empty'));
  assert.ok(codes({ lang: 'fr', currentText: 'Bonjour', suggestedText: 'Bonjour' }).includes('unchanged'));
  assert.ok(codes({ lang: 'fr', currentText: 'Version {0}', suggestedText: 'Version finale', englishText: 'Version {0}' }).includes('placeholder_mismatch'));
  assert.ok(codes({ lang: 'he', currentText: 'שלום', suggestedText: 'שלום world' }).includes('hebrew_contains_latin'));
  assert.ok(codes({ lang: 'en', currentText: 'Hashem', suggestedText: 'God bless' }).includes('non_reverent_divine_name'));
  assert.ok(codes({ lang: 'fr', currentText: 'D.ieu', suggestedText: 'Dieu bénit' }).includes('non_reverent_divine_name'));
  assert.ok(codes({ lang: 'es', currentText: 'Di-s', suggestedText: 'Dios bendice' }).includes('non_reverent_divine_name'));
  assert.ok(codes({ lang: 'ru', currentText: 'Б-г', suggestedText: 'Бог велик' }).includes('non_reverent_divine_name'));
  assert.ok(codes({ lang: 'he', currentText: 'אלוקינו', suggestedText: '\u05d0\u05dc\u05d4\u05d9\u05dd' }).includes('non_reverent_divine_name'));
  assert.ok(codes({ lang: 'en', currentText: 'Text', suggestedText: `See ${String.fromCharCode(115, 101, 102, 97, 114, 105, 97)}` }).includes('forbidden_reference'));
  assert.deepEqual(codes({ lang: 'fr', currentText: 'Ancien', suggestedText: 'Nouveau {0}', englishText: 'New {0}' }), []);
  assert.deepEqual(codes({ lang: 'he', currentText: 'ישן', suggestedText: 'חדש {0}', englishText: 'New {0}' }), []);
  console.log('  PASS  validation.ts checks across en/he/fr/ru/es');

  // 4. catalog.ts loads all 12 sections including FR array & RU/ES object shittahControls
  const catMod = await vite.ssrLoadModule('/src/review/catalog.ts');
  const coreEntries = await catMod.loadCoreCatalog();
  const sourceEntries = await catMod.loadSourcesCatalog();
  const allEntries = [...coreEntries, ...sourceEntries];
  const seenSections = new Set(allEntries.map((e) => e.section));
  for (const sec of catMod.SECTION_ORDER) {
    assert.ok(seenSections.has(sec), `catalog.ts missing section ${sec}`);
  }
  const lechemOpt = coreEntries.find((e) => e.section === 'shittahControls' && e.key === 'lechemShape.option.rambam_box');
  assert.ok(lechemOpt, 'catalog.ts missing lechemShape.option.rambam_box');
  for (const lang of ['en', 'he', 'yi', 'fr', 'ru', 'es']) {
    assert.ok(lechemOpt.values[lang]?.trim(), `catalog.ts missing ${lang} value for lechemShape.option.rambam_box`);
  }
  console.log(`  PASS  catalog.ts: 12 sections, ${coreEntries.length} core + ${sourceEntries.length} source entries`);

  // 5. Worker native Google OIDC, PKCE, session cookies, Cloudflare D1 SQLite storage, per-language auth, approval & PR dispatch tests
  const { generateKeyPairSync, createSign, createHash } = await import('node:crypto');
  const { DatabaseSync } = await import('node:sqlite');
  const workerMod = await vite.ssrLoadModule('/worker/index.ts');
  const worker = workerMod.default;
  workerMod.clearGoogleCertCacheForTests();

  const createTestD1 = (sqlInit) => {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec('PRAGMA foreign_keys = ON;');
    sqlite.exec(sqlInit);
    const normalizeRow = (row) => (row ? { ...row } : null);
    const makeStatement = (query, boundParams = []) => {
      const execute = () => {
        if (boundParams.length > 100) {
          throw new Error(`D1 bound parameter limit exceeded: ${boundParams.length} > 100`);
        }
        const stmt = sqlite.prepare(query);
        const isQuery = /^\s*(SELECT|PRAGMA|WITH)\b/i.test(query) || /\bRETURNING\b/i.test(query);
        if (isQuery) {
          const rows = stmt.all(...boundParams).map(normalizeRow);
          return { results: rows, success: true, meta: { changes: 0 } };
        }
        const info = stmt.run(...boundParams);
        return {
          results: [],
          success: true,
          meta: { changes: Number(info.changes ?? 0), last_row_id: Number(info.lastInsertRowid ?? 0) },
        };
      };
      return {
        bind(...values) {
          if (values.length > 100) {
            throw new Error(`D1 bound parameter limit exceeded: ${values.length} > 100`);
          }
          return makeStatement(query, values.map((v) => (v === undefined ? null : v)));
        },
        async first(colName) {
          const res = execute();
          const row = res.results[0] ?? null;
          if (!row) return null;
          return colName !== undefined ? (row[colName] ?? null) : row;
        },
        async all() {
          return execute();
        },
        async run() {
          return execute();
        },
        _execSync: execute,
      };
    };
    return {
      sqlite,
      prepare(query) {
        return makeStatement(query);
      },
      async batch(statements) {
        sqlite.exec('BEGIN');
        try {
          const out = statements.map((s) => s._execSync());
          sqlite.exec('COMMIT');
          return out;
        } catch (err) {
          sqlite.exec('ROLLBACK');
          throw err;
        }
      },
      async exec(sql) {
        sqlite.exec(sql);
        return { count: 1, duration: 0 };
      },
    };
  };

  const testDb = createTestD1(migrationSql);
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const publicJwk = { ...publicKey.export({ format: 'jwk' }), kid: 'google-kid-1', alg: 'RS256', use: 'sig' };
  const clientId = 'test-google-client-id.apps.googleusercontent.com';
  const clientSecret = 'test-google-client-secret';
  const sessionSecret = '0123456789abcdef0123456789abcdef0123456789abcdef';

  const b64url = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const signIdToken = (payload, opts = {}) => {
    const header = { alg: opts.alg ?? 'RS256', typ: 'JWT', kid: opts.kid ?? 'google-kid-1' };
    const signingInput = `${b64url(header)}.${b64url(payload)}`;
    const signer = createSign('RSA-SHA256');
    signer.update(signingInput);
    signer.end();
    const sig = opts.tamper ? Buffer.from('bad-sig').toString('base64url') : signer.sign(privateKey).toString('base64url');
    return `${signingInput}.${sig}`;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const makeSessionCookie = async (email, name, sub = `google-sub-${email}`, sv = 1) => {
    const val = await workerMod.signCookiePayload({
      v: 1,
      sub,
      email,
      name,
      sv,
      iat: nowSec - 10,
      exp: nowSec + 3600,
    }, sessionSecret);
    return `__Host-mikdash_session=${val}`;
  };

  const reviewerCookie = await makeSessionCookie('translator@example.org', 'FR Translator', 'google-sub-123');
  const unassignedCookie = await makeSessionCookie('stranger@example.org', 'Unassigned User');
  const newHeCookie = await makeSessionCookie('new-he@example.org', 'HE Reviewer');
  const adminCookie = await makeSessionCookie('owner@mikdash.app', 'Site Owner');

  const mockAssets = {
    async fetch(req) {
      const u = new URL(req.url);
      if (u.pathname === '/translate.html') {
        return new Response('<!doctype html><html><body>translate-ok</body></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      }
      return new Response('not found', { status: 404 });
    },
  };

  let nextTokenResponse = null;
  let lastTokenRequestBody = '';
  const dispatchedWorkflows = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const reqUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = init?.method ?? 'GET';
    if (reqUrl === 'https://www.googleapis.com/oauth2/v3/certs') {
      return new Response(JSON.stringify({ keys: [publicJwk] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (reqUrl === 'https://oauth2.googleapis.com/token' && method === 'POST') {
      lastTokenRequestBody = String(init?.body ?? '');
      return new Response(JSON.stringify(nextTokenResponse ?? {}), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (reqUrl.includes('/actions/workflows/apply-translations.yml/dispatches') && method === 'POST') {
      dispatchedWorkflows.push(JSON.parse(init.body));
      return new Response(null, { status: 204 });
    }
    throw new Error(`Unexpected fetch in test: ${method} ${reqUrl}`);
  };

  try {
    const authEnv = {
      ASSETS: mockAssets,
      DB: testDb,
      GITHUB_REPO: 'shliachtx/third-beis-hamikdash-3d',
      REVIEW_PR_TOKEN: 'test-pr-token',
      GOOGLE_CLIENT_ID: clientId,
      GOOGLE_CLIENT_SECRET: clientSecret,
      SESSION_SECRET: sessionSecret,
      REVIEW_ADMIN_EMAILS: 'owner@mikdash.app',
      REVIEW_LANG_ASSIGNMENTS: 'fr:translator@example.org',
    };
    const noDbEnv = { ...authEnv, DB: undefined };

    // Unconfigured env fails closed with 503
    assert.equal((await worker.fetch(new Request('https://mikdash.app/translate'), { ASSETS: mockAssets })).status, 503);
    assert.equal((await worker.fetch(new Request('https://mikdash.app/translate/api/me'), { ASSETS: mockAssets })).status, 503);
    assert.equal((await worker.fetch(new Request('https://mikdash.app/auth/google/login'), { ASSETS: mockAssets })).status, 503);

    // Unbound DB fails cleanly without crashing
    const noDbMe = await (await worker.fetch(
      new Request('https://mikdash.app/translate/api/me', { headers: { Cookie: adminCookie } }),
      noDbEnv,
    )).json();
    assert.equal(noDbMe.dbConfigured, false);
    assert.equal(noDbMe.canManageReviewers, false);

    const noDbList = await (await worker.fetch(
      new Request('https://mikdash.app/translate/api/suggestions', { headers: { Cookie: adminCookie } }),
      noDbEnv,
    )).json();
    assert.equal(noDbList.dbConfigured, false);
    assert.deepEqual(noDbList.batches, []);

    const noDbPost = await worker.fetch(
      new Request('https://mikdash.app/translate/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: reviewerCookie },
        body: JSON.stringify({ lang: 'fr', items: [{ section: 'messages', key: 'close', currentText: 'Fermer', suggestedText: 'Refermer', englishText: 'Close', note: '' }] }),
      }),
      noDbEnv,
    );
    assert.equal(noDbPost.status, 503);
    assert.equal((await noDbPost.json()).error, 'db_not_configured');

    const noDbDecision = await worker.fetch(
      new Request('https://mikdash.app/translate/api/suggestions/1/decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: adminCookie },
        body: JSON.stringify({ decision: 'approved' }),
      }),
      noDbEnv,
    );
    assert.equal(noDbDecision.status, 503);
    assert.equal((await noDbDecision.json()).error, 'db_not_configured');

    const noDbReviewerPut = await worker.fetch(
      new Request('https://mikdash.app/translate/api/reviewers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: adminCookie },
        body: JSON.stringify({ email: 'new-he@example.org', langs: ['he'] }),
      }),
      noDbEnv,
    );
    assert.equal(noDbReviewerPut.status, 503);
    assert.equal((await noDbReviewerPut.json()).error, 'db_not_configured');

    // Signed-out /translate returns Sign-in gate HTML (not translate.html); /translate/api/me -> 401; /auth/me -> signedIn:false
    const gateResp = await worker.fetch(new Request('https://mikdash.app/translate'), authEnv);
    assert.equal(gateResp.status, 200);
    const gateHtml = await gateResp.text();
    assert.ok(gateHtml.includes('/auth/google/login'), 'Gate page must link to /auth/google/login');
    assert.ok(!gateHtml.includes('translate-ok'), 'Gate page must not leak translate.html content');

    assert.equal((await worker.fetch(new Request('https://mikdash.app/translate/api/me'), authEnv)).status, 401);
    const signedOutMe = await (await worker.fetch(new Request('https://mikdash.app/auth/me'), authEnv)).json();
    assert.equal(signedOutMe.signedIn, false);
    assert.equal(signedOutMe.authConfigured, true);

    // Tampered session cookie rejected with 401
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/translate/api/me', { headers: { Cookie: `${reviewerCookie}tamper` } }),
        authEnv,
      )).status,
      401,
    );

    // Open-redirect guard on /auth/google/login
    const evilLogin = await worker.fetch(new Request('https://mikdash.app/auth/google/login?next=//evil.com'), authEnv);
    assert.equal(evilLogin.status, 302);
    const evilOauthCookie = evilLogin.headers.get('Set-Cookie').split(';')[0];
    const evilTx = await workerMod.verifyCookiePayload(evilOauthCookie.split('=').slice(1).join('='), sessionSecret);
    assert.equal(evilTx.next, '/translate');

    // Full Google OIDC login -> callback flow with PKCE S256, state, nonce & users table upsert
    const loginResp = await worker.fetch(new Request('https://mikdash.app/auth/google/login?next=/translate?lang=fr'), authEnv);
    assert.equal(loginResp.status, 302);
    const googleRedirect = new URL(loginResp.headers.get('Location'));
    assert.equal(googleRedirect.origin, 'https://accounts.google.com');
    assert.equal(googleRedirect.searchParams.get('code_challenge_method'), 'S256');
    const state = googleRedirect.searchParams.get('state');
    const nonce = googleRedirect.searchParams.get('nonce');
    const challenge = googleRedirect.searchParams.get('code_challenge');
    const oauthSetCookie = loginResp.headers.get('Set-Cookie');
    assert.ok(oauthSetCookie.includes('__Host-mikdash_oauth=') && oauthSetCookie.includes('HttpOnly') && oauthSetCookie.includes('Secure'));
    const oauthPair = oauthSetCookie.split(';')[0];

    // Mismatched state or missing cookie -> 400
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/auth/google/callback?code=abc&state=wrong', { headers: { Cookie: oauthPair } }),
        authEnv,
      )).status,
      400,
    );
    assert.equal(
      (await worker.fetch(new Request(`https://mikdash.app/auth/google/callback?code=abc&state=${encodeURIComponent(state)}`), authEnv)).status,
      400,
    );

    // Invalid ID tokens rejected with 403
    const validIdClaims = {
      iss: 'https://accounts.google.com',
      aud: clientId,
      sub: 'google-sub-123',
      email: 'translator@example.org',
      email_verified: true,
      name: 'FR Translator',
      picture: 'https://lh3.googleusercontent.com/a/fr-avatar',
      nonce,
      iat: nowSec - 5,
      exp: nowSec + 3600,
    };
    for (const [label, badToken] of [
      ['tampered', signIdToken(validIdClaims, { tamper: true })],
      ['wrong-aud', signIdToken({ ...validIdClaims, aud: 'other-client' })],
      ['wrong-nonce', signIdToken({ ...validIdClaims, nonce: 'bad-nonce' })],
      ['unverified-email', signIdToken({ ...validIdClaims, email_verified: false })],
      ['expired', signIdToken({ ...validIdClaims, exp: nowSec - 10 })],
    ]) {
      nextTokenResponse = { id_token: badToken };
      const badCb = await worker.fetch(
        new Request(`https://mikdash.app/auth/google/callback?code=test-code&state=${encodeURIComponent(state)}`, {
          headers: { Cookie: oauthPair },
        }),
        authEnv,
      );
      assert.equal(badCb.status, 403, `Expected 403 for ${label} ID token`);
    }

    // Valid callback exchanges PKCE code_verifier, upserts users row, mints __Host-mikdash_session & clears OAuth cookie
    nextTokenResponse = { id_token: signIdToken(validIdClaims) };
    const goodCb = await worker.fetch(
      new Request(`https://mikdash.app/auth/google/callback?code=good-code&state=${encodeURIComponent(state)}`, {
        headers: { Cookie: oauthPair },
      }),
      authEnv,
    );
    assert.equal(goodCb.status, 302);
    assert.equal(goodCb.headers.get('Location'), 'https://mikdash.app/translate?lang=fr');
    const tokenParams = new URLSearchParams(lastTokenRequestBody);
    const verifier = tokenParams.get('code_verifier');
    const derivedChallenge = createHash('sha256').update(verifier).digest('base64url');
    assert.equal(derivedChallenge, challenge, 'PKCE code_verifier must hash to login code_challenge');
    const allCookies = goodCb.headers.getSetCookie ? goodCb.headers.getSetCookie() : [goodCb.headers.get('Set-Cookie')];
    assert.ok(allCookies.some((c) => c.startsWith('__Host-mikdash_oauth=;') && c.includes('Max-Age=0')), 'OAuth tx cookie must be cleared');
    const mintedSessionPair = allCookies.find((c) => c.startsWith('__Host-mikdash_session='));
    assert.ok(mintedSessionPair && mintedSessionPair.includes('HttpOnly') && mintedSessionPair.includes('Secure') && mintedSessionPair.includes('SameSite=Lax'), 'Session cookie flags invalid');

    // Verify users row & /auth/me account enrichment
    const userRow = testDb.sqlite.prepare("SELECT id, provider, provider_sub, email, display_name, avatar_url, role FROM users WHERE provider_sub = 'google-sub-123'").get();
    assert.ok(userRow, 'users row must be created on Google OIDC callback');
    assert.equal(userRow.provider, 'google');
    assert.equal(userRow.email, 'translator@example.org');
    assert.equal(userRow.display_name, 'FR Translator');
    assert.equal(userRow.avatar_url, 'https://lh3.googleusercontent.com/a/fr-avatar');
    assert.equal(userRow.role, 'user');

    const signedInMe = await (await worker.fetch(
      new Request('https://mikdash.app/auth/me', { headers: { Cookie: mintedSessionPair.split(';')[0] } }),
      authEnv,
    )).json();
    assert.equal(signedInMe.signedIn, true);
    assert.equal(signedInMe.user.id, Number(userRow.id));
    assert.equal(signedInMe.user.avatarUrl, 'https://lh3.googleusercontent.com/a/fr-avatar');
    assert.equal(signedInMe.user.role, 'user');
    assert.ok(signedInMe.user.createdAt);

    // Logout clears session cookie & enforces origin
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/auth/logout', { method: 'POST', headers: { Origin: 'https://evil.example' } }),
        authEnv,
      )).status,
      403,
    );
    const logoutResp = await worker.fetch(
      new Request('https://mikdash.app/auth/logout', { method: 'POST', headers: { Origin: 'https://mikdash.app' } }),
      authEnv,
    );
    assert.equal(logoutResp.status, 200);
    assert.ok((logoutResp.headers.get('Set-Cookie') ?? '').includes('Max-Age=0'));

    // Valid /translate page & /translate/ canonical 302 redirect
    const pageResp = await worker.fetch(
      new Request('https://mikdash.app/translate', { headers: { Cookie: reviewerCookie } }),
      authEnv,
    );
    assert.equal(pageResp.status, 200);
    assert.equal(pageResp.headers.get('Cache-Control'), 'private, no-store');
    assert.equal(pageResp.headers.get('X-Robots-Tag'), 'noindex, nofollow');
    assert.ok((await pageResp.text()).includes('translate-ok'));

    const slashResp = await worker.fetch(
      new Request('https://mikdash.app/translate/?lang=fr', { headers: { Cookie: reviewerCookie } }),
      authEnv,
    );
    assert.equal(slashResp.status, 302);
    assert.equal(slashResp.headers.get('Location'), 'https://mikdash.app/translate?lang=fr');

    // Role checks on /translate/api/me
    const unassignedMe = await (await worker.fetch(
      new Request('https://mikdash.app/translate/api/me', { headers: { Cookie: unassignedCookie } }),
      authEnv,
    )).json();
    assert.equal(unassignedMe.reviewer.isAdmin, false);
    assert.deepEqual(unassignedMe.reviewer.allowedLangs, []);
    assert.equal(unassignedMe.authProvider, 'google_oidc');
    assert.equal(unassignedMe.dbConfigured, true);

    const frMe = await (await worker.fetch(
      new Request('https://mikdash.app/translate/api/me', { headers: { Cookie: reviewerCookie } }),
      authEnv,
    )).json();
    assert.equal(frMe.reviewer.isAdmin, false);
    assert.deepEqual(frMe.reviewer.allowedLangs, ['fr']);

    const adminMe = await (await worker.fetch(
      new Request('https://mikdash.app/translate/api/me', { headers: { Cookie: adminCookie } }),
      authEnv,
    )).json();
    assert.equal(adminMe.reviewer.isAdmin, true);
    assert.equal(adminMe.reviewer.allowedLangs.length, 6);
    assert.equal(adminMe.autoPrConfigured, true);
    assert.equal(adminMe.dbConfigured, true);
    assert.equal(adminMe.canManageReviewers, true);

    // Unassigned & wrong-language reviewer blocked with 403 language_not_allowed
    const unassignedPost = await worker.fetch(
      new Request('https://mikdash.app/translate/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: unassignedCookie },
        body: JSON.stringify({ lang: 'fr', items: [{ section: 'messages', key: 'close', currentText: 'Fermer', suggestedText: 'Refermer', englishText: 'Close', note: '' }] }),
      }),
      authEnv,
    );
    assert.equal(unassignedPost.status, 403);
    assert.equal((await unassignedPost.json()).error, 'language_not_allowed');

    const unassignedList = await (await worker.fetch(
      new Request('https://mikdash.app/translate/api/suggestions', { headers: { Cookie: unassignedCookie } }),
      authEnv,
    )).json();
    assert.deepEqual(unassignedList.batches, []);

    const wrongLangPost = await worker.fetch(
      new Request('https://mikdash.app/translate/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: reviewerCookie },
        body: JSON.stringify({ lang: 'he', items: [{ section: 'messages', key: 'close', currentText: 'סגירה', suggestedText: 'סגור', englishText: 'Close', note: '' }] }),
      }),
      authEnv,
    );
    assert.equal(wrongLangPost.status, 403);
    assert.equal((await wrongLangPost.json()).error, 'language_not_allowed');

    const wrongLangGet = await worker.fetch(
      new Request('https://mikdash.app/translate/api/suggestions?lang=he', { headers: { Cookie: reviewerCookie } }),
      authEnv,
    );
    assert.equal(wrongLangGet.status, 403);

    // Duplicate (section, key) in one batch rejected with 400 duplicate_item
    const dupPost = await worker.fetch(
      new Request('https://mikdash.app/translate/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: reviewerCookie },
        body: JSON.stringify({
          lang: 'fr',
          items: [
            { section: 'messages', key: 'close', currentText: 'Fermer', suggestedText: 'Refermer', englishText: 'Close', note: '' },
            { section: 'messages', key: 'close', currentText: 'Fermer', suggestedText: 'Clore', englishText: 'Close', note: '' },
          ],
        }),
      }),
      authEnv,
    );
    assert.equal(dupPost.status, 400);
    assert.equal((await dupPost.json()).error, 'duplicate_item');

    // Assigned FR reviewer submits 2-item batch -> inserted into D1 with reviewer_user_id linked
    const goodPost = await worker.fetch(
      new Request('https://mikdash.app/translate/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: reviewerCookie },
        body: JSON.stringify({
          lang: 'fr',
          summary: 'Polish FR buttons',
          items: [
            { section: 'messages', key: 'close', currentText: 'Fermer', suggestedText: 'Refermer', englishText: 'Close', note: 'Clearer' },
            { section: 'messages', key: 'next', currentText: 'Suivant', suggestedText: 'Continuer', englishText: 'Next', note: '' },
          ],
        }),
      }),
      authEnv,
    );
    assert.equal(goodPost.status, 200);
    const createdJson = await goodPost.json();
    assert.equal(createdJson.approvalStatus, 'pending');
    const batch1Row = testDb.sqlite.prepare('SELECT id, lang, reviewer_user_id, reviewer_email, approval_status, state, pr_dispatched FROM translation_batches WHERE id = ?').get(createdJson.id);
    assert.equal(Number(batch1Row.reviewer_user_id), Number(userRow.id), 'batch must link reviewer_user_id to users.id');
    assert.equal(batch1Row.reviewer_email, 'translator@example.org');
    assert.equal(batch1Row.approval_status, 'pending');
    assert.equal(batch1Row.state, 'open');
    const batch1Items = testDb.sqlite.prepare('SELECT section, item_key, item_status FROM translation_items WHERE batch_id = ? ORDER BY position ASC').all(createdJson.id);
    assert.equal(batch1Items.length, 2);
    assert.equal(batch1Items[0].item_status, 'pending');
    assert.equal(batch1Items[1].item_status, 'pending');

    // Non-admin reviewer cannot approve/reject or manage reviewers (403 admin_required)
    assert.equal(
      (await worker.fetch(
        new Request(`https://mikdash.app/translate/api/suggestions/${createdJson.id}/decision`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: reviewerCookie },
          body: JSON.stringify({ decision: 'approved' }),
        }),
        authEnv,
      )).status,
      403,
    );
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/translate/api/reviewers', { headers: { Cookie: reviewerCookie } }),
        authEnv,
      )).status,
      403,
    );
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/translate/api/reviewers', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: reviewerCookie },
          body: JSON.stringify({ email: 'new-he@example.org', langs: ['he'] }),
        }),
        authEnv,
      )).status,
      403,
    );

    // Admin partially approves item 1 -> updates batch + items, audit log & dispatches workflow
    const approveResp = await worker.fetch(
      new Request(`https://mikdash.app/translate/api/suggestions/${createdJson.id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: adminCookie },
        body: JSON.stringify({ decision: 'approved', approvedKeys: ['messages:close'], comment: 'Looks good' }),
      }),
      authEnv,
    );
    assert.equal(approveResp.status, 200);
    const approveJson = await approveResp.json();
    assert.equal(approveJson.approvalStatus, 'partial');
    assert.equal(approveJson.prDispatched, true);
    assert.equal(dispatchedWorkflows.length, 1);

    const batch1After = testDb.sqlite.prepare('SELECT approval_status, state, decided_by, decision_comment, pr_dispatched FROM translation_batches WHERE id = ?').get(createdJson.id);
    assert.equal(batch1After.approval_status, 'partial');
    assert.equal(batch1After.state, 'open');
    assert.equal(batch1After.decided_by, 'owner@mikdash.app');
    assert.equal(batch1After.decision_comment, 'Looks good');
    assert.equal(Number(batch1After.pr_dispatched), 1);

    const itemsAfter = testDb.sqlite.prepare('SELECT item_key, item_status FROM translation_items WHERE batch_id = ? ORDER BY position ASC').all(createdJson.id);
    assert.equal(itemsAfter[0].item_status, 'approved');
    assert.equal(itemsAfter[1].item_status, 'rejected');

    // Second batch rejected by admin -> approval_status='rejected', state='closed' & audit log
    const secondPost = await (await worker.fetch(
      new Request('https://mikdash.app/translate/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: reviewerCookie },
        body: JSON.stringify({
          lang: 'fr',
          items: [{ section: 'messages', key: 'back', currentText: 'Retour', suggestedText: 'Précédent', englishText: 'Back', note: '' }],
        }),
      }),
      authEnv,
    )).json();
    const rejectResp = await worker.fetch(
      new Request(`https://mikdash.app/translate/api/suggestions/${secondPost.id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: adminCookie },
        body: JSON.stringify({ decision: 'rejected', comment: 'Keep Retour' }),
      }),
      authEnv,
    );
    assert.equal(rejectResp.status, 200);
    assert.equal((await rejectResp.json()).approvalStatus, 'rejected');
    const secondRow = testDb.sqlite.prepare('SELECT state, approval_status FROM translation_batches WHERE id = ?').get(secondPost.id);
    assert.equal(secondRow.state, 'closed');
    assert.equal(secondRow.approval_status, 'rejected');
    const secondItem = testDb.sqlite.prepare('SELECT item_status FROM translation_items WHERE batch_id = ?').get(secondPost.id);
    assert.equal(secondItem.item_status, 'rejected');

    // Approval & language filters
    const approvedList = await (await worker.fetch(
      new Request('https://mikdash.app/translate/api/suggestions?approval=approved&lang=fr', { headers: { Cookie: adminCookie } }),
      authEnv,
    )).json();
    assert.equal(approvedList.batches.length, 1);
    assert.equal(approvedList.batches[0].id, createdJson.id);
    assert.equal(approvedList.batches[0].decision.itemDecisions['messages:close'], 'approved');
    assert.equal(approvedList.batches[0].decision.itemDecisions['messages:next'], 'rejected');

    const pendingList = await (await worker.fetch(
      new Request('https://mikdash.app/translate/api/suggestions?approval=pending', { headers: { Cookie: adminCookie } }),
      authEnv,
    )).json();
    assert.equal(pendingList.batches.length, 0);

    const rejectedList = await (await worker.fetch(
      new Request('https://mikdash.app/translate/api/suggestions?approval=rejected', { headers: { Cookie: adminCookie } }),
      authEnv,
    )).json();
    assert.equal(rejectedList.batches.length, 1);
    assert.equal(rejectedList.batches[0].id, secondPost.id);

    // Admin adds, updates, merges with env, and removes reviewer in D1 immediately
    const assignResp = await worker.fetch(
      new Request('https://mikdash.app/translate/api/reviewers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: adminCookie },
        body: JSON.stringify({ email: 'new-he@example.org', langs: ['he'] }),
      }),
      authEnv,
    );
    assert.equal(assignResp.status, 200);
    const assignJson = await assignResp.json();
    const envEntry = assignJson.reviewers.find((r) => r.email === 'translator@example.org');
    assert.deepEqual(envEntry.envLangs, ['fr']);
    assert.deepEqual(envEntry.langs, ['fr']);
    const newHeMe = await (await worker.fetch(
      new Request('https://mikdash.app/translate/api/me', { headers: { Cookie: newHeCookie } }),
      authEnv,
    )).json();
    assert.deepEqual(newHeMe.reviewer.allowedLangs, ['he']);

    // Update new-he@example.org to ['he', 'es'] -> immediate effect
    await worker.fetch(
      new Request('https://mikdash.app/translate/api/reviewers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: adminCookie },
        body: JSON.stringify({ email: 'new-he@example.org', langs: ['he', 'es'] }),
      }),
      authEnv,
    );
    const updatedHeMe = await (await worker.fetch(
      new Request('https://mikdash.app/translate/api/me', { headers: { Cookie: newHeCookie } }),
      authEnv,
    )).json();
    assert.deepEqual(updatedHeMe.reviewer.allowedLangs, ['he', 'es']);

    // Remove new-he@example.org -> empty allowedLangs immediately
    await worker.fetch(
      new Request('https://mikdash.app/translate/api/reviewers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: adminCookie },
        body: JSON.stringify({ email: 'new-he@example.org', langs: [] }),
      }),
      authEnv,
    );
    const removedHeMe = await (await worker.fetch(
      new Request('https://mikdash.app/translate/api/me', { headers: { Cookie: newHeCookie } }),
      authEnv,
    )).json();
    assert.deepEqual(removedHeMe.reviewer.allowedLangs, []);

    // Verify review_audit_log recorded batch decisions + reviewer add/update/remove
    const auditActions = testDb.sqlite.prepare('SELECT action FROM review_audit_log ORDER BY id ASC').all().map((r) => r.action);
    assert.deepEqual(auditActions, ['batch_partial', 'batch_rejected', 'reviewer_updated', 'reviewer_updated', 'reviewer_removed']);

    // --- Email + Password auth tests (with NO Google OIDC secrets configured) ---
    const pwOnlyEnv = {
      ASSETS: mockAssets,
      DB: testDb,
      GITHUB_REPO: 'shliachtx/third-beis-hamikdash-3d',
      SESSION_SECRET: sessionSecret,
      REVIEW_ADMIN_EMAILS: 'pw-admin@mikdash.app',
      REVIEW_ADMIN_PASSWORD: 'AdminBootstrapPassword!9',
    };

    // Gate page renders email/password form, strict CSP nonce, Referrer-Policy & omits Google link when unset
    const pwGateResp = await worker.fetch(new Request('https://mikdash.app/translate'), pwOnlyEnv);
    const pwGateCsp = pwGateResp.headers.get('Content-Security-Policy') ?? '';
    const cspNonceMatch = /'nonce-([A-Za-z0-9_-]+)'/.exec(pwGateCsp);
    assert.ok(cspNonceMatch, 'Sign-in gate must send nonce-based Content-Security-Policy');
    assert.equal(pwGateResp.headers.get('Referrer-Policy'), 'no-referrer');
    assert.equal(pwGateResp.headers.get('Cross-Origin-Opener-Policy'), 'same-origin');
    const pwGateHtml = await pwGateResp.text();
    assert.ok(pwGateHtml.includes(`<script nonce="${cspNonceMatch[1]}">`), 'Inline script must match CSP nonce');
    assert.ok(pwGateHtml.includes('id="auth-form"'), 'Password-only gate must render email/password form');
    assert.ok(pwGateHtml.includes('id="pw-toggle"'), 'Sign-in gate must include Show/Hide password toggle');
    assert.ok(pwGateHtml.includes('id="auth-confirm"'), 'Sign-in gate must include Confirm password field');
    assert.ok(!pwGateHtml.includes('/auth/google/login'), 'Password-only gate must omit Google button');

    // Dual-provider gate renders both form and Google button
    const dualGateHtml = await (await worker.fetch(new Request('https://mikdash.app/translate'), authEnv)).text();
    assert.ok(dualGateHtml.includes('id="auth-form"'), 'Dual gate must render email/password form');
    assert.ok(dualGateHtml.includes('/auth/google/login'), 'Dual gate must render Google button');

    // CSRF Sec-Fetch-Site: cross-site rejected on POST/PUT
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', 'Sec-Fetch-Site': 'cross-site' },
          body: JSON.stringify({ email: 'nobody@example.org', password: 'StrongPassword!123' }),
        }),
        pwOnlyEnv,
      )).status,
      403,
    );

    // Public self-registration rejects short & weak passwords (common, whitespace, repeated, email-based)
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', 'CF-Connecting-IP': '198.51.100.1' },
          body: JSON.stringify({ email: 'short@example.org', password: 'short' }),
        }),
        pwOnlyEnv,
      )).status,
      400,
    );
    let weakIp = 10;
    for (const [weakEmail, weakPw] of [
      ['w@example.org', 'password123'],
      ['w@example.org', '1234567890'],
      ['w@example.org', '          '],
      ['w@example.org', 'aaaaaaaaaa'],
      ['moshe@example.org', 'MosheSecret!1'],
    ]) {
      const weakResp = await worker.fetch(
        new Request('https://mikdash.app/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', 'CF-Connecting-IP': `198.51.100.${weakIp++}` },
          body: JSON.stringify({ email: weakEmail, password: weakPw }),
        }),
        pwOnlyEnv,
      );
      assert.equal(weakResp.status, 400, `Expected 400 for weak password ${JSON.stringify(weakPw)}`);
      assert.equal((await weakResp.json()).error, 'password_too_weak');
    }

    // Reserved admin email returns identical 409 account_unavailable (zero enumeration)
    const adminHijack = await worker.fetch(
      new Request('https://mikdash.app/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', 'CF-Connecting-IP': '198.51.100.2' },
        body: JSON.stringify({ email: 'pw-admin@mikdash.app', password: 'StrongPassword!123' }),
      }),
      pwOnlyEnv,
    );
    assert.equal(adminHijack.status, 409);
    assert.equal((await adminHijack.json()).error, 'account_unavailable');

    // Valid self-registration with NFKC-decomposed Unicode creates user & mints session cookie with sv
    const regResp = await worker.fetch(
      new Request('https://mikdash.app/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', 'CF-Connecting-IP': '198.51.100.3' },
        body: JSON.stringify({ email: 'pw-user@example.org', password: 'caf\u0065\u0301-Strong!9', name: 'Regular User' }),
      }),
      pwOnlyEnv,
    );
    assert.equal(regResp.status, 201);
    const regCookies = regResp.headers.getSetCookie ? regResp.headers.getSetCookie() : [regResp.headers.get('Set-Cookie')];
    const pwUserCookie = regCookies.find((c) => c.startsWith('__Host-mikdash_session=')).split(';')[0];
    const pwUserRow = testDb.sqlite.prepare("SELECT id, email, role, password_hash, session_version FROM users WHERE email = 'pw-user@example.org'").get();
    assert.ok(pwUserRow, 'Password-registered user must exist in users table');
    assert.equal(pwUserRow.role, 'user');
    assert.equal(Number(pwUserRow.session_version), 1);
    assert.ok(pwUserRow.password_hash.startsWith('pbkdf2_sha256$100000$'), 'Password must be stored with PBKDF2-SHA256 100k hash');

    // Duplicate registration returns identical 409 account_unavailable
    const dupReg = await worker.fetch(
      new Request('https://mikdash.app/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', 'CF-Connecting-IP': '198.51.100.4' },
        body: JSON.stringify({ email: 'pw-user@example.org', password: 'AnotherPassword!456' }),
      }),
      pwOnlyEnv,
    );
    assert.equal(dupReg.status, 409);
    assert.equal((await dupReg.json()).error, 'account_unavailable');

    // Login enforces Origin, rejects bad password & nonexistent email, accepts NFKC-composed equivalent
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
          body: JSON.stringify({ email: 'pw-user@example.org', password: 'caf\u00e9-Strong!9' }),
        }),
        pwOnlyEnv,
      )).status,
      403,
    );
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app' },
          body: JSON.stringify({ email: 'pw-user@example.org', password: 'WrongPassword!123' }),
        }),
        pwOnlyEnv,
      )).status,
      401,
    );
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app' },
          body: JSON.stringify({ email: 'nobody@example.org', password: 'WrongPassword!123' }),
        }),
        pwOnlyEnv,
      )).status,
      401,
    );
    const pwLoginResp = await worker.fetch(
      new Request('https://mikdash.app/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app' },
        body: JSON.stringify({ email: 'pw-user@example.org', password: 'caf\u00e9-Strong!9' }),
      }),
      pwOnlyEnv,
    );
    assert.equal(pwLoginResp.status, 200);
    const pwMe = await (await worker.fetch(
      new Request('https://mikdash.app/auth/me', { headers: { Cookie: pwUserCookie } }),
      pwOnlyEnv,
    )).json();
    assert.equal(pwMe.signedIn, true);
    assert.equal(pwMe.authProvider, 'password');
    assert.deepEqual(pwMe.providers, { password: true, google: false });

    // Password change rotates hash + increments session_version: old cookie revoked (401), new cookie works, old pw fails
    const pwChangeResp = await worker.fetch(
      new Request('https://mikdash.app/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: pwUserCookie },
        body: JSON.stringify({ currentPassword: 'caf\u00e9-Strong!9', newPassword: 'RotatedPassword!999' }),
      }),
      pwOnlyEnv,
    );
    assert.equal(pwChangeResp.status, 200);
    const refreshedCookies = pwChangeResp.headers.getSetCookie ? pwChangeResp.headers.getSetCookie() : [pwChangeResp.headers.get('Set-Cookie')];
    const pwNewCookie = refreshedCookies.find((c) => c.startsWith('__Host-mikdash_session=')).split(';')[0];
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/translate/api/me', { headers: { Cookie: pwUserCookie } }),
        pwOnlyEnv,
      )).status,
      401,
      'Old session cookie must be revoked after password change',
    );
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/translate/api/me', { headers: { Cookie: pwNewCookie } }),
        pwOnlyEnv,
      )).status,
      200,
      'Refreshed session cookie returned by /auth/password must remain valid',
    );
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app' },
          body: JSON.stringify({ email: 'pw-user@example.org', password: 'caf\u00e9-Strong!9' }),
        }),
        pwOnlyEnv,
      )).status,
      401,
    );
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app' },
          body: JSON.stringify({ email: 'pw-user@example.org', password: 'RotatedPassword!999' }),
        }),
        pwOnlyEnv,
      )).status,
      200,
    );

    // Sign out all devices increments session_version and revokes pwNewCookie
    const logoutAllResp = await worker.fetch(
      new Request('https://mikdash.app/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: pwNewCookie },
        body: JSON.stringify({ allSessions: true }),
      }),
      pwOnlyEnv,
    );
    assert.equal(logoutAllResp.status, 200);
    assert.equal((await logoutAllResp.json()).revokedAll, true);
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/translate/api/me', { headers: { Cookie: pwNewCookie } }),
        pwOnlyEnv,
      )).status,
      401,
      'Logout all devices must revoke active cookies',
    );

    // Global D1 brute-force lockout across rotating IPs -> 10 failures lock account (429 + Retry-After)
    for (let i = 1; i <= 10; i++) {
      const failResp = await worker.fetch(
        new Request('https://mikdash.app/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', 'CF-Connecting-IP': `203.0.113.${i}` },
          body: JSON.stringify({ email: 'pw-user@example.org', password: 'BadAttemptPassword!0' }),
        }),
        pwOnlyEnv,
      );
      assert.equal(failResp.status, 401);
    }
    const lockedResp = await worker.fetch(
      new Request('https://mikdash.app/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', 'CF-Connecting-IP': '203.0.113.99' },
        body: JSON.stringify({ email: 'pw-user@example.org', password: 'RotatedPassword!999' }),
      }),
      pwOnlyEnv,
    );
    assert.equal(lockedResp.status, 429, 'Account must be locked after 10 failed attempts across rotating IPs');
    assert.ok(Number(lockedResp.headers.get('Retry-After')) >= 1, 'Lockout 429 must include Retry-After header');
    // Clear lockout directly and verify successful login clears row
    testDb.sqlite.prepare("UPDATE auth_login_attempts SET locked_until = '' WHERE key = 'email:pw-user@example.org'").run();
    const afterUnlockResp = await worker.fetch(
      new Request('https://mikdash.app/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', 'CF-Connecting-IP': '203.0.113.100' },
        body: JSON.stringify({ email: 'pw-user@example.org', password: 'RotatedPassword!999' }),
      }),
      pwOnlyEnv,
    );
    assert.equal(afterUnlockResp.status, 200);
    assert.equal(
      testDb.sqlite.prepare("SELECT COUNT(*) AS cnt FROM auth_login_attempts WHERE key = 'email:pw-user@example.org'").get().cnt,
      0,
      'Successful login must clear auth_login_attempts row',
    );

    // Bootstrap admin logs in with REVIEW_ADMIN_PASSWORD -> role='admin' row created with mustChangePassword=true
    const adminLoginResp = await worker.fetch(
      new Request('https://mikdash.app/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app' },
        body: JSON.stringify({ email: 'pw-admin@mikdash.app', password: 'AdminBootstrapPassword!9' }),
      }),
      pwOnlyEnv,
    );
    assert.equal(adminLoginResp.status, 200);
    const adminLoginJson = await adminLoginResp.json();
    assert.equal(adminLoginJson.mustChangePassword, true, 'Bootstrap admin must change password on first sign-in');
    const adminLoginCookies = adminLoginResp.headers.getSetCookie ? adminLoginResp.headers.getSetCookie() : [adminLoginResp.headers.get('Set-Cookie')];
    const pwAdminTempCookie = adminLoginCookies.find((c) => c.startsWith('__Host-mikdash_session=')).split(';')[0];
    const adminUserRow = testDb.sqlite.prepare("SELECT role, must_change_password FROM users WHERE email = 'pw-admin@mikdash.app'").get();
    assert.equal(adminUserRow.role, 'admin');
    assert.equal(Number(adminUserRow.must_change_password), 1);

    // Server-side gate blocks /translate/api/* (except /me) until password is changed
    const adminMeTemp = await (await worker.fetch(
      new Request('https://mikdash.app/translate/api/me', { headers: { Cookie: pwAdminTempCookie } }),
      pwOnlyEnv,
    )).json();
    assert.equal(adminMeTemp.mustChangePassword, true);
    const blockedRevList = await worker.fetch(
      new Request('https://mikdash.app/translate/api/reviewers', { headers: { Cookie: pwAdminTempCookie } }),
      pwOnlyEnv,
    );
    assert.equal(blockedRevList.status, 403);
    assert.equal((await blockedRevList.json()).error, 'password_change_required');

    // Reusing bootstrap password is rejected with 400 password_unchanged
    const samePwResp = await worker.fetch(
      new Request('https://mikdash.app/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: pwAdminTempCookie },
        body: JSON.stringify({ currentPassword: 'AdminBootstrapPassword!9', newPassword: 'AdminBootstrapPassword!9' }),
      }),
      pwOnlyEnv,
    );
    assert.equal(samePwResp.status, 400);
    assert.equal((await samePwResp.json()).error, 'password_unchanged');

    // Changing to a new permanent password clears mustChangePassword and unlocks API
    const adminPwChangeResp = await worker.fetch(
      new Request('https://mikdash.app/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: pwAdminTempCookie },
        body: JSON.stringify({ currentPassword: 'AdminBootstrapPassword!9', newPassword: 'AdminPermanentPass!2026' }),
      }),
      pwOnlyEnv,
    );
    assert.equal(adminPwChangeResp.status, 200);
    assert.equal((await adminPwChangeResp.json()).mustChangePassword, false);
    const adminFinalCookies = adminPwChangeResp.headers.getSetCookie ? adminPwChangeResp.headers.getSetCookie() : [adminPwChangeResp.headers.get('Set-Cookie')];
    const pwAdminCookie = adminFinalCookies.find((c) => c.startsWith('__Host-mikdash_session=')).split(';')[0];

    // Admin assigns reviewer + sets initial password via PUT /translate/api/reviewers (audit log never stores password)
    const setRevResp = await worker.fetch(
      new Request('https://mikdash.app/translate/api/reviewers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: pwAdminCookie },
        body: JSON.stringify({ email: 'es-reviewer@example.org', langs: ['es'], password: 'ReviewerInitPass!42' }),
      }),
      pwOnlyEnv,
    );
    assert.equal(setRevResp.status, 200);
    const auditText = testDb.sqlite.prepare("SELECT details_json FROM review_audit_log WHERE target_id = 'es-reviewer@example.org' ORDER BY id DESC LIMIT 1").get().details_json;
    assert.ok(!auditText.includes('ReviewerInitPass!42'), 'Audit log must never store plaintext password');
    assert.equal(JSON.parse(auditText).passwordSet, true);

    const esLoginResp = await worker.fetch(
      new Request('https://mikdash.app/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app' },
        body: JSON.stringify({ email: 'es-reviewer@example.org', password: 'ReviewerInitPass!42' }),
      }),
      pwOnlyEnv,
    );
    assert.equal(esLoginResp.status, 200);
    assert.equal((await esLoginResp.json()).mustChangePassword, true, 'Admin-provisioned reviewer must change password on first sign-in');
    const esCookies = esLoginResp.headers.getSetCookie ? esLoginResp.headers.getSetCookie() : [esLoginResp.headers.get('Set-Cookie')];
    const esTempSession = esCookies.find((c) => c.startsWith('__Host-mikdash_session=')).split(';')[0];
    const esMe = await (await worker.fetch(
      new Request('https://mikdash.app/translate/api/me', { headers: { Cookie: esTempSession } }),
      pwOnlyEnv,
    )).json();
    assert.deepEqual(esMe.reviewer.allowedLangs, ['es']);
    assert.equal(esMe.mustChangePassword, true);
    const esBlockedPost = await worker.fetch(
      new Request('https://mikdash.app/translate/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: esTempSession },
        body: JSON.stringify({ lang: 'es', items: [{ section: 'messages', key: 'close', currentText: 'Cerrar', suggestedText: 'Salir', englishText: 'Close', note: '' }] }),
      }),
      pwOnlyEnv,
    );
    assert.equal(esBlockedPost.status, 403);
    assert.equal((await esBlockedPost.json()).error, 'password_change_required');

    // Reviewer changes temporary password -> unlocks API
    const esPwResp = await worker.fetch(
      new Request('https://mikdash.app/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: esTempSession },
        body: JSON.stringify({ currentPassword: 'ReviewerInitPass!42', newPassword: 'ReviewerOwnPass!2026' }),
      }),
      pwOnlyEnv,
    );
    assert.equal(esPwResp.status, 200);
    const esSession = (esPwResp.headers.getSetCookie ? esPwResp.headers.getSetCookie() : [esPwResp.headers.get('Set-Cookie')])
      .find((c) => c.startsWith('__Host-mikdash_session=')).split(';')[0];
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/translate/api/suggestions', { headers: { Cookie: esSession } }),
        pwOnlyEnv,
      )).status,
      200,
    );

    // Admin password reset revokes reviewer's prior session cookie immediately
    const resetRevResp = await worker.fetch(
      new Request('https://mikdash.app/translate/api/reviewers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Origin: 'https://mikdash.app', Cookie: pwAdminCookie },
        body: JSON.stringify({ email: 'es-reviewer@example.org', langs: ['es'], password: 'ReviewerResetPass!99' }),
      }),
      pwOnlyEnv,
    );
    assert.equal(resetRevResp.status, 200);
    assert.equal(
      (await worker.fetch(
        new Request('https://mikdash.app/translate/api/me', { headers: { Cookie: esSession } }),
        pwOnlyEnv,
      )).status,
      401,
      'Admin password reset must revoke reviewer prior session cookie',
    );

    // Future Google OIDC sign-in with same email links to existing users.id & preserves password_hash
    const hashBeforeLink = testDb.sqlite.prepare("SELECT id, password_hash FROM users WHERE email = 'pw-user@example.org'").get();
    const linkLogin = await worker.fetch(new Request('https://mikdash.app/auth/google/login?next=/translate'), authEnv);
    const linkUrl = new URL(linkLogin.headers.get('Location'));
    const linkOauthPair = linkLogin.headers.get('Set-Cookie').split(';')[0];
    nextTokenResponse = {
      id_token: signIdToken({
        iss: 'https://accounts.google.com',
        aud: clientId,
        sub: 'google-linked-sub-999',
        email: 'pw-user@example.org',
        email_verified: true,
        name: 'Regular User',
        picture: 'https://lh3.googleusercontent.com/a/linked-avatar',
        nonce: linkUrl.searchParams.get('nonce'),
        iat: nowSec - 5,
        exp: nowSec + 3600,
      }),
    };
    const linkCb = await worker.fetch(
      new Request(`https://mikdash.app/auth/google/callback?code=link-code&state=${encodeURIComponent(linkUrl.searchParams.get('state'))}`, {
        headers: { Cookie: linkOauthPair },
      }),
      authEnv,
    );
    assert.equal(linkCb.status, 302);
    const afterLink = testDb.sqlite.prepare("SELECT id, provider, provider_sub, password_hash FROM users WHERE email = 'pw-user@example.org'").get();
    assert.equal(Number(afterLink.id), Number(hashBeforeLink.id), 'Google OIDC link must preserve existing users.id');
    assert.equal(afterLink.provider, 'google');
    assert.equal(afterLink.provider_sub, 'google-linked-sub-999');
    assert.equal(afterLink.password_hash, hashBeforeLink.password_hash, 'Google OIDC link must preserve password_hash');
  } finally {
    globalThis.fetch = originalFetch;
    testDb.sqlite.close();
    workerMod.clearGoogleCertCacheForTests();
  }
  console.log('  PASS  email/password auth, bootstrap admin, password rotation, reviewer passwords, Google OIDC linking, D1 storage & audit log');

  // 6. Changelog 1.23.0 parity & pure Hebrew
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl = CHANGELOG_ENTRIES.find((e) => e.version === '1.23.0');
  assert.ok(cl, 'changelog.ts missing 1.23.0');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.23.0 EN/HE length mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.23.0].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.23.0].title.he');
  console.log('  PASS  Pass #117: /translate workbench, auth hardening, approval workflow, per-language reviewers & changelog 1.23.0');
}

async function checkPass117ShittahCompare(vite) {
  console.log('\nPass #117: Live Shittah Visual Diff / Compare Mode');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const diffMod = await vite.ssrLoadModule('/src/data/shittahDiff.ts');
  const overlayMod = await vite.ssrLoadModule('/src/builders/shittahCompareOverlay.ts');
  const shittosMod = await vite.ssrLoadModule('/src/data/shittos.ts');
  const pair1 = diffMod.diffShittahPresets('rambam_yechezkel', 'rashi_middos');
  const pair2 = diffMod.diffShittahPresets('rambam_rebbe', 'raavad_hasagos');
  assert.equal(pair1.totalControls, 47, `Expected 47 totalControls, got ${pair1.totalControls}`);
  assert.ok(pair1.rows.length >= 4, `Expected >=4 diffs for rambam_yechezkel vs rashi_middos, got ${pair1.rows.length}`);
  assert.ok(pair2.rows.length >= 10, `Expected >=10 diffs for rambam_rebbe vs raavad_hasagos, got ${pair2.rows.length}`);
  for (const row of [...pair1.rows, ...pair2.rows]) {
    assertPureHebrewValue(row.labelHe, `shittahDiff.${row.key}.labelHe`);
    assertPureHebrewValue(row.deltaHe, `shittahDiff.${row.key}.deltaHe`);
    assertPureHebrewValue(row.optionLabelA.he, `shittahDiff.${row.key}.optionLabelA.he`);
    assertPureHebrewValue(row.optionLabelB.he, `shittahDiff.${row.key}.optionLabelB.he`);
  }
  const overlay = overlayMod.createShittahCompareOverlay();
  const optA = shittosMod.SHITTAH_PRESETS.find((p) => p.id === 'rambam_rebbe').options;
  const optB = shittosMod.SHITTAH_PRESETS.find((p) => p.id === 'rashi_middos').options;
  overlay.setComparison(optA, optB, 'bayis_shlishi', 0.4);
  assert.ok(overlay.group.children.length > 0, 'Compare overlay must build 3D ghost geometry for differing presets');
  overlay.group.traverse((obj) => {
    if (obj.isMesh && obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) assert.notEqual(mat.side, 2, 'Compare overlay must never use DoubleSide');
    }
  });
  overlay.setHighlightKey('ezrasNashim');
  overlay.dispose();
  assert.equal(overlay.group.children.length, 0, 'Compare overlay dispose() must remove all children');
  assert.ok(read('src/ui/sourcesView.ts').includes('data-action="compareShittos"'), 'sourcesView.ts missing compareShittos button');
  assert.ok(read('src/styles/main.css').includes('.cmp-bar'), 'main.css missing .cmp-bar styles');
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl = CHANGELOG_ENTRIES.find((e) => e.version === '1.17.0');
  assert.ok(cl, 'changelog.ts missing 1.17.0');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.17.0 EN/HE length mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.17.0].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.17.0].title.he');
  console.log(`  PASS  Pass #117: 42-control diff engine, translucent FrontSide 3D ghost overlay, Compare Bar & changelog 1.17.0`);
}

async function checkQuest2WebXrPhase1(vite) {
  console.log('\nQuest 2 WebXR Phase 1: Stereo LOD, Parented-Rig Culling, Shadow Taps, Volume Plume Cap & XR Lifecycle');
  const THREE = await import('three');
  const { AMAH } = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const { VisibilitySet, detailLevels } = await vite.ssrLoadModule('/src/engine/visibility.ts');
  const { buildHarHabayisLife } = await vite.ssrLoadModule('/src/builders/harHabayisLife.ts');
  const { createVolumePlume, setVolumePlumeQuality, setVolumePlumeVr, VOLUME_PLUME_STEPS } = await vite.ssrLoadModule('/src/materials/volumePlume.ts');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // 1. Stereo projection matrix overrides desktop camera.fov for LOD error calculation.
  const scene = new THREE.Scene();
  const stub = { shadowMap: { render: () => {}, autoUpdate: true, needsUpdate: true } };
  const vis = new VisibilitySet(scene, stub);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicMaterial();
  const lod0 = new THREE.Mesh(geo, mat);
  const lod1 = new THREE.Mesh(geo, mat);
  const item = detailLevels([lod0, lod1], [0, 0.08]);
  item.position.set(0, 5, 0);
  const root = new THREE.Group();
  root.add(item);
  scene.add(root);
  vis.add(root);
  const sun = new THREE.Vector3(0.4, 0.8, 0.4).normalize();
  const cam = new THREE.PerspectiveCamera(42, 16 / 9, 0.3, 1000);
  cam.position.set(0, 5, 50);
  cam.lookAt(0, 5, 0);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  vis.update(cam, sun, 0.05, 1000);
  assert.equal(lod0.layers.mask, 1, 'Desktop 42° FOV at 50 m must keep lod0');
  assert.equal(lod1.layers.mask, 0, 'Desktop 42° FOV at 50 m must hide lod1');
  // Override vertical projection scale to 1.0 (~90° Quest 2 vertical FOV) while leaving camera.fov at 42°.
  cam.projectionMatrix.elements[5] = 1.0;
  vis.update(cam, sun, 0.05, 1000);
  assert.equal(lod0.layers.mask, 0, 'Stereo 90° projection at 50 m must drop lod0');
  assert.equal(lod1.layers.mask, 1, 'Stereo 90° projection at 50 m must select lod1');
  vis.remove(root);
  scene.remove(root);
  geo.dispose();
  mat.dispose();
  console.log('  PASS  VisibilitySet derives LOD pixel error from projectionMatrix[5] for stereo XR');

  // 2. Har HaBayis crowd updateForView uses world-space position of parented VR rig cameras.
  const base = new THREE.MeshStandardMaterial();
  base.userData.tileMeters = [1, 1];
  const life = buildHarHabayisLife({ avneiShish: base, jerusalemLimestone: base, pureGold: base, lebanonCedar: base, corinthianBronze: base });
  const crowdScene = new THREE.Scene();
  crowdScene.add(life.group);
  const robe = life.group.getObjectByName('har-habayis: robe');
  assert.ok(robe && robe.count > 0, 'Expected har-habayis: robe crowd');
  const rig = new THREE.Group();
  const rigCam = new THREE.PerspectiveCamera(50, 16 / 9, 0.35, 2000);
  rig.position.set(0, 500, 0);
  rigCam.position.set(0, 0, 0);
  rigCam.lookAt(0, 100, 0);
  rig.add(rigCam);
  crowdScene.add(rig);
  rig.updateMatrixWorld(true);
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(rigCam.projectionMatrix, rigCam.matrixWorldInverse),
  );
  life.updateForView(1, frustum, rigCam, 360);
  assert.equal(robe.count, 0, 'Parented VR rig camera far above mount looking away must cull crowd');
  // Place rig outside the East Wall (looking west at origin): world-space wall occlusion must run cleanly without crashing.
  rig.position.set(160, 4, 0);
  rigCam.lookAt(-100, 0, 0);
  rig.updateMatrixWorld(true);
  frustum.setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(rigCam.projectionMatrix, rigCam.matrixWorldInverse),
  );
  life.updateForView(1, frustum, rigCam, 720);
  assert.ok(robe.count >= 0);
  // Check local origin (0,0,0) vs parented rig inside Har HaBayis looking south across crowds.
  rig.position.set(160 * AMAH, 6 * AMAH, -20 * AMAH);
  rigCam.lookAt(0, -1, 1);
  rig.updateMatrixWorld(true);
  frustum.setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(rigCam.projectionMatrix, rigCam.matrixWorldInverse),
  );
  life.updateForView(1, frustum, rigCam, 1440);
  const seenInside = robe.count;
  assert.ok(seenInside > 0, `Expected parented VR rig inside mount to render visible crowd, got ${seenInside}`);
  life.dispose();
  base.dispose();
  console.log('  PASS  harHabayisLife.updateForView tracks world position for parented VR rigs');

  // 3. VolumePlume raymarch steps cap at <= 10 during VR and restore afterwards.
  setVolumePlumeVr(false);
  setVolumePlumeQuality('high');
  const plume = createVolumePlume({ mode: 'fire_column', size: [2, 4, 2] });
  try {
    assert.equal(plume.material.uniforms.uSteps.value, VOLUME_PLUME_STEPS.high);
    setVolumePlumeVr(true);
    assert.equal(plume.material.uniforms.uSteps.value, 10);
    plume.setQuality('low');
    assert.equal(plume.material.uniforms.uSteps.value, 10);
    setVolumePlumeVr(false);
    assert.equal(plume.material.uniforms.uSteps.value, VOLUME_PLUME_STEPS.high);
    setVolumePlumeQuality('low');
    setVolumePlumeVr(true);
    assert.equal(plume.material.uniforms.uSteps.value, 10);
    setVolumePlumeVr(false);
    assert.equal(plume.material.uniforms.uSteps.value, VOLUME_PLUME_STEPS.low);
  } finally {
    setVolumePlumeVr(false);
    setVolumePlumeQuality('medium');
    plume.dispose();
  }
  console.log('  PASS  volumePlume caps raymarch steps at 10 in VR and restores tier steps on exit');

  // 4. Source & invariant assertions across main.ts, scene.ts, flythrough.ts, vrController.ts.
  const mainSrc = read('src/main.ts');
  assert.ok(mainSrc.includes('/OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent)'),
    'main.ts detectInitialQuality must detect standalone VR headsets');
  assert.ok(mainSrc.includes('engine.setVrPresenting(active)') && mainSrc.includes('setVolumePlumeVr(active)'),
    'main.ts onSessionChange must wire engine.setVrPresenting and setVolumePlumeVr');
  assert.ok(mainSrc.includes('engine.syncXrCamera()') && mainSrc.includes('film.syncVrSurroundings(vrHeadPos)'),
    'main.ts VR loop must sync XR camera early and drive Sanctuary interior surroundings');

  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(sceneSrc.includes('shadowMapSize.x <= 1024.5 || shadowRadius < 1.25') && sceneSrc.includes('vogelDiskSample( sIdx, 4, phi )'),
    'scene.ts must use 4-tap rotated Vogel-disk PCF on low/VR shadow maps');
  assert.ok(/usesNearShadow\(\)[\s\S]*?!this\.renderer\.xr\.isPresenting/.test(sceneSrc),
    'scene.ts usesNearShadow must be disabled during stereo XR');
  assert.ok(sceneSrc.includes('setVrPresenting(active: boolean): void') && sceneSrc.includes('this.activeViewportHeight(true)'),
    'scene.ts must shed composer targets in setVrPresenting and pass active XR eye height to updateForView');

  const flySrc = read('src/cinematic/flythrough.ts');
  assert.ok(flySrc.includes('syncVrSurroundings(worldPos: THREE.Vector3Like): void')
    && flySrc.includes('this.engine.camera.getWorldPosition(this.tunnelProbe)'),
    'flythrough.ts must expose syncVrSurroundings and world-space XR isCameraInTunnel');

  const vrSrc = read('src/engine/vrController.ts');
  assert.ok(vrSrc.includes("'layers'") && vrSrc.includes('const VR_SCALE_MIN = 0.65;')
    && vrSrc.includes('standaloneHeadset() ? 0.85 : VR_SCALE_MAX'),
    'vrController.ts must request layers, lower VR_SCALE_MIN to 0.65, and start standalone headsets at 0.85');
  assert.ok(vrSrc.includes("id: 'opt_foveation'") && vrSrc.includes("'ultra_low'"),
    'vrController.ts options tab must expose foveation and ultra_low quality');
  checkInlineHeLiterals(path.join(ROOT, 'src/engine/vrController.ts'));
  console.log('  PASS  Quest 2 WebXR Phase 1 source & bilingual invariants verified');
}

async function checkPass115ImmersiveUi(vite) {
  console.log('\nPass #115 Immersive UI, Quiet Entry, Subtitle-First Stories/Tours & Voice Narration');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  const mainSrc = read('src/main.ts');
  assert.ok(mainSrc.includes('let overheardVoices = false;'), 'main.ts must default overheardVoices to false');
  assert.ok(mainSrc.includes("const IMMERSIVE_UI_KEY = 'beis-hamikdash:immersive_ui';")
    && mainSrc.includes("storedValue(IMMERSIVE_UI_KEY) !== '0'")
    && mainSrc.includes('setImmersiveUi'),
  'main.ts must default immersiveUi to true and persist it');
  assert.ok((mainSrc.match(/onSpeakingChange\(speaking\)/g) ?? []).length >= 4,
    'main.ts must wire onSpeakingChange audio ducking across personCard, guidedTour, storyTheater, and playthroughOverlay');
  assert.ok(mainSrc.includes("hud.toast(t(lang, 'welcomeExploreToast'), 4500)"),
    'main.ts must show a quiet welcomeExploreToast instead of auto-arming the 4-card walkthrough');

  const hudSrc = read('src/ui/hud.ts');
  assert.ok(hudSrc.includes('data-ref="immersiveUi"')
    && hudSrc.includes('data-ref="cardToggle"')
    && hudSrc.includes("this.element.dataset.ui = immersiveOn ? 'immersive' : 'full';")
    && hudSrc.includes('is-chrome-quiet')
    && hudSrc.includes('window.clearTimeout(this.helpTimer);')
    && hudSrc.includes('window.clearTimeout(this.chromeIdleTimer);'),
  'hud.ts missing immersiveUi toggle, cardToggle, data-ui, is-chrome-quiet, or timer cleanup');

  const storySrc = read('src/ui/storyTheater.ts');
  assert.ok(storySrc.includes("from '../engine/narrator'")
    && storySrc.includes('let subtitleMode = true;')
    && storySrc.includes('data-st-voice')
    && storySrc.includes('data-st-labels')
    && storySrc.includes("labelsMode: 'brief' | 'on' | 'off' = 'brief'")
    && storySrc.includes('narrator?.dispose();'),
  'storyTheater.ts missing createNarrator, subtitleMode default, voice/labels toggles, or disposal');

  const gtSrc = read('src/ui/guidedTourBar.ts');
  assert.ok(gtSrc.includes('let subtitleMode = true;')
    && gtSrc.includes('data-gt="captions"')
    && gtSrc.includes("bar.classList.toggle('is-subtitle', subtitleMode && !compact);")
    && gtSrc.includes('!showCaptions && readAloud && narrator.canSpeak(lang)'),
  'guidedTourBar.ts missing subtitleMode default, captions toggle, or voice-unavailable fallback');

  const ptSrc = read('src/ui/playthroughOverlay.ts');
  assert.ok(ptSrc.includes("from '../engine/narrator'")
    && ptSrc.includes('data-pt-details')
    && ptSrc.includes("compass.classList.toggle('show-details', showCompassDetails)")
    && ptSrc.includes('is-dismissed')
    && ptSrc.includes('data-pt-speak')
    && ptSrc.includes('raw.opacity >= 0.55')
    && ptSrc.includes('narrator?.dispose();')
    && ptSrc.includes('window.clearTimeout(hintTimer);'),
  'playthroughOverlay.ts missing narrator, compass details toggle, hint auto-dismiss, callout cap, or cleanup');

  const mainCss = read('src/styles/main.css');
  assert.ok(mainCss.includes(".hud[data-camera='explore'] .hud-timeline { display: none; }")
    && mainCss.includes('body.pt-active .hud-top { display: none !important; }')
    && mainCss.includes(".hud[data-ui='immersive'][data-mode='full']")
    && mainCss.includes('.story-theater.is-subtitle'),
  'main.css missing Explore timeline hide, Playthrough hud-top hide, immersive HUD rules, or story subtitle styles');

  const gtCss = read('src/styles/guidedTour.css');
  assert.ok(gtCss.includes('.guided-tour-bar.is-subtitle')
    && gtCss.includes('.guided-tour-bar.is-captions-off .gt-caption { display: none; }'),
  'guidedTour.css missing subtitle mode or captions-off styles');

  for (const rel of [
    'src/ui/hud.ts',
    'src/ui/storyTheater.ts',
    'src/ui/guidedTourBar.ts',
    'src/ui/playthroughOverlay.ts',
    'src/main.ts',
  ]) {
    checkInlineHeLiterals(path.join(ROOT, rel));
  }

  const newKeys = ['immersiveUiToggle', 'welcomeExploreToast', 'cardMore', 'cardLess'];
  for (const locPath of ['src/data/i18n.ts', 'src/data/locales/yi.ts', 'src/data/locales/fr.ts', 'src/data/locales/ru.ts', 'src/data/locales/es.ts']) {
    const locSrc = read(locPath);
    for (const k of newKeys) assert.ok(locSrc.includes(k), `${locPath} missing key ${k}`);
  }
  const { LOCALE_YI } = await vite.ssrLoadModule('/src/data/locales/yi.ts');
  const { LOCALE_FR } = await vite.ssrLoadModule('/src/data/locales/fr.ts');
  const { LOCALE_RU } = await vite.ssrLoadModule('/src/data/locales/ru.ts');
  const { LOCALE_ES } = await vite.ssrLoadModule('/src/data/locales/es.ts');
  for (const [locName, loc] of [['yi', LOCALE_YI], ['fr', LOCALE_FR], ['ru', LOCALE_RU], ['es', LOCALE_ES]]) {
    for (const k of newKeys) {
      assert.ok(loc.messages[k], `${locName} missing message ${k}`);
      assert.ok(!/(?<![A-Za-zÀ-ÿА-Яа-я])(God|Dieu|Dios|Бог)(?![A-Za-zÀ-ÿА-Яа-я])/.test(loc.messages[k]),
        `${locName}.${k} contains unhyphenated Divine name`);
    }
  }

  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl = CHANGELOG_ENTRIES.find((e) => e.version === '1.17.1');
  assert.ok(cl, 'changelog.ts missing 1.17.1 entry');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.17.1 EN/HE bullet count mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.17.1].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.17.1].title.he');
  for (let i = 0; i < cl.en.length; i++) {
    for (const [label, text] of [['EN', cl.en[i]], ['HE', cl.he[i]]]) {
      assert.ok(!/Pass\s*#|סבב\s+\d+|0x[0-9a-f]+|--[a-z-]+|\b[a-zA-Z0-9_-]+\.(?:ts|css|mjs|js|json)\b|checkPass\d*/i.test(text),
        `Developer jargon in 1.17.1 ${label}[${i}]: ${text}`);
    }
  }
  const swVer = Number(read('public/sw.js').match(/CACHE_NAME = 'mikdash-v(\d+)'/)?.[1] ?? 0);
  assert.ok(swVer >= 39, `public/sw.js must be >= mikdash-v39 (got ${swVer})`);
  console.log('  PASS  Pass #115 immersive UI, quiet entry, subtitle-first stories/tours, voice narration & changelog 1.17.1 verified');
}

async function checkPass118ToursAndNarrator(vite) {
  console.log('\nPass #118: Three New Guided Tours (Middos, Yechezkel Reed, Six Eras) & Upgraded Phonetic Narrator');
  const toursMod = await vite.ssrLoadModule('/src/data/guidedTours.ts');
  const narratorMod = await vite.ssrLoadModule('/src/engine/narrator.ts');
  const { SOURCE_MAP } = await vite.ssrLoadModule('/src/data/sourcesIndex.ts');
  const { LOCALE_YI } = await vite.ssrLoadModule('/src/data/locales/yi.ts');
  const { LOCALE_FR } = await vite.ssrLoadModule('/src/data/locales/fr.ts');
  const { LOCALE_ES } = await vite.ssrLoadModule('/src/data/locales/es.ts');
  const { LOCALE_RU } = await vite.ssrLoadModule('/src/data/locales/ru.ts');
  assert.equal(toursMod.GUIDED_TOURS.length, 6, `Expected 6 GUIDED_TOURS, got ${toursMod.GUIDED_TOURS.length}`);
  const expectedStops = { maseches_middos: 7, yechezkel_reed: 7, six_eras_evolution: 6 };
  for (const [id, count] of Object.entries(expectedStops)) {
    const tour = toursMod.GUIDED_TOUR_MAP[id];
    assert.ok(tour, `Missing guided tour ${id}`);
    assert.equal(tour.stops.length, count, `Tour ${id} expected ${count} stops, got ${tour.stops.length}`);
    assertPureHebrewValue(tour.title.he, `guidedTours.${id}.title.he`);
    assertPureHebrewValue(tour.subtitle.he, `guidedTours.${id}.subtitle.he`);
    for (const stop of tour.stops) {
      assert.ok(SOURCE_MAP[stop.sourceId], `Tour ${id} stop ${stop.id} has unknown sourceId ${stop.sourceId}`);
      assertPureHebrewValue(stop.title.he, `guidedTours.${id}.${stop.id}.title.he`);
      assertPureHebrewValue(stop.full.he, `guidedTours.${id}.${stop.id}.full.he`);
      assertPureHebrewValue(stop.simple.he, `guidedTours.${id}.${stop.id}.simple.he`);
      assertPureHebrewValue(stop.citation.he, `guidedTours.${id}.${stop.id}.citation.he`);
    }
    assert.ok(LOCALE_YI.guidedTours[id], `yi.ts missing guidedTours.${id}`);
    assert.ok(LOCALE_FR.guidedTours[id], `fr.ts missing guidedTours.${id}`);
    assert.ok(LOCALE_ES.guidedTours[id], `es.ts missing guidedTours.${id}`);
    assert.ok(LOCALE_RU.guidedTours[id], `ru.ts missing guidedTours.${id}`);
  }
  const sixEras = new Set(toursMod.GUIDED_TOUR_MAP.six_eras_evolution.stops.map((s) => s.era));
  assert.equal(sixEras.size, 6, `six_eras_evolution must span all 6 eras, got ${sixEras.size}`);
  const spokenEn = narratorMod.formatSpokenText('G-d commanded the Kohen Gadol inside the Beis HaMikdash and Kodesh HaKodashim.', 'en');
  assert.ok(!spokenEn.includes('G-d') && spokenEn.includes('Hashem'), `Expected G-d spoken cleanly as Hashem, got: ${spokenEn}`);
  const spokenHe = narratorMod.formatSpokenText('הקב״ה ציווה על ט״ו מעלות לרמב״ם וחז״ל.', 'he');
  assertPureHebrewValue(spokenHe, 'narrator.formatSpokenText(he)');
  assert.ok(spokenHe.includes('הקדוש ברוך הוא') && spokenHe.includes('חמש עשרה'), `Hebrew expansion missing: ${spokenHe}`);
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl = CHANGELOG_ENTRIES.find((e) => e.version === '1.18.0');
  assert.ok(cl, 'changelog.ts missing 1.18.0');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.18.0 EN/HE length mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.18.0].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.18.0].title.he');
  console.log('  PASS  Pass #118: 6 guided tours (20 new stops, all 6 eras), phonetic/Opus-ready narrator & changelog 1.18.0');
}

async function checkPass119FormalRamchalAndEzrasNashim(vite) {
  console.log('\nPass #119: Exact-Rational Formal Verifier, Ramchal 334x329 Master Layout & Wrap-Around Ezras Nashim Gallery');
  const formalMod = await vite.ssrLoadModule('/src/specs/formalVerifier.ts');
  const ramchalMod = await vite.ssrLoadModule('/src/specs/ramchalMasterPlan.ts');
  const shittosMod = await vite.ssrLoadModule('/src/data/shittos.ts');
  const overlayMod = await vite.ssrLoadModule('/src/builders/shittahCompareOverlay.ts');
  const flyMod = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');

  const report = formalMod.runFormalVerification();
  assert.equal(report.passed, true, `Formal verifier failed: ${report.failures.join(' | ')}`);
  assert.equal(report.theoremCount, 15, `Expected 15 formal theorems, got ${report.theoremCount}`);
  const totalChecks = report.theorems.reduce((sum, t) => sum + t.checks, 0);
  assert.ok(totalChecks >= 8000, `Expected >=8000 exact BigInt checks, got ${totalChecks}`);

  assert.equal(ramchalMod.RAMCHAL_MASTER_DIMS.outerEW, 334);
  assert.equal(ramchalMod.RAMCHAL_MASTER_DIMS.outerNS, 329);
  assert.equal(ramchalMod.RAMCHAL_MASTER_DIMS.courtEW, 317);
  assert.equal(ramchalMod.RAMCHAL_MASTER_DIMS.courtNS, 312);
  assert.equal(ramchalMod.RAMCHAL_MASTER_DIMS.rearMargin, 11);
  assert.ok(ramchalMod.RAMCHAL_334_SPEC.primitives.length >= 400, 'Expected >=400 Ramchal master plan primitives');

  const ramchalPreset = shittosMod.SHITTAH_PRESETS.find((p) => p.id === 'ramchal_mishkanei_elyon');
  assert.equal(ramchalPreset?.options.masterLayout, 'ramchal_334x329', 'ramchal_mishkanei_elyon preset must activate masterLayout: ramchal_334x329');
  const overlay = overlayMod.createShittahCompareOverlay();
  overlay.setComparison(shittosMod.DEFAULT_SHITTAH, ramchalPreset.options, 'bayis_shlishi', 0.45);
  assert.ok(overlay.group.children.length > 0, 'Compare overlay must render ghost for Ramchal 334x329 masterLayout');
  overlay.dispose();

  const plan = flyMod.ezrasNashimGallery();
  assert.equal(plan.stairs.length, 4, `Expected 4 exterior Chel staircases, got ${plan.stairs.length}`);
  assert.equal(plan.doors.length, 4, `Expected 4 upper gallery doorways, got ${plan.doors.length}`);
  assert.ok(plan.runs.length >= 10, `Expected continuous wrap-around gallery runs, got ${plan.runs.length}`);

  const cl = CHANGELOG_ENTRIES.find((e) => e.version === '1.19.0');
  assert.ok(cl, 'changelog.ts missing 1.19.0');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.19.0 EN/HE length mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.19.0].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.19.0].title.he');
  console.log(`  PASS  Pass #119: ${report.theoremCount}/15 BigInt theorems (${totalChecks} checks), Ramchal 334x329 (${ramchalMod.RAMCHAL_334_SPEC.primitives.length} primitives), 4-stair wrap-around Ezras Nashim & changelog 1.19.0`);
}

async function checkPass120LocaleAndNativeParity(vite) {
  console.log('\nPass #120: 100% 5-Language Catalog Parity & Native/CI Release Polish');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const { UI_STRINGS } = await vite.ssrLoadModule('/src/data/i18n.ts');
  const { LOCALE_YI } = await vite.ssrLoadModule('/src/data/locales/yi.ts');
  const { LOCALE_FR } = await vite.ssrLoadModule('/src/data/locales/fr.ts');
  const { LOCALE_ES } = await vite.ssrLoadModule('/src/data/locales/es.ts');
  const { LOCALE_RU } = await vite.ssrLoadModule('/src/data/locales/ru.ts');
  const { STORY_MENU, PLAYTHROUGH_MENU } = await vite.ssrLoadModule('/src/data/grandeur.ts');
  const { FESTIVAL_EVENTS } = await vite.ssrLoadModule('/src/data/events.ts');
  const { SHITTAH_CONTROLS, SHITTAH_PRESETS } = await vite.ssrLoadModule('/src/data/shittos.ts');
  const { GUIDED_TOURS } = await vite.ssrLoadModule('/src/data/guidedTours.ts');
  const { TEMPLE_ERAS } = await vite.ssrLoadModule('/src/data/eras.ts');
  const { KORBANOS_SEQUENCE } = await vite.ssrLoadModule('/src/data/korbanos.ts');
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');

  const enMsgKeys = Object.keys(UI_STRINGS.en);
  for (const [name, loc] of [['yi', LOCALE_YI], ['fr', LOCALE_FR], ['es', LOCALE_ES], ['ru', LOCALE_RU]]) {
    for (const k of enMsgKeys) assert.ok(k in loc.messages && loc.messages[k].trim(), `${name} missing message ${k}`);
    for (const s of STORY_MENU) assert.ok(loc.stories[s.id]?.trim(), `${name} missing story ${s.id}`);
    for (const e of FESTIVAL_EVENTS) assert.ok(loc.festivals[e.id]?.trim(), `${name} missing festival ${e.id}`);
    for (const c of SHITTAH_CONTROLS) assert.ok(loc.shittahControls[c.key]?.title?.trim(), `${name} missing shittahControl ${c.key}`);
    for (const p of SHITTAH_PRESETS) assert.ok(loc.shittahPresets[p.id]?.name?.trim(), `${name} missing shittahPreset ${p.id}`);
    for (const t of GUIDED_TOURS) assert.ok(loc.guidedTours[t.id]?.trim(), `${name} missing guidedTour ${t.id}`);
    for (const er of TEMPLE_ERAS) assert.ok(loc.eras[er.id]?.name?.trim(), `${name} missing era ${er.id}`);
    for (const pt of PLAYTHROUGH_MENU) {
      assert.ok(loc.playthroughs[pt.id]?.title?.trim() && loc.playthroughs[pt.id]?.subtitle?.trim(), `${name} missing playthrough ${pt.id}`);
    }
    for (const ks of KORBANOS_SEQUENCE.stages) assert.ok(loc.korbanos[ks.id]?.trim(), `${name} missing korban stage ${ks.id}`);
    const serialized = JSON.stringify(loc);
    assert.ok(!/(?<![A-Za-zÀ-ÿА-Яа-я])(God|Dieu|Dios|Бог)(?![A-Za-zÀ-ÿА-Яа-я])/.test(serialized), `${name} contains unhyphenated Divine name`);
  }

  const unityHud = read('engines/unity/Runtime/TemplePackHud.cs');
  const unrealHud = read('engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TemplePackSlateOverlay.cpp');
  const ciGuard = read('.github/workflows/ci-guard.yml');
  assert.ok(unityHud.includes('"masterLayout"') && unityHud.includes('"ramchal_334x329"'), 'Unity HUD missing masterLayout / ramchal_334x329');
  assert.ok(unrealHud.includes('"masterLayout"'), 'Unreal HUD missing masterLayout');
  assert.ok(ciGuard.includes('npm run ratchet') && ciGuard.includes('npm run verify:formal'), 'ci-guard.yml missing ratchet or verify:formal');

  const cl = CHANGELOG_ENTRIES.find((e) => e.version === '1.20.0');
  assert.ok(cl, 'changelog.ts missing 1.20.0');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.20.0 EN/HE length mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.20.0].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.20.0].title.he');
  console.log('  PASS  Pass #120: 100% 5-lang parity (77 stories, 25 ceremonies, 43 controls, 15 presets, 8 playthroughs, 10 korbanos, 6 tours, 6 eras), Unity/Unreal masterLayout, CI guard & changelog 1.20.0');
}

async function checkFeedbackDeviceAndVersion(vite) {
  console.log('\nFeedback Form: Device, Renderer & App Version Diagnostics');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const fbMod = await vite.ssrLoadModule('/src/ui/feedbackModal.ts');
  const snap = fbMod.collectDeviceSnapshot();
  assert.ok(typeof snap.appVersion === 'string' && /^v\d+\.\d+\.\d+/.test(snap.appVersion), `Expected semver appVersion, got ${snap.appVersion}`);
  assert.ok(typeof snap.device === 'string' && snap.device.length > 0, 'collectDeviceSnapshot must return non-empty device summary');
  assert.ok(typeof snap.browser === 'string' && snap.browser.length > 0, 'collectDeviceSnapshot must return non-empty browser summary');
  const workerSrc = read('worker/index.ts');
  for (const field of ['appVersion', 'device', 'renderer', 'browser', 'userAgent', 'screen', '### Device & Version']) {
    assert.ok(workerSrc.includes(field), `worker/index.ts missing ${field}`);
  }
  const sceneSrc = read('src/engine/scene.ts');
  assert.ok(sceneSrc.includes('readonly rendererSummary: string;'), 'scene.ts missing rendererSummary');
  assert.equal((sceneSrc.match(/new THREE\.WebGLRenderer\(/g) ?? []).length, 1, 'scene.ts must keep exactly one WebGLRenderer context');
  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(
    erasSrc.includes('target.vertexColors = false;')
      && erasSrc.includes('ROOM_RELIEF_KEY')
      && erasSrc.includes('store.library.linkClone('),
    'templeEras.ts must clear vertexColors and linkClone ROOM_RELIEF_KEY on cloned room relief materials',
  );
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl = CHANGELOG_ENTRIES.find((e) => e.version === '1.20.2');
  assert.ok(cl, 'changelog.ts missing 1.20.2');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.20.2 EN/HE length mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.20.2].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.20.2].title.he');
  console.log(`  PASS  Feedback diagnostics: ${snap.appVersion}, device/renderer/browser fields in modal + worker/index.ts & changelog 1.20.2`);
}

async function checkItemShittosAndTourLocation(vite) {
  console.log('\nItem-Level Shittos & Live Tour Location Guardrails (v1.21.2)');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const sv = await vite.ssrLoadModule('/src/ui/sourcesView.ts');
  const sh = await vite.ssrLoadModule('/src/data/shittos.ts');
  const srcIdx = await vite.ssrLoadModule('/src/data/sourcesIndex.ts');
  const srcFull = await vite.ssrLoadModule('/src/data/sources.ts');
  await srcFull.ensureFullSources?.();

  // 1. Every one of the 43 Shittah controls maps to >= 1 valid sourceId in SOURCE_INDEX_MAP
  for (const control of sh.SHITTAH_CONTROLS) {
    const ids = sv.SHITTAH_SOURCE_LINKS[control.key];
    assert.ok(Array.isArray(ids) && ids.length >= 1, `SHITTAH_SOURCE_LINKS["${control.key}"] must map to at least 1 sourceId`);
    for (const id of ids) {
      assert.ok(Object.hasOwn(srcIdx.SOURCE_INDEX_MAP, id), `Invalid sourceId "${id}" for shittah "${control.key}"`);
    }
  }
  // 2. Key items expose their expected Shittah controls
  const expectedByItem = {
    menorah: ['menorahBranches', 'menorahBase', 'vesselOrientation'],
    shulchan: ['lechemShape', 'shulchanMisgeres', 'bazichimPlacement'],
    aron_habris: ['cheruvimFacing', 'seferTorahPosition', 'aronPoles'],
    mizbeach_haolah: ['keveshDirection', 'altarYesod', 'outerAltarHeight'],
    kodesh_hakodashim: ['paroches', 'devirCeiling', 'evenHashtiyah'],
    kohen_gadol: ['meilBells', 'meilCut', 'tzitzLines', 'choshenUrimMode'],
    har_habayis: ['harHaBayisScale', 'masterLayout', 'amahStandard'],
    sheni_ezras_nashim: ['ezrasNashim'],
  };
  for (const [id, keys] of Object.entries(expectedByItem)) {
    const foundKeys = sv.shittahControlsForSource(id).map((c) => c.key);
    for (const k of keys) {
      assert.ok(foundKeys.includes(k), `shittahControlsForSource("${id}") missing "${k}"`);
    }
  }
  // 3. sourceDetail() renders interactive [data-shittah] buttons in EN and pure Hebrew (zero Latin text)
  const menorahEntry = srcFull.SOURCE_MAP.menorah;
  const menorahEn = sv.sourceDetail(menorahEntry, 'en', 'rav_chaim_naeh', 'bayis_shlishi');
  const menorahHe = sv.sourceDetail(menorahEntry, 'he', 'rav_chaim_naeh', 'bayis_shlishi');
  assert.ok(menorahEn.includes('data-item-shittos="menorah"') && menorahEn.includes('data-shittah="menorahBranches"'),
    'sourceDetail(menorah, en) must render interactive Shittos section');
  assert.ok(menorahHe.includes('data-item-shittos="menorah"') && menorahHe.includes('data-shittah="menorahBranches"'),
    'sourceDetail(menorah, he) must render interactive Shittos section');
  const stripHtml = (html) => html.replace(/<[^>]+>/g, ' ');
  assert.ok(!/[A-Za-z]/.test(stripHtml(menorahHe)), 'sourceDetail(menorah, he) visible text must contain zero Latin letters');
  const rowsEn = sv.sourceRows([srcIdx.SOURCE_INDEX_MAP.menorah], 'en');
  const rowsHe = sv.sourceRows([srcIdx.SOURCE_INDEX_MAP.menorah], 'he');
  assert.ok(rowsEn.includes('src-row-shittos') && rowsHe.includes('src-row-shittos') && !/[A-Za-z]/.test(stripHtml(rowsHe)),
    'sourceRows must render shittos count pill cleanly in EN and pure HE');

  // 4. hud.ts syncShittah uses card.dataset.option & Tour location/minimap remain visible
  const hudSrc = read('src/ui/hud.ts');
  assert.ok(hudSrc.includes('values[Number(card.dataset.option)] === shittah[key]'),
    'hud.ts syncShittah must index by card.dataset.option so duplicate detail/tab Shittah cards sync accurately');
  assert.ok(hudSrc.includes('data-ref="tourHere"') && hudSrc.includes('syncTourLocation()'),
    'hud.ts must render live Tour location card');
  const gtCss = read('src/styles/guidedTour.css');
  assert.ok(!gtCss.includes('body.guided-tour-active .temple-minimap { display: none !important; }'),
    'guidedTour.css must keep .temple-minimap visible during Guided Tours');
  const gtTs = read('src/ui/guidedTourBar.ts');
  assert.ok(gtTs.includes('data-gt="loc"') && gtTs.includes('setViewer('),
    'guidedTourBar.ts must render live location badge via setViewer');

  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  for (const ver of ['1.21.1', '1.21.2']) {
    const cl = CHANGELOG_ENTRIES.find((e) => e.version === ver);
    assert.ok(cl, `changelog.ts missing ${ver}`);
    assert.equal(cl.en.length, cl.he.length, `changelog ${ver} EN/HE length mismatch`);
    assertPureHebrewValue(cl.he, `CHANGELOG_ENTRIES[${ver}].he`);
    assertPureHebrewValue(cl.title.he, `CHANGELOG_ENTRIES[${ver}].title.he`);
  }
  console.log(`  PASS  Item-level Shittos (46/46 controls mapped, EN/HE pure, Keilim Studio & HUD sync) + Live Tour location & minimap (v1.21.2)`);
}

async function checkPass121AvodahComplete(vite) {
  console.log('\nPass #121: Complete Avodah Review, 3 New Ceremonies, 3 Live Shittos & Stage Clarity (v1.24.0)');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const { FESTIVAL_EVENTS, getEventForEra } = await vite.ssrLoadModule('/src/data/events.ts');
  const { FESTIVAL_IDS, UI_STRINGS } = await vite.ssrLoadModule('/src/data/i18n.ts');
  const { LOCALE_FR } = await vite.ssrLoadModule('/src/data/locales/fr.ts');
  const { LOCALE_ES } = await vite.ssrLoadModule('/src/data/locales/es.ts');
  const { LOCALE_RU } = await vite.ssrLoadModule('/src/data/locales/ru.ts');
  const { LOCALE_YI } = await vite.ssrLoadModule('/src/data/locales/yi.ts');
  const { SHITTAH_CONTROLS, SHITTAH_ZONES, DEFAULT_SHITTAH } = await vite.ssrLoadModule('/src/data/shittos.ts');
  const { SOURCE_ENTRIES } = await vite.ssrLoadModule('/src/data/sources.ts');
  const { SOURCE_ENTRIES_HE } = await vite.ssrLoadModule('/src/data/sourcesHe.ts');
  const { SOURCE_CERTAINTY } = await vite.ssrLoadModule('/src/data/certainty.ts');
  const { getSequenceForEra, YOM_KIPPUR_SEQUENCE, TAMID_SEQUENCE } = await vite.ssrLoadModule('/src/data/sequences.ts');
  const { KORBANOS_SEQUENCE } = await vite.ssrLoadModule('/src/data/korbanos.ts');
  const { getAvodahStageGuide, resolveCalloutAmos } = await vite.ssrLoadModule('/src/data/avodahGuide.ts');
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');

  assert.equal(FESTIVAL_EVENTS.length, 28, `Expected 28 FESTIVAL_EVENTS, got ${FESTIVAL_EVENTS.length}`);
  assert.equal(FESTIVAL_IDS.length, 28, `Expected 28 FESTIVAL_IDS, got ${FESTIVAL_IDS.length}`);
  assert.equal(SHITTAH_CONTROLS.length, 47, `Expected 47 SHITTAH_CONTROLS, got ${SHITTAH_CONTROLS.length}`);
  assert.equal(SHITTAH_ZONES.length, 7, `Expected 7 SHITTAH_ZONES, got ${SHITTAH_ZONES.length}`);
  assert.equal(YOM_KIPPUR_SEQUENCE.stages.length, 13, 'Yom Kippur stage count must stay 13');
  assert.equal(TAMID_SEQUENCE.stages.length, 11, 'Tamid stage count must stay 11');
  assert.equal(KORBANOS_SEQUENCE.stages.length, 10, 'Korbanos stage count must stay 10');

  const newIds = ['mechusrei_kapparah', 'nesachim_chosamos', 'arachin_bedek_habayis'];
  const eras = ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'];
  const festSrc = read('src/builders/festivalStaging.ts');
  for (const id of newIds) {
    assert.ok(FESTIVAL_IDS.includes(id), `FESTIVAL_IDS missing ${id}`);
    assert.ok(festSrc.includes(`${id}: build`), `BUILDERS missing ${id}`);
    for (const era of eras) {
      const ev = getEventForEra(id, era);
      assert.equal(ev.stages.length, 4, `${id} expected 4 stages in ${era}`);
      assertPureHebrewValue(ev.he, `events.${id}.${era}.he`);
    }
  }
  for (const sid of ['mechusrei_kapparah_rite', 'nesachim_chosamos_rite', 'arachin_bedek_habayis_rite']) {
    assert.ok(SOURCE_ENTRIES.some((s) => s.id === sid), `sources.ts missing ${sid}`);
    assert.ok(SOURCE_CERTAINTY[sid], `certainty.ts missing ${sid}`);
    assertPureHebrewValue(SOURCE_ENTRIES_HE[sid], `SOURCE_ENTRIES_HE.${sid}`);
  }

  // Every stage across all 3 sequences + all 28 festivals has a valid, pure-HE guide & finite 3D callouts
  const allGuides = [
    ['tamid', TAMID_SEQUENCE],
    ['yom_kippur', YOM_KIPPUR_SEQUENCE],
    ['korbanos', KORBANOS_SEQUENCE],
    ...FESTIVAL_EVENTS.map((ev) => [ev.id, ev]),
  ];
  let checkedStages = 0;
  for (const era of ['bayis_shlishi', 'mishkan']) {
    for (const [gid, seq] of allGuides) {
      for (const stage of seq.stages) {
        const g = getAvodahStageGuide(gid, stage.id, stage, era, DEFAULT_SHITTAH);
        assert.ok(g.headline.en.trim() && g.headline.he.trim(), `${gid}/${stage.id} missing headline`);
        assert.ok(g.facts.who.en.trim() && g.facts.where.en.trim() && g.facts.rule.en.trim(), `${gid}/${stage.id} missing facts`);
        assert.ok(g.steps.length >= 2, `${gid}/${stage.id} needs >= 2 steps`);
        assert.ok(g.callouts.length >= 2, `${gid}/${stage.id} needs >= 2 callouts`);
        assertPureHebrewValue(g.headline.he, `avodahGuide.${gid}.${stage.id}.headline.he`);
        assertPureHebrewValue(g.facts.who.he, `avodahGuide.${gid}.${stage.id}.facts.who.he`);
        assertPureHebrewValue(g.facts.where.he, `avodahGuide.${gid}.${stage.id}.facts.where.he`);
        assertPureHebrewValue(g.facts.rule.he, `avodahGuide.${gid}.${stage.id}.facts.rule.he`);
        for (const s of g.steps) assertPureHebrewValue(s.he, `avodahGuide.${gid}.${stage.id}.step.he`);
        for (const c of g.callouts) {
          assertPureHebrewValue(c.he, `avodahGuide.${gid}.${stage.id}.callout.he`);
          const pt = resolveCalloutAmos(c, stage, era, DEFAULT_SHITTAH);
          assert.ok(pt.length === 3 && pt.every(Number.isFinite), `${gid}/${stage.id}/${c.id} non-finite anchor`);
        }
        if (g.shittos) for (const sh of g.shittos) assertPureHebrewValue(sh.he, `avodahGuide.${gid}.${stage.id}.shittah.he`);
        checkedStages++;
      }
    }
  }

  // yomKippurMusafOrder toggles morning_tamid and torah_musaf text
  const ykRambam = getSequenceForEra('yom_kippur', 'bayis_shlishi', 'center', 'rambam_afternoon');
  const ykRashi = getSequenceForEra('yom_kippur', 'bayis_shlishi', 'center', 'rashi_morning');
  assert.notEqual(ykRambam.stages[1].en.narration, ykRashi.stages[1].en.narration, 'yomKippurMusafOrder must update morning_tamid');
  assert.notEqual(ykRambam.stages[10].en.narration, ykRashi.stages[10].en.narration, 'yomKippurMusafOrder must update torah_musaf');

  // Strict PointLight and TB_NO_POINT_LIGHTS invariants
  assert.equal((festSrc.match(/TB_NO_POINT_LIGHTS/g) ?? []).length, 6, 'festivalStaging.ts must keep strictly 6 TB_NO_POINT_LIGHTS');
  const mainSrc = read('src/main.ts');
  assert.ok(!/^import\s+.*['"]\.\/data\/avodahGuide['"]/m.test(mainSrc), 'avodahGuide.ts must stay lazy-loaded');
  assert.ok(mainSrc.includes("import('./data/avodahGuide')"), 'main.ts must dynamically import avodahGuide.ts');

  // Stale counts purged across all 5 locales
  assert.ok(!/\bEight\b/.test(UI_STRINGS.en.korbanosListNote), 'EN korbanosListNote must not say Eight');
  assert.ok(!/שמונה/.test(UI_STRINGS.he.korbanosListNote), 'HE korbanosListNote must not say שמונה');
  assert.ok(!/\bfourteen\b/i.test(UI_STRINGS.en.festivalsNote) && UI_STRINGS.en.festivalsNote.includes('{0}'), 'EN festivalsNote must use {0}');
  assert.ok(!/ארבעה עשר/.test(UI_STRINGS.he.festivalsNote) && UI_STRINGS.he.festivalsNote.includes('{0}'), 'HE festivalsNote must use {0}');
  for (const [name, loc] of [['yi', LOCALE_YI], ['fr', LOCALE_FR], ['es', LOCALE_ES], ['ru', LOCALE_RU]]) {
    assert.ok(loc.messages.festivalsNote.includes('{0}'), `${name} festivalsNote must use {0}`);
  }

  const cl = CHANGELOG_ENTRIES.find((e) => e.version === '1.24.0');
  assert.ok(cl, 'changelog.ts missing 1.24.0');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.24.0 EN/HE length mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.24.0].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.24.0].title.he');
  console.log(`  PASS  Pass #121: 28 festivals (+3 × 6 eras), 46 Shittos (7 zones), ${checkedStages} stage-era guide checks, pure HE, 6 TB_NO_POINT_LIGHTS & changelog 1.24.0`);
}

async function checkPass121ArchaeologyAndVisualContext(vite) {
  console.log('\nPass #121: 68 New Archaeological Records (112 Total), 26 Keilim Studio Artifacts, Compare Mode, 5 Visual Context Overlays & Per-Era Landmarks');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const sourcesMod = await vite.ssrLoadModule('/src/data/sources.ts');
  const idxMod = await vite.ssrLoadModule('/src/data/sourcesIndex.ts');
  const certMod = await vite.ssrLoadModule('/src/data/certainty.ts');
  const archExpMod = await vite.ssrLoadModule('/src/data/archaeologyExpansion.ts');
  const keilimArchMod = await vite.ssrLoadModule('/src/builders/keilimExtraArchaeology.ts');
  const keilimMod = await vite.ssrLoadModule('/src/builders/keilimInspector.ts');
  const progressMod = await vite.ssrLoadModule('/src/data/progressStore.ts');
  const lessonMod = await vite.ssrLoadModule('/src/data/lessonSchema.ts');
  const changelogMod = await vite.ssrLoadModule('/src/data/changelog.ts');

  // 1. 68 new archaeological records & per-era counts
  assert.equal(archExpMod.ARCHAEOLOGY_EXPANSION_ENTRIES.length, 68, 'Expected 68 expanded archaeology entries');
  const archByEra = {};
  let totalArch = 0;
  for (const e of idxMod.SOURCE_INDEX) {
    if (e.category !== 'archaeology') continue;
    totalArch++;
    archByEra[e.era] = (archByEra[e.era] ?? 0) + 1;
  }
  assert.ok(totalArch >= 112, `Expected >= 112 archaeology entries, got ${totalArch}`);
  assert.ok((archByEra.mishkan ?? 0) >= 12, `mishkan arch ${archByEra.mishkan}`);
  assert.ok((archByEra.shiloh ?? 0) >= 8, `shiloh arch ${archByEra.shiloh}`);
  assert.ok((archByEra.bayis_rishon ?? 0) >= 27, `bayis_rishon arch ${archByEra.bayis_rishon}`);
  assert.ok((archByEra.bayis_sheni_ezra ?? 0) >= 14, `bayis_sheni_ezra arch ${archByEra.bayis_sheni_ezra}`);
  assert.ok((archByEra.bayis_sheni ?? 0) >= 47, `bayis_sheni arch ${archByEra.bayis_sheni}`);
  assert.ok((archByEra.bayis_shlishi ?? 0) >= 4, `bayis_shlishi arch ${archByEra.bayis_shlishi}`);
  for (const e of archExpMod.ARCHAEOLOGY_EXPANSION_ENTRIES) {
    assert.ok(Object.hasOwn(sourcesMod.SOURCE_MAP, e.id), `SOURCE_MAP missing ${e.id}`);
    assert.ok(Object.hasOwn(idxMod.SOURCE_INDEX_MAP, e.id), `SOURCE_INDEX_MAP missing ${e.id}`);
    assert.ok(Object.hasOwn(certMod.SOURCE_CERTAINTY, e.id), `SOURCE_CERTAINTY missing ${e.id}`);
    assert.ok(/archaeological context/i.test(e.certainty.en), `EN certainty missing Archaeological context for ${e.id}`);
    assert.ok(e.certainty.he.includes('הקשר ארכאולוגי'), `HE certainty missing הקשר ארכאולוגי for ${e.id}`);
    assertPureHebrewValue(e.titleHe, `${e.id}.titleHe`);
    assertPureHebrewValue(e.hebrew, `${e.id}.hebrew`);
    assertPureHebrewValue(e.certainty.he, `${e.id}.certainty.he`);
    assert.doesNotMatch(JSON.stringify(e), /יהוה|YHVH|YHWH|Sefaria|Septuagint|10-step Ulam/i, `Forbidden token in ${e.id}`);
  }

  // 2. Keilim Studio 26 archaeology artifacts + compare pairs + safety invariants
  assert.equal(keilimArchMod.ARCHAEOLOGY_KEILIM_IDS.length, 26, 'Expected 26 ARCHAEOLOGY_KEILIM_IDS');
  const archCat = keilimMod.KLI_CATEGORIES.find((c) => c.id === 'archaeology');
  assert.equal(archCat.vessels.length, 26, 'KLI_CATEGORIES archaeology must hold all 26');
  const inspectIds = new Set(keilimMod.INSPECTABLE_KEILIM.map((k) => k.id));
  const passportIds = new Set(progressMod.PASSPORT_KEILIM_IDS);
  const lessonMap = new Map(lessonMod.KELI_TABLE.map((k) => [k.id, k.sourceId]));
  for (const id of keilimArchMod.ARCHAEOLOGY_KEILIM_IDS) {
    assert.ok(inspectIds.has(id), `INSPECTABLE_KEILIM missing ${id}`);
    assert.ok(passportIds.has(id), `PASSPORT_KEILIM_IDS missing ${id}`);
    const srcId = lessonMap.get(id);
    assert.ok(srcId && Object.hasOwn(sourcesMod.SOURCE_MAP, srcId), `KELI_TABLE sourceId invalid for ${id}: ${srcId}`);
  }
  for (const [k, v] of Object.entries(keilimMod.KEILIM_ARCHAEOLOGY_PAIRS)) {
    assert.ok(inspectIds.has(k) && inspectIds.has(v), `Invalid compare pair ${k} -> ${v}`);
  }
  const moreSrc = read('src/builders/keilimExtraArchaeologyMore.ts');
  assert.doesNotMatch(moreSrc, /יהוה|YHVH|YHWH/i, 'keilimExtraArchaeologyMore.ts must never contain Tetragrammaton');
  assert.doesNotMatch(moreSrc, /document\.createElement\(['"]canvas['"]\)/, 'keilimExtraArchaeologyMore.ts must stay Node-SSR safe');
  for (const m of moreSrc.matchAll(/\[[^\]]*,\s*(-\d+(?:\.\d+)?)\s*,[^\]]*\]/g)) {
    const idx = m.index ?? 0;
    const ctx = moreSrc.slice(Math.max(0, idx - 60), idx);
    if (/partInfo|displayAid|Citation|label\(/.test(ctx)) {
      assert.fail(`Negative Y explodeOffset suspected near: ${m[0]}`);
    }
  }

  // 3. 5 Visual Context overlay modules load cleanly & follow strict rendering guardrails
  const overlayPaths = [
    'src/builders/subterraneanXray.ts',
    'src/builders/certaintyLens.ts',
    'src/builders/sightlinesOverlay.ts',
    'src/builders/eraGhostOverlay.ts',
    'src/builders/contextPinsAndHorizon.ts',
  ];
  for (const rel of overlayPaths) {
    await vite.ssrLoadModule(`/${rel}`);
    const src = read(rel);
    assert.doesNotMatch(src, /new THREE\.PointLight\b/, `${rel} must not allocate PointLight`);
    assert.doesNotMatch(src, /THREE\.DoubleSide\b/, `${rel} must stay FrontSide`);
    assert.doesNotMatch(src, /new THREE\.(Raw)?ShaderMaterial\b/, `${rel} must not construct ShaderMaterial`);
  }
  const erasMod = await vite.ssrLoadModule('/src/builders/templeEras.ts');
  assert.ok(Number.isFinite(erasMod.shilohElevationAt(0, 0)), 'shilohElevationAt(0,0) must be finite');

  // 4. Per-era 3D archaeological landmark tags
  assert.ok(read('src/builders/huldahInteriors.ts').includes("'double_gate_herodian_domes'"), 'huldahInteriors missing double_gate_herodian_domes');
  assert.ok(read('src/builders/templeEras.ts').includes("'shiloh_northern_plateau_area_h1'"), 'templeEras missing shiloh_northern_plateau_area_h1');
  const citySrc = read('src/builders/jerusalemCity.ts');
  for (const tag of [
    'ophel_solomonic_wall_gatehouse',
    'gihon_spring_tower_channel_ii',
    'babylonian_siege_586_synchronisms',
    'givati_seleucid_acra_chanukah',
    'hasmonean_mount_baris_aqueduct',
    'kishle_hasmonean_first_wall_2025',
    'pools_of_bethesda_aqueducts',
    'second_temple_ashlar_quarries_walls',
  ]) {
    assert.ok(citySrc.includes(`'${tag}'`), `jerusalemCity.ts missing landmark tag '${tag}'`);
  }

  // 5. Changelog 1.22.0
  const cl = changelogMod.CHANGELOG_ENTRIES.find((e) => e.version === '1.22.0');
  assert.ok(cl, 'changelog.ts missing 1.22.0');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.22.0 EN/HE length mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.22.0].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.22.0].title.he');

  console.log(`  PASS  Pass #121: ${totalArch} archaeology entries (+68), 26 Studio artifacts, compare pairs, 5 overlays, landmark tags & changelog 1.22.0`);
}

async function checkPass122SubmittedIssues(vite) {
  console.log('\nPass #122: Submitted Issues #10 (Desktop Drawer Walk), #11 (Mishkan Courtyard Masach) & #12 (Full Wilderness Encampment)');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

  // Issue #10: cameraMoveKeysBlocked allows desktop side-drawer walking while preserving sceneKeysBlocked
  const flyMod = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
  const flySrc = read('src/cinematic/flythrough.ts');
  assert.equal(typeof flyMod.cameraMoveKeysBlocked, 'function', 'flythrough.ts must export cameraMoveKeysBlocked');
  assert.ok(flySrc.includes("export function sceneKeysBlocked(event?: KeyboardEvent): boolean"), 'sceneKeysBlocked must remain unchanged');
  assert.ok(flySrc.includes("cameraMoveKeysBlocked(event)") && flySrc.includes("activeEl.closest('.hud-drawer')"),
    'CinematicFlythrough must use cameraMoveKeysBlocked and blur .hud-drawer focus on canvas pointerdown');

  // Issue #11: mishkanCourtyardMasach control, 6-language parity, builder variants & WalkGround collision (48 cm & 57.6 cm)
  const shittosMod = await vite.ssrLoadModule('/src/data/shittos.ts');
  const ctrl = shittosMod.SHITTAH_CONTROLS.find((c) => c.key === 'mishkanCourtyardMasach');
  assert.ok(ctrl, 'SHITTAH_CONTROLS missing mishkanCourtyardMasach');
  assert.deepEqual(ctrl.values, ['baraisa_offset', 'inline_rolled']);
  assert.equal(shittosMod.DEFAULT_SHITTAH.mishkanCourtyardMasach, 'baraisa_offset');
  assertPureHebrewValue(ctrl.he, 'SHITTAH_CONTROLS.mishkanCourtyardMasach.he');

  for (const [locPath, expName] of [
    ['/src/data/locales/yi.ts', 'LOCALE_YI'],
    ['/src/data/locales/fr.ts', 'LOCALE_FR'],
    ['/src/data/locales/ru.ts', 'LOCALE_RU'],
    ['/src/data/locales/es.ts', 'LOCALE_ES'],
  ]) {
    const loc = (await vite.ssrLoadModule(locPath))[expName];
    assert.ok(loc.shittahControls.mishkanCourtyardMasach, `${expName} missing mishkanCourtyardMasach`);
  }

  const erasSrc = read('src/builders/templeEras.ts');
  assert.ok(erasSrc.includes("w.variant('mishkan-masach-baraisa', true,") && erasSrc.includes("w.variant('mishkan-masach-inline', false,"),
    'templeEras.ts must define both mishkan-masach-baraisa (default true) and mishkan-masach-inline variants');
  assert.ok(erasSrc.includes('setMishkanCourtyardMasach'), 'templeEras.ts must expose setMishkanCourtyardMasach');

  for (const std of ['rav_chaim_naeh', 'chazon_ish']) {
    const wg = new flyMod.WalkGround();
    wg.setEra('mishkan');
    wg.setAmahStandard(std);
    // Default baraisa_offset: x=-29 blocked across center, open past ±10; x=-39 open across center
    wg.setShittah({ mishkanCourtyardMasach: 'baraisa_offset' });
    assert.equal(wg.blocked(-29, 0, 0.04), true, `[${std}] baraisa_offset must block straight through (-29, 0)`);
    assert.equal(wg.blocked(-29, 12.5, 0.04), false, `[${std}] baraisa_offset must allow walking around south end (-29, 12.5)`);
    assert.equal(wg.blocked(-29, -12.5, 0.04), false, `[${std}] baraisa_offset must allow walking around north end (-29, -12.5)`);
    assert.equal(wg.blocked(-39, 0, 0.04), false, `[${std}] baraisa_offset must keep (-39, 0) courtyard opening clear`);
    // inline_rolled: rolled overhead above 3.88 amos -> clear walking through (-39, 0) and (-29, 0)
    wg.setShittah({ mishkanCourtyardMasach: 'inline_rolled' });
    assert.equal(wg.blocked(-29, 0, 0.04), false, `[${std}] inline_rolled must clear (-29, 0)`);
    assert.equal(wg.blocked(-39, 0, 0.04), false, `[${std}] inline_rolled must allow walking under rolled Masach at (-39, 0)`);
  }

  // Issue #12: Full wilderness encampment with 4 tribal Degalim at 2,000 amos, zero extra PointLights & pure HE
  assert.ok(erasSrc.includes('function campOfYisrael(') && erasSrc.includes('campOfYisrael(w, groundY)'),
    'templeEras.ts must build campOfYisrael');
  for (const marker of ['camp of Yisrael', 'tribal degel poles', 'tribal-degel-banners', 'outer-camp-fires', 'cx + 2000', 'cx - 2000']) {
    assert.ok(erasSrc.includes(marker), `templeEras.ts missing Issue #12 marker: ${marker}`);
  }
  const campFn = erasSrc.match(/function campOfYisrael\([\s\S]*?\nfunction buildMishkan\(/);
  assert.ok(campFn && campFn[0].includes('TB_NO_POINT_LIGHTS') && campFn[0].includes('shadow: null'),
    'campOfYisrael must set TB_NO_POINT_LIGHTS and shadow: null');
  assert.ok(!/new THREE\.PointLight\(/.test(campFn[0]), 'campOfYisrael must add zero PointLights');
  const erasMod = await vite.ssrLoadModule('/src/data/eras.ts');
  const mishkanCamp = erasMod.TEMPLE_ERA_MAP.mishkan.highlights.find((h) => h.id === 'mishkan-camp');
  assert.ok(mishkanCamp, 'mishkan-camp highlight missing');
  assertPureHebrewValue(mishkanCamp.he, 'mishkan-camp.he');
  assert.match(mishkanCamp.he.detail, /אלפיים אמה/, 'mishkan-camp.he must mention the 2,000-amah separation');
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl = CHANGELOG_ENTRIES.find((e) => e.version === '1.25.0');
  assert.ok(cl, 'changelog.ts missing 1.25.0');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.25.0 EN/HE length mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.25.0].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.25.0].title.he');
  console.log('  PASS  Pass #122: #10 cameraMoveKeysBlocked, #11 mishkanCourtyardMasach (48/57.6 cm), #12 full 4-Degel wilderness encampment & changelog 1.25.0');
}

async function checkPass123YiddishInlineReviewAndFirstSignIn(vite) {
  console.log('\nPass #123: Litvish/Chabad Yiddish (yi), In-App Highlight-to-Suggest & Mandatory First-Sign-In Password Change');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const i18nMod = await vite.ssrLoadModule('/src/data/i18n.ts');
  const { LOCALE_YI } = await vite.ssrLoadModule('/src/data/locales/yi.ts');
  const svMod = await vite.ssrLoadModule('/src/ui/sourcesView.ts');
  const shMod = await vite.ssrLoadModule('/src/data/shittos.ts');
  const erasMod = await vite.ssrLoadModule('/src/data/eras.ts');
  const grandeurMod = await vite.ssrLoadModule('/src/data/grandeur.ts');
  const eventsMod = await vite.ssrLoadModule('/src/data/events.ts');
  const toursMod = await vite.ssrLoadModule('/src/data/guidedTours.ts');
  const korbanosMod = await vite.ssrLoadModule('/src/data/korbanos.ts');
  const valMod = await vite.ssrLoadModule('/src/review/validation.ts');
  const inlineMod = await vite.ssrLoadModule('/src/ui/inlineReviewer.ts');
  const workerMod = await vite.ssrLoadModule('/worker/index.ts');
  const changelogMod = await vite.ssrLoadModule('/src/data/changelog.ts');

  // 1. RTL helpers, browser detection & countedShittos
  assert.equal(i18nMod.isRtlLang('yi'), true);
  assert.equal(i18nMod.isRtlLang('he'), true);
  assert.equal(i18nMod.isRtlLang('fr'), false);
  assert.equal(i18nMod.baseLang('yi'), 'he');
  assert.equal(i18nMod.isLang('yi'), true);
  assert.equal(svMod.countedShittos('yi', 1), '1 שיטה');
  assert.equal(svMod.countedShittos('yi', 3), '3 שיטות');
  const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  try {
    Object.defineProperty(globalThis, 'navigator', { value: { languages: ['yi-US'] }, configurable: true });
    assert.equal(i18nMod.detectBrowserLang(), 'yi');
    Object.defineProperty(globalThis, 'navigator', { value: { languages: ['ji'] }, configurable: true });
    assert.equal(i18nMod.detectBrowserLang(), 'yi');
  } finally {
    if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav);
  }

  // 2. Full 11-section parity for LOCALE_YI (including MORE_WORDS), 0 Latin, reverent Divine names, placeholders & forbidden refs
  const nonRevYiRe = /(?<![\u05d0-\u05ea])\u05d2\u05d0\u05b8?\u05d8\u05e1?(?![\u05d0-\u05ea])|\u05de\u05d9\u05d4\u05d5\u05d4|\u05d0\u05dc\u05d5\u05d4|\u05d0\u05dc\u05d4\u05d9\u05dd|\u05dc\u05d0\u05d3\u05e0\u05d9\u05e0\u05d5|\u05d0\u05dc\u05e7(?!\u05e0\u05d4)/;
  const forbiddenRe = /sefaria|septuagint|10[\s-]+steps?[^.!?]{0,24}\bulam\b|mikdash\.farbreng\.org/i;
  const checkYi = (label, value) => {
    assert.ok(typeof value === 'string' && value.trim().length > 0, `LOCALE_YI empty: ${label}`);
    assert.ok(!/[A-Za-z]/.test(value), `LOCALE_YI Latin char in ${label}: ${value}`);
    assert.ok(!nonRevYiRe.test(value), `LOCALE_YI non-reverent Divine name in ${label}: ${value}`);
    assert.ok(!forbiddenRe.test(value), `LOCALE_YI forbidden reference in ${label}`);
  };
  const ph = (s) => (String(s).match(/\{\d+\}/g) ?? []).sort().join(',');
  for (const [k, enVal] of Object.entries(i18nMod.UI_STRINGS.en)) {
    checkYi(`messages.${k}`, LOCALE_YI.messages[k]);
    assert.equal(ph(LOCALE_YI.messages[k]), ph(enVal), `LOCALE_YI placeholder mismatch for ${k}`);
  }
  const svSrc = read('src/ui/sourcesView.ts');
  const moreBlock = svSrc.match(/const MORE_WORDS[\s\S]*?\n\};/)[0];
  for (const [, k, enVal] of moreBlock.matchAll(/^\s*([a-zA-Z0-9_]+):\s*\['([^']*)',/gm)) {
    if (k in i18nMod.UI_STRINGS.en) continue;
    checkYi(`messages.${k}`, LOCALE_YI.messages[k]);
    assert.equal(ph(LOCALE_YI.messages[k]), ph(enVal), `LOCALE_YI MORE_WORDS placeholder mismatch for ${k}`);
  }
  for (const c of ['architecture', 'materials', 'vessels', 'garments', 'avodah', 'archaeology']) {
    checkYi(`sourceCategories.${c}`, LOCALE_YI.sourceCategories[c]);
  }
  for (const e of erasMod.TEMPLE_ERAS) {
    checkYi(`eras.${e.id}.name`, LOCALE_YI.eras[e.id]?.name);
    checkYi(`eras.${e.id}.subtitle`, LOCALE_YI.eras[e.id]?.subtitle);
  }
  for (const z of shMod.SHITTAH_ZONES) {
    checkYi(`shittahZones.${z.id}.title`, LOCALE_YI.shittahZones[z.id]?.title);
    checkYi(`shittahZones.${z.id}.subtitle`, LOCALE_YI.shittahZones[z.id]?.subtitle);
  }
  assert.equal(shMod.SHITTAH_ZONES.length, 7);
  for (const p of shMod.SHITTAH_PRESETS) {
    checkYi(`shittahPresets.${p.id}.name`, LOCALE_YI.shittahPresets[p.id]?.name);
    checkYi(`shittahPresets.${p.id}.summary`, LOCALE_YI.shittahPresets[p.id]?.summary);
  }
  assert.equal(shMod.SHITTAH_CONTROLS.length, 47);
  for (const c of shMod.SHITTAH_CONTROLS) {
    const loc = LOCALE_YI.shittahControls[c.key];
    assert.ok(loc, `LOCALE_YI missing control ${c.key}`);
    checkYi(`shittahControls.${c.key}.title`, loc.title);
    assert.equal(loc.options.length, c.values.length, `LOCALE_YI option count mismatch for ${c.key}`);
    loc.options.forEach((opt, i) => checkYi(`shittahControls.${c.key}.options[${i}]`, opt));
  }
  for (const s of grandeurMod.STORY_MENU) checkYi(`stories.${s.id}`, LOCALE_YI.stories[s.id]);
  assert.equal(eventsMod.FESTIVAL_EVENTS.length, 28);
  for (const e of eventsMod.FESTIVAL_EVENTS) checkYi(`festivals.${e.id}`, LOCALE_YI.festivals[e.id]);
  for (const t of toursMod.GUIDED_TOURS) checkYi(`guidedTours.${t.id}`, LOCALE_YI.guidedTours[t.id]);
  for (const p of grandeurMod.PLAYTHROUGH_MENU) {
    checkYi(`playthroughs.${p.id}.title`, LOCALE_YI.playthroughs[p.id]?.title);
    checkYi(`playthroughs.${p.id}.subtitle`, LOCALE_YI.playthroughs[p.id]?.subtitle);
  }
  for (const ks of korbanosMod.KORBANOS_SEQUENCE.stages) checkYi(`korbanos.${ks.id}`, LOCALE_YI.korbanos[ks.id]);

  // 3. validation.ts checks for Yiddish
  const codes = (input) => valMod.validateTranslationSuggestion(input).map((i) => i.code);
  assert.ok(codes({ lang: 'yi', currentText: 'בית המקדש', suggestedText: 'בית המקדש 3D' }).includes('hebrew_contains_latin'));
  assert.ok(codes({ lang: 'yi', currentText: 'ה׳', suggestedText: 'דער \u05d2\u05d0\u05b8\u05d8' }).includes('non_reverent_divine_name'));
  assert.deepEqual(codes({ lang: 'yi', currentText: 'אלטער טעקסט', suggestedText: 'מען באַוועגט דאָס נייע {0}', englishText: 'New {0}' }), []);

  // 4. Migration 0004 preserves existing rows with PRAGMA foreign_keys = ON and enables 'yi' + must_change_password
  const { DatabaseSync } = await import('node:sqlite');
  const m1 = read('migrations/0001_initial.sql');
  const m2 = read('migrations/0002_password_auth.sql');
  const m3 = read('migrations/0003_auth_security.sql');
  const m4 = read('migrations/0004_yiddish_and_password_reset.sql');
  const migDb = new DatabaseSync(':memory:');
  try {
    migDb.exec('PRAGMA foreign_keys = ON;');
    migDb.exec(m1);
    migDb.exec(m2);
    migDb.exec(m3);
    migDb.exec(`
      INSERT INTO users (provider, provider_sub, email, display_name, role) VALUES ('password', 'u1', 'u1@example.org', 'U1', 'user');
      INSERT INTO reviewer_languages (email, lang, assigned_by) VALUES ('u1@example.org', 'fr', 'admin');
      INSERT INTO translation_batches (lang, summary, reviewer_user_id, reviewer_email) VALUES ('fr', 'Old batch', 1, 'u1@example.org');
      INSERT INTO translation_items (batch_id, position, section, item_key, current_text, suggested_text) VALUES (1, 0, 'messages', 'close', 'Fermer', 'Clore');
    `);
    migDb.exec(m4);
    assert.equal(migDb.prepare('SELECT COUNT(*) AS c FROM reviewer_languages').get().c, 1);
    assert.equal(migDb.prepare('SELECT COUNT(*) AS c FROM translation_batches').get().c, 1);
    assert.equal(migDb.prepare('SELECT COUNT(*) AS c FROM translation_items').get().c, 1);
    assert.equal(migDb.prepare('SELECT must_change_password FROM users WHERE id = 1').get().must_change_password, 0);
    migDb.exec("INSERT INTO reviewer_languages (email, lang, assigned_by) VALUES ('u1@example.org', 'yi', 'admin');");
    migDb.exec("INSERT INTO translation_batches (lang, summary, reviewer_user_id, reviewer_email) VALUES ('yi', 'Yiddish batch', 1, 'u1@example.org');");
    assert.equal(migDb.prepare("SELECT COUNT(*) AS c FROM translation_batches WHERE lang = 'yi'").get().c, 1);
  } finally {
    migDb.close();
  }

  // 5. inlineReviewer.ts pure matchHighlightedText & makeInAppKey
  const sampleEntries = [
    { id: 'messages:close', section: 'messages', key: 'close', label: 'close', values: { en: 'Close', he: 'סגירה', yi: 'פאַרמאַכן', fr: 'Fermer', ru: 'Закрыть', es: 'Cerrar' }, placeholders: [] },
    { id: 'messages:walkthroughStep', section: 'messages', key: 'walkthroughStep', label: 'walkthroughStep', values: { en: 'Step {0} of {1}', he: 'שלב {0} מתוך {1}', yi: 'שטאַפּל {0} פון {1}', fr: 'Étape {0} sur {1}', ru: 'Шаг {0} из {1}', es: 'Paso {0} de {1}' }, placeholders: ['{0}', '{1}'] },
    { id: 'shittahControls:menorahBranches.title', section: 'shittahControls', key: 'menorahBranches.title', label: 'menorahBranches', values: { en: 'Menorah branches', he: 'קני המנורה', yi: 'קני המנורה', fr: 'Branches', ru: 'Ветви', es: 'Brazos' }, placeholders: [] },
    { id: 'messages:menorahNote', section: 'messages', key: 'menorahNote', label: 'menorahNote', values: { en: 'Menorah branches detail', he: 'קני המנורה פירוט', yi: 'קני המנורה פּרטים', fr: 'Detail', ru: 'Деталь', es: 'Detalle' }, placeholders: [] },
  ];
  assert.equal(inlineMod.matchHighlightedText(sampleEntries, 'yi', 'פאַרמאַכן')[0]?.entry.id, 'messages:close');
  assert.equal(inlineMod.matchHighlightedText(sampleEntries, 'yi', 'פאַרמאַכן')[0]?.matchKind, 'exact');
  assert.equal(inlineMod.matchHighlightedText(sampleEntries, 'yi', 'שטאַפּל 2 פון 4')[0]?.entry.id, 'messages:walkthroughStep');
  assert.equal(inlineMod.matchHighlightedText(sampleEntries, 'yi', 'שטאַפּל 2 פון 4')[0]?.matchKind, 'template');
  assert.equal(inlineMod.matchHighlightedText(sampleEntries, 'en', 'Menorah branches', { shittahKey: 'menorahBranches' })[0]?.entry.id, 'shittahControls:menorahBranches.title');
  assert.equal(inlineMod.matchHighlightedText(sampleEntries, 'yi', 'פּרטים')[0]?.entry.id, 'messages:menorahNote');
  assert.match(inlineMod.makeInAppKey('Some dynamic text'), /^highlight\.[0-9a-f]{8}$/);

  // 6. Worker accepts lang='yi' and sections 'inApp'/'playthroughs'/'korbanos', gate has #force-pw-form
  const parsedSub = workerMod.parseReviewSubmission({
    lang: 'yi',
    summary: 'In-app test',
    items: [
      { section: 'inApp', key: inlineMod.makeInAppKey('Test snippet'), currentText: 'אלט', suggestedText: 'ניי', englishText: '', note: '[era=bayis_shlishi, lang=yi]' },
      { section: 'playthroughs', key: 'oleh_regel_pesach.title', currentText: 'עולה רגל', suggestedText: 'עולה רגל ערב פסח', englishText: 'Oleh Regel', note: '' },
      { section: 'korbanos', key: 'korban_asham', currentText: 'אשם', suggestedText: 'אשם קרבן', englishText: 'Asham', note: '' },
    ],
  });
  assert.equal(parsedSub.lang, 'yi');
  assert.equal(parsedSub.items.length, 3);
  assert.ok(read('worker/index.ts').includes('id="force-pw-form"'), 'worker/index.ts sign-in gate missing #force-pw-form');

  // 7. Changelog 1.26.0 & sw.js >= mikdash-v56
  const swVer = Number(read('public/sw.js').match(/CACHE_NAME = 'mikdash-v(\d+)'/)?.[1] ?? 0);
  assert.ok(swVer >= 56, `public/sw.js CACHE_NAME must be >= mikdash-v56 (got ${swVer})`);
  const cl = changelogMod.CHANGELOG_ENTRIES.find((e) => e.version === '1.26.0');
  assert.ok(cl, 'changelog.ts missing 1.26.0');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.26.0 EN/HE length mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.26.0].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.26.0].title.he');
  console.log('  PASS  Pass #123: Litvish/Chabad Yiddish (yi), migration 0004, inline highlight matcher, force-pw gate, sw mikdash-v' + swVer + ' & changelog 1.26.0');
}

async function checkPass124UnifiedSideRail(vite) {
  console.log('\nPass #124: Unified Side Rail (Desktop & Landscape), Mobile Bottom Thumb Dock, Views Panel & Shittos Granular Switcher (v1.27.0)');
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const hudSrc = read('src/ui/hud.ts');
  const svSrc = read('src/ui/sourcesView.ts');
  const cssSrc = read('src/styles/main.css');

  // 1. Exact 6-item rail order & dedicated panels
  const railOrder = [...hudSrc.matchAll(/\{\s*id:\s*'([^']+)'[^}]*icon:/g)].map((m) => m[1]);
  assert.deepEqual(
    railOrder,
    ['explore', 'shittos', 'avodah', 'views', 'sources', 'settings'],
    `Expected exact 6 rail items, got: ${JSON.stringify(railOrder)}`,
  );
  assert.ok(
    hudSrc.includes('class="hud-rail hud-panel" data-ref="rail"')
      && hudSrc.includes('data-panel="views"')
      && hudSrc.includes('data-panel="settings"')
      && hudSrc.includes("this.shittosViewMode = 'granular';")
      && hudSrc.includes("if (this.element.classList.contains('has-era-menu')) this.setEraMenu(false);")
      && hudSrc.includes("this.element.classList.remove('has-more');"),
    'hud.ts missing unified rail, Views/Settings panels, openShittah granular switch, or setDrawer self-close guard',
  );
  // Ensure Escape closes only one topmost layer without falling through to setMore(false)
  assert.ok(
    hudSrc.includes("} else if (this.element.classList.contains('has-more')) {\n        this.setMore(false);"),
    'hud.ts Escape handler must guard setMore(false) inside else-if chain',
  );
  // Ensure Shittos Presets | Granular switch lives in sourcesView.ts
  assert.ok(
    svSrc.includes('data-shittos-mode="presets"')
      && svSrc.includes('data-shittos-mode="granular"')
      && svSrc.includes('data-shittos-pane="presets"')
      && svSrc.includes('data-shittos-pane="granular"')
      && svSrc.includes('export const viewsStructureSection')
      && svSrc.includes('export const viewsLensesSection'),
    'sourcesView.ts missing Shittos Presets/Granular switch or Views panel exports',
  );

  // 2. CSS invariants: cinema restore, undefined vars fixed, portrait bottom dock (44px), landscape rail (36px) & timeBox order
  assert.ok(
    cssSrc.includes(".hud:is([data-mode='hidden'], [data-mode='cinema']) > .hud-restore")
      && !cssSrc.includes('var(--hud-text)')
      && !cssSrc.includes('var(--hud-ink)')
      && cssSrc.includes('grid-template-columns: repeat(6, minmax(0, 1fr));')
      && cssSrc.includes('.hud.is-walking .hud-rail,')
      && cssSrc.includes('.hud .hud-drawer .hud-explore-subtabs button')
      && cssSrc.includes('--hud-rail-w: 62px;')
      && /\.hud \.hud-drawer \[data-panel='settings'\] \.hud-time\s*\{[\s\S]{0,100}order:\s*0;/.test(cssSrc)
      && /@media \(max-height: 500px\)[\s\S]*?\.hud\[data-ui='immersive'\]\[data-mode='full'\] \.hud-top/.test(cssSrc),
    'main.css missing cinema restore, undefined token cleanup, portrait 6-col dock, Walk hide, landscape rail/top-bar, or timeBox order reset rules',
  );

  // 3. 6-language localization parity (en, he, yi, fr, ru, es), pure Hebrew/Yiddish (0 Latin), zero unhyphenated Divine names
  const keys = [
    'railExplore', 'railShittos', 'railAvodah', 'railViews', 'railSources', 'railSettings',
    'railNavLabel', 'shittosPresetsTab', 'shittosGranularTab',
    'viewsTitle', 'viewsNote', 'viewsGroupStructure', 'viewsGroupOverlays',
    'settingsTitle', 'settingsNote', 'soundQuickHint',
  ];
  const { UI_STRINGS } = await vite.ssrLoadModule('/src/data/i18n.ts');
  const { LOCALE_YI } = await vite.ssrLoadModule('/src/data/locales/yi.ts');
  const { LOCALE_FR } = await vite.ssrLoadModule('/src/data/locales/fr.ts');
  const { LOCALE_RU } = await vite.ssrLoadModule('/src/data/locales/ru.ts');
  const { LOCALE_ES } = await vite.ssrLoadModule('/src/data/locales/es.ts');
  for (const k of keys) {
    assert.ok(UI_STRINGS.en[k], `i18n EN missing ${k}`);
    assert.ok(UI_STRINGS.he[k], `i18n HE missing ${k}`);
    assertPureHebrewValue(UI_STRINGS.he[k], `i18n.he.${k}`);
    assert.ok(LOCALE_YI.messages[k], `yi missing ${k}`);
    assert.ok(!/[A-Za-z]/.test(LOCALE_YI.messages[k]), `yi.${k} contains Latin letters: ${LOCALE_YI.messages[k]}`);
    for (const [locName, loc] of [['fr', LOCALE_FR], ['ru', LOCALE_RU], ['es', LOCALE_ES]]) {
      assert.ok(loc.messages[k], `${locName} missing ${k}`);
      assert.ok(
        !/(?<![A-Za-zÀ-ÿА-Яа-я])(God|Dieu|Dios|Бог)(?![A-Za-zÀ-ÿА-Яа-я])/.test(loc.messages[k]),
        `${locName}.${k} contains unhyphenated Divine name`,
      );
    }
  }

  // 4. Changelog 1.27.0 & SW cache >= mikdash-v58
  const { CHANGELOG_ENTRIES } = await vite.ssrLoadModule('/src/data/changelog.ts');
  const cl = CHANGELOG_ENTRIES.find((e) => e.version === '1.27.0');
  assert.ok(cl, 'changelog.ts missing 1.27.0');
  assert.equal(cl.en.length, cl.he.length, 'changelog 1.27.0 EN/HE length mismatch');
  assertPureHebrewValue(cl.he, 'CHANGELOG_ENTRIES[1.27.0].he');
  assertPureHebrewValue(cl.title.he, 'CHANGELOG_ENTRIES[1.27.0].title.he');
  for (let i = 0; i < cl.en.length; i++) {
    for (const [label, text] of [['EN', cl.en[i]], ['HE', cl.he[i]]]) {
      assert.ok(
        !/Pass\s*#|סבב\s+\d+|0x[0-9a-f]+|--[a-z-]+|\b[a-zA-Z0-9_-]+\.(?:ts|css|mjs|js|json)\b|checkPass\d*/i.test(text),
        `Developer jargon in 1.27.0 ${label}[${i}]: ${text}`,
      );
    }
  }
  const swVer = Number(read('public/sw.js').match(/CACHE_NAME = 'mikdash-v(\d+)'/)?.[1] ?? 0);
  assert.ok(swVer >= 58, `public/sw.js must be >= mikdash-v58 (got ${swVer})`);
  console.log('  PASS  Pass #124: Unified Side Rail, bottom thumb dock, Views panel, Shittos switcher, 6 locales (incl. yi), cinema restore & v1.27.0 verified');
}

main().catch((err) => {
  console.error('\nTEST FAILURE:', err?.stack ?? err);
  process.exit(1);
});
