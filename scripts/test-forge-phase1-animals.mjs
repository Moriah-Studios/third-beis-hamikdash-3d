/**
 * Regression suite of the Mikdash Organic Forge, phase 1: the six rigged animals and the way they move.
 *
 *   1. Files: licence, triangle and size budgets, indexed geometry, bones, weights, one-sided matte materials.
 *   2. Shape at rest, measured on the skinned vertices: feet on y = 0, the face to +Z, and the horns of the bull clear above its eyes and hooves.
 *   3. Gait: idle animals differ from each other, a planted hoof neither slides nor sinks, the four beats come in their order, birds peck,
 *      walk and fly, and a paused clock gives a still picture.
 *   4. Loader: gold horns, the olive wreath and the crimson wool follow the head, a turned head for the Semichah, bounds that hold every
 *      pose, a change of quality while a file still loads, clean disposal.
 *   5. The scenes of the Korbanos and of Yom Kippur with the sculpts in them, the bird in the hand of the Kohen, the shadow map after a
 *      change, and the birds outside the walls of Yerushalayim within the budget of the city.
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
  city_rooster_sculpt: { tris: [3500, 6500, 1650], bones: [...BIRD, 'leg_L', 'leg_R'] },
};
const NAMES = Object.keys(ANIMALS);
const BEASTS = NAMES.filter((n) => ANIMALS[n].bones === BEAST);
const TIERS = ['lite', 'hd'];
const MAX_BYTES = { hd: 1.6e6, lite: 450e3 };

/** `node scripts/test-forge-phase1-animals.mjs "Yoma|bounds"` runs only the checks whose name matches. */
const ONLY = process.argv[2] ? new RegExp(process.argv[2], 'i') : null;
const failures = [];
const check = async (name, fn) => {
  if (ONLY && !ONLY.test(name)) return;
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
/** A test can hold back the files here, and count them. */
const network = { gate: null, asked: [] };
globalThis.fetch = async (request) => {
  const { pathname } = new URL(typeof request === 'string' ? request : request.url, 'https://mikdash.app');
  const file = `public${pathname}`;
  if (!/^\/models\/(?:lite|hd)\/[\w-]+\.glb$/.test(pathname) || !fs.existsSync(file)) return new Response('', { status: 404 });
  network.asked.push(pathname);
  if (network.gate && await network.gate(pathname) === 'fail') return new Response('', { status: 503 });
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

/** The triangles of a mesh as they are drawn, in the world. */
const trianglesOf = (mesh) => {
  mesh.updateWorldMatrix(true, false);
  if (mesh.isSkinnedMesh) mesh.skeleton.update();
  const { index, attributes: { position } } = mesh.geometry;
  const points = Array.from({ length: position.count }, (_, i) => mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
  const list = [];
  for (let i = 0; i < (index ?? position).count; i += 3) {
    const corners = [0, 1, 2].map((k) => points[index ? index.getX(i + k) : i + k]);
    list.push({ corners, box: new THREE.Box3().setFromPoints(corners) });
  }
  return list;
};
/** How many pairs of triangles cut through each other: an edge of one goes through the face of the other. */
const crossings = (() => {
  const [ray, hit, way] = [new THREE.Ray(), new THREE.Vector3(), new THREE.Vector3()];
  const pierces = (a, b, [p, q, r]) => {
    const length = way.subVectors(b, a).length();
    if (length < 1e-9) return false;
    ray.set(a, way.divideScalar(length));
    return ray.intersectTriangle(p, q, r, false, hit) !== null && hit.distanceTo(a) <= length;
  };
  const cut = (s, t) => [0, 1, 2].some((k) => pierces(s[k], s[(k + 1) % 3], t) || pierces(t[k], t[(k + 1) % 3], s));
  return (some, others) => {
    const all = some.reduce((box, t) => box.union(t.box), new THREE.Box3());
    const near = others.filter((t) => t.box.intersectsBox(all));
    let n = 0;
    for (const s of some) for (const t of near) if (s.box.intersectsBox(t.box) && cut(s.corners, t.corners)) n++;
    return n;
  };
})();
/** The least distance between two sets of triangles that do not cross: from corner to face, both ways, and from edge to edge. */
const gapBetween = (some, others) => {
  const [face, one, two, p, q] = [new THREE.Triangle(), new THREE.Line3(), new THREE.Line3(), new THREE.Vector3(), new THREE.Vector3()];
  const apart = (a, b) => Math.hypot(Math.max(0, a.min.x - b.max.x, b.min.x - a.max.x), Math.max(0, a.min.y - b.max.y, b.min.y - a.max.y), Math.max(0, a.min.z - b.max.z, b.min.z - a.max.z));
  const all = some.reduce((box, t) => box.union(t.box), new THREE.Box3());
  // The nearest first, so that most pairs can be passed over.
  const near = others.map((t) => ({ ...t, far: apart(t.box, all) })).sort((a, b) => a.far - b.far);
  let least = Infinity;
  for (const b of near) for (const a of some) {
    if (b.far >= least) return least;
    if (apart(a.box, b.box) >= least) continue;
    for (const [from, to] of [[a, b], [b, a]]) {
      face.set(...to.corners);
      for (const corner of from.corners) least = Math.min(least, face.closestPointToPoint(corner, p).distanceTo(corner));
    }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      one.set(a.corners[i], a.corners[(i + 1) % 3]);
      two.set(b.corners[j], b.corners[(j + 1) % 3]);
      least = Math.min(least, Math.sqrt(one.distanceSqToLine3(two, p, q)));
    }
  }
  return least;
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
  return `${(each * 1000).toFixed(0)} µs per animal and frame`;
});

// ---------------------------------------------------------------------------
console.log('4. Loader');
// ---------------------------------------------------------------------------

const ready = async (test) => { for (let i = 0; i < 400; i++) { if (test()) return; await new Promise((r) => setTimeout(r, 5)); } throw new Error('the sculpt did not appear'); };
const sculptOf = (root) => root.children.find((o) => o.name.startsWith('sculpted-animal-'));
const sculptsIn = (root) => { const list = []; root.traverse((o) => { if (o.name.startsWith('sculpted-animal-')) list.push(o); }); return list; };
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

await check('Yoma 4:2, 6:6: the skein lies on the sculpt itself, and in no pose does it cut through the skull, an eye, a horn or an ear', async () => {
  // The helper must be able to fail: two triangles that cut, and two that lie side by side.
  const flat = (z, turn) => trianglesOf(new THREE.Mesh(new THREE.PlaneGeometry().rotateX(turn).translate(0, 0, z)));
  assert.ok(crossings(flat(0, 0), flat(0, 1)) > 0 && crossings(flat(0, 0), flat(0.01, 0)) === 0);
  const notes = [];
  let total = 0;
  for (const [quality, tier] of [['high', 'lite'], ['ultra', 'hd']]) for (const place of ['horns', 'neck']) {
    const manager = createSculptedAnimalManager();
    const root = new THREE.Group();
    const simple = ribbonMesh('seir: crimson wool', 1.0, 0.5);
    const material = new THREE.MeshStandardMaterial({ color: 0xa01020 });
    root.add(simple);
    manager.register({ root, asset: 'korban_goat_sculpt', crimson: { at: place, material } });
    manager.setQuality(quality);
    await ready(() => sculptOf(root));
    const sculpt = sculptOf(root);
    const wool = sculpt.getObjectByName('sculpted goat: crimson wool');
    assert.ok(wool && !simple.visible, 'the skein takes the place of the simple wool');
    assert.equal(wool.parent.name, place === 'horns' ? 'head' : 'neck');
    assert.equal(wool.material, material, 'the colour belongs to the scene');
    let [poses, flicks, turned] = [0, 0, 0];
    const ears = ['ear_L', 'ear_R'].map((n) => { const { quaternion } = bonesOf(sculpt)[n]; return { quaternion, rest: quaternion.clone() }; });
    const face = bonesOf(sculpt).head;
    const start = face.getWorldQuaternion(new THREE.Quaternion());
    // He stands and looks about, walks, and stands again, with every flick of his ears.
    for (let f = 0; f < 420; f++) {
      root.position.z += f > 160 && f < 300 ? 1.2 / 20 : 0;
      root.updateMatrixWorld(true);
      manager.update(f / 20, 1 / 20);
      // Every flick of an ear, which hangs beside the neck, and each second of the rest.
      const flick = ears.some(({ quaternion, rest }) => quaternion.angleTo(rest) > 0.4);
      if (f % 21 && !flick) continue;
      if (flick) flicks++;
      root.updateMatrixWorld(true);
      const skein = trianglesOf(wool);
      for (const mesh of skinsOf(sculpt)) assert.equal(crossings(skein, trianglesOf(mesh)), 0, `${tier}, ${place}, frame ${f}: the wool cuts through ${mesh.name}`);
      turned = Math.max(turned, start.angleTo(face.getWorldQuaternion(new THREE.Quaternion())));
      poses++;
    }
    assert.ok(turned > 0.03, 'the head must move in this test');
    if (place === 'horns') {
      // Tied to both horns: seen from above, the skein goes round each of them. The ends hang down the face, between the eyes.
      root.position.set(0, 0, 0);
      manager.update(100, 0);
      root.updateMatrixWorld(true);
      // Measured with the head as it is at rest.
      const rest = freshOf('korban_goat_sculpt', tier);
      rest.updateMatrixWorld(true);
      const [toRest, eyes] = [bonesOf(rest).head.matrixWorld.clone().multiply(face.matrixWorld.clone().invert()), []];
      const local = (p) => p.clone().applyMatrix4(toRest);
      for (const { mesh, p } of drawn(sculpt)) if (mesh.name === 'goat_horns_hooves') { const q = local(p); if (Math.abs(q.x) > 0.04 && q.y < 0.93 && q.z > 0.57 && q.z < 0.61) eyes.push(q); }
      const ends = trianglesOf(wool).flatMap(({ corners }) => corners.map(local));
      const inner = Math.min(...eyes.map((p) => Math.abs(p.x)));
      const [top, low] = [Math.max(...eyes.map((p) => p.y)), Math.min(...eyes.map((p) => p.y))];
      const beside = ends.filter((p) => p.y < top + 0.01);
      assert.ok(eyes.length > 20 && beside.length > 20, `${eyes.length} points of the eyes, ${beside.length} of the ends`);
      const wide = Math.max(...beside.map((p) => Math.abs(p.x)));
      assert.ok(wide < inner - 0.012, `the ends reach ${(wide * 1000).toFixed(0)} mm from the middle, and the eyes begin at ${(inner * 1000).toFixed(0)} mm`);
      assert.ok(Math.min(...ends.map((p) => p.y)) < low + 0.03, 'the ends must hang down as far as the eyes');
      const span = Math.max(...ends.map((p) => p.x)) - Math.min(...ends.map((p) => p.x));
      assert.ok(span > 0.1, 'the skein must go round both horns');
      notes.push(`${tier}: ends within ${(wide * 1000).toFixed(0)} mm, eyes from ${(inner * 1000).toFixed(0)} mm`);
    }
    let freed = 0;
    wool.geometry.addEventListener('dispose', () => freed++);
    material.addEventListener('dispose', () => assert.fail('the loader freed the colour of the scene'));
    manager.dispose();
    assert.equal(freed, 1);
    assert.ok(simple.visible && simple.parent === root, 'the simple wool comes back');
    assert.ok(poses >= 20 && flicks >= 4, `${poses} poses with ${flicks} of a flicking ear`);
    total += poses;
  }
  return `0 crossings in ${total} poses; ${notes.join('; ')}`;
});

await check('the bounds hold every vertex in every pose, and a ray finds a spread wing and a pecking beak', async () => {
  const manager = createSculptedAnimalManager();
  const vertex = new THREE.Vector3();
  const notes = [];
  for (const [quality, tier] of [['high', 'lite'], ['ultra', 'hd']]) {
    const roots = Object.fromEntries(NAMES.map((asset) => { const root = new THREE.Group(); return [asset, { root, unregister: manager.register({ root, asset }) }]; }));
    manager.setQuality(quality);
    await ready(() => NAMES.every((n) => sculptOf(roots[n].root)));
    for (const name of NAMES) {
      const { root, unregister } = roots[name];
      const sculpt = sculptOf(root);
      const bird = !BEASTS.includes(name);
      const meshes = skinsOf(sculpt);
      let [poses, tightest] = [0, Infinity];
      const look = (where) => {
        root.updateMatrixWorld(true);
        poses++;
        for (const mesh of meshes) {
          mesh.skeleton.update();
          const { boundingBox: box, boundingSphere: sphere, geometry } = mesh;
          const inner = box.clone();
          for (let i = 0; i < geometry.attributes.position.count; i++) {
            mesh.getVertexPosition(i, vertex);
            const spare = Math.min(...['x', 'y', 'z'].map((k) => Math.min(vertex[k] - box.min[k], box.max[k] - vertex[k])));
            if (spare < tightest) tightest = spare;
            assert.ok(spare >= 0 && sphere.containsPoint(vertex), `${tier}/${name}: ${mesh.name} leaves its bounds by ${(-spare * 1000).toFixed(1)} mm: ${where}`);
          }
          assert.ok(geometry.boundingBox.equals(inner) && geometry.boundingSphere.radius >= sphere.radius - 1e-6, 'the engine reads the bounds of the geometry');
        }
      };
      // Times, speeds and turns that the loader did not look at.
      const many = tier === 'lite' ? 9 : 4;
      const acts = bird ? [['idle', 0], ['peck', 0], ['fly', 0], ['auto', 0.37], ['held', 0]] : [['idle', 0], ['graze', 0], ['auto', 0.45], ['auto', 1.05], ['auto', 3.3]];
      for (const headTurn of bird ? [0, 0.4] : [-1.21, 0.33, 1.2]) {
        const gait = createAnimalGait(sculpt, { phase: 2.71 + headTurn, headTurn });
        for (const [mode, speed] of acts) {
          for (let i = 0; i < 12; i++) gait.update(1.3, 0.09, speed, mode);
          for (let i = 0; i < many; i++) { gait.update(7.77 + i * (mode === 'fly' ? 0.0231 : 1.313), 0.043, speed, mode); look(`${mode} at ${speed} m/s, turn ${headTurn}`); }
          gait.reset();
        }
      }
      // The bounds are not simply huge.
      const rest = new THREE.Box3().setFromPoints(drawn(sculpt).map(({ p }) => p)).getSize(new THREE.Vector3()).length();
      const reach = new THREE.Box3().setFromObject(sculpt).getSize(new THREE.Vector3()).length();
      assert.ok(reach < 2.4 * rest, `${name}: the bounds are ${(reach / rest).toFixed(1)} times as long as the animal`);
      if (bird) {
        const gait = createAnimalGait(sculpt, { phase: 0.6 });
        const caster = new THREE.Raycaster();
        const strike = (part, pick, from) => {
          root.updateMatrixWorld(true);
          const outermost = drawn(sculpt).filter(({ bone }) => bone === part).reduce((a, b) => (pick(b.p) > pick(a.p) ? b : a));
          // The middle of the outermost triangle there: a ray through a corner may pass by.
          const triangle = trianglesOf(outermost.mesh).filter(({ corners }) => corners.some((c) => c.distanceTo(outermost.p) < 1e-6)).map(({ corners: [a, b, c] }) => a.clone().add(b).add(c).divideScalar(3)).reduce((a, b) => (pick(b) > pick(a) ? b : a));
          return from.some((way) => {
            caster.set(triangle.clone().addScaledVector(way, 2), way.clone().negate());
            return caster.intersectObject(sculpt, true).some((h) => h.point.distanceTo(triangle) < 0.004);
          });
        };
        const ways = [[0, 1, 0], [0, -1, 0], [0, 0.6, 0.8], [0, 0.6, -0.8], [0.6, 0, 0.8], [-0.6, 0, 0.8]].map((v) => new THREE.Vector3(...v));
        for (let i = 0; i < 24; i++) gait.update(i / 60, 1 / 60, 0, 'fly');
        for (let i = 24; i < 36; i += 3) { gait.update(i / 60, 1 / 20, 0, 'fly'); assert.ok(strike('wing_L', (p) => p.x, ways) && strike('wing_R', (p) => -p.x, ways), `${tier}/${name}: no ray hits the tip of a spread wing`); }
        gait.reset();
        let lowest = [Infinity, 0];
        for (let t = 0; t < 14; t += 0.1) { gait.update(t, 0.1, 0, 'peck'); root.updateMatrixWorld(true); const y = lowestOf(drawn(sculpt).filter(({ bone }) => bone === 'head')); if (y < lowest[0]) lowest = [y, t]; }
        gait.update(lowest[1], 0.1, 0, 'peck');
        assert.ok(strike('head', (p) => p.z - p.y, ways), `${tier}/${name}: no ray hits the pecking beak`);
        gait.reset();
        // Half open: a bird that has just begun to fly, at each part of the beat, and one that folds its wings again. Nothing is warmed up.
        for (let start = 0; start < 12; start++) for (const [phase, fps, after] of [[0, 60, 'idle'], [3.77, 90, 'peck'], [11.31, 30, 'held']]) {
          if (tier === 'hd' && (start + fps / 30) % 3) continue;
          const opening = createAnimalGait(sculpt, { phase });
          for (let f = 0; f <= 24; f++) { opening.update(18.85 + start / 12 / 5.2 + f / fps, 1 / fps, 0, f <= 16 ? 'fly' : after); look(`${f <= 16 ? 'fly' : after}, frame ${f} at ${fps} Hz from ${(18.85 + start / 12 / 5.2).toFixed(3)} s`); }
          opening.reset();
        }
      }
      if (tier === 'lite') notes.push(`${name.split('_')[1]} ${(tightest * 1000).toFixed(0)}`);
      assert.ok(poses > 20);
      unregister();
    }
    manager.setQuality('low');
  }
  manager.dispose();

  // The same through the loader: a bird that is registered to fly, from its very first frame, 18.85 s after the start. A ray that hits its
  // lowest feathers from the side must hit them with the bounds as well as without.
  let rays = 0;
  for (const name of ['korban_dove_sculpt', 'city_rooster_sculpt']) for (const [quality, tier] of [['high', 'lite'], ['ultra', 'hd']]) for (const start of tier === 'lite' ? [18.85, 18.93, 19.01] : [18.85]) {
    const flight = createSculptedAnimalManager();
    const root = new THREE.Group();
    flight.register({ root, asset: name, mode: 'fly' });
    flight.setQuality(quality);
    await ready(() => sculptOf(root));
    const caster = new THREE.Raycaster();
    for (let f = 0; f <= 16; f++) {
      flight.update(start + f / 60, 1 / 60);
      const points = drawn(sculptOf(root));
      const meshes = skinsOf(sculptOf(root));
      for (const { mesh, p } of points) {
        const at = mesh.worldToLocal(p.clone());
        assert.ok(mesh.boundingBox.containsPoint(at) && mesh.boundingSphere.containsPoint(at), `${tier}/${name}, frame ${f} from ${start} s: ${mesh.name} leaves its bounds`);
      }
      if (f % 2) continue;
      const low = points.filter(({ bone }) => /^wing/.test(bone)).reduce((a, b) => (b.p.y < a.p.y ? b : a));
      // Level rays from both sides, square to each triangle that ends in the lowest corner, just inside that corner.
      const aims = trianglesOf(low.mesh).filter(({ corners }) => corners.some((c) => c.distanceTo(low.p) < 1e-6)).flatMap(({ corners: [a, b, c] }) => {
        const at = low.p.clone().multiplyScalar(0.94).addScaledVector(a, 0.02).addScaledVector(b, 0.02).addScaledVector(c, 0.02);
        const way = b.clone().sub(a).cross(c.clone().sub(a)).setY(0).normalize();
        return way.lengthSq() < 0.5 ? [] : [1, -1].map((side) => [at.clone().addScaledVector(way, 2 * side), way.clone().multiplyScalar(-side)]);
      });
      const count = () => aims.map(([from, way]) => { caster.set(from, way); return caster.intersectObjects(meshes, false).length; });
      const withBounds = count();
      const bounds = meshes.map((mesh) => [mesh.boundingBox, mesh.boundingSphere]);
      for (const mesh of meshes) { mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-9, -9, -9), new THREE.Vector3(9, 9, 9)); mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 16); }
      const without = count();
      meshes.forEach((mesh, i) => { [mesh.boundingBox, mesh.boundingSphere] = bounds[i]; });
      assert.deepEqual(withBounds, without, `${tier}/${name}, frame ${f} from ${start} s: the bounds take away hits on the lowest feathers`);
      assert.ok(without.some((n) => n > 0), `${tier}/${name}, frame ${f} from ${start} s: no ray meets the lowest feather`);
      rays += without.reduce((a, b) => a + b, 0);
    }
    flight.dispose();
  }
  return `least spare room in mm: ${notes.join(', ')}; ${rays} hits on half-open wings from the side`;
});

