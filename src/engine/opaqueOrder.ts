/**
 * Draw order of the opaque meshes, for `renderer.setOpaqueSort` on WebGL2 and WebGPU.
 *
 * Three's own order for WebGL2 goes by material first and by depth only within one material. So a wall that another
 * wall hides is often drawn first, shaded in full, and then painted over: in the court of the Third Temple each pixel
 * was shaded 2.7 times, in its Heichal 2.5 times. The stone, sky-light and shadow shaders are the largest cost of the
 * picture, so here the depth decides and the material only settles what is about equally far away:
 *
 *  1. `groupOrder` and `renderOrder`, as in three.
 *  2. The depth, in steps that grow with it: 26 m at the eye, 75 m at a distance of 150 m. Neighbours with one material
 *     still share its set-up, and each change of material costs the CPU 10 to 20 µs. Even steps of 16 m shaded no
 *     fewer pixels on average, for 25 to 60 more changes in a frame.
 *  3. The material, then the exact depth, then the id, so that the order never depends on chance.
 *
 * The depth of a mesh is the distance from the eye to its centre plus a share of its size. A wide floor or a hillside
 * has its centre close by but fills what lies behind the things that stand on it, so it comes after them.
 */

interface Point { x: number; y: number; z: number }
interface Ball { center: Point; radius: number }

/** What three r188 keeps for each draw, on both back ends. */
export interface OpaqueItem {
  id: number;
  groupOrder: number;
  renderOrder: number;
  object: {
    matrixWorld: { elements: ArrayLike<number> };
    boundingSphere?: Ball | null;
  };
  geometry: { boundingSphere?: Ball | null } | null;
  material: { id: number };
  /** WebGL2 only: meshes of one material that need another program, such as instanced ones. */
  materialVariant?: number;
  /**
   * Three keeps and reuses these records, so the depth worked out for one draw list stays with its record. The id
   * stands for the mesh: a reference would keep a mesh alive after it has left the scene.
   */
  tbId?: number;
  tbFrame?: number;
  tbDepth?: number;
  tbStep?: number;
}

/** Share of the radius of a mesh that is added to the depth of its centre. */
const SIZE_SHARE = 0.3;
/** Metres that are added before the logarithm: the larger, the wider the first steps. */
const STEP_OFFSET = 64;
/** Steps for each doubling of the distance. */
const STEPS_PER_DOUBLING = 2;

const eye: Point = { x: 0, y: 0, z: 0 };
let frame = 0;

/** Call once per frame, before the draw, with the place of the camera in the world. */
export function setOrderEye({ x, y, z }: Point): void {
  eye.x = x;
  eye.y = y;
  eye.z = z;
  frame++;
}

/**
 * Distance used for the order, in metres. Worked out once per mesh and frame. Three's own `z` runs along the view axis,
 * so indoors a hall behind the camera would count as nearer than the wall in front of it.
 */
export function opaqueDepth(item: OpaqueItem): number {
  if (item.tbId === item.id && item.tbFrame === frame) return item.tbDepth!;
  const { object } = item;
  const e = object.matrixWorld.elements;
  // The same sphere that three culls by.
  const ball = object.boundingSphere ?? item.geometry?.boundingSphere;
  let depth = 0;
  if (ball) {
    const { center: { x, y, z }, radius } = ball;
    const scale = Math.sqrt(Math.max(
      e[0]! * e[0]! + e[1]! * e[1]! + e[2]! * e[2]!,
      e[4]! * e[4]! + e[5]! * e[5]! + e[6]! * e[6]!,
      e[8]! * e[8]! + e[9]! * e[9]! + e[10]! * e[10]!));
    depth = SIZE_SHARE * radius * scale + Math.hypot(
      e[0]! * x + e[4]! * y + e[8]! * z + e[12]! - eye.x,
      e[1]! * x + e[5]! * y + e[9]! * z + e[13]! - eye.y,
      e[2]! * x + e[6]! * y + e[10]! * z + e[14]! - eye.z);
  }
  item.tbId = item.id;
  item.tbFrame = frame;
  // An empty mesh has a sphere of radius -1.
  item.tbDepth = Number.isFinite(depth) ? Math.max(depth, 0) : 0;
  item.tbStep = Math.floor(Math.log2(item.tbDepth + STEP_OFFSET) * STEPS_PER_DOUBLING);
  return item.tbDepth;
}

export function compareOpaque(a: OpaqueItem, b: OpaqueItem): number {
  if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
  if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
  const depthA = opaqueDepth(a);
  const depthB = opaqueDepth(b);
  if (a.tbStep !== b.tbStep) return a.tbStep! - b.tbStep!;
  if (a.material.id !== b.material.id) return a.material.id - b.material.id;
  const variant = (a.materialVariant ?? 0) - (b.materialVariant ?? 0);
  if (variant !== 0) return variant;
  if (depthA !== depthB) return depthA - depthB;
  return a.id - b.id;
}
