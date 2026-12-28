/**
 * Regression suite of the Mikdash Organic Forge, phase 3: four trees of Judea, the golden vine, the palm relief, the Arba Minim, and the
 * props of the Pilgrimage Road.
 *
 *   1. Files: licence, triangle and size budgets, indexed geometry, finite numbers, baked maps, matte stone.
 *   2. Shape: what an eye must find in each model, from a forked olive to three Hadassim on the right side of the Lulav.
 *   3. Loader: leaf cards on the material of the hillside, plain gold for the ornaments, a change of quality, disposal.
 *   4. Street: every prop on the ground and the paving that are drawn, for 3 sizes of the amah and 2 grids of the ground, clear of the
 *      people who walk, the booths, the baths and the places of the ten decrees. No tree inside the walls.
 *   5. Engine: the WebGPU bridge without a fallback, and no cost at the start.
 *   6. Four pictures in `.task/track14b-visual/`. They need a build: `npm run build`.
 *
 * Run all of it, or only the checks whose name matches, or everything but the pictures:
 *   node scripts/test-forge-phase3-botanicals-props.mjs
 *   node scripts/test-forge-phase3-botanicals-props.mjs "files|shape"
 *   node scripts/test-forge-phase3-botanicals-props.mjs --no-browser
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import sharp from 'sharp';
import * as THREE from 'three';
import { createServer } from 'vite';

const [OLIVE, GNARLED, CYPRESS, PALM] = ['judean_olive_sculpt', 'judean_olive_gnarled_sculpt', 'judean_cypress_sculpt', 'judean_date_palm_sculpt'];
const [VINE, RELIEF, MINIM, STREET] = ['temple_golden_vine_cluster_sculpt', 'temple_palm_relief_sculpt', 'ritual_arba_minim_sculpt', 'street_pilgrimage_props_sculpt'];
/** Triangles and kilobytes: [lite, hd]. */
const BUDGET = {
  [OLIVE]: { tris: [900, 1250], kb: [180, 700] },
  [GNARLED]: { tris: [1100, 1900], kb: [200, 850] },
  [CYPRESS]: { tris: [650, 950], kb: [160, 600] },
  [PALM]: { tris: [1100, 1800], kb: [200, 800] },
  [VINE]: { tris: [3000, 5000], kb: [260, 1100] },
  [RELIEF]: { tris: [2600, 6000], kb: [260, 1100] },
  [MINIM]: { tris: [2600, 5500], kb: [260, 1100] },
  [STREET]: { tris: [1800, 3600], kb: [220, 750] },
};
const NAMES = Object.keys(BUDGET);
const TREES = [OLIVE, GNARLED, CYPRESS, PALM];
const TIERS = ['lite', 'hd'];
const VISUAL = '.task/track14b-visual';
const START_LIMIT = 664_650;
/** Where the fourth picture is taken from: place, target, angle, hour. */
const LIVE = [[-132.2, -53.9, 449.6], [-126.4, -55.1, 441.6], 40, 12];

