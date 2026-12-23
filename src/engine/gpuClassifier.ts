/**
 * Pure, zero-Three.js GPU & WebGPU adapter classification and renderer selection policy.
 *
 * Kept free of `three/webgpu` and `three/tsl` imports so default WebGL2 startup incurs
 * zero WebGPU bundle overhead while sharing one classification truth across:
 *   - `src/engine/scene.ts` (WebGL2 + WebGPU auto-quality tier capping)
 *   - `src/engine/webgpuRuntime.ts` (software adapter rejection inside `initWebGpuRuntime`)
 *   - `src/engine/gpuBackend.ts` (telemetry & adapter reporting)
 *   - `src/main.ts` (`?renderer=auto` verified desktop hardware-WebGPU probing)
 */

export type GpuAdapterTier = 'software' | 'integrated_or_low_vram' | 'discrete_high_vram';

export interface WebGpuAdapterInfoFields {
  readonly vendor?: string;
  readonly architecture?: string;
  readonly device?: string;
  readonly description?: string;
  readonly isFallbackAdapter?: boolean;
}

export interface WebGpuAdapterLimitsLike {
  readonly maxTextureDimension2D?: number;
  readonly maxBufferSize?: number;
}

export interface WebGpuAdapterLike {
  readonly isFallbackAdapter?: boolean;
  readonly info?: WebGpuAdapterInfoFields;
  readonly limits?: WebGpuAdapterLimitsLike;
  requestAdapterInfo?(): Promise<WebGpuAdapterInfoFields>;
}

export interface WebGpuNavigatorLike {
  requestAdapter(options?: { powerPreference?: 'high-performance' | 'low-power' }): Promise<WebGpuAdapterLike | null>;
}

export interface WebGpuAdapterInfoSnapshot {
  readonly vendor: string;
  readonly architecture: string;
  readonly device: string;
  readonly description: string;
  readonly maxTextureDimension2D: number;
  readonly maxBufferSize: number;
  readonly isFallbackAdapter: boolean;
}

export interface WebGpuAdapterClassification {
  readonly tier: GpuAdapterTier;
  readonly isSoftware: boolean;
  readonly isFallbackAdapter: boolean;
  readonly isLowVramOrIntegrated: boolean;
  readonly isFlagshipDesktop: boolean;
  /** True when the adapter is verified non-software hardware eligible for WebGPU. */
  readonly hardwareEligible: boolean;
  /** Human-readable GPU string formed from adapter info fields. */
  readonly label: string;
  /** Non-null diagnostic reason when the adapter is rejected for hardware WebGPU. */
  readonly reason: string | null;
  readonly info: WebGpuAdapterInfoSnapshot;
}

export interface WebGpuProbeResult {
  readonly adapter: WebGpuAdapterLike | null;
  readonly classification: WebGpuAdapterClassification | null;
  readonly accepted: boolean;
  readonly reason: string | null;
}

export interface RendererSelectionEnv {
  /** Raw `?renderer=` query parameter (`'webgl'`, `'webgpu'`, `'auto'`, or `null`). */
  readonly rendererParam: string | null;
  /** Saved `localStorage['mikdash-renderer']` preference (ignored in deterministic mode). */
  readonly storedRenderer: string | null;
  /** Explicit `?force_sw_webgpu=1` override (honored only with explicit `?renderer=webgpu`). */
  readonly forceSoftwareWebGpu: boolean;
  /** True when `?deterministic=1` capture mode is active. */
  readonly deterministic: boolean;
  /** True on coarse-pointer touch devices or compact mobile viewports. */
  readonly isMobileOrTouch: boolean;
  /** True on iOS / iPadOS / Android user agents. */
  readonly isMobileOs: boolean;
  /** True on standalone VR headsets or active WebXR environments. */
  readonly isWebXrOrHeadset: boolean;
  /** True inside a native Capacitor WebView shell. */
  readonly isCapacitorNative: boolean;
  /** True when `navigator.gpu` is available. */
  readonly hasNavigatorGpu: boolean;
  /** True if a WebGPU `device.lost` event already triggered WebGL2 recovery in this session. */
  readonly webgpuLostInSession?: boolean;
  /** True for automated bots, crawlers, or headless webdriver environments. */
  readonly isAutomatedOrHeadless?: boolean;
}

export interface RendererSelectionDecision {
  readonly tryWebGpu: boolean;
  readonly explicitWebGpu: boolean;
  readonly autoMode: boolean;
  readonly allowSoftwareWebGpu: boolean;
  readonly reason: string | null;
}

