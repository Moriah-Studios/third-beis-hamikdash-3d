/**
 * What a visitor sees right in front of him: whole masonry, reliefs in proportion, and fires and vessels with all their parts.
 * `scripts/test.mjs` runs the fast checks on the models that it has built anyway. `scripts/test-foreground-lod-guard.mjs` runs all of them.
 *
 * Nothing here trusts the boxes, the errors or the sizes of the engine and the builders. Distances, outlines and the walls behind a relief
 * are measured on the triangles themselves. Each check has a negative control, which puts an old fault back and must find it.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** The builders ask for a canvas now and then. Nobody looks at the pictures here. */
export function withoutPictures() {
  const pen = new Proxy({}, {
    get: (_, key) => (key === 'getImageData' || key === 'createImageData' ? (...size) => ({ data: new Uint8ClampedArray(4 * size.at(-1) * size.at(-2)) })
      : key === 'measureText' ? () => ({ width: 10 }) : () => new Proxy({}, { get: () => () => {} })),
    set: () => true,
  });
  globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) };
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
}

const counted = new WeakMap();
/** Triangles that a mesh draws: those within the draw range of its geometry that have an area. A reading takes masonry out of a batch by folding its triangles up. */
export function trianglesOf({ geometry, isInstancedMesh, count: copies }) {
  const { index, attributes: { position }, drawRange } = geometry, count = (index ?? position).count;
  const from = Math.max(0, drawRange.start), to = Math.min(count, drawRange.start + drawRange.count), key = `${from} ${to} ${index?.version}`;
  if (counted.get(geometry)?.key !== key) {
    let triangles = 0;
    for (let i = from; i + 2 < to; i += 3) if (!index || (index.getX(i) !== index.getX(i + 1) && index.getX(i + 1) !== index.getX(i + 2))) triangles++;
    counted.set(geometry, { key, triangles });
  }
  return counted.get(geometry).triangles * (isInstancedMesh ? copies : 1);
}
const isShown = (object) => { for (let o = object; o; o = o.parent) if (!o.visible) return false; return true; };
/** Whether a mesh is a coarser copy of its first sibling. */
const isCopy = (o) => Boolean(o.parent?.userData.detailErrors) && o.parent.children[0] !== o;
/** A copy without a single corner. It lets go of a small thing far away, on purpose. */
export const isBlank = ({ geometry }) => geometry.attributes.position.count === 0;
/** Whether a mesh puts anything into the picture: neither it nor a group round it is hidden, its material shows, and it has triangles to draw. */
export const isDrawn = (mesh) => (mesh.layers.mask & 1) !== 0 && isShown(mesh) && [mesh.material].flat().some(({ visible, transparent, opacity }) => visible && !(transparent && opacity === 0)) && trianglesOf(mesh) > 0;
export const some = (faults) => `${[...new Set(faults)].slice(0, 8).join('\n')}\n${faults.length} faults`;

/** What the tiers set in `scene.ts`: the tolerance of the detail levels, and the most pixels for each point of the screen. */
const TIERS = { ultra_low: [4, 0.85], low: [2.5, 1.25], medium: [1.5, 1.5], high: [1, 1.75], ultra: [1, 2] };
/** A phone, upright and on its side. */
export const SCREENS = [[390, 844], [844, 390]];

const crowds = new Map();
const crowdOf = (triangles) => crowds.get(triangles) ?? crowds.set(triangles, new THREE.PlaneGeometry(8000, 8000, triangles / 200 || 1, 100)).get(triangles);

/**
 * The camera of a phone and the real visibility set, with something behind it all that takes the whole triangle budget.
 * `world` holds the Third Temple, and the earlier eras when `eras` is their group. Places are in metres at an amah of 48 cm.
 */
export function phoneView({ VisibilitySet }, world, tier, { screen = SCREENS[0], eras = null, era = 'bayis_shlishi', roots = [world], crowd = 500_000, scale = 1, pivot = 0, tune = () => {} } = {}) {
  const scene = new THREE.Scene(), set = new VisibilitySet(scene, { shadowMap: { render() {}, autoUpdate: true, needsUpdate: true } });
  const [tolerance, density] = TIERS[tier];
  set.exact = true;
  set.detailScale = tolerance;
  set.setEra(era);
  set.setTriangleBudget(tier, false);
  world.scale.setScalar(scale);
  world.position.x = pivot * (1 - scale);
  const home = world.parent, wall = new THREE.Mesh(crowdOf(crowd), new THREE.MeshBasicMaterial());
  wall.name = 'Heichal';
  if (crowd) scene.add(wall);
  scene.add(world);
  scene.updateMatrixWorld(true);
  set.setAmahScale(scale, world);
  tune(set);
  if (crowd) set.add(wall);
  for (const root of roots) set.add(root);
  if (eras) set.watchChildren(eras);
  const lods = [];
  for (const child of eras?.children ?? []) if (child.visible) child.traverse((o) => { if (o.isLOD && o.autoUpdate) lods.push(o); });
  const camera = new THREE.PerspectiveCamera(60, screen[0] / screen[1], 0.1, 4500), sun = new THREE.Vector3(0.4, 0.8, 0.4).normalize();
  return {
    set, scale, camera, wall,
    look(from, to, fov = 60) {
      const place = ([x, y, z]) => new THREE.Vector3(x, y, z).applyMatrix4(world.matrixWorld);
      camera.fov = fov;
      camera.position.copy(place(from));
      camera.lookAt(place(to));
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      wall.quaternion.copy(camera.quaternion);
      wall.position.set(0, 0, -1800).applyQuaternion(camera.quaternion).add(camera.position);
      scene.updateMatrixWorld(true);
      set.update(camera, sun, 0.05, Math.round(screen[1] * density));
      // The renderer does this while it draws.
      for (const lod of lods) lod.update(camera);
    },
    /** What the camera sees, in metres of the model. */
    frustum: () => new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(world.matrixWorld)),
    close() {
      for (const root of roots) set.remove(root);
      for (const child of eras?.children ?? []) set.remove(child);
      world.scale.setScalar(1);
      world.position.x = 0;
      if (home) home.add(world);
      else scene.remove(world);
      world.updateMatrixWorld(true);
    },
  };
}

// ---------------------------------------------------------------------------
// Masonry
// ---------------------------------------------------------------------------

const MASONRY = /: (shish|limestone|kachal|gold|bronze|wave|cedar|pave)$/;
/** Metres from the eye within which nothing may be a coarse copy. */
const NEAR = 30;

/**
 * What each gate consists of, and a little fewer triangles than its full detail has of each. Counted once on the finished model, and written down here
 * so that a gate that lost its stone or its doors does not pass because nothing is left to look at. The doors in the east are of bronze, the others of gold.
 */
const STONE = { shish: 5000, limestone: 2400, kachal: 700 };
const GATE_STONE = {
  'outer-east': { ...STONE, gold: 1900, bronze: 7000 }, 'outer-north': { ...STONE, gold: 5400 }, 'outer-south': { ...STONE, gold: 5400 },
  'inner-east': { ...STONE, gold: 1900, bronze: 7000 }, 'inner-north': { ...STONE, gold: 9000 }, 'inner-south': { ...STONE, gold: 9000 },
};

