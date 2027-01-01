// node scripts/test-givon-tunnel-and-large-amah.mjs
import assert from 'node:assert/strict';
import * as T from 'three';
import { createServer } from 'vite';
import { findCoplanarOverlaps, isDrawn } from './audit-coplanar.mjs';

const vite = await createServer({
  configFile: false, server: { middlewareMode: true, watch: null, ws: false },
  appType: 'custom', optimizeDeps: { noDiscovery: true },
  plugins: [{
    name: 'inspect-ophel-road',
    transform(code, id) {
      if (id.endsWith('/src/builders/jerusalemCity.ts')) return code + '\nexport { OPHEL_SPUR_PATH, HULDAH_APPROACH };';
    },
  }],
});
const load = name => vite.ssrLoadModule('/src/' + name + '.ts');
const near = (a, b, where, eps = 0.001) => assert.ok(Math.abs(a - b) < eps, where + ': ' + a + ' vs ' + b);
const down = new T.Vector3(0, -1, 0);
const cast = (meshes, origin, dir = down) => new T.Raycaster(origin, dir).intersectObjects(meshes, true)[0];
const meshesOf = root => {
  const out = [];
  root.traverse(o => { if (o.isMesh && isDrawn(o)) out.push(o); });
  return out;
};

// Reconstruct the horizontal undersides from the city's two merged, indexed
// meshes: the people at the baths, and their benches. Identify each bare sole
// and bench support by its actual area.
function checkBathPilgrims(city, stone) {
  for (const [name, kind, area, expected] of [
    ['mikvaos-people', 'bare sole', Math.SQRT2 * 2 * 0.056 * 0.118, 24], ['mikvaos-merged', 'bench leg', 0.17 * 0.36, 12],
  ]) {
    const drawn = meshesOf(city).filter(o => o.name === name);
    assert.equal(drawn.length, 1, name);
    checkSupports(drawn[0], stone, kind, area, expected);
  }
}
function checkSupports({ geometry: { index, attributes: { position } }, matrixWorld }, stone, kind, area, expected) {
  const caps = [];
  const point = i => new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(matrixWorld);
  for (let i = 0; i < index.count; i += 3) {
    const ids = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const triangle = new T.Triangle(...ids.map(point));
    if (triangle.getNormal(new T.Vector3()).y > -0.999999) continue;
    let cap = caps.find(c => ids.some(id => c.vertices.has(id)));
    if (!cap) caps.push(cap = { vertices: new Set(), area: 0 });
    for (const id of ids) cap.vertices.add(id);
    cap.area += triangle.getArea();
  }
  const supports = caps.filter(cap => Math.abs(cap.area - area) < 0.00002);
  assert.equal(supports.length, expected, kind + ' count');
  for (const support of supports) for (const id of support.vertices) {
    const foot = point(id);
    const hit = cast(stone, foot.clone().setY(foot.y + 1));
    assert.ok(hit && !hit.object.material.transparent, kind + ' over water or missing stone at ' + foot.toArray());
    near(hit.point.y, foot.y, kind + ' on stone at ' + foot.toArray());
  }
}

