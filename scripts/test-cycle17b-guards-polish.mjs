#!/usr/bin/env node
/**
 * Cycle 17 Track 17B — Adversarial Verification Suite & Visual Capture:
 *   1. Mishkan & Shiloh Sheyarei HaDam / altar-base blood pours clear the Karkov ledge & staves
 *      (0 triangle-pair crossings across both R' Yehudah 3-amah & R' Yose/Rashi 10-amah Mizbeach shittos).
 *   2. SW Yesod blood pool seats flush (<= 2 mm gap, 0 buried / 0 floating over recessed Shitin holes)
 *      across bayis_sheni, bayis_sheni_ezra, bayis_rishon, and bayis_shlishi, with flush SW rivulet.
 *   3. Single-source RISHON_STOREHOUSES (P3): jerusalemCity.ts imports from flythrough.ts with 0 duplicate coords.
 *   4. Blood shittah toggle leaves 0 geometry delta in live Chromium + ultra_low distance LODs in templeArchitecture.ts.
 *   5. bayis_sheni chambers (sheni-gate-tevilah walkable + door synced) & (-164, 129) outside-wall ground exact.
 *   6. Live headless Chromium visual captures in .task/track17b-visual/ (0 console/page/shader errors):
 *        - 01-mishkan-karkov-blood-clear.png
 *        - 02-yesod-blood-pool-flush.png
 *
 * Usage:
 *   node scripts/test-cycle17b-guards-polish.mjs [--skip-browser] [--capture-dir .task/track17b-visual]
 */
