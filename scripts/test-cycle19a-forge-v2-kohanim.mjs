/**
 * Regression suite of Cycle 19A: the second sculpts of the Kohen Gadol and of the Kohen in white linen (`author-forge-v2-kohanim.mjs`).
 *
 *   1. Files: licence, budgets, packed and indexed geometry, the names that the app looks for, and vertex buffers.
 *   2. Skeleton: the same twenty bones as every other person, whole and finite weights, bare feet on y = 0, the face to +Z.
 *   3. Baked pictures: relief, shade, roughness and colour that come from a sculpt and are not flat, no two faces on one place of the
 *      picture, and more of the picture for the face, the beard, the headwear and the chest than for the back and the hem.
 *   4. Garments: what lies in front and behind, that each man has every piece of his garments, that what is fastened to a garment touches it and is seen
 *      to touch it, and that one does not see through him at the waist.
 *   5. Movement: no triangle of a hand or of a garment cuts a triangle of another garment in any frame, 60 in a second, while he stands, walks, bows,
 *      blesses, carries and presses down and goes from one to the next, and in the scenes of Melikah as the app draws them. From beside the Kohen Gadol one
 *      does not see through him in the slits of the Me'il, also not at the oath before Yom Kippur.
 *   6. The WebGPU bridge takes both without a fallback.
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
const MASTERS = workerData?.masters ?? option('masters', 'assets-src/models');

const GPL = 'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE';
const [LAVAN, GADOL] = ['kohen_lavan', 'kohen_gadol'];
const TIERS = ['lite', 'hd'];
const PARTS = { [LAVAN]: ['cloth', 'eyes', 'hair', 'skin', 'trim'], [GADOL]: ['cloth', 'eyes', 'gems', 'hair', 'meil', 'skin', 'trim'] };
const BUDGET = {
  [LAVAN]: { lite: { tris: 5500, bytes: 240e3 }, hd: { tris: 11500, bytes: 1050e3 } },
  [GADOL]: { lite: { tris: 5500, bytes: 300e3 }, hd: { tris: 11500, bytes: 1280e3 } },
};
/** Each bone and the one from which it hangs. */
const PARENT = {
  root: null, pelvis: 'root', spine: 'pelvis', chest: 'spine', neck: 'chest', head: 'neck',
  ...Object.fromEntries(['L', 'R'].flatMap((s) => [['shoulder', 'chest'], ['upperArm', `shoulder${s}`], ['forearm', `upperArm${s}`], ['hand', `forearm${s}`], ['thigh', 'pelvis'], ['shin', `thigh${s}`], ['foot', `shin${s}`]].map(([bone, from]) => [bone + s, from]))),
};
const fileOf = (kind, tier) => `${tier === 'master' ? MASTERS : `${MODELS}/${tier}`}/hero_${kind}_sculpt.glb`;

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
  return new Person(scene, kind);
};

/** What a separate piece of a part is, from its middle and its size at rest. */
const nameOf = (kind, part, { middle: { x, y, z }, size: { x: wide, y: high } }) => {
  const side = x > 0 ? 'L' : 'R';
  if (part === 'cloth') return y > 1.62 ? 'hat' : Math.abs(x) > 0.1 && high > 0.3 ? `sleeve${side}` : 'gown';
  if (part === 'skin') return y > 1.4 ? (wide > 0.1 ? 'head' : 'ears') : y > 0.5 ? `hand${side}` : 'feet';
  if (part === 'gems') return y > 1.4 ? `shoham${side}` : 'stones';
  if (part !== 'trim') return part;
  if (kind === LAVAN) return wide > 0.3 ? 'belt' : high > 0.3 ? 'ends' : 'knot';
  if (y < 0.42) return 'beads';
  if (y > 1.8 || (wide < 0.013 && high > 0.1 && y > 1.68)) return 'crownCord';
  if (y > 1.6 && z > 0 && high > 0.03) return 'tzitz';
  if (y > 1.6 && wide > 0.1) return 'sideCord';
  if (y > 1.53) return high < 0.022 ? 'rearKnot' : 'ties';
  if (wide > 0.3) return high > 0.5 ? 'apron' : high < 0.09 ? 'cheshev' : 'panel';
  if (z < -0.08) return 'panel';
  if (wide > 0.2 && high > 0.2) return 'choshen';
  if (y > 1.4 && high < 0.06 && wide > 0.035) return `setting${side}`;
  if (wide < 0.03 && y > 1.34) return `chain${side}`;
  return y < 1.2 ? `lace${side}` : 'strap';
};

