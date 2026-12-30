#!/usr/bin/env node
/**
 * Cycle 20, Track 20B: checks of the three Forge v2 figures of batch 2B, in the files as they are shipped.
 *   - `hero_shlishi_woman_sculpt`:  a woman of our time in Yom Tov dress
 *   - `hero_biblical_man_sculpt`:   an Israelite of the Mishkan, Shiloh, Givon and Bayis Rishon
 *   - `hero_biblical_woman_sculpt`: an Israelite woman of the same days
 *
 * How the checks look at a figure:
 *   - A figure is taken apart into its pieces: surfaces that hang together. Each piece has a name (`dress`, `coat`, `band`, `handL`, ...).
 *   - `CONTACTS` names every pair of pieces that is meant to touch. A `held` pair rests on one another: at most 0.05 mm apart, in every pose, and never through one another. A
 *     `joined` pair is one thing in two pieces (a knot on its band, the neck in its collar), so the two go through one another, and only inside the place
 *     that is given for it. Each of these pairs has to be there: a missing piece or a pair that has come apart is a fault.
 *   - Every other pair of a garment with anything else must have no crossing in any frame, and no garment may go through itself or through its own lining. Only
 *     triangles that share a corner are left out. There is no other exception, by place, by bone or by pose.
 *   - A void is a pixel of 1 mm² in which one sees the back of a cloth, and nothing in front of it. It counts whether or not the figure closes it in all round. A front
 *     face within 0.1 mm of the middle of the pixel covers it.
 *
 * Usage:
 *   node scripts/test-cycle20b-forge-v2-shlishiwoman-biblical.mjs [part of a check's name, as a regular expression]
 * The checks do not depend on one another, so parts of the suite can run side by side.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import * as THREE from 'three';
import { createServer } from 'vite';

const ASSETS = [
  { id: 'hero_shlishi_woman_sculpt', short: 'shlishi_woman', tall: [1.58, 1.72], tintSlots: ['cloth', 'scarf'], woman: true, gown: 'dress', era: 'bayis_shlishi', pieces: { cloth: 1, scarf: 1 }, chin: 1.40243, scale: 1.64 / 1.75 },
  { id: 'hero_biblical_man_sculpt', short: 'biblical_man', tall: [1.70, 1.84], tintSlots: ['mantle', 'sash', 'scarf'], woman: false, gown: 'linen', over: 'coat', era: 'bayis_rishon', pieces: { cloth: 1, mantle: 1, sash: 4, scarf: 2, trim: 4 }, scale: 1 },
  { id: 'hero_biblical_woman_sculpt', short: 'biblical_woman', tall: [1.57, 1.72], tintSlots: ['cloth', 'mantle', 'scarf'], woman: true, gown: 'gown', over: 'simlah', era: 'bayis_rishon', pieces: { cloth: 1, mantle: 1, scarf: 2 }, chin: 1.39375, scale: 1.63 / 1.75 },
];
const TIERS = ['lite', 'hd'];
const GPL = 'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE';
const SIDES = ['L', 'R'];
const BONES = ['root', 'pelvis', 'spine', 'chest', 'neck', 'head', ...['shoulder', 'upperArm', 'forearm', 'hand', 'thigh', 'shin', 'foot'].flatMap((b) => SIDES.map((s) => b + s))];
const MAX_TRIS = { lite: 5500, hd: 11500 }, MAX_BYTES = { lite: 240_000, hd: 1_100_000 };
/** The most that two pieces which touch may be apart, in metres. */
const TOUCH = 0.00005;

const only = process.argv[2] ? new RegExp(process.argv[2]) : null;
const failures = [];
let ran = 0;
const check = async (name, fn) => {
  if (only && !only.test(name)) return;
  ran++;
  const t0 = performance.now(), time = () => `(${((performance.now() - t0) / 1000).toFixed(1)} s)`;
  try {
    const note = await fn();
    console.log(`  PASS  ${name}${note ? ` — ${note}` : ''} ${time()}`);
  } catch (err) {
    failures.push(name);
    console.log(`  FAIL  ${name} ${time()}\n        ${String(err?.message ?? err).split('\n').slice(0, 12).join('\n        ')}`);
  }
};
const mm = (metres, digits = 3) => `${(metres * 1000).toFixed(digits)} mm`;

const readGlb = (file) => {
  const data = fs.readFileSync(file);
  assert.equal(data.readUInt32LE(0), 0x46546c67, `${file}: not a glTF binary`);
  const jsonLen = data.readUInt32LE(12);
  const gltf = JSON.parse(data.toString('utf8', 20, 20 + jsonLen));
  const imageOf = (texture) => {
    const { source, extensions } = gltf.textures[texture.index];
    const view = gltf.bufferViews[gltf.images[extensions?.EXT_texture_webp?.source ?? source].bufferView];
    const from = 28 + jsonLen + (view.byteOffset ?? 0);
    return data.subarray(from, from + view.byteLength);
  };
  return { gltf, imageOf, bytes: data.byteLength };
};
const pixelsOf = async (bytes) => {
  const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { rgb: data, width: info.width, height: info.height };
};
const linearOf = (b) => { const c = b / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };

// ---------------------------------------------------------------------------
// The real files through the real loader. Node has no fetch for local paths, no canvas and no image decoder.
// ---------------------------------------------------------------------------

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = (name) => vite.ssrLoadModule(`/src/${name}.ts`);
const RealRequest = globalThis.Request;
class FakeImageBitmap { constructor() { this.width = 4; this.height = 4; } close() { this.closed = true; } }
globalThis.ProgressEvent ??= class extends Event { constructor(type, init = {}) { super(type); Object.assign(this, { lengthComputable: false, loaded: 0, total: 0 }, init); } };
globalThis.self ??= globalThis;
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
globalThis.fetch = async (request) => {
  const { pathname } = new URL(typeof request === 'string' ? request : request.url, 'https://mikdash.app');
  const file = `public${pathname}`;
  if (!/^\/models\/(?:lite|hd)\/[\w-]+\.glb$/.test(pathname) || !fs.existsSync(file)) return new Response('', { status: 404 });
  return new Response(fs.readFileSync(file), { status: 200, headers: { 'Content-Type': 'model/gltf-binary' } });
};
const warn = console.warn;
console.warn = (...words) => { if (!/parameter 'map' has value of undefined/.test(String(words[0]))) warn(...words); };

const { createHeroAssetScope } = await load('engine/assetLibrary');
const { createHumanGait } = await load('builders/humanRigGait');
const { createSculptedHeroHumanManager, heroHumanPose } = await load('builders/sculptedHumanLoader');
const { applySafeClothTint } = await load('builders/humanFigures');
const { clone: cloneSkinned } = await vite.ssrLoadModule('/node_modules/three/examples/jsm/utils/SkeletonUtils.js');
const { GLTFLoader } = await vite.ssrLoadModule('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');

const scope = createHeroAssetScope();
const templates = {};
for (const { id } of ASSETS) {
  for (const tier of TIERS) templates[`${tier}/${id}`] = await scope.load(id, tier);
  const raw = fs.readFileSync(`assets-src/models/${id}.glb`);
  templates[`master/${id}`] = (await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), '')).scene;
}
const freshOf = (id, tier = 'hd') => cloneSkinned(templates[`${tier}/${id}`]);

const all = (root, test) => { const list = []; root.traverse((o) => { if (test(o)) list.push(o); }); return list; };
const seen = (object) => { for (let o = object; o; o = o.parent) if (!o.visible) return false; return true; };
const skinsOf = (root) => all(root, (o) => o.isSkinnedMesh);
const bonesOf = (root) => Object.fromEntries(all(root, (o) => o.isBone).map((o) => [o.name, o]));
const partOf = (mesh) => mesh.name.split('_').at(-1);
const pause = (ms = 2) => new Promise((r) => setTimeout(r, ms));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const strongest = new WeakMap();
/** The bone on which each corner hangs the most. */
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
const ofArm = (b) => /^(?:hand|forearm|upperArm|shoulder)[LR]$/.test(b);
/** Every corner of a mesh as it is drawn, in the world, as three.js itself gives it. */
const pointsOf = (mesh) => {
  mesh.updateWorldMatrix(true, false);
  if (mesh.isSkinnedMesh) mesh.skeleton.update();
  return Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => mesh.getVertexPosition(i, V()).applyMatrix4(mesh.matrixWorld));
};

// ---------------------------------------------------------------------------
// A figure: its corners in each pose, its triangles, its pieces, and a tree of boxes to find what is near a place
// ---------------------------------------------------------------------------

/** The distance of a place from a triangle. All corners are numbers in the list `P`. */
const placeToTriangle = (() => {
  const [a, b, c, p, q] = [V(), V(), V(), V(), V()], t = new THREE.Triangle();
  return (P, i, x, y, z) => { t.set(a.fromArray(P, x), b.fromArray(P, y), c.fromArray(P, z)); t.closestPointToPoint(p.fromArray(P, i), q); return p.distanceTo(q); };
})();
/** The distance between two edges. */
const edgeToEdge = (P, p, q, r, s) => {
  const [d, e, w] = [[0, 1, 2].map((k) => P[q + k] - P[p + k]), [0, 1, 2].map((k) => P[s + k] - P[r + k]), [0, 1, 2].map((k) => P[p + k] - P[r + k])], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const [a, b, c, ee, f] = [dot(d, d), dot(d, e), dot(d, w), dot(e, e), dot(e, w)], den = a * ee - b * b, clip = (x) => Math.min(1, Math.max(0, x));
  let x = den > 1e-20 ? clip((b * f - c * ee) / den) : 0, y = (b * x + f) / ee;
  if (y < 0) { y = 0; x = clip(-c / a); } else if (y > 1) { y = 1; x = clip((b - c) / a); }
  return Math.hypot(...[0, 1, 2].map((k) => w[k] + d[k] * x - e[k] * y));
};
/** Whether the edge from corner `p` to corner `q` goes through the triangle of the corners `a`, `b` and `c`. */
const pierces = (P, p, q, a, b, c) => {
  const [ax, ay, az] = [P[a], P[a + 1], P[a + 2]], px = P[p], py = P[p + 1], pz = P[p + 2];
  const e1x = P[b] - ax, e1y = P[b + 1] - ay, e1z = P[b + 2] - az, e2x = P[c] - ax, e2y = P[c + 1] - ay, e2z = P[c + 2] - az, dx = P[q] - px, dy = P[q + 1] - py, dz = P[q + 2] - pz;
  const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x, det = e1x * hx + e1y * hy + e1z * hz;
  if (det > -1e-18 && det < 1e-18) return false;
  const f = 1 / det, sx = px - ax, sy = py - ay, sz = pz - az, u = f * (sx * hx + sy * hy + sz * hz);
  if (u < 0 || u > 1) return false;
  const wx = sy * e1z - sz * e1y, wy = sz * e1x - sx * e1z, wz = sx * e1y - sy * e1x, v = f * (dx * wx + dy * wy + dz * wz);
  if (v < 0 || u + v > 1) return false;
  const t = f * (e2x * wx + e2y * wy + e2z * wz);
  return t >= 0 && t <= 1;
};

const LEAF = 4;
class Figure {
  /** `root`: a figure at rest. */
  constructor(root, spec) {
    this.spec = spec;
    this.meshes = skinsOf(root);
    const counts = this.meshes.map((m) => m.geometry.attributes.position.count);
    this.first = counts.map((_, i) => counts.slice(0, i).reduce((a, b) => a + b, 0) * 3);
    this.P = new Float64Array(counts.reduce((a, b) => a + b, 0) * 3);
    this.read(root);
    this.rest = this.P.slice();
    // The skinning below is that of three.js: the two agree to a thousandth of a millimetre
    for (const [k, mesh] of this.meshes.entries()) pointsOf(mesh).forEach((p, i) => { for (const [c, x] of p.toArray().entries()) assert.ok(Math.abs(this.P[this.first[k] + i * 3 + c] - x) < 1e-6, `${mesh.name}: corner ${i} is drawn elsewhere`); });
    this.T = Int32Array.from(this.meshes.flatMap((m, k) => Array.from(m.geometry.index.array, (i) => this.first[k] + i * 3)));
    this.count = this.T.length / 3;
    this.part = this.meshes.flatMap((m) => Array(m.geometry.index.count / 3).fill(partOf(m)));
    this.takeApart(root);
    this.plant();
  }

  /** Takes the pose that `root`, a copy of this figure, has now. */
  read(root) {
    root.updateMatrixWorld(true);
    const { P } = this, own = skinsOf(root), all4 = new THREE.Matrix4();
    assert.deepEqual(own.map(partOf), this.meshes.map(partOf));
    own.forEach((mesh, k) => {
      const { position, skinIndex, skinWeight } = mesh.geometry.attributes, { bones, boneInverses } = mesh.skeleton;
      assert.equal(position.count, this.meshes[k].geometry.attributes.position.count);
      const M = bones.map((bone, b) => new THREE.Matrix4().multiplyMatrices(bone.matrixWorld, boneInverses[b]).multiply(mesh.bindMatrix).elements), e = all4.multiplyMatrices(mesh.matrixWorld, mesh.bindMatrixInverse).elements;
      for (let i = 0, o = this.first[k]; i < position.count; i++, o += 3) {
        const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
        let [a, b, c] = [0, 0, 0];
        for (let j = 0; j < 4; j++) {
          const w = skinWeight.getComponent(i, j);
          if (!w) continue;
          const m = M[skinIndex.getComponent(i, j)];
          a += w * (m[0] * x + m[4] * y + m[8] * z + m[12]); b += w * (m[1] * x + m[5] * y + m[9] * z + m[13]); c += w * (m[2] * x + m[6] * y + m[10] * z + m[14]);
        }
        P[o] = e[0] * a + e[4] * b + e[8] * c + e[12]; P[o + 1] = e[1] * a + e[5] * b + e[9] * c + e[13]; P[o + 2] = e[2] * a + e[6] * b + e[10] * c + e[14];
        assert.ok(Number.isFinite(P[o] + P[o + 1] + P[o + 2]), `${mesh.name}: corner ${i} is nowhere`);
      }
    });
    if (this.from) this.fit();
    return this;
  }

