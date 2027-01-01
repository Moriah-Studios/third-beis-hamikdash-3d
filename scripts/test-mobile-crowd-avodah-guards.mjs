/**
 * Guards for what visitors saw go wrong on a phone. Each check looks at the triangles that the app draws, never at the text of the source.
 *
 *   feet     No foot of the crowd on Har HaBayis leaves its garment: robe, dress and kapote hide it, trousers end round the ankle. No trouser leg opens at the
 *            knee, at any bend. Women and girls wear a dress down to the floor and dark stockings. Every era with a crowd, four qualities, a dense sweep
 *            of whole steps, on the flat and on stairs, near by and from afar.
 *   rites    Every person and every korban of the Avodah is drawn, once, however full the triangle budget is. The soot, the fires and the vessels are
 *            drawn at the same distances in WebGL and in WebGPU.
 *   city     So are the walls and the quarters of Yerushalayim from the air, and a tap finds what is there. The city keeps its share of the budget,
 *            however its parts are cut.
 *   gallery  Every edge of the Ezras Nashim gallery with a drop of more than 10 tefachim has a railing of 10 tefachim without a gap. Whoever walks there
 *            stops at it, in both layouts and with all three sizes of the amah, and still gets to every open place.
 *   live     The real app in Chromium at 390 x 844, at `low`, at `ultra_low` and at the tier that it picks for a phone by itself: the people and
 *            korbanos of five stages, the 24 posts of the night watch, those who walk by day, the Mizbeach with its horns and fire, the Kiyor, and the
 *            city from the air. What the budget leaves out there is out of sight, and the count of triangles stays under a limit for each view.
 *
 * Every part but `live` has a negative control: the fault that the visitors saw is put back, and the check has to find it.
 *
 * Run:
 *   node scripts/test-mobile-crowd-avodah-guards.mjs                          all parts
 *   node scripts/test-mobile-crowd-avodah-guards.mjs --only=feet,rites        some parts
 *   node scripts/test-mobile-crowd-avodah-guards.mjs --only=feet --eras=shiloh  the crowd, or with rites the Avodah, of some eras
 *   node scripts/test-mobile-crowd-avodah-guards.mjs --check-gallery-patch    check the gallery with the railing patch, not the tree
 *   node scripts/test-mobile-crowd-avodah-guards.mjs --only=live --tier=low   one quality of the app: low, ultra_low or phone
 *   node scripts/test-mobile-crowd-avodah-guards.mjs --proofs                 also save the pictures in .task/mobile-bugfix-proofs/
 */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const flag = (name) => process.argv.includes(`--${name}`);
const only = process.argv.find((arg) => arg.startsWith('--only='))?.slice(7).split(',');
const ERAS = process.argv.find((arg) => arg.startsWith('--eras='))?.slice(7).split(',');
const PROOFS = path.join(ROOT, '.task/mobile-bugfix-proofs');

