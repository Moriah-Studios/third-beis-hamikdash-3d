#!/usr/bin/env node
/**
 * Author 7 sculpted Judean landscape masters in headless Blender 5.3 via Baku
 * (CPU-only Cycles, clean `session.shutdown` on exit). Blender is Z-up; the glTF export is Y-up,
 * so Blender -Y becomes glTF +Z. Sizes below are glTF X x Y (height) x Z.
 *
 * Bedded limestone (one mesh `bedrock`, flat-shaded, closed solids, crisp horizontal strata):
 *   - judean_outcrop_crag_sculpt.glb   fractured layered outcrop      2.6 x 1.4 x 2.1, y in [-0.25, 1.15]
 *   - judean_bedrock_ledge_sculpt.glb  stepped horizontal karst shelf 2.6 x 1.2 x 2.0, y in [-0.25, 0.95]
 *   - judean_karst_scarp_sculpt.glb    low cuesta escarpment, +Z face 4.6 x 2.3 x 2.8, y in [-0.50, 1.80]
 *                                      (steep stepped face toward +Z, back strata step down toward -Z)
 *   - judean_talus_boulder_sculpt.glb  clustered angular scree        2.4 x 1.05 x 2.1, y in [-0.20, 0.85]
 * The rocks are closed solids, so their materials cull back faces: the glTF export then omits
 * `doubleSided`, and a viewer draws only the outside of the rock.
 * Flora (`bark` + `canopy` meshes for `extractFoliageGeometry()` in src/builders/sculptedOrnamentLoader.ts):
 *   - judean_olive_gnarled_sculpt.glb  wind-swept split-trunk olive, y in [0, ~5.1]
 *   - judean_maquis_scrub_sculpt.glb   low batha sage/thyme cluster,  1.3 x 0.95 x 1.2
 *   - judean_tussock_grass_sculpt.glb  dry ochre tussock (`canopy` only), 1.0 x 0.55 x 1.0
 *
 * Every master is exported to a staging folder first. The real filter of
 * `scripts/compile-hero-assets.mjs` (a `--dry-run` over the staging folder) then decides which
 * masters may enter `assets-src/models`: a master it rejects goes to `<tmpdir>/baku-landscape-qa/rejected`,
 * so it can never stop the compile of the others. (The filter rejects any name holding an architecture word such
 * as "terrace", which is why the grass is a "tussock".)
 *
 * Usage:
 *   node scripts/baku/author-judean-landscape.mjs [--out-dir=assets-src/models] [--grass-name=<name>]
 */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const QA_DIR = path.join(os.tmpdir(), 'baku-landscape-qa');
/** Scratch folder of this run, and the staging folder in it. `run()` makes them and removes them. */
let TMP_DIR = '';
let STAGE_DIR = '';
/** Masters that the compiler rejects are kept here. */
const REJECTED_DIR = path.join(QA_DIR, 'rejected');
const SESSION = 'author-judean-landscape';
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync('/home/ml/.local/bin/ba') ? '/home/ml/.local/bin/ba' : 'ba');
const BA_ENV = { ...process.env, BAKU_RUNTIME_DIR: process.env.BAKU_RUNTIME_DIR || '/tmp/baku' };

const { values: cli } = parseArgs({
  options: {
    'out-dir': { type: 'string', default: 'assets-src/models' },
    'grass-name': { type: 'string', default: 'judean_tussock_grass_sculpt' },
  },
  strict: true,
});
const OUT_DIR = path.resolve(ROOT, cli['out-dir']);
const GRASS_NAME = cli['grass-name'];
if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(GRASS_NAME)) throw new Error(`--grass-name "${GRASS_NAME}" may hold only letters, digits, "_" and "-"`);

const NAMES = [
  'judean_outcrop_crag_sculpt',
  'judean_bedrock_ledge_sculpt',
  'judean_karst_scarp_sculpt',
  'judean_talus_boulder_sculpt',
  'judean_olive_gnarled_sculpt',
  'judean_maquis_scrub_sculpt',
  GRASS_NAME,
];

