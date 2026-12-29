/**
 * Regression suite of the Mikdash Organic Forge, phase 2: the five rigged people, their garments and the way they move.
 *
 *   1. Files: licence, triangle and size budgets, indexed geometry, bones, weights, one-sided materials with baked maps.
 *   2. Garments, by what an eye sees from all sides, at rest and in movement: the woman is covered from the neck to the floor, and the
 *      Kesones of the Kohanim reaches the ankles.
 *   3. Gait: a planted foot neither slides nor sinks, the hands reach their places, a paused clock gives a still picture.
 *   4. Loader: clones do not share bones, bounds that hold every pose, a change of quality while a file still loads, dyes, disposal.
 *   5. The scenes of the Korbanos and of the Avodah with the sculpts in them, and the shadow map after a change.
 *   6. WebGPU bridge without a fallback, and no cost at startup.
 *
 * Run all of it, or only the checks whose name matches:
 *   node scripts/test-forge-phase2-humans.mjs
 *   node scripts/test-forge-phase2-humans.mjs "scenes|bounds"
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import sharp from 'sharp';
import * as THREE from 'three';
import { createServer } from 'vite';

const GPL = 'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE';
const SIDES = ['L', 'R'];
const BONES = ['root', 'pelvis', 'spine', 'chest', 'neck', 'head', ...['shoulder', 'upperArm', 'forearm', 'hand', 'thigh', 'shin', 'foot'].flatMap((b) => SIDES.map((s) => b + s))];
const [LAVAN, GADOL, LEVI, MAN, WOMAN] = ['hero_kohen_lavan_sculpt', 'hero_kohen_gadol_sculpt', 'hero_levi_sculpt', 'hero_pilgrim_man_sculpt', 'hero_pilgrim_woman_sculpt'];
const PEOPLE = [LAVAN, GADOL, LEVI, MAN, WOMAN];
const TIERS = ['lite', 'hd'];
const MAX_TRIS = { lite: 5500, hd: 11500 };
const MAX_BYTES = { lite: 320e3, hd: 1450e3 };

const ONLY = process.argv[2] ? new RegExp(process.argv[2], 'i') : null;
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
const mm = (x) => (x * 1000).toFixed(1);

/** The JSON of a GLB, and a way to read its pictures. */
const readGlb = (file) => {
  const data = fs.readFileSync(file);
  assert.equal(data.readUInt32LE(0), 0x46546c67, `${file}: not a glTF binary`);
  const long = data.readUInt32LE(12);
  const gltf = JSON.parse(data.toString('utf8', 20, 20 + long));
  const imageOf = (texture) => {
    const { source, extensions } = gltf.textures[texture.index];
    const view = gltf.bufferViews[gltf.images[extensions?.EXT_texture_webp?.source ?? source].bufferView];
    const from = 28 + long + (view.byteOffset ?? 0);
    return data.subarray(from, from + view.byteLength);
  };
  return { gltf, imageOf };
};
/** The pixels of a picture as RGB. */
const pixelsOf = async (bytes) => {
  const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { rgb: data, width: info.width, height: info.height };
};
const linearOf = (byte) => { const c = byte / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const luminance = (rgb, i) => 0.2126 * linearOf(rgb[i]) + 0.7152 * linearOf(rgb[i + 1]) + 0.0722 * linearOf(rgb[i + 2]);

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
// Three.js warns of each material that the fake library makes without a picture.
const warn = console.warn;
console.warn = (...words) => { if (!/parameter 'map' has value of undefined/.test(String(words[0]))) warn(...words); };

const { createHeroAssetScope } = await vite.ssrLoadModule('/src/engine/assetLibrary.ts');
const { createHumanGait, measureSoles } = await vite.ssrLoadModule('/src/builders/humanRigGait.ts');
const { createSculptedHeroHumanManager, heroHumanPose } = await vite.ssrLoadModule('/src/builders/sculptedHumanLoader.ts');
const { applySafeClothTint } = await vite.ssrLoadModule('/src/builders/humanFigures.ts');
const { clone: cloneSkinned } = await vite.ssrLoadModule('/node_modules/three/examples/jsm/utils/SkeletonUtils.js');
const scope = createHeroAssetScope();
const templates = {};
for (const tier of TIERS) for (const name of PEOPLE) templates[`${tier}/${name}`] = await scope.load(name, tier);
const freshOf = (name, tier = 'lite') => cloneSkinned(templates[`${tier}/${name}`]);

const ready = async (done, ms = 15000) => {
  const until = Date.now() + ms;
  while (!done()) { if (Date.now() > until) throw new Error(`timed out: ${String(done).slice(0, 160)}`); await new Promise((r) => setTimeout(r, 4)); }
};
const skinsOf = (root) => { const list = []; root.traverse((o) => { if (o.isSkinnedMesh) list.push(o); }); return list; };
const bonesOf = (root) => { const map = {}; root.traverse((o) => { if (o.isBone) map[o.name] = o; }); return map; };
const partOf = (mesh) => mesh.name.split('_').at(-1);
const at = (object) => new THREE.Vector3().setFromMatrixPosition(object.matrixWorld);
const sculptsIn = (root) => { const list = []; root.traverse((o) => { if (o.name.startsWith('sculpted-human-')) list.push(o); }); return list; };

/** The strongest bone of each vertex. */
const strongest = new WeakMap();
const boneNamesOf = (mesh) => {
  let names = strongest.get(mesh.geometry);
  if (!names) {
    const { skinIndex, skinWeight } = mesh.geometry.attributes;
    names = Array.from({ length: skinIndex.count }, (_, i) => {
      let best = 0;
      for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
      return mesh.skeleton.bones[skinIndex.getComponent(i, best)].name;
    });
    strongest.set(mesh.geometry, names);
  }
  return names;
};
/** The place of every vertex as it is drawn, in the world: x, y, z for each. */
const placesOf = (mesh) => {
  mesh.updateWorldMatrix(true, false);
  if (mesh.isSkinnedMesh) mesh.skeleton.update();
  const { count } = mesh.geometry.attributes.position;
  const out = new Float64Array(count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < count; i++) mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld).toArray(out, i * 3);
  return out;
};
const pointsOf = (mesh) => { const all = placesOf(mesh); return Array.from({ length: all.length / 3 }, (_, i) => new THREE.Vector3().fromArray(all, i * 3)); };
const boxOf = (root) => { root.updateMatrixWorld(true); const box = new THREE.Box3(); for (const mesh of skinsOf(root)) for (const p of pointsOf(mesh)) box.expandByPoint(p); return box; };

/** The triangles of a mesh as they are drawn, in the world. */
const trianglesOf = (mesh, keep) => {
  const points = pointsOf(mesh);
  const { index, attributes: { position } } = mesh.geometry;
  const list = [];
  for (let i = 0; i < (index ?? position).count; i += 3) {
    const ids = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
    if (keep && !ids.some(keep)) continue;
    const corners = ids.map((id) => points[id]);
    list.push({ ids, corners, box: new THREE.Box3().setFromPoints(corners) });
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

// ---------------------------------------------------------------------------
// The scenes, without a GPU
// ---------------------------------------------------------------------------

const plain = () => new THREE.DataTexture(new Uint8Array(4 * 4 * 4).fill(180), 4, 4);
/** The scenes paint small textures and take many materials. Nobody looks at them here. */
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
const named = (name, object) => Object.assign(object, { name });
/** The scenes of the Avodah, and a way to open one stage of them. */
const avodah = async ({ realKohanim = false } = {}) => {
  const { buildAvodahSequences } = await vite.ssrLoadModule('/src/builders/avodahSequences.ts');
  const { DEFAULT_SEQUENCE_STATE, INDIVIDUAL_KORBAN_SEQUENCE_IDS, getSequenceForEra } = await vite.ssrLoadModule('/src/data/sequences.ts');
  const { MEIL_HEMS, buildKohanim } = await vite.ssrLoadModule('/src/builders/kohanim.ts');
  const library = plainLibrary();
  const skin = new Proxy({ normalFromAlbedo: plain }, { get: (own, name) => own[name] ?? (typeof name === 'string' ? plain() : undefined) });
  // The men of the third House as the app builds them, or only as much of them as the scenes look for.
  const cast = realKohanim ? buildKohanim(library, skin) : null;
  const kohanim = cast?.group ?? new THREE.Group();
  const gadol = named('gadol', new THREE.Group());
  const hems = Object.fromEntries(Object.entries(MEIL_HEMS).map(([key, name]) => [key, named(name, new THREE.Group())]));
  hems.rashi_36.visible = false;
  gadol.add(named('body', new THREE.Group()).add(...Object.values(hems)));
  if (!cast) kohanim.add(gadol);
  const scenes = buildAvodahSequences(library, skin, { kohanim });
  const root = new THREE.Group().add(scenes.group, scenes.eraGroup);
  const sequences = [...INDIVIDUAL_KORBAN_SEQUENCE_IDS, 'yom_kippur', 'tamid'];
  const open = (id, era, realism = 'realistic') => {
    for (const sequenceId of sequences) {
      const { stages } = getSequenceForEra(sequenceId, era);
      const stageIndex = stages.findIndex((s) => s.id === id);
      if (stageIndex >= 0) return scenes.apply({ ...DEFAULT_SEQUENCE_STATE, ...stages[stageIndex].sceneState, active: true, sequenceId, stageIndex, realism }, era);
    }
    throw new Error(`no stage ${id}`);
  };
  const stagesOf = (era) => INDIVIDUAL_KORBAN_SEQUENCE_IDS.flatMap((id) => getSequenceForEra(id, era).stages.map((s) => s.id));
  return { scenes, root, open, hems, stagesOf, cast, kohanim };
};
const isShown = (object) => { for (let o = object; o; o = o.parent) if (!o.visible) return false; return true; };
/** The sculpts in view. */
const shownSculpts = (root) => sculptsIn(root).filter(isShown);
/** Those who should have become sculpts, and those who have. */
const settled = async (root) => {
  let before = -1;
  for (let same = 0; same < 6;) {
    await new Promise((r) => setTimeout(r, 6));
    const now = shownSculpts(root).length;
    same = now === before ? same + 1 : 0;
    before = now;
  }
  return shownSculpts(root);
};

// ---------------------------------------------------------------------------
// The ground, from the triangles that are drawn: the altar, its Kevesh and the court of every House, built by their own builders
// ---------------------------------------------------------------------------

const PLACES = [['mishkan'], ['givon'], ['shiloh'], ['bayis_rishon'], ['bayis_sheni_ezra'], ['bayis_sheni'], ['bayis_shlishi', 'south'], ['bayis_shlishi', 'east']];
/** Height of the highest solid face at a place of the world that is not above `below`, in metres. Not a number where nothing is drawn. */
const topFaces = (root, box) => {
  const CELL = 0.24;
  const cells = new Map();
  const v = [0, 1, 2].map(() => new THREE.Vector3());
  const [m, own] = [new THREE.Matrix4(), new THREE.Matrix4()];
  root.updateMatrixWorld(true);
  root.traverseVisible((o) => {
    if (!o.isMesh || o.isSkinnedMesh || [o.material].flat()[0].transparent || /kohen|person|shadow|smoke|flame|glow/i.test(o.name)) return;
    const { index, drawRange, attributes: { position } } = o.geometry;
    if (!position) return;
    const end = Math.min((index ?? position).count, drawRange.start + drawRange.count);
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
      m.copy(o.matrixWorld);
      if (o.isInstancedMesh) { o.getMatrixAt(k, own); m.multiply(own); }
      for (let i = drawRange.start; i + 2 < end; i += 3) {
        for (let c = 0; c < 3; c++) v[c].fromBufferAttribute(position, index ? index.getX(i + c) : i + c).applyMatrix4(m);
        const [x0, x1] = [Math.min(v[0].x, v[1].x, v[2].x), Math.max(v[0].x, v[1].x, v[2].x)];
        const [z0, z1] = [Math.min(v[0].z, v[1].z, v[2].z), Math.max(v[0].z, v[1].z, v[2].z)];
        if (x1 < box.min.x || x0 > box.max.x || z1 < box.min.z || z0 > box.max.z) continue;
        // A face that stands upright carries nobody.
        if (Math.abs((v[1].z - v[0].z) * (v[2].x - v[0].x) - (v[1].x - v[0].x) * (v[2].z - v[0].z)) < 1e-9) continue;
        const face = v.flatMap((p) => p.toArray());
        for (let a = Math.floor(Math.max(x0, box.min.x) / CELL); a <= Math.floor(Math.min(x1, box.max.x) / CELL); a++) {
          for (let b = Math.floor(Math.max(z0, box.min.z) / CELL); b <= Math.floor(Math.min(z1, box.max.z) / CELL); b++) {
            const key = a * 100003 + b;
            if (!cells.has(key)) cells.set(key, []);
            cells.get(key).push(face);
          }
        }
      }
    }
  });
  return (x, z, below) => {
    let best = NaN;
    for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of cells.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) ?? []) {
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
      const w = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
      if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue;
      const y = u * ay + w * by + (1 - u - w) * cy;
      if (y < below && !(y <= best)) best = y;
    }
    return best;
  };
};
let grounds;
/** The drawn ground about the altar in one House, and with one reading of the side of its Kevesh. */
const templeGround = async (wantedEra, wantedSide = 'south') => {
  grounds ??= (async () => {
    const load = (file) => vite.ssrLoadModule(`/src/${file}.ts`);
    const { AMAH } = await load('data/dimensions');
    const { DEFAULT_SHITTAH } = await load('data/shittos');
    const { ERA_LAYOUT } = await load('data/eras');
    const { createMaterialLibrary } = await load('materials/textures');
    const { buildLentArchitecture, buildTempleArchitecture } = await load('builders/templeArchitecture');
    const { buildSacredVessels } = await load('builders/sacredVessels');
    const { buildTempleEras } = await load('builders/templeEras');
    const { buildShittahVisuals } = await load('builders/shittahVisuals');
    const { MEIL_HEMS } = await load('builders/kohanim');
    const materials = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
    const lent = buildLentArchitecture(materials);
    const vessels = buildSacredVessels(materials);
    const eras = buildTempleEras(materials, [lent.group, vessels.group], { persistentGeometryCache: false });
    eras.applyShittah(DEFAULT_SHITTAH);
    const boxAt = (ax) => new THREE.Box3(new THREE.Vector3(ax - 62, 0, -52).multiplyScalar(AMAH), new THREE.Vector3(ax + 100, 0, 56).multiplyScalar(AMAH));
    const all = {};
    for (const [era] of PLACES.filter(([era]) => era !== 'bayis_shlishi')) {
      eras.setEra(era);
      all[`${era}/south`] = topFaces(eras.group, boxAt((ERA_LAYOUT[era === 'bayis_sheni_ezra' ? 'bayis_sheni' : era].altar ?? ERA_LAYOUT.mishkan.altar)[0]));
    }
    // The readings of the third House also dress its Kohanim, who are not here: an empty group stands in for each of them.
    const people = new THREE.Group();
    const standIn = (name) => people.add(named(name, new THREE.Group()));
    Object.values(MEIL_HEMS).forEach(standIn);
    const withPeople = (run) => {
      for (let n = 0; n < 60; n++) try { return run(); } catch (err) {
        const name = /^No figure is named "(.+)"$/.exec(err?.message)?.[1];
        if (!name) throw err;
        standIn(name);
      }
      throw new Error('too many figures are missing');
    };
    const third = buildTempleArchitecture(materials);
    const own = buildSacredVessels(materials);
    const variants = withPeople(() => buildShittahVisuals(materials, { architecture: third.group, vessels: own.group, kohanim: people }));
    const whole = new THREE.Group().add(third.group, own.group, variants.group);
    for (const side of ['south', 'east']) {
      withPeople(() => variants.apply({ ...DEFAULT_SHITTAH, keveshDirection: side }));
      all[`bayis_shlishi/${side}`] = topFaces(whole, boxAt(0));
    }
    return all;
  })();
  const ground = (await grounds)[`${wantedEra}/${wantedSide}`];
  assert.ok(ground, `no ground for ${wantedEra}/${wantedSide}`);
  return ground;
};

// ---------------------------------------------------------------------------
console.log('1. Files');
// ---------------------------------------------------------------------------

await check('files: five people as a master and in both tiers, with a GPL-3.0 licence and no other source', () => {
  for (const name of PEOPLE) for (const file of [`assets-src/models/${name}.glb`, ...TIERS.map((t) => `public/models/${t}/${name}.glb`)]) {
    assert.ok(fs.existsSync(file), `${file} is missing`);
    const { gltf } = readGlb(file);
    assert.match(gltf.asset.copyright, /^Copyright \(C\) contributors of The Third Beis HaMikdash\. Clean-room model, GPL-3\.0-or-later/, `${file}: licence`);
    if (file.startsWith('public')) assert.ok(gltf.asset.copyright.endsWith(GPL), `${file}: licence`);
    const words = JSON.stringify([gltf.asset, gltf.extras ?? null]);
    assert.doesNotMatch(words, /AGPL|CC-BY|sketchfab|turbosquid|mixamo|makehuman|readyplayer/i, `${file}: another source`);
  }
  const compiler = fs.readFileSync('scripts/compile-hero-assets.mjs', 'utf8');
  for (const name of PEOPLE) assert.match(compiler, new RegExp(`${name}\\b`), `${name} has no budget in the compiler`);
});

await check('files: triangles and size within the budget, indexed and packed with Meshopt', () => {
  const notes = [];
  for (const tier of TIERS) for (const name of PEOPLE) {
    const file = `public/models/${tier}/${name}.glb`;
    const { gltf } = readGlb(file);
    let tris = 0;
    for (const mesh of gltf.meshes) for (const p of mesh.primitives) {
      assert.ok(p.indices !== undefined && (p.mode ?? 4) === 4, `${file}: ${mesh.name} is not indexed`);
      assert.ok(gltf.accessors[p.attributes.POSITION].count < gltf.accessors[p.indices].count, `${file}: ${mesh.name} shares no vertices`);
      tris += gltf.accessors[p.indices].count / 3;
    }
    assert.ok(gltf.extensionsRequired.some((e) => /meshopt_compression/.test(e)), `${file}: no Meshopt`);
    const { size } = fs.statSync(file);
    assert.ok(tris <= MAX_TRIS[tier], `${file}: ${tris} triangles`);
    assert.ok(size <= MAX_BYTES[tier], `${file}: ${size} bytes`);
    // What the loader makes of it is just as large.
    const drawn = skinsOf(templates[`${tier}/${name}`]).reduce((n, m) => n + m.geometry.index.count / 3, 0);
    assert.equal(drawn, tris);
    notes.push(`${name.slice(5, -7)} ${tier} ${tris} / ${(size / 1000).toFixed(0)} kB`);
  }
  return notes.join(', ');
});

