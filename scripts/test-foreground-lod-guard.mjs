#!/usr/bin/env node
/**
 * Guard for what stands right in front of a visitor on a phone.
 *
 * On a phone the pilasters, capitals and mouldings of the Inner East Gate of Bayis Shlishi once turned into torn strips from 5 m away: the triangle
 * budget put the stone of the whole court into its coarsest copy, in which all corners within 1.4 m are one, and the box of that copy was so big
 * that it was "0 m away" from everywhere. The palms beside them were squeezed to half their width. In Bayis Sheni an older budget left smoke above
 * cold wood, and the caps and hooks of the Nanasim without their posts.
 *
 * The real builders and the real visibility set run here, with a city in view that fills the whole budget. `scripts/lib/foreground.mjs` has the checks.
 *
 *   gates     seen from 5 to 25 m before, beside and within each of the six gates, no `shish`, `limestone`, `kachal`, gold or bronze of the gate
 *             within 30 m is a coarse copy
 *   courts    nor is any other wall, pier or moulding within 30 m, from a grid of places in both courts, on the walls and before the House
 *   columns   no round column within 14 m is a square post
 *   distance  far from the eye the copies still take over, and the masonry keeps under a limit of triangles
 *   missing   each gate draws all its stone, its doors and its metal, in every reading of the courts, and no copy of a batch lacks a source of its full detail
 *   reliefs   in every reading all palms are there, palms and open flowers keep their proportions, and each palm stands on its stone, within its pier, niche or panel
 *   walker    nobody walks into the gold posts and the plinth of the Kodesh HaKodashim, with any of the three amah sizes
 *   eras      in all seven eras no architecture within 30 m is drawn with a shape that is off by more than a hand, no smoke is without its fire,
 *             and the vessels that the era has to have stand there with all their parts
 *   controls  each old fault by itself is put back and found
 *
 * Run: node scripts/test-foreground-lod-guard.mjs
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { createServer } from 'vite';
import { MOST_STRAY, SCREENS, checkForeground, checkShapes, checkWholes, forgetDistance, gateView, isBlank, levelOf, masonryOf, phoneView, some, straysNear, tornGates, tornStone, trianglesOf, isDrawn, withoutPictures } from './lib/foreground.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const check = async (name, run) => {
  const from = performance.now();
  try {
    const note = await run();
    console.log(`  PASS  ${name} (${((performance.now() - from) / 1000).toFixed(1)} s)${note ? `\n        ${note}` : ''}`);
  } catch (error) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${String(error?.stack ?? error).split('\n').slice(0, 14).join('\n        ')}`);
  }
};

withoutPictures();
const vite = await createServer({
  root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true },
});
const load = (file) => vite.ssrLoadModule(file);
const warn = console.warn;
// The pictures of the materials do not load in Node.
console.warn = (...words) => { if (!/did not load/.test(words[0])) warn(...words); };
const [visibility, { createMaterialLibrary }, { buildTempleArchitecture, buildMasonryRecord }, { buildSacredVessels }, { buildShittahVisuals }, { DEFAULT_SHITTAH }, { buildTempleEras }, dimensions, { SCALE_PIVOT_METERS }, { TEMPLE_ERA_IDS }] = await Promise.all(
  ['engine/visibility', 'materials/textures', 'builders/templeArchitecture', 'builders/sacredVessels', 'builders/shittahVisuals', 'data/shittahDefaults', 'builders/templeEras', 'data/dimensions', 'data/units', 'data/eraLayout'].map((file) => load(`/src/${file}.ts`)));
const { AMAH, GATES } = dimensions, { TRIANGLE_BUDGETS } = visibility;

const materials = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
const { group: temple } = buildTempleArchitecture(materials);
const masonry = masonryOf(temple, dimensions), { stone, columns } = masonry;
const phone = (tier, options) => phoneView(visibility, temple, tier, { pivot: SCALE_PIVOT_METERS[0], ...options });
const masonryTriangles = () => [...stone, ...columns].reduce((sum, { o }) => sum + o.children.filter(isDrawn).reduce((n, mesh) => n + trianglesOf(mesh), 0), 0);

console.log('\n=== 1. The masonry near a visitor to Bayis Shlishi is never a coarse copy ===');

await check('the stone and the columns are there, and the finished masonry of the worker keeps the mark that protects them', () => {
  for (const { id } of GATES) for (const mat of ['shish', 'limestone']) assert.ok(stone.some(({ name, gates }) => gates.has(id) && name.endsWith(`: ${mat}`)), `${id} has no ${mat} with coarser copies`);
  // A reading can take the other sources out of a batch. A copy without this one would then draw nothing.
  const sourcesOf = (mesh) => (mesh.spans ?? [{ source: mesh.userData.sourceId }]).map(({ source }) => source);
  for (const { o: { children: [full, ...copies] }, name } of stone) for (const copy of copies) if (!isBlank(copy)) for (const source of sourcesOf(full)) assert.ok(sourcesOf(copy).includes(source), `a copy of ${name} has nothing of ${source}`);
  assert.ok(columns.reduce((sum, { feet }) => sum + feet.length, 0) >= 180, 'the columns of the Outer Court are missing');
  const record = buildMasonryRecord();
  assert.ok(record, 'the masonry cannot be recorded any more, so every visit would build it again');
  let marked = 0, here = 0;
  const visit = (node) => { if (node.data?.holdsShape) marked++; node.children?.forEach(visit); };
  record.stages.flat().forEach(visit);
  // The worker does not build the outlet of the spring.
  temple.traverse((o) => { if (o.userData.holdsShape && !o.name.startsWith('spring-outlet')) here++; });
  assert.ok(here > 30 && marked === here, `${marked} of ${here} marks are in the record`);
  return `${stone.length} batches of stone, ${columns.length} of columns, ${marked} marks`;
});

for (const tier of ['ultra_low', 'low', 'medium', 'high', 'ultra']) {
  await check(`${tier}: the stone of all six gates within 30 m is in full detail, with a full budget`, () => {
    const notes = [], mobile = tier === 'low' || tier === 'ultra_low';
    for (const screen of mobile ? SCREENS : SCREENS.slice(0, 1)) for (const scale of mobile ? [1, 1.2] : [1]) {
      const view = phone(tier, { screen, scale, crowd: Math.max(500_000, TRIANGLE_BUDGETS[tier]) });
      try {
        const { all, near, views } = tornGates(masonry, view, dimensions);
        const { usedTotal, totalCap } = view.set.getTriangleBudgetStats();
        assert.ok(usedTotal >= totalCap, `the budget is not full: ${usedTotal} of ${totalCap}`);
        assert.ok(near > views * 2, `only ${near} batches came near in ${views} views`);
        assert.equal(all.length, 0, `${some(all)} at ${screen.join(' x ')}, amah scale ${scale}`);
        notes.push(`${near} at ${screen.join(' x ')}${scale === 1 ? '' : ` with the amah of 57.6 cm`}`);
      } finally { view.close(); }
    }
    return `batches near by: ${notes.join(', ')}`;
  });
}

for (const tier of ['ultra_low', 'low']) await check(`${tier}: so are the walls, the chambers and the front of the House, from everywhere in the courts`, () => {
  const view = phone(tier), faults = [];
  let near = 0, places = 0;
  try {
    for (let x = -230; x <= 270; x += 50) for (let z = -270; z <= 270; z += 45) {
      const eye = [x * AMAH, (Math.max(Math.abs(x), Math.abs(z)) < 50 ? 4 : 0) * AMAH + 1.7, z * AMAH];
      places++;
      for (let way = 0; way < 8; way++) {
        const turn = (way * Math.PI) / 4;
        view.look(eye, [eye[0] + Math.cos(turn) * 10, eye[1] + 1.5, eye[2] + Math.sin(turn) * 10], 65);
        const found = tornStone(stone, view, eye);
        near += found.near;
        for (const fault of found.faults) faults.push(`at ${x}, ${z} amos: ${fault}`);
      }
    }
    assert.equal(faults.length, 0, some(faults));
    return `${places} places, ${near} batches near by`;
  } finally { view.close(); }
});

for (const tier of ['ultra_low', 'low']) await check(`${tier}: no round column within 14 m is a square post`, () => {
  const view = phone(tier);
  let near = 0;
  try {
    for (const part of columns) for (const foot of part.feet.filter((_, i) => i % 5 === 0)) for (const [dx, dz] of [[4, 0], [-9, 0], [0, 6], [0, -13]]) {
      const eye = [foot.x + dx, foot.y + 1.7, foot.z + dz];
      view.look(eye, [foot.x, foot.y + 2, foot.z], 60);
      const level = levelOf(part);
      assert.ok(level >= 0, 'a column in the middle of the picture is not drawn');
      near++;
      assert.ok(level < part.o.children.length - 1, `a column ${Math.hypot(dx, dz)} m away is drawn with ${trianglesOf(part.o.children[level]) / part.feet.length} triangles`);
    }
  } finally { view.close(); }
  return `${near} views of a column`;
});

/** Most triangles of masonry in a view before a gate, and from the air. A fifth more than they have now. */
const MOST_MASONRY = [86_000, 38_500];
await check('far from the eye the copies take over, and the masonry keeps under its limit', () => {
  const notes = [];
  for (const tier of ['ultra_low', 'low']) {
    const view = phone(tier);
    try {
      const count = (from, to, fov) => { view.look(from, to, fov); return masonryTriangles(); };
      const before = Math.max(...GATES.flatMap((gate) => [5, 15, 25].map((ahead) => count(...gateView(gate, AMAH, ahead, 0)))));
      const overview = count([240, 170, 240], [0, 0, 0], 50);
      const levels = [...stone, ...columns].map((part) => [levelOf(part), part.o.children.length - 1]).filter(([level]) => level >= 0);
      assert.ok(levels.length > 30 && levels.every(([level, last]) => level === last), `from the air ${levels.filter(([level, last]) => level < last).length} of ${levels.length} batches are not in their coarsest copy`);
      notes.push(`${tier}: up to ${before} triangles before a gate, ${overview} from the air`);
      assert.ok(before <= MOST_MASONRY[0] && overview <= MOST_MASONRY[1], notes.at(-1));
    } finally { view.close(); }
  }
  return notes.join('; ');
});