/** One person: the bones, and for each part the vertices with their weights and the place of each vertex in the pose of the moment. */
class Person {
  constructor(scene, kind) {
    this.scene = scene;
    this.kind = kind;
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

  /** The separate pieces of a part at rest: the numbers of their triangles, their middle and size, and the volume that they enclose. Vertices at one place belong together. */
  pieces(name) {
    const { index, still, n } = this.parts[name];
    const parent = Uint32Array.from({ length: n }, (_, i) => i);
    const top = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
    const seen = new Map();
    for (let i = 0; i < n; i++) { const key = [0, 1, 2].map((k) => Math.round(still[i * 3 + k] * 1e4)).join(); if (seen.has(key)) parent[top(i)] = top(seen.get(key)); else seen.set(key, i); }
    for (let t = 0; t < index.length; t += 3) for (const k of [1, 2]) parent[top(index[t])] = top(index[t + k]);
    const all = new Map();
    for (let t = 0; t < index.length; t += 3) { const id = top(index[t]); if (!all.has(id)) all.set(id, []); all.get(id).push(t); }
    return [...all.values()].map((faces) => {
      const box = new THREE.Box3(), p = new THREE.Vector3(), corner = (i) => new THREE.Vector3().fromArray(still, i * 3);
      for (const t of faces) for (let k = 0; k < 3; k++) box.expandByPoint(p.fromArray(still, index[t + k] * 3));
      const middle = box.getCenter(new THREE.Vector3());
      const volume = faces.reduce((sum, t) => { const [a, b, c] = [0, 1, 2].map((k) => corner(index[t + k]).sub(middle)); return sum + a.dot(b.cross(c)) / 6; }, 0);
      return { faces, middle, volume, size: box.getSize(new THREE.Vector3()) };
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

  /**
   * All that he is and wears, by name: `{ part, faces, pieces }`. A name can stand for some pieces, such as the 144 bells and pomegranates. Each hand is
   * whole: the palm, the fingers, and the wrist up to where the skin ends inside the sleeve.
   */
  get worn() {
    if (this.ownWorn) return this.ownWorn;
    const all = {};
    for (const [name, part] of Object.entries(this.parts)) for (const piece of this.pieces(name)) (all[nameOf(this.kind, name, piece)] ??= { part, pieces: [] }).pieces.push(piece);
    for (const one of Object.values(all)) one.faces = Uint32Array.from(one.pieces.flatMap(({ faces }) => faces));
    return (this.ownWorn = all);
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
// Triangles: what one meets first, what cuts what, and how far one thing is from another
// ---------------------------------------------------------------------------

const TRUNK = /^(?!hand|forearm|upperArm|shoulder)/;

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
 * Whether triangle `t` of one part cuts triangle `s` of another, exactly and as they stand now. Two triangles that do not lie in one plane cut each other
 * only if an edge of one goes through the other, so the six edges decide it.
 */
const cuts = (one, t, other, s) => {
  for (const [p, a, q, b] of [[one, t, other, s], [other, s, one, t]]) {
    const [d, e, f] = [q.index[b] * 3, q.index[b + 1] * 3, q.index[b + 2] * 3];
    for (let k = 0; k < 3; k++) {
      const u = p.index[a + k] * 3, v = p.index[a + (k + 1) % 3] * 3, { at } = p;
      const far = meets(q.at, d, e, f, at[u], at[u + 1], at[u + 2], at[v] - at[u], at[v + 1] - at[u + 1], at[v + 2] - at[u + 2]);
      if (far >= 0 && far <= 1) return true;
    }
  }
  return false;
};
const trianglesOf = ({ index, still }, faces) => [...faces].map((t) => new THREE.Triangle(...[0, 1, 2].map((k) => new THREE.Vector3().fromArray(still, index[t + k] * 3))));
const EMPTY = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
/** Writes the box around each triangle to `out`, six numbers for each, and gives the box around all of them. */
const boxesOf = ({ index, at }, faces, out) => {
  const all = EMPTY.slice();
  for (let i = 0; i < faces.length; i++) for (let axis = 0; axis < 3; axis++) {
    const [p, q, r] = [at[index[faces[i]] * 3 + axis], at[index[faces[i] + 1] * 3 + axis], at[index[faces[i] + 2] * 3 + axis]];
    const low = Math.min(p, q, r), high = Math.max(p, q, r), k = axis * 2;
    out[i * 6 + k] = low; out[i * 6 + k + 1] = high;
    if (low < all[k]) all[k] = low;
    if (high > all[k + 1]) all[k + 1] = high;
  }
  return all;
};
const boxesMeet = (a, i, b, j) => { for (let k = 0; k < 6; k += 2) if (a[i * 6 + k] > b[j * 6 + k + 1] || a[i * 6 + k + 1] < b[j * 6 + k]) return false; return true; };
/**
 * The line along which triangle `t` of one part cuts triangle `s` of another now, by its two ends on each of the two garments as those are at rest. So one
 * knows which part of the cloth it is, however he moves. A seam is a place on the cloth, and only a line that lies in it with both ends is sewn.
 */
const lineOfCut = (one, t, other, s) => {
  const ends = [], mixed = (part, corners, shares) => [0, 1, 2].map((axis) => corners.reduce((sum, i, k) => sum + shares[k] * part.still[i * 3 + axis], 0));
  for (const [p, a, q, b] of [[one, t, other, s], [other, s, one, t]]) {
    const face = [0, 1, 2].map((k) => q.index[b + k]), [d, e, f] = face.map((i) => new THREE.Vector3().fromArray(q.at, i * 3));
    for (let k = 0; k < 3; k++) {
      const [i, j] = [p.index[a + k], p.index[a + (k + 1) % 3]], from = new THREE.Vector3().fromArray(p.at, i * 3), way = new THREE.Vector3().fromArray(p.at, j * 3).sub(from);
      const far = meets(q.at, ...face.map((v) => v * 3), ...from, ...way);
      if (far < 0 || far > 1) continue;
      const shares = THREE.Triangle.getBarycoord(from.addScaledVector(way, far), d, e, f, new THREE.Vector3());
      ends.push(mixed(p, [i, j], [1 - far, far]), mixed(q, face, shares.toArray()));
    }
  }
  return ends;
};
/**
 * How many pairs of triangles of `one` and `other` cut each other: `{ n, face }` with the first triangle of `one` that does, and n = 0 if none does. No
 * pair is left out: the boxes only spare the exact test for triangles that cannot meet. `skip` names pairs that belong together, and `sewn` says of a
 * place of the cloth at rest whether it lies in the seam of the two: a cut counts if any of it lies outside the seam.
 */
const cutter = (one, other, skip = null, sewn = null) => {
  const [a, b] = [new Float64Array(one.faces.length * 6), new Float64Array(other.faces.length * 6)];
  const CELL = 0.02, cell = (x) => Math.floor(x / CELL);
  return () => {
    const [ra, rb] = [boxesOf(one.part, one.faces, a), boxesOf(other.part, other.faces, b)];
    const found = { n: 0, face: -1 };
    if (!boxesMeet(ra, 0, rb, 0)) return found;
    const grid = new Map(), seen = new Int32Array(other.faces.length).fill(-1);
    const cells = (box, i, visit) => { for (let y = cell(box[i * 6 + 2]); y <= cell(box[i * 6 + 3]); y++) for (let x = cell(box[i * 6]); x <= cell(box[i * 6 + 1]); x++) visit(y * 4096 + x); };
    for (let j = 0; j < other.faces.length; j++) if (boxesMeet(b, j, ra, 0)) cells(b, j, (key) => { const list = grid.get(key); if (list) list.push(j); else grid.set(key, [j]); });
    for (let i = 0; i < one.faces.length; i++) if (boxesMeet(a, i, rb, 0)) cells(a, i, (key) => {
      for (const j of grid.get(key) ?? []) {
        if (seen[j] === i) continue;
        seen[j] = i;
        if (!boxesMeet(a, i, b, j) || skip?.(one.faces[i], other.faces[j]) || !cuts(one.part, one.faces[i], other.part, other.faces[j])) continue;
        const line = sewn ? lineOfCut(one.part, one.faces[i], other.part, other.faces[j]) : [];
        // A cut of which the line is not found counts too.
        if (line.length && line.every(sewn)) continue;
        if (!found.n++) found.face = one.faces[i];
      }
    });
    return found;
  };
};

/** The smallest distance between two sets of triangles in metres, as they stand now. It is 0 if they cut each other. */
const distance = (one, other) => {
  const corners = ({ index, at }, t) => [0, 1, 2].map((k) => new THREE.Vector3().fromArray(at, index[t + k] * 3));
  const [a, b] = [new Float64Array(one.faces.length * 6), new Float64Array(other.faces.length * 6)];
  boxesOf(one.part, one.faces, a); boxesOf(other.part, other.faces, b);
  const between = (i, j) => { let sum = 0; for (let k = 0; k < 6; k += 2) sum += Math.max(0, a[i * 6 + k] - b[j * 6 + k + 1], b[j * 6 + k] - a[i * 6 + k + 1]) ** 2; return Math.sqrt(sum); };
  const [face, near] = [new THREE.Triangle(), new THREE.Vector3()];
  const toFace = (points, [x, y, z]) => { face.set(x, y, z); return Math.min(...points.map((p) => face.closestPointToPoint(p, near).distanceTo(p))); };
  const lines = [new THREE.Line3(), new THREE.Line3()], ends = [new THREE.Vector3(), new THREE.Vector3()];
  let best = Infinity;
  for (let i = 0; i < one.faces.length; i++) for (let j = 0; j < other.faces.length; j++) {
    if (between(i, j) >= best) continue;
    if (cuts(one.part, one.faces[i], other.part, other.faces[j])) return 0;
    const [p, q] = [corners(one.part, one.faces[i]), corners(other.part, other.faces[j])];
    best = Math.min(best, toFace(p, q), toFace(q, p));
    for (let k = 0; k < 3; k++) for (let m = 0; m < 3; m++) {
      lines[0].set(p[k], p[(k + 1) % 3]); lines[1].set(q[m], q[(m + 1) % 3]);
      best = Math.min(best, Math.sqrt(lines[0].distanceSqToLine3(lines[1], ...ends)));
    }
  }
  return best;
};

/**
 * The two slits of the Me'il, each as the triangles that would close it from edge to edge with their outer side out: `{ side, part, faces }` like a garment. One
 * goes from the hem to the Cheshev, and one from there to the armpit, so that gives four.
 * The slits stay open (Klei HaMikdash 9:3). This is only to know which lines of sight go in through them.
 */
const slitsOf = ({ part, faces }) => {
  const { index, still } = part, same = new Map(), edges = new Map();
  const id = (i) => { const key = [0, 1, 2].map((k) => Math.round(still[i * 3 + k] * 1e4)).join(); if (!same.has(key)) same.set(key, i); return same.get(key); };
  for (const t of faces) for (let k = 0; k < 3; k++) { const key = [id(index[t + k]), id(index[t + (k + 1) % 3])].sort((a, b) => a - b).join(); edges.set(key, (edges.get(key) ?? 0) + 1); }
  // The edges of the cloth that run up and down at the side of the body.
  const upright = [...edges].filter(([, n]) => n === 1).map(([key]) => key.split(',').map(Number)).filter(([a, b]) => { const [x, y, z] = [0, 1, 2].map((k) => Math.abs(still[a * 3 + k] - still[b * 3 + k])); return Math.abs(still[a * 3]) > 0.12 && y > 2 * Math.hypot(x, z); });
  const rim = [...new Set(upright.flat())];
  return [1, -1].flatMap((side) => [(y) => y < 1.11, (y) => y > 1.11].map((lies) => {
    const near = rim.filter((i) => still[i * 3] * side > 0 && Math.abs(still[i * 3 + 2]) < 0.045 && lies(still[i * 3 + 1])), middle = near.reduce((sum, i) => sum + still[i * 3 + 2], 0) / near.length;
    const line = (way) => near.filter((i) => (still[i * 3 + 2] - middle) * way > 0).sort((a, b) => still[a * 3 + 1] - still[b * 3 + 1]);
    const [front, back] = [line(1), line(-1)], corners = [];
    let [f, b] = [0, 0];
    while (f < front.length - 1 || b < back.length - 1) {
      const isFront = b >= back.length - 1 || (f < front.length - 1 && still[front[f + 1] * 3 + 1] <= still[back[b + 1] * 3 + 1]);
      const three = [front[f], back[b], isFront ? front[++f] : back[++b]];
      const [x] = normalAt(still, ...three.map((i) => i * 3));
      corners.push(...(x * side < 0 ? three.reverse() : three));
    }
    return { side, high: lies(2), part: { index: Uint32Array.from(corners), still, get at() { return part.at; } }, faces: Uint32Array.from({ length: corners.length / 3 }, (_, i) => i * 3) };
  }));
};
/**
 * How much of what stands behind him one sees through a slit of the Me'il: lines of sight that go in through the slit and meet no outer side of anything on
 * the same half of him, in cm², and the longest way over such a place in millimetres. The app does not draw inner sides. What one sees on his other half, such
 * as the other sleeve, one sees through him. `turn` is the way round him from his face to his left, and `up` how far down one looks, both in degrees.
 */
const throughSlit = (worn, { side, part, faces }, turn, up) => {
  const STEP = 0.001, view = new THREE.Matrix4().lookAt(new THREE.Vector3().setFromSphericalCoords(1, ((90 - up) * Math.PI) / 180, (turn * Math.PI) / 180), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)).invert(), e = view.elements;
  const seenAt = (at, v, row) => (e[row] * at[v * 3] + e[4 + row] * at[v * 3 + 1] + e[8 + row] * at[v * 3 + 2]) / STEP;
  const flat = ({ index, at }, t) => [0, 1, 2].map((k) => [seenAt(at, index[t + k], 0), seenAt(at, index[t + k], 1)]);
  const area = ([a, b, c]) => (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  const slit = [...faces].map((t) => flat(part, t)).filter((tri) => area(tri) > 0);
  if (!slit.length) return { open: 0, long: 0 };
  const range = (k) => { const all = slit.flatMap((tri) => tri.map((p) => p[k])); return [Math.floor(Math.min(...all)), Math.ceil(Math.max(...all))]; };
  const [[left, right], [low, high]] = [range(0), range(1)], W = right - left, H = high - low, seen = new Uint8Array(W * H);
  const fill = (tri, value) => {
    const [a, b, c] = tri, size = area(tri);
    for (let j = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])) - low); j < Math.min(H, Math.max(a[1], b[1], c[1]) - low); j++) for (let i = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])) - left); i < Math.min(W, Math.max(a[0], b[0], c[0]) - left); i++) {
      const [x, y] = [i + left + 0.5 - a[0], j + low + 0.5 - a[1]], u = (x * (c[1] - a[1]) - (c[0] - a[0]) * y) / size, v = ((b[0] - a[0]) * y - x * (b[1] - a[1])) / size;
      if (u >= 0 && v >= 0 && u + v <= 1) seen[j * W + i] = value;
    }
  };
  for (const tri of slit) fill(tri, 1);
  for (const { part: one, faces: list } of Object.values(worn)) for (const t of list) {
    const { index, at, still } = one, [a, b, c] = [index[t], index[t + 1], index[t + 2]];
    if (Math.max(still[a * 3] * side, still[b * 3] * side, still[c * 3] * side) <= 0) continue;
    const [ay, by, cy] = [seenAt(at, a, 1), seenAt(at, b, 1), seenAt(at, c, 1)];
    if (Math.max(ay, by, cy) < low || Math.min(ay, by, cy) > high) continue;
    const tri = flat(one, t);
    if (area(tri) > 0) fill(tri, 0);
  }
  let [open, long] = [0, 0];
  for (const [outer, inner, at] of [[H, W, (o, i) => o * W + i], [W, H, (o, i) => i * W + o]]) for (let o = 0; o < outer; o++) for (let i = 0, run = 0; i < inner; i++) { run = seen[at(o, i)] ? run + 1 : 0; long = Math.max(long, run); }
  for (const x of seen) open += x;
  return { open: open * STEP * STEP * 1e4, long };
};
/**
 * The same from straight beside him with the raycaster of three.js: level rays, 1 mm apart, against `meshes` as the app draws them, in the place of the slit.
 * Gives how many rays go in through the slit, how many of them meet nothing before the middle of his body, the longest way over such rays in millimetres,
 * and which meshes the others meet.
 */
