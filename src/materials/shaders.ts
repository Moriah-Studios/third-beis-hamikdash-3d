/**
 * Custom GLSL materials and animated effects.
 *
 * Determinism: nothing here integrates state on the CPU. Every moving thing is
 * a closed-form function of `uTime`, so `update(t)` always produces the same
 * picture for the same `t`, in any order. Frame-by-frame video capture relies
 * on this.
 *
 * Colours are linear HDR. Values above ~2.5 are meant to reach the bloom pass.
 * Units are metres.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------------------
// Shared types
// ---------------------------------------------------------------------------

/** Lighting facts that effects need so that they match the current time of day. */
export interface AtmosphereState {
  /** Unit vector pointing from the scene towards the sun or moon. */
  sunDirection: THREE.Vector3;
  /** Linear sun colour multiplied by its intensity. */
  sunRadiance: THREE.Color;
  /** Linear ambient sky radiance. */
  ambientRadiance: THREE.Color;
  /** 0..1 multiplier for visible light shafts. */
  beamStrength: number;
  /** Multiplier for real lights attached to flames. Larger at night. */
  lampGlow: number;
}

export interface AnimatedEffect {
  readonly object: THREE.Group;
  /** Real light that the effect casts, when it has one. */
  readonly light: THREE.PointLight | null;
  /** Evaluate the effect at an absolute time in seconds. */
  update(elapsed: number): void;
  /** 0 = out, 1 = normal. */
  setIntensity(value: number): void;
  setAtmosphere(state: AtmosphereState): void;
  dispose(): void;
}

export type AnimatedMaterial<M extends THREE.Material> = M & {
  update(elapsed: number): void;
};

type Uniforms = Record<string, THREE.IUniform>;

const lightRange = new THREE.Sphere();

/** A lamp just outside the frame can still illuminate a visible surface. */
export function animationVisible(object: THREE.Object3D, frustum: THREE.Frustum, light?: THREE.PointLight | null): boolean {
  for (let at: THREE.Object3D | null = object; at; at = at.parent) if (!at.visible) return false;
  if (light?.visible) {
    lightRange.radius = light.distance;
    light.getWorldPosition(lightRange.center);
    if (!light.distance || frustum.intersectsSphere(lightRange)) return true;
  }
  if ((object as THREE.Mesh).isMesh) {
    if (!object.layers.mask) return false;
    object.updateWorldMatrix(true, false);
    return !object.frustumCulled || frustum.intersectsObject(object);
  }
  if (light === undefined) return true; // Module root. Its effects test their own meshes.
  for (const child of object.children) {
    if (child.visible && !(child as THREE.Light).isLight && animationVisible(child, frustum, null)) return true;
  }
  return false;
}

// Builders group many effects behind one update callback. Bind demand to the
// actual rendered meshes (including batched lamps and shared water materials).
const owners = new WeakMap<THREE.Material, AnimationDemand>();
class AnimationDemand {
  readonly meshes: THREE.Mesh[] = [];
  frustum?: THREE.Frustum;
  private requested = 0;
  private pending = false;

  // Three selects LOD children after the visibility pass. A receiver that
  // just became visible must have the right time on its first draw, too.
  private readonly flush = (): void => {
    if (!this.pending) return;
    this.pending = false;
    this.apply(this.requested);
  };

  constructor(source: THREE.Object3D | THREE.Material, private readonly apply: (elapsed: number) => void) {
    const own = (material: THREE.Material): void => {
      owners.set(material, this);
      material.onBeforeRender = this.flush;
    };
    if (source instanceof THREE.Material) own(source);
    else source.traverse((o) => {
      const mat = (o as THREE.Mesh).material;
      if (mat && !Array.isArray(mat)) own(mat);
    });
  }

  update(elapsed: number, light?: THREE.PointLight | null): void {
    this.requested = elapsed;
    this.pending = true;
    if (this.active(light)) this.flush();
  }

  private active(light?: THREE.PointLight | null): boolean {
    if (!this.frustum) return true;
    for (const mesh of this.meshes) {
      if (mesh.layers.mask && animationVisible(mesh, this.frustum)) return true;
    }
    return !!light && animationVisible(light, this.frustum, light);
  }
}

export function bindAnimation(mesh: THREE.Mesh, frustum: THREE.Frustum): void {
  const demand = owners.get(mesh.material as THREE.Material);
  if (!demand) return;
  demand.frustum = frustum;
  if (!demand.meshes.includes(mesh)) demand.meshes.push(mesh);
}

/** Small seeded generator (mulberry32). Never use Math.random in this project. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// GLSL library. The `tb` prefix avoids clashes with three.js shader chunks.
// ---------------------------------------------------------------------------

export const GLSL_NOISE = /* glsl */ `
float tbHash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float tbHash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
float tbNoise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(tbHash12(i), tbHash12(i + vec2(1.0, 0.0)), f.x),
             mix(tbHash12(i + vec2(0.0, 1.0)), tbHash12(i + vec2(1.0, 1.0)), f.x), f.y);
}
float tbNoise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(tbHash13(i), tbHash13(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(tbHash13(i + vec3(0.0, 1.0, 0.0)), tbHash13(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(tbHash13(i + vec3(0.0, 0.0, 1.0)), tbHash13(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(tbHash13(i + vec3(0.0, 1.0, 1.0)), tbHash13(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
const mat2 tbRot = mat2(0.80, 0.60, -0.60, 0.80);
float tbFbm2(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) { s += a * tbNoise2(p); p = tbRot * p * 2.03 + 17.3; a *= 0.5; }
  return s / 0.96875;
}
float tbFbm3(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * tbNoise3(p); p.xy = tbRot * p.xy; p = p * 2.02 + 11.7; a *= 0.5; }
  return s / 0.9375;
}
`;

/** Vertex snippet: world position that honours instancing and batching. */
export const GLSL_WORLD_POSITION = /* glsl */ `
  vec4 tbWorld4 = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    tbWorld4 = batchingMatrix * tbWorld4;
  #endif
  #ifdef USE_INSTANCING
    tbWorld4 = instanceMatrix * tbWorld4;
  #endif
  tbWorld4 = modelMatrix * tbWorld4;
`;

const FRAGMENT_OUTPUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** Output is premultiplied: rgb adds light, alpha hides what is behind. */
const PREMULTIPLIED: THREE.ShaderMaterialParameters = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};

function disposeObject(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) m.dispose();
    if ((mesh as unknown as THREE.InstancedMesh).isInstancedMesh) {
      (mesh as unknown as THREE.InstancedMesh).dispose();
    }
  });
  root.removeFromParent();
}

/** Deterministic flicker around 1.0, made of incommensurate sines. */
function flicker(t: number, seed: number, amount: number): number {
  const s = seed * 12.9898;
  return 1 + amount * (
    0.5 * Math.sin(t * 7.3 + s) +
    0.3 * Math.sin(t * 13.7 + s * 1.7) +
    0.2 * Math.sin(t * 23.1 + s * 2.3)
  );
}

// ---------------------------------------------------------------------------
// Billboard instancing helpers
// ---------------------------------------------------------------------------

interface SheetInstance {
  offset: [number, number, number];
  width: number;
  height: number;
  seed: number;
}

/** Unit quad: x in -0.5..0.5, y in 0..1, with per-instance offset and size. */
function sheetGeometry(items: SheetInstance[], bounds: THREE.Sphere): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(
    [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(
    new Float32Array(items.flatMap((i) => i.offset)), 3));
  g.setAttribute('aShape', new THREE.InstancedBufferAttribute(
    new Float32Array(items.flatMap((i) => [i.width, i.height, i.seed])), 3));
  g.instanceCount = items.length;
  g.boundingSphere = bounds;
  return g;
}

