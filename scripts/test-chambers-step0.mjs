#!/usr/bin/env node
/**
 * Hidden chambers, step 0, and the three repairs on the mount: what a visitor can reach on foot, who sits or sleeps where, which zone a
 * chamber is in, and what shows in the stairs of the gates.
 *
 *   node scripts/test-chambers-step0.mjs                 # everything, about a minute
 *   node scripts/test-chambers-step0.mjs --part=mount    # one part: data, watch, mount, court, court:<plan>, south, walk:<era>, planes:<era>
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
  'court:middos', 'court:haetz_rear', 'court:rambam', 'court:rambam_haetz_rear', 'court', 'walk:bayis_shlishi', 'walk:bayis_sheni', 'watch', 'south', 'walk:bayis_sheni_ezra', 'walk:bayis_rishon', 'mount', 'data', ...ERAS.map((era) => `planes:${era}`),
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
    '/src/builders/shittahVisuals.ts': 'export { VARIANT_VISIBILITY as __variants };',
    // Notes each figure and each thing that the festivals put down. `figure` tells whether it sits.
    '/src/builders/festivalStaging.ts': `
      { const made = new WeakMap(), { shape, figure, still, many } = Kit.prototype;
        Kit.prototype.shape = function (key, make) { const g = shape.call(this, key, make); if (!made.has(g)) made.set(g, { key }); return g; };
        Kit.prototype.figure = function (key, tier, garb, pose, hold) { const g = figure.call(this, key, tier, garb, pose, hold); made.set(g, { key, person: true, seat: pose?.seat }); return g; };
        Kit.prototype.still = function (name, source, parts, ...rest) { for (const p of parts) globalThis.__staged?.push({ name, at: p.at, turn: p.turn ?? 0, shape: p.shape, size: p.size ?? 1, ...made.get(p.shape) }); return still.call(this, name, source, parts, ...rest); };
        Kit.prototype.many = function (name, source, g, spots, ...rest) { for (const p of spots) globalThis.__staged?.push({ name, at: p.at, turn: p.turn ?? 0, shape: g, size: p.size ?? 1, ...made.get(g) }); return many.call(this, name, source, g, spots, ...rest); }; }`,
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
      console.log(`  FAIL  ${name}\n        ${String(error?.message ?? error).split("\n").slice(0, 34).join('\n        ')}`);
    }
  };
  const [kind, era] = part.split(':');
  await { data: checkData, watch: checkWatch, mount: checkMount, court: checkCourt, south: checkSouth, walk: checkWalk }[kind]({ load, check, era });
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
  const firstOf = ({ when }) => Object.fromEntries(Object.entries(when ?? {}).map(([key, values]) => [key, values[0]]));
  const inReading = (row) => ({ ...DEFAULT_SHITTAH, ...firstOf(row) });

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
      for (const room of row.rooms) {
        const { box, zone } = room, reading = { ...inReading(row), ...firstOf(room) };
        assert.ok(chamberStands(row, reading) && chamberStands(room, reading));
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
  const { MOKED_BEDDING } = await load('data/chamberCatalog');
  const { ERA_LAYOUT } = await load('data/eras');
  const herod = await drawnEra(load, 'bayis_sheni');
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
      const asleep = resting.filter(({ key }) => /^sleeper/.test(key)), sleepers = asleep.length;
      // "Between north and south", and never between east and west (Beis HaBechirah 7:9). In Ezra's time the two lie straight, with their garments, over an amah from the holy half.
      for (const { at: [x, , z], turn } of asleep) {
        assert.ok(Math.abs(Math.sin(turn)) < (era === 'bayis_sheni_ezra' ? 0.1 : 0.45), `The sleeper at (${x.toFixed(1)}, ${z.toFixed(1)}) lies between east and west`);
        if (era === 'bayis_sheni_ezra') for (const [u, v] of [[-0.5, -1.75], [0.5, -1.75], [-0.5, 1.95], [0.5, 1.95]]) {
          assert.ok(z - u * Math.sin(turn) + v * Math.cos(turn) < -68.5, 'A sleeper reaches the stones of the border');
        }
      }
      if (era === 'bayis_sheni_ezra') assert.equal(sleepers, 2);
      if (era === 'bayis_sheni') {
        // The two elders at the north wall of Herod's hall sit on the ledge from x = -82.35 to -75, and no part of them goes into the bedding or into one who sleeps on it.
        const floor = ERA_LAYOUT.bayis_sheni.levels.kohanim, at = (thing) => facesIn(THREE, new THREE.Mesh(thing.shape), new THREE.Matrix4()
          .compose(new THREE.Vector3(...thing.at), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), thing.turn), new THREE.Vector3().setScalar(thing.size)), [-200, 0, 0, 40, -100, 0]);
        const beds = herod.faces([-86, -74, floor, floor + 0.6, -77, -70.5]).filter(({ material }) => /goat|linen/i.test(material));
        assert.ok(beds.length >= 12 * 3 * MOKED_BEDDING.floor.length, `The bedding was not found (${beds.length} faces), so nothing is proved`);
        const bodies = asleep.flatMap(at);
        const elders = resting.filter(({ key, at }) => key.startsWith('elder') && at[2] < -75);
        assert.equal(elders.length, 2);
        for (const elder of elders) {
          assert.ok(elder.at[0] > -82.35 + 0.7 && elder.at[0] < -75 - 0.7, `An elder at x = ${elder.at[0]} sits partly off the ledge`);
          const own = at(elder);
          assert.ok(own.length > 150);
          assert.equal(cuts(own, beds).length, 0, `The elder at x = ${elder.at[0]} sits within the bedding`);
          assert.equal(cuts(own, bodies).length, 0, `The elder at x = ${elder.at[0]} sits within one who sleeps`);
        }
      }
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
      // From the south, from over the hood (30 m up it is just too steep), from beside the stairs, along the paving, from within the Azarah, and from
      // the north, where the walls of the Azarah stand between, also for whoever is higher than the man on its floor.
      for (const eye of [[x, 6, 240], [x, 30, 180], [x, 60, 195], [x + 40, 20, 195], [x, 2, 60], [-20, 9.5, -10], [0, 12, -38], [-30, 14, -60], [60, 9, -45]]) assert.ok(!sees(gate, ...eye), `${gate}: drawn for ${eye}`);
      // Over the walls he sees them again.
      assert.ok(sees(gate, x, 34, 20), `${gate}: hidden from over the Azarah`);
    }
    // From Ezras Nashim the line to the Triple Gate goes out through the open gate in the south, and that to the Double Gate meets the wall. The same in the Azarah with the gate at x = -50.
    assert.ok(sees('tripleGate', 50, 5, 0) && !sees('doubleGate', 50, 5, 0));
    assert.ok(sees('doubleGate', -18.7, 12, 0) && !sees('doubleGate', -10, 12, 0));
    for (const { meters } of Object.values((await load('data/units')).AMAH_STANDARDS)) {
      const scaled = new PortalVisibilityGraph({ era: 'bayis_sheni', amahScale: meters / 0.48 });
      assert.ok(!scaled.looksIntoHuldah(new THREE.Vector3(0, 12, -44), new THREE.Box3(new THREE.Vector3(-90, -14, 120), new THREE.Vector3(60, -2, 260))), `Drawn from the north with an amah of ${meters} m`);
    }
    // The Third House, over today's platform: the inner court hides the stairs, and the open west beside it does not.
    const third = new PortalVisibilityGraph({ era: 'bayis_shlishi', existingPlatform: true });
    const all = new THREE.Box3(new THREE.Vector3(-90, -14, 120), new THREE.Vector3(60, -2, 260));
    assert.ok(!third.looksIntoHuldah(new THREE.Vector3(12, 5, -20), all), 'Drawn from within the inner court of the Third House');
    assert.ok(third.looksIntoHuldah(new THREE.Vector3(-49, 12, 60), all), 'Hidden from the outer court of the Third House');
  });
  await check('the ground outside the Herodian wall is as it was before this change', () => {
    for (const [x, z, ...before] of GROUND_BEFORE) {
      const now = [terrainHeightAt(x, z), drawnTerrainHeightAt(x, z, false), drawnTerrainHeightAt(x, z, true)];
      now.forEach((y, i) => assert.ok(Math.abs(y - before[i]) < 5e-4, `(${x}, ${z}) moved by ${(y - before[i]).toFixed(4)} m`));
    }
    return `${GROUND_BEFORE.length} places, 0.000 m`;
  });
}

/** Holds the forward key along the points at three paces, and back again. A wall stops him. `visit` hears of each place where he stood at the middle pace. */
function walker(ground, visit) {
  return (label, points, end, start = 0) => {
    for (const pace of [0.06, 0.25, 1.2]) for (const way of [points, [...points].reverse()]) {
      let at = [...ground.stand(...way[0], (way === points ? start : end) + 2)];
      for (const [x, z] of way) for (let still = 0, left = Math.hypot(x - at[0], z - at[2]); left > 0.02;) {
        const go = Math.min(left, pace) / left;
        const next = [...ground.step(at, (x - at[0]) * go, (z - at[2]) * go)];
        const now = Math.hypot(x - next[0], z - next[2]);
        still = now > left - 1e-3 ? still + 1 : 0;
        assert.ok(still < 12, `${label}, pace ${pace}: stopped at ${at.map((v) => v.toFixed(2))} on the way to ${[x, z].map((v) => v.toFixed(2))}`);
        assert.ok(ground.holds(next), `${label}: ${next.map((v) => v.toFixed(2))} is not a place to stand`);
        [at, left] = [next, now];
        if (visit && pace === 0.25 && way === points) visit(at, label);
      }
      if (way === points) assert.ok(Math.abs(at[1] - end) < 0.12, `${label} ends at height ${at[1].toFixed(2)} and not at ${end}`);
    }
  };
}

