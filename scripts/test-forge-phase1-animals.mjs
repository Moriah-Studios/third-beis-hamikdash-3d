/**
 * Regression suite of the Mikdash Organic Forge, phase 1: the six rigged animals and the way they move.
 *
 *   1. Files: licence, triangle and size budgets, indexed geometry, bones, weights, one-sided matte materials.
 *   2. Shape at rest, measured on the skinned vertices: feet on y = 0, the face to +Z, and the horns of the bull clear above its eyes and hooves.
 *   3. Gait: idle animals differ from each other, a planted hoof neither slides nor sinks, the four beats come in their order, birds peck,
 *      walk and fly, and a paused clock gives a still picture.
 *   4. Loader: gold horns, the olive wreath and the crimson wool follow the head, a turned head for the Semichah, clean disposal.
 *   5. The scenes of the Korbanos and of Yom Kippur with the sculpts in them.
 *   6. WebGPU bridge without a fallback, and no cost at startup.
 *
 * Run:
 *   node scripts/test-forge-phase1-animals.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import * as THREE from 'three';
import { createServer } from 'vite';

const GPL = 'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE';
const LEGS = ['FL', 'FR', 'BL', 'BR'].flatMap((l) => [`leg_${l}_upper`, `leg_${l}_lower`]);
const BEAST = ['root', 'spine', 'chest', 'neck', 'head', 'ear_L', 'ear_R', 'tail', ...LEGS];
const BIRD = ['root', 'spine', 'neck', 'head', 'wing_L', 'wing_R', 'tail'];
/** Triangle budgets [hd from, hd to, lite to], and the bones that each rig must have. */
const ANIMALS = {
  korban_lamb_sculpt: { tris: [7000, 15000, 7000], bones: BEAST },
  korban_bull_sculpt: { tris: [7000, 15000, 7000], bones: BEAST },
  korban_goat_sculpt: { tris: [7000, 15000, 7000], bones: BEAST },
  korban_ram_sculpt: { tris: [7000, 15000, 7000], bones: BEAST },
  korban_dove_sculpt: { tris: [3500, 5000, 3500], bones: BIRD },
  city_rooster_sculpt: { tris: [3500, 6500, 4500], bones: [...BIRD, 'leg_L', 'leg_R'] },
};
const NAMES = Object.keys(ANIMALS);
const BEASTS = NAMES.filter((n) => ANIMALS[n].bones === BEAST);
const TIERS = ['lite', 'hd'];
const MAX_BYTES = { hd: 1.6e6, lite: 450e3 };

const failures = [];
const check = async (name, fn) => {
  try {
    const note = await fn();
    console.log(`  PASS  ${name}${note ? ` — ${note}` : ''}`);
  } catch (err) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${String(err?.message ?? err).split('\n').slice(0, 8).join('\n        ')}`);
  }
};

const headerOf = (file) => {
  const data = fs.readFileSync(file);
  assert.equal(data.readUInt32LE(0), 0x46546c67, `${file}: not a glTF binary`);
  return JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
};

// ---------------------------------------------------------------------------
// Load the real files through the real loader. Node has no fetch for local paths and no image decoder.
// ---------------------------------------------------------------------------

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
const RealRequest = globalThis.Request;
class FakeImageBitmap { constructor() { this.width = 4; this.height = 4; } close() { this.closed = true; } }
globalThis.ProgressEvent ??= class extends Event { constructor(type, init = {}) { super(type); Object.assign(this, { lengthComputable: false, loaded: 0, total: 0 }, init); } };
globalThis.ImageBitmap = FakeImageBitmap;
globalThis.createImageBitmap = async () => new FakeImageBitmap();
globalThis.window ??= {};
globalThis.Request = class extends RealRequest { constructor(input, init) { super(typeof input === 'string' && input.startsWith('/') ? `https://mikdash.app${input}` : input, init); } };
globalThis.fetch = async (request) => {
  const { pathname } = new URL(typeof request === 'string' ? request : request.url, 'https://mikdash.app');
  const file = `public${pathname}`;
  if (!/^\/models\/(?:lite|hd)\/[\w-]+\.glb$/.test(pathname) || !fs.existsSync(file)) return new Response('', { status: 404 });
  return new Response(fs.readFileSync(file), { status: 200, headers: { 'Content-Type': 'model/gltf-binary' } });
};

const { createHeroAssetScope } = await vite.ssrLoadModule('/src/engine/assetLibrary.ts');
const { createAnimalGait } = await vite.ssrLoadModule('/src/builders/animalGait.ts');
const { createSculptedAnimalManager } = await vite.ssrLoadModule('/src/builders/sculptedAnimalLoader.ts');
const { clone: cloneSkinned } = await vite.ssrLoadModule('/node_modules/three/examples/jsm/utils/SkeletonUtils.js');
const scope = createHeroAssetScope();
const templates = {};
for (const tier of TIERS) for (const name of NAMES) templates[`${tier}/${name}`] = await scope.load(name, tier).catch((e) => { failures.push(name); console.log(`  FAIL  ${tier}/${name} does not load: ${e?.message}`); return null; });
const freshOf = (name, tier = 'lite') => cloneSkinned(templates[`${tier}/${name}`]);

const skinsOf = (root) => { const list = []; root.traverse((o) => { if (o.isSkinnedMesh) list.push(o); }); return list; };
const bonesOf = (root) => { const map = {}; root.traverse((o) => { if (o.isBone) map[o.name] = o; }); return map; };
const at = (object) => new THREE.Vector3().setFromMatrixPosition(object.matrixWorld);
/** Every vertex as it is drawn, with its strongest bone. */
const drawn = (root) => {
  root.updateMatrixWorld(true);
  const out = [];
  for (const mesh of skinsOf(root)) {
    mesh.skeleton.update();
    const [index, weight] = [mesh.geometry.attributes.skinIndex, mesh.geometry.attributes.skinWeight];
    for (let i = 0; i < index.count; i++) {
      let best = 0;
      for (let k = 1; k < 4; k++) if (weight.getComponent(i, k) > weight.getComponent(i, best)) best = k;
      out.push({ mesh, i, bone: mesh.skeleton.bones[index.getComponent(i, best)].name, p: mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld) });
    }
  }
  return out;
};
const lowestOf = (points) => points.reduce((y, { p }) => Math.min(y, p.y), Infinity);

// ---------------------------------------------------------------------------
console.log('1. Files');
// ---------------------------------------------------------------------------

