import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SOURCE_IDS } from '../data/sourceIds';
import { BASE_AMAH_METERS, toCanonicalAmos } from '../data/units';
import type { Measure } from '../data/units';
import type { MaterialLibrary } from '../materials/textures';
import type {
  ArchitecturalSpec, BranchRamp, Colonnade, Drape, EarlyEraArchitecturalSpec, EraArchitecturalSpec, HouseEraArchitecturalSpec,
  MeasureBounds, MeasureSpan, PlanRect, Slab, SpecPrimitive, SpecState, ThirdEraArchitecturalSpec, ThirdEraGate, Wall,
} from '../specs/schema';

interface Box {
  x0: number; x1: number;
  z0: number; z1: number;
  y0: number; y1: number;
}

type Footprint =
  | { shape: 'circle'; cx: number; cz: number; radius: number }
  | { shape: 'semicircle'; cx: number; cz: number; radius: number; innerRadius: number }
  | { shape: 'slope'; axis: 'x' | 'z'; from: number; to: number; fromY: number; toY: number; clampEnds?: true }
  /** A plateau falling `fall` amos over `depth` amos outward from its inner rectangle on every side. */
  | { shape: 'apron'; ix0: number; ix1: number; iz0: number; iz1: number; top: number; fall: number; depth: number }
  /** A box with a round hole through it. */
  | { shape: 'notched'; cx: number; cz: number; radius: number }
  /** A ramp along Z from (fx, fy, fz) to (hx, hy, hz) that shears in X, with a tapered junction south of its foot. */
  | { shape: 'branch'; fx: number; fy: number; fz: number; hx: number; hy: number; hz: number; width: number; pad: number; mainFootZ: number };

/** JSON-safe collider record, with optional canonical coordinates for a curved footprint or slope. */
export type CompiledSolid = Box & { noFloor?: true } & (Footprint | { shape?: undefined });
type Piece = Box & (Footprint | { shape?: undefined });
type Resolve = (measure: Measure) => number;

const resolveFor = (spec: ArchitecturalSpec): Resolve =>
  (value) => toCanonicalAmos(value, BASE_AMAH_METERS, spec.defaultUnit);
const matches = (when: SpecState | undefined, state: SpecState): boolean =>
  !when || Object.entries(when).every(([key, value]) => state[key] === value);
const interval = ([a, b]: MeasureSpan, resolve: Resolve): [number, number] => [resolve(a), resolve(b)];
const box = (bounds: MeasureBounds, resolve: Resolve): Box => {
  const [x0, x1] = interval(bounds.x, resolve);
  const [y0, y1] = interval(bounds.y, resolve);
  const [z0, z1] = interval(bounds.z, resolve);
  return { x0, x1, z0, z1, y0, y1 };
};
const along = (axis: 'x' | 'z', a0: number, a1: number, c0: number, c1: number, y0: number, y1: number): Box =>
  axis === 'x' ? { x0: a0, x1: a1, z0: c0, z1: c1, y0, y1 } : { x0: c0, x1: c1, z0: a0, z1: a1, y0, y1 };
const span = (b: Box, axis: 'x' | 'z'): [number, number] =>
  axis === 'x' ? [b.x0, b.x1] : [b.z0, b.z1];

const holesOf = (wall: Wall, resolve: Resolve) => (wall.holes ?? []).map(({ start, end, y0, y1 }) => ({
  start: resolve(start), end: resolve(end), y0: resolve(y0), y1: resolve(y1),
}));

function wallPieces(wall: Wall, resolve: Resolve): Box[] {
  const { axis } = wall;
  const bounds = box(wall.bounds, resolve);
  const [c0, c1] = span(bounds, axis === 'x' ? 'z' : 'x');
  // Subtract each rectangular opening from the remaining masonry.
  return holesOf(wall, resolve).reduce<Box[]>((pieces, hole) => pieces.flatMap((part) => {
    const [a0, a1] = span(part, axis);
    const { y0, y1 } = part;
    const start = Math.max(hole.start, a0), end = Math.min(hole.end, a1);
    const bottom = Math.max(hole.y0, y0), top = Math.min(hole.y1, y1);
    if (start >= end || bottom >= top) return [part];
    const result: Box[] = [];
    if (a0 < start) result.push(along(axis, a0, start, c0, c1, y0, y1));
    if (end < a1) result.push(along(axis, end, a1, c0, c1, y0, y1));
    if (y0 < bottom) result.push(along(axis, start, end, c0, c1, y0, bottom));
    if (top < y1) result.push(along(axis, start, end, c0, c1, top, y1));
    return result;
  }), [bounds]);
}

/** Subtract rectangles from a box in plan. */
function planPieces(bounds: Box, openings: readonly PlanRect[], resolve: Resolve): Box[] {
  return openings.reduce<Box[]>((pieces, opening) => {
    const [ox0, ox1] = interval(opening.x, resolve);
    const [oz0, oz1] = interval(opening.z, resolve);
    return pieces.flatMap((part) => {
      const x0 = Math.max(ox0, part.x0), x1 = Math.min(ox1, part.x1);
      const z0 = Math.max(oz0, part.z0), z1 = Math.min(oz1, part.z1);
      if (x0 >= x1 || z0 >= z1) return [part];
      const result: Box[] = [];
      if (part.x0 < x0) result.push({ ...part, x1: x0 });
      if (x1 < part.x1) result.push({ ...part, x0: x1 });
      if (part.z0 < z0) result.push({ ...part, x0, x1, z1: z0 });
      if (z1 < part.z1) result.push({ ...part, x0, x1, z0: z1 });
      return result;
    });
  }, [bounds]);
}

function slabPieces(slab: Slab, resolve: Resolve, collision: boolean): Piece[] {
  const bounds = box((collision && slab.collisionBounds) || slab.bounds, resolve);
  if (slab.cutout) {
    const { center: [x, z], radius } = slab.cutout;
    return [{ ...bounds, shape: 'notched', cx: resolve(x), cz: resolve(z), radius: resolve(radius) }];
  }
  return slab.openings ? planPieces(bounds, slab.openings, resolve) : [bounds];
}

function branchPiece(ramp: BranchRamp, resolve: Resolve): Piece {
  const [fx, fy, fz] = ramp.foot.map(resolve) as [number, number, number];
  const [hx, hy, hz] = ramp.head.map(resolve) as [number, number, number];
  const width = resolve(ramp.width), pad = resolve(ramp.junctionPad);
  const half = width / 2 + 0.3;
  return {
    x0: Math.min(fx, hx) - half - pad, x1: Math.max(fx, hx) + half + pad,
    z0: Math.min(fz, hz) - 0.14, z1: Math.max(fz, hz) + 1.35,
    y0: resolve(ramp.base), y1: Math.max(fy, hy),
    shape: 'branch', fx, fy, fz, hx, hy, hz, width, pad, mainFootZ: resolve(ramp.mainFootZ),
  };
}

function columnPieces(column: Colonnade, resolve: Resolve, collision: boolean): Piece[] {
  const profile = (collision && column.collision) || column;
  const radius = resolve(profile.radius);
  const [y0, y1] = interval(profile.y, resolve);
  return column.centers.map(([x, z]) => {
    const cx = resolve(x), cz = resolve(z);
    return { x0: cx - radius, x1: cx + radius, z0: cz - radius, z1: cz + radius, y0, y1, shape: 'circle', cx, cz, radius };
  });
}

function piecesOf(primitive: SpecPrimitive, resolve: Resolve, collision: boolean): Piece[] {
  switch (primitive.kind) {
    case 'anchor':
    case 'vfx':
      return [];
    case 'slab':
      return slabPieces(primitive, resolve, collision);
    case 'drape':
      return [box((collision && primitive.collisionBounds) || primitive.bounds, resolve)];
    case 'branchRamp':
      return [branchPiece(primitive, resolve)];
    case 'wall':
      return wallPieces(primitive, resolve);
    case 'colonnade':
      return columnPieces(primitive, resolve, collision);
    case 'ramp': {
      const { axis } = primitive;
      const [c0, c1] = interval(primitive.across, resolve);
      const from = resolve(primitive.from), to = resolve(primitive.to);
      const fromY = resolve(primitive.fromY), toY = resolve(primitive.toY);
      const padding = collision ? resolve(primitive.collisionEndPadding ?? { v: 0, unit: 'amah' }) : 0;
      return [{
        ...along(axis, Math.min(from, to) - padding, Math.max(from, to) + padding, c0, c1,
          resolve(primitive.base), Math.max(fromY, toY)),
        ...(padding ? { clampEnds: true as const } : {}),
        shape: 'slope', axis, from, to, fromY, toY,
      }];
    }
    case 'stairs': {
      const { layout } = primitive;
      const y0 = resolve(layout.base);
      if (layout.shape === 'straight') {
        const from = resolve(layout.from), to = resolve(layout.to);
        const [c0, c1] = interval(layout.across, resolve);
        const step = (to - from) / layout.tops.length;
        const dir = Math.sign(to - from);
        const ends = layout.depths
          ? layout.depths.reduce<number[]>((at, depth) => [...at, at[at.length - 1]! + dir * resolve(depth)], [from])
          : layout.tops.map((_, i) => from + i * step).concat(to);
        return layout.tops.map((top, i) => {
          const a = ends[i]!, b = i + 1 === layout.tops.length && !layout.depths ? to : ends[i + 1]!;
          return along(layout.axis, Math.min(a, b), Math.max(a, b), c0, c1, y0, resolve(top));
        });
      }
      if (layout.shape === 'apron') {
        const [ix0, ix1] = interval(layout.inner.x, resolve);
        const [iz0, iz1] = interval(layout.inner.z, resolve);
        const depth = resolve(layout.depth), top = resolve(layout.top);
        return [{
          x0: ix0 - depth, x1: ix1 + depth, z0: iz0 - depth, z1: iz1 + depth, y0, y1: top,
          shape: 'apron', ix0, ix1, iz0, iz1, top, fall: top - resolve(layout.bottom), depth,
        }];
      }
      const cx = resolve(layout.center[0]), cz = resolve(layout.center[1]);
      return layout.treads.map(({ radius: measure, top }, i) => {
        const radius = resolve(measure);
        const innerRadius = i === 0 ? 0 : resolve(layout.treads[i - 1]!.radius);
        return { x0: cx, x1: cx + radius, z0: cz - radius, z1: cz + radius, y0, y1: resolve(top), shape: 'semicircle', cx, cz, radius, innerRadius };
      });
    }
  }
}

function collisionPieces(primitive: SpecPrimitive, resolve: Resolve, state: SpecState): CompiledSolid[] {
  if (!primitive.collider || primitive.collider === 'none' || !matches(primitive.when, state)) return [];
  const pieces = piecesOf(primitive, resolve, true);
  return primitive.collider === 'noFloor' ? pieces.map((piece) => ({ ...piece, noFloor: true })) : pieces;
}

export function compileToSolids(spec: ArchitecturalSpec, state: SpecState = {}): CompiledSolid[] {
  const resolve = resolveFor(spec);
  return spec.primitives.flatMap((primitive) => collisionPieces(primitive, resolve, state));
}

function slopeHeight(slope: Extract<Footprint, { shape: 'slope' }>, at: number): number {
  if (slope.clampEnds) {
    const { from, to, fromY, toY } = slope;
    return THREE.MathUtils.clamp(fromY + ((toY - fromY) * (at - from)) / (to - from),
      Math.min(fromY, toY), Math.max(fromY, toY));
  }
  const t = (at - slope.from) / (slope.to - slope.from);
  return slope.fromY + t * (slope.toY - slope.fromY);
}

