/**
 * Regression suite of Cycle 19A: the second sculpts of the Kohen Gadol and of the Kohen in white linen (`author-forge-v2-kohanim.mjs`).
 *
 *   1. Files: licence, budgets, packed and indexed geometry, the names that the app looks for, and vertex buffers.
 *   2. Skeleton: the same twenty bones as every other person, whole and finite weights, bare feet on y = 0, the face to +Z.
 *   3. Baked pictures: relief, shade, roughness and colour that come from a sculpt and are not flat, no two faces on one place of the
 *      picture, and more of the picture for the face, the beard, the headwear and the chest than for the back and the hem.
 *   4. Garments: what lies in front and behind, and no garment or hand that goes through another one, in 960 moments of each person.
 *   5. The WebGPU bridge takes both without a fallback.
 *
 * The letters on the stones, the bells of the hem, the bare soles and the scenes are read by `test-forge-phase2-humans.mjs`.
 *
 *   node scripts/test-cycle19a-forge-v2-kohanim.mjs [words of a check] [--models=another folder with lite/ and hd/] [--masters=folder]
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

if (isMainThread) process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const args = process.argv.slice(2);
const option = (name, otherwise) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? otherwise;
const MODELS = workerData?.models ?? option('models', 'public/models');
const MASTERS = option('masters', 'assets-src/models');

const GPL = 'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE';
const [LAVAN, GADOL] = ['kohen_lavan', 'kohen_gadol'];
const TIERS = ['lite', 'hd'];
const PARTS = { [LAVAN]: ['cloth', 'eyes', 'hair', 'skin', 'trim'], [GADOL]: ['cloth', 'eyes', 'gems', 'hair', 'meil', 'skin', 'trim'] };
const BUDGET = {
  [LAVAN]: { lite: { tris: 5500, bytes: 240e3 }, hd: { tris: 11500, bytes: 1050e3 } },
  [GADOL]: { lite: { tris: 5500, bytes: 310e3 }, hd: { tris: 11500, bytes: 1280e3 } },
};
/** Each bone and the one from which it hangs. */
const PARENT = {
  root: null, pelvis: 'root', spine: 'pelvis', chest: 'spine', neck: 'chest', head: 'neck',
  ...Object.fromEntries(['L', 'R'].flatMap((s) => [['shoulder', 'chest'], ['upperArm', `shoulder${s}`], ['forearm', `upperArm${s}`], ['hand', `forearm${s}`], ['thigh', 'pelvis'], ['shin', `thigh${s}`], ['foot', `shin${s}`]].map(([bone, from]) => [bone + s, from]))),
};
const fileOf = (kind, tier) => `${MODELS}/${tier}/hero_${kind}_sculpt.glb`;

// ---------------------------------------------------------------------------
// Reading a file
// ---------------------------------------------------------------------------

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
  return { gltf, imageOf, bytes: data.length };
};
const trianglesIn = (gltf) => gltf.meshes.flatMap((m) => m.primitives).reduce((n, p) => n + gltf.accessors[p.indices].count / 3, 0);

/** Node has no decoder for pictures. The loader gets empty ones; the checks of the pictures read the bytes themselves. */
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event {};
globalThis.createImageBitmap = async () => ({ width: 4, height: 4, close() {} });
const load = async (kind, tier) => {
  const data = fs.readFileSync(fileOf(kind, tier));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
  scene.updateMatrixWorld(true);
  return new Person(scene);
};

/** One person: the bones, and for each part the vertices with their weights and the place of each vertex in the pose of the moment. */
class Person {
  constructor(scene) {
    this.scene = scene;
    this.bones = {};
    this.parts = {};
    const v = new THREE.Vector3();
    scene.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
      if (!o.isSkinnedMesh) return;
      const { position, uv, skinIndex, skinWeight } = o.geometry.attributes;
      const n = position.count;
      const part = { mesh: o, n, index: Uint32Array.from(o.geometry.index.array), rest: new Float64Array(n * 3), at: new Float64Array(n * 3), uv: new Float64Array(n * 2), joints: new Uint8Array(n * 4), weights: new Float64Array(n * 4) };
      o.material.map?.updateMatrix();
      const turn = o.material.map?.matrix;
      const t = new THREE.Vector2();
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(position, i).toArray(part.rest, i * 3);
        t.fromBufferAttribute(uv, i);
        if (turn) t.applyMatrix3(turn);
        t.toArray(part.uv, i * 2);
        for (let k = 0; k < 4; k++) { part.joints[i * 4 + k] = skinIndex.getComponent(i, k); part.weights[i * 4 + k] = skinWeight.getComponent(i, k); }
      }
      part.bone = Array.from({ length: n }, (_, i) => { let best = 0; for (let k = 1; k < 4; k++) if (part.weights[i * 4 + k] > part.weights[i * 4 + best]) best = k; return o.skeleton.bones[part.joints[i * 4 + best]].name; });
      this.parts[o.name.split('_').at(-1)] = part;
    });
    this.pose();
    for (const part of Object.values(this.parts)) part.still = part.at.slice();
    const joint = (name) => new THREE.Vector3().setFromMatrixPosition(this.bones[name].matrixWorld);
    this.arms = Object.fromEntries(['L', 'R'].map((side) => { const wrist = joint(`hand${side}`); return [side, { wrist, along: wrist.clone().sub(joint(`forearm${side}`)).normalize() }]; }));
  }

  /** Puts every vertex where the bones carry it now. */
  pose() {
    this.scene.updateMatrixWorld(true);
    const m = new THREE.Matrix4();
    for (const part of Object.values(this.parts)) {
      const { mesh, n, rest, at, joints, weights } = part;
      const moves = mesh.skeleton.bones.map((bone, i) => m.multiplyMatrices(bone.matrixWorld, mesh.skeleton.boneInverses[i]).premultiply(mesh.bindMatrixInverse).multiply(mesh.bindMatrix).premultiply(mesh.matrixWorld).toArray());
      for (let i = 0; i < n; i++) {
        const [x, y, z] = [rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]];
        let [a, b, c] = [0, 0, 0];
        for (let k = 0; k < 4; k++) {
          const w = weights[i * 4 + k];
          if (!w) continue;
          const e = moves[joints[i * 4 + k]];
          a += w * (e[0] * x + e[4] * y + e[8] * z + e[12]);
          b += w * (e[1] * x + e[5] * y + e[9] * z + e[13]);
          c += w * (e[2] * x + e[6] * y + e[10] * z + e[14]);
        }
        at[i * 3] = a; at[i * 3 + 1] = b; at[i * 3 + 2] = c;
      }
    }
  }

  /** The separate pieces of a part at rest: the numbers of their triangles, their middle, and the volume that they enclose. Vertices at one place belong together. */
  pieces(name) {
    const { index, still, n } = this.parts[name];
    const parent = Uint32Array.from({ length: n }, (_, i) => i);
    const top = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
    const seen = new Map();
    for (let i = 0; i < n; i++) { const key = [0, 1, 2].map((k) => Math.round(still[i * 3 + k] * 5000)).join(); if (seen.has(key)) parent[top(i)] = top(seen.get(key)); else seen.set(key, i); }
    for (let t = 0; t < index.length; t += 3) for (const k of [1, 2]) parent[top(index[t])] = top(index[t + k]);
    const all = new Map();
    for (let t = 0; t < index.length; t += 3) { const id = top(index[t]); if (!all.has(id)) all.set(id, []); all.get(id).push(t); }
    return [...all.values()].map((faces) => {
      const box = new THREE.Box3(), p = new THREE.Vector3(), corner = (i) => new THREE.Vector3().fromArray(still, i * 3);
      for (const t of faces) for (let k = 0; k < 3; k++) box.expandByPoint(p.fromArray(still, index[t + k] * 3));
      const middle = box.getCenter(new THREE.Vector3());
      const volume = faces.reduce((sum, t) => { const [a, b, c] = [0, 1, 2].map((k) => corner(index[t + k]).sub(middle)); return sum + a.dot(b.cross(c)) / 6; }, 0);
      return { faces, middle, volume };
    });
  }

  /** The triangles of the two sleeves, which are pieces of their own beside the gown. */
  get sleeves() { return (this.ownSleeves ??= new Set(this.pieces('cloth').filter(({ middle }) => Math.abs(middle.x) > 0.1 && middle.y < 1.3).flatMap(({ faces }) => faces))); }

  /** How far beyond the wrist a point lies along the arm at rest, in metres, and how far from the line through elbow and wrist. */
  beyondWrist(side, places, i) {
    const { wrist, along } = this.arms[side];
    const p = new THREE.Vector3().fromArray(places, i * 3).sub(wrist);
    const far = p.dot(along);
    return { far, aside: p.addScaledVector(along, -far).length() };
  }

  /** The triangles of the skin from 8 mm before the wrist to the tips of the fingers. Which bone moves them does not matter. */
  get hands() {
    const { index, still } = this.parts.skin;
    const isHand = (i) => { const { far, aside } = this.beyondWrist(still[i * 3] > 0 ? 'L' : 'R', still, i); return far > -0.008 && far < 0.25 && aside < 0.12; };
    return (this.ownHands ??= Array.from({ length: index.length / 3 }, (_, t) => t * 3).filter((t) => [0, 1, 2].every((k) => isHand(index[t + k]))));
  }

  /** The numbers of the triangles of a part of which all three corners hang mostly on bones that `wanted` names. */
  faces(part, wanted = /./) {
    const { index, bone } = this.parts[part];
    const list = [];
    for (let t = 0; t < index.length; t += 3) if (wanted.test(bone[index[t]]) && wanted.test(bone[index[t + 1]]) && wanted.test(bone[index[t + 2]])) list.push(t);
    return list;
  }
}

