/**
 * Regression suite of cycle 16, track A: the streams of blood in the Korbanos, the sculpted four kinds, and the rigged people of the festivals
 * and of the Pilgrimage Road.
 *
 *   1. Blood: closed skins without a seam, dark and glossy, no beads. The stream runs from the lip of the bowl to the altar and moves on.
 *   2. The four kinds: the Lulav in the right hand and the Esrog in the left one (Sukkah 37b), only on high and ultra, in both Sukkos scenes.
 *   3. The people of the festivals: dress, feet, places, limits.
 *   4. The Pilgrimage Road: who becomes a sculpt and who does not, legs under cloth, shoes on the treads, and everything back when it is over.
 *   5. The engine: lazy, one-sided, no fallback on WebGPU, no geometry left behind.
 *
 * It measures what is drawn: vertices after the bones and the instances, in the world. Run all of it, or only the checks whose name matches:
 *   node scripts/test-cycle16a-blood-ribbon-rigged-wiring.mjs
 *   node scripts/test-cycle16a-blood-ribbon-rigged-wiring.mjs "blood|road"
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { createServer } from 'vite';

const AMAH = 0.48;
const ONLY = process.argv[2] ? new RegExp(process.argv[2], 'i') : null;
const failures = [];
let ran = 0;
const check = async (name, fn) => {
  if (ONLY && !ONLY.test(name)) return;
  ran++;
  const from = performance.now();
  try {
    const note = await fn();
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
// The painted cards of the crowd draw on a canvas, and nobody looks at them here.
const pen = new Proxy({}, { get: (own, name) => own[name] ?? (() => pen), set: (own, name, value) => { own[name] = value; return true; } });
pen.getImageData = (x, y, width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });
pen.createImageData = (width, height) => pen.getImageData(0, 0, width, height);
pen.measureText = () => ({ width: 1 });
globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };
globalThis.Request = class extends RealRequest { constructor(input, init) { super(typeof input === 'string' && input.startsWith('/') ? `https://mikdash.app${input}` : input, init); } };
/** `broken` stands for a file that does not come. */
const network = { asked: [], broken: null };
globalThis.fetch = async (request) => {
  const { pathname } = new URL(typeof request === 'string' ? request : request.url, 'https://mikdash.app');
  if (!/^\/models\/(?:lite|hd)\/[\w-]+\.glb$/.test(pathname) || !fs.existsSync(`public${pathname}`)) return new Response('', { status: 404 });
  network.asked.push(pathname);
  if (network.broken?.test(pathname)) return new Response('', { status: 503 });
  return new Response(fs.readFileSync(`public${pathname}`), { status: 200, headers: { 'Content-Type': 'model/gltf-binary' } });
};
const warn = console.warn;
console.warn = (...words) => { if (!/parameter 'map' has value of undefined/.test(String(words[0]))) warn(...words); };

const plain = () => new THREE.DataTexture(new Uint8Array(4 * 4 * 4).fill(180), 4, 4);
const plainLibrary = () => {
  const made = new Map();
  return new Proxy({}, { get: (_, name) => {
    if (typeof name !== 'string') return undefined;
    if (!made.has(name)) made.set(name, new THREE.MeshStandardMaterial({ name, map: plain() }));
    return made.get(name);
  } });
};
const { createMaterialLibrary, textureQuality } = await load('materials/textures');
const library = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
const setQuality = (quality) => { library.setQuality(quality); assert.equal(textureQuality(), quality); };

const pause = () => new Promise((r) => setTimeout(r, 2));
const seen = (object) => { for (let o = object; o; o = o.parent) if (!o.visible) return false; return true; };
const all = (root, test) => { const list = []; root.traverse((o) => { if (test(o)) list.push(o); }); return list; };
const placeOf = (object) => { object.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(object.matrixWorld); };
const isSculpt = (o) => o.name.startsWith('sculpted-human-');
const inSculpt = (o) => { for (let p = o; p; p = p.parent) if (isSculpt(p)) return true; return false; };
const skeletonsIn = (root) => new Set(all(root, (o) => o.isSkinnedMesh && inSculpt(o)).map((o) => o.skeleton));
const sculptsIn = (root) => all(root, (o) => isSculpt(o) && seen(o));
const show = (v) => `(${v.toArray().map((n) => n.toFixed(2)).join(', ')})`;
/** Every vertex as it is drawn, in the world. */
const drawnAt = (mesh, matrix = null) => {
  mesh.updateWorldMatrix(true, false);
  if (mesh.isSkinnedMesh) { mesh.parent.updateMatrixWorld(true); mesh.skeleton.update(); }
  const { count } = mesh.geometry.attributes.position;
  return Array.from({ length: count }, (_, i) => {
    const p = mesh.getVertexPosition(i, new THREE.Vector3());
    if (matrix) p.applyMatrix4(matrix);
    return p.applyMatrix4(mesh.matrixWorld);
  });
};
const inInstance = (mesh, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return m; };
const boxOf = (points) => new THREE.Box3().setFromPoints(points);
const boneOf = (sculpt, name) => { const bone = sculpt.getObjectByName(name); assert.ok(bone, `${sculpt.name} has no ${name}`); return bone; };
/** The unit vectors of a person: to his right side and to his front. He looks along +Z of his root, so his right hand is at -X. */
const sidesOf = (root) => {
  root.updateWorldMatrix(true, false);
  const turn = new THREE.Quaternion();
  root.getWorldQuaternion(turn);
  return { right: new THREE.Vector3(-1, 0, 0).applyQuaternion(turn), front: new THREE.Vector3(0, 0, 1).applyQuaternion(turn) };
};

// ---------------------------------------------------------------------------
console.log('1. Blood');
// ---------------------------------------------------------------------------

const ERAS = ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'];
const isBlood = (o) => o.isMesh && /:blood-/.test(o.name);
const partName = (o) => o.name.replace(/^.*:blood-/, '');
/** Those that lie on stone or in a bowl. The others are strands, which one sees from all sides. */
const FILMS = new Set(['film', 'pool', 'kabbalah-pool', 'in-bowl']);

const korbanos = async () => {
  const { buildKorbanosStage } = await load('builders/korbanosStage');
  const { DEFAULT_SEQUENCE_STATE, INDIVIDUAL_KORBAN_SEQUENCE_IDS, getSequenceForEra } = await load('data/sequences');
  const stage = buildKorbanosStage(plainLibrary(), null);
  const scenes = (era) => INDIVIDUAL_KORBAN_SEQUENCE_IDS.flatMap((sequenceId) => getSequenceForEra(sequenceId, era).stages.map((s, stageIndex) => ({ id: s.id, sequenceId, stageIndex, state: s.sceneState })));
  const open = (era, scene, realism = 'realistic') => {
    stage.apply({ ...DEFAULT_SEQUENCE_STATE, ...scene.state, active: true, sequenceId: scene.sequenceId, stageIndex: scene.stageIndex, realism }, era, realism);
    stage.update(0);
    stage.group.updateMatrixWorld(true);
  };
  const blood = () => all(stage.group, (o) => isBlood(o) && seen(o));
  return { stage, scenes, open, blood };
};
/** The parts of a mesh that hang together: for each, its corners and its triangles, by place, so that a seam would show as an edge. */
const shellsOf = (mesh) => {
  const { index, attributes: { position } } = mesh.geometry;
  const parent = Int32Array.from({ length: position.count }, (_, i) => i);
  const root = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (let i = 0; i < index.count; i += 3) for (let j = 1; j < 3; j++) parent[root(index.getX(i))] = root(index.getX(i + j));
  const shells = new Map();
  for (let i = 0; i < index.count; i += 3) {
    const key = root(index.getX(i));
    if (!shells.has(key)) shells.set(key, []);
    shells.get(key).push([index.getX(i), index.getX(i + 1), index.getX(i + 2)]);
  }
  const world = drawnAt(mesh);
  return [...shells.values()].map((faces) => ({ faces, world, points: [...new Set(faces.flat())].map((i) => world[i]) }));
};
const volumeOf = ({ faces, world }) => faces.reduce((sum, [a, b, c]) => sum + world[a].dot(new THREE.Vector3().crossVectors(world[b], world[c])) / 6, 0);
/** Whether there is any of this strand now. One that has not left the bowl has no thickness. */
const isThere = (shell) => Math.abs(volumeOf(shell)) > 1e-10;

