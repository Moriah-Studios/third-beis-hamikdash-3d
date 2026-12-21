#!/usr/bin/env node
/**
 * Author 3 museum-grade sculpted organic Temple relief & ritual botanical masters via headless Blender 5.3 CPU Cycles
 * (strictly `scene.cycles.device = 'CPU'`, clean `session.shutdown` on exit, organic names only):
 *   - assets-src/models/temple_golden_vine_cluster_sculpt.glb (top stem [0,0,0], hanging to y~-1.55, veined leaves + tendrils + plump chased-gold berries)
 *   - assets-src/models/temple_palm_relief_sculpt.glb         (base [0,0,0], rising to y~9.7, +Z relief, diamond-chevron trunk + 11 multi-blade fronds + hanging dates)
 *   - assets-src/models/ritual_arba_minim_sculpt.glb          (sword-blade Lulav + braided koishiklech + 3 triple-whorled Hadassim + 2 drooping Aravos + bumpy gartel/pitom Esrog)
 *
 * Usage:
 *   node scripts/baku/author-hero-botanicals.mjs [--skip-qa]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_DIR = path.join(ROOT, 'assets-src/models');
/** Scratch folder of this run. `run()` makes it and removes it. */
let TMP_DIR = '';
const QA_DIR = path.join(os.tmpdir(), 'baku-botanicals-qa');
const SESSION = 'author-botanicals';
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync('/home/ml/.local/bin/ba') ? '/home/ml/.local/bin/ba' : 'ba');
const BA_ENV = { ...process.env, BAKU_RUNTIME_DIR: process.env.BAKU_RUNTIME_DIR || '/tmp/baku' };

const { values: opts } = parseArgs({
  options: { 'skip-qa': { type: 'boolean', default: false } },
  strict: false,
});

function runBa(args, timeoutMs = 240000) {
  return execFileSync(BA_BIN, ['--session', SESSION, ...args], {
    env: BA_ENV,
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
  }).trim();
}

