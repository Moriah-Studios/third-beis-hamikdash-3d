/**
 * Regression suite of cycle 17, track A: the rigged man and woman in the Yom Tov dress of our time, in the days of the Third House.
 *
 *   1. files:     licence, budgets, one skeleton with the earlier people, weights, one-sided materials with maps, faces that look outward.
 *   2. dress:     what an eye sees from all sides, in every pose: no bare arm or leg of a woman, no bare arm or leg of a man above his ankle.
 *   3. cloth:     no garment and no limb goes through another one. The dyes.
 *   4. festivals: who becomes a sculpt, barefoot on Har HaBayis (Berachos 9:5) and in closed shoes outside it, and everything back at the end.
 *   5. street:    limits, distance, eras, a file that does not come, shoes on the ground that is drawn, the hem of the dress.
 *   6. engine:    lazy, no fallback on WebGPU, few vertex buffers, nothing at the start of the page.
 *
 * It measures what is drawn: triangles after the bones, in the world. Run all of it, or only the checks whose name matches:
 *   node scripts/test-cycle17a-shlishi-rigged-humans.mjs
 *   node scripts/test-cycle17a-shlishi-rigged-humans.mjs "files|dress"
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import sharp from 'sharp';
import * as THREE from 'three';
import { createServer } from 'vite';

const AMAH = 0.48;
const [MAN, WOMAN] = ['hero_shlishi_man_sculpt', 'hero_shlishi_woman_sculpt'];
const PEOPLE = [MAN, WOMAN], TIERS = ['lite', 'hd'];
const GPL = 'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE';
const BUDGET = { lite: { tris: 5500, bytes: 300e3 }, hd: { tris: 11500, bytes: 1400e3 } };
const STARTUP_BYTES = 663_500;

const ONLY = process.argv[2] ? new RegExp(process.argv[2], 'i') : null;
const failures = [], skips = [];
let ran = 0;
/** A check that cannot run returns `{ why }`. It does not count as passed, and the last line names it again. */
const check = async (name, fn) => {
  if (ONLY && !ONLY.test(name)) return;
  ran++;
  const from = performance.now();
  try {
    const note = await fn();
    if (note?.why) { skips.push(name); console.log(`  SKIP  ${name} — NOT CHECKED: ${note.why}`); return; }
    console.log(`  PASS  ${name}${note ? ` — ${note}` : ''} (${((performance.now() - from) / 1000).toFixed(1)} s)`);
  } catch (error) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${String(error?.stack ?? error).split('\n').slice(0, 7).join('\n        ')}`);
  }
};

// ---------------------------------------------------------------------------
// The real files through the real loader. Node has no fetch for local paths and no image decoder.
// ---------------------------------------------------------------------------

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = (name) => vite.ssrLoadModule(`/src/${name}.ts`);
const RealRequest = globalThis.Request;
class FakeImageBitmap { constructor() { this.width = 4; this.height = 4; } close() {} }
globalThis.ProgressEvent ??= class extends Event { constructor(type, init = {}) { super(type); Object.assign(this, { lengthComputable: false, loaded: 0, total: 0 }, init); } };
globalThis.ImageBitmap = FakeImageBitmap;
globalThis.createImageBitmap = async () => new FakeImageBitmap();
globalThis.window ??= {};
const pen = new Proxy({}, { get: (own, name) => own[name] ?? (() => pen), set: (own, name, value) => { own[name] = value; return true; } });
pen.getImageData = (x, y, width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });
pen.createImageData = (width, height) => pen.getImageData(0, 0, width, height);
pen.measureText = () => ({ width: 1 });
globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };
globalThis.Request = class extends RealRequest { constructor(input, init) { super(typeof input === 'string' && input.startsWith('/') ? `https://mikdash.app${input}` : input, init); } };
/** `missing` stands for a file that is not on the server. */
const network = { asked: [], missing: null };
globalThis.fetch = async (request) => {
  const { pathname } = new URL(typeof request === 'string' ? request : request.url, 'https://mikdash.app');
  network.asked.push(pathname);
  if (network.missing?.test(pathname) || !/^\/models\/(?:lite|hd)\/[\w-]+\.glb$/.test(pathname) || !fs.existsSync(`public${pathname}`)) return new Response('', { status: 404 });
  return new Response(fs.readFileSync(`public${pathname}`), { status: 200, headers: { 'Content-Type': 'model/gltf-binary' } });
};
const warn = console.warn;
console.warn = (...words) => { if (!/parameter 'map' has value of undefined/.test(String(words[0]))) warn(...words); };

const plain = () => new THREE.DataTexture(new Uint8Array(4 * 4 * 4).fill(180), 4, 4);
const plainLibrary = () => {
  const made = new Map();
  return new Proxy({}, { get: (_, name) => {
    if (typeof name !== 'string') return undefined;
    if (name === 'linkClone') return () => () => {};
    if (!made.has(name)) made.set(name, new THREE.MeshStandardMaterial({ name, map: plain() }));
    return made.get(name);
  } });
};
const { createMaterialLibrary, textureQuality } = await load('materials/textures');
const library = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
const setQuality = (quality) => { library.setQuality(quality); assert.equal(textureQuality(), quality); };
const { createHeroAssetScope } = await load('engine/assetLibrary');
const { createHumanGait } = await load('builders/humanRigGait');
const { createSculptedHeroHumanManager, heroHumanPose } = await load('builders/sculptedHumanLoader');
const { applySafeClothTint } = await load('builders/humanFigures');
const { clone: cloneSkinned } = await vite.ssrLoadModule('/node_modules/three/examples/jsm/utils/SkeletonUtils.js');

const pause = () => new Promise((r) => setTimeout(r, 2));
const all = (root, test) => { const list = []; root.traverse((o) => { if (test(o)) list.push(o); }); return list; };
const seen = (object) => { for (let o = object; o; o = o.parent) if (!o.visible) return false; return true; };
const placeOf = (object) => { object.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(object.matrixWorld); };
const isSculpt = (o) => o.name.startsWith('sculpted-human-');
const sculptsIn = (root) => all(root, (o) => isSculpt(o) && seen(o));
const partOf = (mesh) => mesh.name.split('_').at(-1);
const show = (v) => `(${v.toArray().map((n) => n.toFixed(2)).join(', ')})`;
const mm = (metres) => `${(metres * 1000).toFixed(1)} mm`;
const boxOf = (points) => new THREE.Box3().setFromPoints(points);
/** Every vertex as it is drawn, in the world. */
const drawnAt = (mesh, matrix = null) => {
  mesh.updateWorldMatrix(true, false);
  if (mesh.isSkinnedMesh) { mesh.parent.updateMatrixWorld(true); mesh.skeleton.update(); }
  return Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => {
    const p = mesh.getVertexPosition(i, new THREE.Vector3());
    if (matrix) p.applyMatrix4(matrix);
    return p.applyMatrix4(mesh.matrixWorld);
  });
};
/** The drawn triangles of a mesh, nine numbers each, or those of them for whose three corners `wanted` holds. */
const trianglesOf = (mesh, { matrix = null, wanted = () => true, places = drawnAt(mesh, matrix) } = {}) => {
  const { index, attributes: { position }, drawRange } = mesh.geometry, out = [];
  const end = Math.min(index?.count ?? position.count, drawRange.start + drawRange.count);
  for (let i = drawRange.start; i < end; i += 3) {
    const corners = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
    if (corners.every(wanted)) for (const c of corners) out.push(places[c].x, places[c].y, places[c].z);
  }
  return out;
};
const boundsAt = (list, i) => [Math.min, Math.max].map((most) => [0, 1, 2].map((k) => most(list[i + k], list[i + k + 3], list[i + k + 6])));
/** Triangles in the cells of a grid, to find those near a place. */
class Cells {
  constructor(list, size = 0.05) {
    Object.assign(this, { list, size, cells: new Map() });
    for (let i = 0; i < list.length; i += 9) for (const key of this.keys(...boundsAt(list, i))) { if (!this.cells.has(key)) this.cells.set(key, []); this.cells.get(key).push(i); }
  }
  * keys(low, high) {
    const [from, to] = [low, high].map((v) => v.map((x) => Math.floor(x / this.size)));
    for (let x = from[0]; x <= to[0]; x++) for (let y = from[1]; y <= to[1]; y++) for (let z = from[2]; z <= to[2]; z++) yield `${x},${y},${z}`;
  }
  near(low, high) { const found = new Set(); for (const key of this.keys(low, high)) for (const i of this.cells.get(key) ?? []) found.add(i); return found; }
}
/** Where the edge from corner `p` to corner `q` of one triangle goes through another one, or null. */
const pierces = (a, p, q, b, j) => {
  const [e1, e2, d, s] = [[0, 1, 2].map((k) => b[j + 3 + k] - b[j + k]), [0, 1, 2].map((k) => b[j + 6 + k] - b[j + k]), [0, 1, 2].map((k) => a[q + k] - a[p + k]), [0, 1, 2].map((k) => a[p + k] - b[j + k])];
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const h = cross(d, e2), det = dot(e1, h);
  if (Math.abs(det) < 1e-18) return null;
  const u = dot(s, h) / det, w = cross(s, e1), v = dot(d, w) / det, t = dot(e2, w) / det;
  return u >= 0 && v >= 0 && u + v <= 1 && t >= 0 && t <= 1 ? new THREE.Vector3(...d).multiplyScalar(t).add(new THREE.Vector3(a[p], a[p + 1], a[p + 2])) : null;
};
/** Where triangles of a list and of a grid go through each other: one place for each pair. */
const crossings = (list, cells) => {
  const places = [];
  for (let i = 0; i < list.length; i += 9) for (const j of cells.near(...boundsAt(list, i))) {
    let at = null;
    for (let e = 0; e < 3 && !at; e++) { const [p, q] = [e * 3, ((e + 1) % 3) * 3]; at = pierces(list, i + p, i + q, cells.list, j) ?? pierces(cells.list, j + p, j + q, list, i); }
    if (at) places.push(at);
  }
  return places;
};
/** The bone on which each vertex hangs the most, without its side. */
const strongest = new WeakMap();
const boneNamesOf = (mesh) => {
  let names = strongest.get(mesh.geometry);
  if (!names) {
    const { skinIndex, skinWeight } = mesh.geometry.attributes;
    names = Array.from({ length: skinIndex.count }, (_, i) => {
      let best = 0;
      for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
      return mesh.skeleton.bones[skinIndex.getComponent(i, best)].name.replace(/[LR]$/, '');
    });
    strongest.set(mesh.geometry, names);
  }
  return names;
};

