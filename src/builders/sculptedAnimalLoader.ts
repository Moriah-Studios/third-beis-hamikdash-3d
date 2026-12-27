/**
 * Lazy HD/Lite sculpted animal swapper for Korbanos sequences (`avodahSequences.ts`)
 * and interactive playthroughs (`playthroughWorld.ts`).
 *
 * - Strictly zero startup bytes: loads ONLY on `high` (`lite` GLB) and `ultra` (`hd` GLB).
 * - Preserves procedural crimson *Lashon shel Zehoris* ribbons (`wool`, `ribbon`, `lashon`, `horns_ribbon`, `neck_ribbon`).
 * - Preserved overlays nested in a nodding `animalHead` move to the animal root while the sculpt shows, and go back after. On a sculpt
 *   with bones they follow its head or its neck.
 * - Moves the rigged sculpts (`animalGait.ts`): they breathe and look about, and walk as fast as their root moves. Call `update` once a frame.
 * - Enforces `THREE.FrontSide`, `TB_NO_POINT_LIGHTS: ''`, and clean disposal of all cloned skeletons, materials, split geometries & hero
 *   asset refs.
 */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { createHeroAssetScope, type HeroAssetTier } from '../engine/assetLibrary';
import type { QualityPreset } from '../engine/scene';
import { createAnimalGait, type AnimalGait, type AnimalGaitMode } from './animalGait';

export type SculptedAnimalAsset =
  | 'korban_lamb_sculpt'
  | 'korban_bull_sculpt'
  | 'korban_goat_sculpt'
  | 'korban_dove_sculpt'
  | 'korban_ram_sculpt'
  | 'city_rooster_sculpt';

/** Where a preserved overlay sits on the sculpt, in the sculpt's own metres (before the target's scale, position and yaw). */
export interface SculptedOverlayAttachment {
  /** Name of the preserved procedural object. */
  readonly name: string;
  readonly position: readonly [number, number, number];
  /** Euler angles in radians, order YXZ: turn with the head first, then tilt. */
  readonly rotation?: readonly [number, number, number];
  readonly scale?: number;
}

export interface SculptedAnimalTarget {
  /** Procedural animal root group (origin at feet y = 0, facing +Z). */
  readonly root: THREE.Group;
  readonly asset: SculptedAnimalAsset;
  /** One number, or one for each axis when the root itself is stretched. */
  readonly scale?: number | readonly [number, number, number];
  readonly position?: readonly [number, number, number];
  readonly rotationY?: number;
  /** Turn of the neck in radians, about the upright axis through its root. Positive turns to the left of the animal (+X). */
  readonly headTurn?: number;
  /** From 0 (free) to 1: how still the head stays, for example under the hands of its owner. */
  readonly calm?: number;
  /** What the animal does. By default it stands, and walks when its root moves. */
  readonly mode?: AnimalGaitMode;
  /** Finds other objects that the sculpt replaces, such as horns that a stage adds to its own beast. They are hidden while it shows. */
  readonly replaces?: () => readonly THREE.Object3D[];
  /** Optional coat multiplier tint (e.g., reddish-chestnut Parah Adumah or cream/spotted sheep). */
  readonly tintHex?: number;
  /**
   * Optional predicate selecting procedural objects to keep visible (e.g. crimson Lashon shel Zehoris ribbon & contact shadow).
   * It is asked about the children of `root`, and about the children of any group that it does not keep.
   */
  readonly keepVisible?: (child: THREE.Object3D) => boolean;
  /** Overlay the sculpted bull's own horns with gold (Bikkurim 3:3). Its hooves, eyes and nostrils stay dark horn. */
  readonly gildHorns?: boolean;
  /** Optional new seat for the olive wreath, whose procedural place does not fit the sculpted head. */
  readonly wreathAttachment?: SculptedOverlayAttachment;
}

/** A preserved object below a hidden group, with its place at rest: relative to the group, and to the animal root. */
interface NestedOverlay {
  readonly object: THREE.Object3D;
  readonly parent: THREE.Object3D;
  readonly local: THREE.Matrix4;
  readonly inRoot: THREE.Matrix4;
}