const raysThrough = (meshes, { side, part, faces }) => {
  const STEP = 0.001, solid = (name, { index, at }, list, material) => {
    const corners = Array.from(list).flatMap((t) => [0, 1, 2].flatMap((k) => Array.from(at.subarray(index[t + k] * 3, index[t + k] * 3 + 3))));
    return Object.assign(new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float64Array.from(corners), 3)), new THREE.MeshBasicMaterial({ side: material })), { name });
  };
  const slit = solid('slit', part, faces, THREE.DoubleSide), box = new THREE.Box3().setFromObject(slit);
  // Only triangles that such a ray can meet.
  const beside = ({ index, at }, t) => [1, 2].every((axis) => { const all = [0, 1, 2].map((k) => at[index[t + k] * 3 + axis]), [low, high] = [box.min, box.max].map((v) => v.getComponent(axis)); return Math.min(...all) < high && Math.max(...all) > low; });
  const things = [slit, ...meshes.map((mesh) => solid(mesh.name, mesh.part, Array.from(mesh.faces).filter((t) => beside(mesh.part, t)), mesh.side))];
  const [raycaster, from, way] = [new THREE.Raycaster(), new THREE.Vector3(), new THREE.Vector3(-side, 0, 0)], met = {};
  let [rays, missing, long] = [0, 0, 0];
  for (let z = box.min.z + STEP / 2; z < box.max.z; z += STEP) for (let y = box.min.y + STEP / 2, run = 0; y < box.max.y; y += STEP) {
    raycaster.set(from.set(side * 2, y, z), way);
    const hits = raycaster.intersectObjects(things, false);
    if (hits[0]?.object !== slit) { run = 0; continue; }
    rays++;
    const next = hits.find(({ object }) => object !== slit);
    if (next && next.point.x * side > 0) { met[next.object.name] = (met[next.object.name] ?? 0) + 1; run = 0; continue; }
    missing++;
    long = Math.max(long, ++run);
  }
  return { rays, missing, long, met };
};

/** Which piece is fastened to which. Every single piece of the first name touches the second. */
const FASTENED = {
  [GADOL]: [
    ['beads', 'meil'], ['stones', 'choshen'], ['panel', 'strap'], ['strap', 'choshen'],
    ...['L', 'R'].flatMap((s) => [[`shoham${s}`, `setting${s}`], [`setting${s}`, 'strap'], [`chain${s}`, `setting${s}`], [`chain${s}`, 'choshen'], [`lace${s}`, 'choshen'], [`lace${s}`, 'cheshev']]),
    ['sideCord', 'tzitz'], ['sideCord', 'rearKnot'], ['crownCord', 'tzitz'], ['crownCord', 'rearKnot'], ['ties', 'rearKnot'],
  ],
  [LAVAN]: [['knot', 'belt'], ['ends', 'knot']],
};
/** These sit on the skull and turn with it, so none of them moves against another. */
const ON_HEAD = ['hat', 'hair', 'head', 'ears', 'eyes', 'tzitz', 'sideCord', 'rearKnot', 'crownCord'];
/**
 * The seams, where one thing goes into another by design, as places on the cloth at rest: the neck comes out of the collar, the sleeve out of the armhole, and
 * the ends of the straps are sewn to the panel of the Efod on his back. All else of a sleeve that cuts the robe is wrong, also in a triangle that ends in the seam.
 */
const [COLLAR, ARMHOLE, STRAP_END] = [([, y]) => y > 1.44, ([, y]) => y > 1.185, ([, y, z]) => z < 0 && y < 1.37];
const seamOf = (...pair) => {
  const has = (wanted) => pair.some((name) => wanted.test(name));
  if (has(/^(?:gown|meil)$/)) return has(/^sleeve/) ? ARMHOLE : has(/^head$/) ? COLLAR : null;
  return has(/^strap$/) && has(/^panel$/) ? STRAP_END : null;
};
/** Other pieces that touch by design: the cords of the Tzitz lie on the hair of the neck, and a chain lies on the strap below its setting. */
const TOUCH = [['hair', 'ties'], ['ties', 'crownCord'], ['sideCord', 'ties'], ['strap', 'chainL'], ['strap', 'chainR']];

/**
 * What he does: a name, the mode of the gait, how fast he goes, how far he leans and bends, and for how many fifteenths of a second. The clock runs on from one
 * to the next, so the ways from the blessing to the vessel in his hands, back to the blessing, and into and out of each bow are measured too. Each frame of a
 * screen with 60 frames in a second is measured, because two garments can cut each other in one frame alone: the first after he bends.
 */
const MOVES = [
  ['idle', 'idle', 0, 0, 0, 20], ['walk at 0.7 m/s', 'walk', 0.7, 0, 0, 40], ['walk at 1.3 m/s', 'walk', 1.3, 0, 0, 60], ['bow', 'prayer_bow', 0, 0, 0, 40], ['blessing', 'blessing', 0, 0, 0, 40],
  ['carry', 'avodah_hold', 0, 0, 0, 50], ['blessing after carry', 'blessing', 0, 0, 0, 40], ['semichah', 'semichah', 0, 0, 0, 30], ['bend 0.45', 'idle', 0, 0, 0.45, 25], ['bend 0.9', 'idle', 0, 0, 0.9, 40],
  ['bend 0.9 with a vessel', 'avodah_hold', 0, 0, 0.9, 40], ['bend 0.9 and lean 0.2', 'idle', 0, 0.2, 0.9, 30],
];
const FPS = 60;
/** From where one looks into the slits of the Me'il: how far from straight beside him, to his back and to his face, and how far down, in degrees. */
const BESIDE = [[0, 0], [20, 0], [-20, 0], [0, 15], [0, -15]];
const MOMENTS = MOVES.reduce((sum, move) => sum + (move.at(-1) * FPS) / 15, 1);

/**
 * Measures one file in every pose: each pair of pieces that cut each other, and how far what is fastened comes away. It runs in a thread of its own: thread
 * `share` of `shares` goes through all frames and measures its own ones.
 */