/** The corners of the triangles of a mesh that have an area, whatever its draw range is, and the source of each triangle. */
function masonryIn(mesh) {
  const { position } = mesh.geometry.attributes, { index } = mesh.geometry, count = (index ?? position).count;
  const spans = mesh.spans ?? [{ end: Infinity, source: mesh.userData.sourceId ?? '' }], corners = new Float32Array(count * 3), sources = [];
  let end = 0;
  for (let i = 0, span = 0; i < count; i += 3) {
    while (i / 3 >= spans[span].end) span++;
    const [a, b, c] = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
    if (a === b || b === c) continue;
    for (const v of [a, b, c]) corners.set([position.getX(v), position.getY(v), position.getZ(v)], end), end += 3;
    sources.push(spans[span].source);
  }
  return { corners: corners.slice(0, end), sources };
}

/**
 * The masonry of the Third Temple in full detail: `stone` has what has coarser copies, with each of its corners, `columns` the round columns with theirs, and `gates`
 * every mesh with the number of its triangles in each gate.
 */
export function masonryOf(temple, { AMAH, GATES }) {
  const stone = [], columns = [], gates = [];
  temple.updateMatrixWorld(true);
  temple.traverse((o) => {
    if (!o.isMesh || isCopy(o) || o.userData.shadowOnly || !isShown(o)) return;
    const group = o.parent.userData.detailErrors ? o.parent : null;
    if (o.isInstancedMesh) {
      if (!group || !/column$/.test(o.name)) return;
      const at = new THREE.Matrix4();
      columns.push({ o: group, name: o.name, feet: Array.from({ length: o.count }, (_, i) => { o.getMatrixAt(i, at); return new THREE.Vector3().setFromMatrixPosition(at); }) });
      return;
    }
    const mat = MASONRY.exec(o.name)?.[1];
    if (!mat) return;
    const { corners, sources } = masonryIn(o), inGate = new Map();
    sources.forEach((source, i) => {
      if (!/gate/.test(source)) return;
      const [x, z] = [corners[i * 9] / AMAH, corners[i * 9 + 2] / AMAH];
      const gate = GATES.find(({ bounds }) => x > bounds.x[0] - 1 && x < bounds.x[1] + 1 && z > bounds.z[0] - 1 && z < bounds.z[1] + 1);
      if (gate) inGate.set(gate.id, (inGate.get(gate.id) ?? 0) + 1);
    });
    if (inGate.size) gates.push({ mesh: o, mat, full: sources.length, inGate });
    if (group && corners.length) stone.push({ o: group, name: o.name, corners, box: new THREE.Box3().setFromArray(corners), gates: inGate });
  });
  return { stone, columns, gates };
}

/** The distance from a place to the nearest corner or middle of an edge, in metres. It stops at the first one that is nearer than `least`. */
function away({ corners }, [x, y, z], least) {
  let best = Infinity;
  const stop = least * least;
  for (let i = 0; i < corners.length; i += 9) {
    for (let k = 0; k < 9; k += 3) {
      const n = (k + 3) % 9;
      const ax = corners[i + k] - x, ay = corners[i + k + 1] - y, az = corners[i + k + 2] - z;
      const bx = corners[i + n] - x, by = corners[i + n + 1] - y, bz = corners[i + n + 2] - z;
      const mx = (ax + bx) / 2, my = (ay + by) / 2, mz = (az + bz) / 2;
      best = Math.min(best, ax * ax + ay * ay + az * az, mx * mx + my * my + mz * mz);
      if (best < stop) return Math.sqrt(best);
    }
  }
  return Math.sqrt(best);
}

export const levelOf = ({ o }) => o.children.findIndex(isDrawn);

/** Whether a corner of a batch within 30 m of a place is in the picture. */
function isInSight({ corners, box }, view, [x, y, z]) {
  const frustum = view.frustum(), reach = (NEAR / view.scale) ** 2, at = new THREE.Vector3();
  if (!frustum.intersectsBox(box)) return false;
  for (let i = 0; i < corners.length; i += 3) {
    if ((corners[i] - x) ** 2 + (corners[i + 1] - y) ** 2 + (corners[i + 2] - z) ** 2 < reach && frustum.containsPoint(at.fromArray(corners, i))) return true;
  }
  return false;
}

/** Stone within 30 m of a place that is drawn as a coarse copy, in part or not at all. `ask` picks the batches. */
export function tornStone(stone, view, eye, ask = () => true) {
  const faults = [];
  let near = 0;
  for (const part of stone) {
    if (!ask(part)) continue;
    const level = levelOf(part), full = part.corners.length / 9;
    if (level < 0) {
      // From within the House its walls cover the courts.
      if (view.set.exteriorVisible && isInSight(part, view, eye)) faults.push(`${part.name} is in the picture less than ${NEAR} m away and is not drawn`);
      continue;
    }
    // In metres of the world: a longer amah also makes the distances longer.
    const distance = away(part, eye, level ? 0 : NEAR / view.scale) * view.scale, drawn = trianglesOf(part.o.children[level]);
    if (distance > NEAR) continue;
    near++;
    if (level > 0 || drawn < full) faults.push(`${part.name} is ${distance.toFixed(1)} m away and draws ${level ? `copy ${level} with ` : ''}${drawn} of ${full} triangles`);
  }
  return { near, faults };
}

/** What a gate lacks of `GATE_STONE` in the picture. Only whole meshes in full detail count. */
const lackingIn = (gates, id) => Object.entries(GATE_STONE[id]).flatMap(([mat, least]) => {
  const drawn = gates.reduce((sum, part) => sum + (part.mat === mat && isDrawn(part.mesh) && trianglesOf(part.mesh) >= part.full ? part.inGate.get(id) ?? 0 : 0), 0);
  return drawn >= least ? [] : [`${drawn} of at least ${least} triangles of its ${mat} are drawn`];
});

/** Eye and target before, beside and within a gate: `ahead` metres out from its face and `aside` metres from its axis. */
export function gateView(gate, AMAH, ahead, aside, aim = -2) {
  const sign = gate.side === 'north' ? -1 : 1, face = gate.face * AMAH;
  const place = (along, across, y) => (gate.side === 'east' ? [along, y, across] : [across, y, sign * along]);
  const ground = ahead < 0 ? gate.floor : gate.inner ? Math.max(0, gate.floor - (ahead / AMAH) * 0.5) : Math.max(-3.5, -(ahead / AMAH) * 0.5);
  return [place(face + ahead, aside, ground * AMAH + 1.7), place(face + aim, aside < 0 ? -4.4 : 4.4, gate.floor * AMAH + 4)];
}

/** Every view of the gates. Returns the faults of each. */
export function tornGates({ stone, gates }, view, { AMAH, GATES }, { aheads = [5, 10, 15, 20, 25, -4, -12], asides = [0, 3.5, -3.5], fovs = [50, 75], only = () => true } = {}) {
  const asked = GATES.filter(only), faults = new Map(asked.map(({ id }) => [id, []]));
  let near = 0, views = 0;
  for (const gate of asked) for (const ahead of aheads) for (const aside of ahead < 0 ? [0] : asides) for (const fov of fovs) {
    const [eye, target] = gateView(gate, AMAH, ahead, aside, ahead < 0 ? ahead - 8 : -2);
    view.look(eye, target, fov);
    const found = tornStone(stone, view, eye, (part) => part.gates.has(gate.id));
    near += found.near;
    views++;
    for (const fault of [...found.faults, ...lackingIn(gates, gate.id)]) faults.get(gate.id).push(`${gate.id}, ${ahead} m ahead, ${aside} m aside, fov ${fov}: ${fault}`);
  }
  return { faults, near, views, all: [...faults.values()].flat() };
}