await check('files: all bones in the right order, and finite weights that add up to one', () => {
  const PARENT = { pelvis: 'root', spine: 'pelvis', chest: 'spine', neck: 'chest', head: 'neck' };
  for (const s of SIDES) Object.assign(PARENT, { [`shoulder${s}`]: 'chest', [`upperArm${s}`]: `shoulder${s}`, [`forearm${s}`]: `upperArm${s}`, [`hand${s}`]: `forearm${s}`, [`thigh${s}`]: 'pelvis', [`shin${s}`]: `thigh${s}`, [`foot${s}`]: `shin${s}` });
  for (const [key, root] of Object.entries(templates)) {
    const bones = bonesOf(root);
    assert.deepEqual(Object.keys(bones).sort(), [...BONES].sort(), `${key}: bones`);
    for (const [bone, parent] of Object.entries(PARENT)) assert.equal(bones[bone].parent.name, parent, `${key}: parent of ${bone}`);
    root.updateMatrixWorld(true);
    for (const s of SIDES) assert.ok(Math.sign(at(bones[`hand${s}`]).x) === (s === 'L' ? 1 : -1), `${key}: the left hand is at +X of one who looks to +Z`);
    for (const mesh of skinsOf(root)) {
      const { skinIndex, skinWeight, position, normal, uv } = mesh.geometry.attributes;
      assert.ok(normal && uv, `${key}: ${mesh.name} has no normals or no UV`);
      assert.ok(mesh.skeleton.boneInverses.every((m) => m.elements.every(Number.isFinite)));
      for (let i = 0; i < position.count; i++) {
        let sum = 0;
        for (let k = 0; k < 4; k++) {
          const w = skinWeight.getComponent(i, k);
          assert.ok(Number.isFinite(w) && w >= 0 && skinIndex.getComponent(i, k) < mesh.skeleton.bones.length, `${key}: ${mesh.name} vertex ${i}`);
          sum += w;
        }
        assert.ok(Math.abs(sum - 1) < 0.004, `${key}: the weights of vertex ${i} of ${mesh.name} add up to ${sum}`);
      }
    }
  }
});

/** The baked maps of each part, read where its triangles lie in them. */
const bakedOf = async (name, tier) => {
  const { gltf, imageOf } = readGlb(`public/models/${tier}/${name}.glb`);
  const read = new Map();
  const texture = async (info) => { const bytes = imageOf(info); const key = bytes.byteOffset; if (!read.has(key)) read.set(key, await pixelsOf(bytes)); return read.get(key); };
  const parts = {};
  for (const mesh of skinsOf(templates[`${tier}/${name}`])) {
    const m = gltf.materials.find((x) => x.name === mesh.material.name);
    const pbr = m.pbrMetallicRoughness ?? {};
    assert.ok(!m.doubleSided && (m.alphaMode ?? 'OPAQUE') === 'OPAQUE', `${tier}/${name}: ${m.name} is not one-sided and opaque`);
    assert.ok(pbr.baseColorTexture && pbr.metallicRoughnessTexture && m.normalTexture && m.occlusionTexture, `${tier}/${name}: ${m.name} lacks a baked map`);
    const [colour, packed, normal, shade] = await Promise.all([pbr.baseColorTexture, pbr.metallicRoughnessTexture, m.normalTexture, m.occlusionTexture].map(texture));
    const { index, attributes: { uv } } = mesh.geometry;
    const place = new THREE.Vector2();
    const corner = new THREE.Vector2();
    const samples = [];
    mesh.material.map.updateMatrix();
    for (let t = 0; t < index.count; t += 3) {
      place.set(0, 0);
      for (let k = 0; k < 3; k++) place.add(corner.fromBufferAttribute(uv, index.getX(t + k)));
      place.divideScalar(3).applyMatrix3(mesh.material.map.matrix);
      const at = ({ rgb, width, height }) => { const i = 3 * (Math.min(height - 1, Math.floor(place.y * height)) * width + Math.min(width - 1, Math.floor(place.x * width))); return [rgb, i]; };
      const [[c, ci], [r, ri], [n, ni], [o, oi]] = [colour, packed, normal, shade].map(at);
      samples.push({ light: luminance(c, ci), rough: (r[ri + 1] / 255) * (pbr.roughnessFactor ?? 1), metal: (r[ri + 2] / 255) * (pbr.metallicFactor ?? 1), relief: Math.hypot(n[ni] - 128, n[ni + 1] - 128), shade: o[oi] / 255 });
    }
    parts[partOf(mesh)] = Object.fromEntries(['light', 'rough', 'metal', 'relief', 'shade'].map((key) => { const all = samples.map((x) => x[key]).sort((a, b) => a - b); const part = (q) => all[Math.floor(q * (all.length - 1))]; return [key, { low: part(0.02), mid: part(0.5), high: part(0.98) }]; }));
  }
  return parts;
};
await check('files: every triangle shows the side to which its normals point, so nobody looks through a lining', () => {
  let most = 0;
  for (const tier of TIERS) for (const name of PEOPLE) {
    const root = freshOf(name, tier);
    root.updateMatrixWorld(true);
    for (const mesh of skinsOf(root)) {
      const { normal } = mesh.geometry.attributes;
      const n = new THREE.Vector3(), sum = new THREE.Vector3();
      let [turned, all] = [0, 0];
      for (const { ids, corners: [a, b, c] } of trianglesOf(mesh)) {
        const face = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
        sum.set(0, 0, 0);
        for (const i of ids) sum.add(n.fromBufferAttribute(normal, i));
        all += face.length();
        if (sum.dot(face) < 0) turned += face.length();
      }
      // At a hem the cloth folds in, and there one row of triangles belongs to both sides.
      const share = turned / all;
      most = Math.max(most, share);
      assert.ok(share < 0.065, `${tier}/${name}: ${(share * 100).toFixed(1)} % of the ${partOf(mesh)} is turned over`);
    }
  }
  return `at most ${(most * 100).toFixed(1)} % of a part, at the fold of its hem`;
});

await check('files: one-sided matte materials with baked colour, normal, occlusion and roughness, and wet eyes', async () => {
  const notes = [];
  for (const tier of TIERS) for (const name of PEOPLE) for (const [part, { light, rough, metal, relief, shade }] of Object.entries(await bakedOf(name, tier))) {
    const where = `${tier}/${name}: ${part}`;
    if (part === 'eyes') assert.ok(rough.low < 0.2, `${where} are dry, roughness ${rough.low.toFixed(2)}`);
    else if (!/trim|gems/.test(part)) {
      assert.ok(rough.mid > 0.5, `${where} shines, roughness ${rough.mid.toFixed(2)}`);
      assert.ok(metal.high < 0.05, `${where} is metal`);
      assert.ok(relief.high > 6, `${where} has a flat normal map`);
      assert.ok(shade.high > 0.8 && shade.low < 0.75, `${where}: baked shade from ${shade.low.toFixed(2)} to ${shade.high.toFixed(2)}`);
    }
    assert.ok(light.high < 0.95 && light.high > 0.01, `${where}: luminance up to ${light.high.toFixed(3)}`);
    // White linen is light, but no paper: it still takes the light of the sun.
    if (name === LAVAN && part === 'cloth') { assert.ok(light.mid > 0.5 && light.mid < 0.9, `${where}: luminance ${light.mid.toFixed(2)}`); notes.push(`${tier}: linen ${light.mid.toFixed(2)}`); }
  }
  // The gold of the Tzitz, the Choshen and the bells is metal.
  assert.ok((await bakedOf(GADOL, 'hd')).trim.metal.high > 0.6);
  for (const root of Object.values(templates)) for (const mesh of skinsOf(root)) assert.equal(mesh.material.side, THREE.FrontSide);
  return notes.join(', ');
});

await check('files: the feet stand on y = 0, the face looks to +Z, and people are as tall as people', () => {
  const notes = [];
  for (const [key, root] of Object.entries(templates)) {
    const box = boxOf(root);
    assert.ok(Math.abs(box.min.y) < 0.002, `${key}: the lowest point is at ${mm(box.min.y)} mm`);
    assert.ok(box.max.y > 1.6 && box.max.y < 1.95, `${key}: ${box.max.y.toFixed(2)} m tall`);
    const eyes = skinsOf(root).find((m) => partOf(m) === 'eyes');
    const head = at(bonesOf(root).head);
    for (const p of pointsOf(eyes)) assert.ok(p.z > head.z + 0.03 && Math.abs(p.x) < 0.06 && p.y > head.y, `${key}: an eye that does not look to +Z`);
    const feet = skinsOf(root).filter((m) => /skin|stocking/.test(partOf(m))).flatMap((m) => { const names = boneNamesOf(m); return pointsOf(m).filter((_, i) => /^foot/.test(names[i])); });
    assert.ok(Math.max(...feet.map((p) => p.z)) > 0.1 && Math.min(...feet.map((p) => p.z)) > -0.12, `${key}: the toes do not point to +Z`);
    if (key.startsWith('hd/')) notes.push(`${key.slice(8, -7)} ${box.max.y.toFixed(2)} m`);
  }
  return notes.join(', ');
});

// ---------------------------------------------------------------------------
console.log('2. Garments');
// ---------------------------------------------------------------------------

/**
 * What an eye sees of a person from one side: the triangle in front in each cell of 4 mm. Only the front of a triangle is drawn, as on the
 * screen, so a hole or a sheet that is seen from behind lets the eye through. `visit` gets each cell of the wanted shapes: the shape, the
 * three corners of the triangle and how near the cell is to each of them.
 */
const CELL = 0.004;
const [WIDE, HIGH] = [420, 560];
const depth = new Float32Array(WIDE * HIGH);
const owner = new Int32Array(WIDE * HIGH);
const visibleFrom = (shapes, azimuth, elevation, wanted, visit, { cell: size = CELL, middle = WHOLE } = {}) => {
  const [sa, ca, se, ce] = [Math.sin(azimuth), Math.cos(azimuth), Math.sin(elevation), Math.cos(elevation)];
  depth.fill(-Infinity);
  owner.fill(-1);
  const faces = [];
  const near = (px, py, a, b, c, area, u, v) => {
    const wa = ((px[b] - u) * (py[c] - v) - (px[c] - u) * (py[b] - v)) / area;
    const wb = ((px[c] - u) * (py[a] - v) - (px[a] - u) * (py[c] - v)) / area;
    return [wa, wb, 1 - wa - wb];
  };
  for (const shape of shapes) {
    const { places, index } = shape;
    const n = places.length / 3;
    const [px, py, pz] = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
    for (let i = 0; i < n; i++) {
      const [x, y, z] = [places[i * 3] - middle.x, places[i * 3 + 1] - middle.y, places[i * 3 + 2] - middle.z];
      const f = x * sa + z * ca;
      px[i] = (x * ca - z * sa) / size + WIDE / 2;
      py[i] = (y * ce - f * se) / size + HIGH / 2;
      pz[i] = f * ce + y * se;
    }
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
      const area = (px[b] - px[a]) * (py[c] - py[a]) - (px[c] - px[a]) * (py[b] - py[a]);
      if (area <= 1e-9) continue;
      const id = faces.push({ shape, a, b, c, px, py, area }) - 1;
      const [x0, x1] = [Math.max(0, Math.ceil(Math.min(px[a], px[b], px[c]) - 0.5)), Math.min(WIDE - 1, Math.floor(Math.max(px[a], px[b], px[c]) - 0.5))];
      const [y0, y1] = [Math.max(0, Math.ceil(Math.min(py[a], py[b], py[c]) - 0.5)), Math.min(HIGH - 1, Math.floor(Math.max(py[a], py[b], py[c]) - 0.5))];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const [wa, wb, wc] = near(px, py, a, b, c, area, x + 0.5, y + 0.5);
        if (wa < 0 || wb < 0 || wc < 0) continue;
        const z = wa * pz[a] + wb * pz[b] + wc * pz[c];
        if (z > depth[y * WIDE + x]) { depth[y * WIDE + x] = z; owner[y * WIDE + x] = id; }
      }
    }
  }
  owner.forEach((id, cell) => {
    if (id < 0 || !wanted(faces[id].shape)) return;
    const { shape, a, b, c, px, py, area } = faces[id];
    visit(shape, [a, b, c], near(px, py, a, b, c, area, (cell % WIDE) + 0.5, Math.floor(cell / WIDE) + 0.5));
  });
};
const AROUND = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
/** The middle of a picture that shows somebody from head to foot. */
const WHOLE = new THREE.Vector3(0, 0.9, 0);
/** From just above the floor, at the height of the eyes, and from a wall or a roof above. */
const HEIGHTS = [0.02, 0.35, 0.9];
/** The poses in which people are seen. A place is in metres before one who looks to +Z. */
const IN_POSES = [
  ['stands', { mode: 'idle' }], ['walks', { speed: 0.7 }], ['walks fast', { speed: 1.3 }], ['bows', { mode: 'prayer_bow' }], ['leans on', { mode: 'semichah' }], ['holds up', { mode: 'avodah_hold' }],
  ['reaches', { right: [-0.2, 1.42, 0.42, 'up'], left: [0.2, 1.42, 0.42, 'up'] }], ['bends to the ground', { bend: 0.6, right: [-0.15, 0.62, 0.6, 'down'], left: [0.15, 0.62, 0.6, 'down'] }],
];
/** Puts a person in a pose, and calls `look` at a few moments of it. */
const inPose = (root, gait, { mode = 'auto', speed = 0, bend = 0, right, left }, look, moments = speed ? 5 : 1) => {
  gait.reset();
  gait.posture(0, bend);
  for (const [side, p] of [['right', right], ['left', left]]) gait.reach(side, p ? new THREE.Vector3(...p) : null, p?.[3]);
  let clock = 0;
  const run = (seconds) => { for (const end = clock + seconds; clock < end; clock += 1 / 30) gait.update(clock, 1 / 30, speed, mode); };
  run(2);
  for (let i = 0; i < moments; i++) { run(0.23); root.updateMatrixWorld(true); look(); }
};
const shapesOf = (root) => skinsOf(root).map((mesh) => ({ mesh, part: partOf(mesh), names: boneNamesOf(mesh), index: mesh.geometry.index.array, places: placesOf(mesh) }));
/** Each cell of skin and of stocking that is seen, with the bone of it and its place on the body at rest. */
const seenOf = (root, gait, visit, poses = IN_POSES) => {
  const rest = new Map();
  gait.reset();
  root.updateMatrixWorld(true);
  for (const mesh of skinsOf(root)) rest.set(mesh, placesOf(mesh));
  const place = new THREE.Vector3();
  for (const [pose, how] of poses) inPose(root, gait, how, () => {
    const shapes = shapesOf(root);
    for (const elevation of HEIGHTS) for (const azimuth of AROUND) {
      const from = `${pose}, from ${Math.round((azimuth * 180) / Math.PI)}° and ${Math.round((elevation * 180) / Math.PI)}° up`;
      visibleFrom(shapes, azimuth, elevation, ({ part }) => part === 'skin' || part === 'stocking', (shape, corners, near) => {
        const all = rest.get(shape.mesh);
        place.set(0, 0, 0);
        for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) place.setComponent(c, place.getComponent(c) + near[k] * all[corners[k] * 3 + c]);
        visit(shape.part, shape.names[corners[near.indexOf(Math.max(...near))]], place, from);
      });
    }
  });
};
/** Counts cells by the pose and the side from which they are seen. One or two cells at an edge are no more than the grid. */
const tally = () => { const all = new Map(); return { add: (from) => all.set(from, (all.get(from) ?? 0) + 1), none: (what, most = 2, size = 4) => { const [worst, n] = [...all].sort((a, b) => b[1] - a[1])[0] ?? ['', 0]; assert.ok(n <= most, `${what}: ${n} cells of ${size} mm when she or he ${worst}`); } }; };

/** The lowest place of the robe in each of twelve directions round a person at rest. */
const hemOf = (root) => {
  root.updateMatrixWorld(true);
  const low = new Array(12).fill(Infinity);
  for (const mesh of skinsOf(root)) if (partOf(mesh) === 'cloth') {
    const names = boneNamesOf(mesh);
    pointsOf(mesh).forEach((p, i) => { if (/^(?:hand|forearm|upperArm)/.test(names[i])) return; const k = Math.floor(((Math.atan2(p.x, p.z) / Math.PI + 1) / 2) * 12) % 12; low[k] = Math.min(low[k], p.y); });
  }
  return [low];
};
/** The separate pieces of a mesh: the middle and the size of each. Vertices at one place belong together. */
const piecesOf = (mesh) => {
  const points = pointsOf(mesh);
  const { index } = mesh.geometry;
  const parent = points.map((_, i) => i);
  const top = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const seen = new Map();
  points.forEach((p, i) => { const key = p.toArray().map((v) => Math.round(v * 5000)).join(); if (seen.has(key)) parent[top(i)] = top(seen.get(key)); else seen.set(key, i); });
  for (let t = 0; t < index.count; t += 3) for (const k of [1, 2]) parent[top(index.getX(t))] = top(index.getX(t + k));
  const boxes = new Map();
  for (let t = 0; t < index.count; t++) { const i = index.getX(t); const id = top(i); if (!boxes.has(id)) boxes.set(id, new THREE.Box3()); boxes.get(id).expandByPoint(points[i]); }
  return [...boxes.values()].map((box) => Object.assign(box.getCenter(new THREE.Vector3()), { size: box.getSize(new THREE.Vector3()).length() }));
};