const movement = async ({ kind, tier, share, shares }) => {
  const { createHumanGait } = await import('../src/builders/humanRigGait.ts');
  const person = await load(kind, tier), { worn } = person;
  const gait = createHumanGait(person.scene, { phase: 3, belowTzitz: kind === GADOL });
  const together = [...FASTENED[kind], ...TOUCH];
  const names = Object.keys(worn).filter((name) => name !== 'eyes');
  const pairs = names.flatMap((a, i) => names.slice(i + 1).map((b) => [a, b])).filter(([a, b]) => seamOf(a, b) || (!(ON_HEAD.includes(a) && ON_HEAD.includes(b)) && !together.some((two) => two.includes(a) && two.includes(b))))
    .map(([a, b]) => ({ a, b, look: cutter(worn[a], worn[b], null, seamOf(a, b)) }));
  // The two ends of the Avnet hang over each other, and the Efod has a lining.
  for (const name of ['ends', 'apron']) if (worn[name]?.pieces.length === 2) { const [p, q] = worn[name].pieces.map(({ faces }) => ({ part: worn[name].part, faces })); pairs.push({ a: name, b: name, look: cutter(p, q) }); }
  const [found, loose] = [{}, {}];
  const slits = worn.meil ? slitsOf(worn.meil) : [], through = { views: 0, open: 0, long: 0, where: '' };
  const look = (pose) => {
    for (const slit of slits) for (const [turn, up] of BESIDE) {
      const { open, long } = throughSlit(worn, slit, slit.side * (90 + turn), up);
      through.views++;
      if (open > through.open) Object.assign(through, { open, long, where: `${pose}, ${slit.side > 0 ? 'left' : 'right'} slit ${slit.high ? 'above' : 'below'} the Cheshev, ${turn} degrees round and ${up} down` });
    }
  };
  let moments = 0;
  const measure = (pose) => {
    for (const { a, b, look } of pairs) {
      const { n, face } = look();
      if (n > (found[`${a} and ${b}`]?.n ?? 0)) { const { part } = worn[a]; found[`${a} and ${b}`] = { a, b, n, pose, where: [0, 1, 2].map((k) => part.still[part.index[face] * 3 + k].toFixed(3)) }; }
    }
    moments++;
  };
  const hold = (pose) => { for (const [a, b] of FASTENED[kind]) if (worn[a] && worn[b]) for (const { faces } of worn[a].pieces) { const far = distance({ part: worn[a].part, faces }, worn[b]); if (far > (loose[`${a} from ${b}`]?.far ?? 0)) loose[`${a} from ${b}`] = { far, pose }; } };
  if (!share) { measure('rest'); look('rest'); }
  let [clock, frame] = [0, 0];
  for (const [pose, mode, speed, lean, bend, long] of MOVES) {
    gait.posture(lean, bend);
    for (let i = 0; i < (long * FPS) / 15; i++) {
      gait.update(clock += 1 / FPS, 1 / FPS, speed, mode);
      if (frame++ % shares !== share) continue;
      person.pose();
      measure(`${pose}, frame ${i + 1}`);
      if (i % 20 < shares) hold(pose);
      if (i % 18 < shares) look(`${pose}, frame ${i + 1}`);
    }
  }
  return { found: Object.values(found), loose, pairs: pairs.length, moments, through };
};

const ERAS = ['mishkan', 'givon', 'shiloh', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'];
/** How long the app may take to put a person in a scene, in milliseconds. The files lie on this computer, so whoever is not there by then does not come. */
const PATIENCE = 5000;
/** The scenes of the Avodah as the app builds and moves them (`avodahSequences.ts`), without a browser. */
const staged = async (quality) => {
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
  // What the builders ask of a browser: files, pictures and a canvas. The pictures are plain, because only shapes are measured.
  const { Request: Asked } = globalThis, lost = new Set();
  class Bitmap { width = 4; height = 4; close() {} }
  Object.assign(globalThis, {
    window: {}, ImageBitmap: Bitmap, createImageBitmap: async () => new Bitmap(),
    ImageData: class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } },
    Request: class extends Asked { constructor(url, init) { super(typeof url === 'string' && url.startsWith('/') ? `https://mikdash.app${url}` : url, init); } },
    fetch: async (asked) => {
      const { pathname } = new URL(typeof asked === 'string' ? asked : asked.url, 'https://mikdash.app');
      const file = /hero_kohen_(?:lavan|gadol)_/.test(pathname) ? pathname.replace('/models', MODELS) : `public${pathname}`;
      if (pathname.endsWith('.glb') && fs.existsSync(file)) return new Response(fs.readFileSync(file));
      if (pathname.endsWith('.glb')) lost.add(file);
      return new Response('', { status: 404 });
    },
  });
  const filled = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(180) });
  const asks = { getImageData: (x, y, w, h) => filled(w, h), createImageData: filled, measureText: () => ({ width: 10 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) };
  const canvas = new Proxy({}, { get: (own, name) => own[name] ?? asks[name] ?? (() => undefined), set: (own, name, value) => { own[name] = value; return true; } });
  globalThis.document = { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => canvas }) };
  const { warn } = console;
  console.warn = (...words) => { if (!/parameter 'map'/.test(String(words[0]))) warn(...words); };
  const plain = () => new THREE.DataTexture(new Uint8Array(64).fill(180), 4, 4);
  const stock = new Map();
  const library = new Proxy({}, { get: (_, name) => { if (typeof name !== 'string') return undefined; if (!stock.has(name)) stock.set(name, new THREE.MeshStandardMaterial({ name, map: plain() })); return stock.get(name); } });
  const photos = new Proxy({ normalFromAlbedo: plain }, { get: (own, name) => own[name] ?? (typeof name === 'string' ? plain() : undefined) });

  const { buildAvodahSequences } = await vite.ssrLoadModule('/src/builders/avodahSequences.ts');
  const { DEFAULT_SEQUENCE_STATE, getSequenceForEra, INDIVIDUAL_KORBAN_SEQUENCE_IDS } = await vite.ssrLoadModule('/src/data/sequences.ts');
  const [kohanim, gadol] = [new THREE.Group(), Object.assign(new THREE.Group(), { name: 'gadol' })];
  kohanim.add(gadol.add(Object.assign(new THREE.Group(), { name: 'body' })));
  const scenes = buildAvodahSequences(library, photos, { kohanim });
  const root = new THREE.Group().add(scenes.group, scenes.eraGroup);
  scenes.setQuality(quality);
  const open = (id, era) => {
    for (const sequenceId of ['yom_kippur', ...INDIVIDUAL_KORBAN_SEQUENCE_IDS]) {
      const { stages } = getSequenceForEra(sequenceId, era), stageIndex = stages.findIndex((stage) => stage.id === id);
      if (stageIndex >= 0) return scenes.apply({ ...DEFAULT_SEQUENCE_STATE, ...stages[stageIndex].sceneState, active: true, sequenceId, stageIndex, realism: 'realistic' }, era);
    }
    throw new Error(`no stage ${id} in ${era}`);
  };
  const isShown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const men = (kind) => { const list = []; root.traverse((o) => { if (o.name === `sculpted-human-hero_${kind}_sculpt` && isShown(o)) list.push(o); }); return list; };
  /** The people load by themselves. They are all there when their number stays the same. If a file is missing, or nobody comes in time, this fails and says who. */
  const arrive = async (kind, era) => {
    const from = performance.now(), wanted = `${MODELS}/${quality === 'ultra' ? 'hd' : 'lite'}/hero_${kind}_sculpt.glb`;
    for (let same = 0, before = -1; same < 6;) {
      await new Promise((next) => setTimeout(next, 6));
      const now = men(kind).length, gone = [...lost].find((file) => file.includes(`hero_${kind}_`));
      same = now && now === before ? same + 1 : 0;
      before = now;
      assert.ok(!gone, `era ${era}: the app asks for ${gone}, and there is no such file`);
      assert.ok(same || performance.now() - from < PATIENCE, `era ${era}: ${wanted} is not in the scene after ${PATIENCE / 1000} seconds${lost.size ? `. These files are missing: ${[...lost].join(', ')}` : ''}`);
    }
  };
  /** The triangles of a mesh where the app draws them now. `bones` chooses those of which a corner hangs on such a bone. */
  const drawn = (mesh, bones = null) => {
    const { attributes: { position, skinIndex, skinWeight }, index: list } = mesh.geometry, v = new THREE.Vector3();
    const at = new Float64Array(position.count * 3);
    for (let i = 0; i < position.count; i++) mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).toArray(at, i * 3);
    const index = list?.array ?? Uint32Array.from({ length: position.count }, (_, i) => i);
    const hangs = (i) => [0, 1, 2, 3].some((k) => skinWeight.getComponent(i, k) > 0 && bones.test(mesh.skeleton.bones[skinIndex.getComponent(i, k)].name));
    return { part: { index, at }, faces: Array.from({ length: index.length / 3 }, (_, t) => t * 3).filter((t) => !bones || [0, 1, 2].some((k) => hangs(index[t + k]))) };
  };
  return { scenes, root, open, arrive, men, isShown, drawn, close: () => vite.close() };
};

/**
 * The scenes of Melikah in every era: the app puts the Kohen in white there, folds away his right hand and draws in its place a hand that holds the bird.
 * Counts for each moment which of his triangles cut each other.
 */
