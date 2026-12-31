/**
 * Guards for what visitors saw go wrong on a phone. Each check looks at the triangles that the app draws, never at the text of the source.
 *
 *   feet     No foot of the crowd on Har HaBayis leaves its garment: robe, dress and kapote hide it, trousers end round the ankle.
 *            Every era with a crowd, four qualities, a dense sweep of whole steps, on the flat and on stairs.
 *   rites    Every person and every korban of the Avodah is drawn, once, however full the triangle budget is.
 *   city     So are the walls and the quarters of Yerushalayim from the air, and a tap finds what is there.
 *   gallery  Every edge of the Ezras Nashim gallery with a drop of more than 10 tefachim has a railing of 10 tefachim without a gap.
 *   live     The real app in Chromium at 390 x 844, at `low`, at `ultra_low` and at the tier that it picks for a phone by itself: the people and
 *            korbanos of five stages, those who walk by day, the Mizbeach with its horns and fire, the Kiyor, and the city from the air.
 *
 * Every part but `live` has a negative control: the fault that the visitors saw is put back, and the check has to find it.
 *
 * Run:
 *   node scripts/test-mobile-crowd-avodah-guards.mjs                          all parts
 *   node scripts/test-mobile-crowd-avodah-guards.mjs --only=feet,rites        some parts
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

/**
 * Measure each person with feet, at one moment. All lengths are in amos of a person of size 1. `shift` moves the drawn feet ahead first, as a
 * negative control.
 */
function measureFeet(life, shift = 0) {
  const layers = {};
  life.group.traverse((o) => { const name = /^har-habayis(-far)?: (\w+)$/.exec(o.name); if (o.isInstancedMesh && name && o.count) (layers[name[2]] ??= []).push(o); });
  const bodies = BODIES.flatMap((kind) => (layers[kind] ?? []).flatMap((mesh) => Array.from({ length: mesh.count }, (_, i) => {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(i, matrix);
    return { kind, mesh, matrix, at: new THREE.Vector3().setFromMatrixPosition(matrix), legs: [], feet: [] };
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
      const person = { kind: body.kind, at: body.at, trousers: body.legs.length > 0, rise: Math.abs(pair[0].elements[13] - pair[1].elements[13]), out: -9, peek: -9, bare: -9, ankle: 0, knee: 0, colour: null };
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
          const [kneeUp, kneeDown] = [new THREE.Vector3(0, y1, 0).applyMatrix4(shin), new THREE.Vector3(0, y0, 0).applyMatrix4(thigh)];
          // They overlap: the end of each is past the start of the other.
          const along = kneeUp.clone().sub(new THREE.Vector3(0, y0, 0).applyMatrix4(shin)).normalize();
          person.knee = Math.max(person.knee, kneeUp.distanceTo(kneeDown) / size, kneeUp.clone().sub(kneeDown).dot(along) < 0 ? 9 : 0);
          const hip = new THREE.Vector3(0, y1, 0).applyMatrix4(thigh).applyMatrix4(inverse.copy(body.matrix).invert());
          person.hip = Math.max(person.hip ?? -9, Math.hypot(hip.x, hip.z) - clothAt(outlineOf(body.mesh.geometry), hip.x, hip.y, hip.z));
        }
      }
      people.push(person);
    }
  }
  return { people, bodies };
}

/** In amos of a person of size 1. A foot is 27 cm long. Of the toes of a man 9 cm may show in front of his hem, and of those of a woman 7 cm. */
const LIMIT = { out: 0.02, peekMan: 0.18, peekWoman: 0.15, bare: 0.06, ankle: 0.6, knee: 0.16, hip: -0.02 };
const faultOf = (p) => {
  const cm = (n) => `${(n * 48).toFixed(0)} cm`;
  if (p.trousers) {
    if (p.kind === 'womanDress') return 'a woman in trousers';
    if (p.ankle > LIMIT.ankle) return `the ankle is outside of the cuff (${p.ankle.toFixed(2)} of its width)`;
    if (p.knee > LIMIT.knee) return `the shin and the thigh are ${cm(p.knee)} apart`;
    return p.hip > LIMIT.hip ? `the thigh starts ${cm(p.hip)} outside of the coat` : null;
  }
  if (p.kind === 'shirt') return 'a shirt with bare feet and no trousers';
  if (p.out > LIMIT.out) return `the foot comes ${cm(p.out)} through the cloth`;
  const peek = p.kind === 'womanDress' ? LIMIT.peekWoman : LIMIT.peekMan;
  if (p.peek > peek) return `the foot is ${cm(p.peek)} in front of the hem`;
  if (p.bare > LIMIT.bare) return `the hem hangs ${cm(p.bare)} above the sole`;
  // P2 (AGENTS.md): dark stockings and shoes, never a bare foot.
  if (p.kind === 'womanDress' && p.colour && 0.2126 * p.colour.r + 0.7152 * p.colour.g + 0.0722 * p.colour.b > 0.12) return 'the stockings of a woman are not dark';
  return null;
};

