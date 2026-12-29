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

await check('files: the same twenty bones as the people of the Second Temple, in the same places by size but for the arms, which lean a little farther out, with four weights that make one', () => {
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
        const wanted = bone.at.clone().multiplyScalar(scale);
        if (/^(?:forearm|hand)[LR]$/.test(bone.name)) {
          // Their arms lean farther out, so that the hands are beside the wide garments also at rest. Each part of an arm keeps its length and leans only sideways.
          const [from, was] = [own, model].map((list) => list.find((b) => b.name === bone.parent).at), part = same.at.clone().sub(from), usual = wanted.sub(was.clone().multiplyScalar(scale)), side = Math.sign(bone.at.x);
          const farther = Math.atan2(part.x * side, -part.y) - Math.atan2(usual.x * side, -usual.y);
          assert.ok(Math.abs(part.length() - usual.length()) < 0.002 && Math.abs(part.z - usual.z) < 0.002 && farther > 0 && farther < 0.16, `${name}: ${bone.name} leans ${farther.toFixed(3)} farther out, ${mm(part.length() - usual.length())} longer`);
        } else assert.ok(same.at.distanceTo(wanted) < 0.002, `${name}: ${bone.name} is in another place`);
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
    // In a hand that is closed the geometry is another one with the same corners in the same order.
    const own = Object.values(templates).flatMap((root) => all(root, (o) => o.isSkinnedMesh && o.name === mesh.name && o.geometry.attributes.position.count === position.count))[0];
    assert.ok(own, `${mesh.name}: no model has these ${position.count} corners`);
    const rest = drawnAt(own), names = boneNamesOf(own), nose = Math.max(...rest.filter((p, i) => names[i] === 'head').map((p) => p.z));
    chins.set(position, { rest, chin: Math.min(...rest.filter((p, i) => names[i] === 'head' && Math.abs(p.x) < 0.02 && p.z > nose - 0.05).map((p) => p.y)) });
  }
  const { rest, chin } = chins.get(position);
  const [a, b, c] = ids.map((id) => rest[id].clone()), down = b.clone().sub(a).cross(c.clone().sub(a)).normalize().y;
  // The neck is a column of 53 mm about its axis. What stands out farther than 70 mm is the tip of the chin.
  const out = Math.hypot((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3 + 0.016);
  return (a.y + b.y + c.y) / 3 > chin || down < -0.4 || out > 0.07 ? 'jaw' : 'neck';
};

/** The views of eyes that are above the ground. Where the ground goes up, a level view from that side comes out of it. */
const viewsAbove = (floor) => VIEWS.filter(([turn, rise]) => Math.sin(rise) >= floor(Math.sin(turn) * Math.cos(rise), Math.cos(turn) * Math.cos(rise)) - floor(0, 0));

for (const tier of TIERS) await check(`dress: ${tier}: of the woman one sees her face and her hands and nothing else bare, from every side, from above and from below, in every pose, on a slope and in a turn`, async () => {
  let looks = 0, stocking = 0, throat = 0, chin = 0;
  const judge = ({ root, where, floor = () => 0 }) => {
    const { most } = seenFrom(root, belowChin, VIEWS, floor);
    looks++;
    assert.ok(most['skin:face'] > 60 && most['skin:hand'] > 20 && (most['cloth:leg'] ?? 0) + (most['cloth:body'] ?? 0) > 1000 && most['mantle:body'] > 300 && most['scarf:face'] > 100, `${where}: the picture shows nobody: ${JSON.stringify(most)}`);
    for (const region of ['arm', 'body', 'leg', 'foot']) assert.ok((most[`skin:${region}`] ?? 0) < 0.35, `${where}: ${most[`skin:${region}`]?.toFixed(1)} cm² of bare ${region}`);
    assert.ok(!Object.keys(most).some((key) => /^hair/.test(key)), `${where}: her hair is seen`);
    // Of a stocking one sees the toes below the hem. An eye below the ground is no eye.
    const { most: above, highest } = seenFrom(root, undefined, viewsAbove(floor), floor);
    [throat, chin] = [Math.max(throat, most['skin:neck'] ?? 0), Math.max(chin, most['skin:jaw'] ?? 0)];
    assert.ok((most['skin:neck'] ?? 0) < 0.35, `${where}: ${most['skin:neck']?.toFixed(1)} cm² of bare neck`);
    stocking = Math.max(stocking, above['stocking:leg'] ?? 0);
    assert.ok((above['stocking:leg'] ?? 0) < 10 && (highest['stocking:leg'] ?? 0) < 0.13, `${where}: ${above['stocking:leg']?.toFixed(0)} cm² of the leg, in its stocking, up to ${mm(highest['stocking:leg'] ?? 0)}`);
  };
  inPoses(WOMAN, tier, judge);
  await onWays(WOMAN, tier, judge);
  return `${looks} moments, ${VIEWS.length} views each; at most ${throat.toFixed(2)} cm² of the neck, ${chin.toFixed(1)} cm² of the jaw, and ${stocking.toFixed(0)} cm² of a stocking above the foot`;
});

/** Eyes near the ground: rings of them round the middle of a person, as [distance, how many]. The first three are below her gown, well inside its hem. */
const LOW_EYES = [[0, 1], [0.08, 6], [0.16, 8], [0.24, 10], [0.32, 10], [0.45, 10], [0.7, 8], [1.2, 8], [2.2, 8]];
/**
 * What eyes 25 mm above the ground see of a person when they look up. A cloth is drawn from one side, so such an eye looks through the back of it.
 * `pixels`: of the faces that are seen, by part and region, the most in one picture. Each picture looks at the neck, 200 by 200 looks, 53 degrees wide.
 * `reached`: all triangles of skin besides the face, the jaw and the hands that a ray from such an eye reaches, aimed at the middle of the triangle and near its corners.
 */
const fromBelow = (root, floor = () => 0, eyes = LOW_EYES) => {
  const faces = [], bone = (name) => placeOf(root.getObjectByName(name)), joints = { hands: [bone('handL'), bone('handR')], neck: bone('neck') };
  for (const mesh of all(root, (o) => o.isMesh && seen(o))) {
    const places = drawnAt(mesh), names = mesh.isSkinnedMesh ? boneNamesOf(mesh) : null, { index } = mesh.geometry;
    for (let i = 0; i < index.count; i += 3) {
      const ids = [0, 1, 2].map((k) => index.getX(i + k)), corners = ids.map((id) => places[id]), normal = corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0]));
      if (normal.lengthSq() > 1e-18) faces.push({ corners, normal, d: normal.dot(corners[0]), id: `${mesh.name} ${i}`, key: names ? `${partOf(mesh)}:${belowChin(regionOf(names[ids[0]]), corners, joints, mesh, ids)}` : mesh.name });
    }
  }
  const bare = faces.filter(({ key }) => /^skin:/.test(key) && !/^skin:(?:face|jaw|hand)$/.test(key));
  const middle = placeOf(root), size = 200, near = 0.004, [ahead, right, up, p] = Array.from({ length: 4 }, () => new THREE.Vector3());
  const pixels = {}, reached = new Map(), stands = floor(middle.x, middle.z);
  for (const [r, count] of eyes) for (let k = 0; k < count; k++) {
    const turn = (k / count) * Math.PI * 2 + r * 9, x = middle.x + r * Math.sin(turn), z = middle.z + r * Math.cos(turn), eye = new THREE.Vector3(x, middle.y + floor(x, z) - stands + 0.025, z);
    const front = faces.filter(({ normal, d }) => normal.dot(eye) > d);
    // The picture. The nearest face wins.
    ahead.subVectors(joints.neck, eye).normalize();
    right.set(0, 1, 0).cross(ahead);
    if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
    right.normalize();
    up.crossVectors(ahead, right);
    const depth = new Float32Array(size * size), owner = new Int32Array(size * size).fill(-1);
    front.forEach(({ corners }, f) => {
      const at = corners.map((v) => { p.subVectors(v, eye); return [p.dot(right), p.dot(up), p.dot(ahead)]; }), shape = [];
      // What lies behind the eye is cut off.
      at.forEach((a, i) => { const b = at[(i + 1) % 3]; if (a[2] >= near) shape.push(a); if (a[2] >= near !== b[2] >= near) { const t = (near - a[2]) / (b[2] - a[2]); shape.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, near]); } });
      const flat = shape.map((v) => [(v[0] / v[2] + 0.5) * size, (v[1] / v[2] + 0.5) * size, 1 / v[2]]);
      for (let i = 1; i + 1 < flat.length; i++) {
        const [a, b, c] = [flat[0], flat[i], flat[i + 1]], area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
        if (Math.abs(area) < 1e-12) continue;
        for (let y = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))); y <= Math.min(size - 1, Math.max(a[1], b[1], c[1])); y++) for (let x2 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))); x2 <= Math.min(size - 1, Math.max(a[0], b[0], c[0])); x2++) {
          const v = ((x2 - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / area, w = ((b[0] - a[0]) * (y - a[1]) - (x2 - a[0]) * (b[1] - a[1])) / area;
          if (v < 0 || w < 0 || v + w > 1) continue;
          const nearness = a[2] + v * (b[2] - a[2]) + w * (c[2] - a[2]), cell = y * size + x2;
          if (nearness > depth[cell]) { depth[cell] = nearness; owner[cell] = f; }
        }
      }
    });
    const now = {};
    for (const f of owner) if (f >= 0) now[front[f].key] = (now[front[f].key] ?? 0) + 1;
    for (const [key, n] of Object.entries(now)) { const where = `${key}${r < 0.2 ? ' from below her gown' : ''}`; pixels[where] = Math.max(pixels[where] ?? 0, n); }
    // The rays.
    for (const face of bare) {
      if (reached.has(face.id) || face.normal.dot(eye) <= face.d) continue;
      const [a, b, c] = face.corners;
      for (const [u, v, w] of [[1 / 3, 1 / 3, 1 / 3], [0.9, 0.05, 0.05], [0.05, 0.9, 0.05], [0.05, 0.05, 0.9]]) {
        const to = new THREE.Vector3().addScaledVector(a, u).addScaledVector(b, v).addScaledVector(c, w), ray = new THREE.Ray(eye, to.clone().sub(eye).normalize()), far = to.distanceTo(eye) - 1e-5;
        if (front.some(({ corners: [q, s, t] }) => { const hit = ray.intersectTriangle(q, s, t, true, p); return hit && hit.distanceTo(eye) < far; })) continue;
        reached.set(face.id, `${face.key} at ${show(to)} from an eye ${mm(r)} from her middle`);
        break;
      }
    }
  }
  return { pixels, reached };
};
for (const tier of TIERS) await check(`dress: ${tier}: an eye 25 mm above the ground, below her gown or up to 2.2 m from her, sees no skin of the woman but her face and her hands, in every pose, on a slope and in a turn`, async () => {
  let looks = 0, dark = Infinity, face = 0;
  const judge = ({ root, where, floor = () => 0 }) => {
    const { pixels, reached } = fromBelow(root, floor);
    looks++;
    assert.deepEqual([...reached.values()].slice(0, 5), [], `${where}: rays from the ground reach ${reached.size} triangles of skin`);
    const bare = Object.entries(pixels).filter(([key]) => /^skin:|^hair/.test(key) && !/^skin:(?:face|jaw|hand)(?: |$)/.test(key));
    assert.deepEqual(bare, [], `${where}: skin in the pictures from the ground`);
    // Below her gown one looks into a dark cloth. Only when she bows or leans on something her face comes forward out of the column of her gown, and then it is in front of her.
    if (!/bows|bends|leans on/.test(where)) assert.ok(!pixels['skin:face from below her gown'] && !pixels['skin:jaw from below her gown'], `${where}: below her gown one sees her face: ${JSON.stringify(pixels)}`);
    dark = Math.min(dark, (pixels['cloth:leg from below her gown'] ?? 0) + (pixels['cloth:body from below her gown'] ?? 0));
    face = Math.max(face, pixels['skin:face'] ?? 0);
  };
  inPoses(WOMAN, tier, judge);
  await onWays(WOMAN, tier, judge);
  assert.ok(dark > 2000 && face > 40, `the pictures show nobody: at least ${dark} looks at the cloth from below and at most ${face} at her face`);
  return `${looks} moments, ${LOW_EYES.reduce((sum, [, n]) => sum + n, 0)} eyes each`;
});