/** Stands upright and turns around Y to face the camera. Leans back when seen from above. */
const SHEET_VERTEX = /* glsl */ `
attribute vec3 aOffset;
attribute vec3 aShape;
varying vec2 vUv;
varying float vSeed;
varying vec3 vWorld;
uniform float uLean;
void main() {
  vUv = uv;
  vSeed = aShape.z;
  vec3 base = (modelMatrix * vec4(aOffset, 1.0)).xyz;
  float s = length(modelMatrix[1].xyz);
  vec3 toCam = normalize(cameraPosition - base);
  vec3 right = normalize(vec3(toCam.z, 0.0, -toCam.x) + vec3(1e-5, 0.0, 0.0));
  vec3 camUp = normalize(cross(toCam, right));
  vec3 up = normalize(mix(vec3(0.0, 1.0, 0.0), camUp, uLean * smoothstep(0.45, 0.98, abs(toCam.y))));
  vec3 p = base + (right * position.x * aShape.x + up * position.y * aShape.y) * s;
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

// ---------------------------------------------------------------------------
// Altar fire
// ---------------------------------------------------------------------------

/** Radius of the ball that holds all the flames, and the height of its centre, for a pyre of radius 1. */
const FLAME_REACH = 1.75;
const FLAME_CENTRE = 1.3;

/**
 * The flames are one volume, cut into slices that always face the camera. Every
 * slice reads the same fire at its own depth, so no plane shows, and logs hide
 * the slices behind them. Slices are drawn from the back to the front.
 */
const FLAME_VERTEX = /* glsl */ `
attribute float aSlice;
uniform float uSliceDepth;
varying vec3 vFire;
varying vec3 vAway;
varying vec3 vView;
varying vec3 vViewAway;
void main() {
  vec3 eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  vec3 centre = vec3(0.0, ${FLAME_CENTRE.toFixed(2)}, 0.0);
  vec3 toEye = normalize(eye - centre);
  vec3 right = normalize(vec3(toEye.z, 0.0, -toEye.x) + vec3(1e-5, 0.0, 0.0));
  vec3 up = cross(toEye, right);
  vFire = centre + (toEye * aSlice + right * position.x + up * position.y) * ${FLAME_REACH.toFixed(2)};
  // One step from this slice towards the next, along the line of sight.
  vAway = normalize(vFire - eye) * uSliceDepth;
  vViewAway = mat3(modelViewMatrix) * vAway;
  vec4 mv = modelViewMatrix * vec4(vFire, 1.0);
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const FLAME_FRAGMENT = /* glsl */ `
varying vec3 vFire;
varying vec3 vAway;
varying vec3 vView;
varying vec3 vViewAway;
uniform mat4 projectionMatrix;
uniform float uTime;
uniform float uIntensity;
uniform float uSeed;
uniform float uSliceDepth;
${GLSL_NOISE}
void main() {
  // Each pixel reads the slice a little nearer or farther, so that the fire
  // fades out against a log instead of ending on a row of steps.
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  vec4 clip = projectionMatrix * vec4(vView + vViewAway * jitter, 1.0);
  gl_FragDepth = clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 1.0);
  vec3 p = vFire + vAway * jitter;
  if (p.y < 0.0 || p.y > 2.95 || dot(p.xz, p.xz) > 1.45) discard;
  float t = uTime;
  // The hot column rolls as it rises. Higher up it swings wider.
  vec3 drift = vec3(p.x, p.y * 0.72 - t * 1.35, p.z) * 1.55 + uSeed;
  vec2 roll = vec2(tbNoise3(drift), tbNoise3(drift + 31.7)) - 0.5;
  p.xz += roll * (0.10 + 0.42 * p.y);
  // Air drawn in from the sides gathers the flames towards the middle.
  float r = length(p.xz) * (1.0 + 0.20 * p.y);
  if (r > 1.05) discard;
  // Every tongue has its own height, and the heights wander.
  float tongue = tbNoise2(p.xz * 3.1 + vec2(t * 0.42, -t * 0.33) + uSeed);
  tongue = smoothstep(0.12, 0.88, tongue);
  float top = mix(0.75, 2.35, exp(-r * r * 2.0)) * (0.55 + 0.80 * tongue);
  float h = p.y / top;
  if (h > 1.75) discard;
  // Long licks, then fine tearing that runs faster than the body.
  vec3 lick = vec3(p.x * 3.3 + roll.x * 1.6, p.y * 1.45 - t * 2.35, p.z * 3.3 + roll.y * 1.6) + uSeed * 1.7;
  float tear = tbNoise3(lick) * 0.62
             + tbNoise3(lick * vec3(2.3, 2.0, 2.3) + vec3(0.0, -t * 1.3, 4.1)) * 0.27
             + tbNoise3(lick * vec3(4.9, 3.7, 4.9) + vec3(9.2, -t * 2.1, 0.0)) * 0.11;
  float d = tear * 1.95 - 0.40 - h * 0.88;
  d *= (1.0 - smoothstep(0.55, 1.0, r)) * smoothstep(0.02, 0.26, p.y);
  // Between the logs there is only thin gas. The wood itself shows the heat there.
  d *= mix(0.42, 1.0, smoothstep(0.45, 1.05, p.y));
  if (d < 0.004) discard;
  d = min(d, 1.0);
  // Hot where the gas is dense and low. It cools to deep red as it thins.
  float heat = clamp(d * 1.9 * (1.18 - 0.52 * h) * (1.12 - 0.5 * r), 0.0, 1.0);
  vec3 col = mix(vec3(0.34, 0.030, 0.006), vec3(1.0, 0.165, 0.016), smoothstep(0.02, 0.30, heat));
  col = mix(col, vec3(1.0, 0.40, 0.055), smoothstep(0.24, 0.58, heat));
  col = mix(col, vec3(1.0, 0.72, 0.30), smoothstep(0.52, 0.95, heat));
  float body = 1.0 - exp(-smoothstep(0.0, 0.34, d) * d * uSliceDepth * 21.0);
  // Smoke begins inside the last red wisps.
  float soot = smoothstep(0.75, 1.5, h) * 0.5;
  col *= mix(1.5, 4.6, heat * heat) * (1.0 - soot * 0.7);
  gl_FragColor = vec4(col * body * uIntensity, body * (0.46 + soot * 0.3) * min(uIntensity, 1.0));
  ${FRAGMENT_OUTPUT}
}
`;

// ---------------------------------------------------------------------------
// Burning wood, ash and coals
// ---------------------------------------------------------------------------

type HearthKind = 'log' | 'ash' | 'coal';

/** Cracked cells. x: distance to the nearest border, y: a random number for the cell. */
const GLSL_CRACKLE = /* glsl */ `
vec2 tbCrackle(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  float a = 8.0, b = 8.0, id = 0.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 c = vec3(float(x), float(y), float(z));
    float h = tbHash13(i + c);
    vec3 q = c + 0.12 + 0.76 * vec3(h, fract(h * 57.31), fract(h * 113.7)) - f;
    float d = dot(q, q);
    if (d < a) { b = a; a = d; id = fract(h * 31.7); } else if (d < b) b = d;
  }
  return vec2(sqrt(b) - sqrt(a), id);
}
`;

interface HearthOptions {
  /** Pattern units per unit of length: 1 for a hearth of radius 1. */
  frequency?: number;
  /** Strength of the glow. Default 1. */
  heat?: number;
}

/**
 * What lies in a fire: split logs that burn from the middle outwards, the bed of
 * ash, or broken charcoal. It is a patched standard material, so the sun, its
 * shadows and contact shade fall on it. Embers glow only in cracks and hollows.
 */
function createHearthMaterial(
  kind: HearthKind, shared: { uTime: THREE.IUniform; uIntensity: THREE.IUniform }, options: HearthOptions = {},
): THREE.MeshStandardMaterial {
  const { frequency = 1, heat = 1 } = options;
  const tone = (hex: string) => ({ value: new THREE.Color(hex) });
  const material = new THREE.MeshStandardMaterial({
    name: { log: 'burning wood', ash: 'hearth ash', coal: 'live coals' }[kind],
    // The colour for exports. The patch below replaces it.
    color: { log: '#2a1f17', ash: '#4d4640', coal: '#1c1412' }[kind],
    roughness: 0.92, metalness: 0,
  });
  material.envMapIntensity = 0.7;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uHTime: shared.uTime, uHIntensity: shared.uIntensity,
      uHFrequency: { value: frequency }, uHHeat: { value: heat },
      uChar: tone('#14100d'), uBark: tone('#231912'), uDryBark: tone('#54443a'), uWood: tone('#7a5636'),
      uAshDark: tone('#1d1815'), uAshPale: tone('#7a736c'), uCoal: tone('#1c1412'),
    });
    const own = { log: 'attribute vec3 aGrain;\nattribute vec3 aLog;', ash: '', coal: 'attribute vec3 aLog;' }[kind];
    const pass = { log: 'vGrain = aGrain;\nvLog = aLog;', ash: 'vGrain = vec3(0.0);\nvLog = vec3(0.0);', coal: 'vGrain = vec3(0.0);\nvLog = aLog;' }[kind];
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${own}\nvarying vec3 vHearth;\nvarying vec3 vHearthN;\nvarying vec3 vGrain;\nvarying vec3 vLog;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvHearth = position;\nvHearthN = normal;\n${pass}`);
    const surface = {
      log: /* glsl */ `
        // x: own seed, y: kind of wood, z: 0 bark, 1 split face, 2 sawn end.
        float tbSeed = vLog.x * 37.0;
        float tbR = length(tbP.xz);
        float tbIn = 0.5 + 0.5 * dot(tbN, normalize(vec3(-tbP.x, -0.42, -tbP.z) + 1e-4));
        // 1 in the middle of the pile, 0 at the ends that stick out.
        float tbBurn = 1.0 - smoothstep(0.30, 0.82, tbR + (tbNoise3(tbP * 5.0 + tbSeed) - 0.5) * 0.34 + tbP.y * 0.10);
        vec3 g = vGrain + vec3(0.0, 0.0, tbSeed);
        float tbFibre = tbNoise3(g * vec3(58.0, 58.0, 5.0)) * 0.6 + tbNoise3(g * vec3(130.0, 130.0, 14.0)) * 0.4;
        // Burnt wood shrinks into scales: long cracks with the grain and short ones across it.
        vec3 tbWarp = vec3(tbNoise3(g * 19.0), tbNoise3(g * 19.0 + 7.0), tbNoise3(g * 23.0 + 3.0)) - 0.5;
        vec2 tbScaleCell = tbCrackle(g * vec3(17.0, 17.0, 10.5) + tbWarp * 0.75);
        vec2 tbFineCell = tbCrackle(g * vec3(43.0, 43.0, 15.0) + tbWarp * 1.3 + 9.0);
        float tbPlates = smoothstep(0.0, 0.42, tbScaleCell.x) * (0.62 + 0.38 * smoothstep(0.0, 0.4, tbFineCell.x)) * (0.70 + 0.30 * tbScaleCell.y);
        // The cracks open and close along their length.
        float tbGape = 0.02 + 0.16 * smoothstep(0.30, 0.75, tbNoise3(g * vec3(13.0, 13.0, 8.0) + 33.0));
        float tbCrack = 1.0 - smoothstep(0.0, tbGape + 0.05, tbScaleCell.x);
        tbCrack = max(tbCrack, 0.5 * (1.0 - smoothstep(0.0, 0.14, tbFineCell.x)));
        float tbFissure = 1.0 - smoothstep(0.0, tbGape, tbScaleCell.x);
        vec3 tbSpecies = vLog.y < 0.5 ? vec3(1.0, 1.02, 1.04) : vLog.y < 1.5 ? vec3(1.0, 0.94, 0.84) : vec3(1.14, 0.92, 0.76);
        vec3 tbBarkC = mix(uBark, uDryBark, smoothstep(0.25, 0.85, tbPlates * 0.7 + tbFibre * 0.45) * 0.62) * tbSpecies;
        float tbRings = 0.5 + 0.5 * sin(length(vGrain.xy) * 190.0 + tbNoise3(g * 20.0) * 4.0);
        vec3 tbWoodC = uWood * tbSpecies * (0.58 + 0.42 * tbFibre);
        tbWoodC *= vLog.z > 1.5 ? 0.72 + 0.28 * tbRings : 0.92;
        vec3 tbCol = mix(tbBarkC, tbWoodC, step(0.5, vLog.z));
        tbCol = mix(tbCol, uChar * (0.7 + 0.9 * tbFibre), smoothstep(0.02, 0.42, tbBurn + (tbFibre - 0.5) * 0.25));
        tbCol *= (1.0 - 0.72 * tbCrack) * (0.70 + 0.55 * tbScaleCell.y);
        // A skin of pale ash on the upper side of what has burnt.
        float tbDust = smoothstep(0.35, 0.95, tbN.y) * smoothstep(0.42, 0.75, tbNoise3(tbP * 13.0 + tbSeed) * 0.7 + tbFibre * 0.4) * smoothstep(0.15, 0.6, tbBurn);
        tbCol = mix(tbCol, uAshPale * (0.7 + 0.4 * tbFibre), tbDust * 0.62 * (1.0 - tbCrack));
        float tbBreath = 0.70 + 0.30 * sin(uHTime * 1.7 + tbSeed + tbP.y * 5.0) * sin(uHTime * 0.71 + tbP.x * 4.0 + tbSeed * 2.0);
        float tbLive = smoothstep(0.30, 0.95, tbBurn * (0.35 + 0.85 * tbIn) + (tbNoise3(tbP * 6.5 + 13.0 + tbSeed) - 0.5) * 0.55);
        float tbGlow = tbFissure * tbLive * tbBreath + pow(tbLive, 3.0) * 0.16 * tbBreath * (0.5 + tbFibre);
        float tbHeight = tbFibre * 0.0035 - tbCrack * 0.005 + tbPlates * 0.011;`,
      ash: /* glsl */ `
        float tbR = length(tbP.xz);
        float tbLump = tbFbm3(tbP * 5.2);
        float tbGrit = tbNoise3(tbP * 47.0) * 0.6 + tbNoise3(tbP * 110.0) * 0.4;
        float tbPatch = tbFbm3(tbP * 2.3 + 17.0);
        // Grey ash lies on top and around the rim. Black crumbs show where it has fallen in.
        float tbPale = smoothstep(0.36, 0.66, tbPatch * 0.62 + tbLump * 0.30 + tbR * 0.10);
        // The small, hot bed of the incense altar is nearly all ember, with little grey on it.
        float tbHot = smoothstep(1.2, 1.6, uHHeat);
        tbPale *= 1.0 - 0.80 * tbHot;
        vec3 tbCol = mix(uAshDark, uAshPale * 1.25, tbPale) * (0.66 + 0.60 * tbGrit);
        tbCol = mix(tbCol, uChar, smoothstep(0.66, 0.78, tbNoise3(tbP * 21.0 + 3.0)) * 0.75);
        float tbBreath = 0.72 + 0.28 * sin(uHTime * 1.3 + tbPatch * 19.0) * sin(uHTime * 0.57 + tbP.x * 5.0);
        float tbVein = 1.0 - smoothstep(0.0, 0.10, abs(tbNoise3(tbP * 12.0 + 8.0) - 0.5) + abs(tbLump - 0.5) * 0.28);
        // Embers show through where the ash has cracked, in broken grains and not in lines.
        float tbLive = smoothstep(0.46, 0.74, tbNoise3(tbP * 4.1 + 41.0) * 0.7 + tbLump * 0.4 - smoothstep(0.35, 0.95, tbR) * 0.30);
        float tbGlow = tbLive * (smoothstep(0.50, 0.80, tbGrit) * 0.75 + tbVein * 0.40 * smoothstep(0.35, 0.65, tbGrit)) * tbBreath;
        tbGlow += tbHot * (0.10 + 0.34 * smoothstep(0.30, 0.75, tbPatch) + 0.30 * tbGrit * tbLump) * tbBreath * (1.0 - smoothstep(0.55, 1.0, tbR));
        if (tbR > 0.80 + 0.34 * tbLump * (0.45 + tbGrit)) discard;
        float tbHeight = tbLump * 0.055 + tbNoise3(tbP * 15.0) * 0.022 + tbGrit * 0.009;`,
      coal: /* glsl */ `
        // x: own seed, y: how hot this piece is, z: 0 at the heart of the piece, 1 on its corners.
        float tbSeed = vLog.x * 53.0;
        float tbGrit = tbNoise3(tbP * 70.0 + tbSeed) * 0.55 + tbNoise3(tbP * 160.0) * 0.45;
        vec2 tbCell = tbCrackle(tbP * 21.0 + tbSeed + 0.9 * (tbNoise3(tbP * 37.0) - 0.5));
        float tbSplit = tbCell.x * 1.4;
        float tbCrack = 1.0 - smoothstep(0.02, 0.22, tbSplit);
        vec3 tbCol = uCoal * (0.45 + 1.1 * tbGrit);
        float tbDust = smoothstep(0.25, 0.9, tbN.y) * smoothstep(0.40, 0.72, tbNoise3(tbP * 24.0 + tbSeed * 2.0) * 0.65 + tbGrit * 0.45);
        tbCol = mix(tbCol, uAshPale * 0.95, tbDust * mix(0.50, 0.20, vLog.y));
        tbCol *= 1.0 - 0.7 * tbCrack;
        float tbBreath = 0.66 + 0.34 * sin(uHTime * mix(0.9, 1.9, vLog.x) + tbSeed) * sin(uHTime * 0.61 + tbSeed * 1.7);
        // Light comes up between the pieces, so the undersides glow and the crowns stay dark.
        float tbUnder = smoothstep(0.25, -0.75, tbN.y);
        float tbBroken = smoothstep(0.42, 0.68, tbNoise3(tbP * 31.0 + tbSeed * 3.0));
        float tbGlow = (1.0 - smoothstep(0.0, 0.16, tbSplit)) * (0.10 + 0.40 * vLog.y) * tbBroken;
        tbGlow += tbUnder * (0.30 + 0.55 * vLog.y) * (0.55 + 0.7 * tbGrit);
        tbGlow += smoothstep(0.72, 1.0, vLog.y) * smoothstep(0.45, 0.75, tbNoise3(tbP * 11.0 + tbSeed)) * 0.5;
        tbGlow *= tbBreath * (1.0 - tbDust * 0.6);
        float tbHeight = tbGrit * 0.0022 - tbCrack * 0.006;`,
    }[kind];
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vHearth, vHearthN, vGrain, vLog;
        uniform float uHTime, uHIntensity, uHFrequency, uHHeat;
        uniform vec3 uChar, uBark, uDryBark, uWood, uAshDark, uAshPale, uCoal;
        ${GLSL_NOISE}
        ${GLSL_CRACKLE}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec3 tbP = vHearth * uHFrequency;
        vec3 tbN = normalize(vHearthN);
        ${surface}
        diffuseColor.rgb = tbCol;`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        {
          // Relief from the height field, as in three's bump maps. It fades out below pixel size.
          float tbScale = length(vec3(dFdx(tbP))) + length(vec3(dFdy(tbP)));
          float tbKeep = 1.0 - smoothstep(0.012, 0.07, tbScale);
          vec2 tbSlope = vec2(dFdx(tbHeight), dFdy(tbHeight)) / uHFrequency * 1.6 * tbKeep;
          vec3 tbDx = dFdx(-vViewPosition), tbDy = dFdy(-vViewPosition);
          // Positions are in metres here and in hearth units above.
          float tbUnit = length(tbDx) / max(length(dFdx(vHearth)), 1e-9);
          vec3 tbR1 = cross(tbDy, normal), tbR2 = cross(normal, tbDx);
          float tbDet = dot(tbDx, tbR1);
          vec3 tbGrad = sign(tbDet) * (tbSlope.x * tbR1 + tbSlope.y * tbR2) * tbUnit;
          normal = normalize(abs(tbDet) * normal - tbGrad);
        }`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        tbGlow = clamp(tbGlow * uHHeat, 0.0, 1.4);
        // Deep crimson at the edge of a crack, orange only at its heart.
        vec3 tbEmber = mix(vec3(0.42, 0.012, 0.001), vec3(1.0, 0.085, 0.006), smoothstep(0.04, 0.42, tbGlow));
        tbEmber = mix(tbEmber, vec3(1.0, 0.30, 0.035), smoothstep(0.45, 1.15, tbGlow));
        totalEmissiveRadiance += tbEmber * tbGlow * 2.7 * uHIntensity;`)
      .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
        // The lamp that stands for the whole fire hangs just above. Up close it would bleach the wood.
        reflectedLight.directDiffuse = mix(vec3(dot(reflectedLight.directDiffuse, vec3(0.3, 0.6, 0.1))), reflectedLight.directDiffuse, ${kind === 'ash' ? '0.25' : '0.55'});
        reflectedLight.directDiffuse /= 1.0 + 3.2 * max(reflectedLight.directDiffuse.r, reflectedLight.directDiffuse.g);
        reflectedLight.directSpecular *= 0.15;`);
  };
  material.customProgramCacheKey = () => `tb-hearth-${kind}`;
  return material;
}

/** Smooth, repeatable bumps for shaping on the CPU. About -1..1. */
function wobble(x: number, y: number, z: number, seed: number): number {
  return 0.5 * Math.sin(x * 2.1 + seed * 1.7 + 1.3 * Math.sin(y * 1.7 + seed)) * Math.cos(z * 2.3 - seed * 0.9)
    + 0.3 * Math.sin(y * 4.3 + seed * 2.9 + x * 1.9) * Math.cos(z * 3.9 + x * 2.7 + seed)
    + 0.2 * Math.sin(z * 8.1 + seed * 4.1 + y * 3.3) * Math.cos(x * 7.3 - y * 5.1 + seed * 0.3);
}

const LOG_SIDES = 18;

/**
 * One billet along +Z, centred at the origin: a tapered, slightly bent trunk with
 * knots. `split` cuts away one side, as an axe does.
 */
function logGeometry(
  rand: () => number, length: number, radius: number, species: number, split: boolean,
): THREE.BufferGeometry {
  const rings = 16;
  const seed = rand() * 60;
  const id = rand();
  const taper = 0.10 + rand() * 0.16;
  const bend = [(rand() - 0.5) * 0.05, (rand() - 0.5) * 0.04];
  const cut = rand() * Math.PI * 2;
  const cutDepth = 0.18 + rand() * 0.34;
  const knots = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => [
    (rand() - 0.5) * 0.75 * length, rand() * Math.PI * 2, 0.16 + rand() * 0.22] as const);
  const position: number[] = [];
  const grain: number[] = [];
  const log: number[] = [];
  const index: number[] = [];
  const outline = (v: number, a: number): [number, number, number] => {
    const z = (v - 0.5) * length;
    let r = radius * (1 + taper * (0.5 - v) * 2) * (1 + 0.10 * wobble(Math.cos(a) * 1.4, z * 3.4 / length, Math.sin(a) * 1.4, seed));
    r *= 1 + 0.05 * Math.sin(a * 5 + seed + z * 2);
    for (const [kz, ka, size] of knots) {
      const da = Math.atan2(Math.sin(a - ka), Math.cos(a - ka));
      r += radius * size * Math.exp(-((z - kz) ** 2) / (radius * radius * 0.55) - (da * da) / 0.16);
    }
    let face = 0;
    if (split) {
      const c = Math.cos(a - cut);
      const limit = radius * cutDepth * (1 + 0.16 * Math.sin(z * 7 / length + seed));
      if (c > 0 && r * c > limit) { r = limit / c; face = 1; }
    }
    return [Math.cos(a) * r, Math.sin(a) * r, face];
  };
  const add = (x: number, y: number, z: number, face: number) => {
    const v = z / length;
    position.push(x + bend[0]! * (1 - 4 * v * v), y + bend[1]! * (1 - 4 * v * v), z);
    grain.push(x, y, z);
    log.push(id, species, face);
  };
  for (let j = 0; j <= rings; j++) {
    for (let i = 0; i <= LOG_SIDES; i++) {
      const [x, y, face] = outline(j / rings, ((i % LOG_SIDES) / LOG_SIDES) * Math.PI * 2);
      add(x, y, (j / rings - 0.5) * length, face);
      if (j < rings && i < LOG_SIDES) {
        const p = j * (LOG_SIDES + 1) + i;
        index.push(p, p + 1, p + LOG_SIDES + 2, p, p + LOG_SIDES + 2, p + LOG_SIDES + 1);
      }
    }
  }
  // Sawn or hewn ends: a chamfered rim, then a face that is not quite flat.
  for (const v of [0, 1]) {
    const s = v ? 1 : -1;
    const first = position.length / 3;
    const slant = [(rand() - 0.5) * 0.4, (rand() - 0.5) * 0.4];
    for (const k of [1, 0.86, 0.45, 0]) {
      for (let i = 0; i <= LOG_SIDES; i++) {
        const [x, y] = outline(v, ((i % LOG_SIDES) / LOG_SIDES) * Math.PI * 2);
        const out = k === 1 ? 0 : radius * (0.16 + 0.05 * wobble(x * 30, y * 30, seed, seed)) + (x * slant[0]! + y * slant[1]!) * k;
        add(x * k, y * k, s * (length / 2 + Math.max(0, out)), k === 1 ? 0 : 2);
      }
    }
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < LOG_SIDES; i++) {
        const p = first + k * (LOG_SIDES + 1) + i;
        const q = p + LOG_SIDES + 1;
        if (v) index.push(p, p + 1, q + 1, p, q + 1, q);
        else index.push(p, q + 1, p + 1, p, q, q + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('aGrain', new THREE.Float32BufferAttribute(grain, 3));
  g.setAttribute('aLog', new THREE.Float32BufferAttribute(log, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  // Close the seam along the length.
  const n = g.getAttribute('normal');
  for (let j = 0; j <= rings; j++) {
    const a = j * (LOG_SIDES + 1);
    const b = a + LOG_SIDES;
    const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

/** A broken piece of charcoal: a rough lump with a few clean fractures. Radius about 1. */
function coalGeometry(rand: () => number, detail: number): THREE.BufferGeometry {
  const ball = new THREE.IcosahedronGeometry(1, detail);
  ball.deleteAttribute('uv');
  ball.deleteAttribute('normal');
  const g = mergeVertices(ball, 1e-4);
  const seed = rand() * 80;
  const breaks = Array.from({ length: 5 + Math.floor(rand() * 4) }, () => {
    const n = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
    return { n, d: 0.50 + rand() * 0.36 };
  });
  const stretch = new THREE.Vector3(0.82 + rand() * 0.5, 0.62 + rand() * 0.34, 0.82 + rand() * 0.5);
  const p = g.getAttribute('position');
  const v = new THREE.Vector3();
  const log = new Float32Array(p.count * 3);
  const [id, heat] = [rand(), Math.pow(rand(), 1.5)];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + 0.13 * wobble(v.x * 2.4, v.y * 2.4, v.z * 2.4, seed));
    for (const { n, d } of breaks) {
      const over = v.dot(n) - d;
      // Not quite flat: charcoal breaks with a soft, stepped face.
      if (over > 0) v.addScaledVector(n, -over * 0.88);
    }
    v.multiplyScalar(1 + 0.035 * wobble(v.x * 7.3, v.y * 7.3, v.z * 7.3, seed + 5));
    log.set([id, heat, Math.min(1, v.length())], i * 3);
    v.multiply(stretch);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.setAttribute('aLog', new THREE.BufferAttribute(log, 3));
  g.computeVertexNormals();
  return g;
}

/** Low, uneven mound of ash with a torn edge. `height` at its centre, radius about 1. */
function ashGeometry(height: number, seed: number, rings = 22, around = 84): THREE.BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rings; j++) {
    const k = j / rings;
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const edge = 1 + 0.05 * wobble(c * 2.1, s * 2.1, 0.4, seed) + 0.035 * wobble(c * 6.3, s * 6.3, 1.7, seed + 9);
      const r = k * edge;
      const swell = (1 - k * k) ** 1.15;
      const lumps = 0.30 * wobble(c * r * 4.2, 0.7, s * r * 4.2, seed + 3) + 0.16 * wobble(c * r * 11, 2.1, s * r * 11, seed + 6);
      position.push(c * r, height * Math.max(0, swell * (1 + lumps) + 0.05 * (1 - k)) + 0.001, s * r);
      if (j < rings) {
        const n = (i + 1) % around;
        const p = j * around;
        index.push(p + i, p + n, p + around + i, p + n, p + around + n, p + around + i);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const SOOT_FRAGMENT = /* glsl */ `