  /** Finds the pieces, and names them after what they are. */
  takeApart(root) {
    const { T, rest, count, part, spec } = this, up = new Map(), at = new Map(), top = (i) => { while ((up.get(i) ?? i) !== i) i = up.get(i); return i; };
    const same = new Int32Array(rest.length / 3);
    for (let i = 0; i < rest.length; i += 3) {
      const mesh = this.first.findLastIndex((f) => f <= i), key = [mesh, ...[0, 1, 2].map((k) => Math.round(rest[i + k] * 20000))].join();
      if (at.has(key)) up.set(i, top(at.get(key))); else at.set(key, i);
      same[i / 3] = at.get(key);
    }
    this.same = same;
    for (let t = 0; t < count; t++) for (const k of [1, 2]) up.set(top(T[t * 3 + k]), top(T[t * 3]));
    const pieces = new Map(), names = this.meshes.flatMap(boneNamesOf);
    this.piece = Int32Array.from({ length: count }, (_, t) => { const id = top(T[t * 3]); if (!pieces.has(id)) pieces.set(id, { id: pieces.size, part: part[t], box: new THREE.Box3(), bones: {}, tris: 0 }); const q = pieces.get(id); q.tris++; for (let k = 0; k < 3; k++) { const i = T[t * 3 + k]; q.box.expandByPoint(V(rest[i], rest[i + 1], rest[i + 2])); const b = names[i / 3]; q.bones[b] = (q.bones[b] ?? 0) + 1; } return q.id; });
    this.pieces = [...pieces.values()];
    for (const q of this.pieces) Object.assign(q, { size: q.box.getSize(V()), middle: q.box.getCenter(V()), bone: Object.entries(q.bones).sort((a, b) => b[1] - a[1])[0][0] });
    const of = (p) => this.pieces.filter((q) => q.part === p), side = (q) => (q.middle.x > 0 ? 'L' : 'R');
    for (const [p, n] of Object.entries(spec.pieces)) assert.equal(of(p).length, n, `${p} is in ${of(p).length} pieces, not in ${n}`);
    for (const q of this.pieces) q.name = q.part === 'cloth' ? spec.gown : q.part === 'mantle' ? spec.over : q.part === 'trim' ? `tassel ${q.middle.z > 0 ? 'before' : 'behind'} ${side(q)}` : q.part === 'stocking' || /^(?:thigh|shin|foot)/.test(q.bone) ? `leg${side(q)}` : /^hand/.test(q.bone) ? `hand${side(q)}` : 'head';
    of('scarf').sort((a, b) => b.box.max.y - a.box.max.y).forEach((q, i) => { q.name = ['wrap', 'fall'][i]; });
    if (spec.pieces.sash) {
      const [band, ...others] = of('sash').sort((a, b) => b.size.x - a.size.x), [knot, short, long] = others.sort((a, b) => a.size.y - b.size.y);
      Object.assign(band, { name: 'band' }); Object.assign(knot, { name: 'knot' }); Object.assign(short, { name: 'short end' }); Object.assign(long, { name: 'long end' });
    }
    this.names = [...new Set(this.pieces.map((q) => q.name))];
    this.group = Uint8Array.from(this.piece, (id) => this.names.indexOf(this.pieces[id].name));
    /** The body itself: head, hands and legs. Everything else is worn. */
    this.isBody = this.names.map((n) => /^(?:head|hand|leg)/.test(n));
    // The lining of the skirt: faces of the gown, not of its sleeves, that look to the middle or down
    const trunk = trunkOf(this, spec.gown).group;
    this.lining = Uint8Array.from({ length: count }, (_, t) => {
      if (trunk[t]) return 0;
      const [a, b, c] = [0, 1, 2].map((k) => V().fromArray(rest, T[t * 3 + k])), n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), p = a.clone().add(b).add(c).divideScalar(3);
      return Number(p.y < 0.79 && (n.x * p.x + n.z * p.z < 0 || n.y < -0.7));
    });
    assert.ok(['head', 'handL', 'handR', 'legL', 'legR', spec.gown, 'wrap'].every((n) => this.names.includes(n)), `pieces: ${this.names}`);
  }

  restOf(t) { const { T, rest } = this; return V(0, 0, 0).set(...[0, 1, 2].map((k) => (rest[T[t * 3] + k] + rest[T[t * 3 + 1] + k] + rest[T[t * 3 + 2] + k]) / 3)); }

  /** The tree goes by the places at rest. In another pose its boxes are fitted again. */
  plant() {
    const order = Array.from({ length: this.count }, (_, i) => i), middle = order.map((t) => this.restOf(t).toArray()), from = [], to = [], next = [];
    const split = (s, e) => {
      const n = from.length;
      from.push(s); to.push(e); next.push(0);
      if (e - s <= LEAF) return n;
      const size = [0, 1, 2].map((k) => { let [l, h] = [1e9, -1e9]; for (let i = s; i < e; i++) { l = Math.min(l, middle[order[i]][k]); h = Math.max(h, middle[order[i]][k]); } return h - l; }), axis = size.indexOf(Math.max(...size));
      order.splice(s, e - s, ...order.slice(s, e).sort((a, b) => middle[a][axis] - middle[b][axis]));
      split(s, (s + e) >> 1);
      next[n] = split((s + e) >> 1, e);
      return n;
    };
    split(0, this.count);
    Object.assign(this, { order: Int32Array.from(order), from: Int32Array.from(from), to: Int32Array.from(to), next: Int32Array.from(next), low: new Float64Array(from.length * 3), high: new Float64Array(from.length * 3), tLow: new Float64Array(this.count * 3), tHigh: new Float64Array(this.count * 3), N: new Float64Array(this.count * 3), stack: new Int32Array(128) });
    this.fit();
  }

  fit() {
    const { P, T, count, order, from, to, next, low, high, tLow, tHigh, N } = this;
    for (let t = 0, o = 0; t < count; t++, o += 3) {
      const [a, b, c] = [T[o], T[o + 1], T[o + 2]];
      for (let k = 0; k < 3; k++) { const [x, y, z] = [P[a + k], P[b + k], P[c + k]]; tLow[o + k] = Math.min(x, y, z); tHigh[o + k] = Math.max(x, y, z); }
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      N[o] = uy * vz - uz * vy; N[o + 1] = uz * vx - ux * vz; N[o + 2] = ux * vy - uy * vx;
    }
    for (let n = from.length - 1; n >= 0; n--) for (let k = 0; k < 3; k++) {
      let [l, h] = [Infinity, -Infinity];
      if (next[n]) { l = Math.min(low[(n + 1) * 3 + k], low[next[n] * 3 + k]); h = Math.max(high[(n + 1) * 3 + k], high[next[n] * 3 + k]); }
      else for (let i = from[n]; i < to[n]; i++) { l = Math.min(l, tLow[order[i] * 3 + k]); h = Math.max(h, tHigh[order[i] * 3 + k]); }
      low[n * 3 + k] = l; high[n * 3 + k] = h;
    }
  }

  /** Calls `fn` with each triangle whose box comes within `room` of that of triangle `t`. */
  near(t, room, fn) {
    const { order, from, to, next, low, high, tLow, tHigh, stack } = this, o = t * 3;
    const lx = tLow[o] - room, ly = tLow[o + 1] - room, lz = tLow[o + 2] - room, hx = tHigh[o] + room, hy = tHigh[o + 1] + room, hz = tHigh[o + 2] + room;
    let top = 1;
    stack[0] = 0;
    while (top) {
      const n = stack[--top], i = n * 3;
      if (low[i] > hx || high[i] < lx || low[i + 1] > hy || high[i + 1] < ly || low[i + 2] > hz || high[i + 2] < lz) continue;
      if (next[n]) { stack[top++] = n + 1; stack[top++] = next[n]; continue; }
      for (let j = from[n]; j < to[n]; j++) { const s = order[j], q = s * 3; if (tLow[q] <= hx && tHigh[q] >= lx && tLow[q + 1] <= hy && tHigh[q + 1] >= ly && tLow[q + 2] <= hz && tHigh[q + 2] >= lz) fn(s); }
    }
  }

  cut(s, t) {
    const { P, T } = this, [a, b, c] = [T[s * 3], T[s * 3 + 1], T[s * 3 + 2]], [d, e, f] = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]];
    return pierces(P, a, b, d, e, f) || pierces(P, b, c, d, e, f) || pierces(P, c, a, d, e, f) || pierces(P, d, e, a, b, c) || pierces(P, e, f, a, b, c) || pierces(P, f, d, a, b, c);
  }

  /** How far two triangles are apart. */
  apart(s, t) {
    if (this.cut(s, t)) return 0;
    const { P, T } = this, [a, b] = [s, t].map((x) => [T[x * 3], T[x * 3 + 1], T[x * 3 + 2]]);
    let least = Infinity;
    for (let k = 0; k < 3; k++) {
      least = Math.min(least, placeToTriangle(P, a[k], ...b), placeToTriangle(P, b[k], ...a));
      for (let j = 0; j < 3; j++) least = Math.min(least, edgeToEdge(P, a[k], a[(k + 1) % 3], b[j], b[(j + 1) % 3]));
    }
    return least;
  }

  /** The pairs of triangles of two named pieces that are at most `reach` apart, with their distance. */
  contacts(one, other, reach = TOUCH) {
    const [a, b] = [one, other].map((n) => this.names.indexOf(n)), found = [];
    assert.ok(a >= 0 && b >= 0, `${this.spec.short} has no ${a < 0 ? one : other}`);
    for (let t = 0; t < this.count; t++) if (this.group[t] === a) this.near(t, reach, (s) => { if (this.group[s] !== b) return; const far = this.apart(t, s); if (far <= reach) found.push({ t, s, far }); });
    return found;
  }

  /** Whether two triangles share a corner. */
  neighbours(s, t) { const { T, same } = this; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (same[T[t * 3 + i] / 3] === same[T[s * 3 + j] / 3]) return true; return false; }

  /** Every crossing of a garment with anything else, with itself and with its lining: for each pair of names the pairs of triangles. */
  crossings() {
    const { group, isBody, names, lining } = this, found = new Map();
    for (let t = 0; t < this.count; t++) if (!isBody[group[t]]) this.near(t, 0, (s) => {
      const own = group[s] === group[t];
      if ((!isBody[group[s]] && s <= t) || (own && this.neighbours(s, t)) || !this.cut(t, s)) return;
      const [a, b] = [[group[t], t], [group[s], s]].sort((x, y) => x[0] - y[0]), key = own ? `${names[group[t]]} through ${lining[s] === lining[t] ? 'itself' : 'its lining'}` : pairName(names[a[0]], names[b[0]]);
      if (!found.has(key)) found.set(key, []);
      found.get(key).push(names[a[0]] < names[b[0]] ? [a[1], b[1]] : [b[1], a[1]]);
    });
    return found;
  }

  /** The pairs of corners of two named pieces that touch at rest: at most `TOUCH` apart. */
  seam(one, other) {
    const { T, rest } = this, [a, b] = [one, other].map((n) => [...new Set(trianglesIn(this, n).flatMap((t) => [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]]))]), cells = new Map(), cell = (i, d) => [0, 1, 2].map((k) => Math.floor(rest[i + k] / 0.001) + d[k]).join(), pairs = [];
    for (const i of b) { const k = cell(i, [0, 0, 0]); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); }
    for (const i of a) for (let n = 0; n < 27; n++) for (const j of cells.get(cell(i, [n % 3 - 1, Math.floor(n / 3) % 3 - 1, Math.floor(n / 9) - 1])) ?? []) if (Math.hypot(rest[i] - rest[j], rest[i + 1] - rest[j + 1], rest[i + 2] - rest[j + 2]) <= TOUCH) pairs.push([i, j]);
    return pairs;
  }
  /** How far the most distant of these pairs of corners is apart now. */
  widest(pairs) { const { P } = this; let most = 0; for (const [i, j] of pairs) most = Math.max(most, Math.hypot(P[i] - P[j], P[i + 1] - P[j + 1], P[i + 2] - P[j + 2])); return most; }

  /** The first face that looks to `o` on the way from there along `d`, up to `most` times `d`, or -1. With `any` the first that is found. `use[t]`: whether triangle `t` counts. */
  fire(ox, oy, oz, dx, dy, dz, most = Infinity, use = null, any = false) {
    const { order, from, to, next, low, high, stack } = this, [ix, iy, iz] = [1 / dx, 1 / dy, 1 / dz];
    let [top, best, found] = [1, most, -1];
    stack[0] = 0;
    while (top) {
      const n = stack[--top], i = n * 3, a = (low[i] - ox) * ix, b = (high[i] - ox) * ix, c = (low[i + 1] - oy) * iy, d = (high[i + 1] - oy) * iy, e = (low[i + 2] - oz) * iz, f = (high[i + 2] - oz) * iz;
      if (Math.max(Math.min(a, b), Math.min(c, d), Math.min(e, f), 0) > Math.min(Math.max(a, b), Math.max(c, d), Math.max(e, f), best)) continue;
      if (next[n]) { stack[top++] = n + 1; stack[top++] = next[n]; continue; }
      for (let j = from[n]; j < to[n]; j++) {
        const t = order[j];
        if (use && !use[t]) continue;
        const w = this.meets(t, ox, oy, oz, dx, dy, dz);
        if (w > 0 && w < best) { if (any) return t; best = w; found = t; }
      }
    }
    this.far = best;
    return found;
  }

  /** How far along `d` one meets the front of triangle `t`, or -1. */
  meets(t, ox, oy, oz, dx, dy, dz) {
    const { P, T, N } = this, o = t * 3;
    if (N[o] * dx + N[o + 1] * dy + N[o + 2] * dz >= 0) return -1;
    const [a, b, c] = [T[o], T[o + 1], T[o + 2]], e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2], e2x = P[c] - P[a], e2y = P[c + 1] - P[a + 1], e2z = P[c + 2] - P[a + 2];
    const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x, det = e1x * hx + e1y * hy + e1z * hz;
    if (det > -1e-20 && det < 1e-20) return -1;
    const sx = ox - P[a], sy = oy - P[a + 1], sz = oz - P[a + 2], u = (sx * hx + sy * hy + sz * hz) / det;
    if (u < -1e-9 || u > 1 + 1e-9) return -1;
    const kx = sy * e1z - sz * e1y, ky = sz * e1x - sx * e1z, kz = sx * e1y - sy * e1x, v = (dx * kx + dy * ky + dz * kz) / det;
    return v < -1e-9 || u + v > 1 + 1e-9 ? -1 : (e2x * kx + e2y * ky + e2z * kz) / det;
  }

  /** What one sees first from `o` along `d`: the name of a piece, or null. */
  sees(o, d) { const t = this.fire(...o, ...d); return t < 0 ? null : this.names[this.group[t]]; }
}
const pairName = (a, b) => [a, b].sort().join(' + ');
const trianglesIn = (figure, name) => { const g = figure.names.indexOf(name); assert.ok(g >= 0, `no ${name}`); return Array.from({ length: figure.count }, (_, t) => t).filter((t) => figure.group[t] === g); };
/**
 * The gown without its sleeves, as a figure of its own. A sleeve is a cloth of its own that is sewn into the armhole: at the seam the places are the same, and in the
 * texture the two are far from one another. The cloth that has the hem is the trunk.
 */