function runBa(args) {
  const out = execFileSync(BA_BIN, ['--session', SESSION, ...args], {
    env: BA_ENV,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  return out.trim() ? JSON.parse(out) : {};
}

function makeBlenderScript() {
  return /* js */ `
const outDir = ${JSON.stringify(STAGE_DIR)};
const qaDir = ${JSON.stringify(TMP_DIR)};
const NAMES = ${JSON.stringify(NAMES)};

function clearScene() {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  for (const m of Array.from(D.meshes)) if (m.users === 0) D.meshes.remove(m);
  for (const m of Array.from(D.materials)) if (m.users === 0) D.materials.remove(m);
}

/** cull: back-face culling for closed solids; the glTF exporter writes doubleSided only when it is off. */
function makeMat(name, rgba, metallic, roughness, cull = false) {
  const mat = D.materials.new(name);
  mat.use_nodes = true;
  if (cull) mat.use_backface_culling = true;
  const bsdf = mat.node_tree.nodes.get('Principled BSDF');
  bsdf.inputs.get('Base Color').default_value = rgba;
  bsdf.inputs.get('Metallic').default_value = metallic;
  bsdf.inputs.get('Roughness').default_value = roughness;
  return mat;
}

function createMeshObj(name, verts, faces, uvs, mat, smooth) {
  const mesh = D.meshes.new(name);
  mesh.from_pydata(verts, [], faces);
  if (uvs && uvs.length === mesh.loops.length * 2) {
    const uvLayer = mesh.uv_layers.new({ name: 'UVMap' });
    uvLayer.data.foreach_set('uv', uvs);
  }
  mesh.polygons.foreach_set('use_smooth', new Array(mesh.polygons.length).fill(smooth));
  mesh.update();
  mesh.materials.append(mat);
  const obj = D.objects.new(name, mesh);
  C.scene.collection.objects.link(obj);
  return obj;
}

/** Planar box projection per face, as in author-hero-ornaments.mjs (works for ngons too). */
function boxUVs(verts, faces, tile) {
  const out = [];
  for (const f of faces) {
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < f.length; i++) {
      const a = verts[f[i]], b = verts[f[(i + 1) % f.length]];
      nx += (a[1] - b[1]) * (a[2] + b[2]);
      ny += (a[2] - b[2]) * (a[0] + b[0]);
      nz += (a[0] - b[0]) * (a[1] + b[1]);
    }
    nx = Math.abs(nx); ny = Math.abs(ny); nz = Math.abs(nz);
    for (const idx of f) {
      const p = verts[idx];
      if (nz >= nx && nz >= ny) out.push(p[0] / tile, p[1] / tile);
      else if (nx >= ny) out.push(p[1] / tile, p[2] / tile);
      else out.push(p[0] / tile, p[2] / tile);
    }
  }
  return out;
}

function recalcNormalsOutward(obj) {
  bpy.ops.object.select_all({ action: 'DESELECT' });
  obj.select_set(true);
  C.view_layer.objects.active = obj;
  bpy.ops.object.mode_set({ mode: 'EDIT' });
  bpy.ops.mesh.select_all({ action: 'SELECT' });
  bpy.ops.mesh.normals_make_consistent({ inside: false });
  bpy.ops.object.mode_set({ mode: 'OBJECT' });
}

/** Deterministic mulberry32 generator, so every run authors the same masters. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Scale and move every vertex of the given builders so their union fills the target box exactly. */
function fitToBox(mbs, box) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const mb of mbs) for (const p of mb.verts) for (let k = 0; k < 3; k++) {
    lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]);
  }
  for (const mb of mbs) for (const p of mb.verts) for (let k = 0; k < 3; k++) {
    p[k] = box[k][0] + (p[k] - lo[k]) / Math.max(1e-9, hi[k] - lo[k]) * (box[k][1] - box[k][0]);
  }
}

/** Rotate vertices [from, end) about pivot: first about X by ax, then about Y by ay, then about Z by az. */
function rotateVerts(mb, from, pivot, ax, ay, az) {
  const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
  for (let i = from; i < mb.verts.length; i++) {
    let x = mb.verts[i][0] - pivot[0], y = mb.verts[i][1] - pivot[1], z = mb.verts[i][2] - pivot[2];
    let t = y * cx - z * sx; z = y * sx + z * cx; y = t;
    t = x * cy + z * sy; z = -x * sy + z * cy; x = t;
    t = x * cz - y * sz; y = x * sz + y * cz; x = t;
    mb.verts[i] = [x + pivot[0], y + pivot[1], z + pivot[2]];
  }
}

/**
 * A closed flat-shaded solid from stacked rings (each ring CCW seen from +Z, same vertex count),
 * capped by one ngon at the bottom and one at the top, so concave fracture notches triangulate safely.
 */
function addRingSolid(mb, rings) {
  const n = rings[0].length;
  const base = mb.verts.length;
  for (const ring of rings) for (const p of ring) mb.verts.push(p);
  for (let k = 0; k < rings.length - 1; k++) {
    for (let i = 0; i < n; i++) {
      const ni = (i + 1) % n;
      mb.faces.push([base + k * n + i, base + k * n + ni, base + (k + 1) * n + ni, base + (k + 1) * n + i]);
    }
  }
  const bottom = [], top = [];
  const topBase = base + (rings.length - 1) * n;
  for (let i = 0; i < n; i++) { bottom.push(base + n - 1 - i); top.push(topBase + i); }
  mb.faces.push(bottom, top);
}

/** Blocky superellipse outline (CCW), jittered, with occasional angular joint notches. */
function blockOutline(n, rx, ry, p, rand, notchProb, notchDepth, jit) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i + (rand() - 0.5) * 0.5) / n * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const r = 1 / Math.pow(Math.pow(Math.abs(ca) / rx, p) + Math.pow(Math.abs(sa) / ry, p), 1 / p);
    let k = 1 + (rand() - 0.5) * 2 * jit;
    if (rand() < notchProb) k *= 1 - notchDepth * (0.6 + 0.4 * rand());
    pts.push([ca * r * k, sa * r * k]);
  }
  return pts;
}

/**
 * One limestone bed: an undercut bedding-plane groove at its base, near-vertical faces,
 * a chamfered top lip and slightly tilted fracture facets on top.
 */
function addStratum(mb, outline, cx, cy, z0, z1, rand, undercut = 0.9, lip = 0.94, warp = null) {
  const h = z1 - z0;
  const ring = (scale, z, zj, rj, r) => outline.map(([x, y]) => {
    const k = scale * (1 + (rand() - 0.5) * 2 * rj);
    const p = [cx + x * k, cy + y * k, z + (rand() - 0.5) * 2 * zj];
    return warp ? warp(p, r) : p;
  });
  addRingSolid(mb, [
    ring(undercut, z0, 0, 0.01, 0),
    ring(1.0, z0 + 0.24 * h, 0.01 * h, 0.025, 1),
    ring(1.0, z1 - 0.16 * h, 0.01 * h, 0.025, 2),
    ring(lip, z1, 0.05 * h, 0.012, 3),
  ]);
}

/** A random fracture plane through a point: unit normal n (tilted out of the vertical by up to tilt) and offset d. */
function fracturePlane(rand, tilt, d) {
  const a = rand() * Math.PI * 2;
  const t = (rand() - 0.5) * 2 * tilt;
  return { n: [Math.cos(a) * Math.cos(t), Math.sin(a) * Math.cos(t), Math.sin(t)], d };
}

/** Push every point beyond a plane back onto it: a flat, crisp fracture facet. */
function cutByPlanes(p, center, planes) {
  for (const { n, d } of planes) {
    const s = (p[0] - center[0]) * n[0] + (p[1] - center[1]) * n[1] + (p[2] - center[2]) * n[2] - d;
    if (s > 0) p = [p[0] - s * n[0], p[1] - s * n[1], p[2] - s * n[2]];
  }
  return p;
}

/** A stack of beds sharing one weathered outline that narrows upward. */
function addBedStack(mb, rand, o) {
  const from = mb.verts.length;
  const baseOutline = blockOutline(o.n, o.rx, o.ry, o.p, rand, o.notchProb, o.notchDepth, o.jit);
  if (o.jointCount) {
    o.joints = [];
    for (let c = 0; c < o.jointCount; c++) o.joints.push(fracturePlane(rand, 0.4, 0.62 + rand() * 0.25));
  }
  const weights = [];
  for (let k = 0; k < o.layers; k++) weights.push(0.7 + rand() * 0.6);
  const total = weights.reduce((s, w) => s + w, 0);
  let z = o.z0;
  for (let k = 0; k < o.layers; k++) {
    const z1 = z + (o.top - o.z0) * weights[k] / total;
    const s = 1 - o.shrink * k / Math.max(1, o.layers - 1) - 0.04 * rand();
    // Hard and soft beds weather differently: alternate a wider and a narrower bed.
    const soft = k % 2 === 1 ? 0.95 : 1.0;
    const outline = baseOutline.map(([x, y]) => [x * s * soft * (1 + (rand() - 0.5) * 0.08), y * s * soft * (1 + (rand() - 0.5) * 0.08)]);
    const dx = (rand() - 0.5) * 0.08 + (o.driftX || 0) * k;
    const dy = (rand() - 0.5) * 0.08 + (o.driftY || 0) * k;
    const bedFrom = mb.verts.length;
    const center = [o.cx + dx, o.cy + dy, (z + z1) / 2];
    // Oblique joints shared by the whole stack, broken at a slightly different depth in each bed,
    // plus one or two fractures of this bed alone.
    const r = Math.min(o.rx, o.ry) * s;
    const planes = (o.joints || []).map(({ n, d }) => ({ n, d: d * r * (1 + (rand() - 0.5) * 0.25) }));
    const own = (o.ownCuts || 0) + (rand() < 0.5 ? 1 : 0);
    for (let c = 0; c < own; c++) planes.push(fracturePlane(rand, 0.55, r * (0.6 + rand() * 0.25)));
    const warp = planes.length ? (p) => cutByPlanes(p, center, planes) : null;
    addStratum(mb, outline, center[0], center[1], z, z1, rand, o.undercut || 0.9, o.lip || 0.94, warp);
    if (o.bedTilt) rotateVerts(mb, bedFrom, [center[0], center[1], z], (rand() - 0.5) * 2 * o.bedTilt, (rand() - 0.5) * 2 * o.bedTilt, 0);
    z = z1;
  }
  rotateVerts(mb, from, [o.cx, o.cy, o.z0], o.tiltX || 0, o.tiltY || 0, o.spin || 0);
}

async function exportRock(name, mb, mat) {
  const obj = createMeshObj('bedrock', mb.verts, mb.faces, boxUVs(mb.verts, mb.faces, 1.2), mat, false);
  recalcNormalsOutward(obj);
  return ba.export.glb({ path: outDir + '/' + name + '.glb', objects: [obj.name] });
}

function addSphereBlob(mb, center, radii, uSegs, vSegs, seed, bump) {
  const northPole = mb.verts.length;
  mb.verts.push([center[0], center[1], center[2] + radii[2]]);
  const base = mb.verts.length;
  const ringCount = vSegs - 1;
  for (let j = 1; j < vSegs; j++) {
    const theta = j / vSegs * Math.PI;
    const st = Math.sin(theta), ct = Math.cos(theta);
    for (let i = 0; i < uSegs; i++) {
      const phi = i / uSegs * Math.PI * 2;
      const n = 1 + bump * (
        0.55 * Math.sin(phi * 3 + seed + theta * 2.5) +
        0.45 * Math.cos(phi * 5 - theta * 3.2 + seed * 1.7)
      );
      mb.verts.push([
        center[0] + st * Math.cos(phi) * radii[0] * n,
        center[1] + st * Math.sin(phi) * radii[1] * n,
        center[2] + ct * radii[2] * n,
      ]);
    }
  }
  const southPole = mb.verts.length;
  mb.verts.push([center[0], center[1], center[2] - radii[2]]);
  for (let i = 0; i < uSegs; i++) mb.faces.push([northPole, base + i, base + (i + 1) % uSegs]);
  for (let r = 0; r < ringCount - 1; r++) {
    for (let i = 0; i < uSegs; i++) {
      const ni = (i + 1) % uSegs;
      mb.faces.push([base + r * uSegs + i, base + (r + 1) * uSegs + i, base + (r + 1) * uSegs + ni, base + r * uSegs + ni]);
    }
  }
  const lastBase = base + (ringCount - 1) * uSegs;
  for (let i = 0; i < uSegs; i++) mb.faces.push([southPole, lastBase + (i + 1) % uSegs, lastBase + i]);
}

/** Catmull-Rom resampling of a polyline and its radii, for smooth crooked limbs. */
function resample(pts, radii, sub) {
  const P = [], R = [];
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    for (let s = 0; s < sub; s++) {
      const t = s / sub, t2 = t * t, t3 = t2 * t;
      P.push([0, 1, 2].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
      R.push(radii[i] + (radii[i + 1] - radii[i]) * t);
    }
  }
  P.push(pts[n - 1].slice());
  R.push(radii[n - 1]);
  return [P, R];
}

/**
 * Closed tube whose cross-section is fluted and twisted (gnarl), capped at both ends.
 * Ring frames are carried along the limb (parallel transport), so a ring never flips round
 * where the limb bends, which would pinch the tube.
 */
function addGnarlTube(mb, pts, radii, segs, seed, gnarl) {
  const base = mb.verts.length;
  const nP = pts.length;
  let side = null;
  for (let j = 0; j < nP; j++) {
    const p = pts[j], prev = pts[Math.max(0, j - 1)], next = pts[Math.min(nP - 1, j + 1)];
    let tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    if (!side) {
      const up = Math.abs(tz) > 0.9 ? [1, 0, 0] : [0, 0, 1];
      side = [up[1] * tz - up[2] * ty, up[2] * tx - up[0] * tz, up[0] * ty - up[1] * tx];
    } else {
      const dot = side[0] * tx + side[1] * ty + side[2] * tz;
      side = [side[0] - dot * tx, side[1] - dot * ty, side[2] - dot * tz];
    }
    const rl = Math.hypot(side[0], side[1], side[2]) || 1;
    side = [side[0] / rl, side[1] / rl, side[2] / rl];
    const [rx, ry, rz] = side;
    const bx = ty * rz - tz * ry, by = tz * rx - tx * rz, bz = tx * ry - ty * rx;
    for (let i = 0; i < segs; i++) {
      const a = i / segs * Math.PI * 2;
      const f = 1 + gnarl * (0.6 * Math.sin(3 * a + j * 0.55 + seed) + 0.4 * Math.sin(5 * a - j * 0.4 + seed * 2.1));
      const rad = radii[j] * f;
      const ca = Math.cos(a), sa = Math.sin(a);
      mb.verts.push([p[0] + (rx * ca + bx * sa) * rad, p[1] + (ry * ca + by * sa) * rad, p[2] + (rz * ca + bz * sa) * rad]);
    }
  }
  for (let j = 0; j < nP - 1; j++) {
    for (let i = 0; i < segs; i++) {
      const ni = (i + 1) % segs;
      mb.faces.push([base + j * segs + i, base + j * segs + ni, base + (j + 1) * segs + ni, base + (j + 1) * segs + i]);
    }
  }
  const cStart = mb.verts.length;
  mb.verts.push(pts[0].slice());
  const cEnd = mb.verts.length;
  mb.verts.push(pts[nP - 1].slice());
  const endBase = base + (nP - 1) * segs;
  for (let i = 0; i < segs; i++) {
    const ni = (i + 1) % segs;
    mb.faces.push([cStart, base + ni, base + i]);
    mb.faces.push([cEnd, endBase + i, endBase + ni]);
  }
}

function addLimb(mb, pts, radii, segs, seed, gnarl, sub = 3) {
  const [P, R] = resample(pts, radii, sub);
  addGnarlTube(mb, P, R, segs, seed, gnarl);
}

/**
 * One closed grass blade: a thin lens-shaped (V-folded) cross-section that tapers to a tip,
 * rising steeply and bending outward and down as it grows.
 */
function addBlade(mb, base, az, length, elev0, droop, width, thick, rows) {
  const ca = Math.cos(az), sa = Math.sin(az);
  const w = [-sa, ca, 0];
  const start = mb.verts.length;
  let p = base.slice();
  for (let r = 0; r < rows; r++) {
    const t = r / rows;
    const e = elev0 - droop * t * t;
    const tan = [Math.cos(e) * ca, Math.cos(e) * sa, Math.sin(e)];
    // n = tan x w: the face normal of the blade
    const n = [tan[1] * w[2] - tan[2] * w[1], tan[2] * w[0] - tan[0] * w[2], tan[0] * w[1] - tan[1] * w[0]];
    const hw = width * 0.5 * Math.pow(1 - t, 0.7) + 0.0006;
    const ht = thick * 0.5 * (1 - t) + 0.0004;
    const fold = 0.25 * hw;
    const ring = [
      [p[0] + w[0] * hw + n[0] * fold, p[1] + w[1] * hw + n[1] * fold, p[2] + w[2] * hw + n[2] * fold],
      [p[0] + n[0] * ht, p[1] + n[1] * ht, p[2] + n[2] * ht],
      [p[0] - w[0] * hw + n[0] * fold, p[1] - w[1] * hw + n[1] * fold, p[2] - w[2] * hw + n[2] * fold],
      [p[0] - n[0] * ht, p[1] - n[1] * ht, p[2] - n[2] * ht],
    ];
    for (const v of ring) mb.verts.push(v);
    const step = length / rows;
    p = [p[0] + tan[0] * step, p[1] + tan[1] * step, p[2] + tan[2] * step];
  }
  const tip = mb.verts.length;
  mb.verts.push(p);
  for (let r = 0; r < rows - 1; r++) {
    for (let i = 0; i < 4; i++) {
      const ni = (i + 1) % 4;
      mb.faces.push([start + r * 4 + i, start + r * 4 + ni, start + (r + 1) * 4 + ni, start + (r + 1) * 4 + i]);
    }
  }
  const last = start + (rows - 1) * 4;
  for (let i = 0; i < 4; i++) mb.faces.push([last + i, last + (i + 1) % 4, tip]);
  mb.faces.push([start + 3, start + 2, start + 1, start]);
}

const results = {};

// ---------------------------------------------------------------------------
// 1. Fractured layered outcrop (glTF 2.6 x 1.4 x 2.1, y in [-0.25, 1.15])
// ---------------------------------------------------------------------------
clearScene();
C.scene.name = 'crag_scene';
{
  const rand = rng(1101);
  const mat = makeMat('karst_rock', [0.74, 0.68, 0.57, 1.0], 0.0, 0.92, true);
  const mb = { verts: [], faces: [] };
  // Three joint-separated blocks: the tall main crag, a slumped tilted block and a low fallen slab.
  // Each block is cut by oblique joints and its own fractures, and its beds sit a little out of parallel.
  addBedStack(mb, rand, { cx: -0.5, cy: 0.05, rx: 0.78, ry: 0.98, p: 2.6, n: 16, layers: 6, z0: -0.25, top: 1.15,
    shrink: 0.32, notchProb: 0.3, notchDepth: 0.22, jit: 0.11, tiltX: 0.03, tiltY: -0.04, driftY: 0.03,
    jointCount: 2, ownCuts: 1, bedTilt: 0.05, undercut: 0.86, lip: 0.87 });
  addBedStack(mb, rand, { cx: 0.72, cy: -0.15, rx: 0.6, ry: 0.78, p: 2.6, n: 14, layers: 4, z0: -0.25, top: 0.72,
    shrink: 0.28, notchProb: 0.3, notchDepth: 0.24, jit: 0.12, tiltX: -0.06, tiltY: 0.13, spin: 0.2,
    jointCount: 2, ownCuts: 1, bedTilt: 0.06, undercut: 0.86, lip: 0.87 });
  addBedStack(mb, rand, { cx: 0.25, cy: 0.82, rx: 0.55, ry: 0.32, p: 3, n: 11, layers: 2, z0: -0.25, top: 0.22,
    shrink: 0.18, notchProb: 0.25, notchDepth: 0.18, jit: 0.09, tiltX: 0.08, spin: -0.35,
    jointCount: 1, bedTilt: 0.05, undercut: 0.88, lip: 0.88 });
  fitToBox([mb], [[-1.3, 1.3], [-1.05, 1.05], [-0.25, 1.15]]);
  results[NAMES[0]] = await exportRock(NAMES[0], mb, mat);
}

// ---------------------------------------------------------------------------
// 2. Stepped horizontal karst shelf (glTF 2.6 x 1.2 x 2.0, y in [-0.25, 0.95]); the shelf edges face +Z
// ---------------------------------------------------------------------------
clearScene();
C.scene.name = 'shelf_scene';
{
  const rand = rng(2203);
  const mat = makeMat('karst_rock', [0.75, 0.69, 0.58, 1.0], 0.0, 0.93, true);
  const mb = { verts: [], faces: [] };
  const outline = blockOutline(16, 1.3, 1.0, 4, rand, 0.2, 0.14, 0.05);
  const heights = [0.36, 0.3, 0.3, 0.24];
  let z = -0.25;
  for (let k = 0; k < heights.length; k++) {
    // Each bed recedes toward the back (Blender +Y = glTF -Z), leaving a broad tread in front of the next.
    const sy = 1 - 0.21 * k;
    const sx = 1 - 0.06 * k - 0.03 * rand();
    const bed = outline.map(([x, y]) => [x * sx * (1 + (rand() - 0.5) * 0.06), y * sy * (1 + (rand() - 0.5) * 0.06)]);
    addStratum(mb, bed, (rand() - 0.5) * 0.08, 1.0 * (1 - sy) + (rand() - 0.5) * 0.04, z, z + heights[k], rand, 0.92, 0.95);
    z += heights[k];
  }
  // A broken-off block resting on the lowest bed, so the shelf does not read as built.
  const from = mb.verts.length;
  addStratum(mb, blockOutline(8, 0.28, 0.2, 3, rand, 0.2, 0.2, 0.1), 0.7, -0.55, 0.11, 0.33, rand, 0.9, 0.9);
  rotateVerts(mb, from, [0.7, -0.55, 0.11], 0.1, -0.12, 0.5);
  fitToBox([mb], [[-1.3, 1.3], [-1.0, 1.0], [-0.25, 0.95]]);
  results[NAMES[1]] = await exportRock(NAMES[1], mb, mat);
}

// ---------------------------------------------------------------------------
// 3. Low cuesta escarpment facing glTF +Z (Blender -Y): 4.6 x 2.3 x 2.8, y in [-0.5, 1.8].
//    The steep face looks along +Z; the beds behind it step down and back toward -Z,
//    and their ends pull in with height, so the rock rises out of a slope seen from any side.
// ---------------------------------------------------------------------------
clearScene();
C.scene.name = 'scarp_scene';
{
  const rand = rng(3307);
  const mat = makeMat('karst_rock', [0.73, 0.66, 0.55, 1.0], 0.0, 0.92, true);
  const mb = { verts: [], faces: [] };
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const unit = (n) => { const l = Math.hypot(...n); return n.map((c) => c / l); };
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // Vertical joints cross every bed; each wanders sideways from bed to bed.
  const joints = [-1.55, -0.62, 0.3, 1.18];
  const jointWander = joints.map(() => (rand() - 0.5) * 0.14);
  const layers = 6;
  const heights = [];
  for (let k = 0; k < layers; k++) heights.push(k % 2 === 0 ? 0.42 + rand() * 0.12 : 0.26 + rand() * 0.08);
  const total = heights.reduce((s, h) => s + h, 0);
  /** Notch depth where the joints cross x in bed k (0 where no joint opens). */
  const jointNotch = (x, k, scale) => {
    let d = 0;
    joints.forEach((j, ji) => {
      if ((k * 7 + ji * 3) % 5 === 0) return; // this joint dies out in this bed
      const width = 0.12 + ((k + ji) % 3) * 0.05;
      const dist = Math.abs(x - j - jointWander[ji] * k - (rand() - 0.5) * 0.02);
      if (dist < width) d = Math.max(d, (width - dist) / width * scale * (0.18 + ((k * 2 + ji) % 3) * 0.06));
    });
    return d;
  };
  let z = -0.5;
  let prevBack = Infinity;
  for (let k = 0; k < layers; k++) {
    const z1 = z + 2.3 * heights[k] / total;
    const t = k / (layers - 1);
    const soft = k % 2 === 1;
    // Steep front: soft beds recess, hard beds jut out as ledges; the face leans back a little with height.
    const yf = -1.3 + 0.06 * k + (soft ? 0.12 + rand() * 0.08 : -0.03 - rand() * 0.06);
    // The back steps down toward Blender +Y (glTF -Z): the lowest bed reaches furthest back.
    let yb = 1.5 - 1.5 * Math.pow(t, 1.1) + (k > 0 ? (rand() - 0.5) * 0.22 : 0) - (soft ? 0.06 : 0);
    yb = Math.min(yb, prevBack - 0.12);
    prevBack = yb;
    // The ends pull in with height, unevenly on the two sides.
    const hL = 2.3 - 1.0 * Math.pow(t, 1.2) - rand() * 0.26;
    const hR = 2.3 - 0.75 * Math.pow(t, 1.2) - rand() * 0.26;
    const xl = -hL, xr = hR;
    const depth = yb - yf;
    const crF = Math.min(0.38, depth * 0.3);
    const crB = Math.min(depth * 0.55, (hL + hR) * 0.26);
    const cy = (yf + yb) / 2;
    // Each bed's edges wave in and out on their own, so the beds never line up like courses.
    const wA = rand() * 6.28, wB = rand() * 6.28, wC = rand() * 6.28;
    const pts = [];
    const jr = () => 1 + (rand() - 0.5) * 0.07;
    // Front edge, left to right, notched where the joints cross it.
    const nF = 16;
    for (let i = 0; i <= nF; i++) {
      const x = xl + crF + (xr - xl - 2 * crF) * i / nF;
      const y = yf + (rand() - 0.5) * 0.05 + 0.07 * Math.sin(x * 1.7 + wA) + 0.04 * Math.sin(x * 4.1 + wB) + jointNotch(x, k, 1);
      pts.push([x, y]);
    }
    // Corners are a few broken facets, not smooth arcs.
    const arc = (cx, cyy, r, a0, a1, n, rough) => {
      for (let i = 1; i <= n; i++) {
        const a = a0 + (a1 - a0) * (i + (rand() - 0.5) * 0.5) / (n + 1);
        const s = 1 + (rand() - 0.5) * 2 * rough;
        pts.push([cx + Math.cos(a) * r * s, cyy + Math.sin(a) * r * s]);
      }
    };
    // Right end: small front corner, a short flank and a broad rounded back corner (CCW seen from +Z).
    arc(xr - crF, yf + crF, crF, -Math.PI / 2, 0, 2, 0.05);
    pts.push([xr * jr(), yf + crF], [xr + (rand() - 0.5) * 0.08, (yf + crF + yb - crB) / 2], [xr * jr(), yb - crB]);
    arc(xr - crB, yb - crB, crB, 0, Math.PI / 2, 3, 0.13);
    // Back edge, right to left: a meandering lip, notched where the joints cross it.
    const nB = 10;
    for (let i = 0; i <= nB; i++) {
      const x = xr - crB - (xr - xl - 2 * crB) * i / nB;
      const y = yb + (rand() - 0.5) * 0.1 + 0.12 * Math.sin(x * 1.1 + wC) + 0.05 * Math.sin(x * 3.3 + wA) - 1.2 * jointNotch(x, k + 2, 1);
      pts.push([x, y]);
    }
    arc(xl + crB, yb - crB, crB, Math.PI / 2, Math.PI, 3, 0.13);
    pts.push([xl * jr(), yb - crB], [xl + (rand() - 0.5) * 0.08, (yf + crF + yb - crB) / 2], [xl * jr(), yf + crF]);
    arc(xl + crF, yf + crF, crF, Math.PI, 1.5 * Math.PI, 2, 0.05);

    // Fracture planes, relative to the bed centre: broken front and back corners,
    // a bold oblique break along the top front edge, and a chamfered back lip on most beds.
    const zc = (z + z1) / 2, hh = (z1 - z) / 2;
    const center = [0, cy, zc];
    const planes = [];
    const breakAt = (n, corner, keep) => { const u = unit(n); planes.push({ n: u, d: dot3(u, corner) * keep }); };
    if (rand() < 0.65) breakAt([0.62, -0.72, 0.31 * (rand() - 0.3)], [xr, yf - cy, 0], 0.8 + rand() * 0.12);
    if (rand() < 0.65) breakAt([-0.62, -0.72, 0.31 * (rand() - 0.3)], [xl, yf - cy, 0], 0.8 + rand() * 0.12);
    if (rand() < 0.75) breakAt([0.55 + rand() * 0.3, 0.72, 0.25 * (rand() - 0.3)], [xr - crB * 0.3, yb - cy - crB * 0.3, 0], 0.84 + rand() * 0.1);
    if (rand() < 0.75) breakAt([-0.55 - rand() * 0.3, 0.72, 0.25 * (rand() - 0.3)], [xl + crB * 0.3, yb - cy - crB * 0.3, 0], 0.84 + rand() * 0.1);
    if (rand() < 0.6) {
      const n = unit([(rand() - 0.5) * 0.16, -0.75, 0.62]);
      planes.push({ n, d: dot3(n, [0, yf - cy, hh]) - (0.07 + rand() * 0.12) });
    }
    if (k > 0 && rand() < 0.85) {
      const n = unit([(rand() - 0.5) * 0.5, 0.7, 0.72]);
      planes.push({ n, d: dot3(n, [0, yb - cy, hh]) - (0.08 + rand() * 0.14) });
    }
    // The top of the front edge leans back or juts out by a different amount at each end of the bed.
    const leanL = (rand() - 0.4) * 0.3, leanR = (rand() - 0.4) * 0.3;
    const warp = (p, r) => {
      const w = clamp01((cy - p[1]) / Math.max(0.1, cy - yf));
      const s = clamp01((p[0] - xl) / (xr - xl));
      const q = [p[0], p[1] + (r / 3) * w * (leanL + (leanR - leanL) * s), p[2]];
      return cutByPlanes(q, center, planes);
    };
    // Beds above the first sink a little into the one below, so their small tilts open no gaps.
    const bedFrom = mb.verts.length;
    const zb = k === 0 ? z : z - 0.06;
    addStratum(mb, pts, 0, 0, zb, z1, rand, soft ? 0.975 : 0.99, soft ? 0.99 : 0.97, warp);
    if (k > 0) rotateVerts(mb, bedFrom, [0, cy, zb], (rand() - 0.5) * 0.04, (rand() - 0.5) * 0.06, (rand() - 0.5) * 0.03);
    z = z1;
  }
  // The beds dip gently toward the back, as in a cuesta, so the back slopes away from the scarp face.
  rotateVerts(mb, 0, [0, 0, -0.5], -0.05, 0, 0);
  // Fallen blocks at the foot of the face and one on the right flank.
  for (const [x, y, s, spin] of [[-0.95, -1.42, 0.3, 0.4], [0.25, -1.4, 0.22, -0.3], [1.35, -1.45, 0.19, 0.9], [2.25, 0.55, 0.2, 0.2]]) {
    const from = mb.verts.length;
    addStratum(mb, blockOutline(8, s * 1.3, s, 3, rand, 0.2, 0.2, 0.12), x, y, -0.5, -0.5 + s * 1.1, rand, 0.88, 0.88);
    rotateVerts(mb, from, [x, y, -0.5], 0.15 * (rand() - 0.5), 0.25 * (rand() - 0.5), spin);
  }
  fitToBox([mb], [[-2.3, 2.3], [-1.3, 1.5], [-0.5, 1.8]]);
  results[NAMES[2]] = await exportRock(NAMES[2], mb, mat);
}

// ---------------------------------------------------------------------------
// 4. Clustered angular scree (glTF 2.4 x 1.05 x 2.1, y in [-0.2, 0.85])
// ---------------------------------------------------------------------------
clearScene();
C.scene.name = 'talus_scene';
{
  const rand = rng(4409);
  const mat = makeMat('scree_rock', [0.72, 0.66, 0.56, 1.0], 0.0, 0.94, true);
  const mb = { verts: [], faces: [] };
  // [x, y, length, width, height]: one large tabular block, medium blocks, small rubble and chips.
  const blocks = [
    [-0.15, 0.25, 0.95, 0.72, 0.9], [0.62, -0.18, 0.62, 0.5, 0.55], [-0.78, -0.35, 0.58, 0.46, 0.5],
    [0.35, 0.72, 0.5, 0.4, 0.42], [-0.85, 0.7, 0.42, 0.34, 0.36], [0.95, 0.45, 0.36, 0.3, 0.3],
    [0.05, -0.65, 0.4, 0.3, 0.3], [-0.38, -0.85, 0.26, 0.22, 0.2], [1.05, -0.7, 0.28, 0.24, 0.22],
    [-1.12, 0.05, 0.24, 0.2, 0.18], [0.55, -0.85, 0.16, 0.14, 0.12], [-0.6, 0.0, 0.18, 0.15, 0.13],
    [1.15, 0.0, 0.17, 0.14, 0.12], [-0.25, 0.95, 0.2, 0.16, 0.14], [0.75, 0.95, 0.16, 0.13, 0.11],
  ];
  for (const [x, y, l, w, h] of blocks) {
    const from = mb.verts.length;
    const outline = blockOutline(7 + Math.floor(rand() * 3), l * 0.5, w * 0.5, 2.2, rand, 0.15, 0.15, 0.14);
    const z0 = -0.2 - h * 0.15;
    addStratum(mb, outline, x, y, z0, z0 + h, rand, 0.78, 0.8);
    rotateVerts(mb, from, [x, y, z0], (rand() - 0.5) * 0.5, (rand() - 0.5) * 0.5, rand() * Math.PI);
  }
  fitToBox([mb], [[-1.2, 1.2], [-1.05, 1.05], [-0.2, 0.85]]);
  results[NAMES[3]] = await exportRock(NAMES[3], mb, mat);
}

// ---------------------------------------------------------------------------
// 5. Ancient wind-swept gnarled olive (bark + canopy, y in [0, ~5.1]); the wind blows toward glTF +X
// ---------------------------------------------------------------------------
clearScene();
C.scene.name = 'olive_gnarled_scene';
{
  const barkMat = makeMat('olive_gnarled_bark', [0.30, 0.26, 0.21, 1.0], 0.0, 0.95);
  const leafMat = makeMat('olive_gnarled_foliage', [0.33, 0.37, 0.26, 1.0], 0.0, 0.86);
  const barkMb = { verts: [], faces: [] };
  const leafMb = { verts: [], faces: [] };

  // Split hollow-hearted trunk: two crooked leaders rising from one broad buttressed base.
  // The lower bole is one mass; both leaders start deep inside it, so the fork has no pinch or gap.
  addLimb(barkMb, [[0.0, 0.0, 0.0], [0.04, 0.0, 0.5], [0.02, -0.04, 1.0]], [0.56, 0.47, 0.4], 14, 1.1, 0.13, 4);
  addLimb(barkMb, [[0.06, 0.03, 0.3], [0.16, 0.08, 0.8], [0.32, 0.16, 1.28], [0.56, 0.22, 1.72], [0.86, 0.29, 2.16], [1.20, 0.32, 2.55]],
    [0.34, 0.31, 0.27, 0.23, 0.19, 0.15], 12, 0.4, 0.11, 4);
  addLimb(barkMb, [[-0.06, -0.05, 0.3], [-0.14, -0.15, 0.82], [-0.14, -0.33, 1.32], [-0.02, -0.45, 1.92], [0.1, -0.56, 2.6], [0.05, -0.62, 3.20]],
    [0.34, 0.30, 0.25, 0.21, 0.17, 0.13], 12, 2.3, 0.11, 4);
  // Root buttresses flaring into the ground.
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.3;
    const ca = Math.cos(a), sa = Math.sin(a);
    addLimb(barkMb, [[ca * 0.78, sa * 0.72, 0.07], [ca * 0.48, sa * 0.44, 0.14], [ca * 0.16, sa * 0.14, 0.5]], [0.07, 0.14, 0.2], 7, i * 1.3, 0.12, 3);
  }
  // Asymmetric sweeping boughs, most of them pushed downwind.
  const boughs = [
    [[1.15, 0.32, 2.52], [1.75, 0.45, 2.85], [2.25, 0.55, 3.0]],
    [[1.0, 0.30, 2.40], [1.25, 0.95, 2.95], [1.42, 1.35, 3.35]],
    [[1.1, 0.30, 2.50], [1.0, 0.20, 3.20], [0.85, 0.10, 3.85]],
    [[0.05, -0.62, 3.15], [-0.35, -0.95, 3.70], [-0.6, -1.15, 4.15]],
    [[0.1, -0.52, 2.90], [0.65, -0.95, 3.35], [1.1, -1.2, 3.6]],
    [[0.05, -0.60, 3.05], [-0.55, -0.30, 3.40], [-1.0, -0.1, 3.5]],
    [[0.08, -0.60, 3.15], [0.25, -0.40, 4.0], [0.42, -0.3, 4.45]],
    [[0.70, 0.22, 2.0], [1.30, -0.15, 2.55], [1.65, -0.4, 3.15]],
  ];
  boughs.forEach((pts, i) => addLimb(barkMb, pts, [0.12, 0.08, 0.045], 7, i * 0.9, 0.15, 3));

  // Layered, airy crown tufts with gaps between them, massed downwind.
  const tufts = [
    [[2.25, 0.55, 3.15], [0.85, 0.70, 0.38]], [[2.6, 0.2, 2.88], [0.6, 0.55, 0.30]], [[1.45, 1.35, 3.5], [0.7, 0.65, 0.36]],
    [[0.85, 0.1, 4.0], [0.75, 0.7, 0.38]], [[-0.6, -1.15, 4.3], [0.7, 0.65, 0.36]], [[1.15, -1.2, 3.75], [0.75, 0.65, 0.35]],
    [[-1.05, -0.1, 3.65], [0.65, 0.6, 0.34]], [[0.45, -0.3, 4.62], [0.7, 0.65, 0.4]], [[1.65, -0.45, 3.3], [0.6, 0.55, 0.3]],
    [[0.2, 0.6, 3.55], [0.55, 0.5, 0.3]], [[-0.2, -0.7, 3.85], [0.5, 0.5, 0.3]], [[1.85, 0.95, 3.25], [0.5, 0.45, 0.28]],
    [[1.35, 0.1, 4.15], [0.5, 0.45, 0.3]], [[-0.5, -1.55, 3.7], [0.45, 0.4, 0.26]],
  ];
  tufts.forEach(([c, r], i) => addSphereBlob(leafMb, c, r, 11, 6, i * 1.37, 0.24));
  // The bent trunk and root rings dip a little below the ground; flatten them onto it.
  for (const p of barkMb.verts) p[2] = Math.max(0, p[2]);

  const barkObj = createMeshObj('bark', barkMb.verts, barkMb.faces, boxUVs(barkMb.verts, barkMb.faces, 1.0), barkMat, true);
  const leafObj = createMeshObj('canopy', leafMb.verts, leafMb.faces, boxUVs(leafMb.verts, leafMb.faces, 1.5), leafMat, true);
  recalcNormalsOutward(barkObj);
  recalcNormalsOutward(leafObj);
  results[NAMES[4]] = await ba.export.glb({ path: outDir + '/' + NAMES[4] + '.glb', objects: [barkObj.name, leafObj.name] });
}

// ---------------------------------------------------------------------------
// 6. Low batha sage/thyme cluster (bark + canopy): glTF 1.3 x 0.95 x 1.2, y in [0, 0.95]
// ---------------------------------------------------------------------------
clearScene();
C.scene.name = 'maquis_scene';
{
  const rand = rng(6613);
  const barkMat = makeMat('maquis_woody_bark', [0.27, 0.20, 0.14, 1.0], 0.0, 0.95);
  const leafMat = makeMat('maquis_sage_foliage', [0.43, 0.48, 0.37, 1.0], 0.0, 0.9);
  const barkMb = { verts: [], faces: [] };
  const leafMb = { verts: [], faces: [] };
  for (let i = 0; i < 10; i++) {
    const a = i * 2.399 + rand() * 0.3;
    const ca = Math.cos(a), sa = Math.sin(a);
    const r1 = 0.12 + rand() * 0.14, r2 = 0.28 + rand() * 0.2;
    addLimb(barkMb, [[ca * 0.03, sa * 0.03, 0.0], [ca * r1, sa * r1, 0.16 + rand() * 0.06], [ca * r2, sa * r2, 0.34 + rand() * 0.12]],
      [0.032, 0.022, 0.011], 5, i, 0.1, 2);
  }
  const mounds = [
    [[0.0, 0.0, 0.62], [0.42, 0.38, 0.32]], [[0.38, 0.15, 0.45], [0.32, 0.30, 0.26]], [[-0.36, 0.2, 0.42], [0.30, 0.28, 0.24]],
    [[0.1, -0.35, 0.40], [0.32, 0.28, 0.24]], [[-0.15, 0.38, 0.50], [0.28, 0.26, 0.24]], [[0.45, -0.3, 0.30], [0.22, 0.20, 0.18]],
    [[-0.45, -0.25, 0.30], [0.22, 0.20, 0.18]], [[0.22, 0.42, 0.68], [0.2, 0.18, 0.16]],
  ];
  mounds.forEach(([c, r], i) => addSphereBlob(leafMb, c, r, 12, 7, i * 2.1 + 0.5, 0.26));
  fitToBox([barkMb, leafMb], [[-0.65, 0.65], [-0.6, 0.6], [0, 0.95]]);
  const barkObj = createMeshObj('bark', barkMb.verts, barkMb.faces, boxUVs(barkMb.verts, barkMb.faces, 1.0), barkMat, true);
  const leafObj = createMeshObj('canopy', leafMb.verts, leafMb.faces, boxUVs(leafMb.verts, leafMb.faces, 1.0), leafMat, true);
  recalcNormalsOutward(barkObj);
  recalcNormalsOutward(leafObj);
  results[NAMES[5]] = await ba.export.glb({ path: outDir + '/' + NAMES[5] + '.glb', objects: [barkObj.name, leafObj.name] });
}

// ---------------------------------------------------------------------------
// 7. Dry golden-ochre tussock (canopy only): glTF 1.0 x 0.55 x 1.0, y in [0, 0.55]
// ---------------------------------------------------------------------------
clearScene();
C.scene.name = 'tussock_scene';
{
  const rand = rng(7717);
  const leafMat = makeMat('tussock_dry_ochre', [0.74, 0.60, 0.32, 1.0], 0.0, 0.9);
  const leafMb = { verts: [], faces: [] };
  // Long outer blades bending outward and down, then short upright inner blades.
  for (let i = 0; i < 50; i++) {
    const az = i * 2.39996 + (rand() - 0.5) * 0.3;
    const r0 = 0.03 + rand() * 0.06;
    const length = 0.34 + rand() * 0.3;
    addBlade(leafMb, [Math.cos(az) * r0, Math.sin(az) * r0, 0], az, length, 0.95 + rand() * 0.5, 0.9 + rand() * 0.9, 0.014, 0.004, 6);
  }
  for (let i = 0; i < 18; i++) {
    const az = i * 2.39996 + 1.1;
    const r0 = rand() * 0.035;
    addBlade(leafMb, [Math.cos(az) * r0, Math.sin(az) * r0, 0], az, 0.22 + rand() * 0.16, 1.35 + rand() * 0.15, 0.25 + rand() * 0.25, 0.011, 0.0035, 5);
  }
  fitToBox([leafMb], [[-0.5, 0.5], [-0.5, 0.5], [0, 0.55]]);
  const leafObj = createMeshObj('canopy', leafMb.verts, leafMb.faces, boxUVs(leafMb.verts, leafMb.faces, 0.5), leafMat, true);
  recalcNormalsOutward(leafObj);
  results[NAMES[6]] = await ba.export.glb({ path: outDir + '/' + NAMES[6] + '.glb', objects: [leafObj.name] });
}

// ---------------------------------------------------------------------------
// QA: 11-tile Cycles CPU contact sheet of the re-imported masters
// ---------------------------------------------------------------------------
clearScene();
{
  const xs = [-16, -10, -3, 4, 11, 17, 21];
  NAMES.forEach((name, i) => {
    const before = new Set(Array.from(D.objects));
    bpy.ops.import_scene.gltf({ filepath: outDir + '/' + name + '.glb' });
    for (const o of Array.from(D.objects)) {
      if (!before.has(o)) o.location = [o.location[0] + xs[i], o.location[1], o.location[2]];
    }
  });
  C.scene.render.engine = 'CYCLES';
  C.scene.cycles.device = 'CPU';
  C.scene.cycles.samples = 12;
  C.scene.cycles.use_denoising = false;
  C.scene.view_settings.view_transform = 'AgX';
  const qaWorld = D.worlds.new('QaWorld');
  qaWorld.use_nodes = true;
  qaWorld.node_tree.nodes.get('Background').inputs.get('Color').default_value = [0.65, 0.72, 0.84, 1.0];
  qaWorld.node_tree.nodes.get('Background').inputs.get('Strength').default_value = 0.8;
  C.scene.world = qaWorld;
  const qaSunData = D.lights.new('QaSun', { type: 'SUN' });
  qaSunData.energy = 3.8;
  qaSunData.color = [1.0, 0.90, 0.76];
  const qaSun = D.objects.new('QaSun', qaSunData);
  // Low raking light from the front-left, so the bed edges cast short shadows.
  qaSun.rotation_euler = [1.05, 0.0, -0.6];
  C.scene.collection.objects.link(qaSun);
  await ba.render.contact_sheet({
    path: qaDir + '/landscape-sheet.png',
    preset: 'scene',
    tile_width: 480,
    tile_height: 360,
    views: [
      { label: 'Outcrop crag', location: [xs[0] + 2.4, -4.6, 2.2], target: [xs[0], 0, 0.4], lens: 40 },
      { label: 'Bedrock shelf', location: [xs[1] + 2.2, -4.4, 2.2], target: [xs[1], 0, 0.3], lens: 40 },
      { label: 'Karst scarp (+Z face)', location: [xs[2] + 3.2, -7.0, 2.4], target: [xs[2], 0, 0.6], lens: 38 },
      { label: 'Talus scree', location: [xs[3] + 2.0, -4.0, 2.4], target: [xs[3], 0, 0.2], lens: 40 },
      { label: 'Gnarled olive', location: [xs[4] + 2.0, -10.0, 3.2], target: [xs[4] + 0.6, 0, 2.5], lens: 38 },
      { label: 'Maquis scrub', location: [xs[5] + 1.2, -2.6, 1.4], target: [xs[5], 0, 0.4], lens: 42 },
      { label: 'Ochre tussock', location: [xs[6] + 0.9, -1.9, 0.9], target: [xs[6], 0, 0.25], lens: 42 },
      { label: 'Olive fork (close)', location: [xs[4] + 1.6, -3.4, 1.5], target: [xs[4] + 0.15, 0, 1.0], lens: 40 },
      { label: 'Scarp face (square-on)', location: [xs[2], -8.5, 0.8], target: [xs[2], 0, 0.6], lens: 40 },
      { label: 'Scarp back (rear 3/4, uphill)', location: [xs[2] - 3.6, 6.6, 3.0], target: [xs[2], 0.2, 0.4], lens: 38 },
      { label: 'Scarp flank (side)', location: [xs[2] - 6.2, 0.1, 1.3], target: [xs[2], 0.1, 0.5], lens: 30 },
    ],
  });
}

return results;
`;
}

/**
 * Names, bounds, signed volume and normal agreement of every mesh in each staged master, plus the
 * signed volume of each closed shell (triangles joined through welded positions): with back faces
 * culled, a shell wound inside out would show as a hole, which the total volume can hide.
 */
async function inspectMasters(names) {
  const [{ NodeIO }, { ALL_EXTENSIONS }] = await Promise.all([import('@gltf-transform/core'), import('@gltf-transform/extensions')]);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const report = {};
  for (const name of names) {
    const doc = await io.read(path.join(STAGE_DIR, `${name}.glb`));
    const root = doc.getRoot();
    const nodes = root.listNodes().map((n) => ({ name: n.getName(), mesh: n.getMesh()?.getName(), t: n.getTranslation(), s: n.getScale(), r: n.getRotation() }));
    const meshes = root.listMeshes().map((mesh) => {
      let tris = 0, vol = 0, agree = 0;
      const shellVol = new Map();
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (const prim of mesh.listPrimitives()) {
        const pos = prim.getAttribute('POSITION');
        const nrm = prim.getAttribute('NORMAL');
        const idx = prim.getIndices();
        const count = idx ? idx.getCount() : pos.getCount();
        const a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], na = [0, 0, 0], nb = [0, 0, 0], nc = [0, 0, 0];
        // Weld vertices by position (flat shading splits them), then join the triangles into shells.
        const weld = new Map(), id = new Int32Array(pos.getCount());
        for (let i = 0; i < pos.getCount(); i++) {
          pos.getElement(i, a);
          for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a[k]); hi[k] = Math.max(hi[k], a[k]); }
          const key = a.map((x) => Math.round(x * 1e5)).join(',');
          if (!weld.has(key)) weld.set(key, weld.size);
          id[i] = weld.get(key);
        }
        const parent = Array.from({ length: weld.size }, (_, i) => i);
        const find = (x) => { while (parent[x] !== x) x = parent[x] = parent[parent[x]]; return x; };
        for (let t = 0; t < count; t += 3) {
          const [i0, i1, i2] = idx ? [idx.getScalar(t), idx.getScalar(t + 1), idx.getScalar(t + 2)] : [t, t + 1, t + 2];
          parent[find(id[i1])] = find(id[i0]);
          parent[find(id[i2])] = find(id[i0]);
        }
        for (let t = 0; t < count; t += 3) {
          const [i0, i1, i2] = idx ? [idx.getScalar(t), idx.getScalar(t + 1), idx.getScalar(t + 2)] : [t, t + 1, t + 2];
          pos.getElement(i0, a); pos.getElement(i1, b); pos.getElement(i2, c);
          const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
          const g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
          const tv = (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
          vol += tv;
          const shell = `${prim.getName()}:${find(id[i0])}`;
          shellVol.set(shell, (shellVol.get(shell) || 0) + tv);
          nrm.getElement(i0, na); nrm.getElement(i1, nb); nrm.getElement(i2, nc);
          if (g[0] * (na[0] + nb[0] + nc[0]) + g[1] * (na[1] + nb[1] + nc[1]) + g[2] * (na[2] + nb[2] + nc[2]) > 0) agree++;
          tris++;
        }
      }
      const r3 = (x) => Math.round(x * 1000) / 1000;
      const shells = [...shellVol.values()];
      return {
        mesh: mesh.getName(), tris, signedVolume: r3(vol), normalsAgree: `${agree}/${tris}`, min: lo.map(r3), max: hi.map(r3),
        shells: shells.length, invertedShells: shells.filter((v) => v <= 0).length, smallestShellVolume: Math.min(...shells),
      };
    });
    report[name] = {
      scenes: root.listScenes().map((s) => s.getName()),
      materials: root.listMaterials().map((m) => m.getName()),
      nodes,
      meshes,
    };
  }
  return report;
}

