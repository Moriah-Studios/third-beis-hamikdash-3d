import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  AMAH,
  TEFACH,
  ARON,
  BEIS_HAMITBACHAYIM,
  COLORS,
  INSTRUMENTS,
  KEVESH,
  KIYOR,
  KOHANIM_CHAMBERS,
  MENORAH,
  MIZBEACH_HAOLAH,
  MIZBEACH_HAZAHAV,
  NORTH_GATE_SERVICE,
  SHULCHAN,
  ULAM_TABLES,
  amah,
  meters,
  type Bounds,
  type Item,
  type Vec3,
} from '../data/dimensions';
import { tagSource } from '../engine/sourceTags';
import { detailLevels, simplifyGeometry } from '../engine/visibility';
import { goldenRoom } from './templeArchitecture';
import { applyBoxUV, type MaterialLibrary } from '../materials/textures';
import {
  createAltarFireSystem,
  createKetoresIncenseSystem,
  createMenorahFlame,
  createPropheticWaterMaterial,
  GLSL_NOISE,
  seededRandom,
  type AnimatedEffect,
  type AtmosphereState,
} from '../materials/shaders';

export interface BuiltVessels {
  group: THREE.Group;
  update: (elapsed: number) => void;
  /** Light of the hour for every fire, flame and incense cloud. Call it when the light preset changes. */
  setAtmosphere?: (state: AtmosphereState) => void;
}

type Group = THREE.Group;
type Mat = THREE.Material;
type Profile = readonly (readonly [number, number])[];
const sides = [-1, 1];
const tau = 2 * Math.PI;
const hand = TEFACH / AMAH;
const fluteDepth = 0.048;
const origin: Vec3 = [0, 0, 0];
const up = new THREE.Vector3(0, 1, 0);
const vec = (p: Vec3) => new THREE.Vector3(...p);
const mid = (a: number, b: number) => (a + b) / 2;
const finish = (color: THREE.ColorRepresentation, roughness = 0.7) =>
  new THREE.MeshStandardMaterial({ color, roughness });

export function at(parent: Group, p: Vec3, name = '') {
  const node = new THREE.Group();
  node.position.set(...p);
  node.name = name;
  parent.add(node);
  return node;
}

function mesh(parent: Group, mat: Mat, geo: THREE.BufferGeometry, p: Vec3 = origin) {
  const part = new THREE.Mesh(geo, mat);
  part.position.set(...p);
  part.castShadow = !mat.transparent;
  part.receiveShadow = true;
  parent.add(part);
  return part;
}

// Work in amos until the assembly reaches the scene. Project textures at their
// physical tile size, including the offset between adjoining masonry sections.
function mapped(g: THREE.BufferGeometry, m: Mat, p: Vec3) {
  const tile = m.userData.tileMeters;
  return tile ? applyBoxUV(g, [tile[0] / AMAH, tile[1] / AMAH], p) : g;
}

export function box(parent: Group, mat: Mat, p: Vec3, size: Vec3, bevel = 0) {
  const geometry = bevel ? new RoundedBoxGeometry(...size, 1, bevel) : new THREE.BoxGeometry(...size);
  return mesh(parent, mat, mapped(geometry, mat, p), p);
}

function slab(parent: Group, mat: Mat, { x, y, z }: Bounds, bevel = 0) {
  box(parent, mat, [mid(...x), mid(...y), mid(...z)], [x[1] - x[0], y[1] - y[0], z[1] - z[0]], bevel);
}

export function oval(parent: Group, mat: Mat, p: Vec3, radii: Vec3, n = 12) {
  return mesh(parent, mat, new THREE.SphereGeometry(1, n, Math.max(6, n / 2)).scale(...radii), p);
}

/** The half of an oval that stands out of a flat ground, towards `axis`. */
function relief(parent: Group, mat: Mat, p: Vec3, radii: Vec3, axis: 'y' | 'z') {
  const dome = new THREE.SphereGeometry(1, 8, 3, 0, tau, 0, Math.PI / 2);
  if (axis === 'z') dome.rotateX(Math.PI / 2);
  return mesh(parent, mat, dome.scale(...radii), p);
}

export function rod(parent: Group, mat: Mat, a: Vec3, b: Vec3, r: number, tip = r, n = 12) {
  const d = vec(b).sub(vec(a));
  const part = mesh(parent, mat, new THREE.CylinderGeometry(tip, r, d.length(), n));
  part.position.lerpVectors(vec(a), vec(b), 0.5);
  part.quaternion.setFromUnitVectors(up, d.normalize());
  return part;
}

export function tube(parent: Group, mat: Mat, path: Vec3[], r: number, steps = 16) {
  const curve = new THREE.CatmullRomCurve3(path.map(vec));
  return mesh(parent, mat, new THREE.TubeGeometry(curve, steps, r, 8));
}

export function ring(parent: Group, mat: Mat, p: Vec3, r: number, wire: number, axis: 'x' | 'y' | 'z' = 'y') {
  const part = mesh(parent, mat, new THREE.TorusGeometry(r, wire, 8, r > 0.8 ? 64 : 24), p);
  if (axis === 'x') part.rotateY(Math.PI / 2);
  if (axis === 'y') part.rotateX(Math.PI / 2);
  return part;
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
    sum.normalize();
    for (let j = 0; j <= segments; j += step) normals.setXYZ(first + j * stride, sum.x, sum.y, sum.z);
  }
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
  return mesh(parent, mat, g, p);
}

