/**
 * Comprehensive verification suite for Cycle 10 Track 10B (including all M6 review hardening):
 *   1. Zero floating ancient houses/lanes/structures across Bayis Rishon, Ezra, and Bayis Sheni
 *      on BOTH fine (high/medium) and coarse (low/ultra_low) rendered terrain triangles — respecting
 *      geometry.drawRange, selecting the uppermost rendered triangle, and failing on missing hits —
 *      across all 3 amah standards (0.48, 0.54, 0.576 m).
 *   2. Givati Moat textured bedrock polish, >= 9 m depth, 0 coarse terrain penetration into trench floor,
 *      north/south outer rim aprons tucked cleanly below BOTH fine and coarse carved terrain, 0 coplanar overlaps,
 *      and Bayis Rishon ridge pilgrims seated cleanly on actual bridge planks/sill, gatehouse & promenade treads.
 *   3. Bayis Sheni Western Valley / Tyropoeon Street population at high, low, and ultra_low quality
 *      with 0 full-rotated-footprint overlaps against scaled Wilson's Arch viaduct/parapets/approaches,
 *      Western Wall, Robinson's Arch, Pilgrimage Road, city walls, and landmarks across all 3 amah standards;
 *      0 frontage-vs-quarter SAT overlaps; >= 4.6 m clear North-South Tyropoeon lane & 0 intersection paving duplicates.
 *   4. Canonical 10 Bava Kamma 82b Gezeiros + 3 related Rambam/Tosefta Jerusalem enactments:
 *      6 languages, 0 Latin in Hebrew/Yiddish, 0 Pass #55 reverence violations, accurate citations & era anchors,
 *      grounded entrance stairs on hospitality courts & Kever Chuldah, grounded poultry legs, scaled EAVE <= 0.070 m,
 *      budget caps (<= 110 meshes, <= 180k tris, <= 180 m AABB), 0 coplanar/duplicate faces, and 0 GPU disposal leaks.
 *
 * Run:
 *   node scripts/test-ten-gezeiros-and-city-grounding.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { createServer } from 'vite';
import { findCoplanarOverlaps } from './audit-coplanar.mjs';

const vite = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'error',
});

const pen = new Proxy({}, {
  get: (_, key) => (key === 'getImageData' || key === 'createImageData'
    ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
    : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
  set: () => true,
});
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };
globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
const origWarn = console.warn;
console.warn = (...words) => {
  if (!/^Modern aerial Jerusalem failed|^Texture .* did not load/.test(String(words[0]))) origWarn(...words);
};

const failures = [];
const check = async (name, fn) => {
  try {
    const note = await fn();
    console.log(`  PASS  ${name}${note ? ` — ${note}` : ''}`);
  } catch (err) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${String(err?.message ?? err).split('\n').slice(0, 8).join('\n        ')}`);
  }
};

/**
 * Spatial-grid lookup respecting `geometry.drawRange` and selecting the UPPERMOST rendered terrain triangle
 * at `(x, z)` (so overlapping skirt/cut triangles never hide the visible ground surface).
 */
function buildTriLookup(mesh) {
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
}

/** 2D Oriented Bounding Box (OBB) SAT intersection test in the XZ plane. */
function obbFromInstance(mesh, k, shrink = 0.02) {
  mesh.geometry.computeBoundingBox();
  const { min, max } = mesh.geometry.boundingBox;
  const local = new THREE.Matrix4();
  const world = new THREE.Matrix4();
  mesh.getMatrixAt(k, local);
  world.multiplyMatrices(mesh.matrixWorld, local);
  const corners = [
    [min.x + shrink, min.z + shrink],
    [max.x - shrink, min.z + shrink],
    [max.x - shrink, max.z - shrink],
    [min.x + shrink, max.z - shrink],
  ].map(([u, v]) => {
    const pt = new THREE.Vector3(u, 0, v).applyMatrix4(world);
    return [pt.x, pt.z];
  });
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [px, pz] of corners) {
    if (px < x0) x0 = px; if (px > x1) x1 = px;
    if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
  }
  return { corners, x0, x1, z0, z1, name: mesh.name, k };
}

function obbFromSegment(ax, az, bx, bz, halfW) {
  const dx = bx - ax, dz = bz - az;
  const len = Math.hypot(dx, dz) || 1;
  const nx = (-dz / len) * halfW, nz = (dx / len) * halfW;
  const corners = [
    [ax + nx, az + nz],
    [bx + nx, bz + nz],
    [bx - nx, bz - nz],
    [ax - nx, az - nz],
  ];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [px, pz] of corners) {
    if (px < x0) x0 = px; if (px > x1) x1 = px;
    if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
  }
  return { corners, x0, x1, z0, z1 };
}

function obbFromRect(cx, cz, w, d, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const corners = [
    [-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2],
  ].map(([u, v]) => [cx + u * c + v * s, cz - u * s + v * c]);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [px, pz] of corners) {
    if (px < x0) x0 = px; if (px > x1) x1 = px;
    if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
  }
  return { corners, x0, x1, z0, z1 };
}

function obbIntersects(a, b) {
  if (a.x1 <= b.x0 || b.x1 <= a.x0 || a.z1 <= b.z0 || b.z1 <= a.z0) return false;
  const axes = [];
  for (const poly of [a.corners, b.corners]) {
    for (let i = 0; i < 2; i++) {
      const ex = poly[i + 1][0] - poly[i][0];
      const ez = poly[i + 1][1] - poly[i][1];
      const l = Math.hypot(ex, ez);
      if (l > 1e-9) axes.push([-ez / l, ex / l]);
    }
  }
  for (const [ax, az] of axes) {
    let aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity;
    for (const [x, z] of a.corners) { const p = x * ax + z * az; if (p < aMin) aMin = p; if (p > aMax) aMax = p; }
    for (const [x, z] of b.corners) { const p = x * ax + z * az; if (p < bMin) bMin = p; if (p > bMax) bMax = p; }
    if (aMax <= bMin || bMax <= aMin) return false;
  }
  return true;
}

