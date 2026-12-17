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
  type Node,
  MeshBasicNodeMaterial,
  MeshPhysicalNodeMaterial,
  MeshStandardNodeMaterial,
} from 'three/webgpu';
import {
  Fn,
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
  modelViewMatrix,
  modelWorldMatrix,
  modelWorldMatrixInverse,
  materialColor,
  positionGeometry,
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
  uv,
  vec2,
  vec3,
  vec4,
  instanceColor,
} from 'three/tsl';
import { getSharedNoise2D } from './shaders';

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
}

export interface TerrainClearUniformRefs {
  herodClear: { value: number };
  modernUrban: { value: number };
}

export interface TslSceneBridge {
  /** Convert any GLSL ShaderMaterial or onBeforeCompile hook on `root` and its descendants. */
  upgradeObject(root: THREE.Object3D): void;
  /** Sync dynamic uniforms and lazily arrived PBR textures before rendering a frame. */
  syncFrame(): void;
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

const uvMaps = ['map', 'alphaMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap', 'emissiveMap'] as const;

interface MaterialMirror {
  readonly hasUV: boolean;
  readonly source: THREE.Material;
  readonly target: MeshStandardNodeMaterial | MeshPhysicalNodeMaterial | MeshBasicNodeMaterial;
}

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

// r187 referenceAttribute is typed as a generic Node, even with an explicit matrix type.
const instanceMatrix = () => referenceAttribute('instanceMatrix', 'mat4') as unknown as Node<'mat4'>;

// These two shader patches keep their animation handles private in shaders.ts. Run
// just their uniform registration against empty sources, without a WebGL renderer.
function effectUniforms(src: THREE.MeshStandardMaterial) {
  const uniforms: Record<string, THREE.IUniform> = {};
  const shader = { uniforms, vertexShader: '', fragmentShader: '' };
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

  const fbm2Fast = (pIn: Node<'vec2'>) => {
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
    return s0.add(s1).add(s2).div(0.875);
  };

  return { sampleNoise2, sampleNoise2Pair, sampleNoise3, sampleNoise3Pair, fbm2Fast };
}

/** Copy core PBR properties and texture slots from a source Standard/Physical material to a NodeMaterial. */
function copyStandardProps(
  src: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  dst: MeshStandardNodeMaterial | MeshPhysicalNodeMaterial,
): void {
  dst.name = src.name ? `${src.name} [TSL]` : 'standard [TSL]';
  dst.color.copy(src.color);
  dst.emissive.copy(src.emissive);
  dst.emissiveIntensity = src.emissiveIntensity;
  dst.roughness = src.roughness;
  dst.metalness = src.metalness;
  dst.envMapIntensity = src.envMapIntensity;
  dst.bumpScale = src.bumpScale;
  dst.normalScale.copy(src.normalScale);
  dst.aoMapIntensity = src.aoMapIntensity;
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
    dst.transmission = src.transmission;
    dst.thickness = src.thickness;
  }
}

