/**
 * Behavioural checks for Cycle 11 Track 11B-1. They read what is drawn (the triangles, the transforms of the figures and the
 * materials of the real library) and what the walker does. They do not reuse the measures that the builders draw from.
 *
 *   early     The ramps of the Mishkan, Shiloh, Givon and Bayis Rishon are flush across their width, the Karkov is level, the ash
 *             bed has no rim, the second Aron blocks the walker and leaves his way free, and the early trees stand in the hill.
 *   stories   Shmuel sleeps outside the court with his head to the south, Eli sits at the gate outside it, the hurt Kohen of the
 *             race is raised and not seated, no line is drawn on the ramp, and the guards and passers-by of the era touch none of them.
 *   festival  Every woman of every festival, near and far and in every era, is looked at from eight sides: no bare foot or leg,
 *             stockings on holy ground, shoes in the street, and a gown that is not drawn in at the waist.
 *   ophel     The Ophel gate of Bayis Rishon and its road: three lanes both ways, the walker on the drawn paving, room round the
 *             body from 10 cm to 2.5 m, for the three sizes of the amah on the fine and the coarse hill.
 *   trees     The olives and cypresses of Jerusalem on the fine and the coarse hill, in every era.
 *   stone     The luminance of the touched stone, the mapped plaster of the Ophel baths, the wet rock of the Givon spring, and the
 *             certainty levels.
 *
 * Run:
 *   node scripts/test-p1-p7-world-halacha-grounding.mjs               every part, a few at a time
 *   node scripts/test-p1-p7-world-halacha-grounding.mjs --part=ophel  one part
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PARTS = ['early:mishkan', 'early:givon', 'early:shiloh', 'early:bayis_rishon', 'stories', 'festival:0', 'festival:1', 'festival:2', 'ophel', 'trees', 'stone'];
const wanted = process.argv.find((word) => word.startsWith('--part='))?.slice(7);

if (!wanted) {
  // Each part loads the builders for itself, so a few run side by side.
  const started = Date.now();
  const waiting = [...PARTS], failed = [];
  const worker = async () => {
    for (let part = waiting.shift(); part; part = waiting.shift()) {
      const run = spawn(process.execPath, [fileURLToPath(import.meta.url), `--part=${part}`], { stdio: ['ignore', 'pipe', 'pipe'] });
      let said = '';
      run.stdout.on('data', (chunk) => { said += chunk; });
      run.stderr.on('data', (chunk) => { said += chunk; });
      const code = await new Promise((done) => { run.on('close', done); });
      console.log(`\n${part}\n${said.trimEnd()}`);
      if (code !== 0) failed.push(part);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  console.log(failed.length
    ? `\nFAILED: ${failed.join(', ')}`
    : `\nALL PASS: ${PARTS.length} parts in ${((Date.now() - started) / 1000).toFixed(0)} s`);
  process.exit(failed.length ? 1 : 0);
}

const THREE = await import('three');
const { createServer } = await import('vite');
const vite = await createServer({
  // Another checkout can be named, to see that these checks fail where the faults are still there.
  root: process.env.TB_TEST_ROOT ?? fileURLToPath(new URL('..', import.meta.url)),
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error',
});
const pen = new Proxy({}, {
  get: (_, key) => (key === 'getImageData' || key === 'createImageData'
    ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
    : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
  set: () => true,
});
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };
globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
const warn = console.warn;
console.warn = (...words) => { if (!/did not load|aerial Jerusalem failed/.test(String(words[0]))) warn(...words); };

const load = (path) => vite.ssrLoadModule(`/src/${path}.ts`);
let failures = 0;
const check = async (name, look) => {
  try {
    const note = await look();
    console.log(`  PASS  ${name}${note ? ` — ${note}` : ''}`);
  } catch (error) {
    failures++;
    console.log(`  FAIL  ${name}\n        ${String(error?.message ?? error).split('\n').slice(0, 8).join('\n        ')}`);
  }
};
const AMAH = 0.48;
const { AMAH_STANDARDS, SCALE_PIVOT_METERS } = await load('data/units');
const SIZES = Object.entries(AMAH_STANDARDS).map(([id, { meters }]) => [id, meters]);
assert.deepEqual(SIZES.map(([, meters]) => meters).sort(), [0.48, 0.54, 0.576], 'the three sizes of the amah');
/** Puts a group that is drawn at 48 cm to the amah on another size, as the app does. */
const resize = (group, meters) => {
  group.scale.setScalar(meters / AMAH);
  group.position.set(...SCALE_PIVOT_METERS).multiplyScalar(1 - meters / AMAH);
  group.updateMatrixWorld(true);
};

// ---------------------------------------------------------------------------
// What is drawn
// ---------------------------------------------------------------------------

const seen = (object) => { for (let o = object; o; o = o.parent) if (!o.visible) return false; return true; };

/** Calls `take` with the nine world coordinates of every drawn triangle under `root` that comes into `box`. */
function eachTriangle(root, box, take, keep = () => true) {
  const corner = [0, 1, 2].map(() => new THREE.Vector3());
  const placed = new THREE.Matrix4(), bounds = new THREE.Box3();
  root.updateMatrixWorld(true);
  root.traverse((mesh) => {
    if (!mesh.isMesh || !seen(mesh) || !keep(mesh)) return;
    const { index, attributes: { position }, drawRange } = mesh.geometry;
    if (!position) return;
    mesh.geometry.boundingBox ?? mesh.geometry.computeBoundingBox();
    const end = Math.min(index ? index.count : position.count, drawRange.start + drawRange.count);
    for (let copy = 0; copy < (mesh.isInstancedMesh ? mesh.count : 1); copy++) {
      if (mesh.isInstancedMesh) { mesh.getMatrixAt(copy, placed); placed.premultiply(mesh.matrixWorld); } else placed.copy(mesh.matrixWorld);
      if (!bounds.copy(mesh.geometry.boundingBox).applyMatrix4(placed).intersectsBox(box)) continue;
      for (let i = drawRange.start; i + 2 < end; i += 3) {
        for (let k = 0; k < 3; k++) corner[k].fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(placed);
        const [a, b, c] = corner;
        if (Math.max(a.x, b.x, c.x) < box.min.x || Math.min(a.x, b.x, c.x) > box.max.x || Math.max(a.z, b.z, c.z) < box.min.z
          || Math.min(a.z, b.z, c.z) > box.max.z || Math.max(a.y, b.y, c.y) < box.min.y || Math.min(a.y, b.y, c.y) > box.max.y) continue;
        take([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z], mesh);
      }
    }
  });
}

/** The drawn triangles in a box, in cells, for rays that go down or level. */
class Drawn {
  constructor(root, box, { cell = 1, keep } = {}) {
    this.cell = cell;
    this.cells = new Map();
    this.count = 0;
    eachTriangle(root, box, (t, mesh) => {
      t.push(mesh.name || mesh.material.name);
      this.count++;
      const [x0, x1] = [Math.max(box.min.x, Math.min(t[0], t[3], t[6])), Math.min(box.max.x, Math.max(t[0], t[3], t[6]))];
      const [z0, z1] = [Math.max(box.min.z, Math.min(t[2], t[5], t[8])), Math.min(box.max.z, Math.max(t[2], t[5], t[8]))];
      for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) for (let j = Math.floor(z0 / cell); j <= Math.floor(z1 / cell); j++) {
        const key = i * 65536 + j;
        const list = this.cells.get(key);
        if (list) list.push(t); else this.cells.set(key, [t]);
      }
    }, keep);
  }

  at(x, z) { return this.cells.get(Math.floor(x / this.cell) * 65536 + Math.floor(z / this.cell)) ?? []; }

  /** Every drawn surface over and under a place, the highest first, as its height and its name. */
  surfaces(x, z) {
    const found = [];
    for (const [ax, ay, az, bx, by, bz, cx, cy, cz, name] of this.at(x, z)) {
      const area = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(area) < 1e-9) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / area, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / area;
      if (u >= -1e-5 && v >= -1e-5 && u + v <= 1 + 1e-5) found.push([u * ay + v * by + (1 - u - v) * cy, name]);
    }
    return found.sort(([a], [b]) => b - a);
  }

  column(x, z) { return this.surfaces(x, z).map(([y]) => y); }

  /** The highest drawn surface that is not over `below`. No surface at all is a fault of the check, never a pass. */
  top(x, z, below = Infinity) {
    const height = this.column(x, z).find((y) => y <= below);
    assert.ok(height !== undefined, `nothing is drawn under (${x.toFixed(2)}, ${z.toFixed(2)})`);
    return height;
  }

  /** The name of a surface that a level ray meets within `reach`, or undefined. */
  level(x, y, z, dx, dz, reach) {
    const near = new Set([...this.at(x, z), ...this.at(x + dx * reach, z + dz * reach), ...this.at(x + dx * reach / 2, z + dz * reach / 2)]);
    for (const t of near) {
      const hit = rayMeets(t, 0, x, y, z, dx, 0, dz);
      if (hit > 0 && hit <= reach) return t[9];
    }
    return undefined;
  }
}

/** How far along a ray it meets the triangle at `o` of an array of coordinates, or NaN. */
function rayMeets(t, o, x, y, z, dx, dy, dz) {
  const [e1x, e1y, e1z] = [t[o + 3] - t[o], t[o + 4] - t[o + 1], t[o + 5] - t[o + 2]];
  const [e2x, e2y, e2z] = [t[o + 6] - t[o], t[o + 7] - t[o + 1], t[o + 8] - t[o + 2]];
  const [px, py, pz] = [dy * e2z - dz * e2y, dz * e2x - dx * e2z, dx * e2y - dy * e2x];
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-12) return NaN;
  const [sx, sy, sz] = [x - t[o], y - t[o + 1], z - t[o + 2]];
  const u = (sx * px + sy * py + sz * pz) / det;
  if (u < 0 || u > 1) return NaN;
  const [qx, qy, qz] = [sy * e1z - sz * e1y, sz * e1x - sx * e1z, sx * e1y - sy * e1x];
  const v = (dx * qx + dy * qy + dz * qz) / det;
  return v < 0 || u + v > 1 ? NaN : (e2x * qx + e2y * qy + e2z * qz) / det;
}

