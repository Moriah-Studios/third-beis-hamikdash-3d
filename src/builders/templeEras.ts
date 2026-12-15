/**
 * To-scale models of the Mishkan, Shiloh, Bayis Rishon and the two phases of Bayis Sheni, for the six-era comparison.
 *
 * Axes and units follow `data/dimensions.ts`: +X east, -Z north, +Y up, one amah is 0.48 m, and
 * Even HaShtiyah is at x = -124 in every era. Geometry is built in amos inside a group scaled by
 * AMAH, as in `buildSacredVessels`. Effects (fire, flames, incense) already work in metres, so
 * they sit beside that group at `p * AMAH`.
 *
 * Each era is built the first time it is shown. Until then the controller holds no meshes, and
 * the Third Beis HaMikdash is never touched.
 *
 * Vessels that did not change between the Temples (the Aron, the Menorah, the Shulchan…) and the
 * people are copies of those in the Third model. A copy has its own place, but shares the geometry,
 * the textures and the materials, so it needs no further memory on the GPU.
 *
 * Every mesh leads to its entry in `data/sources.ts`, see `Kit.about` and `engine/sourceTags.ts`.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH, ARON, KIYOR, MENORAH, MIZBEACH_HAOLAH, MIZBEACH_HAZAHAV, SHULCHAN } from '../data/dimensions';
import { ERA_LAYOUT } from '../data/eras';
import type { TempleEraId } from '../data/eras';
import { getEraKohenGadolSpotAmos } from '../data/sequences';
import { DEFAULT_SHITTAH } from '../data/shittos';
import type { ShittahOptions } from '../data/shittos';
import { tagSource } from '../engine/sourceTags';
import { loadEraTextures } from '../materials/photoTextures';
import { addMacroVariation, applyBoxUV } from '../materials/textures';
import type { MaterialLibrary, MaterialName } from '../materials/textures';
import {
  createAltarFireSystem,
  createKetoresIncenseSystem,
  createMenorahFlame,
  createPropheticWaterMaterial,
  seededRandom,
} from '../materials/shaders';
import type { AnimatedEffect, AnimatedMaterial, AtmosphereState } from '../materials/shaders';
import type { PhotorealisticSkinMaps } from '../materials/photoTextures';
import { MEIL_HEMS, Sculpt, createKohenGadolFigure, place, spline, updateFigureBounds } from './kohanim';
import { buildLampstand, createWorkshop } from './sacredVessels';
import type { BranchPath } from './sacredVessels';

export interface TempleErasController {
  group: THREE.Group;
  setEra: (era: TempleEraId) => void;
  getEra: () => TempleEraId;
  update: (elapsed: number) => void;
  setAtmosphere: (state: AtmosphereState) => void;
  /** Follow the readings that concern every era: the branches of the Menorah and the hem of the Me'il. */
  applyShittah: (options: ShittahOptions) => void;
  /** While a guided sequence shows its own Kohen Gadol, the one who stands in the Heichal is hidden. */
  setSequenceActive: (active: boolean) => void;
}

export interface TempleErasOptions {
  /** Faces and cloth of the Kohen Gadol. Without them the eras have no Kohen Gadol. */
  skinMaps?: PhotorealisticSkinMaps;
  /** The people of the Third Beis HaMikdash, see `buildKohanim`. Without them the eras stand empty. */
  kohanimGroup?: THREE.Group;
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
  ash: THREE.Material;
  rope: THREE.Material;
  wool: THREE.Material;
  /** Separate dressed stones, with the joints modelled and not painted. */
  ashlar: THREE.Material;
  flagstone: THREE.Material;
  /** The Yeri'os with their woven Cheruvim. Needs the UVs of `YERIAH`. */
  yerios: THREE.Material;
  /** Cast bronze with bands of Peka'im and lilies, for the work of Chiram and for the gate of Nikanor. Needs the UVs of `onRelief` or `reliefLathe`. */
  bronzeRelief: THREE.Material;
  nikanor: THREE.Material;
  /** A wall of hand-dressed Judean stone in courses of one amah. */
  judean: THREE.Material;
  /** The same stone for `Masonry`, where each block shows one stone of the photograph. */
  judeanBlock: THREE.Material;
  gridGold: THREE.MeshBasicMaterial;
}

/** Materials for the rooms of the House. They mirror a golden room where the plain ones mirror the open sky. */
interface RoomMats { gold: THREE.Material; floor: THREE.Material; relief: THREE.Material; cedar: THREE.Material; joint: THREE.Material }
/** Tile sizes in metres, where they differ from that of the library. The relief has registers of 3 amos, as in the Third model. */
const ROOM_TILES = new WeakMap<THREE.Material, readonly [number, number]>();

/** Find them in the Third model, which makes them. Without it the plain ones serve. */
function roomMats(m: Mats, roots: readonly THREE.Object3D[]): RoomMats {
  const found = new Set<THREE.MeshStandardMaterial>();
  for (const root of roots) root.traverse((o) => {
    if (isMesh(o)) for (const material of [o.material].flat()) if (material.name.endsWith(' (room)')) found.add(material as THREE.MeshStandardMaterial);
  });
  // The floor mirrors a little more than the mouldings, so it is the last of its name.
  const like = (source: THREE.Material): THREE.MeshStandardMaterial[] =>
    [...found].filter((x) => x.name === `${source.name} (room)`).sort((a, b) => a.envMapIntensity - b.envMapIntensity);
  const room: RoomMats = {
    gold: like(m.gold)[0] ?? m.gold, floor: like(m.gold).at(-1) ?? m.gold, relief: like(m.relief)[0] ?? m.relief,
    cedar: like(m.cedar)[0] ?? m.cedar, joint: like(m.kachal)[0] ?? m.kachal,
  };
  ROOM_TILES.set(room.relief, [12 * AMAH, 12 * AMAH]);
  return room;
}

const plain = (name: string, color: string, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ name, color, roughness, metalness });

/** A surface of the library in another colour. `name` sets it apart from the one that it comes from. */
function tinted(lib: MaterialLibrary, from: MaterialName, name: string, color: string, repeat: number): THREE.MeshStandardMaterial {
  const material = lib.tiled(from, repeat, repeat);
  material.name = name;
  material.color.set(color);
  return material;
}

/** A copy that shares the maps of `from` until its photograph is there. The material of the library itself never changes. */
function stand<T extends THREE.MeshStandardMaterial>(from: T, name: string): T {
  const material = from.clone();
  material.name = name;
  delete material.userData.tileMeters;
  return material;
}

/** The photograph of Judean stone has 10 courses of 5 stones. From the bottom, every second course is shifted by half a stone. */
const PHOTO_STONES = { across: 5, up: 10 } as const;