/** Write the errors that the copies once had, for the time of one run. */
function withOldErrors(run) {
  const old = new Map([[0.32, 0.07], [0.68, 0.16], [1.4, 0.36]]), kept = stone.map(({ o }) => [o, o.userData.detailErrors]);
  for (const [o, errors] of kept) o.userData.detailErrors = errors.map((error) => old.get(error) ?? error);
  try { return run(); } finally { for (const [o, errors] of kept) o.userData.detailErrors = errors; }
}
await check('negative controls: a budget that does not ask how near a wall is, and errors that are too small, are each found at every gate', () => {
  const notes = [];
  for (const tier of ['ultra_low', 'low']) {
    const faultsWith = (options) => {
      const view = phone(tier, { ...options, tune: forgetDistance });
      try { return tornGates(masonry, view, dimensions).faults; } finally { view.close(); }
    };
    const controls = { 'the old budget': faultsWith({}), 'the old errors and an empty budget': withOldErrors(() => faultsWith({ crowd: 0 })) };
    for (const [name, found] of Object.entries(controls)) {
      for (const [gate, faults] of found) assert.ok(faults.some((fault) => /shish.*copy [123]/.test(fault)), `${tier}: ${name} tore no stone at ${gate}`);
      notes.push(`${tier}: ${[...found.values()].flat().length} faults with ${name}`);
    }
  }
  return notes.join('; ');
});