const trunkOf = (figure, name) => {
  const { T, rest, meshes, first, count } = figure, m = meshes.findIndex((mesh) => partOf(mesh) === 'cloth'), { uv } = meshes[m].geometry.attributes, up = new Map(), top = (i) => { while (up.has(i)) i = up.get(i); return i; }, tie = (i, j) => { if (top(i) !== top(j)) up.set(top(i), top(j)); }, at = new Map(), mine = trianglesIn(figure, name);
  for (const i of new Set(mine.flatMap((t) => [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]]))) {
    const key = figure.same[i / 3], n = (i - first[m]) / 3;
    if (!at.has(key)) at.set(key, []);
    for (const j of at.get(key)) if (Math.hypot(uv.getX(n) - uv.getX((j - first[m]) / 3), uv.getY(n) - uv.getY((j - first[m]) / 3)) < 0.002) tie(i, j);
    at.get(key).push(i);
  }
  for (const t of mine) for (const k of [1, 2]) tie(T[t * 3], T[t * 3 + k]);
  const lowest = mine.reduce((best, t) => (rest[T[t * 3] + 1] < rest[T[best * 3] + 1] ? t : best)), cloth = top(T[lowest * 3]), trunk = new Set(mine.filter((t) => top(T[t * 3]) === cloth)), sleeves = new Set(mine.filter((t) => !trunk.has(t)).map((t) => top(T[t * 3])));
  assert.equal(sleeves.size, 2, `${figure.spec.short}: ${sleeves.size} sleeves`);
  return { ...figure, names: ['trunk', 'over'], group: figure.group.map((_, t) => (trunk.has(t) ? 0 : 2)), count };
};
const figures = {};
const figureOf = (spec, tier) => {
  const key = `${tier}/${spec.id}`;
  return (figures[key] ??= new Figure(freshOf(spec.id, tier), spec)).read(freshOf(spec.id, tier));
};

// ---------------------------------------------------------------------------
// The pairs that touch by design. `within`: where, at rest, a joined pair may go through one another.
// ---------------------------------------------------------------------------

/** Round the neck: at most 100 mm from its axis, in a figure of 1.75 m. */
const atNeck = (p, { scale }) => Math.hypot(p.x, p.z + 0.018 * scale) < 0.1 * scale && p.y > 1.44 * scale;
/** Anywhere on the head but in the open face: in front, near the middle, only above the eyes. */
const offTheFace = (p, { scale }) => p.z < 0.03 || Math.abs(p.x) > 0.04 || p.y > 1.632 * scale;
const behind = (p) => p.z < -0.045 && Math.abs(p.x) < 0.075;
/** Where the sash is tied: in front, a little to the left. */
const atKnot = (p) => p.z > 0.1 && p.x > 0 && p.x < 0.1 && Math.abs(p.y - 1.075) < 0.05;
const WOMAN_CONTACTS = (gown) => [
  { pair: [`handL`, gown], held: true, why: 'the lining of the cuff rests on the wrist' },
  { pair: [`handR`, gown], held: true, why: 'the lining of the cuff rests on the wrist' },
  { pair: ['head', gown], within: atNeck, why: 'the neck stands in the collar' },
  { pair: ['head', 'wrap'], within: offTheFace, why: 'the wound cloth ends inside the head' },
  { pair: ['wrap', gown], within: atNeck, why: 'the wound cloth is closed against the collar, so that nobody sees the neck between the two' },
];
const CONTACTS = {
  shlishi_woman: WOMAN_CONTACTS('dress'),
  biblical_woman: [
    ...WOMAN_CONTACTS('gown'),
    { pair: ['simlah', 'gown'], held: true, why: 'the shawl is sewn to the gown on both shoulders' },
    { pair: ['fall', 'wrap'], within: behind, why: 'the end of the veil comes out of the wound cloth' },
  ],
  biblical_man: [
    { pair: ['handL', 'linen'], held: true, why: 'the lining of the cuff rests on the wrist' },
    { pair: ['handR', 'linen'], held: true, why: 'the lining of the cuff rests on the wrist' },
    { pair: ['head', 'linen'], within: atNeck, why: 'the neck stands in the collar' },
    { pair: ['head', 'wrap'], within: offTheFace, why: 'the wound cloth ends inside the head' },
    { pair: ['fall', 'wrap'], within: behind, why: 'the end of the head cloth comes out of the wound cloth' },
    { pair: ['band', 'coat'], held: true, why: 'the band is sewn to the coat' },
    { pair: ['knot', 'band'], within: atKnot, why: 'the knot is tied round the band' },
    { pair: ['long end', 'knot'], within: atKnot, why: 'the end comes out of the knot' },
    { pair: ['short end', 'knot'], within: atKnot, why: 'the end comes out of the knot' },
    ...['before L', 'before R', 'behind L', 'behind R'].map((at) => ({ pair: [`tassel ${at}`, 'coat'], held: true, why: 'the tzitzis hang from the corner' })),
  ],
};

/** The 60 frames in a second of all that these figures do. `gait.reach` takes a side, a place or null, and the way in which the palm looks. */
const reachAs = (gait, load) => {
  gait.reach('left', load === 'basket' ? V(0.37, 0.93, 0.27) : null, 'down');
  gait.reach('right', load === 'bundle' ? V(-0.33, 0.95, 0.13) : null, 'down');
};
const SEQUENCES = [
  ['idle', (g, t) => g.update(t, 1 / 60, 0, 'idle')],
  ['walk at 0.9 m/s', (g, t) => g.update(t, 1 / 60, 0.9, 'walk')],
  ['walk at 1.3 m/s', (g, t) => g.update(t, 1 / 60, 1.3, 'walk')],
  ['bend of 0.9', (g, t) => { g.posture(0, 0.9); g.update(t, 1 / 60, 0, 'idle'); }],
  ['leaning up a slope', (g, t) => { g.posture(0.18, 0.25); g.update(t, 1 / 60, 0.9, 'walk'); }],
  ['carry to blessing', (g, t, s) => g.update(t, 1 / 60, 0, s <= 20 ? 'avodah_hold' : 'blessing')],
  // As `jerusalemPilgrims.ts` has them in the street
  ['basket to bundle', (g, t, s) => { reachAs(g, s <= 25 ? 'basket' : 'bundle'); g.update(t, 1 / 60, 0.9, 'walk'); }],
  ['semichah', (g, t) => g.update(t, 1 / 60, 0, 'semichah')],
  ['prayer bow', (g, t) => g.update(t, 1 / 60, 0, 'prayer_bow')],
];
const FRAMES = 60;
/**
 * Calls `look(figure, label, n)` at rest and in every frame of every sequence, or in the first, the last and each `every`th. The figure has read the pose by then.
 * `phases`: where in the stride each sequence begins. With 2.3 the left foot goes first, with 0 the right one.
 */
const inEveryFrame = (spec, tier, look, every = 1, phases = [2.3]) => {
  const figure = figureOf(spec, tier);
  let frames = 0;
  look(figure, 'at rest', frames++);
  for (const phase of phases) for (const [name, step] of SEQUENCES) {
    const root = freshOf(spec.id, tier), gait = createHumanGait(root, { phase });
    reachAs(gait, null);
    for (let s = 1; s <= FRAMES; s++) {
      gait.posture(0, 0);
      step(gait, s / 60, s);
      if (s % every && s !== 1 && s !== FRAMES) continue;
      look(figure.read(root), `${name}, frame ${s}${phase ? '' : ', right foot first'}`, frames++);
    }
  }
  return frames;
};

console.log('Cycle 20B — Forge v2 batch 2B: Shlishi woman, Biblical man, Biblical woman');

// ---------------------------------------------------------------------------
// 1. The files: budgets, licence, compression, buffers and bones
// ---------------------------------------------------------------------------

await check('files: triangles, bytes, licence, Meshopt, at most 16 attributes and 8 buffers, the 20 bones, soles on the ground, all seen from the front only', () => {
  const report = [];
  for (const spec of ASSETS) {
    const stats = {};
    for (const file of [`assets-src/models/${spec.id}.glb`, ...TIERS.map((t) => `public/models/${t}/${spec.id}.glb`)]) {
      assert.ok(fs.existsSync(file), `${file} missing`);
      const { gltf, bytes } = readGlb(file);
      assert.match(gltf.asset.copyright, /^Copyright \(C\) contributors of The Third Beis HaMikdash\. Clean-room model, GPL-3\.0-or-later/, `${file}: license`);
      assert.doesNotMatch(JSON.stringify([gltf.asset, gltf.extras ?? null]), /AGPL|CC-BY|sketchfab|turbosquid|mixamo|makehuman|readyplayer/i, `${file}: forbidden source`);
      if (file.startsWith('public/')) {
        assert.ok(gltf.asset.copyright.endsWith(GPL), `${file}: compiled GPL footer`);
        assert.ok(gltf.extensionsRequired?.some((e) => /meshopt_compression/.test(e)), `${file}: missing Meshopt`);
      }
      let tris = 0;
      for (const m of gltf.meshes) for (const p of m.primitives) {
        assert.ok(p.indices !== undefined && (p.mode ?? 4) === 4, `${file}: ${m.name} not indexed triangles`);
        const attrKeys = Object.keys(p.attributes);
        assert.ok(attrKeys.length <= 16, `${file}: ${m.name} attrs=${attrKeys.length} > 16`);
        const buffers = new Set(attrKeys.map((k) => gltf.accessors[p.attributes[k]].bufferView));
        assert.ok(buffers.size <= 8, `${file}: ${m.name} vertex buffers=${buffers.size} > 8`);
        tris += gltf.accessors[p.indices].count / 3;
      }
      const tier = file.includes('/lite/') ? 'lite' : file.includes('/hd/') ? 'hd' : 'master';
      stats[tier] = { tris, bytes };
      if (tier === 'lite') {
        assert.ok(tris <= MAX_TRIS.lite, `${spec.short} lite: ${tris} tris > ${MAX_TRIS.lite}`);
        assert.ok(bytes <= MAX_BYTES.lite, `${spec.short} lite: ${bytes} B > ${MAX_BYTES.lite}`);
      } else if (tier === 'hd') {
        assert.ok(tris <= MAX_TRIS.hd, `${spec.short} hd: ${tris} tris > ${MAX_TRIS.hd}`);
        assert.ok(bytes <= MAX_BYTES.hd, `${spec.short} hd: ${bytes} B > ${MAX_BYTES.hd}`);
      }
    }
    assert.ok(stats.lite.tris < stats.hd.tris, `${spec.short}: lite tris ${stats.lite.tris} >= hd ${stats.hd.tris}`);
    assert.ok(stats.lite.bytes < stats.hd.bytes, `${spec.short}: lite bytes ${stats.lite.bytes} >= hd ${stats.hd.bytes}`);

    for (const tier of TIERS) {
      const root = freshOf(spec.id, tier);
      const bones = bonesOf(root);
      assert.deepEqual(Object.keys(bones).sort(), [...BONES].sort(), `${spec.short}/${tier}: exact 20 bones`);
      root.updateMatrixWorld(true);
      const box = new THREE.Box3();
      for (const m of skinsOf(root)) {
        assert.equal(m.material.side, THREE.FrontSide, `${spec.short}/${tier}/${m.name} must be FrontSide`);
        for (const p of pointsOf(m)) box.expandByPoint(p);
        const { skinWeight } = m.geometry.attributes;
        for (let i = 0; i < skinWeight.count; i++) {
          let s = 0;
          for (let k = 0; k < 4; k++) { const w = skinWeight.getComponent(i, k); assert.ok(Number.isFinite(w) && w >= 0); s += w; }
          assert.ok(Math.abs(s - 1) < 0.004, `${spec.short}/${tier}/${m.name} v${i} weight sum ${s}`);
        }
      }
      assert.ok(Math.abs(box.min.y) < 0.002, `${spec.short}/${tier}: soles not on y=0 (${box.min.y})`);
      assert.ok(box.max.y >= spec.tall[0] && box.max.y <= spec.tall[1], `${spec.short}/${tier}: height ${box.max.y.toFixed(3)} m`);
      const skin = skinsOf(root).find((m) => partOf(m) === 'skin');
      const headZ = bones.head.getWorldPosition(new THREE.Vector3()).z;
      const maxFaceZ = Math.max(...pointsOf(skin).filter((p) => p.y > spec.tall[0] - 0.2).map((p) => p.z));
      assert.ok(maxFaceZ > headZ + 0.07, `${spec.short}/${tier}: face not facing +Z`);
    }
    report.push(`${spec.short} L:${stats.lite.tris}/${(stats.lite.bytes / 1000).toFixed(0)}kB H:${stats.hd.tris}/${(stats.hd.bytes / 1000).toFixed(0)}kB`);
  }
  return report.join(' | ');
});

