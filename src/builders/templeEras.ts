/**
 * To-scale models of the Mishkan, Bayis Rishon and Bayis Sheni, for the four-era comparison.
 *
 * Axes and units follow `data/dimensions.ts`: +X east, -Z north, +Y up, one amah is 0.48 m, and
 * Even HaShtiyah is at x = -124 in every era. Geometry is built in amos inside a group scaled by
 * AMAH, as in `buildSacredVessels`. Effects (fire, flames, incense) already work in metres, so
 * they sit beside that group at `p * AMAH`.
 *
 * Each era is built the first time it is shown. Until then the controller holds no meshes, and
 * the Third Beis HaMikdash is never touched.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH } from '../data/dimensions';
import { ERA_LAYOUT } from '../data/eras';
import type { TempleEraId } from '../data/eras';
import { applyBoxUV } from '../materials/textures';
import type { MaterialLibrary } from '../materials/textures';
import {
  createAltarFireSystem,
  createKetoresIncenseSystem,
  createMenorahFlame,
  createPropheticWaterMaterial,
  seededRandom,
} from '../materials/shaders';
import type { AnimatedEffect, AnimatedMaterial, AtmosphereState } from '../materials/shaders';

export interface TempleErasController {
  group: THREE.Group;
  setEra: (era: TempleEraId) => void;
  getEra: () => TempleEraId;
  update: (elapsed: number) => void;
  setAtmosphere: (state: AtmosphereState) => void;
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

type V3 = readonly [number, number, number];
type Profile = readonly (readonly [number, number])[];
const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const signs = [-1, 1] as const;
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const mid = (a: number, b: number): number => (a + b) / 2;

/** A matrix from position, Euler rotation and scale. */
function mx(p: V3, rot: V3 = [0, 0, 0], s: V3 = [1, 1, 1]): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])),
    new THREE.Vector3(...s),
  );
}

/** Matrix that stretches a unit cylinder (radius 1, height 1) from `a` to `b`. */
function link(a: V3, b: V3, r: number): THREE.Matrix4 {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  return new THREE.Matrix4().compose(
    new THREE.Vector3(mid(a[0], b[0]), mid(a[1], b[1]), mid(a[2], b[2])),
    q,
    new THREE.Vector3(r, len, r),
  );
}

/** A hole or opening in a wall run, along the wall's axis, between heights y0 and y1. */
interface Hole { a: number; b: number; y0: number; y1: number }

/** Era-local surfaces that the shared library does not have. */
interface Mats {
  gold: THREE.Material;
  relief: THREE.Material;
  bronze: THREE.Material;
  silver: THREE.Material;
  cedar: THREE.Material;
  limestone: THREE.Material;
  whitewash: THREE.Material;
  redLine: THREE.Material;
  shish: THREE.Material;
  kachal: THREE.Material;
  marmora: THREE.Material;
  wave: THREE.Material;
  pave: THREE.Material;
  linen: THREE.Material;
  tapestry: THREE.Material;
  stone: THREE.Material;
  earth: THREE.Material;
  sand: THREE.Material;
  goat: THREE.Material;
  ram: THREE.Material;
  tachash: THREE.Material;
  olive: THREE.Material;
  bread: THREE.Material;
  dark: THREE.Material;
  ember: THREE.Material;
  gridGold: THREE.MeshBasicMaterial;
}

const plain = (name: string, color: string, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ name, color, roughness, metalness });

function makeMats(lib: MaterialLibrary): Mats {
  return {
    gold: lib.pureGold,
    relief: lib.goldCheruvimRelief,
    bronze: lib.corinthianBronze,
    silver: lib.silverVessel,
    cedar: lib.lebanonCedar,
    limestone: lib.jerusalemLimestone,
    whitewash: lib.altarWhitewash,
    redLine: lib.chutHaSikra,
    shish: lib.avneiShish,
    kachal: lib.avneiKachal,
    marmora: lib.avneiMarmora,
    wave: lib.marbleWaveWall,
    pave: lib.courtyardPavement,
    linen: lib.tashbetzLinen,
    tapestry: lib.parochesTapestry,
    stone: lib.evenHaShtiyah,
    earth: plain('era-earth', '#8a6a46', 0.97),
    sand: plain('era-sand', '#c8b083', 0.98),
    goat: plain('era-goat-hair', '#2b2420', 0.96),
    ram: plain('era-ram-skins', '#a1332c', 0.88),
    tachash: plain('era-tachash', '#2f6f78', 0.7),
    olive: plain('era-olivewood', '#b58d50', 0.6),
    bread: plain('era-bread', '#d49b54', 0.8),
    dark: plain('era-dark', '#0b0907', 1),
    ember: plain('era-ember', '#3b1f14', 0.9),
    gridGold: new THREE.MeshBasicMaterial({
      name: 'era-footprint',
      color: 0xffc857,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      toneMapped: false,
    }),
  };
}

// ---------------------------------------------------------------------------
// Kit: collects geometry in amos, merges it into one mesh per material
// ---------------------------------------------------------------------------

class Kit {
  private readonly parts = new Map<THREE.Material, THREE.BufferGeometry[]>();

  constructor(
    readonly root: THREE.Group,
    private readonly boxes: THREE.Box3[] | null,
  ) {}

  /** Adds a geometry that is already positioned in amos. Library materials get metric box UVs. */
  add(mat: THREE.Material, source: THREE.BufferGeometry, uv = true, solid = false): void {
    const tile = mat.userData.tileMeters as readonly [number, number] | undefined;
    const geo = uv && tile
      ? applyBoxUV(source, [tile[0] / AMAH, tile[1] / AMAH])
      : source.index ? source.toNonIndexed() : source;
    for (const name of Object.keys(geo.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name);
    }
    if (solid && this.boxes) {
      geo.computeBoundingBox();
      this.boxes.push(geo.boundingBox!.clone());
    }
    const list = this.parts.get(mat);
    if (list) list.push(geo);
    else this.parts.set(mat, [geo]);
  }

  slab(mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, uv = true, solid = true): void {
    if (x1 - x0 < 1e-6 || y1 - y0 < 1e-6 || z1 - z0 < 1e-6) return;
    this.add(
      mat,
      new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate(mid(x0, x1), mid(y0, y1), mid(z0, z1)),
      uv,
      solid,
    );
  }

  cyl(mat: THREE.Material, x: number, y: number, z: number, r: number, h: number, seg = 12, rTop = r, uv = true, solid = false): void {
    this.add(mat, new THREE.CylinderGeometry(rTop, r, h, seg).translate(x, y + h / 2, z), uv, solid);
  }

  sph(mat: THREE.Material, x: number, y: number, z: number, r: number, seg = 10, sy = 1, uv = false): void {
    this.add(mat, new THREE.SphereGeometry(r, seg, Math.max(4, seg >> 1)).scale(1, sy, 1).translate(x, y, z), uv);
  }

  /** A solid of revolution. `pts` are [radius, height] from the axis upwards, then back down for a hollow. */
  lathe(mat: THREE.Material, x: number, y: number, z: number, pts: Profile, seg = 18, uv = false): void {
    const g = new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg);
    this.add(mat, g.translate(x, y, z), uv);
  }

  rod(mat: THREE.Material, a: V3, b: V3, r: number, seg = 6): void {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    this.add(mat, g.translate(mid(a[0], b[0]), mid(a[1], b[1]), mid(a[2], b[2])), false);
  }

  /** A wing or beam: a box of length `len` along +X, pitched up by `pitch`, turned to (dx, dz). */
  beam(mat: THREE.Material, from: V3, dir: readonly [number, number], len: number, th: number, depth: number, pitch = 0): void {
    const g = new THREE.BoxGeometry(len, th, depth).translate(len / 2, 0, 0);
    g.rotateZ(pitch);
    g.rotateY(Math.atan2(-dir[1], dir[0]));
    this.add(mat, g.translate(...from), false);
  }

  /**
   * A prism whose side profile is a polygon of [z, y] points, extruded along X between x0 and x1.
   * The wall of the profile that faces +X is a flat cap.
   */
  prismZY(mat: THREE.Material, x0: number, x1: number, pts: readonly (readonly [number, number])[], uv = true): void {
    const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false });
    // (u, v, w) -> (x1 - w, v, u): a proper rotation, so the faces keep their winding.
    g.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, x1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
    this.add(mat, g, uv, true);
  }

  /** Wall run along `axis` between a0 and a1, c0..c1 across it, with openings. */
  wall(mat: THREE.Material, axis: 'x' | 'z', a0: number, a1: number, c0: number, c1: number, y0: number, y1: number, holes: readonly Hole[] = [], uv = true): void {
    const seg = (u0: number, u1: number, v0: number, v1: number): void => {
      if (axis === 'x') this.slab(mat, u0, u1, v0, v1, c0, c1, uv);
      else this.slab(mat, c0, c1, v0, v1, u0, u1, uv);
    };
    let at = a0;
    for (const h of [...holes].sort((p, q) => p.a - q.a)) {
      if (h.a > at) seg(at, h.a, y0, y1);
      if (h.y0 > y0) seg(h.a, h.b, y0, h.y0);
      if (h.y1 < y1) seg(h.a, h.b, h.y1, y1);
      at = h.b;
    }
    if (at < a1) seg(at, a1, y0, y1);
  }

  /** Four walls round the rectangle x0..x1, z0..z1. Thickness `t` grows outwards. */
  ring(
    mat: THREE.Material,
    x0: number, x1: number, z0: number, z1: number, t: number, y0: number, y1: number,
    gaps: { n?: readonly Hole[]; s?: readonly Hole[]; e?: readonly Hole[]; w?: readonly Hole[] } = {},
    uv = true,
  ): void {
    this.wall(mat, 'x', x0 - t, x1 + t, z0 - t, z0, y0, y1, gaps.n, uv);
    this.wall(mat, 'x', x0 - t, x1 + t, z1, z1 + t, y0, y1, gaps.s, uv);
    this.wall(mat, 'z', z0, z1, x0 - t, x0, y0, y1, gaps.w, uv);
    this.wall(mat, 'z', z0, z1, x1, x1 + t, y0, y1, gaps.e, uv);
  }

  /** Record a solid for the camera check without drawing anything. */
  mark(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void {
    this.boxes?.push(new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)));
  }

  flush(): void {
    for (const [mat, geos] of this.parts) {
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.name = `era-${mat.name || 'surface'}`;
      mesh.castShadow = !(mat as THREE.MeshStandardMaterial).transparent;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      for (const g of geos) g.dispose();
    }
    this.parts.clear();
  }
}

