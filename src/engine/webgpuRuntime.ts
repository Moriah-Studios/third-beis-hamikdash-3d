/** Dynamic entry point for the optional WebGPU renderer. Keep all runtime TSL imports here. */
import * as THREE from 'three';
import { BlendMode, CubeCamera, CubeRenderTarget, MeshBasicNodeMaterial, Node, PMREMGenerator, RenderPipeline, type TextureNode, WebGPURenderer } from 'three/webgpu';
import {
  Fn, If, abs, atan, cameraProjectionMatrix, clamp, convert, dot, exp, float, floor, fract, getNormalFromDepth, getViewPosition, hash, int, length, log2, luminance, mat3, max, metalness, min, mix, mrt, normalize, normalView, output, pass, positionView, pow, renderOutput, roughness, rtt, sample, screenCoordinate, select as pick, smoothstep, texture,
  shadow, textureSize, uint, uniform, uv, vec2, vec3, vec4, velocity,
} from 'three/tsl';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { denoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { godrays } from 'three/addons/tsl/display/GodraysNode.js';
import { LightProbeGrid } from 'three/addons/lighting/LightProbeGrid.js';
import { ACES_LOOK, ACES_SHOULDER, AGX_LOOK, CONTACT_REACH, GOLD_REFLECTANCE, SHARED_FIRE_LIGHTS, SHARED_WEATHER } from '../materials/shaders';
import { HouseLampNode, HouseSunNode, createTslSceneBridge, type SkyUniformRefs, type TslSceneBridge } from '../materials/tslShaders';
import { createStudioEnvironmentScene } from './studioEnvironment';
import { shouldRenderGodrays } from './scene';
import type { GpuAdapterReport } from './gpuBackend';
import {
  classifyWebGpuAdapter,
  isLowVramOrIntegratedGpuName,
  isSoftwareGpuName,
  readWebGpuAdapterInfo,
  type WebGpuAdapterClassification,
} from './gpuClassifier';

export type { GroundAerialUniformRefs, SkyUniformRefs, TerrainClearUniformRefs, TslSceneBridge } from '../materials/tslShaders';
export { classifyWebGpuAdapter, isLowVramOrIntegratedGpuName, isSoftwareGpuName, readWebGpuAdapterInfo, type WebGpuAdapterClassification };

type AdapterInfo = NonNullable<GpuAdapterReport['adapterInfo']>;

export interface PostEffects {
  bloom: { enabled: boolean; strength: number; radius: number; threshold: number };
  /** Grade the picture and smooth its edges even when no other effect is on, as WebGL2 does from 'medium' up. */
  grade?: boolean;
  /** `samples` per pixel, at `resolutionScale` of the width and height of the picture. */
  contactShade: { enabled: boolean; samples: number; resolutionScale: number };
  /** Optional world-space sun direction (toward sun) for screen-space contact shadow raymarching. */
  sunDirection?: THREE.Vector3;
  /** Optional moon factor (0 = daylight, 1 = moonlit night) to suppress harsh night contact shadows. */
  moon?: number;
  /** Optional interior blend (0 = outdoors, 1 = inside Sanctuary) to balance SSGI against baked SH radiosity. */
  interior?: number;
  /** Optional volumetric godrays toggle, strength, and resolution scale (quarter-res 0.25 matches WebGL2). */
  godrays?: { enabled: boolean; strength: number; resolutionScale?: number };
  /** Optional ultra-tier screen-space reflections (SSRNode): boolean or adaptive toggle/scale. */
  ssr?: boolean | { enabled: boolean; resolutionScale?: number };
  /** Optional ultra-tier screen-space global illumination (SSGINode): adaptive toggle/scale. */
  ssgi?: { enabled: boolean; resolutionScale?: number };
  /** Optional analytic 3-light volumetric fire air-light gain (synced from SHARED_FIRE_LIGHTS). */
  airLightGain?: number;
}

export interface WebGpuRuntimeHandle {
  readonly renderer: WebGPURenderer;
  readonly adapterInfo: AdapterInfo;
  readonly adapterClassification: WebGpuAdapterClassification;
  /** Subscribe to unexpected WebGPU device loss (never fires during intentional dispose()). */
  onDeviceLost(handler: (info: { reason: string | null; message: string }) => void): void;
  createTslBridge: typeof createTslSceneBridge;
  createShadowNode: typeof shadow;
  /** Surfaces outside of `contactBounds`, in world metres, get no contact shade. */
  createPostProcessing(scene: THREE.Scene, camera: THREE.PerspectiveCamera, contactBounds: THREE.Box3, sunLight?: THREE.DirectionalLight): {
    render(): void;
    withSceneTarget<T>(submit: () => T): T;
    setEffects(effects: PostEffects): void;
    dispose(): void;
  };
  /** The caller owns the returned target, including its texture. */
  bakeEnvironment(skyUniforms: SkyUniformRefs, bridge: TslSceneBridge, size: number): ReturnType<PMREMGenerator['fromScene']>;
  /** Bake the warm Sanctuary-rotunda / softbox PMREM used by Keilim 3D Studio. */
  bakeStudioEnvironment(size: number): ReturnType<PMREMGenerator['fromScene']>;
  /** Create a 1x1x1 r188 LightProbeGrid bound to the Cycles SH radiosity Data3DTexture atlas. */
  createRadiosityProbe(texture: THREE.Data3DTexture): LightProbeGrid;
  /** Bake live Heichal and optional Devir HDR PMREM reflection probes via WebGPU CubeCamera. */
  bakeInteriorProbes(
    scene: THREE.Scene,
    heichalPos: THREE.Vector3,
    devirPos: THREE.Vector3 | null,
  ): { heichal: THREE.RenderTarget; devir: THREE.RenderTarget | null };
  /** Create a WebGPU dual-scale near-focus shadow cascade target (`24–36 m`, single-pass per frame). */
  createNearShadowCascade(size: number): {
    readonly target: THREE.RenderTarget;
    render(scene: THREE.Scene, camera: THREE.OrthographicCamera): void;
    dispose(): void;
  };
  dispose(): Promise<void>;
}

export type WebGpuInitResult =
  | { ok: true; runtime: WebGpuRuntimeHandle }
  | { ok: false; reason: string };

type PipelineMode = 'none' | 'grade' | 'bloom' | 'bloom+ao' | 'bloom+ao+ssr';
/**
 * Pipelines kept per mode ('bloom+ao+ssr', 'bloom+ao', 'bloom'): adaptive Ultra step-down and recovery
 * then compile nothing. Idle pipelines shrink their targets (see `park`), holding shaders, not memory.
 * 'grade' is for a hot device that has to do without bloom.
 */
const MAX_CACHED_PIPELINES = 3;
/** Size the idle pipeline's targets shrink to. Each node sizes them again from the drawing buffer on its next frame. */
const PARKED_SIZE = 16;
type Resizable = { setSize(width: number, height: number): void };

/** Smallest reach of the contact shade in metres, as in the WebGL2 ContactShadePass. It grows with the distance. */
const CONTACT_RADIUS = CONTACT_REACH.near;
/**
 * Light that sunlit paving throws up under arches, lintels and ceilings, as linear radiance on pale stone right above it.
 * `tint` is the stone colour #e2c694 at a luminance of 1. Walls that face away from the sun already get `SUN_BOUNCE` in
 * their own shading, so this adds little to them (0.35 of `most`) and nothing to floors.
 * The idea of coloured light from the ground is from mote.gs (https://github.com/3merillon/mote, MIT License,
 * Copyright (c) 2026 3merillon; the coloured bounce there is the work of @HYowshi).
 */
const STONE_BOUNCE = { tint: [1.296, 0.962, 0.504], most: 0.1 } as const;
/** Sharpness of the finished picture, 0..1. */
const SHARPNESS = 0.32;
/** Offsets in texels of the contact shade, along each axis. */
const BLUR_STEPS = [-2.25, -0.75, 0.75, 2.25] as const;

/**
 * AgX with the look of `AGX_LOOK_GLSL`. This is three's own `agxToneMapping` (the same matrices, curve and order of
 * steps as its GLSL chunk), with the look before the outset matrix. `initWebGpuRuntime` puts it in the place of the
 * plain one, so the post pipelines and a direct render to the screen both use it.
 */
const agxLookToneMapping = Fn(([color, exposure]: [Node<'vec3'>, Node<'float'>]) => {
  const toRec2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
  const toSrgb = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
  const inset = mat3(
    vec3(0.856627153315983, 0.137318972929847, 0.11189821299995),
    vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903),
    vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859),
  );
  const outset = mat3(
    vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826),
    vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294),
    vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405),
  );
  const minEv = -12.47393;
  const maxEv = 4.026069;
  const linear = inset.mul(toRec2020.mul(color.mul(exposure))) as Node<'vec3'>;
  const x = clamp(log2(max(linear, vec3(1e-10))).sub(minEv).div(maxEv - minEv), vec3(0), vec3(1)).toVar();
  const x2 = x.mul(x).toVar();
  const x4 = x2.mul(x2).toVar();
  const curve = x4.mul(x2).mul(15.5).sub(x4.mul(x).mul(40.14)).add(x4.mul(31.96)).sub(x2.mul(x).mul(6.868))
    .add(x2.mul(0.4298)).add(x.mul(0.1191)).sub(0.00232);
  const deep = pow(max(curve, vec3(0)), vec3(AGX_LOOK.power)).toVar();
  const luma = dot(deep, vec3(0.2126, 0.7152, 0.0722));
  const rich = max(mix(vec3(luma), deep, float(AGX_LOOK.saturation)), vec3(0));
  const shoulder = float(1).sub(smoothstep(0.92, 1, luma).mul(AGX_LOOK.shoulder));
  const display = pow(max(outset.mul(rich.mul(shoulder)) as Node<'vec3'>, vec3(0)), vec3(2.2));
  return clamp(toSrgb.mul(display) as Node<'vec3'>, vec3(0), vec3(1));
});

