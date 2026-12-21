#!/usr/bin/env node
/**
 * Author 4 modular sculpted organic hero asset masters in headless Blender 5.3 via Baku
 * (CPU-only, clean `session.shutdown` on exit):
 *   - assets-src/models/temple_rosette_sculpt.glb     (radius 1.0, facing +Z in glTF Y-up)
 *   - assets-src/models/temple_pomegranate_sculpt.glb (y in [-1.0, 1.4], closed calyx per Rambam Klei HaMikdash 9:4)
 *   - assets-src/models/judean_olive_sculpt.glb       (bark + canopy meshes, y in [0, ~5.3])
 *   - assets-src/models/judean_cypress_sculpt.glb     (bark + canopy meshes, y in [0, ~11.2])
 *
 * Strictly uses organic node/mesh/material names so `scripts/compile-hero-assets.mjs`
 * accepts every master without architectural-word collisions.
 *
 * Usage:
 *   node scripts/baku/author-hero-ornaments.mjs
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_DIR = path.join(ROOT, 'assets-src/models');
const QA_DIR = path.join(os.tmpdir(), 'baku-ornaments-qa');
/** Scratch folder of this run. `run()` makes it and removes it. */
let TMP_DIR = '';
const SESSION = 'author-ornaments';
const BA_BIN = process.env.BA_BIN || (fsSync.existsSync('/home/ml/.local/bin/ba') ? '/home/ml/.local/bin/ba' : 'ba');
const BA_ENV = { ...process.env, BAKU_RUNTIME_DIR: process.env.BAKU_RUNTIME_DIR || '/tmp/baku' };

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
const outDir = ${JSON.stringify(TMP_DIR)};
const qaDir = ${JSON.stringify(TMP_DIR)};

