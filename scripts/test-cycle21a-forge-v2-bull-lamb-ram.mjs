/**
 * Regression suite of Cycle 21A: the second sculpts of the bull, the lamb and the ram that are brought as korbanos
 * (`scripts/baku/author-forge-v2-batch3a-bull-lamb-ram.mjs`).
 *
 *   1. Files: licence, budgets, names, plain solid materials, and the web files byte for byte from the compiler as it is.
 *   2. Skeleton: the same joints at the same places as before (sixteen, and a hoof on each leg), whole weights, soles on y = 0, the face to +Z.
 *   3. Body: one closed skin. Ears, horns, eyes, hooves and tail are parts of it, with no gap wider than 0.05 mm, at rest and in every movement.
 *   4. Tamim (Vayikra 22:20-24): both ears, eyes, horns and all eight toes whole and alike, clear eyes, and no mark on one side of the coat only.
 *   5. Pictures: roughness of coat, eye, horn and hoof, relief, shade, and more of the picture for the face.
 *   6. Movement: no triangle cuts another one in any frame, 60 in a second, from the first one on: at rest, grazing and walking at three speeds, each with the
 *      head straight and turned by 0.65 and 1.3 to both sides. No hoof goes more than half a millimetre into the ground.
 *   7. View from below: looking up by 30 degrees from 36 sides one sees through none of them.
 *   8. The app: gold on the horns of the bull and on nothing else, the owner's hands on the head (Semichah), no fallback in the WebGPU bridge, no message from
 *      the WGSL compiler of the browser, and everything is freed.
 *   9. The measures themselves: each one finds the fault that it is for in a copy that has it, and finds none in the files as they are.
 *
 *   node scripts/test-cycle21a-forge-v2-bull-lamb-ram.mjs [words of a check] [--models=another folder with lite/ and hd/] [--masters=folder]
 *
 * This file measures the files that are shipped. It takes nothing from the script that makes them.
 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os, { availableParallelism } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

if (isMainThread) process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const args = process.argv.slice(2);
const option = (name, otherwise) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? otherwise;
const MODELS = workerData?.models ?? option('models', 'public/models');
const MASTERS = workerData?.masters ?? option('masters', 'assets-src/models');

const GPL = 'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE';
const KINDS = option('kinds', 'bull,lamb,ram').split(','), TIERS = ['lite', 'hd'], FILES = ['master', ...TIERS];
const BUDGET = { hd: { least: 7000, most: 15000, bytes: 1.6e6 }, lite: { least: 2500, most: 7000, bytes: 450e3 } };
const fileOf = (kind, tier) => `${tier === 'master' ? MASTERS : `${MODELS}/${tier}`}/korban_${kind}_sculpt.glb`;
const mm = (x) => (x * 1000).toFixed(3);

/** The sixteen joints of the brief. */
const SIXTEEN = ['root', 'spine', 'chest', 'neck', 'head', 'ear_L', 'ear_R', 'tail', ...['FL', 'FR', 'BL', 'BR'].flatMap((leg) => [`leg_${leg}_upper`, `leg_${leg}_lower`])];
/** And the hoof of each leg: `createAnimalGait` moves an animal only if all four are there. */
const HOOVES = ['FL', 'FR', 'BL', 'BR'].map((leg) => `leg_${leg}_hoof`);
/** Each joint as it was in the files before this cycle: its parent, its place in the parent, and its turn (a quaternion). */
const REST = {
  bull: [
    ['root', 'bull_rig', 0, 0, 0, 0, 0, 0, 1],
    ['spine', 'root', 0, 1.02, -0.74, 0.74617, 0, 0, 0.66575],
    ['chest', 'spine', 0, 0.70456, 0, -0.12555, 0, 0, 0.99209],
    ['leg_FL_upper', 'chest', 0.12, 0.57999, 0.04015, 0.71333, 0.08311, 0.00574, 0.69586],
    ['leg_FL_lower', 'leg_FL_upper', 0, 0.58781, 0, 0.09453, -0.06243, 0.06633, 0.99135],
    ['leg_FL_hoof', 'leg_FL_lower', 0, 0.26078, 0, -0.15355, 0.00615, -0.00487, 0.98811],
    ['leg_FR_upper', 'chest', -0.12, 0.57999, 0.04015, 0.71333, -0.08311, -0.00574, 0.69586],
    ['leg_FR_lower', 'leg_FR_upper', 0, 0.58781, 0, 0.09453, 0.06243, -0.06633, 0.99135],
    ['leg_FR_hoof', 'leg_FR_lower', 0, 0.26078, 0, -0.15355, -0.00615, 0.00487, 0.98811],
    ['neck', 'chest', 0, 0.7471, 0, -0.11848, 0, 0, 0.99296],
    ['head', 'neck', 0, 0.34351, 0, 0.63266, -0.25436, -0.04832, 0.72986],
    ['ear_L', 'head', 0.04006, -0.03562, -0.08541, 0.6231, 0.57644, -0.52817, 0.02246],
    ['ear_R', 'head', -0.05644, -0.04061, 0.03051, 0.83086, -0.29982, -0.08335, 0.46134],
    ['leg_BL_upper', 'spine', 0.08, 0, 0, 0.75797, 0.11923, -0.00679, 0.64127],
    ['leg_BL_lower', 'leg_BL_upper', 0, 0.5806, 0, -0.21203, -0.0974, 0.08698, 0.9685],
    ['leg_BL_hoof', 'leg_BL_lower', 0, 0.3338, 0, -0.04061, 0.00901, -0.00713, 0.99911],
    ['leg_BR_upper', 'spine', -0.08, 0, 0, 0.75797, -0.11923, 0.00679, 0.64127],
    ['leg_BR_lower', 'leg_BR_upper', 0, 0.5806, 0, -0.21203, 0.0974, -0.08698, 0.9685],
    ['leg_BR_hoof', 'leg_BR_lower', 0, 0.3338, 0, -0.04061, -0.00901, 0.00713, 0.99911],
    ['tail', 'spine', 0, -0.30743, -0.13597, 0.70269, 0.02041, -0.00116, 0.7112],
  ],
  lamb: [
    ['root', 'lamb_rig', 0, 0, 0, 0, 0, 0, 1],
    ['spine', 'root', 0, 0.48, -0.27, 0.74145, 0, 0, 0.671],
    ['chest', 'spine', 0, 0.23115, 0, -0.2005, 0, 0, 0.97969],
    ['leg_FL_upper', 'chest', 0.05, 0.20426, 0.05047, 0.77571, 0.07159, 0.01097, 0.62692],
    ['leg_FL_lower', 'leg_FL_upper', 0, 0.28774, 0, 0.06695, -0.05438, 0.05614, 0.99469],
    ['leg_FL_hoof', 'leg_FL_lower', 0, 0.12011, 0, -0.11925, 0.00446, -0.00366, 0.99285],
    ['leg_FR_upper', 'chest', -0.05, 0.20426, 0.05047, 0.77571, -0.07159, -0.01097, 0.62692],
    ['leg_FR_lower', 'leg_FR_upper', 0, 0.28774, 0, 0.06695, 0.05438, -0.05614, 0.99469],
    ['leg_FR_hoof', 'leg_FR_lower', 0, 0.12011, 0, -0.11925, -0.00446, 0.00366, 0.99285],
    ['neck', 'chest', 0, 0.30394, 0, -0.30928, 0, 0, 0.95097],
    ['head', 'neck', 0, 0.22175, 0, 0.7107, 0.2332, 0.11742, 0.65325],
    ['ear_L', 'head', 0.03276, -0.00734, 0.00462, 0.79414, 0.35978, 0.09375, 0.48074],
    ['ear_R', 'head', -0.01816, -0.00623, -0.03452, 0.67137, -0.58821, 0.4162, 0.17337],
    ['leg_BL_upper', 'spine', 0.035, 0, 0, 0.77461, 0.10304, -0.00514, 0.62397],
    ['leg_BL_lower', 'leg_BL_upper', 0, 0.27102, 0, -0.21634, -0.08281, 0.07582, 0.96984],
    ['leg_BL_hoof', 'leg_BL_lower', 0, 0.16126, 0, -0.03655, 0.00725, -0.00594, 0.99929],
    ['leg_BR_upper', 'spine', -0.035, 0, 0, 0.77461, -0.10304, 0.00514, 0.62397],
    ['leg_BR_lower', 'leg_BR_upper', 0, 0.27102, 0, -0.21634, 0.08281, -0.07582, 0.96984],
    ['leg_BR_hoof', 'leg_BR_lower', 0, 0.16126, 0, -0.03655, -0.00725, 0.00594, 0.99929],
    ['tail', 'spine', 0, -0.13831, -0.02637, 0.76644, 0, 0, 0.64232],
  ],
  ram: [
    ['root', 'ram_rig', 0, 0, 0, 0, 0, 0, 1],
    ['spine', 'root', 0, 0.624, -0.351, 0.74145, 0, 0, 0.671],
    ['chest', 'spine', 0, 0.30049, 0, -0.21093, 0, 0, 0.9775],
    ['leg_FL_upper', 'chest', 0.068, 0.26408, 0.07126, 0.78231, 0.07473, 0.01227, 0.61827],
    ['leg_FL_lower', 'leg_FL_upper', 0, 0.37423, 0, 0.06669, -0.05687, 0.05871, 0.99442],
    ['leg_FL_hoof', 'leg_FL_lower', 0, 0.15614, 0, -0.12263, 0.00468, -0.00381, 0.99243],
    ['leg_FR_upper', 'chest', -0.068, 0.26408, 0.07126, 0.78231, -0.07473, -0.01227, 0.61827],
    ['leg_FR_lower', 'leg_FR_upper', 0, 0.37423, 0, 0.06669, 0.05687, -0.05871, 0.99442],
    ['leg_FR_hoof', 'leg_FR_lower', 0, 0.15614, 0, -0.12263, -0.00468, 0.00381, 0.99243],
    ['neck', 'chest', 0, 0.40949, 0, -0.26051, 0, 0, 0.96547],
    ['head', 'neck', 0, 0.29801, 0, 0.65556, 0, 0, 0.75514],
    ['ear_L', 'head', 0.04185, -0.00423, -0.02286, 0.67292, 0.4773, -0.14175, 0.54706],
    ['ear_R', 'head', -0.04185, -0.00423, -0.02286, 0.67292, -0.4773, 0.14175, 0.54706],
    ['leg_BL_upper', 'spine', 0.0476, 0, 0, 0.77453, 0.10767, -0.00537, 0.62329],
    ['leg_BL_lower', 'leg_BL_upper', 0, 0.35278, 0, -0.21669, -0.08653, 0.07923, 0.96916],
    ['leg_BL_hoof', 'leg_BL_lower', 0, 0.20964, 0, -0.03996, 0.0076, -0.00619, 0.99915],
    ['leg_BR_upper', 'spine', -0.0476, 0, 0, 0.77453, -0.10767, 0.00537, 0.62329],
    ['leg_BR_lower', 'leg_BR_upper', 0, 0.35278, 0, -0.21669, 0.08653, -0.07923, 0.96916],
    ['leg_BR_hoof', 'leg_BR_lower', 0, 0.20964, 0, -0.03996, -0.0076, 0.00619, 0.99915],
    ['tail', 'spine', 0, -0.17833, -0.03464, 0.76795, 0, 0, 0.64051],
  ],
};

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
const sceneOf = async (kind, tier) => {
  const data = fs.readFileSync(fileOf(kind, tier));
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
  return scene;
};
const load = async (kind, tier) => new Beast(await sceneOf(kind, tier), kind);

/** Corners that are no further apart than this are one place of the skin. The brief allows 0.05 mm. */
const TOUCH = 5e-5;
/** The files hold a few faces of half a millimetre inside the body. They keep the corners beside them in place when the compiler makes the small file. */
const TINY = 1.5e-3;