// ---------------------------------------------------------------------------
// 2. The textures: relief, occlusion, and cloth that does not shine
// ---------------------------------------------------------------------------

await check('textures: relief and occlusion are baked, cloth has a roughness of at least 0.85 everywhere, skin is matt, eyes are glossy', async () => {
  const notes = [];
  for (const spec of ASSETS) {
    for (const tier of TIERS) {
      const { gltf, imageOf } = readGlb(`public/models/${tier}/${spec.id}.glb`);
      const cache = new Map();
      const readTex = async (info) => {
        const b = imageOf(info);
        if (!cache.has(b.byteOffset)) cache.set(b.byteOffset, await pixelsOf(b));
        return cache.get(b.byteOffset);
      };
      const root = freshOf(spec.id, tier);
      for (const mesh of skinsOf(root)) {
        const part = partOf(mesh);
        const mat = gltf.materials.find((x) => x.name === mesh.material.name);
        const pbr = mat.pbrMetallicRoughness;
        assert.ok(!mat.doubleSided && (mat.alphaMode ?? 'OPAQUE') === 'OPAQUE', `${spec.short}/${tier}/${part} not FrontSide opaque`);
        const [nor, orm] = await Promise.all([readTex(mat.normalTexture), readTex(pbr.metallicRoughnessTexture)]);
        const { index, attributes: { uv } } = mesh.geometry;
        mesh.material.map.updateMatrix();
        const v = new THREE.Vector2(), c = new THREE.Vector2();
        const reliefs = [], roughs = [], aos = [], wet = [];
        for (let t = 0; t < index.count; t += 3) {
          v.set(0, 0);
          for (let k = 0; k < 3; k++) v.add(c.fromBufferAttribute(uv, index.getX(t + k)));
          v.divideScalar(3).applyMatrix3(mesh.material.map.matrix);
          const ni = 3 * (Math.min(nor.height - 1, Math.floor(v.y * nor.height)) * nor.width + Math.min(nor.width - 1, Math.floor(v.x * nor.width)));
          const oi = 3 * (Math.min(orm.height - 1, Math.floor(v.y * orm.height)) * orm.width + Math.min(orm.width - 1, Math.floor(v.x * orm.width)));
          reliefs.push(Math.hypot(nor.rgb[ni] - 128, nor.rgb[ni + 1] - 128));
          aos.push(orm.rgb[oi] / 255);
          roughs.push((orm.rgb[oi + 1] / 255) * (pbr.roughnessFactor ?? 1));
          // Of the eyes only the ball between the lids is wet: look at 28 points of each triangle, for the ball is smaller than some triangles
          if (part === 'eyes') for (let i = 0; i <= 6; i++) for (let j = 0; i + j <= 6; j++) {
            v.set(0, 0);
            [i, j, 6 - i - j].forEach((share, k) => v.addScaledVector(c.fromBufferAttribute(uv, index.getX(t + k)), share / 6));
            v.applyMatrix3(mesh.material.map.matrix);
            wet.push((orm.rgb[3 * (Math.min(orm.height - 1, Math.floor(v.y * orm.height)) * orm.width + Math.min(orm.width - 1, Math.floor(v.x * orm.width))) + 1] / 255) * (pbr.roughnessFactor ?? 1));
          }
        }
        reliefs.sort((a, b) => a - b); roughs.sort((a, b) => a - b); aos.sort((a, b) => a - b);
        const q = (arr, p) => arr[Math.floor(p * (arr.length - 1))];
        const mean = reliefs.reduce((s, x) => s + x, 0) / reliefs.length;
        const std = Math.sqrt(reliefs.reduce((s, x) => s + (x - mean) ** 2, 0) / reliefs.length);
        if (part === 'eyes') {
          wet.sort((x, y) => x - y);
          assert.ok(q(wet, 0.05) < 0.16, `${spec.short}/${tier}/eyes not glossy: ${q(wet, 0.05).toFixed(2)}`);
        } else if (part === 'skin') {
          assert.ok(q(roughs, 0.5) >= 0.52 && q(roughs, 0.5) <= 0.72, `${spec.short}/${tier}/skin rough=${q(roughs, 0.5).toFixed(2)}`);
          assert.ok(q(reliefs, 0.98) > 10 && std > 2.2, `${spec.short}/${tier}/skin flat normal`);
        } else if (part === 'stocking') {
          assert.ok(roughs[0] >= 0.85, `${spec.short}/${tier}/stocking min rough=${roughs[0].toFixed(3)} < 0.85`);
        } else if (part !== 'hair') {
          // Everywhere, also at the seams
          assert.ok(roughs[0] >= 0.85, `${spec.short}/${tier}/${part} min rough=${roughs[0].toFixed(3)} < 0.85 (p01=${q(roughs, 0.01).toFixed(3)})`);
          assert.ok(q(reliefs, 0.98) > 9 && std > 2.0, `${spec.short}/${tier}/${part} flat normal (p98=${q(reliefs, 0.98).toFixed(1)}, std=${std.toFixed(2)})`);
          if (part !== 'trim') assert.ok(q(aos, 0.98) > 0.78 && q(aos, 0.02) < 0.78, `${spec.short}/${tier}/${part} AO ${q(aos, 0.02).toFixed(2)}..${q(aos, 0.98).toFixed(2)}`);
        }
        if (tier === 'hd' && part === 'cloth') notes.push(`${spec.short} cloth minRough=${roughs[0].toFixed(2)} normP98=${q(reliefs, 0.98).toFixed(1)}`);
      }
    }
  }
  return notes.join(' | ');
});

// ---------------------------------------------------------------------------
// 3. The share of the texture that the face has
// ---------------------------------------------------------------------------

await check('textures: the face has at least 2.5 times as many pixels to the metre as the lower skirt', () => {
  const densityOf = (mesh, keep) => {
    const pts = pointsOf(mesh);
    const { index, attributes: { uv } } = mesh.geometry;
    let worldArea = 0, uvArea = 0;
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), cr = new THREE.Vector3();
    for (let t = 0; t < index.count; t += 3) {
      const ids = [0, 1, 2].map((k) => index.getX(t + k));
      if (!ids.every((i) => keep(pts[i], i))) continue;
      e1.subVectors(pts[ids[1]], pts[ids[0]]);
      e2.subVectors(pts[ids[2]], pts[ids[0]]);
      worldArea += cr.crossVectors(e1, e2).length() * 0.5;
      const [u0, v0] = [uv.getX(ids[0]), uv.getY(ids[0])];
      const [u1, v1] = [uv.getX(ids[1]), uv.getY(ids[1])];
      const [u2, v2] = [uv.getX(ids[2]), uv.getY(ids[2])];
      uvArea += Math.abs((u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0)) * 0.5;
    }
    return Math.sqrt(uvArea / Math.max(worldArea, 1e-12));
  };
  const notes = [];
  for (const spec of ASSETS) {
    const root = freshOf(spec.id, 'hd');
    root.updateMatrixWorld(true);
    const skin = skinsOf(root).find((m) => partOf(m) === 'skin');
    const cloth = skinsOf(root).find((m) => partOf(m) === 'cloth');
    const skinBones = boneNamesOf(skin);
    const clothBones = boneNamesOf(cloth);
    const headDens = densityOf(skin, (p, i) => skinBones[i] === 'head' && p.y > spec.tall[0] - 0.25);
    const skirtDens = densityOf(cloth, (p, i) => !ofArm(clothBones[i]) && p.y < 0.90);
    const ratio = headDens / skirtDens;
    assert.ok(ratio >= 2.5, `${spec.short}: head/face UV texel priority ${ratio.toFixed(2)}x < 2.5x`);
    notes.push(`${spec.short}=${ratio.toFixed(2)}x`);
  }
  return notes.join(', ');
});

// ---------------------------------------------------------------------------
// 4. What touches, what hangs together, and the craft of each garment
// ---------------------------------------------------------------------------

await check('craft: the search finds a cloth that is pushed through itself or through its lining', () => {
  const notes = [];
  for (const spec of ASSETS) {
    const figure = figureOf(spec, 'lite');
    assert.deepEqual([...figure.crossings().keys()].filter((name) => / through /.test(name)), [], `${spec.short} at rest`);
    /** What goes through itself after `move` has changed the places of the corners of some triangles. */
    const after = (use, move) => {
      const own = Object.assign(Object.create(Figure.prototype), figure, Object.fromEntries(['P', 'N', 'low', 'high', 'tLow', 'tHigh'].map((n) => [n, figure[n].slice()])));
      for (const i of new Set(use.flatMap((t) => [0, 1, 2].map((q) => figure.T[t * 3 + q])))) move(own.P, i);
      own.fit();
      return own.crossings();
    };
    // The lining 4 cm farther out, and the left half of a cloth turned over to the right
    const wider = after(trianglesIn(figure, spec.gown).filter((t) => figure.lining[t]), (P, i) => { const far = Math.hypot(P[i], P[i + 2]); if (far > 0.05 && P[i + 1] > 0.02) for (const q of [0, 2]) P[i + q] *= 1 + 0.04 / far; });
    const lined = wider.get(`${spec.gown} through its lining`)?.length ?? 0;
    assert.ok(lined > 20, `${spec.short}: ${lined} pairs of the ${spec.gown} and its lining`);
    for (const name of [spec.gown, ...(spec.over ? [spec.over] : [])]) {
      const found = after(trianglesIn(figure, name), (P, i) => { if (P[i] > 0.05) P[i] *= -0.9; }).get(`${name} through itself`)?.length ?? 0;
      assert.ok(found > 20, `${spec.short}: ${found} pairs of the ${name} and itself`);
      notes.push(`${name} ${found}`);
    }
    notes.push(`lining of the ${spec.gown} ${lined}`);
  }
  return `pairs of triangles: ${notes.join(', ')}`;
});

for (const spec of ASSETS) for (const tier of ['master', ...TIERS]) await check(`contacts at rest, ${spec.short}, ${tier}: each pair that is meant to touch does, at most ${mm(TOUCH, 2)} apart, and nothing hangs in the air`, () => {
  const figure = figureOf(spec, tier), up = new Map(), top = (n) => { while (up.has(n)) n = up.get(n); return n; }, through = figure.crossings(), notes = [];
  for (const { pair, held } of CONTACTS[spec.short]) {
    const found = figure.contacts(...pair), least = Math.min(...found.map((c) => c.far)), key = pairName(...pair);
    assert.ok(found.length > 0, `${key}: no contact`);
    if (held) { assert.equal(through.get(key)?.length ?? 0, 0, `${key}: they go through one another`); notes.push(`${key} ${mm(least)}`); }
    else assert.ok(through.get(key)?.length > 0, `${key}: they are not joined`);
    if (top(pair[0]) !== top(pair[1])) up.set(top(pair[0]), top(pair[1]));
  }
  // The legs stand free below the gown, and the coat of the man hangs by its own weight on his shoulders. All else is one.
  const sets = new Map();
  for (const n of figure.names) { if (!sets.has(top(n))) sets.set(top(n), []); sets.get(top(n)).push(n); }
  assert.deepEqual([...sets.values()].map((s) => (s.includes('head') ? 'body' : s.includes('coat') ? 'coat' : s.join())).sort(), spec.woman ? ['body', 'legL', 'legR'] : ['body', 'coat', 'legL', 'legR']);
  return notes.join(', ');
});

/** The least distance between two pieces. */
const nearestOf = (figure, one, other) => { for (let reach = 0.002; reach < 0.3; reach *= 1.6) { const found = figure.contacts(one, other, reach); if (found.length) return Math.min(...found.map((c) => c.far)); } return Infinity; };
/** The corners of the hem of the coat, one in each quarter: of its lowest edge the corner that is nearest to the side slit. */
const hemCorners = (figure) => {
  const g = figure.names.indexOf('coat'), places = new Map(), { T, rest, group } = figure;
  for (let t = 0; t < figure.count; t++) if (group[t] === g) for (let k = 0; k < 3; k++) { const i = T[t * 3 + k]; places.set(i, V(rest[i], rest[i + 1], rest[i + 2])); }
  const low = Math.min(...[...places.values()].map((p) => p.y)), hem = [...places].filter(([, p]) => p.y < low + 0.018);
  return Object.fromEntries([['before L', 1, 1], ['before R', -1, 1], ['behind L', 1, -1], ['behind R', -1, -1]].map(([at, x, z]) => {
    const [i, p] = hem.filter(([, p]) => p.x * x > 0 && p.z * z > 0).reduce((best, one) => (one[1].x * x > best[1].x * x ? one : best));
    return [at, { i, p }];
  }));
};
/** The places where a level plane cuts the edges of a piece, each with the two corners of its edge and its share of the way between them. */
const cutsAt = (figure, name, y, keep = () => true) => {
  const cuts = [];
  const { T, P } = figure;
  for (const t of trianglesIn(figure, name)) for (let k = 0; k < 3; k++) {
    const [a, b] = [T[t * 3 + k], T[t * 3 + (k + 1) % 3]], [p, q] = [P[a + 1] - y, P[b + 1] - y];
    if (p * q > 0 || p === q) continue;
    const f = p / (p - q), at = [0, 1, 2].map((c) => P[a + c] + f * (P[b + c] - P[a + c]));
    if (keep(at)) cuts.push({ at, a, b, f });
  }
  return cuts;
};
/** Where a level plane cuts a piece: the lowest and the highest place along an axis. */
const spanAt = (figure, name, y, axis, keep) => { let [low, high] = [Infinity, -Infinity]; for (const { at } of cutsAt(figure, name, y, keep)) { low = Math.min(low, at[axis]); high = Math.max(high, at[axis]); } return [low, high]; };
/** How long a tape is that is laid level round these places. */
const girthOf = (places) => {
  const list = places.map((p) => [p[0], p[2]]).sort((p, q) => p[0] - q[0] || p[1] - q[1]), side = (l) => { const h = []; for (const p of l) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) <= (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0])) h.pop(); h.push(p); } return h.slice(0, -1); }, round = [...side(list), ...side(list.reverse())];
  return round.reduce((sum, p, i) => sum + Math.hypot(p[0] - round[(i + 1) % round.length][0], p[1] - round[(i + 1) % round.length][1]), 0);
};
/** The least that the simlah is open in front, from the hip up to where it lies on the shoulder beside the neck, measured across from edge to edge. The same places of the cloth are measured in every pose. */
const openingOf = (figure) => {
  const pairs = (figure.opening ??= Array.from({ length: 116 }, (_, i) => 0.8 + i * 0.005).map((y) => {
    const { rest } = figure, cuts = cutsAt({ ...figure, P: rest }, 'simlah', y, ([, , z]) => z > 0.04), left = cuts.filter(({ at }) => at[0] > 0), right = cuts.filter(({ at }) => at[0] < 0);
    assert.ok(left.length && right.length, `at ${y.toFixed(2)} m the simlah is not on both sides`);
    return [left.reduce((best, one) => (one.at[0] < best.at[0] ? one : best)), right.reduce((best, one) => (one.at[0] > best.at[0] ? one : best)), y];
  })), { P } = figure, placeOf = ({ a, b, f }) => [0, 1, 2].map((k) => P[a + k] + f * (P[b + k] - P[a + k]));
  return pairs.reduce((least, [l, r, y]) => { const [p, q] = [placeOf(l), placeOf(r)], wide = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); return wide < least.wide ? { wide, y } : least; }, { wide: Infinity });
};
/** The least that the simlah may be open in front. */
const OPEN = 0.09;

