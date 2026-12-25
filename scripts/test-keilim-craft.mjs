#!/usr/bin/env node
/**
 * Keilim 3D Studio craft check: builds every hero vessel without a browser, under each Shittah that changes its shape.
 *
 * For each build it checks the solids (finite corners, unit normals, faces that agree with their normals, no new flat triangles),
 * the triangle budget, the names of the parts, their measures, and that a click finds each part in view. It then switches between
 * the vessels and closes the studio, and checks that everything that reached the scene was freed.
 *
 * Usage: node scripts/test-keilim-craft.mjs [--report]
 */
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import * as THREE from 'three';

const REPORT = process.argv.includes('--report');
const vite = await createServer({
  root: resolve(import.meta.dirname, '..'), configFile: false, appType: 'custom', logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] },
});

const PARTS = {
  aron_habris: 'outer_gold acacia_core inner_gold poles luchos sefer_torah kapores cheruvim tzintzenes_haman mateh_aharon shemen_hamishchah_flask argaz_plishtim',
};
const has = (sizes, count) => [...sizes.values()].includes(count);
const poles = (length) => ({ name, size }) => check(close(size('poles', 0), length) || close(size('poles', 2), length), `${name}: the poles are not ${length} amos long`);
/** Two sizes of hanging pieces around the hem: their number, and that no two neighbours touch. */
const hem = (pairs, inside) => ({ name, roots }) => {
  const sets = [];
  roots.meil.traverse((node) => { if (node.isInstancedMesh) sets.push(node); });
  check(sets.length === 2 && sets.every((set) => set.count === pairs), `${name}: the hem has ${sets.map((set) => set.count).join(' and ')} pieces, not ${pairs} and ${pairs}`);
  const [m, p, scale] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()];
  const hung = sets.flatMap((set, k) => {
    set.geometry.computeBoundingBox();
    const { min, max } = set.geometry.boundingBox;
    return Array.from({ length: set.count }, (_, i) => {
      set.getMatrixAt(i, m);
      p.setFromMatrixPosition(m); scale.setFromMatrixScale(m);
      return { k, x: p.x, z: p.z, turn: Math.atan2(p.x / 0.548, p.z / 0.385), half: (Math.max(max.x, -min.x) * scale.x) };
    });
  }).filter(({ k }) => !inside || k === 1).sort((a, b) => a.turn - b.turn);
  const tight = hung.filter((a, i) => { const b = hung[(i + 1) % hung.length]; return Math.hypot(a.x - b.x, a.z - b.z) < a.half + b.half; });
  check(!tight.length, `${name}: ${tight.length} pieces of the hem touch their neighbours`);
};