function branchTop(b: Extract<Footprint, { shape: 'branch' }>, base: number, x: number, z: number): number {
  const half = b.width / 2 + 0.3;
  if (z <= b.fz) {
    const t = THREE.MathUtils.clamp((b.fz - z) / (b.fz - b.hz), 0, 1);
    const cx = b.fx + (b.hx - b.fx) * t;
    if (Math.abs(x - cx) > half + (t < 0.12 ? b.pad : 0)) return -Infinity;
    return b.fy + (b.hy - b.fy) * t;
  }
  // The tapered junction that joins the main Kevesh.
  const f = THREE.MathUtils.clamp((z - b.fz) / 1.35, 0, 1);
  const cx = b.fx - Math.sign(b.hx - b.fx) * (b.width * 0.35 * f);
  if (Math.abs(x - cx) > half + b.pad) return -Infinity;
  return b.fy - ((b.fy - base) * (z - b.fz)) / Math.max(1, b.mainFootZ - b.fz);
}

/** Evaluate the top of an exported solid, including the legacy strict column perimeter. */
export function solidTop(solid: CompiledSolid, x: number, z: number): number {
  switch (solid.shape) {
    case 'apron': {
      const d = Math.max(solid.ix0 - x, x - solid.ix1, solid.iz0 - z, z - solid.iz1);
      return solid.top - (solid.fall * THREE.MathUtils.clamp(d, 0, solid.depth)) / solid.depth;
    }
    case 'notched':
      return Math.hypot(x - solid.cx, z - solid.cz) > solid.radius ? solid.y1 : -Infinity;
    case 'branch':
      return branchTop(solid, solid.y0, x, z);
    case 'circle':
      return Math.hypot(x - solid.cx, z - solid.cz) < solid.radius ? solid.y1 : -Infinity;
    case 'semicircle': {
      const r = Math.hypot(x - solid.cx, z - solid.cz);
      return x >= solid.cx && r >= solid.innerRadius && r <= solid.radius ? solid.y1 : -Infinity;
    }
    case 'slope':
      return slopeHeight(solid, solid.axis === 'x' ? x : z);
    default:
      return solid.y1;
  }
}

const validBox = (b: Box): boolean =>
  Object.values(b).every(Number.isFinite) && b.x0 < b.x1 && b.y0 < b.y1 && b.z0 < b.z1;

function intersects(a: Box, b: Piece): boolean {
  const x0 = Math.max(a.x0, b.x0), x1 = Math.min(a.x1, b.x1);
  const z0 = Math.max(a.z0, b.z0), z1 = Math.min(a.z1, b.z1);
  if (x0 >= x1 || z0 >= z1 || a.y1 <= b.y0 || a.y0 >= b.y1) return false;
  if (b.shape === 'slope') {
    const lo = b.axis === 'x' ? x0 : z0, hi = b.axis === 'x' ? x1 : z1;
    return Math.max(slopeHeight(b, lo), slopeHeight(b, hi)) > a.y0;
  }
  if (b.shape === 'notched') {
    // Clear only when the volume lies wholly within the hole.
    const farthest = Math.hypot(Math.max(Math.abs(x0 - b.cx), Math.abs(x1 - b.cx)), Math.max(Math.abs(z0 - b.cz), Math.abs(z1 - b.cz)));
    return farthest > b.radius;
  }
  if (b.shape === 'apron') {
    const d = Math.max(b.ix0 - x1, x0 - b.ix1, b.iz0 - z1, z0 - b.iz1);
    return b.top - (b.fall * THREE.MathUtils.clamp(d, 0, b.depth)) / b.depth > a.y0;
  }
  if (b.shape === 'circle' || b.shape === 'semicircle') {
    const nearest = Math.hypot(Math.max(x0 - b.cx, 0, b.cx - x1), Math.max(z0 - b.cz, 0, b.cz - z1));
    if (nearest >= b.radius) return false;
    if (b.shape === 'semicircle') {
      return Math.hypot(Math.max(Math.abs(x0 - b.cx), Math.abs(x1 - b.cx)),
        Math.max(Math.abs(z0 - b.cz), Math.abs(z1 - b.cz))) > b.innerRadius;
    }
  }
  return true;
}

export function validateSpec(spec: ArchitecturalSpec): string[] {
  const issues: string[] = [];
  const resolve = resolveFor(spec);
  if (!spec.datum.every((value) => Number.isFinite(resolve(value)))) issues.push('Invalid datum');
  const ids = new Set<string>();
  for (const primitive of spec.primitives) {
    const { id, sourceId } = primitive;
    if (!id || ids.has(id)) issues.push(`Missing or duplicate primitive id "${id}"`);
    ids.add(id);
    if (!SOURCE_IDS.has(sourceId)) issues.push(`${id}: unknown sourceId "${sourceId}"`);
    if (!primitive.material) issues.push(`${id}: missing material alias`);
    if ('bounds' in primitive && !validBox(box(primitive.bounds, resolve))) issues.push(`${id}: invalid bounds`);
    if (primitive.kind === 'slab') {
      const b = box(primitive.bounds, resolve);
      if (primitive.openings && primitive.cutout) issues.push(`${id}: a slab takes openings or a cutout, not both`);
      for (const opening of primitive.openings ?? []) {
        const [ox0, ox1] = interval(opening.x, resolve), [oz0, oz1] = interval(opening.z, resolve);
        if (!(ox0 < ox1 && oz0 < oz1 && ox0 >= b.x0 && ox1 <= b.x1 && oz0 >= b.z0 && oz1 <= b.z1)) issues.push(`${id}: invalid slab opening`);
      }
      if (primitive.cutout) {
        const { center: [x, z], radius } = primitive.cutout;
        const [cx, cz, r] = [resolve(x), resolve(z), resolve(radius)];
        // The disc must cross an edge of the slab, so that its outline is one loop.
        const reachesEdge = Math.min(cx - b.x0, b.x1 - cx, cz - b.z0, b.z1 - cz) < r;
        if (!(r > 0) || !reachesEdge) issues.push(`${id}: a slab cutout must be a disc that crosses the slab's edge`);
      }
    }
    const pieces = [...piecesOf(primitive, resolve, false), ...piecesOf(primitive, resolve, true)];
    if (pieces.some(({ x0, x1, y0, y1, z0, z1 }) => !validBox({ x0, x1, y0, y1, z0, z1 }))) {
      issues.push(`${id}: invalid primitive extent`);
    }
    switch (primitive.kind) {
      case 'anchor':
        if (!primitive.at.every((value) => Number.isFinite(resolve(value)))) issues.push(`${id}: invalid anchor position`);
        break;
      case 'wall': {
        const b = box(primitive.bounds, resolve);
        const [lo, hi] = span(b, primitive.axis);
        const holes = holesOf(primitive, resolve);
        holes.forEach(({ start, end, y0, y1 }, i) => {
          if (![start, end, y0, y1].every(Number.isFinite) || start < lo || end > hi || start >= end || y0 < b.y0 || y1 > b.y1 || y0 >= y1) {
            issues.push(`${id}: invalid portal ${i + 1}`);
          }
          if (holes.slice(0, i).some((other) => start < other.end && end > other.start && y0 < other.y1 && y1 > other.y0)) {
            issues.push(`${id}: overlapping portal ${i + 1}`);
          }
        });
        break;
      }
      case 'colonnade':
        if (!primitive.centers.length) issues.push(`${id}: no column centers`);
        break;
      case 'stairs': {
        const { layout } = primitive;
        if (!pieces.length || pieces.some((piece) => piece.shape === 'semicircle' && piece.innerRadius >= piece.radius)) {
          issues.push(`${id}: invalid stair treads`);
        }
        if (layout.shape === 'straight' && layout.depths && (layout.depths.length !== layout.tops.length ||
            Math.abs(layout.depths.reduce<number>((sum, depth) => sum + resolve(depth), 0) - Math.abs(resolve(layout.to) - resolve(layout.from))) > 1e-9)) {
          issues.push(`${id}: tread depths must match the treads and the flight's length`);
        }
        if (layout.shape === 'apron' && !(resolve(layout.depth) > 0 && resolve(layout.top) > resolve(layout.bottom) &&
            resolve(layout.bottom) >= resolve(layout.base) && Number.isInteger(layout.treads) && layout.treads > 0)) {
          issues.push(`${id}: invalid apron`);
        }
        break;
      }
      case 'branchRamp': {
        const [, fy, fz] = primitive.foot.map(resolve), [, hy, hz] = primitive.head.map(resolve);
        if (!(fz! > hz! && hy! > fy! && fy! >= resolve(primitive.base) && resolve(primitive.width) > 0 &&
            resolve(primitive.mainFootZ) >= fz!)) {
          issues.push(`${id}: invalid branch ramp`);
        }
        break;
      }
      case 'ramp':
        if (Math.min(resolve(primitive.fromY), resolve(primitive.toY)) < resolve(primitive.base)) issues.push(`${id}: ramp drops below its base`);
        break;
      case 'drape':
        if (primitive.fold) {
          const { claspY, hemEdge, claspEdge, open } = primitive.fold;
          const { y0, y1, z0, z1 } = box(primitive.bounds, resolve);
          const edges = [open * resolve(hemEdge), open * resolve(claspEdge)];
          if (!(resolve(claspY) > y0 && resolve(claspY) < y1 && edges.every((edge) => edge > z0 && edge < z1))) {
            issues.push(`${id}: invalid drape fold`);
          }
        }
        break;
    }
  }
  for (const clearance of spec.clearances ?? []) {
    const volume = box(clearance.bounds, resolve);
    if (!validBox(volume)) {
      issues.push(`${clearance.id}: invalid clearance bounds`);
      continue;
    }
    for (const primitive of spec.primitives) {
      if (!primitive.collider || primitive.collider === 'none') continue;
      const coexists = Object.entries(clearance.when ?? {}).every(([key, value]) =>
        !Object.hasOwn(primitive.when ?? {}, key) || primitive.when?.[key] === value);
      if (coexists && piecesOf(primitive, resolve, true).some((piece) => intersects(volume, piece))) {
        issues.push(`${clearance.id}: clearance obstructed by ${primitive.id}`);
      }
    }
  }
  return issues;
}