varying vec2 vPlace;
uniform float uReach;
${GLSL_NOISE}
void main() {
  float r = length(vPlace);
  float cloud = tbFbm2(vPlace * 3.1 + 5.0);
  float fleck = tbNoise2(vPlace * 34.0) * 0.6 + tbNoise2(vPlace * 71.0) * 0.4;
  float a = 1.0 - smoothstep(0.72, uReach, r + (cloud - 0.5) * 0.95);
  a = a * (0.55 + 0.60 * cloud) * mix(1.0, 0.75 + 0.5 * fleck, smoothstep(0.9, 1.3, r));
  a += smoothstep(0.64, 0.80, fleck) * (1.0 - smoothstep(0.9, uReach, r)) * 0.45;
  vec3 ash = mix(vec3(0.012, 0.010, 0.009), vec3(0.17, 0.155, 0.14), smoothstep(0.45, 0.75, fleck));
  a = clamp(a, 0.0, 0.90);
  gl_FragColor = vec4(ash * a, a);
  ${FRAGMENT_OUTPUT}
}
`;

const SPARK_VERTEX = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform float uRadius;
uniform float uRise;
uniform float uSize;
varying vec2 vUv;
varying float vLife;
void main() {
  float period = mix(1.5, 3.4, aSeed.x);
  float cycle = uTime / period + aSeed.y;
  float life = fract(cycle);
  // A new launch point each cycle, still a pure function of time.
  float k = floor(cycle);
  float ang = 6.2831853 * fract(aSeed.z + k * 0.618034);
  float rad = uRadius * 0.75 * sqrt(fract(aSeed.w + k * 0.754878));
  float h = uRise * mix(0.45, 1.0, aSeed.w) * (1.0 - pow(1.0 - life, 1.7));
  float curl = uRadius * 0.32 * life;
  vec3 local = vec3(
    cos(ang) * rad * (1.0 - 0.4 * life) + sin(life * 9.0 + aSeed.x * 40.0) * curl,
    0.25 * uRadius + h,
    sin(ang) * rad * (1.0 - 0.4 * life) + cos(life * 7.0 + aSeed.y * 40.0) * curl);
  vec4 mv = modelViewMatrix * vec4(local, 1.0);
  float s = uSize * length(modelMatrix[1].xyz) * mix(0.35, 1.25, aSeed.y * aSeed.y) * (1.0 - 0.6 * life);
  mv.xy += position.xy * vec2(s, s * 1.9);
  vUv = position.xy;
  vLife = life;
  gl_Position = projectionMatrix * mv;
}
`;