function around(parent: Group, count: number, make: (node: Group, i: number) => void) {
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
function coarser(full: THREE.Mesh, unit = AMAH, cells = [0.012, 0.03, 0.07, 0.15, 0.32]) {
  const list: { copy: THREE.Mesh; error: number }[] = [];
  // Feathers are thin. Their two faces merge early, so the copies have to wait for a greater distance.
  const thin = full.name === 'Beaten gold' ? 2.2 : 0.6;
  let last = full.geometry.index!.count;
  for (const cell of cells) {
    if (last < 2400) break;
    const geometry = simplifyGeometry(full.geometry, cell);
    if (geometry.index!.count > last * 0.66) continue;
    last = geometry.index!.count;
    const copy = full.clone();
    copy.geometry = geometry;
    list.push({ copy, error: cell * thin * unit });
  }
  return list;
}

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
function batch(section: Group, versions?: Versions) {
  if (versions) {
    // One material, worked more than once. The last version also gives the copies for a greater distance.
    const solids = versions.groups.map((group) => bake(group, section)[0]!);
    section.clear();
    section.add(...solids);
    const coarse = coarser(solids.at(-1)!).filter((c) => c.error > versions.errors.at(-1)!);
    section.add(detailLevels([...solids, ...coarse.map((c) => c.copy)], [...versions.errors, ...coarse.map((c) => c.error)]));
    return;
  }
  for (const full of bake(section, section)) {
    const mat = full.material as Mat;
    const coarse = mat instanceof THREE.MeshStandardMaterial && !mat.transparent ? coarser(full) : [];
    if (coarse.length) section.add(detailLevels([full, ...coarse.map((c) => c.copy)], [0, ...coarse.map((c) => c.error)]));
  }
}

/** Merge what `from` holds into one mesh per material, and put those in `section` in its place. */
function bake(from: Group, section: Group): THREE.Mesh[] {
  const bins = new Map<Mat, THREE.BufferGeometry[]>();
  section.updateMatrixWorld(true);
  const inverse = section.matrixWorld.clone().invert();
  const matrix = new THREE.Matrix4();
  from.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    const g: THREE.BufferGeometry = part.geometry;
    g.applyMatrix4(matrix.multiplyMatrices(inverse, part.matrixWorld));
    if (!g.index) g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
    if (!bins.has(part.material)) bins.set(part.material, []);
    bins.get(part.material)!.push(g);
  });
  from.clear();
  return [...bins].map(([mat, parts]) => {
    const full = mesh(section, mat, parts.length === 1 ? parts[0]! : mergeGeometries(parts));
    full.name = mat.name || section.name;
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

export function crown(g: Group, gold: Mat, y: number, w: number, d: number, h: number) {
  frame(g, gold, y + h * 0.2, w, d, h * 0.4, h * 0.36);
  frame(g, gold, y + h * 0.56, w + 0.022, d + 0.022, h * 0.32, h * 0.48);
  for (const s of sides) {
    for (const across of [true, false]) {
      const span = across ? w : d;
      const count = Math.round(span / (h * 1.15));
      for (let i = 0; i < count; i++) {
        const u = span * ((i + 0.5) / count - 0.5);
        const p: Vec3 = across ? [u, y + h * 0.73, s * (d / 2 - 0.01)] : [s * (w / 2 - 0.01), y + h * 0.73, u];
        oval(g, gold, p, [h * 0.29, h * 0.27, h * 0.29], 8);
      }
    }
  }
}

export function panels(g: Group, gold: Mat, w: number, h: number, d: number) {
  for (const s of sides) {
    for (const across of [true, false]) {
      const span = across ? w : d;
      const face = at(g, across ? [0, h / 2, (s * d) / 2] : [(s * w) / 2, h / 2, 0]);
      face.rotation.y = across ? (s === 1 ? 0 : Math.PI) : (s * Math.PI) / 2;
      const count = Math.max(1, Math.round(span / 0.84));
      const width = (span - 0.1) / count;
      for (let j = 0; j < count; j++) {
        const field = at(face, [(j - (count - 1) / 2) * width, 0, 0]);
        box(field, gold, origin, [width - 0.036, h - 0.26, 0.053], 0.024);
        box(field, gold, [0, 0, 0.022], [width - 0.104, h - 0.34, 0.038], 0.018);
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

function poles(g: Group, gold: Mat, x: number, y: number, z: number, length: number, radius: number, offset = 0) {
  for (const s of sides) {
    rod(g, gold, [offset - length / 2, y, s * z], [offset + length / 2, y, s * z], radius, radius, 24);
    for (const end of sides) {
      ring(g, gold, [end * x, y, s * z], radius * 1.48, radius * 0.39, 'x');
      oval(g, gold, [end * x, y, s * (z - radius * 1.65)], [radius * 1.2, radius * 1.4, radius]);
      ring(g, gold, [offset + end * (length / 2 - radius), y, s * z], radius, radius * 0.22, 'x');
    }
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
/** Read a value from a list of [position, value] pairs, with smooth joins. */
function along(table: readonly (readonly [number, number])[], x: number): number {
  let i = 0;
  while (i < table.length - 2 && x > table[i + 1]![0]) i++;
  const [[x0, y0], [x1, y1]] = [table[i]!, table[i + 1]!];
  return y0 + (y1 - y0) * ease(x0, x1, x);
}

/**
 * Beaten gold for the figures (mikshah, Shemos 25:18). Soft hammer marks and
 * uneven burnish are worked out on the object itself, so they have no seam and
 * no tile. `mark` is the distance between hammer blows, in amos. The vertex
 * colour holds the darker tone that stays in the folds.
 */
function beatenGold(source: THREE.MeshStandardMaterial, mark: number): THREE.MeshStandardMaterial {
  const gold = new THREE.MeshStandardMaterial({
    name: 'Beaten gold', color: 0xf3bd4c, metalness: 0.96, roughness: 0.27, vertexColors: true,
    envMap: goldenRoom(), envMapIntensity: 0.95,
  });
  gold.userData = { ...source.userData, tileMeters: undefined };
  gold.onBeforeCompile = (shader) => {
    shader.uniforms.uMark = { value: 1 / mark };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBeaten;\nvarying vec2 vBlade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBeaten = position;\nvBlade = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vBeaten;
        varying vec2 vBlade;
        uniform float uMark;
        uniform mat3 normalMatrix;
        ${GLSL_NOISE}
        // Where this point lies in its hammer mark. Marks run softly into each other.
        vec3 tbDent(vec3 p) {
          vec3 i = floor(p), f = fract(p), sum = vec3(0.0);
          float total = 0.0;
          for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec3 c = vec3(float(x), float(y), float(z));
            float h = tbHash13(i + c);
            vec3 d = f - c - 0.15 - 0.70 * vec3(h, fract(h * 57.31), fract(h * 113.7));
            float w = exp(-9.0 * dot(d, d));
            sum += d * w;
            total += w;
          }
          return sum / max(total, 1e-5);
        }`)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `#include <roughnessmap_fragment>
        float tbFoot = length(fwidth(vBeaten)) * uMark;
        float tbNear = 1.0 - smoothstep(0.25, 0.9, tbFoot);
        float tbWorn = tbFbm3(vBeaten * uMark * 0.21);
        float tbFine = tbNoise3(vBeaten * uMark * 5.0);
        // Burnished on the crowns, matt in the folds where no tool reached.
        roughnessFactor = clamp(roughnessFactor + (tbWorn - 0.5) * 0.24 + (tbFine - 0.5) * 0.10 * tbNear
          + (1.0 - vColor.g) * 0.34 + 0.10 * (1.0 - tbNear), 0.14, 0.8);
        diffuseColor.rgb *= 0.90 + 0.20 * tbWorn;`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        if (tbNear > 0.0) {
          // The mark is in the uv: feathers above 1.5, finely smoothed faces and hands below 0.
          vec3 tbTilt = tbDent(vBeaten * uMark) * (vBlade.x < -0.5 ? 0.018 : 0.085);
          if (vBlade.x > 1.5) {
            // Barbs run from the shaft of a feather towards its tip.
            float tbAcross = (vBlade.x - 2.0) * 2.0 - 1.0;
            float tbBarb = vBlade.y * 64.0 - abs(tbAcross) * 11.0;
            float tbThin = 1.0 - smoothstep(0.7, 2.4, fwidth(tbBarb));
            vec3 tbLong = normalize(dFdx(vBeaten) * dFdy(vBlade.y) - dFdy(vBeaten) * dFdx(vBlade.y) + 1e-9);
            tbTilt = tbTilt * 0.5 + tbLong * cos(tbBarb * 3.14159) * 0.075 * tbThin;
          }
          normal = normalize(normal - normalMatrix * tbTilt * tbNear);
        }`);
  };
  gold.customProgramCacheKey = () => 'tb-beaten-gold';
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

function thinned(g: THREE.BufferGeometry, around: number, rows: number, { cols = 1, rows: step = 1, from = 2 }: Thinning): THREE.BufferGeometry {
  const keepCols = typeof cols === 'number' ? Array.from({ length: around / cols }, (_, i) => i * cols) : cols;
  const columns = [...keepCols, around];
  const lines = Array.from({ length: rows + 1 }, (_, j) => j).filter((j) => j < from || j >= rows - 1 || (j - from) % step === 0);
  const corners = lines.flatMap((j) => columns.map((i) => j * (around + 1) + i));
  const out = new THREE.BufferGeometry();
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
function modelled(
  around: number, rows: number, shape: (angle: number, v: number, out: THREE.Vector3) => number, finish: 'beaten' | 'smooth' | 'feather' = 'beaten',
  thin: Thinning = {},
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
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setIndex(index);
  radialNormals(g, around);
  return thinned(g, around, rows, thin);
}

/** A limb, lock or cord along a path, closed at both ends. `radius` gives the half-width and the half-depth. */
function limb(
  path: THREE.Vector3[], facing: THREE.Vector3, steps: number, around: number,
  radius: (t: number, angle: number) => readonly [number, number], open: (t: number, angle: number) => number = () => 1,
  { hollow = 0, smooth = false, thin = {}, twist = () => 0 }: { hollow?: number; smooth?: boolean; thin?: Thinning; twist?: (t: number) => number } = {},
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(path, false, 'centripetal');
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const along = curve.getTangent(t);
    const side = along.clone().cross(facing).normalize();
    return { p: curve.getPoint(t), side, face: side.clone().cross(along) };
  });
  return modelled(around, steps + 2, (column, v, out) => {
    const row = Math.round(v * (steps + 2)) - 1;
    const i = Math.min(steps, Math.max(0, row));
    // The columns can wind around the limb, to run along its strands.
    const angle = column + twist(i / steps);
    const f = frames[i]!;
    out.copy(f.p);
    if (hollow && row > steps) {
      // An open end, like a sleeve: the surface turns back inside.
      out.copy(frames[steps - hollow]!.p);
      return 0;
    }
    if (row < 0 || row > steps) return open(i / steps, angle) * 0.6;
    const [rx, rz] = radius(i / steps, angle);
    out.addScaledVector(f.side, Math.sin(angle) * rx).addScaledVector(f.face, Math.cos(angle) * rz);
    return open(i / steps, angle);
  }, smooth ? 'smooth' : 'beaten', { from: 1, ...thin });
}

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Hanging cloth: rounded pleats with narrow valleys, no two alike. 0 in a valley, 1 on a ridge. */
function pleat(angle: number, count: number, seed: number, y: number): number {
  const x = count * angle + seed + 1.1 * Math.sin(2 * angle + seed * 1.3) + 0.8 * Math.sin(3 * angle - seed * 2.1) + 0.7 * Math.sin(y * 7 + seed + angle);
  return Math.sqrt(0.5 + 0.5 * Math.cos(x)) * (0.80 + 0.20 * Math.sin(5 * angle + seed * 3.7));
}

/** How finely a cheruv is worked: for a visitor at its feet, or for one who sees it across the room. */
type Finish = 'close' | 'room';

/** A young face (Sukkah 5b), with calm, lowered eyes. Centre at the origin, about 0.15 high, looking along +Z. */
function faceGeometry(thin: Thinning): THREE.BufferGeometry {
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
  return modelled(120, rows, (turn, v, out) => {
    const t = turn / Math.PI > 1 ? turn / Math.PI - 2 : turn / Math.PI;
    const a = Math.PI * Math.sign(t) * Math.abs(t) ** 1.45;
    const e = v === 0 ? -Math.PI / 2 : v === 1 ? Math.PI / 2 : rise[Math.round(v * rows)]!;
    const [X, Y, Z] = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
    const x = Math.abs(X);
    const front = ease(0.10, 0.55, Z);
    let d = 0;
    let open = 1;
    if (front > 0) {
      d -= 0.115 * bell(x - 0.34, 0.20) * bell(Y - 0.03, 0.13);
      d += 0.098 * bell(x - 0.345, 0.150) * bell(Y + 0.01, 0.088);
      // The edge of the lowered lid, and the crease above it.
      const span = Math.exp(-(((x - 0.345) / 0.135) ** 4));
      const lash = bell(Y + 0.062 - 1.3 * (x - 0.345) ** 2, 0.016) * span;
      const crease = bell(Y - 0.072 + 1.5 * (x - 0.335) ** 2, 0.014) * span;
      d -= 0.036 * lash + 0.024 * crease;
      d += 0.050 * bell(Y - 0.185 + 0.55 * (x - 0.30) ** 2, 0.050) * Math.exp(-(((x - 0.34) / 0.25) ** 4));
      const n = clamp01((0.15 - Y) / 0.46);
      const bridge = ease(0.34, 0.06, Y) * ease(-0.365, -0.300, Y);
      d += (0.065 + 0.185 * n ** 1.4) * bell(x, 0.058 + 0.038 * n) * bridge;
      d += 0.052 * bell(x - 0.095, 0.042) * bell(Y + 0.285, 0.040);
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
      d += 0.105 * bell(x, 0.20) * bell(Y + 0.80, 0.135);
      d += 0.050 * bell(x - 0.44, 0.20) * bell(Y + 0.20, 0.20);
      open = 1 - 0.75 * lash - 0.55 * crease - 0.85 * gap - 0.8 * nostril
        - 0.30 * bell(x - 0.13, 0.05) * bell(Y - 0.05, 0.09) - 0.2 * bell(Y + 0.645, 0.034) * bell(x, 0.14);
    }
    const jaw = Y < 0 ? 1 - 0.30 * (-Y) ** 1.7 : 1 - 0.03 * Y;
    // Flatter than a ball in front, rounder at the back.
    const depth = Z > 0 ? Math.sqrt(Math.max(0, 1 - (X * X + Y * Y) ** 1.35)) : Z;
    out.set(X * 0.0555 * jaw, Y * 0.0760, (Z > 0 ? depth * 0.0575 : depth * 0.0650) + d * front * 0.0600);
    return open;
  }, 'smooth', thin);
}

/** Locks of curly hair that start at the crown, frame the face and fall to the shoulders. */
function hairGeometry(rand: () => number, finish: Finish): THREE.BufferGeometry[] {
  const strands = finish === 'close' ? 4 : 3;
  const parts = [modelled(40, 22, (a, v, out) => {
    const e = (v - 0.5) * Math.PI;
    // Set back at the front, so that the forehead stays clear.
    const c = Math.cos(e) * (1 + 0.02 * Math.sin(a * 13 + e * 4));
    out.set(Math.sin(a) * c * 0.0575, 0.006 + Math.sin(e) * 0.0745, -0.013 + Math.cos(a) * c * 0.0600);
    return 0.35;
  }, 'beaten', { cols: 2, rows: 2 })];
  const lock = (turn: number, from: number, to: number, thick: number, lift: number) => {
    const [phase, wave] = [rand() * tau, 0.75 + rand() * 0.5];
    const hand = rand() < 0.5 ? 1 : -1;
    const steps = 30;
    const ahead = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < 1.1 ? 0.45 : 1;
    const path = Array.from({ length: 14 }, (_, i) => {
      const t = i / 13;
      const e = from + (to - from) * t;
      const swing = ahead * (0.06 + 0.17 * t) * Math.sin(t * 12 * wave + phase);
      const a = turn + swing / Math.max(0.35, Math.cos(Math.min(e, 1.2)));
      // Past the side of the head the hair hangs straight down.
      const over = Math.max(0, -0.30 - e);
      const reach = over ? Math.cos(0.30) * (1 - 0.16 * over) : Math.cos(e);
      const y = over ? -Math.sin(0.30) - over * 1.02 : Math.sin(e);
      const r = 1 + lift + 0.060 * Math.sin(t * 12 * wave + phase + 1.6);
      // The end winds up into a curl.
      const curl = ease(0.45, 1, t) * 0.0090;
      const w = t * 20 * hand + phase;
      return v3(
        Math.sin(a) * reach * 0.0600 * r + Math.cos(a) * Math.cos(w) * curl,
        0.006 + y * 0.0765 * r + Math.sin(w) * curl * 0.7,
        -0.008 + Math.cos(a) * reach * 0.0640 * r - Math.sin(a) * Math.cos(w) * curl,
      );
    });
    const facing = v3(Math.sin(turn) * 0.9, 0.45, Math.cos(turn) * 0.9).normalize();
    const twist = hand * (7 + rand() * 4);
    parts.push(limb(path, facing, steps, strands * 4, (t, a) => {
      const strand = 1 + 0.24 * Math.cos(strands * a + twist * t + phase);
      const r = thick * strand * Math.sqrt(clamp01(t * 9 + 0.25)) * Math.sqrt(clamp01((1 - t) * 4.5 + 0.03));
      return [r, r * 0.85];
    }, (t, a) => 0.50 + 0.50 * Math.cos(strands * a + twist * t + phase), {
      // Two columns for each strand, one on either side of its ridge.
      thin: { cols: 2, rows: finish === 'close' ? 3 : 5 },
      twist: (t) => (Math.PI / 4 - twist * t - phase) / strands,
    }));
  };
  for (let i = 0; i < 38; i++) {
    const a = (i / 38) * tau + (rand() - 0.5) * 0.12;
    const away = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    const to = away < 0.55 ? 0.50 + 0.16 * away : away < 1.05 ? 0.56 - 1.5 * (away - 0.55) : -1.05 - 0.35 * rand();
    lock(a, 1.36, to, 0.0082, 0.02);
  }
  for (let i = 0; i < 40; i++) {
    const a = ((i + 0.5) / 40) * tau + (rand() - 0.5) * 0.14;
    const away = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    const to = away < 0.60 ? 0.55 + 0.1 * rand() : away < 1.15 ? -0.15 - 0.9 * (away - 0.60) : -1.30 - 0.40 * rand();
    lock(a, 0.98 + 0.2 * rand(), to, 0.0070, 0.08);
  }
  return parts;
}

/** A sandalled foot that points along +Z, with its heel near the origin. */
function footParts(s: number): THREE.BufferGeometry[] {
  const outline = (z: number) => 0.0165 + 0.0085 * ease(-0.02, 0.075, z) - 0.002 * bell(z - 0.03, 0.02);
  const parts = [
    modelled(28, 18, (a, v, out) => {
      const z = -0.026 + 0.112 * v;
      const round = Math.sqrt(clamp01(1 - (2 * v - 1) ** 6));
      const top = 0.044 * (1 - ease(-0.005, 0.078, z)) + 0.0135;
      const [c, sn] = [Math.cos(a), Math.sin(a)];
      // Around +Z the angle runs from the top (cos = 1) to the sole.
      out.set(sn * outline(z) * round + s * 0.004 * ease(0.02, 0.09, z), 0.008 + Math.max(0, c) ** 0.85 * top * round, z);
      out.x *= -1;
      return 0.85 + 0.15 * c;
    }, 'beaten', { cols: 2, rows: 3 }),
    // The sole of the sandal, a little wider than the foot.
    modelled(20, 3, (a, v, out) => {
      const z = 0.034 + 0.068 * Math.cos(a);
      const r = v === 0 || v === 1 ? 0 : 1;
      out.set(Math.sin(a) * (outline(z) + 0.0045) * r, v < 0.5 ? 0.0005 : 0.0085, r ? z : 0.034);
      return 0.7;
    }),
  ];
  for (let i = 0; i < 5; i++) {
    const x = s * (-0.0185 + 0.0092 * i);
    const size = [0.0070, 0.0056, 0.0053, 0.0049, 0.0045][i]!;
    const z = 0.083 - 0.0042 * i - (i === 0 ? 0.002 : 0);
    parts.push(limb([v3(x * 0.92, 0.0150, z - 0.012), v3(x, 0.0158, z + 0.002), v3(x * 1.02, 0.0125, z + 0.012)], up, 5, 6, (t) => {
      const r = size * Math.sqrt(clamp01(1 - ((t - 0.45) / 0.56) ** 4));
      return [r, r * 0.86];
    }, (_, a) => 0.6 + 0.4 * Math.cos(a)));
  }
  const strap = (points: THREE.Vector3[]) =>
    parts.push(limb(points, up, 8, 4, () => [0.0042, 0.0016], () => 0.8));
  const bridge = (z0: number, z1: number, h: number) => {
    const w = outline((z0 + z1) / 2) + 0.0015;
    strap([v3(-w, 0.008, z0), v3(-w * 0.72, h * 0.80, z0 * 0.7 + z1 * 0.3), v3(0, h, (z0 + z1) / 2), v3(w * 0.72, h * 0.80, z1 * 0.7 + z0 * 0.3), v3(w, 0.008, z1)]);
  };
  bridge(0.060, 0.052, 0.0315);
  bridge(0.018, 0.048, 0.0410);
  bridge(0.048, 0.018, 0.0410);
  return parts;
}

// Both pairs use the same carved figure in unit height, facing local +Z.
function figure(g: Group, gold: Mat, height: number, yaw: number, bow: number, seed: number, finish: Finish) {
  const close = finish === 'close';
  const rand = seededRandom(seed);
  const root = at(g, origin);
  root.scale.setScalar(height);
  root.rotation.y = yaw;
  const base = 0.036;
  // A low plinth with two worked edges, beaten from the same gold.
  mesh(root, gold, modelled(72, 12, (a, v, out) => {
    const row = Math.round(v * 12);
    const [r, y] = ([[0, 0], [1, 0], [1, 0.004], [0.995, 0.013], [0.972, 0.0165], [0.945, 0.0172], [0.938, 0.020], [0.935, 0.027],
      [0.925, 0.0325], [0.905, 0.0352], [0.86, base], [0.5, base], [0, base]] as const)[row]!;
    // Between an ellipse and a rectangle.
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const k = r / (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** 0.2;
    out.set(s * k * 0.172, y, 0.012 + c * k * 0.142);
    return row === 4 || row === 5 ? 0.45 : 1;
  }, 'beaten', { cols: 2 }));
  const body = at(root, [0, base, 0]);
  body.scale.setScalar(0.955);
  const add = (geometry: THREE.BufferGeometry, parent = body, p: Vec3 = origin) => mesh(parent, gold, geometry, p);

  // Weight rests on one leg. The other knee bends forward under the cloth.
  for (const s of sides) {
    const foot = at(body, [s * 0.047, 0, s > 0 ? 0.046 : 0.012]);
    foot.rotation.y = s * (s > 0 ? 0.20 : 0.13);
    for (const part of footParts(s)) add(part, foot);
    add(limb([v3(s * 0.047, 0.030, s > 0 ? 0.044 : 0.010), v3(s * 0.047, 0.07, s > 0 ? 0.038 : 0.002), v3(s * 0.048, 0.16, s > 0 ? 0.03 : 0)],
      v3(0, 0, 1), 3, 8, (t) => [0.0155 + 0.010 * t, 0.0165 + 0.012 * t]));
  }

  // The long robe. Its pleats are gathered at the belt and open towards the hem.
  add(modelled(168, 52, (a, v, out) => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const row = Math.round(v * 52);
    const y = 0.050 + 0.575 * clamp01((row - 2) / 50);
    const open = 1 - (y - 0.05) / 0.575;
    const knee = bell((a > Math.PI ? a - tau : a) - 0.46, 0.36) * bell(y - 0.30, 0.11);
    const shin = bell((a > Math.PI ? a - tau : a) - 0.50, 0.30) * (1 - ease(0.30, 0.42, y));
    const deep = (0.0075 + 0.026 * open ** 0.8) * (1 - 0.75 * Math.max(knee, shin * 0.8));
    const fold = pleat(a, 15, seed, y) * 0.78 + pleat(a, 31, seed + 4, y) * 0.22;
    const inside = row < 2 ? (row === 0 ? 0 : 0.86) : 1;
    const rx = along([[0.05, 0.130], [0.28, 0.112], [0.48, 0.102], [0.625, 0.076]], y) + (fold - 0.65) * deep;
    const rz = along([[0.05, 0.102], [0.28, 0.090], [0.47, 0.084], [0.625, 0.060]], y) + (fold - 0.65) * deep + knee * 0.030 + shin * 0.012;
    const hem = row < 3 ? 0.0045 * Math.sin(3 * a + seed) + 0.004 * fold : 0;
    out.set(s * rx * inside, (row < 2 ? 0.058 : y) - hem, 0.004 + c * rz * inside);
    return row < 2 ? 0 : 0.18 + 0.95 * fold + knee * 0.4;
  }, 'beaten', { cols: 2, rows: close ? 2 : 4, from: 4 }));
  // Above the belt the cloth swells a little and hangs from the shoulders.
  add(modelled(152, 46, (a, v, out) => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const row = Math.round(v * 46);
    const y = 0.596 + 0.244 * clamp01((row - 2) / 44);
    const blouse = bell(y - 0.655, 0.030);
    const fold = pleat(a, 13, seed + 9, y) * 0.8 + pleat(a, 29, seed + 2, y) * 0.2;
    const chest = ease(0.66, 0.74, y) * (1 - ease(0.79, 0.83, y));
    const frontal = ease(0.2, 0.85, c);
    // Across the chest the cloth falls in shallow curves from shoulder to shoulder.
    const sag = Math.sin((y - 0.11 * s * s) * 225) * chest * frontal;
    const deep = 0.0042 + 0.0060 * blouse + 0.0030 * chest;
    const inside = row === 0 ? 0.55 : row === 1 ? 0.88 : 1;
    const rx = along([[0.596, 0.076], [0.622, 0.0800], [0.652, 0.0960], [0.745, 0.1090], [0.792, 0.1040], [0.820, 0.066], [0.840, 0.034]], y);
    const rz = along([[0.596, 0.058], [0.622, 0.0620], [0.652, 0.0770], [0.745, 0.0770], [0.792, 0.0600], [0.820, 0.046], [0.840, 0.032]], y);
    const out2 = (fold - 0.62) * deep + sag * 0.0030;
    out.set(s * (rx + out2) * inside, y, (0.004 - 0.006 * ease(0.70, 0.84, y)) + c * (rz + out2) * inside);
    return row < 2 ? 0 : 0.30 + 0.85 * fold + 0.25 * sag + chest * 0.3 - 0.5 * bell(y - 0.622, 0.010);
  }, 'beaten', { cols: close ? 2 : 4, rows: close ? 1 : 2 }));
  // Belt of three cords, with its ends falling in front (Shemos 28:39 has the priests' belt; this is plain).
  for (let k = 0; k < 3; k++) {
    add(modelled(6, close ? 48 : 30, (a, v, out) => {
      const w = v * tau;
      const [rx, rz] = [0.0865, 0.0680];
      const r = 0.0046 * (1 + 0.16 * Math.sin(2 * a + w * 46));
      out.set(Math.sin(w) * (rx + r * Math.cos(a)), 0.613 + k * 0.0078 + r * Math.sin(a), 0.004 + Math.cos(w) * (rz + r * Math.cos(a)));
      return 0.65 + 0.35 * Math.cos(a);
    }));
  }
  for (const s of sides) {
    add(limb([v3(s * 0.006, 0.618, 0.078), v3(s * 0.013, 0.585, 0.088), v3(s * 0.018, 0.52, 0.104), v3(s * 0.016, 0.415 + s * 0.012, 0.121)],
      v3(0, 0, 1), 14, 6, (t, a) => {
        const r = t > 0.86 ? 0.0065 + 0.004 * (t - 0.86) / 0.14 : 0.0048;
        return [r * (1 + 0.12 * Math.sin(2 * a + t * 60)), r * 0.7];
      }, (t) => (t > 0.83 && t < 0.88 ? 0.4 : 0.95)));
  }

  for (const s of sides) {
    const shoulder = v3(s * 0.086, 0.792, -0.004);
    const elbow = v3(s * 0.137, 0.628, 0.006);
    const wrist = v3(s * 0.036, 0.606, 0.104);
    // A wide sleeve with folds that gather at the bend of the arm.
    add(limb([shoulder, v3(s * 0.114, 0.755, -0.002), v3(s * 0.132, 0.690, 0), elbow, v3(s * 0.112, 0.604, 0.048), v3(s * 0.088, 0.596, 0.072)],
      v3(s * 0.3, 0.25, 1).normalize(), 40, 40, (t, a) => {
        const f = pleat(a, 7, seed + s * 3 + 5, t * 1.4);
        const bend = 1 - 0.6 * bell(t - 0.58, 0.12);
        const r = (0.026 + 0.018 * ease(0, 0.16, t) + 0.010 * ease(0.65, 1, t)) * (1 + (f - 0.65) * 0.22 * bend)
          + 0.0028 * Math.sin(t * 62 + 3 * Math.sin(a + 1)) * bell(t - 0.58, 0.16);
        return [r, r * 0.94];
      }, (t, a) => 0.32 + 0.85 * pleat(a, 7, seed + s * 3 + 5, t * 1.4), { hollow: 9, thin: { cols: 2, rows: close ? 2 : 3 } }));
    const palm = v3(s * 0.012, 0.606 + (s > 0 ? 0.004 : -0.002), s > 0 ? 0.130 : 0.116);
    add(limb([v3(s * 0.112, 0.609, 0.046), wrist.clone().lerp(v3(s * 0.112, 0.609, 0.046), 0.4), wrist, palm], up, close ? 10 : 7, close ? 10 : 8, (t) => {
      const hand = ease(0.74, 0.92, t);
      const r = 0.0185 - 0.0065 * ease(0, 0.72, t);
      const end = Math.sqrt(clamp01((1 - t) * 9 + 0.12));
      return [(r + 0.0050 * hand) * end, (r - 0.0040 * hand) * end];
    }, undefined, { smooth: true }));
    // One hand rests on the other, as a servant stands before his master (Shabbos 10a).
    for (let i = 0; i < 4; i++) {
      const y = 0.0115 - 0.0078 * i;
      const len = [0.030, 0.034, 0.032, 0.026][i]!;
      add(limb([
        palm.clone().add(v3(s * 0.004, y, 0.003)),
        palm.clone().add(v3(-s * (0.010 + len * 0.25), y * 1.02, 0.006)),
        palm.clone().add(v3(-s * (0.010 + len * 0.65), y * 1.04, 0.002)),
        palm.clone().add(v3(-s * (0.010 + len), y * 1.04, -0.008)),
      ], v3(0, 0, 1), close ? 8 : 5, close ? 6 : 4, (t) => {
        const r = (0.0047 - 0.0010 * t) * (1 + 0.10 * bell(t - 0.42, 0.06) + 0.08 * bell(t - 0.72, 0.05)) * Math.sqrt(clamp01((1 - t) * 8 + 0.06));
        return [r, r];
      }, (_, a) => 0.55 + 0.45 * Math.cos(a), { smooth: true }));
    }
    add(limb([palm.clone().add(v3(s * 0.012, 0.010, 0)), palm.clone().add(v3(s * 0.003, 0.020, 0.003)), palm.clone().add(v3(-s * 0.010, 0.023, 0.004))],
      v3(0, 0, 1), 5, 6, (t) => { const r = 0.0056 * Math.sqrt(clamp01((1 - t) * 6 + 0.08)); return [r, r]; }, undefined, { smooth: true }));
  }

  // Neck, with the neckline of the robe around it.
  add(limb([v3(0, 0.79, -0.004), v3(0, 0.84, -0.002), v3(0, 0.895, 0.004 + 0.012 * bow)], v3(0, 0, 1), 6, 16,
    (t) => { const r = 0.040 - 0.0125 * ease(0, 0.5, t); return [r, r * 0.98]; }, (t) => 0.55 + 0.45 * ease(0.1, 0.5, t), { smooth: true }));
  add(modelled(6, close ? 36 : 24, (a, v, out) => {
    const w = v * tau;
    const r = 0.0042;
    out.set(Math.sin(w) * (0.0455 + r * Math.cos(a)), 0.828 - 0.016 * Math.max(0, Math.cos(w)) + r * Math.sin(a), 0.001 + Math.cos(w) * (0.0420 + r * Math.cos(a)));
    return 0.6 + 0.4 * Math.cos(a);
  }));
  const head = at(body, [0, 0.872, 0.006]);
  head.rotation.x = bow;
  const skull = at(head, [0, 0.054, 0.010]);
  add(faceGeometry({ cols: close ? 2 : 3, rows: close ? 2 : 3 }), skull);
  for (const part of hairGeometry(rand, finish)) add(part, skull);
}

/** One feather from `a` to `b`: a shaft, a shallow arch on each side of it, and a rounded tip. */
function feather(
  g: Group, gold: Mat, a: THREE.Vector3, b: THREE.Vector3, bend: THREE.Vector3, width: number, normal: THREE.Vector3, roll: number, long: boolean, finish: Finish,
) {
  const knee = a.clone().lerp(b, 0.5).add(bend);
  const [steps, across] = [long ? 12 : 7, 12];
  const close = finish === 'close';
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    // Closer together at the tip, to round it.
    const t = 1 - (1 - i / steps) ** 1.7;
    const p = a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(knee, 2 * t * (1 - t)).addScaledVector(b, t * t);
    const dir = knee.clone().sub(a).multiplyScalar(1 - t).addScaledVector(b.clone().sub(knee), t).normalize();
    const side = dir.clone().cross(normal).normalize().applyAxisAngle(dir, roll);
    return { p, side, face: side.clone().cross(dir), t };
  });
  mesh(g, gold, modelled(across, steps, (angle, v, out) => {
    const { p, side, face, t } = frames[Math.round(v * steps)]!;
    const x = Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** 1.25;
    const z = Math.cos(angle);
    const tip = Math.sqrt(clamp01(1 - (Math.max(0, t - 0.74) / 0.26) ** 2));
    const w = width * (0.34 + 0.66 * ease(0, 0.3, t)) * tip;
    const shaft = width * 0.13 * Math.exp(-((x / 0.2) ** 2)) * (1 - 0.65 * t) * tip;
    out.copy(p).addScaledVector(side, x * w).addScaledVector(face, -0.34 * w * x * x + Math.sign(z) * (shaft + width * 0.035 * Math.sqrt(Math.abs(z)) * tip));
    return 0.24 + 0.42 * t + 0.40 * Math.exp(-((x / 0.3) ** 2)) + 0.28 * Math.abs(x) * ease(0.3, 0.7, t) - 0.45 * (1 - ease(0, 0.42, t));
  }, 'feather', {
    // Column 0 is the shaft, 3 and 9 are the edges, and 6 is the shaft on the back. The short
    // feathers lie on the long ones, so only those need a modelled back.
    cols: long ? (close ? 1 : [0, 1, 3, 4, 6, 8, 9, 11]) : close ? [0, 1, 3, 6, 9, 11] : [0, 3, 6, 9],
    rows: 2,
    from: 0,
  }));
}

/**
 * A wing, spread along `bone` from the shoulder to the last joint. The long
 * feathers end on `edge`, which leads to the wing tip. Rows of shorter feathers
 * cover their roots on both faces, like tiles.
 */
function wing(g: Group, gold: Mat, bone: Vec3[], edge: Vec3[], front: THREE.Vector3, thick: number, seed: number, finish: Finish) {
  const rand = seededRandom(seed);
  const spline = (p: Vec3[]) => new THREE.CatmullRomCurve3(p.map(vec), false, 'centripetal');
  const [arm, rim] = [spline(bone), spline(edge)];
  const [armLength, rimLength] = [arm.getLength(), rim.getLength()];
  const put = (count: number, reach: number, lift: number, width: number, long: boolean, face: number) => {
    for (let i = 0; i < count; i++) {
      const f = i / (count - 1);
      // The last feathers spring together from the hand of the wing.
      const root = arm.getPointAt(clamp01(0.05 + 0.93 * f ** 0.88));
      const flow = arm.getTangentAt(clamp01(0.05 + 0.93 * f ** 0.88));
      const last = i === count - 1 && reach === 1;
      const end = root.clone().lerp(rim.getPointAt(f), last ? 1 : reach * (0.965 + 0.05 * rand()));
      const length = root.distanceTo(end);
      const off = front.clone().multiplyScalar(face * lift * thick);
      root.add(off);
      if (reach < 1) end.addScaledVector(front, face * lift * thick * 0.55);
      const bend = flow.multiplyScalar(length * 0.13).addScaledVector(front, (face || 1) * length * 0.035);
      feather(g, gold, root, end, bend, width * (0.94 + 0.12 * rand()), face < 0 ? front.clone().negate() : front, 0.21 * (face || 1), long, finish);
    }
  };
  put(27, 1, 0, (rimLength / 27) * 0.92, true, 0);
  for (const face of sides) {
    put(24, 0.56, 0.45, (rimLength / 24) * 0.66, false, face);
    put(26, 0.39, 0.75, (armLength / 26) * 1.10, false, face);
    put(30, 0.25, 0.95, (armLength / 30) * 1.05, false, face);
    put(34, 0.14, 1.05, (armLength / 34) * 1.0, false, face);
  }
  // The bone itself, thick at the shoulder.
  mesh(g, gold, limb(bone.map(vec), front, 30, finish === 'close' ? 10 : 6, (t, a) => {
    const r = thick * (1.25 - 0.65 * t) * Math.sqrt(clamp01(t * 14 + 0.2)) * Math.sqrt(clamp01((1 - t) * 12 + 0.08)) * (1 + 0.07 * Math.sin(t * 150 + 2 * a));
    return [r, r * 1.05];
  }, (t, a) => 0.7 + 0.3 * Math.sin(t * 150 + 2 * a)));
}

const FINISHES = ['close', 'room'] as const;

function cheruvim({ m, section, versions }: Workshop) {
  const small = beatenGold(m.pureGold, 0.021);
  ARON.cheruvim.forEach((c, i) => {
    const g = section('Kapores cheruv', 'aron_habris', c.position);
    const s = -Math.sign(c.position[2]);
    versions(g, [0, 0.0014], (g, j) => {
      const finish = FINISHES[j]!;
      figure(g, small, c.size[1], s > 0 ? 0 : Math.PI, 0.5, 11 + i * 6, finish);
      for (const k of sides) {
        // The wings rise behind the back and spread over the Kapores, with ten
        // tefachim of clear space below them (Shemos 25:20, Sukkah 5b).
        wing(g, small,
          [[k * 0.07, 1.10, -s * 0.10], [k * 0.19, 1.36, -s * 0.30], [k * 0.27, 1.70, -s * 0.31], [k * 0.28, 1.89, -s * 0.06], [k * 0.25, 1.91, s * 0.28]],
          [[k * 0.15, 0.50, -s * 0.27], [k * 0.23, 0.92, -s * 0.24], [k * 0.28, 1.36, -s * 0.17], [k * 0.29, 1.672, s * 0.06], [k * 0.26, 1.685, s * 0.45], [k * 0.19, 1.68, s * 0.88]],
          v3(k, 0, 0), 0.026, 50 + i * 2 + k, finish);
      }
    });
  });
  const large = beatenGold(m.pureGold, 0.10);
  ARON.solomonCheruvim.forEach((c, i) => {
    const olivewood = () => section('Olivewood cheruv', 'solomon_cheruvim', c.position);
    versions(olivewood(), [0, 0.0024], (g, v) => figure(g, large, c.size[1], Math.PI / 2, 0.06, 23 + i * 6, FINISHES[v]!));
    // A wing spans half of the room. On its own, it does not bring the figure with it into every view.
    c.wingTips.forEach((target, j) => {
      // Five amos to each tip: one touches the wall and one the other cheruv (I Melachim 6:24-27).
      const [dx, dy, dz] = vec(target).sub(vec(c.position)).toArray();
      const s = Math.sign(dz);
      versions(olivewood(), [0, 0.0024], (g, v) => wing(g, large,
        [[-0.45, 7.2, s * 0.45], [-0.30, 8.35, s * 1.05], [0.15, 9.25, s * 2.0], [0.85, 9.35, s * 3.1], [1.45, 8.95, s * 4.0]],
        [[-0.30, 3.1, s * 0.95], [0.10, 3.35, s * 1.75], [0.75, 4.35, s * 2.9], [1.45, 6.0, s * 4.1], [dx, dy, dz]],
        v3(1, 0, -s * 0.30).normalize(), 0.15, 70 + i * 2 + j, FINISHES[v]!));
    });
  });
}

function ark(w: Workshop) {
  const { m, section } = w;
  const gold = m.pureGold;
  const g = section('Aron HaBris', 'aron_habris', ARON.position);
  const [x, y, z] = ARON.size;
  const acacia = m.lebanonCedar.clone();
  acacia.name = 'Acacia core';
  acacia.color.set(COLORS.acacia);
  box(g, gold, [0, 0.06, 0], [x, 0.12, z], 0.018);
  for (const [i, mat] of [gold, acacia, gold].entries()) {
    frame(g, mat, mid(0.12, y), x - i * 0.032, z - i * 0.032, y - 0.12, 0.016);
  }
  panels(g, gold, x, y, z);
  poles(
    g,
    gold,
    0.61,
    ARON.poles[0].position[1] - ARON.position[1] + 0.05,
    Math.abs(ARON.poles[0].position[2]),
    ARON.poles[0].size[0],
    0.05,
    ARON.poles[0].position[0] - ARON.position[0],
  );
  crown(g, gold, y - 0.06, x + 0.09, z + 0.09, 0.108);
  const lid = section('Kapores', 'aron_habris', ARON.kapores.position);
  box(lid, gold, [0, hand / 2, 0], ARON.kapores.size, 0.026);
  frame(lid, gold, 0.11, x + 0.012, z + 0.012, 0.025, 0.018);
  cheruvim(w);

  // The chosen inside-scroll reading places the ledge beside the Luchos.
  const contents = section('Luchos and Sefer Torah', 'aron_habris');
  for (const tablet of ARON.luchos) {
    const [a, b, c] = tablet.position;
    box(contents, m.jerusalemLimestone, [a, b + tablet.size[1] / 2, c], tablet.size, 0.014);
  }
  const scroll = at(contents, ARON.seferTorah.position);
  box(scroll, gold, [0, 0.012, 0], [0.3, 0.024, 1.17], 0.006);
  const vellum = finish(0xffe9bf);
  box(scroll, vellum, [0, 0.114, 0], [0.16, 0.008, 0.87]);
  for (const s of sides) {
    const a = s * 0.073;
    rod(scroll, acacia, [a, 0.11, -0.575], [a, 0.11, 0.575], 0.018);
    rod(scroll, vellum, [a, 0.11, -0.432], [a, 0.11, 0.432], 0.069, 0.069, 32);
    for (const k of sides) {
      rod(scroll, gold, [a, 0.11, k * 0.433], [a, 0.11, k * 0.46], 0.076, 0.076, 24);
      oval(scroll, gold, [a, 0.11, k * 0.55], [0.032, 0.032, 0.025]);
    }
  }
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
    72,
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
  );
  for (const s of sides) ring(jar, gold, [s * 0.241, 0.59, 0], 0.089, 0.014, 'z');
  const staff = section('Mateh Aharon', 'aron_habris', ARON.matehAharon.position);
  const wood = finish(COLORS.olivewood),
    pink = finish(0xffd9d4);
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
}

function scoop(g: Group, gold: Mat, length: number, width: number) {
  const l = length * 0.44;
  box(g, gold, [0, 0.012, (l - length) / 2], [width, 0.024, l], 0.009);
  for (const s of sides) box(g, gold, [s * (width / 2 - 0.008), 0.044, (l - length) / 2], [0.016, 0.088, l], 0.006);
  box(g, gold, [0, 0.044, l - length / 2], [width, 0.088, 0.018], 0.005);
  rod(g, gold, [0, 0.044, l - length / 2], [0, 0.044, length / 2], 0.021, 0.016);
  ring(g, gold, [0, 0.044, length / 2 - 0.022], 0.024, 0.008);
}

/** One pair of branches for each entry of MENORAH.branches, as a path from the knop on the shaft to the seat of its lamp. */
export type BranchPath = (arm: { start: Vec3; end: Vec3 }) => THREE.Curve<THREE.Vector3>;

/** The lampstand with its lamps. Without `path` the branches are straight, as the Rambam drew them. */
export function buildLampstand({ m, section, effect }: Workshop, path?: BranchPath) {
  const gold = m.pureGold;
  const bent = path && MENORAH.branches.map(path);
  // Cast from one piece of gold (Shemos 25:36), and drawn as one.
  const menorah = section('Menorah', 'menorah');
  const g = at(menorah, MENORAH.position);
  const base = 3 * hand;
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
    );
    oval(leg, gold, [0, 0.068, 0.316], [0.085, 0.062, 0.071]);
    for (const i of [-1, 0, 1]) oval(leg, gold, [0.043 * i, 0.032, 0.361], [0.026, 0.032, 0.038]);
  });
  turned(
    g,
    gold,
    origin,
    [
      [0, 0.14],
      [0.175, 0.164],
      [0.24, 0.223],
      [0.25, 0.252],
      [0.178, 0.31],
      [0.092, 0.363],
      [0.064, 0.45],
      [0.049, base],
      [0, base],
    ],
    72,
    12,
  );
  rod(g, gold, [0, base, 0], [0, MENORAH.height, 0], 0.043, 0.033, 28);
  const stems = at(menorah, origin);
  for (const curve of bent ?? []) {
    const steps = 72;
    const geo = new THREE.TubeGeometry(curve, steps, 1, 20);
    const pos = geo.getAttribute('position');
    const p = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const f = Math.floor(i / 21) / steps;
      const center = curve.getPointAt(f);
      p.fromBufferAttribute(pos, i)
        .sub(center)
        .multiplyScalar(0.033 - 0.007 * f)
        .add(center);
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    mesh(stems, gold, geo);
  }
  for (const arm of bent ? [] : MENORAH.branches) {
    const stem = rod(stems, gold, arm.start, arm.end, 0.033, 0.026, 24);
    // Cut the diagonal's top end level with its lamp seat.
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
  // Gevi’im
  const cups = at(menorah, origin);
  MENORAH.goblets.forEach((p, i) => {
    const cup = socket(cups, p, i - 4, [0.46, 0.58, 0.7]);
    if (!i) cup.scale.y = 0.53;
    turned(
      cup,
      gold,
      origin,
      [
        [0.028, -0.046],
        [0.078, -0.046],
        [0.082, -0.037],
        [0.078, -0.03],
        [0.061, -0.009],
        [0.047, 0.025],
        [0.04, 0.048],
        [0.025, 0.048],
      ],
      48,
      12,
    );
  });
  // Kaftorim
  const knobs = at(menorah, origin);
  MENORAH.knops.forEach((p, i) => {
    const knob = socket(knobs, p, i - 5, [0.81]);
    const r = i < 5 ? 0.082 : 0.062;
    if (!i) knob.scale.y = 0.39;
    oval(knob, gold, origin, [r, r, r], 24);
    ring(knob, gold, origin, r, 0.005);
  });
  // Perachim
  const flowers = at(menorah, origin);
  MENORAH.flowers.forEach((p, i) => {
    const calyx = socket(flowers, p, i - 3, [0.92]);
    if (i === 0) calyx.scale.setScalar(1.54);
    if (i === 1) calyx.scale.y = 0.4;
    turned(
      calyx,
      gold,
      origin,
      [
        [0.031, -0.054],
        [0.056, -0.025],
        [0.065, 0.014],
        [0.032, 0.032],
      ],
      24,
    );
    around(calyx, 6, (petal) => {
      oval(petal, gold, [0, 0.006, 0.059], [0.029, 0.066, 0.014]).rotateX(0.62);
      oval(petal, gold, [0, 0.057, 0.093], [0.02, 0.031, 0.01]).rotateX(1.16);
    });
    // Fit the tilted petals under the horizontal seat without moving their centres.
    if (i >= 2) {
      const reach = new THREE.Box3().setFromObject(calyx, true).max.y - calyx.position.y;
      const clearance = MENORAH.position[1] + MENORAH.height - calyx.position.y;
      calyx.scale.setScalar(Math.min(1, clearance / reach));
    }
  });
  const oil = new THREE.MeshPhysicalMaterial({
    color: 0xffb329,
    transparent: true,
    opacity: 0.81,
    roughness: 0.085,
    clearcoat: 1,
    ior: 1.47,
  });
  const wick = finish(0x31201a);
  MENORAH.lamps.forEach((p, i) => {
    const lamp = at(menorah, p);
    const dz = Math.sign(3 - i),
      dx = dz ? 0 : -1;
    lamp.rotation.y = Math.atan2(dx, dz);
    turned(
      lamp,
      gold,
      origin,
      [
        [0, -0.022],
        [0.073, -0.022],
        [0.082, 0],
        [0.082, 0.019],
        [0.128, 0.046],
        [0.149, 0.096],
        [0.15, 0.123],
        [0.139, 0.124],
        [0.131, 0.077],
        [0.083, 0.041],
        [0, 0.041],
      ],
      56,
    );
    ring(lamp, gold, [0, 0.119, 0], 0.147, 0.009);
    oval(lamp, oil, [0, 0.103, 0], [0.138, 0.012, 0.138], 24);
    for (const s of sides)
      tube(
        lamp,
        gold,
        [
          [s * 0.063, 0.08, 0.105],
          [s * 0.042, 0.109, 0.158],
          [s * 0.015, 0.14, 0.186],
        ],
        0.018,
        10,
      );
    tube(
      lamp,
      wick,
      [
        [0, 0.109, 0.06],
        [0, 0.138, 0.14],
        [0, 0.178, 0.18],
      ],
      0.011,
      10,
    );
    const flame = createMenorahFlame(0.86, { seed: i + 1, light: true, lean: [dx * 0.12, dz * 0.12] });
    effect(flame, [p[0] + dx * 0.18, p[1] + 0.178, p[2] + dz * 0.18], 3.4);
  });
}