for (const tier of ['master', ...TIERS]) await check(`craft, biblical_man, ${tier}: four tzitzis at the four corners of the coat, the coat open down the front over the linen, a wide sash with a knot and two ends, bare feet`, async () => {
  const spec = ASSETS[1], figure = figureOf(spec, tier), notes = [], { P, T } = figure;
  assert.ok(!figure.part.includes('stocking'));
  // The tzitzis: from the very corner, white and techeiles, clear of the ground
  const corners = hemCorners(figure), far = [];
  for (const [at, { i, p }] of Object.entries(corners)) {
    const list = trianglesIn(figure, `tassel ${at}`);
    far.push(Math.min(...list.map((t) => placeToTriangle(P, i, T[t * 3], T[t * 3 + 1], T[t * 3 + 2]))));
    assert.ok(far.at(-1) <= TOUCH, `the tzitzis ${at} are ${mm(far.at(-1))} from the corner of the hem at (${p.toArray().map((v) => v.toFixed(3))})`);
  }
  const ends = Math.min(...Object.keys(corners).flatMap((at) => trianglesIn(figure, `tassel ${at}`).map((t) => figure.tLow[t * 3 + 1])));
  assert.ok(ends > 0.1, `the tzitzis end ${mm(ends, 1)} above the ground`);
  notes.push(`corner to tzitzis at most ${mm(Math.max(...far))}, their ends ${mm(ends, 0)} above the ground`);
  if (tier !== 'master') {
    const { gltf, imageOf } = readGlb(`public/models/${tier}/${spec.id}.glb`), mesh = figure.meshes.find((m) => partOf(m) === 'trim'), { index, attributes: { uv } } = mesh.geometry, at = new THREE.Vector2(), one = new THREE.Vector2();
    const colour = await pixelsOf(imageOf(gltf.materials.find((m) => m.name === mesh.material.name).pbrMetallicRoughness.baseColorTexture));
    mesh.material.map.updateMatrix();
    let [white, blue] = [0, 0];
    for (let t = 0; t < index.count; t += 3) {
      at.set(0, 0);
      for (let k = 0; k < 3; k++) at.add(one.fromBufferAttribute(uv, index.getX(t + k)));
      at.divideScalar(3).applyMatrix3(mesh.material.map.matrix);
      const o = 3 * (Math.min(colour.height - 1, Math.floor(at.y * colour.height)) * colour.width + Math.min(colour.width - 1, Math.floor(at.x * colour.width))), [r, g, b] = [0, 1, 2].map((k) => linearOf(colour.rgb[o + k]));
      if (b > r * 1.45 && b > 0.04) blue++; else if (r > 0.2 && g > 0.18 && b > 0.14) white++;
    }
    assert.ok(white > 15 && blue > 8, `the tzitzis have ${white} white and ${blue} blue triangles`);
  }
  // The coat: open in front from the collar to the hem, with the linen behind the opening, and close over it
  const lowest = Math.min(...Object.values(corners).map(({ p }) => p.y)), opening = Array.from({ length: Math.floor((1.36 - lowest) / 0.02) - 2 }, (_, i) => lowest + 0.05 + i * 0.02);
  assert.ok(lowest > 0.3 && lowest < 0.5 && opening.length > 40, `the hem of the coat is at ${mm(lowest, 0)}`);
  let narrow = Infinity;
  for (const y of opening) {
    const [, right] = spanAt(figure, 'coat', y, 0, ([x, , z]) => z > 0.03 && x < 0), [left] = spanAt(figure, 'coat', y, 0, ([x, , z]) => z > 0.03 && x > 0);
    assert.ok(Number.isFinite(left) && Number.isFinite(right), `at ${y.toFixed(2)} m the coat has no front on both sides`);
    if (Math.abs(y - 1.02) > 0.07) narrow = Math.min(narrow, left - right);
  }
  assert.ok(narrow > 0.03, `the front of the coat is only ${mm(narrow, 1)} open`);
  const seenAt = (y) => figure.sees([0, y, 3], [1e-9, 1e-9, -1]);
  for (const y of opening) assert.ok(['linen', 'band', 'knot', 'long end', 'short end'].includes(seenAt(y)), `at ${y.toFixed(2)} m one sees the ${seenAt(y)} in the opening of the coat`);
  assert.ok([0.5, 0.6, 1.2, 1.3].every((y) => seenAt(y) === 'linen'), 'the linen does not show in the opening');
  const apart = nearestOf(figure, 'coat', 'linen');
  assert.ok(apart > 0.002 && apart < 0.01, `the coat hangs ${mm(apart)} from the linen`);
  notes.push(`front open at least ${mm(narrow, 0)}, coat to linen ${mm(apart, 2)}`);
  // The hem of each half is straight: no rags
  const { rest } = figure, coat = [...new Set(trianglesIn(figure, 'coat').flatMap((t) => [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]]))].map((i) => rest[i + 1]), low = Math.min(...coat), edge = Math.max(...Object.values(corners).map(({ p }) => p.y)) - low;
  assert.ok(edge < 0.016, `the corners of the hem are up to ${mm(edge, 1)} above its lowest place`);
  // No skin and no hair comes through the head cloth
  const crown = Math.max(...trianglesIn(figure, 'head').map((t) => figure.tHigh[t * 3 + 1])), cloth = Math.max(...trianglesIn(figure, 'wrap').map((t) => figure.tHigh[t * 3 + 1]));
  assert.ok(cloth > crown + 0.005, `the head reaches ${mm(crown, 0)}, its cloth ${mm(cloth, 0)}`);
  return notes.join('; ');
});

for (const tier of ['master', ...TIERS]) await check(`craft, the two women, ${tier}: loose gowns with no girdle that get no narrower on the way down, dark stockings, no hair; the simlah is one cloth over both shoulders, open in front`, () => {
  const notes = [];
  for (const spec of [ASSETS[0], ASSETS[2]]) {
    const figure = figureOf(spec, tier), where = `${spec.short}/${tier}`, parts = new Set(figure.part);
    assert.ok(!parts.has('sash') && !parts.has('hair') && parts.has('stocking'), `${where}: parts ${[...parts]}`);
    const names = figure.meshes.flatMap(boneNamesOf), { T } = figure;
    // The trunk of the gown gets no narrower, from the bust over the waist and the hips to the hem: not by its width, not by its depth and not round about
    const g = figure.names.indexOf(spec.gown), trunks = [['the gown without its sleeves', trunkOf(figure, spec.gown)]];
    // The dress is looked at in a second way too: all of it that is not led by an arm
    if (spec === ASSETS[0]) trunks.push(['what no arm leads', { ...figure, names: ['trunk', 'over'], group: figure.group.map((x, t) => (x === g && [0, 1, 2].every((k) => !ofArm(names[T[t * 3 + k] / 3])) ? 0 : 2)), count: figure.count }]);
    for (const [what, trunk] of trunks) {
      const sizes = Array.from({ length: 121 }, (_, i) => 1.24 - i * 0.01).map((y) => { const cuts = cutsAt(trunk, 'trunk', y).map(({ at }) => at), [x, z] = [0, 2].map((k) => cuts.map((p) => p[k])); return { y, width: Math.max(...x) - Math.min(...x), depth: Math.max(...z) - Math.min(...z), girth: girthOf(cuts) }; });
      sizes.forEach((now, i) => { for (const k of ['width', 'depth', 'girth']) assert.ok(now[k] > 0.2 && (!i || now[k] > sizes[i - 1][k] - 1e-7), `${where}, ${what}: the ${k} goes from ${mm(sizes[i - 1]?.[k] ?? NaN)} down to ${mm(now[k])} at ${now.y.toFixed(2)} m`); });
      if (trunk === trunks[0][1]) notes.push(`${spec.short} ${mm(sizes[0].width, 0)} wide at the bust, ${mm(sizes[48].width, 0)} at ${sizes[48].y.toFixed(2)} m, ${mm(sizes.at(-1).width, 0)} at the hem, nowhere narrower than above`);
    }
    assert.ok(Math.min(...trianglesIn(figure, spec.gown).map((t) => figure.tLow[t * 3 + 1])) < 0.02, `${where}: the hem is too high`);
    if (spec === ASSETS[0]) {
      const head = Math.max(...trianglesIn(figure, 'wrap').map((t) => figure.tHigh[t * 3])) - Math.min(...trianglesIn(figure, 'wrap').map((t) => figure.tLow[t * 3])), [a, b] = spanAt(figure, 'dress', 0.06, 0);
      assert.ok((b - a) / head <= 3.05, `${where}: the hem is ${((b - a) / head).toFixed(2)} times as wide as the head`);
      notes.push(`hem ${((b - a) / head).toFixed(2)} times the head`);
      continue;
    }
    // The simlah: over the back, over both shoulders, down both sides of the front, and open between
    const { wide, y: at } = openingOf(figure);
    for (let y = 0.94; y < 1.3; y += 0.02) assert.ok(spanAt(figure, 'simlah', y, 2, ([x]) => Math.abs(x) < 0.03)[0] < -0.03, `${where}: at ${y.toFixed(2)} m the simlah is not in the back`);
    assert.ok(wide >= OPEN, `${where}: the simlah is only ${mm(wide, 1)} open in front at ${at.toFixed(2)} m`);
    for (const y of [0.9, 1, 1.1, 1.2, 1.28]) assert.equal(figure.sees([0, y, 3], [1e-9, 1e-9, -1]), 'gown', `${where}: at ${y} m`);
    for (const x of [-0.12, 0.12]) { const from = [x, 3, -0.02], t = figure.fire(...from, 1e-9, -1, 1e-9); assert.equal(figure.names[figure.group[t]], 'simlah', `${where}: the shoulder at ${x} m`); }
    const sides = figure.contacts('simlah', 'gown').map(({ t }) => figure.restOf(t).x);
    assert.ok(Math.min(...sides) < -0.05 && Math.max(...sides) > 0.05, `${where}: the simlah is not sewn on both shoulders`);
    notes.push(`simlah open at least ${mm(wide, 1)}`);
  }
  return notes.join('; ');
});

for (const spec of ASSETS) for (const tier of ['master', ...TIERS]) await check(`craft, ${spec.short}, ${tier}: the skirt has a lining, and it is inside of the gown all round`, () => {
  const figure = figureOf(spec, tier), mine = Uint8Array.from(figure.group, (g) => Number(figure.names[g] === spec.gown)), list = trianglesIn(figure, spec.gown).filter((t) => figure.lining[t]);
  let least = Infinity;
  for (const t of list) {
    // From outside, level, one meets the gown before one would meet its lining
    const p = figure.restOf(t), far = Math.hypot(p.x, p.z);
    if (far < 0.03) continue;
    const d = [-p.x / far, 1e-9, -p.z / far], hit = figure.fire(p.x - d[0] * 2, p.y, p.z - d[2] * 2, ...d, Infinity, mine);
    assert.ok(hit >= 0 && !figure.lining[hit] && figure.far < 2, `the lining at (${p.toArray().map((v) => v.toFixed(3))}) is not behind the gown`);
    least = Math.min(least, 2 - figure.far);
  }
  const top = Math.max(...list.map((t) => figure.restOf(t).y));
  assert.ok(list.length > 100 && top > 0.55, `${list.length} faces up to ${mm(top, 0)}`);
  return `${list.length} faces up to ${mm(top, 0)}, at least ${mm(least, 1)} behind the gown`;
});