const box = (x0, x1, y0, y1, z0, z1) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
const spread = (from, to, n) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

/** The trees of an instanced mesh against the ground under them: how many have the foot of the trunk in the air, and how many are under the ground. */
function rooted(mesh, groundAt, { depth = 0.02, skip = () => false } = {}) {
  const { position } = mesh.geometry.attributes;
  mesh.geometry.computeBoundingBox();
  const { min, max } = mesh.geometry.boundingBox;
  const foot = [];
  for (let i = 0; i < position.count; i++) if (position.getY(i) < min.y + depth) foot.push(new THREE.Vector3().fromBufferAttribute(position, i));
  const place = new THREE.Matrix4(), v = new THREE.Vector3();
  const found = { trees: 0, floating: 0, buried: 0, worst: -Infinity };
  for (let k = 0; k < mesh.count; k++) {
    mesh.getMatrixAt(k, place);
    if (skip(place)) continue;
    place.premultiply(mesh.matrixWorld);
    let gap = -Infinity;
    for (const corner of foot) {
      v.copy(corner).applyMatrix4(place);
      gap = Math.max(gap, v.y - groundAt(v.x, v.z));
    }
    v.set(0, max.y, 0).applyMatrix4(place);
    if (v.y < groundAt(v.x, v.z) + 0.5) found.buried++;
    if (gap > 0.05) found.floating++;
    found.worst = Math.max(found.worst, gap);
    found.trees++;
  }
  return found;
}

/** Plain stand-ins, for the parts that look only at shapes. */
function plainMaterials() {
  const paints = new Map();
  return new Proxy({}, {
    get(_, key) {
      if (key === 'linkClone') return () => () => {};
      if (key === 'createLinkedVariant') return () => ({ material: new THREE.MeshStandardMaterial(), dispose() {} });
      if (key === 'syncLinked') return () => {};
      if (typeof key !== 'string' || key === 'then') return undefined;
      if (!paints.has(key)) paints.set(key, new THREE.MeshStandardMaterial({ name: key }));
      return paints.get(key);
    },
  });
}
const realMaterials = async () => (await load('materials/textures'))
  .createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');

/** The other eras. They take some of their vessels from the Third Temple. */
async function templeEras(materials, options = {}) {
  const { buildTempleEras } = await load('builders/templeEras');
  const { buildTempleArchitecture } = await load('builders/templeArchitecture');
  const { buildSacredVessels } = await load('builders/sacredVessels');
  const third = new THREE.Group().add(buildTempleArchitecture(materials).group, buildSacredVessels(materials).group);
  return buildTempleEras(materials, [third], { persistentGeometryCache: false, ...options });
}

async function jerusalemHill() {
  const { buildJerusalemTerrain, inHillClearing } = await load('engine/scene');
  const sky = new Proxy({}, { get: () => ({ value: new THREE.Vector3(0, 1, 0) }) });
  return buildJerusalemTerrain(plainMaterials(), sky, { keepClear: inHillClearing });
}

// ---------------------------------------------------------------------------
// The parts
// ---------------------------------------------------------------------------

const [part, detail] = wanted.split(':');