const scope = createHeroAssetScope();
const templates = {};
for (const tier of TIERS) for (const name of [...PEOPLE, 'hero_pilgrim_man_sculpt']) templates[`${tier}/${name}`] = await scope.load(name, tier);
/** One person as the scenes have him: through the manager, with his dyes, his shoes and his hem. */
const wear = async (asset, tier, { root = new THREE.Group(), ...more } = {}) => {
  const manager = createSculptedHeroHumanManager({ tintCloth: applySafeClothTint });
  manager.register({ root, asset, pose: heroHumanPose(), ...more });
  manager.setQuality(tier === 'hd' ? 'ultra' : 'high');
  for (let i = 0; i < 2000 && !manager.isRigged(root); i++) await pause();
  assert.ok(manager.isRigged(root), `${asset} does not come on ${tier}`);
  const [sculpt] = sculptsIn(root);
  return { manager, root, sculpt, meshes: Object.fromEntries(all(sculpt, (o) => o.isSkinnedMesh).map((m) => [partOf(m), m])) };
};
const POSES = [
  ['stands', { mode: 'idle' }], ['walks', { speed: 0.7 }], ['walks fast', { speed: 1.3 }], ['bows', { mode: 'prayer_bow' }], ['leans on', { mode: 'semichah' }], ['holds up', { mode: 'avodah_hold' }],
  ['reaches', { right: [-0.2, 1.42, 0.42, 'up'], left: [0.2, 1.42, 0.42, 'up'] }], ['bends to the ground', { bend: 0.6, right: [-0.15, 0.62, 0.6, 'down'], left: [0.15, 0.62, 0.6, 'down'] }],
];
/** Every person of a file in every pose, at a few moments of each. */
const inPoses = (asset, tier, look, phases = [0.7]) => {
  for (const phase of phases) {
    const root = cloneSkinned(templates[`${tier}/${asset}`]), gait = createHumanGait(root, { phase, roll: asset === WOMAN ? 0.1 : 1 });
    root.updateMatrixWorld(true);
    const meshes = Object.fromEntries(all(root, (o) => o.isSkinnedMesh).map((m) => [partOf(m), m]));
    const rest = Object.fromEntries(Object.entries(meshes).map(([part, m]) => [part, drawnAt(m)]));
    for (const [pose, { mode = 'auto', speed = 0, bend = 0, right, left }] of POSES) {
      gait.reset();
      gait.posture(0, bend);
      for (const [side, p] of [['right', right], ['left', left]]) gait.reach(side, p ? new THREE.Vector3(...p) : null, p?.[3]);
      let clock = 0;
      const run = (seconds) => { for (const end = clock + seconds; clock < end; clock += 1 / 30) gait.update(clock, 1 / 30, speed, mode); };
      run(2);
      for (let i = 0; i < (speed ? 5 : 1); i++) { run(0.23); root.updateMatrixWorld(true); look({ root, meshes, rest, where: `${asset} ${tier}, ${pose} ${i + 1}` }); }
    }
  }
};

/** The JSON of a GLB, and a way to its pictures. */
const readGlb = (file) => {
  const data = fs.readFileSync(file);
  assert.equal(data.readUInt32LE(0), 0x46546c67, `${file}: not a glTF binary`);
  const long = data.readUInt32LE(12), gltf = JSON.parse(data.toString('utf8', 20, 20 + long));
  const imageOf = ({ index }) => {
    const { source, extensions } = gltf.textures[index], view = gltf.bufferViews[gltf.images[extensions?.EXT_texture_webp?.source ?? source].bufferView], from = 28 + long + (view.byteOffset ?? 0);
    return data.subarray(from, from + view.byteLength);
  };
  return { gltf, imageOf, bytes: data.length };
};

// ---------------------------------------------------------------------------
console.log('1. Files');
// ---------------------------------------------------------------------------

await check('files: GPL-3.0-or-later masters and two tiers each, within the budgets, packed, and lite smaller than hd', () => {
  const notes = [];
  for (const name of PEOPLE) {
    assert.match(readGlb(`assets-src/models/${name}.glb`).gltf.asset.copyright, /GPL-3\.0-or-later/, `${name}: the master has no licence`);
    const own = {};
    for (const tier of TIERS) {
      const { gltf, bytes } = readGlb(`public/models/${tier}/${name}.glb`), where = `${tier}/${name}`;
      assert.ok(JSON.stringify(gltf.asset).includes(GPL), `${where} has no licence`);
      assert.ok(gltf.extensionsRequired.includes('EXT_meshopt_compression'), `${where} is not packed`);
      const primitives = gltf.meshes.flatMap((m) => m.primitives);
      assert.ok(primitives.every((p) => p.indices !== undefined), `${where} has a mesh without an index`);
      const tris = primitives.reduce((sum, p) => sum + gltf.accessors[p.indices].count / 3, 0);
      assert.ok(tris <= BUDGET[tier].tris && tris > 3000, `${where}: ${tris} triangles`);
      assert.ok(bytes <= BUDGET[tier].bytes, `${where}: ${bytes} bytes`);
      own[tier] = tris;
      notes.push(`${tier} ${name.split('_')[2]} ${tris} tris ${(bytes / 1000).toFixed(0)} kB`);
    }
    assert.ok(own.lite < own.hd * 0.8, `${name}: lite is hardly smaller than hd`);
  }
  return notes.join(', ');
});

await check('files: opaque one-sided materials, each with a colour, a normal and a roughness map', () => {
  let count = 0;
  for (const name of PEOPLE) for (const tier of TIERS) for (const m of readGlb(`public/models/${tier}/${name}.glb`).gltf.materials) {
    const where = `${tier}/${name}: ${m.name}`;
    count++;
    assert.ok(!m.doubleSided, `${where} is two-sided`);
    assert.equal(m.alphaMode ?? 'OPAQUE', 'OPAQUE', where);
    assert.ok(m.pbrMetallicRoughness.baseColorTexture && m.pbrMetallicRoughness.metallicRoughnessTexture && m.normalTexture && m.occlusionTexture, `${where} has no full set of maps`);
  }
  return `${count} materials`;
});

await check('files: the same twenty bones as the people of the Second Temple, in the same places by size, with four weights that make one', () => {
  const bones = (root) => { root.updateMatrixWorld(true); return all(root, (o) => o.isBone).map((o) => ({ name: o.name, parent: o.parent.isBone ? o.parent.name : null, at: placeOf(o) })); };
  for (const tier of TIERS) {
    const model = bones(templates[`${tier}/hero_pilgrim_man_sculpt`]);
    for (const name of PEOPLE) {
      const root = templates[`${tier}/${name}`], own = bones(root);
      assert.equal(own.length, 20, `${name}: ${own.length} bones`);
      const scale = own.find((b) => b.name === 'head').at.y / model.find((b) => b.name === 'head').at.y;
      for (const bone of model) {
        const same = own.find((b) => b.name === bone.name);
        assert.equal(same?.parent, bone.parent, `${name}: ${bone.name}`);
        assert.ok(same.at.distanceTo(bone.at.clone().multiplyScalar(scale)) < 0.002, `${name}: ${bone.name} is in another place`);
      }
      for (const mesh of all(root, (o) => o.isSkinnedMesh)) {
        const { skinWeight } = mesh.geometry.attributes;
        for (let i = 0; i < skinWeight.count; i++) assert.ok(Math.abs([0, 1, 2, 3].reduce((sum, k) => sum + skinWeight.getComponent(i, k), 0) - 1) < 0.012, `${tier}/${mesh.name}: the weights of vertex ${i}`);
      }
    }
  }
});

