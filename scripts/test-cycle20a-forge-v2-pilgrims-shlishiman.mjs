/**
 * Regression suite of Cycle 20A: the second sculpts of the Oleh Regel, of the woman who goes up with him, and of the man of our time in his Yom Tov suit
 * (`author-forge-v2-batch2a-pilgrims-shlishiman.mjs`).
 *
 *   1. Files: licence, budgets, packed and indexed geometry, the names that the app looks for, and vertex buffers.
 *   2. Skeleton: the same twenty bones as every other person, whole and finite weights, soles on y = 0, the face to +Z.
 *   3. Baked pictures: relief, shade, roughness and colour that come from a sculpt, no two faces on one place of the picture, and more of the picture for
 *      the head and what covers it than for the clothes.
 *   4. Dress: four tzitzis at four corners and no other fringe, a woman who is covered to the wrists and to the ground, whose gown nowhere grows narrower
 *      below the chest, and of whom one sees no skin from the pavement. What is fastened touches, and one sees through nobody.
 *   5. Movement: no triangle of a hand, a leg or a garment cuts a triangle of another garment in any frame, 60 in a second, while they stand, walk, bow,
 *      bless, carry, bend and lean, on level ground and on slopes that turn under them, and in the shoes and socks that the app puts on them.
 *   6. Road and view from below: on the treads of the real road beside the Temple, in the three sizes of the amah and on both grids of the ground, no edge of a
 *      robe is drawn out by more than 1.35, and an eye 25 mm above the pavement sees no skin under the hem of the woman. Looking up by 30 degrees one sees through
 *      no tunic, sleeve or trousers.
 *   7. The app: each dye stays on its own cloth, and the WebGPU bridge takes all three without a fallback.
 *
 *   node scripts/test-cycle20a-forge-v2-pilgrims-shlishiman.mjs [words of a check] [--models=another folder with lite/ and hd/] [--masters=folder]
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { availableParallelism } from 'node:os';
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
const [MAN, WOMAN, SHLISHI] = ['pilgrim_man', 'pilgrim_woman', 'shlishi_man'];
const PEOPLE = option('people', [MAN, WOMAN, SHLISHI].join()).split(',');
const TIERS = ['lite', 'hd'], FILES = ['master', ...TIERS];
const PARTS = { [MAN]: ['cloth', 'eyes', 'hair', 'mantle', 'skin', 'trim'], [WOMAN]: ['cloth', 'eyes', 'mantle', 'scarf', 'skin', 'stocking'], [SHLISHI]: ['cloth', 'eyes', 'hair', 'shirt', 'skin', 'trousers'] };
const BUDGET = { lite: { tris: 5500, bytes: 250e3 }, hd: { tris: 11500, bytes: 1100e3 } };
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
  if (part === 'skin') return y > 1.35 ? (wide > 0.1 ? 'head' : 'ears') : y > 0.5 ? `hand${side}` : `leg${side}`;
  // The app puts socks on a man in trousers, and they are a `stocking` too.
  if (part === 'stocking') return kind === WOMAN ? `leg${side}` : `sock${side}`;
  if (part === 'mantle') return y > 1.6 ? 'hat' : kind === MAN ? 'tallis' : 'shawl';
  if (part === 'cloth' && Math.abs(x) > 0.1 && high > 0.3 && wide < 0.3) return `sleeve${side}`;
  if (part === 'cloth' && Math.abs(x) > 0.1 && y < 1) return `wristband${side}`;
  if (part === 'cloth') return kind === SHLISHI ? 'jacket' : y < 0.6 && high < 0.7 ? 'inlay' : 'gown';
  if (part === 'trim') return wide > 0.3 ? 'belt' : high < 0.1 ? 'knot' : y + high / 2 > 1 ? 'ends' : 'tzitzis';
  if (part === 'shirt') return y > 1.64 ? 'kippah' : Math.abs(x) > 0.2 ? `cuff${side}` : y < 0.86 ? 'tzitzis' : 'shirt';
  return part;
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
    /** How tall this person is against one of 1.75 m, whose measures the places below are given in. */
    this.joint = Object.fromEntries(Object.entries(this.bones).map(([name, bone]) => [name, bone.getWorldPosition(new THREE.Vector3())]));
    this.large = this.joint.head.y / 1.552;
  }

  /** Puts every vertex where the bones carry it now. */
  pose() {
    this.scene.updateMatrixWorld(true);
    this.moment = (this.moment ?? 0) + 1;
    const m = new THREE.Matrix4();
    for (const part of Object.values(this.parts)) {
      const { mesh, n, rest, at, joints, weights } = part;
      part.moment = this.moment;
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

  /**
   * All that a person is and wears, by name: `{ part, faces, pieces }`. A name can stand for some pieces, such as the four tzitzis. Each hand is
   * whole: the palm, the fingers, and the wrist up to where the skin ends inside the sleeve.
   */
  get worn() {
    if (this.ownWorn) return this.ownWorn;
    const all = {};
    for (const [name, part] of Object.entries(this.parts)) for (const piece of this.pieces(name)) (all[nameOf(this.kind, name, { middle: piece.middle.clone().divideScalar(this.large), size: piece.size.clone().divideScalar(this.large) })] ??= { part, pieces: [] }).pieces.push(piece);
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
/** The boxes of a piece as it stands now. They are made once for each pose, for a piece is compared with many others. */
const boxesNow = (one) => {
  if (one.boxed !== one.part.moment || !one.boxes) { one.boxes ??= new Float64Array(one.faces.length * 6); one.around = boxesOf(one.part, one.faces, one.boxes); one.boxed = one.part.moment; }
  return one;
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
  const CELL = 0.02, cell = (x) => Math.floor(x / CELL);
  return () => {
    const [{ boxes: a, around: ra }, { boxes: b, around: rb }] = [boxesNow(one), boxesNow(other)];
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


// ---------------------------------------------------------------------------
// What an eye meets
// ---------------------------------------------------------------------------

/**
 * What one sees who looks at a person as he stands now, from the side `turn` and from `rise` above the horizon (below it, if `rise` is negative): a
 * picture with `STEP` metres to a point. For each point: the name of what lies nearest, whether it turns its back, and what the app shows there. The app
 * draws front faces only, so where the nearest face turns its back one looks through it to the next front.
 */
const lookFrom = (person, turn, rise, { STEP = 0.004, only = null } = {}) => {
  const to = [Math.sin(turn) * Math.cos(rise), Math.sin(rise), Math.cos(turn) * Math.cos(rise)], right = [Math.cos(turn), 0, -Math.sin(turn)];
  const up = [to[1] * right[2] - to[2] * right[1], to[2] * right[0] - to[0] * right[2], to[0] * right[1] - to[1] * right[0]];
  const names = Object.keys(person.worn).filter((name) => !only || only.includes(name)), flat = new Map();
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const part of Object.values(person.parts)) {
    const p = new Float64Array(part.n * 3);
    for (let i = 0; i < part.n * 3; i += 3) {
      const [x, y, z] = [part.at[i], part.at[i + 1], part.at[i + 2]];
      p[i] = x * right[0] + z * right[2]; p[i + 1] = x * up[0] + y * up[1] + z * up[2]; p[i + 2] = x * to[0] + y * to[1] + z * to[2];
      x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]);
    }
    flat.set(part, p);
  }
  const W = Math.ceil((x1 - x0) / STEP) + 3, H = Math.ceil((y1 - y0) / STEP) + 3;
  const depth = new Float64Array(W * H).fill(-Infinity), first = new Int32Array(W * H).fill(-1), back = new Uint8Array(W * H), front = new Float64Array(W * H).fill(-Infinity), shown = new Int32Array(W * H).fill(-1), face = new Int32Array(W * H).fill(-1);
  names.forEach((name, id) => {
    const { part, faces } = person.worn[name], p = flat.get(part);
    for (const t of faces) {
      const [a, b, c] = [0, 1, 2].map((k) => part.index[t + k] * 3);
      const [ax, ay, bx, by, cx, cy] = [(p[a] - x0) / STEP + 1, (p[a + 1] - y0) / STEP + 1, (p[b] - x0) / STEP + 1, (p[b + 1] - y0) / STEP + 1, (p[c] - x0) / STEP + 1, (p[c + 1] - y0) / STEP + 1];
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(area) < 1e-9) continue;
      for (let y = Math.ceil(Math.min(ay, by, cy)); y <= Math.max(ay, by, cy); y++) for (let x = Math.ceil(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x++) {
        const v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area, w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area;
        if (v < 0 || w < 0 || v + w > 1) continue;
        const at = y * W + x, d = p[a + 2] + v * (p[b + 2] - p[a + 2]) + w * (p[c + 2] - p[a + 2]);
        // Two sides of one cloth can end in one edge. There the side that looks at the eye is the one that is drawn.
        if (d > depth[at] + (area > 0 ? -2e-4 : 2e-4)) { depth[at] = d; first[at] = id; back[at] = area > 0 ? 0 : 1; }
        if (area > 0 && d > front[at]) { front[at] = d; shown[at] = id; face[at] = t; }
      }
    }
  });
  const place = (i) => { const [x, y, d] = [((i % W) - 1) * STEP + x0, (Math.floor(i / W) - 1) * STEP + y0, depth[i]]; return [0, 1, 2].map((k) => right[k] * x + up[k] * y + to[k] * d); };
  return { W, H, STEP, names, first, back, shown, face, front, depth, place };
};
/** The sides from which one looks: 24 round the person, from below the knee to above the head. */
const SIDES = Array.from({ length: 24 }, (_, k) => (k * Math.PI) / 12), RISES = [-0.35, -0.12, 0, 0.3, 0.8];
/**
 * Where one looks through a person: the nearest face turns its back, for a whole square of 3 by 3 points. For each piece of clothing the largest area in cm²
 * that is open from one side.
 */
const openings = (person, rises = RISES, STEP = 0.004) => {
  const most = {};
  for (const rise of rises) for (const turn of SIDES) {
    const { W, H, names, first, back, shown, front, depth, place } = lookFrom(person, turn, rise, { STEP }), own = {};
    // The lining of a coat lies a few millimetres inside it, and in lite its back may come through between two corners. A back is not drawn: one still sees the cloth of that coat.
    for (let i = 0; i < W * H; i++) if (back[i] && shown[i] === first[i] && front[i] > depth[i] - 0.006) back[i] = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      let all = back[i];
      for (let v = -1; v <= 1 && all; v++) for (let u = -1; u <= 1 && all; u++) all = back[i + v * W + u];
      if (!all) continue;
      const of = (own[names[first[i]]] ??= { area: 0, at: place(i) });
      of.area += STEP * STEP * 1e4;
    }
    for (const [name, { area, at }] of Object.entries(own)) if (area > (most[name]?.area ?? 0)) most[name] = { area, at, turn: Math.round((turn * 180) / Math.PI), rise };
  }
  return most;
};

/**
 * The outline of a gown: at each 2 cm of height, from under the arms to the hem, how far it is round (a line drawn tight round it) and how wide it is from the
 * front. The heights are those of one who is 1.75 m tall.
 */
const silhouette = (person, piece = person.worn.gown) => {
  const { part, faces } = piece, L = person.large, rings = [];
  const ring = (y) => {
    const at = [];
    for (const t of faces) for (let k = 0; k < 3; k++) {
      const [a, b] = [part.index[t + k] * 3, part.index[t + ((k + 1) % 3)] * 3], [p, q] = [part.still[a + 1] / L - y, part.still[b + 1] / L - y];
      if (p >= 0 === q >= 0) continue;
      const s = p / (p - q);
      at.push([0, 2].map((axis) => (part.still[a + axis] + s * (part.still[b + axis] - part.still[a + axis])) / L));
    }
    at.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (list) => { const hull = []; for (const p of list) { while (hull.length > 1 && (hull.at(-1)[0] - hull.at(-2)[0]) * (p[1] - hull.at(-2)[1]) - (hull.at(-1)[1] - hull.at(-2)[1]) * (p[0] - hull.at(-2)[0]) <= 0) hull.pop(); hull.push(p); } return hull.slice(0, -1); };
    const hull = [...half(at), ...half([...at].reverse())], xs = at.map((p) => p[0]);
    return { y, girth: hull.reduce((sum, p, i) => sum + Math.hypot(p[0] - hull[(i + 1) % hull.length][0], p[1] - hull[(i + 1) % hull.length][1]), 0), wide: Math.max(...xs) - Math.min(...xs) };
  };
  for (let y = 1.3; y > 0.05; y -= 0.02) rings.push(ring(y));
  let hem = -Infinity;
  // The lowest corner of the hem on each of twelve sides, and of these the highest.
  const low = new Float64Array(12).fill(Infinity);
  for (const t of faces) for (let k = 0; k < 3; k++) { const i = part.index[t + k] * 3, side = Math.floor(((Math.atan2(part.still[i], part.still[i + 2]) / (2 * Math.PI)) * 12 + 12.5) % 12); low[side] = Math.min(low[side], part.still[i + 1]); }
  hem = Math.max(...low);
  return { rings, hem, girths: { bust: ring(1.29).girth, waist: ring(1.08).girth, hips: ring(0.9).girth, foot: ring(0.06).girth } };
};
/** Corners of a piece at rest, for one who is 1.75 m tall. */
const cornersOf = (person, { part, faces }) => [...new Set(Array.from(faces, (t) => [0, 1, 2].map((k) => part.index[t + k])).flat())].map((i) => new THREE.Vector3().fromArray(part.still, i * 3).divideScalar(person.large));

/**
 * The hem of a cloth, before and behind: how low it reaches at each 3 mm from right to left. A smooth hem goes down once and up once. Where it rises by more
 * than 4 mm and falls again there is a gap, as between the threads of a fringe, or a cord. Such places are the `falls`.
 */
const hemOf = (person, { part, faces }) => {
  const falls = [], L = person.large, low = Math.min(...Array.from(faces, (t) => Math.min(...[0, 1, 2].map((k) => part.still[part.index[t + k] * 3 + 1])))) / L;
  let panels = 0;
  for (const side of [1, -1]) {
    const line = new Map();
    for (const t of faces) {
      if (side * [0, 1, 2].reduce((sum, k) => sum + part.still[part.index[t + k] * 3 + 2], 0) <= 0) continue;
      for (let k = 0; k < 3; k++) {
        const [p, q] = [k, (k + 1) % 3].map((c) => part.index[t + c] * 3).map((i) => [part.still[i] / L / 0.003, part.still[i + 1] / L]), [a, b] = p[0] < q[0] ? [p, q] : [q, p];
        for (let x = Math.ceil(a[0]); x <= b[0]; x++) { const y = a[1] + (b[0] > a[0] ? (x - a[0]) / (b[0] - a[0]) : 0) * (b[1] - a[1]); if (!(line.get(x) < y)) line.set(x, y); }
      }
    }
    const runs = [];
    for (const x of [...line.keys()].sort((a, b) => a - b)) { if (line.get(x) > low + 0.1) continue; if (runs.length && x - runs.at(-1).at(-1) < 3) runs.at(-1).push(x); else runs.push([x]); }
    for (const run of runs) {
      if (run.length < 6) continue;
      panels++;
      let [up, top, bottom] = [false, -Infinity, Infinity];
      for (const x of run) {
        const y = line.get(x);
        if (!up) { bottom = Math.min(bottom, y); if (y > bottom + 0.004) { up = true; top = y; } } else if (y > top) top = y; else if (y < top - 0.004) { falls.push(run.map((at) => mm(line.get(at))).join(' ')); break; }
      }
    }
  }
  return { panels, falls };
};

/**
 * The two layers of a robe, which are one piece of the mesh: its lining, and the cloth itself. The lining is all that one comes to from its tip, the only corner of the robe between the legs, over faces that look inward.
 * It ends in the edge of the hem and nowhere else. `look` counts the faces of the lining that cut the cloth. Along the hem the two share corners: there a cut counts if it goes on for more than 1 mm from what they share.
 */
const layersOf = (person) => {
  const { part, faces } = person.worn.gown, { still, index } = part, L = person.large, at = new Map(), corner = (i) => [0, 1, 2].map((k) => still[i * 3 + k]), key = (i) => corner(i).map((x) => Math.round(x * 1e5)).join();
  const corners = new Map(Array.from(faces, (t) => [t, [0, 1, 2].map((k) => key(index[t + k]))]));
  for (const [t, names] of corners) for (const name of names) at.set(name, [...(at.get(name) ?? []), t]);
  const middle = [...at.keys()].filter((name) => { const [x, y, z] = name.split(',').map((v) => v / 1e5 / L); return Math.hypot(x, z) < 0.02 && y < 0.95; });
  assert.equal(middle.length, 1, `${middle.length} corners of the robe lie in its middle`);
  const inward = (t) => { const [a, b, c] = [0, 1, 2].map((k) => index[t + k] * 3), n = normalAt(still, a, b, c), [x, z] = [0, 2].map((k) => (still[a + k] + still[b + k] + still[c + k]) / 3); return n[0] * x + n[2] * z < 0 || corners.get(t).includes(middle[0]); };
  const lining = new Set(), todo = [...at.get(middle[0])];
  while (todo.length) { const t = todo.pop(); if (lining.has(t) || !inward(t)) continue; lining.add(t); for (const name of corners.get(t)) todo.push(...at.get(name)); }
  const edges = new Map();
  for (const t of lining) for (let k = 0; k < 3; k++) { const two = [index[t + k], index[t + ((k + 1) % 3)]], name = two.map(key).sort().join('/'); edges.set(name, { n: (edges.get(name)?.n ?? 0) + 1, two }); }
  const open = [...edges.values()].filter(({ n }) => n !== 2), high = open.filter(({ two }) => two.some((i) => still[i * 3 + 1] > 0.1 * L));
  assert.ok(open.length > 20 && !high.length, `the lining is open at ${high.length} edges above the hem`);
  const [inner, outer] = [[...lining], Array.from(faces).filter((t) => !lining.has(t))].map((list) => ({ part, faces: Uint32Array.from(list) })), edge = new THREE.Line3(), near = new THREE.Vector3(), spot = new THREE.Vector3();
  const sewn = (t, s) => {
    const own = corners.get(t), shared = [0, 1, 2].filter((k) => own.includes(corners.get(s)[k])).map((k) => new THREE.Vector3(...corner(index[s + k])));
    if (!shared.length) return false;
    edge.set(shared[0], shared.at(-1));
    return lineOfCut(part, t, part, s).every((p) => edge.closestPointToPoint(spot.set(...p), true, near).distanceTo(spot) < 1e-3);
  };
  return { lining: inner, cloth: outer, look: cutter(inner, outer, sewn) };
};
/** At how many points the back of the lining lies outside the robe, for one who looks level at the robe alone, between the hem and the hips. `ground` is how high he stands. The app draws no backs, but there the lining comes through the cloth. */
const throughRobe = (person, { sides = SIDES, ground = 0, size = 1 } = {}) => {
  const L = person.large * size;
  let [n, seen, at] = [0, 0, null];
  for (const turn of sides) {
    const { W, H, first, back, place } = lookFrom(person, turn, 0, { only: ['gown'], STEP: 0.003 });
    for (let y = 0; y < H; y++) {
      let i = y * W, end = i + W;
      while (i < end && first[i] < 0) i++;
      // One row of the picture is one height.
      const high = i < end ? place(i)[1] - ground : 0;
      if (high < 0.1 * L || high > 0.8 * L) continue;
      for (; i < end; i++) if (first[i] >= 0) { seen++; if (back[i]) { n++; at ??= place(i); } }
    }
  }
  assert.ok(seen > 4e3 * sides.length, `${seen} points`);
  return { n, at, seen };
};
/** Which piece is fastened to which. Every single piece of the first name touches the second. */
const FASTENED = {
  [MAN]: [['tzitzis', 'tallis'], ['tallis', 'gown'], ['inlay', 'gown'], ['knot', 'belt'], ['ends', 'knot'], ['belt', 'gown'], ['hat', 'head']],
  [WOMAN]: [['scarf', 'head'], ['shawl', 'scarf'], ['inlay', 'gown'], ['wristbandL', 'handL'], ['wristbandR', 'handR'], ['sleeveL', 'wristbandL'], ['sleeveR', 'wristbandR']],
  [SHLISHI]: [['tzitzis', 'trousers'], ['kippah', 'hair']],
};
/** These sit on the skull and turn with it, so none of them moves against another. */
const ON_HEAD = ['hat', 'kippah', 'scarf', 'hair', 'head', 'ears', 'eyes'];
/**
 * The seams, where one thing goes into another by design, as places on the cloth at rest, for one who is 1.75 m tall: the neck comes out of the collar,
 * the sleeve out of the armhole, a cord out of the hem or the waist that holds it, and the lining out of the turned hem. The wrist of the woman is covered
 * by a tight inner sleeve. The hand comes out of its end, and the wide sleeve closes on it above that. All else that cuts is wrong, also in a triangle
 * that ends in the seam.
 */
const [COLLAR, SHOULDER, ARMHOLE, WAIST, HEM] = [([, y]) => y > 1.44, ([x, y]) => y > 1.4 && Math.abs(x) > 0.06, ([, y]) => y > 1.185, ([, y]) => y > 0.862, ([, y]) => y < 0.1];
const seamOf = (person, ...pair) => {
  const has = (wanted) => pair.some((name) => wanted.test(name)), { large } = person;
  const seam = (at) => (p) => at(p.map((x) => x / large));
  const nearWrist = (far) => { const wrist = person.joint[`hand${/wristband(.)/.exec(pair.join())[1]}`]; return (p) => wrist.distanceTo(new THREE.Vector3(...p)) / large < far; };
  if (has(/^sleeve/) && has(/^(?:gown|jacket)$/)) return seam(ARMHOLE);
  if (has(/^(?:head|hair)$/) && has(/^(?:gown|shirt|jacket|shawl|tallis)$/)) return seam(COLLAR);
  if (has(/^tzitzis$/) && has(/^trousers$/)) return seam(WAIST);
  if (has(/^inlay$/) && has(/^gown$/)) return seam(HEM);
  if (has(/^tallis$/) && has(/^gown$/)) return seam(SHOULDER);
  if (has(/^wristband/) && pair[0].at(-1) !== pair[1].at(-1)) return null;
  if (has(/^wristband/) && has(/^sleeve/)) return nearWrist(0.05);
  if (has(/^wristband/) && has(/^hand/)) {
    // Both lie in one surface, the skin of the wrist, and share the line where the cloth ends and the hand begins. Each of the two files its corners in its own steps,
    // so along that line, and nowhere else, they cut each other by a hair. The seam is that line, and 1.5 mm on either side of it.
    const [band, hand] = pair.map((name) => person.worn[name]).sort((a) => (a === person.worn[pair.find((name) => /^wristband/.test(name))] ? -1 : 1));
    const place = ({ part }, i) => new THREE.Vector3().fromArray(part.still, i * 3), cornersOf = ({ part, faces }) => [...new Set(Array.from(faces, (t) => [0, 1, 2].map((k) => part.index[t + k])).flat())];
    const palm = cornersOf(hand).map((i) => place(hand, i)), common = new Set(cornersOf(band).filter((i) => palm.some((q) => q.distanceTo(place(band, i)) < 4e-4)));
    const line = Array.from(band.faces, (t) => [0, 1, 2].map((k) => [band.part.index[t + k], band.part.index[t + ((k + 1) % 3)]])).flat().filter((two) => two.every((i) => common.has(i))).map((two) => new THREE.Line3(...two.map((i) => place(band, i))));
    assert.ok(line.length > 6, `${pair}: no common line`);
    const [at, near] = [new THREE.Vector3(), new THREE.Vector3()];
    return (p) => { at.set(...p); return line.some((edge) => edge.closestPointToPoint(at, true, near).distanceTo(at) < 0.0015); };
  }
  return null;
};

/**
 * What a person does: a name, the mode of the gait, the speed, how far he leans and bends, for how many fifteenths of a second, and how steep the ground is.
 * The clock runs on from one to the next, so the ways into and out of each pose are measured too. Each frame of a screen with 60 frames in a second is
 * measured, because two garments can cut each other in one frame alone. The slope turns under the feet, as for one who walks round a corner of the hill.
 */
const MOVES = [
  ['idle', 'idle', 0, 0, 0, 20], ['walk at 0.9 m/s', 'walk', 0.9, 0, 0, 45], ['walk at 1.3 m/s', 'walk', 1.3, 0, 0, 60], ['bow', 'prayer_bow', 0, 0, 0, 30], ['blessing', 'blessing', 0, 0, 0, 35],
  ['carry', 'avodah_hold', 0, 0, 0, 40], ['blessing after carry', 'blessing', 0, 0, 0, 25], ['semichah', 'semichah', 0, 0, 0, 25], ['bend 0.45', 'idle', 0, 0, 0.45, 20], ['bend 0.9', 'idle', 0, 0, 0.9, 35],
  ['bend 0.9 with a vessel', 'avodah_hold', 0, 0, 0.9, 30], ['bend 0.9 and lean 0.2', 'idle', 0, 0.2, 0.9, 25], ['lean 0.2', 'idle', 0, 0.2, 0, 20],
  ['slope of 1 in 6 that turns, 0.9 m/s', 'walk', 0.9, 0, 0, 90, 1 / 6], ['slope of 1 in 6 that turns, 1.3 m/s', 'walk', 1.3, 0, 0, 75, 1 / 6], ['standing on the slope', 'idle', 0, 0, 0, 45, 1 / 6],
];
const FPS = 60;
const MOMENTS = MOVES.reduce((sum, move) => sum + (move[5] * FPS) / 15, 1);
/** The app lets the feet of women roll by a tenth, because a gown to the ground hides them (`HERO_ROLL` in `sculptedHumanLoader.ts`). */
const ROLL = { [WOMAN]: 0.1 };

/**
 * Measures one file in every pose: each pair of pieces that cut each other, and how far what is fastened comes away. It runs in a thread of its own: thread
 * `share` of `shares` goes through all frames and measures its own ones.
 */
const movement = async ({ kind, tier, share, shares }) => {
  const { createHumanGait } = await import('../src/builders/humanRigGait.ts');
  const person = await load(kind, tier), { worn } = person;
  let [steep, round] = [0, 0];
  const gait = createHumanGait(person.scene, { phase: 3, roll: ROLL[kind], ground: (x, z) => steep * (z * Math.cos(round) + x * Math.sin(round)) });
  const together = FASTENED[kind].filter(([a, b]) => !seamOf(person, a, b));
  const names = Object.keys(worn).filter((name) => name !== 'eyes');
  const pairs = names.flatMap((a, i) => names.slice(i + 1).map((b) => [a, b])).filter(([a, b]) => !(ON_HEAD.includes(a) && ON_HEAD.includes(b)) && !together.some((two) => two.includes(a) && two.includes(b)))
    .map(([a, b]) => ({ a, b, look: cutter(worn[a], worn[b], null, seamOf(person, a, b)) }));
  if (worn.ends?.pieces.length === 2) { const [p, q] = worn.ends.pieces.map(({ faces }) => ({ part: worn.ends.part, faces })); pairs.push({ a: 'ends', b: 'ends', look: cutter(p, q) }); }
  // The lining of a robe is a part of it, so no pair of pieces tells whether it comes through the cloth.
  const layers = kind === SHLISHI ? null : layersOf(person), out = { n: 0, views: 0 };
  if (layers) pairs.push({ a: 'lining', b: 'gown', part: person.parts.cloth, look: layers.look });
  const [found, loose] = [{}, {}];
  let moments = 0;
  const measure = (pose) => {
    for (const { a, b, look, part = worn[a].part } of pairs) {
      const { n, face } = look();
      if (!n) continue;
      const of = (found[`${a} and ${b}`] ??= { a, b, n: 0, frames: 0, poses: {} });
      of.frames++; of.poses[pose.split(',')[0]] = Math.max(of.poses[pose.split(',')[0]] ?? 0, n);
      if (n > of.n) Object.assign(of, { n, pose, where: [0, 1, 2].map((k) => part.still[part.index[face] * 3 + k].toFixed(3)) });
    }
    moments++;
  };
  const hold = (pose) => { for (const [a, b] of FASTENED[kind]) if (worn[a] && worn[b]) for (const { faces } of worn[a].pieces) { const far = distance({ part: worn[a].part, faces }, worn[b]); if (far > (loose[`${a} from ${b}`]?.far ?? -1)) loose[`${a} from ${b}`] = { far, pose }; } };
  if (!share) { measure('rest'); hold('rest'); }
  let [clock, frame] = [0, 0];
  for (const [pose, mode, speed, lean, bend, long, slope = 0] of MOVES) {
    gait.posture(lean, bend);
    for (let i = 0; i < (long * FPS) / 15; i++) {
      steep += (slope - steep) * 0.1;
      round += slope ? 0.012 : 0;
      gait.update(clock += 1 / FPS, 1 / FPS, speed, mode);
      if (frame++ % shares !== share) continue;
      person.pose();
      measure(`${pose}, frame ${i + 1}`);
      if (i % 20 < shares) hold(`${pose}, frame ${i + 1}`);
      if (layers && (frame - 1) % 90 < shares) { const { n, at } = throughRobe(person); out.views += SIDES.length; if (n > out.n) Object.assign(out, { n, pose: `${pose}, frame ${i + 1}`, at }); }
    }
  }
  return { found: Object.values(found), loose, pairs: pairs.map(({ a, b }) => `${a}/${b}`), moments, out };
};

/** Goes through all moves and calls `visit` for each frame of this thread's share, with the pose and the height of the ground under a place. */
const throughMoves = async (person, { every, share, shares }, visit) => {
  const { createHumanGait } = await import('../src/builders/humanRigGait.ts');
  let [steep, round, clock, frame] = [0, 0, 0, 0];
  const ground = (x, z) => steep * (z * Math.cos(round) + x * Math.sin(round)), gait = createHumanGait(person.scene, { phase: 3, roll: ROLL[person.kind], ground });
  for (const [pose, mode, speed, lean, bend, long, slope = 0] of MOVES) {
    gait.posture(lean, bend);
    for (let i = 0; i < (long * FPS) / 15; i++) {
      steep += (slope - steep) * 0.1;
      round += slope ? 0.012 : 0;
      gait.update(clock += 1 / FPS, 1 / FPS, speed, mode);
      const now = frame++;
      if (now % every || (now / every) % shares !== share) continue;
      person.pose();
      visit(`${pose}, frame ${i + 1}`, ground, now);
    }
  }
};

/**
 * What an eye on the pavement sees of a person: from places 25 mm above the ground, inside the hem and round it, up to 76 degrees from straight up. For each
 * place a picture of the triangles that turn their front to the eye is drawn, once with a hundredth of the height to a point for what stands above it, and once
 * coarser for the rest. `visit` gets the piece, the triangle and whether the eye is inside the hem, for each point of the picture that shows skin.
 */
const PLACES = [[0, 1], [0.09, 6], [0.17, 8], [0.24, 10], [0.4, 8], [0.7, 8], [1.3, 6]].flatMap(([far, n], ring) => Array.from({ length: n }, (_, k) => [far * Math.sin(((k + ring / 2) * 2 * Math.PI) / n), far * Math.cos(((k + ring / 2) * 2 * Math.PI) / n)]));
const fromPavement = (person, ground, visit) => {
  const { gown, inlay } = person.worn, L = person.large, own = Object.entries(person.worn).filter(([, { faces }]) => faces.length), walls = [gown, inlay].filter(Boolean);
  const hem = [...new Set(Array.from(gown.faces, (t) => [0, 1, 2].map((k) => gown.part.index[t + k])).flat())].filter((i) => gown.part.still[i * 3 + 1] < 0.06 * L);
  assert.ok(hem.length > 20, `the hem has only ${hem.length} corners`);
  const middle = [0, 2].map((axis) => hem.reduce((sum, i) => sum + gown.part.at[i * 3 + axis], 0) / hem.length);
  /** An eye is inside the hem if it meets the inner side of the cloth in every direction along the ground. In the fold of the hem it would meet the back of it first, and outside it meets nothing on one side. */
  const within = (x, y, z) => Array.from({ length: 12 }, (_, k) => (k * Math.PI) / 6 + 0.13).every((turn) => {
    let [near, front] = [Infinity, false];
    for (const { part: { index, at }, faces } of walls) for (const t of faces) {
      const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
      if ((at[a + 1] < y && at[b + 1] < y && at[c + 1] < y) || (at[a + 1] > y && at[b + 1] > y && at[c + 1] > y)) continue;
      const far = meets(at, a, b, c, x, y, z, Math.sin(turn), 0, Math.cos(turn));
      if (far > 0 && far < near) { near = far; const n = normalAt(at, a, b, c); front = n[0] * Math.sin(turn) + n[2] * Math.cos(turn) < 0; }
    }
    // An eye that touches the cloth is no eye.
    return near > 0.005 && near < Infinity && front;
  });
  const count = { eyes: 0, inside: 0, points: 0, cloth: 0 };
  for (const [px, pz] of PLACES) {
    const [ex, ez] = [middle[0] + px * L, middle[1] + pz * L], ey = ground(ex, ez) + 0.025, inside = within(ex, ey, ez);
    count.eyes++;
    if (inside) count.inside++;
    for (const [wide, step] of [[1, 0.02], [4, 0.08]]) {
      const W = Math.round((2 * wide) / step) + 1, near = new Float64Array(W * W), who = new Int32Array(W * W).fill(-1), face = new Int32Array(W * W);
      own.forEach(([, { part: { index, at }, faces }], id) => {
        for (const t of faces) {
          const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
          const ax = at[a] - ex, ay = at[a + 1] - ey, az = at[a + 2] - ez, bx = at[b] - ex, by = at[b + 1] - ey, bz = at[b + 2] - ez, cx = at[c] - ex, cy = at[c + 1] - ey, cz = at[c + 2] - ez;
          if (ay < 1e-3 && by < 1e-3 && cy < 1e-3) continue;
          // Its front looks at the eye.
          if (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx) >= 0) continue;
          // The part of it above the eye, as a polygon in the plane one metre above, where a place has the coordinates x / y and z / y.
          let poly = [[ax, ay, az], [bx, by, bz], [cx, cy, cz]];
          if (ay < 1e-3 || by < 1e-3 || cy < 1e-3) { const cut = []; for (let k = 0; k < 3; k++) { const p = poly[k], q = poly[(k + 1) % 3]; if (p[1] >= 1e-3) cut.push(p); if (p[1] >= 1e-3 !== q[1] >= 1e-3) { const s = (1e-3 - p[1]) / (q[1] - p[1]); cut.push([0, 1, 2].map((m) => p[m] + s * (q[m] - p[m]))); } } poly = cut; }
          const flat = poly.map(([x, y, z]) => [(x / y + wide) / step, (z / y + wide) / step, 1 / y]);
          for (let k = 2; k < flat.length; k++) {
            const [p, q, r] = [flat[0], flat[k - 1], flat[k]], area = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
            if (Math.abs(area) < 1e-12) continue;
            for (let y = Math.max(0, Math.ceil(Math.min(p[1], q[1], r[1]))); y <= Math.min(W - 1, Math.max(p[1], q[1], r[1])); y++) for (let x = Math.max(0, Math.ceil(Math.min(p[0], q[0], r[0]))); x <= Math.min(W - 1, Math.max(p[0], q[0], r[0])); x++) {
              const v = ((x - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (y - p[1])) / area, w = ((q[0] - p[0]) * (y - p[1]) - (x - p[0]) * (q[1] - p[1])) / area;
              if (v < 0 || w < 0 || v + w > 1) continue;
              const d = p[2] + v * (q[2] - p[2]) + w * (r[2] - p[2]), i = y * W + x;
              if (d > near[i]) { near[i] = d; who[i] = id; face[i] = t; }
            }
          }
        }
      });
      for (let i = 0; i < who.length; i++) if (who[i] >= 0) { const [name, { part }] = own[who[i]]; count.points++; if (part === person.parts.skin) visit(name, face[i], inside, 1 / near[i], [ex, ey, ez, (i % W) * step - wide, Math.floor(i / W) * step - wide]); else count.cloth++; }
    }
  }
  return count;
};
/** Where the skin of a person is: `hand`, `face`, or what a woman covers: her neck, her arms, and all below. */
const skinAt = (person, name, t) => {
  if (/^hand/.test(name)) return 'hand';
  const { still, index } = person.parts.skin, y = [0, 1, 2].reduce((sum, k) => sum + still[index[t + k] * 3 + 1] / 3, 0);
  return name === 'head' && y > person.joint.head.y - 0.075 * person.large ? 'face' : name === 'head' ? 'neck' : name;
};
/** How she is covered in all moves: what the eye on the pavement sees, and what one sees from twelve sides and three heights. */
const covered = async ({ kind, tier, share, shares }) => {
  const person = await load(kind, tier), bare = {}, seen = { hand: 0, face: 0 }, count = { eyes: 0, inside: 0, points: 0, cloth: 0, views: 0, moments: 0 };
  const note = (where, pose, how) => { const of = (bare[where] ??= { n: 0, pose, how }); of.n++; };
  await throughMoves(person, { every: 4, share, shares }, (pose, ground, frame) => {
    count.moments++;
    const one = fromPavement(person, ground, (name, t, inside, high) => { const where = skinAt(person, name, t); seen[where] = (seen[where] ?? 0) + 1; if (inside) note(`${where} from inside the hem`, pose, `${high.toFixed(2)} m above the eye`); else if (where !== 'hand' && where !== 'face') note(`${where} from outside`, pose, `${high.toFixed(2)} m above the eye`); });
    for (const key of ['eyes', 'inside', 'points', 'cloth']) count[key] += one[key];
    if (frame % 28 >= 4) return;
    for (const rise of [-0.3, 0.1, 0.7]) for (let k = 0; k < 12; k++) {
      const { shown, face, names } = lookFrom(person, (k * Math.PI) / 6, rise);
      count.views++;
      const own = {};
      shown.forEach((id, i) => { if (id >= 0 && person.worn[names[id]].part === person.parts.skin) { const where = skinAt(person, names[id], face[i]); own[where] = (own[where] ?? 0) + 1; } });
      for (const [where, n] of Object.entries(own)) if (where !== 'hand' && where !== 'face' && n > 2) note(`${where} from the side`, pose, `${n} points of 4 mm from ${k * 30}°, ${rise} up`);
    }
  });
  return { bare, seen, count };
};

/** Runs `work` with the real modules of the app, and gives it a way to have a person come on: `{ manager, sculpt }`. */
const inTheApp = async (work) => {
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  try {
    // Node has no decoder of pictures, no page, and no server for the files.
    class Picture { constructor() { this.width = this.height = 4; } close() {} }
    const pen = new Proxy({}, { get: (own, name) => own[name] ?? (() => pen), set: (own, name, value) => { own[name] = value; return true; } });
    pen.getImageData = pen.createImageData = (x, y, width = x, height = y) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });
    pen.measureText = () => ({ width: 1 });
    globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
    Object.assign(globalThis, { ImageBitmap: Picture, createImageBitmap: async () => new Picture(), window: globalThis.window ?? {}, document: { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {} }), createElement: () => ({ width: 1, height: 1, getContext: () => pen }) } });
    globalThis.ProgressEvent ??= class extends Event { constructor(type, init = {}) { super(type); Object.assign(this, { lengthComputable: false, loaded: 0, total: 0 }, init); } };
    const Plain = globalThis.Request;
    globalThis.Request = class extends Plain { constructor(input, init) { super(typeof input === 'string' && input.startsWith('/') ? `https://mikdash.app${input}` : input, init); } };
    globalThis.fetch = async (request) => {
      const { pathname } = new URL(typeof request === 'string' ? request : request.url, 'https://mikdash.app'), [, of, name] = /^\/models\/(lite|hd)\/([\w-]+\.glb)$/.exec(pathname) ?? [];
      const file = [`${MODELS}/${of}/${name}`, `public/models/${of}/${name}`].find((one) => of && fs.existsSync(one));
      return file ? new Response(fs.readFileSync(file), { status: 200, headers: { 'Content-Type': 'model/gltf-binary' } }) : new Response('', { status: 404 });
    };
    const { createSculptedHeroHumanManager, heroHumanPose } = await vite.ssrLoadModule('/src/builders/sculptedHumanLoader.ts'), { applySafeClothTint } = await vite.ssrLoadModule('/src/builders/humanFigures.ts');
    const comes = async (kind, tier, target) => {
      const manager = createSculptedHeroHumanManager({ tintCloth: applySafeClothTint }), root = target.root ?? new THREE.Group();
      manager.register({ root, pose: heroHumanPose(), asset: `hero_${kind}_sculpt`, ...target });
      manager.setQuality(tier === 'hd' ? 'ultra' : 'high');
      for (let i = 0; i < 4000 && !manager.isRigged(root); i++) await new Promise((r) => setTimeout(r, 2));
      assert.ok(manager.isRigged(root), `${kind} does not come on ${tier}`);
      return { manager, root, sculpt: root.children.find((o) => o.name.startsWith('sculpted-human-')) };
    };
    return await work({ vite, comes });
  } finally { await vite.close(); }
};