await check('craft, shlishi_woman: the simpler file has the same collar in the back as the finer one', () => {
  const spec = ASSETS[0], notes = [];
  // The dress on the nape and between the shoulders, from behind: a step is where the simpler file lies further in or out
  const [fine, simple] = ['hd', 'lite'].map((tier) => figureOf(spec, tier));
  const dress = new Map([fine, simple].map((f) => [f, Uint8Array.from(f.group, (g) => Number(f.names[g] === 'dress'))]));
  let most = 0;
  for (let y = 1.2; y < 1.46; y += 0.004) for (let x = -0.04; x <= 0.0401; x += 0.005) {
    const z = [fine, simple].map((f) => { f.fire(x, y, -2, 1e-9, 1e-9, 1, Infinity, dress.get(f)); return f.far; });
    assert.ok(z.every(Number.isFinite), `no dress at (${x.toFixed(3)}, ${y.toFixed(3)})`);
    if (Math.abs(z[0] - z[1]) > most) { most = Math.abs(z[0] - z[1]); notes[0] = `the two files differ by at most ${mm(most, 2)} in the back, at (${x.toFixed(3)}, ${y.toFixed(3)})`; }
  }
  assert.ok(most < 0.004, notes[0]);
  return notes[0];
});

// ---------------------------------------------------------------------------
// 5. Every frame: nothing goes through anything else
// ---------------------------------------------------------------------------

/** What is wrong with the crossings of a figure in one pose. */
const faultsOf = (figure) => {
  const joined = new Map(CONTACTS[figure.spec.short].filter((c) => !c.held).map((c) => [pairName(...c.pair), c])), bad = [];
  for (const [key, list] of figure.crossings()) {
    const within = joined.get(key)?.within, wrong = within ? list.filter((pair) => !pair.every((t) => within(figure.restOf(t), figure.spec))) : list;
    if (wrong.length) bad.push(`${key}: ${wrong.length} pairs of triangles, the first at rest at (${figure.restOf(wrong[0][0]).toArray().map((v) => v.toFixed(3))})`);
    joined.delete(key);
  }
  for (const key of joined.keys()) bad.push(`${key}: came apart`);
  return bad;
};
/** What is held in a figure, each with the pairs of corners that touch at rest. */
const heldIn = (figure) => (figure.held ??= CONTACTS[figure.spec.short].filter((c) => c.held).map(({ pair }) => ({ key: pairName(...pair), pairs: figure.seam(...pair) }))).map((h) => ({ ...h, most: 0 }));
for (const spec of ASSETS) for (const tier of TIERS) await check(`every frame, ${spec.short}, ${tier}: no garment goes through itself, its lining, another one, a hand or a leg, and what is held stays held`, () => {
  const held = heldIn(figureOf(spec, tier)), bad = new Map();
  for (const { key, pairs } of held) assert.ok(pairs.length > 0, key);
  const frames = inEveryFrame(spec, tier, (figure, label) => {
    for (const fault of faultsOf(figure)) { const key = fault.split(':')[0]; if (!bad.has(key)) bad.set(key, []); bad.get(key).push(`${label}: ${fault}`); }
    for (const h of held) h.most = Math.max(h.most, figure.widest(h.pairs));
  }, 1, [2.3, 0]);
  assert.deepEqual([...bad].map(([key, list]) => `${key} in ${list.length} of ${frames} frames, first in ${list[0]}`), []);
  assert.equal(frames, 1 + 2 * SEQUENCES.length * FRAMES);
  for (const { key, most } of held) assert.ok(most <= TOUCH, `${key}: ${mm(most)} apart in some frame`);
  return `${frames} frames; ${held.map(({ key, most }) => `${key} at most ${mm(most)}`).join(', ')}`;
});
for (const tier of ['master', ...TIERS]) await check(`every frame, the tzitzis, ${tier}: each hangs from its corner of the coat, at most ${mm(TOUCH, 2)} from it, and clear of the ground`, () => {
  const spec = ASSETS[1], figure = figureOf(spec, tier), { T } = figure, corners = Object.entries(hemCorners(figure)).map(([at, { i }]) => ({ at, i, list: trianglesIn(figure, `tassel ${at}`) }));
  let [most, low, where] = [0, Infinity, ''];
  const frames = inEveryFrame(spec, tier, ({ P, tLow }, label) => {
    for (const { at, i, list } of corners) {
      const far = Math.min(...list.map((t) => placeToTriangle(P, i, T[t * 3], T[t * 3 + 1], T[t * 3 + 2])));
      if (far > most) { most = far; where = `${at}, ${label}`; }
      low = Math.min(low, ...list.map((t) => tLow[t * 3 + 1]));
    }
  }, 1, [2.3, 0]);
  assert.equal(corners.length, 4);
  assert.ok(most <= TOUCH, `${mm(most, 4)} from the corner ${where}`);
  assert.ok(low > 0.1, `the tzitzis come to ${mm(low, 1)} above the ground`);
  return `${frames} frames, at most ${mm(most, 4)} from the corner, at least ${mm(low, 0)} above the ground`;
});
for (const tier of ['master', ...TIERS]) await check(`every frame, the simlah, ${tier}: at least ${mm(OPEN, 0)} open in front`, () => {
  let least = { wide: Infinity };
  const frames = inEveryFrame(ASSETS[2], tier, (figure, label) => { const now = openingOf(figure); if (now.wide < least.wide) least = { ...now, label }; }, 1, [2.3, 0]);
  assert.ok(least.wide >= OPEN, `${mm(least.wide, 1)} at ${least.y.toFixed(2)} m, ${least.label}`);
  return `${frames} frames, at least ${mm(least.wide, 1)}, at ${least.y.toFixed(2)} m, ${least.label}`;
});

// ---------------------------------------------------------------------------
// 6. Tznius: of a woman one sees the face and the hands, and no other skin
// ---------------------------------------------------------------------------

/**
 * The skin that may not be seen: everything but the hands below the wrists and the front of the face. The face ends in front of the axis of the head and at the
 * chin; the nape, the sides of the neck, the throat and the ears are forbidden.
 */
const forbiddenOf = (figure) => {
  if (figure.forbidden) return figure.forbidden;
  const { spec } = figure, { head } = bonesOf(freshOf(spec.id, 'hd')), limit = head.getWorldPosition(V()).z + 0.005, bad = new Uint8Array(figure.count), list = [];
  let nape = 0;
  for (let t = 0; t < figure.count; t++) {
    if (figure.part[t] !== 'skin') continue;
    const p = figure.restOf(t), hand = p.y < 1.3 && Math.abs(p.x) > 0.19, face = p.y >= spec.chin && p.z > limit && Math.abs(p.x) < 0.078;
    if (hand || face) continue;
    bad[t] = 1;
    list.push(t);
    if (p.y > 1.38 && p.z < limit - 0.02) nape++;
  }
  // Points of a triangle: near its corners, on its edges and in its middle
  const points = [0.97, 0.79].flatMap((c) => [0, 1, 2].map((k) => [0, 1, 2].map((j) => (j === k ? c : (1 - c) / 2)))).concat([0, 1, 2].map((k) => [0, 1, 2].map((j) => (j === k ? 0.004 : 0.498))), [[1 / 3, 1 / 3, 1 / 3]]);
  const open = Uint8Array.from(bad, (b) => 1 - b), blocker = new Int32Array(figure.count * points.length).fill(-1);
  assert.ok(list.length > 60 && nape > 30, `${spec.short}: ${list.length} forbidden triangles, ${nape} of them in the nape`);
  return (figure.forbidden = { list, nape, points, open, blocker, limit });
};
/** Where an eye at one of `eyes` sees forbidden skin. A point of the skin is hidden when the front of something else is on the way to it. */
const skinSeen = (figure, eyes, room = 1) => {
  const { list, points, open, blocker } = forbiddenOf(figure), { P, T, N } = figure, out = [];
  let rays = 0;
  for (const t of list) for (const eye of eyes) {
    const [a, b, c] = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]], o = t * 3;
    if (N[o] * (eye[0] - P[a]) + N[o + 1] * (eye[1] - P[a + 1]) + N[o + 2] * (eye[2] - P[a + 2]) <= 0) continue;
    for (let q = 0; q < points.length; q++) {
      const [u, v, w] = points[q], d = [0, 1, 2].map((k) => u * P[a + k] + v * P[b + k] + w * P[c + k] - eye[k]), key = t * points.length + q, last = blocker[key];
      rays++;
      if (last >= 0) { const far = figure.meets(last, ...eye, ...d); if (far > 0 && far < 1 - 1e-6) continue; }
      const found = figure.fire(...eye, ...d, 1 - 1e-6, open, true);
      if (found >= 0) { blocker[key] = found; continue; }
      out.push(`the skin that is at rest at (${figure.restOf(t).toArray().map((x) => x.toFixed(3))}), seen from (${eye.map((x) => (x / room).toFixed(2))})`);
    }
  }
  return { rays, out };
};
/** Eyes 25 mm above the paving, at the feet and further off, and eyes at the height of people all round. */
const EYES = [
  ...[0.12, 0.35, 0.8, 1.8].flatMap((r, n) => Array.from({ length: n ? 24 : 12 }, (_, i) => [r, 0.025, (i + n / 4) / (n ? 24 : 12)])),
  ...[1.2, 1.45, 1.65].flatMap((y, n) => Array.from({ length: 36 }, (_, i) => [0.83, y, (i + n / 3) / 36])),
].map(([r, y, turn]) => [Math.sin(turn * Math.PI * 2) * r, y, Math.cos(turn * Math.PI * 2) * r]);
/** In each frame a sixth of the eyes looks, another sixth in the next one. At rest all look. */
const eyesFor = (n) => (n ? EYES.filter((_, i) => i % 6 === n % 6) : EYES);
for (const spec of [ASSETS[0], ASSETS[2]]) for (const tier of TIERS) await check(`tznius, ${spec.short}, ${tier}: no skin but that of the face and the hands is seen, from below and from all sides, at rest and in motion`, () => {
  const seenIt = [];
  let rays = 0;
  const frames = inEveryFrame(spec, tier, (figure, label, n) => { const look = skinSeen(figure, eyesFor(n)); rays += look.rays; seenIt.push(...look.out.map((s) => `${label}: ${s}`)); }, 6);
  assert.deepEqual([seenIt.length, ...seenIt.slice(0, 4)], [0]);
  const { list, nape, points } = forbiddenOf(figureOf(spec, tier));
  assert.ok(frames > 60 && rays > 1e6, `${frames} frames, ${rays} rays`);
  return `${list.length} forbidden triangles (${nape} in the nape), ${points.length} points on each, ${frames} poses, ${(rays / 1e6).toFixed(1)} million rays, 0 reach skin`;
});

// ---------------------------------------------------------------------------
// 7. From 30 degrees below one sees no hole in a garment
// ---------------------------------------------------------------------------

/** The size in mm² of all voids that one sees from below, 30 degrees, from the side `turn`. One pixel is 1 mm². `cover`: a front face as near as this to the middle of a pixel, in mm, covers it. */
const voidsFrom = (() => {
  let front = new Uint8Array(0), back = front;
  return (figure, turn, cover = 0.1) => {
    const [s, c, up, out] = [Math.sin(turn), Math.cos(turn), Math.sin(Math.PI / 6), Math.cos(Math.PI / 6)], { P, T, N, count, part } = figure, U = new Float64Array(P.length / 3), W = new Float64Array(P.length / 3);
    let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9];
    // The eye looks along (-s out, up, -c out). Its picture has the axes (c, 0, -s) and (s up, out, c up)
    for (let i = 0, o = 0; i < U.length; i++, o += 3) {
      const u = (P[o] * c - P[o + 2] * s) * 1000, w = (P[o] * s * up + P[o + 1] * out + P[o + 2] * c * up) * 1000;
      U[i] = u; W[i] = w;
      x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, w); y1 = Math.max(y1, w);
    }
    x0 = Math.floor(x0) - 2; y0 = Math.floor(y0) - 2;
    const wide = Math.ceil(x1) + 2 - x0, high = Math.ceil(y1) + 2 - y0, size = wide * high;
    if (front.length < size) { front = new Uint8Array(size); back = new Uint8Array(size); } else { front.fill(0, 0, size); back.fill(0, 0, size); }
    for (let t = 0; t < count; t++) {
      const o = t * 3, faces = N[o] * -s * out + N[o + 1] * up + N[o + 2] * -c * out < 0;
      if (!faces && !/^(?:cloth|mantle|scarf|sash)$/.test(part[t])) continue;
      const [i, j, k] = [T[o] / 3, T[o + 1] / 3, T[o + 2] / 3], ax = U[i], ay = W[i], bx = U[j], by = W[j], cx = U[k], cy = W[k], turnOf = Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)), room = faces ? cover : 0, to = faces ? front : back;
      if (!turnOf) continue;
      const x3 = [ax, bx, cx, ax], y3 = [ay, by, cy, ay], [lx, hx, ly, hy] = [Math.min(ax, bx, cx) - room, Math.max(ax, bx, cx) + room, Math.min(ay, by, cy) - room, Math.max(ay, by, cy) + room];
      for (let y = Math.ceil(ly - y0 - 0.5); y + y0 + 0.5 <= hy; y++) {
        // The part of this row that is on the inner side of all three edges
        const py = y + y0 + 0.5;
        let [from, to3] = [lx, hx];
        for (let e = 0; e < 3; e++) {
          const ex = x3[e + 1] - x3[e], ey = y3[e + 1] - y3[e], long = Math.hypot(ex, ey) || 1, nx = (-ey / long) * turnOf, left = -room - (ex / long) * turnOf * (py - y3[e]);
          if (Math.abs(nx) < 1e-12) { if (left > 0) to3 = -Infinity; } else if (nx > 0) from = Math.max(from, x3[e] + left / nx); else to3 = Math.min(to3, x3[e] + left / nx);
        }
        for (let x = Math.ceil(from - x0 - 0.5), end = to3 - x0 - 0.5; x <= end; x++) to[y * wide + x] = 1;
      }
    }
    let [voids, body] = [0, 0];
    for (let i = 0; i < size; i++) { if (front[i]) body++; else if (back[i]) voids++; }
    return { voids, body };
  };
})();
const TURNS = Array.from({ length: 36 }, (_, i) => (i * Math.PI) / 18);