// ---------------------------------------------------------------------------
// One era under construction
// ---------------------------------------------------------------------------

interface BuiltEra {
  group: THREE.Group;
  update: (elapsed: number) => void;
  setAtmosphere: (state: AtmosphereState) => void;
  /** Solid boxes in amos, filled only for the camera check. */
  solids: THREE.Box3[];
}

class Workshop {
  readonly group = new THREE.Group();
  /** Geometry in amos. Scaled by AMAH when the era is finished. */
  readonly solids = new THREE.Group();
  readonly kit: Kit;
  readonly boxes: THREE.Box3[] = [];
  private readonly effects: AnimatedEffect[] = [];
  private readonly updates: { update(elapsed: number): void }[] = [];
  private pool: AnimatedMaterial<THREE.MeshPhysicalMaterial> | null = null;

  constructor(
    readonly m: Mats,
    name: string,
    readonly record: boolean,
  ) {
    this.group.name = name;
    this.solids.name = `${name} solids`;
    this.group.add(this.solids);
    this.kit = new Kit(this.solids, record ? this.boxes : null);
  }

  /** Place an effect at `p` in amos. The factories already work in metres. */
  fx(effect: AnimatedEffect, p: V3, range = 0): AnimatedEffect {
    effect.object.position.set(p[0] * AMAH, p[1] * AMAH, p[2] * AMAH);
    if (effect.light && range > 0) effect.light.distance = range;
    this.group.add(effect.object);
    this.effects.push(effect);
    this.updates.push(effect);
    return effect;
  }

  /** One shared water surface for every basin of the era. */
  get water(): THREE.Material {
    if (!this.pool) {
      this.pool = createPropheticWaterMaterial({ mapping: 'world', scale: [3.2, 3.2], flow: [0.04, 0.06], clarity: 0.78 });
      this.updates.push(this.pool);
    }
    return this.pool;
  }

  /** A disc of water at height y, with its centre at (x, z). */
  basin(x: number, y: number, z: number, r: number): void {
    this.kit.add(this.water, new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2).translate(x, y, z), false);
  }

  finish(): BuiltEra {
    this.kit.flush();
    this.solids.scale.setScalar(AMAH);
    return {
      group: this.group,
      update: (elapsed) => { for (const u of this.updates) u.update(elapsed); },
      setAtmosphere: (state) => { for (const e of this.effects) e.setAtmosphere(state); },
      solids: this.boxes,
    };
  }
}

/** A matrix-instanced batch, in amos. */
function batch(w: Workshop, mat: THREE.Material, geo: THREE.BufferGeometry, matrices: readonly THREE.Matrix4[], name: string, solid = false): void {
  if (!matrices.length) return;
  if (solid && w.record) {
    geo.computeBoundingBox();
    for (const m of matrices) w.boxes.push(geo.boundingBox!.clone().applyMatrix4(m));
  }
  const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  w.solids.add(mesh);
}

// ---------------------------------------------------------------------------
// Shared vessels (amos, base centre at p)
// ---------------------------------------------------------------------------

/** The Aron with Kapores, poles and Moshe's two small Cheruvim. Long side runs along Z, as in the Third model. */
function aron(w: Workshop, p: V3, withCheruvim = true): void {
  const { kit: k, m } = w;
  const [x, y, z] = p;
  k.slab(m.gold, x - 0.75, x + 0.75, y, y + 1.5, z - 1.25, z + 1.25);
  k.slab(m.gold, x - 0.82, x + 0.82, y + 1.36, y + 1.5, z - 1.32, z + 1.32, true, false); // zer
  k.slab(m.gold, x - 0.78, x + 0.78, y + 1.5, y + 1.5 + 1 / 6, z - 1.28, z + 1.28);
  for (const s of signs) {
    k.rod(m.gold, [x + s * 0.9, y + 1.0, z - 1.95], [x + s * 0.9, y + 1.0, z + 1.95], 0.07, 8);
    for (const t of signs) k.sph(m.gold, x + s * 0.8, y + 1.0, z + t * 1.1, 0.13, 8);
  }
  if (!withCheruvim) return;
  for (const s of signs) {
    // Faces turned towards each other, wings spread upward over the Kapores.
    const zc = z + s * 0.62;
    k.lathe(m.gold, x, y + 1.5 + 1 / 6, zc, [[0.001, 0], [0.34, 0], [0.3, 0.55], [0.18, 1.0], [0.001, 1.04]], 12);
    k.sph(m.gold, x, y + 1.5 + 1 / 6 + 1.2, zc, 0.2, 10);
    k.beam(m.gold, [x, y + 1.5 + 1 / 6 + 0.8, zc], [0, -s], 0.95, 0.05, 0.5, 0.95);
    k.beam(m.gold, [x, y + 1.5 + 1 / 6 + 0.8, zc], [0, s], 0.18, 0.05, 0.5, 0.0);
  }
}

/** One large Cheruv of Shlomo: 10 amos high, wings of 5 amos each, facing east. */
function bigCheruv(w: Workshop, p: V3): void {
  const { kit: k, m } = w;
  const [x, y, z] = p;
  k.lathe(m.gold, x, y, z, [[0.001, 0], [1.25, 0], [1.2, 1], [0.95, 4.2], [0.62, 6.6], [0.35, 7.4], [0.001, 7.5]], 16);
  k.sph(m.gold, x + 0.15, y + 8.35, z, 0.85, 14);
  k.sph(m.gold, x + 0.85, y + 8.4, z, 0.3, 8); // face
  for (const s of signs) {
    k.beam(m.gold, [x, y + 6.2, z], [0, s], 5, 0.38, 2.2, 0.3);
    k.beam(m.gold, [x - 0.15, y + 6.65, z], [0, s], 4.2, 0.3, 1.5, 0.3);
  }
}

/** Menorah with seven lamps along Z. Returns the lamp tops in amos. Height 3 amos, as 18 tefachim. */
function menorah(w: Workshop, p: V3): V3[] {
  const { kit: k, m } = w;
  const [x, y, z] = p;
  const g = m.gold;
  k.lathe(g, x, y, z, [[0.001, 0], [0.5, 0], [0.5, 0.06], [0.28, 0.18], [0.1, 0.3], [0.08, 0.46]], 14);
  k.cyl(g, x, y + 0.4, z, 0.065, 2.62, 10, 0.065, false);
  for (const h of [0.9, 1.4, 1.75, 2.1, 2.8]) k.sph(g, x, y + h, z, 0.115, 10);
  for (const h of [0.46, 0.97, 2.94]) k.sph(g, x, y + h, z, 0.15, 10, 0.55);
  const lamps: V3[] = [];
  for (let i = 0; i < 7; i++) {
    const zz = z + (i - 3) * 0.6;
    if (i !== 3) {
      const j = i < 3 ? i : 6 - i; // 0 outermost
      const from: V3 = [x, y + 1.42 + 0.33 * (2 - j), z];
      k.rod(g, from, [x, y + 2.94, zz], 0.04, 6);
      k.sph(g, x, from[1], z + (i < 3 ? -1 : 1) * 0.04, 0.07, 6);
    }
    k.lathe(g, x, y + 2.9, zz, [[0.001, 0], [0.1, 0.05], [0.15, 0.2], [0.11, 0.2], [0.001, 0.12]], 10);
    lamps.push([x, y + 3.1, zz]);
  }
  return lamps;
}

/** Light a Menorah. One flame in the middle casts light; the others do not. */
function flames(w: Workshop, lamps: readonly V3[], seed: number, light: boolean): void {
  lamps.forEach((lamp, i) => {
    const lean: [number, number] = [0, (3 - i) * 0.04];
    w.fx(createMenorahFlame(0.86, { seed: seed + i, light: light && i === 3, lean }), lamp, AMAH * 12);
  });
}

/** Shulchan, 2 × 1 × 1.5 amos, with twelve loaves in two stacks of six along X. */
function shulchan(w: Workshop, p: V3, loaves = true): void {
  const { kit: k, m } = w;
  const [x, y, z] = p;
  k.slab(m.gold, x - 1, x + 1, y + 1.38, y + 1.5, z - 0.5, z + 0.5);
  k.slab(m.gold, x - 1.03, x + 1.03, y + 1.3, y + 1.38, z - 0.53, z + 0.53, true, false);
  for (const sx of signs) for (const sz of signs) k.cyl(m.gold, x + sx * 0.92, y, z + sz * 0.42, 0.06, 1.3, 8);
  if (!loaves) return;
  for (const s of signs) {
    for (let i = 0; i < 6; i++) k.slab(m.bread, x + s * 0.5 - 0.42, x + s * 0.5 + 0.42, y + 1.5 + i * 0.3, y + 1.78 + i * 0.3, z - 0.46, z + 0.46, false, false);
  }
}