/** The look on top of ACES: the same steps as `ACES_LOOK_GLSL`. `mapped` has been through the curve and lies in 0..1. */
export const acesLook = Fn(([mapped]: [Node<'vec3'>]) => {
  const weights = vec3(0.2126, 0.7152, 0.0722);
  const deep = mapped.mul(pow(dot(mapped, weights).add(ACES_LOOK.toe).div(ACES_LOOK.pivot + ACES_LOOK.toe), float(ACES_LOOK.contrast))).toVar();
  const pale = min(deep.x, min(deep.y, deep.z)).div(max(max(deep.x, max(deep.y, deep.z)), 1e-4));
  return clamp(mix(vec3(dot(deep, weights)), deep, pale.mul(pale).mul(ACES_LOOK.depth).add(1)), vec3(0), vec3(1));
});

/** A share from the address, for comparisons: `?rcas=0..1` sets the sharpness and `?bounce=0..1` scales the light from the paving. */
function shareParam(name: string, fallback: number): number {
  const raw = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get(name);
  const value = raw ? Number(raw) : NaN;
  return Number.isFinite(value) ? THREE.MathUtils.clamp(value, 0, 1) : fallback;
}

/**
 * Robust contrast-adaptive sharpening. It works on the finished picture (0..1, after the tone curve), as AMD intends.
 * The lobe is never stronger than the contrast of the four neighbours allows, and the result stays between the darkest
 * and the brightest of the five pixels, so no edge gets a white halo or a dark ring.
 *
 * Derived from AMD FidelityFX Super Resolution 1 (ffx_fsr1.h), Copyright (c) 2021-2023 Advanced Micro Devices, Inc. All
 * rights reserved, by way of @pmndrs/upscaler, Copyright (c) 2026 Dennis Smolek, and of sharpen.wgsl in mote.gs,
 * Copyright (c) 2026 3merillon (https://github.com/3merillon/mote). MIT License: the text is in tslShaders.ts.
 */
function sharpen(picture: TextureNode<'vec4'>, sharpness: number): Node<'vec3'> {
  const LOBE_MOST = 0.25 - 1 / 16;
  const peak = 2 ** (-2 * (1 - sharpness));
  return Fn(() => {
    const at = uv();
    const texel = vec2(1).div(convert(textureSize(picture, int(0)), 'vec2') as Node<'vec2'>);
    const tap = (x: number, y: number) => clamp(picture.sample(at.add(texel.mul(vec2(x, y)))).rgb, vec3(0), vec3(1)).toVar();
    // Twice the luma, as in FSR. The factor cancels in the ratio.
    const luma2 = (c: Node<'vec3'>) => dot(c, vec3(0.5, 1, 0.5));
    //   b
    // d e f
    //   h
    // Reading the node itself for the middle makes Three draw the picture first.
    const e = clamp(picture.rgb, vec3(0), vec3(1)).toVar();
    const b = tap(0, -1), d = tap(-1, 0), f = tap(1, 0), h = tap(0, 1);
    const least = min(min(b, d), min(f, h)).toVar();
    const most = max(max(b, d), max(f, h)).toVar();
    // The three divisions are guarded. A black neighbourhood is 0 / 0 and a white one is 1 / 0.
    const dimmest = min(min(luma2(b), luma2(d)), min(luma2(f), luma2(h)));
    const lower = clamp(luma2(e).div(max(dimmest, 1e-6)), 0, 1);
    const toLeast = least.div(max(most, vec3(1e-6)).mul(4)).mul(lower);
    const toMost = vec3(1).sub(most).div(min(least.mul(4).sub(4), vec3(-1e-4)));
    const lobes = max(toLeast.negate(), toMost).toVar();
    const lobe = max(float(-LOBE_MOST), min(max(lobes.r, max(lobes.g, lobes.b)), 0)).mul(peak).toVar();
    const sharp = b.add(d).add(f).add(h).mul(lobe).add(e).div(lobe.mul(4).add(1));
    return clamp(sharp, min(least, e), max(most, e));
  })();
}

/** Noise of one step of an 8-bit screen, fixed to the pixel, so the slow gradients of a night sky show no bands. */
const screenGrain = () => Fn(() => {
  // Whole numbers: a float would round the row and the column together from row 2048 on.
  const seed = uint(screenCoordinate.x).add(uint(screenCoordinate.y).mul(uint(16384)));
  return hash(seed).sub(0.5).div(255);
})();

/**
 * The last step of a picture. The body of a `Fn` is hidden until three builds it, so the edge smoothing and the picture
 * that it reads are named here as well: a walk of the graph then finds every effect.
 */
class FinishNode extends Node<'vec4'> {
  static get type() { return 'FinishNode'; }
  readonly textureNode: Node | null;
  constructor(readonly picture: Node<'vec4'>, readonly smoothing: Node) {
    super('vec4');
    this.textureNode = 'textureNode' in smoothing ? smoothing.textureNode as Node : null;
  }
  setup() { return this.picture; }
}

/**
 * WebGPU port of ContactShadePass in scene.ts. The normals are rebuilt from depth, so no second colour target is
 * needed: flames, smoke, glass and the sky write no depth and cast no shade, and the scene materials compile to the
 * same shaders with and without contact shade.
 *
 * As on WebGL2, the costly part runs at the size of the AO (`resolutionScale`, half or three quarters): the
 * edge-aware blur of the GTAO, the raymarch of the contact shadow and the share of light from the sunlit paving write
 * `(shade, contactHit, depth, bounce)` into a small target. The full-size composite reads it back with four filtered
 * taps, and keeps the fade by light and by the bounds.
 */
