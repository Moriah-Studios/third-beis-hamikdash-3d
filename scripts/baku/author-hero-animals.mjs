#!/usr/bin/env node
/**
 * Mikdash Organic Forge, phase 1: six rigged animal masters, modelled from nothing but the code in this repository.
 *
 *   assets-src/models/korban_lamb_sculpt.glb   Keves: Awassi lamb with the fat tail (alyah) of Vayikra 3:9
 *   assets-src/models/korban_bull_sculpt.glb   Par: Near-Eastern bull with a hump and a dewlap
 *   assets-src/models/korban_goat_sculpt.glb   Sa'ir: long-eared goat of the Syrian (Mamber) kind, with a beard
 *   assets-src/models/korban_ram_sculpt.glb    Ayil: mature ram with ribbed spiral horns (Vayikra 5:15)
 *   assets-src/models/korban_dove_sculpt.glb   Tor / Ben Yonah: layered wings, fan tail, four toes on y = 0
 *   assets-src/models/city_rooster_sculpt.glb  Tarnegol, for the farm outside Jerusalem (Bava Kamma 82b)
 *
 * How a master is made:
 *   1. Node builds closed shells (trunk, neck, muscles, legs, ears, feathers). The heads and hooves of the three beasts
 *      come from `buildBeastGeometryForBake` in src/builders/avodahSequences.ts, so the poll, the horns and the hooves
 *      stay where the scenes of the Avodah expect them.
 *   2. Blender 5.3 fuses the shells of a beast into one skin, rounds the joints between them, adds fleece or hair, and
 *      reduces a copy to the triangle budget.
 *   3. Cycles on the CPU bakes colour, tangent normals, roughness and ambient occlusion from the dense skin to the copy.
 *   4. Each vertex gets the weights of up to four bones. Blender exports the mesh with its armature.
 *   5. Node packs occlusion and roughness in one texture and writes the master as GPL-3.0-or-later.
 *
 * Usage:
 *   node scripts/baku/author-hero-animals.mjs [--only=lamb,bull,goat,ram,dove,rooster] [--qa=<dir>] [--jobs=2] [--draft] [--keep=<dir>]
 *
 * `--qa` renders contact sheets, at rest and in a walking pose, to a folder. `--draft` makes a coarse model in under a minute, and
 * leaves the masters of the repository alone. `--keep` copies the masters to a folder. Then compile:
 *   node scripts/compile-hero-assets.mjs --only=korban_lamb_sculpt,korban_bull_sculpt,korban_goat_sculpt,korban_ram_sculpt,korban_dove_sculpt,city_rooster_sculpt
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { NodeIO, TextureInfo } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
import * as THREE from 'three';
import { createServer } from 'vite';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_DIR = path.join(ROOT, 'assets-src/models');
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync('/home/ml/.local/bin/ba') ? '/home/ml/.local/bin/ba' : 'ba');
const BA_ENV = { ...process.env, BAKU_RUNTIME_DIR: process.env.BAKU_RUNTIME_DIR || '/tmp/baku' };
const COPYRIGHT = 'Copyright (C) contributors of The Third Beis HaMikdash. Clean-room model, GPL-3.0-or-later';
const BA_TIMEOUT_MS = 600_000;

const { values: opts } = parseArgs({
  options: {
    only: { type: 'string' },
    qa: { type: 'string' },
    jobs: { type: 'string', default: '2' },
    draft: { type: 'boolean', default: false },
    keep: { type: 'string' },
  },
  strict: true,
});

// ---------------------------------------------------------------------------
// Shells. Metres in the frame of the viewer: +Y up, the animal looks to +Z, its feet stand on y = 0.
// ---------------------------------------------------------------------------

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const SIDES = [-1, 1];
/** The left side of an animal that looks to +Z is +X. */
const sideName = (s) => (s > 0 ? 'L' : 'R');

/** Interpolates without overshoot through points of rising x (Fritsch-Carlson). */
function monotone(xs, ys) {
  const n = xs.length;
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  const m = xs.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    return d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  });
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    return ys[i] * (1 + 2 * t) * (1 - t) ** 2 + m[i] * h * t * (1 - t) ** 2 + ys[i + 1] * t * t * (3 - 2 * t) + m[i + 1] * h * t * t * (t - 1);
  };
}

/** A closed shell with outward faces. `k` is how far its joint with another shell is rounded, in metres. */
function shell(tag, positions, faces, k = 0) {
  let volume = 0;
  const p = (i) => [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]];
  for (const f of faces) {
    for (let i = 2; i < f.length; i++) {
      const [a, b, c] = [p(f[0]), p(f[i - 1]), p(f[i])];
      volume += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
    }
  }
  return { tag, k, positions, faces: volume < 0 ? faces.map((f) => [...f].reverse()) : faces };
}

/**
 * A tube of elliptical rings along a curve. Stations are [x, y, z, half width, reach up, reach down]: the width lies along
 * `side`, and "up" is square to it and to the curve (forward for a leg that runs down). The ends are domes.
 */
function tube(tag, stations, { rows = 24, cols = 20, k = 0, side = [1, 0, 0], dome = 0.6, ridge = null } = {}) {
  const at = stations.map((s) => (s.length === 4 ? [...s, s[3], s[3]] : s.length === 5 ? [...s, s[4]] : s));
  const curve = new THREE.CatmullRomCurve3(at.map((s) => v3(s[0], s[1], s[2])), false, 'centripetal');
  const n = at.length - 1;
  const ts = at.map((_, i) => i / n);
  const [wide, up, down] = [3, 4, 5].map((c) => monotone(ts, at.map((s) => s[c])));
  const positions = [];
  const rings = [];
  const params = [];
  const S = v3(...side);
  const ring = (t, shrink, push) => {
    const c = curve.getPoint(t);
    const T = curve.getTangent(t);
    const A = S.clone().addScaledVector(T, -S.dot(T)).normalize();
    const U = T.clone().cross(A);
    c.addScaledVector(T, push);
    const row = [];
    for (let j = 0; j < cols; j++) {
      const a = (j / cols) * Math.PI * 2;
      const [s, co] = [Math.sin(a), Math.cos(a)];
      const bump = ridge ? ridge(t, a) : 1;
      const q = c.clone().addScaledVector(A, s * wide(t) * shrink * bump).addScaledVector(U, co * (co > 0 ? up(t) : down(t)) * shrink * bump);
      row.push(positions.length / 3);
      positions.push(q.x, q.y, q.z);
      params.push(t, a);
    }
    rings.push(row);
  };
  const domes = 3;
  const reach = (t) => ((up(t) + down(t)) / 2) * dome;
  for (let i = domes; i > 0; i--) { const a = (i / (domes + 0.6)) * Math.PI / 2; ring(0, Math.cos(a), -Math.sin(a) * reach(0)); }
  for (let i = 0; i <= rows; i++) ring(i / rows, 1, 0);
  for (let i = 1; i <= domes; i++) { const a = (i / (domes + 0.6)) * Math.PI / 2; ring(1, Math.cos(a), Math.sin(a) * reach(1)); }
  const faces = [];
  for (let i = 1; i < rings.length; i++) for (let j = 0; j < cols; j++) faces.push([rings[i - 1][j], rings[i - 1][(j + 1) % cols], rings[i][(j + 1) % cols], rings[i][j]]);
  faces.push([...rings[0]].reverse(), [...rings.at(-1)]);
  return { ...shell(tag, positions, faces, k), params };
}

function ellipsoid(tag, centre, radii, { turn = [0, 0, 0], k = 0, lat = 14, lon = 22, matrix = null } = {}) {
  const m = new THREE.Matrix4().compose(v3(...centre), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, 'YXZ')), v3(...radii));
  if (matrix) m.premultiply(matrix);
  const positions = [];
  const put = (x, y, z) => { const q = v3(x, y, z).applyMatrix4(m); positions.push(q.x, q.y, q.z); return positions.length / 3 - 1; };
  const top = put(0, 1, 0);
  const rings = [];
  for (let i = 1; i < lat; i++) {
    const a = (i / lat) * Math.PI;
    rings.push(Array.from({ length: lon }, (_, j) => put(Math.sin(a) * Math.sin((j / lon) * Math.PI * 2), Math.cos(a), Math.sin(a) * Math.cos((j / lon) * Math.PI * 2))));
  }
  const low = put(0, -1, 0);
  const faces = [];
  for (let j = 0; j < lon; j++) {
    const q = (j + 1) % lon;
    faces.push([top, rings[0][j], rings[0][q]], [low, rings.at(-1)[q], rings.at(-1)[j]]);
    for (let i = 1; i < rings.length; i++) faces.push([rings[i - 1][j], rings[i][j], rings[i][q], rings[i - 1][q]]);
  }
  return shell(tag, positions, faces, k);
}

/**
 * A leaf with a hollow side: an ear, or a comb. `along` and `front` are directions, `profile` gives the half width for 0..1.
 */
function leaf(tag, base, along, front, { length, width, thick, cup = 0.25, curl = 0, rows = 18, cols = 12, k = 0, profile, matrix = null }) {
  const D = v3(...along).normalize();
  const N = v3(...front).addScaledVector(D, -v3(...front).dot(D)).normalize();
  const W = D.clone().cross(N);
  const positions = [];
  const put = (u, a) => {
    const w = profile(u) * width;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const q = v3(...base).addScaledVector(D, u * length).addScaledVector(W, s * w)
      .addScaledVector(N, cup * w * s * s + c * thick * (0.35 + 0.65 * Math.min(1, w / (width * 0.5))) * (1 - 0.5 * s * s) + curl * u * u * length);
    if (matrix) q.applyMatrix4(matrix);
    positions.push(q.x, q.y, q.z);
    return positions.length / 3 - 1;
  };
  const rings = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: cols }, (_, j) => put(i / rows, (j / cols) * Math.PI * 2)));
  const faces = [[...rings[0]].reverse(), [...rings.at(-1)]];
  for (let i = 1; i <= rows; i++) for (let j = 0; j < cols; j++) faces.push([rings[i - 1][j], rings[i - 1][(j + 1) % cols], rings[i][(j + 1) % cols], rings[i][j]]);
  return shell(tag, positions, faces, k);
}

/** The connected parts of an indexed geometry, with the doubled points of its seams joined. */
function componentsOf(geometry) {
  const at = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const byPlace = new Map();
  const point = new Int32Array(at.count);
  const places = [];
  for (let i = 0; i < at.count; i++) {
    const key = [at.getX(i), at.getY(i), at.getZ(i)].map((x) => Math.round(x * 1e6)).join();
    let id = byPlace.get(key);
    if (id === undefined) { byPlace.set(key, id = places.length); places.push([at.getX(i), at.getY(i), at.getZ(i)]); }
    point[i] = id;
  }
  const parent = Int32Array.from(places, (_, i) => i);
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const tris = [];
  for (let i = 0; i < index.count; i += 3) {
    const t = [0, 1, 2].map((c) => point[index.getX(i + c)]);
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
    tris.push(t);
    parent[find(t[1])] = find(t[0]);
    parent[find(t[2])] = find(t[0]);
  }
  const parts = new Map();
  for (const t of tris) {
    const id = find(t[0]);
    let part = parts.get(id);
    if (!part) parts.set(id, part = { positions: [], faces: [], map: new Map() });
    part.faces.push(t.map((p) => {
      let fresh = part.map.get(p);
      if (fresh === undefined) { part.map.set(p, fresh = part.positions.length / 3); part.positions.push(...places[p]); }
      return fresh;
    }));
  }
  return [...parts.values()];
}

const rangeOf = (positions, axis) => {
  let [lo, hi] = [Infinity, -Infinity];
  for (let i = axis; i < positions.length; i += 3) { lo = Math.min(lo, positions[i]); hi = Math.max(hi, positions[i]); }
  return [lo, hi];
};

// ---------------------------------------------------------------------------
// The four beasts
// ---------------------------------------------------------------------------

/** The frame of a head: its origin is the crown, and the face runs along +Z. The same as in `sculptBeastGeometries`. */
const headMatrix = ({ poll, yaw, pitch }) => new THREE.Matrix4()
  .makeRotationFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')).setPosition(...poll);

/**
 * `trunk` and `neck` are stations [y, z, half width, up, down]. `fore` and `hind` are the legs of `sculptBeastGeometries`,
 * [x, y, z, radius], from the shoulder or the hip through the knee or the hock (index 3) to the fetlock (index 5).
 */
const LAMB = {
  asset: 'korban_lamb_sculpt', kind: 'lamb', base: 'lamb',
  poll: [0, 0.765, 0.395], yaw: 0.25, pitch: 0.7,
  face: { length: 0.2, w0: 0.0518, wide: [[0, 0.04], [0.15, 0.052], [0.36, 0.05], [0.62, 0.034], [0.85, 0.029], [0.95, 0.025], [1, 0.014]], deep: [[0, 0.042], [0.18, 0.06], [0.38, 0.06], [0.62, 0.042], [0.85, 0.032], [0.95, 0.027], [1, 0.015]] },
  trunk: [[0.5, -0.43, 0.03, 0.03, 0.03], [0.49, -0.4, 0.095, 0.085, 0.095], [0.474, -0.33, 0.137, 0.128, 0.142], [0.462, -0.2, 0.153, 0.147, 0.156], [0.457, -0.04, 0.163, 0.153, 0.168], [0.462, 0.11, 0.156, 0.155, 0.163], [0.474, 0.215, 0.134, 0.15, 0.158], [0.492, 0.285, 0.1, 0.125, 0.138], [0.505, 0.335, 0.05, 0.07, 0.085]],
  neck: [[0.52, 0.2, 0.1, 0.13, 0.13], [0.6, 0.3, 0.084, 0.102, 0.112], [0.672, 0.362, 0.069, 0.08, 0.088], [0.725, 0.4, 0.056, 0.06, 0.066]],
  fore: [[0.05, 0.47, 0.17, 0.07], [0.075, 0.33, 0.185, 0.045], [0.078, 0.235, 0.195, 0.027], [0.078, 0.185, 0.198, 0.027], [0.077, 0.12, 0.195, 0.018], [0.077, 0.065, 0.193, 0.022], [0.078, 0.035, 0.2, 0.021]],
  hind: [[0.035, 0.48, -0.27, 0.09], [0.072, 0.38, -0.25, 0.07], [0.084, 0.295, -0.295, 0.041], [0.08, 0.225, -0.35, 0.027], [0.078, 0.135, -0.345, 0.019], [0.078, 0.065, -0.33, 0.023], [0.079, 0.035, -0.322, 0.021]],
  hoof: 0.026,
  ear: { along: [1, -0.42, -0.28], length: 0.105, width: 0.03, thick: 0.0052 },
  bend: { pivot: 0.25, from: 0.16, to: 0.36, low: 0.4 },
  voxel: 0.0019, coatTris: 9000, hornTris: 1500, liteRatio: 0.5,
  fleece: { size: 0.02, depth: 0.0042, clump: 0.062, clumpDepth: 0.006 },
};
/** A grown Awassi ram, 0.81 m at the withers. The frame of the ram of the Asham (`korbanosStage.ts`) sets its crown. */
const grow = (points, f, wide = f) => points.map(([y, z, w, up, down]) => [y * f, z * f, w * wide, up * f, down * f]);
const RAM = {
  asset: 'korban_ram_sculpt', kind: 'ram', base: 'lamb',
  poll: [0, 1.0, 0.549], yaw: 0, pitch: 0.62,
  face: { length: 0.262, w0: 0.0675, wide: [[0, 0.054], [0.15, 0.068], [0.36, 0.064], [0.62, 0.046], [0.85, 0.041], [0.95, 0.035], [1, 0.019]], deep: [[0, 0.056], [0.18, 0.078], [0.38, 0.081], [0.62, 0.064], [0.85, 0.045], [0.95, 0.037], [1, 0.02]] },
  trunk: grow(LAMB.trunk, 1.3, 1.36),
  neck: [[0.69, 0.25, 0.142, 0.18, 0.185], [0.79, 0.385, 0.122, 0.148, 0.17], [0.88, 0.475, 0.1, 0.112, 0.13], [0.945, 0.535, 0.076, 0.078, 0.085]],
  fore: LAMB.fore.map(([x, y, z, r]) => [x * 1.36, y * 1.3, z * 1.3, r * 1.28]),
  hind: LAMB.hind.map(([x, y, z, r]) => [x * 1.36, y * 1.3, z * 1.3, r * 1.3]),
  hoof: 0.035,
  ear: { along: [1, -0.75, 0.1], length: 0.125, width: 0.034, thick: 0.0065 },
  bend: { pivot: 0.336, from: 0.21, to: 0.5, low: 0.55 },
  voxel: 0.0024, coatTris: 8600, hornTris: 3600, liteRatio: 0.48,
  fleece: { size: 0.024, depth: 0.005, clump: 0.075, clumpDepth: 0.008 },
};
const BULL = {
  asset: 'korban_bull_sculpt', kind: 'bull', base: 'bull',
  poll: [0, 1.26, 1.05], yaw: -0.5, pitch: 0.95,
  face: { length: 0.5, w0: 0.1217, wide: [[0, 0.1], [0.14, 0.122], [0.34, 0.118], [0.6, 0.08], [0.82, 0.076], [0.94, 0.078], [1, 0.05]], deep: [[0, 0.08], [0.15, 0.135], [0.35, 0.15], [0.6, 0.105], [0.82, 0.08], [0.94, 0.074], [1, 0.045]] },
  trunk: [[1.1, -1.05, 0.05, 0.05, 0.05], [1.09, -1.0, 0.16, 0.16, 0.2], [1.045, -0.87, 0.245, 0.235, 0.3], [1.0, -0.66, 0.285, 0.285, 0.345], [0.965, -0.36, 0.305, 0.3, 0.375], [0.94, -0.04, 0.34, 0.325, 0.4], [0.94, 0.26, 0.33, 0.355, 0.39], [0.95, 0.5, 0.288, 0.385, 0.36], [0.98, 0.7, 0.225, 0.32, 0.33], [1.0, 0.83, 0.14, 0.2, 0.24], [1.01, 0.9, 0.05, 0.08, 0.1]],
  neck: [[1.02, 0.58, 0.2, 0.34, 0.33], [1.085, 0.78, 0.17, 0.262, 0.29], [1.145, 0.92, 0.145, 0.195, 0.225], [1.175, 1.03, 0.115, 0.125, 0.145]],
  fore: [[0.12, 0.98, 0.54, 0.15], [0.175, 0.74, 0.58, 0.12], [0.185, 0.5, 0.6, 0.072], [0.185, 0.4, 0.61, 0.07], [0.182, 0.27, 0.595, 0.047], [0.182, 0.14, 0.59, 0.054], [0.184, 0.07, 0.61, 0.052]],
  hind: [[0.08, 1.02, -0.74, 0.2], [0.165, 0.8, -0.69, 0.165], [0.2, 0.62, -0.76, 0.1], [0.19, 0.47, -0.89, 0.068], [0.185, 0.3, -0.875, 0.05], [0.185, 0.14, -0.84, 0.056], [0.187, 0.07, -0.82, 0.052]],
  hoof: 0.066,
  ear: { along: [1, -0.22, -0.4], length: 0.215, width: 0.062, thick: 0.011 },
  bend: { pivot: 0.7, from: 0.62, to: 0.98, low: 0.72 },
  voxel: 0.0044, coatTris: 9200, hornTris: 2700, liteRatio: 0.48,
};
const GOAT = {
  asset: 'korban_goat_sculpt', kind: 'goat', base: 'goat',
  poll: [0, 0.965, 0.515], yaw: 0, pitch: 0.62,
  face: { length: 0.25, w0: 0.0574, wide: [[0, 0.042], [0.15, 0.057], [0.36, 0.055], [0.62, 0.036], [0.85, 0.032], [0.95, 0.029], [1, 0.016]], deep: [[0, 0.045], [0.18, 0.068], [0.38, 0.07], [0.62, 0.047], [0.85, 0.036], [0.95, 0.031], [1, 0.018]] },
  trunk: [[0.67, -0.57, 0.03, 0.03, 0.03], [0.664, -0.54, 0.088, 0.085, 0.105], [0.645, -0.45, 0.13, 0.135, 0.168], [0.627, -0.29, 0.148, 0.155, 0.19], [0.617, -0.08, 0.166, 0.162, 0.212], [0.617, 0.13, 0.157, 0.178, 0.205], [0.632, 0.255, 0.132, 0.176, 0.19], [0.655, 0.335, 0.095, 0.138, 0.152], [0.67, 0.395, 0.045, 0.068, 0.082]],
  neck: [[0.69, 0.25, 0.086, 0.13, 0.135], [0.785, 0.375, 0.069, 0.093, 0.11], [0.868, 0.458, 0.056, 0.071, 0.083], [0.925, 0.508, 0.048, 0.055, 0.062]],
  fore: [[0.055, 0.64, 0.22, 0.075], [0.084, 0.46, 0.24, 0.052], [0.088, 0.33, 0.25, 0.031], [0.088, 0.26, 0.255, 0.031], [0.086, 0.17, 0.25, 0.021], [0.086, 0.085, 0.246, 0.026], [0.087, 0.045, 0.255, 0.025]],
  hind: [[0.035, 0.65, -0.37, 0.1], [0.08, 0.52, -0.335, 0.082], [0.094, 0.41, -0.39, 0.048], [0.09, 0.31, -0.47, 0.031], [0.087, 0.19, -0.46, 0.023], [0.087, 0.085, -0.44, 0.027], [0.088, 0.045, -0.43, 0.025]],
  hoof: 0.031,
  ear: { along: [0.62, -1, 0.05], length: 0.185, width: 0.037, thick: 0.0052 },
  bend: { pivot: 0.33, from: 0.22, to: 0.47, low: 0.55 },
  voxel: 0.0021, coatTris: 9000, hornTris: 2500, liteRatio: 0.48,
};