const melikah = async ({ quality }) => {
  const { scenes, root, open, arrive, men, isShown, drawn, close } = await staged(quality);
  const found = {};
  let [samples, inside] = [0, Infinity];
  for (const [n, era] of ERAS.entries()) {
    open(era === 'bayis_rishon' ? 'chatas_haof_1_melikah' : 'olas_haof_1_melikah', era);
    await arrive(LAVAN, era);
    for (const from of [2 + n * 3.3, 23 + n * 3.3]) for (let frame = 0; frame < 12; frame++) {
      scenes.update(from + frame / 10);
      if (frame % 4 !== 3) continue;
      root.updateMatrixWorld(true);
      for (const man of men(LAVAN)) {
        samples++;
        const parts = {};
        man.traverse((o) => { if (o.isSkinnedMesh) { o.skeleton.update(); parts[o.name.split('_').at(-1)] = o; } });
        const [cloth, sash, sleeves, right, left] = [drawn(parts.cloth), drawn(parts.trim), drawn(parts.cloth, /^forearm/), drawn(parts.skin, /^(?:hand|forearm)R/), drawn(parts.skin, /^(?:hand|forearm)L/)];
        const hand = man.parent.children.filter((o) => o.isMesh && isShown(o) && /skin/.test(o.material.name)).map((o) => drawn(o));
        assert.equal(hand.length, 1, `${era}: ${hand.length} hands are drawn for the hidden one`);
        const bird = [];
        man.parent.traverse((o) => { if (o.name === 'haof:bird') o.traverse((piece) => { if (piece.isMesh && isShown(piece)) bird.push(drawn(piece)); }); });
        assert.ok(bird.length, `${era}: no bird`);
        // How far the drawn hand reaches into the cuff: from the wrist, where the hidden hand is folded away, along the arm.
        const bone = (name) => new THREE.Vector3().setFromMatrixPosition(man.getObjectByName(name).matrixWorld), wrist = bone('handR'), up = bone('forearmR').sub(wrist).normalize();
        let deep = -Infinity;
        for (let i = 0; i < hand[0].part.at.length; i += 3) deep = Math.max(deep, new THREE.Vector3().fromArray(hand[0].part.at, i).sub(wrist).dot(up));
        inside = Math.min(inside, deep);
        const wear = [['his sleeve or robe', cloth], ['the Avnet', sash]];
        for (const [what, limb, others] of [['the hidden wrist', right, wear], ['the drawn hand', hand[0], wear], ['the left hand', left, wear], ['a sleeve', sleeves, [wear[1]]], ...bird.map((piece) => ['the bird', piece, [...wear, ['the left hand', left]]])]) for (const [name, other] of others) {
          const { n: count } = cutter(limb, other)();
          if (count > (found[`${what} and ${name}`]?.n ?? 0)) found[`${what} and ${name}`] = { n: count, era };
        }
      }
    }
  }
  await close();
  return { found, samples, inside };
};

/**
 * Rays from beside the Kohen Gadol into the slits of his Me'il, above the Cheshev: while he blesses, carries, walks and bends, and at the oath before Yom Kippur
 * (Yoma 1:5) as the app shows it in every era. There the rays meet the meshes of the app itself. His arms are left out, so that the whole slit counts.
 */
const besideHim = async ({ quality }) => {
  const { createHumanGait } = await import('../src/builders/humanRigGait.ts');
  const person = await load(GADOL, quality === 'ultra' ? 'hd' : 'lite'), { worn } = person;
  const slits = slitsOf(worn.meil).filter(({ high }) => high), seen = [];
  const note = (pose, meshes) => { for (const slit of slits) seen.push({ pose, side: slit.side > 0 ? 'left' : 'right', ...raysThrough(meshes, slit) }); };
  // Without his arms: a sleeve in front of the slit would hide a gap that one sees from a little further round.
  const isArm = (name) => /^(?:hand|sleeve)/.test(name), arms = { cloth: new Set([...worn.sleeveL.faces, ...worn.sleeveR.faces]), skin: new Set([...worn.handL.faces, ...worn.handR.faces]) };
  const own = Object.entries(worn).filter(([name]) => !isArm(name)).map(([name, { part, faces }]) => ({ name, part, faces, side: part.mesh.material.side }));
  const gait = createHumanGait(person.scene, { phase: 3, belowTzitz: true });
  let clock = 0;
  for (const [pose, mode, speed, bend] of [['walking', 'walk', 1.3, 0], ['blessing', 'blessing', 0, 0], ['carrying', 'avodah_hold', 0, 0], ['bent', 'idle', 0, 0.9]]) {
    gait.posture(0, bend);
    for (let frame = 1; frame <= 120; frame++) { gait.update(clock += 1 / FPS, 1 / FPS, speed, mode); if (frame % 40 === 0) { person.pose(); note(pose, own); } }
  }
  const { scenes, root, open, arrive, men, drawn, close } = await staged(quality);
  for (const [n, era] of ERAS.entries()) {
    open('oath_of_kohen_gadol', era);
    await arrive(GADOL, era);
    for (let frame = 0; frame < 12; frame++) {
      scenes.update(2 + n * 3.3 + frame / 10);
      if (frame % 6 !== 5) continue;
      root.updateMatrixWorld(true);
      const all = men(GADOL);
      assert.equal(all.length, 1, `era ${era}: ${all.length} figures of the Kohen Gadol at the oath`);
      // The slits come from the file, in the pose that the app gives him, and the meshes of the app are brought to where he stands there.
      const live = {};
      all[0].traverse((o) => { if (o.isBone) live[o.name] = o; });
      for (const [name, bone] of Object.entries(person.bones)) { bone.position.copy(live[name].position); bone.quaternion.copy(live[name].quaternion); bone.scale.copy(live[name].scale); }
      person.pose();
      const home = person.bones.pelvis.matrixWorld.clone().multiply(live.pelvis.matrixWorld.clone().invert()), v = new THREE.Vector3();
      for (const [name, bone] of Object.entries(person.bones)) { const far = v.setFromMatrixPosition(live[name].matrixWorld).applyMatrix4(home).distanceTo(new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld)); assert.ok(far < 1e-5, `era ${era}: ${name} stands ${far} m from its place in the file`); }
      const meshes = [];
      all[0].traverse((o) => {
        if (!o.isSkinnedMesh || !o.visible) return;
        o.skeleton.update();
        const { part, faces } = drawn(o), name = o.name.split('_').at(-1);
        for (let i = 0; i < part.at.length; i += 3) v.fromArray(part.at, i).applyMatrix4(home).toArray(part.at, i);
        // The app draws the triangles of the file in their order, so his arms are the same ones.
        assert.deepEqual(Array.from(part.index), Array.from(person.parts[name].index), `era ${era}: the app draws other triangles of ${name}`);
        meshes.push({ name, part, faces: name === 'cloth' || name === 'skin' ? faces.filter((t) => !arms[name].has(t)) : faces, side: o.material.side });
      });
      assert.equal(meshes.length, PARTS[GADOL].length, `era ${era}: ${meshes.length} meshes`);
      note(`at the oath, era ${era}`, meshes);
    }
  }
  await close();
  return seen;
};
/** Runs a job in a thread of its own. */
const inThread = (job) => new Promise((resolve, reject) => { const w = new Worker(new URL(import.meta.url), { workerData: { models: MODELS, masters: MASTERS, ...job } }); w.once('message', resolve); w.once('error', reject); w.once('exit', (code) => reject(new Error(`a thread stopped without a result (${code}): ${JSON.stringify(job)}`))); });

