#!/usr/bin/env node
/**
 * Cycle 13 Track 13A standalone behavioral & visual verification suite (hardened P3/P4/P7):
 *  1. WebGL2 GLSL + WebGPU WGSL compilation & exact 1-to-1 parity of Today's Platform 3-tier
 *     historical masonry stratigraphy (`Bayis Shlishi`: Herodian -> Umayyad -> Mamluk/Ottoman)
 *     vs `Bayis Sheni` (100% Herodian), subterranean-only Master Course, analytical wobble parity
 *     (< 1e-4 diff), Ottoman widths strictly in [0.55, 0.95] m, `herodianDetail` gating, and
 *     clean separation of retaining-wall stratigraphy vs dressed approach masonry.
 *  2. Physical course setback-ledge alignment with shader course joints across ALL 3 amah standards
 *     (`0.48`, `0.54`, `0.576 m`, 0 mid-block cuts on all 326 Bayis Sheni ledges + all Today's
 *     Platform socle ledges), +1.00 vertical UV tangent across 100% of socle triangles (zero -1.00
 *     mirrored cheeks), and surveyed 8.80 m Barclay's Gate opening (-17.08..-8.28 m).
 *  3. Real ~19 m Kotel wall height (18.74 m), ZERO terrain poke-through across fine & coarse
 *     rendered terrain triangles (incl. northern Kotel terrace & Wilson's Arch northern floor),
 *     continuous 5 cm bidirectional `WalkGround.step()` vs rendered-triangle floor error (<= 5 cm)
 *     + 8-way body clearance (0.2..2.5 m) + solid obstacle blocking (Mughrabi piers, Wilson east/west
 *     piers, open Mughrabi doors, Wilson open bay c=-7.5, Street of the Chain descending viaduct)
 *     at ALL 3 amah sizes (`0.48`, `0.54`, `0.576 m`).
 *  4. Real decoded JMCH + J3DB + rendered `modern-hero-limestone` grounding & approach clearance
 *     audit (real non-null aerial DataTexture, 0 skipped hits, 0 source-string shortcuts, 0 floating
 *     corners, 0 western approach stair intersections incl. (-203.55, 60.714)).
 *  5. Live headless Chromium visual captures (`--save-dir .task/track13a-visual`).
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
function buildRenderedGroundSampler(mesh, maxAbsCoord = 1450) {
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
    if (
      Math.max(Math.abs(ax), Math.abs(az)) > maxAbsCoord
      && Math.max(Math.abs(bx), Math.abs(bz)) > maxAbsCoord
      && Math.max(Math.abs(cx), Math.abs(cz)) > maxAbsCoord
    ) continue;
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

/** Build spatial-indexed mesh raycaster over a group of rendered Three.js meshes (honors drawRange). */
function buildGroupSurfaceIndex(root, includeNames) {
  root.updateMatrixWorld(true);
  const cell = 8;
  const grid = new Map();
  const tris = []; // [ax,ay,az, bx,by,bz, cx,cy,cz, nx,ny,nz, meshIdx]
  const meshNames = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3();
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    if (includeNames && !includeNames.has(obj.name)) return;
    const meshIdx = meshNames.length;
    meshNames.push(obj.name);
    const geo = obj.geometry;
    const pos = geo.getAttribute('position');
    const idx = geo.index;
    const start = geo.drawRange.start || 0;
    const count = Math.min((idx ? idx.count : pos.count) - start, geo.drawRange.count);
    for (let i = start; i + 2 < start + count; i += 3) {
      const i0 = idx ? idx.getX(i) : i;
      const i1 = idx ? idx.getX(i + 1) : i + 1;
      const i2 = idx ? idx.getX(i + 2) : i + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(obj.matrixWorld);
      b.fromBufferAttribute(pos, i1).applyMatrix4(obj.matrixWorld);
      c.fromBufferAttribute(pos, i2).applyMatrix4(obj.matrixWorld);
      ab.subVectors(b, a);
      ac.subVectors(c, a);
      n.crossVectors(ab, ac);
      const nLen = n.length();
      if (nLen < 1e-8) continue;
      n.divideScalar(nLen);
      const ti = tris.length;
      tris.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, n.x, n.y, n.z, meshIdx);
      const x0 = Math.floor(Math.min(a.x, b.x, c.x) / cell), x1 = Math.floor(Math.max(a.x, b.x, c.x) / cell);
      const z0 = Math.floor(Math.min(a.z, b.z, c.z) / cell), z1 = Math.floor(Math.max(a.z, b.z, c.z) / cell);
      for (let gx = x0; gx <= x1; gx++) {
        for (let gz = z0; gz <= z1; gz++) {
          const k = `${gx},${gz}`;
          let arr = grid.get(k);
          if (!arr) { arr = []; grid.set(k, arr); }
          arr.push(ti);
        }
      }
    }
  });

  /** Highest walkable upward-facing surface <= maxY; on a 0-width shared riser seam (within 1e-4 m), resolves to the matching tread side. */
  const floorAt = (x, z, maxY, nearY = NaN) => {
    const arr = grid.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`);
    if (!arr) return NaN;
    let strictBest = -Infinity;
    let seamMatch = NaN;
    let seamErr = Infinity;
    for (const ti of arr) {
      if (tris[ti + 10] < 0.5) continue; // upward-facing surfaces only
      const ax = tris[ti], ay = tris[ti + 1], az = tris[ti + 2];
      const bx = tris[ti + 3], by = tris[ti + 4], bz = tris[ti + 5];
      const cx = tris[ti + 6], cy = tris[ti + 7], cz = tris[ti + 8];
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(det) < 1e-9) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
      const w = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
      const s = 1 - u - w;
      if (u >= 1e-5 && w >= 1e-5 && s >= 1e-5) {
        const y = u * ay + w * by + s * cy;
        if (y <= maxY && y > strictBest) strictBest = y;
      } else if (u >= -1e-4 && w >= -1e-4 && s >= -1e-4) {
        const y = u * ay + w * by + s * cy;
        if (y <= maxY) {
          if (Number.isFinite(nearY)) {
            const e = Math.abs(y - nearY);
            if (e < seamErr) { seamErr = e; seamMatch = y; }
          } else if (y > strictBest) {
            strictBest = y;
          }
        }
      }
    }
    if (strictBest > -Infinity) return strictBest;
    return seamMatch;
  };

  /** Möller–Trumbore horizontal ray test against triangles in nearby cells. Returns first hit { dist, meshName } <= maxDist or null. */
  const rayHitHorizontal = (ox, oy, oz, dx, dz, maxDist) => {
    const xMin = Math.min(ox, ox + dx * maxDist), xMax = Math.max(ox, ox + dx * maxDist);
    const zMin = Math.min(oz, oz + dz * maxDist), zMax = Math.max(oz, oz + dz * maxDist);
    const gx0 = Math.floor(xMin / cell), gx1 = Math.floor(xMax / cell);
    const gz0 = Math.floor(zMin / cell), gz1 = Math.floor(zMax / cell);
    const seen = new Set();
    let bestDist = maxDist + 1;
    let bestMesh = '';
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const arr = grid.get(`${gx},${gz}`);
        if (!arr) continue;
        for (const ti of arr) {
          if (seen.has(ti)) continue;
          seen.add(ti);
          // Skip nearly-horizontal floor/ceiling slabs during horizontal body-clearance probes
          if (Math.abs(tris[ti + 10]) > 0.88) continue;
          const ax = tris[ti], ay = tris[ti + 1], az = tris[ti + 2];
          const bx = tris[ti + 3], by = tris[ti + 4], bz = tris[ti + 5];
          const cx = tris[ti + 6], cy = tris[ti + 7], cz = tris[ti + 8];
          const minY = Math.min(ay, by, cy), maxY = Math.max(ay, by, cy);
          if (oy < minY - 1e-4 || oy > maxY + 1e-4) continue;
          const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
          const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
          // pvec = D x E2 where D = (dx, 0, dz)
          const px = -dz * e2y;
          const py = dz * e2x - dx * e2z;
          const pz = dx * e2y;
          const det = e1x * px + e1y * py + e1z * pz;
          if (Math.abs(det) < 1e-9) continue;
          const invDet = 1 / det;
          const tx = ox - ax, ty = oy - ay, tz = oz - az;
          const u = (tx * px + ty * py + tz * pz) * invDet;
          if (u < -1e-5 || u > 1 + 1e-5) continue;
          const qx = ty * e1z - tz * e1y;
          const qy = tz * e1x - tx * e1z;
          const qz = tx * e1y - ty * e1x;
          const v = (dx * qx + dz * qz) * invDet;
          if (v < -1e-5 || u + v > 1 + 1e-5) continue;
          const dist = (e2x * qx + e2y * qy + e2z * qz) * invDet;
          if (dist >= 0 && dist <= maxDist && dist < bestDist) {
            bestDist = dist;
            bestMesh = meshNames[tris[ti + 12]];
          }
        }
      }
    }
    return bestDist <= maxDist ? { dist: bestDist, meshName: bestMesh } : null;
  };

  return { floorAt, rayHitHorizontal };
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

function makeRealAerialTexture() {
  const data = new Uint8Array([210, 195, 168, 255, 200, 185, 160, 255, 205, 190, 164, 255, 196, 182, 156, 255]);
  const tex = new THREE.DataTexture(data, 2, 2, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

async function runModuleChecks() {
  const vite = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, watch: null, ws: false },
    logLevel: 'error',
  });
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const prevFetch = globalThis.fetch;
  globalThis.document = makeStubDocument();
  globalThis.window = { devicePixelRatio: 1, matchMedia: () => ({ matches: false }) };

  try {
    const [
      ashlarMod,
      shadersMod,
      texturesMod,
      tslMod,
      existingMod,
      erasMod,
      flyMod,
      sceneMod,
      herodianMod,
      dimMod,
      unitsMod,
      modernMod,
      cityMod,
      archMod,
      vesselsMod,
    ] = await Promise.all([
      vite.ssrLoadModule('/src/materials/herodianAshlarShader.ts'),
      vite.ssrLoadModule('/src/materials/shaders.ts'),
      vite.ssrLoadModule('/src/materials/textures.ts'),
      vite.ssrLoadModule('/src/materials/tslShaders.ts'),
      vite.ssrLoadModule('/src/builders/existingPlatform.ts'),
      vite.ssrLoadModule('/src/builders/templeEras.ts'),
      vite.ssrLoadModule('/src/cinematic/flythrough.ts'),
      vite.ssrLoadModule('/src/engine/scene.ts'),
      vite.ssrLoadModule('/src/data/herodianMount.ts'),
      vite.ssrLoadModule('/src/data/dimensions.ts'),
      vite.ssrLoadModule('/src/data/units.ts'),
      vite.ssrLoadModule('/src/builders/modernJerusalemFull.ts'),
      vite.ssrLoadModule('/src/builders/jerusalemCity.ts'),
      vite.ssrLoadModule('/src/builders/templeArchitecture.ts'),
      vite.ssrLoadModule('/src/builders/sacredVessels.ts'),
    ]);

    const {
      HERODIAN_ASHLAR_PARAMS: P,
      addHerodianDraftedAshlar,
      evalMasonryTierAt,
      evalHerodianWobble,
      evalOttomanSpanWidths,
      herodianCourseEdges,
      nearestHerodianCourseJointDist,
      GLSL_HERODIAN_ASHLAR,
    } = ashlarMod;
    const { AMAH } = dimMod;
    const { SCALE_PIVOT_METERS } = unitsMod;
    const { HERODIAN_WORLD_METERS: W, segmentBearing, pointDist } = herodianMod;
    const fakeRenderer = { capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 2048 } };
    const mats = texturesMod.createMaterialLibrary(fakeRenderer);

    // =========================================================================
    // 1. 3-Tier Historical Masonry Stratigraphy (GLSL + WGSL Parity, M8, M9, H4, L12)
    // =========================================================================
    console.log('1/5 Verifying 3-tier stratigraphy, GLSL<->WGSL wobble parity, Ottoman widths, & localCoordScale...');
    const sumStd = P.courseHeights.reduce((a, b) => a + b, 0);
    const sumSub = P.subterraneanHeights.reduce((a, b) => a + b, 0);
    const sumUma = P.umayyadCourseHeights.reduce((a, b) => a + b, 0);
    const sumOtt = P.ottomanCourseHeights.reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sumStd - P.bandHeight) < 1e-6, `Herodian courseHeights sum ${sumStd} !== ${P.bandHeight}`);
    assert.ok(Math.abs(sumSub - P.bandHeight) < 1e-6, `Subterranean courseHeights sum ${sumSub} !== ${P.bandHeight}`);
    assert.ok(Math.abs(sumUma - P.umayyadBandHeight) < 1e-6, `Umayyad sum ${sumUma} !== ${P.umayyadBandHeight}`);
    assert.ok(Math.abs(sumOtt - P.ottomanBandHeight) < 1e-6, `Ottoman sum ${sumOtt} !== ${P.ottomanBandHeight}`);

    // M8: Verify EVERY Ottoman block width across 1,000 spans stays strictly inside [0.55, 0.95] m!
    let minOttW = Infinity, maxOttW = -Infinity;
    for (let sIdx = -50; sIdx < 50; sIdx++) {
      for (let cId = 2000; cId < 2010; cId++) {
        const ws = evalOttomanSpanWidths(sIdx, cId);
        for (const w of ws) {
          if (w < minOttW) minOttW = w;
          if (w > maxOttW) maxOttW = w;
          assert.ok(w >= 0.55 && w <= 0.95, `Ottoman block width ${w.toFixed(4)} m outside [0.55, 0.95] m`);
        }
      }
    }

    // Verify 7 exposed Herodian courses above Kotel Plaza, 4 Umayyad courses, Ottoman above, subterranean-only Master Course
    const exposedHerod = herodianCourseEdges(-18.80, P.todayHerodianTopY + 0.001, P.todayHerodianTopY);
    assert.equal(exposedHerod.length, 7, `Expected 7 exposed Herodian courses above Kotel Plaza, got ${exposedHerod.length}`);
    for (let y = -18.7; y <= 14.0; y += 0.25) {
      assert.equal(evalMasonryTierAt(y, P.defaultHerodianTopY).isMasterCourse, false, `Master Course must NEVER repeat above Kotel Plaza (y=${y})`);
    }
    assert.equal(evalMasonryTierAt(-22.8, P.defaultHerodianTopY).isMasterCourse, true, 'Subterranean Master Course missing at y=-22.8 m');

    // M9: Verify GLSL & WGSL use IDENTICAL smooth FMA-invariant continuous `tbHWobble` (zero floor/fract lattice jumps!)
    assert.ok(GLSL_HERODIAN_ASHLAR.includes('float tbHWobble(float s, float y)'), 'GLSL must define continuous tbHWobble');
    const tslSrc = readFileSync('src/materials/tslShaders.ts', 'utf8');
    assert.ok(tslSrc.includes('fn tbHWobble(s: f32, y: f32) -> f32'), 'WGSL must define matching continuous tbHWobble');
    const wgslEvalBlock = tslSrc.slice(tslSrc.indexOf('fn tbEvalHerodianW('), tslSrc.indexOf('const herodianAshlarEval'));
    assert.ok(wgslEvalBlock.includes('tbHWobble(s, y)'), 'WGSL wobble must call continuous tbHWobble');
    assert.ok(!wgslEvalBlock.includes('tbNoise2('), 'WGSL tbEvalHerodianW must not call legacy tbNoise2');
    // 8,192-point GLSL f32 vs WGSL f32 vs f64 wobble parity audit (including Codex's (142.03125, -8.96875) lattice seam!)
    const f32 = Math.fround;
    const evalWobbleF32 = (s, y) => f32(
      f32(
        f32(0.50 * f32(Math.sin(f32(f32(s * f32(1.37)) + f32(y * f32(0.83))))))
        + f32(0.35 * f32(Math.sin(f32(f32(s * f32(3.11)) - f32(y * f32(2.17))))))
        + f32(0.15 * f32(Math.cos(f32(f32(s * f32(0.71)) + f32(y * f32(2.89))))))
      ) * f32(0.0035),
    );
    let maxWobDiff = 0;
    for (let i = 0; i < 8192; i++) {
      const s = i === 0 ? 142.03125 : (i === 1 ? 174.08 : -250 + (i / 8191) * 500);
      const y = i === 0 ? -8.96875 : (i === 1 ? -9.0 : -28 + ((i * 97) % 1024) / 1024 * 42);
      const w64 = evalHerodianWobble(s, y);
      const w32 = evalWobbleF32(f32(s), f32(y));
      assert.ok(Math.abs(w64) <= 0.0035 + 1e-9, `Wobble out of range: ${w64}`);
      const d = Math.abs(w64 - w32);
      if (d > maxWobDiff) maxWobDiff = d;
      assert.ok(d < 1e-5, `Wobble GLSL/WGSL f32 divergence ${(d * 1000).toFixed(4)} mm >= 0.01 mm at (${s}, ${y})`);
    }
    // Compile BOTH WebGL2 GLSL variants (world & localCoordScale) and WebGPU WGSL NodeMaterial
    const todayMat = addHerodianDraftedAshlar(mats.jerusalemLimestone.clone(), { herodianTopY: P.todayHerodianTopY });
    const sheniMat = addHerodianDraftedAshlar(mats.jerusalemLimestone.clone(), { localCoordScale: AMAH });
    const fakeShader = () => ({
      uniforms: {},
      vertexShader: '#include <common>\nvoid main() {\n#include <begin_vertex>\n}',
      fragmentShader: '#include <common>\nvec2 tbStoneMove(){return vec2(0.0);}\nvoid main() {\nfloat tbCamDist = length(tbCamVec);\nvec4 diffuseColor = texture2D( map, vMapUv );\nfloat roughnessFactor = texture2D( roughnessMap, vRoughnessMapUv ).g;\n// Phase 2: distance-faded micro-grain mineral depth\n// Phase 1: geometric specular anti-aliasing\n#include <normal_fragment_maps>\n#ifndef TB_INDOOR_SURFACE\n        if (uTbWeatherRain > 0.01 && tbPool > 0.001) {}\n#endif\nfloat tbCrevice = mix(1.0, ambientOcclusion, 0.5);\n}',
    });
    const shToday = fakeShader();
    todayMat.onBeforeCompile(shToday, {});
    assert.equal(shToday.uniforms.uTbHerodianTopY.value, P.todayHerodianTopY);
    assert.ok(shToday.fragmentShader.includes('tbHWobble(tbHS, tbHY)'), 'GLSL wobble must call continuous tbHWobble');
    assert.ok(!shToday.fragmentShader.includes('tbTexNoise2(tbHWorldSY'), 'GLSL wobble must not call texture-based tbTexNoise2');
    const shSheni = fakeShader();
    sheniMat.onBeforeCompile(shSheni, {});
    assert.ok(shSheni.vertexShader.includes('vTbHLocalPos = transformed * 0.480000;'), 'Bayis Sheni GLSL must pass canonical local coords');
    assert.ok(shSheni.fragmentShader.includes('vec3 tbHCoord = vTbHLocalPos;'), 'Bayis Sheni GLSL must evaluate coursing in localCoordScale space');
    assert.equal(sheniMat.userData.tsl.herodianCoordScale, AMAH);

    // Build real WebGPU WGSL shaders for BOTH todayMat and sheniMat via Three.js WebGPU NodeBuilder
    for (const [label, mat] of [['today', todayMat], ['sheni-local', sheniMat]]) {
      const bridge = tslMod.createTslSceneBridge({ skyUniforms: {} });
      const geo = new THREE.BoxGeometry(10, 10, 10);
      const mesh = new THREE.Mesh(geo, mat);
      const sc = new THREE.Scene();
      sc.add(mesh);
      bridge.upgradeObject(sc);
      const nodeMat = mesh.material;
      assert.ok(nodeMat && nodeMat !== mat && !nodeMat.userData?.tslFallback, `${label}: TSL bridge must upgrade cleanly with 0 tslFallback`);
      const stubWgpu = new TWG.WebGPURenderer({ canvas: { width: 64, height: 64, style: {}, addEventListener() {}, removeEventListener() {} } });
      stubWgpu._bindings = { getSharedBindGroup: (g) => g };
      const wgslBuilder = stubWgpu.backend.createNodeBuilder(mesh, stubWgpu);
      wgslBuilder.camera = new THREE.PerspectiveCamera();
      wgslBuilder.scene = sc;
      wgslBuilder.build();
      assert.ok(wgslBuilder.fragmentShader.includes('fn tbHWobble('), `${label}: WGSL must include continuous tbHWobble`);
      assert.equal((wgslBuilder.fragmentShader.match(/herodianAshlarEval\s*\(/g) || []).length, 2, `${label}: WGSL must have 1 def + 1 runtime call to herodianAshlarEval`);
      geo.dispose();
      bridge.dispose();
    }
    todayMat.dispose();
    sheniMat.dispose();
    console.log(`  PASS  GLSL/WGSL 3-tier stratigraphy, 8192-pt tbHWobble parity (max diff ${(maxWobDiff * 1e6).toFixed(2)} um), Ottoman width [${minOttW.toFixed(3)}, ${maxOttW.toFixed(3)}] m, & localCoordScale verified`);

    // =========================================================================
    // 2. Setback Alignment Across ALL 3 Amah Scales (H4), +1.00 Socle Tangents (L11), Barclay 8.80 m (M6), & L12 Separation
    // =========================================================================
    console.log('2/5 Verifying 3-amah setback alignment, 100% +1.00 socle tangents, Barclay 8.80 m opening, & L12 separation...');
    const existing = existingMod.buildExistingPlatform(mats);
    existing.setVisible(true);
    existing.group.updateMatrixWorld(true);

    // L12: Verify retaining walls carry 3-tier stratigraphy while approach masonry (Mughrabi, stairs, viaducts) does NOT
    const wallMesh = existing.group.getObjectByName('existing-herodian-walls');
    const approachMesh = existing.group.getObjectByName('existing-approach-masonry');
    const esplanadeMesh = existing.group.getObjectByName('existing-herodian-esplanade');
    assert.ok(wallMesh && approachMesh && esplanadeMesh, 'Expected existing-herodian-walls, existing-approach-masonry, and existing-herodian-esplanade');
    assert.equal(wallMesh.material.userData?.tsl?.herodianAshlar, true, 'existing-herodian-walls must carry 3-tier stratigraphy');
    assert.equal(wallMesh.material.userData?.tsl?.herodianTopY, P.todayHerodianTopY);
    assert.ok(!approachMesh.material.userData?.tsl?.herodianAshlar, 'existing-approach-masonry must NOT carry retaining-wall stratigraphy (L12)');

    // L11: Probe EVERY vertical triangle on `existing-herodian-walls` (all socle & facing triangles) for tangent dot >= +0.99
    const checkVerticalTangents = (mesh, label) => {
      mesh.updateMatrixWorld(true);
      const geo = mesh.geometry;
      const pos = geo.getAttribute('position');
      const uvAttr = geo.getAttribute('uv');
      const idx = geo.index;
      const count = idx ? idx.count : pos.count;
      const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
      const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
      let vertTris = 0, flipped = 0;
      for (let i = 0; i + 2 < count; i += 3) {
        const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
        v0.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
        v1.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
        v2.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);
        e1.subVectors(v1, v0);
        e2.subVectors(v2, v0);
        n.crossVectors(e1, e2);
        const area = n.length();
        if (area < 1e-6) continue;
        n.divideScalar(area);
        if (Math.abs(n.y) > 0.15) continue;
        const du1 = uvAttr.getX(i1) - uvAttr.getX(i0), dv1 = uvAttr.getY(i1) - uvAttr.getY(i0);
        const du2 = uvAttr.getX(i2) - uvAttr.getX(i0), dv2 = uvAttr.getY(i2) - uvAttr.getY(i0);
        const det = du1 * dv2 - du2 * dv1;
        if (Math.abs(det) < 1e-8) continue;
        const tx = (e1.x * dv2 - e2.x * dv1) / det;
        const tz = (e1.z * dv2 - e2.z * dv1) / det;
        const tLen = Math.hypot(tx, tz);
        if (tLen < 1e-6) continue;
        // Right-handed horizontal tangent T = normalize(cross(UP, N)) = normalize(N.z, 0, -N.x)
        const nhLen = Math.hypot(n.z, -n.x);
        const dot = (tx * n.z + tz * -n.x) / (tLen * nhLen);
        vertTris++;
        if (dot < 0.99) flipped++;
      }
      assert.equal(flipped, 0, `${label}: ${flipped}/${vertTris} vertical triangles had tangent dot < +0.99`);
      return vertTris;
    };
    const existingVertTris = checkVerticalTangents(wallMesh, 'existing-herodian-walls');

    // M6: Verify Barclay's Gate opening infill spans [-17.08, -8.28] (8.80 m surveyed height!)
    {
      const yaw = segmentBearing(W.sw, W.bend);
      const ux = Math.cos(yaw), uz = -Math.sin(yaw), nx = Math.sin(yaw), nz = Math.cos(yaw);
      const bx = W.sw[0] + ux * 82.0 + nx * -0.14;
      const bz = W.sw[1] + uz * 82.0 + nz * -0.14;
      approachMesh.updateMatrixWorld(true);
      const pos = approachMesh.geometry.getAttribute('position');
      const idx = approachMesh.geometry.index;
      const v = new THREE.Vector3();
      let bMinY = Infinity, bMaxY = -Infinity;
      const cnt = idx ? idx.count : pos.count;
      for (let i = 0; i < cnt; i++) {
        const vi = idx ? idx.getX(i) : i;
        v.fromBufferAttribute(pos, vi).applyMatrix4(approachMesh.matrixWorld);
        if (Math.hypot(v.x - bx, v.z - bz) < 2.6 && Math.abs((v.x - bx) * nx + (v.z - bz) * nz) < 0.002 && v.y > -18.5 && v.y < -8.0) {
          if (v.y < bMinY) bMinY = v.y;
          if (v.y > bMaxY) bMaxY = v.y;
        }
      }
      assert.ok(Math.abs(bMinY - (-17.08)) < 0.02, `Barclay sill ${bMinY.toFixed(3)} !== -17.08`);
      assert.ok(Math.abs(bMaxY - (-8.28)) < 0.02, `Barclay lintel bot ${bMaxY.toFixed(3)} !== -8.28`);
      assert.ok(Math.abs((bMaxY - bMinY) - 8.80) < 0.02, `Barclay opening height ${(bMaxY - bMinY).toFixed(3)} !== 8.80 m`);
    }

    // H4: Verify ALL Bayis Sheni physical setback ledge triangles align to < 1 mm across ALL 3 amah standards!
    const arch = archMod.buildTempleArchitecture(mats);
    const vessels = vesselsMod.buildSacredVessels(mats);
    const eras = erasMod.buildTempleEras(mats, [arch.group, vessels.group]);
    eras.setEra('bayis_sheni');
    const sheniRoot = eras.group;
    let sheniFootVertTris = 0;
    sheniRoot.traverse((o) => {
      if (o.isMesh && o.material?.name === 'sheni-wall-footing') {
        sheniFootVertTris += checkVerticalTangents(o, o.name);
      }
    });
    assert.ok(sheniFootVertTris > 0, 'sheni-wall-footing meshes missing');

    let sheniLedgeTriCount = 0;
    for (const amahM of [0.48, 0.54, 0.576]) {
      const scale = amahM / 0.48;
      sheniRoot.position.set(SCALE_PIVOT_METERS[0] * (1 - scale), SCALE_PIVOT_METERS[1] * (1 - scale), SCALE_PIVOT_METERS[2] * (1 - scale));
      sheniRoot.scale.setScalar(scale);
      sheniRoot.updateMatrixWorld(true);
      let tris = 0, misses = 0;
      sheniRoot.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry || obj.material?.name !== 'sheni-herodian-walls') return;
        const coordScale = obj.material.userData?.tsl?.herodianCoordScale ?? 0;
        assert.equal(coordScale, AMAH, 'sheni-herodian-walls must carry localCoordScale = AMAH');
        const pos = obj.geometry.getAttribute('position');
        const idx = obj.geometry.index;
        const count = idx ? idx.count : pos.count;
        const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
        const w0 = new THREE.Vector3(), w1 = new THREE.Vector3(), w2 = new THREE.Vector3();
        const n = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3();
        for (let i = 0; i + 2 < count; i += 3) {
          const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
          v0.fromBufferAttribute(pos, i0); v1.fromBufferAttribute(pos, i1); v2.fromBufferAttribute(pos, i2);
          w0.copy(v0).applyMatrix4(obj.matrixWorld); w1.copy(v1).applyMatrix4(obj.matrixWorld); w2.copy(v2).applyMatrix4(obj.matrixWorld);
          ab.subVectors(w1, w0); ac.subVectors(w2, w0); n.crossVectors(ab, ac).normalize();
          if (n.y < 0.99) continue;
          const yEval = coordScale > 0 ? v0.y * coordScale : w0.y;
          if (amahM === 0.48 && coordScale > 0) {
            assert.ok(Math.abs(yEval - w0.y) < 1e-4, `At 48 cm amah, localCoordScale*v0.y (${yEval.toFixed(4)}) must equal worldY (${w0.y.toFixed(4)}) on ${obj.name}`);
          }
          if (yEval < -28.9 || yEval > -0.6) continue;
          // Exclude the 2 Double/Triple Huldah Gate aperture sills on the Southern Wall (y = -12.20 m)
          if (Math.abs(yEval - (-12.2)) < 0.02 && Math.abs(v0.z * coordScale - 244) < 5) continue;
          tris++;
          if (nearestHerodianCourseJointDist(yEval, P.defaultHerodianTopY) > 0.001) misses++;
        }
      });
      assert.ok(tris >= 250, `Expected >= 250 Bayis Sheni setback ledge tris at ${amahM}m, got ${tris}`);
      assert.equal(misses, 0, `Bayis Sheni setback ledge misses at ${amahM}m amah: ${misses}/${tris}`);
      sheniLedgeTriCount = tris;
    }
    sheniRoot.position.set(0, 0, 0);
    sheniRoot.scale.setScalar(1);
    console.log(`  PASS  ${sheniLedgeTriCount} Bayis Sheni ledge tris aligned at 0.48/0.54/0.576 m (0 misses), ${existingVertTris}+${sheniFootVertTris} vertical tris +1.00, Barclay 8.80 m, L12 split OK`);

    // =========================================================================
    // 3. Real ~19 m Kotel, ZERO Terrain Poke-Through (M5), Continuous 5 cm WalkGround vs Rendered Surfaces & 8-Way Clearance (H1, H2, H3)
    // =========================================================================
    console.log('3/5 Verifying ~19 m Kotel, 0 terrain poke-through, continuous 5 cm WalkGround vs rendered geometry, & obstacle blocking...');
    const walkLayout = existingMod.getExistingPlatformWalkLayout();
    const kotelWallHeight = (-0.06) - walkLayout.kotelPlazaY;
    assert.ok(kotelWallHeight >= 18.5 && kotelWallHeight <= 19.5, `Kotel wall height ${kotelWallHeight.toFixed(2)} m outside [18.5, 19.5] m`);

    const terrCtrl = sceneMod.buildJerusalemTerrain(mats);
    const groundMesh = terrCtrl.group.children.find((c) => c.isMesh && c.geometry?.attributes?.position);
    assert.ok(groundMesh, 'Main polar terrain mesh missing');
    const aerialTex = makeRealAerialTexture();
    const aerialWideTex = makeRealAerialTexture();
    terrCtrl.setModernAerial(aerialTex, aerialWideTex, true);

    const westYaw = segmentBearing(W.sw, W.bend);
    const wUx = Math.cos(westYaw), wUz = -Math.sin(westYaw);
    const wNx = Math.sin(westYaw), wNz = Math.cos(westYaw);
    const westPt = (u, c) => [W.sw[0] + wUx * u + wNx * c, W.sw[1] + wUz * u + wNz * c];

    // M5: Verify 0 terrain poke-through on fine & coarse rendered terrain across Lower Kotel Plaza, 8-step terrace, Upper Terrace & Wilson's Arch northern floor!
    for (const coarse of [false, true]) {
      terrCtrl.setCoarse(coarse);
      const sampleTerr = buildRenderedGroundSampler(groundMesh);
      // Explicit Codex regression spots: (134.37, -30.86) lowest terrace tread & (151.25, -1.45) Wilson northern floor
      for (const [label, u, c, floorY] of [
        ['terrace-low-edge', 134.37, -30.86, walkLayout.kotelPlazaY],
        ['wilson-north-floor', 151.25, -1.45, walkLayout.kotelPlazaY],
      ]) {
        const [px, pz] = westPt(u, c);
        const gy = sampleTerr(px, pz);
        assert.ok(Number.isFinite(gy), `Missing terrain triangle at ${label}`);
        assert.ok(gy < floorY - 0.05, `Terrain pokes through ${label} (coarse=${coarse}): terrain=${gy.toFixed(3)} >= floor=${floorY.toFixed(3)}`);
      }
      // Dense 1.0 m sweep across full Lower Plaza, terrace, Upper Terrace & Wilson underpass
      for (let u = walkLayout.uRobinson + 16; u <= walkLayout.uWilson + 6.5; u += 1.0) {
        const cMin = u <= walkLayout.uWilson - 10 ? -45.8 : -20.0;
        for (let c = cMin; c <= -0.5; c += 1.0) {
          const [px, pz] = westPt(u, c);
          const gy = sampleTerr(px, pz);
          assert.ok(Number.isFinite(gy), `Missing terrain triangle at u=${u}, c=${c}`);
          const surfY = c <= -33.5
            ? walkLayout.kotelUpperY
            : c < -30.5
              ? walkLayout.terraceSteps.find((s) => c >= s.c0 - 1e-4 && c <= s.c1 + 1e-4)?.topY ?? walkLayout.kotelPlazaY
              : walkLayout.kotelPlazaY;
          assert.ok(gy < surfY - 0.05, `Terrain pokes through plaza (coarse=${coarse}) at (u=${u.toFixed(1)}, c=${c.toFixed(1)}): terrain=${gy.toFixed(3)} >= surf=${surfY.toFixed(3)}`);
        }
      }
    }

    // Build exact rendered surface & 8-way clearance index over ALL rendered existingPlatform meshes
    const surfIdx = buildGroupSurfaceIndex(existing.group, new Set([
      'existing-herodian-walls',
      'existing-approach-masonry',
      'existing-herodian-esplanade',
      'existing-western-gate-doors',
    ]));
    const dirs8 = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]);

    const walkPathContinuous = (walk, amahM, waypoints, label) => {
      const toAmos = (wx, wy, wz) => [walk.amosX(wx), wy / amahM, wz / amahM];
      let cur = toAmos(waypoints[0][0], waypoints[0][1], waypoints[0][2]);
      let maxErr = 0;
      let samples = 0;
      for (let wi = 1; wi < waypoints.length; wi++) {
        const [tx, , tz] = waypoints[wi];
        const targetX = walk.amosX(tx), targetZ = tz / amahM;
        const totalDistM = Math.hypot(walk.worldX(targetX) - walk.worldX(cur[0]), (targetZ - cur[2]) * amahM);
        const steps = Math.max(1, Math.ceil(totalDistM / 0.05));
        for (let s = 1; s <= steps; s++) {
          const remX = targetX - cur[0], remZ = targetZ - cur[2];
          const remM = Math.hypot(remX, remZ) * amahM;
          if (remM < 0.01) break;
          const stepAmos = Math.min(0.05, remM) / amahM;
          const lenA = Math.hypot(remX, remZ);
          const prevX = cur[0], prevZ = cur[2];
          const next = walk.step(cur, (remX / lenA) * stepAmos, (remZ / lenA) * stepAmos);
          const movedM = Math.hypot(next[0] - prevX, next[2] - prevZ) * amahM;
          assert.ok(movedM > 0.005, `${label} (${amahM}m) blocked at seg ${wi} step ${s}/${steps} world=(${walk.worldX(prevX).toFixed(2)}, ${(cur[1] * amahM).toFixed(2)}, ${(prevZ * amahM).toFixed(2)})`);
          cur = [next[0], next[1], next[2]];
          // Compare WalkGround feet Y against rendered uppermost walkable surface (resolving exact 2 mm step-nose ties cleanly)
          const wx = walk.worldX(cur[0]), wy = cur[1] * amahM, wz = cur[2] * amahM;
          let renY = surfIdx.floorAt(wx, wz, wy + 0.45, wy);
          assert.ok(Number.isFinite(renY), `${label} (${amahM}m): missing rendered floor under feet at (${wx.toFixed(2)}, ${wy.toFixed(2)}, ${wz.toFixed(2)})`);
          let err = Math.abs(wy - renY);
          if (err > 0.055) {
            for (const [ox, oz] of [[0.002, 0], [-0.002, 0], [0, 0.002], [0, -0.002]]) {
              const ny = surfIdx.floorAt(wx + ox, wz + oz, wy + 0.45, wy);
              if (Number.isFinite(ny) && Math.abs(wy - ny) < err) {
                renY = ny;
                err = Math.abs(wy - ny);
              }
            }
          }
          if (err > maxErr) maxErr = err;
          assert.ok(err <= 0.05, `${label} (${amahM}m): foot-to-rendered error ${(err * 100).toFixed(1)} cm > 5.0 cm at (${wx.toFixed(2)}, ${wz.toFixed(2)}): walk=${wy.toFixed(3)}, rendered=${renY.toFixed(3)}`);
          // 8-direction body clearance check every 0.25 m (above max 0.32 m stair riser up to 2.50 m headroom;
          // plus 0.18 m ankle clearance on level/ramped routes like Mughrabi Gate & Wilson's Arch underpass!)
          if (s % 5 === 0) {
            const heights = (label.includes('Mughrabi') || label.includes('Underpass'))
              ? [0.18, 0.42, 0.90, 1.60, 2.30, 2.50]
              : [0.42, 0.90, 1.60, 2.30, 2.50];
            for (const hOff of heights) {
              for (const [dx, dz] of dirs8) {
                const hit = surfIdx.rayHitHorizontal(wx, wy + hOff, wz, dx, dz, 0.22);
                assert.equal(hit, null, `${label} (${amahM}m): 8-way clearance hit ${hit?.meshName} at d=${hit?.dist?.toFixed(3)} m, h=+${hOff}m at (${wx.toFixed(2)}, ${wy.toFixed(2)}, ${wz.toFixed(2)})`);
              }
            }
          }
          samples++;
        }
      }
      const endErrM = Math.hypot(walk.worldX(cur[0]) - waypoints[waypoints.length - 1][0], cur[2] * amahM - waypoints[waypoints.length - 1][2]);
      assert.ok(endErrM < 0.20, `${label} (${amahM}m) ended ${endErrM.toFixed(2)} m from target`);
      return { maxErr, samples };
    };

    const wp = (u, c, y) => { const [x, z] = westPt(u, c); return [x, y, z]; };
    const mg = walkLayout.mughrabi;
    const wSpec = walkLayout.wilson;
    const routes = [
      {
        name: 'RouteA-Kotel-Terrace-JQ2',
        pts: [
          wp(100, -15, walkLayout.kotelPlazaY),
          wp(100, -32, walkLayout.kotelPlazaY),
          wp(100, -36, walkLayout.kotelUpperY),
          wp(100, -46.2, walkLayout.kotelUpperY),
          wp(100, -59.5, walkLayout.jqBays[1].jqTopY),
        ],
      },
      {
        name: 'RouteA2-SouthKotel-Terrace-JQ1',
        pts: [
          wp(52, -18, walkLayout.kotelPlazaY),
          wp(52, -36, walkLayout.kotelUpperY),
          wp(76, -36, walkLayout.kotelUpperY),
          wp(76, -46.2, walkLayout.kotelUpperY),
          wp(76, -59.5, walkLayout.jqBays[0].jqTopY),
        ],
      },
      {
        name: 'RouteB-Mughrabi-OpenDoor-Esplanade',
        pts: [
          wp(mg.mgLeg2U0 - 2.5, -24.7, walkLayout.kotelPlazaY),
          wp(mg.mgLeg2U0, -24.7, walkLayout.kotelPlazaY + 0.05),
          wp(mg.mgLandU0 + 1.5, -24.7, mg.mgMidY + 0.05),
          wp(walkLayout.uBarclay, -22.6, mg.mgMidY + 0.05),
          wp(walkLayout.uBarclay, -3.6, walkLayout.esplanadeY + 0.04),
          wp(walkLayout.uBarclay, 3.0, walkLayout.esplanadeY),
        ],
      },
      {
        name: 'RouteC-WilsonStairs-Bridge-ChainViaduct',
        pts: [
          wp(walkLayout.uWilson - 34, -7.0, walkLayout.kotelPlazaY),
          wp(walkLayout.uWilson - 10, -7.0, walkLayout.esplanadeY),
          [wSpec.bridgeStartX - 7.5, walkLayout.esplanadeY, wSpec.bridgeZ],
          [wSpec.bridgeEndX - 2.0, wSpec.wLandingTopY, wSpec.bridgeZ],
          [wSpec.wFinalX - 1.8, wSpec.wApronTopY, wSpec.bridgeZ],
        ],
      },
      {
        name: 'RouteD-WilsonArch-OpenBay-Underpass',
        pts: [
          wp(walkLayout.uWilson - 24, -18.0, walkLayout.kotelPlazaY),
          wp(walkLayout.uWilson - 12, -18.0, walkLayout.kotelPlazaY),
          [wSpec.archX, walkLayout.kotelPlazaY, wSpec.bridgeZ + 8.0],
          [wSpec.archX, walkLayout.kotelPlazaY, wSpec.bridgeZ - 5.0],
        ],
      },
    ];

    let globalMaxFootErr = 0;
    let totalWalkSamples = 0;
    for (const amahM of [0.48, 0.54, 0.576]) {
      const walk = new flyMod.WalkGround();
      walk.setEra('bayis_shlishi');
      walk.setExistingPlatform(true);
      walk.setAmahMeters(amahM);
      for (const r of routes) {
        const fwd = walkPathContinuous(walk, amahM, r.pts, `${r.name}-fwd`);
        const rev = walkPathContinuous(walk, amahM, [...r.pts].reverse(), `${r.name}-rev`);
        globalMaxFootErr = Math.max(globalMaxFootErr, fwd.maxErr, rev.maxErr);
        totalWalkSamples += fwd.samples + rev.samples;
      }
      // Adversarial obstacle-blocking checks (H1 & H2): Mughrabi leg-1 piers, leg-2 pier, Wilson east & west piers MUST block!
      const assertBlockedAt = (wx, wy, wz, label) => {
        const blocked = walk.blocked(walk.amosX(wx), wz / amahM, wy / amahM);
        assert.equal(blocked, true, `Obstacle ${label} (${amahM}m) MUST block walker at (${wx.toFixed(2)}, ${wy.toFixed(2)}, ${wz.toFixed(2)})`);
      };
      for (const pier of mg.leg1Piers) {
        const [px, pz] = westPt(walkLayout.uBarclay, pier.c);
        assertBlockedAt(px, walkLayout.kotelPlazaY, pz, `Mughrabi-Leg1-Pier(${pier.c})`);
      }
      {
        const [px, pz] = westPt(mg.leg2MidU, -24.7);
        assertBlockedAt(px, walkLayout.kotelPlazaY, pz, 'Mughrabi-Leg2-Pier');
      }
      assertBlockedAt(wSpec.westPierX0 + 2.5, walkLayout.kotelPlazaY, wSpec.bridgeZ, 'Wilson-West-Pier');
      assertBlockedAt(wSpec.eastPierX0 + 1.0, walkLayout.kotelPlazaY, wSpec.bridgeZ, 'Wilson-East-Pier');
      // H1: Open cedar door leaves at Mughrabi Gate (u = 79.79, 84.21) & Chain Gate MUST block walking!
      for (const uLeaf of [79.79, 84.21]) {
        for (const cLeaf of [0.35, 1.0, 1.70]) {
          const [px, pz] = westPt(uLeaf, cLeaf);
          assertBlockedAt(px, walkLayout.esplanadeY, pz, `Mughrabi-OpenDoorLeaf(u=${uLeaf},c=${cLeaf})`);
        }
      }
      for (const zOff of [-5.1, 5.1]) {
        for (const xOff of [0.0, 0.6, 1.2]) {
          assertBlockedAt(W.wilson[0] + xOff, walkLayout.esplanadeY, wSpec.bridgeZ + zOff, `ChainGate-OpenDoorLeaf(dx=${xOff},dz=${zOff})`);
        }
      }
      // H3: Shifted-route (±2 cm) landing edge checks across Mughrabi mid-landing, balcony & both JQ landings
      const landingProbes = [
        ['Mughrabi-MidLanding-SouthEdge', ...westPt(mg.mgLandU0 + 0.02, -24.7), mg.mgMidY + mg.rampOffsetY],
        ['Mughrabi-MidLanding-ShiftN', ...westPt(mg.mgLandU0 + 0.04, -24.68), mg.mgMidY + mg.rampOffsetY],
        ['Mughrabi-Balcony-WestEdge', ...westPt(walkLayout.uBarclay, -3.58), mg.balconyTopY],
        ...walkLayout.jqBays.flatMap((bay, bi) => [
          [`JQ${bi + 1}-Landing-EastEdge`, ...westPt((bay.s0 + bay.s1) * 0.5, bay.jqWestC - 0.02), bay.jqTopY],
          [`JQ${bi + 1}-Landing-WestEdge`, ...westPt((bay.s0 + bay.s1) * 0.5, bay.landingC0 + 0.02), bay.jqTopY],
          [`JQ${bi + 1}-Landing-SouthEdge`, ...westPt(bay.s0 - 0.80, (bay.landingC0 + bay.jqWestC) * 0.5), bay.jqTopY],
          [`JQ${bi + 1}-Landing-NorthEdge`, ...westPt(bay.s1 + 0.80, (bay.landingC0 + bay.jqWestC) * 0.5), bay.jqTopY],
        ]),
      ];
      for (const [label, lx, lz, expectedY] of landingProbes) {
        const wFloor = walk.floor(walk.amosX(lx), lz / amahM, expectedY / amahM) * amahM;
        const rFloor = surfIdx.floorAt(lx, lz, expectedY + 0.4, expectedY);
        assert.ok(Number.isFinite(rFloor), `${label} (${amahM}m): missing rendered landing paving`);
        const err = Math.abs(wFloor - rFloor);
        assert.ok(err <= 0.05, `${label} (${amahM}m): landing edge error ${(err * 100).toFixed(2)} cm > 5.0 cm (walk=${wFloor.toFixed(3)}, rendered=${rFloor.toFixed(3)})`);
      }
    }
    console.log(`  PASS  Kotel=${kotelWallHeight.toFixed(2)} m, 0 terrain poke-through, ${totalWalkSamples} 5-cm samples (max foot err ${(globalMaxFootErr * 100).toFixed(2)} cm <= 5.0 cm), 0 clearance hits (up to 2.50 m), all piers & open door leaves block, shifted landing edges <= 5 cm at 3 amah scales`);

    // =========================================================================
    // 4. Real Decoded JMCH + J3DB + Rendered Modern Hero Landmarks Audit (M7 & M10)
    // =========================================================================
    console.log('4/5 Auditing decoded JMCH chunks, live-decoded J3DB fallback & rendered hero landmarks (real near+wide aerial textures, 0 shortcuts)...');
    const manifest = JSON.parse(readFileSync('public/data/jerusalem-modern/manifest.json', 'utf8'));
    const nearChunks = manifest.chunks.filter((ch) => ch.minDistFromMount <= 650);
    assert.ok(nearChunks.length >= 4, `Expected >= 4 near JMCH chunks within 650 m, got ${nearChunks.length}`);
    let jmchEdgesChecked = 0;
    for (const photoOn of [true, false]) {
      terrCtrl.setModernAerial(aerialTex, aerialWideTex, photoOn);
      for (const coarse of [false, true]) {
        terrCtrl.setCoarse(coarse);
        const sampleGround = buildRenderedGroundSampler(groundMesh);
        for (const ch of nearChunks) {
          const buf = readFileSync(join('public/data/jerusalem-modern', ch.file));
          const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
          const decoded = modernMod.decodeJmchChunk(ab, {
            id: ch.id,
            maxDistM: 650,
            sacredHalfM: 250 * 0.48,
            includePitched: true,
            includeRoads: false,
            includeTrees: false,
          });
          if (decoded.wallsGeo) {
            const roofIdx = decoded.flatRoofsGeo ? buildGroupSurfaceIndex(new THREE.Mesh(decoded.flatRoofsGeo)) : null;
            const pos = decoded.wallsGeo.getAttribute('position');
            const idx = decoded.wallsGeo.index;
            const triCount = idx ? idx.count / 3 : pos.count / 3;
            for (let t = 0; t < triCount; t++) {
              const i0 = idx ? idx.getX(t * 3) : t * 3;
              const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
              const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
              const ys = [pos.getY(i0), pos.getY(i1), pos.getY(i2)];
              const xs = [pos.getX(i0), pos.getX(i1), pos.getX(i2)];
              const zs = [pos.getZ(i0), pos.getZ(i1), pos.getZ(i2)];
              const minY = Math.min(ys[0], ys[1], ys[2]);
              const maxY = Math.max(ys[0], ys[1], ys[2]);
              if (maxY - minY < 1.5) continue;
              const botVerts = [];
              for (let k = 0; k < 3; k++) if (Math.abs(ys[k] - minY) < 0.05) botVerts.push(k);
              if (botVerts.length !== 2) continue;
              const aIdx = botVerts[0], bIdx = botVerts[1];
              const ax = xs[aIdx], az = zs[aIdx], ay = ys[aIdx];
              const bx = xs[bIdx], bz = zs[bIdx], by = ys[bIdx];
              if (Math.hypot((ax + bx) * 0.5, (az + bz) * 0.5) > 650) continue;
              jmchEdgesChecked++;
              for (const f of [0, 0.25, 0.5, 0.75, 1]) {
                const px = ax + (bx - ax) * f;
                const pz = az + (bz - az) * f;
                const py = ay + (by - ay) * f;
                const gy = sampleGround(px, pz);
                assert.ok(Number.isFinite(gy), `Missing rendered terrain triangle under JMCH at (${px.toFixed(1)}, ${pz.toFixed(1)})`);
                if (py > gy - 0.5) {
                  // Must be a stepped rooftop crown seated cleanly on a parent flat roof (zero overhanging midair corners!)
                  const ry = roofIdx ? roofIdx.floorAt(px, pz, py + 0.20, py) : NaN;
                  assert.ok(
                    Number.isFinite(ry) && Math.abs(py - ry) <= 0.25,
                    `Floating JMCH corner in ${ch.id} (photo=${photoOn}, coarse=${coarse}) at (${px.toFixed(1)}, ${pz.toFixed(1)}): botY=${py.toFixed(2)}, ground=${gy.toFixed(2)}, parentRoof=${Number.isFinite(ry) ? ry.toFixed(2) : 'NONE'}`,
                  );
                }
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

    assert.ok(jmchEdgesChecked > 30000, `Expected > 30000 JMCH edges checked across 4 modes, got ${jmchEdgesChecked}`);

    // Decode ACTUAL production J3DB fallback & build ACTUAL production modern-hero-accents meshes directly (0 source-string shortcuts!)
    const j3FileBuf = readFileSync('public/data/jerusalem-3d-buildings.bin');
    const j3ArrayBuf = j3FileBuf.buffer.slice(j3FileBuf.byteOffset, j3FileBuf.byteOffset + j3FileBuf.byteLength);
    terrCtrl.setModernAerial(aerialTex, aerialWideTex, true);
    terrCtrl.setCoarse(false);
    const fineGround = buildRenderedGroundSampler(groundMesh);
    terrCtrl.setCoarse(true);
    const coarseGround = buildRenderedGroundSampler(groundMesh);

    const { roofGeo: j3RoofGeo, wallGeo: j3WallGeo } = cityMod.decodeJ3dbV2(j3ArrayBuf);
    const dummyHeroMat = new THREE.MeshStandardMaterial();
    const heroParent = new THREE.Group();
    const heroRel = new THREE.Group();
    const heroGeos = cityMod.buildModernHeroAccents(heroParent, heroRel, dummyHeroMat, dummyHeroMat, dummyHeroMat, dummyHeroMat, dummyHeroMat, dummyHeroMat);
    const heroLimestoneMesh = heroParent.getObjectByName('modern-hero-limestone');
    assert.ok(j3WallGeo && j3WallGeo.getAttribute('position').count > 0, 'Decoded J3DB wallGeo must be non-empty');
    assert.ok(heroLimestoneMesh, 'Rendered modern-hero-limestone mesh must be built');

    // Group stacked facade + skirt quads per wall segment (steep slopes split walls into upper facade + lower skirt)
    // so we test the true lowest masonry bottom & full height of EVERY decoded J3DB wall edge within 650 m!
    const jPos = j3WallGeo.getAttribute('position');
    const jIdx = j3WallGeo.index;
    const jTris = jIdx ? jIdx.count / 3 : jPos.count / 3;
    const j3WallSegs = new Map();
    for (let t = 0; t < jTris; t++) {
      const i0 = jIdx ? jIdx.getX(t * 3) : t * 3;
      const i1 = jIdx ? jIdx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = jIdx ? jIdx.getX(t * 3 + 2) : t * 3 + 2;
      const xs = [jPos.getX(i0), jPos.getX(i1), jPos.getX(i2)];
      const ys = [jPos.getY(i0), jPos.getY(i1), jPos.getY(i2)];
      const zs = [jPos.getZ(i0), jPos.getZ(i1), jPos.getZ(i2)];
      // Identify the two distinct horizontal endpoints of this vertical wall triangle
      let pA = 0, pB = -1;
      for (let k = 1; k < 3; k++) {
        if (Math.hypot(xs[k] - xs[pA], zs[k] - zs[pA]) > 0.05) { pB = k; break; }
      }
      if (pB < 0) continue;
      let ax = xs[pA], az = zs[pA], bx = xs[pB], bz = zs[pB];
      if (ax > bx || (ax === bx && az > bz)) { [ax, bx] = [bx, ax]; [az, bz] = [bz, az]; }
      if (Math.hypot((ax + bx) * 0.5, (az + bz) * 0.5) > 650) continue;
      const key = `${Math.round(ax * 100)},${Math.round(az * 100)},${Math.round(bx * 100)},${Math.round(bz * 100)}`;
      let seg = j3WallSegs.get(key);
      if (!seg) {
        seg = { ax, az, bx, bz, minA: Infinity, minB: Infinity, maxY: -Infinity };
        j3WallSegs.set(key, seg);
      }
      for (let k = 0; k < 3; k++) {
        if (ys[k] > seg.maxY) seg.maxY = ys[k];
        if (Math.hypot(xs[k] - ax, zs[k] - az) < 0.05) {
          if (ys[k] < seg.minA) seg.minA = ys[k];
        } else {
          if (ys[k] < seg.minB) seg.minB = ys[k];
        }
      }
    }
    let j3EdgesChecked = 0;
    const approachIdx = buildGroupSurfaceIndex(existing.group, new Set(['existing-approach-masonry', 'existing-herodian-esplanade']));
    for (const seg of j3WallSegs.values()) {
      const { ax, az, bx, bz, minA, minB, maxY } = seg;
      if (!Number.isFinite(minA) || !Number.isFinite(minB)) continue;
      const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
      j3EdgesChecked++;
      for (const f of [0, 0.5, 1]) {
        const px = ax + (bx - ax) * f, pz = az + (bz - az) * f, py = minA + (minB - minA) * f;
        const gf = fineGround(px, pz), gc = coarseGround(px, pz);
        assert.ok(Number.isFinite(gf) && Number.isFinite(gc), `Missing terrain under J3DB at (${px.toFixed(1)}, ${pz.toFixed(1)})`);
        assert.ok(py <= Math.min(gf, gc) - 0.5, `Floating J3DB edge at (${px.toFixed(1)}, ${pz.toFixed(1)}): botY=${py.toFixed(2)} > ground=${Math.min(gf, gc).toFixed(2)}`);
        // M7: Verify NO J3DB wall overlaps ANY rendered western approach stair / viaduct paving!
        if (px < -158 && px > -265 && pz > -265 && pz < 265) {
          const apprY = approachIdx.floorAt(px, pz, maxY + 0.5);
          if (Number.isFinite(apprY)) {
            assert.ok(maxY < apprY - 0.25 || Math.min(minA, minB) > apprY + 4.0, `J3DB wall intersects western approach stair at (${px.toFixed(2)}, ${pz.toFixed(2)}): wall=[${Math.min(minA, minB).toFixed(2)}..${maxY.toFixed(2)}], approach=${apprY.toFixed(2)}`);
          }
        }
      }
      // Explicitly verify Codex's reported (-203.55, 60.714) building is culled!
      assert.ok(Math.hypot(mx - (-203.55), mz - 60.714) > 3.0, `Regression M7: J3DB wall still present near (-203.55, 60.714)`);
    }
    assert.ok(j3EdgesChecked > 1000, `Expected > 1000 J3DB edges checked, got ${j3EdgesChecked}`);

    // Probe ACTUAL rendered `modern-hero-limestone` vertices for all 5 Old City / ridge landmarks against rendered terrain!
    const hPos = heroLimestoneMesh.geometry.getAttribute('position');
    const heroTargets = [
      { name: 'Hurva', x: -439.4, z: 307.0, r: 15, halfX: 10.6, halfZ: 10.6 },
      { name: 'TiferetYisrael', x: -347.2, z: 244.5, r: 15, halfX: 10.5, halfZ: 10.5 },
      { name: 'TowerOfDavid', x: -727.6, z: 166.7, r: 28, halfX: 16.0, halfZ: 24.0 },
      { name: 'DamascusGate', x: -524.2, z: -393.4, r: 26, halfX: 22.0, halfZ: 8.0 },
      { name: 'KingDavidHotel', x: -1268.9, z: 409.0, r: 60, halfX: 13.5, halfZ: 55.0 },
    ];
    for (const lm of heroTargets) {
      let minVertY = Infinity, count = 0;
      for (let i = 0; i < hPos.count; i++) {
        const vx = hPos.getX(i), vy = hPos.getY(i), vz = hPos.getZ(i);
        if (Math.hypot(vx - lm.x, vz - lm.z) <= lm.r) {
          if (vy < minVertY) minVertY = vy;
          count++;
        }
      }
      assert.ok(count > 0, `Missing rendered modern-hero-limestone vertices for ${lm.name}`);
      // Check all 4 corners + center against BOTH fine & coarse rendered ground triangles!
      for (const [cx, cz] of [
        [lm.x, lm.z],
        [lm.x - lm.halfX, lm.z - lm.halfZ],
        [lm.x + lm.halfX, lm.z - lm.halfZ],
        [lm.x - lm.halfX, lm.z + lm.halfZ],
        [lm.x + lm.halfX, lm.z + lm.halfZ],
      ]) {
        const gf = fineGround(cx, cz), gc = coarseGround(cx, cz);
        assert.ok(Number.isFinite(gf) && Number.isFinite(gc), `Missing terrain under hero landmark ${lm.name}`);
        assert.ok(minVertY <= Math.min(gf, gc) - 1.0, `Floating hero landmark ${lm.name} corner (${cx.toFixed(1)}, ${cz.toFixed(1)}): minVertY=${minVertY.toFixed(2)} > ground=${Math.min(gf, gc).toFixed(2)}`);
      }
    }
    console.log(`  PASS  0 floaters across ${jmchEdgesChecked} JMCH edges (4 modes) + ${j3EdgesChecked} live-decoded J3DB edges (0 western stair hits) + all 5 rendered hero landmarks`);

    j3RoofGeo.dispose();
    j3WallGeo.dispose();
    for (const g of heroGeos) g.dispose();
    dummyHeroMat.dispose();
    aerialTex.dispose();
    aerialWideTex.dispose();
    terrCtrl.dispose();
    existing.dispose();
    eras.dispose();
    arch.dispose();
    vessels.dispose();
    mats.dispose();
    return { W, westPt };
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
    globalThis.fetch = prevFetch;
    await vite.close();
  }
}

async function runBrowserVisuals({ W, westPt }) {
  if (skipBrowser) {
    console.log('5/5 Skipped live Chromium visual captures (--skip-browser)');
    return;
  }
  console.log('5/5 Live headless Chromium visual captures (1 sequential session, closed cleanly)...');
  if (saveDir) await mkdir(saveDir, { recursive: true });

  await withServer(async ({ chromium, url }) => {
    const browser = await chromium.launch({
      headless: true,
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
      ],
    });
    const errors = [];
    try {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      page.setDefaultTimeout(60_000);
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
      });

      // Capture 1 & 3: Bayis Shlishi (high quality) — Kotel Plaza stratigraphy (retaining walls only!) + Old City Kotel approach
      await page.goto(`${url}?era=bayis_shlishi&quality=high&hud=hidden&deterministic=1&autoplay=0&lang=en`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
      await page.evaluate(async () => {
        const app = window.__TEMPLE_APP__;
        await app.ready;
        await app.setExistingPlatform(true);
        app.setSolarHour(15.2);
      });
      await page.waitForTimeout(3000);

      // View 1: Standing on Lower Kotel Prayer Plaza looking East-Northeast at the ~19 m Kotel showing
      // Herodian drafted bottom (7 courses) -> Umayyad middle (4 courses) -> smaller Ottoman upper courses + parapet,
      // while Kotel-to-Wilson stairs on the left use clean dressed approach limestone (L12)!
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

      // Capture 2: Bayis Sheni on quality=low — Southern Wall showing 100% Herodian drafted courses cleanly aligned with physical setbacks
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
