/**
 * Ray-marched fire, smoke and incense. Each plume is one unit box, and every plume of a set is drawn in one call.
 *
 * The back faces of the box are drawn, so the camera may stand inside it. The vertex shader takes the camera into the
 * space of the box, so no fragment inverts a matrix. A back face often lies behind a wall or under the ground, and
 * its own depth would hide the whole plume there. So the fragment writes the depth of the middle of the smoke that it
 * crossed: things nearer than that hide the plume, and the plume covers things behind it. When the engine also binds
 * the depth of the scene (`attachParticleDepth`), each ray ends at the first solid thing it meets.
 *
 * Everything depends on `uTime` alone, so any moment can be drawn by itself. There are no lights here.
 *
 * Space: the box runs from -0.5 to 0.5. `q` is the same space measured in widths of the box, so that shapes and noise
 * keep their proportions in a tall box. Local +Y is the way the fire or smoke flows.
 */
import * as THREE from 'three';
import type { QualityPreset } from '../engine/scene';
import { getSharedNoise3D, SHARED_PARTICLE_DEPTH } from './shaders';
import type { AtmosphereState } from './shaders';

export type VolumePlumeMode = 'ketores_cloud' | 'fire_column' | 'siege_smoke';

/** Samples along each ray. */
export const VOLUME_PLUME_STEPS: Readonly<Record<QualityPreset, number>> = {
  ultra_low: 14, low: 14, medium: 22, high: 34, ultra: 46,
};
const MAX_STEPS = VOLUME_PLUME_STEPS.ultra;
const MODE_INDEX: Readonly<Record<VolumePlumeMode, number>> = { ketores_cloud: 0, fire_column: 1, siege_smoke: 2 };

/** The depth of the scene as the engine shares it: raw 0..1 depth of a perspective camera. */
export interface ParticleDepthUniforms {
  uDepthTex: THREE.IUniform<THREE.Texture | null>;
  uDepthInvSize: THREE.IUniform<THREE.Vector2>;
  uCameraNearFar: THREE.IUniform<THREE.Vector2>;
  uDepthReady: THREE.IUniform<number>;
}

export interface VolumePlumeOptions {
  mode: VolumePlumeMode;
  /** Width, height and depth of the box, in metres. */
  size: readonly [number, number, number];
  /** Where the spine of the plume begins, in metres, in the space of the parent. For the cloud: the middle of the floor. */
  base?: readonly [number, number, number];
  /** Several plumes in one draw: the base and size of each. `size` then only sets the proportions of the noise. */
  plumes?: readonly { base: readonly [number, number, number]; size: readonly [number, number, number] }[];
  /** Radius where the plume begins and where it ends, in widths of the box. */
  radius?: readonly [number, number];
  /** Sideways reach of the spine along X and Z, in widths of the box. Fire bows out and returns; smoke leans ever further. */
  curveBend?: readonly [number, number];
  /** Fire: the colour of the core. Smoke and incense: the lit side. */
  colorA?: THREE.ColorRepresentation;
  /** Fire: the colour of the tongues. Smoke and incense: the shaded side. */
  colorB?: THREE.ColorRepresentation;
  /** Light of the fire below on the foot of the smoke, or of the coals on the incense. */
  glow?: THREE.ColorRepresentation;
  /** How much one width of the box hides. */
  density?: number;
  /** How fast it flows, in widths of the box per second. */
  rise?: number;
  /** Size of the billows: above 1 is finer. */
  billow?: number;
  /** Incense: where it rises, in metres from `base`. */
  source?: readonly [number, number, number];
  /** Dims what lies far off, as the fog of the scene does. */
  fog?: boolean;
  name?: string;
  quality?: QualityPreset;
}

export interface VolumePlume {
  readonly mesh: THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial>;
  readonly material: THREE.ShaderMaterial;
  readonly geometry: THREE.BoxGeometry;
  update(elapsed: number): void;
  setIntensity(value: number): void;
  setQuality(quality: QualityPreset): void;
  setAtmosphere(state: AtmosphereState): void;
  dispose(): void;
}