await check('files: no face looks inward: the normals of a face go with its winding, but for the one row where a hem turns in', () => {
  let faces = 0, most = 0;
  const [a, b, c, n, w] = Array.from({ length: 5 }, () => new THREE.Vector3());
  for (const tier of TIERS) for (const name of PEOPLE) for (const mesh of all(templates[`${tier}/${name}`], (o) => o.isSkinnedMesh)) {
    const { index, attributes: { position, normal } } = mesh.geometry;
    let turned = 0, whole = 0;
    for (let i = 0; i < index.count; i += 3) {
      const ids = [0, 1, 2].map((k) => index.getX(i + k));
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(position, ids[k]));
      n.set(0, 0, 0);
      for (const id of ids) n.add(w.fromBufferAttribute(normal, id));
      w.subVectors(b, a).cross(c.sub(a));
      faces++;
      whole += w.length();
      if (w.dot(n) < 0) turned += w.length();
    }
    most = Math.max(most, turned / whole);
    assert.ok(turned / whole < 0.04, `${tier}/${mesh.name}: ${(100 * turned / whole).toFixed(1)} % is turned against its normals`);
  }
  return `${faces} faces; at most ${(100 * most).toFixed(1)} % of a part, at the turned-in edge of its hem`;
});

/** Linear light of a colour of a picture. */
const linear = (byte) => { const x = byte / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
/** The mean colour of a part of a person as it is painted, times the factor of its material. */
const paintedAt = async (name, tier, part, where) => {
  const { gltf, imageOf } = readGlb(`public/models/${tier}/${name}.glb`), mesh = all(templates[`${tier}/${name}`], (o) => o.isSkinnedMesh && partOf(o) === part)[0];
  assert.ok(mesh, `${name} has no ${part}`);
  const { data, info } = await sharp(imageOf(gltf.materials[0].pbrMetallicRoughness.baseColorTexture)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { index, attributes: { uv } } = mesh.geometry, { map, color } = mesh.material, places = drawnAt(mesh), sum = [0, 0, 0], at = new THREE.Vector2(), p = new THREE.Vector3();
  let count = 0;
  map.updateMatrix();
  for (let i = 0; i < index.count; i += 3) for (const share of [[1 / 3, 1 / 3, 1 / 3], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]]) {
    p.set(0, 0, 0);
    at.set(0, 0);
    share.forEach((k, corner) => { const id = index.getX(i + corner); p.addScaledVector(places[id], k); at.x += uv.getX(id) * k; at.y += uv.getY(id) * k; });
    if (!where(p)) continue;
    at.applyMatrix3(map.matrix);
    const [x, y] = [at.x * info.width, at.y * info.height].map((v, k) => Math.min([info.width, info.height][k] - 1, Math.max(0, Math.floor(v))));
    for (let k = 0; k < 3; k++) sum[k] += linear(data[(y * info.width + x) * info.channels + k]);
    count++;
  }
  assert.ok(count > 20, `${name}: only ${count} places on ${part}`);
  return { rgb: sum.map((v, k) => (v / count) * color.toArray()[k]) };
};
const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

await check('files: a dark suit, a white shirt, a black kippah, white tzitzis, and a woman in a plain dark dress with dark stockings', async () => {
  const notes = [];
  for (const tier of TIERS) {
    const light = async (name, part, where = () => true) => luminance((await paintedAt(name, tier, part, where)).rgb);
    const suit = await light(MAN, 'cloth'), trousers = await light(MAN, 'trousers'), shirt = await light(MAN, 'shirt', (p) => p.y > 1.15 && p.y < 1.4 && Math.abs(p.x) < 0.06);
    const kippah = await light(MAN, 'shirt', (p) => p.y > 1.66), strings = await light(MAN, 'shirt', (p) => p.y < 0.8 && Math.abs(p.x) < 0.2 && p.y > 0.4), dress = await light(WOMAN, 'cloth'), stocking = await light(WOMAN, 'stocking');
    assert.ok(suit < 0.06 && trousers < 0.06, `${tier}: the suit is light, ${suit.toFixed(3)} and ${trousers.toFixed(3)}`);
    assert.ok(shirt > 0.6, `${tier}: the shirt is grey, ${shirt.toFixed(3)}`);
    assert.ok(kippah < 0.03, `${tier}: the kippah is not black, ${kippah.toFixed(3)}`);
    assert.ok(strings > 0.35, `${tier}: the tzitzis are dark, ${strings.toFixed(3)}`);
    assert.ok(dress < 0.08 && stocking < 0.05, `${tier}: dress ${dress.toFixed(3)}, stockings ${stocking.toFixed(3)}`);
    notes.push(`${tier}: suit ${suit.toFixed(3)}, shirt ${shirt.toFixed(2)}, kippah ${kippah.toFixed(3)}, tzitzis ${strings.toFixed(2)}, stockings ${stocking.toFixed(3)}`);
  }
  return notes.join('; ');
});

// ---------------------------------------------------------------------------
console.log('2. Dress');
// ---------------------------------------------------------------------------

const REGION = { head: 'face', neck: 'face', chest: 'body', spine: 'body', pelvis: 'body', root: 'body', shoulder: 'body', upperArm: 'arm', forearm: 'arm', hand: 'hand', thigh: 'leg', shin: 'leg', foot: 'foot' };
const VIEWS = [0, 0.45, 1.05].flatMap((up, k) => Array.from({ length: k === 2 ? 6 : 12 }, (_, i) => [(i / (k === 2 ? 6 : 12)) * Math.PI * 2 + 0.1, up]));
/**
 * What an eye sees of a person from all sides: the area in cm² of each part, by region of the body, in the view that shows the most of it. Every triangle
 * is drawn into a picture with a depth, 4 mm to a point, and its back is not drawn, as on the graphics card. `highest` is how high above the ground each is seen.
 */
const DOT = 0.004;
const seenFrom = (root, zoneOf = (region) => region) => {
  const faces = [], bone = (name) => placeOf(root.getObjectByName(name)), joints = { hands: [bone('handL'), bone('handR')], neck: bone('neck') };
  for (const mesh of all(root, (o) => o.isMesh && seen(o))) {
    const places = drawnAt(mesh), names = mesh.isSkinnedMesh ? boneNamesOf(mesh) : null, { index } = mesh.geometry;
    for (let i = 0; i < index.count; i += 3) {
      const ids = [0, 1, 2].map((k) => index.getX(i + k));
      faces.push({ corners: ids.map((id) => places[id]), key: names ? `${partOf(mesh)}:${zoneOf(REGION[names[ids[0]]], ids.map((id) => places[id]), joints)}` : mesh.name });
    }
  }
  const box = boxOf(faces.flatMap((f) => f.corners)), middle = box.getCenter(new THREE.Vector3()), ground = placeOf(root).y;
  const half = box.getSize(new THREE.Vector3()).length() / 2, size = Math.ceil((half * 2) / DOT) + 2;
  const most = {}, highest = {};
  const [right, up, to] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], p = new THREE.Vector3();
  for (const [turn, rise] of VIEWS) {
    to.set(Math.sin(turn) * Math.cos(rise), Math.sin(rise), Math.cos(turn) * Math.cos(rise));
    right.set(Math.cos(turn), 0, -Math.sin(turn));
    up.crossVectors(to, right);
    const depth = new Float32Array(size * size).fill(-Infinity), owner = new Int32Array(size * size).fill(-1);
    faces.forEach(({ corners }, f) => {
      const [a, b, c] = corners.map((v) => { p.subVectors(v, middle); return [(p.dot(right) + half) / DOT, (p.dot(up) + half) / DOT, p.dot(to)]; });
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if (area <= 1e-9) return;
      for (let y = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))); y <= Math.max(a[1], b[1], c[1]); y++) for (let x = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))); x <= Math.max(a[0], b[0], c[0]); x++) {
        const v = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / area, w = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area;
        if (v < 0 || w < 0 || v + w > 1) continue;
        const d = a[2] + v * (b[2] - a[2]) + w * (c[2] - a[2]), at = y * size + x;
        if (d > depth[at]) { depth[at] = d; owner[at] = f; }
      }
    });
    const now = {};
    for (const f of owner) if (f >= 0) { const { key, corners } = faces[f]; now[key] = (now[key] ?? 0) + DOT * DOT * 1e4; highest[key] = Math.max(highest[key] ?? 0, Math.max(...corners.map((v) => v.y)) - ground); }
    for (const [key, area] of Object.entries(now)) most[key] = Math.max(most[key] ?? 0, area);
  }
  return { most, highest };
};

for (const tier of TIERS) await check(`dress: ${tier}: of the woman one sees face, hands and cloth, and never an arm, the body, a leg or a foot, in every pose from every side`, () => {
  let looks = 0, stocking = 0;
  inPoses(WOMAN, tier, ({ root, where }) => {
    const { most } = seenFrom(root);
    looks++;
    assert.ok(most['skin:face'] > 60 && most['skin:hand'] > 20 && most['cloth:leg'] + (most['cloth:body'] ?? 0) > 1000, `${where}: the picture shows nobody: ${JSON.stringify(most)}`);
    for (const region of ['arm', 'body', 'leg', 'foot']) assert.ok((most[`skin:${region}`] ?? 0) < 0.35, `${where}: ${most[`skin:${region}`]?.toFixed(1)} cm² of bare ${region}`);
    stocking = Math.max(stocking, most['stocking:leg'] ?? 0);
    assert.ok((most['stocking:leg'] ?? 0) < 25, `${where}: ${most['stocking:leg']?.toFixed(0)} cm² of the leg, in its stocking`);
    assert.ok(!Object.keys(most).some((key) => /^hair/.test(key)), `${where}: her hair is seen`);
  });
  return `${looks} moments, ${VIEWS.length} views each; no bare skin but face and hands; at most ${stocking.toFixed(0)} cm² of a stocking above the foot`;
});