const SOFTWARE_GPU_RE = /SwiftShader|llvmpipe|lavapipe|Microsoft Basic Render|\bWARP\b|Mesa OffScreen|Softpipe|Software/i;

/** Detect software rasterizers / CPU fallback adapters across WebGL2 and WebGPU. */
export function isSoftwareGpuName(name: string): boolean {
  return SOFTWARE_GPU_RE.test(name.trim());
}

/**
 * Classify a GPU renderer or adapter string: returns `true` for masked/unknown, software,
 * integrated, or <=4 GB laptop/entry-level GPUs that should auto-cap at `'medium'` (or lower).
 */
export function isLowVramOrIntegratedGpuName(name: string): boolean {
  const trimmed = name.trim().replace(/[_-]+/g, ' ');
  // Privacy-hardened browsers mask WEBGL_debug_renderer_info / WebGPU adapter.info; never gamble on 'high' without confirming a high-VRAM GPU.
  if (!trimmed) return true;
  if (SOFTWARE_GPU_RE.test(trimmed)) return true;
  // Explicitly cap known <=4 GB / entry-level laptop & workstation discrete GPUs to prevent Windows D3D11/ANGLE TDR crashes.
  if (/(?:RTX\s*(?:2050|3050|A500|A1000|500\s*Ada)|Quadro\s*[TP](?:500|520|550|600|620|1000|1200)|\bT(?:500|550|600|1000|1200)\b|\bMX\d{3}\b|GTX\s*(?:1050|1650)|Radeon\s*RX\s*(?:5300|5500|6400|6500)|Arc\s*A3\d\d)/i.test(trimmed)) {
    return true;
  }
  if (/Intel|UHD|Iris|HD Graphics|Vega [3678]|Radeon\(TM\) Graphics|Radeon Graphics|Apple M1(?!\s*(?:Pro|Max|Ultra))|Apple GPU|Mesa/i.test(trimmed)) {
    return true;
  }
  // Only allow auto-'high' for positively identified >=6-8 GB discrete / workstation / Apple Pro-Max-Ultra GPUs.
  if (/(?:RTX\s*(?:20[6-9]0|30[6-9]0|40[6-9]0|50[6-9]0|A[2-6]000|[2-6]000\s*Ada)|GTX\s*(?:10[78]0|1660)|Radeon\s*RX\s*(?:6[6-9]\d\d|7[6-9]\d\d|90[6-9]\d)|Apple\s*M[1-9]\s*(?:Pro|Max|Ultra))/i.test(trimmed)) {
    return false;
  }
  return true;
}

/** Identify high-VRAM flagship desktop GPUs eligible for automatic `'ultra'` promotion. */
export function isFlagshipDesktopGpuName(name: string): boolean {
  const trimmed = name.trim().replace(/[_-]+/g, ' ');
  if (!trimmed || isLowVramOrIntegratedGpuName(trimmed)) return false;
  return /RTX\s*\d|Radeon\s*RX\s*[6-9]\d{2,3}|Apple\s*M[2-9]\s*(?:Pro|Max|Ultra)|Arc\s*[AB][5-9]\d{2}|GeForce\s*GTX\s*1080/i.test(trimmed);
}

/** `unknown`: the browser hides the name (Safari says "Apple GPU"), or it is no GPU of a phone or tablet. */
export type MobileGpuClass = 'flagship' | 'mid' | 'entry' | 'unknown';

/** How strong the GPU of a phone or tablet is, by the name that WebGL gives, with or without the "ANGLE (…)" around it. */
export function classifyMobileGpuName(name: string): MobileGpuClass {
  const adreno = /Adreno\D*(\d{3})/i.exec(name);
  if (adreno) {
    const model = Number(adreno[1]);
    // 702 is for watches, 710 to 722 and 810 are for the middle class.
    if (model >= 825 || (model >= 725 && model < 800)) return 'flagship';
    return model === 702 || model < 640 ? 'entry' : 'mid';
  }
  if (/Immortalis|Mali[- ]G\d-(?:Ultra|Premium|Pro)\b/i.test(name)) return 'flagship';
  const mali = /Mali[- ]([GT])(\d+)/i.exec(name);
  if (mali) {
    const model = Number(mali[2]);
    if (mali[1]!.toUpperCase() === 'T') return 'entry';
    if (model >= 710) return 'flagship';
    return model >= 610 || model === 68 || (model >= 76 && model < 100) ? 'mid' : 'entry';
  }
  const xclipse = /Xclipse\s*(\d+)/i.exec(name);
  if (xclipse) return Number(xclipse[1]) >= 900 ? 'flagship' : 'mid';
  if (/Apple\s*M\d|PowerVR.*DXT/i.test(name)) return 'flagship';
  if (/PowerVR|Tegra/i.test(name)) return 'entry';
  return 'unknown';
}