const VOLUME_VERTEX = /* glsl */ `
uniform vec3 uSunDirection;
varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec2 vClipZW;
flat varying vec3 vCamLocal;
flat varying vec3 vSunLocal;
flat varying vec2 vCamClipZW;
flat varying float vWidth;
flat varying float vSeed;
#ifdef USE_FOG
  flat varying float vFogSeen;
#endif
void main() {
  mat4 boxToWorld = modelMatrix;
  #ifdef USE_INSTANCING
    boxToWorld = modelMatrix * instanceMatrix;
  #endif
  vec4 world = boxToWorld * vec4(position, 1.0);
  vLocalPos = position;
  vWorldPos = world.xyz;
  vCamLocal = (inverse(boxToWorld) * vec4(cameraPosition, 1.0)).xyz;
  vWidth = length(boxToWorld[0].xyz);
  vSunLocal = normalize(vec3(dot(normalize(boxToWorld[0].xyz), uSunDirection),
    dot(normalize(boxToWorld[1].xyz), uSunDirection), dot(normalize(boxToWorld[2].xyz), uSunDirection)));
  // Each plume of a set has its own billows.
  vSeed = 0.0;
  #ifdef USE_INSTANCING
    vSeed = 16.0 * fract(sin(dot(instanceMatrix[3].xz, vec2(0.1271, 0.3117))) * 43.7585);
  #endif
  gl_Position = projectionMatrix * viewMatrix * world;
  vClipZW = gl_Position.zw;
  // Where the camera itself falls in clip space. Depth along the ray runs from here to the back face.
  vCamClipZW = projectionMatrix[3].zw;
}
`;

