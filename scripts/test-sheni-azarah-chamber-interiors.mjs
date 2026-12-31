#!/usr/bin/env node
/**
 * The insides of the four roofed chambers of the Azarah in Bayis Sheni (Middos 5:3-4): HaMedichin, HaMelach, HaParvah and HaEtz, and the
 * Mesibah from HaMedichin to the roof of HaParvah.
 *
 * It builds the era once through Vite SSR, without a browser, and reads the triangles that are drawn. The shared plan in
 * `cinematic/chamberGround/sheniCourt.ts` is only compared with them, and never takes their place.
 *
 *   node scripts/test-sheni-azarah-chamber-interiors.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import { findCoplanarOverlaps, isDrawn, isSolid } from './audit-coplanar.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const vite = await createServer({
  root: ROOT, configFile: false, appType: 'custom', logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] },
  plugins: [{ name: 'peek', transform: (code, id) => (id.endsWith('/src/builders/shittahVisuals.ts') ? `${code}\nexport { VARIANT_VISIBILITY as __variants };` : undefined) }],
});
const load = (path) => vite.ssrLoadModule(`/src/${path}.ts`);
// Without a browser no picture loads and nothing is painted.
const pen = new Proxy({}, {
  get: (_, key) => (key === 'getImageData' || key === 'createImageData' ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
    : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
  set: () => true,
});
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };
globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
const { warn } = console;
console.warn = (...words) => { if (!/did not load|aerial/i.test(String(words[0]))) warn(...words); };

let bad = 0;
const check = async (name, run) => {
  try {
    const note = await run();
    console.log(`  PASS  ${name}${note ? ` — ${note}` : ''}`);
  } catch (error) {
    bad += 1;
    console.log(`  FAIL  ${name}\n        ${String(error?.message ?? error).split('\n').slice(0, 30).join('\n        ')}`);
  }
};

const started = performance.now();
const THREE = await import('three');
const plan = await load('cinematic/chamberGround/sheniCourt');
const { WalkGround } = await load('cinematic/flythrough');
const { AMAH_STANDARDS } = await load('data/units');
const { ERA_LAYOUT } = await load('data/eras');
const { DEFAULT_SHITTAH } = await load('data/shittahDefaults');
const { __variants: variants } = await load('builders/shittahVisuals');
const { buildTempleEras } = await load('builders/templeEras');
const { buildTempleArchitecture } = await load('builders/templeArchitecture');
const { buildSacredVessels } = await load('builders/sacredVessels');
const { createMaterialLibrary } = await load('materials/textures');

const materials = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
const third = new THREE.Group().add(buildTempleArchitecture(materials).group, buildSacredVessels(materials).group);
const eras = buildTempleEras(materials, [third], { persistentGeometryCache: false });
eras.setEra('bayis_sheni');
const show = (options) => {
  const reading = { ...DEFAULT_SHITTAH, ...options };
  eras.applyShittah(reading);
  eras.group.traverse((o) => { if (Object.hasOwn(variants, o.name)) o.visible = variants[o.name](reading); });
  eras.group.updateMatrixWorld(true);
};

const { levels: { kohanim: floor }, azarah: { halfWidth: half } } = ERA_LAYOUT.bayis_sheni;
const AMAH = 0.48;
const { CHAMBER, CHAMBER_FLOOR, MEDICHIN, MELACH, PARVAH, HAETZ, PARVAH_WAY } = plan;
/** The readings, with the side of HaGazis and HaEtz in each: 1 in the south. */
const READINGS = [
  ['the order of the Mishnah', {}, 1],
  ['the Mishnah with the rear HaEtz of Abba Shaul', { lishkasHaEtzLayout: 'shared_roof_rear' }, 1],
  ['the order of the Rambam', { sheniChambersOrder: 'rambam' }, -1],
];
const ROOMS = {
  HaEtz: { of: 1, x: HAETZ.x, boxes: { bench: HAETZ.bench, table: HAETZ.table }, wide: { 'stack 1': HAETZ.stacks[0], 'stack 2': HAETZ.stacks[1], 'stack 3': HAETZ.stacks[2] }, jars: HAETZ.jars },
  HaMedichin: { of: -1, x: MEDICHIN.x, boxes: { trough: MEDICHIN.trough, table: MEDICHIN.table }, jars: MEDICHIN.jars },
  HaParvah: {
    of: -1, x: PARVAH.x, jars: PARVAH.jars,
    boxes: { ...Object.fromEntries(['slabs', 'troughs', 'benches'].flatMap((kind) => PARVAH[kind].map((box, i) => [`${kind} ${i + 1}`, box]))) },
  },
  HaMelach: { of: -1, x: MELACH.x, boxes: { 'back bins': MELACH.back, 'side bins': MELACH.flank, bench: MELACH.bench }, jars: MELACH.jars },
};
const middle = ([a, b]) => (a + b) / 2;
const say = (...numbers) => numbers.map((v) => v.toFixed(2)).join(', ');

// --- What is drawn --------------------------------------------------------------------------------

