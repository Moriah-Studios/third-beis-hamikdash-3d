#!/usr/bin/env node
/**
 * Verification suite of Cycle 21, Track 21B: Organic Forge v2 of the goat (Se'ir), the dove (Tor / Ben Yonah) and the rooster.
 *
 * It reads the finished files and measures them. It uses nothing of the script that authored them.
 *
 *   1. Files: budgets, licence, bones, weights, closed one-sided solids with their feet on y = 0, and all six web files made again,
 *      byte for byte, by `scripts/compile-hero-assets.mjs`.
 *   2. Textures: matte coat and feathers, glossy eyes, relief and occlusion, more pixels on the head, colours of the species.
 *   3. Shape: what makes each of them the animal that it is, and nothing that would be a blemish.
 *   4. Contact: each horn, claw, eye, ear and feather is rooted in the body at rest and in every pose.
 *   5. Movement at 60 Hz in all gaits: no triangle goes through another one. The only exception is the root of a part, where it was
 *      sculpted into the body: each place where they do, carried back to the shape at rest, must lie at the line where the two already meet at rest (within `room` of it).
 *   6. Voids: from 36 sides, 30 degrees below, level and above, no inner face is seen. In movement, each frame in which the skin folds sharply
 *      is looked at from 36 sides below as well (in part 5).
 *   7. The crimson wool on the goat, at the horns and at the neck; the dove in the hand of the Kohen.
 *   8. WebGPU: no fallback and no WGSL diagnostics. Everything is disposed of.
 *
 * Usage:
 *   node scripts/test-cycle21b-forge-v2-goat-dove-rooster.mjs [part of the name of a check] [part of the name of a movement]
 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';
import { createAnimalGait } from '../src/builders/animalGait.ts';

const TIERS = ['lite', 'hd'];
const LEG = ['FL', 'FR', 'BL', 'BR'].flatMap((l) => ['upper', 'lower', 'hoof'].map((p) => `leg_${l}_${p}`));
const BIRD = ['root', 'spine', 'neck', 'head', 'wing_L', 'wing_R', 'tail'];
/** `tris`: [hd from, hd to, lite to]. `size`: a length to measure by. */
const SPECS = {
  goat: { asset: 'korban_goat_sculpt', meshes: ['goat_coat', 'goat_horns_hooves'], bones: ['root', 'spine', 'chest', 'neck', 'head', 'ear_L', 'ear_R', 'tail', ...LEG], tris: [7000, 15000, 7000], room: 0.014 },
  dove: { asset: 'korban_dove_sculpt', meshes: ['dove_plumage', 'dove_beak_feet'], bones: BIRD, tris: [3500, 5000, 3500], room: 0.007 },
  rooster: { asset: 'city_rooster_sculpt', meshes: ['rooster_plumage', 'rooster_beak_feet'], bones: [...BIRD, 'leg_L', 'leg_R'], tris: [3500, 6500, 1650], room: 0.012 },
};
const MAX_BYTES = { hd: 1.6e6, lite: 450e3 };
const fileOf = (kind, tier) => (tier === 'master' ? `assets-src/models/${SPECS[kind].asset}.glb` : `public/models/${tier}/${SPECS[kind].asset}.glb`);

// ---------------------------------------------------------------------------
// A figure: the triangles of one file, skinned by its own bones
// ---------------------------------------------------------------------------

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

async function figureOf(file) {
  await MeshoptDecoder.ready;
  const document = await io.read(file);
  const root = new THREE.Group();
  const made = new Map();
  const build = (node, parent, isBone) => {
    const o = isBone.has(node) ? new THREE.Bone() : new THREE.Group();
    o.name = node.getName();
    o.position.fromArray(node.getTranslation());
    o.quaternion.fromArray(node.getRotation());
    o.scale.fromArray(node.getScale());
    parent.add(o);
    made.set(node, o);
    for (const child of node.listChildren()) build(child, o, isBone);
  };
  const joints = new Set(document.getRoot().listSkins().flatMap((s) => s.listJoints()));
  for (const node of document.getRoot().getDefaultScene().listChildren()) build(node, root, joints);
  root.updateMatrixWorld(true);

  const parts = [];
  let [points, corners] = [0, 0];
  for (const node of document.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    for (const prim of mesh.listPrimitives()) {
      parts.push({ name: mesh.getName(), prim, skin: node.getSkin(), from: points, at: corners });
      points += prim.getAttribute('POSITION').getCount();
      corners += prim.getIndices().getCount();
    }
  }
  const [bind, P] = [new Float64Array(points * 3), new Float64Array(points * 3)];
  const uv = new Float64Array(points * 2);
  const [index, meshOf] = [new Uint32Array(corners), new Uint8Array(corners / 3)];
  const [bones, shares] = [new Uint16Array(points * 4), new Float64Array(points * 4)];
  const names = [];
  const inverse = [];
  const live = [];
  parts.forEach(({ prim, skin, from, at }, m) => {
    const base = live.length;
    const ibm = skin.getInverseBindMatrices();
    skin.listJoints().forEach((j, k) => { live.push(made.get(j)); names.push(j.getName()); inverse.push(new THREE.Matrix4().fromArray(ibm.getElement(k, []))); });
    const [position, uvs, J, W] = ['POSITION', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'].map((k) => prim.getAttribute(k));
    const element = [];
    for (let i = 0; i < position.getCount(); i++) {
      position.getElement(i, element); bind.set(element.slice(0, 3), (from + i) * 3);
      uvs.getElement(i, element); uv.set(element.slice(0, 2), (from + i) * 2);
      const [j, w] = [J.getElement(i, []), W.getElement(i, [])];
      const sum = w.reduce((a, b) => a + b, 0);
      for (let k = 0; k < 4; k++) { bones[(from + i) * 4 + k] = base + j[k]; shares[(from + i) * 4 + k] = w[k] / sum; }
    }
    const list = prim.getIndices();
    for (let i = 0; i < list.getCount(); i++) index[at + i] = from + list.getScalar(i);
    meshOf.fill(m, at / 3, (at + list.getCount()) / 3);
  });

  const M = new Float64Array(live.length * 12);
  const matrix = new THREE.Matrix4();
  const update = () => {
    root.updateMatrixWorld(true);
    live.forEach((bone, b) => { const e = matrix.multiplyMatrices(bone.matrixWorld, inverse[b]).elements; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) M[b * 12 + c * 3 + r] = e[c * 4 + r]; });
    for (let i = 0; i < points; i++) {
      const [x, y, z] = [bind[i * 3], bind[i * 3 + 1], bind[i * 3 + 2]];
      let [a, b, c] = [0, 0, 0];
      for (let k = 0; k < 4; k++) {
        const w = shares[i * 4 + k];
        if (!w) continue;
        const m = bones[i * 4 + k] * 12;
        a += w * (M[m] * x + M[m + 3] * y + M[m + 6] * z + M[m + 9]);
        b += w * (M[m + 1] * x + M[m + 4] * y + M[m + 7] * z + M[m + 10]);
        c += w * (M[m + 2] * x + M[m + 5] * y + M[m + 8] * z + M[m + 11]);
      }
      P[i * 3] = a; P[i * 3 + 1] = b; P[i * 3 + 2] = c;
    }
  };
  update();
  const rest = P.slice();

  // One number for all points at the same place with the same bones: the seams of the texture split them, the surface does not.
  const weld = new Uint32Array(points);
  const seen = new Map();
  for (let i = 0; i < points; i++) {
    const key = `${Math.round(rest[i * 3] * 2e5)},${Math.round(rest[i * 3 + 1] * 2e5)},${Math.round(rest[i * 3 + 2] * 2e5)}`;
    if (!seen.has(key)) seen.set(key, seen.size);
    weld[i] = seen.get(key);
  }
  const count = corners / 3;
  const group = new Uint32Array(seen.size).map((_, i) => i);
  const top = (i) => { while (group[i] !== i) { group[i] = group[group[i]]; i = group[i]; } return i; };
  for (let t = 0; t < count; t++) for (let k = 1; k < 3; k++) { const [a, b] = [top(weld[index[t * 3]]), top(weld[index[t * 3 + k]])]; if (a !== b) group[a] = b; }
  const ids = new Map();
  const solid = new Uint16Array(count);
  for (let t = 0; t < count; t++) { const g = top(weld[index[t * 3]]); if (!ids.has(g)) ids.set(g, ids.size); solid[t] = ids.get(g); }
  const strongest = new Array(points);
  for (let i = 0; i < points; i++) { let best = 0; for (let k = 1; k < 4; k++) if (shares[i * 4 + k] > shares[i * 4 + best]) best = k; strongest[i] = names[bones[i * 4 + best]]; }
  const boneOf = (t) => { const [a, b, c] = [0, 1, 2].map((k) => strongest[index[t * 3 + k]]); return b === c ? b : a; };
  // The one bone that carries a whole triangle, or -1. Two triangles on the same bone never move against each other.
  const [numbers, stiff] = [new Map(), new Int16Array(count)];
  const only = Array.from({ length: points }, (_, i) => { for (let k = 0; k < 4; k++) if (shares[i * 4 + k] === 1) { const name = names[bones[i * 4 + k]]; if (!numbers.has(name)) numbers.set(name, numbers.size); return numbers.get(name); } return -1; });
  for (let t = 0; t < count; t++) { const [a, b, c] = [0, 1, 2].map((k) => only[index[t * 3 + k]]); stiff[t] = a === b && b === c ? a : -1; }
  return { file, document, root, parts, P, M, bones, shares, rest, uv, index, count, points, weld, solid, solids: ids.size, meshOf, strongest, stiff, boneOf, update, places: seen.size };
}

// ---------------------------------------------------------------------------
// Which triangles go through each other
// ---------------------------------------------------------------------------

/** A tree of boxes over the triangles. The tree is built once, and its boxes follow the pose. */
function treeOf(figure) {
  const { index, count, rest, stiff } = figure;
  const order = Uint32Array.from({ length: count }, (_, i) => i);
  const middle = new Float64Array(count * 3);
  for (let t = 0; t < count; t++) for (let a = 0; a < 3; a++) middle[t * 3 + a] = rest[index[t * 3] * 3 + a] + rest[index[t * 3 + 1] * 3 + a] + rest[index[t * 3 + 2] * 3 + a];
  const nodes = [];                                   // [from, to, left, right]
  const grow = (from, to) => {
    const id = nodes.length;
    nodes.push([from, to, -1, -1]);
    if (to - from <= 4) return id;
    let axis = 0;
    let widest = -1;
    for (let a = 0; a < 3; a++) { let [lo, hi] = [Infinity, -Infinity]; for (let i = from; i < to; i++) { const x = middle[order[i] * 3 + a]; if (x < lo) lo = x; if (x > hi) hi = x; } if (hi - lo > widest) { widest = hi - lo; axis = a; } }
    order.subarray(from, to).sort((a, b) => middle[a * 3 + axis] - middle[b * 3 + axis]);
    const half = (from + to) >> 1;
    nodes[id][2] = grow(from, half);
    nodes[id][3] = grow(half, to);
    return id;
  };
  grow(0, count);
  const tree = Int32Array.from(nodes.flat());
  // The bone that carries everything in a box, or -1.
  const calm = new Int16Array(nodes.length);
  for (let n = nodes.length - 1; n >= 0; n--) {
    const [from, to, left, right] = nodes[n];
    if (left >= 0) calm[n] = calm[left] === calm[right] ? calm[left] : -1;
    else { calm[n] = stiff[order[from]]; for (let i = from + 1; i < to; i++) if (stiff[order[i]] !== calm[n]) calm[n] = -1; }
  }
  const [box, own] = [new Float64Array(nodes.length * 6), new Float64Array(count * 6)];
  const refit = (P) => {
    for (let t = 0; t < count; t++) for (let a = 0; a < 3; a++) {
      const x = P[index[t * 3] * 3 + a]; const y = P[index[t * 3 + 1] * 3 + a]; const z = P[index[t * 3 + 2] * 3 + a];
      own[t * 6 + a] = Math.min(x, y, z); own[t * 6 + 3 + a] = Math.max(x, y, z);
    }
    for (let n = nodes.length - 1; n >= 0; n--) {
      const from = tree[n * 4]; const to = tree[n * 4 + 1]; const left = tree[n * 4 + 2]; const right = tree[n * 4 + 3];
      for (let a = 0; a < 3; a++) {
        let lo = Infinity; let hi = -Infinity;
        if (left < 0) for (let i = from; i < to; i++) { lo = Math.min(lo, own[order[i] * 6 + a]); hi = Math.max(hi, own[order[i] * 6 + 3 + a]); }
        else { lo = Math.min(box[left * 6 + a], box[right * 6 + a]); hi = Math.max(box[left * 6 + 3 + a], box[right * 6 + 3 + a]); }
        box[n * 6 + a] = lo; box[n * 6 + 3 + a] = hi;
      }
    }
  };
  return { order, tree, box, own, calm, refit };
}
const apart = (A, a, B, b) => A[a] > B[b + 3] || B[b] > A[a + 3] || A[a + 1] > B[b + 4] || B[b + 1] > A[a + 4] || A[a + 2] > B[b + 5] || B[b + 2] > A[a + 5];

