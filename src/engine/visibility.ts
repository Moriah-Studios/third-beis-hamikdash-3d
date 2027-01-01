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
 * What is in the frame depends only on the camera, the light and the frame size. The one
 * exception is a live view close to a detail threshold: there it keeps the level it already
 * shows (LOD_HYSTERESIS). An `exact` set never does.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOKED } from '../data/chamberPlaces';
import { ALL_CELLS_MASK, CELL_HULDAH_TUNNELS, CELL_MATMONIYOS_MOKED, PortalVisibilityGraph, cellBit } from './portalCells';
import { weldIndexedGeometry } from './indexedGeometry';
import { bindAnimation, unbindAnimation } from '../materials/shaders';
import { HEICHAL, KODESH_HAKODASHIM, PARTITION, ULAM, amah } from '../data/dimensions';
import type { TempleEraId } from '../data/eras';
import type { Bounds } from '../data/dimensions';
import { SCALE_PIVOT_METERS } from '../data/units';

// ---------------------------------------------------------------------------
// Geometry tools
// ---------------------------------------------------------------------------

const ATTRIBUTES = ['position', 'normal', 'uv'] as const;

/** Builders own these pre-upload objects, including the geometry tracked
 * for disposal by an upstream builder. Keep that identity when welding. */
export function indexExact(g: THREE.BufferGeometry): THREE.BufferGeometry {
  return weldIndexedGeometry(g, true);
}