/** A preserved object that a bone carries. `offset` is its place relative to the bone. */
interface Follower {
  readonly object: THREE.Object3D;
  readonly bone: THREE.Object3D;
  readonly offset: THREE.Matrix4;
  /** Its place at rest, for when the sculpt leaves. Null for an overlay that goes back to its own group. */
  readonly home: THREE.Matrix4 | null;
}

interface AttachedAnimal {
  readonly target: SculptedAnimalTarget;
  readonly overlay: THREE.Group;
  readonly clonedMaterials: THREE.Material[];
  readonly splitGeometries: THREE.BufferGeometry[];
  readonly hiddenChildren: THREE.Object3D[];
  readonly movedOverlays: readonly NestedOverlay[];
  readonly followers: readonly Follower[];
  readonly gait: AnimalGait | null;
  /** Where the root was in the frame before, in the world, and how fast it moves. */
  readonly was: THREE.Vector3;
  moving: boolean;
  speed: number;
}

export interface SculptedAnimalManager {
  register(target: SculptedAnimalTarget): () => void;
  setQuality(quality: QualityPreset): void;
  /** Move all animals in view. `dt` in seconds: without it, the time since the last call. A clock that stands still gives a still picture. */
  update(elapsed: number, dt?: number): void;
  /** Whether the sculpt of this animal is in view now, with bones that walk. */
  isRigged(root: THREE.Object3D): boolean;
  dispose(): void;
}

/** A root that moves faster than this was put somewhere else. It did not walk there. */
const TELEPORT_MPS = 14;
/** Where the wool of an animal keeps its place at rest while a bone carries it. */
const HOME_KEY = 'sculptedAnimalHome';
const FOLLOW_NAME_RE = /wool|ribbon|lashon|wreath/i;
const PRESERVE_NAME_RE = /wool|ribbon|lashon|shadow|contact|beacon/i;
/** The simplified shadow casters of the procedural beasts (`avodahSequences.ts`). The sculpt casts its own shadow. */
const SHADOW_CASTER_RE = /: shadow$/;
/** In `korban_bull_sculpt` the horns span y = 1.215–1.294 m. The eyes, in the same mesh, end at 1.134 m, and the hooves at 0.162 m. */
const BULL_HORN_MIN_Y = 1.175;
const BULL_HORN_MESH = 'bull_horns_hooves';

const isKept = (target: SculptedAnimalTarget, child: THREE.Object3D): boolean =>
  target.keepVisible ? target.keepVisible(child) : PRESERVE_NAME_RE.test(child.name) && !SHADOW_CASTER_RE.test(child.name);

const setLocalMatrix = (object: THREE.Object3D, matrix: THREE.Matrix4): void => {
  matrix.decompose(object.position, object.quaternion, object.scale);
  object.updateMatrix();
};

/** Find the preserved objects below groups that will be hidden. Call this while the animal is at rest, before its head nods. */
function findNestedOverlays(target: SculptedAnimalTarget): NestedOverlay[] {
  const found: NestedOverlay[] = [];
  const walk = (parent: THREE.Object3D, parentInRoot: THREE.Matrix4): void => {
    for (const object of parent.children) {
      object.updateMatrix();
      if (isKept(target, object)) {
        if (parent !== target.root) {
          found.push({ object, parent, local: object.matrix.clone(), inRoot: parentInRoot.clone().multiply(object.matrix) });
        }
      } else if (object instanceof THREE.Group) {
        walk(object, parentInRoot.clone().multiply(object.matrix));
      }
    }
  };
  walk(target.root, new THREE.Matrix4());
  return found;
}