/** How deep the edges of one triangle go through the other: 0 when they do not. A touch of less than a thousandth of a millimetre is none. */
const TOUCH = 1e-6;
const pierce = (P, p, q, a, b, c, Q = P) => {
  // Plain numbers and no small arrays: this runs many millions of times.
  const ax = Q[a]; const ay = Q[a + 1]; const az = Q[a + 2];
  const ux = Q[b] - ax; const uy = Q[b + 1] - ay; const uz = Q[b + 2] - az;
  const vx = Q[c] - ax; const vy = Q[c + 1] - ay; const vz = Q[c + 2] - az;
  let nx = uy * vz - uz * vy; let ny = uz * vx - ux * vz; let nz = ux * vy - uy * vx;
  const long = Math.sqrt(nx * nx + ny * ny + nz * nz);
  if (long < 1e-14) return 0;
  nx /= long; ny /= long; nz /= long;
  const d = (P[p] - ax) * nx + (P[p + 1] - ay) * ny + (P[p + 2] - az) * nz;
  const e = (P[q] - ax) * nx + (P[q + 1] - ay) * ny + (P[q + 2] - az) * nz;
  if (d * e >= 0 || Math.min(Math.abs(d), Math.abs(e)) < TOUCH) return 0;
  const t = d / (d - e);
  const x = P[p] + (P[q] - P[p]) * t - ax; const y = P[p + 1] + (P[q + 1] - P[p + 1]) * t - ay; const z = P[p + 2] + (P[q + 2] - P[p + 2]) * t - az;
  const uu = ux * ux + uy * uy + uz * uz; const uv = ux * vx + uy * vy + uz * vz; const vv = vx * vx + vy * vy + vz * vz;
  const wu = x * ux + y * uy + z * uz; const wv = x * vx + y * vy + z * vz;
  const k = uu * vv - uv * uv;
  const s = (vv * wu - uv * wv) / k; const r = (uu * wv - uv * wu) / k;
  if (s <= 1e-9 || r <= 1e-9 || s + r >= 1 - 1e-9) return 0;
  // The same place on the shape at rest, once on the edge and once on the face.
  if (pierce.rest) { const R = pierce.rest; for (let i = 0; i < 3; i++) hits.push(R[p + i] + (R[q + i] - R[p + i]) * t); for (let i = 0; i < 3; i++) hits.push(R[a + i] + (R[b + i] - R[a + i]) * s + (R[c + i] - R[a + i]) * r); }
  return Math.min(Math.abs(d), Math.abs(e));
};
/** Where the last pair of triangles went through each other, as places on the shape at rest: six numbers for each edge that goes through a face. */
const hits = [];
const beside = (P, a, b, c, Q, d, e, f) => {
  const x = Q[d]; const y = Q[d + 1]; const z = Q[d + 2];
  const ux = Q[e] - x; const uy = Q[e + 1] - y; const uz = Q[e + 2] - z; const vx = Q[f] - x; const vy = Q[f + 1] - y; const vz = Q[f + 2] - z;
  const nx = uy * vz - uz * vy; const ny = uz * vx - ux * vz; const nz = ux * vy - uy * vx;
  const i = (P[a] - x) * nx + (P[a + 1] - y) * ny + (P[a + 2] - z) * nz;
  const j = (P[b] - x) * nx + (P[b + 1] - y) * ny + (P[b + 2] - z) * nz;
  const k = (P[c] - x) * nx + (P[c + 1] - y) * ny + (P[c + 2] - z) * nz;
  return (i > 0 && j > 0 && k > 0) || (i < 0 && j < 0 && k < 0);
};
const crossing = (P, I, s, Q = P, K = I, t) => {
  const a = I[s * 3] * 3; const b = I[s * 3 + 1] * 3; const c = I[s * 3 + 2] * 3; const d = K[t * 3] * 3; const e = K[t * 3 + 1] * 3; const f = K[t * 3 + 2] * 3;
  // Two triangles cannot cross when one lies wholly on one side of the plane of the other.
  if (beside(P, a, b, c, Q, d, e, f) || beside(Q, d, e, f, P, a, b, c)) return 0;
  hits.length = 0;
  return Math.max(pierce(P, a, b, d, e, f, Q), pierce(P, b, c, d, e, f, Q), pierce(P, c, a, d, e, f, Q), pierce(Q, d, e, a, b, c, P), pierce(Q, e, f, a, b, c, P), pierce(Q, f, d, a, b, c, P));
};

/**
 * Calls `visit(s, t, depth)` for each pair of triangles of the figure that cross and do not share a corner. With `moving`, pairs that one
 * bone carries are left out: they stay as they are at rest, where another check looks at all pairs.
 */
function crossingsIn(figure, tree, visit, moving = false) {
  const { index, weld, P, stiff } = figure;
  const { order, tree: N, box, own, calm } = tree;
  pierce.rest = figure.rest;
  tree.refit(P);
  const stack = [0, 0];
  while (stack.length) {
    const b = stack.pop();
    const a = stack.pop();
    if (moving && calm[a] >= 0 && calm[a] === calm[b]) continue;
    if (a !== b && apart(box, a * 6, box, b * 6)) continue;
    const al = N[a * 4 + 2]; const bl = N[b * 4 + 2];
    if (a === b) { if (al >= 0) { const ar = N[a * 4 + 3]; stack.push(al, al, ar, ar, al, ar); continue; } }
    else if (al >= 0 && (bl < 0 || N[a * 4 + 1] - N[a * 4] >= N[b * 4 + 1] - N[b * 4])) { stack.push(al, b, N[a * 4 + 3], b); continue; }
    else if (bl >= 0) { stack.push(a, bl, a, N[b * 4 + 3]); continue; }
    for (let i = N[a * 4]; i < N[a * 4 + 1]; i++) for (let j = a === b ? i + 1 : N[b * 4]; j < N[b * 4 + 1]; j++) {
      const s = order[i]; const t = order[j];
      if (moving && stiff[s] >= 0 && stiff[s] === stiff[t]) continue;
      if (apart(own, s * 6, own, t * 6)) continue;
      const x = weld[index[s * 3]]; const y = weld[index[s * 3 + 1]]; const z = weld[index[s * 3 + 2]];
      const u = weld[index[t * 3]]; const v = weld[index[t * 3 + 1]]; const w = weld[index[t * 3 + 2]];
      if (x === u || x === v || x === w || y === u || y === v || y === w || z === u || z === v || z === w) continue;
      const depth = crossing(P, index, s, P, index, t);
      if (depth) visit(s, t, depth);
    }
  }
}

/** Where the solids meet at rest: for each pair of solids the pieces of their common line, six numbers each. */
function rootsOf(figure, tree) {
  const { solid, solids, stiff } = figure;
  const roots = new Map();
  /** The pairs that one bone holds together, whatever moves. */
  roots.fixed = new Set();
  crossingsIn(figure, tree, (s, t) => {
    if (solid[s] === solid[t]) return;
    const key = Math.min(solid[s], solid[t]) * solids + Math.max(solid[s], solid[t]);
    if (!roots.has(key)) roots.set(key, []);
    const last = hits.length - 6;
    if (stiff[s] >= 0 && stiff[s] === stiff[t]) roots.fixed.add(key);
    roots.get(key).push(hits[0], hits[1], hits[2], hits[last], hits[last + 1], hits[last + 2]);
  });
  return roots;
}
/** Whether two solids go through each other where they are joined: every such place, carried back to the shape at rest, lies within `room` of the line where they meet at rest. */
function rootTest(figure, roots, room) {
  const { solid, solids } = figure;
  const near = (line, x, y, z) => {
    for (let i = 0; i < line.length; i += 6) {
      const [ux, uy, uz] = [line[i + 3] - line[i], line[i + 4] - line[i + 1], line[i + 5] - line[i + 2]];
      const [px, py, pz] = [x - line[i], y - line[i + 1], z - line[i + 2]];
      const k = Math.min(1, Math.max(0, (px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz || 1)));
      if ((px - ux * k) ** 2 + (py - uy * k) ** 2 + (pz - uz * k) ** 2 < room * room) return true;
    }
    return false;
  };
  return (s, t) => {
    const line = roots.get(Math.min(solid[s], solid[t]) * solids + Math.max(solid[s], solid[t]));
    if (!line) return false;
    for (let i = 0; i < hits.length; i += 3) if (!near(line, hits[i], hits[i + 1], hits[i + 2])) return false;
    return true;
  };
}

// ---------------------------------------------------------------------------
// The movements
// ---------------------------------------------------------------------------

const HZ = 60;
/** How far a scene may turn the head to each side, in radians, and two animals that are not in step. */
const TURNS = [-1.3, -0.65, 0, 0.65, 1.3];
const PHASES = [0.4137, 0];
const everyTurn = (moves) => PHASES.flatMap((phase) => TURNS.flatMap((headTurn) => moves.map(([name, seconds, ask, later = 0]) => [`${name}, phase ${phase}, head turned ${headTurn}`, seconds, { phase: phase + later, headTurn }, ask])));
/** Each entry: a name, seconds, options of the gait, and what the scene asks for at the time t: [speed, mode]. */
const MOVES = {
  goat: [
    ...everyTurn([
      ['idle', 8, () => [0, 'idle']],
      ['graze', 9, () => [0, 'graze']],
      ['walk', 3, () => [0, 'walk']],
      ...[0.6, 1.4, 2.8].map((speed) => [`auto at ${speed} m/s`, 3, () => [speed, 'auto']]),
      ['held', 3, () => [0, 'held']],
    ]),
    // The rare movements come at other moments for other animals: a flick of the ear, a swish of the tail.
    ...[0.9, 3.7].map((phase) => [`idle, phase ${phase}`, 12, { phase }, () => [0, 'idle']]),
    ...[1.1, 5.2].map((phase) => [`graze, phase ${phase}`, 9, { phase }, () => [0, 'graze']]),
  ],
  bird: [
    ...everyTurn([
      ['idle', 8, () => [0, 'idle']],
      ['peck', 12, () => [0, 'peck']],
      ['walk', 3, () => [0, 'walk']],
      ...[0.25, 0.7].map((speed) => [`auto at ${speed} m/s`, 3, () => [speed, 'auto']]),
      ['held', 6, () => [0, 'held']],
      ['fly', 3, () => [2, 'fly']],
      // The wings open and close again. Half open they pass the body, and each time at another moment of the beat.
      ...Array.from({ length: 12 }, (_, i) => [`wings open and close ${i}`, 1.4, (t) => [0, t < 0.6 ? 'fly' : ['idle', 'held', 'peck'][i % 3]], i / 12 / 5.2]),
    ]),
    ...[0.9, 4.4].map((phase) => [`idle, phase ${phase}`, 9, { phase }, () => [0, 'idle']]),
    ...[0.2, 2.6].map((phase) => [`peck, phase ${phase}`, 12, { phase }, () => [0, 'peck']]),
  ],
};
const movesOf = (kind) => MOVES[kind === 'goat' ? 'goat' : 'bird'];

// ---------------------------------------------------------------------------
// Holes
// ---------------------------------------------------------------------------

/** Draws the figure from one side and measures where the face that is seen first is an inner one, in mm². Such a place is drawn as a hole. With `about`, a list of points, only the part round them is drawn. */
const holesFrom = (figure, azimuth, lift, step, buffers, about = null) => {
  const { P, index, count } = figure;
  const [ca, sa, ce, se] = [Math.cos(azimuth), Math.sin(azimuth), Math.cos(lift), Math.sin(lift)];
  // The eye stands at `eye`, far away. `right` and `up` span the picture.
  const [eye, right, up] = [[sa * ce, se, ca * ce], [ca, 0, -sa], [-sa * se, ce, -ca * se]];
  const on = (p, d) => P[p] * d[0] + P[p + 1] * d[1] + P[p + 2] * d[2];
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  const n = P.length / 3;
  const [X, Y, Z] = [new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  for (let i = 0; i < n; i++) { X[i] = on(i * 3, right); Y[i] = on(i * 3, up); Z[i] = on(i * 3, eye); }
  const frame = (i) => { x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); y0 = Math.min(y0, Y[i]); y1 = Math.max(y1, Y[i]); };
  if (about) about.forEach(frame); else for (let i = 0; i < n; i++) frame(i);
  // An odd offset, so that no pixel looks exactly along an edge.
  x0 -= step * 1.317; y0 -= step * 1.713;
  const [w, h] = [Math.ceil((x1 - x0) / step) + 2, Math.ceil((y1 - y0) / step) + 2];
  const [depth, face] = buffers(w * h);
  for (let t = 0; t < count; t++) {
    const [a, b, c] = [index[t * 3], index[t * 3 + 1], index[t * 3 + 2]];
    const ax = (X[a] - x0) / step; const ay = (Y[a] - y0) / step; const bx = (X[b] - x0) / step; const by = (Y[b] - y0) / step; const cx = (X[c] - x0) / step; const cy = (Y[c] - y0) / step;
    const [left, low] = [Math.max(0, Math.ceil(Math.min(ax, bx, cx))), Math.max(0, Math.ceil(Math.min(ay, by, cy)))];
    const [far, high] = [Math.min(w - 1, Math.max(ax, bx, cx)), Math.min(h - 1, Math.max(ay, by, cy))];
    if (left > far || low > high) continue;
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-12) continue;
    for (let y = low; y <= high; y++) for (let x = left; x <= far; x++) {
      const u = ((bx - x) * (cy - y) - (cx - x) * (by - y)) / area;
      const v = ((cx - x) * (ay - y) - (ax - x) * (cy - y)) / area;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const z = u * Z[a] + v * Z[b] + (1 - u - v) * Z[c];
      const q = y * w + x;
      if (z > depth[q]) { depth[q] = z; face[q] = area > 0 ? 1 : 2; }
    }
  }
  let seen = 0;
  for (let q = 0; q < w * h; q++) if (face[q] === 2) seen++;
  return seen * step * step * 1e6;
};
const buffers = (() => { let [d, f] = [new Float64Array(0), new Uint8Array(0)]; return (n) => { if (d.length < n) { d = new Float64Array(n); f = new Uint8Array(n); } d.fill(-Infinity); f.fill(0); return [d, f]; }; })();

