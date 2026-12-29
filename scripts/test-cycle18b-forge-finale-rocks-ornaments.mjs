#!/usr/bin/env node
/**
 * Cycle 18 Track 18B — Clean-Room Organic Forge Finale Verification Suite
 *
 * Adversarial behavioral & rendered-geometry verification for the final 8 upgraded sculpts
 * (2 Sanctuary Ornaments, 4 Judean Limestone Formations, 2 Judean Botanical Groundcovers)
 * and the 3 refreshed 8x8 hemi-octahedral impostor atlases:
 *
 *   1. File & Meshopt Integrity:
 *      - All 24 GLBs (8 masters + 8 lite + 8 hd): GPL-3.0-or-later license, clean-room provenance,
 *        indexed Meshopt compression on runtime tiers, strict triangle caps (`lite < hd`),
 *        file size caps (`lite < hd`), zero NaN/Inf, unit normals, UV in [0, 1],
 *        zero degenerate 3D/UV triangles, 100% outward corner normals, positive signed volume on solids.
 *   2. Pivot & Bounding-Box Fidelity + 3 Amah x 2 Terrain Grid Grounding (P3):
 *      - Exact local-space bounding-box preservation vs original reference spans (lite & hd).
 *      - Live rendered-triangle grounding on `buildJerusalemTerrain` across 3 Amah standards
 *        (0.48, 0.54, 0.576 m) x 2 terrain grids (fine, coarse) + Sanctuary rosette/pomegranate mounts.
 *   3. P5 Luminance, Matte Roughness & Maquis Leaf-Card Parity:
 *      - Sampled baked limestone textures + final tinted limestone RGB on rosette, outcrop_crag,
 *        bedrock_ledge, karst_scarp, talus_boulder: linear luminance Y >= 0.55 & matte roughness
 *        (>= 0.72 rosette, >= 0.78 rocks), FrontSide opaque (`doubleSided = false`).
 *      - Metallic Rimon pomegranate (`metallic >= 0.85`, FrontSide opaque, closed calyx bottom).
 *      - Maquis scrub: woody stems opaque FrontSide (`alphaTest = 0`), leaf cards DoubleSide
 *        alpha-tested (`alphaCutoff >= 0.45`, clean leaf coverage in [0.25, 0.80]).
 *      - Real `sculptedOrnamentLoader` + `sculptedLeafCards` + `tslShaders` WebGPU WGSLNodeBuilder
 *        compilation (`0` tslFallback, `0` reversed smoothstep, `0` disposal leaks).
 *   4. Impostor & LOD Transition Parity:
 *      - Re-baked `judean_karst_scarp`, `judean_outcrop_crag`, `judean_maquis_scrub` atlases:
 *        64/64 cells, < 12% silhouette coverage delta vs fresh HD GLB rasterization, minimal centroid shift,
 *        alignment with `IMPOSTOR_ARCHETYPE_METRICS`, ref-counted disposal (`0` texture leaks).
 *   5. Live Headless Chromium Visual Captures (`.task/track18b-visual/`, 0 console/page/WebGL errors):
 *      - `01-sanctuary-rosette-pomegranate-close.png`
 *      - `02-moriah-bedrock-outcrops-scarp.png`
 *      - `03-maquis-scrub-tussock-grass.png`
 *      - `04-impostor-distance-blend.png`
 *
 * Usage:
 *   node scripts/test-cycle18b-forge-finale-rocks-ornaments.mjs [--no-browser]
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as THREE from 'three';
import * as TWG from 'three/webgpu';
import { createServer } from 'vite';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { IMPOSTOR_ARCHETYPES, bakeArchetype, hemiOctToDir, dirToHemiOct } from './bake-hemi-impostors.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VISUAL_DIR = path.join(ROOT, '.task/track18b-visual');
const NO_BROWSER = process.argv.includes('--no-browser');

const ASSETS = {
  temple_rosette_sculpt: {
    caps: { lite: 1000, hd: 1600 },
    kb: { lite: 180, hd: 350 },
    refBox: [[-0.982, 0.982], [-0.982, 0.982], [-0.040, 0.339]],
    tol: 0.04,
    limestone: true,
    minRough: 0.72,
    closedSolid: true,
  },
  temple_pomegranate_sculpt: {
    caps: { lite: 500, hd: 800 },
    kb: { lite: 150, hd: 300 },
    refBox: [[-0.952, 0.955], [-1.018, 1.396], [-0.881, 0.894]],
    tol: 0.06,
    metallic: true,
    closedSolid: true,
  },
  judean_outcrop_crag_sculpt: {
    caps: { lite: 900, hd: 1600 },
    kb: { lite: 180, hd: 350 },
    refBox: [[-1.320, 1.320], [-0.450, 1.150], [-1.080, 1.080]],
    tol: 0.04,
    limestone: true,
    minRough: 0.78,
    closedSolid: true,
  },
  judean_bedrock_ledge_sculpt: {
    caps: { lite: 700, hd: 1300 },
    kb: { lite: 180, hd: 350 },
    refBox: [[-1.300, 1.300], [-0.250, 0.950], [-1.000, 1.000]],
    tol: 0.04,
    limestone: true,
    minRough: 0.78,
    closedSolid: true,
  },
  judean_karst_scarp_sculpt: {
    caps: { lite: 1100, hd: 1900 },
    kb: { lite: 200, hd: 400 },
    refBox: [[-2.300, 2.300], [-0.500, 1.800], [-1.500, 1.300]],
    tol: 0.05,
    limestone: true,
    minRough: 0.78,
    closedSolid: true,
  },
  judean_talus_boulder_sculpt: {
    caps: { lite: 500, hd: 900 },
    kb: { lite: 180, hd: 350 },
    refBox: [[-1.200, 1.200], [-0.200, 0.850], [-1.050, 1.050]],
    tol: 0.04,
    limestone: true,
    minRough: 0.78,
    closedSolid: true,
  },
  judean_maquis_scrub_sculpt: {
    caps: { lite: 800, hd: 1200 },
    kb: { lite: 260, hd: 500 },
    refBox: [[-0.650, 0.650], [0.000, 0.950], [-0.600, 0.600]],
    tol: 0.04,
    leafCard: true,
    closedSolid: false,
  },
  judean_tussock_grass_sculpt: {
    caps: { lite: 500, hd: 700 },
    kb: { lite: 180, hd: 350 },
    refBox: [[-0.232, 0.242], [0.000, 0.334], [-0.238, 0.218]],
    tol: 0.045,
    closedSolid: true,
  },
};
const NAMES = Object.keys(ASSETS);
const TIERS = ['lite', 'hd'];
const REFRESHED_IMPOSTORS = ['judean_karst_scarp', 'judean_outcrop_crag', 'judean_maquis_scrub'];

let passed = 0;
const failures = [];
async function check(label, fn) {
  const t0 = performance.now();
  try {
    const note = await fn();
    passed++;
    console.log(`  PASS  ${label}${note ? ` — ${note}` : ''} (${((performance.now() - t0) / 1000).toFixed(1)}s)`);
  } catch (err) {
    failures.push(label);
    console.error(`  FAIL  ${label}\n        ${String(err?.stack ?? err).split('\n').slice(0, 6).join('\n        ')}`);
  }
}

const readGlbRaw = (rel) => {
  const file = path.join(ROOT, rel);
  const data = fs.readFileSync(file);
  assert.equal(data.readUInt32LE(0), 0x46546c67, `${rel}: invalid glTF magic`);
  const jsonLen = data.readUInt32LE(12);
  const gltf = JSON.parse(data.toString('utf8', 20, 20 + jsonLen));
  const imageOf = (texRef) => {
    const { source, extensions } = gltf.textures[texRef.index];
    const view = gltf.bufferViews[gltf.images[extensions?.EXT_texture_webp?.source ?? source].bufferView];
    const start = 28 + jsonLen + (view.byteOffset ?? 0);
    return data.subarray(start, start + view.byteLength);
  };
  return { gltf, imageOf, bytes: data.byteLength };
};
const linearOf = (b) => { const c = b / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const pixelsOf = async (bytes) => {
  const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { rgba: data, width: info.width, height: info.height };
};

// Minimal Node DOM stubs for loading real Three.js builders & assetLibrary
const pen = new Proxy({}, {
  get: (_, key) => (key === 'getImageData' || key === 'createImageData'
    ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
    : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
  set: () => true,
});
globalThis.document = { createElement: () => ({ width: 32, height: 32, getContext: () => pen }) };
globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
class FakeImageBitmap { constructor() { this.width = 4; this.height = 4; } close() { this.closed = true; } }
globalThis.ImageBitmap = FakeImageBitmap;
globalThis.createImageBitmap = async () => new FakeImageBitmap();
globalThis.ProgressEvent ??= class extends Event { constructor(type, init = {}) { super(type); Object.assign(this, { lengthComputable: false, loaded: 0, total: 0 }, init); } };
globalThis.window ??= {};
const RealRequest = globalThis.Request;
globalThis.Request = class extends RealRequest {
  constructor(input, init) {
    super(typeof input === 'string' && input.startsWith('/') ? `https://mikdash.app${input}` : input, init);
  }
};
globalThis.fetch = async (request) => {
  const { pathname } = new URL(typeof request === 'string' ? request : request.url, 'https://mikdash.app');
  const file = path.join(ROOT, 'public', pathname);
  if (!fs.existsSync(file)) return new Response('', { status: 404 });
  return new Response(fs.readFileSync(file), { status: 200, headers: { 'Content-Type': 'model/gltf-binary' } });
};

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
});

try {
  const [assetLib, ornamentMod, leafCardsMod, sceneMod, texMod, cityMod, tslMod, archMod, unitsMod] = await Promise.all([
    vite.ssrLoadModule('/src/engine/assetLibrary.ts'),
    vite.ssrLoadModule('/src/builders/sculptedOrnamentLoader.ts'),
    vite.ssrLoadModule('/src/builders/sculptedLeafCards.ts'),
    vite.ssrLoadModule('/src/engine/scene.ts'),
    vite.ssrLoadModule('/src/materials/textures.ts'),
    vite.ssrLoadModule('/src/builders/jerusalemCity.ts'),
    vite.ssrLoadModule('/src/materials/tslShaders.ts'),
    vite.ssrLoadModule('/src/builders/templeArchitecture.ts'),
    vite.ssrLoadModule('/src/data/units.ts'),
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

  const scope = assetLib.createHeroAssetScope();
  const loadedThree = {};
  for (const tier of TIERS) {
    for (const name of NAMES) {
      loadedThree[`${tier}/${name}`] = await scope.load(name, tier);
    }
  }
  const meshesOf = (root) => { const list = []; root.traverse((o) => { if (o.isMesh) list.push(o); }); return list; };
  const trisOf = (root) => meshesOf(root).reduce((s, m) => s + (m.geometry.index?.count ?? 0) / 3, 0);

  console.log('\n=== 1/5 File, License, Meshopt, Triangle Cap, Winding & Geometry Integrity ===');

  await check('All 24 GLBs exist, carry GPL-3.0-or-later clean-room metadata, zero external URIs/sources', async () => {
    for (const name of NAMES) {
      for (const rel of [`assets-src/models/${name}.glb`, `public/models/lite/${name}.glb`, `public/models/hd/${name}.glb`]) {
        const { gltf } = readGlbRaw(rel);
        assert.match(gltf.asset.copyright ?? '', /Clean-room model, GPL-3\.0-or-later/, `${rel}: missing GPL-3.0 clean-room copyright`);
        assert.doesNotMatch(JSON.stringify([gltf.asset, gltf.extras ?? {}]), /AGPL|CC-BY|sketchfab|polyhaven|megascans|quixel|turbosquid/i, `${rel}: external source ref`);
        assert.ok(!gltf.images?.some((i) => i.uri), `${rel}: external image URI`);
        assert.ok(!gltf.buffers?.some((b) => b.uri && !b.uri.startsWith('data:')), `${rel}: external buffer URI`);
      }
    }
    const script = fs.readFileSync(path.join(ROOT, 'scripts/baku/author-forge-finale-rocks-ornaments.mjs'), 'utf8');
    assert.match(script, /GPL-3\.0-or-later/);
    assert.ok(script.includes('session.shutdown'), 'Authoring script must shut down Baku sessions cleanly');
    assert.doesNotMatch(script, /https?:\/\/(?!mikdash\.app)|\bfetch\(|wm\.(?:append|link)|bpy\.data\.images\.load/, 'Authoring script imports external asset');
    return '24/24 clean-room GPL-3.0 GLBs verified';
  });

  await check('Strict triangle caps, file size caps, indexed Meshopt, lite < hd in BOTH tris & bytes', async () => {
    const lines = [];
    for (const name of NAMES) {
      const spec = ASSETS[name];
      const stats = {};
      for (const tier of TIERS) {
        const rel = `public/models/${tier}/${name}.glb`;
        const { gltf, bytes } = readGlbRaw(rel);
        assert.ok(gltf.extensionsRequired?.includes('EXT_meshopt_compression'), `${rel}: missing EXT_meshopt_compression`);
        const tris = trisOf(loadedThree[`${tier}/${name}`]);
        const kb = bytes / 1000;
        assert.ok(tris > 0 && tris <= spec.caps[tier], `${rel}: tris=${tris} exceeds cap ${spec.caps[tier]}`);
        assert.ok(kb <= spec.kb[tier], `${rel}: ${kb.toFixed(1)} kB exceeds cap ${spec.kb[tier]} kB`);
        stats[tier] = { tris, bytes, kb };
      }
      assert.ok(stats.lite.tris < stats.hd.tris, `${name}: lite tris (${stats.lite.tris}) must be strictly < hd (${stats.hd.tris})`);
      assert.ok(stats.lite.bytes < stats.hd.bytes, `${name}: lite bytes (${stats.lite.bytes}) must be strictly < hd (${stats.hd.bytes})`);
      lines.push(`${name.replace(/_sculpt$/, '')}:${stats.lite.tris}/${stats.hd.tris}t`);
    }
    return lines.join(', ');
  });

  await check('Zero NaN/Inf, unit normals, UV in [0,1], zero degenerate 3D/UV tris, 100% outward corner normals & positive signed solid volume', async () => {
    let totalTris = 0;
    for (const tier of TIERS) {
      for (const name of NAMES) {
        const spec = ASSETS[name];
        const root = loadedThree[`${tier}/${name}`];
        root.updateMatrixWorld(true);
        let solidVol = 0;
        for (const mesh of meshesOf(root)) {
          const g = mesh.geometry;
          const idx = g.index;
          const pos = g.getAttribute('position');
          const nrm = g.getAttribute('normal');
          const uv = g.getAttribute('uv');
          assert.ok(idx && idx.count % 3 === 0, `${tier}/${name}/${mesh.name}: not indexed`);
          assert.ok(pos && nrm && uv, `${tier}/${name}/${mesh.name}: missing position/normal/uv`);
          const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
          const nA = new THREE.Vector3(), nB = new THREE.Vector3(), nC = new THREE.Vector3();
          const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fn = new THREE.Vector3();
          const normalMat = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
          for (let i = 0; i < pos.count; i++) {
            const vals = [pos.getX(i), pos.getY(i), pos.getZ(i), nrm.getX(i), nrm.getY(i), nrm.getZ(i), uv.getX(i), uv.getY(i)];
            assert.ok(vals.every(Number.isFinite), `${tier}/${name}: non-finite vertex ${i}`);
            assert.ok(Math.abs(Math.hypot(vals[3], vals[4], vals[5]) - 1) < 0.04, `${tier}/${name}: non-unit normal ${i}`);
            assert.ok(vals[6] >= -0.002 && vals[6] <= 1.002 && vals[7] >= -0.002 && vals[7] <= 1.002, `${tier}/${name}: UV out of bounds`);
          }
          let degen3d = 0, degenUv = 0, backCorners = 0;
          for (let t = 0; t < idx.count; t += 3) {
            const i0 = idx.getX(t), i1 = idx.getX(t + 1), i2 = idx.getX(t + 2);
            vA.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
            vB.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
            vC.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);
            e1.subVectors(vB, vA);
            e2.subVectors(vC, vA);
            fn.crossVectors(e1, e2);
            if (fn.length() < 1e-9) degen3d++;
            solidVol += vA.dot(e1.clone().cross(vC)) / 6; // wait: vA . (vB x vC) / 6
            nA.fromBufferAttribute(nrm, i0).applyMatrix3(normalMat).normalize();
            nB.fromBufferAttribute(nrm, i1).applyMatrix3(normalMat).normalize();
            nC.fromBufferAttribute(nrm, i2).applyMatrix3(normalMat).normalize();
            if (!mesh.material.alphaTest) {
              if (nA.dot(fn) <= 0 || nB.dot(fn) <= 0 || nC.dot(fn) <= 0) backCorners++;
            }
            const u0 = uv.getX(i0), w0 = uv.getY(i0);
            const u1 = uv.getX(i1), w1 = uv.getY(i1);
            const u2 = uv.getX(i2), w2 = uv.getY(i2);
            if (Math.abs((u1 - u0) * (w2 - w0) - (w1 - w0) * (u2 - u0)) < 1e-9) degenUv++;
            totalTris++;
          }
          assert.equal(degen3d, 0, `${tier}/${name}/${mesh.name}: ${degen3d} degenerate 3D triangles`);
          assert.equal(degenUv, 0, `${tier}/${name}/${mesh.name}: ${degenUv} degenerate UV triangles`);
          assert.equal(backCorners, 0, `${tier}/${name}/${mesh.name}: ${backCorners} triangles with inward normals`);

          // H1: Welded manifold topology check on every solid opaque mesh (0 open edges, 0 bad winding, 0 non-manifold)
          if (!mesh.material.alphaTest && !mesh.material.side) {
            const weldMap = new Map();
            const weldId = new Int32Array(pos.count);
            for (let i = 0; i < pos.count; i++) {
              vA.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
              const k = `${Math.round(vA.x * 1e4)},${Math.round(vA.y * 1e4)},${Math.round(vA.z * 1e4)}`;
              if (!weldMap.has(k)) weldMap.set(k, weldMap.size);
              weldId[i] = weldMap.get(k);
            }
            const edges = new Map();
            for (let t = 0; t < idx.count; t += 3) {
              const tri = [weldId[idx.getX(t)], weldId[idx.getX(t + 1)], weldId[idx.getX(t + 2)]];
              if (tri[0] === tri[1] || tri[1] === tri[2] || tri[2] === tri[0]) continue;
              for (let e = 0; e < 3; e++) {
                const a = tri[e], b = tri[(e + 1) % 3];
                const key = a < b ? `${a}_${b}` : `${b}_${a}`;
                const rec = edges.get(key) ?? { fwd: 0, rev: 0 };
                if (a < b) rec.fwd++; else rec.rev++;
                edges.set(key, rec);
              }
            }
            let openE = 0, badW = 0, nonMan = 0;
            for (const rec of edges.values()) {
              const tot = rec.fwd + rec.rev;
              if (tot === 1) openE++;
              else if (tot === 2 && (rec.fwd !== 1 || rec.rev !== 1)) badW++;
              else if (tot > 2) nonMan++;
            }
            assert.equal(openE, 0, `H1: ${tier}/${name}/${mesh.name} has ${openE} open edges after welding`);
            assert.equal(badW, 0, `H1: ${tier}/${name}/${mesh.name} has ${badW} inconsistently wound shared edges`);
            assert.equal(nonMan, 0, `H1: ${tier}/${name}/${mesh.name} has ${nonMan} non-manifold edges`);
          }
          // L9: Pomegranate smooth cast-bronze normal continuity (< 5 deg across coincident vertices)
          if (name === 'temple_pomegranate_sculpt') {
            const nrmGroups = new Map();
            for (let i = 0; i < pos.count; i++) {
              vA.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
              nA.fromBufferAttribute(nrm, i).applyMatrix3(normalMat).normalize();
              const k = `${Math.round(vA.x * 1e4)},${Math.round(vA.y * 1e4)},${Math.round(vA.z * 1e4)}`;
              const arr = nrmGroups.get(k) ?? [];
              arr.push([nA.x, nA.y, nA.z]);
              nrmGroups.set(k, arr);
            }
            let maxAng = 0;
            for (const arr of nrmGroups.values()) {
              for (let a = 0; a < arr.length; a++) {
                for (let b = a + 1; b < arr.length; b++) {
                  const d = Math.max(-1, Math.min(1, arr[a][0] * arr[b][0] + arr[a][1] * arr[b][1] + arr[a][2] * arr[b][2]));
                  maxAng = Math.max(maxAng, Math.acos(d) * 180 / Math.PI);
                }
              }
            }
            assert.ok(maxAng < 5.0, `L9: ${tier}/temple_pomegranate_sculpt normal discontinuity ${maxAng.toFixed(2)} deg >= 5 deg`);
          }
          // M6: Rosette outer XY radius <= 0.980 amos (tighter than staging 0.9817)
          if (name === 'temple_rosette_sculpt') {
            let maxRxy = 0;
            for (let i = 0; i < pos.count; i++) {
              vA.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
              maxRxy = Math.max(maxRxy, Math.hypot(vA.x, vA.y));
            }
            assert.ok(maxRxy <= 0.980, `M6: ${tier}/temple_rosette_sculpt maxRxy=${maxRxy.toFixed(4)} > 0.980 amos`);
          }
        }
        if (spec.closedSolid) {
          // Exact signed volume check using vA . (vB x vC) / 6
          let signedVol = 0;
          const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), cr = new THREE.Vector3();
          for (const mesh of meshesOf(root)) {
            const idx = mesh.geometry.index, pos = mesh.geometry.getAttribute('position');
            for (let t = 0; t < idx.count; t += 3) {
              a.fromBufferAttribute(pos, idx.getX(t)).applyMatrix4(mesh.matrixWorld);
              b.fromBufferAttribute(pos, idx.getX(t + 1)).applyMatrix4(mesh.matrixWorld);
              c.fromBufferAttribute(pos, idx.getX(t + 2)).applyMatrix4(mesh.matrixWorld);
              signedVol += a.dot(cr.crossVectors(b, c)) / 6;
            }
          }
          assert.ok(signedVol > 0, `${tier}/${name}: closed solid has non-positive signed volume ${signedVol.toFixed(4)}`);
        }
      }
    }
    return `${totalTris.toLocaleString()} tris checked across 16 runtime GLBs, 0 degenerate, 0 inverted`;
  });

  console.log('\n=== 2/5 Pivot & Bounding-Box Fidelity + 3 Amah x 2 Grid Grounding (P3) ===');

  await check('All 8 assets preserve exact original reference bounding boxes & pivot origins (lite & hd)', async () => {
    const notes = [];
    for (const name of NAMES) {
      const { refBox, tol } = ASSETS[name];
      for (const tier of TIERS) {
        const root = loadedThree[`${tier}/${name}`];
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root, true);
        const got = [[box.min.x, box.max.x], [box.min.y, box.max.y], [box.min.z, box.max.z]];
        for (let k = 0; k < 3; k++) {
          const span = refBox[k][1] - refBox[k][0];
          const relFactor = ASSETS[name].leafCard && k !== 1 ? 0.08 : 0.03;
          const axisTol = tier === 'lite' ? Math.max(tol, span * relFactor) : tol;
          assert.ok(
            Math.abs(got[k][0] - refBox[k][0]) <= axisTol && Math.abs(got[k][1] - refBox[k][1]) <= axisTol,
            `${tier}/${name} axis ${k}: got [${got[k].map((v) => v.toFixed(3))}] vs ref [${refBox[k]}] (tol=${axisTol.toFixed(3)})`,
          );
        }
      }
      notes.push(name.replace(/_sculpt$/, ''));
    }
    return `8/8 assets within tight reference bbox/pivot tolerances`;
  });

  await check('P3/H2/H3/M6: Transformed-triangle grounding (HD+Lite, tunnels active, 2 eras x 3 Amah x 2 grids), 0 pokes on >=22 sheni-streets & exact tri-tri M6', async () => {
    const segTriHit = (p0, p1, a, b, c) => {
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
      const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
      const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
      const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x;
      const det = e1x * hx + e1y * hy + e1z * hz;
      if (Math.abs(det) < 1e-10) return false;
      const inv = 1 / det;
      const sx = p0[0] - a[0], sy = p0[1] - a[1], sz = p0[2] - a[2];
      const u = (sx * hx + sy * hy + sz * hz) * inv;
      if (u < -1e-6 || u > 1 + 1e-6) return false;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
      const v = (dx * qx + dy * qy + dz * qz) * inv;
      if (v < -1e-6 || u + v > 1 + 1e-6) return false;
      const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
      return t >= -1e-6 && t <= 1 + 1e-6;
    };
    const triTriHit = (a0, a1, a2, b0, b1, b2) =>
      segTriHit(a0, a1, b0, b1, b2) || segTriHit(a1, a2, b0, b1, b2) || segTriHit(a2, a0, b0, b1, b2)
      || segTriHit(b0, b1, a0, a1, a2) || segTriHit(b1, b2, a0, a1, a2) || segTriHit(b2, b0, a0, a1, a2);

    const loadGlbTris = async (bufOrPath) => {
      const doc = typeof bufOrPath === 'string'
        ? await io.read(path.join(ROOT, bufOrPath))
        : await io.readBinary(new Uint8Array(bufOrPath));
      const verts = [];
      const visit = (node, m) => {
        const lm = new THREE.Matrix4();
        const raw = node.getMatrix();
        if (raw && raw.length === 16) lm.fromArray(raw);
        else lm.compose(new THREE.Vector3(...node.getTranslation()), new THREE.Quaternion(...node.getRotation()), new THREE.Vector3(...node.getScale()));
        const wm = m.clone().multiply(lm);
        const mesh = node.getMesh();
        if (mesh) {
          for (const pr of mesh.listPrimitives()) {
            const pos = pr.getAttribute('POSITION');
            const idx = pr.getIndices().getArray();
            const v = new THREE.Vector3(), p = [0, 0, 0], arr = [];
            for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, p); v.set(p[0], p[1], p[2]).applyMatrix4(wm); arr.push(v.x, v.y, v.z); }
            for (let i = 0; i < idx.length; i++) { const o = idx[i] * 3; verts.push(arr[o], arr[o + 1], arr[o + 2]); }
          }
        }
        for (const c of node.listChildren()) visit(c, wm);
      };
      for (const c of doc.getRoot().listScenes()[0].listChildren()) visit(c, new THREE.Matrix4());
      return new Float32Array(verts);
    };

    const buildTriLookup = (mesh, scale = 1) => {
      const pos = mesh.geometry.attributes.position;
      const idx = mesh.geometry.index;
      const start = mesh.geometry.drawRange?.start ?? 0;
      const rawCount = idx ? idx.count : pos.count;
      const count = Math.min(rawCount - start, mesh.geometry.drawRange?.count ?? rawCount);
      const CELL = 25 * scale;
      const grid = new Map();
      const tris = [];
      const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
      mesh.updateMatrixWorld(true);
      for (let i = start; i + 2 < start + count; i += 3) {
        const a = idx ? idx.getX(i) : i, b = idx ? idx.getX(i + 1) : i + 1, c = idx ? idx.getX(i + 2) : i + 2;
        va.fromBufferAttribute(pos, a).applyMatrix4(mesh.matrixWorld);
        vb.fromBufferAttribute(pos, b).applyMatrix4(mesh.matrixWorld);
        vc.fromBufferAttribute(pos, c).applyMatrix4(mesh.matrixWorld);
        const ti = tris.length;
        tris.push(va.x, va.y, va.z, vb.x, vb.y, vb.z, vc.x, vc.y, vc.z);
        const x0 = Math.floor(Math.min(va.x, vb.x, vc.x) / CELL), x1 = Math.floor(Math.max(va.x, vb.x, vc.x) / CELL);
        const z0 = Math.floor(Math.min(va.z, vb.z, vc.z) / CELL), z1 = Math.floor(Math.max(va.z, vb.z, vc.z) / CELL);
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
        const arr = grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`);
        if (!arr) return null;
        let best = -Infinity;
        for (const ti of arr) {
          const ax = tris[ti], ay = tris[ti + 1], az = tris[ti + 2];
          const bx = tris[ti + 3], by = tris[ti + 4], bz = tris[ti + 5];
          const cx = tris[ti + 6], cy = tris[ti + 7], cz = tris[ti + 8];
          const d = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
          if (Math.abs(d) < 1e-9) continue;
          const u = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / d;
          const v = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / d;
          if (u >= -1e-4 && v >= -1e-4 && u + v <= 1 + 1e-4) {
            const y = ay + u * (by - ay) + v * (cy - ay);
            if (y > best) best = y;
          }
        }
        return best > -Infinity ? best : null;
      };
    };

    const minClearance = (verts, matArr, instIdx, groundAt, scale = 1) => {
      const o = instIdx * 16;
      let best = Infinity, hits = 0;
      for (let i = 0; i < verts.length; i += 3) {
        const lx = verts[i], ly = verts[i + 1], lz = verts[i + 2];
        const wx = (matArr[o] * lx + matArr[o + 4] * ly + matArr[o + 8] * lz + matArr[o + 12]) * scale;
        const wy = (matArr[o + 1] * lx + matArr[o + 5] * ly + matArr[o + 9] * lz + matArr[o + 13]) * scale;
        const wz = (matArr[o + 2] * lx + matArr[o + 6] * ly + matArr[o + 10] * lz + matArr[o + 14]) * scale;
        const gy = groundAt(wx, wz);
        if (gy === null) continue;
        hits++;
        const gap = wy - gy;
        if (gap < best) best = gap;
      }
      assert.ok(hits > 0, `Transformed-triangle check had 0 terrain hits for instance #${instIdx}`);
      return best;
    };

    const rockTris = {};
    for (const [layer, asset] of [
      ['outcrops', 'judean_outcrop_crag_sculpt'],
      ['moriah-bedrock', 'judean_bedrock_ledge_sculpt'],
      ['karst-scarps', 'judean_karst_scarp_sculpt'],
      ['talus-scree', 'judean_talus_boulder_sculpt'],
    ]) {
      const hd = await loadGlbTris(`public/models/hd/${asset}.glb`);
      const lite = await loadGlbTris(`public/models/lite/${asset}.glb`);
      const stgHd = await loadGlbTris(execFileSync('git', ['show', `864323f8:public/models/hd/${asset}.glb`]));
      const stgLite = await loadGlbTris(execFileSync('git', ['show', `864323f8:public/models/lite/${asset}.glb`]));
      rockTris[layer] = { hd, lite, stgHd, stgLite };
    }

    const mats = texMod.createMaterialLibrary({ quality: 'high' });
    const terrain = sceneMod.buildJerusalemTerrain(mats, makeSkyUniforms(), { vegetation: 1, keepClear: sceneMod.inHillClearing });
    const groundMesh = terrain.openingMeshes[0];
    assert.ok(groundMesh?.isMesh, 'Missing rendered ground mesh');
    let checkedInst = 0;

    for (const era of ['bayis_shlishi', 'bayis_sheni']) {
      terrain.setMountMode(era === 'bayis_sheni' ? 'herodian' : 'square');
      terrain.setTunnelOpenings(true, era);
      for (const std of Object.values(unitsMod.AMAH_STANDARDS)) {
        const s = std.meters / 0.48;
        terrain.group.scale.setScalar(s);
        terrain.group.updateMatrixWorld(true);
        for (const coarse of [false, true]) {
          terrain.setCoarse(coarse);
          terrain.group.updateMatrixWorld(true);
          const groundAt = buildTriLookup(groundMesh, s);
          for (const [layer, { hd, lite, stgHd, stgLite }] of Object.entries(rockTris)) {
            let mesh = null;
            terrain.group.traverse((o) => { if (o.isInstancedMesh && o.name === layer && o.userData.sculptAsset) mesh = o; });
            assert.ok(mesh, `Missing rock layer ${layer}`);
            const count = mesh.userData.fullCount ?? mesh.count;
            const arr = mesh.userData.fullMatrices ?? mesh.instanceMatrix.array;
            for (const [tier, cur, stg] of [['hd', hd, stgHd], ['lite', lite, stgLite]]) {
              let newlyFloating = 0;
              for (let i = 0; i < count; i++) {
                if (arr[i * 16 + 13] < -150) continue;
                const gNew = minClearance(cur, arr, i, groundAt, s);
                checkedInst++;
                if (gNew > 0.005 * s) {
                  const gStg = minClearance(stg, arr, i, groundAt, s);
                  if (gStg <= 0.005 * s) newlyFloating++;
                }
              }
              assert.equal(newlyFloating, 0, `H2: ${tier}/${era}/${std.meters}m/${coarse ? 'coarse' : 'fine'} ${layer} has ${newlyFloating} newly floating instances vs staging`);
            }
          }
        }
      }
    }
    terrain.group.scale.setScalar(1);
    terrain.setTunnelOpenings(false);
    terrain.group.updateMatrixWorld(true);
    terrain.setCoarse(false);

    // H3: Zero tussock grass protrusions through ALL >= 22 loaded High/Ultra Bayis Sheni street meshes (Lite & HD)
    const city = cityMod.buildJerusalemCity(mats, { terrainHeightAt: terrain.heightAt });
    city.setQuality('high');
    city.setEra('bayis_sheni');
    if (city.ready) await city.ready;
    city.group.updateMatrixWorld(true);
    const streetLookups = [];
    city.group.traverse((o) => {
      if (!o.isMesh || !o.visible || !/street/i.test(o.name)) return;
      o.geometry.computeBoundingBox();
      streetLookups.push({ name: o.name, box: o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld), triY: buildTriLookup(o) });
    });
    assert.ok(streetLookups.length >= 22, `H3: Expected >= 22 visible Bayis Sheni street meshes, got ${streetLookups.length}`);
    const tussockMesh = terrain.group.getObjectByName('terrace-grass')?.children?.[0];
    assert.ok(tussockMesh, 'Missing terrace-grass mesh');
    const tArr = tussockMesh.userData.fullMatrices ?? tussockMesh.instanceMatrix.array;
    const tCount = tussockMesh.userData.fullCount ?? tussockMesh.count;
    for (const tier of TIERS) {
      const tv = await loadGlbTris(`public/models/${tier}/judean_tussock_grass_sculpt.glb`);
      for (let i = 0; i < tCount; i++) {
        const o = i * 16;
        const ix = tArr[o + 12], iy = tArr[o + 13], iz = tArr[o + 14];
        if (iy < -150) continue;
        for (const st of streetLookups) {
          if (ix + 2 < st.box.min.x || ix - 2 > st.box.max.x || iz + 2 < st.box.min.z || iz - 2 > st.box.max.z) continue;
          for (let k = 0; k < tv.length; k += 3) {
            const wx = tArr[o] * tv[k] + tArr[o + 4] * tv[k + 1] + tArr[o + 8] * tv[k + 2] + ix;
            const wy = tArr[o + 1] * tv[k] + tArr[o + 5] * tv[k + 1] + tArr[o + 9] * tv[k + 2] + iy;
            const wz = tArr[o + 2] * tv[k] + tArr[o + 6] * tv[k + 1] + tArr[o + 10] * tv[k + 2] + iz;
            const sy = st.triY(wx, wz);
            assert.ok(!(sy !== null && wy > sy + 0.005 && iy <= sy + 0.30),
              `H3: ${tier} tussock #${i} protrudes ${((wy - (sy ?? 0)) * 100).toFixed(1)} cm through ${st.name}`);
          }
        }
      }
    }
    city.dispose?.();

    // M6: Exact Möller triangle-triangle intersection test on Devir Kodesh HaKodashim rosetteIn x curtainRing (Lite & HD)
    const arch = archMod.buildTempleArchitecture(mats);
    const archSwapper = ornamentMod.createSculptedAssetSwapper(arch.group, { ornamentScale: 0.48 });
    await archSwapper.setQuality('ultra');
    arch.group.updateMatrixWorld(true);
    let rosetteMeshes = 0;
    let devirRosette64 = null;
    let ringMesh = null;
    arch.group.traverse((o) => {
      if (!o.isInstancedMesh) return;
      if (o.userData.sculptAsset === 'temple_rosette_sculpt') {
        rosetteMeshes++;
        assert.notEqual(o.geometry, o.userData.baseGeometry, 'Rosette failed to swap to HD GLB');
        assert.ok(o.geometry.index && o.geometry.index.count > 0, 'Swapped rosette must be indexed');
        o.geometry.computeBoundingBox();
        const b = o.geometry.boundingBox;
        assert.ok(Math.max(Math.abs(b.min.x), Math.abs(b.max.x), Math.abs(b.min.y), Math.abs(b.max.y)) <= 0.980 * 0.48 + 1e-3,
          'M6: Swapped rosette exceeds 0.980 amah outer radius');
        if (o.name === 'Kodesh HaKodashim: rosetteIn' && o.count === 64) devirRosette64 = o;
      }
      if (o.name === 'Kodesh HaKodashim: curtainRing' && o.count > 0 && !ringMesh) ringMesh = o;
    });
    assert.ok(rosetteMeshes > 0 && devirRosette64 && ringMesh, 'M6: Missing Devir rosetteIn(64) or curtainRing mesh');
    const m4 = new THREE.Matrix4(), vTmp = new THREE.Vector3();
    const ringData = [];
    {
      const rPos = ringMesh.geometry.attributes.position, rIdx = ringMesh.geometry.index;
      const rN = rIdx ? rIdx.count : rPos.count;
      for (let j = 0; j < ringMesh.count; j++) {
        ringMesh.getMatrixAt(j, m4);
        m4.premultiply(ringMesh.matrixWorld);
        const tris = [];
        const box = new THREE.Box3();
        for (let i = 0; i < rN; i += 3) {
          const tri = [];
          for (let k = 0; k < 3; k++) {
            vTmp.fromBufferAttribute(rPos, rIdx ? rIdx.getX(i + k) : i + k).applyMatrix4(m4);
            box.expandByPoint(vTmp);
            tri.push([vTmp.x, vTmp.y, vTmp.z]);
          }
          tris.push(tri);
        }
        ringData.push({ j, tris, box });
      }
    }
    const devirCounts = {};
    for (const tier of TIERS) {
      const flat = await loadGlbTris(`public/models/${tier}/temple_rosette_sculpt.glb`);
      const localTris = [];
      for (let i = 0; i < flat.length; i += 9) {
        localTris.push([
          [flat[i] * 0.48, flat[i + 1] * 0.48, flat[i + 2] * 0.48],
          [flat[i + 3] * 0.48, flat[i + 4] * 0.48, flat[i + 5] * 0.48],
          [flat[i + 6] * 0.48, flat[i + 7] * 0.48, flat[i + 8] * 0.48],
        ]);
      }
      const pairs = [];
      for (let i = 0; i < devirRosette64.count; i++) {
        devirRosette64.getMatrixAt(i, m4);
        m4.premultiply(devirRosette64.matrixWorld);
        const rBox = new THREE.Box3();
        const rTris = localTris.map((t) => t.map((p) => {
          vTmp.set(p[0], p[1], p[2]).applyMatrix4(m4);
          rBox.expandByPoint(vTmp);
          return [vTmp.x, vTmp.y, vTmp.z];
        }));
        for (const rd of ringData) {
          if (!rBox.intersectsBox(rd.box)) continue;
          let hit = false;
          outer: for (const ta of rTris) {
            for (const tb of rd.tris) {
              if (triTriHit(ta[0], ta[1], ta[2], tb[0], tb[1], tb[2])) { hit = true; break outer; }
            }
          }
          if (hit) pairs.push(`${i}/${rd.j}`);
        }
      }
      for (const forbidden of ['56/34', '59/25', '60/37', '63/46']) {
        assert.ok(!pairs.includes(forbidden), `M6: ${tier} rosette still intersects Devir curtain ring pair ${forbidden}`);
      }
      assert.ok(pairs.length <= 4, `M6: ${tier} exact tri-tri Devir overlaps=${pairs.length} > 4 (${pairs.join(', ')})`);
      devirCounts[tier] = pairs.length;
    }

    archSwapper.dispose();
    arch.dispose();
    terrain.dispose();
    mats.dispose();
    return `${checkedInst.toLocaleString()} HD+Lite rock×era×amah×grid checks (tunnels active, 0 newly floating), 0 pokes across ${streetLookups.length} sheni-streets, Devir exact tri-tri lite=${devirCounts.lite}/hd=${devirCounts.hd} <= 4`;
  });

  console.log('\n=== 3/5 P5 Luminance, Matte Roughness, Maquis Leaf-Cards & WebGPU TSL Parity ===');

  await check('P5 Limestone luminance Y >= 0.55, matte roughness, metallic Rimon, opaque FrontSide solids & alpha-tested Maquis cards', async () => {
    const notes = [];
    for (const tier of TIERS) {
      for (const name of NAMES) {
        const spec = ASSETS[name];
        const rel = `public/models/${tier}/${name}.glb`;
        const { gltf, imageOf } = readGlbRaw(rel);
        for (const mat of gltf.materials) {
          const pbr = mat.pbrMetallicRoughness;
          assert.ok(pbr.baseColorTexture && pbr.metallicRoughnessTexture && mat.normalTexture && mat.occlusionTexture,
            `${rel}/${mat.name}: missing baked PBR maps`);
          const isMask = mat.alphaMode === 'MASK';
          assert.equal(Boolean(mat.doubleSided), isMask, `${rel}/${mat.name}: only alpha-tested leaf cards may be doubleSided`);
          if (spec.leafCard && /foliage/i.test(mat.name)) {
            assert.equal(mat.alphaMode, 'MASK', `${rel}/${mat.name}: must be MASK`);
            assert.ok((mat.alphaCutoff ?? 0.5) >= 0.45, `${rel}/${mat.name}: alphaCutoff must be >= 0.45`);
          } else {
            assert.equal(mat.alphaMode ?? 'OPAQUE', 'OPAQUE', `${rel}/${mat.name}: solid material must be OPAQUE`);
            assert.equal(Boolean(mat.doubleSided), false, `${rel}/${mat.name}: solid material must be FrontSide`);
          }
        }
        const firstMat = gltf.materials[0];
        const colImg = await pixelsOf(imageOf(firstMat.pbrMetallicRoughness.baseColorTexture));
        const nrmImg = await pixelsOf(imageOf(firstMat.normalTexture));
        const ormImg = await pixelsOf(imageOf(firstMat.pbrMetallicRoughness.metallicRoughnessTexture));
        const expectedPx = tier === 'hd' ? 1024 : 512;
        assert.equal(colImg.width, expectedPx, `${rel}: expected ${expectedPx} px albedo`);

        // Non-flat normal map check
        let bent = 0;
        for (let i = 0; i < nrmImg.rgba.length; i += 4) {
          if (Math.hypot(nrmImg.rgba[i] - 128, nrmImg.rgba[i + 1] - 128) > 10) bent++;
        }
        assert.ok(bent / (nrmImg.width * nrmImg.height) > 0.04, `${rel}: normal map is flat`);

        if (spec.limestone) {
          let sumY = 0, minTexY = Infinity, sumR = 0, minTexR = Infinity, sumM = 0, cnt = 0;
          const rf = firstMat.pbrMetallicRoughness.roughnessFactor ?? 1;
          const mf = firstMat.pbrMetallicRoughness.metallicFactor ?? 0;
          for (let i = 0; i < colImg.rgba.length; i += 4) {
            const y = luma([linearOf(colImg.rgba[i]), linearOf(colImg.rgba[i + 1]), linearOf(colImg.rgba[i + 2])]);
            sumY += y;
            if (y < minTexY) minTexY = y;
            cnt++;
          }
          let rCnt = 0;
          for (let i = 0; i < ormImg.rgba.length; i += 4) {
            const r = (ormImg.rgba[i + 1] / 255) * rf;
            sumR += r;
            if (r < minTexR) minTexR = r;
            sumM += (ormImg.rgba[i + 2] / 255) * mf;
            rCnt++;
          }
          const avgY = sumY / cnt;
          const avgR = sumR / rCnt;
          const avgM = sumM / rCnt;
          assert.ok(avgY >= 0.55, `${rel}: P5 limestone luminance Y=${avgY.toFixed(3)} < 0.55`);
          assert.ok(avgR >= spec.minRough, `${rel}: limestone roughness ${avgR.toFixed(3)} < ${spec.minRough}`);
          if (name !== 'temple_rosette_sculpt') {
            assert.ok(minTexR >= 0.85, `H4: ${rel} per-texel min roughness ${minTexR.toFixed(3)} < 0.85`);
            assert.ok(minTexY >= 0.65, `H4: ${rel} per-texel min albedo luminance ${minTexY.toFixed(3)} < 0.65`);
          }
          assert.ok(avgM < 0.02, `${rel}: limestone metallic ${avgM.toFixed(3)} >= 0.02`);
          if (tier === 'hd') notes.push(`${name.replace(/_sculpt$/, '')}(Y=${avgY.toFixed(2)}/min${minTexY.toFixed(2)},rMin=${minTexR.toFixed(2)})`);
        } else if (spec.metallic) {
          // Per glTF 2.0 spec, omitted metallicFactor defaults to 1.0 (multiplied by ORM blue channel)
          const mf = firstMat.pbrMetallicRoughness.metallicFactor ?? 1;
          let sumM = 0, cnt = 0;
          for (let i = 0; i < ormImg.rgba.length; i += 16) { sumM += (ormImg.rgba[i + 2] / 255) * mf; cnt++; }
          assert.ok(sumM / cnt >= 0.85, `${rel}: metallic Rimon metalness ${(sumM / cnt).toFixed(2)} < 0.85`);
          // L9: Central body tile roughness strictly <= 0.42 (0 anomalous rough texels)
          let maxBodyR = 0, over042 = 0;
          for (let y = Math.floor(ormImg.height * 0.1); y < Math.floor(ormImg.height * 0.9); y++) {
            for (let x = Math.floor(ormImg.width * 0.02); x < Math.floor(ormImg.width * 0.63); x++) {
              const rVal = ormImg.rgba[(y * ormImg.width + x) * 4 + 1] / 255;
              if (rVal > maxBodyR) maxBodyR = rVal;
              if (rVal > 0.42) over042++;
            }
          }
          assert.equal(over042, 0, `L9: ${rel} has ${over042} central-body roughness texels > 0.42 (max=${maxBodyR.toFixed(3)})`);
          if (tier === 'hd') notes.push(`pomegranate(metal=${(sumM / cnt).toFixed(2)},maxR=${maxBodyR.toFixed(2)})`);
        } else if (spec.leafCard) {
          // Verify maquis leaf cards alpha coverage in right 3/4 of atlas (u >= 0.25)
          let leafPx = 0, cardPx = 0;
          for (let y = 0; y < ormImg.height; y += 2) {
            for (let x = Math.floor(ormImg.width * 0.26); x < ormImg.width; x += 2) {
              const idx = (y * ormImg.width + x) * 4;
              if (ormImg.rgba[idx] / 255 > 0.45) leafPx++;
              cardPx++;
            }
          }
          const share = leafPx / cardPx;
          assert.ok(share >= 0.25 && share <= 0.80, `${rel}: maquis leaf coverage ${(share * 100).toFixed(1)}% outside [25%, 80%]`);
          if (tier === 'hd') notes.push(`maquis(leaf=${(share * 100).toFixed(0)}%)`);
        }
      }
    }
    return notes.join(', ');
  });

  await check('WebGPU TSL parity: maquis wood/leaf-cards, solid limestone rocks, tussock & ornaments compile with 0 tslFallback & 0 leaks', async () => {
    const mats = texMod.createMaterialLibrary({ quality: 'high' });
    const terrain = sceneMod.buildJerusalemTerrain(mats, makeSkyUniforms(), { vegetation: 1 });
    const bridge = tslMod.createTslSceneBridge({ skyUniforms: makeSkyUniforms() });
    bridge.upgradeObject(terrain.group);
    const ownedBefore = bridge.upgradedCount;

    const swapper = ornamentMod.createSculptedAssetSwapper(terrain.group);
    // M8: Mount Lite first ('high') to capture real Lite per-vertex AO separately from HD ('ultra')
    await swapper.setQuality('high');
    const liteRockVao = new Map();
    const ROCK_LAYERS = new Set(['outcrops', 'karst-scarps', 'talus-scree', 'moriah-bedrock']);
    terrain.group.traverse((o) => {
      if (!o.isInstancedMesh || !ROCK_LAYERS.has(o.name) || !o.userData.sculptAsset) return;
      assert.notEqual(o.geometry, o.userData.baseGeometry, `H4/M8: ${o.name} failed to mount Lite GLB on high quality`);
      const vc = o.geometry.getAttribute('color');
      let minV = Infinity, sumV = 0;
      for (let i = 0; i < vc.count; i++) {
        const yv = luma([vc.getX(i), vc.getY(i), vc.getZ(i)]);
        if (yv < minV) minV = yv;
        sumV += yv;
      }
      liteRockVao.set(o.name, { minVao: minV, meanVao: sumV / vc.count });
    });
    await swapper.setQuality('ultra');

    const stubGpu = new TWG.WebGPURenderer({
      canvas: { width: 64, height: 64, style: {}, addEventListener() {}, removeEventListener() {} },
    });
    stubGpu.hasCompatibility = () => true;
    stubGpu.hasFeature = () => true;
    stubGpu._bindings = { getSharedBindGroup: (g) => g };
    const scene = new TWG.Scene(), cam = new TWG.PerspectiveCamera(), sun = new TWG.DirectionalLight();
    const lightsNode = new TWG.LightsNode().setLights([sun]);

    const compileMesh = (mesh, material, label) => {
      assert.ok((material.isNodeMaterial || material.onBeforeCompile === THREE.Material.prototype.onBeforeCompile) && !material.userData?.tslFallback,
        `${label}: fell back to non-TSL material`);
      const proxy = Object.assign(Object.create(mesh), { material });
      const builder = stubGpu.backend.createNodeBuilder(proxy, stubGpu);
      builder.scene = scene;
      builder.camera = cam;
      builder.lightsNode = lightsNode;
      builder.build();
      const wgsl = `${builder.vertexShader}\n${builder.fragmentShader}`;
      const re = /smoothstep\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,/g;
      let m;
      while ((m = re.exec(wgsl))) {
        assert.ok(parseFloat(m[1]) < parseFloat(m[2]), `${label}: reversed smoothstep ${m[0]}`);
      }
      return builder.fragmentShader;
    };

    const checked = [];
    const rockLumNotes = [];
    for (const lname of ['maquis-scrub', 'terrace-grass', 'outcrops', 'karst-scarps', 'talus-scree', 'moriah-bedrock']) {
      let mesh = null;
      terrain.group.traverse((o) => { if (o.isInstancedMesh && o.name === lname && o.userData.sculptAsset) mesh = o; });
      assert.ok(mesh, `Missing ${lname}`);
      assert.notEqual(mesh.geometry, mesh.userData.baseGeometry, `${lname} failed to swap to HD GLB`);
      if (lname === 'maquis-scrub') {
        assert.ok(Array.isArray(mesh.material) && mesh.material.length === 2, 'maquis-scrub must split into [wood, leaf-cards] materials');
        const [wood, leaves] = mesh.material;
        assert.equal(wood.side, THREE.FrontSide, 'maquis wood must be FrontSide');
        assert.equal(wood.alphaTest, 0, 'maquis wood must have alphaTest = 0');
        assert.equal(leaves.side, THREE.DoubleSide, 'maquis leaf cards must be DoubleSide');
        assert.ok(leaves.alphaTest > 0.3, 'maquis leaf cards must be alpha-tested');
        const solidWgsl = compileMesh(mesh, wood, 'maquis-wood');
        const leafWgsl = compileMesh(mesh, leaves, 'maquis-leaves');
        assert.doesNotMatch(solidWgsl, /discard/, 'maquis wood must not discard');
        assert.match(leafWgsl, /discard/, 'maquis leaf cards must discard');
        checked.push('maquis(wood+cards)');
      } else if (lname === 'terrace-grass') {
        // M7: Tussock grass blades must have aLeaf === 0 so GLSL (vLeaf > 0.5) & WGSL (jitter * leaf) match 100%
        const aLeaf = mesh.geometry.getAttribute('aLeaf');
        assert.ok(aLeaf, 'terrace-grass missing aLeaf attribute');
        for (let i = 0; i < aLeaf.count; i++) assert.equal(aLeaf.getX(i), 0, `M7: tussock vertex ${i} aLeaf=${aLeaf.getX(i)} !== 0`);
        compileMesh(mesh, mesh.material, lname);
        checked.push('tussock(aLeaf=0)');
      } else if (ROCK_LAYERS.has(lname)) {
        // H4: Sculpted limestone rocks preserve UVs + baked PBR maps & runtime luminance Y >= 0.55!
        assert.ok(mesh.geometry.hasAttribute('uv'), `H4: ${lname} stripped UVs`);
        assert.equal(mesh.material.name, 'sculpted-rock-pbr', `H4: ${lname} must use sculpted-rock-pbr material`);
        assert.ok(mesh.material.map && mesh.material.normalMap && mesh.material.roughnessMap, `H4: ${lname} missing baked PBR maps`);
        assert.equal(mesh.material.side, THREE.FrontSide, `H4: ${lname} must be FrontSide`);
        assert.equal(mesh.material.defines?.TB_NO_POINT_LIGHTS, '', `H4: ${lname} must define TB_NO_POINT_LIGHTS`);
        assert.ok(!('TB_SOLID_LIMESTONE_STRATA' in (mesh.material.defines ?? {})), `H4: ${lname} must not overwrite baked maps with procedural strata`);
        compileMesh(mesh, mesh.material, lname);

        // H4: Check STRICT per-texel minimum albedo * tier-specific min vertexAO * min instanceColor (including Outcrop #1638!) >= 0.55 on BOTH Lite and HD!
        const asset = mesh.userData.sculptAsset;
        let worstPerTexelY = Infinity;
        let meanRuntimeY = 0;
        const vCol = mesh.geometry.getAttribute('color');
        let minVaoHd = Infinity, sumVaoHd = 0;
        for (let i = 0; i < vCol.count; i++) {
          const yv = luma([vCol.getX(i), vCol.getY(i), vCol.getZ(i)]);
          if (yv < minVaoHd) minVaoHd = yv;
          sumVaoHd += yv;
        }
        const vaoByTier = {
          lite: liteRockVao.get(lname),
          hd: { minVao: minVaoHd, meanVao: sumVaoHd / vCol.count },
        };
        assert.ok(vaoByTier.lite, `M8: Missing Lite vertex AO for ${lname}`);
        let minInst = 1, meanInst = 1;
        if (mesh.instanceColor) {
          const ic = mesh.userData.fullColors ?? mesh.instanceColor.array;
          const iCount = mesh.userData.fullCount ?? mesh.instanceColor.count;
          let sumI = 0;
          minInst = Infinity;
          for (let i = 0; i < iCount; i++) {
            const yi = luma([ic[i * 3], ic[i * 3 + 1], ic[i * 3 + 2]]);
            if (yi < minInst) minInst = yi;
            sumI += yi;
          }
          meanInst = sumI / iCount;
          if (lname === 'outcrops') {
            const y1638 = luma([ic[1638 * 3], ic[1638 * 3 + 1], ic[1638 * 3 + 2]]);
            assert.ok(y1638 >= 0.81, `Outcrop #1638 instanceColor unexpected: ${y1638}`);
          }
        }
        for (const t of TIERS) {
          const { gltf, imageOf } = readGlbRaw(`public/models/${t}/${asset}.glb`);
          const colImg = await pixelsOf(imageOf(gltf.materials[0].pbrMetallicRoughness.baseColorTexture));
          let sumY = 0, minTexY = Infinity, pxCnt = 0;
          for (let i = 0; i < colImg.rgba.length; i += 4) {
            const y = luma([linearOf(colImg.rgba[i]), linearOf(colImg.rgba[i + 1]), linearOf(colImg.rgba[i + 2])]);
            sumY += y;
            if (y < minTexY) minTexY = y;
            pxCnt++;
          }
          const { minVao, meanVao } = vaoByTier[t];
          const minY = minTexY * minVao * minInst;
          if (minY < worstPerTexelY) worstPerTexelY = minY;
          if (t === 'hd') meanRuntimeY = (sumY / pxCnt) * meanVao * meanInst;
          assert.ok(minY >= 0.55, `H4: ${t}/${lname} per-texel worst-case runtime Y=${minY.toFixed(3)} < 0.55 (minTexY=${minTexY.toFixed(3)}, minVao=${minVao.toFixed(3)}, minInst=${minInst.toFixed(3)})`);
        }
        rockLumNotes.push(`${lname}(minTexRtY=${worstPerTexelY.toFixed(3)},avgY=${meanRuntimeY.toFixed(2)})`);
        checked.push(lname);
      } else {
        compileMesh(mesh, mesh.material, lname);
        checked.push(lname);
      }
    }

    // Downgrade to low and verify restoration & 0 disposal leaks (both maquis and all 4 rocks!)
    await swapper.setQuality('low');
    terrain.group.traverse((o) => {
      if (o.isInstancedMesh && o.name === 'maquis-scrub' && o.userData.sculptAsset) {
        assert.ok(!Array.isArray(o.material), 'maquis-scrub must restore single base material on downgrade');
        assert.equal(o.geometry, o.userData.baseGeometry, 'maquis-scrub must restore baseGeometry on downgrade');
      }
      if (o.isInstancedMesh && ROCK_LAYERS.has(o.name) && o.userData.sculptAsset) {
        assert.equal(o.geometry, o.userData.baseGeometry, `${o.name} must restore baseGeometry on downgrade`);
        assert.notEqual(o.material.name, 'sculpted-rock-pbr', `${o.name} must restore plain hillside-rock-opaque on downgrade`);
      }
    });
    swapper.dispose();
    assert.equal(bridge.upgradedCount, ownedBefore, 'TSL bridge leaked upgraded materials on dispose');
    bridge.dispose();
    terrain.dispose();
    mats.dispose();
    return `0 tslFallback, 0 leaks; ${checked.join(', ')}; runtime ${rockLumNotes.join(', ')}`;
  });

  console.log('\n=== 4/5 Impostor Silhouette Parity & Ref-Counted Disposal ===');

  await check('H5: Independent 64-cell + 49-blended-view rasterization (< 12% cov Δ across HD & Lite) + ref-counted 0-leak disposal', async () => {
    const loadGlbParts = async (glbPath) => {
      const doc = await io.read(path.join(ROOT, glbPath));
      const texCache = new Map();
      const buildMipChain = (data, w, h) => {
        const mips = [{ data, w, h }];
        let cur = data, cw = w, ch = h;
        while (cw > 1 || ch > 1) {
          const nw = Math.max(1, cw >> 1), nh = Math.max(1, ch >> 1);
          const next = new Uint8Array(nw * nh * 4);
          for (let y = 0; y < nh; y++) {
            const sy0 = Math.min(ch - 1, y * 2), sy1 = Math.min(ch - 1, y * 2 + 1);
            for (let x = 0; x < nw; x++) {
              const sx0 = Math.min(cw - 1, x * 2), sx1 = Math.min(cw - 1, x * 2 + 1);
              const i00 = (sy0 * cw + sx0) * 4, i10 = (sy0 * cw + sx1) * 4;
              const i01 = (sy1 * cw + sx0) * 4, i11 = (sy1 * cw + sx1) * 4;
              const o = (y * nw + x) * 4;
              for (let c = 0; c < 4; c++) next[o + c] = Math.round((cur[i00 + c] + cur[i10 + c] + cur[i01 + c] + cur[i11 + c]) * 0.25);
            }
          }
          mips.push({ data: next, w: nw, h: nh });
          cur = next; cw = nw; ch = nh;
        }
        return mips;
      };
      const getTex = async (t) => {
        if (!t) return null;
        if (!texCache.has(t)) {
          const { data, info } = await sharp(Buffer.from(t.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
          const raw = new Uint8Array(data);
          texCache.set(t, { data: raw, w: info.width, h: info.height, mips: buildMipChain(raw, info.width, info.height) });
        }
        return texCache.get(t);
      };
      const parts = [];
      const visit = async (node, tx, ty, tz, sx, sy, sz) => {
        const t = node.getTranslation(), s = node.getScale();
        const nx = tx + t[0] * sx, ny = ty + t[1] * sy, nz = tz + t[2] * sz;
        const nsx = sx * s[0], nsy = sy * s[1], nsz = sz * s[2];
        const m = node.getMesh();
        if (m) {
          for (const pr of m.listPrimitives()) {
            const pos = pr.getAttribute('POSITION'), uv = pr.getAttribute('TEXCOORD_0'), idx = pr.getIndices().getArray();
            const mat = pr.getMaterial();
            const mrTex = mat?.getAlphaMode?.() === 'MASK' ? await getTex(mat.getMetallicRoughnessTexture()) : null;
            const baseTex = mat?.getAlphaMode?.() === 'MASK' ? await getTex(mat.getBaseColorTexture()) : null;
            const cutoff = mat?.getAlphaCutoff?.() ?? 0.34;
            const ds = Boolean(mat?.getDoubleSided?.()) || mat?.getAlphaMode?.() === 'MASK';
            const pArr = new Float32Array(pos.getCount() * 3), uvArr = new Float32Array(pos.getCount() * 2), tmp = [0, 0, 0];
            for (let i = 0; i < pos.getCount(); i++) {
              pos.getElement(i, tmp);
              pArr[i * 3] = nx + tmp[0] * nsx; pArr[i * 3 + 1] = ny + tmp[1] * nsy; pArr[i * 3 + 2] = nz + tmp[2] * nsz;
              if (uv) { uv.getElement(i, tmp); uvArr[i * 2] = tmp[0]; uvArr[i * 2 + 1] = tmp[1]; }
            }
            parts.push({ pArr, uvArr, idx, mrTex, baseTex, cutoff, ds });
          }
        }
        for (const c of node.listChildren()) await visit(c, nx, ny, nz, nsx, nsy, nsz);
      };
      for (const c of doc.getRoot().listScenes()[0].listChildren()) await visit(c, 0, 0, 0, 1, 1, 1);
      return parts;
    };

    const sampleMipLevel = (mip, u, v, ch) => {
      const fx = Math.max(0, Math.min(1, u)) * mip.w - 0.5;
      const fy = Math.max(0, Math.min(1, v)) * mip.h - 0.5;
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const tx = fx - x0, ty = fy - y0;
      const cx = (x) => Math.max(0, Math.min(mip.w - 1, x));
      const cy = (y) => Math.max(0, Math.min(mip.h - 1, y));
      const g = (x, y) => mip.data[(cy(y) * mip.w + cx(x)) * 4 + ch] / 255;
      return (g(x0, y0) * (1 - tx) + g(x0 + 1, y0) * tx) * (1 - ty)
        + (g(x0, y0 + 1) * (1 - tx) + g(x0 + 1, y0 + 1) * tx) * ty;
    };
    const sampleTrilinear = (tex, u, v, lod, ch) => {
      const l = Math.max(0, Math.min(tex.mips.length - 1, lod));
      const l0 = Math.floor(l), l1 = Math.min(tex.mips.length - 1, l0 + 1);
      const a0 = sampleMipLevel(tex.mips[l0], u, v, ch);
      if (l0 === l1) return a0;
      return a0 + (sampleMipLevel(tex.mips[l1], u, v, ch) - a0) * (l - l0);
    };

    const rasterMesh = (parts, cy, viewR, dir, S) => {
      const [vx, vy, vz] = dir;
      let rx = vz, rz = -vx;
      const rl = Math.hypot(rx, rz);
      if (rl > 1e-5) { rx /= rl; rz /= rl; } else { rx = 1; rz = 0; }
      const ux = vy * rz, uy = vz * rx - vx * rz, uz = -vy * rx;
      const mask = new Uint8Array(S * S), scale = (S * 0.5) / viewR, half = S * 0.5;
      for (const { pArr, uvArr, idx, mrTex, baseTex, cutoff, ds } of parts) {
        const maskTex = mrTex ?? baseTex;
        const maskCh = mrTex ? 0 : 3;
        for (let t = 0; t + 2 < idx.length; t += 3) {
          const i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2];
          const sx0 = half + (pArr[i0 * 3] * rx + pArr[i0 * 3 + 2] * rz) * scale;
          const sy0 = half - (pArr[i0 * 3] * ux + (pArr[i0 * 3 + 1] - cy) * uy + pArr[i0 * 3 + 2] * uz) * scale;
          const sx1 = half + (pArr[i1 * 3] * rx + pArr[i1 * 3 + 2] * rz) * scale;
          const sy1 = half - (pArr[i1 * 3] * ux + (pArr[i1 * 3 + 1] - cy) * uy + pArr[i1 * 3 + 2] * uz) * scale;
          const sx2 = half + (pArr[i2 * 3] * rx + pArr[i2 * 3 + 2] * rz) * scale;
          const sy2 = half - (pArr[i2 * 3] * ux + (pArr[i2 * 3 + 1] - cy) * uy + pArr[i2 * 3 + 2] * uz) * scale;
          const area = (sx1 - sx0) * (sy2 - sy0) - (sy1 - sy0) * (sx2 - sx0);
          if (Math.abs(area) < 1e-4 || (area > 0 && !ds)) continue;
          const x0 = Math.max(0, Math.floor(Math.min(sx0, sx1, sx2))), x1 = Math.min(S - 1, Math.ceil(Math.max(sx0, sx1, sx2)));
          const y0 = Math.max(0, Math.floor(Math.min(sy0, sy1, sy2))), y1 = Math.min(S - 1, Math.ceil(Math.max(sy0, sy1, sy2)));
          const inv = 1 / area;
          let triLod = 0;
          if (maskTex) {
            const u0 = uvArr[i0 * 2], v0 = uvArr[i0 * 2 + 1];
            const u1 = uvArr[i1 * 2], v1 = uvArr[i1 * 2 + 1];
            const u2 = uvArr[i2 * 2], v2 = uvArr[i2 * 2 + 1];
            const dw0dx = (sy1 - sy2) * inv, dw1dx = (sy2 - sy0) * inv, dw2dx = -dw0dx - dw1dx;
            const dw0dy = (sx2 - sx1) * inv, dw1dy = (sx0 - sx2) * inv, dw2dy = -dw0dy - dw1dy;
            const dudx = (dw0dx * u0 + dw1dx * u1 + dw2dx * u2) * maskTex.w;
            const dvdx = (dw0dx * v0 + dw1dx * v1 + dw2dx * v2) * maskTex.h;
            const dudy = (dw0dy * u0 + dw1dy * u1 + dw2dy * u2) * maskTex.w;
            const dvdy = (dw0dy * v0 + dw1dy * v1 + dw2dy * v2) * maskTex.h;
            const rho = Math.max(Math.hypot(dudx, dvdx), Math.hypot(dudy, dvdy));
            triLod = Math.log2(Math.max(1, rho));
          }
          for (let py = y0; py <= y1; py++) {
            for (let px = x0; px <= x1; px++) {
              if (mask[py * S + px]) continue;
              const pcx = px + 0.5, pcy = py + 0.5;
              const w0 = ((sx1 - pcx) * (sy2 - pcy) - (sy1 - pcy) * (sx2 - pcx)) * inv;
              const w1 = ((sx2 - pcx) * (sy0 - pcy) - (sy2 - pcy) * (sx0 - pcx)) * inv;
              const w2 = 1 - w0 - w1;
              if (w0 < -1e-5 || w1 < -1e-5 || w2 < -1e-5) continue;
              if (maskTex) {
                const u = w0 * uvArr[i0 * 2] + w1 * uvArr[i1 * 2] + w2 * uvArr[i2 * 2];
                const v = w0 * uvArr[i0 * 2 + 1] + w1 * uvArr[i1 * 2 + 1] + w2 * uvArr[i2 * 2 + 1];
                if (sampleTrilinear(maskTex, u, v, triLod, maskCh) < cutoff) continue;
              }
              mask[py * S + px] = 1;
            }
          }
        }
      }
      let cnt = 0, sx = 0, sy = 0;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (mask[y * S + x]) { cnt++; sx += x + 0.5; sy += y + 0.5; }
      return { cnt, cx: cnt ? sx / cnt : S / 2, cy: cnt ? sy / cnt : S / 2 };
    };

    const S = 64;
    const cellDirs = [], blendDirs = [];
    for (let iy = 0; iy < 8; iy++) for (let ix = 0; ix < 8; ix++) cellDirs.push({ label: `${ix},${iy}`, dir: hemiOctToDir(ix / 7, iy / 7) });
    for (let iy = 0; iy < 7; iy++) for (let ix = 0; ix < 7; ix++) blendDirs.push({ label: `${ix + 0.5},${iy + 0.5}`, dir: hemiOctToDir((ix + 0.5) / 7, (iy + 0.5) / 7) });

    const notes = [];
    for (const id of REFRESHED_IMPOSTORS) {
      const spec = IMPOSTOR_ARCHETYPES.find((a) => a.id === id);
      assert.ok(spec, `Missing impostor spec ${id}`);
      const metrics = cityMod.IMPOSTOR_ARCHETYPE_METRICS[id];
      const baked = await bakeArchetype(io, spec, 512);
      assert.ok(Math.abs(baked.center[1] - metrics.centerY) <= 0.04, `${id}: centerY ${baked.center[1]} vs ${metrics.centerY}`);

      const aPath = path.join(ROOT, 'public/textures/impostors', `${id}-albedo.webp`);
      const nPath = path.join(ROOT, 'public/textures/impostors', `${id}-normal.webp`);
      const diskA = await pixelsOf(fs.readFileSync(aPath));
      const diskN = await pixelsOf(fs.readFileSync(nPath));
      assert.equal(diskA.width, 512);
      assert.equal(diskN.width, 256);

      const A = diskA.width;
      const sampleA = (u, v) => {
        const fx = Math.max(0, Math.min(A - 1, u * A - 0.5)), fy = Math.max(0, Math.min(A - 1, (1 - v) * A - 0.5));
        const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(A - 1, x0 + 1), y1 = Math.min(A - 1, y0 + 1);
        const tx = fx - x0, ty = fy - y0;
        const g = (x, y) => diskA.rgba[(y * A + x) * 4 + 3] / 255;
        return (g(x0, y0) * (1 - tx) + g(x1, y0) * tx) * (1 - ty) + (g(x0, y1) * (1 - tx) + g(x1, y1) * tx) * ty;
      };
      const viewR = metrics.radius * 1.25;
      const rasterImp = (dir) => {
        const [ou, ov] = dirToHemiOct(dir[0], dir[1], dir[2]);
        const gx = ou * 7, gy = ov * 7;
        const c0x = Math.min(Math.floor(gx), 6), c0y = Math.min(Math.floor(gy), 6);
        const fx = Math.max(0, Math.min(1, gx - c0x)), fy = Math.max(0, Math.min(1, gy - c0y));
        const up = fy >= fx ? 1 : 0;
        const c1x = c0x + (up ? 0 : 1), c1y = c0y + (up ? 1 : 0), c2x = c0x + 1, c2y = c0y + 1;
        const w0 = up ? 1 - fy : 1 - fx, w1 = up ? fy - fx : fx - fy, w2 = up ? fx : fy;
        let cnt = 0, sx = 0, sy = 0;
        for (let py = 0; py < S; py++) {
          const qy = ((1 - 2 * (py + 0.5) / S) * viewR) / metrics.radius;
          if (qy < -1 || qy > 1) continue;
          const cv = 0.02 + 0.96 * (qy * 0.5 + 0.5);
          for (let px = 0; px < S; px++) {
            const qx = ((2 * (px + 0.5) / S - 1) * viewR) / metrics.radius;
            if (qx < -1 || qx > 1) continue;
            const cu = 0.02 + 0.96 * (qx * 0.5 + 0.5);
            const a = sampleA((c0x + cu) / 8, (c0y + cv) / 8) * w0
              + sampleA((c1x + cu) / 8, (c1y + cv) / 8) * w1
              + sampleA((c2x + cu) / 8, (c2y + cv) / 8) * w2;
            if (a >= metrics.alphaTest) { cnt++; sx += px + 0.5; sy += py + 0.5; }
          }
        }
        return { cnt, cx: cnt ? sx / cnt : S / 2, cy: cnt ? sy / cnt : S / 2 };
      };

      const tierNotes = [];
      for (const tier of TIERS) {
        const parts = await loadGlbParts(`public/models/${tier}/${id}_sculpt.glb`);
        if (spec.runtimeAlphaCutoff) for (const pt of parts) pt.cutoff = spec.runtimeAlphaCutoff;
        let maxCell = 0, maxBlend = 0, maxShiftCell = 0, maxShiftBlend = 0;
        const explicitBlends = {};
        for (const { dir } of cellDirs) {
          const ref = rasterMesh(parts, metrics.centerY, viewR, dir, S), imp = rasterImp(dir);
          assert.ok(imp.cnt > 8, `${id}/${tier}: unpopulated impostor cell`);
          maxCell = Math.max(maxCell, Math.abs(imp.cnt - ref.cnt) / Math.max(1, ref.cnt));
          maxShiftCell = Math.max(maxShiftCell, Math.hypot(imp.cx - ref.cx, imp.cy - ref.cy));
        }
        for (const { label, dir } of blendDirs) {
          const ref = rasterMesh(parts, metrics.centerY, viewR, dir, S), imp = rasterImp(dir);
          const rel = Math.abs(imp.cnt - ref.cnt) / Math.max(1, ref.cnt);
          maxBlend = Math.max(maxBlend, rel);
          maxShiftBlend = Math.max(maxShiftBlend, Math.hypot(imp.cx - ref.cx, imp.cy - ref.cy));
          if (label === '5.5,1.5' || label === '1.5,5.5') explicitBlends[label] = rel;
        }
        const maxShift = Math.max(maxShiftCell, maxShiftBlend);
        const cap = id === 'judean_maquis_scrub' ? 0.105 : 0.12;
        const shCap = id === 'judean_maquis_scrub' ? 1.8 : 2.0;
        assert.ok(maxCell < cap, `H5: ${id}/${tier} worst 64-cell coverage Δ ${(maxCell * 100).toFixed(1)}% >= ${(cap * 100).toFixed(1)}%`);
        assert.ok(maxBlend < cap, `H5: ${id}/${tier} worst 49-blended coverage Δ ${(maxBlend * 100).toFixed(1)}% >= ${(cap * 100).toFixed(1)}%`);
        assert.ok(explicitBlends['5.5,1.5'] < cap && explicitBlends['1.5,5.5'] < cap,
          `H5/M8: ${id}/${tier} explicit blended cells (5.5,1.5)=${(explicitBlends['5.5,1.5'] * 100).toFixed(1)}%, (1.5,5.5)=${(explicitBlends['1.5,5.5'] * 100).toFixed(1)}% >= ${(cap * 100).toFixed(1)}%`);
        assert.ok(maxShift <= shCap, `H5: ${id}/${tier} worst centroid shift (cell+blend) ${maxShift.toFixed(2)} px > ${shCap.toFixed(1)} px`);
        tierNotes.push(`${tier}:${(maxCell * 100).toFixed(1)}%/${(maxBlend * 100).toFixed(1)}%(sh=${maxShift.toFixed(2)}px)`);
      }
      notes.push(`${id}(${tierNotes.join(',')})`);
    }

    // Ref-counted disposal check on the 3 refreshed archetypes (6 textures)
    const origLoad = THREE.ImageLoader.prototype.load;
    const disposed = new Set();
    const origDispose = THREE.Texture.prototype.dispose;
    THREE.Texture.prototype.dispose = function () { disposed.add(this); return origDispose.call(this); };
    try {
      THREE.ImageLoader.prototype.load = function (url, onLoad) {
        const img = { width: 512, height: 512, src: url };
        queueMicrotask(() => onLoad?.(img));
        return img;
      };
      const grp = new THREE.Group();
      for (const id of REFRESHED_IMPOSTORS) {
        const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 4);
        im.userData.impostorArchetype = id;
        grp.add(im);
      }
      const owned = [];
      const ok = await cityMod.upgradeTerrainImpostors(grp, 'ultra', undefined, owned);
      assert.equal(ok, true);
      const texs = grp.children.flatMap((c) => [c.material.userData.tsl.uImpAlbedo.value, c.material.userData.tsl.uImpNormal.value]);
      assert.equal(texs.length, 6);
      for (const o of owned) o.dispose();
      assert.equal(cityMod.getImpostorAtlasCacheCount(), 0, 'Impostor cache leaked entries after disposal');
      assert.equal(texs.filter((t) => disposed.has(t)).length, 6, 'Expected 6/6 impostor textures disposed');
    } finally {
      THREE.ImageLoader.prototype.load = origLoad;
      THREE.Texture.prototype.dispose = origDispose;
    }
    return `${notes.join(', ')}; 6/6 textures disposed cleanly`;
  });

  console.log('\n=== 5/5 Live Headless Chromium Visual Captures ===');

  if (NO_BROWSER) {
    console.log('  SKIP  Browser visual captures skipped (--no-browser)');
  } else {
    assert.ok(fs.existsSync(path.join(ROOT, 'dist/index.html')), 'dist/index.html missing; run `npm run build` first');
    await check('Capture 4 live headless Chromium screenshots in .task/track18b-visual/ with 0 console/page/WebGL errors', async () => {
      // Find exact live coordinates matching main.ts (`keepClear: inHillClearing`)
      const mats = texMod.createMaterialLibrary({ quality: 'high' });
      const terrain = sceneMod.buildJerusalemTerrain(mats, makeSkyUniforms(), {
        vegetation: 1,
        keepClear: sceneMod.inHillClearing,
      });
      terrain.group.updateMatrixWorld(true);
      const collectCoords = (lname) => {
        const out = [];
        const m = new THREE.Matrix4(), v = new THREE.Vector3();
        terrain.group.traverse((o) => {
          if (!o.isInstancedMesh || o.name !== lname || !o.userData.sculptAsset) return;
          for (let i = 0; i < o.count; i++) {
            o.getMatrixAt(i, m);
            v.setFromMatrixPosition(m);
            out.push([v.x, v.y, v.z]);
          }
        });
        return out;
      };
      const maquisPts = collectCoords('maquis-scrub');
      const tussockPts = collectCoords('terrace-grass');
      const scarpPts = collectCoords('karst-scarps');
      const outcropPts = collectCoords('outcrops');

      // Find closest open eastern-slope (completely clear of walls & river) maquis + tussock pair
      let bestPlant = null, bestPlantDist = Infinity;
      for (const mp of maquisPts) {
        if (mp[0] < 215 || mp[0] > 320 || mp[2] < 30 || mp[2] > 140) continue;
        for (const tp of tussockPts) {
          const d = Math.hypot(mp[0] - tp[0], mp[2] - tp[2]);
          if (d > 0.7 && d < bestPlantDist) { bestPlantDist = d; bestPlant = { mp, tp }; }
        }
      }
      assert.ok(bestPlant, 'Could not locate close maquis + tussock pair on open eastern slope');
      const plantTarget = [
        (bestPlant.mp[0] + bestPlant.tp[0]) * 0.5,
        (bestPlant.mp[1] + bestPlant.tp[1]) * 0.5 + 0.38,
        (bestPlant.mp[2] + bestPlant.tp[2]) * 0.5,
      ];
      // Place camera downhill (+X) looking slightly uphill so ground & walls never occlude
      const plantEyeX = plantTarget[0] + 3.6;
      const plantEyeZ = plantTarget[2] - 1.2;
      const plantEye = [
        plantEyeX,
        Math.max(terrain.heightAt(plantEyeX, plantEyeZ) + 1.5, plantTarget[1] + 0.9),
        plantEyeZ,
      ];

      // Find closest sunlit eastern-slope karst scarp + outcrop pair
      let bestRock = null, bestRockDist = Infinity;
      for (const sp of scarpPts) {
        if (sp[0] < 160 || sp[0] > 320 || Math.abs(sp[2]) < 30 || Math.abs(sp[2]) > 180) continue;
        for (const op of outcropPts) {
          const d = Math.hypot(sp[0] - op[0], sp[2] - op[2]);
          if (d > 2.5 && d < bestRockDist) { bestRockDist = d; bestRock = { sp, op }; }
        }
      }
      assert.ok(bestRock, 'Could not locate close karst scarp + outcrop pair on eastern slope');
      const rockTarget = [
        (bestRock.sp[0] + bestRock.op[0]) * 0.5,
        (bestRock.sp[1] + bestRock.op[1]) * 0.5 + 0.8,
        (bestRock.sp[2] + bestRock.op[2]) * 0.5,
      ];
      const rockEye = [
        rockTarget[0] + 10.5,
        Math.max(terrain.heightAt(rockTarget[0] + 10.5, rockTarget[2] + 6.5) + 2.6, rockTarget[1] + 2.4),
        rockTarget[2] + 6.5,
      ];
      terrain.dispose();
      mats.dispose();

      fs.mkdirSync(VISUAL_DIR, { recursive: true });
      const { withServer } = await import('./render-stills.mjs');
      const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'];
      const results = [];

      await withServer(async ({ chromium, url }) => {
        const browser = await chromium.launch({ headless: true, args: GL });
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
          page.setDefaultTimeout(180_000);
          const errors = [];
          page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
          page.on('console', (msg) => {
            if (msg.type() === 'error') {
              const t = msg.text();
              if (!/favicon|Failed to load resource.*404/.test(t)) errors.push(`console.error: ${t}`);
            }
          });

          const snap = async (filename, eye, target, fov, hour) => {
            await page.evaluate(async ([e, t, f, h]) => {
              const app = window.__TEMPLE_APP__;
              app.setSolarHour(h);
              app.setCamera(e, t, f);
              await app.renderFrame();
              await new Promise((r) => setTimeout(r, 200));
              await app.renderFrame();
            }, [eye, target, fov, hour]);
            const outPath = path.join(VISUAL_DIR, filename);
            const buf = await page.screenshot();
            fs.writeFileSync(outPath, buf);
            const { data, info } = await sharp(buf).greyscale().raw().toBuffer({ resolveWithObject: true });
            let edges = 0;
            for (let i = 1; i < data.length; i++) if (i % info.width && Math.abs(data[i] - data[i - 1]) > 6) edges++;
            const pct = (edges / data.length) * 100;
            assert.ok(pct > 2.0, `${filename}: almost blank (${pct.toFixed(1)}% detail)`);
            results.push(`${filename}(${pct.toFixed(1)}%)`);
          };

          // Single clean Bayis Shlishi ultra load for all 4 shots
          await page.goto(`${url}?hud=hidden&deterministic=1&autoplay=0&quality=ultra&era=bayis_shlishi`, { waitUntil: 'domcontentloaded' });
          await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__), null, { timeout: 120_000 });
          await page.evaluate(() => window.__TEMPLE_APP__.ready);

          // Shot 01: Close-up of sculpted Sanctuary rosettes (ulam_portal_14 at [-23.77, 12.37..14.4, -3.73])
          // AND Yachin/Boaz fluted bronze pomegranates ([-26.59, 13.55, -3.62]) side by side in the Ulam entrance!
          await snap('01-sanctuary-rosette-pomegranate-close.png', [-18.8, 12.8, -1.6], [-25.0, 13.4, -3.6], 36, 9.6);

          // Shot 02: Moriah bedrock outcrops & karst scarps up close on the Kidron slope
          await snap('02-moriah-bedrock-outcrops-scarp.png', rockEye, rockTarget, 42, 10.2);

          // Shot 03: Close-up of maquis scrub + tussock grass on Judean hillside (< 5 m)
          await snap('03-maquis-scrub-tussock-grass.png', plantEye, plantTarget, 40, 10.4);

          // Shot 04: Mid/far Judean hillside overlook showing GLB -> 8x8 hemi-octahedral impostor transition
          await snap('04-impostor-distance-blend.png', [146, 12, -42], [320, -24, 30], 46, 10.5);

          const report = await page.evaluate(() => window.__TEMPLE_APP__.getGpuReport?.() ?? {});
          assert.ok(!report.sceneShaderAudit?.tslFallbackMaterials, `Runtime reported tslFallbackMaterials: ${report.sceneShaderAudit?.tslFallbackMaterials}`);
          assert.deepEqual(errors, [], `Browser errors: ${errors.join('; ')}`);
        } finally {
          await browser.close();
        }
      });
      return results.join(', ');
    });
  }

  scope.releaseAll();
} finally {
  await vite.close();
}

console.log(`\nCycle 18B Forge Finale: ${passed} passed, ${failures.length} failed.`);
if (failures.length) {
  console.error('Failed checks:\n  ' + failures.join('\n  '));
  process.exitCode = 1;
}