/** The coil of a ram's horn: from beside the crown up and back, down behind the ear, forward below it, and up at the tip. */
function ramHorn(s, matrix, { rows, cols, ribs }) {
  const path = Array.from({ length: 48 }, (_, i) => {
    const t = i / 47;
    // The angle rises from the brow over the top to the back, in the plane of the cheek.
    const a = lerp(1.02, 8.5, t);
    const r = lerp(0.098, 0.05, t ** 0.9);
    return v3(s * (0.036 + 0.066 * smoothstep(t, 0, 0.42) + 0.062 * smoothstep(t, 0.45, 1)), -0.078 + r * Math.sin(a), -0.052 + r * 1.08 * Math.cos(a)).applyMatrix4(matrix);
  });
  const thick = monotone([0, 0.12, 0.55, 0.9, 1], [0.034, 0.0375, 0.0265, 0.012, 0.004]);
  const stations = path.map((p, i) => { const r = thick(i / 47); return [p.x, p.y, p.z, r * 0.86, r * 1.06, r * 1.06]; });
  const { params, ...horn } = tube('horn', stations, {
    rows, cols, dome: 0.5,
    // Each season leaves a ring, and the outer edge of the horn is a keel.
    ridge: (t, a) => (1 + (ribs ? 0.075 * Math.abs(Math.sin(t * Math.PI * 34)) ** 0.7 * (1 - t * 0.7) - 0.03 : 0)) * (1 + 0.1 * Math.max(0, Math.cos(a - 0.6)) ** 6),
  });
  return { ...horn, along: params };
}

/** All shells of a beast, its bones, and what the paint and the weights need to know. */
function beastModel(spec, geometry) {
  const head = headMatrix(spec);
  const { length, w0 } = spec.face;
  const [wideAt, deepAt] = [spec.face.wide, spec.face.deep].map((p) => monotone(p.map((q) => q[0]), p.map((q) => q[1])));
  const scale = spec.poll[1] / 0.765;
  const u = 0.01 * scale;
  const { bull, goat } = { bull: spec.kind === 'bull', goat: spec.kind === 'goat' };
  const body = [];
  const both = (make) => SIDES.forEach((s) => body.push(make(s)));
  const row = ([y, z, w, up, down]) => [0, y, z, w, up, down];

  body.push(tube('trunk', spec.trunk.map(row), { rows: 72, cols: 48, k: 3.6 * u }));
  body.push(tube('neck', spec.neck.map(row), { rows: 40, cols: 40, k: 4.2 * u }));

  // Muscles and bones that show through the skin. Places come from the legs, so that they fit every beast.
  for (const s of SIDES) {
    const [shoulder, elbow, , knee, , fetlock] = spec.fore;
    const [hip, thigh, gaskin, hock, , pastern] = spec.hind;
    const name = sideName(s);
    const blade = bull ? [0.15, 0.32, 0.2] : [shoulder[3] * 0.92, shoulder[3] * 2.0, shoulder[3] * 1.35];
    body.push(ellipsoid('trunk', [s * (shoulder[0] + blade[0] * 0.42), shoulder[1] - 0.04 * scale, shoulder[2] - 0.02 * scale], blade, { turn: [-0.2, 0, s * 0.1], k: 4.5 * u }));
    body.push(ellipsoid('trunk', [s * (hip[0] + hip[3] * 0.45), hip[1] - hip[3] * 0.1, hip[2] - hip[3] * 0.05], [hip[3] * 0.72, hip[3] * 1.32, hip[3] * 1.1], { turn: [0.12, 0, s * 0.08], k: 4.5 * u }));
    body.push(ellipsoid(`leg_B${name}`, [s * (thigh[0] + thigh[3] * 0.12), thigh[1], thigh[2] - thigh[3] * 0.12], [thigh[3] * 0.74, thigh[3] * 1.35, thigh[3] * 1.02], { turn: [0.3, 0, 0], k: 4 * u }));
    if (bull) {
      body.push(ellipsoid('trunk', [s * 0.205, 1.19, -0.66], [0.05, 0.035, 0.07], { k: 0.05 }));
      body.push(ellipsoid('trunk', [s * 0.09, 1.165, -0.985], [0.045, 0.045, 0.05], { k: 0.05 }));
      body.push(ellipsoid('trunk', [s * 0.205, 0.79, 0.45], [0.09, 0.15, 0.125], { turn: [0.35, 0, 0], k: 0.045 }));
      body.push(ellipsoid('trunk', [s * 0.235, 1.04, 0.52], [0.075, 0.24, 0.07], { turn: [-0.32, 0, s * 0.12], k: 0.05 }));
      body.push(ellipsoid('trunk', [s * 0.21, 0.98, -0.74], [0.095, 0.2, 0.13], { turn: [0.25, 0, s * 0.08], k: 0.05 }));
    }
    // Legs: flat from the side at the knee, with the tendon behind the cannon bone.
    const leg = (tag, line, behind) => tube(tag, line.map(([x, y, z, r], i) => {
      const thin = i === 0 ? 0.55 : 1;
      return [s * x, y, z, r * 0.92 * thin, r * 1.06 * thin, r * (i === 4 ? behind : 1.1) * thin];
    }), { rows: 60, cols: 24, k: 3.4 * u, dome: 0.2 });
    body.push(leg(`leg_F${name}`, spec.fore, 1.5), leg(`leg_B${name}`, spec.hind, 1.55));
    body.push(ellipsoid(`leg_F${name}`, [s * elbow[0] * 1.02, lerp(elbow[1], spec.fore[2][1], 0.35), elbow[2] + 0.1 * elbow[3]], [elbow[3] * 0.8, elbow[3] * 1.5, elbow[3] * 0.92], { k: 3 * u }));
    body.push(ellipsoid(`leg_F${name}`, [s * knee[0], knee[1] + knee[3] * 0.35, knee[2] + knee[3] * 0.2], [knee[3] * 1.02, knee[3] * 1.35, knee[3] * 1.0], { k: 1.6 * u }));
    body.push(ellipsoid(`leg_B${name}`, [s * hock[0], hock[1] + hock[3] * 0.45, hock[2] - hock[3] * 0.5], [hock[3] * 0.56, hock[3] * 1.25, hock[3] * 0.62], { turn: [-0.2, 0, 0], k: 3 * u }));
    body.push(ellipsoid(`leg_B${name}`, [s * gaskin[0], gaskin[1] + gaskin[3] * 0.4, gaskin[2] - gaskin[3] * 0.1], [gaskin[3] * 0.82, gaskin[3] * 1.7, gaskin[3] * 1.12], { turn: [0.5, 0, 0], k: 3 * u }));
    for (const [tag, f] of [[`leg_F${name}`, fetlock], [`leg_B${name}`, pastern]]) {
      body.push(ellipsoid(tag, [s * f[0], f[1], f[2] - f[3] * 0.18], [f[3] * 1.0, f[3] * 0.92, f[3] * 1.08], { k: 1.2 * u }));
    }
  }
  if (bull) {
    body.push(ellipsoid('trunk', [0, 1.29, 0.47], [0.115, 0.135, 0.25], { turn: [0.12, 0, 0], k: 0.09 }));
    body.push(ellipsoid('trunk', [0, 0.69, 0.68], [0.055, 0.19, 0.18], { turn: [0.35, 0, 0], k: 0.06 }));
    body.push(ellipsoid('neck', [0, 0.775, 0.855], [0.034, 0.2, 0.14], { turn: [0.5, 0, 0], k: 0.05 }));
    body.push(ellipsoid('neck', [-0.012, 0.915, 0.98], [0.03, 0.15, 0.09], { turn: [0.55, 0, 0], k: 0.045 }));
  } else {
    // The breastbone stands out in front of the legs.
    const f = spec.fore[1];
    body.push(ellipsoid('trunk', [0, f[1] + 0.055 * scale, f[2] + 0.055 * scale], [0.055 * scale, 0.06 * scale, 0.062 * scale], { k: 4.5 * u }));
  }

  // Tail.
  if (spec.kind === 'lamb' || spec.kind === 'ram') {
    // The alyah: two broad lobes of fat that hang over the hocks, with a thin tip between them.
    const f = spec.kind === 'ram' ? 1.36 : 1;
    const [ty, tz] = [spec.trunk[1][0], spec.trunk[1][1]];
    body.push(ellipsoid('tail', [0, ty - 0.012 * f, tz - 0.03 * f], [0.1 * f, 0.07 * f, 0.052 * f], { k: 0.035 * f }));
    for (const s of SIDES) {
      body.push(ellipsoid('tail', [s * 0.058 * f, ty - 0.082 * f, tz - 0.056 * f], [0.068 * f, 0.1 * f, 0.05 * f], { turn: [0.06, 0, s * -0.1], k: 0.01 * f }));
      body.push(ellipsoid('tail', [s * 0.045 * f, ty - 0.155 * f, tz - 0.058 * f], [0.052 * f, 0.05 * f, 0.042 * f], { k: 0.016 * f }));
    }
    body.push(tube('tail', [[0, ty - 0.16 * f, tz - 0.075 * f, 0.02 * f], [0.004, ty - 0.215 * f, tz - 0.085 * f, 0.017 * f], [0.01, ty - 0.25 * f, tz - 0.07 * f, 0.011 * f]], { rows: 12, cols: 14, k: 0.02 * f }));
  } else if (goat) {
    body.push(tube('tail', [[0, 0.742, -0.52, 0.034, 0.03], [0, 0.785, -0.568, 0.034, 0.024], [0, 0.803, -0.605, 0.031, 0.019], [0, 0.798, -0.645, 0.012, 0.007]], { rows: 20, cols: 16, k: 0.03 }));
  } else {
    body.push(tube('tail', [[0, 1.2, -1.02, 0.042], [0, 1.14, -1.1, 0.034], [0.01, 0.9, -1.115, 0.023], [0.018, 0.62, -1.09, 0.017]], { rows: 44, cols: 14, k: 0.05 }));
    // The switch: a lock of long hair.
    body.push(tube('tail', [[0.018, 0.64, -1.092, 0.02], [0.02, 0.54, -1.09, 0.041], [0.018, 0.43, -1.085, 0.036], [0.014, 0.34, -1.08, 0.009]], { rows: 30, cols: 24, k: 0.02, ridge: (t, a) => 1 + 0.13 * Math.sin(a * 7 + t * 3) * Math.min(1, t * 3) }));
  }

  // Head. The skull is that of `sculptBeastGeometries`, except for the ram, whose face is longer and arched.
  const local = (tag, centre, radii, options = {}) => ellipsoid(tag, centre, radii, { ...options, matrix: head });
  if (geometry.face) body.push(shell('face', geometry.face.positions, geometry.face.faces, 2.4 * u));
  body.push(local('face', [0, -w0 * 0.5, length * 0.05], [w0 * 0.86, w0 * 0.85, w0 * 0.82], { k: 3 * u }));
  for (const s of SIDES) {
    // Cheek, the bone below the eye, and the upper lip.
    body.push(local('face', [s * w0 * 0.42, -w0 * 1.05, length * 0.3], [w0 * 0.44, w0 * 0.66, length * 0.2], { turn: [0.25, 0, 0], k: 2.2 * u }));
    body.push(local('face', [s * wideAt(0.42) * 0.72, -w0 * 0.55 + deepAt(0.42) * 0.12, length * 0.43], [w0 * 0.22, w0 * 0.16, length * 0.14], { k: 1.8 * u }));
    body.push(local('face', [s * wideAt(0.9) * 0.5, -w0 * 0.55 - deepAt(0.9) * 0.05, length * 0.9], [wideAt(0.9) * 0.55, deepAt(0.9) * 0.62, length * 0.085], { k: 1.2 * u }));
  }
  if (goat || spec.kind === 'ram') body.push(local('face', [0, -w0 * 0.55 + deepAt(0.55) * 0.62, length * 0.52], [wideAt(0.55) * 0.52, deepAt(0.55) * 0.5, length * 0.24], { turn: [0.05, 0, 0], k: 2 * u }));

  const eyes = [];
  const horns = geometry.horns.map((part) => shell(part.tag, part.positions, part.faces));
  for (const s of SIDES) {
    const t = 0.36;
    const r = w0 * (bull ? 0.17 : 0.185);
    const centre = [s * wideAt(t) * (bull ? 0.93 : 0.95), -w0 * 0.55 + deepAt(t) * 0.42, t * length];
    eyes.push({ side: s, centre: v3(...centre).applyMatrix4(head).toArray(), radius: r });
    horns.push(local('eye', centre, [r * 0.86, r, r * 1.12], { lat: 40, lon: 56 }));
    for (const lid of SIDES) {
      const line = [[0.93, 0, -1.7], [1.0, 0.72, -0.95], [1.0, 1.02, 0.05], [1.0, 0.7, 0.95], [0.93, -0.12, 1.75]].map(([out, y, z]) => {
        const p = v3(centre[0] + s * r * (out * 0.62 - 0.12), centre[1] + lid * y * r * (lid > 0 ? 0.98 : 0.9), centre[2] + z * r).applyMatrix4(head);
        return [p.x, p.y, p.z, r * (lid > 0 ? 0.36 : 0.28)];
      });
      body.push(tube('lid', line, { rows: 20, cols: 12 }));
    }
    const { along, length: long, width, thick } = spec.ear;
    body.push(leaf(`ear_${sideName(s)}`, [s * w0 * 0.62, -w0 * 0.42, length * 0.04], [s * along[0], along[1], along[2]], [s * 0.3, goat || spec.kind === 'ram' ? 0.1 : 0.35, 1], {
      length: long, width, thick, cup: goat ? 0.45 : 0.6, curl: goat ? 0.12 : 0.05, rows: 30, cols: 20, k: 1.1 * u, matrix: head,
      profile: goat
        ? (x) => 0.42 + 0.58 * Math.sin(Math.PI * Math.min(1, 0.1 + x * 0.88)) ** 0.7 * (x > 0.93 ? Math.sqrt(Math.max(0.02, 1 - ((x - 0.93) / 0.075) ** 2)) : 1)
        : (x) => Math.max(0.06, Math.sin(Math.PI * Math.min(1, 0.14 + x * 0.84) ** 0.8) ** 0.75),
    }));
  }
  if (spec.kind === 'ram') {
    for (const s of SIDES) horns.push(ramHorn(s, head, { rows: 300, cols: 36, ribs: true }));
  }
  if (goat) {
    const chin = v3(0, -w0 * 0.55 - deepAt(0.74) * 0.62, length * 0.74).applyMatrix4(head);
    body.push(tube('beard', [[0, chin.y + 0.012, chin.z - 0.004, 0.019, 0.024], [0, chin.y - 0.04, chin.z - 0.006, 0.024, 0.029], [0, chin.y - 0.088, chin.z - 0.012, 0.018, 0.022], [0.003, chin.y - 0.132, chin.z - 0.016, 0.004, 0.005]],
      { rows: 40, cols: 28, k: 0.012, ridge: (t, a) => 1 + 0.12 * Math.sin(a * 6 + t * 2.4) * Math.min(1, t * 2.5) }));
  }

  // Bones. The neck turns about the upright axis that `HEAD_WEST` in korbanosStage.ts uses.
  const back = spec.trunk;
  const mid = back[Math.floor(back.length / 2)];
  const hipPoint = [0, spec.hind[0][1], spec.hind[0][2]];
  const neckBase = [0, lerp(spec.neck[0][0], spec.neck[1][0], 0.35), spec.bend.pivot];
  const crown = [0, spec.poll[1] - w0 * 0.75, spec.poll[2] - w0 * 0.25];
  const lips = v3(0, -w0 * 0.6, length).applyMatrix4(head).toArray();
  const bones = [
    { name: 'root', head: [0, 0, 0], tail: [0, 0.12 * scale, 0] },
    { name: 'spine', head: hipPoint, tail: [0, mid[0], mid[1]], parent: 'root' },
    { name: 'chest', head: [0, mid[0], mid[1]], tail: neckBase, parent: 'spine' },
    { name: 'neck', head: neckBase, tail: crown, parent: 'chest' },
    { name: 'head', head: crown, tail: lips, parent: 'neck' },
  ];
  for (const s of SIDES) {
    const e = [s * w0 * 0.62, -w0 * 0.42, length * 0.04];
    const d = v3(s * spec.ear.along[0], spec.ear.along[1], spec.ear.along[2]).normalize().multiplyScalar(spec.ear.length);
    bones.push({ name: `ear_${sideName(s)}`, head: v3(...e).applyMatrix4(head).toArray(), tail: v3(...e).add(d).applyMatrix4(head).toArray(), parent: 'head' });
  }
  const tailTop = bull ? [0, 1.19, -1.03] : goat ? [0, 0.745, -0.525] : [0, spec.trunk[1][0] + 0.03 * scale, spec.trunk[1][1] - 0.005];
  const tailEnd = bull ? [0.018, 0.6, -1.09] : goat ? [0, 0.812, -0.66] : [0, spec.trunk[1][0] - 0.2 * scale, spec.trunk[1][1] - 0.07 * scale];
  bones.push({ name: 'tail', head: tailTop, tail: tailEnd, parent: 'spine' });
  for (const [end, line, parent] of [['F', spec.fore, 'chest'], ['B', spec.hind, 'spine']]) {
    for (const s of SIDES) {
      const p = (i) => [s * line[i][0], line[i][1], line[i][2]];
      const id = `leg_${end}${sideName(s)}`;
      bones.push({ name: `${id}_upper`, head: p(0), tail: p(3), parent });
      bones.push({ name: `${id}_lower`, head: p(3), tail: p(5), parent: `${id}_upper` });
      bones.push({ name: `${id}_hoof`, head: p(5), tail: [p(5)[0], 0, p(5)[2] + spec.hoof * 0.5], parent: `${id}_lower` });
    }
  }
  return {
    headShare: bull ? 0.24 : 0.27, ...spec, sort: 'beast', shells: body, horns, eyes, bones,
    headInverse: head.clone().invert().elements.slice(), scale,
    faceTable: Array.from({ length: 41 }, (_, i) => [wideAt(i / 40), deepAt(i / 40)]),
  };
}