if (!isMainThread) {
  parentPort.postMessage(await { movement, melikah, besideHim }[workerData.task](workerData));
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
  // A piece that is turned inside out has normals that agree with its triangles, so it is found only by the volume that it encloses. The pieces of the robe are
  // open and enclose nothing: most of their cloth looks away from the middle of the body.
  const robe = new Set(person.worn.gown.pieces.map(({ faces }) => [...faces][0]));
  const outward = (faces) => faces.reduce((sum, t) => { const tri = trianglesOf(person.parts.cloth, [t])[0], middle = tri.getMidpoint(new THREE.Vector3()).setY(0).normalize(); return sum + tri.getArea() * Math.sign(tri.getNormal(new THREE.Vector3()).dot(middle)); }, 0);
  let pieces = 0;
  for (const part of ['skin', 'eyes', 'cloth', 'hair']) for (const { faces, volume, middle } of person.pieces(part)) {
    if (faces.length < 12) continue;
    pieces++;
    assert.ok((part === 'cloth' && robe.has(faces[0]) ? outward(faces) : volume) > 0, `${what}: a piece of ${part} with ${faces.length} triangles at ${middle.toArray().map((x) => x.toFixed(2))} is inside out`);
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
/** The colour that the app shows in the middle of triangle `t`, mixed from the four nearest texels, in linear light. A narrow piece has no texel of its own in lite. */
const colourAt = ({ data, W, H }, { index, uv }, t) => {
  const [u, v] = [W, H].map((size, axis) => [0, 1, 2].reduce((sum, k) => sum + uv[index[t + k] * 2 + axis] / 3, 0) * size - 0.5), [x, y] = [Math.floor(u), Math.floor(v)];
  return [0, 1, 2].map((c) => [[0, 0], [1, 0], [0, 1], [1, 1]].reduce((sum, [i, j]) => sum + (i ? u - x : 1 - u + x) * (j ? v - y : 1 - v + y) * linearOf[data[((y + j) * W + x + i) * 3 + c]], 0));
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

/**
 * How many separate pieces each man has, in the master and in both tiers alike. A piece that a tier loses would not cut or leave anything, so it is counted.
 * The Me'il has three pieces and four of lining, beside its two slits above the Cheshev.
 */
const WORN = {
  [GADOL]: {
    head: 1, ears: 3, hair: 8, eyes: 2, handL: 6, handR: 6, feet: 4, gown: 4, sleeveL: 1, sleeveR: 1, hat: 1, meil: 7, beads: 144, apron: 2, panel: 1, strap: 2, cheshev: 1, choshen: 1, stones: 12,
    shohamL: 1, shohamR: 1, settingL: 1, settingR: 1, chainL: 1, chainR: 1, laceL: 1, laceR: 1, tzitz: 1, sideCord: 1, rearKnot: 1, ties: 2, crownCord: 1,
  },
  [LAVAN]: { head: 1, ears: 3, hair: 6, eyes: 2, handL: 6, handR: 6, feet: 4, gown: 2, sleeveL: 1, sleeveR: 1, hat: 1, belt: 1, ends: 2, knot: 1 },
};
const LEVELS = ['master', 'hd', 'lite'];
const everyLevel = async (visit) => { const notes = []; for (const kind of [GADOL, LAVAN]) for (const level of LEVELS) { const note = await visit(kind, level, `${kind} ${level}`); if (note) notes.push(`${kind.slice(6)} ${level}: ${note}`); } return notes.join('; '); };

await check('garments: the master, hd and lite have every piece: 144 bells and pomegranates, twelve stones and two more in their settings, two chains and all cords', () => everyLevel(async (kind, level, what) => {
  const { worn } = await personOf(kind, level);
  assert.deepEqual(Object.fromEntries(Object.entries(worn).map(([name, { pieces }]) => [name, pieces.length]).sort()), Object.fromEntries(Object.entries(WORN[kind]).sort()), what);
  return `${Object.values(worn).reduce((sum, { pieces }) => sum + pieces.length, 0)} pieces`;
}));

await check('garments: Klei HaMikdash 9:8-12: both ties of techeiles hold the lower corners of the Choshen to the Efod, whole in the master, in hd and in lite', () => everyLevel(async (kind, level, what) => {
  if (kind !== GADOL) return '';
  const { person, colour } = await paint(kind, level);
  const { laceL, laceR, choshen } = person.worn;
  assert.ok(laceL && laceR, `${what}: ${[laceL, laceR].filter(Boolean).length} of the two ties are there`);
  const blue = [];
  for (const [side, lace] of [[1, laceL], [-1, laceR]]) {
    assert.equal(lace.faces.length, 12, `${what}: a tie has ${lace.faces.length} triangles`);
    // It starts at the lower corner of the Choshen and runs outward and down.
    const [corner, end] = [choshen.pieces[0], lace.pieces[0]];
    assert.ok(side * end.middle.x > 0.1 && end.middle.y < corner.middle.y - corner.size.y / 2 + 0.01, `${what}: a tie lies at ${end.middle.toArray().map((x) => x.toFixed(3))}`);
    const shown = [...lace.faces].map((t) => colourAt(colour, lace.part, t)), sum = [0, 1, 2].map((c) => shown.reduce((all, one) => all + one[c] / shown.length, 0));
    for (const [r, g, b] of shown) assert.ok(b > 1.8 * r && b > 1.3 * g && b > 0.05, `${what}: a tie is not blue: ${[r, g, b].map((x) => x.toFixed(3))}`);
    blue.push((sum[2] / sum[0]).toFixed(1));
  }
  return `2 of 12 triangles, blue ${blue.join(' and ')} times red`;
}));

/** What is fastened may stand this far off, in metres: less than one step of the packed positions. */
const TIGHT = 0.05e-3;
await check('garments: what is fastened touches: each bell and pomegranate the hem, each stone its gold, both chains the shoham settings and the Choshen, and each cord its knot', () => everyLevel(async (kind, level, what) => {
  const { worn } = await personOf(kind, level);
  let [most, n] = [0, 0];
  const wrong = [];
  for (const [a, b] of FASTENED[kind]) {
    if (!worn[a] || !worn[b]) { wrong.push(`${what}: no ${worn[a] ? b : a}`); continue; }
    const far = worn[a].pieces.map(({ faces }) => distance({ part: worn[a].part, faces }, worn[b]));
    const off = far.filter((x) => x > TIGHT);
    if (off.length) wrong.push(`${what}: ${off.length} of ${far.length} ${a} stand off ${b}, up to ${(Math.max(...off) * 1000).toFixed(2)} mm`);
    most = Math.max(most, ...far); n += far.length;
  }
  assert.ok(!wrong.length, wrong.join('\n'));
  return `${n} joints, at most ${(most * 1000).toFixed(3)} mm`;
}));

const highest = (tris) => tris.flatMap(({ a, b, c }) => [a, b, c]).reduce((a, b) => (b.y > a.y ? b : a));
/** The cloth at the hem of the Me'il, and which way is out at a point of it: level, and square to the nearest cloth that looks outward. */
const hemOf = ({ meil }) => {
  const cloth = trianglesOf(meil.part, meil.faces).map((tri) => ({ tri, out: tri.getNormal(new THREE.Vector3()) })).filter(({ tri }) => tri.a.y < 0.5), near = new THREE.Vector3();
  const outward = (point) => cloth.filter(({ out }) => Math.hypot(out.x, out.z) > 0.8 && out.x * point.x + out.z * point.z > 0)
    .reduce((best, { tri, out }) => { const d = tri.closestPointToPoint(point, near).distanceTo(point); return d < best.d ? { d, out } : best; }, { d: Infinity }).out.clone().setY(0).normalize();
  return { cloth, outward };
};

await check('garments: Shemos 28:33: each bell and pomegranate is let into the hem and ends there: its top lies between the cloth and the lining, and none comes out on the inner side', () => everyLevel(async (kind, level, what) => {
  if (kind !== GADOL) return '';
  const { worn } = await personOf(kind, level), { cloth, outward } = hemOf(worn);
  const near = new THREE.Vector3(), ray = new THREE.Ray();
  /** Whether the next cloth on this way is seen from behind: then the way starts inside the hem. How far it is does count, too. */
  const behind = (from, way) => {
    ray.set(from, way);
    let [far, inside] = [Infinity, false];
    for (const { tri, out } of cloth) if (ray.intersectTriangle(tri.a, tri.b, tri.c, false, near)) { const d = near.distanceTo(from); if (d < far) [far, inside] = [d, out.dot(way) > 0]; }
    return inside && far < 0.03;
  };
  let wrong = 0;
  for (const { faces } of worn.beads.pieces) {
    const top = highest(trianglesOf(worn.beads.part, faces)), way = outward(top);
    if (!behind(top, way) || !behind(top, way.clone().negate())) wrong++;
  }
  assert.equal(wrong, 0, `${what}: ${wrong} of ${worn.beads.pieces.length} do not end inside the hem`);
  return `${worn.beads.pieces.length} of ${worn.beads.pieces.length}`;
}));

await check('garments: one sees that each bell and pomegranate is joined to the hem, from in front and from 50 degrees to either side', () => everyLevel(async (kind, level, what) => {
  if (kind !== GADOL) return '';
  const { worn } = await personOf(kind, level), { outward } = hemOf(worn);
  const up = new THREE.Vector3(0, 1, 0);
  let least = 180;
  for (const { faces } of worn.beads.pieces) {
    const tris = trianglesOf(worn.beads.part, faces), top = highest(tris), out = outward(top), way = new THREE.Vector3();
    // The app draws only the outer side of a triangle. What joins the bead to the hem are the triangles at its top point: from where none of them shows its outer side, the bead seems to hang in the air.
    const joint = tris.filter((t) => [t.a, t.b, t.c].some((c) => c.distanceTo(top) < 1e-5)).map((t) => t.getNormal(new THREE.Vector3()));
    for (const side of [1, -1]) {
      let turn = 0;
      while (turn < 90 && joint.some((n) => n.dot(way.copy(out).applyAxisAngle(up, (side * turn * Math.PI) / 180)) > 0)) turn++;
      least = Math.min(least, turn);
    }
  }
  assert.ok(least >= 50, `${what}: the joint of a bead is seen only up to ${least} degrees from in front`);
  return `at least ${least} degrees`;
}));

/** What lies on top, and what is under it. */
const ON_TOP = {
  [GADOL]: [['strap', 'panel'], ['strap', 'meil'], ['panel', 'meil'], ['apron', 'meil'], ['cheshev', 'panel'], ['cheshev', 'apron'], ['cheshev', 'meil'], ['strap', 'choshen'], ['choshen', 'meil'], ['stones', 'choshen'], ...['L', 'R'].flatMap((s) => [[`setting${s}`, 'strap'], [`shoham${s}`, `setting${s}`], [`chain${s}`, 'strap']])],
  [LAVAN]: [['belt', 'gown'], ['ends', 'gown'], ['knot', 'belt']],
};
await check('garments: what lies on top is seen: the straps over the panel of the Efod, the Cheshev over both, the stones over their gold, and the Avnet over the Kesones', () => everyLevel(async (kind, level, what) => {
  const { worn } = await personOf(kind, level);
  const ray = new THREE.Ray(), hit = new THREE.Vector3();
  const facesAt = ({ part, faces }) => [...faces].map((t) => { const tri = new THREE.Triangle(...[0, 1, 2].map((k) => new THREE.Vector3().fromArray(part.still, part.index[t + k] * 3))); return { tri, out: tri.getNormal(new THREE.Vector3()), box: new THREE.Box3().setFromPoints([tri.a, tri.b, tri.c]) }; });
  const seen = [];
  for (const [upper, lower] of ON_TOP[kind]) {
    // From ten places on each triangle of the upper piece: nothing of the lower one that shows the same way may
    // stand in front of it within 3 cm. The first 1.5 mm do not count: the foot of a stone or of a setting is let into what bears it.
    const under = facesAt(worn[lower]);
    let hidden = 0;
    for (const { tri, out } of facesAt(worn[upper])) {
      const near = under.filter((u) => u.out.dot(out) > 0.5 && u.box.distanceToPoint(tri.getMidpoint(hit)) < 0.1);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4 - i; j++) {
        const [u, v] = [(i + 1 / 3) / 4, (j + 1 / 3) / 4];
        ray.origin.set(0, 0, 0).addScaledVector(tri.a, 1 - u - v).addScaledVector(tri.b, u).addScaledVector(tri.c, v);
        ray.direction.copy(out);
        if (near.some((n) => { if (!ray.intersectTriangle(n.tri.a, n.tri.b, n.tri.c, false, hit)) return false; const far = hit.distanceTo(ray.origin); return far > 0.0015 && far < 0.03; })) hidden += tri.getArea() / 10;
      }
    }
    seen.push([`${upper} under ${lower}`, hidden * 1e4]);
  }
  const wrong = seen.filter(([, area]) => area > 1);
  assert.ok(!wrong.length, `${what}: ${wrong.map(([name, area]) => `${name}: ${area.toFixed(1)} cm²`).join(', ')}`);
  return `at most ${Math.max(...seen.map(([, area]) => area)).toFixed(2)} cm² hidden`;
}));

await check('garments: Zevachim 64b: where the app hides the right hand of the Kohen in white for the hand that holds the bird, the cuff stays open and keeps its place', () => everyFile(async (kind, tier, what) => {
  if (kind !== LAVAN) return '';
  const person = await load(kind, tier);
  const { faces, part: { still, at, bone, index } } = person.worn.sleeveR;
  // The edge of the right cuff: the last 5 mm of the sleeve.
  const sleeve = [...new Set([...faces].flatMap((t) => [index[t], index[t + 1], index[t + 2]]))];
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
  assert.ok(left > 0.98, `${what}: the cuff closes to ${(left * 100).toFixed(0)} % of its width`);
  // The hand starts where the arm ends (Klei HaMikdash 8:17), and the hand that the app draws begins further up in the cuff than its edge.
  assert.ok(last > -0.012 && last < 0.012, `${what}: the cuff ends ${mm(last)} mm beyond the wrist`);
  return `${(left * 100).toFixed(0)} % of ${mm(open)} mm, ${mm(last)} mm beyond the wrist`;
}));

/**
 * How much of a man, in cm² for each view, is open to what stands behind him although his garments are there: only inner sides are in line, and the app does not
 * draw those. `low` and `high` bound the height of the place, and the nearest inner side is one of `cloth`. It looks from 36 sides, level and from 12 and 30 degrees above.
 */
const openPlaces = (worn, cloth, low, high) => {
  const N = 460, SIZE = 0.8, middle = (low + high) / 2, views = [];
  const shapes = Object.entries(worn).flatMap(([name, { part, faces }]) => trianglesOf(part, faces).map((t) => ({ counts: cloth.includes(name), tri: [t.a, t.b, t.c].map((v) => v.setY(v.y - middle)) })));
  for (const up of [0, 12, 30]) for (let turn = 0; turn < 360; turn += 10) {
    const view = new THREE.Matrix4().lookAt(new THREE.Vector3().setFromSphericalCoords(1, ((90 - up) * Math.PI) / 180, (turn * Math.PI) / 180), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)).invert();
    // For each place: 1 if an outer side is in line, and the height of the nearest inner side.
    const drawn = new Uint8Array(N * N), near = new Float32Array(N * N).fill(-Infinity), height = new Float32Array(N * N).fill(Infinity), p = new THREE.Vector3();
    for (const { tri, counts } of shapes) {
      const [a, b, c] = tri.map((v) => { p.copy(v).applyMatrix4(view); return [(p.x / SIZE + 0.5) * N, (p.y / SIZE + 0.5) * N, p.z, v.y + middle]; });
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if (!area) continue;
      for (let j = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); j < Math.min(N, Math.max(a[1], b[1], c[1])); j++) for (let i = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); i < Math.min(N, Math.max(a[0], b[0], c[0])); i++) {
        const [x, y] = [i + 0.5 - a[0], j + 0.5 - a[1]], u = (x * (c[1] - a[1]) - (c[0] - a[0]) * y) / area, v = ((b[0] - a[0]) * y - x * (b[1] - a[1])) / area;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const at = j * N + i, depth = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]);
        if (area > 0) drawn[at] = 1; else if (depth > near[at]) { near[at] = depth; height[at] = counts ? a[3] + u * (b[3] - a[3]) + v * (c[3] - a[3]) : Infinity; }
      }
    }
    let open = 0;
    for (let at = 0; at < N * N; at++) if (!drawn[at] && height[at] > low && height[at] < high) open++;
    views.push(open * (SIZE / N) ** 2 * 1e4);
  }
  return { most: Math.max(...views), mean: views.reduce((sum, x) => sum + x, 0) / views.length };
};

