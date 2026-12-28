/**
 * Regression suite of cycle 18, track A: the rigged man and woman of the days of the Mishkan, of Shiloh and Givon, and of the First House.
 *
 *   1. files:     licence, budgets, one skeleton with the earlier people, weights, matte one-sided materials with maps, faces that look outward, soles on the ground.
 *   2. dress:     what an eye sees from all sides, from above and from below, in every pose, also on a slope and in a turn: of the woman her face and hands only.
 *   3. cloth:     no limb goes through a garment and no garment through the one over it. The veil is closed. The dyes. Shoes for the street.
 *   4. festivals: who becomes a sculpt in each of the four eras, where, and barefoot on holy ground; everything back at the end.
 *   5. avodah:    the owner of an offering and the men of the Maamad, each in the dress of his era.
 *   6. street:    the walkers of the First House: limits, distance, shoes on the steps that are drawn, for three sizes of the amah on two grounds.
 *   7. engine:    lazy, no fallback on WebGPU, few vertex buffers, nothing at the start of the page.
 *
 * It measures what is drawn: triangles after the bones, in the world. Run all of it, or only the checks whose name matches:
 *   node scripts/test-cycle18a-biblical-rigged-humans.mjs
 *   node scripts/test-cycle18a-biblical-rigged-humans.mjs "files|dress"
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import sharp from 'sharp';
import * as THREE from 'three';
import { createServer } from 'vite';

const AMAH = 0.48;
const [MAN, WOMAN] = ['hero_biblical_man_sculpt', 'hero_biblical_woman_sculpt'];
const ERAS = ['mishkan', 'shiloh', 'givon', 'bayis_rishon'];
const PEOPLE = [MAN, WOMAN], TIERS = ['lite', 'hd'];
const GPL = 'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE';
const BUDGET = { lite: { tris: 5500, bytes: 240e3 }, hd: { tris: 11500, bytes: 1100e3 } };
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
  ['looks to the left', { mode: 'idle', look: [3, 1.5, 0.5] }], ['looks down to the right', { mode: 'idle', look: [-1.5, 0.3, 0.8] }],
];
/** Every person of a file in every pose, at a few moments of each. */
const inPoses = (asset, tier, look, phases = [0.7]) => {
  for (const phase of phases) {
    const root = cloneSkinned(templates[`${tier}/${asset}`]), gait = createHumanGait(root, { phase, roll: asset === WOMAN ? 0.1 : 1 });
    root.updateMatrixWorld(true);
    const meshes = Object.fromEntries(all(root, (o) => o.isSkinnedMesh).map((m) => [partOf(m), m]));
    const rest = Object.fromEntries(Object.entries(meshes).map(([part, m]) => [part, drawnAt(m)]));
    for (const [pose, { mode = 'auto', speed = 0, bend = 0, right, left, look: eyes }] of POSES) {
      gait.reset();
      gait.posture(0, bend);
      for (const [side, p] of [['right', right], ['left', left]]) gait.reach(side, p ? new THREE.Vector3(...p) : null, p?.[3]);
      gait.look(eyes ? new THREE.Vector3(...eyes) : null);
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

await check('files: matte cloth and skin, glossy eyes, and every person stands with both soles on the ground and looks to +Z', async () => {
  const notes = [];
  for (const tier of TIERS) for (const name of PEOPLE) {
    const where = `${tier}/${name}`, root = templates[where], { gltf, imageOf } = readGlb(`public/models/${where}.glb`);
    root.updateMatrixWorld(true);
    const parts = Object.fromEntries(all(root, (o) => o.isSkinnedMesh).map((m) => [partOf(m), m]));
    // What the light meets: the roughness of the picture at the corners of each part, times the factor of its material.
    const { data, info } = await sharp(imageOf(gltf.materials[0].pbrMetallicRoughness.metallicRoughnessTexture)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const rough = {};
    for (const [part, mesh] of Object.entries(parts)) {
      const { uv } = mesh.geometry.attributes, { roughnessMap, roughness, metalness } = mesh.material, at = new THREE.Vector2(), list = [];
      roughnessMap.updateMatrix();
      for (let i = 0; i < uv.count; i++) {
        at.fromBufferAttribute(uv, i).applyMatrix3(roughnessMap.matrix);
        const [x, y] = [at.x * info.width, at.y * info.height].map((v, k) => Math.min([info.width, info.height][k] - 1, Math.max(0, Math.floor(v)))), o = (y * info.width + x) * info.channels;
        list.push((data[o + 1] / 255) * roughness);
        assert.ok((data[o + 2] / 255) * metalness < 0.1, `${where}: metal on ${part}`);
      }
      list.sort((a, b) => a - b);
      // Of the eyes only the ball is wet, not the lids.
      rough[part] = part === 'eyes' ? list[0] : list[list.length >> 1];
    }
    for (const [part, value] of Object.entries(rough)) if (part !== 'eyes') assert.ok(value > (/skin|hair/.test(part) ? 0.45 : 0.7), `${where}: ${part} shines, roughness ${value.toFixed(2)}`);
    assert.ok(rough.eyes < 0.15, `${where}: dull eyes, ${rough.eyes.toFixed(2)}`);
    const soles = all(root, (o) => o.isSkinnedMesh && /^(?:skin|stocking)$/.test(partOf(o))).flatMap((m) => { const names = boneNamesOf(m), { skinIndex } = m.geometry.attributes; return drawnAt(m).filter((p, i) => names[i] === 'foot').map((p) => ({ p, side: Math.sign(p.x), skinIndex })); });
    for (const side of [-1, 1]) { const low = Math.min(...soles.filter((s) => s.side === side).map((s) => s.p.y)); assert.ok(Math.abs(low) < 0.003, `${where}: a sole at ${mm(low)}`); }
    assert.ok(Math.min(...Object.values(parts).flatMap((m) => drawnAt(m)).map((p) => p.y)) > -0.003, `${where}: something is below the ground`);
    // The eyes lie in front of the middle of the head, and the toes in front of the ankles.
    const eyes = boxOf(drawnAt(parts.eyes)).getCenter(new THREE.Vector3()), head = placeOf(root.getObjectByName('head'));
    assert.ok(eyes.z - head.z > 0.05 && Math.abs(eyes.x) < 0.004, `${where}: the eyes are at ${show(eyes)}`);
    const feet = boxOf(soles.map((s) => s.p));
    assert.ok(feet.max.z > placeOf(root.getObjectByName('footL')).z + 0.1 && feet.max.z > -feet.min.z, `${where}: the toes do not point to +Z`);
    notes.push(`${tier} ${name.split('_')[2]}: cloth ${rough.cloth.toFixed(2)}, eyes ${rough.eyes.toFixed(2)}`);
  }
  return notes.join('; ');
});

await check('files: the dress of the Tanach: a pale under-tunic, a dyed tunic, a sash and a head cloth of other colours, and dark stockings', async () => {
  const notes = [];
  for (const tier of TIERS) {
    const his = Object.fromEntries(await Promise.all(['cloth', 'mantle', 'sash', 'scarf', 'trim'].map(async (part) => [part, (await paintedAt(MAN, tier, part, () => true)).rgb])));
    const her = Object.fromEntries(await Promise.all(['cloth', 'mantle', 'scarf', 'stocking'].map(async (part) => [part, (await paintedAt(WOMAN, tier, part, () => true)).rgb])));
    const apart = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));
    assert.ok(luminance(his.cloth) > 0.4 && luminance(his.trim) > 0.3, `${tier}: dark linen ${luminance(his.cloth).toFixed(2)} or dark tzitzis ${luminance(his.trim).toFixed(2)}`);
    for (const [a, b] of [['mantle', 'cloth'], ['mantle', 'sash'], ['mantle', 'scarf'], ['sash', 'cloth']]) assert.ok(apart(his[a], his[b]) > 0.08, `${tier}: ${a} and ${b} of the man have one colour`);
    for (const [a, b] of [['cloth', 'mantle'], ['mantle', 'scarf']]) assert.ok(apart(her[a], her[b]) > 0.08, `${tier}: ${a} and ${b} of the woman have one colour`);
    assert.ok(luminance(her.stocking) < 0.05, `${tier}: light stockings, ${luminance(her.stocking).toFixed(3)}`);
    assert.ok(!all(templates[`${tier}/${WOMAN}`], (o) => /hair/.test(o.name)).length, `${tier}: the model of the woman has hair`);
    notes.push(`${tier}: linen ${luminance(his.cloth).toFixed(2)}, stockings ${luminance(her.stocking).toFixed(3)}`);
  }
  return notes.join('; ');
});

// ---------------------------------------------------------------------------
console.log('2. Dress');
// ---------------------------------------------------------------------------

const REGION = { head: 'face', neck: 'neck', chest: 'body', spine: 'body', pelvis: 'body', root: 'body', shoulder: 'body', upperArm: 'arm', forearm: 'arm', hand: 'hand', thigh: 'leg', shin: 'leg', foot: 'foot' };
/** Below the hips a robe that is hung for a slope has points of its own. */
const regionOf = (bone) => (/^robe\d+$/.test(bone) ? 'leg' : REGION[bone]);
const VIEWS = [[0, 12], [0.45, 12], [1.05, 6], [-0.35, 12], [-0.85, 6]].flatMap(([up, sides]) => Array.from({ length: sides }, (_, i) => [(i / sides) * Math.PI * 2 + 0.1, up]));
/**
 * What an eye sees of a person from all sides: the area in cm² of each part, by region of the body, in the view that shows the most of it. Every triangle
 * is drawn into a picture with a depth, 4 mm to a point, and its back is not drawn, as on the graphics card. `highest` is how high above the ground each is seen.
 */
const DOT = 0.004;
const seenFrom = (root, zoneOf = (region) => region, views = VIEWS, floor = null) => {
  const faces = [], bone = (name) => placeOf(root.getObjectByName(name)), joints = { hands: [bone('handL'), bone('handR')], neck: bone('neck') };
  for (const mesh of all(root, (o) => o.isMesh && seen(o))) {
    const places = drawnAt(mesh), names = mesh.isSkinnedMesh ? boneNamesOf(mesh) : null, { index } = mesh.geometry;
    for (let i = 0; i < index.count; i += 3) {
      const ids = [0, 1, 2].map((k) => index.getX(i + k));
      faces.push({ corners: ids.map((id) => places[id]), key: names ? `${partOf(mesh)}:${zoneOf(regionOf(names[ids[0]]), ids.map((id) => places[id]), joints, mesh, ids)}` : mesh.name });
    }
  }
  const box = boxOf(faces.flatMap((f) => f.corners)), middle = box.getCenter(new THREE.Vector3()), ground = placeOf(root).y;
  const half = box.getSize(new THREE.Vector3()).length() / 2, size = Math.ceil((half * 2) / DOT) + 2;
  const most = {}, highest = {};
  // The ground hides what is behind it, and from below one sees through it, as nobody stands there.
  if (floor) {
    const at = (x, z) => new THREE.Vector3(middle.x + x, floor(middle.x + x, middle.z + z), middle.z + z), [a, b, c, d] = [at(-half, -half), at(-half, half), at(half, half), at(half, -half)];
    faces.push({ corners: [a, b, c], key: 'ground' }, { corners: [a, c, d], key: 'ground' });
  }
  const [right, up, to] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], p = new THREE.Vector3();
  for (const [turn, rise] of views) {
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
    owner.forEach((f, at) => { if (f < 0) return; const { key } = faces[f], [x, y] = [at % size, Math.floor(at / size)]; now[key] = (now[key] ?? 0) + DOT * DOT * 1e4; highest[key] = Math.max(highest[key] ?? 0, middle.y - ground + (x * DOT - half) * right.y + (y * DOT - half) * up.y + depth[at] * to.y); });
    for (const [key, area] of Object.entries(now)) most[key] = Math.max(most[key] ?? 0, area);
  }
  return { most, highest };
};

/** Places on a way that goes up or down evenly by so much for each metre, and on one that goes round. */
const WAYS = [['climbs', { speed: 0.6, slope: 0.28 }], ['goes down', { speed: 0.6, slope: -0.28 }], ['turns', { speed: 0.5, turn: 1.4 }], ['turns on the spot', { turn: 2.2 }]];
/** The same person as the scenes move him: through the manager, with a level hem on a slope, in shoes or barefoot. */
const onWays = async (asset, tier, look, more = {}) => {
  for (const [way, { speed = 0, slope = 0, turn = 0 }] of WAYS) {
    const root = new THREE.Group(), rise = (x, z) => slope * z;
    const { manager, sculpt, meshes } = await wear(asset, tier, { root, ...(slope ? { ground: rise, hem: rise } : {}), ...more });
    let clock = 0;
    for (let frame = 0; frame < 96; frame++) {
      root.rotation.y += turn / 30;
      root.position.x += (Math.sin(root.rotation.y) * speed) / 30;
      root.position.z += (Math.cos(root.rotation.y) * speed) / 30;
      root.position.y += (slope * speed) / 30;
      manager.update(clock += 1 / 30, 1 / 30);
      if (frame < 40 || frame % 11) continue;
      root.updateMatrixWorld(true);
      look({ root: sculpt, meshes, floor: (x, z) => slope * z, where: `${asset} ${tier}, ${way}, frame ${frame}` });
    }
    manager.dispose();
  }
};
/** At a cuff one sees the wrist, and in an open collar the throat. All that lies farther in is arm and body. */
const atEdges = (region, corners, { hands, neck }) => {
  const middle = new THREE.Vector3().addVectors(corners[0], corners[1]).add(corners[2]).divideScalar(3);
  return region === 'arm' && hands.some((hand) => middle.distanceTo(hand) < 0.07) ? 'wrist' : region === 'body' && middle.distanceTo(neck) < 0.11 ? 'throat' : region;
};

/** The skin below the jaw hangs on the bone of the neck too. What lies higher at rest than the chin, or looks down as its underside does, is the jaw and belongs to the face. The neck stands upright. */
const chins = new Map();
const belowChin = (region, corners, joints, mesh, ids) => {
  if (region !== 'neck' || partOf(mesh) !== 'skin') return region;
  const { position } = mesh.geometry.attributes;
  if (!chins.has(position)) {
    const [tier, name] = Object.keys(templates).map((key) => key.split('/')).find(([tier, name]) => all(templates[`${tier}/${name}`], (o) => o.geometry?.attributes.position === position).length), own = all(templates[`${tier}/${name}`], (o) => o.geometry?.attributes.position === position)[0];
    const rest = drawnAt(own), names = boneNamesOf(own), nose = Math.max(...rest.filter((p, i) => names[i] === 'head').map((p) => p.z));
    chins.set(position, { rest, chin: Math.min(...rest.filter((p, i) => names[i] === 'head' && Math.abs(p.x) < 0.02 && p.z > nose - 0.05).map((p) => p.y)) });
  }
  const { rest, chin } = chins.get(position);
  const [a, b, c] = ids.map((id) => rest[id].clone()), down = b.clone().sub(a).cross(c.clone().sub(a)).normalize().y;
  // The neck is a column of 53 mm about its axis. What stands out farther than 70 mm is the tip of the chin.
  const out = Math.hypot((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3 + 0.016);
  return (a.y + b.y + c.y) / 3 > chin || down < -0.4 || out > 0.07 ? 'jaw' : 'neck';
};

for (const tier of TIERS) await check(`dress: ${tier}: of the woman one sees her face and her hands and nothing else bare, from every side, from above and from below, in every pose, on a slope and in a turn`, async () => {
  let looks = 0, stocking = 0, throat = 0, chin = 0;
  const judge = ({ root, where, floor = () => 0 }) => {
    const { most } = seenFrom(root, belowChin, VIEWS, floor);
    looks++;
    assert.ok(most['skin:face'] > 60 && most['skin:hand'] > 20 && (most['cloth:leg'] ?? 0) + (most['cloth:body'] ?? 0) > 1000 && most['mantle:body'] > 300 && most['scarf:face'] > 100, `${where}: the picture shows nobody: ${JSON.stringify(most)}`);
    for (const region of ['arm', 'body', 'leg', 'foot']) assert.ok((most[`skin:${region}`] ?? 0) < 0.35, `${where}: ${most[`skin:${region}`]?.toFixed(1)} cm² of bare ${region}`);
    assert.ok(!Object.keys(most).some((key) => /^hair/.test(key)), `${where}: her hair is seen`);
    // Of a stocking one sees the toes below the hem. An eye below the ground is no eye.
    const { most: above, highest } = seenFrom(root, undefined, VIEWS.filter(([, rise]) => rise >= 0), floor);
    [throat, chin] = [Math.max(throat, most['skin:neck'] ?? 0), Math.max(chin, most['skin:jaw'] ?? 0)];
    assert.ok((most['skin:neck'] ?? 0) < 0.35, `${where}: ${most['skin:neck']?.toFixed(1)} cm² of bare neck`);
    stocking = Math.max(stocking, above['stocking:leg'] ?? 0);
    // On a slope the foot is set down before the hem, and one sees the ankle in its dark stocking.
    const sloping = /climbs|goes down/.test(where);
    assert.ok((above['stocking:leg'] ?? 0) < (sloping ? 60 : 25) && (highest['stocking:leg'] ?? 0) < 0.13, `${where}: ${above['stocking:leg']?.toFixed(0)} cm² of the leg, in its stocking, up to ${mm(highest['stocking:leg'] ?? 0)}`);
  };
  inPoses(WOMAN, tier, judge);
  await onWays(WOMAN, tier, judge);
  return `${looks} moments, ${VIEWS.length} views each; at most ${throat.toFixed(2)} cm² of the neck, ${chin.toFixed(1)} cm² of the jaw, and ${stocking.toFixed(0)} cm² of a stocking above the foot`;
});

for (const tier of TIERS) await check(`dress: ${tier}: of the man one sees no arm above the wrist, no body, and his legs only below the hem of the under-tunic`, async () => {
  let looks = 0, leg = 0, wrist = 0, throat = 0;
  const judge = ({ root, where, floor = () => 0 }) => {
    const { most, highest } = seenFrom(root, atEdges, VIEWS.filter(([, rise]) => rise >= 0), floor);
    looks++;
    assert.ok(most['skin:face'] > 40 && most['skin:hand'] > 20 && most['skin:foot'] > 20 && most['mantle:body'] > 300 && most['cloth:leg'] > 100 && most['sash:body'] > 15, `${where}: ${JSON.stringify(most)}`);
    for (const region of ['arm', 'body']) assert.ok((most[`skin:${region}`] ?? 0) < 0.35, `${where}: ${most[`skin:${region}`]?.toFixed(1)} cm² of bare ${region}`);
    [wrist, throat, leg] = [Math.max(wrist, most['skin:wrist'] ?? 0), Math.max(throat, most['skin:throat'] ?? 0), Math.max(leg, highest['skin:leg'] ?? 0)];
    assert.ok(wrist < 6 && throat < 15, `${where}: ${wrist.toFixed(1)} cm² of the wrists, ${throat.toFixed(1)} cm² of the throat`);
    assert.ok(!/walk|climb|down/.test(where) ? leg < 0.32 : leg < 0.45, `${where}: his leg is seen up to ${mm(leg)}`);
  };
  inPoses(MAN, tier, judge);
  await onWays(MAN, tier, judge);
  return `${looks} moments; at most ${wrist.toFixed(0)} cm² of the wrists and ${throat.toFixed(0)} cm² of the throat; his legs up to ${mm(leg)}`;
});

/** The girth of the garments round the trunk together, without the arms, at a height: of the outline where a level plane cuts their faces. */
const girthAt = (list, y) => {
  const cut = [];
  for (let i = 0; i < list.length; i += 9) for (const [p, q] of [[0, 3], [3, 6], [6, 0]]) {
    const [a, b] = [list[i + p + 1] - y, list[i + q + 1] - y];
    if (a * b < 0) { const k = a / (a - b); cut.push(new THREE.Vector3(list[i + p] + k * (list[i + q] - list[i + p]), y, list[i + p + 2] + k * (list[i + q + 2] - list[i + p + 2]))); }
  }
  assert.ok(cut.length > 24, `only ${cut.length} places at ${y} m`);
  const { x, z } = boxOf(cut).getSize(new THREE.Vector3());
  return Math.PI * Math.sqrt(((x / 2) ** 2 + (z / 2) ** 2) / 2) * 2;
};
const trunkOf = (root, parts) => all(root, (o) => o.isSkinnedMesh && parts.includes(partOf(o))).flatMap((mesh) => { const names = boneNamesOf(mesh); return trianglesOf(mesh, { wanted: (i) => !/^(?:hand|forearm|upperArm)$/.test(names[i]) }); });
const lowestOf = (list) => list.reduce((low, v, i) => (i % 3 === 1 ? Math.min(low, v) : low), Infinity);

await check('dress: her gown is loose, has no belt and reaches the ground: from the chest down it only gets wider, alone and with the simlah. He has a sash, a tunic to the calf and tzitzis at four corners', () => {
  const notes = [];
  for (const tier of TIERS) {
    const root = templates[`${tier}/${WOMAN}`];
    for (const parts of [['cloth'], ['cloth', 'mantle']]) {
      const cloth = trunkOf(root, parts), girth = [1.2, 1.1, 1.0, 0.9, 0.8, 0.7, 0.5, 0.3, 0.1].map((y) => girthAt(cloth, y));
      if (parts.length === 1) {
        for (let i = 1; i < girth.length; i++) assert.ok(girth[i] > girth[i - 1] * 0.985, `${tier}: the gown is drawn in below the chest: ${girth.map((g) => g.toFixed(2)).join(' ')}`);
        assert.ok(girth.at(-1) > girth[0] * 1.5, `${tier}: the skirt is narrow`);
        assert.ok(lowestOf(cloth) < 0.02, `${tier}: the hem is above the ground`);
        notes.push(`${tier}: girth ${girth[0].toFixed(2)} to ${girth.at(-1).toFixed(2)} m`);
      } else {
        // At the waist (1.0 m) she is not narrower than at the chest, nor than at the hips.
        const [chest, waist, hips] = [girthAt(cloth, 1.2), girthAt(cloth, 1.0), girthAt(cloth, 0.86)];
        assert.ok(waist >= Math.min(chest, hips) * 0.985, `${tier}: a waist of ${waist.toFixed(2)} m between ${chest.toFixed(2)} and ${hips.toFixed(2)} m`);
      }
    }
    assert.ok(!all(root, (o) => /sash/.test(o.name)).length, `${tier}: the woman has a sash`);
    const man = templates[`${tier}/${MAN}`], lowest = (part) => lowestOf(trunkOf(man, [part]));
    const [under, tunic] = [lowest('cloth'), lowest('mantle')];
    assert.ok(under > 0.08 && under < 0.3 && tunic > under + 0.12 && tunic < 0.55, `${tier}: the under-tunic ends at ${under.toFixed(2)} m, the tunic at ${tunic.toFixed(2)} m`);
    const strings = drawnAt(all(man, (o) => partOf(o) === 'trim')[0]);
    for (const side of [-1, 1]) for (const face of [-1, 1]) {
      const own = strings.filter((p) => p.x * side > 0.05 && p.z * face > 0.01);
      assert.ok(own.length > 8 && Math.min(...own.map((p) => p.y)) < tunic - 0.05, `${tier}: no tzitzis at x ${side}, z ${face}`);
    }
    const sash = boxOf(drawnAt(all(man, (o) => partOf(o) === 'sash')[0]));
    assert.ok(sash.max.y > 1.08 && sash.max.y < 1.2 && sash.min.y < 0.75, `${tier}: the sash goes from ${sash.min.y.toFixed(2)} to ${sash.max.y.toFixed(2)} m`);
    notes.push(`hems of the man at ${tunic.toFixed(2)} and ${under.toFixed(2)} m`);
  }
  return notes.join('; ');
});

await check('dress: no face looks inward: wherever one sees a face, from all sides, its light comes from that side too', () => {
  let points = 0, most = 0;
  const [n, w] = [new THREE.Vector3(), new THREE.Vector3()];
  for (const tier of TIERS) for (const name of PEOPLE) {
    const root = templates[`${tier}/${name}`];
    // A face whose normals are turned against its winding is lit from behind. The row where a hem turns in has some, and nobody sees these.
    const { most: now } = seenFrom(root, (region, corners, joints, mesh, ids) => {
      n.set(0, 0, 0);
      for (const id of ids) n.add(w.fromBufferAttribute(mesh.geometry.attributes.normal, id));
      const { position } = mesh.geometry.attributes, [a, b, c] = ids.map((id) => new THREE.Vector3().fromBufferAttribute(position, id));
      return b.sub(a).cross(c.sub(a)).dot(n) < 0 ? 'turned' : 'right';
    }, VIEWS.filter(([, rise]) => rise >= 0));
    const sum = (what) => Object.entries(now).filter(([key]) => key.endsWith(what)).reduce((s, [, area]) => s + area, 0), share = sum(':turned') / sum(':right');
    points += sum(':right');
    most = Math.max(most, share);
    assert.ok(sum(':right') > 3000 && share < 0.01, `${tier}/${name}: ${(100 * share).toFixed(2)} % of what one sees is turned: ${JSON.stringify(now)}`);
  }
  return `at most ${(100 * most).toFixed(2)} % of what one sees`;
});

// ---------------------------------------------------------------------------
console.log('3. Cloth');
// ---------------------------------------------------------------------------

const ofArm = (b) => /^(?:hand|forearm|upperArm)$/.test(b);
/** Which garments lie over which, and what must stay inside. Each side is a part of the model and a test of the place at rest and the bone. */
/** Whoever stretches both arms forward lifts the edge of the simlah, and the sleeves come out under it. In all other poses it lies over them. */
const ARMS_DOWN = (where) => !/leans on|holds up|reaches|bends to the ground/.test(where);
/** Round the neck both end in a seam that nobody sees. */
const outside = (p) => Math.hypot(p.x, p.z + 0.016) > 0.075;
const LAYERS = {
  [MAN]: [
    ['leg through under-tunic', ['cloth', () => true], ['skin', (p, b) => /shin|foot|thigh/.test(b)]], ['leg through tunic', ['mantle', (p, b) => !ofArm(b)], ['skin', (p, b) => /shin|foot|thigh/.test(b)]],
    ['under-tunic through tunic', ['mantle', (p, b) => !ofArm(b)], ['cloth', (p) => p.y > 0.42 && p.y < 1.4]], ['arm through sleeve', ['mantle', (p, b) => ofArm(b)], ['skin', (p, b) => /forearm|upperArm/.test(b)]],
    ['hand through a garment', ['mantle', (p, b) => !ofArm(b)], ['skin', (p, b) => b === 'hand']], ['hand through the sash', ['sash', () => true], ['skin', (p, b) => b === 'hand']],
    ['tunic through head cloth', ['scarf', (p) => p.y < 1.43], ['mantle', (p, b) => !ofArm(b)]],
  ],
  [WOMAN]: [
    ['leg through gown', ['cloth', (p, b) => !ofArm(b)], ['stocking', () => true]], ['arm through sleeve', ['cloth', (p, b) => ofArm(b)], ['skin', (p, b) => /forearm|upperArm/.test(b)]],
    ['hand through gown', ['cloth', (p, b) => !ofArm(b)], ['skin', (p, b) => b === 'hand']], ['hand through simlah', ['mantle', () => true], ['skin', (p, b) => b === 'hand']],
    ['gown through simlah', ['mantle', (p) => p.y < 1.44], ['cloth', (p, b) => !ofArm(b) && p.y < 1.44]], ['sleeve through simlah', ['mantle', (p) => p.y < 1.44], ['cloth', (p, b) => ofArm(b)], ARMS_DOWN],
    ['simlah through veil', ['scarf', (p) => p.y < 1.5 && outside(p)], ['mantle', outside]],
  ],
};
/** Where one garment or limb of `meshes` goes through another. `rest` has the places of the same corners at rest. */
const layerFaults = (name, meshes, rest, where, compared = {}) => {
  const places = Object.fromEntries(Object.entries(meshes).map(([part, m]) => [part, drawnAt(m)])), found = [];
  const pick = ([part, wanted]) => trianglesOf(meshes[part], { places: places[part], wanted: (i) => wanted(rest[part][i], boneNamesOf(meshes[part])[i]) });
  for (const [what, outer, inner, when] of LAYERS[name]) {
    if (when && !when(where)) continue;
    const [cloth, under] = [pick(outer), pick(inner)];
    compared[what] = Math.max(compared[what] ?? 0, Math.min(cloth.length, under.length) / 9);
    const into = crossings(under, new Cells(cloth));
    if (into.length) found.push([what, `${where}: ${into.length} times, first at ${show(into[0])}`]);
  }
  return found;
};
for (const name of PEOPLE) for (const tier of TIERS) await check(`cloth: ${tier}/${name}: no limb goes through a garment and no garment through the one over it, in every pose, on a slope and in a turn`, async () => {
  let looks = 0, rest = null;
  const compared = {}, bad = {};
  const judge = ({ meshes, rest: own, where }) => {
    looks++;
    rest = own ?? rest;
    for (const [what, text] of layerFaults(name, meshes, rest, where, compared)) (bad[what] ??= []).push(text);
  };
  inPoses(name, tier, judge, [0.7, 3]);
  await onWays(name, tier, judge);
  const empty = Object.entries(compared).filter(([, n]) => !n).map(([what]) => what);
  // Sealed cuffs: the model has no bare arm that could come through. The dress suite above looks for one in the picture.
  assert.deepEqual(empty.filter((what) => what !== 'arm through sleeve'), [], 'a layer with nothing in it');
  assert.deepEqual(Object.entries(bad).map(([what, list]) => `${what} at ${list.length} of ${looks} moments. ${list.slice(0, 4).join('; ')}`), []);
  return `${looks} moments, ${LAYERS[name].length} pairs`;
});

/**
 * The edges of the lowest half metre of a gown or an under-tunic, and how long each is at rest. The positions in a file are packed: they stand upright and in metres
 * only after the matrix that puts them on the bones, and that of the pelvis serves for all of the skirt.
 */
const skirts = new Map();
const skirtOf = (cloth, name = WOMAN) => {
  const { index, attributes: { position } } = cloth.geometry;
  if (!skirts.has(position)) {
    const { bones, boneInverses } = cloth.skeleton, model = templates[`lite/${name}`];
    model.updateMatrixWorld(true);
    const rest = model.getObjectByName('pelvis').matrixWorld.clone().multiply(boneInverses[bones.findIndex(({ name }) => name === 'pelvis')]).multiply(cloth.bindMatrix);
    const at = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(rest)), { min, max } = boxOf(at), edges = new Map();
    assert.ok(name === WOMAN ? Math.abs(min.y) < 0.05 && max.y > 1.3 && max.y < 1.6 : min.y > 0.05 && min.y < 0.3 && max.y > 1 && max.y < 1.6, `the ${name} gown goes from ${mm(min.y)} to ${mm(max.y)} at rest: its frame is wrong`);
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

/**
 * How much of a foot, bare or in its stocking, an eye meets before the leather of its shoe, in cm²: from all sides, with 1.5 mm to a point, and below the rim.
 * `leather` is how much of the shoes the same eye sees.
 */
const throughLeather = (sculpt) => {
  const STEP = 0.0015, most = { through: 0, leather: 0 }, p = new THREE.Vector3(), [right, up, to] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const shoe of all(sculpt, (o) => o.name === 'shoe')) {
    shoe.geometry.computeBoundingBox();
    const { max } = shoe.geometry.boundingBox, back = shoe.matrixWorld.clone().invert(), leather = trianglesOf(shoe), feet = [];
    const box = boxOf(drawnAt(shoe)), middle = box.getCenter(new THREE.Vector3()), half = box.getSize(new THREE.Vector3()).length() / 2, size = Math.ceil((half * 2) / STEP) + 2;
    for (const mesh of all(sculpt, (o) => o.isSkinnedMesh && /^(?:skin|stocking)$/.test(partOf(o)))) {
      // The leg in this shoe. The other one may stand before it.
      const { skinIndex, skinWeight } = mesh.geometry.attributes, leg = mesh.skeleton.bones.map((b) => new RegExp(`^(?:foot|shin)${shoe.parent.name.at(-1)}$`).test(b.name));
      feet.push(...trianglesOf(mesh, { wanted: (i) => [0, 1, 2, 3].some((k) => leg[skinIndex.getComponent(i, k)] && skinWeight.getComponent(i, k) > 0.05) }));
    }
    for (const [turn, rise] of VIEWS) {
      to.set(Math.sin(turn) * Math.cos(rise), Math.sin(rise), Math.cos(turn) * Math.cos(rise));
      right.set(Math.cos(turn), 0, -Math.sin(turn));
      up.crossVectors(to, right);
      const [near, foot] = [leather, feet].map((list) => {
        const depth = new Float32Array(size * size).fill(-Infinity);
        for (let i = 0; i < list.length; i += 9) {
          const [a, b, c] = [0, 3, 6].map((k) => { p.set(list[i + k], list[i + k + 1], list[i + k + 2]).sub(middle); return [(p.dot(right) + half) / STEP, (p.dot(up) + half) / STEP, p.dot(to)]; });
          const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
          if (area <= 1e-9) continue;
          for (let y = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))); y <= Math.min(size - 1, Math.max(a[1], b[1], c[1])); y++) for (let x = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))); x <= Math.min(size - 1, Math.max(a[0], b[0], c[0])); x++) {
            const v = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / area, w = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area;
            if (v >= 0 && w >= 0 && v + w <= 1) depth[y * size + x] = Math.max(depth[y * size + x], a[2] + v * (b[2] - a[2]) + w * (c[2] - a[2]));
          }
        }
        return depth;
      });
      let [through, seenLeather] = [0, 0];
      for (let i = 0; i < near.length; i++) {
        if (near[i] === -Infinity) continue;
        seenLeather++;
        if (foot[i] <= near[i]) continue;
        p.copy(middle).addScaledVector(right, (i % size) * STEP - half).addScaledVector(up, Math.floor(i / size) * STEP - half).addScaledVector(to, foot[i]).applyMatrix4(back);
        if (p.y < max.y - 0.001) through++;
      }
      most.through = Math.max(most.through, through * STEP * STEP * 1e4);
      most.leather = Math.max(most.leather, seenLeather * STEP * STEP * 1e4);
    }
  }
  return most;
};