/** The caller owns the returned group and disposes it when removed from the scene. */
export class CompiledSpecGroup extends THREE.Group {
  dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.traverse((object) => {
      if (object instanceof THREE.InstancedMesh) object.dispose();
      if (!(object instanceof THREE.Mesh)) return;
      geometries.add(object.geometry);
      for (const material of [object.material].flat()) materials.add(material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    this.clear();
  }
}

type V = readonly [number, number, number];
/** A closed convex body from its quadrilateral faces, each turned to face away from the middle. */
function convexHull(faces: readonly (readonly [V, V, V, V])[]): THREE.BufferGeometry {
  const corners = faces.flat();
  const mid = new THREE.Vector3();
  for (const corner of corners) mid.add(new THREE.Vector3(...corner));
  mid.divideScalar(corners.length);
  const positions: number[] = [];
  const uvs: number[] = [];
  const [a, b, c, centre] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const face of faces) {
    for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]] as const) {
      a.set(...face[i]); b.set(...face[j]); c.set(...face[k]);
      centre.copy(a).add(b).add(c).divideScalar(3).sub(mid);
      const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
      if (normal.lengthSq() < 1e-12) continue;
      const order = normal.dot(centre) >= 0 ? [a, b, c] : [a, c, b];
      // Planar UVs in amos along the face's two other axes, as on a box.
      const [nx, ny, nz] = [Math.abs(normal.x), Math.abs(normal.y), Math.abs(normal.z)];
      for (const v of order) {
        positions.push(v.x, v.y, v.z);
        uvs.push(...(ny >= nx && ny >= nz ? [v.x, v.z] : nx >= nz ? [v.z, v.y] : [v.x, v.y]));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** The eight corners of a hexahedron, from the bottom (y0) and top (y1) of its four plan corners. */
function hexahedron(bottom: readonly V[], top: readonly V[]): THREE.BufferGeometry {
  const [b0, b1, b2, b3] = bottom as [V, V, V, V];
  const [t0, t1, t2, t3] = top as [V, V, V, V];
  return convexHull([[b0, b1, b2, b3], [t0, t1, t2, t3], [b0, b1, t1, t0], [b1, b2, t2, t1], [b2, b3, t3, t2], [b3, b0, t0, t3]]);
}

/** The plan outline of a box less a disc that crosses its edges (`validateSpec` rejects a disc wholly inside). */
function notchedOutline(piece: Box & Extract<Footprint, { shape: 'notched' }>): [number, number][] {
  const { x0, x1, z0, z1, cx, cz, radius } = piece;
  const corners: [number, number][] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const outside = ([x, z]: readonly [number, number]) => Math.hypot(x - cx, z - cz) > radius;
  const inBox = (x: number, z: number) => x >= x0 - 1e-9 && x <= x1 + 1e-9 && z >= z0 - 1e-9 && z <= z1 + 1e-9;
  const steps = 48;
  const dense: [number, number][] = corners.flatMap(([ax, az], i) => {
    const [bx, bz] = corners[(i + 1) % 4]!;
    return Array.from({ length: steps }, (_, k) => [ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps] as [number, number]);
  });
  // Start outside the circle, so that every arc has its entry.
  const first = dense.findIndex(outside);
  if (first < 0) return corners;
  const ring = [...dense.slice(first), ...dense.slice(0, first)];
  const angle = ([x, z]: readonly [number, number]) => Math.atan2(z - cz, x - cx);
  const out: [number, number][] = [];
  let entry: [number, number] | undefined;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    if (outside(p)) out.push(p);
    if (outside(p) === outside(q)) return;
    // Find where the edge meets the circle.
    let [lo, hi] = [0, 1];
    for (let n = 0; n < 40; n++) {
      const mid = (lo + hi) / 2;
      const m: [number, number] = [p[0] + (q[0] - p[0]) * mid, p[1] + (q[1] - p[1]) * mid];
      if (outside(m) === outside(p)) lo = mid; else hi = mid;
    }
    const hit: [number, number] = [p[0] + (q[0] - p[0]) * lo, p[1] + (q[1] - p[1]) * lo];
    if (outside(p)) {
      entry = hit;
      return;
    }
    // Leave the circle: trace its arc inside the box from the entry to here.
    const a0 = angle(entry!);
    let sweep = angle(hit) - a0;
    while (sweep <= 0) sweep += Math.PI * 2;
    const midway = (span: number) => [cx + radius * Math.cos(a0 + span / 2), cz + radius * Math.sin(a0 + span / 2)] as const;
    if (!inBox(...midway(sweep))) sweep -= Math.PI * 2;
    const count = Math.max(8, Math.ceil(Math.abs(sweep) / (Math.PI / 24)));
    for (let k = 0; k <= count; k++) out.push([cx + radius * Math.cos(a0 + (sweep * k) / count), cz + radius * Math.sin(a0 + (sweep * k) / count)]);
    entry = undefined;
  });
  return out;
}

function geometryOf(piece: Piece): THREE.BufferGeometry {
  const { x0, x1, y0, y1, z0, z1 } = piece;
  if (piece.shape === 'apron') {
    // A frustum: the plateau on top and the even fall to the outer edge, standing on vertical sides.
    const { ix0, ix1, iz0, iz1, top, fall } = piece;
    const foot = top - fall;
    const lower: V[] = [[x0, foot, z0], [x1, foot, z0], [x1, foot, z1], [x0, foot, z1]];
    const upper: V[] = [[ix0, top, iz0], [ix1, top, iz0], [ix1, top, iz1], [ix0, top, iz1]];
    const ground: V[] = lower.map(([x, , z]) => [x, y0, z]);
    const slopes = hexahedron(lower, upper);
    const sides = foot > y0 ? hexahedron(ground, lower) : undefined;
    if (!sides) return slopes;
    const merged = mergeGeometries([slopes, sides])!;
    slopes.dispose();
    sides.dispose();
    return merged;
  }
  if (piece.shape === 'branch') {
    const { fx, fy, fz, hx, hy, hz, width } = piece;
    const half = width / 2;
    return hexahedron(
      [[fx - half, y0, fz], [fx + half, y0, fz], [hx + half, y0, hz], [hx - half, y0, hz]],
      [[fx - half, fy, fz], [fx + half, fy, fz], [hx + half, hy, hz], [hx - half, hy, hz]],
    );
  }
  if (piece.shape === 'notched') {
    // Shape Y is world -Z after the rotation below.
    const shape = new THREE.Shape(notchedOutline(piece).map(([x, z]) => new THREE.Vector2(x, -z)));
    return new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 16 })
      .rotateX(-Math.PI / 2).translate(0, y0, 0);
  }
  if (piece.shape === 'semicircle') {
    const { innerRadius, radius, cx, cz } = piece;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, radius, -Math.PI / 2, Math.PI / 2, false);
    if (innerRadius > 0) {
      shape.lineTo(0, innerRadius);
      shape.absarc(0, 0, innerRadius, Math.PI / 2, -Math.PI / 2, true);
    }
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 13 })
      .rotateX(-Math.PI / 2).translate(cx, y0, cz);
  }
  const geometry = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate(
    (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2,
  );
  if (piece.shape === 'slope') {
    const vertices = geometry.getAttribute('position');
    for (let i = 0; i < vertices.count; i++) {
      if (vertices.getY(i) <= (y0 + y1) / 2) continue;
      const at = piece.axis === 'x' ? vertices.getX(i) : vertices.getZ(i);
      const t = THREE.MathUtils.clamp((at - piece.from) / (piece.to - piece.from), 0, 1);
      vertices.setY(i, THREE.MathUtils.lerp(piece.fromY, piece.toY, t));
    }
    geometry.computeVertexNormals();
  }
  return geometry;
}

