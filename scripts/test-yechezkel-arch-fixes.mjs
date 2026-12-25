#!/usr/bin/env node
/**
 * Focused regression suite for Yechezkel 40–48 Tier 1 architectural fixes (#1–#6)
 * and kohanim.ts Choshen RTL / Nevel attribution (#15).
 *
 * Uses live Vite SSR + Three.js builders + WalkGround colliders so every check
 * verifies actual generated 3D geometry and walkability, not just source strings.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const vite = await createServer({
  root: ROOT,
  server: { middlewareMode: true },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
  logLevel: 'silent',
});

const stubRenderer = { capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } };
const pen = new Proxy({}, {
  get: (_, key) => (key === 'getImageData' || key === 'createImageData'
    ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
    : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
  set: () => true,
});
const prevDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
const prevImageData = Object.getOwnPropertyDescriptor(globalThis, 'ImageData');
Object.defineProperty(globalThis, 'document', {
  configurable: true,
  value: { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) },
});
if (!globalThis.ImageData) {
  Object.defineProperty(globalThis, 'ImageData', {
    configurable: true,
    value: class ImageData { constructor(data, width, height) { this.data = data; this.width = width; this.height = height; } },
  });
}

try {
  const dims = await vite.ssrLoadModule('/src/data/dimensions.ts');
  const { AMAH, GATE_EILIM, INNER_GATES, KOHANIM_CHAMBERS, KOHANIM_STATIONS, LISHKOS_HAKODESH, MIZBEACH_HAOLAH, NORTH_GATE_SERVICE, OUTER_GATES, SANCTUARY, validateBlueprint } = dims;
  const { DEFAULT_SHITTAH } = await vite.ssrLoadModule('/src/data/shittos.ts');
  const { createMaterialLibrary } = await vite.ssrLoadModule('/src/materials/textures.ts');
  const { buildTempleArchitecture } = await vite.ssrLoadModule('/src/builders/templeArchitecture.ts');
  const { buildSacredVessels } = await vite.ssrLoadModule('/src/builders/sacredVessels.ts');
  const { buildShittahVisuals } = await vite.ssrLoadModule('/src/builders/shittahVisuals.ts');
  const { createKohenGadolFigure } = await vite.ssrLoadModule('/src/builders/kohanim.ts');
  const { WalkGround } = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');

  const materials = createMaterialLibrary(stubRenderer, 'low');
  const arch = buildTempleArchitecture(materials);
  const vessels = buildSacredVessels(materials);
  const stubKohanim = new THREE.Group();
  for (const s of KOHANIM_STATIONS) {
    const g = new THREE.Group();
    g.name = s.id;
    stubKohanim.add(g);
  }
  const visuals = buildShittahVisuals(materials, { architecture: arch.group, vessels: vessels.group, kohanim: stubKohanim });
  arch.group.updateMatrixWorld(true);
  vessels.group.updateMatrixWorld(true);

  const walk = new WalkGround();
  walk.setEra('bayis_shlishi');
  walk.setShittah({ ...DEFAULT_SHITTAH });

  // ── 1. Inner Gatehouses Orientation (Yechezkel 40:31, 34, 37) ─────────────────────
  console.log('1. Checking Inner Gatehouses orientation (Yechezkel 40:31, 34, 37)...');
  const inwardDepths = (g) => {
    const unique = new Set();
    for (const r of g.guardrooms) {
      const span = g.side === 'east' ? r.x : r.z;
      const sign = g.side === 'north' ? -1 : 1;
      const d0 = Math.round(g.face - Math.max(sign * span[0], sign * span[1]));
      const d1 = Math.round(g.face - Math.min(sign * span[0], sign * span[1]));
      unique.add(`${d0}..${d1}`);
    }
    return [...unique].sort((a, b) => Number(a.split('..')[0]) - Number(b.split('..')[0]));
  };
  for (const g of OUTER_GATES) {
    assert.deepEqual(inwardDepths(g), ['6..12', '17..23', '28..34'], `${g.id} guardrooms must remain at outer end (d=6..34)`);
  }
  for (const g of INNER_GATES) {
    assert.deepEqual(inwardDepths(g), ['16..22', '27..33', '38..44'], `${g.id} guardrooms must sit at inner end (d=16..44) with Ulam facing Outer Court (d=0..16)`);
  }
  // Verify live inner gate Ulam oil lamps sit in the outer 0..16 Ulam zone (x = 91 on east, z = ±91 on N/S).
  const lampPts = [];
  const mat4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  arch.group.traverse((o) => {
    if (o.isInstancedMesh && o.name === 'oilLamp' && !o.material.name.startsWith('oil lamp flame')) {
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, mat4);
        pos.setFromMatrixPosition(mat4).divideScalar(AMAH);
        lampPts.push(pos.clone());
      }
    }
  });
  for (const [label, expected] of [
    ['inner-east Ulam lamps', [91, 11.9, 5.5]],
    ['inner-north Ulam lamps', [5.5, 11.9, -91]],
    ['inner-south Ulam lamps', [5.5, 11.9, 91]],
    ['outer-east Ulam lamps', [209, 7.9, 5.5]],
  ]) {
    const hit = lampPts.some((p) => Math.hypot(p.x - expected[0], p.y - expected[1], p.z - expected[2]) < 0.25);
    assert.ok(hit, `Expected ${label} near (${expected.join(', ')})`);
  }
  // Verify inner gate aisles and 8-step flights stay walkable in both default and Ramchal gate_eilim_60 modes.
  for (const gateEilim of ['gatehouse', 'sixty_amos']) {
    walk.setShittah({ ...DEFAULT_SHITTAH, gateEilim });
    for (const [x, y, z, label] of [
      [104, 2, 0, 'inner-east steps'],
      [75, 4, 0, 'inner-east aisle'],
      [0, 2, -104, 'inner-north steps'],
      [0, 4, -93, 'inner-north Ulam aisle'],
      [0, 4, -75, 'inner-north passage'],
      [0, 2, 104, 'inner-south steps'],
      [0, 4, 75, 'inner-south aisle'],
    ]) {
      assert.ok(!walk.blocked(x, z, y), `${gateEilim}: ${label} blocked at (${x}, ${y}, ${z})`);
    }
  }
  walk.setShittah({ ...DEFAULT_SHITTAH });
  assert.equal(GATE_EILIM.length, 12, 'GATE_EILIM must still have 12 pillars');
  console.log('  PASS  Fix #1: Inner gatehouse Ulamos face Outer Court (d=0..16), lamps/steps/colliders aligned');

  // ── 2. SANCTUARY.bodyPlinth & LISHKOS_HAKODESH Ground Story & 24 Windows ──────────
  console.log('2. Checking SANCTUARY.bodyPlinth trim & unobstructed LISHKOS_HAKODESH windows...');
  assert.deepEqual(SANCTUARY.bodyPlinth.z, [-30, 30], 'SANCTUARY.bodyPlinth must trim to |z| <= 30 behind Ulam');
  assert.equal(SANCTUARY.ulamPlinth.length, 2, 'SANCTUARY.ulamPlinth must support both Ulam wings');
  for (const w of SANCTUARY.ulamPlinth) {
    assert.deepEqual(w.x, [-66, -50], 'ulamPlinth must span Ulam wing depth [-66, -50]');
    assert.equal(Math.abs(w.z[1] - w.z[0]), 20, 'ulamPlinth wing width must be 20 amos (|z| ∈ [30, 50])');
  }
  // Confirm Beis HaChalifos (y = 10, |z| = 47) remains walkable in WalkGround while the 3D N/S Gizrah air volume is 100% open.
  for (const s of [-1, 1]) {
    assert.ok(walk.holds([-60.5, 10, s * 47]), `Beis HaChalifos room must remain walkable at y = 10 (s=${s})`);
  }
  // Inspect live meshes: zero solid triangles inside the N/S Gizrah air volume (x ∈ [-148, -68], y ∈ [1.6, 9.4], |z| ∈ [31, 49]).
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const centroid = new THREE.Vector3();
  let gizrahIntrusions = 0;
  arch.group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.visible || o.userData?.shadowOnly) return;
    if (o.parent?.userData?.detailErrors && o.parent.children[0] !== o) return;
    const posAttr = o.geometry.getAttribute('position');
    if (!posAttr) return;
    const idx = o.geometry.index;
    const count = idx ? idx.count : posAttr.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const ia = idx ? idx.getX(i) : i;
      const ib = idx ? idx.getX(i + 1) : i + 1;
      const ic = idx ? idx.getX(i + 2) : i + 2;
      vA.fromBufferAttribute(posAttr, ia).applyMatrix4(o.matrixWorld).divideScalar(AMAH);
      vB.fromBufferAttribute(posAttr, ib).applyMatrix4(o.matrixWorld).divideScalar(AMAH);
      vC.fromBufferAttribute(posAttr, ic).applyMatrix4(o.matrixWorld).divideScalar(AMAH);
      centroid.copy(vA).add(vB).add(vC).multiplyScalar(1 / 3);
      if (centroid.x > -148 && centroid.x < -68 && centroid.y > 1.6 && centroid.y < 9.4 && Math.abs(centroid.z) > 31 && Math.abs(centroid.z) < 49) {
        gizrahIntrusions++;
      }
    }
  });
  assert.equal(gizrahIntrusions, 0, `Expected 0 masonry triangles inside open N/S Gizrah air space, found ${gizrahIntrusions}`);
  // Verify LISHKOS_HAKODESH ground-floor House-facing windows sit in [-150, -66] (12 per side = 24 total).
  assert.equal(LISHKOS_HAKODESH.length, 2);
  const rawWinN = [];
  const rawWinS = [];
  arch.group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.visible || o.userData?.shadowOnly) return;
    if (o.parent?.userData?.detailErrors && o.parent.children[0] !== o) return;
    const posAttr = o.geometry.getAttribute('position');
    const colAttr = o.geometry.getAttribute('color');
    if (!posAttr || !colAttr) return;
    const idx = o.geometry.index;
    const count = idx ? idx.count : posAttr.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const ia = idx ? idx.getX(i) : i;
      if (colAttr.getX(ia) > 0.05 || colAttr.getY(ia) > 0.05 || colAttr.getZ(ia) > 0.05) continue;
      const ib = idx ? idx.getX(i + 1) : i + 1;
      const ic = idx ? idx.getX(i + 2) : i + 2;
      vA.fromBufferAttribute(posAttr, ia).applyMatrix4(o.matrixWorld).divideScalar(AMAH);
      vB.fromBufferAttribute(posAttr, ib).applyMatrix4(o.matrixWorld).divideScalar(AMAH);
      vC.fromBufferAttribute(posAttr, ic).applyMatrix4(o.matrixWorld).divideScalar(AMAH);
      centroid.copy(vA).add(vB).add(vC).multiplyScalar(1 / 3);
      if (centroid.x >= -150 && centroid.x <= -50 && centroid.y >= 2.2 && centroid.y <= 6.0) {
        if (centroid.z <= -50.2 && centroid.z >= -51.5) rawWinN.push(centroid.x);
        if (centroid.z >= 50.2 && centroid.z <= 51.5) rawWinS.push(centroid.x);
      }
    }
  });
  const clusterXs = (xs) => {
    const sorted = [...xs].sort((a, b) => a - b);
    const out = [];
    for (const x of sorted) {
      if (!out.length || x - out.at(-1) > 2.0) out.push(x);
    }
    return out;
  };
  const winN = clusterXs(rawWinN);
  const winS = clusterXs(rawWinS);
  assert.equal(winN.length, 12, `Expected 12 north House-facing ground windows, got ${winN.length}`);
  assert.equal(winS.length, 12, `Expected 12 south House-facing ground windows, got ${winS.length}`);
  for (const x of [...winN, ...winS]) {
    assert.ok(x < -66, `Lishkos House-facing ground window at x=${x.toFixed(2)} must sit in open Gizrah (x < -66), not behind Ulam wing`);
  }
  console.log('  PASS  Fix #2: N/S Gizrah open & walkable at y=0, Ulam wings supported, all 24 ground-floor Lishkos windows unobstructed');

  // ── 3. Priestly Chambers Orientation (Yechezkel 40:44–46) ─────────────────────────
  console.log('3. Checking KOHANIM_CHAMBERS orientation (Yechezkel 40:44)...');
  const [northChamber, southChamber] = KOHANIM_CHAMBERS;
  assert.ok(northChamber.x[1] <= -12.5 && northChamber.x[1] >= -15, `North chamber must sit beside North Gate shoulder (x1=${northChamber.x[1]})`);
  assert.equal(southChamber.x[1] - southChamber.x[0], 18, 'East-gate/south priestly chamber must be 18 amos wide E–W (clearing the x=28 Azarah corridor) to face north');
  assert.equal(southChamber.z[1] - southChamber.z[0], 9, 'East-gate/south priestly chamber must be 9 amos deep N–S');
  assert.equal(southChamber.z[1], 50, 'East-gate/south priestly chamber must back against south inner wall (z=50) facing north (-Z)');
  assert.ok(!walk.blocked(28, 49, 4) && !walk.blocked(28, 45, 4), 'SE Azarah Sukkos/Bikkurim route along x=28 must remain unblocked');
  // Confirm its two oil lamps sit on its interior portico wall at z = z0 + 3.5 = 44.5 (facing north -Z, NOT west -X).
  const southChamberLamps = lampPts.filter((p) =>
    p.x >= southChamber.x[0] && p.x <= southChamber.x[1] && p.z >= southChamber.z[0] && p.z <= southChamber.z[1]);
  assert.equal(southChamberLamps.length, 2, 'Expected 2 oil lamps inside KOHANIM_CHAMBERS[1]');
  for (const lp of southChamberLamps) {
    assert.ok(Math.abs(lp.z - (southChamber.z[0] + 3.5)) < 0.25, `KOHANIM_CHAMBERS[1] lamp at z=${lp.z.toFixed(2)} must align with north-facing portico wall z=${southChamber.z[0] + 3.5}`);
  }
  console.log('  PASS  Fix #3: KOHANIM_CHAMBERS[0] beside North Gate shoulder (faces south), KOHANIM_CHAMBERS[1] faces north (-Z)');

  // ── 4. North Inner Gate Wash Room & 8 Slaughter Tables (Yechezkel 40:38–43) ───────
  console.log('4. Checking North Inner Gate wash room & 8 tables (Yechezkel 40:38–43)...');
  const wr = NORTH_GATE_SERVICE.washRoom;
  const washLamps = lampPts.filter((p) => p.x >= wr.x[0] && p.x <= wr.x[1] && p.z >= wr.z[0] && p.z <= wr.z[1]);
  assert.equal(washLamps.length, 2, 'Expected 2 oil lamps inside washRoom');
  for (const lp of washLamps) {
    // West-facing portico at x[0]: back wall of porch sits at x = x[0] + porch + 0.9 = x[0] + 3.9 (closer to x[0] than x[1]).
    assert.ok(Math.abs(lp.x - (wr.x[0] + 3.9)) < 0.25, `Wash room lamp at x=${lp.x.toFixed(2)} must sit on west-facing portico wall x=${wr.x[0] + 3.9} (not east-facing ${wr.x[1] - 3.9})`);
  }
  assert.equal(NORTH_GATE_SERVICE.tables.length, 8, 'Expected 8 North Inner Gate slaughter tables');
  const insideUlam = NORTH_GATE_SERVICE.tables.filter((t) => t.position[2] >= -100 && t.position[2] <= -84 && t.position[1] === 4);
  const outsideEntry = NORTH_GATE_SERVICE.tables.filter((t) => t.position[2] < -100 && t.position[1] === 0);
  assert.equal(insideUlam.length, 4, `Expected 4 tables inside North Gate Ulam (z ∈ [-100, -84], y = 4), got ${insideUlam.length}`);
  assert.equal(outsideEntry.length, 4, `Expected 4 tables outside North Gate entrance (z < -100, y = 0), got ${outsideEntry.length}`);
  assert.equal(insideUlam.filter((t) => t.position[0] < 0).length, 2, '2 inside Ulam tables on west flank');
  assert.equal(insideUlam.filter((t) => t.position[0] > 0).length, 2, '2 inside Ulam tables on east flank');
  assert.equal(outsideEntry.filter((t) => t.position[0] < -6.65).length, 2, '2 outside tables clear of west stair cheek');
  assert.equal(outsideEntry.filter((t) => t.position[0] > 6.65).length, 2, '2 outside tables clear of east stair cheek');
  assert.ok(!walk.blocked(0, -93, 4), 'Central North Gate Ulam aisle must stay walkable between the 4 inner tables');
  assert.ok(!walk.blocked(0, -104, 2), 'North Gate 8-step ascent must stay walkable between the 4 outer tables');
  console.log('  PASS  Fix #4: Wash room opens west (-X) toward gate Eilim; 4 tables inside Ulam + 4 outside entrance shoulders');

  // ── 5. Prophetic Spring [-69, -66] Gap & devir_origin_wide Gate Clearance ─────────
  console.log('5. Checking Prophetic Spring [-69, -66] miftan channel & devir_origin_wide clearance...');
  let minUlamWaterX = Infinity;
  arch.group.traverse((o) => {
    if (!o.isMesh || !o.name.includes('ulam') || o.userData?.sourceId !== 'prophetic_spring') return;
    const p = o.geometry.getAttribute('position');
    if (!p) return;
    for (let i = 0; i < p.count; i++) {
      vA.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).divideScalar(AMAH);
      if (vA.x < minUlamWaterX) minUlamWaterX = vA.x;
    }
  });
  assert.ok(minUlamWaterX <= -68.9, `Default prophetic spring water must start at Heichal miftan x = -69 (got minX = ${minUlamWaterX.toFixed(2)})`);

  visuals.apply({ ...DEFAULT_SHITTAH, yechezkel47Stream: 'devir_origin_wide' });
  visuals.group.updateMatrixWorld(true);
  const wideGroup = visuals.group.getObjectByName('ezekiel_stream_wide');
  assert.ok(wideGroup && wideGroup.visible, 'ezekiel_stream_wide must build and become visible under devir_origin_wide');
  let minWideX = Infinity;
  let maxInnerGateZ = -Infinity;
  let maxOuterGateZ = -Infinity;
  wideGroup.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const p = o.geometry.getAttribute('position');
    if (!p) return;
    for (let i = 0; i < p.count; i++) {
      vA.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).divideScalar(AMAH);
      if (vA.x < minWideX) minWideX = vA.x;
      if (vA.x >= 50 && vA.x <= 108) maxInnerGateZ = Math.max(maxInnerGateZ, Math.abs(vA.z));
      if (vA.x >= 200 && vA.x <= 250) maxOuterGateZ = Math.max(maxOuterGateZ, Math.abs(vA.z));
    }
  });
  assert.ok(minWideX <= -113.5, `devir_origin_wide must originate at Devir threshold (<= -113.5), got ${minWideX.toFixed(2)}`);
  assert.ok(maxInnerGateZ < 4.95, `devir_origin_wide Inner East Gate |z| must stay < 4.95 (got ${maxInnerGateZ.toFixed(3)})`);
  assert.ok(maxOuterGateZ < 4.95, `devir_origin_wide Outer East Gate |z| must stay < 4.95 (got ${maxOuterGateZ.toFixed(3)})`);
  console.log(`  PASS  Fix #5: Default spring starts at x=${minUlamWaterX.toFixed(2)}; devir_origin_wide starts at x=${minWideX.toFixed(2)}, Inner Gate max|z|=${maxInnerGateZ.toFixed(3)}, Outer Gate max|z|=${maxOuterGateZ.toFixed(3)} (< 4.95)`);

  // ── 6. yechezkel_altar_tiers Elevations (Yechezkel 43:13–17) ──────────────────────
  console.log('6. Checking yechezkel_altar_tiers elevations...');
  visuals.apply({ ...DEFAULT_SHITTAH, outerAltarHeight: 'rashi_54' });
  visuals.group.updateMatrixWorld(true);
  const tiers = visuals.group.getObjectByName('yechezkel_altar_tiers');
  assert.ok(tiers && tiers.visible, 'yechezkel_altar_tiers must be visible under outerAltarHeight=rashi_54');
  const yBase = MIZBEACH_HAOLAH.position[1];
  const tierBox = (name) => {
    const obj = tiers.getObjectByName(`yechezkel_${name}`);
    assert.ok(obj, `Missing yechezkel_${name}`);
    const b = new THREE.Box3().setFromObject(obj);
    return {
      yMid: ((b.min.y + b.max.y) / 2) / AMAH,
      maxAbsX: Math.max(Math.abs(b.min.x), Math.abs(b.max.x)) / AMAH,
    };
  };
  const gedolah = tierBox('azarah_gedolah');
  const ariel = tierBox('ariel_24x24');
  const harel = tierBox('harel');
  const hornsTop = yBase + 58 / 6; // 13.667
  const hearthTop = yBase + 53 / 6; // 12.833
  const sovevTop = yBase + 35 / 6; // 9.833
  assert.ok(Math.abs(gedolah.yMid - sovevTop) < 0.05, `azarah_gedolah must align with Sovev (${sovevTop.toFixed(3)}), got ${gedolah.yMid.toFixed(3)}`);
  assert.ok(gedolah.maxAbsX < 15.3, `azarah_gedolah must hug 30⅓ Sovev rim (got half=${gedolah.maxAbsX.toFixed(3)})`);
  assert.ok(Math.abs(harel.yMid - hearthTop) < 0.05, `harel must align with hearth deck (${hearthTop.toFixed(3)}), got ${harel.yMid.toFixed(3)}`);
  assert.ok(ariel.yMid >= hearthTop && ariel.yMid < hornsTop - 0.5, `ariel_24x24 must sit at hearth elevation (${hearthTop.toFixed(3)}), strictly below horns (${hornsTop.toFixed(3)}), got ${ariel.yMid.toFixed(3)}`);
  assert.ok(Math.abs(ariel.maxAbsX - 12.025) < 0.08, `ariel_24x24 half-width must be 12 amos (24×24), got ${ariel.maxAbsX.toFixed(3)}`);
  console.log(`  PASS  Fix #6: azarah_gedolah y=${gedolah.yMid.toFixed(3)} (Sovev ${sovevTop.toFixed(3)}), ariel_24x24 y=${ariel.yMid.toFixed(3)} (hearth ${hearthTop.toFixed(3)}, below horns ${hornsTop.toFixed(3)})`);

  // ── 7. kohanim.ts Choshen RTL Stone Order & Nevel String Attribution (#15) ────────
  console.log('7. Checking kohanim.ts Choshen RTL order & Nevel string count...');
  const pixel = new Uint8Array([210, 178, 146, 255]);
  const tex = () => {
    const t = new THREE.DataTexture(pixel, 1, 1, THREE.RGBAFormat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const normalPixel = new Uint8Array([128, 128, 255, 255]);
  const stubSkinMaps = {
    kohenGadolFace: tex(), kohenFace: tex(), kohenYoungFace: tex(), elderSageFace: tex(),
    sephardiManFace: tex(), womanModestFace: tex(), ashkenaziManFace: tex(), ethiopianTeimaniFace: tex(),
    choshenBreastplate: tex(), tashbetzLinen: tex(), avnetEmbroidery: tex(),
    normalFromAlbedo: () => { const n = new THREE.DataTexture(normalPixel, 1, 1, THREE.RGBAFormat); n.needsUpdate = true; return n; },
  };
  const kg = createKohenGadolFigure(materials, stubSkinMaps, 'bigdei_zahav', 'incense_offering', { immediate: true });
  kg.group.updateMatrixWorld(true);
  let odemSumX = 0, odemCount = 0;
  let bareketSumX = 0, bareketCount = 0;
  kg.group.traverse((o) => {
    if (!o.isMesh || o.material?.name !== 'choshen-stones') return;
    const p = o.geometry.getAttribute('position');
    const uv = o.geometry.getAttribute('uv');
    if (!p || !uv) return;
    for (let i = 0; i < p.count; i++) {
      const stoneIdx = Math.floor(uv.getX(i));
      const lx = p.getX(i);
      if (stoneIdx === 0) { odemSumX += lx; odemCount++; }
      else if (stoneIdx === 2) { bareketSumX += lx; bareketCount++; }
    }
  });
  assert.ok(odemCount > 0 && bareketCount > 0, `Expected Choshen Odem & Bareket vertices (got ${odemCount}, ${bareketCount})`);
  const odemX = odemSumX / odemCount;
  const bareketX = bareketSumX / bareketCount;
  assert.ok(odemX > 0.04, `Odem (index 0, Reuven) must be at +X (viewer's RIGHT = Hebrew RTL), got x=${odemX.toFixed(4)}`);
  assert.ok(bareketX < -0.04, `Bareket (index 2, Levi) must be at -X (viewer's LEFT = Hebrew RTL), got x=${bareketX.toFixed(4)}`);
  const kohanimSrc = fs.readFileSync(path.join(ROOT, 'src/builders/kohanim.ts'), 'utf8');
  assert.ok(/const NEVEL:\s*HarpShape\s*=\s*\{[^}]*strings:\s*10\b/.test(kohanimSrc), 'NEVEL.strings must be 10 (Nevel Asor, Tehillim 33:2 / Arachin 13b)');
  console.log(`  PASS  Fix #15: Choshen RTL verified on live Kohen Gadol mesh (Odem x=+${odemX.toFixed(4)}, Bareket x=${bareketX.toFixed(4)}); NEVEL.strings = 10`);

  // ── 8. validateBlueprint(240) ─────────────────────────────────────────────────────
  console.log('8. Checking validateBlueprint(240)...');
  const bpIssues = validateBlueprint(240);
  assert.deepEqual(bpIssues, [], `validateBlueprint(240) returned issues: ${bpIssues.join('; ')}`);
  console.log('  PASS  validateBlueprint(240) = []');

  visuals.dispose();
  vessels.dispose();
  arch.dispose();
  kg.dispose?.();
  console.log('\nALL YECHEZKEL ARCH & KOHANIM REGRESSION CHECKS PASSED.');
} finally {
  if (prevDoc) Object.defineProperty(globalThis, 'document', prevDoc);
  else delete globalThis.document;
  if (prevImageData) Object.defineProperty(globalThis, 'ImageData', prevImageData);
  else delete globalThis.ImageData;
  await vite.close();
}