/** The stone with three steps in front of the Menorah, and the tools that rest on it. */
function menorahSteps({ m, section }: Workshop) {
  const gold = m.pureGold;
  const stairs = section('Even HaMa’alos', 'menorah');
  MENORAH.evenHamaalos.forEach((step) => slab(stairs, m.avneiShish, step, 0.014));
  const tongs = at(stairs, MENORAH.tongs.position);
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
  scoop(at(stairs, MENORAH.scoop.position), gold, 0.55, 0.22);
  const kuz = at(stairs, [-97.25, 9.9, 6.69]);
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
    56,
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
}

function table(parent: Group, mat: Mat, item: Item, turnedLegs: boolean, drain = false) {
  const g = at(parent, item.position);
  const [w, h, d] = item.size;
  const top = drain ? h - 0.045 : h;
  box(g, mat, [0, top - 0.081, 0], [w, 0.162, d], 0.023);
  frame(g, mat, top - 0.16 - hand / 2, w - 0.086, d - 0.086, hand, 0.072);
  if (drain) {
    box(g, mat, [0, h - 0.028, -d / 2 + 0.04], [w - 0.16, 0.056, 0.07], 0.016);
    for (const s of sides) {
      box(g, mat, [s * (w / 2 - 0.043), h - 0.028, 0], [0.074, 0.056, d], 0.016);
      box(g, mat, [s * w * 0.251, h - 0.028, d / 2 - 0.04], [w / 2 - 0.165, 0.056, 0.07], 0.016);
    }
  }
  for (const i of sides)
    for (const j of sides) {
      const foot: Vec3 = [i * (w / 2 - 0.132), 0, j * (d / 2 - 0.132)];
      if (turnedLegs) {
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
          24,
        );
      } else {
        box(g, mat, [foot[0], (top - 0.16) / 2, foot[2]], [0.229, top - 0.16, 0.229], 0.018);
        box(g, mat, [foot[0], 0.058, foot[2]], [0.26, 0.116, 0.26], 0.012);
      }
    }
  return g;
}