/** Each takes a mesh out of the picture, and returns what brings it back. */
const WAYS = {
  'an empty draw range': ({ geometry }) => { geometry.setDrawRange(0, 0); return () => geometry.setDrawRange(0, Infinity); },
  'half a draw range': ({ geometry }, full) => { geometry.setDrawRange(0, Math.floor(full / 2) * 3); return () => geometry.setDrawRange(0, Infinity); },
  'a hidden group': (mesh) => { mesh.parent.visible = false; return () => { mesh.parent.visible = true; }; },
  'a hidden material': (mesh) => { const { material } = mesh; mesh.material = Object.assign(material.clone(), { visible: false }); return () => { mesh.material.dispose(); mesh.material = material; }; },
};

/** The old rule of the budget: it could bring the coarsest copy of anything to the eye. */
export function forgetDistance(set) {
  assert.equal(typeof set.lastLevel, 'function', 'the rule of the visibility set for the coarsest copy has another name now');
  set.lastLevel = ({ levels }) => levels.length - 1;
}

// ---------------------------------------------------------------------------
// Reliefs
// ---------------------------------------------------------------------------

/** Carved reliefs that stand on a wall. Width by height of each has to stay as it was drawn, within these limits. */
const RELIEF = /(^|: )(palm|palmGold|palmIn|rosette|rosetteIn)$/;
const [SQUEEZED, STRETCHED] = [0.82, 1.2];
/** Metres that the back of a palm may stand off its stone, and that stone or trim may stand in front of a frond. */
const [OFF_THE_WALL, COVERED] = [0.01, 0.005];

const reliefsOf = (root) => {
  const found = [];
  root.traverse((o) => { if (o.isInstancedMesh && RELIEF.test(o.name) && !isCopy(o) && isDrawn(o)) found.push(o); });
  return found;
};

/** The outline of a relief as seen from the front, as corners at least 4 cm apart. */
function outlineOf(at) {
  const seen = new Map();
  for (let i = 0; i < at.length; i += 3) {
    const key = `${Math.round(at[i] * 25)},${Math.round(at[i + 1] * 25)}`, z = seen.get(key)?.[2] ?? -Infinity;
    if (at[i + 2] > z) seen.set(key, [at[i], at[i + 1], at[i + 2]]);
  }
  return [...seen.values()];
}

/** The corners of the sculpted palm that the high tiers draw in the same places, in metres. */
async function sculptedPalm(AMAH) {
  const [{ NodeIO }, { ALL_EXTENSIONS }, { MeshoptDecoder }] = await Promise.all([import('@gltf-transform/core'), import('@gltf-transform/extensions'), import('meshoptimizer')]);
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const points = [], at = new THREE.Vector3(), place = new THREE.Matrix4();
  for (const node of (await io.read(path.join(ROOT, 'public/models/hd/temple_palm_relief_sculpt.glb'))).getRoot().listNodes()) {
    place.fromArray(node.getWorldMatrix());
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      const position = primitive.getAttribute('POSITION');
      for (let i = 0; i < position.getCount(); i++) points.push(...at.fromArray(position.getElement(i, [])).applyMatrix4(place).multiplyScalar(AMAH).toArray());
    }
  }
  return points;
}

/** The triangles on which a relief can stand, in metres and in full detail. Only what is drawn counts. */
function wallsOf(roots) {
  const meshes = [], at = new THREE.Vector3();
  let length = 0, end = 0;
  for (const root of roots) root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.shadowOnly || isCopy(o) || !isDrawn(o)) return;
    const { index, attributes: { position }, drawRange } = o.geometry, from = Math.max(0, drawRange.start), to = Math.min((index ?? position).count, drawRange.start + drawRange.count);
    meshes.push({ o, from, to });
    length += (to - from) * 3;
  });
  const walls = new Float32Array(length);
  for (const { o: { geometry: { attributes: { position }, index }, matrixWorld }, from, to } of meshes) {
    for (let i = from; i < to; i++, end += 3) at.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrixWorld).toArray(walls, end);
  }
  return walls;
}

/** The walls in view, and a search for those that a box in the world touches with their own boxes. They are sorted into squares of 8 m on the ground. */
function stoneOf(roots) {
  const walls = wallsOf(roots), squares = new Map(), square = (n) => Math.floor(n / 8), least = (t) => Math.min(walls[t], walls[t + 3], walls[t + 6]), most = (t) => Math.max(walls[t], walls[t + 3], walls[t + 6]);
  for (let t = 0; t < walls.length; t += 9) {
    for (let i = square(least(t)); i <= square(most(t)); i++) for (let k = square(least(t + 2)); k <= square(most(t + 2)); k++) {
      const key = `${i},${k}`;
      if (squares.has(key)) squares.get(key).push(t);
      else squares.set(key, [t]);
    }
  }
  const nearby = ({ min, max }) => {
    const found = new Set();
    for (let i = square(min.x); i <= square(max.x); i++) for (let k = square(min.z); k <= square(max.z); k++) for (const t of squares.get(`${i},${k}`) ?? []) {
      if (least(t) <= max.x && most(t) >= min.x && least(t + 1) <= max.y && most(t + 1) >= min.y && least(t + 2) <= max.z && most(t + 2) >= min.z) found.add(t);
    }
    return found;
  };
  return { walls, nearby };
}

/** Metres in front of a palm in which a wall that hides it is looked for. */
const BEFORE = 12;
/** Whether the first face in front of a place shows its back. Then the place is within masonry, and nobody sees what stands there. */
function isBuried({ walls, nearby }, from, out) {
  const ray = new THREE.Ray(from, out), [a, b, c, hit] = Array.from({ length: 4 }, () => new THREE.Vector3());
  let nearest = Infinity, buried = false;
  for (const t of nearby(new THREE.Box3().setFromPoints([from, ray.at(BEFORE, hit)]))) {
    if (!ray.intersectTriangle(a.fromArray(walls, t), b.fromArray(walls, t + 3), c.fromArray(walls, t + 6), false, hit)) continue;
    const distance = hit.distanceTo(from);
    if (distance >= nearest) continue;
    nearest = distance;
    buried = b.sub(a).cross(c.sub(a)).dot(out) > 0;
  }
  return buried;
}

/**
 * What is wrong with the stand of a palm, in its own frame and in metres: x to the side, y up, z out of the wall. `near` has the triangles round it.
 * The stone behind it is measured at each corner of its outline. At the edge of a pilaster or a niche it jumps, and there no palm may be. Only in the
 * House do the fronds reach past a narrow post. There they have to pass in front of the gold frames beside it.
 */