for (const tier of TIERS) await check(`dress: ${tier}: of the man one sees no arm above the wrist, no body, and his legs only below the hem of the under-tunic`, async () => {
  let looks = 0, leg = 0, wrist = 0, throat = 0;
  const judge = ({ root, where, floor = () => 0 }) => {
    const { most, highest } = seenFrom(root, atEdges, viewsAbove(floor), floor);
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
/** How far the cut of a cloth at a height goes from one side to the other (axis 0) or from the front to the back (axis 2). */
const acrossAt = (list, y, axis) => {
  let [low, high] = [Infinity, -Infinity];
  for (let i = 0; i < list.length; i += 9) for (const [p, q] of [[i, i + 3], [i + 3, i + 6], [i + 6, i]]) {
    const [a, b] = [list[p + 1], list[q + 1]];
    if ((a - y) * (b - y) > 0 || a === b) continue;
    const at = list[p + axis] + ((list[q + axis] - list[p + axis]) * (y - a)) / (b - a);
    [low, high] = [Math.min(low, at), Math.max(high, at)];
  }
  assert.ok(high > low, `no cloth at ${y} m`);
  return high - low;
};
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
        const [chest, waist, hips] = [girthAt(cloth, 1.2), girthAt(cloth, 1.0), girthAt(cloth, 0.86)];
        assert.ok(waist > chest && hips > chest, `${tier}: girths of ${chest.toFixed(2)}, ${waist.toFixed(2)} and ${hips.toFixed(2)} m at the chest, the waist and the hips`);
      }
      // What one sees of her from in front: every 2 cm from the arms to the hem she is as wide as just above it, or wider. Nothing is drawn in at the waist (1.0 m).
      const heights = Array.from({ length: 58 }, (_, i) => 1.25 - i * 0.02), wide = heights.map((y) => acrossAt(cloth, y, 0)), at = (y) => acrossAt(cloth, y, 0);
      for (let i = 1; i < wide.length; i++) assert.ok(wide[i] > wide[i - 1] - 0.0015, `${tier}, ${parts.join(' and ')}: ${mm(wide[i - 1])} wide at ${heights[i - 1].toFixed(2)} m and ${mm(wide[i])} at ${heights[i].toFixed(2)} m`);
      const bust = Math.max(...[1.12, 1.14, 1.16, 1.18, 1.2, 1.22].map(at));
      for (const y of [1.06, 1.03, 1.0, 0.97, 0.94]) assert.ok(at(y) >= bust, `${tier}, ${parts.join(' and ')}: ${mm(at(y))} wide at the waist, ${y} m, and ${mm(bust)} at the bust`);
      // And from the side, where the simlah ends higher in front than behind.
      const [deepest, waistDeep] = [Math.max(...[1.12, 1.16, 1.2].map((y) => acrossAt(cloth, y, 2))), acrossAt(cloth, 1.0, 2)];
      assert.ok(waistDeep >= deepest, `${tier}, ${parts.join(' and ')}: ${mm(waistDeep)} deep at the waist and ${mm(deepest)} at the bust`);
      if (parts.length === 2) notes.push(`${mm(bust)} wide at the bust, ${mm(at(1.0))} at the waist, ${mm(at(0.86))} at the hips`);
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
    // The ends of the sash that hang down in front. Above them it is wound round the tunic and presses into it.
    ['tunic through the hanging sash', ['sash', (p) => p.y < 1.03], ['mantle', (p, b) => !ofArm(b)]], ['under-tunic through the hanging sash', ['sash', (p) => p.y < 1.03], ['cloth', () => true]],
  ],
  [WOMAN]: [
    ['leg through gown', ['cloth', (p, b) => !ofArm(b)], ['stocking', () => true]], ['arm through sleeve', ['cloth', (p, b) => ofArm(b)], ['skin', (p, b) => /forearm|upperArm/.test(b)]],
    ['hand through gown', ['cloth', (p, b) => !ofArm(b)], ['skin', (p, b) => b === 'hand']], ['hand through simlah', ['mantle', () => true], ['skin', (p, b) => b === 'hand']],
    ['gown through simlah', ['mantle', (p) => p.y < 1.44], ['cloth', (p, b) => !ofArm(b) && p.y < 1.44]], ['sleeve through simlah', ['mantle', (p) => p.y < 1.44], ['cloth', (p, b) => ofArm(b)], ARMS_DOWN],
    ['hand through veil', ['scarf', () => true], ['skin', (p, b) => b === 'hand']], ['simlah through veil', ['scarf', (p) => p.y < 1.5 && outside(p)], ['mantle', outside]],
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
await check('cloth: at rest, as the file has them, both hands are free of every garment, and only the closed cuffs of the own sleeves are round the wrists', () => {
  const notes = [];
  for (const tier of TIERS) for (const name of PEOPLE) {
    const root = templates[`${tier}/${name}`], where = `${tier}/${name}`;
    root.updateMatrixWorld(true);
    const parts = Object.fromEntries(all(root, (o) => o.isSkinnedMesh).map((m) => [partOf(m), m])), rest = Object.fromEntries(Object.entries(parts).map(([part, m]) => [part, drawnAt(m)]));
    const pick = (part, wanted) => trianglesOf(parts[part], { places: rest[part], wanted: (i) => wanted(boneNamesOf(parts[part])[i]) }), hands = pick('skin', (b) => b === 'hand'), garments = Object.keys(parts).filter((part) => !/^(?:skin|eyes|hair|stocking)$/.test(part));
    assert.ok(hands.length / 9 > 300 && garments.length === (name === MAN ? 5 : 3), `${where}: ${hands.length / 9} triangles of hands, ${garments}`);
    for (const part of garments) {
      const own = pick(part, (b) => !ofArm(b)), into = crossings(hands, new Cells(own));
      assert.ok(own.length > 900, `${where}: ${part} has ${own.length / 9} triangles`);
      assert.equal(into.length, 0, `${where}: at rest the hands go through the ${part} ${into.length} times, first at ${into[0] && show(into[0])}`);
    }
    const wrists = ['handL', 'handR'].map((bone) => placeOf(root.getObjectByName(bone))), cuffs = garments.flatMap((part) => crossings(hands, new Cells(pick(part, ofArm))));
    const farthest = Math.max(0, ...cuffs.map((at) => Math.min(...wrists.map((w) => w.distanceTo(at)))));
    assert.ok(farthest < 0.06, `${where}: a sleeve goes through the hand ${mm(farthest)} from the wrist`);
    // How far the nearest garment is from the hands.
    const cells = garments.flatMap((part) => rest[part].filter((p, i) => !ofArm(boneNamesOf(parts[part])[i]))), near = Math.min(...rest.skin.filter((p, i) => boneNamesOf(parts.skin)[i] === 'hand' && i % 3 === 0).map((p) => cells.reduce((least, q) => Math.min(least, p.distanceToSquared(q)), 1))) ** 0.5;
    notes.push(`${tier} ${name.split('_')[2]}: nearest corner of a garment ${mm(near)}, cuffs within ${mm(farthest)} of the wrist`);
  }
  return notes.join('; ');
});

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
/** Whether a veil has a colour of hair, from brown to yellow. In the shade beside her face such a veil looks like hair. */
const likeHair = (veil) => { const { h, s } = new THREE.Color(`#${dyeOn(veil)}`).getHSL({}, THREE.SRGBColorSpace); return s > 0.12 && h < 0.17; };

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
        const veil = meshes.find((o) => partOf(o) === 'scarf');
        assert.ok(seen(veil) && !likeHair(veil), `${where}: her veil has the colour of hair, ${dyeOn(veil)}`);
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

/** Everything that the graphics card holds for the sculpts, until it is given back. And every skeleton that is made meanwhile, also one that is replaced before a frame is drawn: `made` counts how often each was disposed of. */
const ledger = () => {
  const made = new Map(), { init } = THREE.Skeleton.prototype;
  THREE.Skeleton.prototype.init = function () { if (!made.has(this)) made.set(this, 0); return init.call(this); };
  const held = new Map(), protos = [THREE.BufferGeometry, THREE.Material, THREE.Skeleton, THREE.Texture].map(({ prototype }) => ({ prototype, dispose: prototype.dispose }));
  for (const { prototype, dispose } of protos) prototype.dispose = function () { held.delete(this); if (made.has(this)) made.set(this, made.get(this) + 1); return dispose.call(this); };
  return {
    held,
    note(root) { for (const s of sculptsIn(root)) for (const mesh of all(s, (o) => o.isMesh)) for (const thing of [mesh.geometry, mesh.material, mesh.skeleton, ...Object.values(mesh.material).filter((v) => v?.isTexture)]) if (thing) held.set(thing, `${mesh.name}: ${thing.type ?? thing.constructor.name}`); },
    /** All skeletons of sculpted people that were made, by whom ever, are disposed of, each of them once. The animals and the simple Kohanim have other bones. Then it begins again. */
    skeletons(where, least) {
      const times = [...made].filter(([{ bones }]) => ['pelvis', 'handL', 'footR'].every((name) => bones.some((bone) => bone.name === name))).map(([, n]) => n), [none, more] = [times.filter((n) => n === 0).length, times.filter((n) => n > 1).length];
      made.clear();
      assert.ok(times.length >= least, `${where}: only ${times.length} skeletons were made`);
      assert.deepEqual([none, more], [0, 0], `${where}: of ${times.length} skeletons ${none} were not disposed of, and ${more} more than once`);
      return times.length;
    },
    end() { for (const { prototype, dispose } of protos) prototype.dispose = dispose; THREE.Skeleton.prototype.init = init; },
  };
};

await check('festivals: another era, no scene, a lower quality and the end give back every geometry, material and picture, and every skeleton that was made, once', async () => {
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
      notes.push(`${era}, ${how}: ${things} things of ${people} people, ${book.skeletons(how, 20)} skeletons`);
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
    return `${before} people, ${things} things, ${book.skeletons('from ultra to high', 60)} skeletons`;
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

await check('avodah: another era, another scene, a lower quality, another tier and the end give back every geometry, material and picture, and every skeleton that was made, once', async () => {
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
      notes.push(`${era}, ${how}: ${things} things, ${book.skeletons(how, 10)} skeletons`);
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

// ---------------------------------------------------------------------------
console.log('6. Street');
// ---------------------------------------------------------------------------

const { buildJerusalemPilgrims } = await load('builders/jerusalemPilgrims');
const { pilgrimageTreads } = await load('engine/steppedRoad');
const scene = await load('engine/scene');
const KINDS = ['man', 'woman', 'elder', 'child'];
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
const street = (era = 'bayis_rishon', quality = 'high', from = 0) => {
  setQuality(quality);
  const treads = pilgrimageTreads(), people = buildJerusalemPilgrims(plainLibrary(), scene.terrainHeightAt, { ezra: treads.slice(), herodian: treads.slice(), spur: [], markets: [] });
  new THREE.Group().add(people.group);
  people.setEra(era);
  people.update(from);
  return Object.assign(streetIn(people.group, (time) => people.update(time), from), { people });
};
/** The moment and the place with the most grown walkers within 25 m, a man and a woman among the nearest. Asked while all of them are simple. */
const { ophelWay } = await load('engine/ophelGate');
/** Where nobody is sculpted: at the ends of the road, where they come and go, and at the few high steps below the Ophel gate. */
const isBare = ({ x, z }) => {
  const { south } = ophelWay(), far = (t) => Math.hypot(t.mx - x, t.mz - z);
  return far(south[0]) < 9 || far(south.at(-1)) < 9 || south.some((t, i) => i > 0 && Math.abs(t.y - south[i - 1].y) > 0.22 && far(t) < 5);
};
const busiest = (s, times) => {
  let best = null;
  for (const time of times) {
    s.time = time;
    const list = s.walkers().filter((w) => w.simple && w.kind !== 'child' && !isBare(w.at));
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

await check('street: at most six on high and eight on ultra, the nearest, within 35 m, a man and a woman, in Biblical dress and in closed shoes, and no child', async () => {
  const notes = [];
  for (const [quality, cap] of [['high', 6], ['ultra', 8]]) {
    const s = street('bayis_rishon', quality), { eye, near } = busiest(s, TIMES);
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
      assert.ok(PEOPLE.some((name) => p.name.endsWith(name)), `${p.name} in the days of the First House`);
      const shoes = all(p, (o) => o.name === 'shoe');
      assert.equal(shoes.length, 2, `${p.parent.name} is barefoot in the street`);
      assert.equal(outOfShoes(p).out.length, 0, `${p.parent.name}: a foot is out of its shoe`);
      const veil = p.name.endsWith(WOMAN) && all(p, (o) => partOf(o) === 'scarf')[0];
      assert.ok(!veil || !likeHair(veil), `${p.parent.name}: her veil has the colour of hair, ${veil && dyeOn(veil)}`);
    }
    assert.equal(away.length, people.length, `${away.length} simple walkers are put away for ${people.length} sculpts`);
    assert.ok(away.every((w) => w.kind !== 'child'), 'a child became a sculpt');
    s.people.dispose();
    notes.push(`${quality} ${peak}`);
  }
  return notes.join(', ');
});

await check('street: none on low and medium, and no file is asked for', async () => {
  network.asked.length = 0;
  for (const quality of ['low', 'medium']) {
    const s = street('bayis_rishon', quality), { eye } = busiest(s, TIMES);
    await s.run(eye, 2.5);
    assert.equal(s.sculpts().length, 0, quality);
    assert.ok(s.walkers().every((w) => w.simple));
    s.people.dispose();
  }
  assert.deepEqual(network.asked.filter((p) => /hero_/.test(p)), []);
});

await check('street: from ultra to high two go home in the first frame, and who is farther than 36 m goes at once', async () => {
  const s = street('bayis_rishon', 'ultra'), { eye } = busiest(s, TIMES);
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

await check('street: far away, another era and the end give back every geometry, material and picture, and every skeleton that was made, once', async () => {
  const book = ledger(), notes = [];
  try {
    for (const [how, leave] of [['60 m away', async (s, eye) => { for (let i = 0; i < 12; i++) await s.step(eye.clone().add(new THREE.Vector3(60, 5, 0)), 1 / 15); }], ['another era', async (s) => { s.people.setEra('mishkan'); s.people.update(s.time + 0.1); }], ['the end', async (s) => s.people.dispose()]]) {
      const s = street('bayis_rishon', 'ultra'), { eye } = busiest(s, TIMES);
      for (let i = 0; i < 45; i++) { await s.step(eye, 1 / 15); book.note(s.group); }
      const [people, things] = [s.sculpts().length, book.held.size];
      assert.ok(people >= 4 && things > 30, `${how}: ${people} people with ${things} things`);
      await leave(s, eye);
      assert.equal(all(s.group, isSculpt).length, 0, `${how}: sculpts are left`);
      assert.deepEqual([...book.held.values()], [], `${how}: something is still held`);
      if (how !== 'the end') s.people.dispose();
      notes.push(`${how}: ${things} things of ${people} people, ${book.skeletons(how, 60)} skeletons`);
    }
  } finally { book.end(); }
  return notes.join(', ');
});

await check('street: when a file is missing (404) the simple walkers go on', async () => {
  network.missing = /hero_biblical_/;
  try {
    network.asked.length = 0;
    const s = street('bayis_rishon', 'high'), { eye } = busiest(s, TIMES);
    await s.run(eye, 4);
    assert.ok(network.asked.some((p) => /hero_biblical_/.test(p)), 'nobody asked for the file');
    assert.equal(s.sculpts().length, 0);
    assert.ok(s.walkers().every((w) => w.simple), 'a simple walker has gone');
    s.people.dispose();
  } finally { network.missing = null; }
});

await check('street: other eras keep their own dress: tunic and mantle in the Second Temple, a suit in the Third, and nobody walks there in the days of the Mishkan', async () => {
  const notes = [];
  for (const [era, wanted] of [['bayis_sheni', /pilgrim/], ['bayis_sheni_ezra', /pilgrim/], ['bayis_shlishi', /shlishi/]]) {
    const s = street(era), { eye } = busiest(s, TIMES);
    for (let i = 0; i < 45; i++) await s.step(eye, 1 / 15);
    assert.ok(s.sculpts().length >= 3, `${era}: ${s.sculpts().length}`);
    for (const p of s.sculpts()) assert.match(p.name, wanted, era);
    notes.push(`${era}: ${s.sculpts().length}`);
    s.people.dispose();
  }
  for (const era of ['mishkan', 'shiloh', 'givon']) { const s = street(era); assert.ok(!s.group.visible && s.walkers().length === 0, era); s.people.dispose(); }
  return notes.join(', ');
});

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
  town.setEra('bayis_rishon');
  temple.position.copy(pivot).multiplyScalar(1 - scale);
  temple.scale.setScalar(scale);
  land.setCoarse(coarse);
  town.update(0);
  world.updateMatrixWorld(true);
  const s = streetIn(town.group, (time) => town.update(time));
  /** All faces that look up, drawn within so many metres of a place, along each axis. */
  s.pave = (middle, reach = 45) => {
    const list = [];
    for (const mesh of all(world, (o) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && seen(o) && o.geometry.attributes.position && !/^shoe |aliyah-laregel|mikvaos|tabernae|street-props|doves/i.test(`${o.name} ${o.parent.name}`))) {
      const box = new THREE.Box3().setFromObject(mesh);
      if (box.min.x > middle.x + reach || box.max.x < middle.x - reach || box.min.z > middle.z + reach || box.max.z < middle.z - reach) continue;
      const { index, attributes: { position }, drawRange } = mesh.geometry, end = Math.min(index?.count ?? position.count, drawRange.start + drawRange.count), corner = [0, 1, 2].map(() => new THREE.Vector3());
      for (let i = drawRange.start; i < end; i += 3) {
        corner.forEach((v, k) => v.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld));
        const [a, b, c] = corner;
        if (Math.min(a.x, b.x, c.x) > middle.x + reach || Math.max(a.x, b.x, c.x) < middle.x - reach || Math.min(a.z, b.z, c.z) > middle.z + reach || Math.max(a.z, b.z, c.z) < middle.z - reach) continue;
        if ((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z) > 1e-9) list.push(...a.toArray(), ...b.toArray(), ...c.toArray());
      }
    }
    assert.ok(list.length > 90, 'no ground is drawn there');
    // Cells of 1 m on the map.
    const map = new Map(), key = (x, z) => x * 4096 + z;
    for (let i = 0; i < list.length; i += 9) {
      const [low, high] = boundsAt(list, i);
      for (let x = Math.floor(Math.max(low[0], middle.x - reach)); x <= Math.min(high[0], middle.x + reach); x++) for (let z = Math.floor(Math.max(low[2], middle.z - reach)); z <= Math.min(high[2], middle.z + reach); z++) { const k = key(x, z); if (!map.has(k)) map.set(k, []); map.get(k).push(list.slice(i, i + 9)); }
    }
    return ({ x, y, z }) => {
      let best = -Infinity;
      for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of map.get(key(Math.floor(x), Math.floor(z))) ?? []) {
        const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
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
/** The parts of a person in the street, his shoes, and how far the deeper one of them is in the ground that is drawn. Below 0 it is above it. */
const standing = (person, top) => {
  const shoes = all(person, (o) => o.name === 'shoe');
  return { shoes, parts: Object.fromEntries(all(person, (o) => o.isSkinnedMesh).map((m) => [partOf(m), m])), depth: Math.max(...shoes.map((shoe) => Math.max(...drawnAt(shoe).filter((_, i) => i % 2 === 0).map((p) => top(p) - p.y)))) };
};

const rests = {};
/** The places of a person at rest, by the parts of his model. */
const restOf = (name, tier) => (rests[`${tier}/${name}`] ??= Object.fromEntries(all(templates[`${tier}/${name}`], (o) => o.isSkinnedMesh).map((m) => [partOf(m), drawnAt(m)])));

await check('street: the simple woman who walks there shows no skin but that of her face and her hands, no hair, and no gap, from all sides', async () => {
  const notes = [];
  for (const era of ['bayis_rishon', 'bayis_sheni']) {
    const s = street(era, 'medium'), mesh = s.group.getObjectByName('aliyah-laregel-woman'), { color } = mesh.geometry.attributes;
    assert.ok(mesh.count > 5, `${mesh.count} women in ${era}`);
    const body = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ side: mesh.material.side })), ray = new THREE.Raycaster(), box = new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position), high = box.max.y;
    body.updateMatrixWorld();
    const most = { skin: 0, hair: 0 }, lit = new THREE.Vector3(), near = new THREE.Vector3(), [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());
    let face = 0, gaps = 0, looks = 0;
    for (const up of [-0.35, 0, 0.45, 1]) for (let turn = 0; turn < 24; turn++) {
      const angle = (turn / 24) * Math.PI * 2, to = new THREE.Vector3(Math.sin(angle) * Math.cos(up), Math.sin(up), Math.cos(angle) * Math.cos(up)), side = new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle)), over = to.clone().cross(side);
      const now = { skin: 0, hair: 0 };
      // One look for each square centimetre of the picture, from the breast to the top of the head.
      for (let x = -0.3; x <= 0.3; x += 0.01) for (let y = -0.46; y <= 0.02; y += 0.01) {
        ray.set(new THREE.Vector3(0, high, 0).addScaledVector(side, x).addScaledVector(over, y).addScaledVector(to, 3), to.clone().negate());
        const hit = ray.intersectObject(body, false)[0];
        looks++;
        if (!hit) { if (Math.abs(x) < 0.05 && y < -0.05 && y > -0.4 && up === 0) gaps++; continue; }
        [a, b, c].forEach((v, k) => v.fromBufferAttribute(mesh.geometry.attributes.position, [hit.face.a, hit.face.b, hit.face.c][k]));
        THREE.Triangle.getBarycoord(hit.point, a, b, c, near);
        lit.set(0, 0, 0);
        [hit.face.a, hit.face.b, hit.face.c].forEach((k, n) => lit.addScaledVector(new THREE.Vector3().fromBufferAttribute(color, k), near.getComponent(n)));
        // Skin and hair are brown, and all that she wears is white here: her own dye comes later.
        if (lit.x < lit.z * 1.9) continue;
        // Her face ends before her ears, which are at 90 degrees.
        const { point } = hit, isFace = Math.abs(Math.atan2(point.x, point.z)) < 1.4 && point.y > high - 0.29;
        if (lit.x < 0.12) now.hair++; else if (isFace) face++; else now.skin++;
      }
      for (const key of Object.keys(most)) most[key] = Math.max(most[key], now[key]);
    }
    assert.ok(face > 400, `${era}: her face is not seen (${face} of ${looks} looks), so nothing is proved`);
    assert.ok(most.skin < 1 && most.hair < 1 && gaps === 0, `${era}: ${most.skin} cm² of skin and ${most.hair} cm² of hair besides her face, and ${gaps} looks go through her neck`);
    notes.push(`${era}: ${mesh.count} women, 96 views, her face in ${face} looks`);
    s.people.dispose();
  }
  return notes.join('; ');
});

await check('street: they walk on the road from the Shiloach to the Ophel gate, up to it, on its paving, and never through one who stands there or through one another', async () => {
  const s = await city(0.48, false), road = ophelWay().south, stand = [], m = new THREE.Matrix4();
  setQuality('medium');
  for (const mesh of all(s.group, (o) => o.isInstancedMesh && /city-pilgrim-stream-ridge/.test(o.name) && seen(o))) for (let i = 0; i < mesh.count; i++) stand.push(new THREE.Vector3().setFromMatrixPosition(m.multiplyMatrices(mesh.matrixWorld, inInstance(mesh, i))));
  const here = stand.filter(({ z }) => z > 360 && z < 608);
  assert.ok(here.length > 40, `only ${here.length} people stand on the road`);
  let nearest = Infinity, together = Infinity, looks = 0, before = null, up = 0;
  for (let time = 0; time < 400; time += 0.7) {
    s.time = time;
    const list = s.walkers().filter((w) => w.simple);
    for (const w of list) {
      looks++;
      const t = road.reduce((best, one) => (Math.hypot(one.mx - w.at.x, one.mz - w.at.z) < Math.hypot(best.mx - w.at.x, best.mz - w.at.z) ? one : best));
      const across = Math.abs((w.at.x - t.mx) * Math.sin(t.yaw) + (w.at.z - t.mz) * Math.cos(t.yaw));
      assert.ok(across < t.half - 0.3, `${w.kind} ${show(w.at)} is ${across.toFixed(2)} m from the middle of the road`);
      nearest = Math.min(nearest, ...here.map((p) => Math.hypot(p.x - w.at.x, p.z - w.at.z)));
      together = Math.min(together, ...list.filter((o) => o !== w).map((o) => Math.hypot(o.at.x - w.at.x, o.at.z - w.at.z)));
      const was = before?.find((o) => o.kind === w.kind && o.i === w.i);
      if (was && was.at.distanceTo(w.at) < 2 && was.at.z > w.at.z) up++;
    }
    before = list;
  }
  assert.ok(nearest > 0.52, `one walks ${nearest.toFixed(2)} m from the middle of one who stands`);
  assert.ok(together > 1.2, `two walk ${together.toFixed(2)} m from each other`);
  assert.ok(looks > 5000 && up > looks * 0.9, `${up} of ${looks} go up`);
  return `${looks} looks: at least ${nearest.toFixed(2)} m from the ${here.length} who stand there, and ${together.toFixed(2)} m from one another`;
});

/** All shoes of the simple walkers, two for each: places at the shoe as it is drawn, or null for a shoe that is not drawn. */
const simpleLegs = (s) => {
  const legs = all(s.group, (o) => o.isInstancedMesh && o.name === 'aliyah-laregel-legs')[0], { position } = legs.geometry.attributes, at = new THREE.Matrix4(), p = new THREE.Vector3();
  const places = Array.from({ length: position.count }, (_, k) => new THREE.Vector3().fromBufferAttribute(position, k)), lowest = Math.min(...places.map(({ y }) => y)), shoe = places.filter(({ y }) => y < lowest + 0.12);
  assert.ok(shoe.length >= 12 && legs.count >= 50, `${legs.count} legs with ${shoe.length} places at the shoe`);
  const bodies = KINDS.map((kind) => s.group.getObjectByName(`aliyah-laregel-${kind}`));
  return (look) => {
    let pairs = 0;
    for (let i = 0; i < legs.count; i += 2) {
      const size = [i, i + 1].map((k) => { legs.getMatrixAt(k, at); return Math.abs(at.determinant()); });
      // Who is sculpted now, or has gone home at the end of the way, has no size.
      if (Math.max(...size) < 1e-3) continue;
      pairs++;
      look(i / 2, [i, i + 1].map((k, side) => { legs.getMatrixAt(k, at); return size[side] < 1e-3 ? null : shoe.map((v) => p.copy(v).applyMatrix4(at).applyMatrix4(legs.matrixWorld).clone()); }));
    }
    // Nobody walks without any shoe: there are as many pairs as bodies.
    const drawn = bodies.reduce((sum, mesh) => sum + Array.from({ length: mesh.count }, (_, i) => Math.abs(inInstance(mesh, i).determinant()) >= 1e-3).filter(Boolean).length, 0);
    assert.equal(pairs, drawn, `at ${s.time.toFixed(2)} s: ${pairs} pairs of shoes for ${drawn} simple walkers`);
  };
};

for (const coarse of [false, true]) for (const [third, meters] of [0.48, 0.54, 0.576].entries()) await check(`street: ${coarse ? 'coarse' : 'fine'} ground, amah of ${meters} m: on high and ultra and as simple walkers: no shoe is in the paving, one is always on it, no leg goes through a garment, nothing touches the kerb or the hill, and no hem is torn`, async () => {
  const s = await city(meters, coarse), most = { deep: 0, float: 0, stretch: 0, simple: 0, hover: 0 }, looks = { shoes: 0, men: 0, women: 0, simple: 0 };
  for (const quality of ['high', 'ultra']) {
    const tier = quality === 'high' ? 'lite' : 'hd';
    setQuality('medium');
    // Each combination at other moments, so at other places of the way.
    const { eye } = busiest(s, TIMES.map((t) => t + 97 * third + (coarse ? 53 : 0) + (quality === 'ultra' ? 41 : 0))), top = s.pave(eye), each = simpleLegs(s);
    const near = (p) => Math.abs(p.x - eye.x) < 40 && Math.abs(p.z - eye.z) < 40;
    const simple = () => each((who, pair) => {
      assert.ok(pair[0] && pair[1], `${meters} m, walker ${who} at ${s.time.toFixed(2)} s: ${pair.filter(Boolean).length} of his 2 shoes are drawn`);
      if (!pair.every(([p]) => near(p))) return;
      const depths = pair.map((shoe) => Math.max(...shoe.map((p) => top(p) - p.y)));
      looks.simple++;
      most.simple = Math.max(most.simple, ...depths);
      assert.ok(Math.max(...depths) <= 0.002, `${meters} m, walker ${who} at ${s.time.toFixed(2)} s: a shoe is ${mm(Math.max(...depths))} in the paving`);
      most.hover = Math.max(most.hover, -Math.max(...depths));
      assert.ok(Math.max(...depths) >= -0.004, `${meters} m, walker ${who} at ${s.time.toFixed(2)} s: both shoes are at least ${mm(-Math.max(...depths))} above the paving`);
    });
    const began = s.time;
    for (let frame = 0; frame < 240; frame++) { s.time = began + frame / 20; simple(); }
    s.time = began;
    setQuality(quality);
    for (let i = 0; i < 90 && s.sculpts().length < 5; i++) await s.step(eye, 1 / 15);
    assert.ok(s.sculpts().length >= 3, `only ${s.sculpts().length} sculpts`);
    for (let frame = 0; frame < 90; frame++) {
      await s.step(eye, 1 / 60, frame % 10 === 0);
      simple();
      for (const person of s.sculpts()) {
        const name = PEOPLE.find((one) => person.name.endsWith(one)), { shoes, parts } = standing(person, top), where = `${meters} m, ${quality}, ${person.parent.name} (${person.name.slice(15)}) ${show(placeOf(person.parent))} at ${s.time.toFixed(2)} s`;
        assert.ok(name && shoes.length === 2, where);
        const depths = shoes.map((shoe) => Math.max(...drawnAt(shoe).map((p) => top(p) - p.y)));
        looks.shoes += 2;
        most.deep = Math.max(most.deep, ...depths);
        most.float = Math.max(most.float, -Math.max(...depths));
        assert.ok(Math.max(...depths) <= 0.002, `${where}: a shoe is ${mm(Math.max(...depths))} in the paving`);
        assert.ok(Math.max(...depths) >= -0.004, `${where}: both shoes are ${mm(-Math.max(...depths))} above the paving`);
        if (frame % 6) continue;
        looks[name === WOMAN ? 'women' : 'men']++;
        const cloth = drawnAt(parts.cloth), size = person.getWorldScale(new THREE.Vector3()).y, stretch = Math.max(...skirtOf(parts.cloth, name).map(([a, b, length]) => cloth[a].distanceTo(cloth[b]) / length / size));
        most.stretch = Math.max(most.stretch, stretch);
        assert.ok(stretch <= 1.35, `${where}: an edge of the hem is ${stretch.toFixed(2)} times as long as at rest`);
        const through = [...layerFaults(name, parts, restOf(name, tier), `${where} reaches`)];
        assert.deepEqual(through, []);
        const into = crossings(shoes.flatMap((o) => trianglesOf(o)), new Cells(trianglesOf(parts.cloth)));
        assert.equal(into.length, 0, `${where}: a shoe goes through the hem ${into.length} times`);
        // Whatever hangs above the ankle is free of the paving, the kerb and the hill.
        for (const part of ['cloth', 'mantle', 'sash', 'trim', 'scarf']) if (parts[part]) for (const p of drawnAt(parts[part])) { const deep = top(p) - p.y; assert.ok(deep < 0.004, `${where}: the ${part} is ${mm(deep)} in the ground at ${show(p)}`); }
      }
    }
  }
  assert.ok(looks.shoes > 1000 && looks.men > 20 && looks.women > 5 && looks.simple > 2000, JSON.stringify(looks));
  return `${looks.shoes} looks at a sculpted shoe: the deepest ${mm(Math.max(0, most.deep))} in the paving, the lower one at most ${mm(most.float)} above it; ${looks.men} men and ${looks.women} women: stretch at most ${most.stretch.toFixed(2)}; ${looks.simple} looks at simple walkers: ${mm(Math.max(0, most.simple))} and ${mm(most.hover)}`;
});

/** The road from its lower to its upper end: the middle, and how far everything of it is from there at the most. */
const wholeRoad = () => {
  const { south } = ophelWay(), box = new THREE.Box3().setFromPoints(south.map((t) => new THREE.Vector3(t.mx, t.y, t.mz))), size = box.getSize(new THREE.Vector3());
  return { middle: box.getCenter(new THREE.Vector3()), reach: Math.max(size.x, size.z) / 2 + 8 };
};
/** A walker needs so long for the whole way, and then he begins again. */
const CYCLE = 335;
for (const coarse of [false, true]) for (const meters of [0.48, 0.54, 0.576]) await check(`street: the whole way, ${coarse ? 'coarse' : 'fine'} ground, amah of ${meters} m: every simple walker has both shoes in every frame, the lower one is on the paving, and neither a shoe nor the hem of a robe is in it`, async () => {
  const s = await city(meters, coarse), { middle, reach } = wholeRoad();
  setQuality('medium');
  s.time = 0;
  const top = s.pave(middle, reach), each = simpleLegs(s), at = new THREE.Matrix4(), p = new THREE.Vector3(), most = { shoe: -1, robe: -1, hover: 0 }, looks = { shoes: 0, robes: 0, stairs: 0 }, seenPairs = new Set();
  const robes = KINDS.map((kind) => { const mesh = s.group.getObjectByName(`aliyah-laregel-${kind}`), { position } = mesh.geometry.attributes; return { kind, mesh, hem: Array.from({ length: position.count }, (_, k) => new THREE.Vector3().fromBufferAttribute(position, k)).filter(({ y }) => y < 0.2) }; });
  assert.ok(robes.every(({ mesh, hem }) => mesh.count > 0 && hem.length >= 8), 'a robe has no hem');
  const look = (time) => {
    s.time = time;
    each((who, pair) => {
      const where = () => `walker ${who} at ${time.toFixed(2)} s, ${show((pair[0] ?? pair[1])[0])}`;
      assert.ok(pair[0] && pair[1], `${where()}: ${pair.filter(Boolean).length} of 2 shoes are drawn`);
      const depths = pair.map((shoe) => Math.max(...shoe.map((v) => top(v) - v.y))), deep = Math.max(...depths);
      looks.shoes++;
      seenPairs.add(who);
      // One foot is on a higher tread than the other.
      if (Math.abs(Math.min(...pair[0].map((v) => v.y)) - Math.min(...pair[1].map((v) => v.y))) > 0.1) looks.stairs++;
      [most.shoe, most.hover] = [Math.max(most.shoe, deep), Math.max(most.hover, -deep)];
      assert.ok(deep <= 0.002, `${where()}: a shoe is ${mm(deep)} in the paving`);
      assert.ok(deep >= -0.004, `${where()}: the shoes are ${depths.map((d) => mm(-d)).join(' and ')} above the paving`);
    });
    for (const { kind, mesh, hem } of robes) for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, at);
      if (Math.abs(at.determinant()) < 1e-3) continue;
      at.premultiply(mesh.matrixWorld);
      looks.robes++;
      for (const v of hem) { p.copy(v).applyMatrix4(at); const deep = top(p) - p.y; if (deep > most.robe) { most.robe = deep; assert.ok(deep <= 0.002, `${kind} ${i} at ${time.toFixed(2)} s: the hem is ${mm(deep)} in the paving at ${show(p)}`); } }
    }
  };
  // The moments in which a robe was 191 mm in a step, and the shoes 294, 106 and 15 mm above one, are asked for by themselves.
  for (const time of [231.5, 231.45, 231.55, 31.7, 9.433]) look(time);
  // The six setups look at other moments between the same steps of a fifteenth of a second.
  const shift = ([0.48, 0.54, 0.576].indexOf(meters) + (coarse ? 3 : 0)) / 90;
  for (let time = shift; time < CYCLE; time += 1 / 15) look(time);
  assert.ok(looks.shoes > 100000 && looks.robes > 100000 && looks.stairs > 5000 && seenPairs.size >= 25, JSON.stringify({ ...looks, walkers: seenPairs.size }));
  return `${looks.shoes} looks at the shoes of ${seenPairs.size} walkers, ${looks.stairs} of them with the feet on two treads: at most ${mm(Math.max(0, most.shoe))} in the paving, the lower shoe at most ${mm(most.hover)} above it; hems at most ${mm(Math.max(0, most.robe))} in it`;
});

// Along the whole way at four places. Each of the six setups looks at one of them, on one tier.
for (const [n, [coarse, meters, quality, z]] of [[false, 0.48, 'high', 505], [false, 0.54, 'ultra', 445], [false, 0.576, 'high', 575], [true, 0.48, 'ultra', 505], [true, 0.54, 'high', 385], [true, 0.576, 'ultra', 575]].entries()) await check(`street: a whole round, ${coarse ? 'coarse' : 'fine'} ground, amah of ${meters} m, ${quality}: every sculpted walker near z ${z} stands on the paving in every frame, and his dress stays whole`, async () => {
  const s = await city(meters, coarse), t = ophelWay().south.reduce((best, one) => (Math.abs(one.mz - z) < Math.abs(best.mz - z) ? one : best)), eye = new THREE.Vector3(t.mx, t.y + 1.6, t.mz), top = s.pave(eye), tier = quality === 'high' ? 'lite' : 'hd';
  setQuality(quality);
  s.time = n / 90;
  const most = { deep: -1, low: 0, stretch: 0 }, looks = { all: 0, women: 0, dress: 0 }, people = new Set();
  for (let frame = 0; s.time < CYCLE; frame++) {
    await s.step(eye, 1 / 15, frame < 60 || frame % 30 === 0);
    for (const person of s.sculpts()) {
      const name = PEOPLE.find((one) => person.name.endsWith(one)), shoes = all(person, (o) => o.name === 'shoe'), where = `${name.split('_')[2]} ${person.parent.name.at(-1)} at ${s.time.toFixed(2)} s, ${show(placeOf(person.parent))}`;
      assert.equal(shoes.length, 2, where);
      const depths = shoes.map((shoe) => Math.max(...drawnAt(shoe).map((p) => top(p) - p.y))), deep = Math.max(...depths);
      looks.all++;
      if (name === WOMAN) looks.women++;
      people.add(person.parent.name);
      [most.deep, most.low] = [Math.max(most.deep, deep), Math.max(most.low, -deep)];
      assert.ok(deep <= 0.002, `${where}: a shoe is ${mm(deep)} in the paving`);
      assert.ok(deep >= -0.004, `${where}: the shoes are ${depths.map((d) => mm(-d)).join(' and ')} above the paving`);
      if (frame % 10) continue;
      const parts = Object.fromEntries(all(person, (o) => o.isSkinnedMesh).map((m) => [partOf(m), m])), cloth = drawnAt(parts.cloth), size = person.getWorldScale(new THREE.Vector3()).y;
      const stretch = Math.max(...skirtOf(parts.cloth, name).map(([a, b, length]) => cloth[a].distanceTo(cloth[b]) / length / size));
      most.stretch = Math.max(most.stretch, stretch);
      assert.ok(stretch <= 1.35, `${where}: an edge of the hem is ${stretch.toFixed(2)} times as long as at rest`);
      if (frame % 60) continue;
      looks.dress++;
      assert.deepEqual(layerFaults(name, parts, restOf(name, tier), `${where} reaches`), []);
    }
  }
  assert.ok(looks.all > 5000 && looks.women > 500 && looks.dress > 80 && people.size >= 3, JSON.stringify(looks));
  return `${looks.all} looks, ${looks.women} at women: at most ${mm(Math.max(0, most.deep))} in the paving, the lower shoe at most ${mm(most.low)} above it, stretch at most ${most.stretch.toFixed(2)}; the dress is whole in ${looks.dress} looks`;
});

await check('street: 25 mm above the paving nobody who looks up under a gown sees skin of a woman but her face and her hands, sculpted on high and ultra or simple', async () => {
  const s = await city(0.48, false), notes = [];
  for (const quality of ['high', 'ultra']) {
    let looks = 0;
    const women = new Set();
    for (const z of [445, 505, 575]) {
      const t = ophelWay().south.reduce((best, one) => (Math.abs(one.mz - z) < Math.abs(best.mz - z) ? one : best)), eye = new THREE.Vector3(t.mx, t.y + 1.6, t.mz), top = s.pave(eye);
      setQuality(quality);
      // Up to 9.433 s, when rays had reached her neck and her chest, and then on.
      s.time = 9.433 - 40 / 15;
      for (let frame = 0; frame < 40 + 45; frame++) {
        await s.step(eye, 1 / 15, true);
        if (frame < 39 || (frame - 39) % 15) continue;
        for (const person of s.sculpts().filter((one) => one.name.endsWith(WOMAN))) {
          const { x, y, z: at } = placeOf(person), ground = (a, b) => top({ x: a, y: y + 0.3, z: b }), { pixels, reached } = fromBelow(person, (a, b) => { const h = ground(a, b); return Number.isFinite(h) ? h : ground(x, at); });
          const where = `${quality}, ${show(placeOf(person))} at ${s.time.toFixed(3)} s`;
          assert.deepEqual([...reached.values()].slice(0, 5), [], `${where}: rays from the paving reach ${reached.size} triangles of skin`);
          assert.deepEqual(Object.keys(pixels).filter((key) => /^skin:|^hair/.test(key) && !/^skin:(?:face|jaw|hand)(?: |$)/.test(key)), [], where);
          assert.ok(!pixels['skin:face from below her gown'] && !pixels['skin:jaw from below her gown'], `${where}: ${JSON.stringify(pixels)}`);
          looks++;
          women.add(person.parent.name + z);
        }
      }
    }
    assert.ok(looks >= 6 && women.size >= 2, `${quality}: ${looks} looks at ${women.size} women`);
    notes.push(`${quality}: ${looks} looks at ${women.size} women`);
  }
  // The simple woman is one closed shape with her skin as a dye. Her triangles of skin besides the face, and all eyes.
  setQuality('medium');
  const mesh = s.group.getObjectByName('aliyah-laregel-woman'), { position, color } = mesh.geometry.attributes, { index } = mesh.geometry, body = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ side: mesh.material.side })), ray = new THREE.Raycaster();
  body.updateMatrixWorld();
  const high = new THREE.Box3().setFromBufferAttribute(position).max.y, brown = [];
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    const ids = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k)), corners = ids.map((id) => new THREE.Vector3().fromBufferAttribute(position, id)), middle = corners[0].clone().add(corners[1]).add(corners[2]).divideScalar(3);
    const isFace = Math.abs(Math.atan2(middle.x, middle.z)) < 1.4 && middle.y > high - 0.29;
    // Skin has a red that is much stronger than its blue. All that she wears is white or grey here.
    if (ids.every((id) => color.getX(id) >= color.getZ(id) * 1.9 && color.getX(id) > 0.12) && !isFace && middle.y > 0.95) brown.push({ i, middle });
  }
  const hits = [];
  for (const [r, count] of LOW_EYES) for (let k = 0; k < count; k++) {
    const turn = (k / count) * Math.PI * 2 + r * 9, eye = new THREE.Vector3(r * Math.sin(turn), 0.025, r * Math.cos(turn));
    for (const { i, middle } of brown) {
      ray.set(eye, middle.clone().sub(eye).normalize());
      const hit = ray.intersectObject(body, false)[0];
      if (hit && hit.faceIndex * 3 === i) hits.push(`${show(middle)} from ${mm(r)}`);
    }
  }
  assert.deepEqual(hits.slice(0, 5), [], `simple: ${hits.length} looks from the ground reach her skin`);
  notes.push(`simple: ${brown.length} triangles of skin besides her face, none of them is seen`);
  return notes.join('; ');
});

