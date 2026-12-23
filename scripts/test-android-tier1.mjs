/**
 * Tests of what the Android app does for phones and tablets: GPU textures and finished masonry out of its package,
 * drawing less on a hot device, and telling phones from tablets. `scripts/test.mjs` runs them.
 * They call the real page modules with a stand-in for `window.Capacitor`.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { assertSameMasonry } from './bake-native-architecture.mjs';
import { fakeAndroid, withGlobals } from './test-native-app.mjs';

const ROOT = path.join(import.meta.dirname, '..');

/** A `window` as in the app, or as on the website without `android`. */
const pageWindow = (search = '', android = null) => ({
  location: new URL(`https://${android ? 'localhost' : 'mikdash.app'}/${search}`),
  setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout, addEventListener() {}, removeEventListener() {},
  ...(android ? { Capacitor: android.Capacitor } : {}),
});

export async function checkNativeKtx2Default(vite) {
  console.log('\nAndroid app: GPU textures out of the package');
  const { KTX2_KEYS } = await vite.ssrLoadModule('/src/materials/photoTextures.ts');
  let loads = 0;
  /** The texture module as it starts on a page with this address, with the candidates for each photograph. */
  const start = (search, android, onLine, use = async () => {}) => {
    const window = pageWindow(search, android);
    return withGlobals({ window, location: window.location, navigator: { onLine } }, async () => {
      const photos = await vite.ssrLoadModule(`/src/materials/photoTextures.ts?tier1-${++loads}`);
      const at = (file) => new URL(`textures/${file}`, window.location).href;
      const flip = (key) => !/aerial/.test(key);
      const found = KTX2_KEYS.filter((key) => photos.resolveKtx2CandidateUrl(at(`${key}.webp`), flip(key)) === at(`${key}.ktx2`));
      await use(photos, at);
      return found.length;
    });
  };
  const android = fakeAndroid();
  assert.equal(KTX2_KEYS.length, 48);
  assert.equal(await start('', null, true), 0, 'the website keeps WebP');
  assert.equal(await start('?ktx2=1', null, true), 48, 'the website can opt in');
  assert.equal(await start('?ktx2=1', null, false), 0, 'the offline pack of the website holds no .ktx2');
  assert.equal(await start('', android, true), 48, 'the app uses every .ktx2');
  assert.equal(await start('?quality=medium', android, false), 48, 'airplane mode does not matter to files in the package');
  assert.equal(await start('?ktx2=0', android, true), 0, 'the app can opt out');

  // A phone without a fitting format, or with a damaged file, gets the WebP. A low tier never asks for the large file.
  const requests = [];
  const answer = {
    ProgressEvent: Event,
    createImageBitmap: async (_, options) => ({ width: options?.resizeWidth ?? 512, height: 512, close() {} }),
    fetch: async (input) => {
      const { pathname } = new URL(typeof input === 'string' ? input : input.url);
      requests.push(pathname);
      return pathname.endsWith('.ktx2') ? new Response('damaged', { status: 404 }) : new Response('webp');
    },
  };
  const warnings = [];
  const quietly = { ...answer, Worker: class { addEventListener() {} postMessage() {} terminate() {} }, console: { ...console, warn: (...args) => warnings.push(args.join(' ')) } };
  const load = (photos, url, quality, renderer) => photos.loadCappedPhoto(url, quality, false, { renderer });
  await withGlobals(quietly, () => start('', android, false, async (photos, at) => {
    const noFormat = { extensions: { has: () => false } };
    assert.ok(!(await load(photos, at('courtyard-pavement.webp'), 'medium', noFormat)).isCompressedTexture);
    assert.deepEqual(requests.splice(0), ['/textures/courtyard-pavement.webp']);
  }));
  await withGlobals(quietly, () => start('', android, false, async (photos, at) => {
    // Every phone with WebGL 2 has ETC2, and nearly every one has ASTC as well.
    const phone = { extensions: { has: (name) => /^WEBGL_compressed_texture_(astc|etc)$/.test(name), get: () => ({ getSupportedProfiles: () => ['ldr'] }) } };
    assert.ok(!(await load(photos, at('tashbetz-linen.webp'), 'low', phone)).isCompressedTexture);
    assert.deepEqual(requests.splice(0), ['/textures/tashbetz-linen-512.webp']);
    const fallback = await load(photos, at('altar-whitewash.webp'), 'medium', phone);
    photos.disposeKtx2Loader();
    assert.ok(!fallback.isCompressedTexture && fallback.image.width > 0, 'a .ktx2 that cannot be read falls back to the WebP');
    assert.ok(requests.includes('/textures/altar-whitewash.ktx2') && requests.at(-1) === '/textures/altar-whitewash.webp');
    assert.equal(photos.resolveKtx2CandidateUrl(at('altar-whitewash.webp')), null, 'it is not asked for twice');
    assert.ok(warnings.length > 0);
  }));

  // The package check (`check-dist-native.mjs`) now lives in `mikdash-native`; here verify all KTX2 & Basis assets exist in `public/`.
  for (const file of [...KTX2_KEYS.map((key) => `textures/${key}.ktx2`), 'basis/basis_transcoder.js', 'basis/basis_transcoder.wasm']) {
    assert.ok(fs.existsSync(path.join(ROOT, 'public', file)), `missing public/${file}`);
  }
  console.log('  PASS  on by default in the app and without a network, off on the website, ?ktx2=0, WebP fallback, low tiers, public KTX2/Basis assets');
}

/**
 * The masonry in the package of the app: equal to a fresh build in every byte, and left aside when it is of another build,
 * damaged or missing. `checkArchitectureGeometryCache` in `scripts/test.mjs` calls this with its fresh build and helpers.
 */