await check('cloth: each garment has a dye of its own, and skin, hair, tzitzis and the next person keep theirs', async () => {
  const his = { cloth: 0xd8c9a6, mantle: 0x7a5a40, sash: 0x3f5674, scarf: 0xc9ae7c }, hers = { cloth: 0x5e2234, mantle: 0xded2bc, scarf: 0x4b6a88 };
  const dyed = await wear(MAN, 'lite', his), next = await wear(MAN, 'lite'), her = await wear(WOMAN, 'lite', hers);
  const drawn = (mesh) => { const { color } = mesh.geometry.attributes, c = mesh.material.color.clone(); return mesh.material.vertexColors && color ? c.multiply(new THREE.Color().fromBufferAttribute(color, 7)) : c; };
  const near = (mesh, hex, what) => { const [a, b] = [drawn(mesh), new THREE.Color(hex)]; assert.ok(Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) < 0.004, `${what}: #${a.getHexString()} for #${b.getHexString()}`); };
  for (const [part, hex] of Object.entries(his)) near(dyed.meshes[part], hex, `${part} of the man`);
  for (const [part, hex] of Object.entries(hers)) near(her.meshes[part], hex, `${part} of the woman`);
  for (const part of ['skin', 'hair', 'trim', 'eyes']) near(dyed.meshes[part], 0xffffff, part);
  for (const part of ['skin', 'eyes', 'stocking']) assert.equal(her.meshes[part].material, templates[`lite/${WOMAN}`] && all(her.sculpt, (o) => o.isSkinnedMesh && partOf(o) === part)[0].material);
  const template = Object.fromEntries(all(templates[`lite/${MAN}`], (o) => o.isSkinnedMesh).map((m) => [partOf(m), m.material.color]));
  for (const part of Object.keys(his)) { assert.notEqual(dyed.meshes[part].material, next.meshes[part].material); assert.ok(drawn(next.meshes[part]).equals(template[part]), `without a dye the ${part} has another colour than in the file`); }
  for (const { manager } of [dyed, next, her]) manager.dispose();
});