/** At a cuff one sees the wrist, and in an open collar the throat. All that lies farther in is arm and body. */
const atEdges = (region, corners, { hands, neck }) => {
  const middle = new THREE.Vector3().addVectors(corners[0], corners[1]).add(corners[2]).divideScalar(3);
  return region === 'arm' && hands.some((hand) => middle.distanceTo(hand) < 0.07) ? 'wrist' : region === 'body' && middle.distanceTo(neck) < 0.09 ? 'throat' : region;
};
for (const tier of TIERS) await check(`dress: ${tier}: of the man one sees the wrist at the cuff and the throat in the collar, no more of arm and body, and his legs only below the trousers`, () => {
  let looks = 0, ankle = 0, wrist = 0, throat = 0;
  inPoses(MAN, tier, ({ root, where }) => {
    const { most } = seenFrom(root, atEdges);
    looks++;
    assert.ok(most['skin:face'] > 60 && most['skin:hand'] > 20 && most['skin:foot'] > 20 && most['shirt:body'] > 40 && most['shirt:face'] > 40, `${where}: ${JSON.stringify(most)}`);
    for (const region of ['arm', 'body']) assert.ok((most[`skin:${region}`] ?? 0) < 0.35, `${where}: ${most[`skin:${region}`]?.toFixed(1)} cm² of bare ${region}`);
    [wrist, throat] = [Math.max(wrist, most['skin:wrist'] ?? 0), Math.max(throat, most['skin:throat'] ?? 0)];
    assert.ok(wrist < 6 && throat < 15, `${where}: ${wrist.toFixed(1)} cm² of the wrists, ${throat.toFixed(1)} cm² of the throat`);
    ankle = Math.max(ankle, most['skin:leg'] ?? 0);
    assert.ok((most['skin:leg'] ?? 0) < 30, `${where}: ${most['skin:leg'].toFixed(0)} cm² of bare leg`);
  });
  return `${looks} moments; at most ${wrist.toFixed(0)} cm² of the wrists, ${throat.toFixed(0)} cm² of the throat and ${ankle.toFixed(0)} cm² of the ankles`;
});

await check('dress: the dress of the woman is loose, has no belt, and reaches the ground. His tzitzis hang below the jacket at both sides', () => {
  const notes = [];
  for (const tier of TIERS) {
    const root = templates[`${tier}/${WOMAN}`];
    const cloth = drawnAt(all(root, (o) => partOf(o) === 'cloth')[0]).filter((p, i) => !/arm|hand/i.test(boneNamesOf(all(root, (o) => partOf(o) === 'cloth')[0])[i]));
    const wide = (y) => { const near = cloth.filter((p) => Math.abs(p.y - y) < 0.05); assert.ok(near.length > 8); const { x, z } = boxOf(near).getSize(new THREE.Vector3()); return Math.PI * Math.sqrt(((x / 2) ** 2 + (z / 2) ** 2) / 2) * 2; };
    // From the chest to the ground it only gets wider: nothing draws it in at the waist or the hips.
    const girth = [1.2, 1.1, 1.0, 0.9, 0.8, 0.7, 0.5, 0.3, 0.1].map(wide);
    for (let i = 1; i < girth.length; i++) assert.ok(girth[i] > girth[i - 1] * 0.985, `${tier}: the dress is drawn in below the chest: ${girth.map((g) => g.toFixed(2)).join(' ')}`);
    assert.ok(girth.at(-1) > girth[0] * 1.5, `${tier}: the skirt is narrow`);
    const hem = Math.min(...cloth.map((p) => p.y));
    assert.ok(hem < 0.02, `${tier}: the hem is ${mm(hem)} above the ground`);
    const man = templates[`${tier}/${MAN}`], [jacket, shirt] = ['cloth', 'shirt'].map((part) => all(man, (o) => partOf(o) === part)[0]);
    const low = Math.min(...drawnAt(jacket).filter((p) => Math.abs(p.x) < 0.2).map((p) => p.y));
    for (const side of [-1, 1]) for (const face of [-1, 1]) {
      const strings = drawnAt(shirt).filter((p) => p.y < low && p.x * side > 0.1 && Math.abs(p.x) < 0.22 && p.z * face > 0.01);
      assert.ok(strings.length > 10 && low - Math.min(...strings.map((p) => p.y)) > 0.15, `${tier}: no tzitzis at x ${side}, z ${face}`);
    }
    notes.push(`${tier}: girth ${girth[0].toFixed(2)} to ${girth.at(-1).toFixed(2)} m, hem at ${mm(hem)}`);
  }
  return notes.join('; ');
});

// ---------------------------------------------------------------------------
console.log('3. Cloth');
// ---------------------------------------------------------------------------

const ofArm = (b) => /^(?:hand|forearm|upperArm)$/.test(b);
const LAYERS = {
  [MAN]: [
    ['leg through trousers', ['trousers', () => true], ['skin', (p, b) => /shin|foot|thigh/.test(b)]], ['trousers through jacket', ['cloth', (p, b) => !ofArm(b)], ['trousers', () => true]],
    ['shirt through jacket', ['cloth', (p, b) => !ofArm(b)], ['shirt', (p, b) => p.y > 0.9 && p.y < 1.46 && !ofArm(b)]], ['tzitzis through jacket', ['cloth', (p, b) => !ofArm(b)], ['shirt', (p) => p.y < 0.86 && Math.abs(p.x) < 0.2]],
    ['tzitzis through trousers', ['trousers', () => true], ['shirt', (p) => p.y < 0.86 && Math.abs(p.x) < 0.2]], ['cuff through sleeve', ['cloth', (p, b) => ofArm(b)], ['shirt', (p, b) => ofArm(b)]],
  ],
  [WOMAN]: [['leg through dress', ['cloth', (p, b) => !ofArm(b)], ['stocking', () => true]], ['foot through dress', ['cloth', (p, b) => !ofArm(b)], ['skin', (p, b) => /shin|foot|thigh/.test(b)]]],
};
for (const name of PEOPLE) for (const tier of TIERS) await check(`cloth: ${tier}/${name}: no layer goes through another one, standing, walking, bowing and with the hands up`, () => {
  let looks = 0;
  const compared = {};
  inPoses(name, tier, ({ meshes, rest, where }) => {
    looks++;
    const places = Object.fromEntries(Object.entries(meshes).map(([part, m]) => [part, drawnAt(m)]));
    const pick = ([part, wanted]) => trianglesOf(meshes[part], { places: places[part], wanted: (i) => wanted(rest[part][i], boneNamesOf(meshes[part])[i]) });
    for (const [what, outer, inner] of LAYERS[name]) {
      const [cloth, under] = [pick(outer), pick(inner)];
      compared[what] = Math.max(compared[what] ?? 0, Math.min(cloth.length, under.length) / 9);
      const into = crossings(under, new Cells(cloth));
      assert.equal(into.length, 0, `${where}: ${what}, ${into.length} times, first at ${into[0] && show(into[0])}`);
    }
  }, [0.7, 3]);
  // The model of the woman ends at the stocking: she has no bare foot that could come through.
  const empty = Object.entries(compared).filter(([, n]) => !n).map(([what]) => what);
  assert.deepEqual(empty, name === WOMAN ? ['foot through dress'] : [], 'a layer with nothing in it');
  return `${looks} moments, ${LAYERS[name].length} pairs`;
});

await check('cloth: a dye takes the place of the dark cloth on jacket and trousers alike, the tichel has its own, and shirt, skin and the next person keep theirs', async () => {
  const dyed = await wear(MAN, 'lite', { cloth: 0x4a3f3a }), next = await wear(MAN, 'lite'), her = await wear(WOMAN, 'lite', { cloth: 0x5e2234, scarf: 0xded2bc });
  const drawn = (mesh) => { const { color } = mesh.geometry.attributes, c = mesh.material.color.clone(); return mesh.material.vertexColors && color ? c.multiply(new THREE.Color().fromBufferAttribute(color, 7)) : c; };
  const near = (mesh, hex, what) => { const [a, b] = [drawn(mesh), new THREE.Color(hex)]; assert.ok(Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) < 0.004, `${what}: #${a.getHexString()} for #${b.getHexString()}`); };
  near(dyed.meshes.cloth, 0x4a3f3a, 'jacket'); near(dyed.meshes.trousers, 0x4a3f3a, 'trousers');
  near(her.meshes.cloth, 0x5e2234, 'dress'); near(her.meshes.scarf, 0xded2bc, 'tichel');
  for (const part of ['shirt', 'skin', 'hair']) near(dyed.meshes[part], 0xffffff, part);
  assert.ok(luminance(drawn(next.meshes.cloth).toArray()) < 0.06 && drawn(next.meshes.cloth).equals(drawn(next.meshes.trousers)), 'without a dye the suit is not dark, or is of two colours');
  assert.notEqual(dyed.meshes.cloth.material, next.meshes.cloth.material);
  for (const { manager } of [dyed, next, her]) manager.dispose();
});

