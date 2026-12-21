/**
 * Lazy HD/Lite sculpted animal swapper for Korbanos sequences (`avodahSequences.ts`)
 * and interactive playthroughs (`playthroughWorld.ts`).
 *
 * - Strictly zero startup bytes: loads ONLY on `high` (`lite` GLB) and `ultra` (`hd` GLB).
 * - Preserves procedural crimson *Lashon shel Zehoris* ribbons (`wool`, `ribbon`, `lashon`, `horns_ribbon`, `neck_ribbon`).
 * - Preserved overlays nested in a nodding `animalHead` move to the animal root while the sculpt shows, and go back after.
 * - Enforces `THREE.FrontSide`, `TB_NO_POINT_LIGHTS: ''`, and clean disposal of all cloned materials, split geometries & hero asset refs.
 */
import * as THREE from 'three';
import { disposeHeroAsset, loadHeroAsset, type HeroAssetTier } from '../engine/assetLibrary';
import type { QualityPreset } from '../engine/scene';

export type SculptedAnimalAsset =
  | 'korban_lamb_sculpt'
  | 'korban_bull_sculpt'
  | 'korban_goat_sculpt'
  | 'korban_dove_sculpt';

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
  readonly scale?: number;
  readonly position?: readonly [number, number, number];
  readonly rotationY?: number;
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

interface AttachedAnimal {
  readonly target: SculptedAnimalTarget;
  readonly overlay: THREE.Group;
  readonly clonedMaterials: THREE.Material[];
  readonly splitGeometries: THREE.BufferGeometry[];
  readonly hiddenChildren: THREE.Object3D[];
  readonly movedOverlays: readonly NestedOverlay[];
}

export interface SculptedAnimalManager {
  register(target: SculptedAnimalTarget): () => void;
  setQuality(quality: QualityPreset): void;
  dispose(): void;
}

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
    const size = attribute.itemSize;
    const data = new Float32Array(remap.size * size);
    for (const [old, fresh] of remap) {
      for (let c = 0; c < size; c++) data[fresh * size + c] = attribute.getComponent(old, c);
    }
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  out.setIndex(new THREE.BufferAttribute(newIndex, 1));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

/** Split the horns from the hooves, eyes and nostrils that share their mesh. `toSculpt` maps the mesh to the sculpt's metres. */
function splitHorns(source: THREE.BufferGeometry, toSculpt: THREE.Matrix4): { horns: THREE.BufferGeometry; rest: THREE.BufferGeometry } | null {
  const index = source.index;
  const position = source.attributes.position;
  if (!index || !position || position.count > 65535) return null;
  const vertex = new THREE.Vector3();
  const isHorn = Array.from({ length: position.count }, (_, i) =>
    vertex.fromBufferAttribute(position, i).applyMatrix4(toSculpt).y > BULL_HORN_MIN_Y);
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
  const parts = splitHorns(mesh.geometry as THREE.BufferGeometry, overlay.matrixWorld.clone().invert().multiply(mesh.matrixWorld));
  if (!parts) return;
  const gold = new THREE.MeshStandardMaterial({ color: 0xe6b83a, metalness: 0.90, roughness: 0.25, side: THREE.FrontSide });
  gold.name = 'bull_gilded_horn_mat';
  gold.defines = { ...gold.defines, TB_NO_POINT_LIGHTS: '' };
  const horns = new THREE.Mesh(parts.horns, gold);
  horns.name = 'bull_gilded_horns';
  mesh.geometry = parts.rest;
  mesh.add(horns);
  materials.push(gold);
  geometries.push(parts.horns, parts.rest);
}

export function createSculptedAnimalManager(): SculptedAnimalManager {
  let activeTier: HeroAssetTier | null = null;
  let disposed = false;
  let generation = 0;

  const entries = new Map<SculptedAnimalTarget, readonly NestedOverlay[]>();
  const attached = new Map<SculptedAnimalTarget, AttachedAnimal>();
  const templates = new Map<string, THREE.Group>();
  const inflight = new Map<string, Promise<THREE.Group | null>>();

  const ensureTemplate = (asset: SculptedAnimalAsset, tier: HeroAssetTier): Promise<THREE.Group | null> => {
    const key = `${tier}:${asset}`;
    const cached = templates.get(key);
    if (cached) return Promise.resolve(cached);
    const pending = inflight.get(key);
    if (pending) return pending;
    const p = loadHeroAsset(asset, tier)
      .then((grp) => {
        inflight.delete(key);
        if (disposed || !grp) return null;
        templates.set(key, grp);
        return grp;
      })
      .catch(() => {
        inflight.delete(key);
        return null;
      });
    inflight.set(key, p);
    return p;
  };

  const detachOne = (target: SculptedAnimalTarget): void => {
    const a = attached.get(target);
    if (!a) return;
    a.overlay.removeFromParent();
    for (const m of a.clonedMaterials) m.dispose();
    for (const g of a.splitGeometries) g.dispose();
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

    const overlay = tpl.clone(true);
    overlay.name = `sculpted-animal-${target.asset}`;
    const clonedMaterials: THREE.Material[] = [];
    const splitGeometries: THREE.BufferGeometry[] = [];
    if (target.gildHorns && target.asset === 'korban_bull_sculpt') {
      gildBullHorns(overlay, clonedMaterials, splitGeometries);
    }
    if (target.scale !== undefined) overlay.scale.setScalar(target.scale);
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

    // The sculpt's head does not nod, so its overlays must leave the head that does.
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

    const hiddenChildren: THREE.Object3D[] = [];
    for (const child of target.root.children) {
      if (!child.visible || isKept(target, child)) continue;
      child.visible = false;
      hiddenChildren.push(child);
    }

    target.root.add(overlay);
    attached.set(target, { target, overlay, clonedMaterials, splitGeometries, hiddenChildren, movedOverlays });
  };

  const releaseAll = (): void => {
    for (const t of [...attached.keys()]) detachOne(t);
    for (const key of templates.keys()) {
      const sep = key.indexOf(':');
      if (sep > 0) {
        disposeHeroAsset(key.slice(sep + 1) as SculptedAnimalAsset, key.slice(0, sep) as HeroAssetTier);
      }
    }
    templates.clear();
  };

  return {
    register(target) {
      entries.set(target, findNestedOverlays(target));
      if (activeTier && !disposed) {
        void mountOne(target, activeTier, generation);
      }
      return () => {
        entries.delete(target);
        detachOne(target);
      };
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
      inflight.clear();
    },
  };
}