/** The triangles of the skin that face against the turn of their own bones. A closed skin that does not cut itself can show an inner face only at such a fold. */
const folds = (figure) => {
  const { P, M, rest, index, bones, shares, stiff } = figure;
  const list = [];
  figure.faces ??= Float64Array.from({ length: figure.count * 3 }, (_, i) => facing(rest, index, Math.floor(i / 3))[i % 3]);
  for (let t = 0; t < figure.count; t++) {
    if (stiff[t] >= 0) continue;
    const [x, y, z] = [figure.faces[t * 3], figure.faces[t * 3 + 1], figure.faces[t * 3 + 2]];
    const [a, b, c] = facing(P, index, t);
    let sum = 0;
    for (let k = 0; k < 3; k++) for (let i = index[t * 3 + k] * 4, end = i + 4; i < end; i++) {
      if (!shares[i]) continue;
      const m = bones[i] * 12;
      sum += shares[i] * (a * (M[m] * x + M[m + 3] * y + M[m + 6] * z) + b * (M[m + 1] * x + M[m + 4] * y + M[m + 7] * z) + c * (M[m + 2] * x + M[m + 5] * y + M[m + 8] * z));
    }
    if (sum < 0) list.push(t);
  }
  return list;
};
/** The points of these triangles and of all that touch them. */
const round = ({ index, weld, count }, tris) => {
  const corners = new Set(tris.flatMap((t) => [0, 1, 2].map((k) => weld[index[t * 3 + k]])));
  const points = new Set();
  for (let t = 0; t < count; t++) if (corners.has(weld[index[t * 3]]) || corners.has(weld[index[t * 3 + 1]]) || corners.has(weld[index[t * 3 + 2]])) for (let k = 0; k < 3; k++) points.add(index[t * 3 + k]);
  return [...points];
};
/** The direction of a triangle, as long as twice its area. */
const facing = (P, index, t) => {
  const [i, j, k] = [index[t * 3] * 3, index[t * 3 + 1] * 3, index[t * 3 + 2] * 3];
  const [a, b, c, d, e, f] = [P[j] - P[i], P[j + 1] - P[i + 1], P[j + 2] - P[i + 2], P[k] - P[i], P[k + 1] - P[i + 1], P[k + 2] - P[i + 2]];
  return [b * f - c * e, c * d - a * f, a * e - b * d];
};
/** The holes that show from 36 sides, 30 degrees below. */
const holesBelow = (figure, kind, about = null) => {
  const list = [];
  for (let a = 0; a < 36; a++) { const area = holesFrom(figure, (a / 36) * 2 * Math.PI, -Math.PI / 6, kind === 'goat' ? 0.0025 : 0.0009, buffers, about); if (area) list.push(`${area.toFixed(2)} mm² from ${a * 10} degrees`); }
  return list;
};

/** Plays one movement and looks in each frame for crossings, for parts that came loose, and for holes. */
async function sweep({ kind, tier, move, room }) {
  const figure = await figureOf(fileOf(kind, tier));
  const tree = treeOf(figure);
  const roots = rootsOf(figure, tree);
  const atRoot = rootTest(figure, roots, room);
  const [name, seconds, options, ask] = movesOf(kind)[move];
  const gait = createAnimalGait(figure.root, options);
  assert.ok(gait, 'the gait finds its bones');
  const faults = new Map();
  let frames = 0;
  const loose = new Set();
  const holes = [];
  let bent = 0;
  for (let i = 0; i <= seconds * HZ; i++) {
    const t = i / HZ;
    const [speed, mode] = ask(t);
    gait.update(t, 1 / HZ, speed, mode);
    figure.update();
    frames++;
    const met = new Set(roots.fixed);
    crossingsIn(figure, tree, (s, u, depth) => {
      const [a, b] = [figure.solid[s], figure.solid[u]];
      if (a !== b) { met.add(Math.min(a, b) * figure.solids + Math.max(a, b)); if (atRoot(s, u)) return; }
      const label = [`${figure.boneOf(s)}#${a}`, `${figure.boneOf(u)}#${b}`].sort().join(' x ');
      const entry = faults.get(label) ?? { label, frames: 0, last: -1, depth: 0, pairs: 0, at: null, t };
      if (entry.last !== i) { entry.frames++; entry.last = i; }
      entry.pairs++;
      if (depth > entry.depth) { entry.depth = depth; entry.at = hits.slice(0, 3).map((x) => +x.toFixed(3)); entry.to = hits.slice(3, 6).map((x) => +x.toFixed(3)); entry.t = +t.toFixed(3); }
      faults.set(label, entry);
    }, true);
    for (const key of roots.keys()) if (!met.has(key)) loose.add(`${Math.floor(key / figure.solids)} and ${key % figure.solids} at ${t.toFixed(3)} s`);
    const bends = folds(figure);
    if (bends.length) { bent++; for (const hole of holesBelow(figure, kind, round(figure, bends))) holes.push(`frame ${i}: ${hole}`); }
  }
  return { kind, tier, name, frames, faults: [...faults.values()].sort((a, b) => b.depth - a.depth), loose: [...loose].slice(0, 6), bent, holes: holes.slice(0, 6) };
}

/** Plays one movement and looks at some of its moments from 36 sides, 30 degrees below. */
async function under({ kind, tier, move, at }) {
  const figure = await figureOf(fileOf(kind, tier));
  const [name, , options, ask] = movesOf(kind)[move];
  const gait = createAnimalGait(figure.root, options);
  const [moments, holes] = [new Set(at), []];
  let views = 0;
  for (let i = 0; i <= Math.max(...at); i++) {
    gait.update(i / HZ, 1 / HZ, ...ask(i / HZ));
    if (!moments.has(i)) continue;
    figure.update();
    views += 36;
    for (const hole of holesBelow(figure, kind)) holes.push(`${kind} ${tier}, ${name}, frame ${i}: ${hole}`);
  }
  return { name, views, holes };
}

// ---------------------------------------------------------------------------
// The wool on the goat
// ---------------------------------------------------------------------------

/** Plays one movement with skeins that hang on bones, and counts where each goes through the goat. `skeins`: places and corners in the space of their bone.
 *  A skein does not move in that space. So its triangles are sorted into small cubes once, and the goat is looked at from there in each frame. */
async function wear({ kind, tier, move, skeins, name }) {
  const figure = await figureOf(fileOf(kind, tier));
  const { P, index, count } = figure;
  const [, seconds, options, ask] = MOVES.goat[move];
  const gait = createAnimalGait(figure.root, options);
  const cube = 0.012;
  const boxOf = (Q, K, t) => { const box = []; for (let a = 0; a < 3; a++) { const v = [Q[K[t * 3] * 3 + a], Q[K[t * 3 + 1] * 3 + a], Q[K[t * 3 + 2] * 3 + a]]; box[a] = Math.min(...v); box[a + 3] = Math.max(...v); } return box; };
  const wool = skeins.map(({ points, index: K, bone }) => {
    const boxes = Array.from({ length: K.length / 3 }, (_, t) => boxOf(points, K, t));
    const all = [0, 1, 2, 3, 4, 5].map((a) => (a < 3 ? Math.min : Math.max)(...boxes.map((b) => b[a])));
    const size = [0, 1, 2].map((a) => Math.floor((all[a + 3] - all[a]) / cube) + 1);
    const cubes = Array.from({ length: size[0] * size[1] * size[2] }, () => []);
    const inside = (box, fn) => {
      const [from, to] = [[0, 1, 2].map((a) => Math.max(0, Math.floor((box[a] - all[a]) / cube))), [0, 1, 2].map((a) => Math.min(size[a] - 1, Math.floor((box[a + 3] - all[a]) / cube)))];
      for (let x = from[0]; x <= to[0]; x++) for (let y = from[1]; y <= to[1]; y++) for (let z = from[2]; z <= to[2]; z++) fn(cubes[(x * size[1] + y) * size[2] + z]);
    };
    boxes.forEach((box, t) => inside(box, (list) => list.push(t)));
    return { bone, seat: figure.root.getObjectByName(bone), Q: Float64Array.from(points), K: Uint32Array.from(K), boxes, all, inside, cuts: {}, frames: 0, worst: 0, last: new Int32Array(boxes.length).fill(-1) };
  });
  const [matrix, v, near] = [new THREE.Matrix4(), new THREE.Vector3(), new Float64Array(P.length)];
  let [frames, turn] = [0, 0];
  for (let i = 0; i <= seconds * HZ; i++) {
    gait.update(i / HZ, 1 / HZ, ...ask(i / HZ));
    figure.update();
    frames++;
    for (const skein of wool) {
      const { seat, Q, K, boxes, all, inside, cuts, last } = skein;
      matrix.copy(seat.matrixWorld).invert();
      for (let k = 0; k < P.length; k += 3) v.fromArray(P, k).applyMatrix4(matrix).toArray(near, k);
      pierce.rest = null;
      let cut = false;
      for (let s = 0; s < count; s++) {
        const [a, b, c] = [index[s * 3] * 3, index[s * 3 + 1] * 3, index[s * 3 + 2] * 3];
        if (Math.min(near[a + 1], near[b + 1], near[c + 1]) > all[4] || Math.max(near[a + 1], near[b + 1], near[c + 1]) < all[1]) continue;
        const own = boxOf(near, index, s);
        if (apart(own, 0, all, 0)) continue;
        turn++;
        inside(own, (list) => {
          for (const t of list) {
            if (last[t] === turn) continue;
            last[t] = turn;
            if (apart(own, 0, boxes[t], 0)) continue;
            const depth = crossing(near, index, s, Q, K, t);
            if (!depth) continue;
            const at = `${figure.parts[figure.meshOf[s]].name}, ${figure.boneOf(s)}`;
            cuts[at] = (cuts[at] ?? 0) + 1;
            skein.worst = Math.max(skein.worst, depth);
            cut = true;
          }
        });
      }
      if (cut) skein.frames++;
    }
  }
  return { tier, name, frames, wool: wool.map(({ bone, cuts, frames, worst }) => ({ bone, cuts, frames, worst })) };
}

const JOBS = { sweep, wear, under };
if (!isMainThread) {
  for (const job of workerData.jobs) parentPort.postMessage(await JOBS[job.does](job));
  process.exit(0);
}

const ONLY = process.argv[2] ? new RegExp(process.argv[2], 'i') : null;
/** To look into one movement only. A run with it does not count as the whole suite. */
const MOVE = process.argv[3] ? new RegExp(process.argv[3], 'i') : null;
const failures = [];
let done = 0;
const check = async (name, fn) => {
  if (ONLY && !ONLY.test(name)) return;
  const t0 = performance.now();
  done++;
  try {
    const note = await fn();
    console.log(`  PASS  ${name}${note ? ` — ${note}` : ''} (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
  } catch (err) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${String(err?.message ?? err).split('\n').slice(0, 24).join('\n        ')}`);
  }
};

/** Spreads jobs over the processors, the longest first. */
const share = async (jobs) => {
  assert.ok(jobs.length > 0, 'no movement was chosen');
  jobs.sort((a, b) => b.cost - a.cost);
  const lanes = Array.from({ length: Math.max(2, Math.min(7, os.availableParallelism() - 1)) }, () => ({ cost: 0, jobs: [] }));
  for (const job of jobs) { const lane = lanes.reduce((a, b) => (b.cost < a.cost ? b : a)); lane.cost += job.cost; lane.jobs.push(job); }
  const results = [];
  await Promise.all(lanes.filter((l) => l.jobs.length).map((lane) => new Promise((resolve, fail) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { jobs: lane.jobs } });
    worker.on('message', (r) => results.push(r));
    worker.on('error', fail);
    worker.on('exit', (code) => (code ? fail(new Error(`a worker ended with ${code}`)) : resolve()));
  })));
  assert.equal(results.length, jobs.length, 'every movement was played');
  return results;
};
/** All frames of the movements that were asked for. A movement that was cut short, or not played at all, is a failure. */
const framesOf = (results, moves) => {
  for (const r of results) assert.equal(r.frames, Math.floor(moves.find(([name]) => name === r.name)[1] * HZ) + 1, `${r.name}: the frames that were looked at`);
  const frames = results.reduce((s, r) => s + r.frames, 0);
  assert.ok(frames > 0, 'no frame was looked at');
  return frames;
};

const KINDS = Object.keys(SPECS);
const figures = {};
for (const kind of KINDS) for (const tier of ['master', ...TIERS]) figures[`${kind} ${tier}`] = await figureOf(fileOf(kind, tier));
const each = (tiers, fn) => { for (const kind of KINDS) for (const tier of tiers) fn(figures[`${kind} ${tier}`], kind, tier, `${kind}, ${tier}`); };
const V = (figure, i, from = figure.rest) => new THREE.Vector3().fromArray(from, i * 3);
const areaOf = (figure, t) => { const [a, b, c] = [0, 1, 2].map((k) => V(figure, figure.index[t * 3 + k])); return b.sub(a).cross(c.sub(a)).length() / 2; };
/** The solids of a figure: their triangles, points, centre, box, mesh and strongest bone. */
const solidsOf = (figure) => {
  const list = Array.from({ length: figure.solids }, () => ({ tris: [], points: new Set() }));
  for (let t = 0; t < figure.count; t++) { const s = list[figure.solid[t]]; s.tris.push(t); for (let k = 0; k < 3; k++) s.points.add(figure.index[t * 3 + k]); }
  for (const s of list) {
    s.points = [...s.points];
    s.box = new THREE.Box3().setFromPoints(s.points.map((i) => V(figure, i)));
    s.centre = s.box.getCenter(new THREE.Vector3());
    s.mesh = figure.parts[figure.meshOf[s.tris[0]]].name;
    const bones = {};
    for (const i of s.points) bones[figure.strongest[i]] = (bones[figure.strongest[i]] ?? 0) + 1;
    s.bone = Object.entries(bones).sort((a, b) => b[1] - a[1])[0][0];
    s.length = s.box.getSize(new THREE.Vector3()).length();
  }
  return list;
};
/** The two eyeballs: solids of the hard mesh on the head whose points all lie about as far from their middle, one on each side. */
const eyesOf = (figure) => solidsOf(figure).filter((s) => {
  if (s.bone !== 'head' || !/horns_hooves|beak_feet/.test(s.mesh) || Math.abs(s.centre.x) < 0.004) return false;
  const size = s.box.getSize(new THREE.Vector3()).toArray();
  return Math.max(...size) / Math.min(...size) < 1.35 && Math.max(...size) < 0.04;
});