await check('blood: every strand is a closed skin that looks outward, in one indexed mesh, in all eras and scenes', async () => {
  const { stage, scenes, open, blood } = await korbanos();
  const parts = new Map();
  let shells = 0;
  for (const era of ERAS) for (const scene of scenes(era)) {
    open(era, scene);
    if (!blood().length) continue;
    for (const time of [0, 0.37, 1.3, 2.9]) {
      stage.update(time);
      for (const mesh of blood()) {
        const { geometry } = mesh, where = `${era}/${scene.id} at ${time} s: ${partName(mesh)}`;
        assert.ok(geometry.index, `${where} has no index`);
        assert.ok(!mesh.isInstancedMesh && !/Sphere|Icosahedron|Capsule/.test(geometry.type), `${where} is a ${geometry.type}`);
        const { position, normal } = geometry.attributes;
        assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite), `${where} has a place that is no number`);
        assert.equal(position.array.length, position.count * 3, `${where} keeps a larger buffer`);
        parts.set(partName(mesh), (parts.get(partName(mesh)) ?? 0) + 1);
        if (FILMS.has(partName(mesh))) continue;
        if (time === 0) {
          // Each edge once in each direction: closed, and all its faces look to the same side.
          const edges = new Set();
          for (let i = 0; i < geometry.index.count; i += 3) for (let j = 0; j < 3; j++) {
            const edge = `${geometry.index.getX(i + j)}>${geometry.index.getX(i + (j + 1) % 3)}`;
            assert.ok(!edges.has(edge), `${where}: two faces share the edge ${edge} in one direction`);
            edges.add(edge);
          }
          for (const edge of edges) assert.ok(edges.has(edge.split('>').reverse().join('>')), `${where} is open at the edge ${edge}`);
        }
        for (const shell of shellsOf(mesh)) {
          shells++;
          assert.ok(volumeOf(shell) > -1e-9, `${where} is inside out (${volumeOf(shell)})`);
        }
      }
    }
  }
  stage.dispose();
  for (const part of ['stream', 'film', 'splash', 'kabbalah', 'kabbalah-pool', 'pour', 'drop']) assert.ok(parts.has(part), `no scene shows the part "${part}": ${[...parts.keys()].join(', ')}`);
  return `${shells} strands looked at: ${[...parts.keys()].join(', ')}`;
});

await check('blood: dark crimson, glossy, without a glow, one-sided, a plain material', async () => {
  const { stage, scenes, open, blood } = await korbanos();
  const [dark, light] = [new THREE.Color(0x4b0309), new THREE.Color(0x7a0b12)];
  const materials = new Set();
  for (const era of ERAS) for (const scene of scenes(era)) { open(era, scene); for (const mesh of blood()) materials.add(mesh.material); }
  assert.ok(materials.size > 0);
  for (const material of materials) {
    const { color } = material, hex = color.getHexString();
    assert.equal(material.type, 'MeshStandardMaterial');
    assert.equal(material.side, THREE.FrontSide);
    assert.ok(!material.transparent && material.opacity === 1, 'one sees through it');
    assert.ok(material.roughness >= 0.14 && material.roughness <= 0.22, `roughness ${material.roughness}`);
    assert.ok(color.r >= dark.r - 1e-4 && color.r <= light.r + 1e-4, `#${hex} is not between the darkest and the lightest crimson`);
    assert.ok(color.g < color.r * 0.12 && color.b < color.r * 0.15, `#${hex} is not red`);
    assert.ok(material.emissive.getHex() === 0 || material.emissiveIntensity === 0, 'it glows');
    assert.equal(material.onBeforeCompile, THREE.Material.prototype.onBeforeCompile, 'it changes its shader');
    assert.ok('TB_NO_POINT_LIGHTS' in (material.defines ?? {}), 'it counts the lamps');
  }
  stage.dispose();
  return [...materials].map((m) => `#${m.color.getHexString()} ${m.roughness}`).join(', ');
});

await check('blood: no beads: nothing round hangs in the air, and no other mesh wears the colour of blood in a swarm', async () => {
  const { stage, scenes, open, blood } = await korbanos();
  let strands = 0, where = '';
  // What hangs in the air on its own, and what begins at a lip or a neck or ends on a wall.
  const roundest = { free: Infinity, held: Infinity };
  for (const era of ERAS) for (const scene of scenes(era)) {
    open(era, scene);
    const worn = new Set(blood().map((m) => m.material));
    for (const mesh of all(stage.group, (o) => o.isInstancedMesh && seen(o))) {
      const { r, g, b } = mesh.material.color ?? {};
      assert.ok(!worn.has(mesh.material) && !(r > 0.05 && g < r * 0.2 && b < r * 0.2), `${era}/${scene.id}: ${mesh.name} is a swarm in the colour of blood`);
    }
    for (let time = 0; time < 6; time += 0.13) {
      stage.update(time);
      for (const mesh of blood()) {
        if (FILMS.has(partName(mesh))) continue;
        for (const shell of shellsOf(mesh)) {
          if (!isThere(shell)) continue;
          strands++;
          // How long it is against the breadth of a ball of the same volume.
          const box = boxOf(shell.points), long = box.getSize(new THREE.Vector3()).length();
          const wide = Math.cbrt((6 / Math.PI) * volumeOf(shell));
          const ratio = long / wide;
          const kind = partName(mesh) === 'drop' ? 'free' : 'held';
          if (long > 0.012 && ratio < roundest[kind]) { roundest[kind] = ratio; if (kind === 'free') where = `${era}/${scene.id} at ${time.toFixed(2)} s: ${partName(mesh)}, ${(long * 1000).toFixed(0)} mm long`; }
        }
      }
    }
  }
  stage.dispose();
  // A ball has the ratio 1.7: the diagonal of its box against its breadth. A single drop off the finger is drawn out like a tear.
  assert.ok(roundest.free > 2.6 && roundest.free < 20, `a bead: ratio ${roundest.free.toFixed(2)}, ${where}`);
  assert.ok(roundest.held > 2, `a stream or a splash is as short as a ball: ratio ${roundest.held.toFixed(2)}`);
  return `${strands} strands; the shortest drop is ${roundest.free.toFixed(1)} times as long as it is thick (a ball: 1.7): ${where}`;
});