/** Where one could look through each man: the place, the garments whose inner side counts, its height, and how many cm² may be open at most and on average. */
const OPEN = {
  [GADOL]: [
    // The slits of the Me'il stay open (Klei HaMikdash 9:3), so a sliver beside the arm and one beside each edge of the hem are left from a few sides.
    ['at the waist', ['gown', 'meil', 'apron', 'panel', 'strap', 'cheshev', 'sleeveL', 'sleeveR'], 1.1, 1.2, 2.5, 0.35],
    ['in the slits above the hem of the Me\'il', ['gown', 'meil', 'apron'], 0.38, 0.62, 9.5, 1.3],
    ['behind the Choshen', ['choshen', 'meil'], 1.2, 1.4, 9.5, 0.8],
  ],
  [LAVAN]: [['along the Avnet', ['gown', 'belt', 'sleeveL', 'sleeveR'], 0.95, 1.2, 0.8, 0.15]],
};
await check('garments: one does not see through a man: at the waist, in the slits of the Me\'il, behind the Choshen and along the Avnet', () => everyFile(async (kind, tier, what) => {
  const { worn } = await personOf(kind, tier), notes = [], wrong = [];
  for (const [place, cloth, low, high, limit, middling] of OPEN[kind]) {
    const { most, mean } = openPlaces(worn, cloth, low, high), note = `${place} at most ${most.toFixed(1)} cm², ${mean.toFixed(2)} cm² on average`;
    notes.push(note);
    if (most > limit || mean > middling) wrong.push(note);
  }
  assert.ok(!wrong.length, `${what}: ${wrong.join(', ')}`);
  return notes.join(', ');
}));


await check('garments: the cloth of each cuff and hem covers its own lining', () => everyFile(async (kind, tier, what) => {
  const { worn } = await personOf(kind, tier);
  const near = ({ part: { index, still } }) => (t, s) => { for (const i of [0, 1, 2]) for (const k of [0, 1, 2]) if ([0, 1, 2].every((axis) => Math.abs(still[index[t + i] * 3 + axis] - still[index[s + k] * 3 + axis]) < 1e-4)) return true; return false; };
  for (const name of ['sleeveL', 'sleeveR', 'gown', 'meil', 'apron']) if (worn[name]) { const { n } = cutter(worn[name], worn[name], near(worn[name]))(); assert.equal(n, 0, `${what}: ${name} cuts itself in ${n} places`); }
}));

// ---------------------------------------------------------------------------
console.log('5. Movement');

let moved = null;
/** The four files in every pose, measured once at the same time. */
const movements = () => (moved ??= Promise.all([GADOL, LAVAN].flatMap((kind) => TIERS.map(async (tier) => {
  const shares = kind === GADOL ? 3 : 1, parts = await Promise.all(Array.from({ length: shares }, (_, share) => inThread({ task: 'movement', kind, tier, share, shares })));
  const loose = {};
  for (const part of parts) for (const [name, one] of Object.entries(part.loose)) if (one.far > (loose[name]?.far ?? 0)) loose[name] = one;
  return { what: `${kind} ${tier}`, pairs: parts[0].pairs, moments: parts.reduce((sum, part) => sum + part.moments, 0), found: parts.flatMap((part) => part.found), loose, through: parts.map((part) => part.through) };
}))));
const isHand = ({ a, b }) => /^hand/.test(a) || /^hand/.test(b);
const crossings = async (wanted) => {
  const all = await movements();
  const wrong = all.flatMap(({ what, found }) => found.filter(wanted).map(({ a, b, n, pose, where }) => `${what}, ${pose}: ${a} and ${b} cut each other in ${n} pairs of triangles, at ${where}`));
  for (const { what, moments } of all) assert.equal(moments, MOMENTS, `${what}: ${moments} frames`);
  assert.ok(!wrong.length, wrong.join('\n'));
  return `0 crossings in ${all.map(({ what, pairs }) => `${pairs} pairs of pieces of ${what}`).join(', ')}, at rest and in ${MOMENTS - 1} frames, ${FPS} in a second`;
};