// ---------------------------------------------------------------------------
console.log('1. Files');
// ---------------------------------------------------------------------------

const GPL = 'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE';

await check('budgets of triangles and bytes, one licence, two meshes, and no wool in the file', () => {
  const notes = [];
  each(['master', ...TIERS], (figure, kind, tier, name) => {
    const [from, to, low] = SPECS[kind].tris;
    if (tier === 'lite') assert.ok(figure.count > 500 && figure.count <= low, `${name}: ${figure.count} triangles, more than ${low}`);
    else assert.ok(figure.count >= from && figure.count <= to, `${name}: ${figure.count} triangles, not ${from} to ${to}`);
    const { size } = fs.statSync(figure.file);
    if (tier !== 'master') { assert.ok(size <= MAX_BYTES[tier], `${name}: ${size} bytes`); notes.push(`${name} ${figure.count} / ${(size / 1000).toFixed(0)} kB`); }
    const root = figure.document.getRoot();
    const { copyright = '' } = root.getAsset();
    assert.ok(tier === 'master' ? /GPL-3\.0-or-later/.test(copyright) : copyright.includes(GPL), `${name}: the licence is "${copyright}"`);
    assert.doesNotMatch(copyright, /AGPL|CC-BY|All rights reserved/i);
    assert.deepEqual(figure.parts.map((p) => p.name).sort(), [...SPECS[kind].meshes].sort(), `${name}: meshes`);
    assert.deepEqual(root.listMaterials().map((m) => m.getName()).sort(), [...SPECS[kind].meshes].sort(), `${name}: materials`);
    assert.equal(root.listAnimations().length, 0);
    for (const o of [...root.listNodes(), ...root.listMeshes(), ...root.listMaterials(), ...root.listTextures()]) assert.doesNotMatch(o.getName(), /crimson|ribbon|wool|zehoris/i, `${name}: the wool belongs to the scene`);
  });
  return notes.join(', ');
});

await check('every bone that the gait moves, in its place, and weights that add up to one', () => {
  const PARENT = { root: null, spine: 'root', chest: 'spine', neck: null, head: 'neck', tail: 'spine', ear_L: 'head', ear_R: 'head', wing_L: 'spine', wing_R: 'spine' };
  each(['master', ...TIERS], (figure, kind, tier, name) => {
    const nodes = {};
    figure.root.traverse((o) => { if (o.isBone) nodes[o.name] = o; });
    for (const { skin } of figure.parts) assert.deepEqual(skin.listJoints().map((j) => j.getName()).sort(), [...SPECS[kind].bones].sort(), `${name}: bones`);
    figure.root.updateMatrixWorld(true);
    const at = (n) => new THREE.Vector3().setFromMatrixPosition(nodes[n].matrixWorld);
    for (const bone of SPECS[kind].bones) {
      const parent = PARENT[bone] ?? (bone === 'neck' ? (kind === 'goat' ? 'chest' : 'spine') : /_lower$/.test(bone) ? bone.replace('lower', 'upper') : /_hoof$/.test(bone) ? bone.replace('hoof', 'lower') : null);
      if (parent) assert.equal(nodes[bone].parent.name, parent, `${name}: ${bone}`);
      if (/_L(_|$)|L_/.test(bone)) assert.ok(at(bone).x > 0, `${name}: ${bone} lies on the left, at +X`);
    }
    assert.ok(at('head').z > at('spine').z && at('head').z > at('tail').z, `${name}: he looks to +Z`);
    for (const { prim } of figure.parts) {
      const [J, W, P] = ['JOINTS_0', 'WEIGHTS_0', 'POSITION'].map((k) => prim.getAttribute(k));
      assert.ok(prim.getIndices() && prim.getAttribute('NORMAL') && prim.getAttribute('TEXCOORD_0') && !prim.getAttribute('JOINTS_1'), `${name}: attributes`);
      for (let i = 0; i < P.getCount(); i++) {
        const [w, j] = [W.getElement(i, []), J.getElement(i, [])];
        const sum = w.reduce((a, b) => a + b, 0);
        assert.ok(w.every((x) => Number.isFinite(x) && x >= 0) && Math.abs(sum - 1) < 0.01 && j.every(Number.isInteger), `${name}: weights ${w}`);
      }
    }
  });
});

/** Every edge of every solid is used as often in one direction as in the other, so that there is no gap, and each solid has its faces outside. */
const closed = (figure) => {
  const edges = new Map();
  for (let t = 0; t < figure.count; t++) for (let k = 0; k < 3; k++) {
    const [a, b] = [figure.weld[figure.index[t * 3 + k]], figure.weld[figure.index[t * 3 + (k + 1) % 3]]];
    const key = a * figure.places + b;
    edges.set(key, (edges.get(key) ?? 0) + 1);
  }
  let open = 0;
  for (const [key, n] of edges) if (edges.get((key % figure.places) * figure.places + Math.floor(key / figure.places)) !== n) open++;
  const volume = new Float64Array(figure.solids);
  for (let t = 0; t < figure.count; t++) { const [a, b, c] = [0, 1, 2].map((k) => V(figure, figure.index[t * 3 + k])); volume[figure.solid[t]] += a.dot(b.cross(c)) / 6; }
  return { open, inverted: volume.filter((v) => v <= 0).length };
};
await check('closed solids with one side, feet on y = 0', () => {
  each(['master', ...TIERS], (figure, kind, tier, name) => {
    assert.deepEqual(closed(figure), { open: 0, inverted: 0 }, `${name}: open edges, and solids that are inside out`);
    for (const { prim } of figure.parts) {
      const m = prim.getMaterial();
      assert.ok(!m.getDoubleSided() && m.getAlphaMode() === 'OPAQUE' && m.getMetallicFactor() === 0, `${name}: ${m.getName()}`);
    }
    // Each foot stands on the ground by itself.
    const feet = kind === 'goat' ? ['FL', 'FR', 'BL', 'BR'].map((l) => (i) => figure.strongest[i] === `leg_${l}_hoof`) : [1, -1].map((s) => (i) => figure.rest[i * 3] * s > 0);
    for (const own of feet) {
      let low = Infinity;
      for (let i = 0; i < figure.points; i++) if (own(i)) low = Math.min(low, figure.rest[i * 3 + 1]);
      assert.ok(Math.abs(low) <= 0.00005, `${name}: a foot is ${(low * 1000).toFixed(3)} mm from the ground`);
    }
    // And each toe of a bird, and each claw of the goat, rests on it.
    const soles = solidsOf(figure).filter((s) => /beak_feet|horns_hooves/.test(s.mesh) && s.box.min.y < 0.002).map((s) => s.box.min.y);
    assert.ok(soles.length === 8 && soles.every((y) => Math.abs(y) <= 0.00005), `${name}: ${soles.length} toes, in mm: ${soles.map((y) => (y * 1000).toFixed(3))}`);
  });
  // The measure can fail: without one triangle the skin is open.
  const f = figures['dove lite'];
  assert.equal(closed({ ...f, count: f.count - 1 }).open, 3);
});