/** Every triangle that is drawn in a box of the plan, told as the plan tells it: along the wall, over the floor, and in from the wall of the Azarah. */
function drawn(side, [x0, x1], [h0, h1], [d0, d1], which = () => true) {
  const zs = [side * (half - d0), side * (half - d1)];
  const box = new THREE.Box3(new THREE.Vector3(x0, floor + h0, Math.min(...zs)), new THREE.Vector3(x1, floor + h1, Math.max(...zs)));
  const metres = box.clone(); metres.min.multiplyScalar(AMAH); metres.max.multiplyScalar(AMAH);
  const [own, points, matrix, found] = [new THREE.Box3(), [0, 1, 2].map(() => new THREE.Vector3()), new THREE.Matrix4(), []];
  eras.group.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.geometry.attributes.position || !isDrawn(mesh) || /-far$|^era-shadow/.test(mesh.name) || !which(mesh)) return;
    const { geometry } = mesh, { index, attributes: { position } } = geometry;
    geometry.boundingBox ?? geometry.computeBoundingBox();
    for (let k = 0; k < (mesh.isInstancedMesh ? mesh.count : 1); k++) {
      if (mesh.isInstancedMesh) { mesh.getMatrixAt(k, matrix); matrix.premultiply(mesh.matrixWorld); } else matrix.copy(mesh.matrixWorld);
      if (!own.copy(geometry.boundingBox).applyMatrix4(matrix).intersectsBox(metres)) continue;
      const { count } = index ?? position, range = geometry.drawRange, last = Math.min(count, range.start + range.count);
      for (let i = range.start; i < last; i += 3) {
        for (let j = 0; j < 3; j++) points[j].fromBufferAttribute(position, index ? index.getX(i + j) : i + j).applyMatrix4(matrix);
        if (!own.setFromPoints(points).intersectsBox(metres)) continue;
        const at = points.map((p) => [p.x / AMAH, p.y / AMAH - floor, half - side * (p.z / AMAH)]);
        const normal = new THREE.Vector3().crossVectors(points[1].clone().sub(points[0]), points[2].clone().sub(points[0]));
        if (normal.length() < 1e-10) continue;
        normal.normalize();
        found.push({ at, normal: [normal.x, normal.y, -side * normal.z], material: mesh.material.name, mesh });
      }
    }
  });
  return found;
}
const isClear = ({ mesh }) => !isSolid(mesh.material);
/** The shine of the lamps is clear too, but it is no water. */
const isWater = ({ mesh: { material } }) => material.isMeshStandardMaterial && material.transparent && !material.depthWrite;

/** Looks up and down in a list of triangles: at each place, every surface with its height. */
function column(faces) {
  const cells = new Map();
  for (const face of faces) {
    if (Math.abs(face.normal[1]) < 1e-3) continue;
    const [xs, ds] = [face.at.map((p) => p[0]), face.at.map((p) => p[2])];
    for (let i = Math.floor(Math.min(...xs)); i <= Math.max(...xs); i++) for (let j = Math.floor(Math.min(...ds)); j <= Math.max(...ds); j++) {
      const key = `${i},${j}`;
      if (cells.has(key)) cells.get(key).push(face); else cells.set(key, [face]);
    }
  }
  return (x, d) => {
    const hits = [];
    for (const face of cells.get(`${Math.floor(x)},${Math.floor(d)}`) ?? []) {
      const { at: [a, b, c], normal: n } = face;
      const turn = (p, q) => (q[0] - p[0]) * (d - p[2]) - (q[2] - p[2]) * (x - p[0]);
      const [e, f, g] = [turn(a, b), turn(b, c), turn(c, a)];
      if (!((e >= 0 && f >= 0 && g >= 0) || (e <= 0 && f <= 0 && g <= 0))) continue;
      hits.push({ h: a[1] - (n[0] * (x - a[0]) + n[2] * (d - a[2])) / n[1], face });
    }
    return hits.sort((p, q) => p.h - q.h);
  };
}
/** The uppermost drawn surface under a height. */
const topUnder = (look, x, d, under) => look(x, d).filter(({ h, face }) => h < under && face.normal[1] > 0).at(-1);

const scenes = [];
for (const [name, options, side] of READINGS) {
  show(options);
  const rooms = Object.fromEntries(Object.entries(ROOMS).map(([id, room]) => {
    const s = side * room.of;
    const faces = drawn(s, [room.x[0] - 0.5, room.x[1] + 0.5], [-0.5, 14.5], [-0.3, CHAMBER.deep + 0.5]);
    return [id, { ...room, id, s, faces, solid: faces.filter((face) => !isClear(face)) }];
  }));
  // The way of the Mesibah goes on past the chamber.
  const s = -side;
  const way = drawn(s, [MEDICHIN.x[0], -11], [-0.5, 24], [-0.3, 14]).filter((face) => !isClear(face));
  scenes.push({ name, options, side, s, rooms, way });
}
console.log(`  The era was built and read in ${((performance.now() - started) / 1000).toFixed(0)} s`);

// --- The rooms are furnished, and the walker meets what is drawn -------------------------------------