// The broad browning is vertex colour. Add fine blisters and darker pits in
// a repeatable tile so that the cut edges hold up in the close pass.
function crustMaterial() {
  const n = 128;
  const rng = seededRandom(467);
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x * tau) / n,
        v = (y * tau) / n;
      const grain = Math.sin(7 * u + 1.8 * Math.cos(5 * v)) * Math.cos(11 * v + 1.4 * Math.sin(4 * u));
      const pit = rng() < 0.049 ? rng() * 0.47 : 0;
      const toast = 0.13 + 0.105 * grain + 0.1 * (rng() - 0.5) + pit;
      data.set([255 - 67 * toast, 255 - 186 * toast, 255 - 237 * toast, 255], 4 * (x + y * n));
    }
  const crust = new THREE.DataTexture(data, n, n);
  crust.wrapS = crust.wrapT = THREE.RepeatWrapping;
  crust.minFilter = THREE.LinearMipmapLinearFilter;
  crust.magFilter = THREE.LinearFilter;
  crust.generateMipmaps = true;
  crust.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    name: 'Baked crust',
    color: COLORS.bread,
    roughness: 0.75,
    vertexColors: true,
    map: crust,
    bumpMap: crust,
    bumpScale: 0.0014,
  });
}

function showbread({ m, section }: Workshop) {
  const gold = m.pureGold;
  const g = table(section('Shulchan', 'shulchan'), gold, SHULCHAN, true);
  const [w, h, d] = SHULCHAN.size;
  crown(g, gold, h - 0.086, w + 0.055, d + 0.055, 0.083);
  poles(g, gold, 0.864, h - 0.22, 0.574, 3.5, 0.043);
  const stands = section('Senifim', 'shulchan');
  for (const { position, size } of SHULCHAN.senifim) {
    const stand = at(stands, position);
    rod(stand, gold, [0, -0.11, 0], [0, size[1], 0], size[0] / 2);
    const s = Math.sign(position[2] - SHULCHAN.position[2]);
    for (let i = 0; i < 5; i++) {
      const y = 1 / 3 + i * 0.4;
      const spread = i === 4 ? 0.14 : 0.28;
      for (const k of sides)
        tube(
          stand,
          gold,
          [
            [0, y - 0.19, 0],
            [k * spread * 0.62, y - 0.13, 0],
            [k * spread, y - 0.018, 0],
            [k * spread, y + 0.016, -s * 0.058],
          ],
          0.018,
          10,
        );
      rod(stand, gold, [-spread, y, 0], [spread, y, 0], 0.017);
    }
    oval(stand, gold, [0, size[1] - 0.04, 0], [0.052, 0.04, 0.052]);
  }
  const tubes = section('Kanim', 'shulchan');
  for (const { position, size } of SHULCHAN.kanim) {
    const [x, y, z] = position;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 0.03, Math.PI, tau, false);
    shape.absarc(0, 0, 0.023, tau, Math.PI, true);
    shape.closePath();
    const channel = new THREE.ExtrudeGeometry(shape, { depth: size[2], bevelEnabled: false, curveSegments: 8 });
    channel.scale(1, size[1] / 0.03, 1);
    mesh(tubes, gold, channel, [x, y + size[1], z - size[2] / 2]);
  }
  const bread = crustMaterial();
  const rng = seededRandom(183);
  const loaves = section('Lechem HaPanim', 'shulchan');
  for (const { position, size } of SHULCHAN.loaves) {
    const [width, height, depth] = size;
    const b = depth / 2 - 0.016,
      t = height - 0.032;
    const shape = new THREE.Shape();
    shape.moveTo(-b, t);
    shape.lineTo(-b, 0.082).quadraticCurveTo(-b, 0, -b + 0.098, 0);
    shape.lineTo(b - 0.098, 0).quadraticCurveTo(b, 0, b, 0.082);
    shape
      .lineTo(b, t)
      .lineTo(b - 0.066, t)
      .lineTo(b - 0.073, 0.156);
    shape.quadraticCurveTo(b - 0.081, 0.074, b - 0.19, 0.074).lineTo(-b + 0.19, 0.074);
    shape
      .quadraticCurveTo(-b + 0.081, 0.074, -b + 0.073, 0.156)
      .lineTo(-b + 0.066, t)
      .closePath();
    const loaf = new THREE.ExtrudeGeometry(shape, {
      depth: width - 0.032,
      steps: 12,
      curveSegments: 8,
      bevelSegments: 3,
      bevelThickness: 0.016,
      bevelSize: 0.016,
    });
    loaf.translate(0, 0.016, -width / 2 + 0.016).rotateY(Math.PI / 2);
    const pos = loaf.getAttribute('position');
    const uv = loaf.getAttribute('uv');
    const colors = [];
    const seed = rng() * tau;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const fleck = Math.sin(27 * x + seed) * Math.cos(31 * z + 17 * y) + 0.36 * Math.cos(81 * x - 57 * z + seed);
      const crust = Math.min(1, y / height + 0.18 * fleck);
      uv.setXY(i, uv.getX(i) + seed, uv.getY(i) + seed * 0.39);
      pos.setY(i, y + 0.008 * fleck * Math.sin((Math.PI * y) / height));
      colors.push(1.12 - 0.32 * crust, 1.04 - 0.58 * crust, 0.9 - 0.55 * crust);
    }
    loaf.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    loaf.computeVertexNormals();
    mesh(loaves, bread, loaf, position);
  }
  const resin = finish(0xffefca, 0.49);
  const bowls = section('Bazichei Levonah', 'shulchan');
  for (const { position } of SHULCHAN.bazichim) {
    const cup = at(bowls, position);
    turned(cup, gold, origin, [
      [0, 0],
      [0.078, 0],
      [0.075, 0.023],
      [0.036, 0.045],
      [0.035, 0.089],
      [0.081, 0.14],
      [0.09, 0.235],
      [0.078, 0.25],
      [0.073, 0.216],
      [0, 0.19],
    ]);
    for (let i = 0; i < 36; i++) {
      const r = 0.068 * Math.sqrt(i / 36),
        a = 2.4 * i;
      oval(
        cup,
        resin,
        [r * Math.cos(a), 0.257 - r * 0.38 + rng() * 0.016, r * Math.sin(a)],
        [0.014, 0.017, 0.015],
        8,
      );
    }
  }
}