/** An animal: every corner of both meshes, with its bones, where it is at rest and where the bones carry it now. */
class Beast {
  constructor(scene, kind) {
    Object.assign(this, { scene, kind, bones: {}, meshes: [], carriers: [] });
    scene.updateMatrixWorld(true);
    scene.traverse((o) => { if (o.isBone) this.bones[o.name] = o; });
    const [places, uv, joints, weights, index] = [[], [], [], [], []], v = new THREE.Vector3(), t = new THREE.Vector2();
    scene.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const { position, uv: flat, skinIndex, skinWeight } = o.geometry.attributes, from = places.length / 3, faceFrom = index.length / 3, first = this.carriers.length;
      o.skeleton.bones.forEach((bone, i) => this.carriers.push({ bone, inverse: o.skeleton.boneInverses[i].clone().multiply(o.bindMatrix) }));
      o.material.map?.updateMatrix();
      for (let i = 0; i < position.count; i++) {
        places.push(...v.fromBufferAttribute(position, i));
        t.fromBufferAttribute(flat, i);
        if (o.material.map) t.applyMatrix3(o.material.map.matrix);
        uv.push(t.x, t.y);
        const four = [0, 1, 2, 3].map((k) => skinWeight.getComponent(i, k)), sum = four.reduce((a, b) => a + b, 0);
        for (let k = 0; k < 4; k++) { weights.push(four[k] / sum); joints.push(first + skinIndex.getComponent(i, k)); }
      }
      for (let i = 0; i < o.geometry.index.count; i++) index.push(from + o.geometry.index.getX(i));
      this.meshes.push({ name: o.name.replace(/^[a-z]+_/, ''), mesh: o, from, to: places.length / 3, faceFrom, faceTo: index.length / 3 });
    });
    this.count = places.length / 3;
    this.faces = index.length / 3;
    Object.assign(this, { places: Float64Array.from(places), uv: Float64Array.from(uv), index: Uint32Array.from(index), joints: Uint16Array.from(joints), weights: Float64Array.from(weights), at: new Float64Array(places.length), moved: new Float64Array(this.carriers.length * 12) });
    this.pose();
    this.still = this.at.slice();
    this.strong = Array.from({ length: this.count }, (_, i) => { let best = 0; for (let k = 1; k < 4; k++) if (this.weights[i * 4 + k] > this.weights[i * 4 + best]) best = k; return this.carriers[this.joints[i * 4 + best]].bone.name; });
    this.joint = Object.fromEntries(Object.entries(this.bones).map(([name, bone]) => [name, bone.getWorldPosition(new THREE.Vector3())]));
    this.join();
  }

  /** Puts every corner where the bones carry it now. */
  pose() {
    const { moved: m, places, joints, weights, at } = this, M = new THREE.Matrix4();
    this.scene.updateMatrixWorld(true);
    this.carriers.forEach(({ bone, inverse }, b) => { const e = M.multiplyMatrices(bone.matrixWorld, inverse).elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) m[b * 12 + r * 4 + c] = e[c * 4 + r]; });
    for (let i = 0; i < this.count; i++) {
      const [x, y, z] = [places[i * 3], places[i * 3 + 1], places[i * 3 + 2]];
      let [X, Y, Z] = [0, 0, 0];
      for (let k = 0; k < 4; k++) {
        const w = weights[i * 4 + k], b = joints[i * 4 + k] * 12;
        if (!w) continue;
        X += w * (m[b] * x + m[b + 1] * y + m[b + 2] * z + m[b + 3]);
        Y += w * (m[b + 4] * x + m[b + 5] * y + m[b + 6] * z + m[b + 7]);
        Z += w * (m[b + 8] * x + m[b + 9] * y + m[b + 10] * z + m[b + 11]);
      }
      at[i * 3] = X; at[i * 3 + 1] = Y; at[i * 3 + 2] = Z;
    }
  }

  /** Gives corners in one place one number, `same`, and lists the pairs of them that must stay together. */
  join() {
    const cells = new Map(), { still } = this, cell = 4 * TOUCH, same = new Int32Array(this.count);
    this.pairs = [];
    for (let i = 0; i < this.count; i++) {
      const p = [still[i * 3], still[i * 3 + 1], still[i * 3 + 2]], c = p.map((x) => Math.floor(x / cell));
      let [hit, gap] = [-1, TOUCH];
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let d = -1; d <= 1; d++) for (const j of cells.get(`${c[0] + a},${c[1] + b},${c[2] + d}`) ?? []) {
        const far = Math.hypot(p[0] - still[j * 3], p[1] - still[j * 3 + 1], p[2] - still[j * 3 + 2]);
        if (far <= gap) { hit = j; gap = far; }
      }
      if (hit < 0) { const key = c.join(); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(i); same[i] = i; } else { same[i] = hit; this.pairs.push([i, hit]); }
    }
    this.same = same;
    this.long = (t) => Math.max(...[0, 1, 2].map((k) => this.apart(this.index[t * 3 + k], this.index[t * 3 + ((k + 1) % 3)], still)));
    this.tiny = Uint8Array.from({ length: this.faces }, (_, t) => (this.long(t) < TINY ? 1 : 0));
    // The corners of the skin that one sees
    this.outer = new Set();
    for (let t = 0; t < this.faces; t++) if (!this.tiny[t]) for (let k = 0; k < 3; k++) this.outer.add(same[this.index[t * 3 + k]]);
  }
  apart(i, j, from = this.at) { return Math.hypot(from[i * 3] - from[j * 3], from[i * 3 + 1] - from[j * 3 + 1], from[i * 3 + 2] - from[j * 3 + 2]); }
  corner(i, from = this.still) { return new THREE.Vector3().fromArray(from, i * 3); }
  middle(t, from = this.still) { return [0, 1, 2].reduce((sum, k) => sum.add(this.corner(this.index[t * 3 + k], from)), new THREE.Vector3()).divideScalar(3); }
  area(t, from = this.still) { const [a, b, c] = [0, 1, 2].map((k) => this.corner(this.index[t * 3 + k], from)); return b.sub(a).cross(c.sub(a)).length() / 2; }
  meshOf(t) { return this.meshes.find((m) => t >= m.faceFrom && t < m.faceTo); }
  nameOf(t) { return `${this.meshOf(t).name} at ${this.strong[this.index[t * 3]]} (${this.middle(t).toArray().map((x) => x.toFixed(3)).join(' ')})`; }

  /** The skin as one surface: its separate pieces, the edges that have one face only, and those that have more than two. */
  skin(faces = Array.from({ length: this.faces }, (_, t) => t).filter((t) => !this.tiny[t])) {
    const edges = new Map(), parent = new Map();
    const root = (i) => { while (parent.get(i) !== i) { parent.set(i, parent.get(parent.get(i))); i = parent.get(i); } return i; };
    for (const t of faces) {
      const three = [0, 1, 2].map((k) => this.same[this.index[t * 3 + k]]);
      for (const i of three) if (!parent.has(i)) parent.set(i, i);
      for (let k = 0; k < 3; k++) {
        const [a, b] = [three[k], three[(k + 1) % 3]], name = a < b ? `${a}/${b}` : `${b}/${a}`;
        if (!edges.has(name)) edges.set(name, []);
        edges.get(name).push({ t, way: a < b ? 1 : -1 });
        parent.set(root(a), root(b));
      }
    }
    const pieces = new Map();
    for (const t of faces) { const r = root(this.same[this.index[t * 3]]); if (!pieces.has(r)) pieces.set(r, []); pieces.get(r).push(t); }
    const all = [...edges.entries()], ends = (name) => name.split('/').map(Number);
    return { pieces: [...pieces.values()], open: all.filter(([, list]) => list.length === 1).map(([name]) => ends(name)), odd: all.filter(([, list]) => list.length > 2 || (list.length === 2 && list[0].way === list[1].way)).map(([name]) => ends(name)) };
  }

  /** What is horn, by itself: each horn, each eye and each hoof, on the left (+X of the head or of the leg) and on the right. */
  horny() {
    if (this.hornyParts) return this.hornyParts;
    const { faceFrom, faceTo } = this.meshes.find((m) => m.name === 'horns_hooves'), own = Array.from({ length: faceTo - faceFrom }, (_, i) => faceFrom + i).filter((t) => !this.tiny[t]);
    const parts = { horn: [], eye: [], hoof: [] };
    for (const faces of this.skin(own).pieces) {
      const bone = this.strong[this.index[faces[0] * 3]], area = faces.reduce((sum, t) => sum + this.area(t), 0);
      const middle = faces.reduce((sum, t) => sum.addScaledVector(this.middle(t), 1 / faces.length), new THREE.Vector3());
      const one = { faces, bone, area, middle, corners: [...new Set(faces.flatMap((t) => [0, 1, 2].map((k) => this.index[t * 3 + k])))] };
      one.side = /_hoof$/.test(bone) ? bone[5] : this.face().across.dot(middle.clone().sub(this.joint.head)) > 0 ? 'L' : 'R';
      if (/_hoof$/.test(bone)) parts.hoof.push(one); else { assert.equal(bone, 'head', `${this.kind}: a piece of horn hangs on ${bone}`); parts.eye.push(one); }
    }
    // The horns are much larger than the eyes, and there are two of each. The lamb has eyes only.
    parts.eye.sort((a, b) => b.area - a.area);
    if (parts.eye.length > 2) parts.horn = parts.eye.splice(0, parts.eye.length - 2);
    for (const list of Object.values(parts)) list.sort((a, b) => a.bone.localeCompare(b.bone) || a.side.localeCompare(b.side));
    return (this.hornyParts = parts);
  }
  /** Which way the head looks: from between the ears to the end of the muzzle, and across it to the left ear. */
  face() {
    if (this.facing) return this.facing;
    const across = this.joint.ear_L.clone().sub(this.joint.ear_R).setY(0).normalize(), ears = this.joint.ear_L.clone().add(this.joint.ear_R).multiplyScalar(0.5);
    const level = new THREE.Vector3().crossVectors(across, new THREE.Vector3(0, 1, 0)).negate().normalize(), front = level.z > 0 ? level : level.negate();
    let end = ears;
    for (let i = 0; i < this.count; i++) if (this.strong[i] === 'head') { const p = this.corner(i); if (p.clone().sub(ears).dot(front) > end.clone().sub(ears).dot(front)) end = p; }
    return (this.facing = { across, front, ears, muzzle: end, way: end.clone().sub(ears).normalize() });
  }

  /** Pairs of triangles that cut each other. Neighbours, which share a corner, do not count. */
  crossings(limit = 60) {
    const { index, at, same, faces: n } = this, CELL = this.kind === 'bull' ? 0.02 : 0.014, SIZE = 1 << 16, found = [];
    const s = (this.space ??= { low: new Float64Array(n * 3), high: new Float64Array(n * 3), head: new Int32Array(SIZE), next: new Int32Array(n * 60), face: new Int32Array(n * 60), seen: new Int32Array(n) }), { low, high, head, next, face, seen } = s;
    head.fill(-1); seen.fill(-1);
    let used = 0;
    for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
      const a = at[index[t * 3] * 3 + k], b = at[index[t * 3 + 1] * 3 + k], c = at[index[t * 3 + 2] * 3 + k];
      low[t * 3 + k] = Math.min(a, b, c); high[t * 3 + k] = Math.max(a, b, c);
    }
    for (let t = 0; t < n; t++) {
      if (this.tiny[t]) continue;
      const T = t * 3, a = same[index[T]], b = same[index[T + 1]], c = same[index[T + 2]];
      for (let x = Math.floor(low[T] / CELL); x <= Math.floor(high[T] / CELL); x++) for (let y = Math.floor(low[T + 1] / CELL); y <= Math.floor(high[T + 1] / CELL); y++) for (let z = Math.floor(low[T + 2] / CELL); z <= Math.floor(high[T + 2] / CELL); z++) {
        const h = ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & (SIZE - 1);
        for (let q = head[h]; q >= 0; q = next[q]) {
          const u = face[q], U = u * 3;
          if (seen[u] === t) continue;
          seen[u] = t;
          const d = same[index[U]], e = same[index[U + 1]], f = same[index[U + 2]];
          if (a === d || a === e || a === f || b === d || b === e || b === f || c === d || c === e || c === f) continue;
          if (low[T] > high[U] || high[T] < low[U] || low[T + 1] > high[U + 1] || high[T + 1] < low[U + 1] || low[T + 2] > high[U + 2] || high[T + 2] < low[U + 2]) continue;
          if (this.cuts(t, u) || this.cuts(u, t)) { found.push([t, u]); if (found.length >= limit) return found; }
        }
        assert.ok(used < next.length, 'too many faces in the cells');
        next[used] = head[h]; face[used] = t; head[h] = used++;
      }
    }
    return found;
  }
  /** Whether an edge of the face `t` goes through the face `u`. */
  cuts(t, u) { for (let k = 0; k < 3; k++) if (this.through(this.index[t * 3 + k], this.index[t * 3 + ((k + 1) % 3)], u)) return true; return false; }
  through(from, to, u) {
    const { at, index } = this, p = from * 3, q = to * 3, a = index[u * 3] * 3, b = index[u * 3 + 1] * 3, c = index[u * 3 + 2] * 3;
    const s = meet(at[p], at[p + 1], at[p + 2], at[q] - at[p], at[q + 1] - at[p + 1], at[q + 2] - at[p + 2], at, a, b, c);
    return s >= 0 && s <= 1;
  }
}

/** Where the line from (ox, oy, oz) along (dx, dy, dz) meets the face a, b, c, in lengths of the line. NaN where it does not. */
const meet = (ox, oy, oz, dx, dy, dz, at, a, b, c) => {
  const e1x = at[b] - at[a], e1y = at[b + 1] - at[a + 1], e1z = at[b + 2] - at[a + 2], e2x = at[c] - at[a], e2y = at[c + 1] - at[a + 1], e2z = at[c + 2] - at[a + 2];
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-16) return NaN;
  const tx = ox - at[a], ty = oy - at[a + 1], tz = oz - at[a + 2], u = (tx * px + ty * py + tz * pz) / det;
  if (u < 0 || u > 1) return NaN;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) / det;
  if (v < 0 || u + v > 1) return NaN;
  return (e2x * qx + e2y * qy + e2z * qz) / det;
};

// ---------------------------------------------------------------------------
// Movement and view, in threads
// ---------------------------------------------------------------------------

const FPS = 60;
/** Name, speed in m/s, mode, turn of the head, seconds, and where in its rhythm the animal begins. In sixteen seconds every ear has flicked and the tail has swung many times. */
const LONG = [['idle', 0, 'idle', 0, 16, 0.7], ['graze', 0, 'graze', 0, 14, 0.7], ['walk at 0.6 m/s', 0.6, 'auto', 0, 5, 0.7], ['walk at 1.4 m/s', 1.4, 'auto', 0, 5, 0.7], ['walk at 2.8 m/s', 2.8, 'auto', 0, 5, 0.7], ['head turned by 1.3', 0, 'idle', 1.3, 7, 0.7], ['head turned by -1.3', 0, 'idle', -1.3, 7, 0.7]];
/** Every way to move with every turn of the head, from two beginnings. */
const TURNS = [-1.3, -0.65, 0, 0.65, 1.3], WAYS = [['idle', 0, 'idle'], ['graze', 0, 'graze'], ['walk at 0.6 m/s', 0.6, 'auto'], ['walk at 1.4 m/s', 1.4, 'auto'], ['walk at 2.8 m/s', 2.8, 'auto']], PHASES = [0, 0.371];
const EACH = WAYS.flatMap(([name, speed, mode]) => TURNS.flatMap((turn) => PHASES.map((phase) => [`${name}, head turned by ${turn}`, speed, mode, turn, 2, phase])));
const MOVES = [...LONG, ...EACH];

/**
 * With its muzzle at the ground no animal can also look back over its shoulder: the head of the bull would go through his foreleg, and a horn of the ram through
 * his shoulder. No scene asks for it. `createAnimalGait` needs a limit there (`GRAZE_LOOK`). As long as the tracked file has none, a copy of it with the same
 * limit is measured as well, and the check says for which movements that one was needed.
 */
const GAIT = pathToFileURL(path.resolve('src/builders/animalGait.ts')).href, LIMITED = `${GAIT}?limited`, hasLimit = /GRAZE_LOOK/.test(fs.readFileSync(fileURLToPath(GAIT), 'utf8'));
registerHooks({
  resolve: (name, context, next) => (name === LIMITED ? { url: LIMITED, shortCircuit: true } : next(name, context)),
  load: (url, context, next) => {
    if (url !== LIMITED) return next(url, context);
    const own = next(GAIT, { ...context, format: 'module-typescript' }), text = String(own.source), old = 'headTurn + (look + ahead) * 0.55';
    if (!hasLimit) assert.equal(text.split(old).length, 2, 'animalGait.ts turns the neck in another way than this test knows');
    return { ...own, source: hasLimit ? text : text.replace(old, '(graze ? clamp(headTurn, -1.15 - sculptedYaw, 1.15 - sculptedYaw) : headTurn) + (look + ahead) * 0.55') };
  },
});
/** Moves the animal as the app does, from its first frame on, and stops at some of the frames. */
const throughMove = async (beast, move, { share = 0, shares = 1, every = 1, limited = false }, visit) => {
  const { createAnimalGait } = await import(limited ? LIMITED : GAIT), [name, speed, mode, headTurn, seconds, phase] = move, gait = createAnimalGait(beast.scene, { headTurn, phase });
  assert.ok(gait, `${beast.kind}: the app finds no gait for this skeleton`);
  for (let f = 0; f < seconds * FPS; f++) {
    gait.update(f / FPS, 1 / FPS, speed, mode);
    if (f % every || (f / every) % shares !== share) continue;
    beast.pose();
    visit(`${name}, frame ${f}`, f);
  }
  gait.reset();
};

const movement = async ({ kind, tier, moves, share, shares, limited }) => {
  const beast = await load(kind, tier), all = [], watch = ['head', 'ear_L', 'ear_R', 'tail', 'leg_FL_hoof', 'leg_BR_hoof'];
  // Of each part the corner that this joint moves most: far from it, and carried by it for the greater share
  const points = watch.map((bone) => { let [best, far] = [-1, -1]; for (let i = 0; i < beast.count; i++) if (beast.strong[i] === bone) { const d = beast.corner(i).distanceTo(beast.joint[bone]) * Math.max(...beast.weights.subarray(i * 4, i * 4 + 4)); if (d > far) { far = d; best = i; } } return [bone, best]; });
  for (const move of moves) {
    const out = { move, name: MOVES[move][0], frames: 0, bad: 0, worst: null, gap: 0, travel: {}, most: 0, low: Infinity };
    await throughMove(beast, MOVES[move], { share, shares, limited }, (pose) => {
      out.frames++;
      const cut = beast.crossings();
      if (cut.length) { out.bad++; if (cut.length > out.most) { out.most = cut.length; out.worst = `${pose}: ${beast.nameOf(cut[0][0])} × ${beast.nameOf(cut[0][1])}`; } }
      for (const [i, j] of beast.pairs) { const gap = beast.apart(i, j); if (gap > out.gap) { out.gap = gap; out.gapAt = `${pose}: ${beast.strong[i]} (${beast.corner(i).toArray().map((x) => x.toFixed(3)).join(' ')})`; } }
      for (let i = 0; i < beast.count; i++) if (beast.at[i * 3 + 1] < out.low) { out.low = beast.at[i * 3 + 1]; out.lowAt = `${pose}: ${beast.strong[i]} (${beast.corner(i).toArray().map((x) => x.toFixed(3)).join(' ')})`; }
      for (const [bone, i] of points) out.travel[bone] = Math.max(out.travel[bone] ?? 0, Math.hypot(beast.at[i * 3] - beast.still[i * 3], beast.at[i * 3 + 1] - beast.still[i * 3 + 1], beast.at[i * 3 + 2] - beast.still[i * 3 + 2]));
    });
    all.push(out);
  }
  return all;
};