const NEEDS = {
  HaMedichin: ['azarah-indoor-shish', 'azarah-indoor-marmora', 'azarah-dressed-limestone', 'azarah-indoor-ashlar', 'azarah-indoor-cedar', 'azarah-lamp-flame', 'era-hearth-glow'],
  HaMelach: ['azarah-melach-sedomis', 'azarah-dressed-limestone', 'azarah-indoor-pave', 'azarah-indoor-cedar', 'azarah-lamp-flame', 'era-hearth-glow'],
  HaParvah: ['azarah-hide-pale', 'azarah-hide-tawny', 'azarah-melach-sedomis', 'azarah-dressed-limestone', 'azarah-indoor-cedar', 'azarah-lamp-flame', 'era-hearth-glow'],
  HaEtz: ['azarah-cut-wood', 'era-bark', 'azarah-parchment', 'azarah-indoor-marmora', 'azarah-indoor-cedar', 'azarah-lamp-flame', 'era-hearth-glow'],
};
for (const { name, rooms } of scenes) await check(`${name}: all four chambers are furnished`, () => {
  const notes = [];
  for (const room of Object.values(rooms)) {
    const inside = room.faces.filter(({ at }) => at.every(([x, h, d]) => x > room.x[0] + 0.7 && x < room.x[1] - 0.7 && h > -0.1 && h < 12.1 && d > 0.7 && d < 11.3));
    const seen = new Set(inside.map(({ material }) => material));
    for (const need of NEEDS[room.id]) assert.ok(seen.has(need), `${room.id} has nothing of ${need}. It has ${[...seen].join(', ')}`);
    assert.ok(inside.some(({ material }) => /bronze/i.test(material)), `${room.id} has no bronze`);
    if (room.id === 'HaMedichin') {
      // The runnel goes on into the doorway, past the line of the room.
      const water = room.faces.filter((face) => isWater(face) && face.normal[1] > 0.99), { trough, drain } = MEDICHIN;
      const covers = (x, d, h) => column(water)(x, d).some((hit) => Math.abs(hit.h - h) < 0.05);
      assert.ok(covers(middle(trough.x), middle(trough.d), MEDICHIN.water) && covers(middle(drain.x), 7, drain.h[1]), 'HaMedichin has no water in its trough and its runnel');
    }
    assert.ok(inside.length > 6000, `${room.id} has only ${inside.length} triangles`);
    notes.push(`${room.id} ${inside.length}`);
  }
  return `triangles: ${notes.join(', ')}`;
});

for (const { name, rooms } of scenes) await check(`${name}: each fitting stands where the walker meets it, as high and as wide as the shared plan says`, () => {
  let count = 0;
  for (const room of Object.values(rooms)) {
    const look = column(room.solid);
    const fittings = Object.entries({ ...room.boxes, ...room.wide });
    const taken = (x, d) => fittings.some(([, { x: a, d: b }]) => x > a[0] - 0.2 && x < a[1] + 0.2 && d > b[0] - 0.2 && d < b[1] + 0.2)
      || room.jars.some((jar) => Math.hypot(x - jar.x, d - jar.d) < jar.r + 0.15) || x < room.x[0] + 0.8 || x > room.x[1] - 0.8 || d < 0.8 || d > 11.2;
    for (const [what, { x, d, h }] of Object.entries(room.boxes)) {
      // The rim, just within each corner and the middle of each edge.
      const [xs, ds] = [[x[0] + 0.05, middle(x), x[1] - 0.05], [d[0] + 0.05, middle(d), d[1] - 0.05]];
      const rim = xs.flatMap((a, i) => ds.flatMap((b, j) => (i === 1 && j === 1 ? [] : [[a, b]])));
      const tops = rim.map(([a, b]) => topUnder(look, a, b, h[1] + 0.3)?.h ?? -9);
      const level = tops.filter((top) => Math.abs(top - h[1]) < 0.1).length;
      assert.ok(level >= 5, `${room.id}, ${what}: the plan says ${h[1]}, and the rim is drawn at ${say(...tops)}`);
      // Beside it is the floor.
      for (const [a, b] of [[x[0] - 0.3, middle(d)], [x[1] + 0.3, middle(d)], [middle(x), d[0] - 0.3], [middle(x), d[1] + 0.3]]) {
        if (taken(a, b)) continue;
        const top = topUnder(look, a, b, h[1] + 0.3)?.h ?? -9;
        assert.ok(top < 0.35, `${room.id}, ${what}: at ${say(a, b)}, beside the plan, stone stands ${top.toFixed(2)} high`);
      }
      count += 1;
    }
    for (const [what, { x, d, h }] of Object.entries(room.wide ?? {})) {
      const top = Math.max(...[0.2, 0.5, 0.8].flatMap((u) => [0.2, 0.5, 0.8].map((v) => topUnder(look, x[0] + u * (x[1] - x[0]), d[0] + v * (d[1] - d[0]), 6)?.h ?? -9)));
      assert.ok(Math.abs(top - h[1]) < 0.3, `${room.id}, ${what}: it is drawn ${top.toFixed(2)} high, and the plan says ${h[1]}`);
      count += 1;
    }
    for (const jar of room.jars) {
      const top = topUnder(look, jar.x + jar.r * 0.9, jar.d, 6)?.h ?? -9;
      assert.ok(Math.abs(top - jar.high - CHAMBER_FLOOR) < 0.06, `${room.id}: the jar at ${say(jar.x, jar.d)} is drawn ${top.toFixed(2)} high`);
      const beside = topUnder(look, jar.x + (jar.r + 0.06) * Math.SQRT1_2, jar.d + (jar.r + 0.06) * Math.SQRT1_2, 3)?.h ?? -9;
      assert.ok(beside < 0.3, `${room.id}: the jar at ${say(jar.x, jar.d)} is wider than its drum`);
      count += 1;
    }
  }
  return `${count} fittings`;
});