/** Mizbeach HaZahav, 1 × 1 × 2 amos, with four horns. Returns the top of the coals. */
function incenseAltar(w: Workshop, p: V3): V3 {
  const { kit: k, m } = w;
  const [x, y, z] = p;
  k.slab(m.gold, x - 0.5, x + 0.5, y, y + 2, z - 0.5, z + 0.5);
  k.slab(m.gold, x - 0.58, x + 0.58, y + 1.86, y + 1.96, z - 0.58, z + 0.58, true, false);
  for (const sx of signs) for (const sz of signs) k.cyl(m.gold, x + sx * 0.42, y + 2, z + sz * 0.42, 0.06, 0.22, 6, 0.03);
  k.slab(m.ember, x - 0.38, x + 0.38, y + 2, y + 2.05, z - 0.38, z + 0.38, false, false);
  return [x, y + 2.05, z];
}

/** Vessel set in a Heichal: lamps with flames, table with loaves, and the incense altar. */
function incense(w: Workshop, top: V3, seed: number): void {
  w.fx(createKetoresIncenseSystem({ seed, height: 4.2 }), top, AMAH * 6);
}

/** A copper basin on its stand. Returns nothing; spigots are drawn for the Beis HaMikdash laver. */
function kiyor(w: Workshop, p: V3, spigots: number, scale = 1): void {
  const { kit: k, m } = w;
  const [x, y, z] = p;
  const s = scale;
  k.lathe(m.bronze, x, y, z, [[0.001, 0], [1.2 * s, 0], [1.1 * s, 0.14 * s], [0.5 * s, 0.4 * s], [0.4 * s, 1.0 * s]], 24);
  k.lathe(m.bronze, x, y + 1.0 * s, z, [
    [0.001, 0], [0.5 * s, 0.03], [1.25 * s, 0.35 * s], [1.5 * s, 0.9 * s], [1.55 * s, 1.0 * s], [1.4 * s, 1.0 * s],
    [1.38 * s, 0.84 * s], [0.001, 0.82 * s],
  ], 28);
  w.basin(x, y + (1.0 + 0.84) * s, z, 1.37 * s);
  for (let i = 0; i < spigots; i++) {
    const a = (i / spigots) * TAU;
    const r = 1.4 * s;
    k.rod(m.bronze, [x + Math.cos(a) * r, y + 1.5 * s, z + Math.sin(a) * r], [x + Math.cos(a) * (r + 0.28 * s), y + 1.32 * s, z + Math.sin(a) * (r + 0.28 * s)], 0.04 * s, 5);
  }
}

/** Horns on a block's top corners. */
function horns(w: Workshop, mat: THREE.Material, x0: number, x1: number, y: number, z0: number, z1: number, h: number, r: number): void {
  for (const x of [x0, x1]) for (const z of [z0, z1]) w.kit.cyl(mat, x, y, z, r, h, 6, r * 0.35, false);
}

// ---------------------------------------------------------------------------
// ERA 1: THE MISHKAN
// ---------------------------------------------------------------------------

function buildMishkan(m: Mats, record: boolean): BuiltEra {
  const w = new Workshop(m, 'Mishkan', record);
  const k = w.kit;
  const L = ERA_LAYOUT.mishkan;
  const { x0: cx0, x1: cx1, z0: cz0, z1: cz1 } = L.courtyard;
  const tentW = L.tent.x0;
  const tentE = L.tent.x1;

  // Ground of the camp.
  k.slab(m.sand, cx0 - 8, cx1 + 8, 0, 0.04, cz0 - 8, cz1 + 8, false, false);

  // --- Courtyard: 60 pillars, linen hangings, silver hooks, cords --------------------------
  const pillars: V3[] = [];
  for (let i = 0; i < 20; i++) { pillars.push([cx0 + 5 * i, 0, cz0]); pillars.push([cx0 + 5 * i, 0, cz1]); }
  for (let i = 0; i < 10; i++) pillars.push([cx0, 0, cz0 + 2.5 + 5 * i]); // west
  // East: three, the four of the gate, three. The corner pillars belong to the north and south rows.
  for (const z of [-22.5, -17.5, -12.5, -10, -3.33, 3.33, 10, 12.5, 17.5, 22.5]) pillars.push([cx1, 0, z]);
  const post = new THREE.CylinderGeometry(0.28, 0.28, 5, 8).translate(0, 2.5, 0);
  const socket = new THREE.CylinderGeometry(0.34, 0.5, 0.5, 8).translate(0, 0.25, 0);
  const cap = new THREE.CylinderGeometry(0.36, 0.3, 0.3, 8).translate(0, 4.85, 0);
  const peg = new THREE.ConeGeometry(0.07, 0.6, 5).translate(0, 0.3, 0);
  batch(w, m.cedar, post, pillars.map((p) => mx(p)), 'courtyard-pillars', true);
  batch(w, m.bronze, socket, pillars.map((p) => mx(p)), 'courtyard-sockets');
  batch(w, m.silver, cap, pillars.map((p) => mx(p)), 'courtyard-silver-hooks');
  const centre: V3 = [mid(cx0, cx1), 0, 0];
  const cords: THREE.Matrix4[] = [];
  const pegs: THREE.Matrix4[] = [];
  for (const p of pillars) {
    const d = new THREE.Vector2(p[0] - centre[0], p[2] - centre[2]).normalize();
    const end: V3 = [p[0] + d.x * 3.2, 0, p[2] + d.y * 3.2];
    cords.push(link([p[0], 4.9, p[2]], [end[0], 0.2, end[2]], 0.025));
    pegs.push(mx(end));
  }
  batch(w, m.goat, new THREE.CylinderGeometry(1, 1, 1, 4), cords, 'courtyard-cords');
  batch(w, m.bronze, peg, pegs, 'courtyard-pegs');
  const hang = (axis: 'x' | 'z', a0: number, a1: number, c: number): void => {
    if (axis === 'x') k.slab(m.linen, a0, a1, 0.05, 4.8, c - 0.04, c + 0.04);
    else k.slab(m.linen, c - 0.04, c + 0.04, 0.05, 4.8, a0, a1);
  };
  hang('x', cx0, cx1, cz0);
  hang('x', cx0, cx1, cz1);
  hang('z', cz0, cz1, cx0);
  hang('z', cz0, -10, cx1);
  hang('z', 10, cz1, cx1);
  // The 20-amah Masach of the gate, drawn aside to each side.
  for (const s of signs) {
    const [a, b] = s < 0 ? [-10, -6.5] : [6.5, 10];
    k.slab(m.tapestry, cx1 - 0.05, cx1 + 0.05, 0.2, 4.8, a, b, false);
  }
  // Pegs and hooks on the gate pillars were drawn above; sand rim for the wilderness camp.

  // --- Ohel Moed: 48 boards in 96 sockets, bars and rings ----------------------------------
  const by0 = 0.35;
  const by1 = 10.35;
  const boardX = (i: number): number => tentW + 1.5 * (i + 0.5);
  const boards: THREE.Matrix4[] = [];
  const sockets: THREE.Matrix4[] = [];
  const rings: THREE.Matrix4[] = [];
  const ringY = [2.2, 5.35, 8.5];
  for (const s of signs) {
    for (let i = 0; i < 20; i++) {
      const bx = boardX(i);
      boards.push(mx([bx, by0 + 5, s * 5.5]));
      for (const d of signs) sockets.push(mx([bx + d * 0.38, 0, s * 5.5]));
      for (const ry of ringY) rings.push(mx([bx, ry, s * 6.08]));
    }
  }
  // West: six boards across the back and two corner boards.
  for (let i = 0; i < 6; i++) {
    const bz = -4.5 + 1.5 * (i + 0.5);
    boards.push(mx([tentW - 0.5, by0 + 5, bz], [0, Math.PI / 2, 0]));
    for (const d of signs) sockets.push(mx([tentW - 0.5, 0, bz + d * 0.38], [0, Math.PI / 2, 0]));
    for (const ry of ringY) rings.push(mx([tentW - 1.08, ry, bz], [0, Math.PI / 2, 0]));
  }
  for (const s of signs) {
    boards.push(mx([tentW - 0.5, by0 + 5, s * 5.0], [0, Math.PI / 2, 0], [0.5, 1, 1]));
    for (const d of signs) sockets.push(mx([tentW - 0.5, 0, s * 5.0 + d * 0.2], [0, Math.PI / 2, 0], [0.4, 1, 1]));
  }
  batch(w, m.gold, new THREE.BoxGeometry(1.46, 10, 1), boards, 'boards', true);
  batch(w, m.silver, new THREE.BoxGeometry(0.7, 0.35, 1.3).translate(0, 0.175, 0), sockets, 'silver-sockets');
  batch(w, m.gold, new THREE.TorusGeometry(0.14, 0.035, 5, 8), rings, 'gold-rings');
  for (const s of signs) {
    k.slab(m.gold, tentW, tentE, 5.2, 5.5, s * 6.2, s * 6.4, true, false); // the middle bar, whole length
    for (const y of [2.05, 8.35]) {
      k.slab(m.gold, tentW + 0.2, mid(tentW, tentE) - 0.2, y, y + 0.3, s * 6.2, s * 6.4, true, false);
      k.slab(m.gold, mid(tentW, tentE) + 0.2, tentE - 0.2, y, y + 0.3, s * 6.2, s * 6.4, true, false);
    }
  }
  for (const y of [2.05, 5.2, 8.35]) k.slab(m.gold, tentW - 1.4, tentW - 1.2, y, y + 0.3, -5.5, 5.5, true, false);

  // --- The four coverings, drawn back in steps at the rear ----------------------------------
  const th = 0.12;
  const layers = [
    { mat: m.tapestry, sideBottom: [8.2, 1.0], backBottom: 1.0, west: 0 },
    { mat: m.goat, sideBottom: [8.7, 0.15], backBottom: 4.3, west: 0.2 },
    { mat: m.ram, sideBottom: [9.2, 0.15], backBottom: 6.9, west: 1.4 },
    { mat: m.tachash, sideBottom: [9.7, 0.15], backBottom: 8.9, west: 2.6 },
  ] as const;
  layers.forEach((layer, i) => {
    const o = i * (th + 0.02);
    const top0 = by1 + o;
    const xe = tentE + 0.3 - 0.35 * i + (i === 1 ? 0.4 : 0);
    const xw = tentW - 1.5 - o - th;
    const wz = 6 + o;
    k.slab(layer.mat, xw + layer.west, xe, top0, top0 + th, -(wz + th), wz + th, i === 0);
    // South side is rolled back so that the boards show; the north side hangs to the ground.
    k.slab(layer.mat, xw + layer.west, xe, layer.sideBottom[0], top0, wz, wz + th, i === 0);
    k.slab(layer.mat, xw + layer.west, xe, layer.sideBottom[1], top0, -(wz + th), -wz, i === 0);
    k.slab(layer.mat, xw, xw + th, layer.backBottom, top0 + th, -(wz + th), wz + th, i === 0);
  });
  // The sixth curtain of the Izim is doubled over the front.
  k.slab(m.goat, tentE + 0.3, tentE + 0.45, 8.3, by1 + 0.3, -6.2, 6.2, false, false);

  // --- Masach of the Tent and Paroches, both drawn aside ------------------------------------
  const poleZ = (zs: readonly number[], x: number, sockMat: THREE.Material): void => {
    for (const z of zs) {
      k.cyl(m.gold, x, 0.3, z, 0.2, 9.8, 8, 0.2, true, true);
      k.cyl(sockMat, x, 0, z, 0.34, 0.35, 8, 0.3, true);
      k.cyl(m.silver, x, 9.6, z, 0.25, 0.4, 8, 0.2, true);
    }
  };
  poleZ([-4, -2, 0, 2, 4], tentE + 0.5, m.bronze);
  for (const s of signs) {
    k.slab(m.tapestry, tentE + 0.45, tentE + 0.55, 0.5, 9.6, s < 0 ? -4.4 : 2.3, s < 0 ? -2.3 : 4.4, false);
  }
  poleZ([-4.5, -1.5, 1.5, 4.5], L.parochesX, m.silver);
  for (const s of signs) {
    k.slab(m.tapestry, L.parochesX - 0.05, L.parochesX + 0.05, 0.5, 9.7, s < 0 ? -4.7 : 1.7, s < 0 ? -1.7 : 4.7, false);
  }

  // --- Vessels of the Kodesh and the Aron ---------------------------------------------------
  aron(w, [L.aron[0], 0, L.aron[2]]);
  const lamps = menorah(w, [-108, 0, 2.9]);
  flames(w, lamps, 11, true);
  shulchan(w, [-108, 0, -3]);
  incense(w, incenseAltar(w, [-116, 0, 0]), 4);

  // --- Mizbeach HaNechoshes 5 × 5 × 3 -------------------------------------------------------
  const [ax, , az] = L.altar;
  k.slab(m.bronze, ax - 2.5, ax + 2.5, 0.2, 3, az - 2.5, az + 2.5);
  k.slab(m.bronze, ax - 2.86, ax + 2.86, 1.5, 1.64, az - 2.86, az + 2.86); // karkov
  k.slab(m.bronze, ax - 2.6, ax + 2.6, 2.9, 3.05, az - 2.6, az + 2.6, true, false);
  // Machbar: a net of bars below the ledge, halfway down the altar.
  for (let i = 0; i < 9; i++) {
    const o = -2.2 + i * 0.55;
    for (const s of signs) {
      k.slab(m.bronze, ax + o - 0.025, ax + o + 0.025, 0.3, 1.5, az + s * 2.55, az + s * 2.62, true, false);
      k.slab(m.bronze, ax + s * 2.55, ax + s * 2.62, 0.3, 1.5, az + o - 0.025, az + o + 0.025, true, false);
    }
  }
  for (let j = 0; j < 4; j++) {
    const y = 0.45 + j * 0.3;
    for (const s of signs) {
      k.slab(m.bronze, ax - 2.6, ax + 2.6, y, y + 0.04, az + s * 2.55, az + s * 2.62, true, false);
      k.slab(m.bronze, ax + s * 2.55, ax + s * 2.62, y, y + 0.04, az - 2.6, az + 2.6, true, false);
    }
  }
  horns(w, m.bronze, ax - 2.5, ax + 2.5, 3.0, az - 2.5, az + 2.5, 0.55, 0.14);
  for (const s of signs) k.rod(m.bronze, [ax + s * 2.7, 1.8, az - 2.2], [ax + s * 2.7, 1.8, az + 6.6], 0.06, 6); // the staves
  k.prismZY(m.earth, ax - 1.4, ax + 1.4, [[2.5, 0], [2.5, 3], [11.5, 0]], false);
  // Wood and embers on the altar; the fire itself is a shader.
  k.slab(m.ember, ax - 2.1, ax + 2.1, 3.05, 3.2, az - 2.1, az + 2.1, false, false);
  for (let i = 0; i < 5; i++) k.rod(m.cedar, [ax - 1.9, 3.35 + 0.12 * i, az - 1.4 + 0.7 * i], [ax + 1.9, 3.35 + 0.12 * i, az - 1.4 + 0.7 * i], 0.09, 6);
  w.fx(createAltarFireSystem(AMAH * 1.35, { smokeHeight: 26, smoke: true, logs: false, light: true, seed: 21 }), [ax, 3.2, az], AMAH * 14);

  // --- Kiyor and Kano between the altar and the Tent ----------------------------------------
  kiyor(w, [L.kiyor[0], 0, L.kiyor[2]], 3, 0.95);

  return w.finish();
}