const failures = [];
const check = async (name, run) => {
  const from = performance.now();
  try {
    const note = await run();
    console.log(`  PASS  ${name} (${((performance.now() - from) / 1000).toFixed(1)} s)${note ? `\n        ${note}` : ''}`);
  } catch (error) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${String(error?.message ?? error).split('\n').slice(0, 14).join('\n        ')}`);
  }
};

/** The builders ask for a canvas now and then. Here nobody looks at the pictures, so any answer will do. */
const pen = new Proxy({}, {
  get: (_, key) => (key === 'getImageData' || key === 'createImageData' ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
    : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
  set: () => true,
});
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };
globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };

const moduleServer = (plugins = []) => createServer({
  root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true }, plugins,
});

// ---------------------------------------------------------------------------------------------------------------------
// Feet of the crowd
// ---------------------------------------------------------------------------------------------------------------------

/** How far the cloth is from the middle of the body, at each height and in each direction. It is cut from the drawn triangles. */
const TURNS = 64;
const RISE = 0.02;
const outlines = new WeakMap();
function outlineOf(geometry) {
  const { position } = geometry.attributes, { index } = geometry;
  // A new era puts other cloth in the same geometry, so the cloth itself is the key.
  let outline = outlines.get(position);
  if (outline) return outline;
  const count = index ? index.count : position.count;
  geometry.computeBoundingBox();
  const low = geometry.boundingBox.min.y;
  const rows = Array.from({ length: 110 }, () => new Float32Array(TURNS));
  const corner = (i) => { const v = index ? index.getX(i) : i; return [position.getX(v), position.getY(v), position.getZ(v)]; };
  for (let t = 0; t < count; t += 3) {
    const tri = [corner(t), corner(t + 1), corner(t + 2)];
    const bottom = Math.min(tri[0][1], tri[1][1], tri[2][1]), top = Math.max(tri[0][1], tri[1][1], tri[2][1]);
    for (let row = Math.max(0, Math.ceil((bottom - low - 1e-6) / RISE - 0.5)); row < rows.length; row++) {
      const y = low + (row + 0.5) * RISE;
      if (y > top) break;
      const cut = [];
      for (let k = 0; k < 3; k++) {
        const [a, b] = [tri[k], tri[(k + 1) % 3]];
        if ((a[1] - y) * (b[1] - y) > 0 || a[1] === b[1]) continue;
        const f = (y - a[1]) / (b[1] - a[1]);
        cut.push([a[0] + (b[0] - a[0]) * f, a[2] + (b[2] - a[2]) * f]);
      }
      if (cut.length < 2) continue;
      const [[ax, az], [bx, bz]] = cut;
      for (let k = 0; k < TURNS; k++) {
        const [dx, dz] = [Math.sin((k / TURNS) * 2 * Math.PI), Math.cos((k / TURNS) * 2 * Math.PI)];
        const [ex, ez] = [bx - ax, bz - az], det = ex * dz - ez * dx;
        if (Math.abs(det) < 1e-9) continue;
        const u = (az * dx - ax * dz) / det, far = Math.abs(dx) > Math.abs(dz) ? (ax + ex * u) / dx : (az + ez * u) / dz;
        // A little wider than the side itself, so that no direction slips through the seam between two sides.
        if (u >= -1e-3 && u <= 1.001 && far > rows[row][k]) rows[row][k] = far;
      }
    }
  }
  outlines.set(position, outline = { low, rows });
  return outline;
}
const clothAt = ({ low, rows }, x, y, z) => {
  const row = rows[Math.min(rows.length - 1, Math.max(0, Math.floor((y - low) / RISE)))];
  const turn = ((Math.atan2(x, z) / (2 * Math.PI) + 1) % 1) * TURNS, k = Math.floor(turn);
  return row[k % TURNS] * (1 - (turn - k)) + row[(k + 1) % TURNS] * (turn - k);
};

/** The meshes that say where each part of a person of the far tier is. See `farDrawing`. */
let farSources = [];

const SKIRTS = ['robe', 'kapote', 'sacredRobe', 'womanDress'];
const BODIES = [...SKIRTS, 'shirt'];
/** The middles of the rings at both ends of a trouser leg, and their width, from its triangles. */
const tubeOf = (geometry) => {
  const { position } = geometry.attributes, ends = [[0, 0, 0, 0], [0, 0, 0, 0]];
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const at = [min.y, max.y];
  for (const end of [0, 1]) {
    const seen = [];
    for (let i = 0; i < position.count; i++) if (Math.abs(position.getY(i) - at[end]) < 1e-4) seen.push([position.getX(i), position.getZ(i)]);
    ends[end] = [at[end], Math.min(...seen.map(([x, z]) => Math.hypot(x, z)).filter((r) => r > 1e-3))];
  }
  return ends;
};

/** Where the middle line of a thigh meets that of its shin, and the angle between them. */
function kneeOf(thigh, shin, [[y0], [y1]]) {
  const column = (m, k) => new THREE.Vector3().setFromMatrixColumn(m, k), end = (m, y) => new THREE.Vector3(0, y, 0).applyMatrix4(m);
  const [up, low] = [column(thigh, 1).normalize(), column(shin, 1).normalize()], bend = up.angleTo(low);
  const [from, to] = [end(shin, y1), end(thigh, y0)];
  if (bend < 0.02) return { at: from.add(to).multiplyScalar(0.5), bend, up, low };
  const between = from.clone().sub(to), cos = low.dot(up);
  return { at: from.addScaledVector(low, (cos * between.dot(up) - between.dot(low)) / (1 - cos * cos)), bend, up, low };
}

/**
 * The length of the front of a knee that no triangle covers, in the units of the matrices. 25 lines run over the knee, a quarter of an amah up
 * and down: in five directions of view (from in front, from above, from below and from both sides), five lines beside each other in each. Every
 * triangle that faces the viewer covers the piece of the line that it crosses. Whatever no piece covers is a gap through which one sees the
 * inside of the leg.
 */
function kneeOpening({ index, attributes: { position } }, thigh, shin, tube, size) {
  const { at, bend, up, low } = kneeOf(thigh, shin, tube);
  const across = new THREE.Vector3().setFromMatrixColumn(thigh, 0).normalize();
  const length = up.clone().add(low).normalize(), ahead = new THREE.Vector3().crossVectors(across, length).normalize();
  const reach = 0.25 * size, point = new THREE.Vector3();
  const corners = [thigh, shin].flatMap((m) => Array.from({ length: position.count }, (_, i) => point.fromBufferAttribute(position, i).applyMatrix4(m).sub(at).clone()));
  let most = 0;
  for (const [axis, turn] of [[across, 0], [across, -0.5], [across, 0.5], [length, -0.6], [length, 0.6]]) {
    const view = ahead.clone().applyAxisAngle(axis, turn), side = across.clone().addScaledVector(view, -across.dot(view)).normalize();
    const along = new THREE.Vector3().crossVectors(view, side);
    const [x, y] = [side, along].map((way) => corners.map((corner) => corner.dot(way)));
    for (const offset of [-0.08, -0.04, 0.003, 0.04, 0.08]) {
      const line = offset * size, pieces = [];
      for (const first of [0, position.count]) for (let i = 0; i < index.count; i += 3) {
        const [a, b, c] = [first + index.getX(i), first + index.getX(i + 1), first + index.getX(i + 2)];
        if ((x[b] - x[a]) * (y[c] - y[a]) - (y[b] - y[a]) * (x[c] - x[a]) <= 0) continue;
        let [from, to] = [Infinity, -Infinity];
        for (const [p, q] of [[a, b], [b, c], [c, a]]) {
          if ((x[p] - line) * (x[q] - line) >= 0) continue;
          const cut = y[p] + ((y[q] - y[p]) * (line - x[p])) / (x[q] - x[p]);
          [from, to] = [Math.min(from, cut), Math.max(to, cut)];
        }
        if (to > from) pieces.push([from, to]);
      }
      pieces.sort((a, b) => a[0] - b[0]);
      let [end, open] = [-reach, 0];
      for (const [from, to] of [...pieces, [reach, reach]]) {
        if (from > end) open += Math.min(from, reach) - end;
        end = Math.min(reach, Math.max(end, to));
      }
      most = Math.max(most, open);
    }
  }
  return { open: most, bend };
}

/** Whether a camera draws this mesh. A parent that is switched off hides it too. The layers count on the mesh itself alone. */
const isSeen = (mesh, camera) => stands(mesh) && mesh.layers.test(camera.layers);

/**
 * Measure each person with feet, at one moment. All lengths are in amos of a person of size 1. `unseen` names the meshes of feet, legs and bodies
 * near by that are not drawn. Two negative controls change what is drawn first: `shift` moves the feet ahead, and `lap` ends both lengths of a
 * trouser leg so far past the knee, whatever its bend.
 */
function measureFeet(life, { shift = 0, lap = null } = {}) {
  const layers = {}, unseen = [], eye = new THREE.Camera();
  const take = (o) => {
    const [, far, name] = /^har-habayis(-far)?: (\w+)$/.exec(o.name) ?? [];
    if (!o.isInstancedMesh || !name || !o.count) return;
    (layers[name] ??= []).push(o);
    // The far tier is drawn by other meshes: see `farDrawing`.
    if (!far && ['foot', 'leg', ...BODIES].includes(name) && !isSeen(o, eye)) unseen.push(o.name);
  };
  life.group.traverse(take);
  for (const mesh of farSources) if (!mesh.parent) take(mesh);
  const bodies = BODIES.flatMap((kind) => (layers[kind] ?? []).flatMap((mesh) => Array.from({ length: mesh.count }, (_, i) => {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(i, matrix);
    return { kind, mesh, matrix, isFar: mesh.name.startsWith('har-habayis-far'), at: new THREE.Vector3().setFromMatrixPosition(matrix), legs: [], feet: [] };
  }).filter((body) => body.matrix.elements[5])));
  const nearest = (list, x, y, z, reach) => {
    let best = null, least = reach;
    for (const body of list) {
      const away = Math.hypot(body.at.x - x, body.at.z - z) + 0.25 * Math.abs(body.at.y - y);
      if (away < least) [best, least] = [body, away];
    }
    return best;
  };
  for (const mesh of layers.leg ?? []) for (let i = 0; i + 3 < mesh.count; i += 4) {
    const legs = [0, 1, 2, 3].map((k) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i + k, m); return m; });
    if (!legs[0].elements[5] && !legs[0].elements[4]) continue;
    const mid = new THREE.Vector3().setFromMatrixPosition(legs[1]).add(new THREE.Vector3().setFromMatrixPosition(legs[3])).multiplyScalar(0.5);
    const body = nearest(bodies, mid.x, mid.y, mid.z, 1.6);
    assert.ok(body && !body.legs.length, `trouser legs at ${mid.toArray().map((n) => n.toFixed(1))} belong to nobody`);
    body.legs = legs;
    body.tube = tubeOf(mesh.geometry);
    body.legMesh = mesh;
  }
  const people = [];
  const [v, inverse, foot] = [new THREE.Vector3(), new THREE.Matrix4(), new THREE.Matrix4()];
  for (const mesh of layers.foot ?? []) {
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i + 1 < mesh.count; i += 2) {
      const pair = [0, 1].map((k) => {
        mesh.getMatrixAt(i + k, foot);
        if (shift) {
          const ahead = new THREE.Vector3(foot.elements[8], 0, foot.elements[10]).normalize().multiplyScalar(shift * (k ? -1 : 1));
          foot.premultiply(new THREE.Matrix4().makeTranslation(ahead));
        }
        return foot.clone();
      });
      if (!pair[0].elements[0] && !pair[0].elements[2]) continue;
      const mid = [12, 13, 14].map((e) => (pair[0].elements[e] + pair[1].elements[e]) / 2);
      const body = nearest(bodies, ...mid, 1.6);
      assert.ok(body, `two feet at ${mid.map((n) => n.toFixed(1))} belong to nobody`);
      assert.ok(!body.feet.length, `the ${body.kind} at ${body.at.toArray().map((n) => n.toFixed(1))} has four feet`);
      body.feet = pair;
      const person = { kind: body.kind, at: body.at, isFar: body.isFar, tall: body.matrix.elements[5], trousers: body.legs.length > 0, rise: Math.abs(pair[0].elements[13] - pair[1].elements[13]), out: -9, peek: -9, bare: -9, ankle: 0, knee: 0, bend: 0, colour: null };
      if (mesh.instanceColor) person.colour = new THREE.Color().fromBufferAttribute(mesh.instanceColor, i);
      const size = Math.hypot(body.matrix.elements[4], body.matrix.elements[5], body.matrix.elements[6]);
      inverse.copy(body.matrix).invert();
      if (!person.trousers) {
        const outline = outlineOf(body.mesh.geometry);
        const step = inverse.clone();
        for (const each of pair) {
          let sole = 9;
          const local = step.clone().multiply(each);
          for (let k = 0; k < position.count; k++) {
            v.fromBufferAttribute(position, k).applyMatrix4(local);
            const beyond = Math.hypot(v.x, v.z) - clothAt(outline, v.x, v.y, v.z);
            sole = Math.min(sole, v.y);
            // The toes are as high as this. They may show in front of the hem, and nothing above them may come through the cloth.
            if (v.y > outline.low + 0.12) person.out = Math.max(person.out, beyond);
            else person.peek = Math.max(person.peek, beyond);
          }
          person.bare = Math.max(person.bare, outline.low - sole);
        }
      } else {
        // Each leg is two tubes, thigh and shin. The top of the foot has to be inside of the shin, the shin has to meet the thigh, and the thigh the body.
        mesh.geometry.computeBoundingBox();
        const top = mesh.geometry.boundingBox.max.y;
        const ankle = new THREE.Vector3();
        let n = 0;
        for (let k = 0; k < position.count; k++) if (position.getY(k) > top - 0.005) { ankle.add(v.fromBufferAttribute(position, k)); n++; }
        ankle.divideScalar(n);
        const [[y0, r0], [y1]] = body.tube;
        for (const [k, each] of pair.entries()) {
          const [thigh, shin] = [body.legs[k * 2], body.legs[k * 2 + 1]];
          const seat = v.copy(ankle).applyMatrix4(each).applyMatrix4(inverse.copy(shin).invert());
          // Across the tube 1 is the cloth, and along it 0 is the cuff and 1 is the knee.
          person.ankle = Math.max(person.ankle, Math.hypot(seat.x, seat.z) / r0, seat.y < y0 + 0.02 ? 9 : 0);
          if (lap !== null) {
            const { at } = kneeOf(thigh, shin, body.tube);
            for (const [part, stays, ends] of [[thigh, y1, y0], [shin, y0, y1]]) {
              const fixed = new THREE.Vector3(0, stays, 0).applyMatrix4(part), long = new THREE.Vector3(0, ends, 0).applyMatrix4(part).distanceTo(fixed);
              const column = new THREE.Vector3().setFromMatrixColumn(part, 1).multiplyScalar((at.distanceTo(fixed) + lap * size) / long);
              fixed.addScaledVector(column, -stays);
              for (const [k, axis] of ['x', 'y', 'z'].entries()) [part.elements[4 + k], part.elements[12 + k]] = [column[axis], fixed[axis]];
            }
          }
          const { open, bend } = kneeOpening(body.legMesh.geometry, thigh, shin, body.tube, size);
          person.knee = Math.max(person.knee, open / size);
          person.bend = Math.max(person.bend, bend);
          const hip = new THREE.Vector3(0, y1, 0).applyMatrix4(thigh).applyMatrix4(inverse.copy(body.matrix).invert());
          person.hip = Math.max(person.hip ?? -9, Math.hypot(hip.x, hip.z) - clothAt(outlineOf(body.mesh.geometry), hip.x, hip.y, hip.z));
        }
      }
      people.push(person);
    }
  }
  return { people, bodies, unseen };
}

/** In amos of a person of size 1. A foot is 27 cm long. Of the toes of a man 9 cm may show in front of his hem, and of those of a woman 7 cm. */
const LIMIT = { out: 0.02, peekMan: 0.18, peekWoman: 0.15, bare: 0.06, ankle: 0.6, knee: 1e-4, hip: -0.02 };
/** Dark cloth, which is hardly more red than blue. The skin of a bare foot is at least three times as red as blue, however dark it is. */
const isStocking = ({ r, g, b }) => 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.12 && r < b * 2.4;
const faultOf = (p) => {
  const cm = (n) => `${(n * 48).toFixed(0)} cm`;
  // P2 (AGENTS.md): on Har HaBayis the men are barefoot. Dark stockings belong to a woman or a girl, who wears a long dress without a sash or tzitzis.
  if (p.kind !== 'womanDress' && p.colour && isStocking(p.colour)) return `a ${p.tall < 0.8 ? 'girl' : 'woman'} in a ${p.kind}, not in a dress`;
  if (p.trousers) {
    if (p.kind === 'womanDress') return 'a woman in trousers';
    if (p.ankle > LIMIT.ankle) return `the ankle is outside of the cuff (${p.ankle.toFixed(2)} of its width)`;
    if (p.knee > LIMIT.knee) return `the trouser leg is ${(p.knee * 480).toFixed(1)} mm open at the front of the knee, which bends by ${((p.bend * 180) / Math.PI).toFixed(0)} degrees`;
    return p.hip > LIMIT.hip ? `the thigh starts ${cm(p.hip)} outside of the coat` : null;
  }
  if (p.kind === 'shirt') return 'a shirt with bare feet and no trousers';
  if (p.out > LIMIT.out) return `the foot comes ${cm(p.out)} through the cloth`;
  const peek = p.kind === 'womanDress' ? LIMIT.peekWoman : LIMIT.peekMan;
  if (p.peek > peek) return `the foot is ${cm(p.peek)} in front of the hem`;
  if (p.bare > LIMIT.bare) return `the hem hangs ${cm(p.bare)} above the sole`;
  if (p.kind === 'womanDress' && p.colour && !isStocking(p.colour)) return 'the stockings of a woman are not dark';
  return null;
};

/**
 * People far off are not drawn by the meshes that say where their parts are, and those meshes are not in the scene. The app writes all of them
 * into two meshes. Count the feet and the bodies that these two meshes draw for `camera`, and the parts of which a corner is missing there.
 * Beyond 160 m a person is one small shape without feet, which has to reach the ground.
 */
function farDrawing(life, camera) {
  const drawn = new Set(), v = new THREE.Vector3(), place = new THREE.Matrix4(), key = ({ x, y, z }) => [x, y, z].map(Math.fround).join();
  const parts = farSources.flatMap((mesh) => {
    const [, tier, name] = /^har-habayis-(far|tiny): (\w+)$/.exec(mesh.name);
    return mesh.count && (tier === 'tiny' || ['foot', 'leg', ...BODIES].includes(name)) ? [{ mesh, tier, name }] : [];
  });
  life.group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.name.startsWith('har-habayis-far: ') || !isSeen(o, camera)) return;
    const { index, attributes: { position }, drawRange: { start, count } } = o.geometry;
    for (let i = start; i < start + count; i++) drawn.add(key(v.fromBufferAttribute(position, index.getX(i))));
  });
  const found = { feet: 0, bodies: 0, lost: 0, floating: 0 };
  for (const { mesh, tier, name } of parts) {
    const { index, attributes: { position } } = mesh.geometry;
    let low = Infinity;
    for (let k = 0; k < index.count; k++) low = Math.min(low, position.getY(index.getX(k)));
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, place);
      if (!place.elements[5] && !place.elements[4]) continue;
      if (tier === 'tiny' && low > 0.2) found.floating++;
      let whole = true;
      for (let k = 0; whole && k < index.count; k++) whole = drawn.has(key(v.fromBufferAttribute(position, index.getX(k)).applyMatrix4(place)));
      if (!whole) found.lost++;
      else if (name === 'foot') found.feet++;
      else if (name !== 'leg') found.bodies++;
    }
  }
  return found;
}

async function guardFeet() {
  console.log('\n=== 1. The feet of the crowd stay in its clothes ===');
  const vite = await moduleServer();
  const { buildHarHabayisLife } = await vite.ssrLoadModule('/src/builders/harHabayisLife.ts');
  const { HAR_HABAYIS_STATIONS, HAR_HABAYIS_VIEWS } = await vite.ssrLoadModule('/src/data/harHabayisLife.ts');
  const paint = new THREE.MeshStandardMaterial();
  paint.userData.tileMeters = [1, 1];
  // Every instanced mesh sets its matrices when it is made, so this finds also those that never come into the scene.
  const made = new Set(), { setMatrixAt } = THREE.InstancedMesh.prototype;
  THREE.InstancedMesh.prototype.setMatrixAt = function (...at) { made.add(this); return setMatrixAt.apply(this, at); };
  const life = buildHarHabayisLife(new Proxy({}, { get: () => paint }));
  THREE.InstancedMesh.prototype.setMatrixAt = setMatrixAt;
  farSources = [...made].filter(({ name }) => /^har-habayis-(far|tiny): \w+$/.test(name));
  assert.ok(farSources.some(({ name }) => name === 'har-habayis-far: foot'), 'the feet of the far tier have another name now');
  /** The Metzora sets his right foot over the threshold of the Azarah on purpose (Negaim 14:8). He is the only one, and he stands still. */
  const isMetzora = (p, era) => {
    const [x, , z] = HAR_HABAYIS_VIEWS[era]?.har_metzora_nikanor?.target ?? HAR_HABAYIS_STATIONS.find(({ id }) => id === 'har_metzora_nikanor').anchorAmos;
    return p.kind !== 'womanDress' && Math.hypot(p.at.x - x, p.at.z - z) < 2.5;
  };
  const place = (p) => `${p.kind} at ${p.at.toArray().map((n) => n.toFixed(1)).join(', ')}`;
  // From four sides, 130 m away, everybody comes at one time or another into the band from 70 to 160 m, where the far tier has legs and feet.
  const farViews = [[130, 45, 0], [0, 45, 130], [-130, 45, 0], [0, 45, -130]].map((pos) => {
    const camera = new THREE.PerspectiveCamera(50, 390 / 844, 0.1, 5000);
    camera.position.set(...pos);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    // The app takes the distance of a person from the near plane. For the rest this camera sees everybody, also beside and behind it.
    const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    return { camera, frustum: Object.assign(frustum, { intersectsSphere: () => true, intersectsBox: () => true, containsPoint: () => true }) };
  });
  try {
    for (const era of ERAS ?? ['bayis_shlishi', 'bayis_sheni', 'bayis_rishon', 'bayis_sheni_ezra', 'shiloh', 'mishkan', 'givon']) {
      await check(`${era}: no foot leaves its garment, at four qualities, over whole steps and on stairs`, async () => {
        life.setEra(era);
        const seen = new Map(), faults = new Map();
        let onStairs = 0, far = 0, farFeet = 0, farBodies = 0, knees = 0, deepest = 0, girls = 0;
        const look = (when) => {
          const { people, unseen } = measureFeet(life);
          assert.deepEqual(unseen, [], `${when}: these parts have people in them, and no camera draws them`);
          for (const p of people) {
            const key = p.kind + (p.trousers ? ' in trousers' : '');
            seen.set(key, (seen.get(key) ?? 0) + 1);
            if (p.isFar) far++;
            if (p.trousers) { knees += 2; deepest = Math.max(deepest, p.bend); }
            if (p.kind === 'womanDress' && p.tall < 0.8) girls++;
            if (p.rise > 0.3) onStairs++;
            const fault = isMetzora(p, era) ? null : faultOf(p);
            if (fault && !faults.has(fault)) faults.set(fault, `${place(p)}, ${when}: ${fault}`);
          }
        };
        for (const quality of ['low', 'ultra_low', 'medium', 'high']) {
          life.setQuality(quality);
          const dense = quality === 'low' ? 44 : 8;
          // A whole step takes about a second, so the first moments show every phase of it. The later ones bring everyone to every part of his way.
          for (let i = 0; i < dense; i++) { life.update(20 + i * 0.03); look(`${quality}, step ${i}`); }
          for (let i = 0; i < dense * 5; i++) { life.update(i * 1.37); look(`${quality}, second ${(i * 1.37).toFixed(1)}`); }
          // The same from far off: whole steps, and everyone in every part of his way.
          for (let i = 0; i < dense; i++) {
            const at = i % 2 ? 20 + i * 0.05 : i * 6.1, { camera, frustum } = farViews[(i >> 1) % 4];
            life.updateForView(at, frustum, camera, 844, camera.position);
            const when = `${quality}, second ${at.toFixed(1)}, 130 m away`;
            look(when);
            const { feet, bodies, lost, floating } = farDrawing(life, camera);
            [farFeet, farBodies] = [farFeet + feet, farBodies + bodies];
            assert.equal(lost, 0, `${when}: ${lost} feet, legs or bodies are not in what is drawn`);
            assert.equal(floating, 0, `${when}: ${floating} small bodies end above the ground`);
          }
        }
        assert.equal(faults.size, 0, [...faults.values()].join('\n'));
        const modern = era === 'bayis_shlishi';
        assert.equal([...seen.keys()].some((key) => key.endsWith('in trousers')), modern, modern ? 'nobody wears trousers' : 'someone wears trousers in an ancient era');
        assert.ok(seen.get('womanDress') > 0, 'there are no women to check');
        assert.ok(far > 100 && farFeet >= far * 2 && farBodies > far, `only ${far} views of somebody far off, with ${farFeet} feet and ${farBodies} bodies`);
        if (era === 'bayis_sheni' || modern) assert.ok(onStairs >= 10, `only ${onStairs} views of somebody on stairs`);
        // The fault that the visitors saw: a stride of 0.56 amah on both sides under a garment that did not follow.
        life.setQuality('low');
        let caught = 0, walkers = 0;
        life.update(20);
        for (const p of measureFeet(life, { shift: 0.56 }).people) { walkers++; if (faultOf(p)) caught++; }
        assert.ok(caught > walkers * 0.9, `negative control: only ${caught} of ${walkers} people with detached feet were found`);
        // A mesh that is switched on but is on no layer of the camera is not drawn.
        const offLayer = (mesh, look) => { mesh.layers.disable(0); try { return look(); } finally { mesh.layers.enable(0); } };
        const feetNearBy = life.group.getObjectByName('har-habayis: foot');
        assert.deepEqual(offLayer(feetNearBy, () => measureFeet(life).unseen), ['har-habayis: foot'], 'negative control: feet near by that are on no layer were not found');
        const { camera, frustum } = farViews[0], masked = [];
        life.updateForView(20, frustum, camera, 844, camera.position);
        const whole = farDrawing(life, camera);
        assert.ok(whole.lost === 0 && whole.feet > 0 && whole.bodies > 0, `far off, ${whole.lost} parts are lost, with ${whole.feet} feet and ${whole.bodies} bodies`);
        for (const [name, part] of [['cloth', 'bodies'], ['props', 'feet']]) {
          const mesh = life.group.getObjectByName(`har-habayis-far: ${name}`), found = offLayer(mesh, () => farDrawing(life, camera));
          assert.ok(found.lost >= whole[part] && found[part] < whole[part], `negative control: without the layer of the far ${name}, ${found[part]} of ${whole[part]} ${part} count as drawn, and ${found.lost} parts as lost`);
          masked.push(`${found.lost} parts of the far ${name}`);
        }
        assert.deepEqual(farDrawing(life, camera), whole, 'the controls left something switched off');
        life.update(20);
        let gaps = '';
        if (modern) {
          assert.ok(deepest > 0.8, `no knee bends by more than ${((deepest * 180) / Math.PI).toFixed(0)} degrees`);
          // The fault of the first repair: both lengths of the leg ended 0.06 amah past the knee, and a knee that bent by more than 38 degrees came open.
          let widest = 0, open = 0;
          for (let i = 0; i < 30; i++) {
            life.update(20 + i * 0.033);
            for (const p of measureFeet(life, { lap: 0.06 }).people) if (p.trousers) { widest = Math.max(widest, p.knee); if (/open at the front of the knee/.test(faultOf(p) ?? '')) open++; }
          }
          assert.ok(open > 20 && widest * 0.48 > 0.01, `negative control: only ${open} open knees were found, up to ${(widest * 480).toFixed(1)} mm`);
          gaps = `; ${knees} knees without a gap, bent by up to ${((deepest * 180) / Math.PI).toFixed(0)} degrees, and the control found ${open} open ones, up to ${(widest * 480).toFixed(1)} mm`;
        }
        return `${[...seen].map(([key, n]) => `${n} ${key}`).join(', ')}; ${girls} girls, ${onStairs} on stairs, ${far} in the far tier with ${farFeet} feet in what is drawn; negative control found ${caught} of ${walkers}, and off their layer ${masked.join(' and ')}${gaps}`;
      });
    }
  } finally {
    life.dispose();
    await vite.close();
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// People and animals of the Avodah, and the city, under a full triangle budget
// ---------------------------------------------------------------------------------------------------------------------

/** Pictures and materials for builders in Node. Only shapes are measured here. */
function plainStock() {
  const plain = () => new THREE.DataTexture(new Uint8Array(64).fill(180), 4, 4);
  const stock = new Map();
  const library = new Proxy({}, {
    get: (_, name) => {
      if (typeof name !== 'string') return undefined;
      if (name === 'createLinkedVariant') return (source, options = {}) => ({ material: Object.assign(library[source].clone(), { name: options.name ?? source }), dispose() {} });
      if (!stock.has(name)) stock.set(name, Object.assign(new THREE.MeshStandardMaterial({ name, map: plain() }), { userData: { tileMeters: [1, 1] } }));
      return stock.get(name);
    },
  });
  const photos = new Proxy({ normalFromAlbedo: plain }, { get: (own, name) => own[name] ?? (typeof name === 'string' ? plain() : undefined) });
  return { library, photos };
}
const stands = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
const trianglesOf = (mesh) => {
  const { index, attributes: { position }, drawRange } = mesh.geometry;
  const corners = Math.min((index ?? position).count, Number.isFinite(drawRange.count) ? drawRange.count : Infinity);
  return (corners / 3) * (mesh.isInstancedMesh ? mesh.count : 1);
};
const isDrawn = (mesh) => mesh.visible && (mesh.layers.mask & 1) !== 0 && trianglesOf(mesh) > 0;
const pathOf = (o) => { const names = []; for (; o; o = o.parent) if (o.name) names.unshift(o.name); return names.slice(-4).join(' / '); };

/**
 * The parts that the scene shows and the app draws. A thing with copies for several distances is one part, and the app chooses one copy by its
 * layer. A copy that is chosen and at the same time switched off is a fault: nothing is drawn there.
 */
function drawnParts(roots) {
  const parts = new Set(), faults = [];
  const visit = (o) => {
    if (!o.visible) return;
    if (o.userData.detailErrors) {
      const chosen = o.children.filter((copy) => copy.isMesh && copy.layers.mask & 1);
      if (chosen.length > 1) faults.push(`${pathOf(o)}: ${chosen.length} copies are drawn at once`);
      if (chosen.some((copy) => !copy.visible)) faults.push(`${pathOf(o)}: the copy for this distance is switched off`);
      if (chosen.some(isDrawn)) parts.add(o);
      return;
    }
    if (o.isMesh && !o.userData.shadowOnly && isDrawn(o)) parts.add(o);
    for (const child of o.children) visit(child);
  };
  for (const root of roots) visit(root);
  return { parts, faults };
}
/** People and animals, by the group that stands for each of them. */
const BEINGS = /^(?:person of the service|kohen(?:: .*)?|kohen_gadol_\w+|owner|levi(?:: .*)?|korban_\w+|par_kohen_gadol|seir\w*_\w+)$/;
/** Each being with the box and the triangles of its body, without what it holds. */
function beingsOf(root) {
  const beings = [];
  root.traverse((o) => {
    if (!BEINGS.test(o.name) || !stands(o)) return;
    for (let up = o.parent; up; up = up.parent) if (BEINGS.test(up.name)) return;
    const box = new THREE.Box3();
    let triangles = 0;
    o.traverse((part) => {
      if (!part.isMesh || !stands(part) || part.userData.shadowOnly || /torch|flame|staff|mizrak|chalaf|held|blood/.test(part.name)) return;
      triangles += trianglesOf(part);
      box.union(new THREE.Box3().setFromObject(part));
    });
    beings.push({ name: o.name, box, triangles });
  });
  return beings;
}

/** A camera of the size of a phone, and a visibility set with a Temple in view that fills the whole triangle budget by itself. */
function crowdedSight(VisibilitySet, roots, templeTriangles = 400_000) {
  const scene = new THREE.Scene();
  const set = new VisibilitySet(scene, { shadowMap: { render() {}, autoUpdate: true, needsUpdate: true } });
  set.exact = true;
  const temple = new THREE.Group();
  temple.name = 'Heichal';
  // Exactly so many triangles: columns by rows, two in each.
  let rows = Math.floor(Math.sqrt(templeTriangles / 2));
  while ((templeTriangles / 2) % rows) rows--;
  // It is as big as a hill and it is behind everything, so every camera has it in view.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000, templeTriangles / 2 / rows, rows), new THREE.MeshBasicMaterial());
  wall.name = 'Heichal';
  temple.add(wall);
  scene.add(temple);
  set.add(temple);
  for (const { root, watch, only } of roots) {
    scene.add(root);
    if (watch) set.watchChildren(root);
    else set.add(only ?? root);
  }
  const camera = new THREE.PerspectiveCamera(50, 390 / 844, 0.1, 4500);
  const sun = new THREE.Vector3(0.4, 0.8, 0.4).normalize();
  return {
    set,
    look(pos, target, fov = 50) {
      camera.fov = fov;
      camera.position.set(...pos);
      camera.lookAt(...target);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      wall.quaternion.copy(camera.quaternion);
      wall.position.set(0, 0, -1800).applyQuaternion(camera.quaternion).add(camera.position);
      scene.updateMatrixWorld(true);
      // The set looks a little ahead of a camera that moves. The second time the camera stands still, so the picture is exact.
      for (let i = 0; i < 2; i++) set.update(camera, sun, 0.05, 844);
      return camera;
    },
  };
}

async function guardRites() {
  console.log('\n=== 2. Every person and animal of the Avodah is drawn, however full the triangle budget is ===');
  const vite = await moduleServer();
  const { warn } = console;
  console.warn = () => {};
  globalThis.window ??= {};
  try {
    const { VisibilitySet, TRIANGLE_BUDGETS } = await vite.ssrLoadModule('/src/engine/visibility.ts');
    const { AMAH } = await vite.ssrLoadModule('/src/data/dimensions.ts');
    const { buildAvodahSequences } = await vite.ssrLoadModule('/src/builders/avodahSequences.ts');
    const { AVODAH_SEQUENCES, DEFAULT_SEQUENCE_STATE, getSequenceForEra } = await vite.ssrLoadModule('/src/data/sequences.ts');
    const { library, photos } = plainStock();
    const kohanim = new THREE.Group().add(Object.assign(new THREE.Group(), { name: 'gadol' }).add(Object.assign(new THREE.Group(), { name: 'body' })));
    const service = buildAvodahSequences(library, photos, { kohanim });
    const sight = crowdedSight(VisibilitySet, [{ root: service.group, watch: true }, { root: service.eraGroup, watch: true }]);
    const roots = [service.group, service.eraGroup];
    /** Flames and staffs of the watch that nobody holds: farther than an arm from the drawn body of every person. */
    const looseProps = () => {
      const bodies = roots.flatMap(beingsOf).filter(({ triangles }) => triangles >= 60).map(({ box }) => box.expandByScalar(0.6));
      const loose = [], at = new THREE.Vector3();
      let flames = 0;
      const ask = (what) => { if (!bodies.some((box) => box.containsPoint(at))) loose.push(`${what} at ${at.toArray().map((n) => n.toFixed(1))} is in nobody's hand`); };
      for (const root of roots) root.traverse((o) => {
        if (!o.isMesh || !stands(o) || o.userData.shadowOnly) return;
        const { position, aSpot, aFlame } = o.geometry.attributes;
        if (/flame/.test(o.name)) {
          assert.ok(aSpot && aFlame, 'the flames have other attributes now');
          // The last number tells a flame from the light that it throws on the floor.
          for (let i = 0; i < aSpot.count; i++) if (!aFlame.getW(i)) { at.fromBufferAttribute(aSpot, i).applyMatrix4(o.matrixWorld); ask('a flame'); flames++; }
        } else if (/torch: parts|coals|shemiras_hamikdash: people of the service$/.test(o.name) && !o.parent.userData.detailErrors) {
          for (let i = 0; i < position.count; i += 7) { at.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld); ask(o.name); }
        }
      });
      if (flames < 2) loose.push(`only ${flames} flames in the night watch`);
      return loose;
    };
    const open = (sequenceId, stageIndex, era) => {
      const { stages } = getSequenceForEra(sequenceId, era), stage = stages[stageIndex];
      service.apply({ ...DEFAULT_SEQUENCE_STATE, ...stage.sceneState, active: true, sequenceId, stageIndex, realism: 'realistic' }, era);
      service.update(3);
      return stage;
    };
    /** The camera of the stage at its own place, near by, and farther back. */
    const views = ({ cameraAmos: { pos, target, fov } }) => [1, 0.5, 1.8, 3].map((away) => [pos.map((n, i) => (target[i] + (n - target[i]) * away) * AMAH), target.map((n) => n * AMAH), fov ?? 50]);
    /**
     * Everything that one stage loses. A budget of 1.5 million triangles, which nothing here fills, shows what is in the picture: what the walls
     * of the House or the edge of the picture hide is not a loss.
     */
    const lossesOf = (stage, qualities, faults = new Map()) => {
      const note = (what, when) => { if (!faults.has(what)) faults.set(what, `${stage.id}, ${when}: ${what}`); };
      for (const quality of qualities) {
        service.setQuality(quality);
        for (const [n, view] of views(stage).entries()) {
          if (n && TRIANGLE_BUDGETS[quality] > 400_000) break;
          sight.set.setTriangleBudget('ultra', false);
          sight.look(...view);
          const all = drawnParts(roots);
          sight.set.setTriangleBudget(quality, false);
          sight.look(...view);
          const now = drawnParts(roots);
          const { usedTotal, totalCap } = sight.set.getTriangleBudgetStats();
          totals.looks++;
          totals.most = Math.max(totals.most, usedTotal);
          if (TRIANGLE_BUDGETS[quality] < 400_000) { totals.phone++; if (usedTotal > totalCap) totals.full++; }
          const when = `${quality}, camera at ${view[0].map((x) => x.toFixed(1))}`;
          for (const fault of [...all.faults, ...now.faults]) note(fault, when);
          for (const part of all.parts) if (!now.parts.has(part)) note(`${pathOf(part)} is left out`, when);
        }
      }
      return faults;
    };
    let totals;

    for (const era of ERAS ?? ['bayis_shlishi', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_rishon', 'mishkan', 'shiloh', 'givon']) await check(`${era}: tamid, Yom Kippur and all korbanos keep their people, animals and vessels at five qualities`, async () => {
      sight.set.setEra(era);
      totals = { looks: 0, most: 0, phone: 0, full: 0 };
      const faults = new Map(), beings = {};
      let stages = 0;
      for (const id of Object.keys(AVODAH_SEQUENCES)) for (let index = 0; index < getSequenceForEra(id, era).stages.length; index++) {
        const stage = open(id, index, era);
        await new Promise((next) => setImmediate(next));
        stages++;
        // The set takes up what is new in the scene over the next few frames.
        for (let frame = 0; frame < 4; frame++) sight.look(...views(stage)[0]);
        lossesOf(stage, ['ultra_low', 'low', 'medium', 'high', 'ultra'], faults);
        for (const { name, triangles } of roots.flatMap(beingsOf)) {
          const kind = name.replace(/:.*/, '');
          beings[kind] = (beings[kind] ?? 0) + 1;
          if (triangles < 60) faults.set(name, `${id} · ${stage.id}: ${name} has no body`);
        }
        // Each flame and each staff of the night watch is in somebody's hand.
        if (stage.id === 'daily_night_watch') for (const loose of looseProps()) faults.set(loose, `${stage.id}: ${loose}`);
        if (id === 'korban_olah' && index === 0) assert.ok(roots.flatMap(beingsOf).some(({ name }) => /^korban_/.test(name)), 'Semichah has no animal');
      }
      assert.equal(faults.size, 0, `${[...faults.values()].slice(0, 12).join('\n')}\n${faults.size} faults`);
      assert.ok(totals.full > totals.phone * 0.7, `the budget was full in only ${totals.full} of ${totals.phone} views on a phone`);
      return `${stages} stages, ${totals.looks} views, up to ${Math.round(totals.most / 1000)}k triangles wanted; over the cap in ${totals.full} of ${totals.phone} views on a phone; ${Object.entries(beings).map(([kind, n]) => `${n} ${kind}`).join(', ')}`;
    });

    await check('the soot, the fire and all vessels are drawn at the same distances in WebGL and in WebGPU', async () => {
      const { buildSacredVessels } = await vite.ssrLoadModule('/src/builders/sacredVessels.ts');
      const { createAltarFireSystem } = await vite.ssrLoadModule('/src/materials/shaders.ts');
      /** What of the vessels is drawn from each distance, when the renderer has added `suffix` to the name of each material. */
      const drawnWith = (suffix) => {
        const { group } = buildSacredVessels(library), { object: fire } = createAltarFireSystem(1.9), names = [];
        // It burns on the Mizbeach, as in main.ts.
        fire.position.set(-9, 5, 0);
        group.add(fire);
        const renamed = new Map(), rename = (material) => {
          if (!renamed.has(material)) renamed.set(material, Object.assign(material.clone(), { name: `${material.name}${suffix}` }));
          return renamed.get(material);
        };
        group.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(rename) : rename(o.material); });
        const { set, look } = crowdedSight(VisibilitySet, [{ root: group }]);
        set.setEra('bayis_shlishi');
        set.setTriangleBudget('low', false);
        for (const away of [15, 60, 120, 200, 259, 262, 300, 450, 860]) {
          look([away * 0.6 - 9, 9 + away * 0.35, away * 0.72], [-9, 9, 0]);
          names.push([away, new Map([...drawnParts([group]).parts].map((part) => {
            const mesh = part.userData.detailErrors ? part.children.find(isDrawn) : part;
            return [part.id - group.id, `${pathOf(part)} · ${[mesh.material].flat()[0].name.replace(suffix, '')} · ${trianglesOf(mesh)}`];
          }))]);
        }
        return names;
      };
      const difference = (one, two) => one.flatMap(([away, parts], i) => {
        const [mine, other] = [[...parts.values()].sort(), [...two[i][1].values()].sort()];
        return mine.join('\n') === other.join('\n') ? [] : [`${away} m: ${[...mine.filter((part) => !other.includes(part)), ...other.filter((part) => !mine.includes(part))].slice(0, 3).join(', ')}`];
      });
      const plain = drawnWith('');
      for (const [away, parts] of plain) for (const part of ['Makom HaMa’arachah soot', 'altar-fire']) assert.ok([...parts.values()].some((name) => name.includes(part)), `${part} is not drawn from ${away} m`);
      assert.deepEqual(difference(plain, drawnWith(' [TSL]')), [], 'WebGPU draws other parts than WebGL');
      // A name that the engine does not know changes what is drawn, and the comparison finds it.
      assert.ok(difference(plain, drawnWith(' [other]')).some((text) => /soot/.test(text)), 'negative control: a soot with an unknown name was not missed');
      return `${plain.length} distances from ${plain[0][0]} to ${plain.at(-1)[0]} m, ${plain[0][1].size} parts near by and ${plain.at(-1)[1].size} from the last one`;
    });

    await check('negative controls: a hidden copy, and a budget that may leave out anything, are both found', () => {
      sight.set.setEra('bayis_shlishi');
      totals = { looks: 0, most: 0, phone: 0, full: 0 };
      const korban = open('korban_olah', 0, 'bayis_shlishi');
      for (let frame = 0; frame < 4; frame++) sight.look(...views(korban)[0]);
      assert.equal(lossesOf(korban, ['low']).size, 0);
      const hidden = [];
      for (const root of roots) root.traverse((o) => { if (o.userData.detailErrors) for (const copy of o.children.slice(1)) if (copy.visible) { copy.visible = false; hidden.push(copy); } });
      const switchedOff = lossesOf(korban, ['low']);
      for (const copy of hidden) copy.visible = true;
      assert.ok([...switchedOff.keys()].some((fault) => /korban_olah.*switched off/.test(fault)), 'the hidden copies of the bull were not found');
      const { maySpare } = sight.set;
      assert.equal(typeof maySpare, 'function', 'the rule of the visibility set for what may be left out has another name now');
      sight.set.maySpare = () => true;
      const leftOut = lossesOf(korban, ['low']);
      delete sight.set.maySpare;
      assert.ok([...leftOut.keys()].some((fault) => /korban_olah.*left out/.test(fault)) && [...leftOut.keys()].some((fault) => /semichah:person.*left out/.test(fault)), 'the lost bull and Kohanim were not found');
      return `${switchedOff.size} hidden copies and ${leftOut.size} parts left out were found`;
    });
  } finally {
    console.warn = warn;
    await vite.close();
  }
}