function standOf(near, outline, size, rear, indoors) {
  const [half, high] = [Math.max(...outline.map(([x]) => Math.abs(x))) * size.x, Math.max(...outline.map(([, y]) => y)) * size.y];
  // The faces that are not seen edge on, sorted into strips across the palm. A positive area looks out of the wall.
  const strips = Array.from({ length: 24 }, () => []), strip = (x) => Math.min(23, Math.max(0, Math.floor(((x + half) / half) * 12)));
  for (const [a, b, c] of near) {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-9) continue;
    for (let i = strip(Math.min(a[0], b[0], c[0])); i <= strip(Math.max(a[0], b[0], c[0])); i++) strips[i].push([a, b, c, area]);
  }
  /** The front of the stone behind a point of the palm, and whether other stone covers that point. */
  const stoneAt = (x, y, surface) => {
    let front = -Infinity, next = Infinity, covered = false;
    for (const [a, b, c, area] of strips[strip(x)]) {
      const u = ((b[0] - x) * (c[1] - y) - (c[0] - x) * (b[1] - y)) / area, v = ((c[0] - x) * (a[1] - y) - (a[0] - x) * (c[1] - y)) / area;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const z = a[2] * u + b[2] * v + c[2] * (1 - u - v);
      if (z <= surface) { if (area > 0) front = Math.max(front, z); }
      else if (z < next) [next, covered] = [z, area > 0];
    }
    return { front: covered ? next : front, covered };
  };
  const ground = stoneAt(0.001, high * 0.35, 0.03).front, gap = rear * size.z - ground;
  if (!Number.isFinite(ground)) return { gap, ground, high, fault: 'no wall behind it' };
  if (gap > OFF_THE_WALL) return { gap, ground, high, fault: `it floats ${(gap * 100).toFixed(1)} cm before the stone` };
  let [off, tallest] = [0, -Infinity], worst = '';
  for (const [x, y, z] of outline) {
    const surface = (indoors ? z * size.z : Math.max(z * size.z, ground)) + COVERED, { front, covered } = stoneAt(x * size.x, y * size.y, surface), step = front - ground;
    tallest = Math.max(tallest, z * size.z - ground);
    // A moulding may cover the foot. Indoors the back of a frond may also be within its own post.
    if ((step > 0 && y * size.y < high * 0.1) || (indoors ? (covered ? Math.abs(step) < 0.002 : step > -0.15) : Math.abs(step) < 0.02)) continue;
    off++;
    worst ||= `${((x * size.x) / 0.48).toFixed(2)} amos aside and ${((y * size.y) / 0.48).toFixed(2)} up, where the stone is ${Number.isFinite(step) ? `${Math.abs(step * 100).toFixed(1)} cm further ${step < 0 ? 'back' : 'out'}` : 'missing'}`;
  }
  return { gap, ground, high, fault: off ? `${off} of ${outline.length} corners leave its field, the first ${worst}` : tallest < 0.04 ? 'it is within the stone' : '' };
}

/**
 * Reliefs that are squeezed or stretched, and palms that do not stand whole on the stone that carries them. `carve` changes the place of a relief first, for the controls.
 * Without `stone` and the corners of the `sculpted` palm only the proportions count. `known` keeps the answers for palms in the same surroundings.
 */
function reliefFaults(root, { stone, sculpted, carve = (place) => place, known = new Map() } = {}) {
  const faults = [], ratios = [], gaps = [], on = new Map(), field = new THREE.Box3();
  const [place, back, stand] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()], [where, turn, size, at, out] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const mesh of reliefsOf(root)) {
    const shape = mesh.geometry.attributes.position.array, shapes = stone && /palm/.test(mesh.name) ? [shape, sculpted] : null, outline = shapes?.flatMap(outlineOf);
    // The back of a palm is where both of its shapes begin.
    const rear = shapes && Math.max(...shapes.map((points) => points.reduce((least, n, i) => (i % 3 === 2 ? Math.min(least, n) : least), Infinity)));
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, place);
      carve(place, mesh.name).premultiply(mesh.matrixWorld).decompose(where, turn, size);
      const ratio = size.x / size.y, name = `${mesh.name} at ${where.toArray().map((n) => (n / 0.48).toFixed(1)).join(', ')} amos`;
      ratios.push(ratio);
      if (ratio < SQUEEZED - 1e-4 || ratio > STRETCHED + 1e-4) faults.push(`${name}: its width is ${ratio.toFixed(4)} of what its height asks`);
      if (!outline) continue;
      back.compose(where, turn, at.set(1, 1, 1)).invert();
      const [half, high] = [2.5 * 0.48 * size.x, 10.2 * 0.48 * size.y], indoors = /palmIn$/.test(mesh.name);
      field.min.set(-half, 0, -0.6), field.max.set(half, high, 0.8);
      const near = [...stone.nearby(field.applyMatrix4(stand.copy(back).invert()))].map((t) => [0, 3, 6].map((k) => at.fromArray(stone.walls, t + k).applyMatrix4(back).toArray()));
      const key = createHash('sha1').update(`${indoors} ${size.toArray().map((n) => n.toFixed(4))}`).update(Float32Array.from(near.flat(2), (n) => Math.round(n * 2000))).digest('hex');
      if (!known.has(key)) known.set(key, standOf(near, outline, size, rear, indoors));
      const { gap, ground, high: top, fault } = known.get(key);
      gaps.push(gap);
      on.set(mesh.name, (on.get(mesh.name) ?? 0) + 1);
      if (fault) faults.push(`${name}: ${fault}`);
      else if (isBuried(stone, at.set(0.001, top * 0.35, ground + 0.01).applyQuaternion(turn).add(where), out.set(0, 0, 1).applyQuaternion(turn))) faults.push(`${name}: masonry covers it`);
    }
  }
  return { faults, on, palms: gaps.length, reliefs: ratios.length, range: [Math.min(...ratios), Math.max(...ratios)] };
}

/**
 * How near a walker comes to what is drawn on the walls of a room, for one length of the amah: millimetres between his body and the nearest face that is
 * higher than his step and lower than his head. Below 0 his body is in it. He walks up to the north, the south and the west wall, every two fifths of an amah.
 * The curtain hangs before the east wall.
 */
function roomAtWalls(stone, { WalkGround, AMAH, room }, metres) {
  const ground = new WalkGround(), nearest = {};
  ground.setAmahMeters(metres);
  const [x0, x1] = room.x, [z0, z1] = room.z, middle = (x0 + x1) / 2, feet = ground.floor(middle, 4, room.y[0]), girth = ground.girthAmos;
  const [low, high] = [feet + 0.7, feet + 3.8 * (AMAH / metres)];
  const near = stone.nearby(new THREE.Box3(new THREE.Vector3(x0 - 1, low, z0 - 1), new THREE.Vector3(x1 - 0.3, high, z1 + 1)).applyMatrix4(new THREE.Matrix4().makeScale(AMAH, AMAH, AMAH)));
  const outlines = [...near].map((t) => between([0, 3, 6].map((k) => [0, 1, 2].map((i) => stone.walls[t + k + i] / AMAH)), low, high)).filter((points) => points.length);
  for (const [wall, out, [from, to], start] of [
    ['north', [0, -1], room.x, (u) => [u, feet, z0 + 1]], ['south', [0, 1], room.x, (u) => [u, feet, z1 - 1]], ['west', [-1, 0], room.z, (u) => [x0 + 1, feet, u]],
  ]) {
    let least = Infinity;
    for (let u = from + 1; u < to - 1.5; u += 0.4) {
      let at = start(u);
      // Straight on, until the wall stops him or turns him aside.
      for (const stride of [0.1, 0.01, 0.001]) for (;;) {
        const next = [...ground.step(at, out[0] * stride, out[1] * stride)];
        if ((next[0] - at[0]) * out[0] + (next[2] - at[2]) * out[1] < stride * 0.99) break;
        at = next;
      }
      for (const points of outlines) least = Math.min(least, aside(points, at[0], at[2]) - girth);
    }
    nearest[wall] = least * metres * 1000;
  }
  return nearest;
}

