/**
 * The archaeology of the city: one building for each find, where and as large as our own catalogue says.
 *
 * It builds the city in all four eras of Yerushalayim and measures the meshes. It does not read the source text, except to
 * make sure that no second copy of the moat depth comes back.
 *
 *   node scripts/test-archaeology-city-fixes.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
// The builders paint a few small canvases. What is on them does not matter here, but the fonts that they ask for do.
const fonts = [];
const pen = new Proxy({}, {
  get: (_, key) => (key === 'getImageData' || key === 'createImageData'
    ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
    : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
  set: (_, key, value) => { if (key === 'font') fonts.push(value); return true; },
});
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };

const ERAS = ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'];
/** Breichas Yisrael, from `platform(66, -297, 84, 42)` in jerusalemCity.ts. */
const BREICHAS_YISRAEL = { x: [24, 108], z: [-318, -276] };

// Without a browser the photograph of today's city cannot load. Only that message is expected.
const warn = console.warn;
console.warn = (...words) => { if (!/^Modern aerial Jerusalem failed/.test(String(words[0]))) warn(...words); };

const failures = [];
const check = async (name, run) => {
  try {
    const note = await run();
    console.log(`  PASS  ${name}${note ? ` — ${note}` : ''}`);
  } catch (error) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${String(error?.message ?? error).split('\n').slice(0, 4).join('\n        ')}`);
  }
};

let city;
try {
  const load = (file) => vite.ssrLoadModule(file);
  const cityModule = await load('/src/builders/jerusalemCity.ts');
  const scene = await load('/src/engine/scene.ts');
  const { terrainHeightAt, drawnTerrainHeightAt } = scene;
  const moatModule = await load('/src/builders/firstTempleArchaeology.ts');
  const tunnelData = await load('/src/data/chizkiyahuTunnel.ts');
  const { buildChizkiyahuTunnel } = await load('/src/builders/chizkiyahuTunnel.ts');
  const { ERA_PINS } = await load('/src/builders/contextPinsAndHorizon.ts');
  const { shiloachFaceZ } = await load('/src/engine/tunnelOpenings.ts');
  const { SOURCE_MAP } = await load('/src/data/sources.ts');
  const { sourceIdOf } = await load('/src/engine/sourceTags.ts');

  const paints = new Map();
  const materials = new Proxy({}, { get(_, key) {
    if (key === 'linkClone') return () => () => {};
    if (typeof key !== 'string' || key === 'then') return undefined;
    if (!paints.has(key)) paints.set(key, new THREE.MeshStandardMaterial());
    return paints.get(key);
  } });

  /** The three grounds that the visitor can see: the smooth curve, and the fine and the coarse net that are drawn. */
  const GROUNDS = [terrainHeightAt, (x, z) => drawnTerrainHeightAt(x, z, false), (x, z) => drawnTerrainHeightAt(x, z, true)];
  const highGround = (x, z) => Math.max(...GROUNDS.map((ground) => ground(x, z)));
  const lowGround = (x, z) => Math.min(...GROUNDS.map((ground) => ground(x, z)));

  city = cityModule.buildJerusalemCity(materials, {});
  city.setExistingPlatform(false);
  city.setQuality('high');
  const visit = async (era) => {
    city.setEra(era);
    await city.ready;
    city.group.updateMatrixWorld(true);
    return shown();
  };
  const shown = () => {
    const found = [];
    city.group.traverseVisible((o) => { if (o.isMesh && o.geometry.attributes.position) found.push(o); });
    return found;
  };
  const named = (name) => shown().find((mesh) => mesh.name === name);
  const boxOf = (mesh) => new THREE.Box3().setFromObject(mesh);
  const down = new THREE.Raycaster();
  const hits = (meshes, x, z, from = 400) => {
    down.set(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0));
    return down.intersectObjects(meshes, false);
  };
  /** The triangles of the meshes over one piece of ground, so that thousands of rays there do not search the whole city. */
  const near = (meshes, [x0, x1], [z0, z1]) => {
    const [a, b, c, box, area] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Box3(),
      new THREE.Box3(new THREE.Vector3(x0, -Infinity, z0), new THREE.Vector3(x1, Infinity, z1))];
    return meshes.filter((mesh) => !mesh.isInstancedMesh && box.setFromObject(mesh).intersectsBox(area)).flatMap((mesh) => {
      const { index, attributes: { position } } = mesh.geometry;
      const kept = [];
      for (let i = 0; i < (index ?? position).count; i += 3) {
        [a, b, c].forEach((p, k) => p.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld));
        if (box.setFromPoints([a, b, c]).intersectsBox(area)) kept.push(...a.toArray(), ...b.toArray(), ...c.toArray());
      }
      if (!kept.length) return [];
      const piece = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(kept, 3)), mesh.material);
      piece.name = mesh.name;
      return [piece];
    });
  };
  const pinOf = (id) => {
    const pin = Object.values(ERA_PINS).flat().find((p) => p.id === id);
    assert.ok(pin, `No pin ${id}`);
    return pin;
  };
  const flat = ([x, , z], [px, pz]) => Math.hypot(x - px, z - pz);
  /** A pin floats over its building: near its middle in plan, not under the ground, and not far up in the air. */
  const pinStandsOver = (id, middle, top, reach = 25) => {
    const { posM, camPosM } = pinOf(id);
    const away = flat(posM, middle);
    assert.ok(away < reach, `${id} is ${away.toFixed(1)} m from its building`);
    assert.ok(posM[1] > highGround(posM[0], posM[2]) && posM[1] < top + 20, `${id} hangs at ${posM[1]} m, and the building ends at ${top.toFixed(1)} m`);
    assert.ok(camPosM[1] > highGround(camPosM[0], camPosM[2]) + 1.5, `The camera of ${id} is in the ground`);
    const view = Math.hypot(...camPosM.map((v, i) => v - posM[i]));
    assert.ok(view > 30 && view < 190, `The camera of ${id} is ${view.toFixed(0)} m away`);
    return `${away.toFixed(1)} m`;
  };
  /** Cells of the plan where the given meshes stand more than `rise` metres over the ground. */
  const tall = (meshes, [x0, x1], [z0, z1], rise, step = 1) => {
    const cells = [];
    meshes = near(meshes, [x0, x1], [z0, z1]);
    for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) {
      const top = hits(meshes, x, z)[0];
      if (top && top.point.y > terrainHeightAt(x, z) + rise) cells.push({ x, z, y: top.point.y, name: top.object.name });
    }
    return cells;
  };
  const span = (cells, axis) => Math.max(...cells.map((c) => c[axis])) - Math.min(...cells.map((c) => c[axis]));
  const monuments = (meshes) => meshes.filter((mesh) => /^(ir-david|gihon|nehemiah|hasmonean|kishle|givati)/.test(mesh.name) && !mesh.isInstancedMesh);

  // -------------------------------------------------------------------------
  console.log('\nThe city in the days of Bayis Rishon');
  const rishon = await visit('bayis_rishon');
  await check('One Stepped Stone Structure, and it is the one in Area G', () => {
    // The old copy covered x 76..126, z 272..344. Only the city wall may cross that ground now.
    const [[ax, az], [bx, bz]] = [[92, 268], [125, 350]];
    const wall = ({ x, z }) => Math.abs((bx - ax) * (az - z) - (ax - x) * (bz - az)) / Math.hypot(bx - ax, bz - az) < 6;
    const stray = tall(monuments(rishon), [56, 128], [273, 348], 0.6, 2).filter((c) => !wall(c));
    // The palace of the king ends at z 268 and the rock of the moat ends at x 74, z 326..360.
    const extra = stray.filter((c) => !(c.x < 76 && c.z > 314));
    assert.equal(extra.length, 0, `${extra.length * 4} m² of masonry still stand there, first at ${JSON.stringify(extra[0])}`);
    const glacis = rishon.filter((mesh) => mesh.name === 'ir-david-rishon-area-g-stone');
    assert.equal(glacis.length, 1);
    assert.equal(glacis[0].userData.sourceId, 'area_g_house_of_bullae');
    const { min, max } = boxOf(glacis[0]);
    // The real place: 31.7738° N, 35.2360° E, on the crest south of the Givati dig.
    assert.ok(min.x > -10 && max.x < 40 && min.z > 450 && max.z < 505, `It covers x ${min.x.toFixed(0)}..${max.x.toFixed(0)}, z ${min.z.toFixed(0)}..${max.z.toFixed(0)}`);
    assert.ok(terrainHeightAt(min.x + 2, 478) - terrainHeightAt(max.x, 478) > 15, 'It must lie on the steep eastern slope');
  });
  await check('One Spring Tower, about 16 × 16 m, with its own source', () => {
    const cells = tall(monuments(rishon).filter((mesh) => !/^ir-david-(rishon|springhouse)-/.test(mesh.name)), [30, 60], [540, 564], 5);
    assert.ok(cells.length, 'There is no tower at the Gihon');
    const names = [...new Set(cells.map((c) => c.name))];
    assert.deepEqual(names, ['ir-david-gihon-spring-tower'], `Another tower stands at the Gihon: ${names}`);
    const [w, d] = [span(cells, 'x') + 1, span(cells, 'z') + 1];
    assert.ok(w >= 15 && w <= 18 && d >= 15 && d <= 18, `The tower is ${w} × ${d} m`);
    assert.ok(cells.length > w * d * 0.9, 'The tower is not one solid block');
    assert.equal(named('ir-david-gihon-spring-tower').userData.sourceId, 'gihon_spring_tower_channel_ii');
    assert.equal(rishon.filter((mesh) => /spring-tower/.test(mesh.name)).length, 1);
    const middle = [cells.reduce((s, c) => s + c.x, 0) / cells.length, cells.reduce((s, c) => s + c.z, 0) / cells.length];
    return `${w} × ${d} m, pin ${pinStandsOver('rishon-gihon', middle, Math.max(...cells.map((c) => c.y)))} away`;
  });
  await check('The palace is a building of its own, labelled as a reconstruction', () => {
    const palace = rishon.filter((mesh) => mesh.name.startsWith('beis-hamelech-reconstruction-'));
    assert.equal(palace.length, 4);
    for (const mesh of palace) assert.equal(mesh.userData.sourceId, 'rishon_beis_yaar_halevanon');
    const { min, max } = boxOf(palace[0]);
    assert.ok(min.x > 20 && max.x < 84 && min.z > 176 && max.z < 270);
    assert.equal(pinOf('rishon-beis-hamelech').title.en, 'Beis HaMelech (reconstruction)');
    pinStandsOver('rishon-beis-hamelech', [52, 246], max.y);
  });
  await check('Channel II starts at the Spring Tower', () => {
    const channel = boxOf(named('ir-david-gihon-channel-ii-water'));
    const tower = boxOf(named('ir-david-gihon-spring-tower'));
    assert.ok(channel.min.z - tower.max.z < 12 && channel.max.x > tower.min.x - 8, 'Channel II begins away from its spring');
  });
  await check('The Givati moat is at least 9 m deep along its whole floor', () => {
    const { group, disposables } = moatModule.buildFirstTempleArchaeology(materials);
    try {
      group.position.z = 15;
      group.updateMatrixWorld(true);
      const moat = [];
      group.getObjectByName('givatiFirstTempleMoat').traverse((o) => { if (o.isMesh) moat.push(o); });
      let [least, most] = [Infinity, 0];
      for (let x = -58; x <= 55; x += 2.5) {
        if (Math.abs(x + 3) < 7) continue; // the timber bridge
        const floor = hits(moat, x, 342)[0]?.point.y;
        const depth = terrainHeightAt(x, 358.5) - floor;
        [least, most] = [Math.min(least, depth), Math.max(most, depth)];
        // The drawn ground is carved 16.5 m deep in this era. A floor under it would be hidden by it.
        assert.ok(floor > highGround(x, 342) - 16.5 + 0.8, `The carved ground covers the floor of the moat at x = ${x}`);
      }
      assert.ok(least >= 9, `The moat is ${least.toFixed(2)} m deep at its shallowest place`);
      const { southY, floorY } = moatModule.firstTempleMoatBridgeGrades();
      assert.ok(southY - floorY >= 9, `Under the bridge it is ${(southY - floorY).toFixed(2)} m deep`);
      // The piers of the bridge reach down into the rock under the floor.
      for (const z of [337, 348]) {
        const pier = moat.map((mesh) => mesh.geometry).length && hits(moat, -3, z).map((h) => h.point.y);
        assert.ok(Math.min(...pier) < southY - 0.2, `No pier under the bridge at z = ${z}`);
      }
      // The east end is closed with rock from the floor to the rim, where the old HaMillo podium stood.
      const side = new THREE.Raycaster(new THREE.Vector3(40, floorY + 4, 342), new THREE.Vector3(1, 0, 0), 0, 45);
      const end = side.intersectObjects(moat, false)[0];
      assert.ok(end && end.point.x > 56, 'The east end of the moat is open');
      return `${least.toFixed(1)} to ${most.toFixed(1)} m`;
    } finally {
      for (const item of disposables) item.dispose();
    }
  });
  await check('The wall across the mouth of the moat goes down below its floor', () => {
    const stone = named('ir-david-rishon-stone');
    const sluice = named('ir-david-rishon-sluice-floor');
    const south = terrainHeightAt(-59.5, 358.5);
    const top = hits([sluice], -59, 342)[0]?.point.y;
    assert.ok(top <= south - 9 + 0.3, `The floor of the sluice is only ${(south - top).toFixed(2)} m under the rim`);
    const wall = new THREE.Raycaster(new THREE.Vector3(-50, south - 9.4, 332), new THREE.Vector3(-1, 0, 0), 0, 20);
    assert.ok(wall.intersectObject(stone, false).length, 'The moat is open under the blocking wall');
  });
  await check('One depth for the moat in the source', () => {
    assert.ok(moatModule.FIRST_TEMPLE_MOAT_DEPTH_M >= 9);
    for (const file of ['firstTempleArchaeology.ts', 'jerusalemCity.ts']) {
      const text = readFileSync(new URL(`../src/builders/${file}`, import.meta.url), 'utf8');
      assert.doesNotMatch(text, /(?:Rim|South|SouthY|southRim)\s*-\s*(?:mToAmah\()?6\.8/, `${file} has a depth of its own`);
    }
  });

  // -------------------------------------------------------------------------
  console.log('\nThe core of Ir David in every era');
  // The pool, its steps and the masonry over the mouth belong to the tunnel, which stands in every era of the Beis HaMikdash.
  const spring = buildChizkiyahuTunnel();
  spring.group.updateMatrixWorld(true);
  const springParts = spring.group.children.flatMap((o) => (o.isMesh ? [o] : o.children)).filter((o) => /^Gihon/.test(o.name));
  for (const era of ERAS) {
    const meshes = await visit(era);
    await check(`${era}: the spring, its water and the way in are there`, () => {
      const { GIHON, SPRING_POOL, SPRING_RIM, SHILOACH, SHILOACH_DROP, springSteps } = tunnelData;
      // Over the mouth the cornice stands out 1.5 m, so the open water begins east of it.
      const spring = [...meshes, ...springParts];
      for (const x of [53.6, 55, 57.6]) for (const z of [549.4, 552, 554.6]) {
        const water = hits(spring, x, z, -50)[0];
        assert.ok(water && Math.abs(water.point.y - SPRING_POOL.water) < 0.001, `The pool is covered at (${x}, ${z}) by ${water?.object.name} at ${water?.point.y}`);
        assert.ok(water.point.y > highGround(x, z), `The pool is under the ground at (${x}, ${z})`);
      }
      for (const z of [548.4, 555.6]) {
        const kerb = hits(spring, 55, z, -50)[0];
        assert.ok(kerb && Math.abs(kerb.point.y - SPRING_RIM) < 0.001, 'The coping of the pool is missing');
      }
      for (const { x0, x1, y } of springSteps.slice(1)) {
        const tread = hits(spring, (x0 + x1) / 2, GIHON.z, -50)[0];
        assert.ok(tread && Math.abs(tread.point.y - y) < 0.001, 'The steps to the pool are missing');
      }
      // The dressed face over the mouth of the tunnel at the Shiloach.
      const y = SHILOACH.rim + 1.2;
      const face = new THREE.Raycaster(new THREE.Vector3(SHILOACH.x - 4, y, shiloachFaceZ(y - SHILOACH_DROP) + 1), new THREE.Vector3(0, 0, -1), 0, 1.2);
      assert.ok(face.intersectObjects(meshes, false).length, 'The face over the Shiloach exit is missing');
    });
    if (era === 'bayis_rishon') continue;
    await check(`${era}: no tower, glacis or hall of Bayis Rishon stands whole`, () => {
      const old = meshes.filter((mesh) => /rishon|spring-tower|millo|area-g|channel-ii|solomonic/.test(mesh.name));
      assert.deepEqual(old.map((mesh) => mesh.name), []);
      assert.deepEqual(meshes.filter((mesh) => mesh.userData.sourceId === 'gihon_spring_tower_channel_ii').map((mesh) => mesh.name), []);
      const tower = tall(monuments(meshes), [30, 60], [538, 566], 8);
      assert.equal(tower.length, 0, `A tower stands at the Gihon: ${JSON.stringify(tower[0])}`);
      // The wall of Nechemyah runs (90, 272) → (110, 350). The rest of the old glacis is open slope.
      const glacis = tall(monuments(meshes), [56, 126], [280, 344], 0.6, 2).filter(({ x, z }) => Math.abs(x - (90 + (z - 272) * (20 / 78))) > 6 && x > 12);
      assert.equal(glacis.length, 0, `Masonry of the glacis is left: ${JSON.stringify(glacis[0])}`);
    });
  }

  // -------------------------------------------------------------------------
  console.log('\nThe city in the days of Ezra and the Chashmonaim');
  const ezra = await visit('bayis_sheni_ezra');
  await check('The tower of Nechemyah stands on the crest of Area G', () => {
    const tower = named('ir-david-ezra-northern-tower');
    assert.ok(tower, 'The tower has no mesh of its own');
    assert.equal(tower.userData.sourceId, 'nehemiah_wall_northern_tower');
    const { min, max } = boxOf(tower);
    assert.ok(min.x >= -4 && max.x <= 20 && min.z >= 436 && max.z <= 474, `It covers x ${min.x.toFixed(0)}..${max.x.toFixed(0)}, z ${min.z.toFixed(0)}..${max.z.toFixed(0)}`);
    const cells = tall([tower], [min.x, max.x], [min.z, max.z], 8);
    assert.ok(cells.length > 60, 'No tower rises there');
    const middle = [cells.reduce((s, c) => s + c.x, 0) / cells.length, cells.reduce((s, c) => s + c.z, 0) / cells.length];
    assert.ok(middle[0] >= 2 && middle[0] <= 14 && middle[1] >= 440 && middle[1] <= 462, `The tower stands at (${middle.map((v) => v.toFixed(0))})`);
    // The old block stood at x 75..92, z 224..240 on the Ophel. Only the line of the wall itself may be there.
    const block = tall(monuments(ezra), [74, 83], [226, 240], 9);
    assert.equal(block.length, 0, 'The old tower on the Ophel is still there');
    return `pin ${pinStandsOver('ezra-nehemiah-tower', middle, max.y)} away`;
  });
  await check('The Kishle wall stands beside the citadel', () => {
    const wall = boxOf(named('kishle-hasmonean-first-wall'));
    const middle = [(wall.min.x + wall.max.x) / 2, (wall.min.z + wall.max.z) / 2];
    // The citadel of the model: towers at (-721, 120), (-735, 166) and (-710, 210), and the modern one at (-727.6, 166.7).
    const near = Math.hypot(Math.max(wall.min.x + 710, 0, -710 - wall.max.x), Math.max(wall.min.z - 210, 0, 210 - wall.max.z));
    assert.ok(near < 45, `It stands ${near.toFixed(0)} m from the south tower of the citadel`);
    assert.ok(wall.min.z > 166.7, 'The Kishle is on the south side of the citadel');
    const length = Math.hypot(wall.max.x - wall.min.x, wall.max.z - wall.min.z);
    assert.ok(length > 40 && length < 80, `The wall is ${length.toFixed(0)} m long`);
    return `pin ${pinStandsOver('ezra-kishle', middle, wall.max.y)} away`;
  });
  await check('The pin of the Baris is over the Baris', () => {
    const top = Math.max(...hits([named('hasmonean-baris-citadel')], -175, -238).map((h) => h.point.y));
    return `${pinStandsOver('ezra-baris', [-175, -238], top)}`;
  });
  await check('The excavated Broad Wall is 7 m wide, and its estimated line is not', () => {
    const ruin = near(ezra.filter((mesh) => mesh.name.startsWith('ezra-broken-outer-wall')), [-424, -288], [200, 232]);
    assert.ok(ruin.length, 'The ruin is missing');
    const widthAt = (x, z, [nx, nz]) => {
      let [low, high] = [Infinity, -Infinity];
      for (let u = -9; u <= 9; u += 0.1) if (hits(ruin, x + nx * u, z + nz * u).length) { low = Math.min(low, u); high = Math.max(high, u); }
      return high - low;
    };
    // A ruin has breaches. Most of the stretch still stands.
    const dug = Array.from({ length: 31 }, (_, i) => widthAt(-360 - i * 2, 222, [0, 1])).filter((w) => w > 0);
    assert.ok(dug.length >= 16, `Only ${dug.length} of 31 places have a wall`);
    assert.ok(Math.min(...dug) >= 6.6 && Math.max(...dug) <= 7.6, `The dug stretch is ${Math.min(...dug).toFixed(1)} to ${Math.max(...dug).toFixed(1)} m wide`);
    // West and east of the 65 m that were dug, the line is an estimate and keeps the usual width.
    const estimate = Array.from({ length: 30 }, (_, i) => -290 - i * 2).map((x) => widthAt(x, 211 + ((x + 268) * 11) / -90, [0, 1])).filter((w) => w > 0);
    assert.ok(estimate.length > 8 && estimate.every((w) => w > 2 && w < 5.2), `The estimated stretches are ${estimate.map((w) => w.toFixed(1))} m wide`);
    return `${Math.min(...dug).toFixed(1)} m`;
  });

  // -------------------------------------------------------------------------
  console.log('\nThe city in the days of Bayis Sheni');
  const sheni = await visit('bayis_sheni');
  await check('Bethesda: two basins of the published size, clear of Breichas Yisrael', () => {
    const { BETHESDA_COORDS: at } = cityModule;
    assert.ok(at, 'jerusalemCity.ts exports no BETHESDA_COORDS');
    const { north, south } = at;
    const { min, max } = boxOf(named('bethesda-twin-pools'));
    const { x: [bx0, bx1], z: [bz0, bz1] } = BREICHAS_YISRAEL;
    assert.ok(min.x >= bx1 || max.x <= bx0 || min.z >= bz1 || max.z <= bz0, `Bethesda covers x ${min.x.toFixed(0)}..${max.x.toFixed(0)}, z ${min.z.toFixed(0)}..${max.z.toFixed(0)}`);
    assert.ok(bz0 - max.z >= 2, 'The two pools touch');
    assert.ok(at.z <= -318 - 50 && at.z >= -318 - 65, `The middle is at z = ${at.z}`);
    assert.ok(Math.hypot(at.x - (min.x + max.x) / 2, at.z - (min.z + max.z) / 2) < 3, 'The constant and the building disagree');
    // The published plans, east–west by north–south, measured between the walls at the rim.
    const pool = named('bethesda-twin-pools');
    const size = ({ x, z, rimY }) => {
      const reach = (dx, dz) => new THREE.Raycaster(new THREE.Vector3(x, rimY - 0.05, z), new THREE.Vector3(dx, 0, dz), 0, 60).intersectObject(pool, false)[0]?.distance ?? Infinity;
      return [reach(1, 0) + reach(-1, 0), reach(0, 1) + reach(0, -1)];
    };
    const [n, s] = [size(north), size(south)];
    assert.ok(Math.abs(n[0] - 53) < 1 && Math.abs(n[1] - 40) < 1, `The north basin is ${n.map((v) => v.toFixed(1)).join(' × ')} m`);
    assert.ok(Math.abs(s[0] - 47) < 1 && Math.abs(s[1] - 52) < 1, `The south basin is ${s.map((v) => v.toFixed(1)).join(' × ')} m`);
    for (const basin of [north, south]) {
      const floor = Math.min(...hits([pool], basin.x, basin.z).filter((h) => h.face.normal.y > 0.9).map((h) => h.point.y));
      assert.ok(basin.rimY - floor > 13, `A basin is ${(basin.rimY - floor).toFixed(1)} m deep`);
    }
    return `x ${min.x.toFixed(0)}..${max.x.toFixed(0)}, z ${min.z.toFixed(0)}..${max.z.toFixed(0)}, pin ${pinStandsOver('sheni-bethesda', [at.x, at.z], north.rimY)} away`;
  });
  await check('Bethesda: broad steps go down into the southern basin only', () => {
    const { BETHESDA_COORDS: { north, south } } = cityModule;
    const pool = named('bethesda-twin-pools');
    const levels = ({ x, z, width, depth }) => {
      const found = new Set();
      for (let u = -width / 2 + 1; u < width / 2 - 1; u += 1) for (let v = -depth / 2 + 0.2; v < depth / 2 - 0.2; v += 0.2) {
        found.add(Math.round((hits([pool], x + u, z + v)[0]?.point.y ?? 0) * 20) / 20);
      }
      return found.size;
    };
    const [n, s] = [levels(north), levels(south)];
    assert.ok(s >= 12, `The southern basin has ${s} levels`);
    assert.ok(n <= 4, `The northern basin has ${n} levels`);
    return `${s} levels`;
  });
  await check('Bethesda: water fills both basins, and no ground, house or wall breaks it', () => {
    const { BETHESDA_COORDS: { north, south } } = cityModule;
    const { min, max } = boxOf(named('bethesda-twin-pools'));
    const site = near(sheni, [min.x, max.x], [min.z, max.z]);
    const basins = site.filter((mesh) => ['bethesda-twin-pools', 'herodian-city-water', 'herodian-recesses'].includes(mesh.name));
    for (const { x, z, width, depth, waterY, rimY } of [north, south]) {
      assert.ok(waterY < rimY);
      let wet = 0;
      for (let u = -0.48; u <= 0.481; u += 0.04) for (let v = -0.48; v <= 0.481; v += 0.04) {
        const [px, pz] = [x + u * width, z + v * depth];
        const [top, next] = hits(basins, px, pz);
        // Under the water lies a step or the dark sheet, and the ground stays under that.
        const seen = top.object.name === 'herodian-city-water' ? next : top;
        if (seen !== top) wet++;
        assert.ok(highGround(px, pz) < seen.point.y - 0.03, `The ground shows in the pool at (${px.toFixed(0)}, ${pz.toFixed(0)})`);
      }
      assert.ok(wet > 25 * 25 * 0.5, 'More than half of a basin must be water');
      const middle = hits(site, x, z + depth / 4)[0];
      assert.ok(Math.abs(middle.point.y - waterY) < 0.05, `${middle.object.name} covers the water`);
    }
    const mine = new Set(['bethesda-twin-pools', 'herodian-city-water', 'herodian-recesses']);
    const [matrix, p] = [new THREE.Matrix4(), new THREE.Vector3()];
    for (const mesh of sheni) {
      if (mesh.isInstancedMesh) for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        p.setFromMatrixPosition(matrix).applyMatrix4(mesh.matrixWorld);
        assert.ok(p.x < min.x - 1 || p.x > max.x + 1 || p.z < min.z - 1 || p.z > max.z + 1, `${mesh.name} stands in Bethesda at (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`);
      }
    }
    const others = site.filter((mesh) => !mine.has(mesh.name));
    for (let x = min.x; x <= max.x; x += 2) for (let z = min.z; z <= max.z; z += 2) {
      const hit = hits(others, x, z)[0];
      assert.ok(!hit || hit.point.y < lowGround(x, z) + 0.05, `${hit?.object.name} crosses Bethesda at (${x.toFixed(0)}, ${z.toFixed(0)})`);
    }
  });
  await check('The walls of Bethesda meet the ground all round', () => {
    const { min, max } = boxOf(named('bethesda-twin-pools'));
    for (let i = 0; i <= 40; i++) for (const [x, z] of [[min.x, 0], [max.x, 0], [0, min.z], [0, max.z]]) {
      const [px, pz] = [x || min.x + ((max.x - min.x) * i) / 40, z || min.z + ((max.z - min.z) * i) / 40];
      assert.ok(min.y < lowGround(px, pz) - 1, `The foundation hangs at (${px.toFixed(0)}, ${pz.toFixed(0)})`);
    }
  });
  await check('The tomb of the Bnei Chezir is written in the square script of its days', () => {
    const panel = named('bnei-chezir-priestly-inscription');
    assert.ok(panel, 'The inscription is missing');
    assert.equal(panel.userData.sourceId, 'kidron_tombs');
    const { map, bumpMap } = panel.material;
    assert.ok(map?.isDataTexture && bumpMap?.isDataTexture, 'The letters are not carved');
    // The bump map is dark where a letter is cut. Three lines of letters cover a good part of the stone.
    const { data, width } = bumpMap.image;
    let cut = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] < 120) cut++;
    assert.ok(cut > data.length / 4 * 0.02, 'The panel is blank');
    // The longest line ends in a final nun, so the leftmost letter of the stone is one. It is a plain nun if it has no tail.
    const columns = Array.from({ length: width }, () => []);
    for (let i = 0; i < data.length; i += 4) if (data[i] < 120) columns[(i / 4) % width].push(Math.floor(i / 4 / width));
    const left = columns.findIndex((rows) => rows.length);
    const rows = columns.slice(left, left + 16).flat();
    const tall = Math.max(...rows) - Math.min(...rows);
    assert.ok(tall > 44, `The final nun is only ${tall} texels high`);
    assert.ok(!fonts.some((font) => /\b47px\b/.test(font)), 'It still asks the browser for a book font');
    assert.equal(panel.material.side, THREE.FrontSide);
  });

  // -------------------------------------------------------------------------
  console.log('\nThe Tunnel of Chizkiyahu');
  const { vaultHeight, TUNNEL_LENGTH, CHANNEL_HALF, CHIZKIYAHU_TUNNEL_POINTS: path } = tunnelData;
  await check('The ceiling rises over the southern stretch to 4.5 m or more', () => {
    assert.equal(CHANNEL_HALF, 0.56, 'The width of the walk must not change');
    const heights = Array.from({ length: TUNNEL_LENGTH + 1 }, (_, d) => vaultHeight(d));
    const highest = Math.max(...heights);
    const at = heights.indexOf(highest);
    assert.ok(highest >= 4.5 && highest <= 5.1, `The highest place is ${highest.toFixed(2)} m`);
    assert.ok(at > TUNNEL_LENGTH * 0.75, `The highest place is ${at} m from the spring`);
    assert.ok(heights.slice(0, 340).every((h) => h >= 2.1 && h < 2.3), 'The northern and middle stretches must keep their height');
    assert.ok(heights.slice(0, at).every((h, i) => heights[i + 1] >= h - 1e-9), 'The ceiling dips on its way up');
    const steepest = Math.max(...heights.slice(1).map((h, i) => Math.abs(h - heights[i])));
    assert.ok(steepest < 0.16, `The ceiling jumps ${steepest.toFixed(2)} m in one metre`);
    return `${highest.toFixed(2)} m at ${at} m from the spring, ${heights.filter((h) => h >= 4.5).length} m long; ${heights.at(-1).toFixed(2)} m at the exit`;
  });
  const tunnel = buildChizkiyahuTunnel();
  try {
    tunnel.group.updateMatrixWorld(true);
    const vaults = tunnel.group.children.filter((o) => o.name === 'Rock-cut vault');
    await check('The drawn vault follows that height, and rock covers it everywhere', () => {
      const v = new THREE.Vector3();
      let cover = Infinity;
      for (const { geometry } of vaults) for (let i = 0; i < geometry.attributes.position.count; i++) {
        v.fromBufferAttribute(geometry.attributes.position, i);
        // The first 13 m run through the masonry at the spring.
        if (v.x > tunnelData.GIHON.x - 13 && Math.abs(v.z - tunnelData.GIHON.z) < 2) continue;
        cover = Math.min(cover, lowGround(v.x, v.z) - v.y);
      }
      assert.ok(cover > 0.8, `Only ${cover.toFixed(2)} m of rock is left over the vault`);
      const up = new THREE.Raycaster();
      for (let i = 4; i < path.length - 4; i += 13) {
        const [x, y, z] = path[i];
        up.set(new THREE.Vector3(x, y + 0.8, z), new THREE.Vector3(0, 1, 0));
        const hit = up.intersectObjects(vaults, false)[0];
        const d = (i * TUNNEL_LENGTH) / (path.length - 1);
        assert.ok(hit && Math.abs(hit.point.y - y - vaultHeight(d)) < 0.12, `The vault is ${hit && (hit.point.y - y).toFixed(2)} m high ${d.toFixed(0)} m from the spring, not ${vaultHeight(d).toFixed(2)} m`);
      }
      return `${cover.toFixed(2)} m of rock`;
    });
  } finally {
    tunnel.dispose();
  }
  const { OUTLETS } = tunnelData;
  assert.ok(OUTLETS);
  for (const era of ERAS) {
    const own = new Set();
    tunnel.group.traverse((o) => { if (o.isMesh) own.add(o.name); });
    const meshes = (await visit(era)).filter((mesh) => !mesh.isInstancedMesh && !own.has(mesh.name));
    await check(`${era}: no footing of the city comes through the vault`, () => {
      const up = new THREE.Raycaster();
      for (let i = 6; i < path.length - 14; i += 2) {
        const [x, y, z] = path[i];
        const [a, b] = [path[i - 1], path[i + 1]];
        const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
        const [nx, nz] = [(b[2] - a[2]) / len, (a[0] - b[0]) / len];
        const height = vaultHeight((i * TUNNEL_LENGTH) / (path.length - 1));
        // Straight up beside both walls and in the middle, and across at several heights. A footing is a closed box, so its
        // underside or a side of it is hit from within the passage.
        for (const r of [-0.5, 0, 0.5]) {
          up.set(new THREE.Vector3(x + nx * r, y + 0.05, z + nz * r), new THREE.Vector3(0, 1, 0));
          up.far = height + 0.1;
          const hit = up.intersectObjects(meshes, false)[0];
          assert.ok(!hit, `${hit?.object.name} hangs ${hit?.distance.toFixed(1)} m over the bed at (${x.toFixed(0)}, ${z.toFixed(0)})`);
        }
      }
    });
  }

  // -------------------------------------------------------------------------
  console.log('\nWhat was dug up, and what is an estimate');
  /**
   * Goes up from a mesh as `certaintyLens.ts` does: the first object with `cityLayer` or a source decides. The parts here are
   * marked on a group, because `scripts/test.mjs` takes a mesh with `cityLayer` for a part of `CityExpansion`.
   */
  const layerOf = (mesh) => {
    for (let at = mesh; at; at = at.parent) {
      if (at.userData.cityLayer !== undefined) return at.userData.cityLayer;
      if (at.userData.sourceId !== undefined) return 'attested';
    }
    return undefined;
  };
  const layers = {
    bayis_rishon: {
      estimated: { 'mishneh-four-room-houses': 'broad_wall', 'ir-david-warrens-shaft-entrance-stone': 'warrens_shaft_gihon' },
      attested: { 'ir-david-rishon-area-g-stone': 'area_g_house_of_bullae', 'ir-david-warrens-shaft': 'warrens_shaft_gihon', 'ir-david-gihon-spring-tower': 'gihon_spring_tower_channel_ii' },
    },
    bayis_sheni_ezra: {
      estimated: { 'ir-david-ezra-stone': 'nehemiah_wall_northern_tower', 'givati-seleucid-acra': 'givati_seleucid_acra_chanukah' },
      attested: { 'ir-david-ezra-northern-tower': 'nehemiah_wall_northern_tower', 'kishle-hasmonean-first-wall': 'kishle_hasmonean_first_wall_2025' },
    },
    bayis_sheni: {
      estimated: { 'herodian-tabernae': 'pilgrimage_road_measures', 'third-wall-northern-arc': 'second_temple_ashlar_quarries_walls' },
      attested: { 'antonia-rock-scarp': 'second_temple_ashlar_quarries_walls', 'bethesda-twin-pools': 'pools_of_bethesda_aqueducts' },
    },
  };
  for (const [era, wanted] of Object.entries(layers)) {
    const meshes = await visit(era);
    await check(`${era}: a part that no excavation found says so, and a find does not`, () => {
      for (const [layer, parts] of Object.entries(wanted)) for (const [name, source] of Object.entries(parts)) {
        const found = meshes.filter((mesh) => mesh.name === name);
        assert.equal(found.length, 1, `${found.length} meshes are named ${name}`);
        assert.equal(layerOf(found[0]), layer, name);
        assert.equal(found[0].userData.cityLayer, undefined, `${name} would count as a part of CityExpansion`);
        assert.equal(sourceIdOf(found[0]), source, `${name} opens the wrong card`);
      }
      return Object.keys(wanted.estimated).join(', ');
    });
    if (era === 'bayis_sheni') await check('The rock scarp of the Antonia and the arc of the Third Wall are two meshes', () => {
      const [scarp, arc] = ['antonia-rock-scarp', 'third-wall-northern-arc'].map((name) => boxOf(meshes.find((mesh) => mesh.name === name)));
      assert.ok(scarp.min.z > -290 && scarp.max.z < -250 && scarp.min.x > -225 && scarp.max.x < -100, 'The scarp holds more than the rock at the Antonia');
      assert.ok(arc.max.z < -430, 'The arc comes down to the Antonia');
    });
  }
  await check('The tunnel is a find, and its pool, jambs, lamps and ledges are not', () => {
    const parts = [];
    tunnel.group.traverse((o) => { if (o.isMesh) parts.push(o); });
    assert.ok(parts.every((mesh) => mesh.userData.cityLayer === undefined), 'A mesh of the tunnel would count as a part of CityExpansion');
    const of = (name) => {
      const found = parts.filter((mesh) => mesh.name === name);
      assert.ok(found.length, `The tunnel has no ${name}`);
      return found;
    };
    for (const name of ['Gihon springhouse walls', 'Gihon pool and steps', 'Shiloach portal jambs', 'Recessed olive oil lamps', 'Wicks', 'Hewn lamp ledges', 'Shiloach outlet steps']) {
      for (const mesh of of(name)) {
        assert.equal(layerOf(mesh), 'estimated', name);
        assert.equal(sourceIdOf(mesh), 'chizkiyahu_tunnel', name);
      }
    }
    for (const name of ['Rock-cut vault', 'Rock-cut threshold', 'Gihon water', 'Shiloach inscription']) {
      for (const mesh of of(name)) assert.equal(layerOf(mesh), 'attested', name);
    }
  });

  // -------------------------------------------------------------------------
  console.log('\nThe people on the way up');
  // The Stepped Road is laid out with Bayis Sheni, and it is not drawn in Bayis Shlishi.
  await visit('bayis_sheni');
  await visit('bayis_shlishi');
  const paint = new THREE.MeshStandardMaterial();
  const land = scene.buildJerusalemTerrain(new Proxy({}, { get: (_, key) => (key === 'createLinkedVariant' ? () => ({ material: paint, dispose() {} }) : key === 'syncLinked' ? () => {} : paint) }),
    new Proxy({}, { get: () => ({ value: new THREE.Vector3(0, 1, 0) }) }), {});
  // As in the app without the photograph, the ground is raised to the modern road.
  land.setModernAerial(null, null, true);
  for (const coarse of [false, true]) await check(`bayis_shlishi: every step on the way up has something under the shoe, on the ${coarse ? 'coarse' : 'fine'} ground and on the modern road`, () => {
    land.setCoarse(coarse);
    const meshes = shown();
    const [legs] = meshes.filter(({ name }) => name === 'aliyah-laregel-legs');
    const bodies = meshes.filter(({ name }) => /^aliyah-laregel-(man|woman|child|elder)$/.test(name));
    assert.ok(legs && bodies.length, 'Nobody walks up');
    const modernRoad = scene.modernPerimeter(false);
    const road = near(meshes.filter(({ parent }) => parent?.name === 'modern-perimeter'), [-160, -110], [345, 390]);
    assert.ok(road.length >= 2, 'The road or its kerbs are missing');
    const [at, sole] = [new THREE.Matrix4(), new THREE.Vector3()];
    let [pairs, onRoad, highest] = [0, 0, -Infinity];
    // How far the lower side of a shoe is over what is drawn below it. The kerb stands a metre high, so the ray starts well above it.
    const clearance = (i) => {
      legs.getMatrixAt(i, at);
      if (at.getMaxScaleOnAxis() < 0.3) return null;
      sole.set(0, -0.88, 0.042).applyMatrix4(at);
      const earth = drawnTerrainHeightAt(sole.x, sole.z, coarse);
      // A shoe is 24 cm long. Within 1 cm of the edge of a kerb its middle may count for either side.
      const [low, high] = sole.z > 345 && sole.z < 390
        ? [-0.01, 0.01].map((d) => hits(road, sole.x, sole.z + d, sole.y + 4)[0]?.point.y ?? -Infinity).sort((a, b) => a - b) : [-Infinity, -Infinity];
      return { off: sole.y - Math.max(high, earth), inStone: low - sole.y, stone: high > earth, x: sole.x, z: sole.z };
    };
    for (let time = 0; time < 700; time += 0.25) {
      city.update(time, 0.016);
      // On a slope a stretched shoe in front goes into the earth and the one behind lifts off, so there the middle of the body counts.
      for (const body of bodies) for (let i = 0; i < body.count; i++) {
        body.getMatrixAt(i, at);
        const { x, y, z } = sole.setFromMatrixPosition(at);
        const over = y - drawnTerrainHeightAt(x, z, coarse);
        assert.ok(Math.abs(over) < 0.02 || modernRoad.nearest(x, z, 5.2), `A body is ${over.toFixed(3)} m over the ground at (${x.toFixed(2)}, ${z.toFixed(2)}) after ${time} s`);
      }
      for (let i = 0; i < legs.count; i += 2) {
        const shoes = [clearance(i), clearance(i + 1)];
        if (!shoes[0] || !shoes[1]) continue;
        const { off, x, z } = shoes[0].off < shoes[1].off ? shoes[0] : shoes[1];
        const where = `(${x.toFixed(2)}, ${z.toFixed(2)}) after ${time} s`;
        // A leg that is stretched forward or back lifts its shoe by up to 9 cm.
        assert.ok(off < 0.13, `Both shoes are ${off.toFixed(3)} m or more over what is drawn at ${where}`);
        for (const shoe of shoes) assert.ok(shoe.inStone < 0.03, `A shoe is ${shoe.inStone.toFixed(3)} m in the stone of the road at ${where}`);
        if (shoes[0].stone || shoes[1].stone) onRoad++;
        highest = Math.max(highest, off);
        pairs++;
      }
    }
    assert.ok(onRoad > 100, 'Nobody crosses the modern road');
    return `${pairs} pairs of shoes, ${onRoad} of them on the road; the lower shoe at most ${highest.toFixed(3)} m over it`;
  });
  land.setCoarse(false);
  land.setModernAerial(null, null, false);
  land.dispose();

  // -------------------------------------------------------------------------
  console.log('\nThe words on the pins');
  await check('Every Hebrew text is pure Hebrew, and every pin has a source', () => {
    for (const pin of Object.values(ERA_PINS).flat()) {
      for (const text of [pin.title.he, pin.note.he]) assert.doesNotMatch(text, /[A-Za-z]/, `${pin.id}: ${text}`);
      assert.ok(SOURCE_MAP[pin.sourceId] ?? SOURCE_MAP.get?.(pin.sourceId), `${pin.id} points to no source`);
    }
  });
  const says = (id, en, he, not = /$^/) => check(`${id} says what the catalogue says`, () => {
    const { note } = pinOf(id);
    for (const pattern of [en].flat()) assert.match(note.en, pattern);
    for (const pattern of [he].flat()) assert.match(note.he, pattern);
    for (const text of [note.en, note.he]) assert.doesNotMatch(text, not);
  });
  await says('sheni-western-stone', [/250–300 tonnes/, /radar/i, /550–600/], [/250–300 טון/, /מכ״ם/, /550–600/], /570/);
  await says('sheni-trumpeting', [/trumpet/i, /chatzotzros/i, /Shabbos/, /Sukkah 53b/], [/חצוצרות/, /שבת/, /סוכה נ״ג/], /shofar/i);
  await says('shlishi-ritmeyer', [/large ashlar stones/, /lowest step/], [/אבני גזית גדולות/, /המדרגה התחתונה/], /scarp|מדרגת סלע/);
  await says('rishon-gihon', [/108 m below/, /walk/i], [/108 מ׳ מתחת/, /הולכים/], /schematic|stair|סכמטי/i);
  await says('ezra-nehemiah-tower', [/Area G/], [/שטח ג׳/], /שטח ז׳/);
  await says('rishon-bullae', [/Area G/], [/שטח ג׳/], /שטח ז׳/);
} finally {
  city?.dispose();
  await vite.close();
}

if (failures.length) {
  console.log(`\n${failures.length} FAILED:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log('\nALL CITY ARCHAEOLOGY CHECKS PASSED');
process.exit(0);
