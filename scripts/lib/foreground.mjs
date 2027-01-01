/**
 * What a visitor sees right in front of him: whole masonry, reliefs in proportion, and fires and vessels with all their parts.
 * `scripts/test.mjs` runs the fast checks on the models that it has built anyway. `scripts/test-foreground-lod-guard.mjs` runs all of them.
 *
 * Nothing here trusts the boxes, the errors or the sizes of the engine and the builders. Distances, outlines and the walls behind a relief
 * are measured on the triangles themselves. Each check has a negative control, which puts an old fault back and must find it.
 */
import assert from 'node:assert/strict';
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

export const trianglesOf = (mesh) => ((mesh.geometry.index ?? mesh.geometry.attributes.position).count / 3) * (mesh.isInstancedMesh ? mesh.count : 1);
export const isDrawn = (mesh) => mesh.visible && (mesh.layers.mask & 1) !== 0;
const isShown = (object) => { for (let o = object; o; o = o.parent) if (!o.visible) return false; return true; };
export const some = (faults) => `${[...new Set(faults)].slice(0, 8).join('\n')}\n${faults.length} faults`;

/** What the tiers set in `scene.ts`: the tolerance of the detail levels, and the most pixels for each point of the screen. */
const TIERS = { ultra_low: [4, 0.85], low: [2.5, 1.25], medium: [1.5, 1.5], high: [1, 1.75], ultra: [1, 2] };
/** A phone, upright and on its side. */
export const SCREENS = [[390, 844], [844, 390]];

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
  const home = world.parent, wall = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000, crowd / 200 || 1, 100), new THREE.MeshBasicMaterial());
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

/** Every thing in the Third Temple with coarser copies that is made of masonry, and where each corner of its full detail is. */
export function masonryOf(temple, { AMAH, GATES }) {
  const stone = [], columns = [];
  temple.updateMatrixWorld(true);
  temple.traverse((o) => {
    const first = o.children[0];
    if (!o.userData.detailErrors || !first?.isMesh) return;
    if (first.isInstancedMesh) {
      if (!/column$/.test(first.name)) return;
      const at = new THREE.Matrix4();
      columns.push({ o, name: first.name, feet: Array.from({ length: first.count }, (_, i) => { first.getMatrixAt(i, at); return new THREE.Vector3().setFromMatrixPosition(at); }) });
    } else if (MASONRY.test(first.name)) {
      const { position } = first.geometry.attributes, { index } = first.geometry, count = (index ?? position).count;
      const spans = first.spans ?? [{ end: Infinity, source: first.userData.sourceId ?? '' }], corners = new Float32Array(count * 3), gates = new Set();
      for (let i = 0, span = 0; i < count; i++) {
        const v = index ? index.getX(i) : i;
        corners.set([position.getX(v), position.getY(v), position.getZ(v)], i * 3);
        while (i / 3 >= spans[span].end) span++;
        if (!/gate/.test(spans[span].source)) continue;
        const [x, z] = [corners[i * 3] / AMAH, corners[i * 3 + 2] / AMAH];
        const gate = GATES.find(({ bounds }) => x > bounds.x[0] - 1 && x < bounds.x[1] + 1 && z > bounds.z[0] - 1 && z < bounds.z[1] + 1);
        if (gate) gates.add(gate.id);
      }
      stone.push({ o, name: first.name, corners, gates });
    }
  });
  return { stone, columns };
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

/** Coarse stone within 30 m of a place: the copy of each batch that is drawn, and how near its full detail comes. `ask` picks the batches. */
export function tornStone(stone, view, eye, ask = () => true) {
  const faults = [];
  let near = 0;
  for (const part of stone) {
    if (!ask(part)) continue;
    const level = levelOf(part);
    if (level < 0) continue;
    // In metres of the world: a longer amah also makes the distances longer.
    const distance = away(part, eye, level ? 0 : NEAR / view.scale) * view.scale;
    if (distance > NEAR) continue;
    near++;
    if (level > 0) faults.push(`${part.name} is ${distance.toFixed(1)} m away and draws copy ${level} with ${trianglesOf(part.o.children[level])} of ${trianglesOf(part.o.children[0])} triangles`);
  }
  return { near, faults };
}

/** Eye and target before, beside and within a gate: `ahead` metres out from its face and `aside` metres from its axis. */
export function gateView(gate, AMAH, ahead, aside, aim = -2) {
  const sign = gate.side === 'north' ? -1 : 1, face = gate.face * AMAH;
  const place = (along, across, y) => (gate.side === 'east' ? [along, y, across] : [across, y, sign * along]);
  const ground = ahead < 0 ? gate.floor : gate.inner ? Math.max(0, gate.floor - (ahead / AMAH) * 0.5) : Math.max(-3.5, -(ahead / AMAH) * 0.5);
  return [place(face + ahead, aside, ground * AMAH + 1.7), place(face + aim, aside < 0 ? -4.4 : 4.4, gate.floor * AMAH + 4)];
}

/** Every view of the six gates. Returns the faults of each. */
export function tornGates({ stone }, view, { AMAH, GATES }, { aheads = [5, 10, 15, 20, 25, -4, -12], asides = [0, 3.5, -3.5], fovs = [50, 75] } = {}) {
  const faults = new Map(GATES.map(({ id }) => [id, []]));
  let near = 0, views = 0;
  for (const gate of GATES) for (const ahead of aheads) for (const aside of ahead < 0 ? [0] : asides) for (const fov of fovs) {
    const [eye, target] = gateView(gate, AMAH, ahead, aside, ahead < 0 ? ahead - 8 : -2);
    view.look(eye, target, fov);
    const found = tornStone(stone, view, eye, ({ gates }) => gates.has(gate.id));
    near += found.near;
    views++;
    for (const fault of found.faults) faults.get(gate.id).push(`${gate.id}, ${ahead} m ahead, ${aside} m aside, fov ${fov}: ${fault}`);
  }
  return { faults, near, views, all: [...faults.values()].flat() };
}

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
const [SQUEEZED, STRETCHED] = [0.78, 1.35];

const reliefsOf = (root) => {
  const found = [];
  root.traverse((o) => { if (o.isInstancedMesh && RELIEF.test(o.name) && !(o.parent?.userData.detailErrors && o.parent.children[0] !== o)) found.push(o); });
  return found;
};

/** The outline of a relief as seen from the front, as corners at least 4 cm apart. */
function outlineOf(...points) {
  const seen = new Map();
  for (const at of points) for (let i = 0; i < at.length; i += 3) {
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

/** The triangles of everything on which a relief can stand, in metres, with the full detail of what has several copies. */
function wallsOf(root) {
  const walls = [], at = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.shadowOnly || (o.parent?.userData.detailErrors && o.parent.children[0] !== o)) return;
    const { position } = o.geometry.attributes, { index } = o.geometry, count = (index ?? position).count;
    for (let i = 0; i < count; i++) walls.push(...at.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(o.matrixWorld));
  });
  return Float32Array.from(walls);
}