/** What a model draws in a box: triangles with their material and their normal. `toAmos` turns the metres of the world into the amos in which the box is given. */
function facesIn(THREE, root, toAmos, [x0, x1, y0, y1, z0, z1]) {
  const found = [];
  const box = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)), own = new THREE.Box3();
  const points = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], matrix = new THREE.Matrix4();
  root.updateMatrixWorld(true);
  root.traverseVisible((mesh) => {
    // The far level of detail and the body for the shadows repeat the stone that is seen.
    if (!mesh.isMesh || !mesh.geometry.attributes.position || /-far$|^era-shadow/.test(mesh.name)) return;
    const { geometry: { index, attributes: { position } } } = mesh;
    mesh.geometry.boundingBox ?? mesh.geometry.computeBoundingBox();
    for (let k = 0; k < (mesh.isInstancedMesh ? mesh.count : 1); k++) {
      if (mesh.isInstancedMesh) { mesh.getMatrixAt(k, matrix); matrix.premultiply(mesh.matrixWorld); } else matrix.copy(mesh.matrixWorld);
      matrix.premultiply(toAmos);
      if (!own.copy(mesh.geometry.boundingBox).applyMatrix4(matrix).intersectsBox(box)) continue;
      for (let i = 0; i < (index ?? position).count; i += 3) {
        for (let j = 0; j < 3; j++) points[j].fromBufferAttribute(position, index ? index.getX(i + j) : i + j).applyMatrix4(matrix);
        if (!own.setFromPoints(points).intersectsBox(box)) continue;
        const normal = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0]));
        if (normal.length() < 1e-9) continue;
        found.push({ at: points.map((p) => p.toArray()), normal: normal.normalize().toArray(), material: mesh.material.name || mesh.material.uuid, source: mesh.name });
      }
    }
  });
  return found;
}

