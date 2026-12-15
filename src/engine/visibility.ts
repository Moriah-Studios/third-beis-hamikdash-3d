/**
 * What to draw, and at which level of detail.
 *
 * three culls by the camera frustum alone, with loose spheres. Inside the House
 * that still draws the courts behind the walls, and the shadow pass draws every
 * caster on the mount. This set adds three exact tests, none of which changes
 * the picture:
 *
 *  1. Portals. From one room, the next is visible only through its doorway.
 *  2. Shadow casters. A caster counts only when its shadow can fall on
 *     something in view: its box is swept along the light and tested.
 *  3. Detail. Coarser copies of an ornament replace it once the difference
 *     is smaller than one pixel of the frame.
 *
 * The result depends only on the camera, the light and the frame size.
 */
import * as THREE from 'three';
import { HEICHAL, KODESH_HAKODASHIM, PARTITION, ULAM, amah } from '../data/dimensions';
import type { Bounds } from '../data/dimensions';

// ---------------------------------------------------------------------------
// Geometry tools
// ---------------------------------------------------------------------------

const ATTRIBUTES = ['position', 'normal', 'uv'] as const;

/** Share equal corners. Vertex work in the renderer and the size of exports fall by half or more. */
export function indexGeometry(source: THREE.BufferGeometry): THREE.BufferGeometry {
  if (source.index) return source;
  const position = source.getAttribute('position').array as Float32Array;
  const normal = source.getAttribute('normal').array as Float32Array;
  const uv = source.getAttribute('uv').array as Float32Array;
  const n = position.length / 3;
  const mask = (1 << Math.ceil(Math.log2(Math.max(4, n * 2)))) - 1;
  const table = new Int32Array(mask + 1).fill(-1);
  const index = new Uint32Array(n);
  const first = new Uint32Array(n);
  const q = new Int32Array(8);
  let unique = 0;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      q[k] = Math.round(position[i * 3 + k]! * 2e4);
      q[3 + k] = Math.round(normal[i * 3 + k]! * 1e3);
    }
    q[6] = Math.round(uv[i * 2]! * 1e5);
    q[7] = Math.round(uv[i * 2 + 1]! * 1e5);
    let h = 0x811c9dc5;
    for (let k = 0; k < 8; k++) {
      h = Math.imul(h ^ q[k]!, 0x01000193);
      h ^= h >>> 15;
    }
    let slot = h & mask;
    let found = -1;
    for (let at = table[slot]!; at !== -1; slot = (slot + 1) & mask, at = table[slot]!) {
      const j = first[at]!;
      if (Math.round(position[j * 3]! * 2e4) === q[0] && Math.round(position[j * 3 + 1]! * 2e4) === q[1]
        && Math.round(position[j * 3 + 2]! * 2e4) === q[2] && Math.round(normal[j * 3]! * 1e3) === q[3]
        && Math.round(normal[j * 3 + 1]! * 1e3) === q[4] && Math.round(normal[j * 3 + 2]! * 1e3) === q[5]
        && Math.round(uv[j * 2]! * 1e5) === q[6] && Math.round(uv[j * 2 + 1]! * 1e5) === q[7]) {
        found = at;
        break;
      }
    }
    if (found < 0) {
      found = unique++;
      first[found] = i;
      table[slot] = found;
    }
    index[i] = found;
  }
  const g = new THREE.BufferGeometry();
  for (const key of ATTRIBUTES) {
    const { array, itemSize } = source.getAttribute(key);
    const out = new Float32Array(unique * itemSize);
    for (let i = 0; i < unique; i++) {
      for (let k = 0; k < itemSize; k++) out[i * itemSize + k] = array[first[i]! * itemSize + k]!;
    }
    g.setAttribute(key, new THREE.BufferAttribute(out, itemSize));
  }
  g.setIndex(new THREE.BufferAttribute(unique < 65536 ? new Uint16Array(index) : index, 1));
  return g;
}

/**
 * Coarser copy of closed ornament geometry: corners within one `cell` merge.
 * Only for parts seen from so far that a cell covers less than a pixel.
 */