/** Where the quarters of Yerushalayim lie round Har HaBayis, in metres. */
const QUARTERS = {
  'Upper City': { x: [-900, -260], z: [-150, 620] },
  'Lower City and Ir David': { x: [-230, 130], z: [255, 720] },
  Bezetha: { x: [-420, 260], z: [-900, -250] },
};
const HOUSES = /house|villa|mansion/;
/** What a phone may leave out from afar. */
const SMALL_THINGS = /aliyah-laregel|pilgrim|mikvaos-merged|tabernae|two-hole-covers|lamp|wick|stall|roses/i;
const WALLS = /wall|herodian-stone|towers-and-gates/;

/** Every house of the city that stands in the picture, and every wall, with whether the app draws it. */
function cityCensus(root, camera) {
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const census = Object.fromEntries([...Object.keys(QUARTERS), 'walls'].map((name) => [name, { wanted: 0, drawn: 0 }]));
  let triangles = 0;
  const [at, place, box] = [new THREE.Vector3(), new THREE.Matrix4(), new THREE.Box3()];
  root.traverse((o) => {
    if (!o.isMesh || !stands(o)) return;
    const drawn = isDrawn(o);
    if (drawn) triangles += trianglesOf(o);
    if (WALLS.test(o.name) && !HOUSES.test(o.name)) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      if (o.isInstancedMesh && !o.boundingBox) o.computeBoundingBox();
      if (!frustum.intersectsBox(box.copy(o.isInstancedMesh ? o.boundingBox : o.geometry.boundingBox).applyMatrix4(o.matrixWorld))) return;
      census.walls.wanted++;
      if (drawn) census.walls.drawn++;
    } else if (HOUSES.test(o.name) && o.isInstancedMesh) for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, place);
      at.setFromMatrixPosition(place).applyMatrix4(o.matrixWorld);
      if (!frustum.containsPoint(at)) continue;
      for (const [name, { x, z }] of Object.entries(QUARTERS)) if (at.x > x[0] && at.x < x[1] && at.z > z[0] && at.z < z[1]) {
        census[name].wanted++;
        if (drawn) census[name].drawn++;
      }
    }
  });
  return { census, triangles };
}
/** Views from the air on a phone: south-east, south and east of the mount, 650 to 900 m away. */
const FROM_THE_AIR = [[480, 430, 560], [60, 420, 820], [420, 340, 380], [560, 380, 180]].map((pos) => [pos, [0, -10, 30], 55]);