/** Detects duplicate/overlapping same-plane coplanar triangles EVEN on the same material/mesh (e.g. L2 & H5). */
function findSameMaterialCoplanarOverlaps(meshes, roi) {
  const tris = [];
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
  for (const mesh of meshes) {
    if (mesh.isInstancedMesh) continue;
    const pos = mesh.geometry.attributes.position;
    const idx = mesh.geometry.index;
    const count = (idx ? idx.count : pos.count) / 3;
    for (let t = 0; t < count; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      vA.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
      vB.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
      vC.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);
      if (roi) {
        const cx = (vA.x + vB.x + vC.x) / 3, cz = (vA.z + vB.z + vC.z) / 3;
        if (cx < roi[0] || cx > roi[1] || cz < roi[2] || cz > roi[3]) continue;
      }
      e1.subVectors(vB, vA);
      e2.subVectors(vC, vA);
      n.crossVectors(e1, e2);
      const area = n.length() * 0.5;
      if (area < 1e-4) continue;
      n.normalize();
      const d = n.dot(vA);
      tris.push({
        mesh: mesh.name,
        a: [vA.x, vA.y, vA.z], b: [vB.x, vB.y, vB.z], c: [vC.x, vC.y, vC.z],
        nx: n.x, ny: n.y, nz: n.z, d,
        minX: Math.min(vA.x, vB.x, vC.x), maxX: Math.max(vA.x, vB.x, vC.x),
        minY: Math.min(vA.y, vB.y, vC.y), maxY: Math.max(vA.y, vB.y, vC.y),
        minZ: Math.min(vA.z, vB.z, vC.z), maxZ: Math.max(vA.z, vB.z, vC.z),
      });
    }
  }
  // Project triangle onto dominant 2D axis plane and test strict interior overlap
  const project2 = (p, axis) => axis === 0 ? [p[1], p[2]] : axis === 1 ? [p[0], p[2]] : [p[0], p[1]];
  const pointInTri2 = (px, py, [ax, ay], [bx, by], [cx, cy]) => {
    const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(det) < 1e-9) return false;
    const u = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / det;
    const v = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / det;
    return u > 1e-3 && v > 1e-3 && u + v < 1 - 1e-3;
  };
  const segIntersect2 = ([ax, ay], [bx, by], [cx, cy], [dx, dy]) => {
    const orient = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
    const d1 = orient(ax, ay, bx, by, cx, cy);
    const d2 = orient(ax, ay, bx, by, dx, dy);
    const d3 = orient(cx, cy, dx, dy, ax, ay);
    const d4 = orient(cx, cy, dx, dy, bx, by);
    return ((d1 > 1e-5 && d2 < -1e-5) || (d1 < -1e-5 && d2 > 1e-5))
      && ((d3 > 1e-5 && d4 < -1e-5) || (d3 < -1e-5 && d4 > 1e-5));
  };
  const findings = [];
  for (let i = 0; i < tris.length; i++) {
    const t1 = tris[i];
    for (let j = i + 1; j < tris.length; j++) {
      const t2 = tris[j];
      // Do NOT reject axis-aligned coplanar faces (where min === max on the plane's normal axis)!
      if (t1.maxX < t2.minX - 0.005 || t2.maxX < t1.minX - 0.005) continue;
      if (t1.maxY < t2.minY - 0.005 || t2.maxY < t1.minY - 0.005) continue;
      if (t1.maxZ < t2.minZ - 0.005 || t2.maxZ < t1.minZ - 0.005) continue;
      const dot = t1.nx * t2.nx + t1.ny * t2.ny + t1.nz * t2.nz;
      if (dot < 0.999) continue; // same facing normal
      if (Math.abs(t1.d - t2.d) > 0.004) continue;
      const ax = Math.abs(t1.nx), ay = Math.abs(t1.ny), az = Math.abs(t1.nz);
      const axis = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2;
      const p1 = [project2(t1.a, axis), project2(t1.b, axis), project2(t1.c, axis)];
      const p2 = [project2(t2.a, axis), project2(t2.b, axis), project2(t2.c, axis)];
      // Reject non-overlapping 2D projections strictly on the in-plane axes
      if (Math.max(p1[0][0], p1[1][0], p1[2][0]) <= Math.min(p2[0][0], p2[1][0], p2[2][0]) + 1e-3) continue;
      if (Math.max(p2[0][0], p2[1][0], p2[2][0]) <= Math.min(p1[0][0], p1[1][0], p1[2][0]) + 1e-3) continue;
      if (Math.max(p1[0][1], p1[1][1], p1[2][1]) <= Math.min(p2[0][1], p2[1][1], p2[2][1]) + 1e-3) continue;
      if (Math.max(p2[0][1], p2[1][1], p2[2][1]) <= Math.min(p1[0][1], p1[1][1], p1[2][1]) + 1e-3) continue;
      // Sample interior points + test strict 2D edge crossings so axis-aligned partial overlaps are always caught
      const samples = (p) => [
        [(p[0][0] + p[1][0] + p[2][0]) / 3, (p[0][1] + p[1][1] + p[2][1]) / 3],
        [p[0][0] * 0.6 + p[1][0] * 0.2 + p[2][0] * 0.2, p[0][1] * 0.6 + p[1][1] * 0.2 + p[2][1] * 0.2],
        [p[0][0] * 0.2 + p[1][0] * 0.6 + p[2][0] * 0.2, p[0][1] * 0.2 + p[1][1] * 0.6 + p[2][1] * 0.2],
        [p[0][0] * 0.2 + p[1][0] * 0.2 + p[2][0] * 0.6, p[0][1] * 0.2 + p[1][1] * 0.2 + p[2][1] * 0.6],
      ];
      let hit = samples(p1).some(([x, y]) => pointInTri2(x, y, p2[0], p2[1], p2[2]))
        || samples(p2).some(([x, y]) => pointInTri2(x, y, p1[0], p1[1], p1[2]));
      if (!hit) {
        for (let e1i = 0; e1i < 3 && !hit; e1i++) {
          for (let e2i = 0; e2i < 3 && !hit; e2i++) {
            if (segIntersect2(p1[e1i], p1[(e1i + 1) % 3], p2[e2i], p2[(e2i + 1) % 3])) hit = true;
          }
        }
      }
      if (hit) {
        findings.push(`${t1.mesh} vs ${t2.mesh} @ (${t1.a.map((v) => v.toFixed(1)).join(',')})`);
        if (findings.length >= 10) return findings;
      }
    }
  }
  return findings;
}

const load = (rel) => vite.ssrLoadModule(`/src/${rel}.ts`);
const kept = [];

