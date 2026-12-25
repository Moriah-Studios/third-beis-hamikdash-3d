#!/usr/bin/env node
/**
 * node scripts/test-mount-elevations-huldah-xray.mjs
 *
 * One survey table (`MOUNT_SURVEY_DROP`, `mountLevels`) gives the heights of the gates in all three layers of the Mount: Herod's
 * Mount (`templeEras.ts`), the platform under the Third House (`existingPlatform.ts`) and today's Mount (`presentDayMount.ts`).
 * This builds the layers and the X-ray and measures the stones themselves: gates, stairs, tunnels, Wilson's Arch, the Eastern Wall
 * and the cisterns. It compares the drawn stairs with the ground of the app, and walks them at every size of the amah.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { createServer } from 'vite';

const vite = await createServer({
  configFile: false, server: { middlewareMode: true, watch: null, ws: false },
  appType: 'custom', optimizeDeps: { noDiscovery: true }, logLevel: 'error',
});
const load = (name) => vite.ssrLoadModule(`/src/${name}.ts`);
const near = (got, want, eps, where) => assert.ok(Math.abs(got - want) <= eps, `${where}: expected ${want} ± ${eps}, got ${got}`);
const within = (got, low, high, where) => assert.ok(got >= low && got <= high, `${where}: expected ${low} to ${high}, got ${got}`);
const quiet = [console.warn, console.error];

try {
  const mount = await load('data/herodianMount');
  const { MOUNT_DECK, MOUNT_SURVEY_DROP, WILSON_ARCH, EAST_WALL_SURVEY, CISTERN_8, RITMEYER_STEP, HERODIAN_WALLS_AMOS, HERODIAN_WORLD_METERS: W } = mount;
  const { AMAH, LEVELS } = await load('data/dimensions');
  const { buildJerusalemTerrain, drawnTerrainHeightAt, terrainHeightAt } = await load('engine/scene');
  const { CinematicFlythrough, WalkGround } = await load('cinematic/flythrough');
  const { AMAH_STANDARDS, templeAmosToWorldMeters } = await load('data/units');
  const SIZES = Object.values(AMAH_STANDARDS).map(({ meters }) => meters);
  const { huldahLayout, huldahSill, huldahCeiling, chuldahSteps, SOUTHERN_STEP } = await load('builders/huldahInteriors');
  const { southernSteps } = await load('builders/southernFlights');

  // -------------------------------------------------------------------------
  console.log('1. The survey table');
  assert.deepEqual({ ...MOUNT_SURVEY_DROP }, {
    huldahSill: 12.2, barclayLintel: 6.6, barclaySill: 15.4, warrenSill: 9.1, wilsonCrown: 2.4,
    robinsonSpring: 9.8, goldenGateSill: 7.3, westernStoneTop: 9.2,
  }, 'the surveyed drops below the court');
  near(MOUNT_DECK.existing, LEVELS.approach * AMAH, 1e-9, 'the court under the Third House is the approach level of the walker');
  for (const [layer, deck] of Object.entries(MOUNT_DECK)) {
    for (const [key, y] of Object.entries(mount.mountLevels(deck))) near(deck - y, MOUNT_SURVEY_DROP[key], 1e-9, `${layer} ${key}`);
  }
  near(huldahSill('sheni'), MOUNT_DECK.sheni - 12.2, 1e-9, 'sill under Herod\'s court');
  near(huldahSill('existing'), MOUNT_DECK.existing - 12.2, 1e-9, 'sill under the court of the Third House');
  near(mount.bedrockY(mount.MORIAH_SUMMIT_M), 0.7, 1e-9, 'the summit of the rock');

  // -------------------------------------------------------------------------
  // Build the layers. The builders paint small canvases, which do not matter here.
  const pen = new Proxy({}, {
    get: (_, key) => (key === 'getImageData' || key === 'createImageData' ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
      : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
    set: () => true,
  });
  const element = () => ({ width: 1, height: 1, style: {}, getContext: () => pen, addEventListener() {}, removeEventListener() {} });
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  globalThis.document = { createElement: element, createElementNS: element };
  console.warn = console.error = () => {}; // photos do not load without a browser
  const { createMaterialLibrary } = await load('materials/textures');
  const materials = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
  const platform = (await load('builders/existingPlatform')).buildExistingPlatform(materials);
  const today = (await load('builders/presentDayMount')).buildPresentDayMount(() => []);
  today.setMode('present_only', 'bayis_shlishi');
  const house = (await load('builders/templeArchitecture')).buildLentArchitecture(materials);
  const vessels = (await load('builders/sacredVessels')).buildSacredVessels(materials);
  const eras = (await load('builders/templeEras')).buildTempleEras(materials, [house.group, vessels.group], { persistentGeometryCache: false, kohanimGroup: new T.Group() });
  eras.setEra('bayis_sheni');
  delete globalThis.document; // the X-ray leaves out its legend
  const xray = (await load('builders/subterraneanXray')).buildSubterraneanXray();
  const { BETHESDA_COORDS } = await load('builders/jerusalemCity');
  [console.warn, console.error] = quiet;

  platform.group.visible = true;
  const layers = { sheni: eras.group.children.find((c) => c.visible), existing: platform.group, presentDay: today.group };
  for (const root of [...Object.values(layers), xray.group]) root.updateMatrixWorld(true);

  /** The triangles of a layer that reach into a box of the world, as small meshes. The rays are then quick. */
  const stonesIn = (root, [x0, y0, z0], [x1, y1, z1]) => {
    const region = new T.Box3(new T.Vector3(x0, y0, z0), new T.Vector3(x1, y1, z1));
    const found = new Map();
    const matrix = new T.Matrix4(), own = new T.Matrix4(), box = new T.Box3(), tri = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
    root.traverseVisible((o) => {
      const at = o.isMesh && !o.name.endsWith('-far') && o.geometry.getAttribute('position'); // not the coarse copy for a distant view
      if (!at) return;
      const { side } = Array.isArray(o.material) ? o.material[0] : o.material;
      const index = o.geometry.index;
      o.geometry.boundingBox ?? o.geometry.computeBoundingBox();
      for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
        matrix.copy(o.matrixWorld);
        if (o.isInstancedMesh) matrix.multiply((o.getMatrixAt(k, own), own));
        if (!box.copy(o.geometry.boundingBox).applyMatrix4(matrix).intersectsBox(region)) continue;
        if (!found.has(side)) found.set(side, []);
        const list = found.get(side);
        for (let i = 0; i < (index ?? at).count; i += 3) {
          tri.forEach((v, j) => v.fromBufferAttribute(at, index ? index.getX(i + j) : i + j).applyMatrix4(matrix));
          if (box.setFromPoints(tri).intersectsBox(region)) for (const v of tri) list.push(v.x, v.y, v.z);
        }
      }
    });
    return [...found].map(([side, list]) => new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(list, 3)), new T.MeshBasicMaterial({ side })));
  };
  const caster = new T.Raycaster();
  const cast = (meshes, from, dir, far) => {
    caster.set(new T.Vector3(...from), new T.Vector3(...dir).normalize());
    caster.far = far;
    return caster.intersectObjects(meshes, false);
  };
  /** The heights of all corners of stones round a point of the plan. */
  const heightsAt = (meshes, [x, z], radius) => meshes.flatMap(({ geometry }) => {
    const at = geometry.getAttribute('position').array;
    const ys = [];
    for (let i = 0; i < at.length; i += 3) if (Math.hypot(at[i] - x, at[i + 2] - z) < radius) ys.push(at[i + 1]);
    return ys;
  });

  // -------------------------------------------------------------------------
  console.log('2. The gates stand at their surveyed heights in every layer');
  const GATES = {
    doubleGate: ['huldahSill'], tripleGate: ['huldahSill'], barclay: ['barclayLintel', 'barclaySill'],
    warren: ['warrenSill', 'westernStoneTop'], robinson: ['robinsonSpring'],
  };
  for (const [layer, root] of Object.entries(layers)) {
    const levels = mount.mountLevels(MOUNT_DECK[layer]);
    for (const [gate, keys] of Object.entries(GATES)) {
      const [x, z] = W[gate];
      const ys = heightsAt(stonesIn(root, [x - 9, -40, z - 9], [x + 9, 2, z + 9]), [x, z], 9);
      for (const key of keys) {
        // The present Western Wall Plaza hides the foot of Barclay's Gate under the Third House.
        if (layer === 'existing' && key === 'barclaySill') continue;
        const off = Math.min(...ys.map((y) => Math.abs(y - levels[key])));
        assert.ok(off < 0.03, `${layer}: nothing of ${gate} stands at ${key} ${levels[key].toFixed(2)} m. The nearest edge is ${off.toFixed(2)} m off`);
      }
    }
  }
  // The Golden Gate belongs to a later age, so only today's Mount has it.
  const golden = mount.mountLevels(MOUNT_DECK.presentDay).goldenGateSill;
  const [goldenX, goldenZ] = mount.HERODIAN_AMOS.goldenGate.map((v) => v * AMAH);
  const goldenOff = Math.min(...heightsAt(stonesIn(today.group, [goldenX - 9, -14, goldenZ - 9], [goldenX + 9, 0, goldenZ + 9]), [goldenX, goldenZ], 9).map((y) => Math.abs(y - golden)));
  assert.ok(goldenOff < 0.03, `the sill of the Golden Gate is ${goldenOff.toFixed(2)} m off`);
  console.log('  PASS  sills, lintels, springings and the Western Stone in 3 layers, and the Golden Gate of today\'s Mount');

  // Wilson's Arch: height of the crown, clear span from pier to pier, and length of the vault.
  for (const [layer, root] of Object.entries(layers)) {
    const crown = mount.mountLevels(MOUNT_DECK[layer]).wilsonCrown;
    const [x, z] = W.wilson;
    const arch = stonesIn(root, [x - 20, -20, z - 9], [x + 2, 2, z + 9]);
    const side = (dir) => cast(arch, [x - 7, crown - 8, z], [dir, 0, 0], 14)[0]?.point.x ?? assert.fail(`${layer}: no pier of Wilson's Arch`);
    const [east, west] = [side(1), side(-1)];
    near(east - west, WILSON_ARCH.span, 0.1, `${layer}: span of Wilson's Arch`);
    const middle = (east + west) / 2;
    const over = (dz) => cast(arch, [middle, crown - 1.5, z + dz], [0, 1, 0], 3).find((hit) => Math.abs(hit.point.y - crown) < 0.35);
    near(over(0)?.point.y ?? NaN, crown, 0.06, `${layer}: crown of Wilson's Arch`);
    let covered = 0;
    for (let dz = -9; dz <= 9; dz += 0.05) covered += over(dz) ? 0.05 : 0;
    near(covered, WILSON_ARCH.width, 0.25, `${layer}: width of Wilson's Arch`);
  }
  near(WILSON_ARCH.span, 42 * 0.3048, 0.01, '42 ft');
  console.log('  PASS  Wilson\'s Arch: 12.8 m span, 12.8 m wide, crown 2.4 m under each court');

  // -------------------------------------------------------------------------
  console.log('3. The Southern Steps and the Chuldah tunnels');
  const yaw = HERODIAN_WALLS_AMOS.southYaw, cos = Math.cos(yaw), sin = Math.sin(yaw);

  // The Southern Steps outside. As excavated, a narrow tread and a broad one take turns: 0.3 m and 0.9 m, with risers of about 0.2 m.
  assert.deepEqual({ ...SOUTHERN_STEP }, { narrow: 0.3, broad: 0.9, riser: 0.2 }, 'the excavated steps');
  const site = chuldahSteps(0, () => -6, 1, 20);
  assert.equal(site.length, 30, 'a hillside 6 m below the gate gives 30 steps, as at the Double Gate');
  site.forEach(({ d0, d1, y }, i) => {
    near(d1 - d0, i % 2 ? 0.9 : 0.3, 1e-9, `step ${i + 1}: depth`);
    near(y, -0.2 * (i + 1), 1e-9, `step ${i + 1}: height`);
  });
  for (const [layer, root] of Object.entries(layers)) for (const gate of ['doubleGate', 'tripleGate']) {
    // Read the treads off the built stones, from the landing down.
    const [gx, gz] = W[gate];
    const sill = mount.mountLevels(MOUNT_DECK[layer]).huldahSill;
    const stones = stonesIn(root, [gx - 1, -40, gz], [gx + 2, sill + 0.5, gz + 31]);
    const found = [];
    for (let d = 0.9; d < 31; d += 0.01) {
      const y = cast(stones, [gx + d * sin, sill + 0.4, gz + d * cos], [0, -1, 0], 30)[0]?.point.y ?? -Infinity;
      if (found.length && Math.abs(found.at(-1).y - y) < 0.02) found.at(-1).depth += 0.01;
      else found.push({ y, depth: 0.01 });
      if (y < terrainHeightAt(gx + d * sin, gz + d * cos)) break;
    }
    // From the first tread to the last whole one. After it comes the ground, which has no risers.
    const steps = found.filter(({ y }) => y < sill - 0.1);
    const ends = steps.findIndex(({ y }, i) => i > 0 && steps[i - 1].y - y < 0.17);
    const treads = steps.slice(0, (ends < 0 ? steps.length : ends) - 1);
    assert.ok(treads.length >= 20, `${layer} ${gate}: only ${treads.length} steps`);
    treads.forEach(({ depth, y }, i) => {
      const where = `${layer} ${gate}, step ${i + 1}`;
      const wide = i % 2 === 1;
      const next = treads[i + (i + 1 < treads.length ? 1 : -1)].depth;
      assert.ok(wide ? depth > 2 * next : next > 2 * depth, `${where}: a narrow and a broad tread must take turns, got ${depth.toFixed(2)} m beside ${next.toFixed(2)} m`);
      within(depth, wide ? 0.44 : 0.18, wide ? 0.92 : 0.33, `${where}: depth`);
      within((treads[i - 1]?.y ?? sill) - y, 0.17, 0.325, `${where}: riser`);
    });
    const mean = (wide) => treads.filter((_, i) => i % 2 === wide).reduce((sum, t, _, all) => sum + t.depth / all.length, 0);
    console.log(`  PASS  ${layer} ${gate}: at least ${treads.length} steps outside, treads of ${mean(0).toFixed(2)} m and ${mean(1).toFixed(2)} m by turns, risers of ${(treads[0].y - treads[1].y).toFixed(2)} m`);
  }

  /** The highest thing that the walker of the app stands on or runs into at a point of the plan, in metres. Points are in amos. */
  const collider = (walk, x, z) => AMAH * walk.solids.reduce((top, solid) => (
    x < solid.x[0] || x > solid.x[1] || z < solid.z[0] || z > solid.z[1] ? top : Math.max(top, solid.top(x, z))), -Infinity);
  /**
   * Feet at height `y`, `d` metres out from a gate, must rest on the tread under the middle of the walker, or on the ground where
   * that covers it. The ground lies between `low` and `high`, which are one height wherever it is known. On the very edge of a
   * riser either side of it will do. Returns whether a tread carries him.
   */
  const onStone = (steps, d, y, [low, high], what) => {
    const tread = (at) => (at < steps.last ? steps.floor(at) : -Infinity);
    const treads = [d - 1e-6, d + 1e-6].map(tread);
    assert.ok(treads.some((v) => y > Math.max(v, low) - 0.002 && y < Math.max(v, high) + 0.002),
      `${what}, ${d.toFixed(3)} m out: feet at ${y.toFixed(3)}, where the tread is at ${tread(d).toFixed(3)} and the ground from ${low.toFixed(3)} to ${high.toFixed(3)}`);
    return treads.every((v) => v > high);
  };
  const groundFor = (era, meters = AMAH, presentOnly = false) => {
    const walk = new WalkGround();
    walk.setAmahMeters(meters);
    walk.setEra(era);
    walk.setExistingPlatform(true);
    walk.setPresentDayOnly(presentOnly);
    return walk;
  };

  // The scene needs this file through `engine/portalCells.ts`. If it imports the scene in turn, the built app does not start.
  assert.doesNotMatch(readFileSync(new URL('../src/builders/huldahInteriors.ts', import.meta.url), 'utf8'), /from '\.\.\/engine\/scene'/, 'huldahInteriors.ts must not import the scene');

  // The walker stands on the same treads and stops at the same parapets as are drawn: every tread, near both of its edges.
  for (const [layer, root] of Object.entries(layers)) for (const [gate, bays] of [['doubleGate', 2], ['tripleGate', 3]]) {
    const steps = southernSteps(layer, bays, terrainHeightAt);
    const [gx, gz] = W[gate];
    const half = steps.width / 2, wide = steps.cheek?.wide ?? 0;
    const walk = groundFor(layer === 'sheni' ? 'bayis_sheni' : 'bayis_shlishi', AMAH, layer === 'presentDay');
    const stones = stonesIn(root, [gx - half - 6, -60, gz - 2], [gx + half + 6, steps.landing + 3, gz + steps.last + 6]);
    let seen = 0;
    for (const u of [-half - wide - 0.02, -half - wide + 0.02, -half - 0.02, -half + 0.02, -half / 2, 0.3, half - 0.02, half + 0.02, half + wide - 0.02, half + wide + 0.02]) {
      const over = Math.abs(u) - half;
      if (over > 0 && !wide) continue; // no parapets on today's steps, and the ground begins beside them
      for (const { d0, d1, y } of [{ d0: 0.6, d1: steps.start, y: steps.landing }, ...steps.treads]) for (const d of [d0 + 0.01, d1 - 0.01]) {
        if (Math.abs(u) < 11 && d < 0.95) continue; // the piers and the pilasters of the portal stand on the landing
        const [x, z] = [gx + u * cos + d * sin, gz - u * sin + d * cos];
        const parapet = over > 0 && d < steps.end;
        const want = over <= 0 ? y : over < wide && parapet ? y + steps.cheek.rise : -Infinity;
        const where = `${layer} ${gate}, ${u.toFixed(2)} m across and ${d.toFixed(2)} m out`;
        const drawn = cast(stones, [x, steps.landing + 2.5, z], [0, -1, 0], 70)[0]?.point.y ?? -Infinity;
        const solid = collider(walk, x / AMAH, z / AMAH);
        if (want === -Infinity) {
          // Beside the flight there is only the hill, or a bath or a street that lies on it.
          assert.ok(solid < y + 0.3 && drawn < y + 0.3, `${where}: something stands beside the parapet, drawn at ${drawn} and solid at ${solid}`);
          continue;
        }
        // Today's excavations have a paving, which covers the lowest treads where the ground is higher. The baths of the Ophel lie on
        // the hill, over the lowest part of Herod's flight, which only a larger amah lifts out of the ground.
        const covered = layer === 'presentDay' || d > steps.end;
        if (!covered || drawn < y - 0.002) near(drawn, want, 0.002, `${where}: drawn stone`);
        near(solid, want, 0.002, `${where}: solid of the walker`);
        seen++;
      }
    }
    assert.ok(seen > 300, `${layer} ${gate}: only ${seen} places compared`);
    console.log(`  PASS  ${layer} ${gate}: ${seen} places where the drawn steps and parapets are the solids of the walker`);
  }

  for (const existing of [false, true]) for (const bays of [2, 3]) {
    const name = `${existing ? 'Third House' : 'Second Temple'}, ${bays === 2 ? 'Double' : 'Triple'} Gate`;
    const L = huldahLayout(existing, bays);
    const gate = W[bays === 2 ? 'doubleGate' : 'tripleGate'];
    const at = (u, d) => [gate[0] + u * cos + d * sin, gate[1] - u * sin + d * cos];

    // One even climb. The treads stay near the line of the slope, and every riser is a low one.
    const slope = T.MathUtils.radToDeg(Math.atan2(L.exitY - L.hallY, L.climb - L.exit));
    within(slope, 11, 13, `${name}: slope`);
    near(L.treads.at(-1).y, L.exitY, 1e-6, `${name}: the last tread is level with the court`);
    let before = L.hallY;
    for (const { d0, d1, y } of L.treads) {
      within(y - before, 0.1, 0.2, `${name}: riser at ${d0}`);
      within(d1 - d0, 0.6, 1.1, `${name}: tread at ${d0}`);
      assert.ok(y - L.profile(d1) > -0.02 && y - L.profile(d0) < 0.12, `${name}: a tread leaves the slope at ${d0}`);
      before = y;
    }

    // The stones as built: the floor lies where the layout says, and there is room overhead all the way.
    const [ax, az] = at(0, L.exit), [bx, bz] = at(0, 2);
    const stones = stonesIn(layers[existing ? 'existing' : 'sheni'], [Math.min(ax, bx) - 9, -20, az - 3], [Math.max(ax, bx) + 9, 6, bz]);
    const lanes = bays === 2 ? [-0.5, 0.5] : [-0.66, 0, 0.66];
    let head = Infinity;
    for (const lane of lanes) for (let d = -4.1; d > L.exit; d -= 0.93) {
      const [x, z] = at(lane * L.half, d);
      const y = L.floor(d);
      const [down] = cast(stones, [x, y + 1.6, z], [0, -1, 0], 3);
      const nosing = [d - 0.04, d + 0.04].map(L.floor).find((v) => Math.abs(v - down?.point.y) < 0.03); // the edge of a tread hangs over a little
      near(down?.point.y ?? NaN, nosing ?? y, 0.03, `${name}: floor of the lane ${lane} at ${d.toFixed(1)}`);
      const [up] = cast(stones, [x, y + 0.5, z], [0, 1, 0], 12);
      if (d > L.shaft) {
        assert.ok(up, `${name}: no vault over ${d.toFixed(1)}`);
        assert.ok(up.point.y > huldahCeiling(L, lane * L.half, d) - 0.35, `${name}: something hangs under the vault at ${d.toFixed(1)}`);
      }
      if (up) head = Math.min(head, up.point.y - y);
      // Nothing stands in the way at the height of the chest.
      assert.ok(!cast(stones, [x, y + 1.2, z], [-sin, 0, -cos], 0.93)[0], `${name}: the lane ${lane} is blocked at ${d.toFixed(1)}`);
    }
    assert.ok(head > 2.3, `${name}: only ${head.toFixed(2)} m of headroom`);

    // On foot from the hillside over the Southern Steps, through the gate and up to the court, and back again, at every size of the
    // amah. Another size resizes Herod's Mount as a whole. The platform under the Third House is surveyed ground, which stays.
    const steps = southernSteps(existing ? 'existing' : 'sheni', bays, terrainHeightAt);
    let footings = 0, edges = 0;
    for (const meters of SIZES) {
      const walk = groundFor(existing ? 'bayis_shlishi' : 'bayis_sheni', meters);
      const unit = existing ? meters : AMAH;
      const place = (u, d) => { const [x, z] = at(u, d); return existing ? [walk.amosX(x), z / meters] : [x / AMAH, z / AMAH]; };
      /** Lowest and highest place of the hill for a walker, in the metres of the layer. By the steps it is the drawn hill. Farther out it passes into the smooth one. */
      const hill = (u, d) => {
        const [x, z] = place(u, d);
        const [wx, , wz] = templeAmosToWorldMeters(x, 0, z, meters / AMAH);
        const heights = [drawnTerrainHeightAt(wx, wz), ...(d > steps.last + 4 ? [terrainHeightAt(wx, wz)] : [])].map((y) => y * unit / meters);
        return [Math.min(...heights), Math.max(...heights)];
      };
      /** Across and out from the gate, in the metres of the layer, for a place where the walker really is. */
      const seat = ([ax, , az]) => {
        const [dx, dz] = [(existing ? walk.worldX(ax) : ax * AMAH) - gate[0], az * unit - gate[1]];
        return { u: dx * cos - dz * sin, d: dx * sin + dz * cos };
      };
      const outside = existing ? 40 : 62;
      const out = L.exit - 1.6;
      // Near both ends of the steps he walks up beside the gate, and in the lanes of the gate he goes through.
      for (const lane of meters === AMAH ? [-0.47, -0.25, ...lanes, 0.25, 0.47] : [-0.47, ...lanes, 0.47]) {
        const beside = Math.abs(lane) < 0.5 && !lanes.includes(lane);
        const u = beside ? lane * steps.width : lane * L.half;
        const back = outside, inner = beside ? steps.start - 0.3 : out;
        let feet = walk.stand(...place(u, back)) ?? assert.fail(`${name}: nobody can stand before the steps`);
        near(feet[1] * unit, hill(u, back)[1], 0.6, `${name}, amah ${meters}, lane ${lane}: he starts on the hillside`);
        const go = (from, to) => {
          const way = [], up = to < from;
          for (let d = from; up ? d > to : d < to; d += up ? -0.1 : 0.1) {
            const [x, z] = place(u, d);
            const where = `${name}, amah ${meters}, lane ${lane}, ${d.toFixed(1)} m on the way ${up ? 'in' : 'out'}`;
            const next = walk.step(feet, x - feet[0], z - feet[2]);
            assert.ok(Math.hypot(next[0] - x, next[2] - z) < 0.05, `${where}: stopped`);
            assert.ok(walk.holds(next), `${where}: ${next} is no place to stand`);
            const y = next[1] * unit;
            if (d < steps.start) {
              assert.ok((up ? 1 : -1) * (y - feet[1] * unit) > -0.01, `${where}: the way turns`);
              // Within the gate the same holds for the treads of the passage.
              const { d: real } = seat(next);
              if (real > L.exit + 0.05 && real < L.start - 0.05) {
                assert.ok([-1e-6, 1e-6].some((e) => Math.abs(L.floor(real + e) - y) < 0.002), `${where}: feet at ${y.toFixed(3)}, tread at ${L.floor(real).toFixed(3)}`);
              }
            }
            else {
              // His feet rest on the tread under the middle of him, or on the hill where that lies higher. He neither floats on the
              // next riser nor sinks. Where he really is counts, and not where he was sent.
              const real = seat(next);
              if (onStone(steps, real.d, y, hill(real.u, real.d), where)) footings++;
            }
            feet = [...next];
            way.push([d, y]);
          }
          return way;
        };
        const way = go(back, inner);
        if (beside) near(feet[1] * unit, steps.landing, 0.002, `${name}, amah ${meters}: landing beside the gate`);
        else {
          near(way.find(([d]) => d < -4)[1], L.hallY, 0.002, `${name}, amah ${meters}: threshold`);
          near(feet[1] * unit, MOUNT_DECK[existing ? 'existing' : 'sheni'], 0.03, `${name}, amah ${meters}: the way comes out on the court`);
        }
        go(inner, back);
      }

      // Two centimetres before and past every riser, on the way up and on the way down: always the tread that he is on, and never
      // the one that only a toe or a heel would reach.
      const risers = [steps.start, ...steps.treads.map((t) => t.d1)].filter((d) => d < steps.last - 0.05);
      for (const [from, to] of [[1, -1], [-1, 1]]) for (const lane of [-0.3, 0.2]) for (const d of risers) {
        const u = lane * steps.width;
        const spots = [d + from * 0.3, d + from * 0.02, d + to * 0.02].map((v) => place(u, v));
        let feet = walk.stand(...spots[0]);
        for (const [x, z] of spots) {
          feet = [...walk.step(feet, x - feet[0], z - feet[2])];
          const real = seat(feet);
          near(Math.hypot(feet[0] - x, feet[2] - z), 0, 1e-6, `${name}, amah ${meters}: stopped at the riser ${d.toFixed(2)} m out`);
          if (onStone(steps, real.d, feet[1] * unit, hill(real.u, real.d), `${name}, amah ${meters}, by the riser at ${d.toFixed(3)}`)) edges++;
        }
      }
    }
    assert.ok(footings > 1000 && edges > 400, `${name}: only ${footings} footings and ${edges} edges were on the steps`);

    // The free camera under the vault: wherever it is steered, the eye ends between the floor and the stone overhead. Over the
    // court it stays over the court.
    for (const meters of SIZES) {
      const era = existing ? 'bayis_shlishi' : 'bayis_sheni';
      const ground = groundFor(era, meters);
      const film = Object.assign(Object.create(CinematicFlythrough.prototype), {
        ground, era, existingPlatformOn: true, lastClampEra: null, lastClampPlatform: true, lastClampCam: new T.Vector3(), lastClampTarget: new T.Vector3(),
        engine: { camera: new T.PerspectiveCamera(), renderer: { xr: { isPresenting: false } } }, controls: { target: new T.Vector3() },
        modelPoint: new T.Vector3(), explorePrevCam: new T.Vector3(), hasExplorePrevCam: false,
      });
      const unit = existing ? 1 : meters / AMAH;
      const eye = film.engine.camera.position;
      const settle = (lane, d, y, from) => {
        const [x, z] = at(lane * L.half, d);
        eye.set(existing ? x : ground.worldX(x / AMAH), y * unit, z * unit);
        film.controls.target.copy(eye).add(new T.Vector3(0, 0, -5));
        film.hasExplorePrevCam = from !== undefined;
        if (from !== undefined) film.explorePrevCam.copy(eye).setY(from * unit);
        for (let i = 0; i < 2; i++) { film.lastClampEra = null; film.clampCameraAboveGround(); } // a second frame changes nothing more
        return eye.y / unit;
      };
      let least = Infinity;
      for (const lane of [...lanes, 0.9]) for (let d = -4.1; d > L.exit + 0.3; d -= 0.93) {
        const [x, z] = at(lane * L.half, d);
        const [floor, ceiling] = [L.floor(d), huldahCeiling(L, lane * L.half, d)];
        const open = d <= L.shaft + 0.1;
        for (const share of [-0.2, 0.1, 0.5, 0.9, 0.99, 1.02, 1.2]) {
          const y = Math.min(floor + share * (ceiling - floor), L.exitY - 0.05);
          const got = settle(lane, d, y);
          const where = `${name}, amah ${meters}, lane ${lane}, ${d.toFixed(1)} m, eye steered to ${y.toFixed(2)}`;
          assert.ok(got > floor + 0.9, `${where}: it ends at ${got.toFixed(2)}, too near the floor at ${floor.toFixed(2)}`);
          if (open) continue;
          assert.ok(got < ceiling - 0.4, `${where}: it ends at ${got.toFixed(2)}, and the vault is at ${ceiling.toFixed(2)}`);
          least = Math.min(least, ceiling - got);
          if (meters === AMAH && lane !== 0.9 && share > 1) {
            const [up] = cast(stones, [x, got, z], [0, 1, 0], 12);
            assert.ok(up && up.point.y > got + 0.15, `${where}: at ${got.toFixed(2)} the eye is ${up ? 'against' : 'above'} the drawn vault`);
          }
        }
        if (open) continue;
        for (const [y, from] of [[L.exitY + 0.3], [L.exitY + 1], [L.exitY - 0.5, L.exitY + 2], [floor + 1, L.exitY + 4]]) {
          const got = settle(lane, d, y, from);
          assert.ok((got - L.exitY) * unit > 1.4, `${name}, amah ${meters}: over the court at ${d.toFixed(1)} m the eye sinks to ${got.toFixed(2)}`);
        }
      }
      assert.ok(least >= 0.4, `${name}: ${least} m under the vault`);
    }
    console.log(`  PASS  ${name}: ${slope.toFixed(1)}°, ${L.treads.length} treads, ${head.toFixed(2)} m of headroom, on foot in and out and with the camera under the vault at ${SIZES.length} sizes of the amah`);
  }

  // The thresholds of the two western gates can be reached too: a stair climbs along the wall from the paved street to each.
  const ground = (meshes, [x, z], from) => cast(meshes, [x, from, z], [0, -1, 0], 40)[0]?.point.y ?? -Infinity;
  for (const [gate, key, side] of [['barclay', 'barclaySill', 'westLowerYaw'], ['warren', 'warrenSill', 'westUpperYaw']]) {
    const sill = mount.mountLevels(MOUNT_DECK.sheni)[key];
    const turn = HERODIAN_WALLS_AMOS[side];
    // `u` runs north along the wall, 2.4 m out from it.
    const at = (u) => [W[gate][0] + u * Math.cos(turn) - 2.4 * Math.sin(turn), W[gate][1] - u * Math.sin(turn) - 2.4 * Math.cos(turn)];
    const [x, z] = W[gate];
    const stones = stonesIn(layers.sheni, [x - 12, -40, z - 45], [x + 6, 0, z + 6]);
    let y = ground(stones, at(0), sill + 2);
    near(y, sill, 0.06, `${gate}: landing before the gate`);
    let level = 0, u = 0;
    while (y > sill - 1 || level < 1) {
      assert.ok(u < 40, `${gate}: the stair does not come down to the street`);
      const next = ground(stones, at(u += 0.1), y + 1);
      within(y - next, -0.02, 0.36, `${gate}: step down at ${u.toFixed(1)} m`);
      level = y - next > 0.02 ? 0 : level + 0.1;
      y = next;
    }
    assert.ok(y > terrainHeightAt(...at(u)), `${gate}: the street at the foot of the stair lies under the hillside`);
    // The walker has the same landing, treads and parapets, and climbs them at every size of the amah.
    const S = mount.westernGateStair(gate, terrainHeightAt);
    const spot = (v, d) => [S.at[0] + v * Math.cos(S.yaw) + d * Math.sin(S.yaw), S.at[1] - v * Math.sin(S.yaw) + d * Math.cos(S.yaw)];
    const all = stonesIn(layers.sheni, [x - 14, -40, z - 45], [x + 6, 0, z + 12]);
    const herod = groundFor('bayis_sheni');
    for (const { u0, u1, y: top } of [{ u0: -S.half, u1: S.half, y: S.landing }, ...S.treads]) for (const v of [u0 + 0.03, u1 - 0.03]) {
      for (const [d, want] of [[S.wall + 0.6, top], [(S.wall + S.inner) / 2, top], [S.inner - 0.05, top], [S.inner + 0.05, top + S.parapet], [S.outer - 0.05, top + S.parapet]]) {
        const [px, pz] = spot(v, d);
        const where = `${gate}, ${v.toFixed(2)} amos along and ${d.toFixed(2)} out`;
        near(cast(all, [px * AMAH, sill + 1.8, pz * AMAH], [0, -1, 0], 40)[0]?.point.y ?? NaN, want * AMAH, 0.002, `${where}: drawn stone`);
        near(collider(herod, px, pz), want * AMAH, 0.002, `${where}: solid of the walker`);
      }
    }
    near(S.landing * AMAH, sill, 0.03, `${gate}: the landing is level with the sill`);
    for (const meters of SIZES) {
      const walk = groundFor('bayis_sheni', meters);
      const route = [];
      for (let v = S.end - 6; v < 0; v += 0.25) route.push(spot(v, (S.wall + S.inner) / 2));
      let feet = walk.stand(...route[0]) ?? assert.fail(`${gate}: nobody can stand on the street`);
      assert.ok(feet[1] < S.landing - 5, `${gate}: he starts at ${feet[1]} and not on the street`);
      const follow = (path) => {
        for (const [px, pz] of path) {
          feet = [...walk.step(feet, px - feet[0], pz - feet[2])];
          assert.ok(Math.hypot(feet[0] - px, feet[2] - pz) < 0.05, `${gate}, amah ${meters}: stopped at height ${feet[1].toFixed(2)}`);
          // A larger amah lets the street sink a little into the hill, which stays as it is.
          const [wx, , wz] = templeAmosToWorldMeters(px, 0, pz, meters / AMAH);
          const stone = [-1e-6, 1e-6].map((e) => collider(walk, px + e * Math.cos(S.yaw), pz - e * Math.sin(S.yaw)));
          assert.ok(stone.some((v) => Math.abs(Math.max(v, terrainHeightAt(wx, wz) * AMAH / meters) - feet[1] * AMAH) < 0.002),
            `${gate}, amah ${meters}: feet at ${(feet[1] * AMAH).toFixed(3)}, stone at ${stone[0].toFixed(3)}`);
        }
      };
      follow(route);
      near(feet[1], S.landing, 1e-6, `${gate}, amah ${meters}: he comes up to the landing`);
      follow(route.reverse());
      assert.ok(feet[1] < S.landing - 5, `${gate}, amah ${meters}: he comes down to the street again`);
    }
    console.log(`  PASS  ${gate}: a landing at the sill and a stair of ${(sill - y).toFixed(1)} m down to the street, on foot at ${SIZES.length} sizes of the amah`);
  }

  // Today's Mount alone, on foot. Whatever era was in view before, only the stones of today carry the walker.
  const { TODAY_MOUNT } = mount;
  const { originX } = mount.HERODIAN_SURVEY;
  const fromStone = ([dx, dz]) => [originX + dx, dz];
  for (const era of ['bayis_shlishi', 'bayis_sheni', 'mishkan', 'givon']) for (const meters of SIZES) {
    const walk = groundFor(era, meters, true);
    const name = `today's Mount after ${era}, amah ${meters}`;
    const place = ([x, z]) => [walk.amosX(x), z / meters];
    let feet;
    const go = (to) => {
      const [x, z] = place(to);
      for (let i = 0; i < 4000; i++) {
        const [dx, dz] = [x - feet[0], z - feet[2]], left = Math.hypot(dx, dz);
        if (left < 0.1) return true;
        const next = [...walk.step(feet, dx / left * Math.min(left, 0.25), dz / left * Math.min(left, 0.25))];
        if (next[0] === feet[0] && next[2] === feet[2]) return false;
        feet = next;
      }
      return false;
    };
    const height = () => feet[1] * meters;
    /** His feet are on the tread under the middle of him, or on the paving of the excavations where that covers it. */
    const onTodaysSteps = (steps, bays, what) => {
      const [x, z] = [walk.worldX(feet[0]), feet[2] * meters];
      const gate = W[bays === 2 ? 'doubleGate' : 'tripleGate'];
      const d = (x - gate[0]) * sin + (z - gate[1]) * cos;
      const { away, height: paving } = mount.todayPaving(x - originX, z, (px, pz) => terrainHeightAt(px + originX, pz));
      const top = Math.max(paving, drawnTerrainHeightAt(x, z));
      return onStone(steps, d, height(), [away > 0 ? Math.min(drawnTerrainHeightAt(x, z), terrainHeightAt(x, z)) : top, top], what);
    };
    feet = walk.stand(...place(fromStone([-80, 90])));
    near(height(), TODAY_MOUNT.esplanade, 1e-6, `${name}: the esplanade`);
    for (const [i, { at: [dx, dz], yaw: turn, bays, run }] of TODAY_MOUNT.courtStairs.entries()) {
      const aside = bays % 2 ? 0 : 1.75; // between two piers
      const spot = (d) => fromStone([dx + aside * Math.cos(turn) + d * Math.sin(turn), dz - aside * Math.sin(turn) + d * Math.cos(turn)]);
      feet = walk.stand(...place(spot(run + 2)));
      near(height(), TODAY_MOUNT.esplanade, 1e-6, `${name}: foot of stair ${i + 1}`);
      assert.ok(go(spot(-3)), `${name}: stopped on stair ${i + 1} at ${height().toFixed(2)}`);
      near(height(), TODAY_MOUNT.court, 1e-6, `${name}: head of stair ${i + 1}`);
      assert.ok(go(spot(run + 2)), `${name}: stopped on the way down stair ${i + 1}`);
    }
    for (const [gate, bays] of [['doubleGate', 2], ['tripleGate', 3]]) {
      const steps = southernSteps('presentDay', bays, terrainHeightAt);
      const spot = (d) => [W[gate][0] + 1.2 * cos + d * sin, W[gate][1] - 1.2 * sin + d * cos];
      feet = walk.stand(...place(spot(40)));
      near(height(), terrainHeightAt(...spot(40)), 0.05 + TODAY_MOUNT.rise, `${name}: the hillside before ${gate}`);
      for (let d = 39.8; d > 1; d -= 0.2) {
        assert.ok(go(spot(d)), `${name}: stopped before ${gate} at ${d.toFixed(1)} m`);
        onTodaysSteps(steps, bays, `${name}: before ${gate}`);
      }
      // By every riser, two centimetres on both sides of it, on the way down and on the way up.
      const risers = [steps.start, ...steps.treads.map((t) => t.d1)].slice(0, -1);
      for (const list of [risers, [...risers].reverse()]) for (const d of list) {
        const down = list === risers ? 1 : -1;
        for (const e of [-0.02 * down, 0.02 * down]) {
          const [x, z] = place(spot(d + e));
          feet = [...walk.step(feet, x - feet[0], z - feet[2])];
          near(Math.hypot(feet[0] - x, feet[2] - z), 0, 1e-6, `${name}: stopped at a riser before ${gate}, ${d.toFixed(2)} m out`);
          onTodaysSteps(steps, bays, `${name}: by a riser before ${gate}`);
        }
      }
      near(height(), steps.landing, 1e-6, `${name}: landing before ${gate}`);
      assert.ok(!go(spot(-3)), `${name}: ${gate} is walled up, and he must not go through`);
      assert.equal(walk.presentDayOnly, true);
    }
  }
  console.log(`  PASS  today's Mount alone: 8 stairs to the raised court and both flights to the closed gates, after 4 eras at ${SIZES.length} sizes of the amah`);

  // At the foot of every flight he steps on to the ground as it is drawn: a net of large flat triangles, with half as many lines at
  // the low quality, and today also the paving of the excavations. The smooth curve of the hill lies up to 2 m above or below it.
  const blank = new Proxy({}, { get: (_, key) => (key === 'createLinkedVariant' ? () => ({ material: new T.MeshStandardMaterial(), dispose() {} })
    : key === 'syncLinked' ? () => {} : new T.MeshStandardMaterial()) });
  const hills = buildJerusalemTerrain(blank, new Proxy({}, { get: () => ({ value: new T.Vector3(0, 1, 0) }) }));
  const net = hills.group.getObjectByName('ground');
  net.updateMatrixWorld(true);
  net.material = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const courts = today.group.getObjectByName('Esplanade, prayer court and southern excavations');
  try {
    for (const coarse of [false, true]) {
      hills.setCoarse(coarse);
      const quality = coarse ? 'low quality' : 'high quality';
      let places = 0, off = 0, crossings = 0;
      for (const layer of Object.keys(layers)) for (const [gate, bays] of [['doubleGate', 2], ['tripleGate', 3]]) {
        const steps = southernSteps(layer, bays, terrainHeightAt);
        const half = steps.width / 2;
        for (const meters of SIZES) {
          const walk = groundFor(layer === 'sheni' ? 'bayis_sheni' : 'bayis_shlishi', meters, layer === 'presentDay');
          const scale = layer === 'sheni' ? meters / AMAH : 1;
          const check = (u, d, where = `${layer} ${gate}, amah ${meters}, ${quality}, ${u.toFixed(2)} m across and ${d.toFixed(2)} m out`) => {
            const [x, , z] = templeAmosToWorldMeters((W[gate][0] + u * cos + d * sin) / AMAH, 0, (W[gate][1] - u * sin + d * cos) / AMAH, scale);
            const [hill] = cast([net], [x, 60, z], [0, -1, 0], 200);
            near(hill?.point.y ?? NaN, drawnTerrainHeightAt(x, z), 0.002, `${where}: the net of the hill`);
            const paving = layer === 'presentDay' ? cast([courts], [x, 60, z], [0, -1, 0], 200)[0]?.point.y ?? -Infinity : -Infinity;
            const tread = Math.abs(u) <= half && d <= steps.last ? steps.floor(d) * scale : -Infinity;
            const ground = Math.max(hill.point.y, paving);
            const drawn = Math.max(ground, tread);
            near(walk.floor(walk.amosX(x), z / meters, (drawn + 0.05) / meters) * meters, drawn, 0.01, `${where}: the walker on what is drawn`);
            off = Math.max(off, Math.abs(ground - terrainHeightAt(x, z)));
            places++;
          };
          // The last treads and the first 4 m of the ground, in 9 lines. Today's paving begins at the wall and covers what it covers.
          for (const u of [-0.96, -0.7, -0.45, -0.3, 0.02, 0.27, 0.5, 0.75, 0.96].map((s) => s * half)) {
            for (const { d0, d1 } of steps.treads.slice(-14)) check(u, (d0 + d1) / 2);
            for (let d = steps.last + 0.02; d < steps.last + 4; d += 0.33) check(u, d);
          }
          if (layer === 'presentDay' && bays === 2) check(-9.3, 18.46158); // where he once stood 0.7 m over the paving
          // Without a stop from the hill up to the top tread and down again, in 14 lines from one edge of the flight to the other. The
          // piers of the gate stand on the landing.
          for (const u of [...[-1, -0.83, -0.67, -0.5, -0.33, -0.17, 0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map((s) => s * (half - 0.4)), 1.68]) for (const down of [false, true]) {
            const way = [];
            for (let d = steps.start + 0.15; d < steps.last + 6; d += 0.1) way.push(d);
            if (!down) way.reverse();
            const spot = (d) => {
              const [x, , z] = templeAmosToWorldMeters((W[gate][0] + u * cos + d * sin) / AMAH, 0, (W[gate][1] - u * sin + d * cos) / AMAH, scale);
              return [walk.amosX(x), z / meters];
            };
            let feet = walk.stand(...spot(way[0]));
            for (const d of way) {
              const [x, z] = spot(d);
              const where = `${layer} ${gate}, amah ${meters}, ${quality}, ${u.toFixed(2)} m across, on the way ${down ? 'down' : 'up'}`;
              const next = [...walk.step(feet, x - feet[0], z - feet[2])];
              near(Math.hypot(next[0] - x, next[2] - z), 0, 1e-6, `${where}: stopped ${d.toFixed(2)} m out, at ${(feet[1] * meters).toFixed(2)} m, before ground at ${(walk.floor(x, z, feet[1] + 3) * meters).toFixed(2)} m`);
              // Where the steps end he goes down no more than a riser, and a little for the slope of the hill.
              if (Math.abs(d - steps.last) < 0.15) within((next[1] - feet[1]) * meters / scale, -SOUTHERN_STEP.riser - 0.12, SOUTHERN_STEP.riser + 0.12, `${where}: the last step on to the ground`);
              feet = next;
            }
            if (!down) near(feet[1] * meters / scale, steps.treads[0].y, 1e-6, `${layer} ${gate}, amah ${meters}, ${quality}: he comes up to the top tread`);
            crossings++;
          }
        }
      }
      assert.ok(places > 3000 && off > 0.4, `${quality}: only ${places} places, up to ${off.toFixed(2)} m from the smooth hill`);
      console.log(`  PASS  ${quality}: ${places} places at the foot of 6 flights, where the drawn ground is up to ${off.toFixed(2)} m off the smooth hill`);
      assert.equal(crossings, 6 * SIZES.length * 14 * 2);
      console.log(`  PASS  ${quality}: ${crossings} walks up and down 6 flights without a stop, at ${SIZES.length} sizes of the amah`);
    }
  } finally {
    hills.setCoarse(false);
    hills.dispose();
  }

  // -------------------------------------------------------------------------
  console.log('4. The Eastern Wall: joint at 32.2 m, bend at 79.2 m');
  near(EAST_WALL_SURVEY.joint, 105.5 * 0.3048, 0.05, '105 ft 6 in');
  near(EAST_WALL_SURVEY.bend, 260 * 0.3048, 0.05, '260 ft');
  const eastLen = Math.hypot(W.ne[0] - W.se[0], W.ne[1] - W.se[1]);
  const north = [(W.ne[0] - W.se[0]) / eastLen, (W.ne[1] - W.se[1]) / eastLen];
  const outward = [-north[1], north[0]];
  for (const [layer, root] of Object.entries(layers)) {
    const wall = stonesIn(root, [110, -26, 130], [140, -8, 244]);
    /** How far the bosses of the wall stand out, `u` metres north of the south-east corner. Several courses, so a joint between two stones does not count. */
    const face = (u) => Math.max(...[-18.6, -19.3, -20, -20.7, -21.4].map((y) => {
      const [hit] = cast(wall, [W.se[0] + north[0] * u + outward[0] * 5, y, W.se[1] + north[1] * u + outward[1] * 5], [-outward[0], 0, -outward[1]], 8);
      return 5 - (hit?.distance ?? NaN);
    }));
    const { joint, bend, bendOut } = EAST_WALL_SURVEY;
    assert.ok(face(joint) < face(joint - 1.2) - 0.03 && face(joint) < face(joint + 0.8) - 0.03, `${layer}: the joint must be a groove at ${joint} m`);
    const straight = face(50);
    for (let u = 47; u < bend; u += 1.7) near(face(u), straight, 0.004, `${layer}: the wall runs straight on north of the joint, at ${u.toFixed(1)} m`);
    near(face(bend - 0.05), straight, 0.004, `${layer}: straight up to the bend`);
    let last = straight;
    for (let u = bend + 0.5; u < bend + 11; u += 1) {
      assert.ok(face(u) > last + 0.002, `${layer}: after the bend the wall must turn to the east, at ${u.toFixed(1)} m`);
      last = face(u);
    }
    within(face(bend + 10.8) - straight, bendOut * 0.85, bendOut * 1.02, `${layer}: how far the wall turns out`);
  }
  console.log('  PASS  the same joint and the same bend in 3 layers, 47 m apart');

  // -------------------------------------------------------------------------
  console.log('5. The X-ray');
  xray.setVisible(true, 'bayis_sheni');
  xray.group.updateMatrixWorld(true);
  const boxOf = (...names) => {
    const box = new T.Box3();
    xray.group.traverse((o) => { if (o.isMesh && names.some((n) => o.name === n)) box.expandByObject(o, true); });
    assert.ok(!box.isEmpty(), `the X-ray has no ${names}`);
    const size = box.getSize(new T.Vector3());
    return { box, size, mid: box.getCenter(new T.Vector3()) };
  };
  const raised = { nw: mount.photoWorldMeters(767, 678), ne: mount.photoWorldMeters(1335, 686), sw: mount.photoWorldMeters(782, 1278) };
  const hallNorth = mount.photoWorldMeters(964, 1670)[1];

  const one = boxOf('Cistern_1');
  near(one.size.z, 39.6, 0.1, 'No. 1 from north to south');
  near(one.size.x, 7.3, 0.1, 'No. 1 across');
  assert.ok(one.box.max.z < W.wilson[1] && one.mid.z < -20 && Math.abs(one.mid.x - W.wilson[0]) > 90, 'No. 1 lies north of the rock');
  const five = boxOf('Cistern_5'), stairs = boxOf('Cistern_5_Stairs');
  assert.ok(five.size.x > 5 * five.size.z, 'No. 5 runs from west to east');
  assert.ok(stairs.box.min.x >= five.box.max.x - 0.01, 'the stairs of No. 5 are at its eastern end');
  const eight = boxOf('Cistern_8');
  for (const [got, want] of [[eight.box.min.x, CISTERN_8.x0], [eight.box.max.x, CISTERN_8.x1], [eight.box.min.z, CISTERN_8.z0], [eight.box.max.z, CISTERN_8.z1],
    [eight.box.max.y, -CISTERN_8.roof], [eight.box.min.y, -CISTERN_8.depth]]) near(got, want, 0.01, 'outline of the Great Sea');
  near(CISTERN_8.depth, 43 * 0.3048, 0.02, 'the Great Sea is 43 ft deep');
  assert.ok(eight.box.min.z > raised.sw[1] && eight.box.max.z < hallNorth, 'the Great Sea lies between the raised platform and the southern hall');
  /** What a closed mesh holds, in m³. */
  const volumeOf = (name) => {
    const at = xray.group.getObjectByName(name).geometry.getAttribute('position');
    const [a, b, c] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
    let sum = 0;
    for (let i = 0; i < at.count; i += 3) sum += a.fromBufferAttribute(at, i).dot(b.fromBufferAttribute(at, i + 1).cross(c.fromBufferAttribute(at, i + 2))) / 6;
    return sum;
  };
  // One cross with four piers of the rock standing in it. A ray meets the outer walls, and both faces of each pier on its way.
  within(volumeOf('Cistern_8'), 9000, 9200, 'the Great Sea holds the surveyed 9,100 m³');
  const sea = xray.group.getObjectByName('Cistern_8');
  const both = new T.Mesh(sea.geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }));
  both.applyMatrix4(sea.matrixWorld);
  both.updateMatrixWorld(true);
  for (const [dz, faces] of [[0, 2], [-5, 6], [5, 6], [-15, 2]]) {
    assert.equal(cast([both], [eight.box.min.x - 5, eight.mid.y + 0.3, eight.mid.z + dz + 0.2], [1, 0, 0], 60).length, faces, `faces of the Great Sea ${dz} m from its middle`);
  }
  const tanks = ['N', 'M', 'S'].map((n) => boxOf(`Cistern_11_${n}`));
  for (const tank of tanks) { near(tank.size.z, 7.9, 0.05, 'tank of No. 11'); near(tank.size.x, 12.2, 0.05, 'tank of No. 11'); }
  assert.ok(tanks.every((t) => t.box.max.x < W.tripleGate[0] - 7 && t.mid.z < W.tripleGate[1] - 60), 'No. 11 lies beside the passage of the Triple Gate, farther in');
  const well = boxOf('Cistern_28');
  near(well.size.x, 3, 0.05, 'No. 28 is round, 3 m wide');
  near(well.size.z, 3, 0.05, 'No. 28 is round, 3 m wide');
  assert.ok(well.mid.x > raised.nw[0] + 0.8 * (raised.ne[0] - raised.nw[0]) && well.mid.z < raised.ne[1], 'No. 28 lies outside the raised platform, on the north-east');
  const last = boxOf('Cistern_36_Bar', 'Cistern_36_Stem');
  assert.ok(last.box.min.z > raised.sw[1] && last.box.max.z < eight.box.min.z && last.box.max.x < eight.box.min.x, 'No. 36 lies south of the raised platform, west of the Great Sea');

  // Every cistern is under the court with its stairs, and none runs into another or into a tunnel. No chamber of a cistern reaches
  // into the next one either: the X-ray draws them half transparent, and faces inside of others would flicker.
  const rooms = {};
  xray.group.traverse((o) => {
    const id = /^Cistern_\d+/.exec(o.name)?.[0];
    if (o.isMesh && id) (rooms[id] ??= []).push(Object.assign(new T.Box3().setFromObject(o, true), { of: o.name }));
  });
  assert.ok(Object.keys(rooms).length >= 9, `only ${Object.keys(rooms)}`);
  const chambers = Object.values(rooms).flat();
  assert.ok(chambers.some((c) => c.of === 'Cistern_5_Stairs'), 'the stairs of No. 5 are among them');
  for (const [i, a] of chambers.entries()) {
    assert.ok(a.max.y <= -1.4 && a.min.y > -25, `${a.of} must lie under the court, and reaches from ${a.min.y.toFixed(2)} to ${a.max.y.toFixed(2)} m`);
    const inner = a.clone().expandByScalar(-0.001); // chambers may touch
    for (const b of chambers.slice(i + 1)) assert.ok(!inner.intersectsBox(b), `${a.of} runs into ${b.of}`);
  }
  for (const existing of [false, true]) for (const bays of [2, 3]) {
    const L = huldahLayout(existing, bays);
    const gate = W[bays === 2 ? 'doubleGate' : 'tripleGate'];
    for (let d = 0; d > L.exit; d -= 1) for (const u of [-L.half - 1, 0, L.half + 1]) {
      const at = new T.Vector3(gate[0] + u * cos + d * sin, L.floor(d) + 1 - (existing ? MOUNT_DECK.existing : 0), gate[1] - u * sin + d * cos);
      for (const [id, boxes] of Object.entries(rooms)) assert.ok(!boxes.some((b) => b.containsPoint(at)), `${id} crosses a Chuldah tunnel at ${d} m`);
    }
  }
  // The Second Temple has the Great Sea too, with the same cross and the same four piers. Its water fills it from wall to wall.
  const water = new T.Box3();
  layers.sheni.traverse((o) => { if (o.name === 'cistern-8-great-sea-water') water.expandByObject(o, true); });
  assert.ok(!water.isEmpty(), 'the Second Temple must have the Great Sea');
  for (const [got, want] of [[water.min.x, CISTERN_8.x0], [water.max.x, CISTERN_8.x1], [water.min.z, CISTERN_8.z0], [water.max.z, CISTERN_8.z1]]) {
    near(got, want, 0.2, 'outline of the Great Sea of the Second Temple');
  }
  within(water.max.y, -CISTERN_8.depth, -CISTERN_8.roof, 'water of the Great Sea');
  const partOf = (name) => {
    const found = [];
    layers.sheni.traverse((o) => { if (o.name === name) found.push(o); });
    assert.equal(found.length, 1, name);
    return found;
  };
  const [pond, rockOf] = [partOf('cistern-8-great-sea-water'), partOf('cistern-8-great-sea-rock')];
  {
    const { middle: [mx, mz], outline, piers } = mount.cistern8Plan();
    const { arm, pier } = CISTERN_8;
    /** How far a place lies from the nearest wall of the cross, and from the nearest side of a pier. Inside of the rock it is negative. */
    const toWall = (x, z) => {
      const inside = (w, l) => Math.min(w - Math.abs(x), l - Math.abs(z));
      const room = Math.max(inside(eight.size.x / 2, arm), inside(arm, eight.size.z / 2));
      let far = Infinity;
      for (const [i, [ax, az]] of outline.entries()) {
        const [bx, bz] = outline[(i + 1) % outline.length];
        const t = T.MathUtils.clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
        far = Math.min(far, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)));
      }
      return room > 0 ? far : -far;
    };
    const toPier = (x, z) => Math.min(...piers.map(([px, pz]) => Math.max(Math.abs(x - px), Math.abs(z - pz)) - pier.half));
    let wet = 0, dry = 0;
    for (let x = -eight.size.x / 2 - 0.6; x < eight.size.x / 2 + 0.7; x += 0.61) for (let z = -eight.size.z / 2 - 0.6; z < eight.size.z / 2 + 0.7; z += 0.61) {
      const [wall, side] = [toWall(x, z), toPier(x, z)];
      if (Math.abs(wall) < 0.25 || Math.abs(side) < 0.25) continue;
      const open = wall > 0 && side > 0;
      const where = `the Great Sea, ${x.toFixed(1)} m east and ${z.toFixed(1)} m south of its middle`;
      assert.equal(cast([both], [mx + x, eight.box.max.y + 1, mz + z], [0, -1, 0], 20).length, open ? 2 : 0, `${where}: X-ray`);
      assert.equal(cast(pond, [mx + x, eight.box.max.y + 1, mz + z], [0, -1, 0], 20).length, open ? 1 : 0, `${where}: water of the Second Temple`);
      // Rock reaches the roof beside the arms and in the piers. In the open, away from the walls with their buttresses and stairs and
      // from the well, the first stone is the floor.
      const stone = cast(rockOf, [mx + x, -2, mz + z], [0, -1, 0], 20)[0]?.point.y ?? -Infinity;
      if (!open) assert.ok(stone > -CISTERN_8.roof - 0.01, `${where}: the rock ends at ${stone.toFixed(2)} m`);
      else if (wall > 3 && side > 0.9 && Math.hypot(x, z + 11.8) > 1.6) near(stone, -CISTERN_8.depth, 0.01, `${where}: floor`);
      open ? wet++ : dry++;
    }
    assert.ok(wet > 2000 && dry > 700, `only ${wet} places in the water and ${dry} in the rock`);
    // The walls themselves, half way up, wherever no buttress stands before them, and the sides of the piers.
    const y = eight.mid.y;
    for (const [i, [ax, az]] of outline.entries()) {
      const [bx, bz] = outline[(i + 1) % outline.length];
      const len = Math.hypot(bx - ax, bz - az), out = [(bz - az) / len, -(bx - ax) / len];
      const depths = [];
      for (let t = 0.02; t < 1; t += 0.01) {
        const [x, z] = [ax + (bx - ax) * t - out[0] * 3.2, az + (bz - az) * t - out[1] * 3.2];
        depths.push((cast(rockOf, [mx + x, y, mz + z], [out[0], 0, out[1]], 6)[0]?.distance ?? NaN) - 3.2);
      }
      near(Math.max(...depths), 0, 0.01, `wall ${i} of the Great Sea of the Second Temple`);
    }
    for (const [px, pz] of piers) for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      near(cast(rockOf, [mx + px + ux * 3, y, mz + pz + uz * 3], [-ux, 0, -uz], 6)[0]?.distance ?? NaN, 3 - pier.half, 0.12, 'side of a pier of the Second Temple');
    }
  }

  // The cisterns belong to the court, so they move with it. The rock does not.
  const summit = () => boxOf('MoriahSummit743_7m').box.max.y;
  const [roof, rock] = [boxOf('Cistern_1').box.max.y, summit()];
  near(rock, mount.bedrockY(mount.MORIAH_SUMMIT_M), 0.02, 'summit of the rock');
  xray.setVisible(true, 'bayis_shlishi');
  xray.group.updateMatrixWorld(true);
  near(boxOf('Cistern_1').box.max.y - roof, MOUNT_DECK.existing - MOUNT_DECK.sheni, 1e-4, 'the cisterns under the court of the Third House');
  near(summit(), rock, 1e-6, 'the rock keeps its height');
  xray.setVisible(true, 'bayis_sheni');
  xray.group.updateMatrixWorld(true);
  console.log(`  PASS  ${Object.keys(rooms).length} cisterns: size, place, depth under the court, clear of each other and of the tunnels`);

  // The buried arch lies just under the sill of the Golden Gate.
  const voussoirs = boxOf(...Array.from({ length: 12 }, (_, i) => `GoldenGateVoussoir_${i}`));
  within(-MOUNT_SURVEY_DROP.goldenGateSill - voussoirs.box.max.y, 0.3, 1, 'from the buried arch up to the sill of the Golden Gate');

  // Ritmeyer's step.
  const step = new T.Box3();
  xray.group.traverse((o) => { if (o.isMesh && o.name.startsWith('RitmeyerStepAshlar')) step.expandByObject(o, true); });
  const centre = step.getCenter(new T.Vector3());
  near(centre.x, RITMEYER_STEP.mid[0], 0.4, 'Ritmeyer\'s step, x');
  near(centre.z, RITMEYER_STEP.mid[1], 0.4, 'Ritmeyer\'s step, z');
  const run = [RITMEYER_STEP.south[0] - RITMEYER_STEP.north[0], RITMEYER_STEP.south[1] - RITMEYER_STEP.north[1]];
  near((run[0] * north[1] - run[1] * north[0]) / Math.hypot(...run), 0, 1e-6, 'it runs parallel to the Eastern Wall');
  const toWall = -((RITMEYER_STEP.mid[0] - W.se[0]) * outward[0] + (RITMEYER_STEP.mid[1] - W.se[1]) * outward[1]);
  within(toWall, 256, 264, 'from the step to the Eastern Wall (861 ft, 262.5 m)');
  console.log(`  PASS  Ritmeyer's step is parallel to the Eastern Wall, ${toWall.toFixed(1)} m from it`);

  // Bethesda: the two basins of the X-ray are the two pools of the city.
  for (const [name, pool] of [['BethesdaNorthBasin', BETHESDA_COORDS.north], ['BethesdaSouthBasin', BETHESDA_COORDS.south]]) {
    const { box } = boxOf(name);
    for (const [got, want] of [[box.min.x, pool.x - pool.width / 2], [box.max.x, pool.x + pool.width / 2], [box.min.z, pool.z - pool.depth / 2],
      [box.max.z, pool.z + pool.depth / 2], [box.min.y, pool.floorY], [box.max.y, pool.rimY]]) near(got, want, 0.02, name);
    within(box.min.x, 38, 97, name);
    within(box.max.x, 38, 97, name);
    within(box.min.z, -428, -325, name);
    within(box.max.z, -428, -325, name);
  }
  console.log('  PASS  the pools of Bethesda are where the city has them');

  // -------------------------------------------------------------------------
  console.log('6. People and cameras on the ground outside of the Mount');
  const { TANACH_STORIES } = await load('data/stories');
  const { AWE_MOMENTS } = await load('data/grandeur');
  const { withStoryDrift } = await load('ui/storyTheater');
  const stage = (await load('builders/storyStage')).createStoryStage();
  const around = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
  /** Height of the hill in metres of the model, where the Mount has grown to this amah and the hill has not: the higher one of the two nets that are drawn. */
  const hillAt = (x, z, meters) => {
    const [wx, , wz] = templeAmosToWorldMeters(x / AMAH, 0, z / AMAH, meters / AMAH);
    return Math.max(...[false, true].map((coarse) => drawnTerrainHeightAt(wx, wz, coarse))) * AMAH / meters;
  };
  const levels = {};
  const baths = [];
  layers.sheni.getObjectByName('ophel-pilgrim-mikvaos').traverse((o) => { if (o.isMesh) baths.push(o); });
  const inBath = (x, z) => cast(baths, [x, 20, z], [0, -1, 0], 60).length > 0;
  for (const [x, z] of [[-107.8, 561], [-79.8, 559]]) assert.ok(inBath(x * AMAH, z * AMAH), `a mikveh of the Ophel at (${x}, ${z})`);
  /**
   * Every shoe, hoof and gown of the people and the ox on the Southern Steps, twenty times a second. Section 3 has shown that
   * `southernSteps` gives the treads as they are drawn, within 2 mm.
   */
  const climbOfThePilgrims = (under) => {
    const steps = southernSteps('sheni', 2, terrainHeightAt);
    const [gx, gz] = W.doubleGate;
    const out = ({ x, z }) => (x - gx) * sin + (z - gz) * cos;
    const treadAt = (p) => steps.treads.find(({ d1 }) => out(p) <= d1);
    const v = new T.Vector3();
    for (const meters of SIZES) {
      const walk = groundFor('bayis_sheni', meters);
      stage.setScene('agrippas_steps', (x, z) => walk.stand(x, z));
      stage.update(0, 0);
      const cast = [];
      stage.group.traverse((o) => {
        const { storyActor } = o.userData;
        const ox = o.name === 'story-bikkurim-ox';
        if (!storyActor && !ox) return;
        // The vertices of each shoe or hoof, and of the gown below the knee.
        const feet = [], gown = [];
        o.traverse((mesh) => {
          const at = mesh.geometry?.getAttribute('position');
          if (!at) return;
          if (ox) {
            const low = Array.from({ length: at.count }, (_, i) => i);
            if (mesh.name === 'story-ox-shank') feet.push(low.map((i) => [mesh, i]));
            else gown.push(...low.map((i) => [mesh, i]));
            return;
          }
          const bone = mesh.isSkinnedMesh && mesh.geometry.getAttribute('skinIndex');
          if (!bone) return;
          for (const shin of [9, 10]) {
            const shoe = [];
            for (let i = 0; i < at.count; i++) if (bone.getX(i) === shin && at.getY(i) < 0.12) shoe.push([mesh, i]);
            if (shoe.length) feet.push(shoe);
          }
          for (let i = 0; i < at.count; i++) if (bone.getX(i) < 7 && at.getY(i) < 0.4) gown.push([mesh, i]);
        });
        assert.equal(feet.length, ox ? 4 : 2, `${storyActor?.role ?? 'ox'}: its feet`);
        cast.push({ o, ox, feet, gown, name: `${storyActor ? `${storyActor.role} ${storyActor.action}` : 'the ox'} ${cast.length}`, from: o.position.clone(), stood: [] });
      });
      const king = cast.find(({ name }) => name.startsWith('king_agrippas')), ox = cast.find((one) => one.ox);
      assert.equal(cast.length, 9, 'the ox, the king, the flutist, four pilgrims and two artisans');
      const climbers = cast.filter(({ name }) => !/idle|speak_joy/.test(name));
      const gone = ({ o, from }) => Math.hypot(o.position.x - from.x, o.position.z - from.z);
      const lift = [];
      for (let time = 0; time <= 11; time += 0.05) {
        stage.update(time, time);
        stage.group.updateMatrixWorld(true);
        for (const one of cast) {
          const where = `agrippas_steps, amah ${meters}, ${one.name} after ${time.toFixed(2)} s`;
          const over = ([mesh, i]) => {
            mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
            return v.y - steps.floor(out(v));
          };
          const soles = one.feet.map((foot, k) => {
            const gaps = foot.map(over);
            const gap = Math.min(...gaps);
            assert.ok(gap > -0.007, `${where}: foot ${k + 1} is ${(-gap).toFixed(3)} m in the stone`);
            // Where a foot stands, it stays.
            const low = foot[gaps.indexOf(gap)];
            over(low);
            const [here, before] = [gap < 0.003 ? { low, at: v.clone() } : null, one.stood[k]];
            if (here && before && before.low === low) assert.ok(here.at.distanceTo(before.at) < 0.02, `${where}: foot ${k + 1} slides by ${here.at.distanceTo(before.at).toFixed(3)} m`);
            one.stood[k] = here;
            return gap;
          });
          const standing = soles.filter((gap) => gap < 0.013).length;
          assert.ok(standing >= (one.ox ? 2 : 1), `${where}: he floats, ${soles.map((gap) => gap.toFixed(3))} m over the steps`);
          const hem = Math.min(...one.gown.map(over));
          assert.ok(hem > (one.ox ? 0.02 : -0.002), `${where}: ${one.ox ? 'the body or the tail' : 'the gown'} is ${hem.toFixed(3)} m over the steps`);
          lift.push(Math.max(0, ...one.feet.map((foot) => Math.min(...foot.map(over)))));
        }
        // The ox keeps pace with the king.
        near(gone(ox), gone(king), 0.02, `agrippas_steps, amah ${meters}: the way of the ox and of the king after ${time.toFixed(2)} s`);
      }
      for (const { o, from, name } of climbers) within(o.position.y - from.y, 2.4, 2.6, `${name}: ten steps up`);
      assert.ok(Math.max(...lift) > 0.2, 'the feet swing over the edges of the treads');
      // Both feet of an artisan stand on the one broad tread, flat, with the middle of the body over the middle of it.
      for (const { o, feet, name } of cast.filter((one) => !climbers.includes(one))) {
        const { d0, d1, y } = treadAt(o.position);
        assert.ok(d1 - d0 > 0.7, `${name}: a broad tread, not one of ${(d1 - d0).toFixed(2)} m`);
        near(out(o.position), (d0 + d1) / 2, 0.01, `${name}: the middle of the tread`);
        for (const [mesh, i] of feet.flat()) {
          mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
          within(out(v), d0 + 0.05, d1 - 0.05, `${name}: a shoe over an edge`);
          assert.ok(v.y > y - 0.002, `${name}: a shoe ${(y - v.y).toFixed(3)} m in the stone`);
        }
        near(under(o.position.x, o.position.y + 1.5, o.position.z), y, 0.002, `${name}: the drawn tread`);
      }
    }
    console.log(`  PASS  agrippas_steps: every shoe and hoof on its tread at 221 moments of the climb, and both artisans on broad treads, at ${SIZES.length} sizes of the amah`);
  };

  /** Every stone of the pile under the Kotel by its corners: those of the first tier are flush with the street, the others lie on them. */
  const fallenStones = (under) => {
    for (const meters of SIZES) {
      const walk = groundFor('bayis_sheni', meters);
      stage.setScene('av_kotel_endures', (x, z) => walk.stand(x, z));
      stage.group.updateMatrixWorld(true);
      const boxes = [];
      const pile = stage.group.getObjectByName('Fallen Herodian stones');
      pile.traverse((mesh) => {
        const at = mesh.geometry?.getAttribute('position');
        if (!at) return;
        assert.equal(at.count % 72, 0, 'a stone is a block and its boss');
        for (let k = 0; k < at.count; k += 72) {
          // The eight corners of the block, in the order of their height.
          const corners = new Map();
          for (let i = k; i < k + 36; i++) {
            const p = new T.Vector3().fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld);
            corners.set(p.toArray().map((c) => c.toFixed(3)).join(), p);
          }
          assert.equal(corners.size, 8, 'the corners of a stone');
          const sorted = [...corners.values()].sort((a, b) => a.y - b.y);
          boxes.push({ foot: sorted.slice(0, 4), middle: sorted.reduce((sum, p) => sum.addScaledVector(p, 1 / 8), new T.Vector3()) });
        }
      });
      const seat = 0.04 * AMAH;
      let first = 0, upper = 0;
      for (const [i, { foot, middle }] of boxes.entries()) {
        const where = `av_kotel_endures, amah ${meters}, fallen stone ${i + 1} at (${(middle.x / AMAH).toFixed(1)}, ${(middle.z / AMAH).toFixed(1)})`;
        // Under the middle and under every corner, a little inwards.
        const spots = [middle, ...foot.map((p) => p.clone().lerp(middle, 0.04))].map(({ x, z }, k) => ({ x, z, y: k ? foot[k - 1].y : foot.reduce((sum, p) => sum + p.y / 4, 0) }));
        // Two rays side by side, since one can fall into a joint of the paving.
        const gaps = spots.map(({ x, y, z }) => y - Math.max(under(x, middle.y + 3, z), under(x + 0.05, middle.y + 3, z + 0.03)));
        for (const { x, y, z } of spots) assert.ok(y > hillAt(x, z, meters), `${where}: the hill covers it`);
        if (gaps.every((gap) => Math.abs(gap + seat) < 0.004)) { first++; continue; }
        assert.ok(Math.min(...gaps) > 0.4, `${where}: it neither lies flush on the street nor on other stones, ${gaps.map((gap) => gap.toFixed(3))} m`);
        // An upper stone touches others on both sides of its middle.
        const [short, long] = foot.slice(1).map((p) => p.clone().sub(foot[0])).sort((a, b) => a.length() - b.length());
        const borne = [0, 1].map((end) => {
          let least = Infinity;
          for (let a = 0.02; a <= 0.5; a += 0.04) for (let b = 0.04; b < 1; b += 0.115) {
            const p = foot[0].clone().addScaledVector(long, end ? 1 - a : a).addScaledVector(short, b);
            const hit = cast(pile.children, [p.x, p.y + 0.06, p.z], [0, -1, 0], 6)[0];
            if (hit) least = Math.min(least, p.y - hit.point.y);
          }
          return least;
        });
        assert.ok(borne.every((gap) => gap < 0.02), `${where}: nothing bears it, ${borne.map((gap) => gap.toFixed(3))} m`);
        upper++;
      }
      assert.deepEqual([first, upper], [17, 5], `av_kotel_endures, amah ${meters}: stones on the street and on other stones`);
    }
    console.log(`  PASS  av_kotel_endures: 17 fallen stones flush with the terraces of the street and 5 upon them, at ${SIZES.length} sizes of the amah`);
  };

  for (const [id, low, high] of [['agrippas_steps', [-62, -45, 245], [-32, 5, 290]], ['av_kotel_endures', [-185, -45, 120], [-140, 5, 205]]]) {
    const scene = Object.values(TANACH_STORIES).flatMap(({ scenes }) => scenes).find((s) => s.id === id);
    const all = stonesIn(layers.sheni, low, high);
    const under = (x, y, z) => cast(all, [x, y, z], [0, -1, 0], 60)[0]?.point.y ?? -Infinity;
    let people = 0;
    for (const meters of SIZES) {
      const walk = groundFor('bayis_sheni', meters);
      stage.setScene(id, (x, z) => walk.stand(x, z));
      for (const part of [0, 0.25, 0.5, 0.75, 1]) {
        stage.update(part * scene.durationSec, part * scene.durationSec);
        stage.group.updateMatrixWorld(true);
        let nth = 0;
        stage.group.traverse((o) => {
          const ox = o.name === 'story-bikkurim-ox';
          if (!o.userData.storyActor && !ox) return;
          // Who climbs the steps moves evenly over the edges of the treads. His feet are measured below.
          const climbs = id === 'agrippas_steps' && part > 0 && part < 1;
          const [x, y, z] = o.getWorldPosition(new T.Vector3()).toArray();
          const where = `${id}, amah ${meters}, ${o.userData.storyActor?.role ?? o.name} at (${(x / AMAH).toFixed(1)}, ${(z / AMAH).toFixed(1)}) after ${part * scene.durationSec} s`;
          if (!climbs) near(y, Math.max(under(x, y + 1.5, z), hillAt(x, z, meters)), id === 'agrippas_steps' ? 0.002 : 0.1, `${where}: feet on the ground`);
          for (const [dx, dz] of around) {
            const [px, pz] = [x + dx * 0.2, z + dz * 0.2];
            near(Math.max(under(px, y + 1.5, pz), hillAt(px, pz, meters)), y, climbs ? 0.65 : 0.45, `${where}: no edge under the feet`);
            assert.ok(!inBath(x + dx * 0.4, z + dz * 0.4), `${where}: inside of a mikveh`);
            assert.ok(!cast(all, [x, y + 1, z], [dx, 0, dz], 0.35).length, `${where}: a body in the stone`);
          }
          // The hill keeps its height when the amah grows. Whoever stood on it would leave the picture.
          const spot = `${id} ${part} ${nth++}`;
          near(y, (levels[spot] ??= y), 1e-6, `${where}: the same height as at the first size of the amah`);
          people++;
        });
      }
      // The way of the camera as the app flies it: a scene that outlasts its glide goes on with a slow drift.
      const flown = withStoryDrift(scene, scene.durationSec + 10).glide;
      const curve = flown.length > 2
        ? new T.CatmullRomCurve3(flown.map(({ pos }) => new T.Vector3(...pos)), false, 'centripetal')
        : new T.LineCurve3(...flown.map(({ pos }) => new T.Vector3(...pos)));
      for (let t = 0; t <= 1; t += 0.02) {
        const [x, y, z] = curve.getPoint(t).multiplyScalar(AMAH).toArray();
        const where = `${id}, amah ${meters}, camera at ${t.toFixed(2)} of its way`;
        assert.ok(y - Math.max(under(x, y, z), hillAt(x, z, meters)) > 1.2, `${where}: ${(y - under(x, y, z)).toFixed(2)} m over the stones, ${(y - hillAt(x, z, meters)).toFixed(2)} m over the hill`);
        for (const [dx, dz] of around) assert.ok(!cast(all, [x, y, z], [dx, 0, dz], 0.5).length, `${where}: in the stone`);
      }
      for (const { pos, target } of flown) {
        const [eye, way] = [pos.map((v) => v * AMAH), target.map((v, i) => (v - pos[i]) * AMAH)];
        assert.ok(!cast(all, eye, way, 0.9 * Math.hypot(...way)).length, `${id}, amah ${meters}: stone before the camera at ${pos}`);
        for (let t = 0; t <= 0.9; t += 0.05) assert.ok(eye[1] + way[1] * t > hillAt(eye[0] + way[0] * t, eye[2] + way[2] * t, meters), `${id}, amah ${meters}: the hill before the camera at ${pos}`);
      }
    }
    if (id === 'agrippas_steps') climbOfThePilgrims(under);
    else fallenStones(under);
    console.log(`  PASS  ${id}: ${people} places of the people, and the way of the camera, at ${SIZES.length} sizes of the amah`);
  }
  stage.dispose();

  const scale = AWE_MOMENTS.find(({ id }) => id === 'southern_wall_scale').cameraByEra('bayis_sheni');
  const south = stonesIn(layers.sheni, [-80, -45, 235], [-34, 15, 285]);
  for (const meters of SIZES) {
    const seat = groundFor('bayis_sheni', meters).stand(scale.pos[0], scale.pos[2]);
    assert.ok(Math.hypot(seat[0] - scale.pos[0], seat[2] - scale.pos[2]) < 0.01, 'nothing stands in the place of the camera');
    const from = scale.pos.map((v) => v * AMAH);
    const ground = Math.max(hillAt(from[0], from[2], meters), cast(south, from, [0, -1, 0], 60)[0]?.point.y ?? -Infinity);
    within(from[1] - ground, 1.4, 2.2, `southern wall, amah ${meters}: height of the eye over the ground`);
    const way = scale.target.map((v, i) => v * AMAH - from[i]);
    for (let t = 0; t <= 0.95; t += 0.01) {
      assert.ok(from[1] + way[1] * t > hillAt(from[0] + way[0] * t, from[2] + way[2] * t, meters) + 1, `southern wall, amah ${meters}: the hill stands before the camera at ${t.toFixed(2)} of the way`);
    }
    // The first stone in view is the wall itself.
    const hit = cast(south, from, way, Math.hypot(...way))[0]?.point ?? assert.fail(`southern wall, amah ${meters}: the camera looks past the wall`);
    const outOfWall = (hit.x - W.sw[0]) * Math.sin(HERODIAN_WALLS_AMOS.southYaw) + (hit.z - W.sw[1]) * Math.cos(HERODIAN_WALLS_AMOS.southYaw);
    within(outOfWall, -1.5, 1.5, `southern wall, amah ${meters}: from the first stone before the camera to the wall`);
  }
  console.log(`  PASS  southern_wall_scale: a person on the Southern Steps with a clear view of the wall, at ${SIZES.length} sizes of the amah`);
  console.log('ALL CHECKS PASSED');
} finally {
  [console.warn, console.error] = quiet;
  await vite.close();
}
process.exit(0);
