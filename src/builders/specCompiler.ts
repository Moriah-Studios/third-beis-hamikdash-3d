import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SOURCE_ENTRIES } from '../data/sources';
import { BASE_AMAH_METERS, toCanonicalAmos } from '../data/units';
import type { Measure } from '../data/units';
import type { MaterialLibrary } from '../materials/textures';
import type {
  ArchitecturalSpec, Colonnade, Drape, EraArchitecturalSpec, MeasureBounds, MeasureSpan, SpecPrimitive, SpecState, Wall,
} from '../specs/schema';

interface Box {
  x0: number; x1: number;
  z0: number; z1: number;
  y0: number; y1: number;
}

type Footprint =
  | { shape: 'circle'; cx: number; cz: number; radius: number }
  | { shape: 'semicircle'; cx: number; cz: number; radius: number; innerRadius: number }
  | { shape: 'slope'; axis: 'x' | 'z'; from: number; to: number; fromY: number; toY: number; clampEnds?: true };

/** JSON-safe collider record, with optional canonical coordinates for a curved footprint or slope. */
export type CompiledSolid = Box & { noFloor?: true } & (Footprint | { shape?: undefined });
type Piece = Box & (Footprint | { shape?: undefined });
type Resolve = (measure: Measure) => number;

const sourceIds = new Set(SOURCE_ENTRIES.map(({ id }) => id));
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
    case 'drape':
      return [box((collision && primitive.collisionBounds) || primitive.bounds, resolve)];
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
        return layout.tops.map((top, i) => {
          const a = from + i * step, b = i + 1 === layout.tops.length ? to : from + (i + 1) * step;
          return along(layout.axis, Math.min(a, b), Math.max(a, b), c0, c1, y0, resolve(top));
        });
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

/** Evaluate the top of an exported solid, including the legacy strict column perimeter. */
export function solidTop(solid: CompiledSolid, x: number, z: number): number {
  switch (solid.shape) {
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
    if (!sourceIds.has(sourceId)) issues.push(`${id}: unknown sourceId "${sourceId}"`);
    if (!primitive.material) issues.push(`${id}: missing material alias`);
    if ('bounds' in primitive && !validBox(box(primitive.bounds, resolve))) issues.push(`${id}: invalid bounds`);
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
      case 'stairs':
        if (!pieces.length || pieces.some((piece) => piece.shape === 'semicircle' && piece.innerRadius >= piece.radius)) {
          issues.push(`${id}: invalid stair treads`);
        }
        break;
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

function geometryOf(piece: Piece): THREE.BufferGeometry {
  const { x0, x1, y0, y1, z0, z1 } = piece;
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
      columns.castShadow = columns.receiveShadow = true;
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
      const geometry = parts.length === 1 ? parts[0]! : mergeGeometries(parts)!;
      if (parts.length > 1) for (const part of parts) part.dispose();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = sourceId;
      mesh.userData.sourceId = sourceId;
      mesh.castShadow = mesh.receiveShadow = true;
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

export function validateEraSpec(spec: EraArchitecturalSpec): string[] {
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
  if (posts.length !== 60 || new Set(posts.map(([x, z]) => `${x},${z}`)).size !== 60 ||
      !posts.every(onPerimeter) || ![court.z0, court.z1].every((corner) =>
        posts.some(([x, z]) => same(x, court.x1) && same(z, corner)))) {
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
  if (!inside(aron.at.map(resolve), devir)) issues.push('Aron must stand in the Devir');
  if (!(resolve(spec.kiyor.at[2]) > 0) || !inside(spec.kiyor.at.map(resolve), court)) {
    issues.push('Kiyor must stand south of the courtyard axis');
  }
  if (!inside(spec.altar.at.map(resolve), court) ||
      !spec.altar.size.every((value, i) => same(resolve(value), i === 1 ? 3 : 5)) ||
      spec.altar.construction !== (spec.id === 'mishkan' ? 'hollow-earth-filled' : 'stone')) {
    issues.push('Courtyard altar must have the era’s construction and measure 5 × 5 × 3 amos');
  }
  for (const element of [spec.courtyard, spec.courtyard.posts, spec.kodesh, spec.devir, spec.paroches,
    spec.paroches.pillars, spec.altar, spec.kiyor, ...Object.values(spec.vessels)]) {
    if (!sourceIds.has(element.sourceId)) issues.push(`Unknown era sourceId "${element.sourceId}"`);
  }
  return issues;
}