/** The arched face of the ram, built as the grid of `sculptBeastGeometries` is. */
function ramFace(spec) {
  const head = headMatrix(spec);
  const { length, w0 } = spec.face;
  const [wideAt, deepAt] = [spec.face.wide, spec.face.deep].map((p) => monotone(p.map((q) => q[0]), p.map((q) => q[1])));
  const [rows, cols] = [64, 48];
  const positions = [];
  for (let i = 0; i <= rows; i++) {
    const t = lerp(0.004, 0.996, i / rows);
    const closing = t < 0.06 ? Math.sqrt(1 - (1 - t / 0.06) ** 2) : t > 0.95 ? Math.sqrt(Math.max(0, 1 - ((t - 0.95) / 0.05) ** 2)) : 1;
    for (let j = 0; j < cols; j++) {
      const a = (j / cols) * Math.PI * 2;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const bell = (x, m, w) => Math.exp(-(((x - m) / w) ** 2));
      const k = closing * (1 + 0.16 * bell(t, 0.3, 0.07) * bell(c, 0.42, 0.3)) * (1 - 0.1 * bell(t, 0.52, 0.12) * bell(c, 0.05, 0.35))
        * (1 - 0.14 * bell(t, 0.93, 0.03) * bell(c, 0.45, 0.16)) * (1 - 0.07 * bell(c, -0.38, 0.07) * smoothstep(t, 0.68, 0.82));
      const p = v3(s * wideAt(t) * (c < 0 ? 1 - 0.3 * c * c : 1 - 0.08 * c * c) * k,
        -w0 * 0.55 + c * deepAt(t) * k + (c < 0 ? -0.1 * w0 * Math.sin(Math.PI * clamp(t * 1.6, 0, 1)) : 0), t * length).applyMatrix4(head);
      positions.push(p.x, p.y, p.z);
    }
  }
  const faces = [Array.from({ length: cols }, (_, j) => cols - 1 - j), Array.from({ length: cols }, (_, j) => rows * cols + j)];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) faces.push([i * cols + j, i * cols + ((j + 1) % cols), (i + 1) * cols + ((j + 1) % cols), (i + 1) * cols + j]);
  return { positions, faces };
}

/** The face, the hooves and the horns of a beast as the procedural model has them. */
function beastParts(spec, base) {
  const found = componentsOf(base.hide);
  const skull = found.map((part) => ({ ...part, z: rangeOf(part.positions, 2), y: rangeOf(part.positions, 1) }))
    .filter((part) => part.positions.length / 3 > 1500 && part.y[0] > spec.poll[1] * 0.55 && part.z[0] > 0.2)[0];
  if (!skull) throw new Error(`${spec.kind}: the face of the base was not found`);
  const horns = [];
  for (const part of componentsOf(base.horn)) {
    const [y0, y1] = rangeOf(part.positions, 1);
    // The soles of the procedural hooves dip into the ground. Here they are flat and stand on it.
    if (y1 < spec.poll[1] * 0.25) horns.push({ tag: 'hoof', ...part, positions: part.positions.map((x, i) => (i % 3 === 1 ? Math.max(0, x) : x)) });
    else if (part.positions.length / 3 > 300 && y1 > spec.poll[1] * 0.97 && y1 - y0 > spec.face.w0 * 0.4) horns.push({ tag: 'horn', ...part });
    else if (part.positions.length / 3 < 120) horns.push({ tag: 'nostril', ...part });
  }
  return { face: skull, horns };
}

/** The hooves of the lamb, moved and grown to stand below the legs of the ram. */
function ramHooves(parts, from, to) {
  const f = to.hoof / from.hoof;
  return parts.filter((p) => p.tag === 'hoof').map((part) => {
    const [x0, x1] = rangeOf(part.positions, 0);
    const [z0, z1] = rangeOf(part.positions, 2);
    const s = Math.sign(x0 + x1);
    const hind = z0 + z1 < 0;
    const [a, b] = [hind ? from.hind[6] : from.fore[6], hind ? to.hind[6] : to.fore[6]];
    const positions = part.positions.map((x, i) => (i % 3 === 0 ? (x - s * a[0]) * f + s * b[0] : i % 3 === 1 ? x * f : (x - a[2]) * f + b[2]));
    return { ...part, positions };
  });
}

// ---------------------------------------------------------------------------
// The two birds
// ---------------------------------------------------------------------------

/**
 * A feather: a thin closed blade along a curve. `front` is the direction its outer face looks. `s` runs from -1 to 1 across it.
 * Every feather is built twice: dense for the bake, and as a few triangles for the viewer.
 */
function plume(tag, points, front, { width, thick = 0.0011, cup = 0.22, profile = null, paint = {} }) {
  const shape = profile ?? ((u) => Math.min(1, 0.45 + u * 1.4) * (u > 0.72 ? Math.sqrt(Math.max(0.03, 1 - ((u - 0.72) / 0.285) ** 2)) : 1));
  const curve = new THREE.CatmullRomCurve3(points.map((p) => v3(...p)), false, 'centripetal');
  const length = curve.getLength();
  const F = v3(...front);
  const make = (rows, cols, shift) => {
    const positions = [];
    const along = [];
    const put = (u, a) => {
      const c = curve.getPointAt(u);
      const T = curve.getTangentAt(u);
      const N = F.clone().addScaledVector(T, -F.dot(T)).normalize();
      const W = T.clone().cross(N);
      const w = shape(u) * width;
      const [s, co] = [Math.sin(a), Math.cos(a)];
      c.addScaledVector(W, s * w).addScaledVector(N, -cup * w * s * s + co * thick * (1 - 0.6 * s * s) * (co > 0 && paint.kind !== 'shield' ? 1 + 0.5 * Math.exp(-((s / 0.09) ** 2)) : 1));
      positions.push(c.x, c.y, c.z);
      along.push(u, s, co > 0 ? 1 : -1);
      return positions.length / 3 - 1;
    };
    const rings = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: cols }, (_, j) => put(i / rows, ((j + shift) / cols) * Math.PI * 2)));
    const faces = [[...rings[0]].reverse(), [...rings.at(-1)]];
    const charts = ['b', 'b'];
    for (let i = 1; i <= rows; i++) {
      for (let j = 0; j < cols; j++) {
        faces.push([rings[i - 1][j], rings[i - 1][(j + 1) % cols], rings[i][(j + 1) % cols], rings[i][j]]);
        charts.push(Math.cos(((j + shift + 0.5) / cols) * Math.PI * 2) > 0 ? 'f' : 'b');
      }
    }
    return { ...shell(tag, positions, faces), along, charts, length, width, paint };
  };
  return { high: make(44, 28, 0.5), low: make(paint.rows ?? 6, paint.cols ?? 4, 0) };
}

/** An upright plate with a toothed upper edge: the comb. */
function combPlate(tag, z0, z1, base, height, thick) {
  const [rows, cols] = [60, 7];
  const positions = [];
  const faces = [];
  const grid = SIDES.map((s) => Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: cols + 1 }, (_, j) => {
    const t = i / rows;
    const z = lerp(z0, z1, t);
    const y = lerp(base(t) - 0.006, base(t) + height(t), j / cols);
    positions.push(s * thick * Math.sqrt(Math.max(0.04, 1 - (j / cols) ** 2)) * Math.sin(Math.PI * clamp(t, 0.06, 0.94)) ** 0.35, y, z);
    return positions.length / 3 - 1;
  })));
  for (const [k, side] of grid.entries()) {
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const f = [side[i][j], side[i + 1][j], side[i + 1][j + 1], side[i][j + 1]];
      faces.push(k ? f : f.reverse());
    }
  }
  const [a, b] = grid;
  for (let i = 0; i < rows; i++) faces.push([a[i][0], a[i + 1][0], b[i + 1][0], b[i][0]], [b[i][cols], b[i + 1][cols], a[i + 1][cols], a[i][cols]]);
  for (let j = 0; j < cols; j++) faces.push([b[0][j], b[0][j + 1], a[0][j + 1], a[0][j]], [a[rows][j], a[rows][j + 1], b[rows][j + 1], b[rows][j]]);
  return shell(tag, positions, faces);
}

function doveModel() {
  const body = [];
  const parts = [];
  const plumes = [];
  body.push(tube('trunk', [[0, 0.111, -0.118, 0.012, 0.009, 0.009], [0, 0.114, -0.075, 0.034, 0.026, 0.028], [0, 0.117, -0.024, 0.0465, 0.04, 0.045], [0, 0.123, 0.026, 0.049, 0.045, 0.053], [0, 0.136, 0.058, 0.0415, 0.042, 0.048], [0, 0.152, 0.077, 0.032, 0.036, 0.039]], { rows: 60, cols: 40, k: 0.012 }));
  body.push(tube('neck', [[0, 0.14, 0.056, 0.036, 0.036, 0.04], [0, 0.163, 0.08, 0.0285, 0.031, 0.034], [0, 0.186, 0.092, 0.0225, 0.024, 0.0255], [0, 0.206, 0.099, 0.0195, 0.02, 0.021]], { rows: 40, cols: 32, k: 0.012 }));
  body.push(ellipsoid('head', [0, 0.2125, 0.1035], [0.0192, 0.0205, 0.0235], { turn: [0.1, 0, 0], k: 0.01, lat: 24, lon: 36 }));
  body.push(ellipsoid('head', [0, 0.2105, 0.1205], [0.0095, 0.0095, 0.011], { turn: [0.15, 0, 0], k: 0.009 }));
  parts.push(tube('beak', [[0, 0.2105, 0.12, 0.0058, 0.0058], [0, 0.2098, 0.129, 0.0037, 0.0039], [0, 0.2088, 0.1375, 0.0028, 0.0031], [0, 0.206, 0.1445, 0.001, 0.0012]], { rows: 40, cols: 20 }));
  for (const s of SIDES) {
    body.push(ellipsoid('thigh', [s * 0.021, 0.083, 0.004], [0.0135, 0.026, 0.018], { turn: [-0.25, 0, 0], k: 0.012 }));
    parts.push(ellipsoid('beak', [s * 0.0026, 0.2145, 0.1275], [0.0028, 0.0024, 0.0055], { turn: [0.25, 0, 0] }));
    parts.push(ellipsoid('eye', [s * 0.0182, 0.2155, 0.1105], [0.0024, 0.0042, 0.0042], { lat: 32, lon: 48 }));
    const x = s * 0.0225;
    parts.push(tube('foot', [[x, 0.066, 0.003, 0.0044], [x, 0.036, -0.006, 0.0029], [x, 0.012, 0.0005, 0.0029], [x, 0.0055, 0.004, 0.0036]], { rows: 40, cols: 14 }));
    for (const [angle, long] of [[-0.5, 0.026], [0.02, 0.032], [0.52, 0.026], [Math.PI, 0.02]]) {
      const [dx, dz] = [Math.sin(angle * (angle > 3 ? 1 : s)), Math.cos(angle)];
      const at = (t, y) => [x + dx * long * t, y, 0.004 + dz * long * t];
      parts.push(tube('foot', [[...at(0, 0.0048), 0.0031], [...at(0.45, 0.0033), 0.0026, 0.0026, 0.003], [...at(0.8, 0.0028), 0.0024, 0.0024, 0.0026], [...at(1, 0.0014), 0.0008, 0.0009, 0.0012]], { rows: 36, cols: 14 }));
    }
    // The wing at rest: a shield of coverts, a row of greater coverts, and the flight feathers that cross over the tail.
    const out = (y) => [s * 1, y, 0.05];
    plumes.push(plume(`wing_${sideName(s)}`, [[s * 0.036, 0.142, 0.056], [s * 0.0505, 0.139, 0.024], [s * 0.0525, 0.131, -0.016], [s * 0.042, 0.124, -0.054]], out(0.5), {
      width: 0.0295, thick: 0.0042, cup: 0.3, profile: (u) => Math.max(0.12, Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.8)) ** 0.7), paint: { kind: 'shield', rows: 12, cols: 8 },
    }));
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      plumes.push(plume(`wing_${sideName(s)}`, [[s * 0.0465, lerp(0.153, 0.111, t), lerp(-0.004, 0.012, t)], [s * lerp(0.041, 0.0515, t), lerp(0.148, 0.108, t), lerp(-0.034, -0.02, t)], [s * lerp(0.03, 0.044, t), lerp(0.14, 0.107, t), lerp(-0.066, -0.054, t)]], out(lerp(0.9, -0.1, t)), {
        width: 0.0095, cup: 0.24, paint: { kind: 'covert', shade: t },
      }));
    }
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      plumes.push(plume(`wing_${sideName(s)}`, [[s * lerp(0.036, 0.049, t), lerp(0.147, 0.111, t), lerp(-0.03, -0.012, t)], [s * lerp(0.026, 0.042, t), lerp(0.137, 0.108, t), lerp(-0.074, -0.062, t)], [s * lerp(0.013, 0.024, t), lerp(0.126, 0.109, t), lerp(-0.118, -0.112, t)], [s * lerp(0.006, 0.011, t), lerp(0.12, 0.112, t), lerp(-0.142, -0.158 + 0.012 * (1 - t), t)]], out(lerp(1.2, 0.05, t)), {
        width: lerp(0.0092, 0.0078, t), cup: 0.18, paint: { kind: 'flight', shade: t },
      }));
    }
  }
  for (let i = -4; i <= 4; i++) {
    const f = i / 4;
    plumes.push(plume('tail', [[f * 0.008, 0.113 - Math.abs(f) * 0.0025, -0.084], [f * 0.021, 0.109 - Math.abs(f) * 0.0045, -0.14], [f * 0.045, 0.1 - Math.abs(f) * 0.006, -0.221 + f * f * 0.014]], [f * 0.35, 1, 0], { width: 0.0125, cup: 0.12, paint: { kind: 'tail', shade: Math.abs(f) } }));
  }
  const bones = [
    { name: 'root', head: [0, 0, 0], tail: [0, 0.03, 0] },
    { name: 'spine', head: [0, 0.1, 0.0], tail: [0, 0.136, 0.055], parent: 'root' },
    { name: 'neck', head: [0, 0.142, 0.062], tail: [0, 0.204, 0.096], parent: 'spine' },
    { name: 'head', head: [0, 0.204, 0.096], tail: [0, 0.205, 0.15], parent: 'neck' },
    ...SIDES.map((s) => ({ name: `wing_${sideName(s)}`, head: [s * 0.034, 0.142, 0.05], tail: [s * 0.03, 0.122, -0.1], parent: 'spine' })),
    { name: 'tail', head: [0, 0.113, -0.088], tail: [0, 0.1, -0.21], parent: 'spine' },
  ];
  return {
    asset: 'korban_dove_sculpt', kind: 'dove', sort: 'bird', shells: body, parts, plumes, bones, scale: 0.28,
    voxel: 0.0011, coatTris: 1250, partTris: { eye: 90, beak: 90, foot: 62 }, liteRatio: 0.7,
    vane: { spacing: 0.0062, length: 0.0125, width: 0.0046, lift: 0.0011 }, feetBone: null,
    eyes: SIDES.map((s) => ({ side: s, centre: [s * 0.0182, 0.2155, 0.1105], radius: 0.0042 })),
  };
}