for (const { name, rooms } of scenes) await check(`${name}: a floor of at least two stones, and over it beams and boards of cedar wholly within the stone`, () => {
  const notes = [];
  for (const room of Object.values(rooms)) {
    const look = column(room.solid);
    const stones = new Set();
    let [tiles, open] = [0, 0];
    for (let x = room.x[0] + 1.03; x < room.x[1] - 0.9; x += 0.31) for (let d = 1.07; d < 11.1; d += 0.37) {
      const hits = look(x, d);
      const ground = hits.filter(({ h, face }) => h < 0.3 && face.normal[1] > 0).at(-1);
      assert.ok(ground && ground.h > 0.02, `${room.id}: no floor is drawn at ${say(x, d)}`);
      if (ground.h > 0.1 && ground.h < 0.15) { stones.add(ground.face.material); tiles += 1; }
      const above = hits.filter(({ h, face }) => h > 10 && face.normal[1] < 0);
      // Between two boards one sees the stone of the roof, and along the walls the shelf of the beams.
      if (above[0]?.h > 11.98) open += 1;
      assert.ok(above.length && /cedar|shish/i.test(above[0].face.material) && above[0].h > 11.15, `${room.id}: over ${say(x, d)} hangs ${above[0]?.face.material} at ${above[0]?.h.toFixed(2)}`);
      assert.ok(above.some(({ h, face }) => h >= 11.99 && h < 12.02 && !/cedar/.test(face.material)), `${room.id}: no stone roof over ${say(x, d)}`);
    }
    assert.ok(open < tiles * 0.05, `${room.id}: the ceiling is open at ${open} places`);
    assert.ok(stones.size >= 2 && tiles > 400, `${room.id}: the floor shows ${[...stones].join(', ')} at ${tiles} places`);
    const wood = room.solid.filter(({ material }) => /cedar/.test(material));
    const reach = (axis) => [Math.min(...wood.map(({ at }) => Math.min(...at.map((p) => p[axis])))), Math.max(...wood.map(({ at }) => Math.max(...at.map((p) => p[axis]))))];
    const [x, h, d] = [reach(0), reach(1), reach(2)];
    // No wood juts out in the Azarah (Beis HaBechirah 1:9), and the bath stands on the roof at 12.8.
    assert.ok(x[0] > room.x[0] + 0.3 && x[1] < room.x[1] - 0.3 && d[0] > 0.3 && d[1] < CHAMBER.deep - 0.3, `${room.id}: cedar comes out of the walls: x ${say(...x)}, d ${say(...d)}`);
    assert.ok(h[0] > 11.3 && h[1] < 12.4, `${room.id}: the cedar reaches from ${h[0].toFixed(2)} to ${h[1].toFixed(2)}`);
    notes.push(`${room.id} ${h[0].toFixed(2)}`);
  }
  return `lowest beam: ${notes.join(', ')}`;
});

// --- Nothing floats, and nothing goes into the walls -------------------------------------------------

/** Splits triangles into the bodies that they form. Corners in one place belong together. */
function bodiesOf(faces) {
  const [parent, places] = [faces.map((_, i) => i), new Map()];
  const root = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  faces.forEach(({ at }, i) => {
    for (const p of at) {
      const key = p.map((v) => Math.round(v * 2000)).join(' ');
      const first = places.get(key);
      if (first === undefined) places.set(key, i); else parent[root(i)] = root(first);
    }
  });
  const bodies = new Map();
  faces.forEach((face, i) => { const r = root(i); if (bodies.has(r)) bodies.get(r).push(face); else bodies.set(r, [face]); });
  return [...bodies.values()].map((own) => bounded(own));
}
function bounded(faces) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const { at } of faces) for (const p of at) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); }
  return { faces, lo, hi };
}
const near = (a, b, gap) => a.lo.every((v, i) => v <= b.hi[i] + gap && a.hi[i] >= b.lo[i] - gap);
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const pierces = (from, to, [a, b, c]) => {
  const n = cross(minus(b, a), minus(c, a)), [s, t] = [dot(minus(from, a), n), dot(minus(to, a), n)];
  if (s * t >= 0) return false;
  const p = from.map((v, i) => v + ((to[i] - v) * s) / (s - t));
  return [[a, b], [b, c], [c, a]].every(([u, v]) => dot(cross(minus(v, u), minus(p, u)), n) > -1e-9);
};
const [triangle, spot, closest] = [new THREE.Triangle(), new THREE.Vector3(), new THREE.Vector3()];
/** Whether two bodies touch: one goes into the other, or they are no farther apart than `gap`. */
function touch(a, b, gap) {
  const some = a.faces.map((face) => bounded([face])).filter((face) => near(face, b, gap));
  const others = b.faces.map((face) => bounded([face])).filter((face) => near(face, a, gap));
  for (const p of some) for (const q of others) {
    if (!near(p, q, gap)) continue;
    const [s, t] = [p.faces[0].at, q.faces[0].at];
    for (const [u, v] of [[s, t], [t, s]]) for (let i = 0; i < 3; i++) {
      if (pierces(u[i], u[(i + 1) % 3], v)) return true;
      triangle.a.fromArray(v[0]); triangle.b.fromArray(v[1]); triangle.c.fromArray(v[2]);
      if (triangle.closestPointToPoint(spot.fromArray(u[i]), closest).distanceTo(spot) <= gap) return true;
    }
  }
  return false;
}