/**
 * The street: a person as the scenes have him, through the manager of the app, with his dyes, with closed shoes, with socks under trousers, and with the hem of the robe laid on
 * the ground. He walks up and down a street that is as steep as those of the city, and turns on it. Measured are the same pairs as in the moves above, now with the
 * shoes, and how the shoes stand on the ground.
 */
const STREET = [['stands', 0, 0, 0.6], ['walks at 0.7 m/s', 0.7, 0, 1.4], ['walks at 1.3 m/s', 1.3, 0, 1.4], ['walks up 1 in 7', 0.9, 1 / 7, 1.8], ['walks across 1 in 7', 0.9, 1 / 7, 1.4, Math.PI / 2], ['walks down 1 in 7', 0.9, -1 / 7, 1.8], ['stands on 1 in 7', 0, 1 / 7, 0.6]];
const street = ({ kind, tier, share, shares }) => inTheApp(async ({ comes }) => {
  const scale = kind === WOMAN ? 1.04 : 1;
    let [steep, round] = [0, 0];
    const ground = (x, z) => steep * (z * Math.cos(round) + x * Math.sin(round));
    const { manager, root, sculpt } = await comes(kind, tier, { scale, ground, cloth: 0x8c6a4e, shoes: kind === SHLISHI ? 0x17171b : 0x4a3524, ...(kind === SHLISHI ? {} : { hem: ground, mantle: kind === WOMAN ? 0x574230 : 0xe9e0cc }) });
    const file = await load(kind, tier), bones = [];
    // At rest, as in the file, each piece gets its name and each corner its place on the cloth.
    sculpt.traverse((o) => { if (o.isBone && file.bones[o.name]) bones.push([o, o.position.clone(), o.quaternion.clone(), file.bones[o.name]]); });
    for (const [bone, , , still] of bones) { bone.position.copy(still.position); bone.quaternion.copy(still.quaternion); }
    const person = new Person(sculpt, kind), { worn } = person;
    for (const [bone, position, quaternion] of bones) { bone.position.copy(position); bone.quaternion.copy(quaternion); }
    const shoes = {};
    sculpt.traverse((o) => { if (o.name !== 'shoe') return; const { index, attributes: { position } } = o.geometry, n = position.count, part = { mesh: o, n, index: Uint32Array.from(index.array), at: new Float64Array(n * 3), still: Float64Array.from(position.array) }; shoes[`shoe${o.parent.name.at(-1)}`] = worn[`shoe${o.parent.name.at(-1)}`] = { part, faces: Uint32Array.from({ length: part.index.length / 3 }, (_, i) => i * 3), pieces: [] }; });
    assert.deepEqual(Object.keys(shoes).sort(), ['shoeL', 'shoeR'], `${kind} ${tier}: no shoes`);
    if (kind === SHLISHI) assert.ok(worn.sockL && worn.sockR, 'no socks under the trousers');
    const v = new THREE.Vector3(), pose = () => {
      // The app lays the hem on the ground by moving the corners of the cloth itself.
      for (const part of Object.values(person.parts)) { const { position } = part.mesh.geometry.attributes; for (let i = 0; i < part.n; i++) v.fromBufferAttribute(position, i).toArray(part.rest, i * 3); }
      person.pose();
      for (const { part } of Object.values(shoes)) { const { position } = part.mesh.geometry.attributes; for (let i = 0; i < part.n; i++) v.fromBufferAttribute(position, i).applyMatrix4(part.mesh.matrixWorld).toArray(part.at, i * 3); part.moment = person.moment; }
    };
    // The leg goes into its shoe at the top. Lower down no skin and no sock cuts the leather. The two shoes, and a shoe and the leg beside it, never meet.
    const RIM = 0.07, into = (p) => p[1] > RIM * scale;
    const names = Object.keys(worn).filter((name) => !['eyes', 'ears'].includes(name)), legs = /^(?:leg|sock)(.)$/, sides = (a, b) => a.at(-1) === b.at(-1);
    const pairs = names.flatMap((a, i) => names.slice(i + 1).map((b) => [a, b])).filter(([a, b]) => !(ON_HEAD.includes(a) && ON_HEAD.includes(b)) && !(legs.test(a) && legs.test(b) && sides(a, b)) && !(FASTENED[kind].some((two) => two.includes(a) && two.includes(b)) && !seamOf(person, a, b)))
      .map(([a, b]) => ({ a, b, look: cutter(worn[a], worn[b], null, (legs.test(a) && /^shoe/.test(b) || legs.test(b) && /^shoe/.test(a)) && sides(a, b) ? into : seamOf(person, a, b)) }));
    const layers = kind === SHLISHI ? null : layersOf(person), out = { n: 0, views: 0 };
    if (layers) pairs.push({ a: 'lining', b: 'gown', part: person.parts.cloth, look: layers.look });
    const found = {}, stand = { low: Infinity, high: -Infinity, lowest: -Infinity }, bare = {};
    let [clock, frame, moments, looks] = [0, 0, 0, 0];
    for (const [name, speed, slope, long, turn = 0] of STREET) for (let i = 0; i < Math.round(long * FPS); i++) {
      steep += (slope - steep) * 0.1;
      round += (turn - round) * 0.05;
      root.position.z += speed / FPS; root.position.y += (speed / FPS) * steep * Math.cos(round);
      manager.update(clock += 1 / FPS, 1 / FPS);
      const now = frame++;
      if (now < 20 || now % shares !== share) continue;
      pose();
      moments++;
      const at = `${name}, frame ${i + 1}`, soles = Object.values(shoes).map(({ part }) => { let low = Infinity; for (let k = 0; k < part.n; k++) { const [x, y, z] = part.at.subarray(k * 3, k * 3 + 3); low = Math.min(low, y - root.position.y - ground((x - root.position.x) / scale, (z - root.position.z) / scale) * scale); } return low; });
      const low = Math.min(...soles);
      if (low < stand.low) Object.assign(stand, { low, sunk: at });
      if (low > stand.high) Object.assign(stand, { high: low, hovers: at });
      for (const { a, b, look, part = worn[a].part } of pairs) { const { n, face } = look(); if (!n) continue; const of = (found[`${a} and ${b}`] ??= { a, b, n: 0, frames: 0, poses: {} }); of.frames++; of.poses[name] = Math.max(of.poses[name] ?? 0, n); if (n > of.n) Object.assign(of, { n, pose: at, where: [0, 1, 2].map((k) => part.still[part.index[face] * 3 + k].toFixed(3)) }); }
      if (layers && now % 30 < shares) { const { n, at: spot } = throughRobe(person, { ground: root.position.y }); out.views += SIDES.length; if (n > out.n) Object.assign(out, { n, pose: at, at: spot }); }
      if (kind === WOMAN && !(now % 5)) { looks++; fromPavement(person, (x, z) => root.position.y + ground((x - root.position.x) / scale, (z - root.position.z) / scale) * scale, (piece, t, inside) => { const where = skinAt(person, piece, t); if (inside || (where !== 'hand' && where !== 'face')) bare[`${where} ${inside ? 'inside' : 'outside'}`] = at; }); }
    }
    const light = Object.fromEntries(Object.entries({ ...person.parts, shoe: shoes.shoeL.part }).map(([name, { mesh }]) => [name, { colour: mesh.material.color.toArray(), side: mesh.material.side, rough: mesh.material.roughness }]));
    manager.dispose();
    return { found: Object.values(found), stand, bare, looks, moments, pairs: pairs.length, light, out };
});

