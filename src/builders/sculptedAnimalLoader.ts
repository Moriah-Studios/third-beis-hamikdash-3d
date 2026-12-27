/**
 * Lazy HD/Lite sculpted animal swapper for Korbanos sequences (`avodahSequences.ts`)
 * and interactive playthroughs (`playthroughWorld.ts`).
 *
 * - Strictly zero startup bytes: loads ONLY on `high` (`lite` GLB) and `ultra` (`hd` GLB).
 * - Ties the crimson *Lashon shel Zehoris* to the sculpted goat itself (`crimson`), clear of its eyes. Without that option it preserves the
 *   procedural ribbons (`wool`, `ribbon`, `lashon`, `horns_ribbon`, `neck_ribbon`).
 * - Preserved overlays nested in a nodding `animalHead` move to the animal root while the sculpt shows, and go back after. On a sculpt
 *   with bones they follow its head or its neck.
 * - Moves the rigged sculpts (`animalGait.ts`): they breathe and look about, and walk as fast as their root moves. Call `update` once a frame.
 * - Bounds hold each animal in every pose that its bones can take. The sculpt carries `userData.worldBounds`, by which the engine knows
 *   it as a figure that moves (`engine/visibility.ts`), and `onSwap` tells the scene that its meshes have changed.
 * - Enforces `THREE.FrontSide`, `TB_NO_POINT_LIGHTS: ''`, and clean disposal of all cloned skeletons, materials, split geometries & hero
 *   asset refs. This file made the clones, so it alone frees their skeletons, each of them once.
 */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { createHeroAssetScope, type HeroAssetTier } from '../engine/assetLibrary';
import type { QualityPreset } from '../engine/scene';
import { createAnimalGait, WINGS_PER_SECOND, type AnimalGait, type AnimalGaitMode } from './animalGait';

export type SculptedAnimalAsset =
  | 'korban_lamb_sculpt'
  | 'korban_bull_sculpt'
  | 'korban_goat_sculpt'
  | 'korban_dove_sculpt'
  | 'korban_ram_sculpt'
  | 'city_rooster_sculpt';

/** Where the crimson wool is tied: between the horns of the goat that is sent away, or at the throat of the one for Hashem (Yoma 4:2). */
export type CrimsonPlace = 'horns' | 'neck';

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
  /**
   * `korban_goat_sculpt` only: ties a skein that fits this sculpt, in place of the wool of the procedural goat. The material stays with the
   * scene.
   */
  readonly crimson?: { readonly at: CrimsonPlace; readonly material: THREE.Material };
}

