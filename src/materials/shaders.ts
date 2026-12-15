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

const FLAME_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying float vSeed;
uniform float uTime;
uniform float uIntensity;
${GLSL_NOISE}
vec3 fireRamp(float h) {
  vec3 c = mix(vec3(0.35, 0.03, 0.004), vec3(1.0, 0.17, 0.015), smoothstep(0.0, 0.32, h));
  c = mix(c, vec3(1.0, 0.47, 0.07), smoothstep(0.25, 0.6, h));
  c = mix(c, vec3(1.0, 0.80, 0.36), smoothstep(0.55, 0.95, h));
  return c;
}
void main() {
  float x = vUv.x * 2.0 - 1.0;
  float y = vUv.y;
  float t = uTime * (0.9 + 0.25 * fract(vSeed * 7.13));
  float z = vSeed * 19.7;
  // Large slow roll, then fast fine tearing. Both scroll upwards.
  float roll = tbFbm3(vec3(x * 1.3, y * 1.5 - t * 1.25, z + t * 0.22));
  float tear = tbFbm3(vec3(x * 3.4 + roll * 1.4, y * 2.9 - t * 2.7, z * 1.7 + t * 0.45));
  float sway = (roll - 0.5) * 1.15 * y;
  float ax = abs(x + sway);
  float width = mix(0.80, 0.10, pow(y, 0.85));
  float body = 1.0 - smoothstep(width * 0.15, width, ax);
  float erode = y * 1.05 + (tear - 0.5) * 1.35 + (roll - 0.5) * 0.7;
  float d = body * (1.0 - smoothstep(0.18, 0.92, erode));
  d *= smoothstep(0.0, 0.05, y) * (1.0 - smoothstep(0.82, 1.0, y));
  d *= 1.0 - smoothstep(0.75, 1.0, abs(x));
  d = clamp(d, 0.0, 1.0);
  if (d < 0.004) discard;
  float heat = clamp(d * 1.25 * (1.12 - 0.62 * y), 0.0, 1.0);
  vec3 col = fireRamp(heat) * mix(1.1, 4.4, heat * heat) * uIntensity;
  float a = smoothstep(0.0, 0.45, d) * 0.62 * min(uIntensity, 1.0);
  gl_FragColor = vec4(col * smoothstep(0.0, 0.4, d) * 0.62, a);
  ${FRAGMENT_OUTPUT}
}
`;

const EMBER_VERTEX = /* glsl */ `
varying vec3 vLocal;
varying vec3 vNormalW;
void main() {
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
    n = mat3(instanceMatrix) * n;
  #endif
  vLocal = p.xyz;
  vNormalW = normalize(mat3(modelMatrix) * n);
  gl_Position = projectionMatrix * modelViewMatrix * p;
}
`;

const EMBER_FRAGMENT = /* glsl */ `
varying vec3 vLocal;
varying vec3 vNormalW;
uniform float uTime;
uniform float uIntensity;
uniform float uHeat;
uniform vec3 uSunDirection;
uniform vec3 uSunRadiance;
uniform vec3 uAmbient;
${GLSL_NOISE}
void main() {
  float coarse = tbFbm3(vLocal * 5.5);
  float fine = tbFbm3(vLocal * 19.0 + 4.0);
  // Cracks glow; charred faces stay dark and dusted with ash.
  float crack = 1.0 - smoothstep(0.0, 0.17, abs(fine - 0.5));
  float breathe = 0.72 + 0.28 * sin(uTime * 1.9 + coarse * 17.0) * sin(uTime * 0.83 + vLocal.x * 3.0);
  float glow = (crack * 0.8 + smoothstep(0.5, 0.75, coarse)) * breathe * uHeat;
  vec3 hot = mix(vec3(0.9, 0.06, 0.005), vec3(1.0, 0.42, 0.06), clamp(glow, 0.0, 1.0));
  vec3 charcoal = mix(vec3(0.018, 0.014, 0.012), vec3(0.22, 0.20, 0.185), smoothstep(0.55, 0.85, fine) * 0.7);
  vec3 lit = uAmbient * 0.8 + uSunRadiance * max(dot(normalize(vNormalW), uSunDirection), 0.0) * 0.318;
  gl_FragColor = vec4(charcoal * lit + hot * glow * 3.2 * uIntensity, 1.0);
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
  float s = uSize * length(modelMatrix[1].xyz) * mix(0.55, 1.25, aSeed.y) * (1.0 - 0.6 * life);
  mv.xy += position.xy * vec2(s, s * 2.3);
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
  vec3 col = mix(vec3(1.0, 0.62, 0.2), vec3(1.0, 0.18, 0.03), vLife);
  gl_FragColor = vec4(col * d * fade * 7.0 * uIntensity, 0.0);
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
  float body = smoothstep(0.0, 0.85, nz) * smoothstep(0.16, 0.72, big * 0.62 + small * 0.5);
  float ends = smoothstep(0.0, 0.045, vUv.y) * (1.0 - smoothstep(0.62, 1.0, vUv.y));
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
}

/**
 * Wood fire for the Mizbeach HaOlah.
 *
 * `scale` is the radius of the pyre in metres: `createAltarFireSystem(4 * AMAH)`
 * fills a ma'arachah of 4 amos radius. Flames reach about 2.6 × scale. Place
 * `object` on the altar top; the origin is the centre of the pyre's base.
 */