/**
 * What one sees from the side `turn`, looking up by `up` radians (down, if it is negative), in points of `STEP` metres. The app draws front faces only. Where the nearest
 * face turns its back, one looks through a hole into the animal. Gives the number of such points, of those that would be such without any allowance for the
 * 0.05 mm between coat and horn (`raw`), and of all points that are covered.
 */
const STEP = 0.002;
const holes = (beast, turn, up) => {
  const { at, index } = beast, rise = -up, to = [Math.sin(turn) * Math.cos(rise), Math.sin(rise), Math.cos(turn) * Math.cos(rise)], right = [Math.cos(turn), 0, -Math.sin(turn)];
  const high = [to[1] * right[2] - to[2] * right[1], to[2] * right[0] - to[0] * right[2], to[0] * right[1] - to[1] * right[0]], p = (beast.flat ??= new Float64Array(beast.count * 3));
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) {
    const [x, y, z] = [at[i], at[i + 1], at[i + 2]], X = (x * right[0] + z * right[2]) / STEP, Y = (x * high[0] + y * high[1] + z * high[2]) / STEP;
    p[i] = X; p[i + 1] = Y; p[i + 2] = x * to[0] + y * to[1] + z * to[2];
    if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
  }
  // The points lie a little beside the corners, which have round numbers.
  x0 = Math.floor(x0) - 1.0137; y0 = Math.floor(y0) - 1.0119;
  const W = Math.ceil(x1 - x0) + 2, H = Math.ceil(y1 - y0) + 2, front = new Float32Array(W * H).fill(-1e9), back = new Float32Array(W * H).fill(-1e9), whose = new Int32Array(W * H);
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3], ax = p[a] - x0, ay = p[a + 1] - y0, bx = p[b] - x0, by = p[b + 1] - y0, cx = p[c] - x0, cy = p[c + 1] - y0;
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-12) continue;
    const layer = area > 0 ? front : back, ex = Math.max(ax, bx, cx), ey = Math.max(ay, by, cy);
    for (let y = Math.ceil(Math.min(ay, by, cy)); y <= ey; y++) for (let x = Math.ceil(Math.min(ax, bx, cx)); x <= ex; x++) {
      const v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area, w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area;
      if (v < 0 || w < 0 || v + w > 1) continue;
      const depth = p[a + 2] + v * (p[b + 2] - p[a + 2]) + w * (p[c + 2] - p[a + 2]), i = y * W + x;
      if (depth > layer[i]) { layer[i] = depth; if (layer === back) whose[i] = t / 3; }
    }
  }
  // Coat and horn may be up to 0.05 mm apart. So a point is open only if it is so 0.05 mm to each side of it as well.
  const openAt = (x, y) => {
    let [near, far] = [-1e9, -1e9];
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3], ax = p[a], ay = p[a + 1], bx = p[b], by = p[b + 1], cx = p[c], cy = p[c + 1];
      if (x < Math.min(ax, bx, cx) || x > Math.max(ax, bx, cx) || y < Math.min(ay, by, cy) || y > Math.max(ay, by, cy)) continue;
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay), v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area, w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area;
      if (!(v >= 0 && w >= 0 && v + w <= 1)) continue;
      const depth = p[a + 2] + v * (p[b + 2] - p[a + 2]) + w * (p[c + 2] - p[a + 2]);
      if (area > 0) near = Math.max(near, depth); else far = Math.max(far, depth);
    }
    return far > near + 1e-4;
  };
  let [open, raw, seen, where] = [0, 0, 0, null];
  for (let i = 0; i < W * H; i++) {
    if (front[i] > -1e8 || back[i] > -1e8) seen++;
    if (back[i] <= front[i] + 1e-4) continue;
    raw++;
    const [x, y, d] = [(i % W) + x0, Math.floor(i / W) + y0, TOUCH / STEP];
    if ([[0, 0], [d, 0], [-d, 0], [0, d], [0, -d]].every(([u, v]) => openAt(x + u, y + v))) { open++; where ??= whose[i]; }
  }
  return { open, raw, seen, where: where === null ? null : beast.nameOf(where) };
};
const SIDES = Array.from({ length: 36 }, (_, k) => (k * Math.PI) / 18), BELOW = Math.PI / 6;
const below = async ({ kind, tier, move }) => {
  const beast = await load(kind, tier), out = { views: 0, seen: 0, open: 0, raw: 0, worst: null };
  const look = (pose, ups = [BELOW]) => { for (const up of ups) for (const turn of SIDES) { const { open, raw, seen, where } = holes(beast, turn, up); out.views++; out.seen += seen; out.open += open; if (up === BELOW) out.raw += raw; if (open) out.worst ??= `${pose}, from ${Math.round((turn * 180) / Math.PI)}°: ${open} points at ${where}`; } };
  // At rest also level, from above and from straight below.
  if (move < 0) look('at rest', [BELOW, 0, -BELOW, 1.4]);
  else { const seconds = MOVES[move][4]; await throughMove(beast, MOVES[move], { every: Math.round((seconds * FPS) / 4) - 7 }, (pose) => look(pose)); }
  return out;
};

/** A module of the app. Vite gives up on a module after a minute, which a busy computer can need. What it has read by then it keeps, so it is asked again. */
const appModule = async (server, name) => {
  for (let left = 5; ; left--) try { return await server.ssrLoadModule(name); } catch (error) { if (!left || !/transport invoke timed out/.test(error.message)) throw error; }
};

/** Node has no page and no server for the models. This plays both for the modules of the app. */
const playPage = () => {
  class Picture { constructor() { this.width = this.height = 4; } close() {} }
  Object.assign(globalThis, { ImageBitmap: Picture, createImageBitmap: async () => new Picture(), window: globalThis.window ?? {} });
  globalThis.ProgressEvent = class extends Event { constructor(type, init = {}) { super(type); Object.assign(this, { lengthComputable: false, loaded: 0, total: 0 }, init); } };
  const Plain = globalThis.Request;
  globalThis.Request = class extends Plain { constructor(input, init) { super(typeof input === 'string' && input.startsWith('/') ? `https://mikdash.app${input}` : input, init); } };
  globalThis.fetch = async (request) => {
    // The three animals come from the folder that is tested, all other models from the app.
    const { pathname } = new URL(typeof request === 'string' ? request : request.url, 'https://mikdash.app'), [, of, name] = /^\/models\/(lite|hd)\/([\w-]+\.glb)$/.exec(pathname) ?? [], file = [`${MODELS}/${of}/${name}`, `public/models/${of}/${name}`].find((f) => fs.existsSync(f));
    return of && file ? new Response(fs.readFileSync(file), { status: 200, headers: { 'Content-Type': 'model/gltf-binary' } }) : new Response('', { status: 404 });
  };
};

// ---------------------------------------------------------------------------
// Semichah: the hands of the owner on the head, in the scenes of the app
// ---------------------------------------------------------------------------

/**
 * In the third House the owner wears the dress of our time and has no sculpt, so the stage itself lays his hands on the animal. It laid them where the head of the
 * simple animal was. `pressOn` in `korbanosStage.ts` lays them on the skin that is shown. As long as the tracked file has no such function, the change waits in
 * this patch, and the scenes are measured without it and with it.
 */
const STAGE = 'src/builders/korbanosStage.ts', PATCH = '.task/korbanosStage-semichah-21a.patch', hasPress = /function pressOn\(/.test(fs.readFileSync(STAGE, 'utf8')), canPress = hasPress || fs.existsSync(PATCH);
/** The text of a file after a patch (unified diff). Every line around a change must be as the patch says. */
const patched = (text, patch) => {
  const lines = text.split('\n'), out = [];
  let at = 0;
  for (const hunk of patch.split(/^(?=@@ )/m).slice(1)) {
    const [head, ...body] = hunk.replace(/\n$/, '').split('\n'), from = Number(/^@@ -(\d+)/.exec(head)[1]) - 1;
    while (at < from) out.push(lines[at++]);
    for (const line of body) {
      if (line[0] === '+') { out.push(line.slice(1)); continue; }
      assert.equal(lines[at], line.slice(1), `${PATCH} does not fit line ${at + 1} of ${STAGE}`);
      if (line[0] === ' ') out.push(lines[at]);
      at++;
    }
  }
  return [...out, ...lines.slice(at)].join('\n');
};
const facesOf = (mesh, keep = () => true) => {
  mesh.updateWorldMatrix(true, false);
  if (mesh.isSkinnedMesh) mesh.skeleton.update();
  const { position } = mesh.geometry.attributes, { index } = mesh.geometry, points = Array.from({ length: position.count }, (_, i) => mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld)), out = [];
  for (let i = 0; i < (index ? index.count : position.count); i += 3) { const three = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k)); if (keep(three)) out.push(three.map((k) => points[k])); }
  return out;
};
const ray = new THREE.Ray(), met = new THREE.Vector3(), closest = new THREE.Vector3(), face = new THREE.Triangle();
/** How many pairs of faces of two bodies cut each other. */
const cutsBetween = (one, two) => {
  const all = new THREE.Box3().setFromPoints(one.flat()), near = two.map((f) => [f, new THREE.Box3().setFromPoints(f)]).filter(([, box]) => box.intersectsBox(all)), way = new THREE.Vector3(), box = new THREE.Box3();
  const goes = (p, q, [a, b, c]) => { const long = way.subVectors(q, p).length(); if (long < 1e-9) return false; ray.set(p, way.divideScalar(long)); return Boolean(ray.intersectTriangle(a, b, c, false, met)) && met.distanceTo(p) <= long; };
  let n = 0;
  for (const f of one) { box.setFromPoints(f); for (const [g, other] of near) if (box.intersectsBox(other) && [0, 1, 2].some((k) => goes(f[k], f[(k + 1) % 3], g) || goes(g[k], g[(k + 1) % 3], f))) n++; }
  return n;
};
/** How deep the deepest corner of a hand lies in the skin of an animal (the way to the nearest face), and how near the hand comes to the skin below it. */
const pressOf = (hand, skin) => {
  const points = [...new Set(hand.flat())], all = new THREE.Box3().setFromPoints(points).expandByScalar(0.12), near = skin.filter((f) => new THREE.Box3().setFromPoints(f).intersectsBox(all)), ways = [[0.31, 0.9, 0.29], [-0.52, -0.21, 0.83], [0.77, 0.36, -0.53]].map((w) => new THREE.Vector3(...w).normalize());
  let [deep, gap] = [0, Infinity];
  for (const p of points) {
    ray.origin.copy(p).y += 0.6; ray.direction.set(0, -1, 0);
    let top = -Infinity;
    for (const [a, b, c] of near) if (ray.intersectTriangle(a, b, c, false, met)) top = Math.max(top, met.y);
    gap = Math.min(gap, p.y - top);
    if (p.y > top) continue;
    if (ways.filter((w) => { ray.set(p, w); return skin.reduce((n, [a, b, c]) => n + (ray.intersectTriangle(a, b, c, false, met) ? 1 : 0), 0) % 2; }).length < 2) continue;
    deep = Math.max(deep, near.reduce((least, f) => Math.min(least, face.set(...f).closestPointToPoint(p, closest).distanceTo(p)), Infinity));
  }
  return { deep, gap };
};
const LEANS = { bull: 'olah_1_semichah', lamb: 'chatas_1_shechitah', ram: 'asham_1_shechitah' };
/** Each owner in the scenes of some eras: what his hands, his sleeves and his body do to the animal, at several moments. */
const hands = async ({ kinds, tier, eras, press }) => {
  playPage();
  const plain = () => new THREE.DataTexture(new Uint8Array(64).fill(180), 4, 4), ids = Object.fromEntries(kinds.map((kind) => [kind, LEANS[kind]]));
  const context = new Proxy({}, { get: (own, name) => own[name] ?? ({ getImageData: (_x, _y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(180) }), createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), measureText: () => ({ width: 10 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) }[name] ?? (() => undefined)), set: (own, name, value) => { own[name] = value; return true; } });
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => context }) };
  const { createServer } = await import('vite'), text = press && !hasPress ? patched(fs.readFileSync(STAGE, 'utf8'), fs.readFileSync(PATCH, 'utf8')) : null, cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-21a-hands-'));
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false, fs: { allow: [process.cwd(), fs.realpathSync('node_modules')] } }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true }, cacheDir,
    plugins: [{ name: 'forge-21a-stage', enforce: 'pre', load: (id) => (text && id.endsWith(`/${STAGE}`) ? text : undefined) }],
  });
  try {
    const { buildAvodahSequences } = await appModule(server, '/src/builders/avodahSequences.ts'), { DEFAULT_SEQUENCE_STATE, INDIVIDUAL_KORBAN_SEQUENCE_IDS, getSequenceForEra } = await appModule(server, '/src/data/sequences.ts');
    const made = new Map(), library = new Proxy({}, { get: (_, name) => { if (typeof name !== 'string') return undefined; if (!made.has(name)) made.set(name, new THREE.MeshStandardMaterial({ name, map: plain() })); return made.get(name); } });
    const kohanim = new THREE.Group(), gadol = new THREE.Group(), body = new THREE.Group();
    gadol.name = 'gadol'; body.name = 'body'; kohanim.add(gadol.add(body));
    const scenes = buildAvodahSequences(library, new Proxy({ normalFromAlbedo: plain }, { get: (own, name) => own[name] ?? (typeof name === 'string' ? plain() : undefined) }), { kohanim }), root = new THREE.Group().add(scenes.group, scenes.eraGroup), rows = [];
    scenes.setQuality(tier === 'hd' ? 'ultra' : 'high');
    for (const era of eras) for (const [kind, id] of Object.entries(ids)) {
      const sequenceId = INDIVIDUAL_KORBAN_SEQUENCE_IDS.find((s) => getSequenceForEra(s, era).stages.some((one) => one.id === id)), { stages } = getSequenceForEra(sequenceId, era), stageIndex = stages.findIndex((one) => one.id === id);
      scenes.apply({ ...DEFAULT_SEQUENCE_STATE, ...stages[stageIndex].sceneState, active: true, sequenceId, stageIndex, realism: 'realistic' }, era);
      const shown = (test) => { const list = []; root.traverseVisible((o) => { if (test(o)) list.push(o); }); return list; }, modern = era === 'bayis_shlishi';
      const cast = () => ({ man: shown((o) => /^(owner|elder)$/.test(o.name))[0], beast: shown((o) => o.name === `sculpted-animal-korban_${kind}_sculpt`)[0] }), dressed = ({ man }) => man && (modern || man.children.some((o) => o.name.startsWith('sculpted-human')));
      for (let i = 0; i < 6000 && !(cast().beast && dressed(cast())); i++) await new Promise((done) => setTimeout(done, 5));
      const { man, beast } = cast(), what = `${kind} ${tier}, ${era}`;
      assert.ok(beast && dressed({ man }), `${what}: the owner or the animal does not come on`);
      const one = { kind, tier, era, press, R: { deep: 0, gap: Infinity, far: 0, horn: 0, coat: 0 }, L: { deep: 0, gap: Infinity, far: 0, horn: 0, coat: 0 }, each: 0, rest: 0, bowl: 0, looks: 0, control: 0 };
      for (const t of [2, 5.5, 9]) for (let f = 0; f < 30; f++) {
        scenes.update(t + f / 30);
        if (f % 10 !== 9) continue;
        root.updateMatrixWorld(true);
        const skins = skinsOf(beast), horn = skins.filter((o) => /horn/.test(o.name)).flatMap((o) => facesOf(o)), coat = skins.filter((o) => !/horn/.test(o.name)).flatMap((o) => facesOf(o)), back = man.matrixWorld.clone().invert(), p = new THREE.Vector3(), own = { R: [], L: [] }, rest = [], pieces = [];
        for (const mesh of shownIn(man)) {
          if (/shadow/.test(mesh.material.name)) continue;
          if (mesh.isSkinnedMesh) {
            const { skinIndex, skinWeight } = mesh.geometry.attributes, strong = (i) => { let best = 0; for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k; return mesh.skeleton.bones[skinIndex.getComponent(i, best)].name; };
            for (const side of ['R', 'L']) if (/skin/.test(mesh.name + mesh.material.name)) own[side].push(...facesOf(mesh, ([i]) => strong(i) === `hand${side}`));
          } else {
            // The hands of the stage: skin in front of the man and below his face. Both are in the mesh of his body, or each is a mesh of its own.
            const before = [];
            for (const three of facesOf(mesh)) { p.copy(three[0]).applyMatrix4(back); if (/skin/.test(mesh.material.name) && p.z > 0.25 && p.y > 0.5 && p.y < 1.5) before.push([p.x, three]); else rest.push(three); }
            if (before.length && before.length * 3 === (mesh.geometry.index ?? mesh.geometry.attributes.position).count) pieces.push([before.reduce((sum, [x]) => sum + x, 0) / before.length, before.map(([, three]) => three)]);
            else for (const [x, three] of before) own[x < 0 ? 'R' : 'L'].push(three);
          }
        }
        pieces.sort((a, b) => a[0] - b[0]).forEach(([, faces], n) => own[n ? 'L' : 'R'].push(...faces));
        assert.ok(own.R.length > 100 && own.L.length > 100, `${what}: hands of ${own.R.length} and ${own.L.length} faces`);
        for (const side of ['R', 'L']) {
          const { deep, gap } = pressOf(own[side], [...coat, ...horn]), row = one[side];
          row.deep = Math.max(row.deep, deep); row.gap = Math.min(row.gap, gap); row.far = Math.max(row.far, gap);
          row.horn = Math.max(row.horn, cutsBetween(own[side], horn)); row.coat = Math.max(row.coat, cutsBetween(own[side], coat));
        }
        if (modern) { one.each = Math.max(one.each, cutsBetween(own.R, own.L)); one.rest = Math.max(one.rest, cutsBetween(rest, [...coat, ...horn])); one.bowl = Math.max(one.bowl, cutsBetween(shown((o) => o.isMesh && /:held$/.test(o.name)).flatMap((o) => facesOf(o)), [...coat, ...horn])); }
        // The measure itself: the same hand 5 mm lower
        if (!one.looks++) { const lower = own.L.map((three) => three.map((q) => q.clone().setY(q.y - 0.005 - Math.max(0, one.L.gap)))); one.control = Math.min(cutsBetween(lower, coat), pressOf(lower, [...coat, ...horn]).deep * 1e4); }
      }
      rows.push(one);
    }
    scenes.dispose();
    return rows;
  } finally { await server.close(); fs.rmSync(cacheDir, { recursive: true, force: true }); }
};
const skinsOf = (root) => { const list = []; root.traverse((o) => { if (o.isSkinnedMesh) list.push(o); }); return list; };
const shownIn = (root) => { const list = []; root.traverseVisible((o) => { if (o.isMesh) list.push(o); }); return list; };