/** `most` caps the triangles of the solids, and `against` the few that face away from their normals in work shared with the Heichal. */
const CASES = [
  { id: 'aron_habris', most: 159000, against: 453, parts: PARTS.aron_habris, verify: (at) => {
    poles(4.6)(at);
    const [x, y, z] = [0, 1, 2].map((axis) => at.size('kapores', axis));
    check(close(x, 1.5) && close(y, 1 / 6) && close(z, 2.5), `the Kapores measures ${[x, y, z].map((v) => v.toFixed(3))}, not 1½ × 1 tefach × 2½`);
    check(has(at.count('outer_gold', 400), 4), 'the Aron does not have four rings');
  } },
  { id: 'aron_habris', tag: 'short poles, flush lip', shittah: { aronPoles: 'ramban_short', aronZerCrown: 'flush_lip_band' }, most: 159000, against: 453, parts: PARTS.aron_habris, verify: poles(5.4) },
  { id: 'solomon_cheruvim', most: 90300, against: 869 },
  { id: 'menorah', most: 60000, against: 340, verify: ({ name, count }) => {
    // Every goblet is one body, as is every knop and every flower, and each kind has its own number of triangles.
    const all = new Map();
    for (const part of ['menorah_base', 'menorah_shaft', 'menorah_branches']) for (const [tris, n] of count(part, 400)) all.set(tris, (all.get(tris) ?? 0) + n);
    check([22, 11, 9].every((n) => has(all, n)), `${name}: the Menorah does not have 22 goblets, 11 knops and 9 flowers: ${JSON.stringify([...all])}`);
    check(has(count('menorah_lamps', 300), 7), `${name}: the Menorah does not have seven lamps`);
  } },
  { id: 'menorah', tag: 'box base, upright cups', shittah: { menorahBase: 'rashi_box', menorahGoblets: 'upright', nerMaaraviWicks: 'westernmost' }, most: 60000, against: 340 },
  { id: 'menorah', tag: 'plain emergency', shittah: { menorahEmergency: 'non_gold_hollow' }, most: 16000, verify: ({ name, count }) => {
    check(![...count('menorah_shaft', 400).keys()].length, `${name}: the plain Menorah has ornaments`);
  } },
  { id: 'shulchan', most: 60000, verify: ({ name, count }) => {
    check(has(count('kanim', 100), 28), `${name}: the table does not have 28 reeds`);
    check(has(count('lechem_hapanim', 100), 12), `${name}: the table does not have 12 loaves`);
    check(has(count('senifim', 600), 4), `${name}: the table does not have four uprights`);
    check(has(count('shulchan_frame', 400), 4), `${name}: the table does not have four rings`);
  } },
  { id: 'shulchan', tag: 'rim above, 10 x 5, boat', shittah: { shulchanMisgeres: 'rashi_above', shulchanDimensions: 'r_yehudah_10x5', lechemShape: 'rashi_boat' }, most: 60000, against: 16 },
  { id: 'shulchan', tag: 'rim above', shittah: { shulchanMisgeres: 'rashi_above' }, most: 60000 },
  { id: 'mizbeach_hazahav', most: 25000, verify: ({ name, count }) => {
    check(count('outer_gold').get(8 * 26 * 2) === 2, `${name}: the golden altar does not have two rings`);
  } },
  { id: 'kiyor', most: 60000, verify: ({ name, count }) => {
    check(has(count('dadim', 250), 12), `${name}: the Kiyor does not have twelve spouts`);
    check(has(count('kiyor_basin', 50), 24), `${name}: the Kiyor does not have its twenty-four mirrors`);
  } },
  { id: 'kiyor', tag: 'column, holding tank', shittah: { kiyorPedestalShape: 'cylindrical_column', kiyorMuchni: 'rambam_holding_tank' }, most: 48000 },
  { id: 'kiyor', tag: 'inverted bell', shittah: { kiyorPedestalShape: 'inverted_bell_rim' }, most: 60000 },
  { id: 'bigdei_kehunah', most: 84000, verify: hem(72, false) },
  { id: 'bigdei_kehunah', tag: '36 bells, one line, vest', shittah: { meilBells: 'rashi_36', tzitzLines: 'one_line', ephodSilhouette: 'rambam_back_vest', tzitzCords: 'two_cords' }, most: 74000, verify: hem(36, false) },
  { id: 'bigdei_kehunah', tag: 'bells inside, pouch open', shittah: { meilBellsPlacement: 'inside_pomegranates', choshenPouchCutaway: 'urim_parchment_peek' }, most: 85000, verify: hem(72, true) },
  { id: 'chatzotzros_instruments', most: 46000, against: 19 },
  { id: 'ketores_machtah', most: 25000, against: 47 },
];

/** The parts that a visitor cannot click from the first view, as they lie inside the vessel or behind its steps. All others must answer. */
const OUT_OF_REACH = {
  aron_habris: ['acacia_core', 'inner_gold', 'luchos', 'sefer_torah'],
  menorah: ['menorah_base'],
  shulchan: [],
  mizbeach_hazahav: ['acacia_core'],
  kiyor: [],
  bigdei_kehunah: ['urim', 'breeches'],
};
const viewer = new THREE.PerspectiveCamera(40, 1.6, 0.01, 100);

const { createKeilimInspector, setKeilimStudioShittah } = await vite.ssrLoadModule('/src/builders/keilimInspector.ts');
const { DEFAULT_SHITTAH } = await vite.ssrLoadModule('/src/data/shittos.ts');
const library = new Map();
const materials = new Proxy({}, {
  get(_, key) {
    if (key === 'tiled') return () => materials.jerusalemLimestone;
    if (!library.has(key)) library.set(key, new THREE.MeshStandardMaterial({ name: String(key), metalness: /gold|bronze|silver/i.test(String(key)) ? 1 : 0 }));
    return library.get(key);
  },
});

const stage = createKeilimInspector(materials, { localClippingEnabled: false });
const pivot = stage.group.getObjectByName('KeilimStudioPivot');
const report = {};