/** Finds the triangles round a place. They are sorted into squares of 8 m on the ground. */
function nearbyIn(walls) {
  const squares = new Map(), square = (n) => Math.floor(n / 8);
  for (let t = 0; t < walls.length; t += 9) {
    const [xs, zs] = [0, 2].map((axis) => [walls[t + axis], walls[t + 3 + axis], walls[t + 6 + axis]].map(square));
    for (let i = Math.min(...xs); i <= Math.max(...xs); i++) for (let k = Math.min(...zs); k <= Math.max(...zs); k++) {
      const key = `${i},${k}`;
      if (squares.has(key)) squares.get(key).push(t);
      else squares.set(key, [t]);
    }
  }
  return ({ x, z }, reach) => {
    const found = new Set();
    for (let i = square(x - reach); i <= square(x + reach); i++) for (let k = square(z - reach); k <= square(z + reach); k++) for (const t of squares.get(`${i},${k}`) ?? []) found.add(t);
    return found;
  };
}

/**
 * Reliefs that are squeezed or stretched, and palms that leave the stone that carries them. `carve` changes the place of a relief first, for the controls.
 * The wall behind a palm is measured at each corner of its outline. At the edge of a pilaster or a niche it jumps, and there no palm may be.
 * Only in the House do the fronds reach past a narrow post, over the field that the frames and the plaques beside it leave free.
 * Without `sculpted` only the proportions count.
 */