export async function checkPackagedMasonry(vite, { reference, materials, alike, stored, until }) {
  const { buildMasonryRecord, buildTempleArchitectureAsync, prefetchArchitectureGeometry } = await vite.ssrLoadModule('/src/builders/templeArchitecture.ts');
  const { ARCHITECTURE_FILE, packMasonry, unpackMasonry } = await vite.ssrLoadModule('/src/builders/architectureCache.ts');
  const { formatGeometryCacheKey, masonryKey } = await vite.ssrLoadModule('/src/engine/geometryWorkerPool.ts');
  const { AMAH } = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const buildId = 'temple-model-Tier1_ab';
  const key = formatGeometryCacheKey(masonryKey(AMAH, buildId));
  assert.equal(key, `arch-1|bayis_shlishi|all|48|all|${buildId}`);

  // The file, as `npm run build:native` writes it.
  const record = buildMasonryRecord();
  const content = Buffer.concat(packMasonry(key, record));
  const file = gzipSync(content, { level: 1 });
  const open = (bytes, wanted = key) => unpackMasonry(new Blob([bytes]).stream(), wanted);
  const again = await open(file);
  assertSameMasonry(again, record);
  for (const { attributes, index } of again.geometries) {
    for (const { buffer } of [...attributes, ...(index ? [index] : [])]) assert.ok(buffer instanceof ArrayBuffer);
  }

  // Whatever is wrong with the file, reading it fails. It never gives masonry with a fault in it. A part of the record is enough here.
  const few = Buffer.concat(packMasonry(key, { stages: record.stages, geometries: record.geometries.slice(0, 12) }));
  const small = gzipSync(few);
  assert.equal((await open(small)).geometries.length, 12);
  const flipped = Buffer.from(small);
  flipped[Math.floor(small.length / 2)] ^= 0x10;
  const other = Buffer.from(few);
  other.write('MKARCH2');
  for (const [name, bytes] of Object.entries({
    'a changed byte': flipped,
    'a file that ends early': small.subarray(0, small.length >> 1),
    'a missing checksum': small.subarray(0, small.length - 4),
    'content that ends early': gzipSync(few.subarray(0, few.length - 4)),
    'content that goes on': gzipSync(Buffer.concat([few, Buffer.alloc(4)])),
    'another format': gzipSync(other),
    'no gzip': Buffer.from('<!doctype html>'),
    'an empty file': Buffer.alloc(0),
  })) await assert.rejects(open(bytes), undefined, `${name} must be noticed`);
  await assert.rejects(open(small, key.replace('arch-1', 'arch-2')), /The masonry file is of arch-1\|/, 'another version');
  await assert.rejects(open(small, key.replace('Tier1', 'Tier2')), /The masonry file is of arch-1\|/, 'another build');

  // The page with that file in its package, and a worker that counts its starts.
  let workers = 0;
  const requests = [];
  const warnings = [];
  class CountingWorker {
    constructor() { workers++; setTimeout(() => this.onmessage?.({ data: structuredClone(record) }), 0); }
    terminate() {}
  }
  const visit = (android, response, options, { settled = async () => {}, compare = true, ...extra } = {}) => withGlobals({
    window: pageWindow('', android),
    document: { ...globalThis.document, baseURI: 'https://localhost/' },
    Worker: CountingWorker,
    fetch: async (url) => { requests.push(String(url)); return response(); },
    console: { ...console, warn: (...args) => warnings.push(args.join(' ')) },
    ...extra,
  }, async () => {
    void prefetchArchitectureGeometry({ saveDelay: 0, ...options });
    const { group, dispose } = await buildTempleArchitectureAsync(materials, { saveDelay: 0, ...options });
    if (compare) alike(reference, group);
    const exact = [];
    group.traverse((object) => { if (object.isMesh) exact.push(...Object.values(object.geometry.attributes)); });
    assert.ok(exact.every(({ array }) => array.byteLength === array.buffer.byteLength), 'no view into a larger buffer');
    // Leaving the scene calls off a write to the disk that has not started.
    await settled();
    dispose();
  });
  const android = fakeAndroid();
  const packaged = () => new Response(file);
  const before = stored().map(({ key: name }) => name);

  await visit(android, packaged, { buildId }, { settled: () => new Promise((done) => { setTimeout(done, 100); }) });
  assert.deepEqual([requests.splice(0), workers, warnings.length], [[`https://localhost/${ARCHITECTURE_FILE}`], 0, 0], 'the first start reads the package and builds nothing');
  assert.deepEqual(stored().map(({ key: name }) => name), before, 'the package is not copied to the disk');

  // Other code than the file was made for: the worker builds, the disk keeps it, and the next start reads the disk.
  const newer = { buildId: 'temple-model-Tier1_cd' };
  await visit(android, packaged, newer, { settled: () => until(() => stored()[0]?.meta.bucket === newer.buildId) });
  assert.deepEqual([requests.splice(0).length, workers, warnings.length], [1, 1, 1]);
  assert.match(warnings.pop(), /cannot be used and is built instead.*wanted .*Tier1_cd/);
  assert.deepEqual(stored().map(({ meta }) => meta.bucket), [newer.buildId]);
  await visit(android, packaged, newer, { compare: false });
  assert.deepEqual([requests.length, workers, warnings.length], [0, 1, 0], 'the disk comes first');

  // No file and no worker: the page builds the masonry itself.
  await visit(android, () => new Response('', { status: 404 }), { buildId: 'temple-model-Tier1_ef' }, { Worker: class { constructor() { throw new Error('restricted'); } } });
  assert.deepEqual([requests.splice(0).length, workers, warnings.splice(0).length], [1, 1, 1]);

  // The website never asks for the file.
  await visit(null, packaged, { buildId: 'temple-model-Tier1_gh' }, { compare: false });
  assert.deepEqual([requests.length, workers, warnings.length], [0, 2, 0]);
  console.log(`  PASS  App package: ${again.geometries.length} geometries, ${(content.length / 1e6).toFixed(1)} MB equal in every byte; other builds, damage and a missing file fall back to the worker or a plain build; the website never asks`);
}