if (part === 'early') {
  const era = detail;
  const { DEFAULT_SHITTAH } = await load('data/shittahDefaults');
  const { ERA_LAYOUT } = await load('data/eras');
  const { WalkGround } = await load('cinematic/flythrough');
  const materials = await realMaterials();
  const eras = await templeEras(materials);
  eras.setEra(era);
  const [ax, floor, az] = ERA_LAYOUT[era].altar;
  const show = (options = {}) => { eras.applyShittah({ ...DEFAULT_SHITTAH, ...options }); eras.group.updateMatrixWorld(true); };
  /** The drawn altar and its ramp, in amos. */
  const altar = (reach) => {
    const drawn = new Drawn(eras.group, box((ax - 16) * AMAH, (ax + 16) * AMAH, (floor - 1) * AMAH, 14 * AMAH, (az - 16) * AMAH, (az + reach) * AMAH), { cell: 0.5 });
    assert.ok(drawn.count > 100, `only ${drawn.count} triangles are drawn at the altar`);
    return (x, z, below = Infinity) => drawn.top((ax + x) * AMAH, (az + z) * AMAH, below * AMAH) / AMAH;
  };

  /** A ramp: across its whole width it is as high as in its middle, and nothing beside it stands higher. */
  const flush = (at, { from, to, top, uneven }) => {
    const notes = [];
    for (const share of [0.1, 0.5, 0.9]) {
      const z = from + (to - from) * share;
      const middle = at(0, z);
      assert.ok(Math.abs(middle - top * (1 - share)) < 0.03 * top + uneven, `at ${share * 100}% the middle of the ramp is ${middle.toFixed(2)} amos high`);
      const line = spread(-8, 8, 320).map((x) => [x, at(x, z)]);
      const over = line.filter(([, y]) => y > middle + uneven);
      assert.equal(over.length, 0, `at ${share * 100}% of the ramp a surface at x ${over[0]?.[0].toFixed(2)} stands ${((over[0]?.[1] ?? 0) - middle).toFixed(2)} amos over the middle`);
      // The flat width: out from the middle on each side for as long as the height stays.
      const edges = [-1, 1].map((side) => {
        let x = 0;
        while (Math.abs(x) < 8 && Math.abs(at(x + side * 0.05, z) - middle) <= uneven) x += side * 0.05;
        return Math.abs(x);
      });
      assert.ok(edges.every((x) => x > 1.1) && Math.abs(edges[0] - edges[1]) < 0.35, `at ${share * 100}% the ramp is ${edges.map((x) => x.toFixed(2))} amos wide to its two sides`);
      for (const x of [-edges[0] + 0.06, 0, edges[1] - 0.06]) assert.ok(Math.abs(at(x, z) - middle) <= uneven, `the ramp is not level across at ${share * 100}%`);
      notes.push(`${(edges[0] + edges[1]).toFixed(1)}`);
    }
    return `flush over ${notes.join(' / ')} amos at 10 / 50 / 90%`;
  };

  /** A walk without a guide. It returns the place where it ends. */
  const walkGround = (meters, options) => {
    const ground = new WalkGround();
    ground.setEra(era);
    ground.setShittah({ ...DEFAULT_SHITTAH, ...options });
    ground.setAmahMeters(meters);
    return ground;
  };
  const walk = (ground, [x0, z0], [x1, z1]) => {
    let at = [x0, 0, z0];
    at[1] = ground.floor(x0, z0, 2);
    assert.ok(Number.isFinite(at[1]), `no floor at (${x0}, ${z0})`);
    for (let n = 0; n < 4000; n++) {
      const [dx, dz] = [x1 - at[0], z1 - at[2]], far = Math.hypot(dx, dz);
      if (far < 0.05) break;
      const pace = Math.min(0.2, far) / far, next = [...ground.step([...at], dx * pace, dz * pace)];
      if (Math.hypot(next[0] - at[0], next[2] - at[2]) < 0.005) break;
      at = next;
    }
    return at;
  };

  if (era === 'bayis_rishon') {
    await check('the ramp of the altar is flush across its ten amos', () => {
      show();
      const at = altar(48);
      const note = flush(at, { from: 14, to: 44, top: 9, uneven: 0.02 });
      for (const share of [0.1, 0.5, 0.9]) {
        const z = 14 + 30 * share;
        assert.ok(Math.abs(at(-4.95, z) - at(4.95, z)) < 0.01 && Math.abs(at(4.95, z) - at(0, z)) < 0.01, `the ramp is not ten amos wide at ${share * 100}%`);
      }
      return note;
    });
    await check('the ash lies over a level top, with no rim round it', () => {
      const at = altar(16);
      for (const [name, place] of Object.entries({ north: (d) => [3, -d], east: (d) => [d, 3], west: (d) => [-d, 3], south: (d) => [7, d] })) {
        const line = spread(8, 9.95, 39).map((d) => at(...place(d)));
        for (let i = 1; i < line.length; i++) assert.ok(line[i] <= line[i - 1] + 0.005, `on the ${name} the top rises by ${(line[i] - line[i - 1]).toFixed(3)} amos toward its edge`);
        assert.ok(Math.abs(line.at(-1) - 9) < 0.03, `the ${name} edge of the top is ${line.at(-1).toFixed(3)} amos high`);
      }
    });
  } else {
    const kinds = ['mishkan', 'givon', 'shiloh'].includes(era) ? [['r_yehudah_3', 3, 9, 1.72], ['r_yose_10', 9, 18, null]] : [['r_yehudah_3', 3, 9, 1.72]];
    for (const [mishkanAltarHeight, top, run] of kinds) {
      await check(`the ramp is flush across its width (${mishkanAltarHeight})`, () => {
        show({ mishkanAltarHeight });
        return flush(altar(2.5 + run + 2), { from: 2.5, to: 2.5 + run, top, uneven: era === 'mishkan' || era === 'givon' ? 0.12 : 0.02 });
      });
      await check(`the Karkov is level across its width (${mishkanAltarHeight})`, () => {
        show({ mishkanAltarHeight });
        const at = altar(4);
        // The ledge that goes round the altar, read on the three sides that have no ramp.
        const sides = { north: (d, s) => [s, -d], east: (d, s) => [d, s], west: (d, s) => [-d, s] };
        const heights = [];
        for (const [name, place] of Object.entries(sides)) for (const along of [-1.1, 0.3, 1.2]) {
          const ledge = spread(2.62, 3.38, 38).map((d) => at(...place(d, along), top));
          const rise = Math.max(...ledge) - Math.min(...ledge);
          assert.ok(rise < 0.01, `on the ${name} the ledge has a rim of ${rise.toFixed(3)} amos`);
          heights.push(ledge[0]);
        }
        assert.ok(Math.max(...heights) - Math.min(...heights) < 0.01 && heights[0] > 1 && heights[0] < top, `the ledge is at ${heights.map((y) => y.toFixed(2))}`);
        return `${heights[0].toFixed(2)} amos up`;
      });
    }
  }

  if (era === 'mishkan') {
    await check('the second Aron is of plain wood, without gold', () => {
      show({ mishkanTwoAronos: 'two_aronos' });
      const shown = new Map(), hidden = new Set();
      eras.group.traverse((mesh) => { if (mesh.isMesh && seen(mesh)) shown.set(mesh, 1); });
      show({ mishkanTwoAronos: 'single_aron' });
      eras.group.traverse((mesh) => { if (mesh.isMesh && !seen(mesh) && shown.has(mesh)) hidden.add(mesh); });
      assert.ok(hidden.size > 0, 'the option draws nothing');
      const timber = [...hidden].filter((mesh) => mesh.material.map === materials.lebanonCedar.map);
      // Wood has a map that says it is no metal. Whatever is metal without one is gold, silver or bronze.
      const metals = ['pureGold', 'goldCheruvimRelief', 'corinthianBronze', 'silverVessel'].map((name) => materials[name].map);
      const metal = [...hidden].filter(({ material }) => metals.includes(material.map) || (material.metalness > 0.3 && !material.metalnessMap));
      assert.equal(metal.length, 0, `metal on it: ${metal.map((mesh) => mesh.material.name)}`);
      assert.ok(timber.length > 0, 'no wood is drawn');
      return `${hidden.size} meshes`;
    });
    await check('the second Aron stops the walker from each side, and he can go round it, at three sizes of the amah', () => {
      show({ mishkanTwoAronos: 'two_aronos' });
      // Where it is drawn, from the meshes that the option adds.
      const added = new THREE.Box3();
      const before = new Set();
      show({ mishkanTwoAronos: 'single_aron' });
      eras.group.traverse((mesh) => { if (mesh.isMesh && seen(mesh)) before.add(mesh); });
      show({ mishkanTwoAronos: 'two_aronos' });
      eras.group.traverse((mesh) => { if (mesh.isMesh && seen(mesh) && !before.has(mesh)) added.expandByObject(mesh); });
      const [x0, x1, z0, z1] = [added.min.x, added.max.x, added.min.z, added.max.z].map((v) => v / AMAH);
      const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
      const chest = new Drawn(eras.group, added.clone().expandByScalar(0.5), { cell: 0.25, keep: (mesh) => !before.has(mesh) });
      assert.ok(chest.count > 50);
      assert.ok(x1 - x0 > 2 && x1 - x0 < 8 && z1 - z0 > 1 && z1 - z0 < 4, `it is drawn from (${x0.toFixed(1)}, ${z0.toFixed(1)}) to (${x1.toFixed(1)}, ${z1.toFixed(1)})`);
      for (const [size, meters] of SIZES) {
        const [open, shut] = [walkGround(meters, { mishkanTwoAronos: 'single_aron' }), walkGround(meters, { mishkanTwoAronos: 'two_aronos' })];
        for (const [name, from, to] of [
          ['east', [x1 + 2, cz], [x0 - 2, cz]], ['west', [x0 - 2, cz], [x1 + 2, cz]], ['south', [cx, z1 + 2], [cx, z0 - 2]], ['north', [cx, z0 - 2], [cx, z1 + 2]],
        ]) {
          const free = walk(open, from, to), stopped = walk(shut, from, to);
          assert.ok(Math.hypot(free[0] - to[0], free[2] - to[1]) < 0.3, `${size}: without it the way from the ${name} is shut at (${free[0].toFixed(1)}, ${free[2].toFixed(1)})`);
          assert.ok(Math.hypot(stopped[0] - to[0], stopped[2] - to[1]) > 2, `${size}: the walker goes through it from the ${name}`);
          // He may stand between the poles. Nothing of it is in his body.
          for (let k = 0; k < 8; k++) for (const up of [0.2, 0.45, 0.8, 1.2, 1.6]) {
            const hit = chest.level(stopped[0] * AMAH, (stopped[1] + up) * AMAH, stopped[2] * AMAH, Math.sin(k * Math.PI / 4), Math.cos(k * Math.PI / 4), 0.3 * AMAH);
            assert.ok(!hit, `${size}: the walker from the ${name} stands in “${hit}” at (${stopped[0].toFixed(1)}, ${stopped[2].toFixed(1)})`);
          }
        }
        // Along each long side and across each end.
        for (const [name, from, to] of [
          ['along its south', [x1 + 2, z1 + 0.7], [x0 - 2, z1 + 0.7]], ['along its north', [x0 - 2, z0 - 0.7], [x1 + 2, z0 - 0.7]],
          ['past its east end', [x1 + 0.7, z1 + 2], [x1 + 0.7, z0 - 2]], ['past its west end', [x0 - 0.7, z0 - 2], [x0 - 0.7, z1 + 2]],
        ]) {
          const end = walk(shut, from, to);
          assert.ok(Math.hypot(end[0] - to[0], end[2] - to[1]) < 0.3, `${size}: the way ${name} is shut at (${end[0].toFixed(1)}, ${end[2].toFixed(1)})`);
        }
      }
    });
  }

  if (era === 'shiloh' || era === 'givon') {
    await check('every olive of the hill stands in the drawn ground, at three sizes of the amah', () => {
      const notes = [];
      for (const [size, meters] of SIZES) {
        show({ amahStandard: size });
        const ground = new Drawn(eras.group, box(-1e4, 1e4, -1e4, 1e4, -1e4, 1e4), { cell: 6, keep: (mesh) => !mesh.isInstancedMesh && /hill|terraces/i.test(mesh.name) });
        const trunks = [];
        eras.group.traverse((mesh) => {
          if (!mesh.isInstancedMesh || !/olive trees/.test(mesh.name)) return;
          mesh.geometry.computeBoundingBox();
          // The trunks go under the ground. The crowns, a mesh of their own, do not.
          if (mesh.count && mesh.geometry.boundingBox.min.y < 0.05) trunks.push(mesh);
        });
        let trees = 0;
        for (const mesh of trunks) {
          const found = rooted(mesh, (x, z) => ground.top(x, z));
          assert.equal(found.floating, 0, `${size}: ${found.floating} of ${found.trees} trunks are in the air, the worst by ${found.worst.toFixed(2)} m`);
          assert.equal(found.buried, 0, `${size}: ${found.buried} trees are under the ground`);
          trees += found.trees;
        }
        assert.ok(trees >= 500, `only ${trees} trees`);
        notes.push(`${meters} m: ${trees}`);
      }
      return notes.join(', ');
    });
  }
}