await check('high, low and high again while the file still loads: the sculpt comes, stays, and is freed once', async () => {
  const NAME = 'korban_ram_sculpt';
  const path = `/models/lite/${NAME}.glb`;
  const asks = () => network.asked.filter((p) => p === path).length;
  const pause = (ms = 25) => new Promise((r) => setTimeout(r, ms));
  // This suite holds the file too. Let go, so that the manager is the only one.
  scope.release(NAME, 'lite');
  const open = [];
  const hold = () => { network.gate = (p) => (p === path ? new Promise((done) => open.push(done)) : undefined); };
  const make = () => { const manager = createSculptedAnimalManager(); const root = new THREE.Group(); manager.register({ root, asset: NAME }); return { manager, root }; };
  try {
    // 1. The first answer arrives when a newer wish holds the file.
    hold();
    const a = make();
    a.manager.setQuality('high'); await pause(5);
    a.manager.setQuality('low'); await pause(5);
    a.manager.setQuality('high'); await pause(5);
    assert.equal(sculptsIn(a.root).length, 0);
    open.splice(0).forEach((done) => done());
    await ready(() => sculptsIn(a.root).length === 1);
    await pause();
    assert.equal(sculptsIn(a.root).length, 1, 'one sculpt, and it stays');
    let freed = 0;
    const parts = new Set(skinsOf(a.root).map((m) => m.geometry));
    for (const g of parts) g.addEventListener('dispose', () => freed++);
    // The hold is real: another holder may come and go without a loss.
    const other = createHeroAssetScope();
    await other.load(NAME, 'lite');
    other.releaseAll();
    assert.equal(freed, 0, 'the file was freed below a sculpt in view');
    a.manager.setQuality('low');
    assert.equal(freed, parts.size, 'the file must be freed with the last sculpt');
    a.manager.dispose();
    assert.equal(freed, parts.size);

    // 2. High and low, and nobody comes back: nothing appears, and nobody holds the file. The next wish must load it again.
    hold();
    const b = make();
    let before = asks();
    b.manager.setQuality('high'); await pause(5);
    b.manager.setQuality('low');
    open.splice(0).forEach((done) => done());
    await pause();
    assert.equal(sculptsIn(b.root).length, 0);
    assert.equal(asks(), before + 1);
    network.gate = null;
    b.manager.setQuality('high');
    await ready(() => sculptsIn(b.root).length === 1);
    assert.equal(asks(), before + 2, 'a file that nobody holds was kept');
    b.manager.dispose();

    // 3. The first file fails after the change of mind. The newer wish is not harmed by that, and a later one loads.
    hold();
    const c = make();
    before = asks();
    c.manager.setQuality('high'); await pause(5);
    c.manager.setQuality('ultra'); await pause(5);
    open.splice(0).forEach((done) => done('fail'));
    await ready(() => sculptsIn(c.root).length === 1);
    network.gate = null;
    await pause();
    c.manager.setQuality('high');
    await ready(() => sculptsIn(c.root).length === 1 && asks() === before + 2);
    c.manager.dispose();
    assert.equal(sculptsIn(c.root).length, 0);
  } finally {
    network.gate = null;
    templates[`lite/${NAME}`] = await scope.load(NAME, 'lite');
  }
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
  const count = { material: 0, geometry: 0 };
  /** How often each skeleton is freed. A second call is harmless to Three.js, and still means that nobody knows whose it is. */
  const calls = new Map();
  assert.equal(createAnimalGait(freshOf('korban_bull_sculpt')).dispose, undefined, 'the gait only borrows the bones');
  const manager = createSculptedAnimalManager();
  const roots = NAMES.map((asset) => { const root = new THREE.Group(); root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())); manager.register({ root, asset, gildHorns: asset === 'korban_bull_sculpt' }); return root; });
  manager.setQuality('high');
  await ready(() => roots.every(sculptOf));
  manager.update(0.5, 1 / 60);
  const [skeletons, materials] = [new Set(), new Set()];
  const split = [];
  for (const root of roots) for (const mesh of skinsOf(root)) {
    mesh.skeleton.computeBoneTexture();
    if (!skeletons.has(mesh.skeleton)) {
      const { skeleton } = mesh;
      const free = skeleton.dispose.bind(skeleton);
      calls.set(skeleton, 0);
      skeleton.dispose = () => { calls.set(skeleton, calls.get(skeleton) + 1); free(); };
    }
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
  assert.deepEqual(count, { material: materials.size, geometry: 2 });
  for (const [skeleton, n] of calls) assert.ok(n === 1 && skeleton.boneTexture === null, `a skeleton was freed ${n} times`);
  const gilded = skinsOf(roots[NAMES.indexOf('korban_bull_sculpt')]);
  assert.equal(gilded.length, 0);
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
/** The scenes of the Avodah, and a way to open one stage of them. */
const avodah = async () => {
  const { buildAvodahSequences } = await vite.ssrLoadModule('/src/builders/avodahSequences.ts');
  const { DEFAULT_SEQUENCE_STATE, INDIVIDUAL_KORBAN_SEQUENCE_IDS, getSequenceForEra } = await vite.ssrLoadModule('/src/data/sequences.ts');
  const kohanim = new THREE.Group();
  const gadol = named('gadol', new THREE.Group());
  gadol.add(named('body', new THREE.Group()));
  kohanim.add(gadol);
  const skin = new Proxy({ normalFromAlbedo: plain }, { get: (own, name) => own[name] ?? (typeof name === 'string' ? plain() : undefined) });
  const scenes = buildAvodahSequences(plainLibrary(), skin, { kohanim });
  const root = new THREE.Group().add(scenes.group, scenes.eraGroup);
  const open = (id, era, realism = 'classroom') => {
    for (const sequenceId of [...INDIVIDUAL_KORBAN_SEQUENCE_IDS, 'yom_kippur']) {
      const { stages } = getSequenceForEra(sequenceId, era);
      const stageIndex = stages.findIndex((s) => s.id === id);
      if (stageIndex >= 0) return scenes.apply({ ...DEFAULT_SEQUENCE_STATE, ...stages[stageIndex].sceneState, active: true, sequenceId, stageIndex, realism }, era);
    }
    throw new Error(`no stage ${id}`);
  };
  return { scenes, root, open };
};

await check('the Korbanos: the sculpts turn their heads under the hands of the owner, and the Asham is a ram', async () => {
  const { HEAD_WEST } = await vite.ssrLoadModule('/src/builders/korbanosStage.ts');
  const { scenes, root, open } = await avodah();
  scenes.setQuality('high');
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
  // Yom Kippur: the bull and both goats, with the crimson wool on each goat (Yoma 4:2). It lies on the animal, and cuts through no part of
  // its head and no eye: on the simple goat of low and medium, and on the sculpts of high and ultra.
  open('goat_lottery', 'bayis_sheni');
  const goats = () => { const list = []; scenes.eraGroup.traverse((o) => { if (/^seir_la(?:shem|azazel)$/.test(o.name) && o.isGroup) list.push(o); }); return list; };
  const partsOf = (goat, name) => { const list = []; goat.traverse((o) => { if (o.isMesh && name.test(o.name) && !/: shadow$/.test(o.name)) list.push(o); }); return list; };
  scenes.setQuality('medium');
  root.updateMatrixWorld(true);
  assert.deepEqual(goats().map((g) => g.name).sort(), ['seir_laazazel', 'seir_lashem']);
  for (const goat of goats()) {
    const [wools, eyes, hides] = [/crimson wool/, /horns, hooves and eyes/, /: hide/].map((name) => partsOf(goat, name));
    // The third version has cells of 6 cm. The engine shows it only from where these are about a pixel.
    for (const level of [0, 1]) {
      assert.equal(crossings(trianglesOf(wools[level]), trianglesOf(eyes[level])), 0, `${goat.name}, version ${level}: the wool cuts through the horns or the eyes of the simple goat`);
      if (goat.name === 'seir_laazazel') assert.equal(crossings(trianglesOf(wools[level]), trianglesOf(hides[level])), 0, `version ${level}: the wool cuts through the head of the simple goat`);
    }
  }
  for (const [quality, tier] of [['high', 'lite'], ['ultra', 'hd']]) {
    scenes.setQuality(quality);
    await ready(() => goats().every((g) => sculptsIn(g).length === 1));
    for (const from of [20, 47, 83]) {
      for (let f = 0; f < 12; f++) scenes.update(from + f / 12);
      root.updateMatrixWorld(true);
      for (const goat of goats()) {
        const wools = partsOf(goat, /wool|ribbon|lashon/i).filter((o) => { for (let p = o; p !== goat.parent; p = p.parent) if (!p.visible) return false; return true; });
        assert.equal(wools.length, 1, `${goat.name} wears ${wools.length} skeins on ${quality}`);
        assert.equal(wools[0].parent.name, goat.name === 'seir_laazazel' ? 'head' : 'neck');
        const skein = trianglesOf(wools[0]);
        for (const mesh of skinsOf(sculptOf(goat))) assert.equal(crossings(skein, trianglesOf(mesh)), 0, `${goat.name}, ${tier}, ${from} s: the wool cuts through ${mesh.name}`);
      }
    }
  }
  scenes.dispose();
  assert.equal(sculptsIn(root).length, 0, 'dispose() leaves sculpts behind');
  return `top of the head from the poll, palms at 5 cm: ${notes.join(', ')}`;
});

await check('Zevachim 64b: the bird of the Olah and of the Chatas is a sculpt in the right hand of the Kohen, which no finger, robe or wall cuts', async () => {
  const { scenes, root, open } = await avodah();
  const { ERA_LAYOUT } = await vite.ssrLoadModule('/src/data/eras.ts');
  const { AMAH } = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const birds = () => { const list = []; root.traverseVisible((o) => { if (o.isGroup && o.name === 'haof:bird') list.push(o); }); return list; };
  const near = [];
  const corners = Object.fromEntries(['lite', 'hd'].map((tier) => [tier, drawn(freshOf('korban_dove_sculpt', tier)).length]));
  assert.ok(corners.hd > corners.lite, 'the two tiers differ');
  /** The widest gaps of the grip, in metres: legs to fingers, thumb to throat, breast to fingers, and fingers to the far wing. */
  const grip = { legs: 0, thumb: 0, breast: 0, wing: 0 };
  /** The triangles of some meshes in the frame of the bird, in which the feet stand on y = 0 and the bird looks to +Z. */
  const inBird = (bird, meshes) => meshes.flatMap(trianglesOf).map(({ corners }) => { const own = corners.map((p) => bird.worldToLocal(p.clone())); return { corners: own, box: new THREE.Box3().setFromPoints(own), mid: own[0].clone().add(own[1]).add(own[2]).divideScalar(3) }; });
  /** The hand holds the bird, and is not merely below it. */
  const holds = (bird, meshes, legsOf, most, where) => {
    const hand = inBird(bird, bird.parent.children.filter((o) => o.isMesh && /skin/.test(o.material.name))).filter(({ mid }) => mid.length() < 0.2);
    const body = inBird(bird, meshes);
    const legs = legsOf ? inBird(bird, meshes.filter(legsOf)) : body;
    for (const side of [-1, 1]) for (const [which, before] of [['ring', 1], ['little', -1]]) {
      const leg = legs.filter(({ mid }) => mid.y > 0.02 && mid.y < 0.058 && mid.x * side > 0.012 && mid.x * side < 0.034 && Math.abs(mid.z) < 0.02);
      const finger = hand.filter(({ mid }) => Math.abs(mid.x) < 0.036 && mid.y > 0.03 && mid.y < 0.058 && (mid.z + 0.003) * before > 0 && Math.abs(mid.z) < 0.03);
      assert.ok(leg.length > 5 && finger.length > 5, `${where}: ${leg.length} triangles of a leg, ${finger.length} of the ${which} finger`);
      const gap = gapBetween(leg, finger);
      assert.ok(gap <= most.legs, `${where}: ${(gap * 1000).toFixed(1)} mm between a leg and the ${which} finger`);
      grip.legs = Math.max(grip.legs, gap);
    }
    const parts = { thumb: ({ mid }) => mid.x > 0 && mid.y > 0.1 && mid.z > 0.095, breast: ({ mid }) => Math.abs(mid.x) < 0.02 && mid.y < 0.08 && mid.z > 0.034, wing: ({ mid }) => mid.x > 0.045 && mid.y > 0.09 };
    const neck = body.filter(({ mid }) => mid.y > 0.118 && mid.z > 0.082);
    assert.ok(neck.length > 5, `${where}: ${neck.length} triangles in bird neck/throat zone`);
    for (const [part, belongs] of Object.entries(parts)) {
      const fingers = hand.filter(belongs);
      assert.ok(fingers.length > 5, `${where}: no finger at the ${part}`);
      const target = part === 'thumb' ? neck : body;
      const gap = gapBetween(fingers, target);
      assert.ok(gap <= most[part], `${where}: ${(gap * 1000).toFixed(1)} mm between the hand and the bird, at the ${part}`);
      grip[part] = Math.max(grip[part], gap);
    }
  };
  const SIMPLE = { legs: 0.0025, thumb: 0.004, breast: 0.0055, wing: 0.004 };
  const FAST = { legs: 0.0025, thumb: 0.004, breast: 0.0025, wing: 0.004 };
  for (const [n, era] of ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_shlishi'].entries()) {
    // On low and medium the simple dove stands in, and is held in the same way.
    const handOf = (bird) => bird.parent.children.filter((o) => o.isMesh);
    for (const quality of ['low', 'medium']) {
      scenes.setQuality(quality);
      open(era === 'bayis_rishon' ? 'chatas_haof_1_melikah' : 'olas_haof_1_melikah', era, 'realistic');
      root.updateMatrixWorld(true);
      assert.equal(birds().length, 2, `${era}: two birds`);
      for (const bird of birds()) {
        const own = bird.children.filter((o) => o.isMesh);
        assert.ok(own.length >= 3 && own.every((o) => o.visible) && sculptsIn(bird).length === 0, `${era}: the simple dove on ${quality}`);
        for (const part of handOf(bird)) for (const mesh of own) assert.equal(crossings(trianglesOf(mesh), trianglesOf(part)), 0, `${era}, ${quality}: ${part.material.name} cuts through the simple dove`);
        holds(bird, own, null, SIMPLE, `${era}, ${quality}`);
      }
    }
    // The upper wall of the altar beside the Olah, where the marks of the blood are.
    const marks = [];
    root.traverseVisible((o) => { if (o.isMesh && /splat/.test(o.material.name)) for (const { corners } of trianglesOf(o)) marks.push(...corners); });
    for (const [quality, tier] of [['high', 'lite'], ['ultra', 'hd']]) {
      scenes.setQuality(quality);
      // The model of the last tier stays until the new one has come.
      await ready(() => birds().every((b) => sculptsIn(b).length === 1 && drawn(sculptsIn(b)[0]).length === corners[tier]));
      // He breathes and turns his face a little: other moments in each era.
      for (const t of [2 + n * 3.3, 23 + n * 3.3]) {
        for (let f = 0; f < 8; f++) scenes.update(t + f / 10);
        root.updateMatrixWorld(true);
        for (const bird of birds()) {
          const sculpt = sculptsIn(bird)[0];
          assert.equal(sculpt.name, 'sculpted-animal-korban_dove_sculpt');
          assert.ok(bird.children.every((o) => o === sculpt || !o.visible), 'the simple dove makes way');
          const kohen = bird.parent;
          assert.equal(kohen.name, 'kohen');
          for (const part of handOf(bird)) for (const mesh of skinsOf(sculpt)) assert.equal(crossings(trianglesOf(mesh), trianglesOf(part)), 0, `${era}, ${tier}, ${t} s: ${part.material.name} cuts through ${mesh.name}`);
          // The legs between two fingers, the breast on two fingers that close over the far wing, and the throat on the thumb.
          holds(bird, skinsOf(sculpt), (mesh) => mesh.name === 'dove_beak_feet', FAST, `${era}, ${tier}, ${t} s`);
          const points = drawn(sculpt);
          // In front of his chest and on the outside of the altar.
          const inMan = points.map(({ p }) => kohen.worldToLocal(p.clone()));
          assert.ok(inMan.every((p) => p.y > 1.1 && p.y < 1.7 && p.z > 0.12), 'the bird is held up before his chest');
          if (kohen.position.x > ERA_LAYOUT[era].altar[0] * AMAH) {
            const wall = Math.max(...marks.map((p) => p.x));
            const gap = Math.min(...points.map(({ p }) => p.x)) - wall;
            const beyondWall = Math.max(...marks.map((p) => p.z));
            const beyond = Math.min(...points.map(({ p }) => p.z)) - beyondWall;
            assert.ok(Math.max(gap, beyond) >= 0.05, `${era}: the bird is ${(Math.max(gap, beyond) * 1000).toFixed(0)} mm from the wall of the altar`);
            const hand = handOf(bird).filter((o) => /skin/.test(o.material.name)).flatMap(trianglesOf).flatMap(({ corners }) => corners).filter((p) => bird.worldToLocal(p.clone()).length() < 0.2);
            assert.ok(hand.every((p) => p.x > wall || p.z > beyondWall), `${era}: the hand is in the wall of the altar`);
            near.push(Math.max(gap, beyond));
          }
        }
      }
    }
  }
  assert.ok(near.length >= 8, 'the wall of the altar was measured');
  // His wings and his neck are held: only breath and a small turn of the face are left.
  const held = freshOf('korban_dove_sculpt');
  const gait = createAnimalGait(held, { phase: 1 });
  const tips = () => { held.updateMatrixWorld(true); return drawn(held).filter(({ bone }) => /^wing/.test(bone)).map(({ p }) => p.clone()); };
  gait.update(0, 0.1, 0, 'held');
  const first = tips();
  let stir = 0;
  for (let t = 0; t < 20; t += 0.25) { gait.update(t, 0.1, 0, 'held'); tips().forEach((p, i) => { stir = Math.max(stir, p.distanceTo(first[i])); }); }
  assert.ok(stir > 0.0005 && stir < 0.008, `the held wings move by ${(stir * 1000).toFixed(1)} mm`);
  scenes.dispose();
  assert.equal(sculptsIn(root).length, 0);
  return `gaps of at most ${Object.entries(grip).map(([part, gap]) => `${(gap * 1000).toFixed(1)} mm at the ${part}`).join(', ')}; ${(Math.min(...near) * 1000).toFixed(0)} mm or more from the wall of the altar`;
});

/** What the engine does with a scene in each frame, without a GPU: the real set that says when the shadow map is drawn again. */
const watched = async (fill) => {
  const { VisibilitySet } = await vite.ssrLoadModule('/src/engine/visibility.ts');
  const scene = new THREE.Scene();
  const set = new VisibilitySet(scene, { shadowMap: { render() {}, autoUpdate: false, needsUpdate: false } });
  set.shadowBounds.set(new THREE.Vector3(-300, -40, -300), new THREE.Vector3(300, 90, 300));
  fill(scene, set);
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 3000);
  const sun = new THREE.Vector3(0.5, 0.8, 0.3).normalize();
  let clock = 0;
  const lookAt = (object, away) => {
    scene.updateMatrixWorld(true);
    const p = at(object);
    camera.position.copy(p).add(new THREE.Vector3(away, away * 0.3, away * 0.2));
    camera.lookAt(p);
    camera.updateMatrixWorld(true);
  };
  /** Draws some frames and says in how many of them the shadow map was drawn. */
  const frames = (n, step) => { let drawnMaps = 0; for (let i = 0; i < n; i++) { clock += 1 / 60; step(clock); scene.updateMatrixWorld(true); if (set.update(camera, sun, 0.02, 1080)) drawnMaps++; } return drawnMaps; };
  return { scene, set, camera, lookAt, frames };
};

