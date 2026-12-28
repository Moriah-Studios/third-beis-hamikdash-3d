#!/usr/bin/env node
/**
 * Cycle 16 Track 16B — Matsynth-Inspired UV-Free 3D Solid Cross-Section Shader
 * (WebGL2 GLSL <-> WebGPU TSL parity, 0 KB textures) & Phase 3 Judean Date Palm Oases
 *
 * Adversarial behavioral verification suite:
 *  1. SOLID_CROSS_SECTION_PARAMS contract, 0 UV dependency, 0 reversed smoothstep across GLSL & WGSL.
 *  2. Analytical 3D solid continuity across 4 arbitrary oblique cut planes (0°, 33°, 47°, 68°):
 *     - Lipschitz continuous (zero seams / jumps across plane rotations)
 *     - Meaningful contrast (concentric cedar growth rings + dipping Turonian Meleke/Mizzi strata)
 *     - Strict P5 linear luminance Y >= 0.55 on ALL limestone_strata samples
 *     - Strict matte roughness bounds: cedar_cut ∈ [0.68, 0.88], limestone_strata ∈ [0.80, 0.94]
 *  3. Real builder material tagging & highDetail tier gating:
 *     - lebanonCedar / cedar / inCedar -> cedar_cut; inDark -> excluded
 *     - templeArchitecture cutStone (Sanctuary Cutaway sliced walls) -> limestone_strata
 *     - evenHaShtiyah, mountMasonry bedrockMaterial, Givati Moat bedrock (firstTempleArchaeology) -> limestone_strata
 *     - moriah-bedrock & karst-scarps (detailOpaque) -> limestone_strata + TB_SOLID_ROCK_ONLY
 *  4. Real WebGPU WGSLNodeBuilder compilation + Dawn WGSL validation (`0` diagnostics, `0` tslFallback,
 *     `0` reversed smoothstep, `0` UV reads inside solid evaluator, vertex-color parity on bedrock/foliage).
 *  5. Phase 3 Judean Date Palms strictly outside ancient Jerusalem walls (Bava Kamma 82b):
 *     - 24..40 palms planted in Lower Kidron / Ein Rogel oasis zones
 *     - 0 palms inside ancient Jerusalem walls across Bayis Rishon, Ezra, and Bayis Sheni (+20 m buffer)
 *     - 0 palms inside or crowding ANY Ten Gezeiros site, Gihon Spring, Shiloach Pool, Pilgrimage Road, or modern roads
 *  6. 3 Amah standards (0.48, 0.54, 0.576 m) × 2 terrain grids (fine, coarse) rendered-triangle grounding (P3):
 *     - 0 missing hits, 0 floating trunks, 0 buried fronds (respecting geometry.drawRange & uppermost hit)
 *  7. Track 15B Dynamic Triangle-Budget LOD Allocator & Impostor Swap + Ref-Counted Disposal:
 *     - Bucket 1 skyline priority, <= 90 m LOD-0 cutoff, immediate 1-quad judean_date_palm impostor beyond cutoff
 *     - Ref-counted impostor texture & sculpted GLB asset disposal with 0 leaks.
 *
 * Usage:
 *   node scripts/test-cycle16b-solid-cutaway-shader-palms.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import * as TWG from 'three/webgpu';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const pen = new Proxy({}, {
  get: (_, key) => (key === 'getImageData' || key === 'createImageData'
    ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
    : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
  set: () => true,
});
globalThis.document = { createElement: () => ({ width: 32, height: 32, getContext: () => pen }) };
globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };

let passed = 0;
async function check(label, fn) {
  const detail = await fn();
  passed++;
  console.log(`  PASS  ${label}${detail ? ` — ${detail}` : ''}`);
}

const smoothstep = (e0, e1, x) => {
  assert.ok(e0 < e1, `Reversed smoothstep(${e0}, ${e1})`);
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const fract = (x) => x - Math.floor(x);
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

function tbHash13(px, py, pz) {
  let x = fract(px * 0.1031), y = fract(py * 0.1031), z = fract(pz * 0.1031);
  const d = x * (z + 31.32) + y * (y + 31.32) + z * (x + 31.32);
  x += d; y += d; z += d;
  return fract((x + y) * z);
}
function tbNoise3(px, py, pz) {
  const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz);
  let fx = px - ix, fy = py - iy, fz = pz - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const n000 = tbHash13(ix, iy, iz), n100 = tbHash13(ix + 1, iy, iz);
  const n010 = tbHash13(ix, iy + 1, iz), n110 = tbHash13(ix + 1, iy + 1, iz);
  const n001 = tbHash13(ix, iy, iz + 1), n101 = tbHash13(ix + 1, iy, iz + 1);
  const n011 = tbHash13(ix, iy + 1, iz + 1), n111 = tbHash13(ix + 1, iy + 1, iz + 1);
  return mix(
    mix(mix(n000, n100, fx), mix(n010, n110, fx), fy),
    mix(mix(n001, n101, fx), mix(n011, n111, fx), fy),
    fz,
  );
}
const tbSFbm3 = (x, y, z) => tbNoise3(x, y, z) * 0.67 + tbNoise3(x * 2 + 11, y * 2 + 11, z * 2 + 11) * 0.33;

/** Exact CPU mirror of `SOLID_CROSS_SECTION_PARAMS` GLSL & WGSL evaluators (`fw = 0` analytical point evaluation). */
function evalSolidPoint(params, kind, p, wn) {
  const [px, py, pz] = p;
  if (kind === 'cedar_cut') {
    const P = params.cedar_cut;
    const ps = P.pithScale;
    const qx = Math.sin((py + 0.07 * px) * ps) / ps;
    const qy = Math.sin(pz * ps) / ps;
    const ql = Math.hypot(qx, qy);
    const r = ql + (tbSFbm3(px * P.warpFreq[0], py * P.warpFreq[1], pz * P.warpFreq[2]) - 0.5) * P.warpAmp;
    const ph = r * P.ringFreq;
    const tf = fract(ph);
    const rm = smoothstep(0, 0.2, tf) * (1 - smoothstep(0.75, 1.0, tf));
    const ry = (0.5 + 0.5 * Math.cos(P.rayCount * Math.atan2(qy, qx + 1e-6))) * smoothstep(0.03, 0.15, ql);
    const eg = smoothstep(0.4, 0.85, Math.abs(wn[0]));
    const po = tbNoise3(px * 24, py * 24, pz * 24);
    const sap = smoothstep(0.15, 0.5, r);
    const mul = (1 + (ry - 0.5) * P.rayStrength + (po - 0.5) * 0.06);
    const rgb = [0, 1, 2].map((i) => {
      const wb = mix(P.heartwood[i], P.sapwood[i], sap);
      return mix(P.latewood[i], wb, 0.38 + 0.62 * rm) * mul;
    });
    const rough = clamp(mix(P.roughMax, P.roughMin, rm) + eg * P.endGrainRoughBoost, P.roughMin, P.roughMax);
    return { rgb, rough };
  }
  const P = params.limestone_strata;
  const dp = P.dip;
  const hc = smoothstep(0.55, 0.85, Math.abs(wn[1]));
  const wp = tbSFbm3(px * P.warpFreq, py * P.warpFreq, pz * P.warpFreq) - 0.5;
  const bd = (px * dp[0] + py * dp[1] + pz * dp[2]) * P.strataFreq + wp * P.warpAmp
    + hc * Math.sin((px * 0.42 - pz * 0.91) * 2.4 + wp * 2.2) * 0.65;
  const sl = 0.5 + 0.5 * Math.sin(bd * 2 + 0.5 * Math.sin(bd));
  const fn = 0.5 + 0.5 * Math.sin(bd * P.fineFreq + tbNoise3(px * 2, py * 2, pz * 2) * 1.5);
  const st = sl * 0.75 + fn * 0.25;
  const ch = smoothstep(P.chertThresh[0], P.chertThresh[1], 0.5 + 0.5 * Math.sin(bd * 1.5 + 1))
    * smoothstep(0.5, 0.75, tbNoise3(px * P.chertFreq, py * 5, pz * P.chertFreq));
  const gr = tbNoise3(px * 12, py * 12, pz * 12);
  let rgb = [0, 1, 2].map((i) => mix(mix(P.mizzi[i], P.meleke[i], st), P.chert[i], ch * 0.5) * (1 + (gr - 0.5) * 0.06));
  const y = luma(rgb);
  const scale = Math.max(1, P.lumaFloor / Math.max(y, 1e-4));
  rgb = rgb.map((v) => v * scale);
  const rough = clamp(mix(P.roughMax, P.roughMin, sl) + ch * 0.04, P.roughMin, P.roughMax);
  // Tangent-projected normal perturbation amplitude (verifies L1 horizontal cut-plane craft)
  const bcos = Math.cos(bd * 2) * P.bedNormalAmp;
  const vert = 1 - smoothstep(0.45, 0.8, Math.abs(wn[1]));
  const ccos = Math.cos((px + pz) * P.chiselFreq + py * 12) * P.chiselAmp * vert;
  const hcos = Math.cos((px - pz) * (P.chiselFreq * 0.75)) * (P.chiselAmp * 0.82) * hc;
  const gwx = (dp[0] + 0.42 * hc * 0.85) * bcos + 0.6 * ccos + 0.7 * hcos;
  const gwy = dp[1] * bcos + 0.4 * ccos;
  const gwz = (dp[2] - 0.91 * hc * 0.85) * bcos + 0.6 * ccos - 0.7 * hcos;
  const gdot = gwx * wn[0] + gwy * wn[1] + gwz * wn[2];
  const dnLen = Math.hypot(gwx - wn[0] * gdot, gwy - wn[1] * gdot, gwz - wn[2] * gdot);
  return { rgb, rough, dnLen };
}

