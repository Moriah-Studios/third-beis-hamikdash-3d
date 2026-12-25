#!/usr/bin/env node
/**
 * Hidden chambers, step 0, and the three repairs on the mount: what a visitor can reach on foot, who sits or sleeps where, which zone a
 * chamber is in, and what shows in the stairs of the gates.
 *
 *   node scripts/test-chambers-step0.mjs                 # everything, about a minute
 *   node scripts/test-chambers-step0.mjs --part=mount    # one part: data, watch, mount, walk:<era>, planes:<era>
 *
 * The parts run in processes of their own, at most four at a time.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
const SELF = fileURLToPath(import.meta.url);
const ERAS = ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'];
const PARTS = [
  'walk:bayis_shlishi', 'walk:bayis_sheni', 'watch', 'walk:bayis_sheni_ezra', 'walk:bayis_rishon', 'mount', 'data', ...ERAS.map((era) => `planes:${era}`),
];

const middle = ([a, b]) => (a + b) / 2;
/** x and z in metres, then the height of the smooth, the fine and the coarse ground in the commit before this change (8997b690). All of it is outside the Herodian wall. */
const GROUND_BEFORE = [
  [-127, -241, 0.153, 0.1046, -0.2815], [-126, -263, 1.4057, 1.3773, 1.3557], [-17, -237, -5.6951, -5.7225, -5.7464],
  [-17, -258, -4.5477, -4.5307, -4.5051], [92, -232, -15.3542, -15.3529, -15.3414], [93, -254, -13.6006, -13.5978, -13.5708],
  [139, -157, -22.1772, -22.2079, -22.237], [161, -156, -27.0472, -27.0883, -27.1609], [132, 7, -25.0527, -25.0497, -25.0449],
  [154, 8, -31.6549, -31.6534, -31.6547], [126, 171, -33.9887, -34.0189, -34.0719], [148, 172, -37.58, -37.6001, -37.6269],
  [78, 246, -30.018, -30.0548, -30.5654], [79, 268, -29.7078, -30.2089, -31.352], [-20, 248, -25.8353, -25.2346, -24.118],
  [-19, 270, -22.3628, -22.5642, -22.9283], [-118, 250, -34.1835, -34.1708, -34], [-117, 272, -37.4912, -37.4428, -37.3311],
  [-163, 227, -32.1176, -32.1328, -32.0403], [-185, 228, -32.1087, -32.0918, -32.1408], [-164, 178, -23.2287, -23.2222, -23.2239],
  [-186, 178, -21.2198, -21.2807, -21.4153], [-164, 129, -20.1208, -20.1475, -20.1688], [-186, 129, -19.747, -19.7342, -19.7416],
  [-166, 55, -17.8137, -17.8026, -17.741], [-188, 56, -17.2737, -17.2781, -17.32], [-171, -66, -16.4709, -16.4718, -16.4782],
  [-193, -65, -16.4423, -16.4429, -16.4581], [-175, -188, -16.2489, -16.2223, -16.138], [-197, -187, -16.2136, -16.1597, -12.6463],
  [-48, 250, -25.3168, -24.7269, -23.2608], [-48, 258, -22.6727, -22.6997, -22.7365], [-48, 286, -24.9454, -25.8043, -27.6594],
  [26, 248, -26.4889, -25.9697, -24.9054], [26, 256, -24.0147, -24.3123, -23.5859], [26, 284, -25.4025, -25.9011, -26.2625],
  [140, 480, -85.9636, -85.9477, -85.951], [-300, 260, -16.3137, -16.3395, -16.3401], [0, 700, -76.6533, -76.6862, -76.6555],
  [400, 0, -28.9141, -28.9381, -29.017],
];

const asked = process.argv.find((word) => word.startsWith('--part='))?.slice(7);
if (asked) {
  assert.ok(PARTS.includes(asked), `Unknown part ${asked}. There are ${PARTS.join(', ')}`);
  process.exit(await runPart(asked));
}

const started = performance.now();
const queue = PARTS.map((part) => part.startsWith('planes:')
  // The audit counts faces that share a plane in everything the era draws. Its exit code speaks for the default readings only, so what another reading adds is looked for in its report.
  ? { part, args: [resolve(ROOT, 'scripts/audit-coplanar.mjs'), `--era=${part.slice(7)}`] }
  : { part, args: [SELF, `--part=${part}`] });