await check('blood: the thrown stream leaves the lip of the Mizrak, thins, falls in an arc and strikes the altar, where the film lies', async () => {
  const { stage, scenes, open, blood } = await korbanos();
  let throws = 0;
  for (const era of ERAS) for (const scene of scenes(era)) {
    open(era, scene);
    const streams = blood().filter((m) => partName(m) === 'stream');
    if (!streams.length) continue;
    const films = blood().filter((m) => partName(m) === 'film').map((m) => boxOf(drawnAt(m)));
    const bowls = all(stage.group, (o) => o.isMesh && seen(o) && /mizrak/.test(`${o.name} ${o.parent?.name}`));
    // The blood of a bird goes to the altar out of the bird itself, without a vessel (Zevachim 6:4-5).
    const bird = /haof/.test(scene.id);
    assert.ok(films.length >= streams.length && (bird || bowls.length), `${era}/${scene.id}: ${streams.length} streams, ${films.length} films, ${bowls.length} bowls`);
    for (const mesh of streams) {
      throws++;
      const where = `${era}/${scene.id}`;
      // The broadest of its strands is the stream. The two others are threads at its edges.
      const main = shellsOf(mesh).sort((a, b) => volumeOf(b) - volumeOf(a))[0];
      const box = boxOf(main.points);
      const metal = bird ? all(stage.group, (o) => o.isMesh && seen(o) && !isBlood(o) && boxOf(drawnAt(o)).expandByScalar(0.1).intersectsBox(box)).flatMap((o) => drawnAt(o)) : bowls.flatMap((b) => drawnAt(b));
      const reach = (p, places) => Math.min(...places.map((q) => p.distanceTo(q)));
      const film = films.map((f) => ({ f, d: Math.min(...main.points.map((p) => f.distanceToPoint(p))) })).sort((a, b) => a.d - b.d)[0];
      const end = main.points.reduce((a, p) => (film.f.distanceToPoint(p) < film.f.distanceToPoint(a) ? p : a));
      const begin = main.points.reduce((a, p) => (p.distanceTo(end) > a.distanceTo(end) ? p : a));
      assert.ok(reach(begin, metal) < 0.05, `${where}: the stream begins ${(reach(begin, metal) * 100).toFixed(1)} cm from what it comes out of`);
      assert.ok(film.d < 0.03, `${where}: the stream ends ${(film.d * 100).toFixed(1)} cm from the film`);
      // The film lies on a wall of the altar: one of its flat sides is as deep as a film is thick, but where it goes round a corner.
      const size = film.f.getSize(new THREE.Vector3());
      assert.ok(Math.min(size.x, size.z) < 0.2 && size.y < 0.9, `${where}: a film of ${show(size)}`);
      const length = begin.distanceTo(end);
      assert.ok(length > 0.3 && length < 4, `${where}: a stream of ${length.toFixed(2)} m`);
      // An arc: in the middle it is above the straight line between its ends.
      const middle = begin.clone().lerp(end, 0.5), nearMiddle = main.points.filter((p) => Math.abs(p.clone().sub(middle).dot(end.clone().sub(begin).normalize())) < length * 0.06);
      const height = nearMiddle.reduce((sum, p) => sum + p.y, 0) / nearMiddle.length;
      assert.ok(height > middle.y + 0.01, `${where}: the stream is ${((height - middle.y) * 100).toFixed(1)} cm above a straight line`);
      // It tapers.
      const breadth = (from, to) => {
        const axis = end.clone().sub(begin).normalize();
        const part = main.points.filter((p) => { const u = p.clone().sub(begin).dot(axis) / length; return u > from && u < to; });
        const across = new THREE.Vector3(-axis.z, 0, axis.x).normalize(), w = part.map((p) => p.dot(across));
        return Math.max(...w) - Math.min(...w);
      };
      assert.ok(breadth(0.75, 0.9) < breadth(0.12, 0.3) * 0.9, `${where}: ${breadth(0.12, 0.3).toFixed(3)} m at the bowl and ${breadth(0.75, 0.9).toFixed(3)} m at the wall`);
      assert.ok(box.min.y > 0, where);
    }
  }
  stage.dispose();
  assert.ok(throws > ERAS.length, `${throws} throws`);
  return `${throws} throws`;
});

await check('blood: it moves, ripples run through it, and each throw ends before the next one begins', async () => {
  const { stage, scenes, open, blood } = await korbanos();
  const scene = scenes('bayis_shlishi').find((s) => s.id === 'olah_2_zerikah');
  open('bayis_shlishi', scene);
  const mesh = blood().find((m) => partName(m) === 'stream');
  const main = () => shellsOf(mesh).sort((a, b) => volumeOf(b) - volumeOf(a))[0];
  const volumes = [];
  let before = null, most = 0;
  for (let time = 0; time < 12; time += 1 / 30) {
    stage.update(time);
    const now = main();
    volumes.push(volumeOf(now));
    if (before && volumes.at(-1) > 1e-7 && volumes.at(-2) > 1e-7) most = Math.max(most, ...now.points.map((p, i) => p.distanceTo(before.points[i])));
    before = now;
  }
  assert.ok(Math.max(...volumes) > 1e-5, 'there is no stream');
  assert.ok(volumes.some((v) => v < 1e-9), 'the stream never ends');
  const starts = volumes.filter((v, i) => i && v > 1e-9 && volumes[i - 1] <= 1e-9).length;
  assert.ok(starts >= 2, `${starts} throws in 12 s`);
  assert.ok(most > 0.002 && most < 0.5, `the blood goes up to ${(most * 100).toFixed(1)} cm from one frame to the next`);
  // The same moment gives the same picture.
  stage.update(1.5); const a = drawnAt(mesh); stage.update(7); stage.update(1.5); const b = drawnAt(mesh);
  assert.ok(a.every((p, i) => p.distanceTo(b[i]) < 1e-6), 'a still of one moment is not always the same');
  stage.dispose();
  return `${starts} throws in 12 s`;
});

await check('blood: at the Kabbalah it falls from the neck into the bowl and gathers inside its rim', async () => {
  const { stage, scenes, open, blood } = await korbanos();
  let seenIn = 0;
  for (const era of ERAS) for (const scene of scenes(era)) {
    open(era, scene);
    const stream = blood().find((m) => partName(m) === 'kabbalah');
    if (!stream) continue;
    let ran = 0, still = 0;
    for (let time = 0; time < 9; time += 0.1) {
      stage.update(time);
      const pool = blood().find((m) => partName(m) === 'kabbalah-pool');
      const main = shellsOf(stream).sort((a, b) => volumeOf(b) - volumeOf(a))[0];
      if (volumeOf(main) < 1e-8 || !pool) { still++; continue; }
      ran++;
      const [box, bowl] = [boxOf(main.points), boxOf(drawnAt(pool))];
      const foot = main.points.reduce((a, p) => (p.y < a.y ? p : a));
      if (box.getSize(new THREE.Vector3()).y < 0.15) continue;
      assert.ok(bowl.distanceToPoint(foot) < 0.03 || foot.y > bowl.max.y, `${era}/${scene.id} at ${time.toFixed(1)} s: the stream ends at ${show(foot)}, beside the blood in the bowl`);
      const vessel = all(pool.parent, (o) => o.isMesh && !isBlood(o)).map((o) => boxOf(drawnAt(o))).reduce((a, b) => a.union(b), new THREE.Box3());
      assert.ok(vessel.clone().expandByScalar(0.004).containsBox(bowl), `${era}/${scene.id} at ${time.toFixed(1)} s: the blood stands over the bowl`);
    }
    assert.ok(ran > 10, `${era}/${scene.id}: it runs in ${ran} of ${ran + still} moments`);
    seenIn++;
  }
  stage.dispose();
  assert.ok(seenIn >= ERAS.length, `${seenIn} scenes`);
  return `${seenIn} scenes`;
});

await check('blood: a change of scene and the end free every geometry of it', async () => {
  const { stage, scenes, open, blood } = await korbanos();
  const made = new Set(), freed = new Set();
  const note = () => { for (const { geometry } of blood()) if (!made.has(geometry)) { made.add(geometry); geometry.addEventListener('dispose', () => freed.add(geometry)); } };
  for (const era of ['bayis_shlishi', 'bayis_sheni', 'mishkan']) for (const scene of scenes(era)) { open(era, scene); note(); }
  assert.ok(made.size > 60, `${made.size} geometries`);
  stage.dispose();
  assert.equal([...made].filter((g) => !freed.has(g)).length, 0, `of ${made.size} geometries some are left`);
  return `${made.size} geometries`;
});

// ---------------------------------------------------------------------------
console.log('2. The four kinds');
// ---------------------------------------------------------------------------

const festival = async (era, event, stageId, quality) => {
  const { buildFestivalStaging } = await load('builders/festivalStaging');
  const staging = buildFestivalStaging(library, new THREE.Group());
  setQuality(quality);
  staging.setQuality(quality);
  staging.setStage(event, stageId, era);
  let time = 0;
  /** Lets files arrive while the clock runs on. */
  const settle = async (done = () => false, rounds = 260) => { for (let i = 0; i < rounds && !done(); i++) { await pause(); staging.update(time += 1 / 30); } };
  const change = (next) => { setQuality(next); staging.setQuality(next); staging.update(time += 1 / 30); };
  return { staging, settle, change, group: staging.group, get time() { return time; }, tick: (dt) => staging.update(time += dt) };
};
/** The simple Lulav of the crowd in Sukkos is part of the merged people. The sculpts are instances of their own. */
const kindsIn = (root) => ({ lulavim: all(root, (o) => o.isInstancedMesh && o.name === 'sculpted lulav' && seen(o)), esrogim: all(root, (o) => o.isInstancedMesh && o.name === 'sculpted esrog' && seen(o)) });