// ---------------------------------------------------------------------------
// ERA 2: BAYIS RISHON
// ---------------------------------------------------------------------------

/** Course of dressed stone with a row of cedar beams on top, as in I Melachim 6:36. */
function beamedWall(
  k: Kit, m: Mats, x0: number, x1: number, z0: number, z1: number, t: number, rowH: number,
  gaps: { n?: readonly Hole[]; s?: readonly Hole[]; e?: readonly Hole[]; w?: readonly Hole[] } = {},
): void {
  for (let r = 0; r < 3; r++) k.ring(m.limestone, x0, x1, z0, z1, t, r * rowH, (r + 1) * rowH, gaps);
  k.ring(m.cedar, x0, x1, z0, z1, t + 0.25, 3 * rowH, 3 * rowH + 1, {});
}

/** A bronze pillar of Shlomo: 18 amos high, 12 round, 5-amah capital with network, lilies and pomegranates. */
function bronzePillar(w: Workshop, x: number, z: number): void {
  const { kit: k, m } = w;
  const R = 6 / Math.PI;
  k.lathe(m.bronze, x, 0, z, [
    [0.001, 0], [R + 0.55, 0], [R + 0.55, 0.45], [R + 0.22, 0.7], [R, 0.95], [R * 0.985, 9], [R, 17.2], [R + 0.14, 17.5], [R, 18],
  ], 28, true);
  k.lathe(m.bronze, x, 18, z, [
    [R, 0], [R + 0.55, 0.45], [R + 0.5, 2.0], [R + 0.85, 2.8], [R + 1.3, 3.6], [R + 1.65, 4.4], [R + 1.55, 5.0],
    [R + 1.2, 5.0], [R + 0.9, 4.0], [0.3, 3.2], [0.001, 3.2],
  ], 28, true);
  for (const y of [19.3, 19.95]) k.add(m.bronze, new THREE.TorusGeometry(R + 0.55, 0.05, 5, 36).rotateX(Math.PI / 2).translate(x, y, z), false);
  k.mark(x - R - 0.6, x + R + 0.6, 0, 18, z - R - 0.6, z + R + 0.6);
  k.mark(x - R - 1.6, x + R + 1.6, 18, 23, z - R - 1.6, z + R + 1.6);
}

/** A bronze ox, 3 amos long, facing +X. Built once and instanced. */
function oxGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(new THREE.SphereGeometry(1, 12, 8).scale(1.4, 0.82, 0.78).translate(0, 2.0, 0));
  parts.push(new THREE.SphereGeometry(0.55, 10, 8).translate(1.55, 2.2, 0));
  parts.push(new THREE.SphereGeometry(0.34, 8, 6).scale(1.1, 0.8, 1).translate(1.95, 2.0, 0));
  for (const sx of [-0.85, 0.85]) {
    for (const sz of [-0.42, 0.42]) parts.push(new THREE.CylinderGeometry(0.16, 0.13, 1.5, 7).translate(sx, 0.75, sz));
  }
  for (const sz of [-1, 1]) {
    parts.push(new THREE.ConeGeometry(0.1, 0.62, 6).rotateX(sz * -0.9).translate(1.45, 2.8, sz * 0.4));
    parts.push(new THREE.ConeGeometry(0.1, 0.25, 6).rotateZ(Math.PI / 2.5).translate(1.3, 2.4, sz * 0.62));
  }
  parts.push(new THREE.CylinderGeometry(0.04, 0.03, 1.1, 5).rotateZ(1.1).translate(-1.55, 1.9, 0));
  return mergeGeometries(parts.map((g) => g.toNonIndexed()), false)!;
}

