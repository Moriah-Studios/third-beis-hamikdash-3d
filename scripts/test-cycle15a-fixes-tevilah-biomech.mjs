/**
 * Cycle 15, track A. Checks of what is drawn and walked, not of the source:
 *
 *   blessing   The Kohanim of `daily_birkas_kohanim_shir` in all seven eras, from the first frame through a whole round.
 *   gait       The five rigged people in every mode: feet that do not slide, joints within their limits, no jerks, a cycle that closes,
 *              and no jolt when one mode follows another, in Lite and HD.
 *   kotel      Barclay's Gate and its neighbours: no paving on upright faces, the masonry of the infill, and the drafted courses.
 *   street     The Great Street under the bridges of Bayis Sheni: warm stone, and decks that throw their whole shadow.
 *   ophel      The terraces beside the south stairs of Bayis Rishon, for three sizes of the amah on both grids of the hill, clear of the storehouses.
 *   tevilah    The stairs from the Azarah to Beis HaTevilah: walked both ways, with free room round the body and a Ma'akeh at every edge,
 *              posts that nobody walks into, and Explore → Walk up there.
 *   rays       The low sun in gates and between columns, at every quality. It is taken down once.
 *   browser    The drafted ashlar compiled by a real WebGL2 driver.
 *
 *   node scripts/test-cycle15a-fixes-tevilah-biomech.mjs                       all of it
 *   node scripts/test-cycle15a-fixes-tevilah-biomech.mjs "gait|blessing"       what matches
 *   node scripts/test-cycle15a-fixes-tevilah-biomech.mjs --skip-browser        without Chromium
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const skipBrowser = args.includes('--skip-browser');
const only = args.find((a) => !a.startsWith('--'));
const ONLY = only ? new RegExp(only, 'i') : null;
const failures = [], skips = [];
let ran = 0;
const check = async (name, fn) => {
  if (ONLY && !ONLY.test(name)) return;
  const from = performance.now();
  try {
    const note = await fn();
    ran++;
    console.log(`  PASS  ${name}${note ? ` — ${note}` : ''} (${((performance.now() - from) / 1000).toFixed(1)} s)`);
  } catch (err) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${String(err?.message ?? err).split('\n').slice(0, 10).join('\n        ')}`);
  }
};
const wanted = (part) => !ONLY || ONLY.test(part);
const deg = THREE.MathUtils.radToDeg;
const AMAH = 0.48;
const V3 = (...p) => new THREE.Vector3(...p);

// Node has no canvas, no image decoder and no fetch for local paths.
const RealRequest = globalThis.Request;
class Frame { constructor() { this.width = 4; this.height = 4; } close() {} }
globalThis.ProgressEvent ??= class extends Event { constructor(type, init = {}) { super(type); Object.assign(this, init); } };
globalThis.ImageBitmap = Frame;
globalThis.createImageBitmap = async () => new Frame();
globalThis.window ??= {};
globalThis.Request = class extends RealRequest { constructor(input, init) { super(typeof input === 'string' && input.startsWith('/') ? `https://local.test${input}` : input, init); } };
globalThis.fetch = async (request) => {
  const { pathname } = new URL(typeof request === 'string' ? request : request.url, 'https://local.test');
  const file = `public${pathname}`;
  return fs.existsSync(file) ? new Response(fs.readFileSync(file), { status: 200 }) : new Response('', { status: 404 });
};
const warn = console.warn;
console.warn = (...a) => /parameter 'map'|did not load|texture|Texture/.test(String(a[0])) || warn(...a);
const withCanvas = (run) => {
  const pen = new Proxy({}, {
    get: (_, k) => (k === 'getImageData' || k === 'createImageData' ? (...s) => ({ data: new Uint8ClampedArray(4 * s.at(-1) * s.at(-2)) })
      : k === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
    set: () => true,
  });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) } });
  try { return run(); } finally { delete globalThis.document; }
};

const root = process.cwd();
const vite = await createServer({ configFile: false, root, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } });
const load = (file) => vite.ssrLoadModule(`/src/${file}.ts`);
let shelf;
const library = async () => shelf ??= (await load('materials/textures')).createMaterialLibrary({ capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 } }, 'low');

/** A whole era as the app builds it, in amos of the era before its scale. */
async function eraOf(id) {
  const lib = await library();
  const [{ buildTempleArchitecture }, { buildSacredVessels }, { buildTempleEras }, { DEFAULT_SHITTAH }] =
    await Promise.all([load('builders/templeArchitecture'), load('builders/sacredVessels'), load('builders/templeEras'), load('data/shittahDefaults')]);
  const eras = withCanvas(() => {
    const third = new THREE.Group().add(buildTempleArchitecture(lib).group, buildSacredVessels(lib).group);
    const built = buildTempleEras(lib, [third], { persistentGeometryCache: false });
    built.setEra(id);
    return built;
  });
  const show = (options = {}) => { withCanvas(() => eras.applyShittah({ ...DEFAULT_SHITTAH, ...options })); eras.group.updateMatrixWorld(true); };
  show();
  return { eras, show, group: eras.group };
}

let second;
const secondTemple = () => second ??= eraOf('bayis_sheni');