// ---------------------------------------------------------------------------
// Movement: which garment comes through which
// ---------------------------------------------------------------------------

const TRUNK = /^(?!hand|forearm|upperArm|shoulder)/, ARM = /^(?:hand|forearm)/, NECK = /^(?:neck|chest|head|spine)/;
/** What lies over what. The Me'il lies over the Kesones, and the Efod, the Cheshev, the Choshen and the stones over the Me'il. */
const LAYERS = {
  [LAVAN]: [['trim', 'cloth', TRUNK], ['cloth', 'skin', ARM], ['cloth', 'skin', NECK]],
  [GADOL]: [['meil', 'cloth', TRUNK], ['trim', 'meil', TRUNK], ['gems', 'meil', TRUNK], ['gems', 'trim', TRUNK], ['cloth', 'skin', ARM], ['cloth', 'skin', NECK]],
};
/** The modes of the gait, how fast he goes, and how many moments of each are measured: 480 for each file. `carry` is the pose with a vessel. */
const MOVES = [['idle', 'idle', 0, 40], ['walk', 'walk', 0.7, 70], ['walk', 'walk', 1.2, 50], ['bow', 'prayer_bow', 0, 100], ['blessing', 'blessing', 0, 80], ['carry', 'avodah_hold', 0, 80], ['semichah', 'semichah', 0, 60]];
/** What comes through a garment lies close before it, at least at the edge of the place. Further away it is another garment. */
const REACH = 0.02;

/** Where a ray from `o` along the unit vector `d` meets a triangle from its front or its back, or -1. */
const meets = (at, a, b, c, ox, oy, oz, dx, dy, dz) => {
  const [ax, ay, az] = [at[a], at[a + 1], at[a + 2]];
  const e1x = at[b] - ax, e1y = at[b + 1] - ay, e1z = at[b + 2] - az, e2x = at[c] - ax, e2y = at[c + 1] - ay, e2z = at[c + 2] - az;
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-14) return -1;
  const tx = ox - ax, ty = oy - ay, tz = oz - az;
  const u = (tx * px + ty * py + tz * pz) / det;
  if (u < 0 || u > 1) return -1;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const v = (dx * qx + dy * qy + dz * qz) / det;
  if (v < 0 || u + v > 1) return -1;
  return (e2x * qx + e2y * qy + e2z * qz) / det;
};
const normalAt = (at, a, b, c) => {
  const e1x = at[b] - at[a], e1y = at[b + 1] - at[a + 1], e1z = at[b + 2] - at[a + 2], e2x = at[c] - at[a], e2y = at[c + 1] - at[a + 1], e2z = at[c + 2] - at[a + 2];
  const n = [e1y * e2z - e1z * e2y, e1z * e2x - e1x * e2z, e1x * e2y - e1y * e2x];
  const size = Math.hypot(...n);
  return size > 0 ? [n[0] / size, n[1] / size, n[2] / size, size / 2] : [0, 0, 0, 0];
};
/**
 * How much of the garment `outer`, in cm², is hidden because the outer side of `inner` stands up to 2 cm in front of it, and how far. Two
 * layers keep their neighbours when he moves, so each triangle is compared only with those that lie within 8 cm of it at rest.
 */
const layer = (person, outerPart, innerPart, bones) => {
  const [outer, inner] = [person.parts[outerPart], person.parts[innerPart]];
  const box = (part, t) => { const c = [0, 1, 2].map((k) => part.index[t + k] * 3); return [0, 1, 2].flatMap((axis) => { const v = c.map((i) => part.still[i + axis]); return [Math.min(...v), Math.max(...v)]; }); };
  // The sleeves come out through the openings of the Me'il, so only the gown counts as cloth under a garment, and only the sleeves as cloth over an arm.
  const fits = (part) => (t) => part !== 'cloth' || person.sleeves.has(t) === (bones === ARM);
  const others = person.faces(innerPart, bones).filter(fits(innerPart)).map((t) => ({ t, b: box(inner, t) }));
  // The skin touches the edge of the collar, and nothing of it may show below that.
  const pairs = person.faces(outerPart, bones).filter(fits(outerPart)).filter((t) => bones !== NECK || box(outer, t)[3] < 1.462).map((t) => {
    const b = box(outer, t);
    return { t, near: Uint32Array.from(others.filter(({ b: o }) => [0, 2, 4].every((k) => o[k] < b[k + 1] + 0.05 && o[k + 1] > b[k] - 0.05)).map((o) => o.t)) };
  }).filter((p) => p.near.length);
  return () => {
    let [area, deep, where] = [0, 0, null];
    const { at, index } = outer;
    const normals = new Map();
    for (const { t, near } of pairs) {
      const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
      const [nx, ny, nz, size] = normalAt(at, a, b, c);
      if (size < 1e-8) continue;
      for (const [u, v, w] of [[4, 1, 1], [1, 4, 1], [1, 1, 4], [2, 2, 2]]) {
        const [x, y, z] = [0, 1, 2].map((k) => (at[a + k] * u + at[b + k] * v + at[c + k] * w) / 6);
        // The nearest face counts. The inner side of a sleeve looks at the arm, and behind that face lies the far side of the arm.
        let [first, face] = [REACH, -1];
        for (const s of near) {
          const far = meets(inner.at, inner.index[s] * 3, inner.index[s + 1] * 3, inner.index[s + 2] * 3, x, y, z, nx, ny, nz);
          if (far > 1e-6 && far < first) [first, face] = [far, s];
        }
        if (face < 0) continue;
        if (!normals.has(face)) normals.set(face, normalAt(inner.at, inner.index[face] * 3, inner.index[face + 1] * 3, inner.index[face + 2] * 3));
        const m = normals.get(face);
        if (m[0] * nx + m[1] * ny + m[2] * nz < 0.5) continue;
        area += size / 4;
        if (first > deep) [deep, where] = [first, [x, y, z]];
      }
    }
    return { area: area * 1e4, deep: deep * 1e3, where };
  };
};
/**
 * How many pairs of triangles cut through each other, an edge of one through the other: those of the hands and of all that is worn, and those of the
 * sleeves below the elbow and of what is worn on the body.
 */