import assert from 'node:assert/strict';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { mkdir, realpath } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { homedir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import * as THREE from 'three';
import { createServer } from 'vite';

const ROOT = resolve(import.meta.dirname, '..');
const AMAH = 0.48;
const { values: args } = parseArgs({
  options: {
    'skip-browser': { type: 'boolean', default: false },
    'capture-dir': { type: 'string', default: '' },
  },
});

let passed = 0;
let failed = 0;
const check = async (name, fn) => {
  const t0 = performance.now();
  try {
    const note = await fn();
    passed++;
    console.log(`  PASS  ${name}${note ? ` — ${note}` : ''} (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
  } catch (error) {
    failed++;
    console.error(`  FAIL  ${name}\n        ${String(error?.stack ?? error).split('\n').slice(0, 8).join('\n        ')}`);
  }
};

// ---------------------------------------------------------------------------
// Headless DOM stubs for Three.js builders in Node SSR
// ---------------------------------------------------------------------------
const pen = new Proxy({}, {
  get: (own, key) => own[key] ?? (key === 'getImageData' || key === 'createImageData'
    ? (...sz) => ({ width: sz.at(-2), height: sz.at(-1), data: new Uint8ClampedArray(4 * sz.at(-1) * sz.at(-2)) })
    : key === 'measureText' ? () => ({ width: 8 }) : () => pen),
  set: (own, key, val) => { own[key] = val; return true; },
});
globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };
const origWarn = console.warn;
console.warn = (...w) => {
  if (!/did not load|parameter 'map' has value of undefined|aerial/i.test(String(w[0]))) origWarn(...w);
};

const vite = await createServer({
  root: ROOT,
  configFile: false,
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
  plugins: [{
    name: 'peek-variants',
    transform(code, id) {
      if (id.endsWith('/src/builders/shittahVisuals.ts')) return `${code}\nexport { VARIANT_VISIBILITY as __variants };`;
      return undefined;
    },
  }],
});
const load = (p) => vite.ssrLoadModule(`/src/${p}.ts`);

const isVisibleChain = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

function collectWorldTris(root, filterBox, skipShadow = true) {
  const out = [];
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const tb = new THREE.Box3();
  const mat4 = new THREE.Matrix4();
  root.updateMatrixWorld(true);
  root.traverse((m) => {
    if (!m.isMesh || !isVisibleChain(m) || !m.geometry?.attributes?.position) return;
    if (skipShadow && (/shadow/.test(m.material?.name || '') || m.userData?.shadowOnly)) return;
    m.geometry.boundingBox ?? m.geometry.computeBoundingBox();
    const instances = m.isInstancedMesh ? m.count : 1;
    const pos = m.geometry.attributes.position;
    const idx = m.geometry.index;
    const drawEnd = Math.min(idx ? idx.count : pos.count, m.geometry.drawRange.start + m.geometry.drawRange.count);
    for (let k = 0; k < instances; k++) {
      if (m.isInstancedMesh) { m.getMatrixAt(k, mat4); mat4.premultiply(m.matrixWorld); } else mat4.copy(m.matrixWorld);
      if (filterBox && !tb.copy(m.geometry.boundingBox).applyMatrix4(mat4).intersectsBox(filterBox)) continue;
      for (let i = m.geometry.drawRange.start; i < drawEnd; i += 3) {
        for (let j = 0; j < 3; j++) p[j].fromBufferAttribute(pos, idx ? idx.getX(i + j) : i + j).applyMatrix4(mat4);
        if (filterBox && !tb.setFromPoints(p).intersectsBox(filterBox)) continue;
        out.push(p[0].x, p[0].y, p[0].z, p[1].x, p[1].y, p[1].z, p[2].x, p[2].y, p[2].z);
      }
    }
  });
  return out;
}

function segPiercesTri(a, p, q, b, j) {
  const e1 = [b[j + 3] - b[j], b[j + 4] - b[j + 1], b[j + 5] - b[j + 2]];
  const e2 = [b[j + 6] - b[j], b[j + 7] - b[j + 1], b[j + 8] - b[j + 2]];
  const d = [a[q] - a[p], a[q + 1] - a[p + 1], a[q + 2] - a[p + 2]];
  const s = [a[p] - b[j], a[p + 1] - b[j + 1], a[p + 2] - b[j + 2]];
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const h = cross(d, e2);
  const det = dot(e1, h);
  if (Math.abs(det) < 1e-18) return false;
  const u = dot(s, h) / det;
  const w = cross(s, e1);
  const v = dot(d, w) / det;
  const t = dot(e2, w) / det;
  return u >= 0 && v >= 0 && u + v <= 1 && t >= 0 && t <= 1;
}

function countTriangleCrossings(listA, listB) {
  if (listA.length > 0 && typeof listA[0] !== 'number') throw new Error('countTriangleCrossings expects flat numeric coordinates for listA');
  if (listB.length > 0 && typeof listB[0] !== 'number') throw new Error('countTriangleCrossings expects flat numeric coordinates for listB');
  let count = 0;
  for (let i = 0; i < listA.length; i += 9) {
    const aMin = [Math.min(listA[i], listA[i + 3], listA[i + 6]), Math.min(listA[i + 1], listA[i + 4], listA[i + 7]), Math.min(listA[i + 2], listA[i + 5], listA[i + 8])];
    const aMax = [Math.max(listA[i], listA[i + 3], listA[i + 6]), Math.max(listA[i + 1], listA[i + 4], listA[i + 7]), Math.max(listA[i + 2], listA[i + 5], listA[i + 8])];
    for (let j = 0; j < listB.length; j += 9) {
      if (Math.max(listB[j], listB[j + 3], listB[j + 6]) < aMin[0] || Math.min(listB[j], listB[j + 3], listB[j + 6]) > aMax[0]) continue;
      if (Math.max(listB[j + 1], listB[j + 4], listB[j + 7]) < aMin[1] || Math.min(listB[j + 1], listB[j + 4], listB[j + 7]) > aMax[1]) continue;
      if (Math.max(listB[j + 2], listB[j + 5], listB[j + 8]) < aMin[2] || Math.min(listB[j + 2], listB[j + 5], listB[j + 8]) > aMax[2]) continue;
      let hit = false;
      for (let e = 0; e < 3 && !hit; e++) {
        const p = e * 3;
        const q = ((e + 1) % 3) * 3;
        hit = segPiercesTri(listA, i + p, i + q, listB, j) || segPiercesTri(listB, j + p, j + q, listA, i);
      }
      if (hit) count++;
    }
  }
  return count;
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm',
};

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    for (const candidate of [process.env.PLAYWRIGHT_MODULE, join(homedir(), '.local/share/mise/installs/npm-playwright/latest/node_modules/playwright/index.mjs')]) {
      if (candidate && existsSync(candidate)) return import(pathToFileURL(await realpath(candidate)).href);
    }
    throw new Error('Playwright not found', { cause: error });
  }
}

try {
  console.log('=== Cycle 17 Track 17B: Guards Sweep, Korbanos Altar-Base Blood & Single-Source RISHON_STOREHOUSES ===');

  const { createMaterialLibrary } = await load('materials/textures');
  const { buildTempleArchitecture } = await load('builders/templeArchitecture');
  const { buildSacredVessels } = await load('builders/sacredVessels');
  const { buildTempleEras } = await load('builders/templeEras');
  const { buildKorbanosStage } = await load('builders/korbanosStage');
  const { DEFAULT_SHITTAH } = await load('data/shittahDefaults');
  const { DEFAULT_SEQUENCE_STATE, getSequenceForEra } = await load('data/sequences');
  const { ERA_LAYOUT } = await load('data/eraLayout');
  const { __variants: variants } = await load('builders/shittahVisuals');

  const lib = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
  const arch = buildTempleArchitecture(lib);
  const vessels = buildSacredVessels(lib);
  const third = new THREE.Group().add(arch.group, vessels.group);
  const eras = buildTempleEras(lib, [third], { persistentGeometryCache: false });
  const stage = buildKorbanosStage(lib, null);

  // -------------------------------------------------------------------------
  // 1. Mishkan & Shiloh Karkov/stave/ring clearance across both Mizbeach shittos (H1 + H2)
  // -------------------------------------------------------------------------
  await check('1. Mishkan & Shiloh pours, streams & splashes clear Karkov ledge, staves & rings (0 crossings across both 3a & 10a heights)', () => {
    // Positive-control check: prove countTriangleCrossings detects real piercing triangles (never silently returns 0).
    assert.ok(
      countTriangleCrossings([0, 0, 0, 1, 0, 0, 0, 1, 0], [0.2, 0.2, -1, 0.2, 0.2, 1, 0.8, 0.2, 0]) > 0,
      'positive control failed: countTriangleCrossings missed synthetic piercing triangle pair',
    );
    let checkedMeshes = 0;
    let totalObstacleTris = 0;
    const heightsByEra = {};
    for (const era of ['mishkan', 'shiloh']) {
      heightsByEra[era] = {};
      for (const altarHeight of ['r_yehudah_3', 'r_yose_10']) {
        const reading = { ...DEFAULT_SHITTAH, mishkanAltarHeight: altarHeight };
        eras.setEra(era);
        eras.applyShittah(reading);
        eras.group.traverse((o) => { if (Object.hasOwn(variants, o.name)) o.visible = variants[o.name](reading); });
        eras.group.updateMatrixWorld(true);

        // Verify the real mishkanAltarHeight shittah genuinely swaps 3-amah vs 10-amah altars in the active era.
        const altarTag = altarHeight === 'r_yose_10' ? 'mishkan-altar-10' : 'mishkan-altar-3';
        let altarNode = null;
        eras.group.traverse((o) => { if (o.name === altarTag && isVisibleChain(o)) altarNode = o; });
        assert.ok(altarNode, `${era}/${altarHeight}: expected visible ${altarTag}`);
        const altarMaxY = new THREE.Box3().setFromObject(altarNode).max.y;
        heightsByEra[era][altarHeight] = altarMaxY;

        for (const [seqId, stId, times] of [
          ['korban_olah', 'olah_2_zerikah', [0, 0.55, 1.3]],
          ['korban_chatas', 'chatas_2_karnos', [0, 0.55, 1.3]],
          ['korban_chatas_pnimis', 'pnimis_3_burning', [0, 0.55, 1.3]],
          ['korban_bechor_maaser', 'bechor_2_pouring_eating', [0, 0.55, 1.3]],
          ['korban_olas_haof', 'olas_haof_1_melikah', [0, 0.15, 0.34]],
          ['korban_chatas_haof', 'chatas_haof_1_melikah', [0, 0.15, 0.34]],
        ]) {
          const seq = getSequenceForEra(seqId, era);
          const idx = seq.stages.findIndex((s) => s.id === stId);
          assert.ok(idx >= 0, `${era}/${seqId} missing stage ${stId}`);
          stage.apply({ ...DEFAULT_SEQUENCE_STATE, ...seq.stages[idx].sceneState, active: true, sequenceId: seqId, stageIndex: idx, realism: 'realistic' }, era, 'realistic');
          for (const t of times) {
            stage.update(t);
            stage.group.updateMatrixWorld(true);
            const bloodMeshes = [];
            stage.group.traverse((o) => {
              if (!o.isMesh || !isVisibleChain(o)) return;
              if (/:blood-(pour|stream|splash)$/.test(o.name)) bloodMeshes.push(o);
            });
            assert.ok(bloodMeshes.length >= 1, `${era}/${stId} has no blood pour/stream/splash mesh`);
            for (const bm of bloodMeshes) {
              const box = new THREE.Box3().setFromObject(bm).expandByScalar(0.05);
              // Isolate strictly the Karkov walkway ledge, bronze carrying staves, end caps, mounting rings & bracket plates
              // (all strictly outside the 2.5-amah altar body wall at max(|dx|,|dz|) > 2.51 * 0.48, excluding Machbar net/corner posts
              // and earth ramp below the hardware band) so intended corner-post Zerikah impacts never false-positive while all
              // Karkov/stave/ring/bracket crossings are caught with exact flattened coordinates.
              const obstacleBox = box.clone();
              const hwMinY = (altarHeight === 'r_yose_10' ? 5.10 : 0.96) * 0.48;
              const hwMaxY = (altarHeight === 'r_yose_10' ? 6.12 : 1.66) * 0.48;
              obstacleBox.min.y = Math.max(obstacleBox.min.y, hwMinY);
              obstacleBox.max.y = Math.min(obstacleBox.max.y, hwMaxY);
              const axM = ERA_LAYOUT[era].altar[0] * 0.48;
              const azM = ERA_LAYOUT[era].altar[2] * 0.48;
              assert.ok(Number.isFinite(axM) && Number.isFinite(azM), `${era}: invalid altar center`);
              const bodyHalfM = 2.51 * 0.48;
              const obstacleTris = [];
              const triA = new THREE.Vector3(), triB = new THREE.Vector3(), triC = new THREE.Vector3(), m4 = new THREE.Matrix4();
              altarNode.traverse((o) => {
                if (!o.isMesh || !isVisibleChain(o) || /shadow/.test(o.material?.name || '')) return;
                for (let c = o; c; c = c.parent) if (/^mishkan-michbar-|^machbar/.test(c.name)) return;
                const g = o.geometry;
                if (!g?.attributes?.position) return;
                const pos = g.attributes.position;
                const idxAttr = g.index;
                const count = o.isInstancedMesh ? o.count : 1;
                for (let inst = 0; inst < count; inst++) {
                  if (o.isInstancedMesh) { o.getMatrixAt(inst, m4); m4.premultiply(o.matrixWorld); } else m4.copy(o.matrixWorld);
                  const n = idxAttr ? idxAttr.count : pos.count;
                  for (let i = 0; i < n; i += 3) {
                    const i0 = idxAttr ? idxAttr.getX(i) : i;
                    const i1 = idxAttr ? idxAttr.getX(i + 1) : i + 1;
                    const i2 = idxAttr ? idxAttr.getX(i + 2) : i + 2;
                    triA.fromBufferAttribute(pos, i0).applyMatrix4(m4);
                    triB.fromBufferAttribute(pos, i1).applyMatrix4(m4);
                    triC.fromBufferAttribute(pos, i2).applyMatrix4(m4);
                    const avgX = (triA.x + triB.x + triC.x) / 3;
                    const avgZ = (triA.z + triB.z + triC.z) / 3;
                    if (Math.max(Math.abs(avgX - axM), Math.abs(avgZ - azM)) <= bodyHalfM) continue;
                    // Exclude the south earthen/fieldstone ramp (|x - axM| <= 2.4 amos, z > 2.51 amos).
                    if ((avgZ - azM) > bodyHalfM && Math.abs(avgX - axM) < 2.45 * 0.48) continue;
                    const minX = Math.min(triA.x, triB.x, triC.x), maxX = Math.max(triA.x, triB.x, triC.x);
                    const minY = Math.min(triA.y, triB.y, triC.y), maxY = Math.max(triA.y, triB.y, triC.y);
                    const minZ = Math.min(triA.z, triB.z, triC.z), maxZ = Math.max(triA.z, triB.z, triC.z);
                    if (maxX < obstacleBox.min.x || minX > obstacleBox.max.x || maxY < obstacleBox.min.y || minY > obstacleBox.max.y || maxZ < obstacleBox.min.z || minZ > obstacleBox.max.z) continue;
                    obstacleTris.push(triA.x, triA.y, triA.z, triB.x, triB.y, triB.z, triC.x, triC.y, triC.z);
                  }
                }
              });
              totalObstacleTris += obstacleTris.length / 9;
              const bloodTris = collectWorldTris(bm, null);
              const hits = countTriangleCrossings(bloodTris, obstacleTris);
              assert.equal(hits, 0, `${era}/${altarHeight}/${stId}/${bm.name} at t=${t}s pierced Karkov/stave/ring (${hits} crossings)`);
              checkedMeshes++;
            }
          }
        }
      }
      assert.ok(heightsByEra[era].r_yose_10 - heightsByEra[era].r_yehudah_3 > 2.5,
        `${era}: expected r_yose_10 (${heightsByEra[era].r_yose_10.toFixed(2)}m) > r_yehudah_3 (${heightsByEra[era].r_yehudah_3.toFixed(2)}m) by >2.5m`);
    }
    assert.ok(totalObstacleTris > 0, 'expected non-zero Karkov/stave/ring obstacle triangles to be tested');
    return `${checkedMeshes} blood mesh checks (${totalObstacleTris} obstacle tris tested across 2 eras × 3a/10a heights [${heightsByEra.mishkan.r_yehudah_3.toFixed(2)}m vs ${heightsByEra.mishkan.r_yose_10.toFixed(2)}m] × 6 rites), 0 crossings`;
  });

  // -------------------------------------------------------------------------
  // 2. SW Yesod blood pool & contoured Shitin rivulet (M1: 0 buried vertices across 9 era×amah configs)
  // -------------------------------------------------------------------------
  await check('2. SW Yesod blood pool flush (<= 2 mm) & contoured Shitin rivulet (0 buried plate verts, reaches holes across 3 Amah scales)', () => {
    const notes = [];
    const ray = new THREE.Raycaster();
    const v = new THREE.Vector3();
    for (const era of ['bayis_shlishi', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_rishon']) {
      eras.setEra(era);
      eras.applyShittah(DEFAULT_SHITTAH);
      const root = era === 'bayis_shlishi' ? third : eras.group;
      const amahScales = era === 'bayis_rishon' ? [0.48] : [0.48, 0.54, 0.576];
      let eraPoolSummary = '';

      for (const amah of amahScales) {
        const scale = amah / 0.48;
        root.scale.setScalar(scale);
        stage.group.scale.setScalar(scale);
        root.updateMatrix();
        stage.group.updateMatrix();
        root.updateMatrixWorld(true);

        const seq = getSequenceForEra('korban_olah', era);
        const idx = seq.stages.findIndex((s) => s.id === 'olah_2_zerikah');
        stage.apply({ ...DEFAULT_SEQUENCE_STATE, ...seq.stages[idx].sceneState, active: true, sequenceId: 'korban_olah', stageIndex: idx, realism: 'realistic' }, era, 'realistic');
        stage.update(0);
        stage.group.updateMatrixWorld(true);

        let pool = null;
        let rivulet = null;
        stage.group.traverse((o) => {
          if (!o.isMesh || !isVisibleChain(o)) return;
          if (o.name.endsWith(':blood-pool')) pool = o;
          if (o.name.endsWith(':blood-rivulet')) rivulet = o;
        });
        assert.ok(pool, `${era}@${amah}: missing SW Yesod blood-pool`);
        const pos = pool.geometry.attributes.position;
        let minGapMm = Infinity;
        let maxGapMm = -Infinity;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(pool.matrixWorld);
          ray.set(new THREE.Vector3(v.x, v.y + 0.15, v.z), new THREE.Vector3(0, -1, 0));
          const hit = ray.intersectObject(root, true).find((h) => isVisibleChain(h.object) && !/shadow/.test(h.object.material?.name || ''));
          assert.ok(hit, `${era}@${amah}: blood-pool vertex at (${v.x.toFixed(3)}, ${v.z.toFixed(3)}) has no Yesod triangle beneath it`);
          const gapMm = (v.y - hit.point.y) * 1000;
          if (gapMm < minGapMm) minGapMm = gapMm;
          if (gapMm > maxGapMm) maxGapMm = gapMm;
        }
        assert.ok(minGapMm >= 0 && minGapMm <= 2.0, `${era}@${amah}: SW Yesod blood pool base gap ${minGapMm.toFixed(2)} mm outside [0, 2.0] mm`);
        assert.ok(maxGapMm <= 16.0, `${era}@${amah}: SW Yesod blood pool peak ${maxGapMm.toFixed(2)} mm exceeds 16 mm`);
        if (amah === 0.48) eraPoolSummary = `${minGapMm.toFixed(2)}..${maxGapMm.toFixed(1)}mm`;

        if (era !== 'bayis_rishon') {
          assert.ok(rivulet, `${era}@${amah}: missing SW Shitin blood-rivulet`);
          const rPos = rivulet.geometry.attributes.position;
          const ax = era === 'bayis_shlishi' ? ERA_LAYOUT.bayis_shlishi.altar[0] : ERA_LAYOUT.bayis_sheni.altar[0];
          const fromY = era === 'bayis_shlishi' ? ERA_LAYOUT.bayis_shlishi.altar[1] : ERA_LAYOUT.bayis_sheni.altar[1];
          const yesodTopM = (fromY + 5 / 6) * amah;
          const plateTopM = yesodTopM + 0.032 * amah;
          const plateX0 = (ax - 15.80) * amah, plateX1 = (ax - 15.20) * amah;
          const plateZ0 = 15.22 * amah, plateZ1 = 15.94 * amah;
          const holes = [[(ax - 15.5) * amah, 15.38 * amah], [(ax - 15.5) * amah, 15.78 * amah]];
          let buriedInPlate = 0;
          const minHoleDist = [Infinity, Infinity];
          for (let i = 0; i < rPos.count; i++) {
            v.fromBufferAttribute(rPos, i).applyMatrix4(rivulet.matrixWorld);
            const d0 = Math.hypot(v.x - holes[0][0], v.z - holes[0][1]);
            const d1 = Math.hypot(v.x - holes[1][0], v.z - holes[1][1]);
            if (d0 < minHoleDist[0]) minHoleDist[0] = d0;
            if (d1 < minHoleDist[1]) minHoleDist[1] = d1;
            const insidePlateXZ = v.x >= plateX0 && v.x <= plateX1 && v.z >= plateZ0 && v.z <= plateZ1;
            const inOpenHole = Math.min(d0, d1) <= 0.125 * amah;
            if (insidePlateXZ && !inOpenHole && v.y < plateTopM - 0.0005) buriedInPlate++;
          }
          assert.equal(buriedInPlate, 0, `${era}@${amah}: ${buriedInPlate}/${rPos.count} rivulet vertices buried inside marble Shitin plate`);
          assert.ok(minHoleDist[0] <= 0.08 * amah && minHoleDist[1] <= 0.08 * amah,
            `${era}@${amah}: rivulet stops short of Shitin holes (d=${minHoleDist.map((d) => (d * 1000).toFixed(1)).join('/')} mm)`);
        }
      }
      root.scale.setScalar(1);
      stage.group.scale.setScalar(1);
      root.updateMatrix();
      stage.group.updateMatrix();
      root.updateMatrixWorld(true);
      stage.group.updateMatrixWorld(true);
      notes.push(`${era}=${eraPoolSummary}`);
    }
    return `${notes.join(', ')} (0 buried plate verts across 9 Shitin era×scale configs)`;
  });

  // -------------------------------------------------------------------------
  // 3. Single-source RISHON_STOREHOUSES (P3)
  // -------------------------------------------------------------------------
  await check('3. Single-source RISHON_STOREHOUSES imported from flythrough.ts (0 duplicate coord tuples in jerusalemCity.ts)', async () => {
    const { RISHON_STOREHOUSES } = await load('cinematic/flythrough');
    assert.equal(RISHON_STOREHOUSES.length, 4);
    assert.deepEqual(RISHON_STOREHOUSES, [[-46, -13, 254, 277], [-46, -13, 285, 308], [12, 50, 275, 290], [12, 50, 294, 309]]);
    const citySrc = readFileSync(join(ROOT, 'src/builders/jerusalemCity.ts'), 'utf8');
    assert.match(citySrc, /import\s*\{[^}]*\bRISHON_STOREHOUSES\b[^}]*\}\s*from\s*'\.\.\/cinematic\/flythrough'/, 'jerusalemCity.ts must import RISHON_STOREHOUSES from ../cinematic/flythrough');
    assert.doesNotMatch(citySrc, /addOphelComplex\s*\(\s*-46\s*,\s*-13\s*,\s*254\s*,\s*277/, 'Duplicate storehouse coordinates remain in jerusalemCity.ts');
    assert.doesNotMatch(citySrc, /addOphelComplex\s*\(\s*12\s*,\s*50\s*,\s*294\s*,\s*309/, 'Duplicate storehouse coordinates remain in jerusalemCity.ts');
    return '4 storehouse footprints single-sourced in flythrough.ts, imported cleanly in jerusalemCity.ts';
  });

  // -------------------------------------------------------------------------
  // 4. bayis_sheni chambers (sheni-gate-tevilah) & (-164, 129) ground + Kotel Plaza
  // -------------------------------------------------------------------------
  await check('4. bayis_sheni sheni-gate-tevilah walkable catalog parity & (-164, 129) outside-wall ground exact (0.000 m)', async () => {
    const { chamber } = await load('data/chamberCatalog');
    const { WalkGround } = await load('cinematic/flythrough');
    const { terrainHeightAt, drawnTerrainHeightAt } = await load('engine/scene');
    const { HERODIAN_WORLD_METERS: W } = await load('data/herodianMount');

    const tev = chamber('sheni-gate-tevilah');
    assert.equal(tev.expectedWalkable, true, 'sheni-gate-tevilah must be expectedWalkable=true after Cycle 15A stairs');
    assert.deepEqual(tev.door, [-25.4, 46.9, 69], 'sheni-gate-tevilah door must match west doorway of Beis HaTevilah');

    const walk = new WalkGround();
    walk.setEra('bayis_sheni');
    const way = [[-43, 48], [-43, 64], [-40.5, 64.05], [-40.5, 58], [-27.1, 58], [-27.1, 62.35], [-38, 62.35], [-38, 65.7], [-27, 65.7], [-27, 68.6], [-23.7, 68.6]];
    for (const route of [way, [...way].reverse()]) {
      let at = [...walk.stand(...route[0], (route === way ? 16.04 : 46.9) + 1)];
      for (const [tx, tz] of route.slice(1)) {
        for (let stepN = 0; Math.hypot(tx - at[0], tz - at[2]) > 0.05; stepN++) {
          assert.ok(stepN < 600, `Blocked on Tevilah route at ${at.map((n) => n.toFixed(2))}`);
          const d = Math.hypot(tx - at[0], tz - at[2]);
          const f = Math.min(0.2, d) / d;
          at = [...walk.step(at, (tx - at[0]) * f, (tz - at[2]) * f)];
        }
      }
      assert.ok(Math.abs(at[1] - (route === way ? 46.9 : 16.04)) < 0.12);
    }

    // Outside Herodian wall anchor (-164, 129) must match commit 8997b690 across smooth/fine/coarse grids.
    const before = [-20.1208, -20.1475, -20.1688];
    const now = [terrainHeightAt(-164, 129), drawnTerrainHeightAt(-164, 129, false), drawnTerrainHeightAt(-164, 129, true)];
    now.forEach((y, i) => assert.ok(Math.abs(y - before[i]) < 5e-4, `(-164, 129)[${i}] drifted by ${(y - before[i]).toFixed(4)} m`));

    // Northern Kotel Plaza terrace & Wilson underpass stay strictly below -18.85 m on fine & coarse grids.
    const len = Math.hypot(W.nw[0] - W.sw[0], W.nw[1] - W.sw[1]);
    const ux = (W.nw[0] - W.sw[0]) / len, uz = (W.nw[1] - W.sw[1]) / len;
    const nx = -uz, nz = ux;
    for (const [label, u, c] of [['terrace-low-edge', 134.37, -30.86], ['wilson-north-floor', 151.25, -1.45]]) {
      const px = W.sw[0] + ux * u + nx * c, pz = W.sw[1] + uz * u + nz * c;
      for (const coarse of [false, true]) {
        const y = drawnTerrainHeightAt(px, pz, coarse);
        assert.ok(y < -18.85, `${label} (coarse=${coarse}) terrain=${y.toFixed(3)} >= -18.85`);
      }
    }
    return `Tevilah round-trip OK; (-164, 129) max delta ${Math.max(...now.map((y, i) => Math.abs(y - before[i]))).toFixed(4)} m; Kotel Plaza clear`;
  });

  // -------------------------------------------------------------------------
  // 5. templeArchitecture.ts LOD monotonicity, gone distances & 0-leak teardown (M2)
  // -------------------------------------------------------------------------
  await check('5. templeArchitecture.ts distance LODs monotonic (pomegranate >= 30m, curtainRing >= 35m at 1080p) & 0-leak dispose', () => {
    const lodGroups = [];
    const high1080Pixel = 1080 / (2 * Math.tan((55 * Math.PI) / 360));
    let pomDistM = 0;
    let ringDistM = 0;
    arch.group.traverse((o) => {
      if (o.isGroup && o.children.length >= 2 && o.children.every((c) => c.isMesh && c.name === o.name)) {
        const errors = o.userData?.detailErrors;
        assert.ok(Array.isArray(errors) && errors.length === o.children.length, `${o.name}: missing detailErrors`);
        for (let i = 1; i < errors.length; i++) {
          assert.ok(errors[i] > errors[i - 1], `${o.name}: non-monotonic detailErrors[${i - 1}..${i}] = ${errors[i - 1]} >= ${errors[i]}`);
        }
        const tris = o.children.map((c) => {
          const g = c.geometry;
          return Math.floor((g.index ? g.index.count : g.attributes.position.count) / 3) * (c.isInstancedMesh ? c.count : 1);
        });
        if (o.name === 'pomegranate' || o.name.endsWith(': pomegranate')) pomDistM = errors.at(-1) * high1080Pixel;
        if (o.name === 'curtainRing' || o.name.endsWith(': curtainRing')) ringDistM = errors.at(-1) * high1080Pixel;
        if (tris[0] > tris.at(-1)) lodGroups.push({ name: o.name, levels: o.children.length, from: tris[0], to: tris.at(-1) });
      }
    });
    for (const required of ['Azarah: inner-coalesced: shish', 'Ulam: inGold', 'Gizrah and Binyan Achorai: shish', 'column', 'pomegranate', 'baluster', 'curtainRing', 'cauldron']) {
      assert.ok(lodGroups.some((g) => g.name === required || g.name.endsWith(`: ${required}`)), `Missing distance LOD group for ${required}`);
    }
    assert.ok(pomDistM >= 30, `pomegranate gone distance at 1080p is ${pomDistM.toFixed(1)} m (< 30 m)`);
    assert.ok(ringDistM >= 35, `curtainRing gone distance at 1080p is ${ringDistM.toFixed(1)} m (< 35 m)`);

    // Verify standalone templeArchitecture.dispose() frees 100% of owned geometries (including all LOD geometries).
    const tracked = new Map();
    const standalone = buildTempleArchitecture(lib);
    standalone.group.traverse((o) => {
      if (o.isMesh && o.geometry && !tracked.has(o.geometry)) {
        tracked.set(o.geometry, o.name || 'unnamed');
        o.geometry.addEventListener('dispose', () => tracked.set(o.geometry, null));
      }
    });
    const totalGeoms = tracked.size;
    standalone.dispose?.();
    const leaked = [...tracked.values()].filter(Boolean);
    assert.equal(leaked.length, 0, `templeArchitecture.dispose() leaked ${leaked.length}/${totalGeoms} geometries: ${leaked.slice(0, 6).join(', ')}`);
    return `${lodGroups.length} monotonic LOD groups (pomegranate=${pomDistM.toFixed(1)}m, curtainRing=${ringDistM.toFixed(1)}m @1080p); ${totalGeoms}/${totalGeoms} geometries disposed (0 leaks)`;
  });

  stage.dispose();
  arch.dispose?.();
  vessels.dispose?.();
  eras.dispose?.();

  // -------------------------------------------------------------------------
  // 6. Live Chromium: Blood toggle 0-leak verification + 2 visual captures
  // -------------------------------------------------------------------------
  if (!args['skip-browser']) {
    const dist = resolve(ROOT, 'dist');
    assert.ok(existsSync(join(dist, 'index.html')), 'dist/index.html missing — run npm run build first');
    const server = createHttpServer((req, res) => {
      const { pathname } = new URL(req.url, 'http://localhost');
      if (pathname === '/auth/me') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, signedIn: false, user: null, authConfigured: false, providers: { password: false, google: false } }));
        return;
      }
      if (pathname === '/api/t') { res.writeHead(204).end(); return; }
      const file = resolve(dist, `.${pathname === '/' ? '/index.html' : decodeURIComponent(pathname)}`);
      if (!file.startsWith(dist + sep) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
      createReadStream(file).pipe(res);
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const { chromium } = await loadPlaywright();
    const browser = await chromium.launch({
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    try {
      await check('6. Live Chromium Blood Shittah toggle leaves 0 leaked geometries (exact before === after, 0 console/page errors)', async () => {
        const context = await browser.newContext({
          viewport: { width: 480, height: 270 },
          serviceWorkers: 'block',
          userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
        });
        await context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
        const page = await context.newPage();
        page.setDefaultTimeout(120_000);
        const errors = [];
        page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
        page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
        await page.goto(`${baseUrl}/?blood=1&test=1`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
        await page.evaluate(() => window.__TEMPLE_APP__.ready);
        await page.waitForFunction(() => /\d/.test(document.querySelector('.hud-blood')?.textContent ?? ''));
        await page.evaluate(() => { window.__TEMPLE_APP__.setHudMode('hidden'); window.__TEMPLE_APP__.setLighting('midday'); });

        const mode = async (next) => {
          await page.waitForSelector(`[data-blood="${next}"]`, { state: 'attached' });
          await page.evaluate((w) => document.querySelector(`[data-blood="${w}"]`).click(), next);
          await page.waitForFunction((w) => {
            const chip = document.querySelector('.hud-blood')?.textContent;
            return w === 'off' ? chip === undefined : /\d/.test(chip ?? '');
          }, next);
        };
        const views = [
          { preset: 'rambam_yechezkel', from: [330, 260, 300], to: [-40, 10, 0] },
          { preset: 'rambam_yechezkel', from: [-101, 46, 80], to: [-101, 36, 14] },
          { preset: 'rambam_yechezkel', set: { heichalDoors: 'tanna_kamma' }, from: [-83, 17, -4], to: [-70, 19, 2], fov: 78 },
          { preset: 'rambam_yechezkel', set: { heichalDoors: 'rabbi_yehudah' }, from: [-83, 17, -4], to: [-70, 19, 2], fov: 78 },
          { preset: 'ramchal_mishkanei_elyon', from: [300, 250, 260], to: [-10, 10, 0] },
          { preset: 'ramchal_mishkanei_elyon', from: [230, 24, 34], to: [130, 26, 0] },
          { preset: 'rambam_yechezkel', set: { devirCeiling: 'amos_40' }, from: [-115, 15, 6], to: [-133, 40, -6], fov: 75 },
          { preset: 'rambam_yechezkel', set: { devirCeiling: 'amos_40' }, from: [-190, 70, 110], to: [-115, 35, 0] },
          { preset: 'rambam_yechezkel', set: { ezrasNashim: 'included' }, from: [165, 26, 34], to: [102, 4, 0] },
          { preset: 'rambam_rebbe', from: [197, 13.95, 9], to: [185, 14.1, 0], fov: 56 },
          { preset: 'rambam_rebbe', from: [73, 118, 0], to: [144, 5, 0], fov: 53 },
          { preset: 'rambam_yechezkel', set: { outerCourt: 'soreg_chel' }, from: [140, 5, 24], to: [120, 1, 16] },
          { preset: 'rambam_yechezkel', set: { ritzpah: 'on_columns' }, from: [165, 16, 60], to: [210, 9, 90] },
          { preset: 'rambam_yechezkel', set: { kolehOrev: 'rashi_plates' }, from: [-20, 128, 70], to: [-70, 110, 0] },
        ];
        const visit = async (v) => {
          await page.evaluate(async ([p, s, eye, at, fov]) => {
            const app = window.__TEMPLE_APP__;
            await app.setShittah(p);
            if (s) await app.setShittah(s);
            app.setCamera(eye.map((n) => n * 0.48), at.map((n) => n * 0.48), fov);
            await app.renderFrame();
            const { scene } = app.debugProfileScene();
            const blood = scene.getObjectByName('blood-bayis-shlishi-arch');
            const tracked = (window.__track17bBloodGeoms ??= new Map());
            for (const child of blood?.children ?? []) {
              if (!child.geometry || tracked.has(child.geometry)) continue;
              tracked.set(child.geometry, child.name);
              child.geometry.addEventListener('dispose', () => tracked.set(child.geometry, null));
            }
          }, [v.preset, v.set ?? null, v.from, v.to, v.fov ?? 55]);
        };
        await mode('off');
        for (const v of views) await visit(v);
        await visit(views[0]);
        const before = await page.evaluate(() => window.__TEMPLE_APP__.debugProfileScene().renderer.info.memory.geometries);
        await mode('full');
        for (const v of views) await visit(v);
        await visit(views[3]);
        await mode('off');
        await page.evaluate(() => window.__TEMPLE_APP__.renderFrame());
        await visit(views[0]);
        const afterState = await page.evaluate(() => {
          const { scene, renderer } = window.__TEMPLE_APP__.debugProfileScene();
          const tracked = window.__track17bBloodGeoms ?? new Map();
          return {
            geometries: renderer.info.memory.geometries,
            shown: tracked.size,
            held: [...tracked.values()].filter(Boolean),
            bloodStillMounted: Boolean(scene.getObjectByName('blood-bayis-shlishi-arch')),
          };
        });
        await context.close();
        assert.deepEqual(errors, [], `Browser errors: ${errors.join('; ')}`);
        assert.equal(afterState.bloodStillMounted, false, 'Blood group must be unmounted in Off mode');
        assert.ok(afterState.shown >= 24, `Expected >= 24 tracked Blood kernel geometries, got ${afterState.shown}`);
        assert.deepEqual(afterState.held, [], `Undisposed Blood kernel geometries: ${afterState.held.join(', ')}`);
        assert.equal(afterState.geometries, before, `Geometry delta after Blood toggle: ${afterState.geometries} !== ${before}`);
        return `geometries ${before} -> full (${afterState.shown} kernel geoms freed) -> ${afterState.geometries} (delta 0, 0 errors)`;
      });

      await check('7. Live Chromium deferred CubeCamera bake triggers on first direct teleport into Heichal AND Devir (H3, 0 errors)', async () => {
        const errors = [];
        const probeResults = [];
        for (const [label, eye, target] of [
          ['Heichal', [-86 * 0.48, 13 * 0.48, 0], [-108 * 0.48, 13 * 0.48, 0]],
          ['Devir', [-124 * 0.48, 13 * 0.48, 0], [-132 * 0.48, 13 * 0.48, 0]],
        ]) {
          const context = await browser.newContext({ viewport: { width: 640, height: 360 }, serviceWorkers: 'block' });
          const page = await context.newPage();
          page.setDefaultTimeout(180_000);
          page.on('console', (m) => { if (m.type() === 'error') errors.push(`${label} console: ${m.text()}`); });
          page.on('pageerror', (e) => errors.push(`${label} pageerror: ${e.message}`));
          // Non-deterministic high quality boot outdoors -> bake must defer outdoors, then fire immediately on interior teleport.
          await page.goto(`${baseUrl}/?era=bayis_shlishi&quality=high&hud=hidden&autoplay=0&lang=en`, { waitUntil: 'domcontentloaded' });
          await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
          await page.evaluate(() => window.__TEMPLE_APP__.ready);
          const beforeIndoor = await page.evaluate(() => {
            const { scene } = window.__TEMPLE_APP__.debugProfileScene();
            const probeNames = new Set();
            let envPresent = false;
            scene.traverse((o) => {
              if (o.isMesh && o.material && !Array.isArray(o.material) && (o.material.name === 'pureGold (room)' || o.material.name === 'inFloor')) {
                if (o.material.envMap) { envPresent = true; probeNames.add(o.material.envMap.uuid); }
              }
            });
            return { envPresent, probeIds: [...probeNames] };
          });
          // Direct teleport inside Heichal or Devir without touching solar/shittah (interiorProbeDirty may be false!).
          await page.evaluate(async ([e, t]) => {
            const app = window.__TEMPLE_APP__;
            app.setCamera(e, t, 60);
            await app.renderFrame();
            await app.renderFrame();
          }, [eye, target]);
          const afterIndoor = await page.evaluate(() => {
            const { scene } = window.__TEMPLE_APP__.debugProfileScene();
            const probeIds = new Set();
            scene.traverse((o) => {
              if (o.isMesh && o.material && !Array.isArray(o.material) && (o.material.name === 'pureGold (room)' || o.material.name === 'inFloor')) {
                if (o.material.envMap) probeIds.add(o.material.envMap.uuid);
              }
            });
            return { probeIds: [...probeIds] };
          });
          await context.close();
          const changed = afterIndoor.probeIds.some((id) => !beforeIndoor.probeIds.includes(id));
          assert.ok(afterIndoor.probeIds.length >= 1 && changed,
            `${label}: deferred CubeCamera bake did not update interior envMap on direct teleport (before=${beforeIndoor.probeIds.join(',')}, after=${afterIndoor.probeIds.join(',')})`);
          probeResults.push(`${label} baked (${afterIndoor.probeIds.length} probe map(s))`);
        }
        assert.deepEqual(errors, [], `Indoor probe errors: ${errors.join('; ')}`);
        return `${probeResults.join(', ')} (0 errors)`;
      });

      if (args['capture-dir']) {
        await check('8. Live Chromium visual captures: Mishkan Karkov clearance & Bayis Shlishi SW Yesod flush pool (0 errors)', async () => {
          const outDir = resolve(ROOT, args['capture-dir']);
          await mkdir(outDir, { recursive: true });
          const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
          const page = await context.newPage();
          page.setDefaultTimeout(180_000);
          const errors = [];
          page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
          page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
          await page.goto(`${baseUrl}/?hud=hidden&deterministic=1&autoplay=0&quality=high&realism=realistic`, { waitUntil: 'domcontentloaded' });
          await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
          await page.evaluate(() => window.__TEMPLE_APP__.ready);

          // Capture 1: Mishkan SW corner Sheyarei HaDam pour cleanly clear of the 1-amah Karkov ledge
          await page.evaluate(async () => {
            const app = window.__TEMPLE_APP__;
            app.setHudMode('hidden');
            app.setLighting('midday');
            await app.setEra('mishkan');
            await app.setShittah({ mishkanAltarHeight: 'r_yehudah_3' });
            await app.startSequence('korban_olah', 1);
            await app.renderFrame();
            // Frame SW corner of bronze altar (ax=-59, half=2.5, Karkov to -62.5/+3.5, pour at -62.68/+3.68)
            app.setCamera([-67.2 * 0.48, 3.8 * 0.48, 8.8 * 0.48], [-61.6 * 0.48, 1.3 * 0.48, 2.8 * 0.48], 46);
            await app.renderFrame();
          });
          const p1 = join(outDir, '01-mishkan-karkov-blood-clear.png');
          await page.screenshot({ path: p1 });

          // Capture 2: Bayis Shlishi SW Yesod recessed blood pool seated flush beside marble Shitin plate + contoured rivulet
          await page.evaluate(async () => {
            const app = window.__TEMPLE_APP__;
            await app.setEra('bayis_shlishi');
            await app.startSequence('korban_olah', 1);
            await app.renderFrame();
            // Frame SW Yesod (x=-14.75, y=4.833, z=15.58 amos) and Shitin plate (-15.5, 4.833, 15.58)
            app.setCamera([-17.6 * 0.48, 6.4 * 0.48, 18.8 * 0.48], [-15.0 * 0.48, 4.85 * 0.48, 15.55 * 0.48], 42);
            await app.renderFrame();
          });
          const p2 = join(outDir, '02-yesod-blood-pool-flush.png');
          await page.screenshot({ path: p2 });
          await context.close();

          assert.deepEqual(errors, [], `Capture errors: ${errors.join('; ')}`);
          for (const p of [p1, p2]) {
            assert.ok(statSync(p).size > 20_000, `${p} looks empty (${statSync(p).size} bytes)`);
          }
          return `2 PNGs captured in ${args['capture-dir']} (${Math.round(statSync(p1).size / 1024)} KB, ${Math.round(statSync(p2).size / 1024)} KB, 0 errors)`;
        });
      }
    } finally {
      await browser.close();
      server.close();
      server.closeAllConnections();
    }
  }
} finally {
  await vite.close();
}

console.log(`\nCycle 17B summary: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