/** The Yam Shel Shlomo and its twelve oxen, three facing each quarter of the compass. */
function yamShelShlomo(w: Workshop, cx: number, cz: number): void {
  const { kit: k, m } = w;
  const oxen: THREE.Matrix4[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + Math.PI / 12;
    oxen.push(mx([cx + Math.cos(a) * 3.35, 0, cz + Math.sin(a) * 3.35], [0, -a, 0]));
  }
  batch(w, m.bronze, oxGeometry(), oxen, 'yam-oxen');
  k.lathe(m.bronze, cx, 0, cz, [
    [0.001, 2.9], [2.5, 2.9], [3.8, 3.15], [4.7, 3.85], [5.0, 5.0], [5.05, 7.3], [5.3, 7.9], [5.9, 8.35], [5.75, 8.45],
    [5.35, 8.25], [4.95, 7.6], [4.9, 7.3], [4.8, 3.6], [0.001, 3.4],
  ], 56);
  for (const y of [6.9, 7.3]) k.add(m.bronze, new THREE.TorusGeometry(5.08, 0.1, 5, 56).rotateX(Math.PI / 2).translate(cx, y, cz), false);
  const gourds: THREE.Matrix4[] = [];
  for (const y of [6.7, 7.5]) for (let i = 0; i < 44; i++) {
    const a = (i / 44) * TAU;
    gourds.push(mx([cx + Math.cos(a) * 5.12, y, cz + Math.sin(a) * 5.12]));
  }
  batch(w, m.bronze, new THREE.SphereGeometry(0.2, 6, 4), gourds, 'yam-gourds');
  w.basin(cx, 7.35, cz, 4.85);
  k.mark(cx - 4.1, cx + 4.1, 0, 8.5, cz - 4.1, cz + 4.1); // inscribed square of the round sea
}

/** A wheeled Mechonah, 4 × 4 × 3 amos, with a basin on top. */
function mechonah(w: Workshop, x: number, z: number): void {
  const { kit: k, m } = w;
  for (const sx of signs) for (const sz of signs) k.slab(m.bronze, x + sx * 1.9 - 0.12, x + sx * 1.9 + 0.12, 0.7, 2.7, z + sz * 1.9 - 0.12, z + sz * 1.9 + 0.12, true, false);
  for (const s of signs) {
    k.slab(m.bronze, x - 1.75, x + 1.75, 0.95, 2.5, z + s * 1.8 - 0.06, z + s * 1.8 + 0.06, true, false);
    k.slab(m.relief, x - 1.45, x + 1.45, 1.15, 2.3, z + s * 1.86 - 0.03, z + s * 1.86 + 0.03, true, false);
    k.slab(m.bronze, x + s * 1.8 - 0.06, x + s * 1.8 + 0.06, 0.95, 2.5, z - 1.75, z + 1.75, true, false);
    k.slab(m.relief, x + s * 1.86 - 0.03, x + s * 1.86 + 0.03, 1.15, 2.3, z - 1.45, z + 1.45, true, false);
  }
  k.slab(m.bronze, x - 2, x + 2, 2.5, 2.7, z - 2, z + 2, true, false);
  k.slab(m.bronze, x - 2, x + 2, 0.7, 0.9, z - 2, z + 2, true, false);
  for (const sx of signs) for (const sz of signs) {
    const wx = x + sx * 2.15;
    const wz = z + sz * 1.3;
    k.add(m.bronze, new THREE.CylinderGeometry(0.75, 0.75, 0.16, 16).rotateZ(Math.PI / 2).translate(wx, 0.75, wz), false);
    for (const a of [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]) {
      k.rod(m.bronze, [wx + sx * 0.1, 0.75 + Math.cos(a) * 0.74, wz + Math.sin(a) * 0.74], [wx + sx * 0.1, 0.75 - Math.cos(a) * 0.74, wz - Math.sin(a) * 0.74], 0.045, 5);
    }
  }
  k.lathe(m.bronze, x, 0, z, [[0.001, 2.7], [0.9, 2.75], [1.75, 3.0], [2.05, 3.5], [2.0, 4.0], [1.86, 4.0], [1.86, 3.5], [1.0, 3.1], [0.001, 3.05]], 28);
  w.basin(x, 3.85, z, 1.86);
  k.mark(x - 2.2, x + 2.2, 0, 4, z - 2.2, z + 2.2);
}

function buildRishon(m: Mats, record: boolean): BuiltEra {
  const w = new Workshop(m, 'Bayis Rishon', record);
  const k = w.kit;
  const L = ERA_LAYOUT.bayis_rishon;
  const ic = L.innerCourt;
  const oc = L.outerCourt;
  const { x0: hx0, x1: hx1, height: H } = L.house;

  // --- Courts: pavement and walls of three rows of hewn stone and a row of cedar beams ------
  k.slab(m.pave, oc.x0 - 4, oc.x1 + 4, 0, 0.03, oc.z0 - 4, oc.z1 + 4, true, false);
  k.slab(m.pave, ic.x0 - 3, ic.x1 + 3, 0.03, 0.06, ic.z0 - 3, ic.z1 + 3, true, false);
  const gate: Hole[] = [{ a: -5, b: 5, y0: 0, y1: 99 }];
  beamedWall(k, m, ic.x0, ic.x1, ic.z0, ic.z1, 3, 2, { e: gate });
  beamedWall(k, m, oc.x0, oc.x1, oc.z0, oc.z1, 4, 2.5, { e: [{ a: -8, b: 8, y0: 0, y1: 99 }] });

  // --- The House: 60 × 20 × 30, windows, and gold within -------------------------------------
  const windows: Hole[] = range(5).map((i) => ({ a: -111.5 + 8 * i, b: -108.5 + 8 * i, y0: 20, y1: 26 }));
  k.wall(m.limestone, 'x', hx0, hx1, 10, 16, 0, H, windows);
  k.wall(m.limestone, 'x', hx0, hx1, -16, -10, 0, H, windows);
  k.wall(m.limestone, 'z', -10, 10, hx0, -134, 0, H);
  k.wall(m.limestone, 'z', -10, 10, -74, hx1, 0, H, [{ a: -5, b: 5, y0: 0, y1: 20 }]);
  k.slab(m.cedar, hx0 - 0.3, hx1 + 0.3, H, H + 1, -16.3, 16.3);
  k.slab(m.gold, -134, -74, 0, 0.08, -10, 10, true, false);
  for (const s of signs) {
    const [za, zb] = s < 0 ? [-10, -9.82] : [9.82, 10];
    k.wall(m.relief, 'x', -134, -114.5, za, zb, 0.08, 20, [], true);
    k.wall(m.relief, 'x', -114.5, -74, za, zb, 0.08, H, windows.map((h) => ({ ...h })));
  }
  k.slab(m.relief, -134, -133.82, 0.08, 20, -10, 10, true, false);
  k.wall(m.relief, 'z', -10, 10, -74, -73.82, 0.08, H, [{ a: -5, b: 5, y0: 0, y1: 20 }]);
  k.slab(m.relief, -114.5, -74, H - 0.2, H, -10, 10, true, false);
  k.slab(m.relief, -134, -114.5, 20, 20.4, -10, 10, true, false);
  k.wall(m.relief, 'z', -10, 10, -114.5, -113.5, 0, 20, [{ a: -3, b: 3, y0: 0, y1: 10 }]);
  for (const s of signs) {
    const [za, zb] = s < 0 ? [-7.5, -5.1] : [5.1, 7.5];
    k.slab(m.relief, -74.5, -74.18, 0.08, 20, za, zb, true, false); // folded doors of the Heichal
    k.slab(m.relief, -68.32, -68, 0, 20, za, zb, true, false);
  }
  // Paroches before the Devir, drawn aside.
  for (const s of signs) k.slab(m.tapestry, -113.4, -113.3, 0.5, 9.8, s < 0 ? -9.8 : 3.2, s < 0 ? -3.2 : 9.8, false, false);

  // --- Yatzi'a: three storeys, 5, 6 and 7 amos wide, each 5 amos high ------------------------
  for (let i = 0; i < 3; i++) {
    const y0 = i * 5;
    const y1 = y0 + 5;
    const out = 16 + 5 + i;
    const west = hx0 - (5 + i);
    for (const s of signs) {
      const [za, zb] = s < 0 ? [-out, -16] : [16, out];
      k.slab(m.limestone, west, hx1, y0, y1 - 0.35, za, zb);
      k.slab(m.cedar, west - 0.2, hx1, y1 - 0.35, y1, s < 0 ? za - 0.2 : za, s < 0 ? zb : zb + 0.2);
    }
    k.slab(m.limestone, west, hx0, y0, y1 - 0.35, -16, 16);
    k.slab(m.cedar, west - 0.2, hx0, y1 - 0.35, y1, -16, 16);
  }

  // --- Ulam, 20 wide and 10 deep, with Yachin and Boaz before it -----------------------------
  k.wall(m.limestone, 'x', -68, -58, 10, 16, 0, H);
  k.wall(m.limestone, 'x', -68, -58, -16, -10, 0, H);
  k.slab(m.cedar, -68, -57.7, H, H + 1, -16.3, 16.3);
  k.slab(m.limestone, -68, -57, 0.06, 0.12, -10, 10, true, false);
  bronzePillar(w, L.pillarX, 7.5);
  bronzePillar(w, L.pillarX, -7.5);

  // --- Devir: Aron under the Cheruvim of Shlomo ------------------------------------------------
  aron(w, [-124, 0, 0]);
  for (const s of signs) bigCheruv(w, [-126.6, 0, s * 5]);

  // --- Heichal: ten Menoros, ten Shulchanos, golden altar ------------------------------------
  const slots = [-109, -102, -95, -88, -81];
  for (const s of signs) {
    slots.forEach((x, i) => {
      flames(w, menorah(w, [x, 0, s * 7.6]), 30 + (s > 0 ? 0 : 20) + i * 7, i === 2);
      shulchan(w, [x, 0, s * 3.2]);
    });
  }
  flames(w, menorah(w, [-77.5, 0, 7.6]), 3, true); // the Menorah and Shulchan of Moshe
  shulchan(w, [-77.5, 0, -7.6]);
  incense(w, incenseAltar(w, [-111.4, 0, 0]), 6);

  // --- Altar of bronze, 20 × 20 × 10, with a long ramp ---------------------------------------
  const [ax] = L.altar;
  k.slab(m.bronze, ax - 10, ax + 10, 0, 10, -10, 10);
  k.slab(m.bronze, ax - 10.3, ax + 10.3, 4.6, 4.8, -10.3, 10.3, true, false);
  k.slab(m.bronze, ax - 10.3, ax + 10.3, 9.9, 10.1, -10.3, 10.3, true, false);
  horns(w, m.bronze, ax - 10, ax + 10, 10, -10, 10, 1.6, 0.35);
  k.slab(m.ember, ax - 8.4, ax + 8.4, 10.1, 10.4, -8.4, 8.4, false, false);
  k.prismZY(m.limestone, ax - 4, ax + 4, [[10, 0], [10, 10], [40, 0]]);
  w.fx(createAltarFireSystem(AMAH * 6, { smokeHeight: 55, smoke: true, logs: true, light: true, seed: 31 }), [ax, 10.4, 0], AMAH * 40);

  // --- Yam Shel Shlomo and the ten Mechonos --------------------------------------------------
  yamShelShlomo(w, L.sea[0], L.sea[2]);
  for (const s of signs) for (const x of [-100, -85, -70, -55, -40]) mechonah(w, x, s * 28);

  return w.finish();
}