for (const { name, rooms } of [scenes[0], scenes[2]]) await check(`${name}: nothing floats, and nothing reaches through a wall`, () => {
  const notes = [];
  for (const room of Object.values(rooms)) {
    const mine = room.solid.filter(({ material, mesh }) => /^azarah-/.test(material) || /^azarah-/.test(mesh.parent?.parent?.name ?? ''));
    const shell = room.solid.filter((face) => !mine.includes(face)).map((face) => bounded([face]));
    const bodies = bodiesOf(mine);
    assert.ok(bodies.length > 150, `${room.id} has only ${bodies.length} bodies`);
    // From the shell on, each body that touches a held one is held too. 0.045 of an amah is 2 cm.
    const gap = 0.045, held = new Set();
    let edge = bodies.filter((body) => shell.some((stone) => near(body, stone, gap) && touch(body, stone, gap)));
    for (const body of edge) held.add(body);
    while (edge.length) {
      const next = [];
      for (const body of bodies) {
        if (!held.has(body) && edge.some((other) => near(body, other, gap) && touch(body, other, gap))) { held.add(body); next.push(body); }
      }
      edge = next;
    }
    const loose = bodies.filter((body) => !held.has(body)).map(({ faces, lo, hi }) => `${faces[0].material}, ${faces.length} faces, x ${say(lo[0], hi[0])}, h ${say(lo[1], hi[1])}, d ${say(lo[2], hi[2])}`);
    assert.deepEqual(loose.slice(0, 12), [], `${room.id}: ${loose.length} of ${bodies.length} bodies hang in the air`);
    // Ends of beams and brackets lie up to 0.2 in the walls. The sill, the runnel and the way out to the bridge go through their doors.
    const { lane, door } = PARVAH_WAY;
    const out = mine.map((face) => bounded([face])).filter(({ lo, hi }) => {
      const sill = hi[1] < 0.2 && lo[0] > middle(room.x) - 2.05 && hi[0] < middle(room.x) + 2.05 && hi[2] <= CHAMBER.deep + 0.01;
      const leaves = room.id === 'HaMedichin' && lo[2] > lane[0] - 2.6 && hi[2] < 11.23 && lo[1] > door - 0.2 && hi[1] < door + 0.01 && hi[0] < room.x[1] + 1.01;
      return !sill && !leaves && (lo[0] < room.x[0] + 0.6 || hi[0] > room.x[1] - 0.6 || lo[2] < 0.6 || hi[2] > 11.4 || lo[1] < -0.05 || hi[1] > 12.1);
    }).map(({ faces, lo, hi }) => `${faces[0].material}: x ${say(lo[0], hi[0])}, h ${say(lo[1], hi[1])}, d ${say(lo[2], hi[2])}`);
    assert.deepEqual(out.slice(0, 12), [], `${room.id}: these leave the chamber`);
    // Each jar has its place to itself.
    for (const jar of room.jars) {
      const own = bodies.filter(({ faces, lo, hi }) => faces[0].material === 'azarah-dressed-limestone' && Math.hypot(middle([lo[0], hi[0]]) - jar.x, middle([lo[2], hi[2]]) - jar.d) < 0.05 && hi[1] - lo[1] > jar.high * 0.9);
      assert.equal(own.length, 1, `${room.id}: ${own.length} jars stand at ${say(jar.x, jar.d)}`);
      const met = bodies.filter((other) => other !== own[0] && other.hi[1] > 0.2 && !/melach/.test(other.faces[0].material) && near(own[0], other, 0) && touch(own[0], other, 0));
      assert.deepEqual(met.map(({ faces }) => faces[0].material), [], `${room.id}: the jar at ${say(jar.x, jar.d)} goes into something`);
      assert.ok(!shell.some((stone) => stone.hi[1] > 0.2 && near(own[0], stone, 0) && touch(own[0], stone, 0)), `${room.id}: the jar at ${say(jar.x, jar.d)} goes into a wall`);
    }
    notes.push(`${room.id} ${bodies.length}`);
  }
  return `bodies: ${notes.join(', ')}`;
});

// --- On foot -------------------------------------------------------------------------------------------

const ground = new WalkGround();
ground.setEra('bayis_sheni');
/** Holds the forward key along the points of the plan, and back again, at two paces. `visit` hears of each place. */
function follow(s, label, points, ends, visit) {
  for (const pace of [0.12, 0.6]) for (const way of [points, [...points].reverse()]) {
    const [begin, end] = way === points ? ends : [...ends].reverse();
    let at = [...ground.stand(way[0][0], s * (half - way[0][1]), floor + begin + 1)];
    assert.ok(Math.abs(at[1] - floor - begin) < 0.2, `${label}: he begins at height ${(at[1] - floor).toFixed(2)} and not at ${begin}`);
    for (const [x, d] of way) for (let still = 0, left = Infinity; ;) {
      const z = s * (half - d);
      left = Math.hypot(x - at[0], z - at[2]);
      if (left < 0.03) break;
      const go = Math.min(left, pace) / left, next = [...ground.step(at, (x - at[0]) * go, (z - at[2]) * go)];
      still = Math.hypot(x - next[0], z - next[2]) > left - 1e-3 ? still + 1 : 0;
      assert.ok(still < 8, `${label}, pace ${pace}: he stops at ${say(at[0], at[1] - floor, half - s * at[2])} on the way to ${say(x, d)}`);
      at = next;
      visit?.([at[0], at[1] - floor, half - s * at[2]], label);
    }
    assert.ok(Math.abs(at[1] - floor - end) < 0.2, `${label}: he ends at height ${(at[1] - floor).toFixed(2)} and not at ${end}`);
  }
}
/** Whether what is drawn carries him, and whether his body has room: from 10 cm over his feet to 2.5 m, in eight directions. */
function bodyRoom(faces, metres) {
  const look = column(faces);
  const [girth, ankle, head] = [(0.38 * 0.48) / metres, 0.1 / metres, 2.5 / metres];
  const cells = new Map();
  for (const face of faces) {
    const box = bounded([face]);
    for (let i = Math.floor(box.lo[0] - 0.5); i <= box.hi[0] + 0.5; i++) for (let j = Math.floor(box.lo[2] - 0.5); j <= box.hi[2] + 0.5; j++) {
      const key = `${i},${j}`;
      if (cells.has(key)) cells.get(key).push(box); else cells.set(key, [box]);
    }
  }
  return ([x, h, d], label) => {
    const hits = look(x, d);
    // His feet are longer than the 2 cm by which a tread juts out over the one below it.
    const under = [[0, 0], [0.06, 0], [-0.06, 0], [0, 0.06], [0, -0.06]].flatMap(([u, v]) => look(x + u, d + v)).filter(({ face }) => face.normal[1] > 0.3)
      .reduce((best, { h: top }) => (Math.abs(top - h) < Math.abs(best - h) ? top : best), -99);
    assert.ok(Math.abs(under - h) < 0.12, `${label}: at ${say(x, h, d)} the nearest stone is at ${under.toFixed(2)}`);
    const over = hits.find(({ h: at }) => at > h + 0.7 && at < h + head);
    assert.ok(!over, `${label}: over ${say(x, h, d)} hangs ${over?.face.material} at ${over?.h.toFixed(2)}`);
    const beside = cells.get(`${Math.floor(x)},${Math.floor(d)}`) ?? [];
    for (const [reach, from] of [[girth, 0.75], [girth * 0.6, ankle]]) for (let k = 0; k < 8; k++) {
      const [u, v] = [Math.cos((k * Math.PI) / 4) * reach, Math.sin((k * Math.PI) / 4) * reach];
      for (const up of from === ankle ? [0.75] : [0.75, 1.2, 1.7, 2.5, 3.3, 4.2, head]) {
        const [a, b] = [[x, h + up, d], [x + u, h + up, d + v]];
        for (const { faces: [face], lo, hi } of beside) {
          if (hi[1] < h + up || lo[1] > h + up || lo[0] > Math.max(a[0], b[0]) || hi[0] < Math.min(a[0], b[0]) || lo[2] > Math.max(a[2], b[2]) || hi[2] < Math.min(a[2], b[2])) continue;
          assert.ok(!pierces(a, b, face.at), `${label}: at ${say(x, h, d)}, ${up.toFixed(1)} over his feet, he touches ${face.material}`);
        }
      }
    }
  };
}