await check('all six animals exist as a master and in both tiers, with a GPL-3.0 licence and no other source', () => {
  for (const name of NAMES) {
    const master = headerOf(`assets-src/models/${name}.glb`);
    assert.match(master.asset.copyright ?? '', /GPL-3\.0-or-later/, `${name}: licence of the master`);
    for (const tier of TIERS) {
      const { asset } = headerOf(`public/models/${tier}/${name}.glb`);
      assert.ok(asset.copyright?.includes(GPL), `${tier}/${name}: copyright is "${asset.copyright}"`);
      assert.doesNotMatch(asset.copyright, /AGPL|CC-BY-NC|All rights reserved/i);
    }
  }
});

await check('triangle and size budgets', () => {
  const notes = [];
  for (const name of NAMES) {
    const [from, to, small] = ANIMALS[name].tris;
    for (const tier of TIERS) {
      const file = `public/models/${tier}/${name}.glb`;
      const gltf = headerOf(file);
      const parts = gltf.meshes.flatMap((m) => m.primitives);
      assert.ok(parts.every((p) => p.indices !== undefined), `${file}: geometry without an index`);
      const tris = parts.reduce((n, p) => n + gltf.accessors[p.indices].count / 3, 0);
      const { size } = fs.statSync(file);
      if (tier === 'hd') assert.ok(tris >= from && tris <= to, `${file}: ${tris} triangles, not ${from}–${to}`);
      else assert.ok(tris > 500 && tris <= small, `${file}: ${tris} triangles, more than ${small}`);
      assert.ok(size <= MAX_BYTES[tier], `${file}: ${size} bytes, more than ${MAX_BYTES[tier]}`);
      if (tier === 'hd') notes.push(`${name.split('_')[1]} ${tris}`);
    }
  }
  return notes.join(', ');
});

await check('every rig has its bones, and every vertex has finite weights that add up to one', () => {
  for (const [key, root] of Object.entries(templates)) {
    const name = key.split('/')[1];
    const bones = bonesOf(root);
    for (const bone of ANIMALS[name].bones) assert.ok(bones[bone], `${key}: no bone ${bone}`);
    const meshes = skinsOf(root);
    assert.equal(meshes.length, 2, `${key}: expected a coat and a mesh for horn and hoof`);
    root.traverse((o) => assert.ok(!o.isMesh || o.isSkinnedMesh, `${key}: ${o.name} is not bound to the bones`));
    for (const mesh of meshes) {
      const { skinIndex, skinWeight, position, normal, uv } = mesh.geometry.attributes;
      assert.ok(position && normal && uv && mesh.geometry.index, `${key}: attributes`);
      const store = skinIndex.isInterleavedBufferAttribute ? skinIndex.data.array : skinIndex.array;
      assert.ok(store instanceof Uint8Array || store instanceof Uint16Array, `${key}: WebGPU needs whole numbers as bone indices`);
      for (let i = 0; i < position.count; i++) {
        let sum = 0;
        for (let k = 0; k < 4; k++) {
          const w = skinWeight.getComponent(i, k);
          assert.ok(Number.isFinite(w) && w >= 0, `${key}: weight ${w}`);
          if (w > 0) assert.ok(skinIndex.getComponent(i, k) < mesh.skeleton.bones.length, `${key}: a weight without a bone`);
          sum += w;
        }
        assert.ok(Math.abs(sum - 1) < 0.02, `${key}: weights of a vertex add up to ${sum}`);
      }
    }
  }
});