/** The materials of a person as they come on: with a dye for each cloth that takes one, with another dye, and without any. And what the WebGPU bridge makes of the file. */
const app = ({ kind, tier }) => inTheApp(async ({ vite, comes }) => {
  const looks = ({ sculpt }) => {
    const all = {};
    sculpt.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const { material, geometry: { attributes: { color, position } } } = o, own = [];
      for (let i = 0; i < (material.vertexColors && color ? position.count : 1); i++) { const c = material.color.clone(); if (material.vertexColors && color) c.multiply(new THREE.Color().fromBufferAttribute(color, i)); own.push(c.toArray()); }
      const span = [0, 1, 2].map((k) => own.reduce(([low, high], c) => [Math.min(low, c[k]), Math.max(high, c[k])], [Infinity, -Infinity]));
      all[o.name.split('_').at(-1)] = { colour: own[0], span: Math.max(...span.map(([low, high]) => high - low)), material: material.uuid, map: material.map?.source.uuid, side: material.side, clear: material.transparent || material.alphaTest > 0 };
    });
    return all;
  };
  const dyes = { cloth: 0x6b4a33, mantle: 0xb8a27c, scarf: 0x7d5a63, sash: 0x3d5a3a }, others = { cloth: 0x37506b, mantle: 0x8f5a3c, scarf: 0xc9c0a8, sash: 0x5a2a2a };
  const dyed = await comes(kind, tier, dyes), other = await comes(kind, tier, others), plain = await comes(kind, tier, {}), result = { dyes, others, dyed: looks(dyed), other: looks(other), plain: looks(plain) };
  for (const one of [dyed, other, plain]) one.manager.dispose();

  const { createTslSceneBridge } = await vite.ssrLoadModule('/src/materials/tslShaders.ts'), v3 = () => ({ value: new THREE.Vector3() }), color = () => ({ value: new THREE.Color() });
  const bridge = createTslSceneBridge({ skyUniforms: {
    uTime: { value: 0 }, uSunDirection: v3(), uGlowDirection: v3(), uSunRadiance: color(), uZenith: color(), uMiddle: color(), uHorizonSun: color(), uHorizonAnti: color(),
    uGlow: color(), uCloudLit: color(), uCloudShade: color(), uDisc: v3(), uClouds: { value: 0 }, uStars: { value: 0 }, uMist: { value: new THREE.Vector4() },
  } });
  const { scene } = await load(kind, tier);
  bridge.upgradeObject(scene);
  result.bridged = [];
  scene.traverse((o) => { if (o.isMesh) result.bridged.push({ name: o.name, fallback: Boolean(o.material.userData?.tslFallback), node: Boolean(o.material.isNodeMaterial), front: o.material.side === THREE.FrontSide, maps: Boolean(o.material.map && o.material.normalMap), indexed: Boolean(o.geometry.index), attributes: Object.keys(o.geometry.attributes).length, buffers: new Set(Object.values(o.geometry.attributes).map((a) => (a.isInterleavedBufferAttribute ? a.data : a))).size }); });
  bridge.dispose();
  return result;
});

/**
 * The road itself: the whole city as the app builds it, with its people, on the ground that is drawn, beside a Temple of the size of each amah. Both pilgrims go up there
 * as sculpts, and the app hangs their robes on its own rings of points, so that the hem follows the treads. No smooth slope shows what that does to a cloth.
 */
/** What stands on the ground but is none: the people with their shoes, the doves, and what grows. Whole words only, for there is a tree in every street. */
const NO_GROUND = /^shoe\b|\b(?:aliyah-laregel|pilgrims|doves|trees?|olives|cypress|palms|shrubs?|scrub|grass)\b/i;
const ROADS = [0.48, 0.54, 0.576].flatMap((meters) => [false, true].map((coarse) => ({ meters, coarse }))), ROAD_LOOKS = 16;
const road = ({ tier, share, shares }) => inTheApp(async ({ vite }) => {
  const module = (name) => vite.ssrLoadModule(`/src/${name}.ts`), { createMaterialLibrary } = await module('materials/textures');
  // The city asks for this one later on, and nothing may still be under way when the server stops.
  await module('builders/keilimExtraArchaeology');
  const library = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low'), made = new Map(), plain = () => new THREE.DataTexture(new Uint8Array(64).fill(180), 4, 4);
  const materials = new Proxy({}, { get: (_, name) => { if (typeof name !== 'string') return undefined; if (name === 'linkClone') return () => () => {}; if (!made.has(name)) made.set(name, new THREE.MeshStandardMaterial({ name, map: plain() })); return made.get(name); } });
  const [{ buildJerusalemCity }, { buildJerusalemTerrain }, { SCALE_PIVOT_METERS }] = [await module('builders/jerusalemCity'), await module('engine/scene'), await module('data/units')], paint = new THREE.MeshStandardMaterial();
  const land = buildJerusalemTerrain(new Proxy({}, { get: (_, key) => (key === 'createLinkedVariant' ? () => ({ material: paint, dispose() {} }) : key === 'syncLinked' ? () => {} : paint) }), new Proxy({}, { get: () => ({ value: new THREE.Vector3(0, 1, 0) }) }), {});
  const town = buildJerusalemCity(materials, {}), temple = new THREE.Group(), world = new THREE.Group().add(temple, town.group, land.group), files = {}, results = [];
  town.setExistingPlatform(false);
  const all = (from, test) => { const list = []; from.traverse((o) => { if (test(o)) list.push(o); }); return list; }, drawn = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const camera = new THREE.PerspectiveCamera(), place = new THREE.Vector3(), m = new THREE.Matrix4();
  for (const [n, { meters, coarse }] of ROADS.entries()) if (n % shares === share) {
  const scale = meters / 0.48;
  temple.position.set(...SCALE_PIVOT_METERS).multiplyScalar(1 - scale);
  temple.scale.setScalar(scale);
  land.setCoarse(coarse);
  const own = () => ({ looks: 0, stretch: 0, cuts: 0, through: 0, views: 0, planted: 0, low: Infinity, high: -Infinity, free: -Infinity }), result = { [MAN]: own(), [WOMAN]: { ...own(), eyes: 0, targets: Infinity, rays: 0, bare: 0 } };
  for (const era of ['bayis_sheni', 'bayis_sheni_ezra']) {
    library.setQuality('medium');
    town.setQuality('high');
    town.setEra(era);
    // Another part of the way on each road.
    let time = (era === 'bayis_sheni' ? 60 : 110) + 23.7 * n;
    town.update(time);
    world.updateMatrixWorld(true);
    const legs = town.group.getObjectByName('aliyah-laregel-legs');
    const step = async (eye, dt) => {
      camera.position.copy(eye); camera.updateMatrixWorld();
      legs.onBeforeRender(null, null, camera, legs.geometry, legs.material, null);
      await new Promise((r) => setTimeout(r, 1));
      town.update(time += dt);
    };
    // The place with the most grown people, a man and a woman among them.
    const walkers = ['man', 'woman', 'elder'].flatMap((who) => { const mesh = town.group.getObjectByName(`aliyah-laregel-${who}`); return mesh ? Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m); return { who, at: new THREE.Vector3().setFromMatrixPosition(m), there: Math.abs(m.determinant()) > 1e-12 }; }) : []; }).filter((w) => w.there);
    const near = (at, far) => walkers.filter((w) => w.at.distanceTo(at) < far), [middle] = walkers.filter(({ at }) => ['man', 'woman'].every((who) => near(at, 5).some((w) => w.who === who))).sort((a, b) => near(b.at, 25).length - near(a.at, 25).length);
    assert.ok(middle, `${era}: no man walks beside a woman`);
    const eye = middle.at.clone().add(new THREE.Vector3(1.5, 1.6, -1.5));
    // All that is drawn there and looks up, but the people and what grows, in cells of a metre.
    const cells = new Map(), under = new Set(), corner = [0, 1, 2].map(() => new THREE.Vector3()), box = new THREE.Box3();
    for (const mesh of all(world, (o) => o.isMesh && !o.isSkinnedMesh && drawn(o) && o.geometry.attributes.position && !NO_GROUND.test(o.name) && !NO_GROUND.test(o.parent.name))) for (let n = 0; n < (mesh.isInstancedMesh ? mesh.count : 1); n++) {
      const at = mesh.isInstancedMesh ? (mesh.getMatrixAt(n, m), m.clone().premultiply(mesh.matrixWorld)) : mesh.matrixWorld, { index, attributes: { position }, drawRange } = mesh.geometry, end = Math.min(index?.count ?? position.count, drawRange.start + drawRange.count);
      mesh.geometry.boundingBox ?? mesh.geometry.computeBoundingBox();
      box.copy(mesh.geometry.boundingBox).applyMatrix4(at);
      if (box.min.x > eye.x + 45 || box.max.x < eye.x - 45 || box.min.z > eye.z + 45 || box.max.z < eye.z - 45) continue;
      for (let i = drawRange.start; i < end; i += 3) {
        corner.forEach((v, k) => v.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(at));
        const [a, b, c] = corner, [x0, x1, z0, z1] = [Math.min(a.x, b.x, c.x), Math.max(a.x, b.x, c.x), Math.min(a.z, b.z, c.z), Math.max(a.z, b.z, c.z)];
        if (x0 > eye.x + 45 || x1 < eye.x - 45 || z0 > eye.z + 45 || z1 < eye.z - 45 || (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z) <= 1e-9) continue;
        under.add(mesh.name);
        const face = [a, b, c].flatMap((v) => v.toArray());
        for (let x = Math.floor(Math.max(x0, eye.x - 45)); x <= Math.min(x1, eye.x + 45); x++) for (let z = Math.floor(Math.max(z0, eye.z - 45)); z <= Math.min(z1, eye.z + 45); z++) { const key = `${x},${z}`; (cells.get(key) ?? cells.set(key, []).get(key)).push(face); }
      }
    }
    const pavement = (x, z, below) => { let best = -Infinity; for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of cells.get(`${Math.floor(x)},${Math.floor(z)}`) ?? []) { const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz), u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det, y = u * ay + v * by + (1 - u - v) * cy; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001 && y > best && y < below) best = y; } return best; };
    if (near(new THREE.Vector3(eye.x, eye.y, eye.z), 45).length) result.ground = [...(result.ground ?? []), ...under];
    library.setQuality(tier === 'hd' ? 'ultra' : 'high');
    const worn = new Map(), sculpts = () => all(town.group, (o) => /^sculpted-human-hero_pilgrim_(?:man|woman)_sculpt/.test(o.name) && drawn(o));
    const knownAs = async (sculpt) => {
      if (worn.has(sculpt)) return worn.get(sculpt);
      const kind = /woman/.test(sculpt.name) ? WOMAN : MAN, file = (files[kind] ??= await load(kind, tier)), bones = [];
      // Its pieces and its measures at rest come from the file: the app has moved the corners of the cloth, but kept their order.
      const now = {}, robe = file.parts.cloth;
      sculpt.traverse((o) => { if (o.isSkinnedMesh) now[o.name.split('_').at(-1)] = o; });
      for (const [name, part] of Object.entries(file.parts)) assert.equal(now[name]?.geometry.attributes.position.count, part.n, `${kind} ${tier}: ${name} is not the one of the file`);
      // The app cuts the robe anew for stairs, wider before him and behind him. How long an edge is at rest is measured on that cut, in the place where the pelvis holds it.
      const { skeleton: { bones: own, boneInverses }, bindMatrix, geometry: { attributes: { position } } } = now.cloth, v = new THREE.Vector3();
      file.scene.updateMatrixWorld(true);
      const rest = file.bones.pelvis.matrixWorld.clone().multiply(boneInverses[own.findIndex(({ name }) => name === 'pelvis')]).multiply(bindMatrix), still = new Float64Array(robe.n * 3);
      for (let i = 0; i < robe.n; i++) v.fromBufferAttribute(position, i).applyMatrix4(rest).toArray(still, i * 3);
      let [low, high] = [Infinity, -Infinity];
      for (let i = 1; i < robe.n * 3; i += 3) { low = Math.min(low, still[i]); high = Math.max(high, still[i]); }
      const edges = new Map();
      for (let t = 0; t < robe.index.length; t += 3) for (let k = 0; k < 3; k++) {
        const [a, b] = [robe.index[t + k], robe.index[t + ((k + 1) % 3)]], long = Math.hypot(...[0, 1, 2].map((c) => still[a * 3 + c] - still[b * 3 + c]));
        if (still[a * 3 + 1] < low + 0.5 && still[b * 3 + 1] < low + 0.5 && long > 0.004) edges.set(a < b ? `${a},${b}` : `${b},${a}`, [a, b, long]);
      }
      assert.ok(edges.size > 100 && Math.abs(low) < 0.12 && high > 1.3 && high < 1.6, `${kind} ${tier}: ${edges.size} edges, the robe goes from ${low.toFixed(3)} to ${high.toFixed(3)} m at rest: its frame is wrong`);
      const parts = Object.fromEntries(Object.entries(file.parts).map(([name, part]) => [name, { ...part, mesh: now[name], at: new Float64Array(part.n * 3) }])), of = {};
      for (const [name, one] of Object.entries(file.worn)) of[name] = { ...one, part: parts[Object.keys(file.parts).find((key) => file.parts[key] === one.part)] };
      const neck = kind === WOMAN ? Array.from(of.head.faces).filter((t) => skinAt(file, 'head', t) === 'neck') : [];
      const known = { kind, parts, worn: of, large: file.large, joint: file.joint, still, edges: [...edges.values()], neck };
      // On a high step the knee comes up into the robe, and it may touch neither the cloth nor the lining. No garment comes through another one either, for here he swings an arm far back, or carries something.
      const clothes = Object.keys(of).filter((name) => /^(?:gown|sleeve.|tallis|shawl|belt|knot|ends|tzitzis)$/.test(name)), sewn = (a, b) => FASTENED[kind].some((two) => two.includes(a) && two.includes(b)) && !seamOf(known, a, b);
      const pairs = [...['legL', 'legR'].flatMap((leg) => clothes.filter((name) => !/^sleeve/.test(name)).map((name) => [leg, name])), ...clothes.flatMap((a, i) => clothes.slice(i + 1).map((b) => [a, b])).filter(([a, b]) => !sewn(a, b))];
      known.through = [...pairs.map(([a, b]) => ({ pair: `${a} and ${b}`, look: cutter(of[a], of[b], null, seamOf(known, a, b)) })), { pair: 'lining and gown', look: layersOf(known).look }];
      known.shoes = ['footL', 'footR'].map((name) => { const shoe = sculpt.getObjectByName(name).children.find((o) => o.name === 'shoe'); assert.ok(shoe, `${kind}: no shoe on ${name}`); return shoe; });
      worn.set(sculpt, known);
      return known;
    };
    for (let i = 0; i < 160 && !(i > 30 && new Set(sculpts().map((o) => o.name)).size > 1 && sculpts().length > 2); i++) await step(eye, 1 / 15);
    for (let look = 0; look < ROAD_LOOKS; look++) {
      // The steps between two looks do not fall on whole parts of a stride.
      const before = new Map(), spotsOf = (shoes) => shoes.map((shoe) => new THREE.Vector3().setFromMatrixPosition(shoe.matrixWorld));
      for (let k = 0; k < 3; k++) {
        if (k === 2) { town.group.updateMatrixWorld(true); for (const sculpt of sculpts()) before.set(sculpt, spotsOf((await knownAs(sculpt)).shoes)); }
        await step(eye, 0.0617);
      }
      town.group.updateMatrixWorld(true);
      for (const sculpt of sculpts()) {
        const { kind, through, parts, worn: of, still, edges, neck, large, joint, shoes } = await knownAs(sculpt), root = sculpt.parent, at = new THREE.Vector3().setFromMatrixPosition(root.matrixWorld), size = sculpt.getWorldScale(new THREE.Vector3()).y, own = result[kind], v = new THREE.Vector3();
        const where = `${era} on ${tier}, amah of ${meters} m, ${coarse ? 'coarse' : 'fine'} ground, ${time.toFixed(2)} s, at ${at.toArray().map((x) => x.toFixed(2))}`;
        for (const part of Object.values(parts)) { part.mesh.skeleton.update(); for (let i = 0; i < part.n; i++) part.mesh.getVertexPosition(i, v).applyMatrix4(part.mesh.matrixWorld).toArray(part.at, i * 3); }
        own.looks++;
        for (const part of Object.values(parts)) part.moment = own.looks;
        for (const { pair, look } of through) { const { n } = look(); if (n) { own.cuts++; (own.pairs ??= {})[pair] ??= `${n} times ${where}`; } }
        // Four other sides in each look.
        const seen = throughRobe({ parts, worn: of, large }, { sides: SIDES.filter((_, i) => i % 6 === look % 6), ground: at.y, size });
        own.views += 4;
        if (seen.n) { own.through += seen.n; own.out ??= `${seen.n} points ${where}`; }
        const ground = (x, z) => { const y = pavement(x, z, at.y + 0.5 + Math.hypot(x - at.x, z - at.z)); assert.ok(Number.isFinite(y), `${where}: no pavement at ${x.toFixed(2)}, ${z.toFixed(2)}`); return y; };
        // A planted shoe, one that has moved neither along nor up since the last step, stands on the pavement that is drawn. Its lowest 5 cm are measured. The lower of the two shoes never goes into it, and between two steps it is a little above it.
        const soles = shoes.map((shoe) => { const { position } = shoe.geometry.attributes, places = Array.from({ length: position.count }, (_, i) => v.fromBufferAttribute(position, i).applyMatrix4(shoe.matrixWorld).toArray()), lowest = Math.min(...places.map((p) => p[1])); return Math.min(...places.filter((p) => p[1] < lowest + 0.05).map(([x, y, z]) => y - ground(x, z))); }), sole = Math.min(...soles);
        soles.forEach((high, i) => { const was = before.get(sculpt)?.[i], now = spotsOf(shoes)[i]; if (!was || was.distanceTo(now) > 1e-3) return; own.planted++; if (high > own.high) Object.assign(own, { high, hovers: where }); });
        if (sole < own.low) Object.assign(own, { low: sole, sunk: where });
        own.free = Math.max(own.free, sole);
        const { at: now } = parts.cloth;
        for (const [a, b, long] of edges) {
          const stretch = Math.hypot(...[0, 1, 2].map((c) => now[a * 3 + c] - now[b * 3 + c])) / long / size;
          if (stretch > own.stretch) Object.assign(own, { stretch, longest: `${where}: from ${[0, 1, 2].map((c) => still[a * 3 + c].toFixed(3))} to ${[0, 1, 2].map((c) => still[b * 3 + c].toFixed(3))} at rest` });
        }
        if (kind !== WOMAN) continue;
        // Eyes 25 mm above the pavement, inside her hem. From each a ray goes to the middle and the corners of every bare face of her neck and her chest.
        const covers = Object.entries(of).filter(([, { part }]) => part !== parts.skin && part !== parts.eyes);
        assert.ok(neck.length > 20, `${where}: only ${neck.length} faces of bare skin below her face`);
        own.targets = Math.min(own.targets, neck.length);
        const skin = parts.skin;
        for (const [px, pz] of PLACES.filter(([x, z]) => Math.hypot(x, z) < 0.2)) {
          const [ex, ez] = [at.x + px * size, at.z + pz * size], ey = ground(ex, ez) + 0.025;
          own.eyes++;
          // Only what turns its front to the eye is drawn, and stands in its way.
          const front = covers.flatMap(([, { part, faces }]) => { const list = []; for (const t of faces) { const [a, b, c] = [0, 1, 2].map((k) => part.index[t + k] * 3), n = normalAt(part.at, a, b, c); if (n[0] * (ex - part.at[a]) + n[1] * (ey - part.at[a + 1]) + n[2] * (ez - part.at[a + 2]) > 0) list.push([part.at, a, b, c]); } return list; });
          for (const t of neck) for (const w of [[1 / 3, 1 / 3, 1 / 3], [0.98, 0.01, 0.01], [0.01, 0.98, 0.01], [0.01, 0.01, 0.98]]) {
            const to = [0, 1, 2].map((c) => [0, 1, 2].reduce((sum, k) => sum + w[k] * skin.at[skin.index[t + k] * 3 + c], 0)), d = [to[0] - ex, to[1] - ey, to[2] - ez], far = Math.hypot(...d);
            own.rays++;
            const [dx, dy, dz] = d.map((x) => x / far);
            if (!front.some(([p, a, b, c]) => { const hit = meets(p, a, b, c, ex, ey, ez, dx, dy, dz); return hit > 1e-4 && hit < far - 1e-4; })) { own.bare++; own.seen ??= `${where}: an eye at ${[ex, ey, ez].map((x) => x.toFixed(3))} sees her skin at ${to.map((x) => x.toFixed(3))}`; }
          }
        }
        // And all of her skin, in the picture that the same eyes have.
        if (look % 4 === 0) fromPavement({ parts, worn: of, large, joint }, ground, (piece, t, inside) => { const what = skinAt(files[WOMAN], piece, t); if (inside || (what !== 'hand' && what !== 'face')) { own.bare++; own.seen ??= `${where}: ${what} is seen ${inside ? 'from inside' : 'from outside'} her hem`; } });
      }
    }
  }
  results.push({ n, ...result });
  }
  return results;
});