function incense(w: Workshop) {
  buildGoldenAltar(w);
  buildIncenseHearth(w, MIZBEACH_HAZAHAV);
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
  poles(g, gold, 0.379, 1.61, 0.586, 2.15, 0.044);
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

/** Horns, coals, glow and the live smoke of the Ketores. */
export function buildIncenseHearth({ m, section, effect, animate }: Workshop, a: IncenseHearth) {
  const gold = m.pureGold;
  const spread = a.spread ?? 1;
  const hearth = section('Karnos and hearth', 'mizbeach_hazahav');
  for (const p of a.horns) {
    const horn = at(hearth, p);
    const [x, y, z] = a.hornSize;
    const r = x / MIZBEACH_HAZAHAV.hornSize[0];
    box(horn, gold, [0, 0.014, 0], [x, 0.116, z], 0.017);
    turned(
      horn,
      gold,
      origin,
      [
        [0, 0.04],
        [0.077 * r, 0.04],
        [0.062 * r, 0.142],
        [0.078 * r, y - 0.032],
        [0.075 * r, y],
        [0.046 * r, y],
        [0.043 * r, y - 0.064],
        [0, y - 0.064],
      ],
      32,
      8,
    );
  }
  const coals = at(hearth, a.coals);
  coals.scale.setScalar(spread);
  frame(coals, gold, -0.024, 1, 1, 0.054, 0.092);
  turned(
    coals,
    gold,
    origin,
    [
      [0, -0.056],
      [0.37, -0.056],
      [0.41, 0],
      [0.39, 0.019],
      [0.361, -0.016],
      [0, -0.016],
    ],
    64,
  );
  const glow = new THREE.PointLight(0xff7939, 0.6, 1.8);
  // The effect brings its own live coals. Keep it and the light outside static batching.
  const incenseFX = createKetoresIncenseSystem({ spread });
  // Seat the coals on the plate, leaving the wisps at the higher smoke datum.
  incenseFX.object.getObjectByName('ketores-coals')!.position.y = amah(a.coals[1] - 0.016 * spread - a.smoke[1]);
  lighten(incenseFX, 1, [0.0015, 0.003, 0.006, 0.012]);
  tagSolids(incenseFX, 'mizbeach_hazahav');
  incenseFX.object.add(glow);
  glow.position.y = amah(0.19);
  animate({
    update(t) {
      glow.intensity = 0.40 + 0.07 * Math.sin(7 * t) + 0.026 * Math.sin(13.24 * t);
    },
  });
  effect(incenseFX, a.smoke, 0);
}

export interface RampForm {
  readonly width: number;
  /** Turn about the centre of the altar, in radians. 0 = the ramp lies in the south. */
  readonly turn: number;
  readonly sideRamps: readonly { foot: Vec3; head: Vec3; width: number }[];
  /** In the last course on local -X: the Ravuvah, or an arch at the pavement where the stream passes under the ramp. */
  readonly opening: 'ravuvah' | 'culvert';
}

/** Built as the southern ramp, then turned. All forms share KEVESH.profile, so the rise is the same. */
export function buildRamp({ m, section }: Workshop, form: RampForm) {
  const g = section('Kevesh', 'kevesh');
  g.rotation.y = form.turn;
  const lime = m.altarWhitewash;
  const { profile, foot, head } = KEVESH;
  const { width } = form;
  const recess = form.opening === 'ravuvah' ? 0.48 : 1.6;
  // Extrude from east to west. The last course has a through-hole backed
  // by the main solid, leaving the Ravuvah open only toward the west.
  const cross = new THREE.Shape(profile.map(([z, y]) => new THREE.Vector2(z, y)));
  function extrude(x: number, depth: number) {
    const geo = new THREE.ExtrudeGeometry(cross, { depth, bevelEnabled: false });
    geo.rotateY(-Math.PI / 2).translate(x, 0, 0);
    mesh(g, lime, mapped(geo, lime, origin));
  }
  extrude(width / 2, width - recess);
  const niche = new THREE.Path();
  if (form.opening === 'ravuvah') {
    niche.moveTo(23, 5.28).lineTo(25, 5.28).lineTo(25, 6.45).quadraticCurveTo(24, 7.02, 23, 6.45).closePath();
  } else {
    niche.moveTo(22.9, 4.02).lineTo(25.5, 4.02).lineTo(25.5, 5.1).absarc(24.2, 5.1, 1.3, 0, Math.PI, false).closePath();
  }
  cross.holes.push(niche);
  extrude(-width / 2 + recess, recess);
  if (form.opening === 'ravuvah') box(g, m.avneiShish, [-7.83, 5.29, 24], [0.54, 0.064, 2.13], 0.018);
  for (const s of sides) {
    const x = s * (width / 2 - 0.072);
    const rise = head[1] - foot[1];
    const curb = box(
      g,
      lime,
      [x, mid(head[1], foot[1]) + 0.042, mid(head[2], foot[2])],
      [0.142, 0.094, Math.hypot(KEVESH.length, rise) - 0.032],
      0.014,
    );
    curb.rotateX(Math.atan2(rise, KEVESH.length));
  }
  for (const ramp of form.sideRamps) {
    const a = vec(ramp.foot),
      b = vec(ramp.head);
    const delta = b.clone().sub(a);
    const run = -delta.z;
    const branch = at(g, ramp.foot);
    const incline = new THREE.Shape();
    incline
      .moveTo(0, 0)
      .lineTo(run, delta.y)
      .lineTo(run, delta.y - 0.21)
      .lineTo(0, -0.21)
      .closePath();
    const geo = new THREE.ExtrudeGeometry(incline, { depth: ramp.width, bevelEnabled: false });
    // Shear across X so the entire landing, including its corners, ends
    // at the specified Z gap with no intrusion into the altar.
    geo.rotateY(Math.PI / 2).translate(-ramp.width / 2, 0, 0);
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) - (delta.x * pos.getZ(i)) / run);
    geo.computeVertexNormals();
    mesh(branch, lime, mapped(geo, lime, origin));
    for (let i = 1; i <= 5; i++) {
      const f = i / 6,
        h = a.y + delta.y * f - foot[1] - 0.19;
      box(branch, lime, [delta.x * f, foot[1] + h / 2 - a.y, -run * f], [ramp.width * 0.76, h, 0.51], 0.022);
    }
  }
}

