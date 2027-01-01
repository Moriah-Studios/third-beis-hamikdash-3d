import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeAttributes, mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  AMAH,
  TEFACH,
  ARON,
  BEIS_HAMITBACHAYIM,
  COLORS,
  HEICHAL,
  INSTRUMENTS,
  KEVESH,
  KIYOR,
  KODESH_HAKODASHIM,
  KOHANIM_CHAMBERS,
  MENORAH,
  MIZBEACH_HAOLAH,
  MIZBEACH_HAZAHAV,
  NORTH_GATE_SERVICE,
  SHULCHAN,
  ULAM,
  ULAM_TABLES,
  amah,
  meters,
  type Bounds,
  type Item,
  type Vec3,
} from '../data/dimensions';
import type { ShittahOptions } from '../data/shittos';
import { tagSource } from '../engine/sourceTags';
import { IndexedGeometryBuilder } from '../engine/indexedGeometry';
import { drain, type Steps } from '../engine/steps';
import { detailLevels, indexExact, simplifyGeometry } from '../engine/visibility';
import { chamferBox, goldenRoom, registerInteriorEnvMaterial } from './templeArchitecture';
import { applyBoxUV, type MaterialLibrary } from '../materials/textures';
import {
  GOLD_REFLECTANCE,
  createAltarFireSystem,
  createKetoresIncenseSystem,
  createMenorahFlame,
  createPropheticWaterMaterial,
  mendNormals,
  seededRandom,
  type AnimatedEffect,
  type AtmosphereState,
} from '../materials/shaders';

export interface BuiltVessels {
  group: THREE.Group;
  /** Release linked materials owned by the bundle before the shared library is torn down. */
  dispose?: () => void;
  update: (elapsed: number) => void;
  /** Light of the hour for every fire, flame and incense cloud. Call it when the light preset changes. */
  setAtmosphere?: (state: AtmosphereState) => void;
}

type Group = THREE.Group;
type Mat = THREE.Material;
/** Radius and height of each point. In chased gold a third number below 1 browns the hollows. */
type Profile = readonly (readonly [r: number, y: number, light?: number])[];
const sides = [-1, 1];
const tau = 2 * Math.PI;
const hand = TEFACH / AMAH;
const fluteDepth = 0.048;
const origin: Vec3 = [0, 0, 0];
const up = new THREE.Vector3(0, 1, 0);
const vec = (p: Vec3) => new THREE.Vector3(...p);
const mid = (a: number, b: number) => (a + b) / 2;
const finishes = new Map<string, THREE.MeshStandardMaterial>();
function finish(color: THREE.ColorRepresentation, roughness = 0.7, doubleSide = false, noPointLights = true) {
  const key = `${new THREE.Color(color).getHexString()}_${roughness}_${doubleSide ? 1 : 0}_${noPointLights ? 1 : 0}`;
  let mat = finishes.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (noPointLights) mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
    finishes.set(key, mat);
  }
  return mat;
}

/** Sections completely enclosed in Kodesh HaKodashim or tiny indoor/shelf props that sunlight never casts shadows from. */
const NO_SHADOW_SECTIONS: ReadonlySet<string> = new Set([
  'Aron HaBris',
  'Aron poles',
  'Kapores',
  'Kapores cheruv',
  'Olivewood cheruv',
  'Luchos and Sefer Torah',
  'Tzintzenes HaMan',
  'Mateh Aharon',
  'Lechem HaPanim',
  'Kanim',
  'Bazichei Levonah',
  'Shofar',
  'Magrefah',
  'Magrefah (1000-sound pipes)',
  'Magrefah (bronze shovel)',
  'Duchan Kinoros',
  'Duchan Kinoros (7 strings)',
  'Duchan Kinoros (8 strings)',
  'Duchan Kinoros (10 strings)',
  'Sacred measures',
  'Sacred measures (seven separate)',
  'Sacred measures (graduated Hin)',
  'Kalpi and Goralos',
  'Shitin Vault',
  'Lishkas HaKeilim',
  'Golden altar sprinkling stance',
  'Devir matzlif arc',
  'Tamid ketores handoff',
  'Altar top kodshei whole',
  'Altar top kodshei north',
]);

export function at(parent: Group, p: Vec3, name = '') {
  const node = new THREE.Group();
  node.position.set(...p);
  node.name = name;
  parent.add(node);
  return node;
}

export function mesh(parent: Group, mat: Mat, geo: THREE.BufferGeometry, p: Vec3 = origin) {
  const part = new THREE.Mesh(geo, mat);
  part.position.set(...p);
  part.castShadow = !mat.transparent;
  part.receiveShadow = true;
  parent.add(part);
  return part;
}

// Work in amos until the assembly reaches the scene. Project textures at their
// physical tile size, including the offset between adjoining masonry sections.
export function mapped(g: THREE.BufferGeometry, m: Mat, p: Vec3) {
  const tile = m.userData.tileMeters;
  if (!tile) return g;
  const out = applyBoxUV(g, [tile[0] / AMAH, tile[1] / AMAH], p);
  if (out !== g && !sharedPrimitives.has(g)) g.dispose();
  return out;
}

// Only the synchronous main workshop shares these read-only primitives.
// Studio builders and external callers still get independent, editable meshes.
let templates: Map<string, THREE.BufferGeometry> | undefined;
const sharedPrimitives = new WeakSet<THREE.BufferGeometry>();

function primitive(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  if (!templates) return make();
  const cached = templates.get(key);
  if (cached) return cached;
  const g = make();
  if (!g.index) indexExact(g);
  templates.set(key, g);
  sharedPrimitives.add(g);
  return g;
}

export function box(parent: Group, mat: Mat, p: Vec3, size: Vec3, bevel = 0) {
  const make = () => bevel ? new RoundedBoxGeometry(...size, 1, bevel) : new THREE.BoxGeometry(...size);
  // Box projection returns a private UV stream for each placement.
  const geometry = mat.userData.tileMeters ? primitive(`box/${size}/${bevel}`, make) : make();
  return mesh(parent, mat, mapped(geometry, mat, p), p);
}

/** A block with crisp 45-degree arrises, as dressed stone has. It has 44 triangles, and a rounded `box` has 108. */
function hewn(parent: Group, mat: Mat, p: Vec3, size: Vec3, bevel: number) {
  return mesh(parent, mat, mapped(chamferBox(...size, bevel), mat, p), p);
}

export function slab(parent: Group, mat: Mat, { x, y, z }: Bounds, bevel = 0) {
  box(parent, mat, [mid(...x), mid(...y), mid(...z)], [x[1] - x[0], y[1] - y[0], z[1] - z[0]], bevel);
}

export function oval(parent: Group, mat: Mat, p: Vec3, radii: Vec3, n = 12) {
  return mesh(parent, mat, primitive(`oval/${n}/${radii}`, () => new THREE.SphereGeometry(1, n, Math.max(6, n / 2)).scale(...radii)), p);
}

/** The half of an oval that stands out of a flat ground, towards `axis`. */
function relief(parent: Group, mat: Mat, p: Vec3, radii: Vec3, axis: 'y' | 'z') {
  return mesh(parent, mat, primitive(`relief/${axis}/${radii}`, () => {
    const dome = new THREE.SphereGeometry(1, 8, 3, 0, tau, 0, Math.PI / 2);
    if (axis === 'z') dome.rotateX(Math.PI / 2);
    return dome.scale(...radii);
  }), p);
}

export function rod(parent: Group, mat: Mat, a: Vec3, b: Vec3, r: number, tip = r, n = 12) {
  const d = vec(b).sub(vec(a));
  const length = d.length();
  const part = mesh(parent, mat, primitive(`rod/${tip}/${r}/${length}/${n}`, () => new THREE.CylinderGeometry(tip, r, length, n)));
  part.position.lerpVectors(vec(a), vec(b), 0.5);
  part.quaternion.setFromUnitVectors(up, d.normalize());
  return part;
}

export function tube(parent: Group, mat: Mat, path: Vec3[], r: number, steps = 16) {
  const curve = new THREE.CatmullRomCurve3(path.map(vec));
  const g = new THREE.TubeGeometry(curve, steps, r, 8);
  const tile = mat.userData?.tileMeters as readonly [number, number] | undefined;
  if (tile) {
    const uv = g.getAttribute('uv');
    const uRep = (curve.getLength() * AMAH) / tile[0];
    const vRep = Math.max(1, Math.round((tau * r * AMAH) / tile[1]));
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uRep, uv.getY(i) * vRep);
    uv.needsUpdate = true;
  }
  return mesh(parent, mat, g);
}

export function ring(
  parent: Group,
  mat: Mat,
  p: Vec3,
  r: number,
  wire: number,
  axis: 'x' | 'y' | 'z' = 'y',
  radialSegments?: number,
  tubularSegments?: number,
) {
  const radial = radialSegments ?? (r > 0.8 || wire < 0.03 ? 6 : 8);
  const tubular = tubularSegments ?? (r > 0.8 ? 32 : r > 0.1 ? 24 : 16);
  const tile = mat.userData?.tileMeters as readonly [number, number] | undefined;
  const g = primitive(`ring/${r}/${wire}/${radial}/${tubular}/${tile}`, () => {
    const torus = new THREE.TorusGeometry(r, wire, radial, tubular);
    if (tile) {
      const uv = torus.getAttribute('uv');
      const uRep = Math.max(1, Math.round((tau * r * AMAH) / tile[0]));
      const vRep = Math.max(1, Math.round((tau * wire * AMAH) / tile[1]));
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uRep, uv.getY(i) * vRep);
      uv.needsUpdate = true;
    }
    return torus;
  });
  const part = mesh(parent, mat, g, p);
  if (axis === 'x') part.rotateY(Math.PI / 2);
  if (axis === 'y') part.rotateX(Math.PI / 2);
  return part;
}

// Guarantee every vertex normal is strictly unit length (zero/degenerate cap normals trigger GLTFExporter warnings).
function ensureUnitNormals(g: THREE.BufferGeometry, fallbackDir?: THREE.Vector3) {
  const normals = g.getAttribute('normal');
  if (!normals) return;
  const fx = fallbackDir ? fallbackDir.x : 0;
  const fy = fallbackDir ? fallbackDir.y : 1;
  const fz = fallbackDir ? fallbackDir.z : 0;
  let dirty = false;
  for (let i = 0; i < normals.count; i++) {
    const nx = normals.getX(i);
    const ny = normals.getY(i);
    const nz = normals.getZ(i);
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-6) {
      normals.setXYZ(i, fx, fy, fz);
      dirty = true;
    } else if (Math.abs(len - 1) > 0.0004) {
      normals.setXYZ(i, nx / len, ny / len, nz / len);
      dirty = true;
    }
  }
  if (dirty) normals.needsUpdate = true;
}

// Rebuild highlights across a deformed surface's UV seam, including the
// duplicate vertices that meet at each pole but have separate UVs.
function radialNormals(g: THREE.BufferGeometry, segments: number, lathe = false) {
  g.computeVertexNormals();
  const normals = g.getAttribute('normal');
  const pos = g.getAttribute('position');
  const rings = pos.count / (segments + 1);
  const sum = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const stride = lathe ? rings : 1;
  for (let i = 0; i < rings; i++) {
    const first = lathe ? i : i * (segments + 1);
    const pole =
      sum.fromBufferAttribute(pos, first).distanceToSquared(tmp.fromBufferAttribute(pos, first + stride)) < 1e-14;
    const step = pole ? 1 : segments;
    sum.setScalar(0);
    for (let j = 0; j <= segments; j += step) sum.add(tmp.fromBufferAttribute(normals, first + j * stride));
    if (sum.lengthSq() < 1e-12 && pole && rings > 1) {
      // Closed cap pole whose fan normals cancelled or vanished: orient along axis from neighbor ring.
      const neighbor = i === 0 ? 1 : i - 1;
      const nFirst = lathe ? neighbor : neighbor * (segments + 1);
      sum.setScalar(0);
      for (let j = 0; j < segments; j++) sum.add(tmp.fromBufferAttribute(pos, nFirst + j * stride));
      sum.multiplyScalar(1 / segments);
      tmp.fromBufferAttribute(pos, first);
      sum.subVectors(tmp, sum);
    }
    if (sum.lengthSq() < 1e-12) sum.set(0, 1, 0);
    else sum.normalize();
    for (let j = 0; j <= segments; j += step) normals.setXYZ(first + j * stride, sum.x, sum.y, sum.z);
  }
  ensureUnitNormals(g);
}

/** A tube whose radius changes on the way, from f = 0 to f = 1. `turn` runs from 0 to 1 around it, for flutes. */
function tapered(curve: THREE.Curve<THREE.Vector3>, steps: number, around: number, radius: (f: number, turn: number) => number) {
  const thick = Math.max(radius(0, 0), radius(1, 0));
  const g = new THREE.TubeGeometry(curve, steps, thick, around);
  const pos = g.getAttribute('position');
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const f = Math.floor(i / (around + 1)) / steps;
    const center = curve.getPointAt(f);
    p.fromBufferAttribute(pos, i).sub(center).multiplyScalar(radius(f, (i % (around + 1)) / around) / thick).add(center);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  radialNormals(g, around);
  return g;
}

/** Scale LatheGeometry UVs using integer seamless circumference wraps and cumulative profile arc length. */
function scaleLatheUV(g: THREE.BufferGeometry, profile: Profile, mat: Mat): void {
  const tile = mat.userData?.tileMeters as readonly [number, number] | undefined;
  if (!tile) return;
  const n = profile.length;
  if (n < 2) return;
  let rMax = 0;
  const s = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    const [r, y] = profile[j]!;
    if (r > rMax) rMax = r;
    if (j > 0) {
      const [pr, py] = profile[j - 1]!;
      s[j] = s[j - 1]! + Math.hypot(r - pr, y - py);
    }
  }
  const uRep = Math.max(1, Math.round((tau * rMax * AMAH) / tile[0]));
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * uRep, (s[i % n]! * AMAH) / tile[1]);
  }
  uv.needsUpdate = true;
}

// Radial fluting follows the profile itself, so even shallow chasing catches the light.
export function turned(parent: Group, mat: Mat, p: Vec3, profile: Profile, segments = 48, flutes = 0) {
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
  if (flutes) {
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getZ(i);
      const swell = 1 + fluteDepth * Math.cos(flutes * Math.atan2(x, z));
      pos.setXYZ(i, x * swell, pos.getY(i), z * swell);
    }
    radialNormals(g, segments, true);
  }
  scaleLatheUV(g, profile, mat);
  return mesh(parent, mat, g, p);
}

/** Each library has chased gold clones (studio fallback when `zone` omitted, live Heichal/Devir probe when zoned). */
const chasedGolds = new WeakMap<MaterialLibrary, THREE.MeshStandardMaterial>();
const chasedGoldsHeichal = new WeakMap<MaterialLibrary, THREE.MeshStandardMaterial>();
const chasedGoldsDevir = new WeakMap<MaterialLibrary, THREE.MeshStandardMaterial>();
export function chasedGold(m: MaterialLibrary, zone?: 'heichal' | 'devir'): THREE.MeshStandardMaterial {
  const cache = zone === 'devir' ? chasedGoldsDevir : zone === 'heichal' ? chasedGoldsHeichal : chasedGolds;
  let gold = cache.get(m);
  if (!gold) {
    gold = m.pureGold.clone();
    gold.name = 'Chased gold';
    gold.onBeforeCompile = m.pureGold.onBeforeCompile;
    gold.customProgramCacheKey = m.pureGold.customProgramCacheKey;
    gold.vertexColors = true;
    gold.envMap = goldenRoom();
    gold.envMapIntensity = 0.88;
    if (zone) {
      registerInteriorEnvMaterial(gold, zone);
      if (typeof m.linkClone === 'function') m.linkClone('pureGold', gold, { preserveColor: true });
    }
    cache.set(m, gold);
  }
  return gold;
}

/** Set the tone of every corner: 1 is bright gold, and 0 is the bottom of a hollow. */
export function tone(g: THREE.BufferGeometry, light: (i: number) => number) {
  const count = g.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([0.36, 0.17, 0.05].map((dark) => dark + (1 - dark) * light(i)), i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/**
 * A turned body in chased gold. A point that stands twice in the profile makes a sharp edge there.
 * `press` gives each point its place after the punches, from its angle to +Z, its radius and its height.
 */
export function chased(
  profile: Profile,
  segments: number,
  press?: (angle: number, r: number, y: number) => readonly [r: number, y: number],
) {
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
  const n = profile.length;
  if (press) {
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const turn = (tau * Math.floor(i / n)) / segments;
      const [r, y] = press(turn > Math.PI ? turn - tau : turn, profile[i % n]![0], profile[i % n]![1]);
      pos.setXYZ(i, r * Math.sin(turn), y, r * Math.cos(turn));
    }
    radialNormals(g, segments, true);
  }
  // Leave out the triangles without a surface, at the axis and between the two points of a sharp edge.
  const flat = (a: number, b: number) =>
    a % n !== b % n ? Math.hypot(profile[a % n]![0] - profile[b % n]![0], profile[a % n]![1] - profile[b % n]![1]) < 1e-6 : profile[a % n]![0] < 1e-6;
  const index = g.index!;
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (!flat(a, b) && !flat(b, c) && !flat(c, a)) kept.push(a, b, c);
  }
  g.setIndex(kept);
  return tone(g, (i) => profile[i % n]![2] ?? 1);
}

/** A turned fitting in plain metal that lies along `axis`. Its profile is that of `chased`. */
function fitting(parent: Group, mat: Mat, p: Vec3, axis: 'x' | 'y' | 'z', profile: Profile, segments: number, press?: Parameters<typeof chased>[2]) {
  const g = chased(profile, segments, press);
  g.deleteAttribute('color');
  if (axis === 'z') g.rotateX(Math.PI / 2);
  if (axis === 'x') g.rotateZ(-Math.PI / 2);
  return mesh(parent, mat, g, p);
}

export function around(parent: Group, count: number, make: (node: Group, i: number) => void) {
  for (let i = 0; i < count; i++) {
    const node = at(parent, origin);
    node.rotation.y = (tau * i) / count;
    make(node, i);
  }
}

/** Link the wood and coals of an effect to a source. Flames and smoke stay without a tag, so that a click passes through them. */
function tagSolids(fx: AnimatedEffect, source: string) {
  fx.object.traverse((part) => {
    if (part instanceof THREE.Mesh && !part.material.transparent) tagSource(part, source);
  });
}

// Copies of a batch for a distance: corners within each cell merge. Cells are in the
// units of the mesh, and `unit` is the length of one in metres.
// Keep a copy only when it saves at least a third of the previous one.
// `times` is how often the mesh is drawn at once.
function* coarserSteps(full: THREE.Mesh, unit = AMAH, cells = [0.012, 0.03, 0.07, 0.15, 0.32], times = 1): Steps<{ copy: THREE.Mesh; error: number }[]> {
  const list: { copy: THREE.Mesh; error: number }[] = [];
  // Feathers are thin. Their two faces merge early, so the copies wait longer than plain vessels, while exterior
  // mount views still switch to LOD1/LOD2 sooner to keep Cheruvim triangle cost balanced.
  const thin = full.name === 'Beaten gold' ? 1.1 : 0.6;
  let last = full.geometry.index!.count;
  for (const cell of cells) {
    if (last * times < 2400) break;
    const geometry = simplifyGeometry(full.geometry, cell);
    yield;
    if (geometry.index!.count > last * 0.66) continue;
    last = geometry.index!.count;
    const copy = full instanceof THREE.InstancedMesh ? full.clone() : new THREE.Mesh(geometry, full.material).copy(full);
    copy.geometry = geometry;
    list.push({ copy, error: cell * thin * unit });
  }
  return list;
}
const coarser = (...args: Parameters<typeof coarserSteps>) => drain(coarserSteps(...args));

/**
 * Give the wood, ash and coals of a fire their copies for a distance. Only `casters` throw a
 * shadow: the rest lie flat or under the wood. `unit` is the size of a unit of the meshes in metres.
 */
function lighten(fx: AnimatedEffect, unit: number, cells: number[], casters: readonly string[] = []) {
  const solids: THREE.Mesh[] = [];
  fx.object.traverse((part) => {
    if (part instanceof THREE.Mesh && !part.material.transparent) solids.push(part);
  });
  for (const full of solids) {
    full.castShadow = casters.includes(full.name);
    const parent = full.parent!;
    const coarse = coarser(full, unit, cells);
    if (coarse.length) parent.add(detailLevels([full, ...coarse.map((c) => c.copy)], [0, ...coarse.map((c) => c.error)]));
  }
}

// Bake small fittings into material batches within each landmark, retaining
// independent frustum culling between rooms. Each part owns its geometry.
function* batch(section: Group, m: MaterialLibrary, versions?: Versions): Steps<void> {
  if (versions) {
    // One material, worked more than once. The last version also gives the copies for a greater distance.
    const solids: THREE.Mesh[] = [];
    for (const group of versions.groups) {
      solids.push(bake(group, section, m)[0]!);
      yield;
    }
    section.clear();
    section.add(...solids);
    const coarse = (yield* coarserSteps(solids.at(-1)!)).filter((c) => c.error > versions.errors.at(-1)!);
    for (const full of solids) indexExact(full.geometry);
    section.add(detailLevels([...solids, ...coarse.map((c) => c.copy)], [...versions.errors, ...coarse.map((c) => c.error)]));
    return;
  }
  const show = (versions: THREE.Mesh[], errors: number[]) =>
    section.add(versions.length > 1 ? detailLevels(versions, errors) : versions[0]!);
  for (const full of bake(section, section, m)) {
    const mat = full.material as Mat;
    const coarse = mat instanceof THREE.MeshStandardMaterial && !mat.transparent ? yield* coarserSteps(full) : [];
    indexExact(full.geometry);
    show([full, ...coarse.map((c) => c.copy)], [0, ...coarse.map((c) => c.error)]);
    yield;
  }
  for (const { one, places, tints } of crowds.get(section) ?? []) {
    for (const full of bake(one, one, m)) {
      const coarse = yield* coarserSteps(full, AMAH, undefined, places.length);
      indexExact(full.geometry);
      const versions = [full, ...coarse.map((c) => c.copy)].map((part) => {
        const many = new THREE.InstancedMesh(part.geometry, part.material, places.length);
        places.forEach((place, i) => many.setMatrixAt(i, place));
        tints?.forEach((tint, i) => many.setColorAt(i, tint));
        many.computeBoundingSphere();
        Object.assign(many, { name: part.name, castShadow: part.castShadow, receiveShadow: true, userData: { ...part.userData } });
        return many;
      });
      show(versions, [0, ...coarse.map((c) => c.error)]);
    }
  }
}

/** One thing that stands in many places. `batch` draws all its copies at once, with one call for each of its materials. */
interface Crowd {
  readonly one: Group;
  readonly places: readonly THREE.Matrix4[];
  /** A colour for each copy, over that of the material. */
  readonly tints?: readonly THREE.Color[];
}
const crowds = new WeakMap<Group, Crowd[]>();

/** Build one thing about the origin, and set a copy of it at each of `places`, in the amos of the section. */
function crowd(section: Group, places: readonly THREE.Matrix4[], build: (one: Group) => void, tints?: readonly THREE.Color[]) {
  const one = new THREE.Group();
  one.name = section.name;
  build(one);
  crowds.set(section, [...(crowds.get(section) ?? []), { one, places, tints }]);
}

/** A place for a copy: where it stands, its turn about the vertical and its size. */
const place = (p: Vec3, turn = 0, size = 1) =>
  new THREE.Matrix4().compose(vec(p), new THREE.Quaternion().setFromAxisAngle(up, turn), new THREE.Vector3(size, size, size));

/** How wide a shadow a part throws: the second side of its box, or the thickness of a ring or a tube. */
function shadowWidth(part: THREE.Mesh, scale: number): number {
  const g: THREE.BufferGeometry = part.geometry;
  if (g instanceof THREE.TorusGeometry) return 2 * g.parameters.tube * scale;
  if (g instanceof THREE.TubeGeometry) return 2 * g.parameters.radius * scale;
  g.computeBoundingBox();
  return g.boundingBox!.getSize(new THREE.Vector3()).toArray().sort((a, b) => a - b)[1]! * scale;
}

/** Whether something stands in the rooms of the House. */
function housed({ elements }: THREE.Matrix4) {
  const [x, z] = [elements[12]!, elements[14]!];
  return x > KODESH_HAKODASHIM.interior.x[0] && x < ULAM.interior.x[1] && Math.abs(z) < HEICHAL.interior.z[1];
}

/** Merge what `from` holds into one mesh per material, and put those in `section` in its place. */
function bake(from: Group, section: Group, m: MaterialLibrary): THREE.Mesh[] {
  const bins = new Map<Mat, IndexedGeometryBuilder>();
  const widths = new Map<Mat, number>();
  section.updateMatrixWorld(true);
  const inverse = section.matrixWorld.clone().invert();
  const matrix = new THREE.Matrix4();
  from.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    const g: THREE.BufferGeometry = part.geometry;
    // Gold in the House mirrors the live Heichal or Devir walls around it, and not the open sky.
    const mat: Mat = part.material === m.pureGold && housed(part.matrixWorld)
      ? chasedGold(m, part.matrixWorld.elements[12]! < KODESH_HAKODASHIM.interior.x[1] ? 'devir' : 'heichal')
      : part.material;
    matrix.multiplyMatrices(inverse, part.matrixWorld);
    widths.set(mat, Math.max(widths.get(mat) ?? 0, shadowWidth(part, matrix.getMaxScaleOnAxis())));
    let bin = bins.get(mat);
    if (!bin) bins.set(mat, bin = new IndexedGeometryBuilder({ includeColor: mat.vertexColors }));
    bin.addTemplate(g, matrix);
    if (!sharedPrimitives.has(g)) g.dispose();
  });
  from.clear();
  const skipShadow = NO_SHADOW_SECTIONS.has(section.name);
  return [...bins].map(([mat, bin]) => {
    // Keep the authored vertex weights through distance simplification.
    // batch() welds the surviving geometry after generating the other levels.
    const merged = bin.build();
    const full = mesh(section, mat, merged);
    full.name = mat.name || section.name;
    if (skipShadow) {
      full.castShadow = false;
      full.userData.shadowWidth = 1e-6;
    } else {
      // From where the widest shadow in the batch is less than a pixel wide, the view leaves them all out.
      full.userData.shadowWidth = widths.get(mat)! * AMAH;
    }
    return full;
  });
}

/** Versions of what a section holds, from fine to coarse, and how far each strays from the first, in metres. */
interface Versions {
  readonly groups: readonly Group[];
  readonly errors: readonly number[];
}

export interface Workshop {
  m: MaterialLibrary;
  /** A landmark of its own, linked to a Torah source entry. `batch` keeps the group and merges what is inside. */
  section: (name: string, source: string, p?: Vec3) => Group;
  /** Build a section of one material once for each error (in metres), from fine to coarse. The view picks the version. */
  versions: (section: Group, errors: readonly number[], build: (group: Group, version: number) => void) => void;
  animate: (effect: { update(elapsed: number): void }) => void;
  effect: (effect: AnimatedEffect, p: Vec3, range: number) => void;
  /**
   * Keep what `build` makes under its own name, so that it can be shown or hidden as one thing.
   * Two groups carry the name: one for the solids, in amos, and one for flames and smoke, in metres.
   */
  named: (name: string, build: () => void) => void;
}

// A rectangular moulding with open centre.
export function frame(g: Group, m: Mat, y: number, w: number, d: number, h: number, t: number) {
  for (const s of sides) {
    box(g, m, [(s * (w - t)) / 2, y, 0], [t, h, d], t / 5);
    box(g, m, [0, y, (s * (d - t)) / 2], [w - 2 * t, h, t], t / 5);
  }
}

/**
 * A string of beads along one straight edge, turned as one body: bicone beads, each `pitch` long, from `a` along `axis`.
 * One lathe makes the whole string, so a gallery of beads costs one mesh per edge in the batch, not one per bead.
 */
function beadLine(parent: Group, mat: Mat, a: Vec3, axis: 'x' | 'z', length: number, r: number, pitch: number) {
  const count = Math.max(2, Math.round(length / pitch));
  const step = length / count;
  const profile: [number, number][] = [[0, 0]];
  for (let i = 0; i < count; i++) profile.push([r * 0.5, i * step], [r, (i + 0.5) * step]);
  profile.push([r * 0.5, length], [0, length]);
  return fitting(parent, mat, a, axis, profile, 5);
}

/** A rectangular gallery of beads about the middle of a vessel, `y` high. `w` and `d` run through the centres of the beads. */
export function beadedRim(g: Group, mat: Mat, y: number, w: number, d: number, r: number, pitch: number) {
  for (const s of sides) {
    beadLine(g, mat, [-w / 2, y, (s * d) / 2], 'x', w, r, pitch);
    beadLine(g, mat, [(s * w) / 2, y, -d / 2], 'z', d, r, pitch);
  }
}

/**
 * The Zer Zahav and its kin. A shadow-line fillet steps out under the lip, the moulded band carries a scalloped
 * course of reliefs, and a gallery of beads runs along its outer face (Shemos 25:11, 25:24, 30:3). It stays within `h`.
 */
export function crown(g: Group, gold: Mat, y: number, w: number, d: number, h: number) {
  frame(g, gold, y + h * 0.06, w + 0.034, d + 0.034, h * 0.12, h * 0.2);
  frame(g, gold, y + h * 0.2, w, d, h * 0.4, h * 0.36);
  frame(g, gold, y + h * 0.56, w + 0.022, d + 0.022, h * 0.32, h * 0.48);
  beadedRim(g, gold, y + h * 0.8, w + 0.022 - h * 0.2, d + 0.022 - h * 0.2, h * 0.1, h * 0.68);
  for (const s of sides) {
    for (const across of [true, false]) {
      const span = across ? w : d;
      const count = Math.round(span / (h * 1.15));
      for (let i = 0; i < count; i++) {
        const u = span * ((i + 0.5) / count - 0.5);
        const p: Vec3 = across ? [u, y + h * 0.73, s * (d / 2 - 0.01)] : [s * (w / 2 - 0.01), y + h * 0.73, u];
        relief(g, gold, p, [h * 0.29, h * 0.27, h * 0.29], 'y');
      }
    }
  }
}

/**
 * The chased fields on the four sides of a gold-clad vessel. With `framed`, a chamfered border stands round the edge of each
 * field and leaves a recessed reveal between itself and the raised inner panel, as on the walls of the Aron.
 */
export function panels(g: Group, gold: Mat, w: number, h: number, d: number, framed = false) {
  for (const s of sides) {
    for (const across of [true, false]) {
      const span = across ? w : d;
      const face = at(g, across ? [0, h / 2, (s * d) / 2] : [(s * w) / 2, h / 2, 0]);
      face.rotation.y = across ? (s === 1 ? 0 : Math.PI) : (s * Math.PI) / 2;
      const count = Math.max(1, Math.round(span / 0.84));
      const width = (span - 0.1) / count;
      for (let j = 0; j < count; j++) {
        const field = at(face, [(j - (count - 1) / 2) * width, 0, 0]);
        // In chased gold the ground is browner than the rosette and the leaves that stand on it.
        tone(box(field, gold, origin, [width - 0.036, h - 0.26, 0.053], 0.024).geometry, () => 0.3);
        tone(box(field, gold, [0, 0, 0.022], [width - 0.104, h - 0.34, 0.038], 0.018).geometry, () => 0.55);
        if (framed) {
          const [fw, fh, bar] = [width - 0.036, h - 0.26, 0.02];
          for (const k of sides) {
            hewn(field, gold, [0, (k * (fh - bar)) / 2, 0.03], [fw - 0.004, bar, 0.03], 0.007);
            hewn(field, gold, [(k * (fw - bar)) / 2, 0, 0.03], [bar, fh - 2 * bar + 0.004, 0.03], 0.007);
          }
        }
        const r = width * 0.23;
        ring(field, gold, [0, 0, 0.044], r, 0.012, 'z');
        const rosette = at(field, [0, 0, 0.045]);
        rosette.rotation.x = Math.PI / 2;
        around(rosette, 8, (petal) => {
          relief(petal, gold, [0, 0, r * 0.47], [r * 0.16, 0.022, r * 0.44], 'y');
        });
        for (const k of sides) {
          const sprig = at(field, [0, k * (r + 0.024), 0.044]);
          sprig.rotation.z = k === 1 ? 0 : Math.PI;
          const l = h / 2 - 0.25 - r;
          tube(
            sprig,
            gold,
            [
              [0, 0, 0],
              [0, l * 0.5, 0],
              [0, l, 0],
            ],
            0.007,
            6,
          );
          for (const j of sides)
            for (let i = 0; i < 3; i++) {
              relief(
                sprig,
                gold,
                [j * r * (0.44 - 0.09 * i), l * (0.23 + i * 0.26), 0],
                [0.027, 0.12 * l + 0.03, 0.013],
                'z',
              ).rotateZ(-j * 0.75);
            }
        }
        oval(field, gold, [0, 0, 0.06], [0.045, 0.045, 0.018]);
      }
    }
  }
}

export function poles(g: Group, gold: Mat, x: number, y: number, z: number, length: number, radius: number, offset = 0) {
  poleRings(g, gold, x, y, z, radius);
  poleRods(g, gold, y, z, length, radius, offset);
}

/** The four rings fixed to the vessel, `x` from its middle on either side. */
export function poleRings(g: Group, gold: Mat, x: number, y: number, z: number, radius: number) {
  for (const s of sides) {
    for (const end of sides) {
      ring(g, gold, [end * x, y, s * z], radius * 1.48, radius * 0.39, 'x');
      // Keep the cast mounting boss seated flush in the outer gold wall (strictly outside inner acacia/gold shells).
      oval(g, gold, [end * x, y, s * (z - radius * 1.34)], [radius * 1.2, radius * 1.4, radius * 0.36]);
      taba(g, gold, [end * x, y, s * (z - radius * 1.4)], 'z', s, radius);
      poleSleeve(g, gold, [end * x, y, s * z], radius);
    }
  }
}

/** The four rings on the long sides of the Aron, for the short poles (Ramban on Shemos 25:15), with their bosses and sleeves. */
export function aronShortRings(g: Group, gold: Mat, sideX: number, y: number, z: number, radius: number) {
  for (const s of sides) {
    for (const end of sides) {
      ring(g, gold, [s * sideX, y, end * z], radius * 1.48, radius * 0.39, 'z');
      oval(g, gold, [s * (sideX - radius * 1.34), y, end * z], [radius * 0.36, radius * 1.4, radius * 1.2]);
      taba(g, gold, [s * (sideX - radius * 1.4), y, end * z], 'x', s, radius);
      poleSleeve(g, gold, [s * sideX, y, end * z], radius, 'z');
    }
  }
}

/**
 * A Taba'as: a cast mounting boss with a stepped flange and a collar, seated on the wall of the vessel at `p` and standing out
 * along `axis` towards `side`. The ring of the pole (Shemos 25:12, 30:4) is fixed on it. `radius` is that of the pole.
 */
export function taba(parent: Group, mat: Mat, p: Vec3, axis: 'x' | 'z', side: number, radius: number) {
  const R = radius;
  const g = chased(
    [
      [0, 0],
      [2.15 * R, 0],
      [2.2 * R, 0.14 * R],
      [1.7 * R, 0.26 * R],
      [1.78 * R, 0.4 * R],
      [1.38 * R, 0.52 * R],
      [1.1 * R, 0.62 * R],
      [0, 0.66 * R],
    ],
    16,
  );
  g.deleteAttribute('color');
  // Seat the base on the wall and send it outward, from +Y to the side that `axis` and `side` name.
  if (axis === 'z') g.rotateX((side * Math.PI) / 2);
  else g.rotateZ((-side * Math.PI) / 2);
  return mesh(parent, mat, g, p);
}

/** A sleeve of cast gold about a pole where it passes through its ring, with a flared lip at either end. */
function poleSleeve(parent: Group, mat: Mat, p: Vec3, radius: number, axis: 'x' | 'z' = 'x') {
  const R = radius;
  fitting(
    parent,
    mat,
    p,
    axis,
    [
      [0, -0.78 * R],
      [1.06 * R, -0.78 * R],
      [1.3 * R, -0.66 * R],
      [1.1 * R, -0.52 * R],
      [1.08 * R, 0.52 * R],
      [1.3 * R, 0.66 * R],
      [1.06 * R, 0.78 * R],
      [0, 0.78 * R],
    ],
    12,
  );
}

/** The two poles that run through the rings, with the caps on their ends. */
export function poleRods(g: Group, gold: Mat, y: number, z: number, length: number, radius: number, offset = 0) {
  for (const s of sides) {
    rod(g, gold, [offset - length / 2, y, s * z], [offset + length / 2, y, s * z], radius, radius, 24);
    for (const end of sides) ring(g, gold, [offset + end * (length / 2 - radius), y, s * z], radius, radius * 0.22, 'x');
  }
}

/**
 * The two rings and two poles of the golden altar. Shemos 30:4 says "two golden rings", one on each of two sides under the
 * Zer, and Rashi reads these as two corners. They stand at opposite corners (south-east and north-west), each with its pole
 * centered symmetrically on x = 0 so the altar is carried evenly by one pole on each side. The Aron and the Shulchan keep four rings (`poles`).
 */
export function altarRings(g: Group, gold: Mat, x: number, y: number, z: number, length: number, radius: number) {
  for (const s of sides) {
    ring(g, gold, [s * x, y, s * z], radius * 1.48, radius * 0.39, 'x');
    oval(g, gold, [s * x, y, s * (z - radius * 1.65)], [radius * 1.2, radius * 1.4, radius]);
    taba(g, gold, [s * x, y, s * (z - radius * 1.4)], 'z', s, radius);
    poleSleeve(g, gold, [s * x, y, s * z], radius);
    rod(g, gold, [-length / 2, y, s * z], [length / 2, y, s * z], radius, radius, 24);
    for (const end of sides) ring(g, gold, [end * (length / 2 - radius), y, s * z], radius, radius * 0.22, 'x');
  }
}

// ---------------------------------------------------------------------------
// Cheruvim
// ---------------------------------------------------------------------------

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bell = (x: number, width: number) => Math.exp(-((x / width) ** 2));

let hammeredDentMap: THREE.DataTexture | null = null;

/** Pre-baked 256×256 seamless Voronoi hammered-dent map: RG = tangent dent slope, B = burnish noise, A = dent height. */
function getHammeredDentMap(): THREE.DataTexture {
  if (hammeredDentMap) return hammeredDentMap;
  const size = 256;
  const cells = 12;
  const rand = seededRandom(2518);
  const cx = new Float32Array(cells * cells);
  const cy = new Float32Array(cells * cells);
  for (let i = 0; i < cells * cells; i++) {
    cx[i] = 0.15 + 0.70 * rand();
    cy[i] = 0.15 + 0.70 * rand();
  }
  // Two-octave periodic value noise for soft burnish variation.
  const makeGrid = (p: number) => Float32Array.from({ length: p * p }, () => rand());
  const g1 = makeGrid(4), g2 = makeGrid(8);
  const samplePeriodic = (grid: Float32Array, p: number, u: number, v: number): number => {
    const x = u * p, y = v * p;
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const x0 = ((ix % p) + p) % p, x1 = (x0 + 1) % p;
    const y0 = (((iy % p) + p) % p) * p, y1 = ((((iy + 1) % p) + p) % p) * p;
    const lo = grid[y0 + x0]! + (grid[y0 + x1]! - grid[y0 + x0]!) * sx;
    const hi = grid[y1 + x0]! + (grid[y1 + x1]! - grid[y1 + x0]!) * sx;
    return lo + (hi - lo) * sy;
  };
  const data = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    const vf = (py + 0.5) / size;
    const v = vf * cells;
    const iy = Math.floor(v);
    for (let px = 0; px < size; px++) {
      const uf = (px + 0.5) / size;
      const u = uf * cells;
      const ix = Math.floor(u);
      let sumX = 0, sumY = 0, sumD = 0, total = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = (((iy + dy) % cells) + cells) % cells;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = (((ix + dx) % cells) + cells) % cells;
          const idx = ny * cells + nx;
          const rx = u - (ix + dx + cx[idx]!);
          const ry = v - (iy + dy + cy[idx]!);
          const d2 = rx * rx + ry * ry;
          const w = Math.exp(-18.0 * d2);
          sumX += rx * w;
          sumY += ry * w;
          sumD += d2 * w;
          total += w;
        }
      }
      const inv = 1 / Math.max(total, 1e-5);
      const dentX = sumX * inv;
      const dentY = sumY * inv;
      const dentH = clamp01(1.0 - sumD * inv * 3.2);
      const worn = samplePeriodic(g1, 4, uf, vf) * 0.65 + samplePeriodic(g2, 8, uf, vf) * 0.35;
      const o = (py * size + px) * 4;
      data[o] = Math.round(clamp01(dentX * 1.45 + 0.5) * 255);
      data[o + 1] = Math.round(clamp01(dentY * 1.45 + 0.5) * 255);
      data[o + 2] = Math.round(clamp01(worn) * 255);
      data[o + 3] = Math.round(dentH * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  hammeredDentMap = tex;
  return tex;
}

/**
 * Beaten gold for the figures (mikshah, Shemos 25:18). Soft hammer marks and
 * uneven burnish are sampled triplanarly from a pre-baked seamless Voronoi
 * DataTexture so close-up shading is ~10x faster with no seams or tiles.
 */
export function beatenGold(source: THREE.MeshStandardMaterial, mark: number): THREE.MeshStandardMaterial {
  const dentMap = getHammeredDentMap();
  const gold = new THREE.MeshStandardMaterial({
    name: 'Beaten gold', color: new THREE.Color(...GOLD_REFLECTANCE).multiplyScalar(0.92), metalness: 0.96, roughness: 0.27, vertexColors: true,
    envMap: goldenRoom(), envMapIntensity: 0.95,
  });
  gold.userData = { ...source.userData, tileMeters: undefined };
  gold.onBeforeCompile = (shader) => {
    shader.uniforms.uMark = { value: 1 / mark };
    shader.uniforms.uDentMap = { value: dentMap };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBeaten;\nvarying vec3 vBeatenN;\nvarying vec2 vBlade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBeaten = position;\nvBeatenN = normal;\nvBlade = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vBeaten;
        varying vec3 vBeatenN;
        varying vec2 vBlade;
        uniform float uMark;
        uniform sampler2D uDentMap;
        uniform mat3 normalMatrix;`)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `#include <roughnessmap_fragment>
        float tbFoot = length(fwidth(vBeaten)) * uMark;
        float tbNear = 1.0 - smoothstep(0.25, 0.9, tbFoot);
        vec3 tbTp = vBeaten * (uMark / 12.0);
        vec3 tbTw = abs(normalize(vBeatenN));
        tbTw = max(tbTw - 0.2, 0.001);
        tbTw /= (tbTw.x + tbTw.y + tbTw.z);
        vec4 tbTx = texture2D(uDentMap, tbTp.yz);
        vec4 tbTy = texture2D(uDentMap, tbTp.xz);
        vec4 tbTz = texture2D(uDentMap, tbTp.xy);
        float tbWorn = tbTx.b * tbTw.x + tbTy.b * tbTw.y + tbTz.b * tbTw.z;
        float tbFine = tbTx.a * tbTw.x + tbTy.a * tbTw.y + tbTz.a * tbTw.z;
        // Burnished on the crowns, matt in the folds where no tool reached.
        roughnessFactor = clamp(roughnessFactor + (tbWorn - 0.5) * 0.24 + (tbFine - 0.5) * 0.10 * tbNear
          + (1.0 - vColor.g) * 0.34 + 0.10 * (1.0 - tbNear), 0.14, 0.8);
        diffuseColor.rgb *= 0.90 + 0.20 * tbWorn;`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        // GLSL leaves derivatives undefined where neighbouring pixels take different branches, as they can below.
        // On some GPUs that may show as specks along the edges of the feathers, so take them all up here.
        // Barbs run from the shaft of a feather towards its tip.
        float tbAcross = (vBlade.x - 2.0) * 2.0 - 1.0;
        float tbBarb = vBlade.y * 53.0 - abs(tbAcross) * 8.0 + 0.8 * sin(vBlade.y * 19.0);
        float tbThin = 1.0 - smoothstep(0.7, 2.4, fwidth(tbBarb));
        vec3 tbLong = normalize(dFdx(vBeaten) * dFdy(vBlade.y) - dFdy(vBeaten) * dFdx(vBlade.y) + 1e-9);
        if (tbNear > 0.0) {
          // The mark is in the uv: feathers above 1.5, finely smoothed faces and hands below 0.
          vec2 tbDx = (tbTx.rg - 0.5) / 1.45;
          vec2 tbDy = (tbTy.rg - 0.5) / 1.45;
          vec2 tbDz = (tbTz.rg - 0.5) / 1.45;
          vec3 tbDentVec = vec3(0.0, tbDx.x, tbDx.y) * tbTw.x
                         + vec3(tbDy.x, 0.0, tbDy.y) * tbTw.y
                         + vec3(tbDz.x, tbDz.y, 0.0) * tbTw.z;
          vec3 tbNobj = normalize(vBeatenN);
          tbDentVec -= tbNobj * dot(tbDentVec, tbNobj);
          vec3 tbTilt = tbDentVec * (vBlade.x < -0.5 ? 0.018 : 0.085);
          if (vBlade.x > 1.5) {
            tbTilt = tbTilt * 0.5 + tbLong * cos(tbBarb * 3.14159) * 0.026 * tbThin;
          }
          normal = normalize(normal - normalMatrix * tbTilt * tbNear);
        }`);
  };
  gold.customProgramCacheKey = () => 'tb-beaten-gold-v3';
  return gold;
}

const patina = new THREE.Color(0.34, 0.19, 0.08);

/**
 * Which columns and rows of a modelled surface to keep. The surface is always worked
 * out in full, so that the corners that stay have the light of every fold between them.
 */
interface Thinning {
  /** Keep every n-th column, or only these. */
  cols?: number | readonly number[];
  /** Keep every n-th row, from row `from` to the last but one. The rows outside of that close the ends and all stay. */
  rows?: number;
  from?: number;
}

function thinned(g: THREE.BufferGeometry, around: number, rows: number, { cols = 1, rows: step = 1, from = 2 }: Thinning, out = new THREE.BufferGeometry()): THREE.BufferGeometry {
  const keepCols = typeof cols === 'number' ? Array.from({ length: around / cols }, (_, i) => i * cols) : cols;
  const columns = [...keepCols, around];
  const lines = Array.from({ length: rows + 1 }, (_, j) => j).filter((j) => j < from || j >= rows - 1 || (j - from) % step === 0);
  const corners = lines.flatMap((j) => columns.map((i) => j * (around + 1) + i));
  for (const [name, { array, itemSize }] of Object.entries(g.attributes)) {
    const kept = new Float32Array(corners.length * itemSize);
    corners.forEach((from, to) => { for (let k = 0; k < itemSize; k++) kept[to * itemSize + k] = array[from * itemSize + k]!; });
    out.setAttribute(name, new THREE.BufferAttribute(kept, itemSize));
  }
  const p = out.getAttribute('position');
  const same = (a: number, b: number) => p.getX(a) === p.getX(b) && p.getY(a) === p.getY(b) && p.getZ(a) === p.getZ(b);
  const index: number[] = [];
  const n = columns.length;
  for (let j = 0; j < lines.length - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const k = j * n + i;
      // Where the rows close in a point, half of the triangles have no area.
      if (!same(k, k + 1)) index.push(k, k + 1, k + n + 1);
      if (!same(k + n, k + n + 1)) index.push(k, k + n + 1, k + n);
    }
  }
  out.setIndex(index);
  return out;
}

/**
 * A modelled surface: `shape` sets the point for each `u` around and `v` along,
 * and returns how open it is to the polishing cloth (0 in a crevice, 1 outside).
 * With x = sin and z = cos of the angle and `v` rising, faces point outwards.
 */
function modelledGrid(
  around: number, rows: number, shape: (angle: number, v: number, out: THREE.Vector3) => number, finish: 'beaten' | 'smooth' | 'feather' = 'beaten',
  g = new THREE.BufferGeometry(),
): THREE.BufferGeometry {
  const n = (around + 1) * (rows + 1);
  const [position, uv, color] = [new Float32Array(n * 3), new Float32Array(n * 2), new Float32Array(n * 3)];
  const index: number[] = [];
  const p = new THREE.Vector3();
  const tone = new THREE.Color();
  for (let j = 0, k = 0; j <= rows; j++) {
    for (let i = 0; i <= around; i++, k++) {
      const angle = ((i % around) / around) * tau;
      const open = clamp01(shape(angle, j / rows, p));
      p.toArray(position, k * 3);
      uv.set([finish === 'feather' ? 2.5 + 0.5 * Math.sin(angle) : finish === 'smooth' ? -1 : i / around, j / rows], k * 2);
      tone.setRGB(1, 1, 1).lerp(patina, 1 - open).toArray(color, k * 3);
      if (j < rows && i < around) {
        const up1 = k + around + 1;
        index.push(k, k + 1, up1 + 1, k, up1 + 1, up1);
      }
    }
  }
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setIndex(index);
  radialNormals(g, around);
  return g;
}

/** Build the unthinned grid ONCE and derive both `close` and `room` meshes via `thinned()` (halves Cheruvim CPU build time). */
function modelledPair(
  around: number, rows: number, shape: (angle: number, v: number, out: THREE.Vector3) => number, finish: 'beaten' | 'smooth' | 'feather' = 'beaten',
  thinClose: Thinning = {}, thinRoom?: Thinning,
  closeGrid?: THREE.BufferGeometry, roomGrid?: THREE.BufferGeometry,
): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const g = modelledGrid(around, rows, shape, finish, closeGrid);
  // Derive the room version first so the close version can reuse the grid.
  const room = thinRoom && thinned(g, around, rows, thinRoom, roomGrid);
  const close = thinned(g, around, rows, thinClose, g);
  return [close, room ?? close.clone()];
}

/** A limb or wing spar along a path. `radius` gives the half-width and half-depth. */
function limbPair(
  path: THREE.Vector3[], facing: THREE.Vector3, steps: number, around: number,
  radius: (t: number, angle: number) => readonly [number, number], open: (t: number, angle: number) => number = () => 1,
  { smooth = false, thinClose = {}, thinRoom }: {
    smooth?: boolean; thinClose?: Thinning; thinRoom?: Thinning;
  } = {},
): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const curve = new THREE.CatmullRomCurve3(path, false, 'centripetal');
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const along = curve.getTangent(t);
    const side = along.clone().cross(facing).normalize();
    return { p: curve.getPoint(t), side, face: side.clone().cross(along) };
  });
  return modelledPair(around, steps + 2, (angle, v, out) => {
    const row = Math.round(v * (steps + 2)) - 1;
    const i = Math.min(steps, Math.max(0, row));
    const f = frames[i]!;
    out.copy(f.p);
    if (row < 0 || row > steps) return open(i / steps, angle) * 0.6;
    const [rx, rz] = radius(i / steps, angle);
    out.addScaledVector(f.side, Math.sin(angle) * rx).addScaledVector(f.face, Math.cos(angle) * rz);
    return open(i / steps, angle);
  }, smooth ? 'smooth' : 'beaten', { from: 1, ...thinClose }, thinRoom ? { from: 1, ...thinRoom } : undefined);
}

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A young face (Sukkah 5b), with calm, lowered eyes. Built once and thinned for both `close` and `room`. */
function faceGeometryPair(thinClose: Thinning, thinRoom: Thinning, youthful: boolean): [THREE.BufferGeometry, THREE.BufferGeometry] {
  // Rows crowd together where the eyes, the nose and the mouth are.
  const rows = 108;
  const weight = Array.from({ length: 600 }, (_, i) => {
    const y = Math.sin((i / 599 - 0.5) * Math.PI);
    return 1 + 3.4 * ease(-0.80, -0.62, y) * (1 - ease(0.16, 0.34, y));
  });
  const total = weight.reduce((a, b) => a + b, 0);
  const rise: number[] = [];
  for (let i = 0, sum = 0, j = 0; i < 600 && j <= rows; i++) {
    sum += weight[i]!;
    while (j <= rows && sum >= (total * j) / rows - 1e-6) { rise.push((i / 599 - 0.5) * Math.PI); j++; }
  }
  return modelledPair(144, rows, (turn, v, out) => {
    const t = turn / Math.PI > 1 ? turn / Math.PI - 2 : turn / Math.PI;
    const a = Math.PI * Math.sign(t) * Math.abs(t) ** 1.45;
    const e = v === 0 ? -Math.PI / 2 : v === 1 ? Math.PI / 2 : rise[Math.round(v * rows)]!;
    const [X, Y, Z] = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
    const x = Math.abs(X);
    const front = ease(0.10, 0.55, Z);
    let d = 0;
    let open = 1;
    if (front > 0) {
      d -= 0.079 * bell(x - 0.34, 0.20) * bell(Y - 0.03, 0.13);
      d += 0.069 * bell(x - 0.345, 0.150) * bell(Y + 0.01, 0.088);
      // The edge of the lowered lid, and the crease above it.
      const span = Math.exp(-(((x - 0.345) / 0.135) ** 4));
      const lash = bell(Y + 0.062 - 1.3 * (x - 0.345) ** 2, 0.016) * span;
      const crease = bell(Y - 0.072 + 1.5 * (x - 0.335) ** 2, 0.014) * span;
      d -= 0.028 * lash + 0.013 * crease;
      d += (youthful ? 0.049 : 0.034) * bell(Y - 0.173 + 0.55 * (x - 0.30) ** 2, 0.067) * Math.exp(-(((x - 0.34) / 0.25) ** 4));
      const n = clamp01((0.15 - Y) / 0.46);
      const bridge = ease(0.34, 0.06, Y) * ease(-0.365, -0.300, Y);
      d += (0.044 + 0.138 * n ** 1.4) * bell(x, 0.077 + 0.028 * n) * bridge;
      d += 0.048 * bell(x - 0.092, 0.048) * bell(Y + 0.285, 0.047);
      const nostril = bell(x - 0.055, 0.030) * bell(Y + 0.335, 0.018);
      d -= 0.020 * nostril;
      // The lips rise a little at the corners.
      const lift = 0.60 * X * X;
      const wide = Math.exp(-((x / 0.185) ** 4));
      const gap = bell(Y + 0.512 - lift, 0.013) * wide;
      d += 0.052 * bell(Y + 0.474 - lift - 0.010 * bell(x - 0.05, 0.04), 0.034) * Math.exp(-((x / 0.165) ** 4));
      d += 0.062 * bell(Y + 0.556 - lift, 0.038) * Math.exp(-((x / 0.135) ** 4));
      d -= 0.034 * gap + 0.022 * bell(Y + 0.645, 0.034) * bell(x, 0.14);
      d -= 0.012 * bell(x, 0.022) * bell(Y + 0.415, 0.035);
      d += 0.084 * bell(x, 0.25) * bell(Y + 0.80, 0.145);
      d += (youthful ? 0.146 : 0.080) * bell(x - 0.43, 0.25) * bell(Y + 0.26, 0.27);
      open = 1 - 0.63 * lash - 0.34 * crease - 0.74 * gap - 0.66 * nostril
        - 0.30 * bell(x - 0.13, 0.05) * bell(Y - 0.05, 0.09) - 0.2 * bell(Y + 0.645, 0.034) * bell(x, 0.14);
    }
    // Model the short hair directly into the skull. It recedes at the temples,
    // follows the ears and ends at the nape. Shallow ridges sweep off the forehead.
    const side = Math.abs(a);
    const hairline = 0.53 - 0.55 * ease(0.64, 1.47, side) - 0.41 * ease(1.55, 2.36, side)
      + 0.045 * Math.sin(4 * a) * (1 - ease(0.6, 1.6, side));
    const hair = ease(hairline - 0.065, hairline + 0.135, Y);
    const grain = Math.cos(15 * a + 6 * Y + 2 * Math.sin(a * 3));
    const hairRelief = hair * (0.049 + 0.010 * grain * ease(hairline, hairline + 0.19, Y) * (1 - ease(0.76, 0.99, Y)));

    // Each ear's rim and inner bowl are one relief on the side of the head.
    const earY = (Y + 0.16) / 0.25;
    const earZ = (side - 1.49 - 0.07 * earY) / 0.22;
    const ear = Math.hypot(earY, earZ);
    const rim = 0.104 * bell(ear, 0.80);
    const bowl = 0.053 * bell(earZ + 0.28, 0.34) * bell(earY - 0.14, 0.49);
    const lobe = 0.035 * bell(earY + 0.63, 0.31) * bell(earZ, 0.49);
    const jaw = Y < 0 ? 1 - (youthful ? 0.12 : 0.23) * (-Y) ** 1.7 : 1 - 0.03 * Y;
    const depth = Z > 0 ? Math.sqrt(Math.max(0, 1 - (X * X + Y * Y) ** 1.35)) : Z;
    const skull = 1 + hairRelief;
    out.set(
      (youthful ? 0.069 : 0.061) * (X * jaw * skull + Math.sign(X) * (rim - bowl + lobe)),
      Y * (youthful ? 0.098 : 0.085) * skull,
      (Z > 0 ? depth * 0.063 : depth * 0.069) * skull + d * front * 0.069,
    );
    open -= 0.19 * hair * (0.74 - 0.18 * grain) + 0.28 * bell(ear, 0.51);
    return open;
  }, 'smooth', thinClose, thinRoom);
}

/** Compact foot with a flat sole, shaped instep, and toes in low relief. */
function cheruvFoot(s: number) {
  return modelledPair(36, 26, (a, v, out) => {
    const z = -0.022 + 0.106 * v;
    const round = Math.sqrt(clamp01(1 - (2 * v - 1) ** 8));
    const x = -Math.sin(a) * round * (0.016 + 0.004 * ease(0.45, 0.78, v) - 0.004 * bell(v - 0.39, 0.16));
    const toe = ease(0.73, 0.89, v) * Math.max(0, Math.cos(a));
    const groove = (0.5 + 0.5 * Math.cos((x * s + 0.011) * 790)) ** 5 * toe * round;
    const top = 0.010 + 0.027 * bell(z - 0.006, 0.037);
    out.set(x - s * 0.003 * ease(0.4, 1, v), Math.max(0, Math.cos(a)) ** 0.85 * round * top - 0.002 * groove,
      z - x * s * ease(0.65, 1, v) * 0.40);
    return 0.94 - 0.23 * groove;
  }, 'smooth', {}, { cols: 2, rows: 2 });
}

// The sculpt faces local +Z. Both levels share the same pose and proportions.
function figurePair(
  gClose: Group, gRoom: Group, gold: Mat, height: number, yaw: number, bow: number,
  { mikshahBase, headYaw = 0, torsoYaw = 0 }: { mikshahBase: boolean; headYaw?: number; torsoYaw?: number },
) {
  const rootClose = at(gClose, origin);
  const rootRoom = at(gRoom, origin);
  for (const r of [rootClose, rootRoom]) {
    r.scale.setScalar(height);
    r.rotation.y = yaw;
  }
  // On the Kapores, a shallow flange flares seamlessly into the gold plate (mikshah, Shemos 25:18).
  // Solomon's freestanding olivewood Keruvim stand barefoot directly on the Devir floor (II Divrei HaYamim 3:13) with no pedestal.
  const base = mikshahBase ? 0.0015 : 0;
  if (mikshahBase) {
    for (const sign of sides) {
      const profile: Profile = [[0, -0.002], [1, -0.002], [0.90, 0], [0.72, base], [0, base]];
      const [baseC, baseR] = modelledPair(36, profile.length - 1, (a, v, out) => {
        const [r, y] = profile[Math.round(v * (profile.length - 1))]!;
        out.set(sign * 0.044 + Math.sin(a) * r * 0.028, y, 0.038 + Math.cos(a) * r * 0.072);
        return 1;
      }, 'beaten', {}, { cols: 2 });
      mesh(rootClose, gold, baseC);
      mesh(rootRoom, gold, baseR);
    }
  }
  const bodyClose = at(rootClose, [0, base, 0]);
  const bodyRoom = at(rootRoom, [0, base, 0]);
  const addPair = (
    [geoC, geoR]: [THREE.BufferGeometry, THREE.BufferGeometry],
    parentC = bodyClose,
    parentR = bodyRoom,
    p: Vec3 = origin,
  ) => {
    if (torsoYaw && parentC === bodyClose) {
      for (const geo of [geoC, geoR]) {
        const positions = geo.getAttribute('position');
        for (let i = 0; i < positions.count; i++) {
          const y = positions.getY(i);
          const turn = torsoYaw * ease(0.32, 0.74, y);
          const x = positions.getX(i);
          const z = positions.getZ(i);
          positions.setXYZ(i, x * Math.cos(turn) + z * Math.sin(turn), y, z * Math.cos(turn) - x * Math.sin(turn));
        }
        geo.computeVertexNormals();
        ensureUnitNormals(geo);
      }
    }
    mesh(parentC, gold, geoC, p);
    mesh(parentR, gold, geoR, p);
  };
  for (const s of sides) {
    // Both soles meet the floor, with just the ankles showing beneath the hem.
    const footPos: Vec3 = [s * 0.044, 0, 0.008];
    const footC = at(bodyClose, footPos);
    const footR = at(bodyRoom, footPos);
    footC.rotation.y = footR.rotation.y = s * 0.09;
    addPair(cheruvFoot(s), footC, footR);
    addPair(limbPair([
      v3(s * 0.044, 0.018, 0.015), v3(s * 0.044, 0.067, 0.010), v3(s * 0.044, 0.15, 0.001),
    ], v3(0, 0, 1), 12, 20, (t) => {
      const r = 0.012 + 0.006 * ease(0.32, 1, t) + 0.003 * bell(t - 0.18, 0.17);
      return [r, r * 1.12];
    }, undefined, { smooth: true }));
    // Strictly per Shemos 25:18–20, Melachim I 6:23–28, Divrei HaYamim II 3:10–13, and Sukkah 5b:
    // the Temple & Kapores Keruvim are standing winged figures with youthful faces (k'ravyah) and outstretched wings,
    // without human arms or hands (only the prophetic Merkavah vision of Yechezkel 1:8 / 10:8 depicts hands under wings).
  }

  // Unbelted tunic. Broad folds open toward the hem and fade into the shoulders.
  addPair(modelledPair(96, 43, (a, v, out) => {
    const row = Math.round(v * 43);
    const h = clamp01((row - 2) / 40);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const wave = 9 * a + 1.15 * Math.sin(3 * a + h * 6) + 1.20 * Math.sin(2 * a - h * 3);
    const fold = 0.5 + 0.5 * Math.cos(wave);
    const gather = 1 - ease(0.76, 1, h);
    const bias = 0.55 + 0.45 * Math.cos(2 * a + h * 4) ** 2;
    const waist = bell(h - 0.55 - 0.12 * Math.sin(a), 0.055);
    const shoulderFold = bell(h - 0.86 + 0.075 * Math.cos(2 * a), 0.052);
    const drape = (fold ** 0.85 - 0.52) * (0.004 + 0.018 * (1 - h) ** 1.5) * gather * bias
      + 0.005 * waist + 0.004 * shoulderFold;
    const shoulder = ease(0.89, 1, h);
    const width = 0.088 + 0.027 * (1 - h) ** 1.6 + (mikshahBase ? 0.023 : 0.037) * bell(h - 0.84, 0.18) - 0.076 * shoulder;
    const depth = 0.059 + 0.032 * (1 - h) ** 2 + 0.014 * bell(h - 0.82, 0.22) - 0.041 * shoulder;
    const hem = (0.004 * Math.sin(3 * a) + 0.004 * fold) * (1 - ease(0, 0.09, h));
    const inside = row === 0 || row === 43 ? 0 : row === 1 ? 0.90 : 1;
    out.set(s * (width + drape) * inside, 0.113 + 0.71 * h - (hem + 0.014 * c * shoulder) * inside,
      0.002 + c * (depth + drape) * inside);
    return 0.97 - (0.12 + 0.19 * (1 - h)) * (1 - fold) * gather;
  }, 'beaten', {}, { cols: 2, rows: 2, from: 3 }));

  addPair(limbPair([v3(0, 0.786, -0.007), v3(0, 0.828, -0.004), v3(0, 0.866, 0.009 + 0.020 * bow)],
    v3(0, 0, 1), 18, 32, (t) => {
      const r = (mikshahBase ? 0.028 : 0.026) + 0.012 * (1 - ease(0.02, 0.72, t));
      return [r, r * 0.93];
    }, undefined, { smooth: true, thinRoom: { cols: 2, rows: 2 } }));
  const headClose = new THREE.Group();
  const headRoom = new THREE.Group();
  headClose.rotation.set(bow, torsoYaw + headYaw, 0, 'YXZ');
  headRoom.rotation.copy(headClose.rotation);
  const skullClose = at(headClose, [0, 0.064, 0.010]);
  const skullRoom = at(headRoom, [0, 0.064, 0.010]);
  addPair(faceGeometryPair({ cols: 2 }, { cols: 3, rows: 2 }, mikshahBase), skullClose, skullRoom);

  // Both Kapores and Solomon's Keruvim keep youthful childlike proportions (ma'aseh tza'atzu'im,
  // II Divrei HaYamim 3:10; Rashbam, Bava Basra 99a). Measure the bowed crown so the full figure fits height.
  const neckHeight = 0.858;
  const crownHeight = new THREE.Box3().setFromObject(headClose, true).max.y;
  const scale = (1 - base) / (neckHeight + crownHeight);
  for (const [body, head] of [[bodyClose, headClose], [bodyRoom, headRoom]] as const) {
    body.scale.setScalar(scale);
    head.position.set(0.006 * Math.sin(torsoYaw), neckHeight, 0.006 * Math.cos(torsoYaw));
    body.add(head);
  }
  return [headClose, headRoom] as const;
}

// Feathers share a frame, material and source. Reuse a single grid at
// each level, keeping the original vertex order and smoothing at the seams.
class FeatherSheet {
  readonly grid = new THREE.BufferGeometry();
  private readonly attributes: Record<string, THREE.BufferAttribute[]> = {};
  private readonly indices: number[] = [];
  private vertices = 0;

  append(): void {
    for (const [key, attr] of Object.entries(this.grid.attributes)) {
      (this.attributes[key] ??= []).push(attr as THREE.BufferAttribute);
    }
    for (const index of this.grid.index!.array) this.indices.push(this.vertices + index);
    this.vertices += this.grid.getAttribute('position').count;
  }

  finish(): THREE.BufferGeometry {
    for (const [key, attrs] of Object.entries(this.attributes)) this.grid.setAttribute(key, mergeAttributes(attrs));
    return this.grid.setIndex(this.indices);
  }
}

/** One feather from `a` to `b`: built once and thinned for both `close` and `room`. */
function featherPair(
  close: FeatherSheet, room: FeatherSheet, a: THREE.Vector3, b: THREE.Vector3, bend: THREE.Vector3, width: number, normal: THREE.Vector3, roll: number, long: boolean,
) {
  const knee = a.clone().lerp(b, 0.5).add(bend);
  const [steps, across] = [long ? 12 : 7, 12];
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    // Closer together at the tip, to round it.
    const t = 1 - (1 - i / steps) ** 1.7;
    const p = a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(knee, 2 * t * (1 - t)).addScaledVector(b, t * t);
    const dir = knee.clone().sub(a).multiplyScalar(1 - t).addScaledVector(b.clone().sub(knee), t).normalize();
    const side = dir.clone().cross(normal).normalize().applyAxisAngle(dir, roll);
    return { p, side, face: side.clone().cross(dir), t };
  });
  modelledPair(across, steps, (angle, v, out) => {
    const { p, side, face, t } = frames[Math.round(v * steps)]!;
    const x = Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** 1.25;
    const z = Math.cos(angle);
    const tip = Math.sqrt(clamp01(1 - (Math.max(0, t - 0.74) / 0.26) ** 2));
    // Each primary narrows a little before the tip, as flight feathers do, so that the plumes step down along the edge.
    const notch = long ? 1 - 0.13 * bell(t - 0.66, 0.07) : 1;
    const w = width * (0.34 + 0.66 * ease(0, 0.3, t)) * tip * notch;
    const shaft = width * 0.085 * Math.exp(-((x / 0.2) ** 2)) * (1 - 0.65 * t) * tip;
    out.copy(p).addScaledVector(side, x * w).addScaledVector(face, -0.18 * w * x * x + Math.sign(z) * (shaft + width * 0.035 * Math.sqrt(Math.abs(z)) * tip));
    return 0.24 + 0.42 * t + 0.40 * Math.exp(-((x / 0.3) ** 2)) + 0.28 * Math.abs(x) * ease(0.3, 0.7, t) - 0.45 * (1 - ease(0, 0.42, t));
  }, 'feather',
    { cols: long ? 1 : [0, 1, 3, 6, 9, 11], rows: 2, from: 0 },
    { cols: long ? [0, 1, 3, 4, 6, 8, 9, 11] : [0, 3, 6, 9], rows: 2, from: 0 },
    close.grid, room.grid,
  );
  close.append();
  room.append();
}

/**
 * A wing, spread along `bone` from the shoulder to the last joint. Builds both `close` and `room` in one pass.
 * Keeps all 27 primary flight feathers crisp while trimming ~25% of redundant inner coverts with wider overlap.
 */
export function wingPair(gClose: Group, gRoom: Group, gold: Mat, bone: Vec3[], edge: Vec3[], front: THREE.Vector3, thick: number, seed: number) {
  const rand = seededRandom(seed);
  const spline = (p: Vec3[]) => new THREE.CatmullRomCurve3(p.map(vec), false, 'centripetal');
  const [arm, rim] = [spline(bone), spline(edge)];
  const [armLength, rimLength] = [arm.getLength(), rim.getLength()];
  const close = new FeatherSheet(), room = new FeatherSheet();
  const put = (count: number, reach: number, lift: number, width: number, long: boolean, face: number) => {
    for (let i = 0; i < count; i++) {
      const f = clamp01((i + (long ? 0 : 0.6 * (rand() - 0.5))) / (count - 1));
      // The last feathers spring together from the hand of the wing.
      const root = arm.getPointAt(clamp01(0.05 + 0.93 * f ** 0.88));
      const flow = arm.getTangentAt(clamp01(0.05 + 0.93 * f ** 0.88));
      const last = i === count - 1 && reach === 1;
      const end = root.clone().lerp(rim.getPointAt(f), last ? 1 : reach * (long ? 0.96 + 0.04 * rand() : 0.88 + 0.23 * rand()));
      const length = root.distanceTo(end);
      const off = front.clone().multiplyScalar(face * lift * thick * ease(0, 0.15, f));
      root.add(off);
      if (reach < 1) end.addScaledVector(front, face * lift * thick * 0.55);
      const bend = flow.multiplyScalar(length * 0.13).addScaledVector(front, (face || 1) * length * 0.035);
      featherPair(close, room, root, end, bend, width * (0.94 + 0.12 * rand()), face < 0 ? front.clone().negate() : front, 0.21 * (face || 1), long);
    }
  };
  put(27, 1, 0, (rimLength / 27) * 0.92, true, 0);
  // Tiers from the primaries to the shoulder: each rank of coverts lies a little further above the one below it. The lift is
  // across the wing, along `front`, so that the height of the Cheruv is the same. The Kapores wings (thin) are laid in crisper steps.
  const [l1, l2, l3, l4] = thick < 0.06 ? [0.5, 0.88, 1.18, 1.38] : [0.45, 0.75, 0.95, 1.05];
  for (const face of sides) {
    put(20, 0.56, l1, (rimLength / 20) * 0.74, false, face);
    put(20, 0.39, l2, (armLength / 20) * 1.24, false, face);
    put(22, 0.25, l3, (armLength / 22) * 1.20, false, face);
    put(24, 0.14, l4, (armLength / 24) * 1.16, false, face);
  }
  mesh(gClose, gold, close.finish());
  mesh(gRoom, gold, room.finish());
  // The bone itself, thick at the shoulder.
  const [boneC, boneR] = limbPair(bone.map(vec), front, 30, 10, (t, a) => {
    const r = thick * (1.15 - 0.65 * t) * ease(0, 0.17, t) * ease(1, 0.82, t) * (1 + 0.026 * Math.sin(t * 36 + 2 * a));
    return [r, r * 1.05];
  }, (t, a) => 0.90 + 0.10 * Math.sin(t * 36 + 2 * a), { thinClose: {}, thinRoom: { cols: 2, rows: 2 } });
  mesh(gClose, gold, boneC);
  mesh(gRoom, gold, boneR);
}

// The roots spring from the shoulders. Turn the trailing edge upward behind
// the figures so even the curved feather tips clear ten tefachim over the lid.
export function kaporesWings(close: Group, room: Group, gold: Mat, i: number) {
  const c = ARON.cheruvim[i]!;
  const s = -Math.sign(c.position[2]);
  const h = c.size[1];
  for (const k of sides) {
    wingPair(close, room, gold,
      [[k * 0.075, h * 0.745, -s * 0.045], [k * 0.19, h * 0.895, -s * 0.28], [k * 0.27, h + 0.10, -s * 0.30],
        [k * 0.28, h + 0.29, -s * 0.06], [k * 0.25, h + 0.31, s * 0.28]],
      [[k * 0.076, h * 0.69, -s * 0.062], [k * 0.18, h * 0.49, -s * 0.24], [k * 0.28, h * 0.88, -s * 0.20],
        [k * 0.29, h + 0.07, -s * 0.055], [k * 0.26, h + 0.06, s * 0.45], [k * 0.19, h + 0.04, s * 0.88]],
      v3(k, 0, 0), 0.026, 50 + i * 2 + k);
  }
}

/** Return the heads in the same local amos as the wings, ready for independent batching. */
export function kaporesCheruv(close: Group, room: Group, gold: Mat, i: number) {
  const c = ARON.cheruvim[i]!;
  const yaw = c.position[2] < 0 ? 0 : Math.PI;
  const heads = figurePair(close, room, gold, c.size[1], yaw, 0.5, { mikshahBase: true });
  close.attach(heads[0]);
  room.attach(heads[1]);
  kaporesWings(close, room, gold, i);
  return heads;
}

export function solomonCheruvFigure(close: Group, room: Group, material: Mat, i: number): void {
  const c = ARON.solomonCheruvim[i]!;
  // Turn each head slightly inward while the body faces the House (Bava Basra 99a).
  const headYaw = Math.sign(c.position[2]) * 0.24;
  figurePair(close, room, material, c.size[1], Math.PI / 2, 0.06, { mikshahBase: false, headYaw });
}

export function solomonCheruvWing(close: Group, room: Group, gold: Mat, i: number, j: number): void {
  buildSolomonWing(close, room, gold, i, j, false);
}

export function solomonCheruvWingCore(close: Group, room: Group, wood: Mat, i: number, j: number): void {
  buildSolomonWing(close, room, wood, i, j, true);
}

function buildSolomonWing(close: Group, room: Group, material: Mat, i: number, j: number, core: boolean): void {
  const c = ARON.solomonCheruvim[i]!;
  // One five-amah wing reaches the wall and the other meets its mate (I Melachim 6:24–27).
  const [dx, dy, dz] = vec(c.wingTips[j]!).sub(vec(c.position)).toArray();
  const s = Math.sign(dz);
  const bone: Vec3[] = [[-0.32, 7.35, s * 0.44], [-0.36, 8.01, s * 0.84], [0.15, 9.25, s * 2.0],
    [0.85, 9.35, s * 3.1], [1.45, 8.95, s * 4.0]];
  const edge: Vec3[] = [[-0.36, 5.6, s * 0.62], [-0.10, 3.35, s * 1.75], [0.75, 4.35, s * 2.9],
    [1.45, 6.0, s * 4.1], [dx, dy, dz]];
  const front = v3(1, 0, -s * 0.30).normalize();
  if (!core) {
    // Keep the feather vanes on the chamber side of the contact plane.
    const limit = (wing: Group, first: number) => {
      for (const child of wing.children.slice(first)) {
        if (!(child instanceof THREE.Mesh)) continue;
        const positions = child.geometry.getAttribute('position');
        for (let index = 0; index < positions.count; index++) {
          if ((positions.getZ(index) - dz) * s > 0) positions.setZ(index, dz);
        }
      }
    };
    const [firstClose, firstRoom] = [close.children.length, room.children.length];
    wingPair(close, room, material, bone, edge, front, 0.15, 70 + i * 2 + j);
    limit(close, firstClose);
    limit(room, firstRoom);
  }

  // The carved wing is a continuous lenticular form beneath the chased feather relief.
  const arm = new THREE.CatmullRomCurve3(bone.map(vec));
  const rim = new THREE.CatmullRomCurve3(edge.map(vec));
  const [surfaceC, surfaceR] = modelledPair(20, 44, (angle, v, out) => {
    const root = arm.getPointAt(0.05 + 0.93 * v ** 0.88);
    const end = rim.getPointAt(v);
    const chord = end.sub(root);
    const width = ease(0, 0.15, v) * ease(1, 0.83, v);
    const center = 0.43 * ease(0, 0.15, v) + 0.31 * ease(0.83, 1, v);
    const across = center - s * Math.sin(angle) * width * (core ? 0.32 : 0.36);
    out.copy(root).addScaledVector(chord, across);
    out.addScaledVector(front, Math.cos(angle) * width * (core ? 0.061 : 0.09));
    return 0.84 + 0.12 * Math.cos(angle) ** 2;
  }, core ? 'beaten' : 'smooth', {}, { cols: 2, rows: 2 });
  mesh(close, material, surfaceC);
  mesh(room, material, surfaceR);
}

export function setLechemShape(root: THREE.Object3D, shape: ShittahOptions['lechemShape']) {
  root.traverse((part) => {
    if (part.userData.lechemShape) part.visible = part.userData.lechemShape === shape;
  });
}

export function setBazichimPlacement(root: THREE.Object3D, placement: ShittahOptions['bazichimPlacement']) {
  root.traverse((part) => {
    if (part.userData.bazichimPlacement) part.visible = part.userData.bazichimPlacement === placement;
  });
}

export type CheruvimFacingOption = 'facing_each_other' | 'facing_house' | 'matzdadi';

/** The two inward faces turn in opposite directions to look east (+X), or three-quarter angled under Onkelos (Bava Basra 99a). */
export function setCheruvimFacing(root: THREE.Object3D, facing: CheruvimFacingOption) {
  root.traverse((part) => {
    if (part.userData.cheruvPose !== undefined) {
      part.visible = facing === 'matzdadi'
        ? part.userData.cheruvPose === 'facing_each_other'
        : part.userData.cheruvPose === facing;
    }
    if (part.userData.cheruvMatzdadiTurn !== undefined) {
      part.rotation.y = facing === 'matzdadi' ? (part.userData.cheruvMatzdadiTurn as number) : 0;
      part.updateMatrix();
      part.updateMatrixWorld(true);
      return;
    }
    if (part.userData.cheruvTurn === undefined) return;
    part.rotation.y = facing === 'facing_house'
      ? (part.userData.cheruvTurn as number)
      : facing === 'matzdadi'
        ? (part.userData.cheruvTurn as number) * 0.5
        : 0;
    part.updateMatrix(); // The workshop freezes static section transforms after batching.
    part.updateMatrixWorld(true);
  });
}

export function setAronPoles(root: THREE.Object3D, mode: 'rashi_long' | 'ramban_short') {
  root.traverse((part) => {
    if (part.userData.aronPoles) part.visible = part.userData.aronPoles === mode;
  });
}

export type AronZerCrownOption = 'rashi_raised_crown' | 'flush_lip_band';

export function setAronZerCrown(root: THREE.Object3D, mode: AronZerCrownOption): void {
  const flush = mode === 'flush_lip_band';
  root.traverse((part) => {
    if (part.userData.aronZerCrown !== true) return;
    const baseY = (part.userData.aronZerBaseY as number | undefined) ?? part.position.y;
    const baseScaleY = (part.userData.aronZerBaseScaleY as number | undefined) ?? (part.scale.y || 1);
    part.userData.aronZerBaseY = baseY;
    part.userData.aronZerBaseScaleY = baseScaleY;
    // In rashi_raised_crown (Yoma 72b), the outer golden box & Zer rise cleanly above the 1-tefach Kapores (y = 1.667 -> ~1.795-1.813).
    // In flush_lip_band, the crown band drops flush with the 1.50-amah Aron box top directly beneath the Kapores.
    const targetY = flush ? baseY - 0.125 * baseScaleY : baseY;
    const targetSY = flush ? baseScaleY * 0.42 : baseScaleY;
    if (Math.abs(part.position.y - targetY) > 1e-6 || Math.abs(part.scale.y - targetSY) > 1e-6) {
      part.position.y = targetY;
      part.scale.y = targetSY;
      part.updateMatrix();
      part.updateMatrixWorld(true);
    }
  });
}

export type EvenHaMaalosOption = 'broad_three_step' | 'compact_plinth';

export function setEvenHaMaalos(root: THREE.Object3D, mode: EvenHaMaalosOption): void {
  const compact = mode === 'compact_plinth';
  root.traverse((part) => {
    if (part.userData.evenHaMaalos !== true) return;
    let basePos: THREE.Vector3;
    const storedPos = part.userData.basePos;
    if (storedPos instanceof THREE.Vector3) {
      basePos = storedPos;
    } else if (Array.isArray(storedPos) && storedPos.length >= 3) {
      basePos = new THREE.Vector3(Number(storedPos[0]), Number(storedPos[1]), Number(storedPos[2]));
      part.userData.basePos = basePos;
    } else {
      basePos = part.position.clone();
      part.userData.basePos = basePos;
    }
    let baseScale: THREE.Vector3;
    const storedScale = part.userData.baseScale;
    if (storedScale instanceof THREE.Vector3) {
      baseScale = storedScale;
    } else {
      baseScale = part.scale.clone();
      if (baseScale.x === 0) baseScale.x = 1;
      if (baseScale.y === 0) baseScale.y = 1;
      if (baseScale.z === 0) baseScale.z = 1;
      part.userData.baseScale = baseScale;
    }
    const targetX = compact ? basePos.x - 0.24 * baseScale.x : basePos.x;
    const targetSX = compact ? baseScale.x * 0.68 : baseScale.x;
    const targetSY = compact ? baseScale.y * 0.85 : baseScale.y;
    const targetSZ = compact ? baseScale.z * 0.72 : baseScale.z;
    if (
      Math.abs(part.position.x - targetX) > 1e-6 ||
      Math.abs(part.position.y - basePos.y) > 1e-6 ||
      Math.abs(part.position.z - basePos.z) > 1e-6 ||
      Math.abs(part.scale.x - targetSX) > 1e-6 ||
      Math.abs(part.scale.y - targetSY) > 1e-6 ||
      Math.abs(part.scale.z - targetSZ) > 1e-6
    ) {
      part.position.set(targetX, basePos.y, basePos.z);
      part.scale.set(targetSX, targetSY, targetSZ);
      part.updateMatrix();
      part.updateMatrixWorld(true);
    }
  });
}

export type KiyorPedestalOption = 'open_box_tosafos' | 'overturned_pot_tosafos';

/** Map current or legacy Kiyor pedestal option keys cleanly to one of the two documented Tosafos (Zevachim 22a) readings. */
export function normalizeKiyorPedestal(mode?: string): KiyorPedestalOption {
  if (mode === 'overturned_pot_tosafos' || mode === 'inverted_bell_rim' || mode === 'inverted_bell') {
    return 'overturned_pot_tosafos';
  }
  return 'open_box_tosafos';
}

export function setKiyorPedestalShape(root: THREE.Object3D, mode: KiyorPedestalOption | string): void {
  const resolved = normalizeKiyorPedestal(mode);
  root.traverse((part) => {
    if (typeof part.userData.kiyorPedestal === 'string') {
      part.visible = part.userData.kiyorPedestal === resolved;
    }
  });
}

export type ParochesThicknessOption = 'literal_tefach' | 'leshon_havai_draped';

const PAROCHES_HARDWARE_RE = /(pole|hook|ring|rod|pillar|socket|clasp)/i;

export function setParochesThickness(root: THREE.Object3D, mode: ParochesThicknessOption): void {
  const factor = mode === 'leshon_havai_draped' ? 0.38 : 1.0;
  const applyScale = (node: THREE.Object3D): void => {
    const baseX = (node.userData.baseThicknessScaleX as number | undefined) ?? (node.scale.x || 1);
    node.userData.baseThicknessScaleX = baseX;
    const targetX = baseX * factor;
    if (Math.abs(node.scale.x - targetX) > 1e-6) {
      node.scale.x = targetX;
      node.updateMatrix();
      node.updateMatrixWorld(true);
    }
  };
  const hasTaggedDescendant = (node: THREE.Object3D): boolean => {
    for (const child of node.children) {
      if (child.userData.parochesCloth === true || hasTaggedDescendant(child)) return true;
    }
    return false;
  };
  const hasHardwareDescendant = (node: THREE.Object3D): boolean => {
    for (const child of node.children) {
      if (PAROCHES_HARDWARE_RE.test(child.name || '') || hasHardwareDescendant(child)) return true;
    }
    return false;
  };
  const visit = (node: THREE.Object3D): void => {
    if (node.userData.parochesCloth === true) {
      applyScale(node);
      return;
    }
    const name = node.name || '';
    const isParochesNamed = /paroches/i.test(name) && !PAROCHES_HARDWARE_RE.test(name);
    if (isParochesNamed) {
      if (hasTaggedDescendant(node)) {
        for (const child of node.children) visit(child);
        return;
      }
      if (node instanceof THREE.Mesh || !hasHardwareDescendant(node)) {
        applyScale(node);
        return;
      }
      for (const child of node.children) {
        if (!PAROCHES_HARDWARE_RE.test(child.name || '')) {
          if (child instanceof THREE.Mesh || !hasHardwareDescendant(child)) applyScale(child);
          else visit(child);
        }
      }
      return;
    }
    for (const child of node.children) visit(child);
  };
  visit(root);
}

export function setMenorahBase(root: THREE.Object3D, mode: 'rambam_tripod' | 'rashi_box') {
  root.traverse((part) => {
    if (part.userData.menorahBase) part.visible = part.userData.menorahBase === mode;
  });
}

export type MenorahGobletsOption = 'upright' | 'inverted_rambam';

export function setMenorahGoblets(root: THREE.Object3D, mode: MenorahGobletsOption): void {
  root.traverse((part) => {
    if (part.userData.menorahGoblets) {
      part.visible = part.userData.menorahGoblets === mode;
      return;
    }
    if (part.userData.menorahGoblet === true) {
      const baseScaleY = (part.userData.menorahGobletBaseScaleY as number | undefined) ?? (Math.abs(part.scale.y) || 1);
      part.userData.menorahGobletBaseScaleY = baseScaleY;
      const authoredInverted = part.userData.menorahGobletAuthoredInverted === true;
      const sign = authoredInverted
        ? (mode === 'inverted_rambam' ? 1 : -1)
        : (mode === 'inverted_rambam' ? -1 : 1);
      const targetY = baseScaleY * sign;
      if (Math.abs(part.scale.y - targetY) > 1e-6) {
        part.scale.y = targetY;
        part.updateMatrix();
        part.updateMatrixWorld(true);
      }
    }
  });
}

export type NerMaaraviWicksOption = 'middle_inward' | 'westernmost' | 'second_east';

function lampWickDirection(idx: number, mode: NerMaaraviWicksOption): readonly [dx: number, dz: number, isPerpetual: boolean] {
  const perpetualIdx = mode === 'westernmost' ? 0 : mode === 'second_east' ? 5 : 3;
  if (idx === perpetualIdx) return [-1, 0, true];
  return [0, Math.sign(perpetualIdx - idx), false];
}

export function setNerMaaraviWicks(root: THREE.Object3D, mode: NerMaaraviWicksOption): void {
  const mat4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  root.traverse((part) => {
    const outerLamps = part.userData.menorahOuterLamps as
      | { readonly indices: readonly number[]; readonly positions: readonly Vec3[] }
      | undefined;
    if (outerLamps) {
      part.traverse((child) => {
        if (!(child instanceof THREE.InstancedMesh)) return;
        for (let k = 0; k < outerLamps.indices.length; k++) {
          const idx = outerLamps.indices[k]!;
          const p = outerLamps.positions[k]!;
          const [dx, dz] = lampWickDirection(idx, mode);
          const yaw = Math.atan2(dx, dz);
          mat4.compose(pos.set(p[0], p[1], p[2]), quat.setFromAxisAngle(up, yaw), scl.set(1, 1, 1));
          child.setMatrixAt(k, mat4);
        }
        child.instanceMatrix.needsUpdate = true;
      });
      return;
    }

    const flameBatch = part.userData.menorahLampFlameBatch as
      | {
          readonly centerP: Vec3;
          readonly lampPositions: readonly Vec3[];
          readonly baseScale: number;
          readonly isHalo: boolean;
        }
      | undefined;
    if (flameBatch && part instanceof THREE.InstancedMesh) {
      const tilts = part.geometry.getAttribute('aTilt') as THREE.InstancedBufferAttribute | undefined;
      for (let idx = 0; idx < flameBatch.lampPositions.length; idx++) {
        const lampP = flameBatch.lampPositions[idx]!;
        const [dx, dz, isPerpetual] = lampWickDirection(idx, mode);
        const fx = (lampP[0] + dx * MENORAH.wickOut - flameBatch.centerP[0]) * AMAH;
        const fy = (lampP[1] + MENORAH.wickY - flameBatch.centerP[1]) * AMAH;
        const fz = (lampP[2] + dz * MENORAH.wickOut - flameBatch.centerP[2]) * AMAH;
        const s = flameBatch.baseScale;
        if (isPerpetual) {
          if (flameBatch.isHalo) scl.set(s * 1.28, s * 1.28, s * 1.28);
          else scl.set(s * 1.12, s * 1.24, s * 1.12);
        } else {
          scl.set(s, s, s);
        }
        mat4.compose(pos.set(fx, fy, fz), quat.identity(), scl);
        part.setMatrixAt(idx, mat4);
        if (tilts) tilts.setXY(idx, dx * 0.12, dz * 0.12);
      }
      part.instanceMatrix.needsUpdate = true;
      if (tilts) tilts.needsUpdate = true;
      part.computeBoundingSphere();
      return;
    }

    const idx = part.userData.menorahLampIdx as number | undefined;
    if (typeof idx === 'number') {
      const [dx, dz, isPerpetual] = lampWickDirection(idx, mode);
      if (part.userData.menorahLampRole === 'flame') {
        const baseScale = (part.userData.menorahFlameBaseScale as number | undefined) ?? (part.scale.x || 1);
        part.userData.menorahFlameBaseScale = baseScale;
        if (isPerpetual) part.scale.set(baseScale * 1.12, baseScale * 1.24, baseScale * 1.12);
        else part.scale.setScalar(baseScale);
        const basePos = part.userData.menorahLampBasePos as Vec3 | undefined;
        const unitScale = (part.userData.menorahLampUnitScale as number | undefined) ?? AMAH;
        if (basePos) {
          part.position.set(
            (basePos[0] + dx * MENORAH.wickOut) * unitScale,
            (basePos[1] + MENORAH.wickY) * unitScale,
            (basePos[2] + dz * MENORAH.wickOut) * unitScale,
          );
        }
      } else {
        const bakedYaw = (part.userData.menorahLampBakedYaw as number | undefined) ?? 0;
        part.rotation.y = Math.atan2(dx, dz) - bakedYaw;
      }
      part.updateMatrix();
      part.updateMatrixWorld(true);
    }
  });
}

export type AltarMaarachosOption = 'r_yose_three' | 'r_meir_four' | 'r_yehudah_two';

export function setAltarMaarachos(root: THREE.Object3D, mode: AltarMaarachosOption): void {
  const count = mode === 'r_yehudah_two' ? 2 : mode === 'r_meir_four' ? 4 : 3;
  root.traverse((part) => {
    const idx = part.userData.altarMaarachahIndex as number | undefined;
    if (typeof idx === 'number') {
      part.visible = idx < count;
    }
  });
}

export type TecheilesOption = 'murex_sky' | 'radzyn_indigo';

export function setVesselTecheilesHue(root: THREE.Object3D, mode: TecheilesOption): void {
  const colorHex = mode === 'radzyn_indigo' ? 0x142654 : 0x234ca4;
  const sheenHex = mode === 'radzyn_indigo' ? 0x2b4585 : 0x4a7de0;
  const seen = new Set<THREE.Material>();
  const applyMat = (mat: THREE.Material) => {
    if (seen.has(mat)) return;
    seen.add(mat);
    const lower = (mat.name || '').toLowerCase();
    const isTecheiles =
      mat.userData?.isTecheiles === true
      || lower.includes('techeiles')
      || lower === 'meil';
    if (!isTecheiles) return;
    if ('color' in mat && (mat as THREE.MeshStandardMaterial).color instanceof THREE.Color) {
      (mat as THREE.MeshStandardMaterial).color.setHex(colorHex);
    }
    if ('sheenColor' in mat && (mat as THREE.MeshPhysicalMaterial).sheenColor instanceof THREE.Color) {
      (mat as THREE.MeshPhysicalMaterial).sheenColor.setHex(sheenHex);
    }
  };
  root.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    if (Array.isArray(part.material)) {
      for (const m of part.material) applyMat(m);
    } else if (part.material) {
      applyMat(part.material);
    }
  });
}

export function setShulchanMisgeres(root: THREE.Object3D, mode: 'rambam_below' | 'rashi_above') {
  root.traverse((part) => {
    if (part.userData.shulchanMisgeres) part.visible = part.userData.shulchanMisgeres === mode;
  });
}

export type ShulchanDimensionsOption = 'r_meir_12x6' | 'r_yehudah_10x5';

/** Switch Shulchan between R' Meir (12×6 tefachim, 2-tefach central gap) and R' Yehudah (10×5 tefachim, closed gap, taller loaf walls; Menachos 11:5). */
export function setShulchanDimensions(root: THREE.Object3D, mode: ShulchanDimensionsOption): void {
  const isRYehudah = mode === 'r_yehudah_10x5';
  const sx = isRYehudah ? 10 / 12 : 1;
  const sz = isRYehudah ? 5 / 6 : 1;
  const stackPull = isRYehudah ? 0.80 : 1;
  const loafSy = isRYehudah ? 1.12 : 1;
  root.traverse((part) => {
    let dirty = false;
    if (part.userData.shulchanFrame === true) {
      if (Math.abs(part.scale.x - sx) > 1e-6 || Math.abs(part.scale.y - 1) > 1e-6 || Math.abs(part.scale.z - sz) > 1e-6) {
        part.scale.set(sx, 1, sz);
        dirty = true;
      }
    } else if (part.userData.shulchanKanim === true) {
      if (Math.abs(part.scale.x - stackPull) > 1e-6 || Math.abs(part.scale.y - loafSy) > 1e-6 || Math.abs(part.scale.z - sz) > 1e-6) {
        part.scale.set(stackPull, loafSy, sz);
        dirty = true;
      }
    } else if (part.userData.shulchanLoafStack) {
      const { originX, baseX } = part.userData.shulchanLoafStack as { originX: number; baseX: number };
      const targetX = originX + (baseX - originX) * stackPull;
      if (
        Math.abs(part.position.x - targetX) > 1e-6
        || Math.abs(part.scale.x - 1) > 1e-6
        || Math.abs(part.scale.y - loafSy) > 1e-6
        || Math.abs(part.scale.z - sz) > 1e-6
      ) {
        part.position.x = targetX;
        part.scale.set(1, loafSy, sz);
        dirty = true;
      }
    } else if (part.userData.shulchanTopBowl) {
      const { originX, baseX, topY, baseY } = part.userData.shulchanTopBowl as {
        originX: number;
        baseX: number;
        topY: number;
        baseY: number;
      };
      const targetX = originX + (baseX - originX) * stackPull;
      const targetY = topY + (baseY - topY) * loafSy;
      if (Math.abs(part.position.x - targetX) > 1e-6 || Math.abs(part.position.y - targetY) > 1e-6) {
        part.position.x = targetX;
        part.position.y = targetY;
        dirty = true;
      }
    }
    if (dirty) {
      part.updateMatrix();
      part.updateMatrixWorld(true);
    }
  });
}

export type BeisHaMitbachayimGridOption = 'six_by_four' | 'four_by_six';

/** Toggle the 24 slaughtering rings in Beis HaMitbachayim between 6×4 and 4×6 grids (Middos 3:5). */
export function setBeisHaMitbachayimGrid(root: THREE.Object3D, mode: BeisHaMitbachayimGridOption): void {
  root.traverse((part) => {
    if (part.userData.mitbachayimGrid) {
      part.visible = part.userData.mitbachayimGrid === mode;
    }
  });
}

export type NisuchSefalimMaterialOption = 'silver_bowls' | 'plaster_bowls';

/** Toggle the twin SW-corner Altar libation Sefalim between silver (Tanna Kamma) and wine-darkened whitewashed plaster (R' Yehudah; Sukkah 4:9). */
export function setNisuchSefalimMaterial(root: THREE.Object3D, mode: NisuchSefalimMaterialOption): void {
  const seen = new Set<THREE.Material>();
  const applyMat = (mat: THREE.Material) => {
    if (seen.has(mat)) return;
    seen.add(mat);
    if (mat.name !== 'altar-nisuch-sefalim' && mat.userData?.nisuchSefalim !== true) return;
    if (mat instanceof THREE.MeshStandardMaterial) {
      if (mode === 'plaster_bowls') {
        mat.color.setHex(0xc2b3a8);
        mat.metalness = 0.02;
        mat.roughness = 0.86;
      } else {
        mat.color.setHex(0xd8dce2);
        mat.metalness = 0.88;
        mat.roughness = 0.24;
      }
      mat.needsUpdate = true;
    }
  };
  root.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    const tagged = part.userData?.nisuchSefalim === true || part.parent?.userData?.nisuchSefalim === true;
    const mats = Array.isArray(part.material) ? part.material : [part.material];
    for (const m of mats) {
      if (!m) continue;
      if (tagged || m.name === 'altar-nisuch-sefalim' || m.userData?.nisuchSefalim === true) applyMat(m);
    }
  });
}

export function setShulchanTubes(root: THREE.Object3D, mode: 'chachamim_senifim' | 'r_yehudah_no_senifim') {
  const showSenifim = mode === 'chachamim_senifim';
  root.traverse((part) => {
    if (part.userData.shulchanSenifim || part.name === 'Senifim') {
      part.visible = showSenifim;
    }
  });
}

export type AltarHornsOption = 'rambam_hollow' | 'rashi_solid';

/** Toggle the 4 Outer Altar horns between hollow open-topped stone boxes (Rambam BHB 2:8) and solid stone caps with a central bore hole (Rashi Zevachim 54b). */
export function setAltarHorns(root: THREE.Object3D, mode: AltarHornsOption): void {
  root.traverse((part) => {
    if (part.userData.altarHorns) {
      part.visible = part.userData.altarHorns === mode;
    }
  });
}

export type KiyorMuchniOption = 'rashi_winch_wheel' | 'rambam_holding_tank';

/** Toggle Ben Katin's Muchni between Rashi's wooden windlass winch wheel over the cistern (Yoma 37a) and Rambam's adjacent chulin holding tank with feed pipe (Beis HaBechirah 3:18). */
export function setKiyorMuchni(root: THREE.Object3D, mode: KiyorMuchniOption): void {
  root.userData.kiyorMuchniMode = mode;
  const spigotsHidden = root.userData.kiyorSpigotsMode === 'original_2';
  root.traverse((part) => {
    if (typeof part.userData.kiyorMuchni === 'string') {
      part.visible = !spigotsHidden && part.userData.kiyorMuchni === mode;
    }
  });
}

export type AltarWhitewashCadenceOption = 'twice_yearly' | 'weekly_erev_shabbos';

/**
 * Toggle the Outer Altar & Kevesh whitewash finish between the Tanna Kamma twice-yearly cadence
 * (warm ivory weathered plaster) and Rebbi's weekly Erev Shabbos cadence (crisp bright fresh lime; Middos 3:4).
 */
export function setAltarWhitewashCadence(root: THREE.Object3D, mode: AltarWhitewashCadenceOption): void {
  const colorHex = mode === 'weekly_erev_shabbos' ? 0xfaf8f2 : 0xebe2d2;
  const roughness = mode === 'weekly_erev_shabbos' ? 0.78 : 0.86;
  const seen = new Set<THREE.Material>();
  const clonedShared = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
  const applyMat = (mat: THREE.MeshStandardMaterial): void => {
    if (seen.has(mat)) return;
    seen.add(mat);
    mat.color.setHex(colorHex);
    mat.roughness = roughness;
    mat.needsUpdate = true;
  };
  root.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    const taggedPart = part.userData?.altarWhitewash === true;
    const mats = Array.isArray(part.material) ? part.material : [part.material];
    let replaced = false;
    const nextMats = mats.map((mat) => {
      if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
      if (mat.userData?.altarWhitewash === true) {
        applyMat(mat);
        return mat;
      }
      if (taggedPart || mat.name === 'altarWhitewash') {
        let copy = clonedShared.get(mat);
        if (!copy) {
          copy = mat.clone();
          copy.name = 'altarWhitewash';
          copy.onBeforeCompile = mat.onBeforeCompile;
          copy.customProgramCacheKey = mat.customProgramCacheKey;
          copy.userData = { ...mat.userData, altarWhitewash: true };
          clonedShared.set(mat, copy);
        }
        applyMat(copy);
        replaced = true;
        return copy;
      }
      return mat;
    });
    if (replaced) {
      part.material = Array.isArray(part.material) ? nextMats : nextMats[0]!;
    }
  });
}

export type SacredLiquidMeasuresOption = 'seven_separate' | 'single_graduated_hin';

/** Toggle the Azarah sacred liquid measures between 7 separate unmarked vessels (Tanna Kamma/Rambam) and a single graduated Hin with 3 bull/ram/lamb rings (R' Elazar bar Tzadok; Menachos 9:2). */
export function setSacredLiquidMeasures(root: THREE.Object3D, mode: SacredLiquidMeasuresOption): void {
  root.traverse((part) => {
    if (part.userData.sacredLiquidMeasures) {
      part.visible = part.userData.sacredLiquidMeasures === mode;
    }
  });
}

export type MagrefahFormOption = 'hundred_sound_organ' | 'thousand_sound_pipes' | 'bronze_percussion_shovel';

/** Toggle the Azarah Magrefah between the 10-pipe instrument of a hundred sounds (Shmuel, Arachin 10b–11a), the one of a thousand sounds (the Baraisa there), and Rashi's heavy cast-bronze ash shovel (Tamid 5:6). */
export function setMagrefahForm(root: THREE.Object3D, mode: MagrefahFormOption): void {
  root.traverse((part) => {
    if (part.userData.magrefahForm) {
      part.visible = part.userData.magrefahForm === mode;
    }
  });
}

export type GoralosMaterialOption = 'boxwood_early' | 'gold_yehoshua_ben_gamla';

/** Toggle the two Yom Kippur lottery tablets (Goralos) inside the wooden Kalpi between early boxwood (Eshkero'a) and Yehoshua ben Gamla's pure gold (Yoma 3:9, 37a). */
export function setGoralosMaterial(root: THREE.Object3D, mode: GoralosMaterialOption): void {
  const seen = new Set<THREE.Material>();
  const applyMat = (mat: THREE.Material): void => {
    if (seen.has(mat)) return;
    seen.add(mat);
    if (!(mat instanceof THREE.MeshStandardMaterial)) return;
    if (mode === 'gold_yehoshua_ben_gamla') {
      mat.color.setHex(0xf2c95c);
      mat.metalness = 0.94;
      mat.roughness = 0.20;
    } else {
      mat.color.setHex(0xd9c28e);
      mat.metalness = 0.04;
      mat.roughness = 0.72;
    }
    mat.needsUpdate = true;
  };
  root.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    const tagged = part.userData?.goralosLotMat === true || part.parent?.userData?.goralosLotMat === true;
    const mats = Array.isArray(part.material) ? part.material : [part.material];
    for (const mat of mats) {
      if (!mat) continue;
      if (tagged || mat.name === 'goralos-lots' || mat.userData?.goralosLotMat === true) {
        applyMat(mat);
      }
    }
  });
}

export type KinnorStringsOption = 'seven_strings_temple' | 'eight_strings_mashiach' | 'ten_strings_asor';

/** Toggle the Duchan Temple Kinoros between 7 strings (present Temple), 8 strings (Days of Mashiach / Al HaSheminis), and 10 strings (Olam HaBa / Alei Asor; Arachin 13b). */
export function setKinnorStrings(root: THREE.Object3D, mode: KinnorStringsOption): void {
  root.traverse((part) => {
    if (part.userData.kinnorStrings) {
      part.visible = part.userData.kinnorStrings === mode;
    }
  });
}

export type GoldenAltarSprinklingOption = 'tanna_kamma_circuits' | 'r_eliezer_stationary';

/** Toggle the Yom Kippur Golden Altar blood-sprinkling cue between Tanna Kamma/Rambam (walking circuits around all four horns; pristine default floor) and R' Eliezer (Yoma 58b — stationary east-side golden stance plate with directional chevrons). */
export function setGoldenAltarSprinkling(root: THREE.Object3D, mode: GoldenAltarSprinklingOption): void {
  root.userData.goldenAltarSprinkling = mode;
  root.traverse((part) => {
    if (part === root) return;
    if (part.userData.goldenAltarSprinkling) {
      part.visible = part.userData.goldenAltarSprinkling === mode;
    }
  });
}

export type KodsheiAltarTopOption = 'floor_north_only' | 'whole_altar_top' | 'north_half_altar_top';

/** Toggle the Outer Altar top Kodshei Kodashim slaughtering boundary overlay: Tanna Kamma (floor north of altar only — hides altar-top overlays), R' Yose (whole altar top; Zevachim 6:1), or R' Yose b'R' Yehudah (northern half of altar top only). */
export function setKodsheiAltarTop(root: THREE.Object3D, mode: KodsheiAltarTopOption): void {
  root.userData.kodsheiAltarTop = mode;
  root.traverse((part) => {
    if (part === root) return;
    if (part.userData.kodsheiAltarTop) {
      part.visible = part.userData.kodsheiAltarTop === mode;
    }
  });
}

export type MenorahEmergencyOption = 'gold_mikshah' | 'non_gold_hollow' | 'wood_r_yose';

/**
 * Apply the Menorah emergency material Shittah (Beis HaBechirah 3:4–5; Menachos 28b; Rosh HaShanah 24b; Avodah Zarah 43a):
 * - 'gold_mikshah': restores pure gold on standard Menorah meshes and default sheen on emergency stands.
 * - 'non_gold_hollow': tin-plated iron finish (0xc2c6cc, metalness 0.88, roughness 0.34).
 * - 'wood_r_yose': R' Yose b'R' Yehudah's warm carved cedar/olivewood (0x8e6238, metalness 0.06, roughness 0.78).
 */
export function setMenorahEmergencyWood(root: THREE.Object3D, mode: MenorahEmergencyOption): void {
  root.userData.menorahEmergency = mode;
  const applyTone = (mat: THREE.MeshStandardMaterial, target: MenorahEmergencyOption): void => {
    if (target === 'wood_r_yose') {
      mat.color.setHex(0x8e6238);
      mat.metalness = 0.06;
      mat.roughness = 0.78;
      mat.envMapIntensity = 0.25;
    } else if (target === 'non_gold_hollow') {
      mat.color.setHex(0xc2c6cc);
      mat.metalness = 0.88;
      mat.roughness = 0.34;
      mat.envMapIntensity = 0.80;
    } else {
      mat.color.setHex(0xe5bd52);
      mat.metalness = 0.94;
      mat.roughness = 0.22;
      mat.envMapIntensity = 0.88;
    }
    mat.needsUpdate = true;
  };
  const cloneCache = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
  const retiredClones = new Set<THREE.MeshStandardMaterial>();
  const seenEmergencyMats = new Set<THREE.MeshStandardMaterial>();

  const visit = (node: THREE.Object3D, inMenorah: boolean): void => {
    const inside =
      inMenorah
      || MENORAH_VARIANT_CONTAINERS.has(node.name)
      || node.name === 'Menorah'
      || node.name === 'copy: Menorah'
      || node.name === 'row: Menorah'
      || node.userData?.menorahEmergencyTarget === true;

    if (node instanceof THREE.Mesh) {
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      let replaced = false;
      const nextMats = mats.map((mat, idx) => {
        if (!(mat instanceof THREE.MeshStandardMaterial) || mat.transparent) return mat;
        if (['Lamp oil', 'Lamp wick', 'Olive oil', 'Linen wick'].includes(mat.name)) return mat;
        const isEmergencyMat = mat.name === 'Emergency non-gold Menorah' || mat.userData?.menorahEmergencyMat === true;
        if (isEmergencyMat) {
          if (!seenEmergencyMats.has(mat)) {
            seenEmergencyMats.add(mat);
            applyTone(mat, mode);
          }
          return mat;
        }
        if (!inside) return mat;
        const origKey = `menorahGoldOrigMat_${idx}`;
        const origMat = (node.userData[origKey] as THREE.MeshStandardMaterial | undefined) ?? mat;
        if (mode === 'gold_mikshah') {
          if (node.userData[origKey]) {
            if (mat !== origMat && mat.userData?.menorahEmergencyClone === true) {
              retiredClones.add(mat);
            }
            delete node.userData[origKey];
            replaced = true;
            return origMat;
          }
          return mat;
        }
        node.userData[origKey] = origMat;
        if (mat !== origMat && mat.userData?.menorahEmergencyClone === true) {
          if (!seenEmergencyMats.has(mat)) {
            seenEmergencyMats.add(mat);
            applyTone(mat, mode);
          }
          return mat;
        }
        let copy = cloneCache.get(origMat);
        if (!copy) {
          copy = origMat.clone();
          copy.name = 'Emergency Menorah variant';
          copy.side = THREE.FrontSide;
          copy.onBeforeCompile = origMat.onBeforeCompile;
          copy.customProgramCacheKey = origMat.customProgramCacheKey;
          copy.userData = { ...origMat.userData, menorahEmergencyClone: true };
          applyTone(copy, mode);
          cloneCache.set(origMat, copy);
        }
        replaced = true;
        return copy;
      });
      if (replaced) {
        node.material = Array.isArray(node.material) ? nextMats : nextMats[0]!;
      }
    }
    for (const child of node.children) visit(child, inside);
  };
  visit(root, false);
  for (const stale of retiredClones) stale.dispose();
}

export type AltarFirewoodSpeciesOption = 'tanna_kamma_olive_vine' | 'r_eliezer_seven_banned';

interface FirewoodUniformRefs {
  uBark?: { value: THREE.Color };
  uDryBark?: { value: THREE.Color };
  uWood?: { value: THREE.Color };
}

function applyFirewoodToneToMaterial(mat: THREE.MeshStandardMaterial, mode: AltarFirewoodSpeciesOption): void {
  const pale = mode === 'r_eliezer_seven_banned';
  mat.userData.altarFirewoodSpecies = mode;
  mat.color.setHex(pale ? 0x7c5b3b : 0x5a3b22);
  mat.roughness = pale ? 0.86 : 0.92;
  const refs = mat.userData.firewoodUniforms as FirewoodUniformRefs | undefined;
  if (refs) {
    refs.uBark?.value.set(pale ? '#3f2d1e' : '#231912');
    refs.uDryBark?.value.set(pale ? '#7c634b' : '#54443a');
    refs.uWood?.value.set(pale ? '#a47f56' : '#7a5636');
  }
  mat.needsUpdate = true;
}

function hookFirewoodSpeciesMaterial(mat: THREE.MeshStandardMaterial): void {
  if (mat.userData.firewoodSpeciesHooked) return;
  const prevCompile = mat.onBeforeCompile;
  const refs: FirewoodUniformRefs = {};
  mat.userData.firewoodUniforms = refs;
  mat.userData.firewoodSpeciesHooked = true;
  mat.onBeforeCompile = (shader, renderer) => {
    if (typeof prevCompile === 'function') prevCompile.call(mat, shader, renderer);
    if (shader.uniforms?.uBark) refs.uBark = shader.uniforms.uBark as { value: THREE.Color };
    if (shader.uniforms?.uDryBark) refs.uDryBark = shader.uniforms.uDryBark as { value: THREE.Color };
    if (shader.uniforms?.uWood) refs.uWood = shader.uniforms.uWood as { value: THREE.Color };
    const mode = (mat.userData.altarFirewoodSpecies as AltarFirewoodSpeciesOption | undefined) ?? 'tanna_kamma_olive_vine';
    const pale = mode === 'r_eliezer_seven_banned';
    refs.uBark?.value.set(pale ? '#3f2d1e' : '#231912');
    refs.uDryBark?.value.set(pale ? '#7c634b' : '#54443a');
    refs.uWood?.value.set(pale ? '#a47f56' : '#7a5636');
  };
}

/**
 * Toggle the Outer Altar firewood log bark/wood tone (Tamid 2:3, 29b):
 * - 'tanna_kamma_olive_vine': default rich warm fig/nut/oil-pine bark (0x5a3b22; only olive & grapevine excluded).
 * - 'r_eliezer_seven_banned': R' Eliezer's curated pale clean-split fig & nut logs (0x7c5b3b; 7 smoky/soft woods excluded).
 */
export function setAltarFirewoodSpecies(root: THREE.Object3D, mode: AltarFirewoodSpeciesOption): void {
  root.userData.altarFirewoodSpecies = mode;
  const seen = new Set<THREE.MeshStandardMaterial>();
  const clonedShared = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();

  const visit = (node: THREE.Object3D, inAltarFire: boolean): void => {
    const inside =
      inAltarFire
      || node.name.startsWith('altar-maarachah-')
      || node.name === 'altar-fire'
      || typeof node.userData?.altarMaarachahIndex === 'number';

    if (node instanceof THREE.Mesh) {
      const isLogMesh =
        node.name === 'logs'
        || node.userData?.altarFirewoodLog === true
        || (inside && !Array.isArray(node.material) && !node.material.transparent && node.material instanceof THREE.MeshStandardMaterial);
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      let replaced = false;
      const nextMats = mats.map((mat) => {
        if (!(mat instanceof THREE.MeshStandardMaterial) || mat.transparent) return mat;
        const isHearthMat =
          mat.userData?.altarFirewoodOwned === true
          || mat.name === 'altar hearth'
          || mat.name === 'burning wood';
        if (!isLogMesh && !isHearthMat) return mat;
        if (mat.userData?.altarFirewoodOwned === true) {
          if (!seen.has(mat)) {
            seen.add(mat);
            hookFirewoodSpeciesMaterial(mat);
            applyFirewoodToneToMaterial(mat, mode);
          }
          return mat;
        }
        let copy = clonedShared.get(mat);
        if (!copy) {
          copy = mat.clone();
          copy.name = mat.name || 'altar hearth';
          copy.side = THREE.FrontSide;
          copy.onBeforeCompile = mat.onBeforeCompile;
          copy.customProgramCacheKey = mat.customProgramCacheKey;
          copy.userData = { ...mat.userData, altarFirewoodOwned: true };
          hookFirewoodSpeciesMaterial(copy);
          applyFirewoodToneToMaterial(copy, mode);
          clonedShared.set(mat, copy);
          seen.add(copy);
        }
        replaced = true;
        return copy;
      });
      if (replaced) {
        node.material = Array.isArray(node.material) ? nextMats : nextMats[0]!;
      }
    }
    for (const child of node.children) visit(child, inside);
  };
  visit(root, false);
}

export type YomKippurMatzlifArcOption = 'griz_uniform_whip' | 'tiferes_high_then_seven';

/**
 * Toggle the Yom Kippur Devir blood-sprinkling elevation arc cue (Yoma 5:3, 55a):
 * - 'griz_uniform_whip': GRIZ uniform downward whip motion (default — marker hidden, Devir stays pristine).
 * - 'tiferes_high_then_seven': Tiferes Yisrael 1-high + 7-stepped descending liturgical arc markers before the Aron / Even HaShtiyah.
 */
export function setYomKippurMatzlifArc(root: THREE.Object3D, mode: YomKippurMatzlifArcOption): void {
  root.userData.yomKippurMatzlifArc = mode;
  root.traverse((part) => {
    if (part === root) return;
    if (part.userData.yomKippurMatzlifArc) {
      part.visible = part.userData.yomKippurMatzlifArc === mode;
    }
  });
}

export type TamidMenorahInterleaveOption = 'tiferes_five_pause_two' | 'griz_tight_ketores_handoff';

/**
 * Toggle the morning Tamid Menorah-to-Ketores interleave cue (Tamid 3:9, 6:1; Yoma 33a):
 * - 'tiferes_five_pause_two': Tiferes Yisrael 5-lamps pause then 2-lamps (default — floor trace hidden).
 * - 'griz_tight_ketores_handoff': GRIZ tight Menorah-to-Golden-Altar Ketores handoff golden floor-link trace.
 */
export function setTamidMenorahInterleave(root: THREE.Object3D, mode: TamidMenorahInterleaveOption): void {
  root.userData.tamidMenorahInterleave = mode;
  root.traverse((part) => {
    if (part === root) return;
    if (part.userData.tamidMenorahInterleave) {
      part.visible = part.userData.tamidMenorahInterleave === mode;
    }
  });
}

export function setKiyorSpigots(root: THREE.Object3D, mode: 'ben_katin_12' | 'original_2') {
  const showMuchni = mode === 'ben_katin_12';
  const activeMuchni = (root.userData.kiyorMuchniMode as KiyorMuchniOption | undefined) ?? 'rashi_winch_wheel';
  root.userData.kiyorSpigotsMode = mode;
  root.traverse((part) => {
    if (part.userData.kiyorSpigots) part.visible = part.userData.kiyorSpigots === mode;
    if (typeof part.userData.kiyorMuchni === 'string') {
      part.visible = showMuchni && part.userData.kiyorMuchni === activeMuchni;
    } else if (part.userData.kiyorMuchni === true) {
      part.visible = showMuchni;
    }
  });
}

const MENORAH_VARIANT_CONTAINERS: ReadonlySet<string> = new Set([
  'menorah_straight',
  'menorah_curved',
  'menorah_emergency_straight',
  'menorah_emergency_curved',
]);

export function setMenorahHeight(root: THREE.Object3D, mode: 'shmuel_18' | 'toras_haolah_17') {
  const sy = mode === 'toras_haolah_17' ? 17 / 18 : 1;
  const flameDropMeters = -amah(MENORAH.height * (1 - sy));
  const visit = (part: THREE.Object3D): void => {
    if (MENORAH_VARIANT_CONTAINERS.has(part.name)) {
      if (part.parent?.name === 'Sacred vessels') {
        // Solid container in amos: pivot vertically around MENORAH.position[1] (floor) so feet stay grounded and Ner HaMa'aravi scales once.
        const py = MENORAH.position[1] * (1 - sy);
        if (Math.abs(part.scale.y - sy) > 1e-6 || Math.abs(part.position.y - py) > 1e-6) {
          part.scale.y = sy;
          part.position.y = py;
          part.updateMatrix();
          part.updateMatrixWorld(true);
        }
      } else {
        // Effects container (flames & glow halo) in metres: lower cleanly by 1 tefach without squashing flame geometry.
        if (Math.abs(part.position.y - flameDropMeters) > 1e-6) {
          part.position.y = flameDropMeters;
          part.updateMatrix();
          part.updateMatrixWorld(true);
        }
      }
      return;
    }
    if (part.name === 'copy: Menorah') {
      // Earlier-era exhibit stands on its local y = 0 floor origin; do not descend into child `Menorah` (scaled to AMAH).
      if (Math.abs(part.scale.y - sy) > 1e-6) {
        part.scale.y = sy;
        part.updateMatrix();
        part.updateMatrixWorld(true);
      }
      return;
    }
    if (part.name === 'row: Menorah') {
      // Bayis Rishon 11-Menorah Flock: pivot vertically around its Heichal floor height (metres).
      const floorY = (part.userData.menorahFloorY as number | undefined) ?? 0;
      const py = floorY * (1 - sy);
      if (Math.abs(part.scale.y - sy) > 1e-6 || Math.abs(part.position.y - py) > 1e-6) {
        part.scale.y = sy;
        part.position.y = py;
        part.updateMatrix();
        part.updateMatrixWorld(true);
      }
      return;
    }
    if (part.name === 'lamps') {
      if (Math.abs(part.position.y - flameDropMeters) > 1e-6) {
        part.position.y = flameDropMeters;
        part.updateMatrix();
        part.updateMatrixWorld(true);
      }
      return;
    }
    if (typeof part.userData.menorahLightBaseY === 'number') {
      const targetY = (part.userData.menorahLightBaseY as number) + flameDropMeters;
      if (Math.abs(part.position.y - targetY) > 1e-6) {
        part.position.y = targetY;
        part.updateMatrix();
        part.updateMatrixWorld(true);
      }
    }
    for (const child of part.children) visit(child);
  };
  visit(root);
}

function* cheruvim({ m, section, versions }: Workshop): Steps<void> {
  const dualVersions = (part: Group, errors: readonly [number, number], build: (close: Group, room: Group) => void) => {
    let roomStash: Group | undefined;
    versions(part, errors, (target, i) => {
      if (i === 0) {
        roomStash = new THREE.Group();
        build(target, roomStash);
      } else if (roomStash) {
        for (const child of [...roomStash.children]) target.add(child);
      }
    });
  };
  const small = beatenGold(m.pureGold, 0.021);
  registerInteriorEnvMaterial(small, 'devir');
  const errors = [0, 0.0014] as const;
  for (const [i, c] of ARON.cheruvim.entries()) {
    yield;
    const wings = section('Kapores cheruv', 'aron_habris', c.position);
    dualVersions(wings, errors, (close, room) => kaporesWings(close, room, small, i));
    yield;
    const direction = -Math.sign(c.position[2]);
    const yaw = direction > 0 ? 0 : Math.PI;
    for (const facingHouse of [false, true]) {
      const body = section(facingHouse ? 'Kapores cheruv facing the House' : 'Kapores cheruv', 'aron_habris', c.position);
      body.visible = !facingHouse;
      body.userData.cheruvPose = facingHouse ? 'facing_house' : 'facing_each_other';
      if (!facingHouse) body.userData.cheruvMatzdadiTurn = direction * (Math.PI / 8);
      const torsoYaw = facingHouse ? direction * (37 * Math.PI / 180) : 0;
      const headYaw = facingHouse ? direction * (53 * Math.PI / 180) : 0;
      dualVersions(body, errors, (close, room) => {
        const heads = figurePair(close, room, small, c.size[1], yaw, 0.5, { mikshahBase: true, torsoYaw, headYaw });
        if (!facingHouse) {
          close.attach(heads[0]);
          room.attach(heads[1]);
          const pivot = section('Kapores cheruv', 'aron_habris', c.position);
          pivot.userData.cheruvPose = 'facing_each_other';
          pivot.userData.cheruvTurn = direction * Math.PI / 2;
          versions(pivot, errors, (target, level) => target.add(heads[level]!));
        }
      });
      yield;
    }
  }
  const large = beatenGold(m.pureGold, 0.10);
  registerInteriorEnvMaterial(large, 'devir');
  for (const [i, c] of ARON.solomonCheruvim.entries()) {
    const wings = section('Olivewood cheruv', 'solomon_cheruvim', c.position);
    dualVersions(wings, [0, 0.0024], (close, room) => {
      c.wingTips.forEach((_, j) => solomonCheruvWing(close, room, large, i, j));
    });
    yield;
    const figure = section('Olivewood cheruv', 'solomon_cheruvim', c.position);
    figure.userData.cheruvMatzdadiTurn = Math.sign(c.position[2]) * (Math.PI / 4);
    dualVersions(figure, [0, 0.0024], (close, room) => {
      solomonCheruvFigure(close, room, large, i);
    });
    yield;
  }
}

function* ark(w: Workshop): Steps<void> {
  const { m, section } = w;
  const gold = m.pureGold;
  const g = section('Aron HaBris', 'aron_habris', ARON.position);
  const [x, y, z] = ARON.size;
  const acacia = m.lebanonCedar.clone();
  acacia.name = 'Acacia core';
  acacia.onBeforeCompile = m.lebanonCedar.onBeforeCompile;
  acacia.customProgramCacheKey = m.lebanonCedar.customProgramCacheKey;
  acacia.color.set(COLORS.acacia);
  if (typeof m.linkClone === 'function') m.linkClone('lebanonCedar', acacia, { preserveColor: true });
  box(g, gold, [0, 0.06, 0], [x, 0.12, z], 0.018);
  yield;
  for (const [i, mat] of [gold, acacia, gold].entries()) {
    frame(g, mat, mid(0.12, y), x - i * 0.032, z - i * 0.032, y - 0.12, 0.016);
  }
  panels(g, gold, x, y, z, true);
  // Sibling pole & ring orientations and elevations (Menachos 98b; Rashi vs Ramban on Shemos 25:12, 15):
  // - Default 'rashi_long': rings on the two 1.5-amah ends at the upper corners/upper third (y = 1.20 amos), E-W poles pressing the Paroches (Yoma 54a).
  // - Alternate 'ramban_short': rings along the two 2.5-amah long E/W sides at the lower feet corners (y = 0.20 amos), N-S poles.
  const [pole] = ARON.poles;
  const poleYRashi = 1.20;
  const poleYRamban = 0.20;
  yield;
  const ringsLong = section('Aron HaBris', 'aron_habris', ARON.position);
  ringsLong.userData.aronPoles = 'rashi_long';
  ringsLong.visible = true;
  poleRings(ringsLong, gold, 0.61, poleYRashi, Math.abs(pole.position[2]), 0.05);
  yield;
  const polesLong = section('Aron poles', 'aron_habris', ARON.position);
  polesLong.userData.aronPoles = 'rashi_long';
  polesLong.visible = true;
  poleRods(polesLong, gold, poleYRashi, Math.abs(pole.position[2]), pole.size[0], 0.05, pole.position[0] - ARON.position[0]);

  const shortSideX = x / 2 + 0.07;
  const shortLen = 5.4;
  yield;
  const ringsShort = section('Aron HaBris', 'aron_habris', ARON.position);
  ringsShort.userData.aronPoles = 'ramban_short';
  ringsShort.visible = false;
  aronShortRings(ringsShort, gold, shortSideX, poleYRamban, 0.92, 0.05);
  yield;
  const polesShort = section('Aron poles', 'aron_habris', ARON.position);
  polesShort.userData.aronPoles = 'ramban_short';
  polesShort.visible = false;
  yield;
  for (const s of sides) {
    rod(polesShort, gold, [s * shortSideX, poleYRamban, -shortLen / 2], [s * shortSideX, poleYRamban, shortLen / 2], 0.05, 0.05, 24);
    for (const end of sides) ring(polesShort, gold, [s * shortSideX, poleYRamban, end * (shortLen / 2 - 0.05)], 0.05, 0.05 * 0.22, 'z');
  }
  // Yoma 72b & Rashi Shemos 25:11 ("עולה למעלה מן הכפורת משהו"): cradling golden wall + Zer crown rising above the 1-tefach Kapores (y = 1.667 -> ~1.795).
  yield;
  const zerCrown = section('Aron HaBris', 'aron_habris', [ARON.position[0], ARON.position[1] + y, ARON.position[2]]);
  zerCrown.userData.aronZerCrown = true;
  frame(zerCrown, gold, 0.084, x + 0.09, z + 0.09, 0.168, 0.038);
  crown(zerCrown, gold, 0.164, x + 0.11, z + 0.11, 0.145);
  yield;
  const lid = section('Kapores', 'aron_habris', ARON.kapores.position);
  // Warm satin-gold finish on the flat +Y lid bound to the live Devir reflection probe.
  const lidGold = gold.clone();
  lidGold.name = 'Kapores gold';
  lidGold.onBeforeCompile = gold.onBeforeCompile;
  lidGold.customProgramCacheKey = gold.customProgramCacheKey;
  lidGold.envMap = goldenRoom();
  lidGold.envMapIntensity = 0.95;
  lidGold.roughness = 0.34;
  lidGold.color = gold.color.clone().multiply(new THREE.Color(1.0, 0.93, 0.78));
  lidGold.defines = { ...gold.defines, TB_NO_SHEET_WAVE: '' };
  registerInteriorEnvMaterial(lidGold, 'devir');
  if (typeof m.linkClone === 'function') m.linkClone('pureGold', lidGold, { preserveColor: true, preserveRoughness: true });
  box(lid, lidGold, [0, hand / 2, 0], ARON.kapores.size, 0.026);
  frame(lid, gold, 0.11, x + 0.012, z + 0.012, 0.025, 0.018);
  yield* cheruvim(w);

  // Bava Basra 14a–b & Rashi: along the 15-tefach (2.5-amah) N-S length, the two 6-tefach Luchos take 12 tefachim, leaving a 2-tefach
  // bay at one end where Moshe's 6-tefach (1.0-amah) Sefer Torah (2 tefachim diameter) rests oriented across the E-W width axis.
  yield;
  const contents = section('Luchos and Sefer Torah', 'aron_habris');
  const luchahZOffsets = [-0.67, 0.34] as const;
  ARON.luchos.forEach((tablet, idx) => {
    const [, b] = tablet.position;
    box(contents, m.jerusalemLimestone, [ARON.position[0], b + tablet.size[1] / 2, ARON.position[2] + luchahZOffsets[idx]!], tablet.size, 0.014);
  });
  const scroll = at(contents, [ARON.position[0], ARON.position[1] + 0.12, ARON.position[2] + 1.015]);
  box(scroll, gold, [0, 0.012, 0], [1.0, 0.024, 0.30], 0.006);
  const vellum = finish(0xffe9bf, 0.7, false, false);
  box(scroll, vellum, [0, 0.115, 0], [0.76, 0.008, 0.16]);
  yield;
  for (const s of sides) {
    const a = s * 0.076;
    rod(scroll, acacia, [-0.49, 0.115, a], [0.49, 0.115, a], 0.016);
    rod(scroll, vellum, [-0.38, 0.115, a], [0.38, 0.115, a], 0.072, 0.072, 32);
    for (const k of sides) {
      rod(scroll, gold, [k * 0.382, 0.115, a], [k * 0.408, 0.115, a], 0.078, 0.078, 24);
      oval(scroll, gold, [k * 0.478, 0.115, a], [0.022, 0.030, 0.030]);
    }
  }
  yield;
  const jar = section('Tzintzenes HaMan', 'aron_habris', ARON.tzintzenesHaMan.position);
  turned(
    jar,
    gold,
    origin,
    [
      [0, 0],
      [0.21, 0],
      [0.23, 0.045],
      [0.16, 0.106],
      [0.26, 0.21],
      [0.285, 0.41],
      [0.26, 0.55],
      [0.151, 0.68],
      [0.17, 0.74],
      [0.19, 0.78],
      [0, 0.78],
    ],
    36,
    16,
  );
  turned(
    jar,
    gold,
    [0, 0.78, 0],
    [
      [0, 0],
      [0.208, 0],
      [0.2, 0.032],
      [0.1, 0.102],
      [0.04, 0.11],
      [0.05, 0.15],
      [0, 0.17],
    ],
    28,
  );
  for (const s of sides) ring(jar, gold, [s * 0.241, 0.59, 0], 0.089, 0.014, 'z');
  // Drawn along +X and turned, so that it lies from north to south before the Aron with its blossoms towards the middle.
  yield;
  const staff = at(section('Mateh Aharon', 'aron_habris', ARON.matehAharon.position), origin);
  staff.rotation.y = -Math.PI / 2;
  const wood = new THREE.MeshStandardMaterial({
    name: 'Mateh Aharon olivewood',
    color: 0xc89a60,
    roughness: 0.72,
    metalness: 0.04,
  });
  const pink = new THREE.MeshStandardMaterial({
    name: 'Mateh Aharon almond blossom',
    color: 0xffe2da,
    roughness: 0.62,
    metalness: 0.0,
  });
  tube(
    staff,
    wood,
    [
      [-1.7, 0.05, 0],
      [-0.38, 0.05, -0.036],
      [0.8, 0.06, 0],
      [1.68, 0.085, 0.022],
    ],
    0.049,
  );
  for (let i = 0; i < 6; i++) {
    const a = 0.22 + i * 0.235,
      b = sides[i % 2] * 0.15;
    const sprig = at(staff, [a, 0.06, 0]);
    tube(sprig, wood, [origin, [0.09, 0.05, b * 0.42], [0.23, 0.136, b]], 0.011, 8);
    oval(sprig, wood, [0.129, 0.056, b * 0.64], [0.036, 0.072, 0.031]).rotateZ(-0.42);
    const bloom = at(sprig, [0.23, 0.136, b]);
    around(bloom, 5, (petal) => oval(petal, pink, [0, 0, 0.046], [0.034, 0.015, 0.051]).rotateX(-0.4));
    oval(bloom, gold, origin, [0.022, 0.023, 0.022]);
  }

  // Yom Kippur Devir matzlif sprinkling elevation markers (Yoma 5:3, 55a — Tiferes Yisrael 1-high + 7-stepped descending):
  // hidden by default ('griz_uniform_whip') so the Devir floor & Aron sightline remain pristine.
  {
    const devirFloorY = KODESH_HAKODASHIM.evenHashtiyah.y[0];
    const arc = section('Devir matzlif arc', 'aron_habris', [ARON.position[0] + 1.45, devirFloorY, 0]);
    arc.userData.yomKippurMatzlifArc = 'tiferes_high_then_seven';
    arc.visible = false;
    const brass = finish(0xc99c42, 0.36, false, true);
    const crimson = finish(0x9a1e20, 0.44, false, true);
    // Low brass ground sight-rail seated cleanly between the poles (|z| < 1.32) east of Even HaShtiyah.
    box(arc, brass, [0.95, 0.012, 0], [1.86, 0.014, 0.28], 0.004);
    box(arc, crimson, [0.95, 0.018, 0], [1.74, 0.008, 0.08], 0.002);
    // 1-high upward arc rising from the Kohen Gadol's stance (x = 1.74, y = 1.16) toward the upper Kapores face (x = 0.08, y = 1.72).
    tube(
      arc,
      brass,
      [
        [1.74, 1.16, 0],
        [1.26, 1.78, 0],
        [0.64, 1.94, 0],
        [0.08, 1.72, 0],
      ],
      0.016,
      12,
    );
    oval(arc, crimson, [0.08, 1.72, 0], [0.044, 0.052, 0.044], 8);
    ring(arc, brass, [0.08, 1.72, 0], 0.068, 0.012, 'x', 5, 14);
    // 7 stepped descending sprinkling markers (from x = 0.26, y = 1.32 stepping down eastward to x = 1.52, y = 0.16).
    const descPath: Vec3[] = [];
    for (let i = 0; i < 7; i++) {
      const f = i / 6;
      const mx = 0.26 + f * 1.26;
      const my = 1.32 - f * 1.16;
      descPath.push([mx, my, 0]);
      oval(arc, crimson, [mx, my, 0], [0.030, 0.036, 0.030], 8);
      ring(arc, brass, [mx, my, 0], 0.046, 0.008, 'x', 5, 12);
      // Fine vertical plumb tick anchoring each descending step to the ground sight-rail.
      box(arc, brass, [mx, 0.028, 0], [0.022, 0.024, 0.22], 0.003);
    }
    tube(arc, brass, [[1.74, 1.16, 0], [1.10, 1.34, 0], descPath[0]!], 0.011, 10);
    tube(arc, brass, descPath, 0.010, 12);
  }
}

/** A coal pan. `edge` is the bevel of its sheets, which the many on the shelves do without. */
export function scoop(g: Group, gold: Mat, length: number, width: number, edge = 0.006) {
  const l = length * 0.44;
  box(g, gold, [0, 0.012, (l - length) / 2], [width, 0.024, l], edge && 0.009);
  for (const s of sides) box(g, gold, [s * (width / 2 - 0.008), 0.044, (l - length) / 2], [0.016, 0.088, l], edge);
  box(g, gold, [0, 0.044, l - length / 2], [width, 0.088, 0.018], edge && 0.005);
  rod(g, gold, [0, 0.044, l - length / 2], [0, 0.044, length / 2], 0.021, 0.016);
  ring(g, gold, [0, 0.044, length / 2 - 0.022], 0.024, 0.008);
  if (!edge) return;
  // The sheets are drawn up into a rolled lip, the grip has a beaded collar at either end, and it ends in a small finial.
  for (const s of sides) rod(g, gold, [s * (width / 2 - 0.008), 0.09, -length / 2], [s * (width / 2 - 0.008), 0.09, l - length / 2], 0.011, 0.011, 6);
  for (const z of [l - length / 2 + 0.04, length / 2 - 0.06]) ring(g, gold, [0, 0.044, z], 0.022, 0.006, 'z', 5, 12);
  oval(g, gold, [0, 0.044, length / 2 + 0.006], [0.018, 0.018, 0.02], 8);
}

/** Wall of an inverted conical goblet (Rambam, Menachos 3:7; Likkutei Sichos Vol. 21, p. 166): wide mouth below (t = 0) tapering cleanly to a narrow apex above (t = 1). */
function gobletWall(t: number): [number, number] {
  const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
  return [0.084 * a + 0.056 * b + 0.032 * c, -0.042 * a - 0.004 * b + 0.036 * c];
}

/** Corners around a chased goblet or knop. Each of its twelve ribs takes three, the fewest whose normals still lean to both sides. */
const ribbed = 36;
/** 0 on the ridge of a rib, 1 in the hollow between two. A ridge lies at angle 0, so one runs down the middle of each almond. */
const hollow = (angle: number) => (1 - Math.cos((ribbed / 3) * angle)) / 1.5;

/**
 * A goblet (gevia) like the cups of Alexandria, with a wide mouth and a narrow foot (Menachos 28b). The mouth is
 * below, as in the drawing of the Rambam that the straight branches follow. Six almonds stand out of the wall
 * (meshukadim, Shemos 25:33). Between them the wall has fine hammered ribs, and a row of beads runs around the mouth and the foot.
 */
export function gobletGeometry() {
  const wall = [0, 0.25, 0.5, 0.75, 1].map((t) => [...gobletWall(t), 0.42] as const);
  const cup = chased(
    [
      [0.03, -0.034, 0],
      [0.073, -0.046, 0.5],
      [0.085, -0.046],
      [0.085, -0.046],
      [0.087, -0.038],
      [0.08, -0.035, 0.6],
      ...wall,
      [0.047, 0.035],
      [0.051, 0.04],
      [0.048, 0.044],
      [0.03, 0.048, 0.6],
    ],
    ribbed,
    (angle, r, y) => {
      if (y < -0.034) return [r - 0.0045 * ease(0.08, 0.085, r) * hollow(angle), y];
      if (y > 0.034) return [r - 0.0035 * ease(0.04, 0.047, r) * hollow(angle), y];
      // The hollows stay shallower than the rims of the almonds, which lie 0.002 behind the wall.
      return [r - 0.0018 * hollow(angle), y];
    },
  );
  const [position, light, index]: [number[], number[], number[]] = [[], [], []];
  const rows = 6;
  for (let i = 0; i < 6; i++) {
    const first = light.length;
    // One point at either tip, and between them rows of three.
    const point = (row: number, n: number) => first + (row === 0 ? 0 : 3 * row - 2 + (row === rows ? 0 : n));
    for (let j = 0; j <= rows; j++) {
      // Round towards the mouth and pointed towards the foot.
      const tip = j === 0 || j === rows;
      const swell = tip ? 0 : Math.sin(Math.PI * (j / rows) ** 0.72);
      const [r, y] = gobletWall(0.04 + (0.94 * j) / rows);
      for (const side of tip ? [0] : [-1, 0, 1]) {
        const angle = (tau * i) / 6 + side * 0.47 * swell ** 0.8;
        const out = side ? r - 0.002 : r - 0.002 + 0.019 * swell ** 0.7;
        position.push(out * Math.sin(angle), y, out * Math.cos(angle));
        light.push(side || tip ? 0.35 : 1);
      }
      for (const n of [0, 1]) {
        if (j < rows - 1) index.push(point(j, n), point(j + 1, n + 1), point(j + 1, n));
        if (j && j < rows) index.push(point(j, n), point(j, n + 1), point(j + 1, n + 1));
      }
    }
  }
  const almonds = new THREE.BufferGeometry();
  almonds.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  almonds.setAttribute('uv', new THREE.Float32BufferAttribute(position.flatMap((_, i) => (i % 3 ? [] : [position[i]! * 4, position[i + 1]! * 4])), 2));
  almonds.setIndex(index);
  almonds.computeVertexNormals();
  const merged = mergeGeometries([cup, tone(almonds, (i) => light[i]!)]);
  cup.dispose();
  almonds.dispose();
  return merged;
}

/** A knop (kaftor): an egg between two collars, like the apples of Crete (Menachos 28b), with fine gadroons that meet at a beaded band around its middle. */
export function knopGeometry() {
  const half = [
    [0.034, 0.108, 0.5],
    [0.05, 0.104],
    [0.052, 0.094],
    [0.044, 0.087, 0.3],
  ] as const;
  const egg = Array.from({ length: 7 }, (_, i) => {
    const a = ((i - 3) / 3) * 0.98;
    return [0.082 * Math.cos(a), 0.1 * Math.sin(a), Math.abs(i - 3) === 3 ? 0.45 : 1] as const;
  });
  const band = [[0.0772, -0.013, 0.4], [0.0805, -0.009], egg[3]!, [0.0805, 0.009], [0.0772, 0.013, 0.4]] as const;
  return chased(
    [...half.map(([r, y, light = 1]) => [r, -y, light] as const), ...egg.slice(0, 3), ...band, ...egg.slice(4), ...[...half].reverse()],
    ribbed,
    (angle, r, y) => [r - 0.0034 * ease(0.085, 0.05, Math.abs(y)) * hollow(angle), y],
  );
}

/** A flower (perach): a bowl whose lip is folded outwards (Beis HaBechirah 3:9), with the five petals of the almond. A crisp calyx holds it, and a rib runs out along each petal. */
export function flowerGeometry() {
  const petals = 5;
  return chased(
    [
      [0.03, -0.054, 0.5],
      [0.048, -0.051],
      [0.052, -0.046],
      [0.052, -0.046],
      [0.051, -0.04],
      [0.041, -0.036, 0.3],
      [0.041, -0.036, 0.3],
      [0.053, -0.016, 0.8],
      [0.06, 0.006, 0.6],
      [0.074, 0.02, 0.3],
      [0.102, 0.022, 0.7],
      [0.113, 0.027],
      [0.101, 0.038],
      [0.077, 0.038, 0.85],
      [0.055, 0.022, 0.3],
      [0.03, 0.012, 0],
    ],
    petals * 8,
    (angle, r, y) => {
      const petal = Math.abs(Math.cos((petals / 2) * angle)) ** 0.5;
      const [fifth, half] = [tau / petals, tau / petals / 2];
      const rib = bell(((angle + tau + half) % fifth) - half, 0.13);
      const lip = ease(0.05, 0.11, r) * ease(-0.02, 0.02, y);
      // Deep notches divide the lip, and a crease runs on from each of them down the bowl.
      return [r * (1 - (0.4 * lip + 0.13 * ease(-0.034, -0.01, y)) * (1 - petal)), y - lip * (0.01 * (1 - petal) + 0.0035 * (1 - rib))];
    },
  );
}

/** How a lamp is pinched into a spout towards +Z, where the wick lies. */
export function spout(angle: number, r: number, y: number): [number, number] {
  const share = ease(0.05, 0.125, y);
  const beak = bell(angle, 0.27) * share;
  return [r * (1 + 0.36 * beak - 0.07 * share * bell(Math.abs(angle) - 0.62, 0.26)), y + 0.01 * beak];
}

let sharedLampOil: THREE.MeshPhysicalMaterial | null = null;
export function lampOilMaterial(): THREE.MeshPhysicalMaterial {
  if (!sharedLampOil) {
    sharedLampOil = new THREE.MeshPhysicalMaterial({
      name: 'Olive oil',
      color: 0x9a6410,
      transparent: true,
      opacity: 0.58,
      roughness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      ior: 1.47,
      envMap: goldenRoom(),
      envMapIntensity: 0.9,
    });
    registerInteriorEnvMaterial(sharedLampOil, 'heichal');
  }
  return sharedLampOil;
}

let sharedLampLinen: THREE.MeshStandardMaterial | null = null;
export function lampLinenMaterial(): THREE.MeshStandardMaterial {
  if (!sharedLampLinen) {
    sharedLampLinen = new THREE.MeshStandardMaterial({
      name: 'Linen wick',
      color: 0xffffff,
      roughness: 0.95,
      vertexColors: true,
    });
  }
  return sharedLampLinen;
}

interface MenorahLampSpec {
  p: Vec3;
  seed: number;
  lean: readonly [number, number];
}

/** Batch all 7 flames of a Menorah into 2 InstancedMeshes (bodies + halos) with no light of their own (14 draws -> 2). */
function createMenorahFlameBatch(lamps: readonly MenorahLampSpec[], centerIndex: number): AnimatedEffect {
  const center = lamps[centerIndex]!;
  const base = createMenorahFlame(0.86, { seed: center.seed, light: false });
  const flameRoot = base.object.children[0]!;
  const [body, halo] = flameRoot.children as [
    THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>,
    THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>,
  ];
  const size = flameRoot.scale.x;
  const patch = (text: string, swaps: readonly (readonly [string, string])[]): string => swaps.reduce((code, [from, to]) => {
    if (!code.includes(from)) throw new Error(`Menorah flame shader missing "${from}"`);
    return code.replaceAll(from, to);
  }, text);
  body.material.vertexShader = patch(body.material.vertexShader, [
    ['uniform float uSeed;', 'attribute float aSeed;'],
    ['uniform vec2 uTilt;', 'attribute vec2 aTilt;'],
    ['uSeed', 'aSeed'],
    ['uTilt', 'aTilt'],
    ['modelViewMatrix', 'modelViewMatrix * instanceMatrix'],
  ]);
  halo.material.uniforms.uTime = body.material.uniforms.uTime!;
  halo.material.vertexShader = patch(halo.material.vertexShader, [
    ['uniform float uSize;', 'uniform float uSize;\nuniform float uTime;\nattribute float aSeed;\nvarying float vFlicker;'],
    ['void main() {', `void main() {
  float s = aSeed * 12.9898;
  vFlicker = 1.0 + 0.12 * (0.5 * sin(uTime * 7.3 + s) + 0.3 * sin(uTime * 13.7 + s * 1.7) + 0.2 * sin(uTime * 23.1 + s * 2.3));`],
    ['modelViewMatrix', 'modelViewMatrix * instanceMatrix'],
    ['length(modelMatrix[1].xyz)', 'length((modelMatrix * instanceMatrix)[1].xyz)'],
  ]);
  halo.material.fragmentShader = patch(halo.material.fragmentShader, [
    ['uniform float uFlicker;', 'varying float vFlicker;'],
    ['uFlicker', 'vFlicker'],
  ]);

  const seeds = new THREE.InstancedBufferAttribute(Float32Array.from(lamps, ({ seed }) => seed), 1);
  const tilts = new THREE.InstancedBufferAttribute(Float32Array.from(lamps.flatMap(({ lean }) => lean)), 2);
  const rotQ = new THREE.Quaternion();
  const buildPlaces = (isHalo: boolean) =>
    lamps.map(({ p }, idx) => {
      const isCenter = idx === centerIndex;
      const scale = isCenter
        ? (isHalo
            ? new THREE.Vector3(size * 1.28, size * 1.28, size * 1.28)
            : new THREE.Vector3(size * 1.12, size * 1.24, size * 1.12))
        : new THREE.Vector3(size, size, size);
      return new THREE.Matrix4().compose(
        new THREE.Vector3((p[0] - center.p[0]) * AMAH, (p[1] - center.p[1]) * AMAH, (p[2] - center.p[2]) * AMAH),
        rotQ,
        scale,
      );
    });
  const instanced = (src: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>, name: string): THREE.InstancedMesh => {
    const isHalo = name === 'menorah-halos';
    const places = buildPlaces(isHalo);
    src.geometry.setAttribute('aSeed', seeds);
    src.geometry.setAttribute('aTilt', tilts);
    const im = new THREE.InstancedMesh(src.geometry, src.material, places.length);
    places.forEach((mat, idx) => im.setMatrixAt(idx, mat));
    im.computeBoundingSphere();
    im.renderOrder = src.renderOrder;
    im.name = name;
    im.userData.menorahLampFlameBatch = {
      centerP: center.p,
      lampPositions: MENORAH.lamps,
      baseScale: size,
      isHalo,
    };
    return im;
  };
  base.object.remove(flameRoot);
  base.object.add(instanced(body, 'menorah-flames'), instanced(halo, 'menorah-halos'));
  return base;
}

/** One pair of branches for each entry of MENORAH.branches, as a path from the knop on the shaft to the seat of its lamp. */
export type BranchPath = (arm: { start: Vec3; end: Vec3 }) => THREE.Curve<THREE.Vector3>;

/** The Menorah's three feet (Rambam, Beis HaBechirah 3:2). */
export function menorahFeet(g: Group, gold: Mat): void {
  around(g, 3, (leg) => {
    tube(
      leg,
      gold,
      [
        [0, 0.285, 0],
        [0, 0.22, 0.185],
        [0, 0.081, 0.27],
        [0, 0.062, 0.32],
      ],
      0.061,
      8,
    );
    oval(leg, gold, [0, 0.05, 0.323], [0.080, 0.05, 0.076], 16);
  });
}

/** The Yerech as Rashi draws it (Shemos 25:31): "like a kind of box, and three legs come out of it downward". */
export function menorahBoxBase(g: Group, gold: Mat): void {
  box(g, gold, [0, 0.12, 0], [0.64, 0.032, 0.64], 0.008);
  box(g, gold, [0, 0.163, 0], [0.56, 0.06, 0.56], 0.014);
  // The legs start within the floor of the box, so no gap shows, and carry it clear of the ground.
  around(g, 3, (leg) => {
    tube(
      leg,
      gold,
      [
        [0, 0.125, 0.2],
        [0, 0.088, 0.25],
        [0, 0.052, 0.29],
        [0, 0.04, 0.315],
      ],
      0.044,
      8,
    );
    oval(leg, gold, [0, 0.036, 0.325], [0.066, 0.036, 0.062], 16);
  });
  const waist = new THREE.CylinderGeometry(0.19, 0.26, 0.10, 8);
  mesh(g, gold, waist, [0, 0.23, 0]);
}

/** The lampstand with its lamps. Without `path` the branches are straight, as the Rambam drew them.
 *  When `options.emergency` is true (Beis HaBechirah 3:4–5), builds a plain non-gold emergency Menorah without
 *  goblets, knops, or flowers (e.g. Chashmonaim era). */
export function buildLampstand(
  { m, section, effect }: Workshop,
  path?: BranchPath,
  options?: { emergency?: boolean; metal?: THREE.Material },
) {
  const emergency = options?.emergency ?? false;
  const gold = options?.metal ?? chasedGold(m, 'heichal');
  const bent = path && MENORAH.branches.map(path);
  // Cast from one piece of gold (Shemos 25:36), and drawn as one.
  const menorah = section('Menorah', 'menorah');
  const g = at(menorah, MENORAH.position);
  const base = 3 * hand;
  const feetTripod = section('Menorah', 'menorah');
  feetTripod.userData.menorahBase = 'rambam_tripod';
  feetTripod.visible = true;
  menorahFeet(at(feetTripod, MENORAH.position), gold);
  const feetBox = section('Menorah', 'menorah');
  feetBox.userData.menorahBase = 'rashi_box';
  feetBox.visible = false;
  menorahBoxBase(at(feetBox, MENORAH.position), gold);
  mesh(
    g,
    gold,
    chased(
      [
        [0, 0.14, 0],
        [0.175, 0.164, 0.3],
        [0.24, 0.213],
        [0.257, 0.232],
        [0.25, 0.25],
        [0.232, 0.258, 0.35],
        [0.178, 0.31],
        [0.112, 0.35],
        [0.084, 0.372, 0.3],
        [0.07, 0.45],
        [0.049, base],
      ],
      48,
      // Twelve ribs run down the bell of the base.
      (angle, r, y) => [r * (1 + 0.06 * ease(0.25, 0.3, y) * ease(0.45, 0.34, y) * Math.cos(12 * angle)), y],
    ),
  );
  rod(g, gold, [0, base, 0], [0, MENORAH.height, 0], 0.043, 0.033, 18);
  const stems = at(menorah, origin);
  for (const curve of bent ?? []) {
    mesh(stems, gold, tapered(curve, 32, 12, (f) => 0.033 - 0.007 * f));
  }
  for (const arm of bent ? [] : MENORAH.branches) {
    const stem = rod(stems, gold, arm.start, arm.end, 0.033, 0.026, 14);
    // Cut the diagonal's top end level with its lamp seat.
    if (sharedPrimitives.has(stem.geometry)) stem.geometry = stem.geometry.clone();
    const pos = stem.geometry.getAttribute('position');
    const angle = Math.atan2(arm.end[2] - arm.start[2], arm.end[1] - arm.start[1]);
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 0) pos.setY(i, pos.getY(i) + pos.getZ(i) * Math.tan(angle));
    }
    stem.geometry.computeVertexNormals();
  }
  // The three rings of six cup positions are in branch order. The central
  // ornaments precede them. Incline each fitting along its own stem. `along` gives
  // the share of the branch at which each ring of six sits.
  function socket(group: Group, p: Vec3, i: number, along: readonly number[]) {
    const n = MENORAH.branches.length;
    const curve = i >= 0 ? bent?.[i % n] : undefined;
    const f = along[Math.floor(i / n)];
    const seat = at(group, curve ? curve.getPointAt(f).toArray() : p);
    if (curve) seat.quaternion.setFromUnitVectors(up, curve.getTangentAt(f));
    else if (i >= 0) {
      const arm = MENORAH.branches[i % n];
      seat.quaternion.setFromUnitVectors(up, vec(arm.end).sub(vec(arm.start)).normalize());
    }
    return seat;
  }
  // Gevi’im, Kaftorim, and Perachim (omitted in emergency non-gold Menorah per Beis HaBechirah 3:4–5).
  if (!emergency) {
    // Gevi’im: sibling batched sections for Rambam's inverted goblets (wide mouth down, Menachos 3:7) vs upright goblets (wide mouth up).
    const gobletsInverted = section('Menorah', 'menorah');
    gobletsInverted.userData.menorahGoblets = 'inverted_rambam';
    gobletsInverted.visible = false;
    const gobletsUpright = section('Menorah', 'menorah');
    gobletsUpright.userData.menorahGoblets = 'upright';
    gobletsUpright.visible = true;
    const gevia = gobletGeometry();
    const geviaUpright = gobletGeometry();
    geviaUpright.rotateX(Math.PI);
    MENORAH.goblets.forEach((p, i) => {
      const cupInv = socket(gobletsInverted, p, i - 4, [0.44, 0.56, 0.68]);
      if (!i) cupInv.scale.y = 0.53;
      else if (i >= 4) cupInv.scale.setScalar(0.8);
      mesh(cupInv, gold, gevia.clone());
      const cupUp = socket(gobletsUpright, p, i - 4, [0.44, 0.56, 0.68]);
      if (!i) cupUp.scale.y = 0.53;
      else if (i >= 4) cupUp.scale.setScalar(0.8);
      mesh(cupUp, gold, geviaUpright.clone());
    });
    gevia.dispose();
    geviaUpright.dispose();
    // Kaftorim
    const knobs = at(menorah, origin);
    const kaftor = knopGeometry();
    MENORAH.knops.forEach((p, i) => {
      const knob = socket(knobs, p, i - 5, [0.8]);
      // The first and the last of the shaft lie close between a goblet and a flower.
      if (i >= 5) knob.scale.setScalar(0.66);
      else knob.scale.y = [0.39, 1, 1, 1, 0.56][i]!;
      mesh(knob, gold, kaftor.clone());
    });
    kaftor.dispose();
    // Perachim
    const flowers = at(menorah, origin);
    const perach = flowerGeometry();
    MENORAH.flowers.forEach((p, i) => {
      const calyx = socket(flowers, p, i - 3, [0.92]);
      if (i === 0) calyx.scale.setScalar(1.54);
      if (i === 1) calyx.scale.y = 0.4;
      if (i >= 3) calyx.scale.setScalar(0.85);
      mesh(calyx, gold, perach.clone());
      // Fit the tilted petals under the horizontal seat without moving their centres.
      if (i >= 2) {
        const reach = new THREE.Box3().setFromObject(calyx, true).max.y - calyx.position.y;
        const clearance = MENORAH.position[1] + MENORAH.height - calyx.position.y;
        if (i >= 3) calyx.scale.setScalar(Math.min(0.85, (0.85 * clearance) / reach));
        else calyx.scale.setScalar(Math.min(1, clearance / reach));
      }
    });
    perach.dispose();
  }
  // Clear olive oil (shemen zayis zach, Shemos 27:20). The gold of the bowl shows through it.
  const oil = lampOilMaterial();
  const linen = lampLinenMaterial();
  const bowl = chased(
    [
      [0, -0.022, 0.4],
      [0.07, -0.022, 0.6],
      [0.082, -0.012],
      [0.077, 0.012, 0.45],
      [0.083, 0.024, 0.8],
      [0.124, 0.046],
      [0.146, 0.086],
      [0.149, 0.107, 0.6],
      [0.158, 0.113],
      [0.158, 0.124],
      [0.148, 0.128],
      [0.137, 0.12],
      [0.133, 0.1, 0.7],
      [0.098, 0.05, 0.4],
      [0, 0.042, 0.35],
    ],
    30,
    spout,
  );
  const lampScale = MENORAH.lampScale;
  bowl.scale(lampScale, lampScale, lampScale);
  const lampSpecs: MenorahLampSpec[] = [];
  const buildLampUnit = (target: Group) => {
    mesh(target, gold, bowl.clone());
    const surface = new THREE.CircleGeometry(0.1335, 30, Math.PI / 2).rotateX(-Math.PI / 2);
    const pos = surface.getAttribute('position');
    for (let k = 1; k < pos.count; k++) {
      const angle = Math.atan2(pos.getX(k), pos.getZ(k));
      const [r] = spout(angle, 0.1335, 0.102);
      pos.setXYZ(k, r * Math.sin(angle), 0, r * Math.cos(angle));
    }
    surface.scale(lampScale, lampScale, lampScale);
    mesh(target, oil, surface, [0, 0.102 * lampScale, 0]);
    // The wick rises from the oil, lies in the spout and is charred at the flame.
    const wickPath = new THREE.CatmullRomCurve3(
      [
        [0, 0.07, 0.012],
        [0, 0.111, 0.084],
        [0, 0.143, 0.156],
        [0, 0.18, 0.181],
      ].map((q) => new THREE.Vector3(...q)),
    );
    const wick = new THREE.TubeGeometry(wickPath, 8, 0.0135, 6);
    const burnt = wick.getAttribute('position');
    const colors: number[] = [];
    for (let k = 0; k < burnt.count; k++) {
      const pale = 1 - ease(0.132, 0.163, burnt.getY(k));
      colors.push(0.03 + 0.72 * pale, 0.022 + 0.62 * pale, 0.018 + 0.44 * pale);
    }
    wick.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    wick.scale(lampScale, lampScale, lampScale);
    mesh(target, linen, wick);
  };
  // The middle lamp, the Ner HaMa'aravi, is a part of its own at its own place. When the Menorah is turned to lie east and
  // west, it turns back and its wick still looks west to the Kodesh HaKodashim (Shabbos 22b, Menachos 98b). It keeps the name
  // 'Menorah', so that an earlier era that borrows the Menorah takes it too.
  const nerMaaravi = section('Menorah', 'menorah', MENORAH.lamps[3]!);
  nerMaaravi.userData.nerMaaravi = true;
  nerMaaravi.userData.menorahLampIdx = 3;
  nerMaaravi.userData.menorahLampBakedYaw = -Math.PI / 2;
  nerMaaravi.userData.tamidInterleaveMarker = true;
  const centerLamp = at(nerMaaravi, origin);
  centerLamp.rotation.y = -Math.PI / 2;
  buildLampUnit(centerLamp);

  // Outer 6 lamps batched via instanced crowd so `setNerMaaraviWicks` can re-angle every lamp with minimal draw calls.
  const outerIndices: number[] = [];
  const outerPositions: Vec3[] = [];
  const outerPlaces: THREE.Matrix4[] = [];
  MENORAH.lamps.forEach((p, i) => {
    const dz = Math.sign(3 - i),
      dx = dz ? 0 : -1;
    if (i !== 3) {
      outerIndices.push(i);
      outerPositions.push(p);
      outerPlaces.push(place(p, Math.atan2(dx, dz)));
    }
    lampSpecs.push({
      p: [p[0] + dx * MENORAH.wickOut, p[1] + MENORAH.wickY, p[2] + dz * MENORAH.wickOut],
      seed: i + 1,
      lean: [dx * 0.12, dz * 0.12],
    });
  });
  const outerLamps = section('Menorah', 'menorah');
  outerLamps.userData.menorahOuterLamps = { indices: outerIndices, positions: outerPositions };
  outerLamps.userData.tamidInterleaveMarker = true;
  crowd(outerLamps, outerPlaces, (one) => buildLampUnit(one));
  bowl.dispose();
  // Batch all 7 flames into 2 InstancedMesh draw calls (bodies + halos). The warm fill around the Ner HaMa'aravi is a halo, not a light.
  const batchedFlames = createMenorahFlameBatch(lampSpecs, 3);
  effect(batchedFlames, lampSpecs[3]!.p, 5.6);
  effect(glowHalo({ color: 0xffa14a, size: amah(6.0), opacity: 0.52, flicker: 0.1, seed: 9 }), [MENORAH.lamps[3]![0], lampSpecs[3]!.p[1] + 0.12, MENORAH.lamps[3]![2]], 0);
}

/** The stone with three steps in front of the Menorah, and the tools that rest on it. */
function menorahSteps({ m, section }: Workshop) {
  const gold = chasedGold(m, 'heichal');
  const [bx, by, bz]: Vec3 = [-97.5, MENORAH.position[1], 7.5];
  const rel = (p: Vec3): Vec3 => [p[0] - bx, p[1] - by, p[2] - bz];
  const stairs = section('Even HaMa’alos', 'menorah', [bx, by, bz]);
  stairs.userData.evenHaMaalos = true;
  stairs.userData.basePos = stairs.position.clone();
  // Continuous bevel & shared world-coordinate UV offset across all three steps (avoids sharp edges & seam breaks).
  MENORAH.evenHamaalos.forEach((step) =>
    slab(
      stairs,
      m.avneiShish,
      {
        x: [step.x[0] - bx, step.x[1] - bx],
        y: [step.y[0] - by, step.y[1] - by],
        z: [step.z[0] - bz, step.z[1] - bz],
      },
      0.024,
    ),
  );
  const tongs = at(stairs, rel(MENORAH.tongs.position));
  for (const s of sides) {
    tube(
      tongs,
      gold,
      [
        [s * 0.058, 0.02, -0.32],
        [s * 0.04, 0.03, -0.25],
        [0, 0.04, -0.04],
        [-s * 0.036, 0.033, 0.23],
      ],
      0.011,
    );
    ring(tongs, gold, [-s * 0.036, 0.033, 0.273], 0.032, 0.008);
  }
  rod(tongs, gold, [0, 0.018, -0.04], [0, 0.064, -0.04], 0.017);
  scoop(at(stairs, rel(MENORAH.scoop.position)), gold, 0.55, 0.22);
  // Half-log fresh oil measure beside the golden kuz on the top of the second step; the Teni belongs beside the Golden Incense Altar (Tamid 3:9).
  const measure = at(stairs, rel(MENORAH.oilMeasure));
  turned(measure, gold, origin, [[0, 0], [0.09, 0], [0.11, 0.17], [0.105, 0.19], [0.08, 0.19], [0.075, 0.035], [0, 0.035]], 20);
  // The golden Kuz is set down on the second step (Tamid 3:9); it receives burnt wicks and leftover oil per Rambam Temidin 3:17.
  const kuz = at(stairs, rel(MENORAH.kuz));
  turned(
    kuz,
    gold,
    origin,
    [
      [0, 0],
      [0.11, 0],
      [0.12, 0.025],
      [0.155, 0.17],
      [0.145, 0.241],
      [0.063, 0.322],
      [0.062, 0.42],
      [0.092, 0.443],
      [0.082, 0.46],
      [0.052, 0.435],
      [0.046, 0.32],
      [0, 0.317],
    ],
    28,
    8,
  );
  tube(
    kuz,
    gold,
    [
      [0, 0.36, -0.05],
      [0, 0.38, -0.15],
      [0, 0.27, -0.203],
      [0, 0.16, -0.14],
    ],
    0.018,
  );
  tube(
    kuz,
    gold,
    [
      [0, 0.19, 0.124],
      [0, 0.232, 0.181],
      [0, 0.379, 0.24],
    ],
    0.035,
  );

  // GRIZ tight Tamid Menorah-to-Ketores handoff floor trace (Tamid 3:9, 6:1; Yoma 33a):
  // hidden by default ('tiferes_five_pause_two') so the Heichal floor remains pristine.
  {
    const handoff = section('Tamid ketores handoff', 'menorah', [MENORAH.position[0], MENORAH.position[1], MENORAH.position[2]]);
    handoff.userData.tamidMenorahInterleave = 'griz_tight_ketores_handoff';
    handoff.visible = false;
    const linkGold = finish(0xd8a842, 0.34, false, true);
    const incenseAmber = finish(0x9a4b1f, 0.44, false, true);
    // Relative vector from Menorah [-99, F, 6.5] to Golden Altar [-95, F, 0] is (+4, 0, -6.5).
    const dxAltar = MIZBEACH_HAZAHAV.position[0] - MENORAH.position[0];
    const dzAltar = MIZBEACH_HAZAHAV.position[2] - MENORAH.position[2];
    const traceCurve: Vec3[] = [
      [1.35, 0.015, -0.25],
      [2.55, 0.015, -1.65],
      [3.45, 0.015, -3.55],
      [dxAltar - 0.12, 0.015, dzAltar + 1.10],
    ];
    tube(handoff, linkGold, traceCurve, 0.026, 16);
    // 5 eastern-lamp node medallions along the Menorah approach + 2 western-lamp handoff medallions arriving at the Golden Altar.
    for (let i = 0; i < 5; i++) {
      const lz = -0.60 + i * 0.30;
      box(handoff, linkGold, [0.85, 0.012, lz], [0.14, 0.012, 0.14], 0.003);
      box(handoff, incenseAmber, [0.85, 0.016, lz], [0.06, 0.008, 0.06], 0.002);
    }
    for (let i = 0; i < 2; i++) {
      const f = i === 0 ? 0 : 1;
      const hx = dxAltar - 0.25 + f * 0.22;
      const hz = dzAltar + 1.28 - f * 0.34;
      box(handoff, incenseAmber, [hx, 0.013, hz], [0.16, 0.014, 0.16], 0.003);
      ring(handoff, linkGold, [hx, 0.018, hz], 0.11, 0.014, 'y', 5, 14);
    }
    // Directional gilded handoff chevron pointing north into the Golden Altar hearth stance.
    const chev = at(handoff, [dxAltar - 0.02, 0.015, dzAltar + 0.78]);
    for (const s of sides) {
      const wing = at(chev, [s * 0.11, 0, 0.08]);
      wing.rotation.y = -s * 0.58;
      box(wing, linkGold, [0, 0, 0], [0.055, 0.012, 0.28], 0.003);
    }
  }
}

/**
 * A fluted gold leg of the Shulchan, from the floor to `top`. It stands on a stepped plinth with a scotia and a torus, rises in
 * a shaft with six shallow flutes, and ends in a capital of two collars and a bead under the Misgeres (Shemos 25:26–27).
 */
function flutedLeg(parent: Group, mat: Mat, p: Vec3, top: number) {
  const [lo, hi] = [0.19, top - 0.18];
  const g = chased(
    [
      [0, 0],
      [0.114, 0],
      [0.118, 0.02],
      [0.102, 0.036],
      [0.098, 0.056],
      [0.076, 0.084],
      [0.094, 0.108],
      [0.09, 0.13],
      [0.064, 0.158],
      [0.064, lo],
      [0.062, mid(lo, hi)],
      [0.058, hi],
      [0.064, hi + 0.03],
      [0.082, hi + 0.06],
      [0.094, hi + 0.082],
      [0.07, hi + 0.1],
      [0.096, hi + 0.126],
      [0.108, hi + 0.15],
      [0.106, hi + 0.18],
      [0, hi + 0.18],
    ],
    24,
    (angle, r, y) => {
      // Cut the flutes into the shaft only, and ease them out at either end.
      const band = ease(lo, lo + 0.06, y) * ease(hi, hi - 0.06, y);
      return [r * (1 + 0.075 * band * Math.cos(6 * angle)), y];
    },
  );
  g.deleteAttribute('color');
  return mesh(parent, mat, g, p);
}

export function table(parent: Group, mat: Mat, item: Item, turnedLegs: boolean, drain = false, omitMisgeres = false, fluted = false) {
  const g = at(parent, item.position);
  const [w, h, d] = item.size;
  const top = drain ? h - 0.045 : h;
  if (drain) {
    // A hewn slab with bevelled arrises over a narrower bed, so that a shadow line parts it from the frieze.
    hewn(g, mat, [0, top - 0.06, 0], [w, 0.12, d], 0.027);
    hewn(g, mat, [0, top - 0.137, 0], [w - 0.06, 0.05, d - 0.06], 0.011);
    // The frieze lies back between the legs, over a fillet that stands proud of it.
    const [apron, low] = [hand + 0.05, top - 0.16 - hand - 0.05];
    for (const s of sides) {
      hewn(g, mat, [0, low + apron / 2, s * (d / 2 - 0.142)], [w - 0.4, apron, 0.07], 0.008);
      hewn(g, mat, [s * (w / 2 - 0.142), low + apron / 2, 0], [0.07, apron, d - 0.4], 0.008);
      hewn(g, mat, [0, low + 0.018, s * (d / 2 - 0.107)], [w - 0.4, 0.046, 0.07], 0.012);
      hewn(g, mat, [s * (w / 2 - 0.107), low + 0.018, 0], [0.07, 0.046, d - 0.4], 0.012);
    }
  } else box(g, mat, [0, top - 0.081, 0], [w, 0.162, d], 0.023);
  if (!omitMisgeres && !drain) frame(g, mat, top - 0.16 - hand / 2, w - 0.086, d - 0.086, hand, 0.072);
  if (drain) {
    // The rim stands back from the edge, so that the bevel of the slab shows all around.
    box(g, mat, [0, h - 0.028, -d / 2 + 0.067], [w - 0.16, 0.056, 0.07], 0.016);
    for (const s of sides) {
      box(g, mat, [s * (w / 2 - 0.07), h - 0.028, 0], [0.074, 0.056, d - 0.064], 0.016);
      box(g, mat, [s * w * 0.251, h - 0.028, d / 2 - 0.067], [w / 2 - 0.165, 0.056, 0.07], 0.016);
    }
  }
  for (const i of sides)
    for (const j of sides) {
      const foot: Vec3 = [i * (w / 2 - 0.132), 0, j * (d / 2 - 0.132)];
      if (turnedLegs && fluted) {
        flutedLeg(g, mat, foot, top - 0.16);
      } else if (turnedLegs) {
        turned(
          g,
          mat,
          foot,
          [
            [0, 0],
            [0.102, 0],
            [0.11, 0.046],
            [0.067, 0.105],
            [0.085, 0.153],
            [0.063, 0.232],
            [0.052, h - 0.54],
            [0.081, h - 0.48],
            [0.088, h - 0.42],
            [0.067, h - 0.36],
            [0.103, h - 0.31],
            [0.1, top - 0.16],
            [0, top - 0.16],
          ],
          18,
        );
      } else {
        // A square pedestal with a stepped foot and a moulded head under the slab.
        hewn(g, mat, [foot[0], (top - 0.15) / 2, foot[2]], [0.205, top - 0.15, 0.205], 0.024);
        hewn(g, mat, [foot[0], 0.045, foot[2]], [0.264, 0.09, 0.264], 0.014);
        hewn(g, mat, [foot[0], 0.112, foot[2]], [0.236, 0.056, 0.236], 0.012);
        hewn(g, mat, [foot[0], top - 0.187, foot[2]], [0.236, 0.056, 0.236], 0.012);
      }
    }
  return g;
}

// The broad browning is vertex colour. Add fine blisters and darker pits in
// a repeatable tile so that the cut edges hold up in the close pass.
export function crustMaterial() {
  const n = 128;
  const rng = seededRandom(467);
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x * tau) / n,
        v = (y * tau) / n;
      const grain = Math.sin(7 * u + 1.8 * Math.cos(5 * v)) * Math.cos(11 * v + 1.4 * Math.sin(4 * u));
      const pit = rng() < 0.03 ? rng() * 0.4 : 0;
      const toast = Math.max(0, 0.13 + 0.105 * grain + 0.1 * (rng() - 0.5));
      data.set([255 - 42 * toast - 210 * pit, 255 - 98 * toast - 205 * pit, 255 - 148 * toast - 160 * pit, 255], 4 * (x + y * n));
    }
  const crust = new THREE.DataTexture(data, n, n);
  crust.colorSpace = THREE.SRGBColorSpace;
  crust.wrapS = crust.wrapT = THREE.RepeatWrapping;
  crust.minFilter = THREE.LinearMipmapLinearFilter;
  crust.magFilter = THREE.LinearFilter;
  crust.generateMipmaps = true;
  crust.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    name: 'Baked crust',
    color: 0xfff2d6,
    roughness: 0.72,
    vertexColors: true,
    map: crust,
    bumpMap: crust,
    bumpScale: 0.0014,
  });
}

/** Soften the facets of an extruded shape that meet at less than `crease` radians. */
export function softened(g: THREE.BufferGeometry, crease: number) {
  const creased = toCreasedNormals(g, crease);
  if (creased !== g) g.dispose();
  const merged = mergeVertices(creased, 1e-5);
  if (merged !== creased) creased.dispose();
  return merged;
}

/**
 * One loaf, with the dough folded up at both ends like an open box (Menachos 94b). `seed` gives each its own
 * blisters. The crust is golden brown, deepest along the rims and below, and the inside stays pale.
 */
export function loafGeometry([width, height, depth]: Vec3, seed: number, boat = false) {
  const round = 0.018;
  const [b, top] = [depth / 2 - round, height - 2 * round];
  const [wall, floor, outer, inner] = [0.044, 0.044, 0.1, 0.07];
  const shape = new THREE.Shape();
  shape.moveTo(-b, outer).absarc(outer - b, outer, outer, Math.PI, 1.5 * Math.PI, false);
  shape.lineTo(-0.12, 0).lineTo(0.12, 0).lineTo(b - outer, 0).absarc(b - outer, outer, outer, 1.5 * Math.PI, tau, false);
  shape.lineTo(b, top - 0.08).lineTo(b, top - wall / 2).absarc(b - wall / 2, top - wall / 2, wall / 2, 0, Math.PI, false);
  shape.lineTo(b - wall, floor + inner).absarc(b - wall - inner, floor + inner, inner, tau, 1.5 * Math.PI, true);
  shape.lineTo(0.12, floor).lineTo(-0.12, floor).lineTo(wall + inner - b, floor);
  shape.absarc(wall + inner - b, floor + inner, inner, 1.5 * Math.PI, Math.PI, true).lineTo(wall - b, top - wall / 2);
  shape.absarc(wall / 2 - b, top - wall / 2, wall / 2, 0, Math.PI, false).lineTo(-b, top - 0.08).closePath();
  const loaf = new THREE.ExtrudeGeometry(shape, {
    depth: width - 2 * round,
    steps: 3,
    curveSegments: 3,
    bevelSegments: 1,
    bevelThickness: round,
    bevelSize: round,
  });
  if (boat) {
    const positions = loaf.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), y = positions.getY(i);
      const edge = Math.min(1, Math.abs(x) / b);
      positions.setY(i, y + 0.16 * edge * edge);
      positions.setZ(i, positions.getZ(i) * (1 - 0.38 * edge * edge));
    }
  }
  loaf.translate(0, round, round - width / 2).rotateY(Math.PI / 2);
  const pos = loaf.getAttribute('position');
  const uv = loaf.getAttribute('uv');
  const colors = new Float32Array(pos.count * 3);
  // Chosen in the orange lamplight of the Heichal and in the whiter light of the earlier eras, which borrow these loaves.
  const [dough, crust, gilt, toast] = [0xfce3a0, 0xe8b962, 0xdd9422, 0x864c16].map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color];
  const tint = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const blister = Math.sin(17 * x + seed) * Math.cos(21 * z + 13 * y + seed) + 0.5 * Math.cos(41 * x - 37 * z + 2 * seed);
    const within = y > floor + round && Math.abs(z) < b - wall + 0.4 * round && Math.abs(x) < width / 2 - round;
    const rim = ease(height - 0.07, height - 0.012, y);
    const heel = ease(0.09, 0.01, y) * ease(b - 0.2, b - 0.04, Math.abs(z)) + 0.6 * ease(width / 2 - 0.05, width / 2, Math.abs(x));
    tint.lerpColors(dough, crust, clamp01((within ? 0.14 : 0.92) + 0.2 * blister)).lerp(gilt, rim);
    tint.lerp(toast, clamp01((within ? 0.04 : 0.20) + 0.12 * blister + 0.36 * heel)).toArray(colors, i * 3);
    uv.setXY(i, uv.getX(i) + seed, uv.getY(i) + seed * 0.39);
    pos.setY(i, y + 0.009 * blister * Math.sin((Math.PI * y) / height));
  }
  loaf.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // The arcs of the folds are soft. The chamfer of 45 degrees on every arris stays crisp, so that the loaf has dressed edges.
  return softened(loaf, 0.7);
}

/**
 * The Misgeres, a hand-wide frame under the top of the Shulchan (Shemos 25:25; Menachos 96b). Each outer face is a recessed panel
 * with a chamfered rail above and below and a stile at either end, and a string of beads runs along its lower edge.
 */
export function misgeres(g: Group, gold: Mat, y: number, w: number, d: number, high: number, t: number) {
  frame(g, gold, y, w, d, high, t);
  const [rail, stand, inset] = [0.018, 0.016, 0.07];
  for (const s of sides) {
    for (const k of sides) {
      const [ry, rz] = [y + (k * (high - rail - 0.024)) / 2, (s * d) / 2 + stand / 2 - 0.004];
      hewn(g, gold, [0, ry, rz], [w - 2 * inset, rail, stand], 0.005);
      const [rx, sz] = [(s * w) / 2 + stand / 2 - 0.004, y + (k * (high - rail - 0.024)) / 2];
      hewn(g, gold, [rx, sz, 0], [stand, rail, d - 2 * inset], 0.005);
      hewn(g, gold, [(k * (w - 2 * inset - rail)) / 2, y, (s * d) / 2 + stand / 2 - 0.004], [rail, high - 0.024, stand], 0.005);
      hewn(g, gold, [(s * w) / 2 + stand / 2 - 0.004, y, (k * (d - 2 * inset - rail)) / 2], [stand, high - 0.024, rail], 0.005);
    }
  }
  beadedRim(g, gold, y - high / 2 + 0.006, w - 0.012, d - 0.012, 0.011, 0.056);
}

/**
 * One of the four Senifim, which stand beside the Shulchan on a round foot and fork at each course (Menachos 94b, 97a). Every
 * fork has a notched collar where its arms leave the shaft, and a small knop on each prong. `courses` are the heights of the forks.
 * `fine` is 1 for the Studio, which turns the shaft and the arms in more steps.
 */
export function forkedStand(stand: Group, gold: Mat, r: number, high: number, courses: readonly number[], fine: 0 | 1) {
  mesh(
    stand,
    gold,
    chased(
      [
        [0, 0],
        [0.085, 0, 0.4],
        [0.085, 0.022],
        [0.06, 0.045],
        [0.034, 0.09, 0.4],
        [r, 0.14],
        ...courses.flatMap(
          (y, i) =>
            [
              [r, y - 0.226, 0.5],
              [0.05, y - 0.218],
              [0.063, y - 0.21],
              [0.063, y - 0.2],
              [0.048, y - 0.194],
              [0.048, y - 0.186],
              [0.063, y - 0.18],
              [0.063, y - 0.17],
              [0.05, y - 0.162],
              [r, y - 0.154, 0.5],
              // Sculpted collar seat directly beneath the central middle reed on the lower 4 three-reed courses (Menachos 97a).
              ...(i < 4
                ? ([
                    [r, y - 0.036, 0.5],
                    [0.054, y - 0.026],
                    [0.060, y - 0.016],
                    [0.060, y - 0.004],
                    [0.050, y + 0.004],
                    [r, y + 0.012, 0.5],
                  ] as const)
                : []),
            ] as const,
        ),
        [r, high - 0.12, 0.6],
        [0.054, high - 0.108],
        [0.034, high - 0.086, 0.3],
        [0.054, high - 0.044],
        [0.034, high - 0.006],
        [0, high],
      ],
      9 + fine,
    ),
  );
  const knop = new THREE.IcosahedronGeometry(0.0135, 0);
  courses.forEach((y, i) => {
    const spread = i === 4 ? 0.14 : 0.28;
    for (const k of sides) {
      const arm = new THREE.CatmullRomCurve3(
        [
          [k * 0.03, y - 0.19, 0],
          [k * spread * 0.6, y - 0.158, 0],
          [k * spread, y - 0.07, 0],
          [k * spread, y - 0.014, 0],
        ].map((p) => new THREE.Vector3(...p)),
      );
      mesh(stand, gold, new THREE.TubeGeometry(arm, 5 + fine, 0.017, 5 + fine));
      const prongs = new THREE.CatmullRomCurve3(
        [
          [-0.052, 0.085],
          [-0.044, 0.03],
          [0, -0.014],
          [0.044, 0.03],
          [0.052, 0.085],
        ].map(([x, up]) => new THREE.Vector3(k * spread + x!, y + up!, 0)),
      );
      mesh(stand, gold, new THREE.TubeGeometry(prongs, 7 + fine, 0.0115, 4 + fine));
      for (const tip of sides) mesh(stand, gold, knop.clone(), [k * spread + tip * 0.052, y + 0.088, 0]);
    }
  });
  knop.dispose();
}

/**
 * A reed split in half, lying in the forks with its hollow upward (Menachos 97a). Both ends are chamfered. `size` is the
 * diameter, the height and the nominal length of the reed, and `spot` its place on the table: the middle of its length.
 */
export function halfReed(parent: Group, gold: Mat, size: Vec3, length: number, spot: Vec3, curve: 0 | 1) {
  const [bevel, wall] = [0.004, 0.008];
  const shape = new THREE.Shape();
  shape.absarc(0, 0, size[0] / 2, Math.PI, tau, false);
  shape.absarc(0, 0, size[0] / 2 - wall, tau, Math.PI, true);
  shape.closePath();
  const channel = new THREE.ExtrudeGeometry(shape, {
    depth: length - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: 0.0025,
    bevelOffset: -0.0025,
    bevelSegments: 1,
    curveSegments: 6 + curve,
  });
  channel.scale(1, size[1] / (size[0] / 2), 1);
  return mesh(parent, gold, softened(channel, 0.6), [spot[0], spot[1] + size[1], spot[2] - length / 2 + bevel]);
}

function* showbread({ m, section }: Workshop): Steps<void> {
  const gold = chasedGold(m, 'heichal');
  const [ox, oy, oz] = SHULCHAN.position;
  const [w, h, d] = SHULCHAN.size;
  const shulchanTopY = oy + h;
  const rel = (p: Vec3): Vec3 => [p[0] - ox, p[1] - oy, p[2] - oz];
  const shulchanMain = section('Shulchan', 'shulchan', SHULCHAN.position);
  shulchanMain.userData.shulchanFrame = true;
  const g = table(shulchanMain, gold, { ...SHULCHAN, position: origin }, true, false, true, true);
  // Sibling Misgeres frame positions (Menachos 96b; Tosafos/Rambam below vs Rashi raised rim above).
  yield;
  const misgeresBelow = section('Shulchan', 'shulchan', SHULCHAN.position);
  misgeresBelow.userData.shulchanMisgeres = 'rambam_below';
  misgeresBelow.userData.shulchanFrame = true;
  misgeresBelow.visible = true;
  misgeres(misgeresBelow, gold, h - 0.16 - hand / 2, w - 0.086, d - 0.086, hand, 0.072);
  yield;
  const misgeresAbove = section('Shulchan', 'shulchan', SHULCHAN.position);
  misgeresAbove.userData.shulchanMisgeres = 'rashi_above';
  misgeresAbove.userData.shulchanFrame = true;
  misgeresAbove.visible = false;
  // Clear inner span (w + 0.008, d + 0.008) = (2.008, 1.008) frames the 2 × 1 amah bottom loaves without clipping (Menachos 96b).
  frame(misgeresAbove, gold, h + hand / 2, w + 0.072, d + 0.072, hand, 0.032);
  frame(misgeresAbove, gold, h + hand + 0.011, w + 0.086, d + 0.086, 0.022, 0.039);
  beadedRim(misgeresAbove, gold, h + hand + 0.024, w + 0.068, d + 0.068, 0.01, 0.058);
  crown(g, gold, h - 0.086, w + 0.055, d + 0.055, 0.083);
  poles(g, gold, 0.864, h - 0.22, 0.574, 3.5, 0.043);
  // Four uprights, forked at each course (Mishnah Menachos 11:6; omitted per R' Yehudah, Menachos 96a & Tosefta Menachos 11:3).
  // They stand on the floor beside the table on a small round foot (Menachos 94b, 97a), and the forks begin above its top.
  yield;
  const stands = section('Senifim', 'shulchan', SHULCHAN.position);
  stands.userData.shulchanSenifim = true;
  stands.userData.shulchanFrame = true;
  yield;
  for (const { position, size } of SHULCHAN.senifim) {
    const top = shulchanTopY - position[1];
    forkedStand(at(stands, rel(position)), gold, size[0] / 2, size[1], SHULCHAN.courses.map((y) => top + y), 0);
  }
  // Twenty-eight hollow golden reeds split lengthwise into half-cylinders (Mishnah Menachos 11:6; Rashi Shemos 25:29; Tosefta Menachos 11:3).
  yield;
  const tubes = section('Kanim', 'shulchan', [ox, shulchanTopY, oz]);
  tubes.userData.shulchanKanim = true;
  yield;
  for (const { position, size } of SHULCHAN.kanim) {
    const [x, y, z] = position;
    const across = Math.abs(Math.abs(x - ox) - SHULCHAN.stackOffset);
    // Outer reeds (1.22) rest in the lateral forks; all 8 middle reeds (1.10 -> z = ±0.55) seat flush onto the Senif shafts.
    halfReed(tubes, gold, size, across > 0.1 ? 1.22 : 1.10, [x - ox, y - shulchanTopY, z - oz], 0);
  }
  const bread = crustMaterial();
  registerInteriorEnvMaterial(bread, 'heichal');
  bread.envMapIntensity = 0.65;
  const rng = seededRandom(183);
  yield;
  for (const shape of ['rambam_box', 'rashi_boat'] as const) {
    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      const s = sideIdx === 0 ? -1 : 1;
      const stackBaseX = ox + s * SHULCHAN.stackOffset;
      const loaves = section('Lechem HaPanim', 'shulchan', [stackBaseX, shulchanTopY, oz]);
      loaves.userData.lechemShape = shape;
      loaves.userData.shulchanLoafStack = { originX: ox, baseX: stackBaseX };
      loaves.visible = shape === 'rambam_box';
      for (const { position, size } of SHULCHAN.loaves.slice(sideIdx * 6, sideIdx * 6 + 6)) {
        mesh(
          loaves,
          bread,
          loafGeometry(size, rng() * tau, shape === 'rashi_boat'),
          [position[0] - stackBaseX, position[1] - shulchanTopY, position[2] - oz],
        );
      }
    }
  }
  // Frankincense: a heap of white tears of resin in each of the two bowls (Vayikra 24:7).
  const resin = new THREE.MeshStandardMaterial({
    name: 'Frankincense', color: 0xfff6e4,
    roughness: 0.42, flatShading: true,
  });
  // Rambam (Beis HaBechirah 3:14): directly on the Shulchan between the two stacks.
  yield;
  const bowlsBeside = section('Bazichei Levonah', 'shulchan', [ox, shulchanTopY, oz]);
  bowlsBeside.userData.bazichimPlacement = 'rambam_beside';
  bowlsBeside.visible = true;
  yield;
  for (const { position } of SHULCHAN.bazichim) {
    bazich(at(bowlsBeside, [position[0] - ox, position[1] - shulchanTopY, position[2] - oz]), gold, resin, rng);
  }
  // Rashi / Menachos 11:5: resting atop the 6th (uppermost) loaf of each stack (inner bed sits at +0.065 amah).
  const topLoaves = [SHULCHAN.loaves[5]!, SHULCHAN.loaves[11]!];
  yield;
  for (const loaf of topLoaves) {
    const bowlY = loaf.position[1] + 0.065;
    const bowlsAtop = section('Bazichei Levonah', 'shulchan', [loaf.position[0], bowlY, loaf.position[2]]);
    bowlsAtop.userData.bazichimPlacement = 'rashi_atop';
    bowlsAtop.userData.shulchanTopBowl = { originX: ox, baseX: loaf.position[0], topY: shulchanTopY, baseY: bowlY };
    bowlsAtop.visible = false;
    bazich(bowlsAtop, gold, resin, rng);
  }
}

/** A bazich of frankincense. Its broad flat base stands on the table beside the stacks (Beis HaBechirah 3:14, Temidin UMusafin 5:2). */
export function bazich(cup: Group, gold: Mat, resin: Mat, rng: () => number): void {
  mesh(
    cup,
    gold,
    chased(
      [
        [0, 0, 0.5],
        [0.086, 0, 0.7],
        [0.09, 0.008],
        [0.092, 0.016],
        [0.086, 0.026],
        [0.064, 0.034, 0.5],
        [0.06, 0.046, 0.6],
        [0.067, 0.068],
        [0.078, 0.104],
        [0.085, 0.142],
        [0.088, 0.172],
        [0.092, 0.19, 0.7],
        [0.097, 0.2],
        [0.098, 0.208],
        [0.094, 0.215],
        [0.087, 0.217],
        [0.082, 0.212],
        [0.079, 0.2],
        [0.076, 0.19, 0.5],
        [0, 0.18, 0.3],
      ],
      24,
    ),
  );
  // The tears of resin lie in a granulated mound: a hollow cone for the body and 52 small grains on it, finer towards the edge.
  const heap = (r: number) => 0.2 + 0.088 * (1 - (r / 0.08) ** 1.6);
  mesh(cup, resin, new THREE.ConeGeometry(0.076, 0.07, 10, 1, true), [0, 0.228, 0]);
  for (let i = 0; i < 52; i++) {
    const r = 0.074 * Math.sqrt(i / 52),
      a = 2.4 * i;
    const grain = 0.0125 + 0.0075 * rng() - 0.003 * (r / 0.074);
    mesh(cup, resin, new THREE.IcosahedronGeometry(grain, 0).scale(1, 1.25, 0.9), [r * Math.cos(a), heap(r) - 0.006 * rng(), r * Math.sin(a)]).rotation.set(
      rng() * 6,
      rng() * 6,
      rng() * 6,
    );
  }
}

function incense(w: Workshop) {
  buildGoldenAltar(w);
  buildIncenseHearth(w, MIZBEACH_HAZAHAV);
}

/** Golden Teni ash basket (2½ kav) set beside the Golden Incense Altar to receive its ashes (Tamid 3:6, 3:9). */
function goldenAltarTeni({ m, section }: Workshop) {
  const gold = m.pureGold;
  const teni = section('Mizbeach HaZahav', 'mizbeach_hazahav', [
    MIZBEACH_HAZAHAV.position[0] + 0.25,
    MIZBEACH_HAZAHAV.position[1],
    MIZBEACH_HAZAHAV.position[2] - 1.32,
  ]);
  teni.userData.goldenAltarTeni = true;
  turned(teni, gold, origin, [[0, 0], [0.16, 0], [0.21, 0.23], [0.2, 0.25], [0.18, 0.25], [0.14, 0.035], [0, 0.035]], 20);
  tube(teni, gold, [[-0.18, 0.2, 0], [-0.17, 0.38, 0], [0, 0.44, 0], [0.17, 0.38, 0], [0.18, 0.2, 0]], 0.015);
}

function buildGoldenAltar({ m, section }: Workshop) {
  const gold = m.pureGold;
  const a = MIZBEACH_HAZAHAV;
  const [w, h, d] = a.size;
  const g = section('Mizbeach HaZahav', 'mizbeach_hazahav', a.position);
  box(g, gold, [0, (h - 0.055) / 2, 0], [w, h - 0.055, d], 0.021);
  panels(g, gold, w, h, d);
  for (const y of [0.054, 0.134, h - 0.145]) frame(g, gold, y, w + 0.064, d + 0.064, 0.079, 0.059);
  crown(g, gold, a.zerZahav.y - a.position[1] - 0.067, w + 0.025, d + 0.025, a.zerZahav.height);
  altarRings(g, gold, 0.379, 1.61, 0.586, 2.15, 0.044);

  // R' Eliezer (Yoma 58b): stationary east-side golden liturgical stance plate + angled direction chevrons (hidden by default so Tanna Kamma leaves the Heichal floor pristine).
  const stance = section('Golden altar sprinkling stance', 'mizbeach_hazahav', a.position);
  stance.userData.goldenAltarSprinkling = 'r_eliezer_stationary';
  stance.visible = false;
  const crimsonInlay = finish(0x8e2220, 0.44, false, true);
  const stanceX = w * 0.5 + 0.56;
  box(stance, gold, [stanceX, 0.009, 0], [0.54, 0.012, 0.90], 0.004);
  frame(stance, gold, 0.015, 0.58, 0.94, 0.016, 0.036);
  box(stance, crimsonInlay, [stanceX, 0.014, 0], [0.38, 0.012, 0.74], 0.003);
  // Subtle angled bronze-gold & crimson chevrons radiating westward from the east stance toward all four horns.
  for (const s of sides) {
    const nearChev = at(stance, [stanceX - 0.34, 0.011, s * 0.24]);
    nearChev.rotation.y = s * 0.38;
    box(nearChev, gold, [0, 0, 0], [0.16, 0.010, 0.042], 0.003);
    box(nearChev, crimsonInlay, [-0.05, 0.002, 0], [0.06, 0.010, 0.024], 0.002);

    const farChev = at(stance, [stanceX - 0.40, 0.011, s * 0.44]);
    farChev.rotation.y = s * 0.22;
    box(farChev, gold, [0, 0, 0], [0.22, 0.010, 0.038], 0.003);
    box(farChev, crimsonInlay, [-0.07, 0.002, 0], [0.07, 0.010, 0.022], 0.002);
  }
}

/** The top of an incense altar. The horns may be of any size. */
export interface IncenseHearth {
  readonly horns: readonly Vec3[];
  readonly hornSize: Vec3;
  readonly coals: Vec3;
  readonly smoke: Vec3;
  /** Size of the plate with the coals, 1 for a top one amah wide. */
  readonly spread?: number;
}

/**
 * A square vertical Keren of the golden incense altar (Shemos 30:2; Rambam, Beis HaBechirah 3:17):
 * a squared cubic corner projection rising directly from the altar top with a subtle stepped crown
 * and shallow recessed top (never curved animal horns). `size` is the bounding size of the Keren.
 */
export function altarHorn(horn: Group, gold: Mat, size: Vec3, r: number) {
  const [x, y, z] = size;
  const w = Math.max(x, 0.14 * r);
  const d = Math.max(z, 0.14 * r);
  const plinthH = Math.min(0.055, y * 0.24);
  const capH = Math.min(0.042, y * 0.18);
  const bodyH = Math.max(0.04, y - plinthH - capH);
  // Square corner plinth seated directly on the altar top
  box(horn, gold, [0, plinthH * 0.5, 0], [w, plinthH, d], 0.012);
  // Vertical square Keren shaft
  box(horn, gold, [0, plinthH + bodyH * 0.5, 0], [w * 0.88, bodyH, d * 0.88], 0.012);
  // Crisp square upper cornice rim with shallow hollow top
  frame(horn, gold, plinthH + bodyH + capH * 0.5, w * 0.94, d * 0.94, capH, Math.min(w, d) * 0.24);
}

/**
 * The beaten plate of the hearth, with the Zer of the top about it. The rim is rolled over a bead and sinks in two steps to the
 * bed of the coals, which lies at -0.016 (the coals sit on it). `g` is centred on the top of the altar and one amah wide.
 */
export function hearthPlate(g: Group, gold: Mat, includeOuterFrame = true) {
  if (includeOuterFrame) frame(g, gold, -0.024, 1, 1, 0.054, 0.092);
  turned(
    g,
    gold,
    origin,
    [
      [0, -0.056],
      [0.37, -0.056],
      [0.41, 0],
      [0.404, 0.014],
      [0.39, 0.021],
      [0.376, 0.014],
      [0.366, -0.004],
      [0.356, -0.016],
      [0, -0.016],
    ],
    36,
  );
  ring(g, gold, [0, 0.016, 0], 0.397, 0.008, 'y', 5, 48);
}

/** Horns, coals, glow and the live smoke of the Ketores. */
export function buildIncenseHearth({ m, section, effect }: Workshop, a: IncenseHearth) {
  const gold = m.pureGold;
  const spread = a.spread ?? 1;
  const hearth = section('Karnos and hearth', 'mizbeach_hazahav');
  for (const p of a.horns) altarHorn(at(hearth, p), gold, a.hornSize, a.hornSize[0] / MIZBEACH_HAZAHAV.hornSize[0]);
  const coals = at(hearth, a.coals);
  coals.scale.setScalar(spread);
  hearthPlate(coals, gold);
  // The effect brings its own live coals. Keep it outside static batching.
  const incenseFX = createKetoresIncenseSystem({ spread });
  // Seat the coals on the plate, leaving the wisps at the higher smoke datum.
  incenseFX.object.getObjectByName('ketores-coals')!.position.y = amah(a.coals[1] - 0.016 * spread - a.smoke[1]);
  lighten(incenseFX, 1, [0.0015, 0.003, 0.006, 0.012]);
  tagSolids(incenseFX, 'mizbeach_hazahav');
  effect(incenseFX, a.smoke, 0);
  // The glow of the coals is a halo, not a light.
  effect(glowHalo({ color: 0xff7939, size: amah(2.6 * spread), opacity: 0.55, flicker: 0.12, seed: 4 }), [a.smoke[0], a.smoke[1] + 0.19, a.smoke[2]], 0);
}

export interface RampForm {
  readonly width: number;
  /** Turn about the centre of the altar, in radians. 0 = the ramp lies in the south. */
  readonly turn: number;
  readonly sideRamps: readonly { foot: Vec3; head: Vec3; width: number }[];
  /** Both forms carve an open through-culvert at pavement level for the Yechezkel 47 spring; `'ravuvah'` also cuts the 1×1 western Ravuvah niche at z = 24. */
  readonly opening: 'ravuvah' | 'culvert';
}

/** Built as the southern ramp, then turned. All forms share KEVESH.profile, so the rise is the same. */
export function buildRamp({ m, section }: Workshop, form: RampForm) {
  const g = section('Kevesh', 'kevesh');
  g.rotation.y = form.turn;
  const lime = altarWhitewashMaterial(m);
  const { profile, foot, head } = KEVESH;
  const { width } = form;
  // Carve an open arched through-culvert directly into the pavement edge (y = 4) so the Yechezkel 47 prophetic spring flows
  // unobstructed beneath the ramp in BOTH orientations (z = 20 for kevesh_south; local z = 24.2 -> world x = 24.2 for eastRamp).
  // Half-width 1.65 clears both the default stream and devir_origin_wide's marble kerbs (1.24 + 0.36 = 1.60) with zero clipping.
  const culvertZ = form.opening === 'ravuvah' ? 20 : 24.2;
  const culvertR = 1.65;
  const springY = 5.1;
  const cross = new THREE.Shape();
  const [firstZ, firstY] = profile[0]!;
  cross.moveTo(firstZ, firstY);
  for (let i = 1; i < profile.length; i++) {
    cross.lineTo(profile[i]![0], profile[i]![1]);
  }
  // Along the bottom edge from altarYesodHalf + rampGap (16.04) toward rampFootZ (46.37), arch over the prophetic spring.
  cross.lineTo(culvertZ - culvertR, 4);
  cross.lineTo(culvertZ - culvertR, springY);
  cross.absarc(culvertZ, springY, culvertR, Math.PI, 0, true);
  cross.lineTo(culvertZ + culvertR, 4);
  cross.closePath();
  function extrude(x: number, depth: number) {
    const geo = new THREE.ExtrudeGeometry(cross, { depth, bevelEnabled: false });
    geo.rotateY(-Math.PI / 2).translate(x, 0, 0);
    mesh(g, lime, mapped(geo, lime, origin));
  }
  if (form.opening === 'ravuvah') {
    // Extrude east-to-west with the open culvert running through the entire 16-amah width; the final 0.48-amah western course
    // also cuts the 1 × 1 amah Ravuvah niche (Middos 3:3: «אמה על אמה») at z = 24, well south of the z = 20 culvert.
    const recess = 0.48;
    extrude(width / 2, width - recess);
    const niche = new THREE.Path();
    niche.moveTo(23.5, 5.28).lineTo(24.5, 5.28).lineTo(24.5, 6.28).lineTo(23.5, 6.28).closePath();
    cross.holes.push(niche);
    extrude(-width / 2 + recess, recess);
    box(g, m.avneiShish, [-7.83, 5.29, 24], [0.54, 0.064, 1], 0.018);
  } else {
    // Single uninterrupted through-extrusion so the eastern ramp culvert is cleanly open from face to face.
    extrude(width / 2, width);
  }
  // Middos 3:3; Rambam, Beis HaBechirah 2:13-14: the Kevesh is a smooth, flush whitewashed incline with no raised side curbs.
  for (const ramp of form.sideRamps) {
    const a = vec(ramp.foot),
      b = vec(ramp.head);
    const delta = b.clone().sub(a);
    const run = -delta.z;
    const baseRel = foot[1] - a.y;
    const branch = at(g, ramp.foot);
    // Solid whitewashed masonry ramp resting flush on the Azarah floor (Zevachim 62b; Rambam Beis HaBechirah 2:14).
    // On kevesh_south, cut a matching open arched culvert through the tall east Sovev side ramp where WATER_PATH crosses z = 20.
    const incline = new THREE.Shape();
    incline.moveTo(0, 0).lineTo(run, delta.y).lineTo(run, baseRel);
    const sideArchCenter = ramp.foot[2] - culvertZ;
    if (
      form.opening === 'ravuvah'
      && ramp.foot[0] > 0
      && sideArchCenter - culvertR > 0.5
      && sideArchCenter + culvertR < run - 0.5
    ) {
      const sideArchSpring = baseRel + (springY - foot[1]);
      incline.lineTo(sideArchCenter + culvertR, baseRel);
      incline.lineTo(sideArchCenter + culvertR, sideArchSpring);
      incline.absarc(sideArchCenter, sideArchSpring, culvertR, 0, Math.PI, false);
      incline.lineTo(sideArchCenter - culvertR, baseRel);
    }
    incline.lineTo(0, baseRel).closePath();
    const geo = new THREE.ExtrudeGeometry(incline, { depth: ramp.width, bevelEnabled: false });
    // Shear across X so the entire landing, including its corners, ends
    // at the specified Z gap with no intrusion into the altar.
    geo.rotateY(Math.PI / 2).translate(-ramp.width / 2, 0, 0);
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) - (delta.x * pos.getZ(i)) / run);
    geo.computeVertexNormals();
    mesh(branch, lime, mapped(geo, lime, origin));
    // Solid masonry junction wedge filling the triangle where the angled side ramp meets the main Kevesh.
    const sideSign = Math.sign(ramp.foot[0]);
    const junction = new THREE.Shape();
    junction
      .moveTo(0, 0)
      .lineTo(-1.35, ((foot[1] + ((foot[2] - (ramp.foot[2] + 1.35)) * (head[1] - foot[1])) / KEVESH.length) - a.y))
      .lineTo(-1.35, baseRel)
      .lineTo(0, baseRel)
      .closePath();
    const jGeo = new THREE.ExtrudeGeometry(junction, { depth: ramp.width, bevelEnabled: false });
    jGeo.rotateY(Math.PI / 2).translate(-ramp.width / 2, 0, 0);
    const jPos = jGeo.getAttribute('position');
    for (let i = 0; i < jPos.count; i++) {
      // Taper cleanly back into the main Kevesh side wall at z = +1.35. The wedge shares the slope of the main ramp,
      // so its inner side stops at that wall and never lies in the same plane inside it.
      const f = Math.min(1, Math.max(0, jPos.getZ(i) / 1.35));
      const x = jPos.getX(i) - sideSign * ramp.width * 0.5 * f;
      jPos.setX(i, sideSign * Math.max(sideSign * x, width / 2 - Math.abs(ramp.foot[0])));
    }
    jGeo.computeVertexNormals();
    mesh(branch, lime, mapped(jGeo, lime, origin));
  }
}

/** Height of the ash heap, 1 at the top, at `k` of its radius. Poured ash keeps an even slope and spreads at the foot. */
export const heapProfile = (k: number) => Math.max(0, 1 - Math.min(1, k)) ** 1.35 * (1 - 0.18 * Math.exp(-k * k * 40));

export function ashHeapGeometry(radius: number, height: number, seed: number): THREE.BufferGeometry {
  const [rings, around] = [20, 48];
  const g = new THREE.PlaneGeometry(1, 1, around, rings);
  const p = g.getAttribute('position');
  const color = new Float32Array(p.count * 3);
  const [pale, dark, tone] = [new THREE.Color(0x9a928a), new THREE.Color(0x4a433d), new THREE.Color()];
  const ripple = (x: number, z: number, f: number, s: number) =>
    Math.sin(x * f + s + 1.4 * Math.sin(z * f * 0.8 + s * 2)) * Math.cos(z * f * 1.1 - s + 1.1 * Math.sin(x * f * 0.7 - s));
  for (let i = 0; i < p.count; i++) {
    const k = (p.getY(i) + 0.5) ** 0.85;
    const angle = p.getX(i) * Math.PI * 2;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const reach = radius * (1 - 0.05 * (1 + ripple(c, s, 3.1, seed)) * k);
    const [x, z] = [c * k * reach, s * k * reach];
    // Small slides and clods, and shallow gullies that run down the slope.
    const clod = 0.55 * ripple(x, z, 3.4, seed + 1) + 0.30 * ripple(x, z, 8.3, seed + 2) + 0.18 * ripple(x, z, 19, seed + 3);
    const slope = Math.min(1, 4 * k * (1 - k));
    p.setXYZ(i, x, height * heapProfile(k) * (1 + 0.05 * clod) + 0.045 * clod * slope + 0.004, z);
    const shade = 0.5 + 0.35 * ripple(x, z, 2.2, seed + 7) + 0.28 * ripple(x, z, 13, seed + 8) - 0.35 * k;
    tone.lerpColors(dark, pale, Math.min(1, Math.max(0, shade + 0.15))).toArray(color, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.computeVertexNormals();
  // The rows close in a point at the top, where one corner has only triangles without an area.
  return mendNormals(g);
}

const altarWhitewashes = new WeakMap<MaterialLibrary, THREE.MeshStandardMaterial>();
/** Dedicated outer-altar whitewash material so cadence toggles only affect the altar & Kevesh. */
function altarWhitewashMaterial(m: MaterialLibrary): THREE.MeshStandardMaterial {
  let mat = altarWhitewashes.get(m);
  if (!mat) {
    mat = m.altarWhitewash.clone();
    mat.name = 'altarWhitewash';
    mat.onBeforeCompile = m.altarWhitewash.onBeforeCompile;
    mat.customProgramCacheKey = m.altarWhitewash.customProgramCacheKey;
    mat.color.setHex(0xebe2d2);
    mat.roughness = 0.86;
    mat.userData = { ...m.altarWhitewash.userData, altarWhitewash: true };
    if (typeof m.linkClone === 'function') {
      m.linkClone('altarWhitewash', mat, { preserveColor: true, preserveRoughness: true });
    }
    altarWhitewashes.set(m, mat);
  }
  return mat;
}

const sootBeds = new WeakMap<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
/** The whitewash of the altar, linked at bright luminance (>= 0.55) with spatial vertex-color soot darkening where the fires burn. */
export function sootBed(lime: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let bed = sootBeds.get(lime);
  if (!bed) {
    bed = lime.clone();
    bed.name = 'Makom HaMa’arachah soot';
    bed.onBeforeCompile = lime.onBeforeCompile;
    bed.customProgramCacheKey = lime.customProgramCacheKey;
    bed.userData = { ...lime.userData };
    delete bed.userData.altarWhitewash;
    bed.color.copy(lime.color).multiplyScalar(0.88);
    bed.vertexColors = true;
    bed.polygonOffset = true;
    bed.polygonOffsetFactor = -1;
    bed.polygonOffsetUnits = -1;
    sootBeds.set(lime, bed);
  }
  return bed;
}

const shitinVaultStones = new WeakMap<MaterialLibrary, THREE.MeshStandardMaterial>();
/** Linked Jerusalem limestone finish for the subterranean Shitin cavity (linear luminance >= 0.55, matte roughness). */
function shitinVaultStone(m: MaterialLibrary): THREE.MeshStandardMaterial {
  let mat = shitinVaultStones.get(m);
  if (!mat) {
    mat = m.jerusalemLimestone.clone();
    mat.name = 'Shitin vault limestone';
    mat.onBeforeCompile = m.jerusalemLimestone.onBeforeCompile;
    mat.customProgramCacheKey = m.jerusalemLimestone.customProgramCacheKey;
    mat.color.setHex(0xd9ccb6);
    mat.roughness = 0.92;
    mat.userData = { ...m.jerusalemLimestone.userData };
    mat.defines = { ...m.jerusalemLimestone.defines, TB_NO_POINT_LIGHTS: '' };
    if (typeof m.linkClone === 'function') {
      m.linkClone('jerusalemLimestone', mat, { preserveColor: true, preserveRoughness: true });
    }
    shitinVaultStones.set(m, mat);
  }
  return mat;
}

/**
 * Flush Makom HaMa'arachah soot surface (Middos 3:1; Beis HaBechirah 2:8 — zero raised stone kerb).
 * Uses spatial vertex-color shading over linked bright whitewash so base material luminance stays >= 0.55
 * while fire beds and the central Tapuach show realistic charred soot softening smoothly toward the edges.
 */
export function flushSootHearthGeometry(
  width: number,
  depth: number,
  maarachos: readonly { readonly position: Vec3; readonly radius: number }[],
  tapuach: { readonly position: Vec3; readonly size: Vec3 },
  centerX: number,
  centerZ: number,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, depth, 16, 16);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  const colors = new Float32Array(pos.count * 3);
  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const sootTone = new THREE.Color();
  const darkSoot = new THREE.Color(0x4c453e);
  const paleLime = new THREE.Color(0xf2ece1);
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = centerX + lx;
    const wz = centerZ + lz;
    // Physically scaled UVs matching mapped() stone tiling (4 amos per repeat).
    uv.setXY(i, wx / 4, wz / 4);
    const edgeFadeX = Math.max(0, 1 - Math.abs(lx) / Math.max(1e-4, halfW));
    const edgeFadeZ = Math.max(0, 1 - Math.abs(lz) / Math.max(1e-4, halfD));
    const edgeMask = Math.min(1, Math.min(edgeFadeX, edgeFadeZ) * 4.5);
    let char = 0.24 * edgeMask;
    for (const fire of maarachos) {
      const dist = Math.hypot(wx - fire.position[0], wz - fire.position[2]);
      const reach = fire.radius * 2.35;
      if (dist < reach) {
        const t = 1 - dist / reach;
        char = Math.max(char, (0.28 + 0.62 * t * t) * edgeMask);
      }
    }
    const tDist = Math.hypot(wx - tapuach.position[0], wz - tapuach.position[2]);
    const tReach = tapuach.size[0] * 1.15;
    if (tDist < tReach) {
      const t = 1 - tDist / tReach;
      char = Math.max(char, (0.22 + 0.44 * t * t) * edgeMask);
    }
    const grain = 0.04 * Math.sin(wx * 0.85 + wz * 0.62) * Math.cos(wx * 0.47 - wz * 0.91);
    const k = Math.min(0.92, Math.max(0, char + grain * edgeMask));
    sootTone.lerpColors(paleLime, darkSoot, k);
    colors[i * 3] = sootTone.r;
    colors[i * 3 + 1] = sootTone.g;
    colors[i * 3 + 2] = sootTone.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  uv.needsUpdate = true;
  return geo;
}

function* exteriorAltar(w: Workshop): Steps<void> {
  const { m, section, effect } = w;
  const a = MIZBEACH_HAOLAH;
  const lime = altarWhitewashMaterial(m);
  const base = section('Yesod', 'mizbeach_haolah');
  // The south-west return contains both drains. Cut through the entire stone.
  for (const bounds of a.yesod.slice(0, -1)) slab(base, lime, bounds);
  const sw = a.yesod[a.yesod.length - 1];
  const drain = new THREE.Shape();
  drain
    .moveTo(sw.x[0], -sw.z[0])
    .lineTo(sw.x[1], -sw.z[0])
    .lineTo(sw.x[1], -sw.z[1])
    .lineTo(sw.x[0], -sw.z[1])
    .closePath();
  // Two openings like thin nostrils drain the blood into the channel below (Middos 3:2). Each lies in a
  // shallow funnel, and both in one plate of blue marble, which is level with the stone but for a low rim.
  const dark = finish(0x261f1c);
  const marble = m.avneiKachal;
  const [plateX, plateZ] = [a.shitin[0][0], mid(a.shitin[0][2], a.shitin[1][2])];
  const plate = new THREE.Shape();
  // Sized inside the exact 5/6-amah (5-tefach) SW Yesod ledge (z ∈ [15⅙, 16]), keeping >= 0.05 amah stone rim on both sides.
  plate.moveTo(-0.30, -0.36).lineTo(0.30, -0.36).lineTo(0.30, 0.36).lineTo(-0.30, 0.36).closePath();
  yield;
  for (const [x, y, z] of a.shitin) {
    const hole = new THREE.Path();
    hole.absarc(x, -z, 0.14, 0, tau, false);
    drain.holes.push(hole);
    const opening = new THREE.Path();
    opening.absarc(x - plateX, plateZ - z, 0.155, 0, tau, false);
    plate.holes.push(opening);
    rod(base, dark, [x, y - 0.075, z], [x, y - 0.062, z], 0.115, 0.115, 24);
    turned(
      base,
      marble,
      [x, y, z],
      [
        [0.168, 0.03],
        [0.165, 0.052],
        [0.155, 0.06],
        [0.142, 0.05],
        [0.118, 0.008],
        [0.104, -0.064],
      ],
      24,
    );
  }
  const cover = new THREE.ExtrudeGeometry(plate, { depth: 0.032, bevelEnabled: false, curveSegments: 12 });
  cover.rotateX(-Math.PI / 2);
  const plateAt: Vec3 = [plateX, a.shitin[0][1], plateZ];
  mesh(base, marble, mapped(cover, marble, plateAt), plateAt);
  // On the floor below that corner lies a marble tablet of one amah by one amah. By its ring they lift it
  // to go down and clean the shis (Middos 3:3).
  const tablet: Vec3 = [sw.x[0] - 0.62, sw.y[0], plateZ];
  box(base, marble, [tablet[0], tablet[1] + 0.02, tablet[2]], [1, 0.06, 1], 0.016);
  ring(base, dark, [tablet[0], tablet[1] + 0.07, tablet[2]], 0.15, 0.023);
  box(base, dark, [tablet[0] - 0.15, tablet[1] + 0.065, tablet[2]], [0.07, 0.07, 0.11], 0.014);
  // Deep subterranean Shitin libation cavity directly beneath the SW altar corner & marble ring-slab (Middos 3:3, Sukkah 49a).
  // Built in local altar coordinates (Azarah floor y = 4.0) so Bayis Sheni's exhibit shift seats it right beneath its Yesod too.
  {
    const vault = section('Shitin Vault', 'shitin_vault');
    const stone = shitinVaultStone(m);
    const wineSheen = finish(0x3a1119, 0.16);
    const [vx0, vx1, vz0, vz1] = [-18.2, -13.2, 13.2, 18.0];
    const [vyFloor, vySpring, vyCrown] = [-1.8, 1.6, 3.5];
    const vcX = mid(vx0, vx1);
    const vcZ = mid(vz0, vz1);
    const halfX = (vx1 - vx0) / 2;
    const rise = vyCrown - vySpring;
    const shell = new THREE.Shape();
    shell.moveTo(-(halfX + 0.45), 0);
    shell.lineTo(-(halfX + 0.45), rise + 0.45);
    shell.lineTo(halfX + 0.45, rise + 0.45);
    shell.lineTo(halfX + 0.45, 0);
    shell.lineTo(halfX, 0);
    for (let i = 0; i <= 14; i++) {
      const ang = (i / 14) * Math.PI;
      shell.lineTo(Math.cos(ang) * halfX, Math.sin(ang) * rise);
    }
    shell.closePath();
    const vaultGeo = new THREE.ExtrudeGeometry(shell, { depth: vz1 - vz0, bevelEnabled: false, curveSegments: 14 });
    vaultGeo.translate(vcX, vySpring, vz0);
    mesh(vault, stone, mapped(vaultGeo, stone, origin));
    // Floor slab, recessed base basin & perimeter masonry walls (FrontSide, zero dynamic PointLights).
    box(vault, stone, [vcX, vyFloor - 0.25, vcZ], [vx1 - vx0 + 0.9, 0.5, vz1 - vz0 + 0.9]);
    box(vault, stone, [vx0 - 0.225, mid(vyFloor, vySpring), vcZ], [0.45, vySpring - vyFloor, vz1 - vz0 + 0.9]);
    box(vault, stone, [vx1 + 0.225, mid(vyFloor, vySpring), vcZ], [0.45, vySpring - vyFloor, vz1 - vz0 + 0.9]);
    box(vault, stone, [vcX, mid(vyFloor, vyCrown), vz0 - 0.225], [vx1 - vx0 + 0.9, vyCrown - vyFloor, 0.45]);
    box(vault, stone, [vcX, mid(vyFloor, vyCrown), vz1 + 0.225], [vx1 - vx0 + 0.9, vyCrown - vyFloor, 0.45]);
    // Subtle glistening libation-wine moisture sheen pooled at the base of the stone cavity.
    const pool = new THREE.PlaneGeometry(vx1 - vx0 - 0.5, vz1 - vz0 - 0.5).rotateX(-Math.PI / 2);
    mesh(vault, wineSheen, mapped(pool, wineSheen, origin), [vcX, vyFloor + 0.04, vcZ]);
    // Twin vertical libation drain shafts dropping from the SW Yesod nostrils straight into the vault ceiling.
    for (const [sx, sy, sz] of a.shitin) {
      rod(vault, dark, [sx, vySpring + rise - 0.15, sz], [sx, sy - 0.06, sz], 0.125, 0.125, 12);
    }
    // 1×1 amah vertical access shaft descending beneath the marble ring-slab with recessed stone foothold niches.
    const [tx, ty, tz] = tablet;
    const shaftBot = vySpring + rise * 0.45;
    for (const s of [-1, 1]) {
      box(vault, stone, [tx + s * 0.52, mid(shaftBot, ty - 0.04), tz], [0.16, ty - 0.04 - shaftBot, 1.2]);
      box(vault, stone, [tx, mid(shaftBot, ty - 0.04), tz + s * 0.52], [1.2, ty - 0.04 - shaftBot, 0.16]);
    }
    for (let i = 0; i < 4; i++) {
      const fy = shaftBot + 0.35 + i * 0.42;
      box(vault, marble, [tx - 0.36, fy, tz], [0.14, 0.08, 0.38]);
    }
    // Short southern carved outflow stub pointing toward the Azarah Amah tributary.
    rod(vault, dark, [-16.1, vyFloor + 0.42, vz1 - 0.1], [-16.1, vyFloor + 0.28, vz1 + 1.4], 0.26, 0.26, 10);
  }
  const block = new THREE.ExtrudeGeometry(drain, { depth: sw.y[1] - sw.y[0], bevelEnabled: false });
  block.rotateX(-Math.PI / 2).translate(0, sw.y[0], 0);
  mesh(base, lime, mapped(block, lime, origin));
  yield;
  const tiers = section('Sovev and Makom HaMa’arachah', 'mizbeach_haolah');
  slab(tiers, lime, a.sovev, 0.029);
  slab(tiers, lime, a.top, 0.023);
  frame(
    tiers,
    m.chutHaSikra,
    a.chutHasikra.y,
    a.widths[1] + 0.022,
    a.widths[1] + 0.022,
    a.chutHasikra.height,
    0.018,
  );
  // Makom HaMa'arachah (BHB 2:7–8, Middos 3:1): the 24⅔ × 24⅔ fire zone, inside the 1-amah walk of the Kohanim and the horns.
  // Flush whitewashed stone deck with spatial soot shading (no unsourced raised stone kerb).
  const { x: [fx0, fx1], z: [fz0, fz1] } = a.makomHamaarachah;
  const sootSlab = at(tiers, origin);
  const sootMat = sootBed(lime);
  if (typeof m.linkClone === 'function') m.linkClone('altarWhitewash', sootMat, { preserveColor: true, onSync: (c, s) => { c.color.copy(s.color).multiplyScalar(0.88); } });
  const sootGeo = flushSootHearthGeometry(fx1 - fx0, fz1 - fz0, a.maarachos, a.tapuach, mid(fx0, fx1), mid(fz0, fz1));
  mesh(sootSlab, sootMat, sootGeo, [mid(fx0, fx1), a.topY + 0.002, mid(fz0, fz1)]);
  sootSlab.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = false; });
  yield;
  for (const { position, size } of a.karnos) {
    const horn = at(tiers, position);
    frame(horn, lime, size[1] / 2, size[0], size[2], size[1], 0.204);
    box(horn, lime, [0, 0.19, 0], [0.61, 0.38, 0.61]);
  }
  // Sibling corner horn-top sections toggled by setAltarHorns (Rambam BHB 2:8 hollow open-topped boxes vs. Rashi Zevachim 54b solid stone caps with a small central bore hole).
  const cavityDark = finish(0x28211c, 0.96);
  yield;
  const hornsHollow = section('Altar horns hollow', 'mizbeach_haolah');
  hornsHollow.userData.altarHorns = 'rambam_hollow';
  hornsHollow.visible = true;
  yield;
  for (const { position, size } of a.karnos) {
    const horn = at(hornsHollow, position);
    // Dark shadowed hollow cavity floor & inner lining inside each 1×1-amah open-topped rimmed horn box.
    box(horn, cavityDark, [0, 0.39, 0], [0.576, 0.02, 0.576]);
    frame(horn, cavityDark, mid(0.40, size[1] - 0.025), 0.584, 0.584, size[1] - 0.425, 0.018);
    frame(horn, lime, size[1] - 0.014, 0.64, 0.64, 0.028, 0.028);
  }
  yield;
  const hornsSolid = section('Altar horns solid', 'mizbeach_haolah');
  hornsSolid.userData.altarHorns = 'rashi_solid';
  hornsSolid.visible = false;
  yield;
  for (const { position, size } of a.karnos) {
    const horn = at(hornsSolid, position);
    // Solid flush whitewashed infill filling the horn cavity up to the top rim, pierced by a narrow central bore hole.
    const boreR = 0.09;
    const plugShape = new THREE.Shape();
    plugShape.moveTo(-0.305, -0.305).lineTo(0.305, -0.305).lineTo(0.305, 0.305).lineTo(-0.305, 0.305).closePath();
    const plugHole = new THREE.Path();
    plugHole.absarc(0, 0, boreR, 0, tau, false);
    plugShape.holes.push(plugHole);
    const plugGeo = new THREE.ExtrudeGeometry(plugShape, { depth: size[1] - 0.38, bevelEnabled: false, curveSegments: 16 });
    plugGeo.rotateX(-Math.PI / 2).translate(0, 0.38, 0);
    mesh(horn, lime, mapped(plugGeo, lime, position));
    // Flush full-width whitewashed top cap veneer concealing the rim seam while keeping the central drilled bore hole crisp.
    const capShape = new THREE.Shape();
    const hw = size[0] * 0.494;
    const hd = size[2] * 0.494;
    capShape.moveTo(-hw, -hd).lineTo(hw, -hd).lineTo(hw, hd).lineTo(-hw, hd).closePath();
    const capHole = new THREE.Path();
    capHole.absarc(0, 0, boreR, 0, tau, false);
    capShape.holes.push(capHole);
    const capGeo = new THREE.ExtrudeGeometry(capShape, { depth: 0.022, bevelEnabled: false, curveSegments: 16 });
    capGeo.rotateX(-Math.PI / 2).translate(0, size[1] - 0.02, 0);
    mesh(horn, lime, mapped(capGeo, lime, position));
    // Shadowed central bore shaft recessed below the flush cap.
    rod(horn, cavityDark, [0, 0.385, 0], [0, size[1] - 0.032, 0], boreR - 0.004, boreR - 0.004, 16);
  }
  // Twin funnel-like libation bowls (Sefalim) seated on the SW horn rim draining toward the Shitin (Sukkah 4:9):
  // wider wine mouth on the west (0.22 amah diameter), narrower water mouth on the east (0.18 amah diameter).
  const swHorn = a.karnos.find(({ position }) => position[0] < 0 && position[2] > 0);
  if (swHorn) {
    const sefalim = section('Nisuch Sefalim', 'mizbeach_haolah');
    sefalim.userData.nisuchSefalim = true;
    const sefalimMat = new THREE.MeshStandardMaterial({
      name: 'altar-nisuch-sefalim',
      color: 0xd8dce2,
      metalness: 0.88,
      roughness: 0.24,
      side: THREE.FrontSide,
    });
    sefalimMat.defines = { ...sefalimMat.defines, TB_NO_POINT_LIGHTS: '' };
    sefalimMat.userData.nisuchSefalim = true;
    const rimY = swHorn.position[1] + swHorn.size[1];
    const rimZ = swHorn.position[2] + swHorn.size[2] / 2 - 0.102;
    const buildSefel = (xOffset: number, outerR: number, spoutR: number) => {
      const innerR = outerR - 0.016;
      const profile: Profile = [
        [0, 0],
        [outerR * 0.42, 0],
        [outerR * 0.36, 0.045],
        [outerR * 0.64, 0.11],
        [outerR * 0.96, 0.20],
        [outerR, 0.235],
        [innerR, 0.235],
        [innerR * 0.72, 0.16],
        [spoutR, 0.055],
        [0, 0.045],
      ];
      turned(sefalim, sefalimMat, [swHorn.position[0] + xOffset, rimY, rimZ], profile, 20);
    };
    buildSefel(-0.22, 0.11, 0.026);
    buildSefel(0.22, 0.09, 0.014);
  }
  // Kodshei Kodashim altar-top slaughtering boundary overlays (Zevachim 6:1): hidden by default (Tanna Kamma: floor north of altar only).
  {
    const kodsheiCrimson = finish(0xa61c1c, 0.52, false, true);
    const kodsheiGold = finish(0xdcb24c, 0.34, false, true);
    const zoneHalf = 12.92;
    const zoneSpan = zoneHalf * 2;
    const trimY = a.topY + 0.025;

    // R' Yose (Zevachim 6:1): whole square altar top valid for Kodshei Kodashim slaughtering.
    const wholeTop = section('Altar top kodshei whole', 'mizbeach_haolah');
    wholeTop.userData.kodsheiAltarTop = 'whole_altar_top';
    wholeTop.visible = false;
    frame(wholeTop, kodsheiCrimson, trimY, zoneSpan, zoneSpan, 0.028, 0.22);
    // The gold fillets run along both edges of the crimson band and not over it.
    frame(wholeTop, kodsheiGold, trimY + 0.004, zoneSpan + 0.105, zoneSpan + 0.105, 0.022, 0.045);
    frame(wholeTop, kodsheiGold, trimY + 0.004, zoneSpan - 0.455, zoneSpan - 0.455, 0.022, 0.045);

    // R' Yose b'R' Yehudah (Zevachim 6:1): strictly the northern half (z <= 0) of the altar top with a central E-W dividing line.
    const northHalf = section('Altar top kodshei north', 'mizbeach_haolah');
    northHalf.userData.kodsheiAltarTop = 'north_half_altar_top';
    northHalf.visible = false;
    // One crimson band round z ∈ [-zoneHalf, 0], with the central E-W dividing line on z = 0, between two gold fillets.
    // The bars of each band meet end to side, so that none crosses another.
    const band = (mat: Mat, y: number, out: number, h: number, t: number): void => {
      const [x, z0, z1] = [zoneHalf + out, -zoneHalf - out, out];
      for (const z of [z0, z1]) box(northHalf, mat, [0, y, z], [2 * x + t, h, t]);
      for (const s of sides) box(northHalf, mat, [s * x, y, mid(z0, z1)], [t, h, z1 - z0 - t]);
    };
    band(kodsheiCrimson, trimY, 0, 0.028, 0.22);
    for (const s of sides) band(kodsheiGold, trimY + 0.004, s * 0.14, 0.022, 0.045);
  }
  // The heap of ash in the middle (Tamid 2:2), with crumbs of charcoal that rolled down it.
  // Crumbs and flakes share the vertex-colored heap material so Tapuach batches into 1 draw call (3 -> 1).
  yield;
  const mound = section('Tapuach', 'mizbeach_haolah', a.tapuach.position);
  const heap = new THREE.MeshStandardMaterial({ name: 'Tapuach ash', roughness: 0.97, vertexColors: true });
  heap.defines = { ...heap.defines, TB_NO_POINT_LIGHTS: '' };
  const heapMesh = mesh(mound, heap, ashHeapGeometry(a.tapuach.size[0] / 2, a.tapuach.size[1], 340));
  heapMesh.castShadow = false;
  const rng = seededRandom(340);
  const [crumbCol, flakeCol] = [new THREE.Color(0x211b18), new THREE.Color(0x8b837b)];
  for (let i = 0; i < 190; i++) {
    const r = (a.tapuach.size[0] / 2) * (0.25 + 0.80 * Math.sqrt(rng()));
    const angle = i * 2.4 + rng();
    const y = a.tapuach.size[1] * heapProfile(r / (a.tapuach.size[0] * 0.475)) - 0.02;
    const size = 0.018 + 0.062 * rng() * rng();
    const g = new THREE.IcosahedronGeometry(size, 0).scale(1, 0.55 + 0.3 * rng(), 0.6 + 0.4 * rng());
    const c = i % 3 ? crumbCol : flakeCol;
    const n = g.getAttribute('position').count;
    const colors = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) {
      colors[k * 3] = c.r;
      colors[k * 3 + 1] = c.g;
      colors[k * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const crumb = mesh(mound, heap, g, [r * Math.cos(angle), y + size * 0.2, r * Math.sin(angle)]);
    crumb.rotation.set(rng() * 6, rng() * 6, 0);
    crumb.castShadow = false;
  }
  // 4 altar pyres (Yoma 45a): 0 = Great Ma'arachah, 1 = Ketores Ma'arachah, 2 = 3rd Kiyum HaEish pyre (R' Yose, default 0..2),
  // 3 = 4th pyre for unconsumed limbs & fats (R' Meir, NE quadrant clear of Tapuach, kerbs & Kohanim).
  const maarachahSpecs: readonly { readonly position: Vec3; readonly radius: number }[] = [
    ...a.maarachos,
    { position: [5.5, a.topY, -8.5] as Vec3, radius: 1.5 },
  ];
  const hearths: { mesh: THREE.Mesh; fire: AnimatedEffect; index: number }[] = [];
  const soots: { mesh: THREE.Mesh; index: number }[] = [];
  maarachahSpecs.forEach(({ position, radius }, i) => {
    const fire = createAltarFireSystem(amah(radius), { smoke: i === 0, logs: true, lean: true, secondary: i > 0, light: false, seed: 81 + i });
    fire.object.name = `altar-maarachah-${i}`;
    fire.object.userData.altarMaarachahIndex = i;
    const pillar = fire.object.getObjectByName('altar-smoke-pillar');
    if (pillar) pillar.position.y = amah(a.smoke.origin[1] - position[1]);
    effect(fire, position, amah(radius * 6));
    // A halo in place of the light of the fire: wider than the fire itself, and brighter after dark.
    const haloFx = glowHalo({ color: 0xff6a00, size: amah(radius * 4.4), lift: amah(radius * 0.9), opacity: 0.38, flicker: 0.16, seed: 81 + i });
    haloFx.object.userData.altarMaarachahIndex = i;
    effect(haloFx, position, 0);
    // Keep logs/soot references for material sharing & static batching before lighten() wraps meshes in LODs.
    fire.object.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      if (part.name === 'logs' && !part.material.transparent) hearths.push({ mesh: part, fire, index: i });
      else if (part.name === 'soot') soots.push({ mesh: part, index: i });
    });
    if (i === 0) {
      // Only the main hearth casts shadows (-4.2k shadow tris with lean: true).
      lighten(fire, amah(radius), [0.015, 0.06], ['logs']);
    }
    tagSolids(fire, 'mizbeach_haolah');
    // Default 'r_yose_three': pyres 0..2 visible, 4th R' Meir pyre hidden until enabled via setAltarMaarachos.
    const initiallyVisible = i < 3;
    fire.object.visible = initiallyVisible;
    haloFx.object.visible = initiallyVisible;
  });
  // Share hearth material from fire 0 across pyres 1..3 while keeping each pyre independently toggleable (zero extra shadow casters).
  if (hearths.length >= 1) {
    const primaryMat = hearths[0]!.mesh.material;
    if (primaryMat instanceof THREE.MeshStandardMaterial) {
      primaryMat.userData.altarFirewoodOwned = true;
      hookFirewoodSpeciesMaterial(primaryMat);
      applyFirewoodToneToMaterial(primaryMat, 'tanna_kamma_olive_vine');
    }
    for (let i = 1; i < hearths.length; i++) {
      const { mesh: h } = hearths[i]!;
      if (h.material !== primaryMat) {
        (h.material as THREE.Material).dispose();
        h.material = primaryMat;
      }
      h.castShadow = false;
      h.receiveShadow = true;
    }
  }
  // Batch always-visible pyres 0..1 soot decals into 1 premultiplied ShaderMaterial call and share that material with pyres 2..3 (zero extra ShaderMaterials).
  const fixedSoots = soots.filter((s) => s.index < 2).map((s) => s.mesh);
  const toggleSoots = soots.filter((s) => s.index >= 2).map((s) => s.mesh);
  if (fixedSoots.length >= 2) {
    const firstMat = fixedSoots[0]!.material as THREE.ShaderMaterial;
    const uSoot = firstMat.uniforms?.uSoot;
    const batchRoot = hearths[0]?.fire.object.parent;
    if (uSoot && batchRoot) {
      batchRoot.updateWorldMatrix(true, true);
      const invRoot = new THREE.Matrix4().copy(batchRoot.matrixWorld).invert();
      const tmp = new THREE.Matrix4();
      const geos: THREE.BufferGeometry[] = [];
      for (const s of fixedSoots) {
        s.updateWorldMatrix(true, false);
        tmp.multiplyMatrices(invRoot, s.matrixWorld);
        const g = ensureIndexedGeometry(s.geometry.clone());
        for (const key of Object.keys(g.attributes)) {
          if (key !== 'position' && key !== 'normal' && key !== 'uv') g.deleteAttribute(key);
        }
        g.applyMatrix4(tmp);
        geos.push(g);
        s.removeFromParent();
        s.geometry.dispose();
        (s.material as THREE.Material).dispose();
      }
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (merged) {
        merged.computeBoundingSphere();
        const sootMat = new THREE.ShaderMaterial({
          name: 'altar-soot-batch',
          transparent: true,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendEquation: THREE.AddEquation,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -4,
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: /* glsl */ `
            varying vec2 vUv;
            uniform sampler2D uSoot;
            void main() {
              vec4 s = texture2D(uSoot, vUv);
              gl_FragColor = vec4(s.rgb * s.a, s.a);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
          uniforms: { uSoot: { value: uSoot.value } },
        });
        const combined = new THREE.Mesh(merged, sootMat);
        combined.name = 'altar-soot-batch';
        combined.renderOrder = 1;
        combined.raycast = () => undefined;
        batchRoot.add(combined);
        for (const ts of toggleSoots) {
          (ts.material as THREE.Material).dispose();
          ts.material = sootMat;
          ts.renderOrder = 1;
          ts.raycast = () => undefined;
        }
      }
    }
  }
  w.named('kevesh_south', () =>
    buildRamp(w, { width: KEVESH.width, turn: 0, sideRamps: KEVESH.sideRamps, opening: 'ravuvah' }),
  );
}

/**
 * One of the twelve spouts, with the outlet at the spigot datum. A stepped rosette seats it on the wall of the basin, and a
 * fluted neck runs through the boss of the stopcock to a bevelled drip lip. The work is plain turned bronze, without figures.
 */
export function kiyorSpout(tap: Group, bronze: Mat): void {
  fitting(tap, bronze, [0, 0.124, 0], 'z', [
    [0.205, -0.76], [0.205, -0.468], [0.188, -0.446], [0.188, -0.446],
    [0.142, -0.44], [0.142, -0.44], [0.142, -0.418], [0.124, -0.4], [0.124, -0.4], [0.092, -0.394], [0.07, -0.365],
  ], 24, (angle, r, z) => [r * (1 - 0.1 * ease(0.15, 0.185, r) * (1 - Math.cos(8 * angle)) / 1.5), z]);
  const neck = new THREE.CatmullRomCurve3(([[0, 0.124, -0.49], [0, 0.122, -0.184], [0, 0.099, -0.034], origin] as Vec3[]).map(vec));
  // Eight flutes, which fade out at the rosette and at the lip.
  mesh(tap, bronze, tapered(neck, 12, 24, (f, turn) =>
    (0.076 - 0.012 * f) * (1 - 0.13 * ease(0.12, 0.3, f) * ease(1, 0.82, f) * (1 - Math.cos(8 * tau * turn)) / 1.5)));
  fitting(tap, bronze, origin, 'y', [
    [0.046, 0.014], [0.056, -0.006], [0.072, -0.006], [0.072, -0.006], [0.086, 0.01], [0.086, 0.01], [0.086, 0.026], [0.058, 0.046],
  ], 16);
  fitting(tap, bronze, [0, 0.122, -0.206], 'z', [
    [0.062, -0.052], [0.084, -0.046], [0.084, -0.046], [0.1, -0.022], [0.1, 0.022], [0.084, 0.046], [0.084, 0.046], [0.062, 0.052],
  ], 16);
  fitting(tap, bronze, [0, 0, -0.206], 'y', [[0.05, 0.19], [0.05, 0.236], [0.05, 0.236], [0.03, 0.248], [0.03, 0.312], [0, 0.32]], 10);
  fitting(tap, bronze, [0, 0.291, -0.206], 'x', [
    [0, -0.126], [0.032, -0.116], [0.032, -0.094], [0.021, -0.084], [0.021, 0.084], [0.032, 0.094], [0.032, 0.116], [0, 0.126],
  ], 8);
}

/**
 * Build the Kiyor pedestal (Kano) in one of the two documented readings in Tosafos, Zevachim 22a (s.v. קל וחומר מכנו;
 * cited by Malbim on Shemos 30:18): (1) an open-topped hollow bronze box stand, or (2) a hollow overturned pot with its
 * bottom opened to seat the basin, with no unsourced runoff catch-lip or water ring. Exact profiles/dimensions are illustrative.
 */
export function kiyorPedestal(parent: Group, bronze: Mat, mode: KiyorPedestalOption | string): void {
  if (normalizeKiyorPedestal(mode) === 'overturned_pot_tosafos') {
    // Second reading in Tosafos, Zevachim 22a: hollow overturned pot with opened base seating the Kiyor bowl (y = 0..1.0).
    turned(
      parent,
      bronze,
      origin,
      [
        [1.24, 0],
        [1.38, 0],
        [1.41, 0.05],
        [1.40, 0.14],
        [1.44, 0.34],
        [1.41, 0.56],
        [1.31, 0.74],
        [1.17, 0.89],
        [1.08, 0.97],
        [1.06, 1.0],
        [0.88, 1.0],
        [0.92, 0.90],
        [1.08, 0.76],
        [1.24, 0.54],
        [1.28, 0.32],
        [1.24, 0.08],
        [1.24, 0],
      ],
      48,
    );
    return;
  }
  // Default 'open_box_tosafos': first reading in Tosafos, Zevachim 22a — open-topped hollow bronze box stand (y = 0..1.0).
  box(parent, bronze, [0, 0.04, 0], [2.44, 0.08, 2.44], 0.015);
  for (const s of sides) {
    box(parent, bronze, [0, 0.54, s * 1.06], [2.28, 0.92, 0.16], 0.014);
    box(parent, bronze, [s * 1.06, 0.54, 0], [0.16, 0.92, 1.96], 0.014);
  }
}

function* basin({ m, section, animate }: Workshop): Steps<void> {
  const bronze = m.corinthianBronze;
  const pool = createPropheticWaterMaterial({
    mapping: 'world',
    scale: [3.2, 3.2],
    flow: [0.04, 0.06],
    clarity: 0.78,
    doubleSide: false,
    noPointLights: true,
    floorColor: '#262217',
  });
  const streams = createPropheticWaterMaterial({
    scale: [13, 2],
    flow: [0.87, 0],
    ripple: 0.23,
    foam: 0.22,
    clarity: 0.58,
    doubleSide: false,
    noPointLights: true,
    floorColor: '#262217',
  });
  animate(pool);
  animate(streams);

  // Two sibling Kiyor pedestal (Kano) silhouettes per Tosafos, Zevachim 22a (strictly FrontSide, zero extra shaders/lights).
  const stand = section('Kano', 'kiyor', KIYOR.kano.position);
  stand.userData.kiyorPedestal = 'open_box_tosafos';
  stand.visible = true;
  kiyorPedestal(stand, bronze, 'open_box_tosafos');

  yield;
  const standPot = section('Kano overturned pot', 'kiyor', KIYOR.kano.position);
  standPot.userData.kiyorPedestal = 'overturned_pot_tosafos';
  standPot.visible = false;
  kiyorPedestal(standPot, bronze, 'overturned_pot_tosafos');

  yield;
  const bowl = section('Kiyor', 'kiyor', KIYOR.position);
  turned(
    bowl,
    bronze,
    origin,
    [
      [0, 0],
      [1.01, 0],
      [1.21, 0.08],
      [1.42, 0.28],
      [1.61, 0.57],
      [1.76, 0.94],
      [1.82, 1.23],
      [1.855, 1.58],
      [1.92, 1.82],
      [1.997, 1.91],
      [1.98, 1.97],
      [1.912, 2],
      [1.86, 1.96],
      [1.81, 1.79],
      [1.72, 1.29],
      [1.64, 1],
      [1.48, 0.64],
      [1.22, 0.29],
      [0.96, 0.15],
      [0, 0.15],
    ],
    64,
  );
  mesh(bowl, pool, new THREE.CircleGeometry(1.813, 48).rotateX(-Math.PI / 2), [0, 1.756, 0]);
  yield;
  const taps = section('Dadim', 'kiyor');
  taps.userData.kiyorSpigots = 'ben_katin_12';
  const facing = (p: Vec3) => Math.atan2(p[0] - KIYOR.position[0], p[2] - KIYOR.position[2]);
  crowd(taps, KIYOR.spigots.map((p) => place(p, facing(p))), (tap) => {
    kiyorSpout(tap, bronze);
  });
  yield;
  for (const p of KIYOR.spigots) {
    const tap = at(taps, p);
    tap.rotation.y = facing(p);
    const drop = p[1] - KIYOR.kano.position[1] - 0.015;
    tube(tap, streams, [origin, [0, -0.24, 0.023], [0, -0.68, 0.043], [0, -drop, 0.062]], 0.042);
    for (const r of [0.077, 0.145]) ring(tap, pool, [0, -drop + 0.005, 0.062], r, 0.012);
  }
  yield;
  const taps2 = section('Dadim (2 spigots)', 'kiyor');
  taps2.userData.kiyorSpigots = 'original_2';
  taps2.visible = false;
  const twoSpigots = [KIYOR.spigots[0]!, KIYOR.spigots[Math.floor(KIYOR.spigots.length / 2)]!];
  crowd(taps2, twoSpigots.map((p) => place(p, facing(p))), (tap) => {
    kiyorSpout(tap, bronze);
  });
  yield;
  for (const p of twoSpigots) {
    const tap = at(taps2, p);
    tap.rotation.y = facing(p);
    const drop = p[1] - KIYOR.kano.position[1] - 0.015;
    tube(tap, streams, [origin, [0, -0.24, 0.023], [0, -0.68, 0.043], [0, -drop, 0.062]], 0.042);
    for (const r of [0.077, 0.145]) ring(tap, pool, [0, -drop + 0.005, 0.062], r, 0.012);
  }
  yield;
  const wheel = section('Muchni', 'kiyor', KIYOR.muchni.position);
  wheel.userData.kiyorMuchni = 'rashi_winch_wheel';
  wheel.visible = true;
  const r = KIYOR.muchni.size[1] / 2;
  const timber = m.lebanonCedar;
  const ropeMat = finish(0x9a825e, 0.92);
  // Spoked bronze crank wheel & handle on the east side of the windlass axle (Rashi Yoma 37a).
  ring(wheel, bronze, [0, r, 0], r - 0.085, 0.085, 'x');
  ring(wheel, bronze, [0, r, 0], r - 0.24, 0.039, 'x');
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    rod(wheel, bronze, [0, r, 0], [0, r + (r - 0.1) * Math.cos(a), (r - 0.1) * Math.sin(a)], 0.051, 0.037);
  }
  rod(wheel, bronze, [-1.85, r, 0], [0.235, r, 0], 0.13, 0.13, 24);
  // Crank handle projecting from the east wheel rim.
  rod(wheel, bronze, [0.06, r + 0.68, 0], [0.38, r + 0.68, 0], 0.052, 0.048, 12);
  // Wooden timber A-frame windlass trestles, sole-plates, cross-beams & bronze axle bearings.
  yield;
  for (const x of [-1.75, -0.36]) {
    box(wheel, timber, [x, 0.08, 0], [0.22, 0.16, 1.56], 0.02);
    for (const s of sides) {
      rod(wheel, timber, [x, 0.12, s * 0.62], [x, r + 0.08, s * 0.12], 0.105, 0.095, 8);
    }
    box(wheel, timber, [x, r * 0.48, 0], [0.16, 0.14, 0.88], 0.015);
    box(wheel, bronze, [x, r + 0.02, 0], [0.24, 0.26, 0.32], 0.02);
  }
  box(wheel, timber, [-1.055, r + 0.22, 0], [1.66, 0.14, 0.18], 0.018);
  const well = at(wheel, [-1.055, 0, 0]);
  turned(
    well,
    m.avneiShish,
    origin,
    // The curb is bedded 0.02 amah in the pavement, below the sole-plates of the trestles.
    [
      [0.58, -0.02],
      [0.76, -0.02],
      [0.76, 0.58],
      [0.806, 0.633],
      [0.806, 0.754],
      [0.573, 0.754],
      [0.573, -0.02],
    ],
    36,
  );
  mesh(well, pool, new THREE.CircleGeometry(0.575, 24).rotateX(-Math.PI / 2), [0, 0.074, 0]);
  // Timber & bronze winding drum with coiled lowering rope descending into the cistern.
  rod(well, timber, [-0.26, r, 0], [0.26, r, 0], 0.234, 0.234, 24);
  yield;
  for (const s of sides) {
    ring(well, bronze, [s * 0.24, r, 0], 0.272, 0.042, 'x');
    for (let k = -2; k <= 2; k++) {
      ring(well, ropeMat, [k * 0.068, r, 0], 0.248, 0.024, 'x', 6, 20);
    }
    rod(well, ropeMat, [s * 0.11, r, s * 0.244], [s * 0.11, 0.14, s * 0.244], 0.026, 0.026, 10);
  }

  // Sibling Rambam Muchni (Beis HaBechirah 3:18): adjacent stone-and-bronze chulin holding reservoir with stepped coping, bronze lid & horizontal feed pipe to the Kiyor.
  yield;
  const tank = section('Muchni holding tank', 'kiyor', KIYOR.muchni.position);
  tank.userData.kiyorMuchni = 'rambam_holding_tank';
  tank.visible = false;
  const tankAt = at(tank, [-1.15, 0, 0]);
  const stone = m.jerusalemLimestone;
  const marble = m.avneiShish;
  // Stepped masonry foundation plinth.
  box(tankAt, marble, [0, 0.12, 0], [2.24, 0.24, 2.24], 0.024);
  box(tankAt, stone, [0, 0.34, 0], [2.02, 0.2, 2.02], 0.02);
  // Cylindrical stone chulin reservoir body with stepped marble coping rim.
  turned(
    tankAt,
    stone,
    origin,
    [
      [0, 0.44],
      [0.92, 0.44],
      [0.92, 2.28],
      [0.86, 2.34],
      [0, 2.34],
    ],
    36,
  );
  turned(
    tankAt,
    marble,
    origin,
    [
      [0.82, 2.24],
      [0.99, 2.24],
      [1.04, 2.34],
      [1.04, 2.52],
      [0.96, 2.58],
      [0.78, 2.58],
      [0.78, 2.24],
    ],
    36,
  );
  // Three cast bronze structural reinforcement bands encircling the stone reservoir.
  yield;
  for (const y of [0.88, 1.48, 2.04]) {
    ring(tankAt, bronze, [0, y, 0], 0.936, 0.036, 'y', 8, 36);
  }
  // Stepped domed bronze inspection lid with central lifting ring.
  turned(
    tankAt,
    bronze,
    origin,
    [
      [0, 2.56],
      [0.86, 2.56],
      [0.86, 2.63],
      [0.74, 2.69],
      [0.42, 2.78],
      [0.14, 2.82],
      [0, 2.84],
    ],
    32,
  );
  ring(tankAt, bronze, [0, 2.91, 0], 0.095, 0.022, 'z', 8, 20);
  // Horizontal bronze feed pipe connecting the chulin reservoir directly into the west flank of the Kiyor basin.
  const pipeY = 2.05;
  rod(tank, bronze, [-0.26, pipeY, 0], [1.22, pipeY, 0], 0.092, 0.092, 20);
  yield;
  for (const fx of [-0.20, 0.28, 0.92]) {
    ring(tank, bronze, [fx, pipeY, 0], 0.118, 0.032, 'x', 8, 20);
  }
  // Bronze shutoff valve stem & T-handle on the feed line plus dressed stone support pier outside the Kiyor gutter.
  rod(tank, bronze, [0.28, pipeY, 0], [0.28, pipeY + 0.34, 0], 0.036, 0.032, 12);
  rod(tank, bronze, [0.28, pipeY + 0.34, -0.18], [0.28, pipeY + 0.34, 0.18], 0.028, 0.028, 10);
  box(tank, marble, [-0.04, 1.0, 0], [0.32, 2.0, 0.38], 0.02);
  box(tank, bronze, [-0.04, pipeY - 0.06, 0], [0.26, 0.14, 0.28], 0.015);
}

function wroughtIron(m: MaterialLibrary) {
  return m.createLinkedVariant('silverVessel', {
    name: 'Wrought iron', color: 0x8f949a, roughness: 0.42, metalness: 0.62, noPointLights: true,
  });
}

// Ezra borrows the Third Temple grids. Only the later Second Temple gets the penalty of Sukkah 5:8.
function ringGrids({ m, section }: Workshop, iron: Mat, lockBilgah: boolean) {
  const bronze = m.corinthianBronze;
  const marble = m.avneiShish;
  const BILGAH_RING_INDEX = 14; // Fifteenth priestly watch (I Divrei HaYamim 24:14).
  const { size } = BEIS_HAMITBACHAYIM.rings[0]!;
  const [r, wire] = [Math.min(0.46, (size[0] - size[1]) / 2), size[1] / 2];
  // Rashi and Bartenura on Sukkah 56a / 5:8, Tiferes Yisrael on Tamid 4:1.
  const arch = (socket: Group, open: boolean) => {
    const path: Vec3[] = [];
    for (let i = 0; i <= 12; i++) {
      const theta = (i * Math.PI) / 12;
      // Only a movable ring clears the catch at the free end.
      const lift = !open ? 0 : i === 12 ? 0.045 : i === 11 ? 0.02 : 0;
      path.push([-r * Math.cos(theta), 0.04 + wire + r * Math.sin(theta) + lift, 0]);
    }
    tube(socket, bronze, path, wire, 24);
  };
  const buildRingSocket = (socket: Group) => {
    arch(socket, true);
    // Floor pivot plate & twin lugs + horizontal hinge pin at the anchored (-r) end
    hewn(socket, bronze, [-r, 0.018, 0], [0.24, 0.036, 0.30], 0.008);
    for (const s of sides) hewn(socket, bronze, [-r, 0.068, s * 0.085], [0.16, 0.11, 0.06], 0.014);
    rod(socket, iron, [-r, 0.078, -0.135], [-r, 0.078, 0.135], 0.026, 0.026, 8);
    // Recessed floor catch-plate & open keeper notch at the latchable (+r) end
    hewn(socket, bronze, [r, 0.016, 0], [0.22, 0.032, 0.26], 0.008);
    for (const s of sides) hewn(socket, bronze, [r, 0.044, s * 0.095], [0.14, 0.042, 0.048], 0.008);
  };
  const buildBilgahLockedRing = (socket: Group) => {
    // The clamps illustrate "taba’atah kevuah". The ring itself is the same bronze arch.
    arch(socket, false);
    // Bolt the crest to the floor strap, and fasten each end in a riveted collar.
    const crest = 0.04 + r + 2 * wire;
    hewn(socket, iron, [0, 0.022, 0], [r * 2.15, 0.044, 0.24], 0.008);
    hewn(socket, iron, [0, crest, 0], [0.22, 0.06, 0.34], 0.01);
    for (const s of sides) {
      rod(socket, iron, [0, 0.02, s * 0.13], [0, crest, s * 0.13], 0.028, 0.028, 8);
      hewn(socket, iron, [s * r, 0.06, 0], [0.30, 0.12, 0.34], 0.012);
      for (const side of sides) relief(socket, iron, [s * r, 0.12, side * 0.114], [0.032, 0.018, 0.032], 'y');
    }
  };
  const populateRingGrid = (sec: Group, positions: readonly Vec3[]) => {
    const activePositions = lockBilgah ? positions.filter((_, i) => i !== BILGAH_RING_INDEX) : positions;
    crowd(sec, activePositions.map((position) => place(position)), buildRingSocket);
    if (lockBilgah) buildBilgahLockedRing(at(sec, positions[BILGAH_RING_INDEX]!));
    // The socket of each ring: a dressed collar of marble that stands a little proud of the paving, with the ring sunk within it.
    for (const position of positions) {
      const collar = turned(sec, marble, position, [[0.83, 0], [0.83, 0.026], [0.8, 0.048], [0.7, 0.048], [0.665, 0.02], [0.665, 0]], 24);
      collar.geometry = mapped(collar.geometry, marble, position);
    }
  };
  // Default 6×4 grid (Middos 3:5: 6 columns E-W × 4 rows N-S) and sibling 4×6 grid (4 columns E-W × 6 rows N-S).
  const rings = section('Taba’os', 'beis_hamitbachayim');
  rings.userData.mitbachayimGrid = 'six_by_four';
  rings.visible = true;
  populateRingGrid(rings, BEIS_HAMITBACHAYIM.rings.map(({ position }) => position));
  const rings4x6 = section('Taba’os (4×6)', 'beis_hamitbachayim');
  rings4x6.userData.mitbachayimGrid = 'four_by_six';
  rings4x6.visible = false;
  const positions4x6: Vec3[] = Array.from({ length: 24 }, (_, i): Vec3 => [
    -9 + 6 * (i % 4),
    4,
    -18.5 - 2.4 * Math.floor(i / 4),
  ]);
  populateRingGrid(rings4x6, positions4x6);
  return [rings, rings4x6];
}

/** Detached templates for exhibit(). The Herodian era alone owns their geometry and linked iron. */
export function buildHerodianRingGrids(m: MaterialLibrary) {
  const { workshop, finish } = createWorkshop(m, 'Herodian Taba’os');
  const iron = wroughtIron(m);
  const parts = ringGrids(workshop, iron.material, true);
  const { group } = finish();
  return {
    parts,
    dispose() {
      group.traverse((part) => {
        if (part instanceof THREE.InstancedMesh) part.dispose();
        if (part instanceof THREE.Mesh) part.geometry.dispose();
      });
      iron.dispose();
    },
  };
}

function* serviceAreas(workshop: Workshop): Steps<() => void> {
  const { m, section } = workshop;
  const bronze = m.corinthianBronze;
  const marble = m.avneiShish;
  const variant = wroughtIron(m);
  const iron = variant.material;
  ringGrids(workshop, iron, false);
  yield;

  /** A hook that comes out of a plate towards +Z, bends down and ends in a point. `size` is its length in amos. */
  function hook(parent: Group, mat: Mat, p: Vec3, size: number, angle = 0) {
    const fitting = at(parent, p);
    fitting.rotation.y = angle;
    fitting.scale.setScalar(size);
    const bend = new THREE.CatmullRomCurve3(
      [
        [0, 0, -0.28],
        [0, 0.03, 0.39],
        [0, -0.62, 0.52],
        [0, -0.95, 0.86],
        [0, -0.72, 1.16],
        [0, -0.38, 1.2],
      ].map((q) => new THREE.Vector3(...q)),
    );
    // Forged: thick at the root, drawn out along the curve, and hammered to a point.
    mesh(fitting, mat, tapered(bend, 14, 6, (f) => (0.135 - 0.04 * f) * Math.min(1, 4.5 * (1 - f)) ** 0.8));
    relief(fitting, mat, [0, 0.02, -0.02], [0.24, 0.24, 0.16], 'z');
  }
  /** Twin-pronged forked Shefatayim hook projecting 1 tefach along +Z (Yechezkel 40:43; Rashi & Radak ad loc.). */
  function forkedHook(parent: Group, mat: Mat, p: Vec3, size: number, angle = 0) {
    const fitting = at(parent, p);
    fitting.rotation.y = angle;
    fitting.scale.setScalar(size);
    const shank = new THREE.CatmullRomCurve3(
      [
        [0, 0, -0.26],
        [0, 0.02, 0.16],
        [0, -0.06, 0.38],
      ].map((q) => new THREE.Vector3(...q)),
    );
    mesh(fitting, mat, tapered(shank, 8, 6, (f) => 0.135 - 0.02 * f));
    oval(fitting, mat, [0, -0.05, 0.36], [0.15, 0.13, 0.12]);
    for (const side of sides) {
      const prong = new THREE.CatmullRomCurve3(
        [
          [0, -0.05, 0.34],
          [side * 0.28, -0.28, 0.50],
          [side * 0.46, -0.82, 0.78],
          [side * 0.50, -0.70, 1.10],
          [side * 0.50, -0.34, 1.18],
        ].map((q) => new THREE.Vector3(...q)),
      );
      mesh(fitting, mat, tapered(prong, 12, 6, (f) => (0.105 - 0.025 * f) * Math.min(1, 4.5 * (1 - f)) ** 0.8));
    }
    relief(fitting, mat, [0, 0.02, -0.02], [0.28, 0.24, 0.16], 'z');
  }
  const posts = section('Nanasim and Ankalios', 'beis_hamitbachayim');
  crowd(posts, BEIS_HAMITBACHAYIM.nanasim.map(({ position }) => place(position)), (pier) => {
    const [post] = BEIS_HAMITBACHAYIM.nanasim;
    const [x, h, z] = post!.size;
    // Low pillars of stone with squares of cedar on them, and three rows of iron hooks in each (Middos 3:5).
    hewn(pier, marble, [0, (h - 0.39) / 2, 0], [x, h - 0.39, z], 0.05);
    // A stepped plinth with chamfered arrises.
    hewn(pier, marble, [0, 0.12, 0], [x + 0.16, 0.24, z + 0.16], 0.03);
    hewn(pier, marble, [0, 0.285, 0], [x + 0.09, 0.11, z + 0.09], 0.024);
    // A moulded cap: an astragal and an abacus that carries the cedar, with the highest bar of hooks clear between them.
    hewn(pier, marble, [0, h - 0.605, 0], [x + 0.06, 0.05, z + 0.06], 0.011);
    hewn(pier, marble, [0, h - 0.405, 0], [x + 0.15, 0.05, z + 0.15], 0.011);
    box(pier, m.lebanonCedar, [0, h - 0.2, 0], [x + 0.24, 0.4, z + 0.24], 0.038);
    for (const y of [h - 0.33, h - 0.07]) {
      for (const s of sides) {
        box(pier, iron, [0, y, s * (z / 2 + 0.128)], [x + 0.28, 0.045, 0.024]);
        box(pier, iron, [s * (x / 2 + 0.128), y, 0], [0.024, 0.045, z + 0.28]);
      }
    }
    for (const p of post!.hooks) {
      const [dx, dy, dz] = vec(p).sub(vec(post!.position)).toArray();
      // A forged bar, held by a rivet at either side of the middle hook.
      hewn(pier, iron, [dx, dy, dz - 0.02], [0.62, 0.14, 0.06], 0.013);
      for (const side of [-0.1, 0.1]) relief(pier, iron, [dx + side, dy, dz + 0.008], [0.026, 0.026, 0.018], 'z');
      for (const side of [-0.2, 0, 0.2]) hook(pier, iron, [dx + side, dy, dz + 0.02], 0.27);
    }
  });
  // Marble tables between the posts, for the flaying (Middos 3:5) and the rinsing (Shekalim 6:4).
  // A raised rim, open at one place, drains each.
  yield;
  const washing = section('Rinsing tables', 'beis_hamitbachayim');
  crowd(washing, BEIS_HAMITBACHAYIM.tables.map(({ position }) => place(position)), (one) =>
    table(one, marble, { ...BEIS_HAMITBACHAYIM.tables[0]!, position: origin }, false, true),
  );
  yield;
  const gate = section('North inner gate service', 'north_inner_gate_porch');
  for (const item of NORTH_GATE_SERVICE.tables) table(gate, m.jerusalemLimestone, item, false, true);
  for (const p of NORTH_GATE_SERVICE.hooks) {
    const s = Math.sign(p[0]);
    box(gate, bronze, [p[0] + s * 0.047, p[1], p[2]], [0.105, 0.25, 0.28], 0.023);
    forkedHook(gate, bronze, p, NORTH_GATE_SERVICE.hookLength, (-s * Math.PI) / 2);
  }
  yield;
  const porch = section('Ulam bread tables', 'ulam_tables');
  for (const item of ULAM_TABLES) table(porch, item.material === 'gold' ? m.pureGold : marble, item, true);

  // The main workshop lives as long as the library. An earlier bundle teardown must unlink just once.
  const silver = m.silverVessel;
  const dispose = () => {
    if (!silver.hasEventListener('dispose', dispose)) return;
    silver.removeEventListener('dispose', dispose);
    variant.dispose();
  };
  silver.addEventListener('dispose', dispose);
  return dispose;
}

function* serviceVessels({ m, section }: Workshop): Steps<void> {
  const silver = m.silverVessel,
    gold = m.pureGold;
  const tables = section('Kevesh offering tables', 'kevesh');
  yield;
  const silverTables = section('Kevesh offering tables', 'silver_kevesh_table');
  // One of marble for the limbs and one of silver for the vessels of the service (Shekalim 6:4).
  yield;
  for (const item of KEVESH.tables) {
    const precious = item.material === 'silver';
    const g = table(precious ? silverTables : tables, precious ? silver : m.avneiShish, item, true);
    if (precious) {
      // Refined chased silver edge collar & foot ferrules completing the 13 Temple tables (Shekalim 6:4).
      const [sw, sh, sd] = item.size;
      frame(g, silver, sh - 0.081, sw + 0.026, sd + 0.026, 0.048, 0.026);
      for (const i of sides)
        for (const j of sides)
          turned(
            g,
            silver,
            [i * (sw / 2 - 0.132), 0, j * (sd / 2 - 0.132)],
            [
              [0.118, 0],
              [0.122, 0.028],
              [0.11, 0.052],
              [0.09, 0.074],
              [0.068, 0.096],
            ],
            14,
          );
      continue;
    }
    // Bronze binds the edge of the marble and shoes its feet.
    const [w, h, d] = item.size;
    frame(g, m.corinthianBronze, h - 0.081, w + 0.028, d + 0.028, 0.05, 0.03);
    for (const i of sides)
      for (const j of sides)
        turned(
          g,
          m.corinthianBronze,
          [i * (w / 2 - 0.132), 0, j * (d / 2 - 0.132)],
          [
            [0.122, 0],
            [0.126, 0.03],
            [0.116, 0.056],
            [0.094, 0.078],
            [0.07, 0.1],
          ],
          14,
        );
  }
  // `fine` is for the vessels in service, which stand near and are seen; the 44 on the shelves are drawn many times at once.
  function mizrak(g: Group, mat: Mat, p: Vec3, scale: number, fine = false) {
    const cup = at(g, p);
    cup.scale.setScalar(scale);
    turned(
      cup,
      mat,
      origin,
      fine
        ? [
            [0, 0],
            [0.036, 0.03],
            [0.066, 0.052],
            [0.16, 0.123],
            [0.293, 0.229],
            [0.348, 0.31],
            [0.359, 0.34],
            [0.37, 0.358],
            [0.392, 0.372],
            [0.398, 0.386],
            [0.388, 0.4],
            [0.368, 0.402],
            [0.351, 0.395],
            [0.338, 0.33],
            [0.276, 0.248],
            [0.141, 0.14],
            [0, 0.041],
          ]
        : [
            [0, 0],
            [0.066, 0.052],
            [0.16, 0.123],
            [0.293, 0.229],
            [0.359, 0.325],
            [0.366, 0.36],
            [0.378, 0.368],
            [0.378, 0.394],
            [0.351, 0.4],
            [0.338, 0.33],
            [0.276, 0.248],
            [0.141, 0.14],
            [0, 0.041],
          ],
      20,
    );
    if (fine) {
      // A beaded band where the bowl turns out into its flared rim, and a thin ring under the lip.
      ring(cup, mat, [0, 0.318, 0], 0.352, 0.01, 'y', 5, 28);
      ring(cup, mat, [0, 0.376, 0], 0.391, 0.007, 'y', 5, 28);
    }
  }
  // Five of the 93 service vessels rest on the silver table.
  yield;
  const inService = section('Vessels in service', 'service_vessels_93');
  for (const item of INSTRUMENTS.mizrakim) mizrak(inService, silver, item.position, 1, true);
  const [x, y, z] = KEVESH.tables[1].position;
  const top = y + KEVESH.tables[1].size[1];
  mizrak(inService, gold, [x, top, z], 0.52, true);
  for (const s of sides) scoop(at(inService, [x + s * 0.92, top, z]), gold, 0.816, 0.133);

  // Five in service, 88 stored. This display along the southern frontage
  // of the northern chamber is a staging choice, outside the central aisle.
  const chamber = KOHANIM_CHAMBERS[0];
  yield;
  const shelf = section('Lishkas HaKeilim', 'service_vessels_93', [mid(...chamber.x), chamber.y[0], chamber.z[1] + 0.5]);
  for (const a of [-8.8, 0, 8.8]) box(shelf, m.lebanonCedar, [a, 2, 0], [0.127, 4, 0.836], 0.02);
  for (let level = 0; level < 4; level++) {
    const h = 0.47 + 0.963 * level;
    box(shelf, m.lebanonCedar, [0, h - 0.062, 0], [17.85, 0.124, 0.942], 0.017);
    box(shelf, m.corinthianBronze, [0, h - 0.057, 0.475], [17.85, 0.034, 0.017]);
  }
  // Each kind is drawn once for all its places. Every third vessel is of gold, which here is a tint over the silver.
  const [pale, golden] = [new THREE.Color(1, 1, 1), new THREE.Color(1.05, 0.66, 0.2)];
  const stored = (levels: readonly (readonly [level: number, size: number])[], build: (one: Group) => void) => {
    const spots = levels.flatMap(([level, size]) => Array.from({ length: 22 }, (_, col) => ({ level, size, col })));
    crowd(
      shelf,
      spots.map(({ level, size, col }) => place([(col - 10.5) * 0.784, 0.47 + 0.963 * level, 0], 0, size)),
      build,
      spots.map(({ level, col }) => ((col + level) % 3 === 0 ? golden : pale)),
    );
  };
  stored([[0, 0.92], [2, 0.81]], (one) => {
    mizrak(one, silver, origin, 1);
    // Separate shelf support for the pointed vessel.
    turned(one, silver, origin, [[0.194, 0], [0.216, 0], [0.211, 0.022], [0.142, 0.102], [0.124, 0.102], [0.194, 0]], 12);
  });
  stored([[1, 1]], (one) => scoop(one, silver, 0.782, 0.361, 0));
  stored([[3, 1]], (one) =>
    turned(
      one,
      silver,
      origin,
      [
        [0, 0],
        [0.209, 0],
        [0.219, 0.051],
        [0.092, 0.135],
        [0.078, 0.25],
        [0.212, 0.334],
        [0.267, 0.536],
        [0.241, 0.543],
        [0.197, 0.352],
        [0, 0.31],
      ],
      18,
      6,
    ),
  );

  // Sacred Measures (Menachos 9:1–3): dressed marble measuring table south of the silver Kevesh table,
  // carrying the 2 bronze dry measures (Issaron & half-Issaron) plus toggleable liquid measure shittos.
  const measuresPos: Vec3 = [-18, 4, 32];
  yield;
  const measureBase = section('Sacred measures', 'sacred_measures', measuresPos);
  const bronze = m.corinthianBronze;
  const marble = m.avneiShish;
  const flourMat = finish(0xfbf3e2, 0.96, false, true);
  table(measureBase, marble, { position: origin, size: [2.2, 1.5, 1.05], material: 'marmora', source: 'Menachos 9:1–3' }, true);
  const mTop = 1.5;
  const measureCup = (parent: Group, mat: Mat, p: Vec3, r: number, h: number, wall: number) => {
    const R = r + wall;
    turned(
      parent,
      mat,
      p,
      [
        [0, 0],
        [R * 0.95, 0],
        [R + wall * 0.6, 0.02],
        [R, 0.04],
        [R, h - 0.03],
        [R + wall * 0.5, h],
        [r, h],
        [r, 0.035],
        [0, 0.035],
      ],
      24,
    );
    ring(parent, gold, [p[0], p[1] + h - 0.015, p[2]], R + wall * 0.35, 0.009, 'y', 6, 24);
  };
  // Always-visible 2 dry measures (Issaron & half-Issaron filled level with fine flour) on the east half.
  for (const [dx, dz, r, h] of [
    [0.52, -0.06, 0.185, 0.38],
    [0.86, 0.1, 0.145, 0.30],
  ] as const) {
    measureCup(measureBase, bronze, [dx, mTop, dz], r, h, 0.014);
    turned(measureBase, flourMat, [dx, mTop, dz], [[0, 0.04], [r - 0.004, 0.04], [r - 0.004, h - 0.018], [0, h - 0.012]], 20);
  }

  // Default Shittah ('seven_separate'): 7 distinct unmarked silver liquid vessels (Hin, 1/2, 1/3, 1/4 Hin, Log, 1/2 Log, Revi'is).
  yield;
  const sevenLiquid = section('Sacred measures (seven separate)', 'sacred_measures', measuresPos);
  sevenLiquid.userData.sacredLiquidMeasures = 'seven_separate';
  sevenLiquid.visible = true;
  for (const [dx, dz, r, h] of [
    [-0.02, -0.1, 0.16, 0.48],  // Whole Hin (12 log)
    [-0.36, -0.16, 0.126, 0.38], // 1/2 Hin
    [-0.62, -0.16, 0.11, 0.33],  // 1/3 Hin
    [-0.86, -0.16, 0.10, 0.30],  // 1/4 Hin
    [-0.34, 0.2, 0.072, 0.22],   // Log
    [-0.54, 0.2, 0.058, 0.18],   // 1/2 Log
    [-0.72, 0.2, 0.046, 0.15],   // Revi'is
  ] as const) {
    measureCup(sevenLiquid, silver, [dx, mTop, dz], r, h, 0.011);
  }

  // Sibling Shittah ('single_graduated_hin'): R' Elazar bar Tzadok's single taller bronze/gold Hin with 3 crisp raised interior & rim graduation rings (bull 1/2, ram 1/3, lamb 1/4).
  yield;
  const gradHin = section('Sacred measures (graduated Hin)', 'sacred_measures', measuresPos);
  gradHin.userData.sacredLiquidMeasures = 'single_graduated_hin';
  gradHin.visible = false;
  const gR = 0.185;
  const gH = 0.64;
  measureCup(gradHin, bronze, [-0.28, mTop, 0], gR, gH, 0.016);
  yield;
  for (const s of sides) {
    tube(
      gradHin,
      gold,
      [
        [-0.28 + s * (gR + 0.014), mTop + gH * 0.78, 0],
        [-0.28 + s * (gR + 0.088), mTop + gH * 0.66, 0],
        [-0.28 + s * (gR + 0.078), mTop + gH * 0.38, 0],
        [-0.28 + s * (gR + 0.014), mTop + gH * 0.30, 0],
      ],
      0.013,
      14,
    );
  }
  // 3 crisp raised interior + exterior graduation rings (lamb = 1/4, ram = 1/3, bull = 1/2 Hin).
  yield;
  for (const frac of [0.25, 1 / 3, 0.5]) {
    const gy = mTop + 0.04 + (gH - 0.06) * frac;
    ring(gradHin, gold, [-0.28, gy, 0], gR - 0.008, 0.012, 'y', 6, 28);
    ring(gradHin, gold, [-0.28, gy, 0], gR + 0.020, 0.011, 'y', 6, 28);
  }

  // Kalpi & Goralos (Yoma 3:9, 39a): East of Azarah, north of the Mizbeach on a low cedar stand.
  // The wooden Kalpi urn stays cedar/walnut; only the two lottery tablets use dedicated `goralosLotMat`.
  yield;
  const kalpi = section('Kalpi and Goralos', 'kalpi_goralos', [24, 4, -15]);
  const darkWood = finish(0x634128, 0.76, false, true);
  box(kalpi, m.lebanonCedar, [0, 0.45, 0], [1.15, 0.9, 0.82], 0.025);
  box(kalpi, darkWood, [0, 0.92, 0], [1.24, 0.06, 0.9], 0.016);
  const kalpiBaseY = 0.95;
  const kalpiUrn = at(kalpi, [0, kalpiBaseY, 0]);
  kalpiUrn.scale.set(1, 1, 0.72);
  turned(
    kalpiUrn,
    m.lebanonCedar,
    origin,
    [
      [0, 0],
      [0.24, 0],
      [0.26, 0.05],
      [0.36, 0.24],
      [0.37, 0.46],
      [0.28, 0.64],
      [0.30, 0.72],
      [0.24, 0.72],
      [0.24, 0.60],
      [0.31, 0.44],
      [0.29, 0.14],
      [0, 0.14],
    ],
    28,
  );
  ring(kalpiUrn, darkWood, [0, 0.36, 0], 0.374, 0.014, 'y', 6, 28);
  ring(kalpiUrn, darkWood, [0, 0.70, 0], 0.296, 0.016, 'y', 6, 28);
  const goralosMat = new THREE.MeshStandardMaterial({
    name: 'goralos-lots',
    color: 0xd9c28e,
    metalness: 0.04,
    roughness: 0.72,
    side: THREE.FrontSide,
  });
  goralosMat.defines = { ...goralosMat.defines, TB_NO_POINT_LIGHTS: '' };
  goralosMat.userData.goralosLotMat = true;
  yield;
  for (const s of sides) {
    const lotMesh = box(kalpi, goralosMat, [s * 0.125, kalpiBaseY + 0.68, 0.02], [0.19, 0.14, 0.026], 0.005);
    lotMesh.rotation.set(-0.24, s * 0.14, s * 0.06);
    lotMesh.userData.goralosLotMat = true;
  }
}

function* music({ m, section }: Workshop): Steps<void> {
  const gold = m.pureGold,
    cedar = m.lebanonCedar;
  // The Levi’im and the Kohanim hold the harps, lyres and silver trumpets. See kohanim.ts.
  // 1) Default Magrefah ('hundred_sound_organ'): ten pipes with ten tones each (Shmuel, Arachin 10b–11a).
  const rake = section('Magrefah', 'magrefah', INSTRUMENTS.magrefah.position);
  rake.userData.magrefahForm = 'hundred_sound_organ';
  rake.visible = true;
  const bronze = m.corinthianBronze;
  box(rake, bronze, [0, 0.099, 0.195], [2, 0.198, 0.557], 0.039);
  rod(rake, cedar, [0, 0.081, 0.151], [0, 0.081, -0.5], 0.061);
  for (let i = 0; i < 10; i++) {
    const height = 0.387 + 0.023 * i;
    const p: Vec3 = [(i - 4.5) * 0.194, 0, 0.16];
    turned(
      rake,
      bronze,
      p,
      [
        [0.07, 0.188],
        [0.07, height - 0.04],
        [0.087, height],
        [0.069, height],
        [0.057, height - 0.04],
        [0.057, 0.19],
      ],
      20,
    );
  }

  // 2) Sibling Magrefah ('thousand_sound_pipes'): a thousand tones (the Baraisa in Arachin 11a). The hundred pipes are reconstructed.
  yield;
  const grandOrgan = section('Magrefah (1000-sound pipes)', 'magrefah', INSTRUMENTS.magrefah.position);
  grandOrgan.userData.magrefahForm = 'thousand_sound_pipes';
  grandOrgan.visible = false;
  box(grandOrgan, bronze, [0, 0.14, 0.22], [2.46, 0.28, 0.96], 0.036);
  frame(grandOrgan, gold, 0.265, 2.5, 1.0, 0.028, 0.028);
  rod(grandOrgan, cedar, [0, 0.12, 0.18], [0, 0.12, -0.78], 0.068, 0.062, 12);
  ring(grandOrgan, gold, [0, 0.12, -0.74], 0.068, 0.012, 'z', 6, 16);
  for (let rank = 0; rank < 5; rank++) {
    const rz = -0.14 + rank * 0.175 + 0.22;
    const rankBoost = (4 - rank) * 0.11;
    for (let col = 0; col < 20; col++) {
      const px = (col - 9.5) * 0.116;
      const pipeH = 0.42 + rankBoost + col * 0.013;
      turned(
        grandOrgan,
        bronze,
        [px, 0, rz],
        [
          [0.038, 0.27],
          [0.038, pipeH - 0.025],
          [0.048, pipeH],
          [0.034, pipeH],
          [0.03, pipeH - 0.025],
          [0.03, 0.27],
        ],
        8,
      );
    }
    box(grandOrgan, gold, [0, 0.38 + rankBoost * 0.45, rz], [2.28, 0.018, 0.016]);
  }

  // 3) Sibling Magrefah ('bronze_percussion_shovel'): Rashi's heavy cast-bronze ash shovel (Tamid 30b, Arachin 10b).
  yield;
  const shovel = section('Magrefah (bronze shovel)', 'magrefah', INSTRUMENTS.magrefah.position);
  shovel.userData.magrefahForm = 'bronze_percussion_shovel';
  shovel.visible = false;
  // Wide cast-bronze flanged ash scoop plate resting flat on the Azarah floor.
  box(shovel, bronze, [0, 0.04, 0.34], [1.42, 0.065, 1.04], 0.018);
  // Tapered beveled front lip blade and raised cast-bronze side & rear flanges.
  box(shovel, bronze, [0, 0.025, 0.90], [1.40, 0.032, 0.16], 0.008);
  yield;
  for (const s of sides) {
    box(shovel, bronze, [s * 0.68, 0.125, 0.32], [0.065, 0.17, 1.02], 0.014);
  }
  box(shovel, bronze, [0, 0.145, -0.16], [1.42, 0.21, 0.08], 0.016);
  // Heavy socket collar & long turned cedar/bronze handle extending away from the scoop.
  rod(shovel, bronze, [0, 0.14, -0.14], [0, 0.19, -0.44], 0.085, 0.068, 16);
  rod(shovel, cedar, [0, 0.185, -0.42], [0, 0.34, -1.86], 0.056, 0.048, 16);
  yield;
  for (const [hy, hz] of [[0.19, -0.44], [0.29, -1.36], [0.335, -1.82]] as const) {
    ring(shovel, gold, [0, hy, hz], 0.062, 0.012, 'z', 6, 16);
  }

  // Resting Duchan Temple Kinoros (Arachin 13b) flanking the choir steps with toggleable 7 / 8 / 10 string fans.
  const duchanKinorPos: Vec3 = [36.2, 5.5, 0];
  yield;
  const kinnorBody = section('Duchan Kinoros', 'musical_instruments', duchanKinorPos);
  const ebony = finish(0x271714, 0.48, false, true);
  const kinnorYoke = (u: number) => 1.18 + 0.30 * u + 0.14 * u * u;
  yield;
  for (const s of sides) {
    const kNode = at(kinnorBody, [0, 0, s * 6.8]);
    kNode.rotation.y = -Math.PI / 2;
    // Carved cedar pedestal cradle & soundbox.
    box(kNode, ebony, [0, 0.07, 0], [0.76, 0.14, 0.38], 0.02);
    oval(kNode, cedar, [0, 0.42, 0], [0.44, 0.28, 0.16], 20);
    const kRim = ring(kNode, gold, [0, 0.42, 0.145], 0.36, 0.012, 'z', 6, 28);
    kRim.scale.y = 0.58;
    box(kNode, ebony, [0, 0.36, 0.18], [0.46, 0.055, 0.028], 0.01);
    for (const side of sides) {
      tube(
        kNode,
        cedar,
        [
          [side * 0.24, 0.36, 0],
          [side * 0.40, 0.64, 0.06],
          [side * 0.34, 0.92, 0.10],
          [side * 0.40, kinnorYoke(side * 0.40), 0.12],
        ],
        0.056,
        18,
      );
      oval(kNode, gold, [side * 0.40, kinnorYoke(side * 0.40), 0.12], [0.075, 0.075, 0.075], 12);
    }
  }
  const buildKinnorStrings = (name: string, mode: KinnorStringsOption, count: number, span: number, visible: boolean) => {
    const sec = section(name, 'musical_instruments', duchanKinorPos);
    sec.userData.kinnorStrings = mode;
    sec.visible = visible;
    for (const s of sides) {
      const kNode = at(sec, [0, 0, s * 6.8]);
      kNode.rotation.y = -Math.PI / 2;
      tube(kNode, cedar, [-span, -span * 0.5, 0, span * 0.5, span].map((u) => [u, kinnorYoke(u), 0.12]), 0.048, 18);
      if (count === 10) {
        for (const side of sides) {
          ring(kNode, gold, [side * span, kinnorYoke(side * span), 0.12], 0.056, 0.014, 'x', 6, 16);
        }
      }
      const spread = count === 10 ? 0.34 : count === 8 ? 0.31 : 0.285;
      for (let i = 0; i < count; i++) {
        const f = (2 * i) / (count - 1) - 1;
        const u = f * spread;
        const yTop = kinnorYoke(u);
        rod(kNode, gold, [u, yTop, 0.075], [u, yTop, 0.195], 0.015, 0.015, 6);
        rod(kNode, gold, [f * 0.205, 0.36, 0.196], [u, yTop, 0.185], 0.0055, 0.005, 5);
      }
    }
  };
  buildKinnorStrings('Duchan Kinoros (7 strings)', 'seven_strings_temple', 7, 0.43, true);
  buildKinnorStrings('Duchan Kinoros (8 strings)', 'eight_strings_mashiach', 8, 0.46, false);
  buildKinnorStrings('Duchan Kinoros (10 strings)', 'ten_strings_asor', 10, 0.50, false);
  const horn = finish(0xbd9466, 0.38, true);
  // Batch both Shofars into 1 section (4 draws -> 2).
  yield;
  const shofars = section('Shofar', 'musical_instruments', [36.3, 5.5, 0]);
  const shofarCurve = new THREE.CatmullRomCurve3(
    [
      [-0.73, 0.053, 0],
      [-0.24, 0.075, 0.094],
      [0.09, 0.094, 0.056],
      [0.362, 0.146, -0.183],
      [0.598, 0.217, -0.246],
    ].map((p) => new THREE.Vector3(...p)),
  );
  const shofarGeo = tapered(shofarCurve, 40, 16, (f) => (0.034 + 0.132 * f * f) * (1 + 0.051 * Math.cos(f * 98)));
  shofarGeo.computeBoundingBox();
  const minY = shofarGeo.boundingBox!.min.y;
  yield;
  for (const s of sides) {
    const shofar = at(shofars, [0, -minY, s * 18.8]);
    // It lies on the platform, turned so that the court sees it from the side.
    shofar.rotation.set(0, s * 0.7, 0);
    mesh(shofar, horn, shofarGeo.clone());
    ring(shofar, gold, shofarCurve.getPointAt(0.96).toArray(), 0.151, 0.013, 'z').quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      shofarCurve.getTangentAt(0.96),
    );
  }
  shofarGeo.dispose();
}

/** A soft round halo, white at the middle and clear at the edge. It is raw data, so it needs no canvas. */
function haloTexture(): THREE.DataTexture {
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(((x + 0.5) / n) * 2 - 1, ((y + 0.5) / n) * 2 - 1);
      const fall = Math.max(0, 1 - r);
      data.set([255, 255, 255, Math.round(255 * fall * fall * (0.35 + 0.65 * Math.exp(-5 * r * r)))], (y * n + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  texture.name = 'sacred-glow-halo';
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

interface GlowHaloEntry {
  anchor: THREE.Object3D;
  color: THREE.Color;
  size: number;
  lift: number;
  opacity: number;
  glow: number;
  strength: number;
  flick: number;
}

/**
 * The glow of a flame or of coals as one warm additive sprite and not as a light (Constitution VI.2 and AGENTS.md
 * invariant 4: no extra dynamic point light). `size` is the width of the halo in metres, `lift` its height above the
 * effect's origin, and `opacity` its strength at full lamp glow. The light of the hour (`lampGlow`) brings it up at night.
 */
function glowHalo({ color, size, lift = 0, opacity, flicker = 0.1, seed = 1 }: {
  color: THREE.ColorRepresentation; size: number; lift?: number; opacity: number; flicker?: number; seed?: number;
}): AnimatedEffect {
  const map = haloTexture();
  const material = new THREE.SpriteMaterial({
    name: 'sacred-glow-halo', map, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.name = 'sacred-glow-halo';
  sprite.position.y = lift;
  sprite.scale.setScalar(size);
  sprite.renderOrder = 5;
  const object = new THREE.Group();
  object.name = 'sacred-glow';
  object.add(sprite);
  const entry: GlowHaloEntry = {
    anchor: object,
    color: new THREE.Color(color),
    size,
    lift,
    opacity,
    glow: 1,
    strength: 1,
    flick: 1,
  };
  object.userData.glowHalo = entry;
  const paint = () => {
    material.opacity = opacity * entry.glow * entry.strength * entry.flick;
    if (!entry.anchor.userData.glowBatched) sprite.visible = material.opacity > 0.004;
  };
  return {
    object,
    light: null,
    update(elapsed) {
      entry.flick = 1 + flicker * (0.5 * Math.sin(7.3 * elapsed + seed * 12.9898) + 0.3 * Math.sin(13.7 * elapsed + seed * 7.1) + 0.2 * Math.sin(23.1 * elapsed + seed * 3.3));
      paint();
    },
    setIntensity(value) {
      entry.strength = Math.max(0, value);
      paint();
    },
    setAtmosphere(state) {
      entry.glow = state.lampGlow;
      paint();
    },
    dispose() {
      material.dispose();
      map.dispose();
      sprite.removeFromParent();
    },
  };
}

/** Batch all sacred-glow-halo sprites into 1 InstancedBufferGeometry billboard call (-4 calls, 1 shared texture). */
function batchGlowHalos(root: THREE.Group): { update: () => void } | null {
  const entries: GlowHaloEntry[] = [];
  const sprites: THREE.Sprite[] = [];
  root.traverse((o) => {
    const entry = o.userData?.glowHalo as GlowHaloEntry | undefined;
    if (!entry) return;
    entries.push(entry);
    for (const c of o.children) if (c instanceof THREE.Sprite) sprites.push(c);
  });
  if (entries.length < 2) return null;
  root.updateWorldMatrix(true, true);
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const centers = new Float32Array(entries.length * 3);
  const colors = new Float32Array(entries.length * 3);
  const sizes = new Float32Array(entries.length);
  const alphas = new Float32Array(entries.length);
  const p = new THREE.Vector3();
  entries.forEach((e, i) => {
    p.set(0, e.lift, 0).applyMatrix4(e.anchor.matrixWorld).applyMatrix4(invRoot);
    centers[i * 3] = p.x;
    centers[i * 3 + 1] = p.y;
    centers[i * 3 + 2] = p.z;
    colors[i * 3] = e.color.r;
    colors[i * 3 + 1] = e.color.g;
    colors[i * 3 + 2] = e.color.b;
    sizes[i] = e.size;
    e.anchor.userData.glowBatched = true;
  });
  for (const s of sprites) {
    s.visible = false;
    (s.material as THREE.SpriteMaterial).map?.dispose();
    s.material.dispose();
    s.removeFromParent();
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('aCenter', new THREE.InstancedBufferAttribute(centers, 3));
  geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(sizes, 1));
  const alphaAttr = new THREE.InstancedBufferAttribute(alphas, 1);
  geo.setAttribute('aAlpha', alphaAttr);
  geo.instanceCount = entries.length;
  geo.computeBoundingSphere();
  const map = haloTexture();
  const mat = new THREE.ShaderMaterial({
    name: 'sacred-glow-halo',
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aCenter;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aAlpha;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vUv = uv;
        vColor = aColor;
        vAlpha = aAlpha;
        vec4 mvPosition = modelViewMatrix * vec4(aCenter, 1.0);
        mvPosition.xy += position.xy * aSize;
        gl_Position = projectionMatrix * mvPosition;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.004) discard;
        vec4 tex = texture2D(uMap, vUv);
        gl_FragColor = vec4(vColor * tex.rgb, tex.a * vAlpha);
      }`,
    uniforms: { uMap: { value: map } },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'sacred-glow-halo';
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  mesh.raycast = () => undefined;
  root.add(mesh);
  const isShown = (obj: THREE.Object3D): boolean => {
    for (let cur: THREE.Object3D | null = obj; cur && cur !== root; cur = cur.parent) {
      if (!cur.visible) return false;
    }
    return true;
  };
  const update = () => {
    let any = false;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i]!;
      const a = isShown(e.anchor) ? e.opacity * e.glow * e.strength * e.flick : 0;
      alphas[i] = a;
      if (a > 0.004) any = true;
    }
    alphaAttr.needsUpdate = true;
    mesh.visible = any;
  };
  update();
  return { update };
}

/** Sections inside 'Sacred vessels' classified as Sanctuary interior by visibility.ts (never merge out of interior culling). */
const SANCTUARY_VESSEL_SECTIONS: ReadonlySet<string> = new Set([
  'Kapores cheruv', 'Kapores cheruv facing the House', 'Olivewood cheruv',
  'Aron HaBris', 'Aron poles', 'Kapores', 'Luchos and Sefer Torah',
  'Tzintzenes HaMan', 'Mateh Aharon', 'Menorah', 'Even HaMa’alos',
  'Shulchan', 'Senifim', 'Kanim', 'Lechem HaPanim', 'Bazichei Levonah',
  'Mizbeach HaZahav', 'Karnos and hearth', 'Golden altar sprinkling stance',
  'Devir matzlif arc', 'Tamid ketores handoff',
]);

/** Sections borrowed into earlier eras via templeEras.ts Store.parts(); hide originals rather than removing them. */
const LENT_VESSEL_SECTIONS: ReadonlySet<string> = new Set([
  'Yesod', 'Sovev and Makom HaMa’arachah', 'Kevesh', 'Kevesh offering tables',
  'Kano', 'Kiyor', 'Dadim', 'Dadim (2 spigots)', 'Muchni', 'Taba’os', 'Taba’os (4×6)', 'Nanasim and Ankalios',
  'Rinsing tables', 'Ulam bread tables', 'Tapuach',
]);

/** Sections never coalesced because they are Sanctuary interiors, Shittah variants, or festival/hero `hides:` targets. */
const NEVER_COALESCE_SECTIONS: ReadonlySet<string> = new Set([
  ...SANCTUARY_VESSEL_SECTIONS,
  'Shofar', 'Magrefah', 'Magrefah (1000-sound pipes)', 'Magrefah (bronze shovel)',
  'Duchan Kinoros', 'Duchan Kinoros (7 strings)', 'Duchan Kinoros (8 strings)', 'Duchan Kinoros (10 strings)',
  'Sacred measures', 'Sacred measures (seven separate)', 'Sacred measures (graduated Hin)',
  'Kalpi and Goralos',
  'Kiyor', 'Muchni', 'Muchni holding tank', 'Dadim', 'Dadim (2 spigots)',
  'Kano', 'Kano overturned pot',
  'Taba’os', 'Taba’os (4×6)', 'Nisuch Sefalim', 'Altar horns hollow', 'Altar horns solid',
  'Altar top kodshei whole', 'Altar top kodshei north',
]);

interface VesselSourceSpan { end: number; source: string }

/** Single draw call carrying multiple sourceId spans for exact raycast picking across coalesced vessels. */
class MergedVesselMesh extends THREE.Mesh {
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, private readonly spans: readonly VesselSourceSpan[]) {
    super(geometry, material);
  }
  override raycast(raycaster: THREE.Raycaster, hits: THREE.Intersection[]): void {
    const first = hits.length;
    super.raycast(raycaster, hits);
    let nearest: THREE.Intersection | null = null;
    for (let i = first; i < hits.length; i++) if (!nearest || hits[i]!.distance < nearest.distance) nearest = hits[i]!;
    if (!nearest) return;
    const face = nearest.faceIndex ?? 0;
    const source = this.spans.find(({ end }) => face < end)?.source;
    if (source) tagSource(this, source);
    else delete this.userData.sourceId;
  }
}

/**
 * Coalesce static non-InstancedMesh, non-interior sibling meshes & LOD groups inside 'Sacred vessels'
 * sharing material, shadow flags, and attribute layout. Preserves Store.parts() references on lent
 * sections, visibility.ts sanctuaryInterior culling, Shittah named() variants, festival hides targets,
 * LOD detail levels, and raycast sourceIds.
 */
function coalesceStaticVessels(solids: THREE.Group): void {
  solids.updateWorldMatrix(true, true);
  const invSolids = new THREE.Matrix4().copy(solids.matrixWorld).invert();
  const buckets = new Map<string, {
    mat: THREE.Material;
    receive: boolean;
    cast: boolean;
    entries: Array<{
      owner: THREE.Object3D;
      versions: THREE.Mesh[];
      errors: readonly number[];
      source: string;
      lent: boolean;
    }>;
  }>();
  const attrKeyOf = (mesh: THREE.Mesh): string | null => {
    if ((mesh as THREE.InstancedMesh).isInstancedMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh) return null;
    if (Array.isArray(mesh.material) || mesh.material.transparent) return null;
    const geo = mesh.geometry;
    if (!geo.getAttribute('position') || !geo.getAttribute('normal') || !geo.getAttribute('uv')) return null;
    const hasColor = (mesh.material as THREE.MeshStandardMaterial).vertexColors === true;
    return Object.keys(geo.attributes)
      .filter((k) => k === 'position' || k === 'normal' || k === 'uv' || (hasColor && k === 'color'))
      .sort()
      .join(',');
  };
  for (const section of solids.children) {
    if (!(section instanceof THREE.Group)) continue;
    // Skip named() Shittah variant groups, Sanctuary interiors, and standalone/festival-hidden Keilim.
    if (NEVER_COALESCE_SECTIONS.has(section.name)) continue;
    const sectionSource = (section.userData?.sourceId as string | undefined) ?? '';
    if (!sectionSource) continue; // named() variant groups have no section sourceId
    const lent = LENT_VESSEL_SECTIONS.has(section.name);
    for (const child of section.children) {
      if (!child.visible) continue;
      let versions: THREE.Mesh[];
      let errors: readonly number[];
      if (child instanceof THREE.Mesh) {
        versions = [child];
        errors = [0];
      } else if (child instanceof THREE.Group && Array.isArray(child.userData?.detailErrors)) {
        const lodChildren = child.children;
        const lodErrors = child.userData.detailErrors as readonly number[];
        if (!lodChildren.length || lodChildren.length !== lodErrors.length) continue;
        if (!lodChildren.every((c) => c instanceof THREE.Mesh)) continue;
        versions = lodChildren as THREE.Mesh[];
        errors = lodErrors;
      } else {
        continue;
      }
      const first = versions[0]!;
      const attrs = attrKeyOf(first);
      if (attrs === null) continue;
      const mat = first.material as THREE.Material;
      const receive = first.receiveShadow;
      const cast = first.castShadow;
      const compatible = versions.every((m) =>
        m.material === mat && m.receiveShadow === receive && m.castShadow === cast && attrKeyOf(m) === attrs);
      if (!compatible) continue;
      const key = `${mat.uuid}|${receive ? 1 : 0}|${cast ? 1 : 0}|${attrs}`;
      let b = buckets.get(key);
      if (!b) buckets.set(key, (b = { mat, receive, cast, entries: [] }));
      b.entries.push({
        owner: child,
        versions,
        errors,
        source: (first.userData?.sourceId as string | undefined) ?? sectionSource,
        lent,
      });
    }
  }
  const tmp = new THREE.Matrix4();
  for (const { mat, receive, cast, entries } of buckets.values()) {
    if (entries.length < 2) continue;
    const keepColor = (mat as THREE.MeshStandardMaterial).vertexColors === true;
    const maxLevels = Math.max(...entries.map((e) => e.versions.length));
    const mergedVersions: MergedVesselMesh[] = [];
    const mergedErrors: number[] = [];
    let failed = false;
    for (let level = 0; level < maxLevels; level++) {
      const geos: THREE.BufferGeometry[] = [];
      const spans: VesselSourceSpan[] = [];
      let faceOffset = 0;
      let maxShadowWidth = 0;
      let levelError = 0;
      for (const { versions, errors, source } of entries) {
        const idx = Math.min(level, versions.length - 1);
        const m = versions[idx]!;
        levelError = Math.max(levelError, errors[Math.min(level, errors.length - 1)]!);
        const g = ensureIndexedGeometry(m.geometry.clone());
        for (const attr of Object.keys(g.attributes)) {
          if (attr !== 'position' && attr !== 'normal' && attr !== 'uv' && !(keepColor && attr === 'color')) g.deleteAttribute(attr);
        }
        tmp.multiplyMatrices(invSolids, m.matrixWorld);
        g.applyMatrix4(tmp);
        geos.push(g);
        faceOffset += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
        spans.push({ end: faceOffset, source });
        maxShadowWidth = Math.max(maxShadowWidth, (m.userData?.shadowWidth as number | undefined) ?? 0);
      }
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) {
        failed = true;
        break;
      }
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      const out = new MergedVesselMesh(merged, mat, spans);
      out.name = `vessels-${mat.name || 'batch'}`;
      out.receiveShadow = receive;
      out.castShadow = cast;
      if (maxShadowWidth > 0) out.userData.shadowWidth = maxShadowWidth;
      if (spans[0]?.source) tagSource(out, spans[0].source);
      mergedVersions.push(out);
      mergedErrors.push(level === 0 ? 0 : levelError);
    }
    if (failed || !mergedVersions.length) {
      for (const v of mergedVersions) v.geometry.dispose();
      continue;
    }
    for (const { owner, versions, lent } of entries) {
      if (lent) {
        owner.visible = false;
      } else {
        owner.removeFromParent();
        for (const m of versions) m.geometry.dispose();
      }
    }
    solids.add(mergedVersions.length > 1 ? detailLevels(mergedVersions, mergedErrors) : mergedVersions[0]!);
  }
}

/** Ensure a geometry has an index buffer so `mergeGeometries` keeps shared vertices indexed (~5x leaner RAM & VRAM). */
function ensureIndexedGeometry(g: THREE.BufferGeometry): THREE.BufferGeometry {
  return g.index ? g : indexExact(g);
}

const CHERUV_MERGE_SECTIONS: ReadonlySet<string> = new Set([
  'Kapores cheruv',
  'Kapores cheruv facing the House',
  'Olivewood cheruv',
]);

/**
 * Main-scene-only pass (skipped by createWorkshop so Keilim Studio stays untouched):
 *  1) Merge sibling cheruvim sections sharing (name, sourceId, cheruvPose, cheruvTurn, material, shadow flags, attrs) per LOD.
 *  2) Bake Lishkas HaKeilim's 3 instanced silverVessel LOD groups into 1 vertex-colored detailLevels group with TB_NO_POINT_LIGHTS.
 */
function coalesceHeroAndShelfSections(solids: THREE.Group): void {
  solids.updateWorldMatrix(true, true);
  const tmp = new THREE.Matrix4();
  const invTarget = new THREE.Matrix4();
  const instMat = new THREE.Matrix4();
  const instCol = new THREE.Color();

  // 1) Sibling cheruvim sections inside 'Sacred vessels' (preserves setCheruvimFacing & visibility.ts section names).
  const cheruvBuckets = new Map<string, {
    targetSection: THREE.Group;
    mat: THREE.Material;
    receive: boolean;
    cast: boolean;
    entries: Array<{ section: THREE.Group; lodGroup: THREE.Group; versions: THREE.Mesh[]; errors: readonly number[] }>;
  }>();
  for (const child of solids.children) {
    if (!(child instanceof THREE.Group) || !CHERUV_MERGE_SECTIONS.has(child.name)) continue;
    if (child.children.length !== 1) continue;
    const lodGroup = child.children[0]!;
    if (!(lodGroup instanceof THREE.Group) || !Array.isArray(lodGroup.userData?.detailErrors)) continue;
    const errors = lodGroup.userData.detailErrors as readonly number[];
    if (!errors.length || lodGroup.children.length !== errors.length) continue;
    if (!lodGroup.children.every((c) => c instanceof THREE.Mesh && !(c as THREE.InstancedMesh).isInstancedMesh)) continue;
    const versions = lodGroup.children as THREE.Mesh[];
    const first = versions[0]!;
    if (Array.isArray(first.material) || first.material.transparent) continue;
    const mat = first.material;
    const keepColor = (mat as THREE.MeshStandardMaterial).vertexColors === true;
    const attrs = Object.keys(first.geometry.attributes)
      .filter((k) => k === 'position' || k === 'normal' || k === 'uv' || (keepColor && k === 'color'))
      .sort()
      .join(',');
    const compatible = versions.every((m) =>
      m.material === mat && m.receiveShadow === first.receiveShadow && m.castShadow === first.castShadow
      && !!m.geometry.getAttribute('position') && !!m.geometry.getAttribute('normal') && !!m.geometry.getAttribute('uv')
      && (!keepColor || !!m.geometry.getAttribute('color')));
    if (!compatible) continue;
    const key = [
      child.name,
      (child.userData?.sourceId as string | undefined) ?? '',
      String(child.userData?.cheruvPose ?? ''),
      String(child.userData?.cheruvTurn ?? ''),
      String(child.userData?.cheruvMatzdadiTurn ?? ''),
      mat.uuid,
      first.receiveShadow ? 1 : 0,
      first.castShadow ? 1 : 0,
      attrs,
    ].join('|');
    let b = cheruvBuckets.get(key);
    if (!b) cheruvBuckets.set(key, (b = { targetSection: child, mat, receive: first.receiveShadow, cast: first.castShadow, entries: [] }));
    b.entries.push({ section: child, lodGroup, versions, errors });
  }
  for (const { targetSection, mat, receive, cast, entries } of cheruvBuckets.values()) {
    if (entries.length < 2) continue;
    const keepColor = (mat as THREE.MeshStandardMaterial).vertexColors === true;
    const maxLevels = Math.max(...entries.map((e) => e.versions.length));
    invTarget.copy(targetSection.matrixWorld).invert();
    const mergedVersions: THREE.Mesh[] = [];
    const mergedErrors: number[] = [];
    let failed = false;
    for (let level = 0; level < maxLevels; level++) {
      const geos: THREE.BufferGeometry[] = [];
      let levelError = 0;
      for (const { versions, errors } of entries) {
        const m = versions[Math.min(level, versions.length - 1)]!;
        levelError = Math.max(levelError, errors[Math.min(level, errors.length - 1)]!);
        const g = ensureIndexedGeometry(m.geometry.clone());
        for (const attr of Object.keys(g.attributes)) {
          if (attr !== 'position' && attr !== 'normal' && attr !== 'uv' && !(keepColor && attr === 'color')) g.deleteAttribute(attr);
        }
        tmp.multiplyMatrices(invTarget, m.matrixWorld);
        g.applyMatrix4(tmp);
        geos.push(g);
      }
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) {
        failed = true;
        break;
      }
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      const out = new THREE.Mesh(merged, mat);
      out.name = mat.name || targetSection.name;
      out.receiveShadow = receive;
      out.castShadow = cast;
      const srcId = targetSection.userData?.sourceId as string | undefined;
      if (srcId) tagSource(out, srcId);
      mergedVersions.push(out);
      mergedErrors.push(level === 0 ? 0 : levelError);
    }
    if (failed || !mergedVersions.length) {
      for (const v of mergedVersions) v.geometry.dispose();
      continue;
    }
    for (const { section: sec, lodGroup, versions } of entries) {
      lodGroup.removeFromParent();
      for (const m of versions) m.geometry.dispose();
      if (sec !== targetSection) sec.removeFromParent();
    }
    targetSection.add(mergedVersions.length > 1 ? detailLevels(mergedVersions, mergedErrors) : mergedVersions[0]!);
  }

  // 2) Lishkas HaKeilim (exterior Azarah storage shelf): add TB_NO_POINT_LIGHTS clones & merge 3 instanced silverVessel LOD groups.
  const shelf = solids.children.find((c): c is THREE.Group => c instanceof THREE.Group && c.name === 'Lishkas HaKeilim');
  if (!shelf) return;
  const cloneNoPointLights = (base: THREE.Material, vertexColors?: boolean): THREE.Material => {
    if (!(base instanceof THREE.MeshStandardMaterial)) return base;
    const copy = base.clone();
    copy.onBeforeCompile = base.onBeforeCompile;
    copy.customProgramCacheKey = base.customProgramCacheKey;
    copy.defines = { ...base.defines, TB_NO_POINT_LIGHTS: '' };
    if (vertexColors !== undefined) copy.vertexColors = vertexColors;
    return copy;
  };
  for (const child of shelf.children) {
    if (child instanceof THREE.Mesh && !Array.isArray(child.material) && !(child as THREE.InstancedMesh).isInstancedMesh) {
      child.material = cloneNoPointLights(child.material);
    }
  }
  const silverLods = shelf.children.filter((c): c is THREE.Group =>
    c instanceof THREE.Group
    && Array.isArray(c.userData?.detailErrors)
    && c.children.length > 0
    && c.children.every((m) => (m as THREE.InstancedMesh).isInstancedMesh && !Array.isArray((m as THREE.Mesh).material) && ((m as THREE.Mesh).material as THREE.Material).name === 'silverVessel'));
  if (silverLods.length >= 2) {
    const firstInst = silverLods[0]!.children[0] as THREE.InstancedMesh;
    const silverMat = cloneNoPointLights(firstInst.material as THREE.Material, true);
    const maxLevels = Math.max(...silverLods.map((g) => g.children.length));
    const shelfSrc = (shelf.userData?.sourceId as string | undefined) ?? 'service_vessels_93';
    invTarget.copy(shelf.matrixWorld).invert();
    const mergedVersions: THREE.Mesh[] = [];
    const mergedErrors: number[] = [];
    let failed = false;
    for (let level = 0; level < maxLevels; level++) {
      const geos: THREE.BufferGeometry[] = [];
      let levelError = 0;
      for (const lodGroup of silverLods) {
        const errors = lodGroup.userData.detailErrors as readonly number[];
        const idx = Math.min(level, lodGroup.children.length - 1);
        const inst = lodGroup.children[idx] as THREE.InstancedMesh;
        levelError = Math.max(levelError, errors[Math.min(level, errors.length - 1)]!);
        const baseGeo = inst.geometry;
        for (let i = 0; i < inst.count; i++) {
          const g = ensureIndexedGeometry(baseGeo.clone());
          for (const attr of Object.keys(g.attributes)) {
            if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') g.deleteAttribute(attr);
          }
          inst.getMatrixAt(i, instMat);
          tmp.multiplyMatrices(invTarget, inst.matrixWorld).multiply(instMat);
          g.applyMatrix4(tmp);
          if (inst.instanceColor) inst.getColorAt(i, instCol);
          else instCol.setRGB(1, 1, 1);
          const count = g.getAttribute('position').count;
          const colors = new Float32Array(count * 3);
          for (let v = 0; v < count; v++) {
            colors[v * 3] = instCol.r;
            colors[v * 3 + 1] = instCol.g;
            colors[v * 3 + 2] = instCol.b;
          }
          g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
          geos.push(g);
        }
      }
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) {
        failed = true;
        break;
      }
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      const out = new THREE.Mesh(merged, silverMat);
      out.name = 'Lishkas HaKeilim: silverVessel';
      out.receiveShadow = firstInst.receiveShadow;
      out.castShadow = firstInst.castShadow;
      tagSource(out, shelfSrc);
      mergedVersions.push(out);
      mergedErrors.push(level === 0 ? 0 : levelError);
    }
    if (!failed && mergedVersions.length) {
      for (const lodGroup of silverLods) {
        lodGroup.removeFromParent();
        for (const c of lodGroup.children) (c as THREE.InstancedMesh).geometry.dispose();
      }
      shelf.add(mergedVersions.length > 1 ? detailLevels(mergedVersions, mergedErrors) : mergedVersions[0]!);
    } else {
      for (const v of mergedVersions) v.geometry.dispose();
      if (silverMat !== firstInst.material) silverMat.dispose();
    }
  }
}

/** An empty collection of vessels and the workshop that fills it. Call `finish` once everything is built. */
export function createWorkshop(materials: MaterialLibrary, name: string): { workshop: Workshop; finish: () => BuiltVessels; finishSteps: () => Steps<BuiltVessels> } {
  const group = new THREE.Group();
  group.name = name;
  const solids = at(group, origin, 'Sacred vessels');
  const sections: Group[] = [];
  const worked = new Map<Group, Versions>();
  const updates: { update(elapsed: number): void }[] = [];
  const effects: AnimatedEffect[] = [];
  let shelf = solids,
    air = group;
  const workshop: Workshop = {
    m: materials,
    section(sectionName, source, p = origin) {
      const part = tagSource(at(shelf, p, sectionName), source);
      sections.push(part);
      return part;
    },
    versions(part, errors, build) {
      const groups = errors.map((_, i) => {
        const group = at(part, origin);
        build(group, i);
        return group;
      });
      worked.set(part, { groups, errors });
    },
    animate: (animation) => updates.push(animation),
    effect(fx, p, range) {
      // The shader factories already work in metres, including their lights.
      fx.object.position.set(...meters(p));
      if (fx.light) fx.light.distance = range;
      air.add(fx.object);
      updates.push(fx);
      effects.push(fx);
    },
    named(variant, build) {
      const before = [shelf, air] as const;
      [shelf, air] = [at(shelf, origin, variant), at(air, origin, variant)];
      build();
      [shelf, air] = before;
    },
  };
  const finishSteps = function* (): Steps<BuiltVessels> {
    for (const section of sections) yield* batch(section, materials, worked.get(section));
    solids.scale.setScalar(AMAH);
    coalesceStaticVessels(solids);
    yield;
    const haloBatch = batchGlowHalos(group);
    return {
      group,
      update(elapsed) {
        for (const animation of updates) animation.update(elapsed);
        haloBatch?.update();
      },
      setAtmosphere(state) {
        for (const fx of effects) fx.setAtmosphere(state);
        haloBatch?.update();
      },
    };
  };
  return { workshop, finish: () => drain(finishSteps()), finishSteps };
}

/** The groups 'menorah_straight', 'incense_altar_shmos' and 'kevesh_south' can be hidden for another shittah. */
export function buildSacredVessels(materials: MaterialLibrary): BuiltVessels {
  return drain(buildSacredVesselsSteps(materials));
}

/** The same vessels, built one part at a time. Other builders may run between two parts, so the shared primitives are lent for one part only. */
export function* buildSacredVesselsSteps(materials: MaterialLibrary): Steps<BuiltVessels> {
  performance.mark('sacred-vessels-build');
  const cache = new Map<string, THREE.BufferGeometry>();
  const steps = buildMainWorkshop(materials);
  try {
    for (;;) {
      const previous = templates;
      templates = cache;
      let step: IteratorResult<unknown, BuiltVessels>;
      try {
        step = steps.next();
      } finally {
        templates = previous;
      }
      if (step.done) return step.value;
      yield step.value;
    }
  } finally {
    for (const g of cache.values()) g.dispose();
  }
}

function* buildMainWorkshop(materials: MaterialLibrary): Steps<BuiltVessels> {
  const { workshop, finishSteps } = createWorkshop(materials, 'Keilim');
  yield* ark(workshop);
  yield;
  workshop.named('menorah_straight', () => buildLampstand(workshop));
  yield;
  menorahSteps(workshop);
  yield;
  yield* showbread(workshop);
  yield;
  workshop.named('incense_altar_shmos', () => incense(workshop));
  yield;
  goldenAltarTeni(workshop);
  yield;
  yield* exteriorAltar(workshop);
  yield;
  yield* basin(workshop);
  yield;
  const dispose = yield* serviceAreas(workshop);
  yield;
  yield* serviceVessels(workshop);
  yield;
  yield* music(workshop);
  yield;
  // Single batched contact-AO skirt mesh grounding the hero Sanctuary vessels onto inFloor (zero extra lights).
  const floorY = MENORAH.position[1] + 0.008;
  const aoSpots: Array<[x: number, z: number, rx: number, rz: number, a: number]> = [
    [MENORAH.position[0], MENORAH.position[2], 0.98, 0.98, 0.42],
    [-97.5, MENORAH.position[2], 1.55, 1.35, 0.36],
    [SHULCHAN.position[0], SHULCHAN.position[2], 1.48, 1.05, 0.38],
    [MIZBEACH_HAZAHAV.position[0], MIZBEACH_HAZAHAV.position[2], 0.95, 0.95, 0.40],
    [ARON.position[0], ARON.position[2], 1.65, 2.25, 0.40],
  ];
  const aoGeos: THREE.BufferGeometry[] = [];
  for (const [ax, az, rx, rz, alpha] of aoSpots) {
    const disc = new THREE.CircleGeometry(1, 24);
    disc.rotateX(-Math.PI / 2);
    disc.scale(rx, 1, rz);
    disc.translate(ax, floorY, az);
    const nonIdx = disc.toNonIndexed();
    disc.dispose();
    const pos = nonIdx.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const dx = (pos.getX(i) - ax) / rx;
      const dz = (pos.getZ(i) - az) / rz;
      const r = Math.min(1, Math.hypot(dx, dz));
      // Fade softly from dark warm bronze-brown under center to pure white (no-op) at outer edge with MultiplyBlending.
      const falloff = (1 - r * r) * (1 - r * r);
      const k = 1 - alpha * falloff;
      col[i * 3] = k;
      col[i * 3 + 1] = k * (0.94 + 0.06 * (1 - falloff));
      col[i * 3 + 2] = k * (0.86 + 0.14 * (1 - falloff));
    }
    nonIdx.setAttribute('color', new THREE.BufferAttribute(col, 3));
    aoGeos.push(nonIdx);
  }
  const built = yield* finishSteps();
  yield;
  built.dispose = dispose;
  const solids = built.group.getObjectByName('Sacred vessels');
  if (solids instanceof THREE.Group) {
    coalesceHeroAndShelfSections(solids);
    yield;
    // Named sections can move with a Shittah. The baked levels below each
    // section have fixed local transforms, even when their parent moves.
    solids.traverse(part => {
      if (!part.parent?.userData.detailErrors || !(part instanceof THREE.Mesh)) return;
      part.updateMatrix();
      part.matrixAutoUpdate = false;
    });
  }
  const mergedAo = mergeGeometries(aoGeos, false);
  for (const g of aoGeos) g.dispose();
  if (mergedAo) {
    mergedAo.scale(AMAH, AMAH, AMAH);
    const aoMat = new THREE.MeshBasicMaterial({
      name: 'hero-vessel-contact-ao',
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.MultiplyBlending,
      premultipliedAlpha: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const aoMesh = new THREE.Mesh(mergedAo, aoMat);
    aoMesh.name = 'hero-vessel-contact-ao';
    aoMesh.renderOrder = 1;
    aoMesh.raycast = () => undefined;
    built.group.add(aoMesh);
  }
  return built;
}