const SPARK_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying float vLife;
uniform float uIntensity;
void main() {
  float d = 1.0 - smoothstep(0.1, 0.5, length(vUv));
  float fade = smoothstep(0.0, 0.08, vLife) * (1.0 - smoothstep(0.55, 1.0, vLife));
  vec3 col = mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.12, 0.015), vLife);
  gl_FragColor = vec4(col * d * fade * 4.0 * uIntensity, 0.0);
  ${FRAGMENT_OUTPUT}
}
`;

const SMOKE_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vRight;
varying vec3 vToCam;
varying vec3 vWorld;
uniform float uHeight;
uniform float uHalfWidth;
void main() {
  vUv = uv;
  vec3 base = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 flatCam = vec3(cameraPosition.x - base.x, 0.0, cameraPosition.z - base.z);
  vToCam = normalize(flatCam + vec3(0.0, 0.0, 1e-4));
  vRight = vec3(vToCam.z, 0.0, -vToCam.x);
  // The axis is exactly world-up. No wind term exists in this shader (Avos 5:5).
  vec3 p = base + vRight * position.x * 2.0 * uHalfWidth + vec3(0.0, position.y * uHeight, 0.0);
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const SMOKE_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying vec3 vRight;
varying vec3 vToCam;
varying vec3 vWorld;
uniform float uTime;
uniform float uHeight;
uniform float uHalfWidth;
uniform float uRadius0;
uniform float uRadius1;
uniform float uRise;
uniform float uDensity;
uniform float uIntensity;
uniform vec3 uTint;
uniform vec3 uSunDirection;
uniform vec3 uSunRadiance;
uniform vec3 uAmbient;
uniform vec3 uFireGlow;
${GLSL_NOISE}
void main() {
  float y = vUv.y * uHeight;
  float x = (vUv.x * 2.0 - 1.0) * uHalfWidth;
  float radius = mix(uRadius0, uRadius1, pow(vUv.y, 0.65));
  float yy = y - uTime * uRise;
  // Billowing silhouette. Each side varies on its own; the centre line stays fixed.
  float side = x < 0.0 ? -7.3 : 7.3;
  float edge = tbFbm3(vec3(side, yy / (uRadius1 * 1.1), uTime * 0.07));
  float R = radius * (0.62 + 0.62 * edge);
  float nx = x / R;
  if (abs(nx) >= 1.0) discard;
  float nz = sqrt(max(0.0, 1.0 - nx * nx));
  // Sample noise on the surface of a cylinder, so the column reads as round.
  vec3 q = vec3(nx * R, yy, nz * R) / uRadius1;
  float big = tbFbm3(q * 1.6 + vec3(0.0, 0.0, uTime * 0.06));
  float small = tbFbm3(q * 4.6 + vec3(big * 1.6, 0.0, uTime * 0.11));
  float dx = tbFbm3(q * 1.6 + vec3(0.16, 0.0, uTime * 0.06)) - big;
  float dy = tbFbm3(q * 1.6 + vec3(0.0, 0.16, uTime * 0.06)) - big;
  vec3 n = normalize(vRight * (nx - dx * 4.5) + vToCam * (nz + 0.25) + vec3(0.0, -dy * 4.5, 0.0));
  float wrap = clamp(dot(n, uSunDirection) * 0.6 + 0.4, 0.0, 1.0);
  // Thin rims scatter sunlight forwards when the sun is behind the column.
  vec3 viewDir = normalize(vWorld - cameraPosition);
  float forward = pow(max(dot(viewDir, uSunDirection), 0.0), 6.0) * (1.0 - nz * 0.7);
  vec3 light = uAmbient * (0.75 + 0.25 * n.y) + uSunRadiance * 0.30 * (wrap + forward * 1.6);
  light += uFireGlow * exp(-y / (uRadius0 * 5.0)) * uIntensity;
  // The rim frays instead of ending on a line.
  float rim = 1.0 - nx * nx;
  float body = smoothstep(0.0, 0.95, rim * (0.55 + 0.9 * small)) * smoothstep(0.16, 0.72, big * 0.62 + small * 0.5);
  // It gathers slowly out of the last wisps of flame.
  float ends = smoothstep(0.0, 1.0, y / (uRadius0 * 7.0)) * (1.0 - smoothstep(0.62, 1.0, vUv.y));
  float alpha = clamp(body * ends * uDensity * mix(1.0, 0.6, vUv.y) * min(uIntensity, 1.0), 0.0, 0.97);
  vec3 albedo = uTint * mix(0.72, 1.0, small);
  gl_FragColor = vec4(albedo * light * alpha, alpha);
  ${FRAGMENT_OUTPUT}
}
`;