function createContactShade(
  scenePass: ReturnType<typeof pass>, color: Node<'vec4'>, camera: THREE.PerspectiveCamera, bounds: THREE.Box3,
  sunDirectionWorld: THREE.Vector3, mrtNormal?: Node<'vec3'> | null,
) {
  const depth = scenePass.getTextureNode('depth');
  // Use MRT view-space normal on Ultra; fall back to depth reconstruction on High/Medium.
  const occlusion = ao(depth, (mrtNormal ?? null) as unknown as Node, camera);
  // GTAONode takes an exponent, and the disc of taps on WebGL2 a factor. 0.7 of the factor gives the same depth of shade.
  occlusion.scale.value = CONTACT_REACH.strength * 0.7;
  // Reading this node runs the pass. r187 loses the coordinate of a pass texture when `level` follows `sample`, so
  // the reads beside the pixel go through a plain texture node.
  const shadeMap = occlusion.getTextureNode();

  const toView = uniform(camera.projectionMatrixInverse);
  const toClip = uniform(camera.projectionMatrix);
  const toWorld = uniform(camera.matrixWorld);
  // The reach grows with the distance (see CONTACT_REACH). The pass reads both as plain numbers of its own pixel.
  const reachHere = clamp(
    getViewPosition(uv(), depth.sample(uv()).r, toView).z.negate().mul(CONTACT_REACH.perMetre),
    float(CONTACT_REACH.near), float(CONTACT_REACH.far),
  );
  occlusion.radius = reachHere as unknown as typeof occlusion.radius;
  occlusion.thickness = reachHere.div(CONTACT_REACH.near) as unknown as typeof occlusion.thickness;
  // Fade out at the same distance as on WebGL2, from inside and from outside of the mount.
  const eye = new THREE.Vector3();
  const farHere = uniform(CONTACT_REACH.fadeInside as number).onRenderUpdate(() =>
    bounds.containsPoint(eye.setFromMatrixPosition(camera.matrixWorld)) ? CONTACT_REACH.fadeInside : CONTACT_REACH.fadeOutside);
  const sunView = uniform(new THREE.Vector3(0.6, 0.6, 0.5).normalize());
  const contactStrength = uniform(0.56);
  const daylight = uniform(1.0);
  const low = uniform(bounds.min);
  const high = uniform(bounds.max);
  const bounceGain = uniform(0);
  const updateSun = (dir: THREE.Vector3, moon = 0, interior = 0, share = 1) => {
    sunView.value.copy(dir).transformDirection(camera.matrixWorldInverse).normalize();
    contactStrength.value = 0.56 * THREE.MathUtils.smoothstep(dir.y, 0.06, 0.22);
    daylight.value = 1 - THREE.MathUtils.clamp(moon, 0, 1);
    // Only sunlit paving throws light up. Inside the House the baked radiosity and the room probes do this work.
    bounceGain.value = STONE_BOUNCE.most * share * daylight.value * THREE.MathUtils.smoothstep(dir.y, 0.04, 0.30)
      * (1 - THREE.MathUtils.smoothstep(interior, 0.15, 0.85)) * (1 - 0.55 * SHARED_WEATHER.uRain.value);
  };
  updateSun(sunDirectionWorld, 0);

  /** How far a point lies outside of the bounds, in metres. Zero inside. */
  const outsideBounds = (here: Node<'vec3'>) => {
    const world = toWorld.mul(vec4(here, 1)).xyz;
    return length(max(vec3(0), max(low.sub(world), world.sub(high))));
  };

  // Small target: (shade, contactHit, depth, bounce) at the size of the AO. Only the bounds gate it; the full-size composite fades
  // by light, so a texel next to a bright one still has its value for the filtered reads.
  const contactTerms = Fn(() => {
    const at = uv();
    const here = getViewPosition(at, depth.sample(at).r, toView).toVar();
    const outside = outsideBounds(here);

    // Compute screen-space normal unconditionally before branching (WGSL uniform control flow safety).
    const normal = (mrtNormal ?? getNormalFromDepth(at, depth.value as unknown as Node, toView)).toVar();
    const texelSize = convert(textureSize(shadeMap, int(0)), 'vec2') as Node<'vec2'>;
    const texel = vec2(1).div(texelSize).toVar();
    const shade = float(1).toVar();
    const contactHit = float(0).toVar();
    const bounce = float(0).toVar();
    If(outside.lessThan(CONTACT_RADIUS), () => {
      // GTAONode leaves grain. Sixteen filtered reads, 1.5 texels apart, average a square of 6 × 6 texels of it.
      const reach = length(here).mul(0.002).add(0.1).toVar();
      const total = shadeMap.level(float(0)).r.mul(0.5).toVar();
      const weight = float(0.5).toVar();
      for (const y of BLUR_STEPS) {
        for (const x of BLUR_STEPS) {
          const near = at.add(texel.mul(vec2(x, y))).toVar();
          const there = getViewPosition(near, depth.sample(near).r, toView);
          const share = max(float(1).sub(abs(dot(there.sub(here), normal)).div(reach)), 0.02).toVar();
          total.addAssign(texture(shadeMap.value, near, 0).r.mul(share));
          weight.addAssign(share);
        }
      }
      const farFade = smoothstep(farHere.mul(0.6), farHere, here.z.negate()).toVar();
      shade.assign(mix(total.div(weight), float(1), farFade));
      // Undersides see the paving, floors do not. Faces in the sun need no fill, and crevices see less of the paving.
      const rise = (toWorld.mul(vec4(normal, 0)) as Node<'vec4'>).y;
      bounce.assign(clamp(rise.mul(-0.65).add(0.35), 0, 1)
        .mul(float(1).sub(smoothstep(0.05, 0.65, dot(normal, sunView))))
        .mul(shade).mul(float(1).sub(farFade)));
      // Direct-sun relief attenuation keeps sunlit Jerusalem limestone bright while retaining crevice depth.
      const sunFacing = smoothstep(float(0.10), float(0.55), dot(normal, sunView));
      const sunRelief = float(1.0).sub(daylight.mul(CONTACT_REACH.sunRelief).mul(sunFacing));
      shade.assign(mix(float(1.0), shade, sunRelief));

      // 8-step IGN-jittered view-space contact shadow raymarch with normal-offset, N·L gate, border fade & daylight gate.
      const dist = here.z.negate();
      const ndlGate = smoothstep(float(0.02), float(0.18), dot(normal, sunView));
      If(daylight.greaterThan(0.01).and(ndlGate.greaterThan(0.01)).and(dist.greaterThan(0.3)).and(dist.lessThan(110.0)), () => {
        const reachLen = clamp(dist.mul(0.022), float(0.40), float(0.95));
        const stepLen = reachLen.div(8.0);
        const startP = here.add(normal.mul(float(0.015).add(dist.mul(0.0008))));
        const fragPx = at.mul(texelSize);
        const jitter = fract(float(52.9829189).mul(fract(dot(fragPx, vec2(0.06711056, 0.00583715)))));
        for (let s = 1; s <= 8; s++) {
          const rayP = startP.add(sunView.mul(stepLen.mul(float(s - 0.5).add(jitter.mul(0.5)))));
          const rayClip = toClip.mul(vec4(rayP, 1.0));
          const rayUv = rayClip.xy.div(max(rayClip.w, float(1e-5))).mul(0.5).add(0.5);
          const inBounds = rayUv.x.greaterThan(0.0).and(rayUv.x.lessThan(1.0)).and(rayUv.y.greaterThan(0.0)).and(rayUv.y.lessThan(1.0));
          If(inBounds, () => {
            const sampleD = texture(depth.value, rayUv, 0).r;
            const occP = getViewPosition(rayUv, sampleD, toView);
            const dz = occP.z.sub(rayP.z);
            const bias = float(0.022).add(dist.mul(0.0014));
            If(sampleD.lessThan(0.9999).and(dz.greaterThan(bias)).and(dz.lessThan(reachLen.mul(0.70))), () => {
              const edge = min(min(rayUv.x, float(1.0).sub(rayUv.x)), min(rayUv.y, float(1.0).sub(rayUv.y)));
              const fade = smoothstep(float(0.0), float(0.04), edge);
              contactHit.assign(max(contactHit, float(1.0 - (s - 1) / 8.5).mul(fade).mul(ndlGate)));
            });
          });
        }
      });
    });
    const depthHere = depth.sample(at).r;
    const isSky = depthHere.greaterThanEqual(0.9999);
    const outZ = pick(isSky, float(6e4), here.z.negate());
    return vec4(shade, contactHit, outZ, pick(isSky, float(0), bounce));
  })();
  // Sized from the drawing buffer each frame, like the GTAO. Half float keeps the shade, hit, and linear depth smooth.
  const terms = rtt(contactTerms, null, null, { type: THREE.HalfFloatType, depthBuffer: false, resolutionScale: 0.5 });
  terms.name = 'contactShadeTerms';

  const shaded = Fn(() => {
    const at = uv();
    const light = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
    // Retain sunlit limestone crevice grounding while keeping bright flames un-darkened.
    const amount = mix(float(0.30), float(1.0), float(1.0).sub(smoothstep(0.45, 2.2, light)))
      .mul(float(1.0).sub(smoothstep(2.0, 5.0, light))).toVar();
    const cDepth = depth.sample(at).r;
    const here = getViewPosition(at, cDepth, toView);
    const zHere = here.z.negate();
    const within = float(1).sub(smoothstep(0, CONTACT_RADIUS, outsideBounds(here))).toVar();
    amount.mulAssign(within);
    // Depth-aware 2x2 bilateral upsample matching WebGL2 ContactShadePass. Read unconditionally before branches
    // so explicit-LOD sampling stays safe under WGSL uniform control flow rules.
    // Build the RTT node itself so Three schedules the half-size pass. Reading its texture alone
    // loses that dependency, leaving zeroes in the shade buffer and turning occluded surfaces black.
    const aoSize = convert(textureSize(terms, int(0)), 'vec2') as Node<'vec2'>;
    const termsTexel = vec2(1).div(aoSize).toVar();
    const hp = at.mul(aoSize).sub(0.5);
    const b = floor(hp);
    const f = hp.sub(b);
    const aoSum = vec3(0).toVar();
    const wSum = float(0).toVar();
    for (let k = 0; k < 4; k++) {
      const ox = k & 1;
      const oy = k >> 1;
      const tc = clamp(b.add(vec2(ox, oy)), vec2(0), aoSize.sub(1)).add(0.5).mul(termsTexel);
      const s = texture(terms.value, tc, 0);
      const wx = ox === 0 ? float(1).sub(f.x) : f.x;
      const wy = oy === 0 ? float(1).sub(f.y) : f.y;
      const w = wx.mul(wy).div(float(1).add(float(35).mul(abs(s.b.sub(zHere))).div(max(zHere, float(0.25)))));
      aoSum.addAssign(vec3(s.r, s.g, s.a).mul(w));
      wSum.addAssign(w);
    }
    const bilateral = aoSum.div(max(wSum, float(1e-5))).toVar();
    const shade = float(1).toVar();
    const contactHit = float(0).toVar();
    If(cDepth.lessThan(0.9999).and(amount.greaterThan(0.004)), () => {
      shade.assign(bilateral.x);
      contactHit.assign(bilateral.y);
    });
    // The picture has no albedo, so the light on the surface stands in for it: dark iron and wood take little, and stone
    // that is already bright takes none. Half of the tint is the colour of the surface itself.
    const pale = smoothstep(0.012, 0.16, light).mul(float(1).sub(smoothstep(0.42, 1.1, light)));
    const own = mix(vec3(1), clamp(color.rgb.div(max(light, float(1e-4))), vec3(0), vec3(2)), 0.5);
    const fromPaving = vec3(...STONE_BOUNCE.tint).mul(own)
      .mul(pick(cDepth.lessThan(0.9999), bilateral.z, float(0)).mul(pale).mul(within).mul(bounceGain));
    // Jimenez multi-bounce AO approximation preserves warm limestone indirect bounce in crevices.
    const bnc = 0.35;
    const ma = 2.0404 * bnc - 0.3324;
    const mb = 0.6417 - 4.7951 * bnc;
    const mc = 2.7552 * bnc + 0.6903;
    const m = shade;
    const aoBounce = clamp(max(m, m.mul(ma).add(mb).mul(m).add(mc).mul(m)), float(0), float(1));
    // Light that leaves a crevice has touched the stone more than once, so the shade is warm.
    const aoCol = mix(vec3(1), pow(vec3(aoBounce), vec3(0.92, 1.0, 1.06)), amount);
    const sunFade = float(1.0).sub(smoothstep(2.0, 4.2, light));
    const csMul = mix(float(1.0), float(0.44), contactHit.mul(contactStrength).mul(daylight).mul(sunFade));
    return color.rgb.mul(aoCol).mul(csMul).add(fromPaving);
  })();
  const setResolutionScale = (scale: number) => {
    // Both targets take the new size on their next frame.
    occlusion.resolutionScale = scale;
    terms.setResolutionScale(scale);
  };
  return { occlusion, terms, shaded, updateSun, setResolutionScale };
}

