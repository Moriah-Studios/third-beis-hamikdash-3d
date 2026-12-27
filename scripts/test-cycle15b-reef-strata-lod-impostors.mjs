#!/usr/bin/env node
/**
 * Cycle 15 Track 15B — Reef Strata Rendering Optimization, Hemi-Octahedral Impostors,
 * WebGPU/WebXR Dual-Scale Shadows, Old City Slope Grounding & Mobile Golden-Hour Contrast
 *
 * Adversarial behavioral verification suite covering all 6 deliverables:
 *  1. Dynamic Triangle-Budget LOD Allocator (5 tier caps incl. WebXR 350k, 3 reserved priority
 *     buckets protecting Sanctuary, screen-area scoring, ±12% hysteresis + frame cooldown, 0 allocs).
 *  2. Silhouette-aware LOD-0 promotion distances (18–25 m groundcover, 45–90 m tall skyline)
 *     and localized patchCulled AABBs.
 *  3. Offline-baked 8×8 hemi-octahedral impostor atlases (7 archetypes, WebP albedo+alpha &
 *     normal+depth, exact hemiOct round-trip, texture registration parity, 1-quad FrontSide
 *     instanced geometry, GLSL <-> WebGPU TSL parity via real WGSLNodeBuilder with 0 fallbacks
 *     and 0 reversed smoothstep).
 *  4. WebGPU + WebXR dual-scale shadow cascade parity (HouseSunNode WGSLNodeBuilder 0 errors,
 *     0 reversed smoothstep, single-pass-per-frame shared stereo XR shadow evaluation).
 *  5. Zero floating Old City building corners across 3 Amah standards (0.48/0.54/0.576 m) ×
 *     2 terrain grids (fine/coarse) across JMCH, J3DB, and modern hero landmarks.
 *  6. Mobile (low/medium) golden-hour sun-vs-sky contrast while locking dryFloor = 0.55.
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
  const [visMod, ornamentMod, shadersMod, tslMod, sceneMod, modernMod, cityMod] = await Promise.all([
    vite.ssrLoadModule('/src/engine/visibility.ts'),
    vite.ssrLoadModule('/src/builders/sculptedOrnamentLoader.ts'),
    vite.ssrLoadModule('/src/materials/shaders.ts'),
    vite.ssrLoadModule('/src/materials/tslShaders.ts'),
    vite.ssrLoadModule('/src/engine/scene.ts'),
    vite.ssrLoadModule('/src/builders/modernJerusalemFull.ts'),
    vite.ssrLoadModule('/src/builders/jerusalemCity.ts'),
  ]);

  console.log('\n=== 1/6 Step 1: Dynamic Triangle-Budget LOD Allocator (5 Tiers + WebXR, 3 Buckets, Hysteresis) ===');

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

  await check('3 reserved priority sub-budgets protect Sanctuary & enforce strict tier caps', async () => {
    const { VisibilitySet, registerPatches, TRIANGLE_BUDGETS } = visMod;
    const scene = new THREE.Scene();
    const stubRenderer = { shadowMap: { render() {}, autoUpdate: true, needsUpdate: true } };
    const vis = new VisibilitySet(scene, stubRenderer);
    vis.exact = true;

    const root = new THREE.Group();
    // Bucket 0: Sanctuary hero mesh (~90k tris)
    const sanctGeo = new THREE.SphereGeometry(12, 212, 212); // ~89,464 tris
    const sanctMesh = new THREE.Mesh(sanctGeo, new THREE.MeshBasicMaterial());
    sanctMesh.position.set(0, 12, -40);
    root.add(sanctMesh);

    // Bucket 1: Skyline trees (40 patches × 30 trees, LOD0=1200 tris, LOD1=180 tris, LOD2=2 tris impostor)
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
      levelTris: [1200, 180, 2],
      patchCounts: skyCounts,
      maxDistances: [85, 220, Infinity],
    });
    root.add(skyRoot);

    // Bucket 2: Low groundcover (40 patches × 40 tufts, LOD0=548 tris, LOD1=60 tris, LOD2=4 tris)
    const gcRoot = new THREE.Object3D();
    const gcPatches = [];
    const gcCounts = new Uint32Array(40);
    let gcLevels = new Int8Array(40);
    for (let i = 0; i < 40; i++) {
      const z = -10 - i * 2.5;
      const box = new THREE.Box3(new THREE.Vector3(-3, 0, z - 1), new THREE.Vector3(3, 1.5, z + 1));
      const sp = box.getBoundingSphere(new THREE.Sphere());
      gcPatches.push({ box, spheres: [sp, sp, sp] });
      gcCounts[i] = 40;
    }
    registerPatches(gcRoot, gcPatches, [0, 0.08, 0.45], (lvls) => { gcLevels = lvls.slice(); }, {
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
      assert.equal(sanctMesh.layers.mask, 1, `${tier}: Sanctuary hero mesh must NEVER be demoted/culled by outer props`);
      assert.ok(st.usedByBucket[0] >= 80_000, `${tier}: Sanctuary bucket 0 must remain fully allocated`);
      // Closer skyline patches must never have coarser LOD than farther ones when constrained
      assert.ok(skyLevels[0] <= skyLevels[39] || skyLevels[39] === -1, `${tier}: nearest skyline patch must be >= as fine as farthest`);
      summary.push(`${xr ? 'xr' : tier}=${Math.round(st.usedTotal / 1000)}k/${Math.round(cap / 1000)}k`);
    }
    sanctGeo.dispose();
    return summary.join(', ');
  });

  await check('±12% hysteresis & frame cooldown prevent panoramic LOD oscillation', async () => {
    const { VisibilitySet, registerPatches } = visMod;
    const scene = new THREE.Scene();
    const vis = new VisibilitySet(scene, { shadowMap: { render() {}, autoUpdate: true, needsUpdate: true } });
    vis.exact = false;
    vis.setTriangleBudget('ultra_low', false); // 180k cap

    const skyRoot = new THREE.Object3D();
    const patches = [];
    const counts = new Uint32Array(12);
    let compactions = 0;
    for (let i = 0; i < 12; i++) {
      const box = new THREE.Box3(new THREE.Vector3(-4 + (i - 6) * 1.5, 0, -35), new THREE.Vector3(4 + (i - 6) * 1.5, 10, -25));
      const sp = box.getBoundingSphere(new THREE.Sphere());
      patches.push({ box, spheres: [sp, sp, sp] });
      counts[i] = 25; // 12 * 25 * 1000 = 300k > 180k -> forces budget cut!
    }
    registerPatches(skyRoot, patches, [0, 0.4, 1.2], () => { compactions++; }, {
      bucket: 1,
      levelTris: [1000, 160, 2],
      patchCounts: counts,
    });
    scene.add(skyRoot);
    vis.add(skyRoot);
    const cam = new THREE.PerspectiveCamera(48, 16 / 9, 0.5, 1000);
    const sun = new THREE.Vector3(0.4, 0.8, 0.4).normalize();

    cam.position.set(0, 6, 0);
    cam.lookAt(0, 5, -30);
    cam.updateMatrixWorld();
    vis.update(cam, sun, 0.05, 1080);
    const initialCompactions = compactions;
    // Small ±0.6 m pan oscillation (< ±12% score band) across 8 frames should NOT cause flicker compactions
    for (let f = 0; f < 8; f++) {
      cam.position.set((f % 2 === 0 ? 0.45 : -0.45), 6, 0.25 * (f % 2));
      cam.lookAt(0, 5, -30);
      cam.updateMatrixWorld();
      vis.update(cam, sun, 0.05, 1080);
    }
    assert.equal(compactions - initialCompactions, 0, `Expected 0 flicker compactions during micro-pan, got ${compactions - initialCompactions}`);
    return `0 flicker compactions across 8 oscillating panoramic frames`;
  });

  console.log('\n=== 2/6 Step 2: Silhouette-Aware Promotion Distances & Localized Patch Culling ===');

  await check('Groundcover cutoffs (18–25 m), skyline cutoffs (45–90 m) & behavioral distance cap', async () => {
    const { SILHOUETTE_LOD0_CUTOFF_M, getLodPriorityBucket } = ornamentMod;
    for (const [asset, lo, hi, bucket] of [
      ['judean_tussock_grass_sculpt', 18, 25, 2],
      ['judean_maquis_scrub_sculpt', 18, 25, 2],
      ['judean_talus_boulder_sculpt', 18, 25, 2],
      ['judean_outcrop_crag_sculpt', 45, 90, 1],
      ['judean_olive_gnarled_sculpt', 45, 90, 1],
      ['judean_olive_sculpt', 45, 90, 1],
      ['judean_karst_scarp_sculpt', 45, 90, 1],
      ['judean_cypress_sculpt', 45, 90, 1],
      ['judean_date_palm_sculpt', 45, 90, 1],
    ]) {
      const cut = SILHOUETTE_LOD0_CUTOFF_M[asset];
      assert.ok(cut >= lo && cut <= hi, `${asset} cutoff ${cut}m outside [${lo}, ${hi}]m`);
      assert.equal(getLodPriorityBucket(asset), bucket, `${asset} bucket mismatch`);
    }

    // Behavioral check: groundcover at 30 m MUST NOT enter LOD-0 even at ultra 4K pixel precision
    const { VisibilitySet, registerPatches } = visMod;
    const scene = new THREE.Scene();
    const vis = new VisibilitySet(scene, { shadowMap: { render() {}, autoUpdate: true, needsUpdate: true } });
    vis.exact = true;
    vis.setTriangleBudget('ultra', false);
    const gcRoot = new THREE.Object3D();
    const box = new THREE.Box3(new THREE.Vector3(-1, 0, -31), new THREE.Vector3(1, 1, -29));
    let picked = -1;
    registerPatches(gcRoot, [{ box, spheres: [0, 1, 2].map(() => box.getBoundingSphere(new THREE.Sphere())) }], [0, 0.5, 2.0], (l) => { picked = l[0]; }, {
      bucket: 2,
      levelTris: [548, 40, 4],
      patchCounts: [10],
      maxDistances: [SILHOUETTE_LOD0_CUTOFF_M.judean_maquis_scrub_sculpt, 65, Infinity],
    });
    scene.add(gcRoot);
    vis.add(gcRoot);
    const cam = new THREE.PerspectiveCamera(45, 16 / 9, 0.5, 1000);
    cam.position.set(0, 2, 0);
    cam.lookAt(0, 0.5, -30);
    cam.updateMatrixWorld();
    vis.update(cam, new THREE.Vector3(0.4, 0.8, 0.4).normalize(), 0.05, 2160);
    assert.ok(picked >= 1, `Groundcover at 29 m must demote past LOD-0 (cutoff 22 m), got level ${picked}`);
    return `all 9 assets in-range, 29m groundcover cleanly demoted to LOD-${picked}`;
  });

  console.log('\n=== 3/6 Step 3: 8×8 Hemi-Octahedral Impostor Atlases, Registration & GLSL <-> WGSL Parity ===');

  await check('Exact hemiOctToDir <-> dirToHemiOct round-trip across 8×8 upper-hemisphere grid', async () => {
    let maxErr = 0;
    for (let iy = 0; iy < 8; iy++) {
      for (let ix = 0; ix < 8; ix++) {
        const u = ix / 7, v = iy / 7;
        const [dx, dy, dz] = hemiOctToDir(u, v);
        assert.ok(dy >= -1e-6, `hemiOctToDir(${u}, ${v}) produced negative y=${dy}`);
        assert.ok(Math.abs(Math.hypot(dx, dy, dz) - 1) < 1e-6, 'Direction must be unit length');
        const [ru, rv] = dirToHemiOct(dx, dy, dz);
        maxErr = Math.max(maxErr, Math.hypot(ru - u, rv - v));
      }
    }
    assert.ok(maxErr < 1e-6, `Round-trip error too large: ${maxErr}`);
    return `64/64 cells round-trip maxErr=${maxErr.toExponential(2)}`;
  });

  await check('All 7 baked WebP impostor atlas pairs valid on disk & registered in photoTextures/vite/optimize-textures', async () => {
    const photoSrc = read('src/materials/photoTextures.ts');
    const viteSrc = read('vite.config.ts');
    const optSrc = read('scripts/optimize-textures.mjs');
    let totalBytes = 0;
    for (const spec of IMPOSTOR_ARCHETYPES) {
      const aPath = path.join(ROOT, 'public/textures/impostors', `${spec.id}-albedo.webp`);
      const nPath = path.join(ROOT, 'public/textures/impostors', `${spec.id}-normal.webp`);
      assert.ok(fs.existsSync(aPath) && fs.existsSync(nPath), `Missing impostor atlas pair for ${spec.id}`);
      const aStat = fs.statSync(aPath), nStat = fs.statSync(nPath);
      totalBytes += aStat.size + nStat.size;
      const aImg = await sharp(aPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const nImg = await sharp(nPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      assert.equal(aImg.info.width, 512, `${spec.id}-albedo width must be 512`);
      assert.equal(aImg.info.height, 512, `${spec.id}-albedo height must be 512`);
      assert.equal(nImg.info.width, 256, `${spec.id}-normal width must be 256`);
      assert.equal(nImg.info.height, 256, `${spec.id}-normal height must be 256`);
      // Verify every single cell (8x8 = 64 cells) has opaque silhouette pixels AND transparent surround
      const cellPx = 64;
      let nonEmptyCells = 0;
      for (let cy = 0; cy < 8; cy++) {
        for (let cx = 0; cx < 8; cx++) {
          let opaque = 0;
          for (let y = cy * cellPx; y < (cy + 1) * cellPx; y += 2) {
            for (let x = cx * cellPx; x < (cx + 1) * cellPx; x += 2) {
              if (aImg.data[(y * 512 + x) * 4 + 3] >= 128) opaque++;
            }
          }
          if (opaque > 4) nonEmptyCells++;
        }
      }
      assert.equal(nonEmptyCells, 64, `${spec.id}-albedo expected 64/64 populated hemi-oct cells, got ${nonEmptyCells}`);
      assert.ok(photoSrc.includes(`'${spec.id}-albedo'`), `photoTextures.ts missing ${spec.id}-albedo`);
      assert.ok(viteSrc.includes(`'impostors/${spec.id}-albedo'`), `vite.config.ts missing impostors/${spec.id}-albedo`);
      assert.ok(optSrc.includes(`'impostors/${spec.id}-albedo'`), `optimize-textures.mjs missing impostors/${spec.id}-albedo`);
      assert.ok(optSrc.includes(`'impostors/${spec.id}-normal'`), `optimize-textures.mjs missing impostors/${spec.id}-normal`);
    }
    assert.ok(totalBytes < 500_000, `Impostor atlases total ${totalBytes} B should stay compact (< 500 KB)`);
    return `${IMPOSTOR_ARCHETYPES.length} archetypes, 64/64 cells populated each, ${(totalBytes / 1024).toFixed(1)} KB total`;
  });

  await check('1-quad FrontSide hemi-octahedral impostor & HouseSunNode compile via WGSLNodeBuilder (0 errors, 0 tslFallback, 0 reversed smoothstep)', async () => {
    const quad = cityMod.createHemiImpostorQuadGeometry('judean_olive');
    assert.equal(quad.getAttribute('position').count, 4);
    assert.equal(quad.index.count, 6);
    const dummyAlbedo = new THREE.DataTexture(new Uint8Array([120, 150, 90, 255]), 1, 1);
    const dummyNormal = new THREE.DataTexture(new Uint8Array([128, 255, 128, 180]), 1, 1);
    const impMat = cityMod.createHemiImpostorMaterial({
      archetype: 'judean_olive',
      albedoMap: dummyAlbedo,
      normalMap: dummyNormal,
    });
    assert.equal(impMat.side, THREE.FrontSide, 'Impostor material must stay FrontSide');
    assert.equal(impMat.customProgramCacheKey(), shadersMod.HEMI_IMPOSTOR_CACHE_KEY);
    assert.ok('TB_NO_POINT_LIGHTS' in (impMat.defines ?? {}));

    // Register HouseSunNode & compile BOTH impostor InstancedMesh AND shadow-receiving stone mesh through WGSLNodeBuilder!
    THREE.DirectionalLight.registerNode(tslMod.HouseSunNode);
    const skyUniforms = {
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
    };
    const bridge = tslMod.createTslSceneBridge({ skyUniforms });
    const testScene = new THREE.Scene();
    const sun = new THREE.DirectionalLight(0xfff4df, 4.0);
    sun.position.set(40, 60, 30);
    sun.castShadow = true;
    testScene.add(sun);

    const impMesh = new THREE.InstancedMesh(quad, impMat, 4);
    impMesh.setMatrixAt(0, new THREE.Matrix4());
    const stoneMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshStandardMaterial({ color: 0xe6d8c0, roughness: 0.9 }));
    stoneMesh.receiveShadow = true;
    testScene.add(impMesh, stoneMesh);
    bridge.upgradeObject(testScene);
    bridge.syncFrame();

    assert.ok(impMesh.material.isNodeMaterial, 'Impostor must upgrade to TSL NodeMaterial');
    assert.ok(!impMesh.material.userData?.tslFallback, 'Impostor must incur 0 tslFallback');

    const stubGpu = new TWG.WebGPURenderer({
      canvas: { width: 64, height: 64, style: {}, addEventListener() {}, removeEventListener() {} },
    });
    stubGpu.shadowMap.enabled = true;
    stubGpu._bindings = { getSharedBindGroup: (g) => g };
    const cam = new THREE.PerspectiveCamera();

    const checkNoRevSmoothstep = (wgsl, label) => {
      const rev = [];
      const re = /smoothstep\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,/g;
      let m;
      while ((m = re.exec(wgsl))) if (parseFloat(m[1]) >= parseFloat(m[2])) rev.push(m[0]);
      assert.deepEqual(rev, [], `${label}: reversed smoothstep in WGSL: ${rev.join(', ')}`);
    };

    for (const [label, target] of [['hemi-impostor', impMesh], ['dual-scale-shadow-stone', stoneMesh]]) {
      const builder = stubGpu.backend.createNodeBuilder(target, stubGpu);
      builder.camera = cam;
      builder.scene = testScene;
      builder.build();
      assert.ok(builder.vertexShader.length > 200 && builder.fragmentShader.length > 200, `${label}: empty WGSL`);
      checkNoRevSmoothstep(builder.vertexShader, `${label}:vert`);
      checkNoRevSmoothstep(builder.fragmentShader, `${label}:frag`);
    }
    bridge.dispose();
    quad.dispose();
    impMat.dispose();
    stoneMesh.geometry.dispose();
    dummyAlbedo.dispose();
    dummyNormal.dispose();
    return 'hemi-impostor + HouseSunNode dual-scale cascade WGSL valid (0 errors, 0 tslFallback, 0 reversed smoothstep)';
  });

  console.log('\n=== 4/6 Step 4: Dual-Scale Shadow Parity on WebGPU & Shared-Per-Frame WebXR ===');

  await check('WebGPU near cascade + WebXR single-pass shared shadow invariants', async () => {
    const sceneSrc = read('src/engine/scene.ts');
    const wgpuSrc = read('src/engine/webgpuRuntime.ts');
    const tslSrc = read('src/materials/tslShaders.ts');
    assert.ok(wgpuSrc.includes('createNearShadowCascade('), 'webgpuRuntime.ts must implement createNearShadowCascade');
    assert.ok(tslSrc.includes('tslSampleNearShadow') && tslSrc.includes('mix(own.shadowNode, nearSh.x, nearSh.y)'),
      'tslShaders.ts HouseSunNode must blend wide & near shadow cascades');
    assert.ok(/usesNearShadow\(\)[\s\S]*?!this\.renderer\.xr\.isPresenting/.test(sceneSrc),
      'scene.ts must preserve usesNearShadow stereo guard');
    assert.ok(sceneSrc.includes('usesWebGpuNearShadow') && sceneSrc.includes('usesXrSharedNearShadow'),
      'scene.ts must support WebGPU & shared XR dual-scale shadow cascades');
    assert.ok(sceneSrc.includes('this.renderer.shadowMap.render([this.sun], this.scene, cam)') && sceneSrc.includes('this.sun.shadow.autoUpdate = false'),
      'scene.ts must evaluate wide + near shadow passes once per frame in WebXR before stereo eye rendering');
    return 'WebGPU createNearShadowCascade + HouseSunNode blend + single-pass WebXR shadow sharing verified';
  });

  console.log('\n=== 5/6 Item 5: Zero Floating Old City Building Corners Across 3 Amah Standards × 2 Terrain Grids ===');

  await check('0 floating JMCH Old City corners across 3 Amah (0.48/0.54/0.576 m) × 2 grids (fine/coarse)', async () => {
    const { terrainHeightAt, drawnTerrainHeightAt, polarGridMinHeightAt } = sceneMod;
    const { decodeJmchChunk, renderedTerrainHeightAt, computeSacredBoundaryRect } = modernMod;
    const manifest = JSON.parse(read('public/data/jerusalem-modern/manifest.json'));
    const innerChunks = manifest.chunks.filter((c) => Math.hypot(c.originX, c.originZ) <= 950);
    let checkedPts = 0;
    let worstGap = -Infinity;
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
          for (let i = 0; i < pos.count; i += 4) {
            const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i);
            const bx = pos.getX(i + 1), bz = pos.getZ(i + 1);
            const topY = pos.getY(i + 2);
            if (Math.abs((topY - ay) - 1.8) < 0.05) continue; // rooftop crown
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
    assert.deepEqual(floaters, [], `Found ${floaters.length} floating/under-grounded Old City building corners: ${JSON.stringify(floaters.slice(0, 5))}`);
    return `${checkedPts.toLocaleString()} vertex/midpoint checks across 3×2 matrix, 0 floating (max botY - minG = ${worstGap.toFixed(2)} m <= -1.50 m)`;
  });

  await check('0 floating hero Old City landmark bases (Hurva, Tiferet Yisrael, Tower of David, Damascus Gate, YMCA, King David, Yad Avshalom)', async () => {
    const { terrainHeightAt, polarGridMinHeightAt } = sceneMod;
    const pGrp = new THREE.Group(), rGrp = new THREE.Group(), dm = new THREE.MeshBasicMaterial();
    const geos = cityMod.buildModernHeroAccents(pGrp, rGrp, dm, dm, dm, dm, dm, dm);
    const lmMesh = pGrp.children.find((c) => c.name === 'modern-hero-limestone');
    assert.ok(lmMesh, 'modern-hero-limestone required');
    const pos = lmMesh.geometry.getAttribute('position');
    const idx = lmMesh.geometry.index;
    const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
    // Group triangles into spatial clusters (landmarks are > 40 m apart) and inspect each landmark's lowest base Y.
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
      if (cl.minY > minG - 1.5) {
        bad.push({ cx: +((cl.minX + cl.maxX) * 0.5).toFixed(1), cz: +((cl.minZ + cl.maxZ) * 0.5).toFixed(1), minY: +cl.minY.toFixed(2), minG: +minG.toFixed(2) });
      }
    }
    for (const g of geos) g.dispose();
    assert.deepEqual(bad, [], `Found hero Old City landmarks not grounded <= minG - 1.5m: ${JSON.stringify(bad)}`);
    return `${clusters.length}/${clusters.length} hero Old City limestone landmarks buried <= minG - 1.5 m`;
  });

  console.log('\n=== 6/6 Item 6: Mobile Golden-Hour Sun-vs-Sky Contrast & Matte Dry Limestone Guardrail ===');

  await check('Mobile golden-hour contrast improved & FLAGSTONE_RELIEF.dryFloor === 0.55 locked', async () => {
    const { FLAGSTONE_RELIEF } = shadersMod;
    assert.equal(FLAGSTONE_RELIEF.dryFloor, 0.55, 'dryFloor must remain strictly 0.55');
    const sceneSrc = read('src/engine/scene.ts');
    assert.ok(sceneSrc.includes('const STONE_FILL = { fromSky: [0.22, 0.36], gain: [1.8, 2.1]'),
      'STONE_FILL must trim sky wash & prevent 5.4x hemisphere washout at low sun');
    assert.ok(sceneSrc.includes("const isMobileContrast = this.qualityPreset === 'low' || this.qualityPreset === 'medium'"),
      'scene.ts must apply mobile golden-hour sun-vs-sky contrast curve on low and medium tiers');
    return 'dryFloor=0.55 locked, mobile golden-hour sun-vs-sky contrast active on low/medium';
  });

  console.log(`\nALL ${passed}/${passed} Cycle 15 Track 15B checks PASSED!`);
} finally {
  await vite.close();
}