await check('garments: she is covered from the neck to the floor, from every side and in every pose', () => {
  const notes = [];
  for (const tier of TIERS) {
    const root = freshOf(WOMAN, tier);
    const parts = skinsOf(root).map(partOf);
    assert.ok(!parts.includes('hair'), 'her hair is under the cloth, so the model has none');
    assert.ok(parts.includes('stocking') && parts.includes('scarf') && parts.includes('mantle'));
    // There is no skin on the legs, the feet or the trunk at all, seen or not.
    const skin = skinsOf(root).find((m) => partOf(m) === 'skin');
    const { skinIndex, skinWeight } = skin.geometry.attributes;
    for (let i = 0; i < skinIndex.count; i++) for (let k = 0; k < 4; k++) if (skinWeight.getComponent(i, k) > 0) {
      const bone = skin.skeleton.bones[skinIndex.getComponent(i, k)].name;
      assert.doesNotMatch(bone, /^(?:root|pelvis|spine|thigh|shin|foot)/, `${tier}: skin on the bone ${bone}`);
    }
    const gait = createHumanGait(root, { phase: 3, roll: 0.1 });
    root.updateMatrixWorld(true);
    const [neck, leg] = [tally(), tally()];
    let [face, stockings] = [Infinity, 0];
    seenOf(root, gait, (part, bone, place, from) => {
      if (part === 'stocking') { stockings++; if (place.y > 0.12) leg.add(from); return; }
      if (/^(?:hand|forearm|upperArm|shoulder)/.test(bone)) return;
      face = Math.min(face, place.y);
      if (place.y < 1.385) neck.add(from);
    });
    notes.push(`${tier}: skin of the head from ${face.toFixed(3)} m up, ${stockings} cells of stocking`);
    neck.none(`${tier}: skin below the chin`);
    leg.none(`${tier}: the leg above the ankle, though in a stocking`);
  }
  return notes.join('; ');
});
await check('garments: no skin of her arms is seen above the wrist, not even from below by one who looks up into the cuff', () => {
  const notes = [];
  for (const tier of TIERS) {
    const root = freshOf(WOMAN, tier);
    const gait = createHumanGait(root, { phase: 3, roll: 0.1 });
    root.updateMatrixWorld(true);
    const rest = new Map(skinsOf(root).map((mesh) => [mesh, placesOf(mesh)]));
    const wrist = at(bonesOf(root).handL);
    const up = at(bonesOf(root).forearmL).sub(wrist).normalize();
    const arm = tally();
    let [highest, hands, lookedUp] = [-Infinity, 0, 0];
    const [place, middle, other] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (const [pose, how] of IN_POSES) inPose(root, gait, how, () => {
      const shapes = shapesOf(root).filter(({ part }) => /skin|cloth|mantle/.test(part));
      const bones = bonesOf(root);
      middle.setFromMatrixPosition(bones.handL.matrixWorld).add(other.setFromMatrixPosition(bones.handR.matrixWorld)).multiplyScalar(0.5);
      // Cells of 2 mm, and the ground hides nothing: from straight below, up to a bird's eye.
      for (const elevation of [-1.5, -1.1, -0.7, -0.35, 0.02, 0.4, 0.9]) for (const azimuth of AROUND) {
        visibleFrom(shapes, azimuth, elevation, ({ part }) => part === 'skin', (shape, corners, near) => {
          const bone = shape.names[corners[near.indexOf(Math.max(...near))]];
          if (!/^(?:hand|forearm|upperArm|shoulder)/.test(bone)) return;
          const all = rest.get(shape.mesh);
          place.set(0, 0, 0);
          for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) place.setComponent(c, place.getComponent(c) + near[k] * all[corners[k] * 3 + c]);
          place.x = Math.abs(place.x);
          const above = place.sub(wrist).dot(up);
          hands++;
          if (elevation < -0.6) lookedUp++;
          highest = Math.max(highest, above);
          if (above > 0 || !/^hand/.test(bone)) arm.add(`${pose}, from ${Math.round((azimuth * 180) / Math.PI)}° and ${Math.round((elevation * 180) / Math.PI)}° up`);
        }, { cell: 0.002, middle });
      }
    }, how.speed ? 2 : 1);
    assert.ok(hands > 100000 && lookedUp > 30000, `${tier}: only ${hands} cells of her hands are seen, ${lookedUp} of them from below`);
    arm.none(`${tier}: skin above the wrist`, 0, 2);
    notes.push(`${tier}: ${hands} cells of her hands, the highest ${mm(-highest)} mm below the wrist`);
  }
  return notes.join('; ');
});
await check('garments: her stockings are dark cloth over the whole foot, and nothing on her body shines', async () => {
  const notes = [];
  for (const tier of TIERS) {
    const baked = await bakedOf(WOMAN, tier);
    assert.ok(baked.stocking.light.high < 0.09, `${tier}: a stocking of luminance ${baked.stocking.light.high.toFixed(3)}`);
    assert.ok(baked.skin.light.mid > 4 * baked.stocking.light.high, `${tier}: the stockings are no darker than skin`);
    assert.ok(baked.stocking.rough.low > 0.6 && baked.stocking.metal.high < 0.05, `${tier}: stockings of cloth, not of leather`);
    const root = freshOf(WOMAN, tier);
    root.updateMatrixWorld(true);
    // They hold the foot from the toes to the heel, and the leg up into the gown.
    const stocking = skinsOf(root).find((m) => partOf(m) === 'stocking');
    const box = new THREE.Box3().setFromPoints(pointsOf(stocking));
    const hem = new THREE.Box3().setFromPoints(pointsOf(skinsOf(root).find((m) => partOf(m) === 'cloth')));
    assert.ok(box.min.y < 0.002 && box.max.y > hem.min.y + 0.1, `${tier}: the stockings reach from ${mm(box.min.y)} to ${mm(box.max.y)} mm, and the gown begins at ${mm(hem.min.y)} mm`);
    notes.push(`${tier}: luminance ${baked.stocking.light.high.toFixed(3)}, skin ${baked.skin.light.mid.toFixed(2)}`);
  }
  return notes.join('; ');
});

/** The width and the depth of the garment round the trunk and the legs at some heights, without the sleeves. */
const girthsOf = (root, heights) => {
  root.updateMatrixWorld(true);
  const lists = heights.map(() => new THREE.Box2());
  const [p, q] = [new THREE.Vector2(), new THREE.Vector3()];
  for (const mesh of skinsOf(root)) {
    if (partOf(mesh) !== 'cloth') continue;
    const names = boneNamesOf(mesh);
    for (const { corners } of trianglesOf(mesh, (i) => !/Arm|arm|hand|shoulder/.test(names[i]))) heights.forEach((y, k) => {
      for (let i = 0; i < 3; i++) {
        const [a, b] = [corners[i], corners[(i + 1) % 3]];
        if ((a.y - y) * (b.y - y) > 0 || a.y === b.y) continue;
        q.lerpVectors(a, b, (y - a.y) / (b.y - a.y));
        if (Math.abs(q.x) < 0.45) lists[k].expandByPoint(p.set(q.x, q.z));
      }
    });
  }
  return lists.map((box) => box.getSize(new THREE.Vector2()));
};
await check('garments: her gown is loose, never narrower at the waist, and reaches the floor on every side', () => {
  const notes = [];
  for (const tier of TIERS) {
    const root = freshOf(WOMAN, tier);
    // From below the arms down to the hem.
    const heights = [1.12, 1.05, 0.98, 0.9, 0.8, 0.65, 0.45, 0.25, 0.08];
    const girths = girthsOf(root, heights);
    for (let i = 1; i < heights.length; i++) for (const axis of ['x', 'y']) {
      assert.ok(girths[i][axis] > girths[i - 1][axis] - 0.012, `${tier}: at ${heights[i]} m the gown is ${mm(girths[i - 1][axis] - girths[i][axis])} mm narrower than above it: the waist shows`);
    }
    assert.ok(girths.at(-1).x > girths[0].x * 1.2, `${tier}: the skirt does not widen`);
    // No belt, sash or trim round her.
    assert.ok(!skinsOf(root).some((m) => /trim|belt|sash/.test(m.name)), `${tier}: a belt`);
    const [hem] = hemOf(root);
    assert.ok(hem.every((y) => y < 0.035), `${tier}: the hem hangs ${mm(Math.max(...hem))} mm above the floor`);
    notes.push(`${tier}: ${(girths[1].x * 100).toFixed(0)} cm wide at the waist and ${(girths.at(-1).x * 100).toFixed(0)} at the hem, which is ${mm(Math.max(...hem))} mm above the floor at most`);
  }
  return notes.join('; ');
});

await check('garments: Shemos 28:42, Zevachim 18b: the Kesones of a Kohen comes down to the ankles, in every pose, and his feet are bare', () => {
  const notes = [];
  for (const tier of TIERS) for (const name of [LAVAN, GADOL]) {
    const root = freshOf(name, tier);
    const [hem] = hemOf(root);
    assert.ok(hem.every((y) => y > 0.02 && y < 0.105), `${tier}/${name}: the hem hangs ${mm(Math.min(...hem))} to ${mm(Math.max(...hem))} mm above the floor`);
    const gait = createHumanGait(root, { phase: 3 });
    const leg = tally();
    let [feet, highest] = [0, 0];
    // When he strides out, the leg behind shows its ankle, and to one who lies on the ground a hand's breadth above it, but never the calf.
    seenOf(root, gait, (part, bone, place, from) => {
      if (!/^(?:thigh|shin|foot)/.test(bone)) return;
      feet++;
      highest = Math.max(highest, place.y);
      if (place.y > (/walks/.test(from) ? (/ 1° up/.test(from) ? 0.205 : 0.17) : 0.125)) leg.add(from);
    });
    assert.ok(feet > 1000, `${tier}/${name}: no bare feet`);
    leg.none(`${tier}/${name}: a bare leg above the ankle`);
    notes.push(`${name.slice(5, -7)} ${tier}: hem at ${mm(Math.min(...hem))}–${mm(Math.max(...hem))} mm`);
  }
  // Nobody wears shoes: all four men stand on their skin.
  for (const name of [LAVAN, GADOL, LEVI, MAN]) {
    const root = freshOf(name);
    root.updateMatrixWorld(true);
    assert.ok(Math.min(...skinsOf(root).filter((m) => partOf(m) === 'skin').flatMap(pointsOf).map((p) => p.y)) < 0.002, `${name} does not stand on bare feet`);
  }
  return notes.join('; ');
});

/** How much of the cloth of `outer`, in cm², is hidden because the outer side of `inner` lies up to 3 cm in front of it, and how far in front, in mm. The narrow edges of a sash do not count: they rest against the robe. */
const comesThrough = (outer, inner) => {
  const CELL = 0.04;
  const grid = new Map();
  const cellsOf = ({ min, max }, visit) => { const [a, b] = [min, max].map((v) => v.toArray().map((x) => Math.floor(x / CELL))); for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) visit((x + 512) * 1048576 + (y + 512) * 1024 + z + 512); };
  const normalOf = ([a, b, c]) => new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
  for (const t of inner) { const normal = normalOf(t.corners); if (normal.lengthSq() > 1e-16) normal.normalize(), cellsOf(t.box, (key) => { if (!grid.has(key)) grid.set(key, []); grid.get(key).push({ ...t, normal }); }); }
  const [ray, hit, box] = [new THREE.Ray(), new THREE.Vector3(), new THREE.Box3()];
  let [area, most, where, deep] = [0, 0, null, 0];
  for (const { corners: [a, b, c] } of outer) {
    const normal = normalOf([a, b, c]);
    const size = normal.length() / 2;
    if (size < 1e-8) continue;
    normal.normalize();
    let covered = 0;
    for (const [u, v, w] of [[4, 1, 1], [1, 4, 1], [1, 1, 4], [2, 2, 2]]) {
      ray.origin.set(0, 0, 0).addScaledVector(a, u / 6).addScaledVector(b, v / 6).addScaledVector(c, w / 6);
      ray.direction.copy(normal);
      box.makeEmpty().expandByPoint(ray.origin).expandByPoint(ray.at(0.03, hit));
      let found = false;
      cellsOf(box, (key) => { for (const t of found ? [] : grid.get(key) ?? []) if (t.normal.dot(normal) > 0.5 && ray.intersectTriangle(...t.corners, false, hit) && hit.distanceTo(ray.origin) < 0.03) { found = true; deep = Math.max(deep, hit.distanceTo(ray.origin)); break; } });
      if (found) covered += size / 4;
    }
    area += covered;
    if (covered > most) [most, where] = [covered, a];
  }
  return { area: area * 1e4, deep: deep * 1000, where: where?.toArray().map((x) => x.toFixed(2)).join(', ') };
};
await check('garments: no garment comes through the one that is worn over it, and no wrist through its sleeve', () => {
  /** What lies over what. */
  const LAYERS = { [LAVAN]: [['trim', 'cloth'], ['cloth', 'skin']], [GADOL]: [['meil', 'cloth'], ['trim', 'meil'], ['gems', 'meil'], ['gems', 'trim'], ['cloth', 'skin']], [LEVI]: [['mantle', 'cloth'], ['cloth', 'skin']], [MAN]: [['mantle', 'cloth'], ['cloth', 'skin']], [WOMAN]: [['mantle', 'cloth'], ['cloth', 'skin'], ['cloth', 'stocking']] };
  /** As much may come through, in cm²: a few narrow places at an edge. Those who bend down to the ground may show a little more. */
  const [LIMIT, BENDING] = [45, 110];
  /** The Efod with its Cheshev, the Choshen and the stones lie on the Me'il: nothing comes through at rest, and hardly anything when he moves or bows deeply. */
  const [ON_MEIL, ON_MEIL_DEEP] = [3, 2];
  const worst = {};
  let [efod, efodDeep, efodPoses] = [0, 0, 0];
  for (const tier of TIERS) for (const name of PEOPLE) {
    const root = freshOf(name, tier);
    const gait = createHumanGait(root, { phase: 3 });
    const mesh = Object.fromEntries(skinsOf(root).map((m) => [partOf(m), m]));
    for (const [pose, how] of IN_POSES) {
      if (name !== GADOL && /fast|holds|reaches/.test(pose)) continue;
      inPose(root, gait, how, () => {
        for (const [outer, inner] of LAYERS[name]) {
          // The arms hang beside the other garments and before them. Only the sleeve lies over the arm, and only the robe under the mantle.
          const all = (part, arms) => { const names = boneNamesOf(mesh[part]); return trianglesOf(mesh[part]).filter(({ ids }) => ids.every((i) => (arms ? /^(?:hand|forearm)/ : /^(?!hand|forearm|upperArm|shoulder)/).test(names[i]))); };
          const { area, deep, where } = comesThrough(all(outer, inner === 'skin'), all(inner, inner === 'skin'));
          if (name === GADOL && inner !== 'cloth' && inner !== 'skin') {
            const text = `${inner} through ${outer}: ${area.toFixed(2)} cm², ${deep.toFixed(1)} mm (${tier}, ${pose}, at ${where})`;
            if (pose === 'stands') assert.equal(area, 0, text);
            assert.ok(area < ON_MEIL && deep < ON_MEIL_DEEP, text);
            [efod, efodDeep] = [Math.max(efod, area), Math.max(efodDeep, deep)];
            efodPoses++;
            continue;
          }
          if (name === GADOL && /fast|holds|reaches|bends/.test(pose)) continue;
          const key = `${inner} of ${name.slice(5, -7)} through ${outer}`;
          const share = area / (/bends/.test(pose) ? BENDING : LIMIT);
          if (!(worst[key]?.share > share)) worst[key] = { share, text: `${key}: ${area.toFixed(1)} cm² (${tier}, ${pose}, at ${where})` };
        }
      }, how.speed ? 3 : 1);
    }
  }
  const list = Object.values(worst).sort((a, b) => b.share - a.share);
  for (const { share, text } of list) assert.ok(share < 1, text);
  assert.equal(efodPoses, TIERS.length * 3 * (IN_POSES.length + 2 * 2), 'every pose of the Kohen Gadol is measured');
  return `at most ${list[0].text}; the Efod, the Choshen and the stones over the Me'il: 0 at rest, at most ${efod.toFixed(1)} cm² and ${efodDeep.toFixed(1)} mm in ${efodPoses} moments of walking and bowing`;
});

/** The letters as one who knows them draws them on squared paper: two rows for what stands above a line, seven for the letter, three for what goes below it. */
const LETTERS = Object.fromEntries(`
א/  |   |##...##|.##..##|.###.##|.#####.|##.###.|##..##.|##...##
ב/  |   |######.|######.|....##.|....##.|....##.|#######|#######
ג/  |   |.###.|.###.|...#.|..##.|..###|##.##|##.##
ד/  |   |#######|#######|....##.|....##.|....##.|....##.|....##.
ה/  |   |#######|#######|.....##|##...##|##...##|##...##|##...##
ו/  |   |###|###|.##|.##|.##|.##|.##
ז/  |   |####|####|.##.|.##.|.##.|.##.|.##.
ח/  |   |#######|#######|##...##|##...##|##...##|##...##|##...##
ט/  |   |##.####|##..###|##...##|##...##|##...##|#######|######.
י/  |   |###|###|.##|.##
כ/  |   |######.|#######|.....##|.....##|.....##|#######|######.
ל/##.....|##.....|#######|#######|.....##|....##.|...##..|..##...|..##...
מ/  |   |##.####|#######|.###.##|##...##|##...##|##...##|##.####
ם/  |   |#######|#######|##...##|##...##|##...##|#######|#######
נ/  |   |.####|.####|...##|...##|...##|#####|#####
ן/  |   |###|###|.##|.##|.##|.##|.##|.##|.##|.##
ס/  |   |#######|#######|.##..##|.##..##|.##..##|..####.|...##..
ע/  |   |##...##|##...##|.##..##|.##.##.|..####.|..###..|#####..
פ/  |   |#######|#######|##...##|####.##|.....##|#######|#######
ף/  |   |#######|#######|##...##|####.##|.....##|.....##|.....##|.....##|.....##|.....##
צ/  |   |##..###|##...##|.##.##.|..####.|....##.|#######|#######
ק/  |   |#######|#######|.....##|##...##|##..##.|##..##.|##.##..|##.....|##.....|##.....
ר/  |   |######.|#######|.....##|.....##|.....##|.....##|.....##
ש/  |   |##.#.##|##.#.##|##.#.##|##.#.##|##.###.|#####..|####...
ת/  |   |#######|#######|.##..##|.##..##|.##..##|.##..##|###..##
`.trim().split('\n').map((line) => { const [letter, drawing] = line.split('/'); return [letter, drawing.split('|').map((row) => [...row.trim()].map((c) => c === '#'))]; }));
/** One letter, whole or read from a stone, on 8 by 8 places of its own box, with its shape in the line: how wide it is, where it begins and where it ends. A line is 1 high. */
const formOf = (isInk, [x0, x1], [y0, y1], [top, base]) => {
  const N = 8, M = 4;
  const ink = Array.from({ length: N * N }, (_, i) => { let n = 0; for (let k = 0; k < M * M; k++) if (isInk(x0 + ((i % N) + (k % M + 0.5) / M) * (x1 - x0) / N, y0 + (Math.floor(i / N) + (Math.floor(k / M) + 0.5) / M) * (y1 - y0) / N)) n++; return n / (M * M); });
  const tall = base - top;
  return { ink, wide: (x1 - x0) / tall, from: (y0 - top) / tall, to: (y1 - top) / tall };
};
const LETTER_FORMS = Object.fromEntries(Object.entries(LETTERS).map(([letter, rows]) => {
  const inked = rows.flatMap((row, y) => row.flatMap((on, x) => (on ? [[x, y]] : [])));
  const [xs, ys] = [0, 1].map((k) => inked.map((p) => p[k]));
  return [letter, formOf((x, y) => !!rows[Math.floor(y)]?.[Math.floor(x)], [Math.min(...xs), Math.max(...xs) + 1], [Math.min(...ys), Math.max(...ys) + 1], [2, 9])];
}));
const unlike = (a, b) => a.ink.reduce((sum, v, i) => sum + Math.abs(v - b.ink[i]), 0) / a.ink.length + 0.35 * Math.abs(a.wide - b.wide) + 0.5 * (Math.abs(a.from - b.from) + Math.abs(a.to - b.to));

/** The colours and the metal that are baked for one part of a person. */
const paintOf = async (name, tier, part) => {
  const root = freshOf(name, tier);
  root.updateMatrixWorld(true);
  const mesh = skinsOf(root).find((m) => partOf(m) === part);
  const { gltf, imageOf } = readGlb(`public/models/${tier}/${name}.glb`);
  const pbr = gltf.materials.find((m) => m.name === mesh.material.name).pbrMetallicRoughness;
  const [colour, packed] = await Promise.all([pbr.baseColorTexture, pbr.metallicRoughnessTexture].map((info) => pixelsOf(imageOf(info))));
  const { index, attributes: { uv } } = mesh.geometry;
  mesh.material.map.updateMatrix();
  const { matrix } = mesh.material.map;
  /** The three corners of a triangle in the picture, from 0 to 1. */
  const cornersIn = (ids) => ids.map((i) => new THREE.Vector2().fromBufferAttribute(uv, i).applyMatrix3(matrix));
  const texel = (image, u, v) => 3 * (Math.min(image.height - 1, Math.max(0, Math.floor(v * image.height))) * image.width + Math.min(image.width - 1, Math.max(0, Math.floor(u * image.width))));
  return { root, mesh, index, colour, packed, cornersIn, texel };
};

