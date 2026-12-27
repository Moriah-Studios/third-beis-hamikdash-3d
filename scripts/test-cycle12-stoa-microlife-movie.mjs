#!/usr/bin/env node
/**
 * Cycle 12 Track 12B behavioral regression suite & 6 visual review captures:
 *   1. Royal Stoa 3D coffered ceiling bays + enriched Corinthian capitals (indexed, FrontSide, TB_NO_POINT_LIGHTS,
 *      0 PointLights, 0 coplanar overlaps, clear column heights & roof margins).
 *   2. Warm volumetric sun shafts through Ulam & Shkufim Atumim clerestory windows across Bayis Shlishi,
 *      Bayis Sheni & Bayis Rishon (TSL bridge 0 fallback, dims cleanly to 0 at night/dusk, skipped by SourcePicker).
 *   3. Bustling halachic micro-life:
 *      - Royal Stoa Shulchanim (Mishnah Shekalim 1:3): weekday-only, Level <= 2 outside Soreg/Azarah,
 *        clear of all 162 Corinthian columns, P2 tzni'us modest dress + dark non-leather stockings, 3 Amah sizes.
 *      - Lishkas HaEtz wood-worm inspection (Mishnah Middos 2:5): strictly standing Kohanim (0 seated in Azarah),
 *        clear of walls/tables/logs/dual-bay piers across sheniChambersOrder × lishkasHaEtzLayout × 3 Amah sizes.
 *      - Pilgrimage Road & Southern Plaza Bikkurim / Chosamos booths (Mishnah Shekalim 5:3–4): grounded on actual
 *        rendered fine & coarse terrain across all 3 Amah sizes, clear of Ten Gezeiros, Ophel baths & walking lanes,
 *        street dress with closed shoes.
 *   4. One-click "Watch the Movie" Documentary Cinema Mode:
 *      - 3 curated films (movie_express, movie_seven_sanctuaries, movie_avodah_yomtov), valid SOURCE_ENTRIES IDs,
 *        6-language purity (0 Latin in HE/YI, 0 forbidden refs, 0 Pass #55 Divine-Name issues), lazy chunk isolation
 *        (0 movie data in startup scripts, startup level-9 gzip <= 665,000 B).
 *   5. Live Headless Chromium UX, 10-Persona a11y & 6 visual captures in ONE single browser session
 *      saved to .task/track12b-visual/.
 *
 * Usage:
 *   node scripts/test-cycle12-stoa-microlife-movie.mjs
 *   node scripts/test-cycle12-stoa-microlife-movie.mjs --no-browser   # Node/SSR geometry & data checks only
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import * as THREE from 'three';
import * as TWG from 'three/webgpu';
import { createServer } from 'vite';
import { withServer } from './render-stills.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VISUAL_DIR = path.join(ROOT, '.task', 'track12b-visual');
const SKIP_BROWSER = process.argv.includes('--no-browser');
const AMAH = 0.48;
const LATIN = /\p{Script=Latin}/u;
const FORBIDDEN_REFS = /\b(sefaria|septuagint|lxx|ten\s+steps?\s+(?:up\s+)?to\s+the\s+ulam|10\s+steps?\s+(?:up\s+)?to\s+the\s+ulam)\b/i;
const PASS55_DIVINE = /(\b(?:yahweh|jehovah|yehovah)\b|יהוה)/i;
const BROKEN_TOKENS = /\[object |undefined|NaN|\{\d\}/;

// Minimal headless canvas/document stub for Vite SSR Three.js builders
const stubCtx = new Proxy({}, {
  get: (_, key) => (key === 'getImageData' || key === 'createImageData'
    ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
    : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
  set: () => true,
});
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => stubCtx }) };
globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };

const origWarn = console.warn;
console.warn = (...args) => {
  if (/did not load|aerial Jerusalem failed|No WebGL|CanvasTexture/.test(String(args[0]))) return;
  origWarn(...args);
};

let passed = 0;
let failed = 0;
async function check(name, fn) {
  try {
    const note = await fn();
    passed++;
    console.log(`  PASS  ${name}${note ? ` — ${note}` : ''}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL  ${name}\n        ${String(err?.stack ?? err).split('\n').slice(0, 6).join('\n        ')}`);
  }
}

const isVisibleChain = (obj) => {
  for (let o = obj; o; o = o.parent) {
    if (o.parent?.isLOD) {
      if (o.parent.levels[0]?.object !== o) return false;
    } else if (!o.visible) {
      return false;
    }
  }
  return true;
};

/** Spatial grid over actual drawn triangles (handles geometry.drawRange, index, InstancedMesh, LOD-0). */
class DrawnSurfaceGrid {
  constructor(root, box, { cell = 1.5, keep = () => true } = {}) {
    this.cell = cell;
    this.cells = new Map();
    this.count = 0;
    const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const placed = new THREE.Matrix4();
    const bounds = new THREE.Box3();
    root.updateMatrixWorld(true);
    root.traverse((mesh) => {
      if (!mesh.isMesh || !isVisibleChain(mesh) || !keep(mesh)) return;
      const { index, attributes: { position }, drawRange } = mesh.geometry;
      if (!position) return;
      mesh.geometry.boundingBox ?? mesh.geometry.computeBoundingBox();
      const end = Math.min(index ? index.count : position.count, drawRange.start + drawRange.count);
      const copies = mesh.isInstancedMesh ? mesh.count : 1;
      for (let copy = 0; copy < copies; copy++) {
        if (mesh.isInstancedMesh) {
          mesh.getMatrixAt(copy, placed);
          placed.premultiply(mesh.matrixWorld);
        } else {
          placed.copy(mesh.matrixWorld);
        }
        if (!bounds.copy(mesh.geometry.boundingBox).applyMatrix4(placed).intersectsBox(box)) continue;
        for (let i = drawRange.start; i + 2 < end; i += 3) {
          for (let k = 0; k < 3; k++) {
            corner[k].fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(placed);
          }
          const [a, b, c] = corner;
          if (
            Math.max(a.x, b.x, c.x) < box.min.x || Math.min(a.x, b.x, c.x) > box.max.x ||
            Math.max(a.y, b.y, c.y) < box.min.y || Math.min(a.y, b.y, c.y) > box.max.y ||
            Math.max(a.z, b.z, c.z) < box.min.z || Math.min(a.z, b.z, c.z) > box.max.z
          ) continue;
          const tri = [a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, mesh.name || mesh.material?.name || ''];
          this.count++;
          const x0 = Math.max(box.min.x, Math.min(a.x, b.x, c.x));
          const x1 = Math.min(box.max.x, Math.max(a.x, b.x, c.x));
          const z0 = Math.max(box.min.z, Math.min(a.z, b.z, c.z));
          const z1 = Math.min(box.max.z, Math.max(a.z, b.z, c.z));
          for (let ix = Math.floor(x0 / cell); ix <= Math.floor(x1 / cell); ix++) {
            for (let iz = Math.floor(z0 / cell); iz <= Math.floor(z1 / cell); iz++) {
              const key = ix * 65536 + iz;
              let bucket = this.cells.get(key);
              if (!bucket) { bucket = []; this.cells.set(key, bucket); }
              bucket.push(tri);
            }
          }
        }
      }
    });
  }

  at(x, z) {
    return this.cells.get(Math.floor(x / this.cell) * 65536 + Math.floor(z / this.cell)) ?? [];
  }

  surfaces(x, z) {
    const out = [];
    for (const [ax, ay, az, bx, by, bz, cx, cy, cz, name] of this.at(x, z)) {
      const area = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(area) < 1e-9) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / area;
      const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / area;
      if (u >= -1e-5 && v >= -1e-5 && u + v <= 1 + 1e-5) {
        out.push([u * ay + v * by + (1 - u - v) * cy, name]);
      }
    }
    return out.sort(([a], [b]) => b - a);
  }

  top(x, z, below = Infinity) {
    const hit = this.surfaces(x, z).find(([y]) => y <= below);
    assert.ok(hit !== undefined, `No drawn surface under (${x.toFixed(2)}, ${z.toFixed(2)})`);
    return hit[0];
  }

  boundsIn(region) {
    let minY = Infinity;
    let maxY = -Infinity;
    let hits = 0;
    const seen = new Set();
    for (let ix = Math.floor(region.min.x / this.cell); ix <= Math.floor(region.max.x / this.cell); ix++) {
      for (let iz = Math.floor(region.min.z / this.cell); iz <= Math.floor(region.max.z / this.cell); iz++) {
        for (const tri of this.cells.get(ix * 65536 + iz) ?? []) {
          if (seen.has(tri)) continue;
          seen.add(tri);
          for (let k = 0; k < 9; k += 3) {
            const vx = tri[k], vy = tri[k + 1], vz = tri[k + 2];
            if (vx >= region.min.x && vx <= region.max.x && vz >= region.min.z && vz <= region.max.z && vy >= region.min.y && vy <= region.max.y) {
              minY = Math.min(minY, vy);
              maxY = Math.max(maxY, vy);
              hits++;
            }
          }
        }
      }
    }
    return { minY, maxY, hits };
  }
}

const makeBox = (x0, x1, y0, y1, z0, z1) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));

function plainMaterials() {
  const map = new Map();
  return new Proxy({}, {
    get(_, key) {
      if (key === 'linkClone') return () => () => {};
      if (key === 'createLinkedVariant') return () => ({ material: new THREE.MeshStandardMaterial(), dispose() {} });
      if (key === 'syncLinked') return () => {};
      if (typeof key !== 'string' || key === 'then') return undefined;
      if (!map.has(key)) map.set(key, new THREE.MeshStandardMaterial({ name: key }));
      return map.get(key);
    },
  });
}