function roosterModel() {
  const body = [];
  const parts = [];
  const plumes = [];
  body.push(tube('trunk', [[0, 0.298, -0.168, 0.016, 0.016, 0.016], [0, 0.284, -0.125, 0.047, 0.046, 0.052], [0, 0.265, -0.06, 0.066, 0.062, 0.074], [0, 0.257, 0.015, 0.072, 0.068, 0.082], [0, 0.268, 0.075, 0.063, 0.07, 0.076], [0, 0.294, 0.113, 0.046, 0.054, 0.06]], { rows: 60, cols: 44, k: 0.022 }));
  body.push(tube('neck', [[0, 0.285, 0.085, 0.05, 0.056, 0.06], [0, 0.335, 0.121, 0.038, 0.042, 0.045], [0, 0.386, 0.138, 0.029, 0.031, 0.032], [0, 0.43, 0.146, 0.0225, 0.0235, 0.024], [0, 0.456, 0.151, 0.0195, 0.019, 0.02]], { rows: 50, cols: 36, k: 0.022 }));
  body.push(ellipsoid('head', [0, 0.464, 0.158], [0.0185, 0.0205, 0.0275], { turn: [0.06, 0, 0], k: 0.012, lat: 24, lon: 36 }));
  parts.push(tube('beak', [[0, 0.4625, 0.174, 0.0108, 0.0098], [0, 0.4615, 0.19, 0.0072, 0.0068], [0, 0.4565, 0.204, 0.0042, 0.0042], [0, 0.449, 0.211, 0.0012, 0.0014]], { rows: 40, cols: 20 }));
  // A single comb with five points, and the wattles below the beak.
  parts.push(combPlate('comb', 0.118, 0.19, (t) => 0.476 + 0.011 * Math.sin(Math.PI * clamp(t * 0.9 + 0.1, 0, 1)), (t) => (0.012 + 0.03 * Math.sin(Math.PI * t) ** 0.7) * (0.52 + 0.48 * Math.abs(Math.sin(Math.PI * (t * 5))) ** 0.6), 0.0042));
  for (const s of SIDES) {
    parts.push(ellipsoid('comb', [s * 0.0092, 0.43, 0.176], [0.0042, 0.019, 0.0115], { turn: [0.12, s * 0.2, s * 0.08], lat: 24, lon: 30 }));
    parts.push(ellipsoid('comb', [s * 0.0165, 0.4615, 0.167], [0.0042, 0.0125, 0.0145], { lat: 20, lon: 28 }));
    parts.push(ellipsoid('lobe', [s * 0.0185, 0.449, 0.147], [0.003, 0.008, 0.0062], {}));
    parts.push(ellipsoid('eye', [s * 0.0196, 0.4675, 0.1665], [0.0028, 0.0047, 0.0047], { lat: 32, lon: 48 }));
    const x = s * 0.036;
    body.push(tube('thigh', [[x * 0.85, 0.25, -0.005, 0.038, 0.05, 0.05], [x, 0.2, 0.0, 0.031, 0.04, 0.038], [x, 0.158, -0.012, 0.0165, 0.02, 0.02], [x, 0.136, -0.018, 0.0095, 0.0105, 0.0105]], { rows: 40, cols: 28, k: 0.02 }));
    parts.push(tube('foot', [[x, 0.15, -0.015, 0.0066], [x, 0.13, -0.0195, 0.0078], [x, 0.075, -0.009, 0.0056], [x, 0.02, 0.0015, 0.0062], [x, 0.011, 0.006, 0.0074]], { rows: 70, cols: 18 }));
    parts.push(tube('foot', [[x - s * 0.003, 0.048, -0.008, 0.0042], [x - s * 0.007, 0.05, -0.017, 0.0026], [x - s * 0.009, 0.0545, -0.025, 0.0006]], { rows: 16, cols: 12 }));
    for (const [angle, long] of [[-0.55, 0.05], [0.0, 0.061], [0.5, 0.05], [Math.PI - 0.25, 0.028]]) {
      const [dx, dz] = [Math.sin(angle * s), Math.cos(angle)];
      const at = (t, y) => [x + dx * long * t, y, 0.006 + dz * long * t];
      parts.push(tube('foot', [[...at(0, 0.0095), 0.0062], [...at(0.35, 0.0064), 0.005, 0.005, 0.0056], [...at(0.75, 0.0056), 0.0045, 0.0045, 0.005], [...at(0.9, 0.0044), 0.0027, 0.0028, 0.0032], [...at(1.06, 0.0018), 0.0007, 0.0008, 0.0014]], { rows: 44, cols: 16 }));
    }
    const out = (y) => [s, y, 0.05];
    const wing = `wing_${sideName(s)}`;
    plumes.push(plume(wing, [[s * 0.056, 0.296, 0.082], [s * 0.077, 0.288, 0.036], [s * 0.081, 0.27, -0.02], [s * 0.068, 0.262, -0.07]], out(0.35), {
      width: 0.043, thick: 0.0062, cup: 0.28, profile: (u) => Math.max(0.12, Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.8)) ** 0.7), paint: { kind: 'shield', rows: 12, cols: 8 },
    }));
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      plumes.push(plume(wing, [[s * 0.075, lerp(0.298, 0.241, t), lerp(-0.006, 0.02, t)], [s * lerp(0.069, 0.081, t), lerp(0.291, 0.235, t), lerp(-0.045, -0.022, t)], [s * lerp(0.055, 0.071, t), lerp(0.281, 0.233, t), lerp(-0.088, -0.068, t)]], out(lerp(0.8, -0.15, t)), { width: 0.0135, cup: 0.24, paint: { kind: 'covert', shade: t } }));
    }
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      plumes.push(plume(wing, [[s * lerp(0.066, 0.078, t), lerp(0.291, 0.241, t), lerp(-0.035, -0.015, t)], [s * lerp(0.056, 0.071, t), lerp(0.28, 0.236, t), lerp(-0.08, -0.066, t)], [s * lerp(0.041, 0.051, t), lerp(0.268, 0.236, t), lerp(-0.126, -0.118, t)]], out(lerp(0.9, 0, t)), { width: 0.0132, cup: 0.18, paint: { kind: 'flight', shade: t } }));
    }
    // Saddle hackles fall over the root of the tail.
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      plumes.push(plume('saddle', [[s * lerp(0.012, 0.046, t), lerp(0.327, 0.302, t), lerp(-0.075, -0.07, t)], [s * lerp(0.022, 0.062, t), lerp(0.327, 0.284, t), lerp(-0.115, -0.108, t)], [s * lerp(0.034, 0.064, t), lerp(0.302, 0.247, t), lerp(-0.156, -0.143, t)]], [s * lerp(0.4, 1, t), 1, -0.2], { width: 0.0095, cup: 0.2, profile: (u) => Math.max(0.04, Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.78)) ** 0.8), paint: { kind: 'hackle', shade: t } }));
    }
    // The tail: main feathers, then the lesser and the two great sickles that arch over them.
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      plumes.push(plume('tail', [[s * 0.012, lerp(0.318, 0.288, t), -0.145], [s * lerp(0.017, 0.026, t), lerp(0.392, 0.322, t), lerp(-0.205, -0.225, t)], [s * lerp(0.014, 0.034, t), lerp(0.452, 0.346, t), lerp(-0.252, -0.302, t)]], [s, 0.25, 0.15], { width: 0.027, cup: 0.12, paint: { kind: 'tail', shade: t } }));
    }
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const [high, far] = [lerp(0.5, 0.365, t), lerp(-0.365, -0.262, t)];
      plumes.push(plume('tail', [[s * 0.016, lerp(0.325, 0.31, t), -0.14], [s * lerp(0.02, 0.036, t), lerp(high, 0.33, 0.35), lerp(-0.14, far, 0.24)], [s * lerp(0.022, 0.044, t), high, lerp(-0.14, far, 0.56)], [s * lerp(0.026, 0.05, t), high - lerp(0.045, 0.03, t), lerp(-0.14, far, 0.86)], [s * lerp(0.03, 0.053, t), high - lerp(0.15, 0.095, t), far]], [s, 0.2, 0.1], {
        width: lerp(0.0235, 0.018, t), cup: 0.16, profile: (u) => Math.max(0.04, Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.82)) ** 0.6), paint: { kind: 'sickle', shade: t, rows: i < 3 ? 13 : 10 },
      }));
    }
  }
  const bones = [
    { name: 'root', head: [0, 0, 0], tail: [0, 0.06, 0] },
    { name: 'spine', head: [0, 0.245, -0.01], tail: [0, 0.285, 0.08], parent: 'root' },
    { name: 'neck', head: [0, 0.3, 0.1], tail: [0, 0.448, 0.148], parent: 'spine' },
    { name: 'head', head: [0, 0.448, 0.148], tail: [0, 0.455, 0.208], parent: 'neck' },
    ...SIDES.map((s) => ({ name: `wing_${sideName(s)}`, head: [s * 0.054, 0.296, 0.07], tail: [s * 0.06, 0.262, -0.1], parent: 'spine' })),
    { name: 'tail', head: [0, 0.305, -0.14], tail: [0, 0.44, -0.29], parent: 'spine' },
    ...SIDES.map((s) => ({ name: `leg_${sideName(s)}`, head: [s * 0.033, 0.235, -0.002], tail: [s * 0.036, 0.011, 0.006], parent: 'root' })),
  ];
  return {
    asset: 'city_rooster_sculpt', kind: 'rooster', sort: 'bird', shells: body, parts, plumes, bones, scale: 0.62,
    voxel: 0.0017, coatTris: 1320, partTris: { eye: 80, beak: 80, comb: 92, lobe: 26, foot: 56 }, liteRatio: 0.66,
    vane: { spacing: 0.0098, length: 0.02, width: 0.0072, lift: 0.0017 }, feetBone: 'leg',
    eyes: SIDES.map((s) => ({ side: s, centre: [s * 0.0196, 0.4675, 0.1665], radius: 0.0047 })),
  };
}

// ---------------------------------------------------------------------------
// The part that runs inside Blender. It is sent as text, so it may use only its argument and the globals D, C, bpy, bulk, fs, ba.
// ---------------------------------------------------------------------------

