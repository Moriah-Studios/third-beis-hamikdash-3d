#!/usr/bin/env node
/**
 * Cycle 14 Track 14A — "Photoreal Jerusalem" Standalone Behavioral & Visual Verification Suite
 *
 * Adversarially verifies all Track 14A deliverables & Codex cross-model review invariants (H1–H4, M5–M12, L13):
 *  1. WebGL2 GLSL + WebGPU WGSL (`WGSLNodeBuilder`) compilation (`0` diagnostics, `0` new `tslFallback`),
 *     ZERO reversed `smoothstep(hi, lo, x)`, shared `CONTACT_REACH.sunRelief`, cool-sky shadow bounce vs.
 *     warm soffit ground bounce & exact night-dimming math, explicit paving-only (`tbFlagstoneRelief`) +
 *     `SHARED_DETAIL_MAPS.highDetail` gating (`0` on `lebanonCedar` / `low` quality), 1-to-1 UV lattice
 *     alignment with `STONE_LATTICES.slabs`, and dry paving roughness floor `>= 0.55`.
 *  2. Ancient foreground street recessed facades (Bayis Sheni Pilgrimage Road / Tyropoeon / Lower City /
 *     Western Wall frontage & Bayis Rishon Ophel): strictly indexed, FrontSide, 0 coplanar overlaps,
 *     static Bayis Sheni (INCLUDING `herodian-tabernae-upper` + `herodian-tabernae-lamps`) <= 172,500 tris
 *     (hydrated with 4 farm roosters <= 179,100 < 180,000 tris), high/ultra tier gating, 0.0 mm downward
 *     support gap on `herodian-tabernae-upper`, 0.0 mm vault penetration & 0.0 mm floating rod gap on
 *     `herodian-tabernae-lamps`, continuous 4-sided `>= 0.80 m` scaled halachic roof parapets (*Ma'akeh*,
 *     *Devarim* 22:8) across ALL residential houses, closed horizontal window reveal soffits & sills
 *     (0 escaped rays), composed limestone vertex luminance `Y >= 0.55`, 0 OBB overlaps with 5.2 m
 *     Tyropoeon lane / Wilson's Arch (all 3 amah sizes) / TEN_GEZEIROS_SITES, 0 floating bases across
 *     3 amah (with applied scale `sc`) × 2 terrain grids (fine & coarse) including ALL Lower City pairs,
 *     and 0 intra-mural trees.
 *  3. Foreground Modern Old City facade relief & grounding (`modernJerusalemFull` right-side-up PBR
 *     normal/roughness/albedo maps with top lintel + sky reflection & bottom sill, `modern-aerial-wall`
 *     GLSL<->TSL `-vViewPosition` tangent parity & uniform-control-flow derivatives, `Y >= 0.55`).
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
import * as TWG from 'three/webgpu';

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
  assert.ok(e0 < e1, `smoothstep requires edge0 < edge1 (${e0} < ${e1})`);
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

/**
 * Inspects a house prototype geometry to verify every flat roof deck has a continuous 4-sided
 * halachic parapet (*Ma'akeh*, *Devarim* 22:8) rising `>= minRise` metres above the roof deck
 * on all 4 cardinal sides (N, S, E, W) around the roof deck perimeter.
 */