/** Share equal corners. Vertex work in the renderer and the size of exports fall by half or more. */
export function indexGeometry(source: THREE.BufferGeometry): THREE.BufferGeometry {
  if (source.index) return source;
  const position = source.getAttribute('position').array as Float32Array;
  const normal = source.getAttribute('normal').array as Float32Array;
  const uv = source.getAttribute('uv').array as Float32Array;
  const n = position.length / 3;
  const mask = tableMask(n);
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
 * Batch rigid parts in the coordinate system of their common parent. Call only within
 * one source tag, with identical shadow and visibility rules. Keep moving joints separate.
 * The caller owns both the input geometry and the returned buffers.
 */
export function mergeRigidParts(parent: THREE.Object3D, parts: readonly THREE.Mesh[]): THREE.BufferGeometry {
  const inverse = parent.matrixWorld.clone().invert();
  const local = new THREE.Matrix4();
  const shapes = parts.map((mesh) => {
    const g = mesh.geometry.index ? mesh.geometry.clone() : indexGeometry(mesh.geometry);
    return g.applyMatrix4(local.multiplyMatrices(inverse, mesh.matrixWorld));
  });
  const merged = mergeGeometries(shapes, false);
  for (const g of shapes) g.dispose();
  return merged;
}

/** The numbers of an attribute, one after another. Plain arrays are used as they are. */
function numbersOf(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): ArrayLike<number> {
  const { count, itemSize, normalized } = attribute;
  if (!(attribute as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute && !normalized) return attribute.array;
  const out = new Float32Array(count * itemSize);
  for (let i = 0; i < count; i++) for (let k = 0; k < itemSize; k++) out[i * itemSize + k] = attribute.getComponent(i, k);
  return out;
}

/** Size of a hash table for `n` entries, less one. At least half of the table stays empty. */
const tableMask = (n: number): number => (1 << Math.ceil(Math.log2(Math.max(4, n * 2)))) - 1;

/** Where the search for three whole numbers begins in a hash table. */
function slotOf(a: number, b: number, c: number, mask: number): number {
  let h = Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca6b) ^ Math.imul(c, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (h ^ (h >>> 13)) & mask;
}

/**
 * Coarser copy of closed ornament geometry: corners within one `cell` merge.
 * Only for parts seen from so far that a cell covers less than a pixel.
 *
 * Start-up makes hundreds of copies out of millions of corners, so the places, corners and triangles
 * are looked up in tables of whole numbers. Text keys took a fifth of the time that the model takes to build.
 */
export function simplifyGeometry(source: THREE.BufferGeometry, cell: number): THREE.BufferGeometry {
  const position = numbersOf(source.getAttribute('position'));
  const normal = numbersOf(source.getAttribute('normal'));
  const keys = Object.keys(source.attributes).filter((k) => k !== 'position' && k !== 'normal');
  const n = source.getAttribute('position').count;
  const mask = tableMask(n);
  // Places: the cells that hold a corner, in the order in which they are met.
  const placeAt = new Int32Array(mask + 1).fill(-1);
  const places = new Int32Array(n * 3);
  const sum = new Float64Array(n * 4);
  let placeCount = 0;
  // The corners of each place are few, so each place has a list of them.
  const firstOf = new Int32Array(n).fill(-1);
  const nextOf = new Int32Array(n);
  const facing = new Int32Array(n);
  const placeOf = new Uint32Array(n);
  const direction = new Float64Array(n * 3);
  const from = new Uint32Array(n);
  let count = 0;
  const corner = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const x = position[i * 3]!, y = position[i * 3 + 1]!, z = position[i * 3 + 2]!;
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
    let slot = slotOf(cx, cy, cz, mask);
    let place = placeAt[slot]!;
    while (place !== -1 && (places[place * 3] !== cx || places[place * 3 + 1] !== cy || places[place * 3 + 2] !== cz)) {
      slot = (slot + 1) & mask;
      place = placeAt[slot]!;
    }
    if (place === -1) {
      place = placeCount++;
      placeAt[slot] = place;
      places[place * 3] = cx; places[place * 3 + 1] = cy; places[place * 3 + 2] = cz;
    }
    sum[place * 4]! += x; sum[place * 4 + 1]! += y; sum[place * 4 + 2]! += z; sum[place * 4 + 3]! += 1;
    const a = normal[i * 3]!, b = normal[i * 3 + 1]!, c = normal[i * 3 + 2]!;
    // One corner per direction of the normal, so that the faces of a box stay flat
    // and both sides of a thin leaf keep their own light. The triangle count is the same.
    const face = (Math.round(a * 1.5) + 2) * 25 + (Math.round(b * 1.5) + 2) * 5 + Math.round(c * 1.5) + 2;
    let at = firstOf[place]!;
    while (at !== -1 && facing[at] !== face) at = nextOf[at]!;
    if (at === -1) {
      at = count++;
      facing[at] = face;
      nextOf[at] = firstOf[place]!;
      firstOf[place] = at;
      placeOf[at] = place;
      from[at] = i;
    }
    direction[at * 3]! += a; direction[at * 3 + 1]! += b; direction[at * 3 + 2]! += c;
    corner[i] = at;
  }
  const order = source.index?.array;
  const total = order ? source.index!.count : n;
  const index = new Uint32Array(total);
  let used = 0;
  let highest = 0;
  // Triangles that are there already, by their places, from the lowest one on.
  const seenMask = tableMask(total / 3);
  const seenAt = new Int32Array(seenMask + 1).fill(-1);
  const seen = new Uint32Array(total);
  for (let i = 0; i + 2 < total; i += 3) {
    const p = corner[order ? order[i]! : i]!;
    const q = corner[order ? order[i + 1]! : i + 1]!;
    const r = corner[order ? order[i + 2]! : i + 2]!;
    let a = placeOf[p]!, b = placeOf[q]!, c = placeOf[r]!;
    if (a === b || b === c || a === c) continue;
    if (b < a && b < c) [a, b, c] = [b, c, a];
    else if (c < a && c < b) [a, b, c] = [c, a, b];
    let slot = slotOf(a, b, c, seenMask);
    let at = seenAt[slot]!;
    while (at !== -1 && (seen[at] !== a || seen[at + 1] !== b || seen[at + 2] !== c)) {
      slot = (slot + 1) & seenMask;
      at = seenAt[slot]!;
    }
    if (at !== -1) continue;
    seenAt[slot] = used;
    seen[used] = a; seen[used + 1] = b; seen[used + 2] = c;
    index[used] = p; index[used + 1] = q; index[used + 2] = r;
    used += 3;
    highest = Math.max(highest, p, q, r);
  }
  const g = new THREE.BufferGeometry();
  const p = new Float32Array(count * 3);
  const d = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const at = placeOf[i]! * 4;
    const l = Math.hypot(direction[i * 3]!, direction[i * 3 + 1]!, direction[i * 3 + 2]!);
    for (let k = 0; k < 3; k++) {
      p[i * 3 + k] = sum[at + k]! / sum[at + 3]!;
      // A normal without a length shades as NaN, which some GPUs draw as black. Point it up instead.
      d[i * 3 + k] = l > 1e-9 ? direction[i * 3 + k]! / l : Number(k === 1);
    }
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(d, 3));
  for (const key of keys) {
    const { itemSize, array, normalized } = source.getAttribute(key);
    const out = new (array.constructor as new (length: number) => typeof array)(count * itemSize);
    for (let i = 0; i < count; i++) for (let k = 0; k < itemSize; k++) out[i * itemSize + k] = array[from[i]! * itemSize + k]!;
    g.setAttribute(key, new THREE.BufferAttribute(out, itemSize, normalized));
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
  // 65535 restarts a strip in WebGL 2, so it is no corner of a short index.
  g.setIndex(new THREE.BufferAttribute(highest < 65535 ? Uint16Array.from(index.subarray(0, used)) : index.slice(0, used), 1));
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
  /** Opt a small silhouette into the sun pass even below the normal size limit. */
  essentialShadow?: boolean;
  /** On the finest of several versions: a coarser one tears or squares off near by, so it must keep its distance (`NEAR_STRAY`). */
  holdsShape?: boolean;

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

/** Priority bucket for Dynamic Triangle-Budget LOD Allocation (`0` sanctuary, `1` skyline, `2` groundcover). */
export type LodPriorityBucket = 0 | 1 | 2;
export type TriangleBudgetTier = 'ultra_low' | 'low' | 'medium' | 'high' | 'ultra';

/** Per-tier visible triangle caps (Reef Strata Step 1), including dedicated WebXR stereo budget. */
export const TRIANGLE_BUDGETS = {
  ultra_low: 180_000,
  low: 320_000,
  medium: 650_000,
  high: 1_500_000,
  ultra: 1_500_000,
  xr: 350_000,
} as const;

/** ±12% promote/demote score hysteresis band and frame cooldown to prevent panoramic LOD flicker. */
export const LOD_BUDGET_HYSTERESIS = 0.12;
export const LOD_BUDGET_COOLDOWN = 6;
/** The part of the cap that stays with the walls and houses of the city, or with the trees, however much the Temple takes. */
export const SKYLINE_SHARE = 0.28;

export interface PatchBudgetMeta {
  readonly bucket: LodPriorityBucket;
  readonly levelTris: readonly number[];
  readonly patchCounts: readonly number[] | Uint32Array;
  readonly maxDistances?: readonly number[];
  readonly getLevelTris?: () => readonly number[];
  /** Protected patches (e.g., ground terrain) are always kept visible and never dropped under tight caps. */
  readonly protected?: boolean;
}

export interface TriangleBudgetStats {
  tier: TriangleBudgetTier;
  xr: boolean;
  totalCap: number;
  usedTotal: number;
  readonly usedByBucket: [number, number, number];
  promotedPatches: number;
  demotedPatches: number;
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
  meta?: PatchBudgetMeta;
  cooldowns?: Uint8Array;
  lastTrisSig: number;
}
const batches = new WeakMap<THREE.Object3D, PatchBatch>();

export function registerPatches(
  root: THREE.Object3D,
  patches: readonly Patch[],
  errors: readonly number[],
  compact: PatchBatch['compact'],
  meta?: PatchBudgetMeta,
): void {
  batches.set(root, {
    patches,
    errors,
    levels: new Int8Array(patches.length).fill(-2),
    compact,
    meta,
    cooldowns: meta ? new Uint8Array(patches.length) : undefined,
    lastTrisSig: -1,
  });
}

function geometryTriangles(mesh: THREE.Object3D): number {
  const m = mesh as THREE.Mesh;
  if (!m.isMesh || !m.geometry || !standing(m)) return 0;
  const g = m.geometry;
  const raw = g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0);
  const count = g.drawRange.count < raw ? g.drawRange.count : raw;
  const perInst = Math.floor(Math.max(0, count) / 3);
  return (m as THREE.InstancedMesh).isInstancedMesh ? perInst * Math.max(0, (m as THREE.InstancedMesh).count) : perInst;
}

function sortDescByScore(order: Int32Array, scores: Float32Array, len: number): void {
  let gap = len;
  let swapped = true;
  while (gap > 1 || swapped) {
    gap = Math.max(1, Math.floor(gap / 1.3));
    swapped = false;
    for (let i = 0; i + gap < len; i++) {
      const a = order[i]!, b = order[i + gap]!;
      if (scores[a]! < scores[b]!) {
        order[i] = b; order[i + gap] = a;
        swapped = true;
      }
    }
  }
}

// Static roots may finish construction after their initial registration.
// Re-measure only that root, including shared geometries and new casters.
const staticRoots = new WeakMap<THREE.Object3D, (release: boolean) => void>();

export function refreshStaticRoot(root: THREE.Object3D, release = false): void {
  if (!release) {
    root.updateWorldMatrix(true, true);
    root.traverse(part => { part.matrixAutoUpdate = false; });
  }
  staticRoots.get(root)?.(release);
}

/** One immutable set of placements per architectural LOD. Camera draws
 * compact into the existing GPU attribute. Off-camera casters use a separate
 * proxy, so a light pass never overwrites an already queued colour draw. */
class OrnamentBatch {
  readonly matrices: Float32Array;
  private readonly remap: Uint32Array;
  private readonly boxes: THREE.Box3[] = [];
  private readonly world = new THREE.Matrix4();
  private geometry?: THREE.BufferGeometry;

  constructor(readonly mesh: THREE.InstancedMesh, readonly refresh: () => void) {
    this.matrices = (mesh.instanceMatrix.array as Float32Array).slice(0, mesh.count * 16);
    this.remap = Uint32Array.from({ length: mesh.count }, (_, i) => i);
    mesh.userData.instanceSourceRemap = this.remap;
  }

  select(visible?: (box: THREE.Box3) => boolean): void {
    const { mesh, remap, matrices, boxes } = this;
    if (!visible && mesh.count === remap.length) return;
    if (visible && (this.geometry !== mesh.geometry || !this.world.equals(mesh.matrixWorld))) {
      this.geometry = mesh.geometry;
      this.world.copy(mesh.matrixWorld);
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      for (let i = 0; i < remap.length; i++) {
        instance.fromArray(matrices, i * 16);
        (boxes[i] ??= new THREE.Box3()).copy(mesh.geometry.boundingBox!)
          .applyMatrix4(transform.multiplyMatrices(this.world, instance));
      }
    }
    let count = 0, changed = false;
    for (let i = 0; i < remap.length; i++) {
      if (visible && !visible(boxes[i]!)) continue;
      if (remap[count] !== i) {
        remap[count] = i;
        const from = i * 16, to = count * 16;
        for (let k = 0; k < 16; k++) mesh.instanceMatrix.array[to + k] = matrices[from + k]!;
        changed = true;
      }
      count++;
    }
    if (!changed && count === mesh.count) return;
    mesh.count = count;
    mesh.boundingBox = null;
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** Probes and exports see every placement, including hidden LODs. */
  expose(): (() => void) | undefined {
    const { mesh, remap } = this;
    if (mesh.count === remap.length) return;
    const saved = remap.slice(0, mesh.count);
    this.select();
    return () => {
      let i = 0, at = 0;
      this.select(() => {
        if (i++ !== saved[at]) return false;
        at++;
        return true;
      });
    };
  }
}

const ornaments = new WeakMap<THREE.InstancedMesh, OrnamentBatch>();

/** A late HD swap can extend past the procedural bounds. */
export function refreshOrnament(mesh: THREE.InstancedMesh): void {
  const batch = ornaments.get(mesh);
  if (!batch) return;
  batch.select();
  batch.refresh();
}

/** Hide coarse copies, for exports. Returns a function that shows them again. */
export function onlyFullDetail(root: THREE.Object3D): () => void {
  const restore: (() => void)[] = [];
  const hidden: THREE.Object3D[] = [];
  const shown: THREE.Object3D[] = [];
  root.traverse((object) => {
    const undo = ornaments.get(object as THREE.InstancedMesh)?.expose();
    if (undo) restore.push(undo);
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
    for (const undo of restore) undo();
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
const INSIDE = new THREE.Box3(new THREE.Vector3(amah(-139.9), amah(9), amah(-10.7)), new THREE.Vector3(amah(-54.9), amah(50.8), amah(10.7)));
// Keep the narrow inside edge and the wider splayed outside edge separate.
// A ray must clear both edges of the SAME window.
const WINDOWS = HEICHAL.windows.slice(0, 5).map((w) => ({
  inner: toBox(w), outer: toBox(w, [1.1, 0.9, 0]),
}));
/** Conservative envelope of the splayed openings on BOTH sides of the Heichal. */
const CLERESTORY = HEICHAL.windows.reduce((box, w) => box.union(toBox(w, [1.1, 0.9, 0])), new THREE.Box3());
const third = { rooms: ROOMS, portals: PORTALS, outside: OUTDOORS, inside: INSIDE, windows: WINDOWS };

type House = typeof third;
const span = (west: number, east: number, bottom: number, top: number, half: number) =>
  toBox({ x: [west, east], y: [bottom, top], z: [-half, half] });

/** Earlier houses have their own thresholds, curtain gaps and ceiling heights.
 * Include jambs and linings in both neighbouring views at a crossing. */
function house(west: number, floor: number, top: number, half: number, portals: THREE.Box3[],
  hall = half, windows: House['windows'] = []): House {
  const rooms = [EVERYWHERE];
  for (let i = 0; i < portals.length; i++) {
    const room = span(west, 0, floor, top, i === 0 ? hall : half);
    room.max.x = portals[i]!.max.x;
    if (portals[i + 1]) room.min.x = portals[i + 1]!.min.x;
    rooms.push(room.expandByScalar(amah(1.5)));
  }
  const outside = EVERYWHERE.clone();
  outside.min.x = portals[0]!.min.x - amah(1);
  const inside = span(west - 0.5, 0, floor - 1, top, half);
  inside.max.x = portals[0]!.min.x;
  return { rooms, portals, outside, inside, windows };
}

export const HOUSES: Record<TempleEraId, House> = {
  bayis_shlishi: third,
  mishkan: house(-129, 0, 10.35, 5, [span(-99, -98, 0, 10, 2.6), span(-119, -118.6, 0, 10, 1.85)]),
  givon: house(-129, 0, 10.35, 5, [span(-99, -98, 0, 10, 2.6), span(-119, -118.6, 0, 10, 1.85)]),
  shiloh: house(-129, 0, 10, 5, [span(-99, -97, 0, 7.5, 2.7), span(-119, -118.6, 0, 10, 1.85)]),
  bayis_rishon: house(-134, 0, 30, 10, [span(-74, -68, 0, 20, 5), span(-114, -112, 0, 10.4, 2.2)], 10,
    Array.from({ length: 5 }, (_, i) => {
      const inner = toBox({ x: [-111.5 + 8 * i, -108.5 + 8 * i], y: [20, 26], z: [-16, -10] });
      return { inner, outer: inner };
    })),
  bayis_sheni_ezra: house(-134, 22, 52, 10, [span(-56, -51, 22, 46.6, 7), span(-73, -67, 22, 42, 5), span(-114, -113, 22, 52, 9.75)], 22),
  bayis_sheni: house(-134, 22, 62, 10, [span(-56, -51, 22, 62, 10), span(-73, -67, 22, 42, 5), span(-114, -113, 22, 62, 9.75)], 45),
};
/** Lowest ground that the shadow map covers. */
const SHADOW_FLOOR = amah(-4);
const MOUNT = new THREE.Box3(new THREE.Vector3(-124, -2, -124), new THREE.Vector3(124, 56, 124));

/** Light and sight reach a little past the edge of an opening. */
const OPENING_SLACK = amah(0.6);
/** The room of Beis HaMoked with the open stair down to the Tevilah: the one place from which its tunnels are seen from above. */
const MOKED_STAIR = (({ x, z }) => ({ x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2 }))(MOKED.stair);

// ---------------------------------------------------------------------------
// The amah standard. The Temple is drawn at `scale` about the Even HaShtiyah
// line (main.ts: temples.position = P(1 - s), temples.scale = s). Rooms, portals
// and the boxes of Temple parts are kept in canonical metres (scale 1) and
// mapped into world metres here, so that the cull runs in one frame at any scale.
// ---------------------------------------------------------------------------

/** A canonical box (Temple metres at 48 cm) as drawn at `scale`, in world metres. */
export function templeBoxToWorld(box: THREE.Box3, scale: number, out = new THREE.Box3()): THREE.Box3 {
  if (box.isEmpty()) return out.copy(box);
  const shift = SCALE_PIVOT_METERS[0] * (1 - scale);
  out.min.set(shift + box.min.x * scale, box.min.y * scale, box.min.z * scale);
  out.max.set(shift + box.max.x * scale, box.max.y * scale, box.max.z * scale);
  return out;
}

function houseToWorld(house: House, scale: number): House {
  if (scale === 1) return house;
  const map = (box: THREE.Box3) => templeBoxToWorld(box, scale);
  return {
    rooms: house.rooms.map(map),
    portals: house.portals.map(map),
    outside: map(house.outside),
    inside: map(house.inside),
    windows: house.windows.map(({ inner, outer }) => ({ inner: map(inner), outer: map(outer) })),
  };
}

function isUnder(object: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let at: THREE.Object3D | null = object; at; at = at.parent) if (at === root) return true;
  return false;
}

/** One part of the world in sight. It is bounded by the frustum and by some planes of the pool. */
interface View {
  box: THREE.Box3;
  receivers: THREE.Box3;
  /** Its number in the active house. */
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
  ornaments?: (OrnamentBatch | undefined)[];
  /** Stand-ins that are drawn into the shadow map alone. */
  casters: readonly THREE.Object3D[];
  readonly errors: readonly number[];
  readonly box: THREE.Box3;
  readonly shadowWidth: number;
  casts: boolean;
  /** It moves within its box, and the box itself may be put elsewhere. */
  readonly moving: boolean;
  /** The object whose visibility stands for the item. */
  readonly anchor: THREE.Object3D;
  inside: boolean;
  /** One bit for each of ROOMS that it enters. The box of a long wall can span a room that the wall itself never enters. */
  rooms: number;
  /** Recompute for moving boxes or after the portal plan is rebuilt. */
  cellRevision?: number;
  cells?: number;
  /** Detail levels, or NONE: in the frame, needed in the shadow map, chosen for the next map, and in the last map. */
  seen: number;
  needed: number;
  planned: number;
  drawn: number;
  /** Where a moving item stood in the last map. */
  readonly drawnAt: THREE.Vector3;
  /** Which of its parts were switched on in the last map. */
  drawnParts: number;
  /** A static Temple part: its box in canonical metres. `box` is this box drawn at the current amah scale. */
  canonical?: THREE.Box3;
  /** A moving Temple figure: the live box it keeps itself. `box` is then a copy that covers it at the current scale. */
  live?: THREE.Box3;
  /** Subterranean interior group culled cleanly when camera is far above ground outside stairwell cones. */
  subterranean?: 'huldah' | 'moked';
  /** Closed Devir interior item strictly behind the innermost partition portal. */
  devirOnly?: boolean;
  /** High-poly closed-interior Sanctuary trim/veil culled when viewed from afar outside the eastern doorway cone. */
  sanctuaryInterior?: boolean;
  /** Tiny decorative vessels/spouts/incense culled beyond this camera distance in metres. */
  farCullDist?: number;
  /** Individual small/interior shadow casters dropped during far exterior overviews (> 220 m). */
  farShadowCull?: boolean;
  /** Sub-pixel interior/far-zone draws skipped on wide aerial overviews (> 260 m from mount center). */
  farOverviewCull?: boolean;
  /** The paired porch lamp batches are outdoors even where their shared bounds cross the House. */
  porchLamp?: boolean;
  courtMasonry?: boolean;
  /** See `Marks`. `coarsest` is then the last level that may be drawn from here, whatever the tier and the budget. */
  readonly holdsShape: boolean;
  coarsest: number;
  /** Priority tier for Dynamic Triangle-Budget LOD Allocation so the Sanctuary/Temple never vanishes behind outer city meshes. */
  readonly budgetRole: BudgetRole;
}

const ON = 1;
const OFF = 0;
const NONE = -1;

/** A live view redraws the shadows of people who are this near, in metres, on every fourth frame. */
const NEAR_SHADOW = 25;
const SHADOW_INTERVAL = 4;
/** A live view draws casters up to this far outside of what it needs, so that the map lasts while the camera moves. */
const SHADOW_MARGIN = 12;
const MIN_CASTER = 0.85;
/**
 * A live view leaves its level only this far past a threshold, as a share of it: out to 110 % for a coarser
 * copy, in to 90 % for a finer one. Within that band a step, a head bob or a small orbit changes nothing.
 */
const LOD_HYSTERESIS = 0.1;
/**
 * A wall, pilaster or column strays by at most this share of its distance, on every tier and with a full budget. That is about 8 points on a
 * phone that is held upright. Masonry with corners merged in cells of 32 cm (`MASONRY_CELLS`) stays more than 30 m away.
 */
const NEAR_STRAY = 1 / 94;
/** After a cut, levels are chosen afresh: the eye moved this far in one frame, in metres, or a pixel changed by this factor. */
const LOD_JUMP = 4;
const LOD_ZOOM = 1.25;
const instance = new THREE.Matrix4();
const transform = new THREE.Matrix4();
const movingCenter = new THREE.Vector3();

/** Restrict one axis at a time to the part that could lie on the positive
 * side. Repeating this for all the planes gives a conservative receiver box. */
function clip(box: THREE.Box3, plane: THREE.Plane): void {
  const d = reach(plane, box) + 1e-5;
  if (d < 0) { box.makeEmpty(); return; }
  const { min, max } = box;
  const { x, y, z } = plane.normal;
  if (x > 0) min.x = Math.max(min.x, max.x - d / x);
  if (x < 0) max.x = Math.min(max.x, min.x - d / x);
  if (y > 0) min.y = Math.max(min.y, max.y - d / y);
  if (y < 0) max.y = Math.min(max.y, min.y - d / y);
  if (z > 0) min.z = Math.max(min.z, max.z - d / z);
  if (z < 0) max.z = Math.min(max.z, min.z - d / z);
}

/** One depth draw for fixed, indexed outlines in the same coordinate system.
 * Keep each original as the visibility anchor, including its parent switches.
 * Only the index stream changes, and only when a different subset is needed.
 *
 * The far sun map and the near cascade ('high' and 'ultra') need different subsets, often in the same frame. Each has
 * an index stream of its own. With one shared stream, every near redraw rewrote the subset of the far map and back
 * again: two uploads each time, and `StaticShadowCache` saw a changed caster and never kept the standing walls. */
type CompactShadows = (layer?: number) => void;
const shadowBatches = new WeakMap<THREE.Mesh, CompactShadows>();

export function batchShadowOutlines(root: THREE.Group, parts: THREE.Mesh[]): void {
  const included: THREE.Mesh[] = [];
  for (const part of parts) {
    // Exclude interior Ulam shadow proxy (42.7k tris); outer Sanctuary walls & roof remain in `the House: shadow`.
    if (part.name === 'Ulam: shadow') {
      part.castShadow = false;
      part.layers.mask = OFF;
      continue;
    }
    included.push(part);
  }
  if (included.length < 2) return;
  const geometry = mergeGeometries(included.map(part => part.geometry), false);
  const mesh = new THREE.Mesh(geometry, included[0]!.material);
  mesh.name = 'Static architectural shadows';
  mesh.castShadow = true;
  mesh.layers.mask = OFF;
  mesh.raycast = () => undefined;
  markShadowOnly(mesh);
  root.add(mesh);

  const index = geometry.index!;
  index.setUsage(THREE.DynamicDrawUsage);
  geometry.setDrawRange(0, index.count);
  const source = index.array.slice();
  let start = 0;
  const ranges = included.map(part => {
    const end = start + part.geometry.index!.count;
    const range = { part, indices: source.subarray(start, end) };
    start = end;
    return range;
  });
  const far: ShadowSubset = { index, active: ranges.map(() => true), count: index.count };
  let near: ShadowSubset | null = null;
  shadowBatches.set(mesh, (layer = ON) => {
    let subset = far;
    if (layer !== ON) {
      // Made on the first near redraw, so the tiers without a near cascade hold one stream.
      near ??= {
        index: new THREE.BufferAttribute(source.slice(), 1).setUsage(THREE.DynamicDrawUsage),
        active: ranges.map(() => true),
        count: source.length,
      };
      subset = near;
    }
    const { index: stream, active: was } = subset;
    let changed = false;
    for (let i = 0; i < ranges.length; i++) {
      const { part } = ranges[i]!;
      const active = (part.layers.mask & layer) !== 0 && part.castShadow && standing(part);
      part.layers.mask &= ~layer;
      if (was[i] !== active) changed = true;
      was[i] = active;
    }
    if (changed) {
      let count = 0;
      for (let i = 0; i < ranges.length; i++) {
        if (!was[i]) continue;
        const { indices } = ranges[i]!;
        stream.array.set(indices, count);
        count += indices.length;
      }
      subset.count = count;
      stream.needsUpdate = true;
    }
    if (geometry.index !== stream) geometry.setIndex(stream);
    geometry.setDrawRange(0, subset.count);
    mesh.layers.mask = subset.count ? layer : OFF;
  });
}

/** The parts of a shadow batch that one shadow map draws. */
interface ShadowSubset {
  readonly index: THREE.BufferAttribute;
  /** One flag for each part, as in the stream now. */
  readonly active: boolean[];
  count: number;
}

/**
 * Coarser shapes for the far sun map. One of its texels covers 9 to 14 cm of the ground, so a head is two texels wide,
 * and its 960 triangles leave the same shade as 100. The picture and the near cascade keep the mesh's own shape.
 */
const farShadowShapes = new Map<THREE.Mesh, () => THREE.BufferGeometry>();

/**
 * Draw `mesh` into the far sun map with the geometry that `shape` gives. An instanced mesh keeps its places.
 * Returns the function that takes it back: call it when the mesh is disposed.
 */
export function lendFarShadowShape(mesh: THREE.Mesh, shape: () => THREE.BufferGeometry): () => void {
  farShadowShapes.set(mesh, shape);
  return () => { farShadowShapes.delete(mesh); };
}

interface RootGroup {
  shadowBatch?: { mesh: THREE.Mesh; compact: CompactShadows };
  root: THREE.Object3D;
  items: Item[];
  patches: Map<THREE.Object3D, PatchBatch>;
  unlisten?: () => void;
  /** Below the Temple root, so drawn at the scale of the amah standard. */
  templed?: boolean;
  /** Switched off, so its items have no detail level to keep. */
  dormant?: boolean;
}

export class VisibilitySet {
  private readonly items: Item[] = [];
  private readonly movingItems: Item[] = [];
  private readonly lastSun = new THREE.Vector3();
  private lastTexel = -1;
  private lastScale = -1;
  private lastDetailScale = -1;
  private lastExact = false;
  private lastBypass = false;
  private readonly seesOrnament = (box: THREE.Box3): boolean =>
    this.seesBox(box, this.frame.inside.containsBox(box), ALL_ROOMS);
  private readonly groups: RootGroup[] = [];
  private readonly watched = new Map<THREE.Object3D, () => void>();
  private readonly pending = new Map<THREE.Object3D, boolean>();
  private readonly boundMaps = new WeakSet<THREE.WebGLShadowMap>();
  private readonly stripped = new WeakSet<THREE.Mesh>();
  private readonly mixed = new Map<THREE.InstancedMesh, THREE.InstancedMesh>();
  /** The own geometry of each mesh that has its shape for the far sun map on, for the time of that one draw. */
  private readonly reshaped = new Map<THREE.Mesh, THREE.BufferGeometry>();
  private readonly portalGraph = new PortalVisibilityGraph();
  private cellMask = ALL_CELLS_MASK;
  private exitCell = 0;
  private exitCount = 0;
  private readonly exits: THREE.Frustum[] = [];
  private readonly exitProjection = new THREE.Matrix4();
  private house = third;
  private eraId: TempleEraId = 'bayis_shlishi';
  /** The active house in world metres at the current amah scale. At scale 1 it is the house itself. */
  private frame: House = third;
  private probeOverride = false;
  /** `temples.scale`: 1 at 48 cm, 1.2 at 57.6 cm. */
  private amahScale = 1;
  private templeRoot?: THREE.Object3D;
  /** While a Temple root is measured: world metres at that moment to canonical metres. */
  private measuring: THREE.Matrix4 | null = null;
  private slack = OPENING_SLACK;
  private mount = MOUNT;
  private clerestory = CLERESTORY;
  private readonly scratch = new THREE.Box3();
  private readonly region = new THREE.Box3();
  private readonly shell = new THREE.Box3();
  private enclosed = false;
  private cutaway = false;
  /** Includes the court seen through an open doorway. */
  get exteriorVisible(): boolean { return !this.enabled || !this.enclosed; }
  /** Runs after the portal test and before shadow planning for this same frame. */
  onExteriorChange?: () => void;
  private windowLight = false;
  /** The engine can refit its light before shadow LOD selection. */
  fitShadow?: (receivers: THREE.Box3) => number;
  readonly shadowBounds = MOUNT.clone();
  private readonly patches: PatchBatch[] = [];
  private readonly figures = new WeakMap<THREE.Object3D, Item>();
  private readonly figureListeners = new Map<THREE.Object3D, () => void>();
  private readonly roots = new Set<THREE.Object3D>();
  readonly frustum = new THREE.Frustum();
  private readonly matrix = new THREE.Matrix4();
  private readonly lastPatchMatrix = new THREE.Matrix4();
  private lastPatchPixel = -1;
  private lastPatchEnabled = false;
  private lastPatchCount = -1;
  private readonly eye = new THREE.Vector3();
  /** The view for which the present detail levels were chosen. A pixel below 0 means that they no longer count. */
  private readonly lodEye = new THREE.Vector3();
  private lodPixel = -1;
  private readonly sweep = new THREE.Vector3();
  private readonly views: View[] = [];
  private viewCount = 0;
  private readonly planes: THREE.Plane[] = [];
  private planeCount = 0;
  private readonly ring = [0, 1, 2, 3].map(() => new THREE.Vector3());
  private readonly middle = new THREE.Vector3();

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
  /** Screen-error multiplier driven by quality preset (1 on high/ultra, higher on low/medium for faster LOD stepping). */
  detailScale = 1;
  private budgetTier: TriangleBudgetTier = 'high';
  private xrPresenting = false;
  private budgetDirty = false;
  // Pre-allocated zero-GC scratch pools for Dynamic Triangle-Budget LOD Allocation.
  private candCap = 0;
  private candBatchIdx = new Int32Array(0);
  private candPatch = new Int32Array(0);
  private candDesired = new Int8Array(0);
  private candPrev = new Int8Array(0);
  private candAssigned = new Int8Array(0);
  private candBucket = new Uint8Array(0);
  private candScore = new Float32Array(0);
  private candOrder = new Int32Array(0);
  private changedFlags = new Uint8Array(64);
  private itemCap = 0;
  private itemOrder = new Int32Array(0);
  private itemScore = new Float32Array(0);
  private itemTris = new Int32Array(0);
  private lastItemTriSig = -1;
  private allocPromoted = 0;
  private allocDemoted = 0;
  private readonly budgetStats: TriangleBudgetStats = {
    tier: 'high',
    xr: false,
    totalCap: TRIANGLE_BUDGETS.high,
    usedTotal: 0,
    usedByBucket: [0, 0, 0],
    promotedPatches: 0,
    demotedPatches: 0,
  };

  /** Set active quality tier and XR session state for the Dynamic Triangle-Budget LOD Allocator. */
  setTriangleBudget(tier: TriangleBudgetTier, xrPresenting = this.xrPresenting): void {
    if (this.budgetTier === tier && this.xrPresenting === xrPresenting) return;
    this.budgetTier = tier;
    this.xrPresenting = xrPresenting;
    this.budgetDirty = true;
    this.lodPixel = -1;
  }

  getTriangleBudgetStats(): Readonly<TriangleBudgetStats> {
    return this.budgetStats;
  }

  private ensureCandCap(needed: number): void {
    if (needed <= this.candCap) return;
    const cap = Math.max(needed, Math.max(64, this.candCap * 2));
    this.candCap = cap;
    this.candBatchIdx = new Int32Array(cap);
    this.candPatch = new Int32Array(cap);
    this.candDesired = new Int8Array(cap);
    this.candPrev = new Int8Array(cap);
    this.candAssigned = new Int8Array(cap);
    this.candBucket = new Uint8Array(cap);
    this.candScore = new Float32Array(cap);
    this.candOrder = new Int32Array(cap);
  }

  constructor(private readonly scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.bindShadowMap(renderer);
  }

  /** Three replaces this object when a WebGL context is restored. */
  bindShadowMap(renderer: THREE.WebGLRenderer): void {
    if ((renderer as unknown as { isWebGPURenderer?: boolean }).isWebGPURenderer) {
      const marker = renderer.shadowMap as unknown as THREE.WebGLShadowMap;
      if (this.boundMaps.has(marker)) return;
      this.boundMaps.add(marker);
      this.restoreLayers();
      this.invalidateShadows();
      // WebGPURenderer runs ShadowNode.renderShadow via renderer.render(scene, shadow.camera).
      // Swap visible layers to shadow casters for orthographic shadow passes, then restore.
      const baseRender = renderer.render.bind(renderer);
      renderer.render = ((target: THREE.Object3D, camera: THREE.Camera) => {
        const isShadowPass =
          target === this.scene &&
          (camera as THREE.OrthographicCamera).isOrthographicCamera === true &&
          (camera.layers.mask & (1 << 2)) === 0;
        if (!isShadowPass) {
          baseRender(target, camera);
          return;
        }
        this.showCasters();
        try {
          baseRender(target, camera);
        } finally {
          this.restoreLayers();
        }
      }) as typeof renderer.render;
      return;
    }
    const shadowMap = renderer.shadowMap as THREE.WebGLShadowMap | undefined;
    if (!shadowMap || typeof shadowMap.render !== 'function') return;
    if (this.boundMaps.has(shadowMap)) return;
    this.boundMaps.add(shadowMap);
    this.restoreLayers();
    this.invalidateShadows();
    // three lists the visible meshes first and draws the shadow map after that.
    // Between the two, switch the layers over to the set of casters. three tests
    // the layers once more when it draws the frame, so switch them back after.
    const draw = shadowMap.render;
    shadowMap.render = (lights, target, camera) => {
      // The last map still holds. Leave the layers alone.
      if (!shadowMap.autoUpdate && !shadowMap.needsUpdate) return;
      const own = target === this.scene;
      if (own) this.showCasters();
      // `render` reads the shadow type from `this`.
      try {
        draw.call(shadowMap, lights, target, camera);
      } finally {
        if (own) this.restoreLayers();
      }
    };
  }

  setEra(era: TempleEraId): void {
    this.eraId = era;
    if (this.house === HOUSES[era]) return;
    this.house = HOUSES[era];
    this.frame = houseToWorld(this.house, this.amahScale);
    this.lodPixel = -1;
    this.invalidateShadows();
  }

  getEra(): TempleEraId {
    return this.eraId;
  }

  /**
   * The amah standard: `scale` is `temples.scale` and `templeRoot` the group that it scales. Portal culling keeps
   * working at every scale. Rooms and portals, and the boxes of everything below `templeRoot`, are kept in canonical
   * metres and drawn into world metres here. Call it after `templeRoot.updateMatrixWorld()`.
   */
  setAmahScale(scale: number, templeRoot?: THREE.Object3D): void {
    if (!(scale > 0) || !Number.isFinite(scale)) return;
    if (templeRoot && templeRoot !== this.templeRoot) {
      this.templeRoot = templeRoot;
      // The first alternate era is built synchronously as soon as its lazy
      // module resolves. Start the speculative read while the main scene loads.
      if (!this.exact && typeof window !== 'undefined' && 'indexedDB' in window) {
        void import('./geometryWorkerPool').then(({ prefetchEraGeometry }) =>
          prefetchEraGeometry(templeRoot, key => key.quality === 'static-kit')).catch(() => {});
      }
      // Roots taken in before the Temple root was known were measured at the scale of that moment.
      for (const group of this.groups) {
        group.templed = isUnder(group.root, templeRoot);
        if (!group.templed) continue;
        for (const item of group.items) this.adopt(item);
      }
    }
    if (scale === this.amahScale) return;
    this.amahScale = scale;
    this.frame = houseToWorld(this.house, scale);
    this.slack = OPENING_SLACK * scale;
    this.mount = scale === 1 ? MOUNT : templeBoxToWorld(MOUNT, scale);
    this.clerestory = scale === 1 ? CLERESTORY : templeBoxToWorld(CLERESTORY, scale);
    for (const group of this.groups) {
      if (!group.templed) continue;
      for (const item of group.items) if (item.canonical) templeBoxToWorld(item.canonical, scale, item.box);
    }
    this.lastPatchPixel = -1;
    this.lodPixel = -1;
    this.invalidateShadows();
  }

  /** Bring an item of a Temple root, measured at the current scale, into the canonical frame. */
  private adopt(item: Item): void {
    if (item.canonical || item.live) return;
    if (item.moving) {
      // Keep the figure's own live box and cull by a copy that update() refreshes.
      item.live = item.box;
      (item as { box: THREE.Box3 }).box = item.box.clone();
      return;
    }
    const s = this.amahScale;
    const shift = SCALE_PIVOT_METERS[0] * (1 - s);
    const inverse = new THREE.Matrix4().makeScale(1 / s, 1 / s, 1 / s).multiply(new THREE.Matrix4().makeTranslation(-shift, 0, 0));
    item.canonical = item.box.clone().applyMatrix4(inverse);
  }

  get cutawayOpen(): boolean { return this.cutaway; }

  setCutaway(open: boolean): void {
    if (this.cutaway === open) return;
    this.cutaway = open;
    this.invalidateShadows();
  }

  private restoreLayers(): void {
    for (const [mesh, own] of this.reshaped) mesh.geometry = own;
    this.reshaped.clear();
    for (const { shadowBatch } of this.groups) if (shadowBatch) shadowBatch.mesh.layers.mask = OFF;
    for (const [mesh, proxy] of this.mixed) {
      const index = mesh.children.indexOf(proxy);
      if (index >= 0) mesh.children.splice(index, 1);
    }
    this.showSeen();
  }

  /** Wait for a child's first visible frame so that its placement and era are final. */
  watchChildren(parent: THREE.Object3D, { earlier = true }: { earlier?: boolean } = {}): void {
    if (this.watched.has(parent)) return;
    const added = ({ child }: { child: THREE.Object3D }): void => {
      if (!this.roots.has(child)) this.pending.set(child, earlier);
    };
    const removed = ({ child }: { child: THREE.Object3D }): void => this.remove(child);
    for (const child of parent.children) added({ child });
    parent.addEventListener('childadded', added);
    parent.addEventListener('childremoved', removed);
    this.watched.set(parent, () => {
      parent.removeEventListener('childadded', added);
      parent.removeEventListener('childremoved', removed);
      for (const child of parent.children) this.remove(child);
    });
  }

  /** Release the index and its shadow proxies. Source geometry belongs to the builder. */
  remove(root: THREE.Object3D): void {
    this.pending.delete(root);
    this.watched.get(root)?.();
    this.watched.delete(root);
    if (!this.roots.delete(root)) return;
    staticRoots.delete(root);
    const index = this.groups.findIndex((group) => group.root === root);
    const [group] = this.groups.splice(index, 1);
    group!.unlisten?.();
    this.release(group!);
  }

  /** An earlier house can also gain or shed a reading inside its registered root. */
  private release(group: RootGroup, subtree?: THREE.Object3D): void {
    const removed = new Set<THREE.Object3D>();
    subtree?.traverse((part) => removed.add(part));
    for (const [part, batch] of group.patches) {
      if (subtree && !removed.has(part)) continue;
      this.patches.splice(this.patches.indexOf(batch), 1);
      group.patches.delete(part);
    }
    group.items = group.items.filter((item) => {
      if (subtree && !removed.has(item.anchor)) return true;
      const unlisten = this.figureListeners.get(item.anchor);
      if (unlisten) {
        unlisten();
        this.figureListeners.delete(item.anchor);
      }
      this.figures.delete(item.anchor);
      this.releaseMeshes(item);
      return false;
    });
    this.strangers.length = 0;
    this.lastPatchPixel = -1;
    this.invalidateShadows();
    this.rebuildActive();
  }

  private releaseMeshes(item: Item): void {
    const release = (object: THREE.Object3D): void => {
      const mesh = object as THREE.Mesh;
      unbindAnimation(mesh);
      mesh.layers.mask = ON;
      if (this.stripped.delete(mesh)) mesh.castShadow = true;
      if (!(mesh as THREE.InstancedMesh).isInstancedMesh) return;
      const many = mesh as THREE.InstancedMesh;
      this.releaseProxy(many);
      const batch = ornaments.get(many);
      if (batch) {
        batch.select();
        ornaments.delete(many);
        delete many.userData.instanceSourceRemap;
      }
    };
    for (const level of item.levels) for (const part of level) release(part);
    for (const part of item.casters) release(part);
  }

  private syncRoots(): void {
    for (const [root, earlier] of this.pending) {
      if (!standing(root)) continue;
      this.pending.delete(root);
      if (!this.roots.has(root)) this.register(root, earlier);
    }
    this.rebuildActive();
  }

  /** Keep only visible roots in the hot loops. Builders retain ownership of
   * visibility inside each root, including their automatic three.js LODs. */
  private rebuildActive(): void {
    let index = 0;
    let changed = false;
    let ezrasNashimIncluded = false, doubleParoches = true, existingPlatform = false;
    let doubleLandingY: number | undefined, tripleLandingY: number | undefined;
    for (const entry of this.groups) {
      const { root, items: group } = entry;
      if (!standing(root)) {
        if (!entry.dormant) for (const item of group) item.seen = item.drawn = NONE;
        entry.dormant = true;
        continue;
      }
      if (entry.dormant) {
        entry.dormant = false;
        for (const batch of entry.patches.values()) batch.levels.fill(-2);
        this.stale = true;
      }
      if (root.name === 'ezras_nashim_third') ezrasNashimIncluded = true;
      if (root.name === 'bayis-shlishi-existing-platform') existingPlatform = true;
      if (root.userData.doubleParoches === false) doubleParoches = false;
      if (root.userData.huldahLandings) [doubleLandingY, tripleLandingY] = root.userData.huldahLandings;
      if (!group.length) continue;
      if (this.items[index] !== group[0] || this.items[index + group.length - 1] !== group[group.length - 1]) {
        for (let i = 0; i < group.length; i++) this.items[index + i] = group[i]!;
        changed = true;
      }
      index += group.length;
    }
    const revision = this.portalGraph.revision;
    this.portalGraph.configure({
      era: this.eraId, amahScale: this.amahScale, ezrasNashimIncluded, doubleParoches,
      existingPlatform, doubleLandingY, tripleLandingY,
    });
    if (revision !== this.portalGraph.revision) this.stale = true;
    if (this.items.length !== index) changed = true;
    this.items.length = index;
    if (changed) {
      this.stale = true;
      this.movingItems.length = 0;
      for (const item of this.items) if (item.live || item.moving) this.movingItems.push(item);
    }
  }

  /** Take in everything below `root`. Static parts must already stand in their final place. */
  add(root: THREE.Object3D): void {
    if (!this.roots.has(root)) this.register(root, false);
  }

  private register(root: THREE.Object3D, earlier: boolean): void {
    root.updateWorldMatrix(true, true);
    this.roots.add(root);
    staticRoots.set(root, (release) => {
      this.remove(root);
      if (!release) this.register(root, earlier);
    });
    const templed = !!this.templeRoot && isUnder(root, this.templeRoot);
    const group: RootGroup = { root, items: [], patches: new Map(), templed };
    this.groups.push(group);
    this.stale = true;
    /** Measure in canonical metres, whatever scale the Temple root has at this moment. */
    const measured = (run: () => void): void => {
      const before = this.measuring;
      this.measuring = templed ? this.templeRoot!.matrixWorld.clone().invert() : null;
      try { run(); } finally { this.measuring = before; }
    };
    const collect = (object: THREE.Object3D): void => {
      const { detailErrors, worldBounds, shadowWidth } = marksOf(object);
      const compact = shadowBatches.get(object as THREE.Mesh);
      if (compact) {
        group.shadowBatch = { mesh: object as THREE.Mesh, compact };
        return;
      }
      const batch = batches.get(object);
      if (batch) {
        // The batch outlives its registration. Its levels do not.
        batch.levels.fill(-2);
        group.patches.set(object, batch);
        this.patches.push(batch);
      } else if (worldBounds) {
        const item = this.put(object, [[]], [0], worldBounds, 0, true, earlier);
        group.items.push(item);
        this.figures.set(object, item);
        const onRefresh = (): void => this.refreshObject(object);
        const dispatcher = object as unknown as {
          addEventListener(type: string, listener: () => void): void;
          removeEventListener(type: string, listener: () => void): void;
        };
        dispatcher.addEventListener('visibility-refresh', onRefresh);
        this.figureListeners.set(object, () => dispatcher.removeEventListener('visibility-refresh', onRefresh));
        this.refreshObject(object);
      } else if (earlier && (object as THREE.LOD).isLOD) {
        // All versions share a single demand decision. The renderer picks the
        // actual child later, so never read the previous frame's LOD visibility.
        const meshes: THREE.Object3D[] = [];
        const box = new THREE.Box3();
        object.traverse((o) => {
          if (!(o as THREE.Mesh).isMesh) return;
          meshes.push(o);
          const m = o as THREE.SkinnedMesh;
          if (m.isSkinnedMesh && m.boundingBox) box.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld));
          else box.union(boundsOf(m));
        });
        if (meshes.length) group.items.push(this.put(object, [meshes], [0], box, 0, false, true));
      } else if (detailErrors) {
        const box = new THREE.Box3();
        for (const version of object.children) box.union(boundsOf(version as THREE.Mesh));
        group.items.push(this.put(object, object.children.map((version) => [version]), detailErrors, box, marksOf(object.children[0]!).shadowWidth ?? Infinity));
      } else {
        if ((object as THREE.Mesh).isMesh) group.items.push(this.put(object, [[object]], [0], boundsOf(object as THREE.Mesh), shadowWidth ?? Infinity, false, earlier));
        for (const child of object.children) collect(child);
      }
    };
    measured(() => collect(root));
    if (earlier) {
      const added = ({ child }: { child: THREE.Object3D }): void => {
        child.updateWorldMatrix(true, true);
        measured(() => collect(child));
        this.invalidateShadows();
      };
      const removed = ({ child }: { child: THREE.Object3D }): void => this.release(group, child);
      root.addEventListener('childadded', added);
      root.addEventListener('childremoved', removed);
      group.unlisten = () => {
        root.removeEventListener('childadded', added);
        root.removeEventListener('childremoved', removed);
      };
    }
  }

  private releaseProxy(mesh: THREE.InstancedMesh): void {
    const proxy = this.mixed.get(mesh);
    if (!proxy) return;
    const i = mesh.children.indexOf(proxy);
    if (i >= 0) mesh.children.splice(i, 1);
    this.mixed.delete(mesh);
    proxy.dispose();
  }

  /** A mixed batch keeps its original instance order and picking IDs. Its
   * compact copy is attached only during the light pass, never for export. */
  private eligible(mesh: THREE.Mesh): boolean {
    bindAnimation(mesh, this.frustum);
    const many = mesh as THREE.InstancedMesh;
    if (many.isInstancedMesh) this.releaseProxy(many);
    if (!mesh.castShadow && !this.stripped.has(mesh)) return false;
    const { geometry, matrixWorld } = mesh;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const radius = geometry.boundingSphere!.radius;
    let casts = marksOf(mesh).essentialShadow === true;
    if (many.isInstancedMesh) {
      const canonical = ornaments.get(many)?.matrices;
      const matrices = canonical ?? many.instanceMatrix.array;
      const total = canonical ? canonical.length / 16 : many.count;
      const essential = casts;
      const include = (i: number): boolean => {
        instance.fromArray(matrices, i * 16);
        return essential || radius * transform.multiplyMatrices(matrixWorld, instance).getMaxScaleOnAxis() >= MIN_CASTER;
      };
      let count = 0;
      for (let i = 0; i < total; i++) if (include(i)) count++;
      casts = count > 0;
      if (casts && (canonical || count < total)) {
        const proxy = new THREE.InstancedMesh(geometry, mesh.material, count);
        // Attached only for a light pass. Keep the copied world matrix even
        // when the near pass invokes renderer.render and updates the scene.
        proxy.matrixAutoUpdate = false;
        proxy.matrixWorldAutoUpdate = false;
        proxy.castShadow = true;
        proxy.customDepthMaterial = mesh.customDepthMaterial;
        for (let i = 0, j = 0; i < total; i++) if (include(i)) proxy.setMatrixAt(j++, instance);
        this.mixed.set(many, proxy);
      }
    } else if (!casts) casts = radius * matrixWorld.getMaxScaleOnAxis() >= MIN_CASTER;
    if (casts) this.stripped.delete(mesh);
    else this.stripped.add(mesh);
    mesh.castShadow = casts;
    return casts;
  }

  /** Re-index just this moving figure after a LOD slot changes. Its world box stays live. */
  refreshObject(figure: THREE.Object3D): void {
    const item = this.figures.get(figure);
    if (!item) return;
    this.releaseMeshes(item);
    figure.updateWorldMatrix(true, true);
    item.casts = false;
    const meshes: THREE.Object3D[] = [];
    const casters: THREE.Object3D[] = [];
    figure.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      if (this.eligible(o as THREE.Mesh)) item.casts = true;
      (marksOf(o).shadowOnly ? casters : meshes).push(o);
    });
    item.levels = [meshes];
    item.casters = casters;
    mask(meshes, item.seen === NONE ? OFF : ON);
    mask(casters, OFF);
    this.invalidateShadows();
  }

  /** Draw the shadow map again in the next frame. Call it when the light, the covered region or the map has changed. */
  invalidateShadows(): void { this.stale = true; }

  private put(anchor: THREE.Object3D, levels: Item['levels'], errors: readonly number[], box: THREE.Box3, shadowWidth: number, moving = false, earlier = false): Item {
    const alone = (o: THREE.Object3D): boolean => marksOf(o).shadowOnly === true;
    let casts = false;
    let batches: Item['ornaments'];
    if (levels[0]?.[0]?.userData.architecturalInstances) {
      batches = levels.map(([object]) => {
        if (!object?.userData.architecturalInstances) return;
        const mesh = object as THREE.InstancedMesh;
        const batch = new OrnamentBatch(mesh, () => {
          const next = boundsOf(mesh);
          item.box.union(next);
          item.cellRevision = undefined;
          if (item.canonical) {
            const s = this.amahScale;
            const shift = SCALE_PIVOT_METERS[0] * (1 - s);
            next.translate(new THREE.Vector3(-shift, 0, 0));
            next.min.divideScalar(s);
            next.max.divideScalar(s);
            item.canonical.union(next);
          }
          item.rooms = ALL_ROOMS;
          const bounds = item.canonical ?? item.box;
          item.inside &&= INSIDE.containsBox(bounds);
          item.devirOnly &&= item.inside && bounds.max.x <= third.portals.at(-1)!.max.x + amah(0.1);
          this.eligible(mesh);
          item.casts = levels.some(level => level.some(o => o.castShadow));
          this.invalidateShadows();
        });
        ornaments.set(mesh, batch);
        return batch;
      });
    }
    for (const level of levels) for (const mesh of level) if (this.eligible(mesh as THREE.Mesh)) casts = true;
    const toCanonical = this.measuring;
    // A static Temple part is classified in canonical metres, then drawn at the current scale.
    const canonical = toCanonical && !moving ? box.clone().applyMatrix4(toCanonical) : undefined;
    const measure = canonical ?? box;
    const insideBox = earlier ? this.house.inside : INSIDE;
    const inside = moving
      ? !box.isEmpty() && (toCanonical ? this.frame.inside : insideBox).containsPoint(box.getCenter(movingCenter))
      : insideBox.containsBox(measure);
    const subterranean = classifySubterranean(anchor);
    const lastPortal = (earlier ? this.house : third).portals.at(-1);
    const devirOnly = !moving && inside && !!lastPortal && measure.max.x <= (toCanonical ? this.house.portals.at(-1)!.max.x : lastPortal.max.x) + amah(0.1);
    const sanctuaryInterior = !moving && !earlier && classifySanctuaryInterior(anchor);
    const farCullDist = !moving ? classifyFarCullDist(anchor) : undefined;
    const farShadowCull = !moving && classifyFarShadowCull(anchor);
    const farOverviewCull = !moving && classifyFarOverviewCull(anchor, box);
    const porchLamp = !moving && !earlier && anchor.name === 'oilLamp';
    const courtMasonry = levels[0]?.[0]?.userData.courtMasonry === true;
    const budgetRole = moving ? 'normal' : classifyBudgetRole(anchor, earlier);
    const item: Item = {
      holdsShape: marksOf(levels[0]?.[0] ?? anchor).holdsShape === true, coarsest: NONE,
      ornaments: batches, casts, levels: levels.map((list) => list.filter((o) => !alone(o))), casters: levels.flat().filter(alone), errors,
      box: canonical ? templeBoxToWorld(canonical, this.amahScale) : toCanonical && moving ? box.clone() : box,
      canonical, live: toCanonical && moving ? box : undefined,
      subterranean, devirOnly, sanctuaryInterior, farCullDist, farShadowCull, farOverviewCull,
      inside, porchLamp, courtMasonry, budgetRole, rooms: moving || earlier ? ALL_ROOMS : porchLamp ? 1 : roomsOf(levels, measure, toCanonical),
      shadowWidth: shadowWidth || Infinity, moving, anchor,
      seen: NONE, needed: NONE, planned: NONE, drawn: NONE, drawnAt: new THREE.Vector3(), drawnParts: 0,
    };
    return item;
  }

  // --- Rooms and openings ---------------------------------------------------

  private plane(): THREE.Plane {
    const { planes } = this;
    if (planes.length === this.planeCount) planes.push(new THREE.Plane());
    return planes[this.planeCount++]!;
  }

  private view(box: THREE.Box3, room: number, from: number, open: boolean): void {
    const { views } = this;
    if (views.length === this.viewCount) views.push({ box, room, from: 0, to: 0, open, receivers: new THREE.Box3() });
    const view = views[this.viewCount++]!;
    view.box = box;
    view.room = room;
    view.from = from;
    view.to = this.planeCount;
    view.open = open;
    // Looking out through a door, the indoor focus box ends well before
    // the court. Receivers beyond it can still project onto the same texels.
    const lookingOut = room === 0 && !open;
    const zone = view.receivers.copy(box).intersect(lookingOut ? this.mount : this.shadowBounds);
    for (let pass = 0; pass < 3 && !zone.isEmpty(); pass++) {
      for (const plane of this.frustum.planes) {
        clip(zone, plane);
        if (zone.isEmpty()) return;
      }
      for (let i = from; i < view.to; i++) {
        clip(zone, this.planes[i]!);
        if (zone.isEmpty()) return;
      }
    }
    if (!zone.isEmpty()) this.region.union(lookingOut ? this.shadowBounds : zone);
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
    const { rooms, portals, outside } = this.frame;
    const from = this.planeCount;
    for (let next = room + step; next >= 0 && next < rooms.length; next += step) {
      const portal = portals[step > 0 ? next - 1 : next]!;
      // Rooms lie to the west, so looking in from the east must come from the east.
      if (step > 0 && eye.x < portal.min.x) return;
      const clear = amah(0.4) * this.amahScale;
      if ((step > 0 ? eye.x - portal.min.x : portal.min.x - eye.x) > clear) this.through(portal, 'x', portal.min.x);
      if ((step > 0 ? eye.x - portal.max.x : portal.max.x - eye.x) > clear) this.through(portal, 'x', portal.max.x);
      if (!this.within(portal, from, this.planeCount, 0)) return;
      this.view(next === 0 ? outside : rooms[next]!, next, from, false);
    }
  }

  /** The parts of the world in sight, each with the planes that bound it. */
  private look(): void {
    const { eye } = this;
    this.viewCount = this.planeCount = 0;
    this.region.makeEmpty();
    if (this.cutaway) {
      this.view(EVERYWHERE, 0, 0, true);
      return;
    }
    const { rooms, portals, windows, inside } = this.frame;
    let room = 0;
    if (eye.x > inside.min.x && eye.y > inside.min.y && eye.y < inside.max.y) {
      for (const portal of portals) {
        if (eye.x >= (portal.min.x + portal.max.x) / 2) break;
        room++;
      }
      if (room && Math.abs(eye.z) > rooms[room]!.max.z - amah(this.house === third ? 2.9 : 1.0) * this.amahScale) room = 0;
    }
    this.view(rooms[room]!, room, 0, room === 0);
    this.follow(room, 1);
    this.follow(room, -1);
    const windowRoom = this.house === third ? 2 : 1;
    for (const { inner, outer } of windows) {
      if (room || Math.abs(eye.z) <= -outer.min.z) break;
      const side = Math.sign(eye.z);
      const from = this.planeCount;
      this.through(inner, 'z', -side * inner.max.z);
      this.through(outer, 'z', -side * outer.min.z);
      if (this.within(rooms[windowRoom]!, from, this.planeCount, 0)) this.view(rooms[windowRoom]!, windowRoom, from, false);
    }
  }

  /** Whether the box reaches inside of the frustum and of a run of planes. */
  private within(box: THREE.Box3, from: number, to: number, margin: number): boolean {
    for (const plane of this.frustum.planes) if (reach(plane, box) < -margin) return false;
    for (let i = from; i < to; i++) if (reach(this.planes[i]!, box) < -margin) return false;
    return true;
  }

  /** A visible exit admits only a slice of the exterior. Form the four
   * planes of its projected rectangle without disturbing the shadow views. */
  private updateCells(camera: THREE.PerspectiveCamera, bypass: boolean): void {
    this.exitCell = this.exitCount = 0;
    this.cellMask = ALL_CELLS_MASK;
    if (bypass) return;
    const { visibleCellMask, cameraCell, clippedPortals } = this.portalGraph.traversePortals(camera, {
      viewProjection: this.matrix, trace: false,
    });
    this.cellMask = visibleCellMask;
    if (visibleCellMask === ALL_CELLS_MASK || (cameraCell !== CELL_HULDAH_TUNNELS && cameraCell !== CELL_MATMONIYOS_MOKED)) return;
    this.exitCell = cellBit(cameraCell);
    for (const { screenRect: r } of clippedPortals) {
      const dx = r.maxX - r.minX + 0.004, dy = r.maxY - r.minY + 0.004;
      this.exitProjection.set(
        2 / dx, 0, 0, -(r.minX + r.maxX) / dx,
        0, 2 / dy, 0, -(r.minY + r.maxY) / dy,
        0, 0, 1, 0,
        0, 0, 0, 1,
      ).multiply(this.matrix);
      const frustum = this.exits[this.exitCount++] ??= new THREE.Frustum();
      frustum.setFromProjectionMatrix(this.exitProjection);
    }
  }

  /** Cell masks constrain the camera pass only. Off-camera casters can
   * still project through a doorway or window. */
  private seesCell(box: THREE.Box3, item?: Item): boolean {
    if (this.cellMask === ALL_CELLS_MASK) return true;
    let cells = item?.cells;
    if (!item || item.moving || item.cellRevision !== this.portalGraph.revision) {
      cells = this.portalGraph.computeCellMembershipMask(box);
      if (item && !item.moving) {
        item.cells = cells;
        item.cellRevision = this.portalGraph.revision;
      }
    }
    if (cells === undefined) return true;
    if (!(cells & this.cellMask)) return false;
    if (!this.exitCount || (cells & this.exitCell)) return true;
    for (let i = 0; i < this.exitCount; i++) if (this.exits[i]!.intersectsBox(box)) return true;
    return false;
  }

  private seesBox(box: THREE.Box3, inside: boolean, rooms: number): boolean {
    for (let i = 0; i < this.viewCount; i++) {
      const view = this.views[i]!;
      if (view.open && inside && !this.cutaway) continue;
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
    if (view.receivers.isEmpty()) return false;
    let from = 0;
    let to = 1;
    for (let k = 0; k < 3; k++) {
      const axis = k === 0 ? 'x' : k === 1 ? 'y' : 'z';
      const d = sweep[axis];
      const low = view.receivers.min[axis] - box.max[axis] - margin;
      const high = view.receivers.max[axis] - box.min[axis] + margin;
      if (Math.abs(d) < 1e-9) {
        if (low > 0 || high < 0) return false;
        continue;
      }
      from = Math.max(from, Math.min(low / d, high / d));
      to = Math.min(to, Math.max(low / d, high / d));
      if (from > to) return false;
    }
    // All planes must admit the SAME interval along the light ray.
    for (let i = -6; i < view.to - view.from; i++) {
      const plane = i < 0 ? this.frustum.planes[i + 6]! : this.planes[view.from + i]!;
      const near = reach(plane, box) + margin;
      const along = plane.normal.dot(sweep);
      if (along > 0) from = Math.max(from, -near / along);
      else if (along < 0) to = Math.min(to, -near / along);
      else if (near < 0) return false;
      if (from > to) return false;
    }
    return true;
  }

  /** Project a box onto one of the two faces of a clerestory window. */
  private clears(box: THREE.Box3, sun: THREE.Vector3, face: THREE.Box3, z: number): boolean {
    const { min, max } = box;
    const a = (Math.sign(sun.z) * z - min.z) / sun.z;
    const b = (Math.sign(sun.z) * z - max.z) / sun.z;
    return max.y + sun.y * Math.max(a, b) >= face.min.y - this.slack
      && min.y + sun.y * Math.min(a, b) <= face.max.y + this.slack
      && max.x + Math.max(a * sun.x, b * sun.x) >= face.min.x - this.slack
      && min.x + Math.min(a * sun.x, b * sun.x) <= face.max.x + this.slack;
  }

  private throughWindow(box: THREE.Box3, sun: THREE.Vector3): boolean {
    if (!this.windowLight) return false;
    for (const { inner, outer } of this.frame.windows) {
      if (this.clears(box, sun, inner, -inner.max.z) && this.clears(box, sun, outer, -outer.min.z)) return true;
    }
    return false;
  }

  /** A caster east of the entrance must project through the aperture.
   * Test both jambs, including the depth of the reveal. */
  private throughEntry(box: THREE.Box3, sun: THREE.Vector3): boolean {
    if (sun.x <= 0) return false;
    const door = this.frame.portals[0]!;
    if (box.max.x < door.min.x) return false;
    for (let i = 0; i < 2; i++) {
      const x = i === 0 ? door.min.x : door.max.x;
      const near = Math.max(0, (box.min.x - x) / sun.x);
      const far = Math.max(0, (box.max.x - x) / sun.x);
      if (box.min.y - far * sun.y > door.max.y + this.slack) return false;
      if (box.max.y - near * sun.y < door.min.y - this.slack) return false;
      if (box.min.z - Math.max(near * sun.z, far * sun.z) > door.max.z + this.slack
        || box.max.z - Math.min(near * sun.z, far * sun.z) < door.min.z - this.slack) return false;
    }
    return true;
  }

  private sunlit(box: THREE.Box3, sun: THREE.Vector3): boolean {
    if (this.throughWindow(box, sun)) return true;
    const { min, max } = box;
    // From the east, through every doorway on the way.
    if (sun.x < 1e-4) return false;
    for (const portal of this.frame.portals) {
      const near = (portal.min.x - max.x) / sun.x;
      const far = (portal.max.x - min.x) / sun.x;
      if (near <= 0) continue;
      if (max.y + sun.y * far < portal.min.y - this.slack || min.y + sun.y * near > portal.max.y + this.slack) return false;
      const z0 = Math.min(min.z + sun.z * near, min.z + sun.z * far);
      const z1 = Math.max(max.z + sun.z * near, max.z + sun.z * far);
      if (z1 < portal.min.z - this.slack || z0 > portal.max.z + this.slack) return false;
    }
    return true;
  }

  // --- The frame ------------------------------------------------------------

  /**
   * The detail level whose error stays below `limit` metres. From a level that is `held`, each threshold
   * on the way must be passed by LOD_HYSTERESIS. Without one (NONE) the answer depends on `limit` alone.
   */
  private levelFor({ errors }: Pick<Item, 'errors'>, limit: number, held: number): number {
    let level = 0;
    while (level + 1 < errors.length && errors[level + 1]! <= limit) level++;
    if (held < 0) return level;
    while (level > held && errors[level]! * (1 + LOD_HYSTERESIS) > limit) level--;
    while (level < held && errors[level + 1]! * (1 - LOD_HYSTERESIS) <= limit) level++;
    return level;
  }

  /** Whether this frame must choose its levels without regard to the last one. */
  private forgetsLevels(pixel: number): boolean {
    const cut = this.exact || this.lastPatchEnabled !== this.enabled
      || pixel > this.lodPixel * LOD_ZOOM || pixel * LOD_ZOOM < this.lodPixel
      || this.eye.distanceToSquared(this.lodEye) > LOD_JUMP * LOD_JUMP;
    this.lodEye.copy(this.eye);
    this.lodPixel = pixel;
    return cut;
  }

  private subterraneanHidden(item: Item): boolean {
    if (this.cutaway || !item.subterranean) return false;
    const { eye } = this;
    if (item.subterranean === 'huldah') {
      return eye.y > item.box.max.y + 3.0 && distXZToBox(eye, item.box) > 12 && !this.portalGraph.looksIntoHuldah(eye, item.box);
    }
    const stairX = SCALE_PIVOT_METERS[0] * (1 - this.amahScale) + amah(MOKED_STAIR.x) * this.amahScale;
    const stairZ = amah(MOKED_STAIR.z) * this.amahScale;
    return eye.y > amah(14) * this.amahScale && Math.hypot(eye.x - stairX, eye.z - stairZ) > 12 * this.amahScale;
  }

  private devirHidden(item: Item): boolean {
    if (this.cutaway || !item.devirOnly || !this.viewCount || this.views[0]!.room !== 0) return false;
    const portal = this.frame.portals.at(-1);
    if (!portal) return false;
    const { eye } = this;
    return Math.abs(eye.z) > amah(22) * this.amahScale
      || eye.y > portal.max.y + amah(8) * this.amahScale
      || eye.x < portal.min.x;
  }

  private sanctuaryInteriorHidden(item: Item): boolean {
    if (this.cutaway || !item.sanctuaryInterior || !this.viewCount || this.views[0]!.room !== 0) return false;
    const door = this.frame.portals[0];
    if (!door) return false;
    const { eye } = this;
    const dx = eye.x - door.max.x;
    const cy = (door.min.y + door.max.y) * 0.5;
    const dist = Math.hypot(dx, eye.y - cy, eye.z);
    if (dist <= Math.min(55, 114.6 * this.amahScale)) return false;
    // Beyond ~145 m (300+ amos) from the Ulam doorway — well outside the Outer East Gate — interior trim is occluded/sub-pixel.
    if (dist > 145 * this.amahScale) return true;
    return dx < 0 || Math.abs(eye.z) > dx * 0.45 || eye.y > door.max.y + dx * 0.16;
  }

  private farHidden(item: Item): boolean {
    if (this.cutaway) return false;
    if (item.porchLamp) {
      // Use one threshold for bodies and flames. Keep even a distant porch in a
      // zoomed view, and always keep the nearest 100 m at either amah standard.
      const distance = this.mount.distanceToPoint(this.eye) / this.amahScale;
      return distance > 100 && distance * this.lodPixel > 0.12 * this.detailScale;
    }
    if (item.farCullDist !== undefined && item.box.distanceToPoint(this.eye) > item.farCullDist * this.amahScale) return true;
    if (item.farOverviewCull && this.viewCount && this.views[0]!.room === 0 && this.eye.length() > 260 * this.amahScale) return true;
    return false;
  }

  /**
   * The detail level of an item in the shadow map, or NONE if its shadow stays out of sight. `held` is its level in the
   * last map. Ask for the needed and for the planned level with the same one, or a map could fall short as soon as it is drawn.
   */
  private casterLevel(item: Item, sun: THREE.Vector3, pixel: number, texel: number, margin: number, held: number): number {
    if (this.subterraneanHidden(item) || this.devirHidden(item) || this.sanctuaryInteriorHidden(item) || this.farHidden(item)) return NONE;
    const { box } = item;
    const camDist = box.distanceToPoint(this.eye);
    if (!this.cutaway && item.farShadowCull && camDist > 220 * this.amahScale) return NONE;
    // Skip sub-texel moving figure shadows from extreme aerial overview distances (> 240 m).
    if (!this.cutaway && item.moving && camDist > 240 * this.amahScale) return NONE;
    const blur = Math.max(0, camDist - margin) * pixel;
    const minWidth = this.detailScale > 1 ? Math.max(blur, texel * 0.75) : blur;
    if (item.shadowWidth < minWidth) return NONE;
    // On wide low/medium shots, skip tiny casters whose entire bounding box is narrower than ~1.6 shadow texels (sub-pixel aliasing).
    if (this.detailScale > 1 && !item.moving) {
      const span = Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z);
      if (span < texel * 1.6) return NONE;
    }
    if (item.inside && !this.sunlit(box, sun)) return NONE;
    // A closed wall already shades the room. Keep the entire shell (including
    // its roof), plus exterior casters aligned with a real opening.
    if (this.enclosed && (item.rooms === 1 || !this.shell.intersectsBox(box))
      && !this.throughWindow(box, sun) && !this.throughEntry(box, sun)) return NONE;
    const drop = Math.max(0, box.max.y - SHADOW_FLOOR) / Math.max(0.05, sun.y);
    this.sweep.copy(sun).multiplyScalar(-drop);
    if (!this.shades(box, margin)) return NONE;
    // The shadow map cannot hold more detail than its own texels.
    return this.levelFor(item, Math.max(blur, texel), held);
  }

  /**
   * Choose what to draw. Call it right before the frame. `height` is the frame height in pixels.
   * Returns true when the shadow map has to be drawn again, and false when the last one still holds.
   */
  update(camera: THREE.PerspectiveCamera, sun: THREE.Vector3, shadowTexel: number, height: number): boolean {
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    this.look();
    const enclosed = this.views[0]!.room !== 0 && this.views[this.viewCount - 1]!.room !== 0;
    // Padded room bounds include the outer shell below the floors and behind
    // the gold linings. From within, the open air and Ulam still admit court
    // masonry through the normal portal tests. Only the high windows admit it
    // in the Heichal, and the Devir has none. Cutaways keep the open view.
    const courtRooms = !enclosed || this.house !== third ? ALL_ROOMS
      : this.frustum.intersectsBox(this.clerestory) ? 0b0111 : 0b0011;
    if (enclosed !== this.enclosed) {
      this.enclosed = enclosed;
      this.onExteriorChange?.();
    }
    this.syncRoots();
    // All clerestory openings of a house have the same section. A grazing
    // ray displaced beyond the splay cannot enter even a very large batch.
    const window = this.frame.windows[0];
    this.windowLight = false;
    if (window && Math.abs(sun.z) > 1e-4) {
      const { inner, outer } = window;
      const depth = (inner.max.z - outer.min.z) / Math.abs(sun.z);
      this.windowLight = Math.abs(sun.x) * depth <= outer.max.x - inner.min.x + 2 * this.slack
        && sun.y * depth <= outer.max.y - inner.min.y + 2 * this.slack;
    }
    if (this.enclosed) {
      // Use one stable projection across connected rooms. Crossing a curtain
      // should not evict an otherwise reusable map or shift its texel grid.
      this.region.makeEmpty();
      for (let i = 1; i < this.frame.rooms.length; i++) this.region.union(this.frame.rooms[i]!);
      this.shell.copy(this.region).expandByScalar(amah(6) * this.amahScale);
      this.region.intersect(this.shadowBounds);
    }
    if (this.fitShadow && !this.region.isEmpty()) shadowTexel = this.fitShadow(this.region);
    const projY = Math.abs(camera.projectionMatrix.elements[5] ?? 0);
    const tanHalfFov = projY > 1e-4 ? 1 / projY : Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const pixel = ((2 * tanHalfFov) / Math.max(1, height)) * this.detailScale;
    const afresh = this.forgetsLevels(pixel);
    // Ground, rocks and groves are entirely outdoors. Skip the patch pass when camera & settings are unchanged.
    const bypass = !this.enabled || this.cutaway || this.exact || this.probeOverride
      || !!camera.userData.aerial || !!camera.userData.overview || !!camera.userData.roofOff
      || this.scene.children.some(child => child.visible && child.name === 'Matmoniyos Cutaway Vault');
    let geomSwapped = false;
    for (let b = 0; b < this.patches.length; b++) {
      const batch = this.patches[b]!;
      const meta = batch.meta;
      if (!meta) continue;
      const trisArr = meta.getLevelTris ? meta.getLevelTris() : meta.levelTris;
      let sig = trisArr.length;
      for (let k = 0; k < trisArr.length; k++) sig = (sig * 131 + (trisArr[k]! | 0)) | 0;
      const pc = meta.patchCounts;
      for (let k = 0; k < pc.length; k++) sig = (sig * 31 + (pc[k]! | 0)) | 0;
      if (sig !== batch.lastTrisSig) { batch.lastTrisSig = sig; geomSwapped = true; }
    }
    let itemTriSig = 0;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i]!;
      if (it.seen === NONE) continue;
      const list = it.levels[it.seen];
      if (!list) continue;
      for (let m = 0; m < list.length; m++) {
        const mesh = list[m]! as THREE.Mesh;
        itemTriSig = (itemTriSig * 31 + (mesh.geometry?.id ?? 0) + geometryTriangles(mesh)) | 0;
      }
    }
    if (itemTriSig !== this.lastItemTriSig) { this.lastItemTriSig = itemTriSig; geomSwapped = true; }
    const patchesDirty = this.stale || this.budgetDirty || geomSwapped
      || this.lastExact !== this.exact || this.lastBypass !== bypass
      || this.lastPatchPixel !== pixel
      || this.lastPatchEnabled !== this.enabled
      || this.lastPatchCount !== this.patches.length
      || !this.matrix.equals(this.lastPatchMatrix);
    if (patchesDirty) {
      this.budgetDirty = false;
      this.lastBypass = bypass;
      this.updateCells(camera, bypass);
      this.lastPatchMatrix.copy(this.matrix);
      this.lastPatchPixel = pixel;
      this.lastPatchEnabled = this.enabled;
      this.lastPatchCount = this.patches.length;
    }
    // patchesDirty includes the view-projection, pixel size, enabled, and
    // explicit invalidation (including root, cutaway and era changes).
    const changed = patchesDirty || this.exact || this.lastExact
      || this.lastScale !== this.amahScale || this.lastDetailScale !== this.detailScale
      || this.lastTexel !== shadowTexel || !this.lastSun.equals(sun);
    this.lastSun.copy(sun);
    this.lastTexel = shadowTexel;
    this.lastScale = this.amahScale;
    this.lastDetailScale = this.detailScale;
    this.lastExact = this.exact;
    const items = changed ? this.items : this.movingItems;
    if (!this.enabled || this.exact) {
      for (const item of items) if (item.ornaments) for (const batch of item.ornaments) batch?.select();
    }
    if (!this.enabled) {
      for (const item of items) { item.seen = 0; item.planned = 0; item.drawn = NONE; }
      this.allocatePatchBudgets(pixel, afresh);
    let postSig = 0;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i]!;
      if (it.seen === NONE) continue;
      const list = it.levels[it.seen];
      if (!list) continue;
      for (let m = 0; m < list.length; m++) {
        const mesh = list[m]! as THREE.Mesh;
        postSig = (postSig * 31 + (mesh.geometry?.id ?? 0) + geometryTriangles(mesh)) | 0;
      }
    }
    this.lastItemTriSig = postSig;
      this.showSeen(items);
      this.stale = false;
      return true;
    }
    let due = this.stale;
    let close = false;
    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      const { box } = item;
      const visible = !item.casts || standing(item.anchor);
      if (item.live) {
        // Figures keep their own boxes, some in world and some in canonical metres. At another scale cover both,
        // and call a figure inside only when both readings put it inside: never cull a figure that may be in view.
        const { live } = item;
        box.copy(live);
        let inside = !live.isEmpty() && this.frame.inside.containsPoint(live.getCenter(movingCenter));
        if (this.amahScale !== 1 && !live.isEmpty()) {
          const drawn = templeBoxToWorld(live, this.amahScale, this.scratch);
          // The reading that holds the figure where it stands decides. Only when neither or both do, cover both.
          movingCenter.setFromMatrixPosition(item.anchor.matrixWorld);
          const asWorld = live.containsPoint(movingCenter);
          const asCanonical = drawn.containsPoint(movingCenter);
          if (asCanonical && !asWorld) {
            box.copy(drawn);
            inside = this.frame.inside.containsPoint(drawn.getCenter(movingCenter));
          } else if (asCanonical === asWorld) {
            box.union(drawn);
            inside &&= this.frame.inside.containsPoint(drawn.getCenter(movingCenter));
          }
        }
        item.inside = inside;
      } else if (item.moving) item.inside = !box.isEmpty() && this.frame.inside.containsPoint(box.getCenter(movingCenter));
      const away = box.distanceToPoint(this.eye);
      if (item.holdsShape) {
        // On the way in the finer copy comes at its distance and not later. On the way out it stays a little longer.
        const stray = (away * NEAR_STRAY) / this.amahScale;
        item.coarsest = Math.min(this.levelFor(item, stray, NONE), this.levelFor(item, stray, afresh ? NONE : item.coarsest));
      }
      // A non-casting effect can be switched on by its controller after this
      // pass (e.g. daylight returning). Its mask records spatial demand only.
      item.seen = visible && item.levels[0]!.length && !this.subterraneanHidden(item) && !this.devirHidden(item) && !this.sanctuaryInteriorHidden(item) && !this.farHidden(item)
        && this.seesBox(box, item.inside, item.courtMasonry ? item.rooms & courtRooms : item.rooms) && this.seesCell(box, item)
        ? (item.errors.length === 1 ? 0 : Math.min(this.lastLevel(item), this.levelFor(item, away * pixel, afresh ? NONE : item.seen))) : NONE;
      if (item.ornaments && !this.exact && item.seen !== NONE) {
        const batch = item.ornaments[item.seen];
        batch?.select(this.seesOrnament);
        if (batch?.mesh.count === 0) item.seen = NONE;
      }
      item.needed = visible && item.casts ? this.casterLevel(item, sun, pixel, shadowTexel, 0, afresh ? NONE : item.drawn) : NONE;
      if (item.drawn !== NONE && !visible) due = true;
      if (item.needed === NONE) continue;
      // A finer copy than needed is as good, but only the same copy gives the same pixels.
      if (item.drawn === NONE || (this.exact ? item.drawn !== item.needed : item.drawn > item.needed)) due = true;
      if (!item.moving) continue;
      if (this.exact || item.drawnAt.distanceToSquared(box.min) > 1e-4 || item.drawnParts !== partsOf(item.anchor)) due = true;
      close ||= box.distanceToPoint(this.eye) < NEAR_SHADOW;
    }
    this.allocatePatchBudgets(pixel, afresh);
    let postSig = 0;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i]!;
      if (it.seen === NONE) continue;
      const list = it.levels[it.seen];
      if (!list) continue;
      for (let m = 0; m < list.length; m++) {
        const mesh = list[m]! as THREE.Mesh;
        postSig = (postSig * 31 + (mesh.geometry?.id ?? 0) + geometryTriangles(mesh)) | 0;
      }
    }
    this.lastItemTriSig = postSig;
    this.showSeen(items);
    const others = this.othersInScene();
    const strangersChanged = others !== this.others;
    if (strangersChanged) due = true;
    this.others = others;
    // Whoever is not in the set moves unseen by it, so keep up with them in the same way.
    if (due && (this.stale || strangersChanged)) this.findStrangers();
    for (let i = 0; i < this.strangers.length && !close; i++) {
      const figure = this.strangers[i]!;
      close = standing(figure) && marksOf(figure).worldBounds!.distanceToPoint(this.eye) < NEAR_SHADOW;
    }
    this.age++;
    if (close && this.age >= (this.detailScale > 1 ? SHADOW_INTERVAL * 2 : SHADOW_INTERVAL)) due = true;
    if (!due) return false;

    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      item.planned = this.exact || item.needed === 0 || !item.casts || !standing(item.anchor)
        ? item.needed : this.casterLevel(item, sun, pixel, shadowTexel, this.views[0]!.room ? 0.6 : SHADOW_MARGIN, afresh ? NONE : item.drawn);
      item.drawn = item.planned;
      if (!item.moving) continue;
      item.drawnAt.copy(item.box.min);
      item.drawnParts = partsOf(item.anchor);
    }
    this.stale = false;
    this.age = 0;
    return true;
  }

  private runBudgetBucket(bucket: LodPriorityBucket, cap: number, candCount: number, afresh: boolean): number {
    let len = 0;
    for (let i = 0; i < candCount; i++) if (this.candBucket[i] === bucket) this.candOrder[len++] = i;
    if (!len) return 0;
    sortDescByScore(this.candOrder, this.candScore, len);
    let used = 0;
    for (let k = 0; k < len; k++) {
      const idx = this.candOrder[k]!;
      const batch = this.patches[this.candBatchIdx[idx]!]!;
      const meta = batch.meta!;
      const p = this.candPatch[idx]!;
      const coarsest = batch.errors.length - 1;
      const trisArr = meta.getLevelTris ? meta.getLevelTris() : meta.levelTris;
      const insts = meta.patchCounts[p] ?? 1;
      const cTris = (trisArr[coarsest] ?? 0) * insts;
      if (used + cTris > cap) this.candAssigned[idx] = NONE;
      else { this.candAssigned[idx] = coarsest; used += cTris; }
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let k = 0; k < len; k++) {
        const idx = this.candOrder[k]!;
        const batch = this.patches[this.candBatchIdx[idx]!]!;
        const meta = batch.meta!;
        const p = this.candPatch[idx]!;
        const desired = this.candDesired[idx]!;
        let cur = this.candAssigned[idx]!;
        if (cur === NONE || cur <= desired) continue;
        const trisArr = meta.getLevelTris ? meta.getLevelTris() : meta.levelTris;
        const insts = meta.patchCounts[p] ?? 1;
        if (pass === 0) {
          if (afresh || this.exact || !batch.cooldowns![p]!) continue;
          const prev = this.candPrev[idx]!;
          if (prev < desired || prev >= cur) continue;
          const delta = ((trisArr[prev] ?? 0) - (trisArr[cur] ?? 0)) * insts;
          if (used + delta <= cap) { this.candAssigned[idx] = prev; used += delta; }
        } else {
          while (cur > desired) {
            const delta = ((trisArr[cur - 1] ?? 0) - (trisArr[cur] ?? 0)) * insts;
            if (used + delta > cap) break;
            used += delta;
            cur--;
          }
          this.candAssigned[idx] = cur;
        }
      }
    }
    for (let k = 0; k < len; k++) {
      const idx = this.candOrder[k]!;
      const bi = this.candBatchIdx[idx]!;
      const batch = this.patches[bi]!;
      const p = this.candPatch[idx]!;
      const prev = this.candPrev[idx]!;
      const next = this.candAssigned[idx]!;
      const desired = this.candDesired[idx]!;
      if (next === desired && desired === 0) this.allocPromoted++;
      else if (next > desired || next === NONE) this.allocDemoted++;
      if (prev !== next) {
        batch.levels[p] = next;
        this.changedFlags[bi] = 1;
        if (batch.cooldowns && !afresh && !this.exact) batch.cooldowns[p] = LOD_BUDGET_COOLDOWN;
      }
    }
    return used;
  }

  /** The coarsest level that may stand for this item from here. */
  private lastLevel({ holdsShape, coarsest, levels }: Item): number {
    return holdsShape ? coarsest : levels.length - 1;
  }

  /** Whether the budget may leave this item out of the frame. */
  private maySpare({ budgetRole, box }: Item): boolean {
    // From the middle of the mount its western wall covers the street at the foot of that wall.
    if (budgetRole === 'street') return this.eye.length() < 70;
    return (budgetRole === 'clutter' || !this.enclosed) && box.distanceToPoint(this.eye) > (SPARE_FROM[budgetRole] ?? Infinity);
  }

  /** `most` is the cap itself. `budget` is a little less when trees are in view. */
  private trimItemsToBudget(budget: number, skylineShare: number, most: number): number {
    const items = this.items;
    const n = items.length;
    if (n > this.itemCap) {
      this.itemCap = Math.max(n, Math.max(64, this.itemCap * 2));
      this.itemOrder = new Int32Array(this.itemCap);
      this.itemScore = new Float32Array(this.itemCap);
      this.itemTris = new Int32Array(this.itemCap);
    }
    let total = 0;
    let visCount = 0;
    for (let i = 0; i < n; i++) {
      const it = items[i]!;
      if (it.seen === NONE) continue;
      let t = 0;
      const list = it.levels[it.seen];
      if (list) for (let m = 0; m < list.length; m++) t += geometryTriangles(list[m]!);
      this.itemTris[i] = t;
      total += t;
      if (t > 0) {
        const dist = it.box.distanceToPoint(this.eye);
        const r = Math.max(0.5, it.box.min.distanceTo(it.box.max) * 0.5);
        // Priority 1: Always protect the Sanctuary & Temple platform architecture across ALL eras
        // (Bayis Shlishi, Bayis Sheni, Ezra, Bayis Rishon, Mishkan, Shiloh, Givon, Present Day).
        // Batches of the outer city (`skyline` and `clutter`) clamp their AABB radius so a 600 m city shell never
        // outscores the Beis HaMikdash itself; outdoor distant interior filigree sheds first.
        const role = it.budgetRole;
        const isInteriorDetail = (role === 'interior' || role === 'hidden') && !this.enclosed && dist > 40;
        const isSanctuaryHero = role === 'sacred';
        this.itemOrder[visCount] = i;
        if (isSanctuaryHero) {
          this.itemScore[i] = 1e7 + Math.min(r, 120) * 100 - dist;
        } else if (isInteriorDetail) {
          this.itemScore[i] = (r * r * 0.05) / Math.max(4, dist * dist);
        } else if (role === 'skyline' || role === 'clutter') {
          const cr = Math.min(r, 28);
          this.itemScore[i] = (cr * cr) / Math.max(16, dist * dist) * (role === 'clutter' ? 0.01 : 1);
        } else {
          const nr = Math.min(r, 60);
          const weight = it.inside ? 24 : (r > 18 ? 6 : r > 8 ? 2.5 : 1);
          this.itemScore[i] = 1000 + (nr * nr * weight) / Math.max(4, dist * dist);
        }
        visCount++;
      }
    }
    if (!this.enabled || total <= budget || visCount === 0) return total;
    // Sort descending by visual importance so least-important items are at the tail [visCount - 1 .. 0].
    sortDescByScore(this.itemOrder, this.itemScore, visCount);
    // Pass 1: Demote multi-level items to coarser LODs first (preserving silhouettes with zero disappearances), but none that would tear near by.
    for (let k = visCount - 1; k >= 0 && total > budget; k--) {
      const idx = this.itemOrder[k]!;
      const it = items[idx]!;
      const maxLvl = this.lastLevel(it);
      if (it.seen >= maxLvl) continue;
      let curTris = this.itemTris[idx]!;
      while (it.seen < maxLvl && total > budget) {
        const nextLvl = it.seen + 1;
        if (it.ornaments && !this.exact) it.ornaments[nextLvl]?.select(this.seesOrnament);
        const list = it.levels[nextLvl];
        let nextTris = 0;
        if (list) for (let m = 0; m < list.length; m++) nextTris += geometryTriangles(list[m]!);
        it.seen = nextLvl;
        total += nextTris - curTris;
        curTris = nextTris;
        this.itemTris[idx] = curTris;
        this.allocDemoted++;
      }
    }
    // Pass 2: still over the cap, so leave out what nobody misses from afar. The rest stays even if the total passes the cap: on a
    // phone this pass once took the horns and the fire of the Mizbeach, the bodies of the watchmen, the korban and all of Yerushalayim.
    let skyline = 0;
    // What has to stay beside the city.
    let firm = 0;
    for (let k = 0; k < visCount; k++) {
      const idx = this.itemOrder[k]!;
      if (items[idx]!.budgetRole === 'skyline') skyline += this.itemTris[idx]!;
      else if (!this.maySpare(items[idx]!)) firm += this.itemTris[idx]!;
    }
    for (let k = 2 * visCount - 1; k >= 0 && total > budget; k--) {
      const idx = this.itemOrder[k % visCount]!;
      const it = items[idx]!;
      const curTris = this.itemTris[idx]!;
      if (it.seen === NONE || curTris <= 0) continue;
      // The first round is for a single part of the city that takes more than twice the share of all of it and passes the cap, whatever else goes.
      const huge = k >= visCount;
      if (it.budgetRole === 'skyline') {
        // The city keeps its share of the cap. Of what it has beyond that the farthest goes first, but never a part that the share needs.
        if (huge ? curTris <= 2 * skylineShare || firm + curTris <= most : skyline - curTris < skylineShare) continue;
        skyline -= curTris;
      } else if (huge || !this.maySpare(it)) continue;
      it.seen = NONE;
      total -= curTris;
      this.itemTris[idx] = 0;
      this.allocDemoted++;
    }
    return total;
  }

  private allocatePatchBudgets(pixel: number, afresh: boolean): void {
    const totalCap = this.xrPresenting ? TRIANGLE_BUDGETS.xr : TRIANGLE_BUDGETS[this.budgetTier];
    let totalPatches = 0;
    const batchCount = this.patches.length;
    for (let b = 0; b < batchCount; b++) totalPatches += this.patches[b]!.patches.length;
    this.ensureCandCap(totalPatches);
    if (batchCount > this.changedFlags.length) this.changedFlags = new Uint8Array(Math.max(64, batchCount * 2));
    this.changedFlags.fill(0, 0, batchCount);
    const halfHyst = LOD_BUDGET_HYSTERESIS * 0.5;
    let candCount = 0;
    let protectedTris = 0;
    for (let b = 0; b < batchCount; b++) {
      const batch = this.patches[b]!;
      const { meta, cooldowns } = batch;
      if (cooldowns && (afresh || this.exact)) cooldowns.fill(0);
      const isProtected = Boolean(meta?.protected);
      const trisArr = meta ? (meta.getLevelTris ? meta.getLevelTris() : meta.levelTris) : undefined;
      for (let i = 0; i < batch.patches.length; i++) {
        const { box, spheres } = batch.patches[i]!;
        const prev = batch.levels[i]!;
        const dist = box.distanceToPoint(this.eye);
        let level = !this.enabled ? 0
          : this.seesBox(box, false, 1) && this.seesCell(box)
            ? this.levelFor(batch, dist * pixel, afresh ? NONE : prev)
            : NONE;
        if (cooldowns && cooldowns[i]! > 0 && !afresh && !this.exact) cooldowns[i]!--;
        if (level !== NONE && meta?.maxDistances) {
          const lastLvl = batch.errors.length - 1;
          const s0 = spheres[0]!;
          const cutDist = s0.radius > 2.5 ? s0.center.distanceTo(this.eye) : dist;
          const canHyst = !afresh && !this.exact && prev >= 0;
          while (level < lastLvl && level < meta.maxDistances.length) {
            const baseCut = meta.maxDistances[level]!;
            const thresh = canHyst
              ? (prev <= level ? baseCut * (1 + halfHyst) : baseCut * (1 - halfHyst))
              : baseCut;
            if (cutDist > thresh) level++;
            else break;
          }
          if (canHyst && cooldowns && cooldowns[i]! > 0 && level !== prev && prev <= lastLvl) {
            // Hold previous level while cooldown is active unless far outside the band.
            const holdCut = prev < meta.maxDistances.length ? meta.maxDistances[prev]! * (1 + LOD_BUDGET_HYSTERESIS) : Infinity;
            if (cutDist <= holdCut) level = prev;
          }
        }
        if (level !== NONE && !this.frustum.intersectsSphere(spheres[level]!)) level = NONE;
        if (!meta || !this.enabled) {
          if (prev !== level) { batch.levels[i] = level; this.changedFlags[b] = 1; }
          continue;
        }
        if (level === NONE) {
          if (prev !== NONE) { batch.levels[i] = NONE; this.changedFlags[b] = 1; }
          continue;
        }
        if (isProtected) {
          // Always keep protected ground terrain visible; never drop ground under tight caps.
          if (prev !== level) { batch.levels[i] = level; this.changedFlags[b] = 1; }
          protectedTris += (trisArr![level] ?? 0) * (meta.patchCounts[i] ?? 1);
          continue;
        }
        const idx = candCount++;
        this.candBatchIdx[idx] = b;
        this.candPatch[idx] = i;
        this.candDesired[idx] = level;
        this.candPrev[idx] = prev;
        this.candBucket[idx] = meta.bucket;
        const r = Math.max(0.5, spheres[0]!.radius);
        let score = (r * r) / Math.max(4, dist * dist);
        if (!afresh && !this.exact && prev >= 0) score *= prev <= level ? 1 + LOD_BUDGET_HYSTERESIS : 1 - LOD_BUDGET_HYSTERESIS;
        this.candScore[idx] = score;
      }
    }
    const sanctuaryReserve = Math.round(totalCap * 0.58);
    const skylineReserve = Math.round(totalCap * SKYLINE_SHARE);
    this.allocPromoted = 0;
    this.allocDemoted = 0;
    // Trees far off cost 2 to 8 triangles each. Keep a little for them, or the hills go bare as soon as the Temple alone fills the cap.
    const treeReserve = candCount > 0 ? Math.round(totalCap * 0.04) : 0;
    const itemBudget = Math.max(0, totalCap - protectedTris - treeReserve);
    const baseUsed0 = protectedTris + this.trimItemsToBudget(itemBudget, skylineReserve, totalCap - protectedTris);
    const cap0 = Math.max(0, totalCap - baseUsed0);
    const used0 = baseUsed0 + this.runBudgetBucket(0, cap0, candCount, afresh);
    const surplus0 = Math.max(0, sanctuaryReserve - used0);
    const left1 = used0 > totalCap ? treeReserve : totalCap - used0;
    const used1 = this.runBudgetBucket(1, Math.max(0, Math.min(left1, skylineReserve + Math.round(surplus0 * 0.72))), candCount, afresh);
    const used2 = this.runBudgetBucket(2, Math.max(0, totalCap - used0 - used1), candCount, afresh);
    for (let b = 0; b < batchCount; b++) {
      if (!this.changedFlags[b]) continue;
      this.changedFlags[b] = 0;
      this.patches[b]!.compact(this.patches[b]!.levels);
    }
    const s = this.budgetStats;
    s.tier = this.budgetTier; s.xr = this.xrPresenting; s.totalCap = totalCap;
    s.usedByBucket[0] = used0; s.usedByBucket[1] = used1; s.usedByBucket[2] = used2;
    s.usedTotal = used0 + used1 + used2; s.promotedPatches = this.allocPromoted; s.demotedPatches = this.allocDemoted;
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
    this.collectStrangers(this.scene);
  }

  private collectStrangers(object: THREE.Object3D): void {
    if (!object.visible || this.roots.has(object)) return;
    if (marksOf(object).worldBounds) this.strangers.push(object);
    else for (const child of object.children) this.collectStrangers(child);
  }

  /** Re-run `eligible()` on all registered items (e.g. after a runtime quality change flips `castShadow`). */
  refreshCasters(): void {
    for (const group of this.groups) for (const item of group.items) {
      let casts = false;
      for (let k = 0; k < item.levels.length; k++) {
        const meshes = item.levels[k]!;
        for (let m = 0; m < meshes.length; m++) {
          const obj = meshes[m]!;
          if ((obj as THREE.Mesh).isMesh && this.eligible(obj as THREE.Mesh)) casts = true;
        }
      }
      for (let m = 0; m < item.casters.length; m++) {
        const obj = item.casters[m]!;
        if ((obj as THREE.Mesh).isMesh && this.eligible(obj as THREE.Mesh)) casts = true;
      }
      item.casts = casts;
    }
    this.invalidateShadows();
  }

  /**
   * Compute world-space Heichal & Devir CubeCamera probe centers and the surrounding
   * Sanctuary shadow shell for the active era and amah standard.
   */
  getSanctuaryProbePositions(): { heichal: THREE.Vector3; devir: THREE.Vector3; shell: THREE.Box3 } {
    const rooms = this.frame.rooms;
    const heichalBox = rooms[Math.max(1, rooms.length - 2)]!;
    const devirBox = rooms[rooms.length - 1]!;
    const floorAmos = this.eraId === 'bayis_shlishi'
      ? 10
      : (this.eraId === 'bayis_sheni' || this.eraId === 'bayis_sheni_ezra')
        ? 22
        : 0;
    const floorY = amah(floorAmos) * this.amahScale;
    const hHeight = Math.max(2.4, heichalBox.max.y - floorY);
    const dHeight = Math.max(2.4, devirBox.max.y - floorY);
    const hEye = floorY + Math.min(3.2 * this.amahScale, hHeight * 0.45);
    const dEye = floorY + Math.min(3.2 * this.amahScale, dHeight * 0.45);
    const heichal = new THREE.Vector3(
      (heichalBox.min.x + heichalBox.max.x) * 0.5,
      hEye,
      (heichalBox.min.z + heichalBox.max.z) * 0.5,
    );
    // Stand slightly east of the Devir midpoint so the probe clears the Aron and faces both Aron and Paroches.
    const devir = new THREE.Vector3(
      THREE.MathUtils.lerp(devirBox.min.x, devirBox.max.x, 0.62),
      dEye,
      (devirBox.min.z + devirBox.max.z) * 0.5,
    );
    const shell = new THREE.Box3();
    for (let i = 1; i < rooms.length; i++) shell.union(rooms[i]!);
    shell.expandByScalar(amah(6) * this.amahScale);
    return { heichal, devir, shell };
  }

  /**
   * Temporarily override portal/layer culling so standing LOD-0 meshes remain visible
   * during CubeCamera reflection probe captures (including inside `bindShadowMap`'s restore hook).
   */
  withProbeVisibility<T>(fn: () => T): T {
    this.syncRoots();
    // Probe rendering selects level zero, regardless of the viewer's LOD.
    const restore: (() => void)[] = [];
    for (const item of this.items) {
      const undo = item.ornaments?.[0]?.expose();
      if (undo) restore.push(undo);
    }
    const prev = this.probeOverride;
    this.probeOverride = true;
    this.showSeen();
    try {
      return fn();
    } finally {
      for (const undo of restore) undo();
      this.probeOverride = prev;
      this.restoreLayers();
    }
  }

  /**
   * Temporarily tag standing LOD-0/caster meshes intersecting `nearBox` onto Layer 2
   * so the WebGL2 near-focus shadow pass renders only nearby casters without altering Layer 0 visibility.
   * Returns whether any moving caster or stranger fell inside `nearBox`.
   */
  withNearShadowCasters(nearBox: THREE.Box3, fn: () => void): boolean {
    const NEAR_BIT = 1 << 2;
    const touched: THREE.Object3D[] = [];
    const attached: THREE.InstancedMesh[] = [];
    let hasMoving = false;
    const addMesh = (obj: THREE.Object3D) => {
      if (!(obj as THREE.Mesh).isMesh || !(obj as THREE.Mesh).castShadow) return;
      const proxy = this.mixed.get(obj as THREE.InstancedMesh);
      if (proxy && ornaments.has(obj as THREE.InstancedMesh)) {
        proxy.matrixWorld.copy(obj.matrixWorld);
        obj.children.push(proxy);
        attached.push(obj as THREE.InstancedMesh);
        obj = proxy;
      }
      if ((obj.layers.mask & NEAR_BIT) === 0) {
        obj.layers.mask |= NEAR_BIT;
        touched.push(obj);
      }
    };
    const { items } = this;
    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      if (!item.casts || !standing(item.anchor) || !item.box.intersectsBox(nearBox)) continue;
      if (item.moving) hasMoving = true;
      const lod0 = item.levels[0];
      if (lod0) for (let m = 0; m < lod0.length; m++) addMesh(lod0[m]!);
      for (let m = 0; m < item.casters.length; m++) addMesh(item.casters[m]!);
    }
    for (const { root, shadowBatch } of this.groups) {
      if (shadowBatch && standing(root)) {
        shadowBatch.compact(NEAR_BIT);
        touched.push(shadowBatch.mesh);
      }
    }
    for (let i = 0; i < this.strangers.length; i++) {
      const figure = this.strangers[i]!;
      const b = marksOf(figure).worldBounds;
      if (!standing(figure) || !b || !b.intersectsBox(nearBox)) continue;
      hasMoving = true;
      figure.traverse((o) => addMesh(o));
    }
    try {
      fn();
    } finally {
      for (let i = 0; i < touched.length; i++) touched[i]!.layers.mask &= ~NEAR_BIT;
      for (const mesh of attached) {
        const index = mesh.children.indexOf(this.mixed.get(mesh)!);
        if (index >= 0) mesh.children.splice(index, 1);
      }
    }
    return hasMoving;
  }

  /** Draw what the camera sees and nothing else of the set. */
  private showSeen(items = this.items): void {
    if (this.probeOverride) {
      for (let i = 0; i < items.length; i++) {
        const { anchor, levels, casters } = items[i]!;
        const on = standing(anchor);
        for (let k = 0; k < levels.length; k++) mask(levels[k]!, on && k === 0 ? ON : OFF);
        mask(casters, OFF);
      }
      return;
    }
    for (let i = 0; i < items.length; i++) {
      const { levels, casters, seen } = items[i]!;
      for (let k = 0; k < levels.length; k++) mask(levels[k]!, k === seen ? ON : OFF);
      mask(casters, OFF);
    }
  }

  private showCasters(): void {
    for (const [mesh, shape] of farShadowShapes) {
      if (!mesh.castShadow || !mesh.visible || this.reshaped.has(mesh)) continue;
      this.reshaped.set(mesh, mesh.geometry);
      mesh.geometry = shape();
    }
    const { items } = this;
    if (this.probeOverride) {
      for (let i = 0; i < items.length; i++) {
        const { anchor, levels, casters, casts } = items[i]!;
        const active = casts && standing(anchor);
        for (let k = 0; k < levels.length; k++) mask(levels[k]!, active && k === 0 ? ON : OFF);
        mask(casters, active ? ON : OFF);
      }
      for (const { root, shadowBatch } of this.groups) {
        if (shadowBatch && standing(root)) shadowBatch.compact();
      }
      for (const [mesh, proxy] of this.mixed) {
        if (mesh.layers.mask !== ON || !standing(mesh)) continue;
        mesh.layers.mask = OFF;
        proxy.matrixWorld.copy(mesh.matrixWorld);
        mesh.children.push(proxy);
      }
      return;
    }
    for (let i = 0; i < items.length; i++) {
      const { levels, casters, planned } = items[i]!;
      for (let k = 0; k < levels.length; k++) mask(levels[k]!, k === planned ? ON : OFF);
      mask(casters, planned === NONE ? OFF : ON);
    }
    for (const { root, shadowBatch } of this.groups) {
      if (shadowBatch && standing(root)) shadowBatch.compact();
    }
    for (const [mesh, proxy] of this.mixed) {
      if (mesh.layers.mask !== ON || !standing(mesh)) continue;
      mesh.layers.mask = OFF;
      proxy.matrixWorld.copy(mesh.matrixWorld);
      mesh.children.push(proxy);
    }
  }
}