/** Each instance moves the photograph by its own `aStone`, so that it shows another stone. */
function pickStones(material: THREE.MeshStandardMaterial): void {
  const slots = [['USE_MAP', 'vMapUv'], ['USE_NORMALMAP', 'vNormalMapUv'], ['USE_AOMAP', 'vAoMapUv'], ['USE_ROUGHNESSMAP', 'vRoughnessMapUv'], ['USE_METALNESSMAP', 'vMetalnessMapUv']];
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aStone;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n${slots.map(([flag, uv]) => `#ifdef ${flag}\n${uv} += aStone;\n#endif`).join('\n')}`);
  };
  material.customProgramCacheKey = () => 'era-judean-block';
}

function makeMats(lib: MaterialLibrary): Mats {
  const ashlar = tinted(lib, 'altarWhitewash', 'era-ashlar', '#e2c394', 0.93);
  ashlar.normalMap = lib.evenHaShtiyah.normalMap;
  ashlar.normalScale.set(0.45, 0.45);
  const yerios = stand(lib.parochesTapestry, 'era-yerios');
  const bronzeRelief = stand(lib.corinthianBronze, 'era-bronze-relief');
  const nikanor = stand(lib.corinthianBronze, 'era-nikanor-bronze');
  const judean = stand(lib.jerusalemLimestone, 'era-judean-ashlar');
  judean.userData.tileMeters = [10 * AMAH, 10 * AMAH];
  addMacroVariation(judean, 0.1, 9);
  const judeanBlock = stand(ashlar, 'era-judean-block');
  pickStones(judeanBlock);
  // Nothing waits for this. The eras show at once, and each photograph takes its place when it comes.
  void loadEraTextures([
    { material: yerios, photo: 'yerios' },
    { material: bronzeRelief, photo: 'bronzeRelief', tint: [2.1, 1.65, 1.2] },
    { material: nikanor, photo: 'bronzeRelief', tint: [2.6, 2.1, 1.3] },
    { material: judean, photo: 'judeanAshlar', tint: [0.94, 0.86, 0.74] },
    { material: judeanBlock, photo: 'judeanAshlar', tint: [0.94, 0.86, 0.74] },
  ], Math.min(8, lib.jerusalemLimestone.map?.anisotropy ?? 1));
  return {
    ashlar,
    yerios,
    bronzeRelief,
    nikanor,
    judean,
    judeanBlock,
    flagstone: tinted(lib, 'courtyardPavement', 'era-flagstone', '#e6cda0', 0.83),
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
    ash: plain('era-ash', '#6f6861', 0.98),
    rope: plain('era-rope', '#9c8a63', 0.95),
    wool: plain('era-techeiles', '#1a4b8c', 0.85),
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
  /** Geometry by source entry and material: one mesh can lead to one entry only. */
  private readonly parts = new Map<string, Map<THREE.Material, THREE.BufferGeometry[]>>();
  private entry = '';

  constructor(readonly root: THREE.Group) {}

  /** The source entry of what is being built now. */
  get source(): string { return this.entry; }

  /** Link everything that `build` adds to one entry of `data/sources.ts`. */
  about(source: string, build: () => void): void {
    const before = this.entry;
    this.entry = source;
    build();
    this.entry = before;
  }

  /** Adds a geometry that is already positioned in amos. Library materials get metric box UVs. */
  add(mat: THREE.Material, source: THREE.BufferGeometry, uv = true): void {
    const tile = ROOM_TILES.get(mat) ?? (mat.userData.tileMeters as readonly [number, number] | undefined);
    const geo = uv && tile
      ? applyBoxUV(source, [tile[0] / AMAH, tile[1] / AMAH])
      : source.index ? source.toNonIndexed() : source;
    for (const name of Object.keys(geo.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name);
    }
    let byMaterial = this.parts.get(this.entry);
    if (!byMaterial) this.parts.set(this.entry, byMaterial = new Map());
    const list = byMaterial.get(mat);
    if (list) list.push(geo);
    else byMaterial.set(mat, [geo]);
  }

  slab(mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, uv = true): void {
    if (x1 - x0 < 1e-6 || y1 - y0 < 1e-6 || z1 - z0 < 1e-6) return;
    this.add(
      mat,
      new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate(mid(x0, x1), mid(y0, y1), mid(z0, z1)),
      uv,
    );
  }

  cyl(mat: THREE.Material, x: number, y: number, z: number, r: number, h: number, seg = 12, rTop = r, uv = true): void {
    this.add(mat, new THREE.CylinderGeometry(rTop, r, h, seg).translate(x, y + h / 2, z), uv);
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

  /**
   * A prism whose side profile is a polygon of [z, y] points, extruded along X between x0 and x1.
   * The wall of the profile that faces +X is a flat cap.
   */
  prismZY(mat: THREE.Material, x0: number, x1: number, pts: readonly (readonly [number, number])[], uv = true): void {
    const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false });
    // (u, v, w) -> (x1 - w, v, u): a proper rotation, so the faces keep their winding.
    g.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, x1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
    this.add(mat, g, uv);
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

  flush(): void {
    for (const [source, byMaterial] of this.parts) {
      for (const [mat, geos] of byMaterial) {
        const merged = mergeGeometries(geos, false);
        if (!merged) continue;
        merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, mat);
        mesh.name = `era-${mat.name || 'surface'}`;
        mesh.castShadow = !(mat as THREE.MeshStandardMaterial).transparent;
        mesh.receiveShadow = true;
        if (source) tagSource(mesh, source);
        this.root.add(mesh);
        for (const g of geos) g.dispose();
      }
    }
    this.parts.clear();
  }
}

// ---------------------------------------------------------------------------
// Copies from the Third model
// ---------------------------------------------------------------------------

/** Marks that the builders of the Third model leave for `engine/visibility.ts`, which does not cover the earlier eras. */
interface Marks { detailErrors?: readonly number[]; shadowOnly?: boolean; worldBounds?: THREE.Box3; sourceId?: string }
const marksOf = (o: THREE.Object3D): Marks => o.userData as Marks;
const isMesh = (o: THREE.Object3D): o is THREE.Mesh => (o as THREE.Mesh).isMesh === true;

/** Width of one pixel at a distance of one metre, for a frame of about 1000 lines. */
const PIXEL = 0.0009;

/** The same mesh in another place. Geometry, material and instance matrices are shared. */
function copyMesh(from: THREE.Mesh): THREE.Mesh {
  const many = from as THREE.InstancedMesh;
  let to: THREE.Mesh;
  if (many.isInstancedMesh) {
    const copy = new THREE.InstancedMesh(from.geometry, from.material, 0);
    copy.instanceMatrix = many.instanceMatrix;
    copy.instanceColor = many.instanceColor;
    copy.count = many.count;
    copy.computeBoundingSphere();
    to = copy;
  } else to = new THREE.Mesh(from.geometry, from.material);
  to.name = from.name;
  to.castShadow = from.castShadow;
  to.receiveShadow = from.receiveShadow;
  to.renderOrder = from.renderOrder;
  return to;
}

function centreOf(mesh: THREE.Mesh): THREE.Vector3 {
  const many = mesh as THREE.InstancedMesh;
  if (many.isInstancedMesh) {
    if (!many.boundingBox) many.computeBoundingBox();
    return many.boundingBox!.getCenter(new THREE.Vector3());
  }
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox!.getCenter(new THREE.Vector3());
}

/** A house without windows, from x0 to x1, in amos. Each of its gaps is a drawn curtain that fills the house, `open` amos free on both sides of the middle. */
interface Screens { x0: number; x1: number; half: number; top: number; gaps: readonly { x: number; open: number }[] }

const FIRE_WOOD = 'altar-fire wood';

/** So far from everything that every part shows its coarsest level. */
const FAR_AWAY = new THREE.PerspectiveCamera();
FAR_AWAY.matrixWorld.makeTranslation(1e7, 0, 0);

/**
 * Parts show their coarsest level while a wall or a curtain hides them, or while they are out of the picture. This holds
 * for the parts in the house, and for all parts when the camera is in it. Sun reaches the house only through the doorway,
 * and the coarsest level throws nearly the same shadow. The wood on the altar has a heap for its shadow, so it follows
 * the picture everywhere.
 */
function screenParts(root: THREE.Object3D, { x0, x1, half, top, gaps }: Screens): void {
  const eye = new THREE.Vector3();
  const [view, toClip] = [new THREE.Frustum(), new THREE.Matrix4()];
  const within = (q: THREE.Vector3): boolean => q.x > x0 && q.x < x1 && Math.abs(q.z) < half && q.y < top;
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    const lod = o as THREE.LOD;
    if (!lod.isLOD) return;
    const box = new THREE.Box3().setFromObject(lod.levels[0]!.object);
    const p = box.getCenter(new THREE.Vector3()).divideScalar(AMAH);
    // Some room to spare, since the test follows one line to the middle of the part.
    const reach = box.getSize(new THREE.Vector3()).length() / 2 / AMAH + 0.3;
    const housed = within(p);
    const ball = new THREE.Sphere(p.clone().multiplyScalar(AMAH), reach * AMAH);
    lod.update = (camera) => {
      eye.setFromMatrixPosition(camera.matrixWorld).divideScalar(AMAH);
      const indoors = housed || within(eye);
      const hidden = (indoors && gaps.some(({ x, open }) => {
        const along = (x - eye.x) / (p.x - eye.x);
        return along > 0 && along < 1 && Math.abs(eye.z + (p.z - eye.z) * along) > open + reach * along;
      })) || ((indoors || lod.name === FIRE_WOOD) && !view.setFromProjectionMatrix(toClip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth).intersectsSphere(ball));
      THREE.LOD.prototype.update.call(lod, hidden ? FAR_AWAY : camera);
    };
  });
}

/** A copy of a part with all its detail levels. The camera distance picks the level, at which its error is below a pixel. */
function copyPart(from: THREE.Object3D, scale: number): THREE.Object3D | null {
  const { detailErrors, shadowOnly, sourceId } = marksOf(from);
  if (shadowOnly) return null;
  let to: THREE.Object3D;
  if (detailErrors) {
    // The distance counts from the place of the LOD, so it has to stand at the middle of what it holds.
    const lod = new THREE.LOD();
    const centre = centreOf(from.children[0] as THREE.Mesh);
    lod.position.copy(centre);
    from.children.forEach((version, i) => {
      const copy = copyMesh(version as THREE.Mesh);
      copy.position.copy(centre).negate();
      lod.addLevel(copy, (detailErrors[i]! * scale) / PIXEL);
    });
    to = lod;
  } else {
    to = isMesh(from) ? copyMesh(from) : new THREE.Group();
    to.position.copy(from.position);
    to.quaternion.copy(from.quaternion);
    to.scale.copy(from.scale);
    for (const child of from.children) {
      const copy = copyPart(child, scale);
      if (copy) to.add(copy);
    }
  }
  to.name = from.name;
  if (sourceId) to.userData.sourceId = sourceId;
  return to;
}

/** Is in the shadow map and nowhere else: it writes neither colour nor depth. */
const CASTER = new THREE.MeshBasicMaterial({ name: 'era-figure-shadow', colorWrite: false, depthWrite: false, side: THREE.DoubleSide });

/** Figures bring a stand-in for their shadow, which the Third model shows in the shadow map alone. Here its material does that. */
function settleCaster(mesh: THREE.Mesh): void {
  mesh.material = CASTER;
  mesh.raycast = () => undefined;
}

/** A copied man, with the joints that follow those of the man he was copied from. */
interface Double { group: THREE.Group; joints: readonly (readonly [from: THREE.Object3D, to: THREE.Object3D])[] }

/** A second man with the same body, garments and gestures. Only his joints are new. */
function copyFigure(from: THREE.Object3D): Double {
  const group = new THREE.Group();
  group.name = from.name;
  group.scale.copy(from.scale);
  Object.assign(group.userData, from.userData);
  // His own box is measured when he stands in his place.
  delete marksOf(group).worldBounds;
  const twin = new Map<THREE.Object3D, THREE.Object3D>();
  const copyJoint = (joint: THREE.Object3D): THREE.Object3D => {
    const to = new THREE.Bone();
    to.name = joint.name;
    twin.set(joint, to);
    for (const child of joint.children) to.add(copyJoint(child));
    return to;
  };
  for (const child of from.children) if ((child as THREE.Bone).isBone) group.add(copyJoint(child));
  const skeletons = new Map<THREE.Skeleton, THREE.Skeleton>();
  const copyLevel = (part: THREE.Object3D): THREE.Object3D => {
    const source = part as THREE.SkinnedMesh;
    let to: THREE.Object3D;
    if (source.isSkinnedMesh) {
      let skeleton = skeletons.get(source.skeleton);
      if (!skeleton) {
        skeleton = new THREE.Skeleton(source.skeleton.bones.map((bone) => twin.get(bone) as THREE.Bone), source.skeleton.boneInverses);
        skeletons.set(source.skeleton, skeleton);
      }
      const mesh = new THREE.SkinnedMesh(source.geometry, source.material);
      mesh.bind(skeleton, new THREE.Matrix4());
      mesh.boundingBox = source.boundingBox!.clone();
      mesh.boundingSphere = source.boundingSphere!.clone();
      // The folds of his cloth move with those of the other man.
      mesh.morphTargetInfluences = source.morphTargetInfluences;
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = source.castShadow;
      mesh.receiveShadow = source.receiveShadow;
      // Finds the garment under the pointer. See FigureMesh in kohanim.ts.
      mesh.raycast = source.raycast;
      if (marksOf(source).shadowOnly) settleCaster(mesh);
      to = mesh;
    } else {
      to = new THREE.Group();
      to.visible = part.visible;
      for (const child of part.children) to.add(copyLevel(child));
    }
    to.name = part.name;
    return to;
  };
  for (const child of from.children) {
    const body = child as THREE.LOD;
    if (!body.isLOD) continue;
    const lod = new THREE.LOD();
    lod.name = body.name;
    for (const { object, distance } of body.levels) lod.addLevel(copyLevel(object), distance);
    group.add(lod);
  }
  return { group, joints: [...twin] };
}

/** What the eras borrow: materials, the parts of the Third model, and its people. */
class Store {
  private bent: THREE.Object3D[] | null = null;
  private rooms: RoomMats | null = null;

  constructor(
    readonly library: MaterialLibrary,
    readonly m: Mats,
    private readonly roots: readonly THREE.Object3D[],
    readonly options: TempleErasOptions,
  ) {}

  get room(): RoomMats { return (this.rooms ??= roomMats(this.m, this.roots)); }

  /** The parts of the Third model with these names. */
  parts(...names: string[]): THREE.Object3D[] {
    const found: THREE.Object3D[] = [];
    for (const name of names) {
      const before = found.length;
      for (const root of this.roots) {
        // Never borrow alternate Shittah variants (e.g. kevesh_east or menorah_curved) into earlier eras.
        if (root.name === 'Shittah variants') continue;
        root.traverse((o) => { if (o.name === name && marksOf(o).sourceId) found.push(o); });
      }
      if (found.length === before) throw new Error(`The Third model has no part named "${name}"`);
    }
    return found;
  }

  person(station: string): THREE.Object3D | null {
    return this.options.kohanimGroup?.children.find((o) => o.name === station) ?? null;
  }

  /** The Menorah with round branches, in the place of that of the Third model. Built when it is first asked for. */
  get curvedMenorah(): THREE.Object3D[] {
    if (!this.bent) {
      const { workshop, finish } = createWorkshop(this.library, 'Menorah with round branches');
      buildLampstand(workshop, roundBranch);
      const { group } = finish();
      group.updateMatrixWorld(true);
      this.bent = [];
      group.traverse((o) => { if (marksOf(o).sourceId) this.bent!.push(o); });
    }
    return this.bent;
  }
}

/** A quarter of an ellipse from the shaft to the lamp, as in `shittahVisuals.ts`. */
class RoundBranch extends THREE.Curve<THREE.Vector3> {
  constructor(private readonly from: V3, private readonly to: V3) { super(); }
  override getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const [x, y, z] = this.from;
    const a = (t * Math.PI) / 2;
    return target.set(x, y + (this.to[1] - y) * (1 - Math.cos(a)), z + (this.to[2] - z) * Math.sin(a));
  }
}
const roundBranch: BranchPath = ({ start, end }) => new RoundBranch(start, end);

// ---------------------------------------------------------------------------
// One era under construction
// ---------------------------------------------------------------------------

interface BuiltEra {
  group: THREE.Group;
  update: (elapsed: number) => void;
  setAtmosphere: (state: AtmosphereState) => void;
  applyShittah: (options: ShittahOptions) => void;
  /** Stands before the golden altar on every day without a guided sequence. */
  kohenGadol: THREE.Group | null;
}

/** Where a copy stands, in amos: the point that its anchor comes to. */
interface Spot { at: V3; yaw?: number }

class Workshop {
  readonly group = new THREE.Group();
  /** Geometry in amos. Scaled by AMAH when the era is finished. */
  readonly solids = new THREE.Group();
  readonly kit: Kit;
  readonly m: Mats;
  kohenGadol: THREE.Group | null = null;
  private readonly effects: AnimatedEffect[] = [];
  private readonly updates: { update(elapsed: number): void }[] = [];
  private readonly joints: Double['joints'][number][] = [];
  private readonly lampstands: { spots: readonly Spot[]; source: string }[] = [];
  /** Lampstands with straight branches, and those with round ones once they were asked for. */
  private readonly straight = new THREE.Group();
  private round: THREE.Group | null = null;
  private pool: AnimatedMaterial<THREE.MeshPhysicalMaterial> | null = null;
  /** The walls and curtains of the House, where they spare detail on what they hide. */
  screens: Screens | null = null;

  constructor(readonly store: Store, name: string) {
    this.m = store.m;
    this.group.name = name;
    this.solids.name = `${name} solids`;
    this.straight.name = 'era_menorah_straight';
    this.group.add(this.solids, this.straight);
    this.kit = new Kit(this.solids);
  }

  /** Link everything that `build` adds to one entry of `data/sources.ts`. */
  about(source: string, build: () => void): void { this.kit.about(source, build); }

  /** Place an effect at `p` in amos. The factories already work in metres. */
  fx(effect: AnimatedEffect, p: V3, range = 0): AnimatedEffect {
    effect.object.position.set(p[0] * AMAH, p[1] * AMAH, p[2] * AMAH);
    if (effect.light && range > 0) effect.light.distance = range;
    this.group.add(effect.object);
    this.effects.push(effect);
    this.updates.push(effect);
    return effect;
  }

  /** Warm light of lamps on gold, for the rooms of the House. The House of the Third model has the same. It casts no shadows. */
  fill(room: string, [x, y]: readonly [number, number], power: number, reach: number): void {
    const light = new THREE.PointLight('#ffc27a', power, reach, 1.6);
    light.name = `fill light: ${room}`;
    light.position.set(x * AMAH, y * AMAH, 0);
    this.group.add(light);
  }

  /** A floor of golden plates, about 4 amos square, with dark joints. */
  goldFloor(x0: number, x1: number, y0: number, y1: number, half: number): void {
    const { kit: k, store: { room } } = this;
    k.slab(room.joint, x0, x1, y0, y1 - 0.025, -half, half);
    const [nx, nz] = [Math.round((x1 - x0) / 4), Math.round(half / 2)];
    const [dx, dz] = [(x1 - x0) / nx, (half * 2) / nz];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      k.slab(room.floor, x0 + i * dx + 0.07, x0 + (i + 1) * dx - 0.07, y1 - 0.025, y1, -half + j * dz + 0.07, -half + (j + 1) * dz - 0.07);
    }
  }

  /** A wood fire of `radius` amos: charred logs on a bed of ash and coals. Flames and smoke let a click through. */
  fire(p: V3, radius: number, options: { smokeHeight?: number; seed: number; range?: number }): void {
    const { smokeHeight, seed, range = 0 } = options;
    const effect = this.fx(createAltarFireSystem(AMAH * radius, { smokeHeight, smoke: smokeHeight !== undefined, logs: true, lean: true, light: range > 0, seed }), p, AMAH * range);
    const { source } = this.kit;
    const solids: THREE.Object3D[] = [];
    effect.object.traverse((o) => { if (isMesh(o) && !(o.material as THREE.Material).transparent) solids.push(tagSource(o, source)); });
    if (!this.screens || !solids.length) return;
    // The wood and the coals go away while nobody can see them, and a plain heap keeps their shadow. See `screenParts`.
    const lod = new THREE.LOD();
    lod.name = FIRE_WOOD;
    solids[0]!.parent!.add(lod);
    lod.addLevel(new THREE.Group().add(...solids), 0);
    const heap = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.9, 10).translate(0, 0.45, 0));
    heap.castShadow = true;
    settleCaster(heap);
    lod.addLevel(heap, 1e5);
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

  /**
   * Copies of parts of the Third model. `anchor` is the point in amos that they stand on there, and
   * `at` the point where it comes to stand here. Without `source`, each part keeps its own entry.
   */
  exhibit(parts: readonly THREE.Object3D[], anchor: V3, { at, yaw = 0 }: Spot, scale: number | V3 = 1, source?: string, into = this.group): THREE.Group {
    const size: V3 = typeof scale === 'number' ? [scale, scale, scale] : scale;
    const stand = new THREE.Group();
    stand.name = `copy: ${parts[0]!.name}`;
    stand.position.set(at[0] * AMAH, at[1] * AMAH, at[2] * AMAH);
    stand.rotation.y = yaw;
    stand.scale.set(...size);
    for (const part of parts) {
      const copy = copyPart(part, Math.max(...size));
      if (!copy) continue;
      part.updateWorldMatrix(true, false);
      part.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale);
      copy.position.sub(new THREE.Vector3(...anchor).multiplyScalar(AMAH));
      if (source) tagSource(copy, source);
      stand.add(copy);
    }
    into.add(stand);
    return stand;
  }

  /**
   * One copy for each spot, drawn together. They all show one level of detail, the coarsest with an
   * error of at most `error` metres.
   */
  row(parts: readonly THREE.Object3D[], anchor: V3, spots: readonly Spot[], error: number, source: string, into = this.group): void {
    const toOrigin = new THREE.Matrix4().makeTranslation(-anchor[0] * AMAH, -anchor[1] * AMAH, -anchor[2] * AMAH);
    const places = spots.map(({ at, yaw = 0 }) => mx([at[0] * AMAH, at[1] * AMAH, at[2] * AMAH], [0, yaw, 0]));
    const draw = (mesh: THREE.Mesh): void => {
      const own = toOrigin.clone().multiply(mesh.matrixWorld);
      const many = new THREE.InstancedMesh(mesh.geometry, mesh.material, places.length);
      places.forEach((place, i) => many.setMatrixAt(i, place.clone().multiply(own)));
      many.computeBoundingSphere();
      many.name = `row: ${mesh.name}`;
      many.castShadow = mesh.castShadow;
      many.receiveShadow = true;
      into.add(tagSource(many, source));
    };
    const visit = (part: THREE.Object3D): void => {
      const { detailErrors, shadowOnly } = marksOf(part);
      if (shadowOnly) return;
      if (detailErrors) {
        let level = 0;
        while (level + 1 < detailErrors.length && detailErrors[level + 1]! <= error) level++;
        draw(part.children[level] as THREE.Mesh);
        return;
      }
      if (isMesh(part)) draw(part);
      part.children.forEach(visit);
    };
    for (const part of parts) {
      part.updateWorldMatrix(true, true);
      visit(part);
    }
  }

  /** Lampstands at these places (the floor under each), with seven flames. `lit` are those whose middle lamp casts light. */
  menorahs(spots: readonly Spot[], source: string, lit: readonly number[]): void {
    this.lampstands.push({ spots, source });
    this.standLamps(this.straight, this.store.parts('Menorah'), spots, source);
    spots.forEach(({ at }, n) => {
      MENORAH.lamps.forEach((lamp, i) => {
        const dz = Math.sign(3 - i);
        const dx = dz ? 0 : -1;
        const p: V3 = [
          at[0] + lamp[0] - MENORAH.position[0] + dx * 0.18,
          at[1] + lamp[1] - MENORAH.position[1] + 0.178,
          at[2] + lamp[2] - MENORAH.position[2] + dz * 0.18,
        ];
        const light = i === 3 && lit.includes(n);
        this.fx(createMenorahFlame(0.86, { seed: 3 + n * 7 + i, light, lean: [dx * 0.12, dz * 0.12] }), p, light ? AMAH * 12 : 0);
      });
    });
  }

  private standLamps(into: THREE.Group, parts: readonly THREE.Object3D[], spots: readonly Spot[], source: string): void {
    if (spots.length === 1) this.exhibit(parts, MENORAH.position, spots[0]!, 1, source, into);
    else this.row(parts, MENORAH.position, spots, 0.009, source, into);
  }

  /** Put one of the men of the Third model at `at`, in amos, with his feet on the ground. `yaw` 0 looks south. */
  person(station: string, at: V3, yaw: number): void {
    const from = this.store.person(station);
    if (!from) return;
    const { group, joints } = copyFigure(from);
    group.position.set(at[0] * AMAH, at[1] * AMAH, at[2] * AMAH);
    group.rotation.y = yaw;
    this.group.add(group);
    updateFigureBounds(group);
    this.joints.push(...joints);
  }

  /** The Kohen Gadol in his golden garments, before the golden altar. */
  kohenGadolAt(era: AlternateEra): void {
    const { skinMaps } = this.store.options;
    if (!skinMaps) return;
    const figure = createKohenGadolFigure(this.store.library, skinMaps, 'bigdei_zahav', 'incense_offering');
    const { pos: [x, y, z], yaw } = getEraKohenGadolSpotAmos('default_heichal', era);
    figure.group.position.set(x * AMAH, y * AMAH, z * AMAH);
    figure.group.rotation.y = yaw;
    figure.group.traverse((o) => { if (marksOf(o).shadowOnly) settleCaster(o as THREE.Mesh); });
    this.group.add(figure.group);
    updateFigureBounds(figure.group);
    this.updates.push(figure);
    this.kohenGadol = figure.group;
  }

  private applyShittah({ menorahBranches, meilBells }: ShittahOptions): void {
    const curved = menorahBranches === 'curved';
    if (curved && !this.round) {
      this.round = new THREE.Group();
      this.round.name = 'era_menorah_curved';
      for (const { spots, source } of this.lampstands) this.standLamps(this.round, this.store.curvedMenorah, spots, source);
      this.group.add(this.round);
      this.round.updateMatrixWorld(true);
      if (this.screens) screenParts(this.round, this.screens);
    }
    this.straight.visible = !curved;
    if (this.round) this.round.visible = curved;
    const worn: string = MEIL_HEMS[meilBells];
    const hems: readonly string[] = Object.values(MEIL_HEMS);
    this.kohenGadol?.traverse((o) => { if (hems.includes(o.name)) o.visible = o.name === worn; });
  }

  finish(): BuiltEra {
    this.kit.flush();
    this.solids.scale.setScalar(AMAH);
    if (this.screens) screenParts(this.group, this.screens);
    return {
      group: this.group,
      update: (elapsed) => {
        for (const u of this.updates) u.update(elapsed);
        for (const [from, to] of this.joints) {
          to.position.copy(from.position);
          to.quaternion.copy(from.quaternion);
          to.scale.copy(from.scale);
        }
      },
      setAtmosphere: (state) => { for (const e of this.effects) e.setAtmosphere(state); },
      applyShittah: (options) => this.applyShittah(options),
      kohenGadol: this.kohenGadol,
    };
  }
}

/** A matrix-instanced batch, in amos. */
function batch(w: Workshop, mat: THREE.Material, geo: THREE.BufferGeometry, matrices: readonly THREE.Matrix4[], name: string): THREE.InstancedMesh | null {
  if (!matrices.length) return null;
  const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (w.kit.source) tagSource(mesh, w.kit.source);
  w.solids.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------------------
// Shared vessels (amos, base centre at p)
// ---------------------------------------------------------------------------

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** Directions for people: `yaw` as three.js turns a figure that looks along +Z. */
const [SOUTH, EAST, NORTH, WEST] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

/** The Aron with the Luchos, the Kapores and its two winged Cheruvim. The poles run east to west. */
function aron(w: Workshop, at: V3): void {
  w.exhibit(w.store.parts('Aron HaBris', 'Kapores', 'Kapores cheruv'), ARON.position, { at });
}

const SHULCHAN_PARTS = ['Shulchan', 'Senifim', 'Kanim', 'Lechem HaPanim', 'Bazichei Levonah'] as const;

/** The table with its frames, tubes, twelve loaves and two bowls of Levonah. The long side runs along X. */
function shulchan(w: Workshop, at: V3): void {
  w.exhibit(w.store.parts(...SHULCHAN_PARTS), SHULCHAN.position, { at });
}

/** Mizbeach HaZahav, 1 × 1 × 2 amos, with the smoke of the Ketores. */
function incenseAltar(w: Workshop, at: V3, seed: number): void {
  w.exhibit(w.store.parts('Mizbeach HaZahav', 'Karnos and hearth'), MIZBEACH_HAZAHAV.position, { at });
  w.fx(createKetoresIncenseSystem({ seed, height: 4.2, lean: true }), [at[0], at[1] + 2.15, at[2]], AMAH * 6);
}

/** Ash that was cleared from a fire, with charred ends of wood in it. The mound of the Third model at another size. */
function ashMound(w: Workshop, at: V3, scale: number): void {
  w.exhibit(w.store.parts('Tapuach'), MIZBEACH_HAOLAH.tapuach.position, { at }, scale, w.kit.source);
}

/** A copper basin on its foot. The water leaves through two spouts, one on each side (Yoma 3:10). */
function kiyor(w: Workshop, p: V3, s: number): void {
  const { kit: k, m } = w;
  const [x, y, z] = p;
  k.lathe(m.bronze, x, y, z, [
    [0.001, 0], [1.2 * s, 0], [1.2 * s, 0.07 * s], [1.08 * s, 0.1 * s], [1.02 * s, 0.17 * s], [0.6 * s, 0.34 * s], [0.42 * s, 0.5 * s],
    [0.37 * s, 0.66 * s], [0.46 * s, 0.72 * s], [0.46 * s, 0.79 * s], [0.37 * s, 0.84 * s], [0.42 * s, 1.02 * s],
  ], 48);
  k.lathe(m.bronze, x, y + 1.0 * s, z, [
    [0.001, 0], [0.5 * s, 0.03 * s], [0.95 * s, 0.17 * s], [1.28 * s, 0.4 * s], [1.43 * s, 0.68 * s], [1.46 * s, 0.86 * s], [1.56 * s, 0.94 * s],
    [1.58 * s, 1.0 * s], [1.52 * s, 1.03 * s], [1.4 * s, 0.98 * s], [1.37 * s, 0.84 * s], [0.001, 0.82 * s],
  ], 56);
  for (const [h, r] of [[1.46, 1.34], [1.74, 1.465]] as const) k.add(m.bronze, new THREE.TorusGeometry(r * s, 0.035 * s, 6, 56).rotateX(Math.PI / 2).translate(x, y + h * s, z), false);
  w.basin(x, y + 1.86 * s, z, 1.39 * s);
  for (const side of signs) {
    const sculpt = new Sculpt();
    const spout = spline([v3(1.36, 1.56, 0), v3(1.52, 1.57, 0), v3(1.64, 1.53, 0), v3(1.67, 1.42, 0)], 12).map((q) => q.multiplyScalar(s));
    sculpt.tube(spout, (t) => (0.075 - 0.02 * t) * s, 12);
    sculpt.blob(place(1.53 * s, 1.66 * s, 0, 0.045 * s, 0.09 * s, 0.06 * s), 10);
    k.add(m.bronze, sculpt.build().rotateY(side > 0 ? 0 : Math.PI).translate(x, y, z), false);
  }
}

/** Horns on a block's top corners, hollowed as cups at the top. */
function horns(w: Workshop, mat: THREE.Material, x0: number, x1: number, y: number, z0: number, z1: number, h: number, r: number): void {
  for (const x of [x0, x1]) {
    for (const z of [z0, z1]) {
      const [sx, sz] = [x === x0 ? -1 : 1, z === z0 ? -1 : 1];
      const horn = new Sculpt();
      horn.tube(spline([v3(0, 0, 0), v3(sx * r * 0.1, h * 0.5, sz * r * 0.1), v3(sx * r * 0.7, h, sz * r * 0.7)], 10), (t) => r * (1 - 0.72 * t), 12, { domeEnd: true });
      w.kit.add(mat, horn.build().translate(x, y, z), false);
    }
  }
}

/**
 * A curtain across X, drawn back to both sides of an opening. It hangs from `y1` to `y0` between
 * `half` and an edge that leaves `open` amos free on each side of the middle. The woven picture runs
 * over the whole width once, and over the height `tiers` times.
 */
function drape(w: Workshop, mat: THREE.Material, x: number, y0: number, y1: number, half: number, open: number, { tiers = 1, depth = 0.3, z0 = 0 } = {}): void {
  const [cols, rows] = [72, 12];
  const tall = (y1 - y0) / tiers;
  for (const s of signs) {
    for (let tier = 0; tier < tiers; tier++) {
      const sheet = new Sculpt();
      sheet.grid(rows, cols, (i, j, o) => {
        const [u, v] = [j / cols, i / rows];
        const fold = Math.sin(u * TAU * 7 + s) + 0.3 * Math.sin(u * TAU * 17 + v * 3);
        o.x = x + fold * depth * (0.35 + 0.65 * u) * 0.5;
        o.y = y0 + (tier + v) * tall;
        o.z = z0 + s * (half + (open - half) * u);
        o.u = 0.5 + (s * (1 - u)) / 2;
        o.v = v;
      }, { outward: v3(1, 0, 0) });
      w.kit.add(mat, sheet.build(), false);
    }
    // The cord that holds the folds back.
    const y = y0 + (y1 - y0) * 0.38;
    w.kit.rod(w.m.gold, [x + depth * 0.7, y, z0 + s * (open - 0.06)], [x + depth * 0.7, y + 0.5, z0 + s * half], 0.05, 6);
  }
}

/** A piece made once and shown in many places: one instanced mesh for each material. */
function repeated(w: Workshop, name: string, matrices: readonly THREE.Matrix4[], build: (add: (mat: THREE.Material, geo: THREE.BufferGeometry) => void) => void): void {
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  build((mat, geo) => {
    const tile = mat.userData.tileMeters as readonly [number, number] | undefined;
    const g = tile ? applyBoxUV(geo, [tile[0] / AMAH, tile[1] / AMAH]) : geo.index ? geo.toNonIndexed() : geo;
    for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(key)) g.deleteAttribute(key);
    const list = parts.get(mat);
    if (list) list.push(g);
    else parts.set(mat, [g]);
  });
  for (const [mat, list] of parts) batch(w, mat, mergeGeometries(list, false)!, matrices, `${name}: ${mat.name}`);
}

const block = (w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/**
 * Width in amos of one tile of the Yeri'os. It holds two Cheruvim side by side and two above each other, so each has
 * one Yeri'ah of 4 amos. Multiples of 4 amos from the origin fall between them.
 */
const YERIAH = 8;

/**
 * The relief of bronze, projected on flat faces. One tile is `size` amos wide. It has four bands of Peka'im and
 * lilies, at every quarter of its height, and eight of each side by side. A band is 0.14 of `size` high, and one has
 * its middle at the height of `origin`.
 */
const onRelief = (geo: THREE.BufferGeometry, size: number, [x, y, z]: V3): THREE.BufferGeometry => applyBoxUV(geo, size, [-x, -y, -z]);

/** Distance along a profile from its first point to each of its points. */
function reachOf(pts: Profile): number[] {
  let sum = 0;
  return pts.map(([r, h], i) => (sum += i ? Math.hypot(r - pts[i - 1]![0], h - pts[i - 1]![1]) : 0));
}

/** V of the relief along a profile: a tile is `size` amos high, and a band has its middle at point `at`. */
function bandsAlong(pts: Profile, size: number, at: number): number[] {
  const reach = reachOf(pts);
  return reach.map((s) => (s - reach[at]!) / size);
}

/** A solid of revolution with the relief round it, `tiles` times. Its motifs keep their shape where the radius is that of point `at`. */
function reliefLathe(pts: Profile, seg: number, tiles: number, at: number): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg);
  const v = bandsAlong(pts, (TAU * pts[at]![0]) / tiles, at);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * tiles, v[i % pts.length]!);
  return g;
}

// ---------------------------------------------------------------------------
// ERA 1: THE MISHKAN
// ---------------------------------------------------------------------------

/** A rope of three twisted strands, one amah long and one amah thick, along Y. Stretched to each length. */
function ropeGeometry(turns: number, steps = 6, sides = 4): THREE.BufferGeometry {
  // Twisted at about its true proportions, because a tube keeps its thickness only there.
  const long = turns * 7;
  const rope = new Sculpt();
  for (let k = 0; k < 3; k++) {
    const strand = range(turns * steps + 1).map((i) => {
      const t = i / (turns * steps);
      const a = t * turns * TAU + (k * TAU) / 3;
      return v3(Math.cos(a) * 0.5, (t - 0.5) * long, Math.sin(a) * 0.5);
    });
    rope.tube(strand, () => 0.56, sides);
  }
  return rope.build().scale(1, 1 / long, 1);
}

/** Pillars cased in gold with golden hooks, which carry the Masach or the Paroches. Shemos 26:32, 26:37. */
function poles(w: Workshop, zs: readonly number[], x: number, socket: THREE.Material): void {
  const { kit: k, m } = w;
  for (const z of zs) {
    k.cyl(m.gold, x, 0.3, z, 0.2, 9.8, 16);
    k.lathe(socket, x, 0, z, [[0.46, 0], [0.46, 0.2], [0.36, 0.28], [0.34, 0.42], [0.22, 0.46]], 16, true);
    for (const y of [3.3, 6.6, 9.4]) k.lathe(m.gold, x, y, z, [[0.2, 0], [0.26, 0.03], [0.26, 0.13], [0.2, 0.16]], 16);
    k.lathe(m.gold, x, 9.7, z, [[0.2, 0], [0.31, 0.1], [0.31, 0.3], [0.2, 0.38], [0.001, 0.4]], 16);
    k.rod(m.gold, [x, 9.62, z], [x + 0.36, 9.62, z], 0.035, 6);
  }
  k.rod(m.gold, [x + 0.3, 9.66, -5], [x + 0.3, 9.66, 5], 0.05, 8);
}

/**
 * Mizbeach HaNechoshes, 5 × 5 × 3 amos, with its fire, its ramp on the south and the Kohanim who serve at it.
 * The Mishkan and Shiloh have the same one. Only the ramp is another.
 */
function bronzeAltar(w: Workshop, [ax, , az]: V3, ramp: 'earth' | 'stone', seed: number): void {
  const { kit: k, m } = w;
  w.about('mishkan_bronze_altar', () => {
    k.slab(m.bronze, ax - 2.5, ax + 2.5, 0.04, 2.92, az - 2.5, az + 2.5);
    k.ring(m.bronze, ax - 2.5, ax + 2.5, az - 2.5, az + 2.5, 0.36, 1.5, 1.6); // Karkov
    k.ring(m.bronze, ax - 2.6, ax + 2.6, az - 2.6, az + 2.6, 0.2, 1.6, 1.68);
    k.slab(m.bronze, ax - 2.6, ax + 2.6, 2.9, 3.05, az - 2.6, az + 2.6);
    k.ring(m.bronze, ax - 2.55, ax + 2.55, az - 2.55, az + 2.55, 0.09, 2.74, 2.9);
    // Machbar: a copper net below the ledge, halfway up the altar, with a ring at each corner. Shemos 27:4–5.
    const net = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
    const knots: THREE.Matrix4[] = [];
    const wires: THREE.Matrix4[] = [];
    const cells = 12;
    const [n0, n1] = [0.28, 1.46];
    for (const face of range(4)) {
      const turn = new THREE.Matrix4().makeRotationY((face * Math.PI) / 2).setPosition(ax, 0, az);
      for (let i = -3; i < cells; i++) {
        for (const lean of signs) {
          // Crossed wires, cut off where they reach the edge of the face.
          const step = 5 / cells;
          const run = 3 * step;
          let [a, b] = [-2.5 + i * step, -2.5 + i * step + run];
          let [ya, yb] = [n0, n1];
          if (a < -2.5) { ya = n0 + ((-2.5 - a) / run) * (n1 - n0); a = -2.5; }
          if (b > 2.5) { yb = n0 + ((2.5 - (b - run)) / run) * (n1 - n0); b = 2.5; }
          wires.push(turn.clone().multiply(link([lean * a, ya, 2.6], [lean * b, yb, 2.6], 0.024)));
        }
      }
      // A cast knot where two wires cross, on the lowest, the middle and the highest row of crossings.
      for (const row of [1, 3, 5]) for (let i = 0; i < cells; i++) {
        knots.push(turn.clone().multiply(mx([-2.5 + ((i + 0.5) * 5) / cells, n0 + (row / 6) * (n1 - n0), 2.62], [0, 0, Math.PI / 4], [1, 1, 0.6])));
      }
      for (const y of [n0, n1]) wires.push(turn.clone().multiply(link([-2.6, y, 2.6], [2.6, y, 2.6], 0.045)));
    }
    batch(w, m.bronze, net, wires, 'machbar');
    batch(w, m.bronze, new THREE.OctahedronGeometry(0.058), knots, 'machbar-knots');
    // Straps hold the net at the four corners.
    for (const x of signs) for (const z of signs) k.slab(m.bronze, ax + x * 2.6 - 0.07, ax + x * 2.6 + 0.07, n0 - 0.08, n1 + 0.04, az + z * 2.6 - 0.07, az + z * 2.6 + 0.07);
    horns(w, m.bronze, ax - 2.32, ax + 2.32, 3.03, az - 2.32, az + 2.32, 0.62, 0.2);
    for (const s of signs) {
      // The staves, cased in copper, rest in the rings.
      k.rod(m.bronze, [ax + s * 2.82, 1.28, az - 3.6], [ax + s * 2.82, 1.28, az + 3.6], 0.08, 10);
      for (const e of signs) {
        k.sph(m.bronze, ax + s * 2.82, 1.28, az + e * 3.6, 0.11, 10);
        // The four rings (Taba'os) on the corners of the net, each on a plate with a lug. Shemos 27:4.
        k.add(m.bronze, new THREE.TorusGeometry(0.155, 0.05, 6, 16).translate(ax + s * 2.82, 1.28, az + e * 2.2), false);
        k.slab(m.bronze, Math.min(ax + s * 2.58, ax + s * 2.66), Math.max(ax + s * 2.58, ax + s * 2.66), 1.0, 1.46, az + e * 2.2 - 0.2, az + e * 2.2 + 0.2);
        k.slab(m.bronze, Math.min(ax + s * 2.64, ax + s * 2.72), Math.max(ax + s * 2.64, ax + s * 2.72), 1.2, 1.36, az + e * 2.2 - 0.08, az + e * 2.2 + 0.08);
      }
    }
    if (ramp === 'stone') {
      // Dressed stone between two low kerbs, with no steps.
      k.prismZY(m.flagstone, ax - 1.4, ax + 1.4, [[az + 2.5, 0.04], [az + 2.5, 3], [az + 11.5, 0.04]]);
      for (const s of signs) k.prismZY(m.ashlar, ax + s * 1.5 - 0.1, ax + s * 1.5 + 0.1, [[az + 2.5, 0.04], [az + 2.5, 3.14], [az + 2.75, 3.14], [az + 11.95, 0.04]]);
    } else {
      // The ramp is a bank of earth, since the altar may not have steps. Shemos 20:23.
      const bank = new Sculpt();
      const rough = (x: number, z: number): number => 0.035 * Math.sin(x * 5.1 + z * 2.3) + 0.03 * Math.sin(z * 4.7 - x * 3.1);
      bank.grid(40, 24, (i, j, o) => {
        const [t, u] = [i / 40, (j / 24) * 2 - 1];
        const side = Math.max(0, Math.abs(u) - 0.62) / 0.38;
        const high = 3 * (1 - t);
        o.x = ax + Math.sign(u) * (Math.min(Math.abs(u), 0.62) / 0.62) * 1.4 + Math.sign(u) * side * (0.15 + high * 0.28);
        o.z = az + 2.5 + t * 9;
        o.y = Math.max(0.03, high * (1 - side) + (side > 0 ? 0.6 : 0.25) * rough(o.x, o.z) * Math.min(1, high));
      }, { outward: v3(0, 1, 0) });
      k.add(m.earth, bank.build(), false);
    }
    w.fire([ax, 3.05, az], 1.35, { smokeHeight: 26, seed, range: 14 });
    ashMound(w, [ax + 4.9, 0.04, az - 1.6], 0.42);
  });
  w.person('watch-fire', [ax - 1.95, 3.05, az + 0.9], EAST);
  w.person('ramp-0', [ax - 0.15, rampAt(6.4), az + 6.4], NORTH);
  w.person('ramp-1', [ax + 0.2, rampAt(9.6), az + 9.6], NORTH);
  w.person('service-1', [ax + 3.6, 0.04, az - 5.4], NORTH);
  w.person('embers', [ax + 6.9, 0.04, az - 1.6], WEST);
  function rampAt(z: number): number { return 3 * (1 - (z - 2.5) / 9); }
}

function buildMishkan(store: Store): BuiltEra {
  const w = new Workshop(store, 'Mishkan');
  const { kit: k, m } = w;
  const L = ERA_LAYOUT.mishkan;
  const { x0: cx0, x1: cx1, z0: cz0, z1: cz1 } = L.courtyard;
  const tentW = L.tent.x0;
  const tentE = L.tent.x1;

  // --- Courtyard: 60 pillars, linen hangings, silver hooks and bands, cords ------------------
  w.about('mishkan_courtyard_pillars', () => {
    // The sand of the wilderness covers the whole mount.
    k.slab(m.sand, -250, 250, 0, 0.04, -250, 250, false);
    const pillars: V3[] = [];
    for (let i = 0; i < 20; i++) { pillars.push([cx0 + 5 * i, 0, cz0]); pillars.push([cx0 + 5 * i, 0, cz1]); }
    for (let i = 0; i < 10; i++) pillars.push([cx0, 0, cz0 + 2.5 + 5 * i]); // west
    // East: three, the four of the gate, three. The corner pillars belong to the north and south rows.
    for (const z of [-22.5, -17.5, -12.5, -10, -3.33, 3.33, 10, 12.5, 17.5, 22.5]) pillars.push([cx1, 0, z]);
    const centre: V3 = [mid(cx0, cx1), 0, 0];
    const outward = (p: V3): number => {
      if (Math.abs(p[0] - cx1) < 0.01 && Math.abs(p[2]) < 24) return EAST;
      if (Math.abs(p[0] - cx0) < 0.01 && Math.abs(p[2]) < 24) return WEST;
      return p[2] > centre[2] ? SOUTH : NORTH;
    };
    repeated(w, 'courtyard-pillar', pillars.map((p) => mx(p, [0, outward(p), 0])), (add) => {
      const turned = (pts: Profile, seg = 16): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg);
      add(m.cedar, new THREE.CylinderGeometry(0.25, 0.28, 4.4, 14).translate(0, 2.6, 0));
      // Copper socket in two steps.
      add(m.bronze, block(1.0, 0.22, 1.0, 0, 0.11));
      add(m.bronze, turned([[0.46, 0.22], [0.44, 0.34], [0.36, 0.42], [0.36, 0.5], [0.3, 0.54]]));
      // Silver: the overlaid capital, and the bands (Chishukim) round the shaft. Shemos 27:17, 38:17.
      add(m.silver, turned([[0.25, 4.5], [0.32, 4.53], [0.32, 4.6], [0.27, 4.64], [0.3, 4.84], [0.37, 4.9], [0.37, 4.99], [0.001, 5.06]]));
      for (const h of [1.2, 2.45, 3.7]) add(m.silver, turned([[0.262, h], [0.3, h + 0.02], [0.3, h + 0.11], [0.262, h + 0.13]]));
      // The hook (Vav) that carries the hangings.
      const hook = new Sculpt();
      hook.tube(spline([v3(0, 4.74, -0.26), v3(0, 4.76, -0.42), v3(0, 4.68, -0.5), v3(0, 4.58, -0.46)], 10), () => 0.035, 6, { domeEnd: true });
      add(m.silver, hook.build());
    });
    // Two cords for each pillar, inside and outside, to copper pegs in the ground.
    const cords: THREE.Matrix4[] = [];
    const pegs: THREE.Matrix4[] = [];
    for (const p of pillars) {
      const a = outward(p);
      const d = [Math.sin(a), Math.cos(a)] as const;
      const gate = Math.abs(p[0] - cx1) < 0.01 && Math.abs(p[2]) < 11;
      for (const side of gate ? [1] : signs) {
        const end: V3 = [p[0] + d[0] * 2.9 * side, 0, p[2] + d[1] * 2.9 * side];
        cords.push(link([p[0] + d[0] * 0.2 * side, 4.86, p[2] + d[1] * 0.2 * side], [end[0], 0.34, end[2]], 0.034));
        // The peg leans away from the pull of the cord.
        pegs.push(mx(end, [d[1] * side * 0.35, 0, -d[0] * side * 0.35]));
      }
    }
    batch(w, m.rope, ropeGeometry(16, 4, 3), cords, 'courtyard-cords');
    const peg = new Sculpt();
    peg.tube([v3(0, -0.25, 0), v3(0, 0.2, 0), v3(0, 0.46, 0)], (t) => 0.035 + 0.03 * t, 8, { domeEnd: true });
    peg.blob(place(0, 0.48, 0, 0.11, 0.05, 0.11), 10);
    peg.tube(range(13).map((i) => v3(Math.cos((i / 12) * TAU) * 0.075, 0.33 + 0.012 * Math.sin(i), Math.sin((i / 12) * TAU) * 0.075)), () => 0.026, 5);
    batch(w, m.bronze, peg.build(), pegs, 'courtyard-pegs');
    // Hangings of twisted linen. They sag a little between the hooks and end above the sand.
    const hang = (axis: 'x' | 'z', a0: number, a1: number, c: number): void => {
      const sheet = new Sculpt();
      const bays = Math.max(1, Math.round((a1 - a0) / 5));
      const cols = bays * 14;
      sheet.grid(6, cols, (i, j, o) => {
        const [u, v] = [j / cols, i / 6];
        const bay = u * bays;
        const sag = 0.16 * Math.sin((bay % 1) * Math.PI) * v;
        const fold = 0.075 * Math.sin(bay * TAU * 2) * (0.4 + 0.6 * v) + 0.03 * Math.sin(bay * TAU * 5 + v * 2);
        const along = a0 + (a1 - a0) * u;
        o.x = axis === 'x' ? along : c + fold;
        o.y = 0.1 + v * 4.62 - sag;
        o.z = axis === 'x' ? c + fold : along;
        o.u = along / 2;
        o.v = o.y / 2;
      }, { outward: axis === 'x' ? v3(0, 0, Math.sign(c)) : v3(1, 0, 0) });
      k.add(m.linen, sheet.build(), false);
    };
    hang('x', cx0, cx1, cz0);
    hang('x', cx0, cx1, cz1);
    hang('z', cz0, cz1, cx0);
    hang('z', cz0, -10, cx1);
    hang('z', 10, cz1, cx1);
    // The 20-amah Masach of the gate, drawn aside to each side.
    drape(w, m.tapestry, cx1, 0.2, 4.75, 9.95, 6.4, { depth: 0.34 });
    for (const s of signs) k.rod(m.silver, [cx1, 4.8, s * 10], [cx1, 4.8, s * 3.33], 0.045, 6);
    // Links between the sand, the Levi'im and the gate.
    w.person('usher-1', [cx1 + 1.9, 0.04, 5.1], EAST);
    w.person('usher--1', [cx1 + 1.9, 0.04, -5.1], EAST);
  });

  // --- Ohel Moed: 48 boards in 96 sockets, bars and rings ----------------------------------
  const by0 = 0.35;
  const by1 = 10.35;
  w.about('mishkan_kerashim_coverings', () => {
    const boardX = (i: number): number => tentW + 1.5 * (i + 0.5);
    const boards: THREE.Matrix4[] = [];
    const sockets: THREE.Matrix4[] = [];
    const rings: THREE.Matrix4[] = [];
    const ringY = [2.2, 5.35, 8.5];
    for (const s of signs) {
      for (let i = 0; i < 20; i++) {
        const bx = boardX(i);
        // The face at local -Z looks into the Tent.
        boards.push(mx([bx, by0 + 5, s * 5.5], [0, s > 0 ? 0 : Math.PI, 0]));
        for (const d of signs) sockets.push(mx([bx + d * 0.38, 0, s * 5.5]));
        for (const ry of ringY) rings.push(mx([bx, ry, s * 6.08]));
      }
    }
    // West: six boards across the back and two corner boards.
    for (let i = 0; i < 6; i++) {
      const bz = -4.5 + 1.5 * (i + 0.5);
      boards.push(mx([tentW - 0.5, by0 + 5, bz], [0, -Math.PI / 2, 0]));
      for (const d of signs) sockets.push(mx([tentW - 0.5, 0, bz + d * 0.38], [0, Math.PI / 2, 0]));
      for (const ry of ringY) rings.push(mx([tentW - 1.08, ry, bz], [0, Math.PI / 2, 0]));
    }
    for (const s of signs) {
      boards.push(mx([tentW - 0.5, by0 + 5, s * 5.0], [0, -Math.PI / 2, 0], [0.5, 1, 1]));
      for (const d of signs) sockets.push(mx([tentW - 0.5, 0, s * 5.0 + d * 0.2], [0, Math.PI / 2, 0], [0.4, 1, 1]));
    }
    repeated(w, 'kerashim', boards, (add) => {
      // Each board has a fine joint to the next one, and two tenons in its sockets.
      add(m.gold, block(1.44, 10, 0.94));
      for (const s of signs) add(s < 0 ? store.room.gold : m.gold, block(1.36, 9.9, 0.05, 0, 0, s * 0.485));
      for (const d of signs) add(m.gold, block(0.3, 0.4, 0.5, d * 0.38, -5.15));
    });
    repeated(w, 'adonim', sockets, (add) => {
      add(m.silver, block(0.72, 0.2, 1.34, 0, 0.1));
      add(m.silver, block(0.66, 0.15, 1.2, 0, 0.275));
    });
    batch(w, m.gold, new THREE.TorusGeometry(0.15, 0.04, 7, 16), rings, 'gold-rings');
    const bar = (axis: 'x' | 'z', a0: number, a1: number, y: number, c: number): void => {
      const [from, to]: [V3, V3] = axis === 'x' ? [[a0, y, c], [a1, y, c]] : [[c, y, a0], [c, y, a1]];
      k.rod(m.gold, from, to, 0.12, 10);
      for (const e of [from, to]) k.sph(m.gold, e[0], e[1], e[2], 0.15, 10);
    };
    for (const s of signs) {
      bar('x', tentW, tentE, 5.35, s * 6.18); // the middle bar, whole length
      for (const y of [2.2, 8.5]) {
        bar('x', tentW + 0.2, mid(tentW, tentE) - 0.2, y, s * 6.18);
        bar('x', mid(tentW, tentE) + 0.2, tentE - 0.2, y, s * 6.18);
      }
    }
    for (const y of ringY) bar('z', -5.4, 5.4, y, tentW - 1.2);

    // --- The four coverings, drawn back in steps at the rear --------------------------------
    const th = 0.12;
    const layers = [
      { mat: m.yerios, sideBottom: [8.2, 1.0], backBottom: 1.0, west: 0 },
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
      // Each Yeri'ah of 4 amos has its own row of Cheruvim. They stand on the hem and look up to the roof.
      const sheet = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, hem = y0): void => {
        const geo = block(x1 - x0, y1 - y0, z1 - z0, mid(x0, x1), mid(y0, y1), mid(z0, z1));
        k.add(layer.mat, i ? geo : applyBoxUV(geo, YERIAH, [-tentE, -hem, 0]), false);
      };
      sheet(xw + layer.west, xe, top0, top0 + th, -(wz + th), wz + th);
      // South side is rolled back so that the boards show; the north side hangs to the ground.
      sheet(xw + layer.west, xe, layer.sideBottom[0], top0, wz, wz + th);
      sheet(xw + layer.west, xe, layer.sideBottom[1], top0, -(wz + th), -wz);
      sheet(xw, xw + th, layer.backBottom, top0 + th, -(wz + th), wz + th);
      // The roll along the southern edge.
      const roll = new THREE.CylinderGeometry(0.13, 0.13, xe - xw - layer.west, 10).rotateZ(Math.PI / 2).translate(mid(xw + layer.west, xe), layer.sideBottom[0], wz + th + 0.05);
      k.add(layer.mat, i ? roll : applyBoxUV(roll, YERIAH), false);
      // Seams of the skins, each sewn from many hides.
      if (i >= 2) for (let x = xw + layer.west + 2.2; x < xe - 1; x += 2.6) k.slab(layer.mat, x, x + 0.1, layer.sideBottom[0], top0 + th + 0.035, wz + th, wz + th + 0.035, false);
      if (i === 3) {
        for (let x = xw + layer.west + 2.2; x < xe - 1; x += 2.6) k.slab(layer.mat, x, x + 0.1, top0 + th, top0 + th + 0.035, -wz, wz, false);
        for (const z of [-3.9, -1.3, 1.3, 3.9]) k.slab(layer.mat, xw + layer.west, xe, top0 + th, top0 + th + 0.035, z, z + 0.1, false);
      }
    });
    // The sixth curtain of the Izim is doubled over the front.
    k.slab(m.goat, tentE + 0.3, tentE + 0.45, 8.3, by1 + 0.3, -6.2, 6.2, false);

    // The ten Yeri'os, each 4 amos wide, sewn in two sets of five. Fifty loops of Techeiles on each
    // set meet in fifty golden clasps (Kersim) above the Paroches. Shemos 26:1–6, 26:33.
    const ceiling = by1 - 0.02;
    // Within, each Yeri'ah shows its row of Cheruvim, upright for those who come in and look up to the west.
    const woven = new THREE.PlaneGeometry(10, tentE - tentW).rotateZ(-Math.PI / 2).rotateX(Math.PI / 2).translate(mid(tentW, tentE), ceiling - 0.005, 0);
    const [at, uv] = [woven.getAttribute('position'), woven.getAttribute('uv')];
    for (let i = 0; i < at.count; i++) uv.setXY(i, -at.getZ(i) / YERIAH, (at.getX(i) - tentE) / YERIAH);
    k.add(m.yerios, woven, false);
    for (let i = 1; i < 8; i++) {
      const x = tentE - 4 * i;
      if (Math.abs(x - L.parochesX) > 0.5) k.slab(m.wool, x - 0.035, x + 0.035, ceiling - 0.02, ceiling, -5, 5, false);
    }
    const clasps = range(50).map((i): V3 => [L.parochesX, ceiling - 0.06, -4.9 + (9.8 * i) / 49]);
    repeated(w, 'kersim', clasps.map((p) => mx(p)), (add) => {
      const clasp = new Sculpt();
      clasp.tube(spline([v3(-0.2, 0.02, 0), v3(-0.14, -0.06, 0), v3(0, -0.02, 0), v3(0.14, -0.06, 0), v3(0.2, 0.02, 0)], 14), () => 0.028, 7, { domeStart: true, domeEnd: true });
      clasp.blob(place(0, -0.03, 0, 0.05, 0.035, 0.045), 8);
      add(m.gold, clasp.build());
      for (const s of signs) add(m.wool, new THREE.TorusGeometry(0.085, 0.018, 5, 12).rotateX(Math.PI / 2).translate(s * 0.24, 0.02, 0));
    });

    // Pillars of the entrance: five, cased in gold, with golden hooks, in copper sockets. Shemos 26:37.
    poles(w, [-4, -2, 0, 2, 4], tentE + 0.5, m.bronze);
    drape(w, m.tapestry, tentE + 0.72, 0.4, 9.6, 4.85, 2.4, { depth: 0.36 });
  });

  // --- Paroches on four pillars in silver sockets --------------------------------------------
  w.about('paroches', () => {
    poles(w, [-4.5, -1.6, 1.6, 4.5], L.parochesX, m.silver);
    drape(w, m.tapestry, L.parochesX + 0.36, 0.1, 9.62, 4.95, 1.75, { depth: 0.34 });
  });

  // --- Vessels of the Kodesh and the Aron ---------------------------------------------------
  aron(w, [L.aron[0], 0.04, L.aron[2]]);
  w.menorahs([{ at: [-108, 0.04, 2.9] }], 'menorah', [0]);
  w.fill('Kodesh', [-107.5, 7.4], 9, 5);
  w.fill('Kodesh HaKodashim', [-123, 7.4], 9, 5);
  shulchan(w, [-108, 0.04, -3]);
  incenseAltar(w, [-115.2, 0.04, 0], 4);
  w.kohenGadolAt('mishkan');
  w.person('lights', [-107, 0.04, 2.9], WEST);
  w.person('bread', [-105.9, 0.04, -3], WEST);

  // --- Mizbeach HaNechoshes 5 × 5 × 3 -------------------------------------------------------
  bronzeAltar(w, L.altar, 'earth', 21);

  // --- Kiyor and Kano between the altar and the Tent ----------------------------------------
  w.about('kiyor', () => kiyor(w, [L.kiyor[0], 0.04, L.kiyor[2]], 1.2));
  // The blessing of the Kohanim, on both sides of the entrance. Vayikra 9:22.
  for (const s of signs) w.person(`blessing-${s}`, [tentE + 4, 0.04, s * 6.4], EAST);
  w.person('wash-east', [L.kiyor[0] + 2.85, 0.04, L.kiyor[2]], WEST);
  w.person('wash-south', [L.kiyor[0] - 2.85, 0.04, L.kiyor[2]], EAST);

  return w.finish();
}

// ---------------------------------------------------------------------------
// Dressed masonry, for Shiloh and for the House of those who returned from Bavel
// ---------------------------------------------------------------------------

/** A course of a wall: its two heights. */
type Course = readonly [y0: number, y1: number];

/**
 * Walls of separate stones or beams. All of them are one instanced mesh of a block with a narrow draft round its
 * two faces, so a long wall costs one draw call. `size` is the block that the texture is measured for.
 */
class Masonry {
  private readonly places: THREE.Matrix4[] = [];
  private readonly rand: () => number;

  constructor(private readonly w: Workshop, private readonly mat: THREE.Material, private readonly size: V3, seed: number, private readonly joint = 0.05) {
    this.rand = seededRandom(seed);
  }

  /** One course along `axis` from a0 to a1, with its faces at c0 and c1. The vertical joints never stand over each other for long. */
  course(axis: 'x' | 'z', a0: number, a1: number, c0: number, c1: number, [y0, y1]: Course, holes: readonly Hole[] = []): void {
    const [long, high, deep] = this.size;
    const y = mid(y0, y1);
    let at = a0;
    const run = (from: number, to: number): void => {
      if (to - from < 0.05) return;
      const n = Math.max(1, Math.round((to - from) / long));
      // Lengths differ, and the first one shifts the joints against the course below.
      const parts = range(n).map(() => 0.75 + 0.5 * this.rand());
      const total = parts.reduce((sum, part) => sum + part, 0);
      let u = from;
      for (const part of parts) {
        const length = (part / total) * (to - from);
        const p: V3 = axis === 'x' ? [u + length / 2, y, mid(c0, c1)] : [mid(c0, c1), y, u + length / 2];
        this.places.push(mx(p, [0, axis === 'x' ? 0 : Math.PI / 2, 0], [(length - this.joint) / long, (y1 - y0 - this.joint) / high, (c1 - c0) / deep]));
        u += length;
      }
    };
    for (const h of holes.filter((hole) => y > hole.y0 && y < hole.y1).sort((p, q) => p.a - q.a)) {
      run(at, h.a);
      at = h.b;
    }
    run(at, a1);
  }

  /** Draw the stones. Each has its own shade, up to `contrast` darker or lighter. */
  finish(name: string, contrast = 0.1): void {
    const [long, high, deep] = this.size;
    const draft = 0.07;
    const outline = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2(x! * (long / 2 - draft), y! * (high / 2 - draft))));
    const stone = new THREE.ExtrudeGeometry(outline, { depth: deep - 2 * draft, bevelThickness: draft, bevelSize: draft, bevelSegments: 1 }).translate(0, 0, draft - deep / 2);
    // One stone of the photograph fills the face of the block, and its painted edge lies on the draft.
    const photo = this.mat === this.w.m.judeanBlock;
    const { across, up } = PHOTO_STONES;
    const tile = photo ? [long * across * AMAH, high * up * AMAH] as const : this.mat.userData.tileMeters as readonly [number, number];
    const faced = applyBoxUV(stone, [tile[0] / AMAH, tile[1] / AMAH], photo ? [long / 2, high / 2, long / 2] : undefined);
    if (photo) {
      const picks = this.places.map(() => [Math.floor(this.rand() * across), Math.floor(this.rand() * up)] as const);
      faced.setAttribute('aStone', new THREE.InstancedBufferAttribute(new Float32Array(picks.flatMap(([i, j]) => [(i + (j % 2) / 2) / across, j / up])), 2));
    }
    const mesh = batch(this.w, this.mat, faced, this.places, name);
    if (!mesh) return;
    const shade = new THREE.Color();
    this.places.forEach((_, i) => {
      const [light, warm] = [1 - contrast * this.rand() * 1.6, 0.05 * (this.rand() - 0.5)];
      mesh.setColorAt(i, shade.setRGB(light * (1 + warm), light, light * (1 - warm * 2)));
    });
    // The wall behind the stones casts the shadow for them.
    mesh.castShadow = false;
  }
}

/** `n` courses of equal height from y0 to y1. */
const courses = (y0: number, y1: number, n: number): Course[] => range(n).map((i) => [y0 + ((y1 - y0) * i) / n, y0 + ((y1 - y0) * (i + 1)) / n]);

/**
 * Courses of stones on all four sides of a rectangle, inside `x0..x1, z0..z1`, over a core that shows as the joints.
 * Pass null for the core where the caller builds it.
 * Walls along X take the corners in one course, and walls along Z in the next.
 */
function ashlarRing(
  stones: Masonry, k: Kit, core: THREE.Material | null, x0: number, x1: number, z0: number, z1: number, t: number, rows: readonly Course[],
  gaps: { n?: readonly Hole[]; s?: readonly Hole[]; e?: readonly Hole[]; w?: readonly Hole[] } = {},
): void {
  const d = 0.06;
  // In two leaves. The shadow map holds the inner face of the outer leaf, so no sun creeps in along the foot of the wall.
  const leaf = t / 2 - d;
  if (core) for (const e of [t - d, t / 2]) k.ring(core, x0 + e, x1 - e, z0 + e, z1 - e, leaf, rows[0]![0], rows.at(-1)![1], gaps);
  rows.forEach((row, i) => {
    const [cx, cz] = i % 2 ? [t, 0] : [0, t];
    stones.course('x', x0 + cx, x1 - cx, z0, z0 + t, row, gaps.n);
    stones.course('x', x0 + cx, x1 - cx, z1 - t, z1, row, gaps.s);
    stones.course('z', z0 + cz, z1 - cz, x0, x0 + t, row, gaps.w);
    stones.course('z', z0 + cz, z1 - cz, x1 - t, x1, row, gaps.e);
  });
}

// ---------------------------------------------------------------------------
// ERA 2: MISHKAN SHILOH
// ---------------------------------------------------------------------------

/**
 * A cloth over the House. It sags between the two long walls, which carry it, and hangs down outside them.
 * Over the end walls it lies level. `out` is its distance from the middle where it passes the wall, `drop` how far it hangs. Its short ends are free.
 */
function canopy(w: Workshop, mat: THREE.Material, x0: number, x1: number, top: number, out: number, drop: number, sag: number, seed: number, cols = 72): void {
  const half = spline([
    v3(0, top - sag, 0), v3(0, top - sag * 0.72, out * 0.4), v3(0, top - 0.02, out - 0.8), v3(0, top, out - 0.25),
    v3(0, top - 0.2, out), v3(0, top - drop * 0.55, out + 0.1), v3(0, top - drop, out + 0.16),
  ], 20);
  const line = [...half.map((p) => v3(0, p.y, -p.z)).reverse(), ...half.slice(1)];
  const rows = line.length - 1;
  const sheet = new Sculpt();
  // Outside, the woven Cheruvim stand on the hem, one to every 4 amos. Over the room they are upright for those who look
  // up to the west, as in the Mishkan. The weave turns above the wall, between stone and goat hair, where no one sees it.
  const reach = half.map((_, i) => half.slice(1, i + 1).reduce((sum, p, n) => sum + p.distanceTo(half[n]!), 0));
  sheet.grid(rows, cols, (i, j, o) => {
    const x = x0 + ((x1 - x0) * j) / cols;
    const p = line[i]!;
    const hang = THREE.MathUtils.clamp((top - 0.2 - p.y) / drop, 0, 1) * (Math.abs(p.z) >= out - 0.01 ? 1 : 0);
    // Folds begin at the edge of the wall and deepen towards the hem, which the cords draw up a little.
    const fold = Math.sin(x * 2.9 + seed) + 0.45 * Math.sin(x * 6.7 + seed * 3);
    o.x = x;
    const level = 1 - THREE.MathUtils.smoothstep(Math.min(x - x0, x1 - x), 1.5, 5);
    o.y = p.y + (1 - hang) * level * (top - p.y) * (Math.abs(p.z) < out - 0.3 ? 1 : 0) + hang * 0.22 * Math.abs(Math.sin(((x - x0) * Math.PI) / 4)) - (1 - hang) * 0.05 * Math.sin(x * 1.3) ** 2;
    o.z = p.z + Math.sign(p.z) * hang * (0.16 + 0.13 * fold);
    const within = Math.abs(p.z) < out - 1.5;
    o.u = (within ? -p.z : Math.sign(p.z) * (x - x0)) / YERIAH;
    o.v = (within ? x - x0 : reach.at(-1)! - reach[Math.abs(i - rows / 2)]!) / YERIAH;
  }, { outward: v3(0, 1, 0) });
  w.kit.add(mat, sheet.build(), false);
}

/** The end of a cloth that hangs across X, from z = -half to z = half. */
function hanging(w: Workshop, mat: THREE.Material, x: number, y0: number, y1: number, half: number, toward: 1 | -1, seed: number): void {
  const sheet = new Sculpt();
  sheet.grid(8, 48, (i, j, o) => {
    const [v, z] = [i / 8, -half + (2 * half * j) / 48];
    o.x = x + toward * (0.1 + (1 - v) * 0.12 * Math.sin(z * 3.1 + seed));
    o.y = y0 + (y1 - y0) * v + (1 - v) * 0.2 * Math.abs(Math.sin((z * Math.PI) / 3.5));
    o.z = z;
    o.u = (-toward * z) / YERIAH;
    o.v = ((y1 - y0) * v) / YERIAH;
  }, { outward: v3(toward, 0, 0) });
  w.kit.add(mat, sheet.build(), false);
}

/** "A house of stones below, and the curtains above it." Zevachim 14:6, 118a. */
function buildShiloh(store: Store): BuiltEra {
  const w = new Workshop(store, 'Mishkan Shiloh');
  const { kit: k, m } = w;
  const L = ERA_LAYOUT.shiloh;
  const { x0: cx0, x1: cx1, z0: cz0, z1: cz1 } = L.courtyard;
  const { x0: tx0, halfWidth: half, height: H } = L.tent;
  const east = L.doorpostX;
  const T = 2; // thickness of the House walls, outside the 30 × 10 amos
  const floor = 0.04;
  const [wx0, wx1, wz] = [tx0 - T, east + T, half + T];
  const door = { half: 2.7, top: 7.5 };

  // --- The court, 100 × 50, inside a low wall of stone ---------------------------------------
  w.about('shiloh_kodashim_kalim', () => {
    // The hill of Shiloh round the court, and the court itself in flat stones.
    for (const [x0, x1, z0, z1] of [[-250, cx0, -250, 250], [cx1, 250, -250, 250], [cx0, cx1, -250, cz0], [cx0, cx1, cz1, 250]] as const) k.slab(m.earth, x0, x1, 0, floor, z0, z1, false);
    k.slab(m.flagstone, cx0, cx1, 0, floor, cz0, cz1);
    const t = 1.5;
    const wallH = L.courtyardWallHeight;
    const gate: Hole[] = [{ a: -8, b: 8, y0: 0, y1: 99 }];
    const stones = new Masonry(w, m.judeanBlock, [2.2, 1, t], 611);
    ashlarRing(stones, k, m.judean, cx0 - t, cx1 + t, cz0 - t, cz1 + t, t, courses(0, wallH, 5), { e: gate });
    // A coping that throws the rain off.
    k.ring(m.ashlar, cx0 + 0.2, cx1 - 0.2, cz0 + 0.2, cz1 - 0.2, t + 0.4, wallH, wallH + 0.35, { e: gate });
    // The gate in the east: two piers, a beam of cedar over them, and its leaves open against the piers.
    const [px0, px1] = [cx1 - 0.6, cx1 + t + 0.6];
    for (const s of signs) {
      const [a, b] = s < 0 ? [-8, -5] : [5, 8];
      courses(0, 7.5, 6).forEach((row, i) => {
        if (i % 2) stones.course('z', a, b, px0, px1, row);
        else for (const [c0, c1] of [[a, mid(a, b)], [mid(a, b), b]] as const) stones.course('x', px0, px1, c0, c1, row);
      });
      k.slab(m.judean, px0 + 0.06, px1 - 0.06, 0, 7.5, a + 0.06, b - 0.06);
      k.slab(m.ashlar, px0 - 0.25, px1 + 0.25, 7.5, 8, a - 0.25, b + 0.25);
      k.slab(m.ashlar, px0 - 0.12, px1 + 0.12, 8, 8.3, a - 0.12, b + 0.12);
    }
    stones.finish('shiloh-court-stones', 0.07);
    k.slab(m.cedar, px0 + 0.5, px1 - 0.5, 6.5, 7.4, -5, 5);
    // Its leaves are swung right back against the piers, clear of the way in.
    for (const s of signs) {
      const leaf = (a: number, b: number, lo: number, hi: number, from: number, to: number, mat = m.cedar): void =>
        k.slab(mat, px0 - to, px0 - from, floor + lo, floor + hi, Math.min(s * a, s * b), Math.max(s * a, s * b));
      leaf(5.05, 9.9, 0.05, 6.3, 0.02, 0.2);
      for (const y of [0.4, 3, 5.6]) leaf(5.3, 9.7, y, y + 0.45, 0.2, 0.29);
      for (const y of [1.7, 4.6]) leaf(5.05, 9.4, y, y + 0.18, 0.2, 0.26, m.bronze);
    }
    // Within the court Kodshei Kodashim were eaten. Stone tables and benches stand along the north wall.
    for (const x of [-92, -80, -68]) {
      k.slab(m.ashlar, x - 2.4, x + 2.4, 1.45, 1.75, -21.2, -19.6);
      for (const s of signs) k.slab(m.ashlar, x + s * 1.7 - 0.3, x + s * 1.7 + 0.3, floor, 1.45, -20.9, -19.9);
      for (const z of [-22.6, -18.2]) {
        k.slab(m.ashlar, x - 2.4, x + 2.4, 0.75, 0.95, z - 0.45, z + 0.45);
        for (const s of signs) k.slab(m.ashlar, x + s * 1.8 - 0.25, x + s * 1.8 + 0.25, floor, 0.75, z - 0.35, z + 0.35);
      }
    }
  });
  for (const s of signs) w.person(`usher-${s}`, [cx1 + 3.4, floor, s * 3.6], EAST);

  // --- The House: walls of dressed stone and no roof but the curtains ------------------------
  w.about('shiloh_stone_walls_curtains', () => {
    k.slab(m.flagstone, tx0, wx1, 0, floor + 0.001, -half, half);
    const stones = new Masonry(w, m.judeanBlock, [2.5, 1.25, T], 118);
    ashlarRing(stones, k, m.judean, wx0, wx1, -wz, wz, T, courses(0, H, 8), { e: [{ a: -door.half, b: door.half, y0: 0, y1: door.top }] });
    stones.finish('shiloh-house-stones', 0.07);
    // A plinth round the foot and a cornice round the head, which carries the cloth clear of the wall.
    const gap: Hole[] = [{ a: -door.half - 1.1, b: door.half + 1.1, y0: 0, y1: 99 }];
    k.ring(m.ashlar, wx0 + 0.1, wx1 - 0.1, -wz + 0.1, wz - 0.1, 0.45, 0, 0.7, { e: gap });
    k.ring(m.ashlar, wx0 + 0.1, wx1 - 0.1, -wz + 0.1, wz - 0.1, 0.3, 0.7, 0.9, { e: gap });
    k.ring(m.ashlar, wx0 + 0.1, wx1 - 0.1, -wz + 0.1, wz - 0.1, 0.2, H - 0.35, H);
    k.ring(m.ashlar, wx0 + T, wx1 - T, -wz + T, wz - T, T + 0.35, H, H + 0.4);
    // Inside, a moulding where the wall meets the cloth.
    for (const s of signs) k.slab(m.ashlar, tx0, east, H - 0.45, H, s < 0 ? -half : half - 0.2, s < 0 ? -half + 0.2 : half);

    // The Yeri'os with their Cheruvim are the ceiling, and the curtains of goat hair lie over them. No wood or stone
    // is above the walls. Rambam, Beis HaBechirah 1:2.
    const [x0, x1] = [wx0 - 0.5, wx1 + 0.35];
    const top = H + 0.55;
    // The Yeri'os show 3 amos below the goat hair, the height of a whole Cheruv.
    canopy(w, m.yerios, x0, x1, top, wz + 0.5, 5, 0.32, 2);
    canopy(w, m.goat, x0 - 0.1, x1 + 0.1, top + 0.12, wz + 0.68, 2, 0.3, 5, 56);
    hanging(w, m.yerios, wx0 - 0.5, H - 4.6, top, wz + 0.5, -1, 1);
    hanging(w, m.goat, wx0 - 0.72, H - 1.7, top + 0.12, wz + 0.7, -1, 4);
    // The sixth curtain of the goat hair is doubled over the front. Shemos 26:9.
    hanging(w, m.goat, wx1 + 0.45, H - 1.1, top + 0.12, wz + 0.7, 1, 3);
    // Cords hold the hem down to copper rings in the wall.
    const [ties, rings]: [THREE.Matrix4[], THREE.Matrix4[]] = [[], []];
    for (const s of signs) for (let x = x0 + 2; x < x1; x += 4) {
      ties.push(link([x, H - 4.65, s * (wz + 0.75)], [x, 3.3, s * (wz + 0.16)], 0.035));
      rings.push(mx([x, 3.2, s * (wz + 0.12)]));
    }
    batch(w, m.rope, ropeGeometry(8, 4, 3), ties, 'shiloh-cords');
    batch(w, m.bronze, new THREE.TorusGeometry(0.14, 0.035, 6, 14), rings, 'shiloh-rings');
  });

  // --- The doorway, and the seat of Eli beside its post. Shmuel I 1:9 --------------------------
  w.about('shiloh_doorpost_eli', () => {
    const { half: d, top } = door;
    for (const s of signs) {
      const jamb = (a: number, b: number, x1: number, lo: number, hi: number, mat = m.ashlar): void => k.slab(mat, wx1 - 0.3, x1, lo, hi, Math.min(s * a, s * b), Math.max(s * a, s * b));
      // Three fillets step back towards the opening, on a moulded foot and under a moulded head.
      jamb(d, d + 0.4, wx1 + 0.18, 0, top);
      jamb(d + 0.4, d + 0.8, wx1 + 0.36, 0, top);
      jamb(d + 0.8, d + 1.2, wx1 + 0.54, 0, top);
      jamb(d - 0.05, d + 1.35, wx1 + 0.72, 0, 0.9);
      jamb(d - 0.02, d + 1.28, wx1 + 0.64, 0.9, 1.1);
      jamb(d - 0.05, d + 1.35, wx1 + 0.68, top - 0.5, top);
      // The reveal between the fillets and the doors is one dressed stone, with a bead of cedar and a shoe of bronze.
      jamb(d - 0.06, d + 0.02, wx1 + 0.1, 0, top);
      k.slab(m.ashlar, east + 0.02, wx1, floor, top, Math.min(s * (d - 0.06), s * (d + 0.02)), Math.max(s * (d - 0.06), s * (d + 0.02)));
      jamb(d + 0.36, d + 0.44, wx1 + 0.24, 1.1, top - 0.5, m.cedar);
      for (const [lo, hi] of [[1.1, 1.28], [top - 0.68, top - 0.5]] as const) jamb(d - 0.08, d + 0.42, wx1 + 0.22, lo, hi, m.bronze);
      // Rosettes carved on the middle fillet.
      const petals = new Sculpt();
      for (const y of range(5).map((i) => 1.9 + i * 1.1)) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          petals.blob(place(wx1 + 0.38, y + Math.sin(a) * 0.13, s * (d + 0.6) + Math.cos(a) * 0.13, 0.05, 0.075, 0.075), 6);
        }
        petals.blob(place(wx1 + 0.41, y, s * (d + 0.6), 0.05, 0.06, 0.06), 6);
      }
      k.add(m.ashlar, petals.build(), false);
      // The doors that Shmuel opened in the morning, folded back inside. Shmuel I 3:15.
      const [za, zb] = s < 0 ? [-d - 0.02, -d + 0.18] : [d - 0.18, d + 0.02];
      const face = s * (d - 0.18);
      k.slab(m.cedar, east - d, east, floor, top - 0.1, za, zb);
      for (const [lo, hi] of [[0.3, 2.4], [2.7, 4.8], [5.1, 7.1]] as const) {
        k.slab(m.cedar, east - d + 0.3, east - 0.3, lo, hi, Math.min(face, face - s * 0.07), Math.max(face, face - s * 0.07));
      }
      for (const y of [2.55, 4.95]) k.slab(m.bronze, east - d + 0.08, east - 0.04, y - 0.09, y + 0.09, Math.min(face, face - s * 0.09), Math.max(face, face - s * 0.09));
    }
    k.slab(m.cedar, wx1 - 1.9, wx1 + 0.6, top, top + 0.75, -d - 1.6, d + 1.6);
    k.slab(m.ashlar, wx1 - 0.3, wx1 + 0.8, top + 0.75, top + 1.05, -d - 1.8, d + 1.8);
    // Bands of bronze round the beam of cedar.
    for (const z of [-d - 1.2, -1.3, 1.3, d + 1.2]) k.slab(m.bronze, wx1 - 0.3, wx1 + 0.64, top - 0.03, top + 0.74, z - 0.13, z + 0.13);
    k.slab(m.ashlar, east, wx1 + 0.5, floor, floor + 0.06, -d, d);

    // The seat: a plain chair with a high back, of stone below and cedar above, facing the court.
    const [sx, sz] = [wx1 + 1.75, d + 2.45];
    k.slab(m.ashlar, sx - 1.1, sx + 1.5, floor, 0.34, sz - 1.15, sz + 1.15);
    k.slab(m.ashlar, sx - 0.85, sx + 0.65, 0.34, 1.12, sz - 0.8, sz + 0.8);
    k.slab(m.cedar, sx - 0.9, sx + 0.75, 1.12, 1.28, sz - 0.88, sz + 0.88);
    k.slab(m.cedar, sx - 0.95, sx - 0.75, 1.28, 3.3, sz - 0.8, sz + 0.8);
    for (const z of [-0.86, 0.86]) {
      k.slab(m.cedar, sx - 1, sx - 0.72, 1.28, 3.55, sz + z - 0.11, sz + z + 0.11);
      k.sph(m.bronze, sx - 0.86, 3.68, sz + z, 0.15, 8);
      k.slab(m.bronze, sx - 1.02, sx - 0.7, 3.48, 3.56, sz + z - 0.13, sz + z + 0.13);
      k.slab(m.bronze, sx + 0.43, sx + 0.67, 1.28, 1.36, sz + z - 0.12, sz + z + 0.12);
      k.slab(m.cedar, sx + 0.45, sx + 0.65, 1.28, 2, sz + z - 0.1, sz + z + 0.1);
      k.slab(m.cedar, sx - 0.85, sx + 0.75, 2, 2.14, sz + z - 0.14, sz + z + 0.14);
    }
    k.slab(m.cedar, sx - 0.98, sx - 0.72, 3.1, 3.36, sz - 0.8, sz + 0.8);
    k.slab(m.wool, sx - 0.7, sx + 0.66, 1.28, 1.4, sz - 0.72, sz + 0.72, false);
    // The back is a raised frame round a panel, and a strip of bronze runs along the front of the seat.
    for (const z of [-0.6, 0.6]) k.slab(m.cedar, sx - 0.76, sx - 0.69, 1.4, 3.1, sz + z - 0.1, sz + z + 0.1);
    k.slab(m.cedar, sx - 0.76, sx - 0.69, 2.2, 2.36, sz - 0.5, sz + 0.5);
    k.slab(m.bronze, sx + 0.74, sx + 0.78, 1.16, 1.24, sz - 0.84, sz + 0.84);
  });
  w.about('paroches', () => {
    // The Masach of the doorway, and the Paroches on its four pillars in silver sockets.
    drape(w, m.tapestry, east + 0.55, 0.25, door.top - 0.2, door.half - 0.03, 1.9, { depth: 0.24 });
    k.rod(m.gold, [east + 0.55, door.top - 0.15, -door.half], [east + 0.55, door.top - 0.15, door.half], 0.07, 10);
    poles(w, [-4.5, -1.6, 1.6, 4.5], L.parochesX, m.silver);
    drape(w, m.tapestry, L.parochesX + 0.36, 0.1, 9.45, 4.95, 1.75, { depth: 0.34 });
  });

  w.screens = { x0: tx0, x1: wx1, half, top: H, gaps: [{ x: L.parochesX + 0.36, open: 1.75 }, { x: east + 0.55, open: 1.9 }] };

  // --- The vessels that Moshe made -------------------------------------------------------------
  const inside = floor + 0.001;
  aron(w, [L.aron[0], inside, L.aron[2]]);
  w.menorahs([{ at: [-108, inside, 2.9] }], 'menorah', [0]);
  shulchan(w, [-108, inside, -3]);
  incenseAltar(w, [-115.2, inside, 0], 14);
  w.fill('Kodesh', [-107.5, 7.2], 12, 5.5);
  w.fill('Kodesh HaKodashim', [-123, 7.2], 12, 5.5);
  w.kohenGadolAt('shiloh');
  // He tends the lamps from the west, so that a visitor who comes in sees the Menorah and not his back.
  w.person('lights', [-109, inside, 2.9], EAST);
  // Behind the table, so that the way to the Paroches stays free.
  w.person('bread', [-108, inside, -4.4], SOUTH);

  // --- The court: the altar of bronze, the Kiyor, and the Kohanim ------------------------------
  bronzeAltar(w, L.altar, 'stone', 71);
  w.about('kiyor', () => kiyor(w, [L.kiyor[0], floor, L.kiyor[2]], 1.2));
  w.person('wash-east', [L.kiyor[0] + 2.85, floor, L.kiyor[2]], WEST);
  w.person('wash-south', [L.kiyor[0] - 2.85, floor, L.kiyor[2]], EAST);
  // The blessing of the Kohanim, north of the doorway. The seat of Eli is south of it. Vayikra 9:22.
  for (const s of signs) w.person(`blessing-${s}`, [-93.6, floor, -5.4 + s * 1.1], EAST);

  return w.finish();
}

// ---------------------------------------------------------------------------
// ERA 3: BAYIS RISHON
// ---------------------------------------------------------------------------

type Gaps = { n?: readonly Hole[]; s?: readonly Hole[]; e?: readonly Hole[]; w?: readonly Hole[] };

/** Three courses of dressed stone with a row of cedar beams on top, as in I Melachim 6:36. */
function beamedWall(w: Workshop, x0: number, x1: number, z0: number, z1: number, t: number, rowH: number, gaps: Gaps): void {
  const { kit: k, m } = w;
  for (let r = 0; r < 3; r++) {
    k.ring(m.limestone, x0, x1, z0, z1, t, r * rowH, (r + 1) * rowH - 0.08, gaps);
    // The bed joint stands back a little, so that each course reads as one row of stones.
    k.ring(m.limestone, x0 - 0.06, x1 + 0.06, z0 - 0.06, z1 + 0.06, t - 0.12, (r + 1) * rowH - 0.08, (r + 1) * rowH, gaps);
  }
  w.about('lebanon_cedar', () => k.ring(m.cedar, x0 + 0.12, x1 - 0.12, z0 + 0.12, z1 - 0.12, t + 0.36, 3 * rowH, 3 * rowH + 0.9));
}

/** A cast ox, about 4 amos from rump to muzzle, looking along +X. */
function oxGeometry(): THREE.BufferGeometry {
  const ox = new Sculpt();
  // Trunk: rump, loin, barrel, and the hump above the shoulders. Half width and half height change along the back.
  const trunk = [
    [-1.68, 2.14, 0.02, 0.02], [-1.62, 2.14, 0.3, 0.34], [-1.36, 2.12, 0.54, 0.58], [-0.95, 2.04, 0.6, 0.68], [-0.4, 1.94, 0.62, 0.74],
    [0.2, 1.95, 0.66, 0.8], [0.62, 2.06, 0.64, 0.86], [1.0, 2.14, 0.54, 0.78], [1.32, 2.16, 0.36, 0.54], [1.46, 2.16, 0.02, 0.02],
  ] as const;
  ox.grid(trunk.length - 1, 18, (i, j, o) => {
    const [x, y, hw, hh] = trunk[i]!;
    const a = (j / 18) * TAU;
    // The belly is round and the back is narrow.
    const s = Math.sin(a);
    o.x = x;
    o.y = y + s * hh * (s > 0 ? 1 : 0.94);
    o.z = Math.cos(a) * hw * (s > 0 ? 1 - 0.28 * s * s : 1);
  }, { closed: true });
  // The neck rises out of the shoulders, deep and narrow, and ends inside the skull.
  ox.tube(spline([v3(0.72, 2.2, 0), v3(1.2, 2.42, 0), v3(1.62, 2.72, 0), v3(1.9, 2.84, 0)], 7), (t, a) => (0.64 - 0.3 * t) * (1 - 0.2 * Math.abs(Math.cos(a))), 12, { domeStart: true, domeEnd: true });
  // Dewlap, from the throat to the breast.
  ox.tube(spline([v3(1.0, 1.42, 0), v3(1.42, 1.7, 0), v3(1.78, 2.28, 0)], 6), (t, a) => 0.2 * Math.sin(Math.PI * (0.15 + 0.75 * t)) * (1 - 0.45 * Math.abs(Math.cos(a))), 8, { domeStart: true, domeEnd: true });
  // Skull: broad and flat between the horns, narrow below the eyes, and wide again at the muzzle.
  const [poll, down, across] = [v3(1.82, 2.98, 0), v3(0.72, -0.7, 0).normalize(), v3(0.7, 0.72, 0).normalize()];
  const skull = [[-0.08, 0.02, 0.02], [-0.05, 0.2, 0.17], [0.12, 0.28, 0.26], [0.32, 0.29, 0.28], [0.52, 0.22, 0.25], [0.74, 0.18, 0.21], [0.9, 0.21, 0.2], [1.02, 0.2, 0.17], [1.07, 0.12, 0.1], [1.08, 0.01, 0.01]] as const;
  ox.grid(skull.length - 1, 12, (i, j, o) => {
    const [along, hw, hh] = skull[i]!;
    const a = (j / 12) * TAU;
    const [c, q] = [Math.cos(a), Math.sin(a)];
    // Between a circle and a square, so that the forehead and the cheeks are planes.
    const square = Math.pow(Math.abs(c) ** 3 + Math.abs(q) ** 3, -1 / 3);
    o.x = poll.x + down.x * along + across.x * q * square * hh - 0.16 * across.x;
    o.y = poll.y + down.y * along + across.y * q * square * hh - 0.16 * across.y;
    o.z = c * square * hw;
  }, { closed: true });
  const onFace = (along: number, out: number): readonly [number, number] => [poll.x + down.x * along + across.x * out, poll.y + down.y * along + across.y * out];
  for (const s of signs) {
    // Masses of the haunch and the shoulder, from which the legs grow.
    ox.blob(place(-1.06, 1.9, s * 0.36, 0.5, 0.64, 0.31), 12);
    ox.blob(place(0.8, 1.86, s * 0.36, 0.4, 0.7, 0.32), 12);
    // Hind legs bend at the hock, front legs are straight. Each ends in a hoof.
    ox.tube(spline([v3(-1.1, 1.7, s * 0.43), v3(-1.0, 1.3, s * 0.45), v3(-1.32, 0.86, s * 0.43), v3(-1.2, 0.42, s * 0.42), v3(-1.16, 0.14, s * 0.42)], 10),
      (t) => 0.27 * Math.exp(-t * 3) + 0.105 + (t > 0.45 && t < 0.65 ? 0.025 : 0), 8, { domeStart: true });
    ox.tube(spline([v3(0.84, 1.6, s * 0.42), v3(0.92, 1.15, s * 0.42), v3(0.91, 0.7, s * 0.41), v3(0.95, 0.14, s * 0.41)], 9),
      (t) => 0.2 * Math.exp(-t * 3) + 0.11 + (t > 0.5 && t < 0.7 ? 0.03 : 0), 8, { domeStart: true });
    for (const x of [-1.14, 0.97]) ox.turned([[0.18, 0], [0.165, 0.1], [0.12, 0.22], [0.001, 0.24]], 8, place(x, 0, s * (x < 0 ? 0.42 : 0.41)));
    // Horns: out from the poll, then forward and up.
    ox.tube(spline([v3(1.72, 2.98, s * 0.14), v3(1.74, 3.06, s * 0.46), v3(1.88, 3.24, s * 0.7), v3(2.04, 3.56, s * 0.66)], 9), (t) => 0.115 * (1 - t) ** 0.8 + 0.012, 8, { domeEnd: true });
    const [ex, ey] = onFace(0.14, -0.14);
    ox.blob(place(ex, ey, s * 0.43, 0.07, 0.1, 0.2), 8); // ear
    const [vx, vy] = onFace(0.36, 0.0);
    ox.blob(place(vx, vy, s * 0.285, 0.065, 0.055, 0.045), 8); // eye
    const [bx, by] = onFace(0.28, 0.08);
    ox.blob(place(bx, by, s * 0.25, 0.12, 0.05, 0.07), 8); // brow
    const [nx, ny] = onFace(1.02, -0.04);
    ox.blob(place(nx, ny, s * 0.11, 0.05, 0.05, 0.045), 6); // nostril
  }
  ox.tube(spline([v3(-1.58, 2.36, 0), v3(-1.8, 2.1, 0.03), v3(-1.78, 1.5, 0.06), v3(-1.76, 1.0, 0.04)], 10), (t) => (t < 0.72 ? 0.055 : 0.055 + 0.1 * Math.sin(((t - 0.72) / 0.28) * Math.PI)), 6, { domeEnd: true });
  return ox.build();
}

/** The Yam Shel Shlomo on its twelve oxen, three towards each quarter of the sky. I Melachim 7:23–26. */
function yamShelShlomo(w: Workshop, cx: number, y0: number, cz: number): void {
  const { kit: k, m } = w;
  const oxen: THREE.Matrix4[] = [];
  for (let q = 0; q < 4; q++) {
    for (const i of [-1, 0, 1]) {
      const a = (q * Math.PI) / 2 + i * 0.43;
      oxen.push(mx([cx + Math.cos(a) * 3.75, y0, cz + Math.sin(a) * 3.75], [0, -((q * Math.PI) / 2 + i * 0.15), 0]));
    }
  }
  batch(w, m.bronze, oxGeometry(), oxen, 'yam-oxen');
  // A hand's breadth thick, 10 amos across and 5 high. The brim opens like the flower of a lily.
  const petals = 24;
  const bowl: Profile = [
    [0.001, 2.86], [1.6, 2.88], [2.8, 2.98], [3.75, 3.2], [4.42, 3.62], [4.82, 4.25], [4.98, 5.0], [5.0, 5.9], [5.0, 6.7], [5.04, 7.2], [5.14, 7.55], [5.32, 7.85], [5.56, 8.08], [5.78, 8.2],
    [5.8, 8.26], [5.7, 8.24], [5.46, 8.12], [5.2, 7.86], [5.0, 7.55], [4.88, 7.1], [4.84, 6.0], [4.82, 5.0], [4.6, 4.2], [3.6, 3.5], [0.001, 3.3],
  ];
  // Cast bands of Peka'im and lilies go round the belly, below the two modelled rows of knops.
  const tiles = 4;
  const size = (TAU * 5) / tiles;
  // Above them, the brim and the inside go to and fro over the plain bronze between two bands.
  const bands = bandsAlong(bowl, size, 6).map((v) => v - 0.15 / size).map((v) => (v < 0.17 ? v : 0.08 + 0.09 * Math.abs((((v - 0.17) / 0.09) % 2) - 1)));
  const sea = new Sculpt();
  sea.grid(bowl.length - 1, petals * 6, (i, j, o) => {
    const a = (j / (petals * 6)) * TAU;
    const [r, h] = bowl[i]!;
    const lip = THREE.MathUtils.smoothstep(h, 7.1, 8.2);
    const leaf = Math.pow(Math.abs(Math.cos((a * petals) / 2)), 0.7);
    const rr = r + lip * (leaf * 0.5 - 0.22);
    o.x = cx + Math.cos(a) * rr;
    o.y = y0 + h + lip * (leaf * 0.32 - 0.12);
    o.z = cz + Math.sin(a) * rr;
    o.u = (-j / (petals * 6)) * tiles;
    o.v = bands[i]!;
  }, { closed: true });
  k.add(m.bronzeRelief, sea.build(), false);
  // Sepals below the brim, one behind each joint of two petals.
  const sepal = new Sculpt();
  sepal.grid(10, 6, (i, j, o) => {
    const [v, u] = [i / 10, (j / 6) * 2 - 1];
    const half = 0.52 * Math.sin(Math.PI * Math.min(1, 0.22 + 0.78 * v)) * (1 - v * v * 0.35);
    o.x = 0.1 + 0.42 * v * v * v + 0.07 * (1 - Math.abs(u));
    o.y = v * 1.25;
    o.z = u * half;
  }, { outward: v3(1, 0, 0) });
  const around = (n: number, r: number, y: number, phase = 0): THREE.Matrix4[] => range(n).map((i) => {
    const a = ((i + phase) / n) * TAU;
    return mx([cx + Math.cos(a) * r, y0 + y, cz + Math.sin(a) * r], [0, -a, 0]);
  });
  batch(w, m.bronze, sepal.build(), around(petals, 4.97, 6.62, 0.5), 'yam-sepals');
  // Two rows of knops (Peka'im), ten in each amah of the circumference of 30. I Melachim 7:24.
  batch(w, m.bronze, new THREE.SphereGeometry(0.055, 5, 4).scale(1, 1.25, 1), [...around(300, 5.02, 6.18), ...around(300, 5.02, 5.96, 0.5)], 'yam-knops');
  for (const y of [5.82, 6.32]) k.add(m.bronze, new THREE.TorusGeometry(5.01, 0.045, 6, 96).rotateX(Math.PI / 2).translate(cx, y0 + y, cz), false);
  w.basin(cx, y0 + 7.35, cz, 4.88);
  // Four spouts, between the groups of oxen.
  for (let q = 0; q < 4; q++) {
    const spout = new Sculpt();
    spout.tube(spline([v3(3.5, 3.25, 0), v3(4.5, 2.95, 0), v3(5.4, 2.6, 0), v3(5.82, 2.2, 0), v3(5.9, 1.74, 0)], 20), (t) => 0.17 - 0.07 * t + (t > 0.94 ? 0.02 : 0), 12);
    spout.blob(place(5.3, 2.8, 0, 0.1, 0.16, 0.06), 10);
    k.add(m.bronze, spout.build().rotateY(Math.PI / 4 + (q * Math.PI) / 2).translate(cx, y0, cz), false);
  }
  const ring = [[4.6, 0.0], [4.6, 0.16], [4.45, 0.22]] as const;
  k.lathe(m.shish, cx, y0 - 0.16, cz, [...ring.map(([r, h]) => [r + 0.6, h] as const), [0.001, 0.22]], 64);
}

/** A lion, an ox and a Cheruv in low relief, side by side, for a panel 3 amos wide. They look along +Z. */
function mechonahRelief(): THREE.BufferGeometry {
  const s = new Sculpt();
  const at = (x: number, y: number, rx: number, ry: number, tilt = 0): THREE.Matrix4 =>
    new THREE.Matrix4().makeTranslation(x, y, 0).multiply(new THREE.Matrix4().makeRotationZ(tilt)).multiply(new THREE.Matrix4().makeScale(rx, ry, 0.075));
  const limb = (pts: readonly (readonly [number, number])[], r0: number, r1: number): void => {
    s.tube(spline(pts.map(([x, y]) => v3(x, y, 0.02)), 7), (t) => r0 + (r1 - r0) * t, 6, { domeEnd: true });
  };
  // Lion, walking to the left, with a mane and a raised tail.
  const lx = -0.98;
  s.blob(at(lx + 0.06, 0.04, 0.3, 0.13), 12);
  s.blob(at(lx - 0.22, 0.14, 0.17, 0.19), 12);
  s.blob(at(lx - 0.33, 0.2, 0.1, 0.1), 10);
  for (const [a, b] of [[-0.24, -0.3], [-0.12, -0.08], [0.2, 0.14], [0.3, 0.34]] as const) limb([[lx + a, 0], [lx + b, -0.2], [lx + b - 0.04, -0.4]], 0.07, 0.045);
  limb([[lx + 0.34, 0.08], [lx + 0.46, 0.2], [lx + 0.4, 0.38]], 0.035, 0.05);
  // Ox, walking to the right, with horns.
  const ox = 0.98;
  s.blob(at(ox - 0.05, 0.03, 0.34, 0.17), 12);
  s.blob(at(ox + 0.3, 0.16, 0.15, 0.1, -0.6), 10);
  for (const [a, b] of [[-0.3, -0.32], [-0.18, -0.14], [0.14, 0.1], [0.24, 0.28]] as const) limb([[ox + a, -0.04], [ox + b, -0.22], [ox + b, -0.4]], 0.075, 0.045);
  limb([[ox + 0.24, 0.26], [ox + 0.26, 0.4], [ox + 0.36, 0.44]], 0.035, 0.012);
  limb([[ox - 0.38, 0.1], [ox - 0.48, -0.06], [ox - 0.46, -0.24]], 0.025, 0.045);
  // Cheruv with two raised wings, each of four long feathers.
  s.blob(at(0, 0.27, 0.085, 0.1), 10);
  s.blob(at(0, 0.04, 0.12, 0.16), 10);
  s.blob(at(0, -0.2, 0.14, 0.24), 10);
  for (const d of signs) {
    for (let i = 0; i < 4; i++) {
      const [tx, ty] = [[0.2, 0.47], [0.3, 0.42], [0.38, 0.32], [0.43, 0.19]][i]!;
      limb([[d * 0.07, 0.14 - i * 0.05], [d * (0.14 + i * 0.05), 0.2 - i * 0.05], [d * tx!, ty!]], 0.05, 0.034);
    }
  }
  return s.build();
}

/** The ten wheeled Mechonos, 4 × 4 × 3 amos, each with its basin. I Melachim 7:27–39. */
function mechonos(w: Workshop, places: readonly { at: V3; yaw: number }[]): void {
  const { m } = w;
  const relief = mechonahRelief();
  const turned = (pts: Profile, seg: number): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg);
  repeated(w, 'mechonah', places.map(({ at, yaw }) => mx(at, [0, yaw, 0])), (add) => {
    const bronze = (g: THREE.BufferGeometry): void => add(m.bronze, g);
    const cast = (g: THREE.BufferGeometry): void => add(m.bronzeRelief, g);
    for (const sx of signs) {
      for (const sz of signs) {
        // Corner post with a moulded foot and a shoulder that carries the basin.
        bronze(block(0.34, 1.9, 0.34, sx * 1.83, 1.75, sz * 1.83));
        bronze(block(0.46, 0.14, 0.46, sx * 1.8, 0.86, sz * 1.8));
        const shoulder = new Sculpt();
        shoulder.tube(spline([v3(sx * 1.8, 2.6, sz * 1.8), v3(sx * 1.66, 2.96, sz * 1.66), v3(sx * 1.28, 3.16, sz * 1.28)], 10), (t) => 0.17 - 0.05 * t, 10, { domeEnd: true });
        bronze(shoulder.build());
      }
    }
    for (let f = 0; f < 4; f++) {
      const face = (g: THREE.BufferGeometry): void => bronze(g.rotateY((f * Math.PI) / 2));
      // Frame (Shelabim): one band of Peka'im and lilies on each rail.
      for (const y of [2.53, 0.95]) cast(onRelief(block(3.4, 0.28, 0.2, 0, y, 1.86), 2, [0, y, 0]).rotateY((f * Math.PI) / 2));
      for (const x of [-0.5, 0.5]) face(block(0.1, 1.4, 0.12, x, 1.75, 1.84));
      // Panel (Misgeros): the animals stand on its plain middle, between the edges of two bands.
      cast(onRelief(block(3.4, 1.42, 0.08, 0, 1.75, 1.74), 9, [0, 2.945, 0]).rotateY((f * Math.PI) / 2));
      face(relief.clone().translate(0, 1.82, 1.79));
      // Hanging wreaths (Loyos) below the animals.
      for (const x of [-0.98, 0, 0.98]) {
        const wreath = new Sculpt();
        wreath.tube(spline([v3(x - 0.4, 1.3, 1.82), v3(x - 0.2, 1.17, 1.84), v3(x, 1.12, 1.84), v3(x + 0.2, 1.17, 1.84), v3(x + 0.4, 1.3, 1.82)], 13), (t, a) => 0.045 * (1 + 0.35 * Math.sin(t * 40 + a * 2)), 6);
        face(wreath.build());
      }
    }
    bronze(block(4, 0.14, 4, 0, 2.72, 0));
    bronze(block(3.7, 0.1, 3.7, 0, 0.82, 0));
    // Wheels of 1½ amos "like the work of a chariot wheel": axles, hubs, spokes and rims, all cast.
    for (const sz of [-1.25, 1.25]) bronze(new THREE.CylinderGeometry(0.1, 0.1, 4.6, 10).rotateZ(Math.PI / 2).translate(0, 0.75, sz));
    for (const sx of signs) {
      for (const sz of [-1.25, 1.25]) {
        const wx = sx * 2.16;
        bronze(new THREE.TorusGeometry(0.67, 0.075, 8, 28).rotateY(Math.PI / 2).translate(wx, 0.75, sz));
        bronze(new THREE.TorusGeometry(0.53, 0.03, 6, 28).rotateY(Math.PI / 2).translate(wx, 0.75, sz));
        bronze(turned([[0.001, -0.17], [0.11, -0.16], [0.2, -0.08], [0.2, 0.08], [0.13, 0.15], [0.001, 0.2]], 14).rotateZ((-sx * Math.PI) / 2).translate(wx, 0.75, sz));
        for (let i = 0; i < 8; i++) bronze(new THREE.CylinderGeometry(0.035, 0.055, 0.5, 6).translate(0, 0.42, 0).rotateX((i / 8) * TAU).translate(wx, 0.75, sz));
      }
    }
    // The basin (Kiyor), 4 amos across, on a round collar (Koseres), with one long spout.
    bronze(turned([[1.3, 2.78], [1.2, 2.9], [0.92, 3.0], [0.86, 3.1], [1.0, 3.18]], 40));
    cast(reliefLathe([
      [0.001, 3.06], [0.9, 3.1], [1.45, 3.28], [1.78, 3.56], [1.88, 3.82], [1.99, 3.92], [2.0, 4.0], [1.93, 4.0], [1.8, 3.9], [1.74, 3.7], [1.4, 3.42], [0.001, 3.26],
    ], 48, 4, 3));
    bronze(new THREE.TorusGeometry(1.84, 0.045, 6, 48).rotateX(Math.PI / 2).translate(0, 3.74, 0));
    const spout = new Sculpt();
    spout.tube(spline([v3(0, 3.4, 1.6), v3(0, 3.36, 2.0), v3(0, 3.0, 2.34), v3(0, 2.2, 2.42), v3(0, 1.72, 2.44)], 18), (t) => 0.1 - 0.035 * t, 10);
    spout.blob(place(0, 3.5, 1.98, 0.05, 0.1, 0.07), 8);
    bronze(spout.build());
  });
  const pool = new THREE.CircleGeometry(1.78, 36).rotateX(-Math.PI / 2);
  batch(w, w.water, pool, places.map(({ at }) => mx([at[0], at[1] + 3.84, at[2]])), 'mechonah-water');
}

/**
 * Yachin and Boaz, all of bronze: a shaft 18 amos high and 12 round, and a capital of 5 amos with its bowl, its net,
 * two rows of a hundred pomegranates, and the work of lilies. I Melachim 7:15–22, 7:41–42.
 */
function yachinBoaz(w: Workshop, places: readonly V3[]): void {
  const { m } = w;
  const at = places.map((p) => mx(p));
  const R = 6 / Math.PI;
  const H = 18;
  const bowl: Profile = [
    [1.72, H - 0.02], [1.8, H + 0.25], [2.12, H + 0.7], [2.34, H + 1.25], [2.36, H + 1.65], [2.2, H + 2.1], [1.92, H + 2.45], [1.62, H + 2.7], [1.5, H + 3.1], [1.6, H + 4], [1.78, H + 4.7], [0.001, H + 4.72],
  ];
  repeated(w, 'yachin-boaz', at, (add) => {
    const turned = (pts: Profile, seg = 40): void => add(m.bronze, new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg));
    add(m.bronze, block(4.3, 0.5, 4.3, 0, 0.25));
    add(m.bronze, block(4.05, 0.5, 4.05, 0, 0.75));
    turned([[2.02, 1], [2.14, 1.1], [2.16, 1.25], [2.08, 1.4], [1.95, 1.46], [1.95, 1.56], [2.03, 1.64], [2.03, 1.78], [1.93, 1.88], [R, 1.96]]);
    // One picture goes round the shaft, so its bands are 1.7 amos high and 3 amos apart.
    add(m.bronzeRelief, reliefLathe([[R, 1.94], [R * 1.012, 6], [R, 11], [R * 0.95, 15], [R * 0.9, H - 0.68]], 40, 1, 0));
    turned([[R * 0.9, H - 0.7], [1.9, H - 0.6], [1.98, H - 0.46], [1.9, H - 0.32], [1.78, H - 0.28], [1.78, H - 0.18], [1.88, H - 0.1], [1.72, H]]);
    add(m.bronzeRelief, reliefLathe(bowl, 40, 2, 4));
    // Net (Sevachah): chains crossed over the bowl, between two cords.
    const net = new Sculpt();
    const radius = (h: number): number => {
      const i = Math.max(1, bowl.findIndex(([, y]) => y >= h));
      const [[r0, y0], [r1, y1]] = [bowl[i - 1]!, bowl[i]!];
      return r0 + ((r1 - r0) * (h - y0)) / (y1 - y0);
    };
    const [lo, hi] = [H + 0.42, H + 2.4];
    for (const turn of signs) for (let i = 0; i < 18; i++) {
      net.tube(range(7).map((q) => {
        const h = lo + ((hi - lo) * q) / 6;
        const a = (i / 18 + (turn * q) / 54) * TAU;
        return v3(Math.cos(a) * (radius(h) + 0.04), h, Math.sin(a) * (radius(h) + 0.04));
      }), () => 0.045, 4);
    }
    add(m.bronze, net.build());
    for (const h of [lo, hi]) add(m.bronze, new THREE.TorusGeometry(radius(h) + 0.04, 0.07, 6, 40).rotateX(Math.PI / 2).translate(0, h, 0));
    // Seven festoons of chain to each capital. I Melachim 7:17.
    const chains = new Sculpt();
    for (let i = 0; i < 7; i++) {
      chains.tube(range(9).map((q) => {
        const a = ((i + q / 8) / 7) * TAU;
        return v3(Math.cos(a) * 2.02, H - 0.42 - 0.75 * Math.sin((q / 8) * Math.PI), Math.sin(a) * 2.02);
      }), () => 0.05, 5);
    }
    add(m.bronze, chains.build());
    // Lilies (Maaseh Shoshan): two rings of petals that open outwards.
    const lily = new Sculpt();
    for (const [base, high, out, phase] of [[2.62, 2.0, 0.85, 0], [2.75, 2.25, 0.5, 0.5]] as const) for (let n = 0; n < 10; n++) {
      const a = ((n + phase) / 10) * TAU;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      for (const side of [0, 0.05]) lily.grid(7, 4, (i, j, o) => {
        const [t, u] = [i / 7, (j / 4) * 2 - 1];
        const half = 0.52 * Math.sin(Math.PI * (0.2 + 0.79 * t)) ** 0.7;
        const reach = 1.56 + out * t ** 2.4 + 0.1 * (1 - u * u) - side;
        o.x = c * reach - d * u * half;
        o.y = H + base + high * Math.sin(t * Math.PI * 0.52);
        o.z = d * reach + c * u * half;
      }, { outward: v3(side ? -c : c, 0, side ? -d : d) });
    }
    add(m.bronze, lily.build());
  });
  // "Two hundred pomegranates in rows round about" each capital. They hang from the two cords of the net.
  const fruit = new THREE.LatheGeometry([[0.001, -0.2], [0.07, -0.165], [0.072, -0.1], [0.018, -0.04], [0.018, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)), 5);
  const hung = places.flatMap(([x, y, z]) => [[H + 0.42, 1.98], [H + 2.4, 2.1]].flatMap(([h, out], row) => range(100).map((i) => {
    const a = ((i + row / 2) / 100) * TAU;
    return mx([x + Math.cos(a) * out!, y + h!, z + Math.sin(a) * out!]);
  })));
  // The bowl throws the shadow. That of the fruit would not be seen.
  batch(w, m.bronze, fruit, hung, 'yachin-boaz-pomegranates')!.castShadow = false;
}

function buildRishon(store: Store): BuiltEra {
  const w = new Workshop(store, 'Bayis Rishon');
  const { kit: k, m } = w;
  const { room } = store;
  const L = ERA_LAYOUT.bayis_rishon;
  const ic = L.innerCourt;
  const oc = L.outerCourt;
  const { x0: hx0, x1: hx1, height: H } = L.house;
  const court = 0.06;
  const floor = 0.08;

  // --- Courts: pavement and walls of three rows of hewn stone and a row of cedar beams ------
  w.about('azarah', () => {
    k.slab(m.pave, oc.x0 - 4, oc.x1 + 4, 0, 0.03, oc.z0 - 4, oc.z1 + 4);
    k.slab(m.pave, ic.x0 - 3, ic.x1 + 3, 0.03, court, ic.z0 - 3, ic.z1 + 3);
    beamedWall(w, ic.x0, ic.x1, ic.z0, ic.z1, 3, 2, { e: [{ a: -5, b: 5, y0: 0, y1: 99 }] });
  });
  w.about('outer_wall', () => beamedWall(w, oc.x0, oc.x1, oc.z0, oc.z1, 4, 2.5, { e: [{ a: -8, b: 8, y0: 0, y1: 99 }] }));
  for (const s of signs) w.person(`usher-${s}`, [30, 0.03, s * 4], EAST);

  // --- The House: 60 × 20 × 30, windows, and gold within -------------------------------------
  const windows: Hole[] = range(5).map((i) => ({ a: -111.5 + 8 * i, b: -108.5 + 8 * i, y0: 20, y1: 26 }));
  w.about('rishon_sanctuary_yatzia', () => {
    k.wall(m.limestone, 'x', hx0, hx1, 10, 16, 0, H, windows);
    k.wall(m.limestone, 'x', hx0, hx1, -16, -10, 0, H, windows);
    k.wall(m.limestone, 'z', -10, 10, hx0, -134, 0, H);
    k.wall(m.limestone, 'z', -10, 10, -74, hx1, 0, H, [{ a: -5, b: 5, y0: 0, y1: 20 }]);
    for (const s of signs) {
      const f = s * 16;
      // Frames of the windows, narrow outside and wide inside, with a lattice.
      for (const h of windows) {
        const out = (a: number, b: number, y0: number, y1: number, d: number): void => k.slab(m.cedar, a, b, y0, y1, Math.min(f, f + s * d), Math.max(f, f + s * d));
        out(h.a - 0.4, h.a + 0.3, h.y0 - 0.4, h.y1 + 0.4, 0.3);
        out(h.b - 0.3, h.b + 0.4, h.y0 - 0.4, h.y1 + 0.4, 0.3);
        out(h.a - 0.6, h.b + 0.6, h.y1, h.y1 + 0.5, 0.45);
        out(h.a - 0.6, h.b + 0.6, h.y0 - 0.5, h.y0, 0.45);
        for (let i = 1; i < 4; i++) k.slab(m.cedar, h.a + i * 0.75 - 0.06, h.a + i * 0.75 + 0.06, h.y0, h.y1, s * 13 - 0.06, s * 13 + 0.06);
        for (let i = 1; i < 6; i++) k.slab(m.cedar, h.a, h.b, h.y0 + i - 0.05, h.y0 + i + 0.05, s * 13 - 0.05, s * 13 + 0.05);
      }
      k.slab(m.limestone, hx0 - 0.2, -57.8, H - 1.2, H - 0.5, Math.min(f, f + s * 0.45), Math.max(f, f + s * 0.45));
    }
    // --- Yatzi'a: three storeys, 5, 6 and 7 amos wide, each 5 amos high. I Melachim 6:5–10.
    const ends: THREE.Matrix4[] = [];
    const slits: THREE.Matrix4[] = [];
    for (let i = 0; i < 3; i++) {
      const y0 = i * 5;
      const y1 = y0 + 5;
      const out = 16 + 5 + i;
      const west = hx0 - (5 + i);
      for (const s of signs) {
        const [za, zb] = s < 0 ? [-out, -16] : [16, out];
        k.slab(m.limestone, west, hx1, y0, y1 - 0.7, za, zb);
        k.slab(m.cedar, west - 0.2, hx1, y1 - 0.3, y1, s < 0 ? za - 0.2 : za, s < 0 ? zb : zb + 0.2);
        k.slab(m.limestone, west + 0.15, hx1 - 0.15, y1 - 0.7, y1 - 0.3, za + (s < 0 ? 0.15 : 0), zb - (s < 0 ? 0 : 0.15));
        // The ends of the cedar beams, which rest on the ledges and are not let into the wall.
        for (let x = west + 1; x < hx1 - 0.6; x += 2) ends.push(mx([x, y1 - 0.5, s * (out + 0.02)]));
        for (let x = west + 4; x < hx1 - 4; x += 8) if (!(s > 0 && i === 0 && Math.abs(x + 89) < 4)) slits.push(mx([x, y0 + 2.5, s * out]));
      }
      k.slab(m.limestone, west, hx0, y0, y1 - 0.7, -16, 16);
      k.slab(m.limestone, west + 0.15, hx0, y1 - 0.7, y1 - 0.3, -16, 16);
      k.slab(m.cedar, west - 0.2, hx0, y1 - 0.3, y1, -16, 16);
      for (let z = -15; z <= 15; z += 2) ends.push(mx([west - 0.02, y1 - 0.5, z], [0, Math.PI / 2, 0]));
      for (const z of [-10, 0, 10]) slits.push(mx([west, y0 + 2.5, z], [0, Math.PI / 2, 0]));
    }
    batch(w, m.cedar, block(0.5, 0.36, 0.5), ends, 'yatzia-beam-ends');
    repeated(w, 'yatzia-window', slits, (add) => {
      add(m.dark, block(0.5, 1.7, 0.06));
      for (const d of signs) add(m.limestone, block(0.2, 2.1, 0.24, d * 0.35));
      for (const d of signs) add(m.limestone, block(0.9, 0.2, 0.3, 0, d * 0.95));
    });
    // The entrance to the side chambers, in the south wall. I Melachim 6:8.
    k.slab(m.cedar, -90.4, -87.6, 0.1, 3.9, 21, 21.12);
    for (const d of signs) k.slab(m.limestone, -89 + d * 1.75 - 0.35, -89 + d * 1.75 + 0.35, 0, 4.1, 21, 21.35);
    k.slab(m.limestone, -91.3, -86.7, 4.0, 4.3, 21, 21.4);
    // --- Ulam, 20 wide and 10 deep.
    k.wall(m.limestone, 'x', -68, -58, 10, 16, 0, H);
    k.wall(m.limestone, 'x', -68, -58, -16, -10, 0, H);
    k.slab(m.limestone, -68, -57, court, 0.12, -10, 10);
  });
  w.about('lebanon_cedar', () => {
    k.slab(m.cedar, hx0 - 0.3, -57.7, H, H + 1, -16.3, 16.3);
    k.ring(m.cedar, hx0 + 0.2, -58.2, -15.8, 15.8, 0.7, H + 1, H + 2.2);
  });
  w.about('heichal', () => {
    w.goldFloor(-113.5, -74, 0, floor, 10);
    for (const s of signs) k.wall(room.relief, 'x', -113.5, -74, s < 0 ? -10 : 9.82, s < 0 ? -9.82 : 10, floor, H, windows);
    k.wall(room.relief, 'z', -10, 10, -74, -73.82, floor, H, [{ a: -5, b: 5, y0: 0, y1: 20 }]);
    k.slab(room.relief, -113.5, -74, H - 0.2, H, -10, 10);
    k.slab(room.relief, -114.5, -113.5, 20, H, -10, 10);
    // Golden mouldings along the walls, and a ceiling of cedar beams.
    for (const s of signs) for (const [lo, hi] of [[floor, 1.2], [11.7, 12.3], [H - 1.4, H - 0.2]] as const) k.slab(room.gold, -113.5, -74, lo, hi, s < 0 ? -9.82 : 9.6, s < 0 ? -9.6 : 9.82);
    for (let x = -111; x < -75; x += 4) k.slab(room.cedar, x - 0.4, x + 0.4, H - 1, H - 0.2, -9.6, 9.6);
  });
  w.about('kodesh_hakodashim', () => {
    w.goldFloor(-134, -113.5, 0, floor, 10);
    for (const s of signs) k.slab(room.relief, -134, -114.5, floor, 20, s < 0 ? -10 : 9.82, s < 0 ? -9.82 : 10);
    k.slab(room.relief, -134, -133.82, floor, 20, -10, 10);
    k.slab(room.relief, -134, -114.5, 20, 20.4, -10, 10);
    k.wall(room.relief, 'z', -10, 10, -114.5, -113.5, 0, 20, [{ a: -3, b: 3, y0: 0, y1: 10 }]);
  });
  // The doors of the Heichal are 20 high, as in the Third model. The wall there is at x = -66.
  w.exhibit(store.parts('Ulam: heichal_doors'), [-66, 9, 0], { at: [hx1, 0, 0] });
  w.about('paroches', () => {
    drape(w, m.tapestry, -113.1, 0.15, 10.2, 4.6, 2.1, { depth: 0.36 });
    k.rod(m.gold, [-113.1, 10.35, -5], [-113.1, 10.35, 5], 0.09, 10);
    // "He drew chains of gold across before the Devir." I Melachim 6:21.
    for (const [y, sag] of [[11.2, 0.7], [11.9, 1.0]] as const) {
      const links = range(57).map((i) => {
        const u = (i / 56) * 2 - 1;
        return mx([-113.2, y - sag * (1 - u * u), u * 7.6], [i % 2 ? Math.PI / 2 : 0, Math.PI / 2, u * sag * 0.26]);
      });
      batch(w, m.gold, new THREE.TorusGeometry(0.13, 0.035, 5, 12).scale(1.35, 1, 1), links, 'devir-chains');
    }
  });

  // --- Yachin and Boaz, with their lattice, lilies and pomegranates. I Melachim 7:15–22 ------
  w.about('yachin_boaz', () => yachinBoaz(w, signs.map((s): V3 => [L.pillarX, court, s * 7.6])));
  for (const s of signs) w.person(`blessing-${s}`, [-60.4, 0.12, s * 3.4], EAST);

  // --- Devir: the Aron on the Even HaShtiyah, under the Cheruvim of Shlomo --------------------
  w.exhibit(store.parts('Kodesh HaKodashim: even_hashtiyah'), [-124, 9, 0], { at: [-124, floor, 0] });
  aron(w, [-124, floor + 0.125, 0]);
  w.exhibit(store.parts('Luchos and Sefer Torah', 'Tzintzenes HaMan', 'Mateh Aharon'), [-124, 9, 0], { at: [-124, floor, 0] });
  w.exhibit(store.parts('Olivewood cheruv'), [-126, 9, 0], { at: [-126, floor, 0] });

  // --- Heichal: ten Menoros and that of Moshe between them, and so the tables ---------------
  // All lamps stand in the south and all tables in the north, with those of Moshe in the middle
  // and five on each side of them. Menachos 98b–99a.
  const placeOf = (i: number): number => -95 + 2.8 * (i - 5);
  const others = range(11).filter((i) => i !== 5);
  w.menorahs([{ at: [placeOf(5), floor, 7.6] }], 'menorah', [0]);
  w.menorahs(others.map((i) => ({ at: [placeOf(i), floor, 7.6] })), 'rishon_ten_menoros_shulchanos', [1, 8]);
  shulchan(w, [placeOf(5), floor, -7.6]);
  w.row(store.parts(...SHULCHAN_PARTS), SHULCHAN.position, others.map((i) => ({ at: [placeOf(i), floor, -7.6] })), 0.009, 'rishon_ten_menoros_shulchanos');
  incenseAltar(w, [-110.5, floor, 0], 6);
  w.fill('Heichal east', [-83, 18], 46, 15);
  w.fill('Heichal west', [-103, 18], 46, 15);
  w.fill('Devir', [-121, 13.5], 34, 11);
  w.kohenGadolAt('bayis_rishon');
  w.person('lights', [placeOf(5) + 1, floor, 7.6], WEST);
  w.person('lights', [placeOf(9) + 1, floor, 7.6], WEST);
  w.person('bread', [placeOf(5), floor, -5.9], NORTH);
  w.person('bread', [placeOf(2), floor, -5.9], NORTH);

  // --- Altar of bronze, 20 × 20 × 10, with a long ramp. II Divrei HaYamim 4:1 -----------------
  const [ax] = L.altar;
  w.about('rishon_bronze_altar', () => {
    k.slab(m.bronze, ax - 10, ax + 10, 0, 10, -10, 10);
    // Plinth, the ledge for the Kohanim, and the rim.
    for (const [t, y0, y1] of [[0.5, 0, 0.5], [0.3, 0.5, 0.75], [0.12, 4.2, 4.45], [0.34, 4.6, 4.85], [0.16, 4.85, 5], [0.12, 9.3, 9.5], [0.3, 9.85, 10.1]] as const) {
      k.ring(m.bronze, ax - 10, ax + 10, -10, 10, t, y0, y1);
    }
    // Reconstruction: the bronze cases an altar of stone, and the fires burn on the stone. Beis HaBechirah 1:13.
    k.slab(m.whitewash, ax - 9.75, ax + 9.75, 10, 10.1, -9.75, 9.75);
    k.ring(m.bronze, ax - 10, ax + 10, -10, 10, 0.02, 9.95, 10.11);
    // Plates of bronze with raised frames, and the rivets that hold them.
    const studs: THREE.Matrix4[] = [];
    for (let f = 0; f < 4; f++) {
      const turn = new THREE.Matrix4().makeRotationY((f * Math.PI) / 2).setPosition(ax, 0, 0);
      for (let i = -2; i <= 2; i++) {
        if (f === 0 && Math.abs(i) <= 1) continue; // behind the ramp
        for (const [y0, y1] of [[1.05, 3.95], [5.3, 9.05]] as const) {
          const strip = (a: number, b: number, c: number, d: number): void => k.add(m.bronze, block(b - a, d - c, 0.12, mid(a, b), mid(c, d), 10.05).applyMatrix4(turn), false);
          const x = i * 3.9;
          strip(x - 1.75, x + 1.75, y0, y0 + 0.2);
          strip(x - 1.75, x + 1.75, y1 - 0.2, y1);
          strip(x - 1.75, x - 1.55, y0, y1);
          strip(x + 1.55, x + 1.75, y0, y1);
          for (const px of signs) for (const py of [y0 + 0.1, mid(y0, y1), y1 - 0.1]) studs.push(turn.clone().multiply(mx([x + px * 1.65, py, 10.12])));
        }
      }
    }
    batch(w, m.bronze, new THREE.SphereGeometry(0.075, 8, 6), studs, 'altar-rivets');
    horns(w, m.bronze, ax - 9.2, ax + 9.2, 10, -9.2, 9.2, 1.7, 0.6);
    k.prismZY(m.limestone, ax - 4, ax + 4, [[10, 0], [10, 10], [40, 0]]);
    for (const s of signs) k.prismZY(m.limestone, ax + s * 4.25 - 0.25, ax + s * 4.25 + 0.25, [[10, 0], [10, 10.35], [10.6, 10.35], [41.6, 0]]);
    w.fire([ax, 10.1, 2.2], 5, { smokeHeight: 55, seed: 31, range: 40 });
    ashMound(w, [ax, 10.1, -6.6], 0.62);
  });
  w.person('wood', [ax + 6.4, 10.1, 2.2], WEST);
  w.person('embers', [ax - 6.6, 10.1, 2.6], EAST);
  w.person('watch-fire', [ax + 4.4, 10.1, -6.6], WEST);
  for (const [i, z] of [16, 24, 33].entries()) w.person(`ramp-${i}`, [ax + (i % 2 ? 1.7 : -1.7), (10 * (40 - z)) / 30, z], NORTH);
  for (const s of signs) w.person(`service-${s}`, [ax + s * 5, court, -15.5 - s * 1.5], SOUTH);
  for (const s of signs) w.person(`silver-${s}`, [13, court, s * 7], WEST);

  // --- Yam Shel Shlomo and the ten Mechonos --------------------------------------------------
  const [sx, , sz] = L.sea;
  w.about('rishon_yam_shel_shlomo', () => yamShelShlomo(w, sx, court, sz));
  const reach = 6.78 * Math.SQRT1_2;
  w.person('wash-east', [sx + reach, court, sz + reach], Math.atan2(-1, -1));
  w.person('wash-south', [sx + reach, court, sz - reach], Math.atan2(-1, 1));
  w.person('wash-south', [sx - reach, court, sz + reach], Math.atan2(1, -1));
  w.about('rishon_ten_mechonot', () => mechonos(w, signs.flatMap((s) => [-100, -85, -70, -55, -40].map((x) => ({ at: [x, court, s * 28] as V3, yaw: s > 0 ? SOUTH : NORTH })))));
  for (const s of signs) w.person(s > 0 ? 'wash-south' : 'wash-east', [-40, court, s * (28 + 3.3)], s > 0 ? NORTH : SOUTH);
  w.person('wash-east', [-70, court, 28 + 3.3], NORTH);

  // --- Platform of the Levi'im, west of the gate of the court -------------------------------
  w.about('duchan', () => {
    for (const s of signs) {
      const [za, zb] = s < 0 ? [-20.5, -7.5] : [7.5, 20.5];
      [0.5, 1, 1.5].forEach((top, i) => k.slab(m.shish, 16.9 + i * 0.6, 21.8, i ? top - 0.5 : court, top, za, zb));
      k.slab(m.pave, 18.2, 21.7, 1.5, 1.53, za + 0.1, zb - 0.1);
    }
  });
  for (const s of signs) for (let i = 0; i < 4; i++) w.person(`music-${s}-${i}`, [19.9, 1.53, s * (9.2 + i * 3.1)], WEST);

  return w.finish();
}

// ---------------------------------------------------------------------------
// ERA 4: BAYIS SHENI OF THOSE WHO RETURNED FROM BAVEL, BEFORE HEROD
// ---------------------------------------------------------------------------

/** "Three courses of great stones and one course of new timber." Ezra 6:4. The House is 60 amos high and 60 wide. */
function buildEzra(store: Store): BuiltEra {
  const w = new Workshop(store, 'Bayis Sheni before Herod');
  const { kit: k, m } = w;
  const { room } = store;
  const L = ERA_LAYOUT.bayis_sheni_ezra;
  const { levels: lv, azarah: az, nashim: nz, house: H } = L;
  const HALF = az.halfWidth;
  const T = 3;
  const court = lv.kohanim + 0.04;
  const [wx0, wx1, wz] = [az.x0 - T, nz.x1 + T, HALF + T];
  const nashimTop = lv.nashim + 14;
  const azarahTop = lv.kohanim + 14;
  const gateH = 12;

  // --- The mount: earth, with stone paving only round the walls. No stoas and no marble yet ----
  w.about('herod_vs_ezra_renovation', () => {
    const [ax0, ax1, zz] = [wx0 - 12, wx1 + 26, wz + 12];
    for (const [x0, x1, z0, z1] of [[-250, ax0, -250, 250], [ax1, 250, -250, 250], [ax0, ax1, -250, -zz], [ax0, ax1, zz, 250]] as const) k.slab(m.earth, x0, x1, 0, 0.04, z0, z1, false);
    k.slab(m.flagstone, ax0, ax1, 0, 0.04, -zz, zz);
  });

  // --- Ezras Nashim, with plain walls and shelters of cedar ------------------------------------
  const opening = (c: number, floor: number): Hole => ({ a: c - 5, b: c + 5, y0: floor, y1: floor + gateH });
  /** The stone frame of a gate in a wall across X, on the side that looks to `s`. */
  const frame = (x: number, s: 1 | -1, floor: number, half = 5, h = gateH): void => {
    const box = (d: number, lo: number, hi: number, z0: number, z1: number): void => k.slab(m.ashlar, Math.min(x, x + s * d), Math.max(x, x + s * d), floor + lo, floor + hi, z0, z1);
    for (const e of signs) {
      box(0.35, 0, h, Math.min(e * half, e * (half + 1.3)), Math.max(e * half, e * (half + 1.3)));
      box(0.5, 0, 1, Math.min(e * half, e * (half + 1.5)), Math.max(e * half, e * (half + 1.5)));
    }
    box(0.45, h, h + 1.2, -half - 1.6, half + 1.6);
    box(0.7, h + 1.2, h + 1.6, -half - 1.9, half + 1.9);
  };
  w.about('herod_vs_ezra_renovation', () => {
    k.slab(m.judean, nz.x0, wx1, 0, lv.nashim, -wz, wz);
    k.slab(m.flagstone, nz.x0, nz.x1, lv.nashim, lv.nashim + 0.04, -HALF, HALF);
    k.slab(m.flagstone, nz.x1, wx1, lv.nashim, lv.nashim + 0.04, -5, 5);
    for (const s of signs) k.wall(m.judean, 'x', nz.x0, wx1, s < 0 ? -wz : HALF, s < 0 ? -HALF : wz, 0, nashimTop);
    k.wall(m.judean, 'z', -HALF, HALF, nz.x1, wx1, lv.nashim, nashimTop, [opening(0, lv.nashim)]);
    for (const s of signs) k.slab(m.ashlar, nz.x0, wx1 + 0.3, nashimTop, nashimTop + 0.6, s < 0 ? -wz - 0.3 : HALF - 0.3, s < 0 ? -HALF + 0.3 : wz + 0.3);
    k.slab(m.ashlar, nz.x1 - 0.3, wx1 + 0.3, nashimTop, nashimTop + 0.6, -HALF + 0.3, HALF - 0.3);
    frame(wx1, 1, lv.nashim);
    frame(nz.x1, -1, lv.nashim);
    openLeaves(w, m.cedar, wx1 - 0.4, lv.nashim + 0.04, 5, gateH - 0.1);
    // Twelve steps up from the mount to the gate.
    for (let i = 0; i < 12; i++) k.slab(m.ashlar, wx1, wx1 + 6 - 0.5 * i, 0.5 * i, 0.5 * (i + 1), -12, 12);
    // Along the north and the south: posts of cedar, beams, and a roof of boards with a slight fall.
    const posts: THREE.Matrix4[] = [];
    const rafters: THREE.Matrix4[] = [];
    const [px0, px1, deep, high] = [nz.x0 + 14, nz.x1 - 6, 8, 8.6];
    for (const s of signs) {
      for (const x of range(15).map((i) => px0 + ((px1 - px0) * i) / 14)) posts.push(mx([x, lv.nashim, s * (HALF - deep)]));
      for (let x = px0; x <= px1; x += 2.3) rafters.push(mx([x, lv.nashim + high + 0.95, s * (HALF - deep / 2)], [s * 0.07, 0, 0]));
      const z = s * (HALF - deep);
      k.slab(m.cedar, px0 - 0.6, px1 + 0.6, lv.nashim + high - 0.1, lv.nashim + high + 0.5, z - 0.35, z + 0.35);
      k.add(m.cedar, new THREE.BoxGeometry(px1 - px0 + 1.6, 0.2, deep + 1.1).rotateX(s * 0.07).translate(mid(px0, px1), lv.nashim + high + 1.2, s * (HALF - deep / 2)));
      // A long bench against the wall.
      k.slab(m.ashlar, px0, px1, lv.nashim, lv.nashim + 0.95, s < 0 ? -HALF : HALF - 1.1, s < 0 ? -HALF + 1.1 : HALF);
    }
    repeated(w, 'nashim-posts', posts, (add) => {
      add(m.ashlar, block(1.3, 0.5, 1.3, 0, 0.25, 0));
      add(m.cedar, new THREE.CylinderGeometry(0.4, 0.46, high - 1.1, 12).translate(0, mid(0.5, high - 0.6), 0));
      add(m.cedar, block(2, 0.5, 0.75, 0, high - 0.35, 0));
    });
    batch(w, m.cedar, applyBoxUV(block(0.3, 0.36, deep + 0.6), [1.2, 1.2]), rafters, 'nashim-rafters');
  });
  for (const s of signs) w.person(`usher-${s}`, [nz.x1 - 3.4, lv.nashim + 0.04, s * 7.4], WEST);

  // --- Fifteen straight steps to the eastern gate of the Azarah --------------------------------
  w.about('herod_vs_ezra_renovation', () => {
    for (let i = 0; i < 15; i++) k.slab(m.ashlar, nz.x0, nz.x0 + 7.5 - 0.5 * i, lv.nashim + 0.5 * i, lv.nashim + 0.5 * (i + 1), -9 + 0.12 * i, 9 - 0.12 * i);
    k.wall(m.judean, 'z', -wz, wz, az.x1, nz.x0, 0, lv.yisrael + 16, [opening(0, lv.yisrael)]);
    k.slab(m.ashlar, az.x1 - 0.3, nz.x0 + 0.3, lv.yisrael + 16, lv.yisrael + 16.6, -wz - 0.3, wz + 0.3);
    k.slab(m.flagstone, az.x1, nz.x0, lv.yisrael, lv.yisrael + 0.04, -5, 5);
    frame(nz.x0, 1, lv.yisrael);
    frame(az.x1, -1, lv.yisrael);
    openLeaves(w, m.cedar, nz.x0 - 0.4, lv.yisrael + 0.04, 5, gateH - 0.1);
    // Two gates in the north and two in the south, shut, with leaves of cedar.
    for (const s of signs) for (const x of [-64, -14]) {
      const zf = s * HALF;
      const out = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, d: number): void =>
        k.slab(mat, a, b, court + lo, court + hi, Math.min(zf, zf - s * d), Math.max(zf, zf - s * d));
      for (const d of signs) {
        const [a, b] = d < 0 ? [x - 3.5, x - 0.05] : [x + 0.05, x + 3.5];
        out(m.cedar, a, b, 0, 9.5, 0.22);
        for (const y of [0.4, 4.6, 8.4]) out(m.cedar, a + 0.2, b - 0.2, y, y + 0.6, 0.38);
        for (const y of [2.5, 6.8]) out(m.bronze, a, b - 0.4, y, y + 0.22, 0.3);
        out(m.ashlar, d < 0 ? x - 4.8 : x + 3.5, d < 0 ? x - 3.5 : x + 4.8, 0, 9.5, 0.45);
      }
      out(m.ashlar, x - 5.1, x + 5.1, 9.5, 10.7, 0.55);
    }
  });

  // --- The Azarah ------------------------------------------------------------------------------
  w.about('herod_vs_ezra_renovation', () => {
    k.slab(m.judean, wx0, 10, 0, lv.kohanim, -wz, wz);
    k.slab(m.flagstone, az.x0, 10, lv.kohanim, court, -HALF, HALF);
    k.slab(m.judean, 14, az.x1, 0, lv.yisrael, -wz, wz);
    k.slab(m.flagstone, 14, az.x1, lv.yisrael, lv.yisrael + 0.04, -HALF, HALF);
    k.slab(m.judean, 10, 14, 0, lv.yisrael, -wz, wz);
    k.wall(m.judean, 'z', -HALF, HALF, wx0, az.x0, lv.kohanim, azarahTop);
    k.slab(m.ashlar, wx0 - 0.3, az.x0 + 0.3, azarahTop, azarahTop + 0.6, -HALF + 0.3, HALF - 0.3);
    for (const s of signs) {
      k.wall(m.judean, 'x', wx0, az.x1, s < 0 ? -wz : HALF, s < 0 ? -HALF : wz, lv.yisrael, azarahTop);
      k.slab(m.ashlar, wx0 - 0.3, az.x1 - 0.3, azarahTop, azarahTop + 0.6, s < 0 ? -wz - 0.3 : HALF - 0.3, s < 0 ? -HALF + 0.3 : wz + 0.3);
    }
    // Plain rooms for the wood, the salt and the vessels.
    for (const x of [-158, -134]) {
      chamber(w, x, x + 20, -HALF, -HALF + 12, lv.kohanim, 10.6, 's', 'roof', m.judean);
      chamber(w, x, x + 20, HALF - 12, HALF, lv.kohanim, 10.6, 'n', 'roof', m.judean);
    }
  });
  w.about('leviim_choir', () => {
    [14.5, 15, 15.5, 16].forEach((top, i) => k.slab(m.ashlar, 13 - i, 14 - i, lv.yisrael, top, -HALF, HALF));
  });

  // --- The altar, for which the returnees added four amos in the south and the west -------------
  const [ax, ay] = L.altar;
  const top = ay + 9;
  w.about('ezra_altar_expansion', () => {
    w.exhibit(store.parts('Yesod', 'Sovev and Makom HaMa’arachah', 'Kevesh', 'Kevesh offering tables'), [0, 4, 0], { at: [ax, ay, 0] }, [1, 9 / (MIZBEACH_HAOLAH.topY - 4), 1], 'ezra_altar_expansion');
    // The joint between the old altar and the addition, as it shows on the top.
    k.slab(m.limestone, ax - 10.07, ax - 9.93, top, top + 0.02, -13.9, 10.07, false);
    k.slab(m.limestone, ax - 9.93, ax + 13.9, top, top + 0.02, 9.93, 10.07, false);
    ashMound(w, [ax - 1, top, -3.4], 0.9);
    w.fire([ax + 2, top, 4.9], 4, { smokeHeight: 60, seed: 83, range: 60 });
  });
  w.person('wood', [ax + 8, top, 4.4], WEST);
  w.person('embers', [ax - 4.4, top, 6.6], EAST);
  w.person('watch-fire', [ax - 7, top, -10.2], SOUTH);
  for (const [i, z] of [21, 32, 41].entries()) w.person(`ramp-${i}`, [ax + (i % 2 ? 3 : -3), ay + (9 * (46 - z)) / 32, z], NORTH);

  // --- The Kiyor, and the places of slaughter in the north -------------------------------------
  const [kx, , kz] = L.kiyor;
  w.about('kiyor', () => kiyor(w, [kx, court, kz], 1.3));
  w.person('wash-east', [kx + 3.05, court, kz], WEST);
  w.person('wash-south', [kx - 3.05, court, kz], EAST);
  w.exhibit(store.parts('Taba’os', 'Nanasim and Ankalios', 'Rinsing tables'), [0, 4, 0], { at: [ax, court, 0] });
  for (const s of signs) {
    w.person(`service-${s}`, [ax + s * 10, court, -33.75], SOUTH);
    w.person(`silver-${s}`, [6, court, s * 5], WEST);
    w.person(`entry-${s}`, [az.x1 - 6.6, lv.yisrael + 0.04, s * 7.2], EAST);
    // "With trumpets, and the Levi'im the sons of Asaf with cymbals, to praise." Ezra 3:10.
    for (const [i, z] of [10, 13, 16, 19].entries()) w.person(`music-${s}-${i}`, [10.5, lv.kohanim, s * z], WEST);
  }

  // --- The House: 60 amos high from the court and 60 wide ---------------------------------------
  const U = lv.ulam;
  const floor = U + 0.08;
  const ceiling = 52;
  const roof = U + 6 * 8.7; // six times three courses of stone and one of cedar
  const summit = lv.kohanim + H.height;
  const t = 1.5;
  const door = { half: 7, top: U + 3 * 8.7 - 1.5 };
  const window = (c: number): Hole => ({ a: c - 0.7, b: c + 0.7, y0: U + 4 * 8.7 + 2.4, y1: U + 4 * 8.7 + 4.8 });
  const sideWindows = range(7).map((i) => window(-131.5 + i * 12));
  const doorway: Hole = { a: -door.half, b: door.half, y0: U, y1: door.top };
  const front = [window(-18), doorway, window(18)];
  const gaps = { n: sideWindows, s: sideWindows, e: front, w: [window(-12), window(12)] };
  w.about('ezra_stone_timber_courses', () => {
    const great = new Masonry(w, m.judeanBlock, [5, 2.4, t], 364);
    const timber = new Masonry(w, m.cedar, [13, 1.5, t], 37, 0.04);
    ashlarRing(great, k, null, H.x0 - 0.6, H.x1, -H.halfWidth - 0.6, H.halfWidth + 0.6, t, courses(lv.kohanim, U, 2));
    for (let i = 0; i < 6; i++) {
      const y = U + i * 8.7;
      ashlarRing(great, k, null, H.x0, H.x1, -H.halfWidth, H.halfWidth, t, courses(y, y + 7.2, 3), gaps);
      ashlarRing(timber, k, null, H.x0 - 0.22, H.x1 + 0.22, -H.halfWidth - 0.22, H.halfWidth + 0.22, t, [[y + 7.2, y + 8.7]], { e: [doorway] });
    }
    ashlarRing(great, k, null, H.x0, H.x1, -H.halfWidth, H.halfWidth, t, [[roof, summit - 0.4]]);
    great.finish('ezra-great-stones', 0.08);
    timber.finish('ezra-cedar-courses', 0.12);
    // The ends of the cross-beams that tie the courses of cedar into the wall.
    const ends: THREE.Matrix4[] = [];
    for (let i = 0; i < 6; i++) {
      const y = U + i * 8.7 + 7.95;
      for (const s of signs) for (let x = H.x0 + 4; x < H.x1 - 2; x += 6) ends.push(mx([x, y, s * (H.halfWidth + 0.3)]));
      for (let z = -27; z <= 27; z += 6) {
        ends.push(mx([H.x0 - 0.3, y, z]));
        if (y > door.top || Math.abs(z) > door.half + 2) ends.push(mx([H.x1 + 0.3, y, z]));
      }
    }
    batch(w, m.cedar, applyBoxUV(block(0.85, 0.85, 0.85), [2, 2]), ends, 'ezra-beam-ends');
    // Cedar and dressed stone that wait for the builders, south of the House.
    const logs: THREE.Matrix4[] = [];
    for (let row = 0; row < 3; row++) for (let i = 0; i < 5 - row; i++) logs.push(mx([-66 + row * 0.4, court + 0.55 + row * 0.92, 52 + (i + row / 2) * 1.12], [0, 0, Math.PI / 2], [1, 1, 1]));
    batch(w, m.cedar, applyBoxUV(new THREE.CylinderGeometry(0.5, 0.55, 14, 12), [2, 2]), logs, 'ezra-cedar-logs');
    for (const [x, y, z] of [[-84, 0, 52], [-84, 0, 55], [-84, 2.1, 53.4], [-90, 0, 53]] as const) k.slab(m.ashlar, x - 2.3, x + 2.3, court + y, court + y + 2.1, z - 1.2, z + 1.2);
  });
  w.about('ezra_sixty_sanctuary', () => {
    // Behind the stones: the mass of the wall, whose face shows as the joints.
    const d = 0.06;
    k.ring(m.judean, H.x0 + t - d + 1, H.x1 - t + d - 1, -H.halfWidth + t - d + 1, H.halfWidth - t + d - 1, 1, U, roof + 1, gaps);
    k.ring(m.dark, H.x0 + t + 1, H.x1 - t - 1, -H.halfWidth + t + 1, H.halfWidth - t - 1, 0.2, roof - 20, roof - 12, {}, false);
    k.slab(m.judean, H.x0 - 0.6 + t - d, H.x1 - t + d, lv.kohanim, U, -H.halfWidth - 0.6 + t - d, H.halfWidth + 0.6 - t + d);
    k.slab(m.flagstone, H.x0 + 1, H.x1 - 1, roof - 0.3, roof, -H.halfWidth + 1, H.halfWidth - 1);
    k.ring(m.ashlar, H.x0 + t, H.x1 - t, -H.halfWidth + t, H.halfWidth - t, t + 0.35, summit - 0.4, summit);
    // The jambs and the threshold of the doorway.
    frame(H.x1, 1, U, door.half, door.top - U - 0.05);
    for (const s of signs) k.slab(m.ashlar, -56, H.x1 + 0.05, U, door.top, s < 0 ? -door.half - 0.4 : door.half - 0.02, s < 0 ? -door.half + 0.02 : door.half + 0.4);
    k.slab(m.cedar, -56, H.x1, door.top, door.top + 1.5, -door.half - 1.5, door.half + 1.5);
  });
  w.about('ezra_sixty_sanctuary', () => {
    for (let i = 0; i < 12; i++) k.slab(m.ashlar, H.x1, -39 - i, lv.kohanim + 0.5 * i, lv.kohanim + 0.5 * (i + 1), -12, 12);
  });
  for (const z of [3.4, 6.5, 9.6]) for (const s of signs) w.person(`blessing-${s}`, [-48.5, lv.kohanim + 5, s * z], EAST);

  // --- Within: walls of cedar over a foot of plain marble, and a little gold ---------------------
  /** Boards, posts and mouldings on both long walls of a room, its ceiling of beams, and its floor. */
  const lined = (x0: number, x1: number, half: number): void => {
    k.slab(m.shish, x0, x1, U, floor, -half, half);
    k.slab(room.cedar, x0, x1, ceiling, ceiling + 0.5, -half, half);
    for (const s of signs) {
      const face = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, depth: number): void => k.slab(mat, a, b, lo, hi, s < 0 ? -half : half - depth, s < 0 ? -half + depth : half);
      face(room.cedar, x0, x1, floor, ceiling, 0.2);
      face(m.shish, x0, x1, floor, floor + 2.6, 0.32);
      for (const [lo, hi, depth] of [[floor + 2.6, floor + 2.85, 0.42], [floor + 14, floor + 14.25, 0.34], [floor + 17, floor + 17.25, 0.34], [ceiling - 1.6, ceiling - 1.2, 0.42]] as const) face(room.gold, x0, x1, lo, hi, depth);
      face(room.relief, x0, x1, floor + 14.25, floor + 17, 0.26);
      const n = Math.round((x1 - x0) / 5);
      for (let i = 0; i <= n; i++) {
        const x = x0 + 0.5 + ((x1 - x0 - 1) * i) / n;
        face(room.cedar, x - 0.4, x + 0.4, floor + 2.85, ceiling - 1.6, 0.5);
        face(room.gold, x - 0.5, x + 0.5, ceiling - 2.4, ceiling - 1.6, 0.6);
      }
    }
    for (let x = x0 + 2; x < x1 - 1; x += 3.6) k.slab(room.cedar, x - 0.45, x + 0.45, ceiling - 1.1, ceiling, -half, half);
  };
  w.about('ezra_sixty_sanctuary', () => {
    k.slab(m.shish, -67, -56, U, U + 0.05, -22, 22);
    k.slab(m.shish, -56, H.x1, U, U + 0.03, -door.half, door.half);
    k.wall(m.judean, 'z', -22, 22, -56, H.x1 - t - 0.5, U, ceiling, [doorway]);
    for (const s of signs) k.slab(m.judean, -73, -56, U, ceiling, s < 0 ? -23 : 22, s < 0 ? -22 : 23);
    k.wall(m.judean, 'z', -22, 22, -72.9, -67, U, ceiling, [{ a: -5, b: 5, y0: U, y1: U + 20 }]);
    k.slab(m.cedar, -73, -56, ceiling, ceiling + 0.5, -23, 23);
    for (let z = -20; z <= 20; z += 4) k.slab(m.cedar, -67, -56, ceiling - 1.2, ceiling, z - 0.5, z + 0.5);
  });
  w.exhibit(store.parts('Ulam: heichal_doors'), [-66, 9, 0], { at: [-67, U, 0] }, 1, 'ezra_sixty_sanctuary');
  w.about('ezra_sixty_sanctuary', () => {
    lined(-113, -73, 10);
    k.wall(room.cedar, 'z', -10, 10, -73, -72.8, U, ceiling, [{ a: -5, b: 5, y0: U, y1: U + 20 }]);
  });
  // Two curtains with an amah between them. Yoma 5:1.
  w.about('paroches', () => {
    for (const x of [-113.05, -113.95]) {
      drape(w, m.tapestry, x, floor + 0.1, ceiling - 1.4, 9.75, 2.3, { tiers: 2, depth: 0.34 });
      k.rod(m.gold, [x, ceiling - 1.2, -9.8], [x, ceiling - 1.2, 9.8], 0.12, 12);
    }
  });
  w.menorahs([{ at: [-100, floor, 7.5] }], 'ezra_hasmonean_menorah', [0]);
  // The stone with three steps stands on the west, so that the Menorah is clear to see from the door.
  w.exhibit(store.parts('Even HaMa’alos'), MENORAH.position, { at: [-100, floor, 7.5], yaw: Math.PI });
  shulchan(w, [-100, floor, -7.5]);
  incenseAltar(w, [-95, floor, 0], 25);
  w.fill('Ulam', [-61, U + 18], 26, 12);
  w.fill('Heichal east', [-82, U + 15], 40, 14);
  w.fill('Heichal west', [-102, U + 15], 40, 14);
  w.fill('Devir', [-121, U + 12], 30, 11);
  w.kohenGadolAt('bayis_sheni_ezra');
  w.person('lights', [-101, floor, 7.5], EAST);
  w.person('bread', [-100, floor, -5.8], NORTH);
  // "When the Aron was taken away, a stone was there from the days of the first prophets." Yoma 5:2.
  w.about('sheni_empty_devir', () => {
    lined(-134, -113, 10);
    k.slab(room.cedar, -134, -133.8, floor, ceiling, -10, 10);
    k.slab(room.relief, -133.8, -133.72, floor + 14.25, floor + 17, -9.8, 9.8);
    k.slab(m.shish, -133.8, -133.66, floor, floor + 2.6, -9.7, 9.7);
  });
  w.exhibit(store.parts('Kodesh HaKodashim: even_hashtiyah'), [-124, 9, 0], { at: [-124, U, 0] }, 1, 'sheni_empty_devir');

  return w.finish();
}

// ---------------------------------------------------------------------------
// ERA 5: BAYIS SHENI AFTER HEROD
// ---------------------------------------------------------------------------

/** The nearest level of a row of columns: rows of columns and a roof, as in a stoa along the wall of Har HaBayis. */
function stoas(w: Workshop): void {
  const { kit: k, m } = w;
  const colGeo = columnGeometry(18, 0.85, 9);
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
  batch(w, m.limestone, colGeo, cols.splice(0), 'stoa-columns');
  w.about('herod_vs_ezra_renovation', () => {
    for (const z of [206, 216, 226, 236]) row('x', z, -216, 216, south, 26);
    for (const [a, b] of [[-222, -28], [-12, 12], [28, 222]]) k.slab(m.cedar, a, b, 26, 27, 204, 244);
    batch(w, m.limestone, colGeo, cols, 'royal-stoa-columns');
  });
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

/** A stone column with an Attic base and a plain moulded capital. Height `h`, radius `r` at the foot. */
function columnGeometry(h: number, r: number, sides = 16): THREE.BufferGeometry {
  const pts: Profile = [
    [r * 1.42, 0], [r * 1.42, r * 0.3], [r * 1.5, r * 0.42], [r * 1.4, r * 0.56], [r * 1.18, r * 0.64], [r * 1.16, r * 0.78], [r * 1.26, r * 0.9], [r * 1.08, r * 1.02], [r, r * 1.25],
    [r * 0.99, h * 0.4], [r * 0.88, h - r * 1.5], [r * 0.98, h - r * 1.42], [r * 0.98, h - r * 1.28], [r * 0.9, h - r * 1.2], [r * 0.92, h - r * 0.95], [r * 1.3, h - r * 0.5], [r * 1.42, h - r * 0.36],
  ];
  const shaft = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), sides).toNonIndexed();
  const abacus = block(r * 3, r * 0.36, r * 3, 0, h - r * 0.18).toNonIndexed();
  return mergeGeometries([shaft, abacus], false)!;
}

/**
 * A small room with walls on all sides and a doorway with a stone frame. `top` is its flat roof, a
 * coping where the sources leave it open to the sky, or a cutaway: no roof, and a low wall beside
 * the door, so that the visitor sees what is inside.
 */
function chamber(w: Workshop, x0: number, x1: number, z0: number, z1: number, y0: number, h: number, door: 'n' | 's', top: 'roof' | 'open' | 'cutaway' = 'roof', wall = w.m.limestone): void {
  const { kit: k, m } = w;
  const c = mid(x0, x1);
  const tall = top === 'cutaway' ? 3 : h;
  const hole: Hole[] = [{ a: c - 2, b: c + 2, y0, y1: y0 + 9 }];
  const s = door === 'n' ? -1 : 1;
  const face = door === 'n' ? z0 : z1;
  const back = door === 'n' ? z1 : z0;
  const side = (mat: THREE.Material, z: number, inward: number, t: number, lo: number, hi: number, holes: readonly Hole[]): void =>
    k.wall(mat, 'x', x0, x1, Math.min(z, z + inward * t), Math.max(z, z + inward * t), lo, hi, holes);
  for (const [mat, t, lo, hi, front] of [
    [wall, 0.8, y0, y0 + h, y0 + tall],
    ...(top === 'roof' ? [] : [[m.shish, 0.95, y0 + h, y0 + h + 0.35, 0] as const]),
  ] as const) {
    side(mat, back, s, t, lo, hi, []);
    if (front) side(mat, face, -s, t, lo, front, hole);
    else side(mat, face, -s, t, y0 + tall, y0 + tall + 0.35, tall < 9 ? hole : []);
    for (const [a, b] of [[x0, x0 + t], [x1 - t, x1]] as const) k.slab(mat, a, b, lo, hi, z0 + t, z1 - t);
  }
  const jut = (a: number, b: number, lo: number, hi: number, d: number): void =>
    k.slab(wall, a, b, lo, hi, Math.min(face - s * 0.8, face + s * d), Math.max(face - s * 0.8, face + s * d));
  for (const d of signs) jut(c + d * 2.35 - 0.35, c + d * 2.35 + 0.35, y0, y0 + 9, 0.22);
  jut(c - 3, c + 3, y0 + 9, y0 + 9.7, 0.3);
  if (top === 'roof') k.slab(m.cedar, x0 - 0.3, x1 + 0.3, y0 + h, y0 + h + 0.8, z0 - 0.3, z1 + 0.3);
}

/** A bench in a half circle, open to the north: the solid between two radii. */
function halfRing(x: number, y: number, z: number, r0: number, r1: number, h: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r1, Math.PI, TAU, false);
  shape.absarc(0, 0, r0, TAU, Math.PI, true);
  return new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 36 }).rotateX(-Math.PI / 2).translate(x, y, z);
}

/**
 * Two leaves of a gate, each `half` wide and `h` high, opened against the passage behind the wall. They are 0.3 thick.
 * With `relief`, their plates carry bands of Peka'im and lilies, one in the middle of each panel and one between two panels.
 */
function openLeaves(w: Workshop, mat: THREE.Material, x: number, y: number, half: number, h: number, relief?: THREE.Material): void {
  const { kit: k } = w;
  const studs: THREE.Matrix4[] = [];
  const rows = Math.round(h / 4);
  for (const s of signs) {
    const z = s * (half - 0.15);
    const plate = (a: number, b: number, lo: number, hi: number, za: number, zb: number): void => {
      if (relief) k.add(relief, onRelief(block(b - a, hi - lo, zb - za, mid(a, b), mid(lo, hi), mid(za, zb)), (2 * h) / rows, [x - half / 2, y, 0]), false);
      else k.slab(mat, a, b, lo, hi, za, zb);
    };
    plate(x - half, x, y, y + h, z - 0.15, z + 0.15);
    const inner = z - s * 0.15;
    const raise = (a: number, b: number, lo: number, hi: number, d: number): void => k.slab(mat, a, b, lo, hi, Math.min(inner, inner - s * d), Math.max(inner, inner - s * d));
    for (let i = 0; i < rows; i++) {
      const [lo, hi] = [y + (i * h) / rows + 0.35, y + ((i + 1) * h) / rows - 0.35];
      raise(x - half + 0.35, x - 0.35, lo, lo + 0.16, 0.12);
      raise(x - half + 0.35, x - 0.35, hi - 0.16, hi, 0.12);
      raise(x - half + 0.35, x - half + 0.51, lo, hi, 0.12);
      raise(x - 0.51, x - 0.35, lo, hi, 0.12);
      plate(x - half + 1.1, x - 1.1, lo + 0.7, hi - 0.7, Math.min(inner, inner - s * 0.16), Math.max(inner, inner - s * 0.16));
      for (let j = 0; j < 6; j++) studs.push(mx([x - half + 0.43 + (j * (half - 0.86)) / 5, lo - 0.35, inner], [0, 0, 0], [1, 1, 0.7]));
    }
    k.add(mat, new THREE.TorusGeometry(0.36, 0.06, 8, 24).translate(x - half + 0.9, y + 5, inner - s * 0.2), false);
  }
  batch(w, mat, new THREE.SphereGeometry(0.1, 8, 6), studs, 'gate-studs');
}

/** The women's gallery of the Tikun Gadol, round three sides of the court. Sukkah 51b, Middos 2:5. */
function galleries(w: Workshop, x0: number, x1: number, half: number, floor: number): void {
  const { kit: k, m } = w;
  const deep = 7;
  const y = floor + 12;
  const rail = half - deep;
  const columns: THREE.Matrix4[] = [];
  const balusters: THREE.Matrix4[] = [];
  const joists: THREE.Matrix4[] = [];
  // Along the north and south walls, and along the east wall between them. Each place is [x, z, turn].
  const sides = [
    { length: x1 - x0, at: (u: number, d: number): V3 => [x0 + u, 0, -half + d], yaw: 0 },
    { length: x1 - x0, at: (u: number, d: number): V3 => [x0 + u, 0, half - d], yaw: 0 },
    { length: 2 * rail, at: (u: number, d: number): V3 => [x1 - d, 0, -rail + u], yaw: Math.PI / 2 },
  ];
  for (const { length, at, yaw } of sides) {
    const box = (mat: THREE.Material, u0: number, u1: number, d0: number, d1: number, lo: number, hi: number): void => {
      const [a, b] = [at(u0, d0), at(u1, d1)];
      k.slab(mat, Math.min(a[0], b[0]), Math.max(a[0], b[0]), y + lo, y + hi, Math.min(a[2], b[2]), Math.max(a[2], b[2]));
    };
    box(m.cedar, 0, length, 0, deep + 0.3, 0.1, 0.45); // floor boards
    box(m.cedar, 0, length, deep - 0.45, deep + 0.15, -0.75, -0.25); // beam on the columns
    // Three rising steps, so that those behind see over those in front.
    for (let i = 0; i < 3; i++) box(m.cedar, 0, length, 0, 4.2 - 1.3 * i, 0.45 + 0.6 * i, 1.05 + 0.6 * i);
    box(m.cedar, 0, length, deep - 0.05, deep + 0.17, 1.95, 2.12); // handrail
    box(m.cedar, 0, length, deep - 0.02, deep + 0.14, 0.45, 0.58);
    const n = Math.round(length / 7);
    for (let i = 0; i <= n; i++) {
      const p = at(Math.min(length - 0.7, Math.max(0.7, (i * length) / n)), deep - 0.15);
      columns.push(mx([p[0], floor, p[2]]));
    }
    for (let u = 0.35; u < length; u += 0.7) { const p = at(u, deep + 0.06); balusters.push(mx([p[0], y + 0.58, p[2]])); }
    for (let u = 0.6; u < length; u += 2) { const p = at(u, deep / 2 + 0.2); joists.push(mx([p[0], y - 0.08, p[2]], [0, yaw, 0])); }
  }
  batch(w, m.limestone, columnGeometry(11.25, 0.5), columns, 'gallery-columns');
  const baluster = new THREE.LatheGeometry([[0.05, 0], [0.085, 0.12], [0.05, 0.3], [0.095, 0.62], [0.05, 1.0], [0.08, 1.25], [0.05, 1.38]].map(([r, h]) => new THREE.Vector2(r, h)), 7);
  batch(w, m.cedar, baluster, balusters, 'gallery-balusters');
  batch(w, m.cedar, block(0.36, 0.36, deep + 0.7), joists, 'gallery-joists');
}

/** Lishkas HaGazis: the Sanhedrin sat "like half of a round threshing floor", so that each saw the others. Sanhedrin 4:3. */
function gazis(w: Workshop, x0: number, x1: number, z0: number, z1: number, line: number, floor: number): void {
  const { kit: k, m } = w;
  const cx = mid(x0, x1);
  k.slab(m.limestone, x0, x1, 0, floor, line, z1);
  k.slab(m.pave, x0 + 0.8, x1 - 0.8, floor, floor + 0.05, z0 + 0.8, z1 - 0.8);
  // Three tiers for the seventy-one, with a footrest before each bench.
  for (const [i, r] of [5.1, 6.3, 7.5].entries()) {
    k.add(m.limestone, halfRing(cx, floor, line, r, r + 1.2, 0.35 + 0.75 * i + 0.55));
    k.add(m.shish, halfRing(cx, floor + 0.9 + 0.75 * i, line, r + 0.42, r + 1.2, 0.2));
  }
  // The seat of the Nasi in the middle of the first row, with a high back.
  const z = line + 5.5;
  k.slab(m.shish, cx - 0.8, cx + 0.8, floor, floor + 1.25, z - 0.75, z + 0.5);
  k.slab(m.shish, cx - 0.8, cx + 0.8, floor + 1.25, floor + 3.3, z + 0.2, z + 0.5);
  for (const s of signs) k.slab(m.shish, cx + s * 0.7 - 0.12, cx + s * 0.7 + 0.12, floor + 1.25, floor + 1.9, z - 0.65, z + 0.3);
  // The two scribes stand before them, right and left, each with his desk.
  for (const s of signs) {
    k.slab(m.cedar, cx + s * 2.6 - 0.7, cx + s * 2.6 + 0.7, floor + 1.75, floor + 1.87, line - 1.4, line - 0.5);
    for (const a of signs) for (const b of signs) k.slab(m.cedar, cx + s * 2.6 + a * 0.6 - 0.06, cx + s * 2.6 + a * 0.6 + 0.06, floor, floor + 1.75, line - 0.95 + b * 0.36 - 0.06, line - 0.95 + b * 0.36 + 0.06);
  }
  // Half of the room is holy and half is not. The line marks the border of the Azarah.
  k.slab(m.redLine, x0 + 0.9, x1 - 0.9, floor + 0.05, floor + 0.07, line - 0.08, line + 0.08, false);
}

/** Lishkas HaGolah: a well with a wheel over it, which gave water to the whole Azarah. Middos 5:4. */
function golahWell(w: Workshop, x: number, y: number, z: number, water: THREE.Material): void {
  const { kit: k, m } = w;
  k.lathe(m.limestone, x, y, z, [[1.75, 0], [1.75, 0.2], [1.5, 0.26], [1.46, 1.2], [1.62, 1.28], [1.62, 1.5], [1.12, 1.5], [1.08, 1.3], [1.08, 0]], 40, true);
  k.add(water, new THREE.CircleGeometry(1.1, 32).rotateX(-Math.PI / 2).translate(x, y + 0.5, z), false);
  const hub = y + 4.6;
  for (const s of signs) {
    k.slab(m.cedar, x - 0.2, x + 0.2, y, hub + 0.5, z + s * 2.05 - 0.2, z + s * 2.05 + 0.2);
    for (const d of signs) k.rod(m.cedar, [x + d * 1.3, y, z + s * 2.05], [x, y + 2.6, z + s * 2.05], 0.11, 8);
  }
  k.slab(m.cedar, x - 0.16, x + 0.16, hub + 0.5, hub + 0.82, z - 2.5, z + 2.5);
  k.rod(m.cedar, [x, hub, z - 2.35], [x, hub, z + 2.9], 0.14, 12);
  // The wheel: two rims with treads between them, and eight spokes.
  for (const s of signs) {
    k.add(m.cedar, new THREE.TorusGeometry(1.5, 0.09, 8, 40).translate(x, hub, z + s * 0.42), false);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      k.rod(m.cedar, [x, hub, z + s * 0.42], [x + Math.cos(a) * 1.5, hub + Math.sin(a) * 1.5, z + s * 0.42], 0.055, 6);
    }
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    k.rod(m.cedar, [x + Math.cos(a) * 1.5, hub + Math.sin(a) * 1.5, z - 0.5], [x + Math.cos(a) * 1.5, hub + Math.sin(a) * 1.5, z + 0.5], 0.05, 5);
  }
  for (const e of signs) k.rod(m.cedar, [x, hub, z + 2.9], [x + e * 0.75, hub, z + 2.9], 0.06, 6);
  // Rope round the axle, and a bucket above the water.
  for (let i = 0; i < 7; i++) k.add(m.rope, new THREE.TorusGeometry(0.18, 0.05, 6, 16).translate(x, hub, z + 0.8 + i * 0.1), false);
  k.add(m.rope, ropeGeometry(16).applyMatrix4(link([x + 0.2, y + 2.6, z + 0.75], [x + 0.2, hub, z + 0.85], 0.045)), false);
  k.lathe(m.cedar, x + 0.2, y + 1.7, z + 0.75, [[0.001, 0], [0.3, 0], [0.38, 0.62], [0.33, 0.62], [0.27, 0.06], [0.001, 0.06]], 16);
  for (const h of [0.12, 0.46]) k.add(m.bronze, new THREE.TorusGeometry(0.33 + h * 0.08, 0.025, 5, 20).rotateX(Math.PI / 2).translate(x + 0.2, y + 1.7 + h, z + 0.75), false);
  k.add(m.bronze, new THREE.TorusGeometry(0.34, 0.025, 6, 16, Math.PI).translate(x + 0.2, y + 2.3, z + 0.75), false);
}

function buildSheni(store: Store): BuiltEra {
  const w = new Workshop(store, 'Bayis Sheni');
  const { kit: k, m } = w;
  const { room } = store;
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
  const court = lv.kohanim + 0.04;

  // --- Har HaBayis: wall, five gates, stoas ---------------------------------------------------
  const gateHole = (c: number): Hole => ({ a: c - 5, b: c + 5, y0: 0, y1: 10 });
  w.about('har_habayis', () => {
    k.ring(m.limestone, -244, 244, -244, 244, 6, 0, 12, {
      e: [gateHole(0)], // Shushan
      w: [gateHole(0)], // Kiponus
      n: [gateHole(0)], // Tadi
      s: [gateHole(-20), gateHole(20)], // the two Huldah gates
    });
    k.ring(m.shish, -243.7, 243.7, -243.7, 243.7, 6.6, 12, 12.9);
    stoas(w);
  });

  // --- Chel, steps and Soreg ----------------------------------------------------------------
  const wx0 = az.x0 - T;
  const wx1 = nz.x1 + T;
  const wz = HALF + T;
  w.about('sheni_soreg_chel', () => {
    k.slab(m.pave, sr.x0, sr.x1, 0, 0.05, -sr.halfWidth, sr.halfWidth);
    for (let i = 0; i < 12; i++) {
      const d = 6 - 0.5 * i;
      k.slab(m.limestone, wx0 - d, wx1 + d, 0.05, 0.5 * (i + 1), -wz - d, wz + d);
    }
    soreg(w, sr.x0, sr.x1, -sr.halfWidth, sr.halfWidth);
  });

  // --- Ezras Nashim: 135 × 135, four corner chambers, gallery ----------------------------------
  w.about('sheni_ezras_nashim', () => {
    k.slab(m.limestone, nz.x0, wx1, 0, lv.nashim, -wz, wz);
    k.slab(m.pave, nz.x0, nz.x1, lv.nashim, lv.nashim + 0.04, -HALF, HALF);
    const nashimGate = (c: number): Hole => ({ a: c - 5, b: c + 5, y0: lv.nashim, y1: lv.nashim + 20 });
    const gx = mid(nz.x0, nz.x1);
    k.wall(m.limestone, 'x', nz.x0, wx1, -wz, -HALF, 0, nashimTop, [nashimGate(gx)]);
    k.wall(m.limestone, 'x', nz.x0, wx1, HALF, wz, 0, nashimTop, [nashimGate(gx)]);
    k.wall(m.limestone, 'z', -HALF, HALF, nz.x1, wx1, 0, nashimTop, [nashimGate(0)]);
    for (const s of signs) k.slab(m.shish, nz.x0, wx1 + 0.3, nashimTop, nashimTop + 0.8, s < 0 ? -wz - 0.3 : HALF - 0.3, s < 0 ? -HALF + 0.3 : wz + 0.3);
    k.slab(m.shish, nz.x1 - 0.3, wx1 + 0.3, nashimTop, nashimTop + 0.8, -HALF + 0.3, HALF - 0.3);
    // Etzim and Nezirim in the east, Metzora'im and Shemanim in the west.
    for (const x of [nz.x1 - 40, nz.x0]) {
      chamber(w, x, x + 40, -HALF, -HALF + 40, lv.nashim, 10.4, 's', 'open');
      chamber(w, x, x + 40, HALF - 40, HALF, lv.nashim, 10.4, 'n', 'open');
    }
    // Wood for the altar in Lishkas HaEtzim, in the north-east corner.
    const logs: THREE.Matrix4[] = [];
    const rng = seededRandom(77);
    for (let pile = 0; pile < 4; pile++) {
      for (let i = 0; i < 28; i++) {
        const [row, col] = [Math.floor(i / 7), i % 7];
        const px = nz.x1 - 33 + pile * 6.4 + (col + (row % 2) * 0.5) * 0.62;
        logs.push(mx([px, lv.nashim + 0.35 + row * 0.54, -HALF + 14 + rng() * 0.5], [Math.PI / 2, 0, rng() * 0.08], [0.28 + rng() * 0.05, 3.6 + rng() * 0.5, 0.28 + rng() * 0.05]));
      }
    }
    batch(w, m.cedar, new THREE.CylinderGeometry(1, 1.06, 1, 9), logs, 'etzim-logs');
    galleries(w, nz.x0 + 0.4, nz.x1, HALF, lv.nashim);
  });
  for (const s of signs) w.person(`usher-${s}`, [nz.x1 - 3.4, lv.nashim + 0.04, s * 7.4], WEST);

  // --- Fifteen curved steps, half a threshing floor, up to the Nikanor gate. Middos 2:5 --------
  w.about('sheni_nikanor_fifteen_steps', () => {
    for (let i = 1; i <= 15; i++) {
      const r = 6 + 0.5 * (15 - i);
      k.add(m.shish, new THREE.CylinderGeometry(r, r, 0.5 * i - 0.1, 72, 1, false, 0, Math.PI).translate(nz.x0, lv.nashim + 0.25 * i - 0.05, 0));
      k.add(m.marmora, new THREE.CylinderGeometry(r + 0.05, r + 0.05, 0.1, 72, 1, false, 0, Math.PI).translate(nz.x0, lv.nashim + 0.5 * i - 0.05, 0));
    }
  });
  // The Levi'im of Simchas Beis HaSho'evah, with harps, on both sides of the way up.
  const singers = [[3, [26, 46, 66, 84]], [8, [28, 52, 78]], [12, [40, 72]]] as const;
  let voice = 0;
  for (const [i, angles] of singers) {
    const r = 6 + 0.5 * (15 - i) - 0.22;
    for (const angle of angles) {
      for (const s of signs) {
        const a = (s * angle * Math.PI) / 180;
        w.person(`music-${s}-${voice % 4}`, [nz.x0 + r * Math.cos(a), lv.nashim + 0.5 * i, r * Math.sin(a)], Math.atan2(Math.cos(a), Math.sin(a)));
      }
      voice++;
    }
  }

  // --- Azarah: floors, steps between the courts, walls ---------------------------------------
  w.about('azarah', () => {
    k.slab(m.limestone, az.x0 - T, 10, 0, lv.kohanim, -HALF - T, HALF + T);
    k.slab(m.pave, az.x0, 10, lv.kohanim, court, -HALF, HALF);
    k.slab(m.limestone, 14, nz.x0, 0, lv.yisrael, -HALF - T, HALF + T);
    k.slab(m.pave, 14, az.x1, lv.yisrael, lv.yisrael + 0.04, -HALF, HALF);
    k.slab(m.shish, az.x1, nz.x0, lv.yisrael, lv.yisrael + 0.02, -5, 5);
    k.wall(m.limestone, 'z', -HALF, HALF, az.x0 - T, az.x0, 0, wallTop);
    k.wall(m.limestone, 'x', az.x0 - T, az.x1, -HALF - T, -HALF, 0, wallTop);
    // The wall is left open where Lishkas HaGazis passes through it.
    k.wall(m.limestone, 'x', az.x0 - T, az.x1, HALF, HALF + T, 0, wallTop, [{ a: -119.2, b: -100.8, y0: lv.kohanim, y1: 999 }]);
    for (const s of signs) {
      const [za, zb] = s < 0 ? [-HALF - T - 0.3, -HALF + 0.3] : [HALF - 0.3, HALF + T + 0.3];
      k.wall(m.shish, 'x', az.x0 - T - 0.3, az.x1, za, zb, wallTop, wallTop + 0.9, s > 0 ? [{ a: -119.2, b: -100.8, y0: 0, y1: 999 }] : []);
    }
    k.slab(m.shish, az.x0 - T - 0.3, az.x0 + 0.3, wallTop, wallTop + 0.9, -HALF + 0.3, HALF - 0.3);
  });
  // One high step and the three of the Duchan, between Ezras Yisrael and Ezras Kohanim. Middos 2:6.
  w.about('duchan', () => {
    [14.5, 15, 15.5, 16].forEach((top, i) => k.slab(m.shish, 13 - i, 14 - i, 0, top, -HALF, HALF));
  });
  w.about('inner_gates', () => {
    // Three gates in the north and three in the south, with gilded doors in two leaves. Middos 2:3, 2:6.
    const studs: THREE.Matrix4[] = [];
    for (const s of signs) {
      for (const x of [-80, -50, -20]) {
        const zf = s * HALF;
        const out = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, d: number): void =>
          k.slab(mat, a, b, court + lo, court + hi, Math.min(zf, zf - s * d), Math.max(zf, zf - s * d));
        for (const d of signs) {
          out(m.relief, x + (d < 0 ? -4 : 0.06), x + (d < 0 ? -0.06 : 4), 0, 18, 0.25);
          for (const [lo, hi] of [[0.5, 5.6], [6.4, 11.6], [12.4, 17.5]] as const) {
            const [a, b] = d < 0 ? [x - 3.6, x - 0.5] : [x + 0.5, x + 3.6];
            out(m.gold, a, b, lo, lo + 0.2, 0.4);
            out(m.gold, a, b, hi - 0.2, hi, 0.4);
            out(m.gold, a, a + 0.2, lo, hi, 0.4);
            out(m.gold, b - 0.2, b, lo, hi, 0.4);
            for (let i = 0; i < 4; i++) studs.push(mx([mid(a, b) - 1.2 + i * 0.8, court + lo - 0.35, zf - s * 0.26], [0, 0, 0], [1, 1, 0.6]));
          }
          out(m.gold, x + d * 4.6 - 0.5, x + d * 4.6 + 0.5, 0, 18.6, 0.6);
          k.add(m.gold, new THREE.TorusGeometry(0.34, 0.06, 8, 24).translate(x + d * 0.7, court + 5.9, zf - s * 0.5), false);
        }
        out(m.gold, x - 5.3, x + 5.3, 18, 20, 0.6);
        out(m.gold, x - 5.7, x + 5.7, 20, 20.5, 0.9);
      }
    }
    batch(w, m.gold, new THREE.SphereGeometry(0.14, 8, 6), studs, 'azarah-gate-studs');
  });
  // --- The gate of Nikanor, whose doors stayed of Corinthian bronze. Middos 2:3, Yoma 38a ------
  w.about('corinthian_bronze', () => {
    const y = lv.yisrael + 0.02;
    for (const s of signs) {
      const post = (a: number, b: number, x0: number, x1: number, lo: number, hi: number): void => k.slab(m.bronze, x0, x1, y + lo, y + hi, Math.min(s * a, s * b), Math.max(s * a, s * b));
      post(5, 6.8, nz.x0, nz.x0 + 0.45, 0, 20);
      // The raised plate of the post has the bands of the doors, at the same heights.
      k.add(m.nikanor, onRelief(block(0.2, 18.6, 1.1, nz.x0 + 0.55, y + 10.1, s * 5.85), 8, [0, y, s * 5.85]), false);
      post(4.9, 7, nz.x0, nz.x0 + 0.8, 0, 0.8);
      post(5, 6.4, az.x1 - 0.35, az.x1, 0, 20);
    }
    for (const [x0, x1] of [[az.x1 - 0.4, az.x1], [nz.x0, nz.x0 + 0.5]] as const) k.add(m.nikanor, onRelief(block(x1 - x0, 1.5, 13.6, mid(x0, x1), y + 20.75, 0), 8, [0, y + 20.75, 0]), false);
    k.slab(m.bronze, nz.x0, nz.x0 + 0.95, y + 21.5, y + 22, -7.3, 7.3);
    openLeaves(w, m.bronze, az.x1 - 0.4, y, 5, 20, m.nikanor);
  });
  w.about('sheni_nikanor_fifteen_steps', () => {
    k.wall(m.limestone, 'z', -HALF - T, HALF + T, az.x1, nz.x0, 0, eastTop, [{ a: -5, b: 5, y0: lv.yisrael, y1: lv.yisrael + 20 }]);
    k.wall(m.shish, 'z', -HALF - T, HALF + T, az.x1 - 0.3, nz.x0 + 0.3, eastTop, eastTop + 0.8, []);
  });

  // --- Six chambers: HaMelach, HaParvah, HaMedichin in the north; HaEtz, HaGolah, HaGazis in the south
  const cy = lv.kohanim;
  w.about('sheni_azarah_six_chambers', () => {
    for (const x of [-160, -140, -120]) chamber(w, x, x + 20, -HALF, -HALF + 12, cy, 12, 's');
    chamber(w, -160, -140, HALF - 12, HALF, cy, 12, 'n'); // HaEtz
    chamber(w, -140, -120, HALF - 12, HALF, cy, 12, 'n', 'cutaway'); // HaGolah
    chamber(w, -120, -100, HALF - 12, HALF + 9, cy, 12, 'n', 'cutaway'); // HaGazis, half in the Azarah and half outside
    gazis(w, -120, -100, HALF - 12, HALF + 9, HALF, cy);
    golahWell(w, -130, court, HALF - 6, w.water);
    // The bath of the Kohen Gadol on the roof of HaParvah. Middos 5:3.
    k.ring(m.shish, -132, -128, -HALF + 3, -HALF + 7, 0.6, cy + 12.8, cy + 13.9);
    k.slab(m.shish, -132, -128, cy + 12.8, cy + 13, -HALF + 3, -HALF + 7);
    k.add(w.water, new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2).translate(-130, cy + 13.6, -HALF + 5), false);
  });

  // --- Mizbeach HaOlah: 32 × 32 at the base, whitewashed, with a Kevesh 32 × 16 --------------
  // The same altar as in the Third model, raised from 8⅚ to the 9 amos of this court.
  const [ax, ay] = L.altar;
  const atAltar = { at: [ax, ay, 0] as V3 };
  const taller: V3 = [1, 9 / (MIZBEACH_HAOLAH.topY - 4), 1];
  w.exhibit(store.parts('Yesod', 'Sovev and Makom HaMa’arachah', 'Kevesh', 'Kevesh offering tables'), [0, 4, 0], atAltar, taller);
  const top = ay + 9;
  w.about('mizbeach_haolah', () => {
    ashMound(w, [ax - 1, top, -1.5], 0.9);
    w.fire([ax + 2, top, 6.6], 4, { smokeHeight: 85, seed: 41, range: 60 });
    w.fire([ax - 8, top, 8], 2, { seed: 47 });
    w.fire([ax - 7, top, -7.4], 1.6, { seed: 53 });
  });
  w.person('wood', [ax + 7.8, top, 6], WEST);
  w.person('embers', [ax - 5, top, 8], WEST);
  w.person('watch-fire', [ax - 7, top, -10.2], SOUTH);
  for (const [i, z] of [19, 26, 33, 40].entries()) w.person(`ramp-${i}`, [ax + (i % 2 ? 3 : -3), ay + (9 * (46 - z)) / 32, z], NORTH);

  // --- Kiyor with the twelve spouts of Ben Katin, and the wheel that lowered it. Yoma 3:10 -----
  const [kx, , kz] = L.kiyor;
  w.exhibit(store.parts('Kano', 'Kiyor', 'Dadim', 'Muchni'), [KIYOR.position[0], 4, KIYOR.position[2]], { at: [kx, court, kz] });
  w.person('wash-east', [kx + 3.1, court, kz], WEST);
  w.person('wash-south', [kx, court, kz + 3.1], NORTH);
  w.about('ulam_steps', () => {
    for (let i = 0; i < 12; i++) {
      k.slab(m.shish, -51, -39 - i, court + 0.5 * i, lv.kohanim + 0.5 * (i + 1) - 0.1, -12, 12);
      k.slab(i % 4 === 3 ? m.marmora : m.shish, -51, -38.94 - i, lv.kohanim + 0.5 * (i + 1) - 0.1, lv.kohanim + 0.5 * (i + 1), -12.05, 12.05);
    }
  });
  // The Kohanim bless the people from the steps of the Ulam. Tamid 7:2.
  for (const z of [3.4, 6.5, 9.6]) for (const s of signs) w.person(`blessing-${s}`, [-48.5, lv.kohanim + 5, s * z], EAST);

  // --- Beis HaMitbachayim: 24 rings, eight posts, marble tables -------------------------------
  w.exhibit(store.parts('Taba’os', 'Nanasim and Ankalios', 'Rinsing tables'), [0, 4, 0], { at: [ax, court, 0] });
  for (const s of signs) {
    w.person(`service-${s}`, [ax + s * 10, court, -33.75], SOUTH);
    w.person(`north-${s}`, [ax + s * 2, court, -46], SOUTH);
    w.person(`silver-${s}`, [6, court, s * 10], WEST);
    w.person(`entry-${s}`, [az.x1 - 6.6, lv.yisrael + 0.04, s * 7.2], EAST);
  }

  // --- The Heichal: 100 amos wide in front, 70 behind, 100 high, in three-colour marble ---------
  const U = lv.ulam;
  const E = L.heichalEast;
  const base = lv.kohanim;
  const lowerTop = base + 46; // 62: the Heichal walls are 40 amos above the 6-amah foundation
  const top100 = lowerTop + 5 + 40 + 5; // 112, under the parapet
  const floor = U + 0.08;
  w.about('sheni_lion_sanctuary', () => {
    k.slab(m.limestone, -73, E, base, U, -50, 50);
    k.slab(m.limestone, -151, -73, base, U, -35, 35);
    // Ulam: facade with a 40 × 20 doorway, end walls, and the Heichal's own front wall.
    k.wall(m.wave, 'z', -50, 50, -56, E, U, lowerTop, [{ a: -10, b: 10, y0: U, y1: lowerTop }]);
    k.wall(m.wave, 'z', -50, -45, -73, -56, U, lowerTop);
    k.wall(m.wave, 'z', 45, 50, -73, -56, U, lowerTop);
    // The body: marble masses round a hollow of 40 × 20 and 20 × 20, then the upper chamber.
    for (const s of signs) k.slab(m.wave, -151, -73, U, lowerTop, s < 0 ? -35 : 10, s < 0 ? -10 : 35);
    k.slab(m.wave, -151, -134, U, lowerTop, -10, 10);
    k.slab(m.shish, -151.6, -72.4, lowerTop, lowerTop + 5, -35.6, 35.6);
    k.slab(m.shish, -73.6, E + 0.6, lowerTop, lowerTop + 5, -50.6, 50.6);
    k.slab(m.wave, -151, -73, lowerTop + 5, top100, -35, 35);
    k.slab(m.wave, -73, E, lowerTop + 5, top100, -50, 50);
    // Plinth, string courses and cornice. Between them, flat piers with moulded heads.
    const band = (x0: number, x1: number, half: number, y0: number, y1: number, d: number, gap = 0): void => {
      for (const s of signs) k.slab(m.shish, x0, x1 + d, y0, y1, s < 0 ? -half - d : half, s < 0 ? -half : half + d);
      for (const [a, b] of gap ? [[-half, -gap], [gap, half]] as const : [[-half, half]] as const) k.slab(m.shish, x1, x1 + d, y0, y1, a, b);
    };
    for (const [y0, y1, d] of [[U, U + 1.2, 0.5], [lowerTop + 44, lowerTop + 45, 0.5], [top100 - 1.4, top100, 0.9]] as const) {
      band(-73, E, 50, y0, y1, d, y0 === U ? 11 : 0);
      for (const s of signs) k.slab(m.shish, -151, -73, y0, y1, s < 0 ? -35 - d : 35, s < 0 ? -35 : 35 + d);
      k.slab(m.shish, -151 - d, -151, y0, y1, -35 - d, 35 + d);
    }
    for (const s of signs) {
      for (const z of [15.5, 26, 36.5, 47.4]) {
        for (const [lo, hi] of [[U + 1.2, lowerTop], [lowerTop + 5, lowerTop + 44]] as const) {
          k.slab(m.shish, E, E + 0.4, lo, hi, s * z - 1.3, s * z + 1.3);
          k.slab(m.shish, E, E + 0.75, hi - 2, hi - 1.2, s * z - 1.7, s * z + 1.7);
          k.slab(m.shish, E, E + 0.7, lo, lo + 1, s * z - 1.7, s * z + 1.7);
        }
      }
    }
  });
  w.about('roof_kalai_orev', () => {
    const outline: readonly (readonly [number, number])[] = [
      [E, -50], [E, 50], [-73, 50], [-73, 35], [-151, 35], [-151, -35], [-73, -35], [-73, -50],
    ];
    const spikes: THREE.Matrix4[] = [];
    outline.forEach(([px, pz], i) => {
      const [qx, qz] = outline[(i + 1) % outline.length]!;
      const len = Math.hypot(qx - px, qz - pz);
      k.slab(m.shish, Math.min(px, qx) - 0.35, Math.max(px, qx) + 0.35, top100, top100 + 3, Math.min(pz, qz) - 0.35, Math.max(pz, qz) + 0.35);
      for (let u = 0; u < len; u += 1.4) spikes.push(mx([px + ((qx - px) * u) / len, top100 + 3, pz + ((qz - pz) * u) / len]));
    });
    batch(w, m.gold, new THREE.ConeGeometry(0.1, 1, 5).translate(0, 0.5, 0), spikes, 'kalei-orev');
  });
  // Five beams over the Ulam doorway, each one amah longer on each side, with a course of stones between.
  w.about('sanctuary_facade', () => {
    for (let i = 0; i < 5; i++) {
      const y0 = lowerTop + 1.5 * i;
      const half = 11 + i;
      k.slab(m.cedar, E - 0.8, E + 1.2, y0, y0 + 1, -half, half);
      k.slab(m.gold, E + 1.2, E + 1.28, y0 + 0.1, y0 + 0.24, -half + 0.2, half - 0.2);
      k.slab(m.gold, E + 1.2, E + 1.28, y0 + 0.76, y0 + 0.9, -half + 0.2, half - 0.2);
      if (i < 4) k.slab(m.shish, E - 0.8, E + 1.2, y0 + 1, y0 + 1.5, -half - 1, half + 1);
    }
    const bosses = range(5).flatMap((i) => range(9 + i).map((j) => mx([E + 1.2, lowerTop + 1.5 * i + 0.5, ((j + 0.5) / (9 + i) - 0.5) * 2 * (10.6 + i)], [0, Math.PI / 2, 0], [1, 1, 0.45])));
    batch(w, m.gold, new THREE.SphereGeometry(0.22, 12, 8), bosses, 'lintel-bosses');
    for (const s of signs) {
      k.slab(m.gold, E - 0.2, E + 0.5, U, lowerTop, s < 0 ? -10.8 : 10, s < 0 ? -10 : 10.8);
      k.slab(m.relief, E - 0.2, E + 0.3, U, lowerTop, s < 0 ? -11.8 : 10.8, s < 0 ? -10.8 : 11.8);
    }
  });
  w.about('ulam', () => {
    k.slab(m.shish, -67, -56, U, U + 0.05, -45, 45);
    k.slab(m.shish, -56, E, U, U + 0.02, -10, 10);
    k.wall(m.wave, 'z', -45, 45, -73, -67, U, lowerTop, [{ a: -5, b: 5, y0: U, y1: U + 20 }]);
  });
  // Gold within: floor, walls and ceiling of the Heichal and the Kodesh HaKodashim.
  const gilded = (x0: number, x1: number): void => {
    w.goldFloor(x0, x1, U, floor, 10);
    for (const s of signs) k.slab(room.relief, x0, x1, floor, lowerTop, s < 0 ? -10 : 9.8, s < 0 ? -9.8 : 10);
    k.slab(room.relief, x0, x1, lowerTop - 0.2, lowerTop, -10, 10);
    // A golden moulding at the foot and the head of the wall.
    for (const s of signs) for (const [lo, hi] of [[floor, floor + 0.7], [U + 19, U + 19.6], [lowerTop - 1.2, lowerTop - 0.2]] as const) k.slab(room.gold, x0, x1, lo, hi, s < 0 ? -9.8 : 9.62, s < 0 ? -9.62 : 9.8);
  };
  w.about('heichal', () => {
    gilded(-113, -73);
    k.wall(room.relief, 'z', -10, 10, -73, -72.8, floor, lowerTop, [{ a: -5, b: 5, y0: U, y1: U + 20 }]);
  });
  w.exhibit(store.parts('Ulam: heichal_doors'), [-66, 9, 0], { at: [-67, U, 0] });
  // The golden vine stands on poles over the door of the Heichal. Middos 3:8.
  w.exhibit(store.parts('Ulam: golden_vine'), [-66, 9, 0], { at: [-67, U, 0] });
  // Two Paroches with an amah between them (Amah Traksin), drawn aside. Yoma 5:1.
  w.about('paroches', () => {
    for (const x of [-113.05, -113.95]) {
      drape(w, m.tapestry, x, floor + 0.1, lowerTop - 0.9, 9.7, 2.3, { tiers: 2, depth: 0.34 });
      k.rod(m.gold, [x, lowerTop - 0.7, -9.8], [x, lowerTop - 0.7, 9.8], 0.12, 12);
    }
  });
  // --- Heichal furnishings ---------------------------------------------------------------------
  w.menorahs([{ at: [-100, floor, 7.5] }], 'menorah', [0]);
  w.exhibit(store.parts('Even HaMa’alos'), MENORAH.position, { at: [-100, floor, 7.5] });
  shulchan(w, [-100, floor, -7.5]);
  incenseAltar(w, [-95, floor, 0], 5);
  w.fill('Ulam', [-61, U + 20], 34, 13);
  w.fill('Heichal east', [-82, U + 18], 46, 15);
  w.fill('Heichal west', [-102, U + 18], 46, 15);
  w.fill('Devir', [-121, U + 13.5], 34, 11);
  w.kohenGadolAt('bayis_sheni');
  w.person('lights', [-99, floor, 7.5], WEST);
  w.person('bread', [-100, floor, -5.8], NORTH);
  // --- The Devir is empty. Only the Even HaShtiyah stands there, three etzba'os high. Yoma 5:2 ---
  w.about('sheni_empty_devir', () => {
    gilded(-134, -113);
    k.slab(room.relief, -134, -133.8, floor, lowerTop, -10, 10);
  });
  w.exhibit(store.parts('Kodesh HaKodashim: even_hashtiyah'), [-124, 9, 0], { at: [-124, U, 0] });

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
  // Below the golden floors of Bayis Rishon and above its pavement.
  const y = 0.034;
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
    // One line would cross the floor of the House.
    if (i === -2) for (const s of signs) bar(c, Math.min(s * 17 * AMAH, s * half), c, Math.max(s * 17 * AMAH, s * half), 0.18);
    else bar(c, -half, c, half, 0.18);
  }
  const merged = mergeGeometries(bars.map((b) => b.toNonIndexed()), false);
  if (merged) {
    // Seen from the ground a line is a broad stripe on the pavement, so the plan shows only from above.
    const mesh = new THREE.Mesh(merged, m.gridGold);
    const { opacity } = m.gridGold;
    mesh.onBeforeRender = (_renderer, _scene, camera) => {
      m.gridGold.opacity = opacity * THREE.MathUtils.smoothstep(camera.matrixWorld.elements[13]!, 12, 34);
    };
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

const BUILDERS: Readonly<Record<AlternateEra, (store: Store) => BuiltEra>> = {
  mishkan: buildMishkan,
  shiloh: buildShiloh,
  bayis_rishon: buildRishon,
  bayis_sheni_ezra: buildEzra,
  bayis_sheni: buildSheni,
};

export function buildTempleEras(
  materials: MaterialLibrary,
  thirdTempleGroups: readonly THREE.Object3D[],
  options: TempleErasOptions = {},
): TempleErasController {
  const group = new THREE.Group();
  group.name = 'Temple eras';
  const built = new Map<AlternateEra, BuiltEra>();
  let store: Store | null = null;
  let grid: THREE.Group | null = null;
  let era: TempleEraId = 'bayis_shlishi';
  let atmosphere: AtmosphereState | null = null;
  let shittah: ShittahOptions = DEFAULT_SHITTAH;
  let sequenceActive = false;

  const show = (id: AlternateEra): BuiltEra => {
    const have = built.get(id);
    if (have) return have;
    store ??= new Store(materials, makeMats(materials), thirdTempleGroups, options);
    const next = BUILDERS[id](store);
    next.group.visible = false;
    if (atmosphere) next.setAtmosphere(atmosphere);
    next.applyShittah(shittah);
    if (next.kohenGadol) next.kohenGadol.visible = !sequenceActive;
    group.add(next.group);
    next.group.updateMatrixWorld(true);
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
          grid = footprintGrid(store!.m);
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
    applyShittah(next) {
      shittah = { ...next };
      for (const b of built.values()) b.applyShittah(shittah);
    },
    setSequenceActive(active) {
      sequenceActive = active;
      for (const { kohenGadol } of built.values()) if (kohenGadol) kohenGadol.visible = !active;
    },
  };
}