await check('four kinds: on the way round the altar each Kohen has the Lulav in his right hand and the Esrog in his left one', async () => {
  const notes = [];
  for (const [era, quality] of [['bayis_shlishi', 'high'], ['bayis_sheni', 'ultra'], ['bayis_sheni_ezra', 'high'], ['bayis_rishon', 'high']]) {
    const f = await festival(era, 'sukkos', 'sukkos_hoshanos', quality);
    await f.settle(() => kindsIn(f.group).lulavim.length > 0);
    await f.settle(undefined, 40);
    const people = sculptsIn(f.group).filter((s) => /four kinds/.test(s.parent.name));
    const { lulavim, esrogim } = kindsIn(f.group);
    assert.equal(people.length, 8, `${era}: ${people.length} Kohanim`);
    assert.equal(lulavim.length, 1); assert.equal(esrogim.length, 1);
    assert.equal(lulavim[0].count, people.length); assert.equal(esrogim[0].count, people.length);
    for (let k = 0; k < 6; k++) {
      for (let i = 0; i < 9; i++) f.tick(1 / 30);
      f.group.updateMatrixWorld(true);
      const [stems, fruit] = [lulavim[0], esrogim[0]].map((mesh) => Array.from({ length: mesh.count }, (_, i) => drawnAt(mesh, inInstance(mesh, i))));
      for (const person of people) {
        const where = `${era}, ${person.parent.name}`;
        const { right, front } = sidesOf(person.parent), here = placeOf(person.parent);
        const own = (list) => list.map((points) => ({ points, box: boxOf(points) })).sort((a, b) => a.box.getCenter(new THREE.Vector3()).distanceTo(here) - b.box.getCenter(new THREE.Vector3()).distanceTo(here))[0];
        const [lulav, esrog] = [own(stems), own(fruit)];
        const [rightHand, leftHand] = [placeOf(boneOf(person, 'handR')), placeOf(boneOf(person, 'handL'))];
        const nearest = (points, p) => Math.min(...points.map((q) => q.distanceTo(p)));
        // The hands of the skeleton are on the sides that their names say.
        assert.ok(rightHand.clone().sub(here).dot(right) > 0.03 && leftHand.clone().sub(here).dot(right) < -0.03, `${where}: the hands are crossed`);
        assert.ok(nearest(lulav.points, rightHand) < 0.13, `${where}: the Lulav is ${nearest(lulav.points, rightHand).toFixed(2)} m from the right hand`);
        assert.ok(nearest(esrog.points, leftHand) < 0.13, `${where}: the Esrog is ${nearest(esrog.points, leftHand).toFixed(2)} m from the left hand`);
        assert.ok(nearest(lulav.points, rightHand) < nearest(lulav.points, leftHand), `${where}: the Lulav is nearer to the left hand`);
        assert.ok(nearest(esrog.points, leftHand) < nearest(esrog.points, rightHand), `${where}: the Esrog is nearer to the right hand`);
        assert.ok(lulav.box.getCenter(new THREE.Vector3()).sub(here).dot(front) > 0.1, `${where}: the Lulav is behind him`);
        // It stands up, as it grew, and it is longer than four Tefachim. The Esrog is as large as one.
        const size = lulav.box.getSize(new THREE.Vector3());
        assert.ok(size.y > 0.32 && size.y > 1.5 * Math.max(size.x, size.z), `${where}: the Lulav is ${show(size)}`);
        const round = esrog.box.getSize(new THREE.Vector3());
        assert.ok(Math.max(...round.toArray()) > 0.06 && Math.max(...round.toArray()) < 0.17, `${where}: the Esrog is ${show(round)}`);
        // Neither goes through the head or the body.
        const head = placeOf(boneOf(person, 'head')), chest = placeOf(boneOf(person, 'chest'));
        assert.ok(nearest(lulav.points, head) > 0.12 && nearest(lulav.points, chest) > 0.12 && nearest(esrog.points, chest) > 0.12, `${where}: it goes through him`);
        assert.ok(!lulav.box.intersectsBox(esrog.box) || nearest(lulav.points, esrog.box.getCenter(new THREE.Vector3())) > 0.02, `${where}: the Lulav goes through the Esrog`);
      }
    }
    notes.push(`${era} ${people.length}`);
    f.staging.dispose();
  }
  // The circuits belong to the altar in Yerushalayim. The tents show none, and so they fetch nothing.
  network.asked.length = 0;
  const f = await festival('shiloh', 'sukkos', 'sukkos_hoshanos', 'high');
  await f.settle(undefined, 40);
  assert.ok(!network.asked.length && !sculptsIn(f.group).length, `Shiloh fetches ${network.asked.join(', ')}`);
  f.staging.dispose();
  return notes.join(', ');
});

await check('four kinds: the simple ones on low and medium, when the file does not come, and again after a change of quality', async () => {
  network.asked.length = 0;
  const f = await festival('bayis_shlishi', 'sukkos', 'sukkos_hoshanos', 'low');
  await f.settle(undefined, 30);
  const simple = all(f.group, (o) => o.isMesh && seen(o)).map((o) => o.uuid).sort();
  f.change('medium');
  await f.settle(undefined, 30);
  assert.ok(!network.asked.length && !sculptsIn(f.group).length && !kindsIn(f.group).lulavim.length, `low and medium ask for ${network.asked.join(', ')}`);
  // High, ultra before high is here, and back.
  f.change('high');
  await f.settle(() => network.asked.some((p) => p.includes('/lite/')));
  f.change('ultra');
  await f.settle(() => kindsIn(f.group).lulavim.length > 0);
  assert.equal(kindsIn(f.group).lulavim.length, 1);
  const hd = kindsIn(f.group).lulavim[0].geometry.index.count;
  f.change('high');
  await f.settle(() => kindsIn(f.group).lulavim.length > 0 && kindsIn(f.group).lulavim[0].geometry.index.count !== hd);
  assert.ok(kindsIn(f.group).lulavim[0].geometry.index.count < hd, 'high shows the model of ultra');
  f.change('low');
  await f.settle(undefined, 20);
  assert.ok(!sculptsIn(f.group).length && !kindsIn(f.group).lulavim.length, 'low keeps the sculpts');
  assert.equal(all(f.group, (o) => isSculpt(o) || /^sculpted (?:lulav|esrog)$/.test(o.name)).length, 0, 'the sculpts are hidden, not gone');
  assert.deepEqual(all(f.group, (o) => o.isMesh && seen(o)).map((o) => o.uuid).sort(), simple, 'not all the simple people came back');
  f.staging.dispose();

  network.broken = /arba_minim/;
  try {
    const g = await festival('bayis_shlishi', 'sukkos', 'sukkos_hoshanos', 'low');
    await g.settle(undefined, 5);
    const before = all(g.group, (o) => o.isMesh && seen(o)).length;
    g.change('high');
    await g.settle(undefined, 80);
    assert.equal(kindsIn(g.group).lulavim.length, 0);
    assert.equal(sculptsIn(g.group).filter((s) => /four kinds/.test(s.parent.name)).length, 0, 'a Kohen without the four kinds');
    assert.ok(all(g.group, (o) => o.isMesh && seen(o)).length >= before, 'the simple people are gone');
    g.staging.dispose();
  } finally { network.broken = null; }
});