async function guardFeet() {
  console.log('\n=== 1. The feet of the crowd stay in its clothes ===');
  const vite = await moduleServer();
  const { buildHarHabayisLife } = await vite.ssrLoadModule('/src/builders/harHabayisLife.ts');
  const { HAR_HABAYIS_STATIONS, HAR_HABAYIS_VIEWS } = await vite.ssrLoadModule('/src/data/harHabayisLife.ts');
  const paint = new THREE.MeshStandardMaterial();
  paint.userData.tileMeters = [1, 1];
  const life = buildHarHabayisLife(new Proxy({}, { get: () => paint }));
  /** The Metzora sets his right foot over the threshold of the Azarah on purpose (Negaim 14:8). He is the only one, and he stands still. */
  const isMetzora = (p, era) => {
    const [x, , z] = HAR_HABAYIS_VIEWS[era]?.har_metzora_nikanor?.target ?? HAR_HABAYIS_STATIONS.find(({ id }) => id === 'har_metzora_nikanor').anchorAmos;
    return p.kind !== 'womanDress' && Math.hypot(p.at.x - x, p.at.z - z) < 2.5;
  };
  const place = (p) => `${p.kind} at ${p.at.toArray().map((n) => n.toFixed(1)).join(', ')}`;
  const farCamera = new THREE.PerspectiveCamera(50, 390 / 844, 0.1, 5000);
  farCamera.position.set(300, 90, 160);
  farCamera.lookAt(0, 0, 0);
  farCamera.updateMatrixWorld();
  const everywhere = Object.assign(new THREE.Frustum(), { intersectsSphere: () => true, intersectsBox: () => true, containsPoint: () => true });
  try {
    for (const era of ['bayis_shlishi', 'bayis_sheni', 'bayis_rishon', 'bayis_sheni_ezra', 'shiloh', 'mishkan', 'givon']) {
      await check(`${era}: no foot leaves its garment, at four qualities, over whole steps and on stairs`, async () => {
        life.setEra(era);
        const seen = new Map(), faults = new Map();
        let onStairs = 0, far = 0;
        const look = (when, isFar = false) => {
          for (const p of measureFeet(life).people) {
            const key = p.kind + (p.trousers ? ' in trousers' : '');
            seen.set(key, (seen.get(key) ?? 0) + 1);
            if (isFar) far++;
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
          for (let i = 0; i < 4; i++) { life.updateForView(i * 9.1, everywhere, farCamera, 844, farCamera.position); look(`${quality}, far off`, true); }
        }
        assert.equal(faults.size, 0, [...faults.values()].join('\n'));
        const modern = era === 'bayis_shlishi';
        assert.equal([...seen.keys()].some((key) => key.endsWith('in trousers')), modern, modern ? 'nobody wears trousers' : 'someone wears trousers in an ancient era');
        assert.ok(seen.get('womanDress') > 0, 'there are no women to check');
        if (era === 'bayis_sheni' || modern) assert.ok(onStairs >= 10, `only ${onStairs} views of somebody on stairs`);
        // The fault that the visitors saw: a stride of 0.56 amah on both sides under a garment that did not follow.
        life.setQuality('low');
        let caught = 0, walkers = 0;
        life.update(20);
        for (const p of measureFeet(life, 0.56).people) { walkers++; if (faultOf(p)) caught++; }
        assert.ok(caught > walkers * 0.9, `negative control: only ${caught} of ${walkers} people with detached feet were found`);
        return `${[...seen].map(([key, n]) => `${n} ${key}`).join(', ')}; ${onStairs} on stairs, ${far} in the far tier; negative control found ${caught} of ${walkers}`;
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
  const side = Math.ceil(Math.sqrt(templeTriangles / 2));
  // It is as big as a hill and it is behind everything, so every camera has it in view.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000, side, side), new THREE.MeshBasicMaterial());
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

    for (const era of ['bayis_shlishi', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_rishon', 'mishkan', 'shiloh', 'givon']) await check(`${era}: tamid, Yom Kippur and all korbanos keep their people, animals and vessels at five qualities`, async () => {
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
    const { VisibilitySet, TRIANGLE_BUDGETS, SKYLINE_SHARE } = await vite.ssrLoadModule('/src/engine/visibility.ts');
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
      city.setQuality('high');
      shapesFrom([60, 420, 820]);
      const full = shapesFrom([-300, 40, 100]);
      for (const mesh of coarser) assert.equal(mesh.geometry, full.get(mesh));
      return `${coarser.length} parts have a coarse shape; ${met.length} taps gave the same answer, from ${sources.size} sources`;
    });

    await check('negative control: a budget without a share for the city is found', async () => {
      await visit('bayis_sheni', 'ultra_low');
      const { trimItemsToBudget } = sight.set;
      assert.equal(typeof trimItemsToBudget, 'function', 'the step of the visibility set that keeps the budget has another name now');
      sight.set.trimItemsToBudget = function (budget) { return trimItemsToBudget.call(this, budget, 0); };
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

/** The text of a file with a patch, made in a folder of its own. If the patch does not fit (the tree may have it already), `reason` tells why. */
function patchedCopy(patch, name) {
  const folder = mkdtempSync(path.join(tmpdir(), 'guard-patch-'));
  try {
    const file = path.join(folder, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, readFileSync(path.join(ROOT, name)));
    // There is no repository round the folder, and `git apply` must not find another one.
    execFileSync('git', ['apply', `--include=${name}`, patch], { cwd: folder, stdio: 'pipe', env: { ...process.env, GIT_DIR: path.join(folder, 'none') } });
    return readFileSync(file, 'utf8');
  } catch (error) {
    return { reason: String(error.stderr ?? error).trim().split('\n')[0] };
  } finally {
    rmSync(folder, { recursive: true });
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Railings of the Ezras Nashim gallery
// ---------------------------------------------------------------------------------------------------------------------

const GALLERY_PATCH = path.join(ROOT, '.task/ezras-nashim-gallery-railings.patch');
/** Ten tefachim, in amos (Devarim 22:8; Rotzeiach 11:3): a drop of that height needs a railing of that height. */
const TEN_TEFACHIM = 10 / 6;
/** The size of a cell of the map of the floor. No gap may be wider. */
const CELL = 0.2;

/**
 * Look for places on the gallery from where one could fall. The map comes from the drawn triangles alone: every level place that is wide enough
 * for a foot, and the drop beside it. From there a level line goes out just below the height of ten tefachim, and it has to meet something.
 */
function openEdges(root, { x: [west, east], half, top, AMAH, without = null }) {
  const columns = Math.round((east - west) / CELL), rows = Math.round((2 * half) / CELL);
  const surfaces = Array.from({ length: columns * rows }, () => []);
  const walls = Array.from({ length: columns * rows }, () => []);
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], side = new THREE.Vector3(), up = new THREE.Vector3();
  const place = new THREE.Matrix4(), world = new THREE.Matrix4(), box = new THREE.Box3();
  const reach = new THREE.Box3(new THREE.Vector3(west - 1, top - 15, -half - 1), new THREE.Vector3(east + 1, top + 8, half + 1));
  const add = (geometry, matrix) => {
    const { index, attributes: { position } } = geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (!box.copy(geometry.boundingBox).applyMatrix4(matrix).intersectsBox(reach)) return;
    for (let t = 0; t < (index ?? position).count; t += 3) {
      for (let k = 0; k < 3; k++) corners[k].fromBufferAttribute(position, index ? index.getX(t + k) : t + k).applyMatrix4(matrix);
      const [a, b, c] = corners;
      if (!reach.intersectsBox(box.setFromPoints(corners))) continue;
      up.crossVectors(side.subVectors(b, a), new THREE.Vector3().subVectors(c, a));
      const size = up.length();
      if (size < 1e-9) continue;
      if (without && corners.every(({ y }) => without(y))) continue;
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
    }
  };
  const toAmos = new THREE.Matrix4().makeScale(1 / AMAH, 1 / AMAH, 1 / AMAH);
  root.traverse((o) => {
    if (!o.isMesh || !stands(o) || o.userData.shadowOnly || o.parent.userData.detailErrors && o.parent.children[0] !== o) return;
    world.multiplyMatrices(toAmos, o.matrixWorld);
    if (!o.isInstancedMesh) add(o.geometry, world);
    else for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, place); add(o.geometry, place.premultiply(world)); }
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
  const open = [];
  let edges = 0, floor = 0;
  for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) for (const h of at(i, j)) {
    if (h < top - 0.1 || h > top + 1.95 || !isFloor(i, j, h)) continue;
    floor++;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      // A foot is on the last whole cell of the floor. What lies two cells farther on?
      if (isFloor(i + dx, j + dz, h)) continue;
      let drop = Infinity;
      for (const n of [3, 4]) drop = Math.min(drop, h - Math.max(-99, ...at(i + dx * n, j + dz * n).filter((y) => y < h + 0.5)));
      if (drop <= TEN_TEFACHIM + 0.02) continue;
      edges++;
      const [x, z] = [west + (i + 0.5) * CELL, -half + (j + 0.5) * CELL];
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
  return { floor, edges, gaps: gaps.map(({ h, dx, dz, drop, cells }) => ({
    long: cells.length * CELL, h: h - top, drop,
    text: `${(cells.length * CELL).toFixed(1)} amos at x ${Math.min(...cells.map(({ x }) => x)).toFixed(1)}..${Math.max(...cells.map(({ x }) => x)).toFixed(1)}, z ${Math.min(...cells.map(({ z }) => z)).toFixed(1)}..${Math.max(...cells.map(({ z }) => z)).toFixed(1)}, ${(h - top).toFixed(1)} above the floor, open to the ${dx > 0 ? 'east' : dx < 0 ? 'west' : dz > 0 ? 'south' : 'north'}, drop ${drop.toFixed(1)}`,
  })) };
}

async function guardGallery() {
  const patched = flag('patched-gallery');
  console.log(patched ? '      With .task/ezras-nashim-gallery-railings.patch:' : '\n=== 4. Every edge of the Ezras Nashim gallery has a railing ===');
  const source = patched ? patchedCopy(GALLERY_PATCH, 'src/builders/templeEras.ts') : null;
  if (source?.reason) throw new Error(`The railing patch does not fit src/builders/templeEras.ts: ${source.reason}`);
  const vite = await moduleServer(source ? [{ name: 'gallery-patch', enforce: 'pre', load: (id) => (id.endsWith('/src/builders/templeEras.ts') ? source : null) }] : []);
  const { warn } = console;
  console.warn = () => {};
  try {
    const load = (file) => vite.ssrLoadModule(`/src/${file}.ts`);
    const { buildTempleEras } = await load('builders/templeEras');
    const { createMaterialLibrary } = await load('materials/textures');
    const { DEFAULT_SHITTAH } = await load('data/shittahDefaults');
    const { ERA_LAYOUT } = await load('data/eraLayout');
    const { ezrasNashimGallery } = await load('cinematic/flythrough');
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
      found[shape] = survey(shape);
      assert.ok(found[shape].edges > 600, `only ${found[shape].edges} edges of the gallery ${name} were found`);
    }
    const wide = (shape) => found[shape].gaps.filter(({ long }) => long > CELL + 1e-6);
    const listed = (shape) => wide(shape).map(({ text }) => `  ${text}`).join('\n');
    const open = Object.keys(SHAPES).filter((shape) => wide(shape).length);
    const waiting = !patched && existsSync(GALLERY_PATCH) && !patchedCopy(GALLERY_PATCH, 'src/builders/templeEras.ts').reason;
    if (open.length && waiting) {
      // The patch belongs to another change. Until it is in the tree, show what it closes, and check the tree with it.
      for (const shape of open) console.log(`  OPEN  the gallery ${SHAPES[shape]} has ${wide(shape).length} edges without a railing:\n${listed(shape)}`);
    } else for (const [shape, name] of Object.entries(SHAPES)) await check(`the gallery ${name} has a railing of ten tefachim at every edge`, () => {
      assert.equal(wide(shape).length, 0, `${wide(shape).length} edges without a railing:\n${listed(shape)}`);
      return `${found[shape].edges} places along the edges of ${Math.round(found[shape].floor * CELL * CELL)} square amos of floor and seats`;
    });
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
/** Fixes in files that belong to other changes. As long as one waits, the page runs with it; as soon as the tree has it, the page runs the tree. */
const PATCHES = { 'ultra-low-city-load': 'src/main.ts', 'altar-soot-firelight': 'src/builders/sacredVessels.ts', 'ezras-nashim-gallery-railings': 'src/builders/templeEras.ts' };
function waitingPatches() {
  const sources = new Map();
  for (const [name, file] of Object.entries(PATCHES)) {
    const patch = path.join(ROOT, `.task/${name}.patch`), source = existsSync(patch) ? patchedCopy(patch, file) : null;
    if (typeof source === 'string') sources.set(file, { name, source });
  }
  const names = [...sources.values()].map(({ name }) => name);
  return { names, plugin: { name: 'waiting-patches', enforce: 'pre', load: (id) => [...sources].find(([file]) => id.endsWith(`/${file}`))?.[1].source ?? null } };
}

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
const between = (a, b, f) => a.map((n, i) => n + (b[i] - n) * f);

async function guardLive() {
  const tiers = process.argv.find((arg) => arg.startsWith('--tier='))?.slice(7).split(',') ?? ['low', 'ultra_low', 'phone'];
  const { names } = waitingPatches();
  console.log(`\n=== 5. The app at 390 x 844: ${tiers.join(', ')}${names.length ? `, with the patches ${names.join(', ')}` : ''} ===`);
  for (const tier of tiers) if (tier === 'phone') await guardPhoneStart(); else await guardTier(tier);
}

/** One tier, with a still picture (`deterministic=1`), so that a thing that is taken away changes the picture by itself alone. */
async function guardTier(tier) {
  const app = await openPhone(`quality=${tier}&deterministic=1&era=bayis_shlishi&realism=realistic`);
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
    });
    // Here all four horns, the fires, the Kohen at the second fire and the Kiyor are in one picture.
    await look([30, 36, 12], [-8, 6, 1], 58);
    await picture(page, `08-sheni-night-watch-mizbeach-mobile${tier === 'low' ? '' : '-ultralow'}`);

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
    const app = await openPhone(`${query}&live=0`, { gpu: true });
    try {
      const { page } = app;
      const tier = await page.evaluate(() => document.documentElement.dataset.quality);
      assert.ok(['ultra_low', 'low', 'medium'].includes(tier), `a phone gets the tier ${tier}`);
      await page.evaluate(([pos, target, fov]) => window.__TEMPLE_APP__.setCamera(pos, target, fov), FROM_THE_AIR[0]);
      await page.waitForFunction(() => Object.values(window.__GUARD__.city()).reduce((sum, n) => sum + n, 0) > 8000, null, { timeout: 120_000, polling: 1500 })
        .catch(() => { throw new Error(`${tier}: the city did not load in two minutes`); });
      const drawn = await page.evaluate(() => window.__GUARD__.city());
      await page.evaluate(() => window.__TEMPLE_APP__.startSequence('tamid', 0));
      await page.waitForFunction(() => window.__GUARD__.beings().length >= 3, null, { timeout: 60_000, polling: 1000 });
      const beings = await page.evaluate(() => window.__GUARD__.beings());
      for (const { name, triangles } of beings) assert.ok(triangles > 60, `${tier}: ${name} has no body`);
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
    child.on('close', (code) => {
      console.log(text.trimEnd());
      if (code) failures.push(part);
      done();
    });
  });
  // The longest first, and two at once at most: a Chromium or a city needs more than 1 GB.
  const queue = ['live --tier=low', 'live --tier=ultra_low', 'live --tier=phone', 'rites', 'city', 'feet', 'gallery'];
  await Promise.all([0, 1].map(async () => { while (queue.length) await run(queue.shift()); }));
}

console.log(failures.length ? `\n${failures.length} FAILED:\n  ${failures.join('\n  ')}` : '\nAll mobile crowd and Avodah guards passed.');
process.exit(failures.length ? 1 : 0);