/* global D, C, bpy, bulk, ba */
async function forgeInBlender({ model: M, dir, sizes }) {
  const started = Date.now();
  const times = {};
  const lap = (name) => { times[name] = ((Date.now() - started) / 1000).toFixed(1); console.log(`${M.kind} ${name} ${times[name]}`); };
  const TAU = Math.PI * 2;
  const mix = (a, b, t) => a + (b - a) * t;
  const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const clip = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const ramp = (x, a, b) => { const t = clip((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const get = (arr, i) => [arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]];
  const hash = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
  const noise = (x, y, z) => {
    const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    const s = (t) => t * t * (3 - 2 * t);
    const [u, v, w] = [s(x - i), s(y - j), s(z - k)];
    const at = (a, b, c) => hash(i + a, j + b, k + c);
    return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w);
  };
  const beast = M.sort === 'beast';
  const scale = M.scale;

  // ---- Scene helpers -------------------------------------------------------
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  const fresh = (name) => { const o = D.objects.new(name, D.meshes.new(name)); C.scene.collection.objects.link(o); return o; };
  /** Blender counts Z as up: (x, y, z) of the viewer is (x, -z, y) there. */
  const toBlender = (p) => { const q = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { q[i] = p[i]; q[i + 1] = -p[i + 2]; q[i + 2] = p[i + 1]; } return q; };
  const toViewer = (p) => { const q = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { q[i] = p[i]; q[i + 1] = p[i + 2]; q[i + 2] = -p[i + 1]; } return q; };
  const upload = async (name, mesh) => {
    const o = D.objects.get(name) || fresh(name);
    await bulk.mesh_upload({ object: name, positions: toBlender(mesh.pos), face_vertices: Int32Array.from(mesh.fv), face_sizes: Int32Array.from(mesh.fs), smooth: true, ...(mesh.uvs ? { uvs: mesh.uvs } : {}) });
    return o;
  };
  const read = async (name) => {
    const r = await bulk.mesh_read({ object: name, evaluated: false });
    return { pos: toViewer(r.positions), fv: Int32Array.from(r.face_vertices), fs: Int32Array.from(r.face_sizes) };
  };
  const only = (...objs) => { bpy.ops.object.select_all({ action: 'DESELECT' }); for (const o of objs) o.select_set(true); C.view_layer.objects.active = objs[0]; };
  const apply = (o, type, set) => { only(o); const m = o.modifiers.new('m', type); set(m); bpy.ops.object.modifier_apply({ modifier: 'm' }); };
  const drop = (name) => { const o = D.objects.get(name); if (o) { const d = o.type === 'MESH' ? o.data : null; D.objects.remove(o, { do_unlink: true }); if (d) D.meshes.remove(d); } };

  const joinShells = (list) => {
    const out = { pos: [], fv: [], fs: [], owner: [], faceOwner: [] };
    list.forEach((s, i) => {
      const base = out.pos.length / 3;
      for (const x of s.positions) out.pos.push(x);
      for (let k = 0; k < s.positions.length / 3; k++) out.owner.push(i);
      for (const f of s.faces) { out.fs.push(f.length); out.faceOwner.push(i); for (const v of f) out.fv.push(base + v); }
    });
    out.pos = Float32Array.from(out.pos);
    return out;
  };
  const normalsOf = (m) => {
    const n = new Float32Array(m.pos.length);
    let c = 0;
    for (let f = 0; f < m.fs.length; f++) {
      const k = m.fs[f];
      const [a, b, d, e] = [m.fv[c], m.fv[c + 1], m.fv[c + 2], m.fv[c + (k > 3 ? 3 : 2)]];
      const p = m.pos;
      const [x1, y1, z1] = [p[d * 3] - p[a * 3], p[d * 3 + 1] - p[a * 3 + 1], p[d * 3 + 2] - p[a * 3 + 2]];
      const s = k > 3 ? b : a;
      const t = k > 3 ? e : b;
      const [x2, y2, z2] = [p[t * 3] - p[s * 3], p[t * 3 + 1] - p[s * 3 + 1], p[t * 3 + 2] - p[s * 3 + 2]];
      let [nx, ny, nz] = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2];
      if (k === 3) { nx = -nx; ny = -ny; nz = -nz; }
      for (let i = 0; i < k; i++) { const v = m.fv[c + i] * 3; n[v] += nx; n[v + 1] += ny; n[v + 2] += nz; }
      c += k;
    }
    for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
    return n;
  };
  /** Neighbours of every vertex along the edges, as offsets into one list. */
  const linksOf = (m) => {
    const count = m.pos.length / 3;
    const deg = new Int32Array(count + 1);
    let c = 0;
    for (const k of m.fs) { for (let i = 0; i < k; i++) deg[m.fv[c + i] + 1] += 2; c += k; }
    for (let i = 0; i < count; i++) deg[i + 1] += deg[i];
    const at = deg.slice();
    const list = new Int32Array(deg[count]);
    c = 0;
    for (const k of m.fs) {
      for (let i = 0; i < k; i++) { const v = m.fv[c + i]; list[at[v]++] = m.fv[c + ((i + 1) % k)]; list[at[v]++] = m.fv[c + ((i + k - 1) % k)]; }
      c += k;
    }
    return { from: deg, list };
  };
  const smooth = (m, links, amount, rounds) => {
    for (let r = 0; r < rounds; r++) {
      const q = m.pos.slice();
      for (let i = 0; i < amount.length; i++) {
        if (amount[i] <= 0) continue;
        let [x, y, z] = [0, 0, 0];
        const [a, b] = [links.from[i], links.from[i + 1]];
        for (let e = a; e < b; e++) { const j = links.list[e] * 3; x += m.pos[j]; y += m.pos[j + 1]; z += m.pos[j + 2]; }
        const k = b - a || 1;
        const w = amount[i] * 0.6;
        q[i * 3] = mix(m.pos[i * 3], x / k, w); q[i * 3 + 1] = mix(m.pos[i * 3 + 1], y / k, w); q[i * 3 + 2] = mix(m.pos[i * 3 + 2], z / k, w);
      }
      m.pos = q;
    }
  };

  // ---- 1. One skin out of all shells ---------------------------------------
  const tags = [...new Set(M.shells.map((s) => s.tag))];
  const boxes = M.shells.map((s) => {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < s.positions.length; i++) { const a = i % 3; b[a] = Math.min(b[a], s.positions[i]); b[a + 3] = Math.max(b[a + 3], s.positions[i]); }
    return b;
  });
  for (let i = 0; i < M.shells.length; i++) await upload(`shell_${i}`, joinShells([M.shells[i]]));
  /** Distance from every point to every shell nearer than `reach`. */
  const toShells = async (pos, reach, visit) => {
    for (let s = 0; s < M.shells.length; s++) {
      const b = boxes[s];
      const near = [];
      for (let i = 0; i < pos.length; i += 3) if (pos[i] > b[0] - reach && pos[i] < b[3] + reach && pos[i + 1] > b[1] - reach && pos[i + 1] < b[4] + reach && pos[i + 2] > b[2] - reach && pos[i + 2] < b[5] + reach) near.push(i / 3);
      if (!near.length) continue;
      const q = new Float32Array(near.length * 3);
      near.forEach((v, i) => q.set(pos.subarray(v * 3, v * 3 + 3), i * 3));
      const { distances } = await bulk.mesh_distance({ object: `shell_${s}`, positions: toBlender(q) });
      near.forEach((v, i) => visit(v, s, distances[i]));
    }
  };
  await upload('skin', joinShells(M.shells));
  apply(D.objects.get('skin'), 'REMESH', (m) => { m.mode = 'VOXEL'; m.voxel_size = M.voxel; });
  const skin = await read('skin');
  lap('remesh');

  // Round the joints: the polynomial smooth minimum of the distances to all shells. In a sharp fold one step along the normal
  // stops short of that surface, so the points that lie near two shells take several steps.
  {
    const n = skin.pos.length / 3;
    const reach = Math.max(...M.shells.map((s) => s.k));
    const links = linksOf(skin);
    const near = new Float32Array(n);
    let active = Uint32Array.from({ length: n }, (_, v) => v);
    for (let round = 0; round < 4 && active.length; round++) {
      const m = active.length;
      const at = new Float32Array(m * 3);
      for (let i = 0; i < m; i++) at.set(skin.pos.subarray(active[i] * 3, active[i] * 3 + 3), i * 3);
      const depth = new Float32Array(m).fill(1);
      const all = M.shells.map(() => null);
      await toShells(at, reach, (i, s, d) => { if (d < reach) { (all[s] ||= new Map()).set(i, d); } });
      for (let s = 0; s < all.length; s++) {
        if (!all[s]) continue;
        const k = M.shells[s].k;
        for (const [i, d] of all[s]) {
          if (depth[i] === 1) { depth[i] = d; continue; }
          const h = Math.max(0, k - Math.abs(depth[i] - d)) / (k || 1);
          if (!round) near[active[i]] = Math.max(near[active[i]], h);
          depth[i] = Math.min(depth[i], d) - h * h * k * 0.25;
        }
      }
      const nor = normalsOf(skin);
      for (let i = 0; i < m; i++) if (depth[i] < 0) for (let c = 0; c < 3; c++) skin.pos[active[i] * 3 + c] += nor[active[i] * 3 + c] * -depth[i];
      smooth(skin, links, near.map((x) => 0.8 * clip(x * 1.6)), 3);
      if (!round) active = active.filter((v) => near[v] > 0.02);
    }
    smooth(skin, links, near.map((x) => 0.25 + 0.75 * clip(x * 1.6)), beast ? 7 : 5);
  }
  lap('fillet');

  // ---- 2. What every point of the skin belongs to --------------------------
  const nearTags = async (pos, reach) => {
    const count = pos.length / 3;
    const d = tags.map(() => new Float32Array(count).fill(9));
    await toShells(pos, reach, (v, s, x) => { const t = tags.indexOf(M.shells[s].tag); if (x < d[t][v]) d[t][v] = x; });
    return d;
  };
  const headLocal = (p) => { const e = M.headInverse; return [e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]]; };
  const bone = Object.fromEntries(M.bones.map((b) => [b.name, b]));
  const faceAxis = beast ? unit([M.headInverse[2], M.headInverse[6], M.headInverse[10]]) : [0, 0, 1];
  const nearestTag = (d, v) => { let t = 0; for (let k = 1; k < d.length; k++) if (d[k][v] < d[t][v]) t = k; return tags[t]; };
  /** The lie of the hair or of the feathers. */
  const flowAt = (tag, p) => {
    if (tag.startsWith('leg') || tag === 'thigh') return [0, -1, -0.12];
    if (tag === 'face' || tag === 'lid') return faceAxis;
    if (tag === 'beard') return [0, -1, -0.1];
    if (tag.startsWith('ear')) return unit([bone[tag].tail[0] - bone[tag].head[0], bone[tag].tail[1] - bone[tag].head[1], bone[tag].tail[2] - bone[tag].head[2]]);
    if (tag === 'tail') return M.kind === 'goat' ? [0, 0.4, -1] : [0, -1, -0.1];
    if (tag === 'neck') return beast ? unit([0, -0.75, -0.65]) : unit([0, -0.85, -0.5]);
    if (tag === 'head') return unit([0, -0.25, -1]);
    return beast ? unit([0, -0.35 - 0.3 * ramp(Math.abs(p[0]), 0.03, 0.15 * scale), -1]) : unit([0, -0.12, -1]);
  };

  /** Where wool grows: not on the face, the ears or the shanks. */
  const woolAt = (tag, p) => {
    if (!M.fleece) return 0;
    if (tag === 'trunk' || tag === 'neck' || tag === 'tail') return 1;
    if (tag.startsWith('leg')) { const knee = bone[`${tag}_lower`].head; return ramp(p[1], knee[1] * 1.12, knee[1] * 1.42); }
    if (tag === 'face') { const q = headLocal(p); return 1 - ramp(q[2] / M.face.length, 0.02, 0.13); }
    return 0;
  };
  /** Locks of wool: each cell of a jittered grid is a curl that winds round its own centre. */
  const lock = (p, n, flow, size) => {
    const [x, y, z] = [p[0] / size, p[1] / size, p[2] / size];
    const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    let [best, bx, by, bz, id] = [9, 0, 0, 0, 0];
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
      const h = hash(i + a, j + b, k + c);
      const dx = x - (i + a + 0.5 + 0.7 * (h - 0.5));
      const dy = y - (j + b + 0.5 + 0.7 * (hash(k + c, i + a, j + b) - 0.5));
      const dz = z - (k + c + 0.5 + 0.7 * (hash(j + b, k + c, i + a) - 0.5));
      const d = dx * dx + dy * dy + dz * dz;
      if (d < best) { best = d; bx = dx; by = dy; bz = dz; id = h; }
    }
    const A = unit(cross(flow, n));
    const B = cross(n, A);
    const [u, v] = [bx * A[0] + by * A[1] + bz * A[2], bx * B[0] + by * B[1] + bz * B[2]];
    const r = Math.hypot(u, v);
    const wind = 0.5 + 0.5 * Math.cos(TAU * r * 2.5 - Math.atan2(v, u) * (id > 0.5 ? 1 : -1) + id * 17);
    const dome = Math.sqrt(Math.max(0, 1 - Math.min(1, best / 0.62)));
    return { height: dome * (0.62 + 0.38 * wind), dome, wind, id };
  };
  const streak = (p, w, across, along) => {
    let h = 0;
    for (let a = 0; a < 3; a++) {
      if (w[a] < 0.03) continue;
      const f = [across, across, across];
      f[a] = along;
      h += w[a] * (0.65 * noise(p[0] * f[0] + 7, p[1] * f[1], p[2] * f[2]) + 0.35 * noise(p[0] * f[0] * 2.3, p[1] * f[1] * 2.3 + 5, p[2] * f[2] * 2.3));
    }
    return h;
  };

  // Broad clumps shape the outline, so they go in before the copy for the viewer is made.
  const skinNear = await nearTags(skin.pos, 0.05 * scale);
  lap('tags');
  {
    const d = skinNear;
    const nor = normalsOf(skin);
    const n = skin.pos.length / 3;
    for (let v = 0; v < n && beast; v++) {
      const p = get(skin.pos, v);
      const tag = nearestTag(d, v);
      const wool = woolAt(tag, p);
      let h = 0;
      if (wool > 0) h = wool * (0.0045 * scale + M.fleece.clumpDepth * (lock(p, get(nor, v), flowAt(tag, p), M.fleece.clump).dome - 0.55));
      for (let c = 0; c < 3; c++) skin.pos[v * 3 + c] += nor[v * 3 + c] * h;
    }
    if (M.fleece) { const links = linksOf(skin); smooth(skin, links, new Float32Array(n).fill(0.5), 2); }
  }
  lap('clumps');

  // ---- 3. The copy for the viewer ------------------------------------------
  await upload('low', skin);
  {
    const o = D.objects.get('low');
    const tris = skin.fs.reduce((s, k) => s + k - 2, 0);
    if (beast) {
      // Keep more triangles on the head, where people look, and on the legs, which bend. An edge of weight 0 would never collapse.
      const d = skinNear;
      const n = skin.pos.length / 3;
      const w = new Float32Array(n);
      for (let v = 0; v < n; v++) { const tag = nearestTag(d, v); w[v] = tag === 'face' || tag === 'lid' || tag.startsWith('ear') || tag === 'beard' ? 0.05 : tag.startsWith('leg') ? 0.86 : 1; }
      // The strength of that wish has no unit, so look for the one that gives the head its share. A first, even pass saves time.
      apply(o, 'DECIMATE', (m) => { m.decimate_type = 'COLLAPSE'; m.ratio = Math.min(1, 60000 / tris); m.use_collapse_triangulate = true; });
      const rough = await read('low');
      const from = new Map();
      const cell = M.voxel * 3;
      for (let v = 0; v < n; v++) { const k = [0, 1, 2].map((c) => Math.round(skin.pos[v * 3 + c] / cell)).join(); if (!from.has(k)) from.set(k, v); }
      const some = rough.pos.length / 3;
      const less = new Float32Array(some);
      for (let v = 0; v < some; v++) less[v] = w[from.get([0, 1, 2].map((c) => Math.round(rough.pos[v * 3 + c] / cell)).join()) ?? 0];
      let strength = 1e-6 * scale;
      let [soft, hard] = [0, Infinity];
      for (let round = 0; round < 7; round++) {
        if (round) await upload('low', rough);
        o.vertex_groups.clear();
        o.vertex_groups.new({ name: 'less' });
        await bulk.vertex_groups({ object: 'low', groups: [{ name: 'less', indices: Int32Array.from({ length: some }, (_, i) => i), weights: less, mode: 'REPLACE' }] });
        apply(o, 'DECIMATE', (m) => { m.decimate_type = 'COLLAPSE'; m.ratio = M.coatTris / rough.fs.length; m.vertex_group = 'less'; m.vertex_group_factor = strength; m.use_collapse_triangulate = true; });
        const small = await read('low');
        let share = 0;
        for (let i = 0; i < small.fv.length; i += 3) { const q = headLocal(get(small.pos, small.fv[i])); if (q[2] > -0.06 * M.face.length && Math.hypot(q[0], q[1] + M.face.w0 * 0.5) < M.face.w0 * 3) share++; }
        share /= small.fs.length;
        console.log(`${M.kind} head share ${share.toFixed(3)} at ${strength}`);
        if (Math.abs(share - M.headShare) < 0.035) break;
        if (share > M.headShare) hard = strength; else soft = strength;
        strength = hard === Infinity ? strength * 6 : soft === 0 ? strength / 6 : Math.sqrt(soft * hard);
      }
    } else apply(o, 'DECIMATE', (m) => { m.decimate_type = 'COLLAPSE'; m.ratio = M.coatTris / tris; m.use_collapse_triangulate = true; });
    o.vertex_groups.clear();
  }
  const low = await read('low');
  drop('low');
  lap('decimate');

  // ---- 4. The dense skin: curls, hair or feathers, and its paint -----------
  const P = {
    lamb: { crest: [0.74, 0.665, 0.53], groove: [0.34, 0.265, 0.175], bare: [0.31, 0.155, 0.075], deep: [0.15, 0.07, 0.035], pale: [0.52, 0.35, 0.22], nose: [0.085, 0.05, 0.042], inner: [0.44, 0.25, 0.18], hoof: [0.075, 0.058, 0.046], iris: [0.2, 0.1, 0.03] },
    ram: { crest: [0.66, 0.575, 0.44], groove: [0.25, 0.185, 0.115], bare: [0.2, 0.092, 0.043], deep: [0.075, 0.036, 0.02], pale: [0.42, 0.27, 0.165], nose: [0.06, 0.037, 0.032], inner: [0.36, 0.2, 0.145], hoof: [0.06, 0.046, 0.037], iris: [0.24, 0.125, 0.035] },
    bull: { base: [0.13, 0.05, 0.0235], deep: [0.042, 0.017, 0.01], pale: [0.4, 0.235, 0.135], nose: [0.026, 0.02, 0.019], inner: [0.27, 0.145, 0.1], hoof: [0.05, 0.039, 0.033], iris: [0.05, 0.02, 0.01] },
    goat: { base: [0.1, 0.05, 0.027], deep: [0.032, 0.019, 0.013], pale: [0.42, 0.3, 0.195], nose: [0.04, 0.028, 0.025], inner: [0.34, 0.2, 0.15], hoof: [0.055, 0.043, 0.035], iris: [0.27, 0.15, 0.04] },
    dove: { back: [0.3, 0.235, 0.19], breast: [0.46, 0.27, 0.225], belly: [0.62, 0.55, 0.5], head: [0.31, 0.29, 0.29], edge: [0.45, 0.265, 0.13], core: [0.085, 0.07, 0.062], flight: [0.115, 0.098, 0.088], tail: [0.135, 0.12, 0.115], tip: [0.66, 0.62, 0.58], foot: [0.36, 0.085, 0.07], beak: [0.09, 0.078, 0.072], iris: [0.5, 0.17, 0.03] },
    rooster: { hackle: [0.56, 0.2, 0.03], flame: [0.32, 0.06, 0.012], saddle: [0.42, 0.105, 0.016], shield: [0.18, 0.03, 0.012], breast: [0.024, 0.024, 0.021], sheen: [0.018, 0.05, 0.04], bay: [0.3, 0.125, 0.045], foot: [0.42, 0.265, 0.075], beak: [0.33, 0.21, 0.085], comb: [0.42, 0.022, 0.014], lobe: [0.55, 0.2, 0.15], iris: [0.45, 0.15, 0.02] },
  }[M.kind];

  const paintBeast = (tag, p, n, wool, crest, cavity) => {
    const patch = noise(p[0] * 9 / scale + 3, p[1] * 9 / scale, p[2] * 6 / scale) - 0.5;
    const q = headLocal(p);
    const t = q[2] / M.face.length;
    const w0 = M.face.w0;
    const onHead = tag === 'face' || tag === 'lid';
    let c = P.base ?? P.bare;
    let hair = 1;
    let rough = 0.84;
    if (M.kind === 'bull') {
      const dark = Math.max(0.75 * ramp(p[1], 1.12, 1.36) * ramp(p[2], 0.1, 0.45), tag === 'neck' ? 0.42 : 0, tag.startsWith('leg') ? 0.85 * (1 - ramp(p[1], 0.26, 0.6)) : 0, tag === 'tail' ? 0.95 * (1 - ramp(p[1], 0.55, 0.75)) : 0, 0.5 * ramp(-p[2], 0.75, 1.0) * ramp(p[1], 0.95, 1.1));
      c = mix3(mix3(c, P.deep, clip(dark + patch * 0.45)), P.pale, clip(0.5 * ramp(-n[1], 0.35, 0.95) * (tag === 'trunk' ? 1 : 0)));
    } else if (M.kind === 'goat') {
      const ridge = tag === 'trunk' || tag === 'neck' ? Math.exp(-((p[0] / 0.022) ** 2)) * ramp(n[1], 0.1, 0.7) : 0;
      const dark = Math.max(0.9 * ridge, tag.startsWith('leg') ? 0.75 * (1 - ramp(p[1], 0.2, 0.42)) : 0, tag === 'beard' ? 0.75 : 0, tag === 'tail' ? 0.6 : 0, tag === 'neck' ? 0.25 : 0);
      c = mix3(mix3(c, P.deep, clip(dark + patch * 0.7)), P.pale, clip(0.42 * ramp(-n[1], 0.3, 0.95) * (tag === 'trunk' ? 1 : 0)));
    } else {
      c = mix3(c, P.deep, clip(tag.startsWith('leg') ? 0.55 * (1 - ramp(p[1], 0.05 * scale, 0.16 * scale)) + patch * 0.4 : patch * 0.5));
      c = mix3(c, P.pale, tag.startsWith('leg') ? 0.35 * ramp(-n[2], 0.2, 0.9) : 0);
    }
    if (onHead) {
      const low = ramp(-q[1] / w0, 0.7, 1.5);
      const muzzle = ramp(t, 0.74, 0.86);
      const pale = M.kind === 'bull' ? muzzle * 0.8 : M.kind === 'goat' ? 0.3 * low : 0.28 * low;
      c = mix3(c, P.deep, clip((M.kind === 'bull' ? 0.4 : 0.22) + patch * 0.4) * (1 - muzzle));
      c = mix3(c, P.pale, pale);
      // Dark rims round the eyes, and the leather of the nose.
      let eye = 9;
      for (const e of M.eyes) eye = Math.min(eye, Math.hypot(p[0] - e.centre[0], p[1] - e.centre[1], p[2] - e.centre[2]) / e.radius);
      c = mix3(c, P.pale, 0.16 * ramp(eye, 3.6, 2.4) * (M.kind === 'lamb' || M.kind === 'ram' ? 0 : 1));
      c = mix3(c, P.nose, ramp(eye, 1.75, 1.35));
      const nose = ramp(t, M.kind === 'bull' ? 0.9 : 0.915, 0.965) * ramp(q[1] / w0, -1.2, -0.75);
      c = mix3(c, P.nose, nose);
      hair *= (1 - nose) * (1 - 0.5 * muzzle) * ramp(eye, 1.3, 2.4);
      rough = mix(rough, 0.74, Math.max(nose, ramp(eye, 1.8, 1.3)));
    }
    if (tag.startsWith('ear')) {
      const front = dot(n, unit([M.headInverse[2] + 0.001, M.headInverse[6], M.headInverse[10]]));
      const inside = ramp(front, 0.15, 0.6);
      const spots = ramp(noise(p[0] * 60, p[1] * 60, p[2] * 60), 0.42, 0.62);
      if (M.kind === 'goat') c = mix3(P.pale, P.base, spots * 0.75);
      c = mix3(c, P.inner, inside * 0.72);
      hair *= 1 - 0.5 * inside;
    }
    const shade = 1 - 0.34 * clip(cavity) + 0.1 * clip(-cavity);
    if (wool > 0) {
      const w = mix3(P.groove, P.crest, clip(crest * 1.12 - 0.04));
      const dust = 1 - 0.2 * ramp(-n[1], 0.2, 0.9) - 0.12 * (1 - ramp(p[1], 0.28 * scale, 0.42 * scale));
      const soft = [w[0] * dust * (1 + patch * 0.12), w[1] * dust * (1 + patch * 0.16), w[2] * dust * (1 + patch * 0.22)];
      c = mix3(c, soft, wool);
      rough = mix(rough, 0.92, wool);
      hair = mix(hair, 0.35, wool);
    }
    return { c: [c[0] * shade, c[1] * shade, c[2] * shade], rough, hair };
  };

  /** Colours of the plumage. `u` runs along a feather and `s` across it. `f` tells which feather it is. */
  const paintBird = (tag, p, u, s, f, id) => {
    const vary = 1 + (id - 0.5) * 0.24;
    const kind = f?.kind;
    let c;
    let sheen = 0;
    if (M.kind === 'dove') {
      if (kind === 'flight') c = mix3(P.flight, P.edge, 0.55 * ramp(Math.abs(s), 0.72, 1) * (1 - 0.6 * u));
      else if (kind === 'tail') c = mix3(P.tail, P.tip, ramp(u, 0.84, 0.9) * (f.shade > 0.2 ? 1 : 0.35));
      else if (kind === 'covert' || kind === 'shield' || tag.startsWith('wing')) c = mix3(P.core, P.edge, clip(ramp(Math.abs(s), 0.25, 0.75) + ramp(u, 0.7, 0.95)));
      else {
        const below = ramp(p[1], 0.112, 0.08);
        const front = ramp(p[2], 0.0, 0.06);
        c = mix3(P.back, P.breast, front * ramp(p[1], 0.185, 0.165) * ramp(p[1], 0.17, 0.13 + 0.03 * front) + front * 0.35 * ramp(p[1], 0.185, 0.165));
        c = mix3(c, P.belly, below * (1 - 0.55 * front));
        c = mix3(c, P.head, ramp(p[1], 0.178, 0.195));
        // The turtledove has a patch of black and white bars on each side of the neck.
        const patch = Math.exp(-(((p[1] - 0.174) / 0.0085) ** 2) - ((p[2] - 0.078) / 0.011) ** 2) * ramp(Math.abs(p[0]), 0.012, 0.02);
        c = mix3(c, u > 0.62 ? [0.68, 0.66, 0.64] : [0.02, 0.02, 0.022], ramp(patch, 0.42, 0.58));
        c = mix3(c, [c[0] * 1.25, c[1] * 1.2, c[2] * 1.15], ramp(u, 0.7, 1));
      }
    } else if (kind === 'sickle' || kind === 'tail') { c = mix3(P.breast, P.sheen, 0.55 + 0.45 * (1 - Math.abs(s))); sheen = 1; }
    else if (kind === 'hackle') c = mix3(mix3(P.flame, P.saddle, ramp(u, 0, 0.6)), P.breast, 0.7 * Math.exp(-((s / 0.22) ** 2)) * ramp(u, 0.25, 0.7));
    else if (kind === 'flight') c = mix3(P.bay, P.breast, 0.8 * ramp(s, -0.35, 0.3));
    else if (kind === 'covert') { c = mix3(P.sheen, P.breast, ramp(u, 0.7, 1)); sheen = 1; }
    else if (kind === 'shield' || tag.startsWith('wing')) c = mix3(P.shield, P.breast, 0.35 * (1 - u));
    else {
      const neck = ramp(p[1], 0.292 - 0.12 * ramp(p[2], 0.05, 0.14) * -0.3, 0.33);
      const top = ramp(p[1], 0.285, 0.318) * ramp(p[2], 0.06, 0.02);
      c = mix3(P.breast, P.sheen, 0.4 * id);
      c = mix3(c, mix3(P.shield, P.saddle, ramp(-p[2], 0.02, 0.1)), top);
      c = mix3(c, mix3(mix3(P.flame, P.hackle, ramp(p[1], 0.3, 0.42)), P.breast, 0.62 * Math.exp(-((s / 0.24) ** 2)) * ramp(u, 0.3, 0.7) * (1 - ramp(p[1], 0.36, 0.43))), neck);
    }
    return { c: [c[0] * vary, c[1] * vary, c[2] * vary], rough: sheen ? 0.72 : 0.84 };
  };

  const dense = skin;
  const count = dense.pos.length / 3;
  const dist = skinNear;
  let nor = normalsOf(dense);
  const colour = [];
  const look = [];
  const flows = [];
  const barbs = [];
  const put = ({ c, rough, hair }, flow, barb, vane) => {
    colour.push(c[0], c[1], c[2], 1);
    look.push(rough, hair, vane, 1);
    // In the axes of Blender, squared so that the three shares add up to one.
    flows.push(flow[0] ** 2, flow[2] ** 2, flow[1] ** 2);
    barbs.push(barb[0], barb[1], barb[2]);
  };
  if (beast) {
    const height = new Float32Array(count);
    const wools = new Float32Array(count);
    const which = new Array(count);
    for (let v = 0; v < count; v++) {
      const p = get(dense.pos, v);
      const n = get(nor, v);
      const tag = which[v] = nearestTag(dist, v);
      const flow = flowAt(tag, p);
      const wool = wools[v] = woolAt(tag, p);
      let h = 0;
      if (wool > 0) {
        const a = lock(p, n, flow, M.fleece.size);
        const b = lock([p[0] + 0.31, p[1], p[2]], n, flow, M.fleece.size * 0.52);
        height[v] = 0.74 * a.height + 0.26 * b.height;
        h = wool * M.fleece.depth * (height[v] - 0.45) * 1.6;
      }
      if (wool < 1) {
        const w = [flow[0] ** 2, flow[1] ** 2, flow[2] ** 2];
        const long = M.kind === 'goat' ? (tag === 'trunk' || tag === 'neck' || tag === 'beard' ? 0.0042 : tag.startsWith('leg') ? 0.002 * ramp(p[1], 0.3, 0.45) + 0.0004 : 0.0005) : M.kind === 'bull' ? (tag === 'tail' ? 0.004 * (1 - ramp(p[1], 0.6, 0.72)) : 0.0011) : 0.0004;
        h += (1 - wool) * long * (streak(p, w, 85 / scale ** 0.5, 9) - 0.5) * 2;
        if (M.kind === 'bull' && tag === 'face') { const q = headLocal(p); h += 0.0055 * (1 - ramp(q[2] / M.face.length, 0.1, 0.24)) * ramp(q[1], -0.05, 0.0) * (lock(p, n, flow, 0.03).height - 0.3); }
      }
      for (let c = 0; c < 3; c++) dense.pos[v * 3 + c] += n[c] * h;
    }
    lap('hair');
    nor = normalsOf(dense);
    const links = linksOf(dense);
    const bend = new Float32Array(count);
    for (let v = 0; v < count; v++) {
      let [x, y, z, l] = [0, 0, 0, 0];
      const [a, b] = [links.from[v], links.from[v + 1]];
      for (let e = a; e < b; e++) { const j = links.list[e]; const d = [dense.pos[j * 3] - dense.pos[v * 3], dense.pos[j * 3 + 1] - dense.pos[v * 3 + 1], dense.pos[j * 3 + 2] - dense.pos[v * 3 + 2]]; x += d[0]; y += d[1]; z += d[2]; l += Math.hypot(...d); }
      bend[v] = (x * nor[v * 3] + y * nor[v * 3 + 1] + z * nor[v * 3 + 2]) / (l || 1);
    }
    for (let v = 0; v < count; v++) {
      const p = get(dense.pos, v);
      const [a, b] = [links.from[v], links.from[v + 1]];
      let c = bend[v];
      for (let e = a; e < b; e++) c += bend[links.list[e]];
      put(paintBeast(which[v], p, get(nor, v), wools[v], height[v], (c / (b - a + 1)) * 6), unit(flowAt(which[v], p)), [0, 0, 0], 0);
    }
  } else {
    // Under the feathers lies plain skin. Feathers grow in rows, and the tip of each covers the root of the next.
    for (let v = 0; v < count; v++) { const tag = nearestTag(dist, v); put({ ...paintBird(tag, get(dense.pos, v), 0.1, 0.5, null, 0.4), hair: 0 }, flowAt(tag, [0, 0, 0]), [0, 0, 0], 0); }
  }
  const extra = { pos: Array.from(dense.pos), fv: Array.from(dense.fv), fs: Array.from(dense.fs) };
  if (!beast) {
    const sheet = (rows, cols, at, paint) => {
      const base = extra.pos.length / 3;
      for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const [u, s] = [i / rows, (j / cols) * 2 - 1]; extra.pos.push(...at(u, s)); paint(u, s); }
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = base + i * (cols + 1) + j; extra.fv.push(a, a + 1, a + cols + 2, a + cols + 1); extra.fs.push(4); }
    };
    /** Covers a mesh with feathers. Each one follows the surface from its root to its tip. */
    const cover = (m, n, flowOf, tagOf, f, allow) => {
      const links = linksOf(m);
      const total = m.pos.length / 3;
      const order = Array.from({ length: total }, (_, i) => i).sort((a, b) => hash(a, 3, 1) - hash(b, 3, 1));
      const cell = M.vane.spacing;
      const taken = new Map();
      for (const v of order) {
        const p = get(m.pos, v);
        const tag = tagOf(v);
        const size = allow(v, tag, p);
        if (!size) continue;
        const gap = cell * size.gap;
        const key = (d) => p.map((x, i) => Math.floor(x / cell) + d[i]).join();
        let free = true;
        for (let a = -1; a < 2 && free; a++) for (let b = -1; b < 2 && free; b++) for (let c = -1; c < 2 && free; c++) for (const q of taken.get(key([a, b, c])) ?? []) if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < gap) { free = false; break; }
        if (!free) continue;
        const home = key([0, 0, 0]);
        if (!taken.has(home)) taken.set(home, []);
        taken.get(home).push(p);
        const id = hash(v, 7, 2);
        const steps = 6;
        const long = M.vane.length * size.long;
        const spine = [];
        let at = v;
        let here = p;
        for (let i = 0; i <= steps; i++) {
          const N = get(n, at);
          const base = get(m.pos, at);
          const off = dot([here[0] - base[0], here[1] - base[1], here[2] - base[2]], N);
          here = here.map((x, c) => x - N[c] * off);
          let F = flowOf(tag, here);
          F = unit(F.map((x, c) => x - N[c] * dot(F, N)));
          spine.push({ p: here, N, W: cross(F, N) });
          here = here.map((x, c) => x + (F[c] + (id - 0.5) * 0.16 * spine[i].W[c]) * (long / steps));
          for (let moved = true; moved;) {
            moved = false;
            let d = Math.hypot(here[0] - m.pos[at * 3], here[1] - m.pos[at * 3 + 1], here[2] - m.pos[at * 3 + 2]);
            for (let e = links.from[at], stop = links.from[at + 1]; e < stop; e++) { const j = links.list[e]; const q = Math.hypot(here[0] - m.pos[j * 3], here[1] - m.pos[j * 3 + 1], here[2] - m.pos[j * 3 + 2]); if (q < d - 1e-7) { d = q; at = j; moved = true; } }
          }
        }
        const wide = M.vane.width * size.wide;
        const lift = M.vane.lift * size.lift;
        sheet(9, 8, (u, s) => {
          const k = Math.min(steps - 1, Math.floor(u * steps));
          const t = u * steps - k;
          const [a, b] = [spine[k], spine[k + 1]];
          const w = wide * (size.narrow ? Math.max(0.03, Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.74)) ** 0.9) : Math.min(1, 0.55 + u) * (u > 0.6 ? Math.sqrt(Math.max(0.01, 1 - ((u - 0.6) / 0.402) ** 2)) : 1));
          const up = 0.0002 + lift * (u ** 1.3) * (1 - 0.5 * s * s) + lift * 0.35 * Math.exp(-((s / 0.14) ** 2)) * (1 - u);
          return [0, 1, 2].map((c) => mix(a.p[c], b.p[c], t) + mix(a.W[c], b.W[c], t) * s * w + mix(a.N[c], b.N[c], t) * up);
        }, (u, s) => put({ ...paintBird(tag, p, u, s, f, id), hair: 0 }, [0, 0, 1], [u * long + Math.abs(s) * wide * 0.8, s * wide * 0.12, id * 3], 0.8));
      }
    };
    const inHand = (tag, p) => {
      if (tag === 'head') { const e = M.eyes[p[0] > 0 ? 1 : 0].centre; const r = Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) / M.eyes[0].radius; const front = p[2] - (M.kind === 'dove' ? 0.1235 : 0.178); return r < 1.35 || front > 0 || (M.kind === 'rooster' && p[1] > 0.4765) ? null : { gap: 0.52, long: 0.5, wide: 0.55, lift: 0.4 }; }
      if (tag === 'neck' && M.kind === 'rooster') return { gap: 0.72, long: 2.3, wide: 0.62, lift: 1.1, narrow: true };
      if (tag === 'neck') return { gap: 0.72, long: 0.8, wide: 0.75, lift: 0.7 };
      if (tag === 'thigh') return { gap: 0.8, long: 0.85, wide: 0.8, lift: 0.7 };
      return { gap: 1, long: 1, wide: 1, lift: 1 };
    };
    cover(dense, nor, flowAt, (v) => nearestTag(dist, v), null, (v, tag, p) => inHand(tag, p));
    for (const { high } of M.plumes) {
      const m = joinShells([high]);
      const base = extra.pos.length / 3;
      const id = hash(high.positions[0] * 900, high.positions[1] * 900, 5);
      for (const x of m.pos) extra.pos.push(x);
      for (const x of m.fv) extra.fv.push(base + x);
      for (const x of m.fs) extra.fs.push(x);
      for (let v = 0; v < m.pos.length / 3; v++) {
        const [u, s] = [high.along[v * 3], high.along[v * 3 + 1]];
        put({ ...paintBird(high.tag, get(m.pos, v), u, s, high.paint, id), hair: 0 }, [0, 0, 1], [u * high.length + Math.abs(s) * high.width * 0.9, s * high.width * 0.1, id * 5], 1);
      }
      if (high.paint.kind === 'shield') {
        const points = high.positions;
        const first = get(points, 0);
        const last = get(points, points.length / 3 - 1);
        const way = unit([last[0] - first[0], last[1] - first[1], last[2] - first[2]]);
        cover(m, normalsOf(m), () => way, () => high.tag, high.paint, (v) => (high.along[v * 3 + 2] > 0 && high.along[v * 3] < 0.9 ? { gap: 1.05, long: 1.1, wide: 1.1, lift: 0.9 } : null));
      }
    }
  }
  lap('paint');

  // ---- 5. Horns, hooves, eyes, beaks and feet -------------------------------
  const partList = M.horns ?? M.parts;
  const denseParts = joinShells(partList);
  const firstOf = partList.map((_, i) => denseParts.owner.indexOf(i));
  const partLook = { colour: [], look: [], flows: [], barbs: [] };
  const eyePaint = (p) => {
    const e = M.eyes.reduce((a, b) => (Math.hypot(p[0] - a.centre[0], p[1] - a.centre[1], p[2] - a.centre[2]) < Math.hypot(p[0] - b.centre[0], p[1] - b.centre[1], p[2] - b.centre[2]) ? a : b));
    let d = [p[0] - e.centre[0], p[1] - e.centre[1], p[2] - e.centre[2]];
    if (beast) { const i = M.headInverse; d = [i[0] * d[0] + i[4] * d[1] + i[8] * d[2], i[1] * d[0] + i[5] * d[1] + i[9] * d[2], i[2] * d[0] + i[6] * d[1] + i[10] * d[2]]; }
    const [y, z] = [d[1] / e.radius, d[2] / e.radius];
    const r = Math.hypot(y, z);
    const slot = beast && M.kind !== 'bull';
    const pupil = slot ? ramp(Math.max(Math.abs(y) / 0.2, Math.abs(z) / 0.46), 1.15, 0.85) : ramp(r, beast ? 0.5 : 0.52, beast ? 0.36 : 0.44);
    const iris = ramp(r, 0.86, 0.72);
    const ray = 0.75 + 0.5 * noise(Math.atan2(y, z) * 9, r * 3, 1);
    const c = mix3([0.03, 0.02, 0.016], [P.iris[0] * ray, P.iris[1] * ray, P.iris[2] * ray], iris * (0.4 + 0.6 * ramp(r, 0.2, 0.7)));
    return { c: mix3(c, [0.003, 0.003, 0.003], pupil), rough: 0.14, hair: 0 };
  };
  for (let v = 0; v < denseParts.pos.length / 3; v++) {
    const part = partList[denseParts.owner[v]];
    const p = get(denseParts.pos, v);
    let o;
    if (part.tag === 'eye') o = eyePaint(p);
    else if (part.tag === 'hoof') { const h = p[1] / (M.hoof * 1.3); const ring = 0.86 + 0.28 * noise(3, p[1] * 420, 1); const c = mix3(P.hoof, [P.hoof[0] * 2.1, P.hoof[1] * 1.9, P.hoof[2] * 1.7], 0.45 * ramp(h, 0.45, 1)); o = { c: c.map((x) => x * ring), rough: 0.76, hair: 0.35 }; }
    else if (part.tag === 'nostril') o = { c: [0.012, 0.008, 0.008], rough: 0.8, hair: 0 };
    else if (part.tag === 'horn') {
      const local = part.along ? part.along[(v - firstOf[denseParts.owner[v]]) * 2] : clip(Math.hypot(p[0] - M.poll[0], p[1] - M.poll[1], p[2] - M.poll[2]) / (M.kind === 'bull' ? 0.27 : 0.24));
      const grain = 0.82 + 0.36 * noise(p[0] * 90, p[1] * 260, p[2] * 90);
      const root = M.kind === 'bull' ? [0.36, 0.29, 0.2] : M.kind === 'ram' ? [0.4, 0.3, 0.185] : [0.2, 0.15, 0.1];
      const tip = M.kind === 'ram' ? [0.24, 0.17, 0.1] : [0.034, 0.026, 0.022];
      o = { c: mix3(root, tip, ramp(local, 0.3, 0.95)).map((x) => x * grain), rough: 0.74, hair: 0.45 };
    } else if (part.tag === 'comb') { const g = 0.85 + 0.3 * noise(p[0] * 900, p[1] * 900, p[2] * 900); o = { c: P.comb.map((x) => x * g), rough: 0.72, hair: 0, grain: 1 }; }
    else if (part.tag === 'lobe') o = { c: P.lobe, rough: 0.76, hair: 0 };
    else if (part.tag === 'beak') o = { c: mix3(P.beak, P.beak.map((x) => x * 0.55), ramp(p[2], part.positions[2], M.kind === 'dove' ? 0.152 : 0.21)), rough: 0.72, hair: 0.2 };
    else { // Scales on the shanks and the toes, and dark nails.
      const scute = Math.abs(((p[1] > (M.kind === 'dove' ? 0.009 : 0.016) ? p[1] : Math.hypot(p[0], p[2])) / (M.kind === 'dove' ? 0.0026 : 0.0042)) % 1);
      const groove = ramp(Math.abs(scute - 0.5), 0.34, 0.5);
      o = { c: P.foot.map((x) => x * (1 - 0.45 * groove)), rough: 0.76, hair: 0 };
    }
    partLook.colour.push(...o.c, 1);
    partLook.look.push(o.rough, o.hair, 0, 1);
    partLook.flows.push(0.1, 0.1, 0.8);
    partLook.barbs.push(0, 0, 0);
  }

  // A copy of every part with its own number of triangles.
  const lowParts = { pos: [], fv: [], fs: [], tag: [], tilt: [] };
  {
    const budget = M.partTris ?? { eye: 150, hoof: 96, nostril: 36, horn: Math.floor((M.hornTris - 300 - 36 * partList.filter((p) => p.tag === 'nostril').length - 96 * partList.filter((p) => p.tag === 'hoof').length) / Math.max(1, partList.filter((p) => p.tag === 'horn').length)) };
    for (const part of partList) {
      const one = joinShells([part]);
      const tris = one.fs.reduce((s, k) => s + k - 2, 0);
      const wanted = budget[part.tag];
      const o = await upload('part', one);
      if (tris > wanted) apply(o, 'DECIMATE', (m) => { m.decimate_type = 'COLLAPSE'; m.ratio = wanted / tris; m.use_collapse_triangulate = true; });
      const small = await read('part');
      const base = lowParts.pos.length / 3;
      const whole = lowParts.tag.length;
      for (const x of small.pos) lowParts.pos.push(x);
      for (const x of small.fv) lowParts.fv.push(base + x);
      for (const x of small.fs) { lowParts.fs.push(x); lowParts.tag.push({ tag: part.tag, id: partList.indexOf(part) }); }
      if (part.along) {
        // Coils of a horn are cut along two lines and in three lengths, so that they can lie flat.
        for (let f = 0, c = 0; f < small.fs.length; c += small.fs[f], f++) {
          const m = [0, 1, 2].map((a) => (small.pos[small.fv[c] * 3 + a] + small.pos[small.fv[c + 1] * 3 + a] + small.pos[small.fv[c + 2] * 3 + a]) / 3);
          let [best, at] = [9, 0];
          for (let v = 0; v < part.positions.length / 3; v++) { const d = (part.positions[v * 3] - m[0]) ** 2 + (part.positions[v * 3 + 1] - m[1]) ** 2 + (part.positions[v * 3 + 2] - m[2]) ** 2; if (d < best) { best = d; at = v; } }
          lowParts.tag[whole + f].chart = `${part.along[at * 2 + 1] < Math.PI ? 'a' : 'b'}${Math.min(2, Math.floor(part.along[at * 2] * 3))}`;
        }
      }
      drop('part');
    }
    lowParts.pos = Float32Array.from(lowParts.pos);
  }
  lap('parts');

  // ---- 6. One flat layout for everything ------------------------------------
  const lowNear = await nearTags(low.pos, 0.2 * scale);
  const lowTag = Array.from({ length: low.pos.length / 3 }, (_, v) => nearestTag(lowNear, v));
  const lowNor = normalsOf(low);
  const whole = { pos: Array.from(low.pos), fv: Array.from(low.fv), fs: Array.from(low.fs) };
  const charts = [];
  const zoom = [];
  {
    let c = 0;
    const centreX = (tag, y) => {
      const [a, b, d] = [bone[`${tag}_upper`].head, bone[`${tag}_lower`].head, bone[`${tag}_hoof`].head];
      return y > b[1] ? mix(b[0], a[0], clip((y - b[1]) / (a[1] - b[1]))) : mix(d[0], b[0], clip((y - d[1]) / (b[1] - d[1])));
    };
    for (let f = 0; f < low.fs.length; f++) {
      const vs = [low.fv[c], low.fv[c + 1], low.fv[c + 2]];
      const p = [0, 1, 2].map((a) => (low.pos[vs[0] * 3 + a] + low.pos[vs[1] * 3 + a] + low.pos[vs[2] * 3 + a]) / 3);
      const n = [0, 1, 2].map((a) => lowNor[vs[0] * 3 + a] + lowNor[vs[1] * 3 + a] + lowNor[vs[2] * 3 + a]);
      const names = vs.map((v) => lowTag[v]);
      let tag = names[0] === names[1] || names[0] === names[2] ? names[0] : names[1];
      if (tag === 'lid') tag = 'face';
      let key = `${tag === 'neck' || (tag === 'head' && !beast) || tag === 'thigh' ? 'trunk' : tag}`;
      if (tag.startsWith('leg')) key += (p[0] - centreX(tag, p[1])) * (tag.endsWith('L') ? 1 : -1) > 0 ? ':out' : ':in';
      else if (tag.startsWith('ear')) key += dot(n, [M.headInverse[2], M.headInverse[6], M.headInverse[10]]) > 0 ? ':in' : ':out';
      else if (tag === 'face' || tag === 'beard') key = headLocal(p)[0] > 0 ? 'face:L' : 'face:R';
      else if (tag === 'tail' && M.fleece) key += n[2] < 0 ? ':back' : ':under';
      else key += p[0] > 0 ? ':L' : ':R';
      charts.push(key);
      c += low.fs[f];
    }
    // Tidy the borders: a face takes the name that most of its neighbours have, and small scraps join what surrounds them.
    const edge = new Map();
    c = 0;
    for (let f = 0; f < low.fs.length; f++) { for (let i = 0; i < low.fs[f]; i++) { const [a, b] = [low.fv[c + i], low.fv[c + ((i + 1) % low.fs[f])]]; const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (!edge.has(k)) edge.set(k, []); edge.get(k).push(f); } c += low.fs[f]; }
    const beside = low.fs.reduce((list) => (list.push([]), list), []);
    for (const fs2 of edge.values()) if (fs2.length === 2) { beside[fs2[0]].push(fs2[1]); beside[fs2[1]].push(fs2[0]); }
    for (let r = 0; r < 5; r++) for (let f = 0; f < beside.length; f++) { const n = beside[f].map((g) => charts[g]); if (n.length === 3 && n.filter((x) => x === charts[f]).length < 2) { const pick = n.find((x) => n.filter((y) => y === x).length > 1); if (pick) charts[f] = pick; } }
    for (let r = 0; r < 3; r++) {
      const seen = new Uint8Array(beside.length);
      for (let f = 0; f < beside.length; f++) {
        if (seen[f]) continue;
        const group = [f];
        const rim = {};
        seen[f] = 1;
        for (let i = 0; i < group.length; i++) for (const g of beside[group[i]]) { if (charts[g] === charts[f]) { if (!seen[g]) { seen[g] = 1; group.push(g); } } else rim[charts[g]] = (rim[charts[g]] ?? 0) + 1; }
        const best = Object.entries(rim).sort((a, b) => b[1] - a[1])[0];
        if (group.length < 40 && best) for (const g of group) charts[g] = best[0];
      }
    }
    for (const key of charts) zoom.push(key.startsWith('face') ? 1.75 : key.startsWith('ear') ? 1.15 : key.endsWith(':in') || key.endsWith(':under') ? 0.8 : key.startsWith('trunk') && !beast ? 1.15 : 1);
  }
  const coatFaces = { count: low.fs.length };
  const plumeOwner = [];
  for (const [i, { low: blade }] of (M.plumes ?? []).entries()) {
    const base = whole.pos.length / 3;
    for (const x of blade.positions) whole.pos.push(x);
    for (let v = 0; v < blade.positions.length / 3; v++) plumeOwner.push(blade.tag);
    blade.faces.forEach((f, k) => { whole.fs.push(f.length); for (const v of f) whole.fv.push(base + v); charts.push(`plume${i}${blade.charts[k]}`); zoom.push(blade.charts[k] === 'f' ? 1.1 : 0.45); coatFaces.count++; });
  }
  const coatVerts = whole.pos.length / 3;
  {
    const nrm = normalsOf(lowParts);
    let c = 0;
    for (let f = 0; f < lowParts.fs.length; f++) {
      const { tag, id, chart } = lowParts.tag[f];
      const n = [0, 1, 2].map((a) => nrm[lowParts.fv[c] * 3 + a] + nrm[lowParts.fv[c + 1] * 3 + a] + nrm[lowParts.fv[c + 2] * 3 + a]);
      const a = Math.abs(n[0]) > Math.abs(n[1]) && Math.abs(n[0]) > Math.abs(n[2]) ? 0 : Math.abs(n[1]) > Math.abs(n[2]) ? 1 : 2;
      charts.push(`part${id}${chart ?? (tag === 'foot' || tag === 'beak' || tag === 'eye' || tag === 'comb' || tag === 'lobe' ? (n[0] > 0 ? 'l' : 'r') : `${a}${n[a] > 0}`)}`);
      zoom.push(tag === 'eye' ? (beast ? 2.6 : 3) : tag === 'horn' ? 1.25 : tag === 'nostril' ? 0.8 : tag === 'comb' || tag === 'beak' ? 1.5 : 1.1);
      c += lowParts.fs[f];
      whole.fs.push(lowParts.fs[f]);
    }
    for (const x of lowParts.pos) whole.pos.push(x);
    for (const x of lowParts.fv) whole.fv.push(coatVerts + x);
  }
  whole.pos = Float32Array.from(whole.pos);
  const flat = await upload('whole', whole);
  let uv;
  {
    const me = flat.data;
    if (!me.uv_layers.length) me.uv_layers.new({ name: 'UVMap' });
    const owner = new Map();
    let c = 0;
    for (let f = 0; f < whole.fs.length; f++) { for (let i = 0; i < whole.fs[f]; i++) { const [a, b] = [whole.fv[c + i], whole.fv[c + ((i + 1) % whole.fs[f])]]; const k = a < b ? a * 1e6 + b : b * 1e6 + a; owner.set(k, owner.has(k) ? (owner.get(k) === charts[f] ? charts[f] : '') : charts[f]); } c += whole.fs[f]; }
    const ends = new Int32Array(me.edges.length * 2);
    me.edges.foreach_get('vertices', ends);
    const seams = new Array(me.edges.length);
    for (let e = 0; e < seams.length; e++) { const [a, b] = [ends[e * 2], ends[e * 2 + 1]]; seams[e] = owner.get(a < b ? a * 1e6 + b : b * 1e6 + a) === ''; }
    me.edges.foreach_set('use_seam', seams);
    only(flat);
    bpy.ops.object.mode_set({ mode: 'EDIT' });
    bpy.ops.mesh.select_all({ action: 'SELECT' });
    bpy.ops.uv.unwrap({ method: 'ANGLE_BASED', margin: 0.001 });
    bpy.ops.uv.select_all({ action: 'SELECT' });
    bpy.ops.uv.average_islands_scale();
    bpy.ops.object.mode_set({ mode: 'OBJECT' });
    uv = new Float32Array(whole.fv.length * 2);
    me.uv_layers.active.uv.foreach_get('vector', uv);
    c = 0;
    // A scale about the origin is enough, since the islands are packed afterwards.
    for (let f = 0; f < whole.fs.length; f++) { for (let i = 0; i < whole.fs[f]; i++) { uv[(c + i) * 2] *= zoom[f]; uv[(c + i) * 2 + 1] *= zoom[f]; } c += whole.fs[f]; }
    me.uv_layers.active.uv.foreach_set('vector', uv);
    bpy.ops.object.mode_set({ mode: 'EDIT' });
    bpy.ops.mesh.select_all({ action: 'SELECT' });
    bpy.ops.uv.select_all({ action: 'SELECT' });
    bpy.ops.uv.pack_islands({ rotate: true, margin: 0.0035, margin_method: 'FRACTION', shape_method: beast ? 'CONCAVE' : 'AABB' });
    bpy.ops.object.mode_set({ mode: 'OBJECT' });
    me.uv_layers.active.uv.foreach_get('vector', uv);
  }
  drop('whole');
  let area = 0;
  {
    let c = 0;
    for (const k of whole.fs) { for (let i = 2; i < k; i++) { const [a, b, d] = [c, c + i - 1, c + i]; area += Math.abs((uv[b * 2] - uv[a * 2]) * (uv[d * 2 + 1] - uv[a * 2 + 1]) - (uv[d * 2] - uv[a * 2]) * (uv[b * 2 + 1] - uv[a * 2 + 1])) / 2; } c += k; }
  }
  lap('layout');

  // ---- 7. Bake ---------------------------------------------------------------
  const coatCorners = whole.fs.slice(0, coatFaces.count).reduce((s, k) => s + k, 0);
  const names = beast ? [`${M.kind}_coat`, `${M.kind}_horns_hooves`] : [`${M.kind}_plumage`, `${M.kind}_beak_feet`];
  const coat = await upload(names[0], { pos: whole.pos.slice(0, coatVerts * 3), fv: whole.fv.slice(0, coatCorners), fs: whole.fs.slice(0, coatFaces.count), uvs: uv.slice(0, coatCorners * 2) });
  const hard = await upload(names[1], { pos: whole.pos.slice(coatVerts * 3), fv: whole.fv.slice(coatCorners).map((v) => v - coatVerts), fs: whole.fs.slice(coatFaces.count), uvs: uv.slice(coatCorners * 2) });
  if (!beast) {
    // The two faces of a feather meet in a sharp edge. Without this the corner normals would lie in the plane of the feather.
    const side = new Map();
    let c = 0;
    for (let f = 0; f < coatFaces.count; f++) { const k = whole.fs[f]; if (charts[f].startsWith('plume')) for (let i = 0; i < k; i++) { const [a, b] = [whole.fv[c + i], whole.fv[c + ((i + 1) % k)]]; const e = a < b ? a * 1e6 + b : b * 1e6 + a; side.set(e, side.has(e) && side.get(e) !== charts[f] ? '' : charts[f]); } c += k; }
    const ends = new Int32Array(coat.data.edges.length * 2);
    coat.data.edges.foreach_get('vertices', ends);
    const sharp = new Array(ends.length / 2);
    for (let e = 0; e < sharp.length; e++) { const [a, b] = [ends[e * 2], ends[e * 2 + 1]]; sharp[e] = side.get(a < b ? a * 1e6 + b : b * 1e6 + a) === ''; }
    coat.data.edges.foreach_set('use_edge_sharp', sharp);
    coat.data.update();
  }
  const highCoat = await upload('high_coat', extra);
  const highHard = await upload('high_hard', denseParts);
  const attribute = (o, name, type, field, values) => { const a = o.data.attributes.new({ name, type, domain: 'POINT' }); a.data.foreach_set(field, Float32Array.from(values)); };
  for (const [o, l] of [[highCoat, { colour, look, flows, barbs }], [highHard, partLook]]) {
    attribute(o, 'Paint', 'FLOAT_COLOR', 'color', l.colour);
    attribute(o, 'Look', 'FLOAT_COLOR', 'color', l.look);
    attribute(o, 'Flow', 'FLOAT_VECTOR', 'vector', l.flows);
    attribute(o, 'Barb', 'FLOAT_VECTOR', 'vector', l.barbs);
  }
  const paint = D.materials.new('paint');
  {
    paint.use_nodes = true;
    const nt = paint.node_tree;
    const node = (type, set = {}, inputs = {}) => { const n = nt.nodes.new(type); Object.assign(n, set); for (const [k, x] of Object.entries(inputs)) { const socket = /^\d+$/.test(k) ? n.inputs[Number(k)] : n.inputs.get(k); if (x && x.links !== undefined) nt.links.new(x, socket); else socket.default_value = x; } return n; };
    const maths = (operation, a, b, c) => node('ShaderNodeMath', { operation }, { 0: a, 1: b, ...(c === undefined ? {} : { 2: c }) }).outputs.get('Value');
    const attr = (name) => node('ShaderNodeAttribute', { attribute_name: name });
    const spot = node('ShaderNodeTexCoord').outputs.get('Object');
    const split = (socket) => { const n = node('ShaderNodeSeparateXYZ', {}, { Vector: socket }); return [0, 1, 2].map((i) => n.outputs[i]); };
    const flow = split(attr('Flow').outputs.get('Vector'));
    const seen = node('ShaderNodeSeparateColor', {}, { Color: attr('Look').outputs.get('Color') });
    const [rough, hairy, vane] = [0, 1, 2].map((i) => seen.outputs[i]);
    const fine = 620 / Math.sqrt(Math.max(1, scale));
    let hair = null;
    for (let a = 0; a < 3; a++) {
      const s = [fine, fine, fine];
      s[a] = fine / 13;
      const v = node('ShaderNodeVectorMath', { operation: 'MULTIPLY' }, { 0: spot, 1: s }).outputs.get('Vector');
      const x = node('ShaderNodeTexNoise', {}, { Vector: v, Scale: 1, Detail: 3, Roughness: 0.6 }).outputs[0];
      hair = hair ? maths('MULTIPLY_ADD', x, flow[a], hair) : maths('MULTIPLY', x, flow[a]);
    }
    const lines = node('ShaderNodeVectorMath', { operation: 'MULTIPLY' }, { 0: attr('Barb').outputs.get('Vector'), 1: [M.kind === 'dove' ? 2100 : 1500, 900, 40] }).outputs.get('Vector');
    const barb = node('ShaderNodeTexNoise', {}, { Vector: lines, Scale: 1, Detail: 2, Roughness: 0.5 }).outputs[0];
    const height = maths('MULTIPLY_ADD', barb, maths('MULTIPLY', vane, M.kind === 'dove' ? 0.00022 : 0.0004), maths('MULTIPLY', maths('MULTIPLY', hair, hairy), 0.0011 * Math.sqrt(scale)));
    const bump = node('ShaderNodeBump', {}, { Height: height, Distance: 1, Strength: 0.62 });
    const streaks = maths('MULTIPLY_ADD', maths('SUBTRACT', hair, 0.5), maths('MULTIPLY', hairy, 1.15), maths('MULTIPLY_ADD', maths('SUBTRACT', barb, 0.5), maths('MULTIPLY', vane, 0.55), 1));
    const tone = node('ShaderNodeVectorMath', { operation: 'SCALE' }, { 0: attr('Paint').outputs.get('Color'), Scale: streaks }).outputs.get('Vector');
    const surface = nt.nodes.get('Principled BSDF');
    surface.inputs.get('Metallic').default_value = 0;
    nt.links.new(tone, surface.inputs.get('Base Color'));
    nt.links.new(rough, surface.inputs.get('Roughness'));
    nt.links.new(bump.outputs.get('Normal'), surface.inputs.get('Normal'));
  }
  for (const o of [highCoat, highHard]) o.data.materials.append(paint);

  // Nothing else may stand in the scene, or it would throw its shade into the occlusion.
  const keep = new Set([names[0], names[1], 'high_coat', 'high_hard']);
  for (const o of Array.from(D.objects)) if (!keep.has(o.name)) drop(o.name);
  const scene = C.scene;
  scene.render.engine = 'CYCLES';
  scene.cycles.device = 'CPU';
  scene.cycles.use_denoising = false;
  scene.cycles.use_adaptive_sampling = false;
  scene.render.bake.use_pass_direct = false;
  scene.render.bake.use_pass_indirect = false;
  scene.render.bake.use_pass_color = true;
  if (!scene.world) scene.world = D.worlds.new('World');
  scene.world.light_settings.distance = 0.22 * scale;
  const images = {};
  for (const [name, size, srgb] of [['albedo', sizes.colour, true], ['normal', sizes.colour, false], ['rough', sizes.orm, false], ['ao', sizes.orm, false]]) {
    const img = D.images.new(`${M.kind}_${name}`, { width: size, height: size, alpha: false, float_buffer: false });
    img.colorspace_settings.name = srgb ? 'sRGB' : 'Non-Color';
    images[name] = img;
  }
  const targets = names.map((name) => {
    const mat = D.materials.new(name);
    mat.use_nodes = true;
    const n = mat.node_tree.nodes.new('ShaderNodeTexImage');
    n.name = 'target';
    for (const x of Array.from(mat.node_tree.nodes)) x.select = false;
    n.select = true;
    mat.node_tree.nodes.active = n;
    D.objects.get(name).data.materials.append(mat);
    return mat;
  });
  const cage = M.fleece ? 0.011 * scale : beast ? 0.0065 * scale : M.vane.lift * 2.4;
  const bake = (type, img, samples, more = {}) => {
    scene.cycles.samples = samples;
    [[coat, highCoat, hard], [hard, highHard, coat]].forEach(([lowObject, source, other], i) => {
      targets.forEach((m) => { m.node_tree.nodes.get('target').image = img; });
      other.hide_render = true;
      lowObject.hide_render = false;
      only(lowObject, source);
      bpy.ops.object.bake({ type, use_selected_to_active: true, cage_extrusion: i ? (beast ? 0.003 * scale : 0.0012) : cage, max_ray_distance: i ? (beast ? 0.012 * scale : 0.004) : cage * 2.6, margin: Math.round(img.size[0] / 170), margin_type: 'EXTEND', use_clear: i === 0, ...more });
      other.hide_render = false;
    });
  };
  bake('DIFFUSE', images.albedo, 4);
  lap('albedo');
  bake('NORMAL', images.normal, 4);
  lap('normal');
  bake('ROUGHNESS', images.rough, 2);
  bake('AO', images.ao, 24);
  lap('ao');
  for (const [name, img] of Object.entries(images)) await ba.image.save({ image: img.name, path: `${dir}/${M.kind}_${name}.png`, raw: true, bit_depth: 8 });

  // ---- 8. Bones and weights ---------------------------------------------------
  const boneNames = M.bones.map((b) => b.name);
  const index = Object.fromEntries(boneNames.map((n, i) => [n, i]));
  const along = (p, b) => { const d = [b.tail[0] - b.head[0], b.tail[1] - b.head[1], b.tail[2] - b.head[2]]; return dot([p[0] - b.head[0], p[1] - b.head[1], p[2] - b.head[2]], d) / dot(d, d); };
  const total = whole.pos.length / 3;
  const weights = Array.from({ length: total }, () => new Float32Array(boneNames.length));
  const give = (w, name, x) => { w[index[name]] += x; };
  const trunkSplit = (w, p, x) => {
    const mid = bone.chest.head[2];
    const c = ramp(p[2], mid - 0.2 * scale, mid + 0.17 * scale);
    give(w, 'chest', x * c);
    give(w, 'spine', x * (1 - c));
  };
  const reachOf = (tag) => (tag.startsWith('ear') ? 0.004 : tag === 'face' || tag === 'lid' || tag === 'beard' ? 0.011 : tag === 'tail' ? 0.015 : 0.02) * scale;
  const members = (near, v) => {
    const list = tags.map((tag, t) => ({ tag, x: Math.exp(-near[t][v] / reachOf(tag)) }));
    const sum = list.reduce((s, m) => s + m.x, 0) || 1;
    return list.filter((m) => m.x / sum > 0.004).map((m) => ({ tag: m.tag, x: m.x / sum }));
  };
  for (let v = 0; v < low.pos.length / 3; v++) {
    const p = get(whole.pos, v);
    const w = weights[v];
    for (const { tag, x } of members(lowNear, v)) {
      if (!beast) {
        if (tag === 'thigh') {
          const low2 = M.feetBone ? ramp(p[1], bone.leg_L.head[1] + 0.012, bone.leg_L.head[1] - 0.06) : ramp(p[1], 0.095, 0.062);
          give(w, M.feetBone ? `leg_${p[0] > 0 ? 'L' : 'R'}` : 'root', x * low2);
          give(w, 'spine', x * (1 - low2));
        } else if (tag === 'neck' || tag === 'head') {
          const t = along(p, bone.neck);
          const h = tag === 'head' ? ramp(t, 0.78, 1.08) : ramp(t, 0.86, 1.2);
          const n = ramp(t, -0.12, 0.42);
          give(w, 'head', x * h); give(w, 'neck', x * (1 - h) * n); give(w, 'spine', x * (1 - h) * (1 - n));
        } else { const t = ramp(-p[2], -bone.tail.head[2] - 0.05 * scale, -bone.tail.head[2] + 0.04 * scale); give(w, 'tail', x * t * 0.6); give(w, 'spine', x * (1 - t * 0.6)); }
      } else if (tag === 'neck' || tag === 'trunk') {
        const n = ramp(along(p, bone.neck), tag === 'neck' ? -0.18 : 0.02, tag === 'neck' ? 0.5 : 0.75);
        give(w, 'neck', x * n);
        trunkSplit(w, p, x * (1 - n));
      } else if (tag === 'face' || tag === 'lid' || tag === 'beard') give(w, 'head', x);
      else if (tag.startsWith('ear')) { const t = ramp(along(p, bone[tag]), 0.02, 0.34); give(w, tag, x * t); give(w, 'head', x * (1 - t)); }
      else if (tag === 'tail') { const t = ramp(along(p, bone.tail), -0.1, 0.3); give(w, 'tail', x * t); give(w, 'spine', x * (1 - t)); }
      else {
        const [up, knee, foot] = [bone[`${tag}_upper`], bone[`${tag}_lower`], bone[`${tag}_hoof`]];
        const long = up.head[1] - knee.head[1];
        const u = ramp(p[1], up.head[1] + 0.04 * long, up.head[1] - 0.5 * long);
        const bend = (tag[4] === 'F' ? M.fore : M.hind)[3][3] * 1.25;
        const l = ramp(p[1], knee.head[1] + bend, knee.head[1] - bend);
        const h = ramp(p[1], foot.head[1] + bend * 0.5, foot.head[1] - bend * 0.55);
        give(w, `${tag}_upper`, x * u * (1 - l)); give(w, `${tag}_lower`, x * u * l * (1 - h)); give(w, `${tag}_hoof`, x * u * l * h);
        if (tag[4] === 'F') give(w, 'chest', x * (1 - u)); else give(w, 'spine', x * (1 - u));
      }
    }
  }
  {
    const links = linksOf(low);
    for (let r = 0; r < 3; r++) {
      const old = weights.slice(0, low.pos.length / 3).map((w) => w.slice());
      for (let v = 0; v < old.length; v++) { const [a, b] = [links.from[v], links.from[v + 1]]; for (let k = 0; k < boneNames.length; k++) { let s = 0; for (let e = a; e < b; e++) s += old[links.list[e]][k]; weights[v][k] = mix(old[v][k], s / (b - a || 1), 0.45); } }
    }
  }
  plumeOwner.forEach((tag, i) => {
    const w = weights[low.pos.length / 3 + i];
    const p = get(whole.pos, low.pos.length / 3 + i);
    if (tag === 'saddle') { const t = 0.35 * ramp(-p[2], 0.1, 0.15); give(w, 'tail', t); give(w, 'spine', 1 - t); } else give(w, tag, 1);
  });
  {
    const owner = new Array(lowParts.pos.length / 3);
    let c = 0;
    for (let f = 0; f < lowParts.fs.length; f++) { for (let i = 0; i < lowParts.fs[f]; i++) owner[lowParts.fv[c + i]] = lowParts.tag[f].tag; c += lowParts.fs[f]; }
    owner.forEach((tag, i) => {
      const p = get(lowParts.pos, i);
      const w = weights[coatVerts + i];
      if (tag === 'hoof') give(w, `leg_${p[2] > 0 ? 'F' : 'B'}${p[0] > 0 ? 'L' : 'R'}_hoof`, 1);
      else if (tag === 'foot') give(w, M.feetBone ? `leg_${p[0] > 0 ? 'L' : 'R'}` : 'root', 1);
      else give(w, 'head', 1);
    });
  }
  const rig = D.objects.new(`${M.kind}_rig`, D.armatures.new(`${M.kind}_rig`));
  scene.collection.objects.link(rig);
  only(rig);
  bpy.ops.object.mode_set({ mode: 'EDIT' });
  for (const b of M.bones) {
    const e = rig.data.edit_bones.new(b.name);
    e.head = [b.head[0], -b.head[2], b.head[1]];
    e.tail = [b.tail[0], -b.tail[2], b.tail[1]];
    if (b.parent) e.parent = rig.data.edit_bones.get(b.parent);
  }
  bpy.ops.object.mode_set({ mode: 'OBJECT' });
  for (const [o, from] of [[coat, 0], [hard, coatVerts]]) {
    const n = o.data.vertices.length;
    const lists = boneNames.map(() => ({ i: [], w: [] }));
    for (let v = 0; v < n; v++) {
      const best = Array.from(weights[from + v], (x, k) => [k, x]).filter((e) => e[1] > 0.015).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = best.reduce((s, e) => s + e[1], 0);
      if (!(sum > 0)) throw new Error(`${M.kind}: a vertex has no bone`);
      for (const [k, x] of best) { lists[k].i.push(v); lists[k].w.push(x / sum); }
    }
    for (const name of boneNames) o.vertex_groups.new({ name });
    await bulk.vertex_groups({ object: o.name, groups: boneNames.map((name, k) => ({ name, indices: Int32Array.from(lists[k].i), weights: Float32Array.from(lists[k].w), mode: 'REPLACE' })).filter((g) => g.indices.length) });
    o.parent = rig;
    o.modifiers.new('Armature', 'ARMATURE').object = rig;
  }
  for (const m of targets) m.node_tree.nodes.remove(m.node_tree.nodes.get('target'));
  only(rig, coat, hard);
  bpy.ops.export_scene.gltf({
    filepath: `${dir}/${M.kind}.glb`, export_format: 'GLB', use_selection: true, export_yup: true, export_apply: false, export_skins: true,
    export_animations: false, export_texcoords: true, export_normals: true, export_tangents: false, export_materials: 'EXPORT', export_all_influences: false,
  });
  lap('export');
  return {
    kind: M.kind, dense: extra.pos.length / 3, coat: whole.fs.slice(0, coatFaces.count).reduce((s, k) => s + k - 2, 0), hard: lowParts.fs.reduce((s, k) => s + k - 2, 0),
    head: charts.filter((c) => c.startsWith('face')).length, charts: new Set(charts).size, filled: area.toFixed(3), times,
  };
}