await check('voids: the search finds a hole that is cut into a garment', () => {
  const figure = figureOf(ASSETS[0], 'lite'), { T } = figure, lining = trianglesIn(figure, 'dress').filter((t) => figure.lining[t]);
  assert.ok(lining.length > 100, `the lining has ${lining.length} faces`);
  assert.equal(voidsFrom(figure, 0).voids, 0);
  // Without its lining the dress is open from below
  const cut = Object.assign(Object.create(Figure.prototype), figure, { T: T.slice() });
  for (const t of lining) for (let k = 0; k < 3; k++) cut.T[t * 3 + k] = cut.T[t * 3];
  const least = Math.min(...TURNS.map((turn) => voidsFrom(cut, turn).voids));
  assert.ok(least > 20_000, `only ${least} mm² are found`);
  return `at least ${least} mm² without the lining, 0 mm² with it`;
});
for (const spec of ASSETS) for (const tier of TIERS) await check(`voids, ${spec.short}, ${tier}: from 30 degrees below, from 36 sides, one sees no open inside of a garment, at rest and in motion`, () => {
  const bad = [];
  let looks = 0, least = Infinity;
  const poses = inEveryFrame(spec, tier, (figure, label) => {
    for (const [i, turn] of TURNS.entries()) { const { voids, body } = voidsFrom(figure, turn); looks++; least = Math.min(least, body); if (voids) bad.push(`${label}, from ${i * 10} degrees: ${voids} mm²`); }
  }, 10);
  assert.deepEqual(bad, []);
  assert.ok(looks === poses * 36 && poses > 60 && least > 200_000, `${looks} looks, the smallest at ${least} mm² of the figure`);
  return `${looks} looks in ${poses} poses, 0 mm²`;
});

// ---------------------------------------------------------------------------
// 8. In the street: shoes, hems and layers, on the ground that is drawn
// ---------------------------------------------------------------------------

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
const mounted = async (spec, quality, more = {}) => {
  const manager = createSculptedHeroHumanManager({ tintCloth: applySafeClothTint }), root = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.7, 0.3), new THREE.MeshStandardMaterial()));
  manager.register({ root, asset: spec.id, ...more });
  manager.setQuality(quality);
  return { manager, root, sculpt: await sculptIn(manager, root, spec) };
};
const sculptIn = async (manager, root, spec) => {
  const end = Date.now() + 20_000;
  while (!manager.isRigged(root)) { assert.ok(Date.now() < end, `${spec.short}: the sculpt does not come`); await pause(); }
  return root.children.find((c) => c.name === `sculpted-human-${spec.id}`);
};
const shoesOf = (sculpt) => { const shoes = all(sculpt, (o) => o.name === 'shoe'); assert.equal(shoes.length, 2, `${sculpt.name}: ${shoes.length} shoes`); return shoes; };

/**
 * The edges of the lowest half metre of a gown, and how long each is before anything moves. In the street the loader gives a robe a shape of its own that opens at
 * the knees, so the lengths are those of the mesh that is worn. Its packed places are put on the bones by the matrix of the pelvis.
 */
const skirts = new Map();
const skirtOf = (figure, person) => {
  const { spec } = figure, cloth = skinsOf(person).find((m) => partOf(m) === 'cloth'), first = figure.first[figure.meshes.findIndex((m) => partOf(m) === 'cloth')], { index, attributes: { position } } = cloth.geometry;
  if (skirts.has(position)) return skirts.get(position);
  const { bones, boneInverses } = cloth.skeleton, model = templates[`lite/${spec.id}`];
  model.updateMatrixWorld(true);
  const rest = model.getObjectByName('pelvis').matrixWorld.clone().multiply(boneInverses[bones.findIndex(({ name }) => name === 'pelvis')]).multiply(cloth.bindMatrix);
  const at = Array.from({ length: position.count }, (_, i) => V().fromBufferAttribute(position, i).applyMatrix4(rest)), low = Math.min(...at.map((p) => p.y)), high = Math.max(...at.map((p) => p.y)), edges = new Map();
  assert.ok(low > -0.05 && low < 0.3 && high > 1.3 && high < 1.6, `${spec.short}: the gown goes from ${mm(low)} to ${mm(high)} at rest`);
  for (let i = 0; i < index.count; i += 3) for (let k = 0; k < 3; k++) {
    const [p, q] = [index.getX(i + k), index.getX(i + (k + 1) % 3)].sort((x, y) => x - y), long = at[p].distanceTo(at[q]);
    if (at[p].y < low + 0.5 && at[q].y < low + 0.5 && long > 0.004) edges.set(`${p},${q}`, [first + p * 3, first + q * 3, long]);
  }
  assert.ok(edges.size > 100, `${spec.short}: ${edges.size} edges`);
  skirts.set(position, [...edges.values()]);
  return skirts.get(position);
};
const stretchOf = (figure, person, size) => { const { P } = figure; let most = 0; for (const [a, b, long] of skirtOf(figure, person)) most = Math.max(most, Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]) / long / size); return most; };

/** The faces of the shoes that go through a garment. */
const shoesThrough = (figure, shoes) => {
  const { P, T, order, from, to, next, low, high, group, isBody } = figure;
  let n = 0;
  for (const shoe of shoes) {
    const at = pointsOf(shoe), ids = shoe.geometry.index ? Array.from(shoe.geometry.index.array) : at.map((_, i) => i), Q = new Float64Array(18);
    for (let i = 0; i < ids.length; i += 3) {
      const [a, b, c] = [at[ids[i]], at[ids[i + 1]], at[ids[i + 2]]], box = new THREE.Box3().setFromPoints([a, b, c]), stack = [0];
      a.toArray(Q, 0); b.toArray(Q, 3); c.toArray(Q, 6);
      while (stack.length) {
        const m = stack.pop(), o = m * 3;
        if (low[o] > box.max.x || high[o] < box.min.x || low[o + 1] > box.max.y || high[o + 1] < box.min.y || low[o + 2] > box.max.z || high[o + 2] < box.min.z) continue;
        if (next[m]) { stack.push(m + 1, next[m]); continue; }
        for (let j = from[m]; j < to[m]; j++) {
          const t = order[j];
          if (isBody[group[t]]) continue;
          for (let k = 0; k < 3; k++) for (let e = 0; e < 3; e++) Q[9 + k * 3 + e] = P[T[t * 3 + k] + e];
          if ([[0, 3], [3, 6], [6, 0]].some(([p, q]) => pierces(Q, p, q, 9, 12, 15) || pierces(Q, p + 9, q + 9, 0, 3, 6))) n++;
        }
      }
    }
  }
  return n;
};

/**
 * How deep a shoe may be in the paving, or both above it. The steps of the road are drawn up to 1.93 mm below the height at which people walk: everybody stands that
 * high above them. A foot that is turned adds up to 0.14 mm, for the loader puts the sole 12 mm below the foot along the leg and not straight down. The bones of the
 * man turn both of his feet in the same moment, so for him the two add up to 2.07 mm. No shape of this model can change that; it is the same with the man of cycle 18.
 */
const SHOE = { shlishi_woman: 0.002, biblical_woman: 0.002, biblical_man: 0.0021 };

for (const spec of ASSETS) await check(`shoes, ${spec.short}: on level and on rolling ground the lower shoe is on the ground, the foot stays in it, and it is clear of the hem`, async () => {
  const most = { idle: 0, walk: 0 };
  for (const quality of ['high', 'ultra']) {
    const { manager, root, sculpt } = await mounted(spec, quality, { shoes: true, shoeColor: 0x2c241e }), shoes = shoesOf(sculpt), figure = figureOf(spec, quality === 'high' ? 'lite' : 'hd');
    const stand = (kind, ground, where) => {
      root.updateMatrixWorld(true);
      const off = Math.abs(Math.min(...shoes.flatMap((shoe) => pointsOf(shoe).map((p) => p.y))) - ground);
      most[kind] = Math.max(most[kind], off);
      assert.ok(off <= 0.002, `${quality}, ${where}: the lower shoe is ${mm(off)} off the ground`);
      assert.deepEqual(faultsOf(figure.read(sculpt)), [], `${quality}, ${where}`);
      assert.equal(shoesThrough(figure, shoes), 0, `${quality}, ${where}: a shoe goes through a garment`);
    };
    for (let f = 1; f <= 60; f++) { manager.update(f / 60, 1 / 60); stand('idle', 0, `standing, frame ${f}`); }
    for (let f = 1; f <= 60; f++) { const t = 1 + f / 60, ground = 0.08 * Math.sin(t * 0.7); root.position.set(0, ground, t * 0.9); manager.update(t, 1 / 60); stand('walk', ground, `walking, frame ${f}`); }
    // The loader takes out what is hidden in a shoe. What it still draws of a foot below the rim has to be in the shoe: a ray from there goes out of the leather an odd number of times
    root.position.set(0, 0, 0);
    manager.update(2.2, 1 / 60);
    root.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(), both = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), way = V(0.31, 0.93, 0.2).normalize(), facesOf = (list) => list.filter((m) => /^(?:skin|stocking)$/.test(partOf(m))).reduce((n, m) => n + m.geometry.index.count / 3, 0);
    const taken = facesOf(figure.meshes) - facesOf(skinsOf(sculpt));
    assert.ok(taken > 50, `${quality}: only ${taken} faces of the feet are taken out`);
    let [drawn, out] = [0, 0];
    for (const shoe of shoes) {
      shoe.geometry.computeBoundingBox();
      const { min, max } = shoe.geometry.boundingBox, leather = new THREE.Mesh(shoe.geometry, both), back = shoe.matrixWorld.clone().invert(), side = shoe.parent.name.at(-1);
      for (const mesh of skinsOf(sculpt).filter((m) => /^(?:skin|stocking)$/.test(partOf(m)))) {
        const { index, attributes: { skinIndex, skinWeight } } = mesh.geometry, foot = mesh.skeleton.bones.findIndex((b) => b.name === `foot${side}`), at = pointsOf(mesh);
        for (let i = 0; i < index.count; i += 3) {
          const ids = [0, 1, 2].map((k) => index.getX(i + k));
          if (!ids.some((j) => [0, 1, 2, 3].some((k) => skinIndex.getComponent(j, k) === foot && skinWeight.getComponent(j, k) > 0.05))) continue;
          const p = at[ids[0]].clone().add(at[ids[1]]).add(at[ids[2]]).divideScalar(3).applyMatrix4(back);
          drawn++;
          if (p.y > max.y - ((max.z - p.z) / (max.z - min.z) < 0.44 ? 0 : 0.035)) continue;
          ray.set(p, way);
          if (ray.intersectObject(leather, false).length % 2 === 0) out++;
        }
      }
    }
    both.dispose();
    assert.ok(drawn > 5, `${quality}: only ${drawn} faces of the ankles are drawn`);
    assert.equal(out, 0, `${quality}: ${out} faces of the feet are outside of the shoes`);
    manager.dispose();
  }
  return `at most ${mm(most.idle)} off while standing, ${mm(most.walk)} while walking; 0 faces of the feet outside of the shoes`;
});