function clearScene() {
  const objs = Array.from(D.objects);
  for (const o of objs) D.objects.remove(o, { do_unlink: true });
  for (const m of Array.from(D.meshes)) if (m.users === 0) D.meshes.remove(m);
  for (const m of Array.from(D.materials)) if (m.users === 0) D.materials.remove(m);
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

function createMeshObj(name, verts, faces, uvs, mat, smooth = true) {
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

function applyModifiers(obj) {
  bpy.ops.object.select_all({ action: 'DESELECT' });
  obj.select_set(true);
  C.view_layer.objects.active = obj;
  for (const mod of Array.from(obj.modifiers)) {
    bpy.ops.object.modifier_apply({ modifier: mod.name });
  }
}

function joinObjects(objs, name) {
  bpy.ops.object.select_all({ action: 'DESELECT' });
  for (const o of objs) o.select_set(true);
  C.view_layer.objects.active = objs[0];
  if (objs.length > 1) bpy.ops.object.join();
  const joined = C.view_layer.objects.active;
  joined.name = name;
  joined.data.name = name;
  return joined;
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

function addLatheMesh(mb, profile, segs, offset = [0, 0, 0], axis = 'z', lobeAmp = 0, lobeCount = 0, waveAmp = 0) {
  const nR = profile.length;
  const capStart = profile[0][0] <= 0.025;
  const capEnd = profile[nR - 1][0] <= 0.025;
  const jStart = capStart ? 1 : 0;
  const jEnd = capEnd ? nR - 1 : nR;
  const ringCount = jEnd - jStart;
  const toPt = (r, a, h) => {
    const ca = Math.cos(a), sa = Math.sin(a);
    let x = r * ca, y = r * sa, z = h;
    if (axis === '-y') {
      // Rotate Z-up lathe so +Z faces Blender -Y (glTF +Z)
      x = r * ca; y = -h; z = r * sa;
    }
    return [x + offset[0], y + offset[1], z + offset[2]];
  };
  let startPole = -1;
  if (capStart) {
    startPole = mb.verts.length;
    mb.verts.push(toPt(0, 0, profile[0][1]));
  }
  const base = mb.verts.length;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const lobe = 1 + lobeAmp * Math.cos(lobeCount * a);
    for (let j = jStart; j < jEnd; j++) {
      const [r0, h] = profile[j];
      const wave = 1 + waveAmp * Math.sin(j * 1.4 + a * 3.0);
      const r = Math.max(0.002, r0 * lobe * wave);
      mb.verts.push(toPt(r, a, h));
    }
  }
  let endPole = -1;
  if (capEnd) {
    endPole = mb.verts.length;
    mb.verts.push(toPt(0, 0, profile[nR - 1][1]));
  }
  for (let i = 0; i < segs; i++) {
    const ni = (i + 1) % segs;
    for (let k = 0; k < ringCount - 1; k++) {
      const a = base + i * ringCount + k;
      const b = base + ni * ringCount + k;
      const c = base + ni * ringCount + k + 1;
      const d = base + i * ringCount + k + 1;
      mb.faces.push([a, b, c, d]);
    }
    if (capStart && ringCount > 0) {
      const a = base + i * ringCount;
      const b = base + ni * ringCount;
      mb.faces.push([startPole, b, a]);
    }
    if (capEnd && ringCount > 0) {
      const c = base + ni * ringCount + (ringCount - 1);
      const d = base + i * ringCount + (ringCount - 1);
      mb.faces.push([endPole, d, c]);
    }
  }
}

function addSphereBlob(mb, center, radii, uSegs = 12, vSegs = 8, seed = 0, bump = 0.14) {
  const northPole = mb.verts.length;
  mb.verts.push([center[0], center[1], center[2] + radii[2]]);
  const base = mb.verts.length;
  const ringCount = vSegs - 1;
  for (let j = 1; j < vSegs; j++) {
    const v = j / vSegs;
    const theta = v * Math.PI;
    const st = Math.sin(theta), ct = Math.cos(theta);
    for (let i = 0; i < uSegs; i++) {
      const u = i / uSegs;
      const phi = u * Math.PI * 2;
      const cp = Math.cos(phi), sp = Math.sin(phi);
      const n = 1 + bump * (
        0.55 * Math.sin(phi * 3 + seed + theta * 2.5) +
        0.45 * Math.cos(phi * 5 - theta * 3.2 + seed * 1.7)
      );
      mb.verts.push([
        center[0] + st * cp * radii[0] * n,
        center[1] + st * sp * radii[1] * n,
        center[2] + ct * radii[2] * n,
      ]);
    }
  }
  const southPole = mb.verts.length;
  mb.verts.push([center[0], center[1], center[2] - radii[2]]);

  for (let i = 0; i < uSegs; i++) {
    const ni = (i + 1) % uSegs;
    mb.faces.push([northPole, base + i, base + ni]);
  }
  for (let r = 0; r < ringCount - 1; r++) {
    for (let i = 0; i < uSegs; i++) {
      const ni = (i + 1) % uSegs;
      const a = base + r * uSegs + i;
      const b = base + r * uSegs + ni;
      const c = base + (r + 1) * uSegs + ni;
      const d = base + (r + 1) * uSegs + i;
      mb.faces.push([a, d, c, b]);
    }
  }
  const lastBase = base + (ringCount - 1) * uSegs;
  for (let i = 0; i < uSegs; i++) {
    const ni = (i + 1) % uSegs;
    mb.faces.push([southPole, lastBase + ni, lastBase + i]);
  }
}

function addTube(mb, pts, radii, segs = 8, closedLoop = false) {
  const base = mb.verts.length;
  const nP = pts.length;
  for (let j = 0; j < nP; j++) {
    const p = pts[j];
    const prev = closedLoop ? pts[(j - 1 + nP) % nP] : pts[Math.max(0, j - 1)];
    const next = closedLoop ? pts[(j + 1) % nP] : pts[Math.min(nP - 1, j + 1)];
    let tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    const up = Math.abs(tz) > 0.9 ? [1, 0, 0] : [0, 0, 1];
    let rx = up[1] * tz - up[2] * ty, ry = up[2] * tx - up[0] * tz, rz = up[0] * ty - up[1] * tx;
    const rl = Math.hypot(rx, ry, rz) || 1;
    rx /= rl; ry /= rl; rz /= rl;
    const bx = ty * rz - tz * ry, by = tz * rx - tx * rz, bz = tx * ry - ty * rx;
    const rad = radii[j];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      mb.verts.push([
        p[0] + (rx * ca + bx * sa) * rad,
        p[1] + (ry * ca + by * sa) * rad,
        p[2] + (rz * ca + bz * sa) * rad,
      ]);
    }
  }
  const jLim = closedLoop ? nP : nP - 1;
  for (let j = 0; j < jLim; j++) {
    const nj = (j + 1) % nP;
    for (let i = 0; i < segs; i++) {
      const ni = (i + 1) % segs;
      const a = base + j * segs + i;
      const b = base + j * segs + ni;
      const c = base + nj * segs + ni;
      const d = base + nj * segs + i;
      mb.faces.push([a, b, c, d]);
    }
  }
  if (!closedLoop) {
    const cStart = mb.verts.length;
    mb.verts.push([pts[0][0], pts[0][1], pts[0][2]]);
    const cEnd = mb.verts.length;
    mb.verts.push([pts[nP - 1][0], pts[nP - 1][1], pts[nP - 1][2]]);
    const endBase = base + (nP - 1) * segs;
    for (let i = 0; i < segs; i++) {
      const ni = (i + 1) % segs;
      mb.faces.push([cStart, base + ni, base + i]);
      mb.faces.push([cEnd, endBase + i, endBase + ni]);
    }
  }
}

const results = {};

// ---------------------------------------------------------------------------
// 1. temple_rosette_sculpt.glb (radius 1.0, facing Blender -Y -> glTF +Z)
// ---------------------------------------------------------------------------
clearScene();
C.scene.name = 'rosette_scene';
{
  const goldMat = makeMat('gold_chase', [0.89, 0.69, 0.30, 1.0], 0.96, 0.28);
  const mb = { verts: [], faces: [] };

  const addPetal = (angle, len, width, depthOffset, curlBack, grooveDepth, nR = 7, nC = 5) => {
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const base = mb.verts.length;
    for (let ir = 0; ir <= nR; ir++) {
      const t = ir / nR;
      const r = 0.19 + t * (len - 0.19);
      const w = width * Math.pow(Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.86)), 0.72) * (1 - 0.12 * t * t);
      const arch = Math.sin(t * Math.PI * 0.84) * 0.25 - Math.pow(Math.max(0, t - 0.68) / 0.32, 2) * curlBack;
      for (let ic = 0; ic <= nC; ic++) {
        const s = (ic / nC) * 2 - 1;
        // Raised outer petal lip + recessed mid-vein groove
        const rim = Math.pow(Math.abs(s), 1.4) * 0.068 * Math.sin(t * Math.PI);
        const midGroove = Math.exp(-s * s * 10.0) * grooveDepth * Math.sin(t * Math.PI);
        const yDepth = -(depthOffset + arch + rim - midGroove);
        const perp = s * w;
        mb.verts.push([
          ca * r - sa * perp,
          yDepth,
          sa * r + ca * perp,
        ]);
      }
    }
    const stride = nC + 1;
    for (let ir = 0; ir < nR; ir++) {
      for (let ic = 0; ic < nC; ic++) {
        const a = base + ir * stride + ic;
        const b = a + 1;
        const c = a + stride + 1;
        const d = a + stride;
        mb.faces.push([a, d, c, b]);
      }
    }
  };

  // 8 primary double-curved lotus petals + 8 recessed alternating inner sepals (watertight manifold)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addPetal(a, 1.0, 0.34, 0.055, 0.13, 0.045, 5, 4);
    addPetal(a + Math.PI / 8, 0.72, 0.20, 0.022, 0.05, 0.02, 4, 3);
  }
  const petalsObj = createMeshObj('rosette_petals', mb.verts, mb.faces, boxUVs(mb.verts, mb.faces, 1.2), goldMat, true);
  const solid = petalsObj.modifiers.new('Solidify', { type: 'SOLIDIFY' });
  solid.thickness = 0.032;
  solid.offset = -1.0;
  solid.use_rim = true;
  const sub = petalsObj.modifiers.new('Smooth', { type: 'SUBSURF' });
  sub.levels = 1;
  sub.render_levels = 1;
  applyModifiers(petalsObj);
  recalcNormalsOutward(petalsObj);

  const cmb = { verts: [], faces: [] };
  // Domed central boss facing Blender -Y (glTF +Z), closed cleanly at both poles
  addLatheMesh(cmb, [
    [0.0, 0.0], [0.24, 0.0], [0.26, 0.06], [0.23, 0.13], [0.16, 0.20], [0.07, 0.24], [0.0, 0.25],
  ], 24, [0, 0, 0], '-y');
  // 12 beaded filigree ring pearls around boss (no subsurf — already smooth, pole-capped spheres)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    addSphereBlob(cmb, [Math.cos(a) * 0.255, -0.10, Math.sin(a) * 0.255], [0.036, 0.032, 0.036], 8, 4, i, 0.04);
  }
  // Thin backing disk tucked strictly behind the sepals (-0.04..-0.006 behind z=0), capped on both sides
  addLatheMesh(cmb, [[0.0, -0.04], [0.62, -0.04], [0.62, -0.006], [0.0, -0.006]], 24, [0, 0, 0], '-y');

  const centerObj = createMeshObj('rosette_center', cmb.verts, cmb.faces, boxUVs(cmb.verts, cmb.faces, 1.2), goldMat, true);
  recalcNormalsOutward(centerObj);

  const obj = joinObjects([petalsObj, centerObj], 'rosette_sculpt');
  results.temple_rosette_sculpt = await ba.export.glb({
    path: outDir + '/temple_rosette_sculpt.glb',
    objects: [obj.name],
  });
}