/** Renders a sheet of finished masters: at rest from three sides, and in a stride. */
async function sheetInBlender({ files, dir, out, quick }) {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  const scene = C.scene;
  scene.render.engine = 'CYCLES';
  scene.cycles.device = 'CPU';
  scene.cycles.samples = quick ? 6 : 20;
  scene.cycles.use_denoising = true;
  scene.cycles.denoiser = 'OPENIMAGEDENOISE';
  scene.view_settings.view_transform = 'AgX';
  const world = D.worlds.new('Sky');
  world.use_nodes = true;
  world.node_tree.nodes.get('Background').inputs.get('Color').default_value = [0.62, 0.72, 0.86, 1];
  world.node_tree.nodes.get('Background').inputs.get('Strength').default_value = 0.65;
  scene.world = world;
  const lamp = D.lights.new('Sun', { type: 'SUN' });
  lamp.energy = 3.6;
  lamp.color = [1, 0.94, 0.84];
  lamp.angle = 0.03;
  const sun = D.objects.new('Sun', lamp);
  sun.rotation_euler = [0.75, 0.3, 0.5];
  scene.collection.objects.link(sun);
  bpy.ops.mesh.primitive_plane_add({ size: 400 });
  const ground = C.view_layer.objects.active;
  const stone = D.materials.new('ground');
  stone.use_nodes = true;
  stone.node_tree.nodes.get('Principled BSDF').inputs.get('Base Color').default_value = [0.42, 0.36, 0.28, 1];
  stone.node_tree.nodes.get('Principled BSDF').inputs.get('Roughness').default_value = 0.95;
  ground.data.materials.append(stone);
  const views = [];
  files.forEach(({ kind, high, far }, i) => {
    for (const step of [0, 1]) {
      const x = i * 40 + step * 15;
      const before = new Set(Array.from(D.objects).map((o) => o.name));
      bpy.ops.import_scene.gltf({ filepath: `${dir}/${kind}_master.glb` });
      const added = Array.from(D.objects).filter((o) => !before.has(o.name));
      for (const o of added) if (!o.parent) o.location = [o.location[0] + x, o.location[1], o.location[2]];
      if (step) {
        const turn = (name, a, axis = 0) => { for (const rig of added) { const b = rig.type === 'ARMATURE' && rig.pose.bones.get(name); if (!b) continue; b.rotation_mode = 'XYZ'; const r = [0, 0, 0]; r[axis] = a; b.rotation_euler = r; } };
        for (const [name, a, b] of [['FL', 0.4, 0.1], ['BR', 0.35, -0.15], ['FR', -0.35, -0.5], ['BL', -0.3, 0.4]]) { turn(`leg_${name}_upper`, a); turn(`leg_${name}_lower`, b); }
        turn('neck', 0.25); turn('head', -0.2); turn('tail', 0.25);
        turn('wing_L', 0.9, 2); turn('wing_R', -0.9, 2); turn('leg_L', 0.4); turn('leg_R', -0.4);
      }
      const at = [x, 0, high];
      const eye = (a, up) => [x + Math.sin(a) * far, -Math.cos(a) * far, high + up * far];
      if (step) views.push({ label: `${kind} stride`, location: eye(1.25, 0.08), target: at, lens: 60 });
      else views.push({ label: `${kind} side`, location: eye(1.57, 0.06), target: at, lens: 60 }, { label: `${kind} 3/4`, location: eye(0.75, 0.16), target: at, lens: 60 }, { label: `${kind} back`, location: eye(2.6, 0.2), target: at, lens: 60 });
    }
  });
  await ba.render.contact_sheet({ path: out, preset: 'scene', tile_width: 560, tile_height: 460, cols: 4, views });
  return views.length;
}