export function createPostProcessing(
  renderer: WebGPURenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, contactBounds: THREE.Box3,
  sunLight?: THREE.DirectionalLight,
) {
  const defaultSunDir = new THREE.Vector3(1, 0.3, 0).normalize();
  const useTraa = typeof location !== 'undefined' && new URLSearchParams(location.search).get('traa') === '1';
  function createPipeline(withContact: boolean, withUltra: boolean, withBloom: boolean) {
    // Keep 4x MSAA + FXAA on Ultra by default so skinned heroes & instanced walkers never leave temporal ghost trails
    // (Three.js velocity MRT lacks skeletal/instanced motion vectors). Opt into TRAANode explicitly via `?traa=1`.
    // `sceneSamples` takes 2 samples above 4.2 megapixels on WebGL2. WebGPU offers 1 or 4 and nothing between, and 1
    // would show steps on every parapet, so it stays at 4 here.
    const enableTraa = withUltra && useTraa;
    const sharpness = shareParam('rcas', SHARPNESS);
    const bounceShare = shareParam('bounce', 1);
    const scenePass = pass(scene, camera, { samples: enableTraa ? 0 : 4 });
    if (withUltra) {
      // Light shafts, smoke and glass are drawn over the walls, but the screen-space effects need the wall behind them.
      // So only surfaces that write depth write their normal; else each shaft leaves its outline in the shade.
      const solid = uniform(1).onReference(({ material }) => material).onObjectUpdate(({ material }) => (material?.depthWrite === false ? 0 : 1));
      // Sparks have no normal at all. Zero times "not a number" is still no number, so they get a plain one instead.
      const facing = pick(solid.greaterThan(0), normalView, vec3(0, 0, 1));
      const surface = { normal: vec4(facing, solid), metalRough: vec4(metalness, roughness, 0, solid) };
      const targets = mrt(enableTraa ? { output, velocity, ...surface } : { output, ...surface });
      targets.setBlendMode('normal', new BlendMode(THREE.NormalBlending)).setBlendMode('metalRough', new BlendMode(THREE.NormalBlending));
      scenePass.setMRT(targets);
    }
    const rawColor = scenePass.getTextureNode('output');
    // The screen-space effects read normals beside their own pixel, so they need a node with `sample(uv)`.
    const normalMap = withUltra ? scenePass.getTextureNode('normal') : null;
    const mrtNormal = normalMap ? sample((at) => normalize(normalMap.sample(at).xyz)) : null;
    const mrtMetalRough = withUltra ? scenePass.getTextureNode('metalRough') : null;
    // Match WebGL2's outgoingLight clamp (0..64) so specular/vertex-color spikes never blow up bloom.
    const safeColor = vec4(clamp(rawColor.rgb, vec3(0.0), vec3(64.0)), rawColor.a);
    const contact = withContact ? createContactShade(scenePass, safeColor, camera, contactBounds, defaultSunDir, mrtNormal) : null;
    const baseRgb = contact?.shaded ?? safeColor.rgb;
    const depthTex = scenePass.getTextureNode('depth');
    let ssgiNode: ReturnType<typeof ssgi> | null = null;
    let ssgiDenoiseNode: { dispose(): void; setSize?(w: number, h: number): void; getUpdateBeforeType?: () => string } | null = null;
    let ssrNode: ReturnType<typeof ssr> | null = null;
    let godraysNode: ReturnType<typeof godrays> | null = null;
    const ssgiGain = uniform(1);
    const ssrGain = uniform(1);
    const godraysGain = uniform(0);
    const airGainU = uniform(0);
    const firePosU = [uniform(new THREE.Vector3()), uniform(new THREE.Vector3()), uniform(new THREE.Vector3())] as const;
    const fireColU = [uniform(new THREE.Vector3()), uniform(new THREE.Vector3()), uniform(new THREE.Vector3())] as const;
    let litRgb: Node<'vec3'> = baseRgb;
    if (withUltra) {
      const normalNode = mrtNormal!;
      // Multi-bounce Screen-Space Global Illumination (color bleed only — ContactShade owns AO to avoid double-darkening).
      ssgiNode = ssgi(safeColor, depthTex, normalNode, camera);
      ssgiNode.resolutionScale = 0.5;
      ssgiNode.sliceCount.value = 2;
      ssgiNode.stepCount.value = 8;
      ssgiNode.giIntensity.value = 0.75;
      ssgiNode.aoIntensity.value = 0;
      ssgiNode.radius.value = 4.2;
      // Temporal filtering requires TRAANode; without TRAA, filter single-frame GI spatially via r188 DenoiseNode.
      ssgiNode.useTemporalFiltering = enableTraa;
      ssgiNode.getUpdateBeforeType = () => (ssgiGain.value > 0 ? 'frame' : 'none');
      let giSource: Node<'vec3'> = ssgiNode.getGINode();
      if (!enableTraa) {
        // three@0.188 DenoiseNode accepts `(inputNode, { depth, normal, camera })`; @types/three@0.187 lags behind.
        const spatialDenoise = (denoise as unknown as (
          input: Node,
          options: { depth: Node; normal: Node; camera: THREE.Camera; quality?: 'fast' | 'quality' },
        ) => { getTextureNode(): Node<'vec3'>; dispose(): void; setSize?(w: number, h: number): void; getUpdateBeforeType?: () => string })(
          ssgiNode.getGINode(),
          { depth: depthTex, normal: normalNode, camera, quality: 'fast' },
        );
        spatialDenoise.getUpdateBeforeType = () => (ssgiGain.value > 0 ? 'frame' : 'none');
        ssgiDenoiseNode = spatialDenoise;
        giSource = (spatialDenoise.getTextureNode() as unknown as Node<'vec4'>).rgb;
      }
      const giRgb = clamp(baseRgb.add(giSource.mul(0.65).mul(ssgiGain)), vec3(0.0), vec3(64.0));
      const metalNode = mrtMetalRough ? mrtMetalRough.x : float(0);
      const roughNode = mrtMetalRough ? mrtMetalRough.y : float(0.8);
      // The rays look up the picture of the scene pass itself: that needs a texture, not a colour of this pixel.
      ssrNode = ssr(rawColor, depthTex, normalNode, {
        camera,
        metalnessNode: metalNode,
        roughnessNode: roughNode,
        reflectNonMetals: true,
        stochastic: enableTraa,
      });
      ssrNode.resolutionScale = 0.5;
      ssrNode.quality.value = 0.5;
      ssrNode.maxDistance.value = 32;
      ssrNode.intensity.value = 0.38;
      ssrNode.getUpdateBeforeType = () => (ssrGain.value > 0 ? 'frame' : 'none');
      const ssrRgb = (convert(ssrNode, 'vec4') as Node<'vec4'>);
      // Mask SSR strictly to polished marble, wet puddles, bronze & brushed gold (rough limestone/cloth stay matte).
      const ssrMask = float(1.0).sub(smoothstep(float(0.08), float(0.50), roughNode)).mul(mix(float(0.28), float(1.0), metalNode)).mul(ssrGain);
      // Since r188 the node gives plain light, already multiplied by its coverage (`a`), so `mix` would darken every hit
      // twice. The mirrored light takes the place of that share of the surface, and gold tints what it mirrors.
      const mirrored = clamp(ssrRgb.rgb, vec3(0.0), vec3(64.0)).mul(mix(vec3(1.0), vec3(...GOLD_REFLECTANCE), metalNode));
      litRgb = giRgb.mul(float(1.0).sub(clamp(ssrRgb.a, 0.0, 0.45).mul(ssrMask))).add(mirrored.mul(ssrMask));
    }
    if (withContact && sunLight) {
      godraysNode = godrays(depthTex, camera, sunLight);
      // Quarter-res matches WebGL2 GodraysPass (width/4 x height/4) for strict WebGL2 <-> WebGPU pass-resolution symmetry.
      godraysNode.resolutionScale = 0.25;
      godraysNode.raymarchSteps.value = 32;
      godraysNode.density.value = 0.35;
      godraysNode.maxDensity.value = 0.28;
      // With no gain the shafts add nothing, so the node does not draw them. Three reads `updateBeforeType` when it
      // builds the pipeline, so that stays 'frame' and the node stays registered; each frame asks the method, which
      // says 'none' while the gain is zero. The composite then reads the last texture, times zero.
      godraysNode.getUpdateBeforeType = () => (godraysGain.value ? 'frame' : 'none');
      const gr = (convert(godraysNode.getTextureNode(), 'vec4') as Node<'vec4'>);
      litRgb = litRgb.add(clamp(gr.rgb, vec3(0.0), vec3(0.28)).mul(godraysGain));
    }
    if (withContact) {
      // Analytic 3-light volumetric fire air-light (closed-form equiangular atan integral, matches WebGL2 ContactShadePass).
      const airToView = uniform(camera.projectionMatrixInverse);
      const airToWorld = uniform(camera.matrixWorld);
      const airCamPos = airToWorld.mul(vec4(0, 0, 0, 1)).xyz;
      const airLightRgb = Fn(() => {
        const at = uv();
        const cDepth = depthTex.sample(at).r;
        const out = vec3(0).toVar();
        If(airGainU.greaterThan(0.0005), () => {
          const sampleD = pick(cDepth.lessThan(0.9999), cDepth, float(0.9999));
          const viewRay = getViewPosition(at, sampleD, airToView);
          const t1 = pick(cDepth.lessThan(0.9999), min(length(viewRay), float(160.0)), float(160.0));
          const rd = normalize(airToWorld.mul(vec4(viewRay, 0.0)).xyz);
          const sum = vec3(0).toVar();
          for (let fi = 0; fi < 3; fi++) {
            const fc = fireColU[fi]!;
            const q = firePosU[fi]!.sub(airCamPos);
            const qLen = length(q);
            const distFade = float(1.0).sub(smoothstep(float(55.0), float(145.0), qLen));
            const bDot = dot(q, rd);
            const h = max(dot(q, q).sub(bDot.mul(bDot)), float(0.0)).add(2.56).sqrt();
            const integ = max(atan(t1.sub(bDot).div(h)).sub(atan(bDot.negate().div(h))), float(0.0)).div(h);
            const yNear = airCamPos.y.add(rd.y.mul(clamp(bDot, float(0.0), t1)));
            const hFade = exp(max(yNear.sub(4.5), float(0.0)).mul(-0.045));
            const mu = dot(rd, q.div(max(qLen, float(1e-4))));
            const phase = float(0.7975).div(pow(max(float(1.2025).sub(mu.mul(0.90)), float(0.05)), float(1.5)));
            sum.addAssign(fc.mul(integ.mul(hFade).mul(phase).mul(distFade)));
          }
          out.assign(min(sum.mul(airGainU), vec3(0.45)));
        });
        return out;
      })();
      litRgb = litRgb.add(airLightRgb);
    }
    // Karis-weighted 13-tap dual-filter high-pass matching WebGL2 ChainBloomPass (suppresses gold specular fireflies).
    const glow = bloom(safeColor);
    glow.smoothWidth.value = 0.9;
    (glow as unknown as { highPassFn: unknown }).highPassFn = Fn((
      { threshold, smoothWidth }: { threshold: Node<'float'>; smoothWidth: Node<'float'> },
    ) => {
      const at = uv();
      const invSize = vec2(1).div(convert(textureSize(rawColor, int(0)), 'vec2') as Node<'vec2'>);
      const tap = (ox: number, oy: number) => clamp(
        rawColor.sample(at.add(invSize.mul(vec2(ox, oy)))).rgb,
        vec3(0.0),
        vec3(64.0),
      );
      const a = tap(-2, 2); const b = tap(0, 2); const c = tap(2, 2);
      const d = tap(-2, 0); const e = tap(0, 0); const f = tap(2, 0);
      const g = tap(-2, -2); const h = tap(0, -2); const i = tap(2, -2);
      const j = tap(-1, 1); const k = tap(1, 1); const l = tap(-1, -1); const m = tap(1, -1);
      const g0 = j.add(k).add(l).add(m).mul(0.25);
      const g1 = a.add(b).add(d).add(e).mul(0.25);
      const g2 = b.add(c).add(e).add(f).mul(0.25);
      const g3 = d.add(e).add(g).add(h).mul(0.25);
      const g4 = e.add(f).add(h).add(i).mul(0.25);
      const w0 = float(0.5).div(float(1.0).add(luminance(g0)));
      const w1 = float(0.125).div(float(1.0).add(luminance(g1)));
      const w2 = float(0.125).div(float(1.0).add(luminance(g2)));
      const w3 = float(0.125).div(float(1.0).add(luminance(g3)));
      const w4 = float(0.125).div(float(1.0).add(luminance(g4)));
      const avg = g0.mul(w0).add(g1.mul(w1)).add(g2.mul(w2)).add(g3.mul(w3)).add(g4.mul(w4))
        .div(w0.add(w1).add(w2).add(w3).add(w4));
      const keep = smoothstep(threshold, threshold.add(max(smoothWidth, float(1e-4))), luminance(avg));
      return vec4(avg.mul(keep), 1.0);
    });
    // Subtle linear HDR filmic color grade & optical vignette matching WebGL2 FilmicGradePass.
    // Bloom draws its passes only when the picture reads it.
    const preGrade = withBloom ? litRgb.add((convert(glow, 'vec4') as Node<'vec4'>).rgb) : litRgb;
    const lifted = pow(max(preGrade.div(0.18), vec3(1e-5)), vec3(1.04)).mul(0.18);
    const graded0 = mix(preGrade, lifted, float(0.45));
    const lumaG = dot(graded0, vec3(0.2126, 0.7152, 0.0722));
    const shadowW = float(1.0).sub(smoothstep(0.02, 0.42, lumaG));
    const edge = uv().sub(0.5).mul(2.0);
    const vig = float(1.0).sub(smoothstep(0.45, 1.48, dot(edge, edge)).mul(0.11));
    const picture = graded0.mul(mix(vec3(1.0), vec3(0.76, 0.98, 1.30), shadowW.mul(0.75))).mul(vig);
    // Display-space anti-aliasing: 4x MSAA + FXAA by default (zero temporal ghosting on walkers); optional TRAANode via `?traa=1`.
    const display = renderOutput(vec4(picture, 1), renderer.toneMapping, renderer.outputColorSpace);
    const aa = enableTraa
      ? traa(display, depthTex, scenePass.getTextureNode('velocity'), camera)
      : fxaa(display);
    // Sharpening reads the smoothed picture beside its own pixel, so that needs a target. TRAA already keeps one. The
    // target is half float: 8 bits would cut the steps in before the grain can hide them. 'grade', the picture of a hot
    // device, gets the grain but not the extra pass.
    const sharpening = withBloom && sharpness > 0;
    const smoothed = sharpening && !enableTraa ? rtt(aa, null, null, { depthBuffer: false }) : null;
    if (smoothed) smoothed.name = 'smoothedPicture';
    const crisp = sharpening
      ? sharpen((smoothed ?? (aa as unknown as { getTextureNode(): Node }).getTextureNode()) as unknown as TextureNode<'vec4'>, sharpness)
      : (convert(aa, 'vec4') as Node<'vec4'>).rgb;
    const finish = new FinishNode(vec4(crisp.add(screenGrain()), 1), aa);
    const pipeline = new RenderPipeline(renderer, finish);
    pipeline.outputColorTransform = false;
    let drawn = false;
    return {
      scenePass,
      glow,
      occlusion: contact?.occlusion ?? null,
      updateSun: contact?.updateSun ?? null,
      bounceShare,
      setContactScale: contact?.setResolutionScale ?? null,
      ssrNode,
      ssgiNode,
      ssgiGain,
      ssrGain,
      godraysNode,
      godraysGain,
      airGainU,
      firePosU,
      fireColU,
      draw() {
        pipeline.render();
        drawn = true;
      },
      /**
       * Shrink every target of this pipeline while another one is in use. The compiled shaders stay. Each node
       * sizes its targets from the drawing buffer again in the first frame that it runs. Bloom that was never drawn has
       * nothing to shrink, and its `setSize` would throw.
       */
      park() {
        const sized: (Resizable | null | undefined)[] = [
          scenePass, contact?.occlusion, contact?.terms, drawn && withBloom ? glow : null, ssgiNode as unknown as Resizable | null,
          ssgiNode?.beautyNode as unknown as Resizable | undefined, ssgiDenoiseNode as Resizable | null, ssrNode, godraysNode,
          aa as unknown as Resizable,
          'textureNode' in aa ? aa.textureNode as unknown as Resizable : null,
          'beautyNode' in aa ? aa.beautyNode as unknown as Resizable : null,
          smoothed as unknown as Resizable | null,
        ];
        for (const item of sized) {
          if (item && typeof item.setSize === 'function') item.setSize(PARKED_SIZE, PARKED_SIZE);
        }
        // TRAA keeps the depth of the frame before as well. Three.js sizes that texture without telling its target, so
        // `setSize` finds nothing to do from the second time on.
        const before = (aa as unknown as { _reprojection?: { previousDepthNode: { value: THREE.DepthTexture } } })._reprojection?.previousDepthNode.value;
        if (before) {
          before.image.width = before.image.height = PARKED_SIZE;
          before.renderTarget!.dispose();
        }
      },
      dispose() {
        pipeline.dispose();
        finish.dispose();
        smoothed?.dispose();
        if ('textureNode' in aa && aa.textureNode) (aa.textureNode as { dispose(): void }).dispose();
        // TRAA wraps the picture that it smooths in a private target as well, and frees only its own two.
        if ('beautyNode' in aa && aa.beautyNode) (aa.beautyNode as unknown as { dispose(): void }).dispose();
        aa.dispose();
        godraysNode?.dispose();
        ssrNode?.dispose();
        ssgiDenoiseNode?.dispose();
        // ssgi(safeColor, …) wraps the expression in a private RTTNode. r188 only frees the GI output.
        ssgiNode?.beautyNode.dispose();
        ssgiNode?.dispose();
        contact?.terms.dispose();
        contact?.occlusion.dispose();
        glow.dispose();
        scenePass.dispose();
      },
    };
  }

  type Pipeline = ReturnType<typeof createPipeline>;
  // The low preset switches both effects off, and then no offscreen target exists at all.
  let mode: PipelineMode = 'none';
  let effects: Pipeline | undefined;
  /** Least recently used first. */
  const cache = new Map<PipelineMode, Pipeline>();
  const release = () => {
    for (const cached of cache.values()) cached.dispose();
    cache.clear();
    effects = undefined;
    mode = 'none';
  };
  const select = (next: PipelineMode) => {
    if (next === 'none') {
      // 'low', 'ultra_low' and the headset: give back every offscreen target and shader.
      release();
      return;
    }
    let pipeline = cache.get(next);
    if (pipeline) cache.delete(next);
    else pipeline = createPipeline(next !== 'bloom' && next !== 'grade', next === 'bloom+ao+ssr', next !== 'grade');
    cache.set(next, pipeline);
    effects?.park();
    for (const [cachedMode, cached] of cache) {
      if (cache.size <= MAX_CACHED_PIPELINES) break;
      cached.dispose();
      cache.delete(cachedMode);
    }
    effects = pipeline;
    mode = next;
  };
  return {
    /**
     * Cheap enough for every frame. A pipeline is built only for a mode that has none yet; a switch back to the
     * mode before reuses its pipeline.
     */
    setEffects({ bloom: light, grade, contactShade, sunDirection, moon, interior, godrays: grOpt, ssr: ssrOpt, ssgi: ssgiOpt, airLightGain }: PostEffects) {
      const ssrCfg = typeof ssrOpt === 'object' ? ssrOpt : { enabled: Boolean(ssrOpt) };
      const ssgiCfg = ssgiOpt ?? { enabled: ssrCfg.enabled };
      const ultraPassesActive = ssrCfg.enabled || ssgiCfg.enabled;
      const next: PipelineMode = contactShade.enabled && ultraPassesActive
        ? 'bloom+ao+ssr'
        : contactShade.enabled
          ? 'bloom+ao'
          : light.enabled
            ? 'bloom'
            : grade
              ? 'grade'
              : 'none';
      if (next !== mode) select(next);
      if (!effects) return;
      if (sunDirection) effects.updateSun?.(sunDirection, moon ?? 0, interior ?? 0, effects.bounceShare);
      if (effects.ssgiNode) {
        effects.ssgiGain.value = ssgiCfg.enabled ? 1 : 0;
        if (ssgiCfg.resolutionScale !== undefined) effects.ssgiNode.resolutionScale = ssgiCfg.resolutionScale;
        // Pair SSGI gently with baked Sanctuary SH radiosity so interiors never double-brighten.
        effects.ssgiNode.giIntensity.value = THREE.MathUtils.lerp(0.75, 0.42, THREE.MathUtils.clamp(interior ?? 0, 0, 1));
      }
      if (effects.ssrNode) {
        effects.ssrGain.value = ssrCfg.enabled ? 1 : 0;
        if (ssrCfg.resolutionScale !== undefined) effects.ssrNode.resolutionScale = ssrCfg.resolutionScale;
      }
      if (effects.godraysNode && grOpt?.resolutionScale !== undefined) {
        effects.godraysNode.resolutionScale = grOpt.resolutionScale;
      }
      // A skipped node keeps its last texture. Zero the composite gain as well as skipping the draw.
      effects.godraysGain.value = grOpt?.enabled && shouldRenderGodrays(grOpt.strength) ? grOpt.strength : 0;
      effects.airGainU.value = airLightGain ?? 0;
      for (let fi = 0; fi < 3; fi++) {
        effects.firePosU[fi]!.value.copy(SHARED_FIRE_LIGHTS.uPos.value[fi]!);
        effects.fireColU[fi]!.value.copy(SHARED_FIRE_LIGHTS.uCol.value[fi]!);
      }
      const { glow, occlusion } = effects;
      // A strength of 0 keeps the pipeline. Daylight blends pass through it, and a rebuild there would stall a frame.
      glow.strength.value = light.enabled ? light.strength : 0;
      glow.radius.value = light.radius;
      glow.threshold.value = light.threshold;
      if (occlusion) {
        // GTAONode bakes the sample count into its shader and compiles again by itself when the count changes.
        occlusion.samples.value = contactShade.samples;
        effects.setContactScale?.(contactShade.resolutionScale);
      }
    },
    // As in PassNode.compileAsync, match the scene pass's samples and Ultra MRT attachments,
    // but allow the engine to submit only a small subtree. Never retain state across an await.
    withSceneTarget<T>(submit: () => T): T {
      if (!effects) return submit();
      const { scenePass } = effects;
      const previous = renderer.getRenderTarget();
      const face = renderer.getActiveCubeFace();
      const mip = renderer.getActiveMipmapLevel();
      const mrt = renderer.getMRT();
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      scenePass.setSize(size.x, size.y);
      try {
        renderer.setRenderTarget(scenePass.renderTarget);
        renderer.setMRT(scenePass.getMRT());
        return submit();
      } finally {
        renderer.setRenderTarget(previous, face, mip);
        renderer.setMRT(mrt);
      }
    },
    render() {
      if (effects) effects.draw();
      else renderer.render(scene, camera);
    },
    dispose: release,
  };
}