async function guardCity() {
  console.log('\n=== 3. Yerushalayim stays in the view from the air on a phone ===');
  const vite = await moduleServer();
  const { warn } = console;
  console.warn = () => {};
  let city;
  try {
    const { VisibilitySet, TRIANGLE_BUDGETS, SKYLINE_SHARE, registerPatches } = await vite.ssrLoadModule('/src/engine/visibility.ts');
    const { buildJerusalemCity } = await vite.ssrLoadModule('/src/builders/jerusalemCity.ts');
    const { sourceIdOf } = await vite.ssrLoadModule('/src/engine/sourceTags.ts');
    const { library } = plainStock();
    let sight = null;
    city = buildJerusalemCity(new Proxy(library, { get: (own, key) => (key === 'linkClone' ? () => () => {} : own[key]) }), {
      // As in main.ts: what loads later joins the visibility set by itself.
      onModernReady: (part) => sight?.set.add(part),
    });
    city.setExistingPlatform(false);
    city.setQuality('low');
    // Bayis Sheni alone takes 235 000 triangles of the 320 000 of a phone, and all of the 180 000 of a weak one.
    sight = crowdedSight(VisibilitySet, [{ root: city.group, only: city.quarters }], 275_000);
    const visit = async (era, quality) => {
      city.setQuality(quality);
      city.setEra(era);
      await city.ready;
      sight.set.setEra(era);
      sight.set.setTriangleBudget(quality, false);
      city.group.updateMatrixWorld(true);
      // The set takes up what is new in the scene over the next few frames.
      for (let frame = 0; frame < 4; frame++) look(FROM_THE_AIR[0]);
    };
    const look = ([pos, target, fov]) => {
      city.update(1, new THREE.Vector3(...pos));
      return sight.look(pos, target, fov);
    };
    for (const era of ['bayis_sheni', 'bayis_sheni_ezra', 'bayis_rishon', 'bayis_shlishi']) await check(`${era}: walls and quarters are drawn at low and ultra_low, 650 to 900 m away`, async () => {
      const notes = [];
      for (const quality of ['low', 'ultra_low']) {
        await visit(era, quality);
        const total = {};
        let [most, parts] = [0, 0];
        for (const view of FROM_THE_AIR) {
          // A budget that nothing fills shows what is in the picture. Only crowds, stalls and lamps may be missing on a phone.
          sight.set.setTriangleBudget('ultra', false);
          look(view);
          const all = drawnParts([city.group]);
          sight.set.setTriangleBudget(quality, false);
          const { census, triangles } = cityCensus(city.group, look(view));
          const now = drawnParts([city.group]);
          for (const part of all.parts) assert.ok(now.parts.has(part) || SMALL_THINGS.test(pathOf(part)), `${quality}, camera at ${view[0]}: ${pathOf(part)} is left out, with ${Math.round(triangles)} triangles of the city drawn`);
          parts = Math.max(parts, now.parts.size);
          most = Math.max(most, triangles);
          for (const [name, { wanted, drawn }] of Object.entries(census)) {
            assert.equal(drawn, wanted, `${quality}, camera at ${view[0]}: only ${drawn} of ${wanted} ${name === 'walls' ? 'walls' : `houses of ${name}`} are drawn`);
            total[name] = Math.max(total[name] ?? 0, drawn);
          }
        }
        if (era === 'bayis_sheni') for (const [name, least] of [['Upper City', 15], ['Lower City and Ir David', 15], ['Bezetha', 15], ['walls', 4]]) assert.ok(total[name] >= least, `${quality}: ${name} has only ${total[name]}`);
        assert.ok(most > 4000, `${quality}: the city has only ${most} triangles`);
        const share = TRIANGLE_BUDGETS[quality] * SKYLINE_SHARE;
        assert.ok(most <= share * 1.35, `${quality}: the city takes ${Math.round(most)} triangles, far more than its share of ${Math.round(share)}`);
        notes.push(`${quality}: ${parts} meshes, ${Object.entries(total).map(([name, n]) => `${n} ${name}`).join(', ')}, ${Math.round(most / 1000)}k triangles`);
      }
      return notes.join('\n        ');
    });

    const sumOf = (list) => list.reduce((sum, n) => sum + n, 0);
    const quad = [-1, -1, 0, 1, -1, 0, 1, 1, 0].flatMap((n) => n * 12), paint = new THREE.MeshBasicMaterial();
    /** A city with parts of so many triangles, each at so many metres, behind a Temple that fills the budget alone, unless told otherwise. */
    const cityOf = (tier, sizes, { temple = 330_000, crowd = false, trees = false } = {}) => {
      const root = Object.assign(new THREE.Group(), { name: 'jerusalem-city' });
      for (const [i, [triangles, away]] of sizes.entries()) {
        const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(quad, 3)).setIndex(new THREE.BufferAttribute(new Uint32Array(triangles * 3).map((_, k) => k % 3), 1));
        const part = Object.assign(new THREE.Mesh(geometry, paint), { name: `city-part-${i}` });
        part.position.set((i % 5 - 2) * 9, 0, -away);
        // People and stalls at the end of the list. The budget may leave them out.
        if (crowd && i === sizes.length - 1) part.name = 'pilgrim-crowd';
        root.add(part);
      }
      const { set, look } = crowdedSight(VisibilitySet, [{ root }], temple);
      if (trees) {
        const grove = new THREE.Object3D(), box = new THREE.Box3(new THREE.Vector3(-20, 0, -320), new THREE.Vector3(20, 8, -300)), ball = box.getBoundingSphere(new THREE.Sphere());
        registerPatches(grove, [{ box, spheres: [ball, ball] }], [0, 1], () => {}, { bucket: 2, levelTris: [40, 4], patchCounts: [100], maxDistances: [60, Infinity] });
        root.parent.add(grove);
        set.add(grove);
      }
      set.setTriangleBudget(tier, false);
      // The set found the wall of the Temple at the origin, so the camera has to look at that place.
      look([0, 0, 20], [0, 0, -100], 60);
      return Object.assign(root.children.filter((part) => isDrawn(part) && part.name !== 'pilgrim-crowd').map(trianglesOf), { stats: { ...set.getTriangleBudgetStats() } });
    };

    await check('the city keeps its share of the budget, however its parts are cut, and takes no part that it could spare', () => {
      let seed = 7;
      const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      let cases = 0, spared = 0;
      for (const tier of ['ultra_low', 'low']) {
        const share = Math.round(TRIANGLE_BUDGETS[tier] * SKYLINE_SHARE);
        const parts = (...sizes) => sizes.map((size, i) => [Math.round(size * share), 250 + 90 * i]);
        // The review of the first rule found the first of these: it dropped the two big parts and kept 2000 triangles.
        const cities = [parts(0.04, 0.96, 1.19), parts(1.19, 0.96, 0.04), parts(0.5, 0.5, 0.5), parts(1.9, 0.2), parts(0.2, 1.9), parts(0.3, 0.3), parts(1, 1, 1)];
        for (let i = 0; i < 40; i++) cities.push(Array.from({ length: 2 + Math.floor(chance() * 9) }, () => [Math.round((0.02 + chance() ** 2 * 1.9) * share), 220 + chance() * 700]));
        for (const city of cities) {
          const all = city.reduce((sum, [triangles]) => sum + triangles, 0), kept = cityOf(tier, city), sum = kept.reduce((a, b) => a + b, 0);
          const told = `${tier}, a city of ${city.map(([triangles, away]) => `${triangles} at ${Math.round(away)} m`).join(', ')}`;
          assert.ok(sum >= Math.min(all, share), `${told}: only ${sum} triangles are drawn, and its share is ${share}`);
          for (const triangles of kept) assert.ok(sum - triangles < share, `${told}: it draws parts of ${kept.join(', ')} triangles, and one of ${triangles} more than its share of ${share} needs`);
          cases++;
          spared += all - sum;
        }
      }
      return `${cases} cities; ${Math.round(spared / cases / 1000)}k triangles beyond the share were left out on average`;
    });

    await check('a part of the city with more than twice its share stays if it fits beside the Temple, and goes if it does not', () => {
      const notes = [], faults = [], ask = (right, told) => { if (!right) faults.push(told); };
      // The big part fits the cap as soon as the small one goes. Without the big one the city has less than its share.
      for (const [tier, temple, big, small] of [['ultra_low', 70_200, 108_000, 4_500], ['low', 124_800, 192_000, 8_000]]) {
        const cap = TRIANGLE_BUDGETS[tier], share = Math.round(cap * SKYLINE_SHARE);
        assert.ok(big > 2 * share && small < share && temple + big <= cap && temple + big + small > cap, `${tier}: the numbers of this check do not fit the budget now`);
        for (const [order, sizes] of [['big part nearer', [big, small]], ['big part farther', [small, big]]]) for (const [also, more] of [['', {}], [' and trees', { trees: true }], [' and a crowd', { crowd: true }]]) {
          const parts = [...sizes, ...(more.crowd ? [6_000] : [])].map((triangles, i) => [triangles, 250 + 90 * i]);
          const kept = cityOf(tier, parts, { temple, ...more }), sum = sumOf(kept), told = `${tier}, a Temple of ${temple}${also}, ${order}`;
          ask(sum >= share, `${told}: the city keeps ${sum} triangles, and its share is ${share}`);
          if (sum < share) continue;
          ask(kept.length === 1 && sum === big, `${told}: parts of ${kept.join(', ')} triangles stay, and only that of ${big} has to`);
          ask(kept.stats.usedTotal <= cap && kept.stats.usedTotal >= temple + big, `${told}: ${kept.stats.usedTotal} triangles are drawn, and the cap is ${cap}`);
        }
        notes.push(`${tier}: ${big} of ${big + small} stay beside a Temple of ${temple}, in both orders, with and without trees and a crowd`);
        // The other side of the rule: 200 triangles more in the Temple, and the big part does not fit whatever else goes. It yields, and the small one stays.
        const full = cap - big + 200;
        for (const sizes of [[big, small], [small, big]]) {
          const kept = cityOf(tier, sizes.map((triangles, i) => [triangles, 250 + 90 * i]), { temple: full });
          ask(kept.length === 1 && sumOf(kept) === small, `${tier}: beside a Temple of ${full} a part of ${big} passes the cap of ${cap}, so it has to go, and the small one has room`);
        }
      }
      // Any city beside any Temple. A part that is not too big, or that fits by itself, counts towards the share.
      let seed = 11, cases = 0, fits = 0;
      const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (const tier of ['ultra_low', 'low']) for (let i = 0; i < 120; i++) {
        const cap = TRIANGLE_BUDGETS[tier], share = Math.round(cap * SKYLINE_SHARE), temple = Math.round((0.2 + chance() * 0.9) * cap / 200) * 200;
        const sizes = Array.from({ length: 1 + Math.floor(chance() * 5) }, () => [Math.round((0.02 + chance() ** 2 * 3) * share), 220 + chance() * 700]);
        const all = sizes.map(([triangles]) => triangles), room = (triangles) => triangles <= 2 * share || temple + triangles <= cap;
        const kept = cityOf(tier, sizes, { temple }), sum = sumOf(kept), told = `${tier}, a Temple of ${temple}, a city of ${sizes.map(([triangles, away]) => `${triangles} at ${Math.round(away)} m`).join(', ')}: ${kept.join(', ') || 'nothing'} is drawn`;
        ask(sum >= Math.min(share, sumOf(all.filter(room))), `${told}, less than its share of ${share}`);
        if (temple + sumOf(all) <= cap) ask(kept.length === all.length, `${told}, and all of it fits`);
        for (const triangles of kept) {
          ask(room(triangles), `${told}, and ${triangles} do not fit`);
          if (temple + sum > cap) ask(sum - triangles < share, `${told}, over the cap, and the share does not need ${triangles}`);
        }
        cases++;
        if (temple + sum <= cap) fits++;
      }
      assert.equal(faults.length, 0, `${faults.slice(0, 13).join('\n')}\n${faults.length} faults`);
      return `${notes.join('\n        ')}\n        ${cases} more cities beside Temples of 20 to 110% of the cap; ${fits} fit it`;
    });

    await check('near by, the city keeps its full shapes, and a tap finds the same source from any distance', async () => {
      await visit('bayis_sheni', 'low');
      const parts = [];
      city.group.traverse((o) => { if (o.isMesh && stands(o) && /^sheni-|^herodian-stone/.test(o.name)) parts.push(o); });
      const shapesFrom = (pos) => { city.update(1, new THREE.Vector3(...pos)); return new Map(parts.map((mesh) => [mesh, mesh.geometry])); };
      // The stones of the western wall of the mount, and the houses of the Upper City.
      const [near, far] = [shapesFrom([-300, 40, 100]), shapesFrom([60, 420, 820])];
      const coarser = parts.filter((mesh) => far.get(mesh) !== near.get(mesh));
      assert.ok(coarser.length >= 5, `only ${coarser.length} parts have a coarse shape`);
      for (const mesh of coarser) assert.ok(far.get(mesh).index.count < near.get(mesh).index.count, `${mesh.name}: the shape for afar is not coarser`);
      // A tap from above on the middle of a face here and there on every part.
      const ray = new THREE.Raycaster(), taps = [];
      for (const mesh of coarser) {
        const { index, attributes: { position } } = near.get(mesh), place = new THREE.Matrix4();
        for (let i = 0; i < 6; i++) {
          const face = Math.floor(((i + 0.5) / 6) * (index.count / 3)) * 3, at = new THREE.Vector3(), corner = new THREE.Vector3();
          for (let k = 0; k < 3; k++) at.add(corner.fromBufferAttribute(position, index.getX(face + k)));
          at.divideScalar(3);
          if (mesh.isInstancedMesh) { mesh.getMatrixAt(Math.floor(((i + 0.5) / 6) * mesh.count), place); at.applyMatrix4(place); }
          taps.push(at.applyMatrix4(mesh.matrixWorld).add(new THREE.Vector3(-3, 80, -2)));
        }
      }
      const tap = () => taps.map((from) => {
        ray.set(from, new THREE.Vector3(3, -80, 2).normalize());
        // Ask each part itself: the layers of a part that is out of the picture turn a ray away.
        const hits = [];
        for (const mesh of parts) mesh.raycast(ray, hits);
        const hit = hits.sort((a, b) => a.distance - b.distance)[0];
        return hit ? `${hit.object.name} ${sourceIdOf(hit.object)} ${hit.distance.toFixed(2)}` : '';
      });
      shapesFrom([-300, 40, 100]);
      const before = tap();
      shapesFrom([60, 420, 820]);
      assert.deepEqual(tap(), before);
      const met = before.filter(Boolean), sources = new Set(met.map((hit) => hit.split(' ')[1]));
      assert.ok(met.length > taps.length * 0.8 && sources.size > 1, `only ${met.length} of ${taps.length} taps met the city, with ${sources.size} sources`);
      // From the middle of the mount only tops rise over the walls, so the coarse shapes start at half the way.
      const weight = (shapes) => [...shapes].reduce((sum, [mesh, { index }]) => sum + (index.count / 3) * (mesh.isInstancedMesh ? mesh.count : 1), 0);
      const [mount, above] = [[9, 20, 13], [9, 60, 13]].map((pos) => weight(shapesFrom(pos)));
      assert.ok(mount < above * 0.8, `from the mount the city has ${mount} triangles, and ${above} from 40 m higher`);
      // A desktop draws from afar the same shapes that a phone draws from the place itself.
      const there = coarser.map((mesh) => shapesFrom(new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3()).toArray()).get(mesh).index.count);
      city.setQuality('high');
      const desktop = shapesFrom([60, 420, 820]);
      for (const [i, mesh] of coarser.entries()) assert.equal(desktop.get(mesh).index.count, there[i], `${mesh.name}: a desktop draws a coarse shape from afar`);
      return `${coarser.length} parts have a coarse shape; ${met.length} taps gave the same answer, from ${sources.size} sources; ${Math.round(mount / 1000)}k triangles from the mount instead of ${Math.round(above / 1000)}k`;
    });

    await check('negative control: a budget without a share for the city is found', async () => {
      await visit('bayis_sheni', 'ultra_low');
      const { trimItemsToBudget } = sight.set;
      assert.equal(typeof trimItemsToBudget, 'function', 'the step of the visibility set that keeps the budget has another name now');
      sight.set.trimItemsToBudget = function (budget, _, ...rest) { return trimItemsToBudget.call(this, budget, 0, ...rest); };
      const { census } = cityCensus(city.group, look(FROM_THE_AIR[0]));
      delete sight.set.trimItemsToBudget;
      const { wanted, drawn } = Object.values(census).reduce((sum, { wanted, drawn }) => ({ wanted: sum.wanted + wanted, drawn: sum.drawn + drawn }), { wanted: 0, drawn: 0 });
      assert.ok(drawn < wanted * 0.5, `${drawn} of ${wanted} houses and walls are still drawn`);
      return `${wanted - drawn} of ${wanted} houses and walls were gone`;
    });
  } finally {
    city?.dispose();
    console.warn = warn;
    await vite.close();
  }
}