/**
 * What is open to an eye that looks up by 30 degrees: places of the picture that are shut in on all sides by the person, where nothing is drawn although there is cloth, for all of
 * it turns its back. In cm² for each piece of clothing. One point alone, 4 mm wide, is a line of sight that passes along the edge between two faces, and does not count.
 */
const UP = -Math.PI / 6;
const windows = (person, turn) => {
  const { W, H, STEP, shown, first, names } = lookFrom(person, turn, UP), seen = new Uint8Array(W * H), own = {};
  for (let start = 0; start < W * H; start++) {
    if (shown[start] >= 0 || seen[start]) continue;
    const list = [start];
    let shut = true;
    seen[start] = 1;
    for (const i of list) {
      const [x, y] = [i % W, Math.floor(i / W)];
      if (!x || !y || x === W - 1 || y === H - 1) { shut = false; continue; }
      for (const k of [i - 1, i + 1, i - W, i + W]) if (shown[k] < 0 && !seen[k]) { seen[k] = 1; list.push(k); }
    }
    if (shut) for (const i of list) if (first[i] >= 0 && [i - 1, i + 1, i - W, i + W].some((k) => shown[k] < 0 && first[k] === first[i])) own[names[first[i]]] = (own[names[first[i]]] ?? 0) + STEP * STEP * 1e4;
  }
  return own;
};
const below = async ({ kind, tier, share, shares }) => {
  const person = await load(kind, tier), most = {};
  let views = 0;
  await throughMoves(person, { every: 60, share, shares }, (pose) => { for (const turn of SIDES) { views++; for (const [name, area] of Object.entries(windows(person, turn))) if (area > (most[name]?.area ?? 0)) most[name] = { area, pose, turn: Math.round((turn * 180) / Math.PI) }; } });
  return { most, views };
};


/**
 * The cuffs of the woman, at the frame of the blessing in which her left sleeve once had an opening of 1.1 by 2.6 mm: from all 24 sides, with 0.375 mm to a point. In cm², for each sleeve. Here a single point counts as well.
 */
const CUFF_FRAME = 840;
const cuffs = async ({ tier, share, shares }) => {
  const person = await load(WOMAN, tier), open = { sleeveL: 0, sleeveR: 0 }, views = [];
  await throughMoves(person, { every: CUFF_FRAME, share: 1, shares: 3 }, (pose, ground, frame) => {
    assert.equal(frame, CUFF_FRAME);
    SIDES.forEach((turn, i) => {
      if (i % shares !== share) return;
      const { W, H, STEP, shown, first, names } = lookFrom(person, turn, UP, { STEP: 0.000375, only: Object.keys(person.worn).filter((name) => /^(?:sleeve|wristband|hand|gown)/.test(name)) }), out = new Uint8Array(W * H), list = [0];
      // All that one reaches from the corner of the picture over empty places lies beside her. What is empty and is not reached is shut in.
      out[0] = 1;
      while (list.length) { const i = list.pop(), [x, y] = [i % W, Math.floor(i / W)]; for (const [k, there] of [[i - 1, x > 0], [i + 1, x < W - 1], [i - W, y > 0], [i + W, y < H - 1]]) if (there && shown[k] < 0 && !out[k]) { out[k] = 1; list.push(k); } }
      const own = { turn: Math.round((turn * 180) / Math.PI), sleeveL: 0, sleeveR: 0 };
      for (let i = 0; i < W * H; i++) if (shown[i] < 0 && first[i] >= 0 && !out[i] && names[first[i]] in open) own[names[first[i]]] += STEP * STEP * 1e4;
      for (const name in open) open[name] += own[name];
      views.push(own);
    });
  });
  return { open, views };
};
/** Runs a job in a thread of its own. */
const inThread = (job) => new Promise((resolve, reject) => { const w = new Worker(new URL(import.meta.url), { workerData: { models: MODELS, masters: MASTERS, ...job } }); w.once('message', resolve); w.once('error', reject); w.once('exit', (code) => reject(new Error(`a thread stopped without a result (${code}): ${JSON.stringify(job)}`))); });

/** Runs jobs in threads, as many at once as the computer has cores for, in the order in which they are asked for. */
const waiting = [];
let free = Math.max(2, Math.min(8, availableParallelism()));
const queued = (job) => new Promise((resolve, reject) => {
  const next = () => { if (!free || !waiting.length) return; free--; const one = waiting.shift(); inThread(one.job).then(one.resolve, one.reject).finally(() => { free++; next(); }); };
  waiting.push({ job, resolve, reject });
  next();
});

if (!isMainThread) {
  parentPort.postMessage(await { movement, covered, street, road, below, cuffs, app }[workerData.task](workerData));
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
    console.log(`  FAIL  ${name}\n        ${String(err?.message ?? err).split('\n').slice(0, 24).join('\n        ')}`);
  }
};
const everyFile = async (visit, tiers = TIERS) => { const notes = []; for (const kind of PEOPLE) for (const tier of tiers) { const note = await visit(kind, tier, `${kind} ${tier}`); if (note) notes.push(`${kind} ${tier}: ${note}`); } return notes.join('; '); };
const people = {};
const personOf = (kind, tier) => (people[`${kind}/${tier}`] ??= load(kind, tier));
const mm = (x) => (x * 1000).toFixed(1);

const everyOne = (visit) => everyFile(visit, FILES);

// ---------------------------------------------------------------------------
console.log('1. Files');

await check('files: triangles and bytes are within the budget, and lite is smaller than hd', () => everyFile((kind, tier, what) => {
  const { gltf, bytes } = readGlb(fileOf(kind, tier)), tris = trianglesIn(gltf), most = BUDGET[tier === 'master' ? 'hd' : tier];
  assert.ok(tris > 3000 && tris <= most.tris, `${what}: ${tris} triangles, and ${most.tris} are allowed`);
  if (tier !== 'master') assert.ok(bytes <= most.bytes, `${what}: ${bytes} bytes, and ${most.bytes} are allowed`);
  if (tier === 'hd') { const lite = readGlb(fileOf(kind, 'lite')); assert.ok(trianglesIn(lite.gltf) < 0.8 * tris && lite.bytes < bytes, `${kind}: lite is not smaller than hd`); }
  return `${tris} triangles, ${bytes} bytes`;
}, FILES));

await check('files: GPL-3.0-or-later in the masters and in both tiers, from this pipeline, with plain indexed masters', async () => {
  await everyOne((kind, tier, what) => { const { copyright } = readGlb(fileOf(kind, tier)).gltf.asset; assert.ok(tier === 'master' ? /^Copyright \(C\) .*GPL-3\.0-or-later/.test(copyright) : copyright?.includes(GPL), `${what}: no licence (${copyright})`); assert.doesNotMatch(JSON.stringify(readGlb(fileOf(kind, tier)).gltf.asset), /AGPL|CC-BY|sketchfab|turbosquid|mixamo|makehuman|readyplayer/i, what); });
  for (const kind of PEOPLE) {
    const { gltf } = readGlb(fileOf(kind, 'master'));
    assert.match(gltf.asset.generator ?? '', /author-forge-v2-batch2a-pilgrims-shlishiman/, `${kind}: the master does not come from the pipeline of this cycle`);
    assert.deepEqual((gltf.extensionsUsed ?? []).filter((e) => /meshopt|draco|quantization/i.test(e)), [], `${kind}: the master is packed`);
    for (const { primitives } of gltf.meshes) for (const p of primitives) assert.equal(gltf.accessors[p.attributes.POSITION].componentType, 5126, `${kind}: the places of the master are not plain numbers`);
  }
});

await check('files: the names of nodes, meshes, materials and pictures are those that the app and the older suites look for', () => everyOne((kind, tier, what) => {
  const { gltf } = readGlb(fileOf(kind, tier)), parts = PARTS[kind].map((p) => `${kind}_${p}`);
  assert.deepEqual(gltf.nodes.map((n) => n.name).sort(), [...Object.keys(PARENT), ...parts, `${kind}_rig`].sort(), what);
  assert.deepEqual(gltf.meshes.map((m) => m.name).sort(), parts, what);
  assert.deepEqual(gltf.materials.map((m) => m.name).sort(), parts, what);
  assert.deepEqual(gltf.images.map((i) => i.name), ['albedo', 'normal', 'orm'].map((m) => `${kind}_${m}`), what);
}));

await check('files: indexed, one-sided and opaque, with all pictures, at most eight vertex buffers for each mesh, and packed with Meshopt in both tiers', () => everyOne((kind, tier, what) => {
  const { gltf } = readGlb(fileOf(kind, tier));
  if (tier !== 'master') assert.ok(gltf.extensionsRequired.includes('EXT_meshopt_compression'), `${what}: not packed`);
  for (const { name, primitives } of gltf.meshes) {
    assert.equal(primitives.length, 1, `${what}: ${name}`);
    const [{ attributes, indices, mode }] = primitives;
    assert.ok(indices !== undefined && (mode ?? 4) === 4, `${what}: ${name} has no index`);
    assert.deepEqual(Object.keys(attributes).sort(), ['JOINTS_0', 'NORMAL', 'POSITION', 'TEXCOORD_0', 'WEIGHTS_0'], `${what}: ${name}`);
  }
  for (const m of gltf.materials) {
    assert.ok(!m.doubleSided && (m.alphaMode ?? 'OPAQUE') === 'OPAQUE', `${what}: ${m.name} is not one-sided and opaque`);
    assert.ok(m.normalTexture && m.occlusionTexture && m.pbrMetallicRoughness.baseColorTexture && m.pbrMetallicRoughness.metallicRoughnessTexture, `${what}: ${m.name} lacks a picture`);
  }
}));

// ---------------------------------------------------------------------------
console.log('2. Skeleton');

const rangeOf = (part, axis, keep = () => true) => { let [low, high] = [Infinity, -Infinity]; for (let i = 0; i < part.n; i++) if (keep(part, i)) { low = Math.min(low, part.still[i * 3 + axis]); high = Math.max(high, part.still[i * 3 + axis]); } return [low, high]; };

await check('skeleton: the same twenty bones in the same tree as the Levi, in places that fit the body, and finite weights that add up to one', () => everyOne(async (kind, tier, what) => {
  const person = await personOf(kind, tier), { joint } = person;
  assert.deepEqual(Object.fromEntries(Object.values(person.bones).map((b) => [b.name, b.parent.isBone ? b.parent.name : null]).sort()), Object.fromEntries(Object.entries(PARENT).sort()), what);
  const levi = readGlb('public/models/hd/hero_levi_sculpt.glb').gltf;
  assert.deepEqual(levi.nodes.filter((n) => n.name in PARENT).map((n) => n.name).sort(), Object.keys(PARENT).sort());
  // Left and right mirror each other, and each joint of a limb hangs below the one before it.
  for (const name of Object.keys(PARENT).filter((n) => n.endsWith('L'))) { const [l, r] = [joint[name], joint[`${name.slice(0, -1)}R`]]; assert.ok(l.x > 0 && Math.hypot(l.x + r.x, l.y - r.y, l.z - r.z) < 0.002, `${what}: ${name} and its other side do not mirror each other`); }
  for (const limb of [['upperArmL', 'forearmL', 'handL'], ['thighL', 'shinL', 'footL'], ['head', 'neck', 'chest', 'spine', 'pelvis']]) limb.slice(1).forEach((name, i) => assert.ok(joint[name].y < joint[limb[i]].y - 0.03, `${what}: ${name} is not below ${limb[i]}`));
  for (const [name, part] of Object.entries(person.parts)) for (let i = 0; i < part.n; i++) {
    const w = part.weights.subarray(i * 4, i * 4 + 4);
    assert.ok(w.every((x) => Number.isFinite(x) && x >= 0) && Math.abs(w[0] + w[1] + w[2] + w[3] - 1) < 0.012, `${what} ${name}: weights ${[...w]}`);
    assert.ok(Number.isFinite(part.at[i * 3] + part.at[i * 3 + 1] + part.at[i * 3 + 2]), `${what} ${name}: a vertex without a place`);
  }
}));

await check('skeleton: soles on y = 0, the face and the toes to +Z, and as tall as a grown man or woman', () => everyOne(async (kind, tier, what) => {
  const { parts, bones } = await personOf(kind, tier), feet = parts[kind === WOMAN ? 'stocking' : 'skin'], isFoot = (part, i) => part.bone[i].startsWith('foot');
  const low = Math.min(...Object.values(parts).map((p) => rangeOf(p, 1)[0])), high = Math.max(...Object.values(parts).map((p) => rangeOf(p, 1)[1]));
  assert.ok(Math.abs(rangeOf(feet, 1, isFoot)[0]) < 0.002 && Math.abs(low) < 0.002, `${what}: the lowest point is at ${mm(low)} mm`);
  const [least, most] = kind === WOMAN ? [1.6, 1.7] : [1.72, 1.86];
  assert.ok(high > least && high < most, `${what}: ${high.toFixed(3)} m tall`);
  const [heel, toe] = rangeOf(feet, 2, isFoot);
  assert.ok(toe > 0.1 && heel > -0.12, `${what}: the toes do not point to +Z`);
  assert.ok(rangeOf(parts.eyes, 2)[0] > bones.head.matrixWorld.elements[14] + 0.03, `${what}: the eyes do not look to +Z`);
  assert.ok(rangeOf(parts.skin, 2, (p, i) => p.bone[i] === 'head')[1] > rangeOf(parts.eyes, 2)[1] + 0.01, `${what}: no nose stands before the eyes`);
  return `${high.toFixed(2)} m`;
}));