// ---------------------------------------------------------------------------
// 2. temple_pomegranate_sculpt.glb (y in [-1.0, 1.4], closed calyx bottom)
// ---------------------------------------------------------------------------
clearScene();
C.scene.name = 'pomegranate_scene';
{
  const bronzeMat = makeMat('bronze_cast', [0.71, 0.49, 0.24, 1.0], 0.92, 0.34);
  const mb = { verts: [], faces: [] };
  // Closed 6-lobed pomegranate body from bottom closed calyx (z=-1.0) to top stem neck (z=1.10)
  addLatheMesh(mb, [
    [0.015, -1.0], [0.22, -0.96], [0.44, -0.82], [0.72, -0.58], [0.92, -0.22],
    [0.95, 0.14], [0.83, 0.48], [0.60, 0.74], [0.34, 0.90], [0.24, 1.02], [0.18, 1.12], [0.015, 1.14],
  ], 24, [0, 0, 0], 'z', 0.055, 6, 0.015);
  // Closed 6-petal calyx crown (Rambam, Klei HaMikdash 9:4 — mouths shut) curving tightly inward at bottom
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    addTube(mb, [
      [ca * 0.22, sa * 0.22, -0.86],
      [ca * 0.18, sa * 0.18, -0.96],
      [ca * 0.08, sa * 0.08, -1.0],
    ], [0.085, 0.070, 0.032], 6);
  }
  // Top cast suspension ring rising to z=1.40 (closed torus, no seam duplicate)
  const ringPts = [];
  const ringRads = [];
  for (let i = 0; i < 14; i++) {
    const t = (i / 14) * Math.PI * 2;
    ringPts.push([Math.cos(t) * 0.16, 0, 1.24 + Math.sin(t) * 0.12]);
    ringRads.push(0.045);
  }
  addTube(mb, ringPts, ringRads, 8, true);

  const obj = createMeshObj('pomegranate_sculpt', mb.verts, mb.faces, boxUVs(mb.verts, mb.faces, 1.2), bronzeMat, true);
  const sub = obj.modifiers.new('Smooth', { type: 'SUBSURF' });
  sub.levels = 1;
  sub.render_levels = 1;
  applyModifiers(obj);
  recalcNormalsOutward(obj);
  results.temple_pomegranate_sculpt = await ba.export.glb({
    path: outDir + '/temple_pomegranate_sculpt.glb',
    objects: [obj.name],
  });
}