const { first, corner, door, roof, lane } = PARVAH_WAY;
const walkLine = middle(lane), up = middle(first.lane);
const MESIBAH = [[-34, 9], [-33.4, 4.2], [-32.6, up], [-27.83, up], [-27.83, walkLine], [-24, walkLine], [-18, walkLine], [-13.3, walkLine]];
for (const { name, options, side, s, rooms, way } of scenes) await check(`${name}: on foot into the four chambers and out, and up the Mesibah and down, at all three lengths of the amah`, () => {
  let places = 0;
  for (const [standard, { meters }] of Object.entries(AMAH_STANDARDS)) {
    ground.setAmahStandard(standard);
    ground.setShittah({ ...DEFAULT_SHITTAH, ...options });
    // The whole model grows with the amah, so the stones keep their places in amos.
    const roomy = bodyRoom(way, meters);
    const visit = (at, label) => { places += 1; if (at[0] < -13.2 && at[0] > MEDICHIN.x[0] && at[2] < 11.9) roomy(at, label); };
    follow(s, `${standard}: up the Mesibah`, MESIBAH, [CHAMBER_FLOOR, roof], visit);
    // The two landings are where the plan says.
    const at = (x, d, h) => ground.stand(x, s * (half - d), floor + h + 1)[1] - floor;
    assert.ok(Math.abs(at(-27.9, up, corner) - corner) < 1e-6 && Math.abs(at(-27.9, walkLine, door) - door) < 1e-6, `${standard}: the landings`);
    // The gate at its head is shut, and the edges hold him.
    for (const [from, to] of [[[-14, walkLine, roof], [4, 0]], [[-14, walkLine, roof], [0, 3]], [[-14, walkLine, roof], [0, -3]], [[-21.8, walkLine, 9.75], [0, 3]], [[-21.8, walkLine, 9.75], [0, -3]], [[-28, 9, door], [-3, 0]]]) {
      let here = [...ground.stand(from[0], s * (half - from[1]), floor + from[2] + 1)];
      const height = here[1];
      assert.ok(Math.abs(height - floor - from[2]) < 0.2, `${standard}: at ${say(...from)} he is put at height ${(height - floor).toFixed(2)}`);
      for (let i = 0; i < 40; i++) here = [...ground.step(here, to[0] / 40, (-s * to[1]) / 40)];
      assert.ok(here[0] < PARVAH_WAY.wicket.x[0] && Math.abs(here[1] - height) < 1.2, `${standard}: from ${say(...from)} he comes to ${say(here[0], here[1] - floor, half - s * here[2])}`);
      assert.ok(Math.abs(half - s * here[2] - from[1]) < 2, `${standard}: he goes over the edge at ${say(...from)}`);
    }
    // Under the arch and through the gate of the Azarah the way stays free.
    follow(s, `${standard}: under the arch`, [[-20, 4], [-20, 16]], [0.04, 0.04]);
    follow(side, `${standard}: into HaEtz`, [[-34, 15], [-34, 8], [-34, 1.8], [-32, 1.8], [-32, 8.5]], [0.04, CHAMBER_FLOOR]);
    follow(s, `${standard}: into HaMedichin`, [[-34, 15], [-34, 3.4], [-37.4, 3.4], [-37.4, 9.6], [-34, 9.6]], [0.04, CHAMBER_FLOOR]);
    follow(s, `${standard}: into HaParvah`, [[-5, 15], [-5, 1.4], [-1, 2.8], [-1, 9.8], [-6.8, 9.8], [-6.8, 3]], [0.04, CHAMBER_FLOOR]);
    follow(s, `${standard}: into HaMelach`, [[20, 16], [13, 16], [13, 11], [13, 4.3], [18.8, 4.3], [18.8, 10.4], [7.2, 10.4], [7.2, 4.3]], [-2.46, CHAMBER_FLOOR]);
    // He goes round what stands there.
    for (const room of Object.values(rooms)) {
      for (const { x, d } of Object.values({ ...room.boxes, ...room.wide })) assert.ok(ground.blocked(middle(x), room.s * (half - middle(d)), floor + CHAMBER_FLOOR), `${standard}, ${room.id}: he can stand in ${say(...x, ...d)}`);
      for (const jar of room.jars) assert.ok(ground.blocked(jar.x, room.s * (half - jar.d), floor + CHAMBER_FLOOR), `${standard}, ${room.id}: he can stand in the jar at ${say(jar.x, jar.d)}`);
    }
  }
  ground.setAmahStandard('rav_chaim_naeh');
  return `${places} places on the Mesibah`;
});