function copySkyUniforms(dst: SkyUniformRefs, src: SkyUniformRefs): void {
  dst.uSunDirection.value.copy(src.uSunDirection.value);
  dst.uSunRadiance.value.copy(src.uSunRadiance.value);
  dst.uZenith.value.copy(src.uZenith.value);
  dst.uMiddle.value.copy(src.uMiddle.value);
  dst.uHorizonSun.value.copy(src.uHorizonSun.value);
  dst.uHorizonAnti.value.copy(src.uHorizonAnti.value);
  dst.uGlowDirection.value.copy(src.uGlowDirection.value);
  dst.uGlow.value.copy(src.uGlow.value);
  dst.uCloudLit.value.copy(src.uCloudLit.value);
  dst.uCloudShade.value.copy(src.uCloudShade.value);
  dst.uDisc.value.set(Math.min(src.uDisc.value.x * 0.28, 8.5), Math.max(src.uDisc.value.y * 3.5, 0.045), src.uDisc.value.z);
  dst.uClouds.value = src.uClouds.value;
  dst.uStars.value = src.uStars.value;
  dst.uMist.value.copy(src.uMist.value);
  dst.uTime.value = src.uTime.value;
}

function createEnvironmentRig(sky: SkyUniformRefs, bridge: TslSceneBridge) {
  const ownSky: SkyUniformRefs = {
    uSunDirection: { value: sky.uSunDirection.value.clone() },
    uSunRadiance: { value: sky.uSunRadiance.value.clone() },
    uZenith: { value: sky.uZenith.value.clone() },
    uMiddle: { value: sky.uMiddle.value.clone() },
    uHorizonSun: { value: sky.uHorizonSun.value.clone() },
    uHorizonAnti: { value: sky.uHorizonAnti.value.clone() },
    uGlowDirection: { value: sky.uGlowDirection.value.clone() },
    uGlow: { value: sky.uGlow.value.clone() },
    uCloudLit: { value: sky.uCloudLit.value.clone() },
    uCloudShade: { value: sky.uCloudShade.value.clone() },
    uDisc: { value: sky.uDisc.value.clone() },
    uClouds: { value: sky.uClouds.value },
    uStars: { value: sky.uStars.value },
    uMist: { value: sky.uMist.value.clone() },
    uTime: { value: sky.uTime.value },
  };
  const disposables: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const scene = new THREE.Scene();
  const domeGeo = own(new THREE.SphereGeometry(400, 32, 20));
  const domeMat = own(bridge.createSkyDomeMaterial(ownSky, false));
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.renderOrder = 1000;
  dome.frustumCulled = false;
  scene.add(dome);
  const stone = own(bridge.createEnvironmentStoneMaterial(ownSky));
  const floorGeo = own(new THREE.CircleGeometry(380, 48));
  const floor = new THREE.Mesh(floorGeo, stone);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -3;
  scene.add(floor);

  // Match the open limestone court in scene.ts. All walls share one unit box.
  const box = own(new THREE.BoxGeometry());
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5 + 0.2;
    const height = i % 3 === 0 ? 17 : 10;
    const wall = new THREE.Mesh(box, stone);
    wall.scale.set(17, height, 2);
    wall.position.set(Math.cos(angle) * 36, height / 2 - 3, Math.sin(angle) * 36);
    wall.rotation.y = Math.PI / 2 - angle;
    scene.add(wall);
  }

  return {
    scene,
    sky: ownSky,
    dispose() {
      for (const item of disposables) item.dispose();
    },
  };
}

