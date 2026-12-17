/**
 * WebGPU Capability Probe, Experimental Renderer Bootstrap & TSL Migration Telemetry
 * (Part 1 of the WebGPU modernization track for Three.js r187+).
 *
 * Design guardrails:
 *  - Zero startup bundle overhead: `three/webgpu` is only dynamically imported when
 *    explicitly requested (`?renderer=webgpu`) and supported by the browser.
 *  - Because the main Temple scene currently relies on 24 custom GLSL `ShaderMaterial`s,
 *    22 `onBeforeCompile` material hooks, and `EffectComposer`/`GTAOPass`, the primary
 *    runtime safely remains on WebGL2 until those shaders are migrated to TSL (`three/tsl`),
 *    while exposing live adapter telemetry, shader-readiness auditing, and an isolated
 *    experimental WebGPU renderer helper for pure-PBR/Node scenes (e.g. GLB preview).
 */
import * as THREE from 'three';

export interface GpuAdapterReport {
  readonly activeBackend: 'webgl2' | 'webgpu';
  readonly webgpuAvailable: boolean;
  readonly webgpuRequested: boolean;
  readonly fallbackReason: string | null;
  readonly adapterInfo?: {
    readonly vendor: string;
    readonly architecture: string;
    readonly device: string;
    readonly description: string;
    readonly maxTextureDimension2D: number;
    readonly maxBufferSize: number;
  };
  readonly sceneShaderAudit?: {
    readonly totalMaterials: number;
    readonly pbrReadyMaterials: number;
    readonly glslShaderMaterials: number;
    readonly glslOnBeforeCompileHooks: number;
    readonly readinessPct: number;
  };
}

interface NavigatorGpuLike {
  requestAdapter(opts?: { powerPreference?: 'high-performance' | 'low-power' }): Promise<{
    info?: { vendor?: string; architecture?: string; device?: string; description?: string };
    limits?: { maxTextureDimension2D?: number; maxBufferSize?: number };
  } | null>;
}

/** Audit a live Three.js scene graph to measure PBR/WebGPU-TSL migration readiness. */
export function auditSceneWebGpuReadiness(root: THREE.Object3D): NonNullable<GpuAdapterReport['sceneShaderAudit']> {
  const seen = new Set<THREE.Material>();
  let pbrReadyMaterials = 0;
  let glslShaderMaterials = 0;
  let glslOnBeforeCompileHooks = 0;

  root.traverse((obj) => {
    const mat = (obj as THREE.Mesh).material;
    if (!mat) return;
    for (const m of Array.isArray(mat) ? mat : [mat]) {
      if (!m || seen.has(m)) continue;
      seen.add(m);
      if ((m as THREE.ShaderMaterial).isShaderMaterial) {
        glslShaderMaterials += 1;
      } else if (m.onBeforeCompile && m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) {
        glslOnBeforeCompileHooks += 1;
      } else {
        pbrReadyMaterials += 1;
      }
    }
  });

  const totalMaterials = seen.size;
  const readinessPct = totalMaterials > 0 ? Math.round((pbrReadyMaterials / totalMaterials) * 100) : 100;
  return {
    totalMaterials,
    pbrReadyMaterials,
    glslShaderMaterials,
    glslOnBeforeCompileHooks,
    readinessPct,
  };
}

/** Probe browser WebGPU adapter capabilities without instantiating a second WebGL context. */
export async function probeGpuCapabilities(
  scene?: THREE.Object3D,
  webgpuRequested = false,
): Promise<GpuAdapterReport> {
  const nav = typeof navigator !== 'undefined' ? (navigator as unknown as { gpu?: NavigatorGpuLike }) : undefined;
  const sceneShaderAudit = scene ? auditSceneWebGpuReadiness(scene) : undefined;

  if (!nav?.gpu) {
    return {
      activeBackend: 'webgl2',
      webgpuAvailable: false,
      webgpuRequested,
      fallbackReason: 'Browser does not expose navigator.gpu',
      sceneShaderAudit,
    };
  }

  try {
    const adapter = await nav.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) {
      return {
        activeBackend: 'webgl2',
        webgpuAvailable: false,
        webgpuRequested,
        fallbackReason: 'No compatible WebGPU hardware adapter found',
        sceneShaderAudit,
      };
    }

    const info = adapter.info ?? {};
    const limits = adapter.limits ?? {};
    const hasGlslBlockers = sceneShaderAudit
      ? (sceneShaderAudit.glslShaderMaterials > 0 || sceneShaderAudit.glslOnBeforeCompileHooks > 0)
      : true;

    return {
      activeBackend: 'webgl2',
      webgpuAvailable: true,
      webgpuRequested,
      fallbackReason: hasGlslBlockers
        ? 'WebGPU adapter ready; scene uses legacy GLSL ShaderMaterials/onBeforeCompile pending TSL port — running WebGL2 safely.'
        : null,
      adapterInfo: {
        vendor: info.vendor ?? 'unknown',
        architecture: info.architecture ?? 'unknown',
        device: info.device ?? 'unknown',
        description: info.description ?? 'WebGPU Adapter',
        maxTextureDimension2D: limits.maxTextureDimension2D ?? 8192,
        maxBufferSize: limits.maxBufferSize ?? 268435456,
      },
      sceneShaderAudit,
    };
  } catch (error) {
    return {
      activeBackend: 'webgl2',
      webgpuAvailable: false,
      webgpuRequested,
      fallbackReason: error instanceof Error ? error.message : String(error),
      sceneShaderAudit,
    };
  }
}

/**
 * Lazy-load and initialize a Three.js `WebGPURenderer` for pure-PBR / TSL Node scenes
 * (e.g. standalone GLB/Keilim inspection or future full TSL scene cutover).
 * Returns `null` cleanly when WebGPU is unavailable so callers fall back to WebGL2.
 */
export async function tryCreateWebGpuRenderer(opts: {
  canvas?: HTMLCanvasElement;
  antialias?: boolean;
  alpha?: boolean;
} = {}): Promise<{
  renderer: unknown;
  dispose: () => void;
} | null> {
  if (typeof navigator === 'undefined' || !('gpu' in navigator)) return null;
  try {
    const mod = await import('three/webgpu');
    const WebGPURendererCtor = (mod as unknown as {
      WebGPURenderer?: new (params?: Record<string, unknown>) => {
        init(): Promise<void>;
        dispose(): void;
      };
    }).WebGPURenderer;
    if (!WebGPURendererCtor) return null;
    const renderer = new WebGPURendererCtor({
      canvas: opts.canvas,
      antialias: opts.antialias ?? true,
      alpha: opts.alpha ?? false,
    });
    await renderer.init();
    return {
      renderer,
      dispose: () => renderer.dispose(),
    };
  } catch {
    return null;
  }
}