for (const [name, color] of [[MAN, 0x4a2f1c], [WOMAN, 0x3a2618]]) await check(`cloth: ${name}: closed leather shoes for the street: no foot comes out of one, none goes through a hem, and barefoot without them`, async () => {
  let looks = 0;
  for (const tier of TIERS) {
    const root = new THREE.Group(), { manager, sculpt, meshes } = await wear(name, tier, { root, shoes: color, hem: () => 0, ground: () => 0 });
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
      const { most } = seenFrom(root, undefined, VIEWS.filter(([, rise]) => rise >= 0), () => 0);
      // Above the rim of his shoe a man has a bare ankle. She has her stocking.
      if (name === WOMAN) for (const region of ['leg', 'foot']) assert.equal(most[`skin:${region}`] ?? 0, 0, `${where}: ${most[`skin:${region}`]?.toFixed(2)} cm² of a bare ${region} at the shoe`);
      const { through, leather } = throughLeather(sculpt);
      assert.ok(leather > 100, `${where}: only ${leather.toFixed(0)} cm² of the shoes in the picture`);
      assert.equal(through, 0, `${where}: ${through.toFixed(2)} cm² of a foot in front of its leather`);
      const into = crossings(pair.flatMap((o) => trianglesOf(o)), new Cells(trianglesOf(meshes.cloth)));
      assert.equal(into.length, 0, `${where}: a shoe goes through the hem ${into.length} times`);
      const cloth = drawnAt(meshes.cloth);
      for (const [a, b, length] of skirtOf(meshes.cloth, name)) assert.ok(cloth[a].distanceTo(cloth[b]) / length <= 1.35, `${where}: an edge of the hem is ${(cloth[a].distanceTo(cloth[b]) / length).toFixed(2)} times as long as at rest`);
    }
    for (const shoe of all(sculpt, (o) => o.name === 'shoe')) assert.ok(new THREE.Color(color).toArray().every((v, k) => Math.abs(shoe.material.color.toArray()[k] - v) < 0.01), 'shoes of another colour');
    manager.dispose();
    const bare = await wear(name, tier);
    assert.equal(all(bare.sculpt, (o) => /shoe|sandal/.test(o.name)).length, 0, `${tier}: shoes that nobody asked for`);
    const foot = Math.min(...all(bare.sculpt, (o) => o.isSkinnedMesh && /^(?:skin|stocking)$/.test(partOf(o))).flatMap((m) => drawnAt(m)).map((p) => p.y));
    assert.ok(Math.abs(foot) < 0.003, `${tier}: the bare sole is at ${mm(foot)}`);
    bare.manager.dispose();
  }
  return `${looks} moments`;
});