await check('four kinds: in the story of the water pouring eight pilgrims hold them, right and left, and throw with the right hand', async () => {
  const { createStoryStage } = await load('builders/storyStage');
  setQuality('high');
  let thrown = 0, looked = 0;
  for (const scene of ['esrog_feet_pour', 'esrog_pelted']) {
    const stage = createStoryStage();
    stage.setScene(scene, (x, z, y) => [x, y ?? 13.54, z]);
    const own = () => ['nisuch-lulavim-sculpted', 'nisuch-esrogim-sculpted'].map((name) => stage.group.getObjectByName(name));
    for (let i = 0; i < 400 && !own()[0]; i++) { await pause(); stage.update(i / 1e4, i / 1e4); }
    if (!own()[0]) { stage.dispose(); assert.fail(`${scene}: the sculpts never came`); }
    const [lulavim, esrogim] = own();
    assert.equal(lulavim.count, 8); assert.equal(esrogim.count, 8);
    // Every pilgrim of the crowd has a skeleton with the same order of bones: 4 is the left forearm and 6 the right one.
    const men = [...new Set(all(stage.group, (o) => o.isSkinnedMesh && o.skeleton.bones.length === 11).map((o) => o.skeleton))].map(({ bones }) => ({ bones }));
    const palm = (bone) => { bone.updateWorldMatrix(true, false); return new THREE.Vector3(0, -0.3, 0).applyMatrix4(bone.matrixWorld); };
    const first = new Map(), passing = new Map();
    for (let time = 0; time < (scene === 'esrog_pelted' ? 9 : 3); time += 0.1) {
      stage.update(time, time);
      stage.group.updateMatrixWorld(true);
      for (let i = 0; i < 8; i++) {
        const [lulav, esrog] = [lulavim, esrogim].map((mesh) => drawnAt(mesh, inInstance(mesh, i)));
        const nearest = (points, p) => Math.min(...points.map((q) => q.distanceTo(p)));
        const where = `${scene} at ${time.toFixed(1)} s, pilgrim ${i}`;
        // His own man is the one whose hand holds the Lulav.
        if (!first.has(i)) {
          const middle = boxOf(lulav).getCenter(new THREE.Vector3());
          const near = men.map((man) => ({ man, d: Math.min(palm(man.bones[4]).distanceTo(middle), palm(man.bones[6]).distanceTo(middle)) })).sort((a, b) => a.d - b.d).slice(0, 4)
            .map(({ man }) => ({ man, d: Math.min(nearest(lulav, palm(man.bones[4])), nearest(lulav, palm(man.bones[6]))) })).sort((a, b) => a.d - b.d)[0];
          first.set(i, near.man);
          assert.ok(boxOf(lulav).getSize(new THREE.Vector3()).y > 0.3, `${where}: a Lulav of ${show(boxOf(lulav).getSize(new THREE.Vector3()))}`);
        }
        const { bones } = first.get(i), turn = new THREE.Quaternion();
        bones[0].getWorldQuaternion(turn);
        const right = new THREE.Vector3(-1, 0, 0).applyQuaternion(turn);
        const [l, r] = [palm(bones[4]), palm(bones[6])];
        const shoulders = new THREE.Vector3().setFromMatrixPosition(bones[5].matrixWorld).sub(new THREE.Vector3().setFromMatrixPosition(bones[3].matrixWorld));
        assert.ok(shoulders.dot(right) > 0.2, `${where}: the right arm is on the left side`);
        const held = nearest(esrog, l) < 0.14;
        looked++;
        // For the throw the right hand gives the Lulav to the left one and takes the Esrog. That is a moment, no more.
        if (held && nearest(lulav, r) > nearest(lulav, l)) { passing.set(i, (passing.get(i) ?? 0) + 1); assert.ok(passing.get(i) <= 3, `${where}: the Lulav stays in the left hand`); }
        if (!held) thrown++;
        if (scene === 'esrog_feet_pour' || time === 0) {
          assert.ok(held, `${where}: the Esrog is ${nearest(esrog, l).toFixed(2)} m from the left hand`);
          assert.ok(nearest(lulav, r) < 0.12, `${where}: the Lulav is ${nearest(lulav, r).toFixed(2)} m from the right hand`);
          assert.ok(nearest(esrog, l) < nearest(esrog, r), `${where}: the Esrog is in the right hand`);
        }
        // He never lets go of the Lulav: it is in the one hand or in the other, or on the way between them.
        assert.ok(Math.min(nearest(lulav, r), nearest(lulav, l)) < 0.3, `${where}: the Lulav hangs in the air, ${Math.min(nearest(lulav, r), nearest(lulav, l)).toFixed(2)} m from his hands`);
      }
    }
    // The simple ones of these eight are gone, and the others keep theirs. On low all have the simple ones again.
    const simple = all(stage.group, (o) => o.isInstancedMesh && seen(o) && o.count > 8 && Array.from({ length: o.count }, (_, i) => Math.abs(inInstance(o, i).determinant())).filter((d) => d < 1e-12).length === 8);
    assert.equal(simple.length, 2, `${scene}: ${simple.map((o) => o.name).join(', ')}: a simple Lulav and a simple Esrog are put away for each of the eight`);
    setQuality('low');
    stage.update(0.1, 0.1);
    assert.ok(own().every((mesh) => !mesh), 'low keeps the sculpts');
    for (const mesh of simple) assert.ok(Array.from({ length: mesh.count }, (_, i) => Math.abs(inInstance(mesh, i).determinant())).every((d) => d > 1e-12), 'a pilgrim has lost his four kinds');
    setQuality('high');
    stage.dispose();
  }
  assert.ok(thrown > 10, `${thrown} moments without the Esrog in the hand: nobody throws`);
  return `${looked} looks, ${thrown} of them after the throw`;
});

// ---------------------------------------------------------------------------
console.log('3. The festivals');
// ---------------------------------------------------------------------------

/** What an eye sees of a sculpt at its feet: the parts of the body and their lowest place against the ground. */
const partsOf = (sculpt) => {
  const parts = { shoe: [] };
  for (const mesh of all(sculpt, (o) => o.isMesh)) {
    const part = mesh.name === 'shoe' ? 'shoe' : mesh.name.split('_').at(-1);
    (parts[part] ??= []).push(...drawnAt(mesh));
  }
  return parts;
};
/** The bare skin so low that is not a hand: a hand that hangs comes down there when she steps off a stair. */
const skinBelow = (sculpt, height) => {
  const ground = placeOf(sculpt.parent).y, hands = ['handL', 'handR'].map((name) => placeOf(boneOf(sculpt, name)));
  return (partsOf(sculpt).skin ?? []).filter((p) => p.y < ground + height && hands.every((h) => h.distanceTo(p) > 0.24)).length;
};
/** What hangs on the bone of this foot, up to 4.5 cm above its sole, and is not in its shoe. */
const outOfShoe = (sculpt, side) => {
  const shoe = all(boneOf(sculpt, `foot${side}`), (o) => o.name === 'shoe')[0];
  assert.ok(shoe, `${sculpt.parent.name} has no shoe on foot${side}`);
  const room = boxOf(drawnAt(shoe)), out = [];
  let looked = 0;
  for (const mesh of all(sculpt, (o) => o.isSkinnedMesh && /_(?:skin|stocking)$/.test(o.name))) {
    const bone = mesh.skeleton.bones.findIndex(({ name }) => name === `foot${side}`), { skinIndex, skinWeight } = mesh.geometry.attributes;
    drawnAt(mesh).forEach((v, i) => {
      let share = 0;
      for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === bone) share += skinWeight.getComponent(i, k);
      if (share < 0.6 || v.y > room.min.y + 0.045) return;
      looked++;
      if (!room.clone().expandByScalar(0.002).containsPoint(v)) out.push(v);
    });
  }
  return { out, looked };
};
/**
 * The drawn skin and stocking of each foot that is not inside its shoe: in the front of it, or more than 3.5 cm under its rim. Further back and higher the
 * leg comes out. A place is inside a closed skin when a ray from it goes out an odd number of times.
 */
const throughShoes = (sculpt) => {
  sculpt.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), both = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), way = new THREE.Vector3(0.31, 0.93, 0.2).normalize(), out = [];
  let looked = 0;
  for (const shoe of all(sculpt, (o) => o.name === 'shoe')) {
    shoe.geometry.computeBoundingBox();
    const { min, max } = shoe.geometry.boundingBox, leather = new THREE.Mesh(shoe.geometry, both), back = shoe.matrixWorld.clone().invert();
    for (const mesh of all(sculpt, (o) => o.isSkinnedMesh && /_(?:skin|stocking)$/.test(o.name))) {
      const { index, attributes: { skinIndex, skinWeight } } = mesh.geometry, foot = mesh.skeleton.bones.indexOf(shoe.parent), places = new Map();
      const at = (v) => places.get(v) ?? places.set(v, mesh.getVertexPosition(v, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld).applyMatrix4(back)).get(v);
      const share = (v) => [0, 1, 2, 3].reduce((sum, k) => sum + (skinIndex.getComponent(v, k) === foot ? skinWeight.getComponent(v, k) : 0), 0);
      for (let t = 0; t < index.count; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => index.getX(t + k));
        if (share(a) + share(b) + share(c) < 0.2) continue;
        for (const [x, y, z] of [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]]) {
          const q = new THREE.Vector3().addScaledVector(at(a), x).addScaledVector(at(b), y).addScaledVector(at(c), z).divideScalar(x + y + z);
          const toe = (max.z - q.z) / (max.z - min.z);
          looked++;
          if (q.y > max.y - (toe < 0.44 ? 0 : 0.035)) continue;
          if (ray.set(q, way), ray.intersectObject(leather, false).length % 2 === 0) out.push(`${(toe * 100).toFixed(0)}% from the toes, ${(q.y * 100).toFixed(1)} cm up`);
        }
      }
    }
  }
  return { looked, out };
};