export interface TouchDevice {
  /** Shorter side of the screen in CSS pixels, not of the window: a tablet stays one in split screen. */
  shortEdge: number;
  devicePixelRatio: number;
  /** Gigabytes, as `navigator.deviceMemory`. Safari does not tell. */
  memory?: number;
  cores?: number;
  /** Name of the GPU. Left out before there is a WebGL context. */
  gpu?: string;
}

/** Android's own limit between phones and tablets ("sw600dp"). */
export const TABLET_SHORT_EDGE = 600;

/** The tier that a phone or tablet starts with. 'high' stays a choice in the settings. */
export function touchDeviceQuality({ shortEdge, devicePixelRatio, memory, cores, gpu = '' }: TouchDevice): 'ultra_low' | 'low' | 'medium' {
  if ((memory !== undefined && memory <= 2) || (cores !== undefined && cores <= 2)) return 'ultra_low';
  const tablet = shortEdge >= TABLET_SHORT_EDGE;
  const plenty = memory !== undefined && memory >= 6 && (cores === undefined || cores >= 6);
  switch (classifyMobileGpuName(gpu)) {
    case 'flagship': return 'medium';
    case 'mid': return tablet || plenty ? 'medium' : 'low';
    // Cheap phones have 8 GB too. Their GPU is what holds them up.
    case 'entry': return 'low';
    default: return plenty || (tablet && devicePixelRatio >= 2 && (cores === undefined || cores >= 6)) ? 'medium' : 'low';
  }
}

/**
 * The most pixels per CSS pixel on a touch screen. Their screens have two to four, which nobody can tell from 1.5 at arm's
 * length, and each doubling costs four times the shading. A middle-class GPU gets less.
 */
export function touchPixelRatioCap({ memory, gpu = '' }: Pick<TouchDevice, 'memory' | 'gpu'>): number {
  const strength = classifyMobileGpuName(gpu);
  return strength === 'flagship' || (strength === 'unknown' && (memory === undefined || memory >= 6)) ? 1.5 : 1.25;
}

/** Combine non-placeholder adapter info fields into a single normalized GPU identity string. */
export function formatWebGpuAdapterName(
  info?: Pick<WebGpuAdapterInfoFields, 'vendor' | 'architecture' | 'device' | 'description'> | null,
): string {
  if (!info) return '';
  return [info.description, info.device, info.vendor, info.architecture]
    .map((part) => String(part ?? '').trim())
    .filter((part) => part.length > 0 && part.toLowerCase() !== 'unknown' && part.toLowerCase() !== 'webgpu adapter')
    .join(' ');
}

/** Synchronously classify a `GPUAdapter` from its `info`, `limits`, and fallback flags. */
export function classifyWebGpuAdapter(adapter: WebGpuAdapterLike): WebGpuAdapterClassification {
  const rawInfo = adapter.info;
  const rawVendor = String(rawInfo?.vendor ?? '').trim();
  const rawArch = String(rawInfo?.architecture ?? '').trim();
  const rawDevice = String(rawInfo?.device ?? '').trim();
  const rawDesc = String(rawInfo?.description ?? '').trim();
  const isFallbackAdapter = Boolean(adapter.isFallbackAdapter || rawInfo?.isFallbackAdapter);

  const label = formatWebGpuAdapterName({
    vendor: rawVendor,
    architecture: rawArch,
    device: rawDevice,
    description: rawDesc,
  });
  const isSoftware = isFallbackAdapter || isSoftwareGpuName(label);
  const isLowVramOrIntegrated = isSoftware || isLowVramOrIntegratedGpuName(label);
  const isFlagshipDesktop = !isSoftware && isFlagshipDesktopGpuName(label);
  const tier: GpuAdapterTier = isSoftware
    ? 'software'
    : isLowVramOrIntegrated
      ? 'integrated_or_low_vram'
      : 'discrete_high_vram';

  const reason = isSoftware
    ? `Rejected software/fallback WebGPU adapter${label ? ` (${label})` : ''}; falling back to WebGL2.`
    : null;

  return {
    tier,
    isSoftware,
    isFallbackAdapter,
    isLowVramOrIntegrated,
    isFlagshipDesktop,
    hardwareEligible: !isSoftware,
    label,
    reason,
    info: {
      vendor: rawVendor || 'unknown',
      architecture: rawArch || 'unknown',
      device: rawDevice || 'unknown',
      description: rawDesc || 'WebGPU Adapter',
      maxTextureDimension2D: adapter.limits?.maxTextureDimension2D ?? 8192,
      maxBufferSize: adapter.limits?.maxBufferSize ?? 268435456,
      isFallbackAdapter,
    },
  };
}