/** The pairs of triangles, one of each list, that cut through each other. */
function cuts(some, others) {
  const minus = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const pierces = (from, to, { at: [a, b, c], normal }) => {
    const [s, t] = [dot(minus(from, a), normal), dot(minus(to, a), normal)];
    if (s * t >= 0) return false;
    const p = from.map((v, i) => v + (to[i] - v) * s / (s - t));
    return [[a, b], [b, c], [c, a]].every(([u, v]) => dot(cross(minus(v, u), minus(p, u)), normal) > -1e-9);
  };
  const edges = ({ at: [a, b, c] }) => [[a, b], [b, c], [c, a]];
  const boxed = (faces) => faces.map((face) => ({ face, lo: [0, 1, 2].map((i) => Math.min(...face.at.map((p) => p[i]))), hi: [0, 1, 2].map((i) => Math.max(...face.at.map((p) => p[i]))) }));
  const [first, second] = [boxed(some), boxed(others)];
  return first.flatMap((a) => second.filter((b) => a.lo.every((v, i) => v <= b.hi[i] && a.hi[i] >= b.lo[i])
    && (edges(a.face).some((e) => pierces(...e, b.face)) || edges(b.face).some((e) => pierces(...e, a.face)))).map((b) => [a.face, b.face]));
}

/** One finished era as the visitor sees it, and what it draws in a box, in amos: triangles with their material and their normal. */
async function drawnEra(load, era) {
  const THREE = await import('three');
  const { buildTempleEras } = await load('builders/templeEras');
  const { buildTempleArchitecture } = await load('builders/templeArchitecture');
  const { buildSacredVessels } = await load('builders/sacredVessels');
  const { createMaterialLibrary } = await load('materials/textures');
  const { DEFAULT_SHITTAH } = await load('data/shittahDefaults');
  const materials = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
  const third = new THREE.Group().add(buildTempleArchitecture(materials).group, buildSacredVessels(materials).group);
  const eras = buildTempleEras(materials, [third], { persistentGeometryCache: false });
  eras.setEra(era);
  const { __variants: variants } = await load('builders/shittahVisuals');
  /** The app changes the parts of a reading in these two places. */
  const show = (options) => {
    const reading = { ...DEFAULT_SHITTAH, ...options };
    eras.applyShittah(reading);
    eras.group.traverse((o) => { if (Object.hasOwn(variants, o.name)) o.visible = variants[o.name](reading); });
  };
  show({});
  const faces = (box) => facesIn(THREE, eras.group, new THREE.Matrix4().makeScale(1 / 0.48, 1 / 0.48, 1 / 0.48), box);
  /** Looks for each place where the walker stood whether the stone that is drawn carries him, and whether he stands within stone. */
  const carries = (faces, tolerance = 0.56) => {
    const cells = new Map();
    for (const face of faces) {
      if (face.normal[1] < 0.3) continue;
      const [xs, zs] = [face.at.map((p) => p[0]), face.at.map((p) => p[2])];
      for (let i = Math.floor(Math.min(...xs)); i <= Math.max(...xs); i++) for (let j = Math.floor(Math.min(...zs)); j <= Math.max(...zs); j++) {
        const key = `${i},${j}`;
        if (cells.has(key)) cells.get(key).push(face); else cells.set(key, [face]);
      }
    }
    return ([x, y, z], label) => {
      let nearest = Infinity;
      for (const { at: [a, b, c], normal: n } of cells.get(`${Math.floor(x)},${Math.floor(z)}`) ?? []) {
        const turn = (p, q) => (q[0] - p[0]) * (z - p[2]) - (q[2] - p[2]) * (x - p[0]);
        const [d, e, f] = [turn(a, b), turn(b, c), turn(c, a)];
        if (!((d >= 0 && e >= 0 && f >= 0) || (d <= 0 && e <= 0 && f <= 0))) continue;
        const top = a[1] - (n[0] * (x - a[0]) + n[2] * (z - a[2])) / n[1];
        assert.ok(top <= y + tolerance || top > y + 3.8, `${label}: at ${[x, y, z].map((v) => v.toFixed(2))} he stands within stone that reaches ${top.toFixed(2)}`);
        if (Math.abs(top - y) < Math.abs(nearest)) nearest = top - y;
      }
      assert.ok(Math.abs(nearest) <= tolerance, `${label}: nothing is drawn under ${[x, y, z].map((v) => v.toFixed(2))} (the nearest is ${nearest.toFixed(2)} away)`);
    };
  };
  return { THREE, show, faces, carries };
}