/** Fixes in files that belong to other changes. As long as one waits, the page runs with it; as soon as the tree has it, the page runs the tree. */
const PATCHES = ['ultra-low-city-load', 'altar-soot-firelight', 'ezras-nashim-gallery-railings'];
const patchFile = (name) => path.join(ROOT, `.task/${name}.patch`);
/**
 * The files of the patches that are not in the tree yet, with the patches in them. They are made in a folder of their own. A patch that does not
 * fit is left out: the tree may have it already. `plugin` gives these files to Vite in place of those of the tree.
 */
function waitingPatches(names = PATCHES) {
  const folder = mkdtempSync(path.join(tmpdir(), 'guard-patch-')), waiting = [], sources = new Map(), reasons = [];
  try {
    for (const name of names) {
      if (!existsSync(patchFile(name))) continue;
      const files = [...readFileSync(patchFile(name), 'utf8').matchAll(/^\+\+\+ b\/(\S+)/gm)].map(([, file]) => file);
      for (const file of files) if (!sources.has(file)) {
        mkdirSync(path.join(folder, path.dirname(file)), { recursive: true });
        writeFileSync(path.join(folder, file), readFileSync(path.join(ROOT, file)));
      }
      try {
        // There is no repository round the folder, and `git apply` must not find another one.
        execFileSync('git', ['apply', patchFile(name)], { cwd: folder, stdio: 'pipe', env: { ...process.env, GIT_DIR: path.join(folder, 'none') } });
      } catch (error) {
        reasons.push(`${name}: ${String(error.stderr ?? error).trim().split('\n')[0]}`);
        continue;
      }
      waiting.push(name);
      for (const file of files) sources.set(file, readFileSync(path.join(folder, file), 'utf8'));
    }
  } finally {
    rmSync(folder, { recursive: true });
  }
  return { names: waiting, reasons, plugin: { name: 'waiting-patches', enforce: 'pre', load: (id) => [...sources].find(([file]) => id.endsWith(`/${file}`))?.[1] ?? null } };
}

// ---------------------------------------------------------------------------------------------------------------------
// Railings of the Ezras Nashim gallery
// ---------------------------------------------------------------------------------------------------------------------

const GALLERY_PATCH = 'ezras-nashim-gallery-railings';
/** Ten tefachim, in amos (Devarim 22:8; Rotzeiach 11:3): a drop of that height needs a railing of that height. */
const TEN_TEFACHIM = 10 / 6;
/** The size of a cell of the map of the floor. No gap may be wider. */
const CELL = 0.2;
/** A little less than half the width of a walker at his shoulders, in amos. */
const BODY = 0.2;

/** Every triangle that is drawn in a box, in amos, with its own box. */
function trianglesIn(root, AMAH, reach, visit) {
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], place = new THREE.Matrix4(), world = new THREE.Matrix4(), box = new THREE.Box3();
  const add = (geometry, matrix) => {
    const { index, attributes: { position } } = geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (!box.copy(geometry.boundingBox).applyMatrix4(matrix).intersectsBox(reach)) return;
    for (let t = 0; t < (index ?? position).count; t += 3) {
      for (let k = 0; k < 3; k++) corners[k].fromBufferAttribute(position, index ? index.getX(t + k) : t + k).applyMatrix4(matrix);
      if (reach.intersectsBox(box.setFromPoints(corners))) visit(...corners, box);
    }
  };
  const toAmos = new THREE.Matrix4().makeScale(1 / AMAH, 1 / AMAH, 1 / AMAH);
  root.traverse((o) => {
    if (!o.isMesh || !stands(o) || o.userData.shadowOnly || o.parent.userData.detailErrors && o.parent.children[0] !== o) return;
    world.multiplyMatrices(toAmos, o.matrixWorld);
    if (!o.isInstancedMesh) add(o.geometry, world);
    else for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, place); add(o.geometry, place.premultiply(world)); }
  });
}

/**
 * Look for places on the gallery from where one could fall. The map comes from the drawn triangles alone: every level place that is wide enough
 * for a foot, and the drop beside it. From there a level line goes out just below the height of ten tefachim, and it has to meet something.
 */
function openEdges(root, { x: [west, east], half, top, AMAH, without = null }) {
  const columns = Math.round((east - west) / CELL), rows = Math.round((2 * half) / CELL);
  const surfaces = Array.from({ length: columns * rows }, () => []);
  const walls = Array.from({ length: columns * rows }, () => []);
  const side = new THREE.Vector3(), other = new THREE.Vector3(), up = new THREE.Vector3();
  const reach = new THREE.Box3(new THREE.Vector3(west - 1, top - 15, -half - 1), new THREE.Vector3(east + 1, top + 8, half + 1));
  trianglesIn(root, AMAH, reach, (a, b, c, box) => {
    up.crossVectors(side.subVectors(b, a), other.subVectors(c, a));
    const size = up.length();
    if (size < 1e-9 || without && [a, b, c].every(({ y }) => without(y))) return;
    const level = up.y / size;
    const [i0, i1] = [box.min.x, box.max.x].map((x) => Math.floor((x - west) / CELL));
    const [j0, j1] = [box.min.z, box.max.z].map((z) => Math.floor((z + half) / CELL));
    const triangle = [a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z];
    for (let i = Math.max(0, i0); i <= Math.min(columns - 1, i1); i++) for (let j = Math.max(0, j0); j <= Math.min(rows - 1, j1); j++) {
      if (Math.abs(level) < 0.9) walls[i * rows + j].push(triangle);
      if (level <= 0.7) continue;
      const [x, z] = [west + (i + 0.5) * CELL, -half + (j + 0.5) * CELL];
      const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
      const u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / area, v = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / area;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) surfaces[i * rows + j].push(a.y + u * (b.y - a.y) + v * (c.y - a.y));
    }
  });
  // A floor or a seat of the gallery: level for at least three cells each way. The top of a rail is narrower.
  const at = (i, j) => (i < 0 || j < 0 || i >= columns || j >= rows ? [] : surfaces[i * rows + j]);
  const isFloor = (i, j, h) => {
    // One seat goes on under the next, and nobody stands there.
    if (at(i, j).some((y) => y > h + 0.05 && y < h + 3)) return false;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) if (!at(i + di, j + dj).some((y) => Math.abs(y - h) < 0.05)) return false;
    return true;
  };
  /** Whether a level line from (x, h, z) meets a triangle within `far` amos. */
  const meets = (x, h, z, dx, dz, far) => {
    for (let n = 0; n <= Math.ceil(far / CELL); n++) {
      const [i, j] = [Math.floor((x + dx * n * CELL - west) / CELL), Math.floor((z + dz * n * CELL + half) / CELL)];
      if (i < 0 || j < 0 || i >= columns || j >= rows) return true; // The wall of the court.
      for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of walls[i * rows + j]) {
        const [e1, e2] = [[bx - ax, by - ay, bz - az], [cx - ax, cy - ay, cz - az]];
        const p = [-dz * e2[1], dz * e2[0] - dx * e2[2], dx * e2[1]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
        if (Math.abs(det) < 1e-9) continue;
        const s = [x - ax, h - ay, z - az], u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / det;
        if (u < -1e-6 || u > 1 + 1e-6) continue;
        const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]], v = (dx * q[0] + dz * q[2]) / det;
        if (v < -1e-6 || u + v > 1 + 1e-6) continue;
        const t = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
        if (t > -CELL && t < far) return true;
      }
    }
    return false;
  };
  /** Whether something that is drawn stands less than `BODY` from the middle of a walker whose feet are at (x, y, z). */
  const piece = new THREE.Triangle(), point = new THREE.Vector3(), near = new THREE.Vector3();
  const touches = (x, y, z) => {
    const [i, j] = [Math.floor((x - west) / CELL), Math.floor((z + half) / CELL)];
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of walls[(i + di) * rows + j + dj] ?? []) {
      if (Math.max(ay, by, cy) < y + 0.3) continue;
      piece.a.set(ax, ay, az); piece.b.set(bx, by, bz); piece.c.set(cx, cy, cz);
      for (const up of [0.4, 0.9, 1.3, TEN_TEFACHIM - 0.1]) if (piece.closestPointToPoint(point.set(x, y + up, z), near).distanceTo(point) < BODY) return true;
    }
    return false;
  };
  const open = [], edges = [], floor = [];
  for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) for (const h of at(i, j)) {
    if (h < top - 0.1 || h > top + 1.95 || !isFloor(i, j, h)) continue;
    floor.push({ x: west + (i + 0.5) * CELL, y: h, z: -half + (j + 0.5) * CELL });
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      // A foot is on the last whole cell of the floor. What lies two cells farther on?
      if (isFloor(i + dx, j + dz, h)) continue;
      let drop = Infinity;
      for (const n of [3, 4]) drop = Math.min(drop, h - Math.max(-99, ...at(i + dx * n, j + dz * n).filter((y) => y < h + 0.5)));
      if (drop <= TEN_TEFACHIM + 0.02) continue;
      const [x, z] = [west + (i + 0.5) * CELL, -half + (j + 0.5) * CELL];
      edges.push({ x, y: h, z, dx, dz });
      if (!meets(x, h + TEN_TEFACHIM - 0.06, z, dx, dz, 1.1)) open.push({ x, z, h, dx, dz, drop: Math.min(drop, 14) });
    }
  }
  // Cells beside each other make one gap.
  const gaps = [];
  for (const edge of open) {
    const gap = gaps.find((g) => g.dx === edge.dx && g.dz === edge.dz && Math.abs(g.h - edge.h) < 0.05 && g.cells.some(({ x, z }) => Math.abs(x - edge.x) + Math.abs(z - edge.z) < CELL * 1.5));
    if (gap) gap.cells.push(edge);
    else gaps.push({ ...edge, cells: [edge] });
  }
  return { floor, edges, touches, gaps: gaps.map(({ h, dx, dz, drop, cells }) => ({
    long: cells.length * CELL, h: h - top, drop,
    text: `${(cells.length * CELL).toFixed(1)} amos at x ${Math.min(...cells.map(({ x }) => x)).toFixed(1)}..${Math.max(...cells.map(({ x }) => x)).toFixed(1)}, z ${Math.min(...cells.map(({ z }) => z)).toFixed(1)}..${Math.max(...cells.map(({ z }) => z)).toFixed(1)}, ${(h - top).toFixed(1)} above the floor, open to the ${dx > 0 ? 'east' : dx < 0 ? 'west' : dz > 0 ? 'south' : 'north'}, drop ${drop.toFixed(1)}`,
  })) };
}

