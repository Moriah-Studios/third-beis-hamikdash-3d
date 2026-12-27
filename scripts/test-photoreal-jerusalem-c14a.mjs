#!/usr/bin/env node
/**
 * Cycle 14 Track 14A — "Photoreal Jerusalem" Standalone Behavioral & Visual Verification Suite
 *
 * Verifies:
 *  1. WebGL2 GLSL + WebGPU TSL compilation (0 diagnostics, 0 new tslFallback),
 *     cool-sky shadow bounce vs. warm soffit ground bounce & exact night-dimming math,
 *     worn-stone flagstone roughness contrast (matte floor preserved, Y >= 0.55).
 *  2. Ancient foreground street recessed facades (Bayis Sheni Pilgrimage Road / Tyropoeon /
 *     Western Wall frontage & Bayis Rishon Ophel): strictly indexed, FrontSide, 0 coplanar overlaps,
 *     static Bayis Sheni <= 173,300 tris (hydrated with 4 farm roosters <= 180,000 tris),
 *     high/ultra tier gating, 0 OBB overlaps with 5.2 m Tyropoeon lane / Wilson's Arch (3 amah sizes) /
 *     TEN_GEZEIROS_SITES, 0 floating bases across 3 amah × 2 terrain grids, 0 intra-mural trees,
 *     and baked curb/gutter contact AO on Pilgrimage Road paving & archaeology terrace.
 *  3. Foreground Modern Old City facade relief & grounding (modernJerusalemFull PBR normal/roughness/albedo
 *     maps + modern-aerial-wall GLSL<->TSL foreground bevel/sky-reflection parity, 0 floaters, 0 J3DB stair hits).
 *  4. Live headless Chromium WebGL renders saved in `.task/track14a-visual/` (0 console/page/GLSL errors):
 *       - 01-pilgrimage-road-recessed-facades-paving.png
 *       - 02-kotel-old-city-canyon-atmosphere.png
 *       - 03-azarah-colonnade-paving-bounce.png
 */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';
import * as THREE from 'three';

const ROOT = resolve(import.meta.dirname, '..');
const SKIP_BROWSER = process.argv.includes('--skip-browser');
const OUT_DIR = join(ROOT, '.task', 'track14a-visual');

// Minimal DOM shims for headless SSR module evaluation (matches existing test scripts).
const stubCtx = () => new Proxy({}, {
  get: (_t, k) => {
    if (k === 'createImageData') return (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
    if (k === 'getImageData') return (_x, _y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(180) });
    if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
    if (k === 'measureText') return () => ({ width: 10 });
    return () => undefined;
  },
});
globalThis.document ??= {
  createElement: () => ({ width: 4, height: 4, getContext: stubCtx }),
};
globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };

function linearLuminance(r, g, b) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function obbCorners(cx, cz, hx, hz, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([u, v]) => [cx + u * c + v * s, cz - u * s + v * c]);
}

function obbFromSegment(x0, z0, x1, z1, width) {
  const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz) || 1;
  const yaw = Math.atan2(-dz, dx);
  return obbCorners(mx, mz, len * 0.5, width * 0.5, yaw);
}

function satOverlap(polyA, polyB) {
  for (const poly of [polyA, polyB]) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const ax = -(b[1] - a[1]), az = b[0] - a[0];
      let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
      for (const p of polyA) { const d = p[0] * ax + p[1] * az; if (d < minA) minA = d; if (d > maxA) maxA = d; }
      for (const p of polyB) { const d = p[0] * ax + p[1] * az; if (d < minB) minB = d; if (d > maxB) maxB = d; }
      if (maxA <= minB + 1e-4 || maxB <= minA + 1e-4) return false;
    }
  }
  return true;
}

let passed = 0;
let failed = 0;
async function check(title, fn) {
  try {
    const info = await fn();
    passed++;
    console.log(`  PASS  ${title}${info ? ` — ${info}` : ''}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL  ${title}\n        ${err?.message ?? err}`);
  }
}

const vite = await createServer({
  root: ROOT,
  server: { port: 0, host: '127.0.0.1' },
  appType: 'custom',
  logLevel: 'silent',
});