await check('the shadow map follows a sculpt that comes or goes late: once for the change, and then every fourth frame at most', async () => {
  const notes = [];
  for (const [era, stage, names] of [
    ['bayis_shlishi', 'asham_1_shechitah', ['korban_asham_ayil']],
    ['bayis_sheni', 'asham_1_shechitah', ['korban_asham_ayil']],
    ['bayis_shlishi', 'goat_lottery', ['seir_lashem', 'seir_laazazel']],
  ]) {
    const { scenes, root, open } = await avodah();
    // As main.ts does it.
    const { set, lookAt, frames } = await watched((scene, visibility) => {
      scene.add(root);
      visibility.setEra(era);
      visibility.setAmahScale(1, root);
      visibility.watchChildren(scenes.group, { earlier: false });
      visibility.watchChildren(scenes.eraGroup);
    });
    const step = (t) => scenes.update(t);
    scenes.setQuality('low');
    open(stage, era);
    const beasts = names.map((n) => { let found = null; (era === 'bayis_shlishi' ? scenes.group : scenes.eraGroup).traverse((o) => { if (!found && o.isGroup && o.name === n) found = o; }); return found; });
    for (const away of [8, 60]) {
      lookAt(beasts[0], away);
      frames(30, step);
      const calm = frames(60, step);
      scenes.setQuality('high');
      await ready(() => beasts.every((b) => sculptsIn(b).length === 1));
      await new Promise((r) => setTimeout(r, 5));
      assert.equal(frames(1, step), 1, `${era}/${stage}, ${away} m: the shadow of the simple beast stays under the sculpt`);
      const after = frames(60, step);
      assert.ok(after <= 15, `${after} shadow maps in 60 frames`);
      if (away === 8) assert.equal(after, 15, `${era}/${stage}: the shadow of a near animal must follow its movement`);
      for (const beast of beasts) {
        const sculpt = sculptsIn(beast)[0];
        const figure = set.figures.get(sculpt);
        assert.ok(figure?.casts && figure.seen === 0 && figure.needed === 0 && skinsOf(sculpt).every((m) => figure.levels[0].includes(m)), `${era}/${stage}: the engine does not know the meshes of the sculpt`);
        assert.ok(sculpt.userData.worldBounds.containsPoint(at(sculpt)));
        const box = new THREE.Box3().setFromPoints(drawn(sculpt).map(({ p }) => p));
        assert.ok(sculpt.userData.worldBounds.containsBox(box), 'the box in the world must hold the animal');
        sculpt.traverse((o) => { if (o.isBone) assert.ok(o.matrixAutoUpdate, 'the bones must go on moving'); });
      }
      const pose = drawn(sculptsIn(beasts[0])[0]).map(({ p }) => p.clone());
      frames(40, step);
      assert.ok(drawn(sculptsIn(beasts[0])[0]).some(({ p }, i) => p.distanceTo(pose[i]) > 0.0005), 'the animal stands frozen');
      const gone = beasts.map((b) => sculptsIn(b)[0]);
      scenes.setQuality('low');
      await new Promise((r) => setTimeout(r, 5));
      assert.equal(frames(1, step), 1, `${era}/${stage}, ${away} m: the shadow of the sculpt stays under the simple beast`);
      assert.ok(gone.every((o) => !set.figures.has(o)), 'the engine still holds a sculpt that has gone');
      assert.equal(frames(60, step), calm, 'as calm as before');
      notes.push(`${calm} → ${after}`);
    }
    scenes.dispose();
  }

  // The playthrough hangs in the scene without being listed. There the engine looks at the parts of its group.
  const { createPlaythroughWorld } = await vite.ssrLoadModule('/src/builders/playthroughWorld.ts');
  const { STEP_INTERACTIONS, PLAYTHROUGH_META } = await vite.ssrLoadModule('/src/data/playthroughWorldData.ts');
  const world = createPlaythroughWorld();
  const { lookAt, frames, set } = await watched((scene) => { scene.add(world.group); });
  const standAt = (x, z) => [x, 4, z];
  const walker = { walking: false, perspective: 'first_person', feetAmos: [0, 0, 0], yaw: 0, speed: 0, stridePhase: 0 };
  const step = (t) => world.update(t, 1 / 60, walker, standAt);
  const inWorld = () => sculptsIn(world.group);
  const enter = (specId, stepIdx) => {
    world.setQuality('low');
    world.sync({ specId, era: PLAYTHROUGH_META[specId].availableEras[0], stepIdx, props: new Set(), completed: false }, standAt);
  };
  const [oxSpec, oxStep] = Object.entries(STEP_INTERACTIONS).flatMap(([id, steps]) => steps.map((s, i) => [id, i, s.actorKind])).find(([, , kind]) => kind === 'gilded_ox_artisan');
  enter(oxSpec, oxStep);
  let gold = null;
  world.group.traverse((o) => { if (/olive_wreath/.test(o.name)) gold ??= o; });
  lookAt(gold, 60);
  frames(30, step);
  assert.equal(inWorld().length, 0);
  world.setQuality('high');
  await ready(() => inWorld().length === 1);
  assert.equal(frames(1, step), 1, 'playthrough: the shadow of the simple ox stays');
  assert.ok(frames(60, step) <= 15);
  lookAt(gold, 6);
  frames(8, step);
  assert.equal(frames(60, step), 15, 'playthrough: the shadow of a near ox must follow it');
  assert.ok(set.strangers.includes(inWorld()[0]));
  // The world frees the bones of its people, and leaves those of the animals to the loader.
  const freedBones = new Map();
  const watchBones = () => { for (const { skeleton } of inWorld().flatMap(skinsOf)) if (!freedBones.has(skeleton)) { freedBones.set(skeleton, 0); const free = skeleton.dispose.bind(skeleton); skeleton.dispose = () => { freedBones.set(skeleton, freedBones.get(skeleton) + 1); free(); }; } };
  const freedOnce = (when) => { assert.ok(freedBones.size > 0); for (const n of freedBones.values()) assert.equal(n, 1, `playthrough, ${when}: a skeleton was freed ${n} times`); freedBones.clear(); };
  watchBones();
  world.sync({ specId: oxSpec, era: PLAYTHROUGH_META[oxSpec].availableEras[0], stepIdx: oxStep - 1, props: new Set(), completed: false }, standAt);
  assert.equal(inWorld().length, 0);
  freedOnce('the next step');
  world.sync({ specId: oxSpec, era: PLAYTHROUGH_META[oxSpec].availableEras[0], stepIdx: oxStep, props: new Set(), completed: false }, standAt);
  await ready(() => inWorld().length === 1);
  frames(8, step);
  world.setQuality('low');
  assert.equal(inWorld().length, 0);
  assert.equal(frames(1, step), 1, 'playthrough: the shadow of the sculpt stays');
  notes.push('playthrough');

  // In the step of the lots the Avodah shows the goats, so this world leaves its own two out. They are drawn here in another step, as they
  // would be without the Avodah.
  const steps = STEP_INTERACTIONS.yom_kippur_kohen_gadol;
  const lots = steps.findIndex((s) => s.actorKind === 'yk_segan_goats');
  const elsewhere = steps.findIndex((_, i) => i !== lots);
  const own = steps[elsewhere];
  steps[elsewhere] = { ...own, actorKind: 'yk_segan_goats' };
  try {
    enter('yom_kippur_kohen_gadol', elsewhere);
    const ribbons = [];
    world.group.traverse((o) => { if (o.name === 'lashon_ribbon') ribbons.push(o); });
    assert.equal(ribbons.length, 2);
    for (const quality of ['high', 'ultra']) {
      world.setQuality(quality);
      await ready(() => inWorld().length === 2);
      frames(10, step);
      const wools = inWorld().map((o) => o.getObjectByName('sculpted goat: crimson wool'));
      assert.deepEqual(wools.map((o) => o?.parent.name).sort(), ['head', 'neck'], 'playthrough: each goat wears its skein (Yoma 4:2)');
      assert.ok(ribbons.every((o) => { let shown = true; for (let p = o; p; p = p.parent) shown &&= p.visible; return !shown; }), 'the simple wool makes way');
      wools.forEach((wool, i) => { const skein = trianglesOf(wool); for (const mesh of skinsOf(inWorld()[i])) assert.equal(crossings(skein, trianglesOf(mesh)), 0, `playthrough, ${quality}: the wool cuts through ${mesh.name}`); });
    }
  } finally {
    steps[elsewhere] = own;
  }
  watchBones();
  world.dispose();
  freedOnce('dispose()');
  return `shadow maps in 60 frames, before → after: ${notes.join(', ')}`;
});