/** Height of the ash heap, 1 at the top, at `k` of its radius. Poured ash keeps an even slope and spreads at the foot. */
const heapProfile = (k: number) => Math.max(0, 1 - Math.min(1, k)) ** 1.35 * (1 - 0.18 * Math.exp(-k * k * 40));

function ashHeapGeometry(radius: number, height: number, seed: number): THREE.BufferGeometry {
  const [rings, around] = [44, 120];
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
  return g;
}

function exteriorAltar(w: Workshop) {
  const { m, section, effect } = w;
  const a = MIZBEACH_HAOLAH;
  const lime = m.altarWhitewash;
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
  const shadow = finish(0x261f1c);
  for (const [x, y, z] of a.shitin) {
    const hole = new THREE.Path();
    hole.absarc(x, -z, 0.185, 0, tau, false);
    drain.holes.push(hole);
    rod(base, shadow, [x, y - 0.36, z], [x, y - 0.35, z], 0.185);
    ring(base, m.avneiShish, [x, y, z], 0.188, 0.033);
    for (let j = -2; j <= 2; j++) {
      const length = 2 * Math.sqrt(0.19 ** 2 - (j * 0.062) ** 2);
      box(base, m.avneiShish, [x, y - 0.009, z + j * 0.062], [length, 0.049, 0.03], 0.007);
    }
  }
  const block = new THREE.ExtrudeGeometry(drain, { depth: sw.y[1] - sw.y[0], bevelEnabled: false });
  block.rotateX(-Math.PI / 2).translate(0, sw.y[0], 0);
  mesh(base, lime, mapped(block, lime, origin));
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
  for (const { position, size } of a.karnos) {
    const horn = at(tiers, position);
    frame(horn, lime, size[1] / 2, size[0], size[2], size[1], 0.204);
    box(horn, lime, [0, 0.19, 0], [0.61, 0.38, 0.61]);
  }
  // The heap of ash in the middle (Tamid 2:2), with crumbs of charcoal that rolled down it.
  const mound = section('Tapuach', 'mizbeach_haolah', a.tapuach.position);
  const heap = new THREE.MeshStandardMaterial({ roughness: 0.97, vertexColors: true });
  mesh(mound, heap, ashHeapGeometry(a.tapuach.size[0] / 2, a.tapuach.size[1], 340));
  const rng = seededRandom(340);
  const [crumb, flake] = [finish(0x211b18, 0.95), finish(0x8b837b, 0.97)];
  for (let i = 0; i < 190; i++) {
    const r = (a.tapuach.size[0] / 2) * (0.25 + 0.80 * Math.sqrt(rng()));
    const angle = i * 2.4 + rng();
    const y = a.tapuach.size[1] * heapProfile(r / (a.tapuach.size[0] * 0.475)) - 0.02;
    const size = 0.018 + 0.062 * rng() * rng();
    mesh(mound, i % 3 ? crumb : flake, new THREE.IcosahedronGeometry(size, 1).scale(1, 0.55 + 0.3 * rng(), 0.6 + 0.4 * rng()), [
      r * Math.cos(angle), y + size * 0.2, r * Math.sin(angle),
    ]).rotation.set(rng() * 6, rng() * 6, 0);
  }
  a.maarachos.forEach(({ position, radius }, i) => {
    const fire = createAltarFireSystem(amah(radius), { smoke: i === 0, logs: true, light: true, seed: 81 + i });
    const pillar = fire.object.getObjectByName('altar-smoke-pillar');
    if (pillar) pillar.position.y = amah(a.smoke.origin[1] - position[1]);
    effect(fire, position, amah(radius * 6));
    // The logs, ash and coals are part of the effect, so that they burn together.
    lighten(fire, amah(radius), [0.006, 0.012, 0.025, 0.05, 0.1], ['logs']);
    tagSolids(fire, 'mizbeach_haolah');
  });
  w.named('kevesh_south', () =>
    buildRamp(w, { width: KEVESH.width, turn: 0, sideRamps: KEVESH.sideRamps, opening: 'ravuvah' }),
  );
}