/** Pairs of faces of one material that lie in one plane, face the same way and cover each other. */
function doubledFaces(faces, least = 0.01) {
  const planes = new Map();
  for (const { at, normal, material } of faces) {
    const axis = normal.findIndex((v) => Math.abs(v) > 0.9999);
    if (axis < 0) continue;
    const [u, v] = [0, 1, 2].filter((i) => i !== axis);
    const key = `${material}|${axis}|${Math.sign(normal[axis])}|${Math.round(at[0][axis] * 500)}`;
    const flat = at.map((p) => [p[u], p[v]]);
    const area = (p) => p.reduce((sum, [a, b], i) => sum + a * p[(i + 1) % p.length][1] - b * p[(i + 1) % p.length][0], 0) / 2;
    if (area(flat) < 0) flat.reverse();
    if (planes.has(key)) planes.get(key).push(flat); else planes.set(key, [flat]);
  }
  const doubled = [];
  for (const [key, flats] of planes) for (let i = 0; i < flats.length; i++) for (let j = 0; j < i; j++) {
    let shared = flats[i];
    for (let k = 0; k < 3 && shared.length; k++) {
      const [[ax, ay], [bx, by]] = [flats[j][k], flats[j][(k + 1) % 3]];
      const side = ([x, y]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
      shared = shared.flatMap((p, n) => {
        const q = shared[(n + 1) % shared.length], [s, t] = [side(p), side(q)];
        const cut = [p[0] + (q[0] - p[0]) * s / (s - t), p[1] + (q[1] - p[1]) * s / (s - t)];
        return s >= 0 ? (t >= 0 ? [p] : [p, cut]) : t >= 0 ? [cut] : [];
      });
    }
    const covered = Math.abs(shared.reduce((sum, [a, b], n) => sum + a * shared[(n + 1) % shared.length][1] - b * shared[(n + 1) % shared.length][0], 0)) / 2;
    if (covered > least) doubled.push(`${key} at ${shared[0].map((v) => v.toFixed(2))}, ${covered.toFixed(2)} square amos`);
  }
  return doubled;
}

/** The stairs and the walls outside the Azarah of Bayis Sheni, in every plan of the chambers, with and without the rampart and the marble steps of the Chel. */
async function checkCourt({ load, check, era: only }) {
  const { WalkGround, AZARAH_GATES, HULDAH_HOOD, huldahHoodPosts } = await load('cinematic/flythrough');
  const { azarahGates, courtPlan, gazisWay, mokedUndergroundSolids } = await load('cinematic/chamberGround/sheniCourt');
  const { MOKED_LAMBS } = await load('data/chamberCatalog');
  const { DEFAULT_SHITTAH } = await load('data/shittahDefaults');
  const { AMAH_STANDARDS } = await load('data/units');
  const { ERA_LAYOUT } = await load('data/eras');
  const { SHENI_WATCH } = await load('data/events');
  const { huldahLayout } = await load('builders/huldahInteriors');
  const { HERODIAN_AMOS, HERODIAN_WALLS_AMOS } = await load('data/herodianMount');
  const ground = new WalkGround();
  ground.setEra('bayis_sheni');
  const era = await drawnEra(load, 'bayis_sheni');
  const { levels, azarah: { halfWidth } } = ERA_LAYOUT.bayis_sheni;
  const line = halfWidth + 3, { turn, landing, deep, past } = AZARAH_GATES;
  const say = (point) => point.map((v) => v.toFixed(2)).join(', ');

  const plans = {
    middos: ['the order of the Mishnah', {}], haetz_rear: ['the rear HaEtz', { lishkasHaEtzLayout: 'shared_roof_rear' }], rambam: ['the order of the Rambam', { sheniChambersOrder: 'rambam' }],
    // No rear chamber is built in the order of the Rambam.
    rambam_haetz_rear: ['the order of the Rambam, with the rear HaEtz asked for', { sheniChambersOrder: 'rambam', lishkasHaEtzLayout: 'shared_roof_rear' }],
  };
  const chel = [{}, { chelGeometry: 'rambam_rampart' }, { chelStepsWrap: 'three_side_wrap' }, { chelGeometry: 'rambam_rampart', chelStepsWrap: 'three_side_wrap' }];
  if (only) {
    const [name, order] = plans[only];
    await check(`H1, H2, H4: ${name}: every flight of the five gates and of HaGazis, on foot over the stone that is drawn, with each form of the Chel`, () => {
      let flights = 0;
      for (const options of chel) {
        const reading = { ...DEFAULT_SHITTAH, ...order, ...options };
        ground.setShittah(reading);
        era.show(reading);
        const rampart = options.chelGeometry === 'rambam_rampart';
        const stone = era.faces([-104, 102, -1, 24, -93, -50]).concat(era.faces([-104, 102, -1, 24, 50, 93]));
        const on = era.carries(stone);
        const follow = walker(ground, on);
        const plan = courtPlan(reading), form = `${rampart ? 'rampart' : 'open'}${options.chelStepsWrap ? ', marble steps' : ''}`;
        /** Where he walks along the wall: within the rampart, or before the posts of the marble steps. */
        const lane = rampart ? 5.9 : 8.9;
        for (const { x, side, ends } of azarahGates(plan)) for (const [i, end] of ends.entries()) {
          const e = i ? 1 : -1, z = (d) => side * (line + d);
          const label = `${form}: gate ${x} ${side < 0 ? 'north' : 'south'}, ${e < 0 ? 'west' : 'east'} (${end})`;
          const from = [[x, side * 92], [x, z(8.9)]], into = [[x, z(1.9)], [x, side * 60]];
          const foot = x + e * (landing + (levels.kohanim - levels.nashim) - 0.5);
          if (end === 'closed') {
            assert.ok(ground.holds(ground.stand(-13.7, z(1.9), levels.kohanim + 1)), `${label}: no landing before the wall of the chamber`);
            assert.ok(ground.blocked(-12.6, z(1.9), levels.kohanim), `${label}: the wall of the chamber does not stop him`);
            continue;
          }
          if (end === 'joint') {
            const out = z((deep + turn.parapet) / 2), joint = x + e * (landing + (levels.kohanim - turn.height) - 0.5 + past.joint);
            // The marble steps before the gate end beside the foot of the flight.
            const come = rampart ? [[x, out]] : [[x + e * 5.5, z(8.9)], [x + e * 5.5, out]];
            follow(label, [...from, ...come, [joint, out], [joint, z(1.9)], ...into], levels.kohanim);
          } else if (end === 'gazis') {
            const { flight } = gazisWay(plan), way = z((flight.near + flight.parapet) / 2), below = flight.head - flight.steps / 2 - 1;
            follow(label, [...from, [x, z(lane)], [below, z(lane)], [below, way], [flight.head + 1.5, way], [flight.head + 1.5, z(1.9)], ...into], levels.kohanim);
          } else {
            const top = foot + e * past[end], beyond = top + e * (end === 'terrace' ? 1.1 : 5.4);
            follow(label, [...from, [x, z(lane)], [beyond, z(lane)], [beyond, z(end === 'terrace' ? 0.4 : 1.9)], [top - e * 0.4, z(end === 'terrace' ? 0.4 : 1.9)], [foot, z(1.9)], ...into], levels.kohanim);
          }
          flights += 1;
        }
        // Up both stairs of HaGazis, in at its outer door, and as far as the inner one.
        const { side, outer, terraces: [[west, near], [, east]], flight } = gazisWay(plan), z = (d) => side * (line + d);
        const inner = plan === 'rambam' ? 18 : 13, court = levels.kohanim + 0.05;
        // The seat of the Nasi stands in the middle of the first row, before the outer door, so he passes beside it.
        const inside = plan === 'rambam' ? [[outer, z(7.4)], [outer, z(4)], [9.3, z(4)], [9.3, z(-3)], [13, z(-3)], [inner, z(-5)], [inner, z(-11)]]
          : [[outer, z(7.4)], [outer, z(4.5)], [14.4, z(4.5)], [14.4, z(-5)], [inner, z(-7)], [inner, z(-11)]];
        const above = [(west + near) / 2, z(7.4)];
        follow(`${form}: HaGazis from the west`, plan === 'middos'
          ? [[-20, side * 92], [-20, z(8.9)], [-20, z(lane)], [west - 1.3, z(lane)], [west - 1.3, z(0.5)], [above[0], z(0.5)], above, ...inside]
          : plan === 'rambam' ? [[-20, side * 92], [-20, z(8.9)], [-20, z(lane)], [-13, z(lane)], [-12.5, z(5.5)], [west + 1.2, z(5.5)], above, ...inside]
            : [[-20, side * 92], [-20, z(8.9)], [-11, z(8.9)], [flight.head - flight.steps / 2 - 1.2, z(7.4)], above, ...inside], court);
        follow(`${form}: HaGazis from the east`, [[95.5, side * 92], [95.5, z(8.9)],
        // With both, the marble steps fill the entrance of the rampart, and he turns aside where they are level with those along the wall.
        ...(rampart && options.chelStepsWrap ? [[95.5, z(4.3)], [88.5, z(4.3)], [88.5, z(lane)]] : [[95.5, z(lane)]]), [east + 1.6, z(lane)], [east + 1.6, z(0.5)], [east - 1, z(0.5)], [east - 1, z(7.4)], ...inside], court);
        flights += 2;
        if (rampart) {
          // The wall stands where it is drawn, and where it is open nothing of it is left on the stairs.
          for (const [x, zz] of [[-32, 79], [40, -78.4], [140, 78.4], [-173, 0], [174, 40]]) assert.ok(ground.blocked(x, zz, 0.05), `${form}: one can walk into the rampart at ${say([x, zz])}`);
          assert.ok(ground.blocked(-26.5, side < 0 ? 78.4 : -78.4, 0.05), `${form}: no pier beside the entrance`);
          for (const u of [-10.7, 10.7]) assert.ok(Math.abs(ground.stand(outer + u, z(7.3), 9)[1] - 7) < 0.02, `${form}: the stairs of HaGazis are covered at x = ${outer + u}`);
        } else assert.ok(!ground.blocked(-32, 79, 0.05));
        if (options.chelStepsWrap) {
          // The marble steps before Ezras Nashim carry him at the height at which they are drawn.
          for (const s of [-1, 1]) for (const [d, y] of [[6.2, 1.6], [5.6, 2.1], [2.3, 4.6], [0.5, 6.1]]) {
            const [, h] = ground.stand(95.5, s * (line + d), y + 1);
            assert.ok(Math.abs(h - y) < 0.02, `${form}: the step at ${say([95.5, s * (line + d)])} is at ${h.toFixed(2)} and not at ${y}`);
            on([95.5, h, s * (line + d)], form);
          }
        }
        // The posts of the watch are on firm ground in this form too.
        for (const { x, y, z: zz } of [...SHENI_WATCH.leviim, ...SHENI_WATCH.kohanim].filter((post) => typeof post.x === 'number' && post.y < 30)) assert.ok(ground.holds(ground.stand(x, zz, y + 2)));
      }
      ground.setShittah(DEFAULT_SHITTAH);
      return `${flights} flights, up and down at three paces`;
    });
    return;
  }

  await check('H2: the rear HaEtz and the stall of the lambs stop the walker where they stand, before a change, after it, and after the change back', () => {
    const { sw: { trough, pen, rails, railZ }, nw } = MOKED_LAMBS, floor = levels.kohanim + 0.05;
    const inTrough = ({ x, z }) => [middle(x), floor, middle(z)];
    /** What the walker meets at each place: whether he can stand there, and at what height. */
    const seen = () => ({
      foundation: [[-11, 75.5], [-5, 73], [2, 70.8]].map(([x, z]) => ground.stand(x, z, 3)[1].toFixed(2) + ground.blocked(x, z, 0.05)),
      sw: !ground.holds(inTrough(trough)),
      rail: ground.blocked(middle(rails[1]), middle(railZ), floor), wall: ground.blocked(-86.4, pen.z[0] - pen.wall / 2, floor),
    });
    const states = [{}, { lishkasHaEtzLayout: 'shared_roof_rear' }, { beisHaMokedLambsCorner: 'tamid_nw_corner' }, { lishkasHaEtzLayout: 'shared_roof_rear', beisHaMokedLambsCorner: 'tamid_nw_corner' }, {}];
    const all = states.map((options) => { ground.setShittah({ ...DEFAULT_SHITTAH, ...options }); return [options, seen(), walkIn(options)]; });
    /** From (-11, 77.5) toward the wall, and through the trough. */
    function walkIn() {
      let at = [...ground.stand(-11, 77.5, 0.5)];
      for (let i = 0; i < 40; i++) at = [...ground.step(at, 0, -0.1)];
      let by = [...ground.stand(-88.7, -63.6, floor + 1)];
      for (let i = 0; i < 40; i++) by = [...ground.step(by, 0, 0.1)];
      return [at[2], by[2]];
    }
    for (const [{ lishkasHaEtzLayout: rear, beisHaMokedLambsCorner: corner }, now, [reached, through]] of all) {
      assert.equal(reached < 76.4, !rear, `He comes to z = ${reached.toFixed(2)} ${rear ? 'within the foundation' : 'where nothing stands'}`);
      if (rear) assert.ok(now.foundation.every((place) => place.endsWith('true')), `One can stand in the foundation: ${now.foundation}`);
      assert.deepEqual([now.sw, now.rail, now.wall], Array(3).fill(!corner), 'The stall in the south-west');
      // The trough and the rails in the north-west stand so close to the walls that no one has room there in either reading, so look at the stone itself.
      const solids = mokedUndergroundSolids(levels.kohanim, corner);
      for (const [x, z, high] of [[...Object.values(nw.trough).slice(0, 2).map(middle), nw.trough.high], ...nw.rails.map((rail) => [middle(rail), middle(nw.railZ), nw.railHigh])]) {
        assert.equal(solids.some((stone) => x > stone.x[0] && x < stone.x[1] && z > stone.z[0] && z < stone.z[1] && Math.abs(stone.top(x, z) - floor - high) < 1e-6),
          !!corner, `The stall in the north-west at ${say([x, z])}`);
      }
      assert.equal(through > -62, !!corner, `He comes to z = ${through.toFixed(2)} at the trough`);
    }
    assert.deepEqual(all.at(-1).slice(1), all[0].slice(1), 'After the change back the ground is not what it was');
    // The room of the lambs over the stairs keeps the way down free.
    for (const [options] of all) {
      ground.setShittah({ ...DEFAULT_SHITTAH, ...options });
      walker(ground)('down from the hall through the corner room', [[-85, -70], [-87.4, -70], [-87.4, -76.8]], 12.45, floor);
    }
    ground.setShittah(DEFAULT_SHITTAH);
  });

  await check('L1: no two faces of one stone lie in one plane on the landings, the flights and the parapets of the gates of the Azarah', () => {
    const found = [];
    for (const [name, order] of Object.values(plans).slice(0, 3)) {
      era.show(order);
      // In the north, from the east wall of Beis HaMoked.
      for (const [x0, z0, z1] of [[-67.3, -80, -70.7], [-103, 70.7, 80]]) {
        // What looks down here lies on the stone below it.
        const faces = era.faces([x0, 2.9, 0, 18, z0, z1]).filter(({ normal }) => normal[1] > -0.9);
        assert.ok(faces.length > 400, 'The stairs were not found, so nothing is proved');
        found.push(...doubledFaces(faces).map((text) => `${name}: ${text}`));
      }
    }
    assert.deepEqual(found.slice(0, 30), []);
    era.show({});
  });

  await check('M3: no one stands within the pilasters, the plinths and the posts of the two hoods, at all three lengths of the amah', () => {
    let stones = 0;
    for (const standard of Object.keys(AMAH_STANDARDS)) {
      ground.setAmahStandard(standard);
      for (const point of [[-88.474, 0.035, 426.281], [71.316, 0.035, 422.384]]) assert.ok(!ground.holds(point), `${standard}: he stands in the pilaster at ${say(point)}`);
      for (const [bays, gate] of [[2, HERODIAN_AMOS.doubleGate], [3, HERODIAN_AMOS.tripleGate]]) {
        const { half, shaft, exit } = huldahLayout(false, bays);
        const [clear, d] = [half / 0.48, shaft / 0.48], [north, south, outer] = [d - 18.4, d + 1.35, clear + 2];
        const { sides, gable, portal } = huldahHoodPosts(clear, outer, north, south);
        const yaw = HERODIAN_WALLS_AMOS.southYaw;
        const at = (u, v) => [gate[0] + u * Math.cos(yaw) + v * Math.sin(yaw), 0.035, gate[1] - u * Math.sin(yaw) + v * Math.cos(yaw)];
        const { post, portal: front, base, end } = HULDAH_HOOD;
        const within = [
          ...[-1, 1].flatMap((s) => [...sides.map((v) => [s * (outer + post.out / 2), v]), [s * portal, north - front.out / 2], [s * (outer + base.out / 2), (sides[0] + sides[1]) / 2],
            [s * (outer + end.plinth.outer / 2), exit / 0.48 - 1.9]]),
          ...gable.map((u) => [u, south + post.out / 2]),
        ];
        for (const [u, v] of within) assert.ok(!ground.holds(at(u, v)), `${standard}: he stands in the stone of the hood at ${say(at(u, v))}`);
        // Two amos away the court is free.
        for (const [u, v] of [[outer + 2, sides[1]], [-outer - 2, sides[2]], [0, south + 2]]) assert.ok(ground.holds(at(u, v)), `${standard}: the court beside the hood is closed at ${say(at(u, v))}`);
        stones += within.length;
      }
    }
    ground.setAmahStandard('rav_chaim_naeh');
    return `${stones} places`;
  });
}

/** The way from the south stairs of the hill up through both south gates of Bayis Rishon, at each length of the amah. */
async function checkSouth({ load, check }) {
  const { WalkGround, RISHON_SOUTH_GATE, rishonSouthWay } = await load('cinematic/flythrough');
  const { AMAH_STANDARDS } = await load('data/units');
  const { ERA_LAYOUT } = await load('data/eras');
  const { MOUNT_APPROACHES, buildJerusalemTerrain, terrainHeightAt } = await load('engine/scene');
  const era = await drawnEra(load, 'bayis_rishon'), { THREE } = era;
  // The hill with its own stairs, as the app draws it beside the model of the Temple. Its materials do not matter here.
  const paint = new Proxy({}, { get: (_, key) => (key === 'createLinkedVariant'
    ? (name) => { const material = new THREE.MeshStandardMaterial({ name: String(name) }); return { material, dispose: () => material.dispose() }; }
    : key === 'syncLinked' ? () => {} : new THREE.MeshStandardMaterial({ name: String(key) })) });
  const hill = buildJerusalemTerrain(paint, new Proxy({}, { get: () => ({ value: new THREE.Vector3(0, 1, 0) }) }), { vegetation: 0 });
  hill.setMountMode('square');
  const old = MOUNT_APPROACHES.find(({ id }) => id === 'south');
  const { outerCourt: { z1 }, innerCourt: { z1: inner } } = ERA_LAYOUT.bayis_rishon;
  const ground = new WalkGround();
  ground.setEra('bayis_rishon');
  for (const [standard, { meters }] of Object.entries(AMAH_STANDARDS)) await check(`H3: from the south stairs through both south gates, with an amah of ${(meters * 100).toFixed(1)} cm`, () => {
    ground.setAmahStandard(standard);
    // What is drawn is read in amos of the era itself, before its scale.
    era.show({ amahStandard: standard });
    const way = rishonSouthWay(meters);
    assert.equal(way === null, meters === 0.48);
    // Both are read in the amos of the era, so the hill is not scaled with it. It has the lower stairs, and the terrace beside them.
    const box = [-45, 25, -90, 6, 84, 400], shift = ground.worldX(0);
    const drawn = era.faces(box), below = facesIn(THREE, hill.group, new THREE.Matrix4().makeScale(1 / meters, 1 / meters, 1 / meters).multiply(new THREE.Matrix4().makeTranslation(-shift, 0, 0)), box);
    const all = drawn.concat(below), near = era.carries(all), exact = era.carries(all, 0.05);
    // From the landing down, his feet are on the uppermost stone of the two. In the gates the steps have a slope for him.
    const treads = way ? way.z[2] : 279.5;
    const follow = walker(ground, (at, label) => (at[2] > treads ? exact : near)(at, label));
    // He begins in the middle of the old tread at 180 m. Further down, the hill of the city rises over these stairs. That was so before, and is not part of the mount.
    const tread = below.filter(({ at, normal }) => normal[1] > 0.99 && at.some((p) => p[2] * meters < 180) && at.some((p) => p[2] * meters > 180)
      && at.some(([x]) => ground.worldX(x) < -5) && at.some(([x]) => ground.worldX(x) > 5)).map(({ at }) => at).sort((p, q) => q[0][1] - p[0][1])[0];
    const reach = tread?.map((p) => p[2]) ?? [0, 99], [low, high] = [Math.min(...reach), Math.max(...reach)];
    assert.ok((high - low) * meters < 2, 'The stairs of the hill were not found, so nothing is proved');
    let count = 0;
    for (const metre of [-6, 0, 6]) for (const u of [-7, 0, 7]) {
      const x = ground.amosX(metre), first = [x, (low + high) / 2];
      const from = way ? [first, [x, 252]] : [first, [x, 270], [u, 262]];
      follow(`from ${metre} m on the stairs to ${u} amos in the gate`, [...from, [u, 252], [u, 240], [u, z1 + 8], [u, z1 - 4], [u, inner + 10]], 0.03, tread[0][1]);
      count += 1;
    }
    // Only these stairs have steps of 0.72 m. Beside them, above them and beyond their foot he steps no higher than elsewhere.
    for (const [metre, z, high] of [[0, 180, true], [0, old.to + 0.5, true], [0, old.to + 2, false], [0, 400, false], [old.halfWidth + 1, 180, false], [0, old.from - 2, false]]) {
      assert.equal(ground.stepHeight(ground.amosX(metre), z / meters) * meters > 0.7, high, `The height of a step at ${metre}, ${z} m`);
    }
    if (way) {
      const { stairs, clear, east, thick, z: [, gate, landing, foot], base, steps, rise } = way;
      // The new flight lies on the old stairs from side to side, and its masonry comes from below the ground.
      assert.ok(Math.abs(ground.worldX((clear[0] + clear[1]) / 2)) < 1e-6 && ground.worldX(clear[1]) > 6.5, 'The flight does not lie on the axis of the stairs');
      for (const x of [...stairs, east]) for (const z of [gate, landing, foot]) assert.ok(base * meters < terrainHeightAt(ground.worldX(x), z * meters) - 1, `The masonry hangs over the hill at ${x.toFixed(1)}, ${z}`);
      assert.ok(east > RISHON_SOUTH_GATE.half + RISHON_SOUTH_GATE.pier, 'The landing is narrower than the gate');
      // Not of one stone, and not of two.
      assert.deepEqual(doubledFaces(era.faces([stairs[0] - 1, east + 1, -25, 6, 249.6, foot + 1]).filter(({ normal }) => normal[1] > -0.9).map((face) => ({ ...face, material: 'any stone' }))), [], 'Faces share a plane');
      // Each new tread lies free above the old stairs, and the last step down to them is as high as the others.
      const heights = [];
      for (let i = 0; i <= steps; i++) {
        const z = landing + i / 2 + 0.3, tops = (faces) => faces.filter(({ at, normal }) => normal[1] > 0.99 && Math.min(...at.map((p) => p[2])) < z && Math.max(...at.map((p) => p[2])) > z
          && Math.min(...at.map((p) => p[0])) < clear[1] - 1 && Math.max(...at.map((p) => p[0])) > clear[0] + 1).map(({ at }) => at[0][1]);
        const [mine, its] = [Math.max(...tops(drawn)), Math.max(...tops(below))];
        if (i < steps) assert.ok(mine > its + 0.02, `Tread ${i + 1} of the new flight at ${mine.toFixed(2)} lies under the old stairs, at ${its.toFixed(2)}`);
        heights.push(i < steps ? mine : its);
      }
      for (const [i, y] of heights.entries()) assert.ok(Math.abs((i ? heights[i - 1] : 0) - y - rise) < 0.01 + (i ? 0 : 0.03), `Step ${i + 1} is ${((i ? heights[i - 1] : 0) - y).toFixed(3)} high, and the others are ${rise.toFixed(3)}`);
      assert.ok(Math.abs(rise - 0.5) < 0.01, `Each step is ${rise} high`);
      assert.ok((foot * meters - old.from) % 1.7826 < 1.7826 - 0.4, 'Too little of the old tread is left before the foot of the flight');
      // Parapets guard the landing and the flight, and he cannot leave the landing but by the flight and the gate.
      for (const [x, z] of [[(stairs[0] + clear[0]) / 2, 252], [east - thick / 2, 252], [(clear[1] + east) / 2 + 2, landing - thick / 2], [(stairs[0] + clear[0]) / 2, landing + 3], [(stairs[1] + clear[1]) / 2, landing + 3]]) {
        assert.ok(ground.blocked(x, z, z > landing ? -3 : 0), `No parapet at ${x.toFixed(1)}, ${z}`);
      }
      return `${count} ways, up and down at three paces, over ${steps} new steps of ${rise.toFixed(3)} on to a tread of the old stairs, each on the uppermost stone`;
    }
    return `${count} ways, up and down at three paces`;
  });
  await check('M2: nothing crosses the way through the gates of Bayis Rishon below their beams, and the leaves stand where the walker meets them', () => {
    era.show({});
    ground.setAmahStandard('rav_chaim_naeh');
    const { outerCourt: oc, innerCourt: ic } = ERA_LAYOUT.bayis_rishon, { half, high } = RISHON_SOUTH_GATE;
    // The rings of the leaves come 0.6 into the way.
    const side = half - 0.62;
    for (const [name, box] of [
      ['great court, south', [-side, side, 0.1, high - 0.05, oc.z1 - 8, oc.z1 + 5]], ['mount, south', [-side, side, 0.1, high - 0.05, 238, 250]],
      ['great court, east', [oc.x1 - 8, oc.x1 + 5, 0.1, high - 0.05, -side, side]], ['inner court, east', [ic.x1 - 5, ic.x1 + 4, 0.1, 7.95, -4.38, 4.38]],
    ]) {
      const [x0, x1, y0, y1, z0, z1] = box;
      const crossing = era.faces(box).filter(({ at }) => [0, 1, 2].every((axis) => {
        const v = at.map((p) => p[axis]), [lo, hi] = [[x0, x1], [y0, y1], [z0, z1]][axis];
        return Math.max(...v) > lo && Math.min(...v) < hi;
      }));
      assert.deepEqual(crossing.slice(0, 3).map(({ source, material, at }) => [source, material, at[0].map((v) => v.toFixed(1)).join()]), [], `${name}: something stands in the way`);
    }
    // Each leaf is drawn where the ground has it.
    for (const s of [-1, 1]) for (const z of [101, 242]) {
      const front = era.faces([Math.min(s * 7.4, s * 7.95), Math.max(s * 7.4, s * 7.95), 3, 6, z - 0.5, z + 0.5])
        .filter(({ at, normal }) => normal[0] * s < -0.99 && Math.abs(at[0][0]) < 7.95).map(({ at }) => Math.abs(at[0][0]).toFixed(2));
      assert.ok(front.length, `No leaf is drawn at (${s * 7.8}, ${z})`);
      assert.ok(ground.blocked(s * 7.85, z, 0.05));
    }
  });
}

/** On foot from the entrance of the mount into each room, and through the gates that were repaired. */
async function checkWalk({ load, check, era }) {
  const { WalkGround, RISHON_SOUTH_GATE } = await load('cinematic/flythrough');
  const { CHAMBERS, chamber, chamberStands } = await load('data/chamberCatalog');
  const { DEFAULT_SHITTAH } = await load('data/shittahDefaults');
  const { SHENI_WATCH } = await load('data/events');
  const { sheniWatchPost } = await load('data/harHabayisLife');
  const { ERA_LAYOUT } = await load('data/eras');
  const ground = new WalkGround();
  ground.setEra(era);

  const follow = walker(ground);

  if (era === 'bayis_rishon') await check('Bayis Rishon: up the south stairs, through both south gates, and into the great court', () => {
    const { outerCourt: { z1 }, innerCourt: { x1, z1: inner } } = ERA_LAYOUT.bayis_rishon;
    for (const u of [-7, 0, 7]) {
      follow(`south gates at ${u}`, [[u, 262], [u, 252], [u, 240], [u, z1 + 8], [u, z1 - 4], [u, inner + 10]], 0.03);
      // Round the end of the leaf, which stands open into the court.
      follow('on to the gate of the inner court', [[u, z1 - 4], [u, z1 - 12], [40, z1 - 12], [40, 0], [x1 - 4, 0]], 0.06);
    }
    // The openings are as wide as they are drawn, and the wall beside them is whole.
    for (const s of [-1, 1]) {
      for (const z of [z1 + 2, 248]) {
        assert.ok(!ground.blocked(s * (RISHON_SOUTH_GATE.half - 0.5), z, 0.05), `The gate at z = ${z} is too narrow`);
        assert.ok(ground.blocked(s * (RISHON_SOUTH_GATE.half + 1), z, 0.05), `The gate at z = ${z} has no pier`);
      }
      assert.ok(ground.blocked(s * 40, z1 + 2, 0.05));
      // The leaves of these gates and of the east gate stand open against the sides of the way in. They are 0.3 thick, with panels on them.
      for (const [x, z] of [[s * 7.8, 101], [s * 7.8, 242], [ERA_LAYOUT.bayis_rishon.outerCourt.x1 - 4, s * 7.8]]) {
        assert.ok(ground.blocked(x, z, 0.05), `One can walk through the leaf at (${x}, ${z})`);
      }
      for (const z of [101, 242]) assert.ok(!ground.blocked(s * 7.1, z, 0.05));
    }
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
      for (const [i, room] of row.rooms.entries()) {
        if (!chamberStands(room, reading)) continue;
        const { box: { x, y, z }, walkable = row.expectedWalkable } = room;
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