if (part === 'stories') {
  const { WalkGround } = await load('cinematic/flythrough');
  const { createStoryStage } = await load('builders/storyStage');
  const { kedushahZoneAt } = await load('data/kedushahZones');
  const { ERA_LAYOUT, SHILOH_ELI_SEAT } = await load('data/eras');
  const stage = createStoryStage();
  const play = (era, scene, time) => {
    const ground = new WalkGround();
    ground.setEra(era);
    stage.setScene(scene, (x, z, y) => ground.stand(x, z, y) ?? [x, 0, z]);
    for (let k = 0; k <= 30; k++) stage.update((time * k) / 30, (time * k) / 30);
    stage.group.updateMatrixWorld(true);
    const actors = [];
    stage.group.traverse((o) => { if (o.userData.storyActor && seen(o)) actors.push(o); });
    assert.ok(actors.length > 0, `${scene} has no actors`);
    return actors;
  };
  /** Where the parts of a figure are, in amos: the joints of its frame, and the drawn corners that move with its trunk and its shins. */
  const bodyOf = (root) => {
    let skeleton;
    const drawn = [], skin = [], turn = new THREE.Matrix4();
    root.traverse((mesh) => {
      if (!mesh.isSkinnedMesh || !seen(mesh)) return;
      skeleton ??= mesh.skeleton;
      const { position, normal, skinIndex, skinWeight, aSurf } = mesh.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        const heavy = skinWeight.getY(i) > skinWeight.getX(i) ? skinIndex.getY(i) : skinIndex.getX(i);
        const at = mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld).divideScalar(AMAH);
        drawn.push([at, heavy]);
        turn.multiplyMatrices(mesh.skeleton.bones[heavy].matrixWorld, mesh.skeleton.boneInverses[heavy]).multiply(mesh.bindMatrix);
        skin.push({ at, bone: heavy, bare: Math.abs((aSurf?.getX(i) ?? 0) - 0.6) < 0.05, out: new THREE.Vector3().fromBufferAttribute(normal, i).transformDirection(turn) });
      }
    });
    assert.ok(skeleton && drawn.length > 200, 'the figure is not drawn');
    const joint = (i, y = 0) => skeleton.bones[i].localToWorld(new THREE.Vector3(0, y, 0)).divideScalar(AMAH);
    // The order of the frame: root, trunk, head, left arm and forearm, right arm and forearm, left and right thigh, left and right shin.
    return {
      trunk: joint(1), head: joint(2), shoulders: [joint(3), joint(5)], wrists: [joint(4, -0.24), joint(6, -0.24)],
      hips: [joint(7), joint(8)], knees: [joint(9), joint(10)], shins: [9, 10].map((bone) => drawn.filter(([, b]) => b === bone).map(([at]) => at)),
      // Each corner with the way that its surface faces, the bare hands, and a place as the trunk sees it.
      skin, hands: [4, 6].map((bone) => skin.filter((corner) => corner.bone === bone && corner.bare)),
      inTrunk: (at) => skeleton.bones[1].worldToLocal(at.clone().multiplyScalar(AMAH)).divideScalar(AMAH),
      corners: drawn.map(([at]) => at), low: Math.min(...drawn.map(([at]) => at.y)), high: Math.max(...drawn.map(([at]) => at.y)),
    };
  };
  /** A man who stands is some 3.6 amos high and his hips are at half of it. Who sits is lower from the crown to the soles, and his lap is in front. */
  const postureOf = ({ low, high, head, trunk, corners }) => {
    if (high - low < 1.5) return 'lies';
    const lap = corners.filter((at) => at.y > low + 0.8 && at.y < low + 1.4).map((at) => Math.hypot(at.x - trunk.x, at.z - trunk.z));
    return trunk.y - low < 0.42 * (head.y - low) + 0.1 && Math.max(...lap) > 1 ? 'sits' : 'stands';
  };
  const ofRole = (actors, role) => {
    const found = actors.filter((o) => o.userData.storyActor.role === role);
    assert.ok(found.length > 0, `no ${role} among ${actors.map((o) => o.userData.storyActor.role)}`);
    return found;
  };
  const court = ERA_LAYOUT.shiloh.courtyard;
  const levelAt = ({ x, y, z }) => kedushahZoneAt('shiloh', x, z, undefined, y).level;

  /** Eli, found by the name that is shown over him: he is the figure under it, seen from above. */
  const above = new THREE.OrthographicCamera(-40, 40, 40, -40, 0.1, 200);
  above.position.set(-30 * AMAH, 60, 0);
  above.up.set(0, 0, -1);
  above.lookAt(-30 * AMAH, 0, 0);
  above.updateMatrixWorld(true);
  const eliOf = (actors) => {
    const names = stage.getProjectedLabels(above, 2000, 2000).filter(({ text }) => text.en.startsWith('Eli'));
    assert.equal(names.length, 1, `${names.length} people are named Eli`);
    const at = new THREE.Vector3();
    const off = (actor) => { actor.getWorldPosition(at).project(above); return Math.hypot((at.x + 1) * 1000 - names[0].x, (1 - at.y) * 1000 - names[0].y); };
    const eli = actors.toSorted((a, b) => off(a) - off(b))[0];
    assert.ok(off(eli) < 8, `nobody stands under the name of Eli: the nearest is ${off(eli).toFixed(0)} points away`);
    return eli;
  };
  /** What is drawn of a garment or a head: its colours, whatever object holds them. */
  const cut = ({ attributes: { color } }) => `${color.count}:${color.array.reduce((sum, value, i) => (sum + Math.round(value * 1000) * (i % 97 + 1)) % 1e9, 0)}`;
  const { getSharedHumanAssetBank } = await load('builders/humanFigures');
  const priestly = new Set();
  for (const dress of ['kohen', 'kohen_gadol_zahav', 'kohen_gadol_lavan', 'levi']) for (const elder of [false, true]) for (const beard of ['dark', 'brown', 'grey']) for (const seated of [false, true]) {
    const set = getSharedHumanAssetBank().getDressSet(dress, elder, beard, seated);
    for (const geometry of [set.clothGeo, set.goldGeo]) if (geometry) priestly.add(cut(geometry));
  }

  await check('outside the court Eli wears no garment of the service: no Choshen, Ephod, Me\'il, Tzitz or sash', () => {
    const looked = [];
    for (const scene of ['chanah_doorpost', 'chanah_blessing', 'chanah_shmuel', 'shmuel_three_calls', 'shiloh_eli_waits', 'shiloh_runner_news']) for (const time of [1, 9]) {
      const eli = eliOf(play('shiloh', scene, time)), { trunk } = bodyOf(eli);
      assert.ok(levelAt(trunk) <= 3 && trunk.x > court.x1, `${scene}: he is on level ${levelAt(trunk)}`);
      assert.ok(!/kohen/.test(eli.userData.storyActor.role), `${scene}: he is cast as ${eli.userData.storyActor.role}`);
      let worn = 0;
      eli.traverse((mesh) => {
        if (!mesh.isSkinnedMesh) return;
        worn++;
        assert.ok(!priestly.has(cut(mesh.geometry)), `${scene}: he wears a garment of the Kohanim`);
        assert.ok(!(mesh.material.metalness > 0.3), `${scene}: he wears gold`);
      });
      assert.ok(worn >= 2, `${scene}: ${worn} parts of him are drawn`);
      if (time === 1) looked.push(scene);
    }
    return looked.join(', ');
  });

  /** The bulls: whatever else in the scene is as long as they are, and as high. */
  const bullsOf = () => {
    const found = [];
    stage.group.traverse((o) => {
      if (!o.isGroup || !seen(o) || o === stage.group) return;
      for (let up = o; up; up = up.parent) if (up.userData.storyActor) return;
      const box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3()).divideScalar(AMAH), long = Math.max(size.x, size.z);
      if (size.y > 2 && size.y < 4.5 && long > 3 && long < 6) found.push(box);
    });
    return found;
  };
  await check('in `chanah_shmuel` the family brings the boy and three bulls to Eli at the gate, outside the court', () => {
    const actors = play('shiloh', 'chanah_shmuel', 4), eli = bodyOf(eliOf(actors)).trunk;
    assert.equal(actors.length, 4, `${actors.length} people`);
    assert.ok(Math.hypot(eli.x - SHILOH_ELI_SEAT.x, eli.z - SHILOH_ELI_SEAT.z) < 4, `Eli is at (${eli.x.toFixed(1)}, ${eli.z.toFixed(1)}), away from his seat`);
    const east = [];
    for (const actor of actors) for (const at of bodyOf(actor).corners) {
      assert.ok(levelAt(at) <= 3 && at.x > court.x1, `${actor.userData.storyActor.role} is on level ${levelAt(at)} at (${at.x.toFixed(1)}, ${at.z.toFixed(1)})`);
      east.push(at.x);
    }
    const bulls = bullsOf();
    assert.equal(bulls.length, 3, `${bulls.length} bulls`);
    for (const { min, max } of bulls) for (const x of [min.x, max.x]) for (const z of [min.z, max.z]) assert.ok(levelAt({ x: x / AMAH, y: 0, z: z / AMAH }) <= 3 && x / AMAH > court.x1 + 1, 'a bull stands in the court or its wall');
    return `Eli at (${eli.x.toFixed(1)}, ${eli.z.toFixed(1)}), all of them from x ${Math.min(...east).toFixed(1)} to ${Math.max(...east).toFixed(1)}, level 3`;
  });

  await check('in `shmuel_lamp` the boy lies outside the court, with his head to the south and his feet to the north', () => {
    const lying = play('shiloh', 'shmuel_lamp', 4).map(bodyOf).filter((body) => postureOf(body) === 'lies');
    assert.equal(lying.length, 1, `${lying.length} figures lie down`);
    const [{ head, shins, corners, low, high }] = lying;
    const soles = shins.flat().reduce((far, at) => (at.distanceTo(head) > far.distanceTo(head) ? at : far));
    const [east, south] = [head.x - soles.x, head.z - soles.z];
    assert.ok(south > 1.5, `from his soles to his head he lies ${east.toFixed(2)} amos east and ${south.toFixed(2)} south`);
    assert.ok(Math.abs(east) < 0.25 * south, `he lies askew: ${east.toFixed(2)} amos east to ${south.toFixed(2)} south`);
    for (const at of corners) {
      assert.equal(levelAt(at), 3, `he lies on level ${levelAt(at)} at (${at.x.toFixed(1)}, ${at.z.toFixed(1)})`);
      assert.ok(at.x > court.x1 + 1, 'he lies in the wall or the court');
    }
    assert.ok(low > 0 && high < 1.5, `he is ${low.toFixed(2)} to ${high.toFixed(2)} amos over the ground`);
    return `head at (${head.x.toFixed(1)}, ${head.z.toFixed(1)}), soles at (${soles.x.toFixed(1)}, ${soles.z.toFixed(1)}), level 3`;
  });

  for (const [scene, time] of [['chanah_doorpost', 3], ['shmuel_three_calls', 5], ['shiloh_eli_waits', 5], ['shiloh_runner_news', 3]]) {
    await check(`in \`${scene}\` Eli sits, outside the court`, () => {
      const eli = bodyOf(eliOf(play('shiloh', scene, time))), { trunk, corners } = eli;
      assert.equal(postureOf(eli), 'sits');
      for (const at of corners) {
        assert.ok(levelAt(at) <= 3, `he sits on level ${levelAt(at)} at (${at.x.toFixed(1)}, ${at.z.toFixed(1)})`);
        assert.ok(at.x > court.x1, 'he sits in the court');
      }
      return `at (${trunk.x.toFixed(1)}, ${trunk.z.toFixed(1)}), level ${levelAt(trunk)}`;
    });
  }

  await check('in `shmuel_three_calls` Eli keeps his eyes on the boy, on the way and when he has come', () => {
    const notes = [];
    for (const time of [1.3, 2.4, 4, 8, 11]) {
      const actors = play('shiloh', 'shmuel_three_calls', time);
      let skull;
      eliOf(actors).traverse((mesh) => { if (mesh.isSkinnedMesh) skull ??= mesh.skeleton.bones[2]; });
      const from = skull.localToWorld(new THREE.Vector3()), looks = skull.localToWorld(new THREE.Vector3(0, 0, 1)).sub(from).setY(0);
      const boy = bodyOf(ofRole(actors, 'child_shmuel')[0]).head.multiplyScalar(AMAH).sub(from).setY(0);
      const off = THREE.MathUtils.radToDeg(looks.angleTo(boy));
      assert.ok(off < 12, `${time} s: he looks ${off.toFixed(0)} degrees past the boy`);
      notes.push(off.toFixed(0));
    }
    return `${notes.join(', ')} degrees off`;
  });

  await check('nobody sits or lies in the court of Shiloh in the scenes of Chanah and Shmuel', () => {
    const count = { stands: 0, sits: 0, lies: 0 };
    for (const scene of ['chanah_doorpost', 'chanah_blessing', 'chanah_shmuel', 'shmuel_lamp', 'shmuel_three_calls', 'shmuel_hineni']) for (const time of [1, 6]) for (const actor of play('shiloh', scene, time)) {
      const body = bodyOf(actor), posture = postureOf(body);
      count[posture]++;
      if (posture !== 'stands') assert.ok(levelAt(body.trunk) <= 3, `${scene}: ${actor.userData.storyActor.role} ${posture} on level ${levelAt(body.trunk)}`);
    }
    assert.ok(count.stands && count.sits && count.lies, JSON.stringify(count));
    return `${count.stands} stand, ${count.sits} sit, ${count.lies} lie`;
  });

  // The era keeps people of its own at the gate: guards with torches, the camp fire, and those who come and go. They are read from what is drawn, over ten minutes.
  const { buildHarHabayisLife } = await load('builders/harHabayisLife');
  const { avodahAnchorsFor, buildDailyAvodahCast } = await load('builders/livingAvodah');
  const materials = await realMaterials();
  const life = buildHarHabayisLife(materials);
  life.setEra('shiloh');
  life.setVisible(true);
  /** Everyone near the gate at one time of day, in amos: the middle of each robe and the head of each torch. */
  const nearTheGate = (hour, slots) => {
    const places = new Map();
    const keep = (at) => {
      at.divideScalar(AMAH);
      if (at.x > court.x1 && at.x < -8 && Math.abs(at.z) < 27) places.set(`${at.x.toFixed(1)},${at.z.toFixed(1)}`, at.clone());
    };
    const one = new THREE.Matrix4(), at = new THREE.Vector3();
    life.setTimeOfDay(hour);
    for (const holy of [false, true]) {
      life.setHolyDay(holy);
      for (let t = 0; t < 600; t++) {
        life.update(t);
        life.group.updateMatrixWorld(true);
        life.group.traverse((mesh) => {
          if (!mesh.isInstancedMesh || !/: (robe|torchHead)$/.test(mesh.name)) return;
          for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, one); keep(at.setFromMatrixPosition(one).applyMatrix4(mesh.matrixWorld)); }
        });
      }
      for (const slot of slots) for (const beforeDawn of [false, true]) {
        const cast = buildDailyAvodahCast(slot, avodahAnchorsFor('shiloh'), materials, holy, beforeDawn);
        for (let t = 0; t < 120; t++) { cast.update(t); cast.group.updateMatrixWorld(true); for (const { mover } of cast.actors) keep(mover.getWorldPosition(at)); }
        cast.dispose?.();
      }
    }
    return [...places.values()];
  };
  const NIGHT = ['daily_evening_neilah', 'daily_evening_lamps', 'daily_night_watch', 'daily_terumas_hadeshen'];
  for (const [name, hour, slots, scenes, props] of [
    ['Shmuel, his bed or Eli at night', 'twilight', NIGHT, ['shmuel_lamp', 'shmuel_three_calls', 'shmuel_hineni'], 1],
    ['Chanah or Eli by day', 'midday', [], ['chanah_doorpost', 'chanah_blessing'], 0],
    // In a story the cast of the daily service is not drawn, only the watch and the pilgrims.
    ['the family that brings Shmuel, or the bulls', 'twilight', [], ['chanah_shmuel'], 0],
  ]) await check(`no guard and no passer-by of the era touches ${name}`, () => {
    const crowd = nearTheGate(hour, slots);
    assert.ok(crowd.filter(({ x, z }) => Math.hypot(x + 34, Math.abs(z) - 9.4) < 1.5).length >= 2, 'the two guards of the gate were not found');
    const notes = [];
    for (const scene of scenes) {
      let nearest = Infinity, beds = 0;
      const clear = (who, corners, reach) => {
        for (const one of crowd) for (const corner of corners) {
          const gap = Math.hypot(corner.x - one.x, corner.z - one.z);
          nearest = Math.min(nearest, gap);
          assert.ok(gap > reach, `${scene}: ${who} is ${gap.toFixed(2)} amos from the middle of someone at (${one.x.toFixed(1)}, ${one.z.toFixed(1)})`);
        }
      };
      for (const time of [0.5, 1.5, 2.5, 3.5, 6]) {
        for (const actor of play('shiloh', scene, time)) clear(actor.userData.storyActor.role, bodyOf(actor).corners, 1);
      }
      stage.group.traverse((o) => {
        if (o.name !== 'Bound reed mat' || !seen(o)) return;
        beds++;
        const box = new THREE.Box3().setFromObject(o), corners = [];
        for (let i = 0; i <= 4; i++) for (let k = 0; k <= 4; k++) corners.push(new THREE.Vector3(THREE.MathUtils.lerp(box.min.x, box.max.x, i / 4), 0, THREE.MathUtils.lerp(box.min.z, box.max.z, k / 4)).divideScalar(AMAH));
        clear('the bed', corners, 1.5);
      });
      assert.equal(beds, props, `${scene} has ${beds} beds`);
      if (scene === 'chanah_shmuel') for (const { min, max } of bullsOf()) {
        for (const { x, z } of crowd) {
          const gap = Math.hypot(Math.max(min.x / AMAH - x, 0, x - max.x / AMAH), Math.max(min.z / AMAH - z, 0, z - max.z / AMAH));
          assert.ok(gap > 0.7, `a bull is ${gap.toFixed(2)} amos from the middle of someone at (${x.toFixed(1)}, ${z.toFixed(1)})`);
        }
      }
      notes.push(`${scene} ${nearest.toFixed(1)}`);
    }
    return `${crowd.length} places of people, nearest in amos: ${notes.join(', ')}`;
  });
  life.dispose();

  await check('in `payis_ramp_slip` the hurt Kohen is held up on one leg and does not sit', () => {
    const notes = [], touches = [], soles = [];
    const ground = new WalkGround();
    ground.setEra('bayis_sheni');
    /** How deep the corners of a hand lie under the nearest surface of a body, and how far off they are on average, in amos. */
    const into = (hand, body) => {
      let deep = 0, far = 0;
      for (const { at } of hand) {
        let near, best = Infinity;
        for (const corner of body) { const d = corner.at.distanceToSquared(at); if (d < best) { best = d; near = corner; } }
        const over = at.clone().sub(near.at).dot(near.out);
        deep = Math.max(deep, -over);
        if (over > 0) far += Math.sqrt(best) / hand.length;
      }
      return { deep, far };
    };
    for (const time of [0.05, 0.5, 1, 2, 3, 4, 6, 9]) {
      const together = play('bayis_sheni', 'payis_ramp_slip', time).map(bodyOf).filter(({ trunk }) => Math.abs(trunk.x + 13) < 2.5 && Math.abs(trunk.z - 30) < 2.5);
      assert.equal(together.length, 3, `${together.length} figures are together on the ramp`);
      // The hurt one is between the two others.
      const [one, hurt, two] = together.sort((a, b) => a.trunk.x - b.trunk.x);
      const over = ({ x, y, z }) => y - ground.floor(x, z, y + 1.2);
      const hips = over(hurt.trunk);
      assert.ok(hips > 1.2, `${time} s: his hips are only ${hips.toFixed(2)} amos over the ramp`);
      const steep = [0, 1].map((i) => (hurt.hips[i].y - hurt.knees[i].y) / hurt.hips[i].distanceTo(hurt.knees[i]));
      assert.ok(Math.min(...steep) > 0.6, `${time} s: his thighs lie level: they go down by ${steep.map((v) => v.toFixed(2))} of their length`);
      assert.notEqual(postureOf(hurt), 'sits', `${time} s: he sits`);
      // One foot carries him. The other is over the ramp, and neither goes into it.
      const feet = hurt.shins.map((corners) => Math.min(...corners.map(over))).sort((a, b) => a - b);
      assert.ok(feet[0] >= 0 && feet[0] < 0.15, `${time} s: the foot that carries him is ${feet[0].toFixed(2)} amos over the ramp`);
      assert.ok(feet[1] > feet[0] + 0.05, `${time} s: the foot of the broken leg is ${feet[1].toFixed(2)} amos over the ramp`);
      soles.push(feet);
      for (const helper of [one, two]) {
        assert.ok(over(helper.trunk) > 1.6 && postureOf(helper) === 'stands', `${time} s: a helper does not stand upright`);
        // From the wrist to the nearest part of the trunk or the arms of the hurt one.
        const reach = Math.min(...helper.wrists.map((wrist) => Math.min(...hurt.corners.map((at) => at.distanceTo(wrist)))));
        assert.ok(reach < 0.35, `${time} s: the nearest hand of a helper is ${reach.toFixed(2)} amos from him`);
        // His own hand is behind the helper. The whole of it lies on him, and it does not go into him. (A hand is about 0.07 amos thick.)
        const hand = hurt.hands[helper === one ? 1 : 0];
        const { deep, far } = into(hand, helper.skin);
        assert.ok(deep < 0.05, `${time} s: his hand goes ${deep.toFixed(2)} amos into a helper`);
        assert.ok(far < 0.12, `${time} s: his hand hangs ${far.toFixed(2)} amos off a helper`);
        const behind = helper.inTrunk(hurt.wrists[helper === one ? 1 : 0]);
        assert.ok(behind.z < -0.1, `${time} s: his hand passes before the neck of a helper`);
        touches.push([deep, far]);
      }
      notes.push(hips.toFixed(2));
    }
    const span = (i) => [Math.min, Math.max].map((pick) => pick(...soles.map((pair) => pair[i])).toFixed(3)).join(' to ');
    return `hips ${notes.join(', ')} amos up, his foot ${span(0)} and the broken one ${span(1)} over the ramp, hands at most ${Math.max(...touches.map(([deep]) => deep)).toFixed(2)} amos into a helper and ${Math.max(...touches.map(([, far]) => far)).toFixed(2)} off him`;
  });

  await check('no line lies across the ramp in `payis_predawn_race`', () => {
    play('bayis_sheni', 'payis_predawn_race', 3);
    // Every mesh of the scene that is not part of a figure and is broad and thin, near the upper part of the ramp.
    const lines = [];
    stage.group.traverse((mesh) => {
      if (!mesh.isMesh || !seen(mesh)) return;
      for (let o = mesh; o; o = o.parent) if (o.userData.storyActor) return;
      const at = new THREE.Box3().setFromObject(mesh), size = at.getSize(new THREE.Vector3()).divideScalar(AMAH), mid = at.getCenter(new THREE.Vector3()).divideScalar(AMAH);
      if (Math.abs(mid.x + 13) < 12 && mid.z > 14 && mid.z < 50 && size.x > 3 && size.z < 1.5 && size.y < 0.4) lines.push(`${mesh.name || mesh.parent?.name} ${size.x.toFixed(1)} amos wide at z ${mid.z.toFixed(1)}`);
    });
    assert.deepEqual(lines, []);
  });
  stage.dispose?.();
}