function basin({ m, section, animate }: Workshop) {
  const bronze = m.corinthianBronze;
  const stand = section('Kano', 'kiyor', KIYOR.kano.position);
  turned(
    stand,
    bronze,
    origin,
    [
      [0, 0],
      [1.47, 0],
      [1.5, 0.08],
      [1.48, 0.16],
      [1.29, 0.23],
      [1.26, 0.3],
      [1.12, 0.33],
      [0.85, 0.42],
      [0.68, 0.55],
      [0.66, 0.63],
      [0.75, 0.76],
      [1.04, 0.86],
      [1.13, 0.98],
      [1.12, 1],
      [0, 1],
    ],
    96,
  );
  for (const [r, y] of [
    [1.32, 0.226],
    [1.13, 0.33],
    [0.69, 0.58],
    [0.92, 0.83],
  ])
    ring(stand, bronze, [0, y, 0], r, 0.043);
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
    128,
  );
  for (const [r, y] of [
    [1.76, 0.95],
    [1.835, 1.31],
    [1.854, 1.55],
    [1.936, 1.85],
  ])
    ring(bowl, bronze, [0, y, 0], r, 0.033);
  around(bowl, 48, (rib) => {
    tube(
      rib,
      bronze,
      [
        [0, 0.054, 1.12],
        [0, 0.28, 1.417],
        [0, 0.61, 1.645],
        [0, 0.965, 1.748],
      ],
      0.033,
      12,
    );
    oval(rib, bronze, [0, 1.435, 1.845], [0.068, 0.108, 0.029]).rotateZ(0.51);
  });
  const pool = createPropheticWaterMaterial({
    mapping: 'world',
    scale: [3.2, 3.2],
    flow: [0.04, 0.06],
    clarity: 0.78,
  });
  const streams = createPropheticWaterMaterial({
    scale: [13, 2],
    flow: [0.87, 0],
    ripple: 0.23,
    foam: 0.22,
    clarity: 0.58,
  });
  animate(pool);
  animate(streams);
  mesh(bowl, pool, new THREE.CircleGeometry(1.813, 96).rotateX(-Math.PI / 2), [0, 1.756, 0]);
  turned(
    stand,
    m.avneiShish,
    origin,
    [
      [1.95, 0],
      [2.681, 0],
      [2.693, 0.154],
      [2.668, 0.186],
      [2.585, 0.188],
      [2.54, 0.07],
      [2.13, 0.07],
      [2.075, 0.174],
      [1.97, 0.174],
      [1.95, 0],
    ],
    96,
  );
  mesh(stand, pool, new THREE.RingGeometry(2.108, 2.575, 96).rotateX(-Math.PI / 2), [0, 0.124, 0]);
  const taps = section('Dadim', 'kiyor');
  for (const p of KIYOR.spigots) {
    const tap = at(taps, p);
    tap.rotation.y = Math.atan2(p[0] - KIYOR.position[0], p[2] - KIYOR.position[2]);
    // Cast lion escutcheon and curved spout. The outlet is exactly the datum.
    oval(tap, bronze, [0, 0.209, -0.522], [0.204, 0.241, 0.12], 20);
    for (const s of sides) {
      oval(tap, bronze, [s * 0.123, 0.36, -0.497], [0.083, 0.082, 0.06]);
      oval(tap, bronze, [s * 0.075, 0.263, -0.413], [0.042, 0.022, 0.019]).rotateZ(-s * 0.32);
      oval(tap, bronze, [s * 0.061, 0.162, -0.414], [0.082, 0.067, 0.056]);
    }
    oval(tap, bronze, [0, 0.208, -0.36], [0.061, 0.047, 0.034]);
    tube(tap, bronze, [[0, 0.124, -0.49], [0, 0.122, -0.184], [0, 0.099, -0.034], origin], 0.069);
    ring(tap, bronze, [0, 0.014, 0], 0.066, 0.018);
    rod(tap, bronze, [0, 0.151, -0.206], [0, 0.291, -0.206], 0.032);
    rod(tap, bronze, [-0.116, 0.291, -0.206], [0.116, 0.291, -0.206], 0.026);
    const drop = p[1] - KIYOR.kano.position[1] - 0.124;
    tube(tap, streams, [origin, [0, -0.24, 0.023], [0, -0.68, 0.043], [0, -drop, 0.062]], 0.042);
    for (const r of [0.077, 0.145]) ring(tap, pool, [0, -drop + 0.005, 0.062], r, 0.012);
  }
  const wheel = section('Muchni', 'kiyor', KIYOR.muchni.position);
  const r = KIYOR.muchni.size[1] / 2;
  ring(wheel, bronze, [0, r, 0], r - 0.085, 0.085, 'x');
  ring(wheel, bronze, [0, r, 0], r - 0.24, 0.039, 'x');
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    rod(wheel, bronze, [0, r, 0], [0, r + (r - 0.1) * Math.cos(a), (r - 0.1) * Math.sin(a)], 0.051, 0.037);
  }
  rod(wheel, bronze, [-1.85, r, 0], [0.235, r, 0], 0.13, 0.13, 24);
  for (const x of [-1.75, -0.36]) {
    for (const s of sides) rod(wheel, bronze, [x, 0.029, s * 0.58], [x, r, 0], 0.092);
  }
  const well = at(wheel, [-1.055, 0, 0]);
  turned(
    well,
    m.avneiShish,
    origin,
    [
      [0.58, 0],
      [0.76, 0],
      [0.76, 0.58],
      [0.806, 0.633],
      [0.806, 0.754],
      [0.573, 0.754],
      [0.573, 0],
    ],
    64,
  );
  mesh(well, pool, new THREE.CircleGeometry(0.575, 48).rotateX(-Math.PI / 2), [0, 0.074, 0]);
  rod(well, bronze, [-0.23, r, 0], [0.23, r, 0], 0.234, 0.234, 24);
  for (const s of sides) {
    ring(well, bronze, [s * 0.21, r, 0], 0.269, 0.042, 'x');
    for (let i = 0; i < 24; i++) {
      const link = ring(well, bronze, [0, r - i * 0.072, s * 0.247], 0.032, 0.008, i % 2 ? 'x' : 'z');
      link.scale.y = 1.62;
    }
  }
}