await check('festivals: rigged people only in the Second Temple, at most four of a crowd, women covered, shoes only in the city', async () => {
  const { kedushahZoneAt } = await load('data/kedushahZones');
  const found = [];
  const women = { count: 0, covered: 0 };
  for (const [era, stageId, crowd] of [['bayis_sheni', 'sukkos_shiloach_drawing', /by the pool/], ['bayis_sheni', 'sukkos_simchas_beis_hashoeivah', /./], ['bayis_shlishi', 'sukkos_shiloach_drawing', /./], ['bayis_shlishi', 'sukkos_simchas_beis_hashoeivah', /./]]) {
    const f = await festival(era, 'sukkos', stageId, 'high');
    await f.settle(() => sculptsIn(f.group).length >= 8, era === 'bayis_shlishi' ? 90 : 300);
    await f.settle(undefined, 30);
    f.group.updateMatrixWorld(true);
    const people = sculptsIn(f.group), civilians = people.filter((s) => /pilgrim/.test(s.name));
    if (era === 'bayis_shlishi') assert.equal(civilians.length, 0, 'an ancient dress in the days of the Third House');
    else assert.ok(people.some((s) => crowd.test(s.parent.name)), `${era}/${stageId}: nobody is sculpted`);
    const groups = new Map();
    for (const s of civilians) { const name = s.parent.name.replace(/, sculpted.*/, ''); groups.set(name, (groups.get(name) ?? 0) + 1); }
    for (const [name, count] of groups) assert.ok(count <= 4, `${count} of ${name}`);
    for (const s of people) {
      const at = placeOf(s.parent), where = `${era}/${stageId}: ${s.parent.name} ${show(at)}`;
      const { id, level } = kedushahZoneAt(era, at.x / AMAH, at.z / AMAH);
      const inCity = /by the pool/.test(s.parent.name), parts = partsOf(s);
      if (civilians.includes(s)) assert.ok(level < 7, `${where} in ${id}`);
      assert.equal(parts.shoe.length > 0, inCity, `${where}: ${inCity ? 'barefoot in the street' : 'shoes on Har HaBayis (Berachos 9:5)'}`);
      if (inCity) assert.ok(boxOf(parts.shoe).min.y - at.y > -0.012 && boxOf(parts.shoe).min.y - at.y < 0.03, `${where}: the soles are ${(boxOf(parts.shoe).min.y - at.y).toFixed(3)} m above the ground`);
      if (/woman/.test(s.name)) {
        women.count++;
        assert.ok(parts.stocking.length > 100, `${where}: no stockings`);
        assert.equal(skinBelow(s, 0.42), 0, `${where}: bare skin below the knee`);
        const hem = boxOf(parts.cloth).min.y - at.y;
        assert.ok(hem < 0.05, `${where}: the hem is ${(hem * 100).toFixed(1)} cm above the ground`);
        women.covered++;
      }
    }
    found.push(`${stageId.replace('sukkos_', '')} ${era}: ${people.length}`);
    f.staging.dispose();
  }
  assert.ok(women.count > 0 && women.covered === women.count, `${women.count} women`);
  return `${found.join('; ')}; ${women.count} women`;
});

await check('festivals: the end gives back every skeleton', async () => {
  const f = await festival('bayis_sheni', 'sukkos', 'sukkos_shiloach_drawing', 'high');
  await f.settle(() => sculptsIn(f.group).length >= 4);
  const skeletons = skeletonsIn(f.group);
  assert.ok(skeletons.size >= 4);
  const freed = new Set(), dispose = THREE.Skeleton.prototype.dispose;
  THREE.Skeleton.prototype.dispose = function () { freed.add(this); return dispose.call(this); };
  try { f.staging.setStage(null, null, 'bayis_sheni'); } catch { /* This stage has no empty state. */ }
  f.staging.dispose();
  THREE.Skeleton.prototype.dispose = dispose;
  assert.equal([...skeletons].filter((s) => !freed.has(s)).length, 0);
  assert.equal(sculptsIn(f.group).length, 0);
  return `${skeletons.size} skeletons`;
});

// ---------------------------------------------------------------------------
console.log('4. The Pilgrimage Road');
// ---------------------------------------------------------------------------

const { buildJerusalemPilgrims } = await load('builders/jerusalemPilgrims');
const { pilgrimageTreads } = await load('engine/steppedRoad');
const { terrainHeightAt } = await load('engine/scene');
const treads = pilgrimageTreads();
const KINDS = ['man', 'woman', 'elder', 'child'];
const street = (era = 'bayis_sheni', quality = 'high', from = 0) => {
  setQuality(quality);
  const people = buildJerusalemPilgrims(plainLibrary(), terrainHeightAt, { ezra: treads.slice(), herodian: treads.slice(), spur: [], markets: [] });
  const city = new THREE.Group().add(people.group);
  people.setEra(era);
  people.update(from);
  let time = from;
  const camera = new THREE.PerspectiveCamera();
  /** The engine draws the legs, so the street knows where the eye is. */
  const look = (at) => {
    camera.position.copy(at);
    camera.updateMatrixWorld();
    const legs = people.group.getObjectByName('aliyah-laregel-legs');
    legs.onBeforeRender(null, null, camera, legs.geometry, legs.material, null);
  };
  const walkers = () => KINDS.flatMap((kind) => {
    const mesh = people.group.getObjectByName(`aliyah-laregel-${kind}`);
    return mesh ? Array.from({ length: mesh.count }, (_, i) => { const m = inInstance(mesh, i); return { kind, mesh, i, at: new THREE.Vector3().setFromMatrixPosition(m), simple: Math.abs(m.determinant()) > 1e-12 }; }) : [];
  });
  const run = async (at, seconds, step = 1 / 15) => {
    for (let s = 0; s < seconds; s += step) { if (at) look(at); await pause(); people.update(time += step); }
    city.updateMatrixWorld(true);
  };
  return { people, city, group: people.group, look, walkers, run, get time() { return time; }, sculpts: () => sculptsIn(people.group) };
};
/** The place on the road with the most grown walkers within 25 m, a man and a woman among the nearest. Asked while all of them are simple. */
const beside = (s) => {
  const list = s.walkers().filter((w) => w.simple && w.kind !== 'child');
  const near = (w, reach) => list.filter((o) => o.at.distanceTo(w.at) < reach);
  const best = list.filter((w) => ['man', 'woman'].every((kind) => near(w, 5).some((o) => o.kind === kind))).sort((a, b) => near(b, 25).length - near(a, 25).length)[0];
  assert.ok(best, 'no man walks beside a woman');
  return best.at.clone().add(new THREE.Vector3(1.5, 1.6, -1.5));
};
/** Height of the tread below a place. */
const treadAt = ({ x, z }) => {
  let best = null;
  for (const t of treads) {
    const along = (x - t.mx) * Math.cos(t.yaw) - (z - t.mz) * Math.sin(t.yaw), out = Math.abs(along) - t.len / 2;
    if (!best || out < best.out) best = { out, y: t.y };
  }
  return best.y;
};

await check('road: the nearest walkers become sculpts, at most six on high and eight on ultra, within 35 m, and no child', async () => {
  const notes = [];
  for (const [quality, most] of [['high', 6], ['ultra', 8]]) {
    // At this moment seven grown walkers are close together.
    const s = street('bayis_sheni', quality, 262);
    const eye = beside(s);
    let peak = 0, comes = 0, before = 0;
    for (let i = 0; i < 44; i++) {
      await s.run(eye, 0.2);
      const now = s.sculpts().length;
      assert.ok(now <= most, `${now} on ${quality}`);
      comes = Math.max(comes, now - before);
      before = now;
      peak = Math.max(peak, now);
    }
    const people = s.sculpts();
    assert.ok(peak >= Math.min(most, 7), `only ${peak} on ${quality}`);
    assert.ok(people.some((p) => /woman/.test(p.name)) && people.some((p) => /pilgrim_man/.test(p.name)), 'a man and a woman');
    for (const p of people) assert.ok(placeOf(p.parent).distanceTo(eye) < 41, `${p.parent.name} is ${placeOf(p.parent).distanceTo(eye).toFixed(0)} m away`);
    // Each sculpt stands for one simple walker, who is put away, and everyone else is there.
    const away = s.walkers().filter((w) => !w.simple);
    assert.equal(away.length, people.length, `${away.length} simple walkers are put away for ${people.length} sculpts`);
    assert.ok(away.every((w) => w.kind !== 'child'), 'a child became a man');
    notes.push(`${quality} ${peak}`);
    s.people.dispose();
  }
  return notes.join(', ');
});