/** Copy some triangles (given by their first index) to a new indexed geometry with buffers of the exact size. */
function extractTriangles(source: THREE.BufferGeometry, triangles: readonly number[]): THREE.BufferGeometry {
  const index = source.index!;
  const remap = new Map<number, number>();
  const newIndex = new Uint16Array(triangles.length * 3);
  let n = 0;
  for (const start of triangles) {
    for (let k = 0; k < 3; k++) {
      const old = index.getX(start + k);
      let fresh = remap.get(old);
      if (fresh === undefined) remap.set(old, (fresh = remap.size));
      newIndex[n++] = fresh;
    }
  }
  const out = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes)) {
    // Keep the type of the numbers: WebGPU reads the bone indices as integers, and positions may be quantized.
    const array = attribute instanceof THREE.InterleavedBufferAttribute ? attribute.data.array : attribute.array;
    const Numbers = array.constructor as new (length: number) => THREE.TypedArray;
    const size = attribute.itemSize;
    const copy = new THREE.BufferAttribute(new Numbers(remap.size * size), size, attribute.normalized);
    for (const [old, fresh] of remap) {
      for (let c = 0; c < size; c++) copy.setComponent(fresh, c, attribute.getComponent(old, c));
    }
    out.setAttribute(name, copy);
  }
  out.setIndex(new THREE.BufferAttribute(newIndex, 1));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

/**
 * Split the horns from the hooves, eyes and nostrils that share their mesh. `toSculpt` maps the mesh to the sculpt's metres. On a mesh with
 * bones the raw numbers are quantized, and only the bones at rest give metres, so ask the mesh for each vertex.
 */
function splitHorns(mesh: THREE.Mesh, toSculpt: THREE.Matrix4): { horns: THREE.BufferGeometry; rest: THREE.BufferGeometry } | null {
  const source = mesh.geometry as THREE.BufferGeometry;
  const index = source.index;
  const position = source.attributes.position;
  if (!index || !position || position.count > 65535) return null;
  const vertex = new THREE.Vector3();
  const isHorn = Array.from({ length: position.count }, (_, i) =>
    mesh.getVertexPosition(i, vertex).applyMatrix4(toSculpt).y > BULL_HORN_MIN_Y);
  const horns: number[] = [];
  const rest: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    (isHorn[index.getX(i)] && isHorn[index.getX(i + 1)] && isHorn[index.getX(i + 2)] ? horns : rest).push(i);
  }
  if (!horns.length || !rest.length) return null;
  return { horns: extractTriangles(source, horns), rest: extractTriangles(source, rest) };
}

const tierForQuality = (q: QualityPreset): HeroAssetTier | null =>
  q === 'ultra' ? 'hd' : q === 'high' ? 'lite' : null;

/** Give the horns of a bull overlay (at its own scale, not yet placed) a gold mesh of their own. */
function gildBullHorns(overlay: THREE.Group, materials: THREE.Material[], geometries: THREE.BufferGeometry[]): void {
  const mesh = overlay.getObjectByName(BULL_HORN_MESH);
  if (!(mesh instanceof THREE.Mesh)) return;
  overlay.updateMatrixWorld(true);
  const parts = splitHorns(mesh, overlay.matrixWorld.clone().invert().multiply(mesh.matrixWorld));
  if (!parts) return;
  const gold = new THREE.MeshStandardMaterial({ color: 0xe6b83a, metalness: 0.90, roughness: 0.25, side: THREE.FrontSide });
  gold.name = 'bull_gilded_horn_mat';
  gold.defines = { ...gold.defines, TB_NO_POINT_LIGHTS: '' };
  let horns: THREE.Mesh;
  if (mesh instanceof THREE.SkinnedMesh) {
    // The same bones carry the gold, so it moves with the head.
    const skinned = new THREE.SkinnedMesh(parts.horns, gold);
    skinned.bind(mesh.skeleton, mesh.bindMatrix);
    skinned.boundingBox = mesh.boundingBox?.clone() ?? null;
    skinned.boundingSphere = mesh.boundingSphere?.clone() ?? null;
    horns = skinned;
  } else horns = new THREE.Mesh(parts.horns, gold);
  horns.name = 'bull_gilded_horns';
  mesh.geometry = parts.rest;
  mesh.add(horns);
  materials.push(gold);
  geometries.push(parts.horns, parts.rest);
}

/**
 * Bounds of the skinned meshes of a template, in metres, with room for a raised head and a long stride. Every clone inherits them, so that
 * Three.js does not measure each clone again.
 */