/**
 * Places where two parts of the railings end at the same height, one inside of the other: there the picture flickers. Every top is measured at
 * points 0.04 amah apart, between the seats and the handrail of the highest seat.
 */
function doubledTops(root, { x: [west, east], half, top, AMAH }) {
  const STEP = 0.04, tops = new Map(), side = new THREE.Vector3(), other = new THREE.Vector3(), up = new THREE.Vector3(), doubled = [];
  const reach = new THREE.Box3(new THREE.Vector3(west, top + 1.2, -half), new THREE.Vector3(east, top + 1.95 + 2 * TEN_TEFACHIM, half));
  let points = 0;
  trianglesIn(root, AMAH, reach, (a, b, c, box) => {
    up.crossVectors(side.subVectors(b, a), other.subVectors(c, a));
    if (up.y < up.length() * 0.999 || up.y < 1e-9 || Math.max(box.max.x - box.min.x, box.max.z - box.min.z) > 80) return;
    const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
    for (let i = Math.ceil((box.min.x - west) / STEP - 0.4); (i + 0.4) * STEP + west < box.max.x; i++) for (let j = Math.ceil((box.min.z + half) / STEP - 0.4); (j + 0.4) * STEP - half < box.max.z; j++) {
      const [x, z] = [west + (i + 0.4) * STEP, -half + (j + 0.4) * STEP];
      const u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / area, v = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / area;
      // A point on the seam between two triangles of one top belongs to neither.
      if (u < 1e-4 || v < 1e-4 || u + v > 1 - 1e-4) continue;
      const key = i * 1e5 + j, seen = tops.get(key);
      points++;
      if (!seen) tops.set(key, [a.y]);
      else if (seen.some((y) => Math.abs(y - a.y) < 0.004)) doubled.push([x, a.y, z]);
      else seen.push(a.y);
    }
  });
  return { points, doubled };
}

async function guardGallery() {
  const patched = flag('patched-gallery');
  console.log(patched ? '      With .task/ezras-nashim-gallery-railings.patch:' : '\n=== 4. Every edge of the Ezras Nashim gallery has a railing ===');
  const { names: [patch], reasons, plugin } = waitingPatches([GALLERY_PATCH]);
  if (patched && !patch) throw new Error(`The railing patch does not fit the tree: ${reasons}`);
  const vite = await moduleServer(patched ? [plugin] : []);
  const { warn } = console;
  console.warn = () => {};
  try {
    const load = (file) => vite.ssrLoadModule(`/src/${file}.ts`);
    const { buildTempleEras } = await load('builders/templeEras');
    const { createMaterialLibrary } = await load('materials/textures');
    const { DEFAULT_SHITTAH } = await load('data/shittahDefaults');
    const { ERA_LAYOUT } = await load('data/eraLayout');
    const { ezrasNashimGallery, WalkGround, GALLERY } = await load('cinematic/flythrough');
    const { AMAH_STANDARDS } = await load('data/units');
    const { AMAH } = await load('data/dimensions');
    const { buildTempleArchitecture } = await load('builders/templeArchitecture');
    const { buildSacredVessels } = await load('builders/sacredVessels');
    const materials = createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');
    const third = new THREE.Group().add(buildTempleArchitecture(materials).group, buildSacredVessels(materials).group);
    const eras = buildTempleEras(materials, [third], { persistentGeometryCache: false });
    eras.setEra('bayis_sheni');
    const { nashim: { x0, x1, halfWidth }, levels } = ERA_LAYOUT.bayis_sheni;
    const { top } = ezrasNashimGallery(x0, x1, halfWidth, levels.nashim);
    const site = { x: [x0, x1], half: halfWidth, top, AMAH };
    const survey = (ezrasNashimGallery) => {
      eras.applyShittah({ ...DEFAULT_SHITTAH, ezrasNashimGallery });
      eras.group.updateMatrixWorld(true);
      return openEdges(eras.group, site);
    };
    const SHAPES = { three_sides: 'on three sides', four_sides: 'on four sides' };
    const found = {};
    for (const [shape, name] of Object.entries(SHAPES)) {
      found[shape] = { ...survey(shape), ...doubledTops(eras.group, site) };
      assert.ok(found[shape].edges.length > 600, `only ${found[shape].edges.length} edges of the gallery ${name} were found`);
    }
    const wide = (shape) => found[shape].gaps.filter(({ long }) => long > CELL + 1e-6);
    const listed = (shape) => wide(shape).map(({ text }) => `  ${text}`).join('\n');
    const open = Object.keys(SHAPES).filter((shape) => wide(shape).length);
    const waiting = !patched && Boolean(patch);
    if (open.length && waiting) {
      // The patch belongs to another change. Until it is in the tree, show what it closes, and check the tree with it.
      for (const shape of open) console.log(`  OPEN  the gallery ${SHAPES[shape]} has ${wide(shape).length} edges without a railing:\n${listed(shape)}`);
    } else for (const [shape, name] of Object.entries(SHAPES)) await check(`the gallery ${name} has a railing of ten tefachim at every edge`, () => {
      assert.equal(wide(shape).length, 0, `${wide(shape).length} edges without a railing:\n${listed(shape)}`);
      return `${found[shape].edges.length} places along the edges of ${Math.round(found[shape].floor.length * CELL * CELL)} square amos of floor and seats`;
    });
    if (!open.length) {
      await check('no two parts of the railings end at the same height, one inside of the other', () => {
        const twice = [];
        for (const [shape, name] of Object.entries(SHAPES)) {
          const { points, doubled } = found[shape], spots = new Set(doubled.map(([x, y, z]) => `${x.toFixed(0)}, ${(y - top).toFixed(2)}, ${z.toFixed(0)}`));
          assert.ok(points > 20_000, `only ${points} points of the railings ${name} were measured`);
          if (doubled.length) twice.push(`${name}: ${doubled.length} points, at x, height, z ${[...spots].slice(0, 40).join('; ')}`);
        }
        assert.deepEqual(twice, []);
        return `${Object.keys(SHAPES).map((shape) => found[shape].points).join(' and ')} points of the tops`;
      });
      /**
       * Walk from the four doors to everywhere that steps of half an amah lead to. Where the way ends, go on in small steps as far as possible, and
       * tell where the body of the walker gets into something that is drawn.
       */
      const wander = (walk, { touches }) => {
        const seen = new Map(), key = (x, z) => `${Math.round(x * 2)},${Math.round(z * 2)}`, todo = [], hits = [];
        let ends = 0;
        for (const s of [-1, 1]) for (const e of [-1, 1]) todo.push([(x0 + x1) / 2 + e * GALLERY.doorOffset, top, s * (halfWidth - 5.5)]);
        while (todo.length) {
          const at = todo.pop(), k = key(at[0], at[2]);
          if (seen.has(k)) continue;
          seen.set(k, at);
          for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) {
            let to = [...walk.step([...at], dx, dz)];
            if (Math.hypot(to[0] - at[0] - dx, to[2] - at[2] - dz) < 0.05) {
              if (to[1] > top - 0.5) todo.push(to);
              continue;
            }
            to = at;
            for (let n = 0; n < 6; n++) to = [...walk.step([...to], dx / 6, dz / 6)];
            if (Math.abs(to[0]) > x1 || Math.abs(to[2]) > halfWidth - 0.5) continue; // In a door, on the way to the stairs.
            ends++;
            if (touches(...to)) hits.push(to.map((n) => n.toFixed(1)).join());
          }
        }
        return { seen, ends, hits };
      };
      const ground = (amah, shape) => {
        const walk = new WalkGround();
        walk.setEra('bayis_sheni');
        walk.setAmahStandard(amah);
        for (const next of [].concat(shape)) walk.setShittah({ ...DEFAULT_SHITTAH, ezrasNashimGallery: next });
        return walk;
      };
      // Where the drawn gallery has an edge, nobody can walk over it, his body does not get into a railing, and where it has a floor, he can get there.
      // The three sizes of the amah, and both shapes, one after the other and back again.
      await check('whoever walks on the gallery stops in front of every railing, and gets to every open part of the floor', () => {
        const notes = [];
        for (const amah of Object.keys(AMAH_STANDARDS)) for (const shapes of [['three_sides'], ['three_sides', 'four_sides'], ['four_sides', 'three_sides']]) {
          const walk = ground(amah, shapes), shape = shapes.at(-1);
          const { edges, floor } = found[shape], over = [];
          for (const { x, y, z, dx, dz } of edges) {
            // Four doors lead out of the gallery to its stairs.
            if (dz * z > 0 && Math.abs(Math.abs(x - (x0 + x1) / 2) - GALLERY.doorOffset) < GALLERY.doorHalf && Math.abs(z) > halfWidth - 1) continue;
            const to = walk.step([x, y, z], dx * 1.5, dz * 1.5);
            if ((to[0] - x) * dx + (to[2] - z) * dz > 1 || to[1] < y - TEN_TEFACHIM) over.push(`${[x, y, z].map((n) => n.toFixed(1))} to ${to.map((n) => n.toFixed(1))}`);
          }
          assert.equal(over.length, 0, `${amah}, ${shape}: ${over.length} of ${edges.length} steps went over the railing: ${over.slice(0, 5).join('; ')}`);
          const { seen, ends, hits } = wander(walk, found[shape]);
          assert.equal(hits.length, 0, `${amah}, ${shape}: at ${hits.length} of ${ends} places where the way ends, the walker is in a railing: ${hits.filter((_, i) => i % Math.ceil(hits.length / 8) === 0).join('; ')}`);
          // The floor in front of the seats, without the last 0.8 amah before a rail, a wall or a seat.
          const level = new Set(floor.filter(({ y }) => y < top + 0.1).map(({ x, z }) => `${Math.round(x / CELL)},${Math.round(z / CELL)}`));
          const clear = floor.filter(({ x, y, z }) => y < top + 0.1 && [-4, 0, 4].every((i) => [-4, 0, 4].every((j) => level.has(`${Math.round(x / CELL) + i},${Math.round(z / CELL) + j}`))));
          const missed = clear.filter(({ x, z }) => ![-1, 0, 1].some((i) => [-1, 0, 1].some((j) => seen.has(`${Math.round(x * 2) + i},${Math.round(z * 2) + j}`))));
          assert.ok(clear.length > 1000 && ends > 300, `only ${clear.length} places of the floor are clear, and the way ends at ${ends}`);
          assert.equal(missed.length, 0, `${amah}, ${shape}: nobody gets to ${missed.length} of ${clear.length} places of the floor, as at ${missed.slice(0, 4).map(({ x, z }) => `${x.toFixed(1)}, ${z.toFixed(1)}`).join('; ')}`);
          notes.push(`${edges.length} edges, ${ends} ends of the way, ${clear.length} places of the floor`);
        }
        return `${notes.length} walks; ${[...new Set(notes)].join('; ')}`;
      });
      await check('negative control: a railing without a solid in the ground under the walker is found', () => {
        const walk = ground('rav_chaim_naeh', 'four_sides'), kept = new Map();
        // The rails are the thin solids that stand on the floor of the gallery.
        for (const solid of walk.solids) if (solid.noFloor && Math.abs(solid.base - top + 0.2) < 1e-6 && Math.min(solid.x[1] - solid.x[0], solid.z[1] - solid.z[0]) < 0.4) { kept.set(solid, solid.base); solid.base = 1e6; }
        const { hits } = wander(walk, found.four_sides);
        for (const [solid, base] of kept) solid.base = base;
        assert.ok(kept.size >= 20 && hits.length > 100, `${kept.size} solids were taken away, and the walker was in a railing at ${hits.length} places`);
        return `${kept.size} solids were taken away, and the walker was in a railing at ${hits.length} places`;
      });
    }
    if (waiting && (open.length || flag('check-gallery-patch'))) await check('with the railing patch, every edge has a railing', () => {
      try {
        console.log(execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--only=gallery', '--patched-gallery'], { cwd: ROOT, encoding: 'utf8' }).trimEnd());
      } catch (error) {
        throw new Error(String(error.stdout ?? error));
      }
    });
    else if (flag('check-gallery-patch') && !patched && !waiting) await check('the railing patch is in the tree already', () => assert.equal(open.length, 0));
    await check('negative control: a rail that is taken away is found', () => {
      // Without the handrail there is only the lip at the foot, so take everything between the seats and ten tefachim from the map.
      const { gaps } = openEdges(eras.group, { ...site, without: (y) => y > top + TEN_TEFACHIM - 0.3 && y < top + TEN_TEFACHIM + 0.05 });
      const long = gaps.reduce((sum, gap) => sum + gap.long, 0);
      assert.ok(long > 100, `only ${long.toFixed(1)} amos were found open`);
      return `${long.toFixed(0)} amos of open edge were found`;
    });
  } finally {
    console.warn = warn;
    await vite.close();
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The real app on a phone
// ---------------------------------------------------------------------------------------------------------------------

const PHONE = { width: 390, height: 844 };
async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    for (const file of [process.env.PLAYWRIGHT_MODULE, path.join(homedir(), '.local/share/mise/installs/npm-playwright/latest/node_modules/playwright/index.mjs')]) {
      if (file && existsSync(file)) return import(pathToFileURL(realpathSync(file)).href);
    }
    throw new Error('Playwright is missing. Run: npm install --no-save playwright && npx playwright install chromium', { cause: error });
  }
}