function mask(meshes: readonly THREE.Object3D[], layers: number): void {
  for (let i = 0; i < meshes.length; i++) {
    const m = meshes[i]!;
    m.layers.mask = (m.layers.mask & (1 << 2)) | layers;
  }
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

function distXZToBox(p: THREE.Vector3, b: THREE.Box3): number {
  const dx = Math.max(b.min.x - p.x, 0, p.x - b.max.x);
  const dz = Math.max(b.min.z - p.z, 0, p.z - b.max.z);
  return Math.hypot(dx, dz);
}

/** Interior Kodesh & Devir vessel sections inside 'Sacred vessels' (never exterior Kiyor, Mizbeach HaOlah, or Kevesh). */
const SANCTUARY_VESSEL_SECTIONS = new Set([
  'Kapores cheruv',
  'Kapores cheruv facing the House',
  'Olivewood cheruv',
  'Aron HaBris',
  'Aron poles',
  'Kapores',
  'Luchos and Sefer Torah',
  'Tzintzenes HaMan',
  'Mateh Aharon',
  'Menorah',
  'Even HaMa’alos',
  'Shulchan',
  'Senifim',
  'Kanim',
  'Lechem HaPanim',
  'Bazichei Levonah',
  'Mizbeach HaZahav',
  'Karnos and hearth',
]);

const FAR_SHADOW_NAMES = /^(Ulam: (inSatin|inCarved|limestone)|ulam_steps_12: shish|Tapuach ash|Makom HaMa’arachah soot|altarWhitewash|logs)$|ketores|silverVessel/;

const FAR_SHADOW_SECTIONS = /^(ulam_steps_12|Yesod|Sovev and Makom HaMa’arachah|Kevesh|Kano|Kiyor|Tapuach)$/;

/** Shadow shells, and parts under the platform of Har HaBayis or on the inner side of the curtain. */
const FAR_OVERVIEW_NAMES = /^era-(shadow-(far|outer|south|span|interior|sheet-interior)|pureGold$|lebanonCedar-core$|altar hearth-core$|era-embers-core$|parochesBack)|^se-herodian-vaults|^cistern-8-great-sea-rock/;

const sizeScratch = new THREE.Vector3();

/** The name of the material of a mesh. The WebGPU bridge adds ` [TSL]` to it, and both renderers have to make the same choices. */
const materialName = (object: THREE.Object3D): string => ((object as THREE.Mesh).material as THREE.Material | undefined)?.name?.replace(' [TSL]', '') ?? '';

/** Whether the object, or a group that holds it, has a name of this kind. */
function isWithin(object: THREE.Object3D | null, name: RegExp): boolean {
  for (let at = object; at; at = at.parent) if (name.test(at.name)) return true;
  return false;
}

/** Cull tiny sub-pixel spouts, incense, small silver vessels, and the rock-cut tunnel under Ir David beyond 160 m (333 amos). */
function classifyFarCullDist(object: THREE.Object3D): number | undefined {
  return /ketores|silverVessel/.test(materialName(object)) || isWithin(object, /Dadim|^ketores|^Chizkiyahu’s Tunnel$/) ? 160 : undefined;
}

/** Skip individual small/interior shadow depth draws during distant exterior overviews (> 220 m). */
function classifyFarShadowCull(object: THREE.Object3D): boolean {
  return FAR_SHADOW_NAMES.test(object.name) || FAR_SHADOW_NAMES.test(materialName(object)) || isWithin(object, FAR_SHADOW_SECTIONS);
}

/** Skip occluded interior / far-bucket shadow / sub-pixel surface draws during wide aerial overviews (> 260 m from center). */
function classifyFarOverviewCull(object: THREE.Object3D, box: THREE.Box3): boolean {
  const name = object.name;
  if (FAR_OVERVIEW_NAMES.test(name)) return true;
  const matName = materialName(object);
  // The fire of the Mizbeach and its scorched bed are 15 m wide. Without them the top of the Mizbeach turns from black to tan as the camera draws back.
  if (matName === 'Makom HaMa’arachah soot' || isWithin(object, /^altar-fire$/)) return false;
  if (/soot|flames/.test(matName) || /flames|^soot$/.test(name)) return true;
  if (name === 'era-surface' && !box.isEmpty()) {
    box.getSize(sizeScratch);
    if (Math.max(sizeScratch.x, sizeScratch.z) < 40) return true;
  }
  return false;
}

function classifySanctuaryInterior(object: THREE.Object3D): boolean {
  if (/^Ulam: in(Gold|Bronze)$|^paroches$|: paroches$/.test(object.name)) return isWithin(object.parent, /^Ulam$|^Kodesh HaKodashim(:|$)/);
  let inVesselSection = false;
  for (let at: THREE.Object3D | null = object; at; at = at.parent) {
    if (SANCTUARY_VESSEL_SECTIONS.has(at.name)) inVesselSection = true;
    if (at.name === 'Sacred vessels') return inVesselSection;
  }
  return false;
}

/**
 * What the triangle budget may do with an item. It may draw a coarser copy of any item. It may leave out only what nobody misses from where the
 * camera is: `clutter` (crowds, stalls and lamps of the city) and `interior` (gold trim behind the walls) from afar, `street` (at the foot of the
 * western wall) from the middle of the mount, and `hidden` parts from anywhere outdoors but near by. The `skyline` (the walls and houses of
 * Yerushalayim) keeps `SKYLINE_SHARE` of the cap. All else stays in view, whatever the count: `sacred` (the Temple) and `normal` (the vessels of
 * the Azarah, flames, people, animals and any new item).
 */
type BudgetRole = 'sacred' | 'skyline' | 'clutter' | 'street' | 'interior' | 'hidden' | 'normal';
/**
 * Metres beyond which these may go. A person of the crowd is less than 11 px tall on a phone from 140 m. From the Mizbeach, 40 m away, the golden
 * vine and the doors of the Heichal are in plain view through the Ulam, but walls, doors and the platform cover a `hidden` part from there.
 */
const SPARE_FROM: Partial<Record<BudgetRole, number>> = { clutter: 140, interior: 140, hidden: 40 };
/**
 * The fittings of the closed chambers, the carving on the inner doors, the vaults and cisterns under the platform,
 * and the vessels of the Heichal. Through the open doors less than one point in a thousand of the picture shows any of them from 40 m.
 */
const HIDDEN = /(boss|rosette|palm|ring)In$|Chalifos|ketores-coals|^(copy: )?(Shulchan|Mizbeach HaZahav)$|moked-([emrt]|shaded)|azarah-|-vaults-|^cistern/;
const CITY_CLUTTER = /aliyah-laregel|pilgrim(?!-courts)|mikvaos-merged|tabernae|two-hole-covers|lamp|wick|stall|roses/i;

function classifyBudgetRole(object: THREE.Object3D, earlier: boolean): BudgetRole {
  const name = object.name;
  for (let at: THREE.Object3D | null = object; at; at = at.parent) {
    const n = at.name;
    if (HIDDEN.test(n)) return 'hidden';
    if (
      /^(jerusalem-city|herodian-(outer-city|city-landmarks)|modern-jerusalem|city-(expansion|estimated)-)/i.test(n)
      || at.userData?.cityLayer
    ) {
      return isWithin(object, CITY_CLUTTER) ? 'clutter' : 'skyline';
    }
    if (n === 'Surveyed archaeology') return 'clutter';
  }
  if (/inGold|inCarved|inCedar|inFloor/i.test(name)) return 'interior';
  if (/^(the House|Heichal|Devir|Ulam|Mizbeach|Altar|Nikanor|Gizrah|Sanctuary|Kiyor|retaining-walls|existing-herodian-)/i.test(name)) {
    return 'sacred';
  }
  if (earlier) {
    if (/distant-era-figures|lamps|soot|flames|fire|smoke/i.test(name)) return 'normal';
    if (/^era-great-street/.test(name)) return 'street';
    // The beams under the flat roof of Bayis Sheni, and the gold behind the folds of the double Paroches. The cloth itself is in view through the doors.
    if (/^era-/i.test(name)) return /^sanctuary-roof of Bayis Sheni.*Cedar|traksin.*pureGold/.test(object.parent?.name + name) ? 'hidden' : 'sacred';
    if (isWithin(object, /^sanctuary-roof of | solids$|^present_day$/)) return 'sacred';
  }
  return 'normal';
}

function classifySubterranean(object: THREE.Object3D): 'huldah' | 'moked' | undefined {
  for (let at: THREE.Object3D | null = object; at; at = at.parent) {
    // The stairs of the shaft are open to the sky, and belong to the court above.
    if (at.name === 'Huldah Double Gate open stair' || at.name === 'Huldah Triple Gate open stair') return undefined;
    if (at.name === 'Huldah Double Gate interior' || at.name === 'Huldah Triple Gate interior') return 'huldah';
    const sid = at.userData?.sourceId;
    if (sid === 'moked_mikveh_tunnel' || sid === 'sheni_beis_hatevilah') return 'moked';
    if (at.name.startsWith('moked-tunnel-') || at.name.startsWith('moked-mikveh-') || at.name.startsWith('moked-medurah-')) return 'moked';
  }
  return undefined;
}

const ALL_ROOMS = (1 << ROOMS.length) - 1;

/** The rooms that the triangles of a static thing enter, as bits. The open air always counts. */
function roomsOf(levels: Item['levels'], box: THREE.Box3, toCanonical: THREE.Matrix4 | null = null): number {
  let met = 1;
  let open = 0;
  for (let k = 1; k < ROOMS.length; k++) if (ROOMS[k]!.intersectsBox(box)) open |= 1 << k;
  if (!open) return met;
  const part = new THREE.Box3();
  const point = new THREE.Vector3();
  for (const object of levels.flat()) {
    const mesh = object as THREE.Mesh;
    const { index, attributes: { position } } = mesh.geometry;
    const isShaderMat =
      (mesh.material as THREE.ShaderMaterial).isShaderMaterial ||
      (mesh.material as THREE.Material).userData?.tslFromShader === true;
    // Copies and shader-drawn parts do not stand where their corners say.
    if ((mesh as THREE.InstancedMesh).isInstancedMesh || isShaderMat || !position) return met | open;
    const count = index?.count ?? position.count;
    for (let i = 0; i < count && open; i += 3) {
      part.makeEmpty();
      for (let k = i; k < i + 3; k++) {
        point.fromBufferAttribute(position, index ? index.getX(k) : k).applyMatrix4(mesh.matrixWorld);
        part.expandByPoint(toCanonical ? point.applyMatrix4(toCanonical) : point);
      }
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
  const isShaderMat =
    (mesh.material as THREE.ShaderMaterial).isShaderMaterial ||
    (mesh.material as THREE.Material).userData?.tslFromShader === true;
  if (isShaderMat && geometry.boundingSphere) {
    return geometry.boundingSphere.clone().applyMatrix4(mesh.matrixWorld).getBoundingBox(new THREE.Box3());
  }
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  return geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
}