function reliefFaults(temple, roots, sculpted, carve = (place) => place) {
  const walls = sculpted ? wallsOf(temple) : [], nearby = nearbyIn(walls), faults = [], ratios = [];
  const place = new THREE.Matrix4(), back = new THREE.Matrix4(), [where, turn, size, at] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
  let palms = 0;
  for (const mesh of roots.flatMap(reliefsOf)) {
    const outline = sculpted && /palm/.test(mesh.name) ? outlineOf(mesh.geometry.attributes.position.array, sculpted) : null;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, place);
      carve(place, mesh.name).premultiply(mesh.matrixWorld).decompose(where, turn, size);
      const ratio = size.x / size.y, name = `${mesh.name} at ${where.toArray().map((n) => (n / 0.48).toFixed(1)).join(', ')} amos`;
      ratios.push(ratio);
      if (ratio < SQUEEZED || ratio > STRETCHED) faults.push(`${name}: its width is ${ratio.toFixed(2)} of what its height asks`);
      if (!outline) continue;
      palms++;
      // The wall in the frame of the palm, in metres: x to the side, y up, z out of the wall.
      back.compose(where, turn, at.set(1, 1, 1)).invert();
      const [half, high] = [Math.max(...outline.map(([x]) => Math.abs(x))) * size.x, Math.max(...outline.map(([, y]) => y)) * size.y];
      const near = [];
      for (const t of nearby(where, half + 0.6)) {
        const corners = [0, 3, 6].map((k) => at.fromArray(walls, t + k).applyMatrix4(back).toArray());
        const [xs, ys, zs] = [0, 1, 2].map((axis) => corners.map((corner) => corner[axis]));
        if (Math.min(...xs) > half || Math.max(...xs) < -half || Math.min(...ys) > high || Math.max(...ys) < 0 || Math.min(...zs) > 0.45 || Math.max(...zs) < -0.6) continue;
        near.push(corners);
      }
      /** How far the front of the stone stands out behind a point of the palm. */
      const wallAt = (x, y) => {
        let front = -Infinity;
        for (const [a, b, c] of near) {
          const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
          // Only faces that look out of the wall.
          if (area < 1e-9) continue;
          const u = ((b[0] - x) * (c[1] - y) - (c[0] - x) * (b[1] - y)) / area, v = ((c[0] - x) * (a[1] - y) - (a[0] - x) * (c[1] - y)) / area;
          if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
          const z = a[2] * u + b[2] * v + c[2] * (1 - u - v);
          if (z > front && z < 0.45) front = z;
        }
        return front;
      };
      const ground = wallAt(0.001, high * 0.35), indoors = /palmIn$/.test(mesh.name);
      let [off, tallest] = [0, -Infinity], worst = '';
      for (const [x, y, z] of outline) {
        const front = wallAt(x * size.x, y * size.y);
        tallest = Math.max(tallest, z * size.z - ground);
        // A moulding may cover the foot.
        if (Math.abs(front - ground) < 0.02 || (front > ground && y * size.y < high * 0.1) || (indoors && front < ground && front > ground - 0.15)) continue;
        off++;
        worst ||= `${(x * size.x / 0.48).toFixed(2)} amos aside and ${(y * size.y / 0.48).toFixed(2)} up, where the stone is ${Number.isFinite(front) ? `${((front - ground) * 100).toFixed(0)} cm ${front > ground ? 'prouder' : 'deeper'}` : 'missing'}`;
      }
      const cut = near.some((corners) => {
        const [xs, ys, zs] = [0, 1, 2].map((axis) => corners.map((corner) => corner[axis]));
        return Math.max(...xs) - Math.min(...xs) < 1e-3 && Math.abs(xs[0]) < half * 0.9 && Math.max(...zs) > ground + 0.12 && Math.max(...ys) > high * 0.1 && Math.min(...ys) < high * 0.95;
      });
      if (!Number.isFinite(ground)) faults.push(`${name}: no wall behind it`);
      else if (cut) faults.push(`${name}: another wall cuts through it`);
      else if (off) faults.push(`${name}: ${off} of ${outline.length} corners leave its field, the first ${worst}`);
      else if (tallest < 0.04) faults.push(`${name}: it is within the stone`);
    }
  }
  return { faults, palms, reliefs: ratios.length, range: [Math.min(...ratios), Math.max(...ratios)] };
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

const meshesOf = (object) => { const found = []; object.traverse((o) => { if (o.isMesh) found.push(o); }); return found; };

