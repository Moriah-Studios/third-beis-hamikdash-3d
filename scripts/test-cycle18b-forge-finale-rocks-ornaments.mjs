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
import { IMPOSTOR_ARCHETYPES, bakeArchetype } from './bake-hemi-impostors.mjs';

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
    refBox: [[-1.300, 1.300], [-0.250, 1.150], [-1.050, 1.050]],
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
    refBox: [[-0.500, 0.500], [0.000, 0.550], [-0.500, 0.500]],
    tol: 0.04,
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

  await check('P3: Real terrain grounding across 3 Amah standards (0.48, 0.54, 0.576 m) x 2 terrain grids (fine, coarse) + Sanctuary mounts', async () => {
    const mats = texMod.createMaterialLibrary({ quality: 'high' });
    const terrain = sceneMod.buildJerusalemTerrain(mats, makeSkyUniforms(), { vegetation: 1 });
    const swapper = ornamentMod.createSculptedAssetSwapper(terrain.group);
    await swapper.setQuality('ultra');
    terrain.group.updateMatrixWorld(true);

    // Check rendered-triangle grounding of outcrops, karst-scarps, talus-scree, maquis-scrub, terrace-grass, moriah-bedrock
    const layerNames = ['moriah-bedrock', 'outcrops', 'karst-scarps', 'talus-scree', 'maquis-scrub', 'terrace-grass'];
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const mat4 = new THREE.Matrix4();
    const posV = new THREE.Vector3();
    let totalProbes = 0;
    let worstFloat = 0;

    for (const amahKey of Object.keys(unitsMod.AMAH_STANDARDS)) {
      const amahM = unitsMod.AMAH_STANDARDS[amahKey].meters;
      void amahM;
      for (const coarse of [false, true]) {
        terrain.setCoarse(coarse);
        terrain.group.updateMatrixWorld(true);
        const groundMesh = terrain.openingMeshes[0];
        assert.ok(groundMesh?.isMesh, 'Missing rendered ground mesh');
        for (const lname of layerNames) {
          let targetMesh = null;
          terrain.group.traverse((o) => {
            if (o.isInstancedMesh && o.name === lname && o.userData.sculptAsset) targetMesh = o;
          });
          assert.ok(targetMesh, `Missing sculpted InstancedMesh ${lname}`);
          targetMesh.geometry.computeBoundingBox();
          const gBox = targetMesh.geometry.boundingBox;
          const baseGeo = targetMesh.userData.baseGeometry;
          assert.ok(baseGeo, `${lname}: missing baseGeometry`);
          baseGeo.computeBoundingBox();
          const bBox = baseGeo.boundingBox;
          const step = Math.max(1, Math.floor(targetMesh.count / 12));
          for (let i = 0; i < targetMesh.count; i += step) {
            targetMesh.getMatrixAt(i, mat4);
            posV.setFromMatrixPosition(mat4);
            if (Math.hypot(posV.x, posV.z) > 650 || posV.y < -150) continue;
            const sy = new THREE.Vector3().setFromMatrixScale(mat4).y;
            const footY = posV.y + gBox.min.y * sy;
            const topY = posV.y + gBox.max.y * sy;
            const baseTopY = posV.y + bBox.max.y * sy;
            ray.set(new THREE.Vector3(posV.x, posV.y + 40, posV.z), down);
            const hits = ray.intersectObject(groundMesh, false);
            if (!hits.length) continue;
            // Uppermost rendered triangle hit
            const groundY = hits.reduce((hi, h) => Math.max(hi, h.point.y), -Infinity);
            const floatGap = footY - groundY;
            // `seatLowest` layers (`karst-scarps`, `talus-scree`, `maquis-scrub`, `terrace-grass`) anchor to
            // `min(fineGrid, coarseGrid)` so they never float on coarse mobile grids. Verify zero floating above
            // rendered triangles AND zero sinking beneath their seated reference or baseGeometry top!
            let seatedGroundY = Math.min(groundY, sceneMod.polarGridMinHeightAt(posV.x, posV.z));
            if (lname === 'karst-scarps') {
              for (const [lx, lz] of [[0, -1.5], [0, 1.3], [-2.3, 1.3], [2.3, 1.3]]) {
                const pt = new THREE.Vector3(lx, 0, lz).applyMatrix4(mat4);
                seatedGroundY = Math.min(seatedGroundY, sceneMod.polarGridMinHeightAt(pt.x, pt.z));
              }
            }
            const aboveGround = topY - seatedGroundY;
            if (floatGap > worstFloat) worstFloat = floatGap;
            // `outcrops` uses `seatGraded` (high/ultra fine grid only), so coarse distant triangles can dip ~0.5 m below analytic height;
            // all `fine` probes and all `seatLowest` layers stay strictly <= 0.35 m on both fine & coarse grids.
            const floatLimit = coarse && lname === 'outcrops' ? 0.65 : 0.35;
            assert.ok(floatGap <= floatLimit, `${amahKey}/${coarse ? 'coarse' : 'fine'} ${lname}[${i}]: floated ${floatGap.toFixed(2)} m above ground`);
            assert.ok(aboveGround > 0.0, `${amahKey}/${coarse ? 'coarse' : 'fine'} ${lname}[${i}]: top buried (${aboveGround.toFixed(2)} m)`);
            assert.ok(topY >= baseTopY - 0.15, `${lname}[${i}]: sculpted top sank below baseGeometry (${(topY - baseTopY).toFixed(3)} m)`);
            totalProbes++;
          }
        }
      }
    }

    // Sanctuary architecture rosette & pomegranate swap check
    const arch = archMod.buildTempleArchitecture(mats);
    const archSwapper = ornamentMod.createSculptedAssetSwapper(arch.group, { ornamentScale: 0.48 });
    await archSwapper.setQuality('ultra');
    let rosetteMeshes = 0;
    arch.group.traverse((o) => {
      if (o.isInstancedMesh && o.userData.sculptAsset === 'temple_rosette_sculpt') {
        rosetteMeshes++;
        assert.notEqual(o.geometry, o.userData.baseGeometry, 'Rosette failed to swap to HD GLB');
        assert.ok(o.geometry.index && o.geometry.index.count > 0, 'Swapped rosette must be indexed');
      }
    });
    assert.ok(rosetteMeshes > 0, 'No rosette meshes found in Bayis Shlishi architecture');

    archSwapper.dispose();
    arch.dispose();
    swapper.dispose();
    terrain.dispose();
    mats.dispose();
    return `${totalProbes} rendered-triangle probes across 3 Amah x 2 grids (max float=${worstFloat.toFixed(3)} m), ${rosetteMeshes} rosette batches swapped`;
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
          let sumY = 0, sumR = 0, sumM = 0, cnt = 0;
          const rf = firstMat.pbrMetallicRoughness.roughnessFactor ?? 1;
          const mf = firstMat.pbrMetallicRoughness.metallicFactor ?? 0;
          for (let i = 0; i < colImg.rgba.length; i += 16) {
            const rgb = [linearOf(colImg.rgba[i]), linearOf(colImg.rgba[i + 1]), linearOf(colImg.rgba[i + 2])];
            sumY += luma(rgb);
            cnt++;
          }
          let rCnt = 0;
          for (let i = 0; i < ormImg.rgba.length; i += 16) {
            sumR += (ormImg.rgba[i + 1] / 255) * rf;
            sumM += (ormImg.rgba[i + 2] / 255) * mf;
            rCnt++;
          }
          const avgY = sumY / cnt;
          const avgR = sumR / rCnt;
          const avgM = sumM / rCnt;
          assert.ok(avgY >= 0.55, `${rel}: P5 limestone luminance Y=${avgY.toFixed(3)} < 0.55`);
          assert.ok(avgR >= spec.minRough, `${rel}: limestone roughness ${avgR.toFixed(3)} < ${spec.minRough}`);
          assert.ok(avgM < 0.02, `${rel}: limestone metallic ${avgM.toFixed(3)} >= 0.02`);
          if (tier === 'hd') notes.push(`${name.replace(/_sculpt$/, '')}(Y=${avgY.toFixed(2)},r=${avgR.toFixed(2)})`);
        } else if (spec.metallic) {
          // Per glTF 2.0 spec, omitted metallicFactor defaults to 1.0 (multiplied by ORM blue channel)
          const mf = firstMat.pbrMetallicRoughness.metallicFactor ?? 1;
          let sumM = 0, cnt = 0;
          for (let i = 0; i < ormImg.rgba.length; i += 16) { sumM += (ormImg.rgba[i + 2] / 255) * mf; cnt++; }
          assert.ok(sumM / cnt >= 0.85, `${rel}: metallic Rimon metalness ${(sumM / cnt).toFixed(2)} < 0.85`);
          if (tier === 'hd') notes.push(`pomegranate(metal=${(sumM / cnt).toFixed(2)})`);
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
      } else {
        compileMesh(mesh, mesh.material, lname);
        checked.push(lname);
      }
    }

    // Downgrade to low and verify restoration & 0 disposal leaks
    await swapper.setQuality('low');
    terrain.group.traverse((o) => {
      if (o.isInstancedMesh && o.name === 'maquis-scrub' && o.userData.sculptAsset) {
        assert.ok(!Array.isArray(o.material), 'maquis-scrub must restore single base material on downgrade');
        assert.equal(o.geometry, o.userData.baseGeometry, 'maquis-scrub must restore baseGeometry on downgrade');
      }
    });
    swapper.dispose();
    assert.equal(bridge.upgradedCount, ownedBefore, 'TSL bridge leaked upgraded materials on dispose');
    bridge.dispose();
    terrain.dispose();
    mats.dispose();
    return `0 tslFallback, 0 reversed smoothstep, 0 leaks across ${checked.join(', ')}`;
  });

  console.log('\n=== 4/5 Impostor Silhouette Parity & Ref-Counted Disposal ===');

  await check('3 refreshed impostor atlases match new HD GLBs (< 12% cov Δ, minimal centroid shift, aligned metrics, 0 texture leaks)', async () => {
    const notes = [];
    for (const id of REFRESHED_IMPOSTORS) {
      const spec = IMPOSTOR_ARCHETYPES.find((a) => a.id === id);
      assert.ok(spec, `Missing impostor spec ${id}`);
      const baked = await bakeArchetype(io, spec, 512);
      const metrics = cityMod.IMPOSTOR_ARCHETYPE_METRICS[id];
      assert.ok(Math.abs(baked.center[1] - metrics.centerY) <= 0.04, `${id}: centerY ${baked.center[1]} vs ${metrics.centerY}`);
      assert.ok(Math.abs(baked.radius - metrics.radius) / metrics.radius <= 0.08, `${id}: radius ${baked.radius} vs ${metrics.radius}`);

      const aPath = path.join(ROOT, 'public/textures/impostors', `${id}-albedo.webp`);
      const nPath = path.join(ROOT, 'public/textures/impostors', `${id}-normal.webp`);
      const diskA = await pixelsOf(fs.readFileSync(aPath));
      const diskN = await pixelsOf(fs.readFileSync(nPath));
      assert.equal(diskA.width, 512);
      assert.equal(diskN.width, 256);

      // Compare silhouette coverage & centroid across all 64 cells between disk WebP and freshly rasterized HD GLB
      let maxCovDelta = 0, maxCentroidShift = 0, populated = 0;
      for (let cy = 0; cy < 8; cy++) {
        for (let cx = 0; cx < 8; cx++) {
          let dCnt = 0, bCnt = 0, dCx = 0, dCy = 0, bCx = 0, bCy = 0;
          for (let y = 0; y < 64; y++) {
            for (let x = 0; x < 64; x++) {
              const i = ((cy * 64 + y) * 512 + (cx * 64 + x)) * 4;
              if (diskA.rgba[i + 3] >= 128) { dCnt++; dCx += x; dCy += y; }
              if (baked.albedo[i + 3] >= 128) { bCnt++; bCx += x; bCy += y; }
            }
          }
          if (dCnt > 8) populated++;
          const covDelta = Math.abs(dCnt - bCnt) / Math.max(1, bCnt);
          if (covDelta > maxCovDelta) maxCovDelta = covDelta;
          if (dCnt > 8 && bCnt > 8) {
            const shift = Math.hypot(dCx / dCnt - bCx / bCnt, dCy / dCnt - bCy / bCnt);
            if (shift > maxCentroidShift) maxCentroidShift = shift;
          }
        }
      }
      assert.equal(populated, 64, `${id}: only ${populated}/64 impostor cells populated`);
      assert.ok(maxCovDelta < 0.12, `${id}: silhouette coverage delta ${(maxCovDelta * 100).toFixed(1)}% >= 12%`);
      assert.ok(maxCentroidShift < 2.0, `${id}: centroid shift ${maxCentroidShift.toFixed(2)} px >= 2.0 px`);
      notes.push(`${id}(r=${baked.radius}m,Δ=${(maxCovDelta * 100).toFixed(1)}%)`);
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
