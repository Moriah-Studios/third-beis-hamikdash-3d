/** Dynamic entry point for the optional WebGPU renderer. Keep all runtime TSL imports here. */
import * as THREE from 'three';
import { type Node, PMREMGenerator, RenderPipeline, WebGPURenderer } from 'three/webgpu';
import {
  Fn, If, abs, clamp, convert, dot, float, getNormalFromDepth, getViewPosition, int, length, max, mix, pass, pow, renderOutput, smoothstep, texture,
  textureSize, uniform, uv, vec2, vec3, vec4,
} from 'three/tsl';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { createTslSceneBridge, type SkyUniformRefs, type TslSceneBridge } from '../materials/tslShaders';
import type { GpuAdapterReport } from './gpuBackend';

export type { GroundAerialUniformRefs, SkyUniformRefs, TerrainClearUniformRefs, TslSceneBridge } from '../materials/tslShaders';

type AdapterInfo = NonNullable<GpuAdapterReport['adapterInfo']>;

interface PostEffects {
  bloom: { enabled: boolean; strength: number; radius: number; threshold: number };
  /** `samples` per pixel, at `resolutionScale` of the width and height of the picture. */
  contactShade: { enabled: boolean; samples: number; resolutionScale: number };
}

export interface WebGpuRuntimeHandle {
  readonly renderer: WebGPURenderer;
  readonly adapterInfo: AdapterInfo;
  createTslBridge: typeof createTslSceneBridge;
  /** Surfaces outside of `contactBounds`, in world metres, get no contact shade. */
  createPostProcessing(scene: THREE.Scene, camera: THREE.PerspectiveCamera, contactBounds: THREE.Box3): {
    render(): void;
    setEffects(effects: PostEffects): void;
    dispose(): void;
  };
  /** The caller owns the returned target, including its texture. */
  bakeEnvironment(skyUniforms: SkyUniformRefs, bridge: TslSceneBridge, size: number): ReturnType<PMREMGenerator['fromScene']>;
  dispose(): Promise<void>;
}

export type WebGpuInitResult =
  | { ok: true; runtime: WebGpuRuntimeHandle }
  | { ok: false; reason: string };

type PipelineMode = 'none' | 'bloom' | 'bloom+ao';

/** Reach of the contact shade in metres, as in the WebGL2 ContactShadePass. */
const CONTACT_RADIUS = 0.9;
/** Offsets in texels of the contact shade, along each axis. */
const BLUR_STEPS = [-2.25, -0.75, 0.75, 2.25] as const;

/**
 * WebGPU port of ContactShadePass in scene.ts. The normals are rebuilt from depth, so no second colour target is
 * needed: flames, smoke, glass and the sky write no depth and cast no shade, and the scene materials compile to the
 * same shaders with and without contact shade.
 */
function createContactShade(
  scenePass: ReturnType<typeof pass>, color: Node<'vec4'>, camera: THREE.PerspectiveCamera, bounds: THREE.Box3,
) {
  const depth = scenePass.getTextureNode('depth');
  // The typings ask for a normal node. GTAONode documents null as "reconstruct the normals from depth".
  const occlusion = ao(depth, null as unknown as Node, camera);
  occlusion.radius.value = CONTACT_RADIUS;
  occlusion.scale.value = 1.1;
  // Reading this node runs the pass. r187 loses the coordinate of a pass texture when `level` follows `sample`, so
  // the reads beside the pixel go through a plain texture node.
  const shadeMap = occlusion.getTextureNode();

  const toView = uniform(camera.projectionMatrixInverse);
  const toWorld = uniform(camera.matrixWorld);
  const low = uniform(bounds.min);
  const high = uniform(bounds.max);

  const shaded = Fn(() => {
    const at = uv();
    const light = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
    // The shade dims sky light, not the sun or a flame, so bright pixels keep more of their light.
    const amount = float(1).sub(smoothstep(0.35, 1.2, light).mul(0.45)).mul(float(1).sub(smoothstep(1.2, 2.6, light))).toVar();
    const here = getViewPosition(at, depth.sample(at).r, toView).toVar();
    const world = toWorld.mul(vec4(here, 1)).xyz;
    const outside = length(max(vec3(0), max(low.sub(world), world.sub(high))));
    amount.mulAssign(float(1).sub(smoothstep(0, CONTACT_RADIUS, outside)));

    const shade = float(1).toVar();
    If(amount.greaterThan(0.004), () => {
      // GTAONode leaves grain. Sixteen filtered reads, 1.5 texels apart, average a square of 6 × 6 texels of it.
      // A read counts where it lies on the same plane, so the shade does not cross an edge. All of them keep a small
      // share: at a silhouette the rebuilt normal can be wrong, and that one pixel would turn black by itself.
      const normal = getNormalFromDepth(at, depth.value as unknown as Node, toView).toVar();
      const texel = vec2(1).div(convert(textureSize(shadeMap, int(0)), 'vec2') as Node<'vec2'>).toVar();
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
      shade.assign(total.div(weight));
    });
    // Light that leaves a crevice has touched the stone more than once, so the shade is warm.
    return color.rgb.mul(mix(vec3(1), pow(vec3(shade), vec3(0.90, 1.0, 1.08)), amount));
  })();
  return { occlusion, shaded };
}