// ---------------------------------------------------------------------------
// ERA 3: BAYIS SHENI
// ---------------------------------------------------------------------------

/** The nearest level of a row of columns: rows of columns and a roof, as in a stoa along the wall of Har HaBayis. */
function stoas(w: Workshop): void {
  const { kit: k, m } = w;
  const colGeo = new THREE.CylinderGeometry(0.8, 0.9, 18, 10).translate(0, 9, 0);
  const cols: THREE.Matrix4[] = [];
  const row = (axis: 'x' | 'z', c: number, from: number, to: number, skip: (u: number) => boolean, height: number): void => {
    for (let u = from; u <= to; u += 8) {
      if (skip(u)) continue;
      cols.push(mx(axis === 'x' ? [u, 0, c] : [c, 0, u], [0, 0, 0], [1, height / 18, 1]));
    }
  };
  const gate = (u: number): boolean => Math.abs(u) < 8;
  // East and west stoas, 22 amos deep, 18 high.
  for (const s of signs) {
    row('z', s * 226, -232, 232, gate, 18);
    row('z', s * 236, -232, 232, gate, 18);
    for (const [a, b] of [[-240, -7], [7, 240]]) k.slab(m.cedar, s < 0 ? -244 : 222, s < 0 ? -222 : 244, 18, 19, a, b);
  }
  // North stoa. The Tadi gate is in the middle.
  row('x', -226, -216, 216, gate, 18);
  row('x', -236, -216, 216, gate, 18);
  for (const [a, b] of [[-222, -7], [7, 222]]) k.slab(m.cedar, a, b, 18, 19, -244, -222);
  // South stoa: four rows, taller, with the two Huldah gates left open.
  const south = (u: number): boolean => Math.abs(Math.abs(u) - 20) < 8;
  for (const z of [206, 216, 226, 236]) row('x', z, -216, 216, south, 26);
  for (const [a, b] of [[-222, -28], [-12, 12], [28, 222]]) k.slab(m.cedar, a, b, 26, 27, 204, 244);
  batch(w, m.limestone, colGeo, cols, 'stoa-columns');
}

/** The Soreg: a latticed fence ten handbreadths high, with thirteen breaches. Middos 2:3. */
function soreg(w: Workshop, x0: number, x1: number, z0: number, z1: number): void {
  const { kit: k, m } = w;
  const H = 10 / 6;
  const sides: { axis: 'x' | 'z'; c: number; a0: number; a1: number }[] = [
    { axis: 'x', c: z1, a0: x0, a1: x1 },
    { axis: 'z', c: x1, a0: z1, a1: z0 },
    { axis: 'x', c: z0, a0: x1, a1: x0 },
    { axis: 'z', c: x0, a0: z0, a1: z1 },
  ];
  const total = sides.reduce((n, s) => n + Math.abs(s.a1 - s.a0), 0);
  const gaps = range(13).map((i) => ((i + 0.5) * total) / 13);
  const bars: THREE.Matrix4[] = [];
  const posts: THREE.Matrix4[] = [];
  const lean = Math.atan2(1.2, H);
  let at = 0;
  for (const side of sides) {
    const len = Math.abs(side.a1 - side.a0);
    const dir = Math.sign(side.a1 - side.a0);
    const holes: Hole[] = [];
    for (const g of gaps) {
      if (g >= at && g <= at + len) {
        const u = side.a0 + dir * (g - at);
        holes.push({ a: u - 1.2, b: u + 1.2, y0: 0, y1: 99 });
      }
    }
    const lo = Math.min(side.a0, side.a1);
    const hi = Math.max(side.a0, side.a1);
    k.wall(m.limestone, side.axis, lo, hi, side.c - 0.08, side.c + 0.08, 0, 0.12, holes);
    k.wall(m.limestone, side.axis, lo, hi, side.c - 0.08, side.c + 0.08, H - 0.12, H, holes);
    for (let u = lo + 0.6; u < hi - 0.3; u += 1.2) {
      if (holes.some((h) => u > h.a - 0.6 && u < h.b + 0.6)) continue;
      const p: V3 = side.axis === 'x' ? [u, H / 2, side.c] : [side.c, H / 2, u];
      const axisRot = (sign: number): V3 => (side.axis === 'x' ? [0, 0, sign * lean] : [sign * lean, 0, 0]);
      bars.push(mx(p, axisRot(1)), mx(p, axisRot(-1)));
    }
    for (let u = lo + 2; u < hi - 1; u += 4.8) {
      if (holes.some((h) => u > h.a - 0.4 && u < h.b + 0.4)) continue;
      posts.push(mx(side.axis === 'x' ? [u, H / 2, side.c] : [side.c, H / 2, u]));
    }
    at += len;
  }
  batch(w, m.limestone, new THREE.BoxGeometry(0.06, Math.hypot(1.2, H), 0.06), bars, 'soreg-lattice');
  batch(w, m.limestone, new THREE.BoxGeometry(0.28, H + 0.1, 0.28), posts, 'soreg-posts');
}

/** A small room with walls on all sides, a doorway, and a flat roof. */
function chamber(w: Workshop, x0: number, x1: number, z0: number, z1: number, y0: number, h: number, door: 'n' | 's', roof = true): void {
  const { kit: k, m } = w;
  const hole: Hole[] = [{ a: mid(x0, x1) - 2, b: mid(x0, x1) + 2, y0, y1: y0 + 9 }];
  k.ring(m.limestone, x0 + 0.8, x1 - 0.8, z0 + 0.8, z1 - 0.8, 0.8, y0, y0 + h, door === 'n' ? { n: hole } : { s: hole });
  if (roof) k.slab(m.cedar, x0 - 0.3, x1 + 0.3, y0 + h, y0 + h + 0.8, z0 - 0.3, z1 + 0.3);
}