await check('no one who stands on the court is lifted on to the stair or the bridge', () => {
  for (const { options, s } of scenes) {
    ground.setShittah({ ...DEFAULT_SHITTAH, ...options });
    for (const [x, d] of [[-20, 9.75], [-17, 9], [-22, 10.4], [-28, 9], [-28, 1.8], [-24, 9.75]]) {
      const at = ground.stand(x, s * (half - d));
      assert.ok(at[1] - floor < 0.7, `At ${say(x, d)} he is put at height ${(at[1] - floor).toFixed(2)}`);
      assert.ok(ground.floor(x, s * (half - d), floor + 0.1, false) - floor < 0.7);
    }
  }
});

// --- How it is drawn -----------------------------------------------------------------------------------

await check('no two faces fight for one plane in the four chambers and on the Mesibah', () => {
  let faces = 0;
  for (const { name, options, side, s } of scenes) {
    show(options);
    const areas = [[s, [-42.3, -11.5]], [s, [-13.3, 23.3]], [side, [-42.3, -25.7]]].map(([t, x]) => {
      const zs = [t * (half + 0.3), t * (half - 12.6)];
      return new THREE.Box3(new THREE.Vector3(x[0], floor - 0.5, Math.min(...zs)), new THREE.Vector3(x[1], floor + 15.2, Math.max(...zs)));
    });
    // What lies round them is taken along, as far as the outer face of the wall of the Azarah. Else a face that is built in would seem to be in sight.
    const around = areas.map((area) => area.clone().expandByVector(new THREE.Vector3(4, 4, 7)));
    const meshes = [];
    const own = new THREE.Box3();
    // Only the triangles there, so that the whole era need not be compared.
    eras.group.traverse((mesh) => {
      if (!mesh.isMesh || !isDrawn(mesh) || !isSolid(mesh.material) || /-far$|^era-shadow/.test(mesh.name)) return;
      const { geometry } = mesh, { index, attributes } = geometry;
      const copies = mesh.isInstancedMesh ? mesh.count : 1, matrix = new THREE.Matrix4(), points = [0, 1, 2].map(() => new THREE.Vector3());
      const kept = { position: [], normal: [], uv: [] };
      for (let k = 0; k < copies; k++) {
        if (mesh.isInstancedMesh) { mesh.getMatrixAt(k, matrix); matrix.premultiply(mesh.matrixWorld); } else matrix.copy(mesh.matrixWorld);
        const within = around.filter((area) => own.copy(geometry.boundingBox ?? (geometry.computeBoundingBox(), geometry.boundingBox)).applyMatrix4(matrix).intersectsBox(new THREE.Box3(area.min.clone().multiplyScalar(AMAH), area.max.clone().multiplyScalar(AMAH))));
        if (!within.length) continue;
        for (let i = 0; i < (index ?? attributes.position).count; i += 3) {
          const ids = [0, 1, 2].map((j) => (index ? index.getX(i + j) : i + j));
          ids.forEach((id, j) => points[j].fromBufferAttribute(attributes.position, id).applyMatrix4(matrix).divideScalar(AMAH));
          own.setFromPoints(points);
          if (!within.some((area) => area.intersectsBox(own))) continue;
          const flat = new THREE.Vector3().crossVectors(points[1].clone().sub(points[0]), points[2].clone().sub(points[0])).normalize();
          ids.forEach((id, j) => {
            kept.position.push(...points[j].clone().multiplyScalar(AMAH).toArray());
            kept.normal.push(...flat.toArray());
            kept.uv.push(...(attributes.uv ? [attributes.uv.getX(id), attributes.uv.getY(id)] : [0, 0]));
          });
        }
      }
      if (!kept.position.length) return;
      const part = new THREE.BufferGeometry();
      for (const [key, size] of [['position', 3], ['normal', 3], ['uv', 2]]) part.setAttribute(key, new THREE.Float32BufferAttribute(kept[key], size));
      const twin = new THREE.Mesh(part, mesh.material);
      twin.name = `${mesh.name} (${mesh.material.name})`;
      twin.updateMatrixWorld(true);
      meshes.push(twin);
      faces += kept.position.length / 9;
    });
    const sites = findCoplanarOverlaps(meshes).sites.filter(({ at }) => areas.some((area) => area.containsPoint(new THREE.Vector3(...at).divideScalar(AMAH))));
    assert.deepEqual(sites.slice(0, 12).map(({ kind, area, at, normal, meshes: pair }) => `${kind}, ${area.toFixed(3)} m² at ${say(...at.map((v) => v / AMAH))} facing ${normal}: ${pair.map((mesh) => mesh.name).join(' and ')}`), [], name);
    for (const mesh of meshes) mesh.geometry.dispose();
  }
  assert.ok(faces > 60000, `Only ${faces} triangles were compared`);
  return `${faces} triangles`;
});