/** Spatial triangle lookup respecting geometry.drawRange & uppermost rendered triangle (P3). */
function buildTerrainTriLookup(mesh) {
  const pos = mesh.geometry.attributes.position;
  const idx = mesh.geometry.index;
  const rawCount = idx ? idx.count : pos.count;
  const start = mesh.geometry.drawRange?.start ?? 0;
  const rangeCount = Math.min(rawCount - start, mesh.geometry.drawRange?.count ?? rawCount);
  const triCount = Math.floor(rangeCount / 3);
  const CELL = 20;
  const grid = new Map();
  const tris = [];
  for (let t = 0; t < triCount; t++) {
    const off = start + t * 3;
    const i0 = idx ? idx.getX(off) : off;
    const i1 = idx ? idx.getX(off + 1) : off + 1;
    const i2 = idx ? idx.getX(off + 2) : off + 2;
    const ax = pos.getX(i0), ay = pos.getY(i0), az = pos.getZ(i0);
    const bx = pos.getX(i1), by = pos.getY(i1), bz = pos.getZ(i1);
    const cx = pos.getX(i2), cy = pos.getY(i2), cz = pos.getZ(i2);
    const minX = Math.min(ax, bx, cx), maxX = Math.max(ax, bx, cx);
    const minZ = Math.min(az, bz, cz), maxZ = Math.max(az, bz, cz);
    if (maxX < -120 || minX > 280 || maxZ < 480 || minZ > 1080) continue;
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
}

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

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
try {
  const [
    shadersMod, tslMod, texMod, sceneMod, archMod, vesselsMod, firstArchMod, erasMod,
    visMod, ornamentMod, wallsMod, tenMod, tunnelMod, cityMod, unitsMod, roadMod,
  ] = await Promise.all([
    vite.ssrLoadModule('/src/materials/shaders.ts'),
    vite.ssrLoadModule('/src/materials/tslShaders.ts'),
    vite.ssrLoadModule('/src/materials/textures.ts'),
    vite.ssrLoadModule('/src/engine/scene.ts'),
    vite.ssrLoadModule('/src/builders/templeArchitecture.ts'),
    vite.ssrLoadModule('/src/builders/sacredVessels.ts'),
    vite.ssrLoadModule('/src/builders/firstTempleArchaeology.ts'),
    vite.ssrLoadModule('/src/builders/templeEras.ts'),
    vite.ssrLoadModule('/src/engine/visibility.ts'),
    vite.ssrLoadModule('/src/builders/sculptedOrnamentLoader.ts'),
    vite.ssrLoadModule('/src/builders/jerusalemWalls.ts'),
    vite.ssrLoadModule('/src/data/tenGezeiros.ts'),
    vite.ssrLoadModule('/src/data/chizkiyahuTunnel.ts'),
    vite.ssrLoadModule('/src/builders/jerusalemCity.ts'),
    vite.ssrLoadModule('/src/data/units.ts'),
    vite.ssrLoadModule('/src/engine/steppedRoad.ts'),
  ]);

  console.log('\n=== 1/4 UV-Free 3D Solid Cross-Section Shader (GLSL, Continuity, P5 Luminance & Matte Roughness) ===');

  await check('SOLID_CROSS_SECTION_PARAMS contract, 0 UV dependency & 0 reversed smoothstep in GLSL', async () => {
    const { SOLID_CROSS_SECTION_PARAMS, GLSL_SOLID_PARS, GLSL_SOLID_EVAL } = shadersMod;
    assert.ok(SOLID_CROSS_SECTION_PARAMS.cedar_cut && SOLID_CROSS_SECTION_PARAMS.limestone_strata);
    assert.equal(SOLID_CROSS_SECTION_PARAMS.cedar_cut.roughMin, 0.68);
    assert.equal(SOLID_CROSS_SECTION_PARAMS.cedar_cut.roughMax, 0.88);
    assert.equal(SOLID_CROSS_SECTION_PARAMS.limestone_strata.roughMin, 0.80);
    assert.equal(SOLID_CROSS_SECTION_PARAMS.limestone_strata.roughMax, 0.94);
    assert.ok(SOLID_CROSS_SECTION_PARAMS.limestone_strata.lumaFloor >= 0.55);

    const glsl = `${GLSL_SOLID_PARS}\n${GLSL_SOLID_EVAL}`;
    // Zero UV dependency
    assert.ok(!/\bv?MapUv\b|\bvUv\b|\buv\b|\btexture2D\b/.test(glsl), 'GLSL solid cross-section must have ZERO UV or texture reads');
    // Zero reversed smoothstep (expand macro S -> smoothstep for verification)
    const expanded = glsl.replace(/\bS\(/g, 'smoothstep(');
    const re = /smoothstep\(\s*(-?(?:\d+\.?\d*|\.\d+))\s*,\s*(-?(?:\d+\.?\d*|\.\d+))\s*,/g;
    let count = 0, m;
    while ((m = re.exec(expanded))) {
      assert.ok(parseFloat(m[1]) < parseFloat(m[2]), `GLSL reversed smoothstep: ${m[0]}`);
      count++;
    }
    assert.ok(count >= 12, `Expected >= 12 validated smoothstep calls in GLSL, got ${count}`);
    return `0 UV/texture reads, ${count} smoothstep calls verified ascending`;
  });

  await check('Oblique cut-plane 3D continuity (0°, 33°, 47°, 68°), P5 Y >= 0.55 luminance & matte roughness bounds', async () => {
    const P = shadersMod.SOLID_CROSS_SECTION_PARAMS;
    const angles = [0, 33, 47, 68].map((d) => (d * Math.PI) / 180);
    let maxCedarJump = 0, maxStoneJump = 0;
    let minStoneY = Infinity, maxStoneY = 0;
    let minCedarR = Infinity, maxCedarR = 0;
    let minStoneR = Infinity, maxStoneR = 0;
    let cedarLumaMin = Infinity, cedarLumaMax = 0;
    let totalSamples = 0;

    for (const ang of angles) {
      const n = new THREE.Vector3(Math.cos(ang), Math.sin(ang) * 0.65, Math.sin(ang) * 0.76).normalize();
      const up = Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const uAxis = new THREE.Vector3().crossVectors(up, n).normalize();
      const vAxis = new THREE.Vector3().crossVectors(n, uAxis).normalize();
      const wn = [n.x, n.y, n.z];
      const step = 0.004; // 4 mm coarse sweep + 0.5 mm refinement check for true Lipschitz continuity
      for (const vOff of [-0.6, 0.0, 0.75]) {
        let prevCedar = null, prevStone = null, prevPt = null;
        for (let s = -1.2; s <= 1.2; s += step) {
          const pt = [
            -42 + uAxis.x * s + vAxis.x * vOff,
            19.6 + uAxis.y * s + vAxis.y * vOff,
            6.5 + uAxis.z * s + vAxis.z * vOff,
          ];
          const c = evalSolidPoint(P, 'cedar_cut', pt, wn);
          const l = evalSolidPoint(P, 'limestone_strata', pt, wn);
          totalSamples++;

          const cY = luma(c.rgb), lY = luma(l.rgb);
          if (cY < cedarLumaMin) cedarLumaMin = cY;
          if (cY > cedarLumaMax) cedarLumaMax = cY;
          if (lY < minStoneY) minStoneY = lY;
          if (lY > maxStoneY) maxStoneY = lY;
          if (c.rough < minCedarR) minCedarR = c.rough;
          if (c.rough > maxCedarR) maxCedarR = c.rough;
          if (l.rough < minStoneR) minStoneR = l.rough;
          if (l.rough > maxStoneR) maxStoneR = l.rough;

          assert.ok(lY >= 0.55, `P5 violation: limestone_strata Y=${lY.toFixed(4)} < 0.55 at ${pt}`);
          assert.ok(c.rough >= 0.68 && c.rough <= 0.88, `cedar_cut roughness ${c.rough} out of [0.68, 0.88]`);
          assert.ok(l.rough >= 0.80 && l.rough <= 0.94, `limestone_strata roughness ${l.rough} out of [0.80, 0.94]`);

          if (prevCedar && prevPt) {
            // Refine at 0.5 mm (1/8 step) whenever a steep ring/strata edge is crossed to prove zero jump discontinuity
            const dcCoarse = Math.hypot(c.rgb[0] - prevCedar[0], c.rgb[1] - prevCedar[1], c.rgb[2] - prevCedar[2]);
            const dlCoarse = Math.hypot(l.rgb[0] - prevStone[0], l.rgb[1] - prevStone[1], l.rgb[2] - prevStone[2]);
            if (dcCoarse > 0.04 || dlCoarse > 0.02) {
              let pc = prevCedar, pl = prevStone;
              for (let k = 1; k <= 8; k++) {
                const t = k / 8;
                const mp = [mix(prevPt[0], pt[0], t), mix(prevPt[1], pt[1], t), mix(prevPt[2], pt[2], t)];
                const mc = evalSolidPoint(P, 'cedar_cut', mp, wn);
                const ml = evalSolidPoint(P, 'limestone_strata', mp, wn);
                const dc = Math.hypot(mc.rgb[0] - pc[0], mc.rgb[1] - pc[1], mc.rgb[2] - pc[2]);
                const dl = Math.hypot(ml.rgb[0] - pl[0], ml.rgb[1] - pl[1], ml.rgb[2] - pl[2]);
                if (dc > maxCedarJump) maxCedarJump = dc;
                if (dl > maxStoneJump) maxStoneJump = dl;
                pc = mc.rgb; pl = ml.rgb;
              }
            } else {
              if (dcCoarse > maxCedarJump) maxCedarJump = dcCoarse;
              if (dlCoarse > maxStoneJump) maxStoneJump = dlCoarse;
            }
          }
          prevCedar = c.rgb;
          prevStone = l.rgb;
          prevPt = pt;
        }
      }
    }
    assert.ok(maxCedarJump < 0.045, `cedar_cut discontinuity across oblique cut plane (0.5 mm step): maxJump=${maxCedarJump.toFixed(4)}`);
    assert.ok(maxStoneJump < 0.025, `limestone_strata discontinuity across oblique cut plane (0.5 mm step): maxJump=${maxStoneJump.toFixed(4)}`);
    assert.ok(cedarLumaMax - cedarLumaMin >= 0.11, `cedar_cut growth-ring contrast too flat (${(cedarLumaMax - cedarLumaMin).toFixed(3)})`);
    assert.ok(maxStoneY - minStoneY >= 0.12, `limestone_strata bedding contrast too flat (${(maxStoneY - minStoneY).toFixed(3)})`);
    // M2: verify ALL fwidth() calls in GLSL_SOLID_EVAL are hoisted into uniform control flow before `if(sf>.005)`
    const ifIdx = shadersMod.GLSL_SOLID_EVAL.indexOf('if(sf>.005)');
    assert.ok(ifIdx > 0, 'GLSL_SOLID_EVAL missing fade guard');
    assert.ok(!shadersMod.GLSL_SOLID_EVAL.slice(ifIdx).includes('fwidth('), 'M2: GLSL_SOLID_EVAL must hoist all fwidth() calls before if(sf>.005)');
    // L1: horizontal cutStone slab (1.78 m across z ∈ [4.94, 6.72], y = 24.48, wn = [0,1,0]) must show clear strata + normal craft
    let hMinY = Infinity, hMaxY = -Infinity, hMaxDn = 0;
    for (let i = 0; i < 60; i++) {
      const s = evalSolidPoint(P, 'limestone_strata', [-50 + i * 0.12, 24.48, 4.94 + (i / 59) * 1.78], [0, 1, 0]);
      const y = luma(s.rgb);
      if (y < hMinY) hMinY = y;
      if (y > hMaxY) hMaxY = y;
      if (s.dnLen > hMaxDn) hMaxDn = s.dnLen;
    }
    assert.ok(hMaxY - hMinY >= 0.10, `L1: horizontal cutStone strata contrast too flat (${(hMaxY - hMinY).toFixed(3)})`);
    assert.ok(hMaxDn >= 0.030, `L1: horizontal cutStone normal relief too weak (${hMaxDn.toFixed(4)})`);
    return `${totalSamples} samples across 4 oblique planes; cedar Δmax=${maxCedarJump.toFixed(3)} R∈[${minCedarR.toFixed(2)},${maxCedarR.toFixed(2)}]; stone Y∈[${minStoneY.toFixed(3)},${maxStoneY.toFixed(3)}]>=0.55 Δmax=${maxStoneJump.toFixed(3)} R∈[${minStoneR.toFixed(2)},${maxStoneR.toFixed(2)}] horizDn=${hMaxDn.toFixed(3)}`;
  });

  await check('Real builder material tagging (H2 dedicated cutCedar, M1 rock-only strata, L2 tiled consistency, 0 Mishkan/bridge/tree bleed)', async () => {
    const mats = texMod.createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 8, maxTextureSize: 4096 } }, 'high');
    // H2: global lebanonCedar must NEVER carry cedar_cut (protects Mishkan Atzei Shittim, bridges, doors, coffers)
    assert.equal(mats.lebanonCedar.userData.tbSolidCrossSection, undefined, 'H2: global lebanonCedar must NOT carry cedar_cut');
    assert.ok(!mats.lebanonCedar.defines || !('TB_SOLID_CEDAR_CUT' in mats.lebanonCedar.defines), 'H2: global lebanonCedar must NOT define TB_SOLID_CEDAR_CUT');
    assert.equal(mats.evenHaShtiyah.userData.tbSolidCrossSection, 'limestone_strata');
    assert.equal(mats.jerusalemLimestone.userData.tbSolidCrossSection, undefined, 'Base dressed ashlar must NOT overwrite vertical courses');

    const assertSolidBound = (m, kind, label) => {
      const wantDef = kind === 'cedar_cut' ? 'TB_SOLID_CEDAR_CUT' : 'TB_SOLID_LIMESTONE_STRATA';
      assert.ok(m.defines && wantDef in m.defines, `${label}: missing WebGL2 define ${wantDef} (dropped by .clone()?)`);
      const u = {};
      m.onBeforeCompile?.({ uniforms: u, vertexShader: '', fragmentShader: '#include <lights_physical_fragment>' }, {});
      assert.ok('uTbHighDetail' in u, `${label}: missing uTbHighDetail uniform binding`);
    };

    // L2: tiled() must keep GLSL defines & TSL metadata 100% consistent
    const tiledRock = mats.tiled('evenHaShtiyah', 2, 2);
    assert.equal(tiledRock.userData.tbSolidCrossSection, 'limestone_strata', 'L2: tiled evenHaShtiyah must keep TSL metadata');
    assertSolidBound(tiledRock, 'limestone_strata', 'L2/tiled(evenHaShtiyah)');
    const tiledCedar = mats.tiled('lebanonCedar', 2, 2);
    assert.equal(tiledCedar.userData.tbSolidCrossSection, undefined, 'L2: tiled lebanonCedar must have no solid metadata');
    assert.ok(!tiledCedar.defines || !('TB_SOLID_CEDAR_CUT' in tiledCedar.defines), 'L2: tiled lebanonCedar must have no solid define');

    // H2: Sanctuary dedicated cutCedar strictly on sliced cutaway beams; 0 intact doors/coffers/inDark
    const arch = archMod.buildTempleArchitecture(mats);
    let cutCedarCount = 0, cutStoneCount = 0, badCedarMeshes = [];
    arch.group.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [o.material].flat()) {
        if (!m) continue;
        if (m.userData?.tbSolidCrossSection === 'cedar_cut') {
          assertSolidBound(m, 'cedar_cut', `${o.name}/${m.name}`);
          if (!/cutCedar/.test(o.name)) badCedarMeshes.push(`${o.name}/${m.name}`);
          cutCedarCount++;
        }
        if (m.userData?.tbSolidCrossSection === 'limestone_strata' && /jerusalemLimestone/.test(m.name)) {
          assertSolidBound(m, 'limestone_strata', `${o.name}/${m.name}`);
          cutStoneCount++;
        }
      }
    });
    assert.ok(cutCedarCount > 0, 'Expected Sanctuary Cutaway sliced cedar beams (cutCedar) tagged with cedar_cut');
    assert.deepEqual(badCedarMeshes, [], `H2: intact non-cutaway timber must NOT carry cedar_cut: ${badCedarMeshes.join(', ')}`);
    assert.ok(cutStoneCount > 0, 'Expected Sanctuary Cutaway sliced stone walls (cutStone) tagged with limestone_strata');

    // H2: 0 Givati bridge/timber meshes carry cedar_cut; Givati bedrock still carries limestone_strata
    const givati = firstArchMod.buildFirstTempleArchaeology(mats);
    let givatiStrata = 0, givatiCedarCut = 0;
    givati.group.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [o.material].flat()) {
        if (m?.userData?.tbSolidCrossSection === 'limestone_strata') {
          assertSolidBound(m, 'limestone_strata', `givati/${m.name}`);
          givatiStrata++;
        }
        if (m?.userData?.tbSolidCrossSection === 'cedar_cut') givatiCedarCut++;
      }
    });
    assert.ok(givatiStrata >= 3, `Expected Givati Moat & Iron Age carved bedrock meshes tagged with limestone_strata, got ${givatiStrata}`);
    assert.equal(givatiCedarCut, 0, `H2: Givati bridge planks/stringers must NOT carry cedar_cut (got ${givatiCedarCut})`);

    // H2: 0 Mishkan meshes (including Aron Atzei Shittim & boards!) carry cedar_cut
    const vessels = vesselsMod.buildSacredVessels(mats);
    const eras = erasMod.buildTempleEras(mats, [arch.group, vessels.group]);
    await eras.setEra('mishkan');
    let mishkanCedarCut = 0;
    for (const root of [eras.group, vessels.group]) {
      root.traverse((o) => {
        if (!o.isMesh) return;
        for (const m of [o.material].flat()) {
          if (m?.userData?.tbSolidCrossSection === 'cedar_cut' || (m?.defines && 'TB_SOLID_CEDAR_CUT' in m.defines)) mishkanCedarCut++;
        }
      });
    }
    assert.equal(mishkanCedarCut, 0, `H2: Mishkan Atzei Shittim / Aron / boards must have ZERO cedar_cut overrides (got ${mishkanCedarCut})`);
    eras.dispose();
    vessels.dispose?.();

    // M1: Rocks use dedicated hillside-rock-opaque (limestone_strata); distant olive/cypress trunks stay untouched!
    const terrain = sceneMod.buildJerusalemTerrain(mats, makeSkyUniforms(), { vegetation: 1, keepClear: sceneMod.inHillClearing });
    const moriah = terrain.group.getObjectByName('moriah-bedrock');
    assert.ok(moriah && moriah.material.name === 'hillside-rock-opaque' && moriah.material.userData?.tbSolidCrossSection === 'limestone_strata',
      'M1: moriah-bedrock must use dedicated hillside-rock-opaque with limestone_strata');
    assertSolidBound(moriah.material, 'limestone_strata', 'moriah-bedrock');
    for (const rockLayer of ['karst-scarps', 'outcrops', 'talus-scree']) {
      const grp = terrain.group.getObjectByName(rockLayer);
      assert.ok(grp && grp.children.length > 0, `Missing rock layer ${rockLayer}`);
      for (const c of grp.children) {
        if (!c.isInstancedMesh) continue;
        assert.equal(c.material.name, 'hillside-rock-opaque', `M1: ${rockLayer} must use hillside-rock-opaque`);
        assertSolidBound(c.material, 'limestone_strata', rockLayer);
      }
    }
    for (const treeLayer of ['olives-far', 'cypress-far', 'olives-near', 'cypress-near']) {
      const grp = terrain.group.getObjectByName(treeLayer);
      assert.ok(grp && grp.children.length > 0, `Missing tree layer ${treeLayer}`);
      for (const c of grp.children) {
        if (!c.isInstancedMesh) continue;
        assert.equal(c.material.userData?.tbSolidCrossSection, undefined, `M1: ${treeLayer} tree trunks must NOT carry limestone_strata`);
        assert.ok(!c.material.defines || !('TB_SOLID_LIMESTONE_STRATA' in c.material.defines), `M1: ${treeLayer} must NOT define TB_SOLID_LIMESTONE_STRATA`);
      }
    }

    arch.dispose?.();
    for (const d of givati.disposables) d.dispose();
    terrain.dispose();
    mats.dispose();
    return `cutCedar=${cutCedarCount} (0 Mishkan, 0 Givati, 0 intact cedar), cutStone=${cutStoneCount}, Givati bedrock=${givatiStrata}, rocks=dedicated strata (0 tree bark bleed), tiled() synced`;
  });

  console.log('\n=== 2/4 WebGPU TSL Parity, WGSLNodeBuilder & Dawn WGSL Validation ===');

  await check('WGSLNodeBuilder builds 6 solid cross-section material paths with 0 tslFallback, 0 reversed smoothstep & Dawn validation', async () => {
    const mats = texMod.createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 8, maxTextureSize: 4096 } }, 'high');
    const terrain = sceneMod.buildJerusalemTerrain(mats, makeSkyUniforms(), { vegetation: 1, keepClear: sceneMod.inHillClearing });
    const arch = archMod.buildTempleArchitecture(mats);

    const bridge = tslMod.createTslSceneBridge({ skyUniforms: makeSkyUniforms() });
    const testScene = new THREE.Scene();
    const sun = new THREE.DirectionalLight(0xfff4df, 4.0);
    sun.position.set(40, 60, 30);
    testScene.add(sun);

    const standaloneCedar = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      shadersMod.enableSolidCrossSection(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), 'cedar_cut'),
    );
    const standaloneStone = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      shadersMod.enableSolidCrossSection(new THREE.MeshStandardMaterial({ color: 0xf0e4ce, roughness: 0.9 }), 'limestone_strata'),
    );
    const shtiyahMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats.evenHaShtiyah);

    let cutStoneMesh = null;
    let cutCedarMesh = null;
    arch.group.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material)) return;
      if (!cutStoneMesh && o.material?.userData?.tbSolidCrossSection === 'limestone_strata' && /jerusalemLimestone/.test(o.material.name)) {
        cutStoneMesh = o;
      }
      if (!cutCedarMesh && o.material?.userData?.tbSolidCrossSection === 'cedar_cut' && /cutCedar/.test(o.name)) {
        cutCedarMesh = o;
      }
    });
    assert.ok(cutStoneMesh, 'Must locate real Sanctuary cutStone mesh');
    assert.ok(cutCedarMesh, 'Must locate real Sanctuary cutCedar mesh');
    const moriah = terrain.group.getObjectByName('moriah-bedrock');
    assert.ok(moriah, 'Must locate real moriah-bedrock mesh');
    const outcrops = terrain.group.getObjectByName('outcrops')?.children?.[0];
    assert.ok(outcrops && outcrops.isInstancedMesh && outcrops.instanceColor, 'Must locate instanced outcrops with instanceColor');

    const targets = [
      ['standaloneCedar', standaloneCedar, 'solidCedarEval'],
      ['standaloneStone', standaloneStone, 'solidLimestoneEval'],
      ['evenHaShtiyah', shtiyahMesh, 'solidLimestoneEval'],
      ['sanctuaryCutCedar', cutCedarMesh, 'solidCedarEval'],
      ['sanctuaryCutStone', cutStoneMesh, 'solidLimestoneEval'],
      ['moriahBedrock', moriah, 'solidLimestoneEval'],
      ['instancedOutcrop', outcrops, 'solidLimestoneEval'],
    ];

    for (const [, m] of targets) {
      if (!m.parent) testScene.add(m);
      bridge.upgradeObject(m);
    }
    bridge.syncFrame();

    const stubGpu = new TWG.WebGPURenderer({
      canvas: { width: 64, height: 64, style: {}, addEventListener() {}, removeEventListener() {} },
    });
    stubGpu.hasCompatibility = () => true;
    stubGpu._bindings = { getSharedBindGroup: (g) => g };
    const cam = new THREE.PerspectiveCamera();
    const lightsNode = new TWG.LightsNode().setLights([sun]);

    const compiledWgsl = [];
    for (const [label, mesh, expectedFn] of targets) {
      assert.ok(mesh.material.isNodeMaterial, `${label}: must upgrade to TSL NodeMaterial`);
      assert.ok(!mesh.material.userData?.tslFallback, `${label}: must NOT set tslFallback`);
      const builder = stubGpu.backend.createNodeBuilder(mesh, stubGpu);
      builder.camera = cam;
      builder.scene = testScene;
      builder.lightsNode = lightsNode;
      builder.build();
      const wgsl = `${builder.vertexShader}\n${builder.fragmentShader}`;
      assert.ok(wgsl.includes(expectedFn), `${label}: compiled WGSL missing ${expectedFn}`);
      // Zero reversed smoothstep
      const re = /smoothstep\(\s*(-?(?:\d+\.?\d*|\.\d+))\s*,\s*(-?(?:\d+\.?\d*|\.\d+))\s*,/g;
      let match;
      while ((match = re.exec(wgsl))) {
        assert.ok(parseFloat(match[1]) < parseFloat(match[2]), `${label}: WGSL reversed smoothstep ${match[0]}`);
      }
      // Verify the solid evaluator function itself has zero UV references
      const fnIdx = wgsl.indexOf(`fn ${expectedFn}`);
      assert.ok(fnIdx >= 0);
      const fnBody = wgsl.slice(fnIdx, wgsl.indexOf('\n}', fnIdx) + 2);
      assert.ok(!/\buv\b|\bvUv\b|\btextureSample\b/.test(fnBody), `${label}: ${expectedFn} must have ZERO UV or texture reads`);
      if (label === 'instancedOutcrop') {
        assert.ok(/vInstanceColor|instanceColor/i.test(wgsl), 'H1: instancedOutcrop WGSL must compensate for instanceColor');
      }
      compiledWgsl.push({ label, vert: builder.vertexShader, frag: builder.fragmentShader });
    }

    // Live headless Chromium GPU checks: Dawn WGSL validation, H1/M2 WebGL2<->WebGPU pixel readback parity,
    // M3 74 m date palm silhouette continuity (< 12% cov, <= 4 px height), and M4 rejected lazy chunk fallback!
    let gpuSummary = 'skipped (playwright unavailable)';
    const loadPlaywright = async () => {
      try { return await import('playwright'); } catch {
        for (const p of [process.env.PLAYWRIGHT_MODULE, path.join(os.homedir(), '.local/share/mise/installs/npm-playwright/latest/node_modules/playwright/index.mjs')]) {
          if (p && fs.existsSync(p)) return await import(pathToFileURL(p).href);
        }
        throw new Error('playwright unavailable');
      }
    };
    const devVite = await createServer({
      server: { port: 0, strictPort: false },
      logLevel: 'silent',
      plugins: [{
        name: 'cycle16b-test-imports',
        resolveId(id) { if (id === '/__cycle16b_deps.ts') return '\0__cycle16b_deps.ts'; },
        load(id) {
          if (id === '\0__cycle16b_deps.ts') {
            return `export * as THREE from 'three';\nexport * as TWGPU from 'three/webgpu';\n`;
          }
        },
      }],
    });
    await devVite.listen();
    const devUrl = `http://127.0.0.1:${devVite.httpServer.address().port}/`;
    try {
      const { chromium } = await loadPlaywright();
      const browser = await chromium.launch({
        headless: true,
        args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
      });
      try {
        const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
        await page.goto(devUrl, { waitUntil: 'domcontentloaded' });

        // 1) Dawn WGSL compilation check (0 errors)
        const dawnRes = await page.evaluate(async (shaders) => {
          if (!navigator.gpu) return { ok: false, reason: 'no navigator.gpu' };
          const adapter = await navigator.gpu.requestAdapter() ?? await navigator.gpu.requestAdapter({ forceFallbackAdapter: true });
          if (!adapter) return { ok: false, reason: 'no WebGPU adapter' };
          const device = await adapter.requestDevice();
          const errors = [];
          for (const s of shaders) {
            for (const [stage, code] of [['vert', s.vert], ['frag', s.frag]]) {
              const mod = device.createShaderModule({ code });
              const info = await mod.getCompilationInfo();
              for (const msg of info.messages) {
                if (msg.type === 'error') errors.push(`${s.label}:${stage}:${msg.lineNum}: ${msg.message}`);
              }
            }
          }
          device.destroy();
          return { ok: true, count: shaders.length * 2, errors };
        }, compiledWgsl);
        if (dawnRes.ok) assert.deepEqual(dawnRes.errors, [], `Dawn WGSL diagnostics:\n${dawnRes.errors.join('\n')}`);

        // 2) Live GPU WebGL2 <-> WebGPU pixel parity (H1 instanced rock + dynamic color, M2 wide cedar + stone, M1 olive bark)
        //    AND M3 74 m date palm silhouette continuity across procedural, lite, hd vs impostor!
        const parityAndPalm = await page.evaluate(async () => {
          const { THREE: T, TWGPU } = await import('/__cycle16b_deps.ts');
          const { enableSolidCrossSection, SHARED_DETAIL_MAPS } = await import('/src/materials/shaders.ts');
          const { createTslSceneBridge } = await import('/src/materials/tslShaders.ts');
          const { createMaterialLibrary } = await import('/src/materials/textures.ts');
          const { buildJerusalemTerrain, inHillClearing } = await import('/src/engine/scene.ts');
          const { loadHeroAsset, disposeHeroAsset } = await import('/src/engine/assetLibrary.ts');
          const { extractLeafCards, dressLeafCards } = await import('/src/builders/sculptedLeafCards.ts');
          const { createSculptedAssetSwapper } = await import('/src/builders/sculptedOrnamentLoader.ts');
          const { createHemiImpostorQuadGeometry, createHemiImpostorMaterial, loadHemiImpostorAtlasPair } = await import('/src/builders/jerusalemCity.ts');

          SHARED_DETAIL_MAPS.highDetail.value = 1;
          const W = 128, H = 128;
          const glCanvas = document.createElement('canvas');
          const glR = new T.WebGLRenderer({ canvas: glCanvas, antialias: false, preserveDrawingBuffer: true });
          glR.setSize(W, H, false);
          glR.toneMapping = T.NoToneMapping;
          glR.outputColorSpace = T.LinearSRGBColorSpace;
          glR.setClearColor(0x000000, 1);

          let gpuR = null;
          let gpuRt = null;
          if (navigator.gpu) {
            const gpuCanvas = document.createElement('canvas');
            document.body.appendChild(gpuCanvas);
            gpuR = new TWGPU.WebGPURenderer({ canvas: gpuCanvas, antialias: false });
            gpuR.setSize(W, H, false);
            gpuR.toneMapping = T.NoToneMapping;
            gpuR.outputColorSpace = T.LinearSRGBColorSpace;
            gpuR.setClearColor(0x000000, 1);
            await gpuR.init();
            gpuRt = new T.RenderTarget(W, H, { type: T.UnsignedByteType, format: T.RGBAFormat });
          }

          const skyU = {
            uTime: { value: 0 }, uSunDirection: { value: new T.Vector3(0.4, 0.85, 0.35).normalize() },
            uGlowDirection: { value: new T.Vector3(0.4, 0.85, 0.35).normalize() },
            uSunRadiance: { value: new T.Color(1, 0.96, 0.9) }, uZenith: { value: new T.Color(0.2, 0.4, 0.8) },
            uMiddle: { value: new T.Color(0.4, 0.6, 0.9) }, uHorizonSun: { value: new T.Color(1, 0.9, 0.7) },
            uHorizonAnti: { value: new T.Color(0.7, 0.8, 0.9) }, uGlow: { value: new T.Color(1, 0.8, 0.5) },
            uCloudLit: { value: new T.Color(1, 1, 1) }, uCloudShade: { value: new T.Color(0.5, 0.5, 0.6) },
            uMist: { value: new T.Vector4(0.8, 0.7, 0.6, 0.0001) }, uCloudCover: { value: 0 },
            uStars: { value: 0 }, uDisc: { value: new T.Vector3(24, 0.013, 0) }, uClouds: { value: 0 },
          };

          const readGl = (scene, cam) => {
            glR.render(scene, cam);
            const gl = glR.getContext();
            const buf = new Uint8Array(W * H * 4);
            gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
            const out = new Uint8Array(W * H * 4);
            for (let y = 0; y < H; y++) out.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
            return out;
          };
          const readGpu = async (scene, cam) => {
            gpuR.setRenderTarget(gpuRt);
            await gpuR.renderAsync(scene, cam);
            const raw = await gpuR.readRenderTargetPixelsAsync(gpuRt, 0, 0, W, H);
            gpuR.setRenderTarget(null);
            return new Uint8Array(raw.buffer, raw.byteOffset, W * H * 4);
          };
          const maxDiff = (a, b) => {
            let maxD = 0, over2 = 0, meanA = [0, 0, 0], meanB = [0, 0, 0], n = 0;
            for (let i = 0; i < a.length; i += 4) {
              if (a[i + 3] === 0 && b[i + 3] === 0) continue;
              if (a[i] + a[i + 1] + a[i + 2] < 10 && b[i] + b[i + 1] + b[i + 2] < 10) continue;
              n++;
              for (let c = 0; c < 3; c++) {
                const d = Math.abs(a[i + c] - b[i + c]);
                if (d > maxD) maxD = d;
                if (d > 2) over2++;
                meanA[c] += a[i + c];
                meanB[c] += b[i + c];
              }
            }
            return { n, maxD, over2, meanA: meanA.map((v) => +(v / Math.max(1, n)).toFixed(1)), meanB: meanB.map((v) => +(v / Math.max(1, n)).toFixed(1)) };
          };

          const compare = async (makeScene) => {
            const { scene: s1, cam: c1 } = makeScene();
            const glPx = readGl(s1, c1);
            if (!gpuR) return { skipped: true, meanGl: maxDiff(glPx, glPx).meanA };
            const { scene: s2, cam: c2 } = makeScene();
            const bridge = createTslSceneBridge({ skyUniforms: skyU });
            bridge.upgradeObject(s2);
            bridge.syncFrame();
            const gpuPx = await readGpu(s2, c2);
            bridge.dispose();
            return maxDiff(glPx, gpuPx);
          };

          const mats = createMaterialLibrary(glR, 'high');
          const terrain = buildJerusalemTerrain(mats, skyU, { vegetation: 1, keepClear: inHillClearing });
          const rockMat = terrain.group.getObjectByName('moriah-bedrock').material;
          const treeMat = terrain.group.getObjectByName('olives-far').children[0].material;

          // Case A (H1): Instanced rock with vertex color + non-unit instanceColor (0.83)
          const h1InstancedRock = await compare(() => {
            const s = new T.Scene();
            s.add(new T.AmbientLight(0xffffff, 1.0));
            const g = new T.PlaneGeometry(4, 4);
            const cols = new Float32Array(g.attributes.position.count * 3).fill(0.55);
            g.setAttribute('color', new T.BufferAttribute(cols, 3));
            g.setAttribute('aLeaf', new T.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
            const m = new T.InstancedMesh(g, rockMat, 1);
            m.setMatrixAt(0, new T.Matrix4());
            m.setColorAt(0, new T.Color(0.83, 0.83, 0.83));
            s.add(m);
            const cam = new T.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.1, 20);
            cam.position.set(0, 0, 5);
            return { scene: s, cam };
          });

          // Case B (H1 dynamic materialColor): mutating mat.color dark AFTER TSL conversion suppresses strata dynamically
          let h1DarkGpuMean = null;
          if (gpuR) {
            const s = new T.Scene();
            s.add(new T.AmbientLight(0xffffff, 1.0));
            const mat = enableSolidCrossSection(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), 'limestone_strata');
            const m = new T.Mesh(new T.PlaneGeometry(4, 4), mat);
            s.add(m);
            const bridge = createTslSceneBridge({ skyUniforms: skyU });
            bridge.upgradeObject(s);
            mat.color.setRGB(0.12, 0.10, 0.08);
            bridge.syncFrame();
            const cam = new T.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.1, 20);
            cam.position.set(0, 0, 5);
            const px = await readGpu(s, cam);
            h1DarkGpuMean = maxDiff(px, px).meanA;
            bridge.dispose();
          }

          // Case C (M2): Wide cutCedar & horizontal cutStone derivative parity
          const m2WideCedar = await compare(() => {
            const s = new T.Scene();
            s.add(new T.AmbientLight(0xffffff, 1.0));
            const mat = enableSolidCrossSection(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }), 'cedar_cut');
            const m = new T.Mesh(new T.PlaneGeometry(24, 12), mat);
            m.rotation.x = -Math.PI * 0.42;
            s.add(m);
            const cam = new T.PerspectiveCamera(45, 1, 0.1, 100);
            cam.position.set(0, 8, 18);
            cam.lookAt(0, 0, 0);
            return { scene: s, cam };
          });
          const m2HorizStone = await compare(() => {
            const s = new T.Scene();
            s.add(new T.AmbientLight(0xffffff, 1.0));
            const mat = enableSolidCrossSection(new T.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.88 }), 'limestone_strata');
            const m = new T.Mesh(new T.PlaneGeometry(20, 6), mat);
            m.rotation.x = -Math.PI / 2;
            s.add(m);
            const cam = new T.PerspectiveCamera(45, 1, 0.1, 100);
            cam.position.set(0, 6, 12);
            cam.lookAt(0, 0, 0);
            return { scene: s, cam };
          });

          // Case C2 (L1): Post-blend photo-mapped limestone with dark mortar texture (RGB=0.04) must stay Y >= 0.55 on BOTH WebGL2 & WebGPU
          // both near (6 m) and mid-transition (105 m inside the 90..135 m fade zone)!
          const makePhotoStoneScene = (camY = 6) => {
            const darkTexData = new Uint8Array(16 * 16 * 4);
            for (let i = 0; i < 16 * 16; i++) {
              const seam = (i % 4 === 0);
              darkTexData[i * 4] = seam ? 10 : 180;
              darkTexData[i * 4 + 1] = seam ? 9 : 165;
              darkTexData[i * 4 + 2] = seam ? 8 : 130;
              darkTexData[i * 4 + 3] = 255;
            }
            const tex = new T.DataTexture(darkTexData, 16, 16, T.RGBAFormat);
            tex.colorSpace = T.SRGBColorSpace;
            tex.needsUpdate = true;
            const s = new T.Scene();
            // AmbientLight intensity = PI so Lambertian output === linear diffuseColor.rgb directly!
            s.add(new T.AmbientLight(0xffffff, Math.PI));
            const mat = enableSolidCrossSection(new T.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: 0.88 }), 'limestone_strata');
            const m = new T.Mesh(new T.PlaneGeometry(8, 8), mat);
            m.rotation.x = -Math.PI / 2;
            s.add(m);
            const cam = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, camY + 20);
            cam.position.set(0, camY, 0);
            cam.lookAt(0, 0, 0);
            return { scene: s, cam, tex };
          };
          const l1s1 = makePhotoStoneScene(6);
          const l1GlPx = readGl(l1s1.scene, l1s1.cam);
          l1s1.tex.dispose();
          const l1s105 = makePhotoStoneScene(105);
          const l1Far105GlPx = readGl(l1s105.scene, l1s105.cam);
          l1s105.tex.dispose();
          const minLumaOf = (buf) => {
            let minY = Infinity, below55 = 0, cnt = 0;
            for (let i = 0; i < buf.length; i += 4) {
              if (buf[i] + buf[i + 1] + buf[i + 2] < 10) continue;
              const y = (0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2]) / 255;
              cnt++;
              if (y < minY) minY = y;
              if (y < 0.55) below55++;
            }
            return { cnt, minY: +minY.toFixed(4), below55 };
          };
          const l1GlLuma = minLumaOf(l1GlPx);
          const l1Far105GlLuma = minLumaOf(l1Far105GlPx);
          let l1GpuLuma = null, l1Parity = { skipped: true };
          let l1Far105GpuLuma = null, l1Far105Parity = { skipped: true };
          if (gpuR) {
            const l1s2 = makePhotoStoneScene(6);
            const br = createTslSceneBridge({ skyUniforms: skyU });
            br.upgradeObject(l1s2.scene);
            br.syncFrame();
            const gp = await readGpu(l1s2.scene, l1s2.cam);
            br.dispose();
            l1s2.tex.dispose();
            l1GpuLuma = minLumaOf(gp);
            l1Parity = maxDiff(l1GlPx, gp);

            const l1s2Far = makePhotoStoneScene(105);
            const brFar = createTslSceneBridge({ skyUniforms: skyU });
            brFar.upgradeObject(l1s2Far.scene);
            brFar.syncFrame();
            const gpFar = await readGpu(l1s2Far.scene, l1s2Far.cam);
            brFar.dispose();
            l1s2Far.tex.dispose();
            l1Far105GpuLuma = minLumaOf(gpFar);
            l1Far105Parity = maxDiff(l1Far105GlPx, gpFar);
          }

          // Case D (M1): Distant olive bark rendered with treeMat (aLeaf = 0) stays dark wood (< 80/255)
          const m1OliveBark = (() => {
            const s = new T.Scene();
            s.add(new T.AmbientLight(0xffffff, 1.0));
            const g = new T.PlaneGeometry(4, 4);
            const cols = new Float32Array(g.attributes.position.count * 3);
            for (let i = 0; i < g.attributes.position.count; i++) { cols[i * 3] = 0.20; cols[i * 3 + 1] = 0.15; cols[i * 3 + 2] = 0.11; }
            g.setAttribute('color', new T.BufferAttribute(cols, 3));
            g.setAttribute('aLeaf', new T.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
            const m = new T.InstancedMesh(g, treeMat, 1);
            m.setMatrixAt(0, new T.Matrix4());
            m.setColorAt(0, new T.Color(1, 1, 1));
            s.add(m);
            const cam = new T.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.1, 20);
            cam.position.set(0, 0, 5);
            const px = readGl(s, cam);
            return maxDiff(px, px).meanA;
          })();

          // Case E (M3): ALL 37/37 actual planted palms (real per-instance transforms, scales, yaws & production materials) at 74 m in 1080p!
          glR.setSize(1920, 1080, false);
          const pCam = new T.PerspectiveCamera(45, 1920 / 1080, 0.5, 500);
          const grove = terrain.group.getObjectByName('date-palms-oasis');
          const lod0 = grove.children[0];
          const origMat = lod0.material;
          const nPalms = lod0.instanceMatrix.count;
          const pMats = [], pCols = [];
          for (let i = 0; i < nPalms; i++) {
            const m4 = new T.Matrix4(), c = new T.Color();
            lod0.getMatrixAt(i, m4); lod0.getColorAt(i, c);
            pMats.push(m4); pCols.push(c);
          }
          const measurePlant = (mesh, mat4, col) => {
            mesh.frustumCulled = false;
            const pos = new T.Vector3().setFromMatrixPosition(mat4);
            const sy = new T.Vector3().setFromMatrixScale(mat4).y;
            const lookY = pos.y + 4.76 * sy;
            pCam.position.set(pos.x, lookY + 3.0, pos.z + 74.0);
            pCam.lookAt(pos.x, lookY, pos.z);
            pCam.updateMatrixWorld();
            mesh.setMatrixAt(0, mat4);
            mesh.setColorAt(0, col);
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            const s = new T.Scene();
            s.add(new T.AmbientLight(0xffffff, 2.5));
            s.add(mesh);
            glR.render(s, pCam);
            const gl = glR.getContext();
            const RW = 360, RH = 360;
            const px = new Uint8Array(RW * RH * 4);
            gl.readPixels((1920 - RW) / 2, (1080 - RH) / 2, RW, RH, gl.RGBA, gl.UNSIGNED_BYTE, px);
            let count = 0, minY = RH, maxY = -1;
            for (let y = 0; y < RH; y++) {
              for (let x = 0; x < RW; x++) {
                const o = (y * RW + x) * 4;
                if (px[o] > 3 || px[o + 1] > 3 || px[o + 2] > 3) {
                  count++;
                  if (y < minY) minY = y;
                  if (y > maxY) maxY = y;
                }
              }
            }
            return { count, hPx: maxY - minY + 1, minY, maxY };
          };

          // Measure procedural (low/medium) across all 37 planted palms
          const procMesh = new T.InstancedMesh(lod0.geometry, origMat, 1);
          const procAll = pMats.map((m4, i) => measurePlant(procMesh, m4, pCols[i]));

          // Verify high & ultra via real createSculptedAssetSwapper (proves high also swaps to full-crown hd palm!)
          const testGrove = new T.Group();
          const swapProbe = new T.InstancedMesh(lod0.geometry, origMat, 1);
          swapProbe.userData.sculptAsset = 'judean_date_palm_sculpt';
          swapProbe.userData.sculptFoliagePalette = lod0.userData.sculptFoliagePalette;
          testGrove.add(swapProbe);
          const swapper = createSculptedAssetSwapper(testGrove);
          await swapper.setQuality('high');
          const highAll = pMats.map((m4, i) => measurePlant(swapProbe, m4, pCols[i]));
          testGrove.add(swapProbe);
          await swapper.setQuality('ultra');
          const ultraAll = pMats.map((m4, i) => measurePlant(swapProbe, m4, pCols[i]));
          testGrove.add(swapProbe);
          await swapper.setQuality('low');
          await swapper.setQuality('ultra');
          const ultraAfterLow = measurePlant(swapProbe, pMats[8], pCols[8]);
          testGrove.add(swapProbe);
          swapper.dispose();

          // Measure calibrated impostor ([5.40, 4.90, 0.54, 8]) across all 37 planted palms
          const impPair = await loadHemiImpostorAtlasPair('judean_date_palm', 'high');
          const impGeo = createHemiImpostorQuadGeometry('judean_date_palm');
          const impMat = createHemiImpostorMaterial({ archetype: 'judean_date_palm', albedoMap: impPair.albedo, normalMap: impPair.normal });
          impMat.userData.tsl.uImpBounds.value.set(5.40, 4.90, 0.54, 8);
          const impMesh = new T.InstancedMesh(impGeo, impMat, 1);
          const impAll = pMats.map((m4, i) => measurePlant(impMesh, m4, pCols[i]));

          const summarize37 = (arr) => {
            let maxCov = 0, maxTop = 0, worstIdx = -1;
            for (let i = 0; i < nPalms; i++) {
              const cov = Math.abs(impAll[i].count - arr[i].count) / arr[i].count * 100;
              const top = Math.abs(impAll[i].maxY - arr[i].maxY);
              if (cov > maxCov) { maxCov = cov; worstIdx = i; }
              if (top > maxTop) maxTop = top;
            }
            return { n: nPalms, maxCov: +maxCov.toFixed(2), maxTop, worstIdx };
          };
          const palm37 = { proc: summarize37(procAll), high: summarize37(highAll), ultra: summarize37(ultraAll) };

          impPair.release();
          impGeo.dispose();
          impMat.dispose();
          terrain.dispose();
          mats.dispose();
          glR.dispose();
          gpuRt?.dispose?.();
          gpuR?.dispose?.();
          return { h1InstancedRock, h1DarkGpuMean, m2WideCedar, m2HorizStone, l1GlLuma, l1GpuLuma, l1Parity, l1Far105GlLuma, l1Far105GpuLuma, l1Far105Parity, m1OliveBark, palm37 };
        });

        // Assert H1, M1, M2, L1, M3 GPU measurements!
        if (!parityAndPalm.h1InstancedRock.skipped) {
          assert.ok(parityAndPalm.h1InstancedRock.maxD <= 3, `H1: instanced rock WebGL2<->WebGPU diverged by ${parityAndPalm.h1InstancedRock.maxD}/255 (GL=${parityAndPalm.h1InstancedRock.meanA} GPU=${parityAndPalm.h1InstancedRock.meanB})`);
          assert.ok(parityAndPalm.h1DarkGpuMean && parityAndPalm.h1DarkGpuMean[0] < 50, `H1: dynamic dark mat.color on WebGPU stayed bright (${parityAndPalm.h1DarkGpuMean})`);
          assert.ok(parityAndPalm.m2WideCedar.maxD <= 2, `M2: wide cedar WebGL2<->WebGPU diverged by ${parityAndPalm.m2WideCedar.maxD}/255`);
          assert.ok(parityAndPalm.m2HorizStone.maxD <= 2, `M2: horizontal stone WebGL2<->WebGPU diverged by ${parityAndPalm.m2HorizStone.maxD}/255`);
          assert.ok(parityAndPalm.l1Parity.maxD <= 1, `L1: photo-mapped limestone WebGL2<->WebGPU diverged by ${parityAndPalm.l1Parity.maxD}/255`);
          assert.equal(parityAndPalm.l1GpuLuma.below55, 0, `L1: WebGPU photo-mapped limestone had ${parityAndPalm.l1GpuLuma.below55} pixels < 0.55 (minY=${parityAndPalm.l1GpuLuma.minY})`);
          assert.ok(parityAndPalm.l1Far105Parity.maxD <= 1, `L1 (105 m): photo-mapped limestone WebGL2<->WebGPU diverged by ${parityAndPalm.l1Far105Parity.maxD}/255`);
          assert.equal(parityAndPalm.l1Far105GpuLuma.below55, 0, `L1 (105 m): WebGPU photo-mapped limestone had ${parityAndPalm.l1Far105GpuLuma.below55} pixels < 0.55 (minY=${parityAndPalm.l1Far105GpuLuma.minY})`);
        }
        assert.equal(parityAndPalm.l1GlLuma.below55, 0, `L1: WebGL2 photo-mapped limestone had ${parityAndPalm.l1GlLuma.below55} pixels < 0.55 (minY=${parityAndPalm.l1GlLuma.minY})`);
        assert.equal(parityAndPalm.l1Far105GlLuma.below55, 0, `L1 (105 m): WebGL2 photo-mapped limestone had ${parityAndPalm.l1Far105GlLuma.below55} pixels < 0.55 (minY=${parityAndPalm.l1Far105GlLuma.minY})`);
        assert.ok(parityAndPalm.m1OliveBark[0] < 80 && parityAndPalm.m1OliveBark[1] < 70, `M1: distant olive bark was overwritten by limestone strata (${parityAndPalm.m1OliveBark})`);
        for (const [label, st] of Object.entries(parityAndPalm.palm37)) {
          assert.equal(st.n, 37, `M3: expected 37 planted palms for ${label}`);
          assert.ok(st.maxCov < 12.0, `M3: ${label} worst planted palm #${st.worstIdx} covΔ=${st.maxCov}% >= 12%`);
          assert.ok(st.maxTop <= 4, `M3: ${label} worst planted palm crown shift=${st.maxTop}px > 4px`);
        }

        // 3) M4: Live production-build (dist/) HTTP 404 on sculptedOrnamentLoader during startup & live high/ultra switches -> 0 reloads!
        const distDir = path.join(ROOT, 'dist');
        let m4Label = 'dev 404 OK';
        if (fs.existsSync(path.join(distDir, 'index.html'))) {
          const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
          const distSrv = http.createServer((req, res) => {
            const u = new URL(req.url, 'http://127.0.0.1');
            if (u.pathname === '/auth/me') { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"ok":true,"signedIn":false,"user":null,"authConfigured":false}'); return; }
            const f = path.join(distDir, decodeURIComponent(u.pathname === '/' ? 'index.html' : u.pathname));
            if (!f.startsWith(distDir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404).end(); return; }
            res.writeHead(200, { 'content-type': mime[path.extname(f)] ?? 'application/octet-stream' });
            fs.createReadStream(f).pipe(res);
          });
          await new Promise((r) => distSrv.listen(0, '127.0.0.1', r));
          const distUrl = `http://127.0.0.1:${distSrv.address().port}/`;
          try {
            const page404 = await browser.newPage({ viewport: { width: 800, height: 600 } });
            let navCount = 0, intercepted404 = 0;
            const pageErrors = [];
            page404.on('framenavigated', (f) => { if (f === page404.mainFrame()) navCount++; });
            page404.on('pageerror', (e) => pageErrors.push(e.message));
            await page404.route('**/sculptedOrnamentLoader*', (route) => { intercepted404++; route.fulfill({ status: 404, body: 'Not Found' }); });
            await page404.goto(`${distUrl}?hud=hidden&deterministic=1&autoplay=0&quality=high`, { waitUntil: 'domcontentloaded' });
            await page404.waitForFunction(() => Boolean(window.__TEMPLE_APP__), { timeout: 60_000 });
            const prodRes = await page404.evaluate(async () => {
              const app = window.__TEMPLE_APP__;
              await app.ready;
              app.setQuality('ultra');
              await new Promise((r) => setTimeout(r, 300));
              app.setQuality('low');
              await new Promise((r) => setTimeout(r, 150));
              app.setQuality('high');
              await new Promise((r) => setTimeout(r, 300));
              app.setQuality('ultra');
              await new Promise((r) => setTimeout(r, 300));
              app.renderFrame();
              const { scene } = app.debugProfileScene();
              let liveMeshes = 0;
              scene.traverse((o) => { if (o.isMesh && o.geometry?.attributes?.position?.count > 0) liveMeshes++; });
              return { liveMeshes };
            });
            await page404.close();
            assert.equal(navCount, 1, `M4: production 404 on sculptedOrnamentLoader triggered page reload (navigations=${navCount}, expected 1)`);
            assert.ok(intercepted404 >= 1, 'M4: expected at least 1 intercepted 404 on sculptedOrnamentLoader chunk');
            assert.deepEqual(pageErrors, [], `M4: unexpected pageerror on 404: ${pageErrors.join('; ')}`);
            assert.ok(prodRes.liveMeshes > 50, 'M4: procedural fallback geometry must stay intact');
            m4Label = `prod 404 (${intercepted404} hits, 0 reloads, 0 errors)`;
          } finally {
            await new Promise((r) => distSrv.close(r));
          }
        } else {
          const page404 = await browser.newPage();
          await page404.route('**/sculptedOrnamentLoader*', (route) => route.fulfill({ status: 404, body: 'Not Found' }));
          await page404.goto(devUrl, { waitUntil: 'domcontentloaded' });
          const m4Res = await page404.evaluate(async () => {
            const { THREE: T } = await import('/__cycle16b_deps.ts');
            const { createMaterialLibrary } = await import('/src/materials/textures.ts');
            const { buildTempleArchitecture } = await import('/src/builders/templeArchitecture.ts');
            const r = new T.WebGLRenderer();
            const mats = createMaterialLibrary(r, 'low');
            const arch = buildTempleArchitecture(mats);
            let rejected = false;
            try { await arch.setOrnamentQuality('high'); await arch.setOrnamentQuality('ultra'); } catch { rejected = true; }
            let liveGeos = 0;
            arch.group.traverse((o) => { if (o.isMesh && o.geometry?.attributes?.position?.count > 0) liveGeos++; });
            arch.dispose(); mats.dispose(); r.dispose();
            return { rejected, liveGeos };
          });
          await page404.close();
          assert.equal(m4Res.rejected, false, 'M4: 404 on lazy sculptedOrnamentLoader must NOT reject setOrnamentQuality');
          assert.ok(m4Res.liveGeos > 20, 'M4: procedural fallback geometry must remain intact after 404');
        }

        const p37 = parityAndPalm.palm37;
        gpuSummary = `Dawn ${dawnRes.ok ? `${dawnRes.count}/${dawnRes.count} (0 diag)` : dawnRes.reason}; H1 rock Δ=${parityAndPalm.h1InstancedRock.maxD ?? 'n/a'}/255; M2 cedar Δ=${parityAndPalm.m2WideCedar.maxD ?? 'n/a'}/255 stone Δ=${parityAndPalm.m2HorizStone.maxD ?? 'n/a'}/255; L1 photoStone minY=${parityAndPalm.l1GlLuma.minY}/${parityAndPalm.l1GpuLuma?.minY ?? 'n/a'} (0<0.55, Δ=${parityAndPalm.l1Parity.maxD ?? 'n/a'}/255); M1 bark=${parityAndPalm.m1OliveBark[0]}; M3 37/37 palms covΔ/top proc=${p37.proc.maxCov}%/${p37.proc.maxTop}px high=${p37.high.maxCov}%/${p37.high.maxTop}px ultra=${p37.ultra.maxCov}%/${p37.ultra.maxTop}px; M4 ${m4Label}`;
      } finally {
        await browser.close();
      }
    } finally {
      await devVite.close();
    }

    standaloneCedar.geometry.dispose(); standaloneCedar.material.dispose();
    standaloneStone.geometry.dispose(); standaloneStone.material.dispose();
    shtiyahMesh.geometry.dispose();
    bridge.dispose();
    arch.dispose?.();
    terrain.dispose();
    mats.dispose();
    return `${targets.length}/${targets.length} solid paths, 0 tslFallback, 0 reversed smoothstep, ${gpuSummary}`;
  });

  console.log('\n=== 3/4 Phase 3 Judean Date Palms — Bava Kamma 82b Halacha & 3×2 Grounding ===');

  await check('Bava Kamma 82b: 24..40 palms planted strictly outside ALL ancient Jerusalem walls, Ten Gezeiros sites, springs & roads', async () => {
    const mats = texMod.createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 8, maxTextureSize: 4096 } }, 'high');
    const terrain = sceneMod.buildJerusalemTerrain(mats, makeSkyUniforms(), { vegetation: 1, keepClear: sceneMod.inHillClearing });
    const grove = terrain.group.getObjectByName('date-palms-oasis');
    assert.ok(grove, 'date-palms-oasis grove must exist on terrain.group');
    const lod0 = grove.children.find((c) => c.isInstancedMesh && c.userData.sculptAsset === 'judean_date_palm_sculpt');
    const lod1 = grove.children.find((c) => c.isInstancedMesh && c.userData.impostorArchetype === 'judean_date_palm');
    assert.ok(lod0 && lod1, 'date-palms-oasis must have LOD-0 judean_date_palm_sculpt & LOD-1 judean_date_palm impostor');

    const n = lod0.instanceMatrix.count;
    assert.ok(n >= 24 && n <= 40, `Expected 24..40 oasis date palms, got ${n}`);

    const modernRoad = sceneMod.modernPerimeter(true);
    const treads = roadMod.pilgrimageTreads();
    const tenSites = Object.values(tenMod.TEN_GEZEIROS_SITES);
    const coords = [];
    let minWallClear = Infinity, minTenClear = Infinity, minGihon = Infinity, minShil = Infinity, minSpacing = Infinity;
    for (let i = 0; i < n; i++) {
      const x = lod0.instanceMatrix.array[i * 16 + 12];
      const z = lod0.instanceMatrix.array[i * 16 + 14];
      coords.push([x, z]);
      for (const era of ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni']) {
        assert.equal(wallsMod.insideCityWalls(era, x, z, 20, true), false,
          `Bava Kamma 82b VIOLATION: palm #${i} at (${x.toFixed(1)}, ${z.toFixed(1)}) lies inside/within 20 m of ${era} walls!`);
      }
      assert.equal(wallsMod.nearCityWall(x, z, 20, ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni']), false,
        `Palm #${i} within 20 m of city wall`);
      for (const s of tenSites) {
        const d = Math.hypot(x - s.x, z - s.z);
        if (d < minTenClear) minTenClear = d;
        assert.ok(d >= 40, `Palm #${i} too close (${d.toFixed(1)} m) to Ten Gezeiros site ${s.id}`);
      }
      const dg = Math.hypot(x - tunnelMod.GIHON.x, z - tunnelMod.GIHON.z);
      const ds = Math.hypot(x - tunnelMod.SHILOACH_POOL.x, z - tunnelMod.SHILOACH_POOL.z);
      if (dg < minGihon) minGihon = dg;
      if (ds < minShil) minShil = ds;
      assert.ok(dg >= 24, `Palm #${i} encroaches on Gihon Spring (${dg.toFixed(1)} m)`);
      assert.ok(ds >= 45, `Palm #${i} encroaches on Shiloach Pool (${ds.toFixed(1)} m)`);
      const mr = modernRoad.nearest(x, z, 20);
      assert.ok(!mr, `Palm #${i} within 20 m of modern road (${mr?.distance?.toFixed(1)} m)`);
      for (const tr of treads) {
        assert.ok(Math.hypot(x - tr.mx, z - tr.mz) >= 60, `Palm #${i} too close to Pilgrimage Road`);
      }
    }
    for (let i = 0; i < coords.length; i++) {
      for (let j = i + 1; j < coords.length; j++) {
        const d = Math.hypot(coords[i][0] - coords[j][0], coords[i][1] - coords[j][1]);
        if (d < minSpacing) minSpacing = d;
      }
    }
    assert.ok(minSpacing >= 5.0, `Palms overcrowded: min trunk spacing ${minSpacing.toFixed(2)} m < 5.0 m`);
    terrain.dispose();
    mats.dispose();
    return `${n} palms planted; 0 inside walls (+20 m); minTen=${minTenClear.toFixed(1)}m, minGihon=${minGihon.toFixed(1)}m, minShiloach=${minShil.toFixed(1)}m, minSpacing=${minSpacing.toFixed(1)}m`;
  });

  await check('3×2 Matrix (3 Amah standards × fine/coarse rendered terrain triangles): 0 floating trunks & 0 buried fronds', async () => {
    const mats = texMod.createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 8, maxTextureSize: 4096 } }, 'high');
    const terrain = sceneMod.buildJerusalemTerrain(mats, makeSkyUniforms(), { vegetation: 1, keepClear: sceneMod.inHillClearing });
    const groundMesh = terrain.openingMeshes[0];
    const grove = terrain.group.getObjectByName('date-palms-oasis');
    const lod0 = grove.children.find((c) => c.isInstancedMesh && c.userData.sculptAsset === 'judean_date_palm_sculpt');
    const n = lod0.instanceMatrix.count;

    let checkedCases = 0, worstFloat = -Infinity, worstFrondClear = Infinity;
    for (const [amahId, std] of Object.entries(unitsMod.AMAH_STANDARDS)) {
      const mountHalfWorld = 250 * std.meters;
      for (const coarse of [false, true]) {
        terrain.setCoarse(coarse);
        terrain.group.updateMatrixWorld(true);
        const triY = buildTerrainTriLookup(groundMesh);
        for (let i = 0; i < n; i++) {
          const x = lod0.instanceMatrix.array[i * 16 + 12];
          const y = lod0.instanceMatrix.array[i * 16 + 13];
          const z = lod0.instanceMatrix.array[i * 16 + 14];
          const sy = Math.hypot(lod0.instanceMatrix.array[i * 16 + 4], lod0.instanceMatrix.array[i * 16 + 5], lod0.instanceMatrix.array[i * 16 + 6]);
          // Clear of scaled Har HaBayis mount footprint at this Amah standard
          assert.ok(z > mountHalfWorld + 120, `${amahId}: palm #${i} z=${z.toFixed(1)} too close to scaled mount`);

          // Probe 5 points around the trunk radius (±0.35 m) on actual rendered triangles!
          const hits = [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]].map(([dx, dz]) => triY(x + dx, z + dz));
          for (const h of hits) assert.ok(Number.isFinite(h), `${amahId}/${coarse ? 'coarse' : 'fine'}: missing terrain triangle under palm #${i}`);
          const lowGround = Math.min(...hits);
          const highGround = Math.max(...hits);
          // GLB trunk minY = -0.11 m, procedural trunk minY = -0.30 m -> base = y - 0.11 * sy
          const trunkBaseY = y - 0.11 * sy;
          const floatGap = trunkBaseY - lowGround;
          if (floatGap > worstFloat) worstFloat = floatGap;
          assert.ok(floatGap <= -0.05, `${amahId}/${coarse ? 'coarse' : 'fine'}: palm #${i} floating by ${floatGap.toFixed(3)} m (base=${trunkBaseY.toFixed(2)}, ground=${lowGround.toFixed(2)})`);
          // GLB lowest frond starts at y = +4.51 * sy
          const frondClear = (y + 4.51 * sy) - highGround;
          if (frondClear < worstFrondClear) worstFrondClear = frondClear;
          assert.ok(frondClear >= 3.0, `${amahId}/${coarse ? 'coarse' : 'fine'}: palm #${i} fronds buried/too low (${frondClear.toFixed(2)} m)`);
          checkedCases++;
        }
      }
    }
    terrain.dispose();
    mats.dispose();
    return `${checkedCases} palm×grid×amah checks; 0 missing hits, worstBaseEmbed=${worstFloat.toFixed(3)}m (<= -0.05m), minFrondClear=${worstFrondClear.toFixed(2)}m (>= 3.0m)`;
  });

  console.log('\n=== 4/4 Track 15B LOD Allocator, 8×8 Impostor Swap & Ref-Counted Disposal ===');

  await check('Bucket 1 skyline priority, <= 90 m LOD-0 cutoff, immediate 1-quad impostor swap & 0-leak disposal', async () => {
    assert.equal(ornamentMod.getLodPriorityBucket('judean_date_palm_sculpt'), 1);
    const cut = ornamentMod.getSilhouetteLod0Cutoff('judean_date_palm_sculpt');
    assert.ok(cut > 45 && cut <= 90, `Expected 45 < cutoff <= 90 m, got ${cut}`);

    const mats = texMod.createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 8, maxTextureSize: 4096 } }, 'high');
    const terrain = sceneMod.buildJerusalemTerrain(mats, makeSkyUniforms(), { vegetation: 1, keepClear: sceneMod.inHillClearing });
    const scene = new THREE.Scene();
    scene.add(terrain.group);
    terrain.group.updateMatrixWorld(true);
    const vis = new visMod.VisibilitySet(scene, { shadowMap: { render() {}, autoUpdate: true, needsUpdate: true } });
    vis.exact = true;
    vis.add(terrain.group);
    vis.setTriangleBudget('ultra', false);

    // Position camera inside Ein Rogel western oasis looking east-northeast across nearby LOD-0 palms toward Lower Kidron east-bank impostors
    const cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.5, 4500);
    cam.position.set(-22, terrain.heightAt(-22, 910) + 8, 902);
    cam.lookAt(116, terrain.heightAt(116, 952) + 4, 952);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    vis.update(cam, new THREE.Vector3(0.5, 0.7, 0.4).normalize(), 0.05, 1080);

    const grove = terrain.group.getObjectByName('date-palms-oasis');
    const lod0 = grove.children.find((c) => c.isInstancedMesh && c.userData.sculptAsset === 'judean_date_palm_sculpt');
    const lod1 = grove.children.find((c) => c.isInstancedMesh && c.userData.impostorArchetype === 'judean_date_palm');
    assert.ok(lod0.visible && lod0.count > 0, 'Nearby oasis palms must promote into LOD-0');
    assert.ok(lod1.visible && lod1.count > 0, 'Distant oasis palms (> cutoff) must render via Level 1 impostor mesh');
    let maxLod0Dist = 0;
    const tmp = new THREE.Vector3();
    for (let i = 0; i < lod0.count; i++) {
      tmp.set(lod0.instanceMatrix.array[i * 16 + 12], lod0.instanceMatrix.array[i * 16 + 13], lod0.instanceMatrix.array[i * 16 + 14]);
      const d = tmp.distanceTo(cam.position);
      if (d > maxLod0Dist) maxLod0Dist = d;
    }
    assert.ok(maxLod0Dist <= 90.0, `LOD-0 date palm at ${maxLod0Dist.toFixed(1)} m exceeded 90 m cutoff!`);

    // Verify 1-quad hemi-octahedral impostor hydration & ref-counted disposal with 0 leaks
    const origLoad = THREE.ImageLoader.prototype.load;
    const disposedTex = new Set();
    const origDispose = THREE.Texture.prototype.dispose;
    THREE.Texture.prototype.dispose = function () { disposedTex.add(this); return origDispose.call(this); };
    try {
      THREE.ImageLoader.prototype.load = function (url, onLoad) {
        const img = { width: 512, height: 512, src: url };
        queueMicrotask(() => onLoad?.(img));
        return img;
      };
      const owned = [];
      const ok = await cityMod.upgradeTerrainImpostors(grove, 'high', terrain.clearUniforms, owned);
      assert.equal(ok, true, 'upgradeTerrainImpostors must hydrate date-palms-oasis Level 1');
      assert.equal(lod1.geometry.index.count / 3, 2, 'Hydrated palm impostor must be a 1-quad (2 triangles)');
      assert.equal(lod1.material.customProgramCacheKey(), shadersMod.HEMI_IMPOSTOR_CACHE_KEY);
      const tsl = lod1.material.userData.tsl;
      const impTextures = [tsl.uImpAlbedo.value, tsl.uImpNormal.value];
      for (const o of owned) o.dispose();
      assert.equal(cityMod.getImpostorAtlasCacheCount(), 0, 'Ref-counted impostor atlas cache must return to 0');
      assert.equal(impTextures.filter((t) => disposedTex.has(t)).length, 2, 'Both palm impostor atlas textures must be disposed');
    } finally {
      THREE.ImageLoader.prototype.load = origLoad;
      THREE.Texture.prototype.dispose = origDispose;
    }

    terrain.dispose();
    mats.dispose();
    return `Bucket 1, cutoff=${cut}m, maxVisibleLOD0=${maxLod0Dist.toFixed(1)}m (<=90m), LOD0=${lod0.count} / Impostor=${lod1.count} (2 tris/quad), 2/2 textures disposed (0 leaks)`;
  });

  console.log(`\nALL ${passed} Cycle 16B checks PASSED.`);
} finally {
  await vite.close();
}