await check('road: a sculpt is where the simple walker was, looks the way he goes, and keeps his shoes on the treads', async () => {
  const s = street();
  const eye = beside(s);
  await s.run(eye, 5);
  let steps = 0, lowest = 0, highest = 0;
  const last = new Map();
  for (let i = 0; i < 60; i++) {
    await s.run(eye, 1 / 30, 1 / 30);
    for (const p of s.sculpts()) {
      const root = p.parent, at = placeOf(root), was = last.get(root)?.at;
      if (was && last.get(root).p === p) {
        const move = at.clone().sub(was).setY(0);
        assert.ok(move.length() < 0.12, `${root.name} jumps ${move.length().toFixed(2)} m`);
        if (move.length() > 0.005) assert.ok(move.normalize().dot(sidesOf(root).front) > 0.9, `${root.name} walks sideways`);
      }
      last.set(root, { at, p });
      if (i % 6) continue;
      // Of the two feet at least one stands on a tread. Neither is under the paving.
      const gaps = all(p, (o) => o.name === 'shoe').map((shoe) => Math.min(...drawnAt(shoe).map((v) => v.y - treadAt(v))));
      assert.equal(gaps.length, 2, `${root.name} has ${gaps.length} shoes`);
      steps++;
      lowest = Math.min(lowest, ...gaps);
      highest = Math.max(highest, Math.min(...gaps));
    }
  }
  assert.ok(steps > 20, `${steps} looks at the feet`);
  assert.ok(lowest > -0.035, `a shoe is ${(-lowest * 100).toFixed(1)} cm under the paving`);
  assert.ok(highest < 0.05, `somebody floats ${(highest * 100).toFixed(1)} cm above the paving`);
  s.people.dispose();
  return `${steps} looks: from ${(lowest * 1000).toFixed(0)} mm to ${(highest * 1000).toFixed(0)} mm at the foot that stands`;
});

await check('road: women and men are covered: no skin below the knee of a woman, and closed shoes over the feet of all', async () => {
  let women = 0, men = 0, highestHem = 0, looks = 0;
  // Each has sculpts of its own.
  for (const quality of ['high', 'ultra']) {
    const s = street('bayis_sheni', quality);
    const eye = beside(s);
    await s.run(eye, 5);
    for (let i = 0; i < 14; i++) {
      await s.run(eye, 0.17, 0.057);
      for (const p of s.sculpts()) {
        const at = placeOf(p.parent), parts = partsOf(p), shoes = boxOf(parts.shoe);
        if (/woman/.test(p.name)) {
          women++;
          assert.equal(skinBelow(p, 0.42), 0, 'bare skin below her knee');
          assert.ok(parts.stocking.length > 100);
          // Her hem goes round her shoes, also on a step.
          const hem = boxOf(parts.cloth.filter((v) => v.y < at.y + 0.3)).expandByVector(new THREE.Vector3(0.03, 1, 0.03));
          assert.ok(hem.containsBox(shoes), `a shoe comes out from under her hem: ${show(shoes.min)} ${show(shoes.max)}, hem ${show(hem.min)} ${show(hem.max)}`);
          highestHem = Math.max(highestHem, Math.min(...parts.cloth.map((v) => v.y - treadAt(v))));
        } else men++;
        for (const side of ['L', 'R']) {
          const { out, looked } = outOfShoe(p, side);
          assert.ok(looked > 20, `${p.parent.name}: only ${looked} places of foot${side}`);
          assert.equal(out.length, 0, `${p.parent.name}: toes come through the shoe`);
        }
        if (i % 2) continue;
        const { looked, out } = throughShoes(p);
        looks += looked;
        assert.equal(out.length, 0, `${p.parent.name} on ${quality}: the foot comes through the leather ${out[0]}`);
      }
    }
    s.people.dispose();
  }
  assert.ok(women > 5 && men > 5, `${women} looks at women and ${men} at men`);
  assert.ok(highestHem < 0.09, `the lowest place of her hem is ${(highestHem * 100).toFixed(1)} cm above the paving`);
  assert.ok(looks > 2000, `only ${looks} places of the feet`);
  return `${women} looks at women, ${men} at men, ${looks} places of their feet`;
});

await check('road: the legs of a simple walker are wrapped in the cloth of his own robe down to closed shoes', async () => {
  const notes = [];
  for (const era of ['bayis_sheni_ezra', 'bayis_sheni']) {
    const s = street(era, 'medium');
    await s.run(null, 1);
    const legs = s.group.getObjectByName('aliyah-laregel-legs'), { attributes, index } = legs.geometry;
    assert.ok(index, `${era}: the leg has no index`);
    assert.equal(s.sculpts().length, 0);
    const walkers = s.walkers(), box = new THREE.Box3().setFromBufferAttribute(attributes.position);
    const [dye, robe, tone, white] = [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color(1, 1, 1)];
    let cloth = 0, leather = 0;
    for (let i = 0; i < legs.count; i++) {
      const hip = new THREE.Vector3().setFromMatrixPosition(inInstance(legs, i));
      const own = walkers.map((w) => ({ w, d: Math.hypot(w.at.x - hip.x, w.at.z - hip.z) })).sort((x, y) => x.d - y.d)[0];
      assert.ok(own.d < 0.45, `${era}: leg ${i} is ${own.d.toFixed(2)} m from any walker`);
      own.w.mesh.getColorAt(own.w.i, robe);
      legs.getColorAt(i, dye);
      for (let k = 0; k < attributes.position.count; k++) {
        const up = (attributes.position.getY(k) - box.min.y) / (box.max.y - box.min.y);
        // `aDye` says how much of the dye this place takes: all in the cloth, none in the leather.
        const takes = attributes.aDye.getX(k);
        tone.fromBufferAttribute(attributes.color, k).multiply(dye.clone().lerp(white, 1 - takes));
        const shade = [tone.r / robe.r, tone.g / robe.g, tone.b / robe.b];
        if (up > 0.17) {
          cloth++;
          // The dye of the robe, or a shade of it.
          assert.ok(Math.max(...shade) - Math.min(...shade) < 0.05 && shade[0] > 0.5 && shade[0] < 1.02, `${era}: leg ${i} is #${tone.getHexString()} under a robe of #${robe.getHexString()}, ${(up * 100).toFixed(0)} % up`);
        } else if (up < 0.07) {
          leather++;
          assert.ok(Math.max(tone.r, tone.g, tone.b) < 0.16, `${era}: a shoe of #${tone.getHexString()}`);
        }
      }
    }
    assert.ok(cloth > 800 && leather > 500, `${cloth} places on the cloth and ${leather} on the shoes`);
    notes.push(`${era}: ${legs.count} legs`);
    s.people.dispose();
  }
  return notes.join(', ');
});

await check('road: nobody is sculpted on low and medium, in other eras, for the cameras of a reflection, or when nobody looks', async () => {
  network.asked.length = 0;
  for (const [era, quality] of [['bayis_sheni', 'low'], ['bayis_sheni', 'medium'], ['bayis_shlishi', 'ultra'], ['bayis_rishon', 'high']]) {
    const s = street(era, quality);
    const list = s.walkers();
    // The road is walked in the days of the Second Temple and of the Third.
    assert.equal(list.length > 0, /sheni|shlishi/.test(era), `${era}: ${list.length} walkers`);
    if (!list.length) { s.people.dispose(); continue; }
    const eye = list[0].at.clone().add(new THREE.Vector3(2, 1.6, 2));
    await s.run(eye, 2.5);
    assert.equal(s.sculpts().length, 0, `${era} on ${quality}`);
    assert.equal(s.walkers().filter((w) => !w.simple).length, 0);
    s.people.dispose();
  }
  assert.equal(network.asked.filter((p) => /pilgrim_/.test(p)).length, 0, 'the files of the people are fetched for nothing');
  const s = street();
  const cube = new THREE.CubeCamera(0.1, 100, new THREE.WebGLCubeRenderTarget(16)), legs = s.group.getObjectByName('aliyah-laregel-legs');
  cube.position.copy(beside(s));
  cube.updateMatrixWorld(true);
  for (let i = 0; i < 25; i++) { legs.onBeforeRender(null, null, cube.children[0]); await pause(); s.people.update(i / 10); }
  assert.equal(s.sculpts().length, 0, 'a reflection probe brings sculpts');
  s.people.dispose();
});