/** The triangles that are drawn within a box, in the unit of the box, for one who stands near: not the plainer copies for a distance. `keep` chooses the meshes. */
function trianglesIn(object, box, unit = AMAH, keep = (o) => !o.userData.shadowOnly) {
  const out = [], bounds = new THREE.Box3(), at = new THREE.Matrix4(), own = new THREE.Matrix4(), inner = box.clone();
  inner.min.multiplyScalar(unit); inner.max.multiplyScalar(unit);
  object.traverseVisible((o) => {
    if (!o.isMesh || !keep(o) || (o.parent?.isLOD && o.parent.levels.length && o.parent.levels[0].object !== o)) return;
    const { index, attributes: { position }, drawRange } = o.geometry;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const count = index ? index.count : position.count;
    const [from, to] = [Math.max(0, drawRange.start), Math.min(count, drawRange.start + drawRange.count)];
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
      at.copy(o.matrixWorld);
      if (o.isInstancedMesh) { o.getMatrixAt(k, own); at.multiply(own); }
      if (!bounds.copy(o.geometry.boundingBox).applyMatrix4(at).intersectsBox(inner)) continue;
      for (let i = from; i + 2 < to; i += 3) {
        const t = new THREE.Triangle(...[0, 1, 2].map((j) => V3().fromBufferAttribute(position, index ? index.getX(i + j) : i + j).applyMatrix4(at)));
        if (!inner.intersectsTriangle(t)) continue;
        const points = [t.a, t.b, t.c].map((p) => p.divideScalar(unit));
        out.push({ points, box: new THREE.Box3().setFromPoints(points), mesh: o });
      }
    }
  });
  return out;
}
/** The triangles sorted into columns over the ground, to find those near a place fast. */
function shelve(triangles, cell = 1) {
  const cells = new Map();
  for (const t of triangles) {
    for (let x = Math.floor(t.box.min.x / cell); x <= Math.floor(t.box.max.x / cell); x++) for (let z = Math.floor(t.box.min.z / cell); z <= Math.floor(t.box.max.z / cell); z++) {
      const key = `${x},${z}`;
      cells.has(key) ? cells.get(key).push(t) : cells.set(key, [t]);
    }
  }
  return {
    at: (x, z) => cells.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`) ?? [],
    near: (x, z, r) => {
      const found = new Set();
      for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++) for (let j = Math.floor((z - r) / cell); j <= Math.floor((z + r) / cell); j++) for (const t of cells.get(`${i},${j}`) ?? []) found.add(t);
      return [...found];
    },
  };
}
const shelves = new WeakMap();
/** `shelve`, made once for one list. */
const shelfOf = (triangles) => { if (!shelves.has(triangles)) shelves.set(triangles, shelve(triangles)); return shelves.get(triangles); };
/** The heights at which the surfaces cross the upright line through a place, from the top down. */
function heightsAt(triangles, x, z) {
  const found = [];
  for (const { points: [a, b, c] } of triangles) {
    const det = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
    if (Math.abs(det) < 1e-9) continue;
    const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / det, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / det;
    if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) found.push(u * a.y + v * b.y + (1 - u - v) * c.y);
  }
  return found.sort((p, q) => q - p);
}
const ray = new THREE.Ray(), hitPoint = V3();
const distanceTo = (triangles, from, way, far) => {
  ray.set(from, way);
  let best = far;
  for (const { points: [a, b, c] } of triangles) if (ray.intersectTriangle(a, b, c, false, hitPoint)) best = Math.min(best, hitPoint.distanceTo(from));
  return best;
};
const luminance = ({ r, g, b }) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

// ---------------------------------------------------------------------------
// The blessing
// ---------------------------------------------------------------------------
if (wanted('blessing')) {
  const { avodahAnchorsFor, buildDailyAvodahCast, createLivingActor } = await load('builders/livingAvodah');
  const { TEMPLE_ERAS } = await load('data/eras');
  const lib = await library();
  /** Joints and hands of a man in his own frame, in metres: from the skin that is drawn. */
  const read = (actor) => {
    actor.group.updateMatrixWorld(true);
    let body = null;
    actor.group.traverse((o) => { if (o.isSkinnedMesh && !body && o.skeleton.bones.length >= 15) body = o; });
    assert.ok(body, `${actor.group.name}: no skinned body`);
    body.skeleton.update();
    const home = body.matrixWorld.clone().invert(), bones = body.skeleton.bones;
    const place = (i) => V3().setFromMatrixPosition(bones[i].matrixWorld).applyMatrix4(home);
    const { position, skinIndex, skinWeight } = body.geometry.attributes;
    let top = -Infinity;
    const hands = [[], []];
    // Pelvis, trunk, head, then three bones for each arm and three for each leg.
    for (let i = 0; i < position.count; i++) {
      for (let k = 0; k < 4; k++) {
        const bone = skinIndex.getComponent(i, k), side = bone === 5 ? 0 : bone === 8 ? 1 : -1;
        if (skinWeight.getComponent(i, k) < 0.9 || (side < 0 && bone !== 2)) continue;
        const p = body.getVertexPosition(i, V3());
        if (side < 0) top = Math.max(top, p.y); else hands[side].push(p);
      }
    }
    assert.ok(hands.every((h) => h.length > 20), 'the hands have no skin of their own');
    return { top, sides: [0, 1].map((s) => ({ shoulder: place(3 + 3 * s), elbow: place(4 + 3 * s), wrist: place(5 + 3 * s), hand: hands[s] })) };
  };
  /** What an eye calls a T: the arm goes straight out to the side at the height of the shoulder. */
  const judge = (actor, t, gadol) => {
    actor.update(t);
    const { top, sides } = read(actor), at = `${actor.group.name} at ${t.toFixed(1)} s`;
    const [l, r] = sides;
    const middle = (l.shoulder.x + r.shoulder.x) / 2;
    const seen = { rise: [], out: [], bend: [] };
    for (const { shoulder, elbow, wrist, hand } of sides) {
      const s = Math.sign(shoulder.x - middle), upper = elbow.clone().sub(shoulder), fore = wrist.clone().sub(elbow);
      const tip = hand.reduce((a, b) => (a.y > b.y ? a : b)), out = (wrist.x - shoulder.x) * s;
      const bend = deg(upper.angleTo(fore));
      assert.ok(out < 0.16, `${at}: the hand is ${(out * 100).toFixed(0)} cm out from the shoulder, as in a T`);
      assert.ok(Math.abs(elbow.x - shoulder.x) < 0.75 * upper.length(), `${at}: the upper arm goes straight out to the side`);
      assert.ok(wrist.z > 0.12 && tip.z > 0.12, `${at}: the hands are not before him (${wrist.z.toFixed(2)} m)`);
      assert.ok(bend > 12 && bend < 145, `${at}: the elbow bends ${bend.toFixed(0)}°`);
      assert.ok(tip.y > wrist.y + 0.08, `${at}: the fingers do not point up`);
      // With the fingers up and the thumb towards the middle, the palm looks at the people.
      const along = tip.clone().sub(wrist).setZ(0).normalize(), across = V3(along.y, -along.x, 0).multiplyScalar(-s);
      let [inner, outer] = [0, 0];
      for (const p of hand) {
        const d = p.clone().sub(wrist);
        const share = d.dot(along) / tip.distanceTo(wrist);
        if (share < 0.15 || share > 0.7) continue;
        inner = Math.max(inner, d.dot(across)); outer = Math.max(outer, -d.dot(across));
      }
      assert.ok(inner > outer + 0.008, `${at}: the thumb is on the outer side, so the palm looks at himself (${(inner * 100).toFixed(1)} and ${(outer * 100).toFixed(1)} cm)`);
      if (gadol) assert.ok(tip.y < top && wrist.y > shoulder.y - 0.12, `${at}: the hands of the Kohen Gadol are at ${tip.y.toFixed(2)} m, his head ends at ${top.toFixed(2)} m (Tamid 7:2)`);
      else assert.ok(tip.y > top, `${at}: the hands end at ${tip.y.toFixed(2)} m, below the top of the head at ${top.toFixed(2)} m (Sotah 38a)`);
      seen.rise.push(tip.y - top); seen.out.push(out); seen.bend.push(bend);
    }
    return seen;
  };
  await check('blessing: daily_birkas_kohanim_shir has no T-pose in any era, from the first frame through a whole round', () => {
    let men = 0;
    const all = { rise: [], out: [], bend: [] };
    for (const { id } of TEMPLE_ERAS) {
      const cast = buildDailyAvodahCast('daily_birkas_kohanim_shir', avodahAnchorsFor(id), lib, false, true);
      const blessing = cast.actors.filter((a) => /birchas_kohanim/.test(a.group.name));
      assert.ok(blessing.length >= 2, `${id}: ${blessing.length} Kohanim bless`);
      for (const actor of blessing) {
        men++;
        // The clock stands still at 0 when the scene is opened paused.
        for (let t = 0; t <= 24; t += id === 'bayis_shlishi' ? 0.25 : 1) for (const [k, v] of Object.entries(judge(actor, t, false))) all[k].push(...v);
      }
      cast.dispose();
    }
    const span = (v, unit = 100) => `${(Math.min(...v) * unit).toFixed(0)} to ${(Math.max(...v) * unit).toFixed(0)}`;
    return `${men} Kohanim, fingers ${span(all.rise)} cm above the head, hands ${span(all.out)} cm out from the shoulder, elbows ${span(all.bend, 1)}°`;
  });
  await check('blessing: the Kohen Gadol keeps his hands below the Tzitz', () => {
    for (const role of ['kohen_gadol', 'kohen_gadol_lavan']) {
      const actor = createLivingActor({ role, action: 'birchas_kohanim', at: [0, 0, 0], seed: 5 }, lib);
      for (let t = 0; t <= 22; t += 0.5) judge(actor, t, true);
      actor.dispose();
    }
  });
  await check('blessing: the first picture of a paused clock is that of the running one, and the round closes', () => {
    const spec = { role: 'kohen', action: 'birchas_kohanim', at: [0, 0, 0], seed: 61 };
    const [paused, running] = [createLivingActor(spec, lib), createLivingActor(spec, lib)];
    const spots = (actor, t) => { actor.update(t); return read(actor).sides.flatMap(({ elbow, wrist }) => [elbow, wrist]); };
    const first = spots(paused, 0);
    for (let t = 0; t < 7; t += 0.5) running.update(t);
    spots(running, 0).forEach((p, i) => assert.ok(p.distanceTo(first[i]) < 1e-6, 'the pose at 0 depends on what was drawn before'));
    let [fast, before] = [0, first];
    for (let t = 1 / 30; t <= 41; t += 1 / 30) {
      const now = spots(running, t);
      now.forEach((p, i) => { fast = Math.max(fast, p.distanceTo(before[i]) * 30); });
      before = now;
    }
    assert.ok(fast < 0.6, `a joint moves at ${fast.toFixed(2)} m/s`);
    paused.dispose(); running.dispose();
    return `the fastest joint moves at ${(fast * 100).toFixed(0)} cm/s over two rounds`;
  });
}

// ---------------------------------------------------------------------------
// The gait
// ---------------------------------------------------------------------------
if (wanted('gait')) {
  const { createHeroAssetScope } = await load('engine/assetLibrary');
  const { createHumanGait } = await load('builders/humanRigGait');
  const { clone } = await vite.ssrLoadModule('/node_modules/three/examples/jsm/utils/SkeletonUtils.js');
  const scope = createHeroAssetScope();
  const spot = (o) => V3().setFromMatrixPosition(o.matrixWorld), facing = (o) => o.getWorldQuaternion(new THREE.Quaternion());
  const angle = (q) => 2 * Math.acos(Math.min(1, Math.abs(q.w)));
  const JOINTS = [['spine', 'pelvis'], ['chest', 'spine'], ['neck', 'chest'], ['head', 'neck'], ...['L', 'R'].flatMap((s) => [[`thigh${s}`, 'pelvis'], [`shin${s}`, `thigh${s}`], [`foot${s}`, `shin${s}`], [`upperArm${s}`, 'chest'], [`forearm${s}`, `upperArm${s}`], [`hand${s}`, `forearm${s}`]])];
  const modes = [
    ['auto', 0.5, 0], ['auto', 0.9, 0], ['auto', 1.3, 0], ['auto', 0.8, 0.28], ['auto', 0.8, -0.28],
    ['idle', 0, 0], ['semichah', 0, 0], ['avodah_hold', 0, 0], ['prayer_bow', 0, 0], ['blessing', 0, 0],
  ];
  /** One person, with the angles of the joints against the sculpted pose and the places of the joints. */
  const person = async (name, tier = 'lite') => {
    const rig = clone(await scope.load(name, tier));
    rig.updateMatrixWorld(true);
    const bones = {};
    rig.traverse((o) => { if (o.isBone) bones[o.name] = o; });
    const rest = Object.fromEntries(Object.entries(bones).map(([k, o]) => [k, facing(o).invert()]));
    const turn = (k) => facing(bones[k]).multiply(rest[k]);
    const joint = (k, of) => turn(of).invert().multiply(turn(k));
    /** Signed bend of a hinge: above zero is the way in which it can go. */
    const hinge = (a, b, c, sign) => {
      const [upper, lower] = [spot(bones[b]).sub(spot(bones[a])).normalize(), spot(bones[c]).sub(spot(bones[b])).normalize()];
      return deg(Math.atan2(V3().crossVectors(upper, lower).dot(V3(1, 0, 0).applyQuaternion(turn(a))) * sign, upper.dot(lower)));
    };
    const euler = new THREE.Euler();
    const yaw = (k) => deg(euler.setFromQuaternion(turn(k), 'YXZ').y), pitch = (k) => deg(euler.setFromQuaternion(turn(k), 'YXZ').x);
    // The skin of the soles: what stands on the ground.
    const soles = [];
    rig.traverse((m) => {
      if (!m.isSkinnedMesh || !/skin|stocking/i.test(m.name)) return;
      const { skinIndex, skinWeight, position } = m.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        const by = { footL: 0, footR: 0 };
        for (let k = 0; k < 4; k++) { const b = m.skeleton.bones[skinIndex.getComponent(i, k)].name; if (b in by) by[b] += skinWeight.getComponent(i, k); }
        if (Math.max(by.footL, by.footR) > 0.9 && m.getVertexPosition(i, V3()).applyMatrix4(m.matrixWorld).y < 0.03) soles.push([m, i, by.footL > by.footR ? 0 : 1]);
      }
    });
    assert.ok(soles.length > 20, `${name}: no soles`);
    return { name, rig, bones, joint, hinge, yaw, pitch, soles };
  };
  const PEOPLE = ['hero_kohen_lavan_sculpt', 'hero_kohen_gadol_sculpt', 'hero_levi_sculpt', 'hero_pilgrim_man_sculpt', 'hero_pilgrim_woman_sculpt'];
  const FPS = 60;
  for (const name of PEOPLE) {
    const who = await person(name), { rig, bones, joint, hinge, yaw, pitch, soles } = who;
    const short = name.slice(5, -7);
    const gait = (slope) => createHumanGait(rig, { phase: 3, roll: /woman/.test(name) ? 0.1 : 1, belowTzitz: /gadol/.test(name), ...(slope ? { ground: (_x, z) => z * slope } : {}) });
    const walkStats = [];
    await check(`gait: ${short} — planted feet stay, joints keep their limits and nothing jerks in all ${modes.length} modes`, () => {
      const worst = { slide: 0, speed: 0, spike: 0, knee: [Infinity, -Infinity], elbow: [Infinity, -Infinity] };
      for (const [mode, speed, slope] of modes) {
        const g = gait(slope), at = `${mode}${speed ? ` at ${speed} m/s` : ''}${slope ? ` on a slope of ${slope}` : ''}`;
        const contact = new Map(), p = V3(), seen = { lean: [], pelvis: [], chest: [], head: [], knees: [], swing: { shoulder: [], elbow: [], hand: [] }, support: [0, 0, 0], steps: 0, dip: [] };
        g.reset();
        let gone = 0, before = null;
        const quickness = {};
        for (let f = 0; f < 5 * FPS; f++) {
          // He sets off as a man does: half a second from rest to his full speed.
          const pace = speed * Math.min(1, (f + 1) / (FPS / 2));
          g.update(f / FPS, 1 / FPS, pace, mode);
          if (f) gone += pace / FPS;
          rig.updateMatrixWorld(true);
          const settled = f > FPS;
          // A point of the sole that lies on the ground keeps its place in the world for as long as it lies there.
          if (speed) {
            const fresh = new Set(), down = [false, false];
            soles.forEach(([m, i, side], n) => {
              if (!fresh.has(m)) { m.skeleton.update(); fresh.add(m); }
              m.getVertexPosition(i, p).applyMatrix4(m.matrixWorld);
              const over = p.y - p.z * slope;
              assert.ok(over > -0.012, `${at}: the sole is ${(-over * 1000).toFixed(1)} mm in the ground`);
              if (over < 0.006) down[side] = true;
              if (over > 3e-4) { contact.delete(n); return; }
              const was = contact.get(n);
              if (!was) contact.set(n, [p.x, p.z + gone]);
              else worst.slide = Math.max(worst.slide, Math.hypot(p.x - was[0], p.z + gone - was[1]));
            });
            if (settled) { seen.support[down[0] + down[1]]++; seen.dip.push(spot(bones.pelvis).y); }
          }
          const now = Object.fromEntries(JOINTS.map(([k, of]) => [k, joint(k, of)]));
          if (before) for (const k in now) {
            const q = before[k].clone().invert().multiply(now[k]), quick = angle(q) * FPS;
            (quickness[k] ??= []).push(V3(q.x, q.y, q.z).setLength(q.w < 0 ? -1 : 1).multiplyScalar(quick));
          }
          before = now;
          for (const s of ['L', 'R']) {
            const knee = hinge(`thigh${s}`, `shin${s}`, `foot${s}`, 1), elbow = hinge(`upperArm${s}`, `forearm${s}`, `hand${s}`, -1);
            worst.knee = [Math.min(worst.knee[0], knee), Math.max(worst.knee[1], knee)];
            worst.elbow = [Math.min(worst.elbow[0], elbow), Math.max(worst.elbow[1], elbow)];
            assert.ok(knee > -0.5 && knee < 100, `${at}: the knee is at ${knee.toFixed(1)}°`);
            assert.ok(elbow > -0.5 && elbow < 142, `${at}: the elbow is at ${elbow.toFixed(1)}°`);
            assert.ok(deg(angle(now[`hand${s}`])) < 72, `${at}: the wrist is at ${deg(angle(now[`hand${s}`])).toFixed(0)}°`);
            assert.ok(deg(angle(now[`foot${s}`])) < 50, `${at}: the ankle is at ${deg(angle(now[`foot${s}`])).toFixed(0)}°`);
            assert.ok(deg(angle(now[`upperArm${s}`])) < 165, `${at}: the shoulder is at ${deg(angle(now[`upperArm${s}`])).toFixed(0)}°`);
          }
          const neck = deg(angle(joint('head', 'chest')));
          assert.ok(neck < 55, `${at}: the neck is at ${neck.toFixed(0)}°`);
          if (settled && speed) {
            seen.lean.push(pitch('chest')); seen.pelvis.push(yaw('pelvis')); seen.chest.push(yaw('chest')); seen.head.push(yaw('head')); seen.knees.push(hinge('thighL', 'shinL', 'footL', 1));
            // How far the arm is forward at each joint: the hand and the elbow follow the shoulder.
            seen.swing.shoulder.push(pitch('upperArmL')); seen.swing.elbow.push(pitch('forearmL') - pitch('upperArmL')); seen.swing.hand.push(pitch('handL') - pitch('forearmL'));
          }
        }
        for (const [k, v] of Object.entries(quickness)) v.forEach((turning, f) => {
          // The knee of one who walks fast, or down a slope, turns at up to 12 rad/s.
          const quick = turning.length();
          worst.speed = Math.max(worst.speed, quick);
          assert.ok(quick < 13, `${at}: ${k} turns at ${quick.toFixed(1)} rad/s in frame ${f}`);
          // A spike is one frame that stands out from the two beside it. A joint that jumps by 2° does so by 2 rad/s.
          if (!f || f === v.length - 1) return;
          const spike = turning.distanceTo(p.addVectors(v[f - 1], v[f + 1]).multiplyScalar(0.5));
          worst.spike = Math.max(worst.spike, spike);
          assert.ok(spike < 5, `${at}: ${k} jerks in frame ${f}: ${v.slice(Math.max(0, f - 2), f + 3).map((w) => w.length().toFixed(1)).join(', ')} rad/s`);
        });
        if (speed) walkStats.push({ mode, speed, slope, at, ...seen });
        g.reset();
      }
      assert.ok(worst.slide <= 0.004, `a planted sole slides ${(worst.slide * 1000).toFixed(1)} mm`);
      return `slide ${(worst.slide * 1000).toFixed(1)} mm, fastest joint ${worst.speed.toFixed(1)} rad/s, ${worst.spike.toFixed(1)} rad/s off its neighbours in one frame at the most, knees ${worst.knee.map((v) => v.toFixed(0)).join('–')}°, elbows ${worst.elbow.map((v) => v.toFixed(0)).join('–')}°`;
    });
    await check(`gait: ${short} — from each mode to each other one, in Lite and HD, nothing jumps from one frame to the next`, async () => {
      const MODES = ['idle', 'walk', 'semichah', 'avodah_hold', 'prayer_bow', 'blessing'], ARMS = ['L', 'R'].flatMap((s) => [`forearm${s}`, `hand${s}`]);
      const notes = [];
      for (const tier of ['lite', 'hd']) {
        const he = await person(name, tier), places = ARMS.map(() => [V3(), V3(), V3()]);
        let changes = 0;
        const most = { step: 0, turn: 0, jolt: 0 };
        // The other mode comes after two seconds, when the pose stands, and stays; or it comes and goes within a quarter of a second, in the middle of a movement.
        for (const from of MODES) for (const to of MODES) for (const [stand, stay] of [[2, 2], [0.25, 0.25]]) {
          if (from === to) continue;
          const g = createHumanGait(he.rig, { phase: 3, roll: /woman/.test(name) ? 0.1 : 1, belowTzitz: /gadol/.test(name) }), end = (stand + stay + (stay < 1 ? 1.5 : 0)) * FPS;
          g.reset();
          changes++;
          let before = null;
          for (let f = 0; f < end; f++) {
            const mode = f >= stand * FPS && f < (stand + stay) * FPS ? to : from;
            const at = `${tier}, ${from} → ${to}${stay < 1 ? ' and back' : ''}, frame ${f - stand * FPS}`;
            g.update(f / FPS, 1 / FPS, mode === 'walk' ? 0.9 : 0, mode);
            he.rig.updateMatrixWorld(true);
            places.forEach((p, i) => { p.push(p.shift()); p[2].copy(spot(he.bones[ARMS[i]])); });
            const now = JOINTS.map(([k, of]) => he.joint(k, of));
            if (before) {
              now.forEach((q, i) => {
                const turn = deg(angle(before[i].clone().invert().multiply(q)));
                most.turn = Math.max(most.turn, turn);
                assert.ok(turn < 13, `${at}: ${JOINTS[i][0]} turns by ${turn.toFixed(1)}° in one frame`);
              });
              places.forEach(([, a, b], i) => {
                const step = a.distanceTo(b) * 1000;
                most.step = Math.max(most.step, step);
                assert.ok(step < 60, `${at}: ${ARMS[i]} goes ${step.toFixed(0)} mm in one frame`);
              });
            }
            // A jolt: from one frame to the next a joint goes on at another speed.
            if (f > 1) places.forEach(([a, b, c], i) => {
              const jolt = Math.hypot(c.x - 2 * b.x + a.x, c.y - 2 * b.y + a.y, c.z - 2 * b.z + a.z) * 1000;
              most.jolt = Math.max(most.jolt, jolt);
              assert.ok(jolt < 40, `${at}: the step of ${ARMS[i]} changes by ${jolt.toFixed(0)} mm`);
            });
            for (const s of ['L', 'R']) {
              const elbow = he.hinge(`upperArm${s}`, `forearm${s}`, `hand${s}`, -1), wrist = deg(angle(he.joint(`hand${s}`, `forearm${s}`)));
              assert.ok(elbow > -0.5 && elbow < 142, `${at}: the elbow is at ${elbow.toFixed(1)}°`);
              assert.ok(wrist < 75, `${at}: the wrist is at ${wrist.toFixed(0)}°`);
            }
            before = now;
          }
          g.reset();
        }
        notes.push(`${tier}: ${changes} changes, the wrist goes ${most.step.toFixed(0)} mm and a joint turns ${most.turn.toFixed(1)}° in a frame at the most, and a step differs from the one before it by ${most.jolt.toFixed(0)} mm`);
      }
      return notes.join('; ');
    });
    await check(`gait: ${short} — who is at full speed from one frame to the next still sets his foot down in time`, () => {
      // No man does this, but a scene may. The first step is hurried then, so its limit is wider: 18 rad/s. It was 18.7 before this cycle.
      let quickest = 0;
      for (const speed of [0.5, 0.9, 1.3]) {
        const g = gait(0);
        g.reset();
        g.update(0, 1 / FPS, 0, 'auto');
        let before = null;
        for (let f = 1; f < FPS; f++) {
          g.update(f / FPS, 1 / FPS, speed, 'auto');
          rig.updateMatrixWorld(true);
          const now = JOINTS.map(([k, of]) => joint(k, of));
          if (before) now.forEach((q, i) => { quickest = Math.max(quickest, angle(before[i].clone().invert().multiply(q)) * FPS); });
          before = now;
        }
        g.reset();
      }
      assert.ok(quickest < 18, `a joint turns at ${quickest.toFixed(1)} rad/s`);
      return `${quickest.toFixed(1)} rad/s at the most`;
    });
    await check(`gait: ${short} — weight, lean, counter-turn and the late hand in the walk`, () => {
      assert.ok(walkStats.length === 5, 'the walks did not run');
      const range = (v) => Math.max(...v) - Math.min(...v), mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
      const correlation = (a, b, lag = 0) => {
        const [x, y] = [a.slice(0, a.length - lag), b.slice(lag)], [mx, my] = [mean(x), mean(y)];
        let [xy, xx, yy] = [0, 0, 0];
        x.forEach((v, i) => { xy += (v - mx) * (y[i] - my); xx += (v - mx) ** 2; yy += (y[i] - my) ** 2; });
        return xy / Math.sqrt(xx * yy || 1);
      };
      const lagOf = (a, b) => { let best = [-2, 0]; for (let lag = 0; lag < 30; lag++) { const c = correlation(a, b, lag); if (c > best[0]) best = [c, lag]; } return best; };
      const flat = walkStats.filter((s) => !s.slope), notes = [], dips = [];
      for (const s of flat) {
        const [air, one, both] = s.support, all = air + one + both;
        assert.ok(air === 0, `${s.at}: both feet are off the ground in ${air} frames`);
        assert.ok(both / all > 0.12 && both / all < 0.62, `${s.at}: both feet stand for ${(100 * both / all).toFixed(0)} % of the time`);
        // The pelvis turns one way and the chest the other. The head turns less than either.
        assert.ok(correlation(s.pelvis, s.chest) < -0.5, `${s.at}: pelvis and chest turn together (${correlation(s.pelvis, s.chest).toFixed(2)})`);
        assert.ok(range(s.head) < Math.max(range(s.pelvis), range(s.chest)) + 1.5, `${s.at}: the head turns ${range(s.head).toFixed(1)}°`);
        // The knee gives twice in a cycle: a little under the weight, and much in the swing. So does the height of the hips.
        assert.ok(range(s.dip) > 0.006 && range(s.dip) < 0.08, `${s.at}: the hips go up and down by ${(range(s.dip) * 1000).toFixed(0)} mm`);
        assert.ok(range(s.knees) > 18, `${s.at}: the knee bends by only ${range(s.knees).toFixed(0)}°`);
        notes.push(`${mean(s.lean).toFixed(1)}°`); dips.push((range(s.dip) * 1000).toFixed(0));
      }
      const lean = flat.map((s) => mean(s.lean));
      assert.ok(lean[0] < lean[1] && lean[1] < lean[2] && lean[2] < 8, `the lean does not grow with the speed: ${lean.map((v) => v.toFixed(1)).join(', ')}`);
      const quick = flat[1];
      const late = [lagOf(quick.swing.shoulder, quick.swing.elbow), lagOf(quick.swing.shoulder, quick.swing.hand)];
      assert.ok(late.every(([c]) => Math.abs(c) > 0.5), `the elbow and the wrist do not follow the swing of the shoulder: ${late.map(([c, l]) => `${c.toFixed(2)} at ${l}`).join(', ')}`);
      assert.ok(late[0][1] > 0 && late[1][1] > late[0][1] && late[1][1] < 0.25 * FPS, `the hand does not come after the elbow, and the elbow after the shoulder: ${late.map(([, l]) => l).join(' and ')} frames`);
      return `lean ${notes.join(', ')}, hips up and down ${dips.join(', ')} mm, the elbow follows by ${(late[0][1] / FPS * 1000).toFixed(0)} ms and the wrist by ${(late[1][1] / FPS * 1000).toFixed(0)} ms`;
    });
    await check(`gait: ${short} — the cycle closes, a clock that starts again gives no jolt, and the blessing stands in the first frame`, () => {
      const pose = () => JOINTS.map(([k, of]) => joint(k, of)), apart = (a, b) => Math.max(...a.map((q, i) => deg(angle(q.clone().invert().multiply(b[i])))));
      const notes = [];
      for (const speed of [0.5, 0.9, 1.3]) {
        const g = gait(0), poses = [];
        g.reset();
        for (let f = 0; f < 6 * FPS; f++) { g.update(f / FPS, 1 / FPS, speed, 'auto'); rig.updateMatrixWorld(true); poses.push(pose()); }
        // The period is where the pose comes back. It is between half a second and two and a half.
        const from = 3 * FPS;
        let best = [Infinity, 0];
        for (let lag = 0.5 * FPS; lag < 2.5 * FPS; lag++) { const d = apart(poses[from], poses[from + lag]); if (d < best[0]) best = [d, lag]; }
        assert.ok(best[0] < 4, `at ${speed} m/s the pose never comes back: ${best[0].toFixed(1)}°`);
        notes.push(`${(best[1] / FPS).toFixed(2)} s`);
        g.reset();
      }
      for (const [mode, speed] of [['auto', 0.9], ['idle', 0], ['semichah', 0], ['avodah_hold', 0], ['prayer_bow', 0], ['blessing', 0]]) {
        const g = gait(0);
        g.reset();
        for (let f = 0; f < 4 * FPS; f++) g.update(f / FPS, 1 / FPS, speed, mode);
        rig.updateMatrixWorld(true);
        const end = pose();
        g.update(0, 1 / FPS, speed, mode);
        rig.updateMatrixWorld(true);
        const jolt = apart(end, pose());
        assert.ok(jolt < 9, `${mode}: ${jolt.toFixed(1)}° in the one frame in which the clock starts again`);
        g.reset();
      }
      const g = gait(0), gadol = /gadol/.test(name);
      g.reset();
      g.update(0, 0, 0, 'blessing');
      rig.updateMatrixWorld(true);
      const still = pose();
      const crown = spot(bones.head).y;
      for (const s of ['L', 'R']) {
        const [shoulder, elbow, wrist] = [`upperArm${s}`, `forearm${s}`, `hand${s}`].map((k) => spot(bones[k]));
        const out = Math.abs(wrist.x) - Math.abs(shoulder.x);
        assert.ok(wrist.z > shoulder.z + 0.12 && out < 0.12, `the hand is ${(out * 100).toFixed(0)} cm out and ${(wrist.z - shoulder.z).toFixed(2)} m before the shoulder in the first frame`);
        assert.ok(gadol ? wrist.y < crown && wrist.y > shoulder.y - 0.2 : wrist.y > crown, `the wrist is at ${wrist.y.toFixed(2)} m, the head begins at ${crown.toFixed(2)} m`);
        assert.ok(elbow.distanceTo(wrist) > 0.15);
      }
      for (let f = 0; f < 60; f++) g.update(0, 0, 0, 'blessing');
      rig.updateMatrixWorld(true);
      assert.ok(apart(still, pose()) < 0.05, `a paused clock does not give a still picture: ${apart(still, pose()).toFixed(3)}°`);
      g.reset();
      return `cycles of ${notes.join(', ')}`;
    });
  }
}

/** What a straight line meets, the nearest first. */
const alongRay = (triangles, from, way) => {
  ray.set(from, way);
  const hits = [];
  for (const t of triangles) {
    const [a, b, c] = t.points;
    if (ray.intersectTriangle(a, b, c, false, hitPoint)) hits.push({ far: hitPoint.distanceTo(from), at: hitPoint.clone(), t });
  }
  return hits.sort((a, b) => a.far - b.far);
};

// ---------------------------------------------------------------------------
// The Western Wall today
// ---------------------------------------------------------------------------
if (wanted('kotel')) {
  const lib = await library();
  const [{ buildExistingPlatform }, { HERODIAN_WORLD_METERS: wall }, { STONE_LATTICES }] =
    await Promise.all([load('builders/existingPlatform'), load('data/herodianMount'), load('materials/textures')]);
  const sheni = await secondTemple();
  const today = withCanvas(() => buildExistingPlatform(lib));
  today.setVisible(true);
  today.group.updateMatrixWorld(true);
  const isPaving = (o) => /pavement/.test(o.material.name);
  /** A line along the wall from `a` to `b`: a place `u` metres on, `out` metres before the wall, at height `y`. West is out. */
  const lineOf = (a, b) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]), [x, z] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const outward = V3(z, 0, -x);
    assert.ok(outward.x < -0.9, 'the outer side of the Western Wall is not to the west');
    return { outward, at: (u, out, y) => V3(a[0] + x * u + outward.x * out, y, a[1] + z * u + outward.z * out), of: (p) => (p[0] - a[0]) * x + (p[1] - a[1]) * z };
  };
  const south = lineOf(wall.sw, wall.bend), north = lineOf(wall.bend, wall.nw);
  // From the surveys: Barclay's Gate is 82 m north of the corner and 8.80 m high, its lintel 2.10 m. Warren's Gate is 46 m north of Wilson's Arch.
  const warren = north.of(wall.wilson) + 46;
  const box = new THREE.Box3().setFromPoints([south.at(70, 6, -19), south.at(94, -3, -4), north.at(warren - 8, 6, -19), north.at(warren + 8, -3, 0)]);
  const drawn = trianglesIn(today.group, box, 1);
  await check('kotel: no broad upright face anywhere on the platform has the round marks of the paving', () => {
    const wide = [];
    let paving = 0;
    for (const { points: [a, b, c] } of trianglesIn(today.group, new THREE.Box3(V3(-400, -60, -400), V3(400, 60, 400)), 1, isPaving)) {
      paving++;
      const [p, q] = [b.clone().sub(a), c.clone().sub(a)], normal = V3().crossVectors(p, q), area = normal.length() / 2;
      if (area < 1e-6 || Math.abs(normal.y / (2 * area)) > 0.5) continue;
      // The radius of the circle within it. The edge of a slab, however long, is narrow.
      const inside = 2 * area / (p.length() + q.length() + b.distanceTo(c));
      if (inside > 0.2) wide.push(`${a.toArray().map((v) => v.toFixed(1))}`);
    }
    assert.ok(paving > 1000, `only ${paving} triangles of paving`);
    assert.equal(wide.length, 0, `${wide.length} upright faces are paved, at ${wide.slice(0, 3).join(' and ')}`);
    return `${paving} triangles of paving`;
  });
  await check("kotel: the infill of Barclay's and Warren's gates, and the lintel, are courses of masonry with nothing in the same plane", () => {
    let looked = 0, close = Infinity;
    const heights = [];
    for (const [line, u, y0, y1, name] of [[south, 82, -18.6, -5.8, 'Barclay'], [north, warren, -17, -3.4, 'Warren']]) {
      for (let du = -3.7; du <= 3.7; du += 0.37) for (let y = y0; y < y1; y += 0.23) {
        const hits = alongRay(drawn, line.at(u + du, 5, y), line.outward.clone().negate());
        if (!hits.length) continue;
        const first = hits[0], mesh = first.t.mesh;
        looked++;
        assert.ok(!isPaving(mesh), `${name}: paving at ${du.toFixed(1)} m from the middle, height ${y.toFixed(1)}`);
        // Two faces of different meshes, or of one, that share a plane flicker.
        for (const other of hits.slice(1)) if (other.t.points[0] !== first.t.points[0] && other.far - first.far > 1e-5) { close = Math.min(close, other.far - first.far); break; }
        const twin = hits.find((h) => h !== first && h.far - first.far < 0.002 && h.t.mesh !== mesh);
        assert.ok(!twin, `${name}: ${mesh.name} and ${twin?.t.mesh.name} share a plane at ${first.at.toArray().map((v) => v.toFixed(2))}`);
        const tint = luminance(mesh.material.color);
        assert.ok(tint >= 0.55, `${name}: ${mesh.name} is dark, ${tint.toFixed(2)}`);
      }
      heights.push(name);
    }
    assert.ok(looked > 700, `only ${looked} lines met the wall`);
    // The opening is as high as it was measured, and one looks 10 cm deep into it.
    const depth = (y) => alongRay(drawn, south.at(82, 5, y), south.outward.clone().negate())[0].far;
    const edge = (from, to) => { const start = depth(from); let [a, b] = [from, to]; while (Math.abs(b - a) > 0.002) { const m = (a + b) / 2; Math.abs(depth(m) - start) < 0.03 ? a = m : b = m; } return a; };
    const [low, high] = [edge(-13, -17.6), edge(-13, -7.8)];
    assert.ok(Math.abs(low + 17.08) < 0.02 && Math.abs(high + 8.28) < 0.02, `the opening goes from ${low.toFixed(2)} to ${high.toFixed(2)} m`);
    return `${looked} places looked at, the infill of Barclay's Gate is ${(high - low).toFixed(2)} m high, nearest face behind another ${(close * 1000).toFixed(0)} mm`;
  });
  await check('kotel: the stones of the infill are laid level, in courses of the size of stones', () => {
    const notes = [];
    for (const [line, u, y, name] of [[south, 82, -13, 'Barclay'], [north, warren, -9, 'Warren']]) {
      const { t } = alongRay(drawn, line.at(u, 5, y), line.outward.clone().negate())[0], g = t.mesh.geometry, uv = g.getAttribute('uv'), position = g.getAttribute('position');
      // The same triangle in the mesh, to read how the photograph lies on it.
      let found = null;
      const p = V3(), index = g.index;
      for (let i = 0; i < (index ? index.count : position.count) && !found; i += 3) {
        const ids = [0, 1, 2].map((j) => (index ? index.getX(i + j) : i + j));
        if (ids.every((id, j) => p.fromBufferAttribute(position, id).applyMatrix4(t.mesh.matrixWorld).distanceTo(t.points[j]) < 1e-4)) found = ids;
      }
      assert.ok(found, `${name}: the face is not in its mesh`);
      const [a, b, c] = t.points, e1 = b.clone().sub(a), e2 = c.clone().sub(a);
      const [du1, dv1, du2, dv2] = [uv.getX(found[1]) - uv.getX(found[0]), uv.getY(found[1]) - uv.getY(found[0]), uv.getX(found[2]) - uv.getX(found[0]), uv.getY(found[2]) - uv.getY(found[0])];
      const det = du1 * dv2 - du2 * dv1;
      const alongU = e1.clone().multiplyScalar(dv2).addScaledVector(e2, -dv1).divideScalar(det), alongV = e2.clone().multiplyScalar(du1).addScaledVector(e1, -du2).divideScalar(det);
      assert.ok(Math.abs(alongU.y) < 1e-3 * alongU.length() && Math.abs(alongV.y) > 0.999 * alongV.length(), `${name}: the courses are not level`);
      const course = alongV.length() / STONE_LATTICES.ashlar.rows, stone = alongU.length() / STONE_LATTICES.ashlar.cols;
      assert.ok(course > 0.4 && course < 1.2 && stone > course, `${name}: a course is ${course.toFixed(2)} m high, a stone ${stone.toFixed(2)} m long`);
      notes.push(`${name} ${course.toFixed(2)} × ${stone.toFixed(2)} m`);
    }
    return notes.join(', ');
  });
  await check('kotel: materials with one program key have one program, so that no wall is drawn with the shader of another', () => {
    const program = (material) => {
      const shader = { uniforms: {}, defines: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
      material.onBeforeCompile(shader, {});
      return `${shader.vertexShader}\n${shader.fragmentShader}`;
    };
    // The same stone in its two frames: that of the world today, and the amos of an era, which grow with the amah. And the plain stone.
    const walls = new Set([lib.jerusalemLimestone]);
    for (const { group } of [today, sheni]) group.traverse((o) => { if (o.isMesh && o.material.userData?.tsl?.herodianAshlar) walls.add(o.material); });
    const made = [...walls].map((material) => ({ key: material.customProgramCacheKey(), text: program(material), name: material.name }));
    for (const a of made) for (const b of made) if (a.key === b.key) assert.ok(a.text === b.text, `${a.name} and ${b.name} have the key "${a.key.slice(0, 60)}" and two programs`);
    const drafted = new Set(made.filter(({ text }) => /tbHerodian|TbHerodian/.test(text)).map(({ key }) => key));
    assert.ok(drafted.size >= 2 && made.length > drafted.size, `${drafted.size} drafted programs among ${made.length} stones`);
    return `${made.length} stones, keys ${[...drafted].join(', ')}`;
  });
  today.dispose?.();
}

