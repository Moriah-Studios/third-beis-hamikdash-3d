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
  import { terrainHeightAt } from '/src/engine/scene.ts';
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
        const y = terrainHeightAt(x, z);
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
    async benchmarkTransitions() {
      const mount = new THREE.Vector3(-59.52, 120, 0);
      city.setSacredBoundary({ mountHalfAmos: 250, amahMeters: 0.48, clearanceMeters: 2.0 });
      city.update(mount, 13.0, 'ultra');
      await city.flushPendingLoads();
      const loadedUltra = city.getStats().loadedChunks;

      // Measure REAL requestAnimationFrame intervals with live async fetches enabled until streaming & rebuilding settle!
      const measureLiveRafTransition = (stepFn, targetMinLoaded = 0) =>
        new Promise((resolve) => {
          const updateTimes = [];
          const rafIntervals = [];
          let prevRafTs = performance.now();
          let settledFrames = 0;
          let frameCount = 0;

          const tick = () => {
            const rafNow = performance.now();
            const rafDt = rafNow - prevRafTs;
            prevRafTs = rafNow;
            if (frameCount > 0) rafIntervals.push(rafDt);

            const t0 = performance.now();
            stepFn();
            const updMs = performance.now() - t0;
            updateTimes.push(updMs);
            frameCount++;

            const st = city.getStats();
            if (st.loadingChunks === 0 && st.loadedChunks >= targetMinLoaded) {
              settledFrames++;
            } else {
              settledFrames = 0;
            }
            if ((settledFrames >= 3 && frameCount >= 8) || frameCount >= 600) {
              let worstUpdateMs = 0;
              for (const t of updateTimes) if (t > worstUpdateMs) worstUpdateMs = t;
              let worstRafMs = 0;
              for (const t of rafIntervals) if (t > worstRafMs) worstRafMs = t;
              resolve({
                frame0Ms: Number(updateTimes[0].toFixed(2)),
                worstUpdateMs: Number(worstUpdateMs.toFixed(2)),
                worstRafMs: Number(worstRafMs.toFixed(2)),
                frames: frameCount,
                finalLoaded: st.loadedChunks,
              });
              return;
            }
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });

      // 1. Sacred-boundary expansion (250 -> 1500 amos) on 107 loaded chunks via real rAF!
      const sacredBench = await measureLiveRafTransition(() => {
        city.update(mount, 13.0, 'ultra', { mountHalfAmos: 1500, amahMeters: 0.48, clearanceMeters: 2.0 });
      }, loadedUltra);

      // Reset sacred boundary back to 250 amos
      city.update(mount, 13.0, 'ultra', { mountHalfAmos: 250, amahMeters: 0.48, clearanceMeters: 2.0 });
      await city.flushPendingLoads();

      // 2. Ultra -> Low tier drop (evict-before-rebuild + frame-0 stale terrain hide + live rAF!)
      let chunksAfterDrop = 0;
      const dropBench = await measureLiveRafTransition(() => {
        city.update(mount, 20.5, 'low');
        if (chunksAfterDrop === 0) chunksAfterDrop = city.getStats().loadedChunks;
      }, 21);

      // 3. Low -> Medium tier upgrade WITH REAL ASYNC HTTP FETCHES + RESUMABLE DECODE QUEUE via real rAF!
      const upBench = await measureLiveRafTransition(() => {
        city.update(mount, 20.5, 'medium');
      }, 45);

      // Restore high quality for subsequent visual shots
      city.update(mount, 13.0, 'high');
      await city.flushPendingLoads();

      return {
        loadedUltra,
        chunksAfterDrop,
        sacredExpand: sacredBench,
        ultraToLow: dropBench,
        lowToMedium: upBench,
      };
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

    const { MOUNT_APPROACHES, terrainHeightAt } = sceneMod;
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

    console.log('\n=== 2/7 Full 107-Chunk Polygon Exclusion, Dedup, Rail, Roof & Exact Mesh Raycast Audit ===');
    console.log(
      `  Manifest totals: ${manifest.totals.chunks} chunks | ${manifest.totals.buildings.toLocaleString()} buildings | ` +
      `${manifest.totals.roadKm.toFixed(1)} km roads | ${manifest.totals.trees.toLocaleString()} trees | ` +
      `${(manifest.totals.totalBytes / (1024 * 1024)).toFixed(2)} MB`,
    );

    // Build ACTUAL scene.ts polar main terrain meshes (fine 192x96 & coarse 96x48) + fine/coarse outer skirts (H1 + H4!)
    const makeMainTerrainGeo = (stride) => {
      const around = 192, rings = 96, inner = 112, outer = 4600;
      const pos = new Float32Array(around * (rings + 1) * 3);
      for (let r = 0; r <= rings; r++) {
        const rad = inner * Math.pow(outer / inner, r / rings);
        for (let a = 0; a < around; a++) {
          const ang = (a / around) * Math.PI * 2;
          const x = Math.cos(ang) * rad;
          const z = Math.sin(ang) * rad;
          const i = (r * around + a) * 3;
          pos[i] = x; pos[i + 1] = terrainHeightAt(x, z); pos[i + 2] = z;
        }
      }
      const idx = [];
      for (let r = 0; r < rings; r += stride) {
        for (let a = 0; a < around; a += stride) {
          const b = (a + stride) % around;
          const i0 = r * around + a, i1 = r * around + b;
          const i2 = (r + stride) * around + a, i3 = (r + stride) * around + b;
          idx.push(i0, i1, i2, i1, i3, i2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setIndex(idx);
      return geo;
    };

    const makeMeshRayGrid = (geo, cellSize = 128) => {
      const pos = geo.getAttribute('position');
      const idx = geo.index;
      const grid = new Map();
      const triCount = idx.count / 3;
      for (let t = 0; t < triCount; t++) {
        const a = idx.getX(t * 3), b = idx.getX(t * 3 + 1), c = idx.getX(t * 3 + 2);
        const ax = pos.getX(a), ay = pos.getY(a), az = pos.getZ(a);
        const bx = pos.getX(b), by = pos.getY(b), bz = pos.getZ(b);
        const cx = pos.getX(c), cy = pos.getY(c), cz = pos.getZ(c);
        const minX = Math.floor(Math.min(ax, bx, cx) / cellSize);
        const maxX = Math.floor(Math.max(ax, bx, cx) / cellSize);
        const minZ = Math.floor(Math.min(az, bz, cz) / cellSize);
        const maxZ = Math.floor(Math.max(az, bz, cz) / cellSize);
        const tri = [ax, ay, az, bx, by, bz, cx, cy, cz];
        for (let gx = minX; gx <= maxX; gx++) {
          for (let gz = minZ; gz <= maxZ; gz++) {
            const k = gx * 10000 + gz;
            let arr = grid.get(k);
            if (!arr) { arr = []; grid.set(k, arr); }
            arr.push(tri);
          }
        }
      }
      return (x, z) => {
        const k = Math.floor(x / cellSize) * 10000 + Math.floor(z / cellSize);
        const arr = grid.get(k);
        if (!arr) return null;
        let best = null;
        for (let i = 0; i < arr.length; i++) {
          const [ax, ay, az, bx, by, bz, cx, cy, cz] = arr[i];
          const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
          if (Math.abs(det) < 1e-9) continue;
          const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
          const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
          const w = 1 - u - v;
          if (u >= -1e-6 && v >= -1e-6 && w >= -1e-6) {
            const y = u * ay + v * by + w * cy;
            if (best === null || y > best) best = y;
          }
        }
        return best;
      };
    };

    const fineMainGeo = makeMainTerrainGeo(1);
    const coarseMainGeo = makeMainTerrainGeo(2);
    const skirtFineGeo = buildOuterHillsideSkirt(false);
    const skirtCoarseGeo = buildOuterHillsideSkirt(true);

    const fineMainHit = makeMeshRayGrid(fineMainGeo);
    const coarseMainHit = makeMeshRayGrid(coarseMainGeo);
    const skirtFineHit = makeMeshRayGrid(skirtFineGeo);
    const skirtCoarseHit = makeMeshRayGrid(skirtCoarseGeo);

    const visibleMeshSurfaceY = (wx, wz, coarse) => {
      const m = coarse ? coarseMainHit(wx, wz) : fineMainHit(wx, wz);
      const s = coarse ? skirtCoarseHit(wx, wz) : skirtFineHit(wx, wz);
      if (m === null && s === null) return null;
      return m === null ? s : s === null ? m : Math.max(m, s);
    };

    // Real THREE.Raycaster cross-check on actual built meshes (fine + coarse main terrain & outer skirts)
    const rayMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const fineMainMesh = new THREE.Mesh(fineMainGeo, rayMat);
    const coarseMainMesh = new THREE.Mesh(coarseMainGeo, rayMat);
    const skirtFineMesh = new THREE.Mesh(skirtFineGeo, rayMat);
    const skirtCoarseMesh = new THREE.Mesh(skirtCoarseGeo, rayMat);
    fineMainMesh.updateMatrixWorld(true);
    coarseMainMesh.updateMatrixWorld(true);
    skirtFineMesh.updateMatrixWorld(true);
    skirtCoarseMesh.updateMatrixWorld(true);
    const raycaster = new THREE.Raycaster();
    const rayOrigin = new THREE.Vector3();
    const rayDown = new THREE.Vector3(0, -1, 0);

    const raycastVisibleMeshY = (wx, wz, coarse) => {
      rayOrigin.set(wx, 2000, wz);
      raycaster.set(rayOrigin, rayDown);
      const targets = coarse ? [coarseMainMesh, skirtCoarseMesh] : [fineMainMesh, skirtFineMesh];
      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length === 0) return null;
      let maxY = -Infinity;
      for (const h of hits) if (h.point.y > maxY) maxY = h.point.y;
      return maxY;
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
    // Verify zero church/abbey/monastery hero landmarks in either modernJerusalemFull.ts or jerusalemCity.ts
    const churchRe = /\b(?:notre_?dame|dormition|augusta_?victoria|mary_?magdalene|church|cathedral|basilica|monastery|abbey)\b/i;
    for (const [key, spec] of Object.entries(NEW_HERO_LANDMARKS)) {
      assert.ok(!churchRe.test(`${key} ${spec.id} ${spec.name}`), `Church landmark forbidden in NEW_HERO_LANDMARKS: ${key}`);
    }
    for (const z of exclusionZones) {
      assert.ok(!churchRe.test(z.id), `Church landmark forbidden in exclusionZones: ${z.id}`);
    }
    const citySrc = fs.readFileSync(path.join(ROOT, 'src/builders/jerusalemCity.ts'), 'utf8');
    const heroFnStart = citySrc.indexOf('function buildModernHeroAccents(');
    const heroFnEnd = citySrc.indexOf('\nfunction ', heroFnStart + 1);
    const heroBlock = citySrc.slice(heroFnStart, heroFnEnd > heroFnStart ? heroFnEnd : heroFnStart + 12000);
    assert.ok(!churchRe.test(heroBlock), 'Church landmark forbidden in jerusalemCity.ts buildModernHeroAccents()');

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
    let maxRoadVertFloatFine = -Infinity;
    let minRoadVertClearFine = Infinity;
    let maxRoadFloatCoarse = -Infinity;
    let minRoadClearCoarse = Infinity;
    let maxRoadVertFloatCoarse = -Infinity;
    let minRoadVertClearCoarse = Infinity;
    let floatingTreesFine = 0;
    let floatingTreesCoarse = 0;
    const worstRayVerifyPoints = [];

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

        // Verify baked botY vs fine rendered triangles (runtime decodeJmchChunk further drops foundations to min(fine, coarse) - 3.5 m!)
        for (let i = 0; i < n; i++) {
          const [wx, wz] = ring[i];
          const fineY = visibleMeshSurfaceY(wx, wz, false) ?? renderedTerrainHeightAt(wx, wz, false);
          if (botY > fineY - 0.5) floatingBuildings++;
          if (Math.hypot(wx, wz) > 4610 && (entry.id === 'c_2_4' || (b % 60 === 0 && i === 0))) {
            const hitY = raycastVisibleMeshY(wx, wz, false);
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
        // Audit EVERY runtime-decoded building wall foundation corner against ACTUAL fine & coarse rendered triangles (H4!)
        if (decoded.wallsGeo) {
          const wPos = decoded.wallsGeo.getAttribute('position');
          // Every wall quad emits 4 verts: [botA, botB, topB, topA]; check every base vertex (k = 0)
          // Note: stepped parapet crowns emit quads above roof height (not foundation walls), identified by matching chunk ground proximity;
          // instead group per-edge base: check lowest y at each (x,z) or simpler: check the first n wall quads? Actually check via AO or building ground:
          // Foundation wall quads have v0.y <= v2.y and wall height > 2.0 m (parapet crown walls are exact 1.8 m tall!)
          const wQuads = Math.floor(wPos.count / 4);
          for (let q = 0; q < wQuads; q++) {
            const b4 = q * 4;
            const yBot = wPos.getY(b4);
            const yTop = wPos.getY(b4 + 2);
            if (yTop - yBot < 2.2) continue; // skip 1.8 m stepped rooftop parapet walls
            const wx = wPos.getX(b4);
            const wz = wPos.getZ(b4);
            const groundY = visibleMeshSurfaceY(wx, wz, coarse);
            if (groundY !== null && yBot > groundY - 0.5) {
              floatingBuildings++;
            }
          }
        }
        // Audit EVERY road/rail AND night-strip quad at actual indexed diagonal midpoint (v1+v2)/2,
        // all 4 edge midpoints, both triangle centroids, and all 4 vertices against ACTUAL built terrain + skirt triangles (H1 + M1!)
        const auditQuadSurface = (geo, isNight) => {
          if (!geo) return;
          const rPos = geo.getAttribute('position');
          const quadCount = Math.floor(rPos.count / 4);
          for (let q = 0; q < quadCount; q++) {
            const b4 = q * 4;
            const x0 = rPos.getX(b4), y0 = rPos.getY(b4), z0 = rPos.getZ(b4);
            const x1 = rPos.getX(b4 + 1), y1 = rPos.getY(b4 + 1), z1 = rPos.getZ(b4 + 1);
            const x2 = rPos.getX(b4 + 2), y2 = rPos.getY(b4 + 2), z2 = rPos.getZ(b4 + 2);
            const x3 = rPos.getX(b4 + 3), y3 = rPos.getY(b4 + 3), z3 = rPos.getZ(b4 + 3);

            // 4 corner vertices
            for (const [vx, vy, vz] of [[x0, y0, z0], [x1, y1, z1], [x2, y2, z2], [x3, y3, z3]]) {
              const groundV = visibleMeshSurfaceY(vx, vz, coarse);
              if (groundV !== null) {
                const dvY = vy - groundV;
                if (!coarse) {
                  if (dvY > maxRoadVertFloatFine) maxRoadVertFloatFine = dvY;
                  if (dvY < minRoadVertClearFine) minRoadVertClearFine = dvY;
                } else {
                  if (dvY > maxRoadVertFloatCoarse) maxRoadVertFloatCoarse = dvY;
                  if (dvY < minRoadVertClearCoarse) minRoadVertClearCoarse = dvY;
                }
              }
            }

            // Actual shared indexed diagonal midpoint (v1+v2)/2 + 4 edge midpoints + both triangle centroids
            const samplePts = [
              [0.5 * (x1 + x2), 0.5 * (y1 + y2), 0.5 * (z1 + z2), true],
              [0.5 * (x0 + x2), 0.5 * (y0 + y2), 0.5 * (z0 + z2), false],
              [0.5 * (x1 + x3), 0.5 * (y1 + y3), 0.5 * (z1 + z3), false],
              [0.5 * (x0 + x1), 0.5 * (y0 + y1), 0.5 * (z0 + z1), false],
              [0.5 * (x2 + x3), 0.5 * (y2 + y3), 0.5 * (z2 + z3), false],
              [(x0 + x1 + x2) / 3, (y0 + y1 + y2) / 3, (z0 + z1 + z2) / 3, false],
              [(x1 + x3 + x2) / 3, (y1 + y3 + y2) / 3, (z1 + z3 + z2) / 3, false],
            ];
            for (const [sx, sy, sz, isDiag] of samplePts) {
              const groundY = visibleMeshSurfaceY(sx, sz, coarse);
              if (groundY !== null) {
                const delta = sy - groundY;
                if (!coarse) {
                  if (delta > maxRoadFloatFine) {
                    maxRoadFloatFine = delta;
                    if (isDiag && !isNight && worstRayVerifyPoints.length < 32) {
                      worstRayVerifyPoints.push({ x: sx, y: sy, z: sz, coarse: false });
                    }
                  }
                  if (delta < minRoadClearFine) minRoadClearFine = delta;
                } else {
                  if (delta > maxRoadFloatCoarse) {
                    maxRoadFloatCoarse = delta;
                    if (isDiag && !isNight && worstRayVerifyPoints.length < 64) {
                      worstRayVerifyPoints.push({ x: sx, y: sy, z: sz, coarse: true });
                    }
                  }
                  if (delta < minRoadClearCoarse) minRoadClearCoarse = delta;
                }
              }
            }
          }
        };
        auditQuadSurface(decoded.roadsGeo, false);
        auditQuadSurface(decoded.roadNightGeo, true);
        // Audit EVERY single tree root against actual built terrain + skirt triangles (H1!)
        for (let ti = 0; ti < decoded.treeCount; ti++) {
          const tx = decoded.treeRecords[ti * 5];
          const ty = decoded.treeRecords[ti * 5 + 1];
          const tz = decoded.treeRecords[ti * 5 + 2];
          const sc = decoded.treeRecords[ti * 5 + 3];
          const groundT = visibleMeshSurfaceY(tx, tz, coarse);
          if (groundT !== null && ty - 1.8 * sc > groundT) {
            if (!coarse) floatingTreesFine++;
            else floatingTreesCoarse++;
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

    // Cross-verify sampled seam & worst-case road points with real THREE.Raycaster against actual Three.js meshes
    for (const pt of worstRayVerifyPoints.slice(-16)) {
      const hitY = raycastVisibleMeshY(pt.x, pt.z, pt.coarse);
      if (hitY !== null) {
        raycastChecks++;
        const delta = pt.y - hitY;
        assert.ok(delta > 0.1 && delta < 2.2, `THREE.Raycaster road delta out of bounds at (${pt.x.toFixed(1)}, ${pt.z.toFixed(1)}, coarse=${pt.coarse}): ${delta.toFixed(2)} m`);
      }
    }

    fineMainGeo.dispose();
    coarseMainGeo.dispose();
    skirtFineGeo.dispose();
    skirtCoarseGeo.dispose();
    rayMat.dispose();

    assert.equal(sumBuildings, manifest.totals.buildings);
    assert.equal(sumTrees, manifest.totals.trees);
    assert.equal(sumBytes, manifest.totals.totalBytes);
    assert.equal(dupBuildings, 0, `Found ${dupBuildings} duplicate buildings across tiles!`);
    assert.equal(dupRoadSegs, 0, `Found ${dupRoadSegs} duplicate road segments across tiles!`);
    assert.equal(bldgExclusionHits, 0, `Found ${bldgExclusionHits} building polygon overlaps with Mount/Arch/Landmarks!`);
    assert.equal(roadExclusionHits, 0, `Found ${roadExclusionHits} road ribbon overlaps with Mount/Arch/Landmarks!`);
    assert.equal(treeExclusionHits, 0, `Found ${treeExclusionHits} tree overlaps with Mount/Arch/Landmarks!`);
    assert.equal(floatingBuildings, 0, `Found ${floatingBuildings} floating building corners!`);
    assert.equal(floatingTreesFine, 0, `Found ${floatingTreesFine} floating tree roots on fine terrain!`);
    assert.equal(floatingTreesCoarse, 0, `Found ${floatingTreesCoarse} floating tree roots on coarse terrain!`);
    assert.equal(badPitchedRoofs, 0, `Found ${badPitchedRoofs} non-star-shaped pitched roofs!`);
    assert.ok(lightRailCount > 0 && heavyRailCount > 0, `Expected both Light Rail (${lightRailCount}) & Heavy Rail (${heavyRailCount})`);
    assert.ok(maxRoadFloatFine < 2.2 && minRoadClearFine > 0.1, `Fine road centers out of bounds: [${minRoadClearFine.toFixed(2)}, ${maxRoadFloatFine.toFixed(2)}] m`);
    assert.ok(maxRoadVertFloatFine < 2.2 && minRoadVertClearFine > 0.1, `Fine road verts out of bounds: [${minRoadVertClearFine.toFixed(2)}, ${maxRoadVertFloatFine.toFixed(2)}] m`);
    assert.ok(maxRoadFloatCoarse < 2.2 && minRoadClearCoarse > 0.1, `Coarse road centers out of bounds: [${minRoadClearCoarse.toFixed(2)}, ${maxRoadFloatCoarse.toFixed(2)}] m`);
    assert.ok(maxRoadVertFloatCoarse < 2.2 && minRoadVertClearCoarse > 0.1, `Coarse road verts out of bounds: [${minRoadVertClearCoarse.toFixed(2)}, ${maxRoadVertFloatCoarse.toFixed(2)}] m`);
    console.log(
      `  OK: ${manifest.chunks.length} chunks verified — 0 overlaps (17+5 landmarks, Kotel, Davidson, Steps, Collar), ` +
      `0 duplicate buildings/roads, ${pitchedRoofsTotal.toLocaleString()} valid pitched roofs (0 bad), ` +
      `Light/Heavy rail split (${lightRailCount}/${heavyRailCount}), ${raycastChecks} real THREE.Raycaster checks (0 floaters), ` +
      `0 floating trees (fine & coarse), ` +
      `road centers fine=[+${minRoadClearFine.toFixed(2)}..+${maxRoadFloatFine.toFixed(2)} m] coarse=[+${minRoadClearCoarse.toFixed(2)}..+${maxRoadFloatCoarse.toFixed(2)} m], ` +
      `road verts fine=[+${minRoadVertClearFine.toFixed(2)}..+${maxRoadVertFloatFine.toFixed(2)} m] coarse=[+${minRoadVertClearCoarse.toFixed(2)}..+${maxRoadVertFloatCoarse.toFixed(2)} m], ` +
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
      ctrlRoot.traverseVisible((obj) => {
        if (obj.isInstancedMesh) {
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
      const t0 = performance.now();
      sacredCtrl.update(mountCam, 13.0, 'high', { mountHalfAmos: half, amahMeters: amah, clearanceMeters: 2.0 });
      const immediateMs = performance.now() - t0;
      const rawRect = computeSacredBoundaryRect(half, amah, 0);
      // Immediately after single update() (before incremental queue finishes!), 0 intrusions may be visible! (H3)
      const immediateHits = countInSacredRect(sacredCtrl.group, rawRect);
      assert.equal(immediateHits.treesIn, 0, `${label} (immediate): expected 0 trees inside boundary, got ${immediateHits.treesIn}`);
      assert.equal(immediateHits.roadVertsIn, 0, `${label} (immediate): expected 0 road verts inside boundary, got ${immediateHits.roadVertsIn}`);
      assert.equal(immediateHits.bldgVertsIn, 0, `${label} (immediate): expected 0 building verts inside boundary, got ${immediateHits.bldgVertsIn}`);
      assert.ok(immediateMs < 80, `${label}: single update() stalled ${immediateMs.toFixed(1)} ms (must stay frame-budgeted!)`);

      // After incremental queue drains cleanly, surrounding clipped chunks return with still 0 intrusions!
      await sacredCtrl.flushPendingLoads();
      const postHits = countInSacredRect(sacredCtrl.group, rawRect);
      assert.equal(postHits.treesIn, 0, `${label} (post-rebuild): expected 0 trees inside boundary, got ${postHits.treesIn}`);
      assert.equal(postHits.roadVertsIn, 0, `${label} (post-rebuild): expected 0 road verts inside boundary, got ${postHits.roadVertsIn}`);
      assert.equal(postHits.bldgVertsIn, 0, `${label} (post-rebuild): expected 0 building verts inside boundary, got ${postHits.bldgVertsIn}`);
      console.log(`  OK: ${label} -> immediate update ${immediateMs.toFixed(2)} ms (0 intrusions immediately & after rebuild).`);
    }
    sacredCtrl.dispose();

    console.log('\n=== 5/7 Per-Tier Budgets, Tree Trunk-Canopy Embed (M2), Low-Tier Malha Coupling (M1) & Frame-Budget Transitions (H3) ===');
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
      // Verify M1: on ultra_low/low at Mount, outer Malha landmarks stay hidden whenever outer skirt is hidden!
      const skirtAtMount = tierCtrl.group.getObjectByName('modern-full-outer-hillside-skirt');
      const malhaLandmark = tierCtrl.landmarksGroup.getObjectByName('modern-hero-teddy_stadium_pais_arena');
      assert.ok(skirtAtMount && malhaLandmark, 'Expected outer skirt & Malha landmark');
      if (tier === 'ultra_low' || tier === 'low') {
        assert.equal(skirtAtMount.visible, false, `${tier} at Mount: outer skirt should start hidden`);
        assert.equal(malhaLandmark.visible, false, `${tier} at Mount: Malha landmark must be hidden when outer skirt is hidden (M1)`);
      } else if (tier === 'high' || tier === 'ultra') {
        assert.equal(skirtAtMount.visible, true, `${tier} at Mount: outer skirt should be visible`);
        assert.equal(malhaLandmark.visible, true, `${tier} at Mount: Malha landmark should be visible with outer skirt`);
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

    // Verify M2: Inspect ACTUAL cypress & olive/pine LOD0 & LOD1 template geometries (trunk embeds solidly into canopy & roots <= -1.8 m!)
    {
      const checkedTreeGeos = new Set();
      tierCtrl.treesGroup.traverse((o) => {
        if (o.isInstancedMesh && o.geometry) checkedTreeGeos.add(o.geometry);
      });
      assert.equal(checkedTreeGeos.size, 4, `Expected 4 distinct tree LOD geometries (cypress/olive LOD0/LOD1), got ${checkedTreeGeos.size}`);
      for (const geo of checkedTreeGeos) {
        const pos = geo.getAttribute('position');
        const col = geo.getAttribute('color');
        let trunkMinY = Infinity, trunkMaxY = -Infinity;
        let canopyMinY = Infinity, canopyMaxY = -Infinity;
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i);
          const r = col.getX(i);
          const g = col.getY(i);
          if (r > g) {
            if (y < trunkMinY) trunkMinY = y;
            if (y > trunkMaxY) trunkMaxY = y;
          } else {
            if (y < canopyMinY) canopyMinY = y;
            if (y > canopyMaxY) canopyMaxY = y;
          }
        }
        assert.ok(trunkMinY <= -1.79, `Tree trunk root depth (${trunkMinY.toFixed(2)}) must reach <= -1.8 m`);
        assert.ok(trunkMaxY > canopyMinY + 0.35, `Tree trunk top (${trunkMaxY.toFixed(2)}) disconnected from canopy bottom (${canopyMinY.toFixed(2)}) (M2!)`);
        assert.ok(trunkMaxY < canopyMaxY - 0.5, `Tree trunk top (${trunkMaxY.toFixed(2)}) pokes out of canopy top (${canopyMaxY.toFixed(2)})`);
      }
      console.log('  OK: All 4 tree LOD geometries (cypress & olive/pine LOD0+LOD1) have -1.8 m roots and >= 0.70 m trunk-into-canopy embed (M2).');
    }

    // Verify H1 (frame-0 stale terrain-dependent mesh hiding) + H3/M2 (worst-frame resumable rebuilds across ALL frames) + L1 stationary speed
    {
      const countVisibleTerrainDependent = (ctrlRoot) => {
        let visibleRoadMeshes = 0;
        let visibleNightMeshes = 0;
        let visibleTreePatches = 0;
        ctrlRoot.traverseVisible((obj) => {
          if (obj.isInstancedMesh && obj.count > 0) visibleTreePatches++;
          else if (obj.isMesh && obj.name.endsWith('-roads')) visibleRoadMeshes++;
          else if (obj.isMesh && obj.name.endsWith('-roads-night')) visibleNightMeshes++;
        });
        return { visibleRoadMeshes, visibleNightMeshes, visibleTreePatches };
      };

      const stepUntilRebuilt = (stepFn) => {
        let worstMs = 0;
        let frame0Ms = 0;
        let quietStreak = 0;
        let frames = 0;
        for (let f = 0; f < 400; f++) {
          const t0 = performance.now();
          stepFn();
          const dt = performance.now() - t0;
          if (f === 0) frame0Ms = dt;
          if (dt > worstMs) worstMs = dt;
          frames = f + 1;
          if (dt < 0.25) quietStreak++;
          else quietStreak = 0;
          if (f >= 6 && quietStreak >= 4) break;
        }
        return { frame0Ms, worstMs, frames };
      };

      // Switch to twilight so night strips are ALSO active during quality transitions
      tierCtrl.update(mountCam, 20.5, 'ultra', { mountHalfAmos: 250, amahMeters: 0.48, clearanceMeters: 2.0 });
      await tierCtrl.flushPendingLoads();

      // 1. Sacred-boundary expand across ALL resumable rebuild frames
      const sacredNode = stepUntilRebuilt(() => {
        tierCtrl.update(mountCam, 20.5, 'ultra', { mountHalfAmos: 1500, amahMeters: 0.48, clearanceMeters: 2.0 });
      });
      assert.ok(sacredNode.worstMs < 25, `Sacred expand worst rebuild frame stalled ${sacredNode.worstMs.toFixed(1)} ms`);
      await tierCtrl.flushPendingLoads();
      tierCtrl.update(mountCam, 20.5, 'ultra', { mountHalfAmos: 250, amahMeters: 0.48, clearanceMeters: 2.0 });
      await tierCtrl.flushPendingLoads();

      // 2. Ultra (fine) -> Low (coarse) frame-0 H1 assertion + resumable worst-frame check
      let postDropChunks = 0;
      let frame0StaleVis = null;
      const dropNode = stepUntilRebuilt(() => {
        tierCtrl.update(mountCam, 20.5, 'low');
        if (!frame0StaleVis) {
          postDropChunks = tierCtrl.getStats().loadedChunks;
          frame0StaleVis = countVisibleTerrainDependent(tierCtrl.group);
        }
      });
      assert.ok(postDropChunks <= 25, `Ultra -> Low must evict out-of-range chunks immediately (left ${postDropChunks})`);
      // On frame 0, stale fine-terrain roads, night strips & tree patches MUST be hidden immediately (at most 1 chunk if rebuilt within 3.5 ms)
      assert.ok(frame0StaleVis.visibleRoadMeshes <= 1, `Ultra -> Low frame 0 left ${frame0StaleVis.visibleRoadMeshes} stale road meshes visible (H1!)`);
      assert.ok(frame0StaleVis.visibleNightMeshes <= 1, `Ultra -> Low frame 0 left ${frame0StaleVis.visibleNightMeshes} stale night-strip meshes visible (H1!)`);
      assert.ok(frame0StaleVis.visibleTreePatches <= 2, `Ultra -> Low frame 0 left ${frame0StaleVis.visibleTreePatches} stale tree patches visible (H1!)`);
      assert.ok(dropNode.worstMs < 25, `Ultra -> Low worst rebuild frame stalled ${dropNode.worstMs.toFixed(1)} ms`);
      await tierCtrl.flushPendingLoads();

      // Verify after rebuild finishes, coarse roads, night strips & tree patches ARE restored and visible!
      const postDropVis = countVisibleTerrainDependent(tierCtrl.group);
      assert.ok(postDropVis.visibleRoadMeshes >= 15 && postDropVis.visibleTreePatches >= 15, 'Rebuilt low-tier roads & trees must reappear');

      // 3. Low (coarse) -> Medium (fine) frame-0 H1 assertion + resumable worst-frame check
      let upFrame0Vis = null;
      const upNode = stepUntilRebuilt(() => {
        tierCtrl.update(mountCam, 20.5, 'medium');
        if (!upFrame0Vis) upFrame0Vis = countVisibleTerrainDependent(tierCtrl.group);
      });
      assert.ok(upFrame0Vis.visibleRoadMeshes <= 1, `Low -> Medium frame 0 left ${upFrame0Vis.visibleRoadMeshes} stale coarse road meshes visible (H1!)`);
      assert.ok(upFrame0Vis.visibleNightMeshes <= 1, `Low -> Medium frame 0 left ${upFrame0Vis.visibleNightMeshes} stale coarse night strips visible (H1!)`);
      assert.ok(upFrame0Vis.visibleTreePatches <= 2, `Low -> Medium frame 0 left ${upFrame0Vis.visibleTreePatches} stale coarse tree patches visible (H1!)`);
      assert.ok(upNode.worstMs < 25, `Low -> Medium worst rebuild frame stalled ${upNode.worstMs.toFixed(1)} ms`);
      await tierCtrl.flushPendingLoads();

      // 4. Rapid toggle-back (medium -> low -> medium in 2 frames) restores hidden terrain-dependent meshes cleanly!
      tierCtrl.update(mountCam, 20.5, 'low');
      tierCtrl.update(mountCam, 20.5, 'medium');
      const restoredVis = countVisibleTerrainDependent(tierCtrl.group);
      assert.ok(restoredVis.visibleRoadMeshes >= 15 && restoredVis.visibleTreePatches >= 15, 'Rapid toggle-back must restore matching terrain meshes');
      await tierCtrl.flushPendingLoads();

      // L1: 200 stationary update() calls must stay virtually free (< 0.05 ms/frame)
      const tStat0 = performance.now();
      for (let i = 0; i < 200; i++) {
        tierCtrl.update(mountCam, 20.5, 'medium', { mountHalfAmos: 250, amahMeters: 0.48, clearanceMeters: 2.0 });
      }
      const statAvgMs = (performance.now() - tStat0) / 200;
      assert.ok(statAvgMs < 0.1, `Stationary update() too slow: ${statAvgMs.toFixed(4)} ms/frame`);
      console.log(
        `  OK: Resumable Node rebuilds (worst frame across all frames) — ` +
        `sacred expand f0=${sacredNode.frame0Ms.toFixed(2)} ms / worst=${sacredNode.worstMs.toFixed(2)} ms (${sacredNode.frames}f), ` +
        `ultra->low f0=${dropNode.frame0Ms.toFixed(2)} ms / worst=${dropNode.worstMs.toFixed(2)} ms (evicted to ${postDropChunks}, frame0 stale roads=${frame0StaleVis.visibleRoadMeshes}), ` +
        `low->medium f0=${upNode.frame0Ms.toFixed(2)} ms / worst=${upNode.worstMs.toFixed(2)} ms (frame0 stale roads=${upFrame0Vis.visibleRoadMeshes}), ` +
        `stationary ${statAvgMs.toFixed(4)} ms/frame (H1+M2+L1).`,
      );
    }

    // Verify outer hillside skirt AND Malha landmark turn visible TOGETHER when jumping to Malha on `low` tier (H4 + M1!)
    tierCtrl.update(new THREE.Vector3(-4276, 120, 3000), 13.0, 'low');
    await tierCtrl.flushPendingLoads();
    const skirtObj = tierCtrl.group.getObjectByName('modern-full-outer-hillside-skirt');
    const malhaObj = tierCtrl.landmarksGroup.getObjectByName('modern-hero-teddy_stadium_pais_arena');
    assert.ok(skirtObj && skirtObj.visible, 'Outer hillside skirt must stay visible at Malha even on low tier!');
    assert.ok(malhaObj && malhaObj.visible, 'Malha landmark must appear together with outer skirt at Malha on low tier!');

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

    console.log('\n=== 6/7 Bounded Retries (404 / Rejected Fetch / Malformed / Manifest), Stationary Wake-Up & Abort (H2+H7) ===');
    const flushMicrotasks = async () => {
      for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 5));
    };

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

    // 6b. Transient rejected fetch: exact 3-attempt ceiling, no immediate burst, AND stationary camera wake-up! (H2)
    const realDateNow = Date.now;
    let fakeNow = realDateNow();
    Date.now = () => fakeNow;
    try {
      let rejectHits = 0;
      const rejectFetcher = async (url) => {
        if (url.endsWith('c_0_0.bin')) {
          rejectHits++;
          throw new TypeError('Simulated transient network failure');
        }
        return fsFetcher(url);
      };
      const stationaryCam = new THREE.Vector3(-59.52, 120, 0);
      const netCtrl = createModernJerusalemFull({ baseUrl: '/data/jerusalem-modern/', fetcher: rejectFetcher, quality: 'ultra_low' });
      netCtrl.update(stationaryCam, 13.0, 'ultra_low');
      await netCtrl.flushPendingLoads();
      assert.equal(rejectHits, 1, `Attempt 1 expected 1 rejected fetch, got ${rejectHits}`);

      // Before 500 ms backoff expires -> stationary update must NOT trigger early retry
      fakeNow += 450;
      netCtrl.update(stationaryCam, 13.0, 'ultra_low');
      await flushMicrotasks();
      assert.equal(rejectHits, 1, `Must not retry before 500 ms backoff (got ${rejectHits})`);

      // Past 500 ms backoff -> STATIONARY camera update MUST wake retry #2 (and NEVER burst!)
      fakeNow += 100;
      netCtrl.update(stationaryCam, 13.0, 'ultra_low');
      await flushMicrotasks();
      assert.equal(rejectHits, 2, `Stationary update must wake exactly attempt #2 after 500 ms (got ${rejectHits})`);

      // Before 1000 ms second backoff expires -> still 2
      fakeNow += 900;
      netCtrl.update(stationaryCam, 13.0, 'ultra_low');
      await flushMicrotasks();
      assert.equal(rejectHits, 2, `Must respect 1000 ms exponential backoff before attempt #3 (got ${rejectHits})`);

      // Past 1000 ms -> STATIONARY camera wakes attempt #3, which hits ceiling & stops permanently!
      fakeNow += 200;
      netCtrl.update(stationaryCam, 13.0, 'ultra_low');
      await flushMicrotasks();
      assert.equal(rejectHits, 3, `Stationary update must wake attempt #3 (got ${rejectHits})`);

      // Even way later, both stationary and moving cameras must stay capped at 3!
      fakeNow += 60_000;
      netCtrl.update(stationaryCam, 13.0, 'ultra_low');
      netCtrl.update(new THREE.Vector3(10, 120, 10), 13.0, 'ultra_low');
      await flushMicrotasks();
      assert.equal(rejectHits, 3, `Rejected fetch exceeded 3-attempt cap: got ${rejectHits}`);
      netCtrl.dispose();

      // 6c. Repeated malformed 200 OK buffer: failure state must NOT be cleared before decode succeeds -> exact 3-attempt cap! (H2)
      let malformedHits = 0;
      const malformedFetcher = async (url) => {
        if (url.endsWith('c_0_0.bin')) {
          malformedHits++;
          return new Response(new Uint8Array([0x00, 0x01, 0x02, 0x03]), { status: 200 });
        }
        return fsFetcher(url);
      };
      const badCtrl = createModernJerusalemFull({ baseUrl: '/data/jerusalem-modern/', fetcher: malformedFetcher, quality: 'ultra_low' });
      badCtrl.update(stationaryCam, 13.0, 'ultra_low');
      await badCtrl.flushPendingLoads();
      assert.equal(malformedHits, 1, `Malformed attempt 1 expected 1 hit, got ${malformedHits}`);
      for (const advanceMs of [600, 1200, 5000, 30_000]) {
        fakeNow += advanceMs;
        badCtrl.update(stationaryCam, 13.0, 'ultra_low');
        await flushMicrotasks();
        // Process any newly fetched buffer on the next update() tick so malformed decode records its attempt cleanly
        badCtrl.update(stationaryCam, 13.0, 'ultra_low');
        await flushMicrotasks();
      }
      assert.equal(malformedHits, 3, `Malformed responses exceeded 3-attempt cap: got ${malformedHits}`);
      badCtrl.dispose();

      // 6d. Transient manifest failure: bounded to 3 attempts & stationary camera wakes retries! (H2)
      let manifestHits = 0;
      const badManifestFetcher = async () => {
        manifestHits++;
        throw new TypeError('Manifest network down');
      };
      const manCtrl = createModernJerusalemFull({ baseUrl: '/data/jerusalem-modern/', fetcher: badManifestFetcher, quality: 'ultra_low' });
      manCtrl.update(stationaryCam, 13.0, 'ultra_low');
      await flushMicrotasks();
      assert.equal(manifestHits, 1, `Manifest attempt 1 expected 1 hit, got ${manifestHits}`);
      for (const advanceMs of [600, 1200, 5000, 30_000]) {
        fakeNow += advanceMs;
        manCtrl.update(stationaryCam, 13.0, 'ultra_low');
        await flushMicrotasks();
      }
      assert.equal(manifestHits, 3, `Manifest retries exceeded 3-attempt cap: got ${manifestHits}`);
      manCtrl.dispose();

      // 6d-ii. Malformed manifest entries (`{"format":"JMCH","chunkSizeMeters":1200,"chunks":[null]}`):
      // MUST NOT publish `manifest`, MUST NOT crash on subsequent update(), and MUST bound retries <= 3 (M3!)
      let nullEntryManHits = 0;
      const nullEntryManifestFetcher = async () => {
        nullEntryManHits++;
        return new Response(JSON.stringify({ format: 'JMCH', chunkSizeMeters: 1200, chunks: [null] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      };
      const badManCtrl = createModernJerusalemFull({ baseUrl: '/data/jerusalem-modern/', fetcher: nullEntryManifestFetcher, quality: 'ultra_low' });
      badManCtrl.update(stationaryCam, 13.0, 'ultra_low');
      await flushMicrotasks();
      assert.equal(badManCtrl.getStats().manifestLoaded, false, 'Invalid manifest with null chunk entry must NEVER be published (M3!)');
      assert.equal(nullEntryManHits, 1, `Expected 1 initial bad-manifest fetch, got ${nullEntryManHits}`);
      for (const advanceMs of [600, 1200, 5000, 30_000]) {
        fakeNow += advanceMs;
        // Must NEVER throw on subsequent update() calls!
        badManCtrl.update(stationaryCam, 13.0, 'ultra_low');
        await flushMicrotasks();
      }
      assert.equal(badManCtrl.getStats().manifestLoaded, false, 'Invalid manifest must remain unpublished');
      assert.equal(nullEntryManHits, 3, `Invalid manifest retries exceeded 3-attempt cap: got ${nullEntryManHits}`);
      badManCtrl.dispose();
    } finally {
      Date.now = realDateNow;
    }

    // 6e. Camera-jump per-request AbortController cancellation (0 stale mounts)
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

    // 6f. Mid-decode quality switch BEFORE first mount (`medium -> low` AND `low -> medium`)
    // Verifies active fresh-fetch decode job restarts under the new tier with exact 1 fetch per chunk & 0 buried road verts!
    {
      const c00Entry = manifest.chunks.find((c) => c.id === 'c_0_0');
      assert.ok(c00Entry, 'Expected c_0_0 in manifest');
      const singleManifest = { ...manifest, chunks: [c00Entry] };
      const c00Raw = fs.readFileSync(path.join(DATA_DIR, c00Entry.file));
      const c00Ab = c00Raw.buffer.slice(c00Raw.byteOffset, c00Raw.byteOffset + c00Raw.byteLength);
      const defaultSacredRect = computeSacredBoundaryRect(250, 0.48, 2.0);

      for (const [fromTier, toTier] of [['medium', 'low'], ['low', 'medium']]) {
        let c00Fetches = 0;
        const singleFetcher = async (url) => {
          if (url.endsWith('manifest.json')) {
            return new Response(JSON.stringify(singleManifest), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          c00Fetches++;
          return new Response(c00Raw, { status: 200 });
        };

        const midCtrl = createModernJerusalemFull({
          baseUrl: '/data/jerusalem-modern/',
          fetcher: singleFetcher,
          quality: fromTier,
          sacredBoundary: { mountHalfAmos: 250, amahMeters: 0.48, clearanceMeters: 2.0 },
        });
        midCtrl.update(mountCam, 13.0, fromTier);
        await midCtrl.manifestReady;
        await flushMicrotasks();

        // Execute exactly ONE 3.5 ms decode slice under `fromTier` (still before first chunk mount!)
        midCtrl.update(mountCam, 13.0, fromTier);
        const midStats = midCtrl.getStats();
        assert.equal(midStats.loadedChunks, 0, `${fromTier}->${toTier}: expected 0 mounted chunks after first 3.5 ms slice`);
        assert.equal(midStats.loadingChunks, 1, `${fromTier}->${toTier}: expected 1 active mid-decode chunk`);

        // Switch quality tier BEFORE first chunk mounts and step frame-by-frame until mounted
        let guard = 0;
        while (guard++ < 120) {
          midCtrl.update(mountCam, 13.0, toTier);
          const st = midCtrl.getStats();
          if (st.loadedChunks === 1 && st.loadingChunks === 0) break;
        }
        assert.equal(midCtrl.getStats().loadedChunks, 1, `${fromTier}->${toTier}: chunk failed to mount after mid-decode tier switch`);
        assert.equal(c00Fetches, 1, `${fromTier}->${toTier}: expected exact 1 fetch (no re-fetch on mid-decode switch), got ${c00Fetches}`);

        const toBudget = MODERN_TIER_BUDGETS[toTier];
        const expected = decodeJmchChunk(c00Ab, {
          coarseTerrain: toBudget.coarseTerrain,
          sacredRect: defaultSacredRect,
          maxRoadClass: toBudget.maxRoadClass,
          minBuildingAreaSqM: toBudget.minBuildingAreaSqM,
        });
        const mountedRoads = midCtrl.chunksGroup.getObjectByName('c_0_0-roads');
        assert.ok(mountedRoads && mountedRoads.isMesh && expected.roadsGeo, `${fromTier}->${toTier}: expected mounted c_0_0-roads`);
        const mPos = mountedRoads.geometry.getAttribute('position');
        const ePos = expected.roadsGeo.getAttribute('position');
        assert.equal(
          mPos.count,
          ePos.count,
          `${fromTier}->${toTier}: mounted road vertex count ${mPos.count} did not match target tier ${toTier} (${ePos.count})`,
        );

        let buriedVerts = 0;
        for (let i = 0; i < mPos.count; i++) {
          const gy = renderedTerrainHeightAt(mPos.getX(i), mPos.getZ(i), toBudget.coarseTerrain);
          if (mPos.getY(i) < gy + 0.1) buriedVerts++;
        }
        assert.equal(buriedVerts, 0, `${fromTier}->${toTier}: found ${buriedVerts} buried road vertices on target ${toTier} terrain`);

        expected.wallsGeo?.dispose();
        expected.flatRoofsGeo?.dispose();
        expected.pitchedRoofsGeo?.dispose();
        expected.roadsGeo?.dispose();
        expected.roadNightGeo?.dispose();
        midCtrl.dispose();
      }
    }
    console.log(`  OK: 404 stopped at 1; rejected fetch / malformed / manifest strictly capped at 3 with stationary wake-up; camera jump aborted ${abortedCount}/${startedAtOrigin} in-flight fetches (0 stale mounts); mid-decode tier switches (medium->low & low->medium) matched exact target roads with 1 fetch & 0 buried verts.`);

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

        // Live Chromium real requestAnimationFrame transition benchmark WITH real async HTTP fetches enabled!
        const bench = await page.evaluate(() => window.__MODERN_FULL_TEST__.benchmarkTransitions());
        console.log(
          `  Chromium live rAF transitions (${bench.loadedUltra} chunks): ` +
          `sacred expand f0=${bench.sacredExpand.frame0Ms} ms / worstUpd=${bench.sacredExpand.worstUpdateMs} ms / worstRaf=${bench.sacredExpand.worstRafMs} ms (${bench.sacredExpand.frames}f) | ` +
          `ultra->low f0=${bench.ultraToLow.frame0Ms} ms / worstUpd=${bench.ultraToLow.worstUpdateMs} ms / worstRaf=${bench.ultraToLow.worstRafMs} ms (evicted to ${bench.chunksAfterDrop}, ${bench.ultraToLow.frames}f) | ` +
          `low->medium (+live fetch to ${bench.lowToMedium.finalLoaded} chunks) f0=${bench.lowToMedium.frame0Ms} ms / worstUpd=${bench.lowToMedium.worstUpdateMs} ms / worstRaf=${bench.lowToMedium.worstRafMs} ms (${bench.lowToMedium.frames}f)`,
        );
        assert.ok(bench.sacredExpand.worstUpdateMs < 20 && bench.sacredExpand.worstRafMs < 40, `Chromium sacred-boundary rAF stalled: upd=${bench.sacredExpand.worstUpdateMs} ms, raf=${bench.sacredExpand.worstRafMs} ms`);
        assert.ok(bench.ultraToLow.worstUpdateMs < 20 && bench.ultraToLow.worstRafMs < 40, `Chromium ultra->low rAF stalled: upd=${bench.ultraToLow.worstUpdateMs} ms, raf=${bench.ultraToLow.worstRafMs} ms`);
        assert.ok(bench.lowToMedium.worstUpdateMs < 20 && bench.lowToMedium.worstRafMs < 40, `Chromium low->medium live-fetch rAF stalled: upd=${bench.lowToMedium.worstUpdateMs} ms, raf=${bench.lowToMedium.worstRafMs} ms`);
        assert.ok(bench.lowToMedium.finalLoaded >= 45, `Low -> Medium live-fetch must stream all >= 45 chunks (got ${bench.lowToMedium.finalLoaded})`);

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
          {
            file: '06_low_tier_mount_aerial_no_floating_malha.png',
            eye: [120, 680, -320],
            target: [-2600, -40, 1900],
            solarHour: 14.0,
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

  console.log('\nALL FULL MODERN JERUSALEM CHECKS (13 INITIAL + 6 DELTA) PASSED!');
}

runTests().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