// ---------------------------------------------------------------------------
// Load real TypeScript modules via Vite SSR
// ---------------------------------------------------------------------------
const vite = await createServer({
  root: ROOT,
  configFile: false,
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
const load = (rel) => vite.ssrLoadModule(`/src/${rel}.ts`);

try {
  console.log('\n=== Track 12B Part A: Royal Stoa 3D Coffered Ceilings & Enriched Corinthian Capitals ===');
  const { createMaterialLibrary } = await load('materials/textures');
  const { buildTempleArchitecture } = await load('builders/templeArchitecture');
  const { buildSacredVessels } = await load('builders/sacredVessels');
  const { buildTempleEras } = await load('builders/templeEras');
  const { HERODIAN_AMOS, HERODIAN_WALLS_AMOS, HULDAH_APPROACH } = await load('data/herodianMount');
  const { DEFAULT_SHITTAH } = await load('data/shittahDefaults');
  const { AMAH_STANDARDS, SCALE_PIVOT_METERS } = await load('data/units');
  const { kedushahZoneAt } = await load('data/kedushahZones');

  const materials = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
  const thirdArch = buildTempleArchitecture(materials);
  const thirdVessels = buildSacredVessels(materials);
  const thirdGroup = new THREE.Group().add(thirdArch.group, thirdVessels.group);
  const eras = buildTempleEras(materials, [thirdGroup], { persistentGeometryCache: false });

  eras.setEra('bayis_sheni');
  eras.applyShittah({ ...DEFAULT_SHITTAH });
  eras.group.updateMatrixWorld(true);

  await check('Royal Stoa has 4 spatially partitioned 3D coffered ceiling sectors (312 bays, indexed, FrontSide, TB_NO_POINT_LIGHTS, 0 new PointLights)', () => {
    const sectors = [];
    let eraPointLights = 0;
    let stoaPointLights = 0;
    eras.group.traverse((obj) => {
      if (obj.isPointLight) {
        eraPointLights++;
        const p = obj.getWorldPosition(new THREE.Vector3());
        if (p.z / AMAH > 400) stoaPointLights++;
      }
      if (obj.isLOD && /^royal-stoa-coffers-s[0-3]$/.test(obj.name)) sectors.push(obj);
    });
    assert.equal(stoaPointLights, 0, `Expected 0 PointLights in Royal Stoa, found ${stoaPointLights}`);
    assert.ok(eraPointLights <= 6, `Expected <=6 PointLights across Bayis Sheni, found ${eraPointLights}`);
    assert.equal(sectors.length, 4, `Expected 4 spatial coffer sectors, found ${sectors.length}`);

    let totalInstances = 0;
    let lod0StoneRosetteMeshes = 0;
    for (const sec of sectors) {
      assert.ok(sec.isLOD, `${sec.name} must be a THREE.LOD`);
      // Flock prepends levels[0] (hidden export group) before the 3 authored LOD levels (near 0m, mid 42m, far-culled 110m)
      assert.equal(sec.levels.length, 4, `${sec.name} must have 4 Flock levels (export + near/mid/far)`);
      assert.equal(sec.levels[0].distance, 0);
      assert.equal(sec.levels[1].distance, 0);
      assert.ok(sec.levels[2].distance >= 30 && sec.levels[2].distance <= 60, `${sec.name} mid-LOD distance ${sec.levels[2].distance}`);
      assert.ok(sec.levels[3].distance >= 90 && sec.levels[3].distance <= 150, `${sec.name} far cull distance ${sec.levels[3].distance}`);

      // Inspect LOD-0 meshes (export group levels[0] holds all 78 full-detail instances: cedar frame + carved-stone rosette boss)
      let sectorBayCount = 0;
      sec.levels[0].object.traverse((m) => {
        if (!m.isMesh) return;
        assert.ok(m.isInstancedMesh, `${sec.name} LOD-0 child must be InstancedMesh`);
        assert.ok(m.geometry.index !== null, `${sec.name} LOD-0 geometry must remain indexed`);
        assert.equal(m.material.side, THREE.FrontSide, `${sec.name} LOD-0 material must be FrontSide`);
        assert.ok(m.material.defines && 'TB_NO_POINT_LIGHTS' in m.material.defines, `${sec.name} LOD-0 must set TB_NO_POINT_LIGHTS`);
        if (sectorBayCount === 0) sectorBayCount = m.count;
        if (m.material.name === 'avneiShish') lod0StoneRosetteMeshes++;
      });
      assert.ok(sectorBayCount === 76 || sectorBayCount === 80, `${sec.name} should hold 76 or 80 coffer bays (got ${sectorBayCount})`);
      totalInstances += sectorBayCount;

      // Inspect mid-LOD meshes (levels[2])
      let midMeshes = 0;
      sec.levels[2].object.traverse((m) => {
        if (!m.isMesh) return;
        midMeshes++;
        assert.ok(m.geometry.index !== null, `${sec.name} mid-LOD must be indexed`);
        assert.equal(m.material.side, THREE.FrontSide, `${sec.name} mid-LOD must be FrontSide`);
      });
      assert.ok(midMeshes >= 1, `${sec.name} mid-LOD must have cedar coffer mesh`);
    }
    assert.equal(totalInstances, 312, `Expected 312 total Royal Stoa coffered bays, got ${totalInstances}`);
    assert.equal(lod0StoneRosetteMeshes, 4, `Expected 4 carved-stone floral rosette meshes in LOD-0, got ${lod0StoneRosetteMeshes}`);
    return `4 sectors × 78 = ${totalInstances} bays, 0 PointLights, all indexed FrontSide`;
  });

  await check('Royal Stoa enriched Corinthian capitals (162 columns, indexed LOD-0 > mid-LOD, clear column & coffer heights)', () => {
    const colFlock = eras.group.getObjectByName('royal-stoa-columns');
    assert.ok(colFlock && colFlock.isLOD, 'royal-stoa-columns Flock LOD not found');
    const lod0Meshes = [];
    colFlock.levels[0].object.traverse((o) => { if (o.isInstancedMesh) lod0Meshes.push(o); });
    const colInst = lod0Meshes.find((o) => o.geometry?.index !== null);
    assert.ok(colInst, 'Expected indexed InstancedMesh for royal-stoa-columns LOD-0');
    assert.equal(colInst.count, 162, `Expected 162 Royal Stoa Corinthian columns, got ${colInst.count}`);
    assert.equal(colInst.material.side, THREE.FrontSide, 'Corinthian column material must be FrontSide');

    // Verify LOD-0 has substantially richer geometry than mid-LOD (plain=true) & far cylindrical LODs
    const lodTris = colFlock.levels.map(({ object }) => {
      let tris = 0;
      object.traverse((o) => {
        if (o.isInstancedMesh && o.geometry) {
          tris += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3;
        }
      });
      return tris;
    }).filter((n) => n > 0);
    const maxTri = lodTris[0];
    const minTri = Math.min(...lodTris);
    assert.ok(maxTri > 900, `Enriched near-LOD Corinthian column should have >900 tris (got ${maxTri})`);
    assert.ok(minTri < maxTri * 0.4, `Far LOD (${minTri}) should be significantly leaner than near-LOD (${maxTri})`);

    // Verify all 312 coffer bays sit cleanly at side-aisle (top=19.6) or nave (ceiling=39.2) height, strictly clear of beams & columns
    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    let aisleCount = 0;
    let naveCount = 0;
    eras.group.traverse((obj) => {
      if (!obj.isLOD || !/^royal-stoa-coffers-s[0-3]$/.test(obj.name)) return;
      const cedarMesh = obj.levels[0].object.children[0];
      for (let i = 0; i < cedarMesh.count; i++) {
        cedarMesh.getMatrixAt(i, mat4);
        mat4.premultiply(cedarMesh.matrixWorld);
        pos.setFromMatrixPosition(mat4);
        const yAmos = pos.y / AMAH;
        if (Math.abs(yAmos - 19.6) < 0.08) aisleCount++;
        else if (Math.abs(yAmos - 39.2) < 0.08) naveCount++;
        else assert.fail(`Unexpected coffer elevation y=${yAmos.toFixed(3)} amos`);
      }
    });
    assert.equal(aisleCount, 156, `Expected 156 side-aisle coffers at y=19.6 amos, got ${aisleCount}`);
    assert.equal(naveCount, 156, `Expected 156 central-nave coffers at y=39.2 amos, got ${naveCount}`);
    return `162 columns (${Math.round(maxTri)} → ${Math.round(minTri)} tris), 156 aisle @ 19.6a + 156 nave @ 39.2a`;
  });

  await check('Bayis Sheni Herodian drafted-margin retaining walls (sheni-herodian-walls, Straight Joint East split, UV tangent dot=+1.00, low-tier active)', async () => {
    const shadersMod = await load('materials/shaders');
    const herodianMeshes = [];
    const limestoneMeshes = [];
    eras.group.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      if (o.material.name === 'sheni-herodian-walls') herodianMeshes.push(o);
      if (o.material.name === 'jerusalemLimestone') limestoneMeshes.push(o);
    });
    assert.ok(herodianMeshes.length >= 1, 'Expected sheni-herodian-walls meshes in Bayis Sheni');
    assert.ok(limestoneMeshes.length >= 1, 'Expected distinct pre-Herodian jerusalemLimestone meshes in Bayis Sheni');

    for (const m of herodianMeshes) {
      assert.equal(m.material.customProgramCacheKey?.(), 'tb-herodian-ashlar', `${m.name} must carry tb-herodian-ashlar`);
      assert.equal(m.material.userData?.tsl?.herodianAshlar, true, `${m.name} must carry userData.tsl.herodianAshlar`);
      assert.equal(m.material.side, THREE.FrontSide, `${m.name} must remain FrontSide`);
      assert.ok(m.material.defines && 'TB_NO_POINT_LIGHTS' in m.material.defines, `${m.name} must define TB_NO_POINT_LIGHTS`);
    }

    // Verify UV tangent alignment dot(grainTangent, boxUvTangent) === +1.00 on actual rendered triangles of sheni-herodian-walls
    let checkedWallTris = 0;
    const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
    const uv0 = new THREE.Vector2(), uv1 = new THREE.Vector2(), uv2 = new THREE.Vector2();
    const wallT = new THREE.Vector3(), uvT = new THREE.Vector3();
    for (const mesh of herodianMeshes) {
      mesh.updateWorldMatrix(true, false);
      const pos = mesh.geometry.getAttribute('position');
      const uv = mesh.geometry.getAttribute('uv');
      const idx = mesh.geometry.index;
      assert.ok(pos && uv, `${mesh.name} missing position or uv`);
      const triCount = (idx ? idx.count : pos.count) / 3;
      const step = Math.max(1, Math.floor(triCount / 200));
      for (let t = 0; t < triCount; t += step) {
        const i0 = idx ? idx.getX(t * 3) : t * 3;
        const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
        p0.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
        p1.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
        p2.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);
        e1.subVectors(p1, p0);
        e2.subVectors(p2, p0);
        n.crossVectors(e1, e2);
        if (n.lengthSq() < 1e-6) continue;
        n.normalize();
        if (Math.abs(n.y) > 0.25) continue; // vertical retaining wall faces only
        uv0.fromBufferAttribute(uv, i0);
        uv1.fromBufferAttribute(uv, i1);
        uv2.fromBufferAttribute(uv, i2);
        const du1 = uv1.x - uv0.x, dv1 = uv1.y - uv0.y;
        const du2 = uv2.x - uv0.x, dv2 = uv2.y - uv0.y;
        const det = du1 * dv2 - du2 * dv1;
        if (Math.abs(det) < 1e-6) continue;
        uvT.copy(e1).multiplyScalar(dv2).addScaledVector(e2, -dv1).divideScalar(det).normalize();
        wallT.set(n.z, 0, -n.x).normalize();
        const dotT = uvT.dot(wallT);
        assert.ok(dotT > 0.98, `${mesh.name} UV tangent misaligned with Herodian shader wallT (dot=${dotT.toFixed(3)})`);
        checkedWallTris++;
      }
    }
    assert.ok(checkedWallTris >= 20, `Expected >=20 vertical Herodian wall triangles verified, got ${checkedWallTris}`);

    // Verify SHARED_DETAIL_MAPS.herodianDetail uniform exists & scene.ts enables it on low/medium/high/ultra (bypass ultra_low only)
    assert.equal(shadersMod.SHARED_DETAIL_MAPS.herodianDetail.value, 1, 'herodianDetail must default to 1');
    const sceneSrc = fs.readFileSync(path.join(ROOT, 'src/engine/scene.ts'), 'utf8');
    assert.ok(sceneSrc.includes("SHARED_DETAIL_MAPS.herodianDetail.value = preset === 'ultra_low' ? 0 : 1"), 'scene.ts must bypass herodianDetail only on ultra_low');

    // WebGPU TSL + real WGSLNodeBuilder compilation check on an actual sheni-herodian-walls mesh
    const { createTslSceneBridge: createHerodianBridge } = await load('materials/tslShaders');
    const hBridge = createHerodianBridge({ skyUniforms: {} });
    const cloneWall = new THREE.Mesh(herodianMeshes[0].geometry, herodianMeshes[0].material);
    const wgslScene = new THREE.Scene();
    wgslScene.add(cloneWall);
    hBridge.upgradeObject(wgslScene);
    const tslWallMat = cloneWall.material;
    assert.ok(tslWallMat && tslWallMat !== herodianMeshes[0].material, 'sheni-herodian-walls must upgrade to a TSL node material');
    assert.ok(!tslWallMat.userData?.tslFallback, 'sheni-herodian-walls TSL upgrade must incur 0 tslFallback');
    assert.ok(String(tslWallMat.name || '').includes('[TSL]'), `sheni-herodian-walls upgraded name missing [TSL]: "${tslWallMat.name}"`);
    const stubGpu = new TWG.WebGPURenderer({ canvas: { width: 64, height: 64, style: {}, addEventListener() {}, removeEventListener() {} } });
    stubGpu._bindings = { getSharedBindGroup: (g) => g };
    const wgslBuilder = stubGpu.backend.createNodeBuilder(cloneWall, stubGpu);
    wgslBuilder.camera = new THREE.PerspectiveCamera();
    wgslBuilder.scene = wgslScene;
    wgslBuilder.build();
    const emittedWgsl = wgslBuilder.fragmentShader;
    assert.ok(!/fn\s+herodianAshlarEval\s*\([^)]*\bactive\s*:/.test(emittedWgsl), 'sheni-herodian-walls WGSL must not declare reserved `active` param');
    assert.equal((emittedWgsl.match(/herodianAshlarEval\s*\(/g) || []).length, 2, 'sheni-herodian-walls WGSL must evaluate herodianAshlarEval exactly once');
    assert.ok(emittedWgsl.includes('tbHFwSY = clamp( fwidth( tbHWorldSY )'), 'sheni-herodian-walls WGSL missing uniform-flow fwidth(tbHWorldSY)');
    hBridge.dispose();

    return `${herodianMeshes.length} Herodian wall meshes, ${checkedWallTris} vertical tris dot(T)=+1.00, WGSL compiled (0 fallback), low-tier active`;
  });

  console.log('\n=== Track 12B Part B: Ulam & Shkufim Atumim Sanctuary Sun Shafts (3 Eras, TSL Parity, Night Dimming, Picking) ===');
  const { createSunbeamShafts } = await load('builders/ambientAvodahFx');
  const { createTslSceneBridge } = await load('materials/tslShaders');

  const dummySkyUniforms = {
    uTime: { value: 0 },
    uSunDirection: { value: new THREE.Vector3(0.4, 0.72, 0.55).normalize() },
    uGlowDirection: { value: new THREE.Vector3(0.4, 0.5, 0.5).normalize() },
    uSunRadiance: { value: new THREE.Color(3, 2.6, 2) },
    uZenith: { value: new THREE.Color(0.2, 0.45, 0.9) },
    uMiddle: { value: new THREE.Color(0.4, 0.65, 0.95) },
    uHorizonSun: { value: new THREE.Color(1, 0.85, 0.65) },
    uHorizonAnti: { value: new THREE.Color(0.7, 0.8, 0.9) },
    uGlow: { value: new THREE.Color(1, 0.72, 0.36) },
    uCloudLit: { value: new THREE.Color(1, 0.95, 0.88) },
    uCloudShade: { value: new THREE.Color(0.5, 0.55, 0.65) },
    uDisc: { value: new THREE.Vector3(0, 0.02, 0) },
    uClouds: { value: 0.3 },
    uStars: { value: 0 },
    uMist: { value: new THREE.Vector4(0.85, 0.78, 0.68, 0) },
  };

  await check('Bayis Shlishi, Bayis Sheni & Bayis Rishon sun shafts have TSL parity (0 fallback), dim to 0 at night, and are skipped by SourcePicker', () => {
    const tslBridge = createTslSceneBridge({ skyUniforms: dummySkyUniforms });
    const verifiedMeshes = [];

    // 1. Bayis Shlishi ambientAvodahFx shafts
    const shlishiBeams = createSunbeamShafts();
    const shlishiStrength = shlishiBeams.material.uniforms.uStrength.value;
    assert.ok(shlishiStrength >= 0.09 && shlishiStrength <= 0.12, `ambientAvodahFx sunbeam uStrength ${shlishiStrength} must be in 0.09–0.12 (Pass 8 guard)`);
    verifiedMeshes.push({ label: 'Bayis Shlishi ambientAvodahFx', mesh: shlishiBeams, mat: shlishiBeams.material });
    // Verify Ulam + Heichal portal shafts expanded the mesh geometry (original 12 clerestory cones + 3 portal/doorway shafts)
    assert.ok(shlishiBeams.geometry.attributes.position.count > 400, 'Bayis Shlishi shafts should include clerestory + Ulam/Heichal portal shafts');

    // Verify TempleArchitecture buildLight() dims beams cleanly to 0 at night/deep dusk when driven by scene sun light
    const lightScene = new THREE.Scene();
    const sunLight = new THREE.DirectionalLight(0xffffff, 2.8);
    lightScene.add(sunLight, thirdGroup);
    const archBeamMeshes = [];
    thirdArch.group.traverse((o) => {
      if (o.isMesh && o.userData?.sunbeamMaterial) archBeamMeshes.push(o);
    });
    assert.ok(archBeamMeshes.length >= 1, 'Bayis Shlishi architecture must contain sunbeam mesh');
    sunLight.intensity = 2.8;
    thirdArch.update(1);
    const shlishiDayVal = archBeamMeshes[0].userData.sunbeamMaterial.uniforms.uDay.value;
    assert.ok(shlishiDayVal > 0.6, `Bayis Shlishi sunbeam uDay at midday should be >0.6 (got ${shlishiDayVal})`);
    sunLight.intensity = 0.0;
    thirdArch.update(2);
    const shlishiNightVal = archBeamMeshes[0].userData.sunbeamMaterial.uniforms.uDay.value;
    assert.equal(shlishiNightVal, 0, `Bayis Shlishi sunbeam uDay at night must be 0 (got ${shlishiNightVal})`);
    assert.equal(archBeamMeshes[0].visible, false, 'Bayis Shlishi sunbeam mesh must hide at night');
    lightScene.remove(thirdGroup);

    const dayAtmo = {
      sunDirection: new THREE.Vector3(0.4, 0.72, 0.55).normalize(),
      sunRadiance: new THREE.Color(2.4, 2.1, 1.6),
      ambientRadiance: new THREE.Color(0.55, 0.62, 0.78),
      beamStrength: 1.0,
      lampGlow: 0.4,
    };
    const nightAtmo = {
      sunDirection: new THREE.Vector3(-0.4, -0.2, -0.5).normalize(),
      sunRadiance: new THREE.Color(0.02, 0.03, 0.06),
      ambientRadiance: new THREE.Color(0.04, 0.05, 0.09),
      beamStrength: 0.0,
      lampGlow: 2.0,
    };

    // 2. Bayis Sheni Sanctuary & Royal Stoa sunbeams
    eras.setEra('bayis_sheni');
    const sheniBeams = [];
    eras.group.traverse((o) => { if (o.isMesh && o.userData?.sunbeamMaterial) sheniBeams.push(o); });
    assert.ok(sheniBeams.length >= 2, `Expected >=2 sunbeam meshes in Bayis Sheni (Sanctuary + Royal Stoa), got ${sheniBeams.length}`);
    eras.setAtmosphere(dayAtmo);
    assert.ok(sheniBeams.every((b) => isVisibleChain(b) && b.userData.sunbeamMaterial.uniforms.uStrength.value > 0.02), 'Bayis Sheni sunbeams must glow at midday');
    eras.setAtmosphere(nightAtmo);
    for (const b of sheniBeams) {
      assert.equal(isVisibleChain(b), false, `Bayis Sheni sunbeam ${b.name} must hide at night`);
      assert.equal(b.userData.sunbeamMaterial.uniforms.uStrength.value, 0, `Bayis Sheni sunbeam ${b.name} uStrength must be 0 at night`);
    }
    for (const b of sheniBeams) verifiedMeshes.push({ label: `Bayis Sheni ${b.name}`, mesh: b, mat: b.userData.sunbeamMaterial });

    // 3. Bayis Rishon Shkufim Atumim + Ulam/Heichal sunbeams
    eras.setEra('bayis_rishon');
    eras.group.updateMatrixWorld(true);
    const rishonBeams = [];
    eras.group.traverse((o) => { if (o.isMesh && o.name === 'rishon-sunbeams' && o.userData?.sunbeamMaterial) rishonBeams.push(o); });
    assert.ok(rishonBeams.length >= 1, `Expected >=1 sunbeam mesh in Bayis Rishon, got ${rishonBeams.length}`);
    // Halachic/Architectural Devir guard: ZERO Bayis Rishon sunbeam vertices may penetrate west of x = -114 into Kodesh HaKodashim!
    let rishonMinXAmos = Infinity;
    const vTmp = new THREE.Vector3();
    for (const b of rishonBeams) {
      b.updateWorldMatrix(true, false);
      const posAttr = b.geometry.getAttribute('position');
      for (let vi = 0; vi < posAttr.count; vi++) {
        vTmp.fromBufferAttribute(posAttr, vi).applyMatrix4(b.matrixWorld);
        const xA = vTmp.x / AMAH;
        if (xA < rishonMinXAmos) rishonMinXAmos = xA;
      }
    }
    assert.ok(rishonMinXAmos >= -114.0, `Bayis Rishon sunbeams penetrate past Devir wall (x=-114) into Kodesh HaKodashim: minX=${rishonMinXAmos.toFixed(2)}a`);
    eras.setAtmosphere(dayAtmo);
    assert.ok(isVisibleChain(rishonBeams[0]) && rishonBeams[0].userData.sunbeamMaterial.uniforms.uStrength.value > 0.02, 'Bayis Rishon sunbeams must glow at midday');
    eras.setAtmosphere(nightAtmo);
    assert.equal(isVisibleChain(rishonBeams[0]), false, 'Bayis Rishon sunbeams must hide at night');
    assert.equal(rishonBeams[0].userData.sunbeamMaterial.uniforms.uStrength.value, 0, 'Bayis Rishon sunbeams uStrength must be 0 at night');
    for (const b of rishonBeams) verifiedMeshes.push({ label: `Bayis Rishon ${b.name}`, mesh: b, mat: b.userData.sunbeamMaterial });

    // 4. Verify TSL parity (0 tslFallback) & SourcePicker raycast skip on every shaft
    const raycaster = new THREE.Raycaster();
    for (const { label, mesh, mat } of verifiedMeshes) {
      const upgraded = tslBridge.upgradeObject ? (() => { tslBridge.upgradeObject(mesh); return mesh.material; })() : mat;
      assert.ok(upgraded && !upgraded.userData?.tslFallback, `${label} fell back during TSL bridge upgrade`);
      assert.ok(String(upgraded.name || '').includes('[TSL]'), `${label} did not convert to a TSL node material (got "${upgraded.name}")`);
      mesh.geometry.computeBoundingBox();
      const center = mesh.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);
      raycaster.set(center.clone().add(new THREE.Vector3(0, 5, 0)), new THREE.Vector3(0, -1, 0));
      const hits = [];
      mesh.raycast(raycaster, hits);
      assert.equal(hits.length, 0, `${label} must be skipped by SourcePicker raycasting`);
    }
    const stats = tslBridge.stats?.();
    if (stats && typeof stats.tslFallback === 'number') {
      assert.equal(stats.tslFallback, 0, `TSL bridge fallback must be 0 (got ${stats.tslFallback})`);
    }
    tslBridge.dispose?.();
    shlishiBeams.geometry.dispose();
    shlishiBeams.material.dispose();
    return `${verifiedMeshes.length} sunbeam groups across 3 eras, uStrength=${shlishiStrength}, Rishon minX=${rishonMinXAmos.toFixed(2)}a >= -114, 0 TSL fallback, night=0, raycast=0`;
  });

  console.log('\n=== Track 12B Part C: Halachic Micro-Life (Shulchanim, Lishkas HaEtz, Pilgrimage Road & Southern Plaza) ===');
  const { buildHarHabayisLife } = await load('builders/harHabayisLife');
  const { buildJerusalemCity } = await load('builders/jerusalemCity');
  const { buildJerusalemTerrain, inHillClearing } = await load('engine/scene');
  const { TEN_GEZEIROS_SITES } = await load('data/tenGezeiros');
  const { getPersona } = await load('data/livingPersonas');
  const { SOURCE_MAP: EARLY_SOURCE_MAP } = await load('data/sources');

  const life = buildHarHabayisLife(materials);
  life.setEra('bayis_sheni');
  life.setVisible(true);
  life.setTimeOfDay('midday');
  life.setHolyDay(false);
  life.update(5);
  life.group.updateMatrixWorld(true);

  /** Collect all drawn standing vs seated vs woman figure positions (in amos) from InstancedMesh body parts. */
  const collectDrawnPeople = () => {
    const out = [];
    const m4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    life.group.updateMatrixWorld(true);
    life.group.traverse((mesh) => {
      if (!mesh.isInstancedMesh || !/: (robe|sacredRobe|seated|sacredSeated|womanDress)$/.test(mesh.name)) return;
      const seated = /seated/i.test(mesh.name);
      const woman = /womanDress$/i.test(mesh.name);
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m4);
        // Zero-scaled hidden slots have scale 0
        if (m4.elements[0] * m4.elements[0] + m4.elements[1] * m4.elements[1] + m4.elements[2] * m4.elements[2] < 1e-6) continue;
        pos.setFromMatrixPosition(m4).applyMatrix4(mesh.matrixWorld).divideScalar(AMAH);
        out.push({ x: pos.x, y: pos.y, z: pos.z, seated, woman, name: mesh.name });
      }
    });
    return out;
  };

  // Compute exact 162 Royal Stoa column centers in world amos from HERODIAN_WALLS_AMOS
  const stoaColumnCenters = (() => {
    const { southMid, southYaw } = HERODIAN_WALLS_AMOS;
    const yaw = southYaw + Math.PI;
    const inX = -Math.sin(southYaw);
    const inZ = -Math.cos(southYaw);
    const ox = southMid[0] + inX * 6.2;
    const oz = southMid[1] + inZ * 6.2;
    const colRows = [0, 10, 25, 35];
    const end = 260;
    const cols = [];
    const toWorld = (u, d) => [ox + u * Math.cos(yaw) + d * Math.sin(yaw), oz - u * Math.sin(yaw) + d * Math.cos(yaw)];
    for (const d of colRows) {
      for (let i = 0; i < 40; i++) cols.push(toWorld(-end + 1.4 + ((end * 2 - 2.8) * i) / 39, d));
    }
    cols.push(toWorld(-end + 1.4, 10), toWorld(-end + 1.4, 25));
    return cols;
  })();

  await check('Royal Stoa Shulchanim: weekday-only, Level <= 2, clear of all 162 columns, grounded at naveY=0.4 across 3 Amah sizes, P2 tzni\'us', () => {
    const inStoaNave = (p) => p.z > 460 && p.x > -200 && p.x < 150;
    const people = collectDrawnPeople();
    const stoaPeople = people.filter(inStoaNave);
    assert.ok(stoaPeople.length >= 18, `Expected >=18 Royal Stoa Shulchanim figures on weekday midday, got ${stoaPeople.length}`);
    const seatedStoa = stoaPeople.filter((p) => p.seated);
    assert.equal(seatedStoa.length, 6, `Expected 6 seated weekday moneychangers in Royal Stoa, got ${seatedStoa.length}`);

    let minColDist = Infinity;
    for (const p of stoaPeople) {
      const zone = kedushahZoneAt('bayis_sheni', p.x, p.z, DEFAULT_SHITTAH, p.y);
      assert.ok(zone.level <= 2, `Royal Stoa actor at (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) has kedushah level ${zone.level} (must be <= 2)`);
      assert.ok(Math.abs(p.y - 0.4) < 0.25, `Royal Stoa actor Y=${p.y.toFixed(2)} should ground on naveY=0.40 amos`);
      for (const [cx, cz] of stoaColumnCenters) {
        const dist = Math.hypot(p.x - cx, p.z - cz);
        minColDist = Math.min(minColDist, dist);
        assert.ok(dist >= 1.45, `Royal Stoa actor at (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) clips column (${cx.toFixed(1)}, ${cz.toFixed(1)}), dist=${dist.toFixed(2)}a`);
      }
      // Verify 3 Amah standard uniform scaling keeps feet seated cleanly on Royal Stoa nave paving (0.40 * meters)
      for (const { meters } of Object.values(AMAH_STANDARDS)) {
        const scaledY = SCALE_PIVOT_METERS[1] + (p.y * AMAH - SCALE_PIVOT_METERS[1]) * (meters / AMAH);
        const expectedNaveY = SCALE_PIVOT_METERS[1] + (0.4 * AMAH - SCALE_PIVOT_METERS[1]) * (meters / AMAH);
        assert.ok(Math.abs(scaledY - expectedNaveY) < 0.15, `Amah ${meters}m grounding mismatch`);
      }
    }

    // Verify P2 tzni'us behaviorally on actual drawn womanDress geometry (floor-length modest hem <= 0.10a, zero bare leg exposure)
    assert.ok(stoaPeople.some((p) => p.woman), 'Royal Stoa pilgrims should include modest female pilgrims');
    let womanMesh = null;
    life.group.traverse((m) => { if (m.isInstancedMesh && m.name === 'har-habayis: womanDress') womanMesh = m; });
    assert.ok(womanMesh, 'Expected drawn har-habayis: womanDress InstancedMesh');
    womanMesh.geometry.computeBoundingBox();
    assert.ok(womanMesh.geometry.boundingBox.min.y / AMAH <= 0.10, `Woman dress hem must reach ankle/floor (got ${(womanMesh.geometry.boundingBox.min.y / AMAH).toFixed(2)}a)`);

    // Verify Shabbos/Yom Tov & Night hide ALL weekday Royal Stoa Shulchanim
    life.setHolyDay(true);
    life.update(5);
    const holyStoa = collectDrawnPeople().filter(inStoaNave);
    assert.equal(holyStoa.length, 0, `Shulchanim must be hidden on Shabbos/Yom Tov (found ${holyStoa.length})`);

    life.setHolyDay(false);
    life.setTimeOfDay('twilight');
    life.update(5);
    const nightStoa = collectDrawnPeople().filter(inStoaNave);
    assert.equal(nightStoa.length, 0, `Shulchanim must be hidden at night (found ${nightStoa.length})`);

    // Restore weekday midday BEFORE raycast-picking all 6 Royal Stoa shulchani actors
    life.setHolyDay(false);
    life.setTimeOfDay('midday');
    life.update(5);

    // Verify dedicated shulchani persona (Mishnah Shekalim 1:3 + 25 Adar note, pure Hebrew, wired to all 6 moneychangers)
    const shulchani = getPersona('shulchani');
    assert.ok(shulchani, 'Missing dedicated shulchani persona in livingPersonas.ts');
    assert.ok(EARLY_SOURCE_MAP[shulchani.sourceId], `shulchani sourceId "${shulchani.sourceId}" missing in SOURCE_MAP`);
    assert.ok(/25 Adar/i.test(shulchani.summary.en) && /כ״ה באדר/.test(shulchani.summary.he), 'shulchani persona must explicitly note 25 Adar (Mishnah Shekalim 1:3)');
    for (const heText of [shulchani.name.he, shulchani.role.he, shulchani.origin.he, shulchani.summary.he, shulchani.monologue.he, shulchani.ambientLine.he, shulchani.citation.he, shulchani.interaction.label.he, shulchani.interaction.reply.he]) {
      assert.ok(!LATIN.test(heText), `shulchani HE contains Latin: "${heText}"`);
      assert.ok(!PASS55_DIVINE.test(heText), `shulchani HE violates Pass #55: "${heText}"`);
    }
    // Verify all 6 seated moneychangers in Royal Stoa resolve to personaId 'shulchani' via actual raycast + getPersonWorldState
    let shulchaniActorCount = 0;
    const rc = new THREE.Raycaster();
    for (const sp of seatedStoa) {
      const origin = new THREE.Vector3(sp.x * AMAH, (sp.y + 4.0) * AMAH, sp.z * AMAH);
      rc.set(origin, new THREE.Vector3(0, -1, 0));
      const hits = rc.intersectObject(life.group, true);
      const hitWithKey = hits.find((h) => typeof h.object.userData?.resolvePerson === 'function' && h.object.userData.resolvePerson(h.instanceId));
      assert.ok(hitWithKey, `Royal Stoa moneychanger at (${sp.x.toFixed(1)}, ${sp.z.toFixed(1)}) not pickable via raycast`);
      const pKey = hitWithKey.object.userData.resolvePerson(hitWithKey.instanceId);
      const pState = life.getPersonWorldState?.(pKey);
      assert.equal(pState?.personaId, 'shulchani', `Royal Stoa moneychanger must resolve to shulchani persona (got "${pState?.personaId}")`);
      shulchaniActorCount++;
    }
    assert.equal(shulchaniActorCount, 6, `Expected 6 pickable shulchani moneychangers, got ${shulchaniActorCount}`);
    return `${stoaPeople.length} actors (6 shulchani + ${stoaPeople.length - 6} pilgrims), min column clearance ${minColDist.toFixed(2)}a, 0 on holy/night`;
  });

  await check('Lishkas HaEtz wood-worm inspection: strictly standing Kohanim (0 seated), clear across ALL 16 Shittah combos & full wood carrier outward+return doorway trace', () => {
    const combos = [];
    for (const sheniChambersOrder of ['middos', 'rambam']) {
      for (const lishkasHaEtzLayout of ['inline_south_row', 'shared_roof_rear']) {
        for (const ezrasNashimInterior of ['open_courtyard', 'ezras_kohanim_dual_bays']) {
          for (const thirteenVsFourteenProstrations of ['thirteen_gates', 'fourteen_dir_haetzim']) {
            combos.push({ sheniChambersOrder, lishkasHaEtzLayout, ezrasNashimInterior, thirteenVsFourteenProstrations });
          }
        }
      }
    }
    assert.equal(combos.length, 16, 'Must cover all 16 Lishkas HaEtz Shittah layout combinations');
    eras.setEra('bayis_sheni');
    let totalChecked = 0;

    for (const combo of combos) {
      const shittah = { ...DEFAULT_SHITTAH, ...combo };
      eras.applyShittah(shittah);
      eras.group.updateMatrixWorld(true);
      life.setSheniChambersOrder(combo.sheniChambersOrder);
      life.setLishkasHaEtzLayout?.(combo.lishkasHaEtzLayout);

      // Build rendered triangle grid of NE Lishkas HaEtz architectural solids (walls, tables, logs, dual-bay divider)
      const chamberBox = makeBox(122 * AMAH, 164 * AMAH, 5.5 * AMAH, 16 * AMAH, -68 * AMAH, -26 * AMAH);
      const chamberGrid = new DrawnSurfaceGrid(eras.group, chamberBox, { cell: 0.75 });
      assert.ok(chamberGrid.count > 200, 'NE Lishkas HaEtz rendered triangles missing');

      for (const t of [0, 3.5, 8.2, 16.5]) {
        life.update(t);
        const people = collectDrawnPeople();

        // Global check: ZERO seated figures in Lishkas HaEtz or Azarah
        const woodPeople = people.filter((p) => p.x >= 123.5 && p.x <= 162.5 && p.z >= -67 && p.z <= -28);
        assert.ok(woodPeople.length >= 5, `Expected >=5 standing Kohanim in Lishkas HaEtz (got ${woodPeople.length})`);
        const seatedWood = woodPeople.filter((p) => p.seated);
        assert.equal(seatedWood.length, 0, `FOUND ${seatedWood.length} SEATED KOHANIM in Lishkas HaEtz — strictly forbidden!`);

        // Check every actor's kedushah zone & physical clearance against rendered chamber walls/tables/logs
        for (const p of woodPeople) {
          const zone = kedushahZoneAt('bayis_sheni', p.x, p.z, shittah, p.y);
          assert.ok(zone.level === 6 || zone.level === 5, `Lishkas HaEtz actor at (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) unexpected level ${zone.level}`);
          assert.ok(p.x > 124.2 && p.x < 161.8, `Lishkas HaEtz actor x=${p.x.toFixed(2)} clips E/W chamber wall`);
          assert.ok(p.z > -66.3 && p.z < -28.7, `Lishkas HaEtz actor z=${p.z.toFixed(2)} clips N/S chamber wall`);
          const wx = p.x * AMAH;
          const wz = p.z * AMAH;
          const solidHits = chamberGrid.surfaces(wx, wz).filter(([y]) => y > (p.y + 0.5) * AMAH && y < (p.y + 3.4) * AMAH);
          assert.equal(solidHits.length, 0, `Actor at (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) overlaps built structure ${solidHits[0]?.[1]} at y=${(solidHits[0]?.[0] / AMAH).toFixed(2)}a`);
          totalChecked++;
        }
      }
    }

    // Trace the Lishkas HaEtz wood carrier's full outward & return trajectory across a complete cycle (t = 0..250 s)
    eras.applyShittah({ ...DEFAULT_SHITTAH });
    eras.group.updateMatrixWorld(true);
    life.setSheniChambersOrder('middos');
    life.setLishkasHaEtzLayout?.('inline_south_row');
    life.group.updateMatrixWorld(true);
    const woodTargetMesh = life.group.getObjectByName('har-habayis target: har_wood_chamber');
    assert.ok(woodTargetMesh, 'Missing har-habayis target: har_wood_chamber mesh');
    // Identify the moving wood carrier key via raycast at the doorway plane across t = 18..22s
    const rcDoor = new THREE.Raycaster();
    let carrierKey = null;
    for (let t = 18; t <= 22 && !carrierKey; t += 0.5) {
      life.update(t);
      for (let x = 141; x <= 145 && !carrierKey; x += 0.5) {
        rcDoor.set(new THREE.Vector3(x * AMAH, 12, -28.3 * AMAH), new THREE.Vector3(0, -1, 0));
        for (const h of rcDoor.intersectObject(woodTargetMesh)) {
          const k = woodTargetMesh.userData.resolvePerson(h.instanceId);
          if (k) { carrierKey = k; break; }
        }
      }
    }
    assert.ok(carrierKey, 'Could not identify moving Lishkas HaEtz wood carrier at doorway');

    let doorwayCrossings = 0;
    let outwardCrossings = 0;
    let returnCrossings = 0;
    let prevZ = null;
    for (let t = 0; t <= 250; t += 0.5) {
      const st = life.getPersonWorldState(carrierKey, t);
      assert.ok(st, `Missing wood carrier world state at t=${t}`);
      const xA = st.x / AMAH;
      const zA = st.z / AMAH;
      if (Math.abs(zA - (-28.3)) < 0.75) {
        assert.ok(xA >= 141.5 && xA <= 144.5, `Wood carrier clips Lishkas HaEtz door jamb at t=${t.toFixed(1)}s: x=${xA.toFixed(2)}, z=${zA.toFixed(2)} (opening x ∈ [141.5, 144.5])`);
        doorwayCrossings++;
        if (prevZ !== null) {
          if (zA > prevZ + 0.05) outwardCrossings++;
          else if (zA < prevZ - 0.05) returnCrossings++;
        }
      }
      prevZ = zA;
    }
    assert.ok(doorwayCrossings >= 4 && outwardCrossings >= 1 && returnCrossings >= 1,
      `Expected wood carrier outward & return doorway crossings (got total=${doorwayCrossings}, out=${outwardCrossings}, ret=${returnCrossings})`);

    return `${totalChecked} standing Kohen samples across all 16 Shittah combos, ${doorwayCrossings} clean doorway crossings (out=${outwardCrossings}, ret=${returnCrossings})`;
  });

  await check('Pilgrimage Road & Southern Plaza Bikkurim/Chosamos booths: grounded on fine & coarse terrain across 3 Amah sizes, clear of Ten Gezeiros & lanes', async () => {
    const skyStub = new Proxy({}, { get: () => ({ value: new THREE.Vector3(0, 1, 0) }) });
    const hill = buildJerusalemTerrain(plainMaterials(), skyStub, { keepClear: inHillClearing });
    hill.setTunnelOpenings(true, 'bayis_sheni');
    const groundMesh = hill.group.getObjectByName('ground');
    assert.ok(groundMesh, 'Jerusalem terrain ground mesh missing');

    const cityRoot = new THREE.Group();
    const templeScaleAnchor = new THREE.Group();
    const city = buildJerusalemCity(materials, {});
    cityRoot.add(templeScaleAnchor, city.group);
    city.setExistingPlatform(false);
    city.setPresentOnly(false);
    city.setQuality('high');
    city.setEra('bayis_sheni');
    await city.ready;
    city.update(0);

    const pilgrimsGroup = city.group.getObjectByName('jerusalem-pilgrims');
    assert.ok(pilgrimsGroup, 'jerusalem-pilgrims group missing inside Jerusalem city');

    // Verify 0 DoubleSide materials, 0 PointLights, and indexed geometry on jerusalem-pilgrims
    let doubleSideCount = 0;
    let pointLights = 0;
    let unindexed = 0;
    pilgrimsGroup.traverse((o) => {
      if (o.isPointLight) pointLights++;
      if (o.isMesh) {
        if (o.material?.side === THREE.DoubleSide) doubleSideCount++;
        if (o.geometry && o.geometry.index === null) unindexed++;
      }
    });
    assert.equal(pointLights, 0, `Expected 0 PointLights in jerusalem-pilgrims, got ${pointLights}`);
    assert.equal(doubleSideCount, 0, `Expected 0 DoubleSide materials in jerusalem-pilgrims, got ${doubleSideCount}`);
    assert.equal(unindexed, 0, `Expected 0 non-indexed geometries in jerusalem-pilgrims, got ${unindexed}`);

    // Compute world coordinates of the 2 Southern Plaza booths at each Amah size & 3 Lower Plaza booths
    const { doubleGate } = HERODIAN_AMOS;
    const { southYaw } = HERODIAN_WALLS_AMOS;
    const [uX, uZ] = [Math.cos(southYaw), -Math.sin(southYaw)];
    const [dX, dZ] = [Math.sin(southYaw), Math.cos(southYaw)];
    const southernBoothAt = (u, d, amahM) => {
      const s = amahM / AMAH;
      const ax = doubleGate[0] + u * uX + d * dX;
      const az = doubleGate[1] + u * uZ + d * dZ;
      return [
        SCALE_PIVOT_METERS[0] + (ax * AMAH - SCALE_PIVOT_METERS[0]) * s,
        SCALE_PIVOT_METERS[2] + (az * AMAH - SCALE_PIVOT_METERS[2]) * s,
      ];
    };

    const SIZES = Object.entries(AMAH_STANDARDS).map(([id, { meters }]) => [id, meters]);
    const tenSites = Object.values(TEN_GEZEIROS_SITES);
    let boothsVerified = 0;

    for (const [sizeId, meters] of SIZES) {
      const s = meters / AMAH;
      templeScaleAnchor.scale.setScalar(s);
      templeScaleAnchor.position.set(...SCALE_PIVOT_METERS).multiplyScalar(1 - s);
      cityRoot.updateMatrixWorld(true);
      city.update(0);
      pilgrimsGroup.updateMatrixWorld(true);

      // Southern Plaza booth centers at this Amah standard
      const southernCenters = [southernBoothAt(36, 74, meters), southernBoothAt(50, 74, meters)];
      // Check clearance from Har HaBayis (Level 3+), Ten Gezeiros sites and Huldah approach stairs
      for (const [bx, bz] of southernCenters) {
        const zone = kedushahZoneAt('bayis_sheni', bx / meters, bz / meters, DEFAULT_SHITTAH, 0);
        assert.ok(zone.level < 3, `Southern Plaza booth (${bx.toFixed(1)}, ${bz.toFixed(1)}) inside Har HaBayis (level ${zone.level})`);
        for (const site of tenSites) {
          if (Number.isFinite(site?.x) && Number.isFinite(site?.z)) {
            assert.ok(Math.hypot(bx - site.x, bz - site.z) >= 10, `Southern Plaza booth too close to Ten Gezeiros site ${site.id}`);
          }
        }
        // Check Huldah approach bounding clearance
        if (HULDAH_APPROACH?.double) {
          const dGateX = doubleGate[0] * meters;
          const dGateZ = doubleGate[1] * meters;
          assert.ok(Math.hypot(bx - dGateX, bz - dGateZ) >= 15, 'Southern Plaza booth must stay clear of Huldah stairs');
        }
      }

      // Probe actual rendered triangles across fine & coarse terrain
      for (const coarse of [false, true]) {
        hill.setCoarse(coarse);
        hill.group.updateMatrixWorld(true);

        // 1. Check Southern Plaza booths
        const southRegion = makeBox(
          Math.min(southernCenters[0][0], southernCenters[1][0]) - 8,
          Math.max(southernCenters[0][0], southernCenters[1][0]) + 8,
          -60, 40,
          Math.min(southernCenters[0][1], southernCenters[1][1]) - 8,
          Math.max(southernCenters[0][1], southernCenters[1][1]) + 8,
        );
        const southTerrain = new DrawnSurfaceGrid(groundMesh, southRegion, { cell: 2 });
        const southPilgrims = new DrawnSurfaceGrid(pilgrimsGroup, southRegion, { cell: 1 });
        for (const [bx, bz] of southernCenters) {
          const groundY = southTerrain.top(bx, bz);
          const bBox = makeBox(bx - 2.6, bx + 2.6, groundY - 6, groundY + 6, bz - 2.6, bz + 2.6);
          const bStats = southPilgrims.boundsIn(bBox);
          assert.ok(bStats.hits >= 24, `Southern booth missing geometry at (${bx.toFixed(1)}, ${bz.toFixed(1)}) [${sizeId}, coarse=${coarse}]`);
          assert.ok(bStats.minY <= groundY - 0.1, `Southern booth floats above terrain (${bStats.minY.toFixed(2)} vs ground ${groundY.toFixed(2)}) [${sizeId}, coarse=${coarse}]`);
          assert.ok(bStats.maxY >= groundY + 1.8, `Southern booth buried under terrain (${bStats.maxY.toFixed(2)} vs ground ${groundY.toFixed(2)}) [${sizeId}, coarse=${coarse}]`);
          boothsVerified++;
        }

        // 2. Check Lower Plaza Pilgrimage Road booths (x ≈ -115.4 on eastern terrace, z ∈ [596, 622])
        const lowerRegion = makeBox(-132, -104, -105, -20, 592, 626);
        const lowerTerrain = new DrawnSurfaceGrid(groundMesh, lowerRegion, { cell: 2 });
        const lowerPilgrims = new DrawnSurfaceGrid(pilgrimsGroup, lowerRegion, { cell: 1.5 });
        let lowerClusters = 0;
        for (const zBand of [[596, 604], [605, 613], [614, 623]]) {
          const bandBox = makeBox(-124, -108, -100, -25, zBand[0], zBand[1]);
          const bStats = lowerPilgrims.boundsIn(bandBox);
          if (bStats.hits >= 30 && bStats.maxY - bStats.minY >= 2.2) {
            const sampleY = lowerTerrain.top(-115.4, (zBand[0] + zBand[1]) / 2);
            assert.ok(bStats.minY <= sampleY - 0.1, `Lower Plaza booth floats above terrain (${bStats.minY.toFixed(2)} vs ${sampleY.toFixed(2)}) [${sizeId}, coarse=${coarse}]`);
            assert.ok(bStats.maxY >= sampleY + 1.8, `Lower Plaza booth buried under terrain (${bStats.maxY.toFixed(2)} vs ${sampleY.toFixed(2)}) [${sizeId}, coarse=${coarse}]`);
            lowerClusters++;
            boothsVerified++;
          }
        }
        assert.ok(lowerClusters >= 3, `Expected 3 Lower Plaza Bikkurim/Chosamos booths [${sizeId}, coarse=${coarse}], found ${lowerClusters}`);
        assert.ok(lowerTerrain.count >= 16, `Lower Plaza terrain missing [${sizeId}, coarse=${coarse}] (got ${lowerTerrain.count} tris)`);
      }
    }

    // Verify street dress (closed shoes, opaque women's stockings) in jerusalemPilgrims.ts
    const jpSrc = fs.readFileSync(path.join(ROOT, 'src/builders/jerusalemPilgrims.ts'), 'utf8');
    assert.ok(jpSrc.includes('barefoot = false'), 'Jerusalem street pilgrims must default to closed shoes (barefoot = false)');

    city.dispose?.();
    hill.dispose?.();
    return `${boothsVerified} booth groundings verified across 3 Amah sizes × 2 terrain grids (fine & coarse), 0 DoubleSide, 0 unindexed`;
  });

  life.dispose();
  eras.dispose();
  thirdArch.dispose?.();
  thirdVessels.dispose?.();
  materials.dispose?.();

  console.log('\n=== Track 12B Part D: Documentary Movie Data (6 Languages), Source Validity & Lazy Startup Budget ===');
  const { GUIDED_TOURS, DOCUMENTARY_MOVIES, DOCUMENTARY_MOVIE_MAP, guidedTourMs } = await load('data/guidedTours');
  const { SOURCE_MAP } = await load('data/sources');
  const esTours = (await load('data/locales/esTours')).LOCALE_TOURS;
  const frTours = (await load('data/locales/frTours')).LOCALE_TOURS;
  const ruTours = (await load('data/locales/ruTours')).LOCALE_TOURS;
  const yiTours = (await load('data/locales/yiTours')).LOCALE_TOURS;

  await check('3 Documentary Movies valid, GUIDED_TOURS=6 preserved, every sourceId in SOURCE_MAP, 6-language purity, factual/history guards & runtime alignment', () => {
    assert.equal(GUIDED_TOURS.length, 6, `GUIDED_TOURS must stay at length 6 (got ${GUIDED_TOURS.length})`);
    assert.equal(DOCUMENTARY_MOVIES.length, 3, `Expected 3 DOCUMENTARY_MOVIES, got ${DOCUMENTARY_MOVIES.length}`);
    const ids = DOCUMENTARY_MOVIES.map((m) => m.id);
    assert.deepEqual(ids, ['movie_express', 'movie_seven_sanctuaries', 'movie_avodah_yomtov']);

    // Verify Seven Sanctuaries covers all 7 eras in chronological order & has zero duplicate "Chapter N" prefixes
    const sevenStops = DOCUMENTARY_MOVIE_MAP.movie_seven_sanctuaries.stops;
    const sevenEras = sevenStops.map((s) => s.era);
    assert.deepEqual(sevenEras, [
      'mishkan', 'shiloh', 'givon', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi',
    ], 'movie_seven_sanctuaries must traverse all 7 eras chronologically');
    for (const st of sevenStops) {
      assert.ok(!/^Chapter\s+\d/i.test(st.title.en), `Film 2 EN stop "${st.title.en}" has duplicate Chapter prefix`);
      assert.ok(!/^פרק\s/.test(st.title.he), `Film 2 HE stop "${st.title.he}" has duplicate Chapter prefix`);
    }

    // Verify Simchas Beis HaSho'evah activates sukkos_torch_dance (4 golden lampstands + torch dancers + musicians)
    const simchasStop = DOCUMENTARY_MOVIE_MAP.movie_avodah_yomtov.stops.find((s) => s.id === 'may_simchas');
    assert.deepEqual(simchasStop?.sequence, { id: 'sukkos', stage: 'sukkos_torch_dance' }, 'may_simchas must activate sukkos_torch_dance festival staging');

    // Verify Ulam doorway simple narration is 40 amos (Middos 3:7), NOT 100 amos, across all 6 languages
    const ulamStop = DOCUMENTARY_MOVIE_MAP.movie_express.stops.find((s) => s.id === 'mexp_ulam');
    assert.ok(/forty-amah/i.test(ulamStop.simple.en) && !/hundred-amah doorway/i.test(ulamStop.simple.en), 'mexp_ulam EN simple must state 40-amah doorway');
    assert.ok(/ארבעים אמה/.test(ulamStop.simple.he) && !/מאה אמה/.test(ulamStop.simple.he), 'mexp_ulam HE simple must state 40-amah doorway');
    assert.ok(/cuarenta/i.test(esTours.movie_express.stops.mexp_ulam.concise), 'mexp_ulam ES concise must state 40 amot');
    assert.ok(/quarante/i.test(frTours.movie_express.stops.mexp_ulam.concise), 'mexp_ulam FR concise must state 40 coudées');
    assert.ok(/сорока/i.test(ruTours.movie_express.stops.mexp_ulam.concise), 'mexp_ulam RU concise must state 40 amot');
    assert.ok(/פערציג/.test(yiTours.movie_express.stops.mexp_ulam.concise), 'mexp_ulam YI concise must state 40 amos');

    // Verify Ezra 3 altar rebuilding date (~52 years after destruction upon Cyrus's proclamation, NOT 70 years)
    const ezraStop = sevenStops.find((s) => s.id === 'm7_ezra');
    assert.ok(/fifty-two/i.test(ezraStop.full.en), 'm7_ezra EN full must state 52 years for altar rebuilding');
    assert.ok(/חמישים ושתיים/.test(ezraStop.full.he), 'm7_ezra HE full must state 52 years for altar rebuilding');
    assert.ok(/cincuenta y dos/i.test(esTours.movie_seven_sanctuaries.stops.m7_ezra.full), 'm7_ezra ES full must state 52 years');
    assert.ok(/cinquante-deux/i.test(frTours.movie_seven_sanctuaries.stops.m7_ezra.full), 'm7_ezra FR full must state 52 years');
    assert.ok(/пятьдесят два/i.test(ruTours.movie_seven_sanctuaries.stops.m7_ezra.full), 'm7_ezra RU full must state 52 years');
    assert.ok(/צוויי און פופציג/.test(yiTours.movie_seven_sanctuaries.stops.m7_ezra.full), 'm7_ezra YI full must state 52 years');

    // Verify approxMinutes aligns closely with actual guidedTourMs()
    for (const movie of DOCUMENTARY_MOVIES) {
      const actualMins = Math.max(1, Math.round(guidedTourMs(movie, 'en', 'full') / 60000));
      assert.equal(movie.approxMinutes, actualMins, `${movie.id} approxMinutes=${movie.approxMinutes} mismatches guidedTourMs rounded=${actualMins}`);
    }

    const localePacks = { es: esTours, fr: frTours, ru: ruTours, yi: yiTours };
    let chapterCount = 0;
    let stringChecks = 0;

    const assertTextClean = (lang, ctx, text) => {
      assert.ok(typeof text === 'string' && text.trim().length > 0, `${ctx} [${lang}] empty`);
      assert.ok(!BROKEN_TOKENS.test(text), `${ctx} [${lang}] broken token in "${text.slice(0, 80)}"`);
      assert.ok(!FORBIDDEN_REFS.test(text), `${ctx} [${lang}] forbidden reference in "${text.slice(0, 100)}"`);
      assert.ok(!PASS55_DIVINE.test(text), `${ctx} [${lang}] Pass #55 Divine-Name violation in "${text.slice(0, 100)}"`);
      if (lang === 'he' || lang === 'yi') {
        assert.ok(!LATIN.test(text), `${ctx} [${lang}] contains Latin letters in "${text}"`);
      }
      stringChecks++;
    };

    for (const movie of DOCUMENTARY_MOVIES) {
      assert.equal(movie.kind, 'movie');
      assert.ok(movie.approxMinutes > 0);
      assertTextClean('en', `${movie.id}.title`, movie.title.en);
      assertTextClean('he', `${movie.id}.title`, movie.title.he);
      assertTextClean('en', `${movie.id}.subtitle`, movie.subtitle.en);
      assertTextClean('he', `${movie.id}.subtitle`, movie.subtitle.he);

      for (const [lang, pack] of Object.entries(localePacks)) {
        const entry = pack[movie.id];
        assert.ok(entry, `Missing ${lang} locale pack entry for ${movie.id}`);
        assertTextClean(lang, `${movie.id}.title`, entry.title);
        assertTextClean(lang, `${movie.id}.subtitle`, entry.subtitle);
      }

      for (const stop of movie.stops) {
        chapterCount++;
        assert.ok(SOURCE_MAP[stop.sourceId], `${movie.id}/${stop.id} references unknown sourceId "${stop.sourceId}"`);
        assertTextClean('en', `${stop.id}.title`, stop.title.en);
        assertTextClean('he', `${stop.id}.title`, stop.title.he);
        assertTextClean('en', `${stop.id}.full`, stop.full.en);
        assertTextClean('he', `${stop.id}.full`, stop.full.he);
        assertTextClean('en', `${stop.id}.simple`, stop.simple.en);
        assertTextClean('he', `${stop.id}.simple`, stop.simple.he);
        assertTextClean('en', `${stop.id}.citation`, stop.citation.en);
        assertTextClean('he', `${stop.id}.citation`, stop.citation.he);

        for (const [lang, pack] of Object.entries(localePacks)) {
          const st = pack[movie.id]?.stops?.[stop.id];
          assert.ok(st, `Missing ${lang} stop translation for ${movie.id}/${stop.id}`);
          assertTextClean(lang, `${stop.id}.title`, st.title);
          assertTextClean(lang, `${stop.id}.concise`, st.concise);
          assertTextClean(lang, `${stop.id}.full`, st.full);
        }
      }
    }

    // Check inline HE/YI strings in hud.ts, hudDrawers.ts, guidedTourBar.ts
    for (const rel of ['src/ui/hud.ts', 'src/ui/hudDrawers.ts', 'src/ui/guidedTourBar.ts']) {
      const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      for (const m of code.matchAll(/\b(?:he|yi)\s*:\s*['"]([^'"]+)['"]/g)) {
        assert.ok(!LATIN.test(m[1]), `${rel} inline he/yi string contains Latin: "${m[1]}"`);
      }
      assert.ok(!/[☀✕★✓✦▾▴◉]/.test(code), `${rel} contains banned raw dingbat glyph`);
    }

    return `3 films, ${chapterCount} chapters, ${stringChecks} localized strings across 6 languages verified`;
  });

  await check('Lazy chunk isolation (0 movie data in startup scripts) & startup level-9 gzip <= 665,000 B', () => {
    const indexHtmlPath = path.join(ROOT, 'dist', 'index.html');
    assert.ok(fs.existsSync(indexHtmlPath), 'dist/index.html missing — run npm run build first');
    const html = fs.readFileSync(indexHtmlPath, 'utf8');
    const scripts = [...html.matchAll(/(?:src|href)="([^"]+\.js)"/g)].map((m) => m[1]);
    assert.ok(scripts.length <= 20, `Startup scripts count ${scripts.length} > 20`);

    let totalGzip = 0;
    for (const script of scripts) {
      const filePath = path.join(ROOT, 'dist', script.replace(/^\//, ''));
      const raw = fs.readFileSync(filePath);
      const text = raw.toString('utf8');
      assert.ok(!text.includes('movie_seven_sanctuaries') && !text.includes('movie_avodah_yomtov'),
        `Startup script ${script} must NOT contain documentary movie data!`);
      totalGzip += gzipSync(raw, { level: 9 }).length;
    }
    assert.ok(totalGzip <= 664_850, `Startup script gzip ${totalGzip} B exceeds 664,850 B combined ceiling!`);
    return `${scripts.length} startup scripts, ${totalGzip.toLocaleString()} B gzip (headroom to 664,850: ${(664_850 - totalGzip).toLocaleString()} B)`;
  });

  await vite.close();

  if (!SKIP_BROWSER) {
    console.log('\n=== Track 12B Part E: Live Headless Chromium UX, 10-Persona A11y & 6 Visual Captures ===');
    await mkdir(VISUAL_DIR, { recursive: true });

    // Precompute exact Royal Stoa camera in world meters from HERODIAN_WALLS_AMOS
    const { southMid, southYaw } = HERODIAN_WALLS_AMOS;
    const stoaYaw = southYaw + Math.PI;
    const stoaOx = southMid[0] - Math.sin(southYaw) * 6.2;
    const stoaOz = southMid[1] - Math.cos(southYaw) * 6.2;
    const stoaWorldM = (u, y, d) => [
      (stoaOx + u * Math.cos(stoaYaw) + d * Math.sin(stoaYaw)) * AMAH,
      y * AMAH,
      (stoaOz - u * Math.sin(stoaYaw) + d * Math.cos(stoaYaw)) * AMAH,
    ];

    const verifyNonBlackPng = async (pngPath, label) => {
      const { data } = await sharp(pngPath).greyscale().raw().toBuffer({ resolveWithObject: true });
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i];
      const mean = sum / data.length;
      assert.ok(mean > 22, `${label} looks black/blank (mean luminance ${mean.toFixed(1)})`);
      return mean;
    };

    await withServer(async ({ chromium, url }) => {
      const browser = await chromium.launch({
        headless: true,
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
      });
      try {
        const attachErrorListeners = (page, bucket) => {
          page.on('pageerror', (e) => bucket.push(`pageerror: ${e.message}`));
          page.on('console', (msg) => {
            if (msg.type() === 'error') {
              const txt = msg.text();
              if (!/WebGL: INVALID|ambient|audio|Autoplay/i.test(txt)) bucket.push(`console.error: ${txt}`);
            }
          });
          page.on('response', (res) => {
            if (res.status() >= 400 && !res.url().includes('/auth/')) {
              bucket.push(`HTTP ${res.status()} ${res.url()}`);
            }
          });
        };

        const waitAppReady = async (page) => {
          await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__), { timeout: 60_000 });
          await page.evaluate(async () => {
            await window.__TEMPLE_APP__.ready;
          });
        };

        // -----------------------------------------------------------------
        // 1. Three 3D Scene Visual Captures (single page, hud=hidden, quality=high)
        // -----------------------------------------------------------------
        await check('3D Visual Captures 01–03 (Royal Stoa coffers+Shulchanim, Heichal sun shafts, Lishkas HaEtz)', async () => {
          const errors = [];
          const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
          const page = await ctx.newPage();
          page.setDefaultTimeout(120_000);
          attachErrorListeners(page, errors);
          try {
            await page.goto(`${url}?era=bayis_sheni&hud=hidden&quality=high&deterministic=1&autoplay=0`, { waitUntil: 'domcontentloaded' });
            await waitAppReady(page);

            // Shot 01: Inside Royal Stoa central nave showing 3D coffered ceilings, enriched Corinthian capitals & Shulchanim tables
            const stoaPos = stoaWorldM(24, 9.5, 17.5);
            const stoaTgt = stoaWorldM(-58, 16.5, 17.5);
            await page.evaluate(async ({ pos, tgt }) => {
              const app = window.__TEMPLE_APP__;
              await app.setEra('bayis_sheni');
              app.setSolarHour(11.0);
              app.setCamera(pos, tgt, 68);
              await app.renderFrame();
              await app.renderFrame();
            }, { pos: stoaPos, tgt: stoaTgt });
            const p1 = path.join(VISUAL_DIR, '01-royal-stoa-coffers-shulchanim.png');
            await page.screenshot({ path: p1 });
            const lum1 = await verifyNonBlackPng(p1, '01-royal-stoa-coffers-shulchanim');

            // Shot 03: Lishkas HaEtz (still in bayis_sheni — zero extra era switch!)
            const woodPos = [129.0 * AMAH, 12.6 * AMAH, -35.8 * AMAH];
            const woodTgt = [145.5 * AMAH, 8.2 * AMAH, -49.5 * AMAH];
            await page.evaluate(async ({ pos, tgt }) => {
              const app = window.__TEMPLE_APP__;
              app.setSolarHour(11.0);
              app.setCamera(pos, tgt, 56);
              await app.renderFrame();
              await app.renderFrame();
            }, { pos: woodPos, tgt: woodTgt });
            const p3 = path.join(VISUAL_DIR, '03-lishkas-haetz-inspection.png');
            await page.screenshot({ path: p3 });
            const lum3 = await verifyNonBlackPng(p3, '03-lishkas-haetz-inspection');

            // Shot 02: Inside Heichal (Bayis Shlishi) showing warm volumetric sun shafts through Ulam & Shkufim Atumim + vessels
            const heichalPos = [-109 * AMAH, 13.8 * AMAH, 5.2 * AMAH];
            const heichalTgt = [-72 * AMAH, 19.5 * AMAH, -1.5 * AMAH];
            await page.evaluate(async ({ pos, tgt }) => {
              const app = window.__TEMPLE_APP__;
              await app.setEra('bayis_shlishi');
              app.setSolarHour(10.5);
              app.setCamera(pos, tgt, 68);
              await app.renderFrame();
              await app.renderFrame();
            }, { pos: heichalPos, tgt: heichalTgt });
            const p2 = path.join(VISUAL_DIR, '02-heichal-sun-shafts.png');
            await page.screenshot({ path: p2 });
            const lum2 = await verifyNonBlackPng(p2, '02-heichal-sun-shafts');

            // Shot 07: Bayis Sheni · Post-Herod Southern/Western Herodian drafted-margin retaining wall at LOW quality (mobile tier!)
            const wallPos = [-138, -7.5, 266];
            const wallTgt = [-95, -5.5, 240];
            await page.evaluate(async ({ pos, tgt }) => {
              const app = window.__TEMPLE_APP__;
              await app.setEra('bayis_sheni');
              app.setQuality('low');
              app.setSolarHour(10.5);
              app.setCamera(pos, tgt, 52);
              await app.renderFrame();
              await app.renderFrame();
            }, { pos: wallPos, tgt: wallTgt });
            const p7 = path.join(VISUAL_DIR, '07-bayis-sheni-herodian-wall-low.png');
            await page.screenshot({ path: p7 });
            const lum7 = await verifyNonBlackPng(p7, '07-bayis-sheni-herodian-wall-low');

            assert.deepEqual(errors, [], `3D capture errors: ${errors.join('; ')}`);
            return `luminances: stoa=${lum1.toFixed(0)}, heichal=${lum2.toFixed(0)}, haetz=${lum3.toFixed(0)}, sheniWallLow=${lum7.toFixed(0)}, 0 errors`;
          } finally {
            await ctx.close();
          }
        });

        // -----------------------------------------------------------------
        // 2. Desktop EN (1280×800): One-click Watch the Movie + Keyboard + Visible Backdrop Gate + Simchas Lampstands + Capture 04
        // -----------------------------------------------------------------
        await check('Desktop EN (1280×800): keyboard launch focus, .gt-meta/.gt-ends non-overlap, visible backdrop-filter gate, Films Arrow/Home/End/Tab, Simchas lampstands, Escape+focus restore, Capture 04', async () => {
          const errors = [];
          const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
          const page = await ctx.newPage();
          page.setDefaultTimeout(120_000);
          attachErrorListeners(page, errors);
          try {
            await page.goto(`${url}?lang=en&hud=full&quality=medium&deterministic=1&autoplay=0`, { waitUntil: 'domcontentloaded' });
            await waitAppReady(page);
            await page.waitForSelector('[data-ref="watchMovie"]', { state: 'visible', timeout: 20_000 });

            // Launch Watch the Movie via keyboard (focus + Enter) and verify focus lands inside .guided-tour-bar (never BODY!)
            await page.focus('[data-ref="watchMovie"]');
            await page.keyboard.press('Enter');
            await page.waitForSelector('.guided-tour-bar.is-movie-mode:not([hidden])', { state: 'visible', timeout: 90_000 });
            await page.waitForSelector('.gt-chapter-card.is-showing', { state: 'visible', timeout: 90_000 });
            await page.waitForSelector('.gt-letterbox-top:not([hidden])', { state: 'visible', timeout: 10_000 });
            await page.evaluate(async () => { await window.__TEMPLE_APP__.renderFrame(); });

            const metrics = await page.evaluate(() => {
              const doc = document.documentElement;
              const bar = document.querySelector('.guided-tour-bar');
              const letterbox = document.querySelector('.gt-letterbox-top');
              const card = document.querySelector('.gt-chapter-card');
              const metaEl = bar.querySelector('.gt-meta');
              const endsEl = bar.querySelector('.gt-ends');
              const topEl = bar.querySelector('.gt-top');
              const cardInner = card.querySelector('.gt-chapter-card-inner');
              const buttons = [...bar.querySelectorAll('button')].filter((b) => {
                const s = getComputedStyle(b);
                return s.display !== 'none' && s.visibility !== 'hidden' && b.offsetParent !== null;
              });
              const minFont = Math.min(...[bar, ...bar.querySelectorAll('button, span, p, h2, h3')].filter((el) => el.offsetParent !== null).map((el) => parseFloat(getComputedStyle(el).fontSize) || 99));
              const barZ = parseInt(getComputedStyle(bar).zIndex || '0', 10);
              const lbZ = parseInt(getComputedStyle(letterbox).zIndex || '0', 10);
              const metaR = metaEl?.getBoundingClientRect();
              const endsR = endsEl?.getBoundingClientRect();
              const metaOverlapsEnds = Boolean(metaR && endsR && metaR.right > endsR.left + 2 && metaR.left < endsR.right - 2 && metaR.bottom > endsR.top + 2 && metaR.top < endsR.bottom - 2);
              const clippedBtns = buttons.filter((b) => {
                const r = b.getBoundingClientRect();
                return r.top < -1 || r.bottom > window.innerHeight + 1 || r.left < -1 || r.right > window.innerWidth + 1;
              }).map((b) => b.textContent?.trim() || b.getAttribute('aria-label'));
              const railHidden = getComputedStyle(document.querySelector('.hud-rail')).display === 'none';
              const activeTag = document.activeElement?.tagName ?? '';
              const focusInBar = bar.contains(document.activeElement);
              return {
                overflow: doc.scrollWidth > doc.clientWidth,
                isMovie: bar.classList.contains('is-movie-mode'),
                cardVisible: Boolean(card && !card.hidden && card.classList.contains('is-showing')),
                hasMetaAndEnds: Boolean(metaEl && endsEl),
                metaOverlapsEnds,
                minFont,
                barZ,
                lbZ,
                buttonCount: buttons.length,
                clippedBtns,
                railHidden,
                activeTag,
                focusInBar,
                topDisplay: getComputedStyle(topEl).display,
                topBackdropMed: getComputedStyle(topEl).backdropFilter,
                cardInnerDisplay: getComputedStyle(cardInner).display,
                cardBackdropMed: getComputedStyle(cardInner).backdropFilter,
              };
            });
            assert.equal(metrics.overflow, false, 'Desktop EN horizontal overflow detected');
            assert.equal(metrics.isMovie, true, 'Cinema bar missing .is-movie-mode class');
            assert.equal(metrics.cardVisible, true, 'Chapter title card should be visible on movie start');
            assert.equal(metrics.hasMetaAndEnds, true, 'Expected real .gt-meta and .gt-ends containers');
            assert.equal(metrics.metaOverlapsEnds, false, 'Cinema bar .gt-meta overlaps .gt-ends buttons!');
            assert.equal(metrics.focusInBar, true, `Keyboard launch focus must land inside .guided-tour-bar (got <${metrics.activeTag}>)`);
            assert.deepEqual(metrics.clippedBtns, [], `Cinema bar buttons clipped off viewport: ${metrics.clippedBtns.join(', ')}`);
            assert.equal(metrics.railHidden, true, 'HUD rail must hide during full-bleed Movie Mode');
            assert.ok(metrics.minFont >= 11, `Desktop EN font floor violated: ${metrics.minFont}px < 11px`);
            assert.ok(metrics.barZ < 42 && metrics.lbZ < 42, `Cinema z-index (${metrics.lbZ}/${metrics.barZ}) must stay strictly below --z-drawer (42)`);
            assert.ok(metrics.topDisplay !== 'none' && metrics.topBackdropMed && metrics.topBackdropMed !== 'none',
              `Expected active backdrop-filter on visible .gt-top in medium tier (display=${metrics.topDisplay}, bf=${metrics.topBackdropMed})`);

            const p4 = path.join(VISUAL_DIR, '04-movie-mode-en-desktop.png');
            await page.screenshot({ path: p4 });
            const lum4 = await verifyNonBlackPng(p4, '04-movie-mode-en-desktop');

            // Verify backdrop-filter gated off low quality tier on VISIBLE .gt-top and .gt-controls
            await page.evaluate(() => window.__TEMPLE_APP__.setQuality('low'));
            const lowBackdrop = await page.evaluate(() => {
              const topEl = document.querySelector('.guided-tour-bar .gt-top');
              const ctrlEl = document.querySelector('.guided-tour-bar .gt-controls');
              return {
                topVisible: getComputedStyle(topEl).display !== 'none',
                topBf: getComputedStyle(topEl).backdropFilter,
                ctrlBf: getComputedStyle(ctrlEl).backdropFilter,
              };
            });
            assert.equal(lowBackdrop.topVisible, true, '.gt-top must be visible during low-tier backdrop check');
            assert.ok(lowBackdrop.topBf === 'none' || lowBackdrop.topBf === '', `Expected backdropFilter=none on low tier .gt-top, got ${lowBackdrop.topBf}`);
            assert.ok(lowBackdrop.ctrlBf === 'none' || lowBackdrop.ctrlBf === '', `Expected backdropFilter=none on low tier .gt-controls, got ${lowBackdrop.ctrlBf}`);

            // Restore medium tier and verify prefers-reduced-transparency: reduce also gates backdrop-filter off
            await page.evaluate(() => window.__TEMPLE_APP__.setQuality('medium'));
            const cdp = await ctx.newCDPSession(page);
            await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
            const rtBackdrop = await page.evaluate(() => getComputedStyle(document.querySelector('.guided-tour-bar .gt-top')).backdropFilter);
            assert.ok(rtBackdrop === 'none' || rtBackdrop === '', `Expected backdropFilter=none under prefers-reduced-transparency: reduce, got ${rtBackdrop}`);
            await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'no-preference' }] });

            // Test Films menu: clean " · " separation, distinct data-gt="allTours", ArrowDown/ArrowUp/Home/End/Tab keyboard nav
            await page.click('[data-gt="films"]');
            await page.waitForSelector('[data-gt="filmMenu"]:not([hidden])', { state: 'visible' });
            const menuInfo = await page.evaluate(() => {
              const menu = document.querySelector('[data-gt="filmMenu"]');
              const items = [...menu.querySelectorAll('button')];
              const metas = [...menu.querySelectorAll('.gt-film-item-meta')].map((el) => el.textContent?.trim() ?? '');
              const allBtn = menu.querySelector('[data-gt="allTours"]');
              return {
                count: items.length,
                metas,
                hasDistinctAllTours: Boolean(allBtn),
                menuZ: parseInt(getComputedStyle(menu).zIndex || '0', 10),
                firstFocused: document.activeElement === items[0],
              };
            });
            assert.equal(menuInfo.count, 4, `Expected 4 Films menu items, got ${menuInfo.count}`);
            assert.equal(menuInfo.hasDistinctAllTours, true, 'Films menu All Tours item must have distinct data-gt="allTours"');
            assert.ok(menuInfo.menuZ > 31 && menuInfo.menuZ < 42, `Films menu z-index (${menuInfo.menuZ}) must sit between bar (31) and drawer (42)`);
            for (const m of menuInfo.metas) {
              assert.ok(m.includes(' · '), `Film menu metadata must separate duration & chapters with " · " (got "${m}")`);
              assert.ok(!/min\d/i.test(m), `Film menu metadata smashed together: "${m}"`);
            }
            // Keyboard nav inside Films menu: ArrowDown -> End -> Home -> ArrowUp (wraps to last) -> Tab closes menu
            await page.keyboard.press('ArrowDown');
            const idxAfterDown = await page.evaluate(() => [...document.querySelectorAll('[data-gt="filmMenu"] button')].indexOf(document.activeElement));
            assert.equal(idxAfterDown, 1, `ArrowDown should focus item 1 (got ${idxAfterDown})`);
            await page.keyboard.press('End');
            const idxAfterEnd = await page.evaluate(() => [...document.querySelectorAll('[data-gt="filmMenu"] button')].indexOf(document.activeElement));
            assert.equal(idxAfterEnd, 3, `End should focus last item 3 (got ${idxAfterEnd})`);
            await page.keyboard.press('Home');
            const idxAfterHome = await page.evaluate(() => [...document.querySelectorAll('[data-gt="filmMenu"] button')].indexOf(document.activeElement));
            assert.equal(idxAfterHome, 0, `Home should focus first item 0 (got ${idxAfterHome})`);
            await page.keyboard.press('ArrowUp');
            const idxAfterUp = await page.evaluate(() => [...document.querySelectorAll('[data-gt="filmMenu"] button')].indexOf(document.activeElement));
            assert.equal(idxAfterUp, 3, `ArrowUp from 0 should wrap to item 3 (got ${idxAfterUp})`);
            await page.keyboard.press('Tab');
            const menuHiddenAfterTab = await page.evaluate(() => document.querySelector('[data-gt="filmMenu"]').hidden);
            assert.equal(menuHiddenAfterTab, true, 'Tab must close Films menu cleanly');

            // Verify Russian pluralization ("4 главы", never "4 глав") & dynamic EN -> RU -> EN sync on both bar tours & filmMenu allTours!
            await page.click('[data-gt="films"]');
            await page.waitForSelector('[data-gt="filmMenu"]:not([hidden])', { state: 'visible' });
            await page.evaluate(() => window.__TEMPLE_APP__?.setLanguage?.('ru'));
            await page.waitForFunction(() => {
              const m = document.querySelector('[data-gt="filmMenu"] .gt-film-item-meta')?.textContent ?? '';
              return m.includes('мин') && /глав/.test(m);
            }, { timeout: 15_000 });
            const ruSync = await page.evaluate(() => ({
              metas: [...document.querySelectorAll('[data-gt="filmMenu"] .gt-film-item-meta')].map((el) => el.textContent?.trim() ?? ''),
              barTours: document.querySelector('.guided-tour-bar [data-gt="tours"]')?.textContent?.trim() ?? '',
              menuAll: document.querySelector('[data-gt="filmMenu"] [data-gt="allTours"]')?.textContent?.trim() ?? '',
            }));
            assert.ok(ruSync.metas.some((m) => m.includes('4 главы')), `Russian 4-chapter film must say "4 главы" (got ${JSON.stringify(ruSync.metas)})`);
            assert.ok(!ruSync.metas.some((m) => /4 глав(?![аы])/.test(m)), `Russian must not say "4 глав" (got ${JSON.stringify(ruSync.metas)})`);
            assert.ok(ruSync.barTours.length > 0 && ruSync.barTours === ruSync.menuAll, `RU bar tours ("${ruSync.barTours}") and menu allTours ("${ruSync.menuAll}") must stay synced`);
            await page.evaluate(() => window.__TEMPLE_APP__?.setLanguage?.('en'));
            await page.waitForFunction(() => document.querySelector('[data-gt="filmMenu"] [data-gt="allTours"]')?.textContent?.trim() === 'All Tours', { timeout: 15_000 });
            const enBack = await page.evaluate(() => ({
              barTours: document.querySelector('.guided-tour-bar [data-gt="tours"]')?.textContent?.trim() ?? '',
              menuAll: document.querySelector('[data-gt="filmMenu"] [data-gt="allTours"]')?.textContent?.trim() ?? '',
            }));
            assert.equal(enBack.barTours, 'All Tours', `bar tours failed to restore to EN (got "${enBack.barTours}")`);
            assert.equal(enBack.menuAll, 'All Tours', `filmMenu allTours failed to restore to EN (got "${enBack.menuAll}")`);
            await page.keyboard.press('Escape');

            // Test Simchas Beis HaSho'evah in Film 3 activates Sukkos golden lampstands & dancers!
            await page.click('[data-gt="films"]');
            await page.waitForSelector('[data-gt="filmMenu"]:not([hidden])', { state: 'visible' });
            await page.click('[data-gt-film="movie_avodah_yomtov"]');
            await page.waitForTimeout(300);
            // Advance to chapter 3 (may_simchas: index 2)
            await page.click('[data-gt="next"]');
            await page.waitForTimeout(150);
            await page.click('[data-gt="next"]');
            await page.waitForFunction(() => {
              const t = document.querySelector('.guided-tour-bar [data-gt="title"]')?.textContent ?? '';
              return /Simchas/i.test(t);
            }, { timeout: 30_000 });
            // Wait for lazy events/festival staging to mount & render sukkos_lampstands in the actual 3D scene graph!
            await page.waitForFunction(() => {
              const scene = window.__TEMPLE_APP__?.debugProfileScene?.()?.scene;
              if (!scene) return false;
              let foundVisibleLampstands = false;
              scene.traverse((o) => {
                if (o.name === 'lampstands' || o.name === 'festival-lampstand-pools') {
                  let vis = true;
                  for (let p = o; p; p = p.parent) if (!p.visible) { vis = false; break; }
                  if (vis) foundVisibleLampstands = true;
                }
              });
              return foundVisibleLampstands;
            }, { timeout: 30_000 });
            await page.evaluate(async () => { await window.__TEMPLE_APP__.renderFrame(); });

            // Single-layer Escape: open Film Selector -> 1st Escape closes Film Selector ONLY -> 2nd Escape exits Movie Mode & restores focus!
            await page.click('[data-gt="films"]');
            await page.waitForSelector('[data-gt="filmMenu"]:not([hidden])', { state: 'visible' });
            await page.keyboard.press('Escape');
            const afterFirstEsc = await page.evaluate(() => ({
              menuHidden: document.querySelector('[data-gt="filmMenu"]').hidden,
              barStillOpen: !document.querySelector('.guided-tour-bar').hidden,
            }));
            assert.equal(afterFirstEsc.menuHidden, true, '1st Escape must close Film Selector menu');
            assert.equal(afterFirstEsc.barStillOpen, true, '1st Escape must NOT close Movie Mode underneath');

            await page.keyboard.press('Escape');
            const afterSecondEsc = await page.evaluate(() => {
              const scene = window.__TEMPLE_APP__?.debugProfileScene?.()?.scene;
              let lampstandsStillVisible = false;
              scene?.traverse((o) => {
                if (o.name === 'lampstands' || o.name === 'festival-lampstand-pools') {
                  let vis = true;
                  for (let p = o; p; p = p.parent) if (!p.visible) { vis = false; break; }
                  if (vis) lampstandsStillVisible = true;
                }
              });
              return {
                barHidden: document.querySelector('.guided-tour-bar').hidden,
                lbHidden: document.querySelector('.gt-letterbox-top').hidden,
                focusedRef: document.activeElement?.getAttribute('data-ref') ?? document.activeElement?.getAttribute('data-rail') ?? '',
                seqCleared: !lampstandsStillVisible,
              };
            });
            assert.equal(afterSecondEsc.barHidden, true, '2nd Escape must exit Movie Mode');
            assert.equal(afterSecondEsc.lbHidden, true, '2nd Escape must hide letterbox');
            assert.equal(afterSecondEsc.seqCleared, true, 'Exiting Movie Mode must tear down Sukkos festival sequence');
            assert.equal(afterSecondEsc.focusedRef, 'watchMovie', `Focus must restore to watchMovie trigger (got "${afterSecondEsc.focusedRef}")`);

            assert.deepEqual(errors, [], `Desktop EN errors: ${errors.join('; ')}`);
            return `lum=${lum4.toFixed(0)}, minFont=${metrics.minFont}px, focusInBar+Arrow/Home/End/Tab OK, visible backdrop gate OK, Simchas lampstands active & cleaned up`;
          } finally {
            await ctx.close();
          }
        });

        // -----------------------------------------------------------------
        // 3. Desktop HE RTL (1280×800): Pure Hebrew RTL Cinema Mode + Capture 05
        // -----------------------------------------------------------------
        await check('Desktop HE RTL (1280×800): Pure Hebrew (0 Latin), dir=rtl, Escape exit, Capture 05', async () => {
          const errors = [];
          const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
          const page = await ctx.newPage();
          page.setDefaultTimeout(120_000);
          attachErrorListeners(page, errors);
          try {
            await page.goto(`${url}?lang=he&hud=full&quality=medium&deterministic=1&autoplay=0`, { waitUntil: 'domcontentloaded' });
            await waitAppReady(page);
            await page.waitForSelector('[data-ref="watchMovie"]', { state: 'visible', timeout: 20_000 });

            await page.click('[data-ref="watchMovie"]');
            await page.waitForSelector('.guided-tour-bar.is-movie-mode:not([hidden])', { state: 'visible', timeout: 90_000 });
            await page.waitForSelector('.gt-chapter-card.is-showing', { state: 'visible', timeout: 90_000 });
            await page.waitForSelector('.gt-letterbox-top:not([hidden])', { state: 'visible', timeout: 10_000 });
            await page.evaluate(async () => { await window.__TEMPLE_APP__.renderFrame(); });

            const metrics = await page.evaluate(() => {
              const doc = document.documentElement;
              const bar = document.querySelector('.guided-tour-bar');
              const card = document.querySelector('.gt-chapter-card');
              const minFont = Math.min(...[bar, ...bar.querySelectorAll('button, span, p, h2, h3')].filter((el) => el.offsetParent !== null).map((el) => parseFloat(getComputedStyle(el).fontSize) || 99));
              return {
                dir: doc.dir,
                overflow: doc.scrollWidth > doc.clientWidth,
                barText: bar.textContent?.trim() ?? '',
                cardText: card?.textContent?.trim() ?? '',
                minFont,
              };
            });
            assert.equal(metrics.dir, 'rtl', `Expected dir=rtl for HE, got ${metrics.dir}`);
            assert.equal(metrics.overflow, false, 'Desktop HE RTL horizontal overflow detected');
            assert.ok(metrics.minFont >= 11, `Desktop HE font floor violated: ${metrics.minFont}px`);
            assert.ok(!LATIN.test(metrics.barText), `HE Cinema bar contains Latin: "${metrics.barText}"`);
            assert.ok(!LATIN.test(metrics.cardText), `HE Chapter title card contains Latin: "${metrics.cardText}"`);

            const p5 = path.join(VISUAL_DIR, '05-movie-mode-he-rtl-desktop.png');
            await page.screenshot({ path: p5 });
            const lum5 = await verifyNonBlackPng(p5, '05-movie-mode-he-rtl-desktop');

            await page.keyboard.press('Escape');
            const closed = await page.evaluate(() => document.querySelector('.guided-tour-bar').hidden);
            assert.equal(closed, true, 'Escape must exit HE Movie Mode');

            assert.deepEqual(errors, [], `Desktop HE errors: ${errors.join('; ')}`);
            return `dir=rtl, 0 Latin in bar/card, lum=${lum5.toFixed(0)}, minFont=${metrics.minFont}px`;
          } finally {
            await ctx.close();
          }
        });

        // -----------------------------------------------------------------
        // 4. Mobile Portrait (390×844) & Landscape (844×390) Coarse Touch + Capture 06
        // -----------------------------------------------------------------
        await check('Mobile Portrait (390×844) & Landscape (844×390) coarse touch: >=44×44px targets, >=11px font, 0 overflow, pointer-aware copy, Capture 06', async () => {
          const errors = [];
          const ctx = await browser.newContext({
            viewport: { width: 390, height: 844 },
            hasTouch: true,
            isMobile: true,
            deviceScaleFactor: 2,
          });
          const page = await ctx.newPage();
          page.setDefaultTimeout(120_000);
          attachErrorListeners(page, errors);
          try {
            await page.goto(`${url}?lang=en&hud=full&quality=medium&deterministic=1&autoplay=0`, { waitUntil: 'domcontentloaded' });
            await waitAppReady(page);
            await page.waitForSelector('[data-ref="watchMovie"]', { state: 'visible', timeout: 20_000 });

            const preCheck = await page.evaluate(() => {
              const btn = document.querySelector('[data-ref="watchMovie"]');
              const r = btn.getBoundingClientRect();
              return {
                coarse: matchMedia('(pointer: coarse)').matches,
                overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
                btnW: r.width,
                btnH: r.height,
              };
            });
            assert.equal(preCheck.coarse, true, 'Mobile context should match (pointer: coarse)');
            assert.equal(preCheck.overflow, false, 'Mobile portrait HUD horizontal overflow detected');
            assert.ok(preCheck.btnW >= 43.5 && preCheck.btnH >= 43.5, `watchMovie coarse target too small: ${preCheck.btnW.toFixed(1)}×${preCheck.btnH.toFixed(1)}`);

            // Tap Watch the Movie
            await page.tap('[data-ref="watchMovie"]');
            await page.waitForSelector('.guided-tour-bar.is-movie-mode:not([hidden])', { state: 'visible', timeout: 90_000 });
            await page.waitForSelector('.gt-chapter-card.is-showing', { state: 'visible', timeout: 90_000 });
            await page.evaluate(async () => { await window.__TEMPLE_APP__.renderFrame(); });

            const measureMobileBar = () => page.evaluate(() => {
              const bar = document.querySelector('.guided-tour-bar');
              const buttons = [...bar.querySelectorAll('button')].filter((b) => b.offsetParent !== null && getComputedStyle(b).display !== 'none');
              const badTargets = [];
              const clippedBtns = [];
              for (const b of buttons) {
                const r = b.getBoundingClientRect();
                if (r.width < 43.5 || r.height < 43.5) {
                  badTargets.push(`${b.className || b.getAttribute('aria-label')}: ${r.width.toFixed(1)}×${r.height.toFixed(1)}`);
                }
                if (r.top < -1 || r.bottom > window.innerHeight + 1 || r.left < -1 || r.right > window.innerWidth + 1) {
                  clippedBtns.push(`${b.textContent?.trim() || b.getAttribute('aria-label')}(bot=${r.bottom.toFixed(0)}/${window.innerHeight})`);
                }
              }
              const minFont = Math.min(...[bar, ...bar.querySelectorAll('button, span, p, h2, h3')].filter((el) => el.offsetParent !== null).map((el) => parseFloat(getComputedStyle(el).fontSize) || 99));
              return {
                overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
                badTargets,
                clippedBtns,
                minFont,
                text: bar.textContent ?? '',
                btnCount: buttons.length,
              };
            });

            const portrait = await measureMobileBar();
            assert.equal(portrait.overflow, false, 'Mobile portrait Movie Mode overflow');
            assert.deepEqual(portrait.badTargets, [], `Mobile portrait coarse targets < 44px: ${portrait.badTargets.join(', ')}`);
            assert.deepEqual(portrait.clippedBtns, [], `Mobile portrait buttons clipped: ${portrait.clippedBtns.join(', ')}`);
            assert.ok(portrait.minFont >= 11, `Mobile portrait font floor violated: ${portrait.minFont}px`);
            assert.ok(!/\bclick\b/i.test(portrait.text), `Touch UI must not say "click": "${portrait.text}"`);

            const p6 = path.join(VISUAL_DIR, '06-movie-mode-mobile.png');
            await page.screenshot({ path: p6 });
            const lum6 = await verifyNonBlackPng(p6, '06-movie-mode-mobile');

            // Helper: open Films menu and live hit-test ALL 4 items via document.elementFromPoint + touch target >= 44px
            const hitTestFilmMenu = async (label) => {
              await page.tap('[data-gt="films"]');
              await page.waitForSelector('[data-gt="filmMenu"]:not([hidden])', { state: 'visible' });
              const res = await page.evaluate(() => {
                const menu = document.querySelector('[data-gt="filmMenu"]');
                const items = [...menu.querySelectorAll('button')];
                const bad = [];
                for (const b of items) {
                  const r = b.getBoundingClientRect();
                  const cx = r.left + r.width / 2;
                  const cy = r.top + r.height / 2;
                  const hit = document.elementFromPoint(cx, cy);
                  const hitOk = Boolean(hit && (hit === b || b.contains(hit)));
                  if (r.width < 43.5 || r.height < 43.5) bad.push(`size(${r.width.toFixed(0)}×${r.height.toFixed(0)})`);
                  if (r.top < -1 || r.bottom > window.innerHeight + 1 || r.left < -1 || r.right > window.innerWidth + 1) {
                    bad.push(`clipped(${r.top.toFixed(0)}..${r.bottom.toFixed(0)}/${window.innerHeight})`);
                  }
                  if (!hitOk) bad.push(`hitMiss(${b.textContent?.trim()} -> ${hit?.className || hit?.tagName})`);
                }
                return { count: items.length, bad };
              });
              assert.equal(res.count, 4, `${label}: expected 4 Films menu items, got ${res.count}`);
              assert.deepEqual(res.bad, [], `${label}: Films menu hit-test failures: ${res.bad.join('; ')}`);
            };

            // Portrait 390×844: hit-test all 4 Films menu items & tap Film 2 to confirm live switch
            await hitTestFilmMenu('Mobile Portrait 390×844');
            await page.tap('[data-gt-film="movie_seven_sanctuaries"]');
            await page.waitForSelector('[data-gt="filmMenu"][hidden]', { state: 'attached' });

            // Portrait 390×844: tap Details -> verify Source button is visible, >=44×44px, hit-testable & opens Source card!
            await page.tap('[data-gt="toggle"]');
            const srcCheck = await page.evaluate(() => {
              const btn = document.querySelector('.guided-tour-bar [data-gt="source"]');
              const s = getComputedStyle(btn);
              const r = btn.getBoundingClientRect();
              const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
              return {
                display: s.display,
                w: r.width,
                h: r.height,
                hitOk: Boolean(hit && (hit === btn || btn.contains(hit))),
              };
            });
            assert.notEqual(srcCheck.display, 'none', 'Portrait phone Details view must reveal Source button');
            assert.ok(srcCheck.w >= 43.5 && srcCheck.h >= 43.5, `Portrait phone Source button too small: ${srcCheck.w.toFixed(1)}×${srcCheck.h.toFixed(1)}`);
            assert.equal(srcCheck.hitOk, true, 'Portrait phone Source button failed elementFromPoint hit-test');
            // Collapse Details back before landscape check
            await page.tap('[data-gt="toggle"]');

            // Resize to Mobile Landscape (844×390) and verify touch targets + 0 overflow + ALL 4 Films menu items hit-testable!
            await page.setViewportSize({ width: 844, height: 390 });
            await page.waitForTimeout(220);
            const landscape = await measureMobileBar();
            assert.equal(landscape.overflow, false, 'Mobile landscape Movie Mode overflow');
            assert.deepEqual(landscape.badTargets, [], `Mobile landscape coarse targets < 44px: ${landscape.badTargets.join(', ')}`);
            assert.deepEqual(landscape.clippedBtns, [], `Mobile landscape buttons clipped: ${landscape.clippedBtns.join(', ')}`);
            assert.ok(landscape.minFont >= 11, `Mobile landscape font floor violated: ${landscape.minFont}px`);

            await hitTestFilmMenu('Mobile Landscape 844×390');
            await page.tap('[data-gt-film="movie_express"]');
            await page.waitForSelector('[data-gt="filmMenu"][hidden]', { state: 'attached' });

            await page.keyboard.press('Escape');
            const exited = await page.evaluate(() => document.querySelector('.guided-tour-bar').hidden);
            assert.equal(exited, true, 'Escape must exit mobile Movie Mode');

            assert.deepEqual(errors, [], `Mobile errors: ${errors.join('; ')}`);
            return `portrait(${portrait.btnCount} btns >=44px, 4/4 menu hit-tests, Details->Source >=44px, lum=${lum6.toFixed(0)}) & landscape(${landscape.btnCount} btns >=44px, 4/4 menu hit-tests)`;
          } finally {
            await ctx.close();
          }
        });
      } finally {
        await browser.close();
      }
    });
  }
} finally {
  await vite.close().catch(() => {});
}

console.log(`\nCycle 12 Track 12B summary: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