await check('Bava Kamma 82b: sculpted birds outside the walls, within the budget of the city, that come and go between frames only', async () => {
  const { buildJerusalemCity } = await vite.ssrLoadModule('/src/builders/jerusalemCity.ts');
  const { TEN_GEZEIROS_SITES } = await vite.ssrLoadModule('/src/data/tenGezeiros.ts');
  const { sourceIdOf } = await vite.ssrLoadModule('/src/engine/sourceTags.ts');
  const farm = TEN_GEZEIROS_SITES.outerPoultryFarmstead;
  const NAME = 'city_rooster_sculpt';
  const pause = (ms = 25) => new Promise((r) => setTimeout(r, ms));
  const warn = console.warn;
  console.warn = (...words) => { if (!/^Modern aerial Jerusalem failed|^Texture .* did not load/.test(String(words[0]))) warn(...words); };
  const paints = new Map();
  const materials = new Proxy({}, { get(_, key) {
    if (key === 'linkClone') return () => () => {};
    if (key === 'createLinkedVariant') return () => ({ material: new THREE.MeshStandardMaterial(), dispose() {} });
    if (key === 'syncLinked') return () => {};
    if (typeof key !== 'string' || key === 'then') return undefined;
    if (!paints.has(key)) paints.set(key, new THREE.MeshStandardMaterial({ name: key }));
    return paints.get(key);
  } });
  // This suite holds the file too. Let go, so that the city is the only one.
  scope.release(NAME, 'lite');
  const viewer = new THREE.Vector3();
  const city = buildJerusalemCity(materials, { getCameraPosition: () => viewer });
  city.setExistingPlatform(false);
  city.setQuality('high');
  city.setEra('bayis_sheni');
  await city.ready;
  city.group.updateMatrixWorld(true);
  const props = city.group.getObjectByName('ten-gezeiros-outer-poultry-props');
  const yard = city.group.getObjectByName('ten-gezeiros-outer-poultry-sculpts');
  const all = props.geometry.index.count;
  const shownOf = ({ geometry }) => Math.min(geometry.drawRange.count, geometry.index.count - geometry.drawRange.start);

  /** Everything that is freed, and whether a frame was being drawn at that moment. */
  let drawing = false;
  const freed = { early: 0, count: 0 };
  const held = new Map();
  const track = () => sculptsIn(yard).forEach((bird) => bird.traverse((o) => {
    if (!o.isMesh) return;
    for (const item of [o.geometry, o.material, ...Object.values(o.material).filter((v) => v?.isTexture)]) if (!held.has(item)) {
      held.set(item, 0);
      item.addEventListener('dispose', () => { held.set(item, held.get(item) + 1); freed.count++; if (drawing) freed.early++; });
    }
  }));
  let clock = 0;
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 6000);
  const stage = new THREE.Scene().add(city.group);
  let facing = 1;
  /** `scene.ts` hands over the eye in each frame. For a capture it does not, and the camera of `main.ts` counts. */
  let capture = false;
  /** One frame as the engine draws it: first the updates, and then the meshes in view, with what each of them wants to do as it is drawn. */
  const frame = (away) => {
    viewer.set(farm.x + away, 8, farm.z);
    clock += 1 / 60;
    if (capture) city.update(clock); else city.update(clock, viewer);
    track();
    camera.position.copy(viewer);
    camera.lookAt(viewer.x - facing, viewer.y, viewer.z);
    camera.updateMatrixWorld(true);
    const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const before = sculptsIn(yard).length;
    let seen = 0;
    drawing = true;
    city.group.traverseVisible((o) => {
      if (!o.isMesh || !view.intersectsObject(o)) return;
      seen++;
      o.onBeforeRender(null, stage, camera, o.geometry, o.material, null);
      o.onAfterRender(null, stage, camera, o.geometry, o.material, null);
    });
    drawing = false;
    assert.equal(sculptsIn(yard).length, before, 'the birds change while the frame is drawn');
    return seen;
  };
  const come = () => ready(() => { frame(20); return sculptsIn(yard).length === 4; });
  const simple = () => sculptsIn(yard).length === 0 && shownOf(props) === all;
  const allFreed = (when) => { assert.ok(held.size >= 4, `${when}: nothing was measured`); for (const [item, n] of held) assert.equal(n, 1, `${when}: ${item.name || item.type || 'a texture'} was freed ${n} times`); held.clear(); };
  assert.equal(props.onBeforeRender, THREE.Object3D.prototype.onBeforeRender, 'no life in the callbacks of the renderer');

  // Nothing loads on medium, and nothing far away.
  const asks = () => network.asked.filter((p) => p.includes(NAME)).length;
  const from = asks();
  city.setQuality('medium'); frame(20); await pause(60); frame(20);
  assert.ok(simple() && asks() === from, 'nothing may load on medium');
  city.setQuality('high'); frame(200); await pause(60); frame(200);
  assert.ok(simple() && asks() === from, 'nothing may load far away');

  // Near, far and near again before the loader itself has arrived.
  frame(20); frame(200); frame(20); frame(200);
  await pause(120);
  assert.ok(simple(), 'birds for a viewer who has gone');
  await come();
  frame(20);
  assert.ok(shownOf(props) < all, 'the simple birds must make way');

  // The budget of the city with the birds in it, counted by what is drawn, and the marks of its parts on each of their meshes.
  const tally = (when) => {
    let [meshes, tris, whole] = [0, 0, 0];
    city.group.traverseVisible((o) => {
      if (!o.isMesh || !o.userData.cityLayer) return;
      meshes++;
      const many = o.isInstancedMesh ? o.count : 1;
      tris += (shownOf(o) / 3) * many;
      whole += (o.geometry.index.count / 3) * many;
    });
    assert.ok(tris < 180000 && whole < 180000 && meshes <= 110, `${when}: ${meshes} meshes and ${tris} triangles, ${whole} with the simple birds`);
    return [meshes, tris];
  };
  const [meshes, tris] = tally('high');
  let flock = 0;
  const birdMeshes = sculptsIn(yard).flatMap(skinsOf);
  assert.equal(birdMeshes.length, 8);
  for (const mesh of birdMeshes) {
    flock += mesh.geometry.index.count / 3;
    assert.equal(mesh.userData.cityLayer, 'estimated', `${mesh.name}: cityLayer`);
    assert.equal(mesh.userData.neverCastsShadow, true, `${mesh.name}: neverCastsShadow`);
    assert.equal(mesh.userData.sourceId, 'ten_laws_jerusalem', `${mesh.name}: source`);
    assert.equal(sourceIdOf(mesh), sourceIdOf(props));
    assert.equal(mesh.castShadow, false);
    assert.equal(mesh.material.side, THREE.FrontSide);
    assert.equal(mesh.material.defines.TB_NO_POINT_LIGHTS, '');
  }
  assert.ok(flock <= 6700, `the four birds have ${flock} triangles`);
  assert.ok(sculptsIn(yard).every((b) => b.getObjectByName('wing_L')?.isBone), 'all four have bones');

  // They stand on the yard, and only the simple birds disappeared.
  const { index, attributes } = props.geometry;
  const local = new THREE.Vector3();
  for (let i = shownOf(props); i < all; i++) {
    local.fromBufferAttribute(attributes.position, index.getX(i)).sub(yard.position).applyAxisAngle(new THREE.Vector3(0, 1, 0), -farm.yaw);
    assert.ok(local.y < 0.5, 'more than the simple birds disappeared');
  }
  const low = lowestOf(sculptsIn(yard).flatMap((o) => drawn(o)));
  assert.ok(Math.abs(low - yard.position.y) < 0.02, `the birds stand ${(low - yard.position.y).toFixed(3)} m above the yard`);

  // They move with the clock of the engine alone, so a capture with a still clock is still.
  const points = () => sculptsIn(yard).flatMap((o) => drawn(o)).map(({ p }) => p.clone());
  const differ = (a, b) => Math.max(...a.map((p, i) => p.distanceTo(b[i])));
  const first = points();
  await pause(60);
  city.update(clock, viewer);
  assert.equal(differ(first, points()), 0, 'a still clock must give a still picture');
  city.update(clock + 0.6, viewer);
  assert.ok(differ(first, points()) > 0.0005, 'the birds of a live view must move');
  city.update(clock, viewer);

  // Looking away frees nothing by itself. Walking away does, seen or not.
  facing = -1;
  frame(20);
  frame(100);
  assert.equal(sculptsIn(yard).length, 4, 'the birds stay until 110 m');
  frame(149);
  assert.ok(simple(), 'a viewer who looks away at 149 m must not keep the birds');
  allFreed('looking away at 149 m');
  facing = 1;
  capture = true;
  await come();
  for (let away = 20; away <= 112; away += 1.5) frame(away);
  capture = false;
  assert.ok(simple(), 'the birds must go when the viewer walks past 110 m');
  allFreed('walking past 110 m');

  // From high to low while they stand, and while they load.
  await come();
  city.setQuality('low');
  assert.ok(simple(), 'low must free the birds at once');
  allFreed('from high to low');
  frame(20);
  city.setQuality('high'); frame(20); city.setQuality('low'); await pause(60); frame(20);
  assert.ok(simple(), 'birds on low');
  city.setQuality('ultra');
  await come();
  assert.ok(birdMeshes.length && sculptsIn(yard).flatMap(skinsOf).reduce((n, m) => n + m.geometry.index.count / 3, 0) <= 6700, 'ultra keeps the lite birds');
  tally('ultra');
  city.setEra('bayis_rishon');
  assert.equal(sculptsIn(yard).length, 0, 'another era must free the birds');
  allFreed('another era');
  await city.ready;
  city.setEra('bayis_sheni');
  await city.ready;
  city.group.updateMatrixWorld(true);
  await come();
  city.dispose();
  assert.equal(sculptsIn(yard).length, 0, 'the city must free its birds');
  allFreed('dispose()');
  assert.equal(freed.early, 0, `${freed.early} of ${freed.count} were freed while a frame was drawn`);
  console.warn = warn;
  templates[`lite/${NAME}`] = await scope.load(NAME, 'lite');
  return `${meshes} of 110 meshes, ${tris} of 180,000 triangles, ${flock} of them in the birds; ${freed.count} resources freed, none during a frame`;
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
console.log(failures.length ? `\n${failures.length} failed` : ONLY ? '\nThe chosen checks passed. The others did not run' : '\nAll checks of the rigged animals passed');
process.exit(failures.length ? 1 : 0);