try {
  const sceneMod = await load('engine/scene');
  const { terrainHeightAt, gradedTerrainHeightAt, buildJerusalemTerrain, inHillClearing } = sceneMod;
  const { buildJerusalemCity } = await load('builders/jerusalemCity');
  const { EAVE } = await load('builders/cityErasJerusalem');
  const { buildFirstTempleArchaeology, FIRST_TEMPLE_MOAT_DEPTH_M, FIRST_TEMPLE_MOAT_BRIDGE } = await load('builders/firstTempleArchaeology');
  const {
    TEN_GEZEIROS, RELATED_JERUSALEM_ENACTMENTS, ALL_JERUSALEM_ENACTMENTS,
    TEN_GEZEIROS_MAP, TEN_GEZEIROS_SITES, gezeirahAnchorForEra,
  } = await load('data/tenGezeiros');
  const { CITY_WALLS, FIRST_WALL, SECOND_WALL, THIRD_WALL, insideCityWalls, nearCityWall } = await load('builders/jerusalemWalls');
  const { distanceToLine } = await load('builders/cityErasKit');
  const { HERODIAN_AMOS, HERODIAN_WALLS_AMOS } = await load('data/herodianMount');
  const { AMAH } = await load('data/dimensions');
  const { AMAH_STANDARDS, SCALE_PIVOT_METERS, templeAmosToWorldMeters } = await load('data/units');
  const { SOURCE_MAP } = await load('data/sources');
  const { SOURCE_CERTAINTY } = await load('data/certainty');
  const { sourceIdOf } = await load('engine/sourceTags');

  const paints = new Map();
  const materials = new Proxy({}, {
    get(_, key) {
      if (key === 'linkClone') return () => () => {};
      if (key === 'createLinkedVariant') return () => ({ material: new THREE.MeshStandardMaterial(), dispose() {} });
      if (key === 'syncLinked') return () => {};
      if (typeof key !== 'string' || key === 'then') return undefined;
      if (!paints.has(key)) paints.set(key, new THREE.MeshStandardMaterial({ name: key }));
      return paints.get(key);
    },
  });
  const sky = new Proxy({}, { get: () => ({ value: new THREE.Vector3(0, 1, 0) }) });

  const land = buildJerusalemTerrain(materials, sky, { keepClear: inHillClearing });
  kept.push(land);
  const groundMesh = land.group.getObjectByName('ground');
  groundMesh.updateMatrixWorld(true);

  const root = new THREE.Group();
  const temple = new THREE.Group();
  const city = buildJerusalemCity(materials, {});
  kept.push(city);
  root.add(temple, city.group);
  city.setExistingPlatform(false);
  city.setPresentOnly(false);

  const setAmahScale = (meters) => {
    const scale = meters / AMAH;
    temple.scale.setScalar(scale);
    temple.position.set(
      SCALE_PIVOT_METERS[0] * (1 - scale),
      SCALE_PIVOT_METERS[1] * (1 - scale),
      SCALE_PIVOT_METERS[2] * (1 - scale),
    );
    root.updateMatrixWorld(true);
    city.update(0);
  };

  const groundLookupCache = new Map();
  const getGroundLookups = (era) => {
    const carve = era === 'bayis_rishon';
    const key = `${era}:${carve}`;
    if (!groundLookupCache.has(key)) {
      land.setTunnelOpenings(true, era);
      land.setRishonMoatCarve(carve);
      land.setCoarse(false);
      groundMesh.updateMatrixWorld(true);
      const fine = buildTriLookup(groundMesh);
      land.setCoarse(true);
      groundMesh.updateMatrixWorld(true);
      const coarse = buildTriLookup(groundMesh);
      land.setCoarse(false);
      groundLookupCache.set(key, { fine, coarse });
    }
    return groundLookupCache.get(key);
  };

  const AMAH_SIZES = [
    ['rav_chaim_naeh (0.48 m)', AMAH_STANDARDS.rav_chaim_naeh.meters],
    ['rav_moshe_54 (0.54 m)', AMAH_STANDARDS.rav_moshe_54.meters],
    ['chazon_ish (0.576 m)', AMAH_STANDARDS.chazon_ish.meters],
  ];
  const ANCIENT_ERAS = ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'];

  // Compute exact scaled Wilson's Arch viaduct + parapet + ramp OBBs across all 3 amah standards (matching templeEras.ts:14660).
  const wilsonViaductOBBs = (() => {
    const { wilson } = HERODIAN_AMOS;
    const yaw = HERODIAN_WALLS_AMOS.westLowerYaw + Math.PI;
    const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
    let count = 0;
    while (count < 20 && terrainHeightAt((wilson[0] + (32 + (count + 0.5) * 25.5) * sinY) * AMAH, (wilson[1] + (32 + (count + 0.5) * 25.5) * cosY) * AMAH) / AMAH < -2.2) count++;
    count = Math.max(8, Math.min(20, count));
    const dEnd = 32 + 25.5 * count + 22.15;
    return Object.fromEntries(AMAH_SIZES.map(([label, meters]) => {
      const sc = meters / AMAH;
      const p0 = templeAmosToWorldMeters(wilson[0] + (-6.4) * sinY, 0, wilson[1] + (-6.4) * cosY, sc);
      const p1 = templeAmosToWorldMeters(wilson[0] + dEnd * sinY, 0, wilson[1] + dEnd * cosY, sc);
      return [label, obbFromSegment(p0[0], p0[2], p1[0], p1[2], 14.55 * meters)];
    }));
  })();

  // =========================================================================
  console.log('\n1. Ancient City Grounding (Fine & Coarse Terrain w/ drawRange, Uppermost Tri, All 3 Amah Sizes)');
  // =========================================================================
  for (const era of ANCIENT_ERAS) {
    const { fine, coarse } = getGroundLookups(era);
    for (const qual of ['high', 'low', 'ultra_low']) {
      await check(`${era} (${qual}): 0 floating ancient houses/structures on fine & coarse terrain across all 3 amah sizes`, async () => {
        city.setQuality(qual);
        city.setEra(era);
        await city.ready;
        city.group.updateMatrixWorld(true);

        let checkedInst = 0;
        let eastSlopeCount = 0;
        const local = new THREE.Matrix4();
        const world = new THREE.Matrix4();
        const p = new THREE.Vector3();

        for (const [stdName, meters] of AMAH_SIZES) {
          setAmahScale(meters);
          city.group.updateMatrixWorld(true);
          city.group.traverseVisible((o) => {
            if (!o.isInstancedMesh) return;
            if (/pilgrim|dove|olive|cypress|scrub|terrace|tent|column|dome|roof|aliyah|hipped-wings|Shiloach outlet steps|Shiloach channel|tabernae/.test(o.name)) return;
            o.geometry.computeBoundingBox();
            const { min, max } = o.geometry.boundingBox;
            for (let k = 0; k < o.count; k++) {
              o.getMatrixAt(k, local);
              world.multiplyMatrices(o.matrixWorld, local);
              const c = new THREE.Vector3().setFromMatrixPosition(world);
              if (era === 'bayis_rishon' && c.x > 0 && c.x < 105 && c.z > 370 && c.z < 660) eastSlopeCount++;
              checkedInst++;
              for (const [u, v] of [[min.x, min.z], [max.x, min.z], [max.x, max.z], [min.x, max.z], [0, 0]]) {
                p.set(u, min.y, v).applyMatrix4(world);
                const fy = fine(p.x, p.z);
                const cy = coarse(p.x, p.z);
                assert.ok(!Number.isNaN(fy), `${era} ${qual} ${stdName}: missing FINE terrain hit under ${o.name} #${k} at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
                assert.ok(!Number.isNaN(cy), `${era} ${qual} ${stdName}: missing COARSE terrain hit under ${o.name} #${k} at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
                assert.ok(p.y <= fy + 0.02, `${era} ${qual} ${stdName}: ${o.name} #${k} floats ${(p.y - fy).toFixed(2)} m over FINE terrain at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
                assert.ok(p.y <= cy + 0.02, `${era} ${qual} ${stdName}: ${o.name} #${k} floats ${(p.y - cy).toFixed(2)} m over COARSE terrain at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
              }
            }
          });
        }
        setAmahScale(AMAH);
        if (era === 'bayis_rishon' && qual !== 'ultra_low') {
          assert.ok(eastSlopeCount >= 60, `Expected >= 60 East Slope checks in Bayis Rishon (${qual}), got ${eastSlopeCount}`);
        }
        return `${checkedInst} instance checks across 3 amah sizes${eastSlopeCount ? ` (${eastSlopeCount / 3} East Slope houses)` : ''}`;
      });
    }
  }

  await check('bayis_rishon: Ir David East Slope lanes (rishon-ir-david-lanes) & Ten Gezeiros podiums have 0 floating edges on fine & coarse terrain', async () => {
    const { fine, coarse } = getGroundLookups('bayis_rishon');
    city.setQuality('high');
    city.setEra('bayis_rishon');
    await city.ready;
    city.group.updateMatrixWorld(true);
    const p = new THREE.Vector3();
    let laneCells = 0;
    let gezeirosStoneChecked = 0;
    city.group.traverseVisible((o) => {
      if (!o.isMesh || o.isInstancedMesh) return;
      if (!/^rishon-ir-david-lanes|^ten-gezeiros-/.test(o.name)) return;
      if (/(?:-props|-roses|-earth)(?:@\d+)?$/.test(o.name)) return;
      if (/^rishon-ir-david-lanes/.test(o.name)) {
        const pos = o.geometry.attributes.position;
        const cols = new Map();
        for (let i = 0; i < pos.count; i++) {
          p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          const key = `${Math.round(p.x * 10)},${Math.round(p.z * 10)}`;
          const cur = cols.get(key);
          if (!cur) cols.set(key, { x: p.x, z: p.z, minY: p.y, maxY: p.y });
          else { cur.minY = Math.min(cur.minY, p.y); cur.maxY = Math.max(cur.maxY, p.y); }
        }
        for (const col of cols.values()) {
          if (col.maxY - col.minY < 0.5) continue;
          laneCells++;
          const fy = fine(col.x, col.z);
          const cy = coarse(col.x, col.z);
          assert.ok(!Number.isNaN(fy) && !Number.isNaN(cy), `Missing terrain hit under ${o.name} at (${col.x.toFixed(1)}, ${col.z.toFixed(1)})`);
          assert.ok(col.minY <= fy - 0.2, `${o.name} skirt hangs ${(col.minY - fy).toFixed(2)} m vs FINE terrain at (${col.x.toFixed(1)}, ${col.z.toFixed(1)})`);
          assert.ok(col.minY <= cy - 0.2, `${o.name} skirt hangs ${(col.minY - cy).toFixed(2)} m vs COARSE terrain at (${col.x.toFixed(1)}, ${col.z.toFixed(1)})`);
        }
      } else {
        const box = new THREE.Box3().setFromObject(o);
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          if (p.y > box.min.y + 0.25) continue;
          const fy = fine(p.x, p.z);
          const cy = coarse(p.x, p.z);
          assert.ok(!Number.isNaN(fy) && !Number.isNaN(cy), `Missing terrain hit under ${o.name} at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
          assert.ok(p.y <= fy - 0.5, `${o.name} podium bottom hangs ${(p.y - fy).toFixed(2)} m vs FINE terrain at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
          assert.ok(p.y <= cy - 0.5, `${o.name} podium bottom hangs ${(p.y - cy).toFixed(2)} m vs COARSE terrain at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
        }
        gezeirosStoneChecked++;
      }
    });
    assert.ok(laneCells >= 100, `Expected >= 100 grounded lane cells, got ${laneCells}`);
    assert.ok(gezeirosStoneChecked >= 5, `Expected >= 5 grounded Ten Gezeiros stone meshes, got ${gezeirosStoneChecked}`);
    return `${laneCells} lane skirt cells & ${gezeirosStoneChecked} Ten Gezeiros podiums verified`;
  });

  // =========================================================================
  console.log('\n2. Givati Moat Textured Bedrock Polish, Coarse Terrain Clearance & Ridge Pilgrims (M1, M2)');
  // =========================================================================
  await check('Givati Moat: textured limestone, 0 coarse floor penetration, aprons below fine & coarse terrain, 0 coplanar overlaps', () => {
    assert.ok(FIRST_TEMPLE_MOAT_DEPTH_M >= 9);
    const { fine, coarse } = getGroundLookups('bayis_rishon');
    const arch = buildFirstTempleArchaeology(materials);
    try {
      arch.group.position.z = 15;
      arch.group.updateMatrixWorld(true);
      const moatMeshes = [];
      arch.group.getObjectByName('givatiFirstTempleMoat').traverse((o) => {
        if (o.isMesh) moatMeshes.push(o);
      });
      assert.ok(moatMeshes.length >= 4, `Expected >= 4 material batches in Givati Moat, got ${moatMeshes.length}`);
      for (const mesh of moatMeshes) {
        const hex = mesh.material.color.getHex();
        assert.notEqual(hex, 0x5c5246, 'Old flat dark charcoal moat material must be replaced');
        assert.notEqual(hex, 0xb8aa8e, 'Old untextured plaster hillsideShoulder must be replaced');
      }
      // Verify 0.000 m coarse or fine carved terrain penetration into the moat floor across the entire trench + eastern seam
      const rc = new THREE.Raycaster();
      const checkFloorPt = (x, z) => {
        rc.set(new THREE.Vector3(x, 200, z), new THREE.Vector3(0, -1, 0));
        const hit = rc.intersectObjects(moatMeshes, false)[0];
        assert.ok(hit, `Missing moat floor hit at (${x}, ${z})`);
        const fy = fine(x, z), cy = coarse(x, z);
        assert.ok(!Number.isNaN(fy) && !Number.isNaN(cy), `Missing terrain lookup at (${x}, ${z})`);
        assert.ok(fy <= hit.point.y + 0.001, `Fine terrain penetrates moat floor by ${(fy - hit.point.y).toFixed(4)} m at (${x}, ${z})`);
        assert.ok(cy <= hit.point.y + 0.001, `Coarse terrain penetrates moat floor by ${(cy - hit.point.y).toFixed(4)} m at (${x}, ${z})`);
      };
      let floorSamples = 0;
      for (let x = -56; x <= 57; x += 2) {
        for (let z = 334; z <= 350; z += 2) {
          checkFloorPt(x, z);
          floorSamples++;
        }
      }
      // High-resolution eastern cliff-foot seam checks (explicitly covering (51.999, 335.655), (55.58, 338.2) & (55.5, 341))
      for (let x = 51; x <= 56; x += 0.5) {
        for (let z = 334.7; z <= 349.3; z += 0.5) {
          checkFloorPt(x, z);
          floorSamples++;
        }
      }
      for (const [ex, ez] of [[51.999, 335.655], [55.58, 338.2], [55.5, 341], [55.5, 341.5], [55.5, 342]]) {
        checkFloorPt(ex, ez);
        floorSamples++;
      }
      // Verify outer north (z = 315.1), south (z = 368.4, incl. (6, 368.4)), east terminal rim (x = 75.999),
      // AND west apron rim (x = -71.999, incl. (-71.999, 325.45)) tuck cleanly BELOW BOTH fine and coarse terrain!
      let apronSamples = 0;
      for (const zLip of [315.1, 368.4]) {
        for (const x of [-68, -54, -40, -20, 0, 6, 20, 36, 54, 65, 74]) {
          rc.set(new THREE.Vector3(x, 200, zLip), new THREE.Vector3(0, -1, 0));
          const hit = rc.intersectObjects(moatMeshes, false)[0];
          assert.ok(hit, `Missing moat apron hit at (${x}, ${zLip})`);
          const fy = fine(x, zLip), cy = coarse(x, zLip);
          assert.ok(!Number.isNaN(fy) && !Number.isNaN(cy), `Missing terrain lookup at (${x}, ${zLip})`);
          assert.ok(hit.point.y <= fy + 0.05, `Moat apron sticks ${(hit.point.y - fy).toFixed(2)} m above FINE terrain at (${x}, ${zLip})`);
          assert.ok(hit.point.y <= cy + 0.05, `Moat apron sticks ${(hit.point.y - cy).toFixed(2)} m above COARSE terrain at (${x}, ${zLip})`);
          apronSamples++;
        }
      }
      for (const zRim of [326, 330, 333.125, 338, 342, 348, 355, 358]) {
        rc.set(new THREE.Vector3(75.999, 200, zRim), new THREE.Vector3(0, -1, 0));
        const hit = rc.intersectObjects(moatMeshes, false)[0];
        assert.ok(hit, `Missing eastern terminal rim hit at (75.999, ${zRim})`);
        const fy = fine(75.999, zRim), cy = coarse(75.999, zRim);
        assert.ok(!Number.isNaN(fy) && !Number.isNaN(cy), `Missing terrain lookup at (75.999, ${zRim})`);
        assert.ok(hit.point.y <= fy + 0.05, `Eastern terminal rim sticks ${(hit.point.y - fy).toFixed(2)} m above FINE terrain at (75.999, ${zRim})`);
        assert.ok(hit.point.y <= cy + 0.05, `Eastern terminal rim sticks ${(hit.point.y - cy).toFixed(2)} m above COARSE terrain at (75.999, ${zRim})`);
        apronSamples++;
      }
      for (const zWest of [315.1, 320.0, 325.45, 358.55, 363.0, 368.4]) {
        rc.set(new THREE.Vector3(-71.999, 200, zWest), new THREE.Vector3(0, -1, 0));
        const hit = rc.intersectObjects(moatMeshes, false)[0];
        assert.ok(hit, `Missing western apron rim hit at (-71.999, ${zWest})`);
        const fy = fine(-71.999, zWest), cy = coarse(-71.999, zWest);
        assert.ok(!Number.isNaN(fy) && !Number.isNaN(cy), `Missing terrain lookup at (-71.999, ${zWest})`);
        assert.ok(hit.point.y <= fy + 0.05, `Western apron rim sticks ${(hit.point.y - fy).toFixed(2)} m above FINE terrain at (-71.999, ${zWest})`);
        assert.ok(hit.point.y <= cy + 0.05, `Western apron rim sticks ${(hit.point.y - cy).toFixed(2)} m above COARSE terrain at (-71.999, ${zWest})`);
        apronSamples++;
      }
      const { sites } = findCoplanarOverlaps(moatMeshes);
      assert.deepEqual(
        sites.map(({ area, meshes: [a, b], plane }) => `${a.name}/${b.name} ${(area * 1e4).toFixed(0)}cm² @ ${plane}`),
        [],
        'Givati Moat must have 0 coplanar overlaps',
      );
      return `${moatMeshes.length} batches, ${floorSamples} floor + ${apronSamples} apron/rim samples (0 penetration, 0 exposed lips), 0 coplanar`;
    } finally {
      for (const d of arch.disposables) d.dispose();
    }
  });

  await check('Bayis Rishon ridge pilgrims stand cleanly on actual bridge planks/sill, promenade & fine/coarse terrain (M2)', async () => {
    const { fine, coarse } = getGroundLookups('bayis_rishon');
    city.setQuality('high');
    city.setEra('bayis_rishon');
    await city.ready;
    city.group.updateMatrixWorld(true);
    const arch = buildFirstTempleArchaeology(materials);
    try {
      arch.group.position.z = 15;
      arch.group.updateMatrixWorld(true);
      const surfaces = [];
      arch.group.getObjectByName('givatiFirstTempleMoat').traverse((o) => { if (o.isMesh) surfaces.push(o); });
      const pave = city.group.getObjectByName('ir-david-rishon-pave');
      if (pave) surfaces.push(pave);
      // Collect ALL Bayis Rishon architectural & gatehouse solids for body/headroom clearance raycasting (0 enclosed/intersecting pilgrims!)
      const solidObstacles = [...surfaces];
      city.group.traverseVisible((o) => {
        if (!o.isMesh || o.isInstancedMesh) return;
        if (o === pave) return;
        if (/^(?:ir-david-rishon|rishon-|beis-hamelech)/.test(o.name)) solidObstacles.push(o);
      });
      const rc = new THREE.Raycaster();
      const local = new THREE.Matrix4(), world = new THREE.Matrix4();
      const pos = new THREE.Vector3();
      const invSqrt2 = Math.SQRT1_2;
      const bodyRays = [
        new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0),
        new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1),
        new THREE.Vector3(invSqrt2, 0, invSqrt2), new THREE.Vector3(-invSqrt2, 0, invSqrt2),
        new THREE.Vector3(invSqrt2, 0, -invSqrt2), new THREE.Vector3(-invSqrt2, 0, -invSqrt2),
      ];
      let checked = 0;
      let maxErr = 0;
      const pilgrimMeshes = [];
      city.group.traverse((o) => {
        if (o.isInstancedMesh && (o.name === 'city-pilgrim-stream-ridge' || o.name === 'city-pilgrim-stream-ridge-women')) {
          pilgrimMeshes.push(o);
        }
      });
      assert.equal(pilgrimMeshes.length, 2, `Expected 2 ridge pilgrim InstancedMeshes, got ${pilgrimMeshes.length}`);
      for (const mesh of pilgrimMeshes) {
        const name = mesh.name;
        for (let k = 0; k < mesh.count; k++) {
          mesh.getMatrixAt(k, local);
          world.multiplyMatrices(mesh.matrixWorld, local);
          pos.setFromMatrixPosition(world);
          const fineY = fine(pos.x, pos.z);
          const coarseY = coarse(pos.x, pos.z);
          assert.ok(!Number.isNaN(fineY) && !Number.isNaN(coarseY), `Missing fine/coarse terrain under ${name} #${k} at (${pos.x.toFixed(1)}, ${pos.z.toFixed(1)})`);
          // Raycast from just above the pilgrim's waist/chest down to the actual bridge/promenade surface
          // AND compare against BOTH fine & coarse rendered terrain!
          rc.set(new THREE.Vector3(pos.x, pos.y + 2.2, pos.z), new THREE.Vector3(0, -1, 0));
          const hits = rc.intersectObjects(surfaces, false).filter((h) => h.point.y <= pos.y + 2.0);
          const builtY = hits.length ? hits[0].point.y : -Infinity;
          const supportFine = Math.max(builtY, fineY);
          const supportCoarse = Math.max(builtY, coarseY);
          const errFine = pos.y - supportFine;
          const errCoarse = pos.y - supportCoarse;
          maxErr = Math.max(maxErr, Math.abs(errFine), Math.abs(errCoarse));
          assert.ok(
            Math.abs(errFine) <= 0.14,
            `${name} #${k} at (${pos.x.toFixed(1)}, ${pos.z.toFixed(1)}) has ${errFine.toFixed(3)} m vertical error vs FINE support (${supportFine.toFixed(2)})`,
          );
          assert.ok(
            Math.abs(errCoarse) <= 0.14,
            `${name} #${k} at (${pos.x.toFixed(1)}, ${pos.z.toFixed(1)}) has ${errCoarse.toFixed(3)} m vertical error vs COARSE support (${supportCoarse.toFixed(2)})`,
          );
          // Body & headroom clearance: 0..2.5 m directly above feet must NOT hit or lie inside any gatehouse/city solid!
          rc.set(new THREE.Vector3(pos.x, pos.y + 0.08, pos.z), new THREE.Vector3(0, 1, 0));
          const upHit = rc.intersectObjects(solidObstacles, false)[0];
          assert.ok(
            !upHit || upHit.distance >= 2.42,
            `${name} #${k} at (${pos.x.toFixed(1)}, ${pos.y.toFixed(2)}, ${pos.z.toFixed(1)}) has obstructed headroom (${upHit?.distance.toFixed(2)} m to ${upHit?.object.name})`,
          );
          // Also raycast downward from 2.5 m above feet to catch pilgrims enclosed inside downward-invisible top caps (front-face hit between +0.12 and +2.5 m)
          rc.set(new THREE.Vector3(pos.x, pos.y + 2.5, pos.z), new THREE.Vector3(0, -1, 0));
          const downEnc = rc.intersectObjects(solidObstacles, false).find((h) => h.point.y > pos.y + 0.12);
          assert.ok(
            !downEnc,
            `${name} #${k} at (${pos.x.toFixed(1)}, ${pos.y.toFixed(2)}, ${pos.z.toFixed(1)}) is enclosed/intersecting solid ${downEnc?.object.name} at y=${downEnc?.point.y.toFixed(2)}`,
          );
          // Horizontal lower-body & torso clearance (0.28 m radius at ankle/knee/chest/head heights, incl. bridge plank risers)
          for (const hOff of [0.10, 0.22, 0.35, 1.0, 1.65]) {
            for (const dir of bodyRays) {
              rc.set(new THREE.Vector3(pos.x, pos.y + hOff, pos.z), dir);
              const sideHit = rc.intersectObjects(solidObstacles, false)[0];
              assert.ok(
                !sideHit || sideHit.distance >= 0.28,
                `${name} #${k} at (${pos.x.toFixed(1)}, ${pos.z.toFixed(1)}) h=${hOff} intersects solid ${sideHit?.object.name} at ${sideHit?.distance.toFixed(2)} m`,
              );
            }
          }
          checked++;
        }
      }
      assert.ok(checked === 140, `Expected 140 ridge pilgrims checked, got ${checked}`);
      return `${checked} ridge pilgrims verified on fine & coarse terrain (max error ${(maxErr * 100).toFixed(1)} cm, 0 buried/floating, 0 enclosed/obstructed)`;
    } finally {
      for (const d of arch.disposables) d.dispose();
    }
  });

  // =========================================================================
  console.log('\n3. Bayis Sheni Western Valley, Wilson Arch (All 3 Amah), Frontage & Tyropoeon Lane (H3, H4, H5)');
  // =========================================================================
  const local = new THREE.Matrix4();
  const world = new THREE.Matrix4();
  const v3 = new THREE.Vector3();

  for (const qual of ['high', 'low', 'ultra_low']) {
    await check(`bayis_sheni (${qual}): Western Valley populated, 0 full-footprint Wilson Arch/wall overlaps across all 3 amah sizes (H3)`, async () => {
      city.setQuality(qual);
      city.setEra('bayis_sheni');
      await city.ready;

      let coreCount48 = 0;
      let frontage48 = 0;
      let frontage576 = 0;

      for (const [stdName, meters] of AMAH_SIZES) {
        setAmahScale(meters);
        city.group.updateMatrixWorld(true);
        const wilsonOBB = wilsonViaductOBBs[stdName];
        const xystusOBB = obbFromRect(-448, 40, 62, 142, 0);

        city.group.traverseVisible((o) => {
          if (!o.isInstancedMesh) return;
          if (!/houses|mansions|villas/.test(o.name)) return;
          for (let k = 0; k < o.count; k++) {
            o.getMatrixAt(k, local);
            world.multiplyMatrices(o.matrixWorld, local);
            v3.setFromMatrixPosition(world);
            if (meters === AMAH) {
              if (o.name.startsWith('sheni-western-wall-frontage-houses')) frontage48++;
              if (v3.x >= -414 && v3.x <= -145 && v3.z >= -26 && v3.z <= 128) coreCount48++;
            } else if (meters === AMAH_STANDARDS.chazon_ish.meters) {
              if (o.name.startsWith('sheni-western-wall-frontage-houses')) frontage576++;
            }
            const obb = obbFromInstance(o, k, 0.05);
            // Full rotated footprint vs scaled Wilson's Arch viaduct, parapets & ramp (all 3 amah sizes!)
            assert.ok(
              !obbIntersects(obb, wilsonOBB),
              `${qual} ${stdName}: ${o.name} #${k} rotated footprint intersects Wilson's Arch viaduct at (${v3.x.toFixed(1)}, ${v3.z.toFixed(1)})`,
            );
            // Full rotated footprint vs Herodian Western Wall & Great Street + Hasmonean Xystus
            for (const [px, pz] of obb.corners) {
              const wallX = -161.5 - (meters - AMAH) * 213;
              if (pz > -296 && pz < 294) {
                assert.ok(px <= wallX - 10, `${qual} ${stdName}: ${o.name} #${k} corner clips Western Wall/Great Street at (${px.toFixed(1)}, ${pz.toFixed(1)})`);
              }
              if (pz > 192 && pz < 292) {
                assert.ok(px <= -225 || px >= -130, `${qual} ${stdName}: ${o.name} #${k} clips Robinson's Arch at (${px.toFixed(1)}, ${pz.toFixed(1)})`);
              }
            }
            if (!o.name.startsWith('upper_city_houses')) {
              assert.ok(!obbIntersects(obb, xystusOBB), `${qual} ${stdName}: ${o.name} #${k} overlaps Hasmonean Court/Xystus at (${v3.x.toFixed(1)}, ${v3.z.toFixed(1)})`);
            }
          }
        });
      }
      setAmahScale(AMAH);

      if (qual === 'ultra_low') {
        assert.ok(coreCount48 >= 20, `ultra_low: expected >= 20 Western Valley fallback houses, got ${coreCount48}`);
      } else {
        assert.ok(coreCount48 >= 35, `${qual}: expected >= 35 Western Valley house units in x∈[-414,-145], z∈[-26,128], got ${coreCount48}`);
        assert.ok(frontage48 >= 6, `${qual}: expected >= 6 Western Wall frontage pairs at 0.48 m, got ${frontage48}`);
        assert.equal(frontage576, 0, `${qual}: Western Wall frontage strip must hide at 0.576 m`);
      }
      return `${coreCount48} units in core Western Valley gap${frontage48 ? `, ${frontage48} frontage pairs (0 at 0.576 m)` : ''}`;
    });
  }

  await check('bayis_sheni: 0 frontage-vs-quarter SAT overlaps (H4), full 5.2 m clear Tyropoeon lane & flush crossroads paving (H5)', async () => {
    city.setQuality('high');
    city.setEra('bayis_sheni');
    await city.ready;
    city.group.updateMatrixWorld(true);

    const frontageOBBs = [];
    const otherHouseOBBs = [];
    const stallOBBs = [];
    const streetMeshes = [];
    city.group.traverseVisible((o) => {
      if (o.isMesh && o.name.startsWith('sheni-streets')) streetMeshes.push(o);
      if (!o.isInstancedMesh) return;
      if (o.name.startsWith('sheni-western-wall-frontage-houses')) {
        for (let k = 0; k < o.count; k++) frontageOBBs.push(obbFromInstance(o, k, 0.02));
      } else if (/^sheni-(?:northern-quarter|lower-city|upper-city|western-valley)-/.test(o.name)) {
        for (let k = 0; k < o.count; k++) otherHouseOBBs.push(obbFromInstance(o, k, 0.02));
      } else if (o.name.startsWith('sheni-market-stalls')) {
        for (let k = 0; k < o.count; k++) stallOBBs.push(obbFromInstance(o, k, 0.02));
      }
    });

    // Guard against filter regression: Northern Quarter houses MUST be included!
    assert.ok(
      otherHouseOBBs.some((h) => h.name.startsWith('sheni-northern-quarter-houses')),
      'H4 filter bug: sheni-northern-quarter-houses must be included in quarter OBB check',
    );

    // H4: 0 SAT overlaps between frontage houses and Northern/Lower/Upper/Western Valley houses & mansions
    for (const f of frontageOBBs) {
      for (const h of otherHouseOBBs) {
        assert.ok(
          !obbIntersects(f, h),
          `H4 overlap: ${f.name}#${f.k} intersects ${h.name}#${h.k} near (${((f.x0 + f.x1) / 2).toFixed(1)}, ${((f.z0 + f.z1) / 2).toFixed(1)})`,
        );
      }
    }

    // H5: Full 5.2 m clear corridor along the North-South Tyropoeon lane (x = -238, z ∈ [-192, 78])
    const laneOBB = obbFromSegment(-238, -192, -238, 78, 2.6); // full 5.2 m lane width
    for (const s of stallOBBs) {
      assert.ok(
        !obbIntersects(s, laneOBB),
        `H5 stall obstruction: ${s.name}#${s.k} blocks 5.2 m North-South Tyropoeon lane at (${((s.x0 + s.x1) / 2).toFixed(1)}, ${((s.z0 + s.z1) / 2).toFixed(1)})`,
      );
    }
    for (const h of [...frontageOBBs, ...otherHouseOBBs]) {
      assert.ok(
        !obbIntersects(h, laneOBB),
        `H5 house obstruction: ${h.name}#${h.k} blocks 5.2 m North-South Tyropoeon lane at (${((h.x0 + h.x1) / 2).toFixed(1)}, ${((h.z0 + h.z1) / 2).toFixed(1)})`,
      );
    }

    // H5: 0 unpaved gaps across z ∈ [-4.0, +4.0] at the (-238, 0) crossroads (explicitly testing z = ±2.90, ±3.00)
    const rcCross = new THREE.Raycaster();
    for (const cx of [-238, -237.91]) {
      for (let cz = -4.0; cz <= 4.01; cz += 0.1) {
        rcCross.set(new THREE.Vector3(cx, 100, cz), new THREE.Vector3(0, -1, 0));
        const hit = rcCross.intersectObjects(streetMeshes, false)[0];
        assert.ok(hit, `H5 unpaved crossroads gap at (${cx.toFixed(2)}, ${cz.toFixed(2)})`);
      }
    }

    // H5: 0 coplanar/duplicate paving faces at the (-238, 0) Tyropoeon crossroads
    const dupPaving = findSameMaterialCoplanarOverlaps(streetMeshes, [-255, -220, -18, 18]);
    assert.deepEqual(dupPaving, [], `Overlapping paving faces at (-238, 0) intersection: ${dupPaving.join('; ')}`);

    return `${frontageOBBs.length} frontage × ${otherHouseOBBs.length} quarter OBBs (incl. Northern Quarter, 0 overlaps), ${stallOBBs.length} stalls clear of full 5.2 m lane, 0 gaps & 0 overlaps at crossroads`;
  });

  // =========================================================================
  console.log('\n4. The Ten Gezeiros of Jerusalem — Canonical Bava Kamma 82b, Pass #55, 6-Lang Parity & 3D Spatial Checks (H1, H2, M3, M4, M5, L2, L3)');
  // =========================================================================
  await check('TEN_GEZEIROS catalog: canonical 10 Bava Kamma 82b + 3 related Rambam/Tosefta, 6 langs, 0 Pass #55/Latin/forbidden', () => {
    assert.equal(TEN_GEZEIROS.length, 10, `Expected exact 10 canonical Bava Kamma 82b items, got ${TEN_GEZEIROS.length}`);
    assert.equal(RELATED_JERUSALEM_ENACTMENTS.length, 3, `Expected 3 related Rambam/Tosefta items, got ${RELATED_JERUSALEM_ENACTMENTS.length}`);
    assert.equal(ALL_JERUSALEM_ENACTMENTS.length, 13);

    // H2: Verify exact canonical 10 Bavli Bava Kamma 82b entries including Eglah Arufah, Ir HaNidachas, House Negaim
    const canonicalIds = TEN_GEZEIROS.map((e) => e.id);
    for (const reqId of ['no_permanent_sale', 'no_eglah_arufah', 'no_ir_hanidachas', 'no_house_negaim', 'no_overhanging_projections', 'no_dunghills_inside_walls', 'no_kilns_inside_walls', 'no_gardens_except_ginas_veradim', 'no_raising_chickens', 'no_corpse_overnight']) {
      assert.ok(canonicalIds.includes(reqId), `Missing canonical Bavli 82b item: ${reqId}`);
    }
    for (const e of TEN_GEZEIROS) assert.equal(e.sourceList, 'bavli_bk_82b');
    for (const e of RELATED_JERUSALEM_ENACTMENTS) assert.equal(e.sourceList, 'rambam_tosefta_arn');

    // H2: Tomb exception must NOT cite Bava Kamma 82b directly, and must cite Tosefta Bava Basra & Radvaz
    const graves = TEN_GEZEIROS_MAP.no_graves_except_david_chuldah;
    assert.ok(!graves.citations.some((c) => /Bava Kamma/i.test(c.work)), 'Tomb exception must not be attributed directly to Bava Kamma 82b');
    // H2: Ir HaNidachas must cite Bava Kamma 82b directly (not Sanhedrin 16b); no_corpse_overnight transmits gemara without stated Bavli reason
    const irNidachas = TEN_GEZEIROS_MAP.no_ir_hanidachas;
    assert.ok(!irNidachas.citations.some((c) => /Sanhedrin/i.test(c.work)), 'Ir HaNidachas must not misapply Sanhedrin 16b');
    assert.ok(!/Sanhedrin/i.test(irNidachas.halachah.en), 'Ir HaNidachas English halachah must cite Bava Kamma 82b, not Sanhedrin 16b');
    const overnight = TEN_GEZEIROS_MAP.no_corpse_overnight;
    assert.ok(/received tradition|gemara/i.test(overnight.rationale.en), 'no_corpse_overnight EN must state received tradition (gemara)');
    assert.ok(overnight.rationale.he.includes('גמרא'), 'no_corpse_overnight HE must state גמרא');
    assert.ok(overnight.rationale.yi.includes('גמרא'), 'no_corpse_overnight YI must state גמרא');
    assert.ok(!/commentator|מפרש|commentateur|комментатор|comentarista/i.test(Object.values(overnight.rationale).join(' ')), 'no_corpse_overnight rationale must not add uncited later-commentators clauses');
    assert.ok(graves.citations.some((c) => /Tosefta Bava Basra/i.test(c.work)), 'Tomb exception must cite Tosefta Bava Basra 1:11');
    assert.ok(graves.citations.some((c) => /Radvaz/i.test(c.work)), 'Tomb exception must reconcile Radvaz on Beis HaBechirah 7:14');

    // M4: Spanish chickens entry must include Kohanim across Eretz Yisrael; Yiddish graves must mention Chuldah
    assert.ok(/Cohanim/i.test(TEN_GEZEIROS_MAP.no_raising_chickens.halachah.es), 'Spanish chickens halachah must include Kohanim prohibition across Eretz Yisrael');
    assert.ok(/חולדה/.test(graves.rationale.yi), 'Yiddish graves rationale must include Chuldah');
    assert.ok(!/only the skins/i.test(TEN_GEZEIROS_MAP.no_permanent_sale.rationale.en), 'English Yoma 12a rationale must not overstate "only the skins"');

    // M5: Era-specific anchors match Bayis Rishon vs Bayis Sheni
    assert.deepEqual(gezeirahAnchorForEra(TEN_GEZEIROS_MAP.no_dunghills_inside_walls, 'bayis_rishon'), [-26, 706]);
    assert.deepEqual(gezeirahAnchorForEra(TEN_GEZEIROS_MAP.no_dunghills_inside_walls, 'bayis_sheni'), [-82, 916]);
    assert.ok(insideCityWalls('bayis_rishon', ...gezeirahAnchorForEra(TEN_GEZEIROS_MAP.no_overhanging_projections, 'bayis_rishon')), 'Bayis Rishon projections anchor must lie inside Bayis Rishon walls');
    assert.ok(insideCityWalls('bayis_rishon', ...gezeirahAnchorForEra(TEN_GEZEIROS_MAP.no_metzora_ger_toshav_and_sanctity, 'bayis_rishon'), 4), 'Bayis Rishon sanctity anchor must sit on Bayis Rishon boundary');

    // H1: Pass #55 reverence check + 6-language purity + 0 forbidden refs
    const srcText = fs.readFileSync(new URL('../src/data/tenGezeiros.ts', import.meta.url), 'utf8');
    const badHe = /אלוה|אלהים|מיהוה|לאדנינו|אלק(?!נה)/;
    const badEn = /\bGod\b/;
    srcText.split('\n').forEach((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return;
      assert.ok(!badHe.test(line), `Pass #55 badHe violation at tenGezeiros.ts:${idx + 1}: ${trimmed}`);
      assert.ok(!badEn.test(line), `Pass #55 badEn violation at tenGezeiros.ts:${idx + 1}: ${trimmed}`);
    });

    const langs = ['en', 'he', 'yi', 'fr', 'ru', 'es'];
    const forbidden = /Sefaria|Septuagint|10-step|ten-step/i;
    for (const entry of ALL_JERUSALEM_ENACTMENTS) {
      assert.equal(entry.sourceId, 'ten_laws_jerusalem');
      assert.ok(SOURCE_MAP[entry.sourceId] && SOURCE_CERTAINTY[entry.sourceId]);
      assert.ok(entry.citations.length >= 2);
      for (const field of ['title', 'halachah', 'rationale', 'visualDemo']) {
        for (const lang of langs) {
          const val = entry[field][lang];
          assert.ok(typeof val === 'string' && val.trim().length > 8, `${entry.id}.${field}.${lang} must be non-empty`);
          assert.ok(!forbidden.test(val), `${entry.id}.${field}.${lang} contains forbidden reference`);
          if (lang === 'he' || lang === 'yi') {
            assert.ok(!/[A-Za-z]/.test(val), `${entry.id}.${field}.${lang} must have 0 Latin chars, got: ${val}`);
          }
        }
      }
    }
    return `10 Bavli 82b + 3 related Rambam/Tosefta × 6 langs verified (0 Pass #55 / Latin / forbidden)`;
  });

  await check('Ten Gezeiros 3D spatial invariants, grounded entry stairs (M3), grounded poultry (L3) & 0 duplicate faces (L2)', async () => {
    const gv = TEN_GEZEIROS_SITES.ginasVeradim;
    assert.ok(insideCityWalls('bayis_sheni', gv.x, gv.z), 'Ginas Veradim must be inside Bayis Sheni walls');
    assert.ok(insideCityWalls('bayis_rishon', gv.x, gv.z), 'Ginas Veradim must be inside Bayis Rishon walls');

    const kilns = [TEN_GEZEIROS_SITES.pottersKilnWest, TEN_GEZEIROS_SITES.pottersKilnCenter, TEN_GEZEIROS_SITES.pottersKilnEast];
    for (const k of kilns) {
      assert.ok(!insideCityWalls('bayis_sheni', k.x, k.z, 10), `Kiln ${k.id} must be >= 10 m outside Bayis Sheni walls`);
      assert.ok(!insideCityWalls('bayis_rishon', k.x, k.z, 10), `Kiln ${k.id} must be >= 10 m outside Bayis Rishon walls`);
    }
    assert.ok(!insideCityWalls('bayis_sheni', TEN_GEZEIROS_SITES.refuseTerraceSheni.x, TEN_GEZEIROS_SITES.refuseTerraceSheni.z, 10));
    assert.ok(!insideCityWalls('bayis_rishon', TEN_GEZEIROS_SITES.refuseTerraceRishon.x, TEN_GEZEIROS_SITES.refuseTerraceRishon.z, 10));

    for (const t of [TEN_GEZEIROS_SITES.kivreiBeisDavid, TEN_GEZEIROS_SITES.keverChuldah]) {
      assert.ok(insideCityWalls('bayis_sheni', t.x, t.z), `${t.id} must be inside Bayis Sheni walls`);
      assert.ok(insideCityWalls('bayis_rishon', t.x, t.z), `${t.id} must be inside Bayis Rishon walls`);
    }
    for (const t of [TEN_GEZEIROS_SITES.outerTombsKidron, TEN_GEZEIROS_SITES.outerTombsHinnom, TEN_GEZEIROS_SITES.outerTombsNorth]) {
      assert.ok(!insideCityWalls('bayis_sheni', t.x, t.z, 10), `Extra-mural tomb ${t.id} must be outside Bayis Sheni walls`);
    }
    assert.ok(!insideCityWalls('bayis_sheni', TEN_GEZEIROS_SITES.outerPoultryFarmstead.x, TEN_GEZEIROS_SITES.outerPoultryFarmstead.z, 10));

    const courts = [TEN_GEZEIROS_SITES.pilgrimCourtWestValley, TEN_GEZEIROS_SITES.pilgrimCourtTyropoeonNorth, TEN_GEZEIROS_SITES.pilgrimCourtWestQuarter];
    for (const c of courts) {
      assert.ok(insideCityWalls('bayis_sheni', c.x, c.z), `Pilgrim court ${c.id} must be inside Bayis Sheni walls`);
      assert.ok(!nearCityWall(c.x, c.z, 8, ['bayis_sheni']), `Pilgrim court ${c.id} must stay clear of walls`);
    }

    city.setQuality('high');
    city.setEra('bayis_sheni');
    await city.ready;
    city.group.updateMatrixWorld(true);

    const meshes = [];
    city.group.traverseVisible((o) => { if (o.isMesh && o.name.startsWith('ten-gezeiros-')) meshes.push(o); });

    // L2: 0 duplicate/coplanar same-material faces on ALL Ten Gezeiros stone/prop meshes (especially Ginas Veradim!)
    const sameMatDups = findSameMaterialCoplanarOverlaps(meshes);
    assert.deepEqual(sameMatDups, [], `Duplicate coplanar faces in Ten Gezeiros meshes: ${sameMatDups.join('; ')}`);

    // M3: Verify every intra-mural entrance (all 3 Pilgrim Courts + Kever Chuldah + Ginas Veradim + Kivrei Beis David)
    // meets BOTH fine and coarse rendered terrain with grounded stone steps (requiring non-missing stair hits on any drop > 0.22 m)!
    const { fine: fineSheni, coarse: coarseSheni } = getGroundLookups('bayis_sheni');
    const rc = new THREE.Raycaster();
    const stoneMeshes = meshes.filter((m) => /stone|david|chuldah/.test(m.name));
    for (const site of [gv, TEN_GEZEIROS_SITES.kivreiBeisDavid, TEN_GEZEIROS_SITES.keverChuldah, ...courts]) {
      const cos = Math.cos(site.yaw), sin = Math.sin(site.yaw);
      const toW = (u, v) => [site.x + u * cos + v * sin, site.z - u * sin + v * cos];
      const [tx, tz] = toW(0, site.d / 2 - 0.15);
      rc.set(new THREE.Vector3(tx, 300, tz), new THREE.Vector3(0, -1, 0));
      const threshHit = rc.intersectObjects(stoneMeshes, false)[0];
      assert.ok(threshHit, `M3 missing doorway threshold mesh hit on ${site.id} at (${tx.toFixed(1)}, ${tz.toFixed(1)})`);
      const floorY = threshHit.point.y;
      const [ox0, oz0] = toW(0, site.d / 2 + 0.15);
      const fy0 = fineSheni(ox0, oz0), cy0 = coarseSheni(ox0, oz0);
      assert.ok(!Number.isNaN(fy0) && !Number.isNaN(cy0), `M3 missing terrain lookup outside ${site.id}`);
      const needsSteps = floorY - Math.min(fy0, cy0) > 0.22;
      let sawExteriorStep = false;
      for (const [gridLabel, gridFn] of [['FINE', fineSheni], ['COARSE', coarseSheni]]) {
        let prevY = floorY;
        let metGround = false;
        for (let off = 0.15; off <= 5.2; off += 0.30) {
          const [wx, wz] = toW(0, site.d / 2 + off);
          const gy = gridFn(wx, wz);
          assert.ok(!Number.isNaN(gy), `M3 missing ${gridLabel} terrain at (${wx.toFixed(1)}, ${wz.toFixed(1)})`);
          rc.set(new THREE.Vector3(wx, gy + 30, wz), new THREE.Vector3(0, -1, 0));
          const hit = rc.intersectObjects(stoneMeshes, false)[0];
          if (hit && hit.point.y > gy + 0.05) sawExteriorStep = true;
          const curY = hit ? Math.max(hit.point.y, gy) : gy;
          const drop = prevY - curY;
          assert.ok(drop <= 0.30, `M3 ${gridLabel} doorway drop ${drop.toFixed(2)} m (> 0.30 m) outside ${site.id} at off=${off.toFixed(2)} (${wx.toFixed(1)}, ${wz.toFixed(1)})`);
          prevY = curY;
          if (!hit || hit.point.y <= gy + 0.26) { metGround = true; break; }
        }
        assert.ok(metGround, `M3 entrance stairs of ${site.id} never reached ${gridLabel} terrain within 5.2 m`);
      }
      if (needsSteps) {
        assert.ok(sawExteriorStep, `M3 ${site.id} has ${(floorY - Math.min(fy0, cy0)).toFixed(2)} m drop on rendered terrain but emitted NO exterior threshold steps`);
      }
    }

    // L3: Verify EVERY individual extra-mural poultry bird's feet rest directly on the podium floor (0 floating birds!)
    const poultryStone = city.group.getObjectByName('ten-gezeiros-outer-poultry-stone');
    const poultryProps = city.group.getObjectByName('ten-gezeiros-outer-poultry-props');
    assert.ok(poultryStone && poultryProps, 'Missing outer poultry meshes');
    const farm = TEN_GEZEIROS_SITES.outerPoultryFarmstead;
    rc.set(new THREE.Vector3(farm.x, 200, farm.z), new THREE.Vector3(0, -1, 0));
    const podiumY = rc.intersectObject(poultryStone, false)[0]?.point.y;
    assert.ok(Number.isFinite(podiumY), 'Missing poultry podium hit');
    const birdLocalCoords = [
      [1.8, -0.8], [2.9, -0.3], [3.7, -1.2], [1.2, 1.4],
      [2.5, 1.9], [3.9, 1.1], [-1.4, 1.6], [-2.8, 2.2],
    ];
    const cosF = Math.cos(farm.yaw), sinF = Math.sin(farm.yaw);
    const pAttr = poultryProps.geometry.attributes.position;
    const vp = new THREE.Vector3();
    for (let bi = 0; bi < birdLocalCoords.length; bi++) {
      const [bx, bz] = birdLocalCoords[bi];
      const wx = farm.x + bx * cosF + bz * sinF;
      const wz = farm.z - bx * sinF + bz * cosF;
      let birdMinY = Infinity;
      let birdVerts = 0;
      for (let vi = 0; vi < pAttr.count; vi++) {
        vp.fromBufferAttribute(pAttr, vi).applyMatrix4(poultryProps.matrixWorld);
        if (Math.hypot(vp.x - wx, vp.z - wz) <= 0.14) {
          birdVerts++;
          if (vp.y < birdMinY) birdMinY = vp.y;
        }
      }
      assert.ok(birdVerts >= 8, `L3 missing feet geometry for poultry bird #${bi} at (${wx.toFixed(1)}, ${wz.toFixed(1)})`);
      assert.ok(
        Math.abs(birdMinY - podiumY) <= 0.02,
        `L3 poultry bird #${bi} floats ${(birdMinY - podiumY).toFixed(3)} m above podium (${podiumY.toFixed(2)})`,
      );
    }

    // M3 + H4: Verify 0 houses overlap the FULL rotated footprint of any intra-mural Ten Gezeiros site + entry stairs
    const reservedOBBs = [gv, TEN_GEZEIROS_SITES.kivreiBeisDavid, TEN_GEZEIROS_SITES.keverChuldah, ...courts].flatMap((s) => {
      const stepOff = s.d / 2 + 1.5;
      return [
        { id: s.id, obb: obbFromRect(s.x, s.z, s.w, s.d, s.yaw) },
        { id: `${s.id}-steps`, obb: obbFromRect(s.x + stepOff * Math.sin(s.yaw), s.z + stepOff * Math.cos(s.yaw), 3.6, 2.8, s.yaw) },
      ];
    });
    city.group.traverseVisible((o) => {
      if (!o.isInstancedMesh || !/house|mansion/.test(o.name)) return;
      for (let k = 0; k < o.count; k++) {
        const obb = obbFromInstance(o, k, 0.02);
        for (const r of reservedOBBs) {
          assert.ok(!obbIntersects(obb, r.obb), `${o.name} #${k} rotated footprint overlaps reserved Ten Gezeiros site ${r.id}`);
        }
      }
    });

    // Verify 0 trees inside walls across all 3 walled eras
    const plantLayers = ['olives-near', 'olives-near-gnarled', 'olives-far', 'cypress-near', 'cypress-far', 'maquis-scrub'];
    for (const era of ANCIENT_ERAS) {
      city.setEra(era);
      await city.ready;
      let intraTrees = 0;
      for (const layerName of plantLayers) {
        const grp = land.group.getObjectByName(layerName);
        if (!grp) continue;
        for (const child of grp.children) {
          const arr = child.instanceMatrix?.array;
          if (!arr) continue;
          for (let i = 0; i < arr.length; i += 16) {
            if (arr[i + 13] > -150 && insideCityWalls(era, arr[i + 12], arr[i + 14])) intraTrees++;
          }
        }
      }
      assert.equal(intraTrees, 0, `${era}: found ${intraTrees} trees/shrubs inside city walls`);
    }

    return `${meshes.length} Ten Gezeiros meshes, 0 duplicate faces, 6/6 entrances grounded, poultry grounded, 0 intra-mural trees, 0 OBB overlaps`;
  });

  // =========================================================================
  console.log('\n5. Budget Caps, Scaled EAVE <= 0.070 m (L1), Coplanar Overlaps & GPU Disposal');
  // =========================================================================
  for (const era of ANCIENT_ERAS) {
    await check(`${era}: cityMeshes budget (<= 110 meshes, <= 180k tris, <= 180 m AABB), scaled EAVE <= 0.070 m (L1), 0 coplanar overlaps`, async () => {
      city.setQuality('high');
      city.setEra(era);
      await city.ready;
      city.group.updateMatrixWorld(true);

      assert.ok(EAVE <= 0.065, `Base EAVE (${EAVE}) must leave margin so 1.08× scaled houses stay <= 0.070 m`);
      const cityMeshes = [];
      let tris = 0;
      let worstOverhang = 0;
      city.group.traverseVisible((o) => {
        if (!o.isMesh || !o.userData.cityLayer) return;
        cityMeshes.push(o);
        assert.ok(o.geometry.index, `${era}: ${o.name} must be indexed`);
        assert.equal(o.castShadow, false, `${era}: ${o.name} castShadow must be false`);
        assert.equal(o.userData.neverCastsShadow, true, `${era}: ${o.name} neverCastsShadow must be true`);
        assert.equal(o.material.side, THREE.FrontSide, `${era}: ${o.name} must be FrontSide`);
        assert.ok('TB_NO_POINT_LIGHTS' in (o.material.defines ?? {}), `${era}: ${o.name} missing TB_NO_POINT_LIGHTS`);
        const box = new THREE.Box3().setFromObject(o);
        assert.ok(
          Math.max(box.max.x - box.min.x, box.max.z - box.min.z) <= 180,
          `${era}: ${o.name} exceeds 180 m AABB (${(box.max.x - box.min.x).toFixed(0)} × ${(box.max.z - box.min.z).toFixed(0)} m)`,
        );
        tris += (o.geometry.index.count / 3) * (o.isInstancedMesh ? o.count : 1);

        // L1: Strict scaled overhang check <= 0.070 m (< 1 tefach = 0.080 m)
        if (o.isInstancedMesh && /houses|mansions|stalls/.test(o.name)) {
          const at = o.geometry.getAttribute('position');
          const scales = Array.from({ length: o.count }, (_, k) => {
            o.getMatrixAt(k, local);
            return new THREE.Vector3().setFromMatrixScale(local);
          });
          const maxScale = Math.max(...scales.map(({ x, z }) => Math.max(x, z)));
          let deep = Infinity;
          for (let i = 0; i < at.count; i++) deep = Math.min(deep, at.getY(i));
          const foot = new THREE.Box2(), high = new THREE.Box2();
          for (let i = 0; i < at.count; i++) {
            const pt = new THREE.Vector2(at.getX(i), at.getZ(i));
            if (at.getY(i) < deep + 1e-3) foot.expandByPoint(pt);
            if (at.getY(i) * scales[0].y > 1.8) high.expandByPoint(pt);
          }
          const out = Math.max(foot.min.x - high.min.x, high.max.x - foot.max.x, foot.min.y - high.min.y, high.max.y - foot.max.y) * maxScale;
          worstOverhang = Math.max(worstOverhang, out);
          assert.ok(out <= 0.070, `${era}: ${o.name} scaled overhang ${(out * 1000).toFixed(1)} mm exceeds 70 mm cap`);
        }
      });

      assert.ok(cityMeshes.length <= 110, `${era}: ${cityMeshes.length} meshes exceeds 110 cap`);
      assert.ok(tris <= 180000, `${era}: ${Math.round(tris)} tris exceeds 180,000 cap`);

      const gezeirosMeshes = cityMeshes.filter((m) => m.name.startsWith('ten-gezeiros-'));
      const { sites } = findCoplanarOverlaps(gezeirosMeshes);
      assert.deepEqual(
        sites.map(({ area, meshes: [a, b], plane }) => `${a.name}/${b.name} ${(area * 1e4).toFixed(0)}cm² @ ${plane}`),
        [],
        `${era}: Ten Gezeiros meshes must have 0 coplanar overlaps`,
      );

      if (era === 'bayis_sheni') {
        city.setQuality('ultra_low');
        let ultraCount = 0;
        city.group.traverseVisible((o) => { if (o.isMesh && o.userData.cityLayer) ultraCount++; });
        assert.equal(ultraCount, 0, 'bayis_sheni ultra_low must hide CityExpansion tiers');
        city.setQuality('high');
      }

      return `${cityMeshes.length}/110 meshes, ${Math.round(tris)}/180000 tris, max scaled eave ${(worstOverhang * 1000).toFixed(1)} mm, 0 coplanar`;
    });
  }

  await check('GPU disposal: era switches & city.dispose() dispose all Ten Gezeiros & city expansion geometries cleanly', async () => {
    const tempCity = buildJerusalemCity(materials, {});
    tempCity.setExistingPlatform(false);
    tempCity.setQuality('high');
    const tracked = new Set();
    const disposed = new Set();
    for (const era of ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni']) {
      tempCity.setEra(era);
      await tempCity.ready;
      tempCity.group.traverse((o) => {
        if (o.isMesh && o.userData.cityLayer && !tracked.has(o.geometry)) {
          const g = o.geometry;
          tracked.add(g);
          const orig = g.dispose.bind(g);
          g.dispose = () => { disposed.add(g); orig(); };
        }
      });
    }
    assert.ok(tracked.size >= 40, `Expected >= 40 tracked expansion geometries, got ${tracked.size}`);
    tempCity.dispose();
    assert.equal(disposed.size, tracked.size, `${tracked.size - disposed.size} geometries leaked on dispose()`);
    return `${disposed.size}/${tracked.size} geometries disposed cleanly (0 leaks)`;
  });
} finally {
  for (const item of kept) item.dispose();
  await vite.close();
}

if (failures.length) {
  console.error(`\n${failures.length} CHECKS FAILED: ${failures.join('; ')}`);
  process.exitCode = 1;
} else {
  console.log('\nALL TEN GEZEIROS & CITY GROUNDING CHECKS PASSED');
}