function foldedCloth(drape: Drape & { fold: NonNullable<Drape['fold']> }, resolve: Resolve): THREE.BufferGeometry {
  const { x0, x1, y0, y1, z0, z1 } = box(drape.bounds, resolve);
  const { open, face, hemEdge, claspEdge, claspY } = drape.fold;
  const x = (x0 + x1) / 2, clasp = resolve(claspY);
  const start = open * (open > 0 ? z0 : z1), end = open * (open > 0 ? z1 : z0);
  const { lerp, smoothstep } = THREE.MathUtils;
  const geometry = new THREE.PlaneGeometry(1, 1, 240, 34);
  const positions = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i), y = lerp(y0, y1, v);
    const edge = y < clasp
      ? lerp(resolve(hemEdge), resolve(claspEdge), smoothstep(y, y0, clasp))
      : lerp(resolve(claspEdge), end, smoothstep(y, clasp, y1) ** 1.25);
    const gather = (end - edge) / (end - start) * 2;
    const depth = 0.1 + gather * 0.26 * (0.25 + 0.75 * u);
    const wave = Math.sin(u * Math.PI * 30 + Math.sin(v * 2.7) * 0.4) + 0.22 * Math.sin(u * Math.PI * 66 + v * 5);
    const roll = gather * 0.2 * smoothstep(u, 0.93, 1);
    positions.setXYZ(i, x + face * (wave * depth * 0.6 + roll), y, open * lerp(start, edge, u ** (1 - 0.12 * gather)));
    uv.setX(i, 0.5 - face * open * (u - 0.5));
  }
  if (face * open > 0) {
    const indices = geometry.getIndex()!;
    for (let i = 0; i < indices.count; i += 3) {
      const b = indices.getX(i + 1);
      indices.setX(i + 1, indices.getX(i + 2));
      indices.setX(i + 2, b);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function compileToThree(
  spec: ArchitecturalSpec,
  mats: MaterialLibrary | Readonly<Record<string, THREE.Material | undefined>>,
  state: SpecState = {},
): CompiledSpecGroup {
  const resolve = resolveFor(spec);
  const group = new CompiledSpecGroup();
  group.name = spec.id;
  group.userData.datumAmos = spec.datum.map(resolve);
  const materials = new Map<THREE.Material, THREE.Material>();
  const batches = new Map<THREE.Material, Map<string, THREE.BufferGeometry[]>>();
  const scale = BASE_AMAH_METERS;
  /** Pieces smaller than this on every side cast no shadow: half an amah, in metres. */
  const TINY_CASTER_METERS = 0.5 * BASE_AMAH_METERS;
  const materialFor = (alias: string): THREE.Material | undefined =>
    (mats as Readonly<Record<string, THREE.Material | undefined>>)[alias];

  // Keep source boundaries within material batches so the existing ray-picking can use sourceId.
  const enabled = spec.primitives.filter((primitive) => !primitive.collisionOnly && matches(primitive.when, state));
  for (const { kind, material } of enabled) {
    if (kind !== 'anchor' && kind !== 'vfx' && !(materialFor(material) instanceof THREE.Material)) throw new Error(`${spec.id}: missing material "${material}"`);
  }
  for (const primitive of enabled) {
    const { kind, id, sourceId } = primitive;
    if (kind === 'anchor' || kind === 'vfx') {
      const marker = new THREE.Object3D();
      marker.name = id;
      marker.userData.sourceId = sourceId;
      if (kind === 'anchor') marker.position.fromArray(primitive.at.map(resolve)).multiplyScalar(scale);
      else {
        const b = box(primitive.bounds, resolve);
        marker.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2).multiplyScalar(scale);
        marker.userData.effect = primitive.effect;
        marker.userData.sizeAmos = [b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0];
        marker.userData.material = primitive.material;
      }
      group.add(marker);
      continue;
    }

    const pieces = piecesOf(primitive, resolve, false);
    if (!pieces.length) continue;
    const original = materialFor(primitive.material)!;
    let material = materials.get(original);
    if (!material) {
      material = original.clone();
      material.onBeforeCompile = original.onBeforeCompile;
      material.customProgramCacheKey = original.customProgramCacheKey;
      if (!material.transparent) material.side = THREE.FrontSide;
      material.vertexColors = false;
      if (material instanceof THREE.MeshStandardMaterial) material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
      materials.set(original, material);
    }

    if (kind === 'colonnade') {
      const [y0, y1] = interval(primitive.y, resolve);
      const radius = resolve(primitive.radius) * scale;
      const geometry = new THREE.CylinderGeometry(radius, radius, (y1 - y0) * scale, 16);
      const columns = new THREE.InstancedMesh(geometry, material, pieces.length);
      const matrix = new THREE.Matrix4();
      primitive.centers.forEach(([x, z], i) => columns.setMatrixAt(i,
        matrix.makeTranslation(resolve(x) * scale, (y0 + y1) / 2 * scale, resolve(z) * scale)));
      columns.computeBoundingSphere();
      columns.name = id;
      columns.userData.sourceId = sourceId;
      // Columns under half an amah across and high stay out of the shadow pass.
      columns.castShadow = Math.max(radius * 2, (y1 - y0) * scale) >= TINY_CASTER_METERS;
      columns.receiveShadow = true;
      group.add(columns);
      continue;
    }

    let sources = batches.get(material);
    if (!sources) batches.set(material, sources = new Map());
    let geometries = sources.get(sourceId);
    if (!geometries) sources.set(sourceId, geometries = []);
    const parts = kind === 'drape' && primitive.fold
      ? [foldedCloth({ ...primitive, fold: primitive.fold }, resolve)]
      : pieces.map(geometryOf);
    for (const part of parts) {
      part.scale(scale, scale, scale);
      const plain = part.index ? part.toNonIndexed() : part;
      if (plain !== part) part.dispose();
      geometries.push(plain);
    }
  }
  for (const [material, sources] of batches) {
    for (const [sourceId, parts] of sources) {
      if (!parts.length) continue;
      // Decide before the parts are merged: a batch of only tiny markers never enters the shadow pass.
      let tiny = true;
      for (const part of parts) {
        part.computeBoundingBox();
        const box = part.boundingBox!;
        if (Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z) >= TINY_CASTER_METERS) {
          tiny = false;
          break;
        }
      }
      const geometry = parts.length === 1 ? parts[0]! : mergeGeometries(parts)!;
      if (parts.length > 1) for (const part of parts) part.dispose();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = sourceId;
      mesh.userData.sourceId = sourceId;
      mesh.castShadow = !tiny;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
  return group;
}

export type ColliderSolid = CompiledSolid & { readonly sourceId: string };

export interface CompileEraOptions {
  /** Supplying materials also builds a disposable structural preview in meters. */
  readonly materials?: Readonly<Record<string, THREE.Material | undefined>>;
}

export function compileEraSpec(spec: EraArchitecturalSpec, options: CompileEraOptions = {}): {
  solids: ColliderSolid[];
  group?: CompiledSpecGroup;
} {
  const resolve = resolveFor(spec);
  const solids = spec.primitives.flatMap((primitive) =>
    collisionPieces(primitive, resolve, {}).map((piece) => ({ ...piece, sourceId: primitive.sourceId })));
  return options.materials ? { solids, group: compileToThree(spec, options.materials) } : { solids };
}

const isEarlyEra = (spec: EraArchitecturalSpec): spec is EarlyEraArchitecturalSpec => spec.id === 'mishkan' || spec.id === 'shiloh' || spec.id === 'givon';

/** Check an era spec: its primitives, and the measures and structure that its sources fix. */
export function validateEraSpec(spec: EraArchitecturalSpec): string[] {
  if (spec.id === 'bayis_shlishi') return validateThirdEra(spec);
  return isEarlyEra(spec) ? validateEarlyEra(spec) : validateHouseEra(spec);
}

function validateEarlyEra(spec: EarlyEraArchitecturalSpec): string[] {
  const issues = validateSpec(spec);
  const resolve = resolveFor(spec);
  const court = box(spec.courtyard.bounds, resolve);
  const kodesh = box(spec.kodesh.bounds, resolve);
  const devir = box(spec.devir.bounds, resolve);
  const same = (a: number, b: number) => Math.abs(a - b) < 1e-9;
  const sized = (b: Box, x: number, y: number, z: number) =>
    validBox(b) && same(b.x1 - b.x0, x) && same(b.y1 - b.y0, y) && same(b.z1 - b.z0, z);
  const inside = ([x, y, z]: readonly number[], b: Box) =>
    x! >= b.x0 && x! <= b.x1 && y! >= b.y0 && y! <= b.y1 && z! >= b.z0 && z! <= b.z1;

  if (!sized(court, 100, 5, 50)) issues.push('Courtyard must span 100 × 50 amos and rise 5 amos');
  const [gateNorth, gateSouth] = interval(spec.courtyard.eastOpening, resolve);
  if (!(gateNorth > court.z0 && gateSouth < court.z1 && gateNorth < 0 && gateSouth > 0)) {
    issues.push('East entrance must open across the courtyard axis');
  }
  const posts = spec.courtyard.posts.centers.map(([x, z]) => [resolve(x), resolve(z)] as const);
  const onPerimeter = ([x, z]: readonly [number, number]) =>
    inside([x, court.y0, z], court) && (same(x, court.x0) || same(x, court.x1) || same(z, court.z0) || same(z, court.z1));
  const onOffsetMasach = ([x, z]: readonly [number, number]) =>
    spec.id !== 'shiloh' && same(x, court.x1 + 10) && z > court.z0 && z < court.z1;
  const perimeterCount = posts.filter(onPerimeter).length;
  const offsetCount = posts.filter(onOffsetMasach).length;
  const validPosts = posts.length === 60 && new Set(posts.map(([x, z]) => `${x},${z}`)).size === 60
    && (perimeterCount === 60 || (perimeterCount === 56 && offsetCount === 4))
    && [court.z0, court.z1].every((corner) => posts.some(([x, z]) => same(x, court.x1) && same(z, corner)));
  if (!validPosts) {
    issues.push('Courtyard plan must have 60 distinct perimeter posts including both east corners');
  }

  if (!sized(kodesh, 20, 10, 10) || !sized(devir, 10, 10, 10) || !same(devir.x1, kodesh.x0) ||
      !same(devir.z0, kodesh.z0) || !same(devir.y0, kodesh.y0) ||
      !inside([devir.x0, court.y0, devir.z0], court) || !inside([kodesh.x1, court.y0, kodesh.z1], court)) {
    issues.push('Sanctuary must have adjoining 20 × 10 × 10 Kodesh and 10 × 10 × 10 Devir within the courtyard');
  }
  const partitionX = resolve(spec.paroches.at[0]);
  if (!same(partitionX, kodesh.x0) || spec.paroches.pillars.centers.length !== 4 ||
      !spec.paroches.pillars.centers.every(([x, z]) =>
        same(resolve(x), partitionX) && resolve(z) > kodesh.z0 && resolve(z) < kodesh.z1)) {
    issues.push('Paroches must stand on four pillars at the room boundary');
  }

  const { menorah, shulchan, mizbeachHaZahav, aron } = spec.vessels;
  const vesselX = resolve(menorah.at[0]);
  const incenseX = resolve(mizbeachHaZahav.at[0]);
  if (!same(vesselX, resolve(shulchan.at[0])) || [vesselX, incenseX].some((x) => x >= -109) ||
      !(incenseX > vesselX) || ![menorah, shulchan, mizbeachHaZahav].every(({ at }) =>
        inside(at.map(resolve), kodesh))) {
    issues.push('Kodesh vessels must stand in the inner half with the incense altar east of the Menorah and Shulchan');
  }
  if (spec.id === 'givon') {
    if (aron || spec.primitives.some(p => p.id === 'aron')) issues.push('Givon must have an empty Devir');
  } else if (!aron || !inside(aron.at.map(resolve), devir)) issues.push('Aron must stand in the Devir');
  if (!(resolve(spec.kiyor.at[2]) > 0) || !inside(spec.kiyor.at.map(resolve), court)) {
    issues.push('Kiyor must stand south of the courtyard axis');
  }
  if (!inside(spec.altar.at.map(resolve), court) ||
      !spec.altar.size.every((value, i) => same(resolve(value), i === 1 ? 3 : 5)) ||
      spec.altar.construction !== (spec.id !== 'shiloh' ? 'hollow-earth-filled' : 'stone')) {
    issues.push('Courtyard altar must have the era’s construction and measure 5 × 5 × 3 amos');
  }
  // Bronze round earth in the Mishkan, and round whole stones at Shiloh (Rabbi Nasan, Zevachim 61b). No dressed stone (Shemos 20:22).
  const core = spec.id !== 'shiloh' ? 'earth' : 'fieldstone';
  const altarParts = spec.primitives.filter(({ id }) => id.startsWith('altar-'));
  const madeOf = (prefix: string, material: string): boolean => {
    const parts = altarParts.filter(({ id }) => id.startsWith(prefix));
    return parts.length > 0 && parts.every((part) => part.material === material);
  };
  if (!madeOf('altar-frame', 'bronze') || !madeOf('altar-fill', core) || !madeOf('altar-ramp', core)) {
    issues.push(`Courtyard altar must be cased in bronze, with its fill and its ramp of ${core}`);
  }
  for (const element of [spec.courtyard, spec.courtyard.posts, spec.kodesh, spec.devir, spec.paroches,
    spec.paroches.pillars, spec.altar, spec.kiyor, ...Object.values(spec.vessels)]) {
    if (!SOURCE_IDS.has(element.sourceId)) issues.push(`Unknown era sourceId "${element.sourceId}"`);
  }
  return issues;
}

const overlaps = (a: Box, b: Box): boolean =>
  a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1 && a.y0 < b.y1 && b.y0 < a.y1;
const contains = (outer: Box, inner: Box, pad = 1e-6): boolean =>
  inner.x0 >= outer.x0 - pad && inner.x1 <= outer.x1 + pad && inner.z0 >= outer.z0 - pad && inner.z1 <= outer.z1 + pad &&
  inner.y0 >= outer.y0 - pad && inner.y1 <= outer.y1 + pad;
const hull = (pieces: readonly Box[]): Box | undefined => pieces.length ? pieces.reduce((a, b) => ({
  x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0),
  y1: Math.max(a.y1, b.y1), z0: Math.min(a.z0, b.z0), z1: Math.max(a.z1, b.z1),
})) : undefined;

function validateHouseEra(spec: HouseEraArchitecturalSpec): string[] {
  const issues = validateSpec(spec);
  const resolve = resolveFor(spec);
  const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;
  const byId = new Map(spec.primitives.map((primitive) => [primitive.id, primitive] as const));
  const sheni = spec.id !== 'bayis_rishon';
  const zoneBox = ({ bounds }: { bounds: MeasureBounds }) => box(bounds, resolve);
  const solids = (primitive: SpecPrimitive): Box[] =>
    primitive.collider && primitive.collider !== 'none' ? piecesOf(primitive, resolve, true) : [];
  const extent = (primitive: SpecPrimitive): Box | undefined => {
    if (primitive.kind === 'anchor') {
      const [x, y, z] = primitive.at.map(resolve) as [number, number, number];
      return { x0: x, x1: x, y0: y, y1: y, z0: z, z1: z };
    }
    if (primitive.kind === 'vfx') return box(primitive.bounds, resolve);
    return hull(piecesOf(primitive, resolve, !!primitive.collisionOnly));
  };
  const centre = (b: Box) => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2] as const;
  const inPlan = ([x, , z]: readonly number[], b: Box) => x! >= b.x0 && x! <= b.x1 && z! >= b.z0 && z! <= b.z1;
  const built = (label: string, ids: readonly string[]): SpecPrimitive[] => {
    if (new Set(ids).size !== ids.length) issues.push(`${label}: repeated primitive ids`);
    return ids.flatMap((id) => {
      const primitive = byId.get(id);
      if (!primitive) issues.push(`${label}: unknown primitive "${id}"`);
      return primitive ? [primitive] : [];
    });
  };
  const centres = (label: string, ids: readonly string[]) => built(label, ids).flatMap((p) => {
    const b = extent(p);
    return b ? [centre(b)] : [];
  });
  const court = (key: HouseEraArchitecturalSpec['courts'][number]['key']) => spec.courts.find((c) => c.key === key);
  const sourced: { sourceId: string }[] = [...spec.courts, spec.house, spec.house.ulam, spec.house.heichal, spec.house.devir,
    spec.partition, spec.altar, ...Object.values(spec.vessels)];

  // Courts rise from the outside inward.
  if (new Set(spec.courts.map(({ key }) => key)).size !== spec.courts.length) issues.push('Courts must not repeat');
  spec.courts.forEach((c, i) => {
    if (!validBox(zoneBox(c))) issues.push(`Court ${c.key}: invalid bounds`);
    if (i && resolve(c.level) < resolve(spec.courts[i - 1]!.level)) issues.push(`Court ${c.key} must not lie below ${spec.courts[i - 1]!.key}`);
  });
  const nashim = court('ezrasNashim');
  if (nashim) {
    const b = zoneBox(nashim);
    if (!near(b.x1 - b.x0, 135) || !near(b.z1 - b.z0, 135)) issues.push('Ezras Nashim must measure 135 × 135 amos (Middos 2:5)');
  }

  // The House: Ulam, Heichal and Devir.
  const house = zoneBox(spec.house);
  const [ulam, heichal, devir] = [spec.house.ulam, spec.house.heichal, spec.house.devir].map(zoneBox) as [Box, Box, Box];
  const partition = zoneBox(spec.partition);
  const floor = resolve(spec.house.floor);
  for (const [name, room] of [['Ulam', ulam], ['Heichal', heichal], ['Devir', devir]] as const) {
    if (!validBox(room) || !contains({ ...house, y0: -Infinity, y1: Infinity }, room)) issues.push(`${name} must lie within the House`);
  }
  if (!near(devir.x1 - devir.x0, 20) || !near(devir.z1 - devir.z0, 20) || !near(heichal.z1 - heichal.z0, 20)) {
    issues.push('The Devir must be 20 × 20 amos and the Heichal 20 amos wide');
  }
  if (!(ulam.x0 >= heichal.x1 && heichal.x0 > devir.x1)) issues.push('Ulam, Heichal and Devir must follow from east to west');
  if (spec.id === 'bayis_rishon') {
    if (!near(partition.x0, devir.x1) || !near(partition.x1, heichal.x0) || !near(partition.x1 - partition.x0, 1) ||
        !near(heichal.x1 - devir.x0, 60) || !near(devir.y1 - devir.y0, 20) || !near(partition.y1 - partition.y0, 20) ||
      !near(house.y1 - house.y0, 30)) {
      issues.push('The House must be 60 amos long and 30 high, with a 20-amah Devir behind a one-amah Amah Traksin (Melachim I 6:2, 16–20)');
    }
  } else {
    if (!near(heichal.x1 - heichal.x0, 40) || !near(heichal.x0 - devir.x1, 1)) {
      issues.push('The Heichal must be 40 amos long with one amah of Amah Traksin before the Devir (Middos 4:7)');
    }
    const [width, height] = spec.id === 'bayis_sheni' ? [100, 100] : [60, 60];
    if (!near(house.z1 - house.z0, width) || !near(house.y1 - house.y0, height) ||
        (spec.id === 'bayis_sheni' && !near(house.x1 - house.x0, 100))) {
      issues.push(spec.id === 'bayis_sheni' ? 'The House must measure 100 × 100 × 100 amos (Middos 4:6)' : 'The House must be 60 amos wide and 60 high (Ezra 6:3)');
    }
    if (!spec.ulamSteps || !near(floor, resolve(spec.ulamSteps.to) + 0.08)) issues.push('The House floor must stand at U + 0.08');
  }

  // The partition.
  const part = spec.partition;
  if (part.kind === 'amah-traksin-wall') {
    if (sheni) issues.push('Bayis Sheni had no wall between the Heichal and the Devir, only two curtains (Yoma 5:1)');
    const doors = built('Devir doors', part.doors.primitiveIds);
    const walls = spec.primitives.filter((p): p is Wall => p.kind === 'wall' && overlaps({ ...box(p.bounds, resolve), y0: -1e9, y1: 1e9 }, partition));
    const doorways = walls.flatMap((wall) => holesOf(wall, resolve));
    if (doors.length !== part.doors.leaves * 2 || part.doors.wood !== 'olive' || !doors.every((door) => {
      const b = extent(door);
      return !!b && (!door.collider || door.collider === 'none') && b.x0 >= partition.x1 - 1e-6 && b.x1 <= partition.x1 + 0.2 &&
        !doorways.some(({ start, end }) => b.z0 < end && b.z1 > start);
    })) {
      issues.push('The Devir must have two folding olivewood leaves, each of two panels, folded flat beside the doorway (Melachim I 6:31–34)');
    }
  } else {
    if (!sheni) issues.push('Bayis Rishon had a wall between the Heichal and the Devir');
    const curtain = (label: string, { x, open, primitiveIds }: typeof part.outer) => {
      const [p] = built(label, primitiveIds);
      const b = p && hull(solids(p));
      if (!b || primitiveIds.length !== 1 || !near(centre(b)[0], resolve(x), 0.1) || !contains({ ...partition, y0: -Infinity, y1: Infinity }, b)) {
        issues.push(`${label} must stand at its line within the Amah Traksin`);
        return;
      }
      const shut = open > 0 ? near(b.z0, devir.z0) && b.z1 < devir.z1 - 1 : near(b.z1, devir.z1) && b.z0 > devir.z0 + 1;
      if (!shut) issues.push(`${label} must close the ${open > 0 ? 'north and open in the south' : 'south and open in the north'}`);
    };
    curtain('Outer Paroches', part.outer);
    curtain('Inner Paroches', part.inner);
    if (part.outer.open !== 1 || part.inner.open !== -1 || !near(resolve(part.outer.x) - resolve(part.inner.x), 1)) {
      issues.push('The double Parochos must hang an amah apart, the outer open in the south and the inner in the north (Yoma 5:1)');
    }
  }

  // The altar.
  const altarParts = built('Altar', spec.altar.primitiveIds);
  const walkTops = altarParts.filter((p) => p.collider === 'walkable').flatMap((p) => piecesOf(p, resolve, true));
  const topY = resolve(spec.altar.topY);
  const widest = walkTops.filter((piece) => !piece.shape).sort((a, b) => (b.x1 - b.x0) - (a.x1 - a.x0))[0];
  const [sx, , sz] = spec.altar.size.map(resolve) as [number, number, number];
  if (!walkTops.some((piece) => near(piece.y1, topY)) || walkTops.some((piece) => piece.y1 > topY + 1e-6) || !widest ||
      Math.abs(widest.x1 - widest.x0 - sx) > 0.61 || Math.abs(widest.z1 - widest.z0 - sz) > 0.61) {
    issues.push('The altar must be walked on at its top and measure its size in plan');
  }
  if (sheni) {
    const kohanim = court('ezrasKohanim');
    if (spec.altar.construction !== 'stone' || !kohanim || !near(topY, resolve(kohanim.level) + 53 / 6, 1e-9) || sx !== 32 || sz !== 32) {
      issues.push('The stone altar must be 32 × 32 amos, its hearth 53 tefachim above the Kohanim’s floor');
    }
  } else {
    // Rabbi Yose (Middos 3:1; Zevachim 59a, 61b): whole stones that step in from 28 × 28 to a pyre of 20 × 20, ten amos high with the horns.
    const [cx, , cz] = spec.altar.at.map(resolve) as [number, number, number];
    const square = (half: number, y: number): boolean => walkTops.some((p) => !p.shape && near(p.y1, y) &&
      near(p.x0, cx - half) && near(p.x1, cx + half) && near(p.z0, cz - half) && near(p.z1, cz + half));
    const keranos = altarParts.filter(({ id }) => id.startsWith('altar-keren-')).flatMap(solids);
    const corners = new Set(keranos.map((b) => `${Math.sign((b.x0 + b.x1) / 2 - cx)},${Math.sign((b.z0 + b.z1) / 2 - cz)}`));
    if (spec.altar.construction !== 'stone' || altarParts.some(({ material }) => material !== 'altar') ||
        sx !== 28 || sz !== 28 || resolve(spec.altar.size[1]) !== 10 ||
        !square(14, 1) || !square(13, 6) || !square(12, 9) || !near(topY, 9.05) || !square(10, topY) ||
        keranos.length !== 4 || corners.size !== 4 || !keranos.every((b) => near(b.x1 - b.x0, 1) && near(b.z1 - b.z0, 1) && near(b.y0, 9) && near(b.y1, 10) &&
          near(Math.abs((b.x0 + b.x1) / 2 - cx), 11.5) && near(Math.abs((b.z0 + b.z1) / 2 - cz), 11.5))) {
      issues.push('The stone altar of Shlomo must step from 28 × 28 through 26 and 24 to a pyre of 20 × 20, and rise 10 amos to its horns (Middos 3:1, Zevachim 59a, 61b)');
    }
    const ramp = altarParts.find((p) => p.kind === 'ramp');
    if (ramp?.kind !== 'ramp' || ramp.axis !== 'z' || !near(resolve(ramp.from), cz + 44) || !near(resolve(ramp.to), cz + 14) ||
        !near(resolve(ramp.fromY), 0) || !near(resolve(ramp.toY), 9) || !near(resolve(ramp.across[1]) - resolve(ramp.across[0]), 10)) {
      issues.push('The ramp of Shlomo’s altar must rise from the south, ten amos wide, without steps (Shemos 20:23)');
    }
  }
  if (spec.kiyor) {
    sourced.push(spec.kiyor);
    const kohanim = court('ezrasKohanim');
    const kiyor = centres('Kiyor', spec.kiyor.primitiveIds);
    if (!kiyor.length || !kohanim || !kiyor.every((c) => c[2] > 0 && inPlan(c, zoneBox(kohanim)))) issues.push('The Kiyor must stand in the Azarah, south of the axis');
  }

  // The vessels of the Heichal and the Devir.
  const { menoros, shulchanos, mizbeachHaZahav, aron, keruvim } = spec.vessels;
  const lamps = centres('Menoros', menoros.primitiveIds);
  const tables = centres('Shulchanos', shulchanos.primitiveIds);
  const count = sheni ? 1 : 11;
  if (lamps.length !== count || tables.length !== count || !lamps.every((c) => c[2] > 0 && inPlan(c, heichal)) ||
      !tables.every((c) => c[2] < 0 && inPlan(c, heichal))) {
    issues.push(sheni ? 'The Heichal must hold one Menorah in the south and one Shulchan in the north'
      : 'The Heichal must hold ten Menoros and ten Shulchanos besides those of Moshe, Menoros south and Shulchanos north (Menachos 98b–99a)');
  }
  if (!sheni && [menoros, shulchanos].some(({ primitiveIds }) =>
    built('Vessels', primitiveIds).filter((p) => p.sourceId === 'rishon_ten_menoros_shulchanos').length !== 10)) {
    issues.push('Shlomo’s ten Menoros and ten Shulchanos must be counted apart from Moshe’s');
  }
  const censer = mizbeachHaZahav ? centres('Golden altar', mizbeachHaZahav.primitiveIds) : [];
  if (censer.length !== 1 || !inPlan(censer[0]!, heichal) || !lamps.every((c) => c[0] < censer[0]![0])) {
    issues.push('The golden altar must stand in the Heichal east of the Menoros');
  }
  if (sheni) {
    if (aron || keruvim) issues.push('The Devir of Bayis Sheni was empty: no Aron and no Keruvim (Yoma 21b)');
    const stone = spec.evenHaShtiyah;
    const [rock] = stone ? built('Even HaShtiyah', stone.primitiveIds) : [];
    const b = rock && extent(rock);
    if (!stone || !b || stone.primitiveIds.length !== 1 || (rock.collider && rock.collider !== 'none') || !near(b.y0, floor) ||
        !near(b.y1 - b.y0, 3 / 24) || !near(resolve(stone.height), 3 / 24) || !near(resolve(stone.at[1]), floor + 3 / 24) ||
        !inPlan(centre(b), devir)) {
      issues.push('The Even HaShtiyah must rise three fingerbreadths above the Devir floor (Yoma 5:2)');
    }
    // Nothing else stands in the Devir.
    const keep = new Set([...(stone?.primitiveIds ?? []),
      ...(part.kind === 'double-paroches' ? [...part.outer.primitiveIds, ...part.inner.primitiveIds] : [])]);
    const room = { x0: devir.x0 + 0.5, x1: devir.x1 - 0.5, z0: devir.z0 + 0.5, z1: devir.z1 - 0.5, y0: floor + 0.01, y1: devir.y1 - 0.01 };
    for (const primitive of spec.primitives) {
      if (keep.has(primitive.id) || primitive.kind === 'anchor') continue;
      const pieces = primitive.kind === 'vfx' ? [box(primitive.bounds, resolve)] : [...piecesOf(primitive, resolve, false), ...piecesOf(primitive, resolve, true)];
      if (pieces.some((piece) => overlaps(room, piece))) issues.push(`The Devir must be empty but for the Even HaShtiyah: found ${primitive.id}`);
    }
    if (stone) sourced.push(stone);
  } else {
    if (!aron || !keruvim || !centres('Aron', aron.primitiveIds).every((c) => inPlan(c, devir)) ||
        centres('Keruvim', keruvim.primitiveIds).filter((c) => inPlan(c, devir)).length !== 2) {
      issues.push('The Aron and Shlomo’s two Keruvim must stand in the Devir');
    }
    const yam = spec.yamShelShlomo;
    const inner = court('inner');
    const sea = yam ? centres('Yam shel Shlomo', yam.primitiveIds) : [];
    if (!yam || sea.length !== 1 || !inner || !inPlan(sea[0]!, zoneBox(inner)) || !(sea[0]![2] > 0) ||
        !near(sea[0]![0], resolve(yam.at[0])) || !near(sea[0]![2], resolve(yam.at[2]))) {
      issues.push('The Yam shel Shlomo must stand in the inner court, south of the axis (Melachim I 7:39)');
    }
    if (yam) sourced.push(yam);
  }

  // The Soreg and its breaches.
  if (spec.soreg) {
    const soreg = spec.soreg;
    sourced.push(soreg);
    const fence = zoneBox(soreg);
    const walls = built('Soreg', soreg.primitiveIds).filter((p): p is Wall => p.kind === 'wall');
    /** The openings that each side declares. The west has none. */
    const access = (wall: Wall) => {
      const [x, , z] = centre(box(wall.bounds, resolve));
      if (wall.axis === 'z') return near(x, fence.x1, 0.5) ? soreg.eastAccess : [];
      return near(z, fence.z0, 0.5) ? soreg.northAccess : near(z, fence.z1, 0.5) ? soreg.southAccess : [];
    };
    const openAsDeclared = (wall: Wall) => {
      const gaps = holesOf(wall, resolve);
      const declared = access(wall);
      return gaps.length === declared.length
        && declared.every(([a, b]) => gaps.some((gap) => near(gap.start, resolve(a)) && near(gap.end, resolve(b))));
    };
    if (walls.length !== 4 || !soreg.eastAccess.length || !walls.every(openAsDeclared) ||
        !walls.every((wall) => near(box(wall.bounds, resolve).y1, 10 / 6))) {
      issues.push('The Soreg must stand ten tefachim high all round, open only at its declared entrances (Middos 2:3)');
    }
    const marks = built('Soreg breaches', soreg.breaches.primitiveIds);
    const onFence = (p: SpecPrimitive) => {
      if (p.kind !== 'anchor') return false;
      const [x, , z] = p.at.map(resolve) as [number, number, number];
      return x >= fence.x0 - 1e-6 && x <= fence.x1 + 1e-6 && z >= fence.z0 - 1e-6 && z <= fence.z1 + 1e-6 &&
        [x - fence.x0, fence.x1 - x, z - fence.z0, fence.z1 - z].some((d) => near(d, 0));
    };
    if (spec.id === 'bayis_sheni_ezra' && (marks.length || soreg.breaches.repaired)) issues.push('In Ezra’s day the Soreg had no breaches yet');
    if (spec.id === 'bayis_sheni' && (marks.length !== 13 || !soreg.breaches.repaired || !marks.every(onFence))) {
      issues.push('The Soreg must show thirteen breaches of the Greeks, all repaired, along its line (Middos 2:3)');
    }
  } else if (sheni) {
    issues.push('Bayis Sheni must have its Soreg');
  }

  // Steps between the levels.
  if (spec.cheil) {
    sourced.push(spec.cheil);
    const [steps] = built('Cheil', spec.cheil.primitiveIds);
    const layout = steps?.kind === 'stairs' ? steps.layout : undefined;
    if (layout?.shape !== 'apron' || layout.treads !== spec.cheil.steps || spec.cheil.steps !== 12 ||
        !near(resolve(layout.top), resolve(spec.cheil.to)) || !near(resolve(layout.bottom), resolve(spec.cheil.from))) {
      issues.push('The Cheil must rise twelve steps all round to Ezras Nashim (Middos 2:3)');
    }
  }
  if (spec.fifteenSteps) {
    const fifteen = spec.fifteenSteps;
    sourced.push(fifteen);
    const [steps] = built('Fifteen steps', fifteen.primitiveIds);
    const layout = steps?.kind === 'stairs' ? steps.layout : undefined;
    const [from, to] = [resolve(fifteen.from), resolve(fifteen.to)];
    const rise = (to - from) / fifteen.count;
    const tops = layout?.shape === 'semicircular' ? layout.treads.map(({ top }) => resolve(top)).sort((a, b) => a - b) : [];
    if (fifteen.count !== 15 || tops.length !== 15 || !tops.every((top, i) => near(top, from + rise * (i + 1)))) {
      issues.push('Fifteen semicircular steps must rise from Ezras Nashim to Ezras Yisrael (Middos 2:5)');
    }
  }
  if (spec.duchan) {
    sourced.push(spec.duchan);
    const [ramp] = built('Duchan', spec.duchan.primitiveIds);
    const ys = ramp?.kind === 'ramp' ? [resolve(ramp.fromY), resolve(ramp.toY)].sort((a, b) => a - b) : [];
    if (ys.length !== 2 || !near(ys[0]!, resolve(spec.duchan.from), 0.05) || !near(ys[1]!, resolve(spec.duchan.to), 0.05)) {
      issues.push('The Duchan must rise from Ezras Yisrael to Ezras Kohanim');
    }
  }
  if (spec.ulamSteps) {
    const ulamSteps = spec.ulamSteps;
    sourced.push(ulamSteps);
    const flights = built('Ulam steps', ulamSteps.primitiveIds).flatMap((p) =>
      p.kind === 'stairs' && p.layout.shape === 'straight' ? [p.layout] : []);
    const depths = flights.flatMap((flight) => (flight.depths ?? []).map(resolve));
    const tops = flights.flatMap((flight) => flight.tops.map(resolve));
    const declared = ulamSteps.depths.map(resolve);
    const landings = declared.flatMap((depth, i) => (depth > 1 ? [[i, depth]] : []));
    if (depths.length !== 12 || depths.some((depth, i) => !near(depth, declared[i]!)) || tops.length !== 12 ||
        !tops.every((top, i) => near(top, resolve(ulamSteps.to) - i / 2)) || !near(resolve(ulamSteps.to) - resolve(ulamSteps.from), 6) ||
        JSON.stringify(landings) !== JSON.stringify([[0, 4], [5, 3], [8, 3]])) {
      issues.push('Twelve half-amah steps must climb to the Ulam, with landings of 3, 3 and 4 amos (Middos 3:6)');
    }
  } else if (sheni) {
    issues.push('Bayis Sheni must have its twelve Ulam steps');
  }
  if (spec.sideGates) {
    sourced.push(spec.sideGates);
    const kohanim = court('ezrasKohanim');
    for (const [side, sign] of [['north', -1], ['south', 1]] as const) {
      const gates = built(`${side} gates`, spec.sideGates[side].primitiveIds);
      const ok = gates.length === 3 && !!kohanim && gates.every((gate) => {
        const b = extent(gate);
        return !!b && gate.collider === 'noFloor' && Math.sign(centre(b)[2]) === sign &&
          near(Math.abs(centre(b)[2]), Math.abs(resolve(kohanim.bounds.z[sign < 0 ? 0 : 1])), 0.5);
      });
      if (!ok) issues.push(`The Azarah must have three closed gates in its ${side} wall`);
    }
  }
  if (spec.cornerLishkos) {
    const { rooms, size } = spec.cornerLishkos;
    sourced.push(spec.cornerLishkos);
    const yard = nashim && zoneBox(nashim);
    const ok = rooms.length === 4 && !!yard && rooms.every((ids) => {
      const parts = built('Corner Lishkah', ids);
      const b = hull(parts.flatMap(solids));
      return !!b && parts.every((p) => p.kind === 'wall') && near(b.x1 - b.x0, resolve(size)) && near(b.z1 - b.z0, resolve(size)) &&
        (near(b.x0, yard.x0) || near(b.x1, yard.x1)) && (near(b.z0, yard.z0) || near(b.z1, yard.z1));
    }) && new Set(rooms.map((ids) => ids.join())).size === 4;
    if (!ok) issues.push('Ezras Nashim must have four unroofed 40 × 40 Lishkos in its corners (Middos 2:5)');
  }

  // Herod's Ta'im, Mesibah and Aliyah.
  if (spec.taim) {
    const { north, south, west, partitions, mesibah, aliyah } = spec.taim;
    sourced.push(spec.taim);
    const total = [...north, ...south, ...west].reduce((sum, n) => sum + n, 0);
    if (total !== 38 || north.length !== 3 || south.length !== 3 || west.length !== 3) {
      issues.push('There must be thirty-eight Ta’im on three floors (Middos 4:3)');
    }
    const counted = (label: string, ids: readonly string[], cells: number) => {
      const walls = built(label, ids);
      if (walls.length !== cells || !walls.every((p) => p.kind === 'wall' && (p.holes?.length ?? 0) > 0)) {
        issues.push(`${label}: the ground floor must have its partitions, each with a door, for ${cells} cells`);
      }
    };
    counted('North Ta’im', partitions.north, north[0]!);
    counted('South Ta’im', partitions.south, south[0]!);
    counted('West Ta’im', partitions.west, west[0]! - 1);
    const [ramp] = built('Mesibah', mesibah.primitiveIds);
    const y = resolve(aliyah.y);
    if (ramp?.kind !== 'ramp' || !near(resolve(ramp.fromY), resolve(mesibah.from)) || !near(resolve(ramp.toY), resolve(mesibah.to)) ||
        !near(resolve(mesibah.to), y) || !spec.ulamSteps || !near(y, resolve(spec.ulamSteps.to) + 45)) {
      issues.push('The Mesibah must climb from the Ulam floor to the Aliyah, 45 amos above it (Middos 4:5)');
    }
    const floors = built('Aliyah', aliyah.primitiveIds);
    if (!floors.length || !floors.every((p) => p.collider === 'walkable' && solids(p).every((piece) => near(piece.y1, y)))) {
      issues.push('The Aliyah must have its floor at its level');
    }
  }
  if (spec.wickets) {
    const { north, south } = spec.wickets;
    const colliders = spec.primitives.filter((p) => p.collider && p.collider !== 'none');
    const seals = built('South pishpesh', south.primitiveIds);
    const sealSolids = seals.filter((p) => p.collisionOnly && p.collider === 'noFloor').flatMap(solids);
    const doorways = (ids: readonly string[], sign: -1 | 1) => built('Pishpesh', ids).flatMap((p) => {
      if (p.kind !== 'wall') return [];
      const b = box(p.bounds, resolve);
      return holesOf(p, resolve).flatMap(({ start, end, y0, y1 }) => {
        const side = p.axis === 'z' ? (start + end) / 2 : (b.z0 + b.z1) / 2;
        if (Math.abs(side) < 1 || Math.sign(side) !== sign) return [];
        const [c0, c1] = p.axis === 'z' ? [b.x0, b.x1] : [b.z0, b.z1];
        return [{ wall: p.id, volume: along(p.axis, start + 0.1, end - 0.1, c0 + 0.05, c1 - 0.05, y0 + 0.1, y1 - 0.1) }];
      });
    });
    const open = doorways(north.primitiveIds, -1);
    if (!north.open || open.length < 2 || open.some(({ wall, volume }) =>
      colliders.some((p) => p.id !== wall && solids(p).some((piece) => intersects(volume, piece))))) {
      issues.push('The northern pishpesh must open from the Ulam through the room into the Heichal (Middos 4:2)');
    }
    const shut = doorways(south.primitiveIds, 1);
    if (south.open || shut.length < 1 || !seals.some((p) => p.collider === 'none') ||
        !shut.every(({ volume }) => sealSolids.some((seal) => contains(seal, volume)))) {
      issues.push('The southern pishpesh must stand shut: no man ever entered it (Middos 4:2)');
    }
  } else if (spec.id === 'bayis_sheni') {
    issues.push('Herod’s House must have its two pishpeshin');
  }
  for (const [name, place] of Object.entries(spec.places ?? {})) {
    sourced.push(place);
    if (!built(`Place ${name}`, place.primitiveIds).length) issues.push(`Place ${name} has no primitives`);
  }
  for (const element of sourced) {
    if (!SOURCE_IDS.has(element.sourceId)) issues.push(`Unknown era sourceId "${element.sourceId}"`);
  }
  return issues;
}

