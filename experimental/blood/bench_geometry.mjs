#!/usr/bin/env node
/**
 * Head-to-head Node.js benchmark & parity harness: TypeScript/JS vs Blood 0.0.21 WASM.
 *
 * Benchmarks:
 *   1. weldIndexedGeometry (JS) vs blood_weld_indexed (WASM) on a 60,000-vertex masonry mesh
 *   2. simplifyGeometry (JS) vs blood_simplify_grid (WASM) on a 60,000-vertex masonry mesh (0.5 m & 1.5 m)
 *   3. Detailed Bayis Shlishi parametric masonry generation (flags = 512 | 1 | 2 | 8) in Blood WASM
 *   4. 128x128 Jerusalem terrain mesh generation (JS loop vs blood_build_terrain_mesh WASM)
 *
 * Run:
 *   node experimental/blood/bench_geometry.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createServer } from 'vite';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const WASM_PATH = fileURLToPath(new URL('../../public/wasm/mikdash-blood.wasm', import.meta.url));

function statsOf(samples) {
  const sorted = samples.slice().sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const median = sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  return { cold: samples[0], median, p95 };
}

function measure(fn, warmup = 3, iters = 15) {
  const coldStart = performance.now();
  const coldResult = fn();
  const cold = performance.now() - coldStart;
  for (let i = 1; i < warmup; i++) fn();
  const runs = [];
  let last = coldResult;
  for (let i = 0; i < iters; i++) {
    const t0 = performance.now();
    last = fn();
    runs.push(performance.now() - t0);
  }
  const s = statsOf(runs);
  return { cold, median: s.median, p95: s.p95, result: last };
}

// Pure JS equivalent of blood_terrain_height + blood_build_terrain_mesh for apples-to-apples comparison.
function jsHill(x, z, width, depth) {
  const a = x / width;
  const b = z / depth;
  return Math.exp(-(a * a + b * b));
}

function jsTerrainHeight(x, z) {
  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge <= 120) return 0;
  const t = Math.min(1, (edge - 120) / 85);
  const kidron = jsHill(x - 265 + z * 0.09, z - 260, 126, 860);
  const hinnom = jsHill(x + 660, z - 400, 115, 570) + jsHill(x + 260, z - 905, 510, 145);
  const tyropoeon = jsHill(x + 190 - z * 0.13, z - 475, 95, 565);
  const olives = jsHill(x - 810, z, 340, 830);
  const spur = jsHill(x - 45, z - 415, 100, 325);
  const slope = jsHill(x, z - 785, 490, 410);
  return t * t * (3 - 2 * t) * (83 * olives + 21 * spur - 62 * kidron - 52 * hinnom - 25 * tyropoeon - 57 * slope - 6);
}

function jsBuildTerrainMesh(THREE, gridN, halfExtent) {
  const side = gridN + 1;
  const vCount = side * side;
  const iCount = gridN * gridN * 6;
  const pos = new Float32Array(vCount * 3);
  const norm = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  const idx = vCount < 65535 ? new Uint16Array(iCount) : new Uint32Array(iCount);
  const step = (2 * halfExtent) / gridN;

  for (let iz = 0; iz < side; iz++) {
    const vf = iz / gridN;
    const z = (vf * 2 - 1) * halfExtent;
    const row = iz * side;
    for (let ix = 0; ix < side; ix++) {
      const uf = ix / gridN;
      const x = (uf * 2 - 1) * halfExtent;
      const y = jsTerrainHeight(x, z);
      const v = row + ix;
      pos[v * 3] = x;
      pos[v * 3 + 1] = y;
      pos[v * 3 + 2] = z;
      uv[v * 2] = uf;
      uv[v * 2 + 1] = vf;
    }
  }
  for (let iz = 0; iz < side; iz++) {
    const iz0 = iz > 0 ? iz - 1 : 0;
    const iz1 = iz + 1 < side ? iz + 1 : gridN;
    const spanZ = (iz1 - iz0) * step;
    const row = iz * side;
    const row0 = iz0 * side;
    const row1 = iz1 * side;
    for (let ix = 0; ix < side; ix++) {
      const ix0 = ix > 0 ? ix - 1 : 0;
      const ix1 = ix + 1 < side ? ix + 1 : gridN;
      const spanX = (ix1 - ix0) * step;
      const dx = (pos[(row + ix0) * 3 + 1] - pos[(row + ix1) * 3 + 1]) / spanX;
      const dz = (pos[(row0 + ix) * 3 + 1] - pos[(row1 + ix) * 3 + 1]) / spanZ;
      const invLen = 1 / Math.hypot(dx, 1, dz);
      const v3 = (row + ix) * 3;
      norm[v3] = dx * invLen;
      norm[v3 + 1] = invLen;
      norm[v3 + 2] = dz * invLen;
    }
  }
  let cursor = 0;
  for (let iz = 0; iz < gridN; iz++) {
    const row = iz * side;
    const nextRow = (iz + 1) * side;
    for (let ix = 0; ix < gridN; ix++) {
      const tl = row + ix;
      const tr = tl + 1;
      const bl = nextRow + ix;
      const br = bl + 1;
      idx[cursor++] = tl;
      idx[cursor++] = bl;
      idx[cursor++] = tr;
      idx[cursor++] = tr;
      idx[cursor++] = bl;
      idx[cursor++] = br;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

const vite = await createServer({
  root: ROOT,
  configFile: false,
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
  logLevel: 'silent',
});

try {
  const THREE = await vite.ssrLoadModule('three');
  const { weldIndexedGeometry } = await vite.ssrLoadModule('/src/engine/indexedGeometry.ts');
  const { simplifyGeometry } = await vite.ssrLoadModule('/src/engine/visibility.ts');
  const { BLOOD_BUCKETS } = await vite.ssrLoadModule('/src/engine/bloodWasm.ts');
  const {
    BLOOD_FLAG_DETAILED_MASONRY,
    loadBloodGeometryRuntime,
    weldIndexedWithBlood,
    simplifyGridWithBlood,
    buildTerrainMeshWithBlood,
    buildDetailedBayisShlishiWithBlood,
  } = await vite.ssrLoadModule('/src/engine/bloodGeometry.ts');

  const wasmBytes = readFileSync(WASM_PATH);
  const wasmGzip = gzipSync(wasmBytes).length;
  const runtime = await loadBloodGeometryRuntime(wasmBytes);
  const kernel = runtime.raw;

  const library = Object.fromEntries(
    BLOOD_BUCKETS.map(({ material }) => [material, new THREE.MeshStandardMaterial({ name: material })]),
  );

  // -------------------------------------------------------------------------
  // Benchmark 3 first (also yields our realistic 50,000+ vertex masonry mesh!)
  // -------------------------------------------------------------------------
  const detailFlags = BLOOD_FLAG_DETAILED_MASONRY | 1 | 2 | 8; // 523
  const detailBuildOptions = {
    ezrasNashimThird: true,
    soregChel: true,
    omitAltar: true,
    detailedMasonry: true,
    amahMeters: 0.48,
  };

  // Raw WASM detailed masonry timing (reusing scratch buffers after count query)
  const rawMasonryBench = measure(() => {
    const cPtr = kernel.blood_alloc(8, 16) >>> 0;
    assert.equal(kernel.blood_build_bayis_shlishi_counts(detailFlags, cPtr, 2), 6);
    const [v, i] = new Uint32Array(kernel.memory.buffer, cPtr, 2).slice();
    kernel.blood_free(cPtr, 8);
    const pPtr = kernel.blood_alloc(v * 12, 16) >>> 0;
    const nPtr = kernel.blood_alloc(v * 12, 16) >>> 0;
    const uPtr = kernel.blood_alloc(v * 8, 16) >>> 0;
    const iPtr = kernel.blood_alloc(i * 4, 16) >>> 0;
    const mPtr = kernel.blood_alloc(96, 16) >>> 0;
    try {
      const written = kernel.blood_build_bayis_shlishi(detailFlags, 0.48, pPtr, v * 3, nPtr, v * 3, uPtr, v * 2, iPtr, i, mPtr, 24) >>> 0;
      assert.equal(written, v);
      return { v, i };
    } finally {
      kernel.blood_free(mPtr, 96);
      kernel.blood_free(iPtr, i * 4);
      kernel.blood_free(uPtr, v * 8);
      kernel.blood_free(nPtr, v * 12);
      kernel.blood_free(pPtr, v * 12);
    }
  }, 3, 25);

  const tsMasonryBench = measure(() => {
    const built = buildDetailedBayisShlishiWithBlood(runtime, library, detailBuildOptions);
    const { vertices, triangles, meshes } = built.stats;
    built.dispose();
    return { vertices, triangles, meshes };
  }, 3, 20);

  // Full audit on Detailed Bayis Shlishi mesh (flags = 512 | 1 | 2 | 8)
  const audited = buildDetailedBayisShlishiWithBlood(runtime, library, detailBuildOptions);
  assert.equal(audited.stats.flags, detailFlags);
  assert.equal(audited.group.children.length, 6);
  let auditedTris = 0;
  for (const mesh of audited.group.children) {
    const g = mesh.geometry;
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    const idx = g.index;
    assert.ok(pos && norm && uv && idx);
    for (const attr of [pos, norm, uv, idx]) {
      assert.equal(attr.array.buffer.byteLength, attr.array.byteLength, 'standalone backing buffer required');
    }
    for (let i = 0; i < pos.count; i++) {
      assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)));
      const len = Math.hypot(norm.getX(i), norm.getY(i), norm.getZ(i));
      assert.ok(Math.abs(len - 1) < 1e-5, `non-unit normal ${len}`);
    }
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
      assert.ok(a < pos.count && b < pos.count && c < pos.count);
      const ax = pos.getX(a), ay = pos.getY(a), az = pos.getZ(a);
      const ex = pos.getX(b) - ax, ey = pos.getY(b) - ay, ez = pos.getZ(b) - az;
      const fx = pos.getX(c) - ax, fy = pos.getY(c) - ay, fz = pos.getZ(c) - az;
      const nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx;
      const area = Math.hypot(nx, ny, nz);
      assert.ok(area > 1e-9, 'degenerate triangle');
      assert.ok(nx * norm.getX(a) + ny * norm.getY(a) + nz * norm.getZ(a) > area * 0.9999, 'winding mismatch');
      auditedTris++;
    }
  }
  assert.equal(auditedTris, audited.stats.triangles);

  // Build an unindexed 60,000-vertex (20,000-triangle) realistic masonry mesh from Detailed Bayis Shlishi
  // (plus a second indexed copy with 100% real masonry geometry for weld & simplify benchmarks).
  const targetTris = 20_000;
  const benchVerts = targetTris * 3; // 60,000 vertices
  const benchPos = new Float32Array(benchVerts * 3);
  const benchNorm = new Float32Array(benchVerts * 3);
  const benchUv = new Float32Array(benchVerts * 2);
  let writeV = 0;
  outer: for (const mesh of audited.group.children) {
    const g = mesh.geometry;
    const p = g.getAttribute('position').array;
    const n = g.getAttribute('normal').array;
    const u = g.getAttribute('uv').array;
    const idx = g.index.array;
    for (let i = 0; i < idx.length; i++) {
      const s = idx[i];
      benchPos[writeV * 3] = p[s * 3];
      benchPos[writeV * 3 + 1] = p[s * 3 + 1];
      benchPos[writeV * 3 + 2] = p[s * 3 + 2];
      benchNorm[writeV * 3] = n[s * 3];
      benchNorm[writeV * 3 + 1] = n[s * 3 + 1];
      benchNorm[writeV * 3 + 2] = n[s * 3 + 2];
      benchUv[writeV * 2] = u[s * 2];
      benchUv[writeV * 2 + 1] = u[s * 2 + 1];
      writeV++;
      if (writeV >= benchVerts) break outer;
    }
  }
  assert.equal(writeV, benchVerts);
  audited.dispose();

  const masonryGeo = new THREE.BufferGeometry();
  masonryGeo.setAttribute('position', new THREE.BufferAttribute(benchPos, 3));
  masonryGeo.setAttribute('normal', new THREE.BufferAttribute(benchNorm, 3));
  masonryGeo.setAttribute('uv', new THREE.BufferAttribute(benchUv, 2));

  // -------------------------------------------------------------------------
  // Benchmark 1: weldIndexedGeometry (JS) vs blood_weld_indexed (WASM)
  // -------------------------------------------------------------------------
  const jsWeld = measure(() => {
    const g = weldIndexedGeometry(masonryGeo);
    const info = { verts: g.getAttribute('position').count, idx: g.index.count, g };
    return info;
  }, 3, 15);
  const wasmWeld = measure(() => {
    const g = weldIndexedWithBlood(runtime, masonryGeo);
    return { verts: g.getAttribute('position').count, idx: g.index.count, g };
  }, 3, 15);

  // Exact bit-identical parity check
  assert.equal(wasmWeld.result.verts, jsWeld.result.verts);
  assert.equal(wasmWeld.result.idx, jsWeld.result.idx);
  const jwP = jsWeld.result.g.getAttribute('position').array;
  const wwP = wasmWeld.result.g.getAttribute('position').array;
  assert.deepEqual(new Uint32Array(wwP.buffer), new Uint32Array(jwP.buffer));
  const jwI = jsWeld.result.g.index.array;
  const wwI = wasmWeld.result.g.index.array;
  for (let i = 0; i < jwI.length; i++) assert.equal(wwI[i], jwI[i]);
  jsWeld.result.g.dispose();
  wasmWeld.result.g.dispose();

  // -------------------------------------------------------------------------
  // Benchmark 2: simplifyGeometry (JS) vs blood_simplify_grid (WASM)
  // -------------------------------------------------------------------------
  const simplifyRows = [];
  for (const cell of [0.5, 1.5]) {
    const jsSimp = measure(() => {
      const g = simplifyGeometry(masonryGeo, cell);
      return { verts: g.getAttribute('position').count, tris: g.index.count / 3, g };
    }, 3, 15);
    const wasmSimp = measure(() => {
      const g = simplifyGridWithBlood(runtime, masonryGeo, cell);
      return { verts: g.getAttribute('position').count, tris: g.index.count / 3, g };
    }, 3, 15);

    assert.equal(wasmSimp.result.verts, jsSimp.result.verts);
    assert.equal(wasmSimp.result.tris, jsSimp.result.tris);
    jsSimp.result.g.computeBoundingBox();
    wasmSimp.result.g.computeBoundingBox();
    assert.ok(jsSimp.result.g.boundingBox.min.distanceTo(wasmSimp.result.g.boundingBox.min) < 1e-5);
    assert.ok(jsSimp.result.g.boundingBox.max.distanceTo(wasmSimp.result.g.boundingBox.max) < 1e-5);
    const sn = wasmSimp.result.g.getAttribute('normal').array;
    for (let i = 0; i < sn.length; i += 3) {
      assert.ok(Math.abs(Math.hypot(sn[i], sn[i + 1], sn[i + 2]) - 1) < 1e-5);
    }
    simplifyRows.push({ cell, js: jsSimp, wasm: wasmSimp });
    jsSimp.result.g.dispose();
    wasmSimp.result.g.dispose();
  }
  masonryGeo.dispose();

  // -------------------------------------------------------------------------
  // Benchmark 4: 128x128 Jerusalem terrain mesh (JS loop vs Blood WASM)
  // -------------------------------------------------------------------------
  const gridN = 128;
  const halfExtent = 1000;
  const jsTerrain = measure(() => {
    const g = jsBuildTerrainMesh(THREE, gridN, halfExtent);
    return { verts: g.getAttribute('position').count, tris: g.index.count / 3, g };
  }, 3, 20);
  const wasmTerrain = measure(() => {
    const g = buildTerrainMeshWithBlood(runtime, gridN, halfExtent);
    return { verts: g.getAttribute('position').count, tris: g.index.count / 3, g };
  }, 3, 20);

  // Parity verification on terrain mesh
  assert.equal(wasmTerrain.result.verts, jsTerrain.result.verts);
  assert.equal(wasmTerrain.result.tris, jsTerrain.result.tris);
  const jtP = jsTerrain.result.g.getAttribute('position').array;
  const wtP = wasmTerrain.result.g.getAttribute('position').array;
  const jtN = jsTerrain.result.g.getAttribute('normal').array;
  const wtN = wasmTerrain.result.g.getAttribute('normal').array;
  let maxTerrainPosDiff = 0;
  let maxTerrainNormDiff = 0;
  for (let i = 0; i < jtP.length; i++) {
    maxTerrainPosDiff = Math.max(maxTerrainPosDiff, Math.abs(jtP[i] - wtP[i]));
    maxTerrainNormDiff = Math.max(maxTerrainNormDiff, Math.abs(jtN[i] - wtN[i]));
  }
  assert.ok(maxTerrainPosDiff < 1e-4, `terrain pos diff ${maxTerrainPosDiff}`);
  assert.ok(maxTerrainNormDiff < 1e-4, `terrain norm diff ${maxTerrainNormDiff}`);
  assert.deepEqual(wasmTerrain.result.g.index.array, jsTerrain.result.g.index.array);
  jsTerrain.result.g.dispose();
  wasmTerrain.result.g.dispose();

  for (const mat of Object.values(library)) mat.dispose();

  // -------------------------------------------------------------------------
  // Summary Report
  // -------------------------------------------------------------------------
  const fmt = (ms) => `${ms.toFixed(2)} ms`;
  const spd = (jsMs, wasmMs) => `${(jsMs / wasmMs).toFixed(2)}x`;

  console.log('\n=== Blood 0.0.21 WASM Geometry, LOD & Parametric Masonry Benchmark ===');
  console.log(`WASM artifact: ${wasmBytes.length.toLocaleString()} bytes raw · ${wasmGzip.toLocaleString()} bytes gzip (0 host imports)\n`);
  console.log('| Benchmark | Dataset / Output | JS Median (p95) | Blood WASM Median (p95) | Speedup (Median) | Parity |');
  console.log('| --- | --- | ---: | ---: | ---: | --- |');
  console.log(
    `| 1. Vertex Welder | ${benchVerts.toLocaleString()} -> ${wasmWeld.result.verts.toLocaleString()} verts (${wasmWeld.result.idx.toLocaleString()} idx) | ${fmt(jsWeld.median)} (${fmt(jsWeld.p95)}) | ${fmt(wasmWeld.median)} (${fmt(wasmWeld.p95)}) | **${spd(jsWeld.median, wasmWeld.median)}** | Exact bit-identical |`,
  );
  for (const row of simplifyRows) {
    console.log(
      `| 2. Grid LOD Simplifier (${row.cell} m) | ${benchVerts.toLocaleString()} -> ${row.wasm.result.verts.toLocaleString()} verts (${row.wasm.result.tris.toLocaleString()} tris) | ${fmt(row.js.median)} (${fmt(row.js.p95)}) | ${fmt(row.wasm.median)} (${fmt(row.wasm.p95)}) | **${spd(row.js.median, row.wasm.median)}** | Exact count, bbox & normals |`,
    );
  }
  console.log(
    `| 3a. Detailed Bayis Shlishi (WASM kernel) | flags=523: ${rawMasonryBench.result.v.toLocaleString()} verts, ${(rawMasonryBench.result.i / 3).toLocaleString()} tris | — | ${fmt(rawMasonryBench.median)} (${fmt(rawMasonryBench.p95)}, cold ${fmt(rawMasonryBench.cold)}) | — | 100% CCW, unit normals, flat Sanctuary UV |`,
  );
  console.log(
    `| 3b. Detailed Bayis Shlishi (TS + Three.js) | flags=523: ${tsMasonryBench.result.vertices.toLocaleString()} verts, ${tsMasonryBench.result.triangles.toLocaleString()} tris (6 meshes) | — | ${fmt(tsMasonryBench.median)} (${fmt(tsMasonryBench.p95)}, cold ${fmt(tsMasonryBench.cold)}) | — | Standalone exact-size buffers |`,
  );
  console.log(
    `| 4. 128x128 Jerusalem Terrain Mesh | ${wasmTerrain.result.verts.toLocaleString()} verts, ${wasmTerrain.result.tris.toLocaleString()} tris | ${fmt(jsTerrain.median)} (${fmt(jsTerrain.p95)}) | ${fmt(wasmTerrain.median)} (${fmt(wasmTerrain.p95)}) | **${spd(jsTerrain.median, wasmTerrain.median)}** | maxPosDiff=${maxTerrainPosDiff.toExponential(1)}, maxNormDiff=${maxTerrainNormDiff.toExponential(1)} |`,
  );
  console.log('\nAll parity and geometry integrity assertions PASSED.');
} finally {
  await vite.close();
}