// ---------------------------------------------------------------------------
// The Great Street of Bayis Sheni
// ---------------------------------------------------------------------------
if (wanted('street')) {
  const { HERODIAN_AMOS: wall } = await load('data/herodianMount');
  const { group, eras } = await secondTemple(), marble = (await library()).avneiShish;
  const [a, b] = [wall.sw, wall.bend], long = Math.hypot(b[0] - a[0], b[1] - a[1]), [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  // West of the wall by `d` amos, and `u` amos north of the corner.
  const at = (u, d) => [a[0] + ux * u + uz * d, a[1] + uz * u - ux * d];
  assert.ok(at(0, 10)[0] < a[0], 'the street is not to the west');
  const box = new THREE.Box3().setFromPoints([[-4, 0], [-4, 60], [long, 0], [long, 60]].flatMap(([u, d]) => [V3(at(u, d)[0], -100, at(u, d)[1]), V3(at(u, d)[0], 6, at(u, d)[1])]));
  await check('street: the pavement below the Western Wall is warm stone, also in the shade', () => {
    const floor = shelve(trianglesIn(group, box), 2), seen = new Map();
    let places = 0;
    for (let u = 6; u < long - 6; u += 3) for (let d = 2; d <= 28; d += 1.5) {
      const [x, z] = at(u, d);
      let top = null;
      for (const t of floor.at(x, z)) { const [y] = heightsAt([t], x, z); if (y !== undefined && y < -40 && (!top || y > top.y)) top = { y, mesh: t.mesh }; }
      if (!top) continue;
      places++;
      const { color, name, map } = top.mesh.material;
      const what = seen.get(name) ?? { color, map, places: 0 };
      what.places++;
      seen.set(name, what);
    }
    assert.ok(places > 500, `the street was found at ${places} places only`);
    let warm = 0;
    for (const [name, { color, map, places: n }] of seen) {
      assert.ok(luminance(color) >= 0.55, `${name || 'a surface'} is dark: ${luminance(color).toFixed(2)}`);
      const isWarm = color.b < 0.9 * color.r && color.g < color.r;
      // White marble in the shade has the colour of the sky. The photographs of the other stones are warm by themselves.
      assert.ok(isWarm || name !== marble.name && (!map || map !== marble.map), `white marble lies in the street at ${n} places (${name})`);
      if (isWarm) warm += n;
    }
    const list = [...seen].map(([name, { color, places: n }]) => `${name} ${n} (#${color.getHexString()})`).join(', ');
    assert.ok(warm / places > 0.75, `only ${(100 * warm / places).toFixed(0)} % of the street is warm: ${list}`);
    return list;
  });
  await check('street: by day the sunlit stone around it warms the shade at the foot of the wall, and by night it does not glow', () => {
    const floor = shelve(trianglesIn(group, box), 2), stones = new Map();
    let places = 0;
    for (let u = 6; u < long - 6; u += 2) for (let d = 1; d < 7; d += 1) {
      const [x, z] = at(u, d);
      let top = null;
      for (const t of floor.at(x, z)) { const [y] = heightsAt([t], x, z); if (y !== undefined && y < -40 && (!top || y > top.y)) top = { y, material: t.mesh.material }; }
      if (top) { places++; stones.set(top.material, (stones.get(top.material) ?? 0) + 1); }
    }
    assert.ok(places > 200, `the foot of the wall was found at ${places} places only`);
    const under = (elevation, radiance, lampGlow) => {
      const e = THREE.MathUtils.degToRad(elevation), sunRadiance = new THREE.Color(...radiance);
      eras.setAtmosphere({ sunDirection: V3(0, Math.sin(e), Math.cos(e)), sunRadiance, ambientRadiance: new THREE.Color(0.5, 0.6, 0.8), beamStrength: 1, lampGlow });
      return [...stones].map(([{ emissive, color }, n]) => ({ n, light: emissive.clone(), share: luminance(emissive) / luminance(color.clone().multiply(sunRadiance).multiplyScalar(Math.sin(e) / Math.PI)) }));
    };
    const lit = under(45, [2.4, 2.0, 1.5], 0.12).filter(({ light }) => luminance(light) > 0);
    const warmed = lit.reduce((sum, { n }) => sum + n, 0) / places, shares = lit.map(({ share }) => share);
    assert.ok(warmed > 0.6, `the shade is warmed at ${(100 * warmed).toFixed(0)} % of the places`);
    assert.ok(lit.every(({ light }) => light.r > 1.5 * light.b), 'the light in the shade is not warm');
    assert.ok(shares.every((share) => share > 0.03 && share < 0.2), `the shade gets ${shares.map((v) => (100 * v).toFixed(0))} % of the light of the sun`);
    for (const { light } of under(50, [0.2, 0.25, 0.4], 1)) assert.equal(luminance(light), 0, 'the street glows in the light of the moon');
    return `${(100 * warmed).toFixed(0)} % of ${places} places, ${shares.map((v) => (100 * v).toFixed(0)).join(' and ')} % of the light of the sun`;
  });
  await check('street: each bridge over it throws the shadow of its whole deck', () => {
    const near = shelve(trianglesIn(group, box), 2);
    // What throws a shadow: the meshes marked so, and the plain bodies that are drawn into the shadow alone.
    const casts = shelve(trianglesIn(group, box, AMAH, (o) => o.castShadow), 2);
    let decks = 0;
    const bare = [];
    for (let u = 2; u < long - 2; u += 2) for (let d = 3; d <= 58; d += 2) {
      const [x, z] = at(u, d), surfaces = heightsAt(near.at(x, z), x, z);
      const deck = surfaces.find((y) => y > -1 && y < 0.3), below = surfaces.find((y) => y < -8);
      if (deck === undefined || (below !== undefined && below > -20)) continue;
      decks++;
      if (!heightsAt(casts.at(x, z), x, z).some((y) => Math.abs(y - deck) < 1.6)) bare.push(`${u.toFixed(0)} north, ${d} west`);
    }
    assert.ok(decks > 60, `only ${decks} places are under a bridge`);
    assert.equal(bare.length, 0, `${bare.length} of ${decks} places on the decks throw no shadow, as at ${bare.slice(0, 3).join('; ')}`);
    return `${decks} places on the decks`;
  });
}

// ---------------------------------------------------------------------------
// The terraces beside the south stairs of Bayis Rishon
// ---------------------------------------------------------------------------
const STANDARDS = [['rav_chaim_naeh', 0.48], ['rav_moshe_54', 0.54], ['chazon_ish', 0.576]];
/** Puts an era in the world at its size, as the app does: it grows from the place of the altar's line at -124 amos. */
const atSize = (group, meters) => {
  const s = meters / AMAH, world = group.parent ?? new THREE.Group().add(group);
  world.scale.setScalar(s);
  world.position.set(-124 * AMAH * (1 - s), 0, 0);
  world.updateMatrixWorld(true);
};
if (wanted('ophel')) {
  const [{ WalkGround }, { buildJerusalemTerrain }, { buildJerusalemCity }] = await Promise.all([load('cinematic/flythrough'), load('engine/scene'), load('builders/jerusalemCity')]);
  const lib = await library(), first = await eraOf('bayis_rishon');
  const paint = new THREE.MeshStandardMaterial();
  const plain = new Proxy({}, { get: (_, key) => (key === 'createLinkedVariant' ? () => ({ material: paint, dispose() {} }) : key === 'syncLinked' ? () => {} : paint) });
  const land = withCanvas(() => buildJerusalemTerrain(plain, new Proxy({}, { get: () => ({ value: V3(0, 1, 0) }) }), { vegetation: 0 }));
  const city = withCanvas(() => { const c = buildJerusalemCity(lib); c.setEra('bayis_rishon'); return c; });
  await city.ready;
  city.group.updateMatrixWorld(true);
  // In metres of the world: the bank from the storehouses to the brow of the moat, and what stands on it (jerusalemCity.ts).
  const [west, east, north, south] = [-54.93, 59.5, 285.41, 322.8];
  const box = new THREE.Box3(V3(west - 1, -80, north - 1), V3(east + 1, 10, south + 3));
  const houses = [[-46, -13, 285, 308], [12, 50, 275, 290], [12, 50, 294, 309]];
  const inHouse = (x, z) => houses.some(([a, b, c, d]) => x > a - 0.6 && x < b + 0.6 && z > c - 0.6 && z < d + 0.6);
  /** The way up: its middle goes from (0, 244) by (-2.5, 308) to the bridge over the moat. */
  const onRoad = (x, z) => Math.abs(x - (z < 308 ? -2.5 * (z - 244) / 64 : -2.5 - 2 * (z - 308) / 16)) < 6.6;
  const grounds = {};
  for (const grid of ['fine', 'coarse']) { land.setCoarse(grid === 'coarse'); land.group.updateMatrixWorld(true); grounds[grid] = shelve(trianglesIn(land.group, box, 1, (o) => /terrain|ground|hill/i.test(`${o.name} ${o.parent?.name}`)), 2); }
  const buildings = shelve(trianglesIn(city.group, box, 1), 2);
  for (const [id, meters] of STANDARDS) await check(`ophel: at ${(meters * 100).toFixed(1)} cm to the amah the bank beside the stairs is terraced on both grids of the hill, and one walks on it`, () => {
    first.show({ amahStandard: id });
    atSize(first.group, meters);
    // The towers of the bridge over the moat stand in the lowest terraces, and are not looked at here.
    const built = shelve(trianglesIn(first.group, box, 1, (o) => o.parent?.name !== 'givatiFirstTempleMoat' && !o.userData.shadowOnly), 2);
    const walk = new WalkGround();
    walk.setAmahStandard(id); walk.setEra('bayis_rishon');
    const tops = new Map();
    let [places, highest, deepest] = [0, 0, Infinity];
    const [bare, pierced, apart] = [[], [], []];
    for (let x = west; x <= east; x += 0.5) for (let z = north; z <= south; z += 0.5) {
      if (inHouse(x, z) || onRoad(x, z)) continue;
      places++;
      const hills = Object.values(grounds).map((g) => heightsAt(g.at(x, z), x, z)[0]);
      assert.ok(hills.every(Number.isFinite), `no ground at ${x}, ${z}`);
      const top = heightsAt(built.at(x, z), x, z)[0], hill = Math.max(...hills);
      if (top === undefined || top < hill + 0.005) { bare.push(`${x.toFixed(1)}, ${z.toFixed(1)}${top === undefined ? '' : ` (${(hill - top).toFixed(2)} m)`}`); continue; }
      tops.set(`${x},${z}`, top);
      deepest = Math.min(deepest, top - hill);
      highest = Math.max(highest, top - Math.min(...hills));
      // No house comes up through the terrace.
      const over = heightsAt(buildings.at(x, z), x, z).find((y) => y > top + 0.03 && y < top + 4);
      if (over !== undefined) pierced.push(`${x.toFixed(1)}, ${z.toFixed(1)} (${(over - top).toFixed(2)} m)`);
      const floor = walk.floor((x + 124 * AMAH) / meters - 124, z / meters, (top + 0.05) / meters) * meters;
      // On the joint of two lengths a foot finds the higher one.
      if (Math.abs(floor - top) > 0.08 && ![-0.08, 0.08].some((d) => [[d, 0], [0, d]].some(([dx, dz]) => Math.abs(heightsAt(built.at(x + dx, z + dz), x + dx, z + dz)[0] - floor) < 0.08))) apart.push(`${x.toFixed(1)}, ${z.toFixed(1)}: ${floor.toFixed(2)} and ${top.toFixed(2)}`);
    }
    assert.ok(places > 3000, `${places} places`);
    assert.equal(bare.length, 0, `${bare.length} of ${places} places are bare hill, as at ${bare.slice(0, 4).join('; ')}`);
    assert.equal(pierced.length, 0, `something stands in the terraces at ${pierced.length} places, as at ${pierced.slice(0, 4).join('; ')}`);
    assert.equal(apart.length, 0, `the walker and the picture differ at ${apart.length} places, as at ${apart.slice(0, 4).join('; ')}`);
    // The bank goes down in steps no higher than a man, and each wall is closed down to what lies before it.
    let [walls, tallest, tall] = [0, 0, 0];
    for (const [key, top] of tops) {
      const [x, z] = key.split(',').map(Number), next = tops.get(`${x},${z + 0.5}`);
      if (next === undefined || top - next < 0.3) continue;
      walls++;
      tallest = Math.max(tallest, top - next);
      if (top - next > 2.45) tall++;
      for (const share of [0.04, 0.35, 0.65, 0.94]) {
        const y = next + (top - next) * share;
        assert.ok(distanceTo(built.near(x, z + 0.25, 1), V3(x, y, z + 0.52), V3(0, 0, -1), 1.2) < 1.1, `one looks under the terrace at ${x}, ${z}`);
      }
    }
    // Where a joint of one row is just beside a joint of the next, a hand's width of the wall may be higher.
    assert.ok(walls > 800 && tall < walls / 100 && tallest < 3.2, `${walls} places at the foot of a wall, ${tall} of them higher than 2.45 m, the tallest ${tallest.toFixed(2)} m`);
    return `${places} places, ${(deepest * 100).toFixed(0)} cm to ${highest.toFixed(1)} m over the hill, walls up to 2.45 m, and at ${tall} joints up to ${tallest.toFixed(2)} m`;
  });
  await check('ophel: no stone or earth of a terrace is in the foundation of a storehouse, at each size of the amah on both grids of the hill', () => {
    // The foundations as the city draws them: the block that stands ten metres deep at the corner of each house.
    const all = [[-46, -13, 254, 277], ...houses], around = new THREE.Box3(V3(-60, -90, 250), V3(62, 10, 326));
    const stones = trianglesIn(city.group, around, 1);
    const rims = all.map(([a, b, c, d]) => {
      const own = stones.filter(({ box: t }) => t.min.x > a - 0.01 && t.max.x < b + 0.01 && t.min.z > c - 0.01 && t.max.z < d + 0.01), level = heightsAt(own, a + 0.21, c + 0.23);
      assert.ok(level.length === 2 && level[0] - level[1] > 10, `no foundation at ${a}, ${c}`);
      // It fills the whole plot, up to each corner.
      for (const [x, z] of [[a + 0.02, c + 0.03], [b - 0.02, c + 0.03], [a + 0.02, d - 0.03], [b - 0.02, d - 0.03]]) assert.ok(Math.abs(heightsAt(own, x, z)[0] - level[0]) < 1e-3, `the foundation does not reach ${x}, ${z}`);
      for (const [x, z] of [[a - 0.02, c + 0.3], [b + 0.02, c + 0.3], [a + 0.3, c - 0.02], [a + 0.3, d + 0.02]]) assert.equal(heightsAt(own, x, z).length, 0, `the foundation goes on to ${x}, ${z}`);
      return level[0];
    });
    let [blocks, corners, touching, least] = [0, 0, 0, Infinity];
    for (const [id, meters] of STANDARDS) {
      first.show({ amahStandard: id });
      atSize(first.group, meters);
      const parts = trianglesIn(first.group, around, 1, (o) => o.parent?.name !== 'givatiFirstTempleMoat' && !o.userData.shadowOnly && /dry-stones|limestone|era-earth/i.test(o.material.name));
      // What stands beside the way is of terraces only. The stairs and the road have their own checks.
      const mine = parts.filter(({ box: t }) => !onRoad((t.min.x + t.max.x) / 2, (t.min.z + t.max.z) / 2) && t.min.z > 284);
      assert.ok(mine.length > 1500 && new Set(mine.map((t) => t.mesh.material.name)).size === 3, `${mine.length} triangles of terraces, of ${[...new Set(mine.map((t) => t.mesh.material.name))].join(', ')}`);
      const size = `${(meters * 100).toFixed(1)} cm`;
      for (const { points } of mine) for (const [i, [a, b, c, d]] of all.entries()) {
        blocks++;
        // The part of the triangle that is inside the plot, less a tenth of a millimetre.
        let shape = points;
        for (const [axis, limit, sign] of [['x', a + 1e-4, 1], ['x', b - 1e-4, -1], ['z', c + 1e-4, 1], ['z', d - 1e-4, -1]]) {
          shape = shape.flatMap((p, k) => {
            const q = shape[(k + 1) % shape.length], [u, v] = [(p[axis] - limit) * sign, (q[axis] - limit) * sign];
            return [...(u > 0 ? [p] : []), ...((u > 0) !== (v > 0) ? [p.clone().lerp(q, u / (u - v))] : [])];
          });
        }
        const inside = shape.length ? Math.max(...shape.map((p) => p.y)) - rims[i] : 0;
        assert.equal(shape.length, 0, `${size}: a terrace goes into the foundation at ${points.map((p) => p.toArray().map((v) => v.toFixed(2)).join(', ')).join(' | ')}, ${(inside * 1000).toFixed(0)} mm over its top`);
      }
      // The foot of each corner is in the hill, on both grids, so that nothing hangs in the air, and the terrace comes up to the foundation without a gap.
      const feet = new Map();
      for (const { points: [p, q, t], mesh } of mine) if (/dry-stones/.test(mesh.material.name) && V3().crossVectors(q.clone().sub(p), t.clone().sub(p)).normalize().y < -0.99) for (const v of [p, q, t]) feet.set(`${v.x.toFixed(2)},${v.z.toFixed(2)},${v.y.toFixed(2)}`, v);
      assert.ok(feet.size > 300, `only ${feet.size} corners at the foot of the walls`);
      for (const v of feet.values()) for (const [grid, g] of Object.entries(grounds)) {
        const hill = Math.min(...[[0.01, 0.01], [-0.01, 0.01], [0.01, -0.01], [-0.01, -0.01]].map(([dx, dz]) => heightsAt(g.at(v.x + dx, v.z + dz), v.x + dx, v.z + dz)[0]).filter((y) => y !== undefined));
        if (!Number.isFinite(hill)) continue;
        corners++;
        least = Math.min(least, hill - v.y);
        assert.ok(v.y < hill, `${size}, ${grid}: a corner hangs ${((v.y - hill) * 100).toFixed(0)} cm over the hill at ${v.x.toFixed(2)}, ${v.z.toFixed(2)}`);
      }
      const shelfed = shelfOf(mine);
      for (const [a, b, c, d] of houses) for (let z = Math.max(c, 285) + 0.31; z < d; z += 0.37) for (const [x, way] of [[a - 0.004, a - 0.05], [b + 0.004, b + 0.05]]) {
        if (onRoad(way, z)) continue;
        const [edge, beside] = [x, way].map((at) => heightsAt(shelfed.near(at, z, 0.2), at, z)[0]);
        touching++;
        assert.ok(edge !== undefined && Math.abs(edge - beside) < 1e-3, `${size}: there is a gap between the terrace and the foundation at ${x.toFixed(2)}, ${z.toFixed(2)}`);
      }
    }
    return `${blocks} looks, none inside; ${corners} corners at least ${(least * 100).toFixed(0)} cm in the hill; ${touching} places where a terrace meets a foundation`;
  });
  await check('ophel: the stones of the terraces are matt and light, and cost little', () => {
    first.show();
    atSize(first.group, AMAH);
    const names = new Map();
    let count = 0;
    for (const t of trianglesIn(first.group, new THREE.Box3(V3(west, -80, 309.5), V3(east, 10, south)), 1)) {
      const { x, z } = t.box.getCenter(V3());
      if (onRoad(x, z)) continue;
      count++;
      names.set(t.mesh.material.name, t.mesh.material);
    }
    for (const [name, m] of names) {
      assert.ok(m.roughness >= 0.6 && !(m.metalness > 0.1), `${name} shines`);
      assert.ok(m.side === THREE.FrontSide, `${name} is drawn from both sides`);
      if (!/earth/i.test(name)) assert.ok(luminance(m.color) >= 0.55, `${name} is dark: ${luminance(m.color).toFixed(2)}`);
    }
    assert.ok(count > 100 && count < 6000, `${count} triangles`);
    return `${count} triangles below the storehouses, of ${[...names.keys()].join(', ')}`;
  });
}

// ---------------------------------------------------------------------------
// The way up to Beis HaTevilah
// ---------------------------------------------------------------------------
if (wanted('tevilah')) {
  const { WalkGround, CinematicFlythrough } = await load('cinematic/flythrough');
  const temple = await secondTemple();
  // From the floor of the Azarah, by the stair beside the chamber in the south-west, over its roof, up along the wall and through the door.
  const way = [[-43, 48], [-43, 64], [-40.5, 64.05], [-40.5, 58], [-27.1, 58], [-27.1, 62.35], [-38, 62.35], [-38, 65.7], [-27, 65.7], [-27, 68.6], [-23.7, 68.6]];
  const [azarah, door] = [16.04, 46.9];
  const WAYS = [[0, 0.5, -0.5].map((a) => [Math.cos(a), Math.sin(a)]), Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)])];
  const box = new THREE.Box3(V3(-49, 14, 44), V3(-13, 64, 80)), solid = (o) => !o.userData.shadowOnly && !o.userData.sunbeamMaterial;
  const paths = new Map();
  for (const [id, meters] of STANDARDS) await check(`tevilah: at ${(meters * 100).toFixed(1)} cm to the amah one walks from the Azarah through the door of Beis HaTevilah and back, on the steps that are drawn`, () => {
    temple.show({ amahStandard: id });
    const drawn = shelve(trianglesIn(temple.group, box, AMAH, solid), 1);
    const walk = new WalkGround();
    walk.setAmahStandard(id); walk.setEra('bayis_sheni');
    assert.ok(Math.abs(walk.floor(...way[0], azarah + 0.2) - azarah) < 0.1, 'the way does not begin on the floor of the Azarah');
    assert.ok(Math.abs(walk.floor(...way.at(-1), door + 0.2) - door) < 0.1, 'it does not end on the floor of the house');
    let [steepest, apart, places] = [0, 0, 0];
    const path = [];
    for (const route of [way, [...way].reverse()]) {
      const goal = route.at(-1);
      let at = [route[0][0], walk.floor(...route[0], (route === way ? azarah : door) + 0.2), route[0][1]];
      for (const [x, z] of route.slice(1)) for (let n = 0; Math.hypot(x - at[0], z - at[2]) > 0.05; n++) {
        const left = Math.hypot(x - at[0], z - at[2]), part = Math.min(0.12, left) / left;
        const next = [...walk.step(at, (x - at[0]) * part, (z - at[2]) * part)];
        assert.ok(n < 600 && Math.hypot(next[0] - at[0], next[2] - at[2]) > 1e-5, `${route === way ? 'going up' : 'going down'} he is held at ${at.map((v) => v.toFixed(1))} on the way to ${x}, ${z}`);
        steepest = Math.max(steepest, Math.abs(next[1] - at[1]));
        at = next;
        places++;
        path.push(at);
        // What is under his foot in the picture. At the edge of a tread his foot may be on the one beside it.
        const under = [0, 0.12, -0.12].flatMap((d) => [[d, 0], [0, d]]).map(([dx, dz]) => heightsAt(drawn.at(at[0] + dx, at[2] + dz), at[0] + dx, at[2] + dz).find((y) => y < at[1] + 0.8));
        assert.ok(under[0] !== undefined, `nothing is drawn under him at ${at.map((v) => v.toFixed(1))}`);
        const off = Math.min(...under.filter((y) => y !== undefined).map((y) => Math.abs(y - at[1])));
        apart = Math.max(apart, off);
        assert.ok(off < 0.09, `he stands ${(off * meters * 100).toFixed(0)} cm off the picture (${under.filter((y) => y !== undefined).map((y) => y.toFixed(2)).join(', ')}) at ${at.map((v) => v.toFixed(1))}`);
      }
      assert.ok(Math.hypot(at[0] - goal[0], at[2] - goal[1]) < 0.1 && Math.abs(at[1] - (route === way ? door : azarah)) < 0.1, `he comes to ${at.map((v) => v.toFixed(1))}`);
    }
    assert.ok(steepest < 0.6, `a step of ${steepest.toFixed(2)} amah`);
    paths.set(id, path);
    return `${places} steps of the walker, no rise over ${steepest.toFixed(2)} amah, at most ${(apart * meters * 100).toFixed(1)} cm off the picture`;
  });
  await check('tevilah: there is free room round the body in eight directions from 10 cm to 2.5 m, at each size of the amah', () => {
    assert.equal(paths.size, 3, 'the way was not walked');
    let [looks, closest] = [0, Infinity];
    for (const [id, meters] of STANDARDS) {
      temple.show({ amahStandard: id });
      const drawn = shelve(trianglesIn(temple.group, box, AMAH, solid), 1);
      const path = paths.get(id);
      // Half the width of a man at the shoulders: 17 cm.
      const half = 0.17 / meters;
      for (let i = 0; i < path.length; i += 3) {
        const [x, y, z] = path[i], near = drawn.near(x, z, half + 0.1);
        for (const high of [0.1, 0.9, 1.7, 2.5]) for (const [dx, dz] of WAYS[1]) {
          looks++;
          const far = distanceTo(near, V3(x, y + high / meters, z), V3(dx, 0, dz), half);
          if (far >= half) continue;
          // At the ankle there is the next step, on which he treads.
          const px = x + dx * (far + 0.04), pz = z + dz * (far + 0.04), top = heightsAt(drawn.at(px, pz), px, pz).find((h) => h < y + 1.2);
          assert.ok(high < 0.3 && top !== undefined && top - y < 0.7, `at ${(meters * 100).toFixed(1)} cm something is ${(far * meters * 100).toFixed(0)} cm beside him, ${high} m up, at ${path[i].map((v) => v.toFixed(1))}`);
        }
        const roof = distanceTo(near, V3(x, y + 0.15, z), V3(0, 1, 0), 40) + 0.15;
        closest = Math.min(closest, roof * meters);
        assert.ok(roof * meters > 2.5, `the head room is ${(roof * meters).toFixed(2)} m at ${path[i].map((v) => v.toFixed(1))}`);
      }
    }
    return `${looks} looks, least head room ${closest > 15 ? 'open sky' : `${closest.toFixed(1)} m`}`;
  });
  await check("tevilah: a Ma'akeh of ten tefachim stands at every edge that he can come to, and nowhere can he fall", () => {
    temple.show();
    const drawn = shelve(trianglesIn(temple.group, box, AMAH, solid), 1);
    const walk = new WalkGround();
    walk.setAmahStandard('rav_chaim_naeh'); walk.setEra('bayis_sheni');
    // Everywhere he can come to from the roof, if he tries each way at each place.
    const seen = new Map(), open = [[-27.1, 28.8, 58]], name = (p) => p.map((v, i) => Math.round(i === 1 ? v : v / 0.4)).join();
    let edges = 0, guarded = 0;
    while (open.length) {
      const at = open.pop();
      for (const [dx, dz] of WAYS[1]) {
        const next = [...walk.step(at, dx * 0.4, dz * 0.4)];
        assert.ok(at[1] - next[1] < 1.2, `he falls ${(at[1] - next[1]).toFixed(1)} amos at ${at.map((v) => v.toFixed(1))}`);
        // A look outwards over what is drawn: before the ground drops there must be a wall of ten tefachim. Stairs go down by half an amah.
        // The house itself, from its door on, has walls and two windows to the Azarah with a sill of nine tefachim.
        if (at[1] > azarah + 1.3 && at[0] < -25.5) {
          edges++;
          const ground = (r) => { const [x, z] = [at[0] + dx * r, at[2] + dz * r]; return heightsAt(drawn.at(x, z), x, z).find((h) => h < before + 0.8) ?? -Infinity; };
          let before = at[1];
          for (let r = 0.1; r < 2.2; r += 0.1) {
            const here = ground(r);
            if (before - here > 10 / 6) {
              // Something is in the way at the shin, at the knee, and at ten tefachim less a finger, on this very line.
              const near = drawn.near(at[0], at[2], 2.9), way = V3(dx, 0, dz).normalize();
              for (const up of [0.3, 0.9, 10 / 6 - 0.04]) assert.ok(distanceTo(near, V3(at[0], before + up, at[2]), way, 2.8) < r + 0.55,
                `an open edge ${r.toFixed(1)} from ${at.map((v) => v.toFixed(1))} towards ${dx.toFixed(1)}, ${dz.toFixed(1)}: ${(before - here).toFixed(1)} amos down, and nothing ${up.toFixed(1)} amah up`);
              guarded++;
              break;
            }
            before = here;
          }
        }
        if (Math.hypot(next[0] - at[0], next[2] - at[2]) < 0.05 || next[1] < azarah + 1 || seen.has(name(next))) continue;
        seen.set(name(next), next);
        open.push(next);
      }
      assert.ok(seen.size < 8000, 'he leaves the way');
    }
    const top = [...seen.values()].filter((p) => p[1] > door - 0.5);
    assert.ok(seen.size > 600 && top.length > 50, `he comes to ${seen.size} places, ${top.length} of them at the door`);
    assert.ok(guarded > 300, `only ${guarded} looks over an edge`);
    return `${seen.size} places, ${edges} looks outwards, ${guarded} of them over a Ma'akeh with a drop behind it`;
  });
  await check("tevilah: the Ma'akeh of the first landing is closed at its corner, and no two stones of it are in one plane", () => {
    temple.show();
    const roof = 28.8, near = trianglesIn(temple.group, new THREE.Box3(V3(-45, 27, 62), V3(-40.5, 32, 68)), AMAH, solid);
    const facing = near.map((t) => ({ ...t, normal: V3().crossVectors(t.points[1].clone().sub(t.points[0]), t.points[2].clone().sub(t.points[0])).normalize() }));
    // The place that the review named, and then a look to the south from every finger's width of the landing.
    assert.ok(distanceTo(near, V3(-42.05, 29.69, 64), V3(0, 0, 1), 9) < 0.86, "one looks through the Ma'akeh from -42.05, 29.69, 64 to the south");
    let looks = 0;
    for (let x = -43.87; x < -41.65; x += 0.01) for (const y of [0.02, 0.4, 0.89, 1.3, 1.66, 1.86]) {
      looks++;
      const far = distanceTo(near, V3(x, roof + y, 64), V3(0, 0, 1), 9);
      assert.ok(far < 0.86, `one looks through the Ma'akeh from ${x.toFixed(2)}, ${(roof + y).toFixed(2)}, 64 to the south, as far as ${far.toFixed(2)}`);
    }
    // Two faces that look the same way at the same depth fight for the picture.
    const along = (from, way) => {
      ray.set(from, way);
      const found = [];
      for (const { points: [a, b, c], normal } of facing) if (normal.dot(way) < -0.9 && ray.intersectTriangle(a, b, c, false, hitPoint)) found.push(hitPoint.distanceTo(from));
      return found.sort((p, q) => p - q);
    };
    let doubles = 0;
    const alone = (from, way) => {
      const found = along(from, way);
      looks++;
      if (found.some((d, i) => i && d - found[i - 1] < 1e-4)) { doubles++; assert.fail(`two faces are in one plane under ${from.toArray().map((v) => v.toFixed(2))}, looking to ${way.toArray()}`); }
    };
    for (let x = -44.4137; x < -41.5; x += 0.0317) {
      for (let z = 63.3171; z < 65.4; z += 0.0317) alone(V3(x, 31.5, z), V3(0, -1, 0));
      for (let y = roof + 0.0213; y < roof + 2; y += 0.0517) { alone(V3(x, y, 67.3), V3(0, 0, -1)); alone(V3(x, y, 62.1), V3(0, 0, 1)); }
    }
    for (let z = 63.3171; z < 65.4; z += 0.0317) for (let y = roof + 0.0213; y < roof + 2; y += 0.0517) { alone(V3(-44.9, y, z), V3(1, 0, 0)); alone(V3(-40.6, y, z), V3(-1, 0, 0)); }
    return `${looks} looks, ${doubles} double faces`;
  });
  /** How far the nearest edge of what is drawn is from a place, on the level `y`. */
  const roomAt = (triangles, x, y, z) => {
    let best = Infinity;
    for (const { points } of triangles) {
      const ends = [];
      points.forEach((p, i) => { const q = points[(i + 1) % 3]; if ((p.y > y) !== (q.y > y)) { const t = (y - p.y) / (q.y - p.y); ends.push([p.x + (q.x - p.x) * t - x, p.z + (q.z - p.z) * t - z]); } });
      if (ends.length !== 2) continue;
      const [[ax, az], [bx, bz]] = ends, [ux, uz] = [bx - ax, bz - az], t = THREE.MathUtils.clamp(-(ax * ux + az * uz) / (ux * ux + uz * uz || 1), 0, 1);
      best = Math.min(best, Math.hypot(ax + ux * t, az + uz * t));
    }
    return best;
  };
  // The middle of each post at the foot of a Ma'akeh, and the floor before it: two on the first flight, and one before each of the others.
  const POSTS = [[-44.125, 51.03, azarah], [-41.785, 51.03, azarah], [-28.1, 60.6, 28.8], [-37.2, 64.1, 37.85]];
  for (const [id, meters] of STANDARDS) await check(`tevilah: at ${(meters * 100).toFixed(1)} cm to the amah nobody walks into a post, or under the edge of a coping`, () => {
    temple.show({ amahStandard: id });
    const drawn = shelve(trianglesIn(temple.group, box, AMAH, solid), 1);
    const walk = new WalkGround();
    walk.setAmahStandard(id); walk.setEra('bayis_sheni');
    const girth = 0.38 * 0.48 / meters, tall = 3.8 * 0.48 / meters;
    let [places, closest] = [0, Infinity];
    const clear = (x, feet, z, what) => {
      const near = drawn.near(x, z, girth + 0.1);
      // From above the next step up to the crown of the head.
      for (let up = 0.75; up < tall; up += 0.21) {
        const room = roomAt(near, x, feet + up, z);
        closest = Math.min(closest, room - girth);
        assert.ok(room >= girth - 1e-4, `${what}: he is ${((girth - room) * meters * 1000).toFixed(0)} mm in the stone at ${x.toFixed(2)}, ${feet.toFixed(2)}, ${z.toFixed(2)}, ${(up * meters).toFixed(2)} m up`);
      }
      places++;
    };
    // The place that the review named: from the roof to the south, against the post of the second flight.
    let at = [-27.98, walk.floor(-27.98, 58, 28.9), 58];
    assert.ok(Math.abs(at[1] - 28.8) < 0.05);
    for (let i = 0; i < 80; i++) { at = [...walk.step(at, 0, 0.05)]; clear(...at, 'to the south from the roof'); }
    assert.ok(at[2] < 60.33 - girth + 1e-3 || Math.abs(at[0] + 27.98) > girth, `he comes to ${at.map((v) => v.toFixed(2))}`);
    assert.ok(walk.blocked(-27.98, 60.6, 28.8), 'there is room for him within the post');
    // Up the first flight between its two posts, at every place across it.
    let lanes = 0;
    for (let x = -43.9; x < -42; x += 0.05) {
      let up = [x, walk.floor(x, 49.4, azarah + 0.2), 49.4];
      if (walk.blocked(up[0], up[2], up[1])) continue;
      for (let i = 0; i < 70; i++) { up = [...walk.step(up, 0, 0.05)]; clear(...up, 'up the first flight'); }
      if (up[2] > 52.5) lanes++;
    }
    assert.ok(lanes > 10, `only ${lanes} ways up between the posts`);
    // Round each post, wherever the ground lets a man stand.
    for (const [px, pz, floor] of POSTS) {
      const top = heightsAt(drawn.at(px, pz), px, pz).find((y) => y < floor + 6);
      assert.ok(top > floor + 2.2, `no post is drawn at ${px}, ${pz}`);
      assert.ok(walk.blocked(px, pz, floor), `there is room within the post at ${px}, ${pz}`);
      const before = places;
      for (let x = px - 1.3; x <= px + 1.3; x += 0.05) for (let z = pz - 1.3; z <= pz + 1.3; z += 0.05) {
        // On the first flight the feet go up with him.
        let feet = floor;
        if (floor === azarah) for (let to = 49.4; to < z; to += 0.2) feet = walk.floor(-43, to, feet);
        const ground = walk.floor(x, z, feet);
        if (Math.abs(ground - feet) > 0.6 || walk.blocked(x, z, ground)) continue;
        clear(x, ground, z, 'beside a post');
      }
      assert.ok(places - before > 200, `only ${places - before} places beside the post at ${px}, ${pz}`);
    }
    return `${places} places, the stone is at least ${(closest * meters * 1000).toFixed(1)} mm from his shoulder`;
  });
  for (const [id, meters] of STANDARDS) await check(`tevilah: at ${(meters * 100).toFixed(1)} cm to the amah Explore → Walk puts one down where he looks from: in Beis HaTevilah, on its stair, and on the ground below`, () => {
    temple.show({ amahStandard: id });
    const drawn = shelve(trianglesIn(temple.group, box, AMAH, solid), 1);
    const ground = new WalkGround();
    ground.setAmahStandard(id); ground.setEra('bayis_sheni');
    const eyes = 1.65 / meters;
    /** What the button does: the walk begins from where the camera is. */
    const land = (x, y, z) => {
      const camera = new THREE.PerspectiveCamera();
      camera.position.set((x + 124) * meters - 124 * AMAH, y * meters, z * meters);
      const film = Object.assign(Object.create(CinematicFlythrough.prototype), {
        ground, era: 'bayis_sheni', currentMode: 'explore', isWalking: false, engine: { camera, renderer: { xr: { isPresenting: false } } }, position: camera.position.clone(), target: V3(),
        setMode() {}, clearExploreWallClamp() {}, walkView() {}, startFlight() {}, place() {}, applyExplore() {},
      });
      assert.equal(film.setWalking(true), true);
      assert.ok(film.isWalking);
      return [...film.feet];
    };
    const notes = [];
    for (const [what, x, z, floor] of [['the room', -23.7, 68.6, door], ['the room over the bath', -20.6, 66.6, door], ['the landing before the door', -27, 65.7, door], ['the landing where the way turns', -38, 63.2, 37.85], ['the roof', -40.5, 58, 28.8], ['the first landing', -43, 64, 28.8]]) {
      const seen = heightsAt(drawn.at(x, z), x, z).find((y) => y < floor + 1);
      assert.ok(Math.abs(seen - floor) < 0.1, `${what}: the floor is drawn at ${seen}`);
      // With his eye at the height of a man, close to the floor, and four amos over it.
      for (const eye of [eyes, 0.8, 4]) {
        const feet = land(x, floor + eye, z);
        // From over the water he comes to the floor beside it, or to one of the two steps of the bath.
        assert.ok(feet[1] > floor - 0.1 && feet[1] < floor + (/bath/.test(what) ? 0.9 : 0.1) && Math.hypot(feet[0] - x, feet[2] - z) < (/bath/.test(what) ? 4 : 1.5), `from ${what}, with the eye ${eye.toFixed(1)} over the floor, he comes to ${feet.map((v) => v.toFixed(1))}`);
        assert.ok(!ground.blocked(feet[0], feet[2], feet[1]) && Math.abs(ground.floor(feet[0], feet[2], feet[1]) - feet[1]) < 0.7, `${what}: there is no room for him`);
      }
      notes.push(floor);
    }
    // On the flights he comes to the tread under him.
    for (const [x, z, low, high] of [[-43, 57, 21, 23.5], [-32, 62.35, 32, 34], [-32, 65.7, 41.5, 43.5]]) {
      const seen = heightsAt(drawn.at(x, z), x, z).find((y) => y < high + 0.5);
      assert.ok(seen > low && seen < high, `the tread at ${x}, ${z} is drawn at ${seen}`);
      const feet = land(x, seen + eyes, z);
      assert.ok(Math.abs(feet[1] - seen) < 0.1 && Math.hypot(feet[0] - x, feet[2] - z) < 0.1, `from the tread at ${x}, ${z.toFixed(1)}, ${seen.toFixed(1)} he comes to ${feet.map((v) => v.toFixed(1))}`);
    }
    // Who is on the ground stays there, also beside the stair and under the house, and nobody comes up there from afar or from the map.
    for (const [what, x, z, eye] of [['the Azarah', -43, 47.5, azarah + eyes], ['the court before the chamber', -34, 50, azarah + eyes], ['beside the first flight', -46, 57, azarah + eyes]]) {
      const feet = land(x, eye, z);
      assert.ok(Math.abs(feet[1] - azarah) < 0.3 && Math.hypot(feet[0] - x, feet[2] - z) < 1.5, `from ${what} he comes to ${feet.map((v) => v.toFixed(1))}`);
    }
    for (const [x, z] of [[-20.6, 65.6], [-27, 65.7], [-40.5, 58], [-32, 62.35]]) for (const feet of [land(x, door + 40, z), ground.stand(x, z), land(x, azarah + eyes, z)]) assert.ok(feet[1] < 24.95, `from afar he comes to ${feet.map((v) => v.toFixed(1))}`);
    return `floors at ${[...new Set(notes)].join(', ')}, three treads and the ground`;
  });
  await check('tevilah: nothing of the stair stands in the water of the Azarah, and a slab leads over it', () => {
    temple.show();
    const water = temple.group.getObjectByName('azarah-amah-channel-water');
    const runs = trianglesIn(water, new THREE.Box3(V3(-50, 15, 40), V3(-30, 17, 60)));
    assert.ok(runs.length, 'there is no water');
    const drawn = shelve(trianglesIn(temple.group, box, AMAH, solid), 1);
    let covered = 0;
    for (let x = -46.03; x < -39.5; x += 0.1) for (let z = 49.03; z < 51; z += 0.1) {
      const [level] = heightsAt(runs, x, z);
      if (level === undefined) continue;
      const over = heightsAt(drawn.at(x, z), x, z).filter((y) => y > level + 0.02 && y < level + 6);
      if (over.length) covered++;
      assert.ok(over.every((y) => y < level + 0.35), `something ${(over[0] - level).toFixed(1)} amah high stands in the water at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      if (x > -43.9 && x < -42) assert.ok(over.length, `he steps into the water at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
    assert.ok(covered > 100 && covered < 400, `${covered} places of the water are covered`);
  });
  await check('tevilah: the stair is of light, matt stone', () => {
    const names = new Map();
    for (const { mesh } of trianglesIn(temple.group, new THREE.Box3(V3(-44.2, 17, 52), V3(-42, 28, 66)), AMAH, solid)) names.set(mesh.material.name, mesh.material);
    for (const { mesh } of trianglesIn(temple.group, new THREE.Box3(V3(-37, 29.5, 61), V3(-28.6, 46, 67)), AMAH, solid)) names.set(mesh.material.name, mesh.material);
    assert.ok(names.size, 'there is no stair');
    for (const [name, m] of names) assert.ok(luminance(m.color) >= 0.55 && m.roughness >= 0.5 && (m.metalness < 0.1 || m.metalnessMap) && m.side === THREE.FrontSide, `${name}: luminance ${luminance(m.color).toFixed(2)}, roughness ${m.roughness}, metalness ${m.metalness}, side ${m.side}`);
    return [...names.keys()].join(', ');
  });
}

// ---------------------------------------------------------------------------
// The low sun in gates and between columns
// ---------------------------------------------------------------------------
if (wanted('rays')) {
  const temple = await secondTemple();
  const { createTslSceneBridge } = await load('materials/tslShaders');
  temple.show();
  const mesh = temple.group.getObjectByName('raking-sunbeams')?.getObjectByProperty('isMesh', true);
  const shown = () => { for (let o = mesh; o; o = o.parent) if (!o.visible) return false; return true; };
  const sunAt = (bearing, elevation, beamStrength = 1) => {
    const [b, e] = [bearing, elevation].map(THREE.MathUtils.degToRad);
    // North is -Z and east is +X.
    const sunDirection = V3(Math.sin(b) * Math.cos(e), Math.sin(e), -Math.cos(b) * Math.cos(e));
    return { sunDirection, sunRadiance: new THREE.Color(2.4, 1.8, 1.2), ambientRadiance: new THREE.Color(0.5, 0.6, 0.8), beamStrength, lampGlow: 0.3 };
  };
  await check('rays: low sun rakes through the gate of Nikanor, the gates of the Azarah and the columns of the Royal Stoa, faintly, and never in the Kodesh HaKodashim', () => {
    assert.ok(mesh, 'there are no shafts');
    const notes = [], p = V3();
    for (const [name, bearing, elevation] of [['morning', 110, 18], ['midday', 172, 62], ['afternoon', 218, 24], ['golden hour', 256, 10]]) {
      const sky = sunAt(bearing, elevation);
      temple.eras.setAtmosphere(sky);
      temple.group.updateMatrixWorld(true);
      const { uStrength } = mesh.material.uniforms;
      assert.ok(shown() && uStrength.value > 0.02 && uStrength.value <= 0.12, `${name}: strength ${uStrength.value}`);
      const position = mesh.geometry.getAttribute('position'), index = mesh.geometry.index, light = sky.sunDirection.clone().negate();
      const starts = { nikanor: 0, south: 0, stoa: 0 };
      for (let i = 0; i < position.count; i += 2) {
        const [a, b] = [i, i + 1].map((k) => V3().fromBufferAttribute(position, k).applyMatrix4(mesh.matrixWorld).divideScalar(AMAH));
        for (const q of [a, b]) {
          assert.ok(q.toArray().every(Number.isFinite));
          assert.ok(!(q.x < -113 && q.x > -135 && Math.abs(q.z) < 11 && q.y > 15 && q.y < 80), `${name}: a shaft comes into the Kodesh HaKodashim at ${q.toArray().map((v) => v.toFixed(0))}`);
        }
        // A shaft widens a little on its way, so its side is not quite along the light.
        const angle = deg(b.clone().sub(a).angleTo(light));
        assert.ok(angle < 12, `${name}: a shaft goes ${angle.toFixed(0)}° off the light`);
        if (a.x > 20 && a.x < 34 && Math.abs(a.z) < 6) starts.nikanor++;
        else if (Math.abs(a.z - 68) < 3 && a.x < -10 && a.x > -90) starts.south++;
        else if (a.z > 150) starts.stoa++;
      }
      assert.ok(Object.values(starts).every((n) => n > 40), `${name}: shafts begin at ${JSON.stringify(starts)}`);
      // The box by which the engine leaves out what is not in view goes round all of it.
      const box = mesh.geometry.boundingBox;
      for (let i = 0; i < position.count; i++) assert.ok(box.distanceToPoint(p.fromBufferAttribute(position, i)) < 1e-3, `${name}: the bounds are those of another hour`);
      assert.ok(index.count / 3 < 3000, `${index.count / 3} triangles`);
      notes.push(`${name} ${uStrength.value.toFixed(3)}`);
    }
    return `${notes.join(', ')}; one draw of ${mesh.geometry.index.count / 3} triangles`;
  });
  await check('rays: at night there are none, a click goes through them, and WebGPU has the same shader', () => {
    temple.eras.setAtmosphere(sunAt(100, -20, 0));
    assert.ok(!shown() && mesh.material.uniforms.uStrength.value === 0, 'they shine at night');
    temple.eras.setAtmosphere(sunAt(218, 24));
    const hits = [];
    mesh.raycast(new THREE.Raycaster(V3(0, 60, 0), V3(0, -1, 0)), hits);
    assert.equal(hits.length, 0);
    assert.ok(mesh.material.side === THREE.FrontSide && mesh.material.transparent && !mesh.material.depthWrite);
    const twin = new THREE.Group().add(new THREE.Mesh(mesh.geometry, mesh.material));
    const bridge = createTslSceneBridge({ skyUniforms: {} });
    bridge.upgradeObject(twin);
    const made = twin.children[0].material;
    assert.ok(made !== mesh.material && !made.userData.tslFallback && /\[TSL\]/.test(made.name), `WebGPU gets "${made.name}"`);
    bridge.dispose?.();
  });
  await check('rays: when an era is taken down, the shape and the material of its shafts are each freed once', async () => {
    // An era of its own, since it is gone afterwards.
    const { eras } = await eraOf('bayis_sheni'), own = eras.group.getObjectByName('raking-sunbeams')?.getObjectByProperty('isMesh', true);
    assert.ok(own && own !== mesh, 'there are no shafts');
    const freed = { shape: 0, material: 0 };
    own.geometry.addEventListener('dispose', () => { freed.shape++; });
    own.material.addEventListener('dispose', () => { freed.material++; });
    eras.dispose();
    assert.deepEqual(freed, { shape: 1, material: 1 });
    return 'one event each';
  });
}

// ---------------------------------------------------------------------------
// The drafted ashlar in a real driver
// ---------------------------------------------------------------------------
if (wanted('browser')) {
  if (skipBrowser) skips.push('the shaders in Chromium (--skip-browser)');
  else await check('browser: Chromium compiles the wall of today and that of Bayis Sheni without a warning, and in the shade one sees tall courses with drafted margins', async () => {
    const own = path.join(os.homedir(), '.local/share/mise/installs/npm-playwright/latest/node_modules/playwright/index.mjs');
    const { chromium } = await import('playwright').catch(() => import(pathToFileURL(fs.realpathSync(process.env.PLAYWRIGHT_MODULE ?? own)).href));
    // The files are served as they are, so the page takes the same modules as the app.
    const site = await createServer({ configFile: false, root, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] },
      // The page needs the very Three.js of the app, whose shader parts `engine/scene.ts` changes.
      plugins: [{ name: 'same-three', resolveId: (id) => (id === '/same-three.js' ? id : null), load: (id) => (id === '/same-three.js' ? "export * from 'three';" : null) }] });
    await site.listen();
    const url = `http://127.0.0.1:${site.httpServer.address().port}`;
    const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--ignore-gpu-blocklist'] });
    try {
      const page = await browser.newPage({ viewport: { width: 640, height: 640 } }), said = [];
      page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) said.push(m.text().slice(0, 600)); });
      page.on('pageerror', (e) => said.push(e.message));
      await page.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<title>blank</title>' }));
      await page.goto(`${url}/blank`);
      const seen = await page.evaluate(async () => {
        const [THREE, { createMaterialLibrary }, { loadPhotorealisticTextures }, { addHerodianDraftedAshlar }, { buildExistingPlatform }, { HERODIAN_WORLD_METERS: wall }] = await Promise.all([
          import('/same-three.js'), import('/src/materials/textures.ts'), import('/src/materials/photoTextures.ts'), import('/src/materials/herodianAshlarShader.ts'), import('/src/builders/existingPlatform.ts'), import('/src/data/herodianMount.ts'), import('/src/engine/scene.ts')]);
        const size = 640, metres = 6.4;
        const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
        renderer.setSize(size, size, false);
        renderer.debug.checkShaderErrors = true;
        const library = createMaterialLibrary(renderer, 'medium');
        await loadPhotorealisticTextures(library, renderer);
        const today = buildExistingPlatform(library);
        today.setVisible(true);
        const scene = new THREE.Scene();
        // The light of the sky and of the ground alone, as in the shade before noon.
        scene.add(new THREE.HemisphereLight(0xdfe8ff, 0xd8c8a8, 2.6), today.group);
        const [a, b] = [wall.sw, wall.bend], long = Math.hypot(b[0] - a[0], b[1] - a[1]), [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
        const look = (u, y) => {
          const camera = new THREE.OrthographicCamera(-metres / 2, metres / 2, metres / 2, -metres / 2, 0.1, 30);
          const [x, z] = [a[0] + ux * u, a[1] + uz * u];
          camera.position.set(x + uz * 6, y, z - ux * 6);
          camera.lookAt(x, y, z);
          camera.updateMatrixWorld();
          renderer.render(scene, camera);
          const gl = renderer.getContext(), pixels = new Uint8Array(size * size * 4);
          gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
          const light = new Array(size * size);
          for (let i = 0; i < light.length; i++) light[i] = Math.round(0.2126 * pixels[4 * i] + 0.7152 * pixels[4 * i + 1] + 0.0722 * pixels[4 * i + 2]);
          return light;
        };
        // The wall of the plaza, south of Barclay's Gate, in its Herodian courses; and the infill of the gate.
        const pictures = { wall: look(60, -15), gate: look(82, -12.7) };
        // The other program: the same stone in the amos of an era.
        const era = addHerodianDraftedAshlar(Object.assign(library.jerusalemLimestone.clone(), { onBeforeCompile: library.jerusalemLimestone.onBeforeCompile, customProgramCacheKey: library.jerusalemLimestone.customProgramCacheKey }), { localCoordScale: 0.48 });
        const box = new THREE.Mesh(new THREE.BoxGeometry(20, 14, 2), era), other = new THREE.Scene();
        box.scale.setScalar(0.48);
        other.add(box, new THREE.HemisphereLight(0xffffff, 0xd8c8a8, 2.6));
        const eye = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
        eye.position.set(0, 0, 12);
        renderer.render(other, eye);
        const gl = renderer.getContext(), notes = [], keys = [];
        for (const { program, cacheKey } of renderer.info.programs) {
          keys.push(/tb-herodian-ashlar(-local)?/.exec(cacheKey)?.[0] ?? '');
          if (!gl.getProgramParameter(program, gl.LINK_STATUS)) notes.push('a program is not linked');
          for (const text of [gl.getProgramInfoLog(program), ...gl.getAttachedShaders(program).map((s) => gl.getShaderInfoLog(s))]) if (text?.trim()) notes.push(text.trim().slice(0, 300));
        }
        return { size, metres, pictures, notes, keys, error: gl.getError(), photo: !!library.jerusalemLimestone.map?.image };
      });
      assert.deepEqual(seen.notes, [], 'the driver has something to say');
      assert.deepEqual(said.filter((t) => !/GPU stall|favicon|404/.test(t)), [], 'the page has something to say');
      assert.equal(seen.error, 0, `WebGL error ${seen.error}`);
      assert.ok(seen.keys.includes('tb-herodian-ashlar') && seen.keys.includes('tb-herodian-ashlar-local'), `programs: ${seen.keys.filter(Boolean)}`);
      assert.ok(seen.photo, 'the photographs did not load');
      const { size, metres, pictures } = seen, scale = size / metres;
      const mean = (v) => v.reduce((x, y) => x + y, 0) / v.length;
      /** The joints between the courses, in metres from the lower edge of the picture: dark rows. The light of a row is the mean over a strip of it. */
      const courses = (light, from, to) => {
        const rows = Array.from({ length: size }, (_, r) => mean(light.slice(r * size + from, r * size + to)));
        const dip = rows.map((v, r) => 1 - v / mean(rows.slice(Math.max(0, r - 25), r + 26)));
        const joints = [];
        for (let r = 16; r < size - 16; r++) if (dip[r] > 0.08 && dip[r] === Math.max(...dip.slice(r - 16, r + 17))) joints.push(r);
        return { rows, joints, heights: joints.slice(1).map((r, i) => (r - joints[i]) / scale) };
      };
      const herodian = courses(pictures.wall, 0, size);
      assert.ok(herodian.heights.length >= 4 && herodian.heights.every((h) => h > 1.05 && h < 1.25), `the Herodian courses are ${herodian.heights.map((h) => h.toFixed(2)).join(', ')} m high`);
      // From a joint outwards: the flat margin of 7 cm, a dark line where the boss begins, and the boss.
      const darker = [];
      for (const joint of herodian.joints) for (const way of [1, -1]) {
        const at = (from, to) => herodian.rows.filter((_, r) => { const d = (r - joint) * way / scale; return d >= from && d <= to; });
        const [margin, line, boss] = [Math.max(...at(0.02, 0.07)), Math.min(...at(0.06, 0.15)), mean(at(0.2, 0.45))];
        darker.push(1 - line / Math.min(margin, boss));
      }
      assert.ok(Math.min(...darker) > 0.05 && mean(darker) > 0.12, `in the shade the line round the boss is only ${darker.map((v) => (100 * v).toFixed(0)).join(', ')} % darker than the stone`);
      // The strip within the gate: 5 of the 6.4 metres are infill.
      const infill = courses(pictures.gate, 90, 550);
      assert.ok(infill.heights.length >= 6 && infill.heights.every((h) => h > 0.6 && h < 0.84) && mean(infill.heights) > 0.68 && mean(infill.heights) < 0.76, `the courses of the infill are ${infill.heights.map((h) => h.toFixed(2)).join(', ')} m high`);
      return `${seen.keys.length} programs, courses of ${herodian.heights.map((h) => h.toFixed(2)).join(', ')} m, their margins outlined by a line that is ${(100 * mean(darker)).toFixed(0)} % darker in the mean, infill of ${mean(infill.heights).toFixed(2)} m`;
    } finally {
      await browser.close();
      await site.close();
    }
  });
}

await vite.close();
if (!ran && !failures.length && !skips.length) failures.push(`nothing matches ${ONLY}`);
console.log(`\n${failures.length ? 'FAILED' : 'PASSED'}: ${ran} checks passed, ${failures.length} failed${skips.length ? `, NOT CHECKED: ${skips.join('; ')}` : ''}.`);
for (const f of failures) console.log(`  ${f}`);
process.exit(failures.length ? 1 : 0);