await check('one-sided matte materials with a baked normal, occlusion and roughness map, and wet eyes', async () => {
  for (const name of NAMES) {
    const gltf = headerOf(`public/models/hd/${name}.glb`);
    for (const m of gltf.materials) {
      assert.ok(!m.doubleSided, `${name}: ${m.name} is double-sided`);
      assert.ok(m.normalTexture && m.occlusionTexture && m.pbrMetallicRoughness?.baseColorTexture && m.pbrMetallicRoughness.metallicRoughnessTexture, `${name}: ${m.name} lacks a baked map`);
      assert.equal(m.pbrMetallicRoughness.metallicFactor ?? 1, 0, `${name}: ${m.name} is metal`);
    }
    assert.equal(gltf.textures.length, 3, `${name}: the two materials must share one set of maps`);
    const data = fs.readFileSync(`public/models/hd/${name}.glb`);
    const start = 28 + data.readUInt32LE(12);
    const image = gltf.images[gltf.textures[gltf.materials[0].occlusionTexture.index].extensions.EXT_texture_webp.source];
    const view = gltf.bufferViews[image.bufferView];
    const from = start + (view.byteOffset ?? 0);
    const { data: rgb } = await sharp(data.subarray(from, from + view.byteLength)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    // The eyes have a large share of the texture, so that they are sharp. All that is not wet must be matte.
    let [matte, wet, dry] = [0, 0, 0];
    for (let i = 1; i < rgb.length; i += 3) { if (rgb[i] < 8) continue; if (rgb[i] < 60) { wet++; continue; } dry++; if (rgb[i] >= 175 && rgb[i] <= 242) matte++; }
    assert.ok(matte / dry > 0.97, `${name}: only ${(100 * matte / dry).toFixed(1)}% of the skin has a roughness of 0.69–0.95`);
    assert.ok(wet > 40, `${name}: no wet eyes`);
  }
});

// ---------------------------------------------------------------------------
console.log('2. Shape at rest');
// ---------------------------------------------------------------------------

await check('feet stand on y = 0 and the face looks to +Z', () => {
  for (const [key, root] of Object.entries(templates)) {
    const points = drawn(root);
    const low = lowestOf(points);
    assert.ok(Math.abs(low) <= 0.02, `${key}: the lowest point is at y = ${low.toFixed(3)}`);
    const bones = bonesOf(root);
    const [head, spine, tail] = ['head', 'spine', 'tail'].map((n) => at(bones[n]));
    assert.ok(head.z > spine.z + 0.05 && spine.z > tail.z, `${key}: head, body and tail do not follow +Z`);
    const nose = points.filter(({ bone }) => bone === 'head').reduce((a, b) => (b.p.z > a.p.z ? b : a)).p;
    assert.ok(nose.z > head.z, `${key}: the face points back`);
    assert.ok(at(bones[bones.ear_L ? 'ear_L' : 'wing_L']).x > 0, `${key}: the left side must be +X`);
    if (bones.leg_FL_hoof) {
      for (const leg of ['FL', 'FR', 'BL', 'BR']) {
        const foot = lowestOf(points.filter(({ bone }) => bone === `leg_${leg}_hoof`));
        assert.ok(Math.abs(foot) <= 0.02, `${key}: hoof ${leg} is at y = ${foot.toFixed(3)}`);
      }
    }
  }
});

await check('the horns of the bull stay where the gold of Bikkurim 3:3 and the wreath need them', () => {
  for (const tier of TIERS) {
    const root = templates[`${tier}/korban_bull_sculpt`];
    const horny = drawn(root).filter(({ mesh }) => mesh.name === 'bull_horns_hooves');
    assert.ok(horny.length > 200, `${tier}: no mesh bull_horns_hooves`);
    const above = horny.filter(({ p }) => p.y > 1.175).map(({ p }) => p.y);
    const below = horny.filter(({ p }) => p.y <= 1.175).map(({ p }) => p.y);
    const hooves = below.filter((y) => y < 0.6);
    const eyes = below.filter((y) => y >= 0.6);
    assert.ok(Math.min(...above) >= 1.205 && Math.max(...above) <= 1.305, `${tier}: horns at ${Math.min(...above).toFixed(3)}–${Math.max(...above).toFixed(3)}`);
    assert.ok(Math.max(...eyes) <= 1.14, `${tier}: eyes reach ${Math.max(...eyes).toFixed(3)}`);
    assert.ok(Math.max(...hooves) <= 0.17, `${tier}: hooves reach ${Math.max(...hooves).toFixed(3)}`);
  }
});

await check('the two sheep carry the fat tail (alyah) of Vayikra 3:9, and the ram has great curled horns', () => {
  for (const name of ['korban_lamb_sculpt', 'korban_ram_sculpt']) {
    const tail = drawn(templates[`hd/${name}`]).filter(({ bone }) => bone === 'tail').map(({ p }) => p);
    const wide = Math.max(...tail.map((p) => p.x)) - Math.min(...tail.map((p) => p.x));
    const body = drawn(templates[`hd/${name}`]).filter(({ bone }) => bone === 'spine').map(({ p }) => p);
    assert.ok(wide > 0.55 * (Math.max(...body.map((p) => p.x)) - Math.min(...body.map((p) => p.x))), `${name}: the tail is ${wide.toFixed(3)} m wide`);
  }
  const head = drawn(templates['hd/korban_ram_sculpt']).filter(({ mesh, bone }) => bone === 'head' && /horn/.test(mesh.name)).map(({ p }) => p);
  const span = Math.max(...head.map((p) => p.x)) - Math.min(...head.map((p) => p.x));
  assert.ok(span > 0.24, `the horns of the ram are ${span.toFixed(3)} m apart at their widest`);
});

// ---------------------------------------------------------------------------
console.log('3. Gait');
// ---------------------------------------------------------------------------

const poseOf = (root) => Object.values(bonesOf(root)).flatMap((b) => [...b.quaternion.toArray(), ...b.position.toArray(), b.scale.x]);
const differ = (a, b) => a.reduce((m, x, i) => Math.max(m, Math.abs(x - b[i])), 0);
const soleOf = (root, bone) => {
  const points = drawn(root).filter((v) => v.bone === bone);
  const low = lowestOf(points);
  return points.filter(({ p }) => p.y < low + 0.006);
};
const placeOf = (points) => {
  const c = new THREE.Vector3();
  let low = Infinity;
  for (const { mesh, i } of points) { const p = mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld); c.add(p); low = Math.min(low, p.y); }
  return { centre: c.divideScalar(points.length), low };
};

await check('two idle lambs breathe and look about, each in its own time, and a still clock gives a still picture', () => {
  const [a, b] = [freshOf('korban_lamb_sculpt'), freshOf('korban_lamb_sculpt')];
  const [ga, gb] = [createAnimalGait(a, { phase: 0 }), createAnimalGait(b, { phase: 3.77 })];
  assert.notEqual(skinsOf(a)[0].skeleton, skinsOf(b)[0].skeleton, 'the clones share a skeleton');
  assert.notEqual(skinsOf(a)[0].skeleton.bones[0], skinsOf(b)[0].skeleton.bones[0], 'the clones share their bones');
  const rest = poseOf(freshOf('korban_lamb_sculpt'));
  let [moved, apart] = [0, 0];
  for (let t = 0; t < 12; t += 1 / 20) {
    ga.update(t, 1 / 20, 0); gb.update(t, 1 / 20, 0);
    moved = Math.max(moved, differ(poseOf(a), rest));
    apart = Math.max(apart, differ(poseOf(a), poseOf(b)));
    // Hooves of an idle animal do not leave the ground.
    a.updateMatrixWorld(true);
  }
  assert.ok(moved > 0.02 && moved < 0.5, `the largest idle change is ${moved}`);
  assert.ok(apart > 0.01, 'the two move together');
  const before = poseOf(a);
  ga.update(11.95, 0, 0); const first = poseOf(a); ga.update(11.95, 0, 0);
  assert.equal(differ(first, poseOf(a)), 0, 'the same moment gives another pose');
  assert.ok(differ(before, first) < 0.2);
  ga.reset();
  assert.ok(differ(poseOf(a), rest) < 1e-6, 'reset() does not give the sculpted pose back');
  ga.dispose(); gb.dispose();
});

/** Walks an animal along +Z and records its hooves in the world. */
const stroll = (name, speed, seconds = 5, options = {}) => {
  const root = freshOf(name);
  const world = new THREE.Group().add(root);
  const gait = createAnimalGait(root, { phase: 1.3, ...options });
  const legs = ['FL', 'BR', 'FR', 'BL'];
  const soles = Object.fromEntries(legs.map((l) => [l, soleOf(root, `leg_${l}_hoof`)]));
  const dt = 1 / 60;
  const track = [];
  for (let f = 0; f < seconds * 60; f++) {
    world.position.z = f * dt * speed;
    gait.update(f * dt, dt, speed);
    world.updateMatrixWorld(true);
    if (f > 60) track.push(Object.fromEntries(legs.map((l) => [l, placeOf(soles[l])])));
  }
  gait.dispose();
  return { track, legs, dt };
};
const downAt = 0.0045;

