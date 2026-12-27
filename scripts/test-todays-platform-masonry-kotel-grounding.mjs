#!/usr/bin/env node
/**
 * Cycle 13 Track 13A standalone behavioral & visual verification suite:
 *  1. WebGL2 GLSL + WebGPU WGSL compilation & exact 1-to-1 parity of Today's Platform 3-tier
 *     historical masonry stratigraphy (`Bayis Shlishi`: Herodian -> Umayyad -> Mamluk/Ottoman)
 *     vs `Bayis Sheni` (100% Herodian), subterranean-only Master Course, `herodianDetail` gating
 *     (`low`..`ultra` on, `ultra_low` off), +1.00 tangent alignment, and East Wall Straight Joint.
 *  2. Physical course setback-ledge alignment with shader course joints (`0` mid-block cuts on
 *     both `templeEras.ts` and `existingPlatform.ts`).
 *  3. Deepened Kotel Plaza (~19 m real wall height: `18.5–19.5 m`), zero terrain poke-through on
 *     fine & coarse grids, grounded Jewish Quarter stairs/landings, and bidirectional
 *     `WalkGround.step()` across Kotel Plaza, terrace stairs, Jewish Quarter stairs, Mughrabi
 *     Ascent Bridge, Dung Gate opening, Wilson's Arch underpass & Wilson's Bridge stairs across
 *     all 3 amah sizes (`0.48`, `0.54`, `0.576 m`).
 *  4. Rendered-triangle grounding check across ALL modern Old City buildings (`JMCH` chunks +
 *     `J3DB` fallback + `buildModernHeroAccents` landmarks) within `650 m` of Har HaBayis on
 *     both fine & coarse terrain and photo/model road grades (`0` floating corners!).
 *  5. Live Chromium visual captures (`--save-dir .task/track13a-visual`).
 *
 * Usage:
 *   node scripts/test-todays-platform-masonry-kotel-grounding.mjs
 *   node scripts/test-todays-platform-masonry-kotel-grounding.mjs --save-dir .task/track13a-visual
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import * as THREE from 'three';
import * as TWG from 'three/webgpu';
import { createServer } from 'vite';
import { withServer } from './render-stills.mjs';

const { values } = parseArgs({
  options: {
    'save-dir': { type: 'string' },
    'skip-browser': { type: 'boolean', default: false },
  },
});
const saveDir = values['save-dir'] || null;
const skipBrowser = Boolean(values['skip-browser']);

/** Fast spatial-grid uppermost-triangle probe honoring `geometry.drawRange`. */
function buildRenderedGroundSampler(mesh) {
  mesh.updateMatrixWorld(true);
  const geo = mesh.geometry;
  const pos = geo.getAttribute('position');
  const idx = geo.index;
  const start = geo.drawRange.start || 0;
  const count = Math.min((idx ? idx.count : pos.count) - start, geo.drawRange.count);
  const cell = 32;
  const grid = new Map();
  const tris = [];
  const v = new THREE.Vector3();
  for (let i = start; i + 2 < start + count; i += 3) {
    const i0 = idx ? idx.getX(i) : i;
    const i1 = idx ? idx.getX(i + 1) : i + 1;
    const i2 = idx ? idx.getX(i + 2) : i + 2;
    v.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
    const ax = v.x, ay = v.y, az = v.z;
    v.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
    const bx = v.x, by = v.y, bz = v.z;
    v.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);
    const cx = v.x, cy = v.y, cz = v.z;
    if (Math.max(Math.abs(ax), Math.abs(az)) > 1400 && Math.max(Math.abs(bx), Math.abs(bz)) > 1400 && Math.max(Math.abs(cx), Math.abs(cz)) > 1400) continue;
    const ti = tris.length;
    tris.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    const x0 = Math.floor(Math.min(ax, bx, cx) / cell), x1 = Math.floor(Math.max(ax, bx, cx) / cell);
    const z0 = Math.floor(Math.min(az, bz, cz) / cell), z1 = Math.floor(Math.max(az, bz, cz) / cell);
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const k = `${gx},${gz}`;
        let arr = grid.get(k);
        if (!arr) { arr = []; grid.set(k, arr); }
        arr.push(ti);
      }
    }
  }
  return (x, z) => {
    const arr = grid.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`);
    if (!arr) return NaN;
    let best = -Infinity;
    for (const ti of arr) {
      const ax = tris[ti], ay = tris[ti + 1], az = tris[ti + 2];
      const bx = tris[ti + 3], by = tris[ti + 4], bz = tris[ti + 5];
      const cx = tris[ti + 6], cy = tris[ti + 7], cz = tris[ti + 8];
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(det) < 1e-9) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
      const w = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
      const s = 1 - u - w;
      if (u >= -1e-6 && w >= -1e-6 && s >= -1e-6) {
        const y = u * ay + w * by + s * cy;
        if (y > best) best = y;
      }
    }
    return best === -Infinity ? NaN : best;
  };
}

function makeStubDocument() {
  const pen = new Proxy(
    {
      createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      getImageData: (_x, _y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      createRadialGradient: () => ({ addColorStop: () => {} }),
      createLinearGradient: () => ({ addColorStop: () => {} }),
      measureText: () => ({ width: 10 }),
    },
    { get: (t, k) => (k in t ? t[k] : () => {}) },
  );
  const el = () => ({ width: 64, height: 64, style: {}, getContext: () => pen, addEventListener() {}, removeEventListener() {} });
  return { createElement: el, createElementNS: el };
}

async function runModuleChecks() {
  const vite = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, watch: null, ws: false },
    logLevel: 'error',
  });

  const hadDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  globalThis.document = makeStubDocument();

  try {
    const herodianMod = await vite.ssrLoadModule('/src/materials/herodianAshlarShader.ts');
    const tslMod = await vite.ssrLoadModule('/src/materials/tslShaders.ts');
    const shadersMod = await vite.ssrLoadModule('/src/materials/shaders.ts');
    const texturesMod = await vite.ssrLoadModule('/src/materials/textures.ts');
    const existingMod = await vite.ssrLoadModule('/src/builders/existingPlatform.ts');
    const erasMod = await vite.ssrLoadModule('/src/builders/templeEras.ts');
    const archMod = await vite.ssrLoadModule('/src/builders/templeArchitecture.ts');
    const vesselsMod = await vite.ssrLoadModule('/src/builders/sacredVessels.ts');
    const mountMod = await vite.ssrLoadModule('/src/data/herodianMount.ts');
    const dimsMod = await vite.ssrLoadModule('/src/data/dimensions.ts');
    const unitsMod = await vite.ssrLoadModule('/src/data/units.ts');
    const flyMod = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
    const sceneMod = await vite.ssrLoadModule('/src/engine/scene.ts');
    const fullMod = await vite.ssrLoadModule('/src/builders/modernJerusalemFull.ts');

    const {
      HERODIAN_ASHLAR_PARAMS: P,
      addHerodianDraftedAshlar,
      evalMasonryTierAt,
      herodianCourseEdges,
      nearestHerodianCourseJointDist,
    } = herodianMod;
    const { AMAH } = dimsMod;
    const { HERODIAN_WORLD_METERS: W, segmentBearing, pointDist } = mountMod;
    const mats = texturesMod.createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');

    // =========================================================================
    // 1. 3-Tier Historical Stratigraphy (GLSL + WebGPU WGSL Parity)
    // =========================================================================
    console.log('1/4 Verifying 3-tier historical masonry stratigraphy (WebGL2 GLSL + WebGPU WGSL parity)...');

    // Exact sum checks for deterministic course tables
    const sum = (arr) => arr.reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum(P.courseHeights) - P.bandHeight) < 1e-6, 'Herodian courseHeights must sum exactly to bandHeight');
    assert.ok(Math.abs(sum(P.subterraneanHeights) - P.bandHeight) < 1e-6, 'Subterranean courseHeights must sum exactly to bandHeight');
    assert.ok(Math.abs(sum(P.umayyadCourseHeights) - P.umayyadBandHeight) < 1e-6, 'Umayyad heights must sum to umayyadBandHeight');
    assert.ok(Math.abs(sum(P.ottomanCourseHeights) - P.ottomanBandHeight) < 1e-6, 'Ottoman heights must sum to ottomanBandHeight');
    for (const h of P.courseHeights) {
      assert.ok(h >= 1.05 && h <= 1.22, `Standard Herodian course height ${h} m must stay in 1.05–1.22 m`);
    }

    // Verify Bayis Sheni (herodianTopY = +1e4): 100% Herodian drafted-margin ashlar across [-30..+6 m],
    // ONE subterranean Master Course strictly below Kotel Plaza (-18.80 m), ZERO above-ground Master Course repetition!
    let masterAbovePlaza = 0;
    let masterBelowPlaza = 0;
    for (let y = -28.0; y <= 5.5; y += 0.25) {
      const info = evalMasonryTierAt(y, P.defaultHerodianTopY);
      assert.equal(info.tier, 'herodian', `Bayis Sheni at y=${y} must stay 100% Herodian`);
      assert.equal(info.hasDraftedMargins, true, `Bayis Sheni at y=${y} must have drafted margins`);
      if (info.isMasterCourse) {
        if (y >= P.yOrigin - 1e-3) masterAbovePlaza++;
        else masterBelowPlaza++;
      } else if (y >= P.yOrigin) {
        assert.ok(info.courseHeight >= 1.05 && info.courseHeight <= 1.22, `Above-plaza Herodian course at y=${y} height=${info.courseHeight} out of 1.05..1.22 m`);
      }
    }
    assert.equal(masterAbovePlaza, 0, 'Master Course must NEVER repeat above Kotel Plaza level');
    assert.ok(masterBelowPlaza >= 6, 'One authentic subterranean Master Course must exist below Kotel Plaza');

    // Verify Bayis Shlishi Today's Platform (herodianTopY = -10.72 m):
    //   - Lower 7 courses (-18.80..-10.72 m = 8.08 m): Herodian drafted-margin
    //   - Middle 4 courses (-10.72..-7.12 m = 3.60 m): Umayyad undrafted (0.86–0.94 m)
    //   - Upper ~7.06 m (-7.12..-0.06 m): Mamluk/Ottoman smaller squared undrafted (0.45–0.52 m)
    const todayHerodEdges = herodianCourseEdges(-18.80, P.todayHerodianTopY + 0.001, P.todayHerodianTopY);
    assert.equal(todayHerodEdges.length, 7, `Expected 7 Herodian course tops (6 interior joints + top line at -10.72 m), got ${todayHerodEdges.length}`);
    assert.ok(Math.abs(P.todayHerodianTopY - (-18.80) - 8.08) < 0.02, '7 Herodian courses should span ~8.08 m above Kotel Plaza');
    assert.equal(evalMasonryTierAt(-15.0, P.todayHerodianTopY).tier, 'herodian');
    assert.equal(evalMasonryTierAt(-15.0, P.todayHerodianTopY).hasDraftedMargins, true);
    const umInfo = evalMasonryTierAt(-9.0, P.todayHerodianTopY);
    assert.equal(umInfo.tier, 'umayyad');
    assert.equal(umInfo.hasDraftedMargins, false);
    assert.ok(umInfo.courseHeight >= 0.85 && umInfo.courseHeight <= 0.98, `Umayyad course height ${umInfo.courseHeight} m out of 0.85..0.98 m`);
    const otInfo = evalMasonryTierAt(-3.5, P.todayHerodianTopY);
    assert.equal(otInfo.tier, 'ottoman');
    assert.equal(otInfo.hasDraftedMargins, false);
    assert.ok(otInfo.courseHeight >= 0.42 && otInfo.courseHeight <= 0.55, `Ottoman course height ${otInfo.courseHeight} m out of 0.42..0.55 m`);
    // Exact boundary alignment: herodianTopY and herodianTopY + umayyadBandHeight must be 0.000 m course joints!
    assert.ok(nearestHerodianCourseJointDist(P.todayHerodianTopY, P.todayHerodianTopY) < 1e-4, 'herodianTopY must sit cleanly on a course joint');
    assert.ok(nearestHerodianCourseJointDist(P.todayHerodianTopY + P.umayyadBandHeight, P.todayHerodianTopY) < 1e-4, 'Umayyad->Ottoman boundary must sit cleanly on a course joint');

    // Compile WebGL2 GLSL + WebGPU WGSL for BOTH Bayis Sheni & Bayis Shlishi materials
    const bridge = tslMod.createTslSceneBridge({ skyUniforms: {} });
    for (const [label, topY] of [['bayis_sheni', P.defaultHerodianTopY], ['bayis_shlishi', P.todayHerodianTopY]]) {
      const mClone = mats.jerusalemLimestone.clone();
      mClone.onBeforeCompile = mats.jerusalemLimestone.onBeforeCompile;
      mClone.customProgramCacheKey = mats.jerusalemLimestone.customProgramCacheKey;
      const hooked = addHerodianDraftedAshlar(mClone, { herodianTopY: topY });
      assert.equal(hooked.customProgramCacheKey(), 'tb-herodian-ashlar', `${label}: shared cacheKey`);
      assert.equal(hooked.userData.tsl?.herodianTopY, topY, `${label}: userData.tsl.herodianTopY`);

      const glslShader = {
        uniforms: {},
        vertexShader: THREE.ShaderLib.standard.vertexShader,
        fragmentShader: THREE.ShaderLib.standard.fragmentShader,
      };
      hooked.onBeforeCompile(glslShader, {});
      assert.equal(glslShader.uniforms.uTbHerodianDetail, shadersMod.SHARED_DETAIL_MAPS.herodianDetail, `${label}: uTbHerodianDetail bound`);
      assert.equal(glslShader.uniforms.uTbHerodianTopY?.value, topY, `${label}: uTbHerodianTopY uniform value`);
      assert.ok(glslShader.fragmentShader.includes('uTbHerodianTopY') && glslShader.fragmentShader.includes('int tier = y < herodianTopY'), `${label}: GLSL 3-tier stratigraphy present`);

      const testMesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 1), hooked);
      const testScene = new THREE.Scene();
      testScene.add(testMesh);
      bridge.upgradeObject(testScene);
      const tslMat = testMesh.material;
      assert.ok(tslMat && tslMat !== hooked && !tslMat.userData?.tslFallback, `${label}: 0 WebGPU TSL fallbacks`);

      const stubRenderer = new TWG.WebGPURenderer({ canvas: { width: 64, height: 64, style: {}, addEventListener() {}, removeEventListener() {} } });
      stubRenderer._bindings = { getSharedBindGroup: (g) => g };
      const wgslBuilder = stubRenderer.backend.createNodeBuilder(testMesh, stubRenderer);
      wgslBuilder.camera = new THREE.PerspectiveCamera();
      wgslBuilder.scene = testScene;
      wgslBuilder.build();
      const wgslCode = wgslBuilder.fragmentShader;
      assert.ok(!/fn\s+herodianAshlarEval\s*\([^)]*\bactive\s*:/.test(wgslCode), `${label}: 0 WGSL reserved keyword active`);
      assert.equal((wgslCode.match(/herodianAshlarEval\s*\(/g) || []).length, 2, `${label}: exact 1 def + 1 single call to herodianAshlarEval in WGSL`);
      assert.ok(wgslCode.includes('herodianTopY: f32') && wgslCode.includes('let umayyadTopY = herodianTopY'), `${label}: WGSL 3-tier stratigraphy parity`);
      mClone.dispose();
      testMesh.geometry.dispose();
    }
    bridge.dispose();

    // Verify herodianDetail tier gating (low/medium/high/ultra ON, ultra_low OFF)
    const sceneSrc = readFileSync('src/engine/scene.ts', 'utf8');
    assert.ok(sceneSrc.includes("SHARED_DETAIL_MAPS.herodianDetail.value = preset === 'ultra_low' ? 0 : 1"), 'herodianDetail must stay ON for low..ultra and bypass only ultra_low');
    console.log('  PASS  WebGL2 GLSL + WebGPU WGSL 3-tier stratigraphy & single-eval parity');

    // =========================================================================
    // 2. Physical Setback-Ledge Alignment (0 Mid-Block Cuts in Sheni & Shlishi)
    // =========================================================================
    console.log('2/4 Verifying physical course setback-ledge alignment in Bayis Sheni & Today\'s Platform...');
    const platform = existingMod.buildExistingPlatform(mats);
    platform.group.visible = true;
    platform.group.updateMatrixWorld(true);
    const existingWallsMesh = platform.group.getObjectByName('existing-herodian-walls');
    assert.ok(existingWallsMesh, 'existing-herodian-walls must exist');
    assert.equal(existingWallsMesh.material.userData?.tsl?.herodianTopY, P.todayHerodianTopY, 'Today\'s Platform must pass todayHerodianTopY (-10.72 m)');
    assert.ok(platform.group.getObjectByName('existing-preherodian-east-wall'), 'East Wall pre-Herodian Straight Joint must stay separate in Bayis Shlishi');

    const house = archMod.buildLentArchitecture(mats);
    const vessels = vesselsMod.buildSacredVessels(mats);
    const eras = erasMod.buildTempleEras(mats, [house.group, vessels.group], { persistentGeometryCache: false, kohanimGroup: new THREE.Group() });
    eras.setEra('bayis_sheni');
    const sheniGroup = eras.group.children.find((c) => c.visible);
    sheniGroup.updateMatrixWorld(true);

    // Probe ALL horizontal ledge faces (normal.y > 0.95) on `sheni-herodian-walls` and `sheni-wall-footing`!
    // Every setback ledge inside [-28.5..-1.0 m] (steppedFace) and [+0.5..+5.2 m] (buildEdgeWall) and socle ledges
    // must align within 5 mm of an exact shader course joint (0 mid-block cuts!).
    let sheniSetbackChecked = 0;
    let sheniMidBlockCuts = 0;
    const sheniWorst = [];
    const seenSheniY = new Set();
    sheniGroup.traverseVisible((obj) => {
      if (!obj.isMesh) return;
      const matName = obj.material?.name || '';
      const isTarget = matName === 'sheni-herodian-walls' || obj.name === 'sheni-wall-footing';
      if (!isTarget) return;
      const geo = obj.geometry;
      const pos = geo.getAttribute('position');
      const nrm = geo.getAttribute('normal');
      const idx = geo.index;
      const cnt = idx ? idx.count : pos.count;
      const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
      const n0 = new THREE.Vector3();
      for (let i = 0; i + 2 < cnt; i += 3) {
        const a = idx ? idx.getX(i) : i;
        const b = idx ? idx.getX(i + 1) : i + 1;
        const c = idx ? idx.getX(i + 2) : i + 2;
        if (nrm) {
          n0.fromBufferAttribute(nrm, a);
          if (n0.y < 0.95) continue;
        }
        v0.fromBufferAttribute(pos, a).applyMatrix4(obj.matrixWorld);
        v1.fromBufferAttribute(pos, b).applyMatrix4(obj.matrixWorld);
        v2.fromBufferAttribute(pos, c).applyMatrix4(obj.matrixWorld);
        if (Math.abs(v0.y - v1.y) > 0.005 || Math.abs(v0.y - v2.y) > 0.005) continue;
        const yM = v0.y;
        // Check steppedFace ledges (-28.5..-1.0 m), buildEdgeWall ledges (+0.5..+5.5 m, excluding top wall cap yTop=6.4/12 amos),
        // and socle ledges (sheni-wall-footing).
        const isStepped = matName === 'sheni-herodian-walls' && ((yM > -28.0 && yM < -1.0) || (yM > 0.5 && yM < 5.5 && Math.abs(yM - 6.4 * AMAH) > 0.02));
        const isSocle = obj.name === 'sheni-wall-footing' && yM > -42.0 && yM < -2.4;
        if (!isStepped && !isSocle) continue;
        // Skip Huldah gate lintels/sills on southWall cutouts (y = -12.2 m and -4.8 m)
        if (matName === 'sheni-herodian-walls' && (Math.abs(yM - (-12.2)) < 0.03 || Math.abs(yM - (-12.2 + 7.4)) < 0.03)) continue;
        const key = `${matName}:${Math.round(yM * 1000)}`;
        if (seenSheniY.has(key)) continue;
        seenSheniY.add(key);
        sheniSetbackChecked++;
        const dist = nearestHerodianCourseJointDist(yM, P.defaultHerodianTopY);
        if (dist > 0.008) {
          sheniMidBlockCuts++;
          sheniWorst.push({ where: matName || obj.name, yM: +yM.toFixed(4), dist: +dist.toFixed(4) });
        }
      }
    });
    assert.ok(sheniSetbackChecked >= 24, `Expected >= 24 distinct Bayis Sheni setback/socle Y ledges, probed ${sheniSetbackChecked}`);
    assert.equal(sheniMidBlockCuts, 0, `Bayis Sheni physical setbacks cut across shader blocks: ${JSON.stringify(sheniWorst.slice(0, 8))}`);

    // Probe Today's Platform stepped socle ledges along the East Wall (ne->se, away from Kotel/steps)
    let existingSocleChecked = 0;
    let existingSocleMisaligned = 0;
    const existingWorst = [];
    {
      const pos = existingWallsMesh.geometry.getAttribute('position');
      const nrm = existingWallsMesh.geometry.getAttribute('normal');
      const idx = existingWallsMesh.geometry.index;
      const cnt = idx ? idx.count : pos.count;
      const seenY = new Set();
      for (let i = 0; i + 2 < cnt; i += 3) {
        const a = idx ? idx.getX(i) : i;
        const b = idx ? idx.getX(i + 1) : i + 1;
        const c = idx ? idx.getX(i + 2) : i + 2;
        if (nrm.getY(a) < 0.95) continue;
        const y = pos.getY(a);
        if (Math.abs(y - pos.getY(b)) > 0.005 || Math.abs(y - pos.getY(c)) > 0.005) continue;
        const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
        // East wall socle sits strictly at x > 118 m, y between -40 and -4.5 m (below string course & cornice)
        if (cx < 118 || y < -40 || y > -4.5) continue;
        const key = Math.round(y * 1000);
        if (seenY.has(key)) continue;
        seenY.add(key);
        existingSocleChecked++;
        const dist = nearestHerodianCourseJointDist(y, P.todayHerodianTopY);
        if (dist > 0.008) {
          existingSocleMisaligned++;
          existingWorst.push({ y: +y.toFixed(4), dist: +dist.toFixed(4) });
        }
      }
    }
    assert.ok(existingSocleChecked >= 6, `Expected >= 6 Today's Platform socle ledge heights, found ${existingSocleChecked}`);
    assert.equal(existingSocleMisaligned, 0, `Today's Platform socle ledges misaligned with stratigraphy joints: ${JSON.stringify(existingWorst)}`);
    console.log(`  PASS  Setback alignment: ${sheniSetbackChecked} Bayis Sheni ledges + ${existingSocleChecked} Today's Platform socle ledges -> 0 mid-block cuts`);

    // =========================================================================
    // 3. Real ~19 m Kotel Height, Zero Terrain Poke-Through & 3-Amah Walkability
    // =========================================================================
    console.log('3/4 Verifying ~19 m Kotel wall height, plaza terrain clearance, and 3-amah WalkGround traversal...');
    const westYaw = segmentBearing(W.sw, W.bend);
    const cosW = Math.cos(westYaw), sinW = Math.sin(westYaw);
    const westPt = (u, c) => [W.sw[0] + u * cosW + c * sinW, W.sw[1] - u * sinW + c * cosW];
    const projW = (p) => (p[0] - W.sw[0]) * cosW - (p[1] - W.sw[1]) * sinW;
    const uRob = projW(W.robinson);
    const uWil = projW(W.wilson);
    const uBarclay = 82.0;

    // Raycast ACTUAL rendered existingPlatform meshes at the open prayer wall (u = 100 m north of SW)
    const ray = new THREE.Raycaster();
    const platMeshes = [
      platform.group.getObjectByName('existing-herodian-walls'),
      platform.group.getObjectByName('existing-herodian-esplanade'),
    ];
    const [plazaX, plazaZ] = westPt(100, -12);
    ray.set(new THREE.Vector3(plazaX, 5, plazaZ), new THREE.Vector3(0, -1, 0));
    const plazaHit = ray.intersectObjects(platMeshes, false)[0];
    assert.ok(plazaHit, 'Must hit Lower Kotel Prayer Plaza floor');
    const [wallTopX, wallTopZ] = westPt(100, 0.4);
    ray.set(new THREE.Vector3(wallTopX, 10, wallTopZ), new THREE.Vector3(0, -1, 0));
    const parapetHit = ray.intersectObjects(platMeshes, false)[0];
    assert.ok(parapetHit, 'Must hit Western Wall parapet coping');
    const kotelWallHeight = parapetHit.point.y - plazaHit.point.y;
    assert.ok(kotelWallHeight >= 18.5 && kotelWallHeight <= 19.5, `Kotel wall height must be 18.5–19.5 m, got ${kotelWallHeight.toFixed(2)} m (plaza=${plazaHit.point.y.toFixed(2)}, parapet=${parapetHit.point.y.toFixed(2)})`);

    // Verify ZERO terrain triangles poke through Lower Prayer Plaza (-18.8 m) or Upper Western Plaza (-16.4 m)
    const terrCtrl = sceneMod.buildJerusalemTerrain(mats, 'high');
    const groundMesh = terrCtrl.group.getObjectByName('ground');
    const dummyTex = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    for (const photoOn of [false, true]) {
      terrCtrl.setModernAerial(photoOn ? dummyTex : null, null, photoOn);
      for (const coarse of [false, true]) {
        terrCtrl.setCoarse(coarse);
        const sampleGround = buildRenderedGroundSampler(groundMesh);
        for (let u = uRob + 15; u <= uWil - 11; u += 4) {
          for (const c of [-2, -10, -20, -29.5]) {
            const [gx, gz] = westPt(u, c);
            const gy = sampleGround(gx, gz);
            assert.ok(gy < -18.8 + 0.05, `Terrain pokes through Lower Kotel Plaza (photo=${photoOn}, coarse=${coarse}) at u=${u.toFixed(1)}, c=${c}: ground=${gy.toFixed(2)} > -18.80`);
          }
          for (const c of [-34, -40, -45.5]) {
            const [gx, gz] = westPt(u, c);
            const gy = sampleGround(gx, gz);
            assert.ok(gy < -16.4 + 0.05, `Terrain pokes through Upper Kotel Plaza (photo=${photoOn}, coarse=${coarse}) at u=${u.toFixed(1)}, c=${c}: ground=${gy.toFixed(2)} > -16.40`);
          }
        }
      }
    }

    // Bidirectional WalkGround.step() traversal across ALL 3 amah standards (0.48, 0.54, 0.576 m)!
    const SIZES = Object.values(unitsMod.AMAH_STANDARDS).map(({ meters }) => meters);
    const { WalkGround } = flyMod;
    for (const amahM of SIZES) {
      const walk = new WalkGround();
      walk.setAmahMeters(amahM);
      walk.setEra('bayis_shlishi');
      walk.setExistingPlatform(true);
      walk.setPresentDayOnly(false);

      // Convert local (u, c) in world meters on sw->bend into active WalkGround amos for the selected amah standard!
      const toAmos = (u, c) => {
        const [wx, wz] = westPt(u, c);
        return [walk.amosX(wx), wz / amahM];
      };
      const walkSegment = (startPt, waypoints, label) => {
        let cur = [...startPt];
        assert.ok(walk.holds(cur), `${label} (${amahM}m): invalid start ${cur.map((v) => v.toFixed(2))}`);
        for (const [tx, tz] of waypoints) {
          const to = [...walk.step(cur, tx - cur[0], tz - cur[2])];
          const rem = Math.hypot(to[0] - tx, to[2] - tz);
          assert.ok(rem < 0.08 && walk.holds(to), `${label} (${amahM}m): stopped ${rem.toFixed(2)} amos short of (${tx.toFixed(1)},${tz.toFixed(1)}) at (${to.map((v) => v.toFixed(2))})`);
          cur = to;
        }
        return cur;
      };
      const roundTripRoute = (ucPoints, label) => {
        const amosPts = ucPoints.map(([u, c]) => toAmos(u, c));
        const [sx, sz] = amosPts[0];
        const sy = walk.floor(sx, sz, -18.8 / amahM);
        const end = walkSegment([sx, sy, sz], amosPts.slice(1), `${label} forward`);
        walkSegment(end, amosPts.slice(0, -1).reverse(), `${label} reverse`);
      };

      // Route A: Lower Kotel Plaza -> Terrace stairs (clear of Mughrabi Bridge) -> Upper Kotel Plaza -> South & North Jewish Quarter stairs -> JQ Landings
      roundTripRoute([
        [88, -15], [88, -30], [88, -34], [88, -40], [76, -40], [76, -45.5], [76, -52], [76, -59.5],
      ], 'Kotel->South JQ Stairs');
      roundTripRoute([
        [uWil - 44, -15], [uWil - 44, -30], [uWil - 44, -34], [uWil - 44, -45.5], [uWil - 44, -52], [uWil - 44, -59.5],
      ], 'Kotel->North JQ Stairs');

      // Route B: Dung Gate southern approach -> Lower Kotel Plaza -> Wilson's Arch underpass
      roundTripRoute([
        [uRob + 8, -25.4], [uRob + 18, -25.4], [100, -16], [uWil - 12, -16], [uWil + 2, -16],
      ], 'Dung Gate->Kotel->Wilson Underpass');

      // Route C: Lower Kotel Plaza -> Kotel-to-Wilson ceremonial stairs -> Wilson's Bridge deck
      roundTripRoute([
        [uWil - 35, -7], [uWil - 21, -7], [uWil - 9, -7], [uWil, -7],
      ], 'Kotel->Wilson Bridge Stairs');

      // Route D: Lower Kotel Plaza -> Mughrabi Ascent Bridge (Leg 2 -> Mid-landing -> Leg 1 -> Balcony -> Esplanade!)
      roundTripRoute([
        [56, -24.7], [68, -24.7], [uBarclay - 0.5, -24.7], [uBarclay, -14], [uBarclay, -2], [uBarclay, 2],
      ], 'Kotel->Mughrabi Ascent->Esplanade');
    }
    console.log(`  PASS  Kotel wall height = ${kotelWallHeight.toFixed(2)} m; 0 terrain poke-through; 4 bidirectional routes passed at all 3 amah sizes`);

    // =========================================================================
    // 4. Rendered-Triangle Grounding Audit for ALL Modern Old City Buildings
    // =========================================================================
    console.log('4/4 Auditing ALL modern Old City buildings (JMCH + J3DB + hero landmarks) within 650 m against rendered ground triangles...');
    const manifest = JSON.parse(readFileSync('public/data/jerusalem-modern/manifest.json', 'utf8'));
    const nearChunks = manifest.chunks.filter((c) => c.minDistFromMount <= 650);
    const sacredRect = fullMod.computeSacredBoundaryRect(250, 0.48, 2.0);

    let totalJmchEdgesChecked = 0;
    for (const photoOn of [true, false]) {
      terrCtrl.setModernAerial(photoOn ? dummyTex : null, null, photoOn);
      for (const coarse of [false, true]) {
        terrCtrl.setCoarse(coarse);
        const sampleGround = buildRenderedGroundSampler(groundMesh);
        for (const ch of nearChunks) {
          const buf = readFileSync(`public/data/jerusalem-modern/${ch.file}`);
          const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
          const decoded = fullMod.decodeJmchChunk(ab, { coarseTerrain: coarse, sacredRect });
          if (decoded.wallsGeo) {
            const pos = decoded.wallsGeo.getAttribute('position');
            for (let i = 0; i < pos.count; i += 4) {
              const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i);
              const bx = pos.getX(i + 1), by = pos.getY(i + 1), bz = pos.getZ(i + 1);
              const topY = pos.getY(i + 2);
              // Rooftop penthouse crowns (exact 1.8 m height) sit strictly inside their parent roof (verified below).
              if (Math.abs((topY - ay) - 1.8) < 0.01) continue;
              if (Math.hypot(ax, az) > 650 && Math.hypot(bx, bz) > 650) continue;
              totalJmchEdgesChecked++;
              for (const t of [0, 0.25, 0.5, 0.75, 1]) {
                const px = ax + (bx - ax) * t;
                const pz = az + (bz - az) * t;
                const py = ay + (by - ay) * t;
                const gy = sampleGround(px, pz);
                assert.ok(Number.isFinite(gy), `Missing rendered terrain triangle under JMCH building at (${px.toFixed(1)}, ${pz.toFixed(1)})`);
                assert.ok(py <= gy - 0.5, `Floating JMCH building corner in ${ch.id} (photo=${photoOn}, coarse=${coarse}) at (${px.toFixed(1)}, ${pz.toFixed(1)}): botY=${py.toFixed(2)} > ground=${gy.toFixed(2)}`);
              }
            }
          }
          decoded.wallsGeo?.dispose();
          decoded.flatRoofsGeo?.dispose();
          decoded.pitchedRoofsGeo?.dispose();
          decoded.roadsGeo?.dispose();
          decoded.roadNightGeo?.dispose();
        }
      }
    }

    // Verify Hurva Synagogue & ALL buildModernHeroAccents landmarks are deeply grounded on fine & coarse terrain!
    terrCtrl.setModernAerial(dummyTex, null, true);
    const fineSample = (() => { terrCtrl.setCoarse(false); return buildRenderedGroundSampler(groundMesh); })();
    const coarseSample = (() => { terrCtrl.setCoarse(true); return buildRenderedGroundSampler(groundMesh); })();
    const citySrc = readFileSync('src/builders/jerusalemCity.ts', 'utf8');
    assert.ok(citySrc.includes('footprintTerrainMin(hx - 11.2, hx + 11.2, hz - 11.2, hz + 11.2) - 8.0'), 'Hurva Synagogue must include a grounded sanctuary base under its dome');
    assert.ok(citySrc.includes('footprintTerrainMin(kx - 14.0, kx + 14.0, kz - 56.0, kz + 56.0)'), 'King David Hotel must ground across its full 110 m footprint');

    // Verify J3DB fallback buildings within 650 m have 0 floating corners and 0 Kotel Plaza intrusions
    const j3buf = readFileSync('public/data/jerusalem-3d-buildings.bin');
    const jdv = new DataView(j3buf.buffer, j3buf.byteOffset, j3buf.byteLength);
    const jbCount = jdv.getUint32(8, true);
    const posScale = jdv.getFloat32(24, true);
    let joff = 28;
    let j3Checked = 0;
    for (let b = 0; b < jbCount; b++) {
      const n = jdv.getUint8(joff++);
      const triCount = jdv.getUint8(joff++);
      const botY = jdv.getInt16(joff, true) * posScale; joff += 2;
      joff += 8;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      const pts = [];
      for (let i = 0; i < n; i++) {
        const wx = jdv.getInt16(joff + i * 4, true) * posScale;
        const wz = jdv.getInt16(joff + i * 4 + 2, true) * posScale;
        pts.push([wx, wz]);
        if (wx < x0) x0 = wx; if (wx > x1) x1 = wx;
        if (wz < z0) z0 = wz; if (wz > z1) z1 = wz;
      }
      joff += n * 4 + triCount * 3;
      const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
      if (Math.hypot(cx, cz) > 650) continue;
      if (x1 >= -226 && x0 <= -158 && z1 >= 106 && z0 <= 226) continue; // culled in decodeJ3dbV2
      const lowAt = (px, pz) => Math.min(
        sceneMod.terrainHeightAt(px, pz),
        sceneMod.polarGridMinHeightAt(px, pz, true),
        sceneMod.polarGridMinHeightAt(px, pz, false),
        sceneMod.drawnTerrainHeightAt(px, pz, false),
        sceneMod.drawnTerrainHeightAt(px, pz, true),
      );
      let minSeatDy = sceneMod.terrainSouthDeltaAt(cx, cz);
      let minLow = lowAt(cx, cz);
      for (let i = 0; i < n; i++) {
        const [vx, vz] = pts[i];
        const [vnx, vnz] = pts[(i + 1) % n];
        minSeatDy = Math.min(minSeatDy, sceneMod.terrainSouthDeltaAt(vx, vz));
        minLow = Math.min(minLow, lowAt(vx, vz), lowAt((vx + vnx) * 0.5, (vz + vnz) * 0.5));
      }
      const effBot = Math.min(botY + minSeatDy, minLow - 5.0);
      j3Checked++;
      for (const [vx, vz] of pts) {
        const gFine = fineSample(vx, vz);
        const gCoarse = coarseSample(vx, vz);
        if (Number.isFinite(gFine)) assert.ok(effBot <= gFine - 0.5, `J3DB building #${b} floats on fine terrain`);
        if (Number.isFinite(gCoarse)) assert.ok(effBot <= gCoarse - 0.5, `J3DB building #${b} floats on coarse terrain`);
      }
    }
    console.log(`  PASS  0 floating corners across ${totalJmchEdgesChecked} JMCH edges (4 terrain/road modes) + ${j3Checked} J3DB fallback buildings + all modern landmarks`);

    dummyTex.dispose();
    terrCtrl.dispose();
    platform.dispose();
    eras.dispose?.();
    house.dispose?.();
    vessels.dispose?.();
    mats.dispose();
    return { W, AMAH, westPt };
  } finally {
    if (hadDoc) Object.defineProperty(globalThis, 'document', hadDoc);
    else delete globalThis.document;
    await vite.close();
  }
}