/** Read synchronous `adapter.info` (or legacy `requestAdapterInfo()`) and classify the adapter. */
export async function readWebGpuAdapterInfo(adapter: WebGpuAdapterLike): Promise<WebGpuAdapterClassification> {
  let info = adapter.info;
  if (!info && typeof adapter.requestAdapterInfo === 'function') {
    try {
      info = await adapter.requestAdapterInfo();
    } catch {
      info = undefined;
    }
  }
  return classifyWebGpuAdapter({
    isFallbackAdapter: adapter.isFallbackAdapter,
    info,
    limits: adapter.limits,
  });
}

/**
 * Probe `navigator.gpu` for a compatible hardware adapter without loading `three/webgpu`.
 * Rejects software/fallback adapters cleanly back to WebGL2 unless `forceSoftwareWebGpu` is true.
 */
export async function probeWebGpuHardwareAdapter(
  gpu: WebGpuNavigatorLike | undefined | null,
  options: { forceSoftwareWebGpu?: boolean } = {},
): Promise<WebGpuProbeResult> {
  if (!gpu) {
    return {
      adapter: null,
      classification: null,
      accepted: false,
      reason: 'WebGPU is unavailable in this browser or context.',
    };
  }
  try {
    const adapter =
      (await gpu.requestAdapter({ powerPreference: 'high-performance' })) ??
      (await gpu.requestAdapter());
    if (!adapter) {
      return {
        adapter: null,
        classification: null,
        accepted: false,
        reason: 'No compatible WebGPU adapter found.',
      };
    }
    const classification = await readWebGpuAdapterInfo(adapter);
    if (classification.isSoftware && !options.forceSoftwareWebGpu) {
      return {
        adapter,
        classification,
        accepted: false,
        reason: classification.reason ?? 'Software WebGPU adapter rejected; falling back to WebGL2.',
      };
    }
    return {
      adapter,
      classification,
      accepted: true,
      reason: null,
    };
  } catch (error) {
    return {
      adapter: null,
      classification: null,
      accepted: false,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

/** Detect native Capacitor WebView shells (iOS/Android wrappers stay on WebGL2). */
export function detectCapacitorNativeShell(
  win: { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string }; location?: { protocol?: string } } | undefined =
    typeof window !== 'undefined' ? (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string }; location?: { protocol?: string } }) : undefined,
): boolean {
  if (!win) return false;
  try {
    if (typeof win.Capacitor?.isNativePlatform === 'function' && win.Capacitor.isNativePlatform()) return true;
    const platform = typeof win.Capacitor?.getPlatform === 'function' ? win.Capacitor.getPlatform() : '';
    if (platform === 'ios' || platform === 'android') return true;
    if (win.location?.protocol === 'capacitor:' || win.location?.protocol === 'ionic:') return true;
  } catch {
    return false;
  }
  return false;
}

/**
 * Resolve renderer selection policy before loading WebGPU modules.
 *
 * - Default (no `?renderer=` and no saved preference): stays safely on **WebGL2**.
 * - `?renderer=auto` (or saved `'auto'`): enables verified desktop hardware-WebGPU auto-selection
 *   (desktop non-touch, non-iOS/Android, non-WebXR/headset, non-Capacitor, non-deterministic,
 *   non-software adapter).
 * - `?renderer=webgpu` (or saved `'webgpu'`): attempts WebGPU with software-adapter rejection
 *   unless explicitly overridden via `?renderer=webgpu&force_sw_webgpu=1`.
 * - `?renderer=webgl`: forces WebGL2.
 */