/** Runs a job in a thread of its own. As many run at once as the computer has cores for. */
const inThread = (job) => new Promise((resolve, reject) => {
  const w = new Worker(new URL(import.meta.url), { argv: args, workerData: { models: MODELS, masters: MASTERS, ...job } });
  w.once('message', resolve); w.once('error', reject);
  w.once('exit', (code) => reject(new Error(`a thread stopped without a result (${code}): ${JSON.stringify(job)}`)));
});
const waiting = [];
let free = Math.max(2, Math.min(8, availableParallelism()));
const queued = (job) => new Promise((resolve, reject) => {
  const next = () => { if (!free || !waiting.length) return; free--; const one = waiting.shift(); inThread(one.job).then(one.resolve, one.reject).finally(() => { free++; next(); }); };
  waiting.push({ job, resolve, reject });
  next();
});
if (!isMainThread) {
  parentPort.postMessage(await { movement, below, hands }[workerData.task](workerData));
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
    console.log(`  FAIL  ${name}\n        ${String(err?.stack ?? err).split('\n').slice(0, 14).join('\n        ')}`);
  }
};
const every = async (visit, tiers = TIERS) => {
  const notes = [];
  for (const kind of KINDS) for (const tier of tiers) { const note = await visit(kind, tier, `${kind} ${tier}`); if (note) notes.push(`${kind} ${tier}: ${note}`); }
  return notes.join('; ');
};
const beasts = {};
const beastOf = (kind, tier) => (beasts[`${kind}/${tier}`] ??= load(kind, tier));
const median = (list) => list[Math.floor(list.length / 2)];

// ---------------------------------------------------------------------------
console.log('1. Files');

await check('files: triangles and bytes are within the budget', () => every((kind, tier, what) => {
  const { gltf, bytes } = readGlb(fileOf(kind, tier)), tris = trianglesIn(gltf), { least, most, bytes: heavy } = BUDGET[tier === 'master' ? 'hd' : tier];
  assert.ok(tris >= least && tris <= most, `${what}: ${tris} triangles, allowed are ${least} to ${most}`);
  if (tier !== 'master') assert.ok(bytes <= heavy, `${what}: ${bytes} bytes, and ${heavy} are allowed`);
  return `${tris} triangles, ${bytes} bytes`;
}, FILES));

await check('files: GPL-3.0-or-later in the masters and in both tiers, from the pipeline of this cycle, with plain indexed masters', async () => {
  await every((kind, tier, what) => {
    const { asset } = readGlb(fileOf(kind, tier)).gltf;
    assert.ok(tier === 'master' ? /^Copyright \(C\) .*GPL-3\.0-or-later/.test(asset.copyright) : asset.copyright?.includes(GPL), `${what}: no licence (${asset.copyright})`);
    assert.doesNotMatch(JSON.stringify(asset), /AGPL|CC-BY|sketchfab|turbosquid|quixel|readyplayer/i, what);
  }, FILES);
  for (const kind of KINDS) {
    const { gltf } = readGlb(fileOf(kind, 'master'));
    assert.match(gltf.asset.generator ?? '', /author-forge-v2-batch3a-bull-lamb-ram/, `${kind}: the master does not come from the pipeline of this cycle`);
    assert.deepEqual(gltf.extensionsUsed ?? [], [], `${kind}: the master is packed`);
    for (const { primitives } of gltf.meshes) for (const p of primitives) assert.equal(gltf.accessors[p.attributes.POSITION].componentType, 5126, `${kind}: the places of the master are not plain numbers`);
  }
});

await check('files: a coat and what is horn, as the app looks for them, indexed, solid and drawn from the front only', () => every(async (kind, tier, what) => {
  const { gltf } = readGlb(fileOf(kind, tier)), names = [`${kind}_coat`, `${kind}_horns_hooves`];
  assert.deepEqual(gltf.meshes.map((m) => m.name).sort(), names, what);
  assert.deepEqual(gltf.materials.map((m) => m.name).sort(), names, what);
  assert.deepEqual(gltf.nodes.map((n) => n.name).sort(), [...names, `${kind}_rig`, ...SIXTEEN, ...HOOVES].sort(), `${what}: something else hangs on the animal`);
  for (const m of gltf.materials) {
    assert.ok(!m.doubleSided && (m.alphaMode ?? 'OPAQUE') === 'OPAQUE' && m.pbrMetallicRoughness.metallicFactor === 0 && !m.emissiveTexture, `${what}: ${m.name}`);
    assert.ok(m.normalTexture && m.occlusionTexture && m.pbrMetallicRoughness.baseColorTexture && m.pbrMetallicRoughness.metallicRoughnessTexture, `${what}: ${m.name} lacks a picture`);
  }
  (await sceneOf(kind, tier)).traverse((o) => {
    if (!o.isMesh) return;
    assert.ok(o.isSkinnedMesh && o.geometry.index && o.geometry.attributes.position.count < 65536, `${what}: ${o.name}`);
    assert.ok(o.material.side === THREE.FrontSide && !o.material.transparent && o.material.alphaTest === 0 && !o.geometry.attributes.color, `${what}: ${o.name} is not a plain solid`);
  });
}, FILES));

await check('files: the compiler, as it is, makes the same six files again, byte for byte', async () => {
  const to = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-21a-'));
  try {
    await Promise.all(KINDS.map((kind) => promisify(execFile)(process.execPath, ['scripts/compile-hero-assets.mjs', `--in=${MASTERS}`, `--out=${to}/${kind}`, `--only=korban_${kind}_sculpt`], { maxBuffer: 1 << 26 })));
    return await every((kind, tier, what) => {
      const [made, shipped] = [`${to}/${kind}/${tier}/korban_${kind}_sculpt.glb`, fileOf(kind, tier)].map((file) => fs.readFileSync(file));
      assert.ok(made.equals(shipped), `${what}: the shipped file is not what the compiler makes of the master`);
      return `sha256 ${createHash('sha256').update(shipped).digest('hex')}`;
    });
  } finally { fs.rmSync(to, { recursive: true, force: true }); }
});

// ---------------------------------------------------------------------------
console.log('2. Skeleton');

await check('skeleton: every joint is where it was, with the same turn, under the same parent', () => every(async (kind, tier, what) => {
  const { bones, meshes } = await beastOf(kind, tier);
  assert.deepEqual(Object.keys(bones).sort(), [...SIXTEEN, ...HOOVES].sort(), what);
  for (const [name, parent, ...rest] of REST[kind]) {
    const bone = bones[name], now = [...bone.position, ...bone.quaternion];
    assert.equal(bone.parent.name, parent, `${what}: ${name} hangs on ${bone.parent.name}`);
    const sign = Math.sign(now.slice(3).reduce((sum, x, k) => sum + x * rest[k + 3], 0));
    now.forEach((x, k) => assert.ok(Math.abs((k > 2 ? sign * x : x) - rest[k]) < 3e-4, `${what}: ${name} has moved: ${now.map((n) => n.toFixed(4))}, was ${rest}`));
    assert.ok(bone.scale.distanceTo(new THREE.Vector3(1, 1, 1)) < 1e-5, `${what}: ${name} is scaled`);
  }
  // At rest all bones put a corner in the same place, so nothing is bent in the file.
  for (const { mesh } of meshes) {
    const [first, ...others] = mesh.skeleton.bones.map((bone, i) => new THREE.Matrix4().multiplyMatrices(bone.matrixWorld, mesh.skeleton.boneInverses[i]).multiply(mesh.bindMatrix).elements);
    others.forEach((e, i) => e.forEach((x, k) => assert.ok(Math.abs(x - first[k]) < 1e-3, `${what}: ${mesh.skeleton.bones[i + 1].name} is not at rest in the file`)));
  }
  // With this entry the importer of Blender sets the packed files 0.9 m too low, and every sheet that is rendered from them is wrong.
  for (const skin of readGlb(fileOf(kind, tier)).gltf.skins) assert.equal(skin.skeleton, undefined, `${what}: the skin names a joint as its skeleton`);
}, FILES));

await check('skeleton: weights are whole and finite, every joint but the root carries skin, and a hoof, a horn and an eye each move as one', () => every(async (kind, tier, what) => {
  const beast = await beastOf(kind, tier), carried = new Set();
  for (const { mesh } of beast.meshes) {
    const { skinWeight, skinIndex } = mesh.geometry.attributes;
    for (let i = 0; i < skinWeight.count; i++) {
      const four = [0, 1, 2, 3].map((k) => skinWeight.getComponent(i, k));
      assert.ok(four.every((w) => Number.isFinite(w) && w >= 0) && Math.abs(four.reduce((a, b) => a + b, 0) - 1) < 0.02, `${what}: weights ${four}`);
      four.forEach((w, k) => { if (w > 0.5) carried.add(mesh.skeleton.bones[skinIndex.getComponent(i, k)].name); });
    }
  }
  assert.deepEqual([...carried].sort(), [...SIXTEEN, ...HOOVES].filter((b) => b !== 'root').sort(), what);
  for (const list of Object.values(beast.horny())) for (const { corners, bone } of list) for (const i of corners) assert.ok(beast.strong[i] === bone && Math.max(...beast.weights.subarray(i * 4, i * 4 + 4)) > 0.995, `${what}: a hard part bends at ${beast.corner(i).toArray()}`);
}, FILES));

await check('skeleton: all eight toes stand on y = 0, and the face looks to +Z', () => every(async (kind, tier, what) => {
  const beast = await beastOf(kind, tier), feet = beast.horny().hoof.map((h) => Math.min(...h.corners.map((i) => beast.still[i * 3 + 1])));
  let low = Infinity;
  for (let i = 0; i < beast.count; i++) low = Math.min(low, beast.still[i * 3 + 1]);
  assert.ok(low > -0.0015 && feet.every((y) => Math.abs(y) < 0.0015), `${what}: the feet are at ${feet.map(mm)} mm, the lowest corner at ${mm(low)} mm`);
  assert.ok(beast.face().front.z > 0.8 && beast.face().way.z > 0 && beast.joint.ear_L.x > 0 && beast.joint.tail.z < beast.joint.chest.z, `${what}: it looks to ${beast.face().way.toArray()}`);
}, FILES));

// ---------------------------------------------------------------------------
console.log('3. Body');

/** Whether a place lies inside the skin: a line from it to the outside meets the skin an odd number of times. Two of three lines decide. */
const inside = (beast, p) => {
  let odd = 0;
  for (const [x, y, z] of [[0.31, 0.9, 0.29], [-0.52, -0.21, 0.83], [0.77, 0.36, -0.53]]) {
    let n = 0;
    for (let t = 0; t < beast.faces; t++) if (!beast.tiny[t] && meet(p.x, p.y, p.z, x, y, z, beast.still, ...[0, 1, 2].map((k) => beast.index[t * 3 + k] * 3)) > 0) n++;
    odd += n % 2;
  }
  return odd > 1;
};
const closed = (beast, what) => {
  const { pieces, open, odd } = beast.skin(), say = (list) => list.slice(0, 3).map(([i]) => `${beast.strong[i]} (${beast.corner(i).toArray().map((x) => x.toFixed(3)).join(' ')})`).join(', ');
  assert.equal(open.length, 0, `${what}: ${open.length} open edges, at ${say(open)}`);
  assert.equal(odd.length, 0, `${what}: ${odd.length} edges with more than two faces, at ${say(odd)}`);
  assert.equal(pieces.length, 1, `${what}: the animal is in ${pieces.length} pieces`);
};
await check('body: ears, horns, eyes, hooves and tail are one closed skin with the body, with no gap wider than 0.05 mm', () => every(async (kind, tier, what) => {
  const beast = await beastOf(kind, tier);
  closed(beast, what);
  const [coat, horny] = beast.meshes, seam = beast.pairs.filter(([i, j]) => (i < coat.to) !== (j < coat.to)), { hoof, eye, horn } = beast.horny();
  assert.equal(horny.name, 'horns_hooves');
  // Each hard part touches the coat all round its edge.
  for (const [name, list] of Object.entries({ hoof, eye, horn })) for (const one of list) {
    const rim = new Set(beast.skin(one.faces).open.flat()), held = new Set(seam.flat().map((i) => beast.same[i]));
    assert.ok(rim.size >= 6 && [...rim].every((i) => held.has(i)), `${what}: a ${name} on ${one.bone} does not touch the coat all round`);
  }
  return `widest gap ${mm(Math.max(...seam.map(([i, j]) => beast.apart(i, j, beast.still))))} mm at ${seam.length} corners`;
}, FILES));