export interface AltarFireOptions {
  /** Height of the smoke pillar in metres. It does not depend on `scale`. Default 85. */
  smokeHeight?: number;
  /** Add the smoke pillar. Default true. Turn off for the smaller ma'arachos. */
  smoke?: boolean;
  /** Add the log pile and ember bed. Default true. */
  logs?: boolean;
  /** Add a real point light. Default true. */
  light?: boolean;
  seed?: number;
  /** Fewer facets in the coals and the ash, for a fire that nobody sees from close by. */
  lean?: boolean;
}

/**
 * Wood fire for the Mizbeach HaOlah.
 *
 * `scale` is the radius of the pyre in metres: `createAltarFireSystem(4 * AMAH)`
 * fills a ma'arachah of 4 amos radius. Flames reach about 2.6 × scale. Place
 * `object` on the altar top; the origin is the centre of the pyre's base.
 */
export function createAltarFireSystem(scale = 1, options: AltarFireOptions = {}): AnimatedEffect {
  const { smokeHeight = 85, smoke = true, logs = true, light: withLight = true, seed = 5, lean = false } = options;
  const rand = seededRandom(seed * 7919 + 13);
  const object = new THREE.Group();
  object.name = 'altar-fire';
  const fire = new THREE.Group();
  fire.scale.setScalar(scale);
  object.add(fire);

  const uTime = { value: 0 };
  const uIntensity = { value: 1 };
  const uSunDirection = { value: new THREE.Vector3(1, 0.3, 0).normalize() };
  const uSunRadiance = { value: new THREE.Color(3, 2.6, 2) };
  const uAmbient = { value: new THREE.Color(0.5, 0.55, 0.65) };
  const shared = { uTime, uIntensity, uSunDirection, uSunRadiance, uAmbient };

  if (logs) {
    const soot = new THREE.Mesh(new THREE.CircleGeometry(1.95, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      ...PREMULTIPLIED,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: /* glsl */ `
        varying vec2 vPlace;
        void main() { vPlace = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: SOOT_FRAGMENT,
      uniforms: { uReach: { value: 1.80 } },
    }));
    soot.name = 'soot';
    soot.position.y = 0.006 / scale;
    soot.renderOrder = 1;
    fire.add(soot);

    const solid = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      mesh.castShadow = mesh.receiveShadow = true;
      fire.add(mesh);
    };
    solid('ash bed', lean ? ashGeometry(0.21, seed, 24, 72) : ashGeometry(0.21, seed, 40, 128), createHearthMaterial('ash', shared));

    const matrix = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const place = (g: THREE.BufferGeometry, p: THREE.Vector3, size = 1) =>
      g.applyMatrix4(matrix.compose(p, turn.setFromEuler(euler), new THREE.Vector3().setScalar(size)));

    // Glowing pieces half sunk in the ash, thickest under the wood.
    const pieces = lean ? 190 : 260;
    const coals = Array.from({ length: pieces }, (_, i) => {
      const a = i * 2.39996 + rand() * 0.5;
      const r = 1.12 * Math.pow((i + 0.5) / pieces, 0.55);
      const size = (0.010 + 0.046 * rand() ** 2.4) * (1.2 - 0.45 * r);
      euler.set(rand() * 6.3, rand() * 6.3, rand() * 6.3);
      const ground = 0.21 * Math.max(0, 1 - r * r) ** 1.15;
      return place(coalGeometry(rand, lean ? 1 : 2), new THREE.Vector3(Math.cos(a) * r, ground + size * 0.22, Math.sin(a) * r), size);
    });
    solid('coals', mergeGeometries(coals)!, createHearthMaterial('coal', shared));

    // The ordered pile (Tamid 2:4): each layer lies across the one below, with room between
    // the logs for the kindling. Fig, nut and pine (Tamid 2:3). A hand laid them, not a machine.
    const wood: THREE.BufferGeometry[] = [];
    const layers = [5, 5, 4, 4, 2];
    let rise = 0.10;
    layers.forEach((count, l) => {
      const alongX = l % 2 === 1;
      const thick = [0.108, 0.098, 0.094, 0.086, 0.080][l]!;
      const spread = [1.18, 1.14, 1.0, 0.92, 0.52][l]!;
      for (let k = 0; k < count; k++) {
        const radius = thick * (0.84 + rand() * 0.30);
        const length = (1.50 - l * 0.07) * (0.86 + rand() * 0.24);
        const across = ((k + 0.5) / count - 0.5) * spread + (rand() - 0.5) * 0.045;
        const shift = (rand() - 0.5) * 0.13;
        const yaw = (rand() - 0.5) * 0.17;
        euler.set((rand() - 0.5) * 0.05, (alongX ? Math.PI / 2 : 0) + yaw, rand() * Math.PI * 2, 'YXZ');
        const p = new THREE.Vector3(alongX ? shift : across, rise + thick + (rand() - 0.5) * 0.018, alongX ? across : shift);
        wood.push(place(logGeometry(rand, length, radius, Math.floor(rand() * 3), rand() < 0.55), p));
      }
      rise += thick * 1.72;
    });
    // Kindling pushed into the gaps.
    for (let i = 0; i < 16; i++) {
      const alongX = rand() < 0.5;
      const level = 0.16 + Math.floor(rand() * 3) * 0.19;
      euler.set((rand() - 0.5) * 0.5, (alongX ? Math.PI / 2 : 0) + (rand() - 0.5) * 0.9, 0, 'YXZ');
      wood.push(place(
        logGeometry(rand, 0.55 + rand() * 0.75, 0.014 + rand() * 0.016, Math.floor(rand() * 3), false),
        new THREE.Vector3((rand() - 0.5) * 1.0, level, (rand() - 0.5) * 1.0)));
    }
    euler.order = 'XYZ';
    solid('logs', mergeGeometries(wood)!, createHearthMaterial('log', shared));
  }

  const slices = 34;
  const flameGeometry = new THREE.InstancedBufferGeometry();
  flameGeometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  flameGeometry.setIndex([0, 1, 2, 0, 2, 3]);
  // All flames lie within 1.2 of the axis, so the slices can stand closer than the ball is deep.
  const depth = 0.80;
  flameGeometry.setAttribute('aSlice', new THREE.InstancedBufferAttribute(
    Float32Array.from({ length: slices }, (_, i) => ((i + 0.5) / slices * 2 - 1) * depth), 1));
  flameGeometry.instanceCount = slices;
  flameGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, FLAME_CENTRE, 0), FLAME_REACH * 1.2);
  const flames = new THREE.Mesh(flameGeometry, new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    side: THREE.DoubleSide,
    vertexShader: FLAME_VERTEX,
    fragmentShader: FLAME_FRAGMENT,
    uniforms: {
      uTime, uIntensity,
      uSeed: { value: (seed * 3.71) % 50 },
      uSliceDepth: { value: (2 * depth * FLAME_REACH) / slices },
    },
  }));
  flames.name = 'flames';
  flames.renderOrder = 20;
  fire.add(flames);

  const sparkCount = 110;
  const sparkGeometry = new THREE.InstancedBufferGeometry();
  sparkGeometry.setAttribute('position', new THREE.Float32BufferAttribute(
    [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  sparkGeometry.setIndex([0, 1, 2, 0, 2, 3]);
  sparkGeometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(
    Float32Array.from({ length: sparkCount * 4 }, () => rand()), 4));
  sparkGeometry.instanceCount = sparkCount;
  sparkGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.2, 0), 3.2);
  const sparks = new THREE.Mesh(sparkGeometry, new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    vertexShader: SPARK_VERTEX,
    fragmentShader: SPARK_FRAGMENT,
    uniforms: {
      uTime, uIntensity,
      uRadius: { value: 1 }, uRise: { value: 4.2 }, uSize: { value: 0.012 },
    },
  }));
  sparks.renderOrder = 21;
  fire.add(sparks);

  if (smoke) {
    const r0 = 0.62 * scale;
    const r1 = 1.75 * scale;
    const halfWidth = r1 * 1.3;
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.translate(0, 0.5, 0);
    quad.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, smokeHeight / 2, 0), smokeHeight / 2 + halfWidth);
    const pillar = new THREE.Mesh(quad, new THREE.ShaderMaterial({
      ...PREMULTIPLIED,
      side: THREE.DoubleSide,
      vertexShader: SMOKE_VERTEX,
      fragmentShader: SMOKE_FRAGMENT,
      uniforms: {
        ...shared,
        uHeight: { value: smokeHeight },
        uHalfWidth: { value: halfWidth },
        uRadius0: { value: r0 },
        uRadius1: { value: r1 },
        uRise: { value: 2.1 },
        uDensity: { value: 0.95 },
        uTint: { value: new THREE.Color(0.96, 0.92, 0.84) },
        uFireGlow: { value: new THREE.Color(1.5, 0.55, 0.13) },
      },
    }));
    pillar.name = 'altar-smoke-pillar';
    pillar.position.y = 1.15 * scale;
    pillar.renderOrder = 19;
    object.add(pillar);
  }

  let light: THREE.PointLight | null = null;
  if (withLight) {
    light = new THREE.PointLight(0xff8a3a, 1, 0, 2);
    light.position.y = 1.3 * scale;
    object.add(light);
  }
  const candela = 115 * scale * scale;
  let glow = 1;

  const demand = new AnimationDemand(object, (elapsed) => {
    uTime.value = elapsed;
    if (light) light.intensity = candela * glow * uIntensity.value * flicker(elapsed, seed, 0.16);
  });
  const effect: AnimatedEffect = {
    object,
    light,
    update(elapsed) { demand.update(elapsed, light); },
    setIntensity(value) { uIntensity.value = Math.max(0, value); },
    setAtmosphere(s) {
      uSunDirection.value.copy(s.sunDirection);
      uSunRadiance.value.copy(s.sunRadiance);
      uAmbient.value.copy(s.ambientRadiance);
      glow = s.lampGlow;
    },
    dispose() { disposeObject(object); },
  };
  effect.update(0);
  return effect;
}

// ---------------------------------------------------------------------------
// Ketores
// ---------------------------------------------------------------------------

const KETORES_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying float vSeed;
varying vec3 vWorld;
uniform float uTime;
uniform float uIntensity;
uniform vec3 uSunDirection;
uniform vec3 uGlow;
${GLSL_NOISE}
void main() {
  float y = vUv.y;
  float x = vUv.x * 2.0 - 1.0;
  float t = uTime * 0.30;
  float s = vSeed * 13.1;
  // The thread rises straight like a staff, then begins to curl.
  float loose = smoothstep(0.12, 0.95, y);
  float curl = (tbNoise2(vec2(y * 2.5 - t * 1.6, s)) - 0.5) * 0.95
             + (tbNoise2(vec2(y * 5.2 - t * 2.6, s + 9.0)) - 0.5) * 0.30;
  float centre = curl * loose;
  float d = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float off = (tbNoise2(vec2(y * (3.2 + fi * 1.2) - t * (1.9 + fi * 0.5), s + fi * 5.3)) - 0.5) * 0.80 * loose;
    float w = mix(0.026, 0.14 + 0.06 * fi, loose);
    float dist = (x - centre - off) / w;
    d += exp(-dist * dist) * mix(0.62, 0.34, loose);
  }
  // Soft veil around the threads.
  float veilWidth = mix(0.05, 0.46, loose);
  float veil = exp(-pow((x - centre) / veilWidth, 2.0)) * 0.24;
  float texture_ = tbFbm3(vec3(x * 2.6, y * 4.2 - t * 2.1, s + t * 0.5));
  d = (d * 0.55 + veil) * smoothstep(0.22, 0.72, texture_ + 0.16);
  d *= smoothstep(0.0, 0.03, y) * (1.0 - smoothstep(0.55, 1.0, y)) * (1.0 - smoothstep(0.7, 1.0, abs(x)));
  vec3 viewDir = normalize(vWorld - cameraPosition);
  float forward = 0.65 + 1.5 * pow(max(dot(viewDir, uSunDirection), 0.0), 4.0);
  // Translucent at its densest, so hands and vestments behind it stay readable. A sheet that the
  // camera nearly touches fades out.
  float alpha = 0.42 * (1.0 - exp(-d * 1.0 * uIntensity)) * smoothstep(0.35, 1.5, length(vWorld - cameraPosition));
  if (alpha < 0.003) discard;
  gl_FragColor = vec4(uGlow * forward * alpha, alpha * 0.55);
  ${FRAGMENT_OUTPUT}
}
`;

const MOTE_VERTEX = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform float uHeight;
varying vec2 vUv;
varying float vFade;
void main() {
  float cycle = uTime / mix(9.0, 17.0, aSeed.x) + aSeed.y;
  float life = fract(cycle);
  float ang = aSeed.z * 6.2831853 + life * 2.4;
  float rad = (0.03 + 0.34 * life) * aSeed.w;
  vec3 local = vec3(cos(ang) * rad, life * uHeight * 0.8, sin(ang) * rad);
  vec4 mv = modelViewMatrix * vec4(local, 1.0);
  mv.xy += position.xy * 0.011 * length(modelMatrix[1].xyz);
  vUv = position.xy;
  float twinkle = 0.5 + 0.5 * sin(uTime * mix(1.5, 4.0, aSeed.w) + aSeed.x * 50.0);
  vFade = smoothstep(0.0, 0.1, life) * (1.0 - smoothstep(0.6, 1.0, life)) * twinkle;
  gl_Position = projectionMatrix * mv;
}
`;

const MOTE_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying float vFade;
uniform float uIntensity;
uniform vec3 uGlow;
void main() {
  float d = 1.0 - smoothstep(0.0, 0.5, length(vUv));
  gl_FragColor = vec4(uGlow * d * d * vFade * 2.2 * uIntensity, 0.0);
  ${FRAGMENT_OUTPUT}
}
`;

export interface KetoresOptions {
  /** Height of the visible smoke in metres. Default 4.2. */
  height?: number;
  /** Size of the bed of coals, 1 for an altar one amah wide. The pieces keep their size. */
  spread?: number;
  seed?: number;
  /** Fewer facets in the coals. */
  lean?: boolean;
}

/**
 * Incense smoke for the Mizbeach HaZahav. The origin is the top of the coals.
 * Sized in metres for an altar 1 amah wide.
 */
export function createKetoresIncenseSystem(options: KetoresOptions = {}): AnimatedEffect {
  const { height = 4.2, spread = 1, seed = 3, lean = false } = options;
  const rand = seededRandom(seed * 104729 + 7);
  const object = new THREE.Group();
  object.name = 'ketores';
  const uTime = { value: 0 };
  const uIntensity = { value: 1 };
  const uSunDirection = { value: new THREE.Vector3(1, 0.3, 0).normalize() };
  const uGlow = { value: new THREE.Color(1.5, 1.28, 0.9) };

  // A shallow bed of live ash with small charcoal heaped on it.
  const bed = new THREE.Group();
  bed.name = 'ketores-coals';
  object.add(bed);
  const radius = 0.178 * spread;
  const hot = { uTime, uIntensity };
  const solid = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    bed.add(mesh);
  };
  const ground = (r: number) => 0.020 * (1 - Math.min(1, r / radius) ** 2) ** 1.15;
  solid(ashGeometry(0.020 / radius, seed + 4, 26, 96).scale(radius, radius, radius),
    createHearthMaterial('ash', hot, { frequency: 1 / radius, heat: 1.7 }));
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  // A wider plate holds more coals, not larger ones.
  const count = Math.round(50 * spread * spread);
  const pieces = Array.from({ length: count }, (_, i) => {
    const heaped = i >= count * 0.74;
    const a = i * 2.39996 + rand() * 0.35;
    const r = radius * (heaped ? 0.50 * Math.sqrt(rand()) : 0.92 * Math.sqrt((i + 0.5) / (count * 0.74)));
    const size = 0.0115 + 0.0130 * rand();
    turn.setFromEuler(new THREE.Euler(rand() * 6.3, rand() * 6.3, rand() * 6.3));
    return coalGeometry(rand, lean ? 2 : 4).applyMatrix4(matrix.compose(
      new THREE.Vector3(Math.cos(a) * r, ground(r) + size * (heaped ? 1.5 : 0.42), Math.sin(a) * r), turn, new THREE.Vector3().setScalar(size)));
  });
  solid(mergeGeometries(pieces)!, createHearthMaterial('coal', hot, { frequency: 2.2, heat: 1.15 }));

  // A few sparks and a faint shimmer close over the coals.
  const glints = 16;
  const glintGeometry = new THREE.InstancedBufferGeometry();
  glintGeometry.setAttribute('position', new THREE.Float32BufferAttribute(
    [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  glintGeometry.setIndex([0, 1, 2, 0, 2, 3]);
  glintGeometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(
    Float32Array.from({ length: glints * 4 }, () => rand()), 4));
  glintGeometry.instanceCount = glints;
  glintGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.15, 0), 0.4 * spread);
  const shimmer = new THREE.Mesh(glintGeometry, new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    vertexShader: SPARK_VERTEX,
    fragmentShader: SPARK_FRAGMENT,
    uniforms: { uTime, uIntensity, uRadius: { value: radius * 0.8 }, uRise: { value: 0.26 }, uSize: { value: 0.0028 } },
  }));
  shimmer.renderOrder = 21;
  bed.add(shimmer);

  const sheets: SheetInstance[] = Array.from({ length: 4 }, (_, i) => ({
    offset: [(rand() - 0.5) * 0.12, 0.02, (rand() - 0.5) * 0.12],
    width: 1.35 + i * 0.12,
    height: height * (0.82 + rand() * 0.18),
    seed: i * 3.7 + rand(),
  }));
  const wisps = new THREE.Mesh(
    sheetGeometry(sheets, new THREE.Sphere(new THREE.Vector3(0, height / 2, 0), height * 0.6 + 0.6)),
    new THREE.ShaderMaterial({
      ...PREMULTIPLIED,
      side: THREE.DoubleSide,
      vertexShader: SHEET_VERTEX,
      fragmentShader: KETORES_FRAGMENT,
      uniforms: { uTime, uIntensity, uSunDirection, uGlow, uLean: { value: 0.4 } },
    }));
  wisps.renderOrder = 22;
  object.add(wisps);

  const moteCount = 70;
  const moteGeometry = new THREE.InstancedBufferGeometry();
  moteGeometry.setAttribute('position', new THREE.Float32BufferAttribute(
    [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  moteGeometry.setIndex([0, 1, 2, 0, 2, 3]);
  moteGeometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(
    Float32Array.from({ length: moteCount * 4 }, () => rand()), 4));
  moteGeometry.instanceCount = moteCount;
  moteGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, height / 2, 0), height * 0.6 + 0.6);
  const motes = new THREE.Mesh(moteGeometry, new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    vertexShader: MOTE_VERTEX,
    fragmentShader: MOTE_FRAGMENT,
    uniforms: { uTime, uIntensity, uGlow, uHeight: { value: height } },
  }));
  motes.renderOrder = 23;
  object.add(motes);

  const demand = new AnimationDemand(object, (elapsed) => { uTime.value = elapsed; });
  const warmGlow = new THREE.Color(1.5, 1.28, 0.95);
  return {
    object,
    light: null,
    update(elapsed) { demand.update(elapsed); },
    setIntensity(value) { uIntensity.value = Math.max(0, value); },
    setAtmosphere(s) {
      uSunDirection.value.copy(s.sunDirection);
      // Indoors the smoke is lit by lamps and by shafts of sun.
      uGlow.value.setRGB(0.72, 0.55, 0.33).lerp(warmGlow, s.beamStrength);
    },
    dispose() { disposeObject(object); },
  };
}