export function resolveRendererSelection(env: RendererSelectionEnv): RendererSelectionDecision {
  const param = env.rendererParam?.trim().toLowerCase() ?? null;
  const stored = env.deterministic ? null : (env.storedRenderer?.trim().toLowerCase() ?? null);

  if (param === 'webgl') {
    return { tryWebGpu: false, explicitWebGpu: false, autoMode: false, allowSoftwareWebGpu: false, reason: 'WebGL2 explicitly selected.' };
  }

  if (param === 'webgpu') {
    if (!env.hasNavigatorGpu) {
      return { tryWebGpu: false, explicitWebGpu: true, autoMode: false, allowSoftwareWebGpu: false, reason: 'WebGPU is unavailable in this browser or context.' };
    }
    return {
      tryWebGpu: true,
      explicitWebGpu: true,
      autoMode: false,
      allowSoftwareWebGpu: Boolean(env.forceSoftwareWebGpu),
      reason: null,
    };
  }

  const autoRequested = param === 'auto' || (param === null && stored === 'auto');
  if (autoRequested) {
    if (env.deterministic) {
      return { tryWebGpu: false, explicitWebGpu: false, autoMode: true, allowSoftwareWebGpu: false, reason: 'Deterministic capture stays on WebGL2.' };
    }
    if (env.isWebXrOrHeadset) {
      return { tryWebGpu: false, explicitWebGpu: false, autoMode: true, allowSoftwareWebGpu: false, reason: 'WebXR / VR headset uses WebGL2.' };
    }
    if (env.isCapacitorNative) {
      return { tryWebGpu: false, explicitWebGpu: false, autoMode: true, allowSoftwareWebGpu: false, reason: 'Native Capacitor shell uses WebGL2.' };
    }
    if (env.isMobileOs || env.isMobileOrTouch) {
      return { tryWebGpu: false, explicitWebGpu: false, autoMode: true, allowSoftwareWebGpu: false, reason: 'Mobile / touch device stays on WebGL2.' };
    }
    if (env.isAutomatedOrHeadless) {
      return { tryWebGpu: false, explicitWebGpu: false, autoMode: true, allowSoftwareWebGpu: false, reason: 'Headless / automated browser stays on WebGL2.' };
    }
    if (env.webgpuLostInSession) {
      return { tryWebGpu: false, explicitWebGpu: false, autoMode: true, allowSoftwareWebGpu: false, reason: 'WebGPU device was lost earlier in this session; staying on WebGL2.' };
    }
    if (!env.hasNavigatorGpu) {
      return { tryWebGpu: false, explicitWebGpu: false, autoMode: true, allowSoftwareWebGpu: false, reason: 'Browser does not expose navigator.gpu.' };
    }
    return { tryWebGpu: true, explicitWebGpu: false, autoMode: true, allowSoftwareWebGpu: false, reason: null };
  }

  if (param === null && stored === 'webgpu' && !env.webgpuLostInSession) {
    if (!env.hasNavigatorGpu) {
      return { tryWebGpu: false, explicitWebGpu: true, autoMode: false, allowSoftwareWebGpu: false, reason: 'WebGPU is unavailable in this browser or context.' };
    }
    return { tryWebGpu: true, explicitWebGpu: true, autoMode: false, allowSoftwareWebGpu: false, reason: null };
  }

  // Safe default: stay on battle-tested WebGL2 when no explicit/auto WebGPU opt-in is active.
  return { tryWebGpu: false, explicitWebGpu: false, autoMode: false, allowSoftwareWebGpu: false, reason: null };
}

/**
 * Evaluate the complete verified desktop hardware-WebGPU auto-selection gate given both the
 * browser environment and a classified WebGPU adapter. Returns `true` only for verified desktop
 * hardware WebGPU browsers (non-mobile/touch, non-WebXR, non-Capacitor, non-deterministic,
 * non-software adapter, and not explicitly forced to WebGL2).
 */
export function shouldAutoSelectWebGpu(
  env: Omit<RendererSelectionEnv, 'rendererParam' | 'storedRenderer' | 'forceSoftwareWebGpu'> & {
    readonly rendererParam?: string | null;
    readonly storedRenderer?: string | null;
  },
  adapter: WebGpuAdapterClassification | null,
): boolean {
  const decision = resolveRendererSelection({
    ...env,
    rendererParam: env.rendererParam ?? 'auto',
    storedRenderer: env.storedRenderer ?? null,
    forceSoftwareWebGpu: false,
  });
  if (!decision.tryWebGpu || !decision.autoMode) return false;
  return Boolean(adapter && adapter.hardwareEligible);
}