function serviceAreas({ m, section }: Workshop) {
  const bronze = m.corinthianBronze;
  const marble = m.avneiShish;
  const rings = section('Taba’os', 'beis_hamitbachayim');
  for (const { position, size } of BEIS_HAMITBACHAYIM.rings) {
    const socket = at(rings, position);
    ring(socket, bronze, [0, size[1] / 2, 0], (size[0] - size[1]) / 2, size[1] / 2);
    box(socket, bronze, [0, 0.042, -0.386], [0.26, 0.084, 0.226], 0.018);
    rod(socket, bronze, [-0.125, 0.086, -0.42], [0.125, 0.086, -0.42], 0.064);
  }
  const posts = section('Nanasim and Ankalios', 'beis_hamitbachayim');
  function hook(parent: Group, p: Vec3, length: number, angle = 0) {
    const fitting = at(parent, p);
    fitting.rotation.y = angle;
    fitting.scale.setScalar(length);
    ring(fitting, bronze, origin, 0.22, 0.091, 'z');
    tube(
      fitting,
      bronze,
      [
        [0, 0, -0.28],
        [0, 0, 0.39],
        [0, -0.78, 0.58],
        [0, -0.9, 1.01],
        [0, -0.45, 1.16],
      ],
      0.094,
      12,
    );
  }
  for (const post of BEIS_HAMITBACHAYIM.nanasim) {
    const pier = at(posts, post.position);
    const [x, h, z] = post.size;
    box(pier, marble, [0, (h - 0.39) / 2, 0], [x, h - 0.39, z], 0.045);
    box(pier, marble, [0, 0.16, 0], [x + 0.13, 0.32, z + 0.13], 0.026);
    box(pier, m.lebanonCedar, [0, h - 0.2, 0], [x + 0.24, 0.4, z + 0.24], 0.038);
    for (const y of [h - 0.32, h - 0.084]) frame(pier, bronze, y, x + 0.275, z + 0.275, 0.04, 0.034);
    for (const p of post.hooks) {
      box(posts, bronze, p, [0.57, 0.15, 0.108], 0.018);
      for (const dx of [-0.18, 0, 0.18]) hook(posts, [p[0] + dx, p[1], p[2] + 0.06], 0.254);
    }
  }
  const washing = section('Rinsing tables', 'beis_hamitbachayim');
  for (const item of BEIS_HAMITBACHAYIM.tables) table(washing, marble, item, false, true);
  const gate = section('North inner gate service', 'north_inner_gate_porch');
  for (const item of NORTH_GATE_SERVICE.tables) table(gate, m.jerusalemLimestone, item, false, true);
  for (const p of NORTH_GATE_SERVICE.hooks) {
    const s = Math.sign(p[0]);
    box(gate, bronze, [p[0] + s * 0.047, p[1], p[2]], [0.105, 0.25, 0.28], 0.023);
    hook(gate, p, NORTH_GATE_SERVICE.hookLength, (-s * Math.PI) / 2);
  }
  const porch = section('Ulam bread tables', 'ulam_tables');
  for (const item of ULAM_TABLES) table(porch, item.material === 'gold' ? m.pureGold : marble, item, true);
}

function serviceVessels({ m, section }: Workshop) {
  const silver = m.silverVessel,
    gold = m.pureGold;
  const tables = section('Kevesh offering tables', 'kevesh');
  for (const item of KEVESH.tables) table(tables, item.material === 'silver' ? silver : m.avneiShish, item, true);
  function mizrak(g: Group, mat: Mat, p: Vec3, scale: number) {
    const cup = at(g, p);
    cup.scale.setScalar(scale);
    turned(
      cup,
      mat,
      origin,
      [
        [0, 0],
        [0.066, 0.052],
        [0.16, 0.123],
        [0.293, 0.229],
        [0.359, 0.325],
        [0.375, 0.397],
        [0.351, 0.4],
        [0.338, 0.33],
        [0.276, 0.248],
        [0.141, 0.14],
        [0, 0.041],
      ],
      32,
    );
    ring(cup, mat, [0, 0.368, 0], 0.36, 0.011);
    // A cradle supports the pointed base while the vessel is at rest.
    turned(
      cup,
      silver,
      origin,
      [
        [0.194, 0],
        [0.216, 0],
        [0.211, 0.022],
        [0.142, 0.102],
        [0.124, 0.102],
        [0.194, 0],
      ],
      20,
    );
  }
  // Five of the 93 service vessels rest on the silver table.
  const inService = section('Vessels in service', 'service_vessels_93');
  for (const item of INSTRUMENTS.mizrakim) mizrak(inService, silver, item.position, 1);
  const [x, y, z] = KEVESH.tables[1].position;
  const top = y + KEVESH.tables[1].size[1];
  mizrak(inService, gold, [x, top, z], 0.52);
  for (const s of sides) scoop(at(inService, [x + s * 0.92, top, z]), gold, 0.816, 0.133);

  // Five in service, 88 stored. This display along the southern frontage
  // of the northern chamber is a staging choice, outside the central aisle.
  const chamber = KOHANIM_CHAMBERS[0];
  const shelf = section('Lishkas HaKeilim', 'service_vessels_93', [mid(...chamber.x), chamber.y[0], chamber.z[1] + 0.5]);
  for (const a of [-8.8, 0, 8.8]) box(shelf, m.lebanonCedar, [a, 2, 0], [0.127, 4, 0.836], 0.02);
  for (let level = 0; level < 4; level++) {
    const h = 0.47 + 0.963 * level;
    box(shelf, m.lebanonCedar, [0, h - 0.062, 0], [17.85, 0.124, 0.942], 0.017);
    box(shelf, m.corinthianBronze, [0, h - 0.057, 0.475], [17.85, 0.034, 0.017]);
    for (let col = 0; col < 22; col++) {
      const a = (col - 10.5) * 0.784;
      const metal = (col + level) % 3 === 0 ? gold : silver;
      if (level === 0 || level === 2) mizrak(shelf, metal, [a, h, 0], level ? 0.81 : 0.92);
      else if (level === 1) scoop(at(shelf, [a, h, 0]), metal, 0.782, 0.361);
      else
        turned(
          shelf,
          metal,
          [a, h, 0],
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
          24,
          6,
        );
    }
  }
}

function music({ m, section }: Workshop) {
  const gold = m.pureGold,
    cedar = m.lebanonCedar;
  // The Levi’im and the Kohanim hold the harps, lyres and silver trumpets. See kohanim.ts.
  const rake = section('Magrefah', 'magrefah', INSTRUMENTS.magrefah.position);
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
  const horn = finish(0xbd9466, 0.38);
  horn.side = THREE.DoubleSide;
  for (const s of sides) {
    const shofar = section('Shofar', 'musical_instruments', [36.3, 5.5, s * 18.8]);
    const curve = new THREE.CatmullRomCurve3(
      [
        [-0.73, 0.053, 0],
        [-0.24, 0.075, 0.094],
        [0.09, 0.094, 0.056],
        [0.362, 0.146, -0.183],
        [0.598, 0.217, -0.246],
      ].map((p) => new THREE.Vector3(...p)),
    );
    const geo = new THREE.TubeGeometry(curve, 40, 1, 16);
    const pos = geo.getAttribute('position');
    const p = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const f = Math.floor(i / 17) / 40;
      const center = curve.getPointAt(f);
      const r = (0.034 + 0.132 * f * f) * (1 + 0.051 * Math.cos(f * 98));
      p.fromBufferAttribute(pos, i).sub(center).multiplyScalar(r).add(center);
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    radialNormals(geo, 16);
    // It lies on the platform, turned so that the court sees it from the side.
    shofar.rotation.set(0, s * 0.7, 0);
    geo.computeBoundingBox();
    shofar.position.y -= geo.boundingBox!.min.y;
    mesh(shofar, horn, geo);
    ring(shofar, gold, curve.getPointAt(0.96).toArray(), 0.151, 0.013, 'z').quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      curve.getTangentAt(0.96),
    );
  }
}

/** An empty collection of vessels and the workshop that fills it. Call `finish` once everything is built. */
export function createWorkshop(materials: MaterialLibrary, name: string): { workshop: Workshop; finish: () => BuiltVessels } {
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
  return {
    workshop,
    finish() {
      for (const section of sections) batch(section, worked.get(section));
      solids.scale.setScalar(AMAH);
      return {
        group,
        update(elapsed) {
          for (const animation of updates) animation.update(elapsed);
        },
        setAtmosphere(state) {
          for (const fx of effects) fx.setAtmosphere(state);
        },
      };
    },
  };
}

/** The groups 'menorah_straight', 'incense_altar_shmos' and 'kevesh_south' can be hidden for another shittah. */
export function buildSacredVessels(materials: MaterialLibrary): BuiltVessels {
  const { workshop, finish } = createWorkshop(materials, 'Keilim');
  ark(workshop);
  workshop.named('menorah_straight', () => buildLampstand(workshop));
  menorahSteps(workshop);
  showbread(workshop);
  workshop.named('incense_altar_shmos', () => incense(workshop));
  exteriorAltar(workshop);
  basin(workshop);
  serviceAreas(workshop);
  serviceVessels(workshop);
  music(workshop);
  return finish();
}