await check('skeleton: the parts of the body and the headwear show their outer side', () => everyOne(async (kind, tier, what) => {
  const person = await personOf(kind, tier);
  let pieces = 0;
  // A piece that is turned inside out has normals that agree with its triangles, so it is found only by the volume that it encloses.
  for (const name of ['head', 'ears', 'handL', 'handR', 'legL', 'legR', 'eyes', 'hat', 'kippah', 'scarf', 'hair', 'knot', 'tzitzis']) for (const { faces, volume, middle } of person.worn[name]?.pieces ?? []) {
    pieces++;
    assert.ok(volume > 0, `${what}: a piece of ${name} with ${faces.length} triangles at ${middle.toArray().map((x) => x.toFixed(2))} is inside out`);
  }
  assert.ok(pieces >= 18, `${what}: only ${pieces} pieces`);
  // The normals agree with the triangles, but for a few where the cloth turns over at a hem.
  for (const [name, part] of Object.entries(person.parts)) {
    const { normal } = part.mesh.geometry.attributes, turn = new THREE.Matrix3().getNormalMatrix(part.mesh.matrixWorld), n = new THREE.Vector3();
    let [wrong, all] = [0, 0];
    for (let t = 0; t < part.index.length; t += 3) {
      const [nx, ny, nz, size] = normalAt(part.rest, part.index[t] * 3, part.index[t + 1] * 3, part.index[t + 2] * 3);
      all += size;
      if ([0, 1, 2].every((k) => { n.fromBufferAttribute(normal, part.index[t + k]); return n.x * nx + n.y * ny + n.z * nz < 0; })) wrong += size;
    }
    assert.ok(turn.determinant() > 0 && wrong / all < 0.01, `${what} ${name}: ${(100 * wrong / all).toFixed(1)}% of it has normals that look inward`);
  }
  return `${pieces} pieces`;
}));

// ---------------------------------------------------------------------------
console.log('3. Baked pictures');

const { default: sharp } = await import('sharp');
const linearOf = Float64Array.from({ length: 256 }, (_, b) => { const c = b / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const pictures = {};
/** The three pictures of a file with the factors of its materials. */
const paint = (kind, tier) => (pictures[`${kind}/${tier}`] ??= (async () => {
  const { gltf, imageOf } = readGlb(fileOf(kind, tier)), person = await personOf(kind, tier);
  const [{ pbrMetallicRoughness: pbr, normalTexture }] = gltf.materials;
  const [colour, normal, orm] = await Promise.all([pbr.baseColorTexture, normalTexture, pbr.metallicRoughnessTexture].map(async (t) => { const { data, info } = await sharp(imageOf(t)).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, W: info.width, H: info.height }; }));
  const metalOf = Object.fromEntries(gltf.materials.map((m) => [m.name.split('_').at(-1), m.pbrMetallicRoughness.metallicFactor ?? 1]));
  const factor = Object.fromEntries(gltf.materials.map((m) => [m.name.split('_').at(-1), m.pbrMetallicRoughness.baseColorFactor ?? [1, 1, 1, 1]]));
  return { person, colour, normal, orm, factor, metalOf };
})());
/**
 * Calls `visit` for each texel whose middle lies in one of the triangles `faces`, with the shares of the three corners in it. The place is a hair beside the middle: the cords of
 * the tzitzis in lite are six texels wide in six strips, whose edges run through the middles, and those would lie in no strip.
 */
const texels = ({ W, H }, part, faces, visit) => {
  for (const t of faces) {
    const [i, j, k] = [part.index[t], part.index[t + 1], part.index[t + 2]];
    const [ax, ay, bx, by, cx, cy] = [part.uv[i * 2] * W, part.uv[i * 2 + 1] * H, part.uv[j * 2] * W, part.uv[j * 2 + 1] * H, part.uv[k * 2] * W, part.uv[k * 2 + 1] * H];
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (!area) continue;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y < Math.min(H, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x < Math.min(W, Math.max(ax, bx, cx)); x++) {
      const [u, v] = [x + 0.502, y + 0.503];
      const wb = ((u - ax) * (cy - ay) - (cx - ax) * (v - ay)) / area, wc = ((bx - ax) * (v - ay) - (u - ax) * (by - ay)) / area, wa = 1 - wb - wc;
      if (wa > 1e-6 && wb > 1e-6 && wc > 1e-6) visit(y * W + x, t, wa, wb, wc);
    }
  }
};
/** The colour that the app shows in the middle of triangle `t`, in linear light, without a dye. */
const colourAt = ({ colour: { data, W, H }, factor }, name, { index, uv }, t) => {
  const [u, v] = [W, H].map((size, axis) => [0, 1, 2].reduce((sum, k) => sum + uv[index[t + k] * 2 + axis] / 3, 0) * size - 0.5), [x, y] = [Math.floor(u), Math.floor(v)];
  return [0, 1, 2].map((c) => factor[name][c] * [[0, 0], [1, 0], [0, 1], [1, 1]].reduce((sum, [i, j]) => sum + (i ? u - x : 1 - u + x) * (j ? v - y : 1 - v + y) * linearOf[data[(Math.min(H - 1, y + j) * W + Math.min(W - 1, x + i)) * 3 + c]], 0));
};
const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const sorted = (list) => Float64Array.from(list).sort();
const share = (list, q) => list[Math.floor(q * (list.length - 1))];
/**
 * The triangles that no eye can meet: those that no side of `SIDES` shows, at rest, from five heights. The sculpt has nothing below the garments that cover
 * them for good, so their pictures are plain.
 */
const unseen = {};
const seenFaces = async (kind, tier) => (unseen[`${kind}/${tier}`] ??= (async () => {
  const person = await personOf(kind, tier), all = Object.fromEntries(Object.keys(person.parts).map((name) => [name, new Set()])), partName = new Map(Object.entries(person.parts).map(([name, part]) => [part, name]));
  for (const rise of [-0.5, 0, 0.5]) for (const turn of SIDES) { const { shown, face, names } = lookFrom(person, turn, rise, { STEP: 0.003 }); shown.forEach((id, i) => { if (id >= 0) all[partName.get(person.worn[names[id]].part)].add(face[i]); }); }
  return all;
})());

await check('pictures: the relief is baked from a sculpt: it is strong, whole, and hardly anywhere the flat (128, 128, 255) of an empty picture', () => everyOne(async (kind, tier, what) => {
  const { person, normal } = await paint(kind, tier), seen = await seenFaces(kind, tier), notes = [];
  for (const name of PARTS[kind]) {
    const tilts = [];
    let [flat, bad] = [0, 0];
    texels(normal, person.parts[name], seen[name], (at) => {
      const [r, g, b] = [0, 1, 2].map((c) => normal.data[at * 3 + c]), [x, y, z] = [r, g, b].map((v) => v / 127.5 - 1), long = Math.hypot(x, y, z);
      // Where the relief is steep, the mean of the directions in a small texel is shorter than one. An empty texel is far shorter still.
      if (long < 0.5 || long > 1.3 || z < -0.1) bad++;
      if (Math.abs(r - 128) <= 1 && Math.abs(g - 128) <= 1) flat++;
      tilts.push(Math.atan2(Math.hypot(x, y), z) * 180 / Math.PI);
    });
    const list = sorted(tilts);
    assert.ok(list.length > (name === 'eyes' ? 300 : 1500), `${what} ${name}: only ${list.length} texels`);
    assert.ok(bad / list.length < 0.01, `${what} ${name}: ${(100 * bad / list.length).toFixed(1)}% of the texels hold no direction`);
    if (name === 'eyes') continue;
    // The cloth of a pressed suit is smoother than linen and wool. A garment without a sculpt below it is flat over more than a quarter of its picture.
    assert.ok(flat / list.length < (kind === 'shlishi_man' && name === 'cloth' ? 0.16 : 0.12), `${what} ${name}: ${(100 * flat / list.length).toFixed(1)}% of the relief is flat`);
    assert.ok(share(list, 0.5) > 2.5 && share(list, 0.9) > 7, `${what} ${name}: the relief turns the light by ${share(list, 0.5).toFixed(1)}° in the middle and ${share(list, 0.9).toFixed(1)}° at the upper tenth`);
    notes.push(`${name} ${share(list, 0.5).toFixed(0)}°/${share(list, 0.9).toFixed(0)}°`);
  }
  return tier === 'hd' ? notes.join(' ') : '';
}));

await check('pictures: shade, roughness and colour change over every part. Cloth is matt (0.8 to 0.95), skin less so (0.5 to 0.7), and the eyes are moist (below 0.15)', () => everyOne(async (kind, tier, what) => {
  const { person, orm, colour, metalOf } = await paint(kind, tier), seen = await seenFaces(kind, tier), notes = [];
  for (const name of PARTS[kind]) {
    const [shade, rough, light, metal] = [[], [], [], []];
    texels(orm, person.parts[name], seen[name], (at) => { shade.push(orm.data[at * 3] / 255); rough.push(orm.data[at * 3 + 1] / 255); metal.push(metalOf[name] * orm.data[at * 3 + 2] / 255); });
    texels(colour, person.parts[name], seen[name], (at) => light.push(luminance([0, 1, 2].map((c) => linearOf[colour.data[at * 3 + c]]))));
    const [s, r, l, m] = [shade, rough, light, metal].map(sorted), wide = (list) => share(list, 0.95) - share(list, 0.05), middle = share(r, 0.5);
    assert.ok(share(m, 0.95) < 0.05, `${what} ${name}: it is metal`);
    if (name === 'eyes') {
      // This part also holds the edges of the lids. What is moist must be the balls between them: one place in each eye, 1 to 4 cm² for a grown person.
      const { still, index } = person.parts.eyes, V = (i) => new THREE.Vector3(still[i * 3], still[i * 3 + 1], still[i * 3 + 2]), wet = { L: [], R: [] }, area = new Map();
      texels(orm, person.parts.eyes, seen.eyes, (at, t) => area.set(t, (area.get(t) ?? 0) + 1));
      texels(orm, person.parts.eyes, seen.eyes, (at, t, ...w) => {
        if (orm.data[at * 3 + 1] / 255 >= 0.15) return;
        const [a, b, c] = [0, 1, 2].map((k) => V(index[t + k])), size = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2 / area.get(t);
        const p = a.clone().multiplyScalar(w[0]).addScaledVector(b, w[1]).addScaledVector(c, w[2]);
        wet[p.x > 0 ? 'L' : 'R'].push({ p, size });
      });
      for (const [side, list] of Object.entries(wet)) {
        const cm2 = 1e4 * list.reduce((sum, { size }) => sum + size, 0), middle = list.reduce((sum, { p }) => sum.addScaledVector(p, 1 / list.length), new THREE.Vector3());
        // In lite an eye is fifty texels, and those on the edge of a lid are half skin.
        assert.ok(cm2 > (tier === 'lite' ? 0.8 : 1) && cm2 < 4, `${what}: dry eyes (${side}: ${cm2.toFixed(2)} cm² are moist)`);
        assert.ok(list.every(({ p }) => p.distanceTo(middle) < 0.02), `${what}: something beside eye ${side} is moist`);
        notes.push(`eye ${side} ${cm2.toFixed(1)} cm² moist`);
      }
      assert.ok(wide(l) > 0.2, `${what}: eyes without an iris`);
      continue;
    }
    assert.ok(wide(s) > 0.12, `${what} ${name}: the shade spans only ${wide(s).toFixed(2)}`);
    assert.ok(share(l, 0.95) / Math.max(1e-3, share(l, 0.05)) > 1.15, `${what} ${name}: one colour everywhere`);
    const [least, most] = name === 'skin' ? [0.5, 0.7] : name === 'hair' ? [0.5, 0.95] : [0.8, 0.96];
    assert.ok(middle > least && middle < most, `${what} ${name}: its roughness is ${middle.toFixed(2)}`);
    assert.ok(share(r, 0.05) > (name === 'skin' ? 0.3 : 0.45), `${what} ${name}: it shines (${share(r, 0.05).toFixed(2)})`);
    notes.push(`${name} ${middle.toFixed(2)}`);
  }
  return tier === 'hd' ? `roughness: ${notes.join(', ')}` : '';
}));

await check('pictures: the back of the nose lies open to the light, and the corners of the eyes lie in shade', () => everyOne(async (kind, tier, what) => {
  const { person, orm } = await paint(kind, tier), { skin, eyes } = person.parts, L = person.large;
  let [eyeX, eyeY, eyeZ] = [0, 0, -Infinity];
  for (let i = 0; i < eyes.n; i++) { eyeX += Math.abs(eyes.still[i * 3]) / eyes.n; eyeY += eyes.still[i * 3 + 1] / eyes.n; eyeZ = Math.max(eyeZ, eyes.still[i * 3 + 2]); }
  const [open, corner] = [[], []];
  texels(orm, skin, person.faces('skin', /^head/), (at, t, ...w) => {
    const [x, y, z] = [0, 1, 2].map((axis) => w.reduce((sum, v, c) => sum + v * skin.still[skin.index[t + c] * 3 + axis], 0)), s = orm.data[at * 3] / 255;
    if (Math.abs(x) < 0.012 * L && y < eyeY - 0.008 * L && y > eyeY - 0.03 * L && z > eyeZ + 0.004) open.push(s);
    if (Math.hypot(Math.abs(x) - eyeX, y - eyeY) < 0.017 * L && z < eyeZ - 0.001 && z > eyeZ - 0.04 * L) corner.push(s);
  });
  assert.ok(open.length > 40 && corner.length > 30, `${what}: ${open.length} and ${corner.length} texels`);
  const quarter = sorted(corner).slice(0, Math.ceil(corner.length / 4)), [lit, dark] = [share(sorted(open), 0.5), quarter.reduce((sum, s) => sum + s, 0) / quarter.length];
  assert.ok(lit > 0.9 && lit - dark > 0.1, `${what}: ${lit.toFixed(2)} on the nose and ${dark.toFixed(2)} at the eye`);
}));

/** How many texels the largest small dark spot in the shade of the part `cloth` has. Such a spot is far darker than a ring round it, a hundredth of the picture away. */
const darkSpot = ({ person, orm: { data, W, H } }) => {
  const shade = new Float32Array(W * H).fill(-1), dark = new Set(), wide = W / 100;
  texels({ W, H }, person.parts.cloth, person.faces('cloth'), (at) => { shade[at] = data[at * 3] / 255; });
  shade.forEach((s, at) => {
    if (s < 0) return;
    const [x, y] = [at % W, Math.floor(at / W)], ring = [];
    for (let k = 0; k < 16; k++) {
      const [i, j] = [Math.round(x + wide * Math.cos((k * Math.PI) / 8)), Math.round(y + wide * Math.sin((k * Math.PI) / 8))];
      if (i >= 0 && j >= 0 && i < W && j < H && shade[j * W + i] >= 0) ring.push(shade[j * W + i]);
    }
    ring.sort((a, b) => a - b);
    if (ring.length >= 12 && s < ring[2] - 0.12 && s < 0.62 * ring[ring.length >> 1]) dark.add(at);
  });
  let largest = 0;
  for (const first of dark) {
    const open = [first];
    let size = 0;
    dark.delete(first);
    while (open.length) { const at = open.pop(); size++; for (const by of [1, W - 1, W, W + 1]) for (const next of [at - by, at + by]) if (dark.delete(next)) open.push(next); }
    largest = Math.max(largest, size);
  }
  return largest;
};
/** The first bake of the gown had slits of 19, 16 and 8 texels. */
const SPOT = 7;
const LONG = PEOPLE.filter((kind) => kind !== SHLISHI);

// A bake can leave hard slits in the shade at the bottom of a pleat. In the app they look like small tears. The suit has no pleats, and its buttons have shade under them.
await check('pictures: the shade of the gown and of the tunic has no small dark slits or spots', async () => {
  const notes = [];
  for (const kind of LONG) for (const tier of ['master', 'lite', 'hd']) { const n = darkSpot(await paint(kind, tier)); assert.ok(n <= SPOT, `${kind} ${tier}: a dark spot of ${n} texels`); notes.push(`${kind} ${tier} ${n}`); }
  return `texels in the largest: ${notes.join(', ')}`;
});

/**
 * The breaks in the relief of a robe: between the hem and the hips, on the outer cloth, how many texels lean by more than 25 degrees against the next one below. The pleats
 * run from the top down, so along them the relief changes slowly. Where a ray of the bake meets nothing, or the wrong side of a fold, it breaks off, and one sees dashes and pale spots.
 */
const breaks = ({ person, normal: { data, W, H } }) => {
  const { part, faces } = person.worn.gown, { still, index } = part, L = person.large, own = new Uint8Array(W * H), low = Math.min(...Array.from(faces, (t) => still[index[t] * 3 + 1]));
  const outer = Array.from(faces).filter((t) => { const c = [0, 1, 2].map((k) => index[t + k] * 3), n = normalAt(still, ...c); return n[0] * still[c[0]] + n[2] * still[c[0] + 2] > 0; });
  // The seam of the hem is a ridge, and it lies in the lowest 3.5 cm.
  texels({ W, H }, part, outer, (at, t, ...w) => { const y = [0, 1, 2].reduce((sum, k) => sum + w[k] * still[index[t + k] * 3 + 1], 0) - low; if (y > 0.035 * L && y < 0.62 * L) own[at] = 1; });
  const lean = (at) => { const v = [0, 1, 2].map((c) => data[at * 3 + c] / 127.5 - 1), l = Math.hypot(...v); return v.map((x) => x / l); };
  let [n, all] = [0, 0];
  for (let at = 0; at < W * (H - 1); at++) if (own[at] && own[at + W]) { all++; const [a, b] = [lean(at), lean(at + W)]; if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < Math.cos((25 * Math.PI) / 180)) n++; }
  assert.ok(all > 1e5, `${all} texels`);
  return n;
};
/** Whole bakes have none. One whose rays began inside the pleats had 276 in the master and 166 in hd. */
const BREAKS = 3;
await check('pictures: the relief of the gown and of the tunic does not break off in the pleats', async () => {
  const notes = [];
  for (const kind of LONG) for (const tier of ['master', 'hd']) { const n = breaks(await paint(kind, tier)); notes.push(`${kind} ${tier} ${n}`); assert.ok(n <= BREAKS, `${kind} ${tier}: ${n} breaks`); }
  return `breaks: ${notes.join(', ')}`;
});

/**
 * The folds in the sleeves round the elbows, from the picture of the relief: how far the cloth leans to the hand or to the shoulder, against the flat face under it. `steep` is the
 * angle that one texel in a thousand goes beyond, in degrees, and `bands` how far all the cloth leans in rings round the arm, as its mean lean in each centimetre of the way, on the
 * front and on the back of the arm.
 */
const elbowFolds = ({ person, normal }, side) => {
  const { part, faces } = person.worn[`sleeve${side}`], P = part.still, elbow = person.joint[`forearm${side}`], hand = person.joint[`hand${side}`], way = hand.clone().sub(elbow).normalize(), leans = [], rings = new Map();
  const [p, q, n, t, b, l] = Array.from({ length: 6 }, () => new THREE.Vector3()), corner = [0, 1, 2].map(() => new THREE.Vector3());
  texels(normal, part, faces, (at, face, ...w) => {
    const ids = [0, 1, 2].map((k) => part.index[face + k]);
    ids.forEach((i, k) => corner[k].fromArray(P, i * 3));
    p.set(0, 0, 0); corner.forEach((c, k) => p.addScaledVector(c, w[k]));
    const along = p.clone().sub(elbow).dot(way) / person.large;
    // Further up, the sleeve lies against the coat.
    if (Math.abs(along) > 0.09) return;
    const [u1, v1, u2, v2] = [1, 2].flatMap((k) => [part.uv[ids[k] * 2] - part.uv[ids[0] * 2], part.uv[ids[k] * 2 + 1] - part.uv[ids[0] * 2 + 1]]), det = u1 * v2 - u2 * v1;
    if (Math.abs(det) < 1e-14) return;
    p.subVectors(corner[1], corner[0]); q.subVectors(corner[2], corner[0]); n.crossVectors(p, q).normalize();
    // The picture has its rows from the top down, and green leans up.
    t.copy(p).multiplyScalar(v2 / det).addScaledVector(q, -v1 / det); t.addScaledVector(n, -n.dot(t)).normalize();
    b.copy(q).multiplyScalar(u1 / det).addScaledVector(p, -u2 / det).negate(); b.addScaledVector(n, -n.dot(b)).addScaledVector(t, -t.dot(b)).normalize();
    const [r, g, z] = [0, 1, 2].map((c) => normal.data[at * 3 + c] / 127.5 - 1);
    l.set(0, 0, 0).addScaledVector(t, r).addScaledVector(b, g).addScaledVector(n, z).normalize();
    if (n.z * n.z < 0.1) return;
    const lean = (Math.asin(THREE.MathUtils.clamp(l.dot(way), -1, 1)) - Math.asin(THREE.MathUtils.clamp(n.dot(way), -1, 1))) * (180 / Math.PI), key = `${n.z > 0 ? 'front' : 'back'} ${Math.floor((along + 0.09) / 0.01)}`, ring = rings.get(key) ?? rings.set(key, [0, 0]).get(key);
    leans.push(Math.abs(lean)); ring[0] += lean; ring[1]++;
  });
  const profile = ['front', 'back'].flatMap((of) => Array.from({ length: 18 }, (_, i) => { const [sum, count] = rings.get(`${of} ${i}`) ?? [0, 0]; return count > 12 ? sum / count : 0; }));
  return { n: leans.length, steep: share(sorted(leans), 0.999), bands: Math.hypot(...profile) / Math.sqrt(profile.length), profile };
};
/** How alike two rows of numbers are: 1 when they rise and fall together. */
const alike = (a, b) => { const [p, q] = [a, b].map((list) => { const mean = list.reduce((x, y) => x + y, 0) / list.length; return list.map((x) => x - mean); }); return p.reduce((sum, x, i) => sum + x * q[i], 0) / (Math.hypot(...p) * Math.hypot(...q)); };
/** The most that the cloth may lean at the elbow, in degrees: a texel in a thousand, and whole rings round the arm. */
const [STEEP, BANDS] = [30, 3];
if (PEOPLE.includes(SHLISHI)) await check('pictures: the sleeves of the suit have soft folds at the elbows, no row of bands round the arm, and the left one is no mirror of the right one', async () => {
  const notes = [];
  for (const tier of TIERS) {
    const made = await paint(SHLISHI, tier), [left, right] = ['L', 'R'].map((side) => elbowFolds(made, side)), same = alike(left.profile, right.profile);
    for (const [side, { n, steep, bands }] of [['left', left], ['right', right]]) assert.ok(n > 800 && steep > 2 && steep < STEEP && bands < BANDS, `${tier}: ${n} texels of the ${side} sleeve lean by up to ${steep.toFixed(1)}°, in bands by ${bands.toFixed(2)}°`);
    assert.ok(same < 0.7, `${tier}: the folds of the two sleeves are alike by ${same.toFixed(2)}`);
    notes.push(`${tier}: ${left.steep.toFixed(1)}° and ${right.steep.toFixed(1)}°, in bands ${left.bands.toFixed(2)}° and ${right.bands.toFixed(2)}°, alike by ${same.toFixed(2)}`);
  }
  return notes.join('; ');
});
await check('pictures: no two places of the body share a place of the picture, but for the left and right of a pair, a cloth and its lining, and the four tzitzis', () => everyOne(async (kind, tier, what) => {
  const { person, normal } = await paint(kind, tier), owner = new Float32Array(normal.W * normal.H * 3).fill(NaN), cords = new Set(person.worn.tzitzis?.faces ?? []);
  let [twice, all] = [0, 0];
  for (const name of PARTS[kind]) {
    const part = person.parts[name];
    for (const u of part.uv) assert.ok(u > -1e-4 && u < 1 + 1e-4, `${what} ${name}: a corner at ${u}`);
    texels(normal, part, person.faces(name), (at, t, ...w) => {
      all++;
      if (part === person.worn.tzitzis?.part && cords.has(t)) return;
      const p = [0, 1, 2].map((axis) => w.reduce((sum, v, c) => sum + v * part.still[part.index[t + c] * 3 + axis], 0)), q = owner.subarray(at * 3, at * 3 + 3);
      if (!Number.isNaN(q[0]) && Math.min(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), Math.hypot(p[0] + q[0], p[1] - q[1], p[2] - q[2])) > 0.02) twice++;
      q.set(p);
    });
  }
  assert.ok(twice / all < 0.004, `${what}: ${(100 * twice / all).toFixed(2)}% of the texels show two places of the body`);
}));