export async function initWebGpuRuntime(options: {
  antialias?: boolean;
  /** Accepted for parity with WebGL options. WebGPU has no preserved swap chain. */
  preserveDrawingBuffer?: boolean;
  /** Allow software/fallback adapters (only for explicit `?renderer=webgpu&force_sw_webgpu=1`). */
  forceSoftwareWebGpu?: boolean;
} = {}): Promise<WebGpuInitResult> {
  const gpu = typeof navigator !== 'undefined' ? navigator.gpu : undefined;
  if (!gpu) return { ok: false, reason: 'WebGPU is unavailable in this browser or context.' };

  let candidate: WebGPURenderer | undefined;
  try {
    const adapter =
      (await gpu.requestAdapter({ powerPreference: 'high-performance' })) ??
      (await gpu.requestAdapter());
    if (!adapter) return { ok: false, reason: 'No compatible WebGPU adapter found.' };

    const adapterClassification = await readWebGpuAdapterInfo(adapter);
    if (adapterClassification.isSoftware && !options.forceSoftwareWebGpu) {
      return {
        ok: false,
        reason: adapterClassification.reason ?? 'Software WebGPU adapter rejected; falling back to WebGL2.',
      };
    }

    const renderer = candidate = new WebGPURenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    // r187 would otherwise open an extra WebGL context if device creation fails.
    // The engine owns its WebGL fallback and must create it only once.
    if ('_getFallback' in renderer) renderer._getFallback = null;
    await renderer.init();
    if ((renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend !== true) {
      await renderer.dispose();
      return { ok: false, reason: 'Three.js selected a non-WebGPU backend.' };
    }
    // `addToneMapping` refuses a second function for the same constant, so set it in the map itself.
    renderer.library.toneMappingNodes.set(
      THREE.AgXToneMapping, agxLookToneMapping as unknown as (color: Node, exposure: Node) => Node);
    const aces = renderer.library.getToneMappingFunction(THREE.ACESFilmicToneMapping)!;
    const rolledAces = (color: Node, exposure: Node) => {
      const rgb = color as Node<'vec3'>;
      const peak = max(rgb.r, max(rgb.g, rgb.b)).mul(exposure as Node<'float'>);
      const excess = max(peak.sub(ACES_SHOULDER.knee), 0);
      return aces(rgb.div(excess.div(ACES_SHOULDER.range).add(1)), exposure);
    };
    renderer.library.toneMappingNodes.set(THREE.ACESFilmicToneMapping, rolledAces);
    // The curve of the fast tiers: `rendererCurveFor` in scene.ts picks it.
    renderer.library.toneMappingNodes.set(THREE.CustomToneMapping, (color, exposure) => acesLook(rolledAces(color, exposure) as Node<'vec3'>));
    // The light chunk of scene.ts changes how lamps and the sun light a surface. These nodes do the same in TSL.
    THREE.PointLight.registerNode(HouseLampNode);
    THREE.DirectionalLight.registerNode(HouseSunNode);

    let disposing = false;
    let deviceLostHandled = false;
    let deviceLostHandler: ((lostInfo: { reason: string | null; message: string }) => void) | null = null;
    let pendingLostInfo: { reason: string | null; message: string } | null = null;
    const notifyDeviceLost = (lostInfo: { reason?: string | null; message?: string }) => {
      if (disposing || deviceLostHandled) return;
      deviceLostHandled = true;
      const normalized = {
        reason: lostInfo.reason ?? 'unknown',
        message: lostInfo.message ?? 'WebGPU device lost.',
      };
      if (deviceLostHandler) deviceLostHandler(normalized);
      else pendingLostInfo = normalized;
    };
    renderer.onDeviceLost = notifyDeviceLost;
    // r187+ suppresses "destroyed" even when the browser tears down the GPU process unexpectedly.
    // Clean teardown sets `disposing = true` first so intentional disposal never triggers recovery.
    const { device } = renderer.backend as { device?: GPUDevice };
    void device?.lost.then((lostInfo) => {
      notifyDeviceLost(lostInfo);
    });

    const pmrem = new PMREMGenerator(renderer);
    let envRig: ReturnType<typeof createEnvironmentRig> | null = null;
    let interiorCubeTarget: CubeRenderTarget | null = null;
    let interiorCubeCamera: CubeCamera | null = null;
    return {
      ok: true,
      runtime: {
        renderer,
        adapterInfo: adapterClassification.info,
        adapterClassification,
        onDeviceLost(handler) {
          deviceLostHandler = handler;
          if (pendingLostInfo) {
            const info = pendingLostInfo;
            pendingLostInfo = null;
            handler(info);
          }
        },
        createTslBridge: (opts) => createTslSceneBridge({ ...opts, sampleCount: () => renderer.currentSamples }),
        createShadowNode: shadow,
        createPostProcessing: (scene, camera, bounds, sunLight) => createPostProcessing(renderer, scene, camera, bounds, sunLight),
        bakeEnvironment: (sky, bridge, size) => {
          if (!envRig) envRig = createEnvironmentRig(sky, bridge);
          else copySkyUniforms(envRig.sky, sky);
          bridge.syncFrame();
          return pmrem.fromScene(envRig.scene, 0.015, 0.1, 1000, { size });
        },
        bakeStudioEnvironment: (size) => {
          const rig = createStudioEnvironmentScene();
          try {
            return pmrem.fromScene(rig.scene, 0.02, 0.1, 100, { size });
          } finally {
            rig.dispose();
          }
        },
        createRadiosityProbe: (atlas) => {
          const grid = new LightProbeGrid(1e5, 1e5, 1e5, 1, 1, 1);
          grid.texture = atlas;
          grid.intensity = 0;
          return grid;
        },
        bakeInteriorProbes: (scene, heichalPos, devirPos) => {
          if (!interiorCubeTarget || !interiorCubeCamera) {
            interiorCubeTarget = new CubeRenderTarget(256, {
              type: THREE.HalfFloatType,
              generateMipmaps: true,
              minFilter: THREE.LinearMipmapLinearFilter,
              magFilter: THREE.LinearFilter,
            });
            interiorCubeCamera = new CubeCamera(0.3, 120, interiorCubeTarget);
            interiorCubeCamera.name = 'sanctuary-interior-probe-webgpu';
          }
          interiorCubeCamera.position.copy(heichalPos);
          interiorCubeCamera.update(renderer, scene);
          const heichal = pmrem.fromCubemap(interiorCubeTarget.texture);
          let devir: THREE.RenderTarget | null = null;
          if (devirPos) {
            interiorCubeCamera.position.copy(devirPos);
            interiorCubeCamera.update(renderer, scene);
            devir = pmrem.fromCubemap(interiorCubeTarget.texture);
          }
          return { heichal, devir };
        },
        createNearShadowCascade: (size) => {
          const target = new THREE.RenderTarget(size, size, {
            format: THREE.RedFormat,
            type: THREE.HalfFloatType,
            minFilter: THREE.NearestFilter,
            magFilter: THREE.NearestFilter,
            generateMipmaps: false,
            depthBuffer: true,
            stencilBuffer: false,
          });
          target.texture.flipY = false;
          // The renderer hands on `transparent` from each caster. This target holds one channel, so a pipeline that blends by alpha is refused by WebGPU,
          // and with it the whole pass. A depth is never blended.
          const depthMat = new MeshBasicNodeMaterial({ side: THREE.FrontSide, blending: THREE.NoBlending });
          depthMat.name = 'webgpu-near-shadow-depth';
          // Write exact WebGPU ortho clip depth [0, 1] into R16F for 6-tap Vogel PCF sampling in HouseSunNode.
          const clipPos = cameraProjectionMatrix.mul(vec4(positionView, float(1.0)));
          const ndcZ = clamp(clipPos.z.div(max(clipPos.w, float(1e-6))), float(0.0), float(1.0));
          depthMat.colorNode = vec3(ndcZ, ndcZ, ndcZ);
          const clearCol = new THREE.Color(1, 1, 1);
          const prevClearCol = new THREE.Color();
          return {
            target,
            render(scene, camera) {
              const prevTarget = renderer.getRenderTarget();
              const prevOverride = scene.overrideMaterial;
              const prevBg = scene.background;
              const prevFog = scene.fog;
              const prevAutoClear = renderer.autoClear;
              renderer.getClearColor(prevClearCol);
              const prevClearAlpha = renderer.getClearAlpha();
              try {
                scene.overrideMaterial = depthMat;
                scene.background = null;
                scene.fog = null;
                renderer.autoClear = false;
                renderer.setRenderTarget(target);
                renderer.setClearColor(clearCol, 1);
                renderer.clear(true, true, false);
                renderer.render(scene, camera);
              } finally {
                scene.overrideMaterial = prevOverride;
                scene.background = prevBg;
                scene.fog = prevFog;
                renderer.autoClear = prevAutoClear;
                renderer.setClearColor(prevClearCol, prevClearAlpha);
                renderer.setRenderTarget(prevTarget);
              }
            },
            dispose() {
              depthMat.dispose();
              target.dispose();
            },
          };
        },
        async dispose() {
          disposing = true;
          deviceLostHandler = null;
          interiorCubeTarget?.dispose();
          interiorCubeTarget = null;
          interiorCubeCamera = null;
          envRig?.dispose();
          envRig = null;
          pmrem.dispose();
          await renderer.dispose();
        },
      },
    };
  } catch (error) {
    // A partially initialized renderer can reject dispose() with the original init error.
    try { await candidate?.dispose(); } catch { /* Report the initialization failure below. */ }
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }
}
