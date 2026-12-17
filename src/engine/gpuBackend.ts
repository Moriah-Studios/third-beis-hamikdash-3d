/**
 * WebGPU Capability Probe, Experimental Renderer Bootstrap & TSL Migration Telemetry
 * (Three.js r187+ WebGPU / TSL `three/tsl` runtime support).
 *
 * Design guardrails:
 *  - Zero startup bundle overhead: `three/webgpu` and `three/tsl` are only dynamically
 *    imported when explicitly requested (`?renderer=webgpu`).
 *  - Default sessions run on battle-tested WebGL2 with zero regressions while exposing
 *    live adapter telemetry and TSL material readiness auditing.
 *  - When `?renderer=webgpu` is active and WebGPU initializes, the live scene runs on
 *    `WebGPURenderer` + `RenderPipeline` + TSL `NodeMaterial`s (`readinessPct === 100`),
 *    with automatic seamless WebGL2 fallback when hardware WebGPU is unavailable.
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
    readonly tslNodeMaterials: number;
    readonly tslFallbackMaterials: number;
    readonly glslShaderMaterials: number;
    readonly glslOnBeforeCompileHooks: number;
    readonly readinessPct: number;
  };
}

export interface GpuRuntimeState {
  readonly activeBackend: 'webgl2' | 'webgpu';
  readonly fallbackReason?: string | null;
  readonly adapterInfo?: GpuAdapterReport['adapterInfo'];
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
  let tslNodeMaterials = 0;
  let tslFallbackMaterials = 0;
  let glslShaderMaterials = 0;
  let glslOnBeforeCompileHooks = 0;

  root.traverse((obj) => {
    const mat = (obj as THREE.Mesh).material;
    if (!mat) return;
    for (const m of Array.isArray(mat) ? mat : [mat]) {
      if (!m || seen.has(m)) continue;
      seen.add(m);
      if ((m as unknown as { isNodeMaterial?: boolean }).isNodeMaterial) {
        if (m.userData?.tslFallback === true) tslFallbackMaterials += 1;
        else tslNodeMaterials += 1;
      } else if ((m as THREE.ShaderMaterial).isShaderMaterial) {
        glslShaderMaterials += 1;
      } else if (m.onBeforeCompile && m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) {
        glslOnBeforeCompileHooks += 1;
      } else {
        pbrReadyMaterials += 1;
      }
    }
  });

  const totalMaterials = seen.size;
  const readyMaterials = pbrReadyMaterials + tslNodeMaterials;
  const readinessPct = totalMaterials > 0 ? Math.round((readyMaterials / totalMaterials) * 100) : 100;
  return {
    totalMaterials,
    pbrReadyMaterials,
    tslNodeMaterials,
    tslFallbackMaterials,
    glslShaderMaterials,
    glslOnBeforeCompileHooks,
    readinessPct,
  };
}

/** Probe browser WebGPU adapter capabilities without instantiating a second WebGL context. */
export async function probeGpuCapabilities(
  scene?: THREE.Object3D,
  webgpuRequested = false,
  runtimeState?: GpuRuntimeState,
): Promise<GpuAdapterReport> {
  const nav = typeof navigator !== 'undefined' ? (navigator as unknown as { gpu?: NavigatorGpuLike }) : undefined;
  const sceneShaderAudit = scene ? auditSceneWebGpuReadiness(scene) : undefined;
  const activeBackend: 'webgl2' | 'webgpu' = runtimeState?.activeBackend ?? 'webgl2';

  if (activeBackend === 'webgpu') {
    return {
      activeBackend: 'webgpu',
      webgpuAvailable: true,
      webgpuRequested: true,
      fallbackReason: null,
      adapterInfo: runtimeState?.adapterInfo,
      sceneShaderAudit,
    };
  }

  if (!nav?.gpu) {
    return {
      activeBackend: 'webgl2',
      webgpuAvailable: false,
      webgpuRequested,
      fallbackReason: runtimeState?.fallbackReason ?? 'Browser does not expose navigator.gpu',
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
        fallbackReason: runtimeState?.fallbackReason ?? 'No compatible WebGPU hardware adapter found',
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
      fallbackReason:
        runtimeState?.fallbackReason ??
        (webgpuRequested
          ? 'WebGPU initialization fell back safely to WebGL2.'
          : hasGlslBlockers
            ? 'WebGPU adapter ready; running default WebGL2 (launch with ?renderer=webgpu for live WebGPU/TSL mode).'
            : null),
      adapterInfo: runtimeState?.adapterInfo ?? {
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
      fallbackReason: runtimeState?.fallbackReason ?? (error instanceof Error ? error.message : String(error)),
      sceneShaderAudit,
    };
  }
}

/**
 * Lazy-load and initialize a Three.js `WebGPURenderer` for pure-PBR / TSL Node scenes
 * (e.g. standalone GLB/Keilim inspection or live `?renderer=webgpu` cutover).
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