const failed = [];
await Promise.all(Array.from({ length: Math.min(4, Math.max(1, availableParallelism() >> 1)) }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const { part, args } = job;
    const [code, text] = await new Promise((done) => {
      const child = spawn(process.execPath, args, { cwd: ROOT });
      let said = '';
      for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => { said += chunk; });
      child.on('close', (status) => done([status, said]));
    });
    const bad = code !== 0 || (part.startsWith('planes:') && text.includes('one Shittah reading adds'));
    if (bad) failed.push(part);
    if (!part.startsWith('planes:') || bad) process.stdout.write(text);
    else console.log(`  PASS  ${part.slice(7)}: no two faces share a plane, in the default readings and in each other one`);
  }
}));
console.log(`${failed.length ? `FAILED: ${failed.join(', ')}` : 'All parts passed'} in ${((performance.now() - started) / 1000).toFixed(1)} s`);
process.exit(failed.length ? 1 : 0);

// ---------------------------------------------------------------------------

async function runPart(part) {
  const { createServer } = await import('vite');
  /** Names that the app keeps to itself, and that these checks look at. */
  const peek = {
    '/src/engine/visibility.ts': 'export { classifySubterranean as __classifySubterranean };',
    // Notes each figure and each thing that the festivals put down. `figure` tells whether it sits.
    '/src/builders/festivalStaging.ts': `
      { const made = new WeakMap(), { shape, figure, still, many } = Kit.prototype;
        Kit.prototype.shape = function (key, make) { const g = shape.call(this, key, make); if (!made.has(g)) made.set(g, { key }); return g; };
        Kit.prototype.figure = function (key, tier, garb, pose, hold) { const g = figure.call(this, key, tier, garb, pose, hold); made.set(g, { key, person: true, seat: pose?.seat }); return g; };
        Kit.prototype.still = function (name, source, parts, ...rest) { for (const p of parts) globalThis.__staged?.push({ name, at: p.at, turn: p.turn ?? 0, ...made.get(p.shape) }); return still.call(this, name, source, parts, ...rest); };
        Kit.prototype.many = function (name, source, g, spots, ...rest) { for (const p of spots) globalThis.__staged?.push({ name, at: p.at, turn: p.turn ?? 0, ...made.get(g) }); return many.call(this, name, source, g, spots, ...rest); }; }`,
  };
  const vite = await createServer({
    root: ROOT, configFile: false, appType: 'custom', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [{ name: 'peek', transform: (code, id) => { const more = peek[id.slice(ROOT.length)]; return more ? `${code}\n${more}` : undefined; } }],
  });
  const load = (path) => vite.ssrLoadModule(`/src/${path}.ts`);
  // Without a browser no picture loads and nothing is painted.
  const pen = new Proxy({}, {
    get: (_, key) => (key === 'getImageData' || key === 'createImageData'
      ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
      : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
    set: () => true,
  });
  globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };
  globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  const { warn } = console;
  console.warn = (...words) => { if (!/did not load|aerial/i.test(String(words[0]))) warn(...words); };

  let bad = 0;
  const check = async (name, run) => {
    try {
      const note = await run();
      console.log(`  PASS  ${name}${note ? ` — ${note}` : ''}`);
    } catch (error) {
      bad += 1;
      console.log(`  FAIL  ${name}\n        ${String(error?.message ?? error).split('\n').slice(0, 14).join('\n        ')}`);
    }
  };
  const [kind, era] = part.split(':');
  await { data: checkData, watch: checkWatch, mount: checkMount, walk: checkWalk }[kind]({ load, check, era });
  await vite.close();
  return bad ? 1 : 0;
}