// ---------------------------------------------------------------------------
// 3. judean_olive_sculpt.glb (bark + canopy, y in [0, ~5.3])
// ---------------------------------------------------------------------------
clearScene();
C.scene.name = 'olive_scene';
{
  const barkMat = makeMat('olive_bark', [0.18, 0.14, 0.10, 1.0], 0.0, 0.94);
  const leafMat = makeMat('olive_foliage', [0.22, 0.25, 0.16, 1.0], 0.0, 0.88);
  const barkMb = { verts: [], faces: [] };
  const leafMb = { verts: [], faces: [] };

  // Gnarled twisted Mediterranean olive trunk
  addTube(barkMb, [
    [0.0, 0.0, 0.0],
    [0.08, 0.05, 0.65],
    [-0.06, -0.04, 1.35],
    [0.04, 0.08, 2.05],
    [0.02, -0.02, 2.55],
  ], [0.46, 0.34, 0.28, 0.24, 0.20], 9);

  // 4 asymmetric spreading boughs
  const boughs = [
    [[0.02, 0.0, 2.0], [0.65, 0.22, 2.65], [1.28, 0.42, 3.15]],
    [[-0.02, 0.0, 1.95], [-0.58, -0.30, 2.55], [-1.18, -0.52, 3.22]],
    [[0.04, 0.06, 2.15], [0.18, 0.68, 2.75], [0.32, 1.25, 3.20]],
    [[0.0, -0.04, 2.1], [-0.22, -0.68, 2.78], [-0.36, -1.24, 3.30]],
  ];
  for (const pts of boughs) addTube(barkMb, pts, [0.17, 0.12, 0.075], 7);

  // 10 organic sculpted crown clusters forming a wide, airy olive canopy
  const tufts = [
    [[0.0, 0.0, 3.85], [1.55, 1.48, 0.98], 0.5],
    [[1.32, 0.45, 3.25], [1.18, 1.08, 0.80], 1.7],
    [[-1.22, -0.48, 3.32], [1.22, 1.12, 0.84], 2.9],
    [[0.25, 1.22, 3.20], [1.08, 1.00, 0.78], 4.1],
    [[-0.32, -1.25, 3.40], [1.12, 1.04, 0.82], 5.3],
    [[0.85, -0.82, 3.55], [0.95, 0.92, 0.72], 6.5],
    [[-0.78, 0.88, 3.60], [0.98, 0.88, 0.70], 7.7],
    [[0.48, 0.35, 4.40], [0.96, 0.90, 0.68], 8.9],
    [[-0.55, -0.35, 4.32], [0.92, 0.86, 0.64], 10.1],
    [[1.55, -0.18, 2.98], [0.78, 0.74, 0.56], 11.3],
  ];
  for (const [c, r, s] of tufts) addSphereBlob(leafMb, c, r, 10, 7, s, 0.19);

  const barkObj = createMeshObj('bark', barkMb.verts, barkMb.faces, boxUVs(barkMb.verts, barkMb.faces, 1.0), barkMat, true);
  const leafObj = createMeshObj('canopy', leafMb.verts, leafMb.faces, boxUVs(leafMb.verts, leafMb.faces, 1.5), leafMat, true);
  recalcNormalsOutward(barkObj);
  recalcNormalsOutward(leafObj);
  results.judean_olive_sculpt = await ba.export.glb({
    path: outDir + '/judean_olive_sculpt.glb',
    objects: [barkObj.name, leafObj.name],
  });
}