/** The treads of the twelve Ulam steps from the foot, in parts of the run: the fourth, seventh and twelfth are 3, 3 and 4 (Middos 3:6, Bartenura). */
const ULAM_TREAD_PARTS = [1, 1, 1, 3, 1, 1, 3, 1, 1, 1, 1, 4] as const;

/** Bayis Shlishi: Yechezkel 40–48, read through Middos and the Rambam's Hilchos Beis HaBechirah. */
function validateThirdEra(spec: ThirdEraArchitecturalSpec): string[] {
  const issues = validateSpec(spec);
  const resolve = resolveFor(spec);
  const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;
  const byId = new Map(spec.primitives.map((primitive) => [primitive.id, primitive] as const));
  const zoneBox = ({ bounds }: { bounds: MeasureBounds }) => box(bounds, resolve);
  const collides = (p: SpecPrimitive) => !!p.collider && p.collider !== 'none';
  const extent = (p: SpecPrimitive): Box | undefined => {
    if (p.kind === 'anchor') {
      const [x, y, z] = p.at.map(resolve) as [number, number, number];
      return { x0: x, x1: x, y0: y, y1: y, z0: z, z1: z };
    }
    return p.kind === 'vfx' ? box(p.bounds, resolve) : hull(piecesOf(p, resolve, !!p.collisionOnly));
  };
  const centre = (b: Box) => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2] as const;
  const inPlan = ([x, , z]: readonly number[], b: Box) => x! >= b.x0 - 1e-6 && x! <= b.x1 + 1e-6 && z! >= b.z0 - 1e-6 && z! <= b.z1 + 1e-6;
  const built = (label: string, ids: readonly string[]): SpecPrimitive[] => {
    if (new Set(ids).size !== ids.length) issues.push(`${label}: repeated primitive ids`);
    return ids.flatMap((id) => {
      const primitive = byId.get(id);
      if (!primitive) issues.push(`${label}: unknown primitive "${id}"`);
      return primitive ? [primitive] : [];
    });
  };
  const centres = (label: string, ids: readonly string[]) => built(label, ids).flatMap((p) => {
    const b = extent(p);
    return b ? [centre(b)] : [];
  });
  const sourced: { sourceId: string }[] = [...spec.courts, spec.house, spec.house.ulam, spec.house.heichal, spec.house.devir,
    spec.partition, spec.partition.doors, spec.altar, spec.altar.kevesh, spec.beisHaMitbachayim, spec.kiyor, spec.kiyor.magrefah,
    spec.ulamSteps, spec.beisHaChalifos, spec.taim, spec.gizrah, spec.binyanAchorai, spec.cornerCourts, spec.outerChambers,
    ...spec.outerGates, ...spec.innerGates, ...Object.values(spec.vessels), ...Object.values(spec.places ?? {})];

  // The two courts: 500 × 500 at the level of the Mount and 100 × 100 four amos above it.
  const [outer, inner] = (['outer', 'inner'] as const).map((key) => spec.courts.find((c) => c.key === key));
  const outerBox = outer && zoneBox(outer);
  const innerBox = inner && zoneBox(inner);
  if (spec.courts.length !== 2 || !outerBox || !near(outerBox.x1 - outerBox.x0, 500) || !near(outerBox.z1 - outerBox.z0, 500) ||
      !near(resolve(outer!.level), 0) || !near(outerBox.x0 + outerBox.x1, 0) || !near(outerBox.z0 + outerBox.z1, 0)) {
    issues.push('The outer court must be a square of 500 × 500 amos at the level of the Mount (Yechezkel 42:20, Middos 2:1)');
  }
  if (!innerBox || !near(innerBox.x1 - innerBox.x0, 100) || !near(innerBox.z1 - innerBox.z0, 100) || !outerBox || !contains({ ...outerBox, y0: -Infinity, y1: Infinity }, innerBox)) {
    issues.push('The inner court must be a square of 100 × 100 amos within the outer court (Yechezkel 40:47)');
  }
  const mount = spec.primitives.find((p) => p.id === 'mount');
  const mountTop = mount && collides(mount) && mount.collider === 'walkable' ? hull(piecesOf(mount, resolve, true)) : undefined;
  if (!mountTop || !outerBox || !near(mountTop.y1, resolve(outer!.level)) || !near(mountTop.x0, outerBox.x0) || !near(mountTop.x1, outerBox.x1) ||
      !near(mountTop.z0, outerBox.z0) || !near(mountTop.z1, outerBox.z1)) {
    issues.push('The whole outer court must be walkable ground at its level');
  }

  // The gates and their steps: seven to each outer gate, eight to each inner gate, half an amah each.
  const gates = (label: string, list: readonly ThirdEraGate[], count: number, from: number | undefined, to: number | undefined,
    court: Box | undefined, where: string) => {
    const sides = list.map((g) => g.side).sort().join();
    let ok = list.length === 3 && sides === 'east,north,south' && from !== undefined && to !== undefined && !!court;
    for (const g of list) {
      const [steps] = built(`${label} steps`, g.steps.primitiveIds);
      const layout = steps?.kind === 'stairs' && steps.layout.shape === 'straight' ? steps.layout : undefined;
      const tops = layout ? layout.tops.map(resolve) : [];
      const flight = built(label, g.primitiveIds).find((p) => p.kind === 'ramp');
      const b = layout && hull(piecesOf(steps!, resolve, false));
      const facing = b && court && (g.side === 'east' ? b.x0 >= court.x1 - 1e-6 : g.side === 'north' ? b.z1 <= court.z0 + 1e-6 : b.z0 >= court.z1 - 1e-6);
      if (!layout || g.steps.primitiveIds.length !== 1 || tops.length !== count || !near(resolve(g.from), from ?? NaN) || !near(resolve(g.to), to ?? NaN) ||
          !tops.every((top, i) => near(top, resolve(g.from) + (i + 1) / 2)) || !near(resolve(layout.base), resolve(g.from)) ||
          flight?.kind !== 'ramp' || !flight.collider || flight.collider === 'none' ||
          !near(Math.min(resolve(flight.fromY), resolve(flight.toY)), resolve(g.from)) ||
          !near(Math.max(resolve(flight.fromY), resolve(flight.toY)), resolve(g.to)) || !facing) {
        ok = false;
      }
    }
    if (!ok) issues.push(`The ${label} must be three, east, north and south, each up ${count} steps of half an amah ${where}`);
  };
  const outerLevel = outer && resolve(outer.level), innerLevel = inner && resolve(inner.level);
  gates('outer gates', spec.outerGates, 7, outerLevel === undefined ? undefined : outerLevel - 3.5, outerLevel,
    outerBox, 'from outside the Mount (Yechezkel 40:22, 26)');
  // The steps of an inner gate stand in the outer court before the gate house, fifty amos out from the inner court.
  gates('inner gates', spec.innerGates, 8, outerLevel, innerLevel, innerBox && { ...innerBox, x0: innerBox.x0 - 50, x1: innerBox.x1 + 50,
    z0: innerBox.z0 - 50, z1: innerBox.z1 + 50 }, 'from the outer court (Yechezkel 40:31, 34, 37)');
  if (innerLevel !== undefined && outerLevel !== undefined && !near(innerLevel - outerLevel, 4)) {
    issues.push('The inner court must stand eight half-amah steps, four amos, above the outer court');
  }

  // The thirty chambers and the four corner courts of the outer court.
  const chambers = built('Outer chambers', spec.outerChambers.primitiveIds);
  if (chambers.length !== 30 || !outerBox || !innerBox || !chambers.every((p) => {
    const b = extent(p);
    return !!b && collides(p) && inPlan(centre(b), outerBox) && !overlaps({ ...innerBox, x0: innerBox.x0 - 50, x1: innerBox.x1 + 50,
      z0: innerBox.z0 - 50, z1: innerBox.z1 + 50, y0: -1e9, y1: 1e9 }, b);
  })) {
    issues.push('The outer court must have thirty chambers on its pavement (Yechezkel 40:17)');
  }
  const [length, width] = [resolve(spec.cornerCourts.length), resolve(spec.cornerCourts.width)];
  const corners = spec.cornerCourts.rooms.map(({ primitiveIds }) => hull(built('Corner court', primitiveIds).flatMap((p) => piecesOf(p, resolve, true))));
  const inside = outerBox && { x0: outerBox.x0 + 6, x1: outerBox.x1 - 6, z0: outerBox.z0 + 6, z1: outerBox.z1 - 6 };
  if (corners.length !== 4 || length !== 40 || width !== 30 || !inside ||
      new Set(corners.map((b) => b && `${Math.sign(b.x0 + b.x1)},${Math.sign(b.z0 + b.z1)}`)).size !== 4 || !corners.every((b) =>
        !!b && near(b.x1 - b.x0, width) && near(b.z1 - b.z0, length) && (near(b.x0, inside.x0) || near(b.x1, inside.x1)) &&
        (near(b.z0, inside.z0) || near(b.z1, inside.z1)))) {
    issues.push('The outer court must have four small courts of 40 × 30 amos in its corners (Yechezkel 46:21–22)');
  }

  // The House, six amos above the Azarah, up twelve steps of half an amah.
  const house = zoneBox(spec.house);
  const [ulam, heichal, devir] = [spec.house.ulam, spec.house.heichal, spec.house.devir].map(zoneBox) as [Box, Box, Box];
  const floor = resolve(spec.house.floor);
  for (const [label, room] of [['Ulam', ulam], ['Heichal', heichal], ['Devir', devir]] as const) {
    if (!validBox(room) || !contains({ ...house, y0: -Infinity, y1: Infinity }, room) || !near(room.y0, floor)) {
      issues.push(`The ${label} must lie within the House, on its floor`);
    }
  }
  if (innerLevel === undefined || !near(floor - innerLevel, 6)) issues.push('The House floor must stand six amos above the Azarah (Yechezkel 41:8, Middos 3:6)');
  if (!near(house.x1 - house.x0, 100) || !near(house.z1 - house.z0, 100) || !innerBox || !near(house.x1, innerBox.x0)) {
    issues.push('The House must measure 100 × 100 amos and stand west of the inner court (Yechezkel 41:13–14)');
  }
  if (!near(heichal.x1 - heichal.x0, 40) || !near(heichal.z1 - heichal.z0, 20)) issues.push('The Heichal must measure 40 × 20 amos (Yechezkel 41:2)');
  if (!near(devir.x1 - devir.x0, 20) || !near(devir.z1 - devir.z0, 20)) issues.push('The Devir must measure 20 × 20 amos (Yechezkel 41:4)');
  if (!(ulam.x0 >= heichal.x1 && heichal.x0 > devir.x1)) issues.push('Ulam, Heichal and Devir must follow from east to west');
  const partition = zoneBox(spec.partition);
  if (!near(partition.x0, devir.x1) || !near(partition.x1, heichal.x0) || !near(partition.x1 - partition.x0, 2)) {
    issues.push('A partition of two amos must stand between the Heichal and the Devir (Yechezkel 41:3)');
  }
  const ulamSteps = spec.ulamSteps;
  const flights = built('Ulam steps', ulamSteps.primitiveIds).flatMap((p) =>
    p.kind === 'stairs' && p.layout.shape === 'straight' && p.collider === 'walkable' ? [p.layout] : []);
  const depths = flights.flatMap((f) => (f.depths ?? []).map(resolve));
  const tops = flights.flatMap((f) => f.tops.map(resolve));
  const run = depths.reduce((a, b) => a + b, 0);
  const part = run / ULAM_TREAD_PARTS.reduce<number>((a, b) => a + b, 0);
  const declared = ulamSteps.depths.map(resolve);
  const [from, to] = [resolve(ulamSteps.from), resolve(ulamSteps.to)];
  const stairs = flights.length === 1 ? hull(piecesOf(built('Ulam steps', ulamSteps.primitiveIds)[0]!, resolve, true)) : undefined;
  if (flights.length !== 1 || depths.length !== 12 || tops.length !== 12 || innerLevel === undefined || !near(from, innerLevel) || !near(to, floor) ||
      !tops.every((top, i) => near(top, from + (i + 1) / 2)) || !depths.every((d, i) => near(d, part * ULAM_TREAD_PARTS[i]!) && near(d, declared[i]!)) ||
      !stairs || !near(stairs.x0, house.x1) || !near(stairs.y0, innerLevel)) {
    issues.push('Twelve steps of half an amah must climb from the Azarah to the Ulam, with landings of 3, 3 and 4 parts (Middos 3:6)');
  }

  // Beis HaChalifos: a room in each wing of the Ulam, open from the Ulam through its passage (Middos 4:7).
  const colliders = spec.primitives.filter(collides);
  const clear = (b: MeasureBounds) => {
    const v = box(b, resolve);
    const room = { x0: v.x0 + 0.05, x1: v.x1 - 0.05, y0: v.y0 + 0.2, y1: v.y1 - 0.05, z0: v.z0 + 0.05, z1: v.z1 - 0.05 };
    return colliders.every((p) => !piecesOf(p, resolve, true).some((piece) => intersects(room, piece)));
  };
  const chalifos = spec.beisHaChalifos.sides;
  if (chalifos.length !== 2 || new Set(chalifos.map(({ room }) => Math.sign(centre(box(room, resolve))[2]))).size !== 2 ||
      !chalifos.every(({ passage, room, primitiveIds }) => {
        const [p, r] = [box(passage, resolve), box(room, resolve)];
        return built('Beis HaChalifos', primitiveIds).length > 0 && clear(passage) && clear(room) && near(p.y0, floor) &&
          (near(p.z0, ulam.z1) || near(p.z1, ulam.z0)) && overlaps({ ...p, z0: p.z0 - 1e-3, z1: p.z1 + 1e-3 }, r);
      })) {
    issues.push('Beis HaChalifos must have a room in each wing of the Ulam, reached from the Ulam (Middos 4:7)');
  }

  // The Paroches and the doors of the Devir: two doors of two folding leaves each, folded back against the jambs.
  const paroches = built('Paroches', spec.partition.paroches.primitiveIds);
  if (!paroches.length || !paroches.every((p) => { const b = extent(p); return !!b && contains({ ...partition, y0: -Infinity, y1: Infinity }, b); })) {
    issues.push('The Paroches must hang within the partition of the Devir');
  }
  const { doors } = spec.partition;
  const leaves = built('Devir doors', doors.primitiveIds);
  const doorway = spec.clearances?.find(({ id }) => id === 'devir-doorway');
  const way = doorway && box(doorway.bounds, resolve);
  if (doors.count !== 2 || doors.leavesPerDoor !== 2 || leaves.length !== 4 || !way || !leaves.every((leaf) => {
    const b = extent(leaf);
    return !!b && !collides(leaf) && b.x0 >= partition.x0 - 1e-6 && b.x1 <= partition.x1 + 1e-6 && b.y1 - b.y0 > 15 &&
      (b.z0 >= way.z1 || b.z1 <= way.z0);
  }) || new Set(leaves.map((leaf) => Math.sign(centre(extent(leaf)!)[2]))).size !== 2) {
    issues.push('The Devir must have two doors, each of two folding leaves, folded back to leave its doorway open (Yechezkel 41:23–24)');
  }

  // The altar and the Kevesh from the south.
  const altarParts = built('Altar', spec.altar.primitiveIds);
  const topY = resolve(spec.altar.topY);
  const walkTops = altarParts.filter((p) => p.collider === 'walkable').flatMap((p) => piecesOf(p, resolve, true));
  const base = hull(walkTops);
  const [sx, , sz] = spec.altar.size.map(resolve) as [number, number, number];
  if (innerLevel === undefined || !near(topY, innerLevel + 53 / 6) || sx !== 32 || sz !== 32 || !base || !near(base.x1 - base.x0, 32) ||
      !near(base.z1 - base.z0, 32) || !near(base.y1, topY) || !innerBox || !inPlan(centre(base), innerBox)) {
    issues.push('The altar must be 32 × 32 amos at its base, its hearth 53 tefachim above the Azarah (Middos 3:1)');
  }
  const [ramp] = built('Kevesh', spec.altar.kevesh.primitiveIds);
  if (ramp?.kind !== 'ramp' || ramp.axis !== 'z' || !base || innerLevel === undefined ||
      !near(Math.min(resolve(ramp.from), resolve(ramp.to)), base.z1 - 5 / 3, 0.1) || !near(Math.abs(resolve(ramp.to) - resolve(ramp.from)), 32) ||
      !near(Math.max(resolve(ramp.fromY), resolve(ramp.toY)), topY) || !near(Math.min(resolve(ramp.fromY), resolve(ramp.toY)), innerLevel)) {
    issues.push('The Kevesh must rise thirty-two amos from the south to the top of the altar (Middos 3:3)');
  }

  // Beis HaMitbachayim: twenty-four rings, and eight marble tables between eight Nanasin, north of the altar (Middos 3:5).
  const { rings, tables, nanasin } = spec.beisHaMitbachayim;
  const ringAt = centres('Rings', rings.primitiveIds);
  const tableAt = centres('Tables', tables.primitiveIds);
  const postAt = centres('Nanasin', nanasin.primitiveIds);
  const north = (c: readonly number[]) => !!innerBox && inPlan(c, innerBox) && c[2]! < (base?.z0 ?? 0) + 1e-6;
  if (ringAt.length !== 24 || tableAt.length !== 8 || postAt.length !== 8 || ![...ringAt, ...tableAt, ...postAt].every(north) ||
      !tableAt.every(([x, , z]) => postAt.some(([px, , pz]) => px < x && near(pz, z)) && postAt.some(([px, , pz]) => px > x && near(pz, z)))) {
    issues.push('Beis HaMitbachayim must have 24 rings, and 8 marble tables between 8 Nanasin, north of the altar (Middos 3:5)');
  }

  // The Kiyor between the Ulam and the altar, drawn to the south, with its Muchni (Middos 3:6, Yoma 37a); the Magrefah by it.
  const kiyor = centres('Kiyor', spec.kiyor.primitiveIds);
  const muchni = centres('Muchni', spec.kiyor.muchni.primitiveIds);
  const magrefah = centres('Magrefah', spec.kiyor.magrefah.primitiveIds);
  if (!kiyor.length || muchni.length !== 1 || magrefah.length !== 1 || !innerBox || !base || !stairs ||
      ![...kiyor, ...muchni].every((c) => c[2] > 0 && inPlan(c, innerBox) && c[0] < base.x0 && c[0] > stairs.x1) ||
      !(magrefah[0]![0] > stairs.x1 && magrefah[0]![0] < base.x0 && inPlan(magrefah[0]!, innerBox))) {
    issues.push('The Kiyor and its Muchni must stand between the Ulam and the altar, to the south, with the Magrefah between them (Middos 3:6)');
  }

  // The vessels: the Menorah south, the Shulchan north, the golden altar east of them, and the Aron in the Devir.
  const { menoros, shulchanos, mizbeachHaZahav, aron } = spec.vessels;
  const lamps = centres('Menorah', menoros.primitiveIds);
  const table = centres('Shulchan', shulchanos.primitiveIds);
  const censer = centres('Golden altar', mizbeachHaZahav.primitiveIds);
  if (lamps.length !== 1 || table.length !== 1 || censer.length !== 1 || !(lamps[0]![2] > 0) || !(table[0]![2] < 0) ||
      ![...lamps, ...table, ...censer].every((c) => inPlan(c, heichal)) || !(censer[0]![0] > lamps[0]![0])) {
    issues.push('The Heichal must hold the Menorah in the south, the Shulchan in the north and the golden altar east of them');
  }
  const ark = built('Aron', aron.primitiveIds);
  if (!ark.some(collides) || !ark.every((p) => { const b = extent(p); return !!b && inPlan(centre(b), devir); })) {
    issues.push('The Aron HaBris must stand in the Devir');
  }

  // The side chambers on three floors (Yechezkel 41:5–6), the Gizrah and the Binyan Achorai (Yechezkel 41:12–15).
  const cells = spec.taim.stories.map(({ primitiveIds }) => built('Ta’im', primitiveIds));
  if (cells.length !== 3 || cells.flat().length !== 33 || !cells.every((story) => story.every((p) => {
    const b = extent(p);
    return !!b && !collides(p) && inPlan(centre(b), house) && !inPlan(centre(b), heichal) && !inPlan(centre(b), devir);
  }))) {
    issues.push('The House must have thirty-three side chambers on three floors round the Heichal and Devir (Yechezkel 41:6)');
  }
  const gizrah = zoneBox(spec.gizrah);
  const binyan = zoneBox(spec.binyanAchorai);
  if (!built('Gizrah', spec.gizrah.primitiveIds).length || !near(gizrah.x1, house.x0) || !near(gizrah.x1 - gizrah.x0, 20) ||
      !near(binyan.x1, gizrah.x0) || !near(binyan.x1 - binyan.x0, 80) || !near(binyan.z1 - binyan.z0, 100) ||
      !built('Binyan Achorai', spec.binyanAchorai.primitiveIds).some(collides)) {
    issues.push('The Gizrah of twenty amos and the Binyan Achorai of 80 × 100 amos must stand west of the House (Yechezkel 41:12–15)');
  }

  for (const [label, place] of Object.entries(spec.places ?? {})) {
    if (!built(`Place ${label}`, place.primitiveIds).length) issues.push(`Place ${label} has no primitives`);
  }
  for (const element of sourced) {
    if (!SOURCE_IDS.has(element.sourceId)) issues.push(`Unknown era sourceId "${element.sourceId}"`);
  }
  return issues;
}
