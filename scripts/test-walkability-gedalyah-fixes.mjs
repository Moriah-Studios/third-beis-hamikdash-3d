// Run with node scripts/test-walkability-gedalyah-fixes.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createServer } from 'vite';

const vite = await createServer({
  configFile: false, server: { middlewareMode: true, watch: null, ws: false },
  appType: 'custom', optimizeDeps: { noDiscovery: true },
  // Read the actual ownership counter without adding a production test API.
  plugins: [{
    name: 'observe-figure-bank',
    enforce: 'pre',
    transform(code, id) {
      if (id.endsWith('/src/builders/humanFigures.ts')) return code + '\nexport const bankUsers = () => sharedHumanBankUsers;';
    },
  }],
});
const load = name => vite.ssrLoadModule('/src/' + name + '.ts');
try {
  const { WalkGround, sheniMokedTunnelInfo } = await load('cinematic/flythrough');
  const { HERODIAN_AMOS: { tadi: [tx, tz] }, HERODIAN_WALLS_AMOS } = await load('data/herodianMount');
  const { ERA_LAYOUT } = await load('data/eraLayout');
  const { SOREG_LINE, rampY } = await load('data/dimensions');
  const { resolveStepLayout } = await load('data/playthroughWorldData');
  const { DEFAULT_SHITTAH, SHITTAH_PRESETS } = await load('data/shittos');
  const { RAMCHAL_MASTER_DIMS: dims } = await load('specs/ramchalMasterPlan');
  const { PortalVisibilityGraph, CELL_DEVIR, CELL_MATMONIYOS_MOKED } = await load('engine/portalCells');
  const { terrainHeightAt } = await load('engine/scene');
  const { createStoryStage } = await load('builders/storyStage');
  const { getSharedHumanAssetBank, bankUsers } = await load('builders/humanFigures');
  const { buildScaleReference } = await load('builders/scaleReference');
  const near = (a, b, msg = '', eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${msg} expected ${b}, got ${a}`);
  const yaw = HERODIAN_WALLS_AMOS.northYaw + Math.PI;
  const gate = (u, d) => [tx + u * Math.cos(yaw) + d * Math.sin(yaw), tz - u * Math.sin(yaw) + d * Math.cos(yaw)];
  const ramchal = SHITTAH_PRESETS.find(p => p.id === 'ramchal_mishkanei_elyon').options;
  for (const unit of [0.48, 0.576]) {
    const walk = new WalkGround();
    walk.setAmahMeters(unit);
    const world = (x, y, z) => new THREE.Vector3(walk.worldX(x), y * unit, z * unit);
    const graph = new PortalVisibilityGraph({ era: 'bayis_sheni', amahScale: unit / 0.48 });
    function check(name, run) {
      walk.setEra('bayis_sheni');
      walk.setShittah(DEFAULT_SHITTAH);
      try {
        run();
        console.log('PASS', unit, name);
      } catch (e) {
        process.exitCode = 1;
        console.error('FAIL', unit, name, e);
      }
    }
    function move(at, x, z, y) {
      assert.ok(walk.holds(at), 'invalid start ' + at);
      const to = [...walk.step(at, x - at[0], z - at[2])];
      assert.ok(Math.hypot(to[0] - x, to[2] - z) < 0.03 && walk.holds(to),
        `from ${at} toward ${x},${z} stopped at ${to}`);
      if (y !== undefined) near(to[1], y, 'feet at ' + to);
      return to;
    }
    function roundTrip(points, inspect = () => {}) {
      let at = points[0];
      for (const [x, y, z] of [...points.slice(1), ...points.slice(0, -1).reverse()]) {
        at = move(at, x, z, y);
        inspect(...at);
      }
    }
    check('Moked bend, both turns, eight exit treads and north threshold', () => {
      const end = tz + 2;
      // Include the older three-flight approach in each direction.
      roundTrip([[-87.5, 16.05, -70.5], [-87.5, 12.45, -77.7], [-71.7, 2.85, -77.7],
        [-71.7, 2.85, -74.9], [-89.2, -8.55, -74.9], [-89.2, -8.55, -97.8]]);
      const route = [
        [-89.2, -8.55, -97.8], [-89.2, -8.55, -140], [-89.2, -8.55, -247.8],
        [-55, -8.55, -247.8], [tx, -8.55, -247.8], [tx, -8.55, -340], [tx, -8.55, end + 8.5],
        ...Array.from({ length: 8 }, (_, i) => [tx, -8.55 + (i + 1) * 0.65, end + 8 - (i + 0.5) * 0.9]),
        [tx, -3.35, end + 0.05],
      ];
      roundTrip(route, (x, y, z) => {
        const eye = y + walk.eyeHeightAmos;
        near(sheniMokedTunnelInfo(x, z, eye)?.floorAmos, y, 'tunnel camera ' + [x, eye, z]);
        assert.equal(graph.locateCell(world(x, eye, z)), CELL_MATMONIYOS_MOKED);
        assert.ok((walk.cameraFloor(x, z, eye) ?? y) <= y + 0.01);
        assert.equal(sheniMokedTunnelInfo(x, z, 3.5), null);
      });
      move([-89.2, -8.55, -97.8], -89.2, -247.8, -8.55);
      for (const [x, z] of [[-91.2, -140], [-87.2, -140], [-92, -99.8], [-45, -249.8], [-45, -245.8], [tx - 2, -320], [tx + 2, -320]]) {
        assert.ok(walk.blocked(x, z, -8.55), 'tunnel wall ' + [x, z]);
      }
      move([tx, 0.035, end + 10], tx, end, 0.035);
    });
    check('Mikveh treads, bed, dry perimeter and return', () => {
      roundTrip([[-100, -8.55, -97.8], [-101.25, -8.55, -99],
        ...Array.from({ length: 4 }, (_, i) => [-101.75 - i * 0.5, -8.55 - (i + 1) * 0.48, -99]),
        [-104, -10.55, -99], [-105.5, -10.55, -99]],
      (x, y, z) => near(sheniMokedTunnelInfo(x, z, y + walk.eyeHeightAmos)?.floorAmos, y));
      roundTrip([[-100, -8.55, -97.8], [-100, -8.55, -95], [-107.2, -8.55, -95],
        [-107.2, -8.55, -103], [-101, -8.55, -103]]);
      assert.ok(walk.blocked(-106.6, -99, -10.55));
    });
    check('Tadi jambs, rotated stair and cheeks, terrain join', () => {
      for (const u of [-10.5, -7.6, -5.75, -4.9, 4.9, 5.75, 7.6, 10.5]) {
        const [x, z] = gate(u, -8), [a, b] = gate(u, 3);
        const start = [x, walk.floor(x, z, 0), z];
        assert.ok(walk.holds(start));
        assert.ok(walk.blocked(...gate(u, 0), 0.035));
        const to = walk.step(start, a - x, b - z);
        assert.ok(Math.hypot(to[0] - a, to[2] - b) > 2, 'jamb ' + u);
      }
      for (const u of [-8.5, 0, 8.5]) {
        const point = (d, y) => {
          const [x, z] = gate(u, d);
          near(walk.floor(x, z, 0), y, 'tread ' + [u, d]);
          return [x, y, z];
        };
        const treads = Array.from({ length: 11 }, (_, i) => point(7 + 2 * i, -(i + 1) * 13 / 11));
        for (const side of [-1, 1]) for (let i = 0; i < 11; i++) {
          assert.ok(walk.blocked(...gate(side * 10.1, 7 + 2 * i), treads[i][1]), 'cheek ' + [side, i]);
        }
        const [x, z] = gate(u, 42);
        roundTrip([...(u ? [] : [point(-8, 0.035)]), point(3, 0), ...treads,
          point(42, terrainHeightAt(walk.worldX(x), z * unit) / unit)]);
      }
    });
    check('Ramchal walls, Soreg, lanes, gates and switch back', () => {
      walk.setEra('bayis_shlishi');
      for (let cycle = 0; cycle < 2; cycle++) {
        assert.ok(walk.blocked(60, -246, 0));
        walk.setShittah(ramchal);
        const stop = walk.step([60, 0, -154], 0, -22);
        assert.ok(stop[2] > -156 && stop[2] < -155);
        for (const side of [-1, 1]) {
          assert.ok(walk.blocked(60, side * 160, 0));
          assert.ok(walk.blocked(60, side * 174.35, 0.08));
          assert.ok(walk.blocked(side * 8, side * 151, 0));
          roundTrip([[0, 0, side * 110], [0, 0.24, side * 160], [0, 0, side * 179]]);
        }
        for (const [i, sign] of [[0, -1], [1, 1]]) {
          const edge = dims.outer.x[i];
          assert.ok(walk.blocked(edge - sign * 2, 32, 0));
          assert.ok(walk.blocked(edge + sign * 9.85, 32, 0.08));
        }
        const east = dims.outer.x[1];
        roundTrip([[east - 52, 0, 0], [east - 2, 0.24, 0], [east + 15, 0, 0]]);
        roundTrip([[-155, 0.15, -40], [-155, 0.15, 40]]);
        assert.ok(walk.blocked(-125, -126, 0));
        assert.ok(!walk.blocked(-170, -70, 0));
        assert.ok(!walk.blocked(60, -246, 0) && !walk.blocked(60, -230, 0));
        assert.ok(!walk.blocked(8, -225, 0) && !walk.blocked(225, 8, 0));
        // The old wall was at -244. The retained platform itself ends at -250.
        assert.ok(walk.step([60, 0, -240], 0, -15)[2] < -249);
        assert.ok(!walk.blocked(60, -SOREG_LINE.side, 0));
        roundTrip([[0, 4, 47], [0, rampY(30 - 0.1), 30], [0, rampY(18 - 0.1), 18]]);
        walk.setShittah({ masterLayout: 'yechezkel_500' });
        assert.ok(!walk.blocked(60, -160, 0) && walk.blocked(60, -246, 0));
        assert.ok(walk.blocked(60, -SOREG_LINE.side, 0));
        walk.setShittah(DEFAULT_SHITTAH);
      }
    });
    check('West gallery from upper doors, returns, supports and switch back', () => {
      for (let cycle = 0; cycle < 2; cycle++) {
        walk.setShittah({ ezrasNashimGallery: 'four_sides' });
        for (const s of [-1, 1]) {
          roundTrip([[76.5, 18.45, s * 72], [76.5, 18.45, s * 62], [73.5, 18.45, s * 62],
            [73.5, 18.45, s * 22], [33.5, 18.45, s * 22], [33.5, 18.45, s * 18]]);
          assert.ok(walk.blocked(34.85, s * 15.5, 6.04));
          assert.ok(walk.blocked(33.5, s * 14.5, 18.45));
          assert.ok(walk.blocked(35, s * 18, 18.45));
          assert.ok(walk.blocked(50, s * 20.5, 18.45));
          roundTrip([[48, 6.04, s * 17], [48, 6.04, s * 33]]);
          roundTrip([[31, 6.04, s * 18], [38, 6.04, s * 18]]);
        }
        walk.setShittah({ ezrasNashimGallery: 'three_sides' });
        near(walk.floor(33.5, 18, 18.45), 6.04);
        assert.ok(!walk.blocked(34.85, 15.5, 6.04));
        assert.ok(walk.blocked(73.5, 27.5, 18.45));
      }
    });
    check('Closed cloth, Givon gap and portal visibility', () => {
      for (const era of ['mishkan', 'shiloh', 'givon']) {
        walk.setEra(era);
        graph.configure({ era });
        const open = era === 'givon';
        const start = [-117.7, walk.floor(-117.7, 0, 0), 0];
        assert.ok(walk.holds(start));
        assert.equal(walk.blocked(-119, 0, start[1]), !open);
        assert.ok(walk.blocked(-119, 1.5, start[1]));
        if (open) move(start, -120, 0);
        else assert.ok(walk.step(start, -2.3, 0)[0] > -119);
        // Yom Kippur uses the Devir station as the start of the return walk.
        // It must be reachable without admitting a walker through closed cloth.
        const { spawnAmos, autoWalkVia } = resolveStepLayout('yom_kippur_kohen_gadol', 3, era);
        const spawn = walk.stand(...spawnAmos);
        assert.equal(spawn[0] < -119, open);
        move(spawn, ...autoWalkVia[0].slice(0, 2));
        const interior = walk.stand(...spawnAmos, 3.4);
        assert.ok(interior[0] < -119);
        if (!open) assert.ok(walk.step(interior, 5, 0)[0] < -119);
        const portal = graph.getPortals().find(p => p.id === era + '-paroches');
        assert.equal(!!portal, open);
        if (open) for (const corner of portal.polygon) near(Math.abs(corner.z), 1.45 * unit);
        const camera = new THREE.PerspectiveCamera(30, 1, 0.03, 100);
        camera.position.copy(world(-114, 3, 0));
        camera.lookAt(world(-123, 3, 0));
        const sees = options => !!(graph.traversePortals(camera, options).visibleCellMask & (1 << CELL_DEVIR));
        assert.equal(sees(), open, era);
        assert.ok(sees({ cutaway: true }));
      }
    });
    check('Single Paroches hem and one shoulder margin', () => {
      for (const era of ['bayis_sheni', 'bayis_sheni_ezra']) {
        walk.setEra(era);
        const y = ERA_LAYOUT[era].levels.ulam + 0.08;
        walk.setShittah({ sheniParochesCount: 'r_yose_single' });
        for (const z of [0, -6.2, -6.45, -6.47, -6.49, -6.55, -7.6]) {
          assert.equal(walk.blocked(-113.5, z, y), z > -6.48, era + ' ' + z);
          if (z < -6.48) roundTrip([[-112, y, z], [-115, y, z]]);
        }
        assert.ok(walk.blocked(-113.5, 7.6, y));
      }
    });
    check('Gedalyah scenes release all shared bank references', () => {
      assert.equal(bankUsers(), 0);
      const other = getSharedHumanAssetBank();
      let disposals = 0;
      other.clothMat.addEventListener('dispose', () => disposals++);
      const stage = createStoryStage();
      stage.group.scale.setScalar(unit / 0.48);
      try {
        for (let i = 0; i < 3; i++) for (const id of ['gedalyah_pilgrims', 'gedalyah_ember_out']) {
          stage.setScene(id, (x, z, y = 0) => [x, y, z]);
          stage.update(0.1, 0.1);
          assert.ok(stage.group.children.length > 0, id);
          stage.clear();
          assert.equal(bankUsers(), 2, id + ' after clear');
        }
      } finally {
        stage.dispose();
        assert.equal(bankUsers(), 1);
        assert.equal(disposals, 0);
        other.dispose();
      }
      assert.equal(bankUsers(), 0);
      assert.equal(disposals, 1);
    });
    check('Western Stone label drawn in English and pure Hebrew', () => {
      const labels = [];
      const context = new Proxy({
        measureText: text => ({ width: 30 * text.length }),
        fillText: text => labels.push(text),
      }, { get: (target, prop) => target[prop] ?? (() => {}) });
      globalThis.document = { createElement: () => ({ getContext: () => context }) };
      const scale = buildScaleReference(unit === 0.48 ? 'rav_chaim_naeh' : 'chazon_ish');
      try {
        scale.setEra('bayis_sheni');
        scale.setVisible(true);
        for (const lang of ['en', 'he']) {
          scale.setLanguage(lang);
          const stone = labels.find(s => s.includes('13.6'));
          assert.match(stone, /250–300.*550–600/);
          assert.doesNotMatch(stone, /570/);
          assert.match(stone, lang === 'en' ? /radar.*tonnes.*earlier/i : /מכ״ם.*טון.*אומדן קודם/);
          if (lang === 'he') assert.doesNotMatch(stone, /[A-Za-z]/);
          labels.length = 0;
        }
      } finally {
        scale.dispose();
        delete globalThis.document;
      }
    });
  }
} finally {
  await vite.close();
}