for (const [name, slow, fast] of [['korban_lamb_sculpt', 0.6, 1.9], ['korban_bull_sculpt', 0.9, 2.6], ['korban_goat_sculpt', 0.75, 2.2], ['korban_ram_sculpt', 0.8, 2.3]]) {
  await check(`${name.split('_')[1]}: a planted hoof neither sinks nor slides, at ${slow} m/s and at ${fast} m/s`, () => {
    const notes = [];
    for (const speed of [slow, fast]) {
      const { track, legs, dt } = stroll(name, speed);
      let [deepest, lift, slide, planted, frames] = [0, 0, 0, 0, 0];
      const airborne = track.filter((f) => legs.every((l) => f[l].low > 0.012)).length / track.length;
      for (const l of legs) {
        for (let f = 1; f < track.length; f++) {
          const [a, b] = [track[f - 1][l], track[f][l]];
          deepest = Math.min(deepest, b.low);
          lift = Math.max(lift, b.low);
          frames++;
          if (a.low < downAt && b.low < downAt && Math.abs(a.centre.y - b.centre.y) < 0.0012) { planted++; slide += Math.hypot(b.centre.x - a.centre.x, b.centre.z - a.centre.z) / dt; }
        }
      }
      slide /= planted;
      assert.ok(deepest > -0.012, `${speed} m/s: a hoof sinks to ${deepest.toFixed(4)} m`);
      assert.ok(lift > 0.02, `${speed} m/s: the hooves are lifted by ${lift.toFixed(3)} m only`);
      assert.ok(planted / frames > 0.25, `${speed} m/s: hooves are planted for ${(100 * planted / frames).toFixed(0)}% of the time`);
      assert.ok(slide < 0.12 * speed, `${speed} m/s: planted hooves slide at ${slide.toFixed(3)} m/s`);
      if (speed === slow) assert.equal(airborne, 0, 'a walking animal must always have a hoof on the ground');
      notes.push(`${speed} m/s: slide ${(slide * 100).toFixed(1)} cm/s, lift ${(lift * 100).toFixed(1)} cm, low ${(deepest * 1000).toFixed(1)} mm`);
    }
    return notes.join('; ');
  });
}

await check('the walk has four beats in the order FL, BR, FR, BL, and the trot sets down diagonal pairs', () => {
  const beats = (name, speed) => {
    const { track, legs } = stroll(name, speed, 6);
    const list = [];
    for (let f = 1; f < track.length; f++) for (const l of legs) if (track[f - 1][l].low >= downAt && track[f][l].low < downAt) list.push({ l, f });
    return list;
  };
  const walk = beats('korban_goat_sculpt', 0.55);
  assert.ok(walk.length >= 8, `only ${walk.length} steps`);
  const order = ['FL', 'BR', 'FR', 'BL'];
  for (let i = 1; i < walk.length; i++) assert.equal(walk[i].l, order[(order.indexOf(walk[i - 1].l) + 1) % 4], `after ${walk[i - 1].l} comes ${walk[i].l}`);
  const trot = beats('korban_goat_sculpt', 2.6);
  let pairs = 0;
  for (const { l, f } of trot) { const other = { FL: 'BR', BR: 'FL', FR: 'BL', BL: 'FR' }[l]; if (trot.some((b) => b.l === other && Math.abs(b.f - f) <= 2)) pairs++; }
  assert.ok(pairs / trot.length > 0.85, `${pairs} of ${trot.length} steps of the trot come in diagonal pairs`);
});

await check('a turned and calmed head stays turned and still: Semichah', () => {
  const root = freshOf('korban_bull_sculpt');
  root.updateMatrixWorld(true);
  const crown = () => drawn(root).filter(({ mesh, p }) => mesh.name === 'bull_horns_hooves' && p.y > 1.175).reduce((c, { p }, _, l) => c.addScaledVector(p, 1 / l.length), new THREE.Vector3());
  const straight = crown();
  const gait = createAnimalGait(root, { headTurn: -0.75, calm: 1 });
  const pivot = at(bonesOf(root).neck);
  const [dx, dz] = [straight.x - pivot.x, straight.z - pivot.z];
  const wanted = new THREE.Vector3(pivot.x + dx * Math.cos(-0.75) + dz * Math.sin(-0.75), straight.y, pivot.z - dx * Math.sin(-0.75) + dz * Math.cos(-0.75));
  let worst = 0;
  for (let t = 0; t < 20; t += 0.25) { gait.update(t, 0.25, 0); worst = Math.max(worst, crown().distanceTo(wanted)); }
  assert.ok(worst < 0.03, `the crown strays by ${worst.toFixed(3)} m from the hands`);
  gait.dispose();
  return `within ${(worst * 100).toFixed(1)} cm`;
});

await check('birds: pecking reaches the ground, wings beat in the air, the rooster walks on its two feet', () => {
  for (const name of ['korban_dove_sculpt', 'city_rooster_sculpt']) {
    const root = freshOf(name);
    const gait = createAnimalGait(root, { phase: 2 });
    assert.equal(gait.kind, 'bird');
    const bones = bonesOf(root);
    const face = drawn(root).filter(({ bone }) => bone === 'head').sort((a, b) => b.p.z - a.p.z);
    const beak = face.slice(0, 6);
    let [low, lowFace] = [Infinity, Infinity];
    for (let t = 0; t < 30; t += 1 / 15) {
      gait.update(t, 1 / 15, 0, 'peck');
      root.updateMatrixWorld(true);
      low = Math.min(low, placeOf(beak).low);
      lowFace = Math.min(lowFace, placeOf(face).low);
    }
    assert.ok(lowFace > -0.012, `${name}: comb or wattle go ${lowFace.toFixed(3)} m into the ground`);
    const tall = at(freshOf(name)).y + drawn(templates[`lite/${name}`]).reduce((m, { p }) => Math.max(m, p.y), 0);
    assert.ok(low < 0.07 * tall && low > -0.012, `${name}: the beak goes down to ${low.toFixed(3)} m`);
    gait.reset();
    const tips = () => { root.updateMatrixWorld(true); return ['wing_L', 'wing_R'].map((w) => drawn(root).filter(({ bone }) => bone === w).reduce((a, b) => (Math.abs(b.p.x) > Math.abs(a.p.x) ? b : a)).p.clone()); };
    const folded = tips();
    const highs = [];
    let widest = 0;
    for (let f = 0; f < 60; f++) { gait.update(f / 60, 1 / 60, 0, 'fly'); if (f > 40) { const [l, r] = tips(); highs.push(l.y); widest = Math.max(widest, l.x - r.x); assert.ok(l.x > 0 && r.x < 0 && Math.abs(l.y - r.y) < 0.06 * tall, `${name}: the wings do not mirror each other: ${l.toArray().map((x) => x.toFixed(3))} and ${r.toArray().map((x) => x.toFixed(3))}`); } }
    assert.ok(widest > 1.8 * (folded[0].x - folded[1].x), `${name}: the wings open to ${widest.toFixed(3)} m only`);
    assert.ok(Math.max(...highs) - Math.min(...highs) > 0.2 * tall, `${name}: the wings do not beat`);
    assert.ok(bones.wing_L);
    gait.dispose();
  }
  const root = freshOf('city_rooster_sculpt');
  const gait = createAnimalGait(root, { phase: 0.4 });
  const soles = ['leg_L', 'leg_R'].map((l) => drawn(root).filter(({ bone, p }) => bone === l && p.y < 0.03));
  let [low, high, swing] = [Infinity, 0, 0];
  for (let f = 0; f < 240; f++) {
    gait.update(f / 60, 1 / 60, 0.45);
    root.updateMatrixWorld(true);
    if (f < 40) continue;
    const feet = soles.map(placeOf);
    low = Math.min(low, Math.min(feet[0].low, feet[1].low));
    high = Math.max(high, Math.min(feet[0].low, feet[1].low));
    swing = Math.max(swing, Math.abs(feet[0].centre.z - feet[1].centre.z));
  }
  assert.ok(low > -0.012 && high < 0.014, `the lower foot of the rooster moves between ${low.toFixed(3)} and ${high.toFixed(3)} m`);
  assert.ok(swing > 0.06, `the feet of the rooster part by ${swing.toFixed(3)} m only`);
});