// ---------------------------------------------------------------------------
console.log('7. Engine');
// ---------------------------------------------------------------------------

await check('engine: on WebGPU no material falls back, with at most 16 attributes in 8 buffers, indexed and one-sided, dyed or not, with shoes or without', async () => {
  const { createTslSceneBridge } = await load('materials/tslShaders');
  const v3 = () => ({ value: new THREE.Vector3() }), color = () => ({ value: new THREE.Color() });
  const bridge = createTslSceneBridge({ skyUniforms: {
    uTime: { value: 0 }, uSunDirection: v3(), uGlowDirection: v3(), uSunRadiance: color(), uZenith: color(), uMiddle: color(), uHorizonSun: color(), uHorizonAnti: color(),
    uGlow: color(), uCloudLit: color(), uCloudShade: color(), uDisc: v3(), uClouds: { value: 0 }, uStars: { value: 0 }, uMist: { value: new THREE.Vector4() },
  } });
  let meshes = 0, buffers = 0;
  for (const tier of TIERS) for (const name of PEOPLE) for (const more of [{}, { cloth: 0xd8c9a6, mantle: 0x3a4961, sash: 0x8a5b34, scarf: 0x6d4461, shoes: 0x4a2f1c, hem: () => 0 }]) {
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
  const newest = Math.max(...['scripts/compile-hero-assets.mjs', 'src/builders/sculptedHumanLoader.ts', 'src/builders/festivalStaging.ts', 'src/builders/jerusalemPilgrims.ts', 'src/builders/avodahSequences.ts'].map((f) => fs.statSync(f).mtimeMs));
  if (!fs.existsSync('dist/index.html') || fs.statSync('dist/index.html').mtimeMs < newest) return { why: 'dist is missing or older than the sources; run `npm run build` first' };
  const html = fs.readFileSync('dist/index.html', 'utf8'), scripts = [...new Set([...html.matchAll(/(?:src|href)="(?:\.?\/)?(assets\/[^"]+\.js)"/g)].map((m) => m[1]))];
  assert.ok(scripts.length > 3, 'the page has no scripts');
  const text = scripts.map((f) => fs.readFileSync(`dist/${f}`)), bytes = text.reduce((sum, t) => sum + zlib.gzipSync(t, { level: 9 }).length, 0);
  assert.ok(bytes <= STARTUP_BYTES, `the page starts with ${bytes} bytes of scripts`);
  assert.ok(!text.some((t) => /hero_biblical_/.test(t.toString())), 'a script of the start names the new people');
  return `${scripts.length} scripts at the start, ${bytes} bytes (gzip, level 9)`;
});


await vite.close();
assert.ok(ran > 0, 'no check has this name');
console.log(failures.length ? `\n${failures.length} of ${ran} failed: ${failures.join('; ')}` : `\n${ran - skips.length} of ${ran} checks passed${ONLY ? ' (only the chosen ones ran)' : ''}${skips.length ? `. NOT CHECKED: ${skips.join('; ')}` : ''}`);
process.exit(failures.length ? 1 : 0);