/** What the page tells about its scene. This function runs in the browser. */
function installProbe() {
  const app = () => window.__TEMPLE_APP__;
  const stands = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const count = (mesh) => {
    const { index, attributes: { position }, drawRange, instanceCount } = mesh.geometry;
    const corners = Math.min((index ?? position).count, Number.isFinite(drawRange.count) ? drawRange.count : Infinity);
    return (corners / 3) * (mesh.isInstancedMesh ? mesh.count : Number.isFinite(instanceCount) ? instanceCount : 1);
  };
  const isDrawn = (mesh) => mesh.visible && (mesh.layers.mask & 1) !== 0 && count(mesh) > 0;
  const pathOf = (o) => { const names = []; for (; o; o = o.parent) if (o.name) names.unshift(o.name); return names.join(' / '); };
  /** Each part under a root: a mesh, or a thing with copies for several distances. */
  const partsOf = (root) => {
    const parts = [];
    const visit = (o) => {
      if (!o.visible) return;
      if (o.userData.detailErrors) { parts.push({ o, meshes: o.children.filter((copy) => copy.isMesh && isDrawn(copy)), first: o.children[0] }); return; }
      if (o.isMesh && !o.userData.shadowOnly && count(o)) parts.push({ o, meshes: isDrawn(o) ? [o] : [], first: o });
      for (const child of o.children) visit(child);
    };
    if (stands(root)) visit(root);
    return parts;
  };
  const view = () => {
    const { THREE, camera, scene } = app().debugProfileScene();
    camera.updateMatrixWorld();
    const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const eye = camera.getWorldPosition(new THREE.Vector3());
    return { THREE, camera, scene, frustum, eye };
  };
  const boxOf = (THREE, mesh) => {
    const { geometry } = mesh;
    if (geometry.isInstancedBufferGeometry && geometry.boundingSphere) return geometry.boundingSphere.clone().applyMatrix4(mesh.matrixWorld).getBoundingBox(new THREE.Box3());
    return new THREE.Box3().setFromObject(mesh);
  };
  const BEINGS = /^(?:person of the service|kohen(?:: .*)?|kohen_gadol_\w+|owner|levi(?:: .*)?|korban_\w+|par_kohen_gadol|seir\w*_\w+)$/;
  let hidden = [];
  window.__GUARD__ = {
    /** People and animals of the stage in the picture, with the triangles that are drawn of each. The animals come first. */
    beings() {
      const { THREE, scene, frustum, eye } = view(), found = [];
      scene.traverse((o) => {
        if (!BEINGS.test(o.name) || !stands(o) || !/Avodah sequences|Seder HaKorbanos/.test(pathOf(o))) return;
        for (let up = o.parent; up; up = up.parent) if (BEINGS.test(up.name)) return;
        const box = new THREE.Box3();
        let triangles = 0;
        for (const { meshes, first } of partsOf(o)) {
          if (/torch|flame|staff|mizrak|chalaf|held|blood|shadow/.test(first.name)) continue;
          box.union(boxOf(THREE, first));
          for (const mesh of meshes) triangles += count(mesh);
        }
        if (box.isEmpty() || !frustum.containsPoint(box.getCenter(new THREE.Vector3()))) return;
        found.push({ id: o.id, name: o.name, triangles, away: box.distanceToPoint(eye), at: box.getCenter(new THREE.Vector3()).toArray() });
      });
      return found.sort((a, b) => /^(korban|par|seir)/.test(b.name) - /^(korban|par|seir)/.test(a.name) || a.away - b.away);
    },
    /** The parts of the Mizbeach, the Kiyor and all that stands round them, in the picture and not drawn. `kinds` counts what is drawn. */
    altar() {
      const { THREE, scene, frustum, eye } = view(), missing = [], kinds = {}, middle = new THREE.Vector3();
      const place = new THREE.Box3(new THREE.Vector3(-20, 7, -17), new THREE.Vector3(3, 22, 17));
      const era = scene.getObjectByName('Bayis Sheni');
      const horns = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(() => 0);
      for (const { o, meshes, first } of partsOf(era)) {
        const box = boxOf(THREE, first);
        if (!place.containsBox(box)) continue;
        if (!frustum.containsPoint(box.getCenter(middle))) continue;
        const name = pathOf(o).split('Bayis Sheni / ').at(-1);
        if (!meshes.length) missing.push(`${name}, ${box.distanceToPoint(eye).toFixed(0)} m away`);
        const kind = /^copy: \S+ \/ ([^/]+)/.exec(name)?.[1].trim() ?? name.split(' / ').filter((part) => !/^copy|solids$/.test(part))[0].replace(/-?\d+$/, '');
        if (meshes.length) kinds[kind] = (kinds[kind] ?? 0) + 1;
        // The Keranos are in one mesh with the top: a cube of an amah over each corner.
        for (const mesh of meshes) if (/altarWhitewash/.test(name)) {
          const { position } = mesh.geometry.attributes, at = new THREE.Vector3(), whole = new THREE.Box3().setFromObject(mesh);
          for (let i = 0; i < position.count; i++) {
            at.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
            if (at.y < whole.max.y - 0.05) continue;
            horns[(at.x > (whole.min.x + whole.max.x) / 2 ? 2 : 0) + (at.z > (whole.min.z + whole.max.z) / 2 ? 1 : 0)]++;
          }
        }
      }
      return { missing, kinds, horns };
    },
    /** The crowd of Har HaBayis that is drawn: its triangles, and the places of its torches. */
    crowd() {
      const { THREE, scene } = view(), at = new THREE.Matrix4(), found = { triangles: 0, torches: [] };
      scene.traverse((o) => {
        if (!o.isMesh || !/^har-habayis/.test(o.name) || !stands(o) || !isDrawn(o)) return;
        found.triangles += count(o);
        if (/: torchHead$/.test(o.name)) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, at); found.torches.push(new THREE.Vector3().setFromMatrixPosition(at.premultiply(o.matrixWorld)).toArray()); }
      });
      return found;
    },
    /** How tall the drawn clothes are within a metre of a torch. Near by each garment has its own place; from afar all are in one mesh. */
    clothesBy([x, y, z]) {
      const { THREE, scene } = view(), at = new THREE.Vector3(), place = new THREE.Matrix4(), tall = new THREE.Box3();
      scene.traverse((o) => {
        if (!o.isMesh || !/^har-habayis(: \w*[rR]obe|-far: cloth)$/.test(o.name) || !stands(o) || !isDrawn(o)) return;
        const { index, attributes: { position }, drawRange } = o.geometry, corners = Math.min((index ?? position).count, drawRange.count);
        for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
          if (o.isInstancedMesh) o.getMatrixAt(i, place); else place.identity();
          place.premultiply(o.matrixWorld);
          for (let k = 0; k < corners; k++) {
            at.fromBufferAttribute(position, index ? index.getX(k) : k).applyMatrix4(place);
            if (Math.hypot(at.x - x, at.z - z) < 1 && Math.abs(at.y - y) < 3) tall.expandByPoint(at);
          }
        }
      });
      return tall.isEmpty() ? 0 : tall.max.y - tall.min.y;
    },
    /** Triangles of the city that are drawn, by the names of its parts. */
    city() {
      const { scene } = view(), root = scene.getObjectByName('jerusalem-quarters'), drawn = {};
      if (root) for (const { meshes } of partsOf(root)) for (const mesh of meshes) {
        const name = mesh.name.replace(/@\d+$/, '');
        drawn[name] = (drawn[name] ?? 0) + count(mesh);
      }
      return drawn;
    },
    /** Take one thing out of the picture, or put all back. */
    hide(id) { const { scene } = view(), o = typeof id === 'number' ? scene.getObjectById(id) : scene.getObjectByName(id); if (o?.visible) { o.visible = false; hidden.push(o); } },
    show() { for (const o of hidden) o.visible = true; hidden = []; },
    /** Draw one thing over all that stands before it, or put that right again. */
    lift(id, up) {
      view().scene.getObjectById(id).traverse((o) => {
        if (!o.isMesh) return;
        o.renderOrder = up ? 1e4 : 0;
        for (const material of [o.material].flat()) material.depthTest = !up;
      });
    },
    /** Those who are near enough to have feet, with the widest step first: what they wear, where they are, and which way they go. */
    walkers() {
      const { THREE, scene } = view(), at = new THREE.Matrix4();
      const places = (name) => {
        const mesh = scene.getObjectByName(`har-habayis: ${name}`);
        return Array.from({ length: mesh?.count ?? 0 }, (_, i) => { mesh.getMatrixAt(i, at); return new THREE.Vector3().setFromMatrixPosition(at.premultiply(mesh.matrixWorld)); });
      };
      const bodies = ['robe', 'kapote', 'shirt', 'sacredRobe', 'womanDress'].flatMap((wears) => places(wears).map((place) => ({ wears, place })));
      const feet = places('foot');
      return Array.from({ length: feet.length / 2 }, (_, i) => {
        const [right, left] = [feet[2 * i], feet[2 * i + 1]], step = left.clone().sub(right), middle = right.clone().add(left).multiplyScalar(0.5);
        const far = ({ place }) => Math.hypot(place.x - middle.x, place.z - middle.z);
        return { wears: bodies.reduce((best, one) => (far(one) < far(best) ? one : best)).wears, at: middle.toArray(), step: Math.hypot(step.x, step.z), way: Math.atan2(step.x, step.z) };
      }).sort((a, b) => b.step - a.step);
    },
    /** Keep the picture of this moment, and count the points that differ from the last one that was kept. */
    keep() { window.__KEPT__ = this.read(); },
    changed() {
      const [before, now] = [window.__KEPT__, this.read()];
      let points = 0;
      for (let i = 0; i < now.length; i += 4) if (Math.abs(now[i] - before[i]) + Math.abs(now[i + 1] - before[i + 1]) + Math.abs(now[i + 2] - before[i + 2]) > 24) points++;
      return points;
    },
    read() {
      const { renderer } = app().debugProfileScene(), { domElement: source } = renderer;
      const copy = Object.assign(document.createElement('canvas'), { width: source.width, height: source.height }), pen = copy.getContext('2d', { willReadFrequently: true });
      pen.drawImage(source, 0, 0);
      return pen.getImageData(0, 0, copy.width, copy.height).data;
    },
    async look(pos, target, fov) {
      const a = app();
      // The first frame takes up what is new in the scene, and the second one draws it.
      for (let i = 0; i < 2; i++) { a.setCamera(pos, target, fov); await a.renderFrame(); }
    },
  };
}