/** The small faces: each hangs on one corner of the skin that one sees, or on none, and all else of it lies inside the body. */
const hidden = (beast, what) => {
  const tiny = Array.from(beast.tiny.keys()).filter((t) => beast.tiny[t]), at = (p) => p.toArray().map((x) => x.toFixed(4));
  assert.ok(tiny.length < 800, `${what}: ${tiny.length} faces smaller than ${TINY * 1000} mm`);
  let hang = 0;
  for (const t of tiny) {
    const three = [0, 1, 2].map((k) => beast.index[t * 3 + k]), deep = three.filter((i) => !beast.outer.has(beast.same[i]));
    assert.ok(deep.length >= 2, `${what}: a small face is part of the skin at ${at(beast.middle(t))}`);
    if (deep.length === 2) hang++;
    for (const i of deep) assert.ok(inside(beast, beast.corner(i)), `${what}: a small face lies outside at ${at(beast.corner(i))}`);
  }
  assert.ok(hang > 0, `${what}: no small face holds a corner`);
  return `${tiny.length}`;
};
await check('body: the few small faces that hold corners in place are inside the skin, where no eye sees them', () => every(async (kind, tier, what) => hidden(await beastOf(kind, tier), what), FILES));

// ---------------------------------------------------------------------------
console.log('4. Tamim');

const lengthFrom = (beast, corners, from) => Math.max(...corners.map((i) => beast.corner(i).distanceTo(from)));
const alike = (what, a, b, within) => assert.ok(Math.abs(a - b) <= within * Math.max(a, b), `${what}: ${a.toPrecision(4)} on the left and ${b.toPrecision(4)} on the right`);
/** An ear: the faces that its bone carries. */
const earOf = (beast, side) => { const faces = Array.from({ length: beast.faces }, (_, t) => t).filter((t) => !beast.tiny[t] && [0, 1, 2].every((k) => beast.strong[beast.index[t * 3 + k]] === `ear_${side}`)); return { faces, area: faces.reduce((sum, t) => sum + beast.area(t), 0), corners: [...new Set(faces.flatMap((t) => [0, 1, 2].map((k) => beast.index[t * 3 + k])))] }; };
/** The simplifier of the small file takes other corners away on the left than on the right, so there the sizes may differ a little more. */
const pairs = (beast, what, lite = false) => {
  const { horn, eye, hoof } = beast.horny(), poll = beast.face().ears, notes = [];
  assert.equal(horn.length, beast.kind === 'lamb' ? 0 : 2, `${what}: ${horn.length} horns`);
  assert.equal(eye.length, 2, `${what}: ${eye.length} eyes`);
  assert.deepEqual(hoof.map((h) => h.bone).sort(), [...HOOVES].sort(), `${what}: hooves`);
  const [left, right] = ['L', 'R'].map((side) => earOf(beast, side)), long = [left, right].map((e, k) => lengthFrom(beast, e.corners, beast.joint[k ? 'ear_R' : 'ear_L']));
  alike(`${what}: size of the ears`, left.area, right.area, lite ? 0.12 : 0.03);
  alike(`${what}: length of the ears`, ...long, 0.03);
  notes.push(`ears ${long.map((x) => (x * 100).toFixed(1))} cm`);
  for (const [name, list, within] of [['horns', horn, 0.03], ['eyes', eye, 0.03]]) if (list.length) {
    assert.deepEqual(list.map((h) => h.side), ['L', 'R'], `${what}: both ${name} are on one side`);
    alike(`${what}: size of the ${name}`, list[0].area, list[1].area, within);
    alike(`${what}: reach of the ${name}`, lengthFrom(beast, list[0].corners, poll), lengthFrom(beast, list[1].corners, poll), within);
  }
  for (const end of ['F', 'B']) { const two = ['L', 'R'].map((side) => hoof.find((h) => h.bone === `leg_${end}${side}_hoof`)); alike(`${what}: size of the ${end === 'F' ? 'fore' : 'hind'} hooves`, two[0].area, two[1].area, 0.04); }
  return notes.join();
};
await check('tamim: two whole ears, two eyes, two horns (none on the lamb) and four hooves, left and right alike', () => every(async (kind, tier, what) => pairs(await beastOf(kind, tier), what, tier === 'lite'), FILES));

/** The outlines of a hoof at the height `y`: for each the area inside it in cm². */
const outlines = (beast, { faces }, y) => {
  const next = new Map(), { still, index, same } = beast;
  for (const t of faces) {
    const cut = [];
    for (let k = 0; k < 3; k++) {
      const [i, j] = [index[t * 3 + k], index[t * 3 + ((k + 1) % 3)]], [a, b] = [still[i * 3 + 1] - y, still[j * 3 + 1] - y];
      if (a > 0 === b > 0) continue;
      const s = a / (a - b), [u, v] = [same[i], same[j]];
      cut.push({ name: u < v ? `${u}/${v}` : `${v}/${u}`, up: b > 0, x: still[i * 3] + s * (still[j * 3] - still[i * 3]), z: still[i * 3 + 2] + s * (still[j * 3 + 2] - still[i * 3 + 2]) });
    }
    if (cut.length === 2) { const [from, to] = cut[0].up ? cut : [cut[1], cut[0]]; next.set(from.name, { ...from, to: to.name }); }
  }
  const list = [];
  while (next.size) {
    let [name, one] = next.entries().next().value, area = 0;
    const first = one;
    while (one) { next.delete(name); const then = next.get(one.to) ?? (one.to === first.name ? first : null); assert.ok(then, 'an outline of a hoof is open'); area += (one.x * then.z - then.x * one.z) / 2; if (then === first) break; [name, one] = [one.to, then]; }
    list.push(Math.abs(area) * 1e4);
  }
  return list;
};
await check('tamim: each hoof is cloven into two whole toes of the same size', () => every(async (kind, tier, what) => {
  const beast = await beastOf(kind, tier), high = kind === 'bull' ? 0.02 : 0.009;
  return beast.horny().hoof.map((h) => {
    const toes = outlines(beast, h, high);
    assert.equal(toes.length, 2, `${what}: ${h.bone} has ${toes.length} toes`);
    alike(`${what}: toes of ${h.bone}`, ...toes, 0.12);
    return toes.map((a) => a.toFixed(1)).join('+');
  }).join(' ') + ' cm²';
}, FILES));

/** The middle line of a horn from its root to its tip, by the way along its surface, and how it turns and thins. */
const lineOf = (beast, { faces }) => {
  const { same, index } = beast, near = new Map(), far = new Map(), link = (a, b) => { if (!near.has(a)) near.set(a, new Map()); near.get(a).set(b, beast.apart(a, b, beast.still)); };
  for (const t of faces) for (let k = 0; k < 3; k++) { const [a, b] = [same[index[t * 3 + k]], same[index[t * 3 + ((k + 1) % 3)]]]; link(a, b); link(b, a); }
  const todo = [...new Set(beast.skin(faces).open.flat())].map((i) => [0, i]);
  for (const [, i] of todo) far.set(i, 0);
  while (todo.length) { todo.sort((a, b) => b[0] - a[0]); const [d, i] = todo.pop(); if (d > far.get(i)) continue; for (const [j, w] of near.get(i)) if (d + w < (far.get(j) ?? Infinity)) { far.set(j, d + w); todo.push([d + w, j]); } }
  const end = Math.max(...far.values()), N = 10, bands = Array.from({ length: N }, () => []);
  // Points spread over each face, each with its own way from the root
  for (const t of faces) { const [a, b, c] = [0, 1, 2].map((k) => same[index[t * 3 + k]]); for (let u = 0; u < 6; u++) for (let v = 0; u + v < 6; v++) { const [x, y] = [(u + 1 / 3) / 6, (v + 1 / 3) / 6], z = 1 - x - y, d = x * far.get(a) + y * far.get(b) + z * far.get(c); bands[Math.min(N - 1, Math.floor((d / end) * N))].push(beast.corner(a).multiplyScalar(x).addScaledVector(beast.corner(b), y).addScaledVector(beast.corner(c), z)); } }
  // The first band ends at the skin, which cuts the horn at a slant
  const line = bands.slice(1).filter((b) => b.length > 2).map((b) => b.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(b.length));
  // How far it is round the horn: the skin of a stretch by its length
  const round = (from, to) => { let sum = 0; for (const t of faces) { const d = [0, 1, 2].reduce((n, k) => n + far.get(same[index[t * 3 + k]]) / 3, 0) / end; if (d >= from && d < to) sum += beast.area(t); } return sum / ((to - from) * end); };
  let turned = 0;
  for (let i = 2; i < line.length; i++) turned += line[i].clone().sub(line[i - 1]).angleTo(line[i - 1].clone().sub(line[i - 2]));
  return { long: end, turned: (turned * 180) / Math.PI, root: round(0.1, 0.4), tip: round(0.85, 1) };
};
await check('kinds: the ram has the wound horn of a shofar, the bull a short open curve, the lamb none; the sheep have a broad tail, the bull a thin one with a tuft', () => every(async (kind, tier, what) => {
  const beast = await beastOf(kind, tier), { horn } = beast.horny(), notes = [];
  for (const one of horn) {
    const { long, turned, root, tip } = lineOf(beast, one);
    if (kind === 'ram') assert.ok(turned > 200 && long > 0.3, `${what}: a horn of ${long.toFixed(2)} m turns by ${turned.toFixed(0)}°`); else assert.ok(turned < 150 && long > 0.08, `${what}: a horn of ${long.toFixed(2)} m turns by ${turned.toFixed(0)}°`);
    assert.ok(tip < 0.6 * root, `${what}: the horn does not run out into a point (${mm(root)} mm round, at the tip ${mm(tip)} mm)`);
    notes.push(`horn ${(long * 100).toFixed(0)} cm, turned by ${turned.toFixed(0)}°, ${(root * 100).toFixed(0)} cm round at the root and ${(tip * 100).toFixed(0)} cm at the tip`);
  }
  // Width of the tail and of the body, in steps of height
  const wide = (bone, low, high) => { const xs = []; for (let i = 0; i < beast.count; i++) { const y = beast.still[i * 3 + 1]; if (beast.strong[i] === bone && y >= low && y < high) xs.push(beast.still[i * 3]); } return xs.length ? Math.max(...xs) - Math.min(...xs) : 0; };
  const tail = beast.joint.tail.y, body = wide('spine', 0, 9), all = wide('tail', 0, 9);
  if (kind === 'bull') {
    // How wide the tail is at each 3 cm of its height, from below its root to above its tip
    const faces = Array.from({ length: beast.faces }, (_, t) => t).filter((t) => !beast.tiny[t] && beast.middle(t).z < beast.joint.tail.z - 0.045), low = Math.min(...faces.map((t) => beast.middle(t).y));
    const spanAt = (y) => { const xs = []; for (const t of faces) for (let k = 0; k < 3; k++) { const [i, j] = [beast.index[t * 3 + k], beast.index[t * 3 + ((k + 1) % 3)]], [a, b] = [beast.still[i * 3 + 1] - y, beast.still[j * 3 + 1] - y]; if (a > 0 !== b > 0) xs.push(beast.still[i * 3] + (a / (a - b)) * (beast.still[j * 3] - beast.still[i * 3])); } return Math.max(...xs) - Math.min(...xs); };
    const steps = []; for (let y = tail - 0.18; y > low + 0.03; y -= 0.03) steps.push(spanAt(y));
    const thin = Math.min(...steps.slice(0, -3)), tuft = Math.max(...steps.slice(steps.indexOf(thin)));
    assert.ok(steps.length > 15 && thin < 0.06 && tuft > 1.4 * thin && all < 0.25 * body, `${what}: tail ${steps.map(mm)} mm`);
    notes.push(`tail ${(thin * 100).toFixed(1)} cm, tuft ${(tuft * 100).toFixed(1)} cm`);
  } else { assert.ok(all > 0.55 * body, `${what}: the tail is ${mm(all)} mm wide and the body ${mm(body)} mm`); notes.push(`tail ${(all * 100).toFixed(0)} cm of ${(body * 100).toFixed(0)} cm`); }
  return notes.join(', ');
}, FILES));

// ---------------------------------------------------------------------------
console.log('5. Pictures');

const linear = Float64Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
/** What a face belongs to. The face of the animal begins at the back of its eyes. */
const partsOf = (beast) => {
  if (beast.partNames) return beast.partNames;
  const name = new Array(beast.faces), { eye } = beast.horny(), { way } = beast.face();
  for (const [what, list] of Object.entries(beast.horny())) for (const one of list) for (const t of one.faces) name[t] = what;
  const behind = Math.min(...eye.flatMap((e) => e.corners.map((i) => beast.corner(i).dot(way))));
  for (let t = 0; t < beast.faces; t++) {
    if (name[t] || beast.tiny[t]) continue;
    const bone = beast.strong[beast.index[t * 3]];
    name[t] = bone === 'head' ? (beast.middle(t).dot(way) > behind ? 'face' : 'poll') : /^ear/.test(bone) ? 'ear' : /^leg/.test(bone) ? 'leg' : bone === 'tail' ? 'tail' : 'body';
  }
  return (beast.partNames = name);
};
/** The pictures of a file as numbers, and for each point of them the face whose place it is (-1: none). */
const pictures = {};
const picturesOf = async (kind, tier) => (pictures[`${kind}/${tier}`] ??= (async () => {
  const { default: sharp } = await import('sharp'), { gltf, imageOf } = readGlb(fileOf(kind, tier)), [coat] = gltf.materials, beast = await beastOf(kind, tier);
  const read = async (texture) => { const { data, info } = await sharp(imageOf(texture)).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, W: info.width, H: info.height, C: info.channels }; };
  const [colour, normal, orm] = await Promise.all([coat.pbrMetallicRoughness.baseColorTexture, coat.normalTexture, coat.pbrMetallicRoughness.metallicRoughnessTexture].map(read)), { W, H } = orm;
  const owner = new Int32Array(W * H).fill(-1), { uv, index } = beast;
  let twice = 0;
  for (let t = 0; t < beast.faces; t++) {
    if (beast.tiny[t]) continue;
    const [ax, ay, bx, by, cx, cy] = [0, 1, 2].flatMap((k) => { const i = index[t * 3 + k] * 2; return [uv[i] * W - 0.5, uv[i + 1] * H - 0.5]; }), area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy))); y <= Math.min(H - 1, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); x <= Math.min(W - 1, Math.max(ax, bx, cx)); x++) {
      const v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area, w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area;
      if (v < 1e-6 || w < 1e-6 || v + w > 1 - 1e-6) continue;
      if (owner[y * W + x] >= 0) twice++;
      owner[y * W + x] = t;
    }
  }
  const factor = { coat: coat.pbrMetallicRoughness.roughnessFactor ?? 1, horny: gltf.materials.find((m) => /horns_hooves/.test(m.name)).pbrMetallicRoughness.roughnessFactor ?? 1 };
  return { beast, colour, normal, orm, owner, twice, factor, W, H };
})());
/** Values of the points of some parts, in order of size. */
const valuesOf = ({ beast, owner, W, H }, picture, parts, value) => {
  const names = partsOf(beast), list = [];
  for (let i = 0; i < owner.length; i++) {
    if (owner[i] < 0 || !parts.includes(names[owner[i]])) continue;
    const x = Math.min(picture.W - 1, Math.floor((((i % W) + 0.5) / W) * picture.W)), y = Math.min(picture.H - 1, Math.floor(((Math.floor(i / W) + 0.5) / H) * picture.H)), at = (y * picture.W + x) * picture.C;
    list.push(value(picture.data[at], picture.data[at + 1], picture.data[at + 2]));
  }
  return list.sort((a, b) => a - b);
};
const COAT = ['face', 'poll', 'ear', 'leg', 'tail', 'body'], share = (list, test) => list.filter(test).length / list.length, quantile = (list, q) => list[Math.min(list.length - 1, Math.floor(q * list.length))];
const light = (r, g, b) => 0.2126 * linear[r] + 0.7152 * linear[g] + 0.0722 * linear[b];