// ---------------------------------------------------------------------------
// Menorah flame
// ---------------------------------------------------------------------------

const LAMP_VERTEX = /* glsl */ `
varying float vY;
varying vec3 vNormalV;
varying vec3 vViewV;
uniform float uTime;
uniform float uSeed;
uniform vec2 uTilt;
void main() {
  vec3 p = position;
  vY = p.y;
  float t = uTime + uSeed * 31.7;
  float stretch = 1.0 + 0.07 * sin(t * 8.1) + 0.05 * sin(t * 13.3 + 1.0);
  float bend = p.y * p.y;
  p.y *= stretch;
  p.x += bend * (uTilt.x + 0.055 * sin(t * 3.1) + 0.03 * sin(t * 7.7 + p.y * 4.0));
  p.z += bend * (uTilt.y + 0.055 * sin(t * 2.6 + 2.0) + 0.03 * sin(t * 6.9 + p.y * 4.0));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vNormalV = normalize(normalMatrix * normal);
  vViewV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const LAMP_FRAGMENT = /* glsl */ `
varying float vY;
varying vec3 vNormalV;
varying vec3 vViewV;
uniform float uIntensity;
void main() {
  float facing = abs(dot(normalize(vNormalV), normalize(vViewV)));
  float core = smoothstep(0.35, 1.0, facing);
  vec3 col = mix(vec3(1.0, 0.36, 0.05), vec3(1.0, 0.80, 0.42), core);
  // Dark zone around the wick and a faint blue base, as in a real oil flame.
  float wick = (1.0 - smoothstep(0.06, 0.26, vY)) * core;
  col = mix(col, vec3(0.55, 0.20, 0.05), wick * 0.75);
  col = mix(col, vec3(0.12, 0.22, 0.75), (1.0 - smoothstep(0.0, 0.16, vY)) * (1.0 - core) * 0.8);
  float power = mix(1.3, 4.1, core * smoothstep(0.12, 0.5, vY));
  float alpha = smoothstep(0.02, 0.55, facing) * mix(0.55, 1.0, smoothstep(0.05, 0.35, vY));
  alpha *= 1.0 - smoothstep(0.88, 1.0, vY) * 0.6;
  alpha *= min(uIntensity, 1.0);
  gl_FragColor = vec4(col * power * alpha * uIntensity, alpha * 0.85);
  ${FRAGMENT_OUTPUT}
}
`;

const HALO_VERTEX = /* glsl */ `
varying vec2 vUv;
uniform float uSize;
void main() {
  vUv = position.xy * 2.0;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.5, 0.0, 1.0);
  mv.xy += position.xy * uSize * length(modelMatrix[1].xyz);
  gl_Position = projectionMatrix * mv;
}
`;

const HALO_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform float uIntensity;
uniform float uFlicker;
uniform float uGlow;
void main() {
  float r = length(vUv);
  if (r > 1.0) discard;
  float fall = exp(-r * r * 9.0) * 0.35 + exp(-r * 3.4) * 0.125;
  fall *= 1.0 - smoothstep(0.6, 1.0, r);
  gl_FragColor = vec4(vec3(1.0, 0.55, 0.18) * fall * uIntensity * uFlicker * uGlow, 0.0);
  ${FRAGMENT_OUTPUT}
}
`;