// ---------------------------------------------------------------------------
// 4. judean_cypress_sculpt.glb (bark + canopy, y in [0, ~11.2])
// ---------------------------------------------------------------------------
clearScene();
C.scene.name = 'cypress_scene';
{
  const barkMat = makeMat('cypress_bark', [0.14, 0.10, 0.07, 1.0], 0.0, 0.95);
  const leafMat = makeMat('cypress_foliage', [0.09, 0.12, 0.06, 1.0], 0.0, 0.90);
  const barkMb = { verts: [], faces: [] };
  const leafMb = { verts: [], faces: [] };

  addTube(barkMb, [
    [0, 0, 0], [0.02, 0, 0.75], [-0.01, 0.01, 1.6], [0, 0, 3.0],
  ], [0.22, 0.17, 0.13, 0.08], 7);

  // Layered overlapping flame-spire foliage whorls tapering gracefully to y=11.1
  const layers = 11;
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const z = 1.25 + t * 9.05;
    const rad = Math.max(0.24, 1.06 * Math.pow(Math.sin(Math.PI * Math.pow(t * 0.90 + 0.08, 0.62)), 0.72) * (1 - t * 0.45));
    const rz = 0.85 + 0.45 * (1 - t);
    const offA = i * 2.399;
    const ox = Math.cos(offA) * rad * 0.14;
    const oy = Math.sin(offA) * rad * 0.14;
    addSphereBlob(leafMb, [ox, oy, z], [rad, rad * 0.92, rz], 10, 6, i * 1.9, 0.22);
  }
  addSphereBlob(leafMb, [0, 0, 10.65], [0.24, 0.24, 0.62], 8, 5, 22, 0.14);

  const barkObj = createMeshObj('bark', barkMb.verts, barkMb.faces, boxUVs(barkMb.verts, barkMb.faces, 1.0), barkMat, true);
  const leafObj = createMeshObj('canopy', leafMb.verts, leafMb.faces, boxUVs(leafMb.verts, leafMb.faces, 1.5), leafMat, true);
  recalcNormalsOutward(barkObj);
  recalcNormalsOutward(leafObj);
  results.judean_cypress_sculpt = await ba.export.glb({
    path: outDir + '/judean_cypress_sculpt.glb',
    objects: [barkObj.name, leafObj.name],
  });
}