/** The part of a triangle between two heights, seen from above. */
function between(points, low, high) {
  for (const [sign, edge] of [[1, low], [-1, -high]]) {
    points = points.flatMap((a, i) => {
      const b = points[(i + 1) % points.length], [p, q] = [a[1] * sign - edge, b[1] * sign - edge], cut = p / (p - q);
      return [...(p >= 0 ? [a] : []), ...(p >= 0 !== q >= 0 ? [a.map((n, k) => n + (b[k] - n) * cut)] : [])];
    });
  }
  return points.map(([x, , z]) => [x, z]);
}

/** The distance on the ground from a place to an outline. */
function aside(points, x, z) {
  let best = Infinity;
  points.forEach(([ax, az], i) => {
    const [bx, bz] = points[(i + 1) % points.length], [dx, dz] = [bx - ax, bz - az], along = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(ax + dx * along - x, az + dz * along - z));
  });
  return best;
}

/** The scales that the user saw as thin spikes: on the piers of the gates, in their niches and on their pillars. */
const pinched = (place, name) => {
  const [where, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  if (!/(gate|eilim).*palm$/.test(name)) return place;
  place.decompose(where, turn, size);
  size.y = size.x * (0.62 / 0.34);
  return place.compose(where, turn, size);
};

// ---------------------------------------------------------------------------
// Things of several parts
// ---------------------------------------------------------------------------

/** Groups whose parts carry each other. When one is in the picture, so are all others that the camera points at. */
const WHOLE = /^(altar-fire|altar-maarachah-\d+|Nanasim and Ankalios|Rinsing tables|Kano|Kiyor|Muchni|Yesod|Sovev and Makom HaMa’arachah|Altar horns hollow|Altar horns solid|Kevesh)$|^mishkan-altar|^era-altar/;

const FIRE = ['soot', 'flames', 'altar-smoke-pillar'], BY_THE_ALTAR = { 'Nanasim and Ankalios': ['avneiShish', 'lebanonCedar', 'Wrought iron'], 'Rinsing tables': ['avneiShish'] };
const LAVER = { Kano: ['corinthianBronze'], Kiyor: ['corinthianBronze', 'Kiyor'], Muchni: ['corinthianBronze', 'lebanonCedar', 'avneiShish', 'Muchni'] };
const ALTAR = { Yesod: ['avneiKachal'], 'Sovev and Makom HaMa’arachah': ['chutHaSikra', 'Makom HaMa’arachah soot'], Kevesh: ['avneiShish'] };
/**
 * What has to stand in the court of each era, and the parts that it has at least. Written down here and not read from the model,
 * because a vessel that is gone altogether is not in any list of what the model shows.
 */
const REQUIRED = {
  mishkan: { 'altar-fire': [...FIRE, 'logs'], 'mishkan-altar-3': ['era-corinthianBronze', 'era-era-earth', 'machbar'] },
  shiloh: { 'altar-fire': [...FIRE, 'logs'], 'mishkan-altar-3': ['era-corinthianBronze', 'altar-stones', 'machbar'] },
  givon: { 'altar-fire': [...FIRE, 'logs'], 'mishkan-altar-3': ['era-corinthianBronze', 'era-era-earth', 'machbar'] },
  bayis_rishon: { 'altar-fire': [...FIRE, 'logs'], 'era-altarWhitewash (rishon-altar)': ['era-altarWhitewash (rishon-altar)'] },
  bayis_sheni_ezra: { 'altar-fire': FIRE, ...ALTAR, ...BY_THE_ALTAR },
  bayis_sheni: { 'altar-fire': FIRE, ...ALTAR, ...BY_THE_ALTAR, ...LAVER },
  bayis_shlishi: {
    ...ALTAR, ...BY_THE_ALTAR, ...LAVER, 'Altar horns hollow': ['Altar horns hollow', 'altarWhitewash'],
    'altar-maarachah-0': ['flames', 'logs', 'altar-smoke-pillar'], 'altar-maarachah-1': ['flames', 'logs'], 'altar-maarachah-2': ['flames', 'logs'],
  },
};

const partsIn = (root) => {
  const parts = [];
  root.traverse((o) => {
    if (o.userData.shadowOnly || (o.parent && (o.parent.isLOD || o.parent.userData.detailErrors))) return;
    if (o.isLOD || o.userData.detailErrors) parts.push({ name: o.name || o.children[0]?.name, levels: o.isLOD ? o.levels.map(({ object }) => object) : o.children });
    else if (o.isMesh && !o.parent?.parent?.isLOD && o.material.visible !== false) parts.push({ name: o.name || o.material.name, levels: [o] });
  });
  return parts;
};

/** The fires and the vessels of several parts that an era shows, each with its parts and where they are. */
function wholesOf(root) {
  const wholes = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!WHOLE.test(o.name) || !isShown(o)) return;
    const parts = partsIn(o).filter(({ levels }) => isShown(levels[0].parent) && levels.some(({ visible }) => visible)).map((part) => ({ ...part, box: new THREE.Box3().setFromObject(part.levels[0]) })).filter(({ box }) => !box.isEmpty());
    if (parts.length) wholes.push({ name: o.name, parts, at: parts.reduce((box, part) => (part.name === 'altar-smoke-pillar' ? box : box.union(part.box)), new THREE.Box3()) });
  });
  return wholes;
}

/** What an era lacks of `REQUIRED`: things that do not stand there, or have lost a part. */
function lackingOf(era, root) {
  const wholes = wholesOf(root);
  return Object.entries(REQUIRED[era]).flatMap(([name, needed]) => {
    const here = wholes.filter((whole) => whole.name === name).flatMap(({ parts }) => parts.filter(({ levels }) => levels.some((level) => meshesOf(level).some((mesh) => trianglesOf(mesh) > 0))).map((part) => part.name));
    return here.length ? needed.filter((part) => !here.includes(part)).map((part) => `${name} has no ${part}`) : [`${name} is not there`];
  });
}

const meshesOf = (object) => { const found = []; object.traverse((o) => { if (o.isMesh) found.push(o); }); return found; };

/** Metres from the eye within which the budget may not leave out a whole fire or vessel. */
const AT_HAND = 15;
/** Parts that are not drawn although the camera points at them and another part of the same thing is drawn, and things near by of which nothing is drawn. */
function missingParts(wholes, view, eye) {
  const frustum = view.frustum(), faults = [], middle = new THREE.Vector3();
  let whole = 0;
  for (const { name, parts } of wholes) {
    const drawn = parts.filter(({ levels }) => levels.some((level) => meshesOf(level).some(isDrawn)));
    const pointedAt = parts.filter((part) => !drawn.includes(part) && frustum.containsPoint(part.box.getCenter(middle)));
    if (drawn.length) {
      whole++;
      for (const part of pointedAt) faults.push(`${name}: ${drawn.map((other) => other.name).slice(0, 2).join(' and ')} without ${part.name}`);
    } else if (pointedAt.some(({ box }) => box.distanceToPoint(eye) < AT_HAND)) faults.push(`${name}: nothing of it is drawn`);
  }
  return { faults, whole };
}