function measureSkins(template: THREE.Group): void {
  template.updateMatrixWorld(true);
  template.traverse((node) => {
    if (!(node instanceof THREE.SkinnedMesh)) return;
    node.computeBoundingBox();
    const box = node.boundingBox!;
    const size = box.getSize(new THREE.Vector3());
    box.expandByScalar(Math.max(size.x, size.y, size.z) * 0.18);
    node.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    // The engine reads the box of the geometry when it sorts objects into rooms. The quantized numbers there are not metres.
    node.geometry.boundingBox = box.clone();
    node.geometry.boundingSphere = node.boundingSphere.clone();
  });
}

/** The wreath and the wool ride on the bone that they are tied to: the neck when they lie nearer to its middle than to the crown. */
function findFollowers(target: SculptedAnimalTarget, overlay: THREE.Group, moved: readonly NestedOverlay[]): Follower[] {
  const [neck, head] = [overlay.getObjectByName('neck'), overlay.getObjectByName('head')];
  if (!neck || !head) return [];
  overlay.updateMatrix();
  // The overlay is not in the scene yet: its world is the frame of the root.
  overlay.updateMatrixWorld(true);
  const crown = new THREE.Vector3().setFromMatrixPosition(head.matrixWorld);
  const middle = new THREE.Vector3().setFromMatrixPosition(neck.matrixWorld).lerp(crown, 0.45);
  const nested = new Set(moved.map(({ object }) => object));
  const followers: Follower[] = [];
  const box = new THREE.Box3();
  const local = new THREE.Box3();
  for (const object of target.root.children) {
    if (!nested.has(object) && !(isKept(target, object) && FOLLOW_NAME_RE.test(object.name))) continue;
    if (/shadow|contact|beacon/i.test(object.name)) continue;
    object.updateMatrix();
    box.makeEmpty();
    const walk = (part: THREE.Object3D, inRoot: THREE.Matrix4): void => {
      if (part instanceof THREE.Mesh) {
        const geometry = part.geometry as THREE.BufferGeometry;
        if (!geometry.boundingBox) geometry.computeBoundingBox();
        box.union(local.copy(geometry.boundingBox!).applyMatrix4(inRoot));
      }
      for (const child of part.children) { child.updateMatrix(); walk(child, inRoot.clone().multiply(child.matrix)); }
    };
    walk(object, object.matrix.clone());
    const centre = box.isEmpty() ? new THREE.Vector3().setFromMatrixPosition(object.matrix) : box.getCenter(new THREE.Vector3());
    const bone = centre.distanceTo(middle) < centre.distanceTo(crown) ? neck : head;
    followers.push({
      object, bone,
      offset: bone.matrixWorld.clone().invert().multiply(object.matrix),
      home: nested.has(object) ? null : object.matrix.clone(),
    });
  }
  return followers;
}

const isShown = (object: THREE.Object3D): boolean => {
  for (let o: THREE.Object3D | null = object; o; o = o.parent) if (!o.visible) return false;
  return true;
};

const followed = new THREE.Matrix4();
const herePoint = new THREE.Vector3();

