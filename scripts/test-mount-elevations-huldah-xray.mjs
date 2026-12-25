#!/usr/bin/env node
/**
 * node scripts/test-mount-elevations-huldah-xray.mjs
 *
 * One survey table (`MOUNT_SURVEY_DROP`, `mountLevels`) gives the heights of the gates in all three layers of the Mount: Herod's
 * Mount (`templeEras.ts`), the platform under the Third House (`existingPlatform.ts`) and today's Mount (`presentDayMount.ts`).
 * This builds the layers and the X-ray and measures the stones themselves: gates, tunnels, Wilson's Arch, the Eastern Wall and the
 * cisterns. It walks both Chuldah tunnels with the ground of the app.
 */
import assert from 'node:assert/strict';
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
  const { terrainHeightAt } = await load('engine/scene');
  const { WalkGround } = await load('cinematic/flythrough');
  const { huldahLayout, huldahSill, huldahCeiling, chuldahSteps, southernSteps, SOUTHERN_STEP } = await load('builders/huldahInteriors');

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
  near(huldahSill(false), MOUNT_DECK.sheni - 12.2, 1e-9, 'sill under Herod\'s court');
  near(huldahSill(true), MOUNT_DECK.existing - 12.2, 1e-9, 'sill under the court of the Third House');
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
    for (let d = 1; d < 31; d += 0.01) {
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
      assert.ok(wide ? depth > 2.2 * next : next > 2.2 * depth, `${where}: a narrow and a broad tread must take turns, got ${depth.toFixed(2)} m beside ${next.toFixed(2)} m`);
      within(depth, wide ? 0.44 : 0.18, wide ? 0.92 : 0.33, `${where}: depth`);
      within((treads[i - 1]?.y ?? sill) - y, 0.17, 0.325, `${where}: riser`);
    });
    const mean = (wide) => treads.filter((_, i) => i % 2 === wide).reduce((sum, t, _, all) => sum + t.depth / all.length, 0);
    console.log(`  PASS  ${layer} ${gate}: at least ${treads.length} steps outside, treads of ${mean(0).toFixed(2)} m and ${mean(1).toFixed(2)} m by turns, risers of ${(treads[0].y - treads[1].y).toFixed(2)} m`);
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

    // On foot from the plaza over the Southern Steps, through the gate and up to the court, and back again. Another size of the
    // amah resizes Herod's Mount as a whole. The platform under the Third House is surveyed ground, which stays as it is.
    const steps = southernSteps(existing, bays, terrainHeightAt);
    for (const meters of [0.48, 0.576]) {
      // A larger amah lifts the foot of Herod's steps off the surveyed hillside, so there he starts on the steps.
      const outside = existing || meters === AMAH ? steps.end + 1 : steps.start + 2;
      const walk = new WalkGround();
      walk.setAmahMeters(meters);
      walk.setEra(existing ? 'bayis_shlishi' : 'bayis_sheni');
      walk.setExistingPlatform(true);
      const unit = existing ? meters : AMAH;
      const place = (u, d) => { const [x, z] = at(u, d); return existing ? [walk.amosX(x), z / meters] : [x / AMAH, z / AMAH]; };
      for (const lane of meters === AMAH ? [-0.45, ...lanes, 0.45] : lanes) {
        // Near both ends of the steps he walks up beside the gate, and in the lanes of the gate he goes through.
        const beside = Math.abs(lane) === 0.45;
        const u = beside ? lane * steps.width : lane * L.half;
        const start = place(u, outside);
        let feet = walk.stand(...start) ?? assert.fail(`${name}: nobody can stand before the steps`);
        const go = (from, to, up) => {
          const seen = [];
          for (let d = from; up ? d > to : d < to; d += up ? -0.1 : 0.1) {
            const [x, z] = place(u, d);
            const next = walk.step(feet, x - feet[0], z - feet[2]);
            assert.ok(Math.hypot(next[0] - x, next[2] - z) < 0.05, `${name}, amah ${meters}, lane ${lane}: stopped at ${d.toFixed(1)} m on the way ${up ? 'in' : 'out'}`);
            assert.ok(walk.holds(next), `${name}: ${next} is no place to stand`);
            assert.ok((up ? 1 : -1) * (next[1] - feet[1]) > -0.01, `${name}: the way ${up ? 'in' : 'out'} turns at ${d.toFixed(1)} m`);
            feet = [...next];
            seen.push([d, feet[1] * unit]);
          }
          return seen;
        };
        const [out, back] = [L.exit - 1.6, outside];
        if (beside) {
          go(back, steps.start - 0.3, true);
          near(feet[1] * unit, huldahSill(existing), 0.05, `${name}: landing beside the gate`);
          go(steps.start - 0.3, back, false);
          continue;
        }
        const way = go(back, out, true);
        const sill = way.find(([d]) => d < -4)[1];
        near(sill, L.hallY, 0.05, `${name}, amah ${meters}: threshold`);
        // His feet rest on the treads themselves, not on a ramp through them.
        for (const [d, y] of way) if (d > steps.start + 0.1 && d < steps.end - 0.1) {
          const covered = existing || meters === AMAH ? terrainHeightAt(...at(u, d)) + 0.2 > y : false; // by the hillside and its paved street
          assert.ok(covered || [-0.06, 0, 0.06].some((e) => Math.abs(steps.floor(d + e) - y) < 0.02), `${name}, amah ${meters}: feet at ${y.toFixed(2)} on the tread at ${d.toFixed(1)}`);
        }
        near(feet[1] * unit, MOUNT_DECK[existing ? 'existing' : 'sheni'], 0.03, `${name}, amah ${meters}: the way comes out on the court`);
        go(out, back, false);
      }
    }
    console.log(`  PASS  ${name}: ${slope.toFixed(1)}°, ${L.treads.length} treads, ${head.toFixed(2)} m of headroom, on foot in and out at two sizes of the amah`);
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
    console.log(`  PASS  ${gate}: a landing at the sill and a stair of ${(sill - y).toFixed(1)} m down to the street`);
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
  const eight = boxOf('Cistern_8_NS_Arm', 'Cistern_8_EW_Arm');
  for (const [got, want] of [[eight.box.min.x, CISTERN_8.x0], [eight.box.max.x, CISTERN_8.x1], [eight.box.min.z, CISTERN_8.z0], [eight.box.max.z, CISTERN_8.z1],
    [eight.box.max.y, -CISTERN_8.roof], [eight.box.min.y, -CISTERN_8.depth]]) near(got, want, 0.01, 'outline of the Great Sea');
  near(CISTERN_8.depth, 43 * 0.3048, 0.02, 'the Great Sea is 43 ft deep');
  assert.ok(eight.box.min.z > raised.sw[1] && eight.box.max.z < hallNorth, 'the Great Sea lies between the raised platform and the southern hall');
  // What the four corner piers and the two arms leave open is near the surveyed 9,100 m³.
  const [ns, ew] = [boxOf('Cistern_8_NS_Arm'), boxOf('Cistern_8_EW_Arm')];
  const plan = ns.size.x * ns.size.z + ew.size.x * ew.size.z - ns.size.x * ew.size.z;
  within(plan * ns.size.y, 8600, 9600, 'volume of the Great Sea');
  const tanks = ['N', 'M', 'S'].map((n) => boxOf(`Cistern_11_${n}`));
  for (const tank of tanks) { near(tank.size.z, 7.9, 0.05, 'tank of No. 11'); near(tank.size.x, 12.2, 0.05, 'tank of No. 11'); }
  assert.ok(tanks.every((t) => t.box.max.x < W.tripleGate[0] - 7 && t.mid.z < W.tripleGate[1] - 60), 'No. 11 lies beside the passage of the Triple Gate, farther in');
  const well = boxOf('Cistern_28');
  near(well.size.x, 3, 0.05, 'No. 28 is round, 3 m wide');
  near(well.size.z, 3, 0.05, 'No. 28 is round, 3 m wide');
  assert.ok(well.mid.x > raised.nw[0] + 0.8 * (raised.ne[0] - raised.nw[0]) && well.mid.z < raised.ne[1], 'No. 28 lies outside the raised platform, on the north-east');
  const last = boxOf('Cistern_36_Bar', 'Cistern_36_Stem');
  assert.ok(last.box.min.z > raised.sw[1] && last.box.max.z < eight.box.min.z && last.box.max.x < eight.box.min.x, 'No. 36 lies south of the raised platform, west of the Great Sea');

  // Every cistern is under the court, and none runs into another or into a tunnel.
  const rooms = {};
  xray.group.traverse((o) => {
    const id = /^Cistern_\d+/.exec(o.name)?.[0];
    if (o.isMesh && id && !/CornerPier|Stairs/.test(o.name)) (rooms[id] ??= []).push(new T.Box3().setFromObject(o, true));
  });
  assert.ok(Object.keys(rooms).length >= 9, `only ${Object.keys(rooms)}`);
  for (const [a, mine] of Object.entries(rooms)) {
    for (const box of mine) assert.ok(box.max.y <= -1.4 && box.min.y > -25, `${a} must lie under the court`);
    for (const [b, theirs] of Object.entries(rooms)) if (a < b) assert.ok(!mine.some((p) => theirs.some((q) => p.intersectsBox(q))), `${a} runs into ${b}`);
  }
  for (const existing of [false, true]) for (const bays of [2, 3]) {
    const L = huldahLayout(existing, bays);
    const gate = W[bays === 2 ? 'doubleGate' : 'tripleGate'];
    for (let d = 0; d > L.exit; d -= 1) for (const u of [-L.half - 1, 0, L.half + 1]) {
      const at = new T.Vector3(gate[0] + u * cos + d * sin, L.floor(d) + 1 - (existing ? MOUNT_DECK.existing : 0), gate[1] - u * sin + d * cos);
      for (const [id, boxes] of Object.entries(rooms)) assert.ok(!boxes.some((b) => b.containsPoint(at)), `${id} crosses a Chuldah tunnel at ${d} m`);
    }
  }
  // The Second Temple has the Great Sea too. Its water fills the same outline from wall to wall.
  const water = new T.Box3();
  layers.sheni.traverse((o) => { if (o.name === 'cistern-8-great-sea-water') water.expandByObject(o, true); });
  assert.ok(!water.isEmpty(), 'the Second Temple must have the Great Sea');
  for (const [got, want] of [[water.min.x, CISTERN_8.x0], [water.max.x, CISTERN_8.x1], [water.min.z, CISTERN_8.z0], [water.max.z, CISTERN_8.z1]]) {
    near(got, want, 0.2, 'outline of the Great Sea of the Second Temple');
  }
  within(water.max.y, -CISTERN_8.depth, -CISTERN_8.roof, 'water of the Great Sea');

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
  console.log('ALL CHECKS PASSED');
} finally {
  [console.warn, console.error] = quiet;
  await vite.close();
}
process.exit(0);