const NO_BROWSER = process.argv.includes('--no-browser');
const words = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const ONLY = words[0] ? new RegExp(words[0], 'i') : null;
const failures = [];
/** A check that cannot run returns `skipped(why)`. It does not count as passed, and the last line names it again. */
const skips = [];
const skipped = (why) => ({ why });
const check = async (name, fn) => {
  if (ONLY && !ONLY.test(name)) return;
  const from = performance.now();
  try {
    const note = await fn();
    if (note?.why) { skips.push(name); console.log(`  SKIP  ${name} — NOT CHECKED: ${note.why}`); return; }
    console.log(`  PASS  ${name}${note ? ` — ${note}` : ''} (${((performance.now() - from) / 1000).toFixed(1)} s)`);
  } catch (err) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${String(err?.message ?? err).split('\n').slice(0, 8).join('\n        ')}`);
  }
};
const wanted = (part) => !ONLY || ONLY.test(part);

/** The JSON of a GLB, and a way to read its pictures. */
const readGlb = (file) => {
  const data = fs.readFileSync(file);
  assert.equal(data.readUInt32LE(0), 0x46546c67, `${file}: not a glTF binary`);
  const long = data.readUInt32LE(12);
  const gltf = JSON.parse(data.toString('utf8', 20, 20 + long));
  const imageOf = ({ index }) => {
    const { source, extensions } = gltf.textures[index];
    const view = gltf.bufferViews[gltf.images[extensions?.EXT_texture_webp?.source ?? source].bufferView];
    const from = 28 + long + (view.byteOffset ?? 0);
    return data.subarray(from, from + view.byteLength);
  };
  return { gltf, imageOf, bytes: data.length };
};
const pixelsOf = async (bytes) => {
  const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { rgb: data, width: info.width, height: info.height };
};
const linearOf = (byte) => { const c = byte / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };

// ---------------------------------------------------------------------------
// Load the real files through the real loader. Node has no fetch for local paths and no image decoder.
// ---------------------------------------------------------------------------

/** Builders draw labels and patterns on a canvas. In Node nobody looks at them. */
const pen = new Proxy({}, {
  get: (_, key) => (key === 'getImageData' || key === 'createImageData' ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
    : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
  set: () => true,
});
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };
globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = (file) => vite.ssrLoadModule(`/src/${file}.ts`);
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
const warn = console.warn;
console.warn = (...said) => { if (!/did not load|aerial Jerusalem failed|No WebGL|CanvasTexture|parameter 'map' has value of undefined/.test(String(said[0]))) warn(...said); };

const { createHeroAssetScope } = await load('engine/assetLibrary');
const scope = createHeroAssetScope();
const models = {};
for (const tier of TIERS) for (const name of NAMES) models[`${tier}/${name}`] = await scope.load(name, tier);

const pause = (ms = 4) => new Promise((r) => setTimeout(r, ms));
const until = async (done, ms = 15_000) => {
  const end = Date.now() + ms;
  while (!done()) { if (Date.now() > end) throw new Error(`timed out: ${String(done).slice(0, 160)}`); await pause(); }
};
const meshesOf = (root) => { const list = []; root.traverse((o) => { if (o.isMesh) list.push(o); }); return list; };
const trisOf = (root) => meshesOf(root).reduce((n, { geometry }) => n + geometry.index.count / 3, 0);
/** The corners of a mesh in the space of the model, and its triangles. */
const shapeOf = (mesh) => {
  mesh.updateWorldMatrix(true, false);
  const { index, attributes: { position, uv } } = mesh.geometry;
  const points = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
  const faces = Array.from({ length: index.count / 3 }, (_, i) => [0, 1, 2].map((k) => index.getX(i * 3 + k)));
  return { points, faces, uv, box: new THREE.Box3().setFromPoints(points) };
};
const partOf = (name, node, tier = 'hd') => {
  const mesh = models[`${tier}/${name}`].getObjectByName(node);
  assert.ok(mesh?.isMesh, `${tier}/${name} has no part named ${node}`);
  return shapeOf(mesh);
};
/** The separate pieces of a mesh: faces that share a place belong together. */
const piecesOf = ({ points, faces }, snap = 1e-4) => {
  const ids = new Map();
  const id = points.map((p) => { const key = p.toArray().map((v) => Math.round(v / snap)).join(); if (!ids.has(key)) ids.set(key, ids.size); return ids.get(key); });
  const up = Array.from({ length: ids.size }, (_, i) => i);
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (const [a, b, c] of faces) { up[root(id[a])] = root(id[b]); up[root(id[b])] = root(id[c]); }
  const pieces = new Map();
  points.forEach((p, i) => { const r = root(id[i]); if (!pieces.has(r)) pieces.set(r, []); pieces.get(r).push(p); });
  return [...pieces.values()].map((list) => ({ points: list, box: new THREE.Box3().setFromPoints(list), middle: new THREE.Box3().setFromPoints(list).getCenter(new THREE.Vector3()) }));
};
/** The triangles of each separate piece of a mesh, in the space of the model. */
const shellsOf = ({ points, faces, uv }, snap = 1e-5) => {
  const ids = new Map(), up = [];
  const id = points.map((p) => { const key = p.toArray().map((v) => Math.round(v / snap)).join(); if (!ids.has(key)) { ids.set(key, up.length); up.push(up.length); } return ids.get(key); });
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (const [a, b, c] of faces) { up[root(id[a])] = root(id[b]); up[root(id[b])] = root(id[c]); }
  const shells = new Map();
  for (const face of faces) {
    const key = root(id[face[0]]);
    if (!shells.has(key)) shells.set(key, { tris: [], box: new THREE.Box3(), edges: new Map(), at: [uv.getX(face[0]), uv.getY(face[0])] });
    const shell = shells.get(key);
    shell.tris.push(new THREE.Triangle(...face.map((i) => points[i])));
    for (const [k, i] of face.entries()) {
      shell.box.expandByPoint(points[i]);
      const edge = [id[i], id[face[(k + 1) % 3]]];
      if (edge[0] !== edge[1]) { const name = edge.sort((a, b) => a - b).join(); shell.edges.set(name, (shell.edges.get(name) ?? 0) + 1); }
    }
  }
  // An edge that only one triangle has is the rim of a hole.
  return [...shells.values()].map((shell) => ({ ...shell, open: [...shell.edges.values()].filter((n) => n % 2).length }));
};
/** The least distance between two lists of triangles, in the unit of the model. It is 0 where they cut through each other. */
const apart = (first, second) => {
  const [p, q, spot, ray] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Ray()];
  let least = Infinity;
  for (const s of first) for (const t of second) {
    for (const [one, other] of [[s, t], [t, s]]) for (const [a, b] of [[one.a, one.b], [one.b, one.c], [one.c, one.a]]) {
      const long = a.distanceTo(b);
      if (long < 1e-12) continue;
      if (ray.set(a, p.subVectors(b, a).divideScalar(long)).intersectTriangle(other.a, other.b, other.c, false, spot) && spot.distanceTo(a) <= long) return 0;
      least = Math.min(least, other.closestPointToPoint(a, q).distanceTo(a));
      for (const [c, d] of [[other.a, other.b], [other.b, other.c], [other.c, other.a]]) least = Math.min(least, Math.sqrt(new THREE.Line3(a, b).distanceSqToLine3(new THREE.Line3(c, d), p, q)));
    }
  }
  return least;
};
/** How many separate stems a level plane cuts. */
const stemsAt = ({ points, faces }, y) => {
  const cuts = [];
  for (const face of faces) {
    const ends = [];
    for (let k = 0; k < 3; k++) {
      const [a, b] = [points[face[k]], points[face[(k + 1) % 3]]];
      if ((a.y - y) * (b.y - y) < 0) ends.push(a.clone().lerp(b, (y - a.y) / (b.y - a.y)));
    }
    if (ends.length === 2) cuts.push(ends);
  }
  const groups = [];
  for (const cut of cuts) {
    const near = groups.filter((g) => g.some((other) => other.some((p) => cut.some((q) => p.distanceTo(q) < 1e-3))));
    for (const g of near) groups.splice(groups.indexOf(g), 1);
    groups.push([cut, ...near.flat()]);
  }
  return groups.filter((g) => g.length >= 3).length;
};

// ---------------------------------------------------------------------------
console.log('1. Files');
// ---------------------------------------------------------------------------

await check('files: all eight exist as a master and in both tiers, made here, under GPL-3.0, with no other source', () => {
  for (const name of NAMES) for (const file of [`assets-src/models/${name}.glb`, ...TIERS.map((t) => `public/models/${t}/${name}.glb`)]) {
    const { gltf } = readGlb(file);
    assert.match(gltf.asset.copyright ?? '', /Clean-room model, GPL-3\.0-or-later/, `${file}: licence`);
    assert.doesNotMatch(JSON.stringify([gltf.asset, gltf.extras ?? {}, gltf.scenes]), /AGPL|CC-BY|sketchfab|polyhaven|megascans|quixel|turbosquid/i, `${file}: another source`);
    assert.ok(!gltf.images?.some((i) => i.uri) && !gltf.buffers.some((b) => b.uri && !b.uri.startsWith('data:')), `${file} points to a file outside itself`);
  }
  const script = fs.readFileSync('scripts/baku/author-hero-botanicals-props.mjs', 'utf8');
  assert.match(script, /GPL-3\.0-or-later/);
  assert.doesNotMatch(script, /https?:\/\/(?!mikdash\.app)|\bfetch\(|wm\.(?:append|link)|libraries\.load|bpy\.data\.images\.load/, 'the authoring script brings in something from outside');
  return `${NAMES.length * 3} files`;
});

await check('files: triangles and size within the budget, hd never poorer than lite', () => {
  const lines = [];
  for (const name of NAMES) {
    const seen = TIERS.map((tier, i) => {
      const tris = trisOf(models[`${tier}/${name}`]), kb = fs.statSync(`public/models/${tier}/${name}.glb`).size / 1000;
      assert.ok(tris <= BUDGET[name].tris[i] && tris > BUDGET[name].tris[i] * 0.4, `${tier}/${name}: ${tris} triangles, budget ${BUDGET[name].tris[i]}`);
      assert.ok(kb <= BUDGET[name].kb[i], `${tier}/${name}: ${kb.toFixed(1)} kB, budget ${BUDGET[name].kb[i]}`);
      return { tris, kb };
    });
    assert.ok(seen[0].tris <= seen[1].tris && seen[0].kb <= seen[1].kb, `${name}: lite is heavier than hd`);
    lines.push(`\n          ${name.padEnd(34)} lite ${String(seen[0].tris).padStart(5)} tris ${seen[0].kb.toFixed(1).padStart(6)} kB   hd ${String(seen[1].tris).padStart(5)} tris ${seen[1].kb.toFixed(1).padStart(6)} kB`);
  }
  return lines.join('');
});

await check('files: indexed and packed with Meshopt; every number is finite, every normal has length one, no triangle without area', () => {
  let corners = 0;
  for (const tier of TIERS) for (const name of NAMES) {
    const { gltf } = readGlb(`public/models/${tier}/${name}.glb`);
    assert.ok(gltf.extensionsRequired?.includes('EXT_meshopt_compression'), `${tier}/${name} is not packed with Meshopt`);
    for (const mesh of meshesOf(models[`${tier}/${name}`])) {
      const { index, attributes: { position, normal, uv } } = mesh.geometry, at = `${tier}/${name}/${mesh.name}`;
      assert.ok(index && index.count % 3 === 0, `${at} has no index`);
      assert.ok(normal && uv && normal.count === position.count && uv.count === position.count, `${at}: normals or UVs are missing`);
      for (let i = 0; i < index.count; i++) assert.ok(index.getX(i) < position.count, `${at}: index beyond the corners`);
      for (let i = 0; i < position.count; i++) {
        const numbers = [position.getX(i), position.getY(i), position.getZ(i), normal.getX(i), normal.getY(i), normal.getZ(i), uv.getX(i), uv.getY(i)];
        assert.ok(numbers.every(Number.isFinite), `${at}: corner ${i} is not finite`);
        assert.ok(Math.abs(Math.hypot(numbers[3], numbers[4], numbers[5]) - 1) < 0.03, `${at}: normal ${i} is not of length one`);
        assert.ok(numbers[6] >= -0.001 && numbers[6] <= 1.001 && numbers[7] >= -0.001 && numbers[7] <= 1.001, `${at}: UV ${i} is outside the picture`);
      }
      const { points, faces } = shapeOf(mesh);
      const flat = faces.filter(([a, b, c]) => points[b].clone().sub(points[a]).cross(points[c].clone().sub(points[a])).length() < 1e-10).length;
      assert.ok(flat <= faces.length * 0.01, `${at}: ${flat} of ${faces.length} triangles have no area`);
      corners += position.count;
    }
  }
  return `${corners} corners`;
});

await check('files: no triangle shows its back to its own normals, and none is a mere line in the picture', () => {
  let all = 0;
  const wrong = [];
  for (const tier of TIERS) for (const name of NAMES) for (const mesh of meshesOf(models[`${tier}/${name}`])) {
    const { index, attributes: { position, normal, uv } } = mesh.geometry, [p, n] = [0, 1].map(() => [0, 1, 2].map(() => new THREE.Vector3()));
    let [back, line, corners] = [0, 0, 0];
    for (let i = 0; i < index.count; i += 3) {
      const at = [0, 1, 2].map((k) => index.getX(i + k));
      at.forEach((v, k) => { p[k].fromBufferAttribute(position, v); n[k].fromBufferAttribute(normal, v); });
      const face = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0]));
      // Each corner by itself. The sum of the three hides one that points behind its own triangle.
      const behind = n.filter((own) => own.dot(face) <= 0).length;
      if (behind) { back++; corners += behind; }
      const [a, b, c] = at.map((v) => [uv.getX(v), uv.getY(v)]);
      if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-10) line++;
      all++;
    }
    if (back || line) wrong.push(`${tier} ${mesh.name}: ${back} show their back at ${corners} corners, ${line} are a line`);
  }
  assert.deepEqual(wrong, []);
  return `${all} triangles, ${all * 3} corners`;
});

await check('files: each carries its own baked colour, relief, shade and roughness; only the leaf cards show both sides', async () => {
  for (const tier of TIERS) for (const name of NAMES) {
    const { gltf, imageOf } = readGlb(`public/models/${tier}/${name}.glb`), at = `${tier}/${name}`;
    for (const { name: made, pbrMetallicRoughness: pbr, normalTexture, occlusionTexture, doubleSided, alphaMode } of gltf.materials) {
      assert.ok(pbr.baseColorTexture && pbr.metallicRoughnessTexture && normalTexture && occlusionTexture, `${at}/${made} lacks a map`);
      assert.equal(Boolean(doubleSided), alphaMode === 'MASK', `${at}/${made}: only thin leaves may show both sides`);
      assert.equal(alphaMode === 'MASK', /foliage/.test(made), `${at}/${made}: ${alphaMode}`);
    }
    const [first] = gltf.materials;
    const relief = await pixelsOf(imageOf(first.normalTexture)), orm = await pixelsOf(imageOf(first.occlusionTexture));
    let bent = 0, least = 255, most = 0;
    for (let i = 0; i < relief.rgb.length; i += 3) if (Math.hypot(relief.rgb[i] - 128, relief.rgb[i + 1] - 128) > 12) bent++;
    for (let i = 0; i < orm.rgb.length; i += 3) { least = Math.min(least, orm.rgb[i]); most = Math.max(most, orm.rgb[i]); }
    assert.ok(bent / (relief.rgb.length / 3) > 0.04, `${at}: the relief is flat`);
    assert.ok(most - least > 60, `${at}: the baked shade has no depth`);
    assert.ok(relief.width === (tier === 'hd' ? 1024 : 512), `${at}: maps of ${relief.width} px`);
  }
});

/** Even samples over the triangles of a mesh: the light that its colour gives back, its roughness and its metal, from the pictures of the file. */
const surfaceOf = async (name, node, tier = 'hd') => {
  const { gltf, imageOf } = readGlb(`public/models/${tier}/${name}.glb`);
  const mesh = models[`${tier}/${name}`].getObjectByName(node);
  const made = gltf.materials.find((m) => m.name === mesh.material.name);
  const paint = await pixelsOf(imageOf(made.pbrMetallicRoughness.baseColorTexture)), orm = await pixelsOf(imageOf(made.pbrMetallicRoughness.metallicRoughnessTexture));
  const { points, faces, uv } = shapeOf(mesh), shade = mesh.geometry.attributes.color;
  const factor = made.pbrMetallicRoughness.baseColorFactor ?? [1, 1, 1, 1];
  const out = [];
  for (const face of faces) {
    const [a, b, c] = face.map((i) => points[i]);
    const area = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
    for (const w of [[1 / 3, 1 / 3, 1 / 3], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]]) {
      const mix = (get) => face.reduce((s, i, k) => s + w[k] * get(i), 0);
      const texel = (p) => (Math.min(p.height - 1, Math.floor(mix((i) => uv.getY(i)) * p.height)) * p.width + Math.min(p.width - 1, Math.floor(mix((i) => uv.getX(i)) * p.width))) * 3;
      const at = texel(paint), o = texel(orm), tone = [0, 1, 2].map((k) => linearOf(paint.rgb[at + k]) * factor[k] * (shade ? mix((i) => shade.getComponent(i, k)) : 1));
      out.push({ area: area / 4, tone, u: mix((i) => uv.getX(i)), v: mix((i) => uv.getY(i)), leaf: orm.rgb[o] / 255 > 0.34, light: 0.2126 * tone[0] + 0.7152 * tone[1] + 0.0722 * tone[2], rough: orm.rgb[o + 1] / 255 * (made.pbrMetallicRoughness.roughnessFactor ?? 1), metal: orm.rgb[o + 2] / 255 * (made.pbrMetallicRoughness.metallicFactor ?? 1), y: w.reduce((s, v, k) => s + v * [a, b, c][k].y, 0) });
    }
  }
  return out;
};
const meanOf = (samples, get) => samples.reduce((s, x) => s + x.area * get(x), 0) / samples.reduce((s, x) => s + x.area, 0);

await check('files: the bake has reached every face that the viewer paints with it', async () => {
  // Where a ray of the bake missed, the picture keeps its grey ground, and the model shows a dark patch with sharp edges.
  let faces = 0;
  for (const tier of TIERS) for (const name of [...TREES, MINIM, STREET]) {
    const { gltf, imageOf } = readGlb(`public/models/${tier}/${name}.glb`), pictures = new Map();
    for (const mesh of meshesOf(models[`${tier}/${name}`])) {
      const { baseColorTexture } = gltf.materials.find((m) => m.name === mesh.material.name).pbrMetallicRoughness;
      if (!pictures.has(baseColorTexture.index)) pictures.set(baseColorTexture.index, await pixelsOf(imageOf(baseColorTexture)));
      const { rgb, width, height } = pictures.get(baseColorTexture.index), shape = shapeOf(mesh), t = new THREE.Triangle();
      for (const [a, b, c] of shape.faces) {
        const area = t.set(shape.points[a], shape.points[b], shape.points[c]).getArea();
        if (area < 5e-4) continue;
        let bare = 0, all = 0;
        for (let i = 0; i < 6; i++) for (let k = 0; k < 6 - i; k++) {
          const [q, r] = [(i + 1 / 3) / 6, (k + 1 / 3) / 6], at = (read) => read(a) * (1 - q - r) + read(b) * q + read(c) * r;
          const o = (Math.floor(at((n) => shape.uv.getY(n)) * height) * width + Math.floor(at((n) => shape.uv.getX(n)) * width)) * 3;
          all++;
          if ([0, 1, 2].every((n) => Math.abs(rgb[o + n] - 51) < 5)) bare++;
        }
        faces++;
        assert.ok(bare < all / 2, `${tier}/${name}: ${mesh.name} has a bare face of ${(area * 1e4).toFixed(0)} cm² at ${shape.points[a].toArray().map((v) => v.toFixed(2))}`);
      }
    }
  }
  assert.ok(faces > 3000, `only ${faces} faces`);
  return `${faces} faces of more than 5 cm²`;
});

await check('files: the limestone of the trough and the bench is pale and matte, the gold is metal, and no plant shines', async () => {
  const said = [];
  for (const tier of TIERS) {
    for (const node of ['street_trough', 'street_bench']) {
      const stone = (await surfaceOf(STREET, node, tier)).filter(({ y, tone: [r, g] }) => y > 0 && r > g); // without the water, which is green
      const light = meanOf(stone, (s) => s.light), rough = meanOf(stone, (s) => s.rough);
      assert.ok(light >= 0.55, `${tier} ${node}: luminance ${light.toFixed(3)}`);
      assert.ok(rough > 0.7 && meanOf(stone, (s) => s.metal) < 0.02, `${tier} ${node} shines: roughness ${rough.toFixed(2)}`);
      said.push(`${tier} ${node} Y ${light.toFixed(2)}`);
    }
    // The upper side of the low stone under the jars and baskets. It has a place of its own in the picture.
    const slab = (await surfaceOf(STREET, 'street_jars_baskets', tier)).filter(({ u, v }) => u < 0.6 && v > 0.65 && v < 0.85);
    assert.ok(slab.length > 40 && slab.every(({ y }) => y > 0.06 && y < 0.092), `${tier}: ${slab.length} looks at the low stone`);
    const light = meanOf(slab, (s) => s.light);
    assert.ok(light >= 0.55, `${tier}: the low stone under the jars has a luminance of ${light.toFixed(3)}`);
    said.push(`${tier} stone under the jars Y ${light.toFixed(3)}`);
    for (const [name, node] of [[VINE, 'golden_vine_cluster'], [RELIEF, 'palm_relief_fronds']]) {
      const gold = await surfaceOf(name, node, tier);
      assert.ok(meanOf(gold, (s) => s.metal) > 0.9, `${tier} ${node} is not metal`);
      const [r, g, b] = [0, 1, 2].map((k) => meanOf(gold, (s) => s.tone[k]));
      assert.ok(r > g && g > b * 1.3, `${tier} ${node} is not the colour of gold: ${[r, g, b].map((v) => v.toFixed(2))}`);
    }
    for (const name of [...TREES, MINIM]) for (const mesh of meshesOf(models[`${tier}/${name}`])) {
      const skin = (await surfaceOf(name, mesh.name, tier)).filter(({ leaf }) => leaf || !mesh.material.alphaTest);
      assert.ok(meanOf(skin, (s) => s.metal) < 0.02 && meanOf(skin, (s) => s.rough) > 0.35, `${tier} ${mesh.name} shines`);
    }
  }
  return said.join(', ');
});

// ---------------------------------------------------------------------------
console.log('2. Shape');
// ---------------------------------------------------------------------------

/** Cards of leaves: how much of the picture on them is leaf, by the map that the viewer cuts with. */
const leafOf = async (name, node, tier) => {
  const { gltf, imageOf } = readGlb(`public/models/${tier}/${name}.glb`);
  const orm = await pixelsOf(imageOf(gltf.materials.find((m) => m.alphaMode === 'MASK').occlusionTexture));
  const { points, faces, uv } = partOf(name, node, tier);
  let leaf = 0, all = 0, wrong = 0;
  for (const face of faces) {
    const [a, b, c] = face.map((i) => points[i]);
    const area = b.clone().sub(a).cross(c.clone().sub(a)).length();
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8 - i; j++) {
      const w = [(i + 0.33) / 8.4, (j + 0.33) / 8.4]; w.push(1 - w[0] - w[1]);
      const u = face.reduce((s, at, k) => s + w[k] * uv.getX(at), 0), v = face.reduce((s, at, k) => s + w[k] * uv.getY(at), 0);
      const o = (Math.min(orm.height - 1, Math.floor(v * orm.height)) * orm.width + Math.min(orm.width - 1, Math.floor(u * orm.width))) * 3;
      const [red, green] = [orm.rgb[o] / 255 > 0.34, orm.rgb[o + 1] / 255 > 0.34];
      all += area; if (green) leaf += area; if (red !== green) wrong += area;
    }
  }
  return { share: leaf / all, wrong: wrong / all };
};

await check('shape: the red and the green of the map cut out the same leaves close up, and light comes through every crown', async () => {
  const said = [];
  for (const tier of TIERS) for (const [name, kind, least, most] of [[OLIVE, 'olive', 0.25, 0.8], [GNARLED, 'olive_gnarled', 0.25, 0.8], [CYPRESS, 'cypress', 0.3, 0.93], [PALM, 'palm', 0.25, 0.85]]) {
    const { share, wrong } = await leafOf(name, `${kind}_canopy`, tier);
    assert.ok(share > least && share < most, `${tier}/${name}: ${(share * 100).toFixed(0)} % of the cards is leaf`);
    assert.ok(wrong < 0.02, `${tier}/${name}: the two channels disagree on ${(wrong * 100).toFixed(1)} %`);
    if (tier === 'hd') said.push(`${kind} ${(share * 100).toFixed(0)} % leaf`);
  }
  return said.join(', ');
});

await check('shape: trees stand on their roots; one trunk of the olives forks into limbs; the old one is wider and hollow; the cypress is a spire, no cone', () => {
  const said = [];
  for (const tier of TIERS) {
    for (const name of TREES) {
      const box = new THREE.Box3().setFromObject(models[`${tier}/${name}`], true);
      assert.ok(box.min.y <= 0 && box.min.y > -0.6, `${tier}/${name}: its foot is at ${box.min.y.toFixed(2)} m`);
    }
    for (const [name, kind] of [[OLIVE, 'olive'], [GNARLED, 'olive_gnarled']]) {
      const bark = partOf(name, `${kind}_bark`, tier), crown = partOf(name, `${kind}_canopy`, tier);
      const low = stemsAt(bark, bark.box.max.y * 0.12), high = Math.max(...[0.45, 0.55, 0.65, 0.75].map((f) => stemsAt(bark, bark.box.max.y * f)));
      assert.equal(low, 1, `${tier}/${name}: ${low} trunks`);
      assert.ok(high >= 3, `${tier}/${name}: only ${high} limbs`);
      const wide = (y) => { const near = bark.points.filter((p) => Math.abs(p.y - y) < 0.12); return near.length ? new THREE.Box3().setFromPoints(near).getSize(new THREE.Vector3()).x : 0; };
      assert.ok(wide(0.02) > wide(0.7) * 1.1, `${tier}/${name}: the roots do not flare`);
      assert.ok(crown.box.min.y > bark.box.max.y * 0.25, `${tier}/${name}: leaves down to the ground`);
      if (tier === 'hd') said.push(`${kind} ${high} limbs`);
    }
    const girth = (name, node) => { const near = partOf(name, node, tier).points.filter((p) => p.y > 0.5 && p.y < 1); return Math.max(...near.map((p) => Math.hypot(p.x, p.z))); };
    assert.ok(girth(GNARLED, 'olive_gnarled_bark') > girth(OLIVE, 'olive_bark') * 1.25, `${tier}: the old olive has no thicker trunk`);

    const spire = partOf(CYPRESS, 'cypress_canopy', tier), size = spire.box.getSize(new THREE.Vector3());
    assert.ok(size.y / Math.max(size.x, size.z) > 3.6, `${tier}: the cypress is ${(size.y / Math.max(size.x, size.z)).toFixed(1)} times as high as wide`);
    // The outline by height: it narrows to the tip, is widest above the foot, and goes in and out by the clusters of the fronds.
    const outline = Array.from({ length: 24 }, (_, i) => Math.max(0, ...spire.points.filter((p) => Math.floor((p.y - spire.box.min.y) / size.y * 23.999) === i).map((p) => Math.hypot(p.x, p.z))));
    const widest = outline.indexOf(Math.max(...outline));
    assert.ok(widest >= 2 && widest <= 14 && outline[23] < outline[widest] * 0.4, `${tier}: the outline of the cypress ${outline.map((r) => r.toFixed(2))}`);
    const turns = outline.slice(1, -1).filter((r, i) => (r - outline[i]) * (outline[i + 2] - r) < 0).length;
    assert.ok(turns >= 5, `${tier}: the cypress is a smooth cone (${turns} turns of its outline)`);
  }
  return said.join(', ');
});

await check('shape: Tamar: one bare trunk, fronds that arch out of the top and hang, dates under them', () => {
  for (const tier of TIERS) {
    const trunk = partOf(PALM, 'palm_bark', tier), crown = partOf(PALM, 'palm_canopy', tier), dates = partOf(PALM, 'palm_dates', tier);
    const top = trunk.box.max.y;
    assert.ok(stemsAt(trunk, top * 0.3) === 1 && stemsAt(trunk, top * 0.7) === 1, `${tier}: not one trunk`);
    assert.ok(top > 5 && crown.box.min.y > top * 0.45, `${tier}: the trunk is not bare`);
    assert.ok(crown.box.max.y > top + 0.8, `${tier}: no frond rises over the trunk`);
    assert.ok(crown.box.min.y < top - 0.8, `${tier}: no frond hangs`);
    const reach = Math.max(...crown.points.map((p) => Math.hypot(p.x, p.z)));
    assert.ok(reach > 1.8 && reach < 4, `${tier}: fronds of ${reach.toFixed(2)} m`);
    assert.ok(dates.box.max.y < top + 0.5 && dates.box.min.y < top && dates.box.min.y > crown.box.min.y - 0.6, `${tier}: the dates hang at ${dates.box.min.y.toFixed(2)}–${dates.box.max.y.toFixed(2)} m`);
  }
});

await check('shape: Gefen Shel Zahav: a hanging bunch, leaves and tendrils above it, in the space of the one before', () => {
  for (const tier of TIERS) {
    const [bunch, leaves, tendrils] = ['golden_vine_cluster', 'golden_vine_leaves', 'golden_vine_tendrils'].map((n) => partOf(VINE, n, tier));
    const all = bunch.box.clone().union(leaves.box).union(tendrils.box);
    for (const [k, from, to] of [['x', -0.62, 0.68], ['y', -1.58, 0.42], ['z', -0.48, 0.48]]) assert.ok(all.min[k] >= from && all.max[k] <= to, `${tier}: ${k} ${all.min[k].toFixed(2)}..${all.max[k].toFixed(2)}`);
    assert.ok(all.min.y < -1.4 && all.max.y > 0.3, `${tier}: smaller than its mount`);
    assert.ok(leaves.box.getCenter(new THREE.Vector3()).y > bunch.box.getCenter(new THREE.Vector3()).y + 0.6, `${tier}: the leaves are not above the bunch`);
    const wide = (from, to) => new THREE.Box3().setFromPoints(bunch.points.filter((p) => p.y > from && p.y <= to)).getSize(new THREE.Vector3()).x;
    assert.ok(wide(-0.6, -0.1) > wide(-1.6, -1.3) * 1.5, `${tier}: the bunch does not taper to its tip`);
    const grapes = piecesOf(bunch).filter((p) => p.points.length > 6).length;
    assert.ok(grapes >= 30, `${tier}: ${grapes} grapes`);
  }
});

await check('shape: Yechezkel 41:18: a palm with a stepped trunk between two blossoms, alike on both sides, on a flat back', () => {
  for (const tier of TIERS) {
    const [stem, fronds, tzitzim, dates] = ['palm_relief_stem', 'palm_relief_fronds', 'palm_relief_peturei_tzitzim', 'palm_relief_dates'].map((n) => partOf(RELIEF, n, tier));
    const all = [stem, fronds, tzitzim, dates].reduce((box, part) => box.union(part.box), new THREE.Box3());
    assert.ok(all.min.y > -0.02 && all.max.y > 9.6 && all.max.y < 10.3, `${tier}: ${all.min.y.toFixed(2)}..${all.max.y.toFixed(2)} high`);
    assert.ok(Math.max(-all.min.x, all.max.x) < 2.5 && all.min.z > -0.3 && all.max.z < 0.7, `${tier}: beyond its mount`);
    for (const [name, part] of Object.entries({ fronds, tzitzim, dates })) {
      const middle = part.box.getCenter(new THREE.Vector3()).x;
      assert.ok(Math.abs(middle) < 0.03 * part.box.getSize(new THREE.Vector3()).x + 0.01, `${tier}: the ${name} lean to one side (${middle.toFixed(3)})`);
    }
    const [left, right] = [-1, 1].map((s) => tzitzim.points.filter((p) => p.x * s > 0.6).length);
    assert.ok(left > 40 && right > 40, `${tier}: a blossom is missing (${left}, ${right})`);
    // The chevrons step in and out again and again on the way up.
    const outline = Array.from({ length: 60 }, (_, i) => Math.max(0, ...stem.points.filter((p) => p.y > 1 && Math.floor((p.y - 1) / 5.6 * 60) === i).map((p) => p.x))).filter(Boolean);
    const turns = outline.slice(1, -1).filter((r, i) => (r - outline[i]) * (outline[i + 2] - r) < 0).length;
    assert.ok(turns >= 10, `${tier}: ${turns} steps on the trunk`);
  }
});

await check('shape: every date of the relief hangs on its strand, and every strand comes out of the palm', () => {
  const said = [];
  for (const tier of TIERS) {
    const shells = shellsOf(partOf(RELIEF, 'palm_relief_dates', tier));
    // The strands have the picture of the ribs, and the dates have their own.
    const strands = shells.filter(({ at: [u] }) => u < 0.4), dates = shells.filter(({ at: [u] }) => u > 0.7);
    assert.ok(strands.length === 2 && dates.length === 18 && shells.length === 20, `${tier}: ${dates.length} dates on ${strands.length} strands in ${shells.length} pieces`);
    const palm = shellsOf(partOf(RELIEF, 'palm_relief_stem', tier)).flatMap(({ tris }) => tris);
    for (const { tris, box } of strands) assert.equal(apart(tris, palm.filter((t) => box.clone().expandByScalar(0.2).intersectsTriangle(t))), 0, `${tier}: a strand floats beside the palm`);
    const gaps = dates.map(({ tris }) => Math.min(...strands.map((strand) => apart(tris, strand.tris))));
    assert.ok(gaps.every((gap) => gap === 0), `${tier}: dates float ${gaps.map((g) => g.toFixed(3)).join(', ')} amah beside their strands`);
    for (const { box } of dates) assert.ok(box.min.z > -0.001, `${tier}: a date goes ${(-box.min.z).toFixed(3)} amah into the wall`);
    said.push(`${tier} ${dates.length} dates, gap ${Math.max(...gaps).toFixed(2)}`);
  }
  return said.join('; ');
});

await check('shape: the Esrog is closed all round, and the pitom and the oketz are closed and grow out of it', () => {
  const said = [];
  for (const tier of TIERS) {
    const [esrog, ...more] = shellsOf(partOf(MINIM, 'arba_esrog', tier));
    assert.equal(more.length, 0, `${tier}: the Esrog has ${more.length + 1} pieces`);
    assert.equal(esrog.open, 0, `${tier}: the Esrog is open along ${esrog.open} edges`);
    const ends = shellsOf(partOf(MINIM, 'arba_pitom', tier)).sort((a, b) => b.box.max.y - a.box.max.y);
    assert.equal(ends.length, 2, `${tier}: ${ends.length} pieces for the pitom and the oketz`);
    for (const [k, name] of ['pitom', 'oketz'].entries()) {
      const { open, tris, box } = ends[k];
      assert.equal(open, 0, `${tier}: the ${name} is open along ${open} edges`);
      const gap = apart(tris, esrog.tris);
      assert.equal(gap, 0, `${tier}: ${(gap * 1000).toFixed(2)} mm between the ${name} and the Esrog`);
      // It begins under the skin, so that no line of light can open round its foot.
      const [root, skin] = k ? [box.max.y, esrog.box.min.y] : [esrog.box.max.y, box.min.y];
      assert.ok(root - skin > 0.003, `${tier}: the ${name} goes only ${((root - skin) * 1000).toFixed(1)} mm into the Esrog`);
    }
    said.push(`${tier} no open edge of ${esrog.edges.size + ends[0].edges.size + ends[1].edges.size}`);
  }
  return said.join('; ');
});

await check('shape: Vayikra 23:40, Sukkah 32b–34b, 37b: Lulav in the middle, 3 Hadassim on the right and 2 Aravos on the left of the one who holds it, Esrog in the left hand', () => {
  // The one who holds the model looks to -Z, as in the file before this one. His right hand is then on the side of +X.
  const forward = new THREE.Vector3(0, 0, -1), right = forward.clone().cross(new THREE.Vector3(0, 1, 0));
  const side = (p) => p.dot(right);
  for (const tier of TIERS) {
    const part = (n) => partOf(MINIM, n, tier);
    const lulav = part('arba_lulav'), hadas = piecesOf(part('arba_hadas_stems')), aravah = piecesOf(part('arba_aravah_stems'));
    assert.equal(hadas.length, 3, `${tier}: ${hadas.length} Hadassim`);
    assert.equal(aravah.length, 2, `${tier}: ${aravah.length} Aravos`);
    assert.ok(hadas.every(({ middle }) => side(middle) > 0.015), `${tier}: a Hadas is not on the right`);
    assert.ok(aravah.every(({ middle }) => side(middle) < -0.015), `${tier}: an Aravah is not on the left`);
    assert.ok(Math.abs(side(lulav.box.getCenter(new THREE.Vector3()))) < 0.01, `${tier}: the Lulav is not in the middle`);
    assert.ok(side(part('arba_esrog').box.getCenter(new THREE.Vector3())) < -0.1, `${tier}: the Esrog is not in the left hand`);
    // The spine of the Lulav stands a tefach (8 cm) above the Hadassim and the Aravos, and its leaves are closed to the tip.
    const leaves = { hadas: part('arba_hadas_leaves'), aravah: part('arba_aravah_leaves') };
    assert.ok(lulav.box.max.y > Math.max(leaves.hadas.box.max.y, leaves.aravah.box.max.y) + 0.08, `${tier}: the Lulav is not a tefach longer`);
    const tip = new THREE.Box3().setFromPoints(lulav.points.filter((p) => p.y > lulav.box.max.y - 0.06)).getSize(new THREE.Vector3());
    assert.ok(Math.max(tip.x, tip.z) < 0.012, `${tier}: the tip of the Lulav is open by ${(Math.max(tip.x, tip.z) * 1000).toFixed(0)} mm`);
    assert.ok(part('arba_hadas_stems').box.min.y >= -0.001 && part('arba_aravah_stems').box.min.y >= -0.001, `${tier}: a stem below the foot of the Lulav`);
    // The Esrog: wider below than above, the pitom on its upper end and the oketz under it.
    const esrog = part('arba_esrog'), ends = part('arba_pitom');
    const girth = (from, to) => new THREE.Box3().setFromPoints(esrog.points.filter((p) => { const t = (p.y - esrog.box.min.y) / (esrog.box.max.y - esrog.box.min.y); return t >= from && t <= to; })).getSize(new THREE.Vector3()).x;
    assert.ok(girth(0.1, 0.5) > girth(0.75, 0.95) * 1.2, `${tier}: the Esrog has no upper end`);
    assert.ok(ends.box.max.y > esrog.box.max.y + 0.015 && ends.box.min.y < esrog.box.min.y - 0.002, `${tier}: the pitom or the oketz is missing`);
    const inside = (box) => box.clone().expandByScalar(0.002).containsBox(new THREE.Box3().setFromPoints(ends.points.filter((p) => p.y > esrog.box.max.y).map((p) => new THREE.Vector3(p.x, box.max.y, p.z))));
    assert.ok(inside(esrog.box), `${tier}: the pitom is not over the Esrog`);
    // The koishiklech goes round all three kinds.
    const holder = part('arba_koishiklech').box;
    for (const { points } of [...hadas, ...aravah]) assert.ok(points.filter((p) => p.y > holder.min.y && p.y < holder.max.y - 0.03).every((p) => p.x > holder.min.x && p.x < holder.max.x && p.z > holder.min.z - 0.002 && p.z < holder.max.z + 0.002), `${tier}: a stem is outside the holder`);
  }
  // Three leaves from one place, all round the stem: a whorl of a Hadas Meshulash. The leaves of the Aravah are long and narrow.
  // A leaf belongs to the stem its foot stands on. (The leaves of two neighbours reach across each other.)
  const leaves = piecesOf(partOf(MINIM, 'arba_hadas_leaves')), stems = piecesOf(partOf(MINIM, 'arba_hadas_stems')).map(({ points }) => {
    const rings = [];
    for (const p of points.slice().sort((a, b) => a.y - b.y)) { const ring = rings.at(-1); if (ring && p.y - ring.at(-1).y < 0.012) ring.push(p); else rings.push([p]); }
    const line = rings.map((ring) => new THREE.Box3().setFromPoints(ring).getCenter(new THREE.Vector3()));
    assert.ok(line.length >= 4, `a stem of a Hadas has ${line.length} rings of corners`);
    return { line, feet: [] };
  });
  const nearest = (line, p) => line.slice(1).map((end, i) => new THREE.Line3(line[i], end).closestPointToPoint(p, true, new THREE.Vector3())).sort((a, b) => a.distanceTo(p) - b.distanceTo(p))[0];
  for (const { points } of leaves) {
    const foot = points.reduce((low, p) => (p.y < low.y ? p : low));
    const [first, second] = stems.map((stem) => ({ stem, off: nearest(stem.line, foot).distanceTo(foot) })).sort((a, b) => a.off - b.off);
    assert.ok(first.off < 0.006 && second.off > first.off + 0.002, `a leaf stands ${(first.off * 1000).toFixed(1)} mm from one Hadas and ${(second.off * 1000).toFixed(1)} mm from the next`);
    first.stem.feet.push({ foot, middle: new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3()) });
  }
  let whorls = 0;
  for (const { line, feet } of stems) {
    assert.equal(feet.length % 3, 0, `${feet.length} leaves on one Hadas are not all in threes`);
    feet.sort((a, b) => a.foot.y - b.foot.y);
    for (let i = 0; i < feet.length; i += 3) {
      const three = feet.slice(i, i + 3);
      assert.ok(three[2].foot.y - three[0].foot.y < 0.004, `the feet of three leaves are ${((three[2].foot.y - three[0].foot.y) * 1000).toFixed(1)} mm apart in height`);
      const turns = three.map(({ foot, middle }) => { const from = nearest(line, foot); return Math.atan2(middle.z - from.z, middle.x - from.x); }).sort((a, b) => a - b);
      const gaps = turns.map((turn, k) => THREE.MathUtils.radToDeg(k < 2 ? turns[k + 1] - turn : turns[0] + Math.PI * 2 - turn));
      assert.ok(gaps.every((gap) => gap > 80 && gap < 160), `three leaves stand ${gaps.map((g) => g.toFixed(0)).join(', ')} degrees apart round the stem`);
      whorls++;
    }
  }
  assert.ok(whorls >= 21, `${whorls} whorls on the three Hadassim`);
  const long = (list) => { const s = list.map((l) => { const v = l.box.getSize(new THREE.Vector3()); return Math.hypot(v.x, v.y, v.z); }); return s.reduce((a, b) => a + b, 0) / s.length; };
  const willow = long(piecesOf(partOf(MINIM, 'arba_aravah_leaves'))), myrtle = long(leaves);
  assert.ok(willow > myrtle * 1.5, `the leaves of the Aravah (${(willow * 1000).toFixed(0)} mm) are not longer than those of the Hadas (${(myrtle * 1000).toFixed(0)} mm)`);
  return `${whorls} whorls of three`;
});

await check('shape: the woven holder goes round all the stems, and none comes through it', () => {
  for (const tier of TIERS) {
    const root = models[`${tier}/${MINIM}`], names = ['arba_koishiklech', 'arba_hadas_stems', 'arba_aravah_stems'];
    const parts = names.map((n) => root.getObjectByName(n)), { points } = partOf(MINIM, names[0], tier);
    let seen = 0;
    for (let turn = 0; turn < 24; turn++) for (const y of [0.105, 0.125, 0.145, 0.165, 0.185]) for (let side = -5; side <= 5; side++) {
      const a = (turn / 24) * Math.PI * 2, way = new THREE.Vector3(-Math.cos(a), 0, -Math.sin(a));
      const from = new THREE.Vector3(Math.cos(a) - way.z * side * 0.009, y, Math.sin(a) + way.x * side * 0.009);
      const [first] = new THREE.Raycaster(from, way).intersectObjects(parts);
      if (!first) continue;
      seen++;
      assert.equal(first.object.name, names[0], `${tier}: ${first.object.name} comes through the holder at ${first.point.toArray().map((v) => v.toFixed(3))}`);
    }
    assert.ok(seen > 600 && points.length > 40, `${tier}: only ${seen} looks met the holder`);
  }
});

await check('shape: the street props: level on y = 0 with stones that go deep enough for a slope, a hollow trough with water, a low bench', () => {
  for (const tier of TIERS) {
    for (const node of ['street_trough', 'street_jars_baskets', 'street_bench']) {
      const { box } = partOf(STREET, node, tier);
      assert.ok(box.min.y < -0.32 && box.min.y > -0.4 && box.max.y > 0.4 && box.max.y < 0.95, `${tier} ${node}: ${box.min.y.toFixed(2)}..${box.max.y.toFixed(2)} m`);
    }
    const bench = partOf(STREET, 'street_bench', tier);
    assert.ok(Math.abs(bench.box.max.y - 0.45) < 0.05, `${tier}: a seat ${bench.box.max.y.toFixed(2)} m high`);
    // A plumb line into the middle of the trough ends below its rim.
    const mesh = models[`${tier}/${STREET}`].getObjectByName('street_trough'), { box } = partOf(STREET, 'street_trough', tier), middle = box.getCenter(new THREE.Vector3());
    const hit = new THREE.Raycaster(new THREE.Vector3(middle.x, 2, middle.z), new THREE.Vector3(0, -1, 0)).intersectObject(mesh)[0];
    assert.ok(hit && hit.point.y < box.max.y - 0.06 && hit.point.y > 0.05, `${tier}: the trough is not hollow (${hit?.point.y.toFixed(2)} of ${box.max.y.toFixed(2)} m)`);
    // The baskets: full from side to side, so that nobody looks through the fruit to the stone below, and no fruit through the weave.
    const jars = models[`${tier}/${STREET}`].getObjectByName('street_jars_baskets'), baskets = [[0.03, 0.09, 0.225], [0.5, 0.05, 0.19]];
    for (const [x, z, r] of baskets) for (let i = 0; i < 60; i++) {
      const way = r * 0.88 * Math.sqrt((i + 0.5) / 60), a = i * 2.39996;
      const seen = new THREE.Raycaster(new THREE.Vector3(x + Math.cos(a) * way, 2, z + Math.sin(a) * way), new THREE.Vector3(0, -1, 0)).intersectObject(jars)[0];
      // The stone is at 0.09 m, and the fruit begins at two thirds of the basket.
      assert.ok(seen && seen.point.y > 0.2, `${tier}: a basket is open down to ${seen?.point.y.toFixed(2)} m`);
    }
    const { points, uv } = partOf(STREET, 'street_jars_baskets', tier);
    const fruit = points.filter((_, i) => uv.getX(i) > 0.6 && uv.getX(i) < 0.8 && uv.getY(i) > 0.9);
    assert.ok(fruit.length > 150, `${tier}: ${fruit.length} corners of fruit`);
    for (const p of fruit) assert.ok(baskets.some(([x, z, r]) => Math.hypot(p.x - x, p.z - z) < r + 0.01), `${tier}: a fruit hangs outside its basket at ${p.toArray().map((v) => v.toFixed(2))}`);
  }
});

await check('shape: the fruit and the bed under it lie inside the wall of each basket, all round', () => {
  const said = [];
  for (const tier of TIERS) {
    const { points, faces, uv } = partOf(STREET, 'street_jars_baskets', tier);
    // By its place in the picture: the weave, the rims, and the pomegranates and figs with their beds.
    const inPicture = (u0, v0, u1, v1) => faces.filter((f) => { const [u, v] = ['getX', 'getY'].map((get) => f.reduce((sum, i) => sum + uv[get](i) / 3, 0)); return u > u0 && u < u1 && v > v0 && v < v1; });
    const weave = inPicture(0.25, 0.85, 0.6, 1), rims = inPicture(0.88, 0.25, 1, 0.4), fruit = inPicture(0.6, 0.9, 0.8, 1);
    const hoops = piecesOf({ points: [...new Set(rims.flat())].map((i) => points[i]), faces: (() => { const ids = new Map([...new Set(rims.flat())].map((i, k) => [i, k])); return rims.map((f) => f.map((i) => ids.get(i))); })() });
    assert.equal(hoops.length, 2, `${tier}: ${hoops.length} rims`);
    const ray = new THREE.Ray(), hit = new THREE.Vector3(), wall = weave.map((f) => new THREE.Triangle(...f.map((i) => points[i])));
    let looks = 0, least = Infinity;
    for (const face of fruit) for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]]) {
      const p = new THREE.Vector3().addScaledVector(points[face[0]], a).addScaledVector(points[face[1]], b).addScaledVector(points[face[2]], c);
      const { middle, box } = hoops.reduce((x, y) => (Math.hypot(x.middle.x - p.x, x.middle.z - p.z) < Math.hypot(y.middle.x - p.x, y.middle.z - p.z) ? x : y));
      if (p.y > (box.min.y + box.max.y) / 2 - 0.005) continue;
      const out = new THREE.Vector3(p.x - middle.x, 0, p.z - middle.z), far = out.length();
      if (far < 0.02) continue;
      ray.set(new THREE.Vector3(middle.x, p.y, middle.z), out.divideScalar(far));
      let edge = -1;
      for (const { a: x, b: y, c: z } of wall) if (ray.intersectTriangle(x, y, z, false, hit)) edge = Math.max(edge, Math.hypot(hit.x - middle.x, hit.z - middle.z));
      assert.ok(edge > far, `${tier}: fruit ${edge < 0 ? 'beside a hole in the wall' : `${((far - edge) * 1000).toFixed(1)} mm outside the wall`} of a basket, at ${p.toArray().map((v) => v.toFixed(3))}`);
      least = Math.min(least, edge - far); looks++;
    }
    assert.ok(looks > 300, `${tier}: ${looks} looks`);
    said.push(`${tier} at least ${(least * 1000).toFixed(1)} mm inside at ${looks} places`);
  }
  return said.join('; ');
});

await check('shape: the jars and baskets stand on their low stone, with no air under them', () => {
  const said = [], tops = [];
  for (const tier of TIERS) {
    const shells = shellsOf(partOf(STREET, 'street_jars_baskets', tier));
    const stone = shells.filter(({ box }) => box.min.y < 0).flatMap(({ tris }) => tris), vessels = shells.filter(({ box }) => box.min.y >= 0 && box.min.y < 0.1);
    assert.equal(vessels.length, 5, `${tier}: ${vessels.length} vessels near the stone`);
    const top = Math.max(...stone.map((t) => Math.max(t.a.y, t.b.y, t.c.y)));
    tops.push(top);
    let most = 0;
    for (const { tris, box } of vessels) {
      const gap = apart(tris, stone);
      assert.equal(gap, 0, `${tier}: a vessel floats ${(gap * 1000).toFixed(2)} mm over the stone`);
      // What touches the stone is the edge of its foot, and not one point below it.
      const foot = new THREE.Box3().setFromPoints(tris.flatMap(({ a, b, c }) => [a, b, c]).filter((p) => p.y <= top)), wide = foot.getSize(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      assert.ok(Math.max(wide.x, wide.z) > 0.04 && Math.min(wide.x, wide.z) > 0.02, `${tier}: a vessel of ${size.toArray().map((v) => v.toFixed(2))} m stands on ${wide.toArray().map((v) => v.toFixed(3))} m`);
      most = Math.max(most, top - box.min.y);
    }
    said.push(`${tier} stone ${(top * 1000).toFixed(1)} mm high, 5 vessels, gap 0.00 mm, at most ${(most * 1000).toFixed(0)} mm sunk`);
  }
  assert.ok(Math.abs(tops[0] - tops[1]) < 1e-4, `the stone is ${tops.map((t) => (t * 1000).toFixed(2))} mm high in the two tiers`);
  return said.join('; ');
});

// ---------------------------------------------------------------------------
console.log('3. Loader');
// ---------------------------------------------------------------------------

/** The materials of the city, without their pictures. */
const plainMaterials = () => {
  const made = new Map();
  return new Proxy({}, { get(_, key) {
    if (key === 'linkClone') return () => () => {};
    if (key === 'createLinkedVariant') return () => ({ material: new THREE.MeshStandardMaterial(), dispose() {} });
    if (key === 'syncLinked') return () => {};
    if (typeof key !== 'string' || key === 'then') return undefined;
    if (!made.has(key)) made.set(key, new THREE.MeshStandardMaterial({ name: key }));
    return made.get(key);
  } });
};
/** Counts how often each thing is freed. */
const watchFreed = () => {
  const count = new Map();
  return { count, watch(...things) { for (const thing of things.flat()) if (thing && !count.has(thing)) { count.set(thing, 0); thing.addEventListener('dispose', () => count.set(thing, count.get(thing) + 1)); } } };
};
const sceneModule = await load('engine/scene');
/** The real hills with their real groves. */
const hill = (() => {
  const sky = new Proxy({}, { get: () => ({ value: new THREE.Vector3(0, 1, 0) }) });
  const made = sceneModule.buildJerusalemTerrain(plainMaterials(), sky, { keepClear: sceneModule.inHillClearing });
  made.setTunnelOpenings(true, 'bayis_sheni');
  return made;
})();
const { createSculptedAssetSwapper } = await load('builders/sculptedOrnamentLoader');
const grovesOf = () => { const list = []; hill.group.traverse((o) => { if (TREES.includes(o.userData.sculptAsset)) list.push(o); }); return list; };
const isFinite3 = ({ array }) => array.every(Number.isFinite);

await check('loader: on high and ultra every grove of the hills gets the new tree with leaf cards; on medium it is as it was before', async () => {
  const groves = grovesOf();
  assert.ok(groves.length >= 4 && new Set(groves.map((g) => g.userData.sculptAsset)).size === 4, `${groves.length} groves`);
  const before = groves.map((g) => [g.geometry, g.material]);
  const swapper = createSculptedAssetSwapper(hill.group);
  const freed = watchFreed(), shares = watchFreed(), barks = [], others = [];
  // Whoever listens to a material of the hillside, as the WebGPU port does, may hear of its end only when it ends.
  shares.watch(before.map(([, material]) => material));
  hill.group.traverse((o) => { if (o.isInstancedMesh && !groves.includes(o)) others.push(o); });
  for (const [quality, tier] of [['high', 'lite'], ['ultra', 'hd'], ['high', 'lite']]) {
    await swapper.setQuality(quality);
    for (const [i, grove] of groves.entries()) {
      const { geometry, material: [wood, material] } = grove, name = `${quality} ${grove.name}`;
      const expectedTier = grove.userData.sculptAsset === PALM ? 'hd' : tier;
      assert.notEqual(geometry, before[i][0], `${name}: still the simple tree`);
      assert.equal(geometry.index.count / 3, trisOf(models[`${expectedTier}/${grove.userData.sculptAsset}`]), `${name}: not the ${expectedTier} model`);
      for (const key of ['position', 'normal', 'uv', 'color', 'aLeaf']) assert.ok(geometry.attributes[key] && isFinite3(geometry.attributes[key]), `${name}: ${key}`);
      const leaves = [...geometry.attributes.aLeaf.array];
      assert.ok(leaves.includes(0) && leaves.some((v) => v > 0.4 && v < 0.5) && leaves.every((v) => v < 0.5), `${name}: the shader would cut its own ragged holes into the leaves`);
      const old = before[i][1];
      assert.equal(grove.material.length, 2, `${name}: wood and leaves`);
      assert.ok(material !== old && wood !== old, `${name}: the material of the whole hillside would get the picture of one tree`);
      assert.ok(material.map && material.alphaMap && material.normalMap && material.alphaTest > 0.2 && material.alphaTest < 0.6 && material.side === THREE.DoubleSide, `${name}: no leaves in the material`);
      // The trunk and the limbs are solid: no picture cuts into them, and nobody pays for their inner side.
      assert.ok(wood.map && wood.normalMap && !wood.alphaMap && wood.alphaTest === 0 && wood.side === THREE.FrontSide && !wood.transparent, `${name}: the wood is not solid`);
      const [first, second, ...more] = geometry.groups;
      assert.ok(!more.length && first.start === 0 && first.materialIndex === 0 && second.start === first.count && second.materialIndex === 1 && first.count + second.count === geometry.index.count, `${name}: ${JSON.stringify(geometry.groups)}`);
      for (let i = 0; i < geometry.index.count; i++) assert.equal(geometry.attributes.aLeaf.getX(geometry.index.getX(i)) > 0, i >= first.count, `${name}: corner ${i} is in the wrong group`);
      const trunk = meshesOf(models[`${expectedTier}/${grove.userData.sculptAsset}`]).filter((m) => !m.material.alphaTest).reduce((n, m) => n + m.geometry.index.count, 0);
      assert.equal(first.count, trunk, `${name}: the first group is not the wood`);
      barks.push(`${quality} ${grove.name} ${trunk / 3}`);
      assert.ok(!old.map && !old.alphaMap && old.alphaTest === 0 && old.side === THREE.DoubleSide, `${name}: the shared material was changed`);
      for (const copy of grove.material) {
        assert.ok('TB_NO_POINT_LIGHTS' in copy.defines, `${name}: reads all lamps`);
        assert.equal(copy.customProgramCacheKey(), old.customProgramCacheKey());
        assert.ok(copy.defines !== old.defines && copy.userData !== old.userData, `${name}: a copy shares its defines or its data with the hillside`);
        assert.ok(!Object.hasOwn(copy, '_listeners') || copy._listeners !== old._listeners, `${name}: a copy took the listeners of the hillside`);
      }
      // The overlay of today's courts looks for the material of the hillside on the other plants, for it passes over lists of materials.
      assert.ok(others.some((o) => o.material === old), `${name}: nothing else on the hills shows the material of this grove`);
      // The grove keeps the mean colour of its simple form: green, and not many times darker or lighter.
      const look = (g) => { let n = 0; const s = [0, 0, 0]; const { color, aLeaf } = g.attributes; for (let k = 0; k < color.count; k++) if (aLeaf.getX(k) > 0.4) { n++; for (let c = 0; c < 3; c++) s[c] += color.getComponent(k, c); } return s.map((v) => v / n); };
      const mean = models[`${expectedTier}/${grove.userData.sculptAsset}`].getObjectByProperty('isMesh', true) && meshesOf(models[`${expectedTier}/${grove.userData.sculptAsset}`]).find((m) => m.material.alphaTest > 0).material.userData.meanColor;
      const [now, then] = [look(geometry).map((v, c) => v * mean[c]), look(before[i][0])];
      for (let c = 0; c < 3; c++) assert.ok(now[c] / then[c] > 0.4 && now[c] / then[c] < 2, `${name}: colour ${now.map((v) => v.toFixed(3))} beside ${then.map((v) => v.toFixed(3))}`);
      freed.watch(geometry, wood, material);
    }
  }
  assert.ok([...shares.count.values()].every((n) => n === 0), `a change from high to ultra told ${[...shares.count.values()]} times that the hillside is gone`);
  // The overlay of today's courts changes the shader of the hillside while the leaf cards are on it, and takes it back later.
  const [grove] = groves, [, shared] = before[0], { onBeforeCompile, customProgramCacheKey } = shared;
  const versions = grove.material.map((m) => m.version), shown = { value: 1 };
  let asked = 0;
  shared.onBeforeCompile = () => { asked++; };
  shared.customProgramCacheKey = () => 'overlay';
  shared.needsUpdate = true;
  shared.userData.tsl = { uPdClear: shown };
  for (const [i, copy] of grove.material.entries()) {
    assert.ok(copy.version > versions[i], `the ${copy.name} do not hear that the shader of the hillside changed`);
    assert.equal(copy.customProgramCacheKey(), 'overlay');
    copy.onBeforeCompile({ fragmentShader: '' }, {});
    assert.equal(asked, i + 1, `the ${copy.name} keep the old shader`);
    assert.equal(copy.userData.tsl.uPdClear, shown, `the ${copy.name} do not see the handle of the overlay`);
  }
  delete shared.userData.tsl;
  Object.assign(shared, { onBeforeCompile, customProgramCacheKey });
  await swapper.setQuality('medium');
  groves.forEach((g, i) => assert.ok(g.geometry === before[i][0] && g.material === before[i][1], `${g.name} did not go back`));
  assert.ok([...freed.count.values()].every((n) => n === 1), `freed ${[...freed.count.values()]} times`);
  await swapper.setQuality('ultra');
  const last = groves.map((g) => [g.geometry, ...g.material]).flat();
  freed.watch(last);
  swapper.dispose();
  groves.forEach((g, i) => assert.ok(g.geometry === before[i][0] && g.material === before[i][1]));
  assert.ok(last.every((thing) => freed.count.get(thing) === 1), 'dispose() leaves something behind');
  assert.ok([...shares.count.values()].every((n) => n === 0), `the hillside was told ${[...shares.count.values()]} times that it is gone`);
  return `${groves.length} groves, ${freed.count.size} shapes and materials freed once, the material of the hillside never; triangles of solid wood: ${barks.slice(0, 6).join(', ')}`;
});

/** How the alpha of a leaf comes about in finished GLSL: a function of the texels of the colour picture and of the mask. */
const glslAlpha = (code) => {
  const body = code.slice(code.indexOf('void main()'), code.indexOf('#ifdef USE_ALPHATEST', code.indexOf('void main()')));
  const steps = [];
  for (const [line] of body.matchAll(/diffuseColor \*= sampledDiffuseColor;|diffuseColor\.a \*?= [^;]*;/g)) {
    const mask = line.match(/texture2D\( ?alphaMap, vAlphaMapUv ?\)\.([rgb]);/), k = mask && 'rgb'.indexOf(mask[1]);
    if (line.startsWith('diffuseColor *=')) steps.push((a, map) => a * map);
    else if (mask) steps.push(line.includes('*=') ? (a, map, orm) => a * orm[k] : (a, map, orm) => orm[k]);
    else throw new Error(`the test cannot read: ${line}`);
  }
  assert.ok(steps.length, 'no alpha in the shader');
  return (map, orm) => steps.reduce((a, step) => step(a, map, orm), 1);
};
/** The same for WGSL. There the material takes its colour from the picture, and the alpha of the picture gets lost on the way. */
const wgslAlpha = (code) => {
  const lines = [...code.slice(0, code.lastIndexOf('discard;')).matchAll(/DiffuseColor\.w = ([^;]*);/g)].map((m) => m[1]);
  assert.equal(lines.length, 1, `the test cannot read: ${lines.join(' / ')}`);
  const mask = lines[0].match(/^\( vec4<f32>\( DiffuseColor\.w \) \* \( vec4<f32>\( object\.\w+ \) \* nodeVar\d+ \) \)\.([xyz])$/);
  assert.ok(mask, `the test cannot read: ${lines[0]}`);
  assert.match(code, /DiffuseColor = \( vec4<f32>\( .*, 1\.0 \) \* \( \w+ \* vec4<f32>\( vInstanceColor, 1\.0 \) \) \);/, 'the colour has an alpha of its own');
  const k = 'xyz'.indexOf(mask[1]);
  return (map, orm) => orm[k];
};
/** How much of the cards is leaf, close up and where the card is so far away that a pixel takes `size` by `size` texels. */
const coverage = async (name, tier, alpha, size) => {
  const { gltf, imageOf } = readGlb(`public/models/${tier}/${name}.glb`), made = gltf.materials.find((m) => m.alphaMode === 'MASK');
  const read = async (index) => (await sharp(imageOf(index)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }));
  const [paint, orm] = [await read(made.pbrMetallicRoughness.baseColorTexture), await read(made.occlusionTexture)];
  const wide = orm.info.width / size, tall = orm.info.height / size, scale = paint.info.width / orm.info.width;
  assert.ok(Number.isInteger(scale), `${name}: pictures of different sizes`);
  const leaf = new Uint8Array(wide * tall);
  for (let y = 0; y < tall; y++) for (let x = 0; x < wide; x++) {
    let map = 0; const o = [0, 0, 0];
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) for (let k = 0; k < 3; k++) o[k] += orm.data[((y * size + j) * orm.info.width + x * size + i) * 4 + k];
    for (let j = 0; j < size * scale; j++) for (let i = 0; i < size * scale; i++) map += paint.data[((y * size * scale + j) * paint.info.width + x * size * scale + i) * 4 + 3];
    leaf[y * wide + x] = Number(alpha(map / 255 / (size * scale) ** 2, o.map((v) => v / 255 / size ** 2)) > 0.34);
  }
  let [some, all] = [0, 0];
  for (const mesh of meshesOf(models[`${tier}/${name}`]).filter((m) => m.material.alphaTest)) {
    const { points, faces, uv } = shapeOf(mesh);
    for (const [a, b, c] of faces) {
      const area = points[b].clone().sub(points[a]).cross(points[c].clone().sub(points[a])).length();
      for (let i = 0; i < 12; i++) for (let j = 0; j < 12 - i; j++) {
        const [q, r] = [(i + 1 / 3) / 12, (j + 1 / 3) / 12], at = (get) => get(a) * (1 - q - r) + get(b) * q + get(c) * r;
        all += area; some += area * leaf[Math.min(tall - 1, Math.floor(at((n) => uv.getY(n)) * tall)) * wide + Math.min(wide - 1, Math.floor(at((n) => uv.getX(n)) * wide))];
      }
    }
  }
  return some / all;
};

await check('loader: the vine and the relief come as shape alone, in the plain gold of the Heichal, with indexed corners', async () => {
  for (const asset of [VINE, RELIEF]) for (const patina of [false, true]) {
    const gold = new THREE.MeshStandardMaterial({ metalness: 1, vertexColors: patina });
    const base = new THREE.BoxGeometry(), mesh = new THREE.InstancedMesh(base, gold, 2);
    mesh.userData.sculptAsset = asset;
    const root = new THREE.Group().add(mesh), swapper = createSculptedAssetSwapper(root);
    for (const [quality, tier] of [['high', 'lite'], ['ultra', 'hd']]) {
      await swapper.setQuality(quality);
      const { geometry } = mesh;
      assert.ok(geometry !== base && geometry.index, `${asset}: no shape on ${quality}`);
      assert.equal(geometry.index.count / 3, trisOf(models[`${tier}/${asset}`]));
      assert.equal(mesh.material, gold, `${asset}: another material than its mount`);
      assert.ok(isFinite3(geometry.attributes.position) && isFinite3(geometry.attributes.normal) && isFinite3(geometry.attributes.uv));
      // The gold repeats every 1.2 m. The places in the picture of the model itself would stretch it.
      const { position, uv } = geometry.attributes;
      let stretch = 0, n = 0;
      for (let i = 0; i < geometry.index.count; i += 3) {
        const [a, b] = [geometry.index.getX(i), geometry.index.getX(i + 1)];
        const long = Math.hypot(position.getX(a) - position.getX(b), position.getY(a) - position.getY(b), position.getZ(a) - position.getZ(b));
        if (long > 0.02) { stretch += Math.hypot(uv.getX(a) - uv.getX(b), uv.getY(a) - uv.getY(b)) / long; n++; }
      }
      assert.ok(stretch / n > 0.45 && stretch / n < 1.1, `${asset}: ${(stretch / n).toFixed(2)} pictures to the metre`);
      assert.equal(Boolean(geometry.attributes.color), patina, `${asset}: patina`);
    }
    swapper.dispose();
    assert.equal(mesh.geometry, base);
  }
});

// ---------------------------------------------------------------------------
console.log('4. Street');
// ---------------------------------------------------------------------------

const PROPS = ['street_trough', 'street_jars_baskets', 'street_bench'];
const propsIn = (root) => { const list = []; root.traverse((o) => { if (PROPS.includes(o.name)) list.push(o); }); return list; };
const seen = (object) => { for (let o = object; o; o = o.parent) if (!o.visible) return false; return true; };

await check('street: only on high and ultra of Bayis Sheni; a change of quality or era while the file loads, a failed load, and disposal', async () => {
  const { buildJerusalemPilgrims } = await load('builders/jerusalemPilgrims');
  const { createMaterialLibrary, textureQuality } = await load('materials/textures');
  const { pilgrimageTreads } = await load('engine/steppedRoad');
  const { terrainHeightAt } = sceneModule;
  scope.release(STREET);
  network.asked.length = 0;
  const library = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
  const roads = { ezra: pilgrimageTreads().slice(), herodian: pilgrimageTreads().slice(), spur: [], markets: [] };
  const made = [];
  const start = (era = 'bayis_sheni') => { const p = buildJerusalemPilgrims(plainMaterials(), terrainHeightAt, roads); made.push(p); p.setEra(era); p.update(0); return p; };
  const settle = async (p) => { for (let i = 0; i < 40; i++) { await pause(); p.update(i); } };
  const set = (p, quality) => { library.setQuality(quality); assert.equal(textureQuality(), quality); p.update(1); };
  const askedOf = () => network.asked.filter((f) => f.includes(STREET)).map((f) => f.split('/')[2]);
  const freed = watchFreed();
  const rejected = [];
  const onReject = (reason) => rejected.push(reason);
  process.on('unhandledRejection', onReject);
  try {
    const street = start();
    await settle(street);
    set(street, 'medium');
    await settle(street);
    assert.ok(!propsIn(street.group).length && !askedOf().length, 'low or medium loads the props');
    const first = street.group.children[0], people = street.group.children.length;

    // high, and ultra before the file for high has come: only the second one is shown.
    let open;
    network.gate = (file) => (file.includes(STREET) ? new Promise((r) => { const before = open; open = () => { before?.(); r(); }; }) : undefined);
    set(street, 'high');
    await until(() => askedOf().includes('lite'));
    set(street, 'ultra');
    await until(() => askedOf().includes('hd'));
    assert.equal(propsIn(street.group).length, 0);
    open(); network.gate = null;
    await settle(street);
    const hd = propsIn(street.group);
    // Three resting places on the road, and one on the plaza for each of the three sizes of the amah.
    assert.equal(hd.length, 18, `${hd.length} props`);
    assert.equal(hd.filter(seen).length, 12, `${hd.filter(seen).length} props in view`);
    assert.equal(hd[0].geometry.index.count / 3, trisOf(models[`hd/${STREET}`].getObjectByName('street_trough')), 'not the hd model');
    assert.equal(street.group.children[0], first, 'the first child is how the city knows that the street was built again');
    for (const mesh of hd) {
      assert.ok(mesh.geometry.index && mesh.material.side === THREE.FrontSide && 'TB_NO_POINT_LIGHTS' in mesh.material.defines && mesh.material.map && mesh.material.normalMap, mesh.name);
      assert.ok(!Object.hasOwn(mesh, 'onBeforeRender') && !Object.hasOwn(mesh, 'onAfterRender'), `${mesh.name} does something while it is drawn`);
      freed.watch(mesh.geometry, mesh.material, mesh.material.map, mesh.material.normalMap);
    }
    assert.equal(new Set(hd.map((m) => m.material)).size, 1, 'one material is enough');

    set(street, 'high');
    await settle(street);
    const lite = propsIn(street.group);
    assert.equal(lite.length, 18);
    assert.ok(lite[1].geometry.index.count < hd[1].geometry.index.count, 'high still shows the hd model');
    assert.ok([...freed.count.values()].every((n) => n === 1), `the hd model was freed ${[...freed.count.values()]} times`);

    // While the street is hidden, a lower quality still frees at once what it no longer needs, and a higher one loads nothing.
    const gone = watchFreed(), pictures = new Set(lite.flatMap(({ material: m }) => [m.map, m.normalMap, m.roughnessMap, m.aoMap]).filter(Boolean));
    gone.watch(lite.map((m) => m.geometry), lite[0].material, ...pictures);
    street.setModernAerialVisible(true); street.update(2);
    assert.ok(propsIn(street.group).length === 18 && [...gone.count.values()].every((n) => n === 0), 'hiding alone frees the props');
    set(street, 'low');
    assert.equal(propsIn(street.group).length, 0, 'the hidden street keeps its props after the change to low');
    assert.ok(pictures.size === 3 && [...gone.count.values()].every((n) => n === 1), `hidden, high to low: freed ${[...gone.count.values()]} times (${pictures.size} pictures)`);
    const calls = askedOf().length;
    set(street, 'high');
    await settle(street);
    assert.ok(askedOf().length === calls && !propsIn(street.group).length, 'a hidden street loads the props');
    street.setModernAerialVisible(false);
    await settle(street);
    assert.equal(propsIn(street.group).length, 18, 'the props do not come back with the street');

    // Today's city from the air has no ancient street. Ezra and the Third House have no such props either.
    street.setModernAerialVisible(true); street.update(2);
    assert.equal(propsIn(street.group).filter(seen).length, 0);
    street.setModernAerialVisible(false); street.update(3);
    assert.equal(propsIn(street.group).filter(seen).length, 12);
    for (const era of ['bayis_sheni_ezra', 'bayis_shlishi']) {
      street.setEra(era); street.update(4); await settle(street);
      assert.equal(propsIn(street.group).length, 0, `props in ${era}`);
    }

    // Back in Bayis Sheni, and gone again before the file has come.
    let late; network.gate = (file) => (file.includes(STREET) ? new Promise((r) => { late = r; }) : undefined);
    const asked = askedOf().length;
    street.setEra('bayis_sheni'); street.update(5);
    await until(() => askedOf().length > asked);
    street.setEra('bayis_sheni_ezra'); street.update(6);
    late(); network.gate = null;
    await settle(street);
    assert.equal(propsIn(street.group).length, 0, 'the props came into another era');

    // A file that does not come leaves the street as it was, and the next change asks again.
    network.gate = (file) => (file.includes(STREET) ? 'fail' : undefined);
    street.setEra('bayis_sheni'); street.update(7);
    await settle(street);
    assert.equal(propsIn(street.group).length, 0);
    assert.equal(street.group.children.length, people);
    network.gate = null;
    set(street, 'ultra');
    await settle(street);
    const again = propsIn(street.group);
    assert.equal(again.length, 18, 'no second try after a failed load');
    for (const mesh of again) freed.watch(mesh.geometry, mesh.material, mesh.material.map);
    street.dispose();
    assert.ok([...freed.count.values()].every((n) => n === 1), `dispose(): freed ${[...freed.count.values()]} times`);

    let never; network.gate = (file) => (file.includes(STREET) ? new Promise((r) => { never = r; }) : undefined);
    const other = start();
    await until(() => never);
    other.dispose();
    never(); network.gate = null;
    await settle(other);
    assert.equal(propsIn(other.group).length, 0, 'props came after dispose()');
    assert.deepEqual(rejected, []);
    return `${freed.count.size} shapes, materials and pictures freed once each`;
  } finally {
    process.off('unhandledRejection', onReject);
    network.gate = null;
    library.setQuality('low');
    for (const p of made) p.dispose();
    for (const tier of TIERS) models[`${tier}/${STREET}`] = await scope.load(STREET, tier);
  }
});

/** The drawn triangles near a place, by cells on the ground. */
class Drawn {
  constructor(roots, box, { cell = 1, keep = () => true } = {}) {
    this.cell = cell; this.cells = new Map(); this.count = 0;
    const p = [0, 1, 2].map(() => new THREE.Vector3()), place = new THREE.Matrix4(), bounds = new THREE.Box3();
    for (const root of roots) root.traverse((mesh) => {
      if (!mesh.isMesh || !keep(mesh)) return;
      for (let o = mesh; o; o = o.parent) if (o.parent?.isLOD ? o.parent.levels.find(({ object }) => object.children.length || object.isMesh)?.object !== o : !o.visible) return;
      const { index, attributes: { position }, drawRange } = mesh.geometry;
      if (!position) return;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const end = Math.min((index ?? position).count, drawRange.start + drawRange.count);
      for (let copy = 0; copy < (mesh.isInstancedMesh ? mesh.count : 1); copy++) {
        if (mesh.isInstancedMesh) { mesh.getMatrixAt(copy, place); place.premultiply(mesh.matrixWorld); } else place.copy(mesh.matrixWorld);
        if (!bounds.copy(mesh.geometry.boundingBox).applyMatrix4(place).intersectsBox(box)) continue;
        for (let i = drawRange.start; i + 2 < end; i += 3) {
          for (let k = 0; k < 3; k++) p[k].fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(place);
          bounds.setFromPoints(p);
          if (!bounds.intersectsBox(box)) continue;
          const face = { a: p[0].clone(), b: p[1].clone(), c: p[2].clone(), name: mesh.name || mesh.material.name };
          this.count++;
          for (let x = Math.floor(Math.max(bounds.min.x, box.min.x) / cell); x <= Math.floor(Math.min(bounds.max.x, box.max.x) / cell); x++)
            for (let z = Math.floor(Math.max(bounds.min.z, box.min.z) / cell); z <= Math.floor(Math.min(bounds.max.z, box.max.z) / cell); z++) {
              const key = `${x},${z}`; if (!this.cells.has(key)) this.cells.set(key, []); this.cells.get(key).push(face);
            }
        }
      }
    });
  }
  /** The height of the highest face under a place. A place with nothing under it is an error, never skipped. */
  top(x, z) {
    let best = null;
    for (const { a, b, c, name } of this.cells.get(`${Math.floor(x / this.cell)},${Math.floor(z / this.cell)}`) ?? []) {
      const area = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
      if (Math.abs(area) < 1e-9) continue;
      const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / area, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / area;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const y = u * a.y + v * b.y + (1 - u - v) * c.y;
      if (!best || y > best.y) best = { y, name };
    }
    assert.ok(best, `nothing is drawn under ${x.toFixed(1)}, ${z.toFixed(1)}`);
    return best;
  }
  /** The names of what cuts into a box that is turned: `into` leads from the world to the box. */
  inside(box, into, near) {
    const found = new Set(), t = new THREE.Triangle();
    for (let x = Math.floor((near.x - 3) / this.cell); x <= Math.floor((near.x + 3) / this.cell); x++) for (let z = Math.floor((near.z - 3) / this.cell); z <= Math.floor((near.z + 3) / this.cell); z++)
      for (const { a, b, c, name } of this.cells.get(`${x},${z}`) ?? []) {
        t.a.copy(a).applyMatrix4(into); t.b.copy(b).applyMatrix4(into); t.c.copy(c).applyMatrix4(into);
        if (box.intersectsTriangle(t)) found.add(name);
      }
    return [...found];
  }
}

/** The whole city of Bayis Sheni at Ultra with the House and its stairs, over the real hills. Both checks below use it. */
let town = null;
const townOf = () => town ??= (async () => {
  const { createMaterialLibrary } = await load('materials/textures');
  const { buildJerusalemCity } = await load('builders/jerusalemCity');
  const { buildTempleArchitecture } = await load('builders/templeArchitecture');
  const { buildSacredVessels } = await load('builders/sacredVessels');
  const { buildTempleEras } = await load('builders/templeEras');
  const { SCALE_PIVOT_METERS } = await load('data/units');
  const { DEFAULT_SHITTAH } = await load('data/shittahDefaults');
  const library = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
  // The House of Bayis Sheni with its stairs. They grow with the amah, over ground that stays as it is.
  const arch = buildTempleArchitecture(library), vessels = buildSacredVessels(library);
  const eras = buildTempleEras(library, [new THREE.Group().add(arch.group, vessels.group)], { persistentGeometryCache: false });
  eras.setEra('bayis_sheni'); eras.applyShittah({ ...DEFAULT_SHITTAH });
  const world = new THREE.Group(), temple = new THREE.Group().add(eras.group), city = buildJerusalemCity(library, {});
  world.add(temple, city.group);
  // As in the app: the city is built while the ground still carries the ring road of today, and the props come before that road goes.
  hill.setModernAerial(null, null, true);
  city.setExistingPlatform(false); city.setPresentOnly(false); city.setQuality('high'); city.setEra('bayis_sheni');
  await city.ready;
  library.setQuality('ultra');
  city.update(0);
  await until(() => propsIn(city.group).length > 0);
  // The road of today cuts more than a metre into the place that is meant for 57.6 cm. Nothing may stand there until it goes.
  assert.equal(propsIn(city.group).length, 15, 'with the ring road of today');
  hill.setModernAerial(null, null, false);
  assert.equal(propsIn(city.group).length, 18, 'without it');
  // In the file the three stand in a row. Each is measured from its own middle.
  const ownBox = Object.fromEntries(PROPS.map((n) => [n, partOf(STREET, n).box.clone().translate(new THREE.Vector3().setFromMatrixPosition(models[`hd/${STREET}`].getObjectByName(n).parent.matrixWorld).negate())]));
  const undo = Object.fromEntries(PROPS.map((n) => [n, models[`hd/${STREET}`].getObjectByName(n).matrix.clone().invert()]));
  /** Take a size of the amah, and find the props that are in view then, from what is drawn. */
  const spotsAt = (size, meters) => {
    const scale = meters / 0.48;
    temple.scale.setScalar(scale);
    temple.position.set(...SCALE_PIVOT_METERS).multiplyScalar(1 - scale);
    world.updateMatrixWorld(true); city.update(0); world.updateMatrixWorld(true);
    const props = propsIn(city.group).filter(seen);
    assert.equal(props.length, 12, `${size}: ${props.length} props in view`);
    const spots = props.map((mesh) => {
      const frame = mesh.matrixWorld.clone().multiply(undo[mesh.name]), at = new THREE.Vector3().setFromMatrixPosition(frame);
      const up = new THREE.Vector3().setFromMatrixColumn(frame, 1);
      assert.ok(Math.abs(up.y - 1) < 1e-4, `${mesh.name} leans`);
      return { name: mesh.name, frame, at, into: frame.clone().invert(), box: ownBox[mesh.name], onRoad: at.z > 400, lod: mesh.parent.parent };
    });
    assert.equal(spots.filter((s) => s.onRoad).length, 9, `${size}: props on the road`);
    return spots;
  };
  return { city, eras, library, spotsAt };
})();

await check('street: every prop stands on what is drawn, for 3 sizes of the amah and 2 grids of the ground, clear of the people, the booths, the baths, the stairs and the ten decrees', async () => {
  const { city, eras, spotsAt } = await townOf();
  const { pilgrimageTreads } = await load('engine/steppedRoad');
  const { AMAH_STANDARDS } = await load('data/units');
  const { TEN_GEZEIROS_SITES } = await load('data/tenGezeiros');
  const { kedushahZoneAt } = await load('data/kedushahZones');
  const { DEFAULT_SHITTAH } = await load('data/shittahDefaults');
  const ground = hill.group.getObjectByName('ground'), treads = pilgrimageTreads(), sites = Object.values(TEN_GEZEIROS_SITES);
  const isPerson = /^aliyah-laregel/;
  let probes = 0, least = { lane: Infinity, person: Infinity, site: Infinity, gap: 0, sunk: 0 };
  for (const [size, { meters }] of Object.entries(AMAH_STANDARDS)) {
    const spots = spotsAt(size, meters);

    // The people on their way, for five minutes.
    const walkers = []; city.group.traverse((o) => { if (isPerson.test(o.name) && o.isInstancedMesh) walkers.push(o); });
    assert.ok(walkers.length >= 5, 'nobody walks');
    const local = new THREE.Vector3(), place = new THREE.Matrix4();
    for (let t = 0; t < 300; t += 1.5) {
      city.update(t);
      for (const mesh of walkers) for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, place); local.setFromMatrixPosition(place);
        for (const { into, box, name, at } of spots) {
          if (Math.abs(at.x - local.x) > 4 || Math.abs(at.z - local.z) > 4) continue;
          const q = local.clone().applyMatrix4(into), gap = Math.hypot(Math.max(0, box.min.x - q.x, q.x - box.max.x), Math.max(0, box.min.z - q.z, q.z - box.max.z));
          least.person = Math.min(least.person, gap);
          assert.ok(gap > 0.6, `${size}: a pilgrim comes within ${gap.toFixed(2)} m of ${name}`);
        }
      }
    }
    city.update(0);

    for (const coarse of [false, true]) {
      hill.setCoarse(coarse); hill.group.updateMatrixWorld(true);
      for (const { name, frame, at, into, box, onRoad } of spots) {
        const what = `${size}, ${coarse ? 'coarse' : 'fine'} grid, ${name} at ${at.x.toFixed(0)}, ${at.z.toFixed(0)}`;
        const area = new THREE.Box3().setFromCenterAndSize(at, new THREE.Vector3(8, 16, 8));
        const stand = new Drawn([city.group, eras.group, ground], area, { cell: 0.5, keep: (m) => !isPerson.test(m.name) && !PROPS.includes(m.name) });
        for (let i = 0; i <= 6; i++) for (let j = 0; j <= 4; j++) {
          const p = new THREE.Vector3(box.min.x + (box.max.x - box.min.x) * i / 6, 0, box.min.z + (box.max.z - box.min.z) * j / 4).applyMatrix4(frame);
          const under = stand.top(p.x, p.z), over = under.y - at.y;
          // Sunk: how far the ground comes up into it. Gap: how far its stones must reach down.
          least.sunk = Math.max(least.sunk, over); least.gap = Math.max(least.gap, -over);
          assert.ok(over < 0.03, `${what}: ${(over * 100).toFixed(0)} cm deep in ${under.name}`);
          assert.ok(-over < -box.min.y - 0.02, `${what}: a corner hangs ${(-over * 100).toFixed(0)} cm over ${under.name}, and its stones reach ${(-box.min.y * 100).toFixed(0)} cm`);
          assert.match(under.name, onRoad ? /herodian-pave/ : /^ground$/, `${what} stands on ${under.name}`);
          probes++;
        }
        // Its own space up to over the head of one who sits there, and a way for one person round it on the open side.
        const body = new THREE.Box3(new THREE.Vector3(box.min.x, 0.05, box.min.z), new THREE.Vector3(box.max.x, 2.5, box.max.z));
        assert.deepEqual(stand.inside(body, into, at), [], `${what}: something cuts into it`);
        const front = new THREE.Box3(new THREE.Vector3(box.min.x + 0.1, 0.1 + (onRoad ? 0 : 0.25), box.max.z), new THREE.Vector3(box.max.x - 0.1, 1.9, box.max.z + 0.9));
        assert.deepEqual(stand.inside(front, into, at), [], `${what}: nobody can come to it`);
        const booths = stand.inside(new THREE.Box3(new THREE.Vector3(box.min.x - 1, 0.3, box.min.z - (onRoad ? 0 : 1)), new THREE.Vector3(box.max.x + 1, 2.2, box.max.z + 1)), into, at).filter((n) => /mikva|tabernae|podium|measure|shulchan/i.test(n));
        assert.deepEqual(booths, [], `${what}: less than a metre from ${booths}`);
      }
    }
    for (const { name, frame, at, box, onRoad } of spots) {
      for (const site of sites) least.site = Math.min(least.site, Math.hypot(Math.max(0, Math.abs(at.x - site.x) - site.w / 2), Math.max(0, Math.abs(at.z - site.z) - site.d / 2)));
      assert.ok(kedushahZoneAt('bayis_sheni', at.x / meters, at.z / meters, DEFAULT_SHITTAH, 0).level < 3, `${size}: ${name} is on Har HaBayis`);
      if (!onRoad) continue;
      const tread = treads.reduce((best, t) => (Math.hypot(t.mx - at.x, t.mz - at.z) < Math.hypot(best.mx - at.x, best.mz - at.z) ? t : best));
      for (const x of [box.min.x, box.max.x]) for (const z of [box.min.z, box.max.z]) {
        const p = new THREE.Vector3(x, 0, z).applyMatrix4(frame), lane = (p.x - tread.mx) * Math.sin(tread.yaw) + (p.z - tread.mz) * Math.cos(tread.yaw);
        least.lane = Math.min(least.lane, lane);
        assert.ok(lane >= 2.6 && lane < tread.half, `${size}: ${name} is ${lane.toFixed(2)} m from the middle of the road`);
      }
    }
  }
  assert.ok(least.site > 10, `a prop is ${least.site.toFixed(1)} m from a place of the ten decrees`);
  hill.setCoarse(false);
  return `${probes} places probed; ground at most ${(least.gap * 100).toFixed(0)} cm below and ${(least.sunk * 100).toFixed(1)} cm above a base; ${least.lane.toFixed(2)} m from the middle of the road, ${least.person.toFixed(2)} m from the nearest pilgrim, ${least.site.toFixed(0)} m from the ten decrees`;
});

/** The rig of the app with one key held down, and nothing of the camera. `yaw`: 0 looks north, a quarter turn more looks west. */
const [NORTH, WEST, SOUTH, EAST] = [0, 1, 2, 3].map((n) => n * Math.PI / 2);
const filmOf = async (ground, feet, yaw) => Object.assign(Object.create((await load('cinematic/flythrough')).CinematicFlythrough.prototype), {
  ground, feet: [...feet], keys: new Set(['KeyW']), stick: { side: 0, ahead: 0 }, autoWalk: null, perspective: 'first_person', yaw,
  walkSpeed: 0, stridePhase: 0, serial: 0, eyeHeight: 0, position: new THREE.Vector3(), target: new THREE.Vector3(), walkView() {}, place() {},
});

await check('street: a wall never lets a walker through, also where his shoulder is in it: the Soreg, the curtains and every other thin wall of three Houses, for 3 sizes of the amah', async () => {
  const { WalkGround, streetSolids } = await load('cinematic/flythrough');
  const { AMAH_STANDARDS } = await load('data/units');
  const { DEFAULT_SHITTAH } = await load('data/shittahDefaults');
  const DT = 1 / 60;
  let pressed = 0, touching = 0, fakes = 0;
  const kinds = { soreg: 0, curtain: 0 };
  // The Third House has a Soreg in the readings with a Chel, narrow or round Ezras Nashim as well.
  const houses = [['bayis_sheni', {}], ['bayis_sheni_ezra', {}], ['bayis_shlishi', {}], ['bayis_shlishi', { outerCourt: 'soreg_chel' }], ['bayis_shlishi', { outerCourt: 'soreg_chel', ezrasNashim: 'included' }]];
  for (const [era, reading] of houses) for (const [size, { meters }] of Object.entries(AMAH_STANDARDS)) {
    const ground = new WalkGround(), at = [era, ...Object.values(reading), size].join(', ');
    ground.setEra(era); ground.setShittah({ ...DEFAULT_SHITTAH, ...reading }); ground.setAmahStandard(size);
    const pace = ground.walkSpeedAmosPerSec * DT + 1e-6;
    /** One key for some frames. He never goes faster than he walks, and never up or down by more than the rise or the drop of a step. */
    const press = async (from, yaw, frames, what) => {
      const film = await filmOf(ground, from, yaw);
      for (let i = 0; i < frames; i++) {
        const [x, y, z] = film.feet;
        film.walk(DT);
        const far = Math.hypot(film.feet[0] - x, film.feet[2] - z);
        assert.ok(far <= pace && Math.abs(film.feet[1] - y) < 2.1, `${at}: ${what} at ${from.map((v) => v.toFixed(2))} he is put ${far.toFixed(2)} amos away, ${(film.feet[1] - y).toFixed(2)} up`);
      }
      pressed++;
      return film.feet;
    };
    // The place from the review. In Bayis Sheni his shoulder is in the Soreg there. He looks west, and must not come out in the east.
    const west = await press([175.72, 0.05, 16], WEST, 90, 'beside the eastern Soreg');
    assert.ok(west[0] <= 175.72 + 1e-6, `${at}: he looks west and comes out in the east at ${west[0].toFixed(2)}`);

    // Both sides of every thin wall that he can come to, so near that his shoulder is in it. No key takes him to the other side.
    for (const { x, z, base, top } of ground.solids) {
      const [wide, deep] = [x[1] - x[0], z[1] - z[0]], thin = wide < deep ? 0 : 2, thick = Math.min(wide, deep);
      if (thick > 0.9 || Math.max(wide, deep) < 1.5) continue;
      const mid = [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2], high = top(...mid), face = thin ? z : x;
      if (!Number.isFinite(high)) continue;
      const inHouse = mid[0] < -50 && mid[0] > -152 && Math.abs(mid[1]) < 30;
      for (const side of [-1, 1]) {
        const place = [mid[0], mid[1]]; place[thin / 2] = side < 0 ? face[0] - 0.2 : face[1] + 0.2;
        const feet = ground.floor(place[0], place[1], Math.max(base, -4) + 0.3);
        if (high < feet + 1 || base > feet + 1 || !ground.blocked(place[0], place[1], feet)) continue;
        touching++;
        if (inHouse && thick < 0.35) kinds.curtain++; else if (Math.abs(high - feet - 10 / 6) < 0.2 && Math.abs(mid[0]) + Math.abs(mid[1]) > 90) kinds.soreg++;
        for (const yaw of [NORTH, WEST, SOUTH, EAST]) {
          const to = await press([place[0], feet, place[1]], yaw, 3, 'beside a thin wall');
          assert.ok((to[thin] - mid[thin / 2]) * side > 0, `${at}: through the wall at ${mid.map((v) => v.toFixed(1))}, from ${place.map((v) => v.toFixed(2))} to ${to.map((v) => v.toFixed(2))}`);
        }
      }
    }

    // A prop that we make up, close to the Soreg: the shortest way out of it would lead through the fence. He takes another side. Where
    // walls close all four sides he stays where he is, and in another House the prop is not there at all.
    if (era === 'bayis_shlishi' && !reading.outerCourt) continue;
    let fence = null;
    for (let x = 20; x < 215 && !fence; x += 0.01) {
      const level = ground.floor(x, 16, 0.6), shut = (u) => ground.blocked(u, 16, level) && !ground.blocked(u, 16, level + 1.7);
      if (!shut(x)) continue;
      let end = x; while (shut(end)) end += 0.01;
      if (end - x > 0.7 && end - x < 1.6) fence = [x, end]; else x = end;
    }
    assert.ok(fence, `${at}: no Soreg on the east side`);
    const inner = [fence[0] - 0.05, 0.05, 16]; inner[1] = ground.floor(inner[0], 16, 0.05);
    const box = (middle, long, deep) => {
      const toProp = new THREE.Matrix4().makeTranslation(ground.worldX(middle), 0, 16 * meters).invert(), q = new THREE.Vector3();
      return (x, z, feet, girth) => { q.set(x, 0, z).applyMatrix4(toProp); return Math.max(Math.abs(q.x) - long, Math.abs(q.z) - deep) < girth ? { toProp, long, deep } : null; };
    };
    const made = box(fence[0] - 0.4, 0.4, 0.9);
    streetSolids.add(made);
    try {
      assert.equal(ground.blocked(inner[0], 16, inner[1]), era === 'bayis_sheni', `${at}: a prop of Bayis Sheni`);
      if (era === 'bayis_sheni') {
        const film = await filmOf(ground, inner, EAST); film.walk(DT);
        assert.ok(film.feet[0] < fence[0] && !ground.blocked(film.feet[0], film.feet[2], film.feet[1]), `${at}: out of the prop through the Soreg, to ${film.feet.map((v) => v.toFixed(2))}`);
        assert.ok(Math.hypot(film.feet[0] - inner[0], film.feet[2] - 16) > 0.5, `${at}: he is still in the prop`);
        // A prop as long as the court is wide: no side is open, or it is too far down.
        streetSolids.delete(made);
        const shut = () => ({ toProp: new THREE.Matrix4().makeTranslation(ground.worldX(fence[1] + 0.1), 0, 16 * meters).invert(), long: 60, deep: 90 });
        streetSolids.add(shut);
        const caught = await filmOf(ground, [fence[0] - 0.05, inner[1], 16], EAST);
        caught.walk(DT);
        streetSolids.delete(shut);
        assert.deepEqual(caught.feet, [fence[0] - 0.05, inner[1], 16], `${at}: no side is open, and he is moved`);
        fakes++;
      } else await press(inner, EAST, 60, 'beside the Soreg').then((to) => assert.ok(to[0] < fence[0] + 0.02, `${at}: through the Soreg`));
    } finally { streetSolids.delete(made); }
  }
  assert.ok(kinds.soreg > 30 && kinds.curtain > 9 && touching > 300 && fakes === 3, `too few walls: ${JSON.stringify(kinds)}, ${touching}, ${fakes}`);
  return `${touching} places with the shoulder in a wall (${kinds.soreg} at the Soreg, ${kinds.curtain} at curtains), ${pressed} walks, none through and no jump`;
});

await check('street: a prop that comes where a man stands puts him beside it, on the paving that is drawn, and never into the kerb or down from the road', async () => {
  const { city, eras, library, spotsAt } = await townOf();
  const { WalkGround } = await load('cinematic/flythrough');
  const { AMAH_STANDARDS } = await load('data/units');
  const people = city.group.getObjectByName('jerusalem-pilgrims'), hills = hill.group.getObjectByName('ground'), ground = new WalkGround();
  ground.setEra('bayis_sheni');
  const quality = async (q, count) => { library.setQuality(q); city.update(0); await until(() => propsIn(city.group).length === count); };
  const GIRTH = 0.38 * 0.48;
  const { pilgrimageFloor } = await load('engine/steppedRoad');
  let meters, places = 0, ways = 0, farthest = 0, most = 0, off = 0;
  const amos = (p) => [ground.amosX(p.x), p.y / meters, p.z / meters], world = ([x, y, z]) => new THREE.Vector3(ground.worldX(x), y * meters, z * meters);
  const drawnBy = new Map();
  /** What is drawn round a row, without the props and the people. The road does not change with the amah or the grid. */
  const drawnAt = ({ at, onRoad }, key) => {
    const id = onRoad ? `road ${Math.round(at.z / 20)}` : key;
    if (!drawnBy.has(id)) drawnBy.set(id, new Drawn([city.group, eras.group, hills], new THREE.Box3().setFromCenterAndSize(at, new THREE.Vector3(16, 20, 16)), { cell: 0.5, keep: (m) => !/^aliyah-laregel/.test(m.name) && !PROPS.includes(m.name) }));
    return drawnBy.get(id);
  };
  /**
   * From `from`, one frame with a key: he is out of every prop, and stands on what is drawn there. Before the step of that frame, which
   * may take his shoulder to the kerb as anywhere on the road, nothing that is drawn round his feet is higher or lower than a step.
   */
  const freed = async (from, yaw, spot, drawn, what) => {
    assert.ok(ground.blocked(...[from[0], from[2], from[1]]), `${what}: the prop does not stop him`);
    assert.ok(ground.holds(from), `${what}: a change of something else would send him away`);
    const film = await filmOf(ground, from, yaw), start = world(from), aside = world(ground.besideStreetSolid(from) ?? assert.fail(`${what}: there is no way out`));
    film.walk(1 / 60);
    const now = world(film.feet), far = Math.hypot(now.x - start.x, now.z - start.z);
    assert.ok(!ground.blocked(film.feet[0], film.feet[2], film.feet[1]), `${what}: he is still in it`);
    assert.ok(far < 1.3 && Math.abs(now.y - start.y) <= 0.7 * meters, `${what}: he is put ${far.toFixed(2)} m away and ${(now.y - start.y).toFixed(2)} m up`);
    assert.ok(Math.hypot(now.x - aside.x, now.z - aside.z) <= ground.walkSpeedAmosPerSec * meters / 60 + 1e-6, `${what}: after the recovery he jumps`);
    for (let i = -1; i < 12; i++) {
      const a = i / 12 * 2 * Math.PI, r = i < 0 ? 0 : GIRTH - 0.005, on = i < 0 ? now : aside, under = drawn.top(on.x + r * Math.cos(a), on.z + r * Math.sin(a)), over = under.y - on.y;
      if (i < 0) off = Math.max(off, Math.abs(over));
      assert.match(under.name, spot.onRoad ? /herodian-pave/ : /^ground$/, `${what}: he stands on ${under.name}`);
      assert.ok(Math.abs(over) < (i < 0 ? 0.08 : 0.7 * meters), `${what}: ${i < 0 ? 'under him' : 'beside his feet'} ${under.name} is ${(over * 100).toFixed(0)} cm higher`);
    }
    farthest = Math.max(farthest, far); most = Math.max(most, Math.abs(now.y - start.y)); places++;
    return film;
  };
  try {
    for (const [size, standard] of Object.entries(AMAH_STANDARDS)) {
      meters = standard.meters; ground.setAmahStandard(size);
      // The place from the review: he stands on the road at Low, the quality goes up to High, and the bench is where he is.
      await quality('low', 0);
      const here = amos(new THREE.Vector3(-120.1001, -82.3501, 640.4614));
      const before = await filmOf(ground, here, WEST); before.walk(1 / 60);
      assert.ok(!ground.blocked(here[0], here[2], here[1]) && before.feet[0] < here[0] && Math.abs(before.feet[1] - here[1]) * meters < 0.02, `${size}: at Low he cannot walk there`);
      await quality('high', 18);
      const spots = spotsAt(size, meters), nearest = spots.reduce((a, b) => (a.at.distanceTo(world(here)) < b.at.distanceTo(world(here)) ? a : b));
      const film = await freed(here, WEST, nearest, drawnAt(nearest), `${size}: at the bench`);
      assert.ok(Math.abs(film.feet[1] - here[1]) * meters < 0.02, `${size}: he goes down by ${((here[1] - film.feet[1]) * meters).toFixed(2)} m`);
      for (let i = 0; i < 60; i++) film.walk(1 / 60);
      const later = world(film.feet), under = drawnAt(nearest).top(later.x, later.z);
      assert.ok(later.x < -121 && /herodian-pave/.test(under.name) && Math.abs(under.y - later.y) < 0.08, `${size}: a second later he is at ${later.toArray().map((v) => v.toFixed(2))} on ${under.name}`);
      // On his way by himself, he goes out of it as well.
      const alone = await filmOf(ground, here, WEST); alone.keys.clear();
      alone.autoWalk = { waypoints: [[here[0] - 8, here[2]]], index: 0, stopRadius: 1, stuckTimer: 0, lastX: here[0], lastZ: here[2] };
      alone.walk(1 / 60);
      assert.ok(!ground.blocked(alone.feet[0], alone.feet[2], alone.feet[1]) && Math.abs(alone.feet[1] - here[1]) * meters < 0.02, `${size}: on his way by himself he stays in the bench`);

      // By himself straight through each row on the road, from end to end and back. He comes there, and is on the paving all the way.
      for (const row of [0, 1, 2].map((n) => spots.filter((s) => s.onRoad).slice(n * 3, n * 3 + 3))) for (const [a, b] of [[row[0], row[2]], [row[2], row[0]]]) {
        const along = b.at.clone().sub(a.at).normalize(), [from, to] = [amos(a.at.clone().addScaledVector(along, -2.1)), amos(b.at.clone().addScaledVector(along, 2.1))];
        from[1] = ground.floor(from[0], from[2], from[1] + 1);
        const man = await filmOf(ground, from, NORTH); man.keys.clear();
        let there = false;
        man.autoWalk = { waypoints: [[to[0], to[2]]], index: 0, stopRadius: 1.8, stuckTimer: 0, lastX: from[0], lastZ: from[2], onArrive() { there = true; } };
        for (let i = 0; i < 1200 && !there; i++) {
          man.walk(1 / 60);
          const now = world(man.feet), tread = pilgrimageFloor(now.x, now.z);
          assert.ok(tread !== null && Math.abs(tread - now.y) < 0.02 && !ground.blocked(man.feet[0], man.feet[2], man.feet[1]), `${size}: on his way past ${a.name} he is at ${now.toArray().map((v) => v.toFixed(2))}, and the paving at ${tread}`);
        }
        assert.ok(there, `${size}: he does not come past ${a.name} at ${a.at.z.toFixed(0)}`);
        ways++;
      }

      // All over each prop, and with only a shoulder in it.
      for (const coarse of [false, true]) {
        hill.setCoarse(coarse); hill.group.updateMatrixWorld(true);
        for (const [n, spot] of spots.entries()) {
          const { frame, box, at, name, onRoad } = spot, drawn = drawnAt(spot, `${size} ${coarse}`), edge = GIRTH - 0.02;
          for (let i = 0; i <= 8; i++) for (let j = 0; j <= 4; j++) {
            const p = new THREE.Vector3(THREE.MathUtils.lerp(box.min.x - edge, box.max.x + edge, i / 8), 0, THREE.MathUtils.lerp(box.min.z - (onRoad ? 0 : edge), box.max.z + edge, j / 4)).applyMatrix4(frame);
            p.y = at.y + 0.1;
            const from = amos(p), what = `${size}, ${coarse ? 'coarse' : 'fine'} grid, ${name} at ${at.x.toFixed(0)}, ${at.z.toFixed(0)}, place ${i} ${j}`;
            from[1] = ground.floor(from[0], from[2], from[1]);
            // The corners of the ring are free: there his shoulder is beside the prop.
            if (i % 8 === 0 && j % 4 === 0 && !ground.blocked(from[0], from[2], from[1])) continue;
            await freed(from, [NORTH, WEST, SOUTH, EAST][(n + i + j) % 4], spot, drawn, what);
          }
          // To be set down on a prop, from the map or from the air, is to stand beside it.
          const set = world(ground.stand(...[ground.amosX(at.x), at.z / meters, at.y / meters + 3.4]));
          assert.ok(Math.hypot(set.x - at.x, set.z - at.z) < 1.3 && Math.abs(set.y - at.y) < 0.5, `${size}: set down on ${name} he is at ${set.toArray().map((v) => v.toFixed(2))}, and the prop at ${at.toArray().map((v) => v.toFixed(2))}`);
        }
      }
      hill.setCoarse(false);
    }
    // A hidden prop moves nobody.
    const still = amos(new THREE.Vector3(-120.1001, -82.3501, 640.4614));
    people.visible = false;
    assert.equal(ground.besideStreetSolid(still), still);
    people.visible = true;
  } finally {
    people.visible = true; hill.setCoarse(false);
    await quality('ultra', 18);
  }
  return `${places} places in 12 props; he goes at most ${farthest.toFixed(2)} m, ${(most * 100).toFixed(0)} cm up or down, and stands within ${(off * 100).toFixed(1)} cm of what is drawn; ${ways} ways by himself through a row, all on the paving`;
});

await check('street: a walker is stopped by every prop in view, from every side, and by none that is hidden, for 3 sizes of the amah and 2 grids of the ground', async () => {
  const { city, spotsAt } = await townOf();
  const { WalkGround, streetSolids } = await load('cinematic/flythrough');
  const { AMAH_STANDARDS } = await load('data/units');
  const { pilgrimageTreads } = await load('engine/steppedRoad');
  const people = city.group.getObjectByName('jerusalem-pilgrims'), ground = new WalkGround(), treads = pilgrimageTreads();
  ground.setEra('bayis_sheni');
  const GIRTH = 0.38 * 0.48; // half a walker, in metres: he keeps his own size when the amah grows
  let meters, tried = 0, crossed = 0, middle = 0, nearest = Infinity;
  const feetOf = ([x, y, z]) => new THREE.Vector3(ground.worldX(x), y * meters, z * meters);
  const standAt = (p) => ground.stand(ground.amosX(p.x), p.z / meters, p.y / meters + 1.5);
  /** He goes straight for a place in steps of 10 cm, until he is there or can go no farther. */
  const walk = (from, to, spots) => {
    let at = standAt(from), least = Infinity, side = 0;
    assert.ok(at && Math.hypot(feetOf(at).x - from.x, feetOf(at).z - from.z) < 0.02, `nobody can stand at the start, ${from.x.toFixed(1)}, ${from.z.toFixed(1)}`);
    const line = to.clone().sub(from).setY(0).normalize(), count = Math.ceil(from.distanceTo(to) / 0.1) * 2;
    for (let i = 0; i < count; i++) {
      const here = feetOf(at), way = to.clone().sub(here).setY(0), left = way.length();
      for (const { into, box, at: { y } } of spots) {
        const q = here.clone().applyMatrix4(into);
        // Only where his body and the prop are at one height. The props reach into the ground, and he is 1.8 m tall.
        if (here.y > y + 0.4 || here.y < y - 1) continue;
        least = Math.min(least, Math.hypot(Math.max(0, box.min.x - q.x, q.x - box.max.x), Math.max(0, box.min.z - q.z, q.z - box.max.z)));
      }
      side = Math.max(side, Math.abs((here.x - from.x) * line.z - (here.z - from.z) * line.x));
      if (left < 0.05) break;
      way.multiplyScalar(Math.min(0.1, left) / left);
      const next = ground.step(at, way.x / meters, way.z / meters);
      if (next === at) break;
      at = [...next];
    }
    return { least, side, left: Math.hypot(feetOf(at).x - to.x, feetOf(at).z - to.z) };
  };
  const centre = (spot) => [ground.amosX(spot.at.x), spot.at.z / meters, (spot.at.y + 0.01) / meters];
  const stops = (spot) => ground.blocked(...centre(spot));

  for (const [size, standard] of Object.entries(AMAH_STANDARDS)) {
    meters = standard.meters;
    ground.setAmahStandard(size);
    const spots = spotsAt(size, meters);
    // The places to walk between, from what is drawn: into each prop from the open side, straight and at a slant, and along each row.
    const paths = [];
    for (const { name, frame, box, at, onRoad } of spots) {
      const local = (x, z) => new THREE.Vector3(x, 0, z).applyMatrix4(frame), mid = (box.min.z + box.max.z) / 2, out = box.max.z + 1.1;
      const what = `${name} at ${at.x.toFixed(0)}, ${at.z.toFixed(0)}`;
      for (const [from, to] of [[0, 0], [-1.2, 0.3], [1.2, -0.3]]) paths.push({ what: `${what}, from the front`, from: local(from, out), to: local(to, mid) });
      if (!onRoad) paths.push({ what: `${what}, from behind`, from: local(0, box.min.z - 1.1), to: local(0, mid) }, { what: `${what}, through it`, from: local(0.2, out), to: local(0.2, box.min.z - 1.1) }, { what: `${what}, through it and back`, from: local(-0.2, box.min.z - 1.1), to: local(-0.2, out) });
    }
    for (let i = 0; i < spots.length; i += 3) {
      const [a, , c] = spots.slice(i, i + 3), along = c.at.clone().sub(a.at).normalize(), ends = [a.at.clone().addScaledVector(along, -2.1), c.at.clone().addScaledVector(along, 2.1)];
      const what = `the row at ${a.at.x.toFixed(0)}, ${a.at.z.toFixed(0)}`;
      paths.push({ what: `${what}, down`, from: ends[0], to: ends[1] }, { what: `${what}, up`, from: ends[1], to: ends[0] });
    }
    for (const coarse of [false, true]) {
      hill.setCoarse(coarse);
      for (const { what, from, to } of paths) {
        const which = `${size}, ${coarse ? 'coarse' : 'fine'} grid, ${what}`;
        // Without the props he gets there, so nothing else stands in his way.
        people.visible = false;
        const free = walk(from, to, spots);
        assert.ok(free.left < 0.06 && free.least === 0, `${which}: with the street hidden he is stopped ${free.left.toFixed(2)} m before the end`);
        crossed++;
        people.visible = true;
        const held = walk(from, to, spots);
        assert.ok(held.least > GIRTH - 0.03, `${which}: he comes within ${(held.least * 100).toFixed(1)} cm of what is drawn`);
        assert.ok(held.left > 0.3 || /through|row/.test(what), `${which}: he stands in it`);
        nearest = Math.min(nearest, held.least);
        tried++;
      }
      // The middle of the road stays free past each row, both ways.
      for (let i = 0; i < spots.length; i += 3) {
        if (!spots[i].onRoad) continue;
        const near = treads.reduce((best, t, k) => (Math.abs(t.mz - spots[i + 1].at.z) < Math.abs(treads[best].mz - spots[i + 1].at.z) ? k : best), 0);
        const line = treads.slice(near - 4, near + 5).map((t) => new THREE.Vector3(t.mx, t.y, t.mz));
        for (const way of [line, line.slice().reverse()]) for (let k = 0; k + 1 < way.length; k++) {
          const { left, side } = walk(way[k], way[k + 1], spots);
          assert.ok(left < 0.06 && side < 0.03, `${size}: the middle of the road is not free at z = ${way[k].z.toFixed(0)} (${left.toFixed(2)} m short, ${side.toFixed(2)} m aside)`);
          middle++;
        }
      }
    }
    hill.setCoarse(false);
    assert.ok(spots.every(stops), `${size}: a prop in view stops nobody`);
    // One row by itself, then all.
    spots[0].lod.visible = false;
    assert.deepEqual(spots.map(stops), spots.map(({ lod }) => lod !== spots[0].lod), `${size}: one row is hidden`);
    spots[0].lod.visible = true;
    // Another House, or today's Mount by itself. What else stands there stays, so compare with the street hidden.
    const inWay = (shown) => { people.visible = shown; const found = spots.map(stops); people.visible = true; return found; };
    for (const era of ['bayis_shlishi', 'bayis_sheni_ezra', 'bayis_rishon', 'shiloh', 'mishkan']) {
      ground.setEra(era);
      assert.deepEqual(inWay(true), inWay(false), `${size}: the props stand in the way in ${era}`);
    }
    ground.setEra('bayis_sheni');
    ground.setPresentDayOnly(true);
    assert.deepEqual(inWay(true), inWay(false), `${size}: the props stand in the way on today's Mount`);
    ground.setPresentDayOnly(false);

    if (size !== 'chazon_ish') continue;
    // At 57.6 cm the ring road of today takes the place on the plaza. Its three props are gone then, for the eye and for the feet.
    hill.setModernAerial(null, null, true);
    assert.deepEqual(spots.map(stops), spots.map((s) => s.onRoad), 'with the ring road of today');
    hill.setModernAerial(null, null, false);
    assert.ok(spots.every(stops), 'after the ring road');
    // The city goes on to the time of Ezra while the walker still has the old ground.
    city.setEra('bayis_sheni_ezra'); city.update(1);
    assert.ok(!spots.some(stops), 'the props of the old street still stop him');
    city.setEra('bayis_sheni'); city.update(2);
    await until(() => propsIn(city.group).length > 0);
    assert.ok(spots.every(stops), 'the street has come back');
  }
  const held = streetSolids.size;
  city.dispose();
  assert.equal(streetSolids.size, held - 1, 'the city is gone, and its props still stop people');
  return `${tried} ways, all stopped (${crossed} of ${crossed} lead through when the street is hidden); at least ${(nearest * 100).toFixed(1)} cm from what is drawn; ${middle} stretches along the middle of the road are free`;
});
if (town) {
  const { eras, library } = await town;
  library.setQuality('low');
  eras.dispose();
}