/** The stones as one sees them who looks straight at each, upright: its place, and the lines of letters on it. `linesOf(true)` reads the picture in a mirror. */
const stonesOf = async (tier) => {
  const { mesh, colour, cornersIn, texel } = await paintOf(GADOL, tier, 'gems');
  const all = trianglesOf(mesh);
  return piecesOf(mesh).map((piece) => {
    const own = all.filter(({ corners }) => corners.every((c) => c.distanceTo(piece) <= piece.size / 2 + 0.001));
    const normal = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    for (const { corners: [p, q, r] } of own) normal.add(a.subVectors(q, p).cross(b.subVectors(r, p)));
    normal.normalize();
    // Its upright: that edge of the smallest box round it which points up most.
    const flat = [new THREE.Vector3(0, 1, -1).addScaledVector(normal, normal.z - normal.y).normalize()];
    flat.push(new THREE.Vector3().crossVectors(flat[0], normal));
    let [least, up] = [Infinity, null];
    for (let k = -45; k < 45; k++) {
      const [s, c] = [Math.sin((k * Math.PI) / 180), Math.cos((k * Math.PI) / 180)];
      const axis = flat[0].clone().multiplyScalar(c).addScaledVector(flat[1], s);
      const side = new THREE.Vector3().crossVectors(axis, normal);
      const spans = [axis, side].map((d) => { const along = own.flatMap(({ corners }) => corners.map((p) => p.dot(d))); return Math.max(...along) - Math.min(...along); });
      if (spans[0] * spans[1] < least) [least, up] = [spans[0] * spans[1], axis];
    }
    const right = new THREE.Vector3().crossVectors(up, normal);
    const [cell, W, H] = [0.0002, 280, 260];
    const grid = new Float32Array(W * H).fill(NaN);
    for (const { corners, ids } of own) {
      const [p, q, r] = corners.map((v) => { a.subVectors(v, piece); return [a.dot(right) / cell + W / 2, H / 2 - a.dot(up) / cell]; });
      const area = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
      if (area >= 0) continue;
      const uv = cornersIn(ids);
      for (let y = Math.max(0, Math.floor(Math.min(p[1], q[1], r[1]))); y < Math.min(H, Math.max(p[1], q[1], r[1])); y++) for (let x = Math.max(0, Math.floor(Math.min(p[0], q[0], r[0]))); x < Math.min(W, Math.max(p[0], q[0], r[0])); x++) {
        const w0 = ((q[0] - x) * (r[1] - y) - (r[0] - x) * (q[1] - y)) / area;
        const w1 = ((r[0] - x) * (p[1] - y) - (p[0] - x) * (r[1] - y)) / area;
        if (w0 < 0 || w1 < 0 || w0 + w1 > 1) continue;
        const [u, v] = ['x', 'y'].map((k) => uv[0][k] * w0 + uv[1][k] * w1 + uv[2][k] * (1 - w0 - w1));
        grid[y * W + x] = luminance(colour.rgb, texel(colour, u, v)) ** 0.4;
      }
    }
    const seen = [...grid].filter((v) => !Number.isNaN(v)).sort((x, y) => x - y);
    const at01 = (q) => seen[Math.floor(q * (seen.length - 1))];
    const mid = at01(0.5);
    const far = Math.abs(at01(0.01) - mid) > Math.abs(at01(0.99) - mid) ? at01(0.01) : at01(0.99);
    const ink = Uint8Array.from(grid, (v) => ((v - mid) / (far - mid) > 0.5 ? 1 : 0));
    return { piece, contrast: Math.abs(far - mid), linesOf: (mirrored = false) => linesIn(mirrored ? ink.map((_, i) => ink[i - (i % W) + W - 1 - (i % W)]) : ink, W, H) };
  });
};
/** The letters of a picture, from the upper line down and from right to left. */
const linesIn = (ink, W, H) => {
  const seen = new Uint8Array(ink.length);
  let blobs = [];
  for (let i = 0; i < ink.length; i++) if (ink[i] && !seen[i]) {
    const blob = { x0: W, x1: 0, y0: H, y1: 0, cells: 0 };
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const c = stack.pop(), x = c % W, y = Math.floor(c / W);
      blob.cells++;
      blob.x0 = Math.min(blob.x0, x); blob.x1 = Math.max(blob.x1, x + 1); blob.y0 = Math.min(blob.y0, y); blob.y1 = Math.max(blob.y1, y + 1);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = c + dx + dy * W; if (x + dx >= 0 && x + dx < W && n >= 0 && n < ink.length && ink[n] && !seen[n]) { seen[n] = 1; stack.push(n); } }
    }
    if (blob.cells > 24) blobs.push(blob);
  }
  // Two strokes of one letter, as in ה and ק: one stands within the other.
  for (let again = true; again;) {
    again = false;
    for (const a of blobs) for (const b of blobs) {
      if (again || a === b) continue;
      const shared = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
      const beside = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      if (shared > 0.6 * Math.min(a.x1 - a.x0, b.x1 - b.x0) && beside > 0.4 * Math.min(a.y1 - a.y0, b.y1 - b.y0)) { Object.assign(a, { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1), cells: a.cells + b.cells }); blobs = blobs.filter((c) => c !== b); again = true; }
    }
  }
  // The letters of one line begin at one height. Only a ל begins higher, by less than a third of a letter.
  const talls = blobs.map((b) => b.y1 - b.y0).sort((a, b) => a - b);
  const step = 0.45 * talls[Math.floor(talls.length / 2)];
  const lines = [];
  for (const blob of blobs.sort((a, b) => a.y0 - b.y0)) {
    const line = lines.at(-1);
    if (line && blob.y0 - line.last < step) { line.letters.push(blob); line.last = blob.y0; } else lines.push({ y0: blob.y0, last: blob.y0, letters: [blob] });
  }
  return lines.sort((a, b) => a.y0 - b.y0).map(({ letters }) => {
    const middleOf = (list) => list.sort((a, b) => a - b)[Math.floor((list.length - 1) / 2)];
    const top = middleOf(letters.map((l) => l.y0)), base = middleOf(letters.filter((l) => l.y1 - top > 0.75 * (middleOf(letters.map((k) => k.y1)) - top)).map((l) => l.y1));
    return letters.sort((a, b) => b.x1 - a.x1).map((l) => formOf((x, y) => !!ink[Math.floor(y) * W + Math.floor(x)], [l.x0, l.x1], [l.y0, l.y1], [top, base]));
  });
};
const TRIBES = ['ראובן', 'שמעון', 'לוי', 'יהודה', 'דן', 'נפתלי', 'גד', 'אשר', 'יששכר', 'זבולן', 'יוסף', 'בנימין'];
/** Shemos 28:10, Sotah 36a: the names on the two stones of the shoulders, twenty-five letters on each. */
const SHOULDER = { right: ['ראובן', 'לוי', 'יששכר', 'נפתלי', 'גד', 'יהוסף'], left: ['שמעון', 'יהודה', 'זבולן', 'דן', 'אשר', 'בנימן'] };
/** Klei HaMikdash 9:7: the Fathers stand above Reuven and the tribes of Y-ah below Binyamin, so that every letter is there (Yoma 73b). */
const ABOVE = ['אברהם יצחק', 'ויעקב'], BELOW = 'שבטי יה';
const ALL_WORDS = [...new Set([...TRIBES, ...SHOULDER.right, ...SHOULDER.left, ...ABOVE, BELOW])].map((words) => words.replaceAll(' ', ''));
/** What a line says: that one of all the names which its letters are most like, and how much they differ from it. */
const readLine = (letters) => ALL_WORDS.filter((word) => word.length === letters.length).map((word) => ({ word, off: letters.reduce((sum, l, i) => sum + unlike(l, LETTER_FORMS[word[i]]), 0) / letters.length })).sort((a, b) => a.off - b.off)[0] ?? { word: `${letters.length} letters`, off: Infinity };
await check('garments: Shemos 28:9-21, Klei HaMikdash 9:7-9: the names stand on all twelve stones and on both shoulders, and can be read', async () => {
  // This reads the picture that is delivered. The letters to compare with are drawn above by hand, not taken from the script that cuts them.
  assert.ok([SHOULDER.right, SHOULDER.left].every((names) => names.join('').length === 25), 'twenty-five letters on each shoulder (Sotah 36a)');
  const notes = [];
  for (const tier of TIERS) {
    const stones = await stonesOf(tier);
    assert.equal(stones.length, 14);
    let [letters, farthest] = [0, 0];
    for (const { piece, contrast, linesOf } of stones) {
      let names;
      if (piece.y > 1.4) names = piece.x < 0 ? SHOULDER.right : SHOULDER.left;
      else {
        // He looks at us, so the first stone of a row, at the right hand of a reader, lies at his left.
        const i = 3 * Math.round((1.367 - piece.y) / 0.0555) + Math.round((0.073 - piece.x) / 0.073);
        names = i === 0 ? [...ABOVE, TRIBES[0]] : i === 11 ? [TRIBES[11], BELOW] : [TRIBES[i]];
      }
      const lines = linesOf();
      const read = lines.map(readLine);
      const where = `${tier}: the stone of ${names.join(' / ')}`;
      assert.deepEqual(read.map(({ word }) => word), names.map((name) => name.replaceAll(' ', '')), where);
      for (const [k, { off }] of read.entries()) { farthest = Math.max(farthest, off); assert.ok(off < 0.45, `${where}: line ${k + 1} is not clear (${off.toFixed(2)})`); }
      assert.ok(contrast > 0.25, `${where}: the letters hardly differ from the stone (${contrast.toFixed(2)})`);
      // In a mirror the same lines are no longer letters.
      const turned = linesOf(true).map((line, k) => (line.length === lines[k]?.length ? line.reduce((sum, l, n) => sum + unlike(l, LETTER_FORMS[names[k].replaceAll(' ', '')[n]]), 0) / line.length : Infinity));
      assert.ok(Math.min(...turned) > 1.5 * Math.max(...read.map(({ off }) => off)), `${where}: it reads as well in a mirror`);
      letters += lines.reduce((sum, line) => sum + line.length, 0);
    }
    assert.equal(letters, 50 + [...TRIBES, ...ABOVE, BELOW].join('').replaceAll(' ', '').length);
    notes.push(`${tier}: ${letters} letters, the least clear line ${farthest.toFixed(2)} from the drawn one`);
  }
  return notes.join('; ');
});
await check("garments: Shemos 28:31, Klei HaMikdash 9:3: the Me'il is all of techeiles, without a thread of gold", async () => {
  const notes = [];
  for (const tier of TIERS) {
    const { mesh, index, colour, packed, cornersIn, texel } = await paintOf(GADOL, tier, 'meil');
    const done = new Set();
    let [metal, green, red] = [0, 0, 0];
    for (let t = 0; t < index.count; t += 3) {
      const [p, q, r] = cornersIn([0, 1, 2].map((k) => index.getX(t + k))).map((v) => [v.x * colour.width, v.y * colour.height]);
      const area = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
      if (Math.abs(area) < 1e-6) continue;
      // Every place of the picture whose middle lies in this triangle.
      for (let y = Math.floor(Math.min(p[1], q[1], r[1])); y <= Math.max(p[1], q[1], r[1]); y++) for (let x = Math.floor(Math.min(p[0], q[0], r[0])); x <= Math.max(p[0], q[0], r[0]); x++) {
        const [u, v] = [x + 0.5, y + 0.5];
        const w0 = ((q[0] - u) * (r[1] - v) - (r[0] - u) * (q[1] - v)) / area;
        const w1 = ((r[0] - u) * (p[1] - v) - (p[0] - u) * (r[1] - v)) / area;
        const i = y * colour.width + x;
        if (w0 < 0 || w1 < 0 || w0 + w1 > 1 || done.has(i)) continue;
        done.add(i);
        const [cr, cg, cb] = [0, 1, 2].map((k) => linearOf(colour.rgb[3 * i + k]));
        metal = Math.max(metal, packed.rgb[texel(packed, u / colour.width, v / colour.height) + 2] / 255);
        green = Math.max(green, cg / cb);
        red = Math.max(red, cr / cb);
      }
    }
    assert.ok(done.size > (tier === 'hd' ? 90000 : 22000), `${tier}: only ${done.size} places of the Me'il`);
    assert.ok(mesh.material.color.getHex() === 0xffffff, 'the picture alone gives the colour');
    // Gold is 1. At the very edge of its field the picture mixes in a trace of the next one.
    assert.ok(metal < 0.15, `${tier}: metal ${metal.toFixed(2)} in the cloth of the Me'il`);
    assert.ok(red < 0.35 && green < 0.6, `${tier}: a place that is not blue: red ${red.toFixed(2)} and green ${green.toFixed(2)} of the blue`);
    notes.push(`${tier}: ${done.size} places, metal ${metal.toFixed(2)}, red at most ${red.toFixed(2)} and green ${green.toFixed(2)} of the blue`);
  }
  return notes.join('; ');
});