function measure(root) {
  const out = { tris: 0, fx: 0, flat: 0, against: 0, dull: 0, loose: 0, draws: 0, box: new THREE.Box3() };
  const [a, b, c, n, m] = Array.from({ length: 5 }, () => new THREE.Vector3());
  root.updateMatrixWorld(true);
  root.traverse((node) => {
    if (!node.isMesh) return;
    const g = node.geometry;
    const { position, normal } = g.attributes;
    const index = g.index;
    const count = ((index?.count ?? position.count) / 3) * (node.isInstancedMesh ? node.count : 1);
    let solid = node;
    while (solid && solid.parent !== root) solid = solid.parent;
    // The first child of a part holds its solids. Flames, coals and smoke hang beside it.
    if (solid !== root.children[0]) { out.fx += count; return; }
    out.draws++;
    out.tris += count;
    if (!index) { out.loose++; return; }
    for (const value of position.array) assert.ok(Number.isFinite(value), `${root.name}: a corner is not finite`);
    for (let i = 0; i < normal.count; i++) {
      const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
      if (!(Math.abs(length - 1) < 0.02)) out.dull++;
    }
    for (let i = 0; i < index.count; i += 3) {
      const at = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      assert.ok(Math.max(...at) < position.count, `${root.name}: an index is out of range`);
      a.fromBufferAttribute(position, at[0]); b.fromBufferAttribute(position, at[1]); c.fromBufferAttribute(position, at[2]);
      n.crossVectors(b.sub(a), c.sub(a));
      if (n.length() < 1e-10) { out.flat++; continue; }
      m.set(0, 0, 0);
      for (const k of at) m.add(a.fromBufferAttribute(normal, k));
      if (n.normalize().dot(m.normalize()) < -0.05) out.against++;
    }
  });
  if (root.children[0]) out.box.setFromObject(root.children[0], true);
  return out;
}

/** The separate bodies in a part, as a map from their size in triangles to how many there are of that size. */
function bodies(partRoot) {
  const sizes = new Map();
  const p = new THREE.Vector3();
  partRoot.updateMatrixWorld(true);
  partRoot.children[0].traverse((node) => {
    if (!node.isMesh || node.isInstancedMesh) return;
    const { position } = node.geometry.attributes;
    const { index } = node.geometry;
    // Corners at one place are one corner, so the seam of a turned body does not cut it open.
    const spots = new Map();
    const parent = [];
    const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
    const corner = Array.from({ length: position.count }, (_, i) => {
      p.fromBufferAttribute(position, i);
      const key = `${Math.round(p.x * 2e5)},${Math.round(p.y * 2e5)},${Math.round(p.z * 2e5)}`;
      if (!spots.has(key)) { spots.set(key, parent.length); parent.push(parent.length); }
      return spots.get(key);
    });
    for (let i = 0; i < index.count; i += 3) {
      const [x, y, z] = [0, 1, 2].map((k) => find(corner[index.getX(i + k)]));
      parent[y] = x; parent[find(z)] = x;
    }
    const tris = new Map();
    for (let i = 0; i < index.count; i += 3) { const r = find(corner[index.getX(i)]); tris.set(r, (tris.get(r) ?? 0) + 1); }
    for (const size of tris.values()) sizes.set(size, (sizes.get(size) ?? 0) + 1);
  });
  return sizes;
}

/** Everything that reached the scene and has not been freed since. */
const live = new Map();
const watched = new WeakSet();
const shared = new Set();
function track(root, owner) {
  const note = (thing, kind) => {
    if (!thing || shared.has(thing)) return;
    live.set(thing, `${owner}: ${kind} ${thing.name || thing.type || ''}`);
    if (watched.has(thing)) return;
    watched.add(thing);
    thing.addEventListener('dispose', () => live.delete(thing));
  };
  root.traverse((node) => {
    if (!node.isMesh && !node.isLine && !node.isPoints) return;
    note(node.geometry, 'geometry');
    if (node.isInstancedMesh) note(node, 'instances');
    for (const material of [node.material].flat()) note(material, 'material');
  });
}

const partRoots = () => pivot.children.filter((root) => root.name.startsWith('kli-part-'));
const caseName = ({ id, tag }) => (tag ? `${id} · ${tag}` : id);
const problems = [];
const check = (ok, message) => { if (!ok) problems.push(message); };
const close = (a, b, slack = 1.5e-3) => Math.abs(a - b) <= slack;
const AMAH = 0.48;