/** Incrementally mirror any texture or scalar updates that arrived asynchronously (photo/marble maps). */
function syncMaterialMirror(mirror: MaterialMirror): void {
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
  if (target.polygonOffset !== source.polygonOffset) {
    target.polygonOffset = source.polygonOffset;
    target.polygonOffsetFactor = source.polygonOffsetFactor;
    target.polygonOffsetUnits = source.polygonOffsetUnits;
    target.needsUpdate = true;
  }
  if (target.clippingPlanes !== source.clippingPlanes) {
    target.clippingPlanes = source.clippingPlanes;
    target.needsUpdate = true;
  }
  if (
    source instanceof THREE.MeshStandardMaterial &&
    (target instanceof MeshStandardNodeMaterial || target instanceof MeshPhysicalNodeMaterial)
  ) {
    let changed = false;
    target.normalScale.copy(source.normalScale);
    target.aoMapIntensity = source.aoMapIntensity;
    target.bumpScale = source.bumpScale;
    target.envMapIntensity = source.envMapIntensity;
    // deferMaps getters may load textures on first access. Avoid triggering them
    // on unwrapped variants, which cannot sample a material UV map.
    if (mirror.hasUV) {
      for (const slot of uvMaps) {
        const map = source[slot];
        if (target[slot] === map) continue;
        target[slot] = map;
        changed = true;
      }
    }
    if (target.envMap !== source.envMap) { target.envMap = source.envMap; changed = true; }
    if (!target.color.equals(source.color)) target.color.copy(source.color);
    if (!target.emissive.equals(source.emissive)) target.emissive.copy(source.emissive);
    if (target.emissiveIntensity !== source.emissiveIntensity) target.emissiveIntensity = source.emissiveIntensity;
    if (target.roughness !== source.roughness) target.roughness = source.roughness;
    if (target.metalness !== source.metalness) target.metalness = source.metalness;
    if (changed) target.needsUpdate = true;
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

  const horizonColorNode = (dir: Node<'vec3'>, skyNodes: ReturnType<typeof makeSkyNodes>) => {
    const eyeLen = max(length(dir.xz), float(1e-6));
    const glowLen = max(length(skyNodes.uGlowDir.xz), float(1e-6));
    const g = clamp(dot(dir.xz.div(eyeLen), skyNodes.uGlowDir.xz.div(glowLen)), float(-1.0), float(1.0));
    return mix(skyNodes.uHorizonAnti, skyNodes.uHorizonSun, pow(g.mul(0.5).add(0.5), float(3.5)));
  };

  // -------------------------------------------------------------------------
  // 1. Sky Dome (TSL procedural Rayleigh/Mie + clouds + sun/moon + stars)
  // -------------------------------------------------------------------------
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
        float(12.566).mul(pow(max(float(1.0 + g2).sub(c.mul(2.0 * g)), float(1e-4)), float(1.5))),
      );
    };

    mat.colorNode = Fn(() => {
      const d = normalize(positionLocal);
      const e = max(d.y, float(0.0));
      const cosGlow = clamp(dot(d, sn.uGlowDir), -1, 1);
      const horizon = horizonColorNode(d, sn);

      let col: Node<'vec3'> = mix(
        horizon,
        sn.uMiddle,
        float(1.0).sub(exp(e.mul(float(7.5).add(sn.uStars.mul(5.5))).negate())),
      );
      col = mix(
        col,
        sn.uZenith,
        float(1.0).sub(exp(e.mul(e).mul(4.2).add(e.mul(0.75)).negate())),
      );

      const mie = hg(cosGlow, 0.76).mul(1.5).add(hg(cosGlow, 0.35).mul(0.9));
      col = col.add(sn.uGlow.mul(mie).mul(exp(e.mul(-1.4))));

      // Procedural dual-deck drifting clouds above the horizon
      const dySafe = max(d.y, float(0.015));
      const pRaw = d.xz.div(dySafe.add(0.16));
      const pWind = vec2(
        pRaw.x.mul(0.92).add(pRaw.y.mul(0.39)),
        pRaw.x.mul(-0.39).add(pRaw.y.mul(0.92)),
      ).add(vec2(sn.uTime.mul(0.0016), sn.uTime.mul(0.0005)));

      const warp = fbm2Fast(pWind.mul(0.9).add(3.0));
      const wisps = fbm2Fast(vec2(pWind.x.mul(0.85), pWind.y.mul(3.3)).add(warp.mul(1.9)));
      const patches = smoothstep(float(0.36), float(0.68), fbm2Fast(pWind.mul(0.55).add(21.0)));
      const cloudMask = smoothstep(float(0.012), float(0.20), d.y);
      const density = smoothstep(float(0.42), float(0.84), wisps).mul(patches).mul(sn.uClouds).mul(cloudMask);

      const back = cosGlow.mul(0.5).add(0.5);
      const silver = pow(max(cosGlow, float(0.0)), float(10.0));
      const reached = mix(float(1.0), pow(back, float(5.0)), sn.uStars);
      const lit = clamp(
        float(0.46).add(back.mul(back).mul(0.54)).mul(float(1.2).sub(density.mul(0.45))),
        float(0.0),
        float(1.0),
      ).mul(reached);
      const cloudCol = mix(sn.uCloudShade, sn.uCloudLit, lit).mul(float(1.0).add(silver.mul(0.7)));
      col = mix(col, cloudCol, clamp(density.mul(0.85), float(0.0), float(0.80)));

      // Soft horizon blend below eye level
      col = mix(horizon, col, smoothstep(float(-0.02), float(0.012), d.y));

      if (includeDiscAndStars) {
        // Twinkling twilight starfield
        const starUv = vec2(
          atan(d.z, d.x).mul(0.15915494).add(0.5),
          asin(clamp(d.y, float(-1.0), float(1.0))).mul(0.31830989).add(0.5),
        );
        const cell = starUv.mul(vec2(512, 256));
        const starSample = sampleNoise2(floor(cell));
        const radius = length(fract(cell).sub(0.5));
        const starBright = smoothstep(0.97, 1, starSample).mul(float(1).sub(smoothstep(0.015, 0.22, radius)));
        const twinkle = float(0.78).add(sin(sn.uTime.mul(2.8).add(starSample.mul(90.0))).mul(0.22));
        col = col.add(
          vec3(0.92, 0.94, 1.0)
            .mul(starBright)
            .mul(twinkle)
            .mul(sn.uStars)
            .mul(smoothstep(float(0.03), float(0.32), d.y))
            .mul(2.2),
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
      const ambient = mix(sn.uMiddle, sn.uHorizonSun.add(sn.uHorizonAnti).mul(0.5), float(0.5)).mul(0.75);
      const direct = sn.uSunRad.mul(max(dot(n, sn.uSunDir), float(0.0))).mul(0.3183);
      return albedo.mul(direct.add(ambient));
    })();
    return own(mat);
  };

  // -------------------------------------------------------------------------
  // 3. Macro Variation Standard Material (`tb-macro` — architecture, stone, gold)
  // -------------------------------------------------------------------------
  const createMacroStandardMaterial = (
    src: THREE.MeshStandardMaterial,
    amount = 0.12,
    metres = 11,
  ): MeshStandardNodeMaterial => {
    const mat = new MeshStandardNodeMaterial();
    copyStandardProps(src, mat);
    const invMetres = 1 / Math.max(0.1, metres);

    mat.colorNode = Fn(() => {
      // materialColor reads the current map, UV transform, color and alpha. r187
      // then multiplies vertex/instance colors once in setupDiffuseColor().
      const mp = positionWorld.xz.add(vec2(positionWorld.y.mul(0.61), positionWorld.y.mul(-0.47))).mul(invMetres);
      const pair = sampleNoise2Pair(mp);
      const m1 = pair.x.mul(0.67).add(sampleNoise2(mp.mul(2.03).add(17.3)).mul(0.33)).sub(0.5);
      const m2 = pair.y.sub(0.5);
      const lumMod = float(1.0).add(m1.mul(2.0 * amount));
      const warmMod = vec3(1.0, 1.0, 1.0).add(vec3(0.5, 0.0, -0.8).mul(m2.mul(amount)));
      return (convert(materialColor, 'vec4') as Node<'vec4'>).mul(vec4(warmMod.mul(lumMod), 1));
    })();

    return mat;
  };

  // -------------------------------------------------------------------------
  // 4. Jerusalem Terrain Ground (`tb-ground` — strata, terraces, aerial blend)
  // -------------------------------------------------------------------------
  const createGroundMaterial = (src: THREE.MeshStandardMaterial): MeshStandardNodeMaterial => {
    const mat = new MeshStandardNodeMaterial();
    copyStandardProps(src, mat);
    mat.defines = { ...(mat.defines ?? {}), TB_NO_POINT_LIGHTS: '' };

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
    const uAerialBlend = bindUniform(aerial?.uAerialBlend, 0);
    const uAerialNearRect = bindUniform(aerial?.uAerialNearRect, new THREE.Vector4(-1259.52, -1200, 1 / 2400, 1 / 2400));
    const uAerialWideRect = bindUniform(aerial?.uAerialWideRect, new THREE.Vector4(-4459.52, -4400, 1 / 8800, 1 / 8800));

    mat.colorNode = Fn(() => {
      const p = positionWorld.xz;
      const n = normalize(normalWorld);
      const slope = float(1.0).sub(n.y);
      const broad = fbm2Fast(p.mul(0.0105));
      const mid = fbm2Fast(p.mul(0.065).add(40.0));
      const fine = mix(float(0.5), fbm2Fast(p.mul(0.62).add(7.0)), float(1).sub(smoothstep(0.5, 2.6, length(fwidth(p)))));

      const soil = mix(vec3(0.335, 0.235, 0.140), vec3(0.455, 0.365, 0.235), mid);
      let grass: Node<'vec3'> = mix(vec3(0.365, 0.330, 0.180), vec3(0.165, 0.198, 0.092), smoothstep(float(0.35), float(0.70), broad));
      grass = mix(grass, vec3(0.300, 0.312, 0.222), smoothstep(float(0.42), float(0.72), fbm2Fast(p.mul(0.019).add(63.0))).mul(0.6));
      const rock = mix(vec3(0.46, 0.39, 0.29), vec3(0.70, 0.63, 0.50), fine);

      let col: Node<'vec3'> = mix(soil, grass, smoothstep(float(0.36), float(0.62), mid.mul(0.6).add(fine.mul(0.4))));
      const bareSlope = smoothstep(float(0.10), float(0.30), slope.add(mid.sub(0.5).mul(0.28)));
      const bareOutcrop = smoothstep(float(0.60), float(0.72), fbm2Fast(p.mul(0.030).add(90.0))).mul(0.8);
      const bare = max(bareSlope, bareOutcrop);
      col = mix(col, rock, bare.mul(smoothstep(float(0.25), float(0.60), fine.add(0.15))));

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
      const stones = float(0.62).add(sampleNoise2(vec2(dot(p, vec2(0.8, 0.6)).mul(1.7), positionWorld.y.mul(3.6))).mul(0.55));
      col = mix(col, vec3(0.64, 0.54, 0.39).mul(stones), wallBand.mul(terraced).mul(0.88));
      col = col.mul(float(1.0).sub(terraced.mul(smoothstep(float(0.82), float(1.0), stepVal)).mul(0.45)));
      col = col.mul(float(0.78).add(fine.mul(0.44)));

      if (nearMap && wideMap) {
        const uvNear = clamp(p.sub(uAerialNearRect.xy).mul(uAerialNearRect.zw), vec2(0.0), vec2(1.0));
        const uvWide = clamp(p.sub(uAerialWideRect.xy).mul(uAerialWideRect.zw), vec2(0.0), vec2(1.0));
        const nearEdge = min(min(uvNear.x, float(1.0).sub(uvNear.x)), min(uvNear.y, float(1.0).sub(uvNear.y)));
        const nearMask = smoothstep(float(0.0), float(0.05), nearEdge);
        const wideMask = float(1.0).sub(smoothstep(float(3950.0), float(4350.0), length(p.sub(vec2(-59.52, 0.0)))));
        const aerialCol = mix(
          wideMap.sample(uvWide).rgb,
          nearMap.sample(uvNear).rgb,
          nearMask,
        );
        col = mix(col, aerialCol, uAerialBlend.mul(wideMask));
      }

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
    if (clear && mesh instanceof THREE.InstancedMesh) {
      const herod = bindUniform(clear.herodClear, 0);
      const modern = bindUniform(clear.modernUrban, 0);
      mat.positionNode = Fn(() => {
        // r187 applies instancing before positionNode. Test the instance origin,
        // then collapse the whole instance to a point, including in shadow draws.
        const matrix = instanceMatrix();
        const p = modelWorldMatrix.mul(matrix.mul(vec4(0, 0, 0, 1))).xz;
        const inside = (x0: number, z0: number, x1: number, z1: number) =>
          p.x.greaterThan(x0).and(p.x.lessThan(x1)).and(p.y.greaterThan(z0)).and(p.y.lessThan(z1));
        const enclosure = inside(-190, -286, 152, 286)
          .or(inside(-225, 195, -150, 275)).or(inside(-430, 92, -155, 118));
        const urban = distance(p, vec2(-59.52, 0)).lessThan(2200);
        const cleared = herod.greaterThan(0.5).and(enclosure).or(modern.greaterThan(0.5).and(urban));
        return select(cleared, vec3(0), positionLocal);
      })();
    }

    const leaf = mesh.geometry.hasAttribute('aLeaf') ? attribute('aLeaf', 'float') : float(0);
    const far = smoothstep(120, 900, distance(positionWorld, cameraPosition));
    const noise = near
      ? sampleNoise3(positionWorld.mul(5.5)).mul(0.6).add(sampleNoise3(positionWorld.mul(13)).mul(0.4))
      : sampleNoise3(positionWorld.mul(0.45));
    if (near && mesh.geometry.hasAttribute('aLeaf')) {
      const eye = normalize(cameraPosition.sub(positionWorld));
      const rim = abs(dot(normalWorld, eye));
      mat.maskNode = leaf.lessThanEqual(0.5).or(noise.mul(0.85).lessThanEqual(rim.add(0.30)));
      const jitter = sampleNoise3Pair(positionWorld.mul(7)).sub(0.5);
      mat.normalNode = normalize(normalViewGeometry.add(vec3(jitter, 0).mul(leaf).mul(1.5)));
    }
    mat.colorNode = Fn(() => {
      if (!near) {
        const tone = mix(noise.mul(0.32).add(0.84), noise.mul(0.48).add(0.76), leaf);
        return materialColor.mul(tone).mul(leaf.mul(0.10).add(1));
      }
      const tone = mix(noise, float(0.56), far.mul(0.7));
      const diffuse = mix(tone.mul(0.4).add(0.8), tone.mul(1.15).add(0.38), leaf);
      const silver = smoothstep(0.5, 0.72, sampleNoise3(positionWorld.mul(3.1).add(7)))
        .mul(float(1).sub(far.mul(0.5))).mul(leaf);
      // setupDiffuseColor multiplies in both the painted canopy and the instance tint.
      return materialColor.mul(diffuse).mul(vec3(1).add(vec3(0.24, 0.25, 0.18).mul(silver)))
        .mul(far.mul(leaf).mul(0.18).add(1));
    })();
    return mat;
  };

  // -------------------------------------------------------------------------
  // 6. Prophetic Water (`tb-water-uv` / `tb-water-world`)
  // -------------------------------------------------------------------------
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
    const p = world ? positionWorld.xz : uv();
    const shore = mesh.geometry.hasAttribute('aShore')
      ? smoothstep(0.55, 1, clamp(attribute('aShore', 'float').sub(1), 0, 1)) : float(0);
    const q = p.sub(flow.mul(time)).mul(scale);
    const near = float(1).sub(smoothstep(0.25, 1.1, length(fwidth(q))));
    const waves = sampleNoise2Pair(q.mul(0.55).add(vec2(time.mul(0.1), 0))).sub(0.5);
    const tilt = waves.mul(ripple).mul(near).mul(2);
    const perturb = cameraViewMatrix.mul(vec4(tilt.x, 0, tilt.y, 0)).xyz;
    mat.normalNode = normalize(normalViewGeometry.sub(perturb));
    mat.roughnessNode = sqrt(dot(ripple, ripple).mul(float(1).sub(near.mul(near))).add(0.0064));
    const froth = fbm2Fast(q.add(waves).mul(1.7).add(3));
    const white = smoothstep(0.48, 0.74, froth.add(shore.mul(0.1))).mul(foam).mul(near);
    const body = clarity.mul(clarity).mul(float(1).sub(shore.mul(0.7)));
    const view = normalize(cameraPosition.sub(positionWorld));
    const fresnel = pow(float(1).sub(clamp(abs(dot(normalWorld, view)), 0, 1)), 4).mul(0.965).add(0.035);
    const open = float(1).sub(body).mul(float(1).sub(fresnel)).mul(float(1).sub(white));
    const water = mix(deep, shallow, shore.mul(0.4).add(0.34));
    mat.colorNode = mix(water, vec3(0.86, 0.92, 0.93), white.div(max(white.add(body.mul(float(1).sub(white))), 0.001)));
    mat.opacityNode = float(1).sub(open);
    return mat;
  };

  // -------------------------------------------------------------------------
  // 7. Hearth Ash / Coals / Logs (`tb-hearth-*`)
  // -------------------------------------------------------------------------
  const createHearthMaterial = (
    src: THREE.MeshStandardMaterial,
    kind: 'ash' | 'coal' | 'log',
  ): MeshStandardNodeMaterial => {
    const mat = new MeshStandardNodeMaterial();
    copyStandardProps(src, mat);
    const u = effectUniforms(src);
    const uTime = bindUniform(u.uHTime, 0);
    const gain = bindUniform(u.uHIntensity, 1).mul(bindUniform(u.uHHeat, 1));
    const hearth = positionLocal.mul(bindUniform(u.uHFrequency, 1));

    mat.colorNode = Fn(() => {
      const n = sampleNoise3(hearth.mul(kind === 'ash' ? 9.0 : 16.0));
      if (kind === 'ash') {
        return mix(vec3(0.11, 0.09, 0.08), vec3(0.48, 0.45, 0.42), n);
      }
      if (kind === 'coal') {
        return mix(vec3(0.08, 0.06, 0.05), vec3(0.22, 0.14, 0.10), n);
      }
      const r = length(hearth.xz);
      const charMask = float(1.0).sub(smoothstep(float(0.28), float(0.82), r));
      return mix(vec3(0.40, 0.28, 0.17).mul(float(0.75).add(n.mul(0.4))), vec3(0.08, 0.06, 0.05), charMask);
    })();

    const emission = Fn(() => {
      const pulse = float(0.82).add(sin(uTime.mul(3.4).add(hearth.x.mul(7.0))).mul(0.18));
      const hotNoise = sampleNoise3(hearth.mul(12.0).add(vec3(0.0, uTime.mul(0.25), 0.0)));
      const r = length(hearth.xz);
      const centerHeat = float(1.0).sub(smoothstep(float(0.25), float(0.95), r));
      if (kind === 'coal') {
        const glow = smoothstep(float(0.32), float(0.78), hotNoise).mul(centerHeat).mul(pulse);
        return mix(vec3(0.9, 0.14, 0.01), vec3(2.4, 0.72, 0.09), glow).mul(glow.mul(1.8));
      }
      if (kind === 'ash') {
        const ember = smoothstep(float(0.55), float(0.88), hotNoise).mul(centerHeat).mul(pulse);
        return vec3(1.6, 0.34, 0.04).mul(ember.mul(0.75));
      }
      const crack = smoothstep(float(0.62), float(0.90), hotNoise).mul(centerHeat).mul(pulse);
      return vec3(2.1, 0.48, 0.05).mul(crack.mul(1.1));
    })();

    mat.emissiveNode = emission.mul(gain);
    return mat;
  };

  // -------------------------------------------------------------------------
  // 8. Volumetric Sunbeam (`sunbeam` ShaderMaterial)
  // -------------------------------------------------------------------------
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
      const streak = sampleNoise3(vec3(positionWorld.x.mul(0.42), positionWorld.z.mul(0.42), uSeed.mul(7.0)).add(axis.mul(uTime.mul(0.02))));
      const motes = sampleNoise3(positionWorld.mul(1.45).add(vec3(uTime.mul(0.05), uTime.mul(-0.03), uTime.mul(0.04))));
      const air = mix(float(1.0), float(0.35).add(streak.mul(float(0.45).add(motes.mul(1.1))).mul(1.3)), uDust);
      const nearFade = smoothstep(float(0.3), float(5.0), distance(cameraPosition, positionWorld));
      return uStrength.mul(1.35).mul(soft).mul(along).mul(air).mul(nearFade);
    });

    mat.colorNode = uColor;
    mat.opacityNode = beamFactor();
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
    const sootTex = src.uniforms.uSoot?.value as THREE.Texture | undefined;
    // CircleGeometry UVs already cover the soot disk, with Z reversed by rotateX.
    mat.colorNode = sootTex ? texture(sootTex, vec2(uv().x, float(1).sub(uv().y))) : vec4(0.04, 0.03, 0.025, 0.65);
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

  const createAltarFlameMaterial = (src: THREE.ShaderMaterial): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = 'altar-flames [TSL]';
    mat.transparent = true;
    mat.depthWrite = false;
    const time = bindUniform(src.uniforms.uTime, 0);
    const intensity = bindUniform(src.uniforms.uIntensity, 1);
    const seed = bindUniform(src.uniforms.uSeed, 0);
    const depth = bindUniform(src.uniforms.uSliceDepth, 2.8 / 34);
    const centre = vec3(0, 1.3, 0);

    mat.positionNode = Fn(() => {
      const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz.sub(centre);
      const dir = select(length(eye).greaterThan(1e-6), eye.div(max(length(eye), 1e-6)), vec3(0, 0, 1));
      const right = upright(dir);
      const up = cross(dir, right);
      return centre.add(dir.mul(attribute('aSlice', 'float'))
        .add(right.mul(positionGeometry.x)).add(up.mul(positionGeometry.y)).mul(1.75));
    })();

    mat.colorNode = Fn(() => {
      const p = positionLocal;
      const drift = vec3(p.x, p.y.mul(0.72).sub(time.mul(1.35)), p.z).mul(1.55).add(seed);
      const roll = sampleNoise3Pair(drift).sub(0.5);
      const xz = p.xz.add(roll.mul(p.y.mul(0.42).add(0.1)));
      const radius = length(xz).mul(p.y.mul(0.2).add(1));
      const tongue = smoothstep(0.12, 0.88, sampleNoise2(xz.mul(3.1).add(vec2(0.42, -0.33).mul(time)).add(seed)));
      const top = mix(float(0.75), float(2.35), exp(radius.mul(radius).mul(-2))).mul(tongue.mul(0.8).add(0.55));
      const h = p.y.div(top);
      const lick = vec3(xz.x.mul(3.3), p.y.mul(1.45).sub(time.mul(2.35)), xz.y.mul(3.3)).add(seed);
      const fine = sampleNoise3(lick.mul(vec3(2.3, 1.7, 2.3)).add(vec3(0, time.mul(-1.3), 4.1)));
      const tear = sampleNoise3(lick).mul(0.62).add(fine.mul(0.38));
      const density = tear.mul(2.5).sub(0.66).sub(h.mul(0.92))
        .mul(float(1).sub(smoothstep(0.55, 1, radius))).mul(smoothstep(0.02, 0.28, p.y));
      const heat = clamp(density.mul(2.4).mul(float(1.15).sub(h.mul(0.5))), 0, 1);
      const red = mix(vec3(0.7, 0.05, 0.002), vec3(2.9, 0.90, 0.085), smoothstep(0, 0.44, heat));
      const hot = mix(red, vec3(4.3, 1.62, 0.22), smoothstep(0.36, 0.84, heat));
      // Beer-Lambert transmittance keeps the 16- and 34-slice quality modes consistent.
      const alpha = float(1).sub(exp(smoothstep(0, 0.14, density).mul(depth).mul(-3.6)));
      return vec4(hot.mul(max(intensity, 1)), alpha.mul(clamp(intensity, 0, 1)));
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
      const height = uRise.mul(seed.w.mul(0.55).add(0.45)).mul(float(1).sub(pow(float(1).sub(life), 1.7)));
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
    mat.positionNode = Fn(() => {
      // Keep the pillar world-vertical, rotating only the width toward the camera.
      const width = right.mul(positionGeometry.x).mul(uHalfWidth).mul(2);
      const delta = width.add(vec3(0, positionGeometry.y.mul(uHeight), 0));
      return modelWorldMatrixInverse.mul(vec4(delta, 0)).xyz;
    })();

    mat.colorNode = Fn(() => {
      const y = uv().y.mul(uHeight);
      const x = uv().x.mul(2).sub(1).mul(uHalfWidth);
      const radius = mix(r0, r1, pow(max(uv().y, 0), 0.65));
      const scroll = y.sub(uTime.mul(uRise));
      const edge = sampleNoise3(vec3(x.mul(2), scroll.div(r1), uTime.mul(0.07)));
      const nx = x.div(radius.mul(edge.mul(0.6).add(0.64)));
      const rim = max(float(1).sub(nx.mul(nx)), 0);
      const q = vec3(x, scroll, sqrt(rim).mul(radius)).div(r1).mul(1.7);
      const billow = sampleNoise3(q).mul(0.64).add(sampleNoise3(q.mul(2.07).add(5.1)).mul(0.36));
      const normal = normalize(right.mul(nx).add(cross(right, vec3(0, 1, 0)).mul(sqrt(rim).add(0.2))));
      const lit = smoothstep(-0.6, 1, dot(normal, sun)).mul(billow.mul(0.44).add(0.62));
      const fire = uFireGlow.mul(exp(y.div(r0).mul(-0.25))).mul(uIntensity);
      const light = uAmbient.mul(0.7).add(radiance.mul(lit).mul(0.166)).add(fire);
      const ends = smoothstep(0, 1, y.div(r0.mul(7))).mul(float(1).sub(smoothstep(0.62, 1, uv().y)));
      const body = smoothstep(0, 0.9, rim.mul(billow.mul(0.9).add(0.5))).mul(smoothstep(0.08, 0.6, billow));
      return vec4(uTint.mul(light), clamp(body.mul(ends).mul(uDensity).mul(uIntensity), 0, 0.94));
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
      let density: Node<'float'> = exp(veil.mul(veil).negate()).mul(0.18);
      for (let i = 0; i < 3; i++) {
        const swing = sampleNoise2(vec2(y.mul(4.2 + i * 1.7).sub(t.mul(2.3 + i * 0.6)), seed.add(i * 5.3))).sub(0.5);
        const delta = offset.sub(swing.mul(loose.mul(0.78).add(smoothstep(0, 0.12, y).mul(0.07))));
        const d = delta.div(loose.mul(0.075 + i * 0.05).add(0.01));
        density = density.add(exp(d.mul(d).negate()).mul(float(0.85).sub(loose.mul(0.55))).mul(0.62));
      }
      const grain = sampleNoise3(vec3(x.mul(5.2).add(sway.mul(2)), y.mul(8.4).sub(t.mul(4.2)), seed.add(t.mul(0.5))));
      const fade = smoothstep(0, 0.03, y).mul(float(1).sub(smoothstep(0.5, 1, y)))
        .mul(float(1).sub(smoothstep(0.7, 1, abs(x)))).mul(smoothstep(0.08, 0.7, grain));
      const opacity = float(1).sub(exp(density.mul(fade).mul(uIntensity).negate()));
      return opacity.mul(0.43).mul(smoothstep(0.35, 1.5, distance(cameraPosition, positionWorld)));
    });

    const forward = pow(max(dot(normalize(positionWorld.sub(cameraPosition)), sun), 0), 4);
    mat.colorNode = uGlow.mul(forward.mul(0.8).add(0.74));
    mat.opacityNode = wispDensity();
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
    mat.colorNode = Fn(() => {
      const hammer = sampleNoise3(positionLocal.mul(28.0)).sub(0.5);
      return (convert(materialColor, 'vec4') as Node<'vec4'>).mul(vec4(vec3(hammer.mul(0.14).add(1)), 1));
    })();
    return mat;
  };

  const createHarHabayisClothMaterial = (src: THREE.MeshStandardMaterial, mesh: THREE.Mesh): MeshStandardNodeMaterial => {
    const mat = new MeshStandardNodeMaterial();
    copyStandardProps(src, mat);
    if (mesh instanceof THREE.InstancedMesh && mesh.instanceColor && mesh.geometry.hasAttribute('aDye')) {
      mat.positionNode = Fn(() => {
        instanceColor.assign(mix(vec3(1), instanceColor, attribute('aDye', 'float')));
        return positionLocal;
      })();
    }
    return mat;
  };

  const createGenericStandardNodeMaterial = (
    src: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
    droppedCustomHook = false,
  ): MeshStandardNodeMaterial | MeshPhysicalNodeMaterial => {
    const mat = src instanceof THREE.MeshPhysicalMaterial
      ? new MeshPhysicalNodeMaterial()
      : new MeshStandardNodeMaterial();
    copyStandardProps(src, mat);
    if (droppedCustomHook) mat.userData.tslFallback = true;
    return mat;
  };

  const createGenericShaderNodeMaterial = (src: THREE.ShaderMaterial): MeshBasicNodeMaterial => {
    const mat = new MeshBasicNodeMaterial();
    mat.name = src.name ? `${src.name} [TSL]` : 'effect [TSL]';
    mat.side = src.side;
    mat.transparent = src.transparent;
    mat.depthWrite = src.depthWrite;
    mat.depthTest = src.depthTest;
    mat.visible = src.visible;
    mat.fog = src.fog;

    if (!src.visible || src.name === 'har-habayis-target') {
      mat.visible = false;
      bridgeShaderHandle(src, mat);
      return mat;
    }

    // Flame / warm glow shaders in livingAvodah, festivalStaging, avodahSequences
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
    const custom = src.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile;
    if (!noColor && (isNode || (!isShader && !custom))) return src;

    // Keep variants independent when one material is shared across different LOD geometries.
    const layout = ['aLeaf', 'aDye', 'aShore', 'uv', 'normal', 'aSlice', 'aTilt', 'aSeed', 'aShape', 'aOffset'];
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

      if (name === 'sky-dome' || 'uSkyMap' in u) {
        mesh.renderOrder = 1000;
        mesh.frustumCulled = false;
        nodeMat = createSkyDomeMaterial(options.skyUniforms, true);
        bridgeShaderHandle(sm, nodeMat as MeshBasicNodeMaterial);
      } else if (geometry.hasAttribute('uv') && geometry.hasAttribute('normal') && (name === 'sunbeam' || ('uSoftness' in u && 'uDust' in u))) {
        nodeMat = createSunbeamMaterial(sm);
      } else if (geometry.hasAttribute('uv') && (name === 'soot' || 'uSoot' in u)) {
        nodeMat = createSootMaterial(sm);
      } else if (geometry.hasAttribute('aSlice') && (name === 'flames' || 'uSliceDepth' in u)) {
        nodeMat = createAltarFlameMaterial(sm);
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
      } else if (name === 'keilim-studio-dome') {
        nodeMat = createKeilimStudioDomeMaterial(sm);
      } else if (name === 'keilim-gallery-floor') {
        nodeMat = createKeilimGalleryFloorMaterial(sm);
      } else {
        nodeMat = createGenericShaderNodeMaterial(sm);
      }
    } else if (src instanceof THREE.MeshStandardMaterial) {
      const cacheKey = typeof src.customProgramCacheKey === 'function' ? src.customProgramCacheKey() : '';
      const tslMeta = src.userData?.tsl as { kind?: string; amount?: number; metres?: number } | undefined;

      if (cacheKey === 'tb-macro' || (tslMeta?.kind === 'macro' && cacheKey !== 'tb-beaten-gold-v2')) {
        nodeMat = createMacroStandardMaterial(src, tslMeta?.amount ?? 0.12, tslMeta?.metres ?? 11);
      } else if (cacheKey === 'tb-ground' || src.name === 'jerusalem-ground') {
        nodeMat = createGroundMaterial(src);
      } else if (cacheKey === 'tb-foliage' || src.name === 'hillside-detail') {
        nodeMat = createFoliageMaterial(src, true, mesh);
      } else if (cacheKey === 'tb-foliage-opaque' || src.name === 'hillside-opaque') {
        nodeMat = createFoliageMaterial(src, false, mesh);
      } else if (cacheKey.startsWith('tb-water-')) {
        nodeMat = createWaterMaterial(src, mesh);
      } else if (cacheKey === 'tb-hearth-ash') {
        nodeMat = createHearthMaterial(src, 'ash');
      } else if (cacheKey === 'tb-hearth-coal') {
        nodeMat = createHearthMaterial(src, 'coal');
      } else if (cacheKey === 'tb-hearth-log') {
        nodeMat = createHearthMaterial(src, 'log');
      } else if (cacheKey === 'tb-beaten-gold-v2') {
        nodeMat = createBeatenGoldMaterial(src);
      } else if (cacheKey === 'har-habayis-cloth-dye') {
        nodeMat = createHarHabayisClothMaterial(src, mesh);
      } else {
        nodeMat = createGenericStandardNodeMaterial(src, custom);
      }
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

    if (noColor) nodeMat.vertexColors = false;
    if ('update' in src && typeof src.update === 'function') Object.assign(nodeMat, { update: src.update.bind(src) });
    variants.set(key, nodeMat);
    if (!ownedNodeMaterials.has(nodeMat)) own(nodeMat);
    if (nodeMat instanceof MeshStandardNodeMaterial || nodeMat instanceof MeshBasicNodeMaterial) {
      const mirror = { source: src, target: nodeMat, hasUV: geometry.hasAttribute('uv') };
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

  const syncFrame = (): void => {
    for (const sync of textureUpdates) sync();
    for (const mirror of mirrors) syncMaterialMirror(mirror);
  };

  return {
    upgradeObject,
    syncFrame,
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