const armsThrough = (person, kind) => {
  const { skin, cloth } = person.parts;
  const worn = PARTS[kind].filter((p) => p !== 'skin' && p !== 'eyes');
  const list = (part, keep = () => true) => ({ part: person.parts[part], name: part, faces: person.faces(part).filter(keep) });
  const body = worn.map((part) => list(part, (t) => part !== 'cloth' || !person.sleeves.has(t)));
  const arms = [
    { what: 'a hand', part: skin, faces: person.hands, wear: [...body, { ...list('cloth', (t) => person.sleeves.has(t)), name: 'its sleeve' }] },
    { what: 'a sleeve', part: cloth, faces: person.faces('cloth', ARM).filter((t) => person.sleeves.has(t)), wear: body },
  ];
  const boxOf = (part, t, out) => {
    for (let axis = 0; axis < 3; axis++) {
      const [p, q, r] = [part.at[part.index[t] * 3 + axis], part.at[part.index[t + 1] * 3 + axis], part.at[part.index[t + 2] * 3 + axis]];
      out[axis * 2] = Math.min(p, q, r); out[axis * 2 + 1] = Math.max(p, q, r);
    }
    return out;
  };
  const apart = (a, b) => a[0] > b[1] || a[1] < b[0] || a[2] > b[3] || a[3] < b[2] || a[4] > b[5] || a[5] < b[4];
  const cuts = (p, t, q, s) => {
    const [d, e, f] = [q.index[s] * 3, q.index[s + 1] * 3, q.index[s + 2] * 3];
    for (let k = 0; k < 3; k++) {
      const [a, b] = [p.index[t + k] * 3, p.index[t + (k + 1) % 3] * 3];
      const [x, y, z] = [p.at[b] - p.at[a], p.at[b + 1] - p.at[a + 1], p.at[b + 2] - p.at[a + 2]];
      const long = Math.hypot(x, y, z);
      if (long < 1e-9) continue;
      const far = meets(q.at, d, e, f, p.at[a], p.at[a + 1], p.at[a + 2], x / long, y / long, z / long);
      if (far >= 0 && far <= long) return true;
    }
    return false;
  };
  return () => {
    const found = {};
    for (const { what, part: arm, faces: limb, wear } of arms) for (const side of [1, -1]) {
      const own = limb.filter((t) => Math.sign(arm.still[arm.index[t] * 3]) === side).map((t) => ({ t, b: boxOf(arm, t, new Float64Array(6)) }));
      const all = own[0].b.slice();
      for (const { b } of own) for (let k = 0; k < 6; k += 2) { all[k] = Math.min(all[k], b[k]); all[k + 1] = Math.max(all[k + 1], b[k + 1]); }
      const b = new Float64Array(6);
      for (const { part, name, faces } of wear) for (const s of faces) {
        if (apart(boxOf(part, s, b), all)) continue;
        for (const h of own) if (!apart(h.b, b) && (cuts(arm, h.t, part, s) || cuts(part, s, arm, h.t))) { const key = `${what} cuts ${name}`; found[key] ??= { n: 0, where: [0, 1, 2].map((k) => (b[k * 2] + b[k * 2 + 1]) / 2) }; found[key].n++; }
      }
    }
    return found;
  };
};

/** Measures one file in every pose. It runs in a thread of its own. */
const movement = async ({ kind, tier }) => {
  const { createHumanGait } = await import('../src/builders/humanRigGait.ts');
  const person = await load(kind, tier);
  const gait = createHumanGait(person.scene, { phase: 3, belowTzitz: kind === GADOL });
  const layers = LAYERS[kind].map(([outer, inner, bones]) => ({ name: `${inner} through ${outer}`, look: layer(person, outer, inner, bones), most: { area: 0, deep: 0, pose: '' } }));
  const arms = armsThrough(person, kind);
  const touched = {};
  let moments = 0;
  const measure = (pose) => {
    for (const { look, most } of layers) { const now = look(); most.deep = Math.max(most.deep, now.deep); if (now.area > most.area) Object.assign(most, { area: now.area, pose, where: now.where }); }
    for (const [key, { n, where }] of Object.entries(arms())) if (n > (touched[key]?.n ?? 0)) touched[key] = { n, pose, where };
    moments++;
  };
  measure('rest');
  const rest = { layers: layers.map(({ name, most }) => ({ name, ...most })), touched: structuredClone(touched) };
  let clock = 0;
  for (const [pose, mode, speed, count] of MOVES) {
    // The way into a pose is measured too, so the clock runs on from the pose before it.
    for (let i = 0; i < count; i++) { for (let k = 0; k < 2; k++) gait.update(clock += 1 / 30, 1 / 30, speed, mode); person.pose(); measure(pose); }
  }
  return { rest, layers: layers.map(({ name, most }) => ({ name, ...most })), touched, moments: moments - 1 };
};

if (!isMainThread) {
  parentPort.postMessage(await movement(workerData));
  process.exit(0);
}