/** Looks at the fires and vessels of the era in view from all sides, near by and from afar. */
function lookAtWholes(wholes, view, distances = [6, 14, 30, 60, 110]) {
  const faults = [], middle = new THREE.Vector3(), seen = new Set();
  let looks = 0;
  for (const { at } of wholes) {
    at.getCenter(middle);
    // One round of looks for all that stands within a few metres.
    const key = middle.toArray().map((n) => Math.round(n / 8)).join();
    if (seen.has(key)) continue;
    seen.add(key);
    for (const distance of distances) for (const way of [0.4, 2.2, 4.1]) {
      const eye = new THREE.Vector3(middle.x + Math.cos(way) * distance, middle.y + 1.5 + distance * 0.3, middle.z + Math.sin(way) * distance);
      view.look(eye.toArray(), middle.toArray(), 60);
      // From within the House its walls cover the Azarah.
      if (!view.set.exteriorVisible) continue;
      const found = missingParts(wholes, view, eye);
      looks += found.whole;
      for (const fault of found.faults) faults.push(`${distance} m away: ${fault}`);
    }
  }
  return { faults, looks };
}

// ---------------------------------------------------------------------------
// The shape of near architecture in the earlier eras
// ---------------------------------------------------------------------------

/** Corners of a mesh in the world, at most `most` of them, spread over the whole of it. */
function cornersOf(mesh, most) {
  const { position } = mesh.geometry.attributes, step = Math.max(1, Math.ceil(position.count / most)), corners = [];
  for (let i = 0; i < position.count; i += step) corners.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
  return corners;
}

/** How far the corners of the full shape lie from the surface of a copy, in metres: the distance that one in fifty of them passes. */
function strayOf(full, copy) {
  const triangle = new THREE.Triangle(), at = new THREE.Vector3(), { position } = copy.geometry.attributes, { index } = copy.geometry, count = (index ?? position).count;
  const faces = Array.from({ length: count / 3 }, (_, f) => [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(f * 3 + k) : f * 3 + k).applyMatrix4(copy.matrixWorld)));
  const strays = cornersOf(full, 250).map((corner) => {
    let best = Infinity;
    for (const [a, b, c] of faces) {
      // The nearest corner of a face cannot be nearer than the face by more than its longest edge, so most faces need no exact answer.
      if (a.distanceTo(corner) - Math.max(a.distanceTo(b), a.distanceTo(c)) > best) continue;
      triangle.set(a, b, c).closestPointToPoint(corner, at);
      best = Math.min(best, at.distanceTo(corner));
    }
    return best;
  }).sort((a, b) => a - b);
  return strays[Math.floor(strays.length * 0.98)];
}

/** Architecture of an earlier era with several copies: no plants, hills or people. */
const buildingsOf = (root) => {
  const found = [];
  root.traverse((o) => {
    if (!o.isLOD || !isShown(o.parent)) return;
    const meshes = o.levels.map(({ object }) => meshesOf(object)[0]);
    if (meshes.some((mesh) => !mesh || mesh.isInstancedMesh || mesh.isSkinnedMesh) || meshes[0].material.transparent) return;
    for (let at = o; at; at = at.parent) if (/^land of|terrain|tree|bush|crowd|pilgrim/i.test(at.name)) return;
    found.push({ name: o.name || meshes[0].name, o, meshes, corners: cornersOf(meshes[0], 400), known: [0] });
  });
  return found;
};

/**
 * Most that a near shape may be off, in metres. The torn stone of the gate was off by 14 to 60 cm. What a wall hides counts too: the eras draw
 * the last copy of it, and that is off by up to 10 cm.
 */
export const MOST_STRAY = 0.12;

/** Stands 5, 12 and 22 m before each building, and looks at the drawn copy of everything within 30 m. `coarsest` draws the last copy of each, for the control. */
export function straysNear({ world, era, root, eras }, visibility, tier, coarsest = false) {
  const buildings = buildingsOf(root), view = phoneView(visibility, world, tier, { era, eras: eras.group, roots: [] }), strays = [];
  let near = 0;
  try {
    for (const { corners } of buildings) for (const [i, distance] of [5, 12, 22].entries()) {
      const target = corners[Math.floor(((i + 0.5) / 3) * corners.length)], way = i * 2.1;
      const eye = new THREE.Vector3(target.x + Math.cos(way) * distance, target.y + 1, target.z + Math.sin(way) * distance);
      view.look(eye.toArray(), target.toArray(), 60);
      for (const { name, o, meshes, corners: places, known } of buildings) {
        const level = coarsest ? meshes.length - 1 : meshes.findIndex((mesh, n) => o.levels[n].object.visible && isDrawn(mesh));
        if (level < 0) continue;
        const away = Math.min(...places.map((corner) => corner.distanceTo(eye)));
        if (away > NEAR) continue;
        near++;
        if (level) strays.push({ name, away, level, stray: (known[level] ??= strayOf(meshes[0], meshes[level])) });
      }
    }
  } finally { view.close(); }
  return { strays, near };
}

/** For the guard: what stands within 30 m in an earlier era is drawn with its own shape, whatever copy of it the distance picks. */
export function checkShapes(visibility, at) {
  const notes = [];
  for (const tier of ['ultra_low', 'low']) {
    const { strays, near } = straysNear(at, visibility, tier), faults = strays.filter(({ stray }) => stray > MOST_STRAY);
    assert.ok(near > 100 && strays.length > 10, `${at.era} on ${tier}: only ${near} things came near, ${strays.length} of them as a copy`);
    assert.equal(faults.length, 0, `${at.era} on ${tier}: ${some(faults.map(({ name, away, level, stray }) => `${name} is ${away.toFixed(1)} m away, and its copy ${level} is off by ${(stray * 100).toFixed(0)} cm`))}`);
    notes.push(`${strays.length} of ${near} are copies, off by ${(Math.max(...strays.map(({ stray }) => stray)) * 100).toFixed(1)} cm at most`);
  }
  return notes.join('; ');
}

// ---------------------------------------------------------------------------
// The fast checks, for models that stand already
// ---------------------------------------------------------------------------

/**
 * The readings that put other masonry or other palms into the courts. Each with the number of palms in the whole House and its courts, and with the areas
 * that it adds and the number of palms on each. Written down by hand, so that palms that are gone are missed.
 */
const READINGS = [
  [{}, 186],
  [{ lishkosHakodesh: 'ramchal_pillars' }, 186, { lishkos_ramchal: 0 }],
  [{ lishkosHakodesh: 'malbim_stepped_setbacks' }, 186, { lishkos_malbim_setbacks: 0 }],
  [{ lishkosHakodesh: 'ramchal_pillars', gateEilim: 'sixty_amos' }, 294, { gate_eilim_60: 120 }],
  [{ lishkosHakodesh: 'malbim_stepped_setbacks', shlishiCourtElevations: 'malbim_step_eilim' }, 354, { malbim_step_eilim: 144, malbim_step_eilim_inner_east: 24 }],
  // The steps of Ezras Nashim take the place of the flight before the inner east gate, and of the two pillars there.
  [{ shlishiCourtElevations: 'malbim_step_eilim', ezrasNashim: 'included' }, 330, { malbim_step_eilim: 144, ezras_nashim_third: 0 }],
  [{ lishkosHakodesh: 'ramchal_pillars', gateEilim: 'sixty_amos', masterLayout: 'ramchal_334x329' }, 144, { lishkos_ramchal_compact: 0 }],
];