await check('pictures: the head, the face, the eyes and the headwear get at least 2.5 times as many texels for each centimetre as the back and the hem', () => everyOne(async (kind, tier, what) => {
  const { person, normal: { W, H } } = await paint(kind, tier), L = person.large;
  /** Texels for each centimetre, over the faces of these pieces whose middle and direction are wanted. */
  const density = (names, wanted = () => true) => {
    let [inPicture, onBody] = [0, 0];
    for (const { part: { index, uv, still }, faces } of names.map((name) => person.worn[name])) for (const t of faces) {
      const [a, b, c] = [index[t], index[t + 1], index[t + 2]], [nx, ny, nz, size] = normalAt(still, a * 3, b * 3, c * 3), middle = [0, 1, 2].map((k) => (still[a * 3 + k] + still[b * 3 + k] + still[c * 3 + k]) / 3 / L);
      if (!wanted(...middle, nx, ny, nz)) continue;
      onBody += size * 1e4;
      inPicture += Math.abs((uv[b * 2] - uv[a * 2]) * (uv[c * 2 + 1] - uv[a * 2 + 1]) - (uv[c * 2] - uv[a * 2]) * (uv[b * 2 + 1] - uv[a * 2 + 1])) / 2 * W * H;
    }
    assert.ok(onBody > 1, `${what}: nothing of ${names} is there`);
    return Math.sqrt(inPicture / onBody);
  };
  const outer = { [MAN]: ['tallis', 'gown'], [WOMAN]: ['gown', 'gown'], [SHLISHI]: ['jacket', 'trousers'] }[kind], wear = { [MAN]: 'hat', [WOMAN]: 'scarf', [SHLISHI]: 'kippah' }[kind];
  const plain = { back: density([outer[0]], (x, y, z, nx, ny, nz) => nz < -0.5 && y > 0.9 && y < 1.3), hem: density([outer[1]], (x, y, z, nx, ny, nz) => y > 0.12 && y < 0.45 && Math.hypot(nx, nz) > 0.8) };
  const favoured = { head: density(['head'], (x, y) => y > 1.5), face: density(['head'], (x, y, z, nx, ny, nz) => y > 1.5 && z > 0.05 && nz > 0.3), eyes: density(['eyes'], (x, y, z, nx, ny, nz) => nz > 0.5), headwear: density([wear], (x, y, z, nx, ny) => ny > -0.5) };
  const most = Math.max(...Object.values(plain)), text = Object.entries({ ...favoured, ...plain }).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ');
  for (const [place, n] of Object.entries(favoured)) assert.ok(n >= 2.5 * most, `${what}: the ${place} gets ${(n / most).toFixed(2)} times the texels of the plain cloth (${text})`);
  return tier === 'hd' ? `${Object.entries(favoured).map(([k, v]) => `${k} ${(v / most).toFixed(1)}×`).join(', ')}` : '';
}));

// ---------------------------------------------------------------------------
console.log('4. Dress');

const wanted = (words) => !ONLY || new RegExp(ONLY, 'i').test(words);
const MEN = PEOPLE.filter((kind) => kind !== WOMAN), HERS = PEOPLE.filter((kind) => kind === WOMAN);



await check('dress: each man has exactly four tzitzis: single cords that hang down from a corner, one before and one behind on each side, and touch what holds them', () => everyFile(async (kind, tier, what) => {
  if (kind === WOMAN) { const { worn } = await personOf(kind, tier); assert.ok(!worn.tzitzis && !worn.belt && !worn.ends, `${what}: ${Object.keys(worn)}`); return ''; }
  const person = await personOf(kind, tier), { worn } = person, places = new Set(), notes = [];
  assert.equal(worn.tzitzis?.pieces.length, 4, `${what}: ${worn.tzitzis?.pieces.length} tzitzis`);
  const holder = worn[kind === MAN ? 'tallis' : 'trousers'], over = worn[kind === MAN ? 'tallis' : 'jacket'];
  for (const { faces, size, middle } of worn.tzitzis.pieces) {
    const cord = cornersOf(person, { part: worn.tzitzis.part, faces }), low = Math.min(...cord.map((p) => p.y)), high = Math.max(...cord.map((p) => p.y)), top = cord.filter((p) => p.y > high - 0.02);
    places.add(`${middle.x > 0 ? 'left' : 'right'} ${middle.z > 0 ? 'before' : 'behind'}`);
    // One cord with its knots, no tassel: long, and nowhere thicker than a finger.
    assert.ok(high - low > 0.25 && high - low < 0.38, `${what}: a cord of ${mm(high - low)} mm`);
    for (let y = low; y < high - 0.02; y += 0.02) { const ring = cord.filter((p) => Math.abs(p.y - y - 0.01) < 0.0101); if (!ring.length) continue; const box = new THREE.Box3().setFromPoints(ring); assert.ok(box.max.x - box.min.x < 0.032 && box.max.z - box.min.z < 0.032, `${what}: a cord is ${mm(Math.max(box.max.x - box.min.x, box.max.z - box.min.z))} mm wide at ${y.toFixed(2)} m`); }
    assert.equal(distance({ part: worn.tzitzis.part, faces }, holder), 0, `${what}: a cord hangs free of what holds it`);
    const cloth = cornersOf(person, over);
    if (kind === MAN) {
      // It hangs at a corner of the cloth: no other place of its hem, before or behind, lies farther out and lower.
      const near = new THREE.Vector3(); for (const p of top) near.addScaledVector(p, 1 / top.length);
      const side = cloth.filter((p) => Math.sign(p.z) === Math.sign(near.z) && Math.sign(p.x) === Math.sign(near.x)), hem = side.filter((p) => p.y < Math.min(...side.map((q) => q.y)) + 0.05);
      assert.ok(Math.min(...hem.map((p) => p.distanceTo(near))) < 0.045, `${what}: a cord hangs ${mm(Math.min(...hem.map((p) => p.distanceTo(near))))} mm from the hem`);
      notes.push(mm(size.y));
    } else {
      // They come out from under the jacket, at his two sides.
      const hem = Math.min(...cloth.map((p) => p.y));
      assert.ok(hem - low > 0.15 && Math.abs(middle.x) > 0.12, `${what}: a cord is seen for ${mm(hem - low)} mm, ${mm(Math.abs(middle.x))} mm from the middle`);
    }
  }
  assert.deepEqual([...places].sort(), ['left before', 'left behind', 'right before', 'right behind'], what);
}, FILES));

await check('dress: white and techeiles in the tzitzis of the Second Temple, white ones today, all lighter than what they hang on', () => everyFile(async (kind, tier, what) => {
  if (kind === WOMAN) return '';
  const { person, colour, factor } = await paint(kind, tier), { part, pieces } = person.worn.tzitzis, name = kind === MAN ? 'trim' : 'shirt', notes = [];
  for (const { faces } of pieces) {
    let [white, blue, all] = [0, 0, 0];
    texels(colour, part, faces, (at) => { const [r, g, b] = [0, 1, 2].map((c) => factor[name][c] * linearOf[colour.data[at * 3 + c]]); all++; if (luminance([r, g, b]) > 0.3 && b > 0.5 * r) white++; if (b > 2 * r && b > 1.3 * g) blue++; });
    assert.ok(all > 60 && white / all > 0.3, `${what}: only ${(100 * white / all).toFixed(0)}% of ${all} texels are white`);
    if (kind === MAN) assert.ok(blue / all > 0.08 && blue / all < 0.6, `${what}: ${(100 * blue / all).toFixed(0)}% techeiles`); else assert.equal(blue, 0, `${what}: a blue thread`);
    notes.push(`${(100 * white / all).toFixed(0)}/${(100 * blue / all).toFixed(0)}%`);
  }
  return tier === 'hd' ? `white/techeiles ${notes.join(' ')}` : '';
}, FILES));

await check('dress: the hems of the tallis and the ends of the sash are smooth: nothing hangs from them but the four tzitzis, and no fringe is painted on them', () => everyFile(async (kind, tier, what) => {
  if (kind !== MAN) return '';
  const { person, colour } = await paint(kind, tier), { worn } = person, notes = [];
  // Every piece is known, so there is no other cord.
  assert.deepEqual(['belt', 'knot', 'ends', 'tzitzis'].map((name) => worn[name].pieces.length), [1, 1, 2, 4], what);
  assert.equal(person.pieces('trim').length, 8, what);
  assert.equal(person.pieces('mantle').length, 1 + worn.tallis.pieces.length, what);
  let panels = 0;
  for (const name of ['tallis', 'ends']) for (const { faces } of worn[name].pieces) {
    const { part } = worn[name], corners = cornersOf(person, { part, faces }), low = Math.min(...corners.map((p) => p.y)), box = new THREE.Box3().setFromPoints(corners);
    const { panels: n, falls } = hemOf(person, { part, faces });
    panels += n;
    assert.equal(falls.length, 0, `${what}: the hem of ${name} goes up and down: ${falls[0]}`);
    // Its lowest three centimetres have one colour all along. Threads with gaps between them would be stripes.
    const stripes = new Map();
    texels(colour, part, faces, (at, t, ...w) => { const [x, y] = [0, 1].map((axis) => w.reduce((sum, v, c) => sum + v * part.still[part.index[t + c] * 3 + axis] / person.large, 0)); if (y > low + 0.03 || normalAt(part.still, part.index[t] * 3, part.index[t + 1] * 3, part.index[t + 2] * 3)[1] < -0.7) return; const key = `${Math.round(x / 0.002)}`, of = stripes.get(key) ?? stripes.set(key, [0, 0]).get(key); of[0] += luminance([0, 1, 2].map((c) => linearOf[colour.data[at * 3 + c]])); of[1]++; });
    const light = [...stripes.entries()].filter(([, [, n]]) => n > 2).sort((a, b) => a[0] - b[0]).map(([, [sum, n]]) => sum / n), steps = sorted(light.slice(1).map((x, i) => Math.abs(x - light[i]) / Math.max(x, light[i])));
    assert.ok(light.length > 4 && share(steps, 0.9) < 0.2, `${what}: ${name} has stripes at its hem: ${light.length} columns, ${share(steps, 0.9)?.toFixed(2)}`);
    notes.push(share(steps, 0.9).toFixed(2));
    assert.ok(box.max.y - box.min.y > 0.2);
  }
  assert.ok(panels >= 5, `${what}: only ${panels} hems`);
  return tier === 'hd' ? `from one 2 mm to the next the colour changes by at most ${notes.sort().at(-1)}` : '';
}, FILES));

await check('dress: the gown of the woman has no belt and widens from the chest to the ground: in steps of 2 cm it never gets narrower by more than half a millimetre', () => everyFile(async (kind, tier, what) => {
  if (kind !== WOMAN) return '';
  const { rings, girths, hem } = silhouette(await personOf(kind, tier));
  assert.ok(rings.length > 55, `${what}: ${rings.length} rings`);
  for (let i = 1; i < rings.length; i++) for (const [name, k] of [['girth', 'girth'], ['width from the front', 'wide']]) assert.ok(rings[i][k] - rings[i - 1][k] > -0.0005, `${what}: at ${rings[i].y.toFixed(2)} m the ${name} is ${mm(rings[i - 1][k] - rings[i][k])} mm less than 2 cm above it`);
  const { bust, waist, hips, foot } = girths;
  assert.ok(bust < waist && waist < hips && hips < foot && foot > 1.4 * waist, `${what}: ${JSON.stringify(girths)}`);
  assert.ok(hem < 0.02, `${what}: the hem ends ${mm(hem)} mm above the ground`);
  return tier === 'hd' ? `chest ${bust.toFixed(2)} m, waist ${waist.toFixed(2)} m, hips ${hips.toFixed(2)} m, hem ${foot.toFixed(2)} m` : '';
}, FILES));

const HER_TIERS = HERS.length ? TIERS : [], pavement = {};
for (const tier of HER_TIERS) if (wanted(`dress: pavement: ${tier}: `)) { pavement[tier] = Promise.all([0, 1, 2, 3].map((n) => queued({ task: 'covered', kind: WOMAN, tier, share: n, shares: 4 }))); pavement[tier].catch(() => {}); }
for (const tier of HER_TIERS) await check(`dress: pavement: ${tier}: an eye 25 mm above the pavement sees no skin of the woman from inside her hem, and from outside, as from every side, only her face and hands, in all moves`, async () => {
  const parts = await (pavement[tier] ?? Promise.reject(new Error('not measured'))), sum = (of) => parts.reduce((n, p) => n + of(p), 0), bare = parts.flatMap((p) => Object.entries(p.bare));
  assert.equal(sum((p) => p.count.moments), Math.ceil((MOMENTS - 1) / 4));
  assert.ok(sum((p) => p.count.inside) > 8 * sum((p) => p.count.moments), `only ${sum((p) => p.count.inside)} eyes inside the hem`);
  assert.ok(sum((p) => p.seen.hand) > 1000 && sum((p) => p.seen.face) > 300, 'the eye outside sees neither face nor hands: the picture is wrong');
  assert.ok(sum((p) => p.count.cloth) > 1e6);
  assert.equal(bare.length, 0, bare.map(([where, { n, pose, how }]) => `${where}: ${n} times, first ${pose}, ${how}`).join('\n'));
  return `${sum((p) => p.count.moments)} moments, ${sum((p) => p.count.eyes)} eyes on the pavement, ${sum((p) => p.count.inside)} of them inside the hem, and ${sum((p) => p.count.views)} views from the side`;
});

/** What may stay open, in cm² of the largest gap that one side shows: a line at the edge of a thin cloth, no window. Nothing at a head. */
const OPEN = 1.5;
await check('dress: one sees through nobody: from 24 sides and five heights, hardly any place shows the back of a cloth first, and none at the head', () => everyFile(async (kind, tier, what) => {
  const all = openings(await personOf(kind, tier));
  for (const [name, { area, at, turn, rise }] of Object.entries(all)) assert.ok(area < (/^(?:hat|kippah|scarf|shawl|head|hair|hand)/.test(name) ? 0.2 : OPEN), `${what}: ${area.toFixed(1)} cm² of ${name} are open from ${turn}° and ${rise}, at ${at.map((x) => x.toFixed(2))}`);
  return Object.entries(all).map(([name, { area }]) => `${name} ${area.toFixed(1)} cm²`).join(', ');
}, FILES));

/**
 * Looking level at a robe or at trousers from 24 sides, below the hips: how many cm², from the worst side, show a leg above the hem, or the far side of the
 * robe from within. An eye that looks through a notch in a hem sees one of these.
 */
const notches = (person) => {
  const L = person.large, cloth = person.worn.gown ?? person.worn.trousers, robe = Boolean(person.worn.gown), of = robe ? 'gown' : 'trousers', most = { area: 0 };
  const hem = Math.min(...Array.from(cloth.faces, (t) => Math.min(...[0, 1, 2].map((k) => cloth.part.still[cloth.part.index[t + k] * 3 + 1]))));
  const { still, index } = cloth.part, inward = (t) => { const [a, b, c] = [0, 1, 2].map((k) => index[t + k] * 3), n = normalAt(still, a, b, c); return n[0] * still[a] + n[2] * still[a + 2] < 0; };
  let seen = 0;
  for (const turn of SIDES) {
    const { W, H, STEP, names, shown, face, front, place } = lookFrom(person, turn, 0);
    let n = 0, at = null;
    for (let i = 0; i < W * H; i++) {
      if (shown[i] < 0) continue;
      const name = names[shown[i]], spot = place(i);
      // Trousers are cut higher over the instep than at the heel.
      if (spot[1] < hem + (robe ? 0.012 : 0.045) * L || spot[1] > 0.6 * L) continue;
      if (name === of) seen++;
      if (/^leg/.test(name) || (robe && name === of && front[i] < 0 && inward(face[i]))) { n++; at ??= spot; }
    }
    if (n * STEP * STEP * 1e4 > most.area) Object.assign(most, { area: n * STEP * STEP * 1e4, turn: Math.round((turn * 180) / Math.PI), at });
  }
  assert.ok(seen > 1e4, `${seen} points of the ${of}`);
  return most;
};
await check('dress: each robe and the trousers are whole down to the hem: looking level from 24 sides, no leg and no inside of the cloth is seen above it', () => everyFile(async (kind, tier, what) => {
  const { area, turn, at } = notches(await personOf(kind, tier));
  assert.ok(area < 0.2, `${what}: ${area.toFixed(1)} cm² are seen through the hem from ${turn}°, first at ${at?.map((x) => x.toFixed(2))}`);
  return `${area.toFixed(1)} cm²`;
}, FILES));

await check('dress: the lining of each robe lies inside it: from 24 sides it comes through the cloth nowhere, and none of its faces cuts one of the cloth. The checks of movement, street and road ask the same of each pose', () => everyFile(async (kind, tier, what) => {
  if (kind === SHLISHI) return '';
  const person = await personOf(kind, tier), { n, at } = throughRobe(person), { look, lining } = layersOf(person);
  assert.equal(n, 0, `${what}: the lining comes through at ${n} points, first at ${at?.map((x) => x.toFixed(2))}`);
  assert.equal(look().n, 0, `${what}: the lining cuts the cloth`);
  return `0 points, 0 of ${lining.faces.length} faces`;
}, FILES));

/** How far, in mm, the hem of the tallis goes up at the worst of its corners: the lowest place of each side edge, against the lowest place of its piece of the cloth. */
const roundest = ({ worn: { tallis: { part, faces } }, large: L }) => {
  const { still } = part, low = [...new Set(Array.from(faces, (t) => [0, 1, 2].map((k) => part.index[t + k])).flat())].map((i) => [0, 1, 2].map((k) => still[i * 3 + k] / L)).filter(([, y]) => y < 0.8);
  let most = 0, sides = 0;
  for (const own of [([x, , z]) => z > 0 && x > 0, ([x, , z]) => z > 0 && x < 0, ([, , z]) => z < 0]) {
    const cloth = low.filter(own).map(([x, y, z]) => ({ y, turn: z > 0 ? Math.atan2(x, z) : Math.atan2(x, -z) })), hem = Math.min(...cloth.map(({ y }) => y)), turns = cloth.map(({ turn }) => turn);
    // A side edge is a hand's breadth or more from the other one, and its places lie within 1.5 cm of it.
    assert.ok(cloth.length > 6 && Math.max(...turns) - Math.min(...turns) > 0.3);
    for (const edge of [Math.min(...turns), Math.max(...turns)]) { sides++; most = Math.max(most, (Math.min(...cloth.filter(({ turn }) => Math.abs(turn - edge) < 0.05).map(({ y }) => y)) - hem) * 1000); }
  }
  assert.equal(sides, 6);
  return most;
};
if (PEOPLE.includes(MAN)) await check('dress: the tallis is a cloth with square corners: at none of them does its hem go up by more than 15 mm', async () => {
  const notes = [];
  for (const tier of FILES) { const up = roundest(await personOf(MAN, tier)); assert.ok(up <= 15, `${tier}: the hem goes up by ${up.toFixed(1)} mm at a corner`); notes.push(`${tier} ${up.toFixed(1)} mm`); }
  return notes.join(', ');
});