function createPostProcessing(
  renderer: WebGPURenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, contactBounds: THREE.Box3,
) {
  function createPipeline(withContact: boolean) {
    const scenePass = pass(scene, camera, { samples: 4 });
    const rawColor = scenePass.getTextureNode('output');
    // Match WebGL2's outgoingLight clamp (0..64) so specular/vertex-color spikes never blow up bloom.
    const safeColor = vec4(clamp(rawColor.rgb, vec3(0.0), vec3(64.0)), rawColor.a);
    // Contact shade has faded out where a pixel is bright enough to bloom, so the glow can read the plain colour.
    const glow = bloom(safeColor);
    glow.smoothWidth.value = 0.9;
    const contact = withContact ? createContactShade(scenePass, safeColor, camera, contactBounds) : null;
    // The picture is opaque. The output pass multiplies by alpha, so the alpha of the last surface must not reach it.
    const picture = (contact?.shaded ?? safeColor.rgb).add((convert(glow, 'vec4') as Node<'vec4'>).rgb);
    // FXAA compares display-space luminance. Convert once, before its intermediate texture.
    const display = renderOutput(vec4(picture, 1), renderer.toneMapping, renderer.outputColorSpace);
    const aa = fxaa(display);
    const pipeline = new RenderPipeline(renderer, aa);
    pipeline.outputColorTransform = false;
    return {
      glow,
      occlusion: contact?.occlusion ?? null,
      pipeline,
      dispose() {
        pipeline.dispose();
        aa.textureNode.dispose();
        aa.dispose();
        contact?.occlusion.dispose();
        glow.dispose();
        scenePass.dispose();
      },
    };
  }

  // The low preset switches both effects off, and then no offscreen target exists at all.
  let mode: PipelineMode = 'none';
  let effects: ReturnType<typeof createPipeline> | undefined;
  const release = () => {
    effects?.dispose();
    effects = undefined;
    mode = 'none';
  };
  return {
    /** Cheap enough for every frame. The targets are only rebuilt when an effect is switched on or off. */
    setEffects({ bloom: light, contactShade }: PostEffects) {
      const next: PipelineMode = contactShade.enabled ? 'bloom+ao' : light.enabled ? 'bloom' : 'none';
      if (next !== mode) {
        release();
        if (next !== 'none') effects = createPipeline(next === 'bloom+ao');
        mode = next;
      }
      if (!effects) return;
      const { glow, occlusion } = effects;
      // A strength of 0 keeps the pipeline. Daylight blends pass through it, and a rebuild there would stall a frame.
      glow.strength.value = light.enabled ? light.strength : 0;
      glow.radius.value = light.radius;
      glow.threshold.value = light.threshold;
      if (occlusion) {
        // GTAONode bakes the sample count into its shader and compiles again by itself when the count changes.
        occlusion.samples.value = contactShade.samples;
        occlusion.resolutionScale = contactShade.resolutionScale;
      }
    },
    render() {
      if (effects) effects.pipeline.render();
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
  dst.uDisc.value.copy(src.uDisc.value);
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

export async function initWebGpuRuntime(_options: {
  antialias?: boolean;
  /** Accepted for parity with WebGL options. WebGPU has no preserved swap chain. */
  preserveDrawingBuffer?: boolean;
} = {}): Promise<WebGpuInitResult> {
  const gpu = typeof navigator !== 'undefined' ? navigator.gpu : undefined;
  if (!gpu) return { ok: false, reason: 'WebGPU is unavailable in this browser or context.' };

  let candidate: WebGPURenderer | undefined;
  try {
    const adapter = await gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) return { ok: false, reason: 'No compatible WebGPU adapter found.' };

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

    const { info, limits } = adapter;
    const pmrem = new PMREMGenerator(renderer);
    let envRig: ReturnType<typeof createEnvironmentRig> | null = null;
    return {
      ok: true,
      runtime: {
        renderer,
        adapterInfo: {
          vendor: info?.vendor ?? 'unknown',
          architecture: info?.architecture ?? 'unknown',
          device: info?.device ?? 'unknown',
          description: info?.description ?? 'WebGPU Adapter',
          maxTextureDimension2D: limits.maxTextureDimension2D,
          maxBufferSize: limits.maxBufferSize,
        },
        createTslBridge: createTslSceneBridge,
        createPostProcessing: (scene, camera, bounds) => createPostProcessing(renderer, scene, camera, bounds),
        bakeEnvironment: (sky, bridge, size) => {
          if (!envRig) envRig = createEnvironmentRig(sky, bridge);
          else copySkyUniforms(envRig.sky, sky);
          bridge.syncFrame();
          return pmrem.fromScene(envRig.scene, 0.015, 0.1, 1000, { size });
        },
        async dispose() {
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