/** `build:native` bakes the finished masonry (`check-dist-native.mjs` verifies it in `mikdash-native`). */
export async function checkPackagedMasonryGate() {
  const { scripts } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.match(scripts['build:native'], /vite build --mode native && node scripts\/bake-native-architecture\.mjs/);
  assert.ok(fs.existsSync(path.join(ROOT, 'scripts/bake-native-architecture.mjs')), 'missing scripts/bake-native-architecture.mjs');
  console.log('  PASS  build:native bakes the masonry (dist-native gate lives in mikdash-native)');
}

/** How hot the phone is: from the plugin through `src/platform` to the size of the picture. */
export async function checkHeatAndDeviceClasses(vite) {
  console.log('\nAndroid app: heat, and phones and tablets apart');
  const platform = await vite.ssrLoadModule('/src/platform/index.ts');
  const settle = () => new Promise((done) => { setTimeout(done, 5); });

  // The website always counts as cool and listens to nothing.
  await withGlobals({ window: pageWindow() }, async () => {
    platform.onThermalLevelChange(() => assert.fail('the website knows no heat'));
    assert.equal(await platform.getThermalLevel(), 'nominal');
    await settle();
  });
  // The app hears the level of now and every later one. Anything unknown counts as cool, and so does an older app.
  const hear = async (android, use) => withGlobals({ window: pageWindow('', android) }, async () => {
    const levels = [];
    platform.onThermalLevelChange((level) => levels.push(level));
    await use();
    await settle();
    return levels;
  });
  const warm = fakeAndroid({ 'MikdashNative.getThermalStatus': () => ({ status: 'light' }) });
  assert.deepEqual(await hear(warm, async () => {
    await settle();
    for (const status of ['moderate', 'severe', 'critical', 'nominal', 'boiling', undefined]) warm.listeners.thermalStatusChange({ status });
  }), ['light', 'moderate', 'severe', 'critical', 'nominal', 'nominal', 'nominal']);
  const changed = fakeAndroid({ 'MikdashNative.getThermalStatus': async () => { await settle(); return { status: 'light' }; } });
  assert.deepEqual(await hear(changed, async () => changed.listeners.thermalStatusChange({ status: 'severe' })), ['severe'], 'a late answer does not undo a newer level');
  const older = fakeAndroid({ 'MikdashNative.getThermalStatus': () => { throw new Error('not implemented'); } });
  assert.deepEqual(await hear(older, settle), ['nominal']);

  const { COOL_HOLD_MS, HeatGovernor } = await vite.ssrLoadModule('/src/engine/frameGovernor.ts');
  /** A device drawing 60 frames a second. `run` lets time pass and returns what changed, with the second it happened in. */
  const device = ({ base = 1.5, tiers = 1, fixedTier = false } = {}) => {
    const heat = new HeatGovernor();
    const state = { heat, now: 0, down: 0, get ratio() { return Math.min(base, heat.ratio ?? Infinity); } };
    state.run = (level, seconds) => {
      heat.level = level;
      const log = [];
      for (const end = state.now + seconds * 1000; state.now < end; state.now += 1000 / 60) {
        const before = state.ratio;
        const action = heat.note(state.now, { base, floor: 0.85, canStepTier: !fixedTier && state.down < tiers, tiersDown: state.down });
        if (action === 'tier-down') state.down++;
        if (action === 'tier-up') state.down--;
        assert.ok(Math.abs(state.ratio - before) < 0.1001, 'the picture changes in small steps');
        if (action !== 'none') log.push([action, state.now / 1000]);
      }
      return log;
    };
    return state;
  };
  const names = (log) => log.map(([action]) => action).join(' ');

  const phone = device();
  assert.deepEqual([phone.run('nominal', 30), phone.run('light', 30), phone.ratio], [[], [], 1.5], 'a cool device draws everything');
  const warmer = phone.run('moderate', 30);
  assert.equal(names(warmer), 'post ratio ratio ratio ratio ratio');
  assert.ok(warmer.at(-1)[1] - warmer[0][1] < 13, 'one pixel for each CSS pixel within 13 seconds');
  assert.deepEqual([phone.ratio, phone.heat.postLevel, phone.down], [1, 1, 0]);
  assert.deepEqual(phone.run('moderate', 120), [], 'and then it stays');
  const severe = phone.run('severe', 30);
  assert.equal(names(severe), 'post tier-down');
  assert.ok(severe.at(-1)[1] - severe[0][1] < 3, 'a leaner tier within 3 seconds');
  assert.equal(phone.ratio, 1);
  // Cool again: after a while everything comes back, one step at a time.
  const start = phone.now / 1000;
  const cooler = phone.run('light', 120);
  assert.equal(names(cooler), 'tier-up post ratio ratio ratio ratio ratio');
  assert.ok(cooler[0][1] - start >= COOL_HOLD_MS / 1000 - 0.1, 'nothing comes back before the phone has been cool for a while');
  assert.deepEqual([phone.ratio, phone.heat.ratio, phone.heat.postLevel, phone.down], [1.5, null, 0, 0], 'all is as before');

  // Getting warm again at once makes the next wait longer. A level that only flickers brings nothing back.
  const first = phone.run('moderate', 20) && phone.now;
  const wait = (log, since) => log[0][1] * 1000 - since;
  assert.ok(wait(phone.run('nominal', 100), first) >= COOL_HOLD_MS * 2 - 100, 'the second wait is twice as long');
  phone.run('moderate', 20);
  for (let i = 0; i < 20; i++) assert.deepEqual([...phone.run('nominal', 10), ...phone.run('moderate', 10)], [], 'no change back and forth');

  // Hot and cool again between two frames: no frame sees the hot level, and still the whole wait starts again.
  for (const hot of ['moderate', 'severe', 'critical']) {
    for (const cool of ['light', 'nominal']) {
      const pulse = device();
      pulse.run('severe', 30);
      assert.deepEqual(pulse.run(cool, 19.67), [], 'not yet cool for long enough');
      const since = pulse.now;
      pulse.heat.hear(hot, pulse.ratio);
      pulse.heat.hear(cool, pulse.ratio);
      const back = pulse.run(cool, 120);
      assert.ok(wait(back, since) >= COOL_HOLD_MS && wait(back, since) < COOL_HOLD_MS + 50, `${hot} > ${cool} between two frames: something came back after ${wait(back, since)} ms`);
      assert.deepEqual([pulse.ratio, pulse.heat.postLevel, pulse.down], [1.5, 0, 0], 'and then everything comes back');
    }
  }

  // A device that is only less hot than before gets nothing back. Once it is cool, all of it.
  const tablet = device({ tiers: 2 });
  assert.equal(names(tablet.run('critical', 60)), 'post tier-down tier-down ratio ratio ratio ratio ratio ratio ratio');
  assert.deepEqual([tablet.down, tablet.ratio], [2, 0.85], 'the smallest picture on a critical device');
  assert.deepEqual([...tablet.run('severe', 200), ...tablet.run('moderate', 200)], [], 'from critical to moderate nothing comes back');
  assert.deepEqual([tablet.down, tablet.ratio, tablet.heat.postLevel], [2, 0.85, 3]);
  tablet.run('light', 120);
  assert.deepEqual([tablet.down, tablet.ratio, tablet.heat.postLevel], [0, 1.5, 0]);

  // A tier that the viewer chose stays. Then only the picture gets smaller.
  const chosen = device({ fixedTier: true });
  assert.doesNotMatch(names(chosen.run('severe', 60)), /tier/);
  assert.deepEqual([chosen.down, chosen.ratio], [0, 0.85]);

  // Phones and tablets, by the names that WebGL gives in Chrome and in the app.
  const { classifyMobileGpuName, touchDeviceQuality, touchPixelRatioCap } = await vite.ssrLoadModule('/src/engine/gpuClassifier.ts');
  for (const [strength, gpus] of Object.entries({
    flagship: ['Adreno (TM) 730', 'ANGLE (Qualcomm, Adreno (TM) 740, OpenGL ES 3.2)', 'Adreno (TM) 750', 'Adreno (TM) 830', 'Immortalis-G720', 'Mali-G715-Immortalis MC11', 'ANGLE (ARM, Mali-G710, OpenGL ES 3.2)', 'Mali-G720', 'Mali G1-Ultra MC12', 'Samsung Xclipse 940', 'Apple M2', 'PowerVR D-Series DXT-48-1536 MC1'],
    mid: ['Adreno (TM) 650', 'Adreno (TM) 660', 'Adreno (TM) 710', 'Adreno (TM) 810', 'Mali-G78', 'Mali-G610 MC6', 'Mali-G68 MC4', 'Samsung Xclipse 540'],
    entry: ['Adreno (TM) 610', 'Adreno (TM) 619', 'Adreno (TM) 702', 'Mali-G57 MC2', 'Mali-G52', 'Mali-T830', 'PowerVR Rogue GE8320'],
    unknown: ['', 'Apple GPU', 'ANGLE (Intel, Mesa Intel(R) UHD Graphics (JSL), OpenGL ES 3.2)', 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3080)'],
  })) for (const gpu of gpus) assert.equal(classifyMobileGpuName(gpu), strength, gpu);

  const small = { shortEdge: 412, devicePixelRatio: 2.6, memory: 8, cores: 8 };
  const large = { shortEdge: 753, devicePixelRatio: 2.1, memory: 8, cores: 8 };
  for (const [name, device, quality, cap] of [
    ['flagship tablet', { ...large, gpu: 'Adreno (TM) 740' }, 'medium', 1.5],
    ['flagship tablet that reports 4 GB', { ...large, memory: 4, gpu: 'Immortalis-G720' }, 'medium', 1.5],
    ['tablet of the middle class', { ...large, memory: 4, gpu: 'Mali-G610 MC4' }, 'medium', 1.25],
    ['cheap tablet', { shortEdge: 800, devicePixelRatio: 1.5, memory: 4, cores: 8, gpu: 'Adreno (TM) 619' }, 'low', 1.25],
    ['very small tablet', { shortEdge: 600, devicePixelRatio: 1, memory: 2, cores: 4, gpu: 'PowerVR Rogue GE8320' }, 'ultra_low', 1.25],
    ['iPad', { shortEdge: 820, devicePixelRatio: 2, cores: 8, gpu: 'Apple GPU' }, 'medium', 1.5],
    ['flagship phone', { ...small, gpu: 'Adreno (TM) 830' }, 'medium', 1.5],
    ['phone of the middle class', { ...small, memory: 4, gpu: 'Mali-G68 MC4' }, 'low', 1.25],
    ['cheap phone with much memory', { ...small, gpu: 'Mali-G57 MC2' }, 'low', 1.25],
    ['iPhone', { shortEdge: 390, devicePixelRatio: 3, cores: 6, gpu: 'Apple GPU' }, 'low', 1.5],
    ['tablet before WebGL starts', large, 'medium', 1.5],
    ['phone before WebGL starts', { ...small, memory: 4 }, 'low', 1.25],
  ]) assert.deepEqual([touchDeviceQuality(device), touchPixelRatioCap(device)], [quality, cap], name);

  // What that means for a screen of 2560 × 1600 or 1440p: far fewer pixels than it has, in every tier.
  const { pixelRatioFor } = await vite.ssrLoadModule('/src/engine/scene.ts');
  for (const [width, height, device] of [[1280, 800, 2], [412, 915, 3.5]]) {
    for (const quality of ['low', 'medium', 'high', 'ultra']) {
      for (const [gpu, cap] of [['Adreno (TM) 740', 1.5], ['Adreno (TM) 650', 1.25]]) {
        const ratio = pixelRatioFor(quality, { device, width, height, touch: true, touchCap: touchPixelRatioCap({ memory: 8, gpu }), webkit: false });
        assert.ok(ratio <= cap && ratio >= 1, `${quality} on ${gpu}: ${ratio}`);
      }
    }
  }

  // Native Java plugin thermal checks now live in `mikdash-native`.
  console.log('  PASS  thermal levels from the app only; 1.5 to 1.0 in small steps, a leaner tier when severe, slow way back without flicker; 12 devices by GPU, memory and screen');
}