export function createAltarFireSystem(scale = 1, options: AltarFireOptions = {}): AnimatedEffect {
  const { smokeHeight = 85, smoke = true, logs = true, light: withLight = true, seed = 5 } = options;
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
    const emberMaterial = (heat: number) => new THREE.ShaderMaterial({
      vertexShader: EMBER_VERTEX,
      fragmentShader: EMBER_FRAGMENT,
      uniforms: { ...shared, uHeat: { value: heat } },
    });
    // Low mound of coals.
    const bed = new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    const pos = bed.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      const lump = 1 + 0.07 * Math.sin(a * 9 + pos.getY(i) * 11) + 0.04 * Math.sin(a * 17 + 1.3);
      pos.setXYZ(i, pos.getX(i) * lump, pos.getY(i) * 0.2 * lump, pos.getZ(i) * lump);
    }
    bed.computeVertexNormals();
    fire.add(new THREE.Mesh(bed, emberMaterial(1.0)));

    // Logs laid in alternating directions, like an ordered ma'arachah.
    const layers = 4;
    const perLayer = 5;
    const logMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.085, 0.1, 1.5, 9, 4), emberMaterial(0.62), layers * perLayer);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (let l = 0; l < layers; l++) {
      for (let k = 0; k < perLayer; k++) {
        const across = ((k + 0.5) / perLayer - 0.5) * 1.35;
        const jitter = (rand() - 0.5) * 0.09;
        const alongX = l % 2 === 0;
        e.set(alongX ? 0 : Math.PI / 2, alongX ? 0 : jitter, alongX ? Math.PI / 2 + jitter * 0.5 : 0);
        q.setFromEuler(e);
        const size = 0.85 + rand() * 0.3;
        m.compose(
          new THREE.Vector3(alongX ? jitter : across, 0.16 + l * 0.165, alongX ? across : jitter),
          q, new THREE.Vector3(size, 0.92 + rand() * 0.16, size));
        logMesh.setMatrixAt(l * perLayer + k, m);
      }
    }
    logMesh.castShadow = true;
    fire.add(logMesh);
  }

  const sheets: SheetInstance[] = [];
  const count = 20;
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996;
    const r = 0.74 * Math.sqrt((i + 0.4) / count);
    const inner = 1 - r;
    sheets.push({
      offset: [Math.cos(a) * r, 0.14 + 0.4 * inner, Math.sin(a) * r],
      width: 0.8 + 0.7 * inner + rand() * 0.25,
      height: 0.95 + 1.45 * inner * (0.75 + rand() * 0.5) + rand() * 0.3,
      seed: rand() * 10 + i,
    });
  }
  const flames = new THREE.Mesh(
    sheetGeometry(sheets, new THREE.Sphere(new THREE.Vector3(0, 1.3, 0), 2.4)),
    new THREE.ShaderMaterial({
      ...PREMULTIPLIED,
      side: THREE.DoubleSide,
      vertexShader: SHEET_VERTEX,
      fragmentShader: FLAME_FRAGMENT,
      uniforms: { uTime, uIntensity, uLean: { value: 0.75 } },
    }));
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
      uRadius: { value: 1 }, uRise: { value: 4.2 }, uSize: { value: 0.028 },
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
  const candela = 170 * scale * scale;
  let glow = 1;

  const effect: AnimatedEffect = {
    object,
    light,
    update(elapsed) {
      uTime.value = elapsed;
      if (light) light.intensity = candela * glow * uIntensity.value * flicker(elapsed, seed, 0.16);
    },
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
  seed?: number;
}

/**
 * Incense smoke for the Mizbeach HaZahav. The origin is the top of the coals.
 * Sized in metres for an altar 1 amah wide.
 */
export function createKetoresIncenseSystem(options: KetoresOptions = {}): AnimatedEffect {
  const { height = 4.2, seed = 3 } = options;
  const rand = seededRandom(seed * 104729 + 7);
  const object = new THREE.Group();
  object.name = 'ketores';
  const uTime = { value: 0 };
  const uIntensity = { value: 1 };
  const uSunDirection = { value: new THREE.Vector3(1, 0.3, 0).normalize() };
  const uSunRadiance = { value: new THREE.Color(1, 1, 1) };
  const uAmbient = { value: new THREE.Color(0.2, 0.18, 0.15) };
  const uGlow = { value: new THREE.Color(1.5, 1.28, 0.9) };

  const coals = new THREE.SphereGeometry(0.15, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  coals.scale(1, 0.32, 1);
  object.add(new THREE.Mesh(coals, new THREE.ShaderMaterial({
    vertexShader: EMBER_VERTEX,
    fragmentShader: EMBER_FRAGMENT,
    uniforms: { uTime, uIntensity, uSunDirection, uSunRadiance, uAmbient, uHeat: { value: 0.85 } },
  })));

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

  return {
    object,
    light: null,
    update(elapsed) { uTime.value = elapsed; },
    setIntensity(value) { uIntensity.value = Math.max(0, value); },
    setAtmosphere(s) {
      uSunDirection.value.copy(s.sunDirection);
      // Indoors the smoke is lit by lamps and by shafts of sun.
      uGlow.value.setRGB(0.72, 0.55, 0.33).lerp(new THREE.Color(1.5, 1.28, 0.95), s.beamStrength);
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

  const effect: AnimatedEffect = {
    object,
    light,
    update(elapsed) {
      uTime.value = elapsed;
      uFlicker.value = flicker(elapsed, seed, 0.12);
      if (light) light.intensity = 2.4 * scale * scale * glow * uIntensity.value * uFlicker.value;
    },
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
  return Object.assign(material, {
    update(elapsed: number) { uniforms.uTbTime.value = elapsed; },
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
  return Object.assign(material, {
    update(elapsed: number) { material.uniforms.uTime!.value = elapsed; },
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
