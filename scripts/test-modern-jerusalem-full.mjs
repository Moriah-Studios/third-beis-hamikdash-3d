#!/usr/bin/env node
/**
 * Comprehensive Standalone Verification & Playwright Visual Test Suite for Full Modern Jerusalem.
 *
 * Covers all 13 review invariants (C1, C2, H3–H8, M9–M13):
 *   1. Static architecture guardrails & legacy file integrity.
 *   2. Full 107-chunk binary & geometric audit:
 *      - Polygon-polygon & buffered-segment-polygon exclusion across Herodian platform + 11 m collar,
 *        Kotel Plaza, Davidson Street, Southern Steps (Double & Triple), Wilson's/Robinson's,
 *        MOUNT_APPROACHES, Ir David/Ophel, ALL 17 existing landmarks, and ALL 5 new hero landmarks.
 *      - 0 duplicate buildings & 0 duplicate undirected road segments across tile/chunk boundaries.
 *      - 0 inverted or external-apex pitched roof sectors.
 *      - Heavy rail (class 7) separated from Jerusalem Light Rail (class 6).
 *      - Actual rendered terrain triangle & Raycaster grounding on BOTH fine and coarse terrain + outer skirt.
 *      - Exact-sized BufferAttribute backing buffers & upward (+Y) FrontSide winding.
 *   3. Strict JMCH malformed-input rejection (NaN origin, 0 scale, trailing bytes, truncated, OOB ring index).
 *   4. Dynamic active sacred boundary filtering (500-amah 57.6 cm & 500-reed 48 cm / 57.6 cm -> 0 intrusions).
 *   5. Per-tier runtime budget table (ultra_low / low / medium / high / ultra), exact integer tree caps,
 *      localized per-chunk tree patches (no giant cross-mount AABB, no global rebuild storms), and outer skirt on low tier.
 *   6. Bounded 404 give-up (exact 1 attempt) & camera-jump per-request AbortController cancellation.
 *   7. WebGPU/TSL audit (100% PBR ready, 0 fallbacks) & 100% leak-free `.dispose()`.
 *   8. Headless Chromium Playwright visual verification across 5 views (including Malha on `low` tier).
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

function assertExactBufferGeometry(geo, label) {
  assert.ok(geo.index !== null, `${label}: geometry must be indexed`);
  const idxArr = geo.index.array;
  assert.equal(idxArr.byteOffset, 0, `${label}: index byteOffset must be 0`);
  assert.equal(idxArr.byteLength, idxArr.buffer.byteLength, `${label}: index buffer must be exact-sized`);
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
  import { drawnTerrainHeightAt } from '/src/engine/scene.ts';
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

  // Exact scene.ts 192x96 polar terrain inside 4600 m (supports both stride-1 fine and stride-2 coarse!)
  function makePreviewTerrain(stride) {
    const around = 192;
    const rings = 96;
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
        const y = drawnTerrainHeightAt(x, z, stride === 2);
        const i = (r * around + a) * 3;
        pos[i] = x; pos[i + 1] = y; pos[i + 2] = z;
        const shade = 0.45 + 0.08 * Math.sin(x * 0.004) * Math.cos(z * 0.004);
        col[i] = shade * 0.96; col[i + 1] = shade * 0.89; col[i + 2] = shade * 0.72;
      }
    }
    const idx = [];
    for (let r = 0; r < rings; r += stride) {
      for (let a = 0; a < around; a += stride) {
        const b = (a + stride) % around;
        const i0 = r * around + a;
        const i1 = r * around + b;
        const i2 = (r + stride) * around + a;
        const i3 = (r + stride) * around + b;
        idx.push(i0, i1, i2, i1, i3, i2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    return new THREE.Mesh(geo, mat);
  }
  const fineTerrain = makePreviewTerrain(1);
  const coarseTerrain = makePreviewTerrain(2);
  coarseTerrain.visible = false;
  scene.add(fineTerrain, coarseTerrain);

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

  const city = createModernJerusalemFull({ baseUrl: '/data/jerusalem-modern/', quality: 'high' });
  scene.add(city.group);

  window.__MODERN_FULL_TEST__ = {
    async renderShot({ eye, target, solarHour, quality = 'high' }) {
      const isCoarse = quality === 'low' || quality === 'ultra_low';
      fineTerrain.visible = !isCoarse;
      coarseTerrain.visible = isCoarse;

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
      fineTerrain.geometry.dispose();
      fineTerrain.material.dispose();
      coarseTerrain.geometry.dispose();
      coarseTerrain.material.dispose();
      renderer.dispose();
    },
  };
</script>
</body>
</html>`;
}

async function runTests() {
  console.log('=== 1/7 Static Source & Backward-Compatibility Checks ===');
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

  const manifestPath = path.join(DATA_DIR, 'manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'Missing public/data/jerusalem-modern/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.version, 1);
  assert.equal(manifest.format, 'JMCH');
  assert.ok(manifest.totals.buildings >= 22000, `Expected >= 22,000 buildings, got ${manifest.totals.buildings}`);
  assert.ok(manifest.totals.roadKm >= 500, `Expected >= 500 km roads, got ${manifest.totals.roadKm}`);
  assert.ok(manifest.totals.trees >= 25000, `Expected >= 25,000 trees, got ${manifest.totals.trees}`);
  assert.ok(manifest.totals.totalBytes <= 15 * 1024 * 1024, `Total chunk size exceeds 15 MB: ${manifest.totals.totalBytes}`);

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
    const [sceneMod, gpuMod, fullMod] = await Promise.all([
      vite.ssrLoadModule('/src/engine/scene.ts'),
      vite.ssrLoadModule('/src/engine/gpuBackend.ts'),
      vite.ssrLoadModule('/src/builders/modernJerusalemFull.ts'),
    ]);

    const { MOUNT_APPROACHES } = sceneMod;
    const { auditSceneWebGpuReadiness } = gpuMod;
    const {
      decodeJmchChunk,
      createModernJerusalemFull,
      buildAllExclusionZones,
      buildOuterHillsideSkirt,
      renderedTerrainHeightAt,
      polyToPolyDistance,
      segmentToPolyDistance,
      pointToPolyDistance,
      isStarShapedPitchedRoof,
      computeSacredBoundaryRect,
      ROAD_HALF_WIDTHS,
      MODERN_TIER_BUDGETS,
      NEW_HERO_LANDMARKS,
    } = fullMod;

    console.log('\n=== 2/7 Full 107-Chunk Polygon Exclusion, Dedup, Rail, Roof & Raycast Audit ===');
    console.log(
      `  Manifest totals: ${manifest.totals.chunks} chunks | ${manifest.totals.buildings.toLocaleString()} buildings | ` +
      `${manifest.totals.roadKm.toFixed(1)} km roads | ${manifest.totals.trees.toLocaleString()} trees | ` +
      `${(manifest.totals.totalBytes / (1024 * 1024)).toFixed(2)} MB`,
    );

    // Build actual rendered outer terrain skirt mesh for real Three.js Raycaster verification (H4!)
    const skirtGeo = buildOuterHillsideSkirt();
    const skirtMesh = new THREE.Mesh(skirtGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    skirtMesh.updateMatrixWorld(true);
    const raycaster = new THREE.Raycaster();
    const rayOrigin = new THREE.Vector3();
    const rayDown = new THREE.Vector3(0, -1, 0);

    const raycastSkirtY = (wx, wz) => {
      rayOrigin.set(wx, 2000, wz);
      raycaster.set(rayOrigin, rayDown);
      const hits = raycaster.intersectObject(skirtMesh, false);
      return hits.length > 0 ? hits[0].point.y : null;
    };

    const exclusionZones = buildAllExclusionZones(MOUNT_APPROACHES);
    const checkBldgOverlap = (ring, minX, maxX, minZ, maxZ) => {
      for (const z of exclusionZones) {
        if (maxX < z.minX - z.pad || minX > z.maxX + z.pad || maxZ < z.minZ - z.pad || minZ > z.maxZ + z.pad) continue;
        if (polyToPolyDistance(ring, z.poly) <= z.pad - 0.1) return z.id;
      }
      return null;
    };
    const checkRoadOverlap = (ax, az, bx, bz, halfW) => {
      const len = Math.hypot(bx - ax, bz - az);
      const capPad = Math.min(halfW * 0.42, len * 0.25);
      const buf = halfW + capPad;
      const sMinX = Math.min(ax, bx) - buf;
      const sMaxX = Math.max(ax, bx) + buf;
      const sMinZ = Math.min(az, bz) - buf;
      const sMaxZ = Math.max(az, bz) + buf;
      for (const z of exclusionZones) {
        if (sMaxX < z.minX - z.pad || sMinX > z.maxX + z.pad || sMaxZ < z.minZ - z.pad || sMinZ > z.maxZ + z.pad) continue;
        if (segmentToPolyDistance(ax, az, bx, bz, z.poly) <= z.pad + buf - 0.15) return z.id;
      }
      return null;
    };
    const checkTreeOverlap = (tx, tz) => {
      for (const z of exclusionZones) {
        if (tx < z.minX - z.pad || tx > z.maxX + z.pad || tz < z.minZ - z.pad || tz > z.maxZ + z.pad) continue;
        if (pointToPolyDistance(tx, tz, z.poly) <= z.pad) return z.id;
      }
      return null;
    };

    // Verify true OSM Waldorf Astoria location (M10: within 20 m of 26–28 Agron St [-1360, +79.5])
    assert.ok(
      Math.hypot(NEW_HERO_LANDMARKS.waldorfAstoria.cx - (-1360.0), NEW_HERO_LANDMARKS.waldorfAstoria.cz - 79.5) < 20,
      'Waldorf Astoria must sit at its true OSM 26–28 Agron St footprint',
    );

    const seenBuildingRings = new Set();
    const seenRoadSegs = new Set();
    let sumBuildings = 0;
    let sumTrees = 0;
    let sumBytes = 0;
    let maxNearBytes = 0;
    let dupBuildings = 0;
    let dupRoadSegs = 0;
    let bldgExclusionHits = 0;
    let roadExclusionHits = 0;
    let treeExclusionHits = 0;
    let floatingBuildings = 0;
    let badPitchedRoofs = 0;
    let pitchedRoofsTotal = 0;
    let heavyRailCount = 0;
    let lightRailCount = 0;
    let raycastChecks = 0;
    let maxRoadFloatFine = -Infinity;
    let minRoadClearFine = Infinity;
    let maxRoadFloatCoarse = -Infinity;
    let minRoadClearCoarse = Infinity;

    for (const entry of manifest.chunks) {
      const binPath = path.join(DATA_DIR, entry.file);
      assert.ok(fs.existsSync(binPath), `Chunk file missing: ${entry.file}`);
      const rawBuf = fs.readFileSync(binPath);
      assert.equal(rawBuf.byteLength, entry.bytes, `Byte size mismatch on ${entry.id}`);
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

      let off = 48;
      for (let b = 0; b < bCount; b++) {
        const n = dv.getUint8(off++);
        const triCount = dv.getUint8(off++);
        const botY = dv.getInt16(off, true) * yScale; off += 2;
        const topY = dv.getInt16(off, true) * yScale; off += 2;
        off += 5; // visibleH + rgb
        const flags = dv.getUint8(off++);
        const roofType = flags & 0x03;

        const ring = [];
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (let i = 0; i < n; i++) {
          const wx = originX + dv.getInt16(off, true) * localScale; off += 2;
          const wz = originZ + dv.getInt16(off, true) * localScale; off += 2;
          ring.push([wx, wz]);
          if (wx < minX) minX = wx;
          if (wx > maxX) maxX = wx;
          if (wz < minZ) minZ = wz;
          if (wz > maxZ) maxZ = wz;
        }
        off += triCount * 3;

        // Deduplication check (H8)
        const vSig = ring.map((p) => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`).sort().join(';');
        if (seenBuildingRings.has(vSig)) dupBuildings++;
        else seenBuildingRings.add(vSig);

        // Full polygon-polygon exclusion check (C1 + H3)
        if (checkBldgOverlap(ring, minX, maxX, minZ, maxZ)) bldgExclusionHits++;

        // Star-shaped pitched roof validation (M11)
        if (roofType === 1) {
          pitchedRoofsTotal++;
          if (!isStarShapedPitchedRoof(ring).ok) badPitchedRoofs++;
        }

        // Foundation grounding against fine, coarse, AND real raycasted outer skirt triangles (H4)
        for (let i = 0; i < n; i++) {
          const [wx, wz] = ring[i];
          const fineY = renderedTerrainHeightAt(wx, wz, false);
          const coarseY = renderedTerrainHeightAt(wx, wz, true);
          if (botY > Math.min(fineY, coarseY) - 0.5) floatingBuildings++;
          // Real Raycaster test on outer chunks (including c_2_4!)
          if (Math.hypot(wx, wz) > 4610 && (entry.id === 'c_2_4' || (b % 40 === 0 && i === 0))) {
            const hitY = raycastSkirtY(wx, wz);
            if (hitY !== null) {
              raycastChecks++;
              if (botY > hitY - 0.5) floatingBuildings++;
            }
          }
        }
        assert.ok(topY > botY + 2.5);
      }

      for (let r = 0; r < rCount; r++) {
        const roadClass = dv.getUint8(off++);
        const rFlags = dv.getUint8(off++);
        const pCount = dv.getUint16(off, true); off += 2;
        if (roadClass === 6) lightRailCount++;
        if (roadClass === 7) {
          heavyRailCount++;
          assert.equal(rFlags & 1, 0, 'Heavy rail (class 7) must not receive Light Rail night glow');
        }
        const halfW = ROAD_HALF_WIDTHS[roadClass];
        let prevX = 0, prevZ = 0;
        for (let k = 0; k < pCount; k++) {
          const wx = originX + dv.getInt16(off, true) * localScale; off += 2;
          off += 2; // y
          const wz = originZ + dv.getInt16(off, true) * localScale; off += 2;
          if (k > 0) {
            // Undirected segment deduplication check (H8)
            const qax = Math.round(prevX * 2), qaz = Math.round(prevZ * 2);
            const qbx = Math.round(wx * 2), qbz = Math.round(wz * 2);
            const sk = qax < qbx || (qax === qbx && qaz <= qbz)
              ? `${qax},${qaz}|${qbx},${qbz}`
              : `${qbx},${qbz}|${qax},${qaz}`;
            if (seenRoadSegs.has(sk)) dupRoadSegs++;
            else seenRoadSegs.add(sk);

            // Buffered segment-polygon exclusion check (C1 + H3)
            if (checkRoadOverlap(prevX, prevZ, wx, wz, halfW)) roadExclusionHits++;
          }
          prevX = wx;
          prevZ = wz;
        }
      }

      for (let t = 0; t < tCount; t++) {
        const tx = originX + dv.getInt16(off, true) * localScale; off += 2;
        off += 2;
        const tz = originZ + dv.getInt16(off, true) * localScale; off += 2;
        off += 2;
        if (checkTreeOverlap(tx, tz)) treeExclusionHits++;
      }
      assert.equal(off, rawBuf.byteLength, `Trailing bytes in ${entry.id}`);

      // Decode through runtime decoder on BOTH fine and coarse terrain & check exact buffers, winding, and road draping (H5)
      for (const coarse of [false, true]) {
        const decoded = decodeJmchChunk(ab, { coarseTerrain: coarse });
        if (!coarse) {
          if (decoded.wallsGeo) assertExactBufferGeometry(decoded.wallsGeo, `${entry.id}.walls`);
          if (decoded.flatRoofsGeo) {
            assertExactBufferGeometry(decoded.flatRoofsGeo, `${entry.id}.flatRoofs`);
            assertUpwardWinding(decoded.flatRoofsGeo, `${entry.id}.flatRoofs`, 120);
          }
          if (decoded.pitchedRoofsGeo) {
            assertExactBufferGeometry(decoded.pitchedRoofsGeo, `${entry.id}.pitchedRoofs`);
            assertUpwardWinding(decoded.pitchedRoofsGeo, `${entry.id}.pitchedRoofs`, 120);
          }
          if (decoded.roadsGeo) {
            assertExactBufferGeometry(decoded.roadsGeo, `${entry.id}.roads`);
            assertUpwardWinding(decoded.roadsGeo, `${entry.id}.roads`, 120);
          }
          if (decoded.roadNightGeo) {
            assertExactBufferGeometry(decoded.roadNightGeo, `${entry.id}.roadNight`);
            assertUpwardWinding(decoded.roadNightGeo, `${entry.id}.roadNight`, 80);
          }
        }
        // Sample road ribbon centers & edges against actual rendered terrain on BOTH fine & coarse grids!
        if (decoded.roadsGeo) {
          const rPos = decoded.roadsGeo.getAttribute('position');
          const quadCount = Math.floor(rPos.count / 4);
          const step = Math.max(1, Math.floor(quadCount / 16));
          for (let q = 0; q < quadCount; q += step) {
            const b4 = q * 4;
            const cx = (rPos.getX(b4) + rPos.getX(b4 + 1) + rPos.getX(b4 + 2) + rPos.getX(b4 + 3)) * 0.25;
            const cy = (rPos.getY(b4) + rPos.getY(b4 + 1) + rPos.getY(b4 + 2) + rPos.getY(b4 + 3)) * 0.25;
            const cz = (rPos.getZ(b4) + rPos.getZ(b4 + 1) + rPos.getZ(b4 + 2) + rPos.getZ(b4 + 3)) * 0.25;
            const groundY = renderedTerrainHeightAt(cx, cz, coarse);
            const delta = cy - groundY;
            if (!coarse) {
              if (delta > maxRoadFloatFine) maxRoadFloatFine = delta;
              if (delta < minRoadClearFine) minRoadClearFine = delta;
            } else {
              if (delta > maxRoadFloatCoarse) maxRoadFloatCoarse = delta;
              if (delta < minRoadClearCoarse) minRoadClearCoarse = delta;
            }
          }
        }
        decoded.wallsGeo?.dispose();
        decoded.flatRoofsGeo?.dispose();
        decoded.pitchedRoofsGeo?.dispose();
        decoded.roadsGeo?.dispose();
        decoded.roadNightGeo?.dispose();
      }

      sumBuildings += bCount;
      sumTrees += tCount;
    }

    skirtGeo.dispose();
    skirtMesh.material.dispose();

    assert.equal(sumBuildings, manifest.totals.buildings);
    assert.equal(sumTrees, manifest.totals.trees);
    assert.equal(sumBytes, manifest.totals.totalBytes);
    assert.equal(dupBuildings, 0, `Found ${dupBuildings} duplicate buildings across tiles!`);
    assert.equal(dupRoadSegs, 0, `Found ${dupRoadSegs} duplicate road segments across tiles!`);
    assert.equal(bldgExclusionHits, 0, `Found ${bldgExclusionHits} building polygon overlaps with Mount/Arch/Landmarks!`);
    assert.equal(roadExclusionHits, 0, `Found ${roadExclusionHits} road ribbon overlaps with Mount/Arch/Landmarks!`);
    assert.equal(treeExclusionHits, 0, `Found ${treeExclusionHits} tree overlaps with Mount/Arch/Landmarks!`);
    assert.equal(floatingBuildings, 0, `Found ${floatingBuildings} floating building corners!`);
    assert.equal(badPitchedRoofs, 0, `Found ${badPitchedRoofs} non-star-shaped pitched roofs!`);
    assert.ok(lightRailCount > 0 && heavyRailCount > 0, `Expected both Light Rail (${lightRailCount}) & Heavy Rail (${heavyRailCount})`);
    assert.ok(maxRoadFloatFine < 2.2 && minRoadClearFine > -0.15, `Fine road grounding out of bounds: [${minRoadClearFine.toFixed(2)}, ${maxRoadFloatFine.toFixed(2)}] m`);
    assert.ok(maxRoadFloatCoarse < 2.6 && minRoadClearCoarse > -0.15, `Coarse road grounding out of bounds: [${minRoadClearCoarse.toFixed(2)}, ${maxRoadFloatCoarse.toFixed(2)}] m`);
    console.log(
      `  OK: ${manifest.chunks.length} chunks verified — 0 overlaps (17+5 landmarks, Kotel, Davidson, Steps, Collar), ` +
      `0 duplicate buildings/roads, ${pitchedRoofsTotal.toLocaleString()} valid pitched roofs (0 bad), ` +
      `Light/Heavy rail split (${lightRailCount}/${heavyRailCount}), ${raycastChecks} outer-skirt raycasts (0 floaters), ` +
      `road clearance fine=[${minRoadClearFine.toFixed(2)}..+${maxRoadFloatFine.toFixed(2)} m] coarse=[${minRoadClearCoarse.toFixed(2)}..+${maxRoadFloatCoarse.toFixed(2)} m], ` +
      `max near chunk ${(maxNearBytes / 1024).toFixed(1)} KB.`,
    );

    console.log('\n=== 3/7 Malformed JMCH Binary Rejection Checks (M9) ===');
    const sampleBuf = fs.readFileSync(path.join(DATA_DIR, manifest.chunks[0].file));
    const cloneAb = (extra = 0) => {
      const ab = new ArrayBuffer(sampleBuf.byteLength + extra);
      new Uint8Array(ab).set(sampleBuf);
      return ab;
    };
    {
      const ab = cloneAb();
      new DataView(ab).setFloat32(8, Number.NaN, true);
      assert.throws(() => decodeJmchChunk(ab), /Invalid JMCH origin/, 'Must reject NaN origin');
    }
    {
      const ab = cloneAb();
      new DataView(ab).setFloat32(16, 0, true);
      assert.throws(() => decodeJmchChunk(ab), /Invalid JMCH localScale/, 'Must reject 0 localScale');
    }
    {
      const ab = cloneAb(4);
      assert.throws(() => decodeJmchChunk(ab), /byte length mismatch/, 'Must reject trailing bytes');
    }
    {
      const ab = cloneAb().slice(0, sampleBuf.byteLength - 10);
      assert.throws(() => decodeJmchChunk(ab), /truncated|mismatch/i, 'Must reject truncated buffer');
    }
    {
      const ab = cloneAb();
      const dv = new DataView(ab);
      const n0 = dv.getUint8(48);
      // Corrupt first building's first triangle vertex index to 255 (>= n0)
      dv.setUint8(48 + 12 + n0 * 4, 255);
      assert.throws(() => decodeJmchChunk(ab), /out of range/, 'Must reject OOB ring vertex index 255');
    }
    console.log('  OK: All malformed JMCH cases (NaN origin, 0 scale, trailing bytes, truncated, OOB index) rejected cleanly.');

    console.log('\n=== 4/7 Dynamic Sacred Boundary Filtering (C2: 500-Amah 57.6 cm & 500-Reed) ===');
    const fsFetcher = async (url) => {
      const rel = url.replace(/^\/?data\/jerusalem-modern\//, '');
      const full = path.join(DATA_DIR, rel);
      return new Response(fs.readFileSync(full), { status: 200 });
    };
    const sacredCtrl = createModernJerusalemFull({ baseUrl: '/data/jerusalem-modern/', fetcher: fsFetcher, quality: 'high' });
    const mountCam = new THREE.Vector3(-59.52, 120, 0);
    sacredCtrl.update(mountCam, 13.0, 'high');
    await sacredCtrl.flushPendingLoads();

    const countInSacredRect = (ctrlRoot, rect) => {
      let treesIn = 0;
      let roadVertsIn = 0;
      let bldgVertsIn = 0;
      const mat = new THREE.Matrix4();
      const pos = new THREE.Vector3();
      ctrlRoot.traverse((obj) => {
        if (obj.isInstancedMesh && obj.visible) {
          for (let i = 0; i < obj.count; i++) {
            obj.getMatrixAt(i, mat);
            pos.setFromMatrixPosition(mat);
            if (pos.x >= rect.minX && pos.x <= rect.maxX && pos.z >= rect.minZ && pos.z <= rect.maxZ) {
              treesIn++;
            }
          }
        } else if (obj.isMesh && obj.visible && (obj.name.endsWith('-roads') || obj.name.endsWith('-walls'))) {
          const p = obj.geometry.getAttribute('position');
          for (let i = 0; i < p.count; i++) {
            const x = p.getX(i);
            const z = p.getZ(i);
            if (x > rect.minX + 0.5 && x < rect.maxX - 0.5 && z > rect.minZ + 0.5 && z < rect.maxZ - 0.5) {
              if (obj.name.endsWith('-roads')) roadVertsIn++;
              else bldgVertsIn++;
            }
          }
        }
      });
      return { treesIn, roadVertsIn, bldgVertsIn };
    };

    for (const [label, half, amah] of [
      ['500-amah Chazon Ish (57.6 cm)', 250, 0.576],
      ['500-reed Rav Chaim Naeh (48 cm)', 1500, 0.48],
      ['500-reed Chazon Ish (57.6 cm)', 1500, 0.576],
    ]) {
      sacredCtrl.setSacredBoundary({ mountHalfAmos: half, amahMeters: amah, clearanceMeters: 2.0 });
      const rawRect = computeSacredBoundaryRect(half, amah, 0);
      const hits = countInSacredRect(sacredCtrl.group, rawRect);
      assert.equal(hits.treesIn, 0, `${label}: expected 0 trees inside boundary, got ${hits.treesIn}`);
      assert.equal(hits.roadVertsIn, 0, `${label}: expected 0 road vertices inside boundary, got ${hits.roadVertsIn}`);
      assert.equal(hits.bldgVertsIn, 0, `${label}: expected 0 building vertices inside boundary, got ${hits.bldgVertsIn}`);
      console.log(`  OK: ${label} -> 0 trees, 0 road verts, 0 building verts inside active sacred square.`);
    }
    sacredCtrl.dispose();

    console.log('\n=== 5/7 Per-Tier Runtime Budgets, Spatial Tree Patches, Low-Tier Skirt & Landmark Grounding ===');
    const tierCtrl = createModernJerusalemFull({ baseUrl: '/data/jerusalem-modern/', fetcher: fsFetcher, quality: 'ultra_low' });

    // Verify all 5 hero landmark complexes have deep grounded footings on BOTH fine & coarse terrain (H5!)
    for (const lmGroup of tierCtrl.landmarksGroup.children) {
      let minVertY = Infinity;
      const corners = [];
      lmGroup.traverse((o) => {
        if (o.isMesh && o.geometry) {
          const p = o.geometry.getAttribute('position');
          for (let i = 0; i < p.count; i++) {
            const y = p.getY(i);
            if (y < minVertY) minVertY = y;
            if (i % 16 === 0) corners.push([p.getX(i), p.getZ(i)]);
          }
        }
      });
      let minGround = Infinity;
      for (const [x, z] of corners) {
        minGround = Math.min(minGround, renderedTerrainHeightAt(x, z, false), renderedTerrainHeightAt(x, z, true));
      }
      assert.ok(
        minVertY <= minGround - 1.0,
        `Hero landmark ${lmGroup.name} foundation (${minVertY.toFixed(1)}) floats above min ground (${minGround.toFixed(1)})`,
      );
    }

    const tierReport = [];
    for (const tier of ['ultra_low', 'low', 'medium', 'high', 'ultra']) {
      const budget = MODERN_TIER_BUDGETS[tier];
      tierCtrl.update(mountCam, 13.0, tier);
      await tierCtrl.flushPendingLoads();
      tierCtrl.update(mountCam, 13.0, tier);
      const st = tierCtrl.getStats();
      assert.ok(st.activeTreeInstances <= budget.maxTrees, `${tier}: activeTreeInstances ${st.activeTreeInstances} exceeded exact cap ${budget.maxTrees}`);
      if (tier === 'ultra_low') {
        assert.ok(st.totalTriangles < 400_000, `ultra_low tris ${st.totalTriangles} must be < 400k`);
        assert.ok(st.bufferMiB < 20, `ultra_low buffers ${st.bufferMiB} MiB must be < 20 MiB`);
      }
      if (tier === 'ultra') {
        assert.ok(st.totalTriangles < 5_000_000, `ultra tris ${st.totalTriangles} must be < 5M`);
      }
      // Verify spatial tree patches have localized AABBs (< 1800 m) — zero cross-mount giant AABB!
      tierCtrl.treesGroup.traverse((o) => {
        if (o.isInstancedMesh && o.boundingBox) {
          const sz = o.boundingBox.getSize(new THREE.Vector3());
          assert.ok(sz.x < 1800 && sz.z < 1800, `Tree patch ${o.name} AABB too wide: ${sz.x.toFixed(0)}x${sz.z.toFixed(0)} m`);
        }
      });
      tierReport.push({ tier, ...st });
    }
    console.log('  Tier       | Chunks | DrawCalls | Triangles   | Buffer MiB | Active Trees | Pool Builds');
    console.log('  -----------+--------+-----------+-------------+------------+--------------+------------');
    for (const r of tierReport) {
      console.log(
        `  ${r.tier.padEnd(10)} | ${String(r.loadedChunks).padStart(6)} | ${String(r.drawCalls).padStart(9)} | ` +
        `${r.totalTriangles.toLocaleString().padStart(11)} | ${r.bufferMiB.toFixed(2).padStart(10)} | ` +
        `${r.activeTreeInstances.toLocaleString().padStart(12)} | ${String(r.treePoolBuilds).padStart(11)}`,
      );
    }

    // Verify outer hillside skirt automatically turns visible when jumping to Malha on `low` tier (H4!)
    tierCtrl.update(new THREE.Vector3(-4276, 120, 3000), 13.0, 'low');
    await tierCtrl.flushPendingLoads();
    const skirtObj = tierCtrl.group.getObjectByName('modern-full-outer-hillside-skirt');
    assert.ok(skirtObj && skirtObj.visible, 'Outer hillside skirt must stay visible at Malha even on low tier!');

    // WebGPU/TSL readiness & 100% leak-free disposal audit on full `high` state
    tierCtrl.update(mountCam, 20.5, 'high');
    await tierCtrl.flushPendingLoads();
    const audit = auditSceneWebGpuReadiness(tierCtrl.group);
    assert.equal(audit.tslFallbackMaterials, 0);
    assert.equal(audit.glslShaderMaterials, 0);
    assert.equal(audit.glslOnBeforeCompileHooks, 0);
    assert.equal(audit.readinessPct, 100);

    const trackedGeos = new Set();
    const trackedMats = new Set();
    const trackedTexs = new Set();
    const trackedInstanced = new Set();
    tierCtrl.group.traverse((obj) => {
      if (obj.isInstancedMesh) trackedInstanced.add(obj);
      if (obj.isMesh || obj.isInstancedMesh) {
        assertExactBufferGeometry(obj.geometry, obj.name || 'unnamed-mesh');
        trackedGeos.add(obj.geometry);
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          assert.equal(m.side, THREE.FrontSide);
          assert.equal(m.defines?.TB_NO_POINT_LIGHTS, '');
          assert.equal(m.onBeforeCompile, THREE.Material.prototype.onBeforeCompile);
          trackedMats.add(m);
          for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'aoMap']) {
            if (m[k]) trackedTexs.add(m[k]);
          }
        }
      }
    });
    const disposedGeos = new Set();
    const disposedMats = new Set();
    const disposedTexs = new Set();
    const disposedInstanced = new Set();
    for (const g of trackedGeos) { const o = g.dispose.bind(g); g.dispose = () => { disposedGeos.add(g); o(); }; }
    for (const m of trackedMats) { const o = m.dispose.bind(m); m.dispose = () => { disposedMats.add(m); o(); }; }
    for (const t of trackedTexs) { const o = t.dispose.bind(t); t.dispose = () => { disposedTexs.add(t); o(); }; }
    for (const im of trackedInstanced) { const o = im.dispose.bind(im); im.dispose = () => { disposedInstanced.add(im); o(); }; }

    tierCtrl.dispose();
    assert.equal(disposedGeos.size, trackedGeos.size, `Geometry leak: ${disposedGeos.size}/${trackedGeos.size}`);
    assert.equal(disposedMats.size, trackedMats.size, `Material leak: ${disposedMats.size}/${trackedMats.size}`);
    assert.equal(disposedTexs.size, trackedTexs.size, `Texture leak: ${disposedTexs.size}/${trackedTexs.size}`);
    assert.equal(disposedInstanced.size, trackedInstanced.size, `InstancedMesh leak: ${disposedInstanced.size}/${trackedInstanced.size}`);
    assert.equal(tierCtrl.group.children.length, 0);
    console.log(
      `  OK: WebGPU 100% (${audit.pbrReadyMaterials} PBR mats, 0 fallbacks), low-tier Malha skirt active, ` +
      `dispose freed ${disposedGeos.size} geos / ${disposedInstanced.size} tree patches / ${disposedMats.size} mats / ${disposedTexs.size} textures (0 leaks).`,
    );

    console.log('\n=== 6/7 Bounded 404 Give-Up & Camera-Jump Fetch Cancellation (H7) ===');
    // 6a. Permanent 404 give-up (exact 1 attempt, never 20+ retries)
    let missing404Hits = 0;
    const fourOhFourFetcher = async (url) => {
      if (url.endsWith('c_0_0.bin')) {
        missing404Hits++;
        return new Response('Not Found', { status: 404 });
      }
      return fsFetcher(url);
    };
    const retryCtrl = createModernJerusalemFull({ baseUrl: '/data/jerusalem-modern/', fetcher: fourOhFourFetcher, quality: 'ultra_low' });
    for (let i = 0; i < 20; i++) {
      retryCtrl.update(new THREE.Vector3(-59.52 + (i % 2) * 100, 120, 0), 13.0, 'ultra_low');
      await retryCtrl.flushPendingLoads();
    }
    assert.equal(missing404Hits, 1, `Expected permanent 404 give-up after 1 request, got ${missing404Hits}`);
    retryCtrl.dispose();

    // 6b. Camera-jump per-request AbortController cancellation (0 stale mounts)
    const pendingResolvers = [];
    let abortedCount = 0;
    let totalStarted = 0;
    const slowOriginFetcher = async (url, signal) => {
      if (url.endsWith('manifest.json')) return fsFetcher(url);
      totalStarted++;
      return new Promise((resolve, reject) => {
        const onAbort = () => {
          abortedCount++;
          const err = new Error('Aborted');
          err.name = 'AbortError';
          reject(err);
        };
        if (signal?.aborted) return onAbort();
        signal?.addEventListener('abort', onAbort, { once: true });
        pendingResolvers.push(async () => {
          signal?.removeEventListener('abort', onAbort);
          resolve(await fsFetcher(url));
        });
      });
    };
    const abortCtrl = createModernJerusalemFull({ baseUrl: '/data/jerusalem-modern/', fetcher: slowOriginFetcher, quality: 'low' });
    abortCtrl.update(new THREE.Vector3(-59.52, 120, 0), 13.0, 'low');
    await abortCtrl.manifestReady;
    await new Promise((r) => setTimeout(r, 20));
    const startedAtOrigin = totalStarted;
    assert.ok(startedAtOrigin >= 3, `Expected >= 3 concurrent origin fetches, got ${startedAtOrigin}`);
    // Immediately jump camera 5.2 km away to Malha -> all origin fetches must abort!
    abortCtrl.update(new THREE.Vector3(-4276, 120, 3000), 13.0, 'low');
    assert.equal(abortedCount, startedAtOrigin, `Expected all ${startedAtOrigin} in-flight origin fetches aborted on camera jump, got ${abortedCount}`);
    // Resolve any remaining deferred promises and ensure 0 origin chunks mounted
    for (const fn of pendingResolvers) await fn().catch(() => {});
    assert.equal(abortCtrl.chunksGroup.getObjectByName('modern-chunk-c_0_0'), undefined, 'Stale origin chunk c_0_0 must never mount after jump');
    abortCtrl.dispose();
    console.log(`  OK: 404 stopped after 1 attempt; camera jump aborted ${abortedCount}/${startedAtOrigin} in-flight fetches with 0 stale mounts.`);

    if (!flags['no-browser']) {
      console.log('\n=== 7/7 Headless Chromium Playwright Visual Verification ===');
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
            file: '01_downtown_mahane_yehuda_waldorf.png',
            eye: [-2460, 210, -520],
            target: [-1460, 58, -140],
            solarHour: 11.0,
            quality: 'high',
          },
          {
            file: '02_aerial_greater_jerusalem.png',
            eye: [1950, 1450, 2150],
            target: [-750, 40, -120],
            solarHour: 14.0,
            quality: 'high',
          },
          {
            file: '03_jerusalem_twilight_night_glow.png',
            eye: [-1820, 310, 680],
            target: [-1120, 48, -120],
            solarHour: 20.5,
            quality: 'high',
          },
          {
            file: '04_malha_teddy_pais_high.png',
            eye: [-3620, 195, 3360],
            target: [-4160, -45, 2995],
            solarHour: 15.0,
            quality: 'high',
          },
          {
            file: '05_malha_low_tier_skirt.png',
            eye: [-3620, 195, 3360],
            target: [-4160, -45, 2995],
            solarHour: 15.0,
            quality: 'low',
          },
        ];

        for (const shot of shots) {
          const res = await page.evaluate((s) => window.__MODERN_FULL_TEST__.renderShot(s), shot);
          assert.equal(res.audit.tslFallbackMaterials, 0, `${shot.file}: TSL fallback found`);
          assert.equal(res.audit.readinessPct, 100, `${shot.file}: WebGPU readiness < 100%`);
          const shotPath = path.join(outDir, shot.file);
          await page.screenshot({ path: shotPath });
          const size = fs.statSync(shotPath).size;
          assert.ok(size > 15_000, `${shot.file}: screenshot unexpectedly small (${size} bytes)`);
          console.log(
            `  Rendered ${shot.file} (${(size / 1024).toFixed(1)} KB) — ` +
            `q=${shot.quality}, ${res.stats.buildingsLoaded.toLocaleString()} bldgs, ` +
            `${res.stats.activeTreeInstances.toLocaleString()} trees, ${res.stats.totalTriangles.toLocaleString()} tris, ${res.stats.bufferMiB} MiB`,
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

  console.log('\nALL 13-FINDING FULL MODERN JERUSALEM CHECKS PASSED!');
}

runTests().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