try {
  const { AMAH } = await load('data/dimensions');
  const { AMAH_STANDARDS, templeAmosToWorldMeters, worldMetersToTempleAmos, storyGlideToWorldMeters } = await load('data/units');
  const { DEFAULT_SHITTAH } = await load('data/shittos');
  const { HERODIAN_AMOS: gates, HERODIAN_WALLS_AMOS: { southYaw }, EAST_WALL_SURVEY } = await load('data/herodianMount');
  const { terrainHeightAt, drawnTerrainHeightAt, buildJerusalemTerrain } = await load('engine/scene');
  const { southernSteps } = await load('builders/southernFlights');
  const { WalkGround, CinematicFlythrough } = await load('cinematic/flythrough');
  const { GIVON_POOL: p, GIVON_TUNNEL: t, givonStepCenter, givonGround, givonTunnelHalf } = await load('data/givonGround');
  const { FESTIVAL_SITES } = await load('data/events');
  const { TANACH_STORIES } = await load('data/stories');
  const { createStoryStage } = await load('builders/storyStage');
  const { withStoryDrift } = await load('ui/storyTheater');
  const { kedushahZoneAt } = await load('data/kedushahZones');
  const sizes = Object.entries(AMAH_STANDARDS);
  const id = 'eastern_wall_straight_joint';
  const { SOURCE_CERTAINTY } = await load('data/certainty');
  const badge = SOURCE_CERTAINTY[id];
  assert.match(badge.en.reason, /^Archaeological context/);
  assert.match(badge.he.reason, /^הקשר ארכאולוגי/);
  const i18n = await load('data/i18n');
  await (await load('data/sourcesIndex')).ensureFullSources();
  await i18n.ensureHebrewSources();
  const terms = {
    en: [/joint/i, /bend|turn/i], he: [/תפר/, /כיפוף|מתכופף|פונה/], yi: [/פֿאַרבינדונג/, /בייג/],
    fr: [/joint/i, /inflexion|infléchit/i], es: [/junta/i, /quiebre|gira/i], ru: [/шов/, /изгиб|поворачивает/],
  };
  const readings = {
    en: /below ground.*probably.*260.*Simons.*240/, he: /מתחת לפני הקרקע.*כנראה.*260.*סימונס.*240/,
    yi: /אונטער דער ערד.*מסתּמא.*260.*סימאָנס.*240/, fr: /sous terre.*probablement.*260.*Simons.*240/,
    es: /bajo tierra.*probablemente.*260.*Simons.*240/, ru: /под землёй.*вероятно.*260.*Симонс.*240/,
  };
  for (const lang of Object.keys(terms)) {
    await i18n.ensureLocaleSources(lang);
    const card = i18n.getLocalizedSource(id, lang);
    if (lang === 'yi') assert.match(card.title, terms.yi[0]);
    const notes = card.citations.map(c => c.note.replaceAll(',', '.'));
    assert.ok(notes[0].includes(String(EAST_WALL_SURVEY.joint)) && !notes[0].includes(String(EAST_WALL_SURVEY.bend)));
    assert.ok(notes[1].includes(String(EAST_WALL_SURVEY.bend)) && !notes[1].includes(String(EAST_WALL_SURVEY.joint)));
    assert.match(notes[1], readings[lang]);
    for (const text of [card.dimension, card.summary, ...(badge[lang] ? [badge[lang].reason] : [])]) {
      const line = text.replaceAll(',', '.');
      const joint = line.indexOf(String(EAST_WALL_SURVEY.joint)), bend = line.indexOf(String(EAST_WALL_SURVEY.bend));
      assert.ok(joint >= 0 && bend > joint, lang + ' ' + line);
      assert.match(line.slice(0, bend), terms[lang][0]);
      assert.match(line.slice(joint), terms[lang][1]);
    }
    if (lang === 'he' || lang === 'yi') {
      const check = o => typeof o === 'string' ? assert.doesNotMatch(o, /\p{Script=Latin}/u) : o && Object.values(o).forEach(check);
      check(card);
      if (badge[lang]) check(badge[lang]);
    }
  }
  console.log('PASS East Wall joint and bend, six languages');

  // The app puts the stage at base scale for setup and updates, then restores
  // the Temple transform about the Even HaShtiyah before each render.
  const world = new T.Scene(), temple = new T.Group();
  temple.name = 'Temple eras';
  const blank = new Proxy({}, { get: (_, key) => key === 'createLinkedVariant'
    ? () => ({ material: new T.MeshStandardMaterial(), dispose() {} })
    : key === 'syncLinked' ? () => {} : new T.MeshStandardMaterial() });
  const hills = buildJerusalemTerrain(blank, new Proxy({}, { get: () => ({ value: new T.Vector3(0, 1, 0) }) }), { vegetation: 0 });
  const stage = createStoryStage();
  stage.group.matrixAutoUpdate = false;
  world.add(temple, stage.group);
  const scenes = Object.values(TANACH_STORIES).flatMap(story => story.scenes);
  for (const [key, expected] of Object.entries({
    omer_kidron_reaping: 31, parah_sightline: 3, parah_ashes: 3, tzidkiyahu_two_walls_gate: 5,
  })) {
    const scene = scenes.find(s => s.id === key);
    assert.equal(scene.surveyedCamera, true);
    const glide = withStoryDrift(scene, scene.durationSec + 8).glide;
    for (const coarse of [true, false]) for (const [, { meters }] of sizes) {
      hills.setCoarse(coarse);
      const scale = meters / AMAH;
      temple.scale.setScalar(scale);
      temple.position.set(...templeAmosToWorldMeters(0, 0, 0, scale));
      world.updateMatrixWorld(true);
      const ground = new WalkGround();
      ground.setEra(scene.era);
      ground.setAmahMeters(meters);
      stage.group.matrix.identity();
      stage.setScene(key, (x, z, y) => ground.stand(x, z, y));
      const get = name => stage.group.getObjectByName(name);
      const deck = get('Sha’ar Bein HaChomosayim paved walkway') ?? get('Har HaMishchah ritual terrace');
      const surface = (x, z) => {
        const terrain = drawnTerrainHeightAt(x, z);
        if (!deck) return terrain;
        const hit = cast([deck], new T.Vector3(x, 20, z));
        assert.ok(hit && hit.point.y > terrain, key + ' missing deck above ground at ' + [x, z]);
        return hit.point.y;
      };
      for (const time of [0, 1.64, 5, 8, scene.durationSec]) {
        stage.group.matrix.identity();
        stage.update(time, time);
        stage.group.matrix.copy(temple.matrix);
        world.updateMatrixWorld(true);
        const at = new T.Vector3(), instance = new T.Matrix4();
        const people = new Set();
        stage.group.traverse(o => {
          if (!o.userData.storyActor) return;
          const { role, action } = o.userData.storyActor;
          for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
            if (o.isInstancedMesh) {
              o.getMatrixAt(i, instance);
              at.setFromMatrixPosition(instance).applyMatrix4(o.matrixWorld);
            } else o.getWorldPosition(at);
            const [x, y, z] = worldMetersToTempleAmos(...at.toArray(), scale);
            const who = [key, meters, time, role, action, x, y, z].join(' ');
            assert.ok(kedushahZoneAt(scene.era, x, z, DEFAULT_SHITTAH, y).level <= 2, who);
            near(at.y, surface(at.x, at.z), who, 0.012);
            people.add(at.toArray().join(','));
          }
        });
        assert.equal(people.size, expected, key);
        const surveyed = get('Surveyed story ground');
        assert.ok(surveyed.matrixWorld.equals(new T.Matrix4()));
        // Every independent prop (including all the instances) must be in the same
        // world frame, with no additional scale or offset between it and the ground.
        for (const o of surveyed.children) assert.ok(o.matrixWorld.equals(o.matrix), o.name);
        if (key === 'omer_kidron_reaping') {
          for (const name of ['Furrows', 'Ripening barley', 'Harvested barley sheaves']) {
            const prop = get(name);
            prop.getWorldPosition(at);
            near(at.y, surface(at.x, at.z), name);
            if (prop.isInstancedMesh) for (let i = 0; i < prop.count; i++) {
              prop.getMatrixAt(i, instance);
              at.setFromMatrixPosition(instance).applyMatrix4(prop.matrixWorld);
              near(at.y, surface(at.x, at.z) + 0.08, name, 0.04);
            }
          }
        } else if (key.startsWith('parah_')) {
          for (const name of ['Cedarwood pyre', ...(key === 'parah_ashes'
            ? ['Ash urns, cedar, hyssop and crimson wool', 'Amber flame', 'Yellow-white flame cores', 'Wood smoke of the pyre'] : [])]) {
            get(name).getWorldPosition(at);
            near(at.y, surface(at.x, at.z), name, 0.01);
          }
          const bridge = get('Kidron arches upon arches').getWorldPosition(at);
          near(bridge.x, templeAmosToWorldMeters(FESTIVAL_SITES.bayis_sheni.causeway.x0, 0, 0, scale)[0], 'Shushan approach');
        } else {
          const garden = get('Gan HaMelech terraced grove');
          for (const { x, y, z } of garden.userData.ganTrees) assert.ok(y >= drawnTerrainHeightAt(x, z));
          let braziers = 0;
          stage.group.traverse(o => {
            if (!o.userData.storyBrazier) return;
            const { x, y, z } = o.getWorldPosition(at);
            const hit = cast([get('Sha’ar Bein HaChomosayim double-walled gatehouse')], new T.Vector3(x, y + 0.2, z));
            near(hit?.point.y, y, 'brazier on stone');
            braziers++;
          });
          assert.equal(braziers, 4);
        }
      }
      for (const coord of ['pos', 'target']) for (let j = 1; j < glide.length; j++) {
        const point = i => new T.Vector3(...storyGlideToWorldMeters(glide[i][coord], scale, scene.surveyedCamera));
        for (let k = 0; k <= 100; k++) {
          const { x, y, z } = point(j - 1).lerp(point(j), k / 100);
          assert.ok(y > drawnTerrainHeightAt(x, z) + 0.2, key + ' ' + coord + ' below terrain at ' + [x, y, z]);
        }
      }
      const owned = new Set();
      for (const name of ['Furrows', 'Harvested barley sheaves', 'Ripening barley', 'Cedarwood pyre',
        'Har HaMishchah ritual terrace', 'Kidron arches upon arches', 'Sha’ar Bein HaChomosayim paved walkway',
        'Sha’ar Bein HaChomosayim double-walled gatehouse']) {
        get(name)?.traverse(o => {
          if (!o.isMesh) return;
          for (const r of [o.geometry, ...[o.material].flat(), ...(o.isInstancedMesh ? [o] : [])]) {
            owned.add(r);
            r.addEventListener('dispose', () => owned.delete(r));
          }
        });
      }
      assert.ok(owned.size > 0);
      stage.clear();
      assert.equal(owned.size, 0, key + ' leaked prop resources');
      assert.equal(stage.group.children.length, 0);
    }
    console.log('PASS', key, expected, 'people, props, terrain, camera drift and kedushah at all three scales');
  }
  stage.dispose();
  hills.dispose();

  // Only the paint operations of the offline builders require a canvas.
  const pen = new Proxy({}, {
    get: (_, key) => key === 'getImageData' || key === 'createImageData'
      ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
      : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} }),
    set: () => true,
  });
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };
  const { createMaterialLibrary } = await load('materials/textures');
  const lib = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
  const house = (await load('builders/templeArchitecture')).buildLentArchitecture(lib);
  const vessels = (await load('builders/sacredVessels')).buildSacredVessels(lib);
  const surveyRoot = new T.Group();
  const eras = (await load('builders/templeEras')).buildTempleEras(lib, [house.group, vessels.group], {
    persistentGeometryCache: false, surveyRoot, kohanimGroup: new T.Group(),
  });
  world.add(surveyRoot);
  temple.add(eras.group);
  const apply = (amahStandard, meters) => {
    temple.scale.setScalar(meters / AMAH);
    temple.position.set(...templeAmosToWorldMeters(0, 0, 0, meters / AMAH));
    eras.applyShittah({ ...DEFAULT_SHITTAH, amahStandard });
    world.updateMatrixWorld(true);
  };
  const disposed = new Set(), tracked = new Set();
  const track = resource => {
    if (tracked.has(resource)) return;
    tracked.add(resource);
    resource.addEventListener('dispose', () => disposed.add(resource));
  };
  try {
    eras.setEra('givon');
    const { sourceIdOf } = await load('engine/sourceTags');
    const { GIVON_HOUSES } = await load('data/givonGround');
    let houses = 0;
    surveyRoot.traverse(o => {
      if (o.name !== 'houses of Givon' || !o.isLOD) return;
      const homes = o.levels[0].object.children[0];
      assert.equal(sourceIdOf(homes), 'city_estimated_infill');
      assert.equal(SOURCE_CERTAINTY[sourceIdOf(homes)].level, 'reconstruction');
      houses += homes.count;
    });
    assert.equal(houses, GIVON_HOUSES.length);
    console.log('PASS', houses, 'houses tagged as reconstruction');
    for (const [standard, { meters }] of sizes) {
      apply(standard, meters);
      const pool = meshesOf(surveyRoot).filter(o => o.userData.sourceId === 'givon_and_nov_mishkan_stations');
      for (const mesh of pool) assert.equal(mesh.material.defines.TB_NO_POINT_LIGHTS, '');
      const rock = pool.find(o => o.material.name === 'givon-spring-limestone');
      assert.ok(rock && !rock.castShadow && rock.material.side === T.FrontSide && rock.material.defines.TB_NO_POINT_LIGHTS === '');
      assert.equal(SOURCE_CERTAINTY[sourceIdOf(rock)].level, 'excavated');
      const { position, color } = rock.geometry.attributes;
      let entryLight = 0, innerLight = 0;
      for (let i = 0; i < position.count; i++) {
        const z = position.getZ(i);
        const light = color.getX(i) + color.getY(i) + color.getZ(i);
        if (z < t.startZ + 1) entryLight = Math.max(entryLight, light);
        if (z > t.startZ + 10 && z < t.endZ) innerLight = Math.max(innerLight, light);
      }
      assert.ok(innerLight > 0 && innerLight < entryLight * 0.30, 'covered passage should be dimmer than the mouth');
      assert.equal(findCoplanarOverlaps(pool).sites.length, 0);
      track(rock.geometry);
      track(rock.material);
      const ground = new WalkGround();
      ground.setEra('givon');
      ground.setAmahMeters(meters);
      const film = Object.assign(Object.create(CinematicFlythrough.prototype), {
        ground, era: 'givon', lastClampCam: new T.Vector3(), lastClampTarget: new T.Vector3(),
        engine: { camera: new T.PerspectiveCamera(66, 16 / 9, 0.35) }, controls: { target: new T.Vector3() },
        explorePrevCam: new T.Vector3(), hasExplorePrevCam: true,
        position: new T.Vector3(), target: new T.Vector3(), rotation: new T.Euler(),
        currentMode: 'explore', isWalking: true, deterministic: true, pitch: 0, yaw: 0,
      });
      const steps = Array.from({ length: 79 }, (_, i) => givonStepCenter(i));
      const bottom = steps.at(-1)[1];
      steps.push([p.x, bottom, t.endZ + 1], [p.x, bottom, t.lipZ - 1], [p.x + 2, bottom, t.lipZ - 1]);
      // A sphere reaching the most distant near-plane corner bounds every
      // possible look direction. Test it against the full irregular vault.
      const shell = [], nearest = new T.Vector3();
      for (let i = 0; i < rock.geometry.index.count; i += 3) {
        shell.push(new T.Triangle(...[0, 1, 2].map(k => new T.Vector3()
          .fromBufferAttribute(position, rock.geometry.index.getX(i + k)).applyMatrix4(rock.matrixWorld))));
      }
      const camera = film.engine.camera;
      let views = 0;
      for (const fov of [45, 60, 75, 66]) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
        const radius = new T.Vector3(1, 1, -1).applyMatrix4(camera.projectionMatrixInverse).length();
        for (let z = t.startZ + 0.01; z < t.lipZ; z += 0.2) for (const dx of [-4, 0, 4]) {
          film.explorePrevCam.set(p.x * AMAH, bottom * AMAH, z * AMAH);
          camera.position.copy(film.explorePrevCam).setY(2);
          camera.position.x += dx;
          film.clampCameraAboveGround();
          const eye = camera.position;
          const graze = shell.some(tri => tri.closestPointToPoint(eye, nearest).distanceToSquared(eye) <= radius ** 2);
          assert.ok(!graze, 'roof/wall graze at ' + [fov, z, dx]);
          views++;
        }
      }
      console.log('PASS', meters, views, 'free-explore camera positions clear of the roof and walls');
      const place = ([x, y, z]) => worldMetersToTempleAmos(x * AMAH, y * AMAH, z * AMAH, meters / AMAH);
      let feet = place(steps[0]);
      for (const step of [...steps, ...steps.slice(0, -1).reverse()]) {
        const [x, y, z] = place(step);
        feet = [...ground.step(feet, x - feet[0], z - feet[2])];
        near(Math.hypot(x - feet[0], y - feet[1], z - feet[2]), 0, 'walk to ' + step);
        assert.ok(ground.holds(feet));
        if (step[2] < t.startZ) continue;
        near(ground.stand(x, z, y + ground.eyeHeightAmos)?.[1], y, 'enter Walk from the tunnel');
        film.feet = feet;
        assert.ok(film.isWalkerInTunnel());
        const origin = new T.Vector3(...step).multiplyScalar(AMAH);
        const eye = origin.clone().add(new T.Vector3(0, 1.65, 0));
        near(cast(pool, eye)?.point.y, origin.y, 'stone under feet');
        const roof = cast(pool, eye, new T.Vector3(0, 1, 0));
        assert.ok(roof && roof.point.y > origin.y + 2, 'headroom at ' + step);
        film.eyeHeight = y + ground.eyeHeightAmos + 3;
        film.perspective = 'first_person';
        film.walkView();
        assert.ok(film.position.y < roof.point.y - 0.2 && film.position.y >= eye.y, 'descending eye clearance');
        film.eyeHeight = y + ground.eyeHeightAmos;
        film.perspective = 'overhead';
        film.overheadDist = 8;
        film.overheadPitch = 0.6;
        for (const yaw of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
          film.overheadYaw = yaw;
          film.walkView();
          assert.ok(cast(pool, film.position, new T.Vector3(0, 1, 0)) || film.position.z < t.startZ * AMAH,
            'overhead camera escaped at ' + [meters, step, yaw, film.position.toArray()]);
        }
        assert.equal(film.isCameraInTunnel(eye), true);
        film.explorePrevCam.copy(eye);
        const cam = film.engine.camera.position;
        cam.copy(eye).setY(roof.point.y + 3);
        film.lastClampEra = null;
        film.clampCameraAboveGround();
        assert.ok(cam.y >= origin.y + 1.45 - 1e-5 && cam.y < roof.point.y - 0.15, 'eye under roof');
        const hill = givonGround(step[0], step[2]);
        near(ground.cameraFloor(x, z, hill * AMAH / meters + 3) * meters, hill * AMAH, 'town above stair');
        for (const sign of [-1, 1]) {
          const side = new T.Vector3(sign, 0, 0);
          assert.ok(cast([rock], eye, side), 'missing side wall');
          // Force an orbit beyond either wall. Check the centre and corners
          // of the near plane against the actual splayed interior.
          const camera = film.engine.camera;
          cam.copy(eye).addScaledVector(side, 4);
          film.controls.target.copy(eye).addScaledVector(side, 6);
          film.clampCameraAboveGround();
          assert.ok(cast([rock], cam, side)?.distance >= 0.38, 'free-explore wall margin');
          camera.updateMatrixWorld();
          for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) {
            const ray = new T.Vector3(u, v, -1).unproject(camera).sub(cam);
            const length = ray.length();
            const hit = cast([rock], cam, ray.normalize());
            assert.ok(!hit || hit.distance > length, 'rock clips the near plane at ' + step);
          }
          const [wallX] = place([p.x + sign * givonTunnelHalf(step[2]), step[1], step[2]]);
          assert.ok(ground.blocked(wallX, z, y));
          const hit = ground.step(feet, sign * 9, 0);
          assert.ok(Math.abs(ground.worldX(hit[0]) / AMAH - p.x) < givonTunnelHalf(hit[2] * meters / AMAH));
        }
        assert.ok(ground.rayClearFraction(x, y + 2.8, z, x, y + 15, z) < 1);
      }
      const ledge = place([p.x, bottom, t.lipZ - 1]);
      assert.ok(ground.step(ledge, 0, 10)[2] * meters < t.lipZ * AMAH);
      const water = cast(pool, new T.Vector3(p.x, bottom + 1, t.lipZ + 2).multiplyScalar(AMAH));
      near(water?.point.y, (bottom - 0.18) * AMAH, 'water surface');
      track(water.object.geometry);
      track(water.object.material);
      film.perspective = 'first_person';
      for (const at of [steps[p.spiralSteps - 1], steps[p.steps - 1], steps.at(-1)]) {
        film.feet = place(at);
        for (const [, size] of [...sizes, [standard, { meters }]]) {
          film.setAmahMeters(size.meters);
          const [x, y, z] = film.feet;
          near(ground.worldX(x), at[0] * AMAH, 'switch amah, x');
          near(y * size.meters, at[1] * AMAH, 'switch amah, y');
          near(z * size.meters, at[2] * AMAH, 'switch amah, z');
        }
      }
      console.log('PASS', meters, 'Givon stairs and ledge, headroom, both walls, camera, water and coplanar audit');
    }

    eras.setEra('bayis_sheni');
    const baths = eras.group.getObjectByName('ophel-pilgrim-mikvaos');
    const { resolveStepLayout, routeToStation } = await load('data/playthroughWorldData');
    // In plan, include the same mitres and both 0.9 m curbs as addRoadStrip.
    const { OPHEL_SPUR_PATH, HULDAH_APPROACH, buildJerusalemCity } = await load('builders/jerusalemCity');
    // The viewer initially sets up the modern city. Keep the test offline.
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    const city = buildJerusalemCity(lib);
    delete navigator.onLine;
    world.add(city.group);
    city.setEra('bayis_sheni');
    await city.ready;
    city.group.traverse(o => {
      if (/^mikvaos-(merged|people)$/.test(o.name)) { track(o.geometry); track(o.material); }
    });
    // Include the simpler houses unique to ultra_low and the expanded city.
    const dwellings = [];
    for (const tier of ['ultra_low', 'low', 'high']) {
      city.setQuality(tier);
      world.updateMatrixWorld(true);
      const houses = meshesOf(city.group).filter(o => o.isInstancedMesh && /^(city-herodian-houses|ir-david-houses|sheni-lower-city-houses)/.test(o.name));
      assert.ok(houses.length, 'missing houses at ' + tier);
      for (const house of houses) {
        house.geometry.computeBoundingBox();
        for (let i = 0; i < house.count; i++) {
          const transform = new T.Matrix4();
          house.getMatrixAt(i, transform);
          const box = house.geometry.boundingBox.clone().applyMatrix4(transform.premultiply(house.matrixWorld));
          if (box.min.z > 365 || box.max.z < 245) continue;
          box.min.y = box.max.y = 0;
          dwellings.push(box);
        }
      }
    }
    const { steppedRoad } = await load('engine/steppedRoad');
    const spur = steppedRoad(OPHEL_SPUR_PATH, 7.2, 2.8, 0.42,
      { 3: terrainHeightAt(...HULDAH_APPROACH[0]) + 0.7 }).flatMap(tread => {
      const corner = (end, sign) => {
        const z = sign * (tread.half + 0.9);
        const x = end * tread.len / 2 + z * (end < 0 ? tread.start : tread.end);
        return new T.Vector3(x, 0, z).applyAxisAngle(new T.Vector3(0, 1, 0), tread.yaw)
          .add(new T.Vector3(tread.mx, 0, tread.mz));
      };
      const a = corner(-1, -1), b = corner(-1, 1), c = corner(1, 1), d = corner(1, -1);
      return [new T.Triangle(a, b, c), new T.Triangle(a, c, d)];
    });
    const { TempleAudio } = await load('engine/templeAudio');
    const ctx = { currentTime: 0, state: 'running' }, waterPanner = {};
    const soundAt = new T.Vector3();
    const audio = new TempleAudio({
      enabled: true, ctx, onChange: () => () => {}, setDuck() {}, setReverbPreset() {},
      setPannerPosition(node, x, y, z) { if (node === waterPanner) soundAt.set(x, y, z); },
    });
    const knob = { setTargetAtTime() {} };
    const unused = { frequency: knob, Q: knob, gain: knob };
    audio.graph = new Proxy({ waterPanner, sources: [], nodes: [] }, { get: (o, k) => o[k] ?? unused });
    const c = Math.cos(southYaw), s = Math.sin(southYaw);
    const flights = [2, 3].map(bays => {
      const flight = southernSteps('sheni', bays, terrainHeightAt);
      const [gx, gz] = bays === 2 ? gates.doubleGate : gates.tripleGate;
      return { ...flight, gx, gz };
    });
    // Test the actual batch triangles in each gate's frame, including the
    // foundations and approach stairs. At 48 cm only subsurface treads
    // can share a footprint, below the entire triangle.
    for (const [standard, { meters }] of [...sizes, sizes[0]]) {
      apply(standard, meters);
      city.update(0);
      // The era batcher can move fixed Western Wall stone out of the bath group.
      const bathMaterials = new Set(meshesOf(baths).map(o => o.material));
      checkBathPilgrims(city.group, meshesOf(eras.group).filter(o => bathMaterials.has(o.material)));
      console.log('PASS', meters, '24 bare soles and 12 bench supports seated on dry stone');
      const active = baths.children.filter(o => o.isGroup && o.visible);
      assert.equal(active.length, 1);
      const meshes = meshesOf(active[0]);
      const water = meshes.find(o => o.material.transparent);
      assert.equal(water.geometry.index.count, 5 * 6);
      const waters = meshesOf(baths).filter(o => o.material.transparent && o.userData.sourceId === 'ophel_beis_hamikvaos');
      audio.setAmahScale(meters / AMAH);
      let emitters = 0, samples = 0;
      for (const plane of waters) {
        const { index, attributes } = plane.geometry;
        for (let i = 0; i < index.count; i += 6) {
          const bounds = new T.Box3();
          for (let j = i; j < i + 6; j++) {
            bounds.expandByPoint(new T.Vector3().fromBufferAttribute(attributes.position, index.getX(j)).applyMatrix4(plane.matrixWorld));
          }
          const centre = bounds.getCenter(new T.Vector3());
          ctx.currentTime += 0.1;
          audio.update(centre, { era: 'bayis_sheni', studioActive: true });
          near(soundAt.distanceTo(centre), 0, 'water panner at ' + centre.toArray());
          emitters++;
          if (plane !== water) continue;
          // Cast from below to find the bottom of the actual skirt, stairs
          // and apron, including the narrow strip along the northern edge.
          const up = new T.Vector3(0, 1, 0);
          for (let u = -5; u <= 5; u += 0.5) for (let d = -5.5; d <= 19.5; d += 0.25) {
            const x = centre.x + (u * c + d * s) * meters, z = centre.z + (d * c - u * s) * meters;
            const hit = cast(meshes, new T.Vector3(x, -120, z), up);
            if (!hit) continue;
            for (const coarse of [false, true]) {
              const gap = hit.point.y - drawnTerrainHeightAt(x, z, coarse);
              assert.ok(gap <= 0, 'floating bath ' + [meters, x, z, coarse, gap]);
              samples++;
            }
          }
        }
      }
      assert.equal(emitters, 7);
      assert.ok(samples > 10000, 'expected samples across all five foundations');
      const box = new T.Box3(), point = new T.Vector3();
      for (const { geometry, matrixWorld } of meshes) {
        for (let i = 0; i < geometry.index.count; i += 3) {
          box.makeEmpty();
          for (let j = i; j < i + 3; j++) {
            point.fromBufferAttribute(geometry.attributes.position, geometry.index.getX(j)).applyMatrix4(matrixWorld);
            box.expandByPoint(point.setY(0));
          }
          assert.ok(!spur.some(tri => box.intersectsTriangle(tri)), 'bath overlaps Ophel spur road at ' + point.toArray());
          assert.ok(!dwellings.some(dwelling => box.intersectsBox(dwelling)), 'bath overlaps house at ' + point.toArray());
        }
      }
      console.log('PASS', meters, samples, 'fine/coarse footing samples, houses, spur road and', emitters, 'water panners');
      // Baths are decorative masonry, so the auto-walk collider check alone
      // cannot catch a bath drawn across a pilgrim's path through the plaza.
      for (const [route, k] of [
        ['oleh_regel_pesach', 0], ['oleh_regel_pesach', 1], ['bikkurim_shavuos', 0],
        ['bikkurim_shavuos', 1], ['sukkos_simchas_beis_hashoevah', 0],
      ]) {
        const layout = resolveStepLayout(route, k, 'bayis_sheni');
        let [x, z] = layout.spawnAmos;
        for (const [ex, ez] of routeToStation(layout, x, z)) {
          const count = Math.max(1, Math.ceil(Math.hypot(ex - x, ez - z) / 0.5));
          for (let i = 0; i <= count; i++) for (const dx of [-1, 0, 1]) {
            const origin = new T.Vector3(...templeAmosToWorldMeters(x + dx + (ex - x) * i / count, 80,
              z + (ez - z) * i / count, meters / AMAH));
            assert.ok(!cast(meshes, origin), route + ' crosses a bath at ' + origin.toArray());
          }
          [x, z] = [ex, ez];
        }
      }
      for (const mesh of meshes) {
        track(mesh.geometry);
        const { index, attributes } = mesh.geometry;
        const vertex = new T.Vector3();
        for (const f of flights) {
          for (let i = 0; i < index.count; i += 3) {
            let left = Infinity, right = -Infinity, nearD = Infinity, bottom = Infinity;
            for (let j = 0; j < 3; j++) {
              vertex.fromBufferAttribute(attributes.position, index.getX(i + j)).applyMatrix4(mesh.matrixWorld);
              const [x, y, z] = worldMetersToTempleAmos(...vertex.toArray(), meters / AMAH);
              const u = ((x - f.gx) * c - (z - f.gz) * s) * AMAH;
              const d = ((x - f.gx) * s + (z - f.gz) * c) * AMAH;
              left = Math.min(left, u);
              right = Math.max(right, u);
              nearD = Math.min(nearD, d);
              bottom = Math.min(bottom, y * AMAH);
            }
            if (left > f.width / 2 + f.cheek.wide || right < -f.width / 2 - f.cheek.wide || nearD > f.last) continue;
            assert.ok(meters === AMAH && nearD > f.end && bottom > f.floor(nearD - 1e-4) + 0.01,
              'bath crossing flight ' + [meters, left, right, nearD, bottom, f.floor(nearD)]);
          }
        }
      }
      console.log('PASS', meters, 'five Ophel baths clear of both flights');
    }
    audio.dispose();
    city.dispose();
  } finally {
    eras.dispose();
    house.dispose?.();
    vessels.dispose?.();
    lib.dispose();
    delete globalThis.document;
  }
  assert.ok(tracked.size >= 4);
  assert.equal(disposed.size, tracked.size, 'spring and bath resources released');
  assert.equal(surveyRoot.children.length, 0);
  console.log('PASS', disposed.size, 'resources released');
} finally {
  await vite.close();
}
