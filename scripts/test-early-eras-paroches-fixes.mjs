// node scripts/test-early-eras-paroches-fixes.mjs
import assert from 'node:assert/strict';
import * as T from 'three';
import { createServer } from 'vite';
import { findCoplanarOverlaps, isDrawn } from './audit-coplanar.mjs';

const vite = await createServer({
  configFile: false, server: { middlewareMode: true, watch: null, ws: false },
  appType: 'custom', optimizeDeps: { noDiscovery: true },
  plugins: [{
    name: 'inspect-coverings',
    transform(code, id) {
      if (id.endsWith('/src/builders/templeEras.ts')) return code + '\nexport { HANGS, Kit };';
    },
  }],
});
const load = name => vite.ssrLoadModule('/src/' + name + '.ts');
const near = (a, b, where = '', eps = 1e-5) => assert.ok(Math.abs(a - b) < eps, where + ' expected ' + b + ', got ' + a);
try {
  const { CinematicFlythrough, WalkGround, sheniMokedTunnelInfo } = await load('cinematic/flythrough');
  const { AMAH } = await load('data/dimensions');
  const { PortalVisibilityGraph, CELL_MATMONIYOS_MOKED } = await load('engine/portalCells');
  const { DEFAULT_SHITTAH, coupledShittah } = await load('data/shittos');
  const { GIVON_POOL: p, GIVON_TUNNEL, GIVON_PATHS, givonStepCenter, givonStairAngle, givonGround } = await load('data/givonGround');
  const { ERA_LAYOUT, RISHON_VEIL_X } = await load('data/eraLayout');
  const second = ['bayis_sheni', 'bayis_sheni_ezra'];
  const routes = ['center_altar_shulchan', 'north_shulchan_wall'];
  const passage = [];
  for (const meters of [0.48, 0.54, 0.576]) {
    const walk = new WalkGround();
    walk.setAmahMeters(meters);
    const scale = AMAH / meters;
    walk.setEra('givon');
    near(p.radius * 2 * AMAH, 11.3);
    near(p.width * AMAH, 1.5);
    near(p.rail * AMAH, 0.5);
    near((p.rim - givonGround(p.x, p.z)) * AMAH, 10.8);
    assert.equal(p.steps, 79);
    const a = givonStairAngle(0.5);
    assert.ok(Math.sin(a) < 0 && Math.cos(a) < 0);
    const path = GIVON_PATHS[0];
    const [sx, sz] = path.at(-1);
    near(Math.atan2(sz - p.z, sx - p.x), a, 'NW stair approach');
    near(Math.hypot(sx - p.x, sz - p.z), p.radius, 'rim', 0.2);
    const start = [sx, p.rim, sz];
    const place = ([x, y, z]) => [walk.amosX(x * AMAH), y * scale, z * scale];
    const steps = Array.from({ length: 79 }, (_, i) => givonStepCenter(i));
    assert.ok(steps.at(-1)[2] > GIVON_TUNNEL.startZ);
    near((p.rim - steps.at(-1)[1]) * AMAH, 24.6);
    const approach = path.slice(-6).map(([x, z]) => place([x, givonGround(x, z), z]));
    let at = approach[0];
    for (const [x, y, z] of approach.slice(1)) {
      at = walk.step(at, x - at[0], z - at[2]);
      near(Math.hypot(x - at[0], y - at[1], z - at[2]), 0, 'around Givon rim');
    }
    for (const next of [...steps, ...steps.slice(0, -1).reverse(), start]) {
      const [x, y, z] = place(next);
      at = walk.step(at, x - at[0], z - at[2]);
      near(Math.hypot(x - at[0], z - at[2]), 0, 'Givon ' + meters + ' at ' + next + ' got ' + at);
      near(at[1], y, 'Givon feet ' + next);
      near(walk.cameraFloor(x, z, y + walk.eyeHeightAmos), y, 'Givon eye');
      assert.ok(walk.holds(at));
    }
    const end = steps.at(-1);
    assert.ok(givonGround(end[0], end[2]) > end[1] + 10, 'the hillside must continue above the passage');
    console.log('PASS', meters, 'Givon 79 treads both ways');
    if (meters === 0.54) continue;
    for (const era of second) {
      walk.setEra(era);
      for (const route of routes) {
        const opts = { ...DEFAULT_SHITTAH, yomKippurHeichalRoute: route };
        assert.equal(coupledShittah(opts).sheniParochesCount, 'r_yose_single');
        walk.setShittah(opts);
        for (const z of [0, 6.2, 6.45, 6.47, 6.49, 6.55, 7.6]) {
          assert.equal(walk.blocked(-113.5, -z, 22.08), z < 6.48, era + ' north ' + z);
          assert.ok(walk.blocked(-113.5, z, 22.08));
          if (z > 6.48) near(walk.step([-112, 22.08, -z], -3, 0)[0], -115);
        }
      }
      const graph = new PortalVisibilityGraph({ era, amahScale: 1 / scale, doubleParoches: false });
      const portal = graph.getPortals().find(edge => edge.id === 'sheni-paroches-single');
      assert.ok(portal.polygon.every(v => v.z < 0));
      walk.setShittah(DEFAULT_SHITTAH);
      for (const sign of [-1, 1]) {
        assert.equal(walk.blocked(-113, sign * 8, 22.08), sign < 0);
        assert.equal(walk.blocked(-114, sign * 8, 22.08), sign > 0);
      }
    }
    walk.setEra('bayis_shlishi');
    for (const z of [-40, 40]) {
      near(walk.floor(-100, z, 0), 0);
      assert.ok(!walk.blocked(-100, z, 0));
      near(walk.floor(-60, z, 10), 10);
    }
    walk.setEra('bayis_rishon');
    for (const rishonDevirDoorposts of ['rashi_chamfered_five', 'ralbag_rectangular']) {
      walk.setShittah({ rishonDevirDoorposts });
      assert.ok(walk.blocked(-114.85, 0, 0.08));
      for (const sign of [-1, 1]) {
        assert.ok(!walk.blocked(-72, sign * 4.2, 0.08) && walk.blocked(-72, sign * 5.5, 0.08));
        assert.ok(!walk.blocked(-113.5, sign * 2, 0.08) && walk.blocked(-113.5, sign * 3.5, 0.08));
      }
    }
    walk.setEra('bayis_sheni');
    const graph = new PortalVisibilityGraph({ era: 'bayis_sheni', amahScale: 1 / scale });
    assert.ok(walk.blocked(-80, -77.6, 16.05), 'wall beyond the well');
    assert.ok(walk.blocked(-85.7, -76.3, 16.05), 'return curb up to the partition');
    let point = [-87.5, 16.05, -71.75];
    for (let i = 0; i <= 119; i++) {
      const z = -71.75 - i * 0.05;
      point = walk.step(point, 0, z - point[2]);
      near(point[2], z, 'Flight 1');
      const eye = point[1] + 1.65 / meters;
      near(sheniMokedTunnelInfo(point[0], z, eye)?.floorAmos, point[1], 'Flight 1 feet', 0.1);
      near(walk.cameraFloor(point[0], z, eye), point[1], 'Flight 1 eye', 0.1);
      if (meters === AMAH) passage.push([...point]);
    }
    const samples = Array.from({ length: 59 }, (_, i) => -87.5 + 0.25 * i);
    for (const x of [...samples, ...samples.reverse()]) {
      point = walk.step(point, x - point[0], 0);
      near(point[0], x);
      assert.ok(walk.holds(point));
      const eye = point[1] + 1.65 / meters;
      const section = sheniMokedTunnelInfo(x, point[2], eye);
      assert.ok(section);
      near(section.floorAmos, point[1], 'Moked walking slope', 0.1);
      assert.equal(graph.locateCell(new T.Vector3(walk.worldX(x), eye * meters, point[2] * meters)), CELL_MATMONIYOS_MOKED);
      near(walk.cameraFloor(x, point[2], eye), point[1], 'Moked eye', 0.1);
      if (meters === AMAH && x < -80) passage.push([...point]);
    }
    // The third flight returns below the first shaft.
    const under = 2.85 - (87.5 - 73) * 11.4 / 15.4;
    near(walk.cameraFloor(-87.5, -74.8, under + 1.65 / meters), under);
    console.log('PASS', meters, 'curtains, doors, Gizrah, Moked eye and cell 8');
  }

  const { buildTempleEras, HANGS, Kit } = await load('builders/templeEras');
  const { buildLentArchitecture } = await load('builders/templeArchitecture');
  const { buildSacredVessels } = await load('builders/sacredVessels');
  const { createMaterialLibrary } = await load('materials/textures');
  const { HERODIAN_AMOS: { ne, se } } = await load('data/herodianMount');
  const mats = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
  const [architecture, vessels] = withCanvas(() => [buildLentArchitecture(mats), buildSacredVessels(mats)]);
  // A one-bone stand-in exercises both the live positions and the far batch.
  const people = new T.Group();
  const body = new T.BoxGeometry(0.3, 1, 0.3).translate(0, 0.5, 0);
  const count = body.attributes.position.count;
  body.setAttribute('skinIndex', new T.Uint16BufferAttribute(new Uint16Array(count * 4), 4));
  body.setAttribute('skinWeight', new T.Float32BufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => +(i % 4 === 0)), 4));
  body.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(count * 4).fill(1), 4));
  body.computeBoundingBox();
  body.computeBoundingSphere();
  for (const sign of [-1, 1]) for (let i = 0; i < 4; i++) {
    const musician = new T.Group();
    musician.name = 'music-' + sign + '-' + i;
    const bone = new T.Bone();
    const skin = new T.SkinnedMesh(body, mats.avneiShish);
    skin.bind(new T.Skeleton([bone]));
    skin.computeBoundingBox();
    skin.computeBoundingSphere();
    musician.add(bone, new T.LOD().addLevel(skin));
    people.add(musician);
  }
  const eras = buildTempleEras(mats, [architecture.group, vessels.group], { persistentGeometryCache: false, kohanimGroup: people });
  const scene = new T.Scene().add(eras.group);
  // Observe individual pieces before the material batches swallow their bounds.
  const add = Kit.prototype.add;
  const pieces = [];
  Kit.prototype.add = function(mat, geo, ...rest) {
    if (['sheni_beis_hamoked', 'moked_mikveh_tunnel', 'eastern_wall_straight_joint', 'paroches', 'kodesh_hakodashim',
      'givon_and_nov_mishkan_stations', 'mishkan_roof_drapery'].includes(this.source) || /rishon-jambs|sheni-yk-route/.test(this.root.name)) {
      geo.computeBoundingBox();
      pieces.push({ source: this.source, name: this.root.name, geo, mat, box: geo.boundingBox.clone() });
    }
    return add.call(this, mat, geo, ...rest);
  };
  const rootFor = era => {
    pieces.length = 0;
    withCanvas(() => {
      eras.applyShittah(DEFAULT_SHITTAH);
      eras.setEra(era);
    });
    scene.updateMatrixWorld(true);
    return eras.group.children.find(c => c.visible);
  };
  function overhead(positions, source, unit) {
    const meshes = pieces.filter(source).map(({ geo }) => new T.Mesh(geo));
    assert.ok(meshes.length);
    for (const [x, y, z] of positions) {
      const ray = new T.Raycaster(new T.Vector3(x, y + 0.01, z), new T.Vector3(0, 1, 0));
      const [hit] = ray.intersectObjects(meshes, false);
      assert.ok(hit && (hit.point.y - y) * unit >= 2, 'low or missing roof at ' + [x, y, z] + ' hit ' + hit?.point.y);
    }
  }
  for (const era of second) {
    const root = rootFor(era);
    const drapes = () => {
      const names = [];
      root.traverse(obj => { if (obj.isLOD && obj.name.startsWith('era-paroches-') && isDrawn(obj) && obj.levels[0].object.children[0].geometry.getAttribute('position').getY(0) < 40) names.push(obj.name); });
      return names.sort();
    };
    assert.deepEqual(drapes(), ['era-paroches-north-open', 'era-paroches-south-open']);
    eras.applyShittah({ ...DEFAULT_SHITTAH, sheniParochesCount: 'r_yose_single' });
    assert.deepEqual(drapes(), ['era-paroches-north-open']);
    for (const route of routes) {
      eras.applyShittah({ ...DEFAULT_SHITTAH, yomKippurHeichalRoute: route });
      assert.deepEqual(drapes(), ['era-paroches-north-open']);
      assert.equal(root.userData.doubleParoches, false);
    }
    const strips = name => pieces.filter(piece => piece.name.startsWith('sheni-yk-route-' + name));
    assert.ok(strips('center').some(({ box }) => box.min.z < -8 && box.max.z > -4));
    assert.ok(strips('center').every(({ box }) => box.max.z < 0));
    assert.ok(strips('north').some(({ box }) => box.min.x < -113 && box.max.x > -75));
    assert.ok(strips('north').every(({ box }) => box.max.z < -8));
    const strip = root.getObjectByName('sheni-ulam-crimson-strip');
    assert.equal(strip.visible, false);
    const relay = root.getObjectByName('sheni-ulam-relay-flag');
    // Keep the view/era/reading logic intact while replacing DOM controls and rendering.
    const film = Object.assign(Object.create(CinematicFlythrough.prototype), {
      engine: { scene, visibility: { setEra() {} }, focusShadow() {} },
      ground: new WalkGround(), feet: [0, 0, 0], keys: new Set(), deterministic: true,
      clearExploreWallClamp() {}, setUndergroundVaultMode() {}, applyFilm() {},
      currentMode: 'cinematic', era: 'bayis_shlishi', serial: 0, crimsonInspectionSerial: -1,
      crimsonReading: DEFAULT_SHITTAH.yomKippurUlamCrimsonStrip,
    });
    film.setShittah(DEFAULT_SHITTAH);
    film.setEra(era);
    eras.update(0);
    assert.ok(!strip.visible && !relay.visible, 'ordinary weekday');
    film.setEra('bayis_shlishi');
    const flags = { ...DEFAULT_SHITTAH, yomKippurUlamCrimsonStrip: 'relay_flags_no_strip' };
    film.setShittah(flags);
    assert.ok(!scene.userData.crimsonStripPlacement);
    film.setEra(era);
    eras.applyShittah(flags);
    eras.update(0);
    assert.ok(relay.visible && !strip.visible, 'deferred drawer selection');
    film.setShittah(DEFAULT_SHITTAH);
    eras.applyShittah(DEFAULT_SHITTAH);
    eras.update(0);
    assert.ok(strip.visible && !relay.visible, 'drawer toggle without camera focus');
    eras.setSequenceActive(true);
    assert.equal(strip.visible, false);
    eras.setSequenceActive(false);
    film.serial++;
    film.update(0);
    eras.update(0);
    assert.equal(strip.visible, false);
    film.setShittah({ yomKippurUlamCrimsonStrip: DEFAULT_SHITTAH.yomKippurUlamCrimsonStrip });
    eras.update(0);
    assert.equal(strip.visible, true);
    film.setEra('bayis_shlishi');
    eras.update(0);
    assert.equal(strip.visible, false);
    if (era === 'bayis_sheni_ezra') {
      for (const [duchanSteps, y] of [['r_eliezer', 15.5], ['tanna_kamma', 17.54], ['r_eliezer', 15.5]]) {
        eras.applyShittah({ ...DEFAULT_SHITTAH, duchanSteps });
        const batch = root.getObjectByName('distant-era-figures-batch');
        near(batch.geometry.boundingBox.min.y / AMAH, y, 'far choir shoes');
        for (const man of people.children) {
          const pos = root.getObjectByName(man.name).position;
          near(pos.x / AMAH, 12.25);
          near(pos.y / AMAH, y);
        }
      }
      assert.ok(root.getObjectByName('ezra-hasmonean-genizah'));
    } else {
      overhead(passage, p => p.source === 'sheni_beis_hamoked' || p.source === 'moked_mikveh_tunnel', AMAH);
      const points = [];
      const dx = ne[0] - se[0], dz = ne[1] - se[1], length = Math.hypot(dx, dz);
      for (const { source, geo } of pieces) if (source === 'eastern_wall_straight_joint') {
        const at = geo.getAttribute('position');
        for (let i = 0; i < at.count; i++) {
          const x = at.getX(i) - se[0], z = at.getZ(i) - se[1];
          points.push([AMAH * (x * dx + z * dz) / length, (z * dx - x * dz) / length]);
        }
      }
      // Both masonry beds are flush across the seam. The return starts 47 metres farther north.
      for (const [along, out] of [[32.2 - 0.22 * AMAH, 0.34], [32.2 + 0.20 * AMAH, 0.34],
        [79.2, 0.34], [79.2 + 24 * AMAH, 0.69]]) {
        assert.ok(points.some(([s, d]) => Math.abs(s - along) < 0.001 && Math.abs(d - out) < 0.001), 'wall alignment at ' + along);
      }
    }
    console.log('PASS', era, 'built curtain, guides, inspection and architecture');
  }
  for (const era of ['bayis_rishon', 'shiloh', 'mishkan']) {
    const root = rootFor(era);
    const poleCopy = root.getObjectByName('copy: permanent Aron badim');
    assert.equal(poleCopy.parent.name, 'copy: Aron HaBris');
    const poles = new T.Box3().setFromObject(poleCopy, true);
    near((poles.max.x - poles.min.x) / AMAH, 10, era + ' badim');
    if (era === 'bayis_rishon') {
      near(poles.max.x / AMAH, RISHON_VEIL_X + 0.1);
      assert.ok(pieces.some(({ source, box: b }) => source === 'kodesh_hakodashim' && b.min.x === -114
        && b.max.x === -113 && b.min.y === 10 && b.max.y === 20), 'one-amah Traksin');
      const doors = root.getObjectByName('copy: Ulam: heichal_doors');
      near(doors.scale.z, 1);
      eras.applyShittah({ ...DEFAULT_SHITTAH, rishonDevirDoorposts: 'ralbag_rectangular' });
      near(doors.scale.z, 1);
      const contact = root.getObjectByName('rishon-veil-contact');
      const free = root.getObjectByName('rishon-veil-free');
      const poleY = poles.getCenter(new T.Vector3()).y / AMAH;
      assert.ok(isDrawn(contact) && !isDrawn(free));
      for (const side of [-1, 1]) {
        const atTip = new T.Vector3(RISHON_VEIL_X + 1, poleY, side * 1.32);
        const ray = new T.Raycaster(atTip, new T.Vector3(-1, 0, 0));
        const hits = name => ray.intersectObjects(pieces.filter(p => p.name.startsWith(name))
          .map(({ geo }) => new T.Mesh(geo)), false);
        near(hits(contact.name)[0]?.point.x, RISHON_VEIL_X + 0.11, 'press at copied pole height', 0.01);
        // Without a pressing pole, the ordinary fold continues across its former height.
        const freeX = hits(free.name)[0].point.x;
        for (const dy of [-0.5, 0.5]) {
          ray.ray.origin.y = poleY + dy;
          near(hits(free.name)[0].point.x, freeX, 'unpressed cloth', 0.01);
        }
      }
      eras.applyShittah({ ...DEFAULT_SHITTAH, evenHashtiyah: 'rambam_west' });
      assert.ok(!isDrawn(contact) && isDrawn(free));
      eras.applyShittah(DEFAULT_SHITTAH);
      assert.ok(isDrawn(contact) && !isDrawn(free));
      assert.ok(pieces.some(({ source, box }) => source === 'paroches' && Math.abs(box.min.x - RISHON_VEIL_X) < 0.3
        && box.min.z <= 0 && box.max.z >= 0 && box.min.y < 0.1));
      const rect = pieces.filter(p => p.name.startsWith('rishon-jambs-rectangular'));
      for (const [x, half] of [[-114.06, 3], [-112.998, 3], [-71, 5]]) {
        const jambs = rect.filter(({ box: b }) => b.min.x < x && b.max.x > x && b.min.y < 1);
        assert.equal(jambs.length, 2);
        for (const { box: b } of jambs) near(Math.min(Math.abs(b.min.z), Math.abs(b.max.z)), half);
      }
      const posts = pieces.filter(p => p.name.startsWith('rishon-jambs-chamfered') && p.box.min.x > -80);
      assert.equal(posts.length, 6);
      assert.equal(posts.filter(p => p.box.min.y < 1 && p.box.max.y >= 19.99).length, 4);
      const { rowsZ, menorahZ } = ERA_LAYOUT.bayis_rishon;
      assert.ok(rowsZ.every(z => Math.abs(z - menorahZ) > 2));
    }
    if (era === 'mishkan') {
      near(HANGS.rashi.woolBack, 1.04);
      for (const name of ['mishkan-linen-rashi', 'mishkan-linen-r-yehudah']) {
        const batch = root.getObjectByName(name).getObjectByName('kersim').levels[0].object.children[0];
        assert.equal(batch.count, 50);
        const positions = Array.from({ length: 50 }, (_, i) => {
          const m = new T.Matrix4();
          batch.getMatrixAt(i, m);
          const pos = new T.Vector3().setFromMatrixPosition(m);
          if (Math.abs(pos.z) > 6) {
            const arch = new T.Vector3(0, -1, 0).transformDirection(m);
            near(arch.z, Math.sign(pos.z), 'outward linen clasp');
          }
          return pos;
        });
        for (const s of [-1, 1]) assert.ok(positions.filter(p => s * p.z > 6 && p.y < 10).length >= 14);
        assert.equal(positions.filter(p => Math.abs(p.z) < 5).length, 18);
      }
      const cut = root.getObjectByName('kersim-cutaway').levels[0].object.children[0];
      assert.equal(cut.count, 50);
      const roll = pieces.find(({ mat, box: b }) => mat.name === 'era-yerios' && b.min.y > 7 && b.max.y < 8.5 && b.min.z > 6);
      assert.ok(roll);
      const tube = new T.Mesh(roll.geo);
      for (let i = 39; i < cut.count; i++) {
        const m = new T.Matrix4();
        cut.getMatrixAt(i, m);
        const arch = new T.Vector3(0, -1, 0).transformDirection(m);
        const origin = new T.Vector3().setFromMatrixPosition(m).addScaledVector(arch, 0.06);
        const [hit] = new T.Raycaster(origin, arch.clone().negate()).intersectObject(tube);
        near(hit?.distance, 0.08, 'rolled clasp on outer surface ' + i, 0.04);
        assert.ok(hit.face.normal.dot(arch) > 0.8, 'rolled clasp faces out');
      }
    }
    console.log('PASS', era, 'built vessels and architecture');
  }
  rootFor('givon');
  overhead(Array.from({ length: p.steps - p.spiralSteps }, (_, i) => givonStepCenter(i + p.spiralSteps)),
    piece => piece.source === 'givon_and_nov_mishkan_stations', AMAH);
  const poolMeshes = pieces.filter(({ source, box }) => source === 'givon_and_nov_mishkan_stations'
    && box.min.x < p.x + p.radius + 2 && box.max.x > p.x - p.radius - 2 && box.max.z > p.z - p.radius - 2)
    .map(({ geo, mat }) => new T.Mesh(geo, mat));
  for (const [x, y, z] of [[p.x, p.rim - p.depth, p.z], ...Array.from({ length: p.steps }, (_, i) => givonStepCenter(i))]) {
    const origin = new T.Vector3(x, z >= GIVON_TUNNEL.startZ ? y + 1 : p.rim + 1, z);
    const [hit] = new T.Raycaster(origin, new T.Vector3(0, -1, 0)).intersectObjects(poolMeshes);
    near(hit?.point.y, y, 'Givon visible floor at ' + [x, z]);
  }
  for (const mesh of poolMeshes) {
    mesh.scale.setScalar(AMAH);
    mesh.updateMatrixWorld();
  }
  assert.equal(findCoplanarOverlaps(poolMeshes).sites.length, 0);
  console.log('PASS Givon shaft, tunnel roof, tread surfaces and coplanar audit');
  Kit.prototype.add = add;
  eras.dispose();
} finally { await vite.close(); }

function withCanvas(run) {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const imageData = Object.getOwnPropertyDescriptor(globalThis, 'ImageData');
  if (!imageData) globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  const pen = new Proxy({}, {
    get: (_, key) => (key === 'getImageData' || key === 'createImageData'
      ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
      : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
    set: () => true,
  });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) } });
  try {
    return run();
  } finally {
    if (!imageData) delete globalThis.ImageData;
    if (had) Object.defineProperty(globalThis, 'document', had);
    else delete globalThis.document;
  }
}