/**
 * The real `TempleEngine` with both of its governors: one follows the frame time, the other one the heat. Only what draws
 * is left out. A hot device must never get a larger picture or one more pass, whatever the frame governor did before and
 * whichever tier the viewer picks, also between the report of the device and the next frame.
 */
export async function checkHeatNeverEnlargesThePicture(vite) {
  console.log('\nAndroid app: heat and slow frames together');
  const { TempleEngine } = await vite.ssrLoadModule('/src/engine/scene.ts');
  const { COOL_HOLD_MS, FrameGovernor, HeatGovernor, adaptivePostProfile } = await vite.ssrLoadModule('/src/engine/frameGovernor.ts');
  const nothing = () => {};
  const HOT = ['moderate', 'severe', 'critical'];
  const TIERS = ['ultra_low', 'low', 'medium', 'high', 'ultra'];
  /** The tiers that draw bloom on a cool device. */
  const BLOOM = ['medium', 'high', 'ultra'];
  const PASSES = ['contactShade', 'ssgi', 'ssr', 'godrays'];
  /** The passes that `after` draws and `before` did not, or that it draws larger. */
  const added = (before, after) => PASSES.filter((pass) => after[`${pass}Enabled`] && !(before[`${pass}Enabled`] && after[`${pass}Scale`] <= before[`${pass}Scale`]));
  const tablet = { devicePixelRatio: 2, innerWidth: 800, innerHeight: 1280 };

  await withGlobals({ window: tablet, document: { documentElement: { dataset: {} } } }, async () => {
    const start = (qualityPreset, backend = 'webgl2') => {
      let drawn = Infinity;
      let shadowMaps = 0;
      const container = { clientWidth: 800, clientHeight: 1280 };
      const engine = Object.assign(Object.create(TempleEngine.prototype), {
        qualityPreset, container, governor: new FrameGovernor(), heat: new HeatGovernor(), heatTiers: [], tierChosen: false,
        governorEligible: true, autoQualityEnabled: true, isTouchDevice: true, touchCap: 1.5, disposed: false,
        drawWidth: 0, drawHeight: 0, fixedSize: [], animated: new Set(), gpuTimer: null, composer: null,
        activeBackend: backend, webgpu: backend === 'webgpu' ? {} : null,
        contactShade: { enabled: true, updateGtaoMaterial: nothing }, contactPass: { setResolutionScale: nothing }, particlePass: {},
        renderer: { xr: { isPresenting: false }, shadowMap: {}, setPixelRatio: (ratio) => { drawn = ratio; }, setSize: nothing },
        camera: { updateProjectionMatrix: nothing }, sun: {}, bloom: {}, materials: { setQuality: nothing },
        visibility: { invalidateShadows: nothing, refreshCasters: nothing, exact: true },
        // What the tiers draw is not the subject here.
        ...Object.fromEntries(['toneProfile', 'setInterior', 'updateInteriorRadiosity', 'updateDust', 'resetEnvironments', 'disposeNearShadow', 'ensureComposer', 'syncWebgpuPost']
          .map((method) => { assert.equal(typeof TempleEngine.prototype[method], 'function', method); return [method, () => ({})]; })),
        dust: { mesh: {} }, skyUniforms: { uTime: { value: 0 } }, sizeShadowMap: () => { shadowMaps++; },
      });
      // As the constructor does.
      engine.setQuality(qualityPreset);
      const run = { engine, container, now: 1000, get drawn() { return drawn; }, get passes() { return engine.activePostProfile(); }, get shadowMaps() { return shadowMaps; } };
      /** Whatever happens to a device that is hot, or that becomes hot by it: nothing may grow. */
      run.guard = (change, what) => {
        const ratio = engine.effectiveRatio();
        const { passes } = run;
        const bloom = engine.bloom.enabled;
        change();
        if (!HOT.includes(engine.heat.level)) return;
        assert.ok(engine.effectiveRatio() <= ratio, `${what}: the pixel ratio went up from ${ratio} to ${engine.effectiveRatio()}`);
        assert.deepEqual(added(passes, run.passes), [], `${what}: passes came back`);
        assert.ok(bloom || !engine.bloom.enabled, `${what}: bloom came back`);
        if (backend === 'webgl2' && engine.quality !== 'low') assert.ok(!engine.contactShade.enabled || run.passes.contactShadeEnabled, `${what}: the pass is still drawn`);
      };
      run.hear = (level) => run.guard(() => engine.setThermalLevel(level), `the device says ${level}`);
      run.pick = (quality) => run.guard(() => engine.setQuality(quality, true), `the viewer picks ${quality} at ${engine.heat.level}`);
      /** Draws for so many seconds. `each` gets the pixel ratio before and after every frame that changed it. */
      run.draw = (seconds, ms, each = nothing) => {
        for (const end = run.now + seconds * 1000; run.now < end;) {
          const before = drawn;
          run.now += ms;
          run.guard(() => engine.noteFrame(run.now, true), `${engine.quality} at ${engine.heat.level}`);
          assert.equal(drawn, engine.effectiveRatio(), 'the canvas has the size that the governors ask for');
          if (drawn !== before) each(before, drawn);
        }
        return drawn;
      };
      return run;
    };
    const never = (when) => (before, after) => assert.ok(after <= before, `${when}: the pixel ratio went up from ${before} to ${after}`);

    // Slow frames first bring the ratio down to its least. Then the device gets hotter, along every path, and the frames are
    // fast or slow on the leaner tier. Fast frames would let the frame governor go up again.
    let runs = 0;
    for (const quality of ['medium', 'high', 'ultra']) {
      for (const path of [['moderate', 'severe', 'critical'], ['severe', 'critical'], ['critical', 'moderate'], ['light', 'severe'], ['moderate', 'critical', 'severe']]) {
        for (const slowFor of [0, 9, 35]) {
          for (const ms of [1000 / 60, 40, 90]) {
            const device = start(quality);
            const cool = device.drawn;
            device.draw(slowFor, 40);
            if (slowFor === 35) assert.equal(device.drawn, 0.85, `${quality}: slow frames alone bring the smallest picture`);
            if (slowFor === 9) assert.ok(device.drawn < cool || quality !== 'medium');
            for (const level of path) {
              const at = `${quality}, ${slowFor} s of slow frames, ${path.join(' > ')}, ${Math.round(ms)} ms, now ${level}`;
              device.hear(level);
              // `light` asks for nothing, so the frame time alone still decides there.
              device.draw(45, ms, level === 'light' ? nothing : never(at));
            }
            assert.ok(device.engine.heatTiers.length > 0 || device.engine.quality === 'low', 'heat or slow frames took a tier off');
            runs++;
          }
        }
      }
    }

    // A window that changes its size, and a tier that the viewer picks, do not enlarge the picture of a hot device either.
    const hot = start('medium');
    hot.draw(35, 40);
    hot.engine.setThermalLevel('moderate');
    hot.draw(5, 40);
    Object.assign(hot.container, { clientWidth: 400, clientHeight: 900 });
    hot.engine.resize();
    assert.equal(hot.drawn, 0.85, 'split screen');
    // A very large window has a smaller pixel ratio. When it shrinks right after the report, that ratio stays.
    const large = start('high');
    large.guard(() => { Object.assign(large.container, { clientWidth: 2000, clientHeight: 3000 }); large.engine.resize(); }, 'large');
    assert.ok(large.drawn < 1.2);
    large.hear('severe');
    large.guard(() => { Object.assign(large.container, { clientWidth: 400, clientHeight: 900 }); large.engine.resize(); }, 'a window that shrinks');
    hot.engine.setQuality('high', true);
    assert.equal(hot.drawn, 0.85, 'another tier');

    // The viewer picks a tier while the device is hot: before the next frame, right after it, or once the heat has had its effect.
    let picks = 0;
    for (const backend of ['webgl2', 'webgpu']) {
      for (const from of TIERS) {
        for (const slowFor of [0, 20, 60]) {
          for (const level of HOT) {
            for (const frames of [0, 1, 1200]) {
              for (const to of TIERS) {
                const device = start(from, backend);
                device.draw(slowFor, 40);
                device.hear(level);
                device.draw(frames / 60, 1000 / 60);
                device.pick(to);
                device.draw(70, 1000 / 60);
                assert.equal(device.engine.quality, to, 'the tier that the viewer picked stays');
                // Cool again: bloom comes back with the passes, and not before.
                const { enabled } = device.engine.bloom;
                device.engine.setThermalLevel(picks % 2 ? 'light' : 'nominal');
                device.draw(COOL_HOLD_MS / 1000 - 0.5, 1000 / 60);
                assert.equal(device.engine.bloom.enabled, enabled, `${from} > ${to}: bloom changed too early`);
                device.draw(1, 1000 / 60);
                assert.deepEqual([device.engine.heat.postLevel, device.engine.bloom.enabled], [0, BLOOM.includes(to)], `${from} > ${to}, cool: bloom as the tier has it`);
                picks++;
              }
            }
          }
        }
      }
    }
    // A tier with a smaller screen, a hotter report and one pick after the other, all before the next frame.
    const quick = start('high');
    quick.draw(60, 40);
    const least = quick.drawn;
    for (const step of ['severe', 'ultra', 'moderate', 'high', 'critical', 'medium', 'ultra']) (HOT.includes(step) ? quick.hear : quick.pick)(step);
    quick.guard(() => { Object.assign(quick.container, { clientWidth: 300, clientHeight: 500 }); quick.engine.resize(); }, 'a smaller window');
    assert.deepEqual([quick.drawn, quick.engine.contactShade.enabled], [least, false]);

    // The passes go with the report itself. From high to ultra they stay off for as long as the device is warm. Then they come back.
    const warm = start('high');
    warm.draw(1, 1000 / 60);
    assert.deepEqual([warm.passes.contactShadeEnabled, warm.passes.godraysEnabled], [true, true]);
    const maps = warm.shadowMaps;
    warm.hear('moderate');
    assert.deepEqual([warm.engine.contactShade.enabled, warm.passes.godraysEnabled, warm.shadowMaps], [false, false, maps + 1], 'at once, and the shadow map too');
    warm.draw(30, 1000 / 60);
    warm.pick('ultra');
    warm.draw(300, 1000 / 60, () => assert.fail('nothing changes any more'));
    assert.deepEqual([warm.drawn, warm.engine.contactShade.enabled, warm.passes.godraysEnabled], [1, false, false]);
    warm.engine.setThermalLevel('nominal');
    warm.draw(COOL_HOLD_MS / 1000 - 1, 1000 / 60, () => assert.fail('too early'));
    assert.equal(warm.engine.contactShade.enabled, false);
    warm.draw(120, 1000 / 60);
    assert.deepEqual([warm.drawn, warm.passes], [1.5, adaptivePostProfile('ultra', 'webgl2', 0)], 'cool and fast: ultra as it should be');

    // WebGPU, with the real effects: without bloom the picture still gets its grade and smooth edges, as on WebGL2.
    const { createPostProcessing } = await vite.ssrLoadModule('/src/engine/webgpuRuntime.ts');
    const { RenderPipeline } = await import('three/webgpu');
    const T = await import('three');
    const gpu = start('low', 'webgpu').engine;
    delete gpu.syncWebgpuPost;
    const straight = [];
    const canvas = { toneMapping: T.AgXToneMapping, outputColorSpace: T.SRGBColorSpace, render: () => straight.push(gpu.quality) };
    Object.assign(gpu, {
      webgpuPost: createPostProcessing(canvas, new T.Scene(), new T.PerspectiveCamera(), new T.Box3()), camera: new T.PerspectiveCamera(),
      interior: 0, light: { moon: 0, beams: 1 }, shaftAt: new T.Vector3(), skyUniforms: { uTime: { value: 0 }, uSunDirection: { value: new T.Vector3(0, 1, 0) } },
    });
    gpu.camera.updateProjectionMatrix();
    Object.assign(gpu.visibility, { exteriorVisible: true, getEra: () => 'mishkan' });
    /** The effects that the picture is made of, or null when the scene goes straight to the canvas. */
    const effects = () => {
      let found = null;
      const { render } = RenderPipeline.prototype;
      RenderPipeline.prototype.render = function look() {
        const types = new Set();
        this.outputNode.traverse((node) => types.add(node.constructor.name));
        found = ['BloomNode', 'FXAANode'].filter((type) => types.has(type));
      };
      try { gpu.webgpuPost.render(); } finally { RenderPipeline.prototype.render = render; }
      return found;
    };
    gpu.setQuality('medium', true);
    assert.deepEqual(effects(), ['BloomNode', 'FXAANode'], 'a cool device');
    gpu.setQuality('low', true);
    assert.deepEqual([effects(), straight], [null, ['low']]);
    gpu.setThermalLevel('critical');
    gpu.setQuality('medium', true);
    assert.deepEqual(effects(), ['FXAANode'], 'a hot device draws no bloom');
    gpu.setThermalLevel('nominal');
    for (let now = 1000; now < 30_000; now += 1000 / 60) gpu.noteFrame(now, true);
    assert.deepEqual(effects(), ['BloomNode', 'FXAANode'], 'cool again');
    gpu.webgpuPost.dispose();

    // A capture with a fixed picture hears nothing.
    const capture = start('high');
    capture.engine.governorEligible = false;
    capture.engine.setThermalLevel('critical');
    assert.deepEqual([capture.engine.contactShade.enabled, capture.passes.level], [true, 0]);

    // Cool again. Nothing happens for a while. Then the tier comes back with the same small picture, which grows in small
    // steps, and only while the frames are fast.
    const back = start('medium');
    const full = back.drawn;
    back.draw(35, 40);
    back.hear('severe');
    back.draw(30, 1000 / 60, never('severe'));
    assert.deepEqual([back.engine.quality, back.drawn, back.engine.bloom.enabled], ['low', 0.85, false]);
    back.engine.setThermalLevel('nominal');
    const cooled = back.now;
    back.draw(60, 24, () => assert.fail('frames that are not fast leave no room for a larger picture'));
    assert.equal(back.engine.quality, 'medium', 'the tier is back');
    const steps = [];
    back.draw(60, 1000 / 60, (before, after) => { assert.ok(after > before && after - before < 0.1001, `${before} to ${after}`); steps.push(back.now); });
    assert.deepEqual([back.drawn, back.engine.bloom.enabled], [full, true], 'everything is back');
    assert.ok(steps[0] - cooled >= COOL_HOLD_MS && steps.every((at, i) => i === 0 || at - steps[i - 1] >= 2500), 'one step at a time');
    console.log(`  PASS  ${runs} ways to get hot and ${picks} tiers picked on a hot device never enlarge the picture or bring a pass or bloom back; it grows again in ${steps.length} small steps once cool and fast`);
  });
}