/** The catalog, and the zones that it gives. */
async function checkData({ load, check }) {
  const { CHAMBERS, MOKED_BEDDING, chamber, chamberStands } = await load('data/chamberCatalog');
  const { kedushahZoneAt, korbanosLawForZone } = await load('data/kedushahZones');
  const { DEFAULT_SHITTAH } = await load('data/shittahDefaults');
  const { SOURCE_ENTRIES } = await load('data/sources');
  const { CERTAINTY_META } = await load('data/certaintyLevels');
  const { WALL_COLLIDERS, validateBlueprint } = await load('data/dimensions');
  const inReading = (row) => ({ ...DEFAULT_SHITTAH, ...Object.fromEntries(Object.entries(row.when ?? {}).map(([key, values]) => [key, values[0]])) });

  await check('the catalog has 79 chambers, each with a box, a zone, a certainty and a source that exists', () => {
    assert.equal(CHAMBERS.length, 79);
    for (const field of ['id', 'ref']) assert.equal(new Set(CHAMBERS.map((row) => row[field])).size, 79, `Two rows share one ${field}`);
    const sources = new Set(SOURCE_ENTRIES.map(({ id }) => id));
    for (const row of CHAMBERS) {
      assert.ok(sources.has(row.sourceId), `${row.id}: no source ${row.sourceId}`);
      assert.ok(CERTAINTY_META[row.certainty], `${row.id}: no certainty ${row.certainty}`);
      assert.ok(ERAS.includes(row.era) && row.kedushahZone && typeof row.expectedWalkable === 'boolean', `${row.id}: a field is missing`);
      for (const { box } of [row, ...row.rooms]) for (const axis of ['x', 'y', 'z']) assert.ok(box[axis][0] < box[axis][1], `${row.id}: the box has no size along ${axis}`);
      if (row.located && row.expectedWalkable) assert.ok(row.id === 'sheni-levite-posts' || row.rooms.some(({ door }) => door), `${row.id}: a room that one can enter has no door`);
    }
  });
  // `chamberCatalog.ts` is long, and the first download has a limit. The engine takes its boxes from `chamberPlaces.ts`.
  await check('the engine and the catalog share their boxes, and nothing that starts with the page imports the catalog', async () => {
    const { MOKED } = await load('data/chamberPlaces');
    assert.deepEqual(chamber('sheni-moked-tevilah-stair').box, MOKED.stair);
    assert.deepEqual(chamber('sheni-moked').box, MOKED.hall);
    for (const file of ['src/engine/portalCells.ts', 'src/engine/visibility.ts', 'src/data/chamberPlaces.ts']) {
      assert.doesNotMatch(readFileSync(resolve(ROOT, file), 'utf8'), /from '[^']*\/(?:chamberCatalog|kedushahZones)'/, file);
    }
  });
  await check('the app gives each chamber the zone that the catalog names', () => {
    let rooms = 0;
    for (const row of CHAMBERS) {
      // The posts of the Levi'im are spread over the whole mount.
      if (!row.located || row.id === 'sheni-levite-posts') continue;
      const reading = inReading(row);
      assert.ok(chamberStands(row, reading));
      for (const { box, zone } of row.rooms) {
        assert.equal(kedushahZoneAt(row.era, middle(box.x), middle(box.z), reading, box.y[0]).id, zone ?? row.kedushahZone, `${row.id}, at ${middle(box.x)}, ${box.y[0]}, ${middle(box.z)}`);
        rooms += 1;
      }
    }
    return `${rooms} rooms`;
  });
  await check('H12: the upper rooms over the Azarah and Lishkas Parhedrin are Chol, and only at their own height', () => {
    // Roofs and upper rooms were not made holy (Pesachim 85b, Beis HaBechirah 6:7).
    for (const id of ['sheni-avtinas', 'sheni-nitzotz']) {
      const { box: { x, y, z } } = chamber(id).rooms.find((room) => (room.zone ?? chamber(id).kedushahZone) === 'azarah_upper_rooms');
      const at = (height) => kedushahZoneAt('bayis_sheni', middle(x), middle(z), DEFAULT_SHITTAH, height);
      assert.equal(at(y[0]).id, 'azarah_upper_rooms');
      assert.ok(at(y[0]).level < 6, `${id} is as holy as the Azarah`);
      assert.ok(at(16.04).level >= 6, `Under ${id} is the Azarah`);
    }
    // Lishkas Parhedrin was not holy, since the Kohen Gadol slept there (Tosafos, Yoma 8b).
    const { box: { x, y, z } } = chamber('sheni-parhedrin').rooms[0];
    const room = kedushahZoneAt('bayis_sheni', middle(x), middle(z), DEFAULT_SHITTAH, y[0]);
    assert.equal(room.id, 'lishkas_parhedrin');
    assert.ok(room.level < 6);
  });
  await check('H12: the Lishkos HaKodesh of the Third Temple are holy, and Kodshei Kodashim are eaten there (Yechezkel 42:13-14)', () => {
    const { rooms } = chamber('shlishi-lishkos-hakodesh');
    const holy = rooms.filter(({ zone }) => zone !== 'har_habayis');
    assert.ok(holy.length && holy.length < rooms.length, 'The walk of ten amos between the rows is not a chamber');
    for (const { box } of holy) {
      const zone = kedushahZoneAt('bayis_shlishi', middle(box.x), middle(box.z), DEFAULT_SHITTAH, box.y[0]);
      assert.equal(zone.id, 'lishkos_hakodesh');
      assert.ok(zone.level >= 6, 'It must be as holy as the Azarah');
      assert.ok(korbanosLawForZone(zone, middle(box.x), middle(box.z), 'bayis_shlishi'), 'It needs a law of what is eaten there');
    }
  });
  await check('H12: the Aliyah over the Kodesh HaKodashim keeps its stricter law (Pesachim 86a, Beis HaBechirah 7:23)', () => {
    const aliyah = CHAMBERS.flatMap((row) => row.rooms.map((room) => ({ row, room }))).filter(({ row, room }) => (room.zone ?? row.kedushahZone) === 'aliyah_above_devir');
    assert.ok(aliyah.length, 'The catalog has no room over the Kodesh HaKodashim');
    for (const { row, room: { box } } of aliyah) {
      const above = kedushahZoneAt(row.era, middle(box.x), middle(box.z), inReading(row), box.y[0]);
      const below = kedushahZoneAt(row.era, middle(box.x), middle(box.z), inReading(row), 22.1);
      assert.equal(above.id, 'aliyah_above_devir');
      assert.equal(below.id, 'kodesh_hakodashim');
      assert.equal(above.level, below.level, 'It is entered once in seven years, so its level may not fall');
    }
  });
  await check('without a height the zones are those of the plan, as the compiled Rust code has them', () => {
    // `bloodWasm.ts` and its tests compare this plan with their own, so the upper rooms may not change it.
    for (const id of ['sheni-avtinas', 'sheni-nitzotz', 'sheni-parhedrin', 'shlishi-lishkos-hakodesh']) {
      const row = chamber(id);
      for (const { box } of row.rooms) assert.ok(!['azarah_upper_rooms', 'lishkas_parhedrin', 'lishkos_hakodesh'].includes(kedushahZoneAt(row.era, middle(box.x), middle(box.z), DEFAULT_SHITTAH).id), id);
    }
  });
  await check('H2: all bedding in Beis HaMoked lies short of the Kodesh line at z = -67.5 (Middos 1:6-8, Beis HaBechirah 8:6)', () => {
    const { ledges, floor, mat } = MOKED_BEDDING;
    let nearest = Math.max(ledges.stone[1], ledges.bedding[1]);
    for (const [, z, turn] of floor) {
      // The mat, with the folded garments at its head.
      for (const [u, v] of [[-mat.half, -mat.long / 2], [mat.half, -mat.long / 2], [-0.36, mat.long / 2 + 0.45], [0.36, mat.long / 2 + 0.45], [-mat.half, mat.long / 2], [mat.half, mat.long / 2]]) {
        nearest = Math.max(nearest, z - u * Math.sin(turn) + v * Math.cos(turn));
      }
    }
    assert.ok(nearest <= -67.9 + 1e-9, `Bedding reaches z = ${nearest}`);
    return `the nearest is at z = ${nearest.toFixed(2)}`;
  });
  await check('the colliders of the plan still have the 36 guard rooms and the 4 kitchens, and the blueprint has no fault', () => {
    assert.deepEqual(validateBlueprint(240), []);
    for (const id of ['shlishi-gate-rooms', 'shlishi-corner-kitchens']) for (const { box } of chamber(id).rooms) {
      const [x, z] = [middle(box.x), middle(box.z)];
      assert.ok(WALL_COLLIDERS.some((wall) => x > wall.x[0] && x < wall.x[1] && z > wall.z[0] && z < wall.z[1]), `${id}: WALL_COLLIDERS has nothing at ${x}, ${z}`);
    }
  });
}