await check('cloth: the head cloth of the woman is closed below: its underside ends inside the head and the neck all round, and nobody looks into it from any side or from below', () => {
  const notes = [];
  for (const tier of TIERS) {
    const root = templates[`${tier}/${WOMAN}`], parts = Object.fromEntries(all(root, (o) => o.isSkinnedMesh).map((m) => [partOf(m), m])), scarf = parts.scarf, places = drawnAt(scarf), { index } = scarf.geometry;
    const axis = placeOf(root.getObjectByName('head')), key = (id) => places[id].toArray().map((x) => Math.round(x * 2e4)).join(), sides = new Map();
    for (let i = 0; i < index.count; i += 3) for (let k = 0; k < 3; k++) { const [a, b] = [index.getX(i + k), index.getX(i + (k + 1) % 3)], name = [key(a), key(b)].sort().join('|'); sides.set(name, [...(sides.get(name) ?? []), a, b]); }
    // The edges with one face only are the inner end of the underside, and the seams of the veil. The veil is the piece that hangs down to the back.
    const piece = new Map(), rootOf = (k) => { while (piece.get(k) !== k) k = piece.get(k); return k; }, low = new Map();
    places.forEach((_, id) => piece.set(key(id), key(id)));
    for (let i = 0; i < index.count; i += 3) for (const k of [1, 2]) piece.set(rootOf(key(index.getX(i + k))), rootOf(key(index.getX(i))));
    places.forEach((p, id) => { const k = rootOf(key(id)); low.set(k, Math.min(low.get(k) ?? Infinity, p.y)); });
    const single = [...new Set([...sides.values()].filter((ids) => ids.length === 2).flat())], ofVeil = (id) => low.get(rootOf(key(id))) < 1.2;
    const rim = single.filter((id) => !ofVeil(id)).map((id) => places[id]), seam = single.filter((id) => ofVeil(id) && places[id].y > 1.45).map((id) => places[id]);
    assert.ok(rim.length >= 20, `${tier}: the underside has ${rim.length} corners at its inner end`);
    const head = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...trianglesOf(parts.skin), ...trianglesOf(parts.cloth)], 3)), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), way = new THREE.Vector3();
    let least = Infinity;
    for (const p of rim) {
      way.set(p.x, 0, p.z - axis.z);
      const from = new THREE.Vector3(0, p.y, axis.z), own = way.length();
      const skin = ray.set(from, way.normalize()) ?? ray.intersectObject(head, false).at(-1)?.distance ?? 0;
      least = Math.min(least, skin - own);
      assert.ok(skin - own > 0.004, `${tier}: at ${show(p)} the head cloth ends ${mm(own - skin)} before the head`);
    }
    // The upper seam of the veil lies in the wound cloth, which goes round outside it.
    const wound = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(trianglesOf(scarf, { places, wanted: (id) => !ofVeil(id) }), 3)), head.material);
    assert.ok(seam.length > 8, `${tier}: the veil has ${seam.length} corners at its upper seam`);
    for (const p of seam) {
      way.set(p.x, 0, p.z - axis.z);
      const own = way.length(), over = ray.set(new THREE.Vector3(0, p.y, axis.z), way.normalize()) ?? ray.intersectObject(wound, false).at(-1)?.distance ?? 0;
      assert.ok(over > own + 0.001, `${tier}: at ${show(p)} the seam of the veil lies ${mm(own - over)} outside the head cloth`);
    }
    // The nearest face at every point of a picture of her head, 1.5 mm to a point. Where it shows its back, one looks into the cloth.
    const STEP = 0.0015, half = 0.32, size = Math.ceil(half * 2 / STEP), middle = new THREE.Vector3(0, axis.y - 0.02, axis.z), faces = Object.entries(parts).flatMap(([part, m]) => { const list = trianglesOf(m), own = []; for (let i = 0; i < list.length; i += 9) if (Math.max(list[i + 1], list[i + 4], list[i + 7]) > 1) own.push([part, list.slice(i, i + 9)]); return own; });
    let worst = 0, from = '';
    const [right, up, to, p] = Array.from({ length: 4 }, () => new THREE.Vector3());
    for (let k = 0; k < 24; k++) for (const rise of [-0.8, -0.4, -0.15, 0, 0.3]) {
      const turn = (k / 24) * Math.PI * 2, depth = new Float32Array(size * size).fill(-Infinity), back = new Uint8Array(size * size);
      to.set(Math.sin(turn) * Math.cos(rise), Math.sin(rise), Math.cos(turn) * Math.cos(rise));
      right.set(Math.cos(turn), 0, -Math.sin(turn));
      up.crossVectors(to, right);
      for (const [part, own] of faces) {
        const [a, b, c] = [0, 3, 6].map((i) => { p.set(own[i], own[i + 1], own[i + 2]).sub(middle); return [(p.dot(right) + half) / STEP, (p.dot(up) + half) / STEP, p.dot(to)]; }), area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
        if (Math.abs(area) < 1e-9) continue;
        for (let y = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))); y <= Math.min(size - 1, Math.max(a[1], b[1], c[1])); y++) for (let x = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))); x <= Math.min(size - 1, Math.max(a[0], b[0], c[0])); x++) {
          const v = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / area, w = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area;
          if (v < 0 || w < 0 || v + w > 1) continue;
          // At a corner of a hanging end its two sides lie in one plane, and only the one that faces the eye is drawn.
          const d = a[2] + v * (b[2] - a[2]) + w * (c[2] - a[2]) - (area < 0 ? 0.0003 : 0), at = y * size + x;
          if (d > depth[at]) { depth[at] = d; back[at] = Number(area < 0 && part === 'scarf'); }
        }
      }
      const open = back.reduce((sum, x) => sum + x, 0) * STEP * STEP * 1e4;
      if (open > worst) [worst, from] = [open, `turn ${k * 15}°, ${rise}`];
    }
    assert.ok(worst < 0.1, `${tier}: ${worst.toFixed(2)} cm² of the inside of the head cloth are seen (${from})`);
    notes.push(`${tier}: ${rim.length} corners, at least ${mm(least)} inside; ${worst.toFixed(2)} cm² of its inside from 120 sides`);
  }
  return notes.join('; ');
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
  return { staging, settle, tick, change, group: staging.group, open: (event, stage, era) => staging.setStage(event, stage, era) };
};
const civilians = (f) => sculptsIn(f.group).filter((s) => /, sculpted \d+$/.test(s.parent.name));
/** A scene with sculpted men and women, for each era. */
const sceneOf = (era) => (['mishkan', 'shiloh', 'givon'].includes(era) ? ['yovel', 'yovel_sanhedrin'] : ['sukkos', 'sukkos_shiloach_drawing']);
/** The colour that a garment has on the screen, but for its weave: the dye lies in the corners. */
const dyeOn = (mesh) => { const at = mesh.geometry.getAttribute('color'), { r, g, b } = mesh.material.color; return new THREE.Color(r, g, b).multiply(at ? new THREE.Color(at.getX(0), at.getY(0), at.getZ(0)) : new THREE.Color(1, 1, 1)).getHexString(); };