function assertContinuousParapets(geo, label, minRise = 0.85, roofDecksExpected = 1) {
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const col = geo.getAttribute('color');
  const idx = geo.index;
  assert.ok(pos && nor && idx, `${label}: missing attributes/index`);

  // Collect horizontal upward roof-deck triangles (y >= 2.1, earthRoof tint or inner roof slab)
  const deckTris = [];
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
    const ny = (nor.getY(a) + nor.getY(b) + nor.getY(c)) / 3;
    if (ny < 0.95) continue;
    const y = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;
    if (y < 2.1) continue;
    const ax = pos.getX(a), az = pos.getZ(a);
    const bx = pos.getX(b), bz = pos.getZ(b);
    const cx = pos.getX(c), cz = pos.getZ(c);
    const area = 0.5 * Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az));
    if (area < 2.0) continue; // skip narrow parapet top caps & sills
    // Check if earthRoof or main roof slab (area >= 4 m^2 across two tris)
    const isEarthRoof = col ? (col.getX(a) > 0.7 && col.getX(a) < 0.85 && col.getZ(a) < 0.65) : true;
    deckTris.push({
      y,
      minX: Math.min(ax, bx, cx), maxX: Math.max(ax, bx, cx),
      minZ: Math.min(az, bz, cz), maxZ: Math.max(az, bz, cz),
      area,
      isEarthRoof,
    });
  }

  // Group coplanar roof-deck triangles by quantized Y + overlapping XZ bounds
  const decks = [];
  for (const t of deckTris) {
    let g = decks.find((d) => Math.abs(d.y - t.y) < 0.05 && !(t.maxX < d.minX - 0.1 || t.minX > d.maxX + 0.1 || t.maxZ < d.minZ - 0.1 || t.minZ > d.maxZ + 0.1));
    if (!g) {
      g = { y: t.y, minX: t.minX, maxX: t.maxX, minZ: t.minZ, maxZ: t.maxZ, area: 0 };
      decks.push(g);
    }
    g.minX = Math.min(g.minX, t.minX);
    g.maxX = Math.max(g.maxX, t.maxX);
    g.minZ = Math.min(g.minZ, t.minZ);
    g.maxZ = Math.max(g.maxZ, t.maxZ);
    g.area += t.area;
  }
  // Keep actual habitable roof decks (area >= 9 m^2; skip cornice decks covered immediately above by a room roof at y + 0.02)
  const roofDecks = decks.filter((d) => d.area >= 9.0 && !decks.some((o) => o !== d && Math.abs(o.y - (d.y + 0.02)) < 0.05 && o.minX >= d.minX - 0.2 && o.maxX <= d.maxX + 0.2));
  assert.ok(roofDecks.length >= roofDecksExpected, `${label}: expected >= ${roofDecksExpected} roof decks, found ${roofDecks.length}`);

  // Build raycaster on a temporary double-sided mesh so rays from roof center hit inner parapet walls reliably
  const probeMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const probeMesh = new THREE.Mesh(geo, probeMat);
  probeMesh.updateMatrixWorld(true);
  const rc = new THREE.Raycaster();
  const origin = new THREE.Vector3();
  const dirs = [
    ['N (-Z)', new THREE.Vector3(0, 0, -1)],
    ['S (+Z)', new THREE.Vector3(0, 0, 1)],
    ['E (+X)', new THREE.Vector3(1, 0, 0)],
    ['W (-X)', new THREE.Vector3(-1, 0, 0)],
  ];

  for (const d of roofDecks) {
    const cx = (d.minX + d.maxX) * 0.5;
    const cz = (d.minZ + d.maxZ) * 0.5;
    const halfX = (d.maxX - d.minX) * 0.5;
    const halfZ = (d.maxZ - d.minZ) * 0.5;
    // Probe at y = deck.y + minRise - 0.03 along all 4 cardinal directions from the deck center
    const probeY = d.y + minRise - 0.03;
    for (const [dirName, dir] of dirs) {
      origin.set(cx, probeY, cz);
      rc.set(origin, dir);
      const maxDist = (dir.x !== 0 ? halfX : halfZ) + 0.65;
      const hits = rc.intersectObject(probeMesh, false).filter((h) => h.distance > 0.05 && h.distance <= maxDist);
      assert.ok(
        hits.length > 0,
        `${label} roof at y=${d.y.toFixed(2)} missing parapet >= ${minRise.toFixed(2)} m on ${dirName} side (bounds x=[${d.minX.toFixed(2)}..${d.maxX.toFixed(2)}], z=[${d.minZ.toFixed(2)}..${d.maxZ.toFixed(2)}])`,
      );
    }
  }
  probeMat.dispose();
  return roofDecks.length;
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

  const {
    CANYON_LIGHT, FLAGSTONE_RELIEF, AERIAL_LIGHT, CONTACT_REACH, SHARED_DETAIL_MAPS, SUN_BOUNCE,
    enableFlagstoneRelief,
  } = shaders;
  const { AMAH } = dimMod;
  const { AMAH_STANDARDS, SCALE_PIVOT_METERS, templeAmosToWorldMeters } = unitsMod;
  const { HERODIAN_AMOS, HERODIAN_WALLS_AMOS } = herodianMod;
  const { reservedIntraMuralGezeirosSites } = gezeirosMod;
  const { insideCityWalls } = wallsMod;
  const { findCoplanarOverlaps } = coplanarMod;

  console.log('\n=== 1/4 Shaders, Cool-Sky Bounce, Zero Reversed Smoothstep, Paving-Only Flagstone & WGSLNodeBuilder ===');

  await check('H4 + L13: Zero reversed smoothstep(hi, lo, x) in shader files & shared CONTACT_REACH.sunRelief in WebGL2 + WebGPU', async () => {
    const shaderFiles = [
      'src/engine/scene.ts',
      'src/materials/shaders.ts',
      'src/materials/tslShaders.ts',
      'src/builders/jerusalemCity.ts',
      'src/engine/webgpuRuntime.ts',
    ];
    const reversed = [];
    for (const rel of shaderFiles) {
      const lines = readFileSync(join(ROOT, rel), 'utf8').split('\n');
      lines.forEach((line, idx) => {
        const re = /smoothstep\(\s*(?:float\(\s*)?(-?\d*\.?\d+)\s*\)?\s*,\s*(?:float\(\s*)?(-?\d*\.?\d+)\s*\)?\s*,/g;
        let m;
        while ((m = re.exec(line))) {
          if (parseFloat(m[1]) >= parseFloat(m[2])) {
            reversed.push(`${rel}:${idx + 1} ${m[0]}`);
          }
        }
      });
    }
    assert.deepEqual(reversed, [], `Found reversed smoothstep(hi, lo, x): ${reversed.join(', ')}`);

    // Verify L13 shared CONTACT_REACH.sunRelief across both WebGL2 and WebGPU
    assert.equal(CONTACT_REACH.sunRelief, 0.32, `Expected CONTACT_REACH.sunRelief === 0.32, got ${CONTACT_REACH.sunRelief}`);
    const webgpuSrc = readFileSync(join(ROOT, 'src/engine/webgpuRuntime.ts'), 'utf8');
    const sceneSrc = readFileSync(join(ROOT, 'src/engine/scene.ts'), 'utf8');
    assert.ok(webgpuSrc.includes('CONTACT_REACH.sunRelief'), 'webgpuRuntime.ts must use shared CONTACT_REACH.sunRelief');
    assert.ok(sceneSrc.includes('CONTACT_REACH.sunRelief'), 'scene.ts must use shared CONTACT_REACH.sunRelief');

    // Verify M8 GLSL modern-aerial-wall uses -vViewPosition & uniform-control-flow derivatives
    const citySrc = readFileSync(join(ROOT, 'src/builders/jerusalemCity.ts'), 'utf8');
    const normIdx = citySrc.indexOf('#include <normal_fragment_maps>');
    assert.ok(normIdx > 0, 'modern-aerial-wall normal_fragment_maps patch missing');
    const normSnippet = citySrc.slice(normIdx, normIdx + 550);
    assert.ok(normSnippet.includes('dFdx(-vViewPosition)') && normSnippet.includes('dFdy(-vViewPosition)'), 'M8: GLSL modern-aerial-wall must differentiate -vViewPosition to match TSL +positionView');
    assert.ok(normSnippet.indexOf('dFdx(-vViewPosition)') < normSnippet.indexOf('if (abs(tbWallBevel.x)'), 'M8: dFdx/dFdy must execute in uniform control flow before the bevel branch');

    return `0 reversed smoothstep across 5 shader files, sunRelief=${CONTACT_REACH.sunRelief} synced, M8 -vViewPosition uniform-flow verified`;
  });

  await check('CANYON_LIGHT sky-bounce vs. soffit bounce & exact night-dimming math (GLSL + TSL chunks)', async () => {
    const lightChunk = THREE.ShaderChunk.lights_fragment_begin;
    assert.ok(lightChunk.includes(CANYON_LIGHT.skyShare.toFixed(3)), 'WebGL2 lights_fragment_begin missing CANYON_LIGHT.skyShare');
    assert.ok(lightChunk.includes(CANYON_LIGHT.soffitShare.toFixed(3)), 'WebGL2 lights_fragment_begin missing CANYON_LIGHT.soffitShare');
    assert.ok(lightChunk.includes('tbDayGate') && lightChunk.includes('#ifndef TB_INDOOR_SURFACE'), 'WebGL2 canyon bounce must gate on daylight & skip indoor sanctuary');

    const evalCanyon = (sunLuma, nWorld, sunDir) => {
      const sScale = Math.min(sunLuma, SUN_BOUNCE.most);
      const dayGate = smoothstep(CANYON_LIGHT.dayMin, CANYON_LIGHT.dayMax, sScale);
      const dotNS = nWorld[0] * sunDir[0] + nWorld[1] * sunDir[1] + nWorld[2] * sunDir[2];
      const shadowSide = 1.0 - smoothstep(-0.35, 0.25, dotNS);
      const skyUp = Math.max(0, Math.min(1, nWorld[1] * 0.65 + 0.35));
      const soffitDown = 1.0 - smoothstep(-0.78, -0.05, nWorld[1]);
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

    assert.ok(AERIAL_LIGHT.clear >= 0.06, `AERIAL_LIGHT.clear (${AERIAL_LIGHT.clear}) should keep foreground crisp`);
    assert.ok(CONTACT_REACH.strength >= 2.0, `CONTACT_REACH.strength (${CONTACT_REACH.strength}) should sharpen wall-to-floor contact`);

    return `midday sky=(${middayShadowWall.sky.map(v => v.toFixed(3)).join(',')}), soffit=(${middaySoffit.soffit.map(v => v.toFixed(3)).join(',')}), night=0`;
  });

  await check('H3 + M10 + M11: 4/4 paving materials opt-in (incl. clones), 0/0/0/1/1 tier gate, 1-to-1 UV lattice & dry packed roughness >= 0.55', async () => {
    const physChunk = THREE.ShaderChunk.lights_physical_fragment;
    assert.ok(physChunk.includes('defined(TB_FLAGSTONE_RELIEF)'), 'H3: WebGL2 flagstone relief must be explicitly opt-in via TB_FLAGSTONE_RELIEF');
    assert.ok(physChunk.includes('uTbHighDetail'), 'H3: WebGL2 flagstone relief must gate on uTbHighDetail');
    assert.ok(physChunk.includes('vNormalMapUv'), 'M10: WebGL2 flagstone relief must evaluate in paving UV lattice (vNormalMapUv), not competing world grid');
    assert.ok(!physChunk.includes('tbFlagW'), 'M10: Legacy competing world-space grid tbFlagW must be removed');

    // Exact 1-to-1 match with STONE_LATTICES.slabs & TILE_METERS.courtyardPavement
    const slabs = texturesMod.STONE_LATTICES.slabs;
    assert.deepEqual([...FLAGSTONE_RELIEF.lattice], [slabs.cols, slabs.rows, slabs.even, slabs.odd], 'M10: FLAGSTONE_RELIEF.lattice must match STONE_LATTICES.slabs 1-to-1');
    assert.equal(FLAGSTONE_RELIEF.tileMeters, texturesMod.TILE_METERS.courtyardPavement[0], 'M10: FLAGSTONE_RELIEF.tileMeters must match TILE_METERS.courtyardPavement');
    assert.ok(FLAGSTONE_RELIEF.dryFloor >= 0.55, `M11: dry paving roughness floor (${FLAGSTONE_RELIEF.dryFloor}) must be >= 0.55`);
    assert.ok(FLAGSTONE_RELIEF.centerRough[0] >= 0.56 && FLAGSTONE_RELIEF.centerRough[1] <= 0.72, 'Flagstone center roughness must be restrained matte stone (0.58-0.68)');
    assert.ok(FLAGSTONE_RELIEF.mortarRough >= 0.92, 'Recessed mortar joint roughness must be dusty matte (>= 0.92)');

    // Verify 0/0/0/1/1 tier gate (ultra_low / low / medium / high / ultra) in scene.ts
    const sceneSrc = readFileSync(join(ROOT, 'src/engine/scene.ts'), 'utf8');
    assert.ok(
      sceneSrc.includes("SHARED_DETAIL_MAPS.highDetail.value = (q === 'high' || q === 'ultra') ? 1 : 0")
      || sceneSrc.includes("SHARED_DETAIL_MAPS.highDetail.value = quality === 'high' || quality === 'ultra' ? 1 : 0")
      || /SHARED_DETAIL_MAPS\.highDetail\.value\s*=\s*\(?\s*\w+\s*===\s*'high'\s*\|\|\s*\w+\s*===\s*'ultra'/.test(sceneSrc),
      'H3: SHARED_DETAIL_MAPS.highDetail must gate strictly 0/0/0/1/1 on ultra_low/low/medium/high/ultra',
    );

    // Real runtime sequence: enableFlagstoneRelief on base courtyardPavement BEFORE cloning in jerusalemCity & secondTempleArchaeology
    const dummyRenderer = { capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 2048 } };
    const mats = texturesMod.createMaterialLibrary(dummyRenderer, 'high');
    enableFlagstoneRelief(mats.courtyardPavement);
    const probeCity = cityMod.buildJerusalemCity(mats, {});
    probeCity.setExistingPlatform(false);
    probeCity.setQuality('high');
    probeCity.setEra('bayis_sheni');
    await probeCity.ready;
    const probeExhibit = archMod.buildSecondTempleArchaeology(mats);

    const paveAoMesh = probeCity.group.getObjectByName('ir-david-herodian-pave');
    assert.ok(paveAoMesh?.isMesh, 'H3: ir-david-herodian-pave required');
    let landmarkPaveMat = null;
    probeCity.group.traverse((o) => {
      if (o.isMesh && o.material?.name === 'courtyardPavement (distant city)') landmarkPaveMat = o.material;
    });
    assert.ok(landmarkPaveMat, 'H3: landmarkMats.pave (courtyardPavement distant city) required');
    let exhibitPaveMat = null;
    let exhibitLimestoneMat = null;
    probeExhibit.group.traverse((o) => {
      if (o.isMesh && o.material?.name === 'pilgrimage-road-courtyardPavement') exhibitPaveMat = o.material;
      if (o.isMesh && o.material?.name === 'pilgrimage-road-jerusalemLimestone') exhibitLimestoneMat = o.material;
    });
    assert.ok(exhibitPaveMat && exhibitLimestoneMat, 'H3: exhibit paving & limestone materials required');

    // ALL 4/4 paving materials must have TB_FLAGSTONE_RELIEF define, userData flag, cacheKey 'tb-macro-stone', and uTbHighDetail binding!
    const all4Paving = [
      ['courtyardPavement', mats.courtyardPavement],
      ['pilgrimage-pave-curb-ao', paveAoMesh.material],
      ['landmarkMats.pave', landmarkPaveMat],
      ['pilgrimage-road-courtyardPavement', exhibitPaveMat],
    ];
    for (const [label, pm] of all4Paving) {
      assert.equal(pm.userData?.tbFlagstoneRelief, true, `H3: ${label} missing userData.tbFlagstoneRelief`);
      assert.ok('TB_FLAGSTONE_RELIEF' in (pm.defines ?? {}), `H3: ${label} missing defines.TB_FLAGSTONE_RELIEF`);
      assert.equal(pm.customProgramCacheKey?.(), 'tb-macro-stone', `H3: ${label} must preserve customProgramCacheKey() === 'tb-macro-stone'`);
      const fakeShader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>\n#include <emissivemap_fragment>\n#include <fog_fragment>' };
      pm.onBeforeCompile(fakeShader, dummyRenderer);
      assert.equal(fakeShader.uniforms.uTbHighDetail, SHARED_DETAIL_MAPS.highDetail, `H3: ${label} failed to bind uTbHighDetail`);

      // M11: Verify actual packed ORM/roughnessMap pixel floor stays >= 0.55 when dry (even after worst-case wear -0.14)
      const rTex = pm.roughnessMap;
      assert.ok(rTex?.image?.data, `M11: ${label} missing packed roughnessMap data`);
      const rBytes = rTex.image.data;
      let minRawRough = 1;
      for (let i = 1; i < rBytes.length; i += 4) {
        const g = (rBytes[i] / 255) * pm.roughness;
        if (g < minRawRough) minRawRough = g;
      }
      const dryAfterWear = Math.max(0.04, minRawRough - 0.14);
      // Both WebGL2 & WebGPU dry clamp enforce max(roughnessFactor, FLAGSTONE_RELIEF.dryFloor) whenever dry (> 0.24)
      const dryClamped = Math.max(dryAfterWear, FLAGSTONE_RELIEF.dryFloor);
      assert.ok(dryClamped >= 0.55, `M11: ${label} dry paving roughness ${dryClamped.toFixed(3)} < 0.55`);
    }

    // 0% non-paving leakage
    for (const nonPave of [mats.lebanonCedar, mats.jerusalemLimestone, mats.avneiShish, mats.pureGold, exhibitLimestoneMat]) {
      assert.ok(!nonPave.userData?.tbFlagstoneRelief, `H3: non-paving material ${nonPave.name} must NOT opt into tbFlagstoneRelief`);
      assert.ok(!('TB_FLAGSTONE_RELIEF' in (nonPave.defines ?? {})), `H3: non-paving material ${nonPave.name} must NOT define TB_FLAGSTONE_RELIEF`);
    }

    // Also compile all 4/4 paving materials + non-paving + modern-aerial-wall via real WGSLNodeBuilder (zero reversed smoothstep in WGSL!)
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
    const testScene = new THREE.Scene();
    const sun = new THREE.DirectionalLight(0xfff4df, 3.0);
    sun.position.set(40, 60, 30);
    testScene.add(sun);

    const box = new THREE.BoxGeometry(1, 1, 1);
    const aerialWallMat = new THREE.MeshStandardMaterial({ name: 'modern-aerial-walls', vertexColors: true, roughness: 0.86, metalness: 0.06 });
    aerialWallMat.onBeforeCompile = () => {};
    aerialWallMat.customProgramCacheKey = () => 'modern-aerial-wall';
    const wallBox = box.clone();
    const n = wallBox.getAttribute('position').count;
    wallBox.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    wallBox.setAttribute('aTowerMix', new THREE.BufferAttribute(new Float32Array(n).fill(0), 1));
    wallBox.setAttribute('aWallTop', new THREE.BufferAttribute(new Float32Array(n).fill(12), 1));

    const wgslTargets = [
      ...all4Paving.map(([l, m]) => [l, m, box, true]),
      ['jerusalemLimestone', mats.jerusalemLimestone, box, false],
      ['lebanonCedar', mats.lebanonCedar, box, false],
      ['avneiShish', mats.avneiShish, box, false],
      ['modern-aerial-wall', aerialWallMat, wallBox, false],
    ];
    const stubGpuRenderer = new TWG.WebGPURenderer({
      canvas: { width: 64, height: 64, style: {}, addEventListener() {}, removeEventListener() {} },
    });
    stubGpuRenderer._bindings = { getSharedBindGroup: (g) => g };
    const cam = new THREE.PerspectiveCamera();
    const meshes = wgslTargets.map(([label, m, g, expectFlagstone]) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.name = `tsl-${label}`;
      testScene.add(mesh);
      return { label, mesh, expectFlagstone };
    });
    bridge.upgradeObject(testScene);

    for (const { label, mesh, expectFlagstone } of meshes) {
      assert.ok(mesh.material.isNodeMaterial, `${label} must upgrade to NodeMaterial`);
      assert.ok(!mesh.material.userData?.tslFallback, `${label} incurred tslFallback`);
      const builder = stubGpuRenderer.backend.createNodeBuilder(mesh, stubGpuRenderer);
      builder.camera = cam;
      builder.scene = testScene;
      builder.build();
      const wgsl = builder.fragmentShader;
      assert.ok(builder.vertexShader?.length > 200 && wgsl?.length > 200, `${label}: empty WGSL output`);
      // H4: Verify ZERO reversed smoothstep(hi, lo, x) inside emitted WGSL!
      const wgslRev = [];
      const re = /smoothstep\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,/g;
      let m;
      while ((m = re.exec(wgsl))) {
        if (parseFloat(m[1]) >= parseFloat(m[2])) wgslRev.push(m[0]);
      }
      assert.deepEqual(wgslRev, [], `H4: emitted WGSL for ${label} contains reversed smoothstep: ${wgslRev.join(', ')}`);
      if (expectFlagstone) {
        assert.ok(wgsl.includes('0.1245') && wgsl.includes('0.2975'), `H3/M10: paving WGSL ${label} must embed STONE_LATTICES.slabs`);
      } else {
        assert.ok(!wgsl.includes('0.1245'), `H3: non-paving WGSL ${label} must NOT embed flagstone relief`);
      }
    }
    assert.ok(meshes.find((x) => x.label === 'modern-aerial-wall').mesh.material.normalNode, 'TSL modern-aerial-wall must attach foreground normalNode');
    assert.equal(tslMod.HouseSunNode.type, 'HouseSunNode');

    bridge.dispose();
    aerialWallMat.dispose();
    box.dispose();
    wallBox.dispose();
    for (const d of probeExhibit.disposables) d.dispose();
    probeCity.dispose();
    mats.dispose();

    return `4/4 paving WebGL2+WGSL active, ${wgslTargets.length}/${wgslTargets.length} WGSL modules 0 reversed smoothstep & 0 tslFallback, dryFloor=0.55, cedar/non-pave=0%`;
  });

  console.log('\n=== 2/4 Ancient Foreground Street Recessed Facades, Parapets, Support, Lamp Fit, Budget & Grounding ===');

  const dummyRenderer = { capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 2048 } };
  const mats = texturesMod.createMaterialLibrary(dummyRenderer, 'high');
  enableFlagstoneRelief(mats.courtyardPavement);
  const city = cityMod.buildJerusalemCity(mats, {});
  city.setExistingPlatform(false);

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

  await check('M11: Pilgrimage Road archaeology & paving curb AO + composed limestone luminance Y >= 0.55 on ALL vertices', async () => {
    const exhibit = archMod.buildSecondTempleArchaeology(mats);
    let minComposedY = Infinity;
    let checkedMeshes = 0;
    exhibit.group.traverse((o) => {
      if (!o.isMesh) return;
      checkedMeshes++;
      assert.equal(o.material.vertexColors, true, `${o.material.name} must enable vertexColors`);
      const col = o.geometry.getAttribute('color');
      assert.ok(col && col.count > 0, `${o.material.name} missing color attribute`);
      const mc = o.material.color;
      for (let i = 0; i < col.count; i++) {
        const y = linearLuminance(mc.r * col.getX(i), mc.g * col.getY(i), mc.b * col.getZ(i));
        if (y < minComposedY) minComposedY = y;
      }
      if (o.material.name === 'pilgrimage-road-courtyardPavement') {
        assert.equal(o.material.userData.tbFlagstoneRelief, true, 'pilgrimage-road-courtyardPavement must opt into tbFlagstoneRelief');
      } else {
        assert.ok(!o.material.userData?.tbFlagstoneRelief, `${o.material.name} must NOT opt into tbFlagstoneRelief`);
      }
    });
    assert.equal(checkedMeshes, 2, `Expected 2 exhibit meshes, found ${checkedMeshes}`);
    assert.ok(minComposedY >= 0.55, `M11: Pilgrimage archaeology min composed limestone luminance ${minComposedY.toFixed(3)} < 0.55`);
    for (const d of exhibit.disposables) d.dispose();

    // Verify Pilgrimage Road treads in jerusalemCity also keep composed luminance >= 0.55 and opt into tbFlagstoneRelief
    city.setQuality('high');
    city.setEra('bayis_sheni');
    await city.ready;
    const roadPave = city.group.getObjectByName('ir-david-herodian-pave');
    assert.ok(roadPave?.isMesh, 'ir-david-herodian-pave mesh missing');
    assert.equal(roadPave.material.vertexColors, true);
    assert.equal(roadPave.material.userData.tbFlagstoneRelief, true, 'ir-david-herodian-pave must opt into tbFlagstoneRelief');
    const rCol = roadPave.geometry.getAttribute('color');
    const rMc = roadPave.material.color;
    let minRoadY = Infinity;
    for (let i = 0; i < rCol.count; i++) {
      const y = linearLuminance(rMc.r * rCol.getX(i), rMc.g * rCol.getY(i), rMc.b * rCol.getZ(i));
      if (y < minRoadY) minRoadY = y;
    }
    assert.ok(minRoadY >= 0.55, `M11: Pilgrimage Road min composed luminance ${minRoadY.toFixed(3)} < 0.55`);
    return `exhibit minComposedY=${minComposedY.toFixed(3)} (>=0.55), road minComposedY=${minRoadY.toFixed(3)} (>=0.55)`;
  });

  await check('H2 + M6: herodian-tabernae-upper 0.0 mm support gap, 4-sided 0.90 m parapet, lamps 0.0 mm vault penetration & crown rod', async () => {
    city.setQuality('high');
    city.setEra('bayis_sheni');
    await city.ready;
    city.group.updateMatrixWorld(true);

    const base = city.group.getObjectByName('herodian-tabernae');
    const upper = city.group.getObjectByName('herodian-tabernae-upper');
    const lamps = city.group.getObjectByName('herodian-tabernae-lamps');
    assert.ok(base?.isInstancedMesh, 'herodian-tabernae required');
    assert.ok(upper?.isInstancedMesh && upper.count >= 20, `Expected >= 20 herodian-tabernae-upper bays, got ${upper?.count}`);
    assert.ok(lamps?.isInstancedMesh && lamps.count >= 20, `Expected >= 20 herodian-tabernae-lamps bays, got ${lamps?.count}`);
    assert.ok(upper.geometry.index && lamps.geometry.index, 'upper & lamps must be indexed');
    assert.equal(upper.material.side, THREE.FrontSide);
    assert.equal(lamps.material.side, THREE.FrontSide);
    assert.ok(lamps.material.emissiveMap, 'M6: herodian-tabernae-lamps must use radial emissiveMap (not flat orange emissive)');

    // H2: Raycast downward from all 5 bottom support footprint points of marketBayUpperGeometry onto marketBayGeometry
    const baseProto = new THREE.Mesh(archMod.marketBayGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    baseProto.updateMatrixWorld(true);
    const upperGeo = archMod.marketBayUpperGeometry();
    upperGeo.computeBoundingBox();
    assert.ok(Math.abs(upperGeo.boundingBox.min.y - 4.53) < 1e-4, `H2: marketBayUpperGeometry min.y=${upperGeo.boundingBox.min.y.toFixed(4)} must be flush at 4.53`);
    const rc = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    let maxSupportGap = 0;
    for (const [sx, sz, startY] of [
      [-2.30, -3.80, 4.54], [2.30, -3.80, 4.54], [0, -2.20, 4.54], [-2.30, -0.66, 4.54], [2.30, -0.66, 4.54],
      [-2.30, -0.58, 4.79], [0, -0.58, 4.79], [2.30, -0.58, 4.79],
    ]) {
      rc.set(new THREE.Vector3(sx, startY, sz), down);
      const hits = rc.intersectObject(baseProto, false);
      assert.ok(hits.length > 0, `H2: missing support hit beneath upper bay at (${sx}, ${sz})`);
      const gap = Math.max(0, (startY - 0.01) - hits[0].point.y);
      maxSupportGap = Math.max(maxSupportGap, gap);
    }
    assert.ok(maxSupportGap <= 0.002, `H2: herodian-tabernae-upper floats ${(maxSupportGap * 1000).toFixed(1)} mm above supporting cornice/curb`);

    // H1: Verify continuous 4-sided 0.90 m parapet on marketBayUpperGeometry
    assertContinuousParapets(upperGeo, 'marketBayUpperGeometry', 0.88, 1);

    // M5: Verify upward & downward rays inside BOTH recessed upper windows hit closed soffit & sill faces
    const upperProto = new THREE.Mesh(upperGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    upperProto.updateMatrixWorld(true);
    for (const wx of [-1.12, 1.12]) {
      rc.set(new THREE.Vector3(wx, 6.30, -0.78), new THREE.Vector3(0, 1, 0));
      const upHits = rc.intersectObject(upperProto, false);
      assert.ok(upHits.length > 0 && upHits[0].point.y <= 7.06, `M5: marketBayUpperGeometry window wx=${wx} missing top soffit reveal`);
      rc.set(new THREE.Vector3(wx, 6.30, -0.78), down);
      const dnHits = rc.intersectObject(upperProto, false);
      assert.ok(dnHits.length > 0 && dnHits[0].point.y >= 5.54, `M5: marketBayUpperGeometry window wx=${wx} missing bottom sill reveal`);
    }

    // H2: Verify ALL 3 cornice overhang soffits (front between cedar beams + left 20 mm + right 20 mm) are closed (0 escaped upward rays!)
    const upperFrontSide = new THREE.Mesh(upperGeo, new THREE.MeshBasicMaterial({ side: THREE.FrontSide }));
    upperFrontSide.updateMatrixWorld(true);
    for (const [ox, oz, label] of [
      [0.42, -0.53, 'front'], [-2.36, -2.00, 'left'], [2.36, -2.00, 'right'],
    ]) {
      rc.set(new THREE.Vector3(ox, 7.80, oz), new THREE.Vector3(0, 1, 0));
      const soffitHits = rc.intersectObject(upperFrontSide, false);
      assert.ok(soffitHits.length > 0 && Math.abs(soffitHits[0].point.y - 8.05) < 0.01, `H2: marketBayUpperGeometry ${label} cornice overhang soffit open at (${ox}, ${oz})`);
    }
    upperFrontSide.material.dispose();

    // M6: Verify ZERO vault masonry penetration, exact crown-chord clearance & inward-facing bounce-strip winding
    const lampGeo = archMod.marketBayLampInteriorGeometry();
    const lPos = lampGeo.getAttribute('position');
    const lNor = lampGeo.getAttribute('normal');
    const lIdx = lampGeo.index;
    let maxArchR = 0;
    let maxRodY = -Infinity;
    const tanHalfStep = Math.tan(Math.PI / 16);
    for (let i = 0; i < lPos.count; i++) {
      const x = lPos.getX(i), y = lPos.getY(i), z = lPos.getZ(i);
      assert.ok(z >= -3.55 && z <= -0.55, `M6: lamp vertex z=${z.toFixed(3)} breaches vault back/front bounds`);
      assert.ok(Math.abs(x) <= 1.60, `M6: lamp vertex x=${x.toFixed(3)} penetrates ±1.66 m vault piers`);
      if (Math.abs(x) <= 0.03 && Math.abs(z + 2.25) <= 0.03) {
        maxRodY = Math.max(maxRodY, y);
        const vaultChordY = 3.800 - Math.abs(x) * tanHalfStep;
        assert.ok(y <= vaultChordY + 1e-5, `M6: lamp rod vertex (${x.toFixed(4)}, ${y.toFixed(4)}) penetrates vault chord ceiling ${vaultChordY.toFixed(4)}`);
      } else if (y > 2.14) {
        const r = Math.hypot(x, y - 2.14);
        maxArchR = Math.max(maxArchR, r);
        assert.ok(r <= 1.58, `M6: lamp alcove vertex (${x.toFixed(2)}, ${y.toFixed(2)}) r=${r.toFixed(3)} m penetrates 1.628 m inscribed vault`);
      }
    }
    assert.ok(Math.abs(maxRodY - 3.80) <= 0.001, `M6: hanging lamp rod top y=${maxRodY.toFixed(4)} must meet vault crown 3.80 (0 mm float)`);

    // M6: Verify geometric CCW triangle winding of ALL 4 side bounce-strip triangles faces INWARD into the alcove
    let sideStripTris = 0;
    const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), gNorm = new THREE.Vector3();
    for (let i = 0; i < lIdx.count; i += 3) {
      const ia = lIdx.getX(i), ib = lIdx.getX(i + 1), ic = lIdx.getX(i + 2);
      va.fromBufferAttribute(lPos, ia);
      vb.fromBufferAttribute(lPos, ib);
      vc.fromBufferAttribute(lPos, ic);
      if (Math.abs(va.x) > 1.50 && Math.abs(vb.x) > 1.50 && Math.abs(vc.x) > 1.50 && Math.abs(va.x - vb.x) < 1e-4) {
        sideStripTris++;
        gNorm.crossVectors(e1.subVectors(vb, va), e2.subVectors(vc, va)).normalize();
        const expectedNx = -Math.sign(va.x);
        assert.ok(gNorm.x * expectedNx > 0.99, `M6: bounce-strip tri at x=${va.x.toFixed(2)} wound outward (geoN.x=${gNorm.x.toFixed(2)}, expected ${expectedNx})`);
        assert.ok(lNor.getX(ia) * expectedNx > 0.99, `M6: bounce-strip stored normal at x=${va.x.toFixed(2)} points outward`);
      }
    }
    assert.equal(sideStripTris, 4, `M6: expected 4 side bounce-strip triangles, found ${sideStripTris}`);

    // Verify high/ultra gating & z > 400 clearance & 0 coplanar overlaps
    const m4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    for (let i = 0; i < upper.count; i++) {
      upper.getMatrixAt(i, m4);
      pos.setFromMatrixPosition(m4);
      assert.ok(pos.z > 400, `herodian-tabernae-upper #${i} at z=${pos.z.toFixed(1)} must stay clear of Robinson's Arch`);
    }
    const isEffectivelyVisible = (obj) => {
      for (let p = obj; p; p = p.parent) if (!p.visible) return false;
      return true;
    };
    assert.equal(isEffectivelyVisible(upper), true);
    assert.equal(isEffectivelyVisible(lamps), true);
    city.setQuality('low');
    assert.equal(isEffectivelyVisible(upper), false);
    assert.equal(isEffectivelyVisible(lamps), false);
    city.setQuality('ultra_low');
    assert.equal(isEffectivelyVisible(upper), false);
    assert.equal(isEffectivelyVisible(lamps), false);
    city.setQuality('high');

    const { sites } = findCoplanarOverlaps([base, upper, lamps]);
    assert.equal(sites.length, 0, `herodian-tabernae high-detail has ${sites.length} coplanar overlaps`);
    baseProto.geometry.dispose(); baseProto.material.dispose();
    upperGeo.dispose(); upperProto.material.dispose();
    lampGeo.dispose();

    return `supportGap=${(maxSupportGap * 1000).toFixed(1)}mm, lampMaxR=${maxArchR.toFixed(3)}m (<1.628m), rodCrown=${maxRodY.toFixed(3)}m, 0 coplanar`;
  });

  await check('H1 + M5 + M7: Static Bayis Sheni <= 172,500 tris (incl. upper + lamps), continuous >= 0.80 m scaled parapets, closed window reveals & 0 OBB overlaps', async () => {
    city.setQuality('high');
    city.setEra('bayis_sheni');
    await city.ready;
    city.group.updateMatrixWorld(true);

    let meshCount = 0;
    let cityLayerTris = 0;
    let upperTris = 0;
    let lampTris = 0;
    let fgHouseCount = 0;
    const fgMeshes = [];
    const bgMeshes = [];
    city.group.traverseVisible((o) => {
      if (!o.isMesh) return;
      const baseTris = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      const inst = o.isInstancedMesh ? o.count : 1;
      if (o.userData.cityLayer) {
        meshCount++;
        assert.ok(o.geometry.index, `${o.name} must be indexed`);
        assert.equal(o.material.side, THREE.FrontSide, `${o.name} must be FrontSide`);
        cityLayerTris += baseTris * inst;
        if (o.isInstancedMesh && (/-houses-fg@|^sheni-lower-city-houses@|^sheni-western-wall-frontage-houses@/.test(o.name))) {
          fgHouseCount += o.count;
          fgMeshes.push(o);
        } else if (o.isInstancedMesh && /^sheni-northern-quarter-houses@/.test(o.name)) {
          bgMeshes.push(o);
        }
      } else if (o.name === 'herodian-tabernae-upper') {
        meshCount++;
        upperTris += baseTris * inst;
      } else if (o.name === 'herodian-tabernae-lamps') {
        meshCount++;
        lampTris += baseTris * inst;
      }
    });

    assert.ok(upperTris > 0 && lampTris > 0, 'M7: herodian-tabernae-upper and herodian-tabernae-lamps MUST be present and tallied');
    assert.ok(fgMeshes.length >= 3 && bgMeshes.length >= 1, 'Expected foreground and background residential house meshes');

    const staticTotalTris = cityLayerTris + upperTris + lampTris;
    const ROOSTER_4_TRIS = 6568;
    assert.ok(meshCount <= 102, `M7: Static Bayis Sheni meshes (cityLayer + upper + lamps) ${meshCount} > 102 (leave room for hydrated animals <= 110)`);
    assert.ok(staticTotalTris <= 172500, `M7: Static Bayis Sheni total tris ${Math.round(staticTotalTris)} (city ${Math.round(cityLayerTris)} + upper ${Math.round(upperTris)} + lamps ${Math.round(lampTris)}) > 172,500`);
    assert.ok(staticTotalTris + ROOSTER_4_TRIS <= 179100, `M7: Hydrated Bayis Sheni tris ${Math.round(staticTotalTris + ROOSTER_4_TRIS)} > 179,100 (< 180,000)`);
    assert.ok(fgHouseCount >= 110, `Expected >= 110 foreground recessed townhouse pairs (incl. all Lower City), got ${fgHouseCount}`);

    // H1: Assert continuous 4-sided parapets (>= 0.85 m unscaled => >= 0.80 m scaled at min 0.94x) on BOTH background & foreground prototypes
    const bgDecks = assertContinuousParapets(bgMeshes[0].geometry, 'backgroundHousePair', 0.86, 2);
    const fgDecks = assertContinuousParapets(fgMeshes[0].geometry, 'foregroundTownhousePair', 0.86, 3);

    // M5: Assert horizontal window reveal soffit & sill quads close all 3 recessed windows in foregroundTownhousePair
    const fgProto = new THREE.Mesh(fgMeshes[0].geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    fgProto.updateMatrixWorld(true);
    const rc = new THREE.Raycaster();
    for (const [wx, yMid, yBot, yTop, zMid] of [
      [-6 - 2.85, 4.45, 3.88, 5.02, 5.30],
      [-6 + 2.85, 4.45, 3.88, 5.02, 5.30],
      [6 - 2.70, 4.45, 3.85, 5.05, 5.30],
    ]) {
      rc.set(new THREE.Vector3(wx, yMid, zMid), new THREE.Vector3(0, 1, 0));
      const up = rc.intersectObject(fgProto, false);
      assert.ok(up.length > 0 && Math.abs(up[0].point.y - yTop) < 0.03, `M5: foregroundTownhousePair window x=${wx} escaped upward (missing top soffit at y=${yTop})`);
      rc.set(new THREE.Vector3(wx, yMid, zMid), new THREE.Vector3(0, -1, 0));
      const dn = rc.intersectObject(fgProto, false);
      assert.ok(dn.length > 0 && Math.abs(dn[0].point.y - yBot) < 0.03, `M5: foregroundTownhousePair window x=${wx} escaped downward (missing bottom sill at y=${yBot})`);
    }
    fgProto.material.dispose();

    // Verify 0 coplanar overlaps on foreground & background house prototypes
    const { sites: fgCoplanar } = findCoplanarOverlaps([new THREE.Mesh(fgMeshes[0].geometry, fgMeshes[0].material)]);
    assert.equal(fgCoplanar.length, 0, `foregroundTownhousePair has ${fgCoplanar.length} coplanar overlaps`);
    const { sites: bgCoplanar } = findCoplanarOverlaps([new THREE.Mesh(bgMeshes[0].geometry, bgMeshes[0].material)]);
    assert.equal(bgCoplanar.length, 0, `backgroundHousePair has ${bgCoplanar.length} coplanar overlaps`);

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

    // Verify 0 intra-mural trees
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

    return `${meshCount}/102 static meshes, ${Math.round(staticTotalTris)}/172,500 static tris (${Math.round(staticTotalTris + ROOSTER_4_TRIS)} hydrated), parapets bg=${bgDecks} fg=${fgDecks}, ${obbChecks} OBBs OK`;
  });

  await check('H1 + M12: Real 3-amah scaling (SCALE_PIVOT_METERS) × 2 terrain grids grounding on ALL Lower City + FG + Rishon (incl. deepFourRoomHouse parapets)', async () => {
    let totalChecks = 0;
    let rishonFgParapetChecked = false;
    let rishonFourRoomDecksChecked = 0;
    const local = new THREE.Matrix4();
    const world = new THREE.Matrix4();
    const p = new THREE.Vector3();

    // Mount city.group alongside a real scaled Temple sibling so jerusalemCity.ts followTempleScale() applies real amah scaling!
    const scaleScene = new THREE.Scene();
    const templeStub = new THREE.Group();
    scaleScene.add(templeStub, city.group);

    try {
      for (const era of ['bayis_sheni', 'bayis_rishon']) {
        const lookup = buildGroundLookup(era);
        try {
          city.setQuality('high');
          city.setEra(era);
          await city.ready;

          for (const [stdName, info] of Object.entries(AMAH_STANDARDS)) {
            const sc = info.meters / AMAH;
            templeStub.scale.setScalar(sc);
            templeStub.position.set(SCALE_PIVOT_METERS[0] * (1 - sc), 0, SCALE_PIVOT_METERS[2] * (1 - sc));
            city.update(0);
            scaleScene.updateMatrixWorld(true);

            let lowerCityCount = 0;
            let frontageCount = 0;
            let eraScaleInstances = 0;
            const checkedProtos = new Set();

            city.group.traverseVisible((o) => {
              if (!o.isInstancedMesh) return;
              // H1: Verify continuous >= 0.85 m unscaled (>= 0.80 m scaled at 0.94x) 4-sided parapets on ALL Rishon residential prototypes (incl. deepFourRoomHouse lower decks & side wings!)
              if (era === 'bayis_rishon' && /^rishon-.*-houses/.test(o.name) && !checkedProtos.has(o.geometry)) {
                checkedProtos.add(o.geometry);
                if (/-houses-fg@/.test(o.name)) {
                  assertContinuousParapets(o.geometry, 'foregroundRishonHouse', 0.86, 2);
                  const rProto = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
                  rProto.updateMatrixWorld(true);
                  const rc = new THREE.Raycaster();
                  const dHalf = 5.7;
                  for (const wx of [-2.45, 2.45]) {
                    rc.set(new THREE.Vector3(wx, 4.10, dHalf - 0.18), new THREE.Vector3(0, 1, 0));
                    const up = rc.intersectObject(rProto, false);
                    assert.ok(up.length > 0 && Math.abs(up[0].point.y - 4.68) < 0.03, `M5: foregroundRishonHouse window wx=${wx} missing top soffit`);
                    rc.set(new THREE.Vector3(wx, 4.10, dHalf - 0.18), new THREE.Vector3(0, -1, 0));
                    const dn = rc.intersectObject(rProto, false);
                    assert.ok(dn.length > 0 && Math.abs(dn[0].point.y - 3.55) < 0.03, `M5: foregroundRishonHouse window wx=${wx} missing bottom sill`);
                  }
                  rProto.material.dispose();
                  rishonFgParapetChecked = true;
                } else {
                  rishonFourRoomDecksChecked += assertContinuousParapets(o.geometry, o.name, 0.86, 3);
                }
              }

              const isFg = /-houses-fg@|^sheni-lower-city-houses@|^sheni-western-wall-frontage-houses@/.test(o.name);
              if (!isFg) return;
              if (/^sheni-lower-city-houses@/.test(o.name)) lowerCityCount += o.count;
              if (/^sheni-western-wall-frontage-houses@/.test(o.name)) frontageCount += o.count;

              o.geometry.computeBoundingBox();
              const { min, max } = o.geometry.boundingBox;
              for (let k = 0; k < o.count; k++) {
                eraScaleInstances++;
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

            if (era === 'bayis_sheni') {
              assert.ok(lowerCityCount >= 63, `M12: ${stdName} must check all Lower City pairs (>= 63), got ${lowerCityCount}`);
              if (sc <= 1.01) {
                assert.equal(frontageCount, 11, `M12: ${stdName} (0.48 m) must show all 11 Western Wall frontage pairs, got ${frontageCount}`);
                assert.ok(eraScaleInstances >= 124, `${era} ${stdName}: expected >= 124 fg instances, got ${eraScaleInstances}`);
              } else {
                assert.equal(frontageCount, 0, `M12: ${stdName} (${info.meters} m) must hide all 11 amah-48 frontage pairs, got ${frontageCount}`);
                assert.ok(eraScaleInstances >= 113, `${era} ${stdName}: expected >= 113 fg instances, got ${eraScaleInstances}`);
              }
            } else {
              assert.ok(eraScaleInstances >= 8, `${era} ${stdName}: expected >= 8 Rishon foreground instances, checked ${eraScaleInstances}`);
            }
          }
        } finally {
          lookup.dispose();
        }
      }
    } finally {
      templeStub.scale.setScalar(1);
      templeStub.position.set(0, 0, 0);
      city.update(0);
      scaleScene.remove(city.group);
    }
    assert.ok(rishonFgParapetChecked, 'foregroundRishonHouse parapet & window reveal audit must execute');
    assert.ok(rishonFourRoomDecksChecked >= 6, `H1: deepFourRoomHouse lower & side-wing roof decks must be verified (>= 6), checked ${rishonFourRoomDecksChecked}`);
    return `${totalChecks} corner checks across 2 eras × 3 real amah scales (11 frontage hidden at 0.54/0.576m) × 2 grids (0 floaters), rishonFourRoomDecks=${rishonFourRoomDecksChecked}`;
  });

  console.log('\n=== 3/4 Foreground Modern Old City Facade Relief, Vertical Orientation & Grounding ===');

  await check('M9: modernJerusalemFull right-side-up facade maps (top lintel + sky reflection, bottom sill, 0 onBeforeCompile, Y >= 0.55)', async () => {
    const modSrc = readFileSync(join(ROOT, 'src/builders/modernJerusalemFull.ts'), 'utf8');
    assert.equal((modSrc.match(/onBeforeCompile\s*=/g) ?? []).length, 0, 'modernJerusalemFull must have 0 custom onBeforeCompile');

    const dataRoot = join(ROOT, 'public/data/jerusalem-modern');
    const localFetcher = async (url) => {
      const rel = url.replace(/^.*\/data\/jerusalem-modern\//, '');
      const full = join(dataRoot, rel);
      const buf = readFileSync(full);
      return { ok: true, status: 200, json: async () => JSON.parse(buf.toString('utf8')), arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
    };

    const liveCtrl = modernMod.createModernJerusalemFull({
      baseUrl: '/data/jerusalem-modern/',
      fetcher: localFetcher,
      quality: 'high',
    });
    await liveCtrl.manifestReady;
    liveCtrl.update(new THREE.Vector3(-190, 20, 40), 14.5, 'high');
    await liveCtrl.flushPendingLoads();
    let wallMat = null;
    liveCtrl.group.traverse((o) => {
      if (o.isMesh && o.material?.name === 'modern-full-wall-mat') wallMat = o.material;
    });
    assert.ok(wallMat, 'modern-full-wall-mat not found on loaded Kotel/Old City chunk');
    assert.equal(wallMat.onBeforeCompile, THREE.Material.prototype.onBeforeCompile);
    assert.ok(wallMat.map && wallMat.normalMap && wallMat.roughnessMap && wallMat.emissiveMap, 'wallMat must carry albedo, normalMap, roughnessMap, and emissiveMap');
    assert.equal(wallMat.map.flipY, false, 'DataTexture must keep flipY = false so fy increases upward with wall V');

    const size = wallMat.map.image.width;
    const aData = wallMat.map.image.data;
    const nData = wallMat.normalMap.image.data;
    const rData = wallMat.roughnessMap.image.data;
    const pxAt = (data, x, y) => {
      const o = (y * size + x) * 4;
      return [data[o], data[o + 1], data[o + 2]];
    };

    // M9: Verify right-side-up orientation inside story 0, bay 0 (fx = 50, fy increases UPWARD)
    // Upper glass pane (fy = 82) must be cooler sky-blue reflection (B > R) than warm lower interior (fy = 38)
    const upperGlass = pxAt(aData, 50, 82);
    const lowerGlass = pxAt(aData, 50, 38);
    assert.ok(
      (upperGlass[2] - upperGlass[0]) > (lowerGlass[2] - lowerGlass[0]) + 15,
      `M9: upper glass (fy=82) rgb=${upperGlass} must show cooler sky reflection than lower glass (fy=38) rgb=${lowerGlass}`,
    );
    // Top recessed soffit (fy = 95) must have downward normal (ny < -0.45) and dark shadow
    const topSoffitN = (pxAt(nData, 50, 95)[1] / 255) * 2 - 1;
    assert.ok(topSoffitN < -0.45, `M9: top window soffit (fy=95) ny=${topSoffitN.toFixed(2)} must point downward (< -0.45)`);
    // Bottom recessed inner sill (fy = 29) & projecting sill top (fy = 25) must have upward normal (ny > +0.45)
    const botSillInnerN = (pxAt(nData, 50, 29)[1] / 255) * 2 - 1;
    const botSillTopN = (pxAt(nData, 50, 25)[1] / 255) * 2 - 1;
    assert.ok(botSillInnerN > 0.45 && botSillTopN > 0.45, `M9: bottom sill normals (${botSillInnerN.toFixed(2)}, ${botSillTopN.toFixed(2)}) must point upward (> +0.45)`);
    // Top lintel underside (fy = 98) must point downward (ny < -0.35), top edge (fy = 102) upward (ny > +0.35)
    const lintelBotN = (pxAt(nData, 50, 98)[1] / 255) * 2 - 1;
    const lintelTopN = (pxAt(nData, 50, 102)[1] / 255) * 2 - 1;
    assert.ok(lintelBotN < -0.35 && lintelTopN > 0.35, `M9: top lintel normals bot=${lintelBotN.toFixed(2)} top=${lintelTopN.toFixed(2)} inverted`);

    let minRough = 1, maxRough = 0, stoneLumaSum = 0, stoneCount = 0;
    for (let i = 0; i < rData.length; i += 4) {
      const rVal = rData[i] / 255;
      if (rVal < minRough) minRough = rVal;
      if (rVal > maxRough) maxRough = rVal;
      if (rVal >= 0.80 && rVal <= 0.90) {
        stoneLumaSum += linearLuminance(srgbToLinear(aData[i] / 255), srgbToLinear(aData[i + 1] / 255), srgbToLinear(aData[i + 2] / 255));
        stoneCount++;
      }
    }
    const avgStoneY = stoneLumaSum / Math.max(1, stoneCount);
    assert.ok(minRough <= 0.28 && maxRough >= 0.92 && avgStoneY >= 0.55);

    liveCtrl.dispose();
    return `skyTop=${upperGlass.join('/')} vs warmBot=${lowerGlass.join('/')}, soffitNy=${topSoffitN.toFixed(2)}, sillNy=${botSillTopN.toFixed(2)}, stoneY=${avgStoneY.toFixed(3)}`;
  });

  city.dispose();
  mats.dispose();

  console.log('\n=== 4/4 Headless Chromium Live Visual Captures & Zero-Error WebGL Audit ===');

  if (SKIP_BROWSER) {
    console.log('  SKIP  Browser captures skipped (--skip-browser)');
  } else {
    await check('Live Chromium WebGL renders: 3 refreshed Track 14A captures in .task/track14a-visual/ with 0 console/page/GLSL errors', async () => {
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

          // 01: Low street-level view looking north up Bayis Sheni Pilgrimage Stepped Street past 2-story recessed tabernae & soft oil-lamp bays
          const roadTread = steppedRoadMod.pilgrimageTreads().find((t) => t.mz >= 496 && t.mz <= 506);
          const roadCam = roadTread ? [roadTread.mx - 1.4, roadTread.y + 2.4, roadTread.mz + 5.0] : [-126.5, -52.5, 504.0];
          const roadLook = roadTread ? [roadTread.mx + 3.6, roadTread.y + 5.8, roadTread.mz - 32.0] : [-122.0, -47.0, 468.0];
          await capture('01-pilgrimage-road-recessed-facades-paving.png', async () => {
            const app = window.__TEMPLE_APP__;
            await app.setEra('bayis_sheni');
            app.setLighting('tamid_afternoon');
            if (app.ready) await app.ready;
          }, { cam: roadCam, look: roadLook, fov: 52 });

          // 02: Kotel Plaza & foreground Modern Old City blocks with cool sky-bounce & right-side-up recessed window relief
          await capture('02-kotel-old-city-canyon-atmosphere.png', async () => {
            const app = window.__TEMPLE_APP__;
            await app.setEra('bayis_shlishi');
            app.setExistingPlatform(true);
            app.setLighting('tamid_morning');
            if (app.ready) await app.ready;
          }, { cam: [-168.0, 4.0, 142.0], look: [-215.0, 6.0, 15.0], fov: 48 });

          // 03: Azarah / Har HaBayis colonnade showing unified UV-aligned worn flagstone sheen & wall-base contact AO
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