const roughnessIs = (all, what) => {
  const rough = (parts, factor) => valuesOf(all, all.orm, parts, (r, g) => (factor * g) / 255), coat = rough(COAT, all.factor.coat), eye = rough(['eye'], all.factor.horny), notes = [];
  assert.ok(coat[0] >= 0.85, `${what}: ${coat.filter((x) => x < 0.85).length} of ${coat.length} points of the coat are smoother than 0.85, down to ${coat[0].toFixed(3)}`);
  // A coat that is rougher than 0.95 all over looks like chalk. Only the dark creases need it, against the compression (see pictures() of the author script).
  // `test-forge-phase1-animals.mjs` allows 3 points in 100 of the whole picture of the large file. This looks at the coat alone, in all files.
  const chalk = share(coat, (x) => x > 0.95);
  assert.ok(chalk < 0.05, `${what}: ${(100 * chalk).toFixed(1)}% of the coat is rougher than 0.95`);
  assert.ok(median(eye) >= 0.04 && median(eye) <= 0.12 && share(eye, (x) => x > 0.2) < 0.12, `${what}: the eyes have a roughness of ${median(eye).toFixed(3)}, ${(100 * share(eye, (x) => x > 0.2)).toFixed(0)}% of them above 0.2`);
  notes.push(`coat from ${coat[0].toFixed(3)}, ${(100 * chalk).toFixed(1)}% above 0.95`, `eye ${median(eye).toFixed(3)}`);
  for (const part of all.beast.kind === 'lamb' ? ['hoof'] : ['horn', 'hoof']) { const list = rough([part], all.factor.horny); assert.ok(quantile(list, 0.05) >= 0.35 && quantile(list, 0.95) <= 0.58 && median(list) <= 0.55, `${what}: ${part} ${quantile(list, 0.05).toFixed(2)}..${quantile(list, 0.95).toFixed(2)}`); notes.push(`${part} ${median(list).toFixed(2)}`); }
  return notes.join(', ');
};
await check('pictures: a matte coat (0.85 and more at every point, and up to 0.95 but for 5 in 100), wet eyes (0.04 to 0.12), and a low sheen on horn and hoof (0.35 to 0.55)', () => every(async (kind, tier, what) => roughnessIs(await picturesOf(kind, tier), what), FILES));

await check('pictures: 2048 points in the large file and 512 in the small one, and no place of them belongs to two faces', () => every(async (kind, tier, what) => {
  const all = await picturesOf(kind, tier), size = tier === 'lite' ? 512 : 2048, used = all.owner.reduce((n, t) => n + (t >= 0), 0);
  for (const { W, H } of [all.colour, all.normal, all.orm]) assert.ok(W === size && H === size, `${what}: ${W} × ${H}`);
  assert.ok(all.twice < 0.0005 * used, `${what}: ${all.twice} of ${used} points are used twice`);
  return `${((100 * used) / all.owner.length).toFixed(0)}% used`;
}, FILES));

const priority = (beast) => {
  const names = partsOf(beast), own = {}, { uv, index } = beast;
  for (let t = 0; t < beast.faces; t++) {
    if (!names[t]) continue;
    const [a, b, c] = [0, 1, 2].map((k) => index[t * 3 + k] * 2), of = (own[names[t]] ??= { flat: 0, real: 0 });
    of.flat += Math.abs((uv[b] - uv[a]) * (uv[c + 1] - uv[a + 1]) - (uv[c] - uv[a]) * (uv[b + 1] - uv[a + 1])) / 2; of.real += beast.area(t);
  }
  return Object.fromEntries(Object.entries(own).map(([name, { flat, real }]) => [name, Math.sqrt(flat / real)]));
};
await check('pictures: the face, from its eyes to its lips, and the eyes themselves have at least 2.5 times as many points to a centimetre as the body', () => every(async (kind, tier, what) => {
  const at = priority(await beastOf(kind, tier));
  for (const part of ['face', 'eye']) assert.ok(at[part] >= 2.5 * at.body, `${what}: ${part} ${(at[part] / at.body).toFixed(2)} times the body`);
  return `face ${(at.face / at.body).toFixed(2)}, eye ${(at.eye / at.body).toFixed(2)}`;
}, FILES));

await check('pictures: relief and shade of a sculpt: locks of wool on the sheep, ribs on the horn of the ram, hair and folds on the bull', () => every(async (kind, tier, what) => {
  const all = await picturesOf(kind, tier), tilt = (parts) => valuesOf(all, all.normal, parts, (r, g, b) => { const [x, y, z] = [r, g, b].map((c) => c / 127.5 - 1); return (Math.atan2(Math.hypot(x, y), z) * 180) / Math.PI; }), shade = (parts) => valuesOf(all, all.orm, parts, (r) => r / 255);
  const [body, dark] = [tilt(['body']), shade(['body'])], notes = [`relief of the body ${median(body).toFixed(1)}°, shade ${quantile(dark, 0.05).toFixed(2)}..${quantile(dark, 0.95).toFixed(2)}`];
  const least = kind === 'bull' ? 2.4 : tier === 'lite' ? 6 : 11;
  assert.ok(median(body) > least, `${what}: the coat is almost flat: ${median(body).toFixed(1)}°`);
  assert.ok(kind === 'bull' || quantile(dark, 0.05) < 0.82, `${what}: no shade between the locks`);
  for (const part of kind === 'ram' ? ['horn', 'face'] : ['face']) {
    const own = tilt([part]);
    assert.ok(median(own) > (part === 'horn' ? 5 : 2), `${what}: the ${part} is almost flat: ${median(own).toFixed(1)}°`);
    notes.push(`${part} ${median(own).toFixed(1)}°`);
  }
  return notes.join(', ');
}, FILES));

await check('tamim: the eyes are dark and clear, without a pale spot, and both alike', () => every(async (kind, tier, what) => {
  const all = await picturesOf(kind, tier), eyes = valuesOf(all, all.colour, ['eye'], light), names = partsOf(all.beast), [left, right] = all.beast.horny().eye.map((e) => new Set(e.faces));
  const mean = (faces) => { let [sum, n] = [0, 0]; for (let i = 0; i < all.owner.length; i++) if (names[all.owner[i]] === 'eye' && faces.has(all.owner[i])) { const at = i * all.colour.C; sum += light(...all.colour.data.subarray(at, at + 3)); n++; } return sum / n; };
  assert.ok(median(eyes) < 0.06 && share(eyes, (x) => x > 0.3) < 0.01, `${what}: an eye is clouded: ${median(eyes).toFixed(3)}, ${(100 * share(eyes, (x) => x > 0.3)).toFixed(1)}% pale`);
  const two = [mean(left), mean(right)];
  assert.ok(Math.abs(two[0] - two[1]) < 0.012, `${what}: one eye is paler: ${two.map((x) => x.toFixed(3))}`);
  return two.map((x) => x.toFixed(3)).join('/');
}, FILES));

/** The largest difference in brightness between a place on the left flank and the same place on the right one, over patches of 6 to 9 cm. Each point of the picture counts where it lies. */
const oneSided = (all) => {
  const { beast, owner, colour, W, H } = all, names = partsOf(beast), size = beast.kind === 'bull' ? 0.09 : 0.06, cells = new Map(), neck = beast.joint.neck.z;
  // From a point of the picture to a place on the skin: for each face the three numbers of x, of y and of z.
  const to = Array.from({ length: beast.faces }, (_, t) => {
    if (!['body', 'leg', 'tail'].includes(names[t])) return null;
    const three = [0, 1, 2].map((k) => beast.index[t * 3 + k]), [a, b, c] = three.map((i) => [beast.uv[i * 2] * W - 0.5, beast.uv[i * 2 + 1] * H - 0.5]), area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-9) return null;
    return [0, 1, 2].map((axis) => {
      const [p, q, r] = three.map((i) => beast.still[i * 3 + axis]), dx = ((q - p) * (c[1] - a[1]) - (r - p) * (b[1] - a[1])) / area, dy = ((r - p) * (b[0] - a[0]) - (q - p) * (c[0] - a[0])) / area;
      return [p - dx * a[0] - dy * a[1], dx, dy];
    });
  });
  for (let i = 0; i < owner.length; i++) {
    const face = owner[i] >= 0 && to[owner[i]];
    if (!face) continue;
    const [x, y, z] = face.map(([o, dx, dy]) => o + dx * (i % W) + dy * Math.floor(i / W));
    if (z >= neck) continue;
    const key = [Math.abs(x), y, z].map((v) => Math.floor(v / size)).join(), at = i * colour.C, side = x > 0 ? 0 : 2;
    if (!cells.has(key)) cells.set(key, [0, 0, 0, 0]);
    const c = cells.get(key);
    c[side] += light(colour.data[at], colour.data[at + 1], colour.data[at + 2]);
    c[side + 1]++;
  }
  const least = W ** 2 / 9000;
  return Math.max(...[...cells.values()].filter((c) => c[1] > least && c[3] > least).map(([a, n, b, m]) => Math.abs(a / n - b / m) / Math.max(a / n, b / m)));
};
await check('tamim: no scar, brand or bare patch: no place of the coat differs from the same place on the other side', () => every(async (kind, tier, what) => { const most = oneSided(await picturesOf(kind, tier)); assert.ok(most < 0.25, `${what}: ${(100 * most).toFixed(0)}% brighter on one side`); return `${(100 * most).toFixed(0)}%`; }, FILES));

await check('kinds: a russet bull, cream wool on both sheep, and a face darker than the wool', () => every(async (kind, tier, what) => {
  const all = await picturesOf(kind, tier), mean = (parts) => ['r', 'g', 'b'].map((_, k) => { const list = valuesOf(all, all.colour, parts, (...c) => linear[c[k]]); return list.reduce((a, b) => a + b, 0) / list.length; }), body = mean(['body']), face = mean(['face']);
  const hue = ([r, g, b]) => (60 * (g - b)) / (r - b), depth = ([r, , b]) => 1 - b / r, bright = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (kind === 'bull') assert.ok(hue(body) > 8 && hue(body) < 32 && depth(body) > 0.6 && bright(body) > 0.05 && bright(body) < 0.25, `${what}: ${body}`);
  else assert.ok(depth(body) < 0.55 && bright(body) > 0.42 && body[0] >= body[1] && body[1] >= body[2] && bright(face) < bright(body), `${what}: wool ${body}, face ${face}`);
  return `body ${body.map((x) => x.toFixed(2)).join(' ')}, face ${face.map((x) => x.toFixed(2)).join(' ')}`;
}, FILES));

// ---------------------------------------------------------------------------
console.log('6. Movement');

/** All movements of all animals, once for the checks that follow. */
let moved = null;
const allMoves = () => (moved ??= (async () => {
  const jobs = [], at = (from) => MOVES.indexOf(from);
  for (const kind of KINDS) for (const tier of TIERS) {
    for (const move of LONG) { const shares = Math.ceil(move[4] / 4); for (let share = 0; share < shares; share++) jobs.push({ kind, tier, moves: [at(move)], share, shares }); }
    for (let k = 0; k < EACH.length; k += 5) jobs.push({ kind, tier, moves: EACH.slice(k, k + 5).map(at), share: 0, shares: 1 });
  }
  const run = async (list) => (await Promise.all(list.map(async (job) => (await queued({ task: 'movement', ...job })).map((one) => ({ kind: job.kind, tier: job.tier, ...one }))))).flat();
  const results = await run(jobs), beyond = results.filter(({ bad, move }) => bad && MOVES[move][2] === 'graze' && Math.abs(MOVES[move][3]) > 1);
  // Grazing with the head turned as far as it goes: again with the limit
  const again = hasLimit ? [] : await run(beyond.map(({ kind, tier, move }) => ({ kind, tier, moves: [move], share: 0, shares: 1, limited: true })));
  return { results: [...results.filter((one) => hasLimit || !beyond.includes(one)), ...again], beyond: hasLimit ? [] : beyond };
})());

await check('movement: no triangle cuts another one, and no part leaves the body by more than 0.05 mm, in any frame, 60 in a second: 5 ways to move × 5 turns of the head, from the start', async () => {
  const { results, beyond } = await allMoves(), travel = {};
  for (const { kind, tier, bad, frames, worst, gap, gapAt } of results) {
    assert.equal(bad, 0, `${kind} ${tier}: ${bad} of ${frames} frames, ${worst}`);
    assert.ok(gap <= TOUCH, `${kind} ${tier}: a gap of ${mm(gap)} mm, ${gapAt}`);
  }
  for (const { kind, name, travel: own } of results) for (const [bone, far] of Object.entries(own)) { const key = `${kind}, ${name}`; (travel[key] ??= {})[bone] = Math.max(travel[key][bone] ?? 0, far); }
  // They do move: ears flick, the tail swings, the head goes down to graze and round to the side, and the legs step.
  for (const kind of KINDS) {
    const size = kind === 'bull' ? 2 : 1, of = (name) => travel[`${kind}, ${name}`];
    assert.ok(of('idle').ear_L > 0.008 * size && of('idle').ear_R > 0.008 * size && of('idle').tail > 0.004, `${kind}: ${JSON.stringify(of('idle'))}`);
    assert.ok(of('graze').head > 0.2 * size && of('head turned by 1.3').head > 0.1 * size && of('head turned by -1.3').head > 0.1 * size, `${kind}: the head does not move`);
    for (const speed of ['0.6', '1.4', '2.8']) for (const name of [`walk at ${speed} m/s`, ...TURNS.map((turn) => `walk at ${speed} m/s, head turned by ${turn}`)]) assert.ok(of(name).leg_FL_hoof > 0.05 && of(name).leg_BR_hoof > 0.05, `${kind}: the legs do not step, ${name}`);
    for (const [way] of WAYS) assert.ok(of(`${way}, head turned by -1.3`).head > 0.1 * size && of(`${way}, head turned by 1.3`).head > 0.1 * size, `${kind}: the head does not turn, ${way}`);
  }
  const frames = results.reduce((n, one) => n + one.frames, 0);
  assert.equal(frames, KINDS.length * TIERS.length * FPS * MOVES.reduce((n, m) => n + m[4], 0));
  // The lamb needs no limit, and the others only on the sides where their head meets their own body.
  assert.ok(beyond.every(({ kind }) => kind !== 'lamb'), 'the lamb goes through itself when it grazes');
  const which = [...new Set(beyond.map(({ kind, move }) => `${kind} ${MOVES[move][3]}`))];
  return `0 in ${frames} frames (${EACH.length * 2 * FPS * KINDS.length * TIERS.length} of them of the ${WAYS.length * TURNS.length} pairs); widest gap ${mm(Math.max(...results.map((one) => one.gap)))} mm; ${hasLimit ? 'the gait has the limit for grazing' : which.length ? `grazing with the head turned so far needs the limit of 1.15 for the gait: ${which.join(', ')} (without it ${beyond.reduce((n, one) => n + one.bad, 0)} frames)` : 'no limit was needed'}`;
});

await check('movement: no corner goes more than 0.5 mm into the ground, in any frame, also where a hoof rolls over its toe at 2.8 m/s', async () => {
  const { results } = await allMoves(), notes = [];
  for (const { kind, tier, low, lowAt } of results) assert.ok(low >= -0.0005, `${kind} ${tier}: ${mm(-low)} mm in the ground, ${lowAt}`);
  for (const kind of KINDS) for (const tier of TIERS) { const own = results.filter((one) => one.kind === kind && one.tier === tier), least = (list) => mm(Math.max(0, -Math.min(...list.map((one) => one.low)))); notes.push(`${kind} ${tier} ${least(own.filter((one) => MOVES[one.move][1] === 2.8))} mm at 2.8 m/s, ${least(own)} at most`); }
  return notes.join('; ');
});