// ---------------------------------------------------------------------------
// Node side
// ---------------------------------------------------------------------------

async function ba(session, args, timeout = BA_TIMEOUT_MS) {
  const { stdout } = await run(BA_BIN, ['--session', session, ...args], { env: BA_ENV, timeout, maxBuffer: 32 * 1024 * 1024 });
  return stdout.trim();
}
const inBlender = async (session, dir, name, fn, argument) => {
  // The argument travels as a file: a model has more numbers than a command line can hold.
  const file = path.join(dir, `${name}.js`);
  await fs.writeFile(file, `${fn.toString()}\nreturn await ${fn.name}(${JSON.stringify(argument, (_, x) => (typeof x === 'number' ? Math.round(x * 1e6) / 1e6 : ArrayBuffer.isView(x) ? [...x] : x))});\n`);
  return ba(session, ['script.run', '--root', dir, '--path', file, '--timeout_ms', String(BA_TIMEOUT_MS)]);
};

async function beastModels(kinds) {
  const vite = await createServer({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), server: { middlewareMode: true, watch: { ignored: () => true } }, appType: 'custom', logLevel: 'error' });
  try {
    const { buildBeastGeometryForBake } = await vite.ssrLoadModule('/src/builders/avodahSequences.ts');
    const partsOf = (spec) => {
      const base = buildBeastGeometryForBake(spec.base);
      try { return beastParts(spec, base); } finally { base.hide.dispose(); base.horn.dispose(); }
    };
    return kinds.map((kind) => {
      const spec = { lamb: LAMB, bull: BULL, goat: GOAT, ram: RAM }[kind];
      if (kind === 'ram') return beastModel(RAM, { face: ramFace(RAM), horns: ramHooves(partsOf(LAMB).horns, LAMB, RAM) });
      return beastModel(spec, partsOf(spec));
    });
  } finally {
    await vite.close();
  }
}