function buildSheni(m: Mats, record: boolean): BuiltEra {
  const w = new Workshop(m, 'Bayis Sheni', record);
  const k = w.kit;
  const L = ERA_LAYOUT.bayis_sheni;
  const lv = L.levels;
  const sr = L.soreg;
  const az = L.azarah;
  const nz = L.nashim;
  const HALF = az.halfWidth; // 67.5
  const T = 3; // wall thickness
  const wallTop = lv.kohanim + 30; // the high walls of the Azarah
  const nashimTop = lv.nashim + 25;
  const eastTop = lv.yisrael + 22;

  // --- Har HaBayis: wall, five gates, stoas ---------------------------------------------------
  const gateHole = (c: number): Hole => ({ a: c - 5, b: c + 5, y0: 0, y1: 10 });
  k.ring(m.limestone, -244, 244, -244, 244, 6, 0, 12, {
    e: [gateHole(0)], // Shushan
    w: [gateHole(0)], // Kiponus
    n: [gateHole(0)], // Tadi
    s: [gateHole(-20), gateHole(20)], // the two Huldah gates
  });
  stoas(w);

  // --- Chel, steps and Soreg ----------------------------------------------------------------
  const wx0 = az.x0 - T;
  const wx1 = nz.x1 + T;
  const wz = HALF + T;
  k.slab(m.pave, sr.x0, sr.x1, 0, 0.05, -sr.halfWidth, sr.halfWidth, true, false);
  for (let i = 0; i < 12; i++) {
    const d = 6 - 0.5 * i;
    k.slab(m.limestone, wx0 - d, wx1 + d, 0.05, 0.5 * (i + 1), -wz - d, wz + d);
  }
  soreg(w, sr.x0, sr.x1, -sr.halfWidth, sr.halfWidth);

  // --- Ezras Nashim: 135 × 135, four corner chambers, gallery, fifteen steps -------------------
  k.slab(m.limestone, nz.x0, wx1, 0, lv.nashim, -wz, wz);
  k.slab(m.pave, nz.x0, nz.x1, lv.nashim, lv.nashim + 0.04, -HALF, HALF, true, false);
  const nashimGate = (c: number): Hole => ({ a: c - 5, b: c + 5, y0: lv.nashim, y1: lv.nashim + 20 });
  const gx = mid(nz.x0, nz.x1);
  k.wall(m.limestone, 'x', nz.x0, wx1, -wz, -HALF, 0, nashimTop, [nashimGate(gx)]);
  k.wall(m.limestone, 'x', nz.x0, wx1, HALF, wz, 0, nashimTop, [nashimGate(gx)]);
  k.wall(m.limestone, 'z', -HALF, HALF, nz.x1, wx1, 0, nashimTop, [nashimGate(0)]);
  const chambers: [string, number, number, 'n' | 's'][] = [
    ['Etzim', nz.x1 - 40, -HALF, 's'],
    ['Nezirim', nz.x1 - 40, HALF - 40, 'n'],
    ['Metzora’im', nz.x0, -HALF, 's'],
    ['Shemanim', nz.x0, HALF - 40, 'n'],
  ];
  for (const [, cx, cz, door] of chambers) chamber(w, cx, cx + 40, cz, cz + 40, lv.nashim, 12, door, false);
  // Gallery for the women, on posts, round three walls.
  const gy = lv.nashim + 12;
  k.slab(m.cedar, nz.x0 + 1, nz.x1 - 0.2, gy, gy + 0.4, -HALF + 0.2, -HALF + 4);
  k.slab(m.cedar, nz.x0 + 1, nz.x1 - 0.2, gy, gy + 0.4, HALF - 4, HALF - 0.2);
  k.slab(m.cedar, nz.x1 - 4, nz.x1 - 0.2, gy, gy + 0.4, -HALF + 4, HALF - 4);
  const posts: THREE.Matrix4[] = [];
  for (let u = nz.x0 + 4; u < nz.x1 - 3; u += 7) posts.push(mx([u, lv.nashim + 6, -HALF + 3.8]), mx([u, lv.nashim + 6, HALF - 3.8]));
  for (let u = -HALF + 7; u < HALF - 6; u += 7) posts.push(mx([nz.x1 - 3.8, lv.nashim + 6, u]));
  batch(w, m.cedar, new THREE.BoxGeometry(0.5, 12, 0.5), posts, 'gallery-posts');
  for (const s of signs) k.slab(m.cedar, nz.x0 + 1, nz.x1 - 0.2, gy + 0.4, gy + 1.5, s * (HALF - 4) - 0.08, s * (HALF - 4) + 0.08, true, false);
  // Fifteen curved steps, half a threshing floor, up to the Nikanor gate.
  for (let i = 1; i <= 15; i++) {
    const r = 6 + 0.5 * (15 - i);
    const g = new THREE.CylinderGeometry(r, r, 0.5 * i, 40, 1, false, 0, Math.PI).translate(az.x1 + T, lv.nashim + 0.25 * i, 0);
    k.add(m.shish, g, true, true);
  }

  // --- Azarah: floors, steps between the courts, walls, gates -------------------------------
  k.slab(m.limestone, az.x0 - T, 10, 0, lv.kohanim, -HALF - T, HALF + T);
  k.slab(m.pave, az.x0, 10, lv.kohanim, lv.kohanim + 0.04, -HALF, HALF, true, false);
  k.slab(m.limestone, 14, az.x1 + T, 0, lv.yisrael, -HALF - T, HALF + T);
  k.slab(m.pave, 14, az.x1, lv.yisrael, lv.yisrael + 0.04, -HALF, HALF, true, false);
  [14.5, 15, 15.5, 16].forEach((top, i) => k.slab(m.limestone, 13 - i, 14 - i, 0, top, -HALF, HALF));
  k.slab(m.pave, 10, 14, lv.kohanim, lv.kohanim + 0.04, -HALF, HALF, true, false);
  k.wall(m.limestone, 'z', -HALF, HALF, az.x0 - T, az.x0, 0, wallTop);
  k.wall(m.limestone, 'x', az.x0 - T, az.x1, -HALF - T, -HALF, 0, wallTop);
  k.wall(m.limestone, 'x', az.x0 - T, az.x1, HALF, HALF + T, 0, wallTop);
  // The wall between the courts, low in the east, with the Nikanor gate.
  k.wall(m.limestone, 'z', -HALF - T, HALF + T, az.x1, az.x1 + T, 0, eastTop, [{ a: -5, b: 5, y0: lv.yisrael, y1: lv.yisrael + 20 }]);
  k.slab(m.bronze, az.x1 - 0.4, az.x1 + T + 0.5, lv.yisrael, lv.yisrael + 20, -6.6, -5, true, false);
  k.slab(m.bronze, az.x1 - 0.4, az.x1 + T + 0.5, lv.yisrael, lv.yisrael + 20, 5, 6.6, true, false);
  k.slab(m.bronze, az.x1 - 0.4, az.x1 + T + 0.5, lv.yisrael + 20, lv.yisrael + 21.6, -6.6, 6.6, true, false);
  for (const s of signs) k.slab(m.bronze, az.x1 - 5, az.x1 - 4.7, lv.yisrael, lv.yisrael + 20, s < 0 ? -5 : 0.4, s < 0 ? -0.4 : 5, true, false); // doors folded back
  // The seven gates: three north, three south, and Nikanor. Doorways in the inner face of the wall.
  for (const s of signs) {
    for (const x of [-80, -50, -20]) {
      const zf = s * (HALF - 0.4);
      const [za, zb] = s < 0 ? [zf, zf + 0.4] : [zf - 0.4, zf];
      k.slab(m.dark, x - 4, x + 4, lv.kohanim, lv.kohanim + 18, za, zb, false, false);
      for (const d of signs) k.slab(m.gold, x + d * 4.6 - 0.5, x + d * 4.6 + 0.5, lv.kohanim, lv.kohanim + 20, s < 0 ? zf : zf - 0.4, s < 0 ? zf + 0.4 : zf, true, false);
      k.slab(m.gold, x - 5.1, x + 5.1, lv.kohanim + 18, lv.kohanim + 20, s < 0 ? zf : zf - 0.4, s < 0 ? zf + 0.4 : zf, true, false);
    }
  }
  // Six chambers: HaMelach, HaParvah, HaMedichin on the north; HaEtz, HaGolah, HaGazis on the south.
  const cy = lv.kohanim;
  chamber(w, -160, -140, -HALF, -HALF + 12, cy, 12, 's'); // HaMelach
  chamber(w, -140, -120, -HALF, -HALF + 12, cy, 12, 's'); // HaParvah
  chamber(w, -120, -100, -HALF, -HALF + 12, cy, 12, 's'); // HaMedichin
  chamber(w, -160, -140, HALF - 12, HALF, cy, 12, 'n'); // HaEtz
  chamber(w, -140, -120, HALF - 12, HALF, cy, 12, 'n'); // HaGolah
  chamber(w, -120, -100, HALF - 12, HALF + 9, cy, 12, 'n'); // HaGazis, half in the Azarah and half outside
  k.slab(m.redLine, -118.5, -101.5, cy + 0.04, cy + 0.1, HALF - 0.2, HALF + 0.2, false, false);
  k.slab(m.shish, -132, -128, cy + 12.8, cy + 13.3, -HALF + 3, -HALF + 7, true, false); // the bath of the Kohen Gadol on HaParvah
  w.basin(-130, cy + 13.3, -HALF + 5, 1.8);

  // --- Mizbeach HaOlah: 32 × 32 at the base, whitewashed, with a Kevesh 32 × 16 --------------
  const [ax, ay] = L.altar;
  k.slab(m.whitewash, ax - 16, ax + 16, ay, ay + 1, -16, 16);
  k.slab(m.whitewash, ax - 15, ax + 15, ay + 1, ay + 6, -15, 15);
  k.slab(m.whitewash, ax - 14, ax + 14, ay + 6, ay + 9, -14, 14);
  k.ring(m.redLine, ax - 15, ax + 15, -15, 15, 0.04, ay + 4.9, ay + 5.1);
  for (const sx of signs) for (const sz of signs) k.slab(m.whitewash, ax + sx * 13 - 0.5, ax + sx * 13 + 0.5, ay + 9, ay + 10, sz * 13 - 0.5, sz * 13 + 0.5, true, false);
  k.slab(m.ember, ax - 12, ax + 12, ay + 9, ay + 9.1, -12, 12, false, false);
  k.prismZY(m.whitewash, ax - 8, ax + 8, [[14, ay], [14, ay + 9], [46, ay]]);
  w.fx(createAltarFireSystem(AMAH * 7, { smokeHeight: 85, smoke: true, logs: true, light: true, seed: 41 }), [ax + 2, ay + 9.1, 0], AMAH * 60);
  w.fx(createAltarFireSystem(AMAH * 2.4, { smoke: false, logs: true, light: false, seed: 47 }), [ax - 8, ay + 9.1, 8], AMAH * 14);

  // --- Kiyor with twelve spigots, and twelve steps to the Ulam -------------------------------
  kiyor(w, [-34.5, lv.kohanim, 7], 12, 1);
  for (let i = 0; i < 12; i++) k.slab(m.shish, -40 - i, -39 - i, lv.kohanim, lv.kohanim + 0.5 * (i + 1), -12, 12);

  // --- Beis HaMitbachayim: 24 rings, eight posts, marble tables -----------------------------
  const ringsMat: THREE.Matrix4[] = [];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) ringsMat.push(mx([ax - 7.5 + 5 * c, lv.kohanim + 0.1, -19 - 3 * r]));
  batch(w, m.bronze, new THREE.TorusGeometry(0.5, 0.07, 5, 12).rotateX(Math.PI / 2), ringsMat, 'slaughter-rings');
  for (let i = 0; i < 8; i++) {
    const x = ax - 14 + 4 * i;
    k.slab(m.limestone, x - 0.35, x + 0.35, lv.kohanim, lv.kohanim + 4, -37.35, -36.65);
    k.slab(m.cedar, x - 0.45, x + 0.45, lv.kohanim + 4, lv.kohanim + 4.5, -37.45, -36.55, true, false);
    for (const h of [5.5, 6.5, 7.5]) k.slab(m.bronze, x - 0.05, x + 0.05, lv.kohanim + h - 0.5, lv.kohanim + h - 0.45, -36.55, -36.1, false, false);
    if (i < 7) k.slab(m.marmora, x + 1, x + 3, lv.kohanim, lv.kohanim + 1.5, -37.5, -36.5, true, false);
  }

  // --- The Heichal: 100 amos wide in front, 70 behind, 100 high, in three-colour marble ---------
  const U = lv.ulam;
  const E = L.heichalEast;
  const base = lv.kohanim;
  const lowerTop = base + 46; // 62: the Heichal walls are 40 amos above the 6-amah foundation
  k.slab(m.limestone, -73, E, base, U, -50, 50);
  k.slab(m.limestone, -151, -73, base, U, -35, 35);
  // Ulam: facade with a 40 × 20 doorway, end walls, and the Heichal's own front wall.
  k.wall(m.wave, 'z', -50, 50, -56, E, U, lowerTop, [{ a: -10, b: 10, y0: U, y1: lowerTop }]);
  k.wall(m.wave, 'z', -50, -45, -73, -56, U, lowerTop);
  k.wall(m.wave, 'z', 45, 50, -73, -56, U, lowerTop);
  k.wall(m.wave, 'z', -45, 45, -73, -67, U, lowerTop, [{ a: -5, b: 5, y0: U, y1: U + 20 }]);
  k.slab(m.shish, -67, -56, U, U + 0.05, -45, 45, true, false);
  // The body: marble masses round a hollow of 40 × 20 and 20 × 20, then the upper chamber.
  k.slab(m.wave, -151, -73, U, lowerTop, 10, 35);
  k.slab(m.wave, -151, -73, U, lowerTop, -35, -10);
  k.slab(m.wave, -151, -134, U, lowerTop, -10, 10);
  k.slab(m.shish, -151.6, -72.4, lowerTop, lowerTop + 5, -35.6, 35.6);
  k.slab(m.shish, -73.6, E + 0.6, lowerTop, lowerTop + 5, -50.6, 50.6);
  const top = lowerTop + 5 + 40 + 5; // 112, under the parapet
  k.slab(m.wave, -151, -73, lowerTop + 5, top, -35, 35);
  k.slab(m.wave, -73, E, lowerTop + 5, top, -50, 50);
  const outline: readonly (readonly [number, number])[] = [
    [E, -50], [E, 50], [-73, 50], [-73, 35], [-151, 35], [-151, -35], [-73, -35], [-73, -50],
  ];
  const spikes: THREE.Matrix4[] = [];
  outline.forEach(([px, pz], i) => {
    const [qx, qz] = outline[(i + 1) % outline.length]!;
    const len = Math.hypot(qx - px, qz - pz);
    k.slab(m.shish, Math.min(px, qx) - 0.35, Math.max(px, qx) + 0.35, top, top + 3, Math.min(pz, qz) - 0.35, Math.max(pz, qz) + 0.35, true, false);
    for (let u = 0; u < len; u += 1.4) {
      spikes.push(mx([px + ((qx - px) * u) / len, top + 3, pz + ((qz - pz) * u) / len]));
    }
  });
  batch(w, m.gold, new THREE.ConeGeometry(0.1, 1, 5).translate(0, 0.5, 0), spikes, 'kalei-orev');
  // Five beams over the Ulam doorway, each one amah longer on each side, with a course of stones between.
  for (let i = 0; i < 5; i++) {
    const y0 = lowerTop + 1.5 * i;
    const half = 11 + i;
    k.slab(m.cedar, E - 0.8, E + 1.2, y0, y0 + 1, -half, half);
    if (i < 4) k.slab(m.shish, E - 0.8, E + 1.2, y0 + 1, y0 + 1.5, -half - 1, half + 1, true, false);
  }
  // Gold within: floor, walls and ceiling of the Heichal and the Kodesh HaKodashim.
  k.slab(m.gold, -134, -73, U, U + 0.08, -10, 10, true, false);
  for (const s of signs) k.slab(m.relief, -134, -73, U + 0.08, lowerTop, s < 0 ? -10 : 9.8, s < 0 ? -9.8 : 10, true, false);
  k.slab(m.relief, -134, -133.8, U + 0.08, lowerTop, -10, 10, true, false);
  k.wall(m.relief, 'z', -10, 10, -73, -72.8, U + 0.08, lowerTop, [{ a: -5, b: 5, y0: U, y1: U + 20 }]);
  k.slab(m.relief, -134, -73, lowerTop - 0.2, lowerTop, -10, 10, true, false);
  // Doors folded back against the jambs, inside and out.
  for (const s of signs) {
    const [za, zb] = s < 0 ? [-7.5, -5.1] : [5.1, 7.5];
    k.slab(m.relief, -73.4, -73, U, U + 20, za, zb, true, false);
    k.slab(m.relief, -67.4, -67, U, U + 20, za, zb, true, false);
  }
  // Two Paroches with an amah between them (Amah Traksin), drawn aside.
  for (const x of [-113.05, -113.95]) {
    for (const s of signs) k.slab(m.tapestry, x - 0.05, x + 0.05, U + 0.5, lowerTop - 0.5, s < 0 ? -9.8 : 2.2, s < 0 ? -2.2 : 9.8, false);
  }
  // Golden vine over the door of the Heichal.
  for (let i = 0; i < 8; i++) k.rod(m.gold, [-66.7, lowerTop - 19.6 + 2.2 * i, -9], [-66.7, lowerTop - 19.6 + 2.2 * i, 9], 0.05, 5);
  for (const z of [-8, -4, 0, 4, 8]) k.rod(m.gold, [-66.7, lowerTop - 20, z], [-66.7, lowerTop - 3, z], 0.07, 5);
  const rng = seededRandom(52);
  const grapes: THREE.Matrix4[] = [];
  for (let i = 0; i < 46; i++) grapes.push(mx([-66.4, lowerTop - 19 + rng() * 15, -8.5 + rng() * 17]));
  batch(w, m.gold, new THREE.SphereGeometry(0.3, 6, 4), grapes, 'golden-vine-clusters');
  // Heichal furnishings. There is no Aron: only the Even HaShtiyah, three etzba'os high.
  flames(w, menorah(w, [-100, U, 7.5]), 11, true);
  shulchan(w, [-100, U, -7.5]);
  incense(w, incenseAltar(w, [-96, U, 0]), 5);
  k.slab(m.stone, -125.25, -122.75, U, U + 3 / 24, -2, 2);
  k.mark(-151, -73, U, lowerTop, -35, -10);
  k.mark(-151, -73, U, lowerTop, 10, 35);
  k.mark(-151, -134, U, lowerTop, -10, 10);

  return w.finish();
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------

