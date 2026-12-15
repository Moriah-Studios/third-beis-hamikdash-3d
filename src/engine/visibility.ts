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
 *
 * The shadow map is kept while it still holds every caster that the view needs.
 *
 * What is in the frame depends only on the camera, the light and the frame size.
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

  /** A plain stand-in that is drawn into the shadow map and nowhere else. */
  shadowOnly?: boolean;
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

/** Let a mesh cast a shadow for others and stay out of sight itself. */
export function markShadowOnly(mesh: THREE.Mesh): void {
  marksOf(mesh).shadowOnly = true;
}

/** A non-casting landscape batch still has a world box and a detail decision per patch. */
interface Patch {
  box: THREE.Box3;
  spheres: readonly THREE.Sphere[];
}

interface PatchBatch {
  patches: readonly Patch[];
  errors: readonly number[];
  levels: Int8Array;
  compact(levels: Int8Array): void;
}
const batches = new WeakMap<THREE.Object3D, PatchBatch>();

export function registerPatches(root: THREE.Object3D, patches: readonly Patch[], errors: readonly number[], compact: PatchBatch['compact']): void {
  batches.set(root, { patches, errors, levels: new Int8Array(patches.length).fill(-2), compact });
}

/** Hide coarse copies, for exports. Returns a function that shows them again. */
export function onlyFullDetail(root: THREE.Object3D): () => void {
  const hidden: THREE.Object3D[] = [];
  const shown: THREE.Object3D[] = [];
  root.traverse((object) => {
    if (marksOf(object).shadowOnly && object.visible) hidden.push(object);
    if (object instanceof THREE.LOD) {
      for (const [index, { object: level }] of object.levels.entries()) {
        if (index === 0 && !level.visible) shown.push(level);
        if (index > 0 && level.visible) hidden.push(level);
      }
    }
    if (!marksOf(object).detailErrors) return;
    for (const copy of object.children.slice(1)) if (copy.visible) hidden.push(copy);
  });
  for (const copy of hidden) copy.visible = false;
  for (const copy of shown) copy.visible = true;
  return () => {
    for (const copy of hidden) copy.visible = true;
    for (const copy of shown) copy.visible = false;
  };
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

/** Light and sight reach a little past the edge of an opening. */
const OPENING_SLACK = amah(0.6);

/** One part of the world in sight. It is bounded by the frustum and by some planes of the pool. */
interface View {
  box: THREE.Box3;
  /** Its number in ROOMS. */
  room: number;
  from: number;
  to: number;
  /** True for the open air seen from the open air: everything but the rooms. */
  open: boolean;
}

const corner = new THREE.Vector3();

/** Largest signed distance from the plane to any point of the box. */
function reach({ normal, constant }: THREE.Plane, { min, max }: THREE.Box3): number {
  corner.set(normal.x > 0 ? max.x : min.x, normal.y > 0 ? max.y : min.y, normal.z > 0 ? max.z : min.z);
  return normal.dot(corner) + constant;
}

// ---------------------------------------------------------------------------
// The set
// ---------------------------------------------------------------------------

interface Item {
  /** Meshes by detail level. Only one level is drawn. */
  levels: readonly (readonly THREE.Object3D[])[];
  /** Stand-ins that are drawn into the shadow map alone. */
  casters: readonly THREE.Object3D[];
  readonly errors: readonly number[];
  readonly box: THREE.Box3;
  readonly shadowWidth: number;
  /** It moves within its box, and the box itself may be put elsewhere. */
  readonly moving: boolean;
  /** The object whose visibility stands for the item. */
  readonly anchor: THREE.Object3D;
  inside: boolean;
  /** One bit for each of ROOMS that it enters. The box of a long wall can span a room that the wall itself never enters. */
  readonly rooms: number;
  /** Detail levels, or NONE: in the frame, needed in the shadow map, chosen for the next map, and in the last map. */
  seen: number;
  needed: number;
  planned: number;
  drawn: number;
  /** Where a moving item stood in the last map. */
  readonly drawnAt: THREE.Vector3;
  /** Which of its parts were switched on in the last map. */
  drawnParts: number;
}

const ON = 1;
const OFF = 0;
const NONE = -1;

/** A live view redraws the shadows of people who are this near, in metres, on every fourth frame. */
const NEAR_SHADOW = 25;
const SHADOW_INTERVAL = 4;
/** A live view draws casters up to this far outside of what it needs, so that the map lasts while the camera moves. */
const SHADOW_MARGIN = 12;

export class VisibilitySet {
  private readonly items: Item[] = [];
  private readonly patches: PatchBatch[] = [];
  private readonly figures = new WeakMap<THREE.Object3D, Item>();
  private readonly roots = new Set<THREE.Object3D>();
  private readonly frustum = new THREE.Frustum();
  private readonly matrix = new THREE.Matrix4();
  private readonly eye = new THREE.Vector3();
  private readonly sweep = new THREE.Vector3();
  private readonly views: View[] = [];
  private viewCount = 0;
  private readonly planes: THREE.Plane[] = [];
  private planeCount = 0;
  private readonly ring = [0, 1, 2, 3].map(() => new THREE.Vector3());
  private readonly middle = new THREE.Vector3();
  private readonly opening = new THREE.Box3();
  /** Frames since the shadow map was last drawn. */
  private age = 0;
  private stale = true;
  private others = 0;
  /** Moving figures outside of the set, such as the people of an earlier Temple. */
  private readonly strangers: THREE.Object3D[] = [];
  /** Set to false to draw everything that three itself would draw. */
  enabled = true;
  /**
   * True when every frame must be the same however it was reached, as in frame capture. The shadow
   * map is then redrawn in each frame with a moving caster. It may still be kept for a view without one.
   */
  exact = false;

  constructor(private readonly scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    // three lists the visible meshes first and draws the shadow map after that.
    // Between the two, switch the layers over to the set of casters. three tests
    // the layers once more when it draws the frame, so switch them back after.
    const shadowMap = renderer.shadowMap as THREE.WebGLShadowMap;
    const draw = shadowMap.render;
    shadowMap.render = (lights, target, camera) => {
      // The last map still holds. Leave the layers alone.
      if (!shadowMap.autoUpdate && !shadowMap.needsUpdate) return;
      const own = this.enabled && target === this.scene;
      if (own) this.showCasters();
      // `render` reads the shadow type from `this`.
      draw.call(shadowMap, lights, target, camera);
      if (own) this.showSeen();
    };
  }

  /** Take in everything below `root`. Static parts must already stand in their final place. */
  add(root: THREE.Object3D): void {
    root.updateMatrixWorld(true);
    this.roots.add(root);
    this.stale = true;
    const collect = (object: THREE.Object3D): void => {
      const { detailErrors, worldBounds } = marksOf(object);
      const batch = batches.get(object);
      if (batch) {
        this.patches.push(batch);
      } else if (worldBounds) {
        this.put(object, [[]], [0], worldBounds, 0, true);
        this.figures.set(object, this.items[this.items.length - 1]!);
        this.refreshObject(object);
      } else if (detailErrors) {
        const box = new THREE.Box3();
        for (const version of object.children) box.union(boundsOf(version as THREE.Mesh));
        this.put(object, object.children.map((version) => [version]), detailErrors, box, marksOf(object.children[0]!).shadowWidth ?? Infinity);
      } else {
        if ((object as THREE.Mesh).isMesh) this.put(object, [[object]], [0], boundsOf(object as THREE.Mesh), marksOf(object).shadowWidth ?? Infinity);
        for (const child of object.children) collect(child);
      }
    };
    collect(root);
  }

  /** Re-index just this moving figure after a LOD slot changes. Its world box stays live. */
  refreshObject(figure: THREE.Object3D): void {
    const item = this.figures.get(figure);
    if (!item) return;
    const meshes: THREE.Object3D[] = [];
    const casters: THREE.Object3D[] = [];
    figure.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (marksOf(o).shadowOnly ? casters : meshes).push(o);
    });
    item.levels = [meshes];
    item.casters = casters;
    mask(meshes, item.seen === NONE ? OFF : ON);
    mask(casters, OFF);
    this.invalidateShadows();
  }

  /** Draw the shadow map again in the next frame. Call it when the light, the covered region or the map has changed. */
  invalidateShadows(): void { this.stale = true; }

  private put(anchor: THREE.Object3D, levels: Item['levels'], errors: readonly number[], box: THREE.Box3, shadowWidth: number, moving = false): void {
    const alone = (o: THREE.Object3D): boolean => marksOf(o).shadowOnly === true;
    this.items.push({
      levels: levels.map((list) => list.filter((o) => !alone(o))), casters: levels.flat().filter(alone), errors, box,
      inside: INSIDE.containsBox(box), rooms: moving ? ALL_ROOMS : roomsOf(levels, box), shadowWidth: shadowWidth || Infinity, moving, anchor,
      seen: NONE, needed: NONE, planned: NONE, drawn: NONE, drawnAt: new THREE.Vector3(), drawnParts: 0,
    });
  }

  // --- Rooms and openings ---------------------------------------------------

  private plane(): THREE.Plane {
    const { planes } = this;
    if (planes.length === this.planeCount) planes.push(new THREE.Plane());
    return planes[this.planeCount++]!;
  }

  private view(box: THREE.Box3, room: number, from: number, open: boolean): void {
    const { views } = this;
    if (views.length === this.viewCount) views.push({ box, room, from: 0, to: 0, open });
    const view = views[this.viewCount++]!;
    view.box = box;
    view.room = room;
    view.from = from;
    view.to = this.planeCount;
    view.open = open;
  }

  /** Add the planes through the eye and the edges of a rectangle across `axis`. */
  private through({ min, max }: THREE.Box3, axis: 'x' | 'z', at: number): void {
    const { eye, ring, middle } = this;
    const u = axis === 'x' ? 'z' : 'x';
    for (let i = 0; i < 4; i++) {
      const p = ring[i]!;
      p[axis] = at;
      p[u] = i === 0 || i === 3 ? min[u] : max[u];
      p.y = i < 2 ? min.y : max.y;
    }
    middle[axis] = at;
    middle[u] = (min[u] + max[u]) / 2;
    middle.y = (min.y + max.y) / 2;
    for (let i = 0; i < 4; i++) {
      const plane = this.plane().setFromCoplanarPoints(eye, ring[i]!, ring[(i + 1) % 4]!);
      if (plane.distanceToPoint(middle) < 0) plane.negate();
    }
  }

  /** Follow the doorways from `room` towards the west (1) or the east (-1). */
  private follow(room: number, step: 1 | -1): void {
    const { eye } = this;
    const from = this.planeCount;
    for (let next = room + step; next >= 0 && next < ROOMS.length; next += step) {
      const portal = PORTALS[step > 0 ? next - 1 : next]!;
      // Rooms lie to the west, so looking in from the east must come from the east.
      if (step > 0 && eye.x < portal.min.x) return;
      const clear = amah(0.4);
      if ((step > 0 ? eye.x - portal.min.x : portal.min.x - eye.x) > clear) this.through(portal, 'x', portal.min.x);
      if ((step > 0 ? eye.x - portal.max.x : portal.max.x - eye.x) > clear) this.through(portal, 'x', portal.max.x);
      if (!this.within(portal, from, this.planeCount, 0)) return;
      this.view(next === 0 ? OUTDOORS : ROOMS[next]!, next, from, false);
    }
  }

  /** The parts of the world in sight, each with the planes that bound it. */
  private look(): void {
    const { eye } = this;
    this.viewCount = this.planeCount = 0;
    const { min, max } = ROOMS[1]!;
    const indoors = eye.x < (PORTALS[0]!.min.x + PORTALS[0]!.max.x) / 2 && eye.x > ROOMS[3]!.min.x
      && eye.y > min.y && eye.y < max.y && Math.abs(eye.z) < amah(10.3);
    let room = 0;
    if (indoors) {
      room = 1;
      while (room < 3 && eye.x < (PORTALS[room]!.min.x + PORTALS[room]!.max.x) / 2) room++;
    }
    this.view(ROOMS[room]!, room, 0, room === 0);
    this.follow(room, 1);
    this.follow(room, -1);
    // The high windows of the Heichal, for a camera above the courts.
    if (room === 0 && Math.abs(eye.z) > amah(14.5)) {
      const side = Math.sign(eye.z);
      const from = this.planeCount;
      this.opening.min.set(amah(WINDOW_X[0]), amah(WINDOW_Y[0]), 0);
      this.opening.max.set(amah(WINDOW_X[1]), amah(WINDOW_Y[1]), 0);
      this.through(this.opening, 'z', side * amah(10));
      this.through(this.opening, 'z', side * amah(14));
      this.view(ROOMS[2]!, 2, from, false);
    }
  }

  /** Whether the box reaches inside of the frustum and of a run of planes. */
  private within(box: THREE.Box3, from: number, to: number, margin: number): boolean {
    for (const plane of this.frustum.planes) if (reach(plane, box) < -margin) return false;
    for (let i = from; i < to; i++) if (reach(this.planes[i]!, box) < -margin) return false;
    return true;
  }

  private seesBox(box: THREE.Box3, inside: boolean, rooms: number): boolean {
    for (let i = 0; i < this.viewCount; i++) {
      const view = this.views[i]!;
      if (view.open && inside) continue;
      if (!(rooms & (1 << view.room))) continue;
      if (view.box.intersectsBox(box) && this.within(box, view.from, view.to, 0)) return true;
    }
    return false;
  }

  /** Whether the shadow of the box, which runs along `sweep`, falls within `margin` of anything in sight. */
  private shades(box: THREE.Box3, margin: number): boolean {
    for (let i = 0; i < this.viewCount; i++) if (this.shadesView(this.views[i]!, box, margin)) return true;
    return false;
  }

  private shadesView(view: View, box: THREE.Box3, margin: number): boolean {
    const { sweep } = this;
    let from = 0;
    let to = 1;
    for (let k = 0; k < 3; k++) {
      const axis = k === 0 ? 'x' : k === 1 ? 'y' : 'z';
      const d = sweep[axis];
      const low = view.box.min[axis] - box.max[axis] - margin;
      const high = view.box.max[axis] - box.min[axis] + margin;
      if (Math.abs(d) < 1e-9) {
        if (low > 0 || high < 0) return false;
        continue;
      }
      from = Math.max(from, Math.min(low / d, high / d));
      to = Math.min(to, Math.max(low / d, high / d));
      if (from > to) return false;
    }
    for (const plane of this.frustum.planes) if (!this.crosses(plane, box, from, to, margin)) return false;
    for (let i = view.from; i < view.to; i++) if (!this.crosses(this.planes[i]!, box, from, to, margin)) return false;
    return true;
  }

  private crosses(plane: THREE.Plane, box: THREE.Box3, from: number, to: number, margin: number): boolean {
    const near = reach(plane, box);
    const along = plane.normal.dot(this.sweep);
    return Math.max(near + along * from, near + along * to) >= -margin;
  }

  /**
   * Whether the sun can shine on anything in the box through the doorways or the high windows. Where it
   * cannot, the walls and the roof already shade the thing and all that stands behind it.
   */
  private sunlit({ min, max }: THREE.Box3, sun: THREE.Vector3): boolean {
    // Through a side window. Only the Heichal has them.
    if (Math.abs(sun.z) > 1e-4 && max.x > ROOMS[2]!.min.x) {
      const wall = Math.sign(sun.z) * amah(10);
      const near = Math.max(0, (wall - (sun.z > 0 ? max.z : min.z)) / sun.z);
      const far = Math.max(0, (wall - (sun.z > 0 ? min.z : max.z)) / sun.z);
      const x0 = Math.min(min.x + sun.x * near, min.x + sun.x * far);
      const x1 = Math.max(max.x + sun.x * near, max.x + sun.x * far);
      if (max.y + sun.y * far > amah(WINDOW_Y[0]) && min.y + sun.y * near < amah(WINDOW_Y[1])
        && x1 > amah(WINDOW_X[0]) && x0 < amah(WINDOW_X[1])) return true;
    }
    // From the east, through every doorway on the way.
    if (sun.x < 1e-4) return false;
    for (const portal of PORTALS) {
      const near = (portal.min.x - max.x) / sun.x;
      const far = (portal.max.x - min.x) / sun.x;
      if (near <= 0) continue;
      if (max.y + sun.y * far < portal.min.y - OPENING_SLACK || min.y + sun.y * near > portal.max.y + OPENING_SLACK) return false;
      const z0 = Math.min(min.z + sun.z * near, min.z + sun.z * far);
      const z1 = Math.max(max.z + sun.z * near, max.z + sun.z * far);
      if (z1 < portal.min.z - OPENING_SLACK || z0 > portal.max.z + OPENING_SLACK) return false;
    }
    return true;
  }

  // --- The frame ------------------------------------------------------------

  /** The detail level whose error stays below `limit` metres. */
  private levelFor({ errors }: Pick<Item, 'errors'>, limit: number): number {
    let level = 0;
    while (level + 1 < errors.length && errors[level + 1]! <= limit) level++;
    return level;
  }

  /** The detail level of an item in the shadow map, or NONE if its shadow stays out of sight. */
  private casterLevel(item: Item, sun: THREE.Vector3, pixel: number, texel: number, margin: number): number {
    const { box } = item;
    const blur = Math.max(0, box.distanceToPoint(this.eye) - margin) * pixel;
    if (item.shadowWidth < blur) return NONE;
    if (item.inside && !this.sunlit(box, sun)) return NONE;
    const drop = Math.max(0, box.max.y - SHADOW_FLOOR) / Math.max(0.05, sun.y);
    this.sweep.copy(sun).multiplyScalar(-drop);
    if (!this.shades(box, margin)) return NONE;
    // The shadow map cannot hold more detail than its own texels.
    return this.levelFor(item, Math.max(blur, texel));
  }

  /**
   * Choose what to draw. Call it right before the frame. `height` is the frame height in pixels.
   * Returns true when the shadow map has to be drawn again, and false when the last one still holds.
   */
  update(camera: THREE.PerspectiveCamera, sun: THREE.Vector3, shadowTexel: number, height: number): boolean {
    const { items } = this;
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    this.look();
    const pixel = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / height;
    // Ground, rocks and groves are entirely outdoors. Rewrite buffers only on a patch change.
    for (const batch of this.patches) {
      let changed = false;
      for (let i = 0; i < batch.patches.length; i++) {
        const { box, spheres } = batch.patches[i]!;
        let level = !this.enabled ? 0 : this.seesBox(box, false, 1) ? this.levelFor(batch, box.distanceToPoint(this.eye) * pixel) : NONE;
        // This was three's second test when each patch had its own draw.
        if (level !== NONE && !this.frustum.intersectsSphere(spheres[level]!)) level = NONE;
        if (batch.levels[i] === level) continue;
        batch.levels[i] = level;
        changed = true;
      }
      if (changed) batch.compact(batch.levels);
    }
    if (!this.enabled) {
      for (const item of items) { item.seen = 0; item.planned = 0; }
      this.showSeen();
      return true;
    }
    let due = this.stale;
    let close = false;
    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      const { box } = item;
      const visible = standing(item.anchor);
      if (item.moving) item.inside = INSIDE.containsBox(box);
      item.seen = visible && this.seesBox(box, item.inside, item.rooms) ? this.levelFor(item, box.distanceToPoint(this.eye) * pixel) : NONE;
      item.needed = visible ? this.casterLevel(item, sun, pixel, shadowTexel, 0) : NONE;
      if (item.drawn !== NONE && !visible) due = true;
      if (item.needed === NONE) continue;
      // A finer copy than needed is as good, but only the same copy gives the same pixels.
      if (item.drawn === NONE || (this.exact ? item.drawn !== item.needed : item.drawn > item.needed)) due = true;
      if (!item.moving) continue;
      if (this.exact || item.drawnAt.distanceToSquared(box.min) > 1e-4 || item.drawnParts !== partsOf(item.anchor)) due = true;
      close ||= box.distanceToPoint(this.eye) < NEAR_SHADOW;
    }
    this.showSeen();
    const others = this.othersInScene();
    if (others !== this.others) due = true;
    this.others = others;
    // Whoever is not in the set moves unseen by it, so keep up with them in the same way.
    if (due) this.findStrangers();
    for (let i = 0; i < this.strangers.length && !close; i++) {
      const figure = this.strangers[i]!;
      close = standing(figure) && marksOf(figure).worldBounds!.distanceToPoint(this.eye) < NEAR_SHADOW;
    }
    this.age++;
    if (close && this.age >= SHADOW_INTERVAL) due = true;
    if (!due) return false;

    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      item.planned = this.exact || !standing(item.anchor)
        ? item.needed : this.casterLevel(item, sun, pixel, shadowTexel, SHADOW_MARGIN);
      item.drawn = item.planned;
      if (!item.moving) continue;
      item.drawnAt.copy(item.box.min);
      item.drawnParts = partsOf(item.anchor);
    }
    this.stale = false;
    this.age = 0;
    return true;
  }

  /** A number that changes when something outside of the set appears or goes, such as an earlier Temple. */
  private othersInScene(): number {
    let sum = 0;
    for (const child of this.scene.children) {
      if (!child.visible || this.roots.has(child)) continue;
      sum = (sum * 31 + child.id) | 0;
      for (const part of child.children) if (part.visible) sum = (sum * 31 + part.id) | 0;
    }
    return sum;
  }

  private findStrangers(): void {
    const { strangers } = this;
    strangers.length = 0;
    const search = (object: THREE.Object3D): void => {
      if (this.roots.has(object)) return;
      if (marksOf(object).worldBounds) strangers.push(object);
      else for (const child of object.children) search(child);
    };
    search(this.scene);
  }

  /** Draw what the camera sees and nothing else of the set. */
  private showSeen(): void {
    const { items } = this;
    for (let i = 0; i < items.length; i++) {
      const { levels, casters, seen } = items[i]!;
      for (let k = 0; k < levels.length; k++) mask(levels[k]!, k === seen ? ON : OFF);
      mask(casters, OFF);
    }
  }

  private showCasters(): void {
    const { items } = this;
    for (let i = 0; i < items.length; i++) {
      const { levels, casters, planned } = items[i]!;
      for (let k = 0; k < levels.length; k++) mask(levels[k]!, k === planned ? ON : OFF);
      mask(casters, planned === NONE ? OFF : ON);
    }
  }
}