// ---------------------------------------------------------------------------
console.log('7. View from below');

await check('view: looking up by 30 degrees from 36 sides, at rest and in every movement, one sees through none of them (0 mm²)', async () => {
  const jobs = [];
  for (const kind of KINDS) for (const tier of TIERS) for (let move = -1; move < LONG.length; move++) jobs.push({ kind, tier, move });
  // In the masters coat and horn share their corners exactly, so there no point at all may be open. The compiler rounds each of the two on its own.
  for (const kind of KINDS) jobs.push({ kind, tier: 'master', move: -1 });
  const results = await Promise.all(jobs.map(async (job) => ({ ...job, ...(await queued({ task: 'below', ...job })) })));
  for (const { kind, tier, raw } of results) if (tier === 'master') assert.equal(raw, 0, `${kind} master: ${raw} points from below show the inside`);
  for (const { kind, tier, open, worst } of results) assert.equal(open, 0, `${kind} ${tier}: ${(open * STEP * STEP * 1e6).toFixed(0)} mm² in all, ${worst}`);
  const raw = results.reduce((n, one) => n + one.raw, 0);
  const views = results.reduce((n, r) => n + r.views, 0), seen = results.reduce((n, r) => n + r.seen, 0);
  assert.ok(views >= 36 * jobs.length && seen > 1e7, `${views} views of ${seen} points`);
  return `0 mm² in ${views} views of ${(seen / 1e6).toFixed(0)} million points of ${STEP * 1000} mm; without the allowance of 0.05 mm for rounding ${raw} points from below in the compiled files, and none in the masters`;
});

// ---------------------------------------------------------------------------
console.log('8. The app');

/** The real modules of the app, on a server of their own. Node has no page and no server for the models, so both are played here. */
const { createServer } = await import('vite');
const wants = (name) => !ONLY || new RegExp(ONLY, 'i').test(name);
const APP = { gold: 'app: gold on the horns of the bull alone: his eyes and hooves stay dark, and the gold goes with the head', semichah: 'app: Semichah: with the head turned by 1.3 to each side the app shows each animal whole, and frees all of it afterwards', bridge: 'app: the WebGPU bridge takes every part without a fallback, and the browser compiles the WGSL without a message' };
const vite = Object.values(APP).some(wants) ? await createServer({
  server: { port: 0, strictPort: false, hmr: false, fs: { allow: [process.cwd(), fs.realpathSync('node_modules')] } }, appType: 'spa', logLevel: 'error', optimizeDeps: { noDiscovery: true }, cacheDir: path.join(os.tmpdir(), 'forge-21a-vite'),
  // The page of the WebGPU check asks for three.js by this name.
  plugins: [{ name: 'forge-21a', resolveId: (id) => (id === '\0forge-21a-three' ? id : undefined), load: (id) => (id === '\0forge-21a-three' ? "export * as THREE from 'three';\nexport * as GPU from 'three/webgpu';\n" : undefined) }],
}) : null;
if (vite) playPage();
const { createSculptedAnimalManager } = vite ? await appModule(vite, '/src/builders/sculptedAnimalLoader.ts') : {};
/** An animal that comes on as in the scenes. */
const comes = async (kind, tier, target = {}) => {
  const manager = createSculptedAnimalManager(), root = new THREE.Group();
  manager.register({ root, asset: `korban_${kind}_sculpt`, ...target });
  manager.setQuality(tier === 'hd' ? 'ultra' : 'high');
  const sculpt = () => root.children.find((o) => o.name.startsWith('sculpted-animal-'));
  for (let i = 0; i < 4000 && !sculpt(); i++) await new Promise((r) => setTimeout(r, 2));
  assert.ok(sculpt(), `${kind} ${tier}: the app does not show it`);
  root.updateMatrixWorld(true);
  return { manager, root, sculpt: sculpt() };
};
/** The corners of a mesh that its triangles use, where they are drawn. */
const usedBy = (mesh) => { mesh.updateWorldMatrix(true, false); mesh.skeleton.update(); return [...new Set(mesh.geometry.index.array)].map((i) => mesh.localToWorld(mesh.getVertexPosition(i, new THREE.Vector3()))); };

/** The heights of the horns, the eyes and the hooves of the bull at rest. The app gilds what lies above 1.175 m. */
const heightsOf = (file, what) => {
  const [horns, eyes, hooves] = ['horn', 'eye', 'hoof'].map((part) => file.horny()[part].flatMap((one) => one.corners.map((i) => file.still[i * 3 + 1])));
  assert.ok(Math.min(...horns) >= 1.205 && Math.max(...horns) <= 1.3, `${what}: horns from ${Math.min(...horns).toFixed(3)} to ${Math.max(...horns).toFixed(3)} m`);
  assert.ok(Math.max(...eyes) <= 1.134 && Math.max(...hooves) <= 0.162, `${what}: eyes up to ${Math.max(...eyes).toFixed(3)} m, hooves up to ${Math.max(...hooves).toFixed(3)} m`);
  return `horns ${Math.min(...horns).toFixed(3)}..${Math.max(...horns).toFixed(3)} m, eyes to ${Math.max(...eyes).toFixed(3)} m, hooves to ${Math.max(...hooves).toFixed(3)} m`;
};
await check(APP.gold, async () => {
  const notes = [];
  for (const tier of TIERS) {
    const file = await beastOf('bull', tier), { horn } = file.horny(), heights = heightsOf(file, tier);
    const { manager, root, sculpt } = await comes('bull', tier, { gildHorns: true }), plain = await comes('bull', tier), gold = sculpt.getObjectByName('bull_gilded_horns'), rest = sculpt.getObjectByName('bull_horns_hooves'), whole = plain.sculpt.getObjectByName('bull_horns_hooves');
    assert.ok(gold?.isSkinnedMesh && gold.skeleton === rest.skeleton && gold.geometry.index && gold.material.side === THREE.FrontSide, `${tier}: the gold`);
    assert.ok(gold.material.metalness > 0.8 && !gold.material.map && rest.material.metalness === 0 && rest.material.map, `${tier}: what is gilded is not gold, or gold is where it should not be`);
    assert.equal(gold.geometry.index.count + rest.geometry.index.count, whole.geometry.index.count, `${tier}: triangles are lost`);
    // The same corners as the two horns of the file, no more and no less
    const real = horn.reduce((n, one) => n + one.faces.length, 0), extra = gold.geometry.index.count / 3 - real, tiny = Array.from(file.tiny.keys()).filter((t) => file.tiny[t] && file.meshOf(t).name === 'horns_hooves' && file.middle(t).y > 1.175).length;
    assert.equal(extra, tiny, `${tier}: ${real} triangles of horn and ${tiny} hidden ones, and ${gold.geometry.index.count / 3} are gold`);
    // Each corner of the gold is one of the file above the line, and no corner of the rest is.
    const lie = (mesh) => usedBy(mesh).map((p) => p.y);
    assert.ok(Math.min(...lie(gold)) > 1.15 && Math.max(...lie(rest)) < 1.14, `${tier}: gold down to ${Math.min(...lie(gold)).toFixed(3)} m, dark horn up to ${Math.max(...lie(rest)).toFixed(3)} m`);
    // Moved, with the head to one side: the gold still sits on the coat all round
    let widest = 0;
    const coat = sculpt.getObjectByName('bull_coat'), v = new THREE.Vector3(), w = new THREE.Vector3(), placeOf = (mesh, i, to) => mesh.localToWorld(mesh.getVertexPosition(i, to));
    const near = [];
    for (let i = 0; i < gold.geometry.attributes.position.count; i++) { placeOf(gold, i, v); for (let j = 0; j < coat.geometry.attributes.position.count; j++) if (placeOf(coat, j, w).distanceTo(v) < 2 * TOUCH) { near.push([i, j]); break; } }
    assert.ok(near.length >= 12, `${tier}: the gold meets the coat at ${near.length} corners`);
    for (let f = 0; f < 200; f++) { manager.update(f / 10, 1 / 10); root.updateMatrixWorld(true); for (const mesh of [gold, coat]) mesh.skeleton.update(); for (const [i, j] of near) widest = Math.max(widest, placeOf(gold, i, v).distanceTo(placeOf(coat, j, w))); }
    assert.ok(widest <= TOUCH, `${tier}: the gold leaves the head by ${mm(widest)} mm`);
    manager.dispose(); plain.manager.dispose();
    notes.push(`${tier}: ${heights}, ${gold.geometry.index.count / 3} gold triangles`);
  }
  return notes.join('; ');
});

await check(APP.semichah, async () => {
  const { getHeroTexturePoolStats, disposeAssetLibrary } = await appModule(vite, '/src/engine/assetLibrary.ts');
  let [freed, made] = [0, 0];
  for (const kind of KINDS) for (const tier of TIERS) for (const headTurn of [1.3, -1.3]) {
    const { manager, root, sculpt } = await comes(kind, tier, { headTurn, gildHorns: kind === 'bull', tintHex: undefined }), skins = skinsOf(sculpt), bones = {};
    sculpt.traverse((o) => { if (o.isBone) bones[o.name] = o; });
    assert.equal(skins.length, kind === 'bull' ? 3 : 2, `${kind} ${tier}`);
    for (let f = 0; f < 90; f++) manager.update(f / 30, 1 / 30);
    root.updateMatrixWorld(true);
    const looks = new THREE.Vector3().subVectors(bones.ear_L.getWorldPosition(new THREE.Vector3()), bones.ear_R.getWorldPosition(new THREE.Vector3())), rest = (await beastOf(kind, tier)).face().across, turn = Math.atan2(looks.x, looks.z) - Math.atan2(rest.x, rest.z), full = Math.atan2(Math.sin(turn), Math.cos(turn));
    assert.ok(Math.sign(full) === Math.sign(headTurn) && Math.abs(full) > 0.5, `${kind} ${tier}: the head turned by ${full.toFixed(2)} for ${headTurn}`);
    const own = new Set(skins.flatMap((o) => [o.skeleton, ...(o.name === 'bull_gilded_horns' ? [o.geometry, o.material] : [])]));
    made += own.size;
    for (const one of own) { const free = one.dispose; if (one.isSkeleton || one.constructor.name === 'Skeleton') one.dispose = function () { freed++; return free.call(this); }; else one.addEventListener('dispose', () => freed++); }
    manager.dispose();
    assert.ok(!root.children.some((o) => o.name.startsWith('sculpted-animal-')), `${kind} ${tier}: it stays after the end`);
  }
  assert.ok(freed >= made && made > 0, `${freed} of ${made} skeletons, geometries and materials were freed`);
  disposeAssetLibrary();
  const { totalRefs, uniqueTextures } = getHeroTexturePoolStats();
  assert.deepEqual([totalRefs, uniqueTextures], [0, 0], 'pictures stay in the memory');
  return `${made} own skeletons, geometries and materials freed, no picture left`;
});

await check('app: Semichah: the hands of the owner lie on the head and between the horns: they cut no horn, and in the third House they do not go into the skin either', async () => {
  const jobs = TIERS.flatMap((tier) => KINDS.flatMap((kind) => [
    { tier, kinds: [kind], eras: canPress ? ['bayis_shlishi', 'bayis_sheni', 'mishkan'] : ['bayis_sheni', 'mishkan'], press: canPress },
    ...(hasPress ? [] : [{ tier, kinds: [kind], eras: ['bayis_shlishi'], press: false }]),
  ])), rows = (await Promise.all(jobs.map((job) => queued({ task: 'hands', ...job })))).flat(), notes = [];
  for (const one of rows) {
    const what = `${one.kind} ${one.tier}, ${one.era}`, both = [one.R, one.L];
    assert.ok(one.looks === 9 && one.control > 0, `${what}: ${one.looks} looks, and a hand that is lower is not found`);
    if (one.era !== 'bayis_shlishi') { for (const hand of both) assert.ok(hand.horn === 0 && hand.deep < 0.018 && hand.far < 0.012, `${what}: a hand cuts the horn in ${hand.horn} places, is ${mm(hand.deep)} mm deep and ${mm(hand.far)} mm away`); continue; }
    if (!one.press) continue;
    for (const [side, hand] of [['right', one.R], ['left', one.L]]) assert.ok(hand.horn === 0 && hand.coat === 0 && hand.deep === 0 && hand.gap > 0 && hand.far < 0.005, `${what}: his ${side} hand cuts the horn in ${hand.horn} places and the coat in ${hand.coat}, is ${mm(hand.deep)} mm deep and at most ${mm(hand.far)} mm away`);
    assert.ok(one.each === 0 && one.rest === 0, `${what}: his hands cut each other in ${one.each} places, his sleeves and body the animal in ${one.rest}`);
    assert.equal(one.bowl, 0, `${what}: the bowl of the Kohen who waits cuts the animal`);
  }
  for (const kind of KINDS) for (const tier of TIERS) {
    const of = (press) => rows.find((one) => one.kind === kind && one.tier === tier && one.era === 'bayis_shlishi' && one.press === press), [was, now] = [hasPress ? null : of(false), canPress ? of(true) : null], pair = (one, value) => `${value(one.R)}/${value(one.L)}`;
    notes.push(`${kind} ${tier}: ${was ? `before ${pair(was, (hand) => mm(hand.deep))} mm deep (right/left), ${pair(was, (hand) => hand.horn)} cuts in the horns${was.bowl ? `, ${was.bowl} by the bowl of the Kohen` : ''}` : ''}${was && now ? ', ' : ''}${now ? `${was ? 'with the patch ' : ''}${pair(now, (hand) => mm(hand.deep))} mm deep, ${pair(now, (hand) => hand.horn)} cuts, ${now.bowl} by a bowl, ${pair(now, (hand) => mm(hand.gap))} mm above the skin` : ''}`);
  }
  if (!canPress) notes.unshift(`NOT CHECKED in the third House: ${STAGE} has no pressOn, and ${PATCH} is not here. Below is what the tracked file does`);
  return notes.join('; ');
});