await check('garments: hands that hang down stay beside the garment, at rest and in a walk', () => {
  let nearest = Infinity;
  const [ray, hit, normal, edge] = [new THREE.Ray(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const tier of TIERS) for (const name of PEOPLE) {
    const root = freshOf(name, tier);
    const gait = createHumanGait(root, { phase: 3 });
    const mesh = Object.fromEntries(skinsOf(root).map((m) => [partOf(m), m]));
    for (const [pose, how] of IN_POSES.slice(0, 3)) inPose(root, gait, how, () => {
      const names = boneNamesOf(mesh.skin);
      const hands = pointsOf(mesh.skin).filter((_, i) => /^hand/.test(names[i]));
      assert.ok(hands.length > 100, `${tier}/${name}: ${hands.length} points of the hands`);
      const cloth = ['cloth', 'meil', 'trim', 'mantle'].filter((part) => mesh[part]).flatMap((part) => { const of = boneNamesOf(mesh[part]); return trianglesOf(mesh[part]).filter(({ ids }) => ids.every((i) => /^(?!hand|forearm|upperArm|shoulder)/.test(of[i]))); });
      for (const p of hands) {
        const side = Math.sign(p.x);
        ray.origin.copy(p);
        ray.direction.set(side, 0, 0);
        // Who looks outward from a point in the cloth looks at the back of the next triangle.
        let [first, inside] = [0.1, false];
        for (const { corners: [a, b, c], box } of cloth) {
          if (p.y < box.min.y || p.y > box.max.y || p.z < box.min.z || p.z > box.max.z || (side > 0 ? box.max.x < p.x : box.min.x > p.x)) continue;
          if (!ray.intersectTriangle(a, b, c, false, hit) || hit.distanceTo(p) >= first) continue;
          first = hit.distanceTo(p);
          inside = normal.subVectors(b, a).cross(edge.subVectors(c, a)).x * side > 0;
        }
        assert.ok(!inside, `${tier}/${name} ${pose}: a hand is ${mm(first)} mm in the garment at ${p.toArray().map((x) => x.toFixed(2)).join(', ')}`);
        nearest = Math.min(nearest, Math.abs(p.x));
      }
    }, how.speed ? 20 : 1);
  }
  return `the hands are never closer than ${mm(nearest)} mm to the middle of the body`;
});

await check('garments: the parts of the eight garments of the Kohen Gadol, and tzitzis on the four corners of the mantles', async () => {
  const master = JSON.stringify(readGlb(`assets-src/models/${GADOL}.glb`).gltf.meshes.map((m) => m.name));
  for (const part of ['meil', 'gems', 'trim', 'cloth', 'hair']) assert.match(master, new RegExp(`_${part}\\b`), `no ${part}`);
  for (const tier of TIERS) {
    const root = freshOf(GADOL, tier);
    root.updateMatrixWorld(true);
    const part = (name) => skinsOf(root).find((m) => partOf(m) === name);
    // Twelve stones on the Choshen, in four rows of three, and the two of the shoulders (Shemos 28:9-20): count the closed pieces.
    const pieces = piecesOf(part('gems'));
    assert.equal(pieces.length, 14, `${tier}: ${pieces.length} stones`);
    const [choshen, shoulders] = [pieces.filter((p) => p.y < 1.4), pieces.filter((p) => p.y >= 1.4)];
    assert.equal(choshen.length, 12);
    assert.ok(choshen.every((p) => p.z > 0.05), 'the Choshen lies on his heart');
    // Each stone has a place of its own in a grid: four heights and three columns that are far apart, and one stone where each two of them meet.
    const levelsOf = (key) => {
      const levels = [];
      for (const v of choshen.map((p) => p[key]).sort((a, b) => b - a)) { const last = levels.at(-1); if (last && last[0] - v < 0.012) last.push(v); else levels.push([v]); }
      for (const [k, level] of levels.entries()) {
        assert.ok(level[0] - level.at(-1) < 0.003, `${tier}: the stones of ${key} ${level[0].toFixed(3)} m do not stand in one line`);
        if (k) assert.ok(levels[k - 1].at(-1) - level[0] > 0.045, `${tier}: two lines of stones are only ${mm(levels[k - 1].at(-1) - level[0])} mm apart in ${key}`);
      }
      return levels.map((level) => level.reduce((a, b) => a + b) / level.length);
    };
    const [rows, columns] = [levelsOf('y'), levelsOf('x')];
    assert.deepEqual([rows.length, columns.length], [4, 3], `${tier}: rows and columns of the Choshen`);
    const nearest = (levels, v) => levels.reduce((best, l, k) => (Math.abs(l - v) < Math.abs(levels[best] - v) ? k : best), 0);
    assert.deepEqual(choshen.map((p) => 3 * nearest(rows, p.y) + nearest(columns, p.x)).sort((a, b) => a - b), Array.from({ length: 12 }, (_, k) => k), `${tier}: one stone in each place of the four rows of three`);
    assert.ok(shoulders.length === 2 && Math.sign(shoulders[0].x) !== Math.sign(shoulders[1].x), 'one shoham on each shoulder');
    // The Me'il ends well above the Kesones, with its bells and rimonim at the hem.
    const low = Math.min(...pointsOf(part('meil')).map((p) => p.y));
    assert.ok(low > 0.3 && low < 0.6, `${tier}: the Me'il ends at ${low.toFixed(2)} m`);
    // Zevachim 88b, Klei HaMikdash 9:4: seventy-two bells of gold and seventy-two pomegranates of wool, one after the other all round the hem.
    const { index, packed, cornersIn, texel } = await paintOf(GADOL, tier, 'trim');
    const trim = part('trim');
    const metalOf = new Map();
    const small = piecesOf(trim).filter((p) => Math.abs(p.y - low) < 0.05 && p.size < 0.05);
    const points = pointsOf(trim);
    for (let t = 0; t < index.count; t += 3) {
      const ids = [0, 1, 2].map((k) => index.getX(t + k));
      if (Math.abs(points[ids[0]].y - low) > 0.06) continue;
      const own = small.find((p) => p.distanceTo(points[ids[0]]) <= p.size / 2 + 1e-4 && ids.every((i) => p.distanceTo(points[i]) <= p.size / 2 + 1e-4));
      if (!own) continue;
      const [a, b, c] = cornersIn(ids);
      if (!metalOf.has(own)) metalOf.set(own, []);
      metalOf.get(own).push(packed.rgb[texel(packed, (a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3) + 2] / 255);
    }
    const round = [...metalOf].sort(([p], [q]) => Math.atan2(p.x, p.z) - Math.atan2(q.x, q.z)).map(([, metal]) => metal.sort((x, y) => x - y)[metal.length >> 1] > 0.5);
    assert.deepEqual([small.length, round.length, round.filter(Boolean).length], [144, 144, 72], `${tier}: ornaments at the hem, and bells among them`);
    assert.ok(round.every((bell, k) => bell !== round[(k + 1) % round.length]), `${tier}: two bells or two pomegranates hang side by side`);
    assert.ok(Math.max(...pointsOf(part('trim')).filter((p) => p.z > 0.08).map((p) => p.y)) > 1.65, `${tier}: no Tzitz on the forehead`);
    if (tier === 'hd') {
      const baked = await bakedOf(GADOL, tier);
      assert.ok(baked.gems.rough.mid < 0.35, 'the stones are polished');
    }
  }
  for (const name of [LEVI, MAN]) for (const tier of TIERS) {
    const root = freshOf(name, tier);
    root.updateMatrixWorld(true);
    const low = pointsOf(skinsOf(root).find((m) => partOf(m) === 'trim')).filter((p) => p.y < 0.4);
    const corners = new Set(low.map((p) => `${p.x > 0 ? 'left' : 'right'} ${p.z > 0 ? 'before' : 'behind'}`));
    assert.equal(corners.size, 4, `${tier}/${name}: tzitzis on ${[...corners].join(', ')} (Bamidbar 15:38, Devarim 22:12)`);
  }
});

// ---------------------------------------------------------------------------
console.log('3. Gait');
// ---------------------------------------------------------------------------

await check('gait: a planted foot neither sinks nor slides, on the level and on a slope, at every pace of a walk', () => {
  let worst = { sink: 0, air: 0, slip: 0 };
  const p = new THREE.Vector3();
  for (const name of PEOPLE) {
    const root = freshOf(name);
    root.updateMatrixWorld(true);
    const roll = name === WOMAN ? 0.1 : 1;
    const soles = { L: [], R: [] };
    for (const mesh of skinsOf(root).filter((m) => /skin|stocking/.test(partOf(m)))) {
      const names = boneNamesOf(mesh);
      pointsOf(mesh).forEach((q, i) => { if (q.y < 0.03 && /^foot/.test(names[i])) soles[names[i].at(-1)].push([mesh, i]); });
    }
    assert.ok(SIDES.every((s) => soles[s].length > 8));
    for (const [speed, slope] of [[0.4, 0], [0.8, 0], [1.2, 0], [0.8, 0.28], [0.6, -0.28]]) {
      const gait = createHumanGait(root, { phase: 3, roll, ...(slope ? { ground: (_x, z) => z * slope } : {}) });
      const flat = Math.cos(Math.atan(slope));
      const was = new Map();
      let z = 0;
      const steps = { L: 0, R: 0 };
      const down = { L: true, R: true };
      for (let f = 0; f < 270; f++) {
        const now = f < 180 ? speed : 0;
        gait.update(f / 60, 1 / 60, now);
        z += now / 60;
        root.updateMatrixWorld(true);
        const seen = new Set();
        let low = Infinity;
        for (const s of SIDES) {
          let own = Infinity;
          for (const [mesh, i] of soles[s]) {
            if (!seen.has(mesh)) { mesh.skeleton.update(); seen.add(mesh); }
            mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
            const h = (p.y - p.z * slope) * flat;
            own = Math.min(own, h);
            const key = `${mesh.uuid}${i}`;
            const before = was.get(key);
            if (h > 1e-4) { was.delete(key); continue; }
            if (before) worst.slip = Math.max(worst.slip, Math.hypot(p.x - before[0], p.z + z - before[1]));
            was.set(key, [p.x, p.z + z]);
          }
          low = Math.min(low, own);
          worst.sink = Math.max(worst.sink, -own);
          if (own > 0.008 && down[s]) { steps[s]++; down[s] = false; } else if (own < 0.001) down[s] = true;
        }
        worst.air = Math.max(worst.air, low);
      }
      assert.ok(steps.L >= 2 && steps.R >= 2 && Math.abs(steps.L - steps.R) <= 1, `${name} at ${speed} m/s lifts the left foot ${steps.L} times and the right one ${steps.R} times`);
      assert.ok(worst.sink < 0.001 && worst.air < 0.001, `${name}, ${speed} m/s, slope ${slope}: a foot is ${mm(worst.sink)} mm in the ground or ${mm(worst.air)} mm above it`);
      // At 1.2 m/s the body goes 20 mm in a frame.
      assert.ok(worst.slip < 0.0015, `${name}, ${speed} m/s, slope ${slope}: a planted foot slides ${mm(worst.slip)} mm in a frame`);
      gait.reset();
    }
  }
  return `at most ${mm(worst.sink)} mm in the ground, ${mm(worst.air)} mm above it, ${mm(worst.slip)} mm of slip in a frame`;
});

await check('gait: legs and arms swing in turn, knees bend the right way, and nobody sinks down even when his root races', () => {
  for (const name of PEOPLE) {
    const root = freshOf(name);
    const gait = createHumanGait(root, { phase: 1, ...(name === WOMAN ? { roll: 0.1 } : {}) });
    root.updateMatrixWorld(true);
    const bones = bonesOf(root);
    const rest = at(bones.pelvis).y;
    let [low, knee, back] = [Infinity, 0, 0];
    const sway = [0, 0, 0];
    for (let f = 0; f < 240; f++) {
      gait.update(f / 60, 1 / 60, 1.1);
      root.updateMatrixWorld(true);
      if (f < 60) continue;
      const [fl, fr, hl, hr] = ['footL', 'footR', 'handL', 'handR'].map((b) => at(bones[b]).z);
      // The arm goes with the leg of the other side.
      sway[0] += (fl - fr) * (hr - hl); sway[1] += (fl - fr) ** 2; sway[2] += (hr - hl) ** 2;
      low = Math.min(low, at(bones.pelvis).y);
      for (const s of SIDES) {
        const [hip, joint, ankle] = [`thigh${s}`, `shin${s}`, `foot${s}`].map((b) => at(bones[b]));
        const line = ankle.clone().sub(hip);
        const bend = joint.sub(hip).cross(line).length() / line.length();
        knee = Math.max(knee, bend);
        const mid = hip.clone().add(ankle).multiplyScalar(0.5);
        back = Math.min(back, at(bones[`shin${s}`]).z - mid.z);
      }
    }
    const together = sway[0] / Math.sqrt(sway[1] * sway[2]);
    assert.ok(together > 0.85 && sway[2] / 180 > 0.05 ** 2, `${name}: the arms do not swing against the legs (${together.toFixed(2)}, ${mm(Math.sqrt(sway[2] / 180))} mm)`);
    assert.ok(low > rest * 0.9, `${name}: the hips come down to ${low.toFixed(2)} of ${rest.toFixed(2)} m`);
    assert.ok(knee > 0.05 && back > -0.05, `${name}: a knee bends ${mm(knee)} mm, and ${mm(-back)} mm backwards`);
    gait.reset();
    // Some scenes move a root faster than anyone walks.
    for (let f = 0; f < 240; f++) { gait.update(f / 60, 1 / 60, 2.6); root.updateMatrixWorld(true); assert.ok(at(bones.pelvis).y > rest * 0.87, `${name}: at 2.6 m/s the hips sink to ${at(bones.pelvis).y.toFixed(2)} m`); }
  }
});

await check('gait: the hands reach their places, and each mode has its own pose', () => {
  const palm = (root, side) => { const bones = bonesOf(root); const hand = at(bones[`hand${side}`]); return hand; };
  let far = 0;
  for (const name of PEOPLE) {
    const root = freshOf(name);
    const gait = createHumanGait(root, { phase: 1 });
    const bones = bonesOf(root);
    const settle = (mode, seconds = 2) => { for (let f = 0; f < seconds * 30; f++) gait.update(f / 30, 1 / 30, 0, mode); root.updateMatrixWorld(true); };
    // With `wrist` the bone itself comes to the place.
    for (const [x, y, z] of [[0.2, 1.05, 0.4], [0.1, 1.35, 0.42], [0.25, 0.95, 0.3]]) {
      gait.reach('left', new THREE.Vector3(x, y, z), 'wrist');
      gait.reach('right', new THREE.Vector3(-x, y, z), 'wrist');
      settle('idle');
      far = Math.max(far, palm(root, 'L').distanceTo(new THREE.Vector3(x, y, z)), palm(root, 'R').distanceTo(new THREE.Vector3(-x, y, z)));
    }
    assert.ok(far < 0.003, `${name}: a wrist ends ${mm(far)} mm from its place`);
    // The skin of the palm lies at the place, whichever way it turns.
    const skin = skinsOf(root).find((m) => partOf(m) === 'skin');
    for (const way of ['down', 'up', 'in', 'cup']) {
      const place = new THREE.Vector3(0.14, 1.05, 0.4);
      gait.reach('left', place, way);
      settle('idle');
      const gap = Math.min(...pointsOf(skin).map((p) => p.distanceTo(place)));
      assert.ok(gap < 0.016, `${name}: the palm that turns ${way} is ${mm(gap)} mm from its place`);
    }
    gait.reach('left', null);
    gait.reach('right', null);
    settle('idle', 3);
    const rest = { hand: palm(root, 'L'), head: at(bones.head), chest: bones.chest.getWorldQuaternion(new THREE.Quaternion()) };
    assert.ok(rest.hand.y < 0.95 * at(bones.pelvis).y, `${name}: the arms hang when there is nothing to do`);
    settle('semichah', 3);
    for (const s of SIDES) { const h = palm(root, s); assert.ok(h.z > 0.3 && h.y > 0.7 && h.y < 1.15 && Math.abs(h.x) < 0.2, `${name}: hands of Semichah at ${h.toArray().map((v) => v.toFixed(2))}`); }
    settle('avodah_hold', 3);
    for (const s of SIDES) { const h = palm(root, s); assert.ok(h.z > 0.2 && h.y > 1, `${name}: hands of the Avodah at ${h.toArray().map((v) => v.toFixed(2))}`); }
    settle('prayer_bow', 3);
    const bow = bones.chest.getWorldQuaternion(new THREE.Quaternion()).angleTo(rest.chest);
    assert.ok(bow > 0.25 && bow < 0.8, `${name}: bows by ${((bow * 180) / Math.PI).toFixed(0)}°`);
    assert.ok(at(bones.head).y > 1.1, 'a slight bow, not to the ground');
  }
  return `wrists within ${mm(far)} mm`;
});

await check('gait: people breathe, look about and shift their weight, each in his own time, and a still clock gives a still picture', () => {
  const [a, b] = [freshOf(LAVAN), freshOf(LAVAN)];
  const gaits = [a, b].map((root, i) => createHumanGait(root, { phase: i * 7.3 }));
  const state = (root) => Object.values(bonesOf(root)).flatMap((o) => [...o.quaternion.toArray(), ...o.position.toArray()]);
  for (let f = 0; f < 120; f++) gaits.forEach((g) => g.update(f / 60, 1 / 60, 0));
  const [one, two] = [state(a), state(b)];
  assert.ok(one.some((v, i) => Math.abs(v - two[i]) > 1e-3), 'two people move as one');
  for (let i = 0; i < 40; i++) gaits[0].update(2, 0, 0);
  const still = state(a);
  for (let i = 0; i < 40; i++) gaits[0].update(2, 0, 0);
  assert.deepEqual(state(a), still, 'he moves while the clock stands');
  let [turn, stir] = [0, 0];
  const bones = bonesOf(a);
  const [head, chest] = [bones.head.getWorldQuaternion(new THREE.Quaternion()), at(bones.chest)];
  for (let f = 0; f < 60 * 25; f++) { gaits[0].update(2 + f / 60, 1 / 60, 0); if (f % 10) continue; a.updateMatrixWorld(true); turn = Math.max(turn, bones.head.getWorldQuaternion(new THREE.Quaternion()).angleTo(head)); stir = Math.max(stir, at(bones.chest).distanceTo(chest)); }
  assert.ok(turn > 0.05 && turn < 0.6, `the head turns by ${turn.toFixed(2)}`);
  assert.ok(stir > 0.001 && stir < 0.04, `the chest moves by ${mm(stir)} mm`);
  // He looks where he is told to.
  gaits[0].look(new THREE.Vector3(0.8, 1.2, 1));
  for (let f = 0; f < 60; f++) gaits[0].update(30 + f / 60, 1 / 60, 0);
  a.updateMatrixWorld(true);
  const face = new THREE.Vector3(0, 0, 1).applyQuaternion(bones.head.getWorldQuaternion(new THREE.Quaternion()).multiply(head.clone().invert()));
  assert.ok(face.x > 0.35 && face.y < -0.1, `the face looks to ${face.toArray().map((v) => v.toFixed(2))}`);
});

await check('gait: no number ever breaks, a model without bones is left alone, and an update makes no objects', async () => {
  assert.equal(createHumanGait(new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()))), null);
  const root = freshOf(LAVAN);
  const gait = createHumanGait(root, { ground: (x, z) => 0.2 * z });
  const bones = Object.values(bonesOf(root));
  const kept = bones.map((o) => [o, o.quaternion, o.position, o.scale]);
  const modes = ['auto', 'idle', 'walk', 'semichah', 'avodah_hold', 'prayer_bow'];
  let clock = 0;
  const wild = (f) => {
    const dt = [0, 1 / 60, 1 / 30, 0.5, 5, 1 / 240][f % 6];
    clock += dt;
    if (f % 11 === 0) gait.reach('left', near.set(Math.sin(f) * 2, 1 + Math.cos(f), Math.sin(f * 3)), ways[f % 5]);
    if (f % 17 === 0) gait.reach('left', null);
    if (f % 13 === 0) gait.look(near.set(Math.sin(f), 1.6 + Math.sin(f * 2), -Math.cos(f)));
    gait.posture(Math.sin(f * 0.1) * 0.4, Math.max(0, Math.sin(f * 0.07)) * 0.9);
    gait.update(clock, dt, (f % 40) / 10, modes[Math.floor(f / 25) % 6]);
  };
  const near = new THREE.Vector3();
  const ways = ['down', 'up', 'in', 'cup', 'wrist'];
  const made = { count: 0 };
  const real = [THREE.Quaternion, THREE.Vector3, THREE.Matrix4].map((type) => [type.prototype, type.prototype.clone]);
  for (const [prototype, clone] of real) prototype.clone = function () { made.count++; return clone.call(this); };
  try { for (let f = 0; f < 600; f++) wild(f); } finally { for (const [prototype, clone] of real) prototype.clone = clone; }
  assert.equal(made.count, 0, `${made.count} clones in 600 frames`);
  for (let f = 0; f < 600; f++) { wild(f); for (const o of bones) assert.ok([...o.quaternion.toArray(), ...o.position.toArray()].every(Number.isFinite), `frame ${f}: ${o.name} is no number`); }
  for (const [o, q, p, s] of kept) assert.ok(o.quaternion === q && o.position === p && o.scale === s);
  // The heap says it as well: between two collections it grows only by loose numbers of 16 bytes, which V8 makes when one function hands a number
  // to another. The middle of many short runs leaves the collections out.
  const measure = (one) => {
    const run = (n) => { for (let f = 0; f < n; f++) one.update(f / 60, 1 / 60, f % 200 > 100 ? 1 : 0); };
    run(20000);
    const from = performance.now();
    const grown = Array.from({ length: 40 }, () => { const before = process.memoryUsage().heapUsed; run(1000); return (process.memoryUsage().heapUsed - before) / 1000; }).sort((a, b) => a - b);
    return { each: (performance.now() - from) / 40000, left: grown[20] };
  };
  // Without `ground` a person is on level ground. On a slope he asks how high it is below each of the fifty points of his soles. By a profile of the
  // heap the bytes come from `placeFoot`, which asks, and from the functions that answer. On the bank about half of them come from `onRamp` below.
  const { korbanGround } = await vite.ssrLoadModule('/src/builders/korbanosStage.ts');
  const { ERA_LAYOUT } = await vite.ssrLoadModule('/src/data/eras.ts');
  const { AMAH } = await vite.ssrLoadModule('/src/data/dimensions.ts');
  /** The ground of the stage about a place on the ramp of the altar. */
  const onRamp = (era, along) => {
    const [h, x0, z0] = [korbanGround(era), (era === 'mishkan' ? ERA_LAYOUT.mishkan.altar[0] : 0) * AMAH, along * AMAH];
    const from = h(x0, z0);
    assert.ok(h(x0, z0 - 0.3) - h(x0, z0 + 0.3) > 0.05, `${era}: no slope at ${along} amos`);
    return (x, z) => h(x0 + x, z0 + z) - from;
  };
  const on = (ground) => measure(createHumanGait(freshOf(LAVAN), { phase: 3, ...(ground ? { ground } : {}) }));
  const all = [['on level ground', on(), 1000], ['on a slope', on((x, z) => 0.1 * x + 0.25 * z), 4000], ['on the Kevesh', on(onRamp('bayis_shlishi', 40)), 4000], ['on the bank of earth', on(onRamp('mishkan', 6)), 7000]];
  for (const [where, { each, left }, most] of all) {
    assert.ok(left < most, `an update ${where} leaves ${left.toFixed(0)} bytes, more than some loose numbers`);
    assert.ok(each < 0.25, `an update ${where} takes ${each.toFixed(3)} ms`);
  }
  return `a person and a frame: ${all.map(([where, { each, left }]) => `${(each * 1000).toFixed(0)} µs and ${left.toFixed(0)} bytes of garbage ${where}`).join(', ')}`;
});
// ---------------------------------------------------------------------------
console.log('4. Loader');
// ---------------------------------------------------------------------------

/** A simple person for the manager: one box, as large as a man. */
const simpleMan = () => { const root = new THREE.Group(); root.add(named('simple', new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.7, 0.3).translate(0, 0.85, 0), new THREE.MeshStandardMaterial()))); return root; };
const sculptOf = (root) => sculptsIn(root)[0];