await check('the compiler makes the six web files again, byte for byte', async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'cycle21b-'));
  try {
    await promisify(execFile)(process.execPath, ['scripts/compile-hero-assets.mjs', `--only=${KINDS.map((k) => SPECS[k].asset).join(',')}`, `--out=${out}`], { maxBuffer: 1e8 });
    const notes = [];
    for (const kind of KINDS) for (const tier of TIERS) {
      const [made, kept] = [path.join(out, tier, `${SPECS[kind].asset}.glb`), fileOf(kind, tier)].map((f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'));
      assert.equal(made, kept, `${kind}, ${tier}: the file in public/ is not what the compiler makes from the master`);
      notes.push(`${kind} ${tier} ${kept.slice(0, 12)}`);
    }
    return notes.join(', ');
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});

// ---------------------------------------------------------------------------
console.log('2. Textures');
// ---------------------------------------------------------------------------

const linear = (x) => (x / 255 <= 0.04045 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4);
const decoded = new Map();
const pixelsOf = async (texture) => {
  if (!decoded.has(texture)) { const { data, info } = await sharp(texture.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true }); decoded.set(texture, { data, width: info.width, height: info.height, channels: info.channels }); }
  return decoded.get(texture);
};
/** Looks at the map under the surface: about `n` places, spread evenly over the skin of the given triangles. Gives [colour (linear), normal, roughness, occlusion, place]. */
const look = async (figure, wanted, n = 6000) => {
  const tris = [];
  for (let t = 0; t < figure.count; t++) if (wanted(t)) tris.push(t);
  const total = tris.reduce((s, t) => s + areaOf(figure, t), 0);
  const maps = await Promise.all(figure.parts.map(async ({ prim }) => { const m = prim.getMaterial(); return Promise.all([m.getBaseColorTexture(), m.getNormalTexture(), m.getMetallicRoughnessTexture(), m.getOcclusionTexture()].map(pixelsOf)); }));
  const out = [];
  let carry = 0;
  for (const t of tris) {
    carry += (areaOf(figure, t) / total) * n;
    for (; carry >= 1; carry--) {
      // A fixed sequence, so that each run looks at the same places.
      let [a, b] = [(out.length * 0.7548776662) % 1, (out.length * 0.5698402910) % 1];
      if (a + b > 1) { a = 1 - a; b = 1 - b; }
      const [i, j, k] = [0, 1, 2].map((c) => figure.index[t * 3 + c]);
      const mix = (A, s, q) => A[i * s + q] * (1 - a - b) + A[j * s + q] * a + A[k * s + q] * b;
      const [u, v] = [mix(figure.uv, 2, 0), mix(figure.uv, 2, 1)];
      const read = ({ data, width, height, channels }) => { const o = (Math.min(height - 1, Math.floor(v * height)) * width + Math.min(width - 1, Math.floor(u * width))) * channels; return [data[o], data[o + 1], data[o + 2]]; };
      const [colour, normal, rough, shade] = maps[figure.meshOf[t]].map(read);
      out.push({ colour: colour.map(linear), normal: normal.map((x) => x / 127.5 - 1), rough: rough[1] / 255, metal: rough[2] / 255, shade: shade[0] / 255, at: [0, 1, 2].map((q) => mix(figure.rest, 3, q)) });
    }
  }
  return out;
};
/** The roughness of every pixel that the given triangles cover or touch: how many there are, how many are below 0.85, and the least. */
const roughest = async (figure, wanted) => {
  const maps = await Promise.all(figure.parts.map(({ prim }) => pixelsOf(prim.getMaterial().getMetallicRoughnessTexture())));
  const [{ data, width, height, channels }] = maps;
  assert.ok(maps.every((m) => m.data === data), 'both parts share one image');
  const used = new Uint8Array(width * height);
  for (let t = 0; t < figure.count; t++) {
    if (!wanted(t)) continue;
    const C = [0, 1, 2].map((k) => { const i = figure.index[t * 3 + k]; return [figure.uv[i * 2] * width, figure.uv[i * 2 + 1] * height]; });
    const sign = Math.sign((C[1][0] - C[0][0]) * (C[2][1] - C[0][1]) - (C[2][0] - C[0][0]) * (C[1][1] - C[0][1])) || 1;
    const [x0, x1, y0, y1] = [Math.min(...C.map((c) => c[0])), Math.max(...C.map((c) => c[0])), Math.min(...C.map((c) => c[1])), Math.max(...C.map((c) => c[1]))].map(Math.floor);
    // A pixel is touched when no edge of the triangle has the whole pixel on its outer side.
    for (let y = Math.max(0, y0); y <= Math.min(height - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(width - 1, x1); x++) {
      if (C.every(([ax, ay], k) => { const [bx, by] = C[(k + 1) % 3]; const [dx, dy] = [(bx - ax) * sign, (by - ay) * sign]; return dx * (y + (dx > 0 ? 1 : 0) - ay) - dy * (x + (dy > 0 ? 0 : 1) - ax) >= 0; })) used[y * width + x] = 1;
    }
  }
  let [pixels, below, min] = [0, 0, 1];
  for (let q = 0; q < used.length; q++) if (used[q]) { const r = data[q * channels + 1] / 255; pixels++; if (r < 0.85) below++; min = Math.min(min, r); }
  return { pixels, below, min };
};
const part = (list, test) => list.filter(test).length / list.length;
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

for (const kind of KINDS) await check(`${kind}: a matte skin with baked relief and shade, and wet eyes`, async () => {
  const notes = [];
  for (const tier of ['master', ...TIERS]) {
    const figure = figures[`${kind} ${tier}`];
    const eyes = eyesOf(figure);
    assert.deepEqual(eyes.map((e) => Math.sign(e.centre.x)).sort(), [-1, 1], `${tier}: one eye on each side`);
    const wet = new Set(eyes.flatMap((e) => e.tris));
    const skin = await look(figure, (t) => !wet.has(t), 20000);
    // Every pixel under the skin is matte, also those that a triangle only touches at its edge.
    const least = await roughest(figure, (t) => !wet.has(t));
    assert.ok(least.pixels > 10000 && least.below === 0, `${tier}: ${least.below} of ${least.pixels} pixels of the skin are below 0.85, down to ${least.min.toFixed(4)}`);
    assert.ok(part(skin, (s) => s.metal > 0.02) === 0 || figure.parts.every(({ prim }) => prim.getMaterial().getMetallicFactor() === 0), `${tier}: no metal`);
    // Relief: the normals lean by some degrees in many places. Shade: the folds are darker than the open skin.
    const lean = mean(skin.map((s) => Math.hypot(s.normal[0], s.normal[1])));
    const shade = skin.map((s) => s.shade).sort((a, b) => a - b);
    assert.ok(lean > 0.06, `${tier}: the normals lean by ${lean.toFixed(3)} only`);
    assert.ok(shade[Math.floor(shade.length * 0.02)] < 0.6 && shade[Math.floor(shade.length * 0.7)] > 0.85, `${tier}: shade from ${shade[Math.floor(shade.length * 0.02)].toFixed(2)} to ${shade[Math.floor(shade.length * 0.7)].toFixed(2)}`);
    // The back lies open to the sky, except where a tail stands over it. So hardly any shade may be on it.
    const main = solidsOf(figure).reduce((x, y) => (y.tris.length > x.tris.length ? y : x));
    const up = new THREE.Vector3();
    const back = new Set(main.tris.filter((t) => /^(spine|chest)$/.test(figure.boneOf(t)) && new THREE.Triangle(...[0, 1, 2].map((k) => V(figure, figure.index[t * 3 + k]))).getNormal(up).y > 0.75));
    const open = await look(figure, (t) => back.has(t), 4000);
    assert.ok(back.size > 8 && part(open, (s) => s.shade > 0.7) > 0.8, `${tier}: ${(part(open, (s) => s.shade > 0.7) * 100).toFixed(0)} % of the back is free of shade`);
    // The half of each eyeball that is seen is wet.
    for (const eye of eyes) {
      const own = new Set(eye.tris);
      const ball = (await look(figure, (t) => own.has(t), 1500)).filter((s) => (s.at[0] - eye.centre.x) * Math.sign(eye.centre.x) > 0.25 * eye.box.getSize(new THREE.Vector3()).x);
      const gloss = ball.map((s) => s.rough).sort((a, b) => a - b);
      const [half, most] = [0.5, 0.95].map((q) => gloss[Math.floor(gloss.length * q)]);
      assert.ok(gloss[0] >= 0.02 && half <= 0.11 && most <= (tier === 'lite' ? 0.16 : 0.12), `${tier}: roughness of the eye from ${gloss[0].toFixed(3)}, ${half.toFixed(3)} in the middle, to ${most.toFixed(3)}`);
      assert.ok(part(ball, (s) => luma(s.colour) < 0.012) > 0.08, `${tier}: a dark pupil`);
    }
    notes.push(`${tier}: roughness from ${least.min.toFixed(3)}, ${mean(skin.map((s) => s.rough)).toFixed(3)} on average, lean ${lean.toFixed(2)}`);
  }
  return notes.join('; ');
});

await check('the head has at least 2.5 times as many texels for its size as the body', () => {
  const notes = [];
  each(['master', ...TIERS], (figure, kind, tier, name) => {
    const sums = { head: [0, 0], body: [0, 0] };
    const main = solidsOf(figure).reduce((a, b) => (b.tris.length > a.tris.length ? b : a));
    for (const t of main.tris) {
      const bones = [0, 1, 2].map((k) => figure.strongest[figure.index[t * 3 + k]]);
      const zone = bones.every((b) => b === 'head') ? 'head' : bones.every((b) => /^(spine|chest)$/.test(b)) ? 'body' : null;
      if (!zone) continue;
      const [a, b, c] = [0, 1, 2].map((k) => [figure.uv[figure.index[t * 3 + k] * 2], figure.uv[figure.index[t * 3 + k] * 2 + 1]]);
      sums[zone][0] += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
      sums[zone][1] += areaOf(figure, t);
    }
    const [head, body] = [sums.head, sums.body].map(([uv, area]) => Math.sqrt(uv / area));
    assert.ok(head / body >= 2.5, `${name}: ${(head / body).toFixed(2)} times`);
    if (tier === 'hd') notes.push(`${kind} ${(head / body).toFixed(2)}`);
  });
  return notes.join(', ');
});

const redOf = ([r, g, b]) => r > 0.14 && r > 4 * g && r > 4 * b;
await check('goat: dark umber and charcoal all over, amber eyes, and not one crimson texel (Yoma 4:2 is for the scene)', async () => {
  for (const tier of TIERS) {
    const figure = figures[`goat ${tier}`];
    const eyes = new Set(eyesOf(figure).flatMap((e) => e.tris));
    const coat = await look(figure, (t) => !eyes.has(t), 30000);
    assert.ok(mean(coat.map((s) => luma(s.colour))) < 0.09, `${tier}: ${mean(coat.map((s) => luma(s.colour))).toFixed(3)}`);
    assert.equal(part(coat, (s) => redOf(s.colour)), 0, `${tier}: crimson`);
    assert.equal(part(coat, (s) => luma(s.colour) > 0.35), 0, `${tier}: a white patch would look like a blemish`);
    const eye = await look(figure, (t) => eyes.has(t), 2000);
    assert.ok(part(eye, ({ colour: [r, g, b] }) => r > 0.12 && r > g * 1.2 && g > b * 2) > 0.1, `${tier}: amber`);
  }
});
await check('dove: pale ivory and rose, without a dark or a red patch', async () => {
  const notes = [];
  for (const tier of TIERS) {
    const figure = figures[`dove ${tier}`];
    const plumage = await look(figure, (t) => figure.parts[figure.meshOf[t]].name === 'dove_plumage', 30000);
    const light = mean(plumage.map((s) => luma(s.colour)));
    assert.ok(light > 0.28, `${tier}: ${light.toFixed(3)}`);
    assert.equal(part(plumage, (s) => redOf(s.colour)), 0);
    // Only the mark of the neck and the ends of the great feathers are dark.
    assert.ok(part(plumage, (s) => luma(s.colour) < 0.03) < 0.05, `${tier}: ${(part(plumage, (s) => luma(s.colour) < 0.03) * 100).toFixed(1)} % is dark`);
    notes.push(`${tier} ${light.toFixed(2)}`);
  }
  return `mean light ${notes.join(', ')}`;
});
await check('rooster: red comb and wattles, golden hackle, green tail, and no stray patch on the dark belly', async () => {
  for (const tier of TIERS) {
    const figure = figures[`rooster ${tier}`];
    const solids = solidsOf(figure);
    const of = (test) => { const own = new Set(solids.filter(test).flatMap((s) => s.tris)); assert.ok(own.size > 20, `${tier}: ${own.size} triangles`); return look(figure, (t) => own.has(t), 6000); };
    assert.ok(part(await of((s) => s.bone === 'head' && s.mesh === 'rooster_beak_feet' && s.box.max.y > 0.5), (s) => redOf(s.colour)) > 0.8, `${tier}: the comb`);
    const tan = ({ colour: [r, , b] }) => r > 0.13 && r > b * 1.8;
    const sickles = await of((s) => s.bone === 'tail');
    assert.ok(part(sickles, ({ colour: [r, g, b] }) => g > r && g > b * 0.95) > 0.55, `${tier}: the sickles`);
    assert.equal(sickles.filter(tan).length, 0, `${tier}: tan marks on the tail`);
    const main = solids.reduce((a, b) => (b.tris.length > a.tris.length ? b : a));
    const own = new Set(main.tris);
    const skin = await look(figure, (t) => own.has(t), 30000);
    // Where the bake misses the sculpt, the average colour of the picture stays: a tan mark between the black feathers.
    const belly = skin.filter((s) => s.at[1] > 0.12 && s.at[1] < 0.235);
    const stray = belly.filter(tan);
    assert.ok(belly.length > 3000 && stray.length === 0, `${tier}: ${stray.length} of ${belly.length} places on the belly are tan, the first at ${stray[0]?.at.map((q) => q.toFixed(3))}`);
    const cape = skin.filter((s) => s.at[1] > 0.36 && s.at[1] < 0.42);
    assert.ok(part(cape, ({ colour: [r, g, b] }) => r > 0.12 && r > g * 1.4 && g > b * 1.5) > 0.7, `${tier}: ${(part(cape, ({ colour: [r, g, b] }) => r > 0.12 && r > g * 1.4 && g > b * 1.5) * 100).toFixed(0)} % of the hackle is golden`);
  }
});

// ---------------------------------------------------------------------------
console.log('3. Shape');
// ---------------------------------------------------------------------------

/** How far the two halves differ: for each point of the skin the distance from its mirror image to the nearest face. */
const lopsided = (figure, tris) => {
  const cell = 0.012;
  const grid = new Map();
  const T = tris.map((t) => new THREE.Triangle(...[0, 1, 2].map((k) => V(figure, figure.index[t * 3 + k]))));
  T.forEach((tri, n) => {
    const box = new THREE.Box3().setFromPoints([tri.a, tri.b, tri.c]);
    for (let x = Math.floor(box.min.x / cell); x <= Math.floor(box.max.x / cell); x++) for (let y = Math.floor(box.min.y / cell); y <= Math.floor(box.max.y / cell); y++) for (let z = Math.floor(box.min.z / cell); z <= Math.floor(box.max.z / cell); z++) { const key = `${x},${y},${z}`; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(n); }
  });
  let worst = 0;
  const near = new THREE.Vector3();
  for (const tri of T) for (const corner of [tri.a, tri.b, tri.c]) {
    const p = corner.clone(); p.x = -p.x;
    let best = cell;
    const at = p.toArray().map((q) => Math.floor(q / cell));
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) for (const n of grid.get(`${at[0] + x},${at[1] + y},${at[2] + z}`) ?? []) best = Math.min(best, T[n].closestPointToPoint(p, near).distanceTo(p));
    worst = Math.max(worst, best);
  }
  return worst;
};
await check('whole and even: nothing is missing, or differs, on one side (Vayikra 1:3, 22:19-21)', () => {
  const notes = [];
  each(['master', 'hd', 'lite'], (figure, kind, tier, name) => {
    const solids = solidsOf(figure);
    // The locks of the beard and of the tail hang freely.
    const hair = (s) => kind === 'goat' && s.mesh === 'goat_coat' && s.length < 0.2 && /^(head|tail)$/.test(s.bone);
    const off = lopsided(figure, solids.filter((s) => !hair(s)).flatMap((s) => s.tris));
    // The comb of the rooster leans in soft waves, as every comb does. The lighter tier drops other points on each side, so its two
    // halves differ by the error that the compiler allows.
    assert.ok(off < (tier === 'lite' ? 0.0075 : kind === 'rooster' ? 0.002 : 0.001), `${name}: the halves differ by ${(off * 1000).toFixed(2)} mm`);
    notes.push(`${name} ${(off * 1000).toFixed(1)}`);
  });
  return `halves differ by at most, in mm: ${notes.join(', ')}`;
});
await check('goat: two horns that sweep back, hanging ears, a beard, and eight cloven claws', () => {
  for (const tier of ['master', ...TIERS]) {
    const figure = figures[`goat ${tier}`];
    const solids = solidsOf(figure);
    const horns = solids.filter((s) => s.bone === 'head' && s.mesh === 'goat_horns_hooves' && s.box.max.y > 1.05);
    assert.equal(horns.length, 2, `${tier}: horns`);
    for (const horn of horns) {
      const points = horn.points.map((i) => V(figure, i));
      const root = points.reduce((a, b) => (b.y < a.y ? b : a));
      const tip = points.reduce((a, b) => (b.z < a.z ? b : a));
      const top = points.reduce((a, b) => (b.y > a.y ? b : a));
      assert.ok(tip.z < root.z - 0.12 && top.y > root.y + 0.12 && top.y > tip.y + 0.02 && Math.abs(tip.x) > Math.abs(root.x) + 0.08, `${tier}: the horn rises, turns back and outward`);
      assert.ok(top.z < root.z && top.z > tip.z, `${tier}: the bow of the horn`);
    }
    const ears = solids.filter((s) => /^ear_/.test(s.bone));
    assert.deepEqual(ears.map((s) => s.bone).sort(), ['ear_L', 'ear_R']);
    const eyes = eyesOf(figure);
    for (const ear of ears) assert.ok(ear.box.min.y < Math.min(...eyes.map((e) => e.box.min.y)) - 0.03 && ear.box.max.y - ear.box.min.y > 0.12, `${tier}: the ear hangs below the eye`);
    const beard = solids.filter((s) => s.mesh === 'goat_coat' && s.bone === 'head' && s.box.min.y < 0.76);
    assert.ok(beard.length >= 4 && Math.min(...beard.map((s) => s.box.min.y)) < 0.71, `${tier}: ${beard.length} locks of the beard`);
    for (const leg of ['FL', 'FR', 'BL', 'BR']) {
      const claws = solids.filter((s) => s.bone === `leg_${leg}_hoof` && s.mesh === 'goat_horns_hooves' && s.box.min.y < 0.001).sort((a, b) => a.centre.x - b.centre.x);
      assert.equal(claws.length, 2, `${tier}: the claws of ${leg}`);
      const front = claws.map((s) => s.points.map((i) => V(figure, i)).filter((p) => p.z > s.centre.z + 0.015 && p.y < 0.02));
      const cleft = Math.min(...front[1].map((p) => p.x)) - Math.max(...front[0].map((p) => p.x));
      assert.ok(cleft > 0.003, `${tier}: the cleft of ${leg} is ${(cleft * 1000).toFixed(1)} mm`);
      assert.equal(solids.filter((s) => s.mesh === 'goat_horns_hooves' && s.bone.startsWith(`leg_${leg}`) && s.box.min.y > 0.07 && s.box.max.y < 0.13).length, 2, `${tier}: the dew claws of ${leg}`);
    }
  }
});
await check('dove and rooster: a beak, two wings, toes and spurs, a fan of tail feathers, six points of the comb', () => {
  for (const tier of ['master', ...TIERS]) for (const kind of ['dove', 'rooster']) {
    const figure = figures[`${kind} ${tier}`];
    const solids = solidsOf(figure);
    const eyes = eyesOf(figure);
    const beak = solids.filter((s) => s.bone === 'head' && !eyes.some((e) => e.tris[0] === s.tris[0])).reduce((a, b) => (b.box.max.z > a.box.max.z ? b : a));
    assert.ok(beak.box.max.z > Math.max(...eyes.map((e) => e.box.max.z)) + 0.008 && Math.abs(beak.centre.x) < 0.001, `${kind}, ${tier}: the beak`);
    for (const wing of ['wing_L', 'wing_R']) assert.ok(solids.some((s) => s.bone === wing), `${kind}, ${tier}: ${wing}`);
    // Four toes on each foot, each one a solid that lies on the ground.
    for (const side of [1, -1]) {
      const toes = solids.filter((s) => s.box.min.y < 0.0015 && s.centre.x * side > 0 && s.box.max.y < (kind === 'dove' ? 0.02 : 0.03) && s.length > 0.008);
      assert.ok(toes.length >= 4, `${kind}, ${tier}: ${toes.length} toes`);
    }
    if (kind === 'rooster') {
      const comb = solids.filter((s) => s.bone === 'head').reduce((a, b) => (b.box.max.y > a.box.max.y ? b : a));
      // A point of the comb: nothing within 9.5 mm before or behind it is higher. The points stand 13 mm apart or more.
      const line = comb.points.map((i) => V(figure, i)).filter((p) => p.y > 0.48);
      const tops = line.filter((p) => line.every((q) => Math.abs(q.z - p.z) > 0.0095 || q.y <= p.y));
      const peaks = [...new Set(tops.map((p) => p.z.toFixed(4)))];
      assert.equal(peaks.length, 6, `${tier}: the comb has ${peaks.length} points`);
      const wattles = solids.filter((s) => s.bone === 'head' && s.box.min.y < 0.41 && s.centre.y < 0.45 && s.tris[0] !== comb.tris[0] && s.length < 0.07);
      assert.equal(wattles.length, 2, `${tier}: wattles`);
      const spurs = solids.filter((s) => /^leg/.test(s.bone) && s.box.min.y > 0.035 && s.box.max.y < 0.06);
      assert.equal(spurs.length, 2, `${tier}: spurs`);
      const sickles = solids.filter((s) => s.bone === 'tail');
      assert.ok(sickles.length >= 13 && Math.max(...sickles.map((s) => s.box.max.y)) > 0.36 && Math.min(...sickles.map((s) => s.box.min.z)) < -0.2, `${tier}: ${sickles.length} feathers in the tail`);
    }
  }
});