/**
 * The edges of the lowest half metre of a skirt, and how long each is at rest. The positions in a file are packed: they stand upright and in metres
 * only after the matrix that puts them on the bones, and that of the pelvis serves for all of the skirt.
 */
const skirts = new Map();
const skirtOf = (cloth) => {
  const { index, attributes: { position } } = cloth.geometry;
  if (!skirts.has(position)) {
    const { bones, boneInverses } = cloth.skeleton, model = templates[`lite/${WOMAN}`];
    model.updateMatrixWorld(true);
    const rest = model.getObjectByName('pelvis').matrixWorld.clone().multiply(boneInverses[bones.findIndex(({ name }) => name === 'pelvis')]).multiply(cloth.bindMatrix);
    const at = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(rest)), { min, max } = boxOf(at), edges = new Map();
    assert.ok(Math.abs(min.y) < 0.05 && max.y > 1.3 && max.y < 1.6, `the dress goes from ${mm(min.y)} to ${mm(max.y)} at rest: its frame is wrong`);
    for (let i = 0; i < index.count; i += 3) for (let k = 0; k < 3; k++) {
      const [a, b] = [index.getX(i + k), index.getX(i + (k + 1) % 3)], length = at[a].distanceTo(at[b]);
      if (at[a].y < min.y + 0.5 && at[b].y < min.y + 0.5 && length > 0.004) edges.set(`${Math.min(a, b)},${Math.max(a, b)}`, [a, b, length]);
    }
    assert.ok(edges.size > 100);
    skirts.set(position, [...edges.values()]);
  }
  return skirts.get(position);
};

/** The drawn skin and stocking of each foot that is outside its shoe, below its rim. A place is inside a closed skin when a ray from it goes out an odd number of times. */
const outOfShoes = (sculpt) => {
  const ray = new THREE.Raycaster(), both = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), way = new THREE.Vector3(0.31, 0.93, 0.2).normalize(), out = [];
  let shoes = 0;
  sculpt.updateMatrixWorld(true);
  for (const shoe of all(sculpt, (o) => o.name === 'shoe')) {
    shoes++;
    shoe.geometry.computeBoundingBox();
    const { min, max } = shoe.geometry.boundingBox, leather = new THREE.Mesh(shoe.geometry, both), back = shoe.matrixWorld.clone().invert();
    for (const mesh of all(sculpt, (o) => o.isSkinnedMesh && /^(?:skin|stocking)$/.test(partOf(o)))) {
      const names = boneNamesOf(mesh), side = shoe.parent.name.at(-1), { skinIndex, skinWeight } = mesh.geometry.attributes, foot = mesh.skeleton.bones.findIndex((b) => b.name === `foot${side}`);
      const list = trianglesOf(mesh, { wanted: (i) => /foot|shin/.test(names[i]) && [0, 1, 2, 3].some((k) => skinIndex.getComponent(i, k) === foot && skinWeight.getComponent(i, k) > 0.05) });
      for (let i = 0; i < list.length; i += 9) {
        const q = new THREE.Vector3(list[i] + list[i + 3] + list[i + 6], list[i + 1] + list[i + 4] + list[i + 7], list[i + 2] + list[i + 5] + list[i + 8]).divideScalar(3).applyMatrix4(back);
        if (q.y > max.y - ((max.z - q.z) / (max.z - min.z) < 0.44 ? 0 : 0.035)) continue;
        if (ray.set(q, way), ray.intersectObject(leather, false).length % 2 === 0) out.push(q);
      }
    }
  }
  return { shoes, out };
};

for (const [name, color] of [[MAN, 0x17171b], [WOMAN, 0x25222a]]) await check(`cloth: ${name}: closed dark shoes for the street: no foot comes out of one, none goes through the hem, and barefoot without them`, async () => {
  let looks = 0;
  for (const tier of TIERS) {
    const root = new THREE.Group(), { manager, sculpt, meshes } = await wear(name, tier, { root, shoes: color, ...(name === WOMAN ? { hem: () => 0, ground: () => 0 } : {}) });
    let clock = 0;
    for (const speed of [0, 0.7, 1.3]) for (let frame = 0; frame < 90; frame++) {
      root.position.z += speed / 30;
      manager.update(clock += 1 / 30, 1 / 30);
      if (frame < 20 || frame % (speed ? 6 : 30)) continue;
      looks++;
      const where = `${tier} at ${speed} m/s, ${clock.toFixed(2)} s`, { shoes, out } = outOfShoes(sculpt);
      assert.equal(shoes, 2, `${where}: ${shoes} shoes`);
      assert.equal(out.length, 0, `${where}: the foot is out of the shoe at ${out[0] && show(out[0])}`);
      const pair = all(sculpt, (o) => o.name === 'shoe'), lowest = Math.min(...pair.flatMap((o) => drawnAt(o)).map((p) => p.y));
      assert.ok(lowest > -0.002 && lowest < 0.006, `${where}: the lower shoe is at ${mm(lowest)}`);
      const { most } = seenFrom(root);
      // At the rim of the shoe of a man, under his trousers, a little of the skin may be seen. Of her there is nothing.
      for (const region of ['leg', 'foot']) assert.ok((most[`skin:${region}`] ?? 0) < (name === MAN ? 2 : 0.35), `${where}: ${most[`skin:${region}`]?.toFixed(1)} cm² of a bare ${region} above the shoe`);
      if (name === WOMAN) {
        const into = crossings(pair.flatMap((o) => trianglesOf(o)), new Cells(trianglesOf(meshes.cloth)));
        assert.equal(into.length, 0, `${where}: a shoe goes through the dress ${into.length} times`);
        const cloth = drawnAt(meshes.cloth);
        for (const [a, b, length] of skirtOf(meshes.cloth)) assert.ok(cloth[a].distanceTo(cloth[b]) / length <= 1.35, `${where}: an edge of the skirt is ${(cloth[a].distanceTo(cloth[b]) / length).toFixed(2)} times as long as at rest`);
      }
    }
    for (const shoe of all(sculpt, (o) => o.name === 'shoe')) assert.ok(luminance(shoe.material.color.toArray()) < 0.03, 'light shoes');
    manager.dispose();
    const bare = await wear(name, tier);
    assert.equal(all(bare.sculpt, (o) => /shoe|sandal/.test(o.name)).length, 0, `${tier}: shoes that nobody asked for`);
    const foot = Math.min(...all(bare.sculpt, (o) => o.isSkinnedMesh && /^(?:skin|stocking)$/.test(partOf(o))).flatMap((m) => drawnAt(m)).map((p) => p.y));
    assert.ok(Math.abs(foot) < 0.003, `${tier}: the bare sole is at ${mm(foot)}`);
    bare.manager.dispose();
  }
  return `${looks} moments`;
});

// ---------------------------------------------------------------------------
console.log('4. Festivals');
// ---------------------------------------------------------------------------

// From here on the scenes load the files themselves. While this suite still held them, nothing would be asked for and nothing given back.
scope.releaseAll();
const { FESTIVAL_EVENTS, getEventForEra } = await load('data/events');
const { buildFestivalStaging } = await load('builders/festivalStaging');
const { kedushahZoneAt } = await load('data/kedushahZones');
const festival = (quality = 'high') => {
  const staging = buildFestivalStaging(library, new THREE.Group());
  let time = 0;
  const tick = async (rounds) => { for (let i = 0; i < rounds; i++) { await pause(); staging.update(time += 1 / 30); } };
  /** Until as many sculpts as have a place in this stage are here. A stage without any has none to wait for. */
  const settle = async (rounds = 400) => {
    const places = () => all(staging.group, (o) => /, sculpted \d+$/.test(o.name) && seen(o.parent));
    await tick(2);
    for (let i = 0; i < rounds && places().some((o) => !sculptsIn(o).length); i++) await tick(1);
    await tick(6);
    staging.group.updateMatrixWorld(true);
  };
  const change = (next) => { setQuality(next); staging.setQuality(next); staging.update(time += 1 / 30); };
  change(quality);
  return { staging, settle, tick, change, group: staging.group, open: (event, stage, era = 'bayis_shlishi') => staging.setStage(event, stage, era) };
};
const civilians = (f) => sculptsIn(f.group).filter((s) => /, sculpted \d+$/.test(s.parent.name));