await check('street: Bava Kamma 82b: no tree of ours is placed by the city, and date palms stay strictly outside ancient Jerusalem walls', () => {
  for (const file of fs.readdirSync('src', { recursive: true }).filter((f) => f.endsWith('.ts'))) {
    const norm = file.replaceAll('\\', '/');
    const text = fs.readFileSync(path.join('src', file), 'utf8');
    if (text.includes(PALM)) assert.match(norm, /(?:sculptedOrnamentLoader|shaders|scene)\.ts$/, `${file} plants a palm outside allowed outside-wall hillside modules`);
    if (/builders\/(?:jerusalem|city|tenGezeiros)/.test(norm)) for (const tree of TREES) assert.ok(!text.includes(tree), `${file} plants ${tree}`);
  }
  for (const tier of TIERS) for (const { name } of meshesOf(models[`${tier}/${STREET}`])) assert.ok(PROPS.includes(name), `the street model holds ${name}`);
});

// ---------------------------------------------------------------------------
console.log('5. Engine');
// ---------------------------------------------------------------------------

await check('engine: WebGPU takes the leaf cards and the props without a fallback, cuts the leaves out, and stays within its limits for vertex data with TRAA', async () => {
  const T = await import('three/webgpu');
  const { mrt, output, velocity, normalView, metalness, roughness, vec4 } = await import('three/tsl');
  const { createTslSceneBridge } = await load('materials/tslShaders');
  const v3 = () => ({ value: new THREE.Vector3() }), color = () => ({ value: new THREE.Color() });
  const bridge = createTslSceneBridge({ skyUniforms: {
    uTime: { value: 0 }, uSunDirection: v3(), uGlowDirection: v3(), uSunRadiance: color(), uZenith: color(), uMiddle: color(), uHorizonSun: color(), uHorizonAnti: color(),
    uGlow: color(), uCloudLit: color(), uCloudShade: color(), uDisc: v3(), uClouds: { value: 0 }, uStars: { value: 0 }, uMist: { value: new THREE.Vector4() },
  } });
  // The code that the renderer would hand to the graphics card, made without one, with the targets of the Ultra pipeline.
  const renderer = new T.WebGPURenderer({ canvas: { width: 32, height: 16 } });
  renderer._bindings = { getSharedBindGroup: (group) => group };
  renderer.hasFeature = () => true;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(), sun = new T.DirectionalLight();
  const surface = { normal: vec4(normalView, 1), metalRough: vec4(metalness, roughness, 0, 1) };
  const emit = (mesh) => {
    renderer.setMRT(mrt({ output, velocity, ...surface }));
    const builder = renderer.backend.createNodeBuilder(mesh, renderer);
    Object.assign(builder, { scene, camera, getUniformBufferLimit: () => 65536, lightsNode: new T.LightsNode().setLights([sun]) });
    builder.build();
    renderer.setMRT(null);
    const list = builder.getAttributesArray();
    const buffers = new Set(list.map(({ name, node }) => { const a = node?.attribute ?? mesh.geometry.getAttribute(name); return a?.isInterleavedBufferAttribute ? a.data : a ?? name; })).size;
    return { attributes: list.reduce((sum, a) => sum + (a.type === 'mat4' ? 4 : 1), 0), buffers, code: builder.fragmentShader };
  };
  const most = { attributes: 0, buffers: 0 };
  const passes = (mesh, what) => {
    // A standard material without GLSL of its own needs no port: the renderer reads it as it is.
    assert.ok((mesh.material.isNodeMaterial || mesh.material.onBeforeCompile === THREE.Material.prototype.onBeforeCompile) && !mesh.material.userData?.tslFallback, `${what} falls back`);
    const { attributes, buffers, code } = emit(mesh);
    assert.ok(attributes <= 16, `${what} reads ${attributes} vertex attributes of 16`);
    assert.ok(buffers <= 8, `${what} reads ${buffers} vertex buffers of 8`);
    most.attributes = Math.max(most.attributes, attributes); most.buffers = Math.max(most.buffers, buffers);
    return code;
  };

  // The engine hands the hills to the bridge at its start, and the trees come later. When the quality goes up twice, both ways occur.
  const groves = grovesOf(), first = groves.map(({ geometry, material }) => ({ geometry, material })), covers = [];
  bridge.upgradeObject(hill.group);
  const owned = bridge.upgradedCount, ports = watchFreed();
  ports.watch(groves.map((g) => g.material));
  for (const order of ['ports first', 'trees first']) {
    if (order === 'trees first') for (const [i, grove] of groves.entries()) Object.assign(grove, first[i]);
    const swapper = createSculptedAssetSwapper(hill.group);
    for (const quality of ['high', 'ultra', 'high']) {
      await swapper.setQuality(quality);
      if (order === 'trees first') {
        // WebGL reads the GLSL. Both ways must find the same leaves, close up and far away.
        if (covers.length < groves.length * 2) for (const grove of groves) {
          const { userData: { sculptAsset }, material: [, leaves] } = grove, source = first[groves.indexOf(grove)].material, tier = quality === 'high' ? 'lite' : 'hd';
          const compiled = (material) => { const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; material.onBeforeCompile(shader, {}); return shader.fragmentShader.replace(/^[ \t]*#include +<([\w./]+)>/gm, (_, chunk) => (chunk === 'clipping_planes_fragment' ? '' : THREE.ShaderChunk[chunk])); };
          const glsl = leaves.isNodeMaterial ? covers.find((c) => c.grove === grove)?.glsl ?? glslAlpha(compiled(leaves)) : glslAlpha(compiled(leaves));
          covers.push({ what: `${tier} ${grove.name}`, sculptAsset, tier, glsl, plain: glslAlpha(compiled(source)), grove });
        }
        bridge.upgradeObject(hill.group);
      }
      assert.ok(bridge.upgradedCount >= owned, `${order}, ${quality}: the bridge holds ${bridge.upgradedCount} materials, and held ${owned} before`);
      for (const grove of groves) {
        const what = `${order}, ${quality} ${grove.name}`, [wood, leaves] = grove.material;
        assert.ok(grove.material.length === 2 && wood.side === THREE.FrontSide && wood.alphaTest === 0 && !wood.alphaMap && leaves.side === THREE.DoubleSide && leaves.alphaTest > 0.3, `${what}: wood and leaves are not kept apart`);
        const [solid, code] = grove.material.map((material) => passes(Object.assign(Object.create(grove), { material }), what));
        // When the trees come first, the port still asks where the leaves are. The wood has a mark of 0 there, and 0.5 is needed for a hole.
        if (order === 'ports first') assert.doesNotMatch(solid, /discard/, `${what}: holes in the wood`);
        else assert.match(solid.slice(0, solid.indexOf('discard')), /if \( \( ! \( \( nodeVarying\d+ <= 0\.5 \) \|\| [^\n]*\) \) \{\s*$/, `${what}: holes in the wood`);
        assert.match(code, /discard/, `${what}: the leaves are not cut out`);
        for (const text of [solid, code]) assert.ok((text.match(/texture_2d<f32>/g) ?? []).length >= 3 - Number(text === solid), `${what}: a picture is missing`);
        const pair = covers.find((c) => c.grove === grove && c.tier === (quality === 'ultra' ? 'hd' : 'lite'));
        if (pair) pair.wgsl ??= wgslAlpha(code);
      }
    }
    swapper.dispose();
    assert.equal(bridge.upgradedCount, owned, `${order}: the bridge held ${owned} materials before the trees came, and ${bridge.upgradedCount} after they went`);
  }
  assert.ok([...ports.count.values()].every((n) => n === 0), `the ports of the hillside were freed ${[...ports.count.values()]} times while the hillside was there`);
  for (const [i, grove] of groves.entries()) Object.assign(grove, first[i]);
  assert.equal(covers.length, groves.length * 2);
  const share = (v) => `${(v * 100).toFixed(1)} %`, said = [];
  let old = 0;
  for (const { what, sculptAsset, tier, glsl, wgsl, plain } of covers) for (const size of [1, 4]) {
    const [gl, gpu, before] = await Promise.all([glsl, wgsl, plain].map((alpha) => coverage(sculptAsset, tier, alpha, size)));
    assert.ok(Math.abs(gl - gpu) < 1e-3, `${what}, ${size} x ${size} texels: WebGL shows ${share(gl)} leaf, and WebGPU ${share(gpu)}`);
    assert.ok(gl > 0.2 && gl < 0.95, `${what}: ${share(gl)} leaf`);
    old = Math.max(old, Math.abs(before - gpu));
    if (size === 4) said.push(`${what} ${share(gl)} = ${share(gpu)}`);
  }
  // The measure must see the fault that it is there for: the plain shader multiplies two pictures.
  assert.ok(old > 0.03, `the plain shader of WebGL differs by only ${share(old)}, so this test sees nothing`);

  const { buildJerusalemPilgrims } = await load('builders/jerusalemPilgrims');
  const { createMaterialLibrary } = await load('materials/textures');
  const { pilgrimageTreads } = await load('engine/steppedRoad');
  const library = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'ultra');
  library.setQuality('ultra');
  const street = buildJerusalemPilgrims(plainMaterials(), sceneModule.terrainHeightAt, { ezra: pilgrimageTreads().slice(), herodian: pilgrimageTreads().slice(), spur: [], markets: [] });
  street.setEra('bayis_sheni');
  street.update(0);
  await until(() => propsIn(street.group).length > 0);
  for (const mesh of propsIn(street.group).slice(0, 3)) {
    bridge.upgradeObject(mesh);
    assert.equal(mesh.material.side, THREE.FrontSide);
    passes(mesh, mesh.name);
  }
  street.dispose(); bridge.dispose(); library.setQuality('low');
  return `0 fallbacks; at most ${most.attributes} of 16 attributes in ${most.buffers} of 8 buffers; leaf at 4 x 4 texels, WebGL = WebGPU: ${said.join(', ')} (without the fix up to ${share(old)} apart)`;
});

const SOURCES = ['src/cinematic/flythrough.ts', 'src/builders/jerusalemPilgrims.ts', 'src/builders/sculptedOrnamentLoader.ts', 'src/builders/sculptedLeafCards.ts', ...NAMES.flatMap((n) => TIERS.map((t) => `public/models/${t}/${n}.glb`))];
const pageIsOld = () => !fs.existsSync('dist/index.html') || fs.statSync('dist/index.html').mtimeMs < Math.max(...SOURCES.map((f) => fs.statSync(f).mtimeMs));
const OLD_PAGE = skipped('the built page is missing or older than the sources; run `npm run build` first, and then this suite');
const NO_PAGE = skipped('--no-browser');
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'];
const browse = async (size, fn) => {
  const { withServer } = await import('./render-stills.mjs');
  return withServer(async ({ chromium, url }) => {
    const browser = await chromium.launch({ headless: true, args: GL });
    try {
      const page = await browser.newPage(size), errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const result = await fn(page, url);
      assert.deepEqual(errors, []);
      return result;
    } finally { await browser.close(); }
  });
};

await check('engine: the built page starts without an error, and on low it asks for none of the new models', async () => {
  // Only a browser shows it when two files of the start wait for each other.
  if (NO_BROWSER) return NO_PAGE;
  if (pageIsOld()) return OLD_PAGE;
  const asked = [];
  await browse({ viewport: { width: 480, height: 270 } }, async (page, url) => {
    page.on('request', (r) => asked.push(r.url()));
    await page.goto(`${url}?quality=low&deterministic=1&era=bayis_sheni`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__), null, { timeout: 60_000 });
    await page.evaluate(() => window.__TEMPLE_APP__.ready);
  });
  assert.deepEqual(asked.filter((u) => NAMES.some((n) => u.includes(n)) || /sculptedLeafCards/.test(u)), []);
});

await check('engine: no byte more at the start than the limit, and the new parts come later', () => {
  if (pageIsOld()) return OLD_PAGE;
  const html = fs.readFileSync('dist/index.html', 'utf8');
  const scripts = [...new Set([...html.matchAll(/(?:src|href)="\/?([^"]+\.js)"/g)].map((m) => m[1]))];
  assert.ok(scripts.length > 3, 'the scripts of the start were not found');
  let bytes = 0;
  for (const f of scripts) {
    const text = fs.readFileSync(`dist/${f}`);
    bytes += zlib.gzipSync(text, { level: 9 }).length;
    for (const word of ['leaf-cards', 'street-props', 'street_trough']) assert.ok(!text.includes(word), `${f} brings ${word} to the start`);
  }
  const later = fs.readdirSync('dist/assets').filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(`dist/assets/${f}`, 'utf8'));
  for (const word of ['leaf-cards', 'street-props', 'street_trough']) assert.ok(later.some((text) => text.includes(word)), `no file of the built page holds ${word}`);
  assert.ok(bytes <= START_LIMIT, `${bytes} bytes at the start, over ${START_LIMIT}`);
  return `${bytes} bytes of ${START_LIMIT} in ${scripts.length} scripts`;
});

// ---------------------------------------------------------------------------
console.log('6. Pictures');
// ---------------------------------------------------------------------------

const STUDIO = `<!doctype html><style>body{margin:0}canvas{display:block}</style><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
window.show = async ({ items, eye, target, fov, sky, floor, env = 0.55, sun = 3.2, from, span }) => {
  // No multisampling: at the edge of a card it reads the picture outside the card and draws thin lines. Twice the pixels smooth the edges.
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(2); renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  document.body.replaceChildren(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(sky);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = env;
  const light = new THREE.DirectionalLight(0xfff0d8, sun);
  light.position.set(...target).add(new THREE.Vector3(...from)); light.target.position.set(...target);
  light.castShadow = true; light.shadow.mapSize.set(4096, 4096); light.shadow.bias = -0.0006; light.shadow.normalBias = 0.01;
  Object.assign(light.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.1, far: 80 });
  scene.add(light, light.target);
  if (floor) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: floor, roughness: 1 }));
    plane.receiveShadow = true; scene.add(plane);
  }
  let tris = 0;
  for (const { file, at, turn = 0, size = 1 } of items) {
    const { scene: model } = await loader.loadAsync('/' + file);
    model.position.set(...at); model.rotation.y = turn; model.scale.setScalar(size);
    model.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; tris += o.geometry.index.count / 3; for (const t of [o.material.map, o.material.normalMap]) if (t) t.anisotropy = 8; });
    scene.add(model);
  }
  const camera = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, 0.01, 400);
  camera.position.set(...eye); camera.lookAt(...target);
  renderer.render(scene, camera);
  return tris;
};
</script>`;
const hd = (name) => `public/models/hd/${name}.glb`;
const VIEWS = {
  '01-judean-trees-lineup': { sky: '#a9c3dd', floor: '#b7a27c', fov: 30, eye: [0, 2.4, 27.5], target: [0, 4.9, 0], span: 16, from: [9, 12, 10], env: 0.4, sun: 4, items: [
    { file: hd(OLIVE), at: [-9.4, 0, 0] }, { file: hd(GNARLED), at: [-3.4, 0, 0.6], turn: 0.5 }, { file: hd(CYPRESS), at: [2.3, 0, 0] }, { file: hd(PALM), at: [8.4, 0, 0] }] },
  // The Arba Minim as the one who holds them sees them: the Hadassim on the right, the Aravos on the left.
  '02-sacred-ornaments-arba-minim': { sky: '#2e2a26', fov: 26, eye: [0.2, 0.2, 9.6], target: [0.2, 0.05, 0], span: 5, from: [3, 5, 7], env: 0.8, sun: 3.4, items: [
    { file: hd(RELIEF), at: [-2.55, -1.95, 0], size: 0.395 }, { file: hd(VINE), at: [0.35, 0.95, 0], size: 1.45 }, { file: hd(MINIM), at: [2.75, -1.95, 0], size: 4.5 }] },
  '03-street-props-kit': { detail: 0.008, sky: '#b9cbdc', floor: '#cbbb9c', fov: 27, eye: [0.9, 2.6, 6.6], target: [0.05, 0.3, 0], span: 5, from: [4, 6, 5], items: [{ file: hd(STREET), at: [0, 0, 0] }] },
};
const TYPES = { '.js': 'text/javascript', '.glb': 'model/gltf-binary' };
/** Saves a picture, and wants detail in it: places where a pixel is clearly unlike the one beside it. A bare sky and a bare floor have none. */
const save = async (png, name, least) => {
  fs.mkdirSync(VISUAL, { recursive: true });
  fs.writeFileSync(path.join(VISUAL, `${name}.png`), png);
  const { data, info } = await sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true });
  let sharpEdges = 0;
  for (let i = 1; i < data.length; i++) if (i % info.width && Math.abs(data[i] - data[i - 1]) > 6) sharpEdges++;
  const share = sharpEdges / data.length;
  assert.ok(share > least, `${name} is almost empty: detail in ${(share * 100).toFixed(1)} % of it`);
  return `detail in ${(share * 100).toFixed(1)} % of the picture`;
};

for (const [name, view] of Object.entries(VIEWS)) await check(`picture: ${name}`, async () => {
  if (NO_BROWSER) return NO_PAGE;
  return browse({ viewport: { width: 1920, height: 1080 } }, async (page) => {
    page.setDefaultTimeout(180_000);
    await page.route('http://studio.test/**', (route) => {
      const at = decodeURIComponent(new URL(route.request().url()).pathname);
      if (at === '/') return route.fulfill({ contentType: 'text/html', body: STUDIO });
      const file = path.join(process.cwd(), at);
      return fs.existsSync(file) ? route.fulfill({ contentType: TYPES[path.extname(file)] ?? 'application/octet-stream', body: fs.readFileSync(file) }) : route.fulfill({ status: 404 });
    });
    await page.goto('http://studio.test/');
    await page.waitForFunction(() => Boolean(window.show));
    const tris = await page.evaluate((v) => window.show(v), view);
    assert.equal(tris, view.items.reduce((sum, { file }) => sum + trisOf(models[`hd/${path.basename(file, '.glb')}`]), 0));
    return `${tris} triangles, ${await save(await page.screenshot(), name, view.detail ?? 0.03)}`;
  });
});

await check('picture: 04-pilgrimage-street-live', async () => {
  if (NO_BROWSER) return NO_PAGE;
  if (pageIsOld()) return OLD_PAGE;
  return browse({ viewport: { width: 1600, height: 900 } }, async (page, url) => {
    page.setDefaultTimeout(400_000);
    const came = new Set();
    page.on('response', (r) => { if (r.ok()) came.add(new URL(r.url()).pathname); });
    await page.goto(`${url}?hud=hidden&deterministic=1&autoplay=0&quality=ultra&era=bayis_sheni`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
    await page.evaluate(() => window.__TEMPLE_APP__.ready);
    const look = () => page.evaluate(async ([pos, target, fov, hour]) => {
      const app = window.__TEMPLE_APP__;
      app.setSolarHour(hour); app.setCamera(pos, target, fov);
      await app.renderFrame();
      await new Promise((done) => setTimeout(done, 200));
      await app.renderFrame();
    }, LIVE);
    await look();
    await until(() => [...came].some((p) => p.endsWith(`/hd/${STREET}.glb`)), 60_000);
    for (let i = 0; i < 3; i++) await look();
    const report = await page.evaluate(() => window.__TEMPLE_APP__.getGpuReport());
    assert.ok(!report.sceneShaderAudit?.tslFallbackMaterials, 'a material falls back');
    return `${report.activeBackend}, the hd model came, ${await save(await page.screenshot(), '04-pilgrimage-street-live', 0.05)}`;
  });
});

scope.releaseAll();
await vite.close();
if (skips.length) console.log(`\nNOT CHECKED: ${skips.length}\n  ${skips.join('\n  ')}`);
console.log(failures.length ? `\n${failures.length} FAILED\n  ${failures.join('\n  ')}` : '\nEvery check that ran has passed.');
process.exit(failures.length ? 1 : 0);