export interface MenorahFlameOptions {
  /** Direction the flame leans, in local X and Z. Use it to turn lamps towards the centre. */
  lean?: [x: number, z: number];
  /** Add a real point light. Default false: light a seven-lamp Menorah with one or two. */
  light?: boolean;
  /** Give each lamp its own seed so that they do not flicker together. */
  seed?: number;
}

/**
 * One olive-oil flame. Scale 1 gives a flame 0.11 m tall. The origin is the
 * base of the flame, where the wick leaves the lamp.
 */
export function createMenorahFlame(scale = 1, options: MenorahFlameOptions = {}): AnimatedEffect {
  const { lean = [0, 0], light: withLight = false, seed = 1 } = options;
  const object = new THREE.Group();
  object.name = 'menorah-flame';
  const flame = new THREE.Group();
  flame.scale.setScalar(0.11 * scale);
  object.add(flame);

  const profile: THREE.Vector2[] = [];
  for (let i = 0; i <= 22; i++) {
    const y = i / 22;
    // Teardrop: round shoulder low down, fine point at the top.
    const r = 0.235 * Math.pow(Math.sin(Math.PI * Math.pow(y, 0.62)), 1.1) * (1 - 0.28 * y);
    profile.push(new THREE.Vector2(Math.max(r, 0.0005), y));
  }
  const uTime = { value: 0 };
  const uIntensity = { value: 1 };
  const uFlicker = { value: 1 };
  const uGlow = { value: 1 };
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 20), new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    vertexShader: LAMP_VERTEX,
    fragmentShader: LAMP_FRAGMENT,
    uniforms: {
      uTime, uIntensity,
      uSeed: { value: seed },
      uTilt: { value: new THREE.Vector2(lean[0], lean[1]) },
    },
  }));
  body.renderOrder = 24;
  flame.add(body);

  const haloGeometry = new THREE.PlaneGeometry(1, 1);
  haloGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 4);
  const halo = new THREE.Mesh(haloGeometry, new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    vertexShader: HALO_VERTEX,
    fragmentShader: HALO_FRAGMENT,
    uniforms: { uIntensity, uFlicker, uGlow, uSize: { value: 5.5 } },
  }));
  halo.renderOrder = 25;
  flame.add(halo);

  let light: THREE.PointLight | null = null;
  if (withLight) {
    light = new THREE.PointLight(0xffa855, 1, 0, 2);
    light.position.y = 0.08 * scale;
    object.add(light);
  }
  let glow = 1;

  const demand = new AnimationDemand(object, (elapsed) => {
    uTime.value = elapsed;
    uFlicker.value = flicker(elapsed, seed, 0.12);
    if (light) light.intensity = 2.4 * scale * scale * glow * uIntensity.value * uFlicker.value;
  });
  const effect: AnimatedEffect = {
    object,
    light,
    update(elapsed) { demand.update(elapsed, light); },
    setIntensity(value) { uIntensity.value = Math.max(0, value); },
    setAtmosphere(s) {
      // The lamps burn in a closed hall, so daylight outside dims them only a little to the eye.
      glow = 0.75 + 0.25 * s.lampGlow;
      uGlow.value = 0.6 + 0.4 * s.lampGlow;
    },
    dispose() { disposeObject(object); },
  };
  effect.update(0);
  return effect;
}

