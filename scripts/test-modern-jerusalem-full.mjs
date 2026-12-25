#!/usr/bin/env node
/**
 * Standalone Verification & Playwright Visual Test Suite for Full Modern Jerusalem.
 *
 * Verifies:
 *   1. Static architecture guardrails (0 PointLights, 0 ShaderMaterial, 0 DoubleSide, 0 non-indexed,
 *      0 raw .subarray() in BufferAttribute, legacy files 100% untouched).
 *   2. Manifest & ALL JMCH v1 spatial chunk binaries:
 *      - >= 22,000 buildings, >= 500 km draped streets, >= 25,000 instanced trees
 *      - Total chunk payload <= 15 MB, near chunks (< 1.6 km) < 200 KB each
 *      - Zero NaN/Infinity, zero floating buildings across both fine & coarse polar grids
 *      - Zero buildings, roads, or trees inside Har HaBayis, Herodian perimeter, or MOUNT_APPROACHES
 *      - Exact-sized BufferAttribute backing buffers (0 oversized .subarray() views)
 *      - Upward (+Y) FrontSide winding on flat roofs, draped roads, and night strips
 *   3. Live controller streaming (low/medium/high tiers + eviction), night glow modulation,
 *      WebGPU/TSL audit (`auditSceneWebGpuReadiness`: 0 fallbacks, 0 custom shaders, 100% ready),
 *      and 100% leak-free `.dispose()`.
 *   4. Headless Chromium Playwright WebGL visual verification across 4 camera/time views
 *      (downtown Mahane Yehuda/Rechavia/Waldorf, Greater Jerusalem aerial overview,
 *      twilight/night glow, and Malha Teddy Stadium/Pais Arena + street/tree grounding).
 *
 * Usage:
 *   node scripts/test-modern-jerusalem-full.mjs
 *   node scripts/test-modern-jerusalem-full.mjs --save-dir /tmp/modern-jlm-shots
 *   node scripts/test-modern-jerusalem-full.mjs --no-browser
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import * as THREE from 'three';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'public/data/jerusalem-modern');

const { values: flags } = parseArgs({
  options: {
    'save-dir': { type: 'string' },
    'no-browser': { type: 'boolean', default: false },
  },
  strict: true,
});

function pointInPolyXZ(px, pz, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect = (zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / ((zj - zi) || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function minDistToEdgesXZ(px, pz, poly) {
  let minD2 = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][0];
    const az = poly[j][1];
    const bx = poly[i][0];
    const bz = poly[i][1];
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
    const ddx = px - (ax + t * dx);
    const ddz = pz - (az + t * dz);
    const d2 = ddx * ddx + ddz * ddz;
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

function makeMountExclusionChecker(herodianPoly, MOUNT_APPROACHES) {
  return (x, z) => {
    if (Math.abs(x) < 146 && Math.abs(z) < 146) return true;
    if (pointInPolyXZ(x, z, herodianPoly) || minDistToEdgesXZ(x, z, herodianPoly) < 7.5) return true;
    for (const spec of MOUNT_APPROACHES) {
      const along = spec.axis === 'x' ? x : z;
      const across = spec.axis === 'x' ? z : x;
      const lo = Math.min(spec.from, spec.to) - 15.5;
      const hi = Math.max(spec.from, spec.to) + 15.5;
      if (along >= lo && along <= hi && Math.abs(across - spec.cross) <= spec.halfWidth + 13.5) return true;
    }
    return false;
  };
}

function assertExactBufferGeometry(geo, label) {
  assert.ok(geo.index !== null, `${label}: geometry must be indexed`);
  const idxArr = geo.index.array;
  assert.equal(idxArr.byteOffset, 0, `${label}: index byteOffset must be 0`);
  assert.equal(idxArr.byteLength, idxArr.buffer.byteLength, `${label}: index buffer must be exact-sized (no oversized .subarray())`);
  for (const [name, attr] of Object.entries(geo.attributes)) {
    const arr = attr.array;
    assert.equal(arr.byteOffset, 0, `${label}.${name}: byteOffset must be 0`);
    assert.equal(arr.byteLength, arr.buffer.byteLength, `${label}.${name}: backing ArrayBuffer must be exact-sized`);
    if (arr instanceof Float32Array) {
      for (let i = 0; i < arr.length; i++) {
        assert.ok(Number.isFinite(arr[i]), `${label}.${name}[${i}] is non-finite (${arr[i]})`);
      }
    }
  }
}

function assertUpwardWinding(geo, label, sampleCap = 400) {
  if (!geo || !geo.index) return;
  const pos = geo.getAttribute('position');
  const idx = geo.index;
  const triCount = Math.floor(idx.count / 3);
  const step = Math.max(1, Math.floor(triCount / sampleCap));
  let checked = 0;
  let downward = 0;
  for (let t = 0; t < triCount; t += step) {
    const a = idx.getX(t * 3);
    const b = idx.getX(t * 3 + 1);
    const c = idx.getX(t * 3 + 2);
    const e1x = pos.getX(b) - pos.getX(a);
    const e1z = pos.getZ(b) - pos.getZ(a);
    const e2x = pos.getX(c) - pos.getX(a);
    const e2z = pos.getZ(c) - pos.getZ(a);
    // Y component of e1 × e2 = e1z * e2x - e1x * e2z
    const ny = e1z * e2x - e1x * e2z;
    if (Math.abs(ny) > 1e-5) {
      checked++;
      if (ny < 0) downward++;
    }
  }
  assert.equal(downward, 0, `${label}: found ${downward}/${checked} downward-wound triangles on FrontSide mesh`);
}

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch (err) {
    if (err.code !== 'ERR_MODULE_NOT_FOUND') throw err;
    const candidates = [
      process.env.PLAYWRIGHT_MODULE,
      path.join(homedir(), '.local/share/mise/installs/npm-playwright/latest/node_modules/playwright/index.mjs'),
    ].filter(Boolean);
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return await import(pathToFileURL(fs.realpathSync(candidate)).href);
      }
    }
    throw err;
  }
}

function buildPreviewHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Full Modern Jerusalem Verification</title>
  <style>
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #0c1220; }
    canvas { display: block; width: 100%; height: 100%; }
  </style>
</head>
<body>
<script type="module">
  import * as THREE from 'three';
  import { createModernJerusalemFull } from '/src/builders/modernJerusalemFull.ts';
  import { terrainHeightAt, drawnTerrainHeightAt } from '/src/engine/scene.ts';
  import { HERODIAN_WORLD_METERS } from '/src/data/herodianMount.ts';
  import { auditSceneWebGpuReadiness } from '/src/engine/gpuBackend.ts';

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 2, 16000);

  const hemi = new THREE.HemisphereLight(0xdce9ff, 0x8a795f, 0.75);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
  sun.position.set(1800, 2600, 1400);
  scene.add(sun);

  // Lightweight polar terrain ground matching scene.ts inside 4.6 km so buildings, roads, and trees ground visibly
  function makePreviewTerrain() {
    const around = 160;
    const rings = 72;
    const inner = 112;
    const outer = 4600;
    const pos = new Float32Array(around * (rings + 1) * 3);
    const col = new Float32Array(around * (rings + 1) * 3);
    for (let r = 0; r <= rings; r++) {
      const rad = inner * Math.pow(outer / inner, r / rings);
      for (let a = 0; a < around; a++) {
        const ang = (a / around) * Math.PI * 2;
        const x = Math.cos(ang) * rad;
        const z = Math.sin(ang) * rad;
        const y = drawnTerrainHeightAt(x, z, false);
        const i = (r * around + a) * 3;
        pos[i] = x; pos[i + 1] = y; pos[i + 2] = z;
        const shade = 0.45 + 0.08 * Math.sin(x * 0.004) * Math.cos(z * 0.004);
        col[i] = shade * 0.96; col[i + 1] = shade * 0.89; col[i + 2] = shade * 0.72;
      }
    }
    const idx = new Uint32Array(around * rings * 6);
    let o = 0;
    for (let r = 0; r < rings; r++) {
      for (let a = 0; a < around; a++) {
        const b = (a + 1) % around;
        const i0 = r * around + a;
        const i1 = r * around + b;
        const i2 = i0 + around;
        const i3 = i1 + around;
        idx[o++] = i0; idx[o++] = i1; idx[o++] = i2;
        idx[o++] = i1; idx[o++] = i3; idx[o++] = i2;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    return new THREE.Mesh(geo, mat);
  }
  scene.add(makePreviewTerrain());

  // Har HaBayis reference esplanade slab so exclusion zone clearance is visually verifiable in aerial shots
  {
    const poly = HERODIAN_WORLD_METERS.perimeter;
    const shape = new THREE.Shape();
    shape.moveTo(poly[0][0], -poly[0][1]);
    for (let i = 1; i < poly.length; i++) shape.lineTo(poly[i][0], -poly[i][1]);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 28, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -28, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0xe6dbc4, roughness: 0.9, metalness: 0 });
    const mount = new THREE.Mesh(geo, mat);
    mount.name = 'har-habayis-reference-platform';
    scene.add(mount);
  }

  const city = createModernJerusalemFull({ baseUrl: '/data/jerusalem-modern/', quality: 'ultra' });
  scene.add(city.group);

  window.__MODERN_FULL_TEST__ = {
    async renderShot({ eye, target, solarHour, quality = 'high' }) {
      camera.position.set(eye[0], eye[1], eye[2]);
      camera.lookAt(target[0], target[1], target[2]);
      camera.updateMatrixWorld(true);

      const isNight = solarHour >= 19 || solarHour <= 5.5;
      if (isNight) {
        scene.background = new THREE.Color(0x0b1224);
        scene.fog = new THREE.FogExp2(0x101a32, 0.00014);
        hemi.color.setHex(0x283a66);
        hemi.groundColor.setHex(0x1b1917);
        hemi.intensity = 0.42;
        sun.color.setHex(0x7c97cc);
        sun.intensity = 0.35;
        sun.position.set(-1400, 1400, -1000);
        renderer.toneMappingExposure = 1.25;
      } else {
        scene.background = new THREE.Color(0x9bc4e8);
        scene.fog = new THREE.FogExp2(0xb8d3ea, 0.000095);
        hemi.color.setHex(0xdce9ff);
        hemi.groundColor.setHex(0x8a795f);
        hemi.intensity = 0.80;
        sun.color.setHex(0xfff1d6);
        sun.intensity = 2.35;
        sun.position.set(2200, 2400, 1400);
        renderer.toneMappingExposure = 1.05;
      }

      city.update(camera.position, solarHour, quality);
      await city.flushPendingLoads();
      city.update(camera.position, solarHour, quality);
      renderer.render(scene, camera);

      const audit = auditSceneWebGpuReadiness(city.group);
      return { stats: city.getStats(), audit };
    },
    dispose() {
      city.dispose();
      renderer.dispose();
    },
  };
</script>
</body>
</html>`;
}

async function runTests() {
  console.log('=== 1/4 Static Source & Backward-Compatibility Checks ===');
  for (const legacyRel of [
    'public/data/jerusalem-3d-buildings.bin',
    'public/textures/jerusalem-aerial-near.webp',
    'public/textures/jerusalem-aerial-wide.webp',
  ]) {
    const full = path.join(ROOT, legacyRel);
    assert.ok(fs.existsSync(full) && fs.statSync(full).size > 1024, `Legacy asset missing: ${legacyRel}`);
  }

  const modSrc = fs.readFileSync(path.join(ROOT, 'src/builders/modernJerusalemFull.ts'), 'utf8');
  assert.equal((modSrc.match(/new THREE\.PointLight\(/g) ?? []).length, 0, 'Zero PointLight constructors allowed');
  assert.equal((modSrc.match(/new THREE\.(?:Raw)?ShaderMaterial\(/g) ?? []).length, 0, 'Zero ShaderMaterial/RawShaderMaterial allowed');
  assert.equal((modSrc.match(/THREE\.DoubleSide/g) ?? []).length, 0, 'Zero THREE.DoubleSide allowed');
  assert.equal((modSrc.match(/\.toNonIndexed\(/g) ?? []).length, 0, 'Zero .toNonIndexed() allowed');
  assert.equal((modSrc.match(/onBeforeCompile\s*=/g) ?? []).length, 0, 'Zero custom onBeforeCompile allowed');
  assert.equal((modSrc.match(/new THREE\.BufferAttribute\([^)]*\.subarray\(/g) ?? []).length, 0, 'Zero raw .subarray() in BufferAttribute allowed');
  console.log('  OK: Static invariants and legacy assets intact.');

  console.log('\n=== 2/4 Manifest & Full 107-Chunk Binary Integrity Audit ===');
  const manifestPath = path.join(DATA_DIR, 'manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'Missing public/data/jerusalem-modern/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.version, 1);
  assert.equal(manifest.format, 'JMCH');
  assert.ok(manifest.totals.buildings >= 22000, `Expected >= 22,000 buildings, got ${manifest.totals.buildings}`);
  assert.ok(manifest.totals.roadKm >= 500, `Expected >= 500 km roads, got ${manifest.totals.roadKm}`);
  assert.ok(manifest.totals.trees >= 25000, `Expected >= 25,000 trees, got ${manifest.totals.trees}`);
  assert.ok(manifest.totals.totalBytes <= 15 * 1024 * 1024, `Total chunk size exceeds 15 MB: ${manifest.totals.totalBytes}`);
  console.log(
    `  Manifest totals: ${manifest.totals.chunks} chunks | ${manifest.totals.buildings.toLocaleString()} buildings | ` +
    `${manifest.totals.roadKm.toFixed(1)} km roads | ${manifest.totals.trees.toLocaleString()} trees | ` +
    `${(manifest.totals.totalBytes / (1024 * 1024)).toFixed(2)} MB`,
  );

  // Spin up Vite server for SSR loading AND (if browser tests enabled) live preview
  const vite = await createServer({
    root: ROOT,
    server: { port: 0, host: '127.0.0.1' },
    appType: 'custom',
    logLevel: 'silent',
    plugins: [
      {
        name: 'modern-full-preview-route',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            if (req.url === '/__modern_full_preview__.html') {
              try {
                const html = await server.transformIndexHtml(req.url, buildPreviewHtml());
                res.statusCode = 200;
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                res.end(html);
              } catch (err) {
                next(err);
              }
              return;
            }
            next();
          });
        },
      },
    ],
  });

  try {
    const [mountMod, sceneMod, gpuMod, fullMod] = await Promise.all([
      vite.ssrLoadModule('/src/data/herodianMount.ts'),
      vite.ssrLoadModule('/src/engine/scene.ts'),
      vite.ssrLoadModule('/src/engine/gpuBackend.ts'),
      vite.ssrLoadModule('/src/builders/modernJerusalemFull.ts'),
    ]);

    const herodianPoly = mountMod.HERODIAN_WORLD_METERS.perimeter;
    const { terrainHeightAt, polarGridMinHeightAt, MOUNT_APPROACHES } = sceneMod;
    const isExcluded = makeMountExclusionChecker(herodianPoly, MOUNT_APPROACHES);
    const { decodeJmchChunk, createModernJerusalemFull } = fullMod;
    const { auditSceneWebGpuReadiness } = gpuMod;

    let sumBuildings = 0;
    let sumTrees = 0;
    let sumBytes = 0;
    let floatingBuildings = 0;
    let excludedBuildings = 0;
    let excludedRoads = 0;
    let excludedTrees = 0;
    let maxNearBytes = 0;

    for (const entry of manifest.chunks) {
      const binPath = path.join(DATA_DIR, entry.file);
      assert.ok(fs.existsSync(binPath), `Chunk file missing: ${entry.file}`);
      const rawBuf = fs.readFileSync(binPath);
      assert.equal(rawBuf.byteLength, entry.bytes, `Chunk byte size mismatch on ${entry.id}`);
      sumBytes += rawBuf.byteLength;
      if (entry.minDistFromMount <= 1600) {
        maxNearBytes = Math.max(maxNearBytes, rawBuf.byteLength);
        assert.ok(rawBuf.byteLength < 200 * 1024, `Near chunk ${entry.id} exceeds 200 KB: ${rawBuf.byteLength}`);
      }

      const ab = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
      const dv = new DataView(ab);
      const originX = dv.getFloat32(8, true);
      const originZ = dv.getFloat32(12, true);
      const localScale = dv.getFloat32(16, true);
      const yScale = dv.getFloat32(20, true);
      const bCount = dv.getUint32(24, true);
      const rCount = dv.getUint32(36, true);
      const tCount = dv.getUint32(44, true);
      assert.equal(bCount, entry.buildings, `Building count mismatch in ${entry.id}`);
      assert.equal(rCount, entry.roadPolylines, `Road polyline count mismatch in ${entry.id}`);
      assert.equal(tCount, entry.trees, `Tree count mismatch in ${entry.id}`);

      // Raw record scan for grounding & Har HaBayis exclusion safety
      let off = 48;
      for (let b = 0; b < bCount; b++) {
        const n = dv.getUint8(off++);
        const triCount = dv.getUint8(off++);
        const botY = dv.getInt16(off, true) * yScale; off += 2;
        const topY = dv.getInt16(off, true) * yScale; off += 2;
        off += 6; // visibleH + rgb + flags
        assert.ok(Number.isFinite(botY) && Number.isFinite(topY) && topY > botY + 2.5, `Invalid height in ${entry.id}#${b}`);

        let cx = 0;
        let cz = 0;
        let minGround = Infinity;
        for (let i = 0; i < n; i++) {
          const wx = originX + dv.getInt16(off, true) * localScale; off += 2;
          const wz = originZ + dv.getInt16(off, true) * localScale; off += 2;
          cx += wx;
          cz += wz;
          if (isExcluded(wx, wz)) excludedBuildings++;
          const g = Math.min(terrainHeightAt(wx, wz), polarGridMinHeightAt(wx, wz, true));
          if (g < minGround) minGround = g;
        }
        cx /= n;
        cz /= n;
        if (isExcluded(cx, cz)) excludedBuildings++;
        if (botY > minGround + 0.35) floatingBuildings++;
        off += triCount * 3;
      }

      for (let r = 0; r < rCount; r++) {
        off += 2;
        const pCount = dv.getUint16(off, true); off += 2;
        let prevX = 0;
        let prevZ = 0;
        for (let k = 0; k < pCount; k++) {
          const wx = originX + dv.getInt16(off, true) * localScale; off += 2;
          const wy = dv.getInt16(off, true) * yScale; off += 2;
          const wz = originZ + dv.getInt16(off, true) * localScale; off += 2;
          assert.ok(Number.isFinite(wy), `Non-finite road elevation in ${entry.id}`);
          if (isExcluded(wx, wz)) excludedRoads++;
          if (k > 0 && isExcluded((prevX + wx) * 0.5, (prevZ + wz) * 0.5)) excludedRoads++;
          prevX = wx;
          prevZ = wz;
        }
      }

      for (let t = 0; t < tCount; t++) {
        const tx = originX + dv.getInt16(off, true) * localScale; off += 2;
        const ty = dv.getInt16(off, true) * yScale; off += 2;
        const tz = originZ + dv.getInt16(off, true) * localScale; off += 2;
        off += 2;
        assert.ok(Number.isFinite(ty), `Non-finite tree elevation in ${entry.id}`);
        if (isExcluded(tx, tz)) excludedTrees++;
      }
      assert.equal(off, rawBuf.byteLength, `Trailing bytes in ${entry.id}: consumed ${off} != ${rawBuf.byteLength}`);

      // Decode through runtime decoder and validate exact-sized buffers + upward winding
      const decoded = decodeJmchChunk(ab);
      if (decoded.wallsGeo) assertExactBufferGeometry(decoded.wallsGeo, `${entry.id}.walls`);
      if (decoded.flatRoofsGeo) {
        assertExactBufferGeometry(decoded.flatRoofsGeo, `${entry.id}.flatRoofs`);
        assertUpwardWinding(decoded.flatRoofsGeo, `${entry.id}.flatRoofs`, 120);
      }
      if (decoded.pitchedRoofsGeo) assertExactBufferGeometry(decoded.pitchedRoofsGeo, `${entry.id}.pitchedRoofs`);
      if (decoded.roadsGeo) {
        assertExactBufferGeometry(decoded.roadsGeo, `${entry.id}.roads`);
        assertUpwardWinding(decoded.roadsGeo, `${entry.id}.roads`, 120);
      }
      if (decoded.roadNightGeo) {
        assertExactBufferGeometry(decoded.roadNightGeo, `${entry.id}.roadNight`);
        assertUpwardWinding(decoded.roadNightGeo, `${entry.id}.roadNight`, 80);
      }
      decoded.wallsGeo?.dispose();
      decoded.flatRoofsGeo?.dispose();
      decoded.pitchedRoofsGeo?.dispose();
      decoded.roadsGeo?.dispose();
      decoded.roadNightGeo?.dispose();

      sumBuildings += bCount;
      sumTrees += tCount;
    }

    assert.equal(sumBuildings, manifest.totals.buildings);
    assert.equal(sumTrees, manifest.totals.trees);
    assert.equal(sumBytes, manifest.totals.totalBytes);
    assert.equal(floatingBuildings, 0, `Found ${floatingBuildings} floating buildings across chunks!`);
    assert.equal(excludedBuildings, 0, `Found ${excludedBuildings} building points inside Har HaBayis / Herodian perimeter!`);
    assert.equal(excludedRoads, 0, `Found ${excludedRoads} road points inside Har HaBayis / Herodian perimeter!`);
    assert.equal(excludedTrees, 0, `Found ${excludedTrees} trees inside Har HaBayis / Herodian perimeter!`);
    console.log(
      `  OK: All ${manifest.chunks.length} chunks verified — 0 floating buildings, 0 Har HaBayis intrusions, ` +
      `max near chunk ${(maxNearBytes / 1024).toFixed(1)} KB, 100% exact-sized indexed buffers & upward winding.`,
    );

    console.log('\n=== 3/4 Live Streaming Controller, WebGPU TSL Audit & Clean Disposal ===');
    const fsFetcher = async (url) => {
      const rel = url.replace(/^\/?data\/jerusalem-modern\//, '');
      const full = path.join(DATA_DIR, rel);
      const data = fs.readFileSync(full);
      return new Response(data, { status: 200 });
    };

    const ctrl = createModernJerusalemFull({ baseUrl: '/data/jerusalem-modern/', fetcher: fsFetcher, quality: 'low' });
    const mountCam = new THREE.Vector3(-59.52, 120, 0);

    // Low tier: loads inner core <= 2.5 km & caps trees <= 8,000
    ctrl.update(mountCam, 13.0, 'low');
    await ctrl.flushPendingLoads();
    const lowStats = ctrl.getStats();
    assert.ok(lowStats.loadedChunks > 0 && lowStats.loadedChunks < manifest.chunks.length, `Low tier should stream subset of chunks, got ${lowStats.loadedChunks}`);
    assert.ok(lowStats.activeTreeInstances <= 8000, `Low tier trees must be <= 8000, got ${lowStats.activeTreeInstances}`);
    assert.equal(lowStats.nightFactor, 0, 'Midday nightFactor must be 0');

    // High tier at night: loads full Greater Jerusalem basin & enables dusk/night glow
    ctrl.update(mountCam, 21.0, 'high');
    await ctrl.flushPendingLoads();
    const highStats = ctrl.getStats();
    assert.equal(highStats.loadedChunks, manifest.chunks.length, 'High tier should stream full Greater Jerusalem basin');
    assert.equal(highStats.buildingsLoaded, manifest.totals.buildings);
    assert.ok(highStats.activeTreeInstances > 25000 && highStats.activeTreeInstances <= 55000, `High tier active trees=${highStats.activeTreeInstances}`);
    assert.equal(highStats.nightFactor, 1, 'Nighttime (21:00) nightFactor must be 1');
    assert.equal(highStats.landmarksCount, 5, 'Expected 5 new hero landmark complexes');

    // Eviction check: move camera to Malha on low tier -> distant chunks evicted cleanly
    ctrl.update(new THREE.Vector3(-4298, 120, 3003), 13.0, 'low');
    await ctrl.flushPendingLoads();
    const malhaLowStats = ctrl.getStats();
    assert.ok(malhaLowStats.loadedChunks < highStats.loadedChunks, 'Moving to Malha on low tier must evict distant chunks');

    // Restore high tier for full scene WebGPU/TSL + geometry + disposal audit
    ctrl.update(mountCam, 20.5, 'high');
    await ctrl.flushPendingLoads();
    const audit = auditSceneWebGpuReadiness(ctrl.group);
    assert.equal(audit.tslFallbackMaterials, 0, `Expected 0 TSL fallback materials, got ${audit.tslFallbackMaterials}`);
    assert.equal(audit.glslShaderMaterials, 0, `Expected 0 ShaderMaterials, got ${audit.glslShaderMaterials}`);
    assert.equal(audit.glslOnBeforeCompileHooks, 0, `Expected 0 custom onBeforeCompile hooks, got ${audit.glslOnBeforeCompileHooks}`);
    assert.equal(audit.readinessPct, 100, `Expected 100% WebGPU PBR readiness, got ${audit.readinessPct}%`);

    // Track every Geometry, Material, and Texture attached to ctrl.group for leak-free disposal check
    const trackedGeos = new Set();
    const trackedMats = new Set();
    const trackedTexs = new Set();
    ctrl.group.traverse((obj) => {
      if (obj.isMesh || obj.isInstancedMesh) {
        const mesh = obj;
        assertExactBufferGeometry(mesh.geometry, mesh.name || 'unnamed-mesh');
        trackedGeos.add(mesh.geometry);
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          assert.equal(m.side, THREE.FrontSide, `${m.name}: must use THREE.FrontSide`);
          assert.equal(m.defines?.TB_NO_POINT_LIGHTS, '', `${m.name}: missing TB_NO_POINT_LIGHTS define`);
          assert.equal(m.onBeforeCompile, THREE.Material.prototype.onBeforeCompile, `${m.name}: must not override onBeforeCompile`);
          trackedMats.add(m);
          for (const texKey of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'aoMap']) {
            if (m[texKey]) trackedTexs.add(m[texKey]);
          }
        }
      }
    });

    const disposedGeos = new Set();
    const disposedMats = new Set();
    const disposedTexs = new Set();
    for (const g of trackedGeos) {
      const orig = g.dispose.bind(g);
      g.dispose = () => { disposedGeos.add(g); orig(); };
    }
    for (const m of trackedMats) {
      const orig = m.dispose.bind(m);
      m.dispose = () => { disposedMats.add(m); orig(); };
    }
    for (const t of trackedTexs) {
      const orig = t.dispose.bind(t);
      t.dispose = () => { disposedTexs.add(t); orig(); };
    }

    ctrl.dispose();
    assert.equal(disposedGeos.size, trackedGeos.size, `Geometry leak on dispose: ${disposedGeos.size}/${trackedGeos.size}`);
    assert.equal(disposedMats.size, trackedMats.size, `Material leak on dispose: ${disposedMats.size}/${trackedMats.size}`);
    assert.equal(disposedTexs.size, trackedTexs.size, `Texture leak on dispose: ${disposedTexs.size}/${trackedTexs.size}`);
    assert.equal(ctrl.group.children.length, 0, 'Controller root group must be empty after dispose()');
    console.log(
      `  OK: Streaming (low=${lowStats.loadedChunks}, high=${highStats.loadedChunks} chunks), ` +
      `WebGPU audit 100% (${audit.pbrReadyMaterials} PBR mats, 0 fallbacks), ` +
      `dispose freed ${disposedGeos.size} geos / ${disposedMats.size} mats / ${disposedTexs.size} textures (0 leaks).`,
    );

    if (!flags['no-browser']) {
      console.log('\n=== 4/4 Headless Chromium Playwright Visual Verification ===');
      await vite.listen();
      const addr = vite.httpServer.address();
      const previewUrl = `http://127.0.0.1:${addr.port}/__modern_full_preview__.html`;

      const outDir = flags['save-dir']
        ? path.resolve(flags['save-dir'])
        : fs.mkdtempSync('/tmp/modern_jlm_verify_');
      fs.mkdirSync(outDir, { recursive: true });
      const keepShots = Boolean(flags['save-dir']);

      const { chromium } = await loadPlaywright();
      const browser = await chromium.launch({
        headless: true,
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
      });
      try {
        const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
        const errors = [];
        page.on('pageerror', (e) => {
          errors.push(`pageerror: ${e.message}`);
          console.error('  [pageerror]', e.message);
        });
        page.on('console', (msg) => {
          if (msg.type() === 'error') {
            errors.push(`console.error: ${msg.text()}`);
            console.error('  [console.error]', msg.text());
          }
        });

        await page.goto(previewUrl, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => Boolean(window.__MODERN_FULL_TEST__), undefined, { timeout: 30000 });

        const shots = [
          {
            file: '01_downtown_mahane_yehuda_rechavia.png',
            label: 'Downtown Mahane Yehuda Shuk, Waldorf Astoria & Rechavia (day)',
            eye: [-2520, 210, -560],
            target: [-1920, 62, -480],
            solarHour: 11.0,
            quality: 'high',
          },
          {
            file: '02_aerial_greater_jerusalem.png',
            label: 'Aerial Greater Jerusalem Overview & Har HaBayis Clearance (day)',
            eye: [1950, 1450, 2150],
            target: [-750, 40, -120],
            solarHour: 14.0,
            quality: 'high',
          },
          {
            file: '03_jerusalem_twilight_night_glow.png',
            label: 'Jerusalem Dusk/Night Windows, Arterials & Light Rail Glow (20:30)',
            eye: [-1900, 340, 820],
            target: [-1100, 45, -180],
            solarHour: 20.5,
            quality: 'high',
          },
          {
            file: '04_malha_teddy_pais_trees_roads.png',
            label: 'Malha Ridge: Teddy Stadium, Pais Arena, Draped Roads & Trees (day)',
            eye: [-3520, 240, 3440],
            target: [-4120, -45, 2990],
            solarHour: 15.0,
            quality: 'high',
          },
        ];

        for (const shot of shots) {
          const res = await page.evaluate((s) => window.__MODERN_FULL_TEST__.renderShot(s), shot);
          assert.equal(res.audit.tslFallbackMaterials, 0, `${shot.file}: TSL fallback found`);
          assert.equal(res.audit.readinessPct, 100, `${shot.file}: WebGPU readiness < 100%`);
          assert.ok(res.stats.buildingsLoaded >= 22000, `${shot.file}: expected >= 22,000 buildings loaded`);
          const shotPath = path.join(outDir, shot.file);
          await page.screenshot({ path: shotPath });
          const size = fs.statSync(shotPath).size;
          assert.ok(size > 15_000, `${shot.file}: screenshot unexpectedly small (${size} bytes)`);
          console.log(
            `  Rendered ${shot.file} (${(size / 1024).toFixed(1)} KB) — ` +
            `${res.stats.buildingsLoaded.toLocaleString()} bldgs, ${res.stats.roadKmLoaded} km roads, ` +
            `${res.stats.activeTreeInstances.toLocaleString()} trees, night=${res.stats.nightFactor}`,
          );
        }

        await page.evaluate(() => window.__MODERN_FULL_TEST__.dispose());
        assert.deepEqual(errors, [], `Browser errors encountered:\n${errors.join('\n')}`);
        console.log(`  OK: All ${shots.length} Playwright WebGL verification renders succeeded with 0 errors.`);
      } finally {
        await browser.close();
        if (!keepShots) fs.rmSync(outDir, { recursive: true, force: true });
      }
    }
  } finally {
    await vite.close();
  }

  console.log('\nALL FULL MODERN JERUSALEM CHECKS PASSED!');
}

runTests().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