for (const era of ERAS) for (const quality of ['high', 'ultra']) await check(`festivals: ${era}: ${quality}: in all scenes: Biblical dress alone, four of a crowd, men and women, grown, and ${era === 'bayis_rishon' ? 'shoes exactly outside Har HaBayis' : 'all barefoot by the Mishkan'}`, async () => {
  const f = festival(quality), count = { stages: 0, men: 0, women: 0, shod: 0, barefoot: 0 }, looks = new Set();
  for (const { id } of FESTIVAL_EVENTS) for (const stage of getEventForEra(id, era)?.stages ?? []) {
    f.open(id, stage.id, era);
    await f.settle();
    const people = civilians(f), crowds = new Map();
    if (people.length) count.stages++;
    const strange = sculptsIn(f.group).find((s) => /pilgrim|shlishi/.test(s.name));
    assert.ok(!strange, `${id}/${stage.id}: ${strange?.name} in ${era}`);
    for (const s of people) {
      const at = placeOf(s.parent), where = `${quality}, ${id}/${stage.id}: ${s.parent.name} ${show(at)}`, { id: zone, level } = kedushahZoneAt(era, at.x / AMAH, at.z / AMAH);
      const name = s.parent.name.replace(/, sculpted.*/, ''), woman = s.name.endsWith(WOMAN), shoes = all(s, (o) => o.name === 'shoe').length;
      crowds.set(name, (crowds.get(name) ?? 0) + 1);
      assert.ok(PEOPLE.some((p) => s.name.endsWith(p)), `${where} is ${s.name}`);
      assert.ok(level < 7, `${where}: one of a crowd in ${zone}`);
      if (woman) assert.ok(level < 6, `${where}: a woman in ${zone}`);
      assert.equal(shoes, era === 'bayis_rishon' && level < 3 ? 2 : 0, `${where}: ${shoes} shoes in ${zone} (Berachos 9:5)`);
      const meshes = all(s, (o) => o.isSkinnedMesh), tall = boxOf(meshes.flatMap((m) => drawnAt(m)));
      assert.ok(tall.max.y - at.y > 1.45 && tall.max.y - at.y < 1.95, `${where}: ${(tall.max.y - at.y).toFixed(2)} m tall`);
      assert.ok(Math.abs(tall.min.y - at.y) < 0.02 || shoes, `${where}: the feet are ${mm(tall.min.y - at.y)} from the ground`);
      if (woman) {
        const stocking = meshes.filter((o) => partOf(o) === 'stocking');
        assert.ok(stocking.length === 1 && seen(stocking[0]), `${where}: no stockings`);
      }
      looks.add(meshes.filter((o) => ['cloth', 'mantle', 'sash', 'scarf'].includes(partOf(o))).map(dyeOn).join());
      count[woman ? 'women' : 'men']++;
      count[shoes ? 'shod' : 'barefoot']++;
    }
    // The people in the inner and in the outer court are two crowds of one name.
    for (const [name, n] of crowds) assert.ok(n <= 4 * all(f.group, (o) => o.name === `${name} nearest` && seen(o.parent)).length, `${id}/${stage.id}: ${n} of ${name}`);
  }
  f.staging.dispose();
  assert.ok(count.men > 3 && count.women > 3 && count.barefoot > 3 && (count.shod > 3) === (era === 'bayis_rishon') && looks.size > 4, `too few to prove anything: ${JSON.stringify(count)}, ${looks.size} looks`);
  return `${count.stages} scenes with sculpts: ${count.men} men, ${count.women} women in ${looks.size} sets of colours; ${count.barefoot} without shoes, ${count.shod} with them`;
});