/** The meshes that belong to these chambers, in both orders. */
const own = [], ORDERS = ['sheni-chambers-middos', 'sheni-chambers-rambam'];
for (const name of ORDERS) {
  const group = eras.group.getObjectByName(name);
  assert.ok(group, `There is no group ${name}`);
  group.traverse((o) => { if (o.isMesh && (/^azarah-/.test(o.material.name) || /^azarah-/.test(o.name) || /^azarah-/.test(o.parent?.parent?.name ?? ''))) own.push(o); });
}
await check('the stone, the wood and the salt show their front only, take no point light, and bring none', () => {
  assert.ok(own.length > 40, `Only ${own.length} meshes were found`);
  const all = new Set();
  // All that the builder of the chambers draws in the four rooms and on the Mesibah. The stairs of Beis HaTevilah, which touch HaMedichin
  // in the order of the Rambam, are not its work.
  const groups = ORDERS.map((name) => eras.group.getObjectByName(name));
  const ofChambers = (mesh) => { for (let o = mesh; o; o = o.parent) if (groups.includes(o)) return true; return false; };
  const add = (faces, [x0, x1], [d0, d1]) => {
    for (const { at, mesh } of faces) if (at.every(([x, h, d]) => x > x0 - 0.01 && x < x1 + 0.01 && h > -0.1 && h < 15.2 && d > d0 - 0.01 && d < d1 + 0.01) && ofChambers(mesh)) all.add(mesh.material);
  };
  for (const { rooms, way } of scenes) {
    for (const room of Object.values(rooms)) add(room.solid, room.x, [0, CHAMBER.deep]);
    add(way, [-25.99, -12.3], [lane[0] - 0.5, lane[1] + 0.5]);
  }
  for (const mesh of own) if (isSolid(mesh.material)) all.add(mesh.material);
  assert.ok(all.size > 15, `Only ${all.size} materials were found`);
  for (const material of all) {
    assert.equal(material.side, THREE.FrontSide, `${material.name} is drawn on both sides`);
    assert.ok(!material.isShaderMaterial, `${material.name} is a shader of its own`);
    if (material.isMeshStandardMaterial) assert.ok(material.defines && 'TB_NO_POINT_LIGHTS' in material.defines, `${material.name} takes point lights`);
  }
  for (const name of ORDERS) eras.group.getObjectByName(name).traverse((o) => assert.ok(!o.isLight, `${name} has a light`));
  for (const path of ['src/builders/chambers/sheniCourt.ts', 'src/cinematic/chamberGround/sheniCourt.ts']) assert.doesNotMatch(readFileSync(resolve(ROOT, path), 'utf8'), /new THREE\.(?:Point|Spot|RectArea)Light|RawShaderMaterial/);
  // A tint under a photograph of stone may not be dark.
  for (const material of all) if (/^azarah-(?:indoor|dressed)/.test(material.name)) {
    const { r, g, b } = material.color;
    assert.ok(0.2126 * r + 0.7152 * g + 0.0722 * b >= 0.55, `${material.name} is too dark`);
  }
  return `${all.size} materials`;
});

await check('the light of the lamps is laid into the corners of the stones, and no corner is black', () => {
  let count = 0;
  for (const mesh of own) {
    const colour = mesh.geometry.getAttribute('color');
    if (!mesh.material.vertexColors || !colour || mesh.material.name === 'era-hearth-glow') continue;
    let [least, warm] = [Infinity, 0];
    for (let i = 0; i < colour.count; i++) {
      least = Math.min(least, colour.getX(i));
      warm = Math.max(warm, colour.getX(i) - colour.getZ(i));
      assert.ok(Number.isFinite(colour.getX(i)) && Number.isFinite(colour.getZ(i)), `${mesh.material.name} has a corner without a colour`);
    }
    assert.ok(least > 0.1 && warm > 0.1, `${mesh.material.name}: the least is ${least.toFixed(2)}, the warmest ${warm.toFixed(2)}`);
    count += 1;
  }
  assert.ok(count > 20);
  return `${count} meshes`;
});

await check('WebGPU makes each of these materials without a fallback', async () => {
  const { createTslSceneBridge } = await load('materials/tslShaders');
  const bridge = createTslSceneBridge({ skyUniforms: {} });
  const seen = new Map();
  for (const mesh of [...own, ...scenes[0].rooms.HaMedichin.faces.filter(isClear).map(({ mesh }) => mesh)]) seen.set(mesh.material, mesh);
  for (const [material, mesh] of seen) {
    const twin = new THREE.Group().add(new THREE.Mesh(mesh.geometry, material));
    bridge.upgradeObject(twin);
    const made = twin.children[0].material;
    assert.ok(made && !made.userData?.tslFallback, `${material.name} falls back`);
    // A plain material needs no other shader in WebGPU. One with a shader hook does.
    if (material.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) assert.ok(made !== material && /\[TSL\]/.test(made.name), `${material.name} becomes "${made.name}"`);
  }
  bridge.dispose?.();
  return `${seen.size} materials`;
});

await check('when the era is taken down, each shape and each material of the insides is freed once', () => {
  const freed = new Map();
  const mine = new Set(own.map(({ material }) => material).filter(({ name }) => /^azarah-/.test(name)));
  for (const thing of new Set([...own.map(({ geometry }) => geometry), ...mine])) {
    freed.set(thing, 0);
    thing.addEventListener('dispose', () => freed.set(thing, freed.get(thing) + 1));
  }
  eras.dispose();
  const wrong = [...freed].filter(([, times]) => times !== 1).map(([thing, times]) => `${thing.name || thing.type}: ${times}`);
  assert.deepEqual(wrong, []);
  assert.ok(mine.size >= 14, `Only ${mine.size} materials`);
  return `${freed.size} things`;
});

await vite.close();
console.log(`${bad ? `FAILED: ${bad}` : 'All checks passed'} in ${((performance.now() - started) / 1000).toFixed(0)} s`);
process.exit(bad ? 1 : 0);