for (const quality of ['high', 'ultra']) await check(`festivals: ${quality}: in all scenes of the Third House: dress of our time, four of a crowd, grown people, and shoes exactly outside Har HaBayis`, async () => {
  const f = festival(quality), count = { stages: 0, men: 0, women: 0, city: 0, mount: 0 };
  for (const { id } of FESTIVAL_EVENTS) for (const stage of getEventForEra(id, 'bayis_shlishi').stages) {
    f.open(id, stage.id);
    await f.settle();
    const people = civilians(f), crowds = new Map();
    if (people.length) count.stages++;
    assert.ok(!sculptsIn(f.group).some((s) => /pilgrim/.test(s.name)), `${id}/${stage.id}: a tunic of the Second Temple in the days of the Third`);
    for (const s of people) {
      const at = placeOf(s.parent), where = `${quality}, ${id}/${stage.id}: ${s.parent.name} ${show(at)}`, { id: zone, level } = kedushahZoneAt('bayis_shlishi', at.x / AMAH, at.z / AMAH);
      const name = s.parent.name.replace(/, sculpted.*/, ''), woman = s.name.endsWith(WOMAN), shoes = all(s, (o) => o.name === 'shoe').length;
      crowds.set(name, (crowds.get(name) ?? 0) + 1);
      assert.ok(PEOPLE.some((p) => s.name.endsWith(p)), `${where} is ${s.name}`);
      assert.ok(level < 7, `${where}: a civilian in ${zone}`);
      if (woman) assert.ok(level < 6, `${where}: a woman in ${zone}`);
      assert.equal(shoes, level >= 3 ? 0 : 2, `${where}: ${shoes} shoes in ${zone} (Berachos 9:5)`);
      const tall = boxOf(all(s, (o) => o.isSkinnedMesh).flatMap((m) => drawnAt(m)));
      assert.ok(tall.max.y - at.y > 1.45, `${where}: a child of ${(tall.max.y - at.y).toFixed(2)} m`);
      assert.ok(Math.abs(tall.min.y - at.y) < 0.02 || shoes, `${where}: the feet are ${mm(tall.min.y - at.y)} from the ground`);
      if (woman) {
        const stocking = all(s, (o) => o.isSkinnedMesh && partOf(o) === 'stocking');
        assert.ok(stocking.length === 1 && luminance(stocking[0].material.color.toArray()) > 0, `${where}: no stockings`);
      }
      count[woman ? 'women' : 'men']++;
      count[level >= 3 ? 'mount' : 'city']++;
    }
    for (const [name, n] of crowds) assert.ok(n <= 4, `${id}/${stage.id}: ${n} of ${name}`);
  }
  f.staging.dispose();
  assert.ok(count.men > 5 && count.women > 5 && count.mount > 5 && count.city > 0, `too few to prove anything: ${JSON.stringify(count)}`);
  return `${count.stages} scenes with sculpts: ${count.men} men, ${count.women} women; ${count.mount} on Har HaBayis without shoes, ${count.city} in the city with them`;
});

await check('festivals: the other eras keep their own dress, and low and medium ask for no file', async () => {
  const f = festival('high');
  for (const era of ['bayis_sheni', 'bayis_rishon']) {
    f.open('sukkos', 'sukkos_shiloach_drawing', era);
    await f.settle();
    assert.ok(!sculptsIn(f.group).some((s) => /shlishi/.test(s.name)), `${era}: a suit of our time`);
    if (era === 'bayis_sheni') assert.ok(civilians(f).length > 0, 'nobody is sculpted in the Second Temple');
  }
  f.staging.dispose();
  network.asked.length = 0;
  for (const quality of ['low', 'medium']) {
    const g = festival(quality);
    g.open('sukkos', 'sukkos_shiloach_drawing');
    await g.tick(40);
    assert.equal(sculptsIn(g.group).length, 0, quality);
    assert.ok(all(g.group, (o) => o.isMesh && / nearest$/.test(o.name) && seen(o)).length > 0, `${quality}: the simple people are not there`);
    g.staging.dispose();
  }
  assert.deepEqual(network.asked.filter((p) => /shlishi/.test(p)), []);
});

/** Everything that the graphics card holds for the sculpts, until it is given back. */
const ledger = () => {
  const held = new Map(), protos = [THREE.BufferGeometry, THREE.Material, THREE.Skeleton, THREE.Texture].map(({ prototype }) => ({ prototype, dispose: prototype.dispose }));
  for (const { prototype, dispose } of protos) prototype.dispose = function () { held.delete(this); return dispose.call(this); };
  return {
    held,
    note(root) { for (const s of sculptsIn(root)) for (const mesh of all(s, (o) => o.isMesh)) for (const thing of [mesh.geometry, mesh.material, mesh.skeleton, ...Object.values(mesh.material).filter((v) => v?.isTexture)]) if (thing) held.set(thing, `${mesh.name}: ${thing.type ?? thing.constructor.name}`); },
    end() { for (const { prototype, dispose } of protos) prototype.dispose = dispose; },
  };
};

await check('festivals: another scene, a lower quality and the end give back every geometry, material, skeleton and picture', async () => {
  const book = ledger(), notes = [];
  try {
    for (const [how, leave] of [
      ['a festival without them', (f) => f.open('sukkos', 'sukkos_shiloach_drawing', 'bayis_rishon')], ['medium', (f) => f.change('medium')], ['the end', (f) => f.staging.dispose()],
    ]) {
      const f = festival('ultra');
      f.open('sukkos', 'sukkos_shiloach_drawing');
      await f.settle();
      book.note(f.group);
      const [people, things] = [civilians(f).length, book.held.size];
      assert.ok(people >= 4 && things > 30, `${how}: ${people} people with ${things} things`);
      leave(f);
      if (how !== 'the end') await f.tick(4);
      assert.equal(civilians(f).length, 0, `${how}: sculpts are left`);
      if (how !== 'the end') f.staging.dispose();
      assert.deepEqual([...book.held.values()], [], `${how}: something is still held`);
      notes.push(`${how}: ${things} things of ${people} people`);
    }
  } finally { book.end(); }
  return notes.join(', ');
});

await check('festivals: when a file is missing (404) the simple people of that crowd stay, all of them, and nothing breaks', async () => {
  network.missing = /hero_shlishi_/;
  try {
    network.asked.length = 0;
    const f = festival('high');
    f.open('sukkos', 'sukkos_shiloach_drawing');
    await f.tick(80);
    assert.ok(network.asked.some((p) => /hero_shlishi_/.test(p)), 'nobody asked for the file');
    assert.equal(civilians(f).length, 0);
    const simple = all(f.group, (o) => o.isMesh && / nearest$/.test(o.name) && seen(o.parent));
    assert.ok(simple.length > 0 && simple.every(seen), 'the simple people have gone');
    network.missing = null;
    f.change('ultra');
    await f.settle();
    assert.ok(civilians(f).length > 0, 'they do not come when the file is there again');
    assert.ok(simple.some((o) => !seen(o)), 'one sees the simple people inside the sculpts');
    f.staging.dispose();
  } finally { network.missing = null; }
});

// ---------------------------------------------------------------------------
console.log('5. Street');
// ---------------------------------------------------------------------------

const { buildJerusalemPilgrims } = await load('builders/jerusalemPilgrims');
const { pilgrimageTreads } = await load('engine/steppedRoad');
const scene = await load('engine/scene');
const KINDS = ['man', 'woman', 'elder', 'child'], GOLD = 0xcda149;
const inInstance = (mesh, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return m; };
const streetIn = (group, move, from = 0) => {
  let time = from;
  const camera = new THREE.PerspectiveCamera();
  /** The engine draws the legs, so the street knows where the eye is. */
  const look = (at) => {
    camera.position.copy(at);
    camera.updateMatrixWorld();
    const legs = group.getObjectByName('aliyah-laregel-legs');
    legs.onBeforeRender(null, null, camera, legs.geometry, legs.material, null);
  };
  const walkers = () => KINDS.flatMap((kind) => {
    const mesh = group.getObjectByName(`aliyah-laregel-${kind}`), dye = new THREE.Color();
    return mesh ? Array.from({ length: mesh.count }, (_, i) => { const m = inInstance(mesh, i); mesh.getColorAt(i, dye); return { kind, i, coat: dye.getHex(), at: new THREE.Vector3().setFromMatrixPosition(m), simple: Math.abs(m.determinant()) > 1e-12 }; }) : [];
  });
  const step = async (at, dt, wait = true) => { if (at) look(at); if (wait) await pause(); move(time += dt); for (const s of sculptsIn(group)) s.parent.updateMatrixWorld(true); };
  return { group, walkers, step, run: async (at, seconds, dt = 1 / 15) => { for (let s = 0; s < seconds; s += dt) await step(at, dt); }, get time() { return time; }, set time(next) { move(time = next); }, sculpts: () => sculptsIn(group) };
};
const street = (era = 'bayis_shlishi', quality = 'high', from = 0) => {
  setQuality(quality);
  const treads = pilgrimageTreads(), people = buildJerusalemPilgrims(plainLibrary(), scene.terrainHeightAt, { ezra: treads.slice(), herodian: treads.slice(), spur: [], markets: [] });
  new THREE.Group().add(people.group);
  people.setEra(era);
  people.update(from);
  return Object.assign(streetIn(people.group, (time) => people.update(time), from), { people });
};
/** The moment and the place with the most grown walkers within 25 m, a man and a woman among the nearest. Asked while all of them are simple. */
const busiest = (s, times) => {
  let best = null;
  for (const time of times) {
    s.time = time;
    const list = s.walkers().filter((w) => w.simple && w.kind !== 'child' && w.coat !== GOLD);
    for (const w of list) {
      const near = list.filter((o) => o.at.distanceTo(w.at) < 25), beside = near.filter((o) => o.at.distanceTo(w.at) < 6);
      if (['man', 'woman'].every((kind) => beside.some((o) => o.kind === kind)) && near.length > (best?.near ?? 0)) best = { near: near.length, time, eye: w.at.clone().add(new THREE.Vector3(1.5, 1.6, -1.5)) };
    }
  }
  assert.ok(best, 'no man walks beside a woman');
  s.time = best.time;
  return best;
};
const TIMES = Array.from({ length: 40 }, (_, i) => i * 7.3);