for (const entry of CASES) {
  const { id, shittah, most, against = 0, parts: names } = entry;
  const name = caseName(entry);
  setKeilimStudioShittah({ ...DEFAULT_SHITTAH, ...shittah });
  const { parts, camera } = stage.load(id);
  const rows = {};
  const roots = Object.fromEntries(partRoots().map((root, i) => [parts[i].id, root]));
  for (const part of parts) {
    const { box, ...counts } = measure(roots[part.id]);
    rows[part.id] = { ...counts, min: box.min.toArray().map((v) => +v.toFixed(4)), max: box.max.toArray().map((v) => +v.toFixed(4)) };
  }
  report[name] = rows;
  const sum = (key) => Math.round(Object.values(rows).reduce((t, r) => t + r[key], 0));
  if (names) check(parts.map((part) => part.id).join(' ') === names, `${name}: the parts are ${parts.map((part) => part.id).join(' ')}`);
  for (const part of parts) check(roots[part.id]?.children[0]?.children.length, `${name}: ${part.id} is empty`);
  check(sum('tris') <= most, `${name}: ${sum('tris')} triangles, over the budget of ${most}`);
  check(sum('flat') === 0, `${name}: ${sum('flat')} triangles without a surface`);
  check(sum('dull') === 0, `${name}: ${sum('dull')} normals that are not of unit length`);
  check(sum('loose') === 0, `${name}: ${sum('loose')} solids without an index`);
  check(sum('against') <= against, `${name}: ${sum('against')} triangles face against their normals, over ${against}`);
  if (!entry.tag && OUT_OF_REACH[id]) {
    viewer.position.copy(camera.pos);
    viewer.lookAt(camera.target);
    viewer.updateMatrixWorld(true);
    const answered = new Set();
    for (let x = -14; x <= 14; x++) for (let y = -14; y <= 14; y++) answered.add(stage.pickPart(x / 28, y / 18, viewer));
    const silent = parts.map((part) => part.id).filter((part) => !answered.has(part) && !OUT_OF_REACH[id].includes(part));
    check(!silent.length, `${name}: a click does not reach ${silent.join(', ')}`);
  }
  entry.verify?.({ name, rows, roots, size: (part, axis) => (rows[part].max[axis] - rows[part].min[axis]) / AMAH, count: (part, few = 0) => new Map([...bodies(roots[part])].filter(([tris]) => tris > few)) });
}

for (const [name, rows] of REPORT ? Object.entries(report) : []) {
  const sum = (key) => Math.round(Object.values(rows).reduce((t, r) => t + r[key], 0));
  console.log(name.padEnd(52), 'solids', String(sum('tris')).padStart(7), 'effects', String(sum('fx')).padStart(6), 'flat', String(sum('flat')).padStart(5), 'against', String(sum('against')).padStart(5), 'dull', String(sum('dull')).padStart(5), 'loose', sum('loose'), 'draws', sum('draws'));
}
if (process.env.REPORT_FILE) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(process.env.REPORT_FILE, JSON.stringify(report, null, 1));
}

// Every solid and material that reached the scene is freed when the next vessel comes, or when a comparison ends, on every round.
for (const material of library.values()) shared.add(material);
setKeilimStudioShittah({ ...DEFAULT_SHITTAH });
const ids = [...new Set(CASES.map(({ id }) => id))];
const comparePivot = stage.group.getObjectByName('KeilimComparePivot');
stage.load(ids.at(-1));
let freed = 0;
for (let round = 0; round < 2; round++) {
  ids.forEach((id, i) => {
    stage.load(id);
    check(!live.size, `round ${round + 1}: opening ${id} left ${live.size} live, such as ${[...live.values()].slice(0, 4).join('; ')}`);
    live.clear();
    track(pivot, id);
    const primary = new Set(live.keys());
    stage.setCompare(ids[(i + 1) % ids.length]);
    track(comparePivot, `${ids[(i + 1) % ids.length]} (compared)`);
    freed += live.size;
    stage.setCompare(null);
    const left = [...live].filter(([thing]) => !primary.has(thing)).map(([, what]) => what);
    check(!left.length, `round ${round + 1}: ending the comparison beside ${id} left ${left.length} live, such as ${left.slice(0, 4).join('; ')}`);
    for (const thing of [...live.keys()]) if (!primary.has(thing)) live.delete(thing);
  });
}
stage.dispose();
check(!live.size, `closing the studio left ${live.size} live, such as ${[...live.values()].slice(0, 4).join('; ')}`);

await vite.close();
if (problems.length) {
  console.error(`FAIL  Keilim craft: ${problems.length} problems\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}
console.log(`PASS  Keilim craft: ${CASES.length} builds of ${ids.length} vessels (solids, budgets, parts, measures, clicks), and ${freed} solids and materials freed over two rounds of switching and comparing`);
process.exit(0);