/** Puts the baked images into the file of Blender: one set of textures, one material for the coat and one for horn and hoof. */
async function writeMaster(model, dir) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const document = await io.read(path.join(dir, `${model.kind}.glb`));
  const at = (name) => path.join(dir, `${model.kind}_${name}.png`);
  const [ao, rough] = await Promise.all(['ao', 'rough'].map((n) => sharp(at(n)).extractChannel(0).raw().toBuffer({ resolveWithObject: true })));
  const packed = Buffer.alloc(ao.data.length * 3);
  // Below a folded wing or between two legs the bake is black, but the bones open these places to the light. So the shade has a floor.
  const floor = /dove|rooster/.test(model.kind) ? 92 : 56;
  for (let i = 0; i < ao.data.length; i++) { packed[i * 3] = floor + (ao.data[i] * (255 - floor)) / 255; packed[i * 3 + 1] = rough.data[i]; }
  const webp = { quality: 96, smartSubsample: true, effort: 5 };
  const texture = (name, image) => document.createTexture(name).setMimeType('image/webp').setURI(`${name}.webp`).setImage(image);
  const [albedo, normal, orm] = await Promise.all([
    sharp(at('albedo')).removeAlpha().webp(webp).toBuffer(),
    sharp(at('normal')).removeAlpha().webp({ nearLossless: true, quality: 60, effort: 5 }).toBuffer(),
    sharp(packed, { raw: { width: ao.info.width, height: ao.info.height, channels: 3 } }).webp(webp).toBuffer(),
  ]);
  const maps = [texture(`${model.kind}_albedo`, albedo), texture(`${model.kind}_normal`, normal), texture(`${model.kind}_orm`, orm)];
  document.createExtension(ALL_EXTENSIONS.find((e) => e.EXTENSION_NAME === 'EXT_texture_webp')).setRequired(true);
  for (const material of document.getRoot().listMaterials()) {
    const hard = /horn|beak/.test(material.getName());
    material.setDoubleSided(false).setMetallicFactor(0).setRoughnessFactor(1).setBaseColorFactor([1, 1, 1, 1])
      .setBaseColorTexture(maps[0]).setNormalTexture(maps[1]).setMetallicRoughnessTexture(maps[2]).setOcclusionTexture(maps[2])
      // The two materials must differ, or the compiler joins them and a tint for the fleece colours the horns too.
      .setNormalScale(hard ? 0.9 : 1).setOcclusionStrength(hard ? 0.8 : 0.9);
    for (const info of [material.getBaseColorTextureInfo(), material.getNormalTextureInfo(), material.getMetallicRoughnessTextureInfo(), material.getOcclusionTextureInfo()]) info?.setWrapS(TextureInfo.WrapMode.CLAMP_TO_EDGE).setWrapT(TextureInfo.WrapMode.CLAMP_TO_EDGE);
  }
  const asset = document.getRoot().getAsset();
  asset.copyright = COPYRIGHT;
  asset.generator = 'scripts/baku/author-hero-animals.mjs (Blender 5.3)';
  const glb = await io.writeBinary(document);
  await fs.writeFile(path.join(dir, `${model.kind}_master.glb`), glb);
  if (!opts.draft) await fs.writeFile(path.join(OUT_DIR, `${model.asset}.glb`), glb);
  return glb.length;
}

const ALL = ['lamb', 'bull', 'goat', 'ram', 'dove', 'rooster'];
const FRAMING = { lamb: [0.34, 2.0], bull: [0.72, 4.6], goat: [0.5, 2.9], ram: [0.5, 2.8], dove: [0.11, 0.72], rooster: [0.27, 1.35] };

async function main() {
  const wanted = opts.only ? opts.only.split(',').map((s) => s.trim()) : ALL;
  const unknown = wanted.filter((k) => !ALL.includes(k));
  if (unknown.length) throw new Error(`Unknown animal: ${unknown.join(', ')}`);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mikdash-forge-'));
  const sessions = new Set();
  try {
    const beasts = wanted.filter((k) => !['dove', 'rooster'].includes(k));
    const models = [...(beasts.length ? await beastModels(beasts) : []), ...(wanted.includes('dove') ? [doveModel()] : []), ...(wanted.includes('rooster') ? [roosterModel()] : [])];
    const queue = [...models];
    const work = async () => {
      for (let model = queue.shift(); model; model = queue.shift()) {
        const session = `forge-${model.kind}`;
        sessions.add(session);
        const out = await inBlender(session, dir, model.kind, forgeInBlender, { model: opts.draft ? { ...model, voxel: model.voxel * 1.9 } : model, dir, sizes: opts.draft ? { colour: 768, orm: 512 } : { colour: 2048, orm: 1024 } });
        const bytes = await writeMaster(model, dir);
        if (opts.keep) await fs.copyFile(path.join(dir, `${model.kind}_master.glb`), path.join(opts.keep, `${model.kind}_master.glb`));
        console.log(`${model.asset}: ${(bytes / 1048576).toFixed(2)} MB ${JSON.stringify(JSON.parse(out).result)}`);
        await ba(session, ['session.shutdown'], 30_000).then(() => sessions.delete(session));
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, Number(opts.jobs) || 1) }, work));
    if (opts.qa) {
      const out = path.resolve(opts.qa);
      await fs.mkdir(out, { recursive: true });
      sessions.add('forge-qa');
      const files = models.map((m) => ({ kind: m.kind, high: FRAMING[m.kind][0], far: FRAMING[m.kind][1] }));
      await inBlender('forge-qa', dir, 'sheet', sheetInBlender, { files, dir, out: path.join(dir, 'sheet.png'), quick: opts.draft });
      await fs.copyFile(path.join(dir, 'sheet.png'), path.join(out, `animals-${wanted.join('-')}.png`));
      console.log(`Sheet: ${path.join(out, `animals-${wanted.join('-')}.png`)}`);
    }
  } finally {
    // Never leave a Blender process or a scratch file behind.
    await Promise.all([...sessions].map((s) => ba(s, ['session.shutdown'], 30_000).catch(() => {})));
    await fs.rm(dir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