// ---------------------------------------------------------------------------
console.log('4. Contact');
// ---------------------------------------------------------------------------

/** The solids that hang together with the body: each goes through a neighbour, so that there is no gap at all. Gives those that do not. */
const adrift = (figure) => {
  const roots = rootsOf(figure, treeOf(figure));
  const group = Array.from({ length: figure.solids }, (_, i) => i);
  const top = (i) => (group[i] === i ? i : (group[i] = top(group[i])));
  for (const key of roots.keys()) group[top(Math.floor(key / figure.solids))] = top(key % figure.solids);
  const home = top(solidsOf(figure).map((s, i) => [s.tris.length, i]).sort((a, b) => b[0] - a[0])[0][1]);
  return group.map((_, i) => i).filter((i) => top(i) !== home);
};
await check('every part is rooted in the body at rest: the gap is 0 mm in the master and in both tiers', () => {
  const notes = [];
  each(['master', ...TIERS], (figure, kind, tier, name) => {
    assert.deepEqual(adrift(figure), [], `${name}: loose solids`);
    if (tier === 'master') notes.push(`${kind} ${figure.solids} solids`);
  });
  // The measure can fail: a horn that is lifted by its own length hangs in the air.
  const f = figures['goat lite'];
  const horn = solidsOf(f).findIndex((s) => s.bone === 'head' && s.box.max.y > 1.05);
  const [rest, P] = [f.rest.slice(), f.P.slice()];
  for (const i of solidsOf(f)[horn].points) { rest[i * 3 + 1] += 0.2; P[i * 3 + 1] += 0.2; }
  assert.deepEqual(adrift({ ...f, rest, P }), [horn]);
  return notes.join(', ');
});
await check('at rest no part cuts another one except at its root, and no skin cuts itself', () => {
  each(['master', ...TIERS], (figure, kind, tier, name) => {
    const self = [];
    crossingsIn(figure, treeOf(figure), (s, t, depth) => { if (figure.solid[s] === figure.solid[t]) self.push(`${figure.boneOf(s)} ${(depth * 1000).toFixed(2)} mm`); });
    assert.deepEqual(self, [], name);
    // The two sides of a pair never meet.
    const solids = solidsOf(figure);
    for (const key of rootsOf(figure, treeOf(figure)).keys()) {
      const [a, b] = [solids[Math.floor(key / figure.solids)].bone, solids[key % figure.solids].bone];
      assert.ok(!(/_L|L_/.test(a) && /_R|R_/.test(b)) && !(/_R|R_/.test(a) && /_L|L_/.test(b)), `${name}: ${a} meets ${b}`);
      assert.ok(!(/^ear|^wing/.test(a) && /^leg|^ear|^wing|^tail/.test(b)) || a === b, `${name}: ${a} meets ${b}`);
    }
  });
});

// ---------------------------------------------------------------------------
console.log('5. Movement');
// ---------------------------------------------------------------------------

for (const kind of KINDS) for (const tier of TIERS) {
  await check(`${kind} ${tier}: no triangle goes through another in any gait, no part comes loose, and no hole shows`, async () => {
    const results = await share(movesOf(kind).map((m, move) => ({ does: 'sweep', kind, tier, move, room: SPECS[kind].room, cost: m[1], name: m[0] })).filter((j) => !MOVE || MOVE.test(j.name)));
    // The same two places cross in many movements. Name each once, with the worst moment.
    const worst = new Map();
    for (const r of results) for (const f of r.faults) { const w = worst.get(f.label); worst.set(f.label, { ...(w && w.depth >= f.depth ? w : { ...f, name: r.name }), frames: (w?.frames ?? 0) + f.frames, in: (w?.in ?? 0) + 1 }); }
    const bad = [...worst.values()].sort((x, y) => y.depth - x.depth).map((f) => `${f.label}: ${(f.depth * 1000).toFixed(2)} mm in "${f.name}" at ${f.t} s, near ${f.at} and ${f.to}; ${f.frames} frames of ${f.in} movements`);
    const loose = results.flatMap((r) => r.loose.map((l) => `${r.name}: ${l} do not touch`));
    const holes = results.flatMap((r) => r.holes.map((h) => `${r.name}, ${h}`));
    assert.ok(!bad.length && !loose.length && !holes.length, `${bad.length} kinds of crossing, ${loose.length} loose, ${holes.length} holes\n${[...bad.slice(0, 12), ...loose.slice(0, 5), ...holes.slice(0, 7)].join('\n')}`);
    if (!MOVE) assert.equal(results.length, movesOf(kind).length);
    return `${framesOf(results, movesOf(kind))} frames in ${results.length} movements; ${results.reduce((n, r) => n + r.bent, 0)} frames with a sharp fold were looked at from 36 sides`;
  });
}
await check('the list of movements: five modes of the goat and all of the birds, each with five turns of the head and in two phases', async () => {
  for (const [kind, modes] of [['goat', ['idle', 'graze', 'walk', 'auto', 'held']], ['bird', ['idle', 'peck', 'walk', 'auto', 'held', 'fly']]]) {
    const seen = new Set();
    for (const [, seconds, options, ask] of MOVES[kind]) for (let i = 0; i <= seconds * HZ; i++) seen.add(`${ask(i / HZ)[1]} ${options.headTurn ?? 0} ${options.phase}`);
    for (const mode of modes) for (const turn of TURNS) assert.ok([...seen].filter((k) => k.startsWith(`${mode} ${turn} `)).length >= 2, `${kind}: ${mode} with the head turned by ${turn}`);
  }
  // A filter that fits nothing, and a movement that ends too soon, must fail.
  await assert.rejects(share([]), /no movement was chosen/);
  assert.throws(() => framesOf([{ name: MOVES.bird[0][0], frames: 0 }], MOVES.bird));
  assert.throws(() => framesOf([], MOVES.bird));
});
/** The moments at which a review found the first version of these models torn, cut or sunk: [kind, movement, frame]. */
const FOUND = [['rooster', 'idle', -1.3, 172], ['rooster', 'fly', -1.3, 94], ['dove', 'fly', -1.3, 94], ['dove', 'peck', 1.3, 654], ['goat', 'graze', -1.3, 317], ['goat', 'graze', 1.3, 317], ['goat', 'auto at 2.8 m/s', 0, 61]];
await check('the moments at which a review found faults are clean in the master and in both tiers', () => {
  for (const [kind, mode, turn, frame] of FOUND) for (const tier of ['master', ...TIERS]) {
    const figure = figures[`${kind} ${tier}`];
    const move = movesOf(kind).find(([name]) => name === `${mode}, phase 0.4137, head turned ${turn}`);
    assert.ok(move && frame <= move[1] * HZ, `${kind}: ${mode}, ${turn}`);
    const tree = treeOf(figure);
    const roots = rootsOf(figure, tree);
    const atRoot = rootTest(figure, roots, SPECS[kind].room);
    const gait = createAnimalGait(figure.root, move[2]);
    for (let i = 0; i <= frame; i++) gait.update(i / HZ, 1 / HZ, ...move[3](i / HZ));
    figure.update();
    const [met, bad] = [new Set(), []];
    crossingsIn(figure, tree, (s, t, depth) => {
      const [a, b] = [figure.solid[s], figure.solid[t]];
      if (a !== b) { met.add(Math.min(a, b) * figure.solids + Math.max(a, b)); if (atRoot(s, t)) return; }
      bad.push(`${figure.boneOf(s)} x ${figure.boneOf(t)} ${(depth * 1000).toFixed(2)} mm`);
    });
    const holes = Array.from({ length: 36 }, (_, a) => holesFrom(figure, (a / 36) * 2 * Math.PI, -Math.PI / 6, kind === 'goat' ? 0.0025 : 0.0009, buffers)).reduce((x, y) => x + y, 0);
    gait.reset();
    figure.update();
    assert.deepEqual([bad, [...roots.keys()].filter((key) => !met.has(key)), holes], [[], [], 0], `${kind} ${tier}, ${move[0]}, frame ${frame}: crossings, parts that are loose, holes in mm²`);
  }
  return `${FOUND.length} moments`;
});
// The master has all triangles of the hd tier, but its numbers are not rounded. So here the joints are looked at with the largest turns.
for (const kind of ['dove', 'rooster']) await check(`${kind} master: the wings stay seated in the body in every mode and turn, and nothing is cut`, async () => {
  const results = await share(movesOf(kind).map((m, move) => ({ does: 'sweep', kind, tier: 'master', move, room: SPECS[kind].room, cost: m[1], name: m[0] })).filter((j) => /phase 0\.4137/.test(j.name) && !/open and close ([2-9]|1\d)/.test(j.name)));
  const bad = results.flatMap((r) => [...r.faults.map((f) => `${r.name}: ${f.label} ${(f.depth * 1000).toFixed(2)} mm`), ...r.loose.map((l) => `${r.name}: ${l} do not touch`), ...r.holes.map((h) => `${r.name}, ${h}`)]);
  assert.ok(!bad.length, `${bad.length}\n${bad.slice(0, 12).join('\n')}`);
  return `${framesOf(results, movesOf(kind))} frames in ${results.length} movements`;
});
await check('the measure of movement can fail: a leg that is bent through the belly, and a wing that is pushed into the body', () => {
  for (const [name, bone, turn] of [['goat lite', 'leg_FL_upper', [-2.4, 0, 0.5]], ['dove lite', 'wing_L', [0, 0, 0.9]]]) {
    const figure = figures[name];
    const tree = treeOf(figure);
    const atRoot = rootTest(figure, rootsOf(figure, tree), SPECS[name.split(' ')[0]].room);
    const o = figure.root.getObjectByName(bone);
    const before = o.quaternion.clone();
    o.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)));
    figure.update();
    let bad = 0;
    crossingsIn(figure, tree, (s, t) => { if (figure.solid[s] === figure.solid[t] || !atRoot(s, t)) bad++; });
    o.quaternion.copy(before);
    figure.update();
    assert.ok(bad > 10, `${name}: ${bad} crossings are found`);
  }
});
await check('goat: no part of a hoof goes more than 0.5 mm into the ground, from the walk to the run', () => {
  const notes = [];
  for (const tier of TIERS) {
    const figure = figures[`goat ${tier}`];
    const hooves = Array.from({ length: figure.points }, (_, i) => i).filter((i) => /_hoof$|_lower$/.test(figure.strongest[i]));
    let [deepest, frames, where] = [0, 0, ''];
    for (const phase of [...PHASES, 0.9, 2.2]) for (const speed of [0.6, 1.4, 2.2, 2.8]) {
      const gait = createAnimalGait(figure.root, { phase });
      for (let i = 0; i < 300; i++) {
        gait.update(i / HZ, 1 / HZ, speed, 'auto');
        figure.update();
        frames++;
        for (const p of hooves) if (figure.P[p * 3 + 1] < deepest) { deepest = figure.P[p * 3 + 1]; where = `${figure.strongest[p]}, ${speed} m/s, phase ${phase}, frame ${i}`; }
      }
      gait.reset();
      figure.update();
    }
    assert.ok(frames === 4 * 4 * 300 && hooves.length > 100);
    assert.ok(deepest >= -0.0005, `${tier}: ${(deepest * 1000).toFixed(2)} mm, ${where}`);
    notes.push(`${tier} ${(-deepest * 1000).toFixed(2)} mm`);
  }
  return notes.join(', ');
});

// ---------------------------------------------------------------------------
console.log('6. Voids');
// ---------------------------------------------------------------------------