/** H1: the night watch of Rosh Chodesh, as the festivals build it. */
async function checkWatch({ load, check }) {
  const THREE = await import('three');
  const { buildFestivalStaging } = await load('builders/festivalStaging');
  const { createMaterialLibrary } = await load('materials/textures');
  const { kedushahZoneAt } = await load('data/kedushahZones');
  const { DEFAULT_SHITTAH } = await load('data/shittahDefaults');
  const festival = buildFestivalStaging(createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low'), new THREE.Group());
  for (const era of ['mishkan', 'shiloh', 'givon', ...ERAS]) for (const stage of ['rc_night_watch', 'rc_inspection']) {
    await check(`H1: ${era}, ${stage}: no one sits or sleeps in the holy court`, () => {
      globalThis.__staged = [];
      festival.setStage(null, null, era);
      festival.setStage('rosh_chodesh', stage, era);
      festival.update(1);
      const staged = globalThis.__staged;
      if (!staged.length) return 'built with the stage before';
      const watch = staged.filter(({ name }) => name === 'the watch by the fire');
      assert.ok(watch.length >= 3, 'The watch by the fire was not found, so nothing is proved');
      const resting = staged.filter(({ key = '', seat }) => seat || /^(sleeper|elder with the keys|bench of the watch)/.test(key));
      for (const { key, at: [x, y, z], turn } of resting) {
        // A sleeper is 3½ amos from head to foot.
        for (const reach of /^sleeper/.test(key) ? [-1.75, 0, 1.95] : [0]) {
          const [px, pz] = [x + Math.sin(turn) * reach, z + Math.cos(turn) * reach];
          const zone = kedushahZoneAt(era, px, pz, DEFAULT_SHITTAH, y + 0.5);
          assert.ok(zone.level <= 4, `${key} at (${px.toFixed(1)}, ${pz.toFixed(1)}) is in ${zone.id}`);
          if (era.startsWith('bayis_sheni')) assert.ok(pz < -67.5, `${key} at z = ${pz.toFixed(2)} is not in the outer half of Beis HaMoked`);
        }
      }
      const sleepers = resting.filter(({ key }) => /^sleeper/.test(key)).length;
      if (era === 'bayis_rishon' || era === 'bayis_shlishi') assert.equal(resting.length, 0, 'No source tells of a Beis HaMoked here, so the watch stands');
      assert.ok(!staged.some(({ name }) => name === 'Beis HaMoked'), 'A second Beis HaMoked is built over the first');
      return `${watch.length} things by the fire, ${resting.length} at rest, ${sleepers} asleep`;
    });
  }
  festival.dispose();
}

/** The open stairs of the Huldah Gates, and the ground under and round them. */
async function checkMount({ load, check }) {
  const THREE = await import('three');
  const { terrainHeightAt, drawnTerrainHeightAt } = await load('engine/scene');
  const { buildHuldahInterior, huldahLayout } = await load('builders/huldahInteriors');
  const { HERODIAN_WORLD_METERS, HERODIAN_WALLS_AMOS } = await load('data/herodianMount');
  const { __classifySubterranean: classify } = await load('engine/visibility');
  const yaw = HERODIAN_WALLS_AMOS.southYaw;
  for (const [name, bays] of [['Double', 2], ['Triple', 3]]) {
    const gate = HERODIAN_WORLD_METERS[bays === 2 ? 'doubleGate' : 'tripleGate'];
    const layout = huldahLayout(false, bays);
    const { half, shaft, exit, floor } = layout;
    const world = (u, d) => [gate[0] + u * Math.cos(yaw) + d * Math.sin(yaw), gate[1] - u * Math.sin(yaw) + d * Math.cos(yaw)];
    await check(`${name} Gate: the hill stays below every tread, on the smooth, the fine and the coarse ground`, () => {
      let least = Infinity;
      for (let d = exit; d <= shaft + 6; d += 0.25) for (let u = -half; u <= half + 1e-6; u += half / 8) {
        const [x, z] = world(u, d);
        for (const y of [terrainHeightAt(x, z), drawnTerrainHeightAt(x, z, false), drawnTerrainHeightAt(x, z, true)]) least = Math.min(least, floor(d) - y);
      }
      assert.ok(least > 1, `The ground comes within ${least.toFixed(2)} m of the stairs`);
      return `at least ${least.toFixed(1)} m below`;
    });
    await check(`${name} Gate: whoever looks down from the court sees stairs, also when the tunnel is hidden`, () => {
      const kept = [];
      const group = buildHuldahInterior(layout, gate, yaw, { material: (one) => kept.push(one), mesh: () => {} });
      group.updateMatrixWorld(true);
      const open = group.children.filter((child) => classify(child) === undefined);
      assert.ok(open.length === 1 && group.children.length > 1, 'The open stairs must be one group, apart from the tunnel');
      const ray = new THREE.Raycaster();
      for (let d = exit + 0.2; d <= shaft + 5; d += 0.4) for (const u of [-0.98, -0.5, 0.03, 0.5, 0.98]) {
        const [x, z] = world(u * half, d);
        ray.set(new THREE.Vector3(x, 40, z), new THREE.Vector3(0, -1, 0));
        const hit = ray.intersectObject(open[0], true)[0];
        assert.ok(hit && Math.abs(hit.point.y - floor(d)) < 0.5, `Nothing to stand on ${(d - exit).toFixed(1)} m from the exit`);
      }
      group.traverse((o) => o.geometry?.dispose());
      for (const material of kept) material.dispose();
    });
  }
  await check('in the finished era, no mesh holds both the open stairs and the tunnel of a Huldah Gate', async () => {
    const { buildTempleEras } = await load('builders/templeEras');
    const { createMaterialLibrary } = await load('materials/textures');
    const materials = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
    const { buildTempleArchitecture } = await load('builders/templeArchitecture');
    const { buildSacredVessels } = await load('builders/sacredVessels');
    const third = new THREE.Group().add(buildTempleArchitecture(materials).group, buildSacredVessels(materials).group);
    const eras = buildTempleEras(materials, [third], { persistentGeometryCache: false });
    eras.setEra('bayis_sheni');
    const home = { tunnel: 0, open: 0 };
    eras.group.traverse((mesh) => {
      if (!mesh.isMesh || mesh.material.name !== 'huldah-ashlar') return;
      if (classify(mesh)) home.tunnel += 1;
      else {
        home.open += 1;
        assert.match(mesh.parent.name, /^Huldah (Double|Triple) Gate open stair$/, 'The masonry of the tunnel is merged into the rest of the era');
      }
    });
    assert.deepEqual(home, { tunnel: 2, open: 2 });
  });
  await check('the tunnels of the Huldah Gates are drawn for whoever can look down into them from the court, and not for others', async () => {
    const { PortalVisibilityGraph } = await load('engine/portalCells');
    const graph = new PortalVisibilityGraph({ era: 'bayis_sheni' });
    const sees = (gate, ...eye) => {
      const [x, z] = HERODIAN_WORLD_METERS[gate];
      return graph.looksIntoHuldah(new THREE.Vector3(...eye), new THREE.Box3(new THREE.Vector3(x - 4, -10, z - 40), new THREE.Vector3(x + 4, -2, z - 10)));
    };
    for (const [gate, x] of [['doubleGate', -49], ['tripleGate', 25]]) {
      for (const eye of [[x, 6, 160], [x, 45, 140], [x + 15, 14, 165]]) assert.ok(sees(gate, ...eye), `${gate}: hidden from ${eye}`);
      // From the south, from over the hood (30 m up it is just too steep), from beside the stairs, along the paving, and from within the walls of the Azarah and of Ezras Nashim.
      for (const eye of [[x, 6, 240], [x, 30, 180], [x, 60, 195], [x + 40, 20, 195], [x, 2, 60], [-20, 9.5, -10], [50, 5, 0]]) assert.ok(!sees(gate, ...eye), `${gate}: drawn for ${eye}`);
    }
  });
  await check('the ground outside the Herodian wall is as it was before this change', () => {
    for (const [x, z, ...before] of GROUND_BEFORE) {
      const now = [terrainHeightAt(x, z), drawnTerrainHeightAt(x, z, false), drawnTerrainHeightAt(x, z, true)];
      now.forEach((y, i) => assert.ok(Math.abs(y - before[i]) < 5e-4, `(${x}, ${z}) moved by ${(y - before[i]).toFixed(4)} m`));
    }
    return `${GROUND_BEFORE.length} places, 0.000 m`;
  });
}

/** On foot from the entrance of the mount into each room, and through the gates that were repaired. */
async function checkWalk({ load, check, era }) {
  const { WalkGround, AZARAH_GATES, RISHON_SOUTH_GATE } = await load('cinematic/flythrough');
  const { CHAMBERS, chamber, chamberStands } = await load('data/chamberCatalog');
  const { DEFAULT_SHITTAH } = await load('data/shittahDefaults');
  const { SHENI_WATCH } = await load('data/events');
  const { sheniWatchPost } = await load('data/harHabayisLife');
  const { ERA_LAYOUT } = await load('data/eras');
  const ground = new WalkGround();
  ground.setEra(era);

  /** Holds the forward key along the points at three paces, and back again. A wall stops him. */
  const follow = (label, points, end) => {
    for (const pace of [0.06, 0.25, 1.2]) for (const way of [points, [...points].reverse()]) {
      let at = [...ground.stand(...way[0], (way === points ? 0 : end) + 2)];
      for (const [x, z] of way) for (let still = 0, left = Math.hypot(x - at[0], z - at[2]); left > 0.02;) {
        const go = Math.min(left, pace) / left;
        const next = [...ground.step(at, (x - at[0]) * go, (z - at[2]) * go)];
        const now = Math.hypot(x - next[0], z - next[2]);
        still = now > left - 1e-3 ? still + 1 : 0;
        assert.ok(still < 12, `${label}, pace ${pace}: stopped at ${at.map((v) => v.toFixed(2))} on the way to ${[x, z]}`);
        assert.ok(ground.holds(next), `${label}: ${next.map((v) => v.toFixed(2))} is not a place to stand`);
        [at, left] = [next, now];
      }
      if (way === points) assert.ok(Math.abs(at[1] - end) < 0.12, `${label} ends at height ${at[1].toFixed(2)} and not at ${end}`);
    }
  };

  if (era === 'bayis_rishon') await check('Bayis Rishon: up the south stairs, through both south gates, and into the great court', () => {
    const { outerCourt: { z1 }, innerCourt: { x1, z1: inner } } = ERA_LAYOUT.bayis_rishon;
    for (const u of [-7, 0, 7]) {
      follow(`south gates at ${u}`, [[u, 262], [u, 252], [u, 240], [u, z1 + 8], [u, z1 - 4], [u, inner + 10]], 0.03);
      follow('on to the gate of the inner court', [[u, z1 - 4], [40, z1 - 12], [40, 0], [x1 - 4, 0]], 0.06);
    }
    // The openings are as wide as they are drawn, and the wall beside them is whole.
    for (const s of [-1, 1]) {
      for (const z of [z1 + 2, 248]) {
        assert.ok(!ground.blocked(s * (RISHON_SOUTH_GATE.half - 0.5), z, 0.05), `The gate at z = ${z} is too narrow`);
        assert.ok(ground.blocked(s * (RISHON_SOUTH_GATE.half + 1), z, 0.05), `The gate at z = ${z} has no pier`);
      }
      assert.ok(ground.blocked(s * 40, z1 + 2, 0.05));
    }
  });

  if (era === 'bayis_sheni') await check('Bayis Sheni: from each entrance of the Soreg up the stairs beside it into the Azarah, and out again', () => {
    const { levels, azarah: { halfWidth } } = ERA_LAYOUT.bayis_sheni;
    const line = halfWidth + 3, { turn, landing, deep, past } = AZARAH_GATES;
    let flights = 0;
    for (const sheniChambersOrder of ['middos', 'rambam']) {
      ground.setShittah({ ...DEFAULT_SHITTAH, sheniChambersOrder });
      for (const { x, side, ends } of AZARAH_GATES.gates) for (const [i, end] of ends.entries()) {
        if (end !== 'joint') continue;
        const e = i ? 1 : -1, z = (d) => side * (line + d), [out, up] = [z((deep + turn.parapet) / 2), z(1.9)];
        const joint = x + e * (landing + (levels.kohanim - turn.height) - 0.5 + past.joint);
        follow(`gate ${x} ${side < 0 ? 'north' : 'south'}, ${e < 0 ? 'west' : 'east'}`, [[x, side * 92], [x, z(8.4)], [x, out], [joint, out], [joint, up], [x, up], [x, side * 60]], levels.kohanim);
        flights += 1;
      }
    }
    assert.equal(flights, 12);
    // Each gate of the Azarah has a way down that ends beside its own entrance through the Soreg.
    assert.ok(AZARAH_GATES.gates.every(({ ends }) => ends.includes('joint')));
    ground.setShittah(DEFAULT_SHITTAH);
    return `${flights} flights, up and down at three paces`;
  });

  await check(`${era}: on foot from the entrance into every chamber of the catalog that has a way in`, () => {
    // A small step finds doors of four amos, also where they stand at an angle to the grid.
    const { from, step, inside } = {
      bayis_shlishi: { from: [256, 0], step: 1, inside: ([x, , z]) => Math.abs(x) < 258 && Math.abs(z) < 258 },
      bayis_sheni: { from: [185, 0], step: 0.8, inside: ([x, y, z]) => (Math.abs(z) < 96 && x > -180 && x < 190) || y < -1 },
      bayis_sheni_ezra: { from: [195, 0], step: 0.8, inside: ([x, , z]) => Math.abs(z) < 96 && x > -180 && x < 200 },
      bayis_rishon: { from: [230, 0], step: 1, inside: ([x, , z]) => Math.abs(z) < 110 && x > -215 && x < 235 },
    }[era];
    const reading = { ...DEFAULT_SHITTAH, ...(era === 'bayis_shlishi' ? { ezrasNashim: 'included' } : {}) };
    ground.setShittah(reading);
    const first = [...ground.stand(...from)];
    const key = ([x, y, z]) => `${Math.round(x / step)},${Math.round(z / step)},${Math.round(y / 1.5)}`;
    const seen = new Set([key(first)]), places = [first];
    for (let i = 0; i < places.length; i++) for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const to = [...ground.step(places[i], dx, dz)];
      if (!inside(to) || seen.has(key(to))) continue;
      seen.add(key(to));
      places.push(to);
    }
    const wrong = [];
    const reached = new Map();
    for (const row of CHAMBERS) {
      if (row.era !== era || !row.located || row.id === 'sheni-levite-posts' || !chamberStands(row, reading)) continue;
      for (const [i, { box: { x, y, z }, walkable = row.expectedWalkable }] of row.rooms.entries()) {
        const edge = 0.45;
        const got = x[1] - x[0] > 1.2
          ? places.some(([px, py, pz]) => px > x[0] + edge && px < x[1] - edge && pz > z[0] + edge && pz < z[1] - edge && py >= y[0] - 1 && py < y[1])
          : places.some(([px, py, pz]) => Math.hypot(px - middle(x), pz - middle(z)) < 1.5 && Math.abs(py - y[0]) < 1.2);
        if (got !== walkable) wrong.push(`${row.id}, room ${i + 1}: ${got ? 'can be entered, though the catalog says no' : 'cannot be entered'}`);
        if (got) reached.set(row.id, (reached.get(row.id) ?? 0) + 1);
      }
    }
    assert.deepEqual(wrong, []);
    if (era === 'bayis_shlishi') {
      assert.equal(reached.get('shlishi-corner-kitchens'), 4, 'The four kitchens (Yechezkel 46:21-24)');
      assert.equal(reached.get('shlishi-gate-rooms'), 36, 'The six Ta\u2019im in each of the six gates (Yechezkel 40:10)');
      const walk = chamber('shlishi-lishkos-hakodesh').rooms.filter(({ walkable }) => walkable).length;
      assert.ok(walk && reached.get('shlishi-lishkos-hakodesh') === walk, 'The walk of ten amos before the Lishkos (Yechezkel 42:4)');
    }
    return `${[...reached.values()].reduce((a, b) => a + b, 0)} rooms of ${reached.size} chambers, from ${places.length} places`;
  });

  if (era === 'bayis_sheni') await check('Bayis Sheni: the 21 posts of the Levi’im and the 3 of the Kohanim are on firm ground or in their upper rooms (Middos 1:1)', () => {
    const upper = ['sheni-nitzotz', 'sheni-avtinas'].flatMap((id) => chamber(id).rooms.map(({ box }) => box));
    for (const post of [...SHENI_WATCH.leviim, ...SHENI_WATCH.kohanim]) {
      const [x, y, z] = sheniWatchPost(post);
      // No stair leads a visitor to Beis HaNitzotz and Beis Avtinas yet, so those two posts are only placed in their rooms.
      if (y > 30) {
        assert.ok(upper.some((box) => x > box.x[0] && x < box.x[1] && z > box.z[0] && z < box.z[1] && y > box.y[0] - 0.1 && y < box.y[1]), `The post at ${[x, y, z]} is not in its room`);
        continue;
      }
      const spot = ground.stand(x, z, y + 2);
      assert.ok(Math.hypot(spot[0] - x, spot[2] - z) < 1.6 && Math.abs(spot[1] - y) < 1.2, `No ground at ${[x, y, z]}: ${spot.map((v) => v.toFixed(1))}`);
    }
  });
}
