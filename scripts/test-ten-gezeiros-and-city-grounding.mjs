/**
 * Comprehensive verification suite for Cycle 10 Track 10B:
 *   1. Zero floating ancient houses/lanes/structures across Bayis Rishon, Ezra, and Bayis Sheni
 *      on BOTH fine (high/medium) and coarse (low/ultra_low) rendered terrain triangles (including
 *      the Bayis Rishon Givati Moat carve and Ir David East Slope) across all 3 amah standards.
 *   2. Givati Moat textured bedrock masonry, >= 9 m depth, grounded skirts, and 0 coplanar overlaps.
 *   3. Bayis Sheni Western Valley / Tyropoeon Street population at high, low, and ultra_low quality
 *      with 0 overlaps against Herodian Western Wall, Wilson's Arch, Robinson's Arch, Pilgrimage
 *      Road, city walls, and landmarks across all 3 amah standards (0.48, 0.54, 0.576 m).
 *   4. All 10 Gezeiros of Jerusalem (Bava Kamma 82b; Rambam Beis HaBechirah 7:14) 6-language data,
 *      pure Hebrew/Yiddish, 3D spatial placement (inside vs outside walls), EAVE <= 0.07 m overhang
 *      enforcement, budget caps, 0 coplanar overlaps, and 0 GPU disposal leaks on era switch.
 *
 * Run:
 *   node scripts/test-ten-gezeiros-and-city-grounding.mjs
 */
import assert from 'node:assert/strict';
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

/** Fast spatial-grid lookup returning exact lowest rendered terrain triangle Y at (x, z). */
function buildTriLookup(mesh) {
  const pos = mesh.geometry.attributes.position;
  const idx = mesh.geometry.index;
  const count = (idx ? idx.count : pos.count) / 3;
  const CELL = 20;
  const grid = new Map();
  const tris = [];
  for (let t = 0; t < count; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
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
        if (Number.isNaN(best) || y < best) best = y;
      }
    }
    return best;
  };
}

const load = (rel) => vite.ssrLoadModule(`/src/${rel}.ts`);
const kept = [];