await check('road: they go home on a lower quality, in another era, far from the eye, when nobody looks and at the end, and leave nothing behind', async () => {
  const s = street();
  const full = async () => { await s.run(beside(s), 5); assert.ok(s.sculpts().length >= 3, `${s.sculpts().length} sculpts`); const bones = skeletonsIn(s.group); assert.ok(bones.size >= 3, `${bones.size} skeletons`); return bones; };
  const freed = new Set(), dispose = THREE.Skeleton.prototype.dispose;
  THREE.Skeleton.prototype.dispose = function () { freed.add(this); return dispose.call(this); };
  const gone = (what, skeletons) => {
    assert.equal(all(s.group, isSculpt).length, 0, `${what}: sculpts are left`);
    assert.equal(s.walkers().filter((w) => !w.simple).length, 0, `${what}: a simple walker did not come back`);
    assert.equal([...skeletons].filter((k) => !freed.has(k)).length, 0, `${what}: skeletons are left`);
  };
  try {
    const walkersOnly = () => s.group.children.filter((o) => o.name !== 'street-props').length, children = walkersOnly(), first = s.group.children[0];
    let bones = await full();
    assert.equal(walkersOnly(), children, 'the street has more children than before');
    assert.equal(s.group.children[0], first);
    setQuality('low'); s.people.update(s.time + 0.01); s.people.update(s.time + 0.02);
    gone('low', bones);
    setQuality('high');
    bones = await full();
    await s.run(new THREE.Vector3(500, 100, -500), 0.6);
    gone('far away', bones);
    bones = await full();
    await s.run(null, 8);
    gone('nobody looks', bones);
    bones = await full();
    s.people.setEra('bayis_rishon'); s.people.update(s.time + 0.1);
    gone('another era', bones);
    s.people.setEra('bayis_sheni'); s.people.update(s.time + 0.2);
    bones = await full();
    s.people.dispose();
    assert.equal([...bones].filter((k) => !freed.has(k)).length, 0, 'disposal leaves skeletons');
    assert.equal(all(s.group, isSculpt).length, 0);
  } finally { THREE.Skeleton.prototype.dispose = dispose; }
});

await check('road: one who stands at the limit does not flicker, and at most one person comes at a time', async () => {
  const s = street();
  const eye = beside(s);
  await s.run(eye, 4);
  const history = new Map();
  let frames = 0;
  for (let i = 0; i < 120; i++) {
    await s.run(eye, 1 / 15);
    frames++;
    for (const root of all(s.group, (o) => /^aliyah-laregel-sculpted-/.test(o.name))) {
      const on = sculptsIn(root).length, h = history.get(root) ?? { on, changes: 0 };
      if (h.on !== on) h.changes++;
      h.on = on;
      history.set(root, h);
    }
  }
  assert.ok(Math.max(...[...history.values()].map((h) => h.changes)) <= 3, `${[...history.values()].map((h) => h.changes).join(', ')} changes in ${(frames / 15).toFixed(0)} s`);
  s.people.dispose();
});

await check('road: the sculpts cost at most 100 000 triangles', async () => {
  const notes = [];
  for (const quality of ['high', 'ultra']) {
    const s = street('bayis_sheni', quality, 262);
    await s.run(beside(s), 6);
    const tris = s.sculpts().reduce((sum, p) => sum + all(p, (o) => o.isMesh).reduce((n, o) => n + o.geometry.index.count / 3, 0), 0);
    assert.ok(tris > 5000 && tris < 100_000, `${tris} on ${quality}`);
    notes.push(`${quality} ${tris} for ${s.sculpts().length}`);
    s.people.dispose();
  }
  return notes.join(', ');
});

// ---------------------------------------------------------------------------
console.log('5. The engine');
// ---------------------------------------------------------------------------

await check('engine: the scenes ask for the loaders only when they need them', async () => {
  for (const name of ['festivalStaging', 'storyStage', 'jerusalemPilgrims']) {
    await load(`builders/${name}`);
    const result = await vite.transformRequest(`/src/builders/${name}.ts`, { ssr: true });
    const heavy = /sculptedHumanLoader|sculptedOrnamentLoader|assetLibrary|GLTFLoader/;
    assert.deepEqual(result.deps.filter((d) => heavy.test(d)), [], `${name} loads it at once`);
    assert.ok(result.dynamicDeps.some((d) => /sculptedHumanLoader/.test(d)), `${name} never asks for the people`);
  }
  // The two would wait for each other in the built page, and the page would never start.
  const people = await vite.transformRequest('/src/builders/sculptedHumanLoader.ts', { ssr: true });
  assert.deepEqual([...people.deps, ...(people.dynamicDeps ?? [])].filter((d) => /humanFigures/.test(d)), []);
});

await check('engine: all that is new is indexed, one-sided and without a fallback on WebGPU', async () => {
  const { createTslSceneBridge } = await load('materials/tslShaders');
  const v3 = () => ({ value: new THREE.Vector3() }), color = () => ({ value: new THREE.Color() });
  const bridge = createTslSceneBridge({ skyUniforms: {
    uTime: { value: 0 }, uSunDirection: v3(), uGlowDirection: v3(), uSunRadiance: color(), uZenith: color(), uMiddle: color(), uHorizonSun: color(), uHorizonAnti: color(),
    uGlow: color(), uCloudLit: color(), uCloudShade: color(), uDisc: v3(), uClouds: { value: 0 }, uStars: { value: 0 }, uMist: { value: new THREE.Vector4() },
  } });
  let meshes = 0;
  const look = (root, wanted) => {
    const own = all(root, (o) => o.isMesh && wanted(o));
    assert.ok(own.length > 0);
    for (const mesh of own) {
      assert.ok(mesh.geometry.index, `${mesh.name} has no index`);
      assert.equal(mesh.material.side, THREE.FrontSide, mesh.name);
      assert.ok('TB_NO_POINT_LIGHTS' in (mesh.material.defines ?? {}), `${mesh.name} counts the lamps`);
      assert.equal(mesh.material.onBeforeCompile, THREE.Material.prototype.onBeforeCompile, `${mesh.name} changes its shader`);
    }
    bridge.upgradeObject(root);
    for (const mesh of own) {
      meshes++;
      assert.ok(!mesh.material.userData?.tslFallback, `${mesh.name} falls back`);
      assert.ok(mesh.material.isNodeMaterial || mesh.material.isMeshStandardMaterial, mesh.name);
    }
  };
  const { stage, scenes, open } = await korbanos();
  open('bayis_shlishi', scenes('bayis_shlishi').find((s) => s.id === 'olah_2_zerikah'));
  look(stage.group, isBlood);
  stage.dispose();
  const f = await festival('bayis_shlishi', 'sukkos', 'sukkos_hoshanos', 'high');
  await f.settle(() => kindsIn(f.group).lulavim.length > 0);
  look(f.group, (o) => inSculpt(o) || /^sculpted (?:lulav|esrog)$/.test(o.name));
  f.staging.dispose();
  const s = street();
  await s.run(beside(s), 5);
  look(s.group, inSculpt);
  s.people.dispose();
  bridge.dispose();
  return `${meshes} meshes, 0 fallbacks`;
});

await vite.close();
assert.ok(ran > 0, 'no check has this name');
console.log(failures.length ? `\n${failures.length} failed: ${failures.join('; ')}` : ONLY ? `\nThe ${ran} chosen checks passed. The others did not run` : `\nAll ${ran} checks passed`);
process.exit(failures.length ? 1 : 0);