function makeBlenderScript() {
  return /* js */ `
const outDir = ${JSON.stringify(TMP_DIR)};
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const g2b = (x, y, z) => [x, -z, y];

function clearScene() {
  for (const o of Array.from(D.objects)) D.objects.remove(o, { do_unlink: true });
  for (const m of Array.from(D.meshes)) if (m.users === 0) D.meshes.remove(m);
  for (const mat of Array.from(D.materials)) if (mat.users === 0) D.materials.remove(mat);
}
function selectOnly(objs) {
  bpy.ops.object.select_all({ action: 'DESELECT' });
  for (const o of objs) o.select_set(true);
  if (objs.length) C.view_layer.objects.active = objs[0];
}
function makeMat(name, rgba, metallic, roughness) {
  const mat = D.materials.new(name);
  mat.use_nodes = true;
  const bsdf = mat.node_tree.nodes.get('Principled BSDF');
  bsdf.inputs.get('Base Color').default_value = rgba;
  bsdf.inputs.get('Metallic').default_value = metallic;
  bsdf.inputs.get('Roughness').default_value = roughness;
  return mat;
}
function boxUVs(verts, faces, tile = 1.2) {
  const out = [];
  for (const f of faces) {
    const p0 = verts[f[0]], p1 = verts[f[1]], p2 = verts[f[2]];
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    const nx = Math.abs(uy * vz - uz * vy);
    const ny = Math.abs(uz * vx - ux * vz);
    const nz = Math.abs(ux * vy - uy * vx);
    for (const idx of f) {
      const p = verts[idx];
      if (nz >= nx && nz >= ny) out.push(p[0] / tile, p[1] / tile);
      else if (nx >= ny) out.push(p[1] / tile, p[2] / tile);
      else out.push(p[0] / tile, p[2] / tile);
    }
  }
  return out;
}
function recalcOutward(obj) {
  selectOnly([obj]);
  bpy.ops.object.mode_set({ mode: 'EDIT' });
  bpy.ops.mesh.select_all({ action: 'SELECT' });
  bpy.ops.mesh.normals_make_consistent({ inside: false });
  bpy.ops.object.mode_set({ mode: 'OBJECT' });
}
function finalizeObj(name, mb, mat, { solidify = 0, subsurf = 0, uvTile = 1.2 } = {}) {
  const mesh = D.meshes.new(name + '_mesh');
  mesh.from_pydata(mb.verts, [], mb.faces);
  mesh.polygons.foreach_set('use_smooth', new Array(mesh.polygons.length).fill(true));
  mesh.update();
  const obj = D.objects.new(name, mesh);
  obj.data.materials.append(mat);
  C.scene.collection.objects.link(obj);
  if (solidify > 0) {
    const s = obj.modifiers.new('Solidify', 'SOLIDIFY');
    s.thickness = solidify; s.offset = 0.0; s.use_rim = true;
    selectOnly([obj]); bpy.ops.object.modifier_apply({ modifier: 'Solidify' });
  }
  if (subsurf > 0) {
    const mod = obj.modifiers.new('Subsurf', 'SUBSURF');
    mod.levels = subsurf; mod.render_levels = subsurf;
    selectOnly([obj]); bpy.ops.object.modifier_apply({ modifier: 'Subsurf' });
  }
  recalcOutward(obj);
  // Apply clean box UVs after modifiers
  const m = obj.data;
  const verts = Array.from(m.vertices).map((v) => [v.co[0], v.co[1], v.co[2]]);
  const faces = Array.from(m.polygons).map((p) => Array.from(p.vertices));
  const uvs = boxUVs(verts, faces, uvTile);
  if (m.uv_layers.length === 0) m.uv_layers.new({ name: 'UVMap' });
  m.uv_layers[0].data.foreach_set('uv', uvs);
  m.update();
  return obj;
}
function joinObjs(objs, name) {
  selectOnly(objs);
  C.view_layer.objects.active = objs[0];
  if (objs.length > 1) bpy.ops.object.join();
  const joined = C.view_layer.objects.active;
  joined.name = name;
  return joined;
}
function addTube(mb, pts, radii, segs = 8, capStart = true, capEnd = true) {
  const rings = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], pPrev = pts[Math.max(0, i - 1)], pNext = pts[Math.min(pts.length - 1, i + 1)];
    let tx = pNext[0] - pPrev[0], ty = pNext[1] - pPrev[1], tz = pNext[2] - pPrev[2];
    const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    const ux = Math.abs(tx) < 0.85 ? 1 : 0, uy = Math.abs(tx) < 0.85 ? 0 : 1;
    let bx = ty * 0 - tz * uy, by = tz * ux - tx * 0, bz = tx * uy - ty * ux;
    const bl = Math.hypot(bx, by, bz) || 1; bx /= bl; by /= bl; bz /= bl;
    const nx = by * tz - bz * ty, ny = bz * tx - bx * tz, nz = bx * ty - by * tx;
    const r = typeof radii === 'function' ? radii(i / (pts.length - 1)) : Array.isArray(radii) ? radii[i] : radii;
    const row = [];
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * TAU, ca = Math.cos(a), sa = Math.sin(a);
      row.push(mb.verts.length);
      mb.verts.push(g2b(p[0] + (bx * ca + nx * sa) * r, p[1] + (by * ca + ny * sa) * r, p[2] + (bz * ca + nz * sa) * r));
    }
    rings.push(row);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const jn = (j + 1) % segs;
      mb.faces.push([rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]]);
    }
  }
  if (capStart) {
    const c0 = mb.verts.length; mb.verts.push(g2b(...pts[0]));
    for (let j = 0; j < segs; j++) mb.faces.push([c0, rings[0][j], rings[0][(j + 1) % segs]]);
  }
  if (capEnd) {
    const pN = pts[pts.length - 1];
    const cN = mb.verts.length; mb.verts.push(g2b(...pN));
    for (let j = 0; j < segs; j++) mb.faces.push([cN, rings[rings.length - 1][(j + 1) % segs], rings[rings.length - 1][j]]);
  }
}
function addEllipsoid(mb, cx, cy, cz, rx, ry, rz, lat = 6, lon = 8, bumpAmp = 0, seed = 0) {
  const top = mb.verts.length; mb.verts.push(g2b(cx, cy + ry, cz));
  const rings = [];
  for (let i = 1; i < lat; i++) {
    const th = (i / lat) * Math.PI, st = Math.sin(th), ct = Math.cos(th);
    const row = [];
    for (let j = 0; j < lon; j++) {
      const ph = (j / lon) * TAU;
      const b = bumpAmp > 0 ? 1 + bumpAmp * (0.55 * Math.sin(ph * 5 + th * 6 + seed) + 0.45 * Math.cos(ph * 8 - th * 9 + seed * 1.7)) : 1;
      row.push(mb.verts.length);
      mb.verts.push(g2b(cx + Math.cos(ph) * st * rx * b, cy + ct * ry * b, cz + Math.sin(ph) * st * rz * b));
    }
    rings.push(row);
  }
  const bot = mb.verts.length; mb.verts.push(g2b(cx, cy - ry, cz));
  for (let j = 0; j < lon; j++) {
    const jn = (j + 1) % lon;
    mb.faces.push([top, rings[0][jn], rings[0][j]]);
    mb.faces.push([bot, rings[rings.length - 1][j], rings[rings.length - 1][jn]]);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < lon; j++) {
      const jn = (j + 1) % lon;
      mb.faces.push([rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j]]);
    }
  }
}
/** Curved tapering leaf/leaflet blade with central V-crease and pointed tip (glTF coords). */
function addBlade(mb, root, dir, sideVec, len, width, droop, crease, nU = 4) {
  const dl = Math.hypot(...dir) || 1;
  const dx = dir[0] / dl, dy = dir[1] / dl, dz = dir[2] / dl;
  const sl = Math.hypot(...sideVec) || 1;
  const sx = sideVec[0] / sl, sy = sideVec[1] / sl, sz = sideVec[2] / sl;
  // Normal out of blade face (dir x side)
  const nx = dy * sz - dz * sy, ny = dz * sx - dx * sz, nz = dx * sy - dy * sx;
  const base = mb.verts.length;
  for (let i = 0; i <= nU; i++) {
    const u = i / nU;
    const w = width * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)), 0.72) * (1 - 0.82 * Math.pow(u, 2.2));
    const arch = Math.sin(u * Math.PI * 0.85) * droop * 0.35 - u * u * droop;
    const cx = root[0] + dx * len * u + nx * arch;
    const cy = root[1] + dy * len * u + ny * arch;
    const cz = root[2] + dz * len * u + nz * arch;
    mb.verts.push(g2b(cx - sx * w, cy - sy * w, cz - sz * w));
    mb.verts.push(g2b(cx + nx * crease * (1 - u * 0.6), cy + ny * crease * (1 - u * 0.6), cz + nz * crease * (1 - u * 0.6)));
    mb.verts.push(g2b(cx + sx * w, cy + sy * w, cz + sz * w));
  }
  for (let i = 0; i < nU; i++) {
    const r0 = base + i * 3, r1 = r0 + 3;
    mb.faces.push([r0, r0 + 1, r1 + 1, r1]);
    mb.faces.push([r0 + 1, r0 + 2, r1 + 2, r1 + 1]);
  }
}
/** 5-lobed sculpted grape leaf centered at origin, facing +Z, scaled & rotated to placement. */
function addGrapeLeaf(mb, cx, cy, cz, scale, yaw, pitch, roll) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cyw = Math.cos(yaw), syw = Math.sin(yaw);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const xf = (x, y, z) => {
    const x1 = x * cr - y * sr, y1 = x * sr + y * cr, z1 = z;
    const y2 = y1 * cp - z1 * sp, z2 = y1 * sp + z1 * cp;
    const x3 = x1 * cyw + z2 * syw, z3 = -x1 * syw + z2 * cyw;
    return g2b(cx + x3 * scale, cy + y2 * scale, cz + z3 * scale);
  };
  const segs = 20, rings = 3;
  const centerIdx = mb.verts.length;
  mb.verts.push(xf(0, 0, 0.04));
  const ringIds = [];
  for (let r = 1; r <= rings; r++) {
    const rt = r / rings;
    const row = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU;
      // 5 distinct serrated lobes facing outward/down
      const lobe = 0.62 + 0.34 * Math.pow(Math.max(0, Math.cos((a - Math.PI * 0.5) * 2.5)), 0.7) + 0.06 * Math.cos(a * 15);
      const rad = lobe * rt;
      const cup = -0.09 * rt * rt + 0.05 * Math.cos(a * 5) * rt;
      row.push(mb.verts.length);
      mb.verts.push(xf(Math.cos(a) * rad, Math.sin(a) * rad, cup));
    }
    ringIds.push(row);
  }
  for (let i = 0; i < segs; i++) {
    const ni = (i + 1) % segs;
    mb.faces.push([centerIdx, ringIds[0][i], ringIds[0][ni]]);
  }
  for (let r = 0; r < rings - 1; r++) {
    for (let i = 0; i < segs; i++) {
      const ni = (i + 1) % segs;
      mb.faces.push([ringIds[r][i], ringIds[r + 1][i], ringIds[r + 1][ni], ringIds[r][ni]]);
    }
  }
}
function exportGlb(objs, fileName) {
  selectOnly(objs);
  bpy.ops.export_scene.gltf({
    filepath: outDir + '/' + fileName,
    export_format: 'GLB', use_selection: true, export_yup: true,
    export_apply: true, export_texcoords: true, export_normals: true, export_materials: 'EXPORT',
  });
}

const results = {};

// 1) temple_golden_vine_cluster_sculpt.glb (top stem [0,0,0], hanging to y~-1.55, +Z forward)
clearScene();
{
  const goldMat = makeMat('vine_gold_chase', [0.89, 0.70, 0.28, 1.0], 0.96, 0.26);
  const solidMb = { verts: [], faces: [] };
  const leafMb = { verts: [], faces: [] };

  // Gnarly hanging vine stem + 2 spiraling tendrils
  addTube(solidMb, [[0, 0.08, 0], [0.04, -0.14, 0.03], [-0.02, -0.58, 0.02], [0, -1.24, 0]], (t) => lerp(0.058, 0.022, t), 8);
  for (const s of [-1, 1]) {
    const tendril = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      tendril.push([s * (0.28 + Math.sin(t * TAU * 1.4) * 0.14), -0.02 - t * 0.36, 0.12 + Math.cos(t * TAU * 1.4) * 0.10]);
    }
    addTube(solidMb, tendril, (t) => lerp(0.022, 0.008, t), 6);
  }
  // 2 crowning sculpted 5-lobed grape leaves (*Alei Gefen*)
  addGrapeLeaf(leafMb, -0.34, 0.06, 0.16, 0.34, 0.32, -0.25, 0.35);
  addGrapeLeaf(leafMb,  0.34, 0.04, 0.18, 0.32, -0.30, -0.22, -0.38);

  // Recessed inner solid core so zero gaps show behind berries
  addEllipsoid(solidMb, 0, -0.66, 0, 0.24, 0.50, 0.20, 6, 8);
  // ~52 varied plump oval chased-gold grapes + side sub-cluster
  const rows = [
    { y: -0.18, r: 0.33, n: 8, rad: 0.125 },
    { y: -0.36, r: 0.35, n: 8, rad: 0.126 },
    { y: -0.54, r: 0.30, n: 7, rad: 0.122 },
    { y: -0.72, r: 0.24, n: 6, rad: 0.118 },
    { y: -0.90, r: 0.19, n: 5, rad: 0.112 },
    { y: -1.07, r: 0.13, n: 4, rad: 0.105 },
    { y: -1.24, r: 0.08, n: 3, rad: 0.098 },
  ];
  for (let ri = 0; ri < rows.length; ri++) {
    const rw = rows[ri];
    for (let i = 0; i < rw.n; i++) {
      const a = (i / rw.n) * TAU + ri * 0.42;
      const jit = Math.sin(i * 11.3 + ri * 5.7) * 0.022;
      addEllipsoid(solidMb, Math.cos(a) * rw.r + jit, rw.y + jit * 0.4, Math.sin(a) * rw.r, rw.rad * 0.96, rw.rad * 1.12, rw.rad * 0.96, 6, 8);
    }
  }
  addEllipsoid(solidMb, 0, -1.40, 0, 0.105, 0.125, 0.105, 6, 8);
  for (const [x, y, z, r] of [
    [0.42, -0.22, 0.14, 0.115], [0.52, -0.36, 0.08, 0.112], [0.46, -0.49, 0.15, 0.108],
    [0.54, -0.56, 0.02, 0.100], [0.46, -0.68, 0.08, 0.095],
  ]) addEllipsoid(solidMb, x, y, z, r * 0.95, r * 1.10, r * 0.95, 6, 8);

  const solidObj = finalizeObj('vine_solid', solidMb, goldMat, { uvTile: 1.2 });
  const leafObj = finalizeObj('vine_leaves', leafMb, goldMat, { solidify: 0.022, uvTile: 1.2 });
  const joined = joinObjs([solidObj, leafObj], 'golden_vine_cluster');
  exportGlb([joined], 'temple_golden_vine_cluster_sculpt.glb');
  results.golden_vine = joined.data.polygons.length;
}

// 2) temple_palm_relief_sculpt.glb (base [0,0,0], rising to y~9.7, +Z relief, ZERO snowman beads!)
clearScene();
{
  const palmMat = makeMat('palm_carved_gold', [0.88, 0.69, 0.30, 1.0], 0.94, 0.30);
  const trunkMb = { verts: [], faces: [] };
  const bladeMb = { verts: [], faces: [] };

  // Continuous tapered half-round trunk (matching palmGeometry(0) width/depth!)
  const tSegs = 12, tRows = 10;
  const tRings = [];
  for (let i = 0; i <= tRows; i++) {
    const t = i / tRows;
    const y = lerp(0.0, 6.82, t);
    const flare = i === 0 ? 1.0 : i === 1 ? 0.72 : lerp(0.50, 0.36, (t - 0.1) / 0.9);
    const rx = Math.max(0.36, flare);
    const rz = lerp(0.38, 0.56, t);
    const row = [];
    for (let j = 0; j <= tSegs; j++) {
      const a = (j / tSegs) * Math.PI; // front half (+Z, cos:+1 -> -1)
      row.push(trunkMb.verts.length);
      trunkMb.verts.push(g2b(Math.cos(a) * rx, y, Math.sin(a) * rz));
    }
    tRings.push(row);
  }
  for (let i = 0; i < tRows; i++) {
    for (let j = 0; j < tSegs; j++) {
      trunkMb.faces.push([tRings[i][j], tRings[i][j + 1], tRings[i + 1][j + 1], tRings[i + 1][j]]);
    }
  }
  // Back cap so trunk stays closed from side views
  for (let i = 0; i < tRows; i++) {
    trunkMb.faces.push([tRings[i][tSegs], tRings[i][0], tRings[i + 1][0], tRings[i + 1][tSegs]]);
  }
  // Carved interlocking diamond-chevron petiole bark scales (*Timoros*) spiraling flush across the front face
  for (let row = 0; row < 14; row++) {
    const y = 0.82 + row * 0.42;
    const t = y / 6.82;
    const rx = lerp(0.50, 0.36, t);
    const rz = lerp(0.41, 0.56, t);
    const nCol = 6;
    for (let col = 0; col < nCol; col++) {
      const u = (col + (row % 2) * 0.5) / nCol;
      if (u < 0.12 || u > 0.88) continue;
      const a = u * Math.PI;
      const cx = Math.cos(a) * rx * 0.98, cz = Math.sin(a) * rz * 1.00;
      const nx = Math.cos(a), nz = Math.sin(a);
      const tx = -nz, tz = nx;
      const w = 0.20, h = 0.24, lift = 0.042;
      const b0 = trunkMb.verts.length;
      trunkMb.verts.push(
        g2b(cx, y - h * 0.5, cz),
        g2b(cx + tx * w, y + h * 0.12, cz + tz * w),
        g2b(cx + nx * lift, y + h * 0.45, cz + nz * lift),
        g2b(cx - tx * w, y + h * 0.12, cz - tz * w),
        g2b(cx + nx * 0.02, y - h * 0.10, cz + nz * 0.02),
      );
      trunkMb.faces.push([b0 + 0, b0 + 1, b0 + 4], [b0 + 1, b0 + 2, b0 + 4], [b0 + 2, b0 + 3, b0 + 4], [b0 + 3, b0 + 0, b0 + 4]);
    }
  }
  // Flared carved collar ring at crown base
  addEllipsoid(trunkMb, 0, 6.72, 0.14, 0.52, 0.22, 0.48, 5, 10);

  // 11 sweeping arched multi-leaflet palm fronds (exact graceful fan of palmGeometry(0))
  const count = 11;
  for (let i = 0; i < count; i++) {
    const lean = ((i / (count - 1)) * 2 - 1) * 2.0;
    const fLen = 3.05 - Math.abs(lean) * 0.22;
    const front = 0.26 - Math.abs(lean) * 0.08;
    const ribPt = (t) => {
      const a = lean * (0.55 + 0.55 * t);
      return [Math.sin(a) * fLen * t * 0.82, 6.72 + Math.cos(a) * fLen * t * 1.02, front + 0.20 * Math.sin(Math.PI * (0.12 + t * 0.88))];
    };
    const pts = [];
    for (let k = 0; k <= 7; k++) pts.push(ribPt(k / 7));
    addTube(trunkMb, pts, (t) => lerp(0.068, 0.016, t), 6);

    // 8 pairs of continuous lush curved tapering lancet leaflet blades per frond!
    for (let k = 1; k <= 8; k++) {
      const t = 0.12 + (k / 8) * 0.82;
      const p0 = ribPt(Math.max(0, t - 0.04)), p1 = ribPt(Math.min(1, t + 0.04)), p = ribPt(t);
      const tx = p1[0] - p0[0], ty = p1[1] - p0[1], tz = p1[2] - p0[2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      const nx = ty / tl, ny = -tx / tl; // outward perpendicular in XY plane
      const bLen = 0.68 * Math.pow(Math.sin(Math.PI * (0.14 + t * 0.78)), 0.70);
      const bWid = 0.145;
      for (const s of [-1, 1]) {
        const dir = [s * nx * 0.92 + (tx / tl) * 0.42, s * ny * 0.92 + (ty / tl) * 0.42, -0.18];
        const side = [tx / tl, ty / tl, tz / tl];
        addBlade(bladeMb, p, dir, side, bLen, bWid, 0.14, 0.032, 3);
      }
    }
  }
  // 2 hanging date clusters (*Ashkolos Temarim*) tucked under the crown
  for (const s of [-1, 1]) {
    addTube(trunkMb, [[s * 0.24, 6.68, 0.22], [s * 0.56, 6.45, 0.26], [s * 0.68, 5.95, 0.28]], (t) => lerp(0.045, 0.022, t), 6);
    for (let k = 0; k < 6; k++) {
      const a = k * 1.1;
      addEllipsoid(trunkMb, s * (0.58 + Math.cos(a) * 0.16), 6.08 - k * 0.09, 0.28 + Math.sin(a) * 0.10, 0.095, 0.135, 0.095, 5, 6);
    }
  }
  const trunkObj = finalizeObj('palm_trunk', trunkMb, palmMat, { uvTile: 2.0 });
  const bladeObj = finalizeObj('palm_fronds', bladeMb, palmMat, { solidify: 0.032, uvTile: 2.0 });
  const joined = joinObjs([trunkObj, bladeObj], 'palm_relief_sculpt');
  exportGlb([joined], 'temple_palm_relief_sculpt.glb');
  results.palm_relief = joined.data.polygons.length;
}

// 3) ritual_arba_minim_sculpt.glb (bound sword-blade Lulav + koishiklech + triple-whorled Hadassim + drooping Aravos + bumpy gartel/pitom Esrog)
clearScene();
{
  const lulavMat = makeMat('lulav_palm_mat', [0.34, 0.54, 0.18, 1.0], 0.0, 0.62);
  const strawMat = makeMat('koishiklech_mat', [0.74, 0.62, 0.34, 1.0], 0.0, 0.78);
  const myrtleMat = makeMat('hadas_myrtle_mat', [0.14, 0.36, 0.13, 1.0], 0.0, 0.66);
  const willowMat = makeMat('aravah_willow_mat', [0.30, 0.44, 0.20, 1.0], 0.0, 0.72);
  const esrogMat = makeMat('esrog_citron_mat', [0.90, 0.78, 0.16, 1.0], 0.0, 0.42);

  const lulavMb = { verts: [], faces: [] };
  const ringMb = { verts: [], faces: [] };
  const hadasMb = { verts: [], faces: [] };
  const hadasStemMb = { verts: [], faces: [] };
  const aravahMb = { verts: [], faces: [] };
  const aravahStemMb = { verts: [], faces: [] };
  const esrogMb = { verts: [], faces: [] };

  // Closed green Lulav spine + 14 tightly folded sword-blade leaflets meeting at closed tiyomes tip!
  addTube(lulavMb, [[0, 0, 0], [0, 0.30, 0], [0, 0.62, 0.01], [0, 0.90, 0.015]], (t) => lerp(0.022, 0.005, t), 8);
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const baseY = 0.20 + Math.floor(i / 2) * 0.068;
    const bLen = Math.min(0.42, 0.92 - baseY);
    addBlade(lulavMb, [side * 0.011, baseY, (i % 3 - 1) * 0.004], [side * 0.08, 1.0, 0.02], [0, 0, 1], bLen, 0.016, 0.008, 0.006, 4);
  }
  // 3 braided koishiklech palm-strip binding collars
  for (const ry of [0.11, 0.19, 0.27]) {
    const pts = [];
    for (let k = 0; k <= 16; k++) {
      const a = (k / 16) * TAU;
      pts.push([Math.cos(a) * 0.044, ry + Math.sin(a * 4) * 0.003, Math.sin(a) * 0.036]);
    }
    addTube(ringMb, pts, 0.009, 6, false, false);
  }
  // 3 Hadassim (right +X, triple-whorled pointed oval myrtle blades fanning outward ~38 deg)
  for (let h = 0; h < 3; h++) {
    const ox = 0.030 + h * 0.012, oz = (h - 1) * 0.014;
    addTube(hadasStemMb, [[ox, 0.05, oz], [ox + 0.014, 0.42, oz]], [0.0048, 0.0028], 6);
    for (let k = 0; k < 8; k++) {
      const ly = 0.13 + k * 0.035;
      const sx = ox + 0.014 * ((ly - 0.05) / 0.37);
      for (let w = 0; w < 3; w++) {
        const wa = (w / 3) * TAU + k * 0.45;
        const dx = Math.cos(wa) * 0.65, dz = Math.sin(wa) * 0.65;
        addBlade(hadasMb, [sx, ly, oz], [dx, 0.76, dz], [-dz, 0, dx], 0.046, 0.015, 0.007, 0.004, 3);
      }
    }
  }
  // 2 Aravos (left -X, reddish-brown twigs with slender elongated drooping willow leaf blades)
  for (let a = 0; a < 2; a++) {
    const ox = -0.032 - a * 0.012, oz = (a - 0.5) * 0.018;
    addTube(aravahStemMb, [[ox, 0.05, oz], [ox - 0.014, 0.39, oz]], [0.0048, 0.0028], 6);
    for (let k = 0; k < 7; k++) {
      const ly = 0.13 + k * 0.038;
      const sx = ox - 0.014 * ((ly - 0.05) / 0.34);
      const s = k % 2 === 0 ? 1 : -1;
      addBlade(aravahMb, [sx, ly, oz], [s * 0.52, 0.68, (k % 3 - 1) * 0.25], [0, 0, 1], 0.072, 0.011, 0.022, 0.003, 4);
    }
  }
  // Authentic bumpy pear/teardrop Esrog with equatorial gartel waist + oketz scar + woody pitom & shoshanta
  const ex = -0.15, ez = 0.035;
  {
    const lat = 16, lon = 20;
    const top = esrogMb.verts.length; esrogMb.verts.push(g2b(ex, 0.188, ez));
    const rings = [];
    for (let i = 1; i < lat; i++) {
      const v = i / lat;
      const th = v * Math.PI, st = Math.sin(th), ct = Math.cos(th);
      // Teardrop crown taper + subtle equatorial gartel waist at v ~ 0.42
      const taper = 1.0 - 0.28 * Math.pow(Math.max(0, 0.5 - v) * 2, 1.4);
      const gartel = 1.0 - 0.065 * Math.exp(-Math.pow((v - 0.42) / 0.08, 2));
      const row = [];
      for (let j = 0; j < lon; j++) {
        const ph = (j / lon) * TAU;
        const bumps = 1.0 + 0.048 * (0.55 * Math.sin(ph * 7 + v * 19) + 0.45 * Math.cos(ph * 11 - v * 23));
        const rx = 0.054 * st * taper * gartel * bumps;
        const rz = 0.054 * st * taper * gartel * bumps;
        row.push(esrogMb.verts.length);
        esrogMb.verts.push(g2b(ex + Math.cos(ph) * rx, 0.098 + ct * 0.090, ez + Math.sin(ph) * rz));
      }
      rings.push(row);
    }
    const bot = esrogMb.verts.length; esrogMb.verts.push(g2b(ex, 0.012, ez));
    for (let j = 0; j < lon; j++) {
      const jn = (j + 1) % lon;
      esrogMb.faces.push([top, rings[0][jn], rings[0][j]]);
      esrogMb.faces.push([bot, rings[rings.length - 1][j], rings[rings.length - 1][jn]]);
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < lon; j++) {
        const jn = (j + 1) % lon;
        esrogMb.faces.push([rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j]]);
      }
    }
  }
  const pitomMb = { verts: [], faces: [] };
  addTube(pitomMb, [[ex, 0.180, ez], [ex, 0.212, ez]], [0.0085, 0.0055], 7); // pitom stem
  addEllipsoid(pitomMb, ex, 0.216, ez, 0.0095, 0.0090, 0.0095, 5, 8); // shoshanta crown

  const objs = [
    finalizeObj('arba_lulav', lulavMb, lulavMat, { solidify: 0.0038, uvTile: 0.6 }),
    finalizeObj('arba_koishiklech', ringMb, strawMat, { uvTile: 0.4 }),
    finalizeObj('arba_hadas_leaves', hadasMb, myrtleMat, { solidify: 0.0028, uvTile: 0.4 }),
    finalizeObj('arba_hadas_stems', hadasStemMb, strawMat, { uvTile: 0.4 }),
    finalizeObj('arba_aravah_leaves', aravahMb, willowMat, { solidify: 0.0028, uvTile: 0.4 }),
    finalizeObj('arba_aravah_stems', aravahStemMb, strawMat, { uvTile: 0.4 }),
    finalizeObj('arba_esrog', esrogMb, esrogMat, { uvTile: 0.4 }),
    finalizeObj('arba_pitom', pitomMb, strawMat, { uvTile: 0.2 }),
  ];
  exportGlb(objs, 'ritual_arba_minim_sculpt.glb');
  results.arba_minim = objs.reduce((s, o) => s + o.data.polygons.length, 0);
}

// Isolated 9-panel Blender 5.3 CPU Cycles + OIDN QA contact sheet
if (${!opts['skip-qa']}) {
  clearScene();
  C.scene.render.engine = 'CYCLES';
  C.scene.cycles.device = 'CPU';
  C.scene.cycles.samples = 16;
  C.scene.cycles.use_denoising = true;
  C.scene.cycles.denoiser = 'OPENIMAGEDENOISE';
  C.scene.view_settings.view_transform = 'AgX';
  const world = D.worlds.new('QaWorld'); world.use_nodes = true;
  world.node_tree.nodes.get('Background').inputs.get('Color').default_value = [0.76, 0.80, 0.86, 1.0];
  world.node_tree.nodes.get('Background').inputs.get('Strength').default_value = 0.9;
  C.scene.world = world;
  const sunD = D.lights.new('Sun', { type: 'SUN' }); sunD.energy = 3.2; sunD.color = [1.0, 0.95, 0.86];
  const sun = D.objects.new('Sun', sunD); sun.rotation_euler = [0.85, 0.25, -0.60]; C.scene.collection.objects.link(sun);
  const cases = [
    ['Golden Vine', 'temple_golden_vine_cluster_sculpt.glb', -0.72, 2.5],
    ['Palm Relief', 'temple_palm_relief_sculpt.glb', 4.8, 12.2],
    ['Arba Minim', 'ritual_arba_minim_sculpt.glb', 0.44, 1.38],
  ];
  const views = [];
  for (let i = 0; i < cases.length; i++) {
    const [lbl, file, cz, dist] = cases[i];
    const xOff = i * 48.0;
    const before = new Set(Array.from(D.objects));
    bpy.ops.import_scene.gltf({ filepath: outDir + '/' + file });
    for (const o of Array.from(D.objects)) if (!before.has(o) && !o.parent) o.location = [o.location[0] + xOff, o.location[1], o.location[2]];
    views.push({ label: lbl + ' front', location: [xOff, -dist, cz], target: [xOff, 0, cz], lens: 50 });
    views.push({ label: '3/4', location: [xOff + dist * 0.65, -dist * 0.75, cz + dist * 0.15], target: [xOff, 0, cz], lens: 50 });
    views.push({ label: 'side', location: [xOff + dist, 0, cz], target: [xOff, 0, cz], lens: 50 });
  }
  await ba.render.contact_sheet({ path: outDir + '/botanicals-sheet.png', preset: 'scene', tile_width: 320, tile_height: 300, views });
}
return results;
`;
}

async function main() {
  await fs.mkdir(QA_DIR, { recursive: true });
  const jsPath = path.join(TMP_DIR, 'author_botanicals.js');
  fsSync.writeFileSync(jsPath, makeBlenderScript());
  try {
    runBa(['session.reset']);
    const out = runBa(['script.run', '--root', TMP_DIR, '--path', jsPath, '--timeout_ms', '240000']);
    console.log(out);
    for (const nm of ['temple_golden_vine_cluster_sculpt', 'temple_palm_relief_sculpt', 'ritual_arba_minim_sculpt']) {
      await fs.copyFile(path.join(TMP_DIR, `${nm}.glb`), path.join(OUT_DIR, `${nm}.glb`));
    }
    if (!opts['skip-qa']) {
      await fs.copyFile(path.join(TMP_DIR, 'botanicals-sheet.png'), path.join(QA_DIR, 'botanicals-sheet.png'));
      console.log(`Saved QA sheet: ${path.join(QA_DIR, 'botanicals-sheet.png')}`);
    }
  } finally {
    try { runBa(['session.shutdown']); } catch { /* ignore */ }
  }
}

async function run() {
  TMP_DIR = fsSync.mkdtempSync(path.join(os.tmpdir(), 'mikdash-baku-'));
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