await check('dress: the lining under each robe ends in one corner of the mesh, with one place and one set of bones, so nothing can pull it open', () => everyFile(async (kind, tier, what) => {
  if (kind === SHLISHI) return '';
  const person = await personOf(kind, tier), { part, faces } = person.worn.inlay ?? person.worn.gown, L = person.large, { still } = part;
  // Inside the robe, between the shins and the hips, nothing else comes within 2 cm of the middle.
  const middle = new Set(Array.from(faces, (t) => [0, 1, 2].map((k) => part.index[t + k])).flat().filter((i) => Math.hypot(still[i * 3], still[i * 3 + 2]) / L < 0.02 && still[i * 3 + 1] / L < 0.9));
  assert.equal(middle.size, 1, `${what}: ${middle.size} corners in the middle of the lining`);
  const [tip] = middle, round = Array.from(faces).filter((t) => [0, 1, 2].some((k) => part.index[t + k] === tip)), next = new Map();
  // Its faces go round that corner once, each beside the next.
  for (const t of round) { const [a, b, c] = [0, 1, 2].map((k) => part.index[t + k]), [p, q] = a === tip ? [b, c] : b === tip ? [c, a] : [a, b], at = (i) => [0, 1, 2].map((k) => still[i * 3 + k].toFixed(6)).join(); next.set(at(p), at(q)); }
  let [way, n] = [[...next.keys()][0], 0]; const first = way; do { way = next.get(way); n++; } while (way && way !== first && n <= next.size);
  assert.ok(way === first && n === round.length && n >= 8, `${what}: ${n} of ${round.length} faces go round the middle of the lining`);
  return `${n} faces`;
}));

await check('dress: what is fastened touches at rest, in the masters as in both tiers', () => everyFile(async (kind, tier, what) => {
  const person = await personOf(kind, tier), { worn } = person;
  for (const [a, b] of FASTENED[kind]) {
    // The lining shares its corners with the turned hem, to the last digit in some files. There the two are one piece, which looks inward too.
    if (a === 'inlay' && !worn.inlay) { let inward = 0; for (const f of worn.gown.faces) { const [x, y, z] = [0, 1, 2].map((k) => worn.gown.part.index[f + k] * 3), n = normalAt(worn.gown.part.still, x, y, z); if (n[0] * worn.gown.part.still[x] + n[2] * worn.gown.part.still[x + 2] < 0) inward += n[3]; } assert.ok(inward > 0.5, `${what}: only ${inward.toFixed(2)} m² of the robe look inward`); continue; }
    assert.ok(worn[a] && worn[b], `${what}: no ${worn[a] ? b : a}`); for (const { faces } of worn[a].pieces) { const far = distance({ part: worn[a].part, faces }, worn[b]); assert.equal(far, 0, `${what}: ${a} is ${mm(far)} mm from ${b}`); } }
  return tier === 'master' ? FASTENED[kind].map((two) => two.join('/')).join(' ') : '';
}, FILES));

/** Whether another piece has a corner at this place. */
const besides = ({ worn }, own, p) => Object.values(worn).some(({ part, faces }) => faces !== own && faces.some((t) => [0, 1, 2].some((k) => { const i = part.index[t + k] * 3; return Math.hypot(part.still[i] - p.x, part.still[i + 1] - p.y, part.still[i + 2] - p.z) < 1.5e-4; })));
/** Whether an eye anywhere outside sees this place: from it one of 200 directions leads out past everything the person is and wears. */
const inSight = ({ worn }, from) => Array.from({ length: 200 }, (_, i) => { const y = 1 - (i + 0.5) / 100, r = Math.sqrt(1 - y * y); return new THREE.Vector3(r * Math.cos(i * 2.39996), y, r * Math.sin(i * 2.39996)); })
  .some((d) => Object.values(worn).every(({ part, faces }) => faces.every((t) => !(meets(part.still, part.index[t] * 3, part.index[t + 1] * 3, part.index[t + 2] * 3, from.x, from.y, from.z, d.x, d.y, d.z) > 1e-4))));

await check('dress: no pinhole: where a part of the body or a cord closes to a point, at the toes, the heel, the fingers, the crown and the ends of the tzitzis, it is closed', () => everyOne(async (kind, tier, what) => {
  const person = await personOf(kind, tier);
  let [loops, widest] = [0, 0];
  for (const [name, { part, faces }] of Object.entries(person.worn)) {
    // Corners at one place are one corner, whatever their place in the picture.
    const at = (i) => new THREE.Vector3(part.still[i * 3], part.still[i * 3 + 1], part.still[i * 3 + 2]), one = new Map(), idOf = (i) => { const p = at(i), key = p.toArray().map((v) => Math.round(v * 5e4)).join(); if (!one.has(key)) one.set(key, { id: one.size, p }); return one.get(key); };
    const edges = new Map();
    for (const t of faces) {
      const c = [0, 1, 2].map((k) => idOf(part.index[t + k]));
      for (const [a, b] of [[c[0], c[1]], [c[1], c[2]], [c[2], c[0]]]) if (a !== b) { const key = a.id < b.id ? `${a.id}/${b.id}` : `${b.id}/${a.id}`; edges.set(key, edges.has(key) ? null : [a, b]); }
    }
    const next = new Map(), toward = new Map();
    for (const e of edges.values()) if (e) (toward.get(e[0]) ?? toward.set(e[0], []).get(e[0])).push(e[1]);
    for (const e of edges.values()) if (e) for (const [a, b] of [e, [e[1], e[0]]]) (next.get(a) ?? next.set(a, []).get(a)).push(b);
    const met = new Set();
    for (const start of next.keys()) {
      if (met.has(start)) continue;
      const ring = [start]; met.add(start);
      for (const p of ring) for (const q of next.get(p)) if (!met.has(q)) { met.add(q); ring.push(q); }
      const middle = ring.reduce((sum, { p }) => sum.addScaledVector(p, 1 / ring.length), new THREE.Vector3()), across = 2 * Math.max(...ring.map(({ p }) => p.distanceTo(middle)));
      // The area of the opening, along the ring from corner to corner.
      const open = new THREE.Vector3();
      for (const p of ring) for (const q of next.get(p)) if (toward.get(p)?.includes(q)) open.add(p.p.clone().sub(middle).cross(q.p.clone().sub(middle)));
      const mm2 = open.length() * 0.5e6;
      loops++;
      // Where the hair ends and the skin begins, two meshes share a border: that is no hole.
      if (across > 0.02 || ring.every(({ p }) => besides(person, faces, p)) || !inSight(person, middle)) continue;
      widest = Math.max(widest, mm2);
      assert.ok(mm2 < 0.2, `${what} ${name}: a hole of ${mm2.toFixed(1)} mm² at ${middle.toArray().map((v) => v.toFixed(3))}`);
    }
  }
  assert.ok(loops > 10, `${what}: only ${loops} edges`);
  return tier === 'hd' ? `the widest ${widest.toFixed(2)} mm²` : '';
}));

// ---------------------------------------------------------------------------
console.log('5. Movement');

/** All files are measured at once, and each check below waits for its own. */
const SHARES = 4, replays = {};
for (const kind of PEOPLE) for (const tier of FILES) if (wanted(`movement: ${kind} ${tier}: `)) { replays[`${kind} ${tier}`] = Promise.all(Array.from({ length: SHARES }, (_, share) => queued({ task: 'movement', kind, tier, share, shares: SHARES }))); replays[`${kind} ${tier}`].catch(() => {}); }
for (const kind of PEOPLE) for (const tier of FILES) await check(`movement: ${kind} ${tier}: in ${MOMENTS} frames no hand, leg or garment cuts another one outside its seam, ${kind === SHLISHI ? '' : 'the lining of the robe stays inside it, '}and what is fastened stays fastened`, async () => {
  const parts = await (replays[`${kind} ${tier}`] ?? Promise.reject(new Error('not measured')));
  assert.equal(parts.reduce((n, p) => n + p.moments, 0), MOMENTS);
  const found = {};
  for (const one of parts.flatMap((p) => p.found)) { const key = `${one.a} and ${one.b}`, of = (found[key] ??= { ...one, n: 0, frames: 0, poses: {} }); of.frames += one.frames; for (const [p, n] of Object.entries(one.poses)) of.poses[p] = Math.max(of.poses[p] ?? 0, n); if (one.n > of.n) Object.assign(of, { n: one.n, pose: one.pose, where: one.where }); }
  const loose = {};
  for (const [name, { far, pose }] of parts.flatMap((p) => Object.entries(p.loose))) if (far > (loose[name]?.far ?? -1)) loose[name] = { far, pose };
  const list = Object.values(found).sort((a, b) => b.frames - a.frames).map(({ a, b, n, frames, pose, where, poses }) => `${a} and ${b} cut in ${frames} frames, at most ${n} times: ${pose}, at ${where} of ${a}. ${Object.entries(poses).map(([p, k]) => `${p}: ${k}`).join(', ')}`);
  const open = Object.entries(loose).filter(([, { far }]) => far > 0).map(([name, { far, pose }]) => `${name}: ${(far * 1000).toFixed(3)} mm, ${pose}`);
  const views = parts.reduce((n, p) => n + p.out.views, 0), out = parts.map((p) => p.out).reduce((a, b) => (b.n > a.n ? b : a));
  if (kind !== SHLISHI) assert.ok(views > 1500, `only ${views} looks at the robe`);
  if (out.n) list.push(`the lining is seen outside the robe at ${out.n} points: ${out.pose}, first at ${out.at.map((x) => x.toFixed(2))}`);
  assert.ok(!list.length && !open.length, [...list, ...open].join('\n'));
  return `${parts[0].pairs.length} pairs, ${views ? `the lining outside the robe at 0 points from ${views} sides, ` : ''}${Object.keys(loose).map((name) => `${name} 0.000 mm`).join(', ')}`;
});

const streets = {};
for (const kind of PEOPLE) for (const tier of TIERS) if (wanted(`street: ${kind} ${tier}: `)) { streets[`${kind} ${tier}`] = Promise.all([0, 1].map((n) => queued({ task: 'street', kind, tier, share: n, shares: 2 }))); streets[`${kind} ${tier}`].catch(() => {}); }
for (const kind of PEOPLE) for (const tier of TIERS) await check(`street: ${kind} ${tier}: in closed shoes, on level and steep streets, at 60 frames in a second, the shoes stand on the ground and cut no garment, and no garment cuts another${kind === SHLISHI ? '' : ' or its own lining'}`, async () => {
  const parts = await (streets[`${kind} ${tier}`] ?? Promise.reject(new Error('not measured'))), found = parts.flatMap((p) => p.found), low = Math.min(...parts.map((p) => p.stand.low)), high = Math.max(...parts.map((p) => p.stand.high));
  assert.ok(parts.reduce((n, p) => n + p.moments, 0) === STREET.reduce((n, [, , , long]) => n + Math.round(long * FPS), 0) - 20);
  assert.equal(found.length, 0, found.map(({ a, b, n, frames, pose, where, poses }) => `${a} and ${b} cut in ${frames} frames, at most ${n} times: ${pose}, at ${where} of ${a}. ${Object.entries(poses).map(([p, k]) => `${p}: ${k}`).join(', ')}`).join('\n'));
  assert.ok(low > -0.004 && high < 0.006, `the lower shoe is between ${mm(low)} mm (${parts.map((p) => p.stand.sunk)}) and ${mm(high)} mm (${parts.map((p) => p.stand.hovers)}) above the ground`);
  const views = parts.reduce((n, p) => n + p.out.views, 0);
  if (kind !== SHLISHI) assert.ok(views > 300, `only ${views} looks at the robe`);
  for (const { n, pose, at } of parts.map((p) => p.out)) assert.equal(n, 0, `the lining is seen outside the robe at ${n} points: ${pose}, first at ${at?.map((x) => x.toFixed(2))}`);
  const bare = parts.flatMap((p) => Object.entries(p.bare));
  assert.equal(bare.length, 0, bare.map(([where, at]) => `skin is seen from the pavement: ${where}, ${at}`).join('\n'));
  if (kind === WOMAN) assert.ok(parts.reduce((n, p) => n + p.looks, 0) > 100);
  for (const [name, { side }] of Object.entries(parts[0].light)) assert.equal(side, THREE.FrontSide, `${name} is drawn from both sides`);
  const { shoe, stocking } = parts[0].light;
  assert.ok(luminance(shoe.colour) < 0.08 && (kind === MAN || stocking.rough > 0.6), 'light shoes');
  if (kind === SHLISHI) assert.ok(luminance(stocking.colour) < 0.03, 'light socks');
  return `${parts[0].pairs} pairs, the lower shoe ${mm(low)} to ${mm(high)} mm above the ground`;
});

console.log('6. Road and view from below');
const PILGRIMS = PEOPLE.filter((kind) => kind !== SHLISHI), roads = {};
/** On the road no edge of a robe may be longer than this against its length at rest, as in the suites of cycles 16 and 17. */
const LONGEST = 1.35, HOVER = 2;
if (PILGRIMS.length) for (const tier of TIERS) if (wanted(`road: ${tier}: `)) { roads[tier] = Promise.all(ROADS.map((_, share) => queued({ task: 'road', tier, share, shares: ROADS.length }))); roads[tier].catch(() => {}); }
for (const tier of PILGRIMS.length ? TIERS : []) await check(`road: ${tier}: on the treads of the real road, beside the Temple in the three sizes of the amah, on the fine and on the coarse ground: no edge of a robe is drawn out by more than ${LONGEST}, no leg comes through a cloth or its lining, no garment comes through another one, each lining stays inside its robe, each planted shoe stands within ${HOVER} mm of the pavement that is drawn and none goes deeper, and an eye 25 mm above the pavement sees no skin of the woman under her hem`, async () => {
  const all = (await (roads[tier] ?? Promise.reject(new Error('not measured')))).flat().sort((a, b) => a.n - b.n), wrong = [], notes = [];
  assert.equal(all.length, ROADS.length);
  // The street plazas are a part of the pavement. A filter that took the word `street` for a tree once left them out.
  assert.ok(ROADS.every((_, n) => all[n].ground.length > 8), 'too little of the city lies under them');
  assert.ok(all.some(({ ground }) => ground.includes('lower-plaza-and-side-street')), 'the plaza beside the road is not under them');
  for (const kind of PILGRIMS) {
    const own = all.map((one) => one[kind]), worst = own.reduce((a, b) => (b.stretch > a.stretch ? b : a));
    for (const [i, { looks }] of own.entries()) assert.ok(looks > 20, `${kind}: only ${looks} looks beside an amah of ${ROADS[i].meters} m, ${ROADS[i].coarse ? 'coarse' : 'fine'} ground`);
    if (worst.stretch > LONGEST) wrong.push(`${kind}: an edge is ${worst.stretch.toFixed(3)} times as long as at rest: ${worst.longest}`);
    const sum = (key) => own.reduce((n, o) => n + o[key], 0), cuts = sum('cuts'), low = own.reduce((a, b) => (b.low < a.low ? b : a)), high = own.reduce((a, b) => (b.high > a.high ? b : a));
    if (cuts) wrong.push(`${kind}: something cuts something in ${cuts} looks: ${[...new Map(own.flatMap((o) => Object.entries(o.pairs ?? {}))).entries()].map((one) => one.join(' ')).join('\n')}`);
    if (sum('through')) wrong.push(`${kind}: the lining is seen outside the robe at ${sum('through')} points, first ${own.find((o) => o.out).out}`);
    assert.ok(sum('planted') > 0.4 * sum('looks') && sum('views') === 4 * sum('looks'), `${sum('planted')} planted shoes and ${sum('views')} sides in ${sum('looks')} looks`);
    if (low.low < -HOVER / 1000) wrong.push(`${kind}: a shoe is ${mm(-low.low)} mm deep in the pavement: ${low.sunk}`);
    if (high.high > HOVER / 1000) wrong.push(`${kind}: a planted shoe is ${mm(high.high)} mm above the pavement: ${high.hovers}`);
    const free = Math.max(...own.map((o) => o.free));
    if (free > 0.02) wrong.push(`${kind}: between two steps both shoes are ${mm(free)} mm above the pavement`);
    notes.push(`${kind}: ${own.reduce((n, o) => n + o.looks, 0)} looks, at most ${worst.stretch.toFixed(3)} times, 0 cuts, the lining outside at 0 points from ${sum('views')} sides, ${sum('planted')} planted shoes ${(low.low * 1000).toFixed(2)} to ${(high.high * 1000).toFixed(2)} mm above the pavement`);
    if (kind !== WOMAN) continue;
    for (const { targets, eyes, rays } of own) assert.ok(targets > 20 && eyes > 200 && rays > 20000, `${targets} faces of bare skin, ${eyes} eyes, ${rays} rays`);
    const bare = own.reduce((n, o) => n + o.bare, 0), first = own.find((o) => o.seen);
    if (bare) wrong.push(`her skin is seen ${bare} times from under her hem, first ${first.seen}`);
    notes.push(`${own[0].targets} faces of bare skin on neck and chest, ${own.reduce((n, o) => n + o.eyes, 0)} eyes, ${own.reduce((n, o) => n + o.rays, 0)} rays, ${bare} reach skin`);
  }
  assert.ok(!wrong.length, wrong.join('\n'));
  return notes.join('; ');
});

/** What may stay open there of the edges of other cloths and between strands of hair, in cm² of all that one side shows. A tunic, a sleeve and a leg of the trousers show nothing at all. */
const HAIRLINE = 3, SHUT = /^(?:gown|sleeve[LR]|trousers|tallis|belt|scarf)$/, openBelow = {};
for (const kind of PEOPLE) for (const tier of TIERS) if (wanted(`below: ${kind} ${tier}: `)) { openBelow[`${kind} ${tier}`] = Promise.all([0, 1].map((share) => queued({ task: 'below', kind, tier, share, shares: 2 }))); openBelow[`${kind} ${tier}`].catch(() => {}); }
for (const kind of PEOPLE) for (const tier of TIERS) await check(`below: ${kind} ${tier}: an eye that looks up by 30 degrees sees through no tunic, sleeve or trousers, from 24 sides in all moves`, async () => {
  const parts = await (openBelow[`${kind} ${tier}`] ?? Promise.reject(new Error('not measured'))), views = parts.reduce((n, p) => n + p.views, 0), most = {};
  assert.equal(views, Math.ceil((MOMENTS - 1) / 60) * SIDES.length);
  for (const [name, one] of parts.flatMap((p) => Object.entries(p.most))) if (one.area > (most[name]?.area ?? 0)) most[name] = one;
  const wrong = Object.entries(most).filter(([name, { area }]) => area > (SHUT.test(name) ? 0 : HAIRLINE)).map(([name, { area, pose, turn }]) => `${area.toFixed(2)} cm² of ${name} are open from ${turn}°: ${pose}`);
  assert.ok(!wrong.length, wrong.join('\n'));
  return `${views} views, ${kind === SHLISHI ? 'trousers and sleeves' : 'tunic and sleeves'} 0 cm²${Object.entries(most).map(([name, { area }]) => `, ${name} ${area.toFixed(2)} cm²`).join('')}`;
});
for (const kind of HERS) for (const tier of TIERS) await check(`below: ${kind} ${tier}: her cuffs are shut to the last 0.375 mm: at frame ${CUFF_FRAME}, from below and from 24 sides, 0.0000 cm² of a sleeve are open`, async () => {
  const parts = await Promise.all([0, 1, 2].map((share) => queued({ task: 'cuffs', tier, share, shares: 3 }))), views = parts.flatMap((p) => p.views);
  assert.deepEqual(views.map(({ turn }) => turn).sort((a, b) => a - b), SIDES.map((_, i) => i * 15));
  const open = views.filter(({ sleeveL, sleeveR }) => sleeveL + sleeveR > 0).map(({ turn, sleeveL, sleeveR }) => `from ${turn}°: ${sleeveL.toFixed(4)} cm² of the left sleeve, ${sleeveR.toFixed(4)} of the right one`);
  assert.ok(!open.length, open.join('\n'));
  return `${views.length} views, 0.0000 cm²`;
});

// ---------------------------------------------------------------------------
console.log('7. The app');