// ---------------------------------------------------------------------------
// QA 4-tile Workbench contact sheet of all 4 masters laid out side-by-side
// ---------------------------------------------------------------------------
clearScene();
{
  const sheetPath = qaDir + '/ornaments-sheet.png';
  const imported = [
    { path: outDir + '/temple_rosette_sculpt.glb', loc: [-6, 0, 0.0], rot: [0, 0, 0] },
    { path: outDir + '/temple_pomegranate_sculpt.glb', loc: [-2, 0, 0.0], rot: [0, 0, 0] },
    { path: outDir + '/judean_olive_sculpt.glb', loc: [3, 0, 0], rot: [0, 0, 0] },
    { path: outDir + '/judean_cypress_sculpt.glb', loc: [9, 0, 0], rot: [0, 0, 0] },
  ];
  for (const item of imported) {
    const before = new Set(Array.from(D.objects));
    bpy.ops.import_scene.gltf({ filepath: item.path });
    for (const o of Array.from(D.objects)) {
      if (!before.has(o)) {
        o.location = [o.location[0] + item.loc[0], o.location[1] + item.loc[1], o.location[2] + item.loc[2]];
      }
    }
  }
  C.scene.render.engine = 'CYCLES';
  C.scene.cycles.device = 'CPU';
  C.scene.cycles.samples = 12;
  C.scene.cycles.use_denoising = false;
  C.scene.view_settings.view_transform = 'AgX';
  const qaWorld = D.worlds.new('QaWorld');
  qaWorld.use_nodes = true;
  qaWorld.node_tree.nodes.get('Background').inputs.get('Color').default_value = [0.65, 0.72, 0.84, 1.0];
  qaWorld.node_tree.nodes.get('Background').inputs.get('Strength').default_value = 0.9;
  C.scene.world = qaWorld;
  const qaSunData = D.lights.new('QaSun', { type: 'SUN' });
  qaSunData.energy = 3.5;
  qaSunData.color = [1.0, 0.90, 0.76];
  const qaSun = D.objects.new('QaSun', qaSunData);
  qaSun.rotation_euler = [0.75, 0.25, -0.55];
  C.scene.collection.objects.link(qaSun);
  await ba.render.contact_sheet({
    path: sheetPath,
    preset: 'scene',
    tile_width: 480,
    tile_height: 360,
    views: [
      { label: 'Rosette Front', location: [-6, -3.2, 0.0], target: [-6, 0, 0.0], lens: 50 },
      { label: 'Pomegranate', location: [-2, -3.6, 0.2], target: [-2, 0, 0.2], lens: 50 },
      { label: 'Olive', location: [3, -9.5, 2.8], target: [3, 0, 2.4], lens: 42 },
      { label: 'Cypress', location: [9, -15.5, 5.5], target: [9, 0, 5.4], lens: 42 },
    ],
  });
}

return results;
`;
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(QA_DIR, { recursive: true });
  const scriptPath = path.join(TMP_DIR, 'author-ornaments.js');
  await fs.writeFile(scriptPath, makeBlenderScript(), 'utf8');
  try {
    runBa(['session.reset']);
    const res = runBa(['script.run', '--root', TMP_DIR, '--path', scriptPath, '--timeout_ms', '300000']);
    for (const f of ['temple_rosette_sculpt.glb', 'temple_pomegranate_sculpt.glb', 'judean_olive_sculpt.glb', 'judean_cypress_sculpt.glb']) {
      await fs.copyFile(path.join(TMP_DIR, f), path.join(OUT_DIR, f));
    }
    await fs.copyFile(path.join(TMP_DIR, 'ornaments-sheet.png'), path.join(QA_DIR, 'ornaments-sheet.png'));
    console.log('Exported masters:', JSON.stringify(res.result, null, 2));
  } finally {
    try {
      execFileSync(BA_BIN, ['--session', SESSION, 'session.shutdown'], { env: BA_ENV, stdio: 'ignore' });
    } catch {
      // ignore if already stopped
    }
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