const VOLUME_FRAGMENT = /* glsl */ `
uniform sampler3D uNoise3D;
uniform sampler2D uDepthTex;
uniform vec2 uDepthInvSize;
uniform vec2 uCameraNearFar;
uniform float uDepthReady;
uniform float uTime;
uniform float uIntensity;
uniform float uSteps;
uniform float uDensity;
uniform float uRise;
uniform float uBillow;
uniform float uCurve;
uniform float uCurveZ;
uniform vec2 uRadius;
uniform vec3 uAspect;
uniform vec3 uSource;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uGlow;
uniform vec3 uSunColor;
uniform vec3 uAmbient;
varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec2 vClipZW;
flat varying vec3 vCamLocal;
flat varying vec3 vSunLocal;
flat varying vec2 vCamClipZW;
flat varying float vWidth;
flat varying float vSeed;
#ifdef USE_FOG
  uniform vec3 fogColor;
  uniform float fogDensity;
#endif

/** Interleaved gradient noise (Jimenez): a fixed pattern on the screen that hides the slices. */
float plumeJitter(vec2 pixel) {
  return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
}

/** Smooth billows from the shared 64-cell noise. One unit of p is one billow. */
float plumeNoise(vec3 p) {
  return texture(uNoise3D, p * 0.0625).b;
}

/** Light of a glowing body at t kelvin, from Planck's law at 610, 550 and 465 nm. Its range is pressed to suit a screen. */
vec3 plumeBlackbody(float t) {
  vec3 hue = exp(-(vec3(23587.0, 26160.0, 30942.0) - 23587.0) / t) * vec3(1.0, 1.68, 3.88);
  return hue * exp(-7.2 * (1000.0 / t - 1000.0 / 1900.0));
}

float plumeHg(float mu, float g) {
  float g2 = g * g;
  return (1.0 - g2) / pow(max(1.0 + g2 - 2.0 * g * mu, 1e-3), 1.5);
}

float plumePhase(float mu, float k) {
  return mix(plumeHg(mu, 0.55 * k), plumeHg(mu, -0.20 * k), 0.30);
}

/** The spine at height h (0 to 1), in widths of the box. */
vec2 plumeSpine(float h) {
  #if PLUME_MODE == 1
    return vec2(uCurve, uCurveZ) * (4.0 * h * (1.0 - h) - 0.5);
  #else
    return vec2(uCurve, uCurveZ) * (h * h - 0.5);
  #endif
}

/** Density at p in the box. 'fine' adds the small billows. */
float plumeDensity(vec3 p, bool fine) {
  float h = p.y + 0.5;
  vec3 q = p * uAspect;
  #if PLUME_MODE == 0
    // Incense fills the room. It lies thick beside the Aron and under the ceiling, and thin in the line of sight to the Kapores.
    vec3 wall = smoothstep(vec3(0.0), vec3(0.07), 0.5 - abs(p));
    float room = wall.x * wall.y * wall.z;
    if (room <= 0.0) return 0.0;
    vec3 from = q - uSource;
    float aside = length(from.xz * vec2(0.8, 1.0));
    float bank = exp(-pow((h - 0.20) / 0.24, 2.0)) * smoothstep(0.06, 0.30, aside);
    float veil = smoothstep(0.34, 0.88, h);
    float staff = exp(-dot(from.xz, from.xz) / (0.0016 + 0.05 * h * h)) * smoothstep(-0.02, 0.05, from.y) * 0.8;
    float sight = 1.0 - 0.82 * exp(-pow(from.z / 0.15, 2.0)) * (1.0 - smoothstep(0.30, 0.52, h));
    float fill = (0.16 + 0.80 * bank + 0.62 * veil) * sight + staff * 0.55;
    vec3 drift = vec3(sin(uTime * 0.11) * 0.22, -uTime * uRise, cos(uTime * 0.09) * 0.22);
    float n = plumeNoise(q * 5.2 * uBillow + drift * 5.2 + 3.7);
    if (fine) n = mix(n, plumeNoise(q * 12.7 * uBillow + drift * 9.1 + n * 1.8), 0.36);
    return room * fill * smoothstep(0.30, 0.68, n + 0.10 * (fill - 0.5));
  #else
    vec2 off = q.xz - plumeSpine(h);
    float radius = mix(uRadius.x, uRadius.y, pow(h, PLUME_MODE == 1 ? 1.0 : 0.72));
    float r = length(off) / radius;
    if (r >= 1.35) return 0.0;
    #if PLUME_MODE == 1
      float ends = smoothstep(0.0, 0.16, h) * (1.0 - smoothstep(0.88, 1.0, h));
      // Long tongues: the noise is drawn out along the flow.
      vec3 s = vec3(off.x, (q.y - uTime * uRise) * 0.42, off.y) * 6.4 * uBillow;
      float turn = plumeNoise(s * 0.6 + 2.3) - 0.5;
      s.xz += turn * 1.7;
      float n = plumeNoise(s);
      if (fine) n = mix(n, plumeNoise(s * 2.6 + vec3(0.0, -uTime * uRise * 1.9, 5.0)), 0.36);
      return clamp((1.0 - r * 1.05) * 0.95 + (n - 0.5) * (fine ? 2.0 : 1.35), 0.0, 1.0) * ends * smoothstep(1.35, 0.95, r);
    #else
      float ends = smoothstep(0.0, 0.045, h) * (1.0 - smoothstep(0.50, 1.0, h));
      // The billows grow and turn as they rise and cool.
      float size = mix(1.45, 0.72, smoothstep(0.0, 0.8, h));
      float curl = uTime * 0.05 + h * 2.6;
      mat2 roll = mat2(cos(curl), sin(curl), -sin(curl), cos(curl));
      vec3 s = vec3(roll * off, q.y - uTime * uRise).xzy * vec3(1.0, 0.82, 1.0) * 6.2 * uBillow + vSeed;
      float n = plumeNoise(s);
      if (fine) n = mix(n, plumeNoise(s * 2.7 + n * 2.1 + vec3(0.0, -uTime * uRise * 1.4, 0.0)), 0.36);
      // Near the source it is packed; above, the edges fray and open.
      float body = clamp((1.0 - r) * mix(1.7, 1.15, h) + (n - 0.5) * mix(1.5, 2.3, h), 0.0, 1.0);
      return body * ends * smoothstep(1.35, 0.9, r) * mix(1.0, 0.62, h) * size;
    #endif
  #endif
}

void main() {
  vec3 ray = vLocalPos - vCamLocal;
  // Along the ray, 0 is the camera and 1 is the back face.
  vec3 safe = mix(vec3(1e-6), ray, step(vec3(1e-6), abs(ray)));
  vec3 a = (-0.5 - vCamLocal) / safe, b = (0.5 - vCamLocal) / safe;
  vec3 lo = min(a, b), hi = max(a, b);
  float t0 = max(max(lo.x, lo.y), max(lo.z, 0.0));
  float t1 = min(min(hi.x, hi.y), min(hi.z, 1.0));
  if (uDepthReady > 0.5) {
    float d = texture2D(uDepthTex, gl_FragCoord.xy * uDepthInvSize).r;
    if (d < 0.99999) {
      float seen = uCameraNearFar.x * uCameraNearFar.y / max(uCameraNearFar.y - d * (uCameraNearFar.y - uCameraNearFar.x), 1e-5);
      t1 = min(t1, seen / max(vClipZW.y, 1e-4));
    }
  }
  if (t1 <= t0) discard;

  #ifdef TONE_MAPPING
    // Only the two fast presets tone map straight to the canvas. Keep them at the fewest samples.
    float steps = min(uSteps, ${VOLUME_PLUME_STEPS.low.toFixed(1)});
  #else
    float steps = uSteps;
  #endif
  bool fine = steps > 20.0;
  vec3 toBack = vWorldPos - cameraPosition;
  float reach = length(toBack);
  float dt = (t1 - t0) / steps;
  float stride = dt * reach / vWidth;
  float sigma = uDensity * min(uIntensity, 1.0);
  float t = t0 + dt * plumeJitter(gl_FragCoord.xy);

  #if PLUME_MODE != 1
    // Dual-lobe Henyey-Greenstein 3-octave multi-scattering phase (precomputed once per ray).
    float facing = dot(normalize(ray * uAspect), vSunLocal);
    float ph0 = min(plumePhase(facing, 1.0), 3.2);
    float ph1 = min(plumePhase(facing, 0.55), 2.4);
    float ph2 = min(plumePhase(facing, 0.30), 1.8);
  #endif

  vec4 accum = vec4(0.0);
  float T = 1.0;
  float middle = 0.0, weight = 0.0;
  for (int i = 0; i < ${MAX_STEPS}; i++) {
    if (float(i) >= steps || T < 0.04) break;
    vec3 p = vCamLocal + ray * t;
    float density = plumeDensity(p, fine);
    if (density > 0.004) {
      // What touches the camera fades out.
      density *= smoothstep(0.3, 1.7, t * reach);
      float h = p.y + 0.5;
      float sig = density * sigma;
      float tr = exp(-max(sig, 1e-4) * stride);
      float cover = T * (1.0 - tr);
      #if PLUME_MODE == 1
        float heat = density * mix(0.78, 1.08, h);
        // Thin-shell flame skin accentuates curling edges without blowing out thick incandescent cores.
        float skin = exp(-pow((heat - 0.50) / 0.16, 2.0));
        float heart = smoothstep(0.48, 0.98, heat);
        vec3 L = plumeBlackbody(mix(1220.0, 2450.0, smoothstep(0.04, 0.95, heat)))
          * mix(uColorB, uColorA, smoothstep(0.22, 0.85, heat))
          * (0.72 + 0.45 * skin + 0.55 * heart)
          * max(uIntensity, 1.0);
        accum.rgb += cover * L * (1.0 + 0.18 / max(sig, 0.18));
      #else
        // One look towards the sun feeds 3-octave multi-scattering for luminous volumetric smoke & ketores.
        vec3 above = p + vSunLocal * 0.11 / uAspect;
        float od = plumeDensity(above, false) * uDensity * 0.18;
        float sunScatter = (ph0 * exp(-od) + 0.45 * ph1 * exp(-od * 0.30) + 0.20 * ph2 * exp(-od * 0.09)) * 0.58;
        float shade = exp(-od * 0.85);
        vec3 amb = uAmbient * mix(0.68, 1.05, smoothstep(0.0, 0.85, h));
        vec3 light = mix(uColorB, uColorA, 0.25 + 0.75 * shade) * (amb + uSunColor * sunScatter);
        #if PLUME_MODE == 0
          vec3 from = p * uAspect - uSource;
          light += uGlow * exp(-dot(from, from) * 26.0);
        #else
          light = mix(light, light * 1.14 + 0.02, smoothstep(0.45, 1.0, h));
          light += uGlow * exp(-h * 13.0);
        #endif
        accum.rgb += cover * light;
      #endif
      middle += t * cover;
      weight += cover;
      T *= tr;
      accum.a = 1.0 - T;
    }
    t += dt;
  }
  if (accum.a < 0.003) discard;
  float at = middle / max(weight, 1e-5);
  #if PLUME_MODE == 0
    // The camera stands in this cloud. Without the depth of the scene, let it cover all but what is close at hand.
    if (uDepthReady < 0.5) at *= 0.35;
  #endif
  vec2 clip = mix(vCamClipZW, vClipZW, at);
  gl_FragDepth = clamp(clip.x / max(clip.y, 1e-5) * 0.5 + 0.5, 0.0, 1.0);

  #if PLUME_MODE == 1
    // Fire gives light more than it hides.
    gl_FragColor = vec4(accum.rgb, accum.a * 0.62);
  #else
    gl_FragColor = accum;
  #endif
  #ifdef USE_FOG
    float far = fogDensity * reach * at;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * gl_FragColor.a, 1.0 - exp(-far * far));
  #endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

interface Look { colorA: number; colorB: number; glow: number; density: number; rise: number; radius: readonly [number, number] }
const LOOKS: Readonly<Record<VolumePlumeMode, Look>> = {
  ketores_cloud: { colorA: 0xfff3dc, colorB: 0xcbb083, glow: 0xff9a45, density: 3.4, rise: 0.016, radius: [0.1, 0.5] },
  fire_column: { colorA: 0xfff4e2, colorB: 0xffc9a2, glow: 0x000000, density: 13, rise: 1.5, radius: [0.22, 0.42] },
  siege_smoke: { colorA: 0x8a7a6c, colorB: 0x2c2622, glow: 0x3a1607, density: 9, rise: 0.11, radius: [0.09, 0.29] },
};

const VR_MAX_STEPS = 10;
const live = new Set<{ uniforms: Record<string, THREE.IUniform>; steps: THREE.IUniform<number> }>();
let sharedDepth: ParticleDepthUniforms | null = SHARED_PARTICLE_DEPTH;
let sharedQuality: QualityPreset = 'medium';
let vrActive = false;

const stepsFor = (quality: QualityPreset): number =>
  vrActive ? Math.min(VOLUME_PLUME_STEPS[quality], VR_MAX_STEPS) : VOLUME_PLUME_STEPS[quality];

/**
 * Let every plume, now and later, end its rays at solid things. The uniform objects are shared, so the engine goes on
 * writing to its own. Before this call the plumes rely on their own depth alone.
 */
export function attachParticleDepth(depth: ParticleDepthUniforms): void {
  sharedDepth = depth;
  for (const { uniforms } of live) Object.assign(uniforms, pickDepth(depth));
}

/** Set the samples along each ray for every plume, now and later. */
export function setVolumePlumeQuality(quality: QualityPreset): void {
  sharedQuality = quality;
  const next = stepsFor(quality);
  for (const { steps } of live) steps.value = next;
}

/** Cap ray-march samples during stereo WebXR sessions to protect mobile headset fragment bandwidth. */
export function setVolumePlumeVr(active: boolean): void {
  if (vrActive === active) return;
  vrActive = active;
  const next = stepsFor(sharedQuality);
  for (const { steps } of live) steps.value = next;
}

const pickDepth = ({ uDepthTex, uDepthInvSize, uCameraNearFar, uDepthReady }: ParticleDepthUniforms): ParticleDepthUniforms =>
  ({ uDepthTex, uDepthInvSize, uCameraNearFar, uDepthReady });

const ownDepth = (): ParticleDepthUniforms => ({
  uDepthTex: { value: null },
  uDepthInvSize: { value: new THREE.Vector2(1, 1) },
  uCameraNearFar: { value: new THREE.Vector2(0.1, 1000) },
  uDepthReady: { value: 0 },
});

export function createVolumePlume(options: VolumePlumeOptions): VolumePlume {
  const { mode, size, base = [0, 0, 0], plumes, curveBend = [0, 0], billow = 1, source = [0, 0, 0], fog = false } = options;
  const look = LOOKS[mode];
  const [width, height, depth] = size;
  const uCurve = { value: curveBend[0] };
  const uTime = { value: 0 };
  const uIntensity = { value: 1 };
  const uSunDirection = { value: new THREE.Vector3(0.45, 0.8, 0.4).normalize() };
  const uSunColor = { value: new THREE.Color(0.62, 0.58, 0.52) };
  const uAmbient = { value: new THREE.Color(0.50, 0.50, 0.52) };
  const uColorA = { value: new THREE.Color(options.colorA ?? look.colorA) };
  const uColorB = { value: new THREE.Color(options.colorB ?? look.colorB) };
  const uGlow = { value: new THREE.Color(options.glow ?? look.glow) };
  const uSteps = { value: stepsFor(options.quality ?? sharedQuality) };
  const own = {
    uTime, uIntensity, uSunDirection, uSunColor, uAmbient, uColorA, uColorB, uGlow, uCurve, uSteps,
    uCurveZ: { value: curveBend[1] },
    uDensity: { value: options.density ?? look.density },
    uRise: { value: options.rise ?? look.rise },
    uBillow: { value: billow },
    uRadius: { value: new THREE.Vector2(...(options.radius ?? look.radius)) },
    uAspect: { value: new THREE.Vector3(1, height / width, depth / width) },
    uSource: { value: new THREE.Vector3(source[0], source[1] - height / 2, source[2]).divideScalar(width) },
    uNoise3D: { value: getSharedNoise3D() as THREE.Data3DTexture },
  };
  const uniforms: Record<string, THREE.IUniform> = {
    ...own,
    ...pickDepth(sharedDepth ?? ownDepth()),
    ...(fog ? THREE.UniformsUtils.clone(THREE.UniformsLib.fog) : {}),
  };
  const material = new THREE.ShaderMaterial({
    name: `volume plume ${mode}`,
    defines: { PLUME_MODE: MODE_INDEX[mode] },
    vertexShader: VOLUME_VERTEX,
    fragmentShader: VOLUME_FRAGMENT,
    uniforms,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    fog,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  // Everything the WebGPU port needs. The uniform objects are the live ones.
  material.userData.tsl = { kind: 'ray-marched-volume', mode, instanced: Boolean(plumes), ...own };

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  // The spine begins at `base`, not in the middle of the box.
  const bow = mode === 'ketores_cloud' ? 0 : 0.5;
  const placed = (matrix: THREE.Matrix4, at: readonly [number, number, number], [w, h, d]: readonly [number, number, number]): THREE.Matrix4 =>
    matrix.makeScale(w, h, d).setPosition(at[0] + bow * curveBend[0] * w, at[1] + h / 2, at[2] + bow * curveBend[1] * w);
  let mesh: THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial>;
  if (plumes) {
    const set = new THREE.InstancedMesh(geometry, material, plumes.length);
    const matrix = new THREE.Matrix4();
    plumes.forEach((plume, i) => set.setMatrixAt(i, placed(matrix, plume.base, plume.size)));
    set.computeBoundingSphere();
    mesh = set;
  } else {
    mesh = new THREE.Mesh(geometry, material);
    placed(new THREE.Matrix4(), base, size).decompose(mesh.position, mesh.quaternion, mesh.scale);
  }
  mesh.name = options.name ?? material.name;
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.renderOrder = 24;

  const entry = { uniforms: material.uniforms, steps: uSteps };
  live.add(entry);
  // The owner may free the material by itself, as the story stage does.
  const forget = (): void => {
    live.delete(entry);
    material.removeEventListener('dispose', forget);
  };
  material.addEventListener('dispose', forget);

  return {
    mesh, material, geometry,
    update(elapsed) { uTime.value = elapsed; },
    setIntensity(value) { uIntensity.value = Math.max(0, value); },
    setQuality(quality) { uSteps.value = stepsFor(quality); },
    setAtmosphere({ sunDirection, sunRadiance, ambientRadiance }) {
      uSunDirection.value.copy(sunDirection).normalize();
      // Smoke sends light every way, so it returns a small share of the sun.
      uSunColor.value.copy(sunRadiance).multiplyScalar(0.16);
      uAmbient.value.copy(ambientRadiance).multiplyScalar(0.62);
    },
    dispose() {
      mesh.removeFromParent();
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
      geometry.dispose();
      material.dispose();
      // The noise texture is shared by all plumes and stays.
    },
  };
}