export function createSculptedAnimalManager(): SculptedAnimalManager {
  let activeTier: HeroAssetTier | null = null;
  let disposed = false;
  let generation = 0;
  let registered = 0;
  let lastElapsed = Number.NaN;

  const assetScope = createHeroAssetScope();
  const entries = new Map<SculptedAnimalTarget, readonly NestedOverlay[]>();
  /** Animals of one scene must not move together, and must move the same way each time the scene is built. */
  const phases = new Map<SculptedAnimalTarget, number>();
  const attached = new Map<SculptedAnimalTarget, AttachedAnimal>();
  const templates = new Map<string, THREE.Group>();
  const inflight = new Map<string, Promise<THREE.Group | null>>();

  const ensureTemplate = (asset: SculptedAnimalAsset, tier: HeroAssetTier): Promise<THREE.Group | null> => {
    const key = `${tier}:${asset}`;
    const cached = templates.get(key);
    if (cached) return Promise.resolve(cached);
    const pending = inflight.get(key);
    if (pending) return pending;
    const p = assetScope.load(asset, tier)
      .then((grp) => {
        inflight.delete(key);
        if (disposed || !grp) {
          assetScope.release(asset, tier);
          return null;
        }
        measureSkins(grp);
        templates.set(key, grp);
        return grp;
      })
      .catch(() => {
        inflight.delete(key);
        assetScope.release(asset, tier);
        return null;
      });
    inflight.set(key, p);
    return p;
  };

  const detachOne = (target: SculptedAnimalTarget): void => {
    const a = attached.get(target);
    if (!a) return;
    a.overlay.removeFromParent();
    a.gait?.dispose();
    a.overlay.traverse((node) => { if (node instanceof THREE.SkinnedMesh) node.skeleton.dispose(); });
    for (const m of a.clonedMaterials) m.dispose();
    for (const g of a.splitGeometries) g.dispose();
    for (const { object, home } of a.followers) {
      if (!home) continue;
      setLocalMatrix(object, home);
      delete object.userData[HOME_KEY];
    }
    for (const { object, parent, local } of a.movedOverlays) {
      parent.add(object);
      setLocalMatrix(object, local);
    }
    for (const ch of a.hiddenChildren) ch.visible = true;
    attached.delete(target);
  };

  const mountOne = async (target: SculptedAnimalTarget, tier: HeroAssetTier, gen: number): Promise<void> => {
    if (disposed || gen !== generation || !entries.has(target)) return;
    const tpl = await ensureTemplate(target.asset, tier);
    if (disposed || gen !== generation || !entries.has(target) || !tpl) return;
    detachOne(target);

    const overlay = cloneSkinned(tpl) as THREE.Group;
    overlay.name = `sculpted-animal-${target.asset}`;
    const clonedMaterials: THREE.Material[] = [];
    const splitGeometries: THREE.BufferGeometry[] = [];
    if (target.gildHorns && target.asset === 'korban_bull_sculpt') {
      gildBullHorns(overlay, clonedMaterials, splitGeometries);
    }
    // Find the bones while the clone is at rest and still in its own metres.
    const gait = createAnimalGait(overlay, { phase: phases.get(target) ?? 0, headTurn: target.headTurn, calm: target.calm });
    if (typeof target.scale === 'number') overlay.scale.setScalar(target.scale);
    else if (target.scale) overlay.scale.set(...target.scale);
    if (target.position) overlay.position.set(target.position[0], target.position[1], target.position[2]);
    if (target.rotationY !== undefined) overlay.rotation.y = target.rotationY;

    const tint = target.tintHex !== undefined ? new THREE.Color(target.tintHex) : null;
    overlay.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = true;
      node.receiveShadow = true;
      const mat = node.material;
      if (clonedMaterials.includes(mat)) return;
      if (mat instanceof THREE.MeshStandardMaterial) {
        const cloned = mat.clone();
        cloned.side = THREE.FrontSide;
        cloned.defines = { ...cloned.defines, TB_NO_POINT_LIGHTS: '' };
        if (tint && /coat|fleece|hide|body/i.test(cloned.name)) {
          cloned.color.multiply(tint);
        }
        clonedMaterials.push(cloned);
        node.material = cloned;
      }
    });

    // The procedural head is hidden, so its overlays must leave it.
    const movedOverlays = entries.get(target)!;
    overlay.updateMatrix();
    for (const { object, inRoot } of movedOverlays) {
      target.root.add(object);
      const seat = target.wreathAttachment;
      if (seat && seat.name === object.name) {
        const [x, y, z] = seat.rotation ?? [0, 0, 0];
        setLocalMatrix(object, new THREE.Matrix4().compose(
          new THREE.Vector3(...seat.position),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')),
          new THREE.Vector3().setScalar(seat.scale ?? 1),
        ).premultiply(overlay.matrix));
      } else {
        setLocalMatrix(object, inRoot);
      }
    }

    const followers = gait ? findFollowers(target, overlay, movedOverlays) : [];
    // A copy of this animal may be made while its head is up. It finds the place at rest here.
    for (const { object, home } of followers) if (home) object.userData[HOME_KEY] = home.toArray();

    const hiddenChildren: THREE.Object3D[] = [];
    for (const child of target.root.children) {
      if (!child.visible || isKept(target, child)) continue;
      child.visible = false;
      hiddenChildren.push(child);
    }
    for (const other of target.replaces?.() ?? []) {
      if (!other.visible) continue;
      other.visible = false;
      hiddenChildren.push(other);
    }

    target.root.add(overlay);
    const animal: AttachedAnimal = {
      target, overlay, clonedMaterials, splitGeometries, hiddenChildren, movedOverlays, followers, gait,
      was: new THREE.Vector3(), moving: false, speed: 0,
    };
    attached.set(target, animal);
    // Take the pose of this moment at once, or a turned head would jump in the next frame.
    if (gait) pose(animal, Number.isNaN(lastElapsed) ? 0 : lastElapsed, 0);
  };

  /** Seat the animal in its pose, and bring along what its head and neck carry. */
  const pose = (animal: AttachedAnimal, elapsed: number, dt: number): void => {
    animal.gait!.update(elapsed, dt, animal.speed, animal.target.mode);
    const { followers, target } = animal;
    for (let i = 0; i < followers.length; i++) {
      const { object, bone, offset } = followers[i]!;
      bone.updateWorldMatrix(true, false);
      followed.copy(target.root.matrixWorld).invert().multiply(bone.matrixWorld).multiply(offset);
      setLocalMatrix(object, followed);
    }
  };

  const releaseAll = (): void => {
    for (const t of [...attached.keys()]) detachOne(t);
    assetScope.releaseAll();
    templates.clear();
  };

  return {
    register(target) {
      for (const child of target.root.children) {
        const home = child.userData[HOME_KEY] as number[] | undefined;
        if (!home) continue;
        setLocalMatrix(child, followed.fromArray(home));
        delete child.userData[HOME_KEY];
      }
      entries.set(target, findNestedOverlays(target));
      phases.set(target, (registered++ * 3.77) % 61);
      if (activeTier && !disposed) {
        void mountOne(target, activeTier, generation);
      }
      return () => {
        entries.delete(target);
        phases.delete(target);
        detachOne(target);
      };
    },
    isRigged(root) {
      for (const [target, animal] of attached) if (target.root === root) return animal.gait !== null;
      return false;
    },
    update(elapsed, dt) {
      const since = dt ?? (Number.isNaN(lastElapsed) ? 0 : elapsed - lastElapsed);
      const step = since > 0 ? since : 0;
      lastElapsed = elapsed;
      for (const animal of attached.values()) {
        if (!animal.gait || !isShown(animal.target.root)) { animal.moving = false; continue; }
        // The world matrices are those of the frame before. That is soon enough to see how fast the root goes.
        const m = animal.target.root.matrixWorld.elements;
        herePoint.set(m[12]!, m[13]!, m[14]!);
        if (step > 0) {
          const pace = animal.moving ? Math.hypot(herePoint.x - animal.was.x, herePoint.z - animal.was.z) / step : 0;
          const o = animal.overlay.matrixWorld.elements;
          const size = Math.hypot(o[8]!, o[9]!, o[10]!) || 1;
          const speed = pace < TELEPORT_MPS ? pace / size : 0;
          animal.speed += (speed - animal.speed) * (1 - Math.exp(-step * 12));
          if (animal.speed < 0.02) animal.speed = 0;
        }
        animal.was.copy(herePoint);
        animal.moving = true;
        pose(animal, elapsed, step);
      }
    },
    setQuality(quality) {
      if (disposed) return;
      const next = tierForQuality(quality);
      if (next === activeTier) return;
      generation += 1;
      releaseAll();
      activeTier = next;
      if (next) {
        const gen = generation;
        for (const t of entries.keys()) void mountOne(t, next, gen);
      }
    },
    dispose() {
      disposed = true;
      generation += 1;
      releaseAll();
      entries.clear();
      phases.clear();
      inflight.clear();
    },
  };
}