const AMAH = 0.48, KINDS = ['man', 'woman', 'elder', 'child'], GOLD = 0xcda149;
const boundsAt = (list, i) => [Math.min, Math.max].map((most) => [0, 1, 2].map((k) => most(list[i + k], list[i + k + 3], list[i + k + 6])));
const sculptsIn = (root) => all(root, (o) => o.name.startsWith('sculpted-human-') && seen(o));
let built = null;
/** The city and its hills as they are built, with the people in it. `pave` gives the uppermost face at a place of all that is drawn there but plants, stalls and people. */
const city = async (era, meters, coarse) => {
  if (!built) {
    const [{ buildJerusalemCity }, { SCALE_PIVOT_METERS }, scene, { ophelWay }] = [await load('builders/jerusalemCity'), await load('data/units'), await load('engine/scene'), await load('engine/ophelGate')], paint = new THREE.MeshStandardMaterial();
    const land = scene.buildJerusalemTerrain(new Proxy({}, { get: (_, key) => (key === 'createLinkedVariant' ? () => ({ material: paint, dispose() {} }) : key === 'syncLinked' ? () => {} : paint) }), new Proxy({}, { get: () => ({ value: V(0, 1, 0) }) }), {});
    const town = buildJerusalemCity(plainLibrary(), { onModernAerial: (near, wide, on) => land.setModernAerial(near, wide, on) }), temple = new THREE.Group(), world = new THREE.Group().add(temple, town.group, land.group);
    town.setExistingPlatform(false);
    built = { town, temple, world, land, ophelWay, pivot: V(...SCALE_PIVOT_METERS) };
  }
  const { town, temple, world, land, ophelWay, pivot } = built, scale = meters / AMAH, camera = new THREE.PerspectiveCamera();
  setQuality('high');
  town.setQuality('high');
  town.setEra(era);
  temple.position.copy(pivot).multiplyScalar(1 - scale);
  temple.scale.setScalar(scale);
  land.setCoarse(coarse);
  town.update(0);
  world.updateMatrixWorld(true);
  let time = 0;
  const { group } = town, m = new THREE.Matrix4(), dye = new THREE.Color();
  /** Where nobody is sculpted: at the ends of the road, at the few high steps below the Ophel gate, and whoever wears gold. */
  const isSimple = ({ x, z }, coat) => {
    const { south } = ophelWay(), far = (t) => Math.hypot(t.mx - x, t.mz - z);
    return era === 'bayis_shlishi' ? coat === GOLD : far(south[0]) < 9 || far(south.at(-1)) < 9 || south.some((t, i) => i > 0 && Math.abs(t.y - south[i - 1].y) > 0.22 && far(t) < 5);
  };
  const walkers = () => KINDS.flatMap((kind) => {
    const mesh = group.getObjectByName(`aliyah-laregel-${kind}`);
    return mesh ? Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m); mesh.getColorAt(i, dye); return { kind, at: V().setFromMatrixPosition(m), free: Math.abs(m.determinant()) > 1e-12 && !isSimple(V().setFromMatrixPosition(m), dye.getHex()) }; }) : [];
  });
  return {
    sculpts: () => sculptsIn(group),
    get time() { return time; },
    /** `eye`: where the visitor stands. The engine tells the street when it draws the legs. */
    async step(eye, dt, wait = true) {
      camera.position.copy(eye);
      camera.updateMatrixWorld();
      const legs = group.getObjectByName('aliyah-laregel-legs');
      legs.onBeforeRender(null, null, camera, legs.geometry, legs.material, null);
      if (wait) await pause();
      town.update(time += dt);
      for (const s of sculptsIn(group)) s.parent.updateMatrixWorld(true);
    },
    /** Goes to the one of these moments and places with the most grown walkers within 25 m, a man beside a woman. */
    busiest(times) {
      let best = null;
      for (const t of times) {
        town.update(t);
        const list = walkers().filter((w) => w.free && w.kind !== 'child');
        for (const w of list) {
          const near = list.filter((o) => o.at.distanceTo(w.at) < 25);
          if (near.length > (best?.near ?? 0) && ['man', 'woman'].every((kind) => near.some((o) => o.kind === kind && o.at.distanceTo(w.at) < 6))) best = { near: near.length, t, eye: w.at.clone().add(V(1.5, 1.6, -1.5)) };
        }
      }
      assert.ok(best, 'no man walks beside a woman');
      town.update(time = best.t);
      return best.eye;
    },
    pave(middle, reach = 45) {
      const map = new Map(), key = (x, z) => x * 4096 + z, [a, b, c] = [V(), V(), V()];
      let faces = 0;
      for (const mesh of all(world, (o) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && seen(o) && o.geometry.attributes.position && !/^shoe |aliyah-laregel|mikvaos|tabernae|street-props|doves/i.test(`${o.name} ${o.parent.name}`))) {
        const box = new THREE.Box3().setFromObject(mesh);
        if (box.min.x > middle.x + reach || box.max.x < middle.x - reach || box.min.z > middle.z + reach || box.max.z < middle.z - reach) continue;
        const { index, attributes: { position }, drawRange } = mesh.geometry, end = Math.min(index?.count ?? position.count, drawRange.start + drawRange.count);
        for (let i = drawRange.start; i < end; i += 3) {
          for (const [k, v] of [a, b, c].entries()) v.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld);
          if ((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z) <= 1e-9) continue;
          const face = [...a.toArray(), ...b.toArray(), ...c.toArray()], [low, high] = boundsAt(face, 0);
          for (let x = Math.floor(Math.max(low[0], middle.x - reach)); x <= Math.min(high[0], middle.x + reach); x++) for (let z = Math.floor(Math.max(low[2], middle.z - reach)); z <= Math.min(high[2], middle.z + reach); z++) { const k = key(x, z); if (!map.has(k)) map.set(k, []); map.get(k).push(face); faces++; }
        }
      }
      assert.ok(faces > 10, 'no ground is drawn there');
      return ({ x, y, z }) => {
        let best = -Infinity;
        for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of map.get(key(Math.floor(x), Math.floor(z))) ?? []) {
          const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz), u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
          if (!(u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6)) continue;
          const h = u * ay + v * by + (1 - u - v) * cy;
          if (h > best && h < y + 0.5) best = h;
        }
        return best;
      };
    },
  };
};
const TIMES = Array.from({ length: 40 }, (_, i) => i * 7.3);

for (const [era, people] of [['bayis_shlishi', [ASSETS[0]]], ['bayis_rishon', [ASSETS[1], ASSETS[2]]]]) for (const meters of [0.48, 0.54, 0.576]) for (const coarse of [false, true]) await check(`street, ${people.map((p) => p.short).join(' and ')}, amah of ${meters} m, ${coarse ? 'coarse' : 'fine'} ground: shoes on the paving, no hem over-stretched, nothing goes through anything, no forbidden skin`, async () => {
  const s = await city(era, meters, coarse), third = [0.48, 0.54, 0.576].indexOf(meters), most = Object.fromEntries(people.map((p) => [p.short, { deep: 0, float: 0, stretch: 0, shoes: 0, looks: 0, rays: 0, sides: 0, apart: 0, open: Infinity, tiers: new Set() }]));
  for (const quality of ['high', 'ultra']) {
    setQuality('medium');
    // Each combination at other moments, so at other places of the way
    const eye = s.busiest(TIMES.map((t) => t + 97 * third + (coarse ? 53 : 0) + (quality === 'ultra' ? 41 : 0))), top = s.pave(eye), tier = quality === 'high' ? 'lite' : 'hd';
    setQuality(quality);
    for (let i = 0; i < 90 && s.sculpts().length < 5; i++) await s.step(eye, 1 / 15);
    for (let frame = 0; frame < 90; frame++) {
      await s.step(eye, 1 / 60, frame % 10 === 0);
      for (const person of s.sculpts()) {
        const spec = people.find((p) => person.name.endsWith(p.id));
        if (!spec) continue;
        const mine = most[spec.short], where = `${quality}, ${spec.short}, ${person.parent.name} at ${s.time.toFixed(2)} s`, shoes = shoesOf(person);
        const deep = Math.max(...shoes.map((shoe) => Math.max(...pointsOf(shoe).map((p) => top(p) - p.y))));
        mine.shoes++;
        mine.tiers.add(tier);
        mine.deep = Math.max(mine.deep, deep);
        mine.float = Math.max(mine.float, -deep);
        assert.ok(Math.abs(deep) <= SHOE[spec.short], `${where}: the lower shoe is ${mm(deep)} in the paving`);
        const figure = figureOf(spec, tier).read(person);
        if (frame % 3) continue;
        mine.looks++;
        const size = person.getWorldScale(V()).y, stretch = stretchOf(figure, person, size);
        mine.stretch = Math.max(mine.stretch, stretch);
        assert.ok(stretch <= 1.35, `${where}: an edge of the hem is ${stretch.toFixed(3)} times as long as at rest`);
        assert.deepEqual(faultsOf(figure), [], where);
        assert.equal(shoesThrough(figure, shoes), 0, `${where}: a shoe goes through a garment`);
        for (const { key, pairs } of heldIn(figure)) { const far = figure.widest(pairs); mine.apart = Math.max(mine.apart, far); assert.ok(far <= TOUCH, `${where}: ${key} ${mm(far, 4)} apart`); }
        if (spec.over === 'simlah') { const { wide, y } = openingOf(figure); mine.open = Math.min(mine.open, wide / size); assert.ok(wide / size >= OPEN, `${where}: the simlah is ${mm(wide / size, 1)} open at ${y.toFixed(2)} m`); }
        if (frame % 45 === 0) for (const [i, turn] of TURNS.entries()) { mine.sides++; const { voids } = voidsFrom(figure, turn); assert.equal(voids, 0, `${where}: from ${i * 10} degrees and 30 degrees below one sees ${voids} mm² of the inside of a garment`); }
        if (!spec.woman || frame % 9) continue;
        // Eyes 25 mm above the paving round her, and at the height of people
        const at = V().setFromMatrixPosition(person.matrixWorld), eyes = eyesFor(mine.looks).map(([x, y, z]) => { const p = V(at.x + x * size, at.y + 0.4, at.z + z * size); return [p.x, y < 0.1 ? Math.min(top(p), at.y + 0.3) + 0.025 : at.y + y * size, p.z]; }).filter((p) => p.every(Number.isFinite)), look = skinSeen(figure, eyes);
        mine.rays += look.rays;
        assert.deepEqual(look.out.slice(0, 3), [], where);
      }
    }
  }
  for (const spec of people) { const mine = most[spec.short]; assert.ok(mine.tiers.size === 2 && mine.shoes > 90 && mine.looks > 30 && mine.sides >= 72 && (!spec.woman || mine.rays > 20_000), `${spec.short}: ${JSON.stringify({ ...mine, tiers: [...mine.tiers] })}`); }
  return Object.entries(most).map(([who, m]) => `${who}: shoe at most ${mm(m.deep)} in and ${mm(m.float)} above, hem ${m.stretch.toFixed(3)} times, what is held at most ${mm(m.apart)} apart, ${Number.isFinite(m.open) ? `simlah at least ${mm(m.open, 1)} open, ` : ''}${m.looks} looks at the layers, ${m.sides} from below`).join('; ');
});

// ---------------------------------------------------------------------------
// 9. Dyes, WebGPU materials, and nothing left behind
// ---------------------------------------------------------------------------

await check('dyes: each garment takes its own dye and nothing else does; no WebGPU material falls back; all skeletons are disposed of', async () => {
  const { createTslSceneBridge } = await vite.ssrLoadModule('/src/materials/tslShaders.ts');
  const v3 = () => ({ value: new THREE.Vector3() });
  const col = () => ({ value: new THREE.Color() });
  const bridge = createTslSceneBridge({
    skyUniforms: {
      uTime: { value: 0 }, uSunDirection: v3(), uGlowDirection: v3(), uSunRadiance: col(), uZenith: col(),
      uHorizon: col(), uGround: col(), uSunElevation: { value: 0.4 }, uExposure: { value: 1 },
      uClouds: { value: 0 }, uStars: { value: 0 }, uMist: { value: new THREE.Vector4() },
    },
  });

  const DYES = [
    { cloth: 0x2a4563, mantle: 0x7c5534, sash: 0x8a3428, scarf: 0x5c7388 },
    { cloth: 0x5b3746, mantle: 0x556442, sash: 0x364d68, scarf: 0xd6cab0 },
  ];
  let totalBridged = 0;
  let totalDisposed = 0;

  for (const spec of ASSETS) {
    const colorOf = (mesh) => {
      const vc = mesh.geometry.getAttribute('color');
      const base = mesh.material.color.clone();
      if (vc) base.multiply(new THREE.Color(vc.getX(0), vc.getY(0), vc.getZ(0)));
      return base.getHexString();
    };
    const snapshots = [];
    for (const dye of DYES) {
      const mgr = createSculptedHeroHumanManager({ tintCloth: applySafeClothTint });
      const root = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.7, 0.3), new THREE.MeshStandardMaterial()));
      const dyeProps = Object.fromEntries(spec.tintSlots.map((k) => [k, dye[k]]));
      mgr.register({ root, asset: spec.id, ...dyeProps });
      mgr.setQuality('high');
      const deadline = Date.now() + 10_000;
      while (!mgr.isRigged(root)) {
        if (Date.now() > deadline) throw new Error(`${spec.short}: tint mount timeout`);
        await new Promise((r) => setTimeout(r, 5));
      }
      mgr.update(0.2, 1 / 60);
      const sculpt = root.children.find((c) => c.name === `sculpted-human-${spec.id}`);
      snapshots.push(Object.fromEntries(skinsOf(sculpt).map((m) => [partOf(m), colorOf(m)])));
      mgr.dispose();
    }
    for (const slot of spec.tintSlots) {
      assert.notEqual(snapshots[0][slot], snapshots[1][slot], `${spec.short}: tint slot '${slot}' did not respond to palette change`);
    }
    for (const fixed of ['skin', 'eyes', 'stocking', 'hair', 'trim']) {
      if (snapshots[0][fixed]) assert.equal(snapshots[0][fixed], snapshots[1][fixed], `${spec.short}: non-tint slot '${fixed}' mutated by palette`);
    }

    const manager = createSculptedHeroHumanManager({ tintCloth: applySafeClothTint });
    const root = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.7, 0.3), new THREE.MeshStandardMaterial()));
    manager.register({ root, asset: spec.id });
    const waitRigged = async (tag) => {
      const deadline = Date.now() + 10_000;
      while (!manager.isRigged(root)) {
        if (Date.now() > deadline) throw new Error(`${spec.short}/${tag}: timeout`);
        await new Promise((r) => setTimeout(r, 5));
      }
      manager.update(0.3, 1 / 60);
      return root.children.find((c) => c.name === `sculpted-human-${spec.id}`);
    };
    const track = (sculpt, map) => {
      bridge.upgradeObject(root);
      for (const m of skinsOf(sculpt)) {
        totalBridged++;
        assert.ok(!m.material.userData?.tslFallback, `${spec.short}/${m.name}: WebGPU TSL fallback`);
        assert.equal(m.material.side, THREE.FrontSide);
        assert.ok(m.material.map && m.material.normalMap && m.geometry.index);
        m.skeleton.computeBoneTexture();
        if (!map.has(m.skeleton)) {
          const orig = m.skeleton.dispose.bind(m.skeleton);
          map.set(m.skeleton, 0);
          m.skeleton.dispose = () => { map.set(m.skeleton, map.get(m.skeleton) + 1); orig(); };
        }
      }
    };
    const mH1 = new Map(), mU = new Map(), mH2 = new Map();
    manager.setQuality('high');
    track(await waitRigged('high#1'), mH1);
    manager.setQuality('ultra');
    for (const [s, c] of mH1) assert.ok(c === 1 && s.boneTexture === null, `${spec.short}: high#1 skeleton leak`);
    track(await waitRigged('ultra'), mU);
    manager.setQuality('low');
    await new Promise((r) => setTimeout(r, 15));
    assert.ok(!manager.isRigged(root) && root.children[0].visible);
    for (const [s, c] of mU) assert.ok(c === 1 && s.boneTexture === null, `${spec.short}: ultra skeleton leak`);
    manager.setQuality('high');
    track(await waitRigged('high#2'), mH2);
    manager.dispose();
    manager.dispose();
    for (const m of [mH1, mU, mH2]) for (const [s, c] of m) {
      assert.ok(c === 1 && s.boneTexture === null, `${spec.short}: final skeleton leak`);
      totalDisposed++;
    }
  }
  bridge.dispose();
  return `${totalBridged} meshes bridged (0 TSL fallbacks), all tint slots isolated, ${totalDisposed}/${totalDisposed} skeletons disposed cleanly`;
});

scope.releaseAll();
await vite.close();
console.log(failures.length ? `\n${failures.length} of ${ran} checks FAILED` : `\n${ran}/${ran} checks passed${only ? ` (only ${only})` : ''}`);
process.exit(failures.length || !ran ? 1 : 0);