await check('0 mm² of inner faces from 36 sides: at rest from three heights, and from 30 degrees below in every mode with every turn of the head', async () => {
  let views = 0;
  each(TIERS, (figure, kind, tier, name) => {
    for (const lift of [-30, 0, 30]) for (let a = 0; a < 36; a++) {
      const area = holesFrom(figure, (a / 36) * 2 * Math.PI, (lift * Math.PI) / 180, kind === 'goat' ? 0.0025 : 0.0009, buffers);
      views++;
      assert.equal(area, 0, `${name}, at rest: ${area.toFixed(2)} mm² from ${a * 10} degrees, ${lift} degrees up`);
    }
  });
  const jobs = [];
  for (const kind of KINDS) for (const tier of TIERS) movesOf(kind).forEach(([name, seconds, options], move) => {
    if (options.phase !== PHASES[0] && !/open and close (0|3|5|8|10)/.test(name)) return;
    // Short movements once near their end, long ones three times. Frame 94 is in the middle of a beat of the wings.
    const at = (seconds < 2 ? [44, 52] : seconds < 4 ? [94, 172] : [172, 317, Math.round(seconds * 54)]).filter((i) => i <= seconds * HZ);
    jobs.push({ does: 'under', kind, tier, move, name, at, cost: at.length * (kind === 'goat' ? 1.4 : 1) });
  });
  const results = await share(jobs);
  for (const [i, r] of results.entries()) assert.ok(r.views > 0, `movement ${i} was looked at`);
  const holes = results.flatMap((r) => r.holes);
  assert.ok(!holes.length, `${holes.length} views with holes\n${holes.slice(0, 16).join('\n')}`);
  views += results.reduce((n, r) => n + r.views, 0);
  // The measure can fail: without a hundred triangles one looks into the body.
  const f = figures['rooster hd'];
  assert.ok(holesFrom({ ...f, index: f.index.slice(300), count: f.count - 100 }, 0.6, -0.5, 0.0009, buffers) + holesFrom({ ...f, index: f.index.slice(300), count: f.count - 100 }, 3.7, 0.5, 0.0009, buffers) > 5);
  return `${views} views`;
});

// ---------------------------------------------------------------------------
console.log('7. In the scenes');
// ---------------------------------------------------------------------------

const PARTS = 'the wool on the horns and on the neck|the eyes beside the ends of the wool|dove in the hand of the Kohen|WebGPU|dispose';
const scene = !ONLY || PARTS.split('|').some((p) => ONLY.test(p)) || ONLY.test('Yoma Zevachim Dawn scenes') ? await stage() : null;

/** The loader and the scenes of the site, from their sources. Node cannot fetch a local path, nor decode a picture. */
async function stage() {
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
  const RealRequest = globalThis.Request;
  class Picture { constructor() { this.width = 4; this.height = 4; } close() { this.closed = true; } }
  globalThis.ProgressEvent ??= class extends Event { constructor(type, init = {}) { super(type); Object.assign(this, { lengthComputable: false, loaded: 0, total: 0 }, init); } };
  globalThis.ImageBitmap = Picture;
  globalThis.createImageBitmap = async () => new Picture();
  globalThis.window ??= {};
  globalThis.Request = class extends RealRequest { constructor(input, init) { super(typeof input === 'string' && input.startsWith('/') ? `https://site.invalid${input}` : input, init); } };
  globalThis.fetch = async (request) => {
    const { pathname } = new URL(typeof request === 'string' ? request : request.url, 'https://site.invalid');
    const file = `public${pathname}`;
    if (!/^\/models\/(?:lite|hd)\/[\w-]+\.glb$/.test(pathname) || !fs.existsSync(file)) return new Response('', { status: 404 });
    return new Response(fs.readFileSync(file), { status: 200, headers: { 'Content-Type': 'model/gltf-binary' } });
  };
  const { createSculptedAnimalManager } = await vite.ssrLoadModule('/src/builders/sculptedAnimalLoader.ts');
  return { vite, createSculptedAnimalManager };
}
const ready = async (test) => { for (let i = 0; i < 1000; i++) { if (test()) return; await new Promise((r) => setTimeout(r, 5)); } throw new Error('the sculpt did not appear'); };
const sculptOf = (root) => root.children.find((o) => o.name.startsWith('sculpted-animal-'));
const sculptsIn = (root) => { const list = []; root.traverse((o) => { if (o.name.startsWith('sculpted-animal-')) list.push(o); }); return list; };
const skinsOf = (root) => { const list = []; root.traverse((o) => { if (o.isSkinnedMesh) list.push(o); }); return list; };

/** The skein that the loader ties, in the space of its bone. */
const skeinAt = async (place, tier) => {
  const manager = scene.createSculptedAnimalManager();
  const root = new THREE.Group();
  root.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.02), new THREE.MeshStandardMaterial()), { name: 'seir: crimson wool' }));
  manager.register({ root, asset: 'korban_goat_sculpt', crimson: { at: place, material: new THREE.MeshStandardMaterial({ color: 0xa01020 }) } });
  manager.setQuality(tier === 'hd' ? 'ultra' : 'high');
  await ready(() => sculptOf(root));
  const wool = sculptOf(root).getObjectByName('sculpted goat: crimson wool');
  wool.updateMatrix();
  const { position } = wool.geometry.attributes;
  const points = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(wool.matrix).toArray()).flat();
  const skein = { points, index: Array.from(wool.geometry.index.array), bone: wool.parent.name };
  manager.dispose();
  return skein;
};
/** The same skein over the goat as it stands at rest. */
const overRest = (figure, skein) => { figure.root.updateMatrixWorld(true); const m = figure.root.getObjectByName(skein.bone).matrixWorld; return Array.from({ length: skein.points.length / 3 }, (_, i) => new THREE.Vector3().fromArray(skein.points, i * 3).applyMatrix4(m)); };

await check('Yoma 4:2: the wool on the horns and on the neck lies on the goat and cuts nothing where a scene shows it: standing, led and held', async () => {
  const jobs = [];
  const snug = [];
  for (const tier of TIERS) {
    const skeins = [await skeinAt('horns', tier), await skeinAt('neck', tier)];
    assert.deepEqual(skeins.map((s) => s.bone), ['head', 'neck']);
    MOVES.goat.forEach(([name, seconds], move) => jobs.push({ does: 'wear', kind: 'goat', tier, move, name, skeins, cost: seconds * (tier === 'hd' ? 2 : 1) }));
    // It lies on the goat: along the whole way round, the nearest wool is close to the skin.
    const figure = figures[`goat ${tier}`];
    const near = Array.from({ length: figure.count }, (_, t) => new THREE.Triangle(...[0, 1, 2].map((k) => V(figure, figure.index[t * 3 + k])))).filter((t) => t.a.y > 0.6 && t.a.z > 0.2);
    const q = new THREE.Vector3();
    const reach = (p) => near.reduce((d, t) => (Math.abs(t.a.x - p.x) > 0.07 || Math.abs(t.a.y - p.y) > 0.07 || Math.abs(t.a.z - p.z) > 0.07 ? d : Math.min(d, t.closestPointToPoint(p, q).distanceTo(p))), Infinity);
    const [horns, neck] = skeins.map((skein) => overRest(figure, skein).map((p) => ({ p, d: reach(p) })));
    // On the neck: twelve sectors round its axis.
    const [from, to] = ['neck', 'head'].map((b) => new THREE.Vector3().setFromMatrixPosition(figure.root.getObjectByName(b).matrixWorld));
    const axis = to.clone().sub(from).normalize();
    const nape = new THREE.Vector3(1, 0, 0).cross(axis);
    const sector = Array(12).fill(Infinity);
    for (const { p, d } of neck) { const r = p.clone().sub(from); const a = Math.atan2(r.x, r.dot(nape)); const k = Math.floor(((a + Math.PI) / (2 * Math.PI)) * 12) % 12; sector[k] = Math.min(sector[k], d); }
    assert.ok(sector.every((d) => d < 0.003), `${tier}: the wool floats over the neck, in mm: ${sector.map((d) => (d * 1000).toFixed(1))}`);
    snug.push(`${tier} neck ${(Math.max(...sector) * 1000).toFixed(1)}`);
    // On the horns: round each horn, and down the face.
    const zones = { left: (p) => p.x > 0.03 && p.y > 0.98, right: (p) => p.x < -0.03 && p.y > 0.98, face: (p) => Math.abs(p.x) < 0.02 && p.y < 0.93 };
    for (const [zone, test] of Object.entries(zones)) { const d = Math.min(...horns.filter(({ p }) => test(p)).map((g) => g.d)); assert.ok(d < 0.003, `${tier}, ${zone}: ${(d * 1000).toFixed(1)} mm`); snug.push(`${tier} ${zone} ${(d * 1000).toFixed(1)}`); }
  }
  const results = await share(jobs);
  framesOf(results, MOVES.goat);
  const [grazing, scenes] = [results.filter((r) => /^graze/.test(r.name)), results.filter((r) => !/^graze/.test(r.name))];
  assert.ok(grazing.length > 0 && scenes.length > 0);
  const told = (r, w) => `${r.tier}, on the ${w.bone}, "${r.name}": in ${w.frames} frames, up to ${(w.worst * 1000).toFixed(2)} mm: ${Object.entries(w.cuts).map(([at, n]) => `${n} in ${at}`).join(', ')}`;
  const bad = scenes.flatMap((r) => r.wool.filter((w) => w.frames).map((w) => told(r, w)));
  assert.ok(!bad.length, `${bad.length}\n${bad.join('\n')}`);
  // A goat that grazes is counted apart. It bends its neck down so far that the ends of the wool on the neck press into the coat of its breast. No scene shows
  // that: no goat of the site grazes (the next line would fail), and the wool on the horns stays free even then.
  for (const file of fs.readdirSync('src', { recursive: true }).filter((f) => /\.ts$/.test(f) && !/animalGait|sculptedAnimalLoader/.test(f))) assert.ok(!/['"`]graze['"`]/.test(fs.readFileSync(path.join('src', file), 'utf8')), `${file} lets an animal graze: look at its wool`);
  const frames = (list) => list.reduce((n, r) => n + r.frames, 0);
  const of = (bone) => { const list = grazing.map((r) => r.wool.find((w) => w.bone === bone)); return { cut: list.reduce((n, w) => n + w.frames, 0), worst: Math.max(...list.map((w) => w.worst)), places: [...new Set(list.flatMap((w) => Object.keys(w.cuts)))] }; };
  const [horns, neck] = [of('head'), of('neck')];
  assert.equal(horns.cut, 0, `grazing, the wool on the horns: ${horns.places}`);
  assert.ok(neck.places.every((at) => at === 'goat_coat, chest'), `grazing, the wool on the neck: ${neck.places}`);
  return `standing, walking, led and held: 0 cuts in ${frames(scenes)} frames; grazing, which no scene shows: 0 frames with a cut at the horns, ${neck.cut} of ${frames(grazing)} at the neck, where the ends press up to ${(neck.worst * 1000).toFixed(1)} mm into the breast; gaps in mm: ${snug.join(', ')}`;
});
await check('Yoma 6:6: the eyes beside the ends of the wool are free by at least 12 mm', async () => {
  const notes = [];
  for (const tier of TIERS) {
    const figure = figures[`goat ${tier}`];
    const wool = overRest(figure, await skeinAt('horns', tier));
    const eyes = eyesOf(figure).flatMap((e) => e.points.map((i) => V(figure, i)));
    assert.ok(eyes.length > 20);
    const [top, low, inner] = [Math.max(...eyes.map((p) => p.y)), Math.min(...eyes.map((p) => p.y)), Math.min(...eyes.map((p) => Math.abs(p.x)))];
    const ends = wool.filter((p) => p.y < top + 0.01);
    const wide = Math.max(...ends.map((p) => Math.abs(p.x)));
    assert.ok(ends.length > 20 && wide <= inner - 0.012, `${tier}: ends to ${(wide * 1000).toFixed(1)} mm, eyes from ${(inner * 1000).toFixed(1)} mm`);
    assert.ok(Math.min(...ends.map((p) => p.y)) < low + 0.03, `${tier}: the ends hang down between the eyes`);
    notes.push(`${tier}: ${((inner - wide) * 1000).toFixed(0)} mm`);
  }
  return notes.join(', ');
});

/** The triangles of a mesh as it is drawn, in the space of `frame`. */
const drawnIn = (mesh, frame) => {
  mesh.updateWorldMatrix(true, false);
  if (mesh.isSkinnedMesh) mesh.skeleton.update();
  const { index, attributes: { position } } = mesh.geometry;
  const P = new Float64Array(position.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) frame.worldToLocal(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld)).toArray(P, i * 3);
  return { P, index: index ? Uint32Array.from(index.array) : Uint32Array.from({ length: position.count }, (_, i) => i) };
};
const boxesOf = ({ P, index }) => { const b = new Float64Array(index.length * 2); for (let t = 0; t < index.length / 3; t++) for (let a = 0; a < 3; a++) { const [x, y, z] = [0, 1, 2].map((k) => P[index[t * 3 + k] * 3 + a]); b[t * 6 + a] = Math.min(x, y, z); b[t * 6 + 3 + a] = Math.max(x, y, z); } return b; };
const cutsBetween = (one, two) => {
  const [A, B] = [boxesOf(one), boxesOf(two)];
  const all = [0, 1, 2].map((a) => { let m = Infinity; for (let t = a; t < A.length; t += 6) m = Math.min(m, A[t]); return m; }).concat([3, 4, 5].map((a) => { let m = -Infinity; for (let t = a; t < A.length; t += 6) m = Math.max(m, A[t]); return m; }));
  let n = 0;
  pierce.rest = null;
  for (let t = 0; t < B.length / 6; t++) { if (apart(all, 0, B, t * 6)) continue; for (let s = 0; s < A.length / 6; s++) if (!apart(A, s * 6, B, t * 6) && crossing(one.P, one.index, s, two.P, two.index, t)) n++; }
  return n;
};
/** The least distance between two sets of triangles that lie close to each other: corner to face, both ways, and edge to edge. */
const gapBetween = (some, others) => {
  const [p, q, one, two] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Line3(), new THREE.Line3()];
  let least = Infinity;
  for (const a of some) for (const b of others) {
    if (a.box.distanceToPoint(b.box.clampPoint(a.box.getCenter(p), q)) >= least) continue;
    for (const [from, to] of [[a, b], [b, a]]) for (const corner of [from.a, from.b, from.c]) least = Math.min(least, to.closestPointToPoint(corner, p).distanceTo(corner));
    for (const [i, j] of [[a.a, a.b], [a.b, a.c], [a.c, a.a]]) for (const [k, l] of [[b.a, b.b], [b.b, b.c], [b.c, b.a]]) least = Math.min(least, Math.sqrt(one.set(i, j).distanceSqToLine3(two.set(k, l), p, q)));
  }
  return least;
};
const facesOf = ({ P, index }, test) => { const list = []; for (let t = 0; t < index.length; t += 3) { const f = new THREE.Triangle(...[0, 1, 2].map((k) => new THREE.Vector3().fromArray(P, index[t + k] * 3))); f.box = new THREE.Box3().setFromPoints([f.a, f.b, f.c]); f.mid = f.getMidpoint(new THREE.Vector3()); if (test(f.mid)) list.push(f); } return list; };