const playwright = async () => {
  try { return await import('playwright'); } catch {
    for (const p of [process.env.PLAYWRIGHT_MODULE, path.join(os.homedir(), '.local/share/mise/installs/npm-playwright/latest/node_modules/playwright/index.mjs')]) if (p && fs.existsSync(p)) return import(pathToFileURL(p).href);
    throw new Error('This check needs Playwright with Chromium: set PLAYWRIGHT_MODULE to its index.mjs');
  }
};
await check(APP.bridge, async () => {
  await vite.listen();
  const { chromium } = await playwright(), browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    // An empty page on the server of the app. The models come from the folder that is tested.
    await page.route('**/forge-21a', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><link rel="icon" href="data:,"><title>21A</title>' }));
    await page.route(/\/models\/(?:lite|hd)\/[\w-]+\.glb/, (route) => { const [, of, name] = /\/models\/(lite|hd)\/([\w-]+\.glb)/.exec(route.request().url()); return route.fulfill({ contentType: 'model/gltf-binary', body: fs.readFileSync(`${MODELS}/${of}/${name}`) }); });
    await page.goto(`http://127.0.0.1:${vite.httpServer.address().port}/forge-21a`);
    const result = await page.evaluate(async ({ kinds, tiers }) => {
      const { THREE, GPU } = await import('/@id/__x00__forge-21a-three'), { createTslSceneBridge } = await import('/src/materials/tslShaders.ts'), { createSculptedAnimalManager } = await import('/src/builders/sculptedAnimalLoader.ts');
      const adapter = (await navigator.gpu?.requestAdapter()) ?? (await navigator.gpu?.requestAdapter({ forceFallbackAdapter: true }));
      if (!adapter) return { none: true };
      // Every shader that three.js gives to the GPU goes by here.
      const compiled = [], make = GPUDevice.prototype.createShaderModule;
      GPUDevice.prototype.createShaderModule = function (what) { const module = make.call(this, what); compiled.push({ label: what.label, code: what.code, module }); return module; };
      const canvas = document.createElement('canvas'), W = 160, H = 120, renderer = new GPU.WebGPURenderer({ canvas, antialias: false });
      await renderer.init();
      if (!renderer.backend.isWebGPUBackend) return { none: true };
      const { device } = renderer.backend, lost = [];
      device.addEventListener('uncapturederror', (e) => lost.push(e.error.message));
      const messages = async (list) => { const found = []; for (const { label, module } of list) for (const m of (await module.getCompilationInfo()).messages) found.push(`${label}: ${m.type} in line ${m.lineNum}: ${m.message}`); return found; };
      device.pushErrorScope('validation');
      const control = (await messages([{ label: 'control', module: make.call(device, { code: 'fn broken( { }' }) }])).length;
      await device.popErrorScope();
      renderer.setSize(W, H, false);
      const v3 = () => ({ value: new THREE.Vector3() }), color = () => ({ value: new THREE.Color() }), bridge = createTslSceneBridge({ skyUniforms: {
        uTime: { value: 0 }, uSunDirection: v3(), uGlowDirection: v3(), uSunRadiance: color(), uZenith: color(), uMiddle: color(), uHorizonSun: color(), uHorizonAnti: color(),
        uGlow: color(), uCloudLit: color(), uCloudShade: color(), uDisc: v3(), uClouds: { value: 0 }, uStars: { value: 0 }, uMist: { value: new THREE.Vector4() },
      } });
      const parts = [], target = new THREE.RenderTarget(W, H), camera = new THREE.PerspectiveCamera(35, W / H, 0.1, 30);
      for (const kind of kinds) for (const tier of tiers) {
        const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xfff4df, 4), root = new THREE.Group(), manager = createSculptedAnimalManager();
        sun.position.set(2, 4, 3); scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x887766, 1), root);
        manager.register({ root, asset: `korban_${kind}_sculpt`, gildHorns: kind === 'bull' });
        manager.setQuality(tier === 'hd' ? 'ultra' : 'high');
        for (let i = 0; i < 6000 && !root.children.length; i++) await new Promise((r) => setTimeout(r, 5));
        if (!root.children.length) return { missing: `${kind} ${tier}` };
        manager.update(1, 1 / 60);
        bridge.upgradeObject(root); bridge.syncFrame();
        root.traverse((o) => { if (!o.isSkinnedMesh) return; const m = o.material, buffers = new Set(Object.values(o.geometry.attributes).map((a) => (a.isInterleavedBufferAttribute ? a.data : a))).size; parts.push({ what: `${kind} ${tier} ${o.name}`, fallback: Boolean(m.userData?.tslFallback), known: Boolean(m.isNodeMaterial) || m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile, front: m.side === THREE.FrontSide, indexed: Boolean(o.geometry.index), maps: [m.map, m.normalMap, m.aoMap, m.roughnessMap].filter((t) => t?.image?.width >= 512).length, buffers }); });
        const large = kind === 'bull' ? 1 : 0.55;
        camera.position.set(2.6 * large, 1.3 * large, 2.9 * large); camera.lookAt(0, 0.7 * large, 0); camera.updateMatrixWorld();
        const from = compiled.length;
        await renderer.compileAsync(scene, camera);
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, W, H);
        renderer.setRenderTarget(null);
        let drawn = 0;
        for (let i = 0; i < pixels.length; i += 4) if (pixels[i] > 12 || pixels[i + 1] > 12) drawn++;
        parts.at(-1).drawn = drawn / (W * H); parts.at(-1).shaders = compiled.length - from; parts.at(-1).bones = compiled.slice(from).some((c) => /skinIndex/.test(c.code));
        scene.remove(root); manager.dispose();
      }
      const found = await messages(compiled);
      bridge.dispose(); target.dispose(); renderer.dispose();
      return { control, found, parts, lost, shaders: compiled.length };
    }, { kinds: KINDS, tiers: TIERS });
    assert.ok(!result.none, 'the browser gives no WebGPU device, so no WGSL could be compiled');
    assert.ok(!result.missing, `${result.missing} does not come on in the browser`);
    assert.ok(result.control > 0, 'the compiler does not complain about a broken shader');
    assert.deepEqual([...result.found, ...result.lost, ...errors], [], 'messages of the browser');
    assert.equal(result.parts.length, KINDS.reduce((n, kind) => n + 2 * (kind === 'bull' ? 3 : 2), 0));
    for (const { what, fallback, known, front, indexed, maps, buffers } of result.parts) {
      assert.ok(!fallback && known, `${what}: a fallback in the WebGPU bridge`);
      assert.ok(front && indexed && buffers <= 8 && (maps === 4 || /gilded/.test(what)), `${what}: front ${front}, index ${indexed}, ${buffers} buffers, ${maps} pictures`);
    }
    const drawn = result.parts.filter((p) => p.drawn !== undefined);
    assert.ok(drawn.length === KINDS.length * TIERS.length && drawn.every((p) => p.drawn > 0.08), `an animal is not drawn: ${drawn.map((p) => `${p.what} ${p.drawn.toFixed(3)}`)}`);
    assert.ok(result.shaders >= 4 && drawn.some((p) => p.bones), `${result.shaders} shaders, none with bones`);
    return `${result.parts.length} parts, ${result.shaders} shaders, 0 fallbacks, 0 messages; each animal is drawn on ${drawn.map((p) => (100 * p.drawn).toFixed(0)).join(', ')}% of the picture`;
  } finally { await browser.close(); }
});
await vite?.close();

// ---------------------------------------------------------------------------
console.log('9. The measures find what they are for');

const broken = async (kind, tier, change) => { const beast = await load(kind, tier); change(beast); beast.pose(); beast.still = beast.at.slice(); beast.join(); beast.hornyParts = beast.facing = beast.partNames = null; return beast; };
const moveWhere = (beast, test, by) => { for (let i = 0; i < beast.count; i++) if (test(i)) by.forEach((x, k) => { beast.places[i * 3 + k] += x; }); };
/** Metres to the units in which the file holds its places. */
const unitsOf = (beast) => { const p = beast.places, [a, b] = [0, 1].map((k) => [Infinity, -Infinity].map((_, n) => { let m = n ? -Infinity : Infinity; for (let i = 0; i < beast.count; i++) { const y = (k ? p : beast.still)[i * 3 + 1]; m = n ? Math.max(m, y) : Math.min(m, y); } return m; })); return (b[1] - b[0]) / (a[1] - a[0]); };

/** A measure must fail on the copy with the fault, for the right reason, and pass on the file as it is. */
const tells = async (what, measure, good, bad, reason) => {
  await assert.doesNotReject(async () => measure(good), `${what}: found in the file as it is`);
  await assert.rejects(async () => measure(bad), reason, `${what}: not found`);
};
/** Cuts some faces off the skin around them: they get corners of their own, in other places. */
const cutOff = (beast, faces, by) => {
  const own = new Map(), add = (name, long, Kind) => { const list = Array.from(beast[name]); for (const i of own.keys()) list.push(...list.slice(i * long, (i + 1) * long)); beast[name] = Kind.from(list); };
  for (const t of faces) for (let k = 0; k < 3; k++) { const i = beast.index[t * 3 + k]; if (!own.has(i)) own.set(i, beast.count + own.size); }
  add('places', 3, Float64Array); add('uv', 2, Float64Array); add('weights', 4, Float64Array); add('joints', 4, Uint16Array);
  for (const t of faces) for (let k = 0; k < 3; k++) beast.index[t * 3 + k] = own.get(beast.index[t * 3 + k]);
  for (const i of own.values()) by.forEach((x, k) => { beast.places[i * 3 + k] += x; });
  beast.count += own.size; beast.at = new Float64Array(beast.count * 3); beast.flat = beast.space = null;
  beast.strong = [...beast.strong, ...Array.from(own.keys(), (i) => beast.strong[i])];
};

await check('measures: a hoof that hangs 0.1 mm lower, a hole of one face, an ear that is loose by 0.2 mm and a helper face that sticks out are all found, and the files have none of them', async () => {
  for (const kind of KINDS) {
    const whole = await beastOf(kind, 'master'), small = await beastOf(kind, 'lite'), unit = unitsOf(await load(kind, 'master')), shut = (beast) => closed(beast, kind);
    const hanging = await broken(kind, 'master', (b) => { const { from, to } = b.meshes.find((m) => m.name === 'horns_hooves'); moveWhere(b, (i) => b.strong[i] === 'leg_BL_hoof' && i >= from && i < to, [0, -1e-4 * unit, 0]); });
    await tells(`${kind}: a hoof that hangs`, shut, whole, hanging, /open edges/);
    const hole = await load(kind, 'lite'), belly = Array.from({ length: hole.faces }, (_, t) => t).filter((t) => hole.strong[hole.index[t * 3]] === 'chest' && !hole.tiny[t]).sort((a, b) => hole.middle(a).y - hole.middle(b).y)[0];
    hole.index.fill(hole.index[belly * 3], belly * 3, belly * 3 + 3);
    hole.join();
    await tells(`${kind}: a hole`, shut, small, hole, /open edges/);
    small.at.set(small.still);
    await tells(`${kind}: a hole in the belly, from below`, (beast) => { for (const turn of SIDES) { const { open } = holes(beast, turn, BELOW); assert.equal(open, 0, `${open} points show the inside`); } }, small, hole, /show the inside/);
    for (const [side, way] of [['L', 1], ['R', -1]]) {
      const ear = (b) => earOf(b, side).faces, loose = await broken(kind, 'master', (b) => { const faces = ear(b); assert.ok(faces.length > 20); cutOff(b, faces, [2e-4 * unit * way, 0, 0]); });
      await tells(`${kind}: a loose ear, ${side}`, shut, whole, loose, new RegExp(`open edges, at (?:ear_${side}|head)`));
    }
    // A helper face whose free corners are lifted through the skin, and one that is spread out on the skin
    const helper = whole.tiny.findIndex((small, t) => small && [0, 1, 2].filter((k) => !whole.outer.has(whole.same[whole.index[t * 3 + k]])).length === 2), three = [0, 1, 2].map((k) => whole.index[helper * 3 + k]), deep = three.filter((i) => !whole.outer.has(whole.same[i])), held = three.find((i) => !deep.includes(i));
    const out = await load(kind, 'master');
    for (const i of deep) for (let k = 0; k < 3; k++) out.still[i * 3 + k] = 2 * whole.still[held * 3 + k] - whole.still[i * 3 + k];
    await tells(`${kind}: a helper face outside`, (beast) => hidden(beast, kind), whole, out, /lies outside/);
    const lone = await load(kind, 'master'), other = whole.index[0];
    lone.outer = new Set([...whole.outer, ...deep.map((i) => whole.same[i]), other]);
    await tells(`${kind}: a helper face in the skin`, (beast) => hidden(beast, kind), whole, lone, /part of the skin/);
  }
});

await check('measures: an ear that is cut short, an eye with a cloud, a brand on one side, a single shiny point and a coat like chalk are all found, and the files have none of them', async () => {
  for (const kind of KINDS) {
    const short = await load(kind, 'lite'), tip = short.joint.ear_L;
    for (let i = 0; i < short.count; i++) if (short.strong[i] === 'ear_L') for (let k = 0; k < 3; k++) short.still[i * 3 + k] = tip.getComponent(k) + 0.8 * (short.still[i * 3 + k] - tip.getComponent(k));
    await tells(`${kind}: a short ear`, (beast) => pairs(beast, kind, true), await beastOf(kind, 'lite'), short, /ears/);
    const all = await picturesOf(kind, 'lite'), names = partsOf(all.beast), [eye] = all.beast.horny().eye, spoil = (picture, test, to) => { const data = Buffer.from(picture.data); all.owner.forEach((t, i) => { if (t >= 0 && test(t, i)) to.forEach((x, k) => { if (x !== null) data[i * picture.C + k] = x; }); }); return { ...picture, data }; };
    const cloud = new Set(eye.faces), clear = (colour) => assert.ok(share(valuesOf({ ...all, colour: null }, colour, ['eye'], light), (x) => x > 0.3) < 0.01, 'a clouded eye');
    await tells(`${kind}: a clouded eye`, clear, all.colour, spoil(all.colour, (t, i) => cloud.has(t) && i % 5 === 0, [200, 200, 205]), /clouded/);
    const spot = new THREE.Vector3(0.9 * Math.max(...Array.from({ length: all.beast.faces }, (_, t) => (names[t] === 'body' ? all.beast.middle(t).x : 0))), all.beast.joint.spine.y, 0.5 * (all.beast.joint.spine.z + all.beast.joint.chest.z)), near = (t) => names[t] === 'body' && all.beast.middle(t).distanceTo(spot) < (kind === 'bull' ? 0.14 : 0.09);
    await tells(`${kind}: a brand on the left side`, (colour) => assert.ok(oneSided({ ...all, colour }) < 0.25, 'a brand'), all.colour, spoil(all.colour, near, [40, 26, 20]), /brand/);
    const point = all.owner.findIndex((t) => t >= 0 && near(t));
    assert.ok(point >= 0);
    await tells(`${kind}: one shiny point`, (orm) => roughnessIs({ ...all, orm }, kind), all.orm, spoil(all.orm, (_, i) => i === point, [null, 216, null]), /: 1 of \d+ points of the coat are smoother than/);
    await tells(`${kind}: a coat like chalk`, (orm) => roughnessIs({ ...all, orm }, kind), all.orm, spoil(all.orm, (t) => names[t] === 'body', [null, 250, null]), /rougher than/);
  }
});

await check('measures: a leg through the belly, a tail in a thigh, a hoof 0.6 mm in the ground and an eye at the height of the horns are all found, and the files have none of them', async () => {
  for (const kind of KINDS) for (const tier of TIERS) {
    const beast = await load(kind, tier), { leg_FL_upper: leg, tail } = beast.bones;
    const turned = (bone, axis, angle) => () => { const was = bone.quaternion.clone(), up = bone.parent.getWorldQuaternion(new THREE.Quaternion()); bone.quaternion.premultiply(up.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(axis, angle)).multiply(up)); beast.pose(); bone.quaternion.copy(was); };
    const apart = (pose) => { pose(); const n = beast.crossings().length; assert.equal(n, 0, `${n} cuts`); }, still = () => beast.pose();
    await tells(`${kind} ${tier}: a leg through the other one`, apart, still, turned(leg, new THREE.Vector3(0, 0, 1), -0.9), /cuts/);
    await tells(`${kind} ${tier}: a tail through the body`, apart, still, turned(tail, new THREE.Vector3(1, 0, 0), kind === 'bull' ? -0.7 : -0.9), /cuts/);
    const stands = (by) => { beast.scene.position.y = by; beast.pose(); beast.scene.position.y = 0; let low = Infinity; for (let i = 0; i < beast.count; i++) low = Math.min(low, beast.at[i * 3 + 1]); assert.ok(low >= -0.0005, 'in the ground'); };
    await tells(`${kind} ${tier}: a hoof in the ground`, stands, 0, -0.0007, /in the ground/);
    if (kind !== 'bull') continue;
    const high = await load(kind, tier);
    for (const i of high.horny().eye[0].corners) high.still[i * 3 + 1] += 0.06;
    await tells(`${tier}: an eye that would be gilded`, (one) => heightsOf(one, tier), await beastOf(kind, tier), high, /eyes up to/);
  }
});

// ---------------------------------------------------------------------------
console.log(`\n${passed} passed, ${failures.length} failed${failures.length ? `:\n  ${failures.join('\n  ')}` : ''}`);
process.exit(failures.length ? 1 : 0);