export function simplifyGeometry(source: THREE.BufferGeometry, cell: number): THREE.BufferGeometry {
  const position = source.getAttribute('position');
  const normal = source.getAttribute('normal');
  const keys = Object.keys(source.attributes).filter((k) => k !== 'position' && k !== 'normal');
  const places = new Map<string, number>();
  const corners = new Map<number, number>();
  const sum: number[] = [];
  const placeOf: number[] = [];
  const direction: number[] = [];
  const from: number[] = [];
  const n = position.count;
  const corner = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const key = `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
    let place = places.get(key);
    if (place === undefined) {
      place = places.size;
      places.set(key, place);
      sum.push(0, 0, 0, 0);
    }
    sum[place * 4]! += x; sum[place * 4 + 1]! += y; sum[place * 4 + 2]! += z; sum[place * 4 + 3]! += 1;
    const [a, b, c] = [normal.getX(i), normal.getY(i), normal.getZ(i)];
    // One corner per direction of the normal, so that the faces of a box stay flat
    // and both sides of a thin leaf keep their own light. The triangle count is the same.
    const id = place * 125 + (Math.round(a * 1.5) + 2) * 25 + (Math.round(b * 1.5) + 2) * 5 + Math.round(c * 1.5) + 2;
    let at = corners.get(id);
    if (at === undefined) {
      at = corners.size;
      corners.set(id, at);
      placeOf.push(place);
      direction.push(0, 0, 0);
      from.push(i);
    }
    direction[at * 3]! += a; direction[at * 3 + 1]! += b; direction[at * 3 + 2]! += c;
    corner[i] = at;
  }
  const index: number[] = [];
  const seen = new Set<string>();
  const total = source.index?.count ?? n;
  for (let i = 0; i < total; i += 3) {
    const tri = [0, 1, 2].map((k) => corner[source.index ? source.index.getX(i + k) : i + k]!);
    const [a, b, c] = tri.map((t) => placeOf[t]!) as [number, number, number];
    if (a === b || b === c || a === c) continue;
    const low = Math.min(a, b, c);
    const turned = low === a ? `${a},${b},${c}` : low === b ? `${b},${c},${a}` : `${c},${a},${b}`;
    if (seen.has(turned)) continue;
    seen.add(turned);
    index.push(...tri);
  }
  const g = new THREE.BufferGeometry();
  const count = placeOf.length;
  const p = new Float32Array(count * 3);
  const d = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const at = placeOf[i]! * 4;
    const l = Math.hypot(direction[i * 3]!, direction[i * 3 + 1]!, direction[i * 3 + 2]!) || 1;
    for (let k = 0; k < 3; k++) {
      p[i * 3 + k] = sum[at + k]! / sum[at + 3]!;
      d[i * 3 + k] = direction[i * 3 + k]! / l;
    }
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(d, 3));
  for (const key of keys) {
    const { itemSize, array } = source.getAttribute(key);
    const out = new Float32Array(count * itemSize);
    for (let i = 0; i < count; i++) for (let k = 0; k < itemSize; k++) out[i * itemSize + k] = array[from[i]! * itemSize + k]!;
    g.setAttribute(key, new THREE.BufferAttribute(out, itemSize));
  }
  for (const [key, targets] of Object.entries(source.morphAttributes)) {
    g.morphAttributes[key as 'position'] = targets!.map((target) => {
      const out = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        out[i * 3] = target.getX(from[i]!);
        out[i * 3 + 1] = target.getY(from[i]!);
        out[i * 3 + 2] = target.getZ(from[i]!);
      }
      return new THREE.BufferAttribute(out, 3);
    });
  }
  g.morphTargetsRelative = source.morphTargetsRelative;
  g.setIndex(index);
  return g;
}

// ---------------------------------------------------------------------------
// Marks that builders leave for the set
// ---------------------------------------------------------------------------

interface Marks {
  /** On a group whose children are versions of one thing: the error of each, in metres. The first is 0. */
  detailErrors?: readonly number[];
  /** On a moving figure: a box in world metres that holds it in every pose. */
  worldBounds?: THREE.Box3;
  /** Width of the thinnest part that casts a shadow, in metres. Below a pixel it is left out. */
  shadowWidth?: number;
}

const marksOf = (object: THREE.Object3D): Marks => object.userData as Marks;

/** Join versions of one object. `errors[i]` is how far version i strays from the first, in metres. */
export function detailLevels(versions: readonly THREE.Object3D[], errors: readonly number[]): THREE.Group {
  const group = new THREE.Group();
  group.name = versions[0]!.name;
  group.add(...versions);
  marksOf(group).detailErrors = errors;
  return group;
}

/** Hide coarse copies, for exports. Returns a function that shows them again. */
export function onlyFullDetail(root: THREE.Object3D): () => void {
  const hidden: THREE.Object3D[] = [];
  root.traverse((object) => {
    if (!marksOf(object).detailErrors) return;
    for (const copy of object.children.slice(1)) if (copy.visible) hidden.push(copy);
  });
  for (const copy of hidden) copy.visible = false;
  return () => { for (const copy of hidden) copy.visible = true; };
}

// ---------------------------------------------------------------------------
// Rooms and portals, in metres
// ---------------------------------------------------------------------------

const toBox = ({ x, y, z }: Bounds, [px, py, pz]: readonly [number, number, number] = [0, 0, 0]): THREE.Box3 => new THREE.Box3(
  new THREE.Vector3(amah(x[0] - px), amah(y[0] - py), amah(z[0] - pz)),
  new THREE.Vector3(amah(x[1] + px), amah(y[1] + py), amah(z[1] + pz)));

/** From the east inwards. `PORTALS[i]` joins `ROOMS[i]` to `ROOMS[i + 1]`. */
const PORTALS = [ULAM.opening, HEICHAL.doorway, PARTITION.opening].map((b) => toBox(b));
const EVERYWHERE = new THREE.Box3(new THREE.Vector3().setScalar(-1e5), new THREE.Vector3().setScalar(1e5));
/** Rooms reach into their walls, so that linings, reveals and window splays belong to them. */
const WALLS = [1.4, 1.4, 4.4] as const;
const ROOMS = [EVERYWHERE, ULAM.interior, HEICHAL.interior, KODESH_HAKODASHIM.interior].map((b) => (b instanceof THREE.Box3 ? b : toBox(b, WALLS)));
/** Seen from a room, the open air starts behind the front of the House. */
const OUTDOORS = new THREE.Box3(new THREE.Vector3(amah(-56), -1e5, -1e5), new THREE.Vector3(1e5, 1e5, 1e5));
/** Anything wholly within this box can be seen from outside only through an opening. */
const INSIDE = new THREE.Box3(new THREE.Vector3(amah(-139.9), amah(8), amah(-10.7)), new THREE.Vector3(amah(-54.9), amah(49.8), amah(10.7)));
const WINDOW_X = [Math.min(...HEICHAL.windows.map((w) => w.x[0])) - 1.2, Math.max(...HEICHAL.windows.map((w) => w.x[1])) + 1.2] as const;
const WINDOW_Y = [HEICHAL.windows[0]!.y[0] - 1, HEICHAL.windows[0]!.y[1] + 1] as const;
/** Lowest ground that the shadow map covers. */
const SHADOW_FLOOR = amah(-4);

interface View {
  readonly box: THREE.Box3;
  readonly planes: readonly THREE.Plane[];
  /** True for the open air seen from the open air: everything but the rooms. */
  readonly open: boolean;
}

const corner = new THREE.Vector3();
/** Planes through the eye and the edges of a rectangle across `axis`. */
function through(eye: THREE.Vector3, rect: THREE.Box3, axis: 'x' | 'z', at: number): THREE.Plane[] {
  const u = axis === 'x' ? 'z' : 'x';
  const point = (a: number, b: number): THREE.Vector3 => {
    const p = new THREE.Vector3();
    p[axis] = at;
    p[u] = a;
    p.y = b;
    return p;
  };
  const { min, max } = rect;
  const ring = [point(min[u], min.y), point(max[u], min.y), point(max[u], max.y), point(min[u], max.y)];
  const middle = point((min[u] + max[u]) / 2, (min.y + max.y) / 2);
  return ring.map((p, i) => {
    const plane = new THREE.Plane().setFromCoplanarPoints(eye, p, ring[(i + 1) % 4]!);
    return plane.distanceToPoint(middle) < 0 ? plane.negate() : plane;
  });
}

/** Largest signed distance from the plane to any point of the box. */
function reach({ normal, constant }: THREE.Plane, { min, max }: THREE.Box3): number {
  corner.set(normal.x > 0 ? max.x : min.x, normal.y > 0 ? max.y : min.y, normal.z > 0 ? max.z : min.z);
  return normal.dot(corner) + constant;
}

const sees = (view: View, box: THREE.Box3): boolean =>
  view.box.intersectsBox(box) && view.planes.every((plane) => reach(plane, box) >= 0);

/** Whether the box, moved anywhere along `sweep`, meets the view. */
function shades(view: View, box: THREE.Box3, sweep: THREE.Vector3): boolean {
  let from = 0;
  let to = 1;
  for (const axis of ['x', 'y', 'z'] as const) {
    const d = sweep[axis];
    const low = view.box.min[axis] - box.max[axis];
    const high = view.box.max[axis] - box.min[axis];
    if (Math.abs(d) < 1e-9) {
      if (low > 0 || high < 0) return false;
      continue;
    }
    from = Math.max(from, Math.min(low / d, high / d));
    to = Math.min(to, Math.max(low / d, high / d));
    if (from > to) return false;
  }
  return view.planes.every((plane) => {
    const near = reach(plane, box);
    const along = plane.normal.dot(sweep);
    return Math.max(near + along * from, near + along * to) >= 0;
  });
}

// ---------------------------------------------------------------------------
// The set
// ---------------------------------------------------------------------------

interface Item {
  /** Meshes by detail level. Only one level is drawn. */
  readonly levels: readonly (readonly THREE.Object3D[])[];
  readonly errors: readonly number[];
  readonly box: THREE.Box3;
  readonly inside: boolean;
  readonly shadowWidth: number;
}

const ON = 1;
const OFF = 0;

export class VisibilitySet {
  private readonly items: Item[] = [];
  private readonly plan: { item: Item; level: number }[] = [];
  /** What the camera sees, to switch back to after the shadow pass. */
  private readonly shown: { item: Item; level: number }[] = [];
  private readonly frustum = new THREE.Frustum();
  private readonly matrix = new THREE.Matrix4();
  /** Set to false to draw everything that three itself would draw. */
  enabled = true;

  constructor(private readonly scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    // three lists the visible meshes first and draws the shadow map after that.
    // Between the two, switch the layers over to the set of casters. three tests
    // the layers once more when it draws the frame, so switch them back after.
    const shadowMap = renderer.shadowMap as THREE.WebGLShadowMap;
    const draw = shadowMap.render;
    shadowMap.render = (lights, target, camera) => {
      const own = this.enabled && target === this.scene;
      if (own) this.show(this.plan);
      // `render` reads the shadow type from `this`.
      draw.call(shadowMap, lights, target, camera);
      if (own) this.show(this.shown);
    };
  }

  /** Take in everything below `root`. Static parts must already stand in their final place. */
  add(root: THREE.Object3D): void {
    root.updateMatrixWorld(true);
    const collect = (object: THREE.Object3D): void => {
      const { detailErrors, worldBounds } = marksOf(object);
      if (worldBounds) {
        const meshes: THREE.Object3D[] = [];
        object.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o); });
        this.put([meshes], [0], worldBounds, 0);
      } else if (detailErrors) {
        const box = new THREE.Box3();
        for (const version of object.children) box.union(boundsOf(version as THREE.Mesh));
        this.put(object.children.map((version) => [version]), detailErrors, box, marksOf(object.children[0]!).shadowWidth ?? Infinity);
      } else {
        if ((object as THREE.Mesh).isMesh) this.put([[object]], [0], boundsOf(object as THREE.Mesh), marksOf(object).shadowWidth ?? Infinity);
        for (const child of object.children) collect(child);
      }
    };
    collect(root);
  }

  private put(levels: Item['levels'], errors: readonly number[], box: THREE.Box3, shadowWidth: number): void {
    this.items.push({ levels, errors, box, inside: INSIDE.containsBox(box), shadowWidth: shadowWidth || Infinity });
  }

  /** The parts of the world in sight, each with the planes that bound it. */
  private views(eye: THREE.Vector3): View[] {
    const frame = this.frustum.planes;
    const { min, max } = ROOMS[1]!;
    const indoors = eye.x < (PORTALS[0]!.min.x + PORTALS[0]!.max.x) / 2 && eye.x > ROOMS[3]!.min.x
      && eye.y > min.y && eye.y < max.y && Math.abs(eye.z) < amah(10.3);
    let room = 0;
    if (indoors) {
      room = 1;
      while (room < 3 && eye.x < (PORTALS[room]!.min.x + PORTALS[room]!.max.x) / 2) room++;
    }
    const list: View[] = [{ box: ROOMS[room]!, planes: frame, open: room === 0 }];
    const follow = (step: 1 | -1): void => {
      let planes: readonly THREE.Plane[] = frame;
      for (let next = room + step; next >= 0 && next < ROOMS.length; next += step) {
        const portal = PORTALS[step > 0 ? next - 1 : next]!;
        // Rooms lie to the west, so looking in from the east must come from the east.
        if (step > 0 && eye.x < portal.min.x) return;
        const clear = amah(0.4);
        const extra: THREE.Plane[] = [];
        for (const face of [portal.min.x, portal.max.x]) {
          if ((step > 0 ? eye.x - face : face - eye.x) > clear) extra.push(...through(eye, portal, 'x', face));
        }
        planes = [...planes, ...extra];
        if (!planes.every((plane) => reach(plane, portal) >= 0)) return;
        list.push({ box: next === 0 ? OUTDOORS : ROOMS[next]!, planes, open: false });
      }
    };
    follow(1);
    follow(-1);
    // The high windows of the Heichal, for a camera above the courts.
    if (room === 0 && Math.abs(eye.z) > amah(14.5)) {
      const side = Math.sign(eye.z);
      const rect = new THREE.Box3(new THREE.Vector3(amah(WINDOW_X[0]), amah(WINDOW_Y[0]), 0), new THREE.Vector3(amah(WINDOW_X[1]), amah(WINDOW_Y[1]), 0));
      list.push({ box: ROOMS[2]!, planes: [...frame, ...[10, 14].flatMap((z) => through(eye, rect, 'z', side * amah(z)))], open: false });
    }
    return list;
  }

  /** Choose what to draw. Call it right before the frame. `height` is the frame height in pixels. */
  update(camera: THREE.PerspectiveCamera, sun: THREE.Vector3, shadowTexel: number, height: number): void {
    this.plan.length = 0;
    this.shown.length = 0;
    if (!this.enabled) {
      for (const { levels } of this.items) levels.forEach((level, i) => { for (const o of level) o.layers.mask = i ? OFF : ON; });
      return;
    }
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const views = this.views(eye);
    const pixel = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / height;
    const sweep = new THREE.Vector3();
    for (const item of this.items) {
      const distance = item.box.distanceToPoint(eye);
      const blur = distance * pixel;
      let level = 0;
      while (level + 1 < item.errors.length && item.errors[level + 1]! <= blur) level++;
      const seen = views.some((view) => !(view.open && item.inside) && sees(view, item.box));
      item.levels.forEach((meshes, i) => {
        const mask = seen && i === level ? ON : OFF;
        for (const mesh of meshes) mesh.layers.mask = mask;
      });
      if (seen) this.shown.push({ item, level });
      if (item.shadowWidth < blur) continue;
      const drop = Math.max(0, item.box.max.y - SHADOW_FLOOR) / Math.max(0.05, sun.y);
      sweep.copy(sun).multiplyScalar(-drop);
      if (!views.some((view) => shades(view, item.box, sweep))) continue;
      // The shadow map cannot hold more detail than its own texels.
      while (level + 1 < item.errors.length && item.errors[level + 1]! <= shadowTexel) level++;
      this.plan.push({ item, level });
    }
  }

  /** Draw these and nothing else of the set. */
  private show(list: readonly { item: Item; level: number }[]): void {
    for (const { levels } of this.items) for (const level of levels) for (const mesh of level) mesh.layers.mask = OFF;
    for (const { item, level } of list) for (const mesh of item.levels[level]!) mesh.layers.mask = ON;
  }
}

/** World box of a static mesh. Billboards are drawn by their shader, so their sphere is the measure. */
function boundsOf(mesh: THREE.Mesh): THREE.Box3 {
  const { geometry } = mesh;
  const instanced = mesh as THREE.InstancedMesh;
  if (instanced.isInstancedMesh) {
    instanced.computeBoundingBox();
    return instanced.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
  }
  if ((mesh.material as THREE.ShaderMaterial).isShaderMaterial && geometry.boundingSphere) {
    return geometry.boundingSphere.clone().applyMatrix4(mesh.matrixWorld).getBoundingBox(new THREE.Box3());
  }
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  return geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
}