await check('loader: each person has bones of his own, the dyes stay on the cloth, and nothing in the shared files changes', async () => {
  /** All that a careless user could change in a file that others use too. */
  const stateOf = (root) => {
    const list = [];
    root.traverse((o) => {
      if (o.isBone) list.push(o.name, o.position.toArray(), o.quaternion.toArray(), o.scale.toArray());
      if (!o.isMesh) return;
      const { geometry: g, material: m } = o;
      const sum = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s = (s * 31 + a[i] * 1000) % 1e9; return s; };
      list.push(o.name, o.castShadow, o.receiveShadow, g.uuid, Object.keys(g.attributes), sum(g.attributes.position.data?.array ?? g.attributes.position.array), sum(g.index.array), g.boundingBox?.min.toArray() ?? null, m.uuid, m.side, m.vertexColors, m.color.getHex(), JSON.stringify(m.defines ?? null), m.version);
    });
    return list;
  };
  const before = PEOPLE.map((name) => stateOf(templates[`lite/${name}`]));
  const manager = createSculptedHeroHumanManager({ tintCloth: applySafeClothTint });
  const dyed = { cloth: 0x7a2b30, mantle: 0x3a4f70 };
  const wishes = [{ asset: LAVAN }, { asset: LAVAN }, { asset: MAN, ...dyed }, { asset: MAN }, { asset: LEVI }, { asset: GADOL }, { asset: WOMAN }];
  const roots = wishes.map(simpleMan);
  wishes.forEach((wish, i) => manager.register({ root: roots[i], ...wish }));
  assert.ok(roots.every((r) => !sculptOf(r) && !manager.isRigged(r)) && network.asked.length === PEOPLE.length * 2, 'nothing is asked for before the quality is high');
  manager.setQuality('medium');
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(roots.every((r) => !sculptOf(r)), 'medium keeps the simple people');
  manager.setQuality('high');
  await ready(() => roots.every((r) => manager.isRigged(r)));
  for (let f = 0; f < 90; f++) { roots.forEach((r, i) => { r.position.set(i * 2, 0, f * 0.01 * (i % 3)); }); manager.update(f / 60, 1 / 60); }
  // Each part of a file is packed in units of its own, so it has a skeleton of its own. All of them move with the bones of one person.
  const parts = roots.flatMap(skinsOf);
  assert.equal(new Set(parts.map((m) => m.skeleton)).size, parts.length, 'two people share a skeleton');
  for (const root of roots) { const own = new Set(Object.values(bonesOf(root))); for (const mesh of skinsOf(root)) assert.ok(mesh.skeleton.bones.length === BONES.length && mesh.skeleton.bones.every((b) => own.has(b)), `${mesh.name} hangs on the bones of another`); }
  const bones = roots.map(bonesOf);
  assert.ok(BONES.every((b) => new Set(bones.map((own) => own[b])).size === roots.length), 'two people share a bone');
  assert.ok(roots.every((r) => !r.children[0].visible), 'the simple person stays in view');
  for (let i = 0; i < roots.length; i++) for (const mesh of skinsOf(roots[i])) {
    const wears = i === 2 && /cloth|mantle/.test(partOf(mesh));
    const other = skinsOf(roots[2 === i ? 3 : i]).find((m) => m.name === mesh.name);
    const colors = mesh.geometry.attributes.color;
    assert.equal(Boolean(mesh.material.vertexColors), wears, `${mesh.name} of person ${i}: a dye is on the wrong part`);
    if (wears) {
      const [r, g, b] = [0, 1, 2].map((k) => colors.getComponent(100, k));
      assert.ok(partOf(mesh) === 'cloth' ? r > 1.5 * b : b > 1.2 * r, `${mesh.name}: the dye is ${[r, g, b].map((v) => v.toFixed(2))}`);
      assert.ok(mesh.geometry.attributes.position !== other.geometry.attributes.position && mesh.material !== other.material);
    } else {
      assert.equal(mesh.geometry.attributes.position.data?.array ?? mesh.geometry.attributes.position.array, other.geometry.attributes.position.data?.array ?? other.geometry.attributes.position.array, `${mesh.name}: people of one kind must share their buffers`);
      assert.equal(mesh.material, other.material, `${mesh.name}: the dye of one man must not need a new material for his ${partOf(mesh)}`);
    }
  }
  manager.dispose();
  assert.ok(roots.every((r) => !sculptOf(r) && r.children[0].visible));
  PEOPLE.forEach((name, i) => assert.deepEqual(stateOf(templates[`lite/${name}`]), before[i], `${name}: the shared file was changed`));
});

await check('loader: the bounds hold every vertex in each pose, on the way between two poses, and wherever the hands are led', async () => {
  const p = new THREE.Vector3();
  let [spare, frames] = [Infinity, 0];
  for (const quality of ['high', 'ultra']) {
    const manager = createSculptedHeroHumanManager({ tintCloth: applySafeClothTint });
    const people = PEOPLE.map((asset, i) => { const root = simpleMan(); root.rotation.y = i * 1.1; const pose = heroHumanPose(); manager.register({ root, asset, pose, scale: 1 + i * 0.05 }); return { asset, root, pose }; });
    manager.setQuality(quality);
    await ready(() => people.every(({ root }) => manager.isRigged(root)));
    const boxes = people.map(({ root }) => skinsOf(root).map((m) => [m, m.boundingBox.clone(), m.boundingSphere.clone()]));
    const acts = [
      ['idle', 0, 0, 0], ['auto', 1.1, 0, 0], ['semichah', 0, 0.35, 0], ['avodah_hold', 0, 0, 0.6], ['auto', 0.6, 0, 0], ['prayer_bow', 0, 0, 0], ['idle', 0, 0.15, 0.85], ['auto', 2.5, 0, 0], ['auto', 0, -0.3, 0],
      // The hands go far to the front, up over the head, down to the ground, and across.
      ['idle', 0, 0, 0, [-0.3, 1.2, 0.9], [0.3, 1.2, 0.9]], ['idle', 0, 0, 0, [-0.1, 2.3, 0.1], [0.2, 2.2, 0]], ['idle', 0, 0.1, 0.9, [-0.2, 0.1, 0.9], [0.2, 0.1, 0.9]], ['idle', 0, 0, 0, [0.6, 1.2, 0.2], [-0.6, 1.2, 0.2]], ['idle', 0, 0, 0, [-1.2, 1.4, -0.6], [1.2, 1.4, -0.6]],
    ];
    const each = quality === 'high' ? 14 : 5;
    let clock = 0;
    for (const [mode, speed, lean, bend, right, left] of acts) for (let f = 0; f < 42; f++) {
      clock += 1 / 30;
      for (const { root, pose } of people) {
        Object.assign(pose, { mode, lean, bend, tilt: lean / 2, rightPalm: right ? 'down' : null, leftPalm: left ? 'cup' : null });
        if (right) { pose.right.set(...right); pose.left.set(...left); }
        root.rotation.x = pose.tilt;
        root.rotation.order = 'YXZ';
        root.translateZ(speed / 30);
      }
      manager.update(clock, 1 / 30);
      // The first frames of a change are those on the way.
      if (!(f < 12 ? f % Math.ceil(48 / each) === 1 : f % Math.ceil(120 / each) === 0)) continue;
      frames++;
      people.forEach(({ asset, root }, i) => {
        const sculpt = sculptOf(root);
        root.updateMatrixWorld(true);
        const { worldBounds } = sculpt.userData;
        for (const [mesh, box, sphere] of boxes[i]) {
          mesh.skeleton.update();
          assert.ok(mesh.boundingBox.equals(box) && mesh.boundingSphere.equals(sphere), 'bounds must not be measured again in each frame');
          const n = mesh.geometry.attributes.position.count;
          for (let v = 0; v < n; v += quality === 'high' ? 1 : 3) {
            mesh.getVertexPosition(v, p);
            assert.ok(box.containsPoint(p) && sphere.containsPoint(p), `${asset}, ${mode}, frame ${f}: ${mesh.name} leaves its bounds at ${p.toArray().map((x) => x.toFixed(2))}`);
            p.applyMatrix4(mesh.matrixWorld);
            const own = Math.min(p.x - worldBounds.min.x, worldBounds.max.x - p.x, p.y - worldBounds.min.y, worldBounds.max.y - p.y, p.z - worldBounds.min.z, worldBounds.max.z - p.z);
            assert.ok(own >= 0, `${asset}, ${mode}, frame ${f}: ${mesh.name} leaves the bounds in the world`);
            spare = Math.min(spare, own);
          }
        }
      });
    }
    // The bounds are of a man, not of a house: a person beside the view is not drawn.
    for (const { asset, root } of people) { const size = skinsOf(root)[0].boundingBox.getSize(p); assert.ok(size.x < 2.8 && size.z < 2.8 && size.y < 2.8, `${asset}: bounds of ${size.toArray().map((x) => x.toFixed(2))} m`); }
    manager.dispose();
  }
  return `${frames} moments of 5 people, at least ${mm(spare)} mm of spare room`;
});

await check('loader: high, low and high again while the file still loads: the sculpt comes, stays, and is freed once', async () => {
  const path = `/models/lite/${LEVI}.glb`;
  const asks = () => network.asked.filter((p) => p === path).length;
  const pause = (ms = 25) => new Promise((r) => setTimeout(r, ms));
  // This suite holds the file too. Let go, so that the manager is the only one.
  scope.release(LEVI, 'lite');
  const open = [];
  const hold = () => { network.gate = (p) => (p === path ? new Promise((done) => open.push(done)) : undefined); };
  const make = () => { const manager = createSculptedHeroHumanManager({ tintCloth: applySafeClothTint }); const root = simpleMan(); const leave = manager.register({ root, asset: LEVI }); return { manager, root, leave }; };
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
    // The hold is real: another holder may come and go without a loss.
    const count = asks();
    const other = createHeroAssetScope();
    const shared = await other.load(LEVI, 'lite');
    let freed = 0;
    const parts = new Set(skinsOf(shared).map((m) => m.geometry));
    for (const g of parts) g.addEventListener('dispose', () => freed++);
    other.releaseAll();
    assert.ok(freed === 0 && asks() === count, 'the file was freed below a sculpt in view');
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
    assert.ok(sculptsIn(b.root).length === 0 && b.root.children[0].visible);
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

    // 4. The person leaves, or the scene closes, while the file is on its way.
    for (const end of ['leave', 'dispose']) {
      hold();
      const d = make();
      d.manager.setQuality('high'); await pause(5);
      if (end === 'leave') d.leave(); else d.manager.dispose();
      open.splice(0).forEach((done) => done());
      await pause();
      assert.ok(sculptsIn(d.root).length === 0 && d.root.children[0].visible, `${end}: a sculpt came for one who has gone`);
      d.manager.dispose();
      network.gate = null;
    }
  } finally {
    network.gate = null;
    templates[`lite/${LEVI}`] = await scope.load(LEVI, 'lite');
  }
});

await check('loader: a person walks as fast as his root moves, stands when it stops, ignores a jump, and costs nothing when hidden', async () => {
  const manager = createSculptedHeroHumanManager({ tintCloth: applySafeClothTint });
  const root = simpleMan();
  manager.setQuality('high');
  manager.register({ root, asset: MAN, calm: 1 });
  assert.equal(manager.isRigged(root), false);
  await ready(() => manager.isRigged(root));
  const bones = bonesOf(sculptOf(root));
  const rest = bones.thighL.quaternion.clone();
  let elapsed = 0;
  const run = (frames, move) => { let swing = 0; for (let f = 0; f < frames; f++) { move(f); root.updateMatrixWorld(true); elapsed += 1 / 60; manager.update(elapsed); swing = Math.max(swing, bones.thighL.quaternion.angleTo(rest)); } return swing; };
  assert.ok(run(60, () => {}) < 0.06, 'one who stands does not lift his legs');
  assert.ok(run(120, () => { root.position.z += 1.1 / 60; }) > 0.2, 'the legs of one who walks swing');
  run(120, () => {});
  assert.ok(run(30, () => {}) < 0.06, 'he comes to rest');
  assert.ok(run(60, (f) => { root.rotation.y += 0.05; if (f === 5) root.position.x += 40; }) < 0.1, 'one who turns or is put elsewhere does not run');
  root.visible = false;
  const frozen = Object.values(bones).map((b) => b.quaternion.toArray());
  run(30, () => { root.position.z += 0.02; });
  assert.deepEqual(Object.values(bones).map((b) => b.quaternion.toArray()), frozen, 'a hidden person costs no work');
  manager.dispose();
});

await check('loader: all are barefoot, and sandals for the streets of the city lie under the foot', async () => {
  const manager = createSculptedHeroHumanManager({ tintCloth: applySafeClothTint });
  const [bare, shod] = [simpleMan(), simpleMan()];
  manager.register({ root: bare, asset: MAN });
  manager.register({ root: shod, asset: MAN, sandals: true });
  manager.setQuality('high');
  await ready(() => [bare, shod].every((r) => manager.isRigged(r)));
  manager.update(1, 1 / 60);
  const leather = (root) => { const list = []; root.traverse((o) => { if (o.name === 'sandal') list.push(o); }); return list; };
  assert.equal(leather(bare).length, 0, 'nobody wears a shoe unless he is told to');
  shod.updateMatrixWorld(true);
  const soles = leather(shod);
  assert.ok(soles.length === 6 && SIDES.every((s) => soles.filter((o) => o.parent.name === `foot${s}`).length === 3));
  const low = Math.min(...soles.flatMap(pointsOf).map((p) => p.y));
  const foot = boxOf(shod).min.y;
  assert.ok(Math.abs(low) < 0.004 && foot > 0.008, `the sole is at ${mm(low)} mm and the foot at ${mm(foot)} mm`);
  manager.dispose();
});

await check('loader: dispose() frees every cloned skeleton, material and dyed shape, once', async () => {
  const calls = new Map();
  assert.equal(createHumanGait(freshOf(LAVAN)).dispose, undefined, 'the gait only borrows the bones');
  const manager = createSculptedHeroHumanManager({ tintCloth: applySafeClothTint });
  const roots = PEOPLE.map((asset) => { const root = simpleMan(); manager.register({ root, asset, ...(asset === MAN ? { cloth: 0x886644, mantle: 0x445566, sandals: true } : {}) }); return root; });
  manager.setQuality('high');
  await ready(() => roots.every((r) => manager.isRigged(r)));
  manager.update(0.5, 1 / 60);
  const [freed, own] = [new Map(), new Set()];
  for (const root of roots) root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.name === 'simple') return;
    if (mesh.isSkinnedMesh) {
      const { skeleton } = mesh;
      skeleton.computeBoneTexture();
      if (!calls.has(skeleton)) {
        const free = skeleton.dispose.bind(skeleton);
        calls.set(skeleton, 0);
        skeleton.dispose = () => { calls.set(skeleton, calls.get(skeleton) + 1); free(); };
      }
      assert.equal(mesh.onBeforeRender, THREE.Object3D.prototype.onBeforeRender, 'nothing is freed while a frame is drawn');
      assert.ok(mesh.boundingSphere?.radius > 0.05);
    }
    assert.equal(mesh.material.side, THREE.FrontSide);
    assert.equal(mesh.material.defines?.TB_NO_POINT_LIGHTS, '', `${mesh.name} must not be lit by every point light`);
    assert.ok(mesh.castShadow && mesh.receiveShadow);
    own.add(mesh.material);
    if (mesh.name === 'sandal' || mesh.material.vertexColors) own.add(mesh.geometry);
  });
  for (const thing of own) { freed.set(thing, 0); thing.addEventListener('dispose', () => freed.set(thing, freed.get(thing) + 1)); }
  manager.dispose();
  manager.dispose();
  assert.equal(calls.size, PEOPLE.reduce((n, name) => n + skinsOf(templates[`lite/${name}`]).length, 0));
  for (const [skeleton, n] of calls) assert.ok(n === 1 && skeleton.boneTexture === null, `a skeleton was freed ${n} times`);
  for (const [thing, n] of freed) assert.equal(n, 1, `${thing.name || thing.type} was freed ${n} times`);
  assert.ok(roots.every((r) => !sculptOf(r) && r.children[0].visible));
  return `${calls.size} skeletons, ${own.size} materials and shapes`;
});

// ---------------------------------------------------------------------------
console.log('5. Scenes');
// ---------------------------------------------------------------------------

const ERAS = ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_shlishi'];
/** The stages of the service of the day and of Yom Kippur in which people may become sculpts. */
/** The owner in the Mishkan, Shiloh, Givon and the First House (Cycle 18A). */
const OF_OLD = 'hero_biblical_man_sculpt';
const SERVICE = ['oath_of_kohen_gadol', 'daily_night_watch', 'daily_morning_tamid_slaughter', 'daily_midday_korbanos'];

await check('scenes: low and medium keep the simple people; on high each Kohen, Levi and owner stands or walks as a sculpt, and nobody in the dress of our time does', async () => {
  const { scenes, root, open, stagesOf } = await avodah();
  const seen = {};
  let [stages, fastest] = [0, 0];
  /** Metres in a second: a calm walk. */
  const CALM = 1.25;
  const own = new THREE.Vector3();
  for (const quality of ['low', 'medium']) {
    scenes.setQuality(quality);
    const before = network.asked.length;
    for (const id of ['olah_1_semichah', 'chatas_3_eating', ...SERVICE]) { open(id, 'bayis_sheni'); scenes.update(3); }
    await new Promise((r) => setTimeout(r, 30));
    assert.ok(sculptsIn(root).length === 0 && !network.asked.slice(before).some((p) => p.includes('/hero_')), `${quality} asks for people`);
  }
  scenes.setQuality('high');
  // The clock of the app never goes back.
  let clock = 3;
  for (const era of ERAS) for (const id of [...stagesOf(era), ...SERVICE]) {
    const where = `${era}/${id}`;
    open(id, era);
    const people = await settled(root);
    stages++;
    for (const sculpt of people) {
      const asset = sculpt.name.slice('sculpted-human-'.length);
      (seen[asset] ??= new Set()).add(id);
      const simple = sculpt.parent;
      assert.ok(asset !== WOMAN, `${where}: no woman stands at the altar`);
      assert.equal(asset === GADOL, id === 'oath_of_kohen_gadol', `${where}: ${asset}`);
      assert.equal(asset === LEVI, id === 'daily_night_watch' && asset === LEVI, `${where}: a Levi serves in the place of a Kohen`);
      if (simple.name === 'kohen') assert.equal(asset, LAVAN, where);
      if (simple.name === 'owner') assert.equal(asset, ['mishkan', 'shiloh', 'givon', 'bayis_rishon'].includes(era) ? OF_OLD : MAN, where);
      if (simple.userData.scenePerson) assert.equal(asset, simple.userData.scenePerson.asset, where);
      sculpt.traverse((o) => assert.notEqual(o.name, 'sandal', `${where}: shoes on the holy ground`));
      assert.equal(sculptsIn(simple).length, 1, `${where}: one sculpt for each person`);
    }
    // In the third House the owners wear a suit and a hat, which the sculpts do not have.
    if (era === 'bayis_shlishi') {
      root.traverseVisible((o) => { if (o.name === 'owner') assert.ok(sculptsIn(o).length === 0 && o.children.every((c) => c.visible), `${where}: an owner in the dress of our time was replaced`); });
      assert.ok(id === 'daily_night_watch' || !people.some((o) => o.name.includes(MAN)), where);
    } else root.traverseVisible((o) => { if (o.name === 'owner') assert.equal(sculptsIn(o).length, 1, `${where}: an owner stays simple`); });
    root.traverseVisible((o) => { if (o.name === 'kohen') assert.equal(sculptsIn(o).length, 1, `${where}: a Kohen stays simple`); });
    // All stand or walk upright on their own feet, and none of them runs. Nobody sits or lies in the Azarah.
    const was = new Map();
    const from = clock += 0.1;
    clock += 6;
    for (let f = 0; f < 60; f++) {
      scenes.update(from + f / 10);
      root.updateMatrixWorld(true);
      for (const sculpt of people) {
        const { pelvis, head } = sculpt.userData.found ??= bonesOf(sculpt);
        const size = sculpt.getWorldScale(own).y;
        own.setFromMatrixPosition(sculpt.matrixWorld);
        const [hips, face] = [at(pelvis).y - own.y, at(head).y - own.y];
        assert.ok(hips > 0.75 * size, `${where}, ${from + f / 10} s: the hips of a ${sculpt.name} are ${hips.toFixed(2)} m above the ground`);
        assert.ok(face > hips + 0.18 * size, `${where}: a head is ${face.toFixed(2)} m above the ground`);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(sculpt.getWorldQuaternion(new THREE.Quaternion()));
        assert.ok(up.y > 0.9999, `${where}: a sculpt leans with its root`);
        const before = was.get(sculpt);
        if (before && isShown(sculpt)) { const v = Math.hypot(own.x - before.x, own.z - before.z) / 0.1; fastest = Math.max(fastest, v); assert.ok(v <= CALM, `${where}, ${from + f / 10} s: ${sculpt.name} goes ${v.toFixed(2)} m/s`); }
        if (isShown(sculpt)) was.set(sculpt, own.clone()); else was.delete(sculpt);
      }
    }
  }
  scenes.setQuality('low');
  assert.equal(sculptsIn(root).length, 0, 'low must bring the simple people back');
  scenes.dispose();
  assert.deepEqual(Object.keys(seen).sort(), [LAVAN, GADOL, LEVI, MAN, OF_OLD].sort());
  return `${stages} stages: ${Object.entries(seen).map(([asset, ids]) => `${asset.slice(5, -7)} in ${ids.size}`).join(', ')}; nobody goes faster than ${fastest.toFixed(2)} m/s`;
});