await check('a model without bones is left alone, and an update allocates no objects of its own', () => {
  assert.equal(createAnimalGait(new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()))), null);
  const root = freshOf('korban_ram_sculpt');
  const gait = createAnimalGait(root, {});
  const bones = bonesOf(root);
  const kept = Object.values(bones).map((b) => [b, b.quaternion, b.position, b.scale]);
  // Every constructor of Three.js that a gait could call goes through these.
  const made = { count: 0 };
  const real = { q: THREE.Quaternion.prototype.clone, v: THREE.Vector3.prototype.clone, m: THREE.Matrix4.prototype.clone };
  THREE.Quaternion.prototype.clone = function () { made.count++; return real.q.call(this); };
  THREE.Vector3.prototype.clone = function () { made.count++; return real.v.call(this); };
  THREE.Matrix4.prototype.clone = function () { made.count++; return real.m.call(this); };
  try { for (let f = 0; f < 200; f++) gait.update(f / 60, 1 / 60, f > 100 ? 1 : 0); } finally {
    THREE.Quaternion.prototype.clone = real.q; THREE.Vector3.prototype.clone = real.v; THREE.Matrix4.prototype.clone = real.m;
  }
  assert.equal(made.count, 0, `${made.count} clones in 200 frames`);
  for (const [b, q, p, s] of kept) assert.ok(b.quaternion === q && b.position === p && b.scale === s);
  const t0 = performance.now();
  for (let f = 0; f < 6000; f++) gait.update(f / 60, 1 / 60, 1);
  const each = (performance.now() - t0) / 6000;
  assert.ok(each < 0.25, `one update takes ${each.toFixed(3)} ms`);
  gait.dispose();
  return `${(each * 1000).toFixed(0)} µs per animal and frame`;
});

// ---------------------------------------------------------------------------
console.log('4. Loader');
// ---------------------------------------------------------------------------

const ready = async (test) => { for (let i = 0; i < 400; i++) { if (test()) return; await new Promise((r) => setTimeout(r, 5)); } throw new Error('the sculpt did not appear'); };
const sculptOf = (root) => root.children.find((o) => o.name.startsWith('sculpted-animal-'));
const named = (name, object) => { object.name = name; return object; };
const ribbonMesh = (name, y, z) => named(name, new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.02).translate(0, y, z), new THREE.MeshStandardMaterial({ color: 0xa01020 })));

await check('Bikkurim 3:3: gold on the horns alone, and the wreath rides on the head', async () => {
  const manager = createSculptedAnimalManager();
  const root = new THREE.Group();
  const old = named('body', new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
  const head = named('animalHead', new THREE.Group());
  const wreath = named('olive_wreath', new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 4, 8), new THREE.MeshStandardMaterial()));
  head.position.set(0, 1.2, 0.8);
  head.add(wreath);
  root.add(old, head);
  const seat = { name: 'olive_wreath', position: [-0.007, 1.298, 1.06], rotation: [Math.PI / 2 + 0.3, -0.5, 0], scale: 0.44 };
  for (const quality of ['high', 'ultra']) {
    const unregister = manager.register({ root, asset: 'korban_bull_sculpt', scale: 0.96, gildHorns: true, wreathAttachment: seat, keepVisible: (o) => o.name === 'olive_wreath' });
    manager.setQuality(quality);
    await ready(() => sculptOf(root));
    const sculpt = sculptOf(root);
    const gold = sculpt.getObjectByName('bull_gilded_horns');
    assert.ok(gold?.isSkinnedMesh, 'the gold must move with the bones');
    assert.equal(gold.material.name, 'bull_gilded_horn_mat');
    assert.equal(gold.material.side, THREE.FrontSide);
    const rest = gold.parent;
    assert.equal(rest.name, 'bull_horns_hooves');
    assert.equal(gold.skeleton, rest.skeleton);
    assert.ok(!(gold.geometry.attributes.skinIndex.array instanceof Float32Array), 'bone indices of the split horns must stay whole numbers');
    const points = drawn(root);
    const [golden, plain] = [points.filter((v) => v.mesh === gold), points.filter((v) => v.mesh === rest)];
    assert.ok(golden.length > 60 && golden.every(({ p }) => p.y > 1.15), 'gold on a hoof or an eye');
    assert.ok(plain.length > 60 && plain.every(({ p }) => p.y < 1.14), 'a part of a horn stays dark');
    assert.ok(!old.visible && wreath.parent === root && wreath.visible, 'the wreath must stay in view and leave the hidden head');
    const crown = () => drawn(root).filter((v) => v.mesh === gold).reduce((c, { p }, _, l) => c.addScaledVector(p, 1 / l.length), new THREE.Vector3());
    const gap = () => { root.updateMatrixWorld(true); return at(wreath).distanceTo(crown()); };
    const first = gap();
    assert.ok(first < 0.09, `the wreath sits ${first.toFixed(3)} m from the horns`);
    let [spread, travel] = [0, 0];
    const from = at(wreath);
    for (let f = 0; f < 240; f++) { manager.update(f / 12, 1 / 12); const g = gap(); spread = Math.max(spread, Math.abs(g - first)); travel = Math.max(travel, at(wreath).distanceTo(from)); }
    assert.ok(spread < 0.004, `the wreath slips by ${spread.toFixed(4)} m on the head`);
    assert.ok(travel > 0.004, 'the head does not move at all');
    unregister();
    assert.ok(old.visible && wreath.parent === head && !sculptOf(root), 'the procedural ox must come back whole');
    assert.ok(Math.abs(wreath.scale.x - 1) < 1e-6 && wreath.position.length() < 1e-6, 'the wreath must go back to its own place');
    manager.setQuality('low');
  }
  manager.dispose();
});