// ---------------------------------------------------------------------------
const ONLY = args.find((a) => !a.startsWith('--'));
const failures = [];
let passed = 0;
const check = async (name, fn) => {
  if (ONLY && !new RegExp(ONLY, 'i').test(name)) return;
  const from = performance.now();
  try {
    const note = await fn();
    passed++;
    console.log(`  PASS  ${name}${note ? ` — ${note}` : ''} (${((performance.now() - from) / 1000).toFixed(1)} s)`);
  } catch (err) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${String(err?.message ?? err).split('\n').slice(0, 16).join('\n        ')}`);
  }
};
const everyFile = async (visit) => { const notes = []; for (const kind of [GADOL, LAVAN]) for (const tier of TIERS) { const note = await visit(kind, tier, `${kind} ${tier}`); if (note) notes.push(`${kind.slice(6)} ${tier}: ${note}`); } return notes.join('; '); };
const people = {};
const personOf = (kind, tier) => (people[`${kind}/${tier}`] ??= load(kind, tier));
const mm = (x) => (x * 1000).toFixed(1);

console.log('1. Files');

await check('files: triangles and bytes are within the budget, and lite is smaller than hd', () => everyFile((kind, tier, what) => {
  const { gltf, bytes } = readGlb(fileOf(kind, tier));
  const tris = trianglesIn(gltf);
  const { tris: mostTris, bytes: mostBytes } = BUDGET[kind][tier];
  assert.ok(tris <= mostTris, `${what}: ${tris} triangles, and ${mostTris} are allowed`);
  assert.ok(bytes <= mostBytes, `${what}: ${bytes} bytes, and ${mostBytes} are allowed`);
  if (tier === 'hd') { const lite = readGlb(fileOf(kind, 'lite')); assert.ok(trianglesIn(lite.gltf) < tris && lite.bytes < bytes, `${kind}: lite is not smaller than hd`); }
  return `${tris} triangles, ${bytes} bytes`;
}));

await check('files: GPL-3.0-or-later in the masters and in both tiers, from this pipeline, with plain indexed masters', () => {
  const notes = [];
  for (const kind of [GADOL, LAVAN]) {
    for (const tier of TIERS) assert.ok(readGlb(fileOf(kind, tier)).gltf.asset.copyright?.includes(GPL), `${kind} ${tier}: no licence`);
    const { gltf, bytes } = readGlb(`${MASTERS}/hero_${kind}_sculpt.glb`);
    assert.match(gltf.asset.copyright ?? '', /GPL-3\.0-or-later/, `${kind}: the master has no licence`);
    assert.match(gltf.asset.generator ?? '', /author-forge-v2-kohanim/, `${kind}: the master does not come from the pipeline of this cycle`);
    assert.deepEqual((gltf.extensionsUsed ?? []).filter((e) => /meshopt|draco|quantization/i.test(e)), [], `${kind}: the master is packed`);
    for (const { primitives } of gltf.meshes) for (const p of primitives) { assert.ok(p.indices !== undefined, `${kind}: a mesh of the master has no index`); assert.equal(gltf.accessors[p.attributes.POSITION].componentType, 5126); }
    notes.push(`${kind.slice(6)}: ${trianglesIn(gltf)} triangles, ${(bytes / 1e6).toFixed(2)} MB`);
  }
  return `masters: ${notes.join(', ')}`;
});

await check('files: the names of nodes, meshes, materials and pictures are those that the app and the older suites look for', () => everyFile((kind, tier, what) => {
  const { gltf } = readGlb(fileOf(kind, tier));
  const parts = PARTS[kind].map((p) => `${kind}_${p}`);
  assert.deepEqual(gltf.nodes.map((n) => n.name).sort(), [...Object.keys(PARENT), ...parts, `${kind}_rig`].sort(), what);
  assert.deepEqual(gltf.meshes.map((m) => m.name).sort(), parts, what);
  assert.deepEqual(gltf.materials.map((m) => m.name).sort(), parts, what);
  assert.deepEqual(gltf.images.map((i) => i.name), ['albedo', 'normal', 'orm'].map((m) => `${kind}_${m}`), what);
}));

await check('files: indexed, packed with Meshopt, one-sided and opaque, and at most eight vertex buffers for each mesh', () => everyFile((kind, tier, what) => {
  const { gltf } = readGlb(fileOf(kind, tier));
  assert.ok(gltf.extensionsRequired.includes('EXT_meshopt_compression'), `${what}: not packed`);
  for (const { name, primitives } of gltf.meshes) {
    assert.equal(primitives.length, 1, `${what}: ${name}`);
    const [{ attributes, indices, mode }] = primitives;
    assert.ok(indices !== undefined && (mode ?? 4) === 4, `${what}: ${name} has no index`);
    assert.deepEqual(Object.keys(attributes).sort(), ['JOINTS_0', 'NORMAL', 'POSITION', 'TEXCOORD_0', 'WEIGHTS_0'], `${what}: ${name}`);
    assert.ok(Object.keys(attributes).length <= 8);
  }
  for (const m of gltf.materials) {
    assert.ok(!m.doubleSided && (m.alphaMode ?? 'OPAQUE') === 'OPAQUE', `${what}: ${m.name} is not one-sided and opaque`);
    assert.ok(m.normalTexture && m.occlusionTexture && m.pbrMetallicRoughness.baseColorTexture && m.pbrMetallicRoughness.metallicRoughnessTexture, `${what}: ${m.name} lacks a picture`);
  }
}));

// ---------------------------------------------------------------------------
console.log('2. Skeleton');

await check('skeleton: the same twenty bones in the same tree as the Levi, and four finite weights that add up to one', () => everyFile(async (kind, tier, what) => {
  const person = await personOf(kind, tier);
  assert.deepEqual(Object.fromEntries(Object.values(person.bones).map((b) => [b.name, b.parent.isBone ? b.parent.name : null]).sort()), Object.fromEntries(Object.entries(PARENT).sort()), what);
  // The gait finds its joints by their names, and the older people show where such joints stand on a body.
  const other = readGlb(`public/models/${tier}/hero_levi_sculpt.glb`).gltf;
  assert.deepEqual(other.nodes.filter((n) => n.name in PARENT).map((n) => n.name).sort(), Object.keys(PARENT).sort());
  for (const [name, part] of Object.entries(person.parts)) for (let i = 0; i < part.n; i++) {
    const w = part.weights.subarray(i * 4, i * 4 + 4);
    assert.ok(w.every((x) => Number.isFinite(x) && x >= 0) && Math.abs(w[0] + w[1] + w[2] + w[3] - 1) < 0.02, `${what} ${name}: weights ${[...w]}`);
    assert.ok(Number.isFinite(part.at[i * 3] + part.at[i * 3 + 1] + part.at[i * 3 + 2]), `${what} ${name}: a vertex without a place`);
  }
}));

await check('skeleton: bare soles on y = 0, the face and the toes to +Z, and a man as tall as before', () => everyFile(async (kind, tier, what) => {
  const { parts, bones } = await personOf(kind, tier);
  const range = (part, axis, keep = () => true) => { let [low, high] = [Infinity, -Infinity]; for (let i = 0; i < part.n; i++) if (keep(part, i)) { low = Math.min(low, part.still[i * 3 + axis]); high = Math.max(high, part.still[i * 3 + axis]); } return [low, high]; };
  const isFoot = (part, i) => part.bone[i].startsWith('foot');
  const low = Math.min(...Object.values(parts).map((p) => range(p, 1)[0])), high = Math.max(...Object.values(parts).map((p) => range(p, 1)[1]));
  assert.ok(Math.abs(range(parts.skin, 1, isFoot)[0]) < 0.002 && Math.abs(low) < 0.002, `${what}: the lowest point is at ${mm(low)} mm`);
  const [least, most] = kind === GADOL ? [1.8, 1.9] : [1.75, 1.88];
  assert.ok(high > least && high < most, `${what}: ${high.toFixed(3)} m tall`);
  const [heel, toe] = range(parts.skin, 2, isFoot);
  assert.ok(toe > 0.12 && heel > -0.12, `${what}: the toes do not point to +Z`);
  assert.ok(range(parts.eyes, 2)[0] > bones.head.matrixWorld.elements[14] + 0.03, `${what}: the eyes do not look to +Z`);
  const inFront = range(parts.skin, 2, (p, i) => p.bone[i] === 'head')[1];
  assert.ok(inFront > range(parts.eyes, 2)[1] + 0.01, `${what}: no nose stands before the eyes`);
  return `${high.toFixed(2)} m`;
}));

await check('skeleton: ears, hands, feet, eyes and headwear show their outer side, and the crown of the headwear does not look down', () => everyFile(async (kind, tier, what) => {
  const person = await personOf(kind, tier);
  // A piece that is turned inside out has normals that agree with its triangles, so it is found only by the volume that it encloses.
  let pieces = 0;
  for (const part of ['skin', 'eyes', 'cloth', 'hair']) for (const { faces, volume, middle } of person.pieces(part)) {
    if (faces.length < 12) continue;
    pieces++;
    assert.ok(volume > 0, `${what}: a piece of ${part} with ${faces.length} triangles at ${middle.toArray().map((x) => x.toFixed(2))} is inside out`);
  }
  assert.ok(pieces >= 20, `${what}: only ${pieces} pieces`);
  const { cloth } = person.parts;
  const normal = cloth.mesh.geometry.attributes.normal;
  let top = 0;
  for (let i = 0; i < cloth.n; i++) top = Math.max(top, cloth.still[i * 3 + 1]);
  for (let i = 0; i < cloth.n; i++) if (cloth.still[i * 3 + 1] > top - 0.012) assert.ok(normal.getY(i) > 0.3, `${what}: the crown looks to ${[normal.getX(i), normal.getY(i), normal.getZ(i)].map((x) => x.toFixed(2))}`);
  return `${pieces} pieces`;
}));

// ---------------------------------------------------------------------------
console.log('3. Baked pictures');

const { default: sharp } = await import('sharp');
const linearOf = Float64Array.from({ length: 256 }, (_, b) => { const c = b / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const pictures = {};
/** The three pictures of a file, and for each texel the part and the triangle that show it. */
const paint = (kind, tier) => (pictures[`${kind}/${tier}`] ??= (async () => {
  const { gltf, imageOf } = readGlb(fileOf(kind, tier));
  const person = await personOf(kind, tier);
  const [{ pbrMetallicRoughness: pbr, normalTexture }] = gltf.materials;
  const [colour, normal, orm] = await Promise.all([pbr.baseColorTexture, normalTexture, pbr.metallicRoughnessTexture].map(async (t) => { const { data, info } = await sharp(imageOf(t)).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, W: info.width, H: info.height }; }));
  return { person, colour, normal, orm };
})());
/** Calls `visit` for each texel whose middle lies in one of the triangles `faces`, with its place on the body at rest. */
const texels = ({ W, H }, part, faces, visit) => {
  for (const t of faces) {
    const [i, j, k] = [part.index[t], part.index[t + 1], part.index[t + 2]];
    const [ax, ay, bx, by, cx, cy] = [part.uv[i * 2] * W, part.uv[i * 2 + 1] * H, part.uv[j * 2] * W, part.uv[j * 2 + 1] * H, part.uv[k * 2] * W, part.uv[k * 2 + 1] * H];
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (!area) continue;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y < Math.min(H, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x < Math.min(W, Math.max(ax, bx, cx)); x++) {
      const [u, v] = [x + 0.5, y + 0.5];
      const wb = ((u - ax) * (cy - ay) - (cx - ax) * (v - ay)) / area, wc = ((bx - ax) * (v - ay) - (u - ax) * (by - ay)) / area, wa = 1 - wb - wc;
      if (wa > 1e-3 && wb > 1e-3 && wc > 1e-3) visit(y * W + x, t, wa, wb, wc);
    }
  }
};
const sorted = (list) => Float64Array.from(list).sort();
const share = (list, q) => list[Math.floor(q * (list.length - 1))];

/**
 * The triangles of the skin that lie under headwear, a sleeve or a robe: one who looks straight at them meets a garment. A hand beside the
 * robe is not under it, so for a hand the garment must be as near as a sleeve is.
 */
const coveredSkin = (person, kind) => {
  const { skin, ...rest } = person.parts, worn = PARTS[kind].filter((name) => /cloth|meil|trim/.test(name)).map((name) => rest[name]);
  const hands = new Set(person.faces('skin', /^hand/));
  return new Set(person.faces('skin').filter((t) => {
    const far = hands.has(t) ? 0.02 : 0.2;
    const [a, b, c] = [0, 1, 2].map((k) => skin.index[t + k] * 3);
    const [x, y, z] = [0, 1, 2].map((k) => (skin.still[a + k] + skin.still[b + k] + skin.still[c + k]) / 3);
    const [nx, ny, nz] = normalAt(skin.still, a, b, c);
    return worn.some((part) => {
      for (let s = 0; s < part.index.length; s += 3) { const d = meets(part.still, part.index[s] * 3, part.index[s + 1] * 3, part.index[s + 2] * 3, x, y, z, nx, ny, nz); if (d > 1e-4 && d < far) return true; }
      return false;
    });
  }));
};

await check('pictures: the relief is baked from a sculpt: it is strong, whole, and nowhere the flat (128, 128, 255) of an empty picture', () => everyFile(async (kind, tier, what) => {
  const { person, normal } = await paint(kind, tier);
  const notes = [];
  for (const name of PARTS[kind]) {
    const part = person.parts[name];
    const tilts = [];
    // The sculpt has no skin where a garment covers it for good, so those places keep the plain direction of the light mesh.
    const covered = name === 'skin' ? coveredSkin(person, kind) : new Set();
    let [flat, bad, seen] = [0, 0, 0];
    texels(normal, part, person.faces(name), (at, t) => {
      const [r, g, b] = [0, 1, 2].map((c) => normal.data[at * 3 + c]);
      const [x, y, z] = [r, g, b].map((v) => v / 127.5 - 1);
      const long = Math.hypot(x, y, z);
      // Where the relief is steep, the mean of the directions in a small texel is shorter than one. An empty texel is far shorter still.
      if (long < 0.5 || long > 1.3 || z < -0.1) bad++;
      if (!covered.has(t)) { seen++; if (Math.abs(r - 128) <= 1 && Math.abs(g - 128) <= 1) flat++; }
      tilts.push(Math.atan2(Math.hypot(x, y), z) * 180 / Math.PI);
    });
    const list = sorted(tilts);
    assert.ok(list.length > (name === 'eyes' ? 300 : 3000), `${what} ${name}: only ${list.length} texels`);
    assert.ok(bad / list.length < 0.01, `${what} ${name}: ${(100 * bad / list.length).toFixed(1)}% of the texels hold no direction`);
    if (name === 'eyes') continue;
    assert.ok(seen > 0.4 * list.length, `${what} ${name}: garments cover ${(100 - 100 * seen / list.length).toFixed(0)}% of it`);
    assert.ok(flat / seen < 0.12, `${what} ${name}: ${(100 * flat / seen).toFixed(1)}% of the relief is flat`);
    assert.ok(share(list, 0.5) > 2.5 && share(list, 0.9) > 9, `${what} ${name}: the relief turns the light by ${share(list, 0.5).toFixed(1)}° in the middle and ${share(list, 0.9).toFixed(1)}° at the upper tenth`);
    notes.push(`${name} ${share(list, 0.5).toFixed(0)}°/${share(list, 0.9).toFixed(0)}°`);
  }
  return tier === 'hd' ? notes.join(' ') : '';
}));

await check('pictures: shade, roughness and colour change over every part, and cloth, skin and beard stay matt', () => everyFile(async (kind, tier, what) => {
  const { person, orm, colour } = await paint(kind, tier);
  for (const name of PARTS[kind]) {
    const [shade, rough, light] = [[], [], []];
    texels(orm, person.parts[name], person.faces(name), (at) => { shade.push(orm.data[at * 3] / 255); rough.push(orm.data[at * 3 + 1] / 255); });
    texels(colour, person.parts[name], person.faces(name), (at) => light.push(0.2126 * linearOf[colour.data[at * 3]] + 0.7152 * linearOf[colour.data[at * 3 + 1]] + 0.0722 * linearOf[colour.data[at * 3 + 2]]));
    const [s, r, l] = [shade, rough, light].map(sorted);
    const wide = (list) => share(list, 0.95) - share(list, 0.05);
    if (name === 'eyes') { assert.ok(share(r, 0.1) < 0.2, `${what}: dry eyes`); assert.ok(wide(l) > 0.2, `${what}: eyes without an iris`); continue; }
    assert.ok(wide(s) > 0.2, `${what} ${name}: the shade spans only ${wide(s).toFixed(2)}`);
    assert.ok(wide(r) > 0.02, `${what} ${name}: one roughness everywhere (${wide(r).toFixed(3)})`);
    assert.ok(share(l, 0.95) / Math.max(1e-3, share(l, 0.05)) > 1.15, `${what} ${name}: one colour everywhere`);
    if (/cloth|skin|hair|meil/.test(name)) assert.ok(share(r, 0.05) > 0.45, `${what} ${name}: it shines (${share(r, 0.05).toFixed(2)})`);
  }
}));

await check('pictures: light reaches the brow, the nose and the cheeks, and hardly the corners of the eyes and the skin under the beard', () => everyFile(async (kind, tier, what) => {
  const { person, orm } = await paint(kind, tier);
  const { skin, eyes } = person.parts;
  let [eyeX, eyeY, eyeZ] = [0, 0, -Infinity];
  for (let i = 0; i < eyes.n; i++) { eyeX += Math.abs(eyes.still[i * 3]) / eyes.n; eyeY += eyes.still[i * 3 + 1] / eyes.n; eyeZ = Math.max(eyeZ, eyes.still[i * 3 + 2]); }
  const [open, corner] = [[], []];
  texels(orm, skin, person.faces('skin', /^head/), (at, t, ...w) => {
    const [x, y, z] = [0, 1, 2].map((axis) => w.reduce((sum, v, c) => sum + v * skin.still[skin.index[t + c] * 3 + axis], 0));
    const s = orm.data[at * 3] / 255;
    if (Math.abs(x) < 0.012 && y < eyeY - 0.008 && y > eyeY - 0.03 && z > eyeZ + 0.004) open.push(s);
    if (Math.hypot(Math.abs(x) - eyeX, y - eyeY) < 0.017 && z < eyeZ - 0.001) corner.push(s);
  });
  assert.ok(open.length > 40 && corner.length > 40, `${what}: ${open.length} and ${corner.length} texels`);
  const [lit, dark] = [share(sorted(open), 0.5), share(sorted(corner), 0.25)];
  assert.ok(lit - dark > 0.2, `${what}: ${lit.toFixed(2)} on the nose and ${dark.toFixed(2)} at the eye`);
  return `${lit.toFixed(2)} on the nose, ${dark.toFixed(2)} at the eye`;
}));

await check('pictures: no two places of the body share a place of the picture, but for the left and right of a pair, a sheet and its lining, and the bells and pomegranates of the hem', () => everyFile(async (kind, tier, what) => {
  const { person, normal } = await paint(kind, tier);
  const owner = new Float32Array(normal.W * normal.H * 3).fill(NaN);
  let [twice, all] = [0, 0];
  for (const name of PARTS[kind]) {
    const part = person.parts[name];
    for (const u of part.uv) assert.ok(u > -1e-4 && u < 1 + 1e-4, `${what} ${name}: a corner at ${u}`);
    texels(normal, part, person.faces(name), (at, t, ...w) => {
      all++;
      const p = [0, 1, 2].map((axis) => w.reduce((sum, v, c) => sum + v * part.still[part.index[t + c] * 3 + axis], 0));
      const q = owner.subarray(at * 3, at * 3 + 3);
      if (!Number.isNaN(q[0])) {
        const near = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), mirrored = Math.hypot(p[0] + q[0], p[1] - q[1], p[2] - q[2]);
        const round = p[1] < 0.65 ? Math.hypot(Math.hypot(p[0], p[2]) - Math.hypot(q[0], q[2]), p[1] - q[1]) : Infinity;
        if (Math.min(near, mirrored) > 0.02 && round > 0.06) twice++;
      }
      q.set(p);
    });
  }
  assert.ok(twice / all < 0.004, `${what}: ${(100 * twice / all).toFixed(2)}% of the texels show two places of the body`);
  return tier === 'hd' ? `${(100 * twice / all).toFixed(2)}% shared` : '';
}));

await check('pictures: the face, the eyes, the beard, the headwear and the chest get more texels for each centimetre than the back and the hem', () => everyFile(async (kind, tier, what) => {
  const { person, normal: { W, H } } = await paint(kind, tier);
  const top = Math.max(...Object.values(person.parts).map((p) => { let y = 0; for (let i = 0; i < p.n; i++) y = Math.max(y, p.still[i * 3 + 1]); return y; }));
  /** Texels for each centimetre, over all the faces of these parts whose middle and direction are wanted. */
  const density = (names, wanted) => {
    let [inPicture, onBody] = [0, 0];
    for (const name of names) {
      const { index, uv, still } = person.parts[name];
      for (const t of person.faces(name)) {
        const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
        const [nx, ny, nz, size] = normalAt(still, a * 3, b * 3, c * 3);
        const middle = [0, 1, 2].map((k) => (still[a * 3 + k] + still[b * 3 + k] + still[c * 3 + k]) / 3);
        if (!wanted(...middle, nx, ny, nz)) continue;
        onBody += size * 1e4;
        inPicture += Math.abs((uv[b * 2] - uv[a * 2]) * (uv[c * 2 + 1] - uv[a * 2 + 1]) - (uv[c * 2] - uv[a * 2]) * (uv[b * 2 + 1] - uv[a * 2 + 1])) / 2 * W * H;
      }
    }
    assert.ok(onBody > 1, `${what}: nothing of ${names} is there`);
    return Math.sqrt(inPicture / onBody);
  };
  const outer = kind === GADOL ? 'meil' : 'cloth';
  const plain = { back: density([outer], (x, y, z, nx, ny, nz) => nz < -0.5 && y > 0.5 && y < 1.3), hem: density(['cloth'], (x, y) => y < 0.3) };
  const favoured = {
    face: density(['skin'], (x, y, z, nx, ny, nz) => y > top - 0.27 && z > 0.05 && nz > 0.3),
    eyes: density(['eyes'], (x, y, z, nx, ny, nz) => nz > 0.5),
    beard: density(['hair'], (x, y, z, nx, ny, nz) => z > 0.06 && nz > 0.3),
    headwear: density(kind === GADOL ? ['cloth', 'trim'] : ['cloth'], (x, y, z, nx, ny, nz) => y > top - 0.15 && nz > 0),
    chest: kind === GADOL ? density(['gems', 'trim'], (x, y, z, nx, ny, nz) => y > 1.12 && y < 1.45 && z > 0.1 && nz > 0.5) : density(['trim'], (x, y, z, nx, ny, nz) => y > 1 && nz > 0.5),
  };
  const most = Math.max(...Object.values(plain));
  const text = Object.entries({ ...favoured, ...plain }).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ');
  for (const [place, n] of Object.entries(favoured)) assert.ok(n > 1.4 * most, `${what}: the ${place} gets ${n.toFixed(1)} texels for each cm, and the plain cloth ${most.toFixed(1)} (${text})`);
  return tier === 'hd' ? `texels for each cm: ${text}` : '';
}));

// ---------------------------------------------------------------------------
console.log('4. Garments');

/** What one meets first who looks at the body at rest from the front (+1) or the back (-1), at x and y. */
const firstSeen = (person, x, y, from) => {
  let [best, seen] = [-Infinity, null];
  for (const [name, { index, still }] of Object.entries(person.parts)) for (let t = 0; t < index.length; t += 3) {
    const far = meets(still, index[t] * 3, index[t + 1] * 3, index[t + 2] * 3, x, y, from * 2, 0, 0, -from);
    if (far > 0 && -far > best) [best, seen] = [-far, { name, t, z: from * (2 - far) }];
  }
  return seen;
};
const rangeOf = (from, to, n) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));

await check("garments: Rashi, Shemos 28:6: the apron of the Efod covers the back, and the front below the Cheshev shows only the blue Me'il", () => everyFile(async (kind, tier, what) => {
  if (kind !== GADOL) return '';
  const person = await personOf(kind, tier);
  let [front, back] = [0, 0];
  for (const y of rangeOf(0.62, 0.92, 7)) for (const x of rangeOf(-0.06, 0.06, 5)) {
    const seen = firstSeen(person, x, y, 1);
    assert.equal(seen?.name, 'meil', `${what}: ${seen?.name} is seen in front at x ${x.toFixed(2)}, y ${y.toFixed(2)}`);
    front++;
  }
  for (const y of rangeOf(0.62, 1.05, 7)) for (const x of rangeOf(-0.1, 0.1, 5)) {
    const seen = firstSeen(person, x, y, -1);
    assert.equal(seen?.name, 'trim', `${what}: ${seen?.name} is seen behind at x ${x.toFixed(2)}, y ${y.toFixed(2)}`);
    back++;
  }
  return `${front} places in front, ${back} behind`;
}));

/** The value of a picture (0 to 1 for each channel) at the place that one sees who looks straight from in front. */
const pictureAt = ({ data, W, H }, part, t, x, y) => {
  const [i, j, k] = [0, 1, 2].map((c) => part.index[t + c]);
  const [ax, ay, bx, by, cx, cy] = [i, j, k].flatMap((v) => [part.still[v * 3], part.still[v * 3 + 1]]);
  const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
  const wb = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area, wc = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area;
  const [u, v] = [0, 1].map((c) => part.uv[i * 2 + c] * (1 - wb - wc) + part.uv[j * 2 + c] * wb + part.uv[k * 2 + c] * wc);
  const at = Math.min(H - 1, Math.floor(v * H)) * W + Math.min(W - 1, Math.floor(u * W));
  return [0, 1, 2].map((c) => data[at * 3 + c] / 255);
};

await check('garments: Shabbos 63b, Shemos 28:37: the Tzitz lies whole on the brow with its two lines, and its cord goes up over the cloth and covers no letter', () => everyFile(async (kind, tier, what) => {
  if (kind !== GADOL) return '';
  const { person, colour, orm } = await paint(kind, tier);
  const { trim, eyes } = person.parts;
  let eyeY = 0;
  for (let i = 0; i < eyes.n; i++) eyeY += eyes.still[i * 3 + 1] / eyes.n;
  const light = { letters: [], plain: [] };
  for (const y of rangeOf(eyeY + 0.032, eyeY + 0.062, 21)) for (const x of rangeOf(-0.045, 0.045, 61)) {
    const seen = firstSeen(person, x, y, 1);
    assert.equal(seen?.name, 'trim', `${what}: ${seen?.name} is seen in place of the gold at x ${x.toFixed(3)}, y ${y.toFixed(3)}`);
    assert.ok(pictureAt(orm, trim, seen.t, x, y)[2] > 0.5, `${what}: something that is not metal lies on the plate at x ${x.toFixed(3)}, y ${y.toFixed(3)}`);
    const [r, g, b] = pictureAt(colour, trim, seen.t, x, y);
    if (y > eyeY + 0.034 && y < eyeY + 0.059) (Math.abs(x) < 0.017 ? light.letters : Math.abs(x) > 0.026 ? light.plain : []).push(0.2126 * r + 0.7152 * g + 0.0722 * b);
  }
  // A line of letters changes from pale to dark all the time, and the plain gold beside it does not.
  const [letters, plain] = [light.letters, light.plain].map((list) => share(sorted(list), 0.9) - share(sorted(list), 0.1));
  assert.ok(letters > 0.12 && letters > 2 * plain, `${what}: the letters differ by ${letters.toFixed(2)} from their ground, and the plain gold by ${plain.toFixed(2)}`);
  for (const y of rangeOf(eyeY + 0.075, eyeY + 0.15, 17)) {
    const seen = firstSeen(person, 0, y, 1);
    assert.equal(seen?.name, 'trim', `${what}: ${seen?.name} covers the cord at y ${y.toFixed(3)}`);
  }
  return `letters ${letters.toFixed(2)}, plain gold ${plain.toFixed(2)}`;
}));

await check('garments: the hem of the Kesones hangs about 65 mm above the floor, and bare feet show below it', () => everyFile(async (kind, tier, what) => {
  const { parts: { cloth, skin } } = await personOf(kind, tier);
  const low = new Array(12).fill(Infinity);
  for (let i = 0; i < cloth.n; i++) if (cloth.still[i * 3 + 1] < 0.4 && TRUNK.test(cloth.bone[i])) { const k = Math.floor((Math.atan2(cloth.still[i * 3], cloth.still[i * 3 + 2]) / Math.PI + 1) * 6) % 12; low[k] = Math.min(low[k], cloth.still[i * 3 + 1]); }
  assert.ok(Math.min(...low) > 0.04 && Math.max(...low) < 0.09, `${what}: the hem hangs at ${low.map((y) => mm(y)).join(', ')} mm`);
  let foot = 0;
  for (let i = 0; i < skin.n; i++) if (skin.still[i * 3 + 1] < 0.04) foot++;
  assert.ok(foot > 60, `${what}: ${foot} points of bare feet`);
  return `${mm(Math.min(...low))}–${mm(Math.max(...low))} mm`;
}));

await check('garments: the Migbaas narrows from the brow to its top, and the Avnet of four dyes is tied high, with two ends that hang in front', () => everyFile(async (kind, tier, what) => {
  if (kind !== LAVAN) return '';
  const { person, colour } = await paint(kind, tier);
  const { cloth, trim } = person.parts;
  // The width of the headwear at four heights.
  let top = 0;
  for (let i = 0; i < cloth.n; i++) top = Math.max(top, cloth.still[i * 3 + 1]);
  const wide = [0.12, 0.085, 0.05, 0.02].map((down) => { let w = 0; for (let i = 0; i < cloth.n; i++) if (Math.abs(top - down - cloth.still[i * 3 + 1]) < 0.02) w = Math.max(w, Math.abs(cloth.still[i * 3])); return w; });
  assert.ok(wide.every((w, i) => !i || w < wide[i - 1] + 0.002) && wide.at(-1) < 0.75 * wide[0], `${what}: the headwear is ${wide.map((w) => mm(w)).join(', ')} mm wide from below upward`);
  // Around the whole body, above the elbows (Zevachim 18b), and the ends before him.
  const around = new Set();
  let ends = Infinity;
  for (let i = 0; i < trim.n; i++) {
    const [x, y, z] = trim.still.subarray(i * 3, i * 3 + 3);
    if (y > 1.1 && y < 1.35) around.add(Math.floor((Math.atan2(x, z) / Math.PI + 1) * 6) % 12);
    if (y < 0.95) { assert.ok(z > 0.05, `${what}: an end of the Avnet hangs at z ${z.toFixed(2)}`); ends = Math.min(ends, y); }
  }
  assert.equal(around.size, 12, `${what}: the Avnet does not go around him`);
  assert.ok(ends > 0.1 && ends < 0.7, `${what}: the ends of the Avnet reach down to ${ends.toFixed(2)} m`);
  const dyes = { techeiles: 0, argaman: 0, shani: 0, shesh: 0 };
  let all = 0;
  texels(colour, trim, person.faces('trim'), (at) => {
    const [r, g, b] = [0, 1, 2].map((c) => linearOf[colour.data[at * 3 + c]]);
    const most = Math.max(r, g, b), least = Math.min(r, g, b);
    all++;
    if (most - least < 0.35 * most) { if (most > 0.25) dyes.shesh++; } else if (b === most && r < 0.55 * b) dyes.techeiles++; else if (r === most && b < 0.45 * r) dyes.shani++; else if (g === least) dyes.argaman++;
  });
  for (const [dye, n] of Object.entries(dyes)) assert.ok(n / all > 0.03, `${what}: ${(100 * n / all).toFixed(1)}% of the Avnet is ${dye}`);
  return Object.entries(dyes).map(([dye, n]) => `${dye} ${(100 * n / all).toFixed(0)}%`).join(', ');
}));

await check('garments: no garment and no hand goes through another garment, at rest and in 960 moments of standing, walking, bowing, blessing, carrying and pressing down in semichah', async () => {
  const jobs = [GADOL, LAVAN].flatMap((kind) => TIERS.map((tier) => ({ kind, tier, models: MODELS })));
  const results = await Promise.all(jobs.map((job) => new Promise((resolve, reject) => { const w = new Worker(new URL(import.meta.url), { workerData: job }); w.once('message', resolve); w.once('error', reject); })));
  const [notes, wrong] = [[], []];
  /** Cloth that follows two bones may lie a hair in front of the cloth over it for a moment. More than this can be seen. */
  const [MOST, DEEP] = [1.5, 2];
  results.forEach(({ rest, layers, touched, moments }, i) => {
    const what = `${jobs[i].kind} ${jobs[i].tier}`;
    assert.equal(moments, 480, `${what}: ${moments} moments`);
    for (const { name, area, deep, where } of rest.layers) if (area > 0) wrong.push(`${what} at rest: ${name}: ${area.toFixed(2)} cm², ${deep.toFixed(1)} mm at ${where.map((x) => x.toFixed(2))}`);
    for (const { name, area, deep, pose, where } of layers) if (area > MOST || deep > DEEP) wrong.push(`${what}, ${pose}: ${name}: ${area.toFixed(2)} cm², ${deep.toFixed(1)} mm at ${where?.map((x) => x.toFixed(2))}`);
    for (const [key, { n, pose, where }] of Object.entries(touched)) wrong.push(`${what}, ${pose}: ${key} in ${n} pairs of triangles, at ${where.map((x) => x.toFixed(2))}`);
    const most = layers.toSorted((a, b) => b.area - a.area)[0];
    notes.push(`${what}: ${most.area.toFixed(2)} cm²`);
  });
  assert.ok(!wrong.length, wrong.join('\n'));
  return `0 at rest; at most ${notes.join(', ')}; no hand and no sleeve cuts a garment`;
});

await check('garments: Zevachim 64b: where the app hides the right hand of the Kohen in white for the hand that holds the bird, the cuff stays open and keeps its place', () => everyFile(async (kind, tier, what) => {
  if (kind !== LAVAN) return '';
  const person = await load(kind, tier);
  const { still, at, bone, index } = person.parts.cloth;
  // The edge of the right cuff: the last 5 mm of the sleeve.
  const sleeve = [...new Set([...person.sleeves].flatMap((t) => [index[t], index[t + 1], index[t + 2]]))].filter((i) => still[i * 3] < 0);
  const end = Math.max(...sleeve.map((i) => person.beyondWrist('R', still, i).far));
  const edge = sleeve.filter((i) => person.beyondWrist('R', still, i).far > end - 0.005);
  assert.ok(edge.length >= 8, `${what}: ${edge.length} points at the edge of the cuff`);
  assert.ok(edge.every((i) => bone[i] === 'forearmR'), `${what}: the edge of the cuff follows ${[...new Set(edge.map((i) => bone[i]))]}`);
  const width = (places) => edge.reduce((sum, i) => sum + person.beyondWrist('R', places, i).aside, 0) / edge.length;
  const open = width(still);
  // As sculptedHumanLoader.ts does it for `ownHand`.
  person.bones.handR.scale.setScalar(1e-4);
  person.pose();
  const left = width(at) / open, last = Math.max(...edge.map((i) => person.beyondWrist('R', at, i).far));
  assert.ok(left > 0.65, `${what}: the cuff closes to ${(left * 100).toFixed(0)} % of its width`);
  assert.ok(last > 0.006, `${what}: the cuff ends ${mm(last)} mm beyond the wrist`);
  return `${(left * 100).toFixed(0)} % of ${mm(open)} mm, ${mm(last)} mm beyond the wrist`;
}));

// ---------------------------------------------------------------------------
console.log('5. Engine');

await check('engine: the WebGPU bridge takes every mesh of both without a fallback', async () => {
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
  try {
    const { createTslSceneBridge } = await vite.ssrLoadModule('/src/materials/tslShaders.ts');
    const v3 = () => ({ value: new THREE.Vector3() });
    const color = () => ({ value: new THREE.Color() });
    const bridge = createTslSceneBridge({ skyUniforms: {
      uTime: { value: 0 }, uSunDirection: v3(), uGlowDirection: v3(), uSunRadiance: color(), uZenith: color(), uMiddle: color(), uHorizonSun: color(), uHorizonAnti: color(),
      uGlow: color(), uCloudLit: color(), uCloudShade: color(), uDisc: v3(), uClouds: { value: 0 }, uStars: { value: 0 }, uMist: { value: new THREE.Vector4() },
    } });
    let meshes = 0;
    for (const kind of [GADOL, LAVAN]) for (const tier of TIERS) {
      const { scene } = await load(kind, tier);
      bridge.upgradeObject(scene);
      scene.traverse((o) => {
        if (!o.isMesh) return;
        meshes++;
        assert.ok(!o.material.userData?.tslFallback, `${o.name} falls back`);
        assert.equal(o.material.side, THREE.FrontSide, o.name);
        assert.ok(o.material.map && o.material.normalMap && o.geometry.index, `${o.name} loses its pictures in the bridge`);
        assert.ok(Object.keys(o.geometry.attributes).length <= 8, `${o.name}: too many vertex buffers`);
      });
    }
    bridge.dispose();
    assert.equal(meshes, 2 * (PARTS[GADOL].length + PARTS[LAVAN].length));
    return `${meshes} meshes, 0 fallbacks`;
  } finally { await vite.close(); }
});

console.log(failures.length ? `\n${failures.length} failed, ${passed} passed` : `\nAll ${passed} checks of the two Kohanim passed${ONLY ? ' (only the chosen ones ran)' : ''}`);
process.exit(failures.length ? 1 : 0);