await check('Zevachim 64b: the dove in the hand of the Kohen, in all six eras: no finger and no robe cuts it, and the hand holds it', async () => {
  const plain = () => new THREE.DataTexture(new Uint8Array(4 * 4 * 4).fill(180), 4, 4);
  const context = new Proxy({}, {
    get: (own, name) => own[name] ?? ({ getImageData: (_x, _y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(180) }), createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), measureText: () => ({ width: 10 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) }[name] ?? (() => undefined)),
    set: (own, name, value) => { own[name] = value; return true; },
  });
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => context }) };
  const made = new Map();
  const library = new Proxy({}, { get: (_, name) => { if (typeof name !== 'string') return undefined; if (!made.has(name)) made.set(name, new THREE.MeshStandardMaterial({ name, map: plain() })); return made.get(name); } });
  const { buildAvodahSequences } = await scene.vite.ssrLoadModule('/src/builders/avodahSequences.ts');
  const { DEFAULT_SEQUENCE_STATE, INDIVIDUAL_KORBAN_SEQUENCE_IDS, getSequenceForEra } = await scene.vite.ssrLoadModule('/src/data/sequences.ts');
  const kohanim = new THREE.Group();
  const gadol = Object.assign(new THREE.Group(), { name: 'gadol' });
  gadol.add(Object.assign(new THREE.Group(), { name: 'body' }));
  kohanim.add(gadol);
  const skin = new Proxy({ normalFromAlbedo: plain }, { get: (own, name) => own[name] ?? (typeof name === 'string' ? plain() : undefined) });
  const scenes = buildAvodahSequences(library, skin, { kohanim });
  const root = new THREE.Group().add(scenes.group, scenes.eraGroup);
  const birds = () => { const list = []; root.traverseVisible((o) => { if (o.isGroup && o.name === 'haof:bird') list.push(o); }); return list; };
  const open = (id, era) => {
    for (const sequenceId of INDIVIDUAL_KORBAN_SEQUENCE_IDS) {
      const { stages } = getSequenceForEra(sequenceId, era);
      const stageIndex = stages.findIndex((s) => s.id === id);
      if (stageIndex >= 0) return scenes.apply({ ...DEFAULT_SEQUENCE_STATE, ...stages[stageIndex].sceneState, active: true, sequenceId, stageIndex, realism: 'realistic' }, era);
    }
    throw new Error(`no stage ${id}`);
  };
  const grip = {};
  let held = 0;
  for (const [n, era] of ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_shlishi'].entries()) {
    open(era === 'bayis_rishon' ? 'chatas_haof_1_melikah' : 'olas_haof_1_melikah', era);
    for (const [quality, tier] of [['high', 'lite'], ['ultra', 'hd']]) {
      scenes.setQuality(quality);
      const points = figures[`dove ${tier}`].parts.reduce((s, { prim }) => s + prim.getIndices().getCount(), 0);
      await ready(() => birds().length === 2 && birds().every((b) => sculptsIn(b).length === 1 && skinsOf(b).reduce((s, m) => s + m.geometry.index.count, 0) === points));
      for (const t of [2 + n * 3.3, 23 + n * 3.3]) {
        for (let f = 0; f < 8; f++) scenes.update(t + f / 10);
        root.updateMatrixWorld(true);
        for (const bird of birds()) {
          const where = `${era}, ${tier}, ${t.toFixed(1)} s`;
          const body = skinsOf(bird).map((m) => ({ name: m.name, ...drawnIn(m, bird) }));
          const man = bird.parent.children.filter((o) => o.isMesh).map((m) => ({ name: m.material.name, ...drawnIn(m, bird) }));
          assert.ok(man.length >= 2 && man.some((m) => /skin/.test(m.name)), where);
          for (const own of body) for (const other of man) assert.equal(cutsBetween(own, other), 0, `${where}: ${other.name} cuts through ${own.name}`);
          const all = body.flatMap((b) => facesOf(b, () => true));
          const hand = man.filter((m) => /skin/.test(m.name)).flatMap((m) => facesOf(m, (p) => p.length() < 0.2));
          const legs = body.filter((b) => b.name === 'dove_beak_feet').flatMap((b) => facesOf(b, (p) => p.y > 0.02 && p.y < 0.058 && Math.abs(p.x) > 0.012 && Math.abs(p.x) < 0.034 && Math.abs(p.z) < 0.02));
          const zones = [];
          for (const side of [1, -1]) for (const before of [1, -1]) zones.push(['legs', 0.0025, hand.filter(({ mid: p }) => Math.abs(p.x) < 0.036 && p.y > 0.03 && p.y < 0.058 && (p.z + 0.003) * before > 0 && Math.abs(p.z) < 0.03), legs.filter(({ mid: p }) => p.x * side > 0)]);
          zones.push(['thumb', 0.004, hand.filter(({ mid: p }) => p.x > 0 && p.y > 0.1 && p.z > 0.095), all.filter(({ mid: p }) => p.y > 0.118 && p.z > 0.082)]);
          zones.push(['breast', 0.0025, hand.filter(({ mid: p }) => Math.abs(p.x) < 0.02 && p.y < 0.08 && p.z > 0.034), all]);
          zones.push(['wing', 0.004, hand.filter(({ mid: p }) => p.x > 0.045 && p.y > 0.09), all]);
          for (const [zone, most, fingers, target] of zones) {
            assert.ok(fingers.length > 5 && target.length > 5, `${where}: ${fingers.length} faces of the hand at the ${zone}`);
            const gap = gapBetween(fingers, target);
            assert.ok(gap <= most, `${where}: ${(gap * 1000).toFixed(1)} mm between the hand and the ${zone}`);
            grip[zone] = Math.max(grip[zone] ?? 0, gap);
          }
          held++;
        }
      }
    }
  }
  scenes.dispose();
  assert.equal(held, 48);
  return `${held} birds held; widest gaps in mm: ${Object.entries(grip).map(([k, v]) => `${k} ${(v * 1000).toFixed(1)}`).join(', ')}`;
});

// ---------------------------------------------------------------------------
console.log('8. Engine');
// ---------------------------------------------------------------------------

await check('WebGPU: all three go over the bridge without a fallback, and Dawn has nothing to say about their WGSL', async () => {
  const TWG = await import('three/webgpu');
  const { createTslSceneBridge } = await scene.vite.ssrLoadModule('/src/materials/tslShaders.ts');
  const v3 = () => ({ value: new THREE.Vector3() });
  const color = () => ({ value: new THREE.Color() });
  const bridge = createTslSceneBridge({ skyUniforms: {
    uTime: { value: 0 }, uSunDirection: v3(), uGlowDirection: v3(), uSunRadiance: color(), uZenith: color(), uMiddle: color(), uHorizonSun: color(), uHorizonAnti: color(),
    uGlow: color(), uCloudLit: color(), uCloudShade: color(), uDisc: v3(), uClouds: { value: 0 }, uStars: { value: 0 }, uMist: { value: new THREE.Vector4() },
  } });
  const manager = scene.createSculptedAnimalManager();
  const world = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xfff4df, 4);
  world.add(sun);
  const wool = new THREE.MeshStandardMaterial({ color: 0xa01020 });
  const roots = KINDS.map((kind) => { const root = new THREE.Group(); if (kind === 'goat') root.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.02), wool), { name: 'seir: crimson wool' })); world.add(root); manager.register({ root, asset: SPECS[kind].asset, ...(kind === 'goat' ? { crimson: { at: 'horns', material: wool } } : {}) }); return root; });
  const gpu = new TWG.WebGPURenderer({ canvas: { width: 64, height: 64, style: {}, addEventListener() {}, removeEventListener() {} } });
  gpu.hasCompatibility = () => true;
  gpu.hasFeature = () => true;
  gpu._bindings = { getSharedBindGroup: (g) => g };
  const lightsNode = new TWG.LightsNode().setLights([sun]);
  const shaders = [];
  try {
    for (const quality of ['high', 'ultra']) {
      manager.setQuality(quality);
      const want = (kind) => figures[`${kind} ${quality === 'ultra' ? 'hd' : 'lite'}`].parts.reduce((s, { prim }) => s + prim.getIndices().getCount(), 0);
      await ready(() => roots.every((r, i) => sculptOf(r) && skinsOf(r).reduce((s, m) => s + m.geometry.index.count, 0) === want(KINDS[i])));
      for (const root of roots) {
        bridge.upgradeObject(root);
        bridge.syncFrame();
        for (const mesh of skinsOf(root)) {
          // Plain PBR materials need no bridge: three.js turns them into nodes itself. What the bridge cannot do, it marks.
          assert.ok(!mesh.material.userData?.tslFallback, `${mesh.name} falls back`);
          const builder = gpu.backend.createNodeBuilder(mesh, gpu);
          Object.assign(builder, { camera: new THREE.PerspectiveCamera(), scene: world, lightsNode });
          builder.build();
          shaders.push({ label: `${mesh.name}, ${quality}`, vert: builder.vertexShader, frag: builder.fragmentShader });
          assert.ok(/textureSample/.test(builder.fragmentShader) && /skinIndex|boneMatri/i.test(builder.vertexShader), `${mesh.name}: maps and bones`);
        }
      }
    }
  } finally { manager.dispose(); bridge.dispose(); }
  assert.equal(shaders.length, 12);
  // The real compiler, in a browser without a window.
  const http = (await import('node:http')).createServer((_, res) => { res.setHeader('Content-Type', 'text/html'); res.end('<!doctype html><title>WGSL</title>'); });
  await new Promise((r) => http.listen(0, '127.0.0.1', r));
  const found = [process.env.PLAYWRIGHT_MODULE, path.join(os.homedir(), '.local/share/mise/installs/npm-playwright/latest/node_modules/playwright/index.mjs')].find((p) => p && fs.existsSync(p));
  const { chromium } = await import('playwright').catch(() => { assert.ok(found, 'Playwright is needed for this check'); return import(pathToFileURL(found).href); });
  const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${http.address().port}/`);
    const said = await page.evaluate(async (list) => {
      const adapter = await navigator.gpu?.requestAdapter() ?? await navigator.gpu?.requestAdapter({ forceFallbackAdapter: true });
      if (!adapter) return null;
      const device = await adapter.requestDevice();
      const messagesOf = async (code) => (await device.createShaderModule({ code }).getCompilationInfo()).messages.map((m) => `${m.type} ${m.lineNum}: ${m.message}`);
      const out = [];
      for (const s of list) for (const stage of ['vert', 'frag']) for (const m of await messagesOf(s[stage])) out.push(`${s.label}, ${stage}: ${m}`);
      const broken = await messagesOf('fn f() -> f32 { return true; }');
      device.destroy();
      return { out, broken: broken.length };
    }, shaders);
    assert.ok(said, 'the browser has no WebGPU adapter');
    assert.ok(said.broken > 0, 'Dawn must complain about a broken shader');
    assert.deepEqual(said.out, []);
  } finally { await browser.close(); http.close(); }
  return `${shaders.length * 2} shaders`;
});

await check('dispose() frees every skeleton, material, texture and geometry of the three, once', async () => {
  const manager = scene.createSculptedAnimalManager();
  const roots = KINDS.map((kind) => { const root = new THREE.Group(); manager.register({ root, asset: SPECS[kind].asset }); return root; });
  const freed = new Map();
  const watch = (o) => { if (!o || freed.has(o)) return; freed.set(o, 0); o.addEventListener('dispose', () => freed.set(o, freed.get(o) + 1)); };
  for (const quality of ['high', 'ultra']) {
    manager.setQuality(quality);
    await ready(() => roots.every((r, i) => sculptOf(r) && skinsOf(r).reduce((s, m) => s + m.geometry.index.count, 0) === figures[`${KINDS[i]} ${quality === 'ultra' ? 'hd' : 'lite'}`].parts.reduce((s, { prim }) => s + prim.getIndices().getCount(), 0)));
    for (const root of roots) for (const mesh of skinsOf(root)) { watch(mesh.geometry); watch(mesh.material); for (const k of ['map', 'normalMap', 'roughnessMap', 'aoMap', 'metalnessMap']) watch(mesh.material[k]); }
  }
  manager.dispose();
  assert.ok(roots.every((r) => !sculptOf(r)), 'no sculpt stays in the scene');
  const count = [...freed.values()].reduce((m, n) => ({ ...m, [n]: (m[n] ?? 0) + 1 }), {});
  assert.deepEqual(Object.keys(count), ['1'], `times freed: ${JSON.stringify(count)}; ${[...freed].filter(([, n]) => n !== 1).map(([o]) => `${o.type ?? o.constructor.name} ${o.name}`).join(', ')}`);
  return `${freed.size} resources`;
});

await scene?.vite.close();
if (ONLY || MOVE) console.log('\nOnly a part of the suite was run.');
assert.ok(done > 0, 'no check has this name');
console.log(failures.length ? `\n${failures.length} of ${done} failed` : `\nAll ${done} checks passed`);
process.exit(failures.length ? 1 : 0);