/** The app from the source in the tree, in a browser of the size of a phone. */
async function openPhone(query, { gpu = false, size = PHONE, scale = 1.5 } = {}) {
  const quiet = {
    name: 'nobody-signed-in',
    configureServer(server) {
      server.middlewares.use('/auth/me', (_, response) => {
        response.setHeader('Content-Type', 'application/json');
        response.end(JSON.stringify({ ok: true, signedIn: false, user: null, authConfigured: false, providers: { password: false, google: false } }));
      });
    },
  };
  const vite = await createServer({ root: ROOT, server: { port: 0, host: '127.0.0.1', hmr: false }, logLevel: 'error', plugins: [quiet, waitingPatches().plugin] });
  await vite.listen();
  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  const mobile = size.width < 800;
  const context = await browser.newContext({
    viewport: size, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block',
    ...(mobile ? { userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36' } : {}),
  });
  await context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  // With the name of the GPU of a phone, the app starts as it does on a phone. A software renderer never loads the city by itself.
  if (gpu) await context.addInitScript(() => {
    for (const { prototype } of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
      const { getParameter } = prototype;
      prototype.getParameter = function (name) { return name === 37446 ? 'Adreno (TM) 740' : name === 37445 ? 'Qualcomm' : getParameter.call(this, name); };
    }
  });
  await context.addInitScript(installProbe);
  const page = await context.newPage();
  page.setDefaultTimeout(400_000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const close = async () => { await browser.close(); await vite.close(); };
  try {
    await page.goto(`http://127.0.0.1:${vite.httpServer.address().port}/?${query}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
    await page.evaluate(() => window.__TEMPLE_APP__.ready);
  } catch (error) {
    await close();
    throw error;
  }
  return { page, errors, close, look: (pos, target, fov = 50) => page.evaluate((args) => window.__GUARD__.look(...args), [pos, target, fov]) };
}

const picture = async (page, name) => {
  if (!flag('proofs')) return;
  mkdirSync(PROOFS, { recursive: true });
  await page.screenshot({ path: path.join(PROOFS, `${name}.png`) });
};

/** Bayis Sheni, in metres. The first two are the places of the two pictures that a visitor sent. */
const ALTAR_NEAR = { pos: [9, 20, 13], target: [-9, 11, -3] };
const ALTAR_BACK = { pos: [24, 27, 7], target: [-9, 9.5, -1] };
/** Three views of Bayis Sheni at night, and one through the Ulam at an angle to the carved doors. */
const BUDGET_VIEWS = {
  'near the Mizbeach': ALTAR_NEAR, 'farther back': ALTAR_BACK, 'from the air': { pos: [480, 430, 560], target: [0, -10, 30], fov: 55 },
  'at an angle to the doors': { pos: [6, 24, -18.2], target: [-33, 14, 0], fov: 40 },
};
/**
 * The most triangles that these views may take: 2 to 5 % above what they take now. `72760f3f`, which drew also what is out of sight, is over each of
 * these limits. If other work adds to the Temple itself, raise them; if the rules for what may be left out get wider, find out why.
 */
const MOST_TRIANGLES = {
  low: { 'near the Mizbeach': 562_000, 'farther back': 585_000, 'from the air': 459_000 },
  ultra_low: { 'near the Mizbeach': 429_000, 'farther back': 440_000, 'from the air': 341_000 },
};
const between = (a, b, f) => a.map((n, i) => n + (b[i] - n) * f);

async function guardLive() {
  const tiers = process.argv.find((arg) => arg.startsWith('--tier='))?.slice(7).split(',') ?? ['low', 'ultra_low', 'phone'];
  const { names } = waitingPatches();
  console.log(`\n=== 5. The app at 390 x 844: ${tiers.join(', ')}${names.length ? `, with the patches ${names.join(', ')}` : ''} ===`);
  for (const tier of tiers) if (tier === 'phone') await guardPhoneStart(); else await guardTier(tier);
}

/** One tier, with a still picture (`deterministic=1`), so that a thing that is taken away changes the picture by itself alone. */
async function guardTier(tier) {
  // Pin a weekday midday local clock so Shabbos torchless rules and 03:45–04:29 pre-dawn inspection patrols never flake assertions.
  const app = await openPhone(`quality=${tier}&deterministic=1&era=bayis_shlishi&realism=realistic&liveDate=2027-01-04T12:00`);
  const { page, look, errors } = app;
  try {
    const stage = (id, index) => page.evaluate(async ([id, index]) => {
      await window.__TEMPLE_APP__.startSequence(id, index);
      for (let i = 0; i < 3; i++) await window.__TEMPLE_APP__.renderFrame();
    }, [id, index]);
    /** The picture changes when each of them is taken away. */
    const seen = async (most = 5) => {
      const beings = await page.evaluate(() => window.__GUARD__.beings());
      const notes = [];
      let behind = 0;
      assert.ok(beings.length, 'nobody is in the picture');
      for (const { name, triangles, at } of beings) assert.ok(triangles > 60, `${name} at ${at.map((n) => n.toFixed(1))} has ${triangles} triangles in the picture`);
      await page.evaluate(async () => { await window.__TEMPLE_APP__.renderFrame(); window.__GUARD__.keep(); });
      const cover = (id, lift = false) => page.evaluate(async ([id, lift]) => {
        const guard = window.__GUARD__, app = window.__TEMPLE_APP__;
        if (lift) { guard.lift(id, true); await app.renderFrame(); guard.keep(); }
        guard.hide(id);
        await app.renderFrame();
        const points = guard.changed();
        guard.show();
        if (lift) { guard.lift(id, false); await app.renderFrame(); guard.keep(); }
        return points;
      }, [id, lift]);
      for (const { id, name, at } of beings.slice(0, most)) {
        let points = await cover(id);
        if (points > 12) { notes.push(`${name} ${points}`); continue; }
        // One may stand behind the Mizbeach. Drawn over all that is before it, the whole body has to show.
        points = await cover(id, true);
        assert.ok(points > 12, `${name} at ${at.map((n) => n.toFixed(1))} covers only ${points} points of the picture`);
        behind++;
      }
      await page.evaluate(() => window.__TEMPLE_APP__.renderFrame());
      return { beings, note: `${beings.length} in the picture; points of the picture: ${notes.join(', ')}${behind ? `; ${behind} behind something else` : ''}` };
    };
    for (const [id, index, name, least, proof] of [
      ['tamid', 0, 'the night watch', 4, tier === 'low' ? '03-shlishi-night-watch-mobile' : '04-shlishi-night-watch-ultralow'],
      ['korban_olah', 0, 'Korban Olah, Semichah', 4, `07-shlishi-korban-olah-semichah-mobile${tier === 'low' ? '' : '-ultralow'}`],
      ['korban_olah', 1, 'Korban Olah, Zerikah', 2],
      ['korban_chatas', 0, 'Korban Chatas', 2],
      ['yom_kippur', 3, 'Yom Kippur, the first Viduy', 1],
    ]) await check(`${tier}: ${name} has all its people and animals in the picture`, async () => {
      await stage(id, index);
      const { beings, note } = await seen(id === 'korban_olah' ? 5 : 3);
      assert.ok(beings.length >= least, `only ${beings.length} of at least ${least} are in the picture`);
      if (id !== 'tamid' && index !== 1) assert.ok(beings.some(({ name }) => /^(korban|par)_/.test(name)), 'the animal is not in the picture');
      if (proof) await picture(page, proof);
      return note;
    });

    if (tier === 'ultra_low') await check(`${tier}: the night watch has guards with torches at all 24 posts, and by day the crowd stays out`, async () => {
      const crowd = () => page.evaluate(() => window.__GUARD__.crowd());
      await stage('tamid', 0);
      // The crowd loads on its own.
      await page.waitForFunction(() => window.__GUARD__.crowd().torches.length > 0, null, { timeout: 60_000, polling: 1000 }).catch(() => {});
      const { torches, triangles } = await crowd();
      assert.ok(torches.length >= 24, `there are only ${torches.length} torches`);
      assert.ok(triangles < 35_000, `the guards take ${triangles} triangles`);
      for (const [x, y, z] of torches) {
        // From farther out than the torch. Nearer to the middle this camera can be inside the House, where the app switches off the whole crowd.
        await look([x * 1.12, y + 9, z * 1.12], [x, y, z], 55);
        const tall = await page.evaluate((at) => window.__GUARD__.clothesBy(at), [x, y, z]);
        assert.ok(tall > 0.9, `the clothes by the torch at ${[x, y, z].map((n) => n.toFixed(1))} are ${tall.toFixed(2)} m tall`);
      }
      await page.evaluate(() => { const a = window.__TEMPLE_APP__; a.exitSequence(); a.setSolarHour(10.5); });
      await look([60, 60, 90], [0, 0, 0], 70);
      assert.deepEqual(await crowd(), { triangles: 0, torches: [] }, 'the crowd stays after the night watch');
      return `${torches.length} torches, each with a guard; ${Math.round(triangles / 1000)}k triangles`;
    });
    await page.evaluate(() => { const a = window.__TEMPLE_APP__; a.exitSequence(); a.setSolarHour(10.5); });
    // At `ultra_low` the app leaves the crowd out.
    if (tier !== 'ultra_low') await check(`${tier}: people walk on Har HaBayis with their legs down to their feet`, async () => {
      // Before the gate, groups come and go all the time. Look for a moment in which one of them takes a whole step.
      const find = async (moments, wears, least) => {
        for (const moment of moments) {
          const walkers = await page.evaluate(async (moment) => {
            window.__TEMPLE_APP__.seek(moment);
            await window.__GUARD__.look([76, 26, 8], [58, 0, 0], 40);
            return window.__GUARD__.walkers();
          }, moment);
          const one = walkers.find((one) => wears.includes(one.wears) && one.step > least && Math.abs(one.at[2]) < 9 && one.at[0] > 53 && one.at[0] < 72);
          if (one) return one;
        }
        throw new Error(`in ${moments.length} moments nobody in ${wears.join(' or ')} took a step of ${least} m before the gate`);
      };
      const moments = [38, ...Array.from({ length: 30 }, (_, i) => i * 2)];
      const { at: [x, y, z], step } = await find(moments, ['robe', 'shirt'], 0.45);
      await look([x + 5, y + 1.8, z + 2.6], [x - 5, y + 2.2, z - 1.6], 50);
      await picture(page, '01-shlishi-day-walking-feet-mobile');
      await look([x + 2.3, y + 0.8, z + 1.3], [x, y + 0.55, z], 42);
      const points = await page.evaluate(async () => {
        const guard = window.__GUARD__, app = window.__TEMPLE_APP__;
        // The crowd shows its own meshes again in each frame, so take the triangles away.
        const { geometry } = app.debugProfileScene().scene.getObjectByName('har-habayis: leg');
        guard.keep();
        geometry.setDrawRange(0, 0);
        await app.renderFrame();
        const points = guard.changed();
        geometry.setDrawRange(0, Infinity);
        await app.renderFrame();
        return points;
      });
      assert.ok(points > 4000, `the trouser legs cover only ${points} points of the picture`);
      await picture(page, '02-shlishi-day-walking-feet-closeup');
      if (flag('proofs')) {
        const { at: [x, y, z], way } = await find(moments, ['womanDress'], 0.25);
        await look([x + Math.sin(way + 1.2) * 2.8, y + 1, z + Math.cos(way + 1.2) * 2.8], [x, y + 0.75, z], 42);
        await picture(page, '02-shlishi-day-walking-feet-closeup-woman');
      }
      return `a step of ${step.toFixed(2)} m, and the legs cover ${points} points of the picture`;
    });

    await page.evaluate(async () => { const a = window.__TEMPLE_APP__; await a.setEra('bayis_sheni'); await a.ready; });
    if (flag('proofs') && tier === 'low') {
      const amos = (place) => place.map((n) => n * 0.48);
      await look(amos([163, 36, 21]), amos([114, 6, 54]), 58);
      await picture(page, '05-sheni-ezras-nashim-gallery-patched');
      await page.evaluate(() => window.__TEMPLE_APP__.setShittah({ ezrasNashimGallery: 'four_sides' }));
      await look(amos([84, 33, 2]), amos([36, 13, 30]), 58);
      await picture(page, '06-sheni-ezras-nashim-west-gallery-patched');
      await page.evaluate(() => window.__TEMPLE_APP__.setShittah({ ezrasNashimGallery: 'three_sides' }));
    }
    await page.evaluate(() => window.__TEMPLE_APP__.setSolarHour(23.5));
    await check(`${tier}: the Mizbeach, its horns and fire, the Kohanim and the Kiyor stay while the camera draws back`, async () => {
      if (tier === 'ultra_low') await page.evaluate(() => window.__TEMPLE_APP__.setShowKohanim(true));
      try {
        const steps = [0, 0.15, 0.3, 0.5, 0.7, 1, 1.6, 2.6, 4];
        const all = {};
        for (const f of steps) {
          const pos = between(ALTAR_NEAR.pos, ALTAR_BACK.pos, f);
          await look(pos, between(ALTAR_NEAR.target, ALTAR_BACK.target, Math.min(f, 1)));
          const { missing, kinds, horns } = await page.evaluate(() => window.__GUARD__.altar());
          assert.deepEqual(missing, [], `camera at ${pos.map((n) => n.toFixed(1))}`);
          assert.ok(horns.every((n) => n >= 4), `camera at ${pos.map((n) => n.toFixed(1))}: the horns have ${horns} corners`);
          for (const [kind, n] of Object.entries(kinds)) all[kind] = Math.max(all[kind] ?? 0, n);
          if (!f) assert.ok(kinds['altar-fire'] >= 6, `near by, the fires have only ${kinds['altar-fire']} parts`);
        }
        for (const kind of ['Yesod', 'Sovev and Makom HaMa’arachah', 'Kevesh', 'Kiyor', 'Kano', 'Dadim', 'Muchni', 'altar-fire', 'watch-fire', 'ramp', 'embers', 'wood']) assert.ok(all[kind], `${kind} was in no picture. There were: ${Object.keys(all).join(', ')}`);
        return `${steps.length} places from ${Math.round(Math.hypot(18, 9, 16))} to ${Math.round(Math.hypot(...between(ALTAR_NEAR.pos, ALTAR_BACK.pos, 4)))} m; parts in the picture: ${Object.entries(all).map(([kind, n]) => `${n} ${kind}`).join(', ')}`;
      } finally {
        if (tier === 'ultra_low') await page.evaluate(() => window.__TEMPLE_APP__.setShowKohanim(false));
      }
    });
    // Here all four horns, the fires, the Kohen at the second fire and the Kiyor are in one picture.
    await look([30, 36, 12], [-8, 6, 1], 58);
    await picture(page, `08-sheni-night-watch-mizbeach-mobile${tier === 'low' ? '' : '-ultralow'}`);

    await check(`${tier}: what the budget leaves out indoors and at the foot of the mount is out of sight`, async () => {
      const notes = [];
      for (const [name, { pos, target, fov = 50 }] of Object.entries(BUDGET_VIEWS)) {
        await look(pos, target, fov);
        const { trimmed, full, points, size } = await page.evaluate(async ([pos, target, fov]) => {
          const { VisibilitySet: { prototype } } = await import('/src/engine/visibility.ts');
          const guard = window.__GUARD__, rule = prototype.maySpare, triangles = () => window.__TEMPLE_APP__.getStats().triangles;
          guard.keep();
          const trimmed = triangles();
          prototype.maySpare = function (item) { return !/^(hidden|street)$/.test(item.budgetRole) && rule.call(this, item); };
          await guard.look(pos, target, fov);
          const full = triangles(), points = guard.changed(), size = guard.read().length / 4;
          prototype.maySpare = rule;
          await guard.look(pos, target, fov);
          return { trimmed, full, points, size };
        }, [pos, target, fov]);
        assert.ok(points < size / 2000, `${name}: ${points} of ${size} points change without these parts`);
        const most = MOST_TRIANGLES[tier][name];
        if (most) assert.ok(trimmed <= most, `${name}: ${trimmed} triangles are drawn, and the limit is ${most}`);
        notes.push(`${name}: ${trimmed} triangles instead of ${full}, ${points} points of ${size} differ`);
      }
      assert.ok(notes.some((note) => { const [, trimmed, full] = /: (\d+) triangles instead of (\d+)/.exec(note).map(Number); return full - trimmed > 20_000; }), `the budget leaves nothing out there: ${notes.join('; ')}`);
      return notes.join('\n        ');
    });

    await page.evaluate(() => { const a = window.__TEMPLE_APP__; a.setSolarHour(10); });
    await check(`${tier}: Yerushalayim is in the view from the air`, async () => {
      const notes = [];
      for (const [n, [pos, target, fov]] of FROM_THE_AIR.slice(0, 2).entries()) {
        await look(pos, target, fov);
        const { drawn, points, size } = await page.evaluate(async () => {
          window.__GUARD__.keep();
          const drawn = window.__GUARD__.city();
          window.__GUARD__.hide('jerusalem-quarters');
          await window.__TEMPLE_APP__.renderFrame();
          const points = window.__GUARD__.changed(), size = window.__GUARD__.read().length / 4;
          window.__GUARD__.show();
          await window.__TEMPLE_APP__.renderFrame();
          return { drawn, points, size };
        });
        const of = (pattern) => Object.entries(drawn).filter(([name]) => pattern.test(name)).reduce((sum, [, triangles]) => sum + triangles, 0);
        for (const [name, pattern] of [
          ['the city walls', /wall|herodian-stone/], ['Ir David', /^ir-david-/], ['the Upper City', /upper-city|city-upper|villa|city-herodian-houses/],
          ['the Lower City', /lower-city|city-herodian-houses/], ['Bezetha', /northern-quarter|city-herodian-houses/],
        ]) assert.ok(of(pattern) > 100, `camera at ${pos}: ${name} has ${of(pattern)} triangles in the picture`);
        assert.ok(points > size * 0.03, `camera at ${pos}: the city covers only ${points} of ${size} points`);
        notes.push(`${Math.round(of(/./) / 1000)}k triangles, ${((points / size) * 100).toFixed(0)}% of the picture`);
        if (!n) await picture(page, `09-sheni-aerial-city-mobile${tier === 'low' ? '' : '-ultralow'}`);
      }
      return notes.join('; ');
    });
    await check(`${tier}: no error on the page`, () => assert.deepEqual(errors, []));
  } finally {
    await app.close();
  }
}

/** Start as a phone does: the tier that the app picks, and what it loads by itself. */
async function guardPhoneStart() {
  for (const query of ['era=bayis_sheni', 'era=bayis_sheni&quality=ultra_low']) await check(`a phone that opens ?${query} gets the city by itself, and the night watch has its people`, async () => {
    const app = await openPhone(`${query}&live=0&liveDate=2027-01-04T12:00`, { gpu: true });
    try {
      const { page } = app;
      const tier = await page.evaluate(() => document.documentElement.dataset.quality);
      assert.ok(['ultra_low', 'low', 'medium'].includes(tier), `a phone gets the tier ${tier}`);
      await page.evaluate(([pos, target, fov]) => window.__TEMPLE_APP__.setCamera(pos, target, fov), FROM_THE_AIR[0]);
      await page.waitForFunction(() => Object.values(window.__GUARD__.city()).reduce((sum, n) => sum + n, 0) > 8000, null, { timeout: 120_000, polling: 1500 })
        .catch(() => { throw new Error(`${tier}: the city did not load in two minutes`); });
      const drawn = await page.evaluate(() => window.__GUARD__.city());
      await page.evaluate(() => window.__TEMPLE_APP__.startSequence('tamid', 0));
      // The picture takes up new people over its next few frames, and this browser draws only two or three in a second.
      const beings = await page.waitForFunction(() => {
        const all = window.__GUARD__.beings();
        return all.length >= 3 && all.every(({ triangles }) => triangles > 60) && all;
      }, null, { timeout: 60_000, polling: 1000 }).then((all) => all.jsonValue(), async () => {
        const all = await page.evaluate(() => window.__GUARD__.beings());
        throw new Error(`${tier}: ${all.length} people, and without a body: ${all.filter(({ triangles }) => triangles <= 60).map(({ name }) => name).join(', ') || 'nobody'}`);
      });
      // The people of the stage come first. The guards at the gates belong to the crowd, which loads after them.
      await page.waitForFunction(() => window.__GUARD__.crowd().torches.length >= 24, null, { timeout: 90_000, polling: 1000 })
        .catch(() => { throw new Error(`${tier}: the guards at the 24 posts did not come in a minute and a half`); });
      return `tier ${tier}: ${Object.keys(drawn).length} parts of the city, ${beings.length} watchmen`;
    } finally {
      await app.close();
    }
  });
}

const PARTS = { feet: guardFeet, rites: guardRites, city: guardCity, gallery: guardGallery, live: guardLive };
if (only) for (const part of only) await PARTS[part]();
else {
  // Each part has its own process: the engine changes three.js when it loads, and it can do that only once.
  const run = (part) => new Promise((done) => {
    const [name, ...rest] = part.split(' ');
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), `--only=${name}`, ...rest, ...process.argv.slice(2)], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let text = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (piece) => { text += piece; });
    child.on('error', (error) => { text += `\n${error}`; });
    child.on('close', (code, signal) => {
      console.log(text.trimEnd());
      // A child that is killed has no code at all, only a signal.
      if (code !== 0 || signal) {
        console.log(`  FAIL  ${part} ended ${signal ? `by ${signal}` : `with code ${code}`}`);
        failures.push(part);
      }
      done();
    });
  });
  // The longest first, and two at once at most: a Chromium or a city needs more than 1 GB.
  const queue = ['live --tier=low', 'live --tier=ultra_low', 'live --tier=phone', 'rites', 'city', 'feet', 'gallery'];
  await Promise.all([0, 1].map(async () => { while (queue.length) await run(queue.shift()); }));
}

console.log(failures.length ? `\n${failures.length} FAILED:\n  ${failures.join('\n  ')}` : '\nAll mobile crowd and Avodah guards passed.');
process.exit(failures.length ? 1 : 0);