await check('movement: no triangle of a hand or its wrist cuts the sleeve, the cuff or any garment, at rest and in every pose', () => crossings(isHand));

await check('movement: no triangle of a garment cuts another garment, at rest, walking at 0.7 and 1.3 m/s, blessing, carrying, pressing down and bent by 0.9', () => crossings((pair) => !isHand(pair)));

await check('movement: what is fastened stays fastened in every pose', async () => {
  const wrong = [];
  let [most, where] = [0, ''];
  for (const { what, loose } of await movements()) for (const [name, { far, pose }] of Object.entries(loose)) { if (far > most) [most, where] = [far, ` (${name}, ${what}, ${pose})`]; if (far > TIGHT) wrong.push(`${what}, ${pose}: ${name}: ${(far * 1000).toFixed(2)} mm`); }
  assert.ok(!wrong.length, wrong.join('\n'));
  return `at most ${(most * 1000).toFixed(3)} mm${where}`;
});

await check("movement: Klei HaMikdash 9:3: the slits of the Me'il are open on both sides, and from beside him one sees the Kesones in them and never through him, in every pose", async () => {
  const notes = [], wrong = [];
  for (const tier of TIERS) {
    const { worn } = await personOf(GADOL, tier), slits = slitsOf(worn.meil);
    assert.equal(slits.length, 4);
    // A slit that is sewn up has no edges. Then nothing would be measured here.
    for (const { side, high, part, faces } of slits) {
      const area = [...faces].reduce((sum, t) => sum + normalAt(part.still, ...[0, 1, 2].map((k) => part.index[t + k] * 3))[3], 0) * 1e4;
      assert.ok(area > (high ? 15 : 40), `${tier}: the ${side > 0 ? 'left' : 'right'} slit ${high ? 'above' : 'below'} the Cheshev is only ${area.toFixed(1)} cm² large`);
    }
  }
  for (const { what, through } of (await movements()).filter(({ what }) => what.startsWith(GADOL))) {
    const views = through.reduce((sum, one) => sum + one.views, 0);
    assert.ok(views > 5000, `${what}: only ${views} views`);
    for (const { open, long, where } of through) if (open) wrong.push(`${what}, ${where}: ${open.toFixed(2)} cm², ${long} mm long`);
    notes.push(`${what}: 0 mm in ${views} views`);
  }
  assert.ok(!wrong.length, wrong.join('\n'));
  return `${notes.join('; ')}, up to 20 degrees to his face and his back and 15 degrees up and down`;
});

await check('movement: the raycaster of three.js from beside him, blessing, carrying, walking, bent and at the oath before Yom Kippur in all seven eras: each ray into a slit meets a garment on that side', async () => {
  const notes = [], wrong = [];
  for (const [quality, seen] of await Promise.all(['high', 'ultra'].map(async (quality) => [quality, await inThread({ task: 'besideHim', quality })]))) {
    const rays = (wanted) => seen.filter(({ pose }) => wanted.test(pose)).reduce((sum, one) => sum + one.rays, 0);
    for (const pose of [/^blessing/, /^carrying/, /^bent/, ...ERAS.map((era) => new RegExp(`oath, era ${era}$`))]) assert.ok(rays(pose) > 500, `quality ${quality}, ${pose}: only ${rays(pose)} rays go into a slit`);
    for (const { pose, side, rays: all, missing, long } of seen) if (missing) wrong.push(`quality ${quality}, ${pose}, ${side} side: ${missing} of ${all} rays go through him, ${long} mm long`);
    const met = {};
    for (const one of seen) for (const [name, n] of Object.entries(one.met)) met[name] = (met[name] ?? 0) + n;
    notes.push(`quality ${quality}: 0 of ${rays(/./)} rays go through him, ${rays(/oath/)} of them at the oath (${Object.entries(met).map(([name, n]) => `${name} ${n}`).join(', ')})`);
  }
  assert.ok(!wrong.length, wrong.join('\n'));
  return notes.join('; ');
});

await check('movement: Zevachim 64b: in the scenes of Melikah of all seven eras neither the hidden wrist nor the drawn hand cuts the sleeve or the robe, and the bird touches no garment', async () => {
  const notes = [], wrong = [];
  for (const [quality, { found, samples, inside }] of await Promise.all(['high', 'ultra'].map(async (quality) => [quality, await inThread({ task: 'melikah', quality })]))) {
    assert.ok(samples >= 80, `${quality}: only ${samples} samples`);
    for (const [name, { n, era }] of Object.entries(found)) wrong.push(`quality ${quality}, ${era}: ${name} cut each other in ${n} pairs of triangles`);
    if (inside < 0.012) wrong.push(`quality ${quality}: the drawn hand begins ${mm(inside)} mm above the wrist, and the cuff ends there`);
    notes.push(`quality ${quality}: 0 in ${samples} samples, the drawn hand begins ${mm(inside)} mm up the arm`);
  }
  assert.ok(!wrong.length, wrong.join('\n'));
  return notes.join('; ');
});

await check('movement: the measures see what they are for: a cuff that is pushed 15 mm forward, a bell that hangs 0.1 mm lower, two edges that cross, a cut that only begins in a seam, and a slit with nothing behind it', async () => {
  const person = await load(GADOL, 'lite'), { worn } = person;
  const shift = ({ part }, faces, by) => { for (const i of new Set([...faces].flatMap((t) => [0, 1, 2].map((k) => part.index[t + k])))) for (let axis = 0; axis < 3; axis++) part.at[i * 3 + axis] += by[axis]; };
  const look = cutter(worn.sleeveL, worn.handL), bell = { part: worn.beads.part, faces: worn.beads.pieces[0].faces };
  assert.equal(look().n, 0);
  shift(worn.sleeveL, worn.sleeveL.faces, [0, 0, 0.015]);
  assert.ok(look().n > 0, 'a hand in the cloth of the cuff is not seen');
  // The bell goes down until it only just comes off the hem, and then 0.1 mm more. That alone has to be seen.
  let down = 0;
  const lower = (to) => { shift(worn.beads, bell.faces, [0, down - to, 0]); down = to; return distance(bell, worn.meil); };
  assert.equal(lower(0), 0);
  let [held, free] = [0, 0];
  while (lower(free += 5e-4) === 0) { held = free; assert.ok(free < 0.05, 'the bell never comes off the hem'); }
  while (free - held > 1e-6) { const middle = (held + free) / 2; if (lower(middle) === 0) held = middle; else free = middle; }
  const far = lower(free + 1e-4);
  assert.ok(far > TIGHT && far < 1.5e-4, `a bell 0.1 mm off the hem is measured at ${(far * 1000).toFixed(3)} mm`);
  const flat = (...corners) => ({ part: { at: Float64Array.from(corners.flat()), index: [0, 1, 2] }, faces: [0] });
  const floor = flat([0, 0, 0], [1, 0, 0], [0, 0, 1]);
  assert.equal(cutter(floor, flat([0.2, -0.1, 0.2], [0.2, 0.1, 0.2], [0.3, 0.1, 0.2]))().n, 1);
  assert.equal(cutter(floor, flat([0.2, 1e-5, 0.2], [0.2, 0.1, 0.2], [0.3, 0.1, 0.2]))().n, 0);
  assert.ok(Math.abs(distance(floor, flat([0.2, 0.003, 0.2], [0.2, 0.1, 0.2], [0.3, 0.1, 0.2])) - 0.003) < 1e-9);
  // The two cut each other from x = 0.2 to 0.3. A seam that ends in between hides nothing, and one that holds the whole cut does.
  const [ground, wall] = [flat([0, 0, 0], [1, 0, 0], [0, 0, 1]), flat([0.1, -0.1, 0.2], [0.4, -0.1, 0.2], [0.25, 0.1, 0.2])];
  for (const { part } of [ground, wall]) part.still = part.at;
  for (const [end, n] of [[0.1, 1], [0.25, 1], [0.35, 0]]) assert.equal(cutter(ground, wall, null, ([x]) => x < end)().n, n, `a seam up to ${end}`);
  // Without the Kesones one looks through him.
  const bare = Object.entries((await load(GADOL, 'lite')).worn).filter(([name]) => !/^(?:gown|hand|sleeve)/.test(name)), slit = slitsOf(worn.meil).find(({ side, high }) => high && side > 0);
  const { rays, missing } = raysThrough(bare.map(([name, { part, faces }]) => ({ name, part, faces, side: THREE.FrontSide })), slit), { open } = throughSlit(Object.fromEntries(bare), slit, 90, 0);
  assert.ok(missing > rays / 2 && open > 10, `without the Kesones ${missing} of ${rays} rays go through him, and ${open.toFixed(1)} cm² are open`);
  return `the bell comes off the hem ${mm(free)} mm down, and 0.1 mm lower it is measured at ${(far * 1000).toFixed(3)} mm; without the Kesones ${missing} of ${rays} rays go through a slit`;
});

// ---------------------------------------------------------------------------
console.log('6. Engine');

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