function mask(meshes: readonly THREE.Object3D[], layers: number): void {
  for (let i = 0; i < meshes.length; i++) meshes[i]!.layers.mask = layers;
}

/** Which children of a figure are switched on. */
function partsOf({ children }: THREE.Object3D): number {
  let bits = 0;
  for (let i = 0; i < children.length; i++) if (children[i]!.visible) bits |= 1 << (i % 31);
  return bits;
}

/** Whether neither the object nor anything above it is hidden. */
function standing(object: THREE.Object3D): boolean {
  for (let at: THREE.Object3D | null = object; at; at = at.parent) if (!at.visible) return false;
  return true;
}

const ALL_ROOMS = (1 << ROOMS.length) - 1;

/** The rooms that the triangles of a static thing enter, as bits. The open air always counts. */
function roomsOf(levels: Item['levels'], box: THREE.Box3): number {
  let met = 1;
  let open = 0;
  for (let k = 1; k < ROOMS.length; k++) if (ROOMS[k]!.intersectsBox(box)) open |= 1 << k;
  if (!open) return met;
  const part = new THREE.Box3();
  const point = new THREE.Vector3();
  for (const object of levels.flat()) {
    const mesh = object as THREE.Mesh;
    const { index, attributes: { position } } = mesh.geometry;
    // Copies and shader-drawn parts do not stand where their corners say.
    if ((mesh as THREE.InstancedMesh).isInstancedMesh || (mesh.material as THREE.ShaderMaterial).isShaderMaterial || !position) return met | open;
    const count = index?.count ?? position.count;
    for (let i = 0; i < count && open; i += 3) {
      part.makeEmpty();
      for (let k = i; k < i + 3; k++) part.expandByPoint(point.fromBufferAttribute(position, index ? index.getX(k) : k).applyMatrix4(mesh.matrixWorld));
      for (let k = 1; k < ROOMS.length; k++) {
        if (!(open & (1 << k)) || !ROOMS[k]!.intersectsBox(part)) continue;
        met |= 1 << k;
        open &= ~(1 << k);
      }
    }
  }
  return met;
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