await check('scenes: who walks in a rite walks calmly on his whole round, and nobody who is in view jumps to another place, also when the round begins again', async () => {
  const { scenes, root, open } = await avodah();
  scenes.setQuality('high');
  const own = new THREE.Vector3();
  const notes = {};
  for (const id of ['chatas_2_karnos', 'olah_4_haktarah']) for (const [era, side = 'south'] of PLACES) {
    scenes.setKeveshDirection(side);
    open(id, era);
    scenes.update(1);
    const people = await settled(root);
    const seen = new Map(people.map((one) => [one, { was: null, way: 0, fastest: 0, hidden: 0, longest: 0 }]));
    // The round of the four corners takes about a minute, and that of the carriers about a minute and a half. A frame of the first is 1/20 s.
    const [until, step] = id === 'chatas_2_karnos' ? [70, 1 / 20] : [100, 1 / 10];
    for (let t = 1; t < until; t += step) {
      scenes.update(t);
      root.updateMatrixWorld(true);
      for (const [one, log] of seen) {
        if (!isShown(one)) { log.was = null; log.hidden += step; log.longest = Math.max(log.longest, log.hidden); continue; }
        log.hidden = 0;
        own.setFromMatrixPosition(one.matrixWorld);
        if (log.was) {
          const v = Math.hypot(own.x - log.was.x, own.z - log.was.z) / step;
          assert.ok(v <= 1.25, `${era}/${side}/${id}, ${t.toFixed(2)} s: ${one.parent.name} goes ${v.toFixed(2)} m/s`);
          log.fastest = Math.max(log.fastest, v);
          log.way += v * step;
        }
        (log.was ??= new THREE.Vector3()).copy(own);
      }
    }
    const walkers = [...seen.values()].filter((log) => log.way > 1);
    assert.ok(walkers.length >= 1, `${era}/${side}/${id}: nobody walks`);
    if (id === 'chatas_2_karnos') {
      // He goes round the altar, and is out of view for no longer than a cut in a film.
      assert.ok(walkers.length === 1 && walkers[0].longest < 0.4, `${era}/${side}/${id}: he is out of view for ${walkers[0].longest.toFixed(2)} s`);
    }
    const note = (notes[id] ??= { fastest: 0, way: Infinity });
    note.fastest = Math.max(note.fastest, ...walkers.map((log) => log.fastest));
    note.way = Math.min(note.way, ...walkers.map((log) => log.way));
  }
  scenes.dispose();
  return Object.entries(notes).map(([id, { fastest, way }]) => `${id}: at most ${fastest.toFixed(2)} m/s over at least ${way.toFixed(1)} m`).join('; ');
});

await check('scenes: the ground by which the Kohanim walk is the ground that is drawn: the court, the whole Kevesh and the top of the altar', async () => {
  const { korbanGround } = await vite.ssrLoadModule('/src/builders/korbanosStage.ts');
  const { AMAH } = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const { ERA_LAYOUT } = await vite.ssrLoadModule('/src/data/eras.ts');
  const notes = [];
  for (const [era, side = 'south'] of PLACES) {
    const drawn = await templeGround(era, side);
    const said = korbanGround(era, side === 'east');
    const tent = /mishkan|givon|shiloh/.test(era);
    const ax = (era === 'bayis_shlishi' ? [0] : ERA_LAYOUT[era === 'bayis_sheni_ezra' ? 'bayis_sheni' : era].altar ?? ERA_LAYOUT.mishkan.altar)[0];
    let [worst, places] = [0, 0];
    // In the frame of a southern Kevesh: from a little beyond its foot up to the place where the carriers turn round, over the width on which they walk.
    const [foot, last, half] = tent ? [12, 2.7, 1.25] : era === 'bayis_rishon' ? [45, 8, 4.8] : [48, side === 'east' ? 13 : 12.2, 5.6];
    for (let along = foot; along >= last; along -= 0.11) for (let across = -half; across <= half; across += half / 9.5) {
      const [x, z] = side === 'east' ? [ax + along, -across] : [ax + across, along];
      // The channel of the stream runs out from the foot of the eastern Kevesh, 2.6 to 3.7 amos south of its middle. Nobody goes there.
      if (side === 'east' && along > 46.3 && z > 2.5 && z < 3.75) continue;
      const top = era === 'mishkan' || era === 'givon' || era === 'shiloh' ? 3.3 : era === 'bayis_rishon' ? 9.3 : /sheni/.test(era) ? 24.846 : 13;
      const h = drawn(x * AMAH, z * AMAH, top * AMAH);
      // Between the head of the Kevesh and the altar lies a hair of air, over which every foot goes.
      if (!tent && along > (era === 'bayis_rishon' ? 12 : 14.33) && along < (era === 'bayis_rishon' ? 12.05 : 14.38)) continue;
      const off = said(x * AMAH, z * AMAH) - h;
      places++;
      assert.ok(Math.abs(off) < 0.003, `${era}/${side}: at ${along.toFixed(2)} along and ${across.toFixed(2)} across the Kevesh the ground is said to be ${mm(off)} mm off`);
      worst = Math.max(worst, Math.abs(off));
    }
    notes.push(`${era === 'bayis_shlishi' ? `${era} ${side}` : era} ${mm(worst)} mm (${places})`);
  }
  return notes.join(', ');
});

/** Each foot of a sculpt: the vertices that hang on it. */
const solesOf = (sculpt) => {
  const mesh = skinsOf(sculpt).find((m) => partOf(m) === 'skin');
  const names = boneNamesOf(mesh);
  const own = SIDES.map((side) => names.flatMap((n, i) => (n === `foot${side}` ? [i] : [])));
  assert.ok(own.every((ids) => ids.length > 12), 'a foot without vertices');
  const bones = bonesOf(sculpt);
  return { sculpt, mesh, own, ankles: SIDES.map((side) => bones[`foot${side}`]) };
};
/**
 * How far the lowest point of each foot is above the drawn ground, in metres. Every point must have ground under it. The Kevesh ends a hair before
 * the altar, and the Sovev is a ledge of 5/6 amah: a sole may reach 3 cm over an edge, and there the stone beside that point counts for it. When he
 * walks round a corner of the ledge his toes may be farther out for a moment (`outside`: the greatest share of the points of a foot, most of which
 * are on the toes), but his heel and his ankle are over the stone.
 */
const solesAbove = ({ sculpt, mesh, own, ankles }, ground, where, outside = 0) => {
  const p = new THREE.Vector3();
  mesh.skeleton.update();
  const root = sculpt.matrixWorld.elements[13];
  return own.map((ids, side) => {
    let [low, off] = [Infinity, 0];
    p.setFromMatrixPosition(ankles[side].matrixWorld);
    assert.ok(ground(p.x, p.z, root + 0.34) > root - 0.4 || outside === 0, `${where}: an ankle is not over the stone`);
    for (const i of ids) {
      mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
      let h = ground(p.x, p.z, root + 0.34);
      // The nearest stone beside it, and the higher one of two that are equally near.
      for (let d = 0.005; !(h > root - 0.4 && h < Infinity) && d < 0.031; d += 0.005) h = Math.max(...[[d, 0], [-d, 0], [0, d], [0, -d]].map(([dx, dz]) => ground(p.x + dx, p.z + dz, root + 0.34)).filter((y) => y > root - 0.4));
      if (!(h > root - 0.4 && h < Infinity)) { off++; assert.ok(off <= outside * ids.length, `${where}: nothing is drawn under ${off} points of a foot, at (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`); continue; }
      low = Math.min(low, p.y - h);
    }
    return low;
  });
};

await check('scenes: bare soles on the drawn floor, on the drawn Kevesh and over its foot and its head, in every rite of every House and also on the eastern Kevesh', async () => {
  const { scenes, root, open, stagesOf } = await avodah();
  const notes = [];
  for (const quality of ['high', 'ultra']) {
    scenes.setQuality(quality);
    let [deep, high, samples, climbers] = [0, 0, 0, 0];
    let which = '';
    for (const [era, side = 'south'] of PLACES) {
      const ground = await templeGround(era, side);
      scenes.setKeveshDirection(side);
      for (const id of [...stagesOf(era), ...(era === 'bayis_shlishi' ? [] : ['daily_night_watch'])]) {
        open(id, era);
        scenes.update(2);
        const people = (await settled(root)).map(solesOf);
        assert.ok(people.length > 0 || /oath|pnimis|devir/.test(id), `${era}/${side}/${id}: nobody stands there`);
        const climbs = new Map(people.map((one) => [one, [Infinity, -Infinity]]));
        // The carriers need the longest time for one round, about a minute and a half. The frames between two samples keep the feet in step.
        const [until, every] = id === 'olah_4_haktarah' ? [96, 11] : id === 'chatas_2_karnos' ? [60, 13] : [2, 19];
        for (let f = 0; f < until * 30; f++) {
          scenes.update(2 + f / 30);
          if (f % every) continue;
          root.updateMatrixWorld(true);
          for (const one of people) {
            if (!isShown(one.sculpt)) continue;
            const y = one.sculpt.matrixWorld.elements[13];
            const range = climbs.get(one);
            range[0] = Math.min(range[0], y); range[1] = Math.max(range[1], y);
            const where = `${era}/${side}/${id}, ${quality}, ${(2 + f / 30).toFixed(2)} s, ${one.sculpt.parent.name} at (${[12, 13, 14].map((i) => one.sculpt.matrixWorld.elements[i].toFixed(2)).join(', ')})`;
            // The lower of his two feet carries him.
            const low = Math.min(...solesAbove(one, ground, where, id === 'chatas_2_karnos' ? 0.5 : 0));
            if (-low > deep) { deep = -low; which = where; }
            high = Math.max(high, low);
            samples++;
            assert.ok(low > -0.003, `${where}: a foot is ${mm(-low)} mm in the ground`);
            assert.ok(low < 0.004, `${where}: the foot that carries him is ${mm(low)} mm above the ground`);
          }
        }
        if (id === 'olah_4_haktarah') {
          const up = [...climbs.values()].filter(([a, b]) => b - a > (/mishkan|givon|shiloh/.test(era) ? 0.9 : 3.5)).length;
          assert.ok(up >= 2, `${era}/${side}: only ${up} people go up the Kevesh to its head`);
          climbers += up;
        }
      }
    }
    notes.push(`${quality}: ${samples} looks at ${climbers} climbers and all who stand, at most ${mm(deep)} mm in the ground${deep > 0.0005 ? ` (${which})` : ''} and ${mm(high)} mm above it`);
  }
  scenes.dispose();
  return notes.join('; ');
});

await check('scenes: Menachos 93a, Semichah: both palms of the owner press on the head of the beast, and do not go through it', async () => {
  const { scenes, root, open } = await avodah();
  const notes = [];
  const [down, ray] = [new THREE.Vector3(0, -1, 0), new THREE.Ray()];
  const hit = new THREE.Vector3();
  for (const [quality, eras] of [['high', ['bayis_sheni', 'mishkan', 'bayis_rishon']], ['ultra', ['bayis_sheni']]]) {
    scenes.setQuality(quality);
    for (const era of eras) for (const id of ['olah_1_semichah', 'chatas_1_shechitah', 'shelamim_1_shechitah', 'asham_1_shechitah']) {
      open(id, era);
      await settled(root);
      const owner = shownSculpts(root).find((o) => o.name.includes(['mishkan', 'shiloh', 'givon', 'bayis_rishon'].includes(era) ? OF_OLD : MAN) && o.parent.name === 'owner');
      const beasts = []; root.traverseVisible((o) => { if (o.name.startsWith('sculpted-animal-')) beasts.push(o); });
      assert.ok(owner && beasts.length > 0, `${era}/${id}: ${beasts.length} beasts`);
      const skin = skinsOf(owner).find((m) => partOf(m) === 'skin');
      const names = boneNamesOf(skin);
      let [near, far] = [Infinity, -Infinity];
      for (const t of [2, 5.5, 9]) {
        for (let f = 0; f < 30; f++) scenes.update(t + f / 30);
        root.updateMatrixWorld(true);
        const head = beasts.flatMap((b) => skinsOf(b)).filter((m) => !/horn|eye/.test(m.name)).flatMap((m) => { const own = boneNamesOf(m); return trianglesOf(m, (i) => own[i] === 'head' || own[i] === 'neck'); });
        const points = pointsOf(skin);
        for (const side of SIDES) {
          const hand = points.filter((_, i) => names[i] === `hand${side}`);
          // How far below each point of the hand the top of the head lies. The palm rests where that is least.
          const gaps = [];
          for (const p of hand) {
            ray.set(p.clone().setY(p.y + 0.6), down);
            let top = -Infinity;
            for (const { corners: [a, b, c] } of head) if (ray.intersectTriangle(a, b, c, false, hit)) top = Math.max(top, hit.y);
            if (top > -Infinity) gaps.push(p.y - top);
          }
          assert.ok(gaps.length > 8, `${era}/${id}, ${quality}: hand${side} is not over the head`);
          const least = Math.min(...gaps);
          near = Math.min(near, least); far = Math.max(far, least);
        }
      }
      notes.push([near, far]);
      assert.ok(far < 0.012, `${era}/${id}, ${quality}: a hand hangs ${mm(far)} mm above the head`);
      assert.ok(near > -0.018, `${era}/${id}, ${quality}: a hand is ${mm(-near)} mm deep in the head`);
    }
  }
  scenes.dispose();
  return `the lowest point of a hand is ${mm(Math.min(...notes.map((n) => n[0])))} to ${mm(Math.max(...notes.map((n) => n[1])))} mm from the head`;
});

await check('scenes: Zevachim 64b, Melikah: nothing of the sculpt touches the bird, the hand that holds it grows out of the sleeve, and all stay clear of the altar', async () => {
  const { scenes, root, open } = await avodah();
  const { ERA_LAYOUT } = await vite.ssrLoadModule('/src/data/eras.ts');
  const { AMAH } = await vite.ssrLoadModule('/src/data/dimensions.ts');
  let [clear, deep, aside, cloth] = [Infinity, Infinity, 0, Infinity];
  for (const [n, era] of ERAS.entries()) {
    scenes.setQuality('low');
    open(era === 'bayis_rishon' ? 'chatas_haof_1_melikah' : 'olas_haof_1_melikah', era);
    const marks = [];
    root.updateMatrixWorld(true);
    root.traverseVisible((o) => { if (o.isMesh && /splat/.test(o.material.name)) for (const { corners } of trianglesOf(o)) marks.push(...corners); });
    for (const quality of n % 2 ? ['ultra'] : ['high']) {
      scenes.setQuality(quality);
      const men = await settled(root);
      assert.equal(men.length, 2, `${era}: ${men.length} Kohanim`);
      for (const t of [2 + n * 3.3, 23 + n * 3.3]) {
        for (let f = 0; f < 12; f++) scenes.update(t + f / 10);
        root.updateMatrixWorld(true);
        for (const man of men) {
          const kohen = man.parent;
          const where = `${era}, ${quality}, ${t.toFixed(0)} s`;
          let bird = null;
          kohen.traverse((o) => { if (o.isGroup && o.name === 'haof:bird') bird = o; });
          const dove = []; bird.traverse((o) => { if (o.isMesh && isShown(o)) dove.push(o); });
          assert.ok(dove.length >= 2 && dove.every((o) => o.isSkinnedMesh), `${where}: the bird of ${dove.length} parts`);
          const parts = skinsOf(man);
          const body = parts.flatMap((m) => { const names = boneNamesOf(m); return trianglesOf(m, (i) => names[i] !== 'handR'); });
          for (const part of dove) assert.equal(crossings(trianglesOf(part), body), 0, `${where}: the robe, the beard or a hand of the sculpt cuts ${part.name}`);
          // The hand of the sculpt has made way for the one whose fingers hold the bird.
          const bones = bonesOf(man);
          assert.ok(bones.handR.scale.x < 1e-3, `${where}: he has two right hands`);
          const drawn = kohen.children.filter((o) => o.isMesh && o.visible && /skin/.test(o.material.name));
          assert.equal(drawn.length, 1, `${where}: ${drawn.length} hands`);
          const [elbow, wrist] = [at(bones.forearmR), at(bones.handR)];
          const along = wrist.clone().sub(elbow).normalize();
          const hand = pointsOf(drawn[0]);
          const sleeve = parts.filter((m) => partOf(m) === 'cloth').flatMap((m) => { const names = boneNamesOf(m); return pointsOf(m).filter((_, i) => names[i] === 'forearmR'); });
          const reach = (p) => p.clone().sub(elbow).dot(along);
          const cuff = Math.max(...sleeve.map(reach));
          const first = hand.reduce((a, b) => (reach(b) < reach(a) ? b : a));
          // The heel of the hand begins inside the cuff, in the middle of it.
          deep = Math.min(deep, cuff - reach(first));
          assert.ok(cuff - reach(first) > 0.008, `${where}: ${mm(reach(first) - cuff)} mm of air between the cuff and the hand`);
          const heel = hand.filter((p) => reach(p) < cuff);
          const middle = heel.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(heel.length).sub(elbow);
          const off = middle.addScaledVector(along, -middle.dot(along)).length();
          aside = Math.max(aside, off);
          assert.ok(off < 0.012, `${where}: the hand is ${mm(off)} mm beside the middle of the cuff`);
          cloth = Math.min(cloth, ...dove.flatMap(pointsOf).map((p) => Math.min(...sleeve.map((q) => q.distanceTo(p)))));
          if (kohen.position.x > ERA_LAYOUT[era].altar[0] * AMAH && marks.length) {
            const wall = Math.max(...marks.map((p) => p.x)), end = Math.max(...marks.map((p) => p.z));
            const all = [...dove.flatMap(pointsOf), ...parts.flatMap(pointsOf), ...hand];
            const near = Math.min(...all.map((p) => Math.max(p.x - wall, p.z - end)));
            clear = Math.min(clear, near);
            assert.ok(Math.min(...dove.flatMap(pointsOf).map((p) => Math.max(p.x - wall, p.z - end))) >= 0.05, `${where}: the bird is too near to the altar`);
            assert.ok(near > 0.002, `${where}: his robe or hand is ${mm(near)} mm from the wall of the altar`);
          }
        }
      }
    }
  }
  scenes.dispose();
  return `0 crossings; the hand begins ${mm(deep)} mm or more inside the cuff and at most ${mm(aside)} mm beside its middle; the sleeve is ${mm(cloth)} mm from the bird; he stays ${mm(clear)} mm or more from the wall`;
});