/** What is missing of the palms of a reading. */
const lackingPalms = ({ palms, on }, all, areas) => [['the whole scene', palms, all], ...Object.entries(areas).map(([area, least]) => [area, on.get(`${area}: palm`) ?? 0, least])]
  .filter(([, found, least]) => found < least).map(([where, found, least]) => `${found} of ${least} palms are drawn on ${where}`);

/** Moves every palm out from its stone by so many metres, or into it. */
const shifted = (metres, which = /palm/) => (place, name) => (which.test(name) ? place.multiply(new THREE.Matrix4().makeTranslation(0, 0, metres / new THREE.Vector3().setFromMatrixColumn(place, 2).length())) : place);

/** Palms that are just below the limit. */
const thinner = (place, name) => {
  const [where, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  if (!/palm/.test(name)) return place;
  place.decompose(where, turn, size);
  return place.compose(where, turn, size.setX(size.y * 0.8195));
};

/**
 * For `npm test` and the guard: the reliefs and the gates of Bayis Shlishi, in every reading that changes them. `third` holds `architecture`, the group of
 * `variants` and all else of that era. `show` applies a reading to them.
 */
export async function checkForeground(load, { architecture, third, variants, show }) {
  const [visibility, { AMAH, GATES, KOHANIM_CHAMBERS, KODESH_HAKODASHIM }, { ULAM_NICHE_PALMS }, { WalkGround }, { AMAH_STANDARDS }] = await Promise.all(['engine/visibility', 'data/dimensions', 'builders/templeArchitecture', 'cinematic/flythrough', 'data/units'].map((file) => load(`/src/${file}.ts`)));
  const sculpted = await sculptedPalm(AMAH), known = new Map(), notes = [], few = { aheads: [5, 12, 24, -4], asides: [3.5], fovs: [60] };
  let stone;
  const look = (carve) => reliefFaults(third, { stone, sculpted, carve, known });
  /** A control puts one old fault back. The check has to find it in every place where it was. */
  const control = (name, { faults }, which, least) => {
    const found = faults.filter((fault) => which.test(fault)).length;
    assert.ok(found >= least, `negative control: ${name}: ${found} of ${least} were found`);
    notes.push(`${name} (${found})`);
  };
  const withView = (tier, run, tune) => {
    const view = phoneView(visibility, third, tier, { tune });
    try { return run(view); } finally { view.close(); }
  };

  /** The areas whose palms were already in a control. */
  const tried = new Set();
  let first, palms = 0, near = 0;
  for (const [options, all, areas = {}] of READINGS) {
    show(options);
    third.updateMatrixWorld(true);
    stone = stoneOf([architecture, variants]);
    const name = Object.values(options).join(' with ') || 'the default', reliefs = look();
    for (const area of Object.keys(areas)) assert.ok(isShown(variants.getObjectByName(area) ?? { visible: false }), `${name}: ${area} does not stand`);
    assert.deepEqual(lackingPalms(reliefs, all, areas), [], `${name}: palms are missing`);
    assert.ok(reliefs.reliefs > reliefs.palms, `${name}: only ${reliefs.reliefs} reliefs were found`);
    assert.equal(reliefs.faults.length, 0, `${name}: ${some(reliefs.faults)}`);
    first ??= reliefs;
    palms += reliefs.palms;
    const masonry = masonryOf(third, { AMAH, GATES }), only = ({ inner }) => inner || !options.masterLayout;
    // A reading takes some masonry out of the batches that it shares with other masonry. What is left has to be in every copy.
    for (const { o, name: batch } of masonry.stone) for (const [i, copy] of o.children.entries()) assert.ok(isBlank(copy) || trianglesOf(copy) > 0, `${name}: copy ${i} of ${batch} draws nothing`);
    for (const tier of ['ultra_low', 'low']) withView(tier, (view) => {
      const found = tornGates(masonry, view, { AMAH, GATES }, { ...few, only });
      assert.ok(found.near > 8 * GATES.filter(only).length, `${name}, ${tier}: only ${found.near} batches of stone came near`);
      assert.equal(found.all.length, 0, `${name}, ${tier}: ${some(found.all)}`);
      near += found.near;
    });

    if (options.masterLayout) continue;
    // The controls of the default, and of palms that no reading before had.
    const own = Object.keys(areas).filter((area) => areas[area] && !tried.has(area)), groups = own.map((area) => variants.getObjectByName(area)), pillars = [];
    if (Object.keys(areas).length && !own.length) continue;
    const spikes = look(pinched).faults;
    for (const gate of ['inner gates', 'outer-east gate', 'outer-north gate', 'outer-south gate', ...own]) assert.ok(spikes.some((fault) => fault.startsWith(gate) && /its width is 0\.5/.test(fault)), `negative control: the thin palms of ${gate} were not found`);
    control(`palms of ${own.join(' and ') || 'the default'} 18 cm off the wall`, look(shifted(0.18, new RegExp(own.length ? `^(${own.join('|')}): palm` : 'palm'))), /it floats/, own.length ? own.reduce((sum, area) => sum + areas[area], 0) : reliefs.palms);
    if (!own.length) continue;
    for (const group of groups) group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !isCopy(o)) pillars.push(o); });
    for (const group of groups) group.visible = false;
    const missed = lackingPalms(look(), all, areas);
    for (const group of groups) group.visible = true;
    for (const area of own) {
      assert.ok(missed.some((fault) => fault.endsWith(area)), `negative control: nobody missed the palms of ${area}`);
      tried.add(area);
    }
    for (const way of ['an empty draw range', 'a hidden material']) {
      const back = pillars.map((mesh) => WAYS[way](mesh));
      try {
        stone = stoneOf([architecture, variants]);
        for (const area of own) control(`${way} of the pillars of ${area}`, look(), new RegExp(`^${area}: palm`), areas[area]);
      } finally { for (const put of back) put(); }
    }
    stone = stoneOf([architecture, variants]);
    if (options.gateEilim) {
      const niches = [];
      architecture.traverse((o) => { if (o.name === ULAM_NICHE_PALMS) niches.push(o); });
      for (const o of niches) o.visible = true;
      try { control('palms in the niches behind the pillars', look(), /gates?: palm/, 12); } finally { for (const o of niches) o.visible = false; }
    }
  }

  show({});
  third.updateMatrixWorld(true);
  stone = stoneOf([architecture, variants]);
  control('palms a little too thin', look(thinner), /its width is 0\.8195/, 186);
  // As far back as they once stood.
  control('palms of the Devir behind their frames', look(shifted(-0.067, /HaKodashim.*palmIn$/)), /HaKodashim.*leave its field/, 12);
  control('palms of the Heichal behind their frames', look(shifted(-0.04, /^Heichal: palmIn$/)), /^Heichal.*leave its field/, 16);
  // The palms of the northern wall, moved along it to where the chamber stands.
  const { x, z } = KOHANIM_CHAMBERS[0], face = (z[0] + 0.05) * AMAH;
  const behind = (place, name) => (/^Azarah: palm/.test(name) && Math.abs(place.elements[14] - face) < 0.01 ? place.setPosition(((x[0] + x[1]) / 2) * AMAH, place.elements[13], face) : place);
  control('palms behind a chamber of the Kohanim', look(behind), /masonry covers it/, 4);

  // Nobody walks into the gold posts and the plinth of the Kodesh HaKodashim, however long the amah is.
  const room = KODESH_HAKODASHIM.interior, rooms = [];
  const walk = (walls) => Object.values(AMAH_STANDARDS).flatMap(({ meters }) => Object.entries(roomAtWalls(walls, { WalkGround, AMAH, room }, meters)).map(([wall, left]) => ({ at: `${wall} wall, amah of ${+(meters * 100).toFixed(1)} cm`, left })));
  for (const { at, left } of walk(stone)) {
    assert.ok(left > 0 && left < 30, `Kodesh HaKodashim, ${at}: ${left.toFixed(1)} mm between the walker and the gold`);
    rooms.push(left);
  }
  // A post of half an amah before each wall.
  const deeper = new THREE.Group(), post = new THREE.BoxGeometry(AMAH, AMAH, AMAH);
  for (const [x, z] of [[room.x[0], 3.27], [-120.73, room.z[0]], [-120.73, room.z[1]]]) deeper.add(new THREE.Mesh(post).translateX(x * AMAH).translateY((room.y[0] + 1.7) * AMAH).translateZ(z * AMAH));
  deeper.updateMatrixWorld(true);
  const entered = walk(stoneOf([architecture, deeper])).filter(({ left }) => left < 0);
  assert.equal(entered.length, 9, `negative control: posts of half an amah were found ${entered.length} of 9 times`);
  post.dispose();

  const masonry = masonryOf(architecture, { AMAH, GATES });
  for (const tier of ['ultra_low', 'low']) {
    withView(tier, (view) => {
      for (const [gate, found] of tornGates(masonry, view, { AMAH, GATES }, few).faults) assert.ok(found.some((fault) => /draws copy/.test(fault)), `negative control: ${tier}: the torn stone of ${gate} was not found`);
    }, forgetDistance);
    withView(tier, (view) => {
      const one = { aheads: [12], asides: [0], fovs: [60] }, lost = (gate) => tornGates(masonry, view, { AMAH, GATES }, { ...one, only: ({ id }) => id === gate }).all;
      for (const [way, hide] of Object.entries(WAYS)) for (const { id } of GATES) for (const mat of Object.keys(GATE_STONE[id])) {
        const { mesh, full } = masonry.gates.filter((part) => part.mat === mat).reduce((most, part) => ((part.inGate.get(id) ?? 0) > (most.inGate.get(id) ?? 0) ? part : most));
        // One of the ways is enough for all gates. The others show that each of them is seen.
        if (way !== 'an empty draw range' && (id !== 'inner-east' || !/limestone|bronze/.test(mat))) continue;
        const back = hide(mesh, full);
        try { assert.ok(lost(id).some((fault) => fault.includes(`of its ${mat} are drawn`)), `negative control: ${tier}: ${way} of the ${mat} of ${id} was not found`); } finally { back(); }
      }
      assert.equal(GATES.flatMap(({ id }) => lost(id)).length, 0, 'the controls did not put everything back');
    });
  }
  return `${first.palms} palms of ${first.reliefs} reliefs in the default reading and ${palms - first.palms} in ${READINGS.length - 1} others stand whole on their stone (${first.range.map((n) => n.toFixed(2)).join(' to ')} of their own width), ${near} times stone near the gates, never torn or missing. A walker stays ${Math.min(...rooms).toFixed(1)} mm or more from the gold of the Kodesh HaKodashim with each amah. Put back and found: thin palms, torn stone, stone that is not drawn, ${notes.join(', ')}`;
}