await check('Yoma 4:2: the crimson wool stays in view on the head or the neck, and goes back', async () => {
  const manager = createSculptedAnimalManager();
  const root = new THREE.Group();
  const onHead = ribbonMesh('seir_laazazel: crimson wool', 1.0, 0.5);
  const onNeck = ribbonMesh('neck_ribbon', 0.8, 0.42);
  const shadow = named('contact_shadow', new THREE.Mesh(new THREE.CircleGeometry(0.4, 8), new THREE.MeshBasicMaterial()));
  root.add(onHead, onNeck, shadow, named('hide', new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())));
  manager.setQuality('high');
  manager.register({ root, asset: 'korban_goat_sculpt' });
  await ready(() => sculptOf(root));
  const bones = bonesOf(sculptOf(root));
  const middle = (o) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
  const against = (o, b) => { root.updateMatrixWorld(true); return bones[b].worldToLocal(middle(o)); };
  manager.update(0, 0);
  const [h0, n0] = [against(onHead, 'head'), against(onNeck, 'neck')];
  let [slip, travel] = [0, 0];
  const from = middle(onHead);
  for (let f = 1; f < 200; f++) {
    manager.update(f / 10, 1 / 10);
    slip = Math.max(slip, against(onHead, 'head').distanceTo(h0), against(onNeck, 'neck').distanceTo(n0));
    travel = Math.max(travel, middle(onHead).distanceTo(from));
  }
  assert.ok(onHead.visible && onNeck.visible && shadow.visible);
  // A box in the axes of the world changes a little as it turns.
  assert.ok(slip < 0.008, `the wool slips by ${slip.toFixed(4)} m`);
  assert.ok(travel > 0.003, 'the wool does not follow the head');
  assert.ok(shadow.position.length() < 1e-9, 'the shadow must stay on the ground');
  manager.setQuality('low');
  assert.ok(!sculptOf(root) && onHead.position.length() < 1e-9 && root.children.every((o) => o.visible), 'everything goes back to its place');
  manager.dispose();
});

await check('the follower walks as fast as its root moves, stands when it stops, and ignores a jump', async () => {
  const manager = createSculptedAnimalManager();
  const root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
  manager.setQuality('high');
  manager.register({ root, asset: 'korban_lamb_sculpt', scale: 0.9 });
  assert.equal(manager.isRigged(root), false);
  await ready(() => manager.isRigged(root));
  const bones = bonesOf(sculptOf(root));
  const rest = bones.leg_FL_upper.quaternion.clone();
  let elapsed = 0;
  const run = (frames, move) => { let swing = 0; for (let f = 0; f < frames; f++) { move(f); root.updateMatrixWorld(true); elapsed += 1 / 60; manager.update(elapsed); swing = Math.max(swing, bones.leg_FL_upper.quaternion.angleTo(rest)); } return swing; };
  assert.ok(run(60, () => {}) < 0.03, 'a lamb that stands must not lift its legs');
  assert.ok(run(120, () => { root.position.z += 1.2 / 60; }) > 0.15, 'the legs of a walking lamb must swing');
  run(120, () => {});
  assert.ok(run(30, () => {}) < 0.03, 'the lamb must come to rest');
  assert.ok(run(30, (f) => { if (f === 5) root.position.x += 40; }) < 0.05, 'a lamb that is put elsewhere must not run');
  root.visible = false;
  const frozen = bones.neck.quaternion.clone();
  run(30, () => {});
  assert.ok(bones.neck.quaternion.equals(frozen), 'a hidden animal costs no work');
  manager.dispose();
});

await check('dispose() frees every cloned skeleton, material and split geometry, once', async () => {
  const count = { skeleton: 0, material: 0, geometry: 0 };
  const manager = createSculptedAnimalManager();
  const roots = NAMES.map((asset) => { const root = new THREE.Group(); root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())); manager.register({ root, asset, gildHorns: asset === 'korban_bull_sculpt' }); return root; });
  manager.setQuality('high');
  await ready(() => roots.every(sculptOf));
  manager.update(0.5, 1 / 60);
  const [skeletons, materials] = [new Set(), new Set()];
  const split = [];
  for (const root of roots) for (const mesh of skinsOf(root)) {
    mesh.skeleton.computeBoneTexture();
    skeletons.add(mesh.skeleton);
    materials.add(mesh.material);
    if (mesh.name === 'bull_gilded_horns') split.push(mesh.geometry, mesh.parent.geometry);
    assert.equal(mesh.material.side, THREE.FrontSide);
    assert.equal(mesh.material.defines?.TB_NO_POINT_LIGHTS, '', `${mesh.name} must not be lit by every point light`);
    assert.ok(mesh.castShadow && mesh.receiveShadow && mesh.boundingSphere?.radius > 0.05);
  }
  for (const m of materials) m.addEventListener('dispose', () => count.material++);
  for (const g of split) g.addEventListener('dispose', () => count.geometry++);
  manager.dispose();
  for (const s of skeletons) if (s.boneTexture === null) count.skeleton++;
  assert.deepEqual(count, { skeleton: skeletons.size, material: materials.size, geometry: 2 });
  assert.ok(roots.every((r) => !sculptOf(r) && r.children[0].visible));
  return `${skeletons.size} skeletons, ${materials.size} materials`;
});

// ---------------------------------------------------------------------------
console.log('5. The scenes');
// ---------------------------------------------------------------------------