await check('street: at most six on high and eight on ultra, the nearest, within 35 m, a man and a woman, in the dress of our time and in closed shoes; no child, no golden kaftan', async () => {
  const notes = [];
  for (const [quality, cap] of [['high', 6], ['ultra', 8]]) {
    const s = street('bayis_shlishi', quality), { eye, near } = busiest(s, TIMES);
    let peak = 0;
    for (let i = 0; i < 75; i++) {
      await s.step(eye, 1 / 15);
      const people = s.sculpts();
      assert.ok(people.length <= cap, `${people.length} on ${quality}`);
      for (const p of people) assert.ok(placeOf(p.parent).distanceTo(eye) < 36.5, `${p.parent.name} is ${placeOf(p.parent).distanceTo(eye).toFixed(1)} m away`);
      peak = Math.max(peak, people.length);
    }
    assert.ok(near >= cap ? peak === cap : peak >= Math.min(cap, near) - 1, `${peak} on ${quality}, with ${near} near`);
    const people = s.sculpts(), away = s.walkers().filter((w) => !w.simple);
    assert.ok(PEOPLE.every((name) => people.some((p) => p.name.endsWith(name))), `only ${[...new Set(people.map((p) => p.name))].join(', ')}`);
    for (const p of people) {
      assert.ok(PEOPLE.some((name) => p.name.endsWith(name)), `${p.name} in the days of the Third House`);
      const shoes = all(p, (o) => o.name === 'shoe');
      assert.equal(shoes.length, 2, `${p.parent.name} is barefoot in the street`);
      assert.equal(outOfShoes(p).out.length, 0, `${p.parent.name}: a foot is out of its shoe`);
    }
    assert.equal(away.length, people.length, `${away.length} simple walkers are put away for ${people.length} sculpts`);
    assert.ok(away.every((w) => w.kind !== 'child' && w.coat !== GOLD), 'a child or a golden kaftan became a suit');
    s.people.dispose();
    notes.push(`${quality} ${peak}`);
  }
  return notes.join(', ');
});

await check('street: none on low and medium, and no file is asked for', async () => {
  network.asked.length = 0;
  for (const quality of ['low', 'medium']) {
    const s = street('bayis_shlishi', quality), { eye } = busiest(s, TIMES);
    await s.run(eye, 2.5);
    assert.equal(s.sculpts().length, 0, quality);
    assert.ok(s.walkers().every((w) => w.simple));
    s.people.dispose();
  }
  assert.deepEqual(network.asked.filter((p) => /hero_/.test(p)), []);
});

await check('street: from ultra to high two go home in the first frame, and who is farther than 36 m goes at once', async () => {
  const s = street('bayis_shlishi', 'ultra'), { eye } = busiest(s, TIMES);
  for (let i = 0; i < 90 && s.sculpts().length < 8; i++) await s.step(eye, 1 / 15);
  const full = s.sculpts().length;
  assert.ok(full > 6, `only ${full} on ultra: the limit of high is not tested`);
  setQuality('high');
  for (let frame = 0; frame < 60; frame++) { await s.step(eye, 1 / 60); assert.ok(s.sculpts().length <= 6, `${s.sculpts().length} on high, ${frame + 1} frames after ultra`); }
  for (let i = 0; i < 60 && s.sculpts().length < 4; i++) await s.step(eye, 1 / 15);
  assert.ok(s.sculpts().length >= 4);
  const away = eye.clone().add(new THREE.Vector3(37, 3, 0));
  await s.step(away, 1 / 60);
  for (const p of s.sculpts()) assert.ok(placeOf(p.parent).distanceTo(away) <= 36.5, `${p.parent.name} stays at ${placeOf(p.parent).distanceTo(away).toFixed(1)} m`);
  await s.step(eye.clone().add(new THREE.Vector3(80, 3, 0)), 1 / 60);
  assert.equal(s.sculpts().length, 0, 'sculpts 80 m away');
  assert.ok(s.walkers().every((w) => w.simple), 'a simple walker did not come back');
  s.people.dispose();
  return `${full} on ultra`;
});

await check('street: far away, another era and the end give back every geometry, material, skeleton and picture', async () => {
  const book = ledger(), notes = [];
  try {
    for (const [how, leave] of [['60 m away', async (s, eye) => { for (let i = 0; i < 12; i++) await s.step(eye.clone().add(new THREE.Vector3(60, 5, 0)), 1 / 15); }], ['another era', async (s) => { s.people.setEra('bayis_rishon'); s.people.update(s.time + 0.1); }], ['the end', async (s) => s.people.dispose()]]) {
      const s = street('bayis_shlishi', 'ultra'), { eye } = busiest(s, TIMES);
      for (let i = 0; i < 45; i++) { await s.step(eye, 1 / 15); book.note(s.group); }
      const [people, things] = [s.sculpts().length, book.held.size];
      assert.ok(people >= 4 && things > 30, `${how}: ${people} people with ${things} things`);
      await leave(s, eye);
      assert.equal(all(s.group, isSculpt).length, 0, `${how}: sculpts are left`);
      assert.deepEqual([...book.held.values()], [], `${how}: something is still held`);
      if (how !== 'the end') s.people.dispose();
      notes.push(`${how}: ${things} things of ${people} people`);
    }
  } finally { book.end(); }
  return notes.join(', ');
});

await check('street: when a file is missing (404) the simple walkers go on', async () => {
  network.missing = /hero_shlishi_/;
  try {
    network.asked.length = 0;
    const s = street('bayis_shlishi', 'high'), { eye } = busiest(s, TIMES);
    await s.run(eye, 4);
    assert.ok(network.asked.some((p) => /hero_shlishi_/.test(p)), 'nobody asked for the file');
    assert.equal(s.sculpts().length, 0);
    assert.ok(s.walkers().every((w) => w.simple), 'a simple walker has gone');
    s.people.dispose();
  } finally { network.missing = null; }
});