// ---------------------------------------------------------------------------
// Water
// ---------------------------------------------------------------------------

export interface PropheticWaterOptions {
  /**
   * 'uv': waves follow the mesh UVs. Use for basins, spigot streams and river ribbons.
   * 'world': waves follow world X and Z. Use for flat pools with arbitrary UVs.
   */
  mapping?: 'uv' | 'world';
  /** Waves per UV unit, or per metre in 'world' mode. Default [6, 6]. */
  scale?: [number, number];
  /** Flow in UV units (or metres) per second. Default [0, 0.12]. */
  flow?: [number, number];
  /** Ripple steepness. Default 0.32. */
  ripple?: number;
  /** White foam on ripple crests, 0..1. Default 0.12. */
  foam?: number;
  /** Colour seen looking straight down into the water. */
  deepColor?: THREE.ColorRepresentation;
  /** Colour at shallow angles. */
  shallowColor?: THREE.ColorRepresentation;
  /** Opacity looking straight down. Grazing angles are always more opaque. Default 0.58. */
  clarity?: number;
}

/**
 * Clear turquoise flowing water. It is a patched MeshPhysicalMaterial, so it
 * takes shadows, fog, lamps and environment reflections like everything else.
 */
export function createPropheticWaterMaterial(
  options: PropheticWaterOptions = {},
): AnimatedMaterial<THREE.MeshPhysicalMaterial> {
  const {
    mapping = 'uv', scale = [6, 6], flow = [0, 0.12], ripple = 0.32, foam = 0.12,
    deepColor = '#0c5f6b', shallowColor = '#7fd8d4', clarity = 0.58,
  } = options;
  const uniforms: Uniforms = {
    uTbTime: { value: 0 },
    uTbScale: { value: new THREE.Vector2(...scale) },
    uTbFlow: { value: new THREE.Vector2(...flow) },
    uTbRipple: { value: ripple },
    uTbFoam: { value: foam },
    uTbDeep: { value: new THREE.Color(deepColor) },
    uTbShallow: { value: new THREE.Color(shallowColor) },
    uTbClarity: { value: clarity },
  };
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.05,
    metalness: 0,
    ior: 1.333,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity: 1.25,
  });
  material.defines = { ...material.defines, ...(mapping === 'world' ? { TB_WATER_WORLD: '' } : {}) };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vTbWorld;\nvarying vec2 vTbUv;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${GLSL_WORLD_POSITION}
        vTbWorld = tbWorld4.xyz;\n vTbUv = uv;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vTbWorld;
        varying vec2 vTbUv;
        uniform float uTbTime, uTbRipple, uTbFoam, uTbClarity;
        uniform vec2 uTbScale, uTbFlow;
        uniform vec3 uTbDeep, uTbShallow;
        ${GLSL_NOISE}
        float tbWaves(vec2 p) {
          vec2 f = uTbFlow * uTbScale * uTbTime;
          vec2 q = p * uTbScale - f;
          float warp = tbNoise2(q * 0.6 + uTbTime * 0.12);
          float a = tbNoise2(q + warp * 1.3 + vec2(uTbTime * 0.21, 0.0));
          float b = tbNoise2(tbRot * q * 1.9 - f * 0.45 + vec2(0.0, uTbTime * 0.33));
          float c = tbNoise2(q * 4.3 - f * 0.8 - warp * 2.0 + uTbTime * 0.5);
          return a * 0.52 + b * 0.32 + c * 0.16;
        }`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        #ifdef TB_WATER_WORLD
          vec2 tbP = vTbWorld.xz;
          vec3 tbT = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
          vec3 tbB = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
        #else
          vec2 tbP = vTbUv;
          vec3 tbDpx = dFdx(-vViewPosition), tbDpy = dFdy(-vViewPosition);
          vec2 tbDux = dFdx(tbP), tbDuy = dFdy(tbP);
          float tbDet = tbDux.x * tbDuy.y - tbDuy.x * tbDux.y;
          float tbSgn = tbDet < 0.0 ? -1.0 : 1.0;
          vec3 tbT = normalize((tbDpx * tbDuy.y - tbDpy * tbDux.y) * tbSgn + 1e-9);
          vec3 tbB = normalize((tbDpy * tbDux.x - tbDpx * tbDuy.x) * tbSgn + 1e-9);
        #endif
        vec2 tbE = 0.12 / uTbScale;
        float tbH = tbWaves(tbP);
        float tbHx = tbWaves(tbP + vec2(tbE.x, 0.0)) - tbH;
        float tbHy = tbWaves(tbP + vec2(0.0, tbE.y)) - tbH;
        normal = normalize(normal - (tbT * tbHx + tbB * tbHy) * uTbRipple * 8.0);
        float tbNoV = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
        float tbFresnel = pow(1.0 - tbNoV, 4.0);
        float tbCrest = smoothstep(0.60, 0.80, tbH);
        float tbCaustic = pow(1.0 - abs(tbH - 0.5) * 2.0, 14.0);
        vec3 tbCol = mix(uTbDeep, uTbShallow, clamp(0.22 + tbH * 0.5 + tbFresnel * 0.45, 0.0, 1.0));
        tbCol += uTbShallow * tbCaustic * 0.22;
        diffuseColor.rgb = mix(tbCol, vec3(0.92, 0.97, 0.98), tbCrest * uTbFoam);
        diffuseColor.a = clamp(mix(uTbClarity, 0.97, tbFresnel) + tbCrest * uTbFoam, 0.0, 1.0);`);
  };
  material.customProgramCacheKey = () => `tb-water-${mapping}`;
  const demand = new AnimationDemand(material, (elapsed) => { uniforms.uTbTime.value = elapsed; });
  return Object.assign(material, {
    update(elapsed: number) { demand.update(elapsed); },
  });
}

// ---------------------------------------------------------------------------
// Volumetric light shafts
// ---------------------------------------------------------------------------

export interface SunbeamMaterialOptions {
  color?: THREE.ColorRepresentation;
  /** Peak added radiance. Default 0.35. */
  strength?: number;
  /** Larger values give softer edges. Default 2.2. */
  softness?: number;
  /** Amount of drifting dust, 0..1. Default 0.5. */
  dust?: number;
}

/**
 * Additive light shaft. Use with `createSunbeamGeometry`: it reads UV.y as the
 * distance along the shaft (0 at the source, 1 at the far end).
 */
export function createVolumetricSunbeamMaterial(
  options: SunbeamMaterialOptions = {},
): AnimatedMaterial<THREE.ShaderMaterial> {
  const { color = '#ffdf9e', strength = 0.35, softness = 2.2, dust = 0.5 } = options;
  const material = new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uStrength: { value: strength },
      uSoftness: { value: softness },
      uDust: { value: dust },
      uSeed: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vWorld;
      varying vec3 vAxis;
      varying float vAlong;
      void main() {
        vAlong = uv.y;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vAxis = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vWorld;
      varying vec3 vAxis;
      varying float vAlong;
      uniform float uTime, uStrength, uSoftness, uDust, uSeed;
      uniform vec3 uColor;
      ${GLSL_NOISE}
      void main() {
        vec3 v = normalize(cameraPosition - vWorld);
        // Angle measured around the shaft, so the edge is equally soft from any height.
        vec3 vPerp = v - vAxis * dot(v, vAxis);
        float len = length(vPerp);
        float facing = abs(dot(normalize(vNormalW), vPerp / max(len, 1e-3)));
        float soft = pow(facing, uSoftness) * smoothstep(0.02, 0.30, len);
        float along = smoothstep(0.0, 0.10, vAlong) * pow(1.0 - vAlong, 0.9);
        float streak = tbFbm3(vec3(vWorld.xz * 0.35, uSeed * 7.0) + vAxis * uTime * 0.02);
        float motes = tbFbm3(vWorld * 1.1 + vec3(uTime * 0.05, -uTime * 0.03, uTime * 0.04));
        float air = mix(1.0, 0.35 + 1.3 * streak * (0.45 + 1.1 * motes), uDust);
        float nearFade = smoothstep(0.3, 5.0, distance(cameraPosition, vWorld));
        gl_FragColor = vec4(uColor * uStrength * soft * along * air * nearFade, 0.0);
        ${FRAGMENT_OUTPUT}
      }`,
  });
  const demand = new AnimationDemand(material, (elapsed) => { material.uniforms.uTime!.value = elapsed; });
  return Object.assign(material, {
    update(elapsed: number) { demand.update(elapsed); },
  });
}

/**
 * Open cone that starts at the origin and runs along -Y for `length` metres.
 * `flatten` squeezes it across Z, for tall, narrow windows.
 */
export function createSunbeamGeometry(
  length: number, radiusStart: number, radiusEnd: number, flatten = 1,
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(radiusStart, radiusEnd, length, 36, 1, true);
  g.translate(0, -length / 2, 0);
  g.scale(1, 1, flatten);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  return g;
}