/** `window.matchMedia` of a screen of this size, for the queries that the drawer uses. */
const screenOf = (width, height, { finger = true, mouse = false } = {}) => (query) => ({
  media: query,
  matches: query.split(',').some((part) => part.trim().split(' and ').every((term) => {
    const [, name, value] = /^\(([a-z-]+): ([a-z0-9]+)\)$/.exec(term.trim()) ?? assert.fail(`the test does not know ${term}`);
    const px = parseInt(value, 10);
    switch (name) {
      case 'min-width': return width >= px;
      case 'max-width': return width <= px;
      case 'min-height': return height >= px;
      case 'max-height': return height <= px;
      // With a mouse or a trackpad the first pointer of a tablet may be a fine one.
      case 'pointer': return value === (finger && !mouse ? 'coarse' : 'fine');
      case 'any-pointer': return value === 'coarse' ? finger : mouse || !finger;
      default: return assert.fail(`the test does not know ${name}`);
    }
  })),
  addEventListener() {}, removeEventListener() {},
});

export async function checkTabletsAndKeyboards(vite) {
  console.log('\nTablets and Chromebooks: windows of any size, the drawer beside the scene, keyboards and pens');
  // AndroidManifest checks now live in `mikdash-native`.

  const { SIDE_DOCK_QUERY, drawerCoversScene, sceneShiftBeside } = await vite.ssrLoadModule('/src/ui/drawerDock.ts');
  const { cameraMoveKeysBlocked } = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
  const { TempleHUD } = await vite.ssrLoadModule('/src/ui/hud.ts');
  // A copy of its own: other checks have already pressed keys.
  const { noteKeyboard, showTouchHints } = await vite.ssrLoadModule('/src/ui/keyboardUse.ts?tablets');
  class Element { constructor(field = false) { this.field = field; } closest(selector) { return this.field && selector.includes('input') ? this : null; } }
  const key = (code, target = null) => ({ code, target });
  /** What an open drawer does on this screen. */
  const drawerOn = (width, height, pointers) => {
    const matchMedia = screenOf(width, height, pointers);
    const document = {
      activeElement: null, body: { classList: { contains: () => false } },
      querySelector: (selector) => (selector === '.hud.has-drawer' ? {} : null), querySelectorAll: () => [],
    };
    return withGlobals({ window: { matchMedia, innerWidth: width, innerHeight: height }, document, Element }, async () => {
      let open = true;
      const hud = Object.assign(Object.create(TempleHUD.prototype), {
        compact: matchMedia('(max-width: 820px), (max-height: 500px)'), sideDock: matchMedia(SIDE_DOCK_QUERY),
        lastTap: { scene: true, at: performance.now(), y: height }, placement: null, setDrawer: (on) => { open = on; }, drawers: null,
      });
      hud.placeSheetForTap();
      hud.makeRoom();
      assert.equal(cameraMoveKeysBlocked(key('KeyW')), drawerCoversScene());
      return { sheet: hud.drawerIsSheet(), placed: hud.placement !== null, stays: open, walks: !drawerCoversScene() };
    });
  };
  const beside = { sheet: false, placed: false, stays: true, walks: true };
  const sheet = { sheet: true, placed: true, stays: false, walks: false };
  for (const [width, height] of [[768, 1024], [800, 1280], [820, 1180], [834, 1194], [1024, 768], [1280, 800]]) {
    assert.deepEqual(await drawerOn(width, height), beside, `tablet, ${width} x ${height}`);
    assert.deepEqual(await drawerOn(width, height, { mouse: true }), beside, `tablet with a trackpad, ${width} x ${height}`);
  }
  for (const [width, height] of [[390, 844], [400, 900], [844, 390], [600, 960]]) {
    assert.deepEqual(await drawerOn(width, height), sheet, `phone or narrow part of a split screen, ${width} x ${height}`);
  }
  assert.deepEqual(await drawerOn(800, 900, { finger: false, mouse: true }), sheet, 'a narrow window of a desktop keeps its sheet');
  assert.deepEqual(await drawerOn(1440, 900, { finger: false, mouse: true }), beside, 'a desktop');
  // The style sheet makes the same choice.
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/main.css'), 'utf8');
  const dockRule = /@media ([^{]*)\{\s*\.hud \{\s*--hud-bar-h: 58px;/.exec(css)?.[1].trim() ?? '';
  for (const term of SIDE_DOCK_QUERY.split(' and ')) assert.ok(dockRule.includes(term), `main.css has ${term}`);

  // The middle of the picture goes to the middle of the free part.
  assert.equal(sceneShiftBeside(512, 416, 1024), 256, 'the drawer on the right and its rail cover the right half');
  assert.equal(sceneShiftBeside(96, 416, 1024), -256, 'in Hebrew the picture moves the other way');
  assert.equal(sceneShiftBeside(391, 369, 768), 189);
  assert.equal(sceneShiftBeside(8, 369, 768), -188);
  const hud = Object.assign(Object.create(TempleHUD.prototype), {
    drawerOpen: true, sideDock: { matches: true }, besideDrawer: 189, element: { classList: { contains: () => false } },
  });
  assert.equal(hud.sceneShift, 189);
  assert.equal(Object.assign(hud, { drawerOpen: false }).sceneShift, 0, 'a closed drawer covers nothing');
  assert.equal(Object.assign(hud, { drawerOpen: true, sideDock: { matches: false } }).sceneShift, 0, 'a desktop keeps its view');

  // Hints: a finger first, and the keys from the first key on.
  await withGlobals({ window: { matchMedia: screenOf(1280, 800, { finger: false, mouse: true }) } }, async () => assert.equal(showTouchHints(), false, 'a desktop'));
  await withGlobals({ window: { matchMedia: screenOf(1280, 800) } }, async () => {
    assert.equal(showTouchHints(), true, 'a tablet speaks of the thumb pad');
    assert.equal(noteKeyboard(key('KeyW', new Element(true))), false);
    assert.equal(noteKeyboard(key('')), false);
    assert.equal(showTouchHints(), true, 'typing in a field says nothing about a keyboard cover');
    assert.equal(noteKeyboard(key('KeyW', new Element())), true);
    assert.equal(showTouchHints(), false, 'with a keyboard cover the hints name the keys');
    assert.equal(noteKeyboard(key('KeyS', new Element())), false, 'only the first key changes the hints');
  });
  console.log('  PASS  manifest, drawer at 12 screen sizes, middle of the scene, walking keys, hints');
}