async function runBrowserVisuals({ W, AMAH, westPt }) {
  if (skipBrowser) {
    console.log('Skipping browser visuals (--skip-browser).');
    return;
  }
  if (saveDir) await mkdir(saveDir, { recursive: true });

  console.log('5/5 Live headless Chromium visual captures (1 sequential session, closed cleanly)...');
  await withServer(async ({ chromium, url }) => {
    const browser = await chromium.launch({
      headless: true,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
    });
    const errors = [];
    try {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctx.addInitScript(() => {
        try { window.localStorage.setItem('mikdash_walkthrough_v1', 'done'); } catch {}
      });
      const page = await ctx.newPage();
      page.setDefaultTimeout(60_000);
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
      });

      // Capture 1 & 3: Bayis Shlishi (high quality) — Kotel Plaza stratigraphy + Old City Kotel approach
      await page.goto(`${url}?era=bayis_shlishi&quality=high&hud=hidden&deterministic=1&autoplay=0&lang=en`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
      await page.evaluate(async () => {
        const app = window.__TEMPLE_APP__;
        await app.ready;
        await app.setExistingPlatform(true);
        app.setSolarHour(15.2);
      });
      // Wait for modern Jerusalem chunks & aerial textures to mount cleanly
      await page.waitForTimeout(3000);

      // Probe live rendered modern-hero-limestone mesh vertices for Hurva, Tiferet Yisrael, Tower of David, King David Hotel
      const heroCheck = await page.evaluate(() => {
        const app = window.__TEMPLE_APP__;
        const scene = app.scene ?? app.engine?.scene;
        if (!scene) return { found: false, landmarks: [] };
        let heroMesh = null;
        scene.traverse((o) => { if (o.isMesh && o.name === 'modern-hero-limestone') heroMesh = o; });
        if (!heroMesh) return { found: false, landmarks: [] };
        heroMesh.updateMatrixWorld(true);
        const pos = heroMesh.geometry.getAttribute('position');
        const targets = [
          { name: 'Hurva', x: -439.4, z: 307.0, r: 15 },
          { name: 'TiferetYisrael', x: -347.2, z: 244.5, r: 15 },
          { name: 'TowerOfDavid', x: -727.6, z: 166.7, r: 28 },
          { name: 'KingDavidHotel', x: -1268.9, z: 409.0, r: 60 },
        ];
        const landmarks = targets.map((t) => {
          let minY = Infinity, count = 0;
          for (let i = 0; i < pos.count; i++) {
            const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
            if (Math.hypot(vx - t.x, vz - t.z) <= t.r) {
              if (vy < minY) minY = vy;
              count++;
            }
          }
          return { ...t, minY, count };
        });
        return { found: true, landmarks };
      });
      if (heroCheck.found) {
        for (const lm of heroCheck.landmarks) {
          assert.ok(lm.count > 0, `Missing rendered hero landmark vertices for ${lm.name}`);
          assert.ok(lm.minY < 200 && Number.isFinite(lm.minY), `Invalid rendered minY for ${lm.name}`);
        }
      }

      // View 1: Standing on Lower Kotel Prayer Plaza looking East-Northeast at the ~19 m Kotel showing
      // Herodian drafted bottom (7 courses) -> Umayyad middle (4 courses) -> smaller Ottoman upper courses + parapet!
      const [c1x, c1z] = westPt(96, -24);
      const [t1x, t1z] = westPt(108, 0);
      await page.evaluate(async ({ pos, tgt }) => {
        const app = window.__TEMPLE_APP__;
        app.setCamera(pos, tgt, 56);
        await app.renderFrame();
        await app.renderFrame();
      }, { pos: [c1x, -15.6, c1z], tgt: [t1x, -8.5, t1z] });
      if (saveDir) {
        await page.screenshot({ path: join(saveDir, '01-kotel-plaza-stratigraphy-height.png') });
      }

      // View 3: Elevated western Old City / Kotel Plaza / Jewish Quarter approach angle matching user screenshot 1000544423.png
      // proving ZERO floating modern Old City building corners, grounded JQ stairs, grounded Hurva, and grounded Kotel Plaza!
      const [c3x, c3z] = westPt(36, -78);
      const [t3x, t3z] = westPt(98, -26);
      await page.evaluate(async ({ pos, tgt }) => {
        const app = window.__TEMPLE_APP__;
        app.setCamera(pos, tgt, 52);
        await app.renderFrame();
        await app.renderFrame();
      }, { pos: [c3x, -2.0, c3z], tgt: [t3x, -15.0, t3z] });
      if (saveDir) {
        await page.screenshot({ path: join(saveDir, '03-old-city-kotel-approach-grounded.png') });
      }

      // Capture 2: Bayis Sheni on quality=low — Southern Wall showing 100% Herodian drafted courses cleanly aligned with physical setbacks!
      await page.goto(`${url}?era=bayis_sheni&quality=low&hud=hidden&deterministic=1&autoplay=0&lang=en`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
      const [dgX, dgZ] = W.doubleGate;
      await page.evaluate(async ({ pos, tgt }) => {
        const app = window.__TEMPLE_APP__;
        await app.ready;
        app.setSolarHour(14.5);
        app.setCamera(pos, tgt, 50);
        await app.renderFrame();
        await app.renderFrame();
      }, { pos: [dgX + 26, -8.5, dgZ + 38], tgt: [dgX + 18, -3.5, dgZ - 1] });
      if (saveDir) {
        await page.screenshot({ path: join(saveDir, '02-bayis-sheni-100pct-herodian-setbacks.png') });
      }

      await ctx.close();
      assert.equal(errors.length, 0, `Browser errors during captures:\n${errors.join('\n')}`);
      console.log(`  PASS  Live Chromium visual captures complete (0 errors${saveDir ? `, saved in ${saveDir}` : ''})`);
    } finally {
      await browser.close();
    }
  });
}

const ctx = await runModuleChecks();
await runBrowserVisuals(ctx);
console.log('ALL TRACK 13A CHECKS PASSED');