await check('festivals: the Second and the Third Temple keep their own dress, and low and medium ask for no file', async () => {
  const f = festival('high'), notes = [];
  for (const [era, own] of [['bayis_sheni', /pilgrim/], ['bayis_sheni_ezra', /pilgrim/], ['bayis_shlishi', /shlishi/]]) {
    f.open(...sceneOf(era), era);
    await f.settle();
    const people = civilians(f);
    assert.ok(people.length > 0, `${era}: nobody is sculpted`);
    for (const s of people) assert.match(s.name, own, era);
    notes.push(`${era}: ${people.length}`);
  }
  f.staging.dispose();
  network.asked.length = 0;
  for (const era of ERAS) for (const quality of ['low', 'medium']) {
    const g = festival(quality);
    g.open(...sceneOf(era), era);
    await g.tick(20);
    assert.equal(sculptsIn(g.group).length, 0, `${era}, ${quality}`);
    assert.ok(all(g.group, (o) => o.isMesh && / nearest$/.test(o.name) && seen(o)).length > 0, `${era}, ${quality}: the simple people are not there`);
    g.staging.dispose();
  }
  assert.deepEqual(network.asked.filter((p) => /biblical/.test(p)), []);
  return notes.join(', ');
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

await check('festivals: another era, no scene, a lower quality and the end give back every geometry, material, skeleton and picture', async () => {
  const book = ledger(), notes = [];
  try {
    for (const [i, [how, leave, left]] of [
      ['the Second Temple', (f) => f.open(...sceneOf('bayis_sheni'), 'bayis_sheni'), /biblical/], ['the Third Temple', (f) => f.open(...sceneOf('bayis_shlishi'), 'bayis_shlishi'), /biblical/],
      ['no festival', (f) => f.open(null, null, 'bayis_rishon'), /./], ['medium', (f) => f.change('medium'), /./], ['the end', (f) => f.staging.dispose(), /./],
    ].entries()) {
      const f = festival('ultra'), era = ERAS[(i + 3) % 4];
      f.open(...sceneOf(era), era);
      await f.settle();
      book.note(f.group);
      const [people, things] = [civilians(f).length, book.held.size];
      assert.ok(people >= 3 && things > 30, `${era}, ${how}: ${people} people with ${things} things`);
      leave(f);
      if (how !== 'the end') await f.tick(6);
      assert.deepEqual(sculptsIn(f.group).map((s) => s.name).filter((name) => left.test(name)), [], `${how}: sculpts are left`);
      if (how !== 'the end') f.staging.dispose();
      assert.deepEqual([...book.held.values()], [], `${how}: something is still held`);
      notes.push(`${era}, ${how}: ${things} things of ${people} people`);
    }
  } finally { book.end(); }
  return notes.join('; ');
});

await check('festivals: from ultra to high the files of the other tier come, and nothing of the first one stays', async () => {
  const book = ledger();
  try {
    const f = festival('ultra');
    f.open(...sceneOf('bayis_rishon'), 'bayis_rishon');
    await f.settle();
    book.note(f.group);
    const [before, things] = [civilians(f).length, book.held.size];
    network.asked.length = 0;
    f.change('high');
    await f.tick(4);
    await f.settle();
    assert.equal(civilians(f).length, before);
    assert.ok(network.asked.some((p) => /lite\/hero_biblical_/.test(p)) && !network.asked.some((p) => /hd\/hero_/.test(p)), network.asked.join());
    f.staging.dispose();
    assert.deepEqual([...book.held.values()], []);
    return `${before} people, ${things} things`;
  } finally { book.end(); }
});

await check('festivals: when a file is missing (404) the simple people of that crowd stay, all of them, and nothing breaks', async () => {
  network.missing = /hero_biblical_/;
  try {
    network.asked.length = 0;
    const f = festival('high');
    f.open(...sceneOf('bayis_rishon'), 'bayis_rishon');
    await f.tick(80);
    assert.ok(network.asked.some((p) => /hero_biblical_/.test(p)), 'nobody asked for the file');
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
console.log('5. Avodah');
// ---------------------------------------------------------------------------

scope.releaseAll();
const { buildAvodahSequences } = await load('builders/avodahSequences'), { MEIL_HEMS } = await load('builders/kohanim');
const { DEFAULT_SEQUENCE_STATE, AVODAH_SEQUENCES, INDIVIDUAL_KORBAN_SEQUENCE_IDS, getSequenceForEra } = await load('data/sequences');
const avodah = (quality) => {
  const named = (name, ...children) => { const group = new THREE.Group(); for (const child of children) group.add(child); group.name = name; return group; };
  const kohanim = named('', named('gadol', named('body', ...Object.values(MEIL_HEMS).map((name) => named(name)))));
  const skin = new Proxy({ normalFromAlbedo: plain }, { get: (own, name) => own[name] ?? (typeof name === 'string' ? plain() : undefined) });
  const made = buildAvodahSequences(library, skin, { kohanim }), root = new THREE.Group().add(made.group, made.eraGroup);
  let time = 0;
  const tick = async (rounds) => { for (let i = 0; i < rounds; i++) { await pause(); made.update(time += 1 / 30); } root.updateMatrixWorld(true); };
  const change = (next) => { setQuality(next); made.setQuality(next); };
  change(quality);
  return {
    made, root, tick, change,
    /** Shows one stage, and waits until each person that may be sculpted is: a stage has its people in groups of their own. */
    async open(era, sequenceId, stageIndex) {
      made.apply({ ...DEFAULT_SEQUENCE_STATE, ...getSequenceForEra(sequenceId, era).stages[stageIndex].sceneState, active: true, sequenceId, stageIndex, realism: 'realistic' }, era);
      await tick(12);
      for (let last = -1, now = sculptsIn(root).length, i = 0; i < 60 && now !== last; i++) { last = now; await tick(6); now = sculptsIn(root).length; }
    },
  };
};
/** Whoever is no Kohen, no Levi and no Kohen Gadol. */
const laymen = (a) => sculptsIn(a.root).filter((s) => !/kohen|levi|korban/.test(s.name));
const stagesOf = (era) => [...new Set([...Object.keys(AVODAH_SEQUENCES), ...INDIVIDUAL_KORBAN_SEQUENCE_IDS])].flatMap((sequenceId) => (getSequenceForEra(sequenceId, era)?.stages ?? []).map(({ id }, stageIndex) => ({ sequenceId, stageIndex, id })));

/** How far a place is from the nearest triangle, up to `reach`. */
const gapTo = (place, cells, reach = 0.2) => {
  let best = reach;
  const triangle = new THREE.Triangle(), on = new THREE.Vector3(), at = place.toArray();
  for (const i of cells.near(at.map((v) => v - reach), at.map((v) => v + reach))) {
    triangle.set(triangle.a.fromArray(cells.list, i), triangle.b.fromArray(cells.list, i + 3), triangle.c.fromArray(cells.list, i + 6));
    best = Math.min(best, triangle.closestPointToPoint(place, on).distanceTo(place));
  }
  return best;
};
/** The meshes of the beasts that stand within two metres. */
const beastsNear = (root, at) => all(root, (o) => o.isMesh && seen(o) && !/shadow/.test(o.name) && (() => { for (let p = o; p; p = p.parent) if (/^(?:sculpted-animal|korban_(?:olah_bull|lamb|nekevah|olah|asham_ayil)$|kivsei_hatamid)/.test(p.name)) return placeOf(p).distanceTo(at) < 2; return false; })());

for (const era of ERAS) await check(`avodah: ${era}: the owner of an offering, the elders and the officer of the watch wear Biblical dress in every scene, barefoot, with whole garments, and lay their hands on the beast`, async () => {
  const count = { scenes: 0, people: 0, leaning: 0 }, looks = new Set(), rest = {}, compared = {}, faults = [];
  for (const quality of era === 'bayis_rishon' ? ['high', 'ultra'] : [era === 'shiloh' ? 'ultra' : 'high']) {
    const a = avodah(quality), tier = quality === 'high' ? 'lite' : 'hd';
    rest[tier] ??= Object.fromEntries(all(templates[`${tier}/${MAN}`], (o) => o.isSkinnedMesh).map((m) => [partOf(m), drawnAt(m)]));
    for (const { sequenceId, stageIndex, id } of stagesOf(era)) {
      await a.open(era, sequenceId, stageIndex);
      const strange = sculptsIn(a.root).find((s) => /pilgrim|shlishi/.test(s.name));
      assert.ok(!strange, `${id}: ${strange?.name}`);
      const men = laymen(a);
      if (men.length) count.scenes++;
      for (const s of men) {
        const at = placeOf(s.parent), where = `${quality}, ${id}: ${s.parent.name} ${show(at)}`;
        assert.ok(s.name.endsWith(MAN), `${where} is ${s.name}`);
        assert.equal(all(s, (o) => o.name === 'shoe').length, 0, `${where} has shoes on holy ground (Berachos 9:5)`);
        const meshes = Object.fromEntries(all(s, (o) => o.isSkinnedMesh).map((m) => [partOf(m), m])), tall = boxOf(Object.values(meshes).flatMap((m) => drawnAt(m)));
        assert.ok(Math.abs(tall.min.y - at.y) < 0.03, `${where}: his feet are ${mm(tall.min.y - at.y)} from the floor`);
        assert.ok(tall.max.y - at.y > 1.3 && tall.max.y - at.y < 1.95, `${where}: ${(tall.max.y - at.y).toFixed(2)} m tall`);
        looks.add(['mantle', 'sash', 'scarf'].map((part) => dyeOn(meshes[part])).join());
        for (const [what, text] of layerFaults(MAN, meshes, rest[tier], `${where} leans on`, compared)) faults.push(`${what}: ${text}`);
        // The Semichah: both palms on the head of the beast (Vayikra 1:4; Menachos 93a).
        // Of the three elders of `korbanosStage` the first one stands at the head.
        const beast = /semichah|_1_|midday_korbanos/.test(id) && s === men[0] ? beastsNear(a.root, at) : null;
        if (beast) {
          const skin = new Cells(beast.flatMap((o) => trianglesOf(o)), 0.05);
          for (const side of ['handL', 'handR']) {
            const hand = placeOf(s.getObjectByName(side)), gap = gapTo(hand, skin);
            assert.ok(gap < 0.13, `${where}: ${side} is ${mm(gap)} from the beast, of ${beast.length} meshes`);
          }
          count.leaning++;
        }
        count.people++;
      }
    }
    a.made.dispose?.();
  }
  assert.deepEqual(faults, []);
  assert.ok(count.people >= 13 && count.leaning >= 5 && looks.size >= 3, `too few to prove anything: ${JSON.stringify(count)}, ${looks.size}`);
  return `${count.scenes} scenes, ${count.people} men in ${looks.size} sets of colours, ${count.leaning} with their hands on a beast`;
});

await check('avodah: the Second Temple keeps its own dress and the watch of the Third as it was, and low and medium ask for no file', async () => {
  const notes = [];
  for (const [era, own] of [['bayis_sheni', /pilgrim_man/], ['bayis_sheni_ezra', /pilgrim_man/], ['bayis_shlishi', /pilgrim_man/]]) {
    const a = avodah('high');
    let people = 0;
    for (const { sequenceId, stageIndex, id } of stagesOf(era).filter(({ id }) => /night_watch|midday_korbanos|olah_1_semichah/.test(id))) {
      await a.open(era, sequenceId, stageIndex);
      for (const s of laymen(a)) { assert.match(s.name, own, `${era}, ${id}`); people++; }
    }
    a.made.dispose?.();
    assert.ok(people > 0, `${era}: nobody`);
    notes.push(`${era}: ${people}`);
  }
  network.asked.length = 0;
  for (const quality of ['low', 'medium']) {
    const a = avodah(quality);
    for (const era of ERAS) {
      const { sequenceId, stageIndex } = stagesOf(era).find(({ id }) => id === 'daily_midday_korbanos');
      await a.open(era, sequenceId, stageIndex);
      assert.equal(sculptsIn(a.root).length, 0, `${era}, ${quality}`);
      assert.ok(all(a.root, (o) => o.name === 'person of the service' && seen(o)).length > 0, `${era}, ${quality}: the simple owner is not there`);
    }
    a.made.dispose?.();
  }
  assert.deepEqual(network.asked.filter((p) => /hero_/.test(p)), []);
  return notes.join(', ');
});

await check('avodah: another era, another scene, a lower quality, another tier and the end give back every geometry, material, skeleton and picture', async () => {
  const book = ledger(), notes = [], at = (era, wanted) => { const { sequenceId, stageIndex } = stagesOf(era).find(({ id }) => id === wanted); return [era, sequenceId, stageIndex]; };
  try {
    for (const [i, [how, leave, left]] of [
      ['the Second Temple', (a) => a.open(...at('bayis_sheni', 'daily_midday_korbanos')), /biblical/], ['a scene without him', (a) => a.open(...at('shiloh', 'evening_lamps')), /biblical/],
      ['medium', (a) => { a.change('medium'); return a.tick(4); }, /./], ['the end', (a) => a.made.dispose?.(), /./],
    ].entries()) {
      const a = avodah('ultra'), era = ['mishkan', 'shiloh', 'givon', 'bayis_rishon'][i];
      await a.open(...at(era, i % 2 ? 'olah_1_semichah' : 'daily_midday_korbanos'));
      const men = laymen(a);
      for (const s of men) book.note(s.parent);
      const things = book.held.size;
      assert.ok(men.length > 0 && things > 15, `${era}, ${how}: ${men.length} people with ${things} things`);
      await leave(a);
      assert.deepEqual(sculptsIn(a.root).map((s) => s.name).filter((name) => left.test(name)), [], `${how}: sculpts are left`);
      if (how !== 'the end') a.made.dispose?.();
      assert.deepEqual([...book.held.values()], [], `${how}: something is still held`);
      notes.push(`${era}, ${how}: ${things} things`);
    }
  } finally { book.end(); }
  return notes.join('; ');
});

await check('avodah: when a file is missing (404) the simple owner stays, and nothing breaks', async () => {
  network.missing = /hero_biblical_/;
  try {
    network.asked.length = 0;
    const a = avodah('high'), { sequenceId, stageIndex } = stagesOf('bayis_rishon').find(({ id }) => id === 'daily_midday_korbanos');
    await a.open('bayis_rishon', sequenceId, stageIndex);
    assert.ok(network.asked.some((p) => /hero_biblical_man/.test(p)), 'nobody asked for the file');
    assert.equal(laymen(a).length, 0);
    const simple = all(a.root, (o) => o.name === 'person of the service' && seen(o) && all(o, (m) => m.isMesh && seen(m)).length > 0);
    assert.ok(simple.length > 0, 'the simple owner has gone');
    a.made.dispose?.();
  } finally { network.missing = null; }
});

await vite.close();
console.log(`\n${ran - failures.length - skips.length} of ${ran} checks passed`);
process.exit(failures.length || skips.length ? 1 : 0);
