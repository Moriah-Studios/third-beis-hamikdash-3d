/**
 * Lazy-loaded Three Shading Language (TSL / `three/tsl`) NodeMaterial library & scene bridge.
 *
 * Design guardrails:
 *  - Dynamically imported ONLY when `?renderer=webgpu` is requested and WebGPU initializes
 *    (`0 KB` added to the default WebGL2 startup bundle).
 *  - Provides native WGSL/TSL `NodeMaterial` counterparts for every core custom shader &
 *    `onBeforeCompile` material hook across the Temple scene, Jerusalem terrain, sacred
 *    fire/incense/water/sunbeam VFX, crowds, and Keilim 3D Studio.
 *  - Syncs live uniforms and asynchronously-loaded PBR maps each frame so existing animation
 *    controllers and texture loaders continue driving the scene seamlessly without WebGL2 regressions.
 *  - Zero extra dynamic `PointLight`s; preserves `FrontSide`, `vertexColors` attribute safety,
 *    and disposes every generated `NodeMaterial` cleanly on shutdown.
 */
import * as THREE from 'three';
import {
  type Node, type NodeBuilder,
  DirectionalLightNode, PointLightNode,
  PointsNodeMaterial, LineBasicNodeMaterial,
  MeshBasicNodeMaterial,
  MeshPhysicalNodeMaterial,
  MeshStandardNodeMaterial,
  NodeMaterial,
  PMREMNode,
  ReferenceAttributeNode,
} from 'three/webgpu';
import {
  Break, Discard, Fn, If, Loop, rtt, cameraNear, cameraFar, linearDepth, viewportDepthTexture,
  wgsl,
  wgslFn,
  context,
  varying,
  vertexColor,
  materialReference,
  normalGeometry,
  normalWorldGeometry,
  diffuseColor,
  materialAO,
  materialEmissive,
  materialMetalness,
  materialNormal,
  materialRoughness,
  mod,
  mrt,
  positionView,
  positionViewDirection,
  saturate,
  screenCoordinate,
  dFdx,
  dFdy,
  sign,
  step,
  log2,
  textureSize,
  cameraProjectionMatrix,
  cameraWorldMatrix,
  cameraViewMatrix,
  abs,
  asin,
  atan,
  attribute,
  cameraPosition,
  clamp,
  cos,
  convert,
  cross,
  distance,
  dot,
  exp,
  float,
  floor,
  fract,
  fwidth,
  length,
  max,
  min,
  mix,
  modelNormalMatrix,
  modelViewMatrix,
  modelWorldMatrix,
  modelWorldMatrixInverse,
  materialColor,
  positionGeometry,
  positionPrevious,
  reflect,
  referenceAttribute,
  select,
  uniformTexture,
  normalView,
  normalViewGeometry,
  normalWorld,
  normalize,
  positionLocal,
  positionWorld,
  pow,
  sin,
  smoothstep,
  sqrt,
  texture,
  uniform,
  uniformArray,
  uv,
  vec2,
  vec3,
  vec4,
  instanceColor,
  instanceIndex,
} from 'three/tsl';
import { HERODIAN_SURVEY, photoWorldMeters } from '../data/herodianMount';
import {
  AERIAL_LIGHT, CANYON_LIGHT, CLOUD_LAYER, FLAGSTONE_RELIEF, GOLD_REFLECTANCE, GROUND_LOOK, HEMI_IMPOSTOR_CACHE_KEY, LAMP_LIGHT, ROOM_PROBE_SHARPEST, ROOM_PROBE_SLACK, SHARED_DETAIL_MAPS, SHARED_FIRE_LIGHTS, SHARED_NEAR_SHADOW, SHARED_ROOM_PROBES, SHARED_WEATHER, SOLID_CROSS_SECTION_PARAMS, SUN_BOUNCE,
  getSharedCrackleTexture, getSharedNoise2D,
  type SolidCrossSectionKind,
} from './shaders';
import { HERODIAN_ASHLAR_PARAMS } from './herodianAshlarShader';
import { CARVED_GOLD, CREVICE_SHADE, DRY_POLISH, STONE_TONES, STREAK_DEPTH, stoneLatticeOf, stonePlainShareOf } from './textures';

// ---------------------------------------------------------------------------
// Public contracts
// ---------------------------------------------------------------------------

export interface SkyUniformRefs {
  uTime: { value: number };
  uSunDirection: { value: THREE.Vector3 };
  uGlowDirection: { value: THREE.Vector3 };
  uSunRadiance: { value: THREE.Color };
  uZenith: { value: THREE.Color };
  uMiddle: { value: THREE.Color };
  uHorizonSun: { value: THREE.Color };
  uHorizonAnti: { value: THREE.Color };
  uGlow: { value: THREE.Color };
  uCloudLit: { value: THREE.Color };
  uCloudShade: { value: THREE.Color };
  uDisc: { value: THREE.Vector3 };
  uClouds: { value: number };
  uStars: { value: number };
  uMist: { value: THREE.Vector4 };
}

export interface GroundAerialUniformRefs {
  uAerialNear: { value: THREE.Texture };
  uAerialWide: { value: THREE.Texture };
  uAerialBlend: { value: number };
  uAerialNearRect: { value: THREE.Vector4 };
  uAerialWideRect: { value: THREE.Vector4 };
  /** `TERRAIN_EROSION_RECT` from src/engine/scene.ts, shared with the WebGL2 `tb-ground` shader. */
  uTerrainErosionRect?: { value: THREE.Vector4 };
}

export interface TerrainClearUniformRefs {
  herodClear: { value: number };
  modernUrban: { value: number };
  broadWallClear?: { value: number };
  uPdClear?: { value: number };
  pdClear?: { value: number };
}

export interface TslSceneBridge {
  /** Convert any GLSL ShaderMaterial or onBeforeCompile hook on `root` and its descendants. */
  upgradeObject(root: THREE.Object3D): void;
  /** Sync dynamic uniforms and lazily arrived PBR textures before rendering a frame. */
  syncFrame(): void;
  /** Mark the live panorama for a single refresh before the next draw that sees it. */
  invalidateSky(width: number, height: number): void;
  /** Create a TSL sky dome material for environment baking (PMREM) or the main dome. */
  createSkyDomeMaterial(sky: SkyUniformRefs, includeDiscAndStars?: boolean): MeshBasicNodeMaterial;
  /** Create a TSL sunlit limestone court material for WebGPU PMREM environment baking. */
  createEnvironmentStoneMaterial(sky: SkyUniformRefs): MeshBasicNodeMaterial;
  /** Count of unique materials upgraded to TSL NodeMaterials by this bridge. */
  readonly upgradedCount: number;
  /** Dispose all TSL NodeMaterials created by this bridge. */
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Uniform binding & PBR material mirror helpers
// ---------------------------------------------------------------------------

const uvMaps = ['map', 'alphaMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap', 'emissiveMap', 'lightMap'] as const;

interface MaterialMirror {
  readonly hasUV: boolean;
  readonly source: THREE.Material;
  readonly target: MeshStandardNodeMaterial | MeshPhysicalNodeMaterial | MeshBasicNodeMaterial;
  /** Both sides are PBR materials. Their classes never change, so this is worked out once. */
  readonly standard: boolean;
  /** `source.version` when the map slots were last compared; -1 before the first time. */
  mapsVersion: number;
}

/** Each mirror compares its map slots at least once in this many frames, whatever its version says. */
const MAP_SWEEP_FRAMES = 8;

// Read live animation values when a draw is prepared, including onBeforeRender updates.
// A temporary PMREM material thus needs no entry in a long-lived frame callback array.
type Ref = THREE.IUniform | undefined;
function bindUniform(src: Ref, fallback: number): Node<'float'>;
function bindUniform(src: Ref, fallback: THREE.Vector2): Node<'vec2'>;
function bindUniform(src: Ref, fallback: THREE.Vector3 | THREE.Color): Node<'vec3'>;
function bindUniform(src: Ref, fallback: THREE.Vector4): Node<'vec4'>;
function bindUniform(src: Ref, fallback: number | THREE.Vector2 | THREE.Vector3 | THREE.Vector4 | THREE.Color): Node {
  const read = () => src?.value ?? fallback;
  if (typeof fallback === 'number') return uniform(fallback).onRenderUpdate(read);
  if (fallback instanceof THREE.Color) return convert(uniform(fallback).onRenderUpdate(read), 'vec3');
  if (fallback instanceof THREE.Vector2) return uniform(fallback).onRenderUpdate(read);
  if (fallback instanceof THREE.Vector3) return uniform(fallback).onRenderUpdate(read);
  return uniform(fallback).onRenderUpdate(read);
}

/**
 * WebGPU allows 16 vertex inputs. three.js reads the instance matrix (4 of them), and with motion vectors (`?traa=1`)
 * also the matrix of the frame before (4). A material that asks for the instance matrix as well got inputs of its own
 * for it, another 4 out of the same buffer. That made 17 on the trees of the hills and on the congregation, and 18 on
 * the people of Pesach and Sukkos, and WebGPU then refuses the pipeline. three.js takes nodes with the same hash for one
 * node, so this makes every reading of one property of the drawn mesh the same input.
 */
ReferenceAttributeNode.prototype.getHash = function sharedInput(this: ReferenceAttributeNode & { object: unknown; property: string }) {
  return (this.object === null ? `${this.type}/${this.property}/${this.nodeType}` : this.id) as string;
};
// r187 referenceAttribute is typed as a generic Node, even with an explicit matrix type.
const instanceMatrix = () => referenceAttribute('instanceMatrix', 'mat4') as unknown as Node<'mat4'>;

/**
 * WebGPU promises 8 vertex buffers. A mesh with instances that needs more, as the crowds do, gets a build of its own in
 * three.js r188, tied to the buffers that it had on the first draw. But the crowds get longer lists when another era
 * needs more people. The old lists are then too short for the draw, WebGPU refuses the frame, and the picture is empty.
 */
const MAX_VERTEX_BUFFERS = 8;
type InstanceLists = { matrix: THREE.InstancedBufferAttribute; color: THREE.InstancedBufferAttribute | null };
/** The meshes with a build of their own, and the lists that it is tied to. */
const ownBuilds = new Map<THREE.InstancedMesh, InstanceLists>();
const forgetBuild = ({ target }: { target: THREE.InstancedMesh }): void => {
  ownBuilds.delete(target);
  target.removeEventListener('dispose', forgetBuild);
};
/** Let three.js drop the builds of meshes that have other lists now. It makes them again in the next draw. */
function dropStaleBuilds(): void {
  for (const [mesh, { matrix, color }] of ownBuilds) {
    if (mesh.instanceMatrix !== matrix || mesh.instanceColor !== color) mesh.dispatchEvent({ type: 'dispose' });
  }
}

/**
 * The number of matrices of such a mesh when three.js copied them for the motion vectors (`?traa=1`). It copies them
 * only once, and fills the copy after each frame. A longer list ends that with a RangeError.
 */
const copiedMatrices = new WeakMap<THREE.Object3D, number>();

/**
 * Keep track of those builds. A mesh that has outgrown the copy of its matrices counts as standing still from then on:
 * what moves it on the screen is the camera alone. This sits on the class, since three.js makes the node materials of
 * plain materials itself.
 */
const { setupPosition } = NodeMaterial.prototype;
NodeMaterial.prototype.setupPosition = function trackInstances(this: NodeMaterial, builder: NodeBuilder): Node {
  const own = builder as unknown as { object: THREE.InstancedMesh; geometry: THREE.BufferGeometry; needsPreviousData(): boolean };
  const { object, geometry } = own;
  const moving = object.isInstancedMesh && own.needsPreviousData();
  const buffers = object.isInstancedMesh
    ? Object.keys(geometry.attributes).length + 1 + Number(object.instanceColor !== null) + Number(moving) : 0;
  if (buffers > MAX_VERTEX_BUFFERS) {
    if (!ownBuilds.has(object)) {
      ownBuilds.set(object, { matrix: object.instanceMatrix, color: object.instanceColor });
      object.addEventListener('dispose', forgetBuild);
    }
    const { count } = object.instanceMatrix;
    if (moving && !copiedMatrices.has(object)) copiedMatrices.set(object, count);
    if (moving && copiedMatrices.get(object) !== count) {
      own.needsPreviousData = () => false;
      const position = setupPosition.call(this, builder);
      (positionPrevious as unknown as { assign(value: Node): void }).assign(positionLocal);
      return position;
    }
  }
  return setupPosition.call(this, builder);
};

// Run the known hooks' uniform registration without a renderer. Festival film
// wraps the water hook and checks that the opaque output marker exists.
function effectUniforms(src: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial) {
  const uniforms: Record<string, THREE.IUniform> = {};
  const shader = { uniforms, vertexShader: '', fragmentShader: '#include <opaque_fragment>' };
  (src.onBeforeCompile as (params: typeof shader) => void)(shader);
  return uniforms;
}

/** RG and BA each pack adjacent Z slices. One filtered fetch gives two 3D noise values. */
function makeNoiseHelpers(noiseTex: THREE.DataTexture) {
  const sample = (p: Node<'vec2'>) => {
    const f = fract(p);
    const eased = f.mul(f).mul(float(3).sub(f.mul(2)));
    return texture(noiseTex, floor(p).add(eased).add(0.5).mul(1 / 256)).level(float(0));
  };
  const sampleNoise2 = (p: Node<'vec2'>) => sample(p).r;
  const sampleNoise2Pair = (p: Node<'vec2'>) => sample(p).rb;
  const sampleNoise3Pair = (p: Node<'vec3'>) => {
    const z = fract(p.z);
    const texel = sample(p.xy.add(vec2(37, 17).mul(floor(p.z))));
    return mix(texel.rb, texel.ga, z.mul(z).mul(float(3).sub(z.mul(2))));
  };
  const sampleNoise3 = (p: Node<'vec3'>) => sampleNoise3Pair(p).x;

  const fbm2Fast = (pIn: Node<'vec2'>, fourthOctave = false) => {
    const p0 = pIn;
    const s0 = sampleNoise2(p0).mul(0.5);
    const p1 = vec2(
      p0.x.mul(0.8).sub(p0.y.mul(0.6)),
      p0.x.mul(0.6).add(p0.y.mul(0.8)),
    ).mul(2.03).add(17.3);
    const s1 = sampleNoise2(p1).mul(0.25);
    const p2 = vec2(
      p1.x.mul(0.8).sub(p1.y.mul(0.6)),
      p1.x.mul(0.6).add(p1.y.mul(0.8)),
    ).mul(2.03).add(17.3);
    const s2 = sampleNoise2(p2).mul(0.125);
    const sum = s0.add(s1).add(s2);
    if (!fourthOctave) return sum.div(0.875);
    const p3 = vec2(p2.x.mul(0.8).sub(p2.y.mul(0.6)), p2.x.mul(0.6).add(p2.y.mul(0.8))).mul(2.03).add(17.3);
    return sum.add(sampleNoise2(p3).mul(0.0625)).div(0.9375);
  };

  return { sampleNoise2, sampleNoise2Pair, sampleNoise3, sampleNoise3Pair, fbm2Fast };
}

// Native TSL functions preserve the builders' procedural noise and loop math.
// Keep the noise here independent of the packed terrain noise texture.
const effectNoise = wgsl(/* wgsl */ `
fn tbHash12(p: vec2f) -> f32 {
  var p3 = fract(vec3f(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
fn tbHash13(p: vec3f) -> f32 {
  var p3 = fract(p * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
fn tbNoise2(p: vec2f) -> f32 {
  let i = floor(p);
  var f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(tbHash12(i), tbHash12(i + vec2f(1.0, 0.0)), f.x),
             mix(tbHash12(i + vec2f(0.0, 1.0)), tbHash12(i + vec2f(1.0, 1.0)), f.x), f.y);
}
fn tbNoise3(p: vec3f) -> f32 {
  let i = floor(p);
  var f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(tbHash13(i), tbHash13(i + vec3f(1.0, 0.0, 0.0)), f.x),
        mix(tbHash13(i + vec3f(0.0, 1.0, 0.0)), tbHash13(i + vec3f(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(tbHash13(i + vec3f(0.0, 0.0, 1.0)), tbHash13(i + vec3f(1.0, 0.0, 1.0)), f.x),
        mix(tbHash13(i + vec3f(0.0, 1.0, 1.0)), tbHash13(i + vec3f(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
const tbRot = mat2x2f(0.80, 0.60, -0.60, 0.80);
fn tbFbm2(start: vec2f) -> f32 {
  var p = start;
  var a = 0.5;
  var s = 0.0;
  for (var i = 0; i < 5; i++) { s += a * tbNoise2(p); p = tbRot * p * 2.03 + 17.3; a *= 0.5; }
  return s / 0.96875;
}
fn tbFbm3(start: vec3f) -> f32 {
  var p = start;
  var a = 0.5;
  var s = 0.0;
  for (var i = 0; i < 4; i++) { s += a * tbNoise3(p); p = vec3f(tbRot * p.xy, p.z); p = p * 2.02 + 11.7; a *= 0.5; }
  return s / 0.9375;
}
`);

const grain3 = wgslFn<[Node<'vec3'>]>(/* wgsl */ `
fn grain3(p: vec3f) -> f32 { return tbNoise3(p); }
`, [effectNoise]) as (p: Node<'vec3'>) => Node<'float'>;
const grain2 = wgslFn<[Node<'vec2'>]>(/* wgsl */ `
fn grain2(p: vec2f) -> f32 { return tbNoise2(p); }
`, [effectNoise]) as (p: Node<'vec2'>) => Node<'float'>;

// Exact WebGPU WGSL parity for `herodianAshlarShader.ts` (shared `HERODIAN_ASHLAR_PARAMS`).
const HP = HERODIAN_ASHLAR_PARAMS;
const fmtWgslF32 = (arr: readonly number[]): string => arr.map((v) => v.toFixed(3)).join(', ');
const herodianAshlarCore = wgsl(/* wgsl */ `
fn tbHHash1(p: f32) -> f32 {
  var q = fract(p * 0.1031);
  q *= q + 33.33;
  q *= q + q;
  return fract(q);
}
fn tbHHash2(p: vec2f) -> f32 {
  var p3 = fract(vec3f(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
fn tbHWobble(s: f32, y: f32) -> f32 {
  return (0.50 * sin(s * 1.37 + y * 0.83) + 0.35 * sin(s * 3.11 - y * 2.17) + 0.15 * cos(s * 0.71 + y * 2.89)) * 0.0035;
}
fn tbHNoise2(p: vec2f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  let a = tbHHash2(i);
  let b = tbHHash2(i + vec2f(1.0, 0.0));
  let c = tbHHash2(i + vec2f(0.0, 1.0));
  let d = tbHHash2(i + vec2f(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
struct TbHerodianOut {
  grainUv: vec2f,
  ao: f32,
  joint: f32,
  margin: f32,
  chisel: f32,
  slope: vec2f,
  tone: vec3f,
  procCol: vec3f,
  procRough: f32,
  roughBias: f32,
}
fn tbEvalHerodianW(s: f32, y: f32, fwSY: vec2f, lattice: vec4f, herodianTopY: f32) -> TbHerodianOut {
  var res: TbHerodianOut;
  let wob = tbHWobble(s, y);
  let umayyadTopY = herodianTopY + ${HP.umayyadBandHeight.toFixed(3)};
  let tier: i32 = select(select(2, 1, y < umayyadTopY), 0, y < herodianTopY);

  var courseId = 0.0;
  var blockH = 1.152;
  var yLocal = 0.0;
  var isMasterCourse = false;

  if (tier == 0) {
    let yRel = y - (${HP.yOrigin.toFixed(3)});
    let bandIdx = floor(yRel / ${HP.bandHeight.toFixed(3)});
    let yInBand = yRel - bandIdx * ${HP.bandHeight.toFixed(3)};
    let isMasterBand = abs(bandIdx - (${HP.subterraneanMasterBand.toFixed(1)})) < 0.5;
    var wStd = array<f32, 10>(${fmtWgslF32(HP.courseHeights)});
    var wSub = array<f32, 10>(${fmtWgslF32(HP.subterraneanHeights)});
    var accY = 0.0;
    var rowIdx = 9.0;
    blockH = select(wStd[9], wSub[9], isMasterBand);
    for (var i = 0; i < 10; i++) {
      let h = select(wStd[i], wSub[i], isMasterBand);
      if (yInBand < accY + h || i == 9) {
        rowIdx = f32(i);
        blockH = h;
        yLocal = clamp(yInBand - accY, 0.0, h);
        break;
      }
      accY += h;
    }
    courseId = bandIdx * 10.0 + rowIdx;
    isMasterCourse = isMasterBand && abs(rowIdx - ${HP.subterraneanMasterSlot.toFixed(1)}) < 0.5;
  } else if (tier == 1) {
    let yInU = clamp(y - herodianTopY, 0.0, ${HP.umayyadBandHeight.toFixed(3)});
    var wUm = array<f32, 4>(${fmtWgslF32(HP.umayyadCourseHeights)});
    var accY = 0.0;
    var rowIdx = 3.0;
    blockH = wUm[3];
    for (var i = 0; i < 4; i++) {
      let h = wUm[i];
      if (yInU < accY + h || i == 3) {
        rowIdx = f32(i);
        blockH = h;
        yLocal = clamp(yInU - accY, 0.0, h);
        break;
      }
      accY += h;
    }
    courseId = 1000.0 + rowIdx;
  } else {
    let yRelO = y - umayyadTopY;
    let oBand = floor(yRelO / ${HP.ottomanBandHeight.toFixed(3)});
    let yInO = yRelO - oBand * ${HP.ottomanBandHeight.toFixed(3)};
    var wOt = array<f32, 10>(${fmtWgslF32(HP.ottomanCourseHeights)});
    var accY = 0.0;
    var rowIdx = 9.0;
    blockH = wOt[9];
    for (var i = 0; i < 10; i++) {
      let h = wOt[i];
      if (yInO < accY + h || i == 9) {
        rowIdx = f32(i);
        blockH = h;
        yLocal = clamp(yInO - accY, 0.0, h);
        break;
      }
      accY += h;
    }
    courseId = 2000.0 + oBand * 10.0 + rowIdx;
  }

  let spanW = select(select(${HP.ottomanSpanWidth.toFixed(3)}, ${HP.umayyadSpanWidth.toFixed(3)}, tier == 1), ${HP.spanWidth.toFixed(3)}, tier == 0);
  let staggerScale = select(select(0.21, 0.54, tier == 1), 1.0, tier == 0);
  let modRow = courseId - 2.0 * floor(courseId * 0.5);
  let stagger = (floor(courseId * 0.5) * 4.73 + modRow * 11.37 + tbHHash1(courseId * 13.7 + 2.9) * 5.2) * staggerScale;
  let sShifted = s + stagger;
  let spanIdx = floor(sShifted / spanW);
  let sInSpan = sShifted - spanIdx * spanW;

  let hasMega = tier == 0 && (isMasterCourse || tbHHash2(vec2f(spanIdx, courseId) + 3.7) > 0.42);
  let megaSlot = floor(tbHHash2(vec2f(spanIdx * 1.7 + 9.1, courseId * 2.3 + 4.1)) * 7.0);
  var wX = array<f32, 7>();
  var sumX = 0.0;
  for (var j = 0; j < 7; j++) {
    let fj = f32(j);
    let r = tbHHash2(vec2f(spanIdx * 7.0 + fj, courseId + 19.1));
    var w = select(select(0.65 + 0.20 * r, 1.35 + 1.25 * r, tier == 1), 2.0 + 2.8 * r, tier == 0);
    if (hasMega && abs(fj - megaSlot) < 0.5) {
      w = 6.6 + 2.8 * tbHHash2(vec2f(spanIdx + 41.3, courseId + 7.7));
    }
    wX[j] = w;
    sumX += w;
  }
  let scaleX = spanW / max(sumX, 1e-4);
  var accX = 0.0;
  var colIdx = 6.0;
  var blockW = wX[6] * scaleX;
  var sLocal = 0.0;
  for (var j = 0; j < 7; j++) {
    let bw = wX[j] * scaleX;
    if (sInSpan < accX + bw || j == 6) {
      colIdx = f32(j);
      blockW = bw;
      sLocal = clamp(sInSpan - accX, 0.0, bw);
      break;
    }
    accX += bw;
  }

  let cell = vec2f(spanIdx * 7.0 + colIdx, courseId);
  let h1 = tbHHash2(cell + vec2f(17.1, 3.7));
  let h2 = tbHHash2(cell + vec2f(53.9, 29.3));
  let h3 = tbHHash2(cell + vec2f(91.7, 71.1));

  let hasDraft = select(0.0, 1.0, tier == 0);
  let jointW = select(select(${HP.ottomanJointHalfWidth.toFixed(4)}, ${HP.umayyadJointHalfWidth.toFixed(4)}, tier == 1), ${HP.jointHalfWidth.toFixed(4)}, tier == 0);
  let wobMul = select(select(1.0, 0.65, tier == 2), 1.55, tier == 1);
  let wEdge = wob * wobMul;

  let dL = sLocal + wEdge;
  let dR = (blockW - sLocal) - wEdge;
  let dB = yLocal + wEdge * 0.7;
  let dT = (blockH - yLocal) - wEdge * 0.7;
  let dX = min(dL, dR);
  let dY = min(dB, dT);
  let sgnX = select(-1.0, 1.0, dL < dR);
  let sgnY = select(-1.0, 1.0, dB < dT);

  let aaX = max(fwSY.x * 1.15, 0.0025);
  let aaY = max(fwSY.y * 1.15, 0.0025);
  let fwMax = max(fwSY.x, fwSY.y);

  let jX = 1.0 - smoothstep(jointW - aaX * 0.5, jointW + aaX * 1.35, dX);
  let jY = 1.0 - smoothstep(jointW - aaY * 0.5, jointW + aaY * 1.35, dY);
  let jointVis = mix(0.42, 1.0, 1.0 - smoothstep(0.16, 0.72, fwMax));
  let jointMask = max(jX, jY) * jointVis;

  let marginW = min(mix(${HP.marginMin.toFixed(4)}, ${HP.marginMax.toFixed(4)}, h3), min(blockW, blockH) * 0.25);
  let bevelW = ${HP.bevelWidth.toFixed(4)};
  let b0 = marginW;
  let b1 = marginW + bevelW;
  let bossX = smoothstep(b0 - aaX * 0.5, b1 + aaX * 0.5, dX);
  let bossY = smoothstep(b0 - aaY * 0.5, b1 + aaY * 0.5, dY);
  let bossMask = bossX * bossY;
  let marginMask = (1.0 - bossMask) * (1.0 - jointMask) * hasDraft;

  let uX = clamp((dX - (b0 - aaX * 0.5)) / max(bevelW + aaX, 1e-4), 0.0, 1.0);
  let uY = clamp((dY - (b0 - aaY * 0.5)) / max(bevelW + aaY, 1e-4), 0.0, 1.0);
  let dBossX = 6.0 * uX * (1.0 - uX) * (bevelW / max(bevelW + aaX, 1e-4)) * hasDraft;
  let dBossY = 6.0 * uY * (1.0 - uY) * (bevelW / max(bevelW + aaY, 1e-4)) * hasDraft;

  let jEdgeW = select(select(0.016, 0.012, tier == 2), 0.024, tier == 1);
  let jsX = (1.0 - smoothstep(jointW * 0.6, jointW + jEdgeW + aaX, dX)) * smoothstep(0.0, jointW * 0.9, dX);
  let jsY = (1.0 - smoothstep(jointW * 0.6, jointW + jEdgeW + aaY, dY)) * smoothstep(0.0, jointW * 0.9, dY);
  let normalFade = 1.0 - smoothstep(0.020, 0.115, fwMax);
  let jNormScale = select(select(${HP.jointNormalStrength.toFixed(3)}, 0.26, tier == 2), 0.38, tier == 1);

  let umayyadFaceSlope = select(
    vec2f(0.0, 0.0),
    vec2f(sin(s * 7.3 + y * 3.1 + h1 * 12.0), cos(s * 4.7 - y * 8.1 + h2 * 12.0)) * (0.065 * (1.0 - jointMask)),
    tier == 1
  );

  let slope = (vec2f(
    (dBossX * bossY * ${HP.bevelNormalStrength.toFixed(3)} + jsX * jNormScale) * sgnX,
    (dBossY * bossX * ${HP.bevelNormalStrength.toFixed(3)} + jsY * jNormScale) * sgnY
  ) + umayyadFaceSlope) * normalFade;

  let creaseFade = 1.0 - smoothstep(0.032, 0.14, fwMax);
  let cX = smoothstep(b0 - 0.014 - aaX, b0 + 0.004, dX) * (1.0 - smoothstep(b0 + 0.004, b1 + 0.008 + aaX, dX)) * smoothstep(b0 - 0.018, b0, dY);
  let cY = smoothstep(b0 - 0.014 - aaY, b0 + 0.004, dY) * (1.0 - smoothstep(b0 + 0.004, b1 + 0.008 + aaY, dY)) * smoothstep(b0 - 0.018, b0, dX);
  let creaseMask = max(cX, cY) * creaseFade * hasDraft;

  let chiselFade = (1.0 - smoothstep(0.003, 0.012, fwMax)) * marginMask;
  let chiselAxis = select(s * 145.0, y * 145.0, dX < dY);
  let chisel = sin(chiselAxis) * chiselFade * 0.022;

  let jitterAmp = select(select(${HP.lightJitter.toFixed(4)}, 0.095, tier == 2), 0.120, tier == 1);
  let lum = 1.0 + (h1 - 0.5) * jitterAmp;
  let warmShift = vec3f(1.0) + vec3f(${HP.warmJitter.toFixed(4)}, ${(HP.warmJitter * 0.25).toFixed(4)}, ${(-HP.warmJitter * 1.15).toFixed(4)}) * (h2 - 0.5);
  let tierTint = select(select(vec3f(1.035, 1.015, 0.975), vec3f(0.985, 0.935, 0.865), tier == 1), vec3f(1.0, 1.0, 1.0), tier == 0);
  let jDark = select(select(${HP.jointDarken.toFixed(3)}, 0.42, tier == 2), 0.50, tier == 1);
  let roughBias = select(select(0.0, 0.010, tier == 2), 0.045, tier == 1);

  var grainUv = vec2f(0.5, 0.5);
  var procCol = vec3f(0.79, 0.68, 0.48);
  var procRough = 0.85;
  if (lattice.x > 0.5) {
    let cols = max(lattice.x, 1.0);
    let rows = max(lattice.y, 1.0);
    let cx = floor(tbHHash2(cell + vec2f(7.3, 19.1)) * cols);
    let cy = floor(tbHHash2(cell + vec2f(31.7, 11.9)) * rows);
    let cyMod = cy - 2.0 * floor(cy * 0.5);
    let jOff = select(lattice.w, lattice.z, cyMod < 0.5);
    // Strictly monotone (+X, +Y) non-mirrored sub-window inside [0.24..0.76] x [0.28..0.72] (exact GLSL parity).
    let uFrac = min(blockW / 3.7, 1.0);
    let vFrac = min(blockH / 1.152, 1.0);
    let uNorm = clamp(sLocal / max(blockW, 3.7) + tbHHash2(cell + vec2f(3.1, 14.7)) * (1.0 - uFrac), 0.0, 1.0);
    let vNorm = clamp(yLocal / max(blockH, 1.152) + tbHHash2(cell + vec2f(9.7, 23.3)) * (1.0 - vFrac), 0.0, 1.0);
    let inner = vec2f(mix(0.24, 0.76, uNorm), mix(0.28, 0.72, vNorm));
    grainUv = vec2f(fract((cx + inner.x) / cols + jOff), fract((cy + inner.y) / rows));
  } else {
    // Seam-free procedural sedimentary Jerusalem limestone fallback when photo atlas is absent (linear Y ~0.68 >= 0.55).
    let g1 = tbHNoise2(vec2f(s * 0.65, y * 2.4) + cell * 1.7);
    let g2 = tbHNoise2(vec2f(s * 3.8, y * 4.6) + cell * 3.1);
    let g = (g1 * 0.62 + g2 * 0.38) - 0.5;
    procCol = vec3f(0.79, 0.68, 0.48) * (1.0 + g * 0.11);
    procRough = clamp(0.85 - g * 0.08 + roughBias, ${HP.roughMin.toFixed(2)}, 0.94);
  }

  res.grainUv = grainUv;
  res.ao = clamp(1.0 - jointMask * jDark - creaseMask * ${HP.creaseAO.toFixed(3)}, 0.42, 1.0);
  res.joint = jointMask;
  res.margin = marginMask;
  res.chisel = chisel;
  res.slope = slope;
  res.tone = warmShift * lum * tierTint;
  res.procCol = procCol;
  res.procRough = procRough;
  res.roughBias = roughBias;
  return res;
}
`);

// Single-evaluation WebGPU ashlar node (1x per fragment via shared .toVar() mat4x4f, with instant hActive <= 0.01 bypass on ultra_low tier).
const herodianAshlarEval = wgslFn<Record<string, Node>>(/* wgsl */ `
fn herodianAshlarEval(s: f32, y: f32, fwSY: vec2f, lattice: vec4f, hActive: f32, herodianTopY: f32) -> mat4x4f {
  if (hActive <= 0.01) {
    return mat4x4f(
      vec4f(0.5, 0.5, 1.0, 0.0),
      vec4f(1.0, 1.0, 1.0, 0.0),
      vec4f(0.0, 0.0, 0.0, 0.0),
      vec4f(0.79, 0.68, 0.48, 0.85)
    );
  }
  let h = tbEvalHerodianW(s, y, fwSY, lattice, herodianTopY);
  let lift = 1.0 + h.margin * ${HP.marginLift.toFixed(3)} + h.chisel;
  return mat4x4f(
    vec4f(h.grainUv.x, h.grainUv.y, h.ao, h.joint),
    vec4f(h.tone * lift * h.ao, h.margin),
    vec4f(h.slope.x, h.slope.y, h.chisel, h.roughBias),
    vec4f(h.procCol, h.procRough)
  );
}
`, [effectNoise, herodianAshlarCore]);

// Exact WebGPU WGSL parity for Matsynth-inspired UV-free 3D solid cross-section evaluator (`SOLID_CROSS_SECTION_PARAMS`, 0 KB textures).
const SC_P = SOLID_CROSS_SECTION_PARAMS.cedar_cut;
const SL_P = SOLID_CROSS_SECTION_PARAMS.limestone_strata;
const solidCrossSectionCore = wgsl(/* wgsl */ `
fn tbSH13(pIn: vec3f) -> f32 {
  var p = fract(pIn * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
fn tbSN3(p: vec3f) -> f32 {
  let i = floor(p);
  var f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(tbSH13(i), tbSH13(i + vec3f(1.0, 0.0, 0.0)), f.x),
        mix(tbSH13(i + vec3f(0.0, 1.0, 0.0)), tbSH13(i + vec3f(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(tbSH13(i + vec3f(0.0, 0.0, 1.0)), tbSH13(i + vec3f(1.0, 0.0, 1.0)), f.x),
        mix(tbSH13(i + vec3f(0.0, 1.0, 1.0)), tbSH13(i + vec3f(1.0, 1.0, 1.0)), f.x), f.y),
    f.z
  );
}
fn tbSFbm3(p: vec3f) -> f32 {
  return tbSN3(p) * 0.67 + tbSN3(p * 2.0 + 11.0) * 0.33;
}
`);

const solidCedarEval = wgslFn<Record<string, Node>>(/* wgsl */ `
fn solidCedarEval(p: vec3f, wnIn: vec3f, fwR: f32, fade: f32) -> mat4x4f {
  if (fade <= 0.005) {
    return mat4x4f(vec4f(0.0), vec4f(0.0), vec4f(0.0), vec4f(0.0));
  }
  let wn = select(vec3f(0.0, 1.0, 0.0), normalize(wnIn), length(wnIn) > 1e-6);
  let ps = ${SC_P.pithScale.toFixed(4)};
  let py = vec2f(p.y + 0.07 * p.x, p.z) * ps;
  let q = sin(py) / ps;
  let ql = length(q);
  let r = ql + (tbSFbm3(p * vec3f(${fmtWgslF32(SC_P.warpFreq)})) - 0.5) * ${SC_P.warpAmp.toFixed(4)};
  let ph = r * ${SC_P.ringFreq.toFixed(3)};
  let raa = 1.0 - smoothstep(0.25, 0.75, fwR);
  let tf = fract(ph);
  let rm = mix(0.5, smoothstep(0.0, 0.2, tf) * (1.0 - smoothstep(0.75, 1.0, tf)), raa);
  let ray = (0.5 + 0.5 * cos(${SC_P.rayCount.toFixed(2)} * atan2(q.y, q.x + 1e-6))) * smoothstep(0.03, 0.15, ql) * raa;
  let eg = smoothstep(0.4, 0.85, abs(wn.x));
  let pore = tbSN3(p * 24.0);
  let wb = mix(vec3f(${fmtWgslF32(SC_P.heartwood)}), vec3f(${fmtWgslF32(SC_P.sapwood)}), smoothstep(0.15, 0.5, r));
  let col = mix(vec3f(${fmtWgslF32(SC_P.latewood)}), wb, 0.38 + 0.62 * rm)
    * (1.0 + (ray - 0.5) * ${SC_P.rayStrength.toFixed(4)} + (pore - 0.5) * 0.06 * raa);
  let rgh = clamp(mix(${SC_P.roughMax.toFixed(3)}, ${SC_P.roughMin.toFixed(3)}, rm) + eg * ${SC_P.endGrainRoughBoost.toFixed(4)}, ${SC_P.roughMin.toFixed(3)}, ${SC_P.roughMax.toFixed(3)});
  let dq = cos(py) * q / max(ql, 1e-4);
  let gw = vec3f(0.0, dq.x, dq.y) * (cos(ph * 6.283) * ${SC_P.normalAmp.toFixed(4)} * raa);
  let dn = gw - wn * dot(gw, wn);
  let cwt = fade * mix(0.86, 0.95, eg);
  return mat4x4f(
    vec4f(col, rgh),
    vec4f(dn, cwt),
    vec4f(fade, 0.0, 0.0, 0.0),
    vec4f(0.0)
  );
}
`, [solidCrossSectionCore]);

const solidLimestoneEval = wgslFn<Record<string, Node>>(/* wgsl */ `
fn solidLimestoneEval(p: vec3f, wnIn: vec3f, fwB: f32, fwC: f32, fwH: f32, fade: f32) -> mat4x4f {
  if (fade <= 0.005) {
    return mat4x4f(vec4f(0.0), vec4f(0.0), vec4f(0.0), vec4f(0.0));
  }
  let wn = select(vec3f(0.0, 1.0, 0.0), normalize(wnIn), length(wnIn) > 1e-6);
  let dip = vec3f(${fmtWgslF32(SL_P.dip)});
  let hc = smoothstep(0.55, 0.85, abs(wn.y));
  let wp = tbSFbm3(p * ${SL_P.warpFreq.toFixed(4)}) - 0.5;
  let bed = dot(p, dip) * ${SL_P.strataFreq.toFixed(4)} + wp * ${SL_P.warpAmp.toFixed(4)}
    + hc * sin((p.x * 0.42 - p.z * 0.91) * 2.4 + wp * 2.2) * 0.65;
  let baa = 1.0 - smoothstep(0.25, 0.75, fwB);
  let slow = 0.5 + 0.5 * sin(bed * 2.0 + 0.5 * sin(bed));
  let fine = 0.5 + 0.5 * sin(bed * ${SL_P.fineFreq.toFixed(4)} + tbSN3(p * 2.0) * 1.5);
  let st = slow * 0.75 + mix(0.5, fine, baa) * 0.25;
  let ch = smoothstep(${SL_P.chertThresh[0].toFixed(3)}, ${SL_P.chertThresh[1].toFixed(3)}, 0.5 + 0.5 * sin(bed * 1.5 + 1.0))
    * smoothstep(0.5, 0.75, tbSN3(p * vec3f(${SL_P.chertFreq.toFixed(3)}, 5.0, ${SL_P.chertFreq.toFixed(3)})));
  let gr = tbSN3(p * 12.0);
  var col = mix(mix(vec3f(${fmtWgslF32(SL_P.mizzi)}), vec3f(${fmtWgslF32(SL_P.meleke)}), st), vec3f(${fmtWgslF32(SL_P.chert)}), ch * 0.5)
    * (1.0 + (gr - 0.5) * 0.06 * baa);
  col *= max(1.0, ${SL_P.lumaFloor.toFixed(3)} / max(dot(col, vec3f(0.2126, 0.7152, 0.0722)), 1e-4));
  let rgh = clamp(mix(${SL_P.roughMax.toFixed(3)}, ${SL_P.roughMin.toFixed(3)}, slow) + ch * 0.04, ${SL_P.roughMin.toFixed(3)}, ${SL_P.roughMax.toFixed(3)});
  let vert = 1.0 - smoothstep(0.45, 0.8, abs(wn.y));
  let cc = (p.x + p.z) * ${SL_P.chiselFreq.toFixed(3)} + p.y * 12.0;
  let chz = (p.x - p.z) * ${(SL_P.chiselFreq * 0.75).toFixed(4)};
  let gw = (dip + vec3f(0.42, 0.0, -0.91) * (hc * 0.85)) * (cos(bed * 2.0) * ${SL_P.bedNormalAmp.toFixed(4)} * baa)
    + vec3f(0.6, 0.4, 0.6) * (cos(cc) * ${SL_P.chiselAmp.toFixed(4)} * vert * (1.0 - smoothstep(0.25, 0.75, fwC)))
    + vec3f(0.7, 0.0, -0.7) * (cos(chz) * ${(SL_P.chiselAmp * 0.82).toFixed(4)} * hc * (1.0 - smoothstep(0.25, 0.75, fwH)));
  let dn = gw - wn * dot(gw, wn);
  return mat4x4f(
    vec4f(col, rgh),
    vec4f(dn, fade * 0.95),
    vec4f(fade, 0.0, 0.0, 0.0),
    vec4f(0.0)
  );
}
`, [solidCrossSectionCore]);

const flameFragment = wgslFn<Record<string, Node>>(/* wgsl */ `
fn flameFragment(vPlace: vec2f, vFlame: vec4f, uTime: f32, uGlow: f32, detail: f32) -> vec4f {
  let seed = vFlame.x * 37.7;
  let t = uTime * 1.7 + seed;
  if (vFlame.w > 0.5) {
    let fall = 1.0 - smoothstep(0.0, 1.0, length(vPlace));
    let pulse = 0.88 + 0.24 * tbNoise2(vec2f(t * 1.9, seed + 3.0));
    return vec4f(vec3f(1.0, 0.42, 0.13) * fall * fall * pulse * vFlame.z, 0.0);
  }
  let y = max(vPlace.y, 0.0);
  var x = vPlace.x;
  // The draught bends the whole flame, and small eddies run up its edges.
  x += (tbNoise2(vec2f(t * 0.6, seed)) - 0.5) * 0.5 * y * y;
  x += (tbNoise2(vec2f(x * 2.1 + seed, y * 2.3 - t * 1.35)) - 0.5) * 0.46 * smoothstep(0.05, 0.85, y);
  x += (tbNoise2(vec2f(x * 5.3 - seed, y * 5.1 - t * 2.6)) - 0.5) * detail * 0.13 * smoothstep(0.15, 0.9, y);
  let tall = 0.78 + 0.34 * tbNoise2(vec2f(seed + 9.0, t * 1.1));
  let v = y / tall;
  let wide = vFlame.y * 0.25 * sin(3.1416 * pow(clamp(v, 0.0, 1.0), 0.50)) * (1.0 - 0.35 * v) + 1e-4;
  let inside = 1.0 - abs(x) / wide;
  let body = smoothstep(0.0, 0.5, inside) * step(v, 1.0) * smoothstep(-0.01, 0.05, vPlace.y);
  let heat = clamp(inside * 1.15, 0.0, 1.0) * (1.0 - 0.6 * v);
  var light = mix(vec3f(1.0, 0.10, 0.005), vec3f(1.0, 0.25, 0.02), smoothstep(0.02, 0.45, heat));
  light = mix(light, vec3f(1.0, 0.50, 0.11), smoothstep(0.40, 0.95, heat));
  light *= body * mix(0.85, 1.9, heat);

  let q = vec2f(vPlace.x, vPlace.y - 0.45);
  let r = length(q);
  let beat = 0.88 + 0.24 * tbNoise2(vec2f(t * 1.9, seed + 3.0));
  let halo = (exp(-3.1 * r * r) * 0.30 + exp(-2.6 * r) * 0.16) * (1.0 - smoothstep(1.1, 2.0, r));
  light += vec3f(1.0, 0.50, 0.15) * halo * beat * uGlow * vFlame.z;
  return vec4f(light, body * 0.82);
}
`, [effectNoise]);

const soundFragment = wgslFn<Record<string, Node>>(/* wgsl */ `
fn soundFragment(vPlace: vec2f, vAge: f32, vTint: vec3f, uTime: f32) -> vec4f {
  let r = length(vPlace);
  let wide = mix(0.09, 0.035, vAge);
  let g1 = (r - 0.86) / wide;
  let g2 = (r - 0.80) / (wide * 4.0);
  let line = exp(-g1 * g1) + 0.34 * exp(-g2 * g2) * step(r, 0.9);
  let a = select(0.0, atan2(vPlace.y, vPlace.x), r > 0.0);
  let shimmer = 0.62 + 0.76 * tbNoise2(vec2f(a * 3.0 + vAge * 5.0, uTime * 1.3));
  let life = smoothstep(0.0, 0.08, vAge) * pow(max(1.0 - vAge, 0.0), 1.25);
  let k = line * shimmer * life;
  return vec4f(vTint * k * 1.25, clamp(k * 0.5, 0.0, 1.0));
}
`, [effectNoise]);

const echoFragment = wgslFn<Record<string, Node>>(/* wgsl */ `
fn echoFragment(vGround: vec2f, uTime: f32, uCentre: vec2f,
    town0: vec2f, town1: vec2f, town2: vec2f, town3: vec2f, town4: vec2f, town5: vec2f, town6: vec2f) -> vec4f {
  let uTowns = array(town0, town1, town2, town3, town4, town5, town6);
  let GAP = 330.0;
  let PACE = 82.0;
  let d = distance(vGround, uCentre);
  let front = fract(uTime * PACE / GAP) * GAP;
  var light = 0.0;
  for (var i = 0; i < 5; i++) {
    let f = front + f32(i) * GAP;
    light += ring(d, f, 5.0 + f * 0.008);
  }
  light *= smoothstep(16.0, 60.0, d) * (1.0 - smoothstep(420.0, 1350.0, d));
  // Each town sounds its own shofar when the ring arrives.
  for (var i = 0; i < 7; i++) {
    let away = distance(uTowns[i], uCentre);
    let since = fract((uTime * PACE - away) / GAP) * GAP / PACE;
    let here = distance(vGround, uTowns[i]);
    let reach = since * 34.0;
    let h7 = here / 7.0;
    light += 1.15 * ring(here, reach, 2.6 + since) * exp(-since * 0.75);
    light += 1.5 * exp(-h7 * h7) * exp(-since * 1.1);
  }
  light *= 0.8 + 0.4 * tbNoise2(vGround * 0.045 + uTime * 0.25);
  return vec4f(vec3f(1.0, 0.68, 0.26) * light * 0.95, clamp(light * 0.38, 0.0, 0.8));
}
fn ring(d: f32, front: f32, wide: f32) -> f32 {
  let behind = front - d;
  let x = behind / wide;
  return exp(-x * x) + 0.3 * step(0.0, behind) * exp(-max(behind, 0.0) / (wide * 7.0));
}
`, [effectNoise]);

const sightFragment = wgslFn<Record<string, Node>>(/* wgsl */ `
fn sightFragment(vPlace: vec2f, vStar: f32, vAlong: f32, uTime: f32) -> vec4f {
  let gold = vec3f(1.0, 0.62, 0.18);
  var light: f32;
  if (vStar > 0.5) {
    let r = length(vPlace);
    light = (exp(-r * r * 22.0) * 1.3 + exp(-r * 4.5) * 0.5) * (1.0 - smoothstep(0.6, 1.0, r)) * (0.85 + 0.15 * sin(uTime * 2.1));
  } else {
    let edge = 1.0 - abs(vPlace.y);
    // Soft waves of light run from the eye to the doorway.
    let wave = pow(0.5 + 0.5 * cos(vAlong * 0.052 - uTime * 4.2), 6.0);
    light = smoothstep(0.0, 0.8, edge) * (0.42 + 0.75 * wave) * smoothstep(0.6, 7.0, vAlong);
  }
  return vec4f(gold * light * 1.1, clamp(light * 0.5, 0.0, 0.75));
}
`, [effectNoise]);

const streamFragment = wgslFn<Record<string, Node>>(/* wgsl */ `
fn streamFragment(vFire: vec4f, vSeed: f32, uTime: f32, uGlow: f32) -> vec4f {
  let side = vFire.x * 3.0;
  // Places along the stream are measured in its own breadth, and they run with the fire.
  let s = vFire.z - uTime * 1.5;
  var x = side;
  x += (tbNoise2(vec2f(s * 0.33, vSeed)) - 0.5) * 0.9;
  x += (tbNoise2(vec2f(side * 1.1 + vSeed, s * 0.9)) - 0.5) * 0.85;
  x += (tbNoise2(vec2f(side * 2.9 - vSeed, s * 2.1)) - 0.5) * 0.4;
  let inside = 1.0 - abs(x);
  let tongues = tbNoise2(vec2f(side * 1.6 + vSeed * 2.0, s * 0.55));
  let body = smoothstep(0.0, 0.55, inside) * smoothstep(0.0, 0.35, vFire.w - 0.32 * tongues);
  let heat = clamp(inside * 1.05 + 0.25 * (tongues - 0.5), 0.0, 1.0) * vFire.w;
  var light = mix(vec3f(1.0, 0.12, 0.006), vec3f(1.0, 0.29, 0.03), smoothstep(0.02, 0.42, heat));
  light = mix(light, vec3f(1.0, 0.60, 0.20), smoothstep(0.36, 0.9, heat));
  light *= body * mix(0.9, 2.5, heat);
  let halo = (exp(-1.5 * side * side) * 0.26 + exp(-1.35 * abs(side)) * 0.12) * (1.0 - smoothstep(1.6, 3.0, abs(side))) * vFire.w;
  light += vec3f(1.0, 0.50, 0.15) * halo * (0.35 + 0.65 * uGlow);
  return vec4f(light, body * 0.78);
}
`, [effectNoise]);

const cloudFragment = wgslFn<Record<string, Node>>(/* wgsl */ `
fn cloudFragment(vPlace: vec2f, vPuff: vec3f, vEye: vec3f, vRight: vec3f, vUp: vec3f,
    uTime: f32, uLook: vec2f, uSunDirection: vec3f, uSunRadiance: vec3f, uAmbient: vec3f, uAlbedo: vec3f) -> vec4f {
  let r = length(vPlace);
  if (r > 1.0) { discard; }
  let seed = vPuff.y * 91.7;
  let q = vPlace * 1.55 + seed;
  let slow = uTime * 0.045;
  let n = tbFbm2(q + vec2f(slow, -slow * 1.6)) - 0.5;
  let fine = tbFbm2(q * 2.7 - vec2f(slow * 2.0, slow) + n) - 0.5;
  let body = 1.0 - r * r;
  let cover = smoothstep(0.16, 0.86, body + n * 1.25 + fine * 0.5 * (1.2 - body));
  let life = smoothstep(0.0, 0.24, vPuff.x) * (1.0 - smoothstep(0.58, 1.0, vPuff.x));
  let alpha = cover * life * uLook.y * (1.0 - smoothstep(0.86, 1.0, r));
  // A round body with lumps: the same noise bends its normal.
  let bend = vPlace * 0.95 + vec2f(n, fine) * 1.3;
  let normal = normalize(vRight * bend.x + vUp * bend.y + vEye * (0.35 + 0.65 * body));
  let wrap = clamp(dot(normal, uSunDirection) * 0.6 + 0.4, 0.0, 1.0);
  let light = uAmbient * (0.72 + 0.28 * normal.y) + uSunRadiance * 0.30 * wrap;
  var color = uAlbedo * light * (0.86 + fine * 0.5);
  color += vec3f(1.0, 0.69, 0.30) * vPuff.z * (0.35 + 1.2 * max(n + 0.35, 0.0)) * body;
  return vec4f(color * alpha, alpha);
}
`, [effectNoise]);

const ketoresFragment = wgslFn<Record<string, Node>>(/* wgsl */ `
fn ketoresFragment(vUv: vec2f, vWorld: vec3f, vSeed: f32, vFade: f32, vWarm: f32, cameraPosition: vec3f,
    uTime: f32, uGlow: vec3f, uLow: vec3f, uHigh: vec3f) -> vec4f {
  let r = length(vUv) * 2.0;
  if (r > 1.0) { discard; }
  let p = vUv * 2.1 + vSeed;
  let t = uTime * 0.085;
  let warp = tbFbm3(vec3f(p * 0.9, t + vSeed));
  let n = tbFbm3(vec3f(p * 1.5 + warp * 1.4, t * 1.4 + vSeed * 0.7));
  let body = 1.0 - smoothstep(0.1, 1.0, r + (0.5 - n) * 0.85);
  let density = body * body * smoothstep(0.12, 0.7, n + 0.14);
  let near = smoothstep(0.5, 2.1, length(vWorld - cameraPosition));
  let room = smoothstep(vec3f(0.0), vec3f(0.55), vWorld - uLow) * smoothstep(vec3f(0.0), vec3f(0.55), uHigh - vWorld);
  let alpha = 0.44 * density * vFade * near * room.x * room.y * room.z;
  if (alpha < 0.002) { discard; }
  // Rolls of the cloud catch the light above, while the lower pillar catches warm fireglow from the Machtah coals.
  let light = 0.72 + 0.68 * smoothstep(0.32, 0.78, n) + 0.24 * vUv.y + 0.45 * vWarm;
  let tint = mix(vec3f(1.0, 0.95, 0.85), vec3f(1.0, 0.62, 0.24), vWarm);
  return vec4f(uGlow * tint * light * alpha, alpha * 0.86);
}
`, [effectNoise]);

const pillarFragment = wgslFn<Record<string, Node>>(/* wgsl */ `
fn pillarFragment(vUv: vec2f, vWorld: vec3f, vRight: vec3f, vToCam: vec3f, cameraPosition: vec3f,
    uTime: f32, uHeight: f32, uHalfWidth: f32, uRadius: f32, uIntensity: f32, uFire: f32,
    uSunDirection: vec3f, uSunRadiance: vec3f, uAmbient: vec3f) -> vec4f {
  let y = vUv.y * uHeight;
  let x = (vUv.x * 2.0 - 1.0) * uHalfWidth;
  // It spreads where it rests on the Tent, and again where it opens to the sky.
  let flare = 1.0 + 0.95 * exp(-y / (uRadius * 0.8)) + 0.8 * smoothstep(0.45, 1.0, vUv.y);
  let rise = y - uTime * 0.5;
  let side = select(5.3, -5.3, x < 0.0);
  let edge = tbFbm3(vec3f(side, rise / (uRadius * 1.5), uTime * 0.035));
  let R = uRadius * flare * (0.6 + 0.75 * edge);
  let nx = x / R;
  if (abs(nx) >= 1.0) { discard; }
  let nz = sqrt(1.0 - nx * nx);
  // Noise on the surface of a column that turns slowly.
  let turn = atan2(nx, nz) + uTime * 0.04 + y * 0.05 / uRadius;
  let q = vec3f(sin(turn) * 1.1, rise / uRadius, cos(turn) * 1.1);
  let big = tbFbm3(q * 1.25 + vec3f(0.0, 0.0, uTime * 0.03));
  let fine = tbFbm3(q * 3.9 + vec3f(big * 1.8, 0.0, uTime * 0.05));
  let dx = tbFbm3(q * 1.25 + vec3f(0.18, 0.0, uTime * 0.03)) - big;
  let dy = tbFbm3(q * 1.25 + vec3f(0.0, 0.18, uTime * 0.03)) - big;
  let n = normalize(vRight * (nx - dx * 4.0) + vToCam * (nz + 0.2) + vec3f(0.0, -dy * 4.0, 0.0));
  let rim = 1.0 - nx * nx;
  // Whole in the middle, and billowing at its borders.
  let body = smoothstep(0.0, 0.8, rim * 1.15 + (fine - 0.5) * 1.1 + (big - 0.5) * 0.9 - 0.18);
  let ends = smoothstep(0.0, 1.0, y / (uRadius * 0.4) + (fine - 0.5) * 0.6) * (1.0 - smoothstep(0.42, 0.96, vUv.y + (fine - 0.5) * 0.3));

  // By day a cloud in the light of the sun.
  let lit = clamp(dot(n, uSunDirection) * 0.6 + 0.4, 0.0, 1.0);
  let viewDir = normalize(vWorld - cameraPosition);
  let through = pow(max(dot(viewDir, uSunDirection), 0.0), 6.0) * (1.0 - nz * 0.6);
  let light = uAmbient * (0.8 + 0.35 * n.y) + uSunRadiance * 0.215 * (lit * lit * 1.25 + through * 1.4);
  let cloud = vec3f(0.95, 0.95, 0.945) * mix(0.55, 1.12, smoothstep(0.22, 0.74, fine * 0.55 + big * 0.45)) * light;

  // By night a fire within it, whose tongues climb faster than the cloud.
  let climb = (y - uTime * 1.9) / uRadius;
  let tongue = tbFbm3(vec3f(sin(turn) * 2.0, climb * 0.62, cos(turn) * 2.0 + uTime * 0.12));
  let lick = tbFbm3(vec3f(sin(turn) * 4.6 + tongue * 1.5, climb * 1.5, cos(turn) * 4.6));
  let heat = clamp(pow(nz, 1.3) * (0.35 + 0.65 * smoothstep(0.34, 0.66, tongue * 0.7 + lick * 0.35)) * (1.15 - 0.55 * vUv.y), 0.0, 1.0);
  let fire = mix(vec3f(0.62, 0.10, 0.012), mix(vec3f(2.1, 0.62, 0.09), vec3f(3.4, 2.0, 0.72), smoothstep(0.55, 0.95, heat)), smoothstep(0.12, 0.62, heat));

  let alpha = body * ends * mix(0.74, 0.86, uFire) * min(uIntensity, 1.0);
  let color = mix(cloud, cloud * 0.5 + fire, uFire);
  return vec4f(color * alpha, alpha);
}
`, [effectNoise]);

const starField = wgslFn<Record<string, Node>>(/* wgsl */ `
fn starField(d: vec3f, uTime: f32) -> vec3f {
  var total = vec3f(0.0);
  for (var layer = 0; layer < 2; layer++) {
    let scale = select(170.0, 90.0, layer == 0);
    let p = d * scale;
    let c = floor(p);
    let h = tbHash13(c + f32(layer) * 57.0);
    if (h > 0.972) {
      let o = vec3f(tbHash13(c + 11.0), tbHash13(c + 23.0), tbHash13(c + 37.0)) * 0.6 + 0.2;
      let r = length(p - c - o);
      let mag = pow(max(tbHash13(c + 71.0), 0.0), 5.0);
      let twinkle = 0.75 + 0.25 * sin(uTime * (1.5 + 4.0 * tbHash13(c + 5.0)) + h * 900.0);
      let tint = mix(vec3f(0.72, 0.82, 1.0), vec3f(1.0, 0.86, 0.68), tbHash13(c + 91.0));
      total += tint * (0.16 + 2.6 * mag) * twinkle * (1.0 - smoothstep(0.02, 0.13 + 0.07 * mag, r));
    }
  }
  return total;
}
`, [effectNoise]);

/**
 * The air over Har HaMoriah in twelve bands of light, 380–740 nm. Lengths are kilometres and heights are above the sea.
 *
 * Adapted from mote.gs (src/shaders/air.wgsl and air-tables.wgsl, https://github.com/3merillon/mote; the twelve bands
 * are the work of @HYowshi there). MIT License. Copyright (c) 2026 3merillon.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
 * documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
 * rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
 * persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and
 * this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS
 * PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
 * HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE,
 * ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 *
 * What differs from mote: it has no tables. One march of ten steps along the view ray starts where the ray leaves the
 * Earth's shadow. The columns of air come from closed forms, so ten steps stay within 0.02 of the chroma of a march of
 * 2000 steps, from noon until the sun is 5° under the horizon (scripts/test-webgpu-mote-upgrade.mjs measures it).
 * Light that scatters more than once is estimated as an even glow, stronger for the bands that scatter most.
 */
export const SPECTRAL_AIR_WGSL = /* wgsl */ `
const tbSEA = 6371.0;
const tbAIR = 100.0;
const tbHOME = 0.75;
const tbPI = 3.14159265;
const tbVEIL = 0.025;
const tbSIG_R = array<vec4f, 3>(
  vec4f(0.041804, 0.032081, 0.025507, 0.020002),
  vec4f(0.015108, 0.012052, 0.009735, 0.007971),
  vec4f(0.006615, 0.005533, 0.004653, 0.003931));
const tbVAR_R = array<vec4f, 3>(
  vec4f(0.000009, 0.000005, 0.000004, 0.000002),
  vec4f(0.000001, 0.000001, 0.000000, 0.000000),
  vec4f(0.000000, 0.000000, 0.000000, 0.000000));
const tbSIG_O = array<vec4f, 3>(
  vec4f(0.000000, 0.000000, 0.000000, 0.000018),
  vec4f(0.000196, 0.000547, 0.001520, 0.001578),
  vec4f(0.000767, 0.000131, 0.000006, 0.000000));
const tbSIG_M = array<vec4f, 3>(
  vec4f(0.005215, 0.004935, 0.004705, 0.004473),
  vec4f(0.004219, 0.004025, 0.003850, 0.003693),
  vec4f(0.003553, 0.003423, 0.003302, 0.003188));
const tbW_R = array<vec4f, 3>(
  vec4f(0.001356, 0.037214, 0.021088, -0.097683),
  vec4f(-0.214583, -0.086107, 0.326493, 0.579428),
  vec4f(0.348024, 0.078167, 0.006466, 0.000138));
const tbW_G = array<vec4f, 3>(
  vec4f(-0.001558, -0.038949, -0.040666, 0.087028),
  vec4f(0.318816, 0.428226, 0.256499, 0.028269),
  vec4f(-0.031757, -0.006598, 0.000519, 0.000170));
const tbW_B = array<vec4f, 3>(
  vec4f(0.015630, 0.314802, 0.555150, 0.222592),
  vec4f(0.007239, -0.049626, -0.042109, -0.018067),
  vec4f(-0.004316, -0.001041, -0.000229, -0.000026));

// Ren & MacKenzie (2007): exact at z = 0 and as z grows without end.
fn tbErfcx(z: f32) -> f32 {
  let a = 2.911;
  return a / ((a - 1.0) * 1.77245385 * z + sqrt(tbPI * z * z + a * a));
}
// Chapman column of air that thins out by e every scaleH, from height h up to the top of the air.
fn tbChapmanUp(h: f32, mu: f32, scaleH: f32) -> f32 {
  let r = tbSEA + h;
  let x = r / scaleH;
  let endless = scaleH * exp(-h / scaleH) * sqrt(0.5 * tbPI * x) * tbErfcx(sqrt(0.5 * x) * mu);
  let sine = sqrt(max(0.0, 1.0 - mu * mu));
  let leave = r * sine / (tbSEA + tbAIR);
  let muTop = sqrt(max(0.0, 1.0 - leave * leave));
  let xTop = (tbSEA + tbAIR) / scaleH;
  let above = scaleH * exp(-tbAIR / scaleH) * sqrt(0.5 * tbPI * xTop) * tbErfcx(sqrt(0.5 * xTop) * muTop);
  return max(0.0, endless - above);
}
// The same below the level, down past the lowest point and up again. A ray that meets the ground gets a wall of air.
fn tbChapman(h: f32, mu: f32, scaleH: f32) -> f32 {
  if (mu >= 0.0) { return tbChapmanUp(h, mu, scaleH); }
  let low = (tbSEA + h) * sqrt(max(0.0, 1.0 - mu * mu)) - tbSEA;
  if (low < 0.0) { return 1e6; }
  return max(0.0, 2.0 * tbChapmanUp(low, 0.0, scaleH) - tbChapmanUp(h, -mu, scaleH));
}
// Differences of squares of 6371 km are written out, or 32 bits would lose the metres.
fn tbHeightAfter(h: f32, mu: f32, t: f32) -> f32 {
  let more = t * t + 2.0 * (tbSEA + h) * t * mu + h * (2.0 * tbSEA + h);
  return more / (sqrt(max(more + tbSEA * tbSEA, 0.0)) + tbSEA);
}
// Ozone lies between 10 and 40 km, thickest at 25. Four Gauss-Legendre points measure the way through it.
fn tbOzoneUp(h: f32, mu: f32) -> f32 {
  if (h >= 40.0) { return 0.0; }
  let b = (tbSEA + h) * mu;
  let far = sqrt(max(b * b + (40.0 - h) * (2.0 * tbSEA + 40.0 + h), 0.0)) - b;
  let near = select(0.0, max(0.0, sqrt(max(b * b + (10.0 - h) * (2.0 * tbSEA + 10.0 + h), 0.0)) - b), h < 10.0);
  let mid = 0.5 * (near + far);
  let wide = 0.5 * (far - near);
  let shell = vec4f(
    tbHeightAfter(h, mu, mid - 0.86113631 * wide), tbHeightAfter(h, mu, mid - 0.33998104 * wide),
    tbHeightAfter(h, mu, mid + 0.33998104 * wide), tbHeightAfter(h, mu, mid + 0.86113631 * wide));
  return dot(vec4f(0.34785485, 0.65214515, 0.65214515, 0.34785485), max(vec4f(0.0), 1.0 - abs(shell - 25.0) / 15.0)) * wide;
}
fn tbOzone(h: f32, mu: f32) -> f32 {
  if (mu >= 0.0) { return tbOzoneUp(h, mu); }
  let low = (tbSEA + h) * sqrt(max(0.0, 1.0 - mu * mu)) - tbSEA;
  if (low < 0.0 || low >= 40.0) { return 0.0; }
  return max(0.0, 2.0 * tbOzoneUp(low, 0.0) - tbOzoneUp(h, -mu));
}
// Columns of gas, dust and ozone towards one direction. The dust has a thin veil high up, which lights up after sunset.
fn tbColumns(h: f32, mu: f32) -> vec3f {
  return vec3f(tbChapman(h, mu, 8.0), tbChapman(h, mu, 1.2) + tbVEIL * tbChapman(h, mu, 14.0), tbOzone(h, mu));
}
// What is left of four bands. The second-order cumulant makes up for how much Rayleigh scattering varies inside a band.
fn tbBandTrans(columns: vec3f, band: u32) -> vec4f {
  let gas = columns.x * tbSIG_R[band];
  let spread = min(0.5 * columns.x * columns.x * tbVAR_R[band], 0.25 * gas);
  return exp(spread - gas - columns.y * 1.11 * tbSIG_M[band] - columns.z * tbSIG_O[band]);
}
fn tbLuma(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
// Deep reds and blues that no screen can show move towards grey of the same luminance.
fn tbGamutFix(rgb: vec3f) -> vec3f {
  let least = min(rgb.r, min(rgb.g, rgb.b));
  if (least >= 0.0) { return rgb; }
  let y = max(tbLuma(rgb), 0.0);
  return max(vec3f(0.0), vec3f(y) + y / max(y - least, 1e-20) * (rgb - vec3f(y)));
}
fn tbBandsToRgb(a: vec4f, b: vec4f, c: vec4f) -> vec3f {
  return tbGamutFix(vec3f(
    dot(a, tbW_R[0]) + dot(b, tbW_R[1]) + dot(c, tbW_R[2]),
    dot(a, tbW_G[0]) + dot(b, tbW_G[1]) + dot(c, tbW_G[2]),
    dot(a, tbW_B[0]) + dot(b, tbW_B[1]) + dot(c, tbW_B[2])));
}
fn tbHg(nu: f32, g: f32) -> f32 {
  return (1.0 - g * g) / (4.0 * tbPI * pow(max(1.0 + g * g - 2.0 * g * nu, 1e-4), 1.5));
}
// Henyey-Greenstein and Draine lobes for dust (Jendersie & d'Eon, SIGGRAPH 2023): a sharp aureole in a smooth, wide glow.
fn tbDustPhase(nu: f32) -> f32 {
  let g = 0.55;
  let draine = tbHg(nu, g) * (1.0 + nu * nu) / (1.0 + (1.0 + 2.0 * g * g) / 3.0);
  return 0.65 * tbHg(nu, 0.82) + 0.35 * draine;
}
// Sunlight that reaches the mount, as a colour. 1 is the light above the air.
fn tbSunThroughAir(mu: f32) -> vec3f {
  let columns = tbColumns(tbHOME, max(mu, 0.0));
  return tbBandsToRgb(tbBandTrans(columns, 0u), tbBandTrans(columns, 1u), tbBandTrans(columns, 2u));
}
struct tbSkyLight { full: vec3f, bare: vec3f }
// Light that the air sends down the view ray, with ozone in the air (full) and without it (bare).
fn tbSkyLightAlong(d: vec3f, sun: vec3f) -> tbSkyLight {
  let r = tbSEA + tbHOME;
  let mu = max(d.y, 0.0);
  let nu = clamp(dot(d, sun), -1.0, 1.0);
  let b = r * mu;
  let end = sqrt(b * b + (tbAIR - tbHOME) * (2.0 * tbSEA + tbAIR + tbHOME)) - b;
  // With the sun under the horizon the first part of the ray lies in the shadow of the Earth, a cylinder behind it.
  let qa = max(1.0 - nu * nu, 1e-5);
  let qb = r * (mu - sun.y * nu);
  let qc = min(tbHOME * (2.0 * tbSEA + tbHOME) - r * r * sun.y * sun.y, 0.0);
  let root = sqrt(max(qb * qb - qa * qc, 0.0));
  let start = min(end, select(0.0, select((root - qb) / qa, -qc / max(qb + root, 1e-6), qb > 0.0), sun.y < 0.0));
  let eye = tbColumns(tbHOME, mu);
  let rayleigh = 3.0 / (16.0 * tbPI) * (1.0 + nu * nu);
  let dust = tbDustPhase(nu);
  var with3 = array<vec4f, 3>(vec4f(0.0), vec4f(0.0), vec4f(0.0));
  var bare3 = array<vec4f, 3>(vec4f(0.0), vec4f(0.0), vec4f(0.0));
  for (var i = 0u; i < 10u; i++) {
    // Steps grow with the square of their number, so most of them lie in the thick air near the start.
    let s = f32(i) * 0.1;
    let t = start + (end - start) * (s + 0.05) * (s + 0.05);
    let dt = (end - start) * 0.1 * (2.0 * s + 0.1);
    let h = max(tbHeightAfter(tbHOME, mu, t), 0.0);
    let thin = vec2f(exp(-h / 8.0), exp(-h / 1.2) + tbVEIL * exp(-h / 14.0));
    let columns = max(vec3f(0.0), eye - tbColumns(h, (b + t) / (tbSEA + h))) + tbColumns(h, (r * sun.y + t * nu) / (tbSEA + h));
    for (var k = 0u; k < 3u; k++) {
      let gas = thin.x * tbSIG_R[k];
      let haze = thin.y * tbSIG_M[k];
      let again = min(vec4f(1.0), tbSIG_R[k] * 12.8) / (4.0 * tbPI);
      let light = (gas * (rayleigh + again) + haze * (dust + again)) * dt * tbBandTrans(vec3f(columns.xy, 0.0), k);
      bare3[k] += light;
      with3[k] += light * exp(-columns.z * tbSIG_O[k]);
    }
  }
  return tbSkyLight(tbBandsToRgb(with3[0], with3[1], with3[2]), tbBandsToRgb(bare3[0], bare3[1], bare3[2]));
}
// Give the graded sky the colours of real air. The luminance of the grade stays as it is, because exposure, bloom and
// the light on the stone are tuned to it.
//  - By day the colour leans towards the spectrum, raised to the power that the grade itself uses: at noon the two agree.
//  - After sunset sunlight crosses the ozone sideways. Ozone takes out orange, so the grade gets that tint alone: indigo
//    overhead, not purple and not grey.
//  - The horizon keeps the colour of the grade, which the far city and the mist also use.
// keep is the share of the colour that stays in light for the stone, as for the other colours of that bake.
fn tbGradeSky(base: vec3f, d: vec3f, glowDir: vec3f, stars: f32, afterglow: f32, keep: f32) -> vec3f {
  let y = tbLuma(base);
  let rise = smoothstep(0.02, 0.22, d.y);
  if (rise <= 0.0 || y <= 1e-7) { return base; }
  // The preset holds the afterglow at the horizon all night. The sun that lights the high air is up to 4.5 degrees lower.
  let dusk = clamp(stars, 0.0, 1.0);
  let sunY = glowDir.y - 0.096 * dusk;
  let level = sqrt(max(1.0 - sunY * sunY, 0.0) / max(dot(glowDir.xz, glowDir.xz), 1e-6));
  let sky = tbSkyLightAlong(d, vec3f(glowDir.x * level, sunY, glowDir.z * level));
  let strong = pow(max(sky.full / max(tbLuma(sky.full), 1e-12), vec3f(1e-4)), vec3f(1.6));
  let day = mix(vec3f(1.0), strong / tbLuma(strong), keep);
  let ozone = mix(vec3f(1.0), clamp(sky.full / max(sky.bare, vec3f(1e-12)), vec3f(0.7), vec3f(1.35)), keep);
  let own = base / y;
  let night = own * ozone / max(tbLuma(own * ozone), 1e-6);
  let toDay = 0.45 * rise * (1.0 - dusk);
  let toNight = 0.6 * smoothstep(0.08, 0.5, d.y) * dusk * mix(0.45, 1.0, afterglow);
  return y * (own + (day - own) * toDay + (night - own) * toNight);
}
`;
const spectralAir = wgsl(SPECTRAL_AIR_WGSL);
const spectralSkyGrade = wgslFn<Record<string, Node>>(/* wgsl */ `
fn tbSpectralSkyGrade(base: vec3f, d: vec3f, glowDir: vec3f, stars: f32, afterglow: f32, keep: f32) -> vec3f {
  return tbGradeSky(base, d, glowDir, stars, afterglow, keep);
}
`, [spectralAir]);
const spectralSun = wgslFn<Record<string, Node>>(/* wgsl */ `
fn tbSpectralSun(mu: f32) -> vec3f { return tbSunThroughAir(mu); }
`, [spectralAir]);
const spectralDustPhase = wgslFn<Record<string, Node>>(/* wgsl */ `
fn tbSpectralDustPhase(nu: f32) -> f32 { return tbDustPhase(nu); }
`, [spectralAir]);
/** Share of its colour that daylight and moonlight keep on stone: `SKYLIGHT_CHROMA_DAY` and `_NIGHT` in scene.ts. */
const SKYLIGHT_CHROMA = { day: 0.52, night: 0.66 } as const;

// Columns carry albedo and the bevel's two slopes from a single course lookup.
const dressedStone = (filtered: boolean) => {
  // r187 omits sampler bindings for nearest-only textures, including DataTexture placeholders.
  const sample = (at: string, scale: string) => filtered
    ? `textureSampleGrad(photoMap, photoSampler, ${at}, pdDx * ${scale}, pdDy * ${scale}).rgb`
    : `textureLoad(photoMap, vec2i(${at} * vec2f(textureDimensions(photoMap))), 0).rgb`;
  return wgslFn<Record<string, Node>>(/* wgsl */ `
fn dressedStone(pdP: vec2f, vCourse: f32, photoMap: texture_2d<f32>${filtered ? ', photoSampler: sampler' : ''}) -> mat3x3f {
  let pdDx = dpdx(pdP); let pdDy = dpdy(pdP);
  let pdPixel = max(1e-6, max(length(pdDx), length(pdDy)));
  var pdTilt = vec2f(0.0);
  var pdStone: vec3f;
  if (vCourse > 1.5) {
    let grainUV = vec2f(0.78, 0.2) + fract(pdP * 0.31) * vec2f(0.19, 0.7);
    let grain = ${sample('grainUV', '0.1')};
    pdStone = vec3f(mix(1.0, dot(grain, vec3f(0.333)) / 0.30, 0.22));
  } else {
    // Great drafted blocks below, then smaller repairs up to the parapet.
    let h = pdP.y + 18.8;
    var size = vec2f(1.15, 0.58);
    var base = 0.0;
    var great = false;
    if (vCourse < 0.5) {
      if (h < 9.8) { size = vec2f(3.5, 1.4); great = true; }
      else if (h < 13.4) { size = vec2f(1.9, 0.9); base = 9.8; }
      else { size = vec2f(0.95, 0.5); base = 13.4; }
    }
    let row = floor((h - base) / size.y);
    let y = h - base - row * size.y;
    let seed = row + base * 17.0 + vCourse * 91.0;
    var x = pdP.x / size.x + pdHash(vec2f(seed, 3.0)) * 9.0;
    var i = floor(x);
    var a = i + 0.5 * (pdHash(vec2f(i, seed)) - 0.5);
    var b = i + 1.0 + 0.5 * (pdHash(vec2f(i + 1.0, seed)) - 0.5);
    if (x < a) { i -= 1.0; b = a; a = i + 0.5 * (pdHash(vec2f(i, seed)) - 0.5); }
    else if (x >= b) { i += 1.0; a = b; b = i + 1.0 + 0.5 * (pdHash(vec2f(i + 1.0, seed)) - 0.5); }
    let w = (b - a) * size.x;
    x = (x - a) * size.x;
    let r = vec3f(pdHash(vec2f(i, seed + 0.3)), pdHash(vec2f(i, seed + 5.7)), pdHash(vec2f(i, seed + 9.1)));
    // Stay clear of the open joint in the photograph, at 0.69 to 0.76.
    let left = select(0.775, 0.02, great); let room = select(0.205, 0.66, great);
    let k = min(0.145, room / w);
    let at = vec2f(left + (room - w * k) * r.x + x * k, 0.09 + (0.88 - size.y * k) * r.y + y * k);
    let photo = ${sample('at', 'k')};
    let dx = min(x, w - x); let dy = min(y, size.y - y); let d = min(dx, dy);
    let gap = select(0.016, 0.022, great);
    let seam = (1.0 - smoothstep(gap, gap + 0.012 + pdPixel, d)) * min(1.0, 2.6 * gap / pdPixel);
    pdStone = photo * mix(0.84, 1.16, r.z) * mix(vec3f(1.04, 1.0, 0.93), vec3f(0.97, 1.0, 1.06), r.x);
    if (great) {
      // Chiselled margins around a raised face.
      let near = 1.0 - smoothstep(0.03, 0.12, pdPixel);
      let margin = (1.0 - smoothstep(0.11, 0.13 + pdPixel, d)) * near;
      pdStone = mix(pdStone, vec3f(dot(photo, vec3f(0.333))) * vec3f(1.32, 1.14, 0.89), margin * 0.5);
      let outward = select(vec2f(0.0, select(1.0, -1.0, y < size.y * 0.5)), vec2f(select(1.0, -1.0, x < w * 0.5), 0.0), dx < dy);
      pdTilt = outward * smoothstep(0.1, 0.13, d) * (1.0 - smoothstep(0.15, 0.2, d)) * 0.75 * near;
    }
    if (vCourse > 0.5) { pdStone = vec3f(dot(pdStone, vec3f(0.333)) / 0.27); }
    else {
      // Weathered gold over the pale bed of the stone.
      let tone = dot(pdStone, vec3f(0.3, 0.5, 0.2));
      pdStone = mix(pdStone, tone * vec3f(1.2, 1.0, 0.72), 0.45) * 1.66 + vec3f(0.095, 0.082, 0.058);
    }
    pdStone *= 1.0 - 0.7 * seam;
    // Caper bushes root in the joints above the great courses.
    if (vCourse < 0.5 && h > 6.0 && h < 16.0) {
      let plot = vec2f(9.0, 3.3); let cell = floor(vec2f(pdP.x, h) / plot);
      let root = (cell + 0.25 + 0.5 * vec2f(pdHash(cell + 4.1), pdHash(cell + 8.3))) * plot;
      let away = (vec2f(pdP.x, h) - root) / (vec2f(0.95, 0.8) * mix(0.55, 1.5, pdHash(cell + 6.9)));
      let leaf = tbNoise2(pdP * 5.0) * 0.6 + tbNoise2(pdP * 13.0) * 0.4;
      var bush = step(0.66, pdHash(cell + 2.7)) * smoothstep(0.0, 0.12 + pdPixel, 1.0 - length(away) - (leaf - 0.35) * 1.1);
      bush *= 1.0 - smoothstep(0.14, 0.36, pdPixel);
      pdStone = mix(pdStone, vec3f(0.16, 0.2, 0.075) * (0.35 + 1.4 * leaf), bush);
    }
  }
  return mat3x3f(pdStone, vec3f(pdTilt, 0.0), vec3f(0.0));
}
fn pdHash(p: vec2f) -> f32 {
  return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453);
}
`, [effectNoise]);
};

// Trace through the five sets of pavilion and crown facets. A hit packs
// its normal in xyz and distance in w, so there are no inout parameters.
const cutStone = wgslFn<Record<string, Node>>(/* wgsl */ `
fn cutStone(coords: vec2f, tint: vec4f, seen: vec3f, entering: vec3f, radiance: vec3f) -> vec3f {
  let stone = i32(floor(coords.x));
  let surface = vec3f((fract(coords.x) - 0.5) / 0.48, (coords.y - 0.5) / 0.48, tint.a);
  let radius = length(surface.xy - vec2f(-1.5, 1.9)) * 4.2
    + 0.55 * stoneNoise(surface.xy * 1.3 + 7.0) + 0.12 * stoneNoise(surface.xy * 4.0);
  let soft = fwidth(radius) + 0.03;
  // WGSL derivatives must precede the divergent stone and visibility tests.
  let dx = dpdx(surface);
  let dy = dpdy(surface);
  let seenDx = dpdx(seen);
  let seenDy = dpdy(seen);
  if (stone == 7 || stone == 10 || stone == 11) {
    return entering * stoneFigure(stone, surface.xy, radius, soft);
  }
  let blur = smoothstep(0.03, 0.15, max(length(dx), length(dy)));
  let glow = entering * tint.rgb * 0.62;
  if (blur >= 1.0 || length(cross(dx, dy)) < 1e-12) { return glow; }
  let facet = normalize(cross(dx, dy));
  let e1 = normalize(seenDx);
  let e3 = normalize(cross(seenDx, seenDy));
  let ofView = mat3x3f(e1, cross(e3, e1), e3);
  let s1 = normalize(dx);
  let ofStone = mat3x3f(s1, cross(facet, s1), facet);
  let ior = select(1.72, 2.2, stone == 5);
  let incident = refract(ofStone * (normalize(seen) * ofView), facet, 1.0 / ior);
  let path = stonePath(surface, incident, select(0.8, 0.74, stone == 5), ior);
  let leaving = normalize(ofView * (path.xyz * ofStone));
  let sky = pow(max(0.0, 0.5 + 0.5 * dot(leaving, vec3f(0.24, 0.8, 0.55))), 7.0);
  var light = entering * (0.09 + 3.6 * sky) + 0.4 * radiance;
  light *= 1.0 + select(0.1, 0.34, stone == 5) * cos(6.2832 * (leaving.x * 1.7 + leaving.y * 2.3 + vec3f(0.0, 0.33, 0.67)));
  return mix(light * pow(tint.rgb, vec3f(clamp(path.w * 0.42, 0.7, 2.6))), glow, blur);
}

fn stoneHash(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(41.31, 289.17))) * 43758.5453); }
fn stoneNoise(p: vec2f) -> f32 {
  let i = floor(p);
  var f = fract(p);
  f *= f * (3.0 - 2.0 * f);
  return mix(mix(stoneHash(i), stoneHash(i + vec2f(1.0, 0.0)), f.x), mix(stoneHash(i + vec2f(0.0, 1.0)), stoneHash(i + 1.0), f.x), f.y);
}
/** Agate with curved bands, onyx with pale layers, mottled jasper. */
fn stoneFigure(stone: i32, p: vec2f, radius: f32, soft: f32) -> vec3f {
  let fine = stoneNoise(p * 9.0);
  if (stone == 7) {
    let band = fract(radius);
    var c = mix(vec3f(0.3, 0.1, 0.035), vec3f(0.085, 0.024, 0.012), smoothstep(0.0, 0.55, band));
    c = mix(c, vec3f(0.42, 0.19, 0.08), stoneHash(vec2f(floor(radius), 3.0)) * 0.6);
    c = mix(c, vec3f(0.7, 0.58, 0.46), smoothstep(0.6, 0.6 + soft, band) * (1.0 - smoothstep(0.78, 0.78 + soft, band)));
    c = mix(c, vec3f(0.5, 0.36, 0.25), smoothstep(0.9, 0.9 + soft, band) * 0.7);
    return c * (0.88 + 0.16 * fine);
  }
  if (stone == 10) {
    let d = p.y + 0.22 * p.x + 0.16 * stoneNoise(p * 1.7 + 4.0) - 0.08;
    let pale = 1.0 - smoothstep(0.06, 0.1, abs(d - 0.16)) + 0.7 * (1.0 - smoothstep(0.02, 0.045, abs(d + 0.28)));
    return mix(vec3f(0.011, 0.009, 0.01), vec3f(0.62, 0.58, 0.52), clamp(pale, 0.0, 1.0)) * (0.9 + 0.15 * fine);
  }
  let q = p + 0.35 * vec2f(stoneNoise(p * 2.3 + 31.0), stoneNoise(p * 2.3 + 47.0));
  let cloud = stoneNoise(q * 2.2 + 5.0) * 0.55 + stoneNoise(q * 5.3 + 9.0) * 0.3 + stoneNoise(q * 12.0) * 0.15;
  var c = mix(vec3f(0.014, 0.034, 0.017), vec3f(0.06, 0.085, 0.03), smoothstep(0.3, 0.7, cloud));
  c = mix(c, vec3f(0.2, 0.026, 0.014), smoothstep(0.52, 0.72, stoneNoise(q * 3.1 + 11.0) * 0.7 + stoneNoise(q * 9.0 + 3.0) * 0.3));
  let vein = abs(stoneNoise(q * 2.7 + 61.0) - 0.5);
  return mix(c, vec3f(0.34, 0.2, 0.06), (1.0 - smoothstep(0.012, 0.045, vein)) * 0.75) * (0.75 + 0.5 * fine);
}

fn stoneWalls(at: vec4f, way: vec4f, high: f32, climb: f32, wall: vec3f, corners: bool, hit: vec4f) -> vec4f {
  let speed = wall.x * way + wall.y * climb;
  let far = select(vec4f(1e3), (wall.z - wall.x * at - wall.y * high) / max(speed, vec4f(1e-4)), speed >= vec4f(1e-4));
  let first = min(min(far.x, far.y), min(far.z, far.w));
  if (first >= hit.w) { return hit; }
  var side = vec2f(0.0, -1.0);
  if (first == far.x) { side = vec2f(1.0, 0.0); }
  else if (first == far.y) { side = vec2f(-1.0, 0.0); }
  else if (first == far.z) { side = vec2f(0.0, 1.0); }
  if (corners) { side = vec2f(side.x + side.y, side.x - side.y) * 0.7071; }
  return vec4f(side * wall.x, wall.y, first);
}

fn stonePath(surface: vec3f, incident: vec3f, steep: f32, ior: f32) -> vec4f {
  var p = surface;
  var ray = incident;
  var path = 0.0;
  let critical = sqrt(1.0 - 1.0 / (ior * ior));
  let lower = vec2f(sin(steep - 0.2), -cos(steep - 0.2));
  let upper = vec2f(sin(steep), -cos(steep));
  let corner = atan(tan(steep) / 1.2445);
  for (var bounce = 0; bounce < 5; bounce++) {
    let at = vec4f(p.x, -p.x, p.y, -p.y);
    let way = vec4f(ray.x, -ray.x, ray.y, -ray.y);
    let atCorner = vec4f(p.x + p.y, -p.x - p.y, p.x - p.y, p.y - p.x) * 0.7071;
    let wayCorner = vec4f(ray.x + ray.y, -ray.x - ray.y, ray.x - ray.y, ray.y - ray.x) * 0.7071;
    var hit = vec4f(0.0, 0.0, 1.0, select(1e3, (0.3 - p.z) / ray.z, ray.z > 1e-4));
    hit = stoneWalls(at, way, p.z, ray.z, vec3f(0.581, 0.814, 0.581), false, hit);
    hit = stoneWalls(atCorner, wayCorner, p.z, ray.z, vec3f(0.498, 0.867, 0.6195), true, hit);
    hit = stoneWalls(at, way, p.z, ray.z, vec3f(upper, upper.x), false, hit);
    hit = stoneWalls(at, way, p.z, ray.z, vec3f(lower, lower.x * 0.55 - lower.y * 0.45 * tan(steep)), false, hit);
    hit = stoneWalls(atCorner, wayCorner, p.z, ray.z, vec3f(sin(corner), -cos(corner), sin(corner) * 1.2445), true, hit);
    let near = max(hit.w, 0.0);
    path += near;
    p += ray * near;
    if (hit.z > 0.0 && dot(ray, hit.xyz) > critical) {
      return vec4f(refract(ray, -hit.xyz, ior), path);
    }
    ray = reflect(ray, hit.xyz);
    p -= hit.xyz * 1e-3;
  }
  return vec4f(ray, path);
}
`);

/** Copy core PBR properties and texture slots from a source Standard/Physical material to a NodeMaterial. */
function copyStandardProps(
  src: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  dst: MeshStandardNodeMaterial | MeshPhysicalNodeMaterial,
): void {
  dst.name = src.name ? `${src.name} [TSL]` : 'standard [TSL]';
  dst.color.copy(src.color);
  dst.emissive.copy(src.emissive);
  dst.emissiveIntensity = src.emissiveIntensity;
  dst.emissiveMap = src.emissiveMap;
  dst.roughness = src.roughness;
  dst.metalness = src.metalness;
  dst.envMapIntensity = src.envMapIntensity;
  dst.bumpScale = src.bumpScale;
  dst.normalScale.copy(src.normalScale);
  dst.aoMapIntensity = src.aoMapIntensity;
  // The mirror only binds lightMap on variants with texture coordinates.
  dst.lightMapIntensity = src.lightMapIntensity;
  dst.alphaHash = src.alphaHash;
  dst.alphaToCoverage = src.alphaToCoverage;
  const { tslFromShader, tslFallback, ...metadata } = src.userData;
  dst.userData = { ...metadata, ...dst.userData };
  dst.side = src.side;
  dst.transparent = src.transparent;
  dst.opacity = src.opacity;
  dst.alphaTest = src.alphaTest;
  dst.depthWrite = src.depthWrite;
  dst.depthTest = src.depthTest;
  dst.depthFunc = src.depthFunc;
  dst.blending = src.blending;
  dst.blendSrc = src.blendSrc;
  dst.blendDst = src.blendDst;
  dst.blendEquation = src.blendEquation;
  dst.blendSrcAlpha = src.blendSrcAlpha;
  dst.blendDstAlpha = src.blendDstAlpha;
  dst.blendEquationAlpha = src.blendEquationAlpha;
  dst.premultipliedAlpha = src.premultipliedAlpha;
  dst.polygonOffset = src.polygonOffset;
  dst.polygonOffsetFactor = src.polygonOffsetFactor;
  dst.polygonOffsetUnits = src.polygonOffsetUnits;
  dst.vertexColors = src.vertexColors;
  dst.forceSinglePass = src.forceSinglePass;
  dst.onBeforeRender = src.onBeforeRender;
  dst.flatShading = src.flatShading;
  dst.fog = src.fog;
  dst.visible = src.visible;
  dst.colorWrite = src.colorWrite;
  dst.shadowSide = src.shadowSide;
  dst.clippingPlanes = src.clippingPlanes;
  dst.clipShadows = src.clipShadows;
  dst.toneMapped = src.toneMapped;
  dst.defines = { ...dst.defines, ...src.defines, TB_NO_POINT_LIGHTS: '' };
  dst.envMap = src.envMap;

  if (
    src instanceof THREE.MeshPhysicalMaterial &&
    dst instanceof MeshPhysicalNodeMaterial
  ) {
    dst.clearcoat = src.clearcoat;
    dst.clearcoatRoughness = src.clearcoatRoughness;
    dst.sheen = src.sheen;
    dst.sheenRoughness = src.sheenRoughness;
    dst.sheenColor.copy(src.sheenColor);
    dst.ior = src.ior;
    dst.specularIntensity = src.specularIntensity;
    dst.specularColor.copy(src.specularColor);
    dst.transmission = src.transmission;
    dst.thickness = src.thickness;
  }
}

/** Match the WebGL slope filter on normal-mapped surfaces (including lazily attached photoTextures maps). */
function applyNormalMapSpecularAA(mat: MeshStandardNodeMaterial): boolean {
  if (!mat.normalMap || (mat.roughnessNode && !mat.userData._tbAllowNormalAA)) return false;
  if (mat.userData._tbNormalAAApplied) return false;
  mat.userData._tbNormalAAApplied = true;
  // StandardNodeMaterial adds its own geometric roughness afterwards, so only measure the variation introduced by the map.
  const baseRough = mat.roughnessNode ? (mat.roughnessNode as Node<'float'>) : materialRoughness;
  const slope = normalView.sub(normalViewGeometry);
  const dx = dFdx(slope);
  const dy = dFdy(slope);
  const variance = dot(dx, dx).add(dot(dy, dy)).mul(0.18);
  mat.roughnessNode = sqrt(baseRough.mul(baseRough).add(min(variance.mul(2), 0.12)));
  return true;
}

/** `GLSL_GOLD_FLOOR`: no gold surface may be redder than polished gold is. */
const goldFloor = (color: Node<'vec3'>): Node<'vec3'> => max(color, vec3(...GOLD_REFLECTANCE).mul(color.r));

/** `tbCellHash` of the stone lattice in textures.ts: three even random numbers for the place of a stone. */
const cellHash = (cell: Node<'vec2'>): Node<'vec3'> => {
  const q = fract(vec3(cell.x, cell.y, cell.x).mul(vec3(0.1031, 0.1030, 0.0973)));
  const m = q.add(dot(q, q.yxz.add(33.33)));
  return fract(m.xxy.add(m.yzz).mul(m.zyx));
};

/** `tbStoneMove` of textures.ts: how far to move the texture coordinate `at`, so that its place shows another stone. */
const stoneMove = (at: Node<'vec2'>, lattice: Node<'vec4'>, plain: Node<'float'>): { move: Node<'vec2'>; cell: Node<'vec2'> } => {
  const row = floor(at.y.mul(lattice.y));
  const jointOf = (course: Node<'float'>) => select(fract(course.mul(0.5)).lessThan(0.25), lattice.z, lattice.w);
  const joint = jointOf(row);
  const along = at.x.sub(joint).mul(lattice.x);
  const cell = vec2(floor(along), row);
  const pick = cellHash(cell);
  const up = floor(pick.x.mul(lattice.y));
  const across = floor(pick.y.mul(lattice.x));
  // Cover the corner insets with the face of the same slab. The joint around the slab stays.
  const inSlab = vec2(fract(along), fract(at.y.mul(lattice.y))).sub(0.5);
  const off = abs(inSlab);
  const inset = pick.z.lessThan(plain).and(off.x.greaterThan(0.383)).and(off.x.lessThan(0.489)).and(off.y.greaterThan(0.27));
  const move = vec2(
    across.div(lattice.x).add(jointOf(row.add(up))).sub(joint).sub(select(inset, sign(inSlab.x).mul(0.125), float(0))),
    up.div(lattice.y),
  );
  return { cell, move: select(lattice.x.greaterThan(0), move, vec2(0)) };
};

const roomMin = uniformArray<'vec3'>(SHARED_ROOM_PROBES.uTbRoomMin.value, 'vec3');
const roomMax = uniformArray<'vec3'>(SHARED_ROOM_PROBES.uTbRoomMax.value, 'vec3');
const roomEye = uniformArray<'vec3'>(SHARED_ROOM_PROBES.uTbRoomEye.value, 'vec3');

/** `tbRoomRay` of scene.ts. xyz: the direction to look in from the probe; w: the share of the roughness that is left. */
const roomRay = (ray: Node<'vec3'>, rough: Node<'float'>): Node<'vec4'> => {
  const way = ray.add(float(1).sub(step(vec3(1e-5), abs(ray))).mul(1e-4));
  let result: Node<'vec4'> = vec4(ray, 1);
  // The first room that holds the point wins, so it comes last here.
  for (const index of [1, 0]) {
    const low = roomMin.element(index);
    const high = roomMax.element(index);
    const margin = min(positionWorld.sub(low), high.sub(positionWorld)).add(ROOM_PROBE_SLACK);
    const within = high.y.greaterThan(low.y).and(min(min(margin.x, margin.y), margin.z).greaterThan(0));
    const from = clamp(positionWorld, low.add(0.01), high.sub(0.01));
    const reach = max(high.sub(from).div(way), low.sub(from).div(way));
    const run = min(reach.x, min(reach.y, reach.z));
    const seen = from.add(way.mul(run)).sub(roomEye.element(index));
    const far = max(length(seen), 1e-3);
    result = select(within, vec4(seen.div(far), mix(clamp(run.div(far), ROOM_PROBE_SHARPEST, 1), float(1), rough)), result);
  }
  return result;
};

type EnvironmentContext = { getUV(node: Node, builder: unknown): Node<'vec3'>; getTextureLevel(node: Node): Node<'float'> };
type ContextBuilder = { context: EnvironmentContext; addContext(context: EnvironmentContext): EnvironmentContext; setContext(context: EnvironmentContext): void };

/**
 * A reflection probe with the box of its room (see SHARED_ROOM_PROBES and `getIBLRadiance` in scene.ts). Three asks an
 * environment node for two things: the mirrored light, which goes through the box here, and the light on a matt
 * surface, along the plain normal, which stays as it is in both back ends.
 */
class RoomProbeNode extends PMREMNode {
  static get type() { return 'RoomProbeNode'; }

  setup(builder: never): Node<'vec3'> {
    const build = (): Node<'vec3'> => (PMREMNode.prototype as unknown as { setup(builder: never): Node<'vec3'> }).setup.call(this, builder);
    const state = builder as unknown as ContextBuilder;
    const ray = state.context.getUV(this, builder);
    if ((ray as Node) === normalWorld) return build();
    const rough = state.context.getTextureLevel(this);
    const seen = roomRay(ray, rough).toVar();
    const before = state.addContext({ getUV: () => seen.xyz, getTextureLevel: () => rough.mul(seen.w) });
    const light = build();
    state.setContext(before);
    return light;
  }
}

/** What a light may add to while a surface is set up, next to the direct light that it returns. */
type LightingState = {
  material: THREE.Material & { aoMap?: THREE.Texture | null; tbLamps?: string; tbCloudShadow?: Node<'float'>; tbCrevice?: Node<'float'> };
  context: { irradiance: Node<'vec3'>; radiance: Node<'vec3'> };
};
const upInView = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz;
/** The share of the sun or of a lamp that reaches into the joints of this material. See CREVICE_SHADE in textures.ts. */
const inCrevice = (material: LightingState['material'], light: Node<'vec3'>): Node<'vec3'> =>
  material.tbCrevice && material.aoMap ? light.mul(material.tbCrevice) : light;

/**
 * The lamps as the light chunk of scene.ts has them: no lamp is stronger than `LAMP_LIGHT.nearest`, a fill light of a
 * room is mostly indirect light, a wood fire (no blue) stands behind the edge of its altar, and a surface with
 * `TB_NO_POINT_LIGHTS` gets no lamp at all.
 */
export class HouseLampNode extends PointLightNode {
  static get type() { return 'HouseLampNode'; }

  setupDirect(builder: NodeBuilder) {
    const { material, context: light } = builder as unknown as LightingState;
    if (material.tbLamps === 'off') return undefined;
    const direct = super.setupDirect(builder);
    if (!direct) return undefined;
    const toLamp = (direct.lightDirection as Node<'vec3'>).toVar();
    const raw = (direct.lightColor as Node<'vec3'>).toVar();
    const shine = raw.div(max(raw.x, max(raw.y, raw.z)).div(LAMP_LIGHT.nearest).add(1)).toVar();
    if (Math.abs((this.light?.decay ?? 0) - LAMP_LIGHT.decay) < 0.01) {
      const room = shine.mul(vec3(...LAMP_LIGHT.tint)).toVar();
      const mirrored = reflect(positionViewDirection.negate(), normalView).toVar();
      const side = dot(normalView, toLamp).mul(0.5).add(0.5);
      const lobe = dot(mirrored, toLamp).mul(0.5).add(0.5);
      // The floor of these rooms is golden too. Upright gold mirrors it, so it must not look like a black pit.
      const low = float(1).sub(smoothstep(-0.75, 0, dot(mirrored, upInView)));
      light.irradiance.addAssign(room.mul(side.mul(LAMP_LIGHT.diffuse[1]).add(LAMP_LIGHT.diffuse[0])));
      light.radiance.addAssign(room.mul(vec3(...LAMP_LIGHT.floor).mul(low).add(lobe.pow(3).mul(LAMP_LIGHT.gloss[1])).add(LAMP_LIGHT.gloss[0])));
      return { lightDirection: toLamp, lightColor: inCrevice(material, shine.mul(LAMP_LIGHT.direct)) };
    }
    const below = dot(this.getLightVector(builder) as Node<'vec3'>, upInView);
    const hidden = smoothstep(2.6, 3.4, below).mul(smoothstep(0.30, 0.66, dot(toLamp, upInView)));
    return { lightDirection: toLamp, lightColor: inCrevice(material, shine.mul(select(raw.z.equal(0), float(1).sub(hidden), float(1)))) };
  }
}

const TSL_NEAR_SHADOW_KERNEL = Array.from({ length: 6 }, (_, i) => {
  const angle = i * 2.3999632;
  const radius = Math.sqrt((i + 0.5) / 6);
  return [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;
});

const uTslNearShadowMatrix = uniform(SHARED_NEAR_SHADOW.uMatrix.value);
const uTslNearShadowParams = uniform(SHARED_NEAR_SHADOW.uParams.value);
const tslNearShadowTexNode = texture(SHARED_NEAR_SHADOW.uMap.value);

/** Sync WebGPU dual-scale near-shadow texture & uniforms from `SHARED_NEAR_SHADOW` (zero allocations). */
export function syncTslNearShadow(): void {
  if (tslNearShadowTexNode.value !== SHARED_NEAR_SHADOW.uMap.value) {
    tslNearShadowTexNode.value = SHARED_NEAR_SHADOW.uMap.value;
  }
}

/**
 * WebGPU TSL counterpart to `tbSampleNearShadow` in `shaders.ts`:
 * 6-tap rotated golden-angle Vogel-disk PCF over the texel-snapped near cascade (`24–36 m`)
 * with smooth `[0, 0.12]` border fade into the wide shadow map (`120–240 m`).
 */
const tslSampleNearShadow = Fn(([wp, wn]: [Node<'vec3'>, Node<'vec3'>]) => {
  const clip = uTslNearShadowMatrix.mul(vec4(wp.add(wn.mul(uTslNearShadowParams.w)), float(1.0)));
  const invW = float(1.0).div(max(clip.w, float(1e-6)));
  // WebGPU render targets write NDC y=+1 to texture top (v=0) and y=-1 to bottom (v=1); invert Y to match ShadowNode.
  const scRaw = clip.xy.mul(invW).mul(0.5).add(0.5);
  const scXY = vec2(scRaw.x, float(1.0).sub(scRaw.y));
  // WebGPU ortho clip Z is [0, 1]; clamp cleanly for cross-backend stability.
  const scZ = clip.z.mul(invW);
  const inX = step(float(0.0), scXY.x).mul(step(scXY.x, float(1.0)));
  const inY = step(float(0.0), scXY.y).mul(step(scXY.y, float(1.0)));
  const inZ = step(float(0.0), scZ).mul(step(scZ, float(1.0)));
  const active = inX.mul(inY).mul(inZ).mul(step(float(0.5), uTslNearShadowParams.x));
  const edge = min(min(scXY.x, float(1.0).sub(scXY.x)), min(scXY.y, float(1.0).sub(scXY.y)));
  const fade = smoothstep(float(0.0), float(0.12), edge).mul(active);
  const phi = fract(float(52.9829189).mul(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))))).mul(6.2831853);
  const rad = uTslNearShadowParams.y.mul(1.6);
  const c = cos(phi).mul(rad);
  const s = sin(phi).mul(rad);
  const bias = uTslNearShadowParams.z;
  let sum: Node<'float'> = float(0.0);
  for (const [kx, ky] of TSL_NEAR_SHADOW_KERNEL) {
    const off = vec2(c.mul(kx).sub(s.mul(ky)), s.mul(kx).add(c.mul(ky)));
    const sampleUv = clamp(scXY.add(off), vec2(0.0), vec2(1.0));
    const sd = tslNearShadowTexNode.sample(sampleUv).r;
    sum = sum.add(step(scZ.sub(bias), sd));
  }
  return vec2(sum.mul(1 / 6), fade);
});

/** The sun, with warm limestone bounce and dual-scale near+wide shadow cascade parity on WebGPU. */
export class HouseSunNode extends DirectionalLightNode {
  static get type() { return 'HouseSunNode'; }

  setupDirect(builder: NodeBuilder) {
    const { material, context: light } = builder as unknown as LightingState;
    const direct = super.setupDirect(builder);
    if (!direct) return undefined;
    // The colour before the shadow: stone in the shade is lit by the sunny ground in front of it.
    const own = this as unknown as {
      baseColorNode: Node<'vec3'> | null;
      colorNode: Node<'vec3'>;
      shadowNode: Node<'float'> | null;
    };
    const toSun = cameraWorldMatrix.mul(vec4(direct.lightDirection as Node<'vec3'>, 0)).xyz;
    const from = normalize(vec3(toSun.x.negate().add(1e-4), -0.18, toSun.z.negate()));
    const facing = max(dot(normalWorld, from).mul(0.5).add(0.5), 0).mul(float(1).sub(abs(normalWorld.y).mul(0.32)));
    const strength = min(dot(own.baseColorNode ?? own.colorNode, vec3(0.2126, 0.7152, 0.0722)), SUN_BOUNCE.most);
    light.irradiance.addAssign(vec3(...SUN_BOUNCE.color).mul(facing.mul(strength).mul(SUN_BOUNCE.share)));
    const isIndoor = Boolean(material.defines && 'TB_INDOOR_SURFACE' in material.defines);
    if (!isIndoor) {
      const sunUnit = normalize(toSun);
      const dayGate = smoothstep(CANYON_LIGHT.dayMin, CANYON_LIGHT.dayMax, strength);
      const shadowSide = float(1.0).sub(smoothstep(-0.35, 0.25, dot(normalWorld, sunUnit)));
      const skyUp = clamp(normalWorld.y.mul(0.65).add(0.35), 0.0, 1.0);
      const soffitDown = float(1.0).sub(smoothstep(-0.78, -0.05, normalWorld.y));
      light.irradiance.addAssign(vec3(...CANYON_LIGHT.skyTint).mul(shadowSide.mul(skyUp).mul(strength).mul(dayGate).mul(CANYON_LIGHT.skyShare)));
      light.irradiance.addAssign(vec3(...CANYON_LIGHT.soffitTint).mul(soffitDown.mul(strength).mul(dayGate).mul(CANYON_LIGHT.soffitShare)));
    }
    let outColor = direct.lightColor as Node<'vec3'>;
    const builderObj = (builder as unknown as {
      object?: { receiveShadow?: boolean };
      renderer?: { shadowMap?: { enabled?: boolean } };
    });
    const receivesShadow = Boolean(
      this.light?.castShadow &&
      builderObj.object?.receiveShadow === true &&
      builderObj.renderer?.shadowMap?.enabled !== false &&
      own.baseColorNode &&
      own.shadowNode,
    );
    if (receivesShadow) {
      const nearSh = tslSampleNearShadow(positionWorld, normalWorld);
      const dualShadow = mix(own.shadowNode!, nearSh.x, nearSh.y);
      outColor = own.baseColorNode!.mul(dualShadow);
    }
    if (material.tbCloudShadow) {
      return { ...direct, lightColor: inCrevice(material, outColor.mul(material.tbCloudShadow)) };
    }
    if (outColor !== direct.lightColor) {
      return { ...direct, lightColor: outColor };
    }
    return direct;
  }
}

/**
 * An effect with a whole fragment shader of its own: flames, smoke, sound rings. The Ultra pass draws into three targets
 * (colour, normal, metal and roughness), and r188 writes the last two only for materials without a `fragmentNode`.
 * WebGPU then refuses the pipeline, and the frame with it. `mrt` gives zeros to every target that is not named here, and
 * zero alpha leaves the wall behind the effect as it is.
 */
class StageEffectMaterial extends MeshBasicNodeMaterial {
  override setupOutput(builder: NodeBuilder, outputNode: Node): Node {
    const colour = super.setupOutput(builder, outputNode);
    const target = builder.renderer.getRenderTarget();
    return this.fragmentNode && target && target.textures.length > 1 ? mrt({ [target.texture.name]: colour }) : colour;
  }
}

/**
 * Incrementally mirror any texture or scalar updates that arrived asynchronously (photo/marble maps).
 *
 * Every frame compares the values that animate (visibility, opacity, colours, PBR scalars) and writes only what
 * changed. The nine map slots are compared when `mapsSweep` is set, or when the source's `version` has moved: a map
 * that arrives late (photo upgrade, painted texture) comes with `needsUpdate`, which moves it. The caller sets
 * `mapsSweep` for each mirror in turn, so a map set without `needsUpdate` still shows within MAP_SWEEP_FRAMES frames.
 */
function syncMaterialMirror(mirror: MaterialMirror, mapsSweep = true): void {
  syncMirrorState(mirror);
  if (!isStandardMirror(mirror)) return;
  const { source: src, target } = mirror;
  let changed = false;
  if (!target.normalScale.equals(src.normalScale)) target.normalScale.copy(src.normalScale);
  if (target.aoMapIntensity !== src.aoMapIntensity) target.aoMapIntensity = src.aoMapIntensity;
  if (target.bumpScale !== src.bumpScale) target.bumpScale = src.bumpScale;
  if (target.lightMapIntensity !== src.lightMapIntensity) target.lightMapIntensity = src.lightMapIntensity;
  if (target.envMapIntensity !== src.envMapIntensity) target.envMapIntensity = src.envMapIntensity;
  // deferMaps getters may load textures on first access. Avoid triggering them
  // on unwrapped variants, which cannot sample a material UV map.
  if (mirror.hasUV && (mapsSweep || mirror.mapsVersion !== src.version)) {
    mirror.mapsVersion = src.version;
    for (const slot of uvMaps) {
      const map = src[slot];
      if (target[slot] === map) continue;
      target[slot] = map;
      changed = true;
    }
    if (applyNormalMapSpecularAA(target)) changed = true;
  }
  if (target.envMap !== src.envMap) {
    target.envMap = src.envMap;
    // A new bake of a room comes with a new picture. The node takes it as it is, and nothing compiles again.
    if (target.envNode instanceof RoomProbeNode && src.envMap) target.envNode.value = src.envMap;
    else changed = true;
  }
  if (!target.color.equals(src.color)) target.color.copy(src.color);
  if (!target.emissive.equals(src.emissive)) target.emissive.copy(src.emissive);
  if (target.emissiveIntensity !== src.emissiveIntensity) target.emissiveIntensity = src.emissiveIntensity;
  if (target.roughness !== src.roughness) target.roughness = src.roughness;
  if (target.metalness !== src.metalness) target.metalness = src.metalness;
  if (changed) target.needsUpdate = true;
}

type StandardMirror = MaterialMirror & {
  readonly source: THREE.MeshStandardMaterial;
  readonly target: MeshStandardNodeMaterial;
};

function isStandardMirror(mirror: MaterialMirror): mirror is StandardMirror {
  return mirror.standard;
}

/** The settings that every material has, compared each frame. */
function syncMirrorState(mirror: MaterialMirror): void {
  const { source, target } = mirror;
  if (target.visible !== source.visible) target.visible = source.visible;
  if (target.opacity !== source.opacity) target.opacity = source.opacity;
  if (target.transparent !== source.transparent) {
    target.transparent = source.transparent;
    target.needsUpdate = true;
  }
  if (target.side !== source.side) {
    target.side = source.side;
    target.needsUpdate = true;
  }
  if (target.depthWrite !== source.depthWrite) {
    target.depthWrite = source.depthWrite;
    target.needsUpdate = true;
  }
  if (target.alphaTest !== source.alphaTest) {
    target.alphaTest = source.alphaTest;
    target.needsUpdate = true;
  }
  if (target.colorWrite !== source.colorWrite) target.colorWrite = source.colorWrite;
  if (target.polygonOffset !== source.polygonOffset || target.polygonOffsetFactor !== source.polygonOffsetFactor || target.polygonOffsetUnits !== source.polygonOffsetUnits) {
    const toggled = target.polygonOffset !== source.polygonOffset;
    target.polygonOffset = source.polygonOffset;
    target.polygonOffsetFactor = source.polygonOffsetFactor;
    target.polygonOffsetUnits = source.polygonOffsetUnits;
    if (toggled) target.needsUpdate = true;
  }
  if (target.clippingPlanes !== source.clippingPlanes) {
    target.clippingPlanes = source.clippingPlanes;
    target.needsUpdate = true;
  }
}

/** Attach original GLSL uniform/update handles onto the TSL NodeMaterial so existing callers remain transparent. */
function bridgeShaderHandle(src: THREE.ShaderMaterial, dst: MeshBasicNodeMaterial): void {
  Object.assign(dst, { uniforms: src.uniforms });
  const srcWithUpdate = src as unknown as { update?: (elapsed: number) => void };
  if (typeof srcWithUpdate.update === 'function') {
    Object.assign(dst, { update: srcWithUpdate.update.bind(src) });
  }
  dst.userData.tslFromShader = true;
  dst.onBeforeRender = src.onBeforeRender;
  dst.fog = src.fog;
  dst.visible = src.visible;
}

// ---------------------------------------------------------------------------
// Main TSL Scene Bridge Factory
// ---------------------------------------------------------------------------

export function createTslSceneBridge(options: {
  skyUniforms: SkyUniformRefs;
  groundAerialUniforms?: GroundAerialUniformRefs | null;
  terrainClearUniforms?: TerrainClearUniformRefs | null;
  /** Samples per pixel of the pass that draws now. */
  sampleCount?: () => number;
}): TslSceneBridge {
  const noiseTex = getSharedNoise2D();
  const { sampleNoise2, sampleNoise2Pair, sampleNoise3, sampleNoise3Pair, fbm2Fast } = makeNoiseHelpers(noiseTex);

  const textureUpdates = new Set<() => void>();
  const mirrors = new Set<MaterialMirror>();
  const converted = new Map<THREE.Material, Map<string, THREE.Material>>();
  const ownedNodeMaterials = new Set<THREE.Material>();

  function own<T extends THREE.Material>(material: T): T {
    ownedNodeMaterials.add(material);
    material.addEventListener('dispose', () => ownedNodeMaterials.delete(material));
    return material;
  }

  // Shared reactive sky TSL uniforms (bound once to scene.ts skyUniforms)
  const makeSkyNodes = (sky: SkyUniformRefs) => ({
    uTime: bindUniform(sky.uTime, 0),
    uSunDir: bindUniform(sky.uSunDirection, new THREE.Vector3(1, 0.3, 0)),
    uGlowDir: bindUniform(sky.uGlowDirection, new THREE.Vector3(1, 0.2, 0)),
    uSunRad: bindUniform(sky.uSunRadiance, new THREE.Color(3, 2.6, 2)),
    uZenith: bindUniform(sky.uZenith, new THREE.Color(0.18, 0.42, 0.92)),
    uMiddle: bindUniform(sky.uMiddle, new THREE.Color(0.42, 0.65, 0.95)),
    uHorizonSun: bindUniform(sky.uHorizonSun, new THREE.Color(1.0, 0.85, 0.65)),
    uHorizonAnti: bindUniform(sky.uHorizonAnti, new THREE.Color(0.68, 0.78, 0.92)),
    uGlow: bindUniform(sky.uGlow, new THREE.Color(1.0, 0.72, 0.36)),
    uCloudLit: bindUniform(sky.uCloudLit, new THREE.Color(1.0, 0.95, 0.88)),
    uCloudShade: bindUniform(sky.uCloudShade, new THREE.Color(0.48, 0.52, 0.62)),
    uDisc: bindUniform(sky.uDisc, new THREE.Vector3(0, 0.02, 0)),
    uClouds: bindUniform(sky.uClouds, 0.4),
    uStars: bindUniform(sky.uStars, 0),
    uMist: bindUniform(sky.uMist, new THREE.Vector4(0.85, 0.78, 0.68, 0)),
  });

  const mainSkyNodes = makeSkyNodes(options.skyUniforms);

  const cloudWind = (time: Node<'float'>) => vec2(...CLOUD_LAYER.wind).mul(time);
  const rotateNoise = (q: Node<'vec2'>) => vec2(q.x.mul(0.8).sub(q.y.mul(0.6)), q.x.mul(0.6).add(q.y.mul(0.8)));
  const cloudField = (p: Node<'vec2'>) => {
    const q = p.mul(1.55).add(vec2(13.4, 27.8));
    return sampleNoise2(q).mul(0.68).add(sampleNoise2(rotateNoise(q).mul(2.43).add(7.1)).mul(0.32));
  };
  // HouseSunNode reads this only on exterior macro and terrain materials. Ambient and point light are unchanged.
  const cloudShadow = Fn(() => {
    const sun = mainSkyNodes.uSunDir;
    const strength = saturate(mainSkyNodes.uClouds.mul(float(1).sub(mainSkyNodes.uDisc.z)))
      .mul(smoothstep(0.05, 0.22, sun.y));
    const factor = float(1).toVar();
    If(strength.greaterThan(0), () => {
      const p = positionWorld.div(CLOUD_LAYER.metres);
      const atBase = p.xz.add(sun.xz.mul(float(1).sub(p.y).div(max(0.05, sun.y))));
      const field = cloudField(atBase.add(cloudWind(mainSkyNodes.uTime)));
      factor.subAssign(strength.mul(CLOUD_LAYER.shadow).mul(smoothstep(0.38, 0.72, field)));
    });
    return factor;
  })();

  const horizonCosine = (dir: Node<'vec3'>, skyNodes: ReturnType<typeof makeSkyNodes>) => {
    // Scale horizontal alignment by cos(pitch) (|dir.xz| / |dir|) to prevent a nadir/zenith singularity cone.
    const dirLen = max(length(dir), float(1e-6));
    const glowLen = max(length(skyNodes.uGlowDir.xz), float(1e-6));
    return clamp(dot(dir.xz.div(dirLen), skyNodes.uGlowDir.xz.div(glowLen)), float(-1.0), float(1.0));
  };
  const horizonColorNode = (dir: Node<'vec3'>, skyNodes: ReturnType<typeof makeSkyNodes>) => {
    const g = horizonCosine(dir, skyNodes);
    return mix(skyNodes.uHorizonAnti, skyNodes.uHorizonSun, pow(g.mul(0.5).add(0.5), float(3.5)));
  };
  /** The colour of open land from its painted colour. Twin of `tbLandLook`. */
  const landLook = (painted: Node<'vec3'>): Node<'vec3'> => {
    const light = max(dot(painted, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
    return max(mix(vec3(light), painted, GROUND_LOOK.depth), vec3(0)).mul(min(pow(light.div(GROUND_LOOK.mean), GROUND_LOOK.relief), GROUND_LOOK.most));
  };
  /** 0 away from the glow, 1 towards it. Twin of `tbSunward`. */
  const sunwardNode = (dir: Node<'vec3'>) => pow(horizonCosine(dir, mainSkyNodes).mul(0.5).add(0.5), float(2));
  /** How much air lies in the way. Twin of `tbAirDepth`. */
  const airDepthNode = (dist: Node<'float'>, thin: Node<'float'>): Node<'float'> => {
    const reach = density.mul(dist);
    return reach.mul(reach).add(max(reach.sub(AERIAL_LIGHT.clear), 0).mul(AERIAL_LIGHT.near)).mul(thin);
  };
  /** The colour of what stands behind an optical depth of air. Twin of `tbAerial`; both use AERIAL_LIGHT. */
  const aerialNode = (seen: Node<'vec3'>, dir: Node<'vec3'>, air: Node<'vec3'>, optical: Node<'float'>): Node<'vec3'> => {
    const toSun = sunwardNode(dir).toVar();
    const left = exp(mix(vec3(...AERIAL_LIGHT.away), vec3(...AERIAL_LIGHT.toward), toSun).mul(optical).negate()).toVar();
    const day = smoothstep(AERIAL_LIGHT.day[0], AERIAL_LIGHT.day[1], dot(air, vec3(0.2126, 0.7152, 0.0722)));
    const tint = mix(vec3(...AERIAL_LIGHT.slate), vec3(...AERIAL_LIGHT.gold), toSun);
    return mix(air.mul(mix(vec3(1), tint, left.y.mul(day).mul(AERIAL_LIGHT.tint))), seen, left);
  };

  // -------------------------------------------------------------------------
  // 1. Sky Dome (TSL procedural Rayleigh/Mie + clouds + sun/moon + stars)
  // -------------------------------------------------------------------------
  const skyMaps = new Set<ReturnType<typeof rtt>>();
  const createSkyDomeMaterial = (
    sky: SkyUniformRefs,
    includeDiscAndStars = true,
  ): MeshBasicNodeMaterial => {
    const sn = sky === options.skyUniforms ? mainSkyNodes : makeSkyNodes(sky);
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'sky-dome [TSL]';
    mat.side = THREE.BackSide;
    mat.depthWrite = false;
    mat.depthTest = true;
    mat.depthFunc = THREE.LessEqualDepth;
    mat.fog = false;
    mat.vertexNode = Fn(() => {
      const clip = cameraProjectionMatrix.mul(modelViewMatrix.mul(vec4(positionGeometry, 1)));
      return vec4(clip.xy, clip.w.mul(0.99999), clip.w);
    })();

    const hg = (c: Node<'float'>, g: number) => {
      const g2 = g * g;
      return float(1.0 - g2).div(
        float(12.5663706).mul(pow(max(float(1.0 + g2).sub(c.mul(2.0 * g)), float(1e-4)), float(1.5))),
      );
    };
    const kyAirmass = (elevIn: Node<'float'>) => {
      const elev = max(elevIn, float(0.0));
      const deg = asin(clamp(elev, float(0.0), float(1.0))).mul(57.2957795);
      return float(1.0).div(max(elev.add(float(0.15).mul(pow(max(deg.add(3.885), float(0.5)), float(-1.253)))), float(0.027)));
    };

    const cloudDistance = (d: Node<'vec3'>, h: number) =>
      float(2 * h).div(d.y.add(sqrt(d.y.mul(d.y).add(dot(d.xz, d.xz).mul(4 * CLOUD_LAYER.curvature * h)))));
    const cloudHeight = (p: Node<'vec3'>) =>
      p.y.add(dot(p.xz, p.xz).mul(CLOUD_LAYER.curvature)).sub(1).div(CLOUD_LAYER.top - 1);
    const cloudDensity = (p: Node<'vec3'>, h: Node<'float'>, wind: Node<'vec2'>, bias: Node<'float'>, detail: boolean) => {
      const xz = p.xz.add(wind);
      const q = vec3(xz, p.y).mul(vec3(3.8, 3.8, 3.6)).add(9.7);
      const n = sampleNoise3Pair(q);
      const ridge = float(1).sub(abs(n.y.mul(2).sub(1)));
      let mass = cloudField(xz).mul(0.595).add(n.x.mul(0.285)).add(ridge.mul(0.12)).sub(bias).sub(h.mul(h).mul(0.23));
      if (detail) {
        const fine = sampleNoise3Pair(q.mul(2.18).add(4.2));
        mass = mass.add(fine.x.sub(0.5).mul(0.15)).add(float(0.28).sub(abs(fine.y.mul(2).sub(1))).mul(0.10))
          .add(sampleNoise3(q.mul(5.24).add(11.3)).sub(0.5).mul(0.08));
      }
      return smoothstep(0.51, 0.64, mass).mul(smoothstep(0, 0.085, h)).mul(float(1).sub(smoothstep(0.80, 1, h)));
    };

    const bakeSky = (d: Node<'vec3'>) => {
      const e = max(d.y, float(0.0));
      const sunY = sn.uGlowDir.y;
      const cosGlow = clamp(dot(d, sn.uGlowDir), float(-1.0), float(1.0));
      const horizon = horizonColorNode(d, sn);

      // Jerusalem (~750 m ASL) physical optical depth: Rayleigh + stratospheric Chappuis Ozone
      const betaExt = vec3(
        0.055 * 0.91 + 0.0085,
        0.130 * 0.91 + 0.0260,
        0.224 * 0.91 + 0.0018,
      );
      const starsClamped = clamp(sn.uStars, float(0.0), float(1.0));
      const dayW = float(1.0).sub(starsClamped);
      const amView = min(kyAirmass(e), float(24.0));

      const rayDepthMid = float(1.0).sub(exp(e.mul(float(7.5).add(sn.uStars.mul(5.5))).negate()));
      const rayDepthZen = float(1.0).sub(exp(e.mul(e).mul(4.2).add(e.mul(0.75)).negate()));
      let col: Node<'vec3'> = mix(horizon, sn.uMiddle, rayDepthMid);
      col = mix(col, sn.uZenith, rayDepthZen);

      // High-altitude Rayleigh chromaticity, polarization band & cobalt-cerulean zenith purity
      const viewTrans = exp(betaExt.mul(max(amView.sub(1.0), float(0.0)).mul(0.14)).negate());
      const rayPhase = float(0.75).mul(float(1.0).add(cosGlow.mul(cosGlow)));
      const rayMod = smoothstep(float(0.05), float(0.32), e).mul(dayW);
      const cobaltGain = vec3(0.92, 0.98, 1.12);
      const rayLift = mix(float(1.0), float(0.88).add(rayPhase.mul(0.16)), rayMod.mul(smoothstep(float(0.25), float(0.85), e)));
      col = col
        .mul(mix(vec3(1.0, 1.0, 1.0), viewTrans, rayMod.mul(0.48)))
        .mul(mix(vec3(1.0, 1.0, 1.0), cobaltGain, rayMod.mul(rayDepthZen).mul(0.55)))
        .mul(rayLift);

      // Twelve-band Rayleigh, dust and ozone chroma at the luminance of the grade
      const hSunLuma = dot(sn.uHorizonSun, vec3(0.2126, 0.7152, 0.0722));
      const keep = includeDiscAndStars ? float(1) : mix(float(SKYLIGHT_CHROMA.day), float(SKYLIGHT_CHROMA.night), starsClamped);
      col = spectralSkyGrade({
        base: col, d, glowDir: sn.uGlowDir, stars: sn.uStars, afterglow: smoothstep(float(0.04), float(0.18), hSunLuma), keep,
      }) as Node<'vec3'>;

      // Two-lobe Henyey-Greenstein Mie: tight crisp solar aureole (0.84) + warm desert-dust halo (0.36). Two thirds of it
      // now take the measured shape of dust, with the same light in all (the two lobes add up to 1.6).
      const sunTrans = (spectralSun({ mu: sunY }) as Node<'vec3'>).toVar();
      const mieTint = mix(vec3(1.0, 1.0, 1.0), sunTrans.div(max(sunTrans.x, float(0.001))), dayW.mul(0.32));
      const mieNorm = mix(float(1.0), float(0.65), starsClamped);
      const twoLobe = hg(cosGlow, 0.84).mul(0.82).add(hg(cosGlow, 0.36).mul(0.78));
      const mie = mix(twoLobe, (spectralDustPhase({ nu: cosGlow }) as Node<'float'>).mul(1.6), float(0.65)).mul(mieNorm);
      const mieDecay = exp(e.mul(float(1.35).add(sn.uStars.mul(0.35))).negate())
        .mul(float(1.0).sub(clamp(sunY, float(0.0), float(1.0)).mul(0.12)))
        .mul(smoothstep(float(0.0), float(0.09), e));
      col = col.add(sn.uGlow.mul(mieTint).mul(mie).mul(mieDecay));

      // Chappuis Ozone Belt of Venus: anti-solar rose-violet twilight arch opposite low sun
      const beltWin = smoothstep(float(-0.08), float(0.14), sunY)
        .mul(float(1.0).sub(smoothstep(float(0.26), float(0.55), sunY)))
        .mul(smoothstep(float(0.04), float(0.18), hSunLuma));
      const antiBase = max(cosGlow.negate(), float(0.0));
      const antiW = antiBase.mul(pow(max(antiBase, float(1e-4)), float(0.6)));
      const beltBand = exp(e.mul(-5.2)).mul(smoothstep(float(0.015), float(0.075), e));
      const venusLow = smoothstep(float(0.02), float(0.18), sunY);
      const venusTint = mix(vec3(0.11, 0.055, 0.135), vec3(0.22, 0.10, 0.17), venusLow);
      col = col.add(venusTint.mul(beltWin).mul(antiW).mul(beltBand).mul(mix(float(0.65), float(1.0), dayW)));

      const skyColor = col.toVar();
      If(sn.uClouds.greaterThan(0).and(d.y.greaterThan(0.012)), () => {
        const back = cosGlow.mul(0.5).add(0.5);
        const reached = mix(float(1), pow(back, 5), sn.uStars);
        const wind = cloudWind(sn.uTime);
        const p = rotateNoise(d.xz.div(d.y.add(0.16)).add(wind.mul(0.55)));
        const warp = fbm2Fast(p.mul(0.9).add(3), true);
        const wisps = fbm2Fast(vec2(p.x.mul(0.85), p.y.mul(3.3)).add(warp.mul(1.9)), true);
        const hair = fbm2Fast(vec2(p.x.mul(2.1).add(p.y.mul(1.3)), p.y.mul(13)).add(warp.mul(3.4)), true);
        const patches = smoothstep(0.36, 0.68, fbm2Fast(p.mul(0.55).add(21), true));
        const cirrus = smoothstep(0.42, 0.84, wisps.mul(0.80).add(hair.mul(0.24))).mul(patches).mul(sn.uClouds);
        skyColor.assign(mix(skyColor, mix(sn.uCloudShade, sn.uCloudLit, back.mul(back).mul(0.54).add(0.42).mul(reached)),
          cirrus.mul(smoothstep(0.012, 0.2, d.y)).mul(0.34)));

        const start = cloudDistance(d, 1).toVar();
        const stride = cloudDistance(d, CLOUD_LAYER.top).sub(start).div(CLOUD_LAYER.steps).toVar();
        const jitter = fract(fract(dot(floor(d.mul(940)), vec3(0.06711056, 0.00583715, 0.043))).mul(52.9829189));
        const offset = mix(jitter, float(0.5), smoothstep(0.16, 0.72, d.y)).toVar();
        const bias = float(1).sub(sn.uClouds).mul(0.11).add(smoothstep(0.7, 1, d.y).mul(0.045)).add(0.014).toVar();
        const mu = clamp(dot(d, sn.uSunDir), -1, 1);
        const phase = hg(mu, 0.78).mul(0.65).add(hg(mu, -0.22).mul(0.35)).toVar();
        const light = vec3(0).toVar();
        const trans = float(1).toVar();
        Loop(CLOUD_LAYER.steps, ({ i }) => {
          If(trans.lessThan(0.01), () => { Break(); });
          const at = d.mul(start.add(float(i).add(offset).mul(stride))).toVar();
          const h = cloudHeight(at).toVar();
          const rho = cloudDensity(at, h, wind, bias, true).toVar();
          If(rho.greaterThan(0.001), () => {
            // Phase 6.5: 5-step volumetric cumulus sun march, now at each occupied view sample.
            const tau = float(0).toVar();
            Loop(CLOUD_LAYER.sunSteps, ({ i: j }) => {
              const sunAt = at.add(sn.uSunDir.mul(float(j).add(0.5).mul(0.085))).toVar();
              tau.addAssign(cloudDensity(sunAt, cloudHeight(sunAt), wind, bias, false).mul(1.36));
            });
            const powder = float(1).sub(exp(tau.mul(-2)));
            const scatter = exp(tau.negate()).mul(powder.mul(0.55).add(0.81).add(phase.mul(1.1)));
            const body = sn.uCloudShade.mul(h.mul(0.48).add(0.68))
              .add(sn.uCloudLit.mul(scatter.add(h.mul(0.15).mul(powder)).mul(reached)));
            const opacity = float(1).sub(exp(rho.mul(stride).mul(-18).mul(sn.uClouds)));
            light.addAssign(body.mul(trans.mul(opacity)));
            trans.mulAssign(float(1).sub(opacity));
          });
        });
        skyColor.assign(mix(skyColor, skyColor.mul(trans).add(light), smoothstep(0.018, 0.245, d.y)));
      });
      return mix(horizon, skyColor, smoothstep(float(-0.01), float(0.05), d.y));
    };

    // Only PMREM evaluates the sky directly, during its own bake. Keep the live dome to one filtered
    // read, with the same resolution and dirty flag as the WebGL2 panorama.
    const d = normalize(positionLocal);
    const map = includeDiscAndStars ? rtt(Fn(() => {
      const phi = uv().x.sub(0.5).mul(2 * Math.PI);
      const theta = uv().y.sub(0.5).mul(Math.PI);
      return vec4(bakeSky(vec3(cos(phi).mul(cos(theta)), sin(theta), sin(phi).mul(cos(theta)))), 1);
    })(), 512, 256, { autoUpdate: false, depthBuffer: false, wrapS: THREE.RepeatWrapping }) : null;
    if (map) {
      map.uvNode = vec2(atan(d.z, d.x).div(2 * Math.PI).add(0.5), asin(clamp(d.y, -1, 1)).div(Math.PI).add(0.5));
      skyMaps.add(map);
      mat.addEventListener('dispose', () => { skyMaps.delete(map); map.dispose(); });
    }
    mat.colorNode = Fn(() => {
      let col = map ? map.rgb : bakeSky(d);
      if (includeDiscAndStars) {
        // 2-layer 3D hash-cell starfield (matches WebGL2 SKY_FRAGMENT in scene.ts, no polar pinching)
        col = col.add(
          (starField({ d, uTime: sn.uTime }) as Node<'vec3'>)
            .mul(sn.uStars)
            .mul(smoothstep(float(0.03), float(0.32), d.y)),
        );

        // Sun / Moon disc & halo
        const cosSun = clamp(dot(d, sn.uSunDir), float(-1.0), float(1.0));
        const angle = asin(clamp(length(cross(d, sn.uSunDir)), float(0.0), float(1.0)));
        const inFront = smoothstep(float(0.0), float(0.1), cosSun);
        const discRad = max(sn.uDisc.y, float(0.001));
        const disc = float(1.0).sub(smoothstep(discRad.mul(0.9), discRad, angle)).mul(inFront);
        const moonHalo = vec3(0.11, 0.13, 0.19).mul(exp(angle.mul(-11.0))).mul(sn.uDisc.z).mul(inFront);
        const side = normalize(cross(sn.uSunDir, vec3(0, 1, 0)).add(vec3(1e-6, 0, 0)));
        const lunar = vec2(dot(d, side), dot(d, cross(side, sn.uSunDir))).div(discRad);
        const maria = smoothstep(0.42, 0.66, fbm2Fast(lunar.mul(1.7).add(4.2)));
        const moon = mix(vec3(1, 0.96, 0.86), vec3(0.56, 0.57, 0.60), maria.mul(0.75));
        const discColor = mix(vec3(1, 0.86, 0.62), moon, clamp(sn.uDisc.z, 0, 1));
        col = col.add(moonHalo);
        col = mix(col, discColor.mul(sn.uDisc.x), disc.mul(smoothstep(float(0.0), float(0.01), sn.uDisc.x)));
      }

      return col;
    })();

    return own(mat);
  };

  // -------------------------------------------------------------------------
  // 2. Environment Stone (for WebGPU PMREM court reflection baking)
  // -------------------------------------------------------------------------
  const createEnvironmentStoneMaterial = (sky: SkyUniformRefs): MeshBasicNodeMaterial => {
    const sn = sky === options.skyUniforms ? mainSkyNodes : makeSkyNodes(sky);
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'env-stone [TSL]';
    mat.side = THREE.FrontSide;
    mat.colorNode = Fn(() => {
      const p = positionWorld;
      const nRaw = normalize(normalWorld);
      const n = mix(nRaw, nRaw.negate(), smoothstep(float(0.0), float(0.01), dot(nRaw, p)));
      const blockVar = sampleNoise3(floor(p.mul(0.7)));
      const albedo = vec3(0.74, 0.62, 0.45).mul(float(0.82).add(blockVar.mul(0.36)));
      const ambient = mix(sn.uMiddle, sn.uHorizonSun.add(sn.uHorizonAnti).mul(0.5), float(0.5)).mul(mix(float(0.78), float(0.28), saturate(sn.uStars)));
      const direct = sn.uSunRad.mul(max(dot(n, sn.uSunDir), float(0.0))).mul(0.3183);
      return albedo.mul(direct.add(ambient));
    })();
    return own(mat);
  };

  // -------------------------------------------------------------------------
  // 3. Macro Variation Standard Material (`tb-macro` v3 — anti-tiling, RNM micro-normals, wetness, firelight)
  // -------------------------------------------------------------------------
  const firePosNodes = SHARED_FIRE_LIGHTS.uPos.value.map((v) => uniform(v));
  const fireColNodes = SHARED_FIRE_LIGHTS.uCol.value.map((v) => uniform(v));
  const detailReadyNode = uniform(SHARED_DETAIL_MAPS.ready.value);
  const groundDetailNode = uniform(SHARED_DETAIL_MAPS.groundDetail.value);
  const herodianDetailNode = uniform(SHARED_DETAIL_MAPS.herodianDetail.value);
  const highDetailNode = uniform(SHARED_DETAIL_MAPS.highDetail.value);
  const stoneMicroTex = uniformTexture(SHARED_DETAIL_MAPS.stoneMicroNormal.value);
  const beatenGoldTex = uniformTexture(SHARED_DETAIL_MAPS.beatenGoldNormal.value);
  const judeanRockTex = uniformTexture(SHARED_DETAIL_MAPS.judeanRockDetail.value);
  const fireTurbTex = uniformTexture(SHARED_DETAIL_MAPS.fireTurbulenceDetail.value);
  const skinMicroTex = uniformTexture(SHARED_DETAIL_MAPS.skinMicroNormal.value);
  const clothMicroTex = uniformTexture(SHARED_DETAIL_MAPS.clothMicroNormal.value);
  textureUpdates.add(() => {
    detailReadyNode.value = SHARED_DETAIL_MAPS.ready.value;
    groundDetailNode.value = SHARED_DETAIL_MAPS.groundDetail.value;
    herodianDetailNode.value = SHARED_DETAIL_MAPS.herodianDetail.value;
    highDetailNode.value = SHARED_DETAIL_MAPS.highDetail.value;
    if (stoneMicroTex.value !== SHARED_DETAIL_MAPS.stoneMicroNormal.value) stoneMicroTex.value = SHARED_DETAIL_MAPS.stoneMicroNormal.value;
    if (beatenGoldTex.value !== SHARED_DETAIL_MAPS.beatenGoldNormal.value) beatenGoldTex.value = SHARED_DETAIL_MAPS.beatenGoldNormal.value;
    if (judeanRockTex.value !== SHARED_DETAIL_MAPS.judeanRockDetail.value) judeanRockTex.value = SHARED_DETAIL_MAPS.judeanRockDetail.value;
    if (fireTurbTex.value !== SHARED_DETAIL_MAPS.fireTurbulenceDetail.value) fireTurbTex.value = SHARED_DETAIL_MAPS.fireTurbulenceDetail.value;
    if (skinMicroTex.value !== SHARED_DETAIL_MAPS.skinMicroNormal.value) skinMicroTex.value = SHARED_DETAIL_MAPS.skinMicroNormal.value;
    if (clothMicroTex.value !== SHARED_DETAIL_MAPS.clothMicroNormal.value) clothMicroTex.value = SHARED_DETAIL_MAPS.clothMicroNormal.value;
    for (let i = 0; i < 3; i++) {
      firePosNodes[i]!.value.copy(SHARED_FIRE_LIGHTS.uPos.value[i]!);
      fireColNodes[i]!.value.copy(SHARED_FIRE_LIGHTS.uCol.value[i]!);
    }
  });

  const evalWetFactor = (wp: Node<'vec3'>, upW: Node<'float'>, stoch: Node<'float'>, weathering: number): Node<'float'> => {
    if (weathering <= 0.05) return float(0.0);
    const yMask = smoothstep(float(-0.4), float(-0.2), wp.y).mul(float(1.0).sub(smoothstep(float(2.3), float(2.5), wp.y)));
    const dKiyor = length(wp.xz.sub(vec2(-11.52, 7.68)));
    const wetK = float(1.0).sub(smoothstep(float(1.15), float(2.75).add(stoch.mul(0.65)), dKiyor));
    const ewBand = float(1.0).sub(smoothstep(float(0.28), float(1.15).add(abs(stoch).mul(0.45)), abs(wp.z.sub(1.44))));
    const ewSpan = smoothstep(float(-34.0), float(-32.0), wp.x).mul(float(1.0).sub(smoothstep(float(-15.5), float(-13.5), wp.x)))
      .add(smoothstep(float(16.0), float(19.0), wp.x).mul(float(1.0).sub(smoothstep(float(123.0), float(127.0), wp.x))));
    const azBand = float(1.0).sub(smoothstep(float(0.28), float(1.10), abs(wp.z.sub(9.60))));
    const azSpan = smoothstep(float(-6.5), float(-5.0), wp.x).mul(float(1.0).sub(smoothstep(float(8.0), float(9.5), wp.x)));
    const horiz = clamp(max(wetK, max(ewBand.mul(ewSpan), azBand.mul(azSpan))).mul(upW).mul(yMask), 0.0, 1.0);
    const splash = float(1.0).sub(smoothstep(float(0.95), float(2.25), dKiyor))
      .mul(float(1.0).sub(smoothstep(float(0.25), float(1.55), wp.y)))
      .mul(smoothstep(float(-0.3), float(0.05), wp.y)).mul(0.65);
    return max(horiz, splash);
  };

  const evalWearFactor = (wp: Node<'vec3'>, upW: Node<'float'>, weathering: number): Node<'float'> => {
    if (weathering <= 0.05) return float(0.0);
    const ulam = smoothstep(float(-32.8), float(-31.8), wp.x)
      .mul(float(1.0).sub(smoothstep(float(-25.2), float(-24.2), wp.x)))
      .mul(float(1.0).sub(smoothstep(float(2.6), float(4.5), abs(wp.z))))
      .mul(smoothstep(float(1.6), float(2.0), wp.y))
      .mul(float(1.0).sub(smoothstep(float(4.9), float(5.25), wp.y)));
    const gate = smoothstep(float(17.5), float(20.0), wp.x)
      .mul(float(1.0).sub(smoothstep(float(120.0), float(123.0), wp.x)))
      .mul(float(1.0).sub(smoothstep(float(2.4), float(4.8), abs(wp.z))))
      .mul(float(1.0).sub(smoothstep(float(1.6), float(2.2), wp.y)));
    return clamp(max(ulam, gate.mul(0.85)).mul(upW), 0.0, 1.0);
  };

  const evalFireLightsTsl = (wp: Node<'vec3'>, wn: Node<'vec3'>, viewDir: Node<'vec3'>, albedo: Node<'vec3'>, rough: Node<'float'>): Node<'vec3'> => {
    let totalDiff: Node<'vec3'> = vec3(0, 0, 0);
    let totalSpec: Node<'vec3'> = vec3(0, 0, 0);
    const shininess = mix(float(32.0), float(4.0), clamp(rough, 0.04, 1.0));
    for (let i = 0; i < 3; i++) {
      const toL = firePosNodes[i]!.sub(wp);
      const d2 = dot(toL, toL);
      const d = sqrt(max(d2, float(0.04)));
      const L = toL.div(d);
      const atten = float(1.0).div(float(1.0).add(d2.mul(0.028))).mul(float(1.0).sub(smoothstep(float(8.0), float(46.0), d)));
      const ndl = max(float(0.0), dot(wn, L).add(0.25).div(1.25));
      const H = normalize(L.add(viewDir));
      const spec = pow(max(dot(wn, H), float(0.0)), shininess).mul(0.28).mul(float(1.0).sub(clamp(rough, 0.04, 0.92)));
      const radiance = fireColNodes[i]!.mul(atten);
      totalDiff = totalDiff.add(radiance.mul(albedo).mul(ndl.mul(0.25)));
      totalSpec = totalSpec.add(radiance.mul(spec));
    }
    return totalDiff.add(totalSpec);
  };

  const weatherWind = bindUniform(SHARED_WEATHER.uWind, new THREE.Vector2());
  const weatherTime = bindUniform(SHARED_WEATHER.uTime, 0);
  const rain = bindUniform(SHARED_WEATHER.uRain, 0);
  const wetness = bindUniform(SHARED_WEATHER.uWetness, 0);
  const sheltered = (p: Node<'vec3'>) => p.y.lessThan(0).or(p.x.lessThan(-25).and(p.x.greaterThan(-66))
    .and(abs(p.z).lessThan(5)).and(p.y.lessThan(24)));
  const wetAmount = () => select(sheltered(positionWorld), float(0), wetness.mul(smoothstep(0.65, 0.92, normalWorldGeometry.y)));
  const puddle = () => {
    const p = positionWorld.xz;
    const stoch = sampleNoise2(p.mul(0.085).add(vec2(11.4, -7.2))).sub(0.5);
    const low = sin(p.x.mul(1.7).add(sin(p.y.mul(2.3)))).add(cos(p.y.mul(1.4).add(p.x.mul(0.7)))).add(stoch.mul(2));
    return smoothstep(0.38, 0.95, low).mul(wetAmount());
  };
  const rippleNormal = (base: Node<'vec3'>) => {
    const n = base.toVar();
    If(wetness.greaterThan(0.001).and(rain.greaterThan(0.01)), () => {
      const pool = puddle().toVar();
      If(pool.greaterThan(0.001), () => {
        const cell = positionWorld.xz.mul(1.8);
        const q = fract(cell).sub(0.5);
        const age = fract(weatherTime.mul(1.7).add(dot(floor(cell), vec2(0.317, 0.713))));
        const r = length(q);
        const ring = sin(r.mul(65).sub(age.mul(25))).mul(float(1).sub(smoothstep(0, 0.10, abs(r.sub(age.mul(0.38))))));
        const slope = q.mul(ring).mul(float(1).sub(age)).mul(pool).mul(rain).mul(0.42);
        n.assign(normalize(n.add(cameraViewMatrix.mul(vec4(slope.x, 0, slope.y, 0)).xyz)));
      });
    });
    return n;
  };

  const createMacroStandardMaterial = (
    src: THREE.MeshStandardMaterial,
    amount = 0.12,
    metres = 11,
    roughAmount = 1.0,
    weathering = 0.8,
    isGold = false,
    stones = false,
    polish = 0,
    burnish = 0,
    land = false,
    herodianAshlar = false,
  ): MeshStandardNodeMaterial => {
    const mat = new MeshStandardNodeMaterial();
    copyStandardProps(src, mat);
    mat.userData._tbAllowNormalAA = true;
    // Every map of a stone material is read at the moved place, with the derivatives of the plain coordinate: next to
    // a joint the move jumps. The numbers follow the map that is on the material at that draw (see `addMacroVariation`).
    const latticeValue = new THREE.Vector4();
    const placeValue = new THREE.Vector4(1, 1, 0, 0);
    const lattice = uniform(latticeValue).onRenderUpdate(() => stoneLatticeOf(mat.map, latticeValue));
    const plain = uniform(0).onRenderUpdate(() => stonePlainShareOf(mat.map));
    const place = uniform(placeValue).onRenderUpdate(() =>
      mat.map ? placeValue.set(mat.map.repeat.x, mat.map.repeat.y, mat.map.offset.x, mat.map.offset.y) : placeValue);
    const stoneAt = stones ? uv().mul(place.xy).add(place.zw) : null;
    const stone = stoneAt && stoneMove(stoneAt, lattice, plain);
    // Optional Herodian drafted-margin ashlar wall coordinates & single-evaluation packed mat4x4f (medium+ tiers; zero loop cost on low tier).
    // Right-handed wall tangent matching applyBoxUV (+u = cross(UP, N) = (N.z, 0, -N.x); +v = cross(N, T) = +Y)
    // so dot(grainTangent, boxUvTangent) == +1.00 across all 4 cardinal walls.
    const hWallN = normalWorldGeometry;
    const hWallTRaw = vec3(hWallN.z, float(0), hWallN.x.negate());
    const hWallTLen = length(hWallTRaw);
    const hWallT = select(hWallTLen.greaterThan(1e-4), hWallTRaw.div(max(hWallTLen, float(1e-4))), vec3(1, 0, 0));
    const hWallB = normalize(cross(hWallN, hWallT));
    const hCoordScaleMeta = (src.userData?.tsl as { herodianCoordScale?: number } | undefined)?.herodianCoordScale;
    const hCoordPos = typeof hCoordScaleMeta === 'number' && hCoordScaleMeta > 0
      ? positionLocal.mul(float(hCoordScaleMeta))
      : positionWorld;
    const hS = dot(hCoordPos.xz, hWallT.xz);
    const hY = hCoordPos.y;
    const hWorldSY = vec2(hS, hY).toVar('tbHWorldSY');
    const hFwSY = clamp(fwidth(hWorldSY), vec2(1e-4), vec2(0.45)).toVar('tbHFwSY');
    // Exact crop gradient scale: [0.24..0.76] / 4 cols = 0.130 over 3.7 m mean width; [0.28..0.72] / 8 rows = 0.055 over 1.14 m mean course height.
    const hGrainScale = vec2(0.130 / 3.7, 0.055 / 1.14);
    const hGrainDx = clamp(dFdx(hWorldSY.mul(hGrainScale)), vec2(-0.12), vec2(0.12)).toVar('tbHGrainDx');
    const hGrainDy = clamp(dFdy(hWorldSY.mul(hGrainScale)), vec2(-0.12), vec2(0.12)).toVar('tbHGrainDy');
    const hActive = herodianAshlar
      ? float(1).sub(smoothstep(0.42, 0.76, abs(hWallN.y))).mul(step(0.5, herodianDetailNode)).toVar('tbHActive')
      : float(0);
    const hUseWall = herodianAshlar ? step(0.5, hActive).toVar('tbHUseWall') : float(0);
    const hTopYMeta = (src.userData?.tsl as { herodianTopY?: number } | undefined)?.herodianTopY;
    const hTopYNode = uniform(typeof hTopYMeta === 'number' ? hTopYMeta : HP.defaultHerodianTopY);
    const hEval = herodianAshlar
      ? (herodianAshlarEval({ s: hS, y: hY, fwSY: hFwSY, lattice, hActive, herodianTopY: hTopYNode }) as Node<'mat4'>).toVar('tbHEval')
      : null;
    const hMetrics = hEval ? hEval.mul(vec4(1, 0, 0, 0)) : null;
    const hColMod = hEval ? hEval.mul(vec4(0, 1, 0, 0)) : null;
    const hRel = hEval ? hEval.mul(vec4(0, 0, 1, 0)) : null;
    const hProc = hEval ? hEval.mul(vec4(0, 0, 0, 1)) : null;
    const hProcFallback = hEval ? hActive.mul(float(1).sub(step(0.5, lattice.x))) : float(0);
    const atStone = <T extends 'vec3' | 'vec4' | 'float'>(node: Node<T>): Node<T> => (stone
      ? context(node, {
        getUV: () => {
          const baseUv = uv().add(stone.move.div(place.xy));
          return hMetrics ? mix(baseUv, hMetrics.xy, hUseWall) : baseUv;
        },
        getTextureGradient: () => {
          const rawDx = dFdx(uv());
          const rawDy = dFdy(uv());
          return hMetrics
            ? [mix(rawDx, hGrainDx, hUseWall), mix(rawDy, hGrainDy, hUseWall)]
            : [rawDx, rawDy];
        },
      }) as unknown as Node<T>
      : node);
    const rawMapColor = convert(atStone(materialColor as unknown as Node<'vec4'>), 'vec4') as Node<'vec4'>;
    const mapColor = hProc
      ? vec4(mix(rawMapColor.rgb, hProc.xyz.mul(vec3(src.color.r, src.color.g, src.color.b)), hProcFallback), rawMapColor.a)
      : rawMapColor;
    const plainGold = goldFloor(mapColor.rgb);
    const goldLuma = max(dot(plainGold, vec3(0.2126, 0.7152, 0.0722)), 1e-3);
    // Carved gold: burnished where it is raised, matt and darker in the hollows. See CARVED_GOLD.
    const goldColor = burnish > 0
      ? plainGold.mul(mix(float(1), min(pow(goldLuma.div(CARVED_GOLD.mean), CARVED_GOLD.power).mul(CARVED_GOLD.gain), float(CARVED_GOLD.most).div(goldLuma)), burnish))
      : plainGold;
    const surfaceColor = isGold ? vec4(goldColor, mapColor.a) : mapColor;
    const rawMapRoughness = atStone(materialRoughness as Node<'float'>);
    const mapRoughness = hProc ? mix(rawMapRoughness, hProc.w, hProcFallback) : rawMapRoughness;
    const burnished = (rough: Node<'float'>): Node<'float'> => (isGold && burnish > 0
      ? rough.mul(mix(float(1), mix(float(CARVED_GOLD.matt), float(CARVED_GOLD.bright), smoothstep(0.18, 0.62, goldLuma)), burnish))
      : rough);
    const surfaceRoughness = burnished(mapRoughness);
    const rawBaseStoneAO = atStone(materialAO as Node<'float'>);
    const baseStoneAO = hProc ? mix(rawBaseStoneAO, float(1), hProcFallback) : rawBaseStoneAO;
    const effectiveAO = hMetrics ? baseStoneAO.mul(mix(float(1), hMetrics.z, hActive)) : baseStoneAO;
    if (stone) {
      mat.metalnessNode = atStone(materialMetalness as Node<'float'>);
      mat.aoNode = effectiveAO;
    }
    const invMetres = 1 / Math.max(0.1, metres);
    const indoor = Boolean(src.defines && 'TB_INDOOR_SURFACE' in src.defines);
    if (!isGold && !indoor) {
      Object.assign(mat, {
        tbCloudShadow: select(sheltered(positionWorld), float(1), cloudShadow),
        tbCrevice: mix(float(1), effectiveAO, CREVICE_SHADE),
      });
    }
    const receivesRain = !isGold && !indoor && src.name !== 'lebanonCedar';
    const microTex = isGold ? beatenGoldTex : stoneMicroTex;
    const microScale = isGold ? 3.2 : 4.2;
    const useFlagstone = Boolean(src.userData?.tbFlagstoneRelief)
      && !isGold && !indoor && Boolean(stones) && Boolean(src.normalMap) && Boolean(src.roughnessMap);
    const evalFlagstone = () => {
      const fDist = length(positionWorld.sub(cameraPosition));
      const fUp = smoothstep(0.86, 0.97, normalWorldGeometry.y);
      const fFade = float(1.0).sub(smoothstep(FLAGSTONE_RELIEF.fadeNear, FLAGSTONE_RELIEF.fadeFar, fDist)).mul(fUp).mul(highDetailNode);
      const fUv = stoneAt ?? uv();
      const [fCols, fRows, fEven, fOdd] = FLAGSTONE_RELIEF.lattice;
      const fSlab = vec2(FLAGSTONE_RELIEF.tileMeters / fCols, FLAGSTONE_RELIEF.tileMeters / fRows);
      const fRow = floor(fUv.y.mul(fRows));
      const fJointOff = select(mod(fRow, float(2.0)).lessThan(0.5), float(fEven), float(fOdd));
      const fU = vec2(fUv.x.sub(fJointOff).mul(fCols), fUv.y.mul(fRows));
      const fCell = floor(fU);
      const fFrac = fract(fU);
      const fEdge = min(fFrac, vec2(1.0).sub(fFrac)).mul(fSlab);
      const fMinEdge = min(fEdge.x, fEdge.y);
      const fJoint = float(1.0).sub(smoothstep(0.016, 0.056, fMinEdge));
      const fWearC = smoothstep(0.08, 0.34, fMinEdge);
      const fHash = fract(sin(dot(fCell, vec2(127.1, 311.7))).mul(43758.5453));
      const fBev = smoothstep(0.015, 0.09, fFrac.mul(fSlab))
        .sub(smoothstep(0.015, 0.09, vec2(1.0).sub(fFrac).mul(fSlab)))
        .mul(float(1.0).sub(fJoint));
      const fCrown = fFrac.sub(0.5).mul(0.32).add(fBev);
      return { fUp, fFade, fJoint, fWearC, fHash, fCrown };
    };

    mat.colorNode = Fn(() => {
      const mp = positionWorld.xz.add(vec2(positionWorld.y.mul(0.61), positionWorld.y.mul(-0.47))).mul(invMetres);
      const pair = sampleNoise2Pair(mp);
      const m1 = pair.x.mul(0.67).add(sampleNoise2(mp.mul(2.03).add(17.3)).mul(0.33)).sub(0.5);
      const m2 = pair.y.sub(0.5);
      const patch = sampleNoise2Pair(positionWorld.xz.mul(0.085).add(vec2(11.4, -7.2))).sub(0.5);
      const stoch = patch.x;
      const lumMod = float(1.0).add(m1.mul(2.0).add(stoch.mul(0.45)).mul(amount));
      const warmMod = vec3(1.0, 1.0, 1.0).add(vec3(0.5, 0.0, -0.8).mul(m2.add(stoch.mul(0.25)).mul(amount)));
      const col = surfaceColor.mul(vec4(warmMod.mul(lumMod), 1));
      let tone: Node<'vec3'> = vec3(1);
      if (stone && stoneAt) {
        // Every block came out of the quarry with a tone of its own.
        const perPixel = max(abs(dFdx(stoneAt)), abs(dFdy(stoneAt))).mul(lattice.xy);
        const toneFade = float(1).sub(smoothstep(0.45, 1.3, max(perPixel.x, perPixel.y)));
        const own = cellHash(stone.cell.add(57.3)).sub(0.5);
        const useOldBlockTone = herodianAshlar ? select(lattice.x.greaterThan(0).and(hActive.lessThan(0.5)), float(1), float(0)) : select(lattice.x.greaterThan(0), float(1), float(0));
        tone = vec3(1).add(vec3(own.x.mul(STONE_TONES.light)).add(vec3(STONE_TONES.warm, 0, -STONE_TONES.blue).mul(own.y))
          .mul(toneFade).mul(useOldBlockTone));
        if (!indoor) {
          // Rain has washed long streaks down the faces of the walls.
          const faceN = normalWorldGeometry;
          const upright = float(1).sub(smoothstep(0.2, 0.5, abs(faceN.y)));
          const alongWall = dot(positionWorld.xz, vec2(faceN.z.negate(), faceN.x));
          const washed = sampleNoise2(vec2(alongWall.mul(1.35), positionWorld.y.mul(0.11).add(3.7)))
            .mul(sampleNoise2(vec2(alongWall.mul(0.31).add(9.1), positionWorld.y.mul(0.07))));
          tone = tone.mul(vec3(1).sub(vec3(0.72, 0.86, 1.0).mul(smoothstep(0.16, 0.62, washed).mul(upright).mul(STREAK_DEPTH * weathering))));
        }
      }
      // Phase 2: distance-faded micro-grain mineral depth (zero moiré at distance).
      const grainP = mp.mul(6.7).add(41.2);
      const grainRate = max(length(dFdx(grainP)), length(dFdy(grainP)));
      const grainFade = float(1.0).sub(smoothstep(0.25, 0.85, grainRate));
      const micro = sampleNoise2(grainP);
      let rgb: Node<'vec3'> = col.rgb.mul(tone);
      if (stone && !indoor) {
        const face = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
        const paleness = min(rgb.x, min(rgb.y, rgb.z)).div(max(max(rgb.x, max(rgb.y, rgb.z)), 1e-4));
        const depth = mix(float(1), STONE_TONES.depth, smoothstep(STONE_TONES.pale[0], STONE_TONES.pale[1], paleness));
        rgb = max(mix(vec3(face), rgb, depth), vec3(0)).mul(min(pow(max(face, 1e-4).div(STONE_TONES.face), STONE_TONES.relief), 1));
      }
      if (hColMod) {
        rgb = mix(rgb, rgb.mul(hColMod.rgb), hActive);
      }
      rgb = rgb.mul(float(1.0).add(micro.sub(0.5).mul(0.065 * roughAmount).mul(grainFade)));
      // Phase 2: subtle height-blended warm limestone ledge dust & deep outer-wall base grounding.
      const up = smoothstep(0.65, 0.96, normalWorldGeometry.y);
      const dustNoise = clamp(pair.x.mul(1.15).sub(0.15), 0.0, 1.0);
      rgb = mix(rgb, vec3(0.68, 0.58, 0.40), up.mul(dustNoise).mul(0.055 * weathering));
      const baseDark = float(1.0).sub(smoothstep(-16.0, -1.5, positionWorld.y)).mul(float(0.7).add(pair.y.mul(0.3)));
      rgb = rgb.mul(float(1.0).sub(baseDark.mul(0.18 * weathering)));
      if (!isGold && !indoor) {
        const bed = patch.y.add(m2.mul(0.65)).mul(amount);
        rgb = rgb.mul(vec3(1).add(vec3(0.82, 0.32, -1.04).mul(bed)));
        const deck = select(max(abs(positionWorld.x), abs(positionWorld.z)).lessThan(24.1), float(1.92), float(0));
        const foot = float(1).sub(smoothstep(0, 0.44, abs(positionWorld.y.sub(deck))));
        const contact = foot.mul(float(1).sub(smoothstep(0.1, 0.48, abs(normalWorldGeometry.y))));
        rgb = rgb.mul(float(1).sub(contact.mul(patch.y.mul(0.08).add(0.22)).mul(weathering)));
      }
      // Phase 6/6.5: wet stone margins + splash runoff + worn steps/thresholds + Mizbeach hearth grounding & Tapuach ash halo.
      const wet = evalWetFactor(positionWorld, up, stoch, weathering);
      const wear = evalWearFactor(positionWorld, up, weathering);
      rgb = rgb.mul(mix(float(1.0), float(0.62), wet)).mul(mix(float(1.0), float(0.94), wear));
      if (useFlagstone) {
        const fl = evalFlagstone();
        rgb = rgb.mul(mix(float(1.0), float(FLAGSTONE_RELIEF.jointAo), fl.fJoint.mul(fl.fFade)));
      }
      const inAltarDeck = smoothstep(float(5.2), float(5.4), positionWorld.y)
        .mul(float(1.0).sub(smoothstep(float(6.2), float(6.4), positionWorld.y)))
        .mul(step(abs(positionWorld.x), float(6.8))).mul(step(abs(positionWorld.z), float(6.8))).mul(up);
      const pyreD = min(length(positionWorld.xz.sub(vec2(3.36, 0.0))).mul(0.85),
        min(length(positionWorld.xz.sub(vec2(-3.84, 3.84))), length(positionWorld.xz.sub(vec2(-3.36, -3.36)))));
      const scorch = float(1.0).sub(smoothstep(float(1.2), float(2.85).add(stoch.mul(0.5)), pyreD)).mul(inAltarDeck);
      rgb = rgb.mul(mix(float(1.0), float(0.42), scorch.mul(0.55)));
      const tapD = length(positionWorld.xz.sub(vec2(-0.96, 0.96)));
      const ash = smoothstep(float(0.9), float(1.65), tapD).mul(float(1.0).sub(smoothstep(float(2.5), float(3.45).add(stoch.mul(0.35)), tapD))).mul(inAltarDeck);
      rgb = mix(rgb, vec3(0.54, 0.52, 0.49), ash.mul(0.46));
      if (land) {
        // Three multiplies the colour of the corners in after this node, so work on the product and take it out again.
        const corner = max(attribute('color', 'vec3') as Node<'vec3'>, vec3(1e-3));
        const painted = rgb.mul(corner);
        rgb = mix(painted, landLook(painted), smoothstep(0.35, 0.8, normalWorldGeometry.y)).div(corner);
      }
      if (receivesRain) {
        const color = rgb.toVar();
        If(wetness.greaterThan(0.001), () => { color.mulAssign(mix(float(1), float(0.64), wetAmount())); });
        return vec4(color, col.a);
      }
      return vec4(rgb, col.a);
    })();

    mat.roughnessNode = Fn(() => {
      const mp = positionWorld.xz.add(vec2(positionWorld.y.mul(0.61), positionWorld.y.mul(-0.47))).mul(invMetres);
      const rp = mp.mul(6.7).add(41.2);
      const rFade = float(1.0).sub(smoothstep(0.25, 0.85, max(length(dFdx(rp)), length(dFdy(rp)))));
      const rMicro = sampleNoise2(rp);
      const stoch = sampleNoise2(positionWorld.xz.mul(0.085).add(vec2(11.4, -7.2))).sub(0.5);
      const up = smoothstep(0.65, 0.96, normalWorldGeometry.y);
      const wet = evalWetFactor(positionWorld, up, stoch, weathering);
      const wear = evalWearFactor(positionWorld, up, weathering);
      const baseR = max(float(0.04), mapRoughness.add(rMicro.sub(0.5).mul(0.09 * roughAmount).mul(rFade)).sub(wear.mul(0.14)));
      // As in GLSL, the fine grain and the wear come first, and the burnish of carved gold works on what they leave.
      let dryR = burnished(clamp(baseR, 0.04, 1.0));
      if (polish > 0) {
        // Dry polish: worn stone mirrors the sky where the eye grazes it, and stays matt seen from above.
        const graze = float(1).sub(abs(dot(normalWorldGeometry, normalize(positionWorld.sub(cameraPosition)))));
        dryR = mix(dryR, min(dryR, max(dryR.mul(DRY_POLISH.share), DRY_POLISH.floor)), graze.mul(graze).mul(polish));
      }
      if (useFlagstone) {
        const fl = evalFlagstone();
        dryR = mix(dryR, max(dryR, float(FLAGSTONE_RELIEF.dryFloor)), fl.fUp);
      }
      const rBreakupRaw = mix(dryR, min(dryR, float(0.14)), wet);
      let rBreakup = rBreakupRaw;
      if (useFlagstone) {
        const fl = evalFlagstone();
        const dryGate = step(float(0.24), rBreakupRaw).mul(float(1.0).sub(step(float(0.97), rBreakupRaw)));
        const centerR = mix(float(FLAGSTONE_RELIEF.centerRough[0]), float(FLAGSTONE_RELIEF.centerRough[1]), fl.fHash);
        const targetR = max(mix(mix(rBreakupRaw, centerR, fl.fWearC.mul(0.72)), float(FLAGSTONE_RELIEF.mortarRough), fl.fJoint), float(FLAGSTONE_RELIEF.dryFloor));
        rBreakup = mix(rBreakupRaw, targetR, fl.fFade.mul(dryGate));
      }
      if (hMetrics && hColMod && hRel) {
        const hRoughBase = clamp(clamp(rBreakupRaw, HP.roughMin, HP.roughMax).add(hColMod.w.mul(0.035)).add(hRel.z.mul(0.5)).add(hRel.w), HP.roughMin, 0.94);
        rBreakup = mix(rBreakupRaw, mix(hRoughBase, float(HP.jointRough), hMetrics.w), hActive);
      }
      // Phase 1: geometric specular anti-aliasing (Toksvig / Kaplanyan normal-variance clamp).
      const geoN = normalViewGeometry;
      const ndx = dFdx(geoN);
      const ndy = dFdy(geoN);
      const nVar = clamp(dot(ndx, ndx).add(dot(ndy, ndy)), 0.0, 0.25);
      const rough = clamp(sqrt(rBreakup.mul(rBreakup).add(nVar.mul(0.45))), 0.04, 1.0).toVar();
      if (receivesRain) If(wetness.greaterThan(0.001), () => { rough.assign(mix(rough, float(0.09), puddle())); });
      return rough;
    })();

    if (src.normalMap) {
      const baseN = atStone(materialNormal as Node<'vec3'>);
      mat.normalNode = Fn(() => {
        const camDist = length(positionWorld.sub(cameraPosition));
        const microFade = float(1.0).sub(smoothstep(float(5.0), float(48.0), camDist))
          .mul(float(0.45 + 0.55 * roughAmount)).mul(detailReadyNode);
        const geoN = normalize(normalViewGeometry);
        const dpx = dFdx(positionView);
        const dpy = dFdy(positionView);
        const dux = dFdx(uv());
        const duy = dFdy(uv());
        const r1 = cross(dpy, geoN);
        const r2 = cross(geoN, dpx);
        const det = dot(dpx, r1);
        const safeDet = max(abs(det), float(1e-6));
        const sgn = sign(det);
        const detOk = smoothstep(float(1e-6), float(1e-4), abs(det));
        const tView = normalize(r1.mul(dux.x).add(r2.mul(duy.x)).mul(sgn).div(safeDet).add(vec3(1e-6, 0.0, 0.0)));
        const bView = normalize(r1.mul(dux.y).add(r2.mul(duy.y)).mul(sgn).div(safeDet).add(vec3(0.0, 1e-6, 0.0)));
        const mnStrength = isGold ? 0.24 : 0.78;
        const mnSample = microTex.sample(uv().mul(microScale)).xyz.mul(2.0).sub(1.0);
        const mn = normalize(vec3(mnSample.x.mul(mnStrength).mul(microFade).mul(detOk), mnSample.y.mul(mnStrength).mul(microFade).mul(detOk), mnSample.z));
        // Reoriented Normal Mapping (RNM) in view-space tangent basis.
        const t1 = vec3(float(0), float(0), float(1)).add(vec3(float(0), float(0), float(1)));
        const u2 = vec3(mn.x.negate(), mn.y.negate(), mn.z);
        const rnm = normalize(t1.mul(dot(t1, u2)).sub(u2.mul(t1.z)));
        const rawBaseN = hProc ? normalize(mix(baseN, geoN, hProcFallback)) : baseN;
        let n: Node<'vec3'> = normalize(rawBaseN.add(tView.mul(rnm.x).add(bView.mul(rnm.y))));
        if (hRel) {
          const hViewT = normalize(cameraViewMatrix.mul(vec4(hWallT, 0)).xyz);
          const hViewB = normalize(cameraViewMatrix.mul(vec4(hWallB, 0)).xyz);
          n = normalize(n.sub(hViewT.mul(hRel.x.mul(hActive))).sub(hViewB.mul(hRel.y.mul(hActive))));
        }
        if (useFlagstone) {
          const fl = evalFlagstone();
          n = normalize(n.add(tView.mul(fl.fCrown.x).add(bView.mul(fl.fCrown.y)).mul(fl.fFade.mul(detOk).mul(FLAGSTONE_RELIEF.bevel))));
        }
        return receivesRain ? rippleNormal(n) : n;
      })();
    }

    if (receivesRain && !src.normalMap) mat.normalNode = Fn(() => rippleNormal(atStone(materialNormal as Node<'vec3'>)))();
    if (indoor) {
      mat.emissiveNode = materialEmissive;
    } else {
      // Match WebGL2 firelights (diffuse + Blinn-Phong specular). The light from sunlit stone is in `HouseSunNode`.
      mat.emissiveNode = Fn(() => {
        const wn = normalize(normalWorldGeometry);
        const camVec = cameraPosition.sub(positionWorld);
        const viewDir = camVec.div(max(length(camVec), float(1e-4)));
        const alb = surfaceColor.rgb;
        const fire = evalFireLightsTsl(positionWorld, wn, viewDir, alb, surfaceRoughness);
        return materialEmissive.add(fire);
      })();
      // Unified directional horizon fog parity with WebGL2 `tb-macro`.
      mat.setupFog = (builder, color) => {
        if (!('fogNode' in builder && builder.fogNode)) return color;
        const rgba = color as Node<'vec4'>;
        const ray = positionWorld.sub(cameraPosition);
        const dist = length(ray);
        const dir = ray.div(max(dist, 1e-6));
        const air = horizonColorNode(dir, mainSkyNodes);
        const alt = exp(max(positionWorld.y.add(30.0), 0.0).mul(-0.0045));
        const airDepth = airDepthNode(dist, mix(float(0.65), float(1.0), alt)).mul(smoothstep(60.0, 220.0, dist));
        return vec4(aerialNode(rgba.rgb, dir, air, airDepth), rgba.a);
      };
    }

    return mat;
  };

  // -------------------------------------------------------------------------
  // 4. Jerusalem Terrain Ground (`tb-ground` — strata, terraces, aerial blend)
  // -------------------------------------------------------------------------
  // Replace ordinary exponential fog after lighting, keeping the scene's live density.
  const density = uniform(0).onRenderUpdate(({ scene }) =>
    scene?.fog instanceof THREE.FogExp2 ? scene.fog.density : 0);
  const useAerialHaze = (mat: MeshStandardNodeMaterial, aerialBlend?: Node<'float'>) => {
    mat.setupFog = (builder, color) => {
      if (!('fogNode' in builder && builder.fogNode)) return color;
      const rgba = color as Node<'vec4'>;
      const { uMist, uTime } = mainSkyNodes;
      const ray = positionWorld.sub(cameraPosition);
      const dist = length(ray);
      const dir = ray.div(max(dist, 1e-6));
      const airMie = mainSkyNodes.uGlow.mul(pow(max(dot(dir, mainSkyNodes.uGlowDir), 0), 6).mul(0.18));
      const air = horizonColorNode(dir, mainSkyNodes).add(airMie);
      const layer = (h: Node<'float'>) => exp(max(h.add(78), -20).div(-24));
      const end = layer(positionWorld.y);
      const fall = ray.y.div(24);
      // Clear below the lower limit of the layer, as in `useAerialHaze`.
      const level = select(positionWorld.y.lessThan(-98), float(0), end);
      const depth = dist.mul(select(abs(fall).lessThan(0.01), level, layer(cameraPosition.y).sub(end).div(fall)));
      const mistLuma = dot(uMist.rgb, vec3(0.2126, 0.7152, 0.0722));
      const night = float(1).sub(smoothstep(0.05, 0.25, mistLuma));
      const bankNoise = fbm2Fast(positionWorld.xz.mul(0.0046).add(vec2(0.0035, 0.0012).mul(uTime)), true);
      const bank = mix(float(0.45), float(0.72), night).add(bankNoise.mul(mix(float(1.1), float(0.28), night)));
      const mist = float(1).sub(exp(uMist.w.negate().mul(max(depth, 0)).mul(bank)));
      const glow = pow(max(horizonCosine(dir, mainSkyNodes), 0), 3);
      const gold = mix(uMist.rgb.mul(glow.mul(0.55).add(0.62)), air, smoothstep(900, 3600, dist));
      let land = rgba.rgb;
      if (aerialBlend) {
        const valleyDepth = float(1).sub(smoothstep(-95, 65, positionWorld.y));
        const blueDepth = float(1).sub(aerialBlend).mul(smoothstep(240, 1050, dist))
          .mul(float(1).sub(smoothstep(1250, 3350, dist))).mul(valleyDepth.mul(0.22).add(0.10));
        const dustAir = mix(mix(mainSkyNodes.uHorizonAnti, mainSkyNodes.uMiddle, 0.62),
          mainSkyNodes.uHorizonSun.mul(vec3(...AERIAL_LIGHT.gold)), sunwardNode(dir));
        land = mix(land, dustAir, blueDepth);
      }
      const valley = mix(land, gold, select(uMist.w.greaterThan(0.0005), min(mist, mix(float(0.8), float(0.48), night)), float(0)));
      const altFade = exp(max(positionWorld.y.add(30), 0).mul(-0.0045));
      return vec4(aerialNode(valley, dir, air, airDepthNode(dist, mix(float(0.68), float(1), altFade))), rgba.a);
    };
  };

  const createGroundMaterial = (src: THREE.MeshStandardMaterial): MeshStandardNodeMaterial => {
    const mat = new MeshStandardNodeMaterial();
    copyStandardProps(src, mat);
    mat.defines = { ...(mat.defines ?? {}), TB_NO_POINT_LIGHTS: '' };

    Object.assign(mat, { tbCloudShadow: cloudShadow });
    const aerial = options.groundAerialUniforms;
    // Both slots start with the same white placeholder. Keep their GPU bindings independent.
    const nearMap = aerial && uniformTexture(aerial.uAerialNear.value);
    const wideMap = aerial && uniformTexture(aerial.uAerialWide.value);
    if (aerial && nearMap && wideMap) {
      const sync = () => {
        if (nearMap.value === aerial.uAerialNear.value && wideMap.value === aerial.uAerialWide.value) return;
        nearMap.value = aerial.uAerialNear.value;
        wideMap.value = aerial.uAerialWide.value;
        mat.needsUpdate = true;
      };
      textureUpdates.add(sync);
      mat.addEventListener('dispose', () => textureUpdates.delete(sync));
    }
    // Each ground material owns its erosion binding, as it does the aerial maps. When the decoded mask
    // replaces the neutral stand-in, rebuild this material so WGSLNodeBuilder re-derives its sampler.
    const terrainErosionTex = uniformTexture(SHARED_DETAIL_MAPS.terrainErosion.value);
    const syncErosion = () => {
      if (terrainErosionTex.value !== SHARED_DETAIL_MAPS.terrainErosion.value) {
        terrainErosionTex.value = SHARED_DETAIL_MAPS.terrainErosion.value;
        mat.needsUpdate = true;
      }
    };
    textureUpdates.add(syncErosion);
    mat.addEventListener('dispose', () => textureUpdates.delete(syncErosion));
    const uAerialBlend = bindUniform(aerial?.uAerialBlend, 0);
    const uAerialNearRect = bindUniform(aerial?.uAerialNearRect, new THREE.Vector4(-1259.52, -1200, 1 / 2400, 1 / 2400));
    const uAerialWideRect = bindUniform(aerial?.uAerialWideRect, new THREE.Vector4(-4459.52, -4400, 1 / 8800, 1 / 8800));
    const uTerrainErosionRect = bindUniform(aerial?.uTerrainErosionRect, new THREE.Vector4(-2459.52, -2400, 1 / 4800, 1 / 4800));

    const p = positionWorld.xz;
    const n = normalWorldGeometry;
    const slope = float(1.0).sub(n.y);
    const broad = fbm2Fast(p.mul(0.0105));
    const mid = fbm2Fast(p.mul(0.065).add(40.0));
    const pixel = max(length(dFdx(p)), length(dFdy(p)));
    const near = float(1).sub(smoothstep(0.16, 1.35, pixel));
    const fine = mix(float(0.5), fbm2Fast(p.mul(0.62).add(7.0)), near);
    // Baked erosion (scripts/build-terrain-erosion-map.mjs): R wadi drainage, G karst bedrock,
    // B thermal talus, A gully relief (0.5 = flat). Same math as the WebGL2 `tb-ground` shader.
    const eroUv = p.sub(uTerrainErosionRect.xy).mul(uTerrainErosionRect.zw);
    const eroEdge = smoothstep(float(0.0), float(0.04), min(min(eroUv.x, float(1.0).sub(eroUv.x)), min(eroUv.y, float(1.0).sub(eroUv.y))));
    const eroMask = eroEdge.mul(detailReadyNode).mul(float(1.0).sub(uAerialBlend.mul(0.85)));
    const ero = terrainErosionTex.sample(clamp(eroUv, vec2(0.0), vec2(1.0)));
    // Close-up tri-planar limestone/earth micro-detail (0 extra draws, 0 extra VRAM, fades cleanly past 180 m).
    const camDist = length(positionWorld.sub(cameraPosition));
    const closeEnv = float(1.0).sub(smoothstep(float(45.0), float(180.0), camDist))
      .mul(float(1.0).sub(smoothstep(float(0.18), float(0.90), pixel)))
      .mul(groundDetailNode);
    const steep = smoothstep(float(0.12), float(0.42), slope);
    const absN = abs(n);
    const w2 = absN.mul(absN);
    const w4 = w2.mul(w2);
    const wSum = max(w4.x.add(w4.y).add(w4.z), float(1e-4));
    const triW = w4.div(wSum);
    const micro1 = sampleNoise2(positionWorld.yz.mul(1.75)).mul(triW.x)
      .add(sampleNoise2(positionWorld.xz.mul(1.75)).mul(triW.y))
      .add(sampleNoise2(positionWorld.xy.mul(1.75)).mul(triW.z));
    const micro2 = sampleNoise2(positionWorld.yz.mul(4.8).add(19.3)).mul(triW.x)
      .add(sampleNoise2(positionWorld.xz.mul(4.8).add(19.3)).mul(triW.y))
      .add(sampleNoise2(positionWorld.xy.mul(4.8).add(19.3)).mul(triW.z));
    const micro = mix(float(0.5), micro1.mul(0.62).add(micro2.mul(0.38)), closeEnv);
    const strataNoise = sampleNoise2(vec2(positionWorld.x.add(positionWorld.z).mul(0.45), positionWorld.y.mul(2.1).add(broad.mul(0.6))));
    const strataBand = mix(
      float(0.5),
      sin(positionWorld.y.mul(2.1).add(broad.mul(0.6)).add(strataNoise.mul(0.35)).mul(6.2831853)).mul(0.5).add(0.5),
      step(float(0.001), closeEnv),
    );

    // Dry-stone contour terraces
    const level = positionWorld.y.div(3.4).add(broad.sub(0.5).mul(1.1));
    const aa = max(fwidth(level), float(0.01));
    const stepVal = fract(level);
    const wallBand = smoothstep(float(0.0), float(0.03).add(aa), stepVal)
      .mul(float(1.0).sub(smoothstep(float(0.24), float(0.27).add(aa), stepVal)));
    const terraced = smoothstep(float(0.012), float(0.035), slope)
      .mul(float(1.0).sub(smoothstep(float(0.30), float(0.42), slope)))
      .mul(smoothstep(float(0.34), float(0.50), fbm2Fast(p.mul(0.0042).add(12.0))))
      .mul(float(1.0).sub(smoothstep(float(0.35), float(0.90), aa)));
    const wall = wallBand.mul(terraced);
    const g = fbm2Fast(p.mul(0.5));
    const gx = fbm2Fast(p.add(vec2(0.35, 0)).mul(0.5)).sub(g);
    const gz = fbm2Fast(p.add(vec2(0, 0.35)).mul(0.5)).sub(g);
    const coarseNw = normalize(n.sub(vec3(gx, 0, gz).mul(1.15).mul(near)));
    // Gully relief from the mask's alpha as a height field, central differences over two texels.
    const eroEps = vec2(1.0 / 1024.0, 0.0);
    const eroDx = terrainErosionTex.sample(clamp(eroUv.add(eroEps.xy), vec2(0.0), vec2(1.0))).a
      .sub(terrainErosionTex.sample(clamp(eroUv.sub(eroEps.xy), vec2(0.0), vec2(1.0))).a);
    const eroDz = terrainErosionTex.sample(clamp(eroUv.add(eroEps.yx), vec2(0.0), vec2(1.0))).a
      .sub(terrainErosionTex.sample(clamp(eroUv.sub(eroEps.yx), vec2(0.0), vec2(1.0))).a);
    const eroRelief = eroMask.mul(float(1.0).sub(smoothstep(float(2.5), float(14.0), pixel))).mul(2.4);
    const gullyNw = normalize(coarseNw.sub(vec3(eroDx, 0, eroDz).mul(eroRelief)));
    const em = vec2(0.14, 0.0);
    const uYz = positionWorld.yz.mul(2.6);
    const uXz = positionWorld.xz.mul(2.6);
    const uXy = positionWorld.xy.mul(2.6);
    const nYz = sampleNoise2(uYz);
    const nXz = sampleNoise2(uXz);
    const nXy = sampleNoise2(uXy);
    const mdx = sampleNoise2(uXz.add(em.xy)).sub(nXz).mul(triW.y)
      .add(sampleNoise2(uXy.add(em.xy)).sub(nXy).mul(triW.z));
    const mdy = sampleNoise2(uYz.add(em.xy)).sub(nYz).mul(triW.x)
      .add(sampleNoise2(uXy.add(em.yx)).sub(nXy).mul(triW.z));
    const mdz = sampleNoise2(uYz.add(em.yx)).sub(nYz).mul(triW.x)
      .add(sampleNoise2(uXz.add(em.yx)).sub(nXz).mul(triW.y));
    const microGrad = vec3(mdx, mdy.add(strataBand.sub(0.5).mul(0.22).mul(steep)), mdz);
    const rough = normalize(gullyNw.sub(microGrad.mul(0.85).mul(closeEnv)));
    const downhill = normalize(vec3(n.x, 0.16, n.z).add(1e-5));
    const relief = normalize(mix(rough, downhill, wall.mul(0.48)));
    const reliefKeep = max(float(1.0).sub(uAerialBlend.mul(0.82)), closeEnv.mul(0.52).mul(float(0.45).add(steep.mul(0.55))));
    mat.normalNode = normalize(cameraViewMatrix.mul(vec4(mix(n, relief, reliefKeep), 0)).xyz);
    useAerialHaze(mat, uAerialBlend);

    mat.colorNode = Fn(() => {
      const soil = mix(vec3(0.385, 0.299, 0.183), vec3(0.526, 0.434, 0.292), mid);
      let grass: Node<'vec3'> = mix(vec3(0.445, 0.396, 0.210), vec3(0.184, 0.215, 0.104), smoothstep(float(0.35), float(0.70), broad));
      grass = mix(grass, vec3(0.300, 0.312, 0.222), smoothstep(float(0.42), float(0.72), fbm2Fast(p.mul(0.019).add(63.0))).mul(0.6));
      const bedding = positionWorld.y.mul(0.58).add(broad.mul(0.9)).add(mid.mul(0.22));
      const seam = float(1).sub(smoothstep(0, 0.15, abs(fract(bedding).sub(0.5))))
        .mul(float(1).sub(smoothstep(0.08, 0.5, fwidth(bedding))));
      const rock = mix(vec3(0.46, 0.39, 0.29), vec3(0.70, 0.63, 0.50), fine)
        .mul(float(1).sub(seam.mul(0.17)));

      let col: Node<'vec3'> = mix(soil, grass, smoothstep(float(0.36), float(0.62), mid.mul(0.6).add(fine.mul(0.4))));
      const bareSlope = smoothstep(float(0.035), float(0.16), slope.add(mid.sub(0.5).mul(0.16)));
      const bareOutcrop = smoothstep(float(0.60), float(0.72), fbm2Fast(p.mul(0.030).add(90.0))).mul(0.8);
      const bare = max(max(bareSlope, bareOutcrop), ero.g.mul(eroMask).mul(0.85));
      col = mix(col, rock, bare.mul(smoothstep(float(0.25), float(0.60), fine.add(0.15))));
      // Dry wadi beds of washed limestone gravel, sage-olive banks, pale scree, and shade down in the gullies.
      const wadiBank = smoothstep(float(0.16), float(0.42), ero.r)
        .mul(float(1.0).sub(smoothstep(float(0.45), float(0.78), ero.r))).mul(eroMask).mul(0.24);
      col = mix(col, vec3(0.24, 0.27, 0.16), wadiBank);
      col = mix(col, vec3(0.56, 0.49, 0.37), smoothstep(float(0.32), float(0.85), ero.r).mul(eroMask).mul(0.55));
      col = mix(col, vec3(0.60, 0.52, 0.40), ero.b.mul(eroMask).mul(0.52));
      col = col.mul(mix(float(1.0), clamp(float(1.0).add(ero.a.sub(128.0 / 255.0).mul(0.28)), float(0.86), float(1.10)), eroMask));

      const plots = col.toVar();
      If(uAerialBlend.lessThan(1), () => {
        const farm = float(1).sub(uAerialBlend).mul(smoothstep(300, 420, length(p)))
          .mul(float(1).sub(smoothstep(0.05, 0.2, slope))).mul(float(1).sub(bare.mul(0.85)))
          .mul(float(1).sub(ero.r.mul(eroMask))).mul(float(1).sub(smoothstep(5, 18, pixel)));
        const land = rotateNoise(p);
        const lane = land.x.mul(0.009).add(broad.mul(0.6)).add(sin(land.y.mul(0.019)).mul(0.2));
        const rows = vec2(lane, land.y.mul(0.014).add(level.mul(0.24)));
        const parcel = sampleNoise2Pair(floor(rows).add(32));
        const crop = mix(vec3(0.21, 0.235, 0.09), vec3(0.66, 0.48, 0.225), parcel.x);
        const olives = smoothstep(0.46, 0.82, parcel.y).mul(smoothstep(0.32, 0.67, mid));
        const grove = mix(crop, vec3(0.065, 0.108, 0.048), olives);
        const track = float(1).sub(smoothstep(0.006, pixel.mul(0.006).add(0.019), abs(fract(lane).sub(0.5))))
          .mul(float(1).sub(smoothstep(1, 5, pixel))).mul(smoothstep(0.25, 0.50, broad));
        plots.assign(mix(plots, grove, farm.mul(terraced.mul(0.23).add(0.40))));
        plots.assign(mix(plots, vec3(0.70, 0.49, 0.25), farm.mul(track).mul(0.70)));
      });
      col = plots;
      const stones = float(0.62).add(sampleNoise2(vec2(dot(p, vec2(0.8, 0.6)).mul(1.7), positionWorld.y.mul(3.6))).mul(0.55));
      col = mix(col, vec3(0.64, 0.54, 0.39).mul(stones), wall.mul(0.65));
      col = col.mul(float(1.0).sub(terraced.mul(smoothstep(float(0.82), float(1.0), stepVal)).mul(0.26)));
      // Dry earth and scrub throw back a fifth to a third of the light, much less than dressed stone does.
      col = landLook(col);
      col = col.mul(float(0.56).add(fine.mul(0.42)));

      if (nearMap && wideMap) {
        const uvNear = clamp(p.sub(uAerialNearRect.xy).mul(uAerialNearRect.zw), vec2(0.0), vec2(1.0));
        const uvWide = clamp(p.sub(uAerialWideRect.xy).mul(uAerialWideRect.zw), vec2(0.0), vec2(1.0));
        const nearEdge = min(min(uvNear.x, float(1.0).sub(uvNear.x)), min(uvNear.y, float(1.0).sub(uvNear.y)));
        const nearMask = smoothstep(float(0.0), float(0.05), nearEdge);
        const wideMask = float(1.0).sub(smoothstep(float(3950.0), float(4350.0), length(p.sub(vec2(-59.52, 0.0)))));
        const rawAerialCol = mix(
          wideMap.sample(uvWide).rgb,
          nearMap.sample(uvNear).rgb,
          nearMask,
        );
        const farDist = length(p.sub(vec2(-59.52, 0.0)));
        const farMask = smoothstep(float(1400.0), float(2900.0), farDist);
        const aerialLuma = dot(rawAerialCol, vec3(0.2126, 0.7152, 0.0722));
        const aerialCrush = float(1.0).sub(smoothstep(float(0.05), float(0.22), aerialLuma)).mul(farMask);
        const aerialCol = mix(rawAerialCol, max(rawAerialCol.mul(1.38), vec3(0.20, 0.19, 0.17)), aerialCrush.mul(0.42));
        col = mix(col, aerialCol, uAerialBlend.mul(wideMask).mul(float(1).sub(bare.mul(0.12))));
      }
      const bedrock = mix(vec3(0.46, 0.39, 0.29), vec3(0.70, 0.63, 0.50), micro)
        .mul(float(0.86).add(strataBand.mul(0.14)));
      col = mix(col, bedrock, steep.mul(closeEnv).mul(uAerialBlend).mul(0.22));
      const grit = float(1.0).add(micro.sub(0.5).mul(mix(float(0.22), float(0.30), steep)).mul(closeEnv));
      const ledge = float(1.0).sub(float(1.0).sub(strataBand).mul(0.16).mul(steep).mul(closeEnv));
      col = col.mul(grit.mul(ledge));
      // Phase 6: triplanar photographic Judean rock & terra rossa detail within 220 m.
      const rockDetail = judeanRockTex.sample(positionWorld.yz.mul(0.18)).rgb.mul(triW.x)
        .add(judeanRockTex.sample(positionWorld.xz.mul(0.18)).rgb.mul(triW.y))
        .add(judeanRockTex.sample(positionWorld.xy.mul(0.18)).rgb.mul(triW.z));
      col = mix(col, mix(col, rockDetail, float(0.55)), closeEnv.mul(detailReadyNode).mul(float(1.0).sub(uAerialBlend.mul(0.55))));

      return col;
    })();

    return mat;
  };

  // -------------------------------------------------------------------------
  // 5. Hillside Foliage & Rocks (`tb-foliage` / `tb-foliage-opaque`)
  // -------------------------------------------------------------------------
  const createFoliageMaterial = (
    src: THREE.MeshStandardMaterial,
    near: boolean,
    mesh: THREE.Mesh,
  ): MeshStandardNodeMaterial => {
    const mat = new MeshStandardNodeMaterial();
    copyStandardProps(src, mat);
    const clear = options.terrainClearUniforms;
    useAerialHaze(mat);
    if (mesh instanceof THREE.InstancedMesh) {
      const herod = bindUniform(clear?.herodClear, 0);
      const modern = bindUniform(clear?.modernUrban, 0);
      const broadWall = bindUniform(clear?.broadWallClear, 0);
      // Today can load after this material has already been converted.
      const today = uniform(0).onRenderUpdate(() => (mat.userData.tsl?.uPdClear ??
        src.userData.tsl?.uPdClear ?? clear?.uPdClear ?? clear?.pdClear)?.value ?? 0);
      mat.positionNode = Fn(() => {
        // r187 applies instancing before positionNode. Test the instance origin,
        // then collapse the whole instance to a point, including in shadow draws.
        const p = modelWorldMatrix.mul(instanceMatrix().mul(vec4(0, 0, 0, 1))).xz;
        const inside = (x0: number, z0: number, x1: number, z1: number) =>
          p.x.greaterThan(x0).and(p.x.lessThan(x1)).and(p.y.greaterThan(z0)).and(p.y.lessThan(z1));
        const enclosure = inside(-190, -286, 152, 286)
          .or(inside(-225, 195, -150, 275)).or(inside(-430, 92, -155, 118));
        const mishneh = inside(-510, 210, -240, 405)
          .or(inside(-540, 220, -475, 435)).or(inside(-490, 400, -58, 490))
          .or(inside(-96, 296, -74, 460));
        const harHaZeisim = inside(195, -420, 780, 380).and(distance(p, vec2(450.5, -98.9)).greaterThan(48.0));
        const urban = distance(p, vec2(-59.52, 0)).lessThan(2200).and(harHaZeisim.not());
        const cleared = herod.greaterThan(0.5).and(enclosure)
          .or(broadWall.greaterThan(0.5).and(mishneh))
          .or(modern.greaterThan(0.5).and(urban));
        // Both the near trees and the opaque rocks, scarps, scree, ledges and far trees fold away inside today's courts.
        const courts = inside(...photoWorldMeters(560, 165), ...photoWorldMeters(1708, 1960))
          .or(inside(...photoWorldMeters(290, 1436), ...photoWorldMeters(620, 1760)))
          .or(inside(...photoWorldMeters(428, 1680), ...photoWorldMeters(1645, 2052)));
        return select(cleared.or(today.greaterThan(0.5).and(courts)), vec3(0), positionLocal);
      })();
    }

    const leaf = mesh.geometry.hasAttribute('aLeaf') ? attribute('aLeaf', 'float') : float(0);
    const far = smoothstep(120, 900, distance(positionWorld, cameraPosition));
    const noise = near
      ? sampleNoise3(positionWorld.mul(5.5)).mul(0.6).add(sampleNoise3(positionWorld.mul(13)).mul(0.4))
      : sampleNoise3(positionWorld.mul(0.45));
    if (near && mesh.geometry.hasAttribute('aLeaf')) {
      mat.side = THREE.DoubleSide;
      const eye = normalize(cameraPosition.sub(positionWorld));
      const rim = abs(dot(normalWorldGeometry, eye));
      mat.maskNode = leaf.lessThanEqual(0.5).or(noise.mul(0.85).lessThanEqual(rim.add(0.30)));
      const jitter = sampleNoise3Pair(positionWorld.mul(7)).sub(0.5);
      mat.normalNode = normalize(normalViewGeometry.add(vec3(jitter, sampleNoise3(positionWorld.mul(7).add(41)).sub(0.5)).mul(leaf).mul(1.5)));
      const viewW = normalize(positionWorld.sub(cameraPosition).add(vec3(0, 0, 1e-6)));
      mat.emissiveNode = diffuseColor.rgb.mul(pow(max(dot(viewW, mainSkyNodes.uSunDir), float(0.0)), float(3.0)).mul(leaf).mul(0.22));
    }
    mat.colorNode = Fn(() => {
      if (!near) {
        const tone = mix(noise.mul(0.32).add(0.84), noise.mul(0.48).add(0.76), leaf);
        const base = materialColor.rgb.mul(tone);
        const lit = mix(base, base.mul(1.16).add(vec3(0.016, 0.014, 0.009)), leaf.mul(0.65));
        // Weathered, fractured limestone close up: fine grain and faint horizontal sedimentary bedding on
        // solid rock only (leaf < 0.5), faded out by 260 m. Foliage is untouched. Same math as scene.ts.
        const rockGrain = sampleNoise3(positionWorld.mul(3.8));
        const rockBedding = sin(positionWorld.y.mul(5.2).add(rockGrain.mul(2.5)));
        const rockNear = float(1.0).sub(step(0.5, leaf))
          .mul(float(1.0).sub(smoothstep(40.0, 260.0, distance(positionWorld, cameraPosition))));
        return lit.mul(mix(float(1.0), rockGrain.mul(0.36).add(0.82).mul(rockBedding.mul(0.08).add(0.92)), rockNear));
      }
      const tone = mix(noise, float(0.56), far.mul(0.7));
      const diffuse = mix(tone.mul(0.4).add(0.8), tone.mul(1.15).add(0.38), leaf);
      const silver = smoothstep(0.5, 0.72, sampleNoise3(positionWorld.mul(3.1).add(7)))
        .mul(float(1).sub(far.mul(0.5))).mul(leaf);
      // setupDiffuseColor multiplies in both the painted canopy and the instance tint.
      const base = materialColor.rgb.mul(diffuse);
      const luma = dot(base, vec3(0.3, 0.55, 0.15));
      const underside = mix(base, vec3(1.42, 1.46, 1.26).mul(luma), silver.mul(0.55));
      return mix(underside, underside.mul(1.18).add(vec3(0.018, 0.016, 0.010)), far.mul(leaf));
    })();
    if (!near && src.userData?.tbSolidCrossSection === 'limestone_strata') {
      applySolidCrossSection(
        mat,
        'limestone_strata',
        src,
        mesh.geometry.hasAttribute('color'),
        mesh instanceof THREE.InstancedMesh && mesh.instanceColor !== null,
      );
    }
    return mat;
  };

  // -------------------------------------------------------------------------
  // 5b. 8x8 Hemi-Octahedral Impostors (`tb-hemi-impostor`) — 3-cell barycentric TSL parity
  // -------------------------------------------------------------------------
  const createHemiImpostorNodeMaterial = (
    src: THREE.MeshStandardMaterial,
    mesh: THREE.Mesh,
  ): MeshStandardNodeMaterial => {
    const mat = new MeshStandardNodeMaterial();
    copyStandardProps(src, mat);
    mat.side = THREE.FrontSide;
    useAerialHaze(mat);
    const meta = src.userData.tsl as {
      uImpAlbedo: { value: THREE.Texture };
      uImpNormal: { value: THREE.Texture };
      uImpBounds: { value: THREE.Vector4 };
      uHerodClear?: { value: number };
      uModernUrban?: { value: number };
      uBroadWallClear?: { value: number };
    };
    const uImpBounds = uniform(meta.uImpBounds.value);
    const clear = options.terrainClearUniforms;
    const herod = bindUniform(meta.uHerodClear ?? clear?.herodClear, 0);
    const modern = bindUniform(meta.uModernUrban ?? clear?.modernUrban, 0);
    const broadWall = bindUniform(meta.uBroadWallClear ?? clear?.broadWallClear, 0);
    const isInst = mesh instanceof THREE.InstancedMesh;

    const impSetup = Fn(() => {
      const origin = isInst
        ? modelWorldMatrix.mul(instanceMatrix().mul(vec4(0, 0, 0, 1))).xyz
        : modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz;
      const col0 = isInst
        ? modelWorldMatrix.mul(instanceMatrix().mul(vec4(1, 0, 0, 0))).xyz
        : modelWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz;
      const col1 = isInst
        ? modelWorldMatrix.mul(instanceMatrix().mul(vec4(0, 1, 0, 0))).xyz
        : modelWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz;
      const col2 = isInst
        ? modelWorldMatrix.mul(instanceMatrix().mul(vec4(0, 0, 1, 0))).xyz
        : modelWorldMatrix.mul(vec4(0, 0, 1, 0)).xyz;
      const sx = max(length(col0), float(1e-4));
      const sy = max(length(col1), float(1e-4));
      const sz = max(length(col2), float(1e-4));
      const ay = col1.div(sy);
      const center = origin.add(ay.mul(uImpBounds.y.mul(sy)));
      const viewW = cameraPosition.sub(center);
      const viewDir = viewW.div(max(length(viewW), float(1e-4)));
      // World-space camera-facing billboard basis identical to GLSL `createHemiImpostorMaterial`.
      // Uses raw pre-instance `positionGeometry.xy` so Three.js r188's pre-positionNode `instancedMesh()`
      // never double-transforms quad offsets, then maps back to mesh object space via `modelWorldMatrixInverse`.
      const safeV = normalize(vec3(viewDir.x.add(1e-4), viewDir.y, viewDir.z));
      const right = normalize(cross(vec3(0, 1, 0), safeV));
      const up = cross(safeV, right);
      const halfW = uImpBounds.x.mul(sx.add(sz).mul(0.5));
      const halfH = uImpBounds.x.mul(sy);
      const worldPos = center
        .add(right.mul(positionGeometry.x.mul(halfW)))
        .add(up.mul(positionGeometry.y.mul(halfH)));
      const p = origin.xz;
      const inside = (x0: number, z0: number, x1: number, z1: number) =>
        p.x.greaterThan(x0).and(p.x.lessThan(x1)).and(p.y.greaterThan(z0)).and(p.y.lessThan(z1));
      const enclosure = inside(-190, -286, 152, 286)
        .or(inside(-225, 195, -150, 275)).or(inside(-430, 92, -155, 118));
      const mishneh = inside(-510, 210, -240, 405)
        .or(inside(-540, 220, -475, 435)).or(inside(-490, 400, -58, 490))
        .or(inside(-96, 296, -74, 460));
      const harHaZeisim = inside(195, -420, 780, 380).and(distance(p, vec2(450.5, -98.9)).greaterThan(48.0));
      const urban = distance(p, vec2(-59.52, 0)).lessThan(2200).and(harHaZeisim.not());
      const cleared = herod.greaterThan(0.5).and(enclosure)
        .or(broadWall.greaterThan(0.5).and(mishneh))
        .or(modern.greaterThan(0.5).and(urban));
      const outWorld = isInst ? select(cleared, origin, worldPos) : worldPos;
      return modelWorldMatrixInverse.mul(vec4(outWorld, float(1.0))).xyz;
    });
    mat.positionNode = impSetup();

    const octCoords = (() => {
      const origin = isInst
        ? modelWorldMatrix.mul(instanceMatrix().mul(vec4(0, 0, 0, 1))).xyz
        : modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz;
      const col0 = isInst
        ? modelWorldMatrix.mul(instanceMatrix().mul(vec4(1, 0, 0, 0))).xyz
        : modelWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz;
      const col1 = isInst
        ? modelWorldMatrix.mul(instanceMatrix().mul(vec4(0, 1, 0, 0))).xyz
        : modelWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz;
      const col2 = isInst
        ? modelWorldMatrix.mul(instanceMatrix().mul(vec4(0, 0, 1, 0))).xyz
        : modelWorldMatrix.mul(vec4(0, 0, 1, 0)).xyz;
      const sy = max(length(col1), float(1e-4));
      const ax = col0.div(max(length(col0), float(1e-4)));
      const ay = col1.div(sy);
      const az = col2.div(max(length(col2), float(1e-4)));
      const center = origin.add(ay.mul(uImpBounds.y.mul(sy)));
      const viewW = cameraPosition.sub(center);
      const viewDir = viewW.div(max(length(viewW), float(1e-4)));
      const viewL = vec3(dot(viewDir, ax), max(float(0.0), dot(viewDir, ay)), dot(viewDir, az));
      const viewLNorm = viewL.div(max(length(viewL), float(1e-4)));
      const octP = viewLNorm.div(max(abs(viewLNorm.x).add(abs(viewLNorm.y)).add(abs(viewLNorm.z)), float(1e-5)));
      const octUv = clamp(vec2(octP.x.add(octP.z), octP.z.sub(octP.x)).mul(0.5).add(0.5), vec2(0.0), vec2(1.0));
      const maxCell = uImpBounds.w.sub(1.0);
      const gridF = octUv.mul(maxCell);
      const c0 = min(floor(gridF), vec2(maxCell.sub(1.0)));
      const f = clamp(gridF.sub(c0), vec2(0.0), vec2(1.0));
      const upper = step(f.x, f.y);
      const c1 = c0.add(mix(vec2(1.0, 0.0), vec2(0.0, 1.0), upper));
      const c2 = c0.add(vec2(1.0, 1.0));
      const weights = mix(
        vec3(float(1.0).sub(f.x), f.x.sub(f.y), f.y),
        vec3(float(1.0).sub(f.y), f.y.sub(f.x), f.x),
        upper,
      );
      // Half-texel-safe inset (0.5/32 = 0.015625 -> 0.02) guarantees zero cross-cell bilinear bleed on 256/512 atlases.
      const cellUv = mix(vec2(0.02), vec2(0.98), uv());
      const invGrid = float(1.0).div(uImpBounds.w);
      return {
        uv0: varying(c0.add(cellUv).mul(invGrid)),
        uv1: varying(c1.add(cellUv).mul(invGrid)),
        uv2: varying(c2.add(cellUv).mul(invGrid)),
        weights: varying(weights),
        ax: varying(ax),
        ay: varying(ay),
        az: varying(az),
      };
    })();

    const a0 = texture(meta.uImpAlbedo.value, octCoords.uv0);
    const a1 = texture(meta.uImpAlbedo.value, octCoords.uv1);
    const a2 = texture(meta.uImpAlbedo.value, octCoords.uv2);
    const impAlpha = a0.a.mul(octCoords.weights.x).add(a1.a.mul(octCoords.weights.y)).add(a2.a.mul(octCoords.weights.z));
    mat.maskNode = impAlpha.greaterThanEqual(uImpBounds.z);

    const wCol = vec3(a0.a, a1.a, a2.a).mul(octCoords.weights);
    const wSum = max(wCol.x.add(wCol.y).add(wCol.z), float(1e-4));
    const impRgb = a0.rgb.mul(wCol.x).add(a1.rgb.mul(wCol.y)).add(a2.rgb.mul(wCol.z)).div(wSum);
    const n0 = texture(meta.uImpNormal.value, octCoords.uv0);
    const n1 = texture(meta.uImpNormal.value, octCoords.uv1);
    const n2 = texture(meta.uImpNormal.value, octCoords.uv2);
    const safeNorm = (v: Node<'vec3'>) => v.div(max(length(v), float(1e-4)));
    const no0 = safeNorm(n0.rgb.mul(2.0).sub(1.0));
    const no1 = safeNorm(n1.rgb.mul(2.0).sub(1.0));
    const no2 = safeNorm(n2.rgb.mul(2.0).sub(1.0));
    const impDepth = n0.a.mul(wCol.x).add(n1.a.mul(wCol.y)).add(n2.a.mul(wCol.z)).div(wSum);
    const depthShade = mix(float(0.76), float(1.08), clamp(impDepth, float(0.0), float(1.0)));

    mat.colorNode = materialColor.rgb.mul(impRgb).mul(depthShade);
    const nObj = safeNorm(no0.mul(wCol.x).add(no1.mul(wCol.y)).add(no2.mul(wCol.z)));
    const nWorld = safeNorm(octCoords.ax.mul(nObj.x).add(octCoords.ay.mul(nObj.y)).add(octCoords.az.mul(nObj.z)));
    mat.normalNode = safeNorm(cameraViewMatrix.mul(vec4(nWorld, float(0.0))).xyz);
    return mat;
  };

  // -------------------------------------------------------------------------
  // 6. Prophetic Water (`tb-water-uv` / `tb-water-world`) — 5-wave analytical + caustics parity
  // -------------------------------------------------------------------------
  const WATER_WAVES = [
    [0.35, 2.1, 1], [1.62, 2.9, 0.95], [2.75, 3.7, 0.85], [4.10, 4.9, 0.75], [5.25, 6.3, 0.6],
  ] as const;
  const WATER_FOCUS = 0.15;

  const createWaterMaterial = (src: THREE.MeshStandardMaterial, mesh: THREE.Mesh): MeshStandardNodeMaterial => {
    const mat = new MeshStandardNodeMaterial();
    copyStandardProps(src, mat);
    const u = effectUniforms(src);
    const time = bindUniform(u.uTbTime, 0);
    const scale = bindUniform(u.uTbScale, new THREE.Vector2(6, 6));
    const flow = bindUniform(u.uTbFlow, new THREE.Vector2(0, 0.12));
    const ripple = bindUniform(u.uTbRipple, new THREE.Vector2(0.08, 0.08));
    const foam = bindUniform(u.uTbFoam, 0.12);
    const deep = bindUniform(u.uTbDeep, new THREE.Color('#0c5f6b'));
    const shallow = bindUniform(u.uTbShallow, new THREE.Color('#7fd8d4'));
    const clarity = bindUniform(u.uTbClarity, 0.58);
    const world = 'TB_WATER_WORLD' in (src.defines ?? {}) || !mesh.geometry.hasAttribute('uv');
    const floorCol = bindUniform(
      u.uTbFloor,
      world ? new THREE.Color(0.150, 0.132, 0.090) : new THREE.Color(0.120, 0.144, 0.132),
    );
    const p = world ? positionWorld.xz : uv();
    const shore = mesh.geometry.hasAttribute('aShore')
      ? smoothstep(0.55, 1, clamp(attribute('aShore', 'float').sub(1), 0, 1)) : float(0);

    // Derivatives stay in uniform control flow for valid WGSL.
    const qRaw = p.sub(flow.mul(time)).mul(scale);
    const tbPixel = max(length(dFdx(qRaw)), length(dFdy(qRaw)));
    const tbT = world
      ? normalize(cameraViewMatrix.mul(vec4(1, 0, 0, 0)).xyz)
      : (() => {
        const tbDpx = dFdx(positionView);
        const tbDpy = dFdy(positionView);
        const tbDux = dFdx(p);
        const tbDuy = dFdy(p);
        const tbDet = tbDux.x.mul(tbDuy.y).sub(tbDuy.x.mul(tbDux.y));
        const tbSgn = select(tbDet.lessThan(0), float(-1), float(1));
        return normalize(tbDpx.mul(tbDuy.y).sub(tbDpy.mul(tbDux.y)).mul(tbSgn).add(1e-9));
      })();
    const tbB = world
      ? normalize(cameraViewMatrix.mul(vec4(0, 0, 1, 0)).xyz)
      : (() => {
        const tbDpx = dFdx(positionView);
        const tbDpy = dFdy(positionView);
        const tbDux = dFdx(p);
        const tbDuy = dFdy(p);
        const tbDet = tbDux.x.mul(tbDuy.y).sub(tbDuy.x.mul(tbDux.y));
        const tbSgn = select(tbDet.lessThan(0), float(-1), float(1));
        return normalize(tbDpy.mul(tbDux.x).sub(tbDpx.mul(tbDuy.x)).mul(tbSgn).add(1e-9));
      })();

    // Slow noise bends the 5 wave trains so they never align into a visible grid.
    const warp = vec2(
      sampleNoise2(qRaw.mul(0.55).add(vec2(time.mul(0.10), 0))),
      sampleNoise2(qRaw.mul(0.55).add(vec2(31.7, time.mul(-0.10)))),
    ).sub(0.5);
    const q = qRaw.add(warp);

    const waveSlope = (pos: Node<'vec2'>): Node<'vec2'> => {
      let sum: Node<'vec2'> = vec2(0, 0);
      for (let i = 0; i < WATER_WAVES.length; i++) {
        const [angle, k, steep] = WATER_WAVES[i]!;
        const cx = Math.cos(angle);
        const cy = Math.sin(angle);
        const phase = dot(pos, vec2(cx * k, cy * k)).sub(time.mul(1.1 * Math.sqrt(k))).add(i * 1.9);
        const term = vec2(cx * steep, cy * steep).mul(cos(phase));
        sum = i === 0 ? term : sum.add(term);
      }
      return sum;
    };
    const waveBend = (pos: Node<'vec2'>): Node<'vec3'> => {
      let sum: Node<'vec3'> = vec3(0, 0, 0);
      for (let i = 0; i < WATER_WAVES.length; i++) {
        const [angle, k, steep] = WATER_WAVES[i]!;
        const cx = Math.cos(angle);
        const cy = Math.sin(angle);
        const sx = cx * steep;
        const sy = cy * steep;
        const kx = cx * k;
        const ky = cy * k;
        const phase = dot(pos, vec2(kx, ky)).sub(time.mul(1.1 * Math.sqrt(k))).add(i * 1.9);
        const term = vec3(-sx * kx, -sx * ky, -sy * ky).mul(sin(phase));
        sum = i === 0 ? term : sum.add(term);
      }
      return sum;
    };

    const near = float(1).sub(smoothstep(0.25, 1.1, tbPixel));
    const tilt = waveSlope(q).mul(ripple).mul(near);
    const nView = normalize(normalViewGeometry.sub(tbT.mul(tilt.x)).sub(tbB.mul(tilt.y)));
    mat.normalNode = nView;
    const baseRoughSq = src.roughness * src.roughness;
    mat.roughnessNode = sqrt(dot(ripple, ripple).mul(float(1).sub(near.mul(near))).add(baseRoughSq));

    const tbEye = normalize(positionView.negate());
    const fresnel = pow(float(1).sub(clamp(abs(dot(nView, tbEye)), 0, 1)), 4).mul(0.965).add(0.035);

    // Analytical lens caustics (tbNet) with cheap ±0.012 chromatic edge dispersion.
    const tbAside = vec2(dot(tbEye, tbT), dot(tbEye, tbB));
    const tbFloor = q.sub(scale.mul(tbAside).mul(0.165).div(sqrt(float(1).sub(float(0.5625).mul(min(dot(tbAside, tbAside), float(1)))))));
    const tbLens = waveBend(tbFloor.add(waveSlope(tbFloor).mul(WATER_FOCUS))).mul(WATER_FOCUS);
    const tbSpread = float(1).sub(tbLens.x).mul(float(1).sub(tbLens.z)).sub(tbLens.y.mul(tbLens.y));
    const tbNetFade = smoothstep(0.12, 0.55, tbPixel);
    const tbNetDisp = vec3(
      mix(min(float(1).div(float(0.06).add(abs(tbSpread.add(0.012)))), float(7)), float(0.8), tbNetFade),
      mix(min(float(1).div(float(0.06).add(abs(tbSpread))), float(7)), float(0.8), tbNetFade),
      mix(min(float(1).div(float(0.06).add(abs(tbSpread.sub(0.012)))), float(7)), float(0.8), tbNetFade),
    );
    const tbNet = select(tbPixel.lessThan(0.55), tbNetDisp, vec3(0.8));

    // Beer-Lambert depth absorption + dual-layer Voronoi caustics + meniscus foam (matches WebGL2 WATER_SURFACE).
    const froth = sampleNoise2(q.mul(1.7).add(3.0)).mul(0.50)
      .add(sampleNoise2(vec2(q.x.mul(0.8).sub(q.y.mul(0.6)), q.x.mul(0.6).add(q.y.mul(0.8))).mul(3.9)).mul(0.30))
      .add(sampleNoise2(q.mul(8.3).add(9.0)).mul(0.20));
    const meniscus = smoothstep(0.50, 0.96, shore).mul(smoothstep(0.32, 0.68, froth)).mul(0.32);
    const white = max(meniscus, select(
      foam.greaterThan(0.15),
      foam.mul(smoothstep(0.46, 0.72, froth.add(shore.mul(0.12)))).mul(float(1).sub(shore.mul(0.35))),
      float(0),
    ));
    const depth = mix(float(1.0), float(0.16), shore).mul(clarity.mul(0.70).add(0.65));
    const beerG = exp(depth.mul(-0.28));
    const beerAvg = exp(depth.mul(-1.15)).mul(0.30).add(beerG.mul(0.45)).add(exp(depth.mul(-0.22)).mul(0.25));
    const body = clamp(float(1).sub(beerAvg), 0.10, 0.92);
    const nCaustA = abs(sampleNoise2(q.mul(1.45).add(vec2(time.mul(0.19), time.mul(-0.13)))).sub(0.5));
    const nCaustB = abs(sampleNoise2(vec2(q.x.mul(0.8).sub(q.y.mul(0.6)), q.x.mul(0.6).add(q.y.mul(0.8))).mul(1.85).add(vec2(time.mul(-0.14), time.mul(0.21)))).sub(0.5));
    const caust = float(1.0).add(pow(float(1.0).sub(clamp(min(nCaustA, nCaustB).mul(2.0), 0.0, 1.0)), 4.0).mul(float(1.0).sub(smoothstep(0.18, 0.65, tbPixel))).mul(0.85));
    const open = float(1).sub(body).mul(float(1).sub(fresnel)).mul(float(1).sub(white));
    const cover = max(float(1).sub(open), float(1e-3));
    const water = mix(deep, shallow, beerG.mul(shore.mul(0.45).add(0.55)));
    const tbNetC = tbNet.mul(caust);
    mat.colorNode = mix(water, vec3(0.88, 0.94, 0.95), white.div(max(white.add(body.mul(float(1).sub(white))), 0.001)))
      .mul(tbNetC.y.mul(0.25).add(0.75));
    // Refractive caustic lines on the submerged floor, scaled softly by active sun radiance so twilight stays subtle.
    const sunGain = clamp(length(mainSkyNodes.uSunRad).mul(0.28), float(0.08), float(1.4));
    const tbLine = max(tbNetC.sub(1.3), vec3(0));
    mat.emissiveNode = floorCol.mul(tbLine).mul(tbLine).mul(0.18).mul(open).div(cover).mul(sunGain);
    // Boost sky/environment reflection on clear water (matches WebGL2 WATER_LIGHT indirectSpecular *= 2.2 / tbCover).
    const waterBaseKey = mat.customProgramCacheKey.bind(mat);
    mat.customProgramCacheKey = () => 'tb-water-light/' + waterBaseKey();
    const waterSetup = mat.setupLightingModel.bind(mat);
    mat.setupLightingModel = () => {
      const model = waterSetup();
      const indirect = model.indirect.bind(model);
      model.indirect = (builder) => {
        indirect(builder);
        const { reflectedLight } = builder.context as {
          reflectedLight: Record<'directDiffuse' | 'directSpecular' | 'indirectDiffuse' | 'indirectSpecular', Node<'vec3'>>;
        };
        reflectedLight.indirectSpecular.mulAssign(float(2.2).div(cover));
      };
      return model;
    };
    // The film's RGBA vertex color carries its edge fade. Water replaces the painted RGB.
    if (src.customProgramCacheKey() === 'festival-film') {
      const filmOpacity = uniform(1).onRenderUpdate(() => src.opacity);
      mat.vertexColors = false;
      mat.opacityNode = float(1).sub(open).mul(vertexColor().a).mul(filmOpacity);
    } else mat.opacityNode = float(1).sub(open);
    return mat;
  };

  // -------------------------------------------------------------------------
  // 7. Hearth Ash / Coals / Logs (`tb-hearth-*`)
  // -------------------------------------------------------------------------
  const createHearthMaterial = (
    src: THREE.MeshStandardMaterial,
    kind: 'ash' | 'coal' | 'log' | 'hearth',
    mesh?: THREE.Mesh,
  ): MeshStandardNodeMaterial => {
    const mat = new MeshStandardNodeMaterial();
    copyStandardProps(src, mat);
    const u = effectUniforms(src);
    const uTime = bindUniform(u.uHTime, 0);
    const uIntensity = bindUniform(u.uHIntensity, 1);
    const uHeat = bindUniform(u.uHHeat, 1);
    const uFrequency = bindUniform(u.uHFrequency, 1);
    const hearth = positionLocal.mul(uFrequency);
    const nGeo = normalize(normalGeometry);

    const hasGrain = Boolean(mesh?.geometry.hasAttribute('aGrain'));
    const hasLog = Boolean(mesh?.geometry.hasAttribute('aLog'));
    const hasKind = Boolean(mesh?.geometry.hasAttribute('aKind'));
    const vGrain = hasGrain ? attribute('aGrain', 'vec3') : vec3(0, 0, 0);
    const vLog = hasLog ? attribute('aLog', 'vec3') : vec3(0, 0, 0);
    const vKind = kind === 'ash' ? float(0) : kind === 'coal' ? float(1) : kind === 'log' ? float(2) : (hasKind ? attribute('aKind', 'float') : float(2));

    const crackleTex = kind === 'ash' ? null : getSharedCrackleTexture();
    const tbCrackleTex = (p: Node<'vec3'>, n: Node<'vec3'>): Node<'vec2'> => {
      if (!crackleTex) return vec2(0.5, 0.5);
      const a = abs(n);
      const w2 = a.mul(a);
      const w4 = w2.mul(w2);
      const w = w4.div(w4.x.add(w4.y).add(w4.z).add(1e-5));
      const cx = texture(crackleTex, p.yz.mul(0.125));
      const cy = texture(crackleTex, p.xz.mul(0.125));
      const cz = texture(crackleTex, p.xy.mul(0.125));
      const distAvg = cx.r.mul(w.x).add(cy.r.mul(w.y)).add(cz.r.mul(w.z));
      const distMin = min(cx.r, min(cy.r, cz.r));
      const dist = mix(distAvg, distMin, float(1).sub(max(w.x, max(w.y, w.z))).mul(0.35));
      const tone = clamp(
        float(0.5)
          .add(cx.b.sub(0.5).mul(w.x)).add(cy.b.sub(0.5).mul(w.y)).add(cz.b.sub(0.5).mul(w.z))
          .add(cx.a.sub(0.5).mul(0.45).mul(w.x)).add(cy.a.sub(0.5).mul(0.45).mul(w.y)).add(cz.a.sub(0.5).mul(0.45).mul(w.z)),
        float(0),
        float(1),
      );
      return vec2(dist, tone);
    };

    const uChar = vec3(0.007, 0.005, 0.004);
    const uBark = vec3(0.017, 0.010, 0.006);
    const uDryBark = vec3(0.088, 0.058, 0.042);
    const uWood = vec3(0.195, 0.094, 0.036);
    const uAshDark = vec3(0.012, 0.009, 0.007);
    const uAshPale = vec3(0.195, 0.172, 0.150);
    const uCoal = vec3(0.011, 0.007, 0.006);

    const evalAsh = () => {
      const r = length(hearth.xz);
      const lump = sampleNoise3(hearth.mul(5.2)).mul(0.55)
        .add(sampleNoise3(hearth.mul(10.5).add(11.7)).mul(0.30))
        .add(sampleNoise3(hearth.mul(21.2).add(23.4)).mul(0.15));
      const grit = sampleNoise3(hearth.mul(47.0)).mul(0.6).add(sampleNoise3(hearth.mul(110.0)).mul(0.4));
      const patch = sampleNoise3(hearth.mul(2.3).add(17.0)).mul(0.65)
        .add(sampleNoise3(hearth.mul(4.7).add(28.7)).mul(0.35));
      const hot = smoothstep(float(1.2), float(1.6), uHeat);
      const pale = smoothstep(float(0.36), float(0.66), patch.mul(0.62).add(lump.mul(0.30)).add(r.mul(0.10)))
        .mul(float(1).sub(hot.mul(0.80)));
      let col: Node<'vec3'> = mix(uAshDark, uAshPale.mul(1.25), pale).mul(grit.mul(0.60).add(0.66));
      col = mix(col, uChar, smoothstep(float(0.66), float(0.78), sampleNoise3(hearth.mul(21.0).add(3.0))).mul(0.75));
      const rimFade = smoothstep(float(0.74), float(0.98), r.add(lump.sub(0.5).mul(0.16)));
      col = mix(col, uAshDark.mul(0.55), rimFade.mul(0.75));
      const breath = float(0.72).add(sin(uTime.mul(1.3).add(patch.mul(19.0))).mul(sin(uTime.mul(0.57).add(hearth.x.mul(5.0)))).mul(0.28));
      const vein = float(1).sub(smoothstep(float(0), float(0.10), abs(sampleNoise3(hearth.mul(12.0).add(8.0)).sub(0.5)).add(abs(lump.sub(0.5)).mul(0.28))));
      const live = smoothstep(float(0.46), float(0.74), sampleNoise3(hearth.mul(4.1).add(41.0)).mul(0.7).add(lump.mul(0.4)).sub(smoothstep(float(0.35), float(0.95), r).mul(0.30)));
      const glow = live.mul(smoothstep(float(0.50), float(0.80), grit).mul(0.75).add(vein.mul(0.40).mul(smoothstep(float(0.35), float(0.65), grit)))).mul(breath)
        .add(hot.mul(float(0.10).add(smoothstep(float(0.30), float(0.75), patch).mul(0.34)).add(grit.mul(lump).mul(0.30))).mul(breath).mul(float(1).sub(smoothstep(float(0.55), float(1), r))))
        .mul(float(1).sub(rimFade));
      const height = lump.mul(0.055).add(sampleNoise3(hearth.mul(15.0)).mul(0.022)).add(grit.mul(0.009)).mul(float(1).sub(rimFade.mul(0.6)));
      return { col, glow, height };
    };

    const evalCoal = () => {
      const seed = vLog.x.mul(53.0);
      const grit = sampleNoise3(hearth.mul(70.0).add(seed)).mul(0.55).add(sampleNoise3(hearth.mul(160.0)).mul(0.45));
      const cell = tbCrackleTex(hearth.mul(21.0).add(seed).add(sampleNoise3(hearth.mul(37.0)).sub(0.5).mul(0.9)), nGeo);
      const split = cell.x.mul(1.4);
      const crack = float(1).sub(smoothstep(float(0.02), float(0.22), split));
      const dust = smoothstep(float(0.25), float(0.9), nGeo.y)
        .mul(smoothstep(float(0.40), float(0.72), sampleNoise3(hearth.mul(24.0).add(seed.mul(2))).mul(0.65).add(grit.mul(0.45))));
      const col = mix(uCoal.mul(grit.mul(1.1).add(0.45)), uAshPale.mul(0.95), dust.mul(mix(float(0.50), float(0.20), vLog.y)))
        .mul(float(1).sub(crack.mul(0.7)));
      const breath = float(0.66).add(sin(uTime.mul(mix(float(0.9), float(1.9), vLog.x)).add(seed)).mul(sin(uTime.mul(0.61).add(seed.mul(1.7)))).mul(0.34));
      const under = float(1).sub(smoothstep(float(-0.75), float(0.25), nGeo.y));
      const broken = smoothstep(float(0.42), float(0.68), sampleNoise3(hearth.mul(31.0).add(seed.mul(3))));
      const glow = float(1).sub(smoothstep(float(0), float(0.16), split)).mul(vLog.y.mul(0.40).add(0.10)).mul(broken)
        .add(under.mul(vLog.y.mul(0.55).add(0.30)).mul(grit.mul(0.7).add(0.55)))
        .add(smoothstep(float(0.72), float(1), vLog.y).mul(smoothstep(float(0.45), float(0.75), sampleNoise3(hearth.mul(11.0).add(seed)))).mul(0.5))
        .mul(breath).mul(float(1).sub(dust.mul(0.6)));
      const height = grit.mul(0.0022).sub(crack.mul(0.006));
      return { col, glow, height };
    };

    const evalLog = () => {
      const seed = vLog.x.mul(37.0);
      const r = length(hearth.xz);
      const inVec = normalize(vec3(hearth.x.negate(), float(-0.42), hearth.z.negate()).add(1e-4));
      const inward = dot(nGeo, inVec).mul(0.5).add(0.5);
      const burn = float(1).sub(smoothstep(float(0.30), float(0.82), r.add(sampleNoise3(hearth.mul(5.0).add(seed)).sub(0.5).mul(0.34)).add(hearth.y.mul(0.10))));
      const g = vGrain.add(vec3(0, 0, seed));
      const gN = select(vLog.z.greaterThan(1.5), vec3(0, 0, 1), normalize(vec3(vGrain.x, vGrain.y, float(0)).add(vec3(1e-4, 0, 0))));
      const fibre = sampleNoise3(g.mul(vec3(58.0, 58.0, 5.0))).mul(0.6).add(sampleNoise3(g.mul(vec3(130.0, 130.0, 14.0))).mul(0.4));
      const w12 = sampleNoise3Pair(g.mul(19.0)).sub(0.5);
      const warp = vec3(w12, sampleNoise3(g.mul(23.0).add(3.0)).sub(0.5));
      const scaleCell = tbCrackleTex(g.mul(vec3(17.0, 17.0, 10.5)).add(warp.mul(0.75)), gN);
      const fineCell = tbCrackleTex(g.mul(vec3(43.0, 43.0, 15.0)).add(warp.mul(1.3)).add(9.0), gN);
      const plates = smoothstep(float(0), float(0.42), scaleCell.x)
        .mul(smoothstep(float(0), float(0.4), fineCell.x).mul(0.38).add(0.62))
        .mul(scaleCell.y.mul(0.30).add(0.70));
      const gape = float(0.02).add(smoothstep(float(0.30), float(0.75), sampleNoise3(g.mul(vec3(13.0, 13.0, 8.0)).add(33.0))).mul(0.16));
      const crack = max(
        float(1).sub(smoothstep(float(0), gape.add(0.05), scaleCell.x)),
        float(1).sub(smoothstep(float(0), float(0.14), fineCell.x)).mul(0.5),
      );
      const fissure = float(1).sub(smoothstep(float(0), gape, scaleCell.x));
      const species = select(
        vLog.y.lessThan(0.5),
        vec3(1.0, 1.02, 1.04),
        select(vLog.y.lessThan(1.5), vec3(1.0, 0.94, 0.84), vec3(1.14, 0.92, 0.76)),
      );
      const barkC = mix(uBark, uDryBark, smoothstep(float(0.25), float(0.85), plates.mul(0.7).add(fibre.mul(0.45))).mul(0.62)).mul(species);
      const rings = sin(length(vGrain.xy).mul(190.0).add(sampleNoise3(g.mul(20.0)).mul(4.0))).mul(0.5).add(0.5);
      const woodC = uWood.mul(species).mul(fibre.mul(0.42).add(0.58)).mul(select(vLog.z.greaterThan(1.5), rings.mul(0.28).add(0.72), float(0.92)));
      let col: Node<'vec3'> = mix(barkC, woodC, step(float(0.5), vLog.z));
      col = mix(col, uChar.mul(fibre.mul(0.9).add(0.7)), smoothstep(float(0.02), float(0.42), burn.add(fibre.sub(0.5).mul(0.25))));
      col = col.mul(float(1).sub(crack.mul(0.72))).mul(scaleCell.y.mul(0.55).add(0.70));
      const dust = smoothstep(float(0.35), float(0.95), nGeo.y)
        .mul(smoothstep(float(0.42), float(0.75), sampleNoise3(hearth.mul(13.0).add(seed)).mul(0.7).add(fibre.mul(0.4))))
        .mul(smoothstep(float(0.15), float(0.6), burn));
      col = mix(col, uAshPale.mul(fibre.mul(0.4).add(0.7)), dust.mul(0.62).mul(float(1).sub(crack)));
      const breath = float(0.70).add(sin(uTime.mul(1.7).add(seed).add(hearth.y.mul(5.0))).mul(sin(uTime.mul(0.71).add(hearth.x.mul(4.0)).add(seed.mul(2)))).mul(0.30));
      const live = smoothstep(float(0.30), float(0.95), burn.mul(inward.mul(0.85).add(0.35)).add(sampleNoise3(hearth.mul(6.5).add(13.0).add(seed)).sub(0.5).mul(0.55)));
      const glow = fissure.mul(live).mul(breath).add(pow(max(live, float(0)), 3.0).mul(0.16).mul(breath).mul(fibre.add(0.5)));
      const height = fibre.mul(0.0035).sub(crack.mul(0.005)).add(plates.mul(0.011));
      return { col, glow, height };
    };

    const ash = kind === 'ash' || kind === 'hearth' ? evalAsh() : null;
    const coal = kind === 'coal' || kind === 'hearth' ? evalCoal() : null;
    const log = kind === 'log' || kind === 'hearth' ? evalLog() : null;
    const col = kind === 'ash' ? ash!.col
      : kind === 'coal' ? coal!.col
        : kind === 'log' ? log!.col
          : select(vKind.lessThan(0.5), ash!.col, select(vKind.lessThan(1.5), coal!.col, log!.col));
    const glow = kind === 'ash' ? ash!.glow
      : kind === 'coal' ? coal!.glow
        : kind === 'log' ? log!.glow
          : select(vKind.lessThan(0.5), ash!.glow, select(vKind.lessThan(1.5), coal!.glow, log!.glow));
    const height = kind === 'ash' ? ash!.height
      : kind === 'coal' ? coal!.height
        : kind === 'log' ? log!.height
          : select(vKind.lessThan(0.5), ash!.height, select(vKind.lessThan(1.5), coal!.height, log!.height));

    mat.colorNode = col;

    // Height-field bump normal (matches WebGL2 shaders.ts:935-947)
    const tbScale = length(dFdx(hearth)).add(length(dFdy(hearth)));
    const tbKeep = float(1).sub(smoothstep(float(0.012), float(0.07), tbScale));
    const tbSlope = vec2(dFdx(height), dFdy(height)).div(max(uFrequency, float(1e-4))).mul(1.6).mul(tbKeep);
    const tbDx = dFdx(positionView.negate());
    const tbDy = dFdy(positionView.negate());
    const tbUnit = length(tbDx).div(max(length(dFdx(positionLocal)), float(1e-9)));
    const tbR1 = cross(tbDy, normalView);
    const tbR2 = cross(normalView, tbDx);
    const tbDet = dot(tbDx, tbR1);
    const tbGrad = sign(tbDet).mul(tbSlope.x.mul(tbR1).add(tbSlope.y.mul(tbR2))).mul(tbUnit);
    mat.normalNode = normalize(normalView.mul(max(abs(tbDet), float(1e-12))).sub(tbGrad));

    // Stationary crimson-to-amber ember emission ramp (matches WebGL2 shaders.ts:949-953)
    const clampedGlow = clamp(glow.mul(uHeat), float(0), float(1.4));
    let emberCol: Node<'vec3'> = mix(vec3(0.42, 0.012, 0.001), vec3(1.0, 0.085, 0.006), smoothstep(float(0.04), float(0.42), clampedGlow));
    emberCol = mix(emberCol, vec3(1.0, 0.30, 0.035), smoothstep(float(0.45), float(1.15), clampedGlow));
    mat.emissiveNode = emberCol.mul(clampedGlow).mul(2.7).mul(uIntensity);

    // Compress nearby fire-lamp diffuse so wood/coals do not bleach white (matches WebGL2 shaders.ts:954-958)
    const hearthBaseKey = mat.customProgramCacheKey.bind(mat);
    mat.customProgramCacheKey = () => `tb-hearth-${kind}/` + hearthBaseKey();
    const hearthSetup = mat.setupLightingModel.bind(mat);
    mat.setupLightingModel = () => {
      const model = hearthSetup();
      const indirect = model.indirect.bind(model);
      model.indirect = (builder) => {
        indirect(builder);
        const { reflectedLight } = builder.context as {
          reflectedLight: Record<'directDiffuse' | 'directSpecular' | 'indirectDiffuse' | 'indirectSpecular', Node<'vec3'>>;
        };
        const lum = dot(reflectedLight.directDiffuse, vec3(0.3, 0.6, 0.1));
        const muted = mix(vec3(lum), reflectedLight.directDiffuse, float(kind === 'ash' ? 0.25 : 0.55));
        const peak = max(muted.r, muted.g);
        reflectedLight.directDiffuse.assign(muted.div(float(1.0).add(peak.mul(3.2))));
        reflectedLight.directSpecular.mulAssign(0.15);
      };
      return model;
    };
    return mat;
  };

  // -------------------------------------------------------------------------
  // 8. Soft particles, volume plumes and sunbeams
  // -------------------------------------------------------------------------
  // One RENDER-scoped viewport snapshot shared by every transparent particle.
  const sceneDepth = viewportDepthTexture();
  const particleContact = (softness: number) => {
    const separation = linearDepth(sceneDepth).sub(linearDepth()).mul(cameraFar.sub(cameraNear));
    return select(sceneDepth.r.greaterThanEqual(0.99999), float(1), smoothstep(0, Math.max(0.02, softness), separation));
  };

  const createVolumePlume = (src: THREE.ShaderMaterial, _geometry: THREE.BufferGeometry, mesh?: THREE.Object3D) => {
    const mat = new MeshBasicNodeMaterial();
    const u = src.uniforms;
    const meta = (src.userData.tsl ?? {}) as Record<string, unknown>;
    const mode = String(meta.mode ?? 'siege_smoke');
    const fire = mode === 'fire_column';
    const ketores = mode === 'ketores_cloud';
    const isInstanced = Boolean(meta.instanced) && mesh instanceof THREE.InstancedMesh && mesh.count > 0;
    mat.name = `ray-marched-volume ${mode} [TSL]`;
    mat.transparent = true;
    mat.depthWrite = false;
    mat.side = src.side;
    const time = bindUniform(u.uTime, 0);
    const intensity = bindUniform(u.uIntensity, 1);
    const sun = bindUniform(u.uSunDirection, new THREE.Vector3(0.45, 0.8, 0.4).normalize());
    const sunColor = bindUniform(u.uSunColor, new THREE.Color(0.62, 0.58, 0.52));
    const ambient = bindUniform(u.uAmbient, new THREE.Color(0.50, 0.50, 0.52));
    const a = bindUniform(u.uColorA, new THREE.Color(1, 1, 1));
    const b = bindUniform(u.uColorB, new THREE.Color(1, 1, 1));
    const glow = bindUniform(u.uGlow, new THREE.Color(0, 0, 0));
    const curveX = bindUniform(u.uCurve, 0);
    const curveZ = bindUniform(u.uCurveZ, 0);
    const densityScale = bindUniform(u.uDensity, fire ? 13 : ketores ? 3.4 : 9);
    const rise = bindUniform(u.uRise, fire ? 1.5 : ketores ? 0.016 : 0.11);
    const billow = bindUniform(u.uBillow, 1);
    const radiusPair = bindUniform(u.uRadius, new THREE.Vector2(fire ? 0.22 : 0.09, fire ? 0.42 : 0.29));
    const aspect = bindUniform(u.uAspect, new THREE.Vector3(1, 1, 1));
    const sourceLocal = bindUniform(u.uSource, new THREE.Vector3(0, 0, 0));

    // Precompute per-instance inverse matrices once so instanced smoke() plumes ray-march in exact unit-box space.
    let invInstBuffer: ReturnType<typeof uniformArray<'mat4'>> | null = null;
    if (isInstanced) {
      const inst = mesh as THREE.InstancedMesh;
      const invMatrices: THREE.Matrix4[] = [];
      for (let i = 0; i < inst.count; i++) {
        const m = new THREE.Matrix4();
        inst.getMatrixAt(i, m);
        m.invert();
        invMatrices.push(m);
      }
      invInstBuffer = uniformArray(invMatrices, 'mat4');
    }

    mat.colorNode = Fn(() => {
      // Box space runs [-0.5, 0.5] matching volumePlume.ts GLSL; positionGeometry stays pre-instance.
      const camObj = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1));
      const eye = invInstBuffer ? invInstBuffer.element(instanceIndex).mul(camObj).xyz : camObj.xyz;
      const ray = positionGeometry.sub(eye);
      const safe = mix(vec3(1e-6), ray, step(vec3(1e-6), abs(ray)));
      const ta = vec3(-0.5).sub(eye).div(safe);
      const tb = vec3(0.5).sub(eye).div(safe);
      const lo = min(ta, tb);
      const hi = max(ta, tb);
      const t0 = max(float(0), max(lo.x, max(lo.y, lo.z)));
      const backDepth = linearDepth().mul(cameraFar.sub(cameraNear)).add(cameraNear);
      const solidDepth = linearDepth(sceneDepth).mul(cameraFar.sub(cameraNear)).add(cameraNear);
      const depthFrac = select(sceneDepth.r.greaterThanEqual(0.99999), float(1), solidDepth.div(max(backDepth, 1e-4)));
      const t1 = min(min(hi.x, min(hi.y, hi.z)), min(float(1), depthFrac));
      const span = max(float(0), t1.sub(t0));
      const stride = span.div(20);
      const jitter = fract(float(52.9829189).mul(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715)))));
      const trans = float(1).toVar();
      const rgb = vec3(0).toVar();
      const bx = normalize(modelWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz);
      const by = normalize(modelWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz);
      const bz = normalize(modelWorldMatrix.mul(vec4(0, 0, 1, 0)).xyz);
      const sunLocal = normalize(vec3(dot(bx, sun), dot(by, sun), dot(bz, sun)));
      const facing = dot(normalize(ray.mul(aspect)), sunLocal);
      const plumeHg = (g: number) => {
        const g2 = g * g;
        return float(1 - g2).div(pow(max(float(1 + g2).sub(facing.mul(2 * g)), float(1e-3)), float(1.5)));
      };
      const plumePhase = (k: number) => mix(plumeHg(0.55 * k), plumeHg(-0.20 * k), float(0.30));
      const ph0 = min(plumePhase(1.0), float(3.2));
      const ph1 = min(plumePhase(0.55), float(2.4));
      const ph2 = min(plumePhase(0.30), float(1.8));
      const sigma = densityScale.mul(min(intensity, float(1)));
      const evalKetoresDens = (pt: Node<'vec3'>) => {
        const hh = pt.y.add(0.5);
        const qq = pt.mul(aspect);
        const wall = smoothstep(vec3(0), vec3(0.07), vec3(0.5).sub(abs(pt)));
        const room = wall.x.mul(wall.y).mul(wall.z);
        const from = qq.sub(sourceLocal);
        const aside = length(vec2(from.x.mul(0.8), from.z));
        const bank = exp(pow(hh.sub(0.20).div(0.24), float(2)).negate()).mul(smoothstep(0.06, 0.30, aside));
        const veil = smoothstep(0.34, 0.88, hh);
        const sight = float(1).sub(exp(pow(from.z.div(0.15), float(2)).negate()).mul(float(1).sub(smoothstep(0.30, 0.52, hh))).mul(0.82));
        const fill = float(0.16).add(bank.mul(0.80)).add(veil.mul(0.62)).mul(sight);
        const drift = vec3(sin(time.mul(0.11)).mul(0.22), time.mul(rise).negate(), cos(time.mul(0.09)).mul(0.22));
        const n = sampleNoise3(qq.mul(5.2).mul(billow).add(drift.mul(5.2)).add(3.7));
        return room.mul(fill).mul(smoothstep(0.30, 0.68, n.add(fill.sub(0.5).mul(0.10))));
      };
      const evalSmokeDens = (pt: Node<'vec3'>) => {
        const hh = pt.y.add(0.5);
        const qq = pt.mul(aspect);
        const spine = vec2(curveX, curveZ).mul(hh.mul(hh).sub(0.5));
        const off = qq.xz.sub(spine);
        const rad = mix(radiusPair.x, radiusPair.y, pow(max(hh, 1e-4), float(0.72)));
        const r = length(off).div(max(rad, 1e-4));
        const ends = smoothstep(0, 0.045, hh).mul(float(1).sub(smoothstep(0.50, 1, hh)));
        const s = vec3(off.x, qq.y.sub(time.mul(rise)), off.y).mul(vec3(1, 0.82, 1)).mul(6.2).mul(billow);
        const n = sampleNoise3(s);
        return saturate(float(1).sub(r).mul(mix(1.7, 1.15, hh)).add(n.sub(0.5).mul(mix(1.5, 2.3, hh)))).mul(ends).mul(float(1.0).sub(smoothstep(0.9, 1.35, r))).mul(mix(1.0, 0.62, hh));
      };
      Loop(20, ({ i }) => {
        const p = eye.add(ray.mul(t0.add(float(i).add(jitter).mul(stride))));
        const h = p.y.add(0.5);
        const q = p.mul(aspect);
        if (ketores) {
          const dens = evalKetoresDens(p);
          const above = p.add(sunLocal.mul(0.11).div(aspect));
          const od = evalKetoresDens(above).mul(densityScale).mul(0.18);
          const sunScatter = ph0.mul(exp(od.negate()))
            .add(ph1.mul(0.45).mul(exp(od.mul(-0.30))))
            .add(ph2.mul(0.20).mul(exp(od.mul(-0.09)))).mul(0.58);
          const shade = exp(od.mul(-0.85));
          const amb = ambient.mul(mix(float(0.68), float(1.05), smoothstep(0.0, 0.85, h)));
          const light = mix(b, a, float(0.25).add(shade.mul(0.75))).mul(amb.add(sunColor.mul(sunScatter)));
          const from = q.sub(sourceLocal);
          const sig = dens.mul(sigma);
          const tr = exp(max(sig, float(1e-4)).mul(stride).negate());
          const cover = trans.mul(float(1).sub(tr));
          rgb.addAssign(cover.mul(light.add(glow.mul(exp(dot(from, from).mul(-26.0))))));
          trans.mulAssign(tr);
        } else if (fire) {
          // Local +Y flows toward the altar; bow follows 4*h*(1-h) - 0.5 matching GLSL plumeSpine.
          const spine = vec2(curveX, curveZ).mul(h.mul(float(1).sub(h)).mul(4).sub(0.5));
          const off = q.xz.sub(spine);
          const rad = mix(radiusPair.x, radiusPair.y, h);
          const r = length(off).div(max(rad, 1e-4));
          const ends = smoothstep(0, 0.16, h).mul(float(1).sub(smoothstep(0.88, 1, h)));
          const s = vec3(off.x, q.y.sub(time.mul(rise)).mul(0.42), off.y).mul(6.4).mul(billow);
          const n = sampleNoise3(s);
          const dens = saturate(float(1).sub(r.mul(1.05)).mul(0.95).add(n.sub(0.5).mul(1.6))).mul(ends).mul(float(1.0).sub(smoothstep(0.95, 1.35, r)));
          const sig = dens.mul(sigma);
          const tr = exp(max(sig, float(1e-4)).mul(stride).negate());
          const cover = trans.mul(float(1).sub(tr));
          // Thin-shell flame skin accentuates curling tongues without blowing out thick incandescent cores.
          const heat = saturate(dens.mul(mix(float(0.78), float(1.08), h)));
          const skin = exp(pow(heat.sub(0.50).div(0.16), float(2)).negate());
          const heart = smoothstep(0.48, 0.98, heat);
          const L = mix(b, a, smoothstep(0.22, 0.85, heat))
            .mul(float(0.72).add(skin.mul(0.45)).add(heart.mul(0.55)))
            .mul(max(intensity, float(1.0)));
          rgb.addAssign(cover.mul(L.mul(float(1.0).add(float(0.18).div(max(sig, float(0.18)))))));
          trans.mulAssign(tr);
        } else {
          const dens = evalSmokeDens(p);
          const above = p.add(sunLocal.mul(0.11).div(aspect));
          const od = evalSmokeDens(above).mul(densityScale).mul(0.18);
          const sunScatter = ph0.mul(exp(od.negate()))
            .add(ph1.mul(0.45).mul(exp(od.mul(-0.30))))
            .add(ph2.mul(0.20).mul(exp(od.mul(-0.09)))).mul(0.58);
          const shade = exp(od.mul(-0.85));
          const amb = ambient.mul(mix(float(0.68), float(1.05), smoothstep(0.0, 0.85, h)));
          const litSmoke = mix(b, a, float(0.25).add(shade.mul(0.75))).mul(amb.add(sunColor.mul(sunScatter)));
          const lifted = mix(litSmoke, litSmoke.mul(1.14).add(0.02), smoothstep(0.45, 1.0, h));
          const sig = dens.mul(sigma);
          const tr = exp(max(sig, float(1e-4)).mul(stride).negate());
          const cover = trans.mul(float(1).sub(tr));
          rgb.addAssign(cover.mul(lifted.add(glow.mul(exp(h.mul(-13.0))))));
          trans.mulAssign(tr);
        }
      });
      const alpha = float(1).sub(trans);
      return vec4(rgb.div(max(alpha, 1e-5)), fire ? alpha.mul(0.62) : alpha);
    })();
    bridgeShaderHandle(src, mat);
    return mat;
  };

  const createSunbeamMaterial = (src: THREE.ShaderMaterial): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'sunbeam [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.side = THREE.FrontSide;
    mat.blending = THREE.AdditiveBlending;
    mat.fog = false;

    const u = src.uniforms;
    const uTime = bindUniform(u.uTime, 0);
    const uStrength = bindUniform(u.uStrength, 0.35);
    const uSoftness = bindUniform(u.uSoftness, 2.2);
    const uDust = bindUniform(u.uDust, 0.5);
    const uSeed = bindUniform(u.uSeed, 0);
    const uColor = bindUniform(u.uColor, new THREE.Color('#ffdf9e'));

    const beamFactor = Fn(() => {
      const v = normalize(cameraPosition.sub(positionWorld));
      const axis = normalize(modelWorldMatrix.mul(vec4(0.0, 1.0, 0.0, 0.0)).xyz);
      const vPerp = v.sub(axis.mul(dot(v, axis)));
      const len = length(vPerp);
      const facing = abs(dot(normalize(normalWorld), vPerp.div(max(len, float(1e-3)))));
      const soft = pow(facing, uSoftness).mul(smoothstep(float(0.02), float(0.30), len));
      const vAlong = uv().y;
      const along = smoothstep(float(0.0), float(0.10), vAlong).mul(pow(max(float(1.0).sub(vAlong), float(0.0)), float(0.9)));
      const nearFade = smoothstep(float(0.3), float(5.0), distance(cameraPosition, positionWorld));
      const shaft = uStrength.mul(1.35).mul(soft).mul(along).mul(nearFade).toVar();
      // As in the GLSL: stop before the noise where even its top could add no light that shows.
      Discard(shaft.mul(mix(float(1.0), float(2.365), uDust)).mul(max(uColor.r, max(uColor.g, uColor.b))).lessThan(0.001));
      const streak = sampleNoise3(vec3(positionWorld.x.mul(0.42), positionWorld.z.mul(0.42), uSeed.mul(7.0)).add(axis.mul(uTime.mul(0.02))));
      const motes = sampleNoise3(positionWorld.mul(1.45).add(vec3(uTime.mul(0.05), uTime.mul(-0.03), uTime.mul(0.04))));
      const air = mix(float(1.0), float(0.35).add(streak.mul(float(0.45).add(motes.mul(1.1))).mul(1.3)), uDust);
      return shaft.mul(air);
    });

    mat.colorNode = uColor;
    mat.opacityNode = beamFactor().mul(particleContact(0.85));
    bridgeShaderHandle(src, mat);
    return mat;
  };

  // -------------------------------------------------------------------------
  // 8b. Heichal window shafts and camera-facing motes from ambientAvodahFx.ts.
  // Dispatched by `material.userData.tsl.kind`, never by name or uniform guesses.
  // -------------------------------------------------------------------------
  type AvodahTsl = Record<string, THREE.IUniform | string | boolean | undefined>;
  const avodahMeta = (src: THREE.ShaderMaterial): AvodahTsl => (src.userData?.tsl ?? {}) as AvodahTsl;
  const avodahUniform = (src: THREE.ShaderMaterial, key: string, fallbackKey: string): THREE.IUniform | undefined => {
    const value = avodahMeta(src)[key];
    return (typeof value === 'object' ? value : undefined) ?? src.uniforms?.[fallbackKey];
  };

  /** Additive, depth-test-only shafts; the alpha falls off softly by facing, height and distance (as the GLSL). */
  const createAvodahSunbeamMaterial = (src: THREE.ShaderMaterial): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'avodah-sunbeams [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.side = src.side;
    mat.blending = THREE.AdditiveBlending;
    mat.forceSinglePass = true;
    mat.fog = false;
    const uTime = bindUniform(avodahUniform(src, 'uTime', 'uTime'), 0);
    const uStrength = bindUniform(avodahUniform(src, 'uStrength', 'uStrength'), 0.105);
    const uDay = bindUniform(avodahUniform(src, 'uDay', 'uDay'), 1);
    const uSoftness = bindUniform(avodahUniform(src, 'uSoftness', 'uSoftness'), 2.4);
    const uColor = bindUniform(avodahUniform(src, 'uColor', 'uColor'), new THREE.Color(1, 0.76, 0.41));
    const height = uv().y;
    const facing = abs(dot(normalize(normalView), normalize(positionView.negate())));
    const radial = pow(facing, uSoftness);
    const along = smoothstep(float(0), float(0.84), height).mul(float(1).sub(smoothstep(float(0.88), float(1), height)));
    const dust = float(0.94).add(float(0.06).mul(sin(height.mul(37).add(uTime.mul(0.38)))));
    const fade = smoothstep(float(0.1), float(1.2), length(positionView));
    mat.colorNode = uColor;
    mat.opacityNode = float(0.5).mul(uStrength).mul(uDay).mul(radial).mul(along).mul(dust).mul(fade);
    bridgeShaderHandle(src, mat);
    return mat;
  };

  /** Camera-facing quads per instance: centre, width, height and alpha come from the instance matrix (as the GLSL). */
  const createAvodahMotesMaterial = (src: THREE.ShaderMaterial): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'avodah-motes [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.side = src.side;
    // Glows add light; Ketores smoke keeps the normal blending of its GLSL source.
    mat.blending = src.blending;
    mat.fog = false;
    const uColor = bindUniform(avodahUniform(src, 'uColor', 'tint'), new THREE.Color(1, 1, 1));
    const uOpacity = bindUniform(avodahUniform(src, 'uOpacity', 'strength'), 0.5);
    const matrix = instanceMatrix();
    const center = modelViewMatrix.mul(vec4(matrix.mul(vec4(0, 0, 0, 1)).xyz, 1));
    const size = vec2(matrix.mul(vec4(1, 0, 0, 0)).x, matrix.mul(vec4(0, 1, 0, 0)).y);
    const seen = vec4(center.xy.add(positionGeometry.xy.mul(size)), center.z, center.w);
    mat.vertexNode = cameraProjectionMatrix.mul(seen);
    const alpha = varying(matrix.mul(vec4(0, 0, 1, 0)).z.mul(smoothstep(float(0.04), float(0.32), center.z.negate())));
    const offset = uv().mul(2).sub(1);
    const r2 = dot(offset, offset);
    const falloff = exp(r2.mul(-4)).mul(float(1).sub(smoothstep(float(0.6), float(1), r2)));
    mat.colorNode = uColor;
    mat.opacityNode = uOpacity.mul(alpha).mul(falloff);
    bridgeShaderHandle(src, mat);
    return mat;
  };

  // -------------------------------------------------------------------------
  // 9. Altar Fire Soot, Flames, Sparks & Smoke Pillar
  // -------------------------------------------------------------------------
  const createSootMaterial = (src: THREE.ShaderMaterial): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'soot [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -2;
    mat.polygonOffsetUnits = -4;
    if (src.blending === THREE.CustomBlending) {
      mat.blending = THREE.CustomBlending;
      mat.blendEquation = src.blendEquation;
      mat.blendSrc = src.blendSrc;
      mat.blendDst = src.blendDst;
      mat.blendSrcAlpha = THREE.OneFactor;
      mat.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    }
    const sootTex = src.uniforms.uSoot?.value as THREE.Texture | undefined;
    // CircleGeometry UVs already cover the soot disk, with Z reversed by rotateX.
    const soot = sootTex ? texture(sootTex, vec2(uv().x, float(1).sub(uv().y))) : vec4(0.04, 0.03, 0.025, 0.65);
    mat.colorNode = src.blending === THREE.CustomBlending ? vec4(soot.rgb.mul(soot.a), soot.a) : soot;
    bridgeShaderHandle(src, mat);
    return mat;
  };

  // Quads use positionGeometry for their original card coordinates, even after
  // positionNode has moved positionLocal to the particle's animated position.
  const modelScale = length(modelWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz);
  const billboard = (center: Node<'vec3'>, size: Node<'vec2'>) => {
    const offset = positionGeometry.xy.mul(size).mul(modelScale);
    const world = cameraWorldMatrix.mul(vec4(offset, 0, 0));
    return center.add(modelWorldMatrixInverse.mul(world).xyz);
  };
  const upright = (eye: Node<'vec3'>) => select(
    length(eye.xz).greaterThan(1e-6),
    vec3(eye.z, 0, eye.x.negate()).div(max(length(eye.xz), 1e-6)),
    vec3(1, 0, 0),
  );

  /** Corner of a flame slice, fitted to the cylinder that the fragments keep. See FLAME_VERTEX in shaders.ts. */
  const flameCard = (dir: Node<'vec3'>, up: Node<'vec3'>, slice: Node<'float'>) => {
    const tilt = abs(dir.y);
    const gap = max(abs(slice).mul(up.y).sub(tilt), 0).mul(1.75);
    const halfWide = sqrt(max(float(1.46).sub(gap.mul(gap)), 0)).div(1.75);
    const tall = select(positionGeometry.y.greaterThan(0), float(1.66), float(1.30)).mul(up.y).add(tilt.mul(1.21)).div(1.75);
    return positionGeometry.xy.mul(vec2(halfWide, min(tall, 1)));
  };

  const createAltarFlameMaterial = (src: THREE.ShaderMaterial, hasSparks = false): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'altar-flames [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;
    const time = bindUniform(src.uniforms.uTime, 0);
    const intensity = bindUniform(src.uniforms.uIntensity, 1);
    const seed = bindUniform(src.uniforms.uSeed, 0);
    const depth = bindUniform(src.uniforms.uSliceDepth, 2.8 / 34);
    const centre = vec3(0, 1.3, 0);
    const aSlice = attribute('aSlice', 'float');

    /** Sparks share the draw, so with them only the fragments of the slices may be dropped. */
    const evalFlameVolume = (p: Node<'vec3'>, isSlice?: Node<'bool'>) => {
      const drop = (empty: Node<'bool'>) => Discard(isSlice ? isSlice.and(empty) : empty);
      // The density is 0 at these bounds, so drop the fragment before any noise is read.
      drop(p.y.lessThanEqual(0.02).or(p.y.greaterThan(2.95)).or(dot(p.xz, p.xz).greaterThan(1.45)));
      const eyeObj = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz;
      const along = normalize(p.sub(eyeObj));
      const drift = vec3(p.x, p.y.mul(0.72).sub(time.mul(1.35)), p.z).mul(1.55).add(seed);
      const roll = sampleNoise3Pair(drift).sub(0.5);
      const xz = p.xz.add(roll.mul(p.y.mul(0.42).add(0.1)));
      const warped = vec3(xz.x, p.y, xz.y);
      // Anti-comb projection along the line of sight so fine licks bridge across slices.
      const f = warped.sub(along.mul(dot(warped.sub(centre), along).mul(0.8)));
      const radius = length(xz).mul(p.y.mul(0.2).add(1));
      drop(radius.greaterThanEqual(1));
      const tongue = smoothstep(0.12, 0.88, sampleNoise2(f.xz.mul(3.1).add(vec2(0.42, -0.33).mul(time)).add(seed)));
      const top = mix(float(0.75), float(2.35), exp(radius.mul(radius).mul(-2))).mul(tongue.mul(0.8).add(0.55));
      const h = p.y.div(top);
      drop(h.greaterThan(1.75));
      const lick = vec3(f.x.mul(3.3).add(roll.x.mul(1.6)), f.y.mul(1.45).sub(time.mul(2.35)), f.z.mul(3.3).add(roll.y.mul(1.6))).add(seed.mul(1.7));
      const fine = sampleNoise3(lick.mul(vec3(2.3, 1.7, 2.3)).add(vec3(0, time.mul(-1.3), 4.1)));
      const tear = sampleNoise3(lick).mul(0.48)
        .add(fine.mul(0.33))
        .add(sampleNoise3(lick.mul(vec3(4.9, 3.1, 4.9)).add(vec3(9.2, time.mul(-2.1), 0.0))).mul(0.19));
      const baseThin = mix(float(0.42), float(1.0), smoothstep(0.45, 1.05, p.y));
      const inBounds = step(float(0.0), p.y)
        .mul(step(p.y, float(2.95)))
        .mul(step(dot(p.xz, p.xz), float(1.45)))
        .mul(step(radius, float(1.05)))
        .mul(step(h, float(1.75)));
      const rawDensity = tear.mul(2.5).sub(0.66).sub(h.mul(0.92))
        .mul(float(1).sub(smoothstep(0.55, 1, radius))).mul(smoothstep(0.02, 0.28, p.y))
        .mul(baseThin);
      const density = rawDensity.mul(inBounds).mul(step(float(0.004), rawDensity));
      const heat = clamp(
        density.mul(2.4).mul(float(1.15).sub(h.mul(0.5))).mul(float(1.10).sub(radius.mul(0.40))).add(fine.sub(0.5).mul(0.24)),
        0,
        1,
      );
      let col: Node<'vec3'> = mix(vec3(0.62, 0.032, 0.002), vec3(1.55, 0.24, 0.014), smoothstep(0.00, 0.20, heat));
      col = mix(col, vec3(3.0, 0.88, 0.09), smoothstep(0.14, 0.46, heat));
      col = mix(col, vec3(4.6, 1.85, 0.34), smoothstep(0.38, 0.82, heat));
      col = mix(col, vec3(5.6, 3.6, 1.45), smoothstep(0.76, 1.00, heat));
      // Smoke begins inside the last red wisps.
      col = col.mul(float(1.0).sub(smoothstep(0.70, 1.45, h).mul(0.45)));
      const thick = smoothstep(0, 0.14, density).mul(depth).mul(3.6).mul(mix(float(0.40), float(1.0), smoothstep(0.55, 1.25, p.y)));
      const alpha = float(1).sub(exp(thick.negate())).mul(clamp(intensity, 0, 1));
      drop(alpha.lessThan(0.004));
      return { col, alpha };
    };

    if (hasSparks) {
      mat.blending = THREE.CustomBlending;
      mat.blendSrc = THREE.OneFactor;
      mat.blendDst = THREE.OneMinusSrcAlphaFactor;
      mat.blendSrcAlpha = THREE.OneFactor;
      mat.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
      const uRadius = bindUniform(src.uniforms.uRadius, 1.0);
      const uRise = bindUniform(src.uniforms.uRise, 4.2);
      const uSize = bindUniform(src.uniforms.uSize, 0.012);
      const isSpark = attribute('aIsSpark', 'float');
      const aSeed = attribute('aSeed', 'vec4');
      const cycle = time.div(mix(float(1.5), float(3.4), aSeed.x)).add(aSeed.y);
      const life = fract(cycle);

      mat.positionNode = Fn(() => {
        const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz.sub(centre);
        const dir = select(length(eye).greaterThan(1e-6), eye.div(max(length(eye), 1e-6)), vec3(0, 0, 1));
        const right = upright(dir);
        const up = cross(dir, right);
        const card = flameCard(dir, up, aSlice);
        const flamePos = select(
          aSlice.greaterThan(999.0),
          vec3(0, 0, 0),
          centre.add(dir.mul(aSlice).add(right.mul(card.x)).add(up.mul(card.y)).mul(1.75)),
        );
        const k = floor(cycle);
        const angle = fract(aSeed.z.add(k.mul(0.618034))).mul(2 * Math.PI);
        const rad = sqrt(fract(aSeed.w.add(k.mul(0.754878)))).mul(uRadius).mul(0.75).mul(float(1).sub(life.mul(0.4)));
        const curl = uRadius.mul(0.32).mul(life);
        const height = uRise.mul(aSeed.w.mul(0.55).add(0.45)).mul(float(1).sub(pow(max(float(1).sub(life), float(0.0001)), 1.7)));
        const spCenter = vec3(
          cos(angle).mul(rad).add(sin(life.mul(9).add(aSeed.x.mul(40))).mul(curl)),
          uRadius.mul(0.25).add(height),
          sin(angle).mul(rad).add(cos(life.mul(7).add(aSeed.y.mul(40))).mul(curl)),
        );
        const spSize = uSize.mul(aSeed.y.mul(aSeed.y).mul(0.9).add(0.35)).mul(float(1).sub(life.mul(0.6))).mul(0.5);
        const sparkPos = billboard(spCenter, vec2(spSize, spSize.mul(1.9)));
        return select(isSpark.greaterThan(0.5), sparkPos, flamePos);
      })();

      mat.colorNode = Fn(() => {
        const { col, alpha } = evalFlameVolume(positionLocal, isSpark.lessThanEqual(0.5));
        const flameCol = vec4(col.mul(max(intensity, 1)).mul(alpha), alpha).mul(particleContact(0.18));

        const spUv = positionGeometry.xy.mul(0.5);
        const spFade = float(1).sub(smoothstep(0.1, 0.5, length(spUv)))
          .mul(smoothstep(0, 0.08, life)).mul(float(1).sub(smoothstep(0.55, 1, life)));
        const spCol = mix(vec3(1, 0.42, 0.10), vec3(1, 0.12, 0.015), life).mul(spFade.mul(4).mul(intensity));
        return select(isSpark.greaterThan(0.5), vec4(spCol, float(0)), flameCol);
      })();

      bridgeShaderHandle(src, mat);
      return mat;
    }

    mat.positionNode = Fn(() => {
      const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz.sub(centre);
      const dir = select(length(eye).greaterThan(1e-6), eye.div(max(length(eye), 1e-6)), vec3(0, 0, 1));
      const right = upright(dir);
      const up = cross(dir, right);
      const card = flameCard(dir, up, aSlice);
      return centre.add(dir.mul(aSlice).add(right.mul(card.x)).add(up.mul(card.y)).mul(1.75));
    })();

    mat.colorNode = Fn(() => {
      const { col, alpha } = evalFlameVolume(positionLocal);
      // Beer-Lambert transmittance keeps the 16- and 34-slice quality modes consistent.
      return vec4(col.mul(max(intensity, 1)), alpha.mul(particleContact(0.18)));
    })();

    bridgeShaderHandle(src, mat);
    return mat;
  };

  const createSparkMaterial = (src: THREE.ShaderMaterial): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'sparks [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.blending = THREE.AdditiveBlending;

    const uTime = bindUniform(src.uniforms.uTime, 0);
    const uIntensity = bindUniform(src.uniforms.uIntensity, 1);
    const uRadius = bindUniform(src.uniforms.uRadius, 1.0);
    const uRise = bindUniform(src.uniforms.uRise, 4.2);
    const uSize = bindUniform(src.uniforms.uSize, 0.012);

    const seed = attribute('aSeed', 'vec4');
    const cycle = uTime.div(mix(float(1.5), float(3.4), seed.x)).add(seed.y);
    const life = fract(cycle);
    mat.positionNode = Fn(() => {
      const k = floor(cycle);
      const angle = fract(seed.z.add(k.mul(0.618034))).mul(2 * Math.PI);
      const rad = sqrt(fract(seed.w.add(k.mul(0.754878)))).mul(uRadius).mul(0.75).mul(float(1).sub(life.mul(0.4)));
      const curl = uRadius.mul(0.32).mul(life);
      const height = uRise.mul(seed.w.mul(0.55).add(0.45)).mul(float(1).sub(pow(max(float(1).sub(life), float(0.0001)), 1.7)));
      const center = vec3(
        cos(angle).mul(rad).add(sin(life.mul(9).add(seed.x.mul(40))).mul(curl)),
        uRadius.mul(0.25).add(height),
        sin(angle).mul(rad).add(cos(life.mul(7).add(seed.y.mul(40))).mul(curl)),
      );
      const size = uSize.mul(seed.y.mul(seed.y).mul(0.9).add(0.35)).mul(float(1).sub(life.mul(0.6)));
      return billboard(center, vec2(size, size.mul(1.9)));
    })();
    mat.colorNode = mix(vec3(1, 0.42, 0.10), vec3(1, 0.12, 0.015), life).mul(uIntensity).mul(4);
    mat.opacityNode = float(1).sub(smoothstep(0.1, 0.5, length(positionGeometry.xy)))
      .mul(smoothstep(0, 0.08, life)).mul(float(1).sub(smoothstep(0.55, 1, life)));
    bridgeShaderHandle(src, mat);
    return mat;
  };

  const createSmokePillarMaterial = (src: THREE.ShaderMaterial): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'altar-smoke-pillar [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;
    if (src.blending === THREE.CustomBlending) {
      mat.blending = THREE.CustomBlending;
      mat.blendEquation = src.blendEquation;
      mat.blendSrc = src.blendSrc;
      mat.blendDst = src.blendDst;
      mat.blendSrcAlpha = THREE.OneFactor;
      mat.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    }

    const u = src.uniforms;
    const uTime = bindUniform(u.uTime, 0);
    const uIntensity = bindUniform(u.uIntensity, 1);
    const uHeight = bindUniform(u.uHeight, 85);
    const uHalfWidth = bindUniform(u.uHalfWidth, 2.2);
    const uRise = bindUniform(u.uRise, 2.1);
    const uDensity = bindUniform(u.uDensity, 0.95);
    const uTint = bindUniform(u.uTint, new THREE.Color(0.96, 0.92, 0.84));
    const uFireGlow = bindUniform(u.uFireGlow, new THREE.Color(1.5, 0.55, 0.1));
    const uAmbient = bindUniform(u.uAmbient, new THREE.Color(0.5, 0.55, 0.65));

    const r0 = bindUniform(u.uRadius0, 0.75);
    const r1 = bindUniform(u.uRadius1, 1.75);
    const sun = bindUniform(u.uSunDirection, new THREE.Vector3(0, 1, 0));
    const radiance = bindUniform(u.uSunRadiance, new THREE.Color(1, 1, 1));
    const eye = cameraPosition.sub(modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz);
    const right = upright(eye);
    const toCam = normalize(vec3(eye.x, 0, eye.z).add(vec3(0, 0, 1e-4)));
    // Narrow each row of the card to the billows of the row above it. See SMOKE_VERTEX in shaders.ts.
    const reach = mix(r0, r1, pow(min(positionGeometry.y.add(0.05), 1), 0.65)).mul(1.24);
    const across = positionGeometry.x.mul(min(reach.div(uHalfWidth), 1));
    const smokeX = varying(across.mul(2));
    mat.positionNode = Fn(() => {
      // Keep the pillar world-vertical, rotating only the width toward the camera.
      const width = right.mul(across).mul(uHalfWidth).mul(2);
      const drift = weatherWind.mul(smoothstep(0.55, 1, positionGeometry.y));
      const delta = width.add(vec3(drift.x, positionGeometry.y.mul(uHeight), drift.y));
      return modelWorldMatrixInverse.mul(vec4(delta, 0)).xyz;
    })();

    // Match Pass #33 rotated decorrelated 3-octave billowing smoke heap(q).
    const heap = (q: Node<'vec3'>) => {
      const q2 = vec3(
        q.x.mul(1.73).sub(q.z.mul(1.29)),
        q.y.mul(2.31).add(3.7),
        q.z.mul(1.67).add(q.x.mul(1.13)),
      ).add(vec3(5.1, 1.9, 8.3));
      return sampleNoise3(q.mul(vec3(1.0, 0.86, 1.0))).mul(0.56)
        .add(sampleNoise3(q2).mul(0.30))
        .add(sampleNoise3(q.mul(vec3(3.47, 2.83, 3.19)).add(vec3(2.4, 7.1, 4.6))).mul(0.14));
    };

    mat.colorNode = Fn(() => {
      const y = uv().y.mul(uHeight);
      const x = smokeX.mul(uHalfWidth);
      const radius = mix(r0, r1, pow(max(uv().y, 1e-5), 0.65));
      const scroll = y.sub(uTime.mul(uRise));
      const side = select(x.lessThan(0), float(-7.3), float(7.3));
      const edge = sampleNoise3(vec3(side, scroll.div(r1), uTime.mul(0.065))).mul(0.62)
        .add(sampleNoise3(vec3(side.mul(1.91), scroll.div(r1.mul(0.37)).add(11.3), uTime.mul(0.117))).mul(0.38));
      const nx = x.div(radius.mul(edge.mul(0.60).add(0.64)));
      const rim = max(float(1).sub(nx.mul(nx)), 0);
      const nz = sqrt(rim);
      const ends = smoothstep(0, 1, y.div(r0.mul(7))).mul(float(1).sub(smoothstep(0.62, 1, uv().y)));
      const cover = ends.mul(uDensity).mul(mix(float(1), float(0.6), uv().y)).mul(min(uIntensity, 1));
      // The most that the noise below could leave here. At the rim and beyond it this is 0.
      Discard(cover.mul(smoothstep(0, 0.90, rim.mul(1.5))).lessThan(0.004));
      const q = vec3(x, scroll, nz.mul(radius)).div(r1).mul(1.7).add(vec3(0, 0, uTime.mul(0.09)));
      const big = heap(q);
      const dx = heap(q.add(vec3(0.24, 0, 0))).sub(big);
      const dy = heap(q.add(vec3(0, 0.24, 0))).sub(big);
      const fine = sampleNoise3(q.mul(vec3(2.93, 2.67, 3.07)).add(big.mul(2.4)).add(vec3(1.7, 0, 3.1))).mul(0.62)
        .add(sampleNoise3(q.mul(vec3(6.47, 5.83, 6.91)).add(big.mul(3.1)).sub(vec3(0, uTime.mul(0.183), 0))).mul(0.38));
      const normal = normalize(right.mul(nx.sub(dx.mul(3.4))).add(toCam.mul(nz.add(0.20))).sub(vec3(0, dy.mul(3.4), 0)));
      const open = mix(float(0.58), float(1.08), smoothstep(0.24, 0.72, big.mul(0.68).add(fine.mul(0.32))));
      const lit = smoothstep(-0.60, 1.0, dot(normal, sun)).mul(open);
      const viewDir = normalize(positionWorld.sub(cameraPosition).add(vec3(0, 0, 1e-6)));
      const cosSun = dot(viewDir, sun);
      const hgFwd = float(0.6156).div(float(12.56637).mul(pow(max(float(1.3844).sub(cosSun.mul(1.24)), 0.05), 1.5)));
      const through = pow(max(dot(viewDir, sun), 1e-5), 5.0).mul(0.6).add(min(hgFwd.mul(0.55), float(1.4))).mul(float(1).sub(rim.mul(0.75)));
      const ambLum = dot(uAmbient, vec3(0.2126, 0.7152, 0.0722));
      const sunLum = dot(radiance, vec3(0.2126, 0.7152, 0.0722));
      const nightPlume = float(1).sub(smoothstep(0.35, 1.15, ambLum.add(sunLum)));
      const upperNightFade = mix(float(1), mix(float(1), float(0.34), smoothstep(0.18, 0.82, uv().y)), nightPlume);
      const fire = uFireGlow.mul(exp(y.div(r0.mul(4.0)).negate())).mul(float(0.70).sub(normal.y.mul(0.50))).mul(uIntensity);
      const light = uAmbient.mul(normal.y.mul(0.25).add(0.70)).mul(open)
        .add(radiance.mul(0.3183).mul(lit.mul(0.52).add(through.mul(0.50))))
        .mul(upperNightFade)
        .add(fire);
      const body = smoothstep(0, 0.90, rim.mul(fine.mul(0.90).add(0.50)))
        .mul(smoothstep(0.08, 0.60, big.mul(0.62).add(fine.mul(0.46))));
      const nightAlphaFade = mix(float(1), mix(float(1), float(0.65), smoothstep(0.28, 0.86, uv().y)), nightPlume);
      const solid = clamp(body.mul(cover).mul(nightAlphaFade), 0, 0.94);
      Discard(solid.lessThan(0.004));
      const alpha = solid.mul(particleContact(0.45));
      return src.blending === THREE.CustomBlending
        ? vec4(uTint.mul(light).mul(alpha), alpha)
        : vec4(uTint.mul(light), alpha);
    })();

    bridgeShaderHandle(src, mat);
    return mat;
  };

  // -------------------------------------------------------------------------
  // 10. Ketores Incense Wisps & Motes
  // -------------------------------------------------------------------------
  const createKetoresWispMaterial = (src: THREE.ShaderMaterial): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'ketores-wisps [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;

    const uTime = bindUniform(src.uniforms.uTime, 0);
    const uIntensity = bindUniform(src.uniforms.uIntensity, 1);
    const uGlow = bindUniform(src.uniforms.uGlow, new THREE.Color(0.85, 0.72, 0.52));

    const lean = bindUniform(src.uniforms.uLean, 0.4);
    mat.positionNode = Fn(() => {
      const off = attribute('aOffset', 'vec3');
      const shape = attribute('aShape', 'vec3');
      const base = modelWorldMatrix.mul(vec4(off, 1)).xyz;
      const eye = normalize(cameraPosition.sub(base).add(vec3(0, 0, 1e-6)));
      const right = upright(eye);
      const up = normalize(mix(vec3(0, 1, 0), cross(eye, right), lean.mul(smoothstep(0.45, 0.98, abs(eye.y)))));
      const delta = right.mul(positionGeometry.x).mul(shape.x).add(up.mul(positionGeometry.y).mul(shape.y));
      return off.add(modelWorldMatrixInverse.mul(vec4(delta.mul(modelScale), 0)).xyz);
    })();

    const sun = bindUniform(src.uniforms.uSunDirection, new THREE.Vector3(0, 1, 0));
    const wispDensity = Fn(() => {
      const y = uv().y;
      const x = uv().x.mul(2).sub(1);
      const seed = attribute('aShape', 'vec3').z.mul(13.1);
      const t = uTime.mul(0.3);
      const loose = smoothstep(0.10, 0.92, y);
      const sway = sampleNoise2(vec2(y.mul(2.5).sub(t.mul(1.6)), seed)).sub(0.5).mul(0.95)
        .add(sampleNoise2(vec2(y.mul(6.2).sub(t.mul(3.1)), seed.add(9))).sub(0.5).mul(0.26));
      const offset = x.sub(sway.mul(loose));
      const veil = offset.div(loose.mul(0.465).add(0.035));
      const staff = offset.div(loose.mul(0.0355).add(0.0085));
      const staffCore = exp(staff.mul(staff).negate()).mul(float(1).sub(smoothstep(0.08, 0.62, y)));
      let density: Node<'float'> = exp(veil.mul(veil).negate()).mul(0.18).add(staffCore.mul(0.52));
      for (let i = 0; i < 3; i++) {
        const swing = sampleNoise2(vec2(y.mul(4.2 + i * 1.7).sub(t.mul(2.3 + i * 0.6)), seed.add(i * 5.3))).sub(0.5);
        const delta = offset.sub(swing.mul(loose.mul(0.78).add(smoothstep(0, 0.12, y).mul(0.07))));
        const d = delta.div(loose.mul(0.075 + i * 0.05).add(0.01));
        density = density.add(exp(d.mul(d).negate()).mul(float(0.85).sub(loose.mul(0.55))).mul(0.62));
      }
      const grain = sampleNoise3(vec3(x.mul(5.2).add(sway.mul(2)), y.mul(8.4).sub(t.mul(4.2)), seed.add(t.mul(0.5))));
      const fade = smoothstep(0, 0.03, y).mul(float(1).sub(smoothstep(0.5, 1, y)))
        .mul(float(1).sub(smoothstep(0.7, 1, abs(x)))).mul(smoothstep(0.08, 0.7, grain.add(staffCore.mul(0.22))));
      const opacity = float(1).sub(exp(density.mul(fade).mul(uIntensity).negate()));
      return opacity.mul(0.48).mul(smoothstep(0.35, 1.5, distance(cameraPosition, positionWorld)));
    });

    const forward = pow(max(dot(normalize(positionWorld.sub(cameraPosition)), sun), 0), 4);
    mat.colorNode = uGlow.mul(forward.mul(0.85).add(0.82));
    mat.opacityNode = wispDensity().mul(particleContact(0.32));
    bridgeShaderHandle(src, mat);
    return mat;
  };

  const createKetoresMoteMaterial = (src: THREE.ShaderMaterial): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'ketores-motes [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.blending = THREE.AdditiveBlending;

    const uTime = bindUniform(src.uniforms.uTime, 0);
    const uIntensity = bindUniform(src.uniforms.uIntensity, 1);
    const uGlow = bindUniform(src.uniforms.uGlow, new THREE.Color(0.95, 0.80, 0.54));
    const uHeight = bindUniform(src.uniforms.uHeight, 3.0);

    const seed = attribute('aSeed', 'vec4');
    const life = fract(uTime.div(seed.x.mul(8).add(9)).add(seed.y));
    mat.positionNode = Fn(() => {
      const angle = seed.z.mul(2 * Math.PI).add(life.mul(2.4));
      const rad = life.mul(0.34).add(0.03).mul(seed.w);
      return billboard(vec3(cos(angle).mul(rad), life.mul(uHeight).mul(0.8), sin(angle).mul(rad)), vec2(0.011));
    })();
    const twinkle = sin(uTime.mul(seed.w.mul(2.5).add(1.5)).add(seed.x.mul(50))).mul(0.5).add(0.5);
    const fade = smoothstep(0, 0.1, life).mul(float(1).sub(smoothstep(0.6, 1, life))).mul(twinkle);
    const d = float(1).sub(smoothstep(0, 0.5, length(positionGeometry.xy)));
    mat.colorNode = uGlow.mul(uIntensity).mul(2.2);
    mat.opacityNode = d.mul(d).mul(fade);
    bridgeShaderHandle(src, mat);
    return mat;
  };

  // -------------------------------------------------------------------------
  // 11. Menorah Oil Flame & Halo
  // -------------------------------------------------------------------------
  const createMenorahFlameMaterial = (src: THREE.ShaderMaterial, mesh: THREE.Mesh): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'menorah-flame-body [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.blending = THREE.AdditiveBlending;

    const uTime = bindUniform(src.uniforms.uTime, 0);
    const uIntensity = bindUniform(src.uniforms.uIntensity, 1);
    const matrix = mesh instanceof THREE.InstancedMesh ? instanceMatrix() : null;
    const uSeed = mesh.geometry.hasAttribute('aSeed') ? attribute('aSeed', 'float') : bindUniform(src.uniforms.uSeed, 1);
    const uTilt = mesh.geometry.hasAttribute('aTilt') ? attribute('aTilt', 'vec2') : bindUniform(src.uniforms.uTilt, new THREE.Vector2());

    mat.positionNode = Fn(() => {
      const t = uTime.add(uSeed.mul(31.7));
      const stretch = float(1.0).add(sin(t.mul(8.1)).mul(0.07)).add(sin(t.mul(13.3).add(1.0)).mul(0.05));
      const bend = positionGeometry.y.mul(positionGeometry.y);
      const dx = bend.mul(uTilt.x.add(sin(t.mul(3.1)).mul(0.055)).add(sin(t.mul(7.7).add(positionGeometry.y.mul(4.0))).mul(0.03)));
      const dz = bend.mul(uTilt.y.add(sin(t.mul(2.6).add(2.0)).mul(0.055)).add(sin(t.mul(6.9).add(positionGeometry.y.mul(4.0))).mul(0.03)));
      const deformed = vec3(positionGeometry.x.add(dx), positionGeometry.y.mul(stretch), positionGeometry.z.add(dz));
      return matrix ? matrix.mul(vec4(deformed, 1)).xyz : deformed;
    })();

    mat.colorNode = Fn(() => {
      const y = positionGeometry.y;
      const viewDir = normalize(modelViewMatrix.mul(vec4(positionLocal, 1.0)).xyz.negate());
      const facing = abs(dot(normalize(normalView), viewDir));
      const core = smoothstep(float(0.15), float(0.95), facing);
      const heat = core.mul(smoothstep(float(0.08), float(0.44), y)).mul(float(1.0).sub(smoothstep(float(0.50), float(1.0), y).mul(0.50)));
      let col: Node<'vec3'> = mix(vec3(1.5, 0.27, 0.018), vec3(2.6, 0.82, 0.075), smoothstep(float(0.02), float(0.42), heat));
      col = mix(col, vec3(3.9, 1.70, 0.29), smoothstep(float(0.36), float(0.92), heat));
      col = mix(col, vec3(0.62, 0.17, 0.025), core.mul(float(1.0).sub(smoothstep(float(0.06), float(0.30), y))).mul(0.85));
      col = mix(col, vec3(0.09, 0.20, 0.95), float(1.0).sub(core).mul(float(1.0).sub(smoothstep(float(0.02), float(0.20), y))).mul(0.80));
      return col.mul(max(uIntensity, float(1.0)));
    })();

    mat.opacityNode = Fn(() => {
      const y = positionGeometry.y;
      const viewDir = normalize(modelViewMatrix.mul(vec4(positionLocal, 1.0)).xyz.negate());
      const facing = abs(dot(normalize(normalView), viewDir));
      const alpha = smoothstep(float(0.0), float(0.46), facing)
        .mul(mix(float(0.30), float(1.0), smoothstep(float(0.04), float(0.36), y)))
        .mul(float(1.0).sub(smoothstep(float(0.78), float(1.0), y).mul(0.60)))
        .mul(min(uIntensity, float(1.0)));
      return clamp(alpha, float(0.0), float(1.0));
    })();

    bridgeShaderHandle(src, mat);
    return mat;
  };

  const createMenorahHaloMaterial = (src: THREE.ShaderMaterial, mesh: THREE.Mesh): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'menorah-halo [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.blending = THREE.AdditiveBlending;

    const uIntensity = bindUniform(src.uniforms.uIntensity, 1);
    const phase = mesh.geometry.hasAttribute('aSeed') ? attribute('aSeed', 'float').mul(12.9898) : null;
    const time = bindUniform(src.uniforms.uTime, 0);
    const uFlicker = phase
      ? sin(time.mul(7.3).add(phase)).mul(0.06)
        .add(sin(time.mul(13.7).add(phase.mul(1.7))).mul(0.036))
        .add(sin(time.mul(23.1).add(phase.mul(2.3))).mul(0.024)).add(1)
      : bindUniform(src.uniforms.uFlicker, 1);
    const uGlow = bindUniform(src.uniforms.uGlow, 1);
    const uSize = bindUniform(src.uniforms.uSize, 5.5);

    const matrix = mesh instanceof THREE.InstancedMesh ? instanceMatrix() : null;
    mat.positionNode = Fn(() => {
      const center = vec3(0, 0.5, 0);
      if (!matrix) return billboard(center, vec2(uSize));
      const size = length(matrix.mul(vec4(0, 1, 0, 0)).xyz).mul(uSize);
      return billboard(matrix.mul(vec4(center, 1)).xyz, vec2(size));
    })();

    mat.colorNode = Fn(() => {
      const r = length(positionGeometry.xy.mul(2.0));
      const fall = exp(r.mul(r).mul(-11.0)).mul(0.20).add(exp(r.mul(-3.6)).mul(0.085))
        .mul(float(1.0).sub(smoothstep(float(0.6), float(1.0), r)));
      return vec3(1.0, 0.46, 0.11).mul(fall).mul(uIntensity).mul(uFlicker).mul(uGlow);
    })();
    mat.opacityNode = Fn(() => {
      const r = length(positionGeometry.xy.mul(2.0));
      return float(1.0).sub(smoothstep(float(0.5), float(1.0), r));
    })();

    bridgeShaderHandle(src, mat);
    return mat;
  };

  // -------------------------------------------------------------------------
  // 12. Keilim 3D Studio Rotunda Dome & Gallery Floor
  // -------------------------------------------------------------------------
  const createKeilimStudioDomeMaterial = (src: THREE.ShaderMaterial): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'keilim-studio-dome [TSL]';
    mat.side = THREE.BackSide;
    mat.depthWrite = false;
    mat.fog = false;

    mat.colorNode = Fn(() => {
      const dir = normalize(positionLocal);
      const h = clamp(dir.y, float(-1.0), float(1.0));
      const zenith = vec3(0.085, 0.088, 0.135);
      const midVault = vec3(0.185, 0.145, 0.115);
      const horizonGlow = vec3(0.36, 0.265, 0.165);
      const floorDark = vec3(0.075, 0.062, 0.052);
      const upper = mix(horizonGlow, mix(midVault, zenith, smoothstep(float(0.14), float(0.78), h)), smoothstep(float(0.0), float(0.36), h));
      const lower = mix(horizonGlow.mul(0.78), floorDark, smoothstep(float(0.0), float(0.28), h.negate()));
      let col: Node<'vec3'> = mix(lower, upper, smoothstep(float(-0.01), float(0.01), h));
      const dh = h.sub(0.10).mul(4.2);
      const halo = exp(dh.mul(dh).negate()).mul(0.18);
      col = col.add(vec3(0.92, 0.72, 0.36).mul(halo));
      const az = atan(dir.z, dir.x);
      const rib = smoothstep(float(0.88), float(1.0), abs(cos(az.mul(6.0))))
        .mul(smoothstep(float(0.05), float(0.55), h))
        .mul(0.045);
      // WebGL2 keilim-studio-dome writes sRGB directly (no output color-space chunk); convert to linear for TSL.
      const srgbCol = max(col.add(vec3(0.75, 0.62, 0.42).mul(rib)), vec3(0.0));
      return pow(srgbCol, vec3(2.2));
    })();

    bridgeShaderHandle(src, mat);
    return mat;
  };

  const createKeilimGalleryFloorMaterial = (src: THREE.ShaderMaterial): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'keilim-gallery-floor [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.fog = false;

    mat.colorNode = Fn(() => {
      const xz = positionLocal.xz;
      const r = length(xz);
      const gridCoord = xz.mul(0.65);
      const grid = abs(fract(gridCoord.sub(0.5)).sub(0.5)).div(max(fwidth(gridCoord), vec2(0.015)));
      const line = float(1.0).sub(min(min(grid.x, grid.y), float(1.0)));
      const ring1 = float(1).sub(smoothstep(0, 0.06, abs(r.sub(4.8))));
      const ring2 = float(1).sub(smoothstep(0, 0.08, abs(r.sub(11.2))));
      const pool = exp(r.mul(r).mul(-0.045));
      const baseStone = mix(vec3(0.10, 0.085, 0.072), vec3(0.24, 0.19, 0.135), pool);
      let col: Node<'vec3'> = mix(baseStone, vec3(0.45, 0.35, 0.21), line.mul(0.22).mul(float(0.4).add(pool.mul(0.6))));
      col = col.add(vec3(0.76, 0.60, 0.30).mul(ring1.mul(0.34).add(ring2.mul(0.18))));
      // WebGL2 keilim-gallery-floor writes sRGB directly; convert to linear for TSL output pipeline.
      return pow(max(col, vec3(0.0)), vec3(2.2));
    })();

    mat.opacityNode = Fn(() => {
      const r = length(positionLocal.xz);
      const fade = float(1.0).sub(smoothstep(float(5.5), float(34.0), r));
      return fade.mul(0.94);
    })();

    bridgeShaderHandle(src, mat);
    return mat;
  };

  // -------------------------------------------------------------------------
  // 13. Specialized PBR Hooks (Beaten Gold, Har HaBayis Cloth Dye, Fallback)
  // -------------------------------------------------------------------------
  const createBeatenGoldMaterial = (src: THREE.MeshStandardMaterial): MeshStandardNodeMaterial => {
    const mat = new MeshStandardNodeMaterial();
    copyStandardProps(src, mat);
    const { uMark, uDentMap } = effectUniforms(src);
    if (uMark && uDentMap) {
      // Match the v3 triplanar hammer map and its fine feather grooves.
      const mark = float(uMark.value as number);
      const tex = texture(uDentMap.value as THREE.Texture);
      const p = positionGeometry.mul(mark.div(12));
      const weights = max(abs(normalize(normalGeometry)).sub(0.2), vec3(0.001));
      const w = weights.div(dot(weights, vec3(1)));
      const a = tex.sample(p.yz), b = tex.sample(p.xz), c = tex.sample(p.xy);
      const wear = a.ba.mul(w.x).add(b.ba.mul(w.y)).add(c.ba.mul(w.z));
      const near = float(1).sub(smoothstep(0.25, 0.9, length(fwidth(positionGeometry)).mul(mark)));
      mat.colorNode = materialColor.mul(wear.x.mul(0.2).add(0.9));
      mat.roughnessNode = clamp(materialRoughness.add(wear.x.sub(0.5).mul(0.24))
        .add(wear.y.sub(0.5).mul(0.1).mul(near)).add(float(1).sub(vertexColor().g).mul(0.34))
        .add(float(1).sub(near).mul(0.1)), 0.14, 0.8);
      const blade = uv();
      const dentRaw = vec3(0, a.rg.sub(0.5)).mul(w.x).add(vec3(b.r.sub(0.5), 0, b.g.sub(0.5)).mul(w.y))
        .add(vec3(c.rg.sub(0.5), 0).mul(w.z)).div(1.45);
      const nObj = normalize(normalGeometry);
      const dent = dentRaw.sub(nObj.mul(dot(dentRaw, nObj)));
      const tilt = dent.mul(select(blade.x.lessThan(-0.5), float(0.018), float(0.085)));
      const barb = blade.y.mul(53).sub(abs(blade.x.mul(2).sub(5)).mul(8)).add(sin(blade.y.mul(19)).mul(0.8));
      const thin = float(1).sub(smoothstep(0.7, 2.4, fwidth(barb)));
      const axis = normalize(dFdx(positionGeometry).mul(dFdy(blade.y)).sub(dFdy(positionGeometry).mul(dFdx(blade.y))).add(1e-9));
      const feather = tilt.mul(0.5).add(axis.mul(cos(barb.mul(3.14159))).mul(0.026).mul(thin));
      const offset = select(blade.x.greaterThan(1.5), feather, tilt);
      mat.normalNode = normalize(normalViewGeometry.sub(modelNormalMatrix.mul(offset).mul(near)));
      return mat;
    }
    mat.colorNode = Fn(() => {
      const hammer = sampleNoise3(positionLocal.mul(28.0)).sub(0.5);
      return (convert(materialColor, 'vec4') as Node<'vec4'>).mul(vec4(vec3(hammer.mul(0.14).add(1)), 1));
    })();
    return mat;
  };

  const attachClothSheenModel = (
    mat: MeshStandardNodeMaterial,
    key: string,
    tint: Node<'vec3'>,
    strength: Node<'float'>,
  ): void => {
    const baseKey = mat.customProgramCacheKey.bind(mat);
    mat.customProgramCacheKey = () => key + '/' + baseKey();
    const setup = mat.setupLightingModel.bind(mat);
    mat.setupLightingModel = () => {
      const model = setup();
      const indirect = model.indirect.bind(model);
      model.indirect = (builder) => {
        indirect(builder);
        const { reflectedLight } = builder.context as {
          reflectedLight: Record<'directDiffuse' | 'indirectDiffuse' | 'indirectSpecular', Node<'vec3'>>;
        };
        const ndotv = saturate(dot(normalView, positionViewDirection));
        const rim = pow(float(1).sub(ndotv), 3.0);
        const lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        const fold = mix(float(0.88), float(1.0), smoothstep(0.08, 0.52, lum));
        reflectedLight.directDiffuse.mulAssign(fold);
        reflectedLight.indirectSpecular.addAssign(
          tint.mul(rim.mul(strength).mul(0.42)).mul(mix(vec3(0.45), max(diffuseColor.rgb, vec3(0.22)), 0.45)),
        );
      };
      return model;
    };
  };

  const attachSkinSSSModel = (
    mat: MeshStandardNodeMaterial,
    key: string,
    wrapAmount: number,
    bandWeight: number,
    extraWeight: number,
    mask?: Node<'float'>,
  ): void => {
    const baseKey = mat.customProgramCacheKey.bind(mat);
    mat.customProgramCacheKey = () => key + '/' + baseKey();
    const setup = mat.setupLightingModel.bind(mat);
    mat.setupLightingModel = () => {
      const model = setup();
      const direct = model.direct.bind(model);
      model.direct = (lightData, builder) => {
        direct(lightData, builder);
        const { lightDirection, lightColor, reflectedLight } = lightData as unknown as {
          lightDirection: Node<'vec3'>;
          lightColor: Node<'vec3'>;
          reflectedLight: Record<'directDiffuse' | 'indirectDiffuse' | 'indirectSpecular', Node<'vec3'>>;
        };
        const rawNL = dot(normalView, lightDirection);
        const dotNL = saturate(rawNL);
        const wrap = max(float(0), rawNL.add(wrapAmount).div(1 + wrapAmount));
        const band = smoothstep(-0.28, 0.05, rawNL).mul(float(1).sub(smoothstep(0.05, 0.38, rawNL)));
        const extra = max(float(0), wrap.sub(dotNL));
        const sss = vec3(0.92, 0.36, 0.20).mul(band.mul(bandWeight).add(extra.mul(extraWeight))).mul(1 / Math.PI);
        const gated = mask ? sss.mul(mask) : sss;
        reflectedLight.directDiffuse.addAssign(lightColor.mul(diffuseColor.rgb).mul(gated));
      };
      return model;
    };
  };

  const createHarHabayisClothMaterial = (src: THREE.MeshStandardMaterial, mesh: THREE.Mesh): MeshStandardNodeMaterial => {
    const mat = new MeshStandardNodeMaterial();
    copyStandardProps(src, mat);
    if (mesh instanceof THREE.InstancedMesh && mesh.instanceColor && mesh.geometry.hasAttribute('aDye')) {
      const hasTrim = mesh.geometry.hasAttribute('aTrimMask') && mesh.geometry.hasAttribute('aAltColor');
      mat.positionNode = Fn(() => {
        const baseTint = mix(vec3(1), instanceColor, attribute('aDye', 'float'));
        instanceColor.assign(
          hasTrim
            ? mix(baseTint, attribute('aAltColor', 'vec3'), attribute('aTrimMask', 'float'))
            : baseTint,
        );
        return positionLocal;
      })();
    }
    const lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    const sheenStr = mix(float(0.32), float(0.20), smoothstep(0.08, 0.45, lum));
    const sheenTint = mix(vec3(0.84, 0.86, 0.94), vec3(0.96, 0.92, 0.84), smoothstep(0.08, 0.45, lum));
    attachClothSheenModel(mat, 'har-habayis-cloth-dye', sheenTint, sheenStr);
    const bounce = bindUniform((src.userData?.tsl as { uNightBounce?: Ref } | undefined)?.uNightBounce, new THREE.Vector3(0, 0, 0));
    mat.emissiveNode = diffuseColor.rgb.mul(bounce);
    return mat;
  };

  /**
   * Layer Matsynth-inspired UV-free 3D solid cross-section shading (`cedar_cut` / `limestone_strata`)
   * onto any upgraded `MeshStandardNodeMaterial`, evaluating derivatives unconditionally in uniform
   * control flow for strict Dawn WGSL validation parity with WebGL2 `scene.ts`.
   */
  const applySolidCrossSection = (
    mat: MeshStandardNodeMaterial,
    kind: SolidCrossSectionKind,
    src: THREE.MeshStandardMaterial,
    hasColorAttr: boolean,
    hasInstanceColor = false,
  ): void => {
    const baseColor = mat.colorNode ? convert(mat.colorNode as Node, 'vec4') as Node<'vec4'> : (convert(materialColor as unknown as Node<'vec4'>, 'vec4') as Node<'vec4'>);
    const baseRough = (mat.roughnessNode as Node<'float'> | null) ?? (materialRoughness as Node<'float'>);
    const baseNorm = (mat.normalNode as Node<'vec3'> | null) ?? (src.normalMap ? (materialNormal as Node<'vec3'>) : normalViewGeometry);
    const viewDist = length(positionView);
    const fadeNear = kind === 'cedar_cut' ? SC_P.fadeNear : SL_P.fadeNear;
    const fadeFar = kind === 'cedar_cut' ? SC_P.fadeFar : SL_P.fadeFar;
    let fade: Node<'float'> = highDetailNode.mul(float(1.0).sub(smoothstep(fadeNear, fadeFar, viewDist)));
    if (kind === 'limestone_strata') {
      const dynTint = materialReference('color', 'color') as unknown as Node<'vec3'>;
      const tintLuma = dot(dynTint, vec3(0.2126, 0.7152, 0.0722));
      fade = fade.mul(smoothstep(float(0.22), float(0.35), tintLuma));
    }
    const sFade = fade.toVar('tbSolidFade');
    let sEval: Node<'mat4'>;
    if (kind === 'cedar_cut') {
      const ps = SC_P.pithScale;
      const q = vec2(sin(positionWorld.y.add(positionWorld.x.mul(0.07)).mul(ps)), sin(positionWorld.z.mul(ps))).div(ps);
      const fwR = fwidth(length(q).mul(SC_P.ringFreq)).toVar('tbSolidFwR');
      sEval = (solidCedarEval({ p: positionWorld, wnIn: normalWorldGeometry, fwR, fade: sFade }) as Node<'mat4'>).toVar('tbSolidEval');
    } else {
      const dip = vec3(SL_P.dip[0], SL_P.dip[1], SL_P.dip[2]);
      const bedBase = dot(positionWorld, dip).mul(SL_P.strataFreq);
      const fwB = fwidth(bedBase).toVar('tbSolidFwB');
      const chiselBase = positionWorld.x.add(positionWorld.z).mul(SL_P.chiselFreq).add(positionWorld.y.mul(12.0));
      const fwC = fwidth(chiselBase).toVar('tbSolidFwC');
      const horizBase = positionWorld.x.sub(positionWorld.z).mul(SL_P.chiselFreq * 0.75);
      const fwH = fwidth(horizBase).toVar('tbSolidFwH');
      sEval = (solidLimestoneEval({ p: positionWorld, wnIn: normalWorldGeometry, fwB, fwC, fwH, fade: sFade }) as Node<'mat4'>).toVar('tbSolidEval');
    }
    const sColRgh = sEval.mul(vec4(1, 0, 0, 0));
    const sDnWt = sEval.mul(vec4(0, 1, 0, 0));
    const sOutFade = sEval.mul(vec4(0, 0, 1, 0)).x;
    // Match Three.js setupDiffuseColor's exact post-colorNode multiplication (vertexColor * instanceColor)
    // so final diffuseColor.rgb === mix(baseColor.rgb * vcMul, sColRgh.xyz, sDnWt.w) bit-for-bit with WebGL2.
    const undoVertex = mat.vertexColors && hasColorAttr;
    mat.colorNode = Fn(() => {
      let vcMul: Node<'vec3'> | null = null;
      if (undoVertex) vcMul = (vertexColor() as unknown as Node<'vec4'>).xyz;
      if (hasInstanceColor) {
        const ic = instanceColor as unknown as Node<'vec3'>;
        vcMul = vcMul ? vcMul.mul(ic) : ic;
      }
      const targetRgb = vcMul ? sColRgh.xyz.div(max(vcMul, vec3(1e-4))) : sColRgh.xyz;
      const mixed = mix(baseColor.rgb, targetRgb, sDnWt.w);
      if (kind === 'limestone_strata') {
        const postRgb = vcMul ? mixed.mul(vcMul) : mixed;
        const postY = max(dot(postRgb, vec3(0.2126, 0.7152, 0.0722)), float(1e-4));
        const lift = select(sOutFade.greaterThan(0.005), max(float(1.0), float(SL_P.lumaFloor).div(postY)), float(1.0));
        return vec4(mixed.mul(lift), baseColor.a);
      }
      return vec4(mixed, baseColor.a);
    })();
    mat.roughnessNode = Fn(() => mix(baseRough, sColRgh.w, sOutFade))();
    mat.normalNode = Fn(() => {
      const dnView = cameraViewMatrix.mul(vec4(sDnWt.xyz, float(0.0))).xyz;
      return normalize(baseNorm.add(dnView.mul(sOutFade)));
    })();
  };

  const createGenericStandardNodeMaterial = (
    src: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  ): MeshStandardNodeMaterial | MeshPhysicalNodeMaterial => {
    const mat = src instanceof THREE.MeshPhysicalMaterial
      ? new MeshPhysicalNodeMaterial()
      : new MeshStandardNodeMaterial();
    copyStandardProps(src, mat);
    // The brushed golden floor of the House (the one surface with both marks), as in `color_fragment` of scene.ts.
    if (src.defines && 'TB_INDOOR_SURFACE' in src.defines && 'TB_NO_SHEET_WAVE' in src.defines) {
      const floorColor = convert(materialColor, 'vec4') as Node<'vec4'>;
      mat.colorNode = vec4(goldFloor(floorColor.rgb), floorColor.a);
    }
    return mat;
  };

  // These effects output premultiplied radiance themselves, including additive light
  // at alpha zero. Do not run NodeMaterial's second premultiplication pass.
  const project = (p: Node<'vec3'>) => cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(p, 1)));
  const world = (p: Node<'vec3'>) => modelWorldMatrix.mul(vec4(p, 1)).xyz;
  const unit = (v: Node<'vec3'>, fallback: Node<'vec3'> = vec3(0, 0, 1)) =>
    select(length(v).greaterThan(1e-6), normalize(v), fallback);
  const up = vec3(0, 1, 0);
  const right = vec3(1, 0, 0);
  const refAxis = (v: Node<'vec3'>) => select(abs(v.y).greaterThan(0.99), right, up);
  const stripSide = (dir: Node<'vec3'>, eye: Node<'vec3'>) =>
    unit(cross(dir, eye), normalize(cross(dir, refAxis(dir))));

  const createSacredGlowHaloMaterial = (src: THREE.ShaderMaterial): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'sacred-glow-halo [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.fog = false;
    mat.blending = THREE.AdditiveBlending;

    const aCenter = attribute('aCenter', 'vec3');
    const aColor = attribute('aColor', 'vec3');
    const aSize = attribute('aSize', 'float');
    const aAlpha = attribute('aAlpha', 'float');
    mat.positionNode = billboard(aCenter, vec2(aSize));

    const mapTex = (src.uniforms.uMap?.value ?? src.uniforms.uTex?.value ?? src.uniforms.uGlow?.value) as THREE.Texture | undefined;
    const sampled = mapTex ? texture(mapTex, uv()) : vec4(1, 1, 1, 1);
    mat.colorNode = aColor.mul(sampled.rgb);
    mat.opacityNode = sampled.a.mul(aAlpha);

    bridgeShaderHandle(src, mat);
    return mat;
  };

  const createStoryFireColumnMaterial = (src: THREE.ShaderMaterial, hasVertexColor = true): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'story-fire-column [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.blending = THREE.AdditiveBlending;
    mat.side = src.side;
    mat.vertexColors = false;

    const uOpacity = bindUniform(src.uniforms.uOpacity, 0.72);
    // Matches WebGL shader: pow(abs(dot(normalize(vNormalW), normalize(vViewDirW))), 2.35)
    const facing = max(abs(dot(unit(normalView), unit(positionView.negate()))), float(1e-5));
    const edge = pow(facing, float(2.35));
    mat.colorNode = hasVertexColor
      ? vertexColor().rgb
      : bindUniform(src.uniforms.uColor, new THREE.Color(0xff9c38));
    mat.opacityNode = edge.mul(uOpacity);

    bridgeShaderHandle(src, mat);
    return mat;
  };

  const createStoryFresnelGlowMaterial = (src: THREE.ShaderMaterial): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'story-fresnel-glow [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.blending = src.blending;
    mat.side = src.side;

    const uColor = bindUniform(src.uniforms.uColor, new THREE.Color(0xffffff));
    const uOpacity = bindUniform(src.uniforms.uOpacity, 1);
    const uPower = bindUniform(src.uniforms.uPower, 2.6);
    // View-space dot(N, V) preserves world-space dot(N, V) and handles InstancedMesh automatically.
    const facing = max(dot(unit(normalView), unit(positionView.negate())), float(1e-5));
    mat.colorNode = uColor;
    mat.opacityNode = pow(facing, max(uPower, float(1e-3))).mul(uOpacity);

    bridgeShaderHandle(src, mat);
    return mat;
  };

  /**
   * 1:1 WebGPU TSL parity for the First Temple Ari Ravutz volumetric blackbody fire shader
   * (`customProgramCacheKey: () => 'ari-ravutz-fire'`, `userData.tsl.kind === 'ari-ravutz-fire'`).
   */
  const createAriRavutzFireMaterial = (src: THREE.ShaderMaterial): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = src.name ? `${src.name} [TSL]` : 'ari-ravutz-fire [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.blending = THREE.NormalBlending;
    mat.side = THREE.FrontSide;
    mat.toneMapped = true;
    mat.fog = false;

    const tslUniforms = (src.userData?.tsl as { uniforms?: { uTime?: { value: number }; uLayer?: { value: number } } } | undefined)?.uniforms;
    const uTime = bindUniform(src.uniforms.uTime ?? tslUniforms?.uTime, 0);
    const uLayer = bindUniform(src.uniforms.uLayer ?? tslUniforms?.uLayer, 0);

    // Subtle height-gated buoyancy flutter: grounded paws/elbows/haunches stay locked in the wood pyre.
    const p = positionGeometry;
    const hV = clamp(p.y.sub(1.12).div(3.25), float(0), float(1));
    const flutter = smoothstep(float(0.18), float(0.95), hV);
    const w1 = sin(p.y.mul(2.7).sub(uTime.mul(5.2)).add(p.x.mul(1.9)));
    const w2 = cos(p.x.mul(3.1).add(p.z.mul(2.6)).sub(uTime.mul(6.4)));
    const w3 = float(0.5).add(float(0.5).mul(sin(p.x.mul(2.3).add(p.z.mul(2.3)).sub(uTime.mul(7.1)))));
    const amp = mix(float(0.018), float(0.078), uLayer).mul(flutter).mul(float(0.5).add(hV.mul(0.8)));
    const displaced = vec3(
      p.x.add(w1.mul(amp).mul(0.72)),
      p.y.add(w3.mul(amp).mul(0.55)),
      p.z.add(w2.mul(amp).mul(0.85)),
    );
    mat.positionNode = displaced;
    const vLocalPos = varying(displaced);

    // Pure procedural 3D hash-based value noise (zero external textures, 1:1 match with GLSL).
    const hash31 = (qIn: Node<'vec3'>): Node<'float'> => {
      const q = fract(qIn.mul(0.1031));
      const d = dot(q, vec3(q.y, q.z, q.x).add(33.33));
      const r = q.add(d);
      return fract(r.x.add(r.y).mul(r.z));
    };
    const noise3 = (pIn: Node<'vec3'>): Node<'float'> => {
      const i = floor(pIn);
      const f0 = fract(pIn);
      const f = f0.mul(f0).mul(float(3).sub(f0.mul(2)));
      const n000 = hash31(i);
      const n100 = hash31(i.add(vec3(1, 0, 0)));
      const n010 = hash31(i.add(vec3(0, 1, 0)));
      const n110 = hash31(i.add(vec3(1, 1, 0)));
      const n001 = hash31(i.add(vec3(0, 0, 1)));
      const n101 = hash31(i.add(vec3(1, 0, 1)));
      const n011 = hash31(i.add(vec3(0, 1, 1)));
      const n111 = hash31(i.add(vec3(1, 1, 1)));
      const nx00 = mix(n000, n100, f.x);
      const nx10 = mix(n010, n110, f.x);
      const nx01 = mix(n001, n101, f.x);
      const nx11 = mix(n011, n111, f.x);
      const nxy0 = mix(nx00, nx10, f.y);
      const nxy1 = mix(nx01, nx11, f.y);
      return mix(nxy0, nxy1, f.z);
    };
    const fbm3 = (pIn: Node<'vec3'>): Node<'float'> =>
      noise3(pIn).mul(0.54)
        .add(noise3(pIn.mul(2.07).add(vec3(11.3, 4.7, 7.1))).mul(0.30))
        .add(noise3(pIn.mul(4.13).add(vec3(3.1, 17.9, 13.7))).mul(0.16));

    const q = vLocalPos.mul(vec3(1.35, 1.05, 1.35)).add(vec3(0, uTime.mul(-1.65), 0));
    const n1 = fbm3(q);
    const n2 = fbm3(q.mul(1.85).add(vec3(n1.mul(0.85), uTime.mul(-1.2), 5.2)));
    const turb = mix(n1, n2, float(0.45));

    const ndv = clamp(abs(dot(unit(normalView), unit(positionView.negate()))), float(0), float(1));
    const h = clamp(vLocalPos.y.sub(1.12).div(3.25), float(0), float(1));
    const hearth = float(1).sub(smoothstep(float(0), float(0.34), h));
    const radialHearth = float(1.0).sub(smoothstep(float(0.25), float(1.35), length(vLocalPos.xz.sub(vec2(0.15, 0)))));
    const coreVert = smoothstep(float(1.45), float(2.05), vLocalPos.y).mul(float(1).sub(smoothstep(float(2.65), float(3.25), vLocalPos.y)));
    const limbMask = smoothstep(float(1.18), float(1.85), vLocalPos.y);

    const coreBias = mix(float(0.18), float(0.02), uLayer);
    const rim = pow(max(ndv, float(1e-5)), float(1.45));
    const heat = clamp(
      coreBias
        .add(rim.mul(0.30))
        .add(turb.sub(0.46).mul(0.72))
        .add(radialHearth.mul(hearth).mul(0.22))
        .add(radialHearth.mul(coreVert).mul(0.28))
        .sub(h.mul(mix(float(0.28), float(0.52), uLayer)))
        .sub(float(1).sub(limbMask).mul(0.14)),
      float(0),
      float(1),
    );

    const cCrimson = vec3(0.90, 0.16, 0.02);
    const cOrange = vec3(1.00, 0.45, 0.05);
    const cGold = vec3(1.00, 0.72, 0.14);
    const cWhite = vec3(1.00, 0.95, 0.76);
    const whiteMask = smoothstep(float(0.66), float(0.94), heat)
      .mul(radialHearth)
      .mul(coreVert)
      .mul(float(1).sub(uLayer.mul(0.92)));
    const fireCol = mix(
      mix(
        mix(cCrimson, cOrange, smoothstep(float(0.08), float(0.38), heat)),
        cGold,
        smoothstep(float(0.36), float(0.72), heat),
      ),
      cWhite,
      whiteMask,
    );
    const gain = mix(float(0.95), float(0.78), uLayer).mul(float(0.68).add(heat.mul(0.36))).add(whiteMask.mul(0.42));
    mat.colorNode = fireCol.mul(gain);

    const tipFade = float(1).sub(smoothstep(float(0.62), float(1.0), h).mul(float(1).sub(turb.mul(0.68))));
    const edgeSoft = smoothstep(
      mix(float(0.14), float(0.22), uLayer),
      mix(float(0.62), float(0.78), uLayer),
      rim.mul(0.92).add(turb.sub(0.48).mul(0.46)),
    );
    const limbAlpha = mix(float(0.62), float(1.0), smoothstep(float(0.08), float(0.65), radialHearth));
    const baseAlpha = mix(float(0.62), float(0.40), uLayer);
    const baseOut = clamp(edgeSoft.mul(tipFade).mul(baseAlpha).mul(limbAlpha).mul(mix(float(0.70), float(1.16), turb)), float(0), float(1));
    const mantleCut = smoothstep(float(0.28), float(0.68), turb.add(ndv.mul(0.34)).sub(h.mul(0.38)));
    mat.opacityNode = select(uLayer.greaterThan(0.5), baseOut.mul(mantleCut), baseOut);

    bridgeShaderHandle(src, mat);
    return mat;
  };

  const createStageEffect = (src: THREE.ShaderMaterial): MeshBasicNodeMaterial => {
    const mat = new StageEffectMaterial();
    const u = src.uniforms;
    const uTime = bindUniform(u.uTime, 0);
    const p = positionGeometry;
    const lighting = () => ({
      uSunDirection: bindUniform(u.uSunDirection, new THREE.Vector3(0, 1, 0)),
      uSunRadiance: bindUniform(u.uSunRadiance, new THREE.Color(1, 1, 1)),
      uAmbient: bindUniform(u.uAmbient, new THREE.Color(0.3, 0.3, 0.3)),
    });
    switch (src.name) {
      case 'flames of the living Avodah':
      case 'flames of the service':
      case 'festival-flame': {
        const festival = src.name === 'festival-flame';
        const flame = festival ? vec4(attribute('aFlame', 'vec3'), 0) : attribute('aFlame', 'vec4');
        const pool = flame.w.greaterThan(0.5);
        const isEmber = festival ? flame.z.lessThan(0.0) : float(0).greaterThan(1);
        const transform = modelWorldMatrix.mul(instanceMatrix());
        const spot = attribute('aSpot', 'vec4');
        const baseCenter = festival ? transform.mul(vec4(0, 0, 0, 1)).xyz : world(spot.xyz);
        const size = festival ? length(transform.mul(vec4(up, 0)).xyz) : spot.w;
        const speed = float(0.13).add(fract(flame.x.mul(7.31)).mul(0.11));
        const life = fract(uTime.mul(speed).add(flame.x));
        const spin = flame.x.mul(6.2831853).add(life.mul(float(3.2).add(fract(flame.x.mul(13.7)).mul(4.4))));
        const radial = flame.y.mul(size).mul(float(0.28).add(pow(life, 0.72).mul(1.18)));
        const emberCenter = baseCenter.add(vec3(cos(spin).mul(radial), life.mul(flame.z.negate()).mul(size), sin(spin).mul(radial)));
        const center = select(isEmber, emberCenter, baseCenter);
        const eye = unit(cameraPosition.sub(center));
        const across = select(pool, right, unit(cross(up, eye), right));
        const vertical = select(
          isEmber,
          normalize(cross(eye, across)),
          select(pool, vec3(0, 0, 1), normalize(up.sub(eye.mul(eye.y).mul(0.7)))),
        );
        const emberSz = float(0.22).add(fract(flame.x.mul(13.7)).mul(0.24)).mul(size).mul(float(1).sub(life.mul(0.52)));
        const quadScale = select(isEmber, emberSz, size);
        const place = festival ? p.xy : select(pool, p.xy.mul(2), p.xy.mul(4.2).add(vec2(0, 0.45)));
        mat.vertexNode = project(center.add(across.mul(place.x).add(vertical.mul(place.y)).mul(quadScale)));
        const vPlace = varying(place);
        const vLife = varying(vec2(life, fract(flame.x.mul(19.3))));
        const uGlow = bindUniform(u.uGlow, 1);
        const flameOut = flameFragment({
          vPlace, vFlame: flame, uTime, uGlow,
          detail: float(src.name === 'flames of the living Avodah' ? 0 : 1),
        });
        const d = float(1).sub(smoothstep(0, 0.5, length(vPlace)));
        const core = d.mul(d).mul(d);
        const env = smoothstep(0, 0.08, vLife.x).mul(float(1).sub(smoothstep(0.42, 1.0, vLife.x)));
        const twinkle = float(0.58).add(sin(uTime.mul(float(6.5).add(vLife.y.mul(11.5))).add(vLife.y.mul(47.0))).mul(0.42));
        const emberCol = mix(vec3(1.0, 0.86, 0.42), vec3(1.0, 0.30, 0.04), smoothstep(0.08, 0.78, vLife.x));
        const emberOut = vec4(emberCol.mul(core).mul(env).mul(twinkle).mul(uGlow).mul(2.35), 0);
        mat.fragmentNode = select(isEmber, emberOut, flameOut);
        break;
      }
      case 'festival-pool': {
        const pool = attribute('aPool', 'vec3');
        const place = uv().mul(2).sub(1);
        const fall = float(1).sub(smoothstep(0, 1, length(place)));
        const core = pow(fall, 2.0);
        const inner = pow(fall, 3.0);
        const beat = float(0.90).add(grain2(vec2(uTime.mul(1.45).add(pool.x.mul(11.7)), pool.y.mul(7.3).add(2.1))).mul(0.10));
        const poolCol = mix(vec3(0.92, 0.36, 0.06), vec3(1.0, 0.62, 0.20), inner)
          .mul(core).mul(beat).mul(bindUniform(u.uGlow, 1)).mul(pool.z);
        // Soft-clamp peak below 0.42 so overlapping lampstand pools stay warm amber instead of clipping white.
        const col = min(poolCol.div(poolCol.mul(1.4).add(1.0)), vec3(0.42, 0.26, 0.10));
        mat.fragmentNode = vec4(col, 0);
        break;
      }
      case 'festival-contact':
        mat.fragmentNode = vec4(0, 0, 0, float(1).sub(smoothstep(0.15, 1, length(uv().mul(2).sub(1)))).mul(0.46));
        break;
      case 'festival-sound': {
        const ring = attribute('aRing', 'vec2');
        const round = bindUniform(u.uRound, new THREE.Vector2(1, 1));
        const age = fract(uTime.div(round.x).sub(ring.x)).mul(round.x).div(round.y);
        const life = min(age, 1);
        const point = vec3(p.xy.mul(pow(life, 0.8).mul(2.1).add(0.16)), life.mul(7.5).add(0.12));
        mat.positionNode = instanceMatrix().mul(vec4(point.mul(ring.y).mul(step(age, 1)), 1)).xyz;
        mat.fragmentNode = soundFragment({ vPlace: p.xy, vAge: varying(life), vTint: instanceColor, uTime });
        break;
      }
      case 'festival-echo': {
        const towns = u.uTowns?.value as THREE.Vector2[] | undefined;
        const town = (i: number) => uniform(towns?.[i] ?? new THREE.Vector2());
        mat.fragmentNode = echoFragment({
          vGround: p.xz, uTime, uCentre: bindUniform(u.uCentre, new THREE.Vector2()),
          town0: town(0), town1: town(1), town2: town(2), town3: town(3),
          town4: town(4), town5: town(5), town6: town(6),
        });
        break;
      }
      case 'festival-sightline': {
        const from = bindUniform(u.uFrom, new THREE.Vector3());
        const to = bindUniform(u.uTo, new THREE.Vector3());
        const a = world(from), b = world(to);
        const star = p.z.greaterThan(0.5);
        const center = select(star, b, mix(a, b, p.x));
        const offset = cameraPosition.sub(center);
        const eye = unit(offset);
        const across = normalize(cross(refAxis(eye), eye));
        const scale = length(modelWorldMatrix.mul(vec4(right, 0)).xyz);
        const flash = across.mul(p.x).add(cross(eye, across).mul(p.y)).mul(max(scale.mul(1.5), length(offset).mul(0.013)));
        const band = stripSide(unit(b.sub(a), right), eye).mul(p.y).mul(max(scale.mul(0.11), length(offset).mul(0.0016)));
        mat.vertexNode = project(center.add(select(star, flash, band)));
        mat.fragmentNode = sightFragment({ vPlace: p.xy, vStar: p.z, vAlong: distance(from, to).mul(p.x), uTime });
        break;
      }
      case 'festival-fire-stream': {
        const fire = attribute('aFire', 'vec4');
        const dir = unit(modelWorldMatrix.mul(vec4(attribute('aWay', 'vec3'), 0)).xyz, up);
        const side = stripSide(dir, unit(cameraPosition.sub(world(p))));
        const size = length(modelWorldMatrix.mul(vec4(up, 0)).xyz);
        mat.vertexNode = project(world(p).add(side.mul(fire.x).mul(fire.y).mul(3).mul(size)));
        mat.fragmentNode = streamFragment({ vFire: fire, vSeed: attribute('aSeed', 'float'), uTime, uGlow: bindUniform(u.uGlow, 1) });
        break;
      }
      case 'festival-cloud': {
        const drift = attribute('aDrift', 'vec4'), puff = attribute('aPuff', 'vec2');
        const look = bindUniform(u.uLook, new THREE.Vector2(1, 0.8));
        const age = fract(uTime.mul(look.x).add(drift.w));
        const center = world(instanceMatrix().mul(vec4(0, 0, 0, 1)).xyz.add(drift.xyz.mul(age)));
        const size = puff.x.mul(length(modelWorldMatrix.mul(vec4(up, 0)).xyz)).mul(age.mul(0.52).add(0.74));
        const eye = unit(cameraPosition.sub(center));
        const across = unit(cross(up, eye), right);
        const vertical = cross(eye, across);
        const point = center.add(across.mul(p.x).add(vertical.mul(p.y)).mul(size));
        const clip = project(point), front = project(point.add(eye.mul(size).mul(0.4)));
        mat.vertexNode = vec4(clip.xy, select(front.w.greaterThan(0.1), front.z.div(front.w).mul(clip.w), clip.z), clip.w);
        mat.fragmentNode = cloudFragment({
          vPlace: p.xy, vPuff: varying(vec3(age, drift.w, puff.y)), vEye: varying(eye),
          vRight: varying(across), vUp: varying(vertical), uTime, uLook: look, ...lighting(),
          uAlbedo: bindUniform(u.uAlbedo, new THREE.Color(1, 1, 1)),
        });
        break;
      }
      case 'ketores cloud': {
        const puff = attribute('aPuff', 'vec4'), seed = attribute('aSeed', 'vec4');
        const rising = attribute('aKind', 'float').lessThan(0.5);
        const life = fract(uTime.div(15).add(seed.x));
        const spread = smoothstep(0.45, 1, life);
        const turn = seed.y.mul(2 * Math.PI).add(life.mul(1.5));
        const source = bindUniform(u.uSource, new THREE.Vector3());
        const column = source.add(vec3(cos(turn).mul(spread).mul(1.5), life.mul(3.3), sin(turn).mul(spread).mul(1.9)));
        const t = uTime.mul(mix(float(0.1), float(0.19), seed.x)).add(seed.y.mul(40));
        const drift = vec3(sin(t), sin(t.mul(1.31).add(1.7)).mul(0.45), cos(t.mul(0.83)));
        const bank = puff.xyz.add(drift.mul(seed.z.mul(0.2).add(0.14)));
        const size = select(rising, pow(life, 0.75).mul(1.34).add(0.16), puff.w.mul(sin(t.mul(1.7)).mul(0.1).add(1)));
        const fade = smoothstep(0, 0.05, life).mul(float(1).sub(smoothstep(0.72, 1, life)));
        const warm = float(1).sub(smoothstep(0.28, 2.88, bank.y.sub(bindUniform(u.uFloor, 0)))).mul(0.35);
        const spin = seed.z.mul(2 * Math.PI).add(uTime.mul(seed.w.sub(0.5)).mul(0.07));
        const corner = vec2(cos(spin).mul(p.x).sub(sin(spin).mul(p.y)), sin(spin).mul(p.x).add(cos(spin).mul(p.y)));
        const point = world(select(rising, column, bank)).add(cameraWorldMatrix.mul(vec4(corner.mul(size), 0, 0)).xyz);
        mat.vertexNode = project(point);
        mat.fragmentNode = ketoresFragment({
          vUv: p.xy, vWorld: varying(point), vSeed: seed.w.mul(37), vFade: varying(select(rising, fade, float(1))),
          vWarm: varying(select(rising, float(1).sub(smoothstep(0, 0.4, life)), warm)), cameraPosition, uTime,
          uGlow: bindUniform(u.uGlow, new THREE.Color(1, 1, 1)), uLow: bindUniform(u.uLow, new THREE.Vector3()),
          uHigh: bindUniform(u.uHigh, new THREE.Vector3()),
        });
        break;
      }
      case 'era-pillar-of-cloud': {
        const uHeight = bindUniform(u.uHeight, 1), uHalfWidth = bindUniform(u.uHalfWidth, 1);
        const base = world(vec3(0));
        const offset = cameraPosition.sub(base);
        const eye = normalize(vec3(offset.x, 0, offset.z.add(1e-4)));
        const across = cross(up, eye);
        const point = base.add(across.mul(p.x).mul(2).mul(uHalfWidth)).add(up.mul(p.y).mul(uHeight));
        mat.vertexNode = project(point);
        mat.fragmentNode = pillarFragment({
          vUv: uv(), vWorld: varying(point), vRight: varying(across), vToCam: varying(eye),
          cameraPosition, uTime, uHeight, uHalfWidth, ...lighting(), uRadius: bindUniform(u.uRadius, 1),
          uIntensity: bindUniform(u.uIntensity, 1), uFire: bindUniform(u.uFire, 0),
        });
        break;
      }
      default: return createGenericShaderNodeMaterial(src, mat);
    }
    mat.name = src.name + ' [TSL]';
    mat.side = src.side;
    mat.transparent = src.transparent;
    mat.depthWrite = src.depthWrite;
    mat.depthTest = src.depthTest;
    mat.depthFunc = src.depthFunc;
    mat.blending = src.blending;
    mat.blendSrc = src.blendSrc;
    mat.blendDst = src.blendDst;
    mat.blendEquation = src.blendEquation;
    mat.blendSrcAlpha = src.blendSrcAlpha;
    mat.blendDstAlpha = src.blendDstAlpha;
    mat.blendEquationAlpha = src.blendEquationAlpha;
    mat.polygonOffset = src.polygonOffset;
    mat.polygonOffsetFactor = src.polygonOffsetFactor;
    mat.polygonOffsetUnits = src.polygonOffsetUnits;
    bridgeShaderHandle(src, mat);
    return mat;
  };

  const createBuilderBasic = (src: THREE.MeshBasicMaterial) => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = (src.name || src.customProgramCacheKey()) + ' [TSL]';
    mat.side = src.side;
    mat.depthTest = src.depthTest;
    mat.depthWrite = src.depthWrite;
    mat.depthFunc = src.depthFunc;
    mat.transparent = src.transparent;
    mat.fog = src.fog;
    mat.color.copy(src.color);
    const strength = bindUniform(src.userData.tsl?.uStrength ?? effectUniforms(src).uStrength, 1);
    const face = abs(dot(normalViewGeometry, normalize(positionView)));
    const rim = pow(max(float(1).sub(face), 0), 2.4);
    const color = vertexColor().rgb;
    mat.colorNode = mix(color.mul(1.25), color.mul(2.4).add(0.1), rim);
    mat.opacityNode = strength.mul(rim.mul(0.75).add(0.2));
    return mat;
  };

  const createBuilderMaterial = (src: THREE.MeshStandardMaterial, mesh: THREE.Mesh, key: string) => {
    const mat = createGenericStandardNodeMaterial(src);
    const geo = mesh.geometry;
    const meta = src.userData.tsl;
    const coords = geo.hasAttribute('uv') ? uv() : vec2(0);
    const matrix = mesh instanceof THREE.InstancedMesh ? instanceMatrix() : null;
    const vertex = vertexColor();
    switch (key) {
      case 'jerusalem-doves': {
        const orbit = attribute('aOrbit', 'vec4'), motion = attribute('aMotion', 'vec4');
        const time = bindUniform(meta?.uBirdTime, 0);
        const angle = motion.y.add(time.mul(motion.x));
        const flap = sin(time.mul(motion.z).add(motion.y.mul(7))).mul(0.45).mul(abs(positionGeometry.x));
        const local = positionGeometry.add(vec3(0, flap, 0)).mul(motion.w);
        const bank = sign(motion.x).mul(0.26);
        const cb = cos(bank), sb = sin(bank);
        const x = local.x.mul(cb).sub(local.y.mul(sb));
        const y = local.x.mul(sb).add(local.y.mul(cb));
        const fwd = normalize(vec2(sin(angle).negate(), cos(angle).mul(0.78)).mul(sign(motion.x)));
        const right = vec2(fwd.y.negate(), fwd.x);
        const ground = orbit.xz.add(vec2(cos(angle), sin(angle).mul(0.78)).mul(orbit.w))
          .add(right.mul(x)).add(fwd.mul(local.z));
        mat.positionNode = vec3(ground.x, orbit.y.add(sin(angle.mul(2).add(motion.y)).mul(2.6)).add(y), ground.y);
        const bNorm = vec3(
          normalGeometry.x.mul(cb).sub(normalGeometry.y.mul(sb)),
          normalGeometry.x.mul(sb).add(normalGeometry.y.mul(cb)),
          normalGeometry.z,
        );
        const worldNorm = normalize(vec3(
          right.x.mul(bNorm.x).add(fwd.x.mul(bNorm.z)),
          bNorm.y,
          right.y.mul(bNorm.x).add(fwd.y.mul(bNorm.z)),
        ));
        mat.normalNode = normalize(modelNormalMatrix.mul(worldNorm));
        break;
      }
      case 'modern-aerial-roof': {
        const maps = meta ?? options.groundAerialUniforms;
        if (!maps?.uAerialNear?.value || !maps?.uAerialWide?.value) break;
        const near = bindUniform(maps.uAerialNearRect, new THREE.Vector4(-1259.52, -1200, 1 / 2400, 1 / 2400));
        const wide = bindUniform(maps.uAerialWideRect, new THREE.Vector4(-4459.52, -4400, 1 / 8800, 1 / 8800));
        const a = positionWorld.xz.sub(near.xy).mul(near.zw);
        const b = positionWorld.xz.sub(wide.xy).mul(wide.zw);
        const edge = min(a, vec2(1).sub(a));
        const rawRoofTex = mix(texture(maps.uAerialWide.value, clamp(b, 0, 1)).rgb,
          texture(maps.uAerialNear.value, clamp(a, 0, 1)).rgb, smoothstep(0, 0.05, min(edge.x, edge.y)));
        const tbTexLuma = dot(rawRoofTex, vec3(0.2126, 0.7152, 0.0722));
        const tbShadowLift = float(1).sub(smoothstep(0.06, 0.24, tbTexLuma));
        mat.colorNode = mix(rawRoofTex, max(rawRoofTex.mul(1.45), vec3(0.24, 0.21, 0.17)), tbShadowLift.mul(0.62));
        mat.setupFog = (builder, color) => {
          if (!('fogNode' in builder && builder.fogNode)) return color;
          const rgba = color as Node<'vec4'>;
          const tbRay = positionWorld.sub(cameraPosition);
          const roofDist = length(tbRay);
          const tbDir = tbRay.div(max(roofDist, float(1e-6)));
          const tbAir = horizonColorNode(tbDir, mainSkyNodes);
          const tbFogLuma = dot(tbAir, vec3(0.2126, 0.7152, 0.0722));
          const tbNight = float(1).sub(smoothstep(0.06, 0.28, tbFogLuma));
          const tbDay = smoothstep(0.28, 0.55, tbFogLuma);
          const tbDistMask = smoothstep(380.0, 1450.0, roofDist);
          const tbRoofTone = sin(positionWorld.x.mul(0.035)).mul(cos(positionWorld.z.mul(0.031))).mul(0.12).add(0.88);
          const preFog = rgba.rgb
            .mul(mix(float(1), tbRoofTone.mul(0.90), tbDay.mul(tbDistMask)))
            .mul(mix(float(1), float(0.16), tbNight.mul(tbDistMask)));
          const optical = density.mul(roofDist);
          const fogFactor = float(1).sub(exp(optical.mul(optical).negate()));
          const farRoof = smoothstep(3200.0, 4300.0, roofDist).mul(0.18).mul(tbDay);
          const fogged = mix(preFog, tbAir, min(float(1), fogFactor.add(farRoof)));
          const clamped = mix(fogged, min(fogged, tbAir.mul(0.10)), tbNight.mul(tbDistMask).mul(0.96));
          return vec4(clamped, rgba.a);
        };
        break;
      }
      case 'modern-aerial-wall': {
        mat.vertexColors = false;
        const tower = geo.hasAttribute('aTowerMix') ? attribute('aTowerMix', 'float') : float(0);
        const wallTop = geo.hasAttribute('aWallTop') ? attribute('aWallTop', 'float') : float(1000);
        const roofMask = smoothstep(0.95, 1.55, wallTop.sub(coords.y));
        const winBelowTop = step(floor(coords.y.div(3.4)).mul(3.4).add(2.9), wallTop);
        const baseTint = mix(vertex.rgb, vertex.rgb.mul(vec3(0.72, 0.79, 0.88)), tower.mul(0.65));
        const macroPhase = fract(coords.y.div(6.8));
        const macroBand = smoothstep(0.28, 0.40, macroPhase).mul(float(1).sub(smoothstep(0.68, 0.80, macroPhase)));
        const subPhase = fract(coords.y.div(3.4));
        const subBand = smoothstep(0.24, 0.34, subPhase).mul(float(1).sub(smoothstep(0.68, 0.78, subPhase)));
        const heightAo = mix(float(0.80), float(1.0), smoothstep(0.0, 12.0, coords.y));
        const vFin = mix(float(1.0), sin(coords.x.mul(1.85)).mul(0.5).add(0.5).mul(0.14).add(0.86), smoothstep(float(0.25), float(0.65), tower));
        const parapetRim = mix(float(0.74), float(1.0), smoothstep(float(0.0), float(1.4), wallTop.sub(coords.y)));
        const base = baseTint
          .mul(mix(float(1), mix(float(0.82), float(0.68), tower), macroBand.mul(0.75)))
          .mul(mix(float(1), mix(float(0.89), float(0.84), tower), subBand.mul(0.45)))
          .mul(heightAo).mul(vFin).mul(parapetRim);
        const row = coords.y.div(0.44), col = coords.x.add(floor(row).mul(0.48)).div(0.96);
        const rowF = fract(row), colF = fract(col);
        const mortar = max(step(rowF, 0.08), step(colF, 0.05));
        const stone = base.mul(mortar.mul(-0.19 * 0.65).add(1.03));
        const story = fract(coords.y.div(3.4));
        const pane = fract(coords.x.div(mix(float(2.5), float(2.2), tower)));
        const wLeft = mix(float(0.22), float(0.10), tower);
        const wRight = mix(float(0.78), float(0.90), tower);
        const winGate = smoothstep(1.2, 3, coords.y).mul(roofMask).mul(winBelowTop);
        const winHit = smoothstep(0.26, 0.3, story).mul(float(1).sub(smoothstep(0.72, 0.76, story)))
          .mul(smoothstep(wLeft, wLeft.add(0.04), pane))
          .mul(float(1).sub(smoothstep(wRight.sub(0.04), wRight, pane)))
          .mul(winGate);
        const mask = winHit.mul(mix(float(0.78), float(0.88), tower));
        const wDetail = float(1.0).sub(smoothstep(0.25, 1.4, max(length(dFdx(coords)), length(dFdy(coords)))));
        const fgDist = length(positionWorld.sub(cameraPosition));
        const fgOldCity = float(1.0).sub(smoothstep(260.0, 450.0, fgDist)).mul(wDetail);
        const sillBand = smoothstep(0.18, 0.22, story).mul(float(1).sub(smoothstep(0.25, 0.29, story)))
          .mul(smoothstep(wLeft.sub(0.04), wLeft, pane)).mul(float(1).sub(smoothstep(wRight, wRight.add(0.04), pane))).mul(winGate);
        const lintelBand = smoothstep(0.73, 0.77, story).mul(float(1).sub(smoothstep(0.81, 0.85, story)))
          .mul(smoothstep(wLeft.sub(0.05), wLeft, pane)).mul(float(1).sub(smoothstep(wRight, wRight.add(0.05), pane))).mul(winGate);
        const jambL = smoothstep(wLeft.sub(0.03), wLeft.add(0.02), pane).mul(float(1).sub(smoothstep(wLeft.add(0.04), wLeft.add(0.09), pane)))
          .mul(smoothstep(0.26, 0.30, story)).mul(float(1).sub(smoothstep(0.72, 0.76, story))).mul(winGate);
        const jambR = smoothstep(wRight.sub(0.09), wRight.sub(0.04), pane).mul(float(1).sub(smoothstep(wRight.sub(0.02), wRight.add(0.03), pane)))
          .mul(smoothstep(0.26, 0.30, story)).mul(float(1).sub(smoothstep(0.72, 0.76, story))).mul(winGate);
        const topReveal = smoothstep(0.61, 0.73, story).mul(winHit);
        const paneY = clamp(story.sub(0.28).div(0.45), 0.0, 1.0);
        const viewShift = clamp(cameraPosition.y.sub(positionWorld.y).div(max(fgDist, float(12.0))), -0.35, 0.35);
        const paraPaneY = clamp(paneY.sub(viewShift.mul(0.18).mul(fgOldCity)), 0.0, 1.0);
        const skyRefl = mix(vec3(0.16, 0.24, 0.34), vec3(0.22, 0.31, 0.42), tower);
        const warmRoom = vec3(0.12, 0.095, 0.068);
        const fgGlass = mix(warmRoom, skyRefl, smoothstep(0.22, 0.88, paraPaneY))
          .mul(mix(float(1), float(0.48), topReveal)).mul(mix(float(1), float(0.65), max(jambL, jambR)));
        const glass = mix(mix(vec3(0.055, 0.075, 0.095), vec3(0.085, 0.135, 0.195), tower), fgGlass, fgOldCity);
        const fgStone = stone.mul(mix(float(1), float(1.10), sillBand.mul(fgOldCity)))
          .mul(mix(float(1), float(0.84), max(lintelBand.mul(0.45), max(jambL, jambR).mul(0.65)).mul(fgOldCity)));
        mat.colorNode = mix(base, mix(fgStone, glass, mask), wDetail);
        mat.roughnessNode = mix(float(0.86), float(0.24), winHit.mul(wDetail).mul(mix(mix(float(0.45), float(0.78), fgOldCity), float(1.0), tower)));
        mat.normalNode = Fn(() => {
          const geoN = normalize(normalViewGeometry);
          const bx = jambL.sub(jambR).mul(0.42).add(step(colF, 0.08).sub(step(0.92, colF)).mul(0.12)).mul(fgOldCity);
          const by = sillBand.mul(0.52).sub(lintelBand.mul(0.48)).sub(topReveal.mul(0.28)).add(step(rowF, 0.12).sub(step(0.88, rowF)).mul(0.16)).mul(fgOldCity);
          const dpx = dFdx(positionView);
          const dpy = dFdy(positionView);
          const dux = dFdx(coords);
          const duy = dFdy(coords);
          const r1 = cross(dpy, geoN);
          const r2 = cross(geoN, dpx);
          const det = dot(dpx, r1);
          const detOk = smoothstep(float(1e-6), float(1e-4), abs(det));
          const safeDet = max(abs(det), float(1e-6));
          const sgn = sign(det);
          const tV = normalize(r1.mul(dux.x).add(r2.mul(duy.x)).mul(sgn).div(safeDet).add(vec3(1e-6, 0.0, 0.0)));
          const bV = normalize(r1.mul(dux.y).add(r2.mul(duy.y)).mul(sgn).div(safeDet).add(vec3(0.0, 1e-6, 0.0)));
          return normalize(geoN.add(tV.mul(bx).add(bV.mul(by)).mul(detOk.mul(0.34))));
        })();
        mat.setupFog = (builder, color) => {
          if (!('fogNode' in builder && builder.fogNode)) return color;
          const rgba = color as Node<'vec4'>;
          const tbRay = positionWorld.sub(cameraPosition);
          const wallDist = length(tbRay);
          const tbDir = tbRay.div(max(wallDist, float(1e-6)));
          const tbAir = horizonColorNode(tbDir, mainSkyNodes);
          const tbFogLuma = dot(tbAir, vec3(0.2126, 0.7152, 0.0722));
          const tbNight = float(1).sub(smoothstep(0.03, 0.14, tbFogLuma));
          const tbDay = smoothstep(0.28, 0.55, tbFogLuma);
          const tbDistMask = smoothstep(380.0, 1450.0, wallDist);
          const tbDayHeight = smoothstep(6.0, 38.0, coords.y);
          const tbDayVert = sin(coords.x.mul(0.42).add(floor(coords.y.div(3.4)).mul(0.13))).mul(0.5).add(0.5).mul(0.10).add(0.90);
          const tbDayStrat = mix(vec3(1.00, 0.97, 0.92), vec3(0.82, 0.87, 0.94), tbDayHeight);
          const tbSlabMask = smoothstep(14.0, 26.0, wallTop);
          const tbDayBandMask = tbDay.mul(tbDistMask).mul(max(smoothstep(0.25, 0.65, tower), tbSlabMask.mul(0.72)));
          const tbBandGain = mix(float(0.84), float(0.78), tower);
          const preFog = rgba.rgb
            .mul(mix(vec3(1.0), tbDayStrat.mul(tbDayVert).mul(tbBandGain), tbDayBandMask))
            .mul(mix(float(1), float(0.24), tbNight.mul(tbDistMask).mul(mix(float(0.70), float(1.0), tower))));
          const optical = density.mul(wallDist);
          const fogFactor = float(1).sub(exp(optical.mul(optical).negate()));
          const outerSlabFade = tbDay.mul(smoothstep(3200.0, 4250.0, wallDist))
            .mul(float(1).sub(smoothstep(0.25, 0.65, tower))).mul(0.32);
          const fogged = mix(preFog, tbAir, min(float(1), fogFactor.add(outerSlabFade)));
          const tbNightCap = mix(float(0.42), float(0.14), tbNight);
          const clamped = mix(fogged, min(fogged, tbAir.mul(tbNightCap)), tbNight.mul(tbDistMask).mul(0.96));
          // Saturated warm-amber architectural window dots emitted AFTER the post-fog clamp.
          const winScale = vec2(coords.x.div(mix(float(3.2), float(4.0), tower)), coords.y.div(3.4));
          const winCell = floor(winScale);
          const winF = fract(winScale);
          const winHash = fract(sin(dot(winCell, vec2(127.1, 311.7))).mul(43758.5453));
          const floorHash = fract(sin(winCell.y.mul(91.7).add(17.3)).mul(14375.3));
          const lit = step(mix(float(0.83), float(0.80), tower), winHash).mul(step(0.22, floorHash));
          const winDot = smoothstep(0.22, 0.34, winF.y).mul(float(1).sub(smoothstep(0.66, 0.78, winF.y)))
            .mul(smoothstep(0.20, 0.32, winF.x)).mul(float(1).sub(smoothstep(0.68, 0.80, winF.x)));
          const winDist = smoothstep(70.0, 200.0, wallDist).mul(float(1).sub(smoothstep(2400.0, 4600.0, wallDist)));
          const winGain = tbNight.mul(smoothstep(1.8, 5.5, coords.y)).mul(roofMask).mul(winBelowTop).mul(winDist).mul(lit).mul(winDot);
          const winCol = mix(vec3(1.0, 0.58, 0.18), vec3(0.88, 0.84, 0.74), tower.mul(step(float(0.55), fract(winHash.mul(7.13)))));
          const withWindows = clamped.add(
            winCol.mul(winGain).mul(mix(float(0.82), float(1.15), tower)).mul(winHash.mul(0.35).add(0.65)),
          );
          return vec4(withWindows, rgba.a);
        };
        break;
      }
      case 'era-judean-block': {
        if (geo.hasAttribute('aStone')) {
          const getUV = () => coords.add(attribute('aStone', 'vec2'));
          mat.contextNode = context({ getUV });
          // Normal evaluation has its own UV context in r187.
          mat.normalNode = materialNormal.context({ getUV });
        }
        break;
      }
      case 'era-olive-leaves': {
        mat.normalNode = normalViewGeometry;
        if (src.map) {
          const texel = coords.mul(vec2(textureSize(texture(src.map)) as unknown as Node<'uvec2'>));
          const level = log2(max(max(length(dFdx(texel)), length(dFdy(texel))), 1));
          mat.opacityNode = level.mul(0.25).add(1);
        }
        break;
      }
      case 'present-day-leaves-opaque': {
        const leaf = matrix ? matrix.mul(vec4(positionGeometry, 1)).xyz : positionGeometry;
        const bump = sin(dot(leaf, vec3(2.1, 2.7, 1.9))).mul(0.09).add(cos(dot(leaf, vec3(4.3, 3.1, 5.1))).mul(0.05));
        const local = positionGeometry.add(normalGeometry.mul(bump));
        mat.positionNode = matrix ? matrix.mul(vec4(local, 1)).xyz : local;
        mat.colorNode = materialColor.mul(grain3(varying(leaf).mul(2.8)).mul(0.85).add(0.55));
        break;
      }
      case 'present-day-stone': {
        if (!src.map) break;
        const map = texture(src.map);
        const course = geo.hasAttribute('course') ? attribute('course', 'float') : float(0);
        const filtered = src.map.minFilter !== THREE.NearestFilter || src.map.magFilter !== THREE.NearestFilter;
        const block = (dressedStone(filtered)(
          filtered ? { pdP: coords, vCourse: course, photoMap: map, photoSampler: map } : { pdP: coords, vCourse: course, photoMap: map },
        ) as Node<'mat3'>).toVar();
        mat.colorNode = block.mul(vec3(1, 0, 0));
        const tilt = block.mul(vec3(0, 1, 0));
        const vertical = normalize(cameraViewMatrix.mul(vec4(up, 0)).xyz);
        const across = cross(vertical, normalViewGeometry);
        mat.normalNode = normalize(normalViewGeometry.add(across.div(max(length(across), 1e-6)).mul(tilt.x)).add(vertical.mul(tilt.y)));
        break;
      }
      case 'present-day-court': {
        if (!src.map) break;
        const p = coords.mul(HERODIAN_SURVEY.span);
        const dx = length(dFdx(p)), dy = length(dFdy(p));
        const metric = mix(min(dx, dy), max(dx, dy), float(0.3));
        const near = float(1).sub(smoothstep(0.1, 0.32, min(dx, dy)));
        const tone = (c: Node<'vec3'>) => pow(max(c, vec3(0)), vec3(0.8, 0.82, 0.86)).mul(vec3(0.8, 0.765, 0.7));
        const calm = tone(texture(src.map, coords).level(float(3.5)).rgb);
        const paved = near.mul(smoothstep(0.1, 0.28, dot(calm, vec3(0.333))));
        const cell = vec2(p.x.div(1.05).add(floor(p.y.div(0.62)).mul(0.37)), p.y.div(0.62));
        const inCell = fract(cell);
        const gap = min(inCell, vec2(1).sub(inCell)).mul(vec2(1.05, 0.62));
        const edgeDist = min(gap.x, gap.y);
        const shade = fract(sin(dot(floor(cell), vec2(12.9898, 78.233))).mul(43758.5453));
        const micro = grain2(p.mul(7.5)).sub(0.5).mul(0.1).add(grain2(p.mul(23)).sub(0.5).mul(0.06));
        const seamFade = float(1).sub(smoothstep(0.18, 0.65, metric));
        const seam = float(1).sub(smoothstep(0.012, metric.add(0.032), edgeDist)).mul(seamFade);
        mat.colorNode = mix(tone(texture(src.map, coords).rgb), calm, paved.mul(0.82))
          .mul(paved.mul(shade.sub(0.5).mul(0.16).add(micro).sub(seam.mul(0.28))).add(1));
        const bevel = smoothstep(0.012, 0.028, edgeDist).mul(float(1).sub(smoothstep(0.032, 0.075, edgeDist)))
          .mul(paved).mul(seamFade).mul(0.26);
        const outward = select(
          gap.x.lessThan(gap.y),
          vec2(select(inCell.x.lessThan(0.5), float(-1), float(1)), float(0)),
          vec2(float(0), select(inCell.y.lessThan(0.5), float(-1), float(1))),
        );
        const tilt = outward.mul(bevel);
        const tx = normalize(cameraViewMatrix.mul(vec4(1, 0, 0, 0)).xyz);
        const tz = normalize(cameraViewMatrix.mul(vec4(0, 0, 1, 0)).xyz);
        mat.normalNode = normalize(normalViewGeometry.add(tx.mul(tilt.x)).add(tz.mul(tilt.y)));
        break;
      }
      case 'kohanim-distant-std': {
        const metal = geo.getAttribute('color')?.itemSize === 4 ? smoothstep(0.75, 1, vertex.a) : float(0);
        // Vertex color alpha packs material class (matte/cloth vs gold), never transparency.
        mat.vertexColors = false;
        if (geo.hasAttribute('color')) mat.colorNode = vertex.rgb;
        mat.opacityNode = float(1);
        mat.metalnessNode = metal;
        mat.roughnessNode = mix(float(0.82), float(0.3), metal);
        const moon = bindUniform(meta?.uNightMoon, new THREE.Vector3(0, 0, 0));
        const warm = bindUniform(meta?.uNightWarm, new THREE.Vector3(0, 0, 0));
        mat.emissiveNode = diffuseColor.rgb.mul(moon.mul(0.85).add(warm.mul(0.28)));
        break;
      }
      case 'kohanim-night-lift': {
        const moon = bindUniform(meta?.uNightMoon, new THREE.Vector3(0, 0, 0));
        const warm = bindUniform(meta?.uNightWarm, new THREE.Vector3(0, 0, 0));
        mat.emissiveNode = diffuseColor.rgb.mul(moon.mul(0.85).add(warm.mul(0.28)));
        break;
      }
      case 'tb-skin-sss-night':
      case 'tb-skin-sss': {
        attachSkinSSSModel(mat, key, 0.38, 0.26, 0.32);
        if (src.normalMap && geo.hasAttribute('uv')) {
          const baseN = materialNormal;
          mat.normalNode = Fn(() => {
            const camDist = length(positionWorld.sub(cameraPosition));
            const fade = float(1.0).sub(smoothstep(float(0.4), float(4.5), camDist)).mul(detailReadyNode);
            const geoN = normalize(normalViewGeometry);
            const dpx = dFdx(positionView);
            const dpy = dFdy(positionView);
            const dux = dFdx(uv());
            const duy = dFdy(uv());
            const r1 = cross(dpy, geoN);
            const r2 = cross(geoN, dpx);
            const det = dot(dpx, r1);
            const safeDet = max(abs(det), float(1e-6));
            const sgn = sign(det);
            const detOk = smoothstep(float(1e-6), float(1e-4), abs(det));
            const tView = normalize(r1.mul(dux.x).add(r2.mul(duy.x)).mul(sgn).div(safeDet).add(vec3(1e-6, 0.0, 0.0)));
            const bView = normalize(r1.mul(dux.y).add(r2.mul(duy.y)).mul(sgn).div(safeDet).add(vec3(0.0, 1e-6, 0.0)));
            const sm = skinMicroTex.sample(uv().mul(6.0)).xyz.mul(2.0).sub(1.0);
            const sAmt = float(0.26).mul(fade).mul(detOk);
            return normalize(baseN.add(tView.mul(sm.x.mul(sAmt)).add(bView.mul(sm.y.mul(sAmt)))));
          })();
        }
        if (key === 'tb-skin-sss-night') {
          const moon = bindUniform(meta?.uNightMoon, new THREE.Vector3(0, 0, 0));
          const warm = bindUniform(meta?.uNightWarm, new THREE.Vector3(0, 0, 0));
          mat.emissiveNode = diffuseColor.rgb.mul(moon.mul(0.85).add(warm.mul(0.28)));
        }
        break;
      }
      case 'tb-cloth-sheen-night':
      case 'tb-cloth-sheen': {
        const tint = bindUniform(meta?.uSheenTint, new THREE.Color(0xfaf0dc));
        const strength = bindUniform(meta?.uSheenStrength, 0.22);
        attachClothSheenModel(mat, key, tint, strength);
        const baseN = materialNormal;
        const hasClothMicro = Boolean(src.normalMap && geo.hasAttribute('uv'));
        mat.normalNode = Fn(() => {
          const camDist = length(positionWorld.sub(cameraPosition));
          const geoN = normalize(normalViewGeometry);
          const dpx = dFdx(positionView);
          const dpy = dFdy(positionView);
          // Procedural garment fold depth matching CLOTH_FOLD_GLSL (masked off headwear above neck height).
          const fp = positionGeometry;
          const foldCrease = sin(fp.x.mul(58.0).add(sin(fp.y.mul(6.5).add(fp.z.mul(9.0))).mul(1.7)).add(fp.z.mul(31.0)));
          const foldFine = sin(fp.x.mul(131.0).sub(fp.z.mul(73.0)).add(fp.y.mul(11.0))).mul(0.28);
          const foldHang = float(0.55).add(sin(fp.y.mul(4.3).add(0.6)).mul(0.45));
          const foldH = foldCrease.mul(0.72).add(foldFine).mul(foldHang);
          const foldMask = float(1.0).sub(smoothstep(float(1.38), float(1.48), fp.y));
          const graze = smoothstep(float(0.16), float(0.44), abs(dot(geoN, normalize(positionViewDirection))));
          const foldFade = float(1.0).sub(smoothstep(float(2.2), float(7.5), camDist)).mul(foldMask).mul(graze);
          const r1 = cross(dpy, geoN);
          const r2 = cross(geoN, dpx);
          const det = dot(dpx, r1);
          const safeDet = max(abs(det), float(1e-6));
          const sgn = sign(det);
          const detOk = smoothstep(float(1e-6), float(1e-4), abs(det));
          const surfGrad = r1.mul(dFdx(foldH)).add(r2.mul(dFdy(foldH))).mul(sgn).div(safeDet);
          const foldN = normalize(baseN.sub(surfGrad.mul(float(0.012).mul(foldFade).mul(detOk))));
          if (!hasClothMicro) return foldN;
          const fade = float(1.0).sub(smoothstep(float(0.5), float(6.5), camDist)).mul(detailReadyNode);
          const dux = dFdx(uv());
          const duy = dFdy(uv());
          const tView = normalize(r1.mul(dux.x).add(r2.mul(duy.x)).mul(sgn).div(safeDet).add(vec3(1e-6, 0.0, 0.0)));
          const bView = normalize(r1.mul(dux.y).add(r2.mul(duy.y)).mul(sgn).div(safeDet).add(vec3(0.0, 1e-6, 0.0)));
          const cm = clothMicroTex.sample(uv().mul(8.5)).xyz.mul(2.0).sub(1.0);
          const cAmt = float(0.30).mul(fade).mul(detOk);
          return normalize(foldN.add(tView.mul(cm.x.mul(cAmt)).add(bView.mul(cm.y.mul(cAmt)))));
        })();
        if (key === 'tb-cloth-sheen-night') {
          const moon = bindUniform(meta?.uNightMoon, new THREE.Vector3(0, 0, 0));
          const warm = bindUniform(meta?.uNightWarm, new THREE.Vector3(0, 0, 0));
          mat.emissiveNode = diffuseColor.rgb.mul(moon.mul(0.85).add(warm.mul(0.28)));
        }
        break;
      }
      case 'tb-human-surface': {
        const surf = geo.hasAttribute('aSurf') ? attribute('aSurf', 'float') : float(0);
        const humanTime = bindUniform(
          (meta as { uTbHumanTime?: Ref } | undefined)?.uTbHumanTime,
          0,
        );
        const isEye = surf.greaterThan(0.9);
        const isHair = surf.greaterThan(0.7).and(surf.lessThanEqual(0.9));
        const isSkin = surf.greaterThan(0.5).and(surf.lessThanEqual(0.7));
        const isVelvet = surf.greaterThan(0.3).and(surf.lessThanEqual(0.5));
        const isSilk = surf.greaterThan(0.1).and(surf.lessThanEqual(0.3));
        const rootWorld = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz;
        mat.positionNode = Fn(() => {
          const isCloth = surf.lessThan(0.5);
          const isLower = positionGeometry.y.greaterThan(0.06).and(positionGeometry.y.lessThan(0.62));
          const hemAmt = float(1.0).sub(smoothstep(float(0.14), float(0.62), positionGeometry.y)).mul(smoothstep(float(0.04), float(0.12), positionGeometry.y));
          const phase = humanTime.mul(1.65).add(rootWorld.x.mul(0.7)).add(rootWorld.z.mul(0.9));
          const sx = sin(phase.add(positionGeometry.y.mul(3.0))).mul(0.011).mul(hemAmt);
          const sz = cos(phase.mul(0.8).add(positionGeometry.x.mul(4.0))).mul(0.008).mul(hemAmt);
          return positionLocal.add(select(isCloth.and(isLower), vec3(sx, 0, sz), vec3(0)));
        })();
        const skinGrain = sin(positionWorld.x.mul(420.0)).mul(cos(positionWorld.y.mul(420.0).add(positionWorld.z.mul(380.0)))).mul(0.025);
        const weaveGrain = sin(positionWorld.x.mul(160.0).add(positionWorld.y.mul(120.0))).mul(0.03);
        const blinkSeed = fract(sin(dot(rootWorld.xz, vec2(12.9898, 78.233))).mul(43758.5453));
        const blinkCycle = mod(humanTime.add(blinkSeed.mul(7.0)), float(3.6).add(blinkSeed.mul(2.4)));
        const blink = smoothstep(float(0), float(0.05), blinkCycle).mul(float(1).sub(smoothstep(float(0.07), float(0.14), blinkCycle)));
        const hAng = atan(positionGeometry.x, positionGeometry.z);
        const hStrand = float(0.5).add(sin(hAng.mul(165.0).add(sin(positionGeometry.y.mul(28.0)).mul(1.4))).mul(0.35)).add(sin(hAng.mul(340.0).sub(positionGeometry.y.mul(14.0))).mul(0.15));
        const eyeCol = mix(diffuseColor.rgb, vec3(0.42, 0.25, 0.16), blink.mul(0.92));
        mat.colorNode = select(isEye, eyeCol, select(isHair, diffuseColor.rgb.mul(float(0.88).add(hStrand.mul(0.22))), diffuseColor.rgb));
        mat.roughnessNode = select(
          isEye, float(0.09),
          select(isHair, float(0.86),
            select(isSkin, clamp(float(0.56).add(skinGrain), float(0.44), float(0.68)),
              select(isVelvet, float(0.88),
                select(isSilk, float(0.44), max(float(0.82).add(weaveGrain), float(0.78)))))),
        );
        const sheenStr = select(
          isEye, float(0.0),
          select(isHair, float(0.18),
            select(isSkin, float(0.10),
              select(isVelvet, float(0.38),
                select(isSilk, float(0.34), float(0.18))))),
        );
        const sheenTint = select(
          isHair, vec3(0.90, 0.80, 0.68),
          select(isSkin, vec3(1.0, 0.86, 0.76),
            select(isVelvet, vec3(0.78, 0.80, 0.88),
              select(isSilk, vec3(0.88, 0.90, 0.96), vec3(0.94, 0.91, 0.86)))),
        );
        attachSkinSSSModel(mat, 'tb-human-surface-sss', 0.38, 0.24, 0.30, select(isSkin, float(1), float(0)));
        attachClothSheenModel(mat, 'tb-human-surface-sheen', sheenTint, sheenStr);
        {
          const isGarment = surf.lessThanEqual(0.5);
          const baseN = materialNormal;
          mat.normalNode = Fn(() => {
            const camDist = length(positionWorld.sub(cameraPosition));
            const geoN = normalize(normalViewGeometry);
            const graze = smoothstep(float(0.16), float(0.44), abs(dot(geoN, normalize(positionViewDirection))));
            const fp = positionGeometry;
            const foldCrease = sin(fp.x.mul(58.0).add(sin(fp.y.mul(6.5).add(fp.z.mul(9.0))).mul(1.7)).add(fp.z.mul(31.0)));
            const foldFine = sin(fp.x.mul(131.0).sub(fp.z.mul(73.0)).add(fp.y.mul(11.0))).mul(0.28);
            const foldHang = float(0.55).add(sin(fp.y.mul(4.3).add(0.6)).mul(0.45));
            const foldH = foldCrease.mul(0.72).add(foldFine).mul(foldHang);
            const foldMask = select(isGarment, float(1.0).sub(smoothstep(float(1.38), float(1.48), fp.y)), float(0.0));
            const foldFade = float(1.0).sub(smoothstep(float(2.2), float(7.5), camDist)).mul(foldMask).mul(graze);
            const hairH = sin(hAng.mul(165.0).add(sin(fp.y.mul(28.0)).mul(1.4))).mul(0.70).add(sin(hAng.mul(340.0).sub(fp.y.mul(14.0))).mul(0.30));
            const hairFade = select(isHair, float(1.0).sub(smoothstep(float(0.8), float(6.5), camDist)), float(0.0)).mul(graze);
            const heightField = select(isHair, hairH, foldH);
            const strength = select(isHair, float(0.008).mul(hairFade), float(0.011).mul(foldFade));
            const dpx = dFdx(positionView);
            const dpy = dFdy(positionView);
            const r1 = cross(dpy, geoN);
            const r2 = cross(geoN, dpx);
            const det = dot(dpx, r1);
            const safeDet = max(abs(det), float(1e-6));
            const sgn = sign(det);
            const detOk = smoothstep(float(1e-6), float(1e-4), abs(det));
            const surfGrad = r1.mul(dFdx(heightField)).add(r2.mul(dFdy(heightField))).mul(sgn).div(safeDet);
            const microFade = float(1.0).sub(smoothstep(float(0.4), float(6.5), camDist)).mul(detailReadyNode).mul(graze).mul(detOk);
            const cm = clothMicroTex.sample(fp.xy.mul(6.5).add(fp.zy.mul(2.5))).xyz.mul(2.0).sub(1.0);
            const sm = skinMicroTex.sample(fp.xy.mul(9.0).add(fp.zy.mul(4.5))).xyz.mul(2.0).sub(1.0);
            const microXY = select(isGarment, cm.xy.mul(0.14), select(isSkin, sm.xy.mul(0.12), vec2(0)));
            const tRef = select(abs(geoN.y).lessThan(0.9), vec3(0.0, 1.0, 0.0), vec3(1.0, 0.0, 0.0));
            const tBasis = normalize(cross(tRef, geoN));
            const bBasis = cross(geoN, tBasis);
            const microN = baseN.sub(surfGrad.mul(strength.mul(detOk))).add(tBasis.mul(microXY.x).add(bBasis.mul(microXY.y)).mul(microFade));
            return normalize(microN);
          })();
        }
        break;
      }
      case 'living-avodah-cloth-warm': {
        const warm = bindUniform(meta?.uNightWarm, new THREE.Vector3(0, 0, 0));
        mat.emissiveNode = diffuseColor.rgb.mul(max(warm.mul(1.26), vec3(0.10, 0.06, 0.02)));
        break;
      }
      case 'living-avodah-cloth': {
        const moon = bindUniform(meta?.uNightMoon, new THREE.Vector3(0, 0, 0));
        mat.emissiveNode = diffuseColor.rgb.mul(moon);
        break;
      }
      case 'living-avodah-stuff': {
        const moon = bindUniform(meta?.uNightMoon, new THREE.Vector3(0, 0, 0));
        const warm = bindUniform(meta?.uNightWarm, new THREE.Vector3(0, 0, 0));
        mat.emissiveNode = diffuseColor.rgb.mul(max(moon, warm.mul(0.45)));
        break;
      }
      case 'har-habayis-head-dual': {
        const hasHairMask = geo.hasAttribute('aHairMask');
        const hairMask = hasHairMask ? attribute('aHairMask', 'float') : float(0);
        if (mesh instanceof THREE.InstancedMesh && mesh.instanceColor && geo.hasAttribute('aDye')) {
          const hasHair = hasHairMask && geo.hasAttribute('aAltColor');
          mat.positionNode = Fn(() => {
            const baseTint = mix(vec3(1), instanceColor, attribute('aDye', 'float'));
            instanceColor.assign(
              hasHair
                ? mix(baseTint, attribute('aAltColor', 'vec3'), hairMask)
                : baseTint,
            );
            return positionLocal;
          })();
        }
        const hAng = atan(positionGeometry.x, positionGeometry.z);
        const hStrand = float(0.5).add(sin(hAng.mul(95.0).add(sin(positionGeometry.y.mul(18.0)).mul(1.1))).mul(0.36)).add(sin(hAng.mul(190.0).sub(positionGeometry.y.mul(9.0))).mul(0.14));
        mat.colorNode = select(hairMask.greaterThan(0.5), diffuseColor.rgb.mul(float(0.86).add(hStrand.mul(0.24))), diffuseColor.rgb);
        const dc = diffuseColor.rgb;
        const isSkin = step(dc.g.mul(1.06), dc.r).mul(step(dc.b.mul(1.05), dc.g)).mul(smoothstep(0.08, 0.24, dc.r)).mul(float(1).sub(hairMask));
        attachSkinSSSModel(mat, 'har-habayis-head-dual', 0.36, 0.20, 0.26, isSkin);
        attachClothSheenModel(mat, 'har-habayis-head-dual-hair', vec3(0.88, 0.78, 0.66), hairMask.mul(0.14));
        const bounce = bindUniform(meta?.uNightBounce, new THREE.Vector3(0, 0, 0));
        mat.emissiveNode = diffuseColor.rgb.mul(bounce);
        break;
      }
      case 'har-habayis-props-night': {
        const dc = diffuseColor.rgb;
        const isSkin = step(dc.g.mul(1.06), dc.r).mul(step(dc.b.mul(1.05), dc.g)).mul(smoothstep(0.08, 0.24, dc.r));
        attachSkinSSSModel(mat, 'har-habayis-props-night', 0.36, 0.20, 0.26, isSkin);
        const bounce = bindUniform(meta?.uNightBounce, new THREE.Vector3(0, 0, 0));
        mat.emissiveNode = diffuseColor.rgb.mul(bounce);
        break;
      }
      case 'har-habayis-far-cloth': {
        const lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        const sheenStr = mix(float(0.30), float(0.18), smoothstep(0.08, 0.45, lum));
        const sheenTint = mix(vec3(0.84, 0.86, 0.94), vec3(0.96, 0.92, 0.84), smoothstep(0.08, 0.45, lum));
        attachClothSheenModel(mat, 'har-habayis-far-cloth', sheenTint, sheenStr);
        const bounce = bindUniform(meta?.uNightBounce, new THREE.Vector3(0, 0, 0));
        mat.emissiveNode = diffuseColor.rgb.mul(bounce);
        break;
      }
      case 'kohanim-yarn': {
        const band = coords.x.greaterThan(19.5);
        const fruit = coords.x.greaterThan(9.5).and(coords.x.lessThanEqual(19.5));
        const lane = coords.x.mul(6);
        const thread = select(fruit, coords.x.mul(24).add(coords.y.mul(9)), coords.x.mul(2).add(coords.y));
        const width = select(band, fwidth(coords.y).add(fwidth(lane)), fwidth(thread));
        const around = select(band, coords.y.add(abs(mod(lane, 2).sub(1)).mul(0.9)), thread);
        const clear = float(1).sub(smoothstep(0.3, 0.8, width));
        const ridge = pow(abs(sin(around.mul(Math.PI))), 0.7)
          .mul(select(band, sqrt(abs(sin(lane.mul(Math.PI)))).mul(0.45).add(0.55), float(1)));
        const dye = mod(floor(around.div(4)), 3);
        const woolColor = (hex: number) => {
          const c = new THREE.Color(hex);
          return vec3(c.r, c.g, c.b);
        };
        const blue = woolColor(0x1a4b8c), purple = woolColor(0x6b1f5c), red = woolColor(0xa81c2c);
        const wool = select(dye.lessThan(0.5), blue, select(dye.lessThan(1.5), purple, red));
        const blend = mix(wool, blue.add(purple).add(red).div(3), smoothstep(1.2, 3.6, width));
        mat.vertexColors = false;
        mat.colorNode = select(fruit, blend.mul(1.5), vertex.rgb).mul(mix(float(1), ridge.mul(0.78).add(0.42), clear));
        mat.roughnessNode = clear.mul(float(0.5).sub(ridge)).mul(0.08).add(src.roughness);
        const height = ridge.mul(select(fruit, float(0.0005), select(band, float(0.0004), float(0.0009))));
        const dx = dFdx(positionView), dy = dFdy(positionView);
        const r1 = cross(dy, normalView), r2 = cross(normalView, dx);
        const det = dot(dx, r1);
        const slope = dFdx(height).mul(r1).add(dFdy(height).mul(r2));
        mat.normalNode = normalize(normalView.mul(max(abs(det), 1e-12)).sub(slope.mul(sign(det)).mul(clear)));
        break;
      }
      case 'kohanim-stones':
      case 'kohanim-eye':
      case 'hero-eye-cornea': {
        // Scene environment maps bypass envMapIntensity in r187. Attenuate only
        // indirect specular, leaving the sun, lamp glints and diffuse light intact.
        if (key === 'kohanim-stones') {
          mat.vertexColors = false;
          mat.opacityNode = float(1);
        }
        // The overridden lighting model isn't part of the normal child-node cache key.
        const baseKey = mat.customProgramCacheKey.bind(mat);
        mat.customProgramCacheKey = () => key + '/' + baseKey();
        const setup = mat.setupLightingModel.bind(mat);
        mat.setupLightingModel = () => {
          const model = setup();
          const indirect = model.indirect.bind(model);
          model.indirect = builder => {
            indirect(builder);
            const { reflectedLight, radiance } = builder.context as {
              reflectedLight: Record<'directDiffuse' | 'indirectDiffuse' | 'indirectSpecular', Node<'vec3'>>;
              radiance: Node<'vec3'>;
            };
            if (key === 'kohanim-eye' || key === 'hero-eye-cornea') {
              reflectedLight.indirectSpecular.mulAssign(key === 'hero-eye-cornea' ? 0.28 : 0.3);
              (model.clearcoatSpecularIndirect as Node<'vec3'> | null)?.mulAssign(0.22);
            } else {
              const entering = reflectedLight.directDiffuse.add(reflectedLight.indirectDiffuse);
              reflectedLight.indirectDiffuse.assign(cutStone({ coords, tint: vertex, seen: positionView, entering, radiance }) as Node<'vec3'>);
              reflectedLight.directDiffuse.assign(vec3(0));
            }
          };
          return model;
        };
        break;
      }
      case 'hero-skin-sss': {
        attachSkinSSSModel(mat, key, 0.38, 0.24, 0.30);
        if (src.normalMap && geo.hasAttribute('uv')) {
          const baseN = materialNormal;
          mat.normalNode = Fn(() => {
            const camDist = length(positionWorld.sub(cameraPosition));
            const fade = float(1.0).sub(smoothstep(float(0.4), float(4.5), camDist)).mul(detailReadyNode);
            const geoN = normalize(normalViewGeometry);
            const dpx = dFdx(positionView);
            const dpy = dFdy(positionView);
            const dux = dFdx(uv());
            const duy = dFdy(uv());
            const r1 = cross(dpy, geoN);
            const r2 = cross(geoN, dpx);
            const det = dot(dpx, r1);
            const safeDet = max(abs(det), float(1e-6));
            const sgn = sign(det);
            const detOk = smoothstep(float(1e-6), float(1e-4), abs(det));
            const tView = normalize(r1.mul(dux.x).add(r2.mul(duy.x)).mul(sgn).div(safeDet).add(vec3(1e-6, 0.0, 0.0)));
            const bView = normalize(r1.mul(dux.y).add(r2.mul(duy.y)).mul(sgn).div(safeDet).add(vec3(0.0, 1e-6, 0.0)));
            const sm = skinMicroTex.sample(uv().mul(6.0)).xyz.mul(2.0).sub(1.0);
            const sAmt = float(0.24).mul(fade).mul(detOk);
            return normalize(baseN.add(tView.mul(sm.x.mul(sAmt)).add(bView.mul(sm.y.mul(sAmt)))));
          })();
        }
        break;
      }
      case 'hero-cloth-sheen': {
        const tint = bindUniform(meta?.uSheenTint, new THREE.Color(0xede6da));
        const strength = bindUniform(meta?.uSheenStrength, 0.28);
        attachClothSheenModel(mat, key, tint, strength);
        if (src.normalMap && geo.hasAttribute('uv')) {
          const baseN = materialNormal;
          mat.normalNode = Fn(() => {
            const camDist = length(positionWorld.sub(cameraPosition));
            const fade = float(1.0).sub(smoothstep(float(0.5), float(6.0), camDist)).mul(detailReadyNode);
            const geoN = normalize(normalViewGeometry);
            const dpx = dFdx(positionView);
            const dpy = dFdy(positionView);
            const dux = dFdx(uv());
            const duy = dFdy(uv());
            const r1 = cross(dpy, geoN);
            const r2 = cross(geoN, dpx);
            const det = dot(dpx, r1);
            const safeDet = max(abs(det), float(1e-6));
            const sgn = sign(det);
            const detOk = smoothstep(float(1e-6), float(1e-4), abs(det));
            const tView = normalize(r1.mul(dux.x).add(r2.mul(duy.x)).mul(sgn).div(safeDet).add(vec3(1e-6, 0.0, 0.0)));
            const bView = normalize(r1.mul(dux.y).add(r2.mul(duy.y)).mul(sgn).div(safeDet).add(vec3(0.0, 1e-6, 0.0)));
            const cm = clothMicroTex.sample(uv().mul(7.5)).xyz.mul(2.0).sub(1.0);
            const cAmt = float(0.26).mul(fade).mul(detOk);
            return normalize(baseN.add(tView.mul(cm.x.mul(cAmt)).add(bView.mul(cm.y.mul(cAmt)))));
          })();
        }
        break;
      }
      case 'hero-hair-aniso':
      case 'kohanim-hair-aniso': {
        const isKohanim = key === 'kohanim-hair-aniso';
        const baseKey = mat.customProgramCacheKey.bind(mat);
        mat.customProgramCacheKey = () => key + '/' + baseKey();
        const setup = mat.setupLightingModel.bind(mat);
        mat.setupLightingModel = () => {
          const model = setup();
          const indirect = model.indirect.bind(model);
          model.indirect = (builder) => {
            indirect(builder);
            const { reflectedLight } = builder.context as {
              reflectedLight: Record<'directDiffuse' | 'indirectDiffuse' | 'indirectSpecular', Node<'vec3'>>;
            };
            const vDir = normalize(positionViewDirection);
            const n = normalize(normalView);
            const tVec = normalize(vec3(0.0, 1.0, 0.0).sub(n.mul(n.y)).add(vec3(1e-5)));
            const h1 = normalize(vDir.add(normalize(vec3(0.35, 0.85, 0.40))));
            const tdh1 = dot(tVec, h1);
            const spec1 = pow(sqrt(max(float(0.0), float(1.0).sub(tdh1.mul(tdh1)))), float(isKohanim ? 26.0 : 28.0)).mul(isKohanim ? 0.14 : 0.16);
            const h2 = normalize(vDir.add(normalize(vec3(0.35, 0.55, 0.55))));
            const tdh2 = dot(tVec, h2);
            const spec2 = pow(sqrt(max(float(0.0), float(1.0).sub(tdh2.mul(tdh2)))), float(10.0)).mul(isKohanim ? 0.08 : 0.09);
            reflectedLight.indirectSpecular.addAssign(
              max(diffuseColor.rgb, vec3(isKohanim ? 0.16 : 0.18)).mul(spec2).add(vec3(0.95, 0.87, 0.76).mul(spec1)),
            );
          };
          return model;
        };
        if (isKohanim) {
          const moon = bindUniform(meta?.uNightMoon, new THREE.Vector3(0, 0, 0));
          const warm = bindUniform(meta?.uNightWarm, new THREE.Vector3(0, 0, 0));
          mat.emissiveNode = diffuseColor.rgb.mul(moon.mul(0.85).add(warm.mul(0.28)));
        }
        break;
      }
      case 'machtah-coals': {
        mat.vertexColors = false;
        mat.colorNode = mix(vec3(0.022, 0.018, 0.016), vec3(0.34, 0.315, 0.29), vertex.g);
        mat.emissiveNode = materialEmissive.mul(vertex.r).mul(vertex.r.mul(0.65).add(0.35))
          .mul(vec3(1, vertex.r.mul(1.15).add(0.52), 0.95));
        break;
      }
      case 'people-of-the-service':
      case 'avodah-congregation':
      case 'festival-paint':
      case 'festival-paint-beacon':
      case 'festival-card': {
        const time = bindUniform(meta?.uTime, 0);
        const cast = key === 'people-of-the-service';
        const warmBeacon = key === 'festival-paint-beacon';
        const paint = key === 'festival-paint' || warmBeacon;
        const origin = matrix ? matrix.mul(vec4(0, 0, 0, 1)).xyz : vec3(0);
        const place = positionGeometry;
        mat.positionNode = Fn(() => {
          if ((paint || key === 'avodah-congregation') && mesh instanceof THREE.InstancedMesh && mesh.instanceColor) {
            instanceColor.assign(mix(vec3(1), instanceColor, coords.x));
          }
          let motion: Node<'vec3'>;
          if (cast) {
            const moves = max(coords.x.negate(), 0), waved = step(0.02, moves);
            const phase = dot(place, mix(vec3(0.9, 0, 1.3), vec3(4, 7, 5), waved));
            const x = sin(time.mul(waved.mul(2.57).add(0.83)).add(phase));
            const z = sin(time.mul(waved.mul(2.03).add(0.67)).add(phase.mul(1.31)).add(1));
            motion = vec3(x, 0, z.mul(0.8)).mul(moves);
          } else if (key === 'avodah-congregation') {
            motion = vec3(0, 0, coords.y.mul(sin(time.mul(0.93).add(dot(origin.xz, vec2(2.17, 3.51))))));
          } else {
            const sway = geo.hasAttribute('aSway') ? attribute('aSway', 'vec2') : vec2(0);
            const phase = sway.x.add(dot(origin, paint ? vec3(1.7, 0.9, 2.3) : vec3(0.37, 0, 0.53)));
            motion = (paint
              ? vec3(sin(time.mul(0.83).add(phase)).mul(0.011), 0, sin(time.mul(0.67).add(phase.mul(1.31))).mul(0.009))
              : vec3(sin(time.mul(1.1).add(phase)).add(sin(time.mul(2.7).add(phase.mul(2.1))).mul(0.4)),
                0, sin(time.mul(0.9).add(phase.mul(1.7))).mul(0.7))).mul(sway.y);
          }
          return positionLocal.add(matrix ? matrix.mul(vec4(motion, 0)).xyz : motion);
        })();
        if (cast || paint) {
          const metal = cast ? clamp(coords.x, 0, 1) : coords.y;
          const grain = grain3(place.mul(cast ? vec3(58, 34, 58) : vec3(13, 9, 13))).sub(0.5);
          mat.colorNode = materialColor.mul(grain.mul(mix(float(cast ? 0.15 : 0.2), float(cast ? 0.06 : 0.1), metal)).add(1));
          mat.roughnessNode = mix(float(src.roughness), grain.mul(cast ? 0.1 : 0.16).add(cast ? 0.28 : 0.27), metal);
          mat.metalnessNode = metal;
          if (cast) {
            const flicker = grain2(vec2(time.mul(2.3), place.x.mul(0.4))).mul(0.4).add(0.8);
            mat.emissiveNode = diffuseColor.rgb.mul(vec3(1, 0.42, 0.13)).mul(coords.y).mul(flicker);
          } else if (paint) {
            const simchah = bindUniform(meta?.uSimchah, 0);
            const n = normalize(normalView);
            const viewDir = normalize(positionView.negate());
            const rim = pow(float(1).sub(clamp(abs(dot(n, viewDir)), 0, 1)), 1.8);
            const upFill = clamp(n.y.mul(0.5).add(0.5), 0, 1);
            let emissive = vec3(1.0, 0.62, 0.20).mul(simchah).mul(float(0.28).add(upFill.mul(0.42)).add(rim.mul(0.55)));
            if (warmBeacon) {
              const beaconRim = pow(float(1).sub(clamp(abs(dot(n, viewDir)), 0, 1)), 2.0);
              emissive = emissive.add(
                diffuseColor.rgb.mul(vec3(1.05, 0.62, 0.24)).mul(float(0.20).add(upFill.mul(0.48)).add(beaconRim.mul(0.55))),
              );
            }
            mat.emissiveNode = emissive;
          }
        }
        break;
      }
      case 'sukkos-warm-cloth': {
        const n = normalize(normalView);
        const rim = pow(float(1).sub(clamp(abs(dot(n, normalize(positionView.negate()))), 0, 1)), 2.0);
        const upFill = clamp(n.y.mul(0.5).add(0.5), 0, 1);
        mat.emissiveNode = diffuseColor.rgb.mul(vec3(0.95, 0.56, 0.22)).mul(float(0.12).add(upFill.mul(0.34)).add(rim.mul(0.42)));
        break;
      }
      case 'chanukah-warm-bounce':
        mat.emissiveNode = diffuseColor.rgb.mul(vec3(0.30, 0.19, 0.08));
        break;
      case 'herodian-rubble-warm':
        mat.emissiveNode = diffuseColor.rgb.mul(vec3(0.14, 0.09, 0.04));
        break;
      case 'kotel-warm-bounce':
        mat.emissiveNode = diffuseColor.rgb.mul(vec3(0.24, 0.15, 0.07));
        break;
      // The liquid blood of the Korbanos: `fluidMaterial` in src/builders/bloodFluidCache.ts, with the same numbers out of `userData.tsl`.
      case 'korban-blood-fluid': {
        const fluid = attribute('fluid', 'vec2');
        const [sigma, core, ruby] = [bindUniform(meta?.uSigma, new THREE.Vector3()), bindUniform(meta?.uCore, new THREE.Color()), bindUniform(meta?.uRuby, new THREE.Color())];
        const [through, foam] = [bindUniform(meta?.uThrough, 0), bindUniform(meta?.uFoam, 0)];
        // Beer and Lambert: the longer the way through the blood, the less light is left, and of the red the most.
        const way = max(fluid.x, 0).div(max(abs(dot(normalViewGeometry, positionViewDirection)), 0.35));
        const glow = ruby.mul(exp(sigma.mul(way).negate()));
        mat.colorNode = materialColor.mul(core.add(glow));
        mat.roughnessNode = materialRoughness.add(foam.mul(fluid.y).mul(exp(fluid.x.mul(-260))));
        const setup = mat.setupLightingModel.bind(mat);
        mat.setupLightingModel = () => {
          const model = setup();
          const direct = model.direct.bind(model);
          model.direct = (lightData, builder) => {
            direct(lightData, builder);
            // The sun behind a thin sheet shines through it.
            const { lightDirection, lightColor, reflectedLight } = lightData as unknown as {
              lightDirection: Node<'vec3'>; lightColor: Node<'vec3'>; reflectedLight: Record<'directDiffuse', Node<'vec3'>>;
            };
            reflectedLight.directDiffuse.addAssign(lightColor.mul(glow).mul(saturate(dot(normalView, lightDirection).negate()).mul(through).mul(1 / Math.PI)));
          };
          return model;
        };
        break;
      }
      default:
        mat.userData.tslFallback = true;
    }
    return mat;
  };

  const createGenericShaderNodeMaterial = (src: THREE.ShaderMaterial, mat: MeshBasicNodeMaterial): MeshBasicNodeMaterial => {
    mat.name = src.name ? `${src.name} [TSL]` : 'effect [TSL]';
    mat.side = src.side;
    mat.transparent = src.transparent;
    mat.depthWrite = src.depthWrite;
    mat.depthTest = src.depthTest;
    mat.visible = src.visible;
    mat.fog = src.fog;

    if (src.name === 'har-habayis-target') {
      mat.visible = false;
      bridgeShaderHandle(src, mat);
      return mat;
    }

    // Unknown effects stay visible and auditable until explicitly ported.
    const u = src.uniforms ?? {};
    const lowerName = (src.name || '').toLowerCase();
    const isWarmEffect = lowerName.includes('flame') || lowerName.includes('fire') || 'uGlow' in u;
    const uColor = u.uColor?.value instanceof THREE.Color
      ? bindUniform(u.uColor, u.uColor.value.clone())
      : uniform(isWarmEffect ? new THREE.Color(1.4, 0.62, 0.16) : new THREE.Color(0.95, 0.90, 0.78));

    mat.blending = isWarmEffect ? THREE.AdditiveBlending : THREE.NormalBlending;
    mat.colorNode = uColor;
    mat.opacityNode = float(src.transparent ? 0.55 : 1.0);
    mat.userData.tslFallback = true;
    bridgeShaderHandle(src, mat);
    return mat;
  };

  // -------------------------------------------------------------------------
  // Dispatch: Map any legacy GLSL material to its TSL NodeMaterial counterpart
  // -------------------------------------------------------------------------
  const convertMaterial = (
    src: THREE.Material,
    mesh: THREE.Mesh,
  ): THREE.Material => {
    const geometry = mesh.geometry;
    const noColor = src.vertexColors && !geometry.hasAttribute('color');
    const isNode = 'isNodeMaterial' in src && src.isNodeMaterial;
    const isShader = src instanceof THREE.ShaderMaterial;
    // A surface of the rooms needs its room probe, even when it has no shader patch of its own.
    const inRoom = src instanceof THREE.MeshStandardMaterial && !!src.defines && 'TB_INDOOR_SURFACE' in src.defines;
    const custom = inRoom || src.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile;
    // A text field of the material is part of the program key of three; what is in `defines` is not.
    const lamps = 'defines' in src && src.defines && 'TB_NO_POINT_LIGHTS' in (src.defines as object) ? 'off' : 'on';
    if (!noColor && (isNode || (!isShader && !custom))) return Object.assign(src, { tbLamps: lamps });

    // Keep variants independent when one material is shared across different LOD geometries.
    const layout = ['color', 'aSway', 'course', 'aStone', 'aTowerMix', 'aWallTop', 'aLeaf', 'aDye', 'aHairMask', 'aTrimMask', 'aAltColor', 'aShore', 'uv', 'normal', 'aSlice', 'aIsSpark', 'aKind', 'aGrain', 'aLog', 'aTilt', 'aSeed', 'aShape', 'aOffset'];
    const key = [noColor, mesh instanceof THREE.InstancedMesh,
      mesh instanceof THREE.InstancedMesh && !!mesh.instanceColor,
      ...layout.map(name => geometry.getAttribute(name)?.itemSize ?? 0)].join('/');
    let variants = converted.get(src);
    const cached = variants?.get(key);
    if (cached) return cached;
    if (!variants) converted.set(src, variants = new Map());

    let nodeMat: THREE.Material;
    if (isNode || (!isShader && !custom)) {
      nodeMat = src.clone();
      if (nodeMat instanceof THREE.MeshStandardMaterial) {
        nodeMat.defines = { ...nodeMat.defines, TB_NO_POINT_LIGHTS: '' };
      }
    } else if (isShader) {
      const sm = src;
      const u = sm.uniforms ?? {};
      const name = sm.name || mesh.name;
      const kind = (sm.userData?.tsl as { kind?: unknown } | undefined)?.kind;

      if (kind === 'ray-marched-volume') {
        nodeMat = createVolumePlume(sm, geometry, mesh);
      } else if (kind === 'azarah_dust_motes') {
        const mat = new PointsNodeMaterial();
        mat.transparent = true;
        mat.depthWrite = false;
        mat.blending = THREE.AdditiveBlending;
        mat.sizeAttenuation = false;
        mat.sizeNode = float(3);
        const center = geometry.hasAttribute('aCenter') ? attribute('aCenter', 'vec3') : positionGeometry;
        const a = bindUniform(u.uTime, 0).mul(0.39).add(center.x).add(center.z);
        const drift = weatherWind.mul(sin(a.mul(0.4)));
        mat.positionNode = center.add(vec3(sin(a), cos(a.mul(0.73)), sin(a.mul(0.6))).mul(0.24)).add(vec3(drift.x, 0, drift.y));
        mat.colorNode = vec3(1, 0.72, 0.29);
        mat.opacityNode = float(1).sub(smoothstep(0, 0.5, length(uv().sub(0.5)))).mul(bindUniform(u.uFade, 0));
        nodeMat = mat;
      } else if (kind === 'rain_streaks') {
        const mat = new LineBasicNodeMaterial();
        mat.transparent = true;
        mat.depthWrite = false;
        const velocity = vec3(weatherWind.x.mul(3), -12, weatherWind.y.mul(3));
        const offset = positionGeometry.add(velocity.mul(weatherTime)).sub(cameraPosition).add(16);
        mat.positionNode = fract(offset.div(32)).mul(32).sub(16).add(cameraPosition)
          .add(velocity.mul(attribute('aEnd', 'float').mul(0.026)));
        mat.colorNode = vec3(0.66, 0.78, 0.91);
        mat.opacityNode = select(sheltered(positionWorld), float(0), rain.mul(0.29));
        nodeMat = mat;
      } else if (kind === 'ari-ravutz-fire') {
        nodeMat = createAriRavutzFireMaterial(sm);
      } else if (kind === 'avodah-sunbeams') {
        nodeMat = createAvodahSunbeamMaterial(sm);
      } else if (kind === 'avodah-motes' && mesh instanceof THREE.InstancedMesh) {
        nodeMat = createAvodahMotesMaterial(sm);
      } else if (name === 'sky-dome' || 'uSkyMap' in u) {
        mesh.renderOrder = 1000;
        mesh.frustumCulled = false;
        nodeMat = createSkyDomeMaterial(options.skyUniforms, true);
        bridgeShaderHandle(sm, nodeMat as MeshBasicNodeMaterial);
      } else if (geometry.hasAttribute('uv') && geometry.hasAttribute('normal') && (name === 'sunbeam' || ('uSoftness' in u && 'uDust' in u))) {
        nodeMat = createSunbeamMaterial(sm);
      } else if (geometry.hasAttribute('uv') && (name === 'soot' || 'uSoot' in u)) {
        nodeMat = createSootMaterial(sm);
      } else if (geometry.hasAttribute('aSlice') && (name === 'flames' || 'uSliceDepth' in u)) {
        nodeMat = createAltarFlameMaterial(sm, geometry.hasAttribute('aIsSpark'));
      } else if (geometry.getAttribute('aSeed')?.itemSize === 4 && 'uRadius' in u && 'uRise' in u && 'uSize' in u) {
        nodeMat = createSparkMaterial(sm);
      } else if (geometry.hasAttribute('uv') && (name === 'altar-smoke-pillar' || ('uHeight' in u && 'uHalfWidth' in u && 'uFireGlow' in u))) {
        nodeMat = createSmokePillarMaterial(sm);
      } else if (geometry.hasAttribute('uv') && geometry.hasAttribute('aShape') && geometry.hasAttribute('aOffset') && 'uLean' in u && 'uGlow' in u) {
        nodeMat = createKetoresWispMaterial(sm);
      } else if (geometry.getAttribute('aSeed')?.itemSize === 4 && 'uHeight' in u && 'uGlow' in u && !('uHalfWidth' in u)) {
        nodeMat = createKetoresMoteMaterial(sm);
      } else if (geometry.hasAttribute('normal') && 'uTilt' in u && 'uSeed' in u) {
        nodeMat = createMenorahFlameMaterial(sm, mesh);
      } else if ('uFlicker' in u && 'uSize' in u) {
        nodeMat = createMenorahHaloMaterial(sm, mesh);
      } else if (name === 'sacred-glow-halo' || (geometry.hasAttribute('aCenter') && geometry.hasAttribute('aColor') && geometry.hasAttribute('aSize') && geometry.hasAttribute('aAlpha') && ('uMap' in u || 'uTex' in u || 'uGlow' in u))) {
        nodeMat = createSacredGlowHaloMaterial(sm);
      } else if ((kind === 'story-fire-column' || name === 'story-fire-column') && geometry.hasAttribute('color')) {
        nodeMat = createStoryFireColumnMaterial(sm);
      } else if (kind === 'story-fire-column' || name === 'story-fire-column') {
        nodeMat = createStoryFireColumnMaterial(sm, false);
      } else if (kind === 'story-fresnel-glow' || ('uPower' in u && 'uColor' in u && 'uOpacity' in u)) {
        nodeMat = createStoryFresnelGlowMaterial(sm);
      } else if (name === 'keilim-studio-dome') {
        nodeMat = createKeilimStudioDomeMaterial(sm);
      } else if (name === 'keilim-gallery-floor') {
        nodeMat = createKeilimGalleryFloorMaterial(sm);
      } else {
        nodeMat = createStageEffect(sm);
      }
    } else if (src instanceof THREE.MeshStandardMaterial) {
      const cacheKey = typeof src.customProgramCacheKey === 'function' ? src.customProgramCacheKey() : '';
      const tslMeta = src.userData?.tsl as { amount?: number; metres?: number; roughAmount?: number; weathering?: number; isGold?: boolean; polish?: number; burnish?: number; land?: boolean } | undefined;

      if (cacheKey === 'tb-macro') {
        nodeMat = createMacroStandardMaterial(
          src,
          tslMeta?.amount ?? 0.12,
          tslMeta?.metres ?? 11,
          tslMeta?.roughAmount ?? 1.0,
          tslMeta?.weathering ?? 0.8,
          false,
          false,
          tslMeta?.polish,
          0,
          Boolean(tslMeta?.land) && src.vertexColors && geometry.hasAttribute('color'),
        );
      } else if (cacheKey === 'tb-macro-stone') {
        nodeMat = createMacroStandardMaterial(
          src,
          tslMeta?.amount ?? 0.12,
          tslMeta?.metres ?? 11,
          tslMeta?.roughAmount ?? 1.0,
          tslMeta?.weathering ?? 0.8,
          false,
          geometry.hasAttribute('uv'),
          tslMeta?.polish,
        );
      } else if (cacheKey === 'tb-herodian-ashlar' || cacheKey === 'tb-herodian-ashlar-local') {
        nodeMat = createMacroStandardMaterial(
          src,
          tslMeta?.amount ?? 0.09,
          tslMeta?.metres ?? 13,
          tslMeta?.roughAmount ?? 1.0,
          tslMeta?.weathering ?? 1.0,
          false,
          geometry.hasAttribute('uv'),
          tslMeta?.polish ?? 0.12,
          0,
          false,
          true,
        );
      } else if (cacheKey === 'tb-gate-sway') {
        const mat = createGenericStandardNodeMaterial(src);
        const gate = world(positionGeometry);
        const outside = abs(gate.z).greaterThan(23).or(gate.x.greaterThan(10)).or(abs(gate.x.add(24.768)).lessThan(0.3));
        const wave = sin(weatherTime.mul(1.35).add(gate.y.mul(0.8)).add(gate.z.mul(0.55)));
        const sway = weatherWind.mul(0.038).mul(length(weatherWind).mul(0.35).add(1)).mul(wave).mul(float(1).sub(uv().y));
        mat.positionNode = positionGeometry.add(select(outside, vec3(sway.x, 0, sway.y), vec3(0)));
        nodeMat = mat;
      } else if (cacheKey === 'tb-macro-gold') {
        nodeMat = createMacroStandardMaterial(
          src,
          tslMeta?.amount ?? 0.05,
          tslMeta?.metres ?? 8,
          tslMeta?.roughAmount ?? 0.35,
          tslMeta?.weathering ?? 0.0,
          true,
          false,
          0,
          tslMeta?.burnish,
        );
      } else if (cacheKey === 'tb-ground' || src.name === 'jerusalem-ground') {
        nodeMat = createGroundMaterial(src);
      } else if (cacheKey === 'tb-foliage' || cacheKey === 'tb-foliage present-day' || src.name === 'hillside-detail') {
        nodeMat = createFoliageMaterial(src, true, mesh);
      } else if (
        cacheKey === 'tb-foliage-opaque' || cacheKey === 'tb-foliage-opaque present-day' || src.name === 'hillside-opaque'
        || cacheKey === 'tb-foliage-rock-opaque' || cacheKey === 'tb-foliage-rock-opaque present-day' || src.name === 'hillside-rock-opaque'
      ) {
        nodeMat = createFoliageMaterial(src, false, mesh);
      } else if (cacheKey === HEMI_IMPOSTOR_CACHE_KEY) {
        nodeMat = createHemiImpostorNodeMaterial(src, mesh);
      } else if (cacheKey.startsWith('tb-water-') || cacheKey === 'festival-film') {
        nodeMat = createWaterMaterial(src, mesh);
      } else if (cacheKey === 'tb-hearth-ash') {
        nodeMat = createHearthMaterial(src, 'ash', mesh);
      } else if (cacheKey === 'tb-hearth-coal') {
        nodeMat = createHearthMaterial(src, 'coal', mesh);
      } else if (cacheKey === 'tb-hearth-log') {
        nodeMat = createHearthMaterial(src, 'log', mesh);
      } else if (cacheKey === 'tb-hearth-hearth') {
        nodeMat = createHearthMaterial(src, 'hearth', mesh);
      } else if (cacheKey === 'tb-beaten-gold-v2' || cacheKey === 'tb-beaten-gold-v3') {
        nodeMat = createBeatenGoldMaterial(src);
      } else if (cacheKey === 'har-habayis-cloth-dye') {
        nodeMat = createHarHabayisClothMaterial(src, mesh);
      } else if (src.onBeforeCompile === THREE.Material.prototype.onBeforeCompile
        || (src.userData?.tbSolidCrossSection && src.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey)) {
        // Here only for its room probe or UV-free 3D solid cross-section: the plain surface needs no custom builder shader.
        nodeMat = createGenericStandardNodeMaterial(src);
      } else {
        nodeMat = createBuilderMaterial(src, mesh, cacheKey);
      }
      const solidKind = src.userData?.tbSolidCrossSection as SolidCrossSectionKind | undefined;
      const isHillsideFoliage = cacheKey === 'tb-foliage-opaque' || cacheKey === 'tb-foliage-opaque present-day' || src.name === 'hillside-opaque'
        || cacheKey === 'tb-foliage-rock-opaque' || cacheKey === 'tb-foliage-rock-opaque present-day' || src.name === 'hillside-rock-opaque';
      if (solidKind && nodeMat instanceof MeshStandardNodeMaterial && !isHillsideFoliage) {
        applySolidCrossSection(
          nodeMat,
          solidKind,
          src,
          geometry.hasAttribute('color'),
          mesh instanceof THREE.InstancedMesh && mesh.instanceColor !== null,
        );
      }
    } else if (src instanceof THREE.MeshBasicMaterial && src.customProgramCacheKey() === 'tb-billboard-veil') {
      const mat = new MeshBasicNodeMaterial();
      mat.name = src.name ? `${src.name} [TSL]` : 'billboard-veil [TSL]';
      mat.transparent = true;
      mat.depthWrite = false;
      mat.blending = src.blending;
      mat.side = THREE.DoubleSide;
      mat.vertexColors = false;
      const matrix = mesh instanceof THREE.InstancedMesh ? instanceMatrix() : null;
      mat.positionNode = Fn(() => {
        if (!matrix) return billboard(vec3(0), vec2(1, 1));
        const center = matrix.mul(vec4(0, 0, 0, 1)).xyz;
        const sx = length(matrix.mul(vec4(1, 0, 0, 0)).xyz);
        const sy = length(matrix.mul(vec4(0, 1, 0, 0)).xyz);
        return billboard(center, vec2(sx, sy));
      })();
      const aAlpha = mesh.geometry.hasAttribute('aAlpha') ? attribute('aAlpha', 'float') : float(1);
      const alphaSample = src.alphaMap ? texture(src.alphaMap, uv()).g : float(1);
      mat.colorNode = vec3(src.color.r, src.color.g, src.color.b);
      mat.opacityNode = alphaSample.mul(aAlpha).mul(src.opacity);
      nodeMat = mat;
    } else if (src instanceof THREE.MeshBasicMaterial && src.customProgramCacheKey() === 'present-day-glass') {
      nodeMat = createBuilderBasic(src);
    } else {
      // Fallback for non-standard materials with onBeforeCompile
      const basic = new MeshBasicNodeMaterial();
      basic.name = src.name ? `${src.name} [TSL]` : 'material [TSL]';
      basic.side = src.side;
      basic.transparent = src.transparent;
      basic.opacity = src.opacity;
      basic.depthWrite = src.depthWrite;
      basic.visible = src.visible;
      basic.userData.tslFallback = true;
      nodeMat = basic;
    }

    if (isShader && options.sampleCount) {
      // The soft particles read the depth of the pass that draws them, and WGSL has one texture type for a depth with
      // one sample and another for a depth with four. Three does not put that in its cache key, so it would use the
      // shader from the room probes (one sample) in the picture (four), and WebGPU then drops the whole frame.
      // Three reads the fields of a material for each new key, but asks `customProgramCacheKey` only once.
      const { sampleCount } = options;
      Object.defineProperty(nodeMat, 'tbPassSamples', { enumerable: true, get: () => `${sampleCount()} samples` });
    }
    if (inRoom && nodeMat instanceof MeshStandardNodeMaterial && src.envMap) nodeMat.envNode = new RoomProbeNode(src.envMap);
    Object.assign(nodeMat, { tbLamps: lamps });
    if (noColor) nodeMat.vertexColors = false;
    if ('update' in src && typeof src.update === 'function') Object.assign(nodeMat, { update: src.update.bind(src) });
    variants.set(key, nodeMat);
    if (!ownedNodeMaterials.has(nodeMat)) own(nodeMat);
    if (nodeMat instanceof MeshStandardNodeMaterial || nodeMat instanceof MeshBasicNodeMaterial) {
      const mirror: MaterialMirror = {
        source: src,
        target: nodeMat,
        hasUV: geometry.hasAttribute('uv'),
        standard: src instanceof THREE.MeshStandardMaterial && nodeMat instanceof MeshStandardNodeMaterial,
        mapsVersion: -1,
      };
      if (nodeMat instanceof MeshStandardNodeMaterial && !geometry.hasAttribute('normal')) nodeMat.flatShading = true;
      syncMaterialMirror(mirror);
      mirrors.add(mirror);
      nodeMat.addEventListener('dispose', () => mirrors.delete(mirror));
    }
    const release = () => nodeMat.dispose();
    src.addEventListener('dispose', release);
    nodeMat.addEventListener('dispose', () => {
      src.removeEventListener('dispose', release);
      variants.delete(key);
      if (!variants.size) converted.delete(src);
    });
    return nodeMat;
  };

  const upgradeObject = (root: THREE.Object3D): void => {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.material || !mesh.geometry) return;
      if (Array.isArray(mesh.material)) {
        let changed = false;
        const next = mesh.material.map((m) => {
          const upgraded = convertMaterial(m, mesh);
          if (upgraded !== m) changed = true;
          return upgraded;
        });
        if (changed) mesh.material = next;
      } else {
        const upgraded = convertMaterial(mesh.material, mesh);
        if (upgraded !== mesh.material) mesh.material = upgraded;
      }
    });
  };

  // A deterministic capture compares every map slot of every mirror in every frame.
  const exactSync = typeof location !== 'undefined' && new URLSearchParams(location.search).get('deterministic') === '1';
  let sweepPhase = 0;
  const syncFrame = (): void => {
    syncTslNearShadow();
    dropStaleBuilds();
    for (const sync of textureUpdates) sync();
    const phase = sweepPhase;
    sweepPhase = (sweepPhase + 1) % MAP_SWEEP_FRAMES;
    let index = 0;
    for (const mirror of mirrors) {
      syncMaterialMirror(mirror, exactSync || index % MAP_SWEEP_FRAMES === phase);
      index++;
    }
  };

  return {
    upgradeObject,
    syncFrame,
    invalidateSky(width, height) {
      for (const map of skyMaps) map.setSize(width, height);
    },
    createSkyDomeMaterial,
    createEnvironmentStoneMaterial,
    get upgradedCount() {
      return ownedNodeMaterials.size;
    },
    dispose() {
      for (const mat of ownedNodeMaterials) {
        mat.dispose();
      }
      ownedNodeMaterials.clear();
      converted.clear();
      textureUpdates.clear();
      mirrors.clear();
    },
  };
}