/** The city and its hills as they are built, once. `top` is the uppermost face at a place of all that is drawn there but plants and people. */
let built = null;
const city = async (meters, coarse) => {
  if (!built) {
    const [{ buildJerusalemCity }, { SCALE_PIVOT_METERS }] = [await load('builders/jerusalemCity'), await load('data/units')], paint = new THREE.MeshStandardMaterial();
    const land = scene.buildJerusalemTerrain(new Proxy({}, { get: (_, key) => (key === 'createLinkedVariant' ? () => ({ material: paint, dispose() {} }) : key === 'syncLinked' ? () => {} : paint) }), new Proxy({}, { get: () => ({ value: new THREE.Vector3(0, 1, 0) }) }), {});
    const town = buildJerusalemCity(plainLibrary(), { onModernAerial: (near, wide, on) => land.setModernAerial(near, wide, on) }), temple = new THREE.Group(), world = new THREE.Group().add(temple, town.group, land.group);
    town.setExistingPlatform(false);
    built = { town, temple, world, land, pivot: new THREE.Vector3(...SCALE_PIVOT_METERS) };
  }
  const { town, temple, world, land, pivot } = built, scale = meters / AMAH;
  setQuality('high');
  town.setQuality('high');
  town.setEra('bayis_shlishi');
  temple.position.copy(pivot).multiplyScalar(1 - scale);
  temple.scale.setScalar(scale);
  land.setCoarse(coarse);
  town.update(0);
  world.updateMatrixWorld(true);
  const s = streetIn(town.group, (time) => town.update(time));
  /** All faces that look up, drawn within 45 m of a place. */
  s.pave = (middle) => {
    const list = [];
    for (const mesh of all(world, (o) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && seen(o) && o.geometry.attributes.position && !/aliyah-laregel|mikvaos|tabernae|street-props|doves/i.test(`${o.name} ${o.parent.name}`))) {
      const box = new THREE.Box3().setFromObject(mesh);
      if (box.min.x > middle.x + 45 || box.max.x < middle.x - 45 || box.min.z > middle.z + 45 || box.max.z < middle.z - 45) continue;
      const { index, attributes: { position }, drawRange } = mesh.geometry, end = Math.min(index?.count ?? position.count, drawRange.start + drawRange.count), corner = [0, 1, 2].map(() => new THREE.Vector3());
      for (let i = drawRange.start; i < end; i += 3) {
        corner.forEach((v, k) => v.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld));
        const [a, b, c] = corner;
        if (Math.min(a.x, b.x, c.x) > middle.x + 45 || Math.max(a.x, b.x, c.x) < middle.x - 45 || Math.min(a.z, b.z, c.z) > middle.z + 45 || Math.max(a.z, b.z, c.z) < middle.z - 45) continue;
        if ((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z) > 1e-9) list.push(...a.toArray(), ...b.toArray(), ...c.toArray());
      }
    }
    assert.ok(list.length > 90, 'no ground is drawn there');
    // Cells of 1 m on the map.
    const map = new Map(), key = (x, z) => `${x},${z}`;
    for (let i = 0; i < list.length; i += 9) {
      const [low, high] = boundsAt(list, i);
      for (let x = Math.floor(Math.max(low[0], middle.x - 45)); x <= Math.min(high[0], middle.x + 45); x++) for (let z = Math.floor(Math.max(low[2], middle.z - 45)); z <= Math.min(high[2], middle.z + 45); z++) { const k = key(x, z); if (!map.has(k)) map.set(k, []); map.get(k).push(i); }
    }
    return ({ x, y, z }) => {
      let best = -Infinity;
      for (const i of map.get(key(Math.floor(x), Math.floor(z))) ?? []) {
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = list.slice(i, i + 9), det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
        if (!(u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6)) continue;
        const h = u * ay + v * by + (1 - u - v) * cy;
        if (h > best && h < y + 0.5) best = h;
      }
      return best;
    };
  };
  return s;
};
for (const coarse of [false, true]) await check(`street: ${coarse ? 'coarse' : 'fine'} ground, three sizes of the amah: shoes at most 2 mm in the ground that is drawn, one always on it, and the dress whole over the legs`, async () => {
  const most = { deep: 0, float: 0, stretch: 0 }, looks = { shoes: 0, dress: 0, men: 0 };
  let places = 0;
  for (const [n, meters] of [0.48, 0.54, 0.576].entries()) for (const quality of ['high', 'ultra']) {
    const s = await city(meters, coarse);
    setQuality('medium');
    // Each combination at other moments, so at other places of the way.
    const { eye } = busiest(s, TIMES.map((t) => t + 97 * n + (quality === 'ultra' ? 41 : 0))), top = s.pave(eye);
    places++;
    setQuality(quality);
    for (let i = 0; i < 90 && s.sculpts().length < 5; i++) await s.step(eye, 1 / 15);
    assert.ok(s.sculpts().length >= 3, `only ${s.sculpts().length} sculpts`);
    for (let frame = 0; frame < 70; frame++) {
      await s.step(eye, 1 / 60, frame % 10 === 0);
      for (const person of s.sculpts()) {
        const where = `${meters} m, ${quality}, ${person.parent.name} (${person.name.slice(15)}) ${show(placeOf(person.parent))} at ${s.time.toFixed(2)} s`, shoes = all(person, (o) => o.name === 'shoe');
        const depths = shoes.map((shoe) => Math.max(...drawnAt(shoe).filter((_, i) => i % 2 === 0).map((p) => top(p) - p.y)));
        assert.equal(depths.length, 2, where);
        looks.shoes += 2;
        most.deep = Math.max(most.deep, ...depths);
        most.float = Math.max(most.float, -Math.max(...depths));
        assert.ok(Math.max(...depths) <= 0.002, `${where}: a shoe is ${mm(Math.max(...depths))} in the ground`);
        assert.ok(Math.max(...depths) > -0.012, `${where}: both shoes are ${mm(-Math.max(...depths))} above the ground`);
        if (frame % 5) continue;
        const parts = Object.fromEntries(all(person, (o) => o.isSkinnedMesh).map((m) => [partOf(m), m]));
        if (!person.name.endsWith(WOMAN)) { looks.men++; continue; }
        looks.dress++;
        const cloth = drawnAt(parts.cloth), size = person.getWorldScale(new THREE.Vector3()).y;
        for (const [a, b, length] of skirtOf(parts.cloth)) {
          const stretch = cloth[a].distanceTo(cloth[b]) / length / size;
          most.stretch = Math.max(most.stretch, stretch);
          assert.ok(stretch <= 1.35, `${where}: an edge of the skirt is ${stretch.toFixed(2)} times as long as at rest`);
        }
        const names = boneNamesOf(parts.cloth), skirt = new Cells(trianglesOf(parts.cloth, { places: cloth, wanted: (i) => !ofArm(names[i]) }));
        const into = crossings([...trianglesOf(parts.stocking), ...shoes.flatMap((o) => trianglesOf(o))], skirt);
        assert.equal(into.length, 0, `${where}: a leg goes through the dress ${into.length} times, first at ${into[0] && show(person.worldToLocal(into[0].clone()))} of her own`);
      }
    }
  }
  assert.ok(looks.shoes > 1500 && looks.dress > 20 && looks.men > 20, JSON.stringify(looks));
  return `${places} places, ${looks.shoes} looks at a shoe: the deepest ${mm(Math.max(0, most.deep))} in the ground, the lower one at most ${mm(most.float)} above it; ${looks.dress} looks at a dress: stretch at most ${most.stretch.toFixed(2)}`;
});

// ---------------------------------------------------------------------------
console.log('6. Engine');
// ---------------------------------------------------------------------------

await check('engine: on WebGPU no material falls back, with at most 16 attributes in 8 buffers, indexed and one-sided, dyed or not, with shoes or without', async () => {
  const { createTslSceneBridge } = await load('materials/tslShaders');
  const v3 = () => ({ value: new THREE.Vector3() }), color = () => ({ value: new THREE.Color() });
  const bridge = createTslSceneBridge({ skyUniforms: {
    uTime: { value: 0 }, uSunDirection: v3(), uGlowDirection: v3(), uSunRadiance: color(), uZenith: color(), uMiddle: color(), uHorizonSun: color(), uHorizonAnti: color(),
    uGlow: color(), uCloudLit: color(), uCloudShade: color(), uDisc: v3(), uClouds: { value: 0 }, uStars: { value: 0 }, uMist: { value: new THREE.Vector4() },
  } });
  let meshes = 0, buffers = 0;
  for (const tier of TIERS) for (const name of PEOPLE) for (const more of [{}, { cloth: 0x3a4961, scarf: 0x6d4461, shoes: 0x17171b, hem: () => 0 }]) {
    const { manager, root, sculpt } = await wear(name, tier, more), own = all(sculpt, (o) => o.isMesh);
    for (const mesh of own) {
      const { index, attributes } = mesh.geometry, used = new Set(Object.values(attributes).map((a) => a.data ?? a));
      assert.ok(index, `${mesh.name} has no index`);
      assert.equal(mesh.material.side, THREE.FrontSide, mesh.name);
      assert.ok(!mesh.material.transparent, `${mesh.name} is not opaque`);
      assert.ok('TB_NO_POINT_LIGHTS' in (mesh.material.defines ?? {}), `${mesh.name} counts the lamps`);
      assert.ok(Object.keys(attributes).length <= 16 && used.size <= 8, `${mesh.name}: ${Object.keys(attributes).length} attributes in ${used.size} buffers`);
      buffers = Math.max(buffers, used.size);
    }
    bridge.upgradeObject(root);
    for (const mesh of own) { meshes++; assert.ok(!mesh.material.userData?.tslFallback, `${mesh.name} falls back`); assert.ok(mesh.material.isNodeMaterial || mesh.material.isMeshStandardMaterial, mesh.name); }
    manager.dispose();
  }
  bridge.dispose();
  return `${meshes} meshes, 0 fallbacks, at most ${buffers} buffers`;
});

await check('engine: the scenes ask for the sculpts only when they need them, and the page starts without them', async () => {
  for (const name of ['festivalStaging', 'jerusalemPilgrims']) {
    const { deps, dynamicDeps } = await vite.transformRequest(`/src/builders/${name}.ts`, { ssr: true });
    assert.deepEqual(deps.filter((d) => /sculptedHumanLoader|assetLibrary|GLTFLoader/.test(d)), [], `${name} loads them at once`);
    assert.ok(dynamicDeps.some((d) => /sculptedHumanLoader/.test(d)), `${name} never asks for them`);
  }
  const newest = Math.max(...['scripts/compile-hero-assets.mjs', 'src/builders/sculptedHumanLoader.ts', 'src/builders/festivalStaging.ts', 'src/builders/jerusalemPilgrims.ts'].map((f) => fs.statSync(f).mtimeMs));
  if (!fs.existsSync('dist/index.html') || fs.statSync('dist/index.html').mtimeMs < newest) return { why: 'dist is missing or older than the sources; run `npm run build` first' };
  const html = fs.readFileSync('dist/index.html', 'utf8'), scripts = [...new Set([...html.matchAll(/(?:src|href)="(?:\.?\/)?(assets\/[^"]+\.js)"/g)].map((m) => m[1]))];
  assert.ok(scripts.length > 3, 'the page has no scripts');
  const text = scripts.map((f) => fs.readFileSync(`dist/${f}`)), bytes = text.reduce((sum, t) => sum + zlib.gzipSync(t, { level: 9 }).length, 0);
  assert.ok(bytes <= STARTUP_BYTES, `the page starts with ${bytes} bytes of scripts`);
  assert.ok(!text.some((t) => /hero_shlishi_/.test(t.toString())), 'a script of the start names the new people');
  return `${scripts.length} scripts at the start, ${bytes} bytes (gzip, level 9)`;
});

await vite.close();
assert.ok(ran > 0, 'no check has this name');
console.log(failures.length ? `\n${failures.length} of ${ran} failed: ${failures.join('; ')}` : `\n${ran - skips.length} of ${ran} checks passed${ONLY ? ' (only the chosen ones ran)' : ''}${skips.length ? `. NOT CHECKED: ${skips.join('; ')}` : ''}`);
process.exit(failures.length ? 1 : 0);