/** Ask the real compiler which staged masters it rejects: { file: reason }. */
function rejectedByCompiler() {
  const run = spawnSync(process.execPath, [
    path.join(ROOT, 'scripts/compile-hero-assets.mjs'), `--in=${STAGE_DIR}`, `--out=${path.join(TMP_DIR, 'dry-out')}`, '--dry-run',
  ], { cwd: ROOT, encoding: 'utf8' });
  const rejected = {};
  for (const line of `${run.stdout}\n${run.stderr}`.split('\n')) {
    const m = /^\s+(\S+\.glb): (.+)$/.exec(line);
    if (m) rejected[m[1]] = m[2];
  }
  return { rejected, status: run.status, output: `${run.stdout}${run.stderr}`.trim() };
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(QA_DIR, { recursive: true });
  await fs.mkdir(STAGE_DIR, { recursive: true });
  const scriptPath = path.join(TMP_DIR, 'author-judean-landscape.js');
  await fs.writeFile(scriptPath, makeBlenderScript(), 'utf8');
  try {
    runBa(['session.reset']);
    runBa(['script.run', '--root', TMP_DIR, '--path', scriptPath, '--timeout_ms', '900000']);
    await fs.copyFile(path.join(TMP_DIR, 'landscape-sheet.png'), path.join(QA_DIR, 'landscape-sheet.png'));
  } finally {
    try {
      execFileSync(BA_BIN, ['--session', SESSION, 'session.shutdown'], { env: BA_ENV, stdio: 'ignore' });
    } catch {
      // ignore if already stopped
    }
  }

  const report = await inspectMasters(NAMES);
  await fs.writeFile(path.join(QA_DIR, 'masters-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));

  const { rejected, status, output } = rejectedByCompiler();
  if (status !== 0 && !Object.keys(rejected).length) throw new Error(`The compile dry run failed:\n${output}`);
  for (const name of NAMES) {
    const file = `${name}.glb`;
    if (rejected[file]) {
      await fs.mkdir(REJECTED_DIR, { recursive: true });
      await fs.copyFile(path.join(STAGE_DIR, file), path.join(REJECTED_DIR, file));
      console.warn(`Kept out of ${path.relative(ROOT, OUT_DIR)}: ${file}: ${rejected[file]} (kept at ${path.join(REJECTED_DIR, file)})`);
      continue;
    }
    await fs.copyFile(path.join(STAGE_DIR, file), path.join(OUT_DIR, file));
    console.log(`Master written: ${path.relative(ROOT, path.join(OUT_DIR, file))}`);
  }
  console.log(`Contact sheet: ${path.join(QA_DIR, 'landscape-sheet.png')}`);
}

async function run() {
  TMP_DIR = fsSync.mkdtempSync(path.join(os.tmpdir(), 'mikdash-baku-'));
  STAGE_DIR = path.join(TMP_DIR, 'masters');
  try {
    await main();
  } finally {
    fsSync.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