/** The scenes paint small textures and take many materials. Nobody looks at them here. */
const plain = () => new THREE.DataTexture(new Uint8Array(4 * 4 * 4).fill(180), 4, 4);
const context = new Proxy({}, {
  get: (own, name) => own[name] ?? ({
    getImageData: (_x, _y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(180) }),
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    measureText: () => ({ width: 10 }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
  }[name] ?? (() => undefined)),
  set: (own, name, value) => { own[name] = value; return true; },
});
globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => context }) };
const plainLibrary = () => {
  const made = new Map();
  return new Proxy({}, { get: (_, name) => {
    if (typeof name !== 'string') return undefined;
    if (!made.has(name)) made.set(name, new THREE.MeshStandardMaterial({ name, map: plain() }));
    return made.get(name);
  } });
};
const sculptsIn = (root) => { const list = []; root.traverse((o) => { if (o.name.startsWith('sculpted-animal-')) list.push(o); }); return list; };
await check('the Korbanos: the sculpts turn their heads under the hands of the owner, and the Asham is a ram', async () => {
  const { buildAvodahSequences } = await vite.ssrLoadModule('/src/builders/avodahSequences.ts');
  const { HEAD_WEST } = await vite.ssrLoadModule('/src/builders/korbanosStage.ts');
  const { DEFAULT_SEQUENCE_STATE, INDIVIDUAL_KORBAN_SEQUENCE_IDS, getSequenceForEra } = await vite.ssrLoadModule('/src/data/sequences.ts');
  const kohanim = new THREE.Group();
  const gadol = named('gadol', new THREE.Group());
  gadol.add(named('body', new THREE.Group()));
  kohanim.add(gadol);
  const skin = new Proxy({ normalFromAlbedo: plain }, { get: (own, name) => own[name] ?? (typeof name === 'string' ? plain() : undefined) });
  const scenes = buildAvodahSequences(plainLibrary(), skin, { kohanim });
  const root = new THREE.Group().add(scenes.group, scenes.eraGroup);
  scenes.setQuality('high');
  const open = (id, era) => {
    for (const sequenceId of [...INDIVIDUAL_KORBAN_SEQUENCE_IDS, 'yom_kippur']) {
      const { stages } = getSequenceForEra(sequenceId, era);
      const stageIndex = stages.findIndex((s) => s.id === id);
      if (stageIndex >= 0) return scenes.apply({ ...DEFAULT_SEQUENCE_STATE, ...stages[stageIndex].sceneState, active: true, sequenceId, stageIndex, realism: 'classroom' }, era);
    }
    throw new Error(`no stage ${id}`);
  };
  const notes = [];
  for (const [id, asset, frameName, kind, scale] of [
    ['olah_1_semichah', 'korban_bull_sculpt', 'korban_olah', 'bull', [1, 1, 1]],
    ['asham_1_shechitah', 'korban_ram_sculpt', 'korban_asham_ayil', 'lamb', [1.6, 1.43, 1.5]],
  ]) {
    open(id, 'bayis_shlishi');
    const frame = root.getObjectByName(frameName);
    assert.ok(frame, `${id}: no ${frameName}`);
    await ready(() => sculptsIn(frame).length === 1);
    const [sculpt] = sculptsIn(frame);
    assert.equal(sculpt.name, `sculpted-animal-${asset}`, id);
    root.updateMatrixWorld(true);
    // Where the stage puts the hands: the poll of the turned head of the procedural beast.
    const poll = new THREE.Vector3(...HEAD_WEST[kind].poll).multiply(new THREE.Vector3(...scale)).add(at(frame));
    // His palms lie 5 cm above that point. The head must be right below them, at all times.
    let [lowest, highest] = [Infinity, -Infinity];
    for (let t = 0; t < 12; t += 0.5) {
      scenes.update(t);
      const top = drawn(sculpt).filter(({ mesh, bone, p }) => bone === 'head' && !/horn/.test(mesh.name) && Math.hypot(p.x - poll.x, p.z - poll.z) < 0.07).reduce((y, { p }) => Math.max(y, p.y), -Infinity) - poll.y;
      [lowest, highest] = [Math.min(lowest, top), Math.max(highest, top)];
    }
    assert.ok(lowest > -0.05 && highest < 0.075, `${id}: below the hands, the head lies ${lowest.toFixed(3)} to ${highest.toFixed(3)} m above the poll`);
    const low = lowestOf(drawn(sculpt)) - at(frame).y;
    assert.ok(Math.abs(low) < 0.02, `${id}: the hooves are ${low.toFixed(3)} m above the floor`);
    const nose = drawn(sculpt).filter(({ bone }) => bone === 'head').reduce((a, b) => (b.p.x < a.p.x ? b : a)).p;
    assert.ok(nose.x < at(frame).x - 0.25, `${id}: the face does not look to the west`);
    const curls = frame.parent.children.filter((o) => o.isMesh && o.material.name === 'etzem');
    if (kind === 'lamb') assert.ok(curls.length === 1 && !curls[0].visible, 'the ram of the sculpt must not wear a second pair of horns');
    notes.push(`${asset.split('_')[1]} ${(lowest * 100).toFixed(1)} to ${(highest * 100).toFixed(1)} cm`);
    scenes.setQuality('low');
    assert.ok(sculptsIn(frame).length === 0 && curls.every((o) => o.visible), `${id}: the simple beast comes back`);
    scenes.setQuality('high');
  }
  // Yom Kippur: the bull and both goats, with the crimson wool on each goat (Yoma 4:2).
  open('goat_lottery', 'bayis_sheni');
  await ready(() => ['seir_lashem', 'seir_laazazel'].every((n) => { let ok = false; scenes.eraGroup.traverse((o) => { if (o.name === n && sculptOf(o)) ok = true; }); return ok; }));
  scenes.update(20);
  scenes.eraGroup.traverse((goat) => {
    if (!/^seir_la?/.test(goat.name) || !sculptOf(goat)) return;
    const wool = goat.children.filter((o) => /wool|ribbon|lashon/i.test(o.name));
    assert.ok(wool.some((o) => o.visible), `${goat.name}: the crimson wool is missing`);
    goat.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(wool[0]);
    const inside = drawn(sculptOf(goat)).filter(({ p }) => box.containsPoint(p)).length;
    assert.ok(inside > 8, `${goat.name}: the wool does not lie on the animal`);
  });
  scenes.dispose();
  assert.equal(sculptsIn(root).length, 0, 'dispose() leaves sculpts behind');
  return `top of the head from the poll, palms at 5 cm: ${notes.join(', ')}`;
});