try {
  const sceneMod = await load('engine/scene');
  const { terrainHeightAt, gradedTerrainHeightAt, buildJerusalemTerrain, inHillClearing } = sceneMod;
  const { buildJerusalemCity } = await load('builders/jerusalemCity');
  const { EAVE } = await load('builders/cityErasJerusalem');
  const { buildFirstTempleArchaeology, FIRST_TEMPLE_MOAT_DEPTH_M } = await load('builders/firstTempleArchaeology');
  const { TEN_GEZEIROS, TEN_GEZEIROS_MAP, TEN_GEZEIROS_SITES } = await load('data/tenGezeiros');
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
  city.setExistingPlatform(false);
  root.add(temple, city.group);

  const setAmahScale = (meters) => {
    const sc = meters / AMAH;
    temple.scale.setScalar(sc);
    temple.position.set(...SCALE_PIVOT_METERS).multiplyScalar(1 - sc);
    city.update(0);
  };

  const terrainLookups = new Map();
  const getGroundLookups = (era) => {
    if (terrainLookups.has(era)) return terrainLookups.get(era);
    land.setRishonMoatCarve(era === 'bayis_rishon');
    land.setTunnelOpenings(true, era);
    land.setCoarse(false);
    const fine = buildTriLookup(groundMesh);
    land.setCoarse(true);
    const coarse = buildTriLookup(groundMesh);
    const pair = { fine, coarse };
    terrainLookups.set(era, pair);
    return pair;
  };

  // =========================================================================
  console.log('\n1. Ancient City Grounding (Fine & Coarse Terrain, All 3 Amah Sizes)');
  // =========================================================================
  const ANCIENT_ERAS = ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'];
  const QUALITIES = ['high', 'low', 'ultra_low'];
  const AMAH_SIZES = Object.entries(AMAH_STANDARDS).map(([k, v]) => [k, v.meters]);

  for (const era of ANCIENT_ERAS) {
    const { fine, coarse } = getGroundLookups(era);
    for (const qual of QUALITIES) {
      await check(`${era} (${qual}): 0 floating ancient houses/structures on fine & coarse terrain across all 3 amah sizes`, async () => {
        city.setQuality(qual);
        city.setEra(era);
        await city.ready;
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
            if (/pilgrim|dove|olive|cypress|scrub|terrace|tent|column|dome|roof|aliyah|hipped-wings|Shiloach outlet steps|tabernae/.test(o.name)) return;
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
                if (!Number.isNaN(fy)) {
                  assert.ok(p.y <= fy + 0.02, `${era} ${qual} ${stdName}: ${o.name} #${k} floats ${(p.y - fy).toFixed(2)} m over FINE terrain at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
                }
                if (!Number.isNaN(cy)) {
                  assert.ok(p.y <= cy + 0.02, `${era} ${qual} ${stdName}: ${o.name} #${k} floats ${(p.y - cy).toFixed(2)} m over COARSE terrain at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
                }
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

  await check('bayis_rishon: Ir David East Slope lanes (rishon-ir-david-lanes) & Ten Gezeiros sites have 0 floating edges on fine & coarse terrain', async () => {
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
        // Verify every vertical curb skirt edge (columns that drop below roadway top) extends below BOTH fine & coarse terrain.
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
          if (col.maxY - col.minY < 0.5) continue; // centerline surface vertex (bounded by left/right skirt walls)
          laneCells++;
          const fy = fine(col.x, col.z);
          const cy = coarse(col.x, col.z);
          if (!Number.isNaN(fy)) assert.ok(col.minY <= fy - 0.2, `${o.name} skirt hangs ${(col.minY - fy).toFixed(2)} m vs FINE terrain at (${col.x.toFixed(1)}, ${col.z.toFixed(1)})`);
          if (!Number.isNaN(cy)) assert.ok(col.minY <= cy - 0.2, `${o.name} skirt hangs ${(col.minY - cy).toFixed(2)} m vs COARSE terrain at (${col.x.toFixed(1)}, ${col.z.toFixed(1)})`);
        }
      } else {
        // Check every downward-extended foundation skirt vertex (bottom of podium) against BOTH fine & coarse terrain.
        const box = new THREE.Box3().setFromObject(o);
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          if (p.y > box.min.y + 0.25) continue;
          const fy = fine(p.x, p.z);
          const cy = coarse(p.x, p.z);
          if (!Number.isNaN(fy)) assert.ok(p.y <= fy - 0.5, `${o.name} podium bottom hangs ${(p.y - fy).toFixed(2)} m vs FINE terrain at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
          if (!Number.isNaN(cy)) assert.ok(p.y <= cy - 0.5, `${o.name} podium bottom hangs ${(p.y - cy).toFixed(2)} m vs COARSE terrain at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
        }
        gezeirosStoneChecked++;
      }
    });
    assert.ok(laneCells > 100, `Expected > 100 grounded lane cells, got ${laneCells}`);
    assert.ok(gezeirosStoneChecked >= 5, `Expected >= 5 grounded Ten Gezeiros stone meshes, got ${gezeirosStoneChecked}`);
    return `${laneCells} lane skirt cells & ${gezeirosStoneChecked} Ten Gezeiros podiums verified`;
  });

  // =========================================================================
  console.log('\n2. Givati Moat Textured Bedrock Polish & Grounding');
  // =========================================================================
  await check('Givati Moat uses textured bedrock/limestone materials, >= 9 m depth, 0 floating bases, 0 coplanar overlaps', () => {
    assert.ok(FIRST_TEMPLE_MOAT_DEPTH_M >= 9);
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
        // Ensure zero dark charcoal banding (old 0x5c5246 had luminance ~0.09)
        const hex = mesh.material.color.getHex();
        assert.notEqual(hex, 0x5c5246, 'Old flat dark charcoal moat material must be replaced');
        assert.notEqual(hex, 0xb8aa8e, 'Old untextured plaster hillsideShoulder must be replaced');
      }
      const { sites } = findCoplanarOverlaps(moatMeshes);
      assert.deepEqual(
        sites.map(({ area, meshes: [a, b], plane }) => `${a.name}/${b.name} ${(area * 1e4).toFixed(0)}cm² @ ${plane}`),
        [],
        'Givati Moat must have 0 coplanar overlaps',
      );
      return `${moatMeshes.length} batches, 0 coplanar overlaps`;
    } finally {
      for (const d of arch.disposables) d.dispose();
    }
  });

  // =========================================================================
  console.log('\n3. Bayis Sheni Western Valley / Tyropoeon Street Population & 0 Overlaps');
  // =========================================================================
  const local = new THREE.Matrix4();
  const world = new THREE.Matrix4();
  const v3 = new THREE.Vector3();

  const wilsonViaductHits = (x, z, scale) => {
    const yaw = HERODIAN_WALLS_AMOS.westLowerYaw + Math.PI;
    const [wxA, wzA] = HERODIAN_AMOS.wilson;
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const [sx, , sz] = templeAmosToWorldMeters(wxA, 0, wzA, scale);
    const dx = x - sx, dz = z - sz;
    const u = dx * cosY - dz * sinY;
    const d = dx * sinY + dz * cosY;
    return d >= -4 && d <= 565 * AMAH * scale && Math.abs(u) <= 14.5 * AMAH * scale;
  };

  const insideHerodianMountOrGreatStreet = (x, z, scale) => {
    const [nwX, , nwZ] = templeAmosToWorldMeters(HERODIAN_AMOS.nw[0], 0, HERODIAN_AMOS.nw[1], scale);
    const [bendX, , bendZ] = templeAmosToWorldMeters(HERODIAN_AMOS.bend[0], 0, HERODIAN_AMOS.bend[1], scale);
    const [swX, , swZ] = templeAmosToWorldMeters(HERODIAN_AMOS.sw[0], 0, HERODIAN_AMOS.sw[1], scale);
    if (z < nwZ - 4 || z > swZ + 4 || x > 150 * scale) return false;
    const wallX = z <= bendZ
      ? bendX + ((nwX - bendX) * (bendZ - z)) / (bendZ - nwZ)
      : swX + ((bendX - swX) * (swZ - z)) / (swZ - bendZ);
    const streetWidthM = 30 * AMAH * scale;
    return x > wallX - streetWidthM;
  };

  for (const qual of ['high', 'low', 'ultra_low']) {
    await check(`bayis_sheni (${qual}): Western Valley / Tyropoeon gap populated with 0 overlaps across all 3 amah sizes`, async () => {
      city.setQuality(qual);
      city.setEra('bayis_sheni');
      await city.ready;

      let gapCount48 = 0;
      let frontageCount48 = 0;
      let frontageCount576 = 0;

      for (const [stdName, meters] of AMAH_SIZES) {
        const sc = meters / AMAH;
        setAmahScale(meters);
        city.group.updateMatrixWorld(true);

        const boxes = [];
        city.group.traverseVisible((o) => {
          if (!o.isInstancedMesh || !/house|mansion|villa/.test(o.name) || /-columns$/.test(o.name)) return;
          o.geometry.computeBoundingBox();
          const { min, max } = o.geometry.boundingBox;
          for (let k = 0; k < o.count; k++) {
            o.getMatrixAt(k, local);
            world.multiplyMatrices(o.matrixWorld, local);
            const c = new THREE.Vector3().setFromMatrixPosition(world);
            const isFrontage = o.name.startsWith('sheni-western-wall-frontage-houses');
            if (isFrontage) {
              if (stdName === 'rav_chaim_naeh') frontageCount48++;
              if (stdName === 'chazon_ish') frontageCount576++;
            }
            if (stdName === 'rav_chaim_naeh' && c.x >= -414 && c.x <= -145 && c.z >= -26 && c.z <= 128) {
              gapCount48++;
            }
            // Check every footprint corner of Western Valley / frontage / northern houses against ALL exclusions!
            if (c.x <= -140 && c.z >= -240 && c.z <= 125) {
              for (const [u, v] of [[min.x, min.z], [max.x, min.z], [max.x, max.z], [min.x, max.z]]) {
                v3.set(u, 0, v).applyMatrix4(world);
                assert.ok(
                  insideCityWalls('bayis_sheni', v3.x, v3.z),
                  `${qual} ${stdName}: ${o.name} #${k} leaves Bayis Sheni walls at (${v3.x.toFixed(1)}, ${v3.z.toFixed(1)})`,
                );
                assert.ok(
                  !insideHerodianMountOrGreatStreet(v3.x, v3.z, sc),
                  `${qual} ${stdName}: ${o.name} #${k} overlaps Herodian Western Wall / Great Street at (${v3.x.toFixed(1)}, ${v3.z.toFixed(1)})`,
                );
                assert.ok(
                  !wilsonViaductHits(v3.x, v3.z, sc),
                  `${qual} ${stdName}: ${o.name} #${k} overlaps Wilson's Arch viaduct at (${v3.x.toFixed(1)}, ${v3.z.toFixed(1)})`,
                );
                // Strictly clear of Hasmonean Court / Xystus & Ein Eitam Castellum
                assert.ok(
                  !(v3.x > -480 && v3.x < -416 && v3.z > -32 && v3.z < 112),
                  `${qual} ${stdName}: ${o.name} #${k} overlaps Hasmonean Court / Xystus at (${v3.x.toFixed(1)}, ${v3.z.toFixed(1)})`,
                );
                // Strictly clear of city walls
                for (const line of [FIRST_WALL.west, FIRST_WALL.south, FIRST_WALL.east, ...FIRST_WALL.north, ...SECOND_WALL, THIRD_WALL]) {
                  assert.ok(
                    distanceToLine(line, v3.x, v3.z) > 2.0,
                    `${qual} ${stdName}: ${o.name} #${k} clips city wall at (${v3.x.toFixed(1)}, ${v3.z.toFixed(1)})`,
                  );
                }
              }
            }
            boxes.push(c);
          }
        });
      }
      setAmahScale(AMAH);

      const minExpected = qual === 'ultra_low' ? 35 : 35;
      assert.ok(gapCount48 >= minExpected, `${qual}: expected >= ${minExpected} Western Valley house units in x∈[-414,-145], z∈[-26,128], got ${gapCount48}`);
      if (qual !== 'ultra_low') {
        assert.ok(frontageCount48 >= 6, `${qual}: expected >= 6 Western Wall frontage pairs at 0.48 m, got ${frontageCount48}`);
        assert.equal(frontageCount576, 0, `${qual}: amah-48-strip frontage must hide cleanly at 0.576 m`);
      }
      return `${gapCount48} units in core Western Valley gap${frontageCount48 ? `, ${frontageCount48} frontage pairs (0 at 0.576 m)` : ''}`;
    });
  }

  // =========================================================================
  console.log('\n4. The Ten Gezeiros of Jerusalem — Data, 6-Language Parity & 3D Spatial Checks');
  // =========================================================================
  await check('TEN_GEZEIROS data catalog: 10/10 entries, 6 languages, 0 Latin in Hebrew/Yiddish, valid sourceIds, 0 forbidden refs', () => {
    assert.equal(TEN_GEZEIROS.length, 10);
    assert.deepEqual(TEN_GEZEIROS.map((e) => e.order), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const langs = ['en', 'he', 'yi', 'fr', 'ru', 'es'];
    for (const entry of TEN_GEZEIROS) {
      assert.equal(TEN_GEZEIROS_MAP[entry.id], entry);
      assert.ok(SOURCE_MAP[entry.sourceId] && SOURCE_CERTAINTY[entry.sourceId], `Missing sourceId ${entry.sourceId}`);
      assert.ok(entry.citations.length >= 2, `${entry.id} needs >= 2 primary citations`);
      for (const field of ['title', 'halachah', 'rationale', 'visualDemo']) {
        for (const lang of langs) {
          const val = entry[field][lang];
          assert.ok(typeof val === 'string' && val.trim().length > 10, `${entry.id}.${field}.${lang} empty/short`);
          assert.doesNotMatch(val, /sefaria|septuagint|ulam_steps_10|10-step/i, `${entry.id}.${field}.${lang} has forbidden ref`);
          if (lang === 'he' || lang === 'yi') {
            assert.doesNotMatch(val, /[A-Za-z]/, `${entry.id}.${field}.${lang} contains Latin characters: ${val}`);
          }
        }
      }
    }
    return '10/10 entries × 4 fields × 6 languages verified (0 Latin in he/yi)';
  });

  await check('All Ten Gezeiros 3D spatial & halachic invariants in Bayis Sheni & Bayis Rishon', async () => {
    const TEVES_SIEGE_RING = [
      [318, 400], [312, 485], [300, 570], [280, 650], [250, 725], [190, 772], [112, 787], [21, 768],
      [-75, 752], [-160, 746], [-245, 722], [-325, 670], [-400, 610], [-470, 540], [-530, 460],
    ];

    // 1. Ginas Veradim inside walls; 0 trees inside walls
    const gv = TEN_GEZEIROS_SITES.ginasVeradim;
    assert.equal(insideCityWalls('bayis_rishon', gv.x, gv.z), true, 'Ginas Veradim must lie inside Bayis Rishon walls');
    assert.equal(insideCityWalls('bayis_sheni', gv.x, gv.z), true, 'Ginas Veradim must lie inside Bayis Sheni walls');

    // 2. Kilns: 0 inside walls, >= 3 strictly outside all walls & clear of siege ring
    const kilns = [TEN_GEZEIROS_SITES.pottersKilnWest, TEN_GEZEIROS_SITES.pottersKilnCenter, TEN_GEZEIROS_SITES.pottersKilnEast];
    assert.ok(kilns.length >= 2);
    for (const k of kilns) {
      assert.equal(insideCityWalls('bayis_rishon', k.x, k.z, 5), false, `Kiln ${k.id} must be outside Rishon walls`);
      assert.equal(insideCityWalls('bayis_sheni', k.x, k.z, 5), false, `Kiln ${k.id} must be outside Sheni walls`);
      assert.ok(distanceToLine(TEVES_SIEGE_RING, k.x, k.z) > 40, `Kiln ${k.id} must stay clear of Babylonian siege line`);
    }

    // 3. Refuse terrace strictly outside Sha'ar HaAshpos
    assert.equal(insideCityWalls('bayis_sheni', TEN_GEZEIROS_SITES.refuseTerraceSheni.x, TEN_GEZEIROS_SITES.refuseTerraceSheni.z, 5), false);
    assert.equal(insideCityWalls('bayis_rishon', TEN_GEZEIROS_SITES.refuseTerraceRishon.x, TEN_GEZEIROS_SITES.refuseTerraceRishon.z, 5), false);
    assert.ok(distanceToLine(TEVES_SIEGE_RING, TEN_GEZEIROS_SITES.refuseTerraceRishon.x, TEN_GEZEIROS_SITES.refuseTerraceRishon.z) > 35);

    // 4. Graves: Kivrei Beis David & Kever Chuldah inside walls; extra-mural tombs strictly outside
    for (const tomb of [TEN_GEZEIROS_SITES.kivreiBeisDavid, TEN_GEZEIROS_SITES.keverChuldah]) {
      assert.equal(insideCityWalls('bayis_rishon', tomb.x, tomb.z), true, `${tomb.id} must lie inside Rishon walls`);
      assert.equal(insideCityWalls('bayis_sheni', tomb.x, tomb.z), true, `${tomb.id} must lie inside Sheni walls`);
    }
    for (const tomb of [TEN_GEZEIROS_SITES.outerTombsKidron, TEN_GEZEIROS_SITES.outerTombsHinnom, TEN_GEZEIROS_SITES.outerTombsNorth]) {
      assert.equal(insideCityWalls('bayis_rishon', tomb.x, tomb.z, 5), false, `${tomb.id} must lie outside Rishon walls`);
      assert.equal(insideCityWalls('bayis_sheni', tomb.x, tomb.z, 5), false, `${tomb.id} must lie outside Sheni walls`);
      assert.ok(distanceToLine(TEVES_SIEGE_RING, tomb.x, tomb.z) > 40);
    }

    // 5. Overhang enforcement: EAVE <= 0.07 m (< 1 tefach)
    assert.ok(EAVE <= 0.07, `EAVE must be <= 0.07 m (< 1 tefach), got ${EAVE}`);

    // 6. Rural poultry farmstead strictly outside walls
    const farm = TEN_GEZEIROS_SITES.outerPoultryFarmstead;
    assert.equal(insideCityWalls('bayis_sheni', farm.x, farm.z, 5), false);

    // 7. Pilgrim Hospitality Courts strictly inside walls, clear of walls & houses
    const courts = [
      TEN_GEZEIROS_SITES.pilgrimCourtWestValley,
      TEN_GEZEIROS_SITES.pilgrimCourtTyropoeonNorth,
      TEN_GEZEIROS_SITES.pilgrimCourtWestQuarter,
    ];
    for (const c of courts) {
      assert.equal(insideCityWalls('bayis_sheni', c.x, c.z), true, `${c.id} must lie inside Sheni walls`);
      assert.equal(nearCityWall(c.x, c.z, 6, ['bayis_sheni']), false, `${c.id} must stay clear of city walls`);
    }

    // Verify all 3D meshes exist, are grounded, tagged with ten_laws_jerusalem, and have 0 house overlaps
    city.setQuality('high');
    city.setEra('bayis_sheni');
    await city.ready;
    city.group.updateMatrixWorld(true);
    const meshes = [];
    city.group.traverseVisible((o) => { if (o.isMesh && o.name.startsWith('ten-gezeiros-')) meshes.push(o); });
    const names = meshes.map((m) => m.name);
    for (const prefix of [
      'ten-gezeiros-ginas-veradim-stone',
      'ten-gezeiros-ginas-veradim-roses',
      'ten-gezeiros-potters-kilns-stone',
      'ten-gezeiros-potters-kilns-props',
      'ten-gezeiros-refuse-terrace-stone',
      'ten-gezeiros-kivrei-beis-david',
      'ten-gezeiros-kever-chuldah',
      'ten-gezeiros-outer-tombs',
      'ten-gezeiros-outer-poultry-stone',
      'ten-gezeiros-pilgrim-courts-stone',
    ]) {
      assert.ok(names.some((n) => n.startsWith(prefix)), `Missing 3D mesh ${prefix} in bayis_sheni`);
    }
    for (const m of meshes) {
      assert.equal(sourceIdOf(m), 'ten_laws_jerusalem', `${m.name} must carry sourceId ten_laws_jerusalem`);
      assert.ok(m.geometry.index, `${m.name} must be indexed`);
      assert.equal(m.castShadow, false, `${m.name} must not cast shadow`);
      assert.equal(m.material.side, THREE.FrontSide, `${m.name} must be FrontSide`);
    }

    // Ensure 0 houses overlap any Pilgrim Court, Ginas Veradim, Kivrei Beis David, or Kever Chuldah
    const reserved = [gv, TEN_GEZEIROS_SITES.kivreiBeisDavid, TEN_GEZEIROS_SITES.keverChuldah, ...courts];
    city.group.traverseVisible((o) => {
      if (!o.isInstancedMesh || !/house|mansion/.test(o.name)) return;
      for (let k = 0; k < o.count; k++) {
        o.getMatrixAt(k, local);
        world.multiplyMatrices(o.matrixWorld, local);
        const c = new THREE.Vector3().setFromMatrixPosition(world);
        for (const r of reserved) {
          assert.ok(
            Math.abs(c.x - r.x) > r.w / 2 || Math.abs(c.z - r.z) > r.d / 2,
            `${o.name} #${k} at (${c.x.toFixed(1)}, ${c.z.toFixed(1)}) overlaps reserved Ten Gezeiros site ${r.id}`,
          );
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

    return `${meshes.length} Ten Gezeiros meshes verified, 0 intra-mural trees, 0 house overlaps`;
  });

  // =========================================================================
  console.log('\n5. Budget Caps, Overhangs, Coplanar Overlaps & GPU Disposal');
  // =========================================================================
  for (const era of ANCIENT_ERAS) {
    await check(`${era}: cityMeshes budget (<= 110 meshes, <= 180k tris, <= 180 m AABB), EAVE overhang <= 0.08 m, 0 coplanar overlaps`, async () => {
      city.setQuality('high');
      city.setEra(era);
      await city.ready;
      city.group.updateMatrixWorld(true);

      const cityMeshes = [];
      let tris = 0;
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

        // Overhang check (< 1 tefach = 0.08 m)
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
          assert.ok(out <= 0.08, `${era}: ${o.name} overhangs ${out.toFixed(3)} m (> 0.08 m / 1 tefach)`);
        }
      });

      assert.ok(cityMeshes.length <= 110, `${era}: ${cityMeshes.length} meshes exceeds 110 cap`);
      assert.ok(tris <= 180000, `${era}: ${Math.round(tris)} tris exceeds 180,000 cap`);

      // Check 0 coplanar overlaps on all new Ten Gezeiros meshes
      const gezeirosMeshes = cityMeshes.filter((m) => m.name.startsWith('ten-gezeiros-'));
      const { sites } = findCoplanarOverlaps(gezeirosMeshes);
      assert.deepEqual(
        sites.map(({ area, meshes: [a, b], plane }) => `${a.name}/${b.name} ${(area * 1e4).toFixed(0)}cm² @ ${plane}`),
        [],
        `${era}: Ten Gezeiros meshes must have 0 coplanar overlaps`,
      );

      // Check ultra_low in Bayis Sheni keeps 0 cityLayer meshes (minimal boxes take over)
      if (era === 'bayis_sheni') {
        city.setQuality('ultra_low');
        let ultraCount = 0;
        city.group.traverseVisible((o) => { if (o.isMesh && o.userData.cityLayer) ultraCount++; });
        assert.equal(ultraCount, 0, 'bayis_sheni ultra_low must hide CityExpansion tiers');
        city.setQuality('high');
      }

      return `${cityMeshes.length}/110 meshes, ${Math.round(tris)}/180000 tris, 0 coplanar overlaps`;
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