await check('scenes: Vayikra 16:4: the sculpt of the Kohen Gadol is only in the golden garments, with the hem that the visitor chose', async () => {
  const { scenes, root, open, hems } = await avodah();
  scenes.setQuality('high');
  const gadols = () => shownSculpts(root).filter((o) => o.name.includes(GADOL));
  open('oath_of_kohen_gadol', 'bayis_sheni');
  scenes.update(1);
  await ready(() => gadols().length === 1);
  const simple = gadols()[0].parent;
  assert.match(simple.name, /bigdei_zahav/);
  assert.ok(simple.children.every((o) => o === gadols()[0] || !o.visible), 'two Kohanim Gedolim stand in one place');
  // Another reading of the hem has another number of bells, so the simple figure that shows it stays.
  hems.rashi_36.visible = true;
  hems.rambam_72.visible = false;
  scenes.update(2);
  assert.ok(gadols().length === 0 && simple.children.some((o) => o.visible), 'the sculpt hides the reading that was chosen');
  hems.rashi_36.visible = false;
  hems.rambam_72.visible = true;
  scenes.update(3);
  await ready(() => gadols().length === 1);
  for (const id of ['white_linen', 'first_viduy', 'goat_lottery', 'inner_ketores', 'azazel']) { open(id, 'bayis_sheni'); scenes.update(4); await settled(root); assert.equal(gadols().length, 0, `${id}: gold in the service of the day`); }
  scenes.dispose();
});

/**
 * Every choice about the eight golden garments: the reading that the sculpt has, the other one, and how the simple figure shows that other one.
 * `parts`: the names of what is there and of what is not. `dye`: a colour of a cloth that all figures share.
 */
const GOLDEN_CHOICES = {
  meilBells: ['rambam_72', 'rashi_36', { parts: ['meil_hem_rashi_36', 'meil_hem_rambam_72'] }],
  meilBellsPlacement: ['between_pomegranates', 'inside_pomegranates', { parts: ['Paamonim inside', 'Paamonim'] }],
  meilCut: ['rambam_split', 'raavad_unsplit', { parts: ['meil_cut_raavad_unsplit', 'meil_cut_rambam_split'] }],
  tzitzLines: ['two_lines', 'one_line', {}],
  tzitzCords: ['three_cords', 'two_cords', { parts: [null, 'Tzitz crown cord'] }],
  ephodSilhouette: ['rashi_apron', 'rambam_back_vest', { parts: ['Ephod back vest', null] }],
  choshenPouchCutaway: ['closed_breastplate', 'urim_parchment_peek', { parts: ['Choshen Urim parchment', null] }],
  choshenUrimMode: ['rambam_yah_bulging', 'rashi_yeshurun_glow', { dye: ['choshen', 'emissive', 0xffe29a] }],
  choshenTribeOrder: ['rambam_birth_order', 'midrash_leah_first', {}],
  argamanHue: ['rambam_crimson', 'raavad_purple', {}],
  techeilesHue: ['murex_sky', 'radzyn_indigo', { dye: ['meil', 'color', 0x142654] }],
};

await check('scenes: for each reading of the golden garments that the sculpt has not, the simple figure stays and shows it, however the choice arrives', async () => {
  const { SHITTAH_CONTROLS } = await vite.ssrLoadModule('/src/data/shittos.ts');
  const { DEFAULT_SHITTAH } = await vite.ssrLoadModule('/src/data/shittahDefaults.ts');
  for (const [key, [own, other]] of Object.entries(GOLDEN_CHOICES)) {
    assert.deepEqual([...SHITTAH_CONTROLS.find((c) => c.key === key).values].sort(), [own, other].sort(), `${key}: there is a reading that this check does not know`);
    assert.equal(DEFAULT_SHITTAH[key], own, `${key}: the sculpt does not show the reading that is chosen at first`);
  }
  const tried = [];
  for (const era of ['bayis_shlishi', 'bayis_sheni', 'mishkan']) for (const way of ['told', 'seen', 'told before']) {
    const { scenes, root, open, cast, kohanim } = await avodah({ realKohanim: way === 'seen' });
    const { MEIL_HEMS } = await vite.ssrLoadModule('/src/builders/kohanim.ts');
    scenes.setQuality('high');
    const gadols = () => shownSculpts(root).filter((o) => o.name.includes(GADOL));
    // The app switches the hem on the main figure by name (shittahVisuals.ts), and the other garments through the Kohanim. The scenes can be told too.
    const choose = (options) => {
      if (way !== 'seen') return scenes.setGarmentShittah(options);
      for (const [key, name] of Object.entries(MEIL_HEMS)) if (options.meilBells) kohanim.traverse((o) => { if (o.name === name) o.visible = key === options.meilBells; });
      cast.setGarmentShittah(options);
    };
    const first = Object.fromEntries(Object.entries(GOLDEN_CHOICES).map(([key, [own]]) => [key, own]));
    let t = 1;
    if (way === 'told before') choose({ ...first, meilCut: 'raavad_unsplit', techeilesHue: 'radzyn_indigo' });
    open('oath_of_kohen_gadol', era);
    if (way === 'told before') {
      scenes.update(t += 1);
      await settled(root);
      assert.equal(gadols().length, 0, `${era}: the sculpt hides a reading that was chosen before the stage was opened`);
      choose(first);
    }
    scenes.update(t += 1);
    await ready(() => gadols().length === 1);
    const simple = gadols()[0].parent;
    const partsOf = (name) => { const out = []; simple.traverse((o) => { if (o.name === name) out.push(o); }); return out; };
    const clothOf = (name) => { let found; simple.traverse((o) => { if (o.material?.name === name) found = o.material; }); return found; };
    for (const [key, [own, other, { parts, dye }]] of Object.entries(GOLDEN_CHOICES)) {
      // The Kohanim know nothing of the order of the tribes, so of that the scenes must be told.
      if (way === 'seen' && key === 'choshenTribeOrder') continue;
      const where = `${era}, ${way}: ${key}`;
      choose({ ...first, [key]: other });
      scenes.update(t += 1);
      await settled(root);
      assert.ok(gadols().length === 0 && simple.children.some((o) => o.visible), `${where}: the sculpt hides the reading ${other}`);
      if (parts) {
        const [there, gone] = parts;
        if (there) assert.ok(partsOf(there).length > 0 && partsOf(there).every((o) => o.visible), `${where}: the simple figure has no ${there}`);
        if (gone) assert.ok(partsOf(gone).length > 0 && partsOf(gone).every((o) => !o.visible), `${where}: the simple figure still has ${gone}`);
      }
      if (dye) assert.equal(clothOf(dye[0])[dye[1]].getHex(), dye[2], `${where}: the cloth is not dyed`);
      choose(first);
      scenes.update(t += 1);
      await ready(() => gadols().length === 1);
      assert.ok(simple.children.every((o) => o === gadols()[0] || !o.visible), `${where}: two Kohanim Gedolim stand in one place`);
      tried.push(where);
    }
    scenes.dispose();
  }
  return `${Object.keys(GOLDEN_CHOICES).length} choices, ${tried.length} times there and back`;
});

await check('scenes: the shadow map follows a person who comes or goes late: once for the change, and then every fourth frame at most', async () => {
  const { VisibilitySet } = await vite.ssrLoadModule('/src/engine/visibility.ts');
  const notes = [];
  /** The files of people that were asked for since `from`, as often as they were asked for. */
  const askedSince = (from) => network.asked.slice(from).filter((p) => PEOPLE.some((name) => p.endsWith(`/${name}.glb`))).sort();
  // This suite holds all the files too. Let go, so that the scenes have to ask for what they need.
  for (const name of PEOPLE) scope.release(name, 'lite');
  let asked = 0;
  try { for (const [era, stage] of [['bayis_shlishi', 'olah_2_zerikah'], ['bayis_sheni', 'olah_4_haktarah'], ['bayis_sheni', 'daily_night_watch']]) {
    const { scenes, root, open } = await avodah();
    // As main.ts does it.
    const scene = new THREE.Scene().add(root);
    const set = new VisibilitySet(scene, { shadowMap: { render() {}, autoUpdate: false, needsUpdate: false } });
    set.shadowBounds.set(new THREE.Vector3(-300, -40, -300), new THREE.Vector3(300, 90, 300));
    set.setEra(era);
    set.setAmahScale(1, root);
    set.watchChildren(scenes.group, { earlier: false });
    set.watchChildren(scenes.eraGroup);
    const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 3000);
    const sun = new THREE.Vector3(0.5, 0.8, 0.3).normalize();
    let clock = 0;
    const frames = (n) => { let maps = 0; for (let i = 0; i < n; i++) { clock += 1 / 60; scenes.update(clock); scene.updateMatrixWorld(true); if (set.update(camera, sun, 0.02, 1080)) maps++; } return maps; };
    scenes.setQuality('high');
    open(stage, era);
    const first = (await settled(root))[0].parent;
    scenes.setQuality('low');
    for (const away of [6, 50]) {
      scene.updateMatrixWorld(true);
      const p = at(first);
      camera.position.copy(p).add(new THREE.Vector3(away, away * 0.3, away * 0.2));
      camera.lookAt(p.setY(p.y + 1));
      camera.updateMatrixWorld(true);
      frames(30);
      const calm = frames(60);
      const { length: wanted } = network.asked;
      scenes.setQuality('high');
      const people = await settled(root);
      assert.ok(people.length > 0);
      // One request for each kind of person who stands here, however many of them there are.
      const kinds = [...new Set(people.map((o) => o.name.replace('sculpted-human-', '')))].map((name) => `/models/lite/${PEOPLE.find((file) => file.includes(name))}.glb`).sort();
      assert.deepEqual(askedSince(wanted), kinds, `${era}/${stage}: what is asked for when the quality rises`);
      asked += kinds.length;
      const { length: shown } = network.asked;
      assert.equal(frames(1), 1, `${era}/${stage}, ${away} m: the shadow of the simple person stays under the sculpt`);
      const after = frames(60);
      assert.ok(after <= 15, `${after} shadow maps in 60 frames`);
      for (const sculpt of people) {
        const figure = set.figures.get(sculpt);
        assert.ok(figure?.casts && skinsOf(sculpt).every((m) => figure.levels[0].includes(m)), `${era}/${stage}: the engine does not know the meshes of a sculpt`);
        assert.ok(sculpt.userData.worldBounds.containsBox(boxOf(sculpt)), 'the box in the world must hold the person');
        sculpt.traverse((o) => { if (o.isBone) assert.ok(o.matrixAutoUpdate, 'the bones must go on moving'); });
      }
      const near = sculptOf(first);
      const pose = pointsOf(skinsOf(near)[0]);
      frames(40);
      assert.ok(pointsOf(skinsOf(near)[0]).some((q, i) => q.distanceTo(pose[i]) > 0.0005), `${era}/${stage}: he stands frozen`);
      scenes.setQuality('low');
      await new Promise((r) => setTimeout(r, 5));
      assert.equal(frames(1), 1, `${era}/${stage}, ${away} m: the shadow of the sculpt stays under the simple person`);
      assert.ok(people.every((o) => !set.figures.has(o)), 'the engine still holds a sculpt that has gone');
      const later = frames(60);
      assert.ok(later <= calm + 1, `as calm as before: ${calm} and then ${later}`);
      assert.deepEqual(askedSince(shown), [], `${era}/${stage}: people who are there or have gone are asked for again`);
      notes.push(`${calm} → ${after}`);
    }
    scenes.dispose();
  } } finally { for (const name of PEOPLE) templates[`lite/${name}`] = await scope.load(name, 'lite'); }
  return `shadow maps in 60 frames without and with sculpts: ${notes.join(', ')}; ${asked} files asked for, each once`;
});

// ---------------------------------------------------------------------------
console.log('6. Engine');
// ---------------------------------------------------------------------------

await check('engine: the WebGPU bridge takes every person, dyed or not, without a fallback', async () => {
  const { createTslSceneBridge } = await vite.ssrLoadModule('/src/materials/tslShaders.ts');
  const v3 = () => ({ value: new THREE.Vector3() });
  const color = () => ({ value: new THREE.Color() });
  const bridge = createTslSceneBridge({ skyUniforms: {
    uTime: { value: 0 }, uSunDirection: v3(), uGlowDirection: v3(), uSunRadiance: color(), uZenith: color(), uMiddle: color(), uHorizonSun: color(), uHorizonAnti: color(),
    uGlow: color(), uCloudLit: color(), uCloudShade: color(), uDisc: v3(), uClouds: { value: 0 }, uStars: { value: 0 }, uMist: { value: new THREE.Vector4() },
  } });
  let meshes = 0;
  for (const quality of ['high', 'ultra']) {
    const manager = createSculptedHeroHumanManager({ tintCloth: applySafeClothTint });
    const roots = [...PEOPLE.map((asset) => ({ asset })), { asset: MAN, cloth: 0x886644, mantle: 0x445566, sandals: true }].map((wish) => { const root = simpleMan(); manager.register({ root, ...wish }); return root; });
    manager.setQuality(quality);
    await ready(() => roots.every((r) => manager.isRigged(r)));
    for (const root of roots) {
      bridge.upgradeObject(root);
      sculptOf(root).traverse((mesh) => {
        if (!mesh.isMesh) return;
        meshes++;
        assert.ok(!mesh.material.userData?.tslFallback, `${mesh.name} falls back`);
        assert.ok(mesh.material.isNodeMaterial || mesh.material.isMeshStandardMaterial);
        assert.equal(mesh.material.side, THREE.FrontSide);
        if (mesh.isSkinnedMesh) assert.ok(mesh.material.map && mesh.material.normalMap && mesh.geometry.index, `${mesh.name} loses its maps in the bridge`);
      });
    }
    manager.dispose();
  }
  bridge.dispose();
  return `${meshes} meshes, 0 fallbacks`;
});

/** The built page can be checked only when it is newer than the sources. */
const pageIsOld = () => !fs.existsSync('dist/index.html') || fs.statSync('dist/index.html').mtimeMs < Math.max(...['avodahSequences', 'korbanosStage', 'sculptedHumanLoader', 'humanRigGait'].map((f) => fs.statSync(`src/builders/${f}.ts`).mtimeMs));
const OLD_PAGE = skipped('the built page is missing or older than the sources; run `npm run build` first, and then this suite');
await check('engine: the built page starts without an error', async () => {
  // The bundler divides the shared modules by who imports them. One more import in a lazy module once made two files of the start wait for
  // each other, so nothing appeared at all, while every check of the sources passed. Only a browser shows that.
  if (pageIsOld()) return OLD_PAGE;
  const { withServer } = await import('./render-stills.mjs');
  const errors = [];
  const started = await withServer(async ({ chromium, url }) => {
    const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
    try {
      const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(`${url}?quality=low&deterministic=1`, { waitUntil: 'domcontentloaded' });
      return await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__), null, { timeout: 30_000 }).then(() => true, () => false);
    } finally { await browser.close(); }
  });
  assert.deepEqual(errors, []);
  assert.ok(started, 'window.__TEMPLE_APP__ never came');
});

await check('engine: nothing of this is loaded at the start, in the sources and in the built page', () => {
  /** The files that `main.ts` needs before it can run: all static imports of values, one after the other. */
  const start = new Set();
  const visit = (file) => {
    if (start.has(file)) return;
    start.add(file);
    const text = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, words, from] of text.matchAll(/^\s*(?:import|export)\s+(?!type\b)([^'"();]*?from\s*)?['"](\.[^'"]+)['"]/gm)) {
      if (words && /^\{[^}]*\}\s*from\s*$/.test(words) && words.replace(/[{}]|from\s*$/g, '').split(',').every((w) => !w.trim() || /^\s*type\s/.test(w))) continue;
      const base = path.join(path.dirname(file), from.replace(/\?.*$/, ''));
      const found = [base, `${base}.ts`, `${base}/index.ts`].find((f) => /\.ts$/.test(f) && fs.existsSync(f));
      if (found) visit(found);
    }
  };
  visit('src/main.ts');
  assert.ok(start.size > 20, `only ${start.size} files were followed`);
  for (const file of ['humanRigGait', 'sculptedHumanLoader', 'avodahSequences', 'korbanosStage']) assert.ok(!start.has(`src/builders/${file}.ts`), `${file}.ts is loaded at the start`);
  const read = (f) => fs.readFileSync(`src/builders/${f}.ts`, 'utf8');
  assert.match(read('avodahSequences'), /humanMgr\.update\(/);
  assert.doesNotMatch(read('sculptedHumanLoader') + read('humanRigGait'), /toNonIndexed\(|\.subarray\(/);
  if (pageIsOld()) return OLD_PAGE;
  const page = fs.readFileSync('dist/index.html', 'utf8');
  const scripts = [...new Set([...page.matchAll(/(?:src|href)="\/?([^"]+\.js)"/g)].map((m) => m[1]))].filter((f) => fs.existsSync(`dist/${f}`));
  assert.ok(scripts.length > 0);
  let bytes = 0;
  for (const f of scripts) { const text = fs.readFileSync(`dist/${f}`); bytes += zlib.gzipSync(text, { level: 9 }).length; assert.ok(!text.includes('sculpted-human-'), `${f} brings the people to the start`); }
  const lazy = fs.readdirSync('dist/assets').filter((f) => f.endsWith('.js') && fs.readFileSync(`dist/assets/${f}`, 'utf8').includes('sculpted-human-'));
  assert.ok(lazy.length > 0, 'no chunk of the built page holds the people');
  assert.ok(bytes <= 664900, `${bytes} bytes at the start`);
  return `${start.size} files at the start; ${bytes} bytes in ${scripts.length} scripts of the built page`;
});

scope.releaseAll();
await vite.close();
if (skips.length) console.log(`\nNOT CHECKED, ${skips.length}: ${skips.join('; ')}`);
console.log(failures.length ? `\n${failures.length} failed` : skips.length ? '\nNothing failed, but not all checks ran' : ONLY ? '\nThe chosen checks passed. The others did not run' : '\nAll checks of the rigged people passed');
process.exit(failures.length ? 1 : 0);
