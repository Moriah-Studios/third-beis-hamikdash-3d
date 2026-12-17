/** Dynamic entry point for the optional WebGPU renderer. Keep all runtime TSL imports here. */
import * as THREE from 'three';
import { PMREMGenerator, RenderPipeline, WebGPURenderer } from 'three/webgpu';
import { clamp, pass, vec3, vec4 } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { createTslSceneBridge, type SkyUniformRefs, type TslSceneBridge } from '../materials/tslShaders';
import type { GpuAdapterReport } from './gpuBackend';

export type { GroundAerialUniformRefs, SkyUniformRefs, TerrainClearUniformRefs, TslSceneBridge } from '../materials/tslShaders';

type AdapterInfo = NonNullable<GpuAdapterReport['adapterInfo']>;

interface BloomOptions {
  enabled: boolean;
  strength: number;
  radius: number;
  threshold: number;
}

export interface WebGpuRuntimeHandle {
  readonly renderer: WebGPURenderer;
  readonly adapterInfo: AdapterInfo;
  createTslBridge: typeof createTslSceneBridge;
  createPostProcessing(scene: THREE.Scene, camera: THREE.PerspectiveCamera): {
    render(): void;
    setBloom(opts: BloomOptions): void;
    dispose(): void;
  };
  /** The caller owns the returned target, including its texture. */
  bakeEnvironment(skyUniforms: SkyUniformRefs, bridge: TslSceneBridge, size: number): ReturnType<PMREMGenerator['fromScene']>;
  dispose(): Promise<void>;
}

export type WebGpuInitResult =
  | { ok: true; runtime: WebGpuRuntimeHandle }
  | { ok: false; reason: string };

function createPostProcessing(renderer: WebGPURenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  function createPipeline() {
    const scenePass = pass(scene, camera);
    const rawColor = scenePass.getTextureNode('output');
    // Match WebGL2's outgoingLight clamp (0..64) so specular/vertex-color spikes never blow up bloom.
    const safeColor = vec4(clamp(rawColor.rgb, vec3(0.0), vec3(64.0)), rawColor.a);
    const glow = bloom(safeColor);
    glow.smoothWidth.value = 0.9;
    const pipeline = new RenderPipeline(renderer, safeColor.add(glow));
    return {
      glow,
      pipeline,
      dispose() {
        pipeline.dispose();
        glow.dispose();
        scenePass.dispose();
      },
    };
  }

  // The low preset passes enabled=false. Allocate no offscreen targets until bloom is needed.
  let effects: ReturnType<typeof createPipeline> | undefined;
  return {
    setBloom({ enabled, strength, radius, threshold }: BloomOptions) {
      if (!enabled || strength <= 0) {
        effects?.dispose();
        effects = undefined;
        return;
      }
      effects ??= createPipeline();
      effects.glow.strength.value = strength;
      effects.glow.radius.value = radius;
      effects.glow.threshold.value = threshold;
    },
    render() {
      if (effects) effects.pipeline.render();
      else renderer.render(scene, camera);
    },
    dispose() {
      effects?.dispose();
      effects = undefined;
    },
  };
}

function bakeEnvironment(pmrem: PMREMGenerator, sky: SkyUniformRefs, bridge: TslSceneBridge, size: number) {
  const disposables: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  try {
    const scene = new THREE.Scene();
    const domeGeo = own(new THREE.SphereGeometry(400, 32, 20));
    const domeMat = own(bridge.createSkyDomeMaterial(sky, false));
    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.renderOrder = 1000;
    dome.frustumCulled = false;
    scene.add(dome);
    const stone = own(bridge.createEnvironmentStoneMaterial(sky));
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

    bridge.syncFrame();
    return pmrem.fromScene(scene, 0.015, 0.1, 1000, { size });
  } finally {
    for (const item of disposables) item.dispose();
  }
}

export async function initWebGpuRuntime(options: {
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
      antialias: options.antialias ?? false,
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
        createPostProcessing: (scene, camera) => createPostProcessing(renderer, scene, camera),
        bakeEnvironment: (sky, bridge, size) => bakeEnvironment(pmrem, sky, bridge, size),
        async dispose() {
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