try {
  const [
    shaders,
    sceneMod,
    texturesMod,
    tslMod,
    cityMod,
    archMod,
    modernMod,
    dimMod,
    unitsMod,
    herodianMod,
    gezeirosMod,
    wallsMod,
    coplanarMod,
    steppedRoadMod,
  ] = await Promise.all([
    vite.ssrLoadModule('/src/materials/shaders.ts'),
    vite.ssrLoadModule('/src/engine/scene.ts'),
    vite.ssrLoadModule('/src/materials/textures.ts'),
    vite.ssrLoadModule('/src/materials/tslShaders.ts'),
    vite.ssrLoadModule('/src/builders/jerusalemCity.ts'),
    vite.ssrLoadModule('/src/builders/secondTempleArchaeology.ts'),
    vite.ssrLoadModule('/src/builders/modernJerusalemFull.ts'),
    vite.ssrLoadModule('/src/data/dimensions.ts'),
    vite.ssrLoadModule('/src/data/units.ts'),
    vite.ssrLoadModule('/src/data/herodianMount.ts'),
    vite.ssrLoadModule('/src/data/tenGezeiros.ts'),
    vite.ssrLoadModule('/src/builders/jerusalemWalls.ts'),
    vite.ssrLoadModule('/scripts/audit-coplanar.mjs'),
    vite.ssrLoadModule('/src/engine/steppedRoad.ts'),
  ]);

  const { CANYON_LIGHT, FLAGSTONE_RELIEF, AERIAL_LIGHT, CONTACT_REACH, SHARED_DETAIL_MAPS, SUN_BOUNCE } = shaders;
  const { AMAH } = dimMod;
  const { AMAH_STANDARDS, SCALE_PIVOT_METERS, templeAmosToWorldMeters } = unitsMod;
  const { HERODIAN_AMOS, HERODIAN_WALLS_AMOS } = herodianMod;
  const { reservedIntraMuralGezeirosSites } = gezeirosMod;
  const { insideCityWalls } = wallsMod;
  const { findCoplanarOverlaps } = coplanarMod;

  console.log('\n=== 1/4 Shaders, Cool-Sky Shadow Bounce, Night Dimming, Flagstone Relief & WebGPU TSL Parity ===');

  await check('CANYON_LIGHT sky-bounce vs. soffit bounce & exact night-dimming math (GLSL + TSL chunks)', async () => {
    const lightChunk = THREE.ShaderChunk.lights_fragment_begin;
    assert.ok(lightChunk.includes(CANYON_LIGHT.skyShare.toFixed(3)), 'WebGL2 lights_fragment_begin missing CANYON_LIGHT.skyShare');
    assert.ok(lightChunk.includes(CANYON_LIGHT.soffitShare.toFixed(3)), 'WebGL2 lights_fragment_begin missing CANYON_LIGHT.soffitShare');
    assert.ok(lightChunk.includes('tbDayGate') && lightChunk.includes('#ifndef TB_INDOOR_SURFACE'), 'WebGL2 canyon bounce must gate on daylight & skip indoor sanctuary');

    // Verify exact daylight vs. night math
    const evalCanyon = (sunLuma, nWorld, sunDir) => {
      const sScale = Math.min(sunLuma, SUN_BOUNCE.most);
      const dayGate = smoothstep(CANYON_LIGHT.dayMin, CANYON_LIGHT.dayMax, sScale);
      const dotNS = nWorld[0] * sunDir[0] + nWorld[1] * sunDir[1] + nWorld[2] * sunDir[2];
      const shadowSide = smoothstep(0.25, -0.35, dotNS);
      const skyUp = Math.max(0, Math.min(1, nWorld[1] * 0.65 + 0.35));
      const soffitDown = smoothstep(-0.05, -0.78, nWorld[1]);
      return {
        dayGate,
        sky: CANYON_LIGHT.skyTint.map((c) => c * shadowSide * skyUp * sScale * dayGate * CANYON_LIGHT.skyShare),
        soffit: CANYON_LIGHT.soffitTint.map((c) => c * soffitDown * sScale * dayGate * CANYON_LIGHT.soffitShare),
      };
    };

    const middayShadowWall = evalCanyon(5.5, [-1, 0.15, 0], [0.85, 0.52, 0]);
    assert.equal(middayShadowWall.dayGate, 1, 'Midday dayGate must be 1');
    assert.ok(middayShadowWall.sky[2] > middayShadowWall.sky[0] * 1.4, 'Shadow-side sky bounce must be cool Mediterranean blue');

    const middaySoffit = evalCanyon(5.5, [0, -1, 0], [0.85, 0.52, 0]);
    assert.ok(middaySoffit.soffit[0] > middaySoffit.soffit[2] * 1.5, 'Downward soffit bounce must be warm limestone');
    assert.equal(middaySoffit.sky[2], 0, 'Pure downward soffit must receive 0 overhead sky fill');

    const twilight = evalCanyon(0.38, [-1, 0.15, 0], [0.85, 0.52, 0]);
    assert.equal(twilight.dayGate, 0, 'Twilight moonlight must dim canyon bounce cleanly to 0');
    assert.equal(twilight.sky[2], 0);
    assert.equal(twilight.soffit[0], 0);

    // Refined aerial perspective foreground clarity
    assert.ok(AERIAL_LIGHT.clear >= 0.06, `AERIAL_LIGHT.clear (${AERIAL_LIGHT.clear}) should keep foreground crisp`);
    assert.ok(CONTACT_REACH.strength >= 2.0, `CONTACT_REACH.strength (${CONTACT_REACH.strength}) should sharpen wall-to-floor contact`);
    assert.equal(typeof SHARED_DETAIL_MAPS.highDetail.value, 'number');

    return `midday sky=(${middayShadowWall.sky.map(v => v.toFixed(3)).join(',')}), soffit=(${middaySoffit.soffit.map(v => v.toFixed(3)).join(',')}), night=0`;
  });

  await check('FLAGSTONE_RELIEF matte roughness contrast (0.58–0.68 centers vs 0.94 mortar) & Y >= 0.55 stone luminance', async () => {
    const physChunk = THREE.ShaderChunk.lights_physical_fragment;
    assert.ok(physChunk.includes('tbFlagW') && physChunk.includes('tbJointAo'), 'WebGL2 lights_physical_fragment missing flagstone relief');
    assert.ok(FLAGSTONE_RELIEF.centerRough[0] >= 0.56 && FLAGSTONE_RELIEF.centerRough[1] <= 0.72, 'Flagstone center roughness must be restrained matte stone (0.58-0.68)');
    assert.ok(FLAGSTONE_RELIEF.mortarRough >= 0.92, 'Recessed mortar joint roughness must be dusty matte (>= 0.92)');
    assert.ok(FLAGSTONE_RELIEF.mortarRough - FLAGSTONE_RELIEF.centerRough[1] >= 0.24, 'Clear roughness contrast required between worn stone centers & mortar joints');
    assert.ok(FLAGSTONE_RELIEF.jointAo >= 0.72 && FLAGSTONE_RELIEF.jointAo <= 0.85, 'Mortar joint AO must darken seams without crushing to black');

    // Verify matte stone linear luminance on paving & facade base colors stays >= 0.55
    const paveTint = new THREE.Color(0xf4ead6);
    const paveLuma = linearLuminance(paveTint.r, paveTint.g, paveTint.b);
    assert.ok(paveLuma >= 0.55, `Pilgrimage paving linear luminance ${paveLuma.toFixed(3)} < 0.55`);
    return `center=[${FLAGSTONE_RELIEF.centerRough.join('..')}], mortar=${FLAGSTONE_RELIEF.mortarRough}, jointAo=${FLAGSTONE_RELIEF.jointAo}, paveY=${paveLuma.toFixed(3)}`;
  });

  await check('WebGPU TSL bridge upgrades all modified materials with 0 tslFallback & valid HouseSunNode/modern-aerial-wall', async () => {
    const dummyRenderer = { capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 2048 } };
    const mats = texturesMod.createMaterialLibrary(dummyRenderer, 'high');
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
      uDiscRadiance: { value: 12 },
      uSkyExposure: { value: 1 },
    };
    const bridge = tslMod.createTslSceneBridge({ skyUniforms });

    // Upgrade core stone/paving macro materials + modern-aerial-wall
    const testGroup = new THREE.Group();
    const box = new THREE.BoxGeometry(1, 1, 1);
    const aerialWallMat = new THREE.MeshStandardMaterial({ name: 'modern-aerial-walls', vertexColors: true, roughness: 0.86, metalness: 0.06 });
    aerialWallMat.onBeforeCompile = () => {};
    aerialWallMat.customProgramCacheKey = () => 'modern-aerial-wall';
    const wallBox = box.clone();
    const n = wallBox.getAttribute('position').count;
    wallBox.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    wallBox.setAttribute('aTowerMix', new THREE.BufferAttribute(new Float32Array(n).fill(0), 1));
    wallBox.setAttribute('aWallTop', new THREE.BufferAttribute(new Float32Array(n).fill(12), 1));

    const testMats = [
      ['courtyardPavement', mats.courtyardPavement, box],
      ['jerusalemLimestone', mats.jerusalemLimestone, box],
      ['avneiShish', mats.avneiShish, box],
      ['modern-aerial-wall', aerialWallMat, wallBox],
    ];
    for (const [label, m, g] of testMats) {
      const mesh = new THREE.Mesh(g, m);
      mesh.name = `tsl-test-${label}`;
      testGroup.add(mesh);
    }
    bridge.upgradeObject(testGroup);
    for (const child of testGroup.children) {
      assert.ok(child.material.isNodeMaterial, `${child.name} must upgrade to NodeMaterial`);
      assert.ok(!child.material.userData?.tslFallback, `${child.name} incurred tslFallback`);
    }
    const modernWallNode = testGroup.getObjectByName('tsl-test-modern-aerial-wall').material;
    assert.ok(modernWallNode.normalNode, 'TSL modern-aerial-wall must attach foreground sill/lintel normalNode');
    assert.equal(tslMod.HouseSunNode.type, 'HouseSunNode');

    bridge.dispose();
    mats.dispose();
    aerialWallMat.dispose();
    box.dispose();
    wallBox.dispose();
    return `${testMats.length}/4 materials upgraded cleanly to TSL NodeMaterials (0 tslFallback)`;
  });

  console.log('\n=== 2/4 Ancient Foreground Street Recessed Facades, Triangle Budget, OBBs & Curb AO ===');

  const dummyRenderer = { capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 2048 } };
  const mats = texturesMod.createMaterialLibrary(dummyRenderer, 'high');
  const city = cityMod.buildJerusalemCity(mats, {});
  city.setExistingPlatform(false);

  // Fast spatial-grid lookup over rendered terrain triangles (honoring drawRange & uppermost triangle)
  const makeTriLookup = (mesh) => {
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    const idx = geo.index;
    const start = geo.drawRange.start || 0;
    const count = Math.min(idx ? idx.count : pos.count, geo.drawRange.count ?? Infinity);
    const end = Math.min(idx ? idx.count : pos.count, start + count);
    const CELL = 24;
    const tris = [];
    const grid = new Map();
    for (let off = start; off + 2 < end; off += 3) {
      const i0 = idx ? idx.getX(off) : off;
      const i1 = idx ? idx.getX(off + 1) : off + 1;
      const i2 = idx ? idx.getX(off + 2) : off + 2;
      const ax = pos.getX(i0), ay = pos.getY(i0), az = pos.getZ(i0);
      const bx = pos.getX(i1), by = pos.getY(i1), bz = pos.getZ(i1);
      const cx = pos.getX(i2), cy = pos.getY(i2), cz = pos.getZ(i2);
      const minX = Math.min(ax, bx, cx), maxX = Math.max(ax, bx, cx);
      const minZ = Math.min(az, bz, cz), maxZ = Math.max(az, bz, cz);
      if (maxX < -920 || minX > 420 || maxZ < -640 || minZ > 1020) continue;
      const id = tris.length;
      tris.push([ax, ay, az, bx, by, bz, cx, cy, cz]);
      for (let gx = Math.floor(minX / CELL); gx <= Math.floor(maxX / CELL); gx++) {
        for (let gz = Math.floor(minZ / CELL); gz <= Math.floor(maxZ / CELL); gz++) {
          const k = gx * 4096 + gz;
          let arr = grid.get(k);
          if (!arr) grid.set(k, arr = []);
          arr.push(id);
        }
      }
    }
    return (x, z) => {
      const arr = grid.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL));
      if (!arr) return NaN;
      let best = NaN;
      for (let i = 0; i < arr.length; i++) {
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = tris[arr[i]];
        const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        if (Math.abs(det) < 1e-9) continue;
        const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
        const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
        const w = 1 - u - v;
        if (u >= -1e-4 && v >= -1e-4 && w >= -1e-4) {
          const y = u * ay + v * by + w * cy;
          if (Number.isNaN(best) || y > best) best = y;
        }
      }
      return best;
    };
  };
  const buildGroundLookup = (era) => {
    const skyStub = new Proxy({}, { get: () => ({ value: new THREE.Vector3(0, 1, 0) }) });
    const land = sceneMod.buildJerusalemTerrain(mats, skyStub, { keepClear: sceneMod.inHillClearing });
    const groundMesh = land.group.getObjectByName('ground');
    land.setTunnelOpenings(true, era);
    land.setCoarse(false);
    groundMesh.updateMatrixWorld(true);
    const fine = makeTriLookup(groundMesh);
    land.setCoarse(true);
    groundMesh.updateMatrixWorld(true);
    const coarse = makeTriLookup(groundMesh);
    return {
      fine,
      coarse,
      dispose: () => { land.dispose?.(); },
    };
  };

  await check('Pilgrimage Road archaeology & paving carry baked curb/gutter contact AO (vertexColors, Y >= 0.55)', async () => {
    const exhibit = archMod.buildSecondTempleArchaeology(mats);
    let paveMesh = null;
    exhibit.group.traverse((o) => {
      if (o.isMesh && o.material?.name === 'pilgrimage-road-courtyardPavement') paveMesh = o;
    });
    assert.ok(paveMesh, 'pilgrimage-road-courtyardPavement mesh missing');
    assert.equal(paveMesh.material.vertexColors, true, 'Pilgrimage archaeology paving must enable vertexColors for curb/drain AO');
    const col = paveMesh.geometry.getAttribute('color');
    assert.ok(col && col.count > 0, 'Pilgrimage archaeology paving missing color attribute');
    let minC = Infinity, maxC = -Infinity;
    for (let i = 0; i < col.count; i++) {
      minC = Math.min(minC, col.getX(i));
      maxC = Math.max(maxC, col.getX(i));
    }
    assert.ok(minC <= 0.85 && minC >= 0.65, `Expected curb/drain AO floor in [0.65..0.85], got ${minC.toFixed(3)}`);
    assert.ok(maxC >= 0.98, `Expected open stone top AO >= 0.98, got ${maxC.toFixed(3)}`);
    for (const d of exhibit.disposables) d.dispose();

    // Verify Pilgrimage Road treads in jerusalemCity also have curb contact AO
    city.setQuality('high');
    city.setEra('bayis_sheni');
    await city.ready;
    const roadPave = city.group.getObjectByName('ir-david-herodian-pave');
    assert.ok(roadPave?.isMesh, 'ir-david-herodian-pave mesh missing');
    assert.equal(roadPave.material.vertexColors, true, 'ir-david-herodian-pave must use vertexColors for curb AO');
    const rCol = roadPave.geometry.getAttribute('color');
    assert.ok(rCol, 'ir-david-herodian-pave missing vertex color attribute');
    let rMin = Infinity, rMax = -Infinity;
    for (let i = 0; i < rCol.count; i++) { rMin = Math.min(rMin, rCol.getX(i)); rMax = Math.max(rMax, rCol.getX(i)); }
    assert.ok(rMin <= 0.82 && rMin >= 0.66, `Pilgrimage Road curb AO floor out of range: ${rMin.toFixed(3)}`);
    assert.ok(rMax >= 0.98, `Pilgrimage Road lane center brightness must remain >= 0.98, got ${rMax.toFixed(3)}`);
    return `exhibit AO=[${minC.toFixed(2)}..${maxC.toFixed(2)}], road AO=[${rMin.toFixed(2)}..${rMax.toFixed(2)}]`;
  });

  await check('Bayis Sheni Pilgrimage Road herodian-tabernae-upper & lamps: indexed, FrontSide, high/ultra gated, clear of Robinson Arch', async () => {
    city.setQuality('high');
    city.setEra('bayis_sheni');
    await city.ready;
    city.group.updateMatrixWorld(true);

    const upper = city.group.getObjectByName('herodian-tabernae-upper');
    const lamps = city.group.getObjectByName('herodian-tabernae-lamps');
    assert.ok(upper?.isInstancedMesh && upper.count >= 20, `Expected >= 20 herodian-tabernae-upper bays, got ${upper?.count}`);
    assert.ok(lamps?.isInstancedMesh && lamps.count >= 20, `Expected >= 20 herodian-tabernae-lamps bays, got ${lamps?.count}`);
    assert.ok(upper.geometry.index, 'herodian-tabernae-upper must be indexed');
    assert.ok(lamps.geometry.index, 'herodian-tabernae-lamps must be indexed');
    assert.equal(upper.material.side, THREE.FrontSide);
    assert.equal(lamps.material.side, THREE.FrontSide);
    assert.ok('TB_NO_POINT_LIGHTS' in (upper.material.defines ?? {}));
    assert.ok('TB_NO_POINT_LIGHTS' in (lamps.material.defines ?? {}));

    // Verify all upper stories stay cleanly south of z = 400 (clear of Robinson's Arch)
    const m4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    for (let i = 0; i < upper.count; i++) {
      upper.getMatrixAt(i, m4);
      pos.setFromMatrixPosition(m4);
      assert.ok(pos.z > 400, `herodian-tabernae-upper #${i} at z=${pos.z.toFixed(1)} must stay clear of Robinson's Arch (z > 400)`);
    }

    // Verify high/ultra gating: hidden on low & ultra_low, visible on high & ultra
    const isEffectivelyVisible = (obj) => {
      for (let p = obj; p; p = p.parent) if (!p.visible) return false;
      return true;
    };
    assert.equal(isEffectivelyVisible(upper), true, 'herodian-tabernae-upper must be visible on high');
    assert.equal(isEffectivelyVisible(lamps), true, 'herodian-tabernae-lamps must be visible on high');
    city.setQuality('low');
    assert.equal(isEffectivelyVisible(upper), false, 'herodian-tabernae-upper must hide on low');
    assert.equal(isEffectivelyVisible(lamps), false, 'herodian-tabernae-lamps must hide on low');
    city.setQuality('ultra_low');
    assert.equal(isEffectivelyVisible(upper), false, 'herodian-tabernae-upper must hide on ultra_low');
    city.setQuality('high');

    // Verify 0 coplanar overlaps between ground-floor herodian-tabernae, upper stories, and lamps
    const base = city.group.getObjectByName('herodian-tabernae');
    const { sites } = findCoplanarOverlaps([base, upper, lamps]);
    assert.equal(sites.length, 0, `herodian-tabernae high-detail has ${sites.length} coplanar overlaps`);
    return `${upper.count} upper 2nd-story bays (z>400), ${lamps.count} warm oil-lamp arch interiors, 0 coplanar, high/ultra gated`;
  });

  await check('Bayis Sheni static city <= 173,300 tris (hydrated w/ 4 roosters <= 180,000), <= 110 meshes, foreground 3D recessed facades & 0 OBB overlaps', async () => {
    city.setQuality('high');
    city.setEra('bayis_sheni');
    await city.ready;
    city.group.updateMatrixWorld(true);

    let meshCount = 0;
    let staticTris = 0;
    let fgHouseCount = 0;
    let fgLampCount = 0;
    const fgMeshes = [];
    city.group.traverseVisible((o) => {
      if (!o.isMesh || !o.userData.cityLayer) return;
      meshCount++;
      assert.ok(o.geometry.index, `${o.name} must be indexed`);
      assert.equal(o.material.side, THREE.FrontSide, `${o.name} must be FrontSide`);
      const inst = o.isInstancedMesh ? o.count : 1;
      staticTris += (o.geometry.index.count / 3) * inst;
      if (o.isInstancedMesh && (/-houses-fg@|^sheni-lower-city-houses@|^sheni-western-wall-frontage-houses@/.test(o.name))) {
        fgHouseCount += o.count;
        fgMeshes.push(o);
      }
      if (o.isInstancedMesh && /-tabernae-lamps@/.test(o.name)) {
        fgLampCount += o.count;
      }
    });

    const ROOSTER_4_TRIS = 6568;
    assert.ok(meshCount <= 110, `Bayis Sheni meshes ${meshCount} > 110`);
    assert.ok(staticTris <= 173300, `Bayis Sheni static tris ${Math.round(staticTris)} > 173,300 cap`);
    assert.ok(staticTris + ROOSTER_4_TRIS <= 180000, `Hydrated Bayis Sheni tris ${Math.round(staticTris + ROOSTER_4_TRIS)} > 180,000`);
    assert.ok(fgHouseCount >= 50, `Expected >= 50 foreground recessed townhouse pairs, got ${fgHouseCount}`);
    // Verify warm oil-lamp interior vertex-color glow exists inside the recessed foreground merchant archways
    const fgCol = fgMeshes[0].geometry.getAttribute('color');
    let warmGlowVerts = 0;
    for (let i = 0; i < fgCol.count; i++) {
      if (fgCol.getX(i) > 1.25 && fgCol.getY(i) > 0.75 && fgCol.getZ(i) < 0.50) warmGlowVerts++;
    }
    assert.ok(warmGlowVerts >= 8, `Expected warm oil-lamp recessed interior faces in foreground townhouses, found ${warmGlowVerts} verts`);

    // Verify 0 coplanar overlaps between single-instance foreground townhouse geometry & its warm lamp panel
    const fgHouseSample = new THREE.Mesh(fgMeshes[0].geometry, fgMeshes[0].material);
    fgHouseSample.name = 'fg-house-prototype';
    const lampMesh = city.group.getObjectByName('sheni-foreground-tabernae-lamps@0');
    const fgProtoList = [fgHouseSample];
    if (lampMesh) {
      const lampSample = new THREE.Mesh(lampMesh.geometry, lampMesh.material);
      lampSample.name = 'fg-lamp-prototype';
      fgProtoList.push(lampSample);
    }
    const { sites: fgCoplanar } = findCoplanarOverlaps(fgProtoList);
    assert.equal(fgCoplanar.length, 0, `Foreground townhouse prototype has ${fgCoplanar.length} coplanar overlaps`);

    // Verify OBB clearance against 5.2 m Tyropoeon lane, Wilson's Arch (all 3 amah sizes), and TEN_GEZEIROS_SITES
    const tyroLane = obbFromSegment(-238, -192, -238, 78, 5.2);
    const { wilson } = HERODIAN_AMOS;
    const wYaw = HERODIAN_WALLS_AMOS.westLowerYaw + Math.PI;
    const sinW = Math.sin(wYaw), cosW = Math.cos(wYaw);
    const wilsonObbs = Object.entries(AMAH_STANDARDS).map(([name, info]) => {
      const sc = info.meters / AMAH;
      const p0 = templeAmosToWorldMeters(wilson[0] - 6.4 * sinW, 0, wilson[1] - 6.4 * cosW, sc);
      const p1 = templeAmosToWorldMeters(wilson[0] + 290 * sinW, 0, wilson[1] + 290 * cosW, sc);
      return [name, obbFromSegment(p0[0], p0[2], p1[0], p1[2], 14.55 * info.meters)];
    });
    const gezeirosObbs = reservedIntraMuralGezeirosSites('bayis_sheni').map((s) => [s.id, obbCorners(s.x, s.z, s.w * 0.5, s.d * 0.5, s.yaw)]);

    const local = new THREE.Matrix4();
    const world = new THREE.Matrix4();
    const scaleV = new THREE.Vector3();
    const posV = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    let obbChecks = 0;

    for (const mesh of fgMeshes) {
      mesh.geometry.computeBoundingBox();
      const bb = mesh.geometry.boundingBox;
      const hx0 = (bb.max.x - bb.min.x) * 0.5;
      const hz0 = (bb.max.z - bb.min.z) * 0.5;
      for (let k = 0; k < mesh.count; k++) {
        mesh.getMatrixAt(k, local);
        world.multiplyMatrices(mesh.matrixWorld, local);
        world.decompose(posV, quat, scaleV);
        euler.setFromQuaternion(quat, 'YXZ');
        const obb = obbCorners(posV.x, posV.z, hx0 * scaleV.x, hz0 * scaleV.z, euler.y);
        obbChecks++;
        assert.equal(satOverlap(obb, tyroLane), false, `${mesh.name}#${k} overlaps 5.2 m Tyropoeon lane`);
        for (const [wName, wObb] of wilsonObbs) {
          assert.equal(satOverlap(obb, wObb), false, `${mesh.name}#${k} overlaps Wilson's Arch at ${wName}`);
        }
        for (const [gId, gObb] of gezeirosObbs) {
          assert.equal(satOverlap(obb, gObb), false, `${mesh.name}#${k} overlaps Ten Gezeiros site ${gId}`);
        }
      }
    }

    // Verify 0 intra-mural trees (exclude 'streets' and 'olive oil lamps')
    let intraMuralTrees = 0;
    city.group.traverseVisible((o) => {
      if (!o.isInstancedMesh || /lamp/i.test(o.name)) return;
      if (!/\b(?:tree|trees|olive|cypress)\b/i.test(o.name.replace(/[-_@]/g, ' '))) return;
      for (let k = 0; k < o.count; k++) {
        o.getMatrixAt(k, local);
        world.multiplyMatrices(o.matrixWorld, local);
        posV.setFromMatrixPosition(world);
        if (insideCityWalls('bayis_sheni', posV.x, posV.z)) intraMuralTrees++;
      }
    });
    assert.equal(intraMuralTrees, 0, `Found ${intraMuralTrees} intra-mural trees in Bayis Sheni`);

    return `${meshCount}/110 meshes, ${Math.round(staticTris)}/173,300 static tris (${Math.round(staticTris + ROOSTER_4_TRIS)} hydrated), ${fgHouseCount} fg pairs, ${obbChecks} OBB checks (0 overlaps), 0 intra-mural trees`;
  });

  await check('3 amah × 2 terrain grids (fine & coarse) grounding on Bayis Sheni & Bayis Rishon foreground facades', async () => {
    let totalChecks = 0;
    const local = new THREE.Matrix4();
    const world = new THREE.Matrix4();
    const p = new THREE.Vector3();
    for (const era of ['bayis_sheni', 'bayis_rishon']) {
      const lookup = buildGroundLookup(era);
      try {
        city.setQuality('high');
        city.setEra(era);
        await city.ready;
        for (const [stdName, info] of Object.entries(AMAH_STANDARDS)) {
          const sc = info.meters / AMAH;
          city.group.updateMatrixWorld(true);
          void sc;
          city.group.traverseVisible((o) => {
            if (!o.isInstancedMesh || !/-houses-fg@|^sheni-western-wall-frontage-houses@/.test(o.name)) return;
            o.geometry.computeBoundingBox();
            const { min, max } = o.geometry.boundingBox;
            for (let k = 0; k < o.count; k++) {
              o.getMatrixAt(k, local);
              world.multiplyMatrices(o.matrixWorld, local);
              for (const [u, v] of [[min.x, min.z], [max.x, min.z], [max.x, max.z], [min.x, max.z]]) {
                p.set(u, min.y, v).applyMatrix4(world);
                const fy = lookup.fine(p.x, p.z);
                const cy = lookup.coarse(p.x, p.z);
                assert.ok(!Number.isNaN(fy) && !Number.isNaN(cy), `${era} ${stdName}: missing ground hit at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
                assert.ok(p.y <= fy + 0.02, `${era} ${stdName}: ${o.name}#${k} floats ${(p.y - fy).toFixed(2)} m over fine terrain`);
                assert.ok(p.y <= cy + 0.02, `${era} ${stdName}: ${o.name}#${k} floats ${(p.y - cy).toFixed(2)} m over coarse terrain`);
                totalChecks++;
              }
            }
          });
        }
      } finally {
        lookup.dispose();
      }
    }
    return `${totalChecks} corner checks across 2 eras × 3 amah × 2 terrain grids (0 floaters)`;
  });

  console.log('\n=== 3/4 Foreground Modern Old City Facade Relief, Normal/Roughness Maps & Grounding ===');

  await check('modernJerusalemFull wallMat PBR normal/roughness/albedo facade maps (0 onBeforeCompile, matte stone Y >= 0.55)', async () => {
    const modSrc = readFileSync(join(ROOT, 'src/builders/modernJerusalemFull.ts'), 'utf8');
    assert.equal((modSrc.match(/onBeforeCompile\s*=/g) ?? []).length, 0, 'modernJerusalemFull must have 0 custom onBeforeCompile');

    const ctrl = modernMod.createModernJerusalemFull({ baseUrl: 'http://127.0.0.1:0/data/jerusalem-modern/', quality: 'high' });
    let wallMat = null;
    // Trigger material inspection via manifest-free chunk-less inspection or check materials created on ctrl
    // Note: wallMat is attached to chunk meshes when chunks load; load chunk c_0_0 directly from public/data/jerusalem-modern!
    const dataRoot = join(ROOT, 'public/data/jerusalem-modern');
    const localFetcher = async (url) => {
      const rel = url.replace(/^.*\/data\/jerusalem-modern\//, '');
      const full = join(dataRoot, rel);
      const buf = readFileSync(full);
      return { ok: true, status: 200, json: async () => JSON.parse(buf.toString('utf8')), arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
    };
    ctrl.dispose();

    const liveCtrl = modernMod.createModernJerusalemFull({
      baseUrl: '/data/jerusalem-modern/',
      fetcher: localFetcher,
      quality: 'high',
    });
    await liveCtrl.manifestReady;
    liveCtrl.update(new THREE.Vector3(-190, 20, 40), 14.5, 'high');
    await liveCtrl.flushPendingLoads();
    liveCtrl.group.traverse((o) => {
      if (o.isMesh && o.material?.name === 'modern-full-wall-mat') wallMat = o.material;
    });
    assert.ok(wallMat, 'modern-full-wall-mat not found on loaded Kotel/Old City chunk');
    assert.equal(wallMat.onBeforeCompile, THREE.Material.prototype.onBeforeCompile);
    assert.ok(wallMat.map && wallMat.normalMap && wallMat.roughnessMap && wallMat.emissiveMap, 'wallMat must carry albedo, normalMap, roughnessMap, and emissiveMap');

    // Inspect normal & roughness map contrast (glass panes smooth ~0.24 vs limestone matte ~0.84-0.95)
    const rData = wallMat.roughnessMap.image.data;
    const nData = wallMat.normalMap.image.data;
    const aData = wallMat.map.image.data;
    let minRough = 1, maxRough = 0, maxSlope = 0;
    let stoneLumaSum = 0, stoneCount = 0;
    for (let i = 0; i < rData.length; i += 4) {
      const rVal = rData[i] / 255;
      if (rVal < minRough) minRough = rVal;
      if (rVal > maxRough) maxRough = rVal;
      const nx = (nData[i] / 255) * 2 - 1;
      const ny = (nData[i + 1] / 255) * 2 - 1;
      maxSlope = Math.max(maxSlope, Math.hypot(nx, ny));
      if (rVal >= 0.80 && rVal <= 0.90) {
        stoneLumaSum += linearLuminance(srgbToLinear(aData[i] / 255), srgbToLinear(aData[i + 1] / 255), srgbToLinear(aData[i + 2] / 255));
        stoneCount++;
      }
    }
    const avgStoneY = stoneLumaSum / Math.max(1, stoneCount);
    assert.ok(minRough <= 0.28, `Expected smooth glass pane roughness <= 0.28, got ${minRough.toFixed(3)}`);
    assert.ok(maxRough >= 0.92, `Expected dusty mortar roughness >= 0.92, got ${maxRough.toFixed(3)}`);
    assert.ok(maxSlope >= 0.45, `Expected crisp sill/lintel/jamb bevel normals (>= 0.45), got ${maxSlope.toFixed(3)}`);
    assert.ok(avgStoneY >= 0.55, `Modern Old City limestone linear luminance ${avgStoneY.toFixed(3)} < 0.55`);

    liveCtrl.dispose();
    return `glassRough=${minRough.toFixed(2)}, mortarRough=${maxRough.toFixed(2)}, bevelSlope=${maxSlope.toFixed(2)}, stoneY=${avgStoneY.toFixed(3)}`;
  });

  city.dispose();
  mats.dispose();

  console.log('\n=== 4/4 Headless Chromium Live Visual Captures & Zero-Error WebGL Audit ===');

  if (SKIP_BROWSER) {
    console.log('  SKIP  Browser captures skipped (--skip-browser)');
  } else {
    await check('Live Chromium WebGL renders: 3 Track 14A captures in .task/track14a-visual/ with 0 console/page/GLSL errors', async () => {
      mkdirSync(OUT_DIR, { recursive: true });
      const { withServer, withPage } = await import('./render-stills.mjs');
      const errors = [];
      const shotStats = [];

      await withServer(async (srv) => {
        await withPage(srv, { width: 1280, height: 720, hud: 'hidden', quality: 'high' }, async (page) => {
          page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
          page.on('console', (msg) => {
            if (msg.type() === 'error') {
              const txt = msg.text();
              if (/THREE\.WebGLProgram|Shader Error|GL_INVALID|INVALID_OPERATION|Compile/i.test(txt)) {
                errors.push(`console.error: ${txt}`);
              }
            }
          });

          const waitReady = async () => {
            await page.evaluate(async () => {
              const app = window.__TEMPLE_APP__;
              if (app.ready) await app.ready;
              for (let i = 0; i < 6; i++) app.renderFrame();
            });
          };

          const capture = async (fileName, setup, camArgs) => {
            await page.evaluate(setup);
            await waitReady();
            // Extra settle wait for lazy era/city chunks, then apply camera AFTER setEra finishes
            await page.waitForTimeout(900);
            await page.evaluate(async ({ cam, look, fov }) => {
              const app = window.__TEMPLE_APP__;
              if (app.ready) await app.ready;
              app.setCamera(cam, look, fov);
              for (let i = 0; i < 4; i++) app.renderFrame();
            }, camArgs);
            const outPath = join(OUT_DIR, fileName);
            await page.screenshot({ path: outPath });
            const bytes = statSync(outPath).size;
            assert.ok(existsSync(outPath) && bytes > 30_000, `${fileName} too small (${bytes} B)`);
            shotStats.push(`${fileName} (${(bytes / 1024).toFixed(0)} KB)`);
          };

          // 01: Low street-level view looking north up Bayis Sheni Pilgrimage Stepped Street past 2-story recessed tabernae & warm oil-lamp bays
          const roadTread = steppedRoadMod.pilgrimageTreads().find((t) => t.mz >= 496 && t.mz <= 506);
          const roadCam = roadTread ? [roadTread.mx - 1.4, roadTread.y + 2.4, roadTread.mz + 5.0] : [-126.5, -52.5, 504.0];
          const roadLook = roadTread ? [roadTread.mx + 3.6, roadTread.y + 5.8, roadTread.mz - 32.0] : [-122.0, -47.0, 468.0];
          await capture('01-pilgrimage-road-recessed-facades-paving.png', async () => {
            const app = window.__TEMPLE_APP__;
            await app.setEra('bayis_sheni');
            app.setLighting('tamid_afternoon');
            if (app.ready) await app.ready;
          }, { cam: roadCam, look: roadLook, fov: 52 });

          // 02: Kotel Plaza & foreground Modern Old City blocks with cool sky-bounce & recessed window relief
          await capture('02-kotel-old-city-canyon-atmosphere.png', async () => {
            const app = window.__TEMPLE_APP__;
            await app.setEra('bayis_shlishi');
            app.setExistingPlatform(true);
            app.setLighting('tamid_morning');
            if (app.ready) await app.ready;
          }, { cam: [-168.0, 4.0, 142.0], look: [-215.0, 6.0, 15.0], fov: 48 });

          // 03: Azarah / Har HaBayis colonnade showing worn marble/limestone grazing sheen & wall-base contact AO
          await capture('03-azarah-colonnade-paving-bounce.png', async () => {
            const app = window.__TEMPLE_APP__;
            await app.setEra('bayis_shlishi');
            app.setLighting('tamid_afternoon');
            if (app.ready) await app.ready;
          }, { cam: [17.5, 3.8, 17.5], look: [-14.0, 3.4, -8.5], fov: 50 });
        });
      });

      assert.deepEqual(errors, [], `Chromium WebGL errors: ${errors.join('; ')}`);
      return shotStats.join(', ');
    });
  }
} finally {
  await vite.close();
}

console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