export interface SculptedAnimalManagerOptions {
  /** Called when a sculpt has come (`sculpt`) or gone (null), after the meshes below `root` have changed. */
  readonly onSwap?: (root: THREE.Group, sculpt: THREE.Group | null) => void;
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
  /** The space that the animal needs in every pose: in its own metres, and in the world. */
  readonly reach: THREE.Box3;
  readonly bounds: THREE.Box3;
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
const WOOL_NAME_RE = /wool|ribbon|lashon/i;
const FOLLOW_NAME_RE = /wool|ribbon|lashon|wreath/i;
const PRESERVE_NAME_RE = /wool|ribbon|lashon|shadow|contact|beacon/i;
/** The simplified shadow casters of the procedural beasts (`avodahSequences.ts`). The sculpt casts its own shadow. */
const SHADOW_CASTER_RE = /: shadow$/;
/** In `korban_bull_sculpt` the horns span y = 1.215–1.294 m. The eyes, in the same mesh, end at 1.134 m, and the hooves at 0.162 m. */
const BULL_HORN_MIN_Y = 1.175;
const BULL_HORN_MESH = 'bull_horns_hooves';

const isKept = (target: SculptedAnimalTarget, child: THREE.Object3D): boolean =>
  // The sculpt brings a skein of its own.
  target.crimson && WOOL_NAME_RE.test(child.name) ? false : target.keepVisible ? target.keepVisible(child) : PRESERVE_NAME_RE.test(child.name) && !SHADOW_CASTER_RE.test(child.name);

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
  // The part goes where the whole goes. Measured by itself, a mesh with bones gives quantized numbers and not metres.
  out.boundingBox = source.boundingBox?.clone() ?? null;
  out.boundingSphere = source.boundingSphere?.clone() ?? null;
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

/** How the head may be turned (`headTurn`), and what the animals do, with a speed in m/s and a number of moments to look at. */
const REACH_TURNS = [-1.3, -0.65, 0, 0.65, 1.3];
const REACH_OF: Readonly<Record<AnimalGait['kind'], readonly (readonly [AnimalGaitMode, number, number])[]>> = {
  quadruped: [['idle', 0, 14], ['graze', 0, 8], ['auto', 0.6, 10], ['auto', 1.4, 10], ['auto', 2.8, 10]],
  bird: [['idle', 0, 8], ['peck', 0, 26], ['fly', 0, 24], ['auto', 0.45, 10], ['held', 0, 4]],
};
/**
 * A bird may spread its wings, or fold them, at any part of the beat. Half open, a wing is not yet turned, and its tip goes lower than in
 * full flight. So these are looked at together: how far the wings are open, in steps of so many seconds, and the parts of one beat.
 */
const WINGS_OPEN = { steps: 16, seconds: 0.02, parts: 12 } as const;
/** Room beyond the poses that were looked at, as a share of the longest side, and in metres. */
const REACH_SPARE = [0.035, 0.004] as const;

/**
 * Give the skinned meshes of a template bounds that hold them in every pose, and return the bounds of the whole animal. Every clone inherits
 * them, so that Three.js does not measure each clone again.
 *
 * A skinned vertex lies between the places to which its bones carry it. So the boxes of the vertices of each bone, moved with the bones,
 * hold the whole mesh, and no pose needs a walk over all vertices.
 */
function measureReach(template: THREE.Group): THREE.Box3 {
  template.updateMatrixWorld(true);
  const skins: { mesh: THREE.SkinnedMesh; reach: THREE.Box3; parts: { bone: THREE.Bone; box: THREE.Box3 }[] }[] = [];
  const point = new THREE.Vector3();
  const inBone = new THREE.Vector3();
  template.traverse((mesh) => {
    if (!(mesh instanceof THREE.SkinnedMesh)) return;
    const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
    const { bones, boneInverses } = mesh.skeleton;
    const boxes: (THREE.Box3 | undefined)[] = [];
    for (let i = 0; i < position!.count; i++) {
      point.fromBufferAttribute(position as THREE.BufferAttribute, i).applyMatrix4(mesh.bindMatrix);
      for (let k = 0; k < 4; k++) {
        if (skinWeight!.getComponent(i, k) <= 0) continue;
        const b = skinIndex!.getComponent(i, k);
        (boxes[b] ??= new THREE.Box3()).expandByPoint(inBone.copy(point).applyMatrix4(boneInverses[b]!));
      }
    }
    skins.push({ mesh, reach: new THREE.Box3(), parts: boxes.flatMap((box, b) => (box ? [{ bone: bones[b]!, box }] : [])) });
  });
  const toMesh = new THREE.Matrix4();
  const moved = new THREE.Box3();
  const look = (): void => {
    template.updateMatrixWorld(true);
    for (const { mesh, reach, parts } of skins) for (const { bone, box } of parts) {
      reach.union(moved.copy(box).applyMatrix4(toMesh.multiplyMatrices(mesh.bindMatrixInverse, bone.matrixWorld)));
    }
  };
  look();
  for (const headTurn of REACH_TURNS) {
    const gait = createAnimalGait(template, { headTurn });
    if (!gait) break;
    for (const [mode, speed, moments] of REACH_OF[gait.kind]) {
      // Walking and flying begin gently: go on until the pose is reached, and look at the way there too.
      for (let i = 0; i < 9; i++) { gait.update(i * 0.31, 0.1, speed, mode); look(); }
      for (let i = 1; i <= moments; i++) {
        // The wings must be seen in each part of the beat. All else is slower.
        const at = mode === 'fly' ? i * (1 + 1 / moments) / WINGS_PER_SECOND : i * 0.47;
        gait.update(at, speed ? 0.07 : 0.1, speed, mode);
        look();
      }
      gait.reset();
    }
    if (gait.kind !== 'bird') continue;
    // They open to fly, and close while the bird already pecks.
    for (const mode of ['fly', 'peck'] as const) for (let i = 1; i <= WINGS_OPEN.steps; i++) {
      gait.update(0, WINGS_OPEN.seconds, 0, mode);
      // No time passes between the parts of the beat, so the wings stay as far open as they are.
      for (let k = 0; k < WINGS_OPEN.parts; k++) { gait.update(i * 1.7 + (k + i * 0.37) / WINGS_OPEN.parts / WINGS_PER_SECOND, 0, 0, mode); look(); }
    }
    gait.reset();
  }
  template.updateMatrixWorld(true);
  for (const { mesh, reach } of skins) {
    const size = reach.getSize(point);
    reach.expandByScalar(Math.max(size.x, size.y, size.z) * REACH_SPARE[0] + REACH_SPARE[1]);
    mesh.boundingBox = reach;
    mesh.boundingSphere = reach.getBoundingSphere(new THREE.Sphere());
    // The engine reads the box of the geometry when it sorts objects into rooms. The quantized numbers there are not metres.
    mesh.geometry.boundingBox = reach.clone();
    mesh.geometry.boundingSphere = mesh.boundingSphere.clone();
  }
  return new THREE.Box3().setFromObject(template);
}

type Point = readonly [number, number, number];
/** A strand of wool along `path`, `across` wide and `deep` thick (half of each, in metres). Both ends are round, or it is a ring. */
interface Strand { readonly path: readonly Point[]; readonly side: Point; readonly across: number; readonly deep: number; readonly ring?: boolean; readonly steps: number }

/** Join the strands to one geometry with indices, normals, and colours that show the twist of the wool. */
function weaveStrands(strands: readonly Strand[]): THREE.BufferGeometry {
  const around = 8;
  const [positions, normals, uvs, colours, index]: number[][] = [[], [], [], [], []];
  const [tangent, side, out, middle, spoke, facing] = Array.from({ length: 6 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  for (const { path, side: hint, across, deep, ring = false, steps } of strands) {
    const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), ring, 'centripetal');
    const length = curve.getLength();
    const first = positions!.length / 3;
    for (let i = 0; i <= steps; i++) {
      // The rows lie closer at the ends, where the strand closes to a dome.
      const u = ring ? i / steps : 0.5 - 0.5 * Math.cos((i / steps) * Math.PI);
      curve.getPointAt(u, middle);
      curve.getTangentAt(u, tangent);
      side.set(...hint).addScaledVector(tangent, -tangent.dot(side.set(...hint))).normalize();
      out.crossVectors(tangent, side);
      const toEnd = Math.min(u, 1 - u) * length;
      const round = ring || toEnd >= across ? 1 : Math.sqrt(Math.max(0, 1 - (1 - toEnd / across) ** 2));
      const lean = ring || toEnd >= across ? 0 : (1 - toEnd / across) * (u < 0.5 ? -1 : 1);
      for (let j = 0; j <= around; j++) {
        const a = (j / around) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        spoke.copy(side).multiplyScalar(c * across * round).addScaledVector(out, s * deep * round);
        facing.copy(side).multiplyScalar(c / across).addScaledVector(out, s / deep).normalize().multiplyScalar(Math.max(round, 1e-3)).addScaledVector(tangent, lean).normalize();
        positions!.push(middle.x + spoke.x, middle.y + spoke.y, middle.z + spoke.z);
        normals!.push(facing.x, facing.y, facing.z);
        uvs!.push(j / around, (u * length) / 0.05);
        const twist = 0.86 + 0.14 * Math.sin(2 * a + (u * length) / 0.0045);
        colours!.push(twist, twist, twist);
        if (i === steps || j === around) continue;
        const [k, n] = [first + i * (around + 1) + j, around + 1];
        index!.push(k, k + 1, k + n, k + 1, k + n + 1, k + n);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions!, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals!, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs!, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours!, 3));
  geometry.setIndex(index!);
  return geometry;
}

/**
 * The crimson wool on `korban_goat_sculpt`, in the metres of the sculpt at rest.
 *
 * On the horns: the horns leave the crown at y = 0.99 m, 24 mm apart inside and 100 mm outside. The skein goes round both of them, is
 * knotted between them ("between its two horns", Yoma 6:6), and lets its two ends down the middle of the forehead. The eyes lie 43 to
 * 62 mm to each side of that middle, and the ends stay within 21 mm of it.
 *
 * On the neck: three turns, knotted at the throat, the place of its Shechitah (Yoma 4:2, 41b), with the two ends hanging free.
 */
function crimsonStrands(at: CrimsonPlace): Strand[] {
  if (at === 'horns') {
    // Round both horns, just above the hair of the crown. At each height a horn is nearly round, with its middle at (±x, z) and a radius of r.
    const bow = [-90, -60, -30, 0, 30, 60, 90].map((a) => THREE.MathUtils.degToRad(a));
    const turn = (y: number, x: number, z: number, r: number): Strand => ({
      path: [
        ...bow.map((a): Point => [x + r * Math.cos(a), y, z + r * Math.sin(a)]), [0, y, z + r],
        ...bow.map((a): Point => [-x - r * Math.cos(a), y, z - r * Math.sin(a)]), [0, y, z - r],
      ],
      side: [0, 1, 0], across: 0.0058, deep: 0.0052, ring: true, steps: 36,
    });
    const end = (s: number, tip: number): Strand => ({
      path: [[s * 0.004, 1.002, 0.569], [s * 0.0085, 0.988, 0.583], [s * 0.011, 0.9665, 0.6015], [s * 0.0125, 0.9485, 0.6245], [s * 0.0125, 0.925, 0.6465], [s * 0.012, tip, 0.6465 + (0.925 - tip) * 0.8]],
      side: [1, 0, 0], across: 0.0082, deep: 0.0048, steps: 20,
    });
    return [
      turn(0.9985, 0.0289, 0.5283, 0.0308), turn(1.0095, 0.0306, 0.5319, 0.0301), turn(1.0205, 0.0327, 0.5358, 0.0286),
      { path: [[-0.017, 1.006, 0.5705], [0, 1.009, 0.5735], [0.017, 1.006, 0.5705]], side: [0, 1, 0], across: 0.0125, deep: 0.0095, steps: 10 },
      end(1, 0.884), end(-1, 0.899),
    ];
  }
  // Round the neck between the shoulders and the ears. The table gives the radius from the nape round a side to the throat, at 40% and at 50%
  // of the way from the root of the neck to the head.
  const radii: readonly (readonly [number, number])[] = [
    [0.093, 0.084], [0.091, 0.082], [0.08, 0.074], [0.072, 0.068], [0.067, 0.066], [0.071, 0.069], [0.084, 0.08], [0.097, 0.093], [0.101, 0.097],
  ];
  const [root, head] = [new THREE.Vector3(0, 0.723, 0.33), new THREE.Vector3(0, 0.922, 0.501)];
  const along = head.clone().sub(root).normalize();
  const nape = new THREE.Vector3(0, along.z, -along.y);
  const turn = (part: number): Strand => ({
    path: Array.from({ length: 16 }, (_, i): Point => {
      const [near, far] = radii[i > 8 ? 16 - i : i]!;
      const r = near + (far - near) * (part - 0.4) * 10 + 0.0095;
      const a = (i / 16) * Math.PI * 2;
      const p = root.clone().lerp(head, part).addScaledVector(nape, Math.cos(a) * r);
      return [Math.sin(a) * r, p.y, p.z];
    }),
    side: along.toArray(), across: 0.0062, deep: 0.005, ring: true, steps: 40,
  });
  const end = (s: number, tip: number): Strand => ({
    path: [[s * 0.004, 0.728, 0.484], [s * 0.011, 0.712, 0.4935], [s * 0.017, 0.675, 0.4965], [s * 0.019, tip, 0.495]],
    side: [1, 0, 0], across: 0.0085, deep: 0.005, steps: 18,
  });
  return [
    turn(0.345), turn(0.395), turn(0.445),
    { path: [[-0.017, 0.73, 0.4835], [0, 0.7315, 0.4875], [0.017, 0.73, 0.4835]], side: [0, 0.7585, 0.6517], across: 0.0125, deep: 0.0095, steps: 10 },
    end(1, 0.592), end(-1, 0.608),
  ];
}

/** The skein of one of the two goats of Yom Kippur, for `korban_goat_sculpt` in both tiers. On the horns it fits the procedural goat as well. */
export const buildCrimsonSkein = (at: CrimsonPlace): THREE.BufferGeometry => weaveStrands(crimsonStrands(at));

/** Ties the wool to the sculpt while it is at rest and still in its own metres. It rides on the bone of the head or of the neck. */
function tieCrimson(overlay: THREE.Group, { at, material }: NonNullable<SculptedAnimalTarget['crimson']>, geometries: THREE.BufferGeometry[]): void {
  const holder = overlay.getObjectByName(at === 'horns' ? 'head' : 'neck') ?? overlay;
  const skein = new THREE.Mesh(buildCrimsonSkein(at), material);
  skein.name = 'sculpted goat: crimson wool';
  skein.castShadow = skein.receiveShadow = true;
  geometries.push(skein.geometry);
  overlay.updateMatrixWorld(true);
  setLocalMatrix(skein, holder.matrixWorld.clone().invert().multiply(overlay.matrixWorld));
  holder.add(skein);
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

export function createSculptedAnimalManager({ onSwap }: SculptedAnimalManagerOptions = {}): SculptedAnimalManager {
  let activeTier: HeroAssetTier | null = null;
  let disposed = false;
  /** Goes up whenever all sculpts are let go. What was asked for before that may no longer change anything. */
  let generation = 0;
  let registered = 0;
  let lastElapsed = Number.NaN;

  const assetScope = createHeroAssetScope();
  const entries = new Map<SculptedAnimalTarget, readonly NestedOverlay[]>();
  /** Animals of one scene must not move together, and must move the same way each time the scene is built. */
  const phases = new Map<SculptedAnimalTarget, number>();
  const attached = new Map<SculptedAnimalTarget, AttachedAnimal>();
  interface Template { readonly group: THREE.Group; readonly reach: THREE.Box3 }
  const templates = new Map<string, Template>();
  const inflight = new Map<string, Promise<Template | null>>();

  const ensureTemplate = (asset: SculptedAnimalAsset, tier: HeroAssetTier): Promise<Template | null> => {
    const key = `${tier}:${asset}`;
    const cached = templates.get(key);
    if (cached) return Promise.resolve(cached);
    const pending = inflight.get(key);
    if (pending) return pending;
    const own = generation;
    // `releaseAll` has already let go of a load from before. The same file may be asked for again since, and that claim is not ours to touch.
    const isStale = (): boolean => own !== generation;
    const p = assetScope.load(asset, tier)
      .then((group) => {
        if (isStale()) return null;
        const template = { group, reach: measureReach(group) };
        templates.set(key, template);
        inflight.delete(key);
        return template;
      })
      .catch(() => {
        if (isStale()) return null;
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
    // Several meshes may share a skeleton: the gold of the horns hangs on the bones of the horns below it.
    const skeletons = new Set<THREE.Skeleton>();
    a.overlay.traverse((node) => { if (node instanceof THREE.SkinnedMesh) skeletons.add(node.skeleton); });
    for (const skeleton of skeletons) skeleton.dispose();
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
    onSwap?.(target.root, null);
  };

  const mountOne = async (target: SculptedAnimalTarget, tier: HeroAssetTier, gen: number): Promise<void> => {
    if (disposed || gen !== generation || !entries.has(target)) return;
    const tpl = await ensureTemplate(target.asset, tier);
    if (disposed || gen !== generation || !entries.has(target) || !tpl) return;
    detachOne(target);

    const overlay = cloneSkinned(tpl.group) as THREE.Group;
    overlay.name = `sculpted-animal-${target.asset}`;
    const clonedMaterials: THREE.Material[] = [];
    const splitGeometries: THREE.BufferGeometry[] = [];
    if (target.gildHorns && target.asset === 'korban_bull_sculpt') {
      gildBullHorns(overlay, clonedMaterials, splitGeometries);
    }
    // Find the bones while the clone is at rest and still in its own metres.
    if (target.crimson && target.asset === 'korban_goat_sculpt') tieCrimson(overlay, target.crimson, splitGeometries);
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
      if (clonedMaterials.includes(mat) || mat === target.crimson?.material) return;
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
      reach: tpl.reach, bounds: new THREE.Box3(), was: new THREE.Vector3(), moving: false, speed: 0,
    };
    attached.set(target, animal);
    // Take the pose of this moment at once, or a turned head would jump in the next frame.
    if (gait) pose(animal, Number.isNaN(lastElapsed) ? 0 : lastElapsed, 0);
    overlay.updateWorldMatrix(true, true);
    overlay.userData.worldBounds = animal.bounds.copy(tpl.reach).applyMatrix4(overlay.matrixWorld);
    onSwap?.(target.root, overlay);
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
    generation += 1;
    for (const t of [...attached.keys()]) detachOne(t);
    assetScope.releaseAll();
    templates.clear();
    inflight.clear();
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
        if (!isShown(animal.target.root)) { animal.moving = false; continue; }
        // The engine keeps this box and reads it in each frame.
        animal.bounds.copy(animal.reach).applyMatrix4(animal.overlay.matrixWorld);
        if (!animal.gait) continue;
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
      releaseAll();
      activeTier = next;
      if (next) {
        const gen = generation;
        for (const t of entries.keys()) void mountOne(t, next, gen);
      }
    },
    dispose() {
      disposed = true;
      releaseAll();
      entries.clear();
      phases.clear();
    },
  };
}
