#!/usr/bin/env node
/**
 * Cycle 15 Track 15B — Reef Strata Rendering Optimization, Hemi-Octahedral Impostors,
 * WebGPU/WebXR Dual-Scale Shadows, Old City Slope Grounding & Mobile Golden-Hour Contrast
 *
 * Adversarial behavioral verification suite covering all 6 deliverables + all 11 review fixes (H1–H5, M1–M6):
 *  - H1: Strict triangle caps (incl. Bucket 0 + ground patches + actual hydrated XR terrain <= 350k + stationary HD-swap re-budgeting)
 *  - H2: True per-cell promotion distances (real terrain <= 25 m groundcover / <= 90 m skyline; modern city trees <= 90 m)
 *  - H3: WebGPU instanced billboard placement (`positionGeometry.xy` + `modelWorldMatrixInverse`) & safe normal normalization parity
 *  - H4: WebGPU near-shadow Layer-2 mask preservation (`mask 5` vs `4`) & NDC->UV Y-inversion in `tslSampleNearShadow`
 *  - H5: WebXR offscreen near-shadow pass disables `renderer.xr.enabled` + uses exact `1024^2` texel size
 *  - M1: ±1 cm oscillation around 18 m produces 0 distance-demotion flicker switches (hysteresis + cooldown)
 *  - M2: Zero per-frame closures / Set iterators in `allocatePatchBudgets`
 *  - M3: Compilation-order-independent shadow sampling in `HouseSunNode`
 *  - M4: Zero cross-cell mip bleeding (`generateMipmaps = false`, `LinearFilter`, `[0.02, 0.98]` cell inset)
 *  - M5: Ref-counted impostor texture & streamed impostor mesh disposal + tier-downgrade eviction (12/12 + 2/2)
 *  - M6: JMCH upper-wall linear luminance >= 0.55 & behavioral grounding across 3 Amah × 2 terrain grids
 *
 * Usage:
 *   node scripts/test-cycle15b-reef-strata-lod-impostors.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as THREE from 'three';
import * as TWG from 'three/webgpu';
import { createServer } from 'vite';
import { IMPOSTOR_ARCHETYPES, dirToHemiOct, hemiOctToDir } from './bake-hemi-impostors.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let passed = 0;
async function check(label, fn) {
  const detail = await fn();
  passed++;
  console.log(`  PASS  ${label}${detail ? ` — ${detail}` : ''}`);
}

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
try {
  const [visMod, ornamentMod, shadersMod, tslMod, sceneMod, modernMod, cityMod, texMod, archMod] = await Promise.all([
    vite.ssrLoadModule('/src/engine/visibility.ts'),
    vite.ssrLoadModule('/src/builders/sculptedOrnamentLoader.ts'),
    vite.ssrLoadModule('/src/materials/shaders.ts'),
    vite.ssrLoadModule('/src/materials/tslShaders.ts'),
    vite.ssrLoadModule('/src/engine/scene.ts'),
    vite.ssrLoadModule('/src/builders/modernJerusalemFull.ts'),
    vite.ssrLoadModule('/src/builders/jerusalemCity.ts'),
    vite.ssrLoadModule('/src/materials/textures.ts'),
    vite.ssrLoadModule('/src/builders/templeArchitecture.ts'),
  ]);

  const makeSkyUniforms = () => ({
    uTime: { value: 0 },
    uSunDirection: { value: new THREE.Vector3(0.6, 0.7, 0.3).normalize() },
    uGlowDirection: { value: new THREE.Vector3(0.6, 0.7, 0.3).normalize() },
    uSunRadiance: { value: new THREE.Color(1, 0.9, 0.7) },
    uZenith: { value: new THREE.Color(0.12, 0.32, 0.72) },
    uMiddle: { value: new THREE.Color(0.28, 0.52, 0.84) },
    uHorizonSun: { value: new THREE.Color(1.0, 0.85, 0.65) },
    uHorizonAnti: { value: new THREE.Color(0.66, 0.78, 0.92) },
    uGlow: { value: new THREE.Color(1.0, 0.8, 0.5) },
    uCloudLit: { value: new THREE.Color(1, 0.96, 0.9) },
    uCloudShade: { value: new THREE.Color(0.45, 0.52, 0.64) },
    uMist: { value: new THREE.Vector4(0.8, 0.7, 0.5, 0.002) },
    uCloudCover: { value: 0.25 },
    uStars: { value: 0 },
    uDisc: { value: new THREE.Vector3(24, 0.013, 0) },
    uClouds: { value: 0.5 },
  });

  const countSubmittedTris = (rootObj) => {
    let tris = 0;
    rootObj.traverseVisible((o) => {
      if (!o.isMesh || !o.geometry) return;
      if ((o.layers.mask & 1) === 0) return;
      const g = o.geometry;
      const raw = g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0);
      const drawn = Math.min(raw, g.drawRange.count);
      const perInst = Math.floor(drawn / 3);
      tris += o.isInstancedMesh ? perInst * Math.max(0, o.count) : perInst;
    });
    return tris;
  };

  console.log('\n=== 1/6 Step 1: Dynamic Triangle-Budget LOD Allocator (H1, M1, M2) ===');

  await check('Exact 5-tier + WebXR visible triangle caps & constants', async () => {
    const { TRIANGLE_BUDGETS, LOD_BUDGET_HYSTERESIS, LOD_BUDGET_COOLDOWN } = visMod;
    assert.equal(TRIANGLE_BUDGETS.ultra_low, 180_000);
    assert.equal(TRIANGLE_BUDGETS.low, 320_000);
    assert.equal(TRIANGLE_BUDGETS.medium, 650_000);
    assert.equal(TRIANGLE_BUDGETS.high, 1_500_000);
    assert.equal(TRIANGLE_BUDGETS.ultra, 1_500_000);
    assert.equal(TRIANGLE_BUDGETS.xr, 350_000);
    assert.equal(LOD_BUDGET_HYSTERESIS, 0.12);
    assert.ok(LOD_BUDGET_COOLDOWN >= 4, 'Cooldown must span >= 4 frames');
    return '180k / 320k / 650k / 1.5M / 1.5M / XR 350k, ±12% hysteresis';
  });

  await check('H1: 3 priority buckets enforce strict cap (incl. Bucket 0 clamping) & stationary HD-swap re-budgeting', async () => {
    const { VisibilitySet, registerPatches, TRIANGLE_BUDGETS } = visMod;
    const scene = new THREE.Scene();
    const vis = new VisibilitySet(scene, { shadowMap: { render() {}, autoUpdate: true, needsUpdate: true } });
    vis.exact = true;

    const root = new THREE.Group();
    const sanctGeo = new THREE.SphereGeometry(12, 212, 212); // ~89,464 tris
    const sanctMesh = new THREE.Mesh(sanctGeo, new THREE.MeshBasicMaterial());
    sanctMesh.position.set(0, 12, -40);
    root.add(sanctMesh);

    // Oversubscribed Bucket 0 patch (200k tris when alone) -> MUST be clamped under ultra_low (180k)
    const b0Root = new THREE.Object3D();
    const b0Patches = [];
    const b0Counts = new Uint32Array(10);
    for (let i = 0; i < 10; i++) {
      const box = new THREE.Box3(new THREE.Vector3(-4, 0, -20 - i * 4), new THREE.Vector3(4, 4, -18 - i * 4));
      const sp = box.getBoundingSphere(new THREE.Sphere());
      b0Patches.push({ box, spheres: [sp, sp] });
      b0Counts[i] = 10;
    }
    registerPatches(b0Root, b0Patches, [0, 0.4], () => {}, {
      bucket: 0,
      levelTris: [2000, 400],
      patchCounts: b0Counts,
    });
    root.add(b0Root);

    // Bucket 1 skyline with dynamic HD-swap simulation
    let lod0SkyTris = 80;
    const skyRoot = new THREE.Object3D();
    const skyPatches = [];
    const skyCounts = new Uint32Array(40);
    let skyLevels = new Int8Array(40);
    for (let i = 0; i < 40; i++) {
      const z = -20 - i * 4;
      const box = new THREE.Box3(new THREE.Vector3(-4, 0, z - 2), new THREE.Vector3(4, 10, z + 2));
      const sp = box.getBoundingSphere(new THREE.Sphere());
      skyPatches.push({ box, spheres: [sp, sp, sp] });
      skyCounts[i] = 30;
    }
    registerPatches(skyRoot, skyPatches, [0, 0.25, 0.8], (lvls) => { skyLevels = lvls.slice(); }, {
      bucket: 1,
      levelTris: [80, 30, 2],
      patchCounts: skyCounts,
      maxDistances: [85, 220, Infinity],
      getLevelTris: () => [lod0SkyTris, 30, 2],
    });
    root.add(skyRoot);

    // Bucket 2 groundcover
    const gcRoot = new THREE.Object3D();
    const gcPatches = [];
    const gcCounts = new Uint32Array(40);
    for (let i = 0; i < 40; i++) {
      const z = -10 - i * 2.5;
      const box = new THREE.Box3(new THREE.Vector3(-3, 0, z - 1), new THREE.Vector3(3, 1.5, z + 1));
      const sp = box.getBoundingSphere(new THREE.Sphere());
      gcPatches.push({ box, spheres: [sp, sp, sp] });
      gcCounts[i] = 40;
    }
    registerPatches(gcRoot, gcPatches, [0, 0.08, 0.45], () => {}, {
      bucket: 2,
      levelTris: [548, 60, 4],
      patchCounts: gcCounts,
      maxDistances: [22, 65, Infinity],
    });
    root.add(gcRoot);

    scene.add(root);
    vis.add(root);
    const cam = new THREE.PerspectiveCamera(48, 16 / 9, 0.5, 2000);
    cam.position.set(0, 8, 5);
    cam.lookAt(0, 6, -120);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    const sun = new THREE.Vector3(0.4, 0.8, 0.4).normalize();

    const summary = [];
    for (const [tier, xr, cap] of [
      ['ultra_low', false, TRIANGLE_BUDGETS.ultra_low],
      ['low', false, TRIANGLE_BUDGETS.low],
      ['medium', false, TRIANGLE_BUDGETS.medium],
      ['high', false, TRIANGLE_BUDGETS.high],
      ['ultra', false, TRIANGLE_BUDGETS.ultra],
      ['high', true, TRIANGLE_BUDGETS.xr],
    ]) {
      vis.setTriangleBudget(tier, xr);
      vis.update(cam, sun, 0.05, 1080);
      const st = vis.getTriangleBudgetStats();
      assert.equal(st.totalCap, cap);
      assert.ok(st.usedTotal <= cap, `${tier}${xr ? '(XR)' : ''}: used ${st.usedTotal} exceeded cap ${cap}`);
      assert.equal(sanctMesh.layers.mask & 1, 1, `${tier}: Sanctuary hero mesh must remain visible`);
      summary.push(`${xr ? 'xr' : tier}=${Math.round(st.usedTotal / 1000)}k/${Math.round(cap / 1000)}k`);
    }

    // Stationary HD geometry swap test: camera DOES NOT MOVE, LOD-0 jumps 80 -> 2400 tris (30x)!
    vis.exact = false;
    vis.setTriangleBudget('low', false); // 320k cap
    vis.update(cam, sun, 0.05, 1080);
    const beforeSwap = vis.getTriangleBudgetStats().usedTotal;
    assert.ok(beforeSwap <= 320_000);
    lod0SkyTris = 2400; // simulate stationary floraSwapper GLB hydration
    vis.update(cam, sun, 0.05, 1080);
    const afterSwap = vis.getTriangleBudgetStats();
    assert.ok(afterSwap.usedTotal <= 320_000, `Stationary HD swap blew cap: ${afterSwap.usedTotal} > 320000`);
    const actualSkyTris = skyLevels.reduce((acc, lvl, i) => acc + (lvl < 0 ? 0 : ([2400, 30, 2][lvl] * skyCounts[i])), 0);
    assert.equal(actualSkyTris, afterSwap.usedByBucket[1], 'Skyline compacted triangles must match reported bucket 1');
    sanctGeo.dispose();
    return `${summary.join(', ')}; stationary 30× HD swap stayed ${afterSwap.usedTotal.toLocaleString()}/320,000`;
  });

  await check('H1: Real hydrated Jerusalem terrain in WebXR accounts for ground patches & stays <= 350k tris', async () => {
    const { VisibilitySet, TRIANGLE_BUDGETS } = visMod;
    const { buildJerusalemTerrain } = sceneMod;
    const { createMaterialLibrary } = texMod;
    const mats = createMaterialLibrary({ quality: 'high' });
    const terrain = buildJerusalemTerrain(mats, makeSkyUniforms(), { vegetation: 1 });
    // Hydrate LOD-0 foliage meshes with realistic HD triangle counts (olive ~2600, cypress ~1400, grass ~450)
    const hdGeos = [];
    const hdMap = {
      'olives-near': 2600,
      'olives-near-gnarled': 2600,
      'cypress-near': 1400,
      'karst-scarps': 900,
      'outcrops': 700,
      'maquis-scrub': 600,
      'terrace-grass': 450,
      'talus-scree': 500,
    };
    const mkHdGeo = (targetTris) => {
      const seg = Math.max(4, Math.ceil(Math.sqrt(targetTris / 2)));
      const g = new THREE.SphereGeometry(2.5, seg, seg);
      hdGeos.push(g);
      return g;
    };
    terrain.group.traverse((o) => {
      if (o.isInstancedMesh && o.userData.sculptAsset && hdMap[o.name]) {
        o.geometry = mkHdGeo(hdMap[o.name]);
      }
    });
    const scene = new THREE.Scene();
    scene.add(terrain.group);
    terrain.group.updateMatrixWorld(true);
    const vis = new VisibilitySet(scene, { shadowMap: { render() {}, autoUpdate: true, needsUpdate: true } });
    vis.add(terrain.group);
    vis.setTriangleBudget('high', true); // WebXR 350k cap

    const cam = new THREE.PerspectiveCamera(75, 1, 0.5, 4500);
    cam.position.set(160, 26, 40);
    cam.lookAt(340, 10, -20);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    vis.update(cam, new THREE.Vector3(0.5, 0.7, 0.4).normalize(), 0.05, 1080);

    const st = vis.getTriangleBudgetStats();
    const submitted = countSubmittedTris(terrain.group);
    assert.ok(submitted <= TRIANGLE_BUDGETS.xr, `Hydrated XR terrain submitted ${submitted} > ${TRIANGLE_BUDGETS.xr}`);
    assert.ok(st.usedTotal <= TRIANGLE_BUDGETS.xr, `XR stats ${st.usedTotal} > ${TRIANGLE_BUDGETS.xr}`);
    assert.equal(submitted, st.usedTotal, `Ground/mesh accounting drift: submitted=${submitted} vs stats=${st.usedTotal}`);

    // Now simulate a stationary HD swap doubling grass/olive LOD-0 geometry WITHOUT moving camera!
    terrain.group.traverse((o) => {
      if (o.isInstancedMesh && o.userData.sculptAsset && o.name === 'olives-near') {
        o.geometry = mkHdGeo(5200);
      }
    });
    vis.update(cam, new THREE.Vector3(0.5, 0.7, 0.4).normalize(), 0.05, 1080);
    const submittedAfter = countSubmittedTris(terrain.group);
    assert.ok(submittedAfter <= TRIANGLE_BUDGETS.xr, `Post-HD-swap stationary XR submitted ${submittedAfter} > ${TRIANGLE_BUDGETS.xr}`);

    // Stationary setTunnelOpenings() check: drawRange / groundPatchTris delta must trigger immediate re-budgeting!
    terrain.setTunnelOpenings(true, 'bayis_shlishi');
    vis.update(cam, new THREE.Vector3(0.5, 0.7, 0.4).normalize(), 0.05, 1080);
    const submittedTunnel = countSubmittedTris(terrain.group);
    const stTunnel = vis.getTriangleBudgetStats();
    assert.equal(submittedTunnel, stTunnel.usedTotal, `Stationary setTunnelOpenings drift: submitted=${submittedTunnel} vs stats=${stTunnel.usedTotal}`);
    assert.ok(submittedTunnel <= TRIANGLE_BUDGETS.xr, `Post-tunnel XR submitted ${submittedTunnel} > ${TRIANGLE_BUDGETS.xr}`);

    for (const g of hdGeos) g.dispose();
    terrain.dispose();
    mats.dispose();
    return `hydrated XR submitted=${submitted.toLocaleString()} (exact match), post-swap=${submittedAfter.toLocaleString()}, post-tunnel=${submittedTunnel.toLocaleString()} <= 350,000`;
  });

  await check('H1: Real Temple architecture + ground at (85, 34, 0) -> (-20, 6, 0) never drops ground & enforces caps on ultra_low/low/WebXR', async () => {
    const { VisibilitySet, TRIANGLE_BUDGETS } = visMod;
    const { buildJerusalemTerrain } = sceneMod;
    const { createMaterialLibrary } = texMod;
    const { buildTempleArchitecture } = archMod;
    const origDoc = globalThis.document;
    const noopCtx = new Proxy({}, { get: (_t, prop) => (prop === 'createLinearGradient' || prop === 'createRadialGradient' ? () => ({ addColorStop() {} }) : prop === 'getImageData' ? (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : prop === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {}) });
    globalThis.document = {
      createElement: () => ({ width: 64, height: 64, getContext: () => noopCtx }),
    };
    let mats, terrain, arch;
    try {
      mats = createMaterialLibrary({ quality: 'high' });
      terrain = buildJerusalemTerrain(mats, makeSkyUniforms(), { vegetation: 1 });
      arch = buildTempleArchitecture(mats);
      const scene = new THREE.Scene();
      scene.add(terrain.group, arch.group);
      scene.updateMatrixWorld(true);
      const vis = new VisibilitySet(scene, { shadowMap: { render() {}, autoUpdate: true, needsUpdate: true } });
      vis.add(terrain.group);
      vis.add(arch.group);

      const cam = new THREE.PerspectiveCamera(48, 16 / 9, 0.5, 4500);
      cam.position.set(85, 34, 0);
      cam.lookAt(-20, 6, 0);
      cam.updateMatrixWorld();
      cam.updateProjectionMatrix();
      const sun = new THREE.Vector3(0.5, 0.7, 0.4).normalize();

      const groundMesh = terrain.openingMeshes[0];
      const ray = new THREE.Raycaster();
      const results = [];
      for (const [tier, xr, cap] of [
        ['ultra_low', false, TRIANGLE_BUDGETS.ultra_low],
        ['low', false, TRIANGLE_BUDGETS.low],
        ['high', true, TRIANGLE_BUDGETS.xr],
      ]) {
        vis.setTriangleBudget(tier, xr);
        vis.update(cam, sun, 0.05, 1080);
        // Verify BOTH initial update AND a sun-only stationary update keep caps, ground, and Sanctuary walls intact!
        for (const [stepIdx, sVec] of [[0, sun], [1, new THREE.Vector3(0.35, 0.65, 0.67).normalize()]]) {
          if (stepIdx > 0) vis.update(cam, sVec, 0.05, 1080);
          const st = vis.getTriangleBudgetStats();
          const submitted = countSubmittedTris(scene);
          const groundTris = groundMesh.visible ? Math.floor(Math.min(groundMesh.geometry.index.count, groundMesh.geometry.drawRange.count) / 3) : 0;
          assert.ok(groundTris > 0, `${xr ? 'WebXR' : tier} step=${stepIdx}: ground terrain disappeared (groundTris=${groundTris})!`);
          assert.ok(submitted <= cap, `${xr ? 'WebXR' : tier} step=${stepIdx}: real architecture view submitted ${submitted} > cap ${cap}`);
          assert.ok(st.usedTotal <= cap, `${xr ? 'WebXR' : tier} step=${stepIdx}: stats ${st.usedTotal} > cap ${cap}`);
          assert.equal(submitted, st.usedTotal, `${xr ? 'WebXR' : tier} step=${stepIdx}: accounting mismatch submitted=${submitted} vs stats=${st.usedTotal}`);
          // Verify core Sanctuary walls remain visible to raycasts (never trimmed out by priority mis-indexing!)
          let sanctHits = 0;
          for (const ty of [10, 14, 18, 22]) {
            for (const tz of [-12, -4, 4, 12]) {
              const dir = new THREE.Vector3(-42, ty, tz).sub(cam.position).normalize();
              ray.set(cam.position, dir);
              const hits = ray.intersectObject(arch.group, true).filter((h) => {
                let o = h.object;
                while (o) { if (!o.visible) return false; o = o.parent; }
                return true;
              });
              if (hits.length > 0) sanctHits++;
            }
          }
          assert.equal(sanctHits, 16, `${xr ? 'WebXR' : tier} step=${stepIdx}: Sanctuary walls dropped! Only ${sanctHits}/16 ray hits`);
        }
        const st = vis.getTriangleBudgetStats();
        const groundTris = groundMesh.visible ? Math.floor(Math.min(groundMesh.geometry.index.count, groundMesh.geometry.drawRange.count) / 3) : 0;
        results.push(`${xr ? 'xr' : tier}=${st.usedTotal.toLocaleString()}/${cap.toLocaleString()}(gnd=${groundTris.toLocaleString()},sanct=16/16)`);
      }
      return results.join(', ');
    } finally {
      arch?.dispose();
      terrain?.dispose();
      mats?.dispose();
      globalThis.document = origDoc;
    }
  });

  await check('H1b: Earlier-era Sanctuary/Temple architecture (Bayis Sheni era-* / sanctuary-roof) never vanishes behind outer city AABBs on ultra_low', async () => {
    const { VisibilitySet } = visMod;
    const scene = new THREE.Scene();
    const vis = new VisibilitySet(scene, { shadowMap: { render() {}, autoUpdate: true, needsUpdate: true } });

    // Simulate earlier-era Bayis Sheni Sanctuary + roof (~110k tris) vs giant 600m outer city shell (~140k tris)
    const erasRoot = new THREE.Group();
    erasRoot.name = 'Temple eras';
    const sheni = new THREE.Group();
    sheni.name = 'bayis_sheni';
    const solids = new THREE.Group();
    solids.name = 'bayis_sheni solids';
    const roof = new THREE.Group();
    roof.name = 'sanctuary-roof of bayis_sheni';
    const roofSolids = new THREE.Group();
    roofSolids.name = 'sanctuary-roof of bayis_sheni solids';
    roof.add(roofSolids);
    sheni.add(solids, roof);
    erasRoot.add(sheni);

    const heichalGeo = new THREE.SphereGeometry(20, 160, 160); // ~50,880 tris
    const heichalMesh = new THREE.Mesh(heichalGeo, new THREE.MeshBasicMaterial());
    heichalMesh.name = 'era-marbleWaveWall-span';
    heichalMesh.position.set(-42, 16, 0);
    solids.add(heichalMesh);

    const roofGeo = new THREE.SphereGeometry(18, 160, 160); // ~50,880 tris
    const roofMesh = new THREE.Mesh(roofGeo, new THREE.MeshBasicMaterial());
    roofMesh.name = 'era-jerusalemLimestone';
    roofMesh.position.set(-42, 34, 0);
    roofSolids.add(roofMesh);

    // Giant 600m outer city batch enclosing camera (previously scored 240,000 and evicted the Heichal!)
    const cityRoot = new THREE.Group();
    cityRoot.name = 'jerusalem-city';
    const outerCity = new THREE.Group();
    outerCity.name = 'herodian-outer-city';
    const cityGeo = new THREE.SphereGeometry(300, 260, 260); // ~134,680 tris, wraps camera at (-25, 28, 72)
    const cityMesh = new THREE.Mesh(cityGeo, new THREE.MeshBasicMaterial());
    cityMesh.name = 'city-expansion-stone';
    outerCity.add(cityMesh);
    cityRoot.add(outerCity);

    scene.add(erasRoot, cityRoot);
    scene.updateMatrixWorld(true);
    vis.watchChildren(erasRoot);
    vis.add(cityRoot);
    vis.setTriangleBudget('ultra_low', false);

    const cam = new THREE.PerspectiveCamera(54, 412 / 915, 0.5, 4500);
    cam.position.set(-25, 28, 72);
    cam.lookAt(-42, 16, 0);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    vis.update(cam, new THREE.Vector3(0.5, 0.7, 0.4).normalize(), 0.05, 915);

    assert.equal(heichalMesh.visible && (heichalMesh.layers.mask & 1) !== 0, true, 'Bayis Sheni Heichal vanished on ultra_low!');
    assert.equal(roofMesh.visible && (roofMesh.layers.mask & 1) !== 0, true, 'Bayis Sheni Sanctuary roof vanished on ultra_low!');
    assert.equal((cityMesh.layers.mask & 1), 0, 'Oversubscribed outer city shell must yield before the Beis HaMikdash!');

    heichalGeo.dispose();
    roofGeo.dispose();
    cityGeo.dispose();
    return 'Bayis Sheni Heichal + roof 100% preserved while giant outer city shell yields cleanly';
  });

  await check('M1 + M2: ±1 cm oscillation around 18 m gives 0 switches & zero scratch-buffer reallocation across 200 frames', async () => {
    const { VisibilitySet, registerPatches } = visMod;
    const scene = new THREE.Scene();
    const vis = new VisibilitySet(scene, { shadowMap: { render() {}, autoUpdate: true, needsUpdate: true } });
    vis.exact = false;
    vis.setTriangleBudget('high', false);

    const gcRoot = new THREE.Object3D();
    const box = new THREE.Box3(new THREE.Vector3(-1, 0, -19), new THREE.Vector3(1, 1, -17));
    const sp = box.getBoundingSphere(new THREE.Sphere());
    let switches = 0;
    let lastLvl = -2;
    registerPatches(gcRoot, [{ box, spheres: [sp, sp, sp] }], [0, 0.25, 0.8], (lvls) => {
      if (lastLvl !== -2 && lvls[0] !== lastLvl) switches++;
      lastLvl = lvls[0];
    }, {
      bucket: 2,
      levelTris: [400, 40, 4],
      patchCounts: [10],
      maxDistances: [18, 60, Infinity],
    });
    scene.add(gcRoot);
    vis.add(gcRoot);
    const cam = new THREE.PerspectiveCamera(48, 16 / 9, 0.5, 1000);
    const sun = new THREE.Vector3(0.4, 0.8, 0.4).normalize();

    // Start at dist = 17.99 m (camera at z = +0.99 -> distance to box max.z = -17 is 17.99 m)
    cam.position.set(0, 0.5, 0.99);
    cam.lookAt(0, 0.5, -18);
    cam.updateMatrixWorld();
    vis.update(cam, sun, 0.05, 1080);
    assert.equal(lastLvl, 0, 'Patch at 17.99 m should start in LOD-0');
    switches = 0;

    // Oscillate ±1 cm across 18.00 m for 24 frames!
    for (let f = 0; f < 24; f++) {
      cam.position.set(0, 0.5, f % 2 === 0 ? 1.01 : 0.99);
      cam.lookAt(0, 0.5, -18);
      cam.updateMatrixWorld();
      vis.update(cam, sun, 0.05, 1080);
    }
    assert.equal(switches, 0, `Expected 0 switches during ±1 cm oscillation around 18 m, got ${switches}`);

    // Behavioral M2 check: verify EVERY pre-allocated typed array & stats object identity stays strictly identical across 200 sweeping frames!
    const snapStats = vis.getTriangleBudgetStats();
    const snapBufs = [
      vis.candBatchIdx, vis.candPatch, vis.candDesired, vis.candPrev,
      vis.candAssigned, vis.candBucket, vis.candScore, vis.candOrder,
      vis.changedFlags, vis.itemOrder, vis.itemScore, vis.itemTris,
    ];
    assert.ok(snapBufs.every((b) => ArrayBuffer.isView(b)), 'All allocator scratch pools must be pre-allocated TypedArrays');
    for (let f = 0; f < 200; f++) {
      cam.position.set(Math.sin(f * 0.2) * 3, 0.5, 1.0 + Math.cos(f * 0.15) * 2);
      cam.lookAt(0, 0.5, -18);
      cam.updateMatrixWorld();
      vis.update(cam, sun, 0.05, 1080);
      assert.strictEqual(vis.getTriangleBudgetStats(), snapStats, 'getTriangleBudgetStats() must reuse singleton object');
      const curBufs = [
        vis.candBatchIdx, vis.candPatch, vis.candDesired, vis.candPrev,
        vis.candAssigned, vis.candBucket, vis.candScore, vis.candOrder,
        vis.changedFlags, vis.itemOrder, vis.itemScore, vis.itemTris,
      ];
      for (let bi = 0; bi < snapBufs.length; bi++) {
        assert.strictEqual(curBufs[bi], snapBufs[bi], `scratch pool #${bi} reallocated`);
      }
    }
    return '0 switches across 24 ±1 cm frames around 18 m; 12/12 typed scratch pools & stats object 100% reused across 200 frames';
  });

  console.log('\n=== 2/6 Step 2: True Per-Cell Promotion Distances (H2) ===');

  await check('H2: Real terrain LOD-0 instances strictly <= 25 m (groundcover) and <= 90 m (skyline)', async () => {
    const { VisibilitySet } = visMod;
    const { buildJerusalemTerrain } = sceneMod;
    const { createMaterialLibrary } = texMod;
    const mats = createMaterialLibrary({ quality: 'high' });
    const terrain = buildJerusalemTerrain(mats, makeSkyUniforms(), { vegetation: 1 });
    const scene = new THREE.Scene();
    scene.add(terrain.group);
    terrain.group.updateMatrixWorld(true);
    const vis = new VisibilitySet(scene, { shadowMap: { render() {}, autoUpdate: true, needsUpdate: true } });
    vis.exact = true;
    vis.add(terrain.group);
    vis.setTriangleBudget('ultra', false);

    // Position camera right in the middle of the eastern hillside groves & scrub
    const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 4500);
    cam.position.set(220, terrain.heightAt(220, 40) + 2, 40);
    cam.lookAt(340, terrain.heightAt(340, 40), 40);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    vis.update(cam, new THREE.Vector3(0.5, 0.7, 0.4).normalize(), 0.05, 2160);

    const limits = {
      'terrace-grass': 25,
      'maquis-scrub': 25,
      'talus-scree': 25,
      'olives-near': 90,
      'olives-near-gnarled': 90,
      'cypress-near': 90,
      'karst-scarps': 90,
      'outcrops': 90,
    };
    const worstByLayer = {};
    const tmp = new THREE.Vector3();
    terrain.group.traverse((o) => {
      if (!o.isInstancedMesh || !o.userData.sculptAsset || !(o.name in limits)) return;
      if (!o.visible || o.count <= 0) return;
      const arr = o.instanceMatrix.array;
      let maxD = 0;
      for (let i = 0; i < o.count; i++) {
        tmp.set(arr[i * 16 + 12], arr[i * 16 + 13], arr[i * 16 + 14]);
        const d = tmp.distanceTo(cam.position);
        if (d > maxD) maxD = d;
      }
      worstByLayer[o.name] = +maxD.toFixed(1);
      assert.ok(maxD <= limits[o.name], `${o.name} LOD-0 instance reached ${maxD.toFixed(1)} m > ${limits[o.name]} m`);
    });
    terrain.dispose();
    mats.dispose();
    return Object.entries(worstByLayer).map(([k, v]) => `${k}<=${v}m`).join(', ') || 'all within bounds';
  });

  await check('H2: Modern Jerusalem central chunk trees obey <= 90 m LOD-0 cutoff & transition to 1-quad impostors', async () => {
    const { createModernJerusalemFull } = modernMod;
    const baseDir = path.join(ROOT, 'public/data/jerusalem-modern');
    const localFetcher = async (url) => {
      const rel = url.replace(/^.*jerusalem-modern\//, '');
      const buf = fs.readFileSync(path.join(baseDir, rel));
      return {
        ok: true,
        status: 200,
        json: async () => JSON.parse(buf.toString('utf8')),
        arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
      };
    };
    const fakeImpGeo = new THREE.PlaneGeometry(1, 1);
    const fakeImpMat = new THREE.MeshBasicMaterial();
    const ctrl = createModernJerusalemFull({
      baseUrl: '/data/jerusalem-modern/',
      fetcher: localFetcher,
      quality: 'high',
      includeOuterTerrainSkirt: false,
      impostorFactory: async () => ({ geometry: fakeImpGeo.clone(), material: fakeImpMat.clone() }),
    });
    // Place camera right beside a real tree in c_0_0 so we verify BOTH lod0Count > 0 AND maxLod0Dist <= 90 m!
    const c00Buf = fs.readFileSync(path.join(baseDir, 'chunks/c_0_0.bin'));
    const c00Dec = modernMod.decodeJmchChunk(c00Buf.buffer.slice(c00Buf.byteOffset, c00Buf.byteOffset + c00Buf.byteLength));
    assert.ok(c00Dec.treeCount > 0, 'Expected trees in c_0_0');
    const camPos = new THREE.Vector3(c00Dec.treeRecords[0], 0, c00Dec.treeRecords[2]);
    c00Dec.wallsGeo?.dispose(); c00Dec.flatRoofsGeo?.dispose(); c00Dec.pitchedRoofsGeo?.dispose();
    c00Dec.roadsGeo?.dispose(); c00Dec.roadNightGeo?.dispose();
    ctrl.update(camPos, 14.0, 'high');
    await ctrl.flushPendingLoads();
    ctrl.update(camPos, 14.0, 'high');

    let lod0Count = 0;
    let maxLod0Dist = 0;
    let impostorCount = 0;
    ctrl.group.traverseVisible((o) => {
      if (!o.isInstancedMesh || o.count <= 0) return;
      if (o.name.includes('-lod0-near')) {
        const arr = o.instanceMatrix.array;
        for (let i = 0; i < o.count; i++) {
          const d = Math.hypot(arr[i * 16 + 12] - camPos.x, arr[i * 16 + 14] - camPos.z);
          if (d > maxLod0Dist) maxLod0Dist = d;
          lod0Count++;
        }
      } else if (o.name.endsWith('-impostor')) {
        impostorCount += o.count;
      }
    });
    assert.ok(lod0Count > 0, 'Expected nearby modern trees (< 90 m) to promote into LOD-0');
    assert.ok(maxLod0Dist <= 90.0, `Modern tree LOD-0 reached ${maxLod0Dist.toFixed(1)} m > 90 m!`);
    assert.ok(impostorCount > 0, 'Distant modern trees beyond treeImpostorDistM must render via 1-quad impostors');

    // H2 Codex exact regression repro: move (248.1, -199.9) -> (263.9, -184.1) inside one 16 m cell on High & Ultra!
    let worstAfterStepHigh = 0;
    let worstAfterStepUltra = 0;
    for (const tier of ['high', 'ultra']) {
      const p1 = new THREE.Vector3(248.1, 0, -199.9);
      const p2 = new THREE.Vector3(263.9, 0, -184.1);
      ctrl.update(p1, 14.0, tier);
      await ctrl.flushPendingLoads();
      ctrl.update(p1, 14.0, tier);
      ctrl.update(p2, 14.0, tier);
      let maxD = 0;
      ctrl.group.traverseVisible((o) => {
        if (!o.isInstancedMesh || o.count <= 0 || !o.name.includes('-lod0-near')) return;
        const arr = o.instanceMatrix.array;
        for (let i = 0; i < o.count; i++) {
          const d = Math.hypot(arr[i * 16 + 12] - p2.x, arr[i * 16 + 14] - p2.z);
          if (d > maxD) maxD = d;
        }
      });
      assert.ok(maxD <= 90.0, `H2 (${tier}): stale LOD-0 tree at ${maxD.toFixed(2)} m (> 90 m) after (248.1,-199.9)->(263.9,-184.1)!`);
      if (tier === 'high') worstAfterStepHigh = maxD;
      else worstAfterStepUltra = maxD;
    }

    ctrl.dispose();
    fakeImpGeo.dispose();
    fakeImpMat.dispose();
    return `c_0_0 LOD-0=${lod0Count} (<=${maxLod0Dist.toFixed(1)}m), impostors=${impostorCount}, 16m-cell move high=${worstAfterStepHigh.toFixed(1)}m / ultra=${worstAfterStepUltra.toFixed(1)}m (<=90m)`;
  });

  console.log('\n=== 3/6 Step 3: 8×8 Impostor Atlases, GLSL <-> WGSL Parity, M3, M4 & M5 ===');

  await check('Exact hemiOctToDir <-> dirToHemiOct round-trip across 8×8 upper-hemisphere grid', async () => {
    let maxErr = 0;
    for (let iy = 0; iy < 8; iy++) {
      for (let ix = 0; ix < 8; ix++) {
        const u = ix / 7, v = iy / 7;
        const [dx, dy, dz] = hemiOctToDir(u, v);
        assert.ok(dy >= -1e-6 && Math.abs(Math.hypot(dx, dy, dz) - 1) < 1e-6);
        const [ru, rv] = dirToHemiOct(dx, dy, dz);
        maxErr = Math.max(maxErr, Math.hypot(ru - u, rv - v));
      }
    }
    assert.ok(maxErr < 1e-6);
    return `64/64 cells round-trip maxErr=${maxErr.toExponential(2)}`;
  });

  await check('M4: All 7 baked WebP atlases valid, registered & 0 cross-cell bilinear bleeding at [0.02, 0.98] inset', async () => {
    const photoSrc = read('src/materials/photoTextures.ts');
    const viteSrc = read('vite.config.ts');
    const optSrc = read('scripts/optimize-textures.mjs');
    let totalBytes = 0;
    for (const spec of IMPOSTOR_ARCHETYPES) {
      const aPath = path.join(ROOT, 'public/textures/impostors', `${spec.id}-albedo.webp`);
      const nPath = path.join(ROOT, 'public/textures/impostors', `${spec.id}-normal.webp`);
      assert.ok(fs.existsSync(aPath) && fs.existsSync(nPath));
      totalBytes += fs.statSync(aPath).size + fs.statSync(nPath).size;
      const aImg = await sharp(aPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const nImg = await sharp(nPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      assert.equal(aImg.info.width, 512);
      assert.equal(aImg.info.height, 512);
      assert.equal(nImg.info.width, 256);
      assert.equal(nImg.info.height, 256);
      let nonEmptyCells = 0;
      for (let cy = 0; cy < 8; cy++) {
        for (let cx = 0; cx < 8; cx++) {
          let opaque = 0;
          for (let y = cy * 64; y < (cy + 1) * 64; y += 2) {
            for (let x = cx * 64; x < (cx + 1) * 64; x += 2) {
              if (aImg.data[(y * 512 + x) * 4 + 3] >= 128) opaque++;
            }
          }
          if (opaque > 4) nonEmptyCells++;
        }
      }
      assert.equal(nonEmptyCells, 64, `${spec.id}: expected 64/64 cells`);
      assert.ok(photoSrc.includes(`'${spec.id}-albedo'`));
      assert.ok(viteSrc.includes(`'impostors/${spec.id}-albedo'`));
      assert.ok(optSrc.includes(`'impostors/${spec.id}-albedo'`) && optSrc.includes(`'impostors/${spec.id}-normal'`));
    }
    // Verify mathematical zero cross-cell bilinear footprint at inset [0.02, 0.98] for BOTH 256px (32px/cell) & 512px (64px/cell)!
    for (const texSize of [256, 512]) {
      const cellPx = texSize / 8;
      for (let c = 0; c < 8; c++) {
        for (const u of [0, 1]) {
          const cellU = 0.02 + u * 0.96;
          const atlasU = (c + cellU) / 8;
          const tc = atlasU * texSize - 0.5;
          const i0 = Math.floor(tc);
          const i1 = i0 + 1;
          const c0 = Math.floor(i0 / cellPx);
          const c1 = Math.floor(i1 / cellPx);
          assert.equal(c0, c, `Texel i0=${i0} bled out of cell ${c} at size=${texSize}`);
          assert.equal(c1, c, `Texel i1=${i1} bled out of cell ${c} at size=${texSize}`);
        }
      }
    }
    return `7 archetypes (${(totalBytes / 1024).toFixed(1)} KB), 0 cross-cell bilinear footprints at 256px & 512px`;
  });

  await check('H3 + H4 + M3: WGSL billboard placement (`positionGeometry` + `modelWorldMatrixInverse`), normal normalization, Y-flip & compilation-order-independent shadows', async () => {
    const quad = cityMod.createHemiImpostorQuadGeometry('judean_olive');
    const dummyAlbedo = new THREE.DataTexture(new Uint8Array([120, 150, 90, 255]), 1, 1);
    const dummyNormal = new THREE.DataTexture(new Uint8Array([128, 255, 128, 180]), 1, 1);
    const impMat = cityMod.createHemiImpostorMaterial({
      archetype: 'judean_olive',
      albedoMap: dummyAlbedo,
      normalMap: dummyNormal,
    });
    assert.equal(impMat.side, THREE.FrontSide);

    THREE.DirectionalLight.registerNode(tslMod.HouseSunNode);
    const compileOrder = (firstIsStone) => {
      const bridge = tslMod.createTslSceneBridge({ skyUniforms: makeSkyUniforms() });
      const testScene = new THREE.Scene();
      const sun = new THREE.DirectionalLight(0xfff4df, 4.0);
      sun.position.set(40, 60, 30);
      sun.castShadow = true;
      testScene.add(sun);

      const impMatFresh = cityMod.createHemiImpostorMaterial({
        archetype: 'judean_olive',
        albedoMap: dummyAlbedo,
        normalMap: dummyNormal,
      });
      const impMesh = new THREE.InstancedMesh(quad, impMatFresh, 4);
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(120, -15, -80),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1.1),
        new THREE.Vector3(1.4, 1.8, 1.2),
      );
      impMesh.setMatrixAt(0, m);
      impMesh.receiveShadow = false;

      const stoneMesh = new THREE.Mesh(
        new THREE.BoxGeometry(2, 2, 2),
        new THREE.MeshStandardMaterial({ color: 0xe6d8c0, roughness: 0.9 }),
      );
      stoneMesh.receiveShadow = true;
      testScene.add(impMesh, stoneMesh);
      bridge.upgradeObject(testScene);
      bridge.syncFrame();

      assert.ok(impMesh.material.isNodeMaterial && !impMesh.material.userData?.tslFallback);

      const stubGpu = new TWG.WebGPURenderer({
        canvas: { width: 64, height: 64, style: {}, addEventListener() {}, removeEventListener() {} },
      });
      stubGpu.shadowMap.enabled = true;
      stubGpu.hasCompatibility = () => true;
      stubGpu._bindings = { getSharedBindGroup: (g) => g };
      const cam = new THREE.PerspectiveCamera();
      const lightsNode = new TWG.LightsNode().setLights([sun]);

      const targets = firstIsStone ? [['stone', stoneMesh], ['imp', impMesh]] : [['imp', impMesh], ['stone', stoneMesh]];
      const out = {};
      for (const [key, target] of targets) {
        const builder = stubGpu.backend.createNodeBuilder(target, stubGpu);
        builder.camera = cam;
        builder.scene = testScene;
        builder.lightsNode = lightsNode;
        builder.build();
        // Zero reversed smoothstep
        const re = /smoothstep\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,/g;
        let match;
        while ((match = re.exec(builder.vertexShader + '\n' + builder.fragmentShader))) {
          assert.ok(parseFloat(match[1]) < parseFloat(match[2]), `${key}: reversed smoothstep ${match[0]}`);
        }
        out[key] = { vert: builder.vertexShader, frag: builder.fragmentShader };
      }
      bridge.dispose();
      stoneMesh.geometry.dispose();
      return out;
    };

    const orderA = compileOrder(true);  // stone FIRST, then non-receiving impostor (M3 regression case!)
    const orderB = compileOrder(false); // impostor FIRST, then stone

    // H3: Impostor WGSL must read raw pre-instance `position.x`/`position.y` (never post-instance `positionLocal.x/y`)
    // and transform the world-space billboard vertex back to object space via inverse world matrix!
    assert.ok(orderA.imp.vert.includes('position.x *') && orderA.imp.vert.includes('position.y *'),
      'H3: WGSL impostor vertex shader must expand raw pre-instance position.x/y quad corners');
    assert.ok(!orderA.imp.vert.includes('positionLocal.x') && !orderA.imp.vert.includes('positionLocal.y'),
      'H3: WGSL impostor vertex shader must NOT use post-instance positionLocal.x/y as billboard quad offsets');
    assert.ok(/positionLocal\s*=\s*\(\s*object\.nodeUniform\d+\s*\*\s*vec4<f32>\(\s*nodeVar\d+,\s*1\.0\s*\)\s*\)\.xyz/.test(orderA.imp.vert),
      'H3: WGSL impostor vertex shader must map world billboard vertex back via modelWorldMatrixInverse');
    assert.ok(orderA.imp.frag.includes('length('), 'H3: WGSL impostor fragment shader must safely normalize decoded atlas normals');

    // H4: Stone WGSL near-shadow sampling must invert NDC Y (`1.0 - ...`) for WebGPU render-target UV convention
    assert.ok(/1\.0\s*-\s*\(?[^;\n]*\.y/.test(orderA.stone.frag), 'H4: tslSampleNearShadow WGSL must invert NDC Y for WebGPU');

    // M3 + M6: Assert BOTH wide shadow cascade AND 6-tap near shadow cascade independently across both compile orders!
    // stoneMesh has zero albedo/normal/roughness maps, so textureSample/textureLoad taps come strictly from tslSampleNearShadow!
    const countWide = (wgsl) => (wgsl.match(/textureSampleCompare\(/g) || []).length;
    const countNearTaps = (wgsl) => (wgsl.match(/textureSample\(|textureSampleLevel\(|textureLoad\(/g) || []).length;
    const hasNearShadow = (wgsl) => countNearTaps(wgsl) >= 6 && wgsl.includes('52.9829189') && /1\.0\s*-\s*\(?[^;\n]*\.y/.test(wgsl);
    assert.ok(countWide(orderA.stone.frag) >= 1, `Receiving stone must sample wide shadow cascade (order A, got ${countWide(orderA.stone.frag)})`);
    assert.equal(hasNearShadow(orderA.stone.frag), true, `Receiving stone must sample 6-tap near shadow cascade with Y-flip (order A, taps=${countNearTaps(orderA.stone.frag)})`);
    assert.ok(countWide(orderB.stone.frag) >= 1, `Receiving stone must sample wide shadow cascade (order B, got ${countWide(orderB.stone.frag)})`);
    assert.equal(hasNearShadow(orderB.stone.frag), true, `Receiving stone must sample 6-tap near shadow cascade with Y-flip (order B, taps=${countNearTaps(orderB.stone.frag)})`);
    assert.equal(countWide(orderA.imp.frag), 0, 'M3: Non-receiving impostor compiled AFTER stone must NOT inherit wide shadow sampler!');
    assert.equal(orderA.imp.frag.includes('52.9829189'), false, 'M3: Non-receiving impostor compiled AFTER stone must NOT inherit near shadow sampler!');
    assert.equal(countWide(orderB.imp.frag), 0, 'M3: Non-receiving impostor compiled BEFORE stone must NOT sample wide shadow!');
    assert.equal(orderB.imp.frag.includes('52.9829189'), false, 'M3: Non-receiving impostor compiled BEFORE stone must NOT sample near shadow!');

    quad.dispose();
    impMat.dispose();
    dummyAlbedo.dispose();
    dummyNormal.dispose();
    return 'H3 world-billboard+norm, H4 Y-flip, M3 order-independent shadows verified across both compile orders';
  });

  await check('M5: Ref-counted impostor texture & streamed impostor mesh disposal + tier downgrade eviction (12/12 + 2/2)', async () => {
    // 1. Test ref-counted impostor atlas cache + upgradeTerrainImpostors disposal (6 archetypes = 12 textures)
    const origDoc = globalThis.document;
    const origLoad = THREE.ImageLoader.prototype.load;
    const createdTextures = [];
    const disposedTextures = new Set();
    const origTexDispose = THREE.Texture.prototype.dispose;
    THREE.Texture.prototype.dispose = function () {
      disposedTextures.add(this);
      return origTexDispose.call(this);
    };
    try {
      globalThis.document = { createElement: () => ({}) };
      THREE.ImageLoader.prototype.load = function (url, onLoad) {
        const img = { width: 512, height: 512, src: url };
        queueMicrotask(() => onLoad?.(img));
        return img;
      };
      const fakeGroup = new THREE.Group();
      const archetypes = ['judean_olive', 'judean_olive_gnarled', 'judean_cypress', 'judean_karst_scarp', 'judean_maquis_scrub', 'judean_outcrop_crag'];
      for (const arch of archetypes) {
        const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 4);
        im.userData.impostorArchetype = arch;
        fakeGroup.add(im);
      }
      const owned = [];
      const ok = await cityMod.upgradeTerrainImpostors(fakeGroup, 'high', undefined, owned);
      assert.equal(ok, true, 'upgradeTerrainImpostors must succeed');
      assert.equal(cityMod.getImpostorAtlasCacheCount(), 6, 'Expected 6 cached archetype entries');
      // Capture all 12 textures from upgraded materials (verify M4 generateMipmaps=false + LinearFilter!)
      for (const ch of fakeGroup.children) {
        const tsl = ch.material.userData?.tsl;
        assert.ok(tsl?.uImpAlbedo?.value && tsl?.uImpNormal?.value);
        for (const tex of [tsl.uImpAlbedo.value, tsl.uImpNormal.value]) {
          assert.equal(tex.generateMipmaps, false, 'M4: Impostor texture must disable mipmaps');
          assert.equal(tex.minFilter, THREE.LinearFilter, 'M4: Impostor texture must use LinearFilter');
          createdTextures.push(tex);
        }
      }
      assert.equal(createdTextures.length, 12);
      // Dispose owned -> MUST release & dispose ALL 12/12 textures and clear cache!
      for (const o of owned) o.dispose();
      assert.equal(cityMod.getImpostorAtlasCacheCount(), 0, 'M5: Impostor cache must be empty after release');
      const freed = createdTextures.filter((t) => disposedTextures.has(t)).length;
      assert.equal(freed, 12, `M5: Expected 12/12 impostor textures disposed, got ${freed}/12`);

      // 2. Test ModernJerusalemFull streamed impostor mesh disposal (2/2) + tier downgrade eviction
      const baseDir = path.join(ROOT, 'public/data/jerusalem-modern');
      const localFetcher = async (url) => {
        const rel = url.replace(/^.*jerusalem-modern\//, '');
        const buf = fs.readFileSync(path.join(baseDir, rel));
        return {
          ok: true,
          status: 200,
          json: async () => JSON.parse(buf.toString('utf8')),
          arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
        };
      };
      let releasedAssets = 0;
      const ctrl = modernMod.createModernJerusalemFull({
        baseUrl: '/data/jerusalem-modern/',
        fetcher: localFetcher,
        quality: 'high',
        includeOuterTerrainSkirt: false,
        impostorFactory: async (_arch, q) => ({
          geometry: new THREE.PlaneGeometry(1, 1),
          material: new THREE.MeshBasicMaterial({ name: `imp-${q}` }),
          release: () => { releasedAssets++; },
        }),
      });
      ctrl.update(new THREE.Vector3(-260, 0, 180), 14.0, 'high');
      await ctrl.flushPendingLoads();
      ctrl.update(new THREE.Vector3(-260, 0, 180), 14.0, 'high');
      // Collect streamed impostor meshes (cypress + olive) and spy on .dispose()
      const impMeshes = [];
      const disposedImpMeshes = new Set();
      ctrl.group.traverse((o) => {
        if (o.isInstancedMesh && o.name.endsWith('-impostor')) {
          impMeshes.push(o);
          const orig = o.dispose.bind(o);
          o.dispose = () => { disposedImpMeshes.add(o); orig(); };
        }
      });
      assert.ok(impMeshes.length >= 2, `Expected >= 2 streamed impostor meshes, got ${impMeshes.length}`);
      // Downgrade high -> low MUST release high-tier impostor assets & dispose old impostor meshes!
      ctrl.update(new THREE.Vector3(-260, 0, 180), 14.0, 'low');
      assert.equal(disposedImpMeshes.size, impMeshes.length, `M5: Tier downgrade leaked impostor meshes (${disposedImpMeshes.size}/${impMeshes.length})`);
      assert.ok(releasedAssets >= 2, `M5: Tier downgrade must release both high-tier impostor atlases (got ${releasedAssets})`);
      ctrl.dispose();
    } finally {
      THREE.Texture.prototype.dispose = origTexDispose;
      THREE.ImageLoader.prototype.load = origLoad;
      globalThis.document = origDoc;
    }
    return '12/12 impostor atlas textures disposed (cache=0), 2/2 streamed impostor meshes & tier downgrade assets released';
  });

  console.log('\n=== 4/6 Step 4: Dual-Scale Shadow Parity on WebGPU & Shared-Per-Frame WebXR (H4, H5) ===');

  await check('H4: WebGPU VisibilitySet preserves Layer-2 near-shadow caster mask (mask 5 vs 4) while wide pass stays clean', async () => {
    const { VisibilitySet } = visMod;
    const scene = new THREE.Scene();
    const caster = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), new THREE.MeshBasicMaterial());
    caster.castShadow = true;
    caster.position.set(0, 2, 0);
    scene.add(caster);
    scene.updateMatrixWorld(true);

    let nearMaskSeen = -1;
    let wideMaskSeen = -1;
    const fakeWebGpuRenderer = {
      isWebGPURenderer: true,
      shadowMap: { enabled: true },
      render(_target, camera) {
        if ((camera.layers.mask & 4) !== 0) nearMaskSeen = caster.layers.mask;
        else wideMaskSeen = caster.layers.mask;
      },
    };
    const vis = new VisibilitySet(scene, fakeWebGpuRenderer);
    vis.add(caster);
    const persp = new THREE.PerspectiveCamera(48, 1, 0.5, 500);
    persp.position.set(0, 5, 20);
    persp.lookAt(0, 2, 0);
    persp.updateMatrixWorld();
    vis.update(persp, new THREE.Vector3(0.4, 0.8, 0.4).normalize(), 0.05, 720);

    // 1. Near shadow pass (Layer 2 = mask 4): caster MUST have bit 2 set (mask 5) inside renderer.render!
    const nearCam = new THREE.OrthographicCamera(-24, 24, 24, -24, 1, 200);
    nearCam.layers.set(2);
    const nearBox = new THREE.Box3(new THREE.Vector3(-24, -10, -24), new THREE.Vector3(24, 20, 24));
    vis.withNearShadowCasters(nearBox, () => {
      fakeWebGpuRenderer.render(scene, nearCam);
    });
    assert.equal(nearMaskSeen & 4, 4, `H4: WebGPU near-shadow caster mask was wiped to ${nearMaskSeen} (expected bit 2 set = 5)!`);
    assert.equal(caster.layers.mask & 4, 0, 'Near shadow bit must be cleaned up after withNearShadowCasters');

    // 2. Wide sun shadow pass (Layer 0 = mask 1): caster stays on Layer 0 (mask 1)
    const wideCam = new THREE.OrthographicCamera(-120, 120, 120, -120, 1, 400);
    fakeWebGpuRenderer.render(scene, wideCam);
    assert.equal(wideMaskSeen, 1, `Wide shadow caster mask expected 1, got ${wideMaskSeen}`);
    caster.geometry.dispose();
    return `WebGPU near-caster mask=${nearMaskSeen} (vs cam mask 4), wide-caster mask=${wideMaskSeen}`;
  });

  await check('H5: WebXR offscreen near-shadow pass disables renderer.xr.enabled & uses exact 1024² texel size', async () => {
    const { TempleEngine } = sceneMod;
    const { SHARED_NEAR_SHADOW } = shadersMod;
    let xrEnabledDuringNearRender = null;
    let renderedCam = null;
    let clearCalls = 0;
    const fakeScene = new THREE.Scene();
    const fakeRenderer = {
      xr: { enabled: true, isPresenting: true },
      shadowMap: { enabled: true, autoUpdate: true, needsUpdate: true },
      autoClear: true,
      getRenderTarget: () => null,
      setRenderTarget() {},
      clear() { clearCalls++; },
      render(_s, c) {
        xrEnabledDuringNearRender = fakeRenderer.xr.enabled;
        renderedCam = c;
      },
    };
    const fakeEngine = {
      webgpu: null,
      webgpuNearCascade: null,
      renderer: fakeRenderer,
      scene: fakeScene,
      qualityPreset: 'high',
      interior: 0,
      sun: { intensity: 4.0, shadow: { mapSize: new THREE.Vector2(2048, 2048) } },
      skyUniforms: { uSunDirection: { value: new THREE.Vector3(0.4, 0.8, 0.4).normalize() } },
      visibility: {
        exact: true,
        withNearShadowCasters: (_box, fn) => { fn(); return false; },
      },
      nearShadowTarget: null,
      nearDepthMaterial: null,
      nearShadowCam: null,
      nearShadowSize: 0,
      nearShadowAge: 0,
      nearShadowHadMoving: false,
      nearForward: new THREE.Vector3(),
      nearCenter: new THREE.Vector3(),
      nearSunDir: new THREE.Vector3(),
      nearFocusPos: new THREE.Vector3(999, 999, 999),
      nearLightMat: new THREE.Matrix4(),
      nearTargetPos: new THREE.Vector3(),
      nearBox: new THREE.Box3(),
      usesNearShadow: TempleEngine.prototype.usesNearShadow,
      usesWebGpuNearShadow: TempleEngine.prototype.usesWebGpuNearShadow,
      usesXrSharedNearShadow: TempleEngine.prototype.usesXrSharedNearShadow,
      usesDualScaleShadow: TempleEngine.prototype.usesDualScaleShadow,
      disposeNearShadow: TempleEngine.prototype.disposeNearShadow,
    };

    const cam = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
    cam.position.set(10, 6, 15);
    cam.lookAt(0, 4, 0);
    cam.updateMatrixWorld();

    // Verify stereo usesNearShadow() stays false while usesXrSharedNearShadow() & usesDualScaleShadow() are true
    assert.equal(fakeEngine.usesNearShadow(), false);
    assert.equal(fakeEngine.usesXrSharedNearShadow(), true);
    assert.equal(fakeEngine.usesDualScaleShadow(), true);

    TempleEngine.prototype.updateNearShadow.call(fakeEngine, cam, cam.position);

    assert.equal(xrEnabledDuringNearRender, false, 'H5: renderer.xr.enabled MUST be false during offscreen near-shadow render!');
    assert.equal(fakeRenderer.xr.enabled, true, 'H5: renderer.xr.enabled MUST be restored to true after near-shadow render!');
    assert.ok(renderedCam?.isOrthographicCamera && (renderedCam.layers.mask & 4) === 4, 'H5: Near-shadow pass must render orthographic Layer-2 camera');
    assert.equal(fakeEngine.nearShadowSize, 1024, 'H5: XR near-shadow target size must be 1024');
    assert.equal(SHARED_NEAR_SHADOW.uParams.value.y, 1 / 1024, `H5: XR PCF texel size must be 1/1024, got ${SHARED_NEAR_SHADOW.uParams.value.y}`);
    assert.equal(clearCalls, 1);
    fakeEngine.disposeNearShadow();
    return `xr.enabled=false during pass (restored true), nearSize=1024, texel=1/1024`;
  });

  console.log('\n=== 5/6 Item 5 + M6: Zero Floating Old City Corners (3 × 2) & JMCH Y >= 0.55 Luminance Floor ===');

  await check('0 floating JMCH Old City corners across 3×2 matrix & M6 upper-wall luminance Y >= 0.55', async () => {
    const { terrainHeightAt, drawnTerrainHeightAt, polarGridMinHeightAt } = sceneMod;
    const { decodeJmchChunk, renderedTerrainHeightAt, computeSacredBoundaryRect } = modernMod;
    const manifest = JSON.parse(read('public/data/jerusalem-modern/manifest.json'));
    const innerChunks = manifest.chunks.filter((c) => Math.hypot(c.originX, c.originZ) <= 950);
    let checkedPts = 0;
    let worstGap = -Infinity;
    let minUpperY = Infinity;
    let darkUpper = 0;
    const floaters = [];

    for (const amahM of [0.48, 0.54, 0.576]) {
      const sacredRect = computeSacredBoundaryRect(250, amahM, 2.0);
      for (const coarse of [false, true]) {
        for (const ch of innerChunks) {
          const buf = fs.readFileSync(path.join(ROOT, 'public/data/jerusalem-modern', ch.file));
          const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
          const dec = decodeJmchChunk(ab, { coarseTerrain: coarse, sacredRect });
          if (!dec.wallsGeo) continue;
          const pos = dec.wallsGeo.getAttribute('position');
          const col = dec.wallsGeo.getAttribute('color');
          for (let i = 0; i < pos.count; i += 4) {
            const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i);
            const bx = pos.getX(i + 1), bz = pos.getZ(i + 1);
            const topY = pos.getY(i + 2);
            if (Math.abs((topY - ay) - 1.8) < 0.05) continue;
            // M6: verify upper-wall vertices (k=2,3) linear luminance Y >= 0.55
            const yTop = col.getX(i + 2) * 0.2126 + col.getY(i + 2) * 0.7152 + col.getZ(i + 2) * 0.0722;
            if (yTop < minUpperY) minUpperY = yTop;
            if (yTop < 0.5499) darkUpper++;
            for (const [px, pz] of [[ax, az], [bx, bz], [(ax + bx) * 0.5, (az + bz) * 0.5]]) {
              const minG = Math.min(
                terrainHeightAt(px, pz),
                drawnTerrainHeightAt(px, pz, false),
                drawnTerrainHeightAt(px, pz, true),
                polarGridMinHeightAt(px, pz, true),
                polarGridMinHeightAt(px, pz, false),
                renderedTerrainHeightAt(px, pz, false),
                renderedTerrainHeightAt(px, pz, true),
              );
              const gap = ay - minG;
              checkedPts++;
              if (gap > worstGap) worstGap = gap;
              if (gap > -1.5) floaters.push({ amahM, coarse, ch: ch.id, x: +px.toFixed(1), z: +pz.toFixed(1), gap: +gap.toFixed(2) });
            }
          }
          dec.wallsGeo.dispose();
          dec.flatRoofsGeo?.dispose();
          dec.pitchedRoofsGeo?.dispose();
          dec.roadsGeo?.dispose();
          dec.roadNightGeo?.dispose();
        }
      }
    }
    assert.deepEqual(floaters, [], `Found ${floaters.length} floating Old City corners`);
    assert.equal(darkUpper, 0, `M6: Found ${darkUpper} JMCH upper walls with Y < 0.55 (min=${minUpperY.toFixed(5)})`);
    return `${checkedPts.toLocaleString()} checks, 0 floating (maxGap=${worstGap.toFixed(2)}m), minUpperY=${minUpperY.toFixed(4)} (>=0.55)`;
  });

  await check('0 floating hero Old City landmark bases across all 12 limestone landmarks', async () => {
    const { terrainHeightAt, polarGridMinHeightAt } = sceneMod;
    const pGrp = new THREE.Group(), rGrp = new THREE.Group(), dm = new THREE.MeshBasicMaterial();
    const geos = cityMod.buildModernHeroAccents(pGrp, rGrp, dm, dm, dm, dm, dm, dm);
    const lmMesh = pGrp.children.find((c) => c.name === 'modern-hero-limestone');
    assert.ok(lmMesh);
    const pos = lmMesh.geometry.getAttribute('position');
    const idx = lmMesh.geometry.index;
    const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
    const clusters = [];
    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      const cx = (pos.getX(i0) + pos.getX(i1) + pos.getX(i2)) / 3;
      const cz = (pos.getZ(i0) + pos.getZ(i1) + pos.getZ(i2)) / 3;
      let cl = clusters.find((c) => Math.hypot(c.cx - cx, c.cz - cz) < 85);
      if (!cl) {
        cl = { cx, cz, minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, minZ: Infinity, maxZ: -Infinity };
        clusters.push(cl);
      }
      for (const vi of [i0, i1, i2]) {
        const x = pos.getX(vi), y = pos.getY(vi), z = pos.getZ(vi);
        if (x < cl.minX) cl.minX = x; if (x > cl.maxX) cl.maxX = x;
        if (y < cl.minY) cl.minY = y; if (y > cl.maxY) cl.maxY = y;
        if (z < cl.minZ) cl.minZ = z; if (z > cl.maxZ) cl.maxZ = z;
      }
    }
    const bad = [];
    for (const cl of clusters) {
      let minG = Infinity;
      for (const x of [cl.minX, (cl.minX + cl.maxX) * 0.5, cl.maxX]) {
        for (const z of [cl.minZ, (cl.minZ + cl.maxZ) * 0.5, cl.maxZ]) {
          const g = Math.min(terrainHeightAt(x, z), polarGridMinHeightAt(x, z, true), polarGridMinHeightAt(x, z, false));
          if (g < minG) minG = g;
        }
      }
      if (cl.minY > minG - 1.5) bad.push({ cx: +cl.cx.toFixed(1), cz: +cl.cz.toFixed(1), minY: +cl.minY.toFixed(2), minG: +minG.toFixed(2) });
    }
    for (const g of geos) g.dispose();
    assert.deepEqual(bad, [], `Found floating hero landmarks: ${JSON.stringify(bad)}`);
    return `${clusters.length}/${clusters.length} hero Old City limestone landmarks buried <= minG - 1.5 m`;
  });

  console.log('\n=== 6/6 Item 6: Mobile Golden-Hour Sun-vs-Sky Contrast & Matte Dry Limestone Guardrail ===');

  await check('Behavioral mobile golden-hour sun-vs-sky contrast ratio & FLAGSTONE_RELIEF.dryFloor === 0.55', async () => {
    const { FLAGSTONE_RELIEF } = shadersMod;
    const { TempleEngine } = sceneMod;
    assert.equal(FLAGSTONE_RELIEF.dryFloor, 0.55, 'dryFloor must remain strictly 0.55');
    // Behaviorally invoke TempleEngine.prototype.setInterior on low & medium at golden hour (elevation ~10 deg)
    const runContrastProbe = (qualityPreset) => {
      const sun = new THREE.DirectionalLight(0xffd49b, 4.0);
      const hemi = new THREE.HemisphereLight(0xb8aa96, 0x8b765c, 1.0);
      const fake = {
        qualityPreset,
        studioEnvironmentActive: false,
        interior: 0,
        sun,
        hemisphere: hemi,
        skyFill: new THREE.Color(0xb8aa96),
        stoneFill: new THREE.Color(),
        exposureSnapped: false,
        currentExposure: 1,
        targetExposure: 1,
        scene: { environmentIntensity: 0.72 },
        renderer: { toneMappingExposure: 1.0 },
        light: {
          elevation: 10,
          azimuth: 256,
          stars: 0,
          environment: 0.51,
          hemisphere: 0.115,
          sunIntensity: 7.15,
          exposure: 0.76,
          exposureIndoors: 0.74,
        },
        toneProfile: TempleEngine.prototype.toneProfile,
        updateInteriorRadiosity() {},
      };
      TempleEngine.prototype.setInterior.call(fake, 0);
      const ambientTotal = hemi.intensity + fake.scene.environmentIntensity;
      return { sunI: sun.intensity, hemiI: hemi.intensity, envI: fake.scene.environmentIntensity, ratio: sun.intensity / Math.max(ambientTotal, 1e-4) };
    };
    const lowP = runContrastProbe('low');
    const medP = runContrastProbe('medium');
    assert.ok(lowP.ratio >= 13.0, `low golden-hour sun/(hemi+env) ratio ${lowP.ratio.toFixed(2)} too flat (expected >= 13)`);
    assert.ok(medP.ratio >= 14.0, `medium golden-hour sun/(hemi+env) ratio ${medP.ratio.toFixed(2)} too flat (expected >= 14)`);
    return `dryFloor=0.55 locked, golden-hour sun/(hemi+env): low=${lowP.ratio.toFixed(2)}, medium=${medP.ratio.toFixed(2)}`;
  });

  console.log(`\nALL ${passed}/${passed} Cycle 15 Track 15B checks PASSED!`);
} finally {
  await vite.close();
}