/** For `npm test` and the guard: the fires, the vessels and the proportions of the reliefs in the era in view. */
export async function checkWholes(load, { world, era, root, eras }) {
  const visibility = await load('/src/engine/visibility.ts'), notes = [], lost = new Set();
  // The earlier eras borrow the doors of the Ulam, in their own size.
  const reliefs = reliefFaults(root);
  assert.equal(reliefs.faults.length, 0, `${era}: ${some(reliefs.faults)}`);
  assert.deepEqual(lackingOf(era, root), [], `${era}: a vessel is missing`);
  for (const name of Object.keys(REQUIRED[era])) {
    const groups = [];
    root.traverse((o) => { if (o.name === name && o.visible) groups.push(o); });
    for (const o of groups) o.visible = false;
    try { assert.ok(lackingOf(era, root).includes(`${name} is not there`), `negative control: ${era}: nobody missed ${name}`); } finally { for (const o of groups) o.visible = true; }
  }
  const wholes = wholesOf(root), fires = wholes.filter(({ parts }) => parts.some(({ name }) => name === 'altar-smoke-pillar'));
  assert.ok(fires.length && fires.every(({ parts }) => parts.some(({ name }) => name === 'flames')), `${era}: there is no smoke above a fire`);
  // On phones the budget once left out the flames below the smoke, and the marble posts below the caps and hooks of the Nanasim.
  const once = wholes.flatMap(({ name, parts }) => parts.filter((part) => part.name === (name === 'Nanasim and Ankalios' ? 'avneiShish' : 'flames')).map((part) => ({ fault: `${name}: .* without ${part.name}$`, meshes: part.levels.flatMap(meshesOf) })));
  for (const tier of ['ultra_low', 'low']) {
    const view = phoneView(visibility, world, tier, { era, ...(era === 'bayis_shlishi' ? { roots: [root] } : { roots: [], eras: eras.group }) });
    try {
      const { faults, looks } = lookAtWholes(wholes, view);
      assert.ok(looks > 20, `${era} on ${tier}: nothing of it came into view`);
      assert.equal(faults.length, 0, `${era} on ${tier}: ${some(faults)}`);
      notes.push(looks);
      assert.equal(typeof view.set.maySpare, 'function', 'the rule of the visibility set for what may be left out has another name now');
      view.set.maySpare = ({ levels }) => once.some(({ meshes }) => meshes.includes(levels[0][0]));
      const found = lookAtWholes(wholes, view, [14]).faults;
      for (const { fault } of once) {
        assert.ok(found.some((line) => new RegExp(fault).test(line)), `negative control: ${era} on ${tier}: not found: ${fault}`);
        lost.add(fault.replace('.* ', ''));
      }
      // And once whole things, a few steps away.
      for (const name of Object.keys(REQUIRED[era])) {
        const own = new Set(wholes.filter((whole) => whole.name === name).flatMap(({ parts }) => parts.flatMap(({ levels }) => levels.flatMap(meshesOf))));
        view.set.maySpare = ({ levels }) => own.has(levels[0][0]);
        assert.ok(lookAtWholes(wholes.filter((whole) => whole.name === name), view, [6]).faults.some((line) => line.endsWith(`${name}: nothing of it is drawn`)), `negative control: ${era} on ${tier}: ${name} was left out and nobody missed it`);
      }
    } finally { view.close(); }
  }
  return `${era}: ${wholes.length} things of ${wholes.reduce((n, { parts }) => n + parts.length, 0)} parts, whole in ${notes.join(' and ')} looks, and ${reliefs.reliefs} reliefs in proportion. Put back and found: ${[...lost].map((fault) => fault.replace('$', '')).join(', ')}`;
}