console.log('\n=== 2. All seven eras: reliefs, near architecture, and things of several parts ===');

const vessels = buildSacredVessels(materials), third = new THREE.Group(), world = new THREE.Group(), kohanim = new THREE.Group();
/** The readings move some Kohanim. Empty groups take their places, each made when it is first missed. */
const withPeople = (run) => {
  for (const asked = new Set(); ;) {
    try { return run(); } catch (error) {
      const name = /^No figure is named "(.+)"$/.exec(error?.message)?.[1];
      if (!name || asked.has(name)) throw error;
      asked.add(name);
      kohanim.add(Object.assign(new THREE.Group(), { name }));
    }
  }
};
const variants = withPeople(() => buildShittahVisuals(materials, { architecture: temple, vessels: vessels.group, kohanim }));
const show = (options) => withPeople(() => variants.apply({ ...DEFAULT_SHITTAH, ...options }));
third.add(temple, vessels.group, variants.group);
const eras = buildTempleEras(materials, [third], { persistentGeometryCache: false });
world.add(third, eras.group);
world.updateMatrixWorld(true);

await check('the fast checks of `npm test`: in every reading of the courts the reliefs are in proportion and on their stone, and the gates are whole', () => checkForeground(load, { architecture: temple, third, variants: variants.group, show }));

for (const era of TEMPLE_ERA_IDS) {
  eras.setEra(era);
  world.updateMatrixWorld(true);
  const root = era === 'bayis_shlishi' ? third : eras.group.children.find((child) => child.visible);
  await check(`${era}: no smoke without its fire, every vessel has all its parts, and the reliefs keep their proportions`, () => checkWholes(load, { world, era, root, eras }));
  if (era !== 'bayis_shlishi') await check(`${era}: near architecture keeps its shape`, () => checkShapes(visibility, { world, era, root, eras }));
  if (era === 'bayis_sheni') await check('negative control: in Bayis Sheni the last copy of everything near by is found', () => {
    const torn = straysNear({ world, era, root, eras }, visibility, 'ultra_low', true).strays.filter(({ stray }) => stray > MOST_STRAY);
    assert.ok(torn.length > 10, `only ${torn.length} faults`);
    return `${torn.length} faults`;
  });
}

eras.dispose();
await vite.close();
console.log(failures.length ? `\n${failures.length} FAILED:\n  ${failures.join('\n  ')}` : '\nAll foreground guards passed.');
process.exit(failures.length ? 1 : 0);