const apps = {}, DYED = { [MAN]: { cloth: 'cloth', mantle: 'mantle' }, [WOMAN]: { cloth: 'cloth', mantle: 'mantle', scarf: 'scarf' }, [SHLISHI]: { cloth: 'cloth', trousers: 'cloth' } };
for (const kind of PEOPLE) for (const tier of TIERS) if (['dyes', 'webgpu'].some((name) => wanted(`app: ${name}: ${kind} ${tier}: `))) { apps[`${kind} ${tier}`] = queued({ task: 'app', kind, tier }); apps[`${kind} ${tier}`].catch(() => {}); }
for (const kind of PEOPLE) for (const tier of TIERS) {
  await check(`app: dyes: ${kind} ${tier}: each dye colours its own cloth and nothing else, and the next person keeps the colours of the file`, async () => {
    const { dyes, others, dyed, other, plain } = await apps[`${kind} ${tier}`], notes = [];
    assert.deepEqual(Object.keys(plain).sort(), [...PARTS[kind]].sort());
    const { gltf } = readGlb(fileOf(kind, tier)), far = (a, b) => Math.hypot(...a.map((x, k) => x - b[k]));
    for (const part of PARTS[kind]) {
      const factor = gltf.materials.find((m) => m.name.endsWith(`_${part}`)).pbrMetallicRoughness.baseColorFactor?.slice(0, 3) ?? [1, 1, 1], by = DYED[kind][part];
      assert.ok(far(plain[part].colour, factor) < 0.004 && plain[part].span < 1e-6, `${part} without a dye is not as in the file`);
      for (const [name, one, dye] of [['first', dyed, dyes], ['second', other, others]]) {
        if (by) assert.ok(far(one[part].colour, new THREE.Color(dye[by]).toArray()) < 0.004 && one[part].span < 0.004 && one[part].material !== plain[part].material, `${part} of the ${name} has the colour ${one[part].colour.map((x) => x.toFixed(3))}`);
        else assert.ok(far(one[part].colour, factor) < 1e-6 && one[part].span < 1e-6, `a dye runs into ${part} of the ${name}`);
        assert.ok(one[part].map && one[part].side === THREE.FrontSide && !one[part].clear, `${part} of the ${name} is not one-sided and opaque with its picture`);
      }
      if (by) notes.push(part);
    }
    return notes.join(', ');
  });
  await check(`app: webgpu: ${kind} ${tier}: the bridge takes every mesh without a fallback, with at most 16 attributes and 8 buffers`, async () => {
    const { bridged } = await apps[`${kind} ${tier}`];
    assert.equal(bridged.length, PARTS[kind].length);
    for (const { name, fallback, front, maps, indexed, attributes, buffers } of bridged) assert.ok(!fallback && front && maps && indexed && attributes <= 16 && buffers <= 8, `${name}: ${JSON.stringify({ fallback, front, maps, indexed, attributes, buffers })}`);
    return `${bridged.length} meshes, 0 fallbacks, at most ${Math.max(...bridged.map((b) => b.attributes))} attributes in ${Math.max(...bridged.map((b) => b.buffers))} buffers`;
  });
}

// ---------------------------------------------------------------------------
console.log('8. The measures see what they are for');

const shift = ({ part }, faces, by, of = 'at') => { for (const i of new Set(Array.from(faces, (t) => [0, 1, 2].map((k) => part.index[t + k])).flat())) for (let axis = 0; axis < 3; axis++) part[of][i * 3 + axis] += by[axis]; };
/** A fresh copy of a person that a control may spoil. */
const spare = (kind, tier = 'lite') => load(kind, tier);

for (const kind of PEOPLE) await check(`measures: ${kind}: a hand pushed into its sleeve, a leg pushed into its cloth, a cut that only begins in a seam, and ${{ [MAN]: 'a tzitz that hangs 0.1 mm too low', [WOMAN]: 'a headwrap 0.1 mm off the head', [SHLISHI]: 'a tzitz 0.1 mm off his side' }[kind]} are all seen`, async () => {
  const person = await spare(kind), { worn } = person, notes = [];
  const cuts = (a, b, by) => {
    const look = cutter(worn[a], worn[b], null, seamOf(person, a, b));
    assert.equal(look().n, 0, `${a} and ${b} at rest`);
    shift(worn[a], worn[a].faces, by); person.moment++; worn[a].part.moment = person.moment;
    const { n } = look();
    assert.ok(n > 0, `${a} is pushed into ${b}, and nobody sees it`);
    shift(worn[a], worn[a].faces, by.map((x) => -x)); worn[a].part.moment = ++person.moment;
    assert.equal(look().n, 0, `${a} and ${b} put back`);
    notes.push(`${a}/${b} ${n}`);
  };
  cuts('handL', kind === SHLISHI ? 'cuffL' : 'sleeveL', kind === WOMAN ? [0, 0.05, 0.02] : [0, 0, 0.018]);
  cuts('legR', kind === SHLISHI ? 'trousers' : 'gown', [0, 0.12, kind === SHLISHI ? 0.1 : 0.22]);
  cuts(kind === SHLISHI ? 'shirt' : kind === MAN ? 'sleeveR' : 'sleeveL', kind === SHLISHI ? 'jacket' : 'gown', [kind === MAN ? 0.03 : kind === WOMAN ? -0.03 : 0, 0, kind === SHLISHI ? 0.03 : 0]);
  // The two triangles cut each other from x = 0.2 to 0.3. A seam that ends in between hides nothing, and one that holds the whole cut does.
  const flat = (...corners) => { const at = Float64Array.from(corners.flat()); return { part: { at, still: at, index: [0, 1, 2] }, faces: [0] }; };
  const [ground, wall] = [flat([0, 0, 0], [1, 0, 0], [0, 0, 1]), flat([0.1, -0.1, 0.2], [0.4, -0.1, 0.2], [0.25, 0.1, 0.2])];
  assert.equal(cutter(ground, wall, null, ([x]) => x < 0.25)().n, 1); assert.equal(cutter(ground, wall, null, ([x]) => x < 0.35)().n, 0);
  assert.equal(cutter(ground, flat([0.1, 1e-5, 0.2], [0.4, 1e-5, 0.2], [0.25, 0.1, 0.2]))().n, 0);
  assert.ok(Math.abs(distance(ground, flat([0.2, 0.0001, 0.2], [0.2, 0.1, 0.2], [0.3, 0.1, 0.2])) - 0.0001) < 1e-9);
  // What is fastened moves away until it only just comes off, and then a tenth of a millimetre more. That alone has to be seen.
  const [a, b] = FASTENED[kind][0], piece = { part: worn[a].part, faces: worn[a].pieces[0].faces }, way = kind === WOMAN ? [0, 1, 0] : kind === MAN ? [0, -1, 0] : [Math.sign(worn[a].pieces[0].middle.x), 0, 0];
  let [down, held, free] = [0, 0, 0];
  const lower = (to) => { shift(worn[a], piece.faces, way.map((x) => x * (to - down))); down = to; return distance(piece, worn[b]); };
  assert.equal(lower(0), 0);
  while (lower(free += 1e-3) === 0) { held = free; assert.ok(free < 0.4, `${a} never comes off ${b}`); }
  while (free - held > 1e-6) { const half = (held + free) / 2; if (lower(half) === 0) held = half; else free = half; }
  const far = lower(free + 1e-4);
  assert.ok(far > 1e-5 && far < 2e-4, `${a} 0.1 mm off ${b} is measured at ${(far * 1000).toFixed(3)} mm`);
  return `${notes.join(', ')}; ${a} 0.1 mm off ${b}: ${(far * 1000).toFixed(3)} mm`;
});

for (const kind of PEOPLE.filter((one) => one !== SHLISHI)) await check(`measures: ${kind}: one corner of the lining 12 mm further out is seen as a cut, and one ring of it as cloth outside the robe`, async () => {
  const person = await spare(kind), { look, lining } = layersOf(person), { part } = lining, { at, index, n } = part, notes = [];
  const push = (corners, by) => { for (const i of corners) { const far = Math.hypot(at[i * 3], at[i * 3 + 2]); at[i * 3] *= 1 + by / far; at[i * 3 + 2] *= 1 + by / far; } part.moment = ++person.moment; };
  const ring = [...new Set(Array.from(lining.faces, (t) => [0, 1, 2].map((k) => index[t + k])).flat())].filter((i) => at[i * 3 + 1] > 0.45 * person.large && at[i * 3 + 1] < 0.52 * person.large);
  assert.ok(ring.length > 20 && n > ring.length); assert.equal(look().n, 0); assert.equal(throughRobe(person, { sides: SIDES.slice(0, 6) }).n, 0);
  push(ring.slice(0, 1), 0.012); const one = look().n; assert.ok(one > 0, 'one corner outside is not seen'); notes.push(`one corner: ${one} cuts`); push(ring.slice(0, 1), -0.012);
  push(ring, 0.03); const { n: points } = throughRobe(person, { sides: SIDES.slice(0, 6) }); assert.ok(points > 1000, `a ring outside is seen at ${points} points`); notes.push(`a ring: ${points} points`);
  return notes.join(', ');
});

await check('measures: the pavement is all that one can walk on: a street is no tree, and what grows and who walks there is no pavement', () => {
  for (const name of ['lower-plaza-and-side-street', 'street', 'ir-david-herodian-pave', 'pilgrim-linen-tents', 'pilgrimage-two-hole-covers', 'ground', 'approach-terrace']) assert.ok(!NO_GROUND.test(name), `${name} is left out`);
  for (const name of ['olives-near', 'cypress-far', 'date-palms-oasis', 'maquis-scrub', 'terrace-grass', 'street-trees', 'tree', 'aliyah-laregel-man', 'jerusalem-pilgrims', 'jerusalem-circling-doves', 'shoe']) assert.ok(NO_GROUND.test(name), `${name} is taken for pavement`);
});

for (const kind of HERS) await check('measures: of the woman without her headwrap one sees the neck, without the lining of her gown an eye on the pavement sees skin, and a gown drawn in at the waist is not taken for a loose one', async () => {
  const person = await spare(kind, 'hd'), { worn } = person, own = person.worn, notes = [], bare = () => { let n = 0; for (let k = 0; k < 12; k++) { const { shown, face, names } = lookFrom(person, (k * Math.PI) / 6, 0.1); shown.forEach((id, i) => { if (id >= 0 && own[names[id]].part === person.parts.skin && !['hand', 'face'].includes(skinAt(person, names[id], face[i]))) n++; }); } return n; };
  assert.ok(bare() < 24, 'covered');
  const { scarf, shawl } = worn; delete worn.scarf; delete worn.shawl;
  const n = bare(); assert.ok(n > 500, `without the headwrap one sees ${n} points of her neck`); notes.push(`neck ${n} points`);
  Object.assign(worn, { scarf, shawl });
  const inside = () => { let seen = 0; fromPavement(person, () => 0, (name, t, within) => { if (within) seen++; }); return seen; };
  assert.equal(inside(), 0);
  // The faces of the lining and of the turned hem look inward.
  const { gown, inlay } = worn, still = gown.part.still, outward = Array.from(gown.faces).filter((t) => { const [a, b, c] = [0, 1, 2].map((k) => gown.part.index[t + k] * 3), m = normalAt(still, a, b, c); return still[a + 1] > 0.9 || m[0] * still[a] + m[2] * still[a + 2] > 0; });
  worn.gown = { ...gown, faces: Uint32Array.from(outward) }; delete worn.inlay;
  let below = 0;
  fromPavement(person, () => 0, (name, t, within, high, [x, y, z]) => { if (Math.hypot(x, z) < 0.12) below++; });
  assert.ok(below > 0, 'without the lining nobody sees skin from below'); notes.push(`from below ${below} points`);
  worn.gown = gown; if (inlay) worn.inlay = inlay;
  const widens = ({ rings }) => rings.every(({ girth, wide }, i) => !i || (girth - rings[i - 1].girth > -0.0005 && wide - rings[i - 1].wide > -0.0005));
  assert.ok(widens(silhouette(person)));
  for (let i = 0; i < gown.part.n; i++) { const pull = 1 - 0.05 * Math.exp(-(((still[i * 3 + 1] / person.large - 1.05) / 0.05) ** 2)); still[i * 3] *= pull; still[i * 3 + 2] *= pull; }
  assert.ok(!widens(silhouette(person)), 'a waist drawn in by 5% is not seen'); notes.push('a waist drawn in by 5% is seen');
  return notes.join(', ');
});

for (const kind of LONG) await check(`measures: ${kind}: a place in the pleats that no ray of the bake met is seen`, async () => {
  const own = await paint(kind, 'hd'), { normal: { data, W, H }, person } = own, { part, faces } = person.worn.gown, copy = Uint8Array.from(data);
  assert.equal(breaks(own), 0);
  // The spot is as large as one of those that a bake had: 5 by 24 texels, in the side of a pleat at his left, under the knee.
  const side = []; texels({ W, H }, part, faces, (at, t, ...w) => { const [x, y, z] = [0, 1, 2].map((axis) => [0, 1, 2].reduce((sum, k) => sum + w[k] * part.still[part.index[t + k] * 3 + axis], 0) / person.large), n = normalAt(part.still, ...[0, 1, 2].map((k) => part.index[t + k] * 3)); if (x > 0.2 && Math.abs(z) < 0.08 && Math.abs(y - 0.35) < 0.002 && n[0] > 0 && Math.abs(data[at * 3] - 128) > 70) side.push(at); });
  assert.ok(side.length > 4);
  const first = side[side.length >> 1];
  for (let v = 0; v < 24; v++) for (let u = 0; u < 5; u++) copy.set([128, 128, 255], (first + v * W + u) * 3);
  const n = breaks({ ...own, normal: { data: copy, W, H } });
  assert.ok(n > BREAKS, `${n} breaks`);
  return `${n} breaks`;
});

for (const kind of PEOPLE) await check(`measures: ${kind}: a notch of two fingers in a hem is seen`, async () => {
  const person = await spare(kind, 'hd'), { worn, large: L } = person, of = worn.gown ? 'gown' : 'trousers', { part, faces } = worn[of], { still, index } = part;
  // The outer cloth at his left side, from the hem up to a height of 20 cm.
  const cut = Array.from(faces).filter((t) => { const c = [0, 1, 2].map((k) => index[t + k] * 3), [nx] = normalAt(still, ...c), [x, y, z] = [0, 1, 2].map((axis) => c.reduce((sum, i) => sum + still[i + axis] / 3, 0) / L); return nx > 0.3 && y < 0.2 && x > 0.05 && Math.abs(z) < 0.04; });
  assert.ok(cut.length > 1);
  assert.ok(notches(person).area < 0.2);
  worn[of] = { ...worn[of], faces: Uint32Array.from(Array.from(faces).filter((t) => !cut.includes(t))) };
  const { area } = notches(person);
  assert.ok(area > 5, `a notch of ${cut.length} faces is measured at ${area.toFixed(1)} cm²`);
  return `${area.toFixed(0)} cm²`;
});

for (const kind of PEOPLE.filter((k) => k !== WOMAN)) await check(`measures: ${kind}: a hole in a cloth, and${kind === MAN ? ' a fringe at the tallis' : ' a kippah raised from the hair'} are seen`, async () => {
  const person = await spare(kind, 'hd'), { worn } = person, name = kind === MAN ? 'tallis' : 'jacket', whole = openings(person)[name]?.area ?? 0, { faces, part } = worn[name];
  // Two hands' breadths of the outer cloth on his back.
  const back = Array.from(faces).filter((t) => { const [a, b, c] = [0, 1, 2].map((k) => part.index[t + k] * 3), [nx, ny, nz] = normalAt(part.still, a, b, c); return nz < -0.4 && Math.abs(part.still[a]) < 0.05 && Math.abs(part.still[a + 1] / person.large - 1.15) < 0.06 && nx * nx + ny * ny < 0.9; });
  assert.ok(back.length > 2);
  worn[name] = { ...worn[name], faces: Uint32Array.from(Array.from(faces).filter((t) => !back.includes(t))) };
  const open = Object.values(openings(person)).reduce((most, { area }) => Math.max(most, area), 0);
  assert.ok(open > whole + 2 * OPEN, `a hole of ${back.length} faces is measured at ${open.toFixed(1)} cm²`);
  worn[name] = { ...worn[name], faces };
  if (kind === SHLISHI) { shift(worn.kippah, worn.kippah.faces, [0, 0.03, 0]); assert.ok(distance(worn.kippah, worn.hair) > 1e-3); return `${open.toFixed(0)} cm² open`; }
  const piece = worn.tallis.pieces[0], low = (person.large * 0.66), { panels, falls } = hemOf(person, { part, faces: piece.faces });
  assert.ok(panels >= 2 && !falls.length);
  // Every other corner of the hem goes down by a centimetre.
  const corners = [...new Set(Array.from(piece.faces, (t) => [0, 1, 2].map((k) => part.index[t + k])).flat())].filter((i) => part.still[i * 3 + 1] < low).sort((a, b) => part.still[a * 3] - part.still[b * 3]);
  let last = null, odd = false;
  for (const i of corners) { const x = part.still[i * 3]; if (last === null || x - last > 0.004) { odd = !odd; last = x; } if (odd) part.still[i * 3 + 1] -= 0.01; }
  const spoiled = hemOf(person, { part, faces: piece.faces }).falls.length;
  assert.ok(spoiled > 0, 'a hem that goes up and down by a centimetre is taken for a smooth one');
  return `${open.toFixed(0)} cm² open, ${spoiled} hems with a fringe`;
});

for (const kind of PEOPLE.filter((k) => k !== WOMAN)) await check(`measures: ${kind}: without the cloth that is turned in under ${kind === MAN ? 'the tunic' : 'the trousers'} and the sleeves, an eye that looks up by 30 degrees sees through them`, async () => {
  const person = await spare(kind, 'hd'), { worn } = person, notes = [], open = (name) => Math.max(...SIDES.map((turn) => windows(person, turn)[name] ?? 0));
  for (const [name, least] of kind === MAN ? [['gown', 50], ['sleeveL', 5]] : [['trousers', 10], ['sleeveR', 2]]) {
    const one = worn[name], { part, faces } = one, { still } = part;
    assert.equal(open(name), 0);
    // The turned cloth looks to the middle of its own ring: the nearest place on the line down the middle of the leg, of the arm or of the skirt.
    const legs = name === 'trousers', arm = /^sleeve/.test(name), side = name.at(-1);
    const middle = (x, y) => { if (!legs && !arm) return [0, y, 0]; const [a, b] = (legs ? ['shin', 'foot'].map((n) => person.joint[`${n}${x > 0 ? 'L' : 'R'}`]) : ['forearm', 'hand'].map((n) => person.joint[`${n}${side}`])), k = (y - a.y) / (b.y - a.y); return [a.x + (b.x - a.x) * k, y, a.z + (b.z - a.z) * k]; };
    const outward = Array.from(faces).filter((t) => { const [a, b, c] = [0, 1, 2].map((k) => part.index[t + k] * 3), m = normalAt(still, a, b, c), p = [0, 1, 2].map((k) => (still[a + k] + still[b + k] + still[c + k]) / 3), o = middle(p[0], p[1]); return m[0] * (p[0] - o[0]) + m[2] * (p[2] - o[2]) > 0; });
    assert.ok(outward.length < faces.length);
    worn[name] = { ...one, faces: Uint32Array.from(outward) };
    const seen = open(name);
    assert.ok(seen > least, `${name} without its turned cloth is open by ${seen.toFixed(1)} cm²`); notes.push(`${name} ${seen.toFixed(0)} cm²`);
    worn[name] = one;
  }
  return notes.join(', ');
});

await check('measures: a dark slit of 2 by 14 texels in the shade of a long garment is seen', async () => {
  const notes = [];
  for (const kind of LONG) {
    const made = await paint(kind, 'hd'), { person, orm } = made, { W, H } = orm, data = Uint8Array.from(orm.data), own = new Uint8Array(W * H);
    texels(orm, person.parts.cloth, person.faces('cloth'), (at) => { own[at] = 1; });
    // A place in open light, with the same garment all round it.
    const wide = Math.ceil(W / 50), whole = (at) => { for (let j = -wide; j <= wide; j += 4) for (let i = -wide; i <= wide; i += 4) { const q = at + j * W + i; if (!own[q] || data[q * 3] < 215) return false; } return true; };
    let at = -1;
    for (let y = wide; y < H - wide && at < 0; y += 5) for (let x = wide; x < W - wide && at < 0; x += 5) if (whole(y * W + x)) at = y * W + x;
    assert.ok(at >= 0, `${kind}: no place in open light`);
    for (let j = -7; j < 7; j++) for (const i of [0, 1]) data[(at + j * W + i) * 3] = 92;
    const n = darkSpot({ person, orm: { ...orm, data } });
    assert.ok(n > SPOT, `${kind}: the slit is measured at ${n} texels`); notes.push(`${kind} ${n}`);
  }
  return `texels: ${notes.join(', ')}`;
});
console.log(failures.length ? `\n${failures.length} of ${passed + failures.length} checks FAILED:\n  ${failures.join('\n  ')}` : `\nAll ${passed} checks passed.`);
process.exit(failures.length ? 1 : 0);