/** Parts that are not drawn although the camera points at them and another part of the same thing is drawn. */
function missingParts(wholes, view) {
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(view.camera.projectionMatrix, view.camera.matrixWorldInverse));
  const faults = [], middle = new THREE.Vector3();
  let whole = 0;
  for (const { name, parts } of wholes) {
    const drawn = parts.filter(({ levels }) => levels.some((level) => level.visible && meshesOf(level).some((mesh) => isDrawn(mesh) && trianglesOf(mesh) > 0)));
    if (!drawn.length) continue;
    whole++;
    for (const part of parts) if (!drawn.includes(part) && frustum.containsPoint(part.box.getCenter(middle))) faults.push(`${name}: ${drawn.map((other) => other.name).slice(0, 2).join(' and ')} without ${part.name}`);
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
      view.look([middle.x + Math.cos(way) * distance, middle.y + 1.5 + distance * 0.3, middle.z + Math.sin(way) * distance], middle.toArray(), 60);
      // From within the House its walls cover the Azarah.
      if (!view.set.exteriorVisible) continue;
      const found = missingParts(wholes, view);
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

/** For `npm test` and the guard: the reliefs and the gates of Bayis Shlishi. `third` holds `architecture` and all else of that era. */
export async function checkForeground(load, { architecture, third }) {
  const [visibility, { AMAH, GATES }, { buildArea, buildGateEilim }, { stepEilim }, { STEP_EILIM }] = await Promise.all(
    ['engine/visibility', 'data/dimensions', 'builders/templeArchitecture', 'builders/shittahVisuals', 'specs/shittos'].map((file) => load(`/src/${file}.ts`)));

  const sculpted = await sculptedPalm(AMAH);
  const reliefs = reliefFaults(architecture, [third], sculpted);
  assert.ok(reliefs.palms > 100 && reliefs.reliefs > reliefs.palms, `only ${reliefs.palms} palms of ${reliefs.reliefs} reliefs were found`);
  assert.equal(reliefs.faults.length, 0, some(reliefs.faults));
  const spikes = reliefFaults(architecture, [third], sculpted, pinched).faults;
  // Pillars that stand only in one reading, by the Ramchal and by the Malbim. The model above is without them.
  const eilim = [
    buildArea(architecture, 'gate_eilim_60', 'ramchal_gate_eilim', buildGateEilim, true),
    buildArea(architecture, 'malbim_step_eilim', 'ulam_steps', (kit) => stepEilim(kit, [...STEP_EILIM.always, ...STEP_EILIM.innerEast], () => 'ulam_steps'), true),
  ];
  let onPillars = 0;
  for (const area of eilim) {
    area.updateMatrixWorld(true);
    const { faults, palms } = reliefFaults(area, [area], sculpted);
    assert.ok(palms > 30, `only ${palms} palms on ${area.name}`);
    assert.equal(faults.length, 0, some(faults));
    onPillars += palms;
    spikes.push(...reliefFaults(area, [area], sculpted, pinched).faults);
    area.traverse((o) => o.geometry?.dispose());
  }
  for (const gate of ['inner gates', 'outer-east gate', 'outer-north gate', 'outer-south gate', 'gate_eilim_60', 'malbim_step_eilim']) {
    assert.ok(spikes.some((fault) => fault.startsWith(gate) && /its width is 0\.5/.test(fault)), `negative control: the thin palms of the ${gate} were not found`);
  }

  const masonry = masonryOf(architecture, { AMAH, GATES }), few = { aheads: [5, 12, 24, -4], asides: [3.5], fovs: [60] };
  const views = [];
  for (const tier of ['ultra_low', 'low']) for (const old of [false, true]) {
    const view = phoneView(visibility, architecture, tier, { tune: old ? forgetDistance : undefined });
    try {
      const { all, faults, near } = tornGates(masonry, view, { AMAH, GATES }, few);
      if (!old) {
        assert.ok(near > 50, `${tier}: only ${near} batches of stone came near`);
        assert.equal(all.length, 0, some(all));
        views.push(near);
      } else for (const [gate, found] of faults) assert.ok(found.length, `negative control: ${tier}: the torn stone of ${gate} was not found`);
    } finally { view.close(); }
  }
  return `${reliefs.palms} palms and ${onPillars} more on the pillars of two readings within their fields, ${reliefs.reliefs} reliefs in proportion (${reliefs.range.map((n) => n.toFixed(2)).join(' to ')}), ${views.join(' and ')} batches of stone whole before the six gates on ultra_low and low, both old faults found`;
}

/** For `npm test` and the guard: the fires, the vessels and the proportions of the reliefs in the era in view. */
export async function checkWholes(load, { world, era, root, eras }) {
  const visibility = await load('/src/engine/visibility.ts'), notes = [], lost = new Set();
  // The earlier eras borrow the doors of the Ulam, in their own size.
  const reliefs = reliefFaults(root, [root], null);
  assert.equal(reliefs.faults.length, 0, `${era}: ${some(reliefs.faults)}`);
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
    } finally { view.close(); }
  }
  return `${era}: ${wholes.length} things of ${wholes.reduce((n, { parts }) => n + parts.length, 0)} parts, whole in ${notes.join(' and ')} looks, and ${reliefs.reliefs} reliefs in proportion. Put back and found: ${[...lost].map((fault) => fault.replace('$', '')).join(', ')}`;
}