if (part === 'festival') {
  const { FESTIVAL_EVENTS } = await load('data/events');
  const { buildFestivalStaging } = await load('builders/festivalStaging');
  const share = Number(detail);
  const ERAS = ['bayis_shlishi', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_rishon', 'mishkan', 'shiloh', 'givon'];
  const festival = buildFestivalStaging(await realMaterials(), new THREE.Group());
  const women = new Map();
  const count = { places: 0 };
  for (const era of ERAS.filter((_, i) => i % 3 === share)) for (const { id } of FESTIVAL_EVENTS) {
    // A stage that is not named shows the whole event.
    festival.setStage(id, null, era);
    festival.update(1);
    festival.group.traverse((mesh) => {
      const { geometry } = mesh;
      const found = mesh.isInstancedMesh ? (geometry.userData.woman ? [{ ...geometry.userData.woman, start: 0, count: geometry.attributes.position.count, at: [0, 0, 0], size: 1 }] : [])
        : mesh.userData.women ?? [];
      for (const woman of found) {
        count.places += mesh.isInstancedMesh ? mesh.count : 1;
        const key = `${era === 'bayis_shlishi' ? 'modern' : /sheni/.test(era) ? 'sheni' : 'early'} ${woman.key} ${woman.tier} ${woman.place}`;
        if (!women.has(key)) women.set(key, { ...woman, era, event: id, triangles: figureOf(geometry, woman) });
      }
    });
  }
  /** The corners and the colours of one woman, in her own place and turned as she stands. */
  function figureOf({ index, attributes: { position, color } }, { start, count: corners, at, size }) {
    const [points, paint] = [[], []];
    const take = (i) => {
      points.push((position.getX(i) - at[0]) / size, (position.getY(i) - at[1]) / size, (position.getZ(i) - at[2]) / size);
      paint.push(color.getX(i), color.getY(i), color.getZ(i));
    };
    if (index) { for (let i = 0; i < index.count; i++) if (index.getX(i) >= start && index.getX(i) < start + corners) take(index.getX(i)); } else for (let i = start; i < start + corners; i++) take(i);
    assert.ok(points.length % 9 === 0 && points.length > 90, 'the corners of a woman do not make up whole triangles');
    return { points: Float64Array.from(points), paint };
  }
  const shades = (r, g, b) => { const sum = r + g + b; return [r / sum, g / sum, b / sum]; };
  const luminance = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const skin = new THREE.Color(0xcb9a76), skinShade = shades(skin.r, skin.g, skin.b);
  /** Skin in any light: its own mix of red, green and blue, and not the dark of a stocking or a shoe. */
  const isSkin = ([r, g, b]) => luminance(r, g, b) > 0.12 && Math.hypot(...shades(r, g, b).map((v, i) => v - skinShade[i])) < 0.035;
  /** The first thing that a ray from outside meets. */
  const look = ({ points, paint }, x, y, z, dx, dz) => {
    let best = Infinity, colour;
    for (let o = 0; o < points.length; o += 9) {
      if (Math.min(points[o + 1], points[o + 4], points[o + 7]) > y || Math.max(points[o + 1], points[o + 4], points[o + 7]) < y) continue;
      const far = rayMeets(points, o, x, y, z, dx, 0, dz);
      if (far > 0 && far < best) { best = far; colour = [0, 1, 2].map((c) => (paint[o + c] + paint[o + 3 + c] + paint[o + 6 + c]) / 3); }
    }
    return { far: best, colour };
  };
  const EIGHT = Array.from({ length: 8 }, (_, i) => [Math.sin((i * Math.PI) / 4), Math.cos((i * Math.PI) / 4)]);

  await check('women were found, near and far', () => {
    assert.ok(women.size >= 8, `only ${women.size} kinds of women`);
    const tiers = new Set([...women.values()].map((w) => w.tier));
    assert.ok(tiers.size >= 3 && [...tiers].some((t) => t === 'far' || t === 'tiny') && [...tiers].some((t) => t === 'near' || t === 'close'), `only these grades of detail: ${[...tiers]}`);
    return `${women.size} kinds in ${count.places} places, ${[...tiers].sort().join(', ')}`;
  });
  await check('no bare foot, ankle or leg from eight sides', () => {
    let rays = 0;
    for (const [name, woman] of women) for (const [dx, dz] of EIGHT) for (const y of [0.03, 0.06, 0.1, 0.16, 0.25, 0.4, 0.6, 0.85, 1.1]) for (const aside of [-0.31, -0.17, -0.04, 0.05, 0.18, 0.33]) {
      const { colour } = look(woman.triangles, -dx * 4 + dz * aside, y, -dz * 4 - dx * aside, dx, dz);
      rays++;
      if (colour) assert.ok(!isSkin(colour), `${name} (${woman.event}, ${woman.era}) shows skin ${y} amos up: ${colour.map((v) => v.toFixed(2))}`);
    }
    return `${rays} rays`;
  });
  await check('every foot is in a dark stocking or a shoe', () => {
    let feet = 0;
    for (const [name, woman] of women) {
      const { points, paint } = woman.triangles;
      // What is seen under the hem of a standing figure, in front.
      if (woman.seated || woman.tier === 'far' || woman.tier === 'tiny') continue;
      const low = [];
      for (let o = 0; o < points.length; o += 9) if (Math.max(points[o + 1], points[o + 4], points[o + 7]) < 0.2) low.push([0, 1, 2].map((c) => (paint[o + c] + paint[o + 3 + c] + paint[o + 6 + c]) / 3));
      assert.ok(low.length > 8, `${name} has no feet`);
      const dark = low.filter((c) => luminance(...c) < 0.08);
      assert.ok(dark.length > 8, `${name}: only ${dark.length} of ${low.length} low surfaces are dark`);
      assert.ok(!low.some(isSkin), `${name} has a bare foot`);
      feet++;
    }
    assert.ok(feet > 0, 'no standing woman was near enough to have feet');
    return `${feet} kinds`;
  });
  await check('the gown falls loose: it is not drawn in at the waist, and the hem is as wide as the waist or wider', () => {
    let standing = 0;
    let narrowest = Infinity;
    for (const [name, woman] of women) {
      if (woman.seated) continue;
      // How far the gown stands out, as a mean over sixteen sides, since folds make one side of the hem differ from the next. The arms and
      // what they carry stand out on one side only, so of two opposite sides the nearer counts.
      const sides = Array.from({ length: 16 }, (_, i) => [Math.sin(i * 0.3927 + 0.1), Math.cos(i * 0.3927 + 0.1)]);
      const [hem, knees, waist, ribs] = [0.2, 1.1, 1.98, 2.3].map((y) => {
        const out = sides.map(([dx, dz]) => 4 - look(woman.triangles, -dx * 4, y, -dz * 4, dx, dz).far);
        assert.ok(out.every((r) => r > 0.15 && r < 1.5), `${name}: the gown is open ${y} amos up: ${out.map((r) => r.toFixed(2))}`);
        return Array.from({ length: 8 }, (_, i) => Math.min(out[i], out[i + 8])).reduce((sum, r) => sum + r / 8, 0);
      });
      assert.ok(waist >= ribs * 0.94, `${name}: the gown is ${waist.toFixed(3)} amos out at the waist and ${ribs.toFixed(3)} at the ribs`);
      assert.ok(knees >= waist && hem >= knees, `${name}: the gown is ${hem.toFixed(3)} amos out at the hem, ${knees.toFixed(3)} at the knees and ${waist.toFixed(3)} at the waist`);
      narrowest = Math.min(narrowest, waist / ribs);
      standing++;
    }
    assert.ok(standing > 0, 'no standing woman was found');
    return `${standing} kinds, the waist at least ${narrowest.toFixed(2)} of the ribs`;
  });
  await check('on holy ground the feet are in stockings, and in the street in shoes', () => {
    const colours = { holy: new Map(), street: new Map() };
    for (const [, woman] of women) {
      if (woman.seated || woman.tier === 'far' || woman.tier === 'tiny') continue;
      const { points, paint } = woman.triangles;
      const age = woman.era === 'bayis_shlishi' ? 'modern' : 'historic';
      // The tip of the foot, the lowest thing under the hem.
      let [tip, low] = [null, Infinity];
      for (let o = 0; o < points.length; o += 9) {
        const y = (points[o + 1] + points[o + 4] + points[o + 7]) / 3;
        if (y < low) { low = y; tip = [paint[o], paint[o + 1], paint[o + 2]]; }
      }
      (colours[woman.place].get(age) ?? colours[woman.place].set(age, new Set()).get(age)).add(shades(...tip).map((v) => v.toFixed(2)).join());
    }
    for (const [age, holy] of colours.holy) {
      assert.equal(holy.size, 1, `${age}: more than one stocking on holy ground: ${[...holy]}`);
      for (const shoe of colours.street.get(age) ?? []) assert.ok(!holy.has(shoe), `${age}: the shoe of the street is the stocking of the Mount`);
    }
    assert.ok(colours.holy.size > 0, 'no woman stands on holy ground');
    return `stockings: ${[...colours.holy.keys()]}. Shoes: ${[...colours.street.keys()].join() || "no woman in a street stands near enough to have feet"}`;
  });
  festival.dispose();
}

if (part === 'ophel') {
  const { WalkGround } = await load('cinematic/flythrough');
  const { buildJerusalemCity } = await load('builders/jerusalemCity');
  const land = await jerusalemHill();
  const materials = await realMaterials();
  // The Temple takes the size of the amah. The city, the moat and its bridge keep their surveyed place.
  const root = new THREE.Group(), temple = new THREE.Group(), survey = new THREE.Group();
  const city = buildJerusalemCity(materials, {});
  const eras = await templeEras(materials, { surveyRoot: survey });
  eras.setEra('bayis_rishon');
  temple.add(eras.group);
  root.add(temple, city.group, survey);
  city.setExistingPlatform(false);
  city.setPresentOnly(false);
  city.setQuality('high');
  city.setEra('bayis_rishon');
  await city.ready;
  city.update(0);
  land.setTunnelOpenings(true, 'bayis_rishon');
  land.setRishonMoatCarve(true);
  const hill = land.group.getObjectByName('ground');
  // From the level ground north of the gate to the rim of the first Shiloach: the middle of the way at each turn of the road.
  const WAY = [[0, 196], [0, 244], [-2.5, 308], [-3, 321.5], [-3, 359.5], [-5.5, 382], [-10, 420], [-10, 564], [-13, 607.5]];
  const near = box(-20, 20, -80, 20, 190, 612);
  const LANES = [-2, 0, 2];

  for (const [size, meters] of SIZES) {
    resize(temple, meters);
    city.update(0);
    const built = new Drawn(root, near, { cell: 1, keep: (mesh) => !/pilgrim|dove/i.test(mesh.name) });
    const ground = new WalkGround();
    ground.setEra('bayis_rishon');
    ground.setAmahMeters(meters);
    const paths = [];
    await check(`${size}: the walker goes through the gate and down the road in three lanes, both ways`, () => {
      let highest = 0;
      for (const lane of LANES) for (const way of [WAY, [...WAY].reverse()]) {
        const points = way.map(([x, z]) => [x + lane, z]);
        let at = [ground.amosX(points[0][0]), 0, points[0][1] / meters];
        at[1] = ground.floor(at[0], at[2], Infinity);
        assert.ok(Number.isFinite(at[1]), 'no floor at the start');
        const path = [];
        for (const [x, z] of points.slice(1)) {
          const [tx, tz] = [ground.amosX(x), z / meters];
          for (;;) {
            const [dx, dz] = [tx - at[0], tz - at[2]], far = Math.hypot(dx, dz);
            if (far < 0.15) break;
            const pace = Math.min(0.3, far) / far, next = [...ground.step([...at], dx * pace, dz * pace)];
            const moved = Math.hypot(next[0] - at[0], next[2] - at[2]);
            assert.ok(moved > 0.02, `lane ${lane}: stopped at (${ground.worldX(at[0]).toFixed(1)}, ${(at[1] * meters).toFixed(1)}, ${(at[2] * meters).toFixed(1)}) m`);
            assert.ok(moved < 0.32, `lane ${lane}: thrown aside at z ${(at[2] * meters).toFixed(1)} m`);
            highest = Math.max(highest, Math.abs(next[1] - at[1]) * meters);
            at = next;
            path.push([ground.worldX(at[0]), at[1] * meters, at[2] * meters]);
          }
        }
        paths.push(path);
      }
      assert.equal(paths.length, 6);
      assert.ok(highest < 0.36, `one step is ${highest.toFixed(2)} m high`);
      return `${paths.reduce((n, path) => n + path.length, 0)} steps, the highest ${highest.toFixed(2)} m`;
    });

    for (const coarse of [false, true]) {
      const name = `${size}, ${coarse ? 'coarse' : 'fine'} hill`;
      land.setCoarse(coarse);
      const earth = new Drawn(hill, near, { cell: 4 });
      assert.ok(earth.count > 200 && paths.length === 6, 'the hill or the walk is missing');
      await check(`${name}: he walks on the drawn paving, over the hill`, () => {
        let [worst, looked] = [0, 0];
        for (const path of paths) for (let i = 0; i < path.length; i += 3) {
          const [x, y, z] = path[i];
          if (z < 207 || z > 606) continue;
          const paving = built.top(x, z, y + 0.6), soil = earth.top(x, z);
          assert.ok(soil < paving + 0.01, `the hill stands ${(soil - paving).toFixed(2)} m over the paving at (${x.toFixed(1)}, ${z.toFixed(1)})`);
          // At the edge of a step his body is over both courses.
          const under = Math.min(...[-0.3, 0, 0.3].map((d) => Math.abs(built.top(x, z + d, y + 0.6) - y)));
          assert.ok(under < 0.12, `his soles are ${under.toFixed(2)} m from the paving at (${x.toFixed(1)}, ${y.toFixed(2)}, ${z.toFixed(1)})`);
          worst = Math.max(worst, under);
          looked++;
        }
        assert.ok(looked > 1000);
        return `${looked} places, at most ${(worst * 100).toFixed(0)} cm apart`;
      });
      await check(`${name}: there is room round his body from 10 cm to 2.5 m, and none of the gate hangs lower`, () => {
        let looked = 0;
        for (const path of paths) for (let i = 0; i < path.length; i += 4) {
          const [x, , z] = path[i];
          if (z < 207 || z > 319) continue;
          const y = built.top(x, z, path[i][1] + 0.6);
          // On the steps the next course is in front of the foot.
          const level = z > 214.6 && z < 243.4, stairs = z > 300;
          for (let k = 0; k < 8; k++) {
            const [dx, dz] = [Math.sin((k * Math.PI) / 4), Math.cos((k * Math.PI) / 4)];
            for (const up of [level ? 0.1 : stairs ? 1 : 0.36, 0.5, 0.9, 1.3, 1.7, 2.1, 2.5].filter((v, n, line) => v >= line[0])) for (const drawn of [built, earth]) {
              const hit = drawn.level(x, y + up, z, dx, dz, 0.4);
              assert.ok(!hit, `“${hit}” is within 40 cm of him at (${x.toFixed(1)}, ${z.toFixed(1)}), ${up} m up`);
            }
            const [over] = built.surfaces(x + dx * 0.35, z + dz * 0.35).filter(([h]) => h > y + (level ? 0.1 : 1) && h < y + 2.5);
            assert.ok(!over, `“${over?.[1]}” hangs ${(over?.[0] - y).toFixed(2)} m over the paving at (${x.toFixed(1)}, ${z.toFixed(1)})`);
          }
          looked++;
        }
        assert.ok(looked > 200);
        return `${looked} places`;
      });
    }

    await check(`${size}: the beams of the gate are there, 2.5 m or more over the paving`, () => {
      let lowest = Infinity;
      const [, feet] = paths[0].find(([, , z]) => Math.abs(z - 227) < 0.3);
      for (let z = 217; z <= 237; z += 0.5) for (const x of [-3.5, 0, 3.5]) for (const h of built.column(x, z)) if (h > feet + 0.05) lowest = Math.min(lowest, h - feet);
      assert.ok(Number.isFinite(lowest), 'no beam is drawn over the way');
      assert.ok(lowest >= 2.5, `a beam hangs ${lowest.toFixed(2)} m over the paving`);
      return `${lowest.toFixed(1)} m`;
    });
    await check(`${size}: the piers and the towers stop him`, () => {
      // Where a level ray at the height of the chest meets the gate, the walker must stop too.
      let walls = 0;
      for (let z = 217; z <= 237; z += 1) for (const side of [-1, 1]) {
        const feet = ground.floor(ground.amosX(0), z / meters, Infinity, false) * meters;
        let reach = 0;
        while (reach < 13 && !built.level(side * reach, feet + 1.2, z, side, 0, 0.25)) reach += 0.25;
        assert.ok(reach > 3.5 && reach < 13, `the way is ${reach} m wide to one side at z ${z}`);
        let at = [ground.amosX(0), feet / meters, z / meters];
        for (let n = 0; n < 200; n++) {
          const next = [...ground.step([...at], (side * 0.2), 0)];
          if (Math.abs(next[0] - at[0]) < 0.01) break;
          at = next;
        }
        const end = Math.abs(ground.worldX(at[0]));
        assert.ok(end < reach + 0.3, `he goes ${end.toFixed(2)} m to the side at z ${z}, and the drawn wall is ${reach.toFixed(2)} m away`);
        assert.ok(end > reach - 1.2, `he is stopped ${(reach - end).toFixed(2)} m before the drawn wall at z ${z}`);
        walls++;
      }
      return `${walls} places`;
    });
  }
}

if (part === 'trees') {
  const land = await jerusalemHill();
  const hill = land.group.getObjectByName('ground');
  const NAMES = ['olives-near', 'olives-near-gnarled', 'olives-far', 'cypress-near', 'cypress-far'];
  for (const era of ['bayis_rishon', 'bayis_sheni', 'bayis_shlishi']) for (const coarse of [false, true]) {
    await check(`${era}, ${coarse ? 'coarse' : 'fine'} hill: no tree is in the air and none is under the ground`, () => {
      land.setTunnelOpenings(true, era);
      land.setRishonMoatCarve(era === 'bayis_rishon');
      land.setCoarse(coarse);
      land.group.updateMatrixWorld(true);
      const earth = new Drawn(hill, box(-1e5, 1e5, -1e4, 1e4, -1e5, 1e5), { cell: 24 });
      assert.ok(earth.count > 1000);
      let trees = 0, deepest = -Infinity;
      for (const name of NAMES) {
        const mesh = land.group.getObjectByName(name)?.children[0];
        assert.ok(mesh?.isInstancedMesh, `no ${name}`);
        // A tree that the hill has no room for is parked far below it.
        const found = rooted(mesh, (x, z) => earth.top(x, z), { skip: (place) => place.elements[13] < -400 });
        assert.equal(found.floating, 0, `${name}: ${found.floating} of ${found.trees} are in the air, the worst by ${found.worst.toFixed(2)} m`);
        assert.equal(found.buried, 0, `${name}: ${found.buried} of ${found.trees} are under the ground`);
        trees += found.trees;
        deepest = Math.max(deepest, found.worst);
      }
      assert.ok(trees > 1000, `only ${trees} trees`);
      return `${trees} trees, the highest foot ${(-deepest * 100).toFixed(0)} cm under the ground`;
    });
  }
}

if (part === 'stone') {
  const luminance = ({ r, g, b }) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const { buildJerusalemCity } = await load('builders/jerusalemCity');
  const materials = await realMaterials();
  const eras = await templeEras(materials);
  /** The materials that are drawn, with the mean of the colours of their corners. */
  const paintsOf = (root) => {
    const found = new Map();
    root.traverse((mesh) => {
      if (!mesh.isMesh) return;
      for (const paint of [mesh.material].flat()) {
        if (!paint.color) continue;
        let corners = 1;
        const tint = mesh.geometry.attributes.color;
        if (paint.vertexColors && tint) {
          corners = 0;
          for (let i = 0; i < tint.count; i++) corners += luminance({ r: tint.getX(i), g: tint.getY(i), b: tint.getZ(i) }) / tint.count;
        }
        const old = found.get(paint);
        found.set(paint, { paint, corners: Math.min(corners, old?.corners ?? Infinity), meshes: [...(old?.meshes ?? []), mesh] });
      }
    });
    return [...found.values()];
  };
  const stones = (paints, pattern, floor = 0.55) => {
    const found = paints.filter(({ paint, meshes }) => pattern.test(paint.name) || meshes.some((mesh) => pattern.test(mesh.name)));
    assert.ok(found.length > 0, `no stone is named ${pattern}`);
    for (const { paint, corners } of found) {
      const y = luminance(paint.color) * corners;
      assert.ok(paint.map, `${paint.name} has no texture`);
      assert.ok(y >= floor, `${paint.name} has a luminance of ${y.toFixed(3)}`);
    }
    return found;
  };
  const byEra = {};
  for (const era of ['bayis_rishon', 'givon', 'bayis_sheni']) {
    eras.setEra(era);
    byEra[era] = paintsOf(eras.group);
  }
  const city = buildJerusalemCity(materials, {});
  city.setExistingPlatform(false);
  city.setPresentOnly(false);
  city.setQuality('high');
  const cityPaints = [];
  for (const era of ['bayis_rishon', 'bayis_sheni']) {
    city.setEra(era);
    await city.ready;
    city.update(0);
    cityPaints.push(...paintsOf(city.group));
  }
  const all = [...byEra.bayis_rishon, ...byEra.givon, ...byEra.bayis_sheni, ...cityPaints];
  const say = (found) => [...new Set(found.map(({ paint, corners }) => `${paint.name} ${(luminance(paint.color) * corners).toFixed(2)}`))].join(', ');
  await check('no photo of stone is darkened below 0.55 by its tint', () => {
    const photos = new Set(['avneiShish', 'avneiKachal', 'avneiMarmora', 'marbleWaveWall', 'jerusalemLimestone', 'courtyardPavement', 'altarWhitewash'].map((name) => materials[name].map));
    assert.ok(photos.size === 7 && !photos.has(null) && !photos.has(undefined), 'a photo is missing');
    // Soot on the altar is dark of itself.
    const stone = all.filter(({ paint }) => photos.has(paint.map) && !/soot/.test(paint.name));
    const low = stone.filter(({ paint }) => luminance(paint.color) < 0.55);
    assert.deepEqual(low.map(({ paint, meshes }) => `${paint.name} on ${meshes[0].name}: ${luminance(paint.color).toFixed(3)}`), []);
    assert.ok(stone.length > 40, `only ${stone.length} materials`);
    return `${stone.length} materials`;
  });
  await check('the earth of the First Temple roofs is a texture of earth and not a darkened pavement', () => {
    const found = all.filter(({ paint }) => /packed-earth|earth-roof/.test(paint.name));
    assert.ok(found.length > 0, 'no earth was found');
    for (const { paint } of found) {
      const { data, width, height } = paint.map.image;
      assert.ok(data?.length === width * height * 4, `${paint.name} has a photo for its texture`);
      const mean = new THREE.Color();
      for (let i = 0; i < data.length; i += 4) mean.add(new THREE.Color().setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, THREE.SRGBColorSpace));
      const y = luminance(mean.multiplyScalar(4 / data.length).multiply(paint.color));
      assert.ok(y > 0.55 && y < 0.85, `${paint.name} has a luminance of ${y.toFixed(3)}`);
      assert.ok(paint.roughness >= 0.9, `${paint.name} shines`);
    }
    return say(found);
  });
  await check('the floor of the first Shiloach is pale stone', () => say(stones(cityPaints, /shiloach-pool-floor/)));
  await check('the oldest courses of the eastern wall are pale', () => say(stones(byEra.bayis_sheni, /preherodian-header/)));
  await check('the rooms of Beis HaMoked are of pale stone, darker toward their back', () => {
    const found = stones(byEra.bayis_sheni, /moked-shaded-stone/);
    for (const { meshes } of found) for (const mesh of meshes) {
      const tint = mesh.geometry.attributes.color;
      let [low, high] = [Infinity, -Infinity];
      for (let i = 0; i < tint.count; i++) { low = Math.min(low, tint.getX(i)); high = Math.max(high, tint.getX(i)); }
      assert.ok(high > 0.85 && low < 0.5 * high, `its shade goes only from ${low.toFixed(2)} to ${high.toFixed(2)}`);
    }
    return say(found);
  });
  await check('the plaster of the Ophel baths has a texture and is pale and matt', () => {
    const found = stones(all, /ophel-mikvaos-plaster/);
    for (const { paint } of found) assert.ok(paint.roughness >= 0.85, `its roughness is ${paint.roughness}`);
    return say(found);
  });
  await check('the rock of the Givon spring is dry and rough, and only the rock at the water is wet', () => {
    const rocks = byEra.givon.filter(({ paint }) => /givon-spring/.test(paint.name));
    eras.setEra('givon');
    eras.group.updateMatrixWorld(true);
    assert.ok(rocks.length >= 2, `${rocks.length} kinds of rock`);
    const [dry, wet] = [rocks.filter(({ paint }) => paint.roughness >= 0.55), rocks.filter(({ paint }) => paint.roughness < 0.55)];
    assert.ok(dry.length > 0 && wet.length > 0, `their roughness: ${rocks.map(({ paint }) => paint.roughness)}`);
    const size = (kinds) => { const all = new THREE.Box3(); let n = 0; for (const { meshes } of kinds) for (const mesh of meshes) { all.expandByObject(mesh); n += (mesh.geometry.index ?? mesh.geometry.attributes.position).count / 3; } return { all, n }; };
    const [d, w] = [size(dry), size(wet)];
    assert.ok(w.n < d.n, `more wet rock (${w.n}) than dry rock (${d.n})`);
    assert.ok(w.all.max.y < d.all.min.y + 0.5 * (d.all.max.y - d.all.min.y), 'the wet rock goes up the walls');
    return `${d.n} dry and ${w.n} wet triangles`;
  });
  await check('one statement joined from several is `locked`, and a stated measure names what the drawing adds', async () => {
    const { SOURCE_CERTAINTY } = await load('data/certainty');
    for (const id of ['rishon_bronze_altar', 'ezra_stone_timber_courses']) assert.equal(SOURCE_CERTAINTY[id].level, 'locked', id);
    const both = Object.entries(SOURCE_CERTAINTY).filter(([, badge]) => badge.drawn);
    assert.ok(both.length >= 3, `only ${both.length} cards name a second level`);
    for (const [id, { level, drawn }] of both) {
      assert.notEqual(level, drawn.level, `${id} names one level twice`);
      assert.ok(drawn.en && drawn.he && !/[A-Za-z]/.test(drawn.he), `${id}: the added part is not given in both languages`);
    }
    return `${both.length} cards`;
  });
}

await vite.close();
process.exit(failures ? 1 : 0);