await check('Bava Kamma 82b: outside the walls, sculpted birds take the place of the simple ones when a viewer on high comes near', async () => {
  const { buildTenGezeirosCityFeatures } = await vite.ssrLoadModule('/src/builders/tenGezeiros.ts');
  const { CityExpansion } = await vite.ssrLoadModule('/src/builders/cityErasKit.ts');
  const { TEN_GEZEIROS_SITES } = await vite.ssrLoadModule('/src/data/tenGezeiros.ts');
  const farm = TEN_GEZEIROS_SITES.outerPoultryFarmstead;
  const city = new CityExpansion('test');
  const materials = new Proxy({}, { get: () => new THREE.MeshStandardMaterial() });
  buildTenGezeirosCityFeatures('bayis_sheni', city, { top: () => 5, low: () => 5 }, materials);
  // The engine keeps the matrices of the city as they are.
  city.group.updateMatrixWorld(true);
  city.group.traverse((o) => { o.matrixAutoUpdate = false; });
  const props = city.group.getObjectByName('ten-gezeiros-outer-poultry-props');
  const yard = city.group.getObjectByName('ten-gezeiros-outer-poultry-sculpts');
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 6000);
  const probe = new THREE.PerspectiveCamera(90, 1, 0.1, 60);
  probe.position.set(0, 10, 0);
  probe.updateMatrixWorld(true);
  const look = (away) => { camera.position.set(farm.x + away, 8, farm.z); camera.updateMatrixWorld(true); props.onBeforeRender(null, null, camera); };
  const count = props.geometry.index.count;
  const drawn_ = () => Math.min(count, props.geometry.drawRange.count);
  const settle = async (test) => ready(() => { look(near); return test(); });
  let near = 20;
  city.setRank(2);
  look(near);
  await new Promise((r) => setTimeout(r, 80));
  look(near);
  assert.ok(sculptsIn(yard).length === 0 && drawn_() === count, 'nothing may load on medium');
  city.setRank(3);
  near = 200;
  look(near);
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(sculptsIn(yard).length, 0, 'nothing may load far away');
  near = 20;
  await settle(() => sculptsIn(yard).length === 4);
  look(near);
  assert.ok(drawn_() < count, 'the simple birds must make way');
  props.onBeforeRender(null, null, probe);
  assert.ok(sculptsIn(yard).length === 4 && drawn_() < count, 'the camera of a room probe far away must not send the birds off');
  sculptsIn(yard).forEach((o) => o.traverse((part) => assert.ok(!part.isMesh || !part.castShadow, 'nothing in the city casts a shadow')));
  const { index, attributes } = props.geometry;
  const local = new THREE.Vector3();
  for (let i = drawn_(); i < count; i++) {
    local.fromBufferAttribute(attributes.position, index.getX(i)).sub(yard.position).applyAxisAngle(new THREE.Vector3(0, 1, 0), -farm.yaw);
    assert.ok(local.y < 0.5, 'more than the simple birds disappeared');
  }
  const low = lowestOf(sculptsIn(yard).flatMap((o) => drawn(o)));
  assert.ok(Math.abs(low - yard.position.y) < 0.02, `the birds stand ${(low - yard.position.y).toFixed(3)} m above the yard`);
  near = 200;
  look(near);
  look(near);
  assert.ok(sculptsIn(yard).length === 0 && drawn_() === count, 'the simple birds come back when the viewer leaves');
  near = 20;
  await settle(() => sculptsIn(yard).length === 4);
  city.dispose();
  assert.equal(sculptsIn(yard).length, 0, 'the city must free its birds');

  // A capture that must come out the same each time asks for ?deterministic=1. Then the birds stand still.
  const movedIn = async (search) => {
    const before = Object.getOwnPropertyDescriptor(globalThis, 'location');
    Object.defineProperty(globalThis, 'location', { value: { search }, configurable: true });
    const town = new CityExpansion('test');
    try {
      buildTenGezeirosCityFeatures('bayis_sheni', town, { top: () => 5, low: () => 5 }, materials);
    } finally {
      if (before) Object.defineProperty(globalThis, 'location', before);
      else delete globalThis.location;
    }
    town.group.updateMatrixWorld(true);
    town.setRank(3);
    const box = town.group.getObjectByName('ten-gezeiros-outer-poultry-props');
    const pen = town.group.getObjectByName('ten-gezeiros-outer-poultry-sculpts');
    camera.position.set(farm.x + 20, 8, farm.z);
    camera.updateMatrixWorld(true);
    await ready(() => { box.onBeforeRender(null, null, camera); return sculptsIn(pen).length === 4; });
    const points = () => { box.onBeforeRender(null, null, camera); return sculptsIn(pen).flatMap((o) => drawn(o)).map(({ p }) => p.clone()); };
    const first = points();
    await new Promise((r) => setTimeout(r, 400));
    const later = points();
    town.dispose();
    return Math.max(...first.map((p, i) => p.distanceTo(later[i])));
  };
  const live = await movedIn('');
  const capture = await movedIn('?deterministic=1');
  assert.ok(live > 0.0005, `the birds of a live view must move, not ${live} m`);
  assert.equal(capture, 0, 'the birds of a deterministic capture must stand still');
});

// ---------------------------------------------------------------------------
console.log('6. Engine');
// ---------------------------------------------------------------------------

await check('the WebGPU bridge takes every animal without a fallback', async () => {
  const { createTslSceneBridge } = await vite.ssrLoadModule('/src/materials/tslShaders.ts');
  const v3 = () => ({ value: new THREE.Vector3() });
  const color = () => ({ value: new THREE.Color() });
  const bridge = createTslSceneBridge({ skyUniforms: {
    uTime: { value: 0 }, uSunDirection: v3(), uGlowDirection: v3(), uSunRadiance: color(), uZenith: color(), uMiddle: color(), uHorizonSun: color(), uHorizonAnti: color(),
    uGlow: color(), uCloudLit: color(), uCloudShade: color(), uDisc: v3(), uClouds: { value: 0 }, uStars: { value: 0 }, uMist: { value: new THREE.Vector4() },
  } });
  const manager = createSculptedAnimalManager();
  const roots = NAMES.map((asset) => { const root = new THREE.Group(); manager.register({ root, asset, gildHorns: true }); return root; });
  manager.setQuality('high');
  await ready(() => roots.every(sculptOf));
  for (const root of roots) {
    bridge.upgradeObject(root);
    for (const mesh of skinsOf(root)) assert.ok(!mesh.material.userData?.tslFallback, `${mesh.name} falls back`);
  }
  manager.dispose();
  bridge.dispose();
});

await check('nothing of this loads at startup, and the scenes drive the animals', () => {
  const read = (f) => fs.readFileSync(`src/builders/${f}.ts`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  for (const f of ['avodahSequences', 'playthroughWorld']) assert.match(read(f), /animalMgr\.update\(/, `${f}.ts does not move its animals`);
  assert.doesNotMatch(read('tenGezeiros'), /^import (?!type)[^;]*(?:sculptedAnimalLoader|animalGait)/m, 'tenGezeiros.ts must load the animals lazily');
  const main = fs.readFileSync('src/main.ts', 'utf8');
  assert.doesNotMatch(main, /sculptedAnimalLoader|animalGait/);
});

scope.releaseAll();
await vite.close();
console.log(failures.length ? `\n${failures.length} failed` : '\nAll checks of the rigged animals passed');
process.exit(failures.length ? 1 : 0);