/** The 500 × 500 amos precinct of the Third Beis HaMikdash as a faint gold grid, in metres. */
function footprintGrid(m: Mats): THREE.Group {
  const g = new THREE.Group();
  g.name = 'Third Temple footprint';
  const half = 250 * AMAH;
  const y = 0.05;
  const bars: THREE.BufferGeometry[] = [];
  const bar = (x0: number, z0: number, x1: number, z1: number, width: number): void => {
    const horizontal = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const geo = new THREE.PlaneGeometry(horizontal ? Math.abs(x1 - x0) : width, horizontal ? width : Math.abs(z1 - z0));
    geo.rotateX(-Math.PI / 2).translate(mid(x0, x1), y, mid(z0, z1));
    bars.push(geo);
  };
  for (const e of [-half, half]) {
    bar(-half, e, half, e, 0.9);
    bar(e, -half, e, half, 0.9);
  }
  for (let i = -4; i <= 4; i++) {
    const c = i * 50 * AMAH;
    if (i === 0) continue;
    bar(-half, c, half, c, 0.18);
    bar(c, -half, c, half, 0.18);
  }
  const merged = mergeGeometries(bars.map((b) => b.toNonIndexed()), false);
  if (merged) {
    const mesh = new THREE.Mesh(merged, m.gridGold);
    mesh.name = 'footprint-lines';
    mesh.renderOrder = 5;
    g.add(mesh);
  }
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(half * 2, half * 2).rotateX(-Math.PI / 2).translate(0, y - 0.01, 0),
    new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.045, depthWrite: false, toneMapped: false }),
  );
  fill.name = 'footprint-fill';
  fill.renderOrder = 4;
  g.add(fill);
  return g;
}

type AlternateEra = Exclude<TempleEraId, 'bayis_shlishi'>;

const BUILDERS: Readonly<Record<AlternateEra, (m: Mats, record: boolean) => BuiltEra>> = {
  mishkan: buildMishkan,
  bayis_rishon: buildRishon,
  bayis_sheni: buildSheni,
};

export function buildTempleEras(
  materials: MaterialLibrary,
  thirdTempleGroups: readonly THREE.Object3D[],
): TempleErasController {
  const group = new THREE.Group();
  group.name = 'Temple eras';
  const built = new Map<AlternateEra, BuiltEra>();
  let mats: Mats | null = null;
  let grid: THREE.Group | null = null;
  let era: TempleEraId = 'bayis_shlishi';
  let atmosphere: AtmosphereState | null = null;

  const show = (id: AlternateEra): BuiltEra => {
    const have = built.get(id);
    if (have) return have;
    mats ??= makeMats(materials);
    const next = BUILDERS[id](mats, false);
    next.group.visible = false;
    if (atmosphere) next.setAtmosphere(atmosphere);
    group.add(next.group);
    built.set(id, next);
    return next;
  };

  return {
    group,
    getEra: () => era,
    setEra(next) {
      if (next === era) return;
      era = next;
      const third = next === 'bayis_shlishi';
      for (const o of thirdTempleGroups) o.visible = third;
      if (!third) {
        show(next);
        if (!grid) {
          mats ??= makeMats(materials);
          grid = footprintGrid(mats);
          group.add(grid);
        }
      }
      for (const [id, b] of built) b.group.visible = id === next;
      if (grid) grid.visible = !third;
    },
    update(elapsed) {
      if (era === 'bayis_shlishi') return;
      built.get(era)?.update(elapsed);
    },
    setAtmosphere(state) {
      atmosphere = state;
      for (const b of built.values()) b.setAtmosphere(state);
    },
  };
}

/**
 * Build one era from scratch and return it with the boxes of its solid parts, in amos. Used to
 * check that a camera pose has a clear view. It does not touch the controller's cache.
 */
export function inspectEra(materials: MaterialLibrary, id: AlternateEra): { group: THREE.Group; solids: readonly THREE.Box3[] } {
  const built = BUILDERS[id](makeMats(materials), true);
  return { group: built.group, solids: built.solids };
}

// Kept for the later eras in this file.
