/**
 * Offline Classroom Pre-Cache & Filtered-Network Detection.
 *
 * Works gracefully with or without an active Service Worker using the Cache Storage
 * API (`mikdash-classroom-offline-v2`) and safe `localStorage` metadata.
 *
 * Designed for school computer labs, yeshivos, and kosher-filtered networks where
 * external map/aerial tiles may be blocked or internet connectivity is intermittent.
 */

export const OFFLINE_CACHE_NAME = 'mikdash-classroom-offline-v2';
/** Shell and immutable asset caches of `public/sw.js`, of any version. */
const SHELL_CACHE_RE = /^mikdash-(?:v|immutable-v)\d+$/;
export const DEFAULT_OFFLINE_MANIFEST_URL = 'offline-manifest.json';
export const OFFLINE_CACHE_META_KEY = 'mikdash-offline-cache-meta-v2';
export const FILTERED_NETWORK_KEY = 'mikdash-filtered-network-v1';

const DEFAULT_CONCURRENCY = 4;
const DEFAULT_FETCH_TIMEOUT_MS = 20_000;
/** External tile failure flag expires after 24 h so restored networks recover automatically. */
const FILTERED_FLAG_TTL_MS = 24 * 60 * 60 * 1000;

export const CORE_ICON_ASSETS: readonly string[] = [
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

export const CORE_TEXTURE_ASSETS: readonly string[] = [
  'textures/altar-whitewash.webp',
  'textures/altar-whitewash-normal.webp',
  'textures/altar-whitewash-ormh.webp',
  'textures/avnet-embroidery.webp',
  'textures/avnei-kachal-marble.webp',
  'textures/avnei-kachal-marble-normal.webp',
  'textures/avnei-kachal-marble-ormh.webp',
  'textures/avnei-marmora-marble.webp',
  'textures/avnei-marmora-marble-normal.webp',
  'textures/avnei-marmora-marble-ormh.webp',
  'textures/avnei-shish-marble.webp',
  'textures/avnei-shish-marble-normal.webp',
  'textures/avnei-shish-marble-ormh.webp',
  'textures/beaten-gold-detail.webp',
  'textures/beaten-gold-detail-normal.webp',
  'textures/stone-micro-detail.webp',
  'textures/stone-micro-detail-normal.webp',
  'textures/skin-micro-detail.webp',
  'textures/skin-micro-detail-normal.webp',
  'textures/woven-cloth-detail.webp',
  'textures/woven-cloth-detail-normal.webp',
  'textures/fire-turbulence-detail.webp',
  'textures/judean-rock-detail.webp',
  'textures/face-ashkenazi-man.webp',
  'textures/face-elder-sage.webp',
  'textures/face-ethiopian-teimani-man.webp',
  'textures/face-sephardi-man.webp',
  'textures/face-woman-modest.webp',
  'textures/human-face-anatomical-normal.webp',
  'textures/human-face-anatomical-ao.webp',
  'textures/beard-hair-cards-albedo.webp',
  'textures/beard-hair-cards-alpha.webp',
  'textures/beard-hair-cards-normal.webp',
  'textures/aaa-sable-fur-albedo.webp',
  'textures/aaa-sable-fur-normal.webp',
  'textures/aaa-suit-wool-albedo.webp',
  'textures/aaa-suit-wool-normal.webp',
  'textures/aaa-silk-kapote-albedo.webp',
  'textures/aaa-silk-kapote-normal.webp',
  'textures/aaa-judean-wool-albedo.webp',
  'textures/aaa-judean-wool-normal.webp',
  'textures/aaa-bukharian-fabric-albedo.webp',
  'textures/aaa-bukharian-fabric-normal.webp',
  'textures/mh-skin-ashkenazi.webp',
  'textures/mh-skin-sephardi.webp',
  'textures/mh-skin-elder.webp',
  'textures/mh-skin-teimani.webp',
  'textures/mh-skin-ethiopian.webp',
  'textures/mh-skin-woman.webp',
  'textures/mh-skin-kohen.webp',
  'textures/mh-skin-gadol.webp',
  'textures/choshen-breastplate.webp',
  'textures/choshen-breastplate-normal.webp',
  'textures/choshen-breastplate-ormh.webp',
  'textures/corinthian-bronze-patina.webp',
  'textures/corinthian-bronze-patina-normal.webp',
  'textures/corinthian-bronze-patina-ormh.webp',
  'textures/courtyard-pavement.webp',
  'textures/courtyard-pavement-normal.webp',
  'textures/courtyard-pavement-ormh.webp',
  'textures/gold-cheruvim-relief-v4.webp',
  'textures/gold-cheruvim-relief-v4-normal.webp',
  'textures/gold-cheruvim-relief-v4-ormh.webp',
  'textures/har-habayis-today-aerial.webp',
  'textures/jerusalem-aerial-near.webp',
  'textures/jerusalem-aerial-wide.webp',
  'textures/jerusalem-erosion-mask.webp',
  'textures/jerusalem-limestone-ashlar.webp',
  'textures/jerusalem-limestone-ashlar-normal.webp',
  'textures/jerusalem-limestone-ashlar-ormh.webp',
  'textures/jerusalem-marble-wave.webp',
  'textures/jerusalem-marble-wave-normal.webp',
  'textures/jerusalem-marble-wave-ormh.webp',
  'textures/judean-ashlar.webp',
  'textures/kohen-face-skin.webp',
  'textures/kohen-gadol-face-skin.webp',
  'textures/kohen-young-face-skin.webp',
  'textures/kotel-stones.webp',
  'textures/lebanon-cedar.webp',
  'textures/lebanon-cedar-normal.webp',
  'textures/lebanon-cedar-ormh.webp',
  'textures/paroches-lion-v4.webp',
  'textures/paroches-lion-v4-normal.webp',
  'textures/paroches-lion-v4-ormh.webp',
  'textures/paroches-eagle-v4.webp',
  'textures/paroches-eagle-v4-normal.webp',
  'textures/paroches-eagle-v4-ormh.webp',
  'textures/tashbetz-linen.webp',
  'textures/tashbetz-linen-normal.webp',
  'textures/tashbetz-linen-ormh.webp',
  'textures/avnet-embroidery-normal.webp',
  'textures/avnet-embroidery-ormh.webp',
  'textures/temple-bronze-relief.webp',
  'textures/yerios-tapestry-v3.webp',
];

export const CORE_DATA_ASSETS: readonly string[] = [
  'data/jerusalem-3d-buildings.bin',
];

export interface OfflinePrecacheProgress {
  readonly completed: number;
  readonly total: number;
  readonly currentUrl: string;
  readonly bytesEstimate: number;
  readonly failedCount: number;
}

export interface OfflinePrecacheOptions {
  /** Maximum concurrent fetches (defaults to 4). */
  readonly concurrency?: number;
  /** Optional AbortSignal to cancel pre-caching cleanly. */
  readonly signal?: AbortSignal;
  /** Live progress callback invoked as each asset completes. */
  readonly onProgress?: (progress: OfflinePrecacheProgress) => void;
  /** Optional additional same-origin URLs or relative paths to include. */
  readonly extraUrls?: readonly string[];
  /** Optional JSON manifest URL listing extra asset paths (`string[]` or `{ assets: string[] }`). */
  readonly manifestUrl?: string;
  /** Whether to include the 3D Modern Jerusalem aerial/building pack (default true). */
  readonly includeModernJerusalem?: boolean;
}

export interface OfflinePrecacheResult {
  readonly supported: boolean;
  readonly cachedCount: number;
  readonly failedCount: number;
  readonly total: number;
  readonly bytesEstimate: number;
  readonly lastCachedIso: string | null;
  readonly aborted: boolean;
}

export interface OfflineCacheStatus {
  readonly supported: boolean;
  readonly cachedCount: number;
  readonly expectedCount: number;
  readonly missingCount: number;
  readonly stale: boolean;
  readonly lastCachedIso: string | null;
  readonly bytesEstimate: number;
  readonly ready: boolean;
  readonly swActive: boolean;
}

export type FilteredNetworkReason =
  | 'online'
  | 'offline'
  | 'filtered_tile_failure'
  | 'manual_override';

export interface FilteredNetworkStatus {
  readonly offline: boolean;
  readonly filtered: boolean;
  readonly manualOverride: boolean;
  readonly shouldUseProceduralFallback: boolean;
  readonly lastExternalFailureIso: string | null;
  readonly reason: FilteredNetworkReason;
}

interface StoredCacheMeta {
  cachedCount: number;
  expectedCount: number;
  expectedUrls: string[];
  manifestVersion: string | null;
  lastCachedIso: string | null;
  bytesEstimate: number;
}

interface StoredFilteredState {
  lastFailureIso: string | null;
  lastFailureDetail?: string;
  manualOverride?: boolean;
}

// ---------------------------------------------------------------------------
// Safe Browser Helpers
// ---------------------------------------------------------------------------

function safeStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isCacheStorageSupported(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      'caches' in window &&
      typeof window.caches?.open === 'function'
    );
  } catch {
    return false;
  }
}

function getBaseUrl(): string {
  const envBase = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL;
  if (typeof window === 'undefined') {
    return envBase && envBase.startsWith('http') ? envBase : 'http://localhost/';
  }
  try {
    if (envBase && envBase !== './') {
      return new URL(envBase, window.location.origin).href;
    }
    const dirPath = window.location.pathname.endsWith('/')
      ? window.location.pathname
      : window.location.pathname.replace(/[^/]*$/, '');
    return new URL(dirPath || '/', window.location.origin).href;
  } catch {
    return `${window.location.origin}/`;
  }
}

function toSameOriginUrl(raw: string, baseHref: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:') || trimmed.startsWith('javascript:')) {
    return null;
  }
  try {
    const resolved = new URL(trimmed, baseHref);
    if (typeof window !== 'undefined' && resolved.origin !== window.location.origin) {
      return null;
    }
    // Strip hash fragments; keep query strings if any (e.g. cache-busted Vite URLs).
    resolved.hash = '';
    return resolved.href;
  } catch {
    return null;
  }
}

function readStoredCacheMeta(): StoredCacheMeta {
  const storage = safeStorage();
  if (!storage) {
    return { cachedCount: 0, expectedCount: 0, expectedUrls: [], manifestVersion: null, lastCachedIso: null, bytesEstimate: 0 };
  }
  try {
    const raw = storage.getItem(OFFLINE_CACHE_META_KEY);
    if (!raw) {
      return { cachedCount: 0, expectedCount: 0, expectedUrls: [], manifestVersion: null, lastCachedIso: null, bytesEstimate: 0 };
    }
    const parsed = JSON.parse(raw) as Partial<StoredCacheMeta>;
    return {
      cachedCount: typeof parsed.cachedCount === 'number' && Number.isFinite(parsed.cachedCount) ? parsed.cachedCount : 0,
      expectedCount: typeof parsed.expectedCount === 'number' && Number.isFinite(parsed.expectedCount) ? parsed.expectedCount : 0,
      expectedUrls: Array.isArray(parsed.expectedUrls) ? parsed.expectedUrls.filter((u): u is string => typeof u === 'string') : [],
      manifestVersion: typeof parsed.manifestVersion === 'string' && parsed.manifestVersion ? parsed.manifestVersion : null,
      lastCachedIso: typeof parsed.lastCachedIso === 'string' ? parsed.lastCachedIso : null,
      bytesEstimate: typeof parsed.bytesEstimate === 'number' && Number.isFinite(parsed.bytesEstimate) ? parsed.bytesEstimate : 0,
    };
  } catch {
    return { cachedCount: 0, expectedCount: 0, expectedUrls: [], manifestVersion: null, lastCachedIso: null, bytesEstimate: 0 };
  }
}

function writeStoredCacheMeta(meta: StoredCacheMeta): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.setItem(OFFLINE_CACHE_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors.
  }
}

function readStoredFilteredState(): StoredFilteredState {
  const storage = safeStorage();
  if (!storage) return { lastFailureIso: null, manualOverride: false };
  try {
    const raw = storage.getItem(FILTERED_NETWORK_KEY);
    if (!raw) return { lastFailureIso: null, manualOverride: false };
    const parsed = JSON.parse(raw) as Partial<StoredFilteredState>;
    return {
      lastFailureIso: typeof parsed.lastFailureIso === 'string' ? parsed.lastFailureIso : null,
      lastFailureDetail: typeof parsed.lastFailureDetail === 'string' ? parsed.lastFailureDetail : undefined,
      manualOverride: parsed.manualOverride === true,
    };
  } catch {
    return { lastFailureIso: null, manualOverride: false };
  }
}

function writeStoredFilteredState(next: StoredFilteredState): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.setItem(FILTERED_NETWORK_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors.
  }
}

// ---------------------------------------------------------------------------
// Asset Discovery
// ---------------------------------------------------------------------------

function collectCssFontUrls(baseHref: string): string[] {
  if (typeof document === 'undefined') return [];
  const found: string[] = [];
  const urlRe = /url\(\s*['"]?([^'")]+)['"]?\s*\)/g;

  const visitRules = (rules: CSSRuleList, sheetHref: string): void => {
    for (let i = 0; i < rules.length; i += 1) {
      const rule = rules[i];
      if (!rule) continue;
      if (typeof CSSFontFaceRule !== 'undefined' && rule instanceof CSSFontFaceRule) {
        const cssText = rule.cssText || '';
        for (const match of cssText.matchAll(urlRe)) {
          const resolved = toSameOriginUrl(match[1] ?? '', sheetHref);
          if (resolved) found.push(resolved);
        }
      } else if ('cssRules' in rule && (rule as CSSGroupingRule).cssRules) {
        try {
          visitRules((rule as CSSGroupingRule).cssRules, sheetHref);
        } catch {
          // Cross-origin or protected stylesheet rule list.
        }
      }
    }
  };

  for (let i = 0; i < document.styleSheets.length; i += 1) {
    const sheet = document.styleSheets[i];
    if (!sheet) continue;
    const sheetHref = sheet.href || baseHref;
    try {
      if (sheet.cssRules) visitRules(sheet.cssRules, sheetHref);
    } catch {
      // Skip cross-origin stylesheets safely.
    }
  }
  return found;
}

function collectDomAndPerformanceAssets(baseHref: string): string[] {
  const urls: string[] = [];
  if (typeof document !== 'undefined') {
    const selectors = [
      'script[src]',
      'link[rel="stylesheet"][href]',
      'link[rel="modulepreload"][href]',
      'link[rel="preload"][href]',
      'link[rel="manifest"][href]',
      'link[rel="icon"][href]',
      'link[rel="apple-touch-icon"][href]',
    ];
    for (const el of document.querySelectorAll(selectors.join(','))) {
      const raw = el.getAttribute('src') || el.getAttribute('href') || '';
      const resolved = toSameOriginUrl(raw, baseHref);
      if (resolved) urls.push(resolved);
    }
  }

  if (typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function') {
    try {
      const entries = performance.getEntriesByType('resource');
      for (const entry of entries) {
        const resolved = toSameOriginUrl(entry.name, baseHref);
        if (!resolved) continue;
        // Include bundled JS/CSS/font/texture/audio/model/data chunks already requested during this session.
        if (/\.(?:js|mjs|css|woff2?|webp|ktx2|png|svg|mp3|glb|json|bin|wasm|webmanifest)(?:\?|$)/i.test(resolved)) {
          urls.push(resolved);
        }
      }
    } catch {
      // Performance timeline unavailable.
    }
  }

  return urls;
}

function isCompactOfflineClient(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches)
      || window.innerWidth <= 820;
  } catch {
    return false;
  }
}

async function fetchManifestData(
  manifestUrl: string,
  baseHref: string,
  signal?: AbortSignal,
): Promise<{ version: string | null; urls: string[]; loaded: boolean; hasManifestTextures: boolean }> {
  const resolvedManifest = toSameOriginUrl(manifestUrl, baseHref);
  if (!resolvedManifest) return { version: null, urls: [], loaded: false, hasManifestTextures: false };
  try {
    const res = await fetch(resolvedManifest, { signal, credentials: 'same-origin', cache: 'no-cache' });
    if (!res.ok) return { version: null, urls: [], loaded: false, hasManifestTextures: false };
    const data = (await res.json()) as unknown;
    const obj = data && typeof data === 'object' ? (data as { version?: unknown; assets?: unknown; desktopAssets?: unknown; mobileAssets?: unknown }) : null;
    const version = obj && typeof obj.version === 'string' ? obj.version : null;
    const preferMobile = isCompactOfflineClient();
    const list = Array.isArray(data)
      ? data
      : preferMobile && obj && Array.isArray(obj.mobileAssets)
        ? obj.mobileAssets
        : obj && Array.isArray(obj.desktopAssets)
          ? obj.desktopAssets
          : obj && Array.isArray(obj.assets)
            ? obj.assets
            : [];
    const out: string[] = [];
    let hasManifestTextures = false;
    for (const item of list) {
      if (typeof item !== 'string') continue;
      const u = toSameOriginUrl(item, baseHref);
      if (u) {
        out.push(u);
        if (item.includes('textures/')) hasManifestTextures = true;
      }
    }
    return { version, urls: out, loaded: true, hasManifestTextures };
  } catch {
    return { version: null, urls: [], loaded: false, hasManifestTextures: false };
  }
}

/**
 * Discover all core app shell files, scripts, stylesheets, fonts, textures, icons,
 * and build-generated manifest entries to prepare for offline classroom playback.
 */
export async function discoverClassroomAssets(
  options: Pick<OfflinePrecacheOptions, 'extraUrls' | 'manifestUrl' | 'includeModernJerusalem' | 'signal'> = {},
): Promise<string[]> {
  const discovered = await discoverClassroomAssetsWithMeta(options);
  return discovered.urls;
}

async function discoverClassroomAssetsWithMeta(
  options: Pick<OfflinePrecacheOptions, 'extraUrls' | 'manifestUrl' | 'includeModernJerusalem' | 'signal'> = {},
): Promise<{ urls: string[]; manifestVersion: string | null }> {
  const baseHref = getBaseUrl();
  const seen = new Set<string>();
  const ordered: string[] = [];
  let manifestVersion: string | null = null;

  const add = (raw: string): void => {
    const resolved = toSameOriginUrl(raw, baseHref);
    if (!resolved || seen.has(resolved)) return;
    seen.add(resolved);
    ordered.push(resolved);
  };

  // 1. Core app shell & PWA manifest
  add('./');
  add('manifest.webmanifest');
  if (typeof window !== 'undefined') {
    const currentPage = toSameOriginUrl(window.location.pathname, window.location.origin);
    if (currentPage) add(currentPage);
  }

  // 2. Active DOM scripts, stylesheets, preloads, and already-loaded chunks
  for (const url of collectDomAndPerformanceAssets(baseHref)) {
    add(url);
  }

  // 3. Bundled @fontsource-variable woff2 faces referenced by stylesheets
  for (const fontUrl of collectCssFontUrls(baseHref)) {
    add(fontUrl);
  }

  // 4. Tier-matched build manifest (audio, GLB models, lazy chunks, and mobile/desktop textures)
  const includeModern = options.includeModernJerusalem !== false;
  const manifestUrl = options.manifestUrl ?? DEFAULT_OFFLINE_MANIFEST_URL;
  const manifest = manifestUrl
    ? await fetchManifestData(manifestUrl, baseHref, options.signal)
    : { version: null, urls: [], loaded: false, hasManifestTextures: false };
  manifestVersion = manifest.version;
  for (const url of manifest.urls) {
    if (!includeModern && (url.includes('jerusalem-aerial-') || url.includes('har-habayis-today-aerial') || url.includes('jerusalem-3d-buildings.bin') || url.includes('jerusalem-modern/'))) {
      continue;
    }
    add(url);
  }

  // 5. Core icons, textures (skip duplicate full-res textures when manifest already supplied tier-matched ones), and optional Modern Jerusalem data pack
  for (const rel of CORE_ICON_ASSETS) add(rel);

  if (!manifest.hasManifestTextures) {
    for (const rel of CORE_TEXTURE_ASSETS) {
      if (!includeModern && (rel.includes('jerusalem-aerial-') || rel.includes('har-habayis-today-aerial'))) {
        continue;
      }
      add(rel);
    }
  }

  if (includeModern) {
    for (const rel of CORE_DATA_ASSETS) add(rel);
  }

  // 6. Caller-provided extras
  if (options.extraUrls) {
    for (const extra of options.extraUrls) add(extra);
  }

  return { urls: ordered, manifestVersion };
}

// ---------------------------------------------------------------------------
// Pre-Cache Runner (Controlled Concurrency + AbortSignal + Progress)
// ---------------------------------------------------------------------------

async function fetchWithAbortAndTimeout(url: string, signal?: AbortSignal): Promise<Response> {
  const controller = new AbortController();
  const onParentAbort = (): void => controller.abort();
  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener('abort', onParentAbort, { once: true });
    }
  }
  const timer = globalThis.setTimeout(() => controller.abort(), DEFAULT_FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-cache',
      signal: controller.signal,
    });
  } finally {
    globalThis.clearTimeout(timer);
    signal?.removeEventListener('abort', onParentAbort);
  }
}

// Keep in sync with public/sw.js. An extension that is not listed is not stored.
const ASSET_CONTENT_TYPES: Readonly<Record<string, RegExp>> = {
  js: /^(?:text|application)\/(?:x-)?javascript$/,
  mjs: /^(?:text|application)\/(?:x-)?javascript$/,
  css: /^text\/css$/,
  woff2: /^(?:font\/woff2|application\/(?:x-)?font-woff2)$/,
  webp: /^image\/webp$/,
  ktx2: /^(?:image\/ktx2|application\/octet-stream)$/,
  png: /^image\/png$/,
  svg: /^image\/svg\+xml$/,
  mp3: /^audio\/mpeg$/,
  glb: /^(?:model\/gltf-binary|application\/octet-stream)$/,
  json: /^application\/json$/,
  bin: /^application\/octet-stream$/,
  wasm: /^application\/wasm$/,
  webmanifest: /^application\/(?:manifest\+)?json$/,
};

/**
 * True when `response` is what `url` should hold. A redirect, or the HTML block page of a school
 * filter in place of a script, image or data file, must not enter the classroom pack.
 */
async function isExpectedResponse(url: string, response: Response): Promise<boolean> {
  if (response.status !== 200 || response.type !== 'basic' || response.redirected) return false;
  const mediaType = (response.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
  const { pathname } = new URL(url);
  const extension = /\.([a-z0-9]+)$/i.exec(pathname)?.[1]?.toLowerCase();
  if (extension && extension !== 'html') return ASSET_CONTENT_TYPES[extension]?.test(mediaType) ?? false;
  // A page: only the app itself is stored.
  if (mediaType !== 'text/html') return false;
  const html = await response.clone().text();
  return /\bid=["']?app\b/.test(html) && /\bid=["']?loader\b/.test(html);
}

async function estimateResponseBytes(response: Response): Promise<number> {
  const header = response.headers.get('content-length');
  if (header) {
    const parsed = Number.parseInt(header, 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  try {
    const blob = await response.clone().blob();
    return blob.size;
  } catch {
    return 0;
  }
}

/**
 * Fetch and store all discovered classroom assets in `caches.open(OFFLINE_CACHE_NAME)`
 * using controlled concurrency (default 4) with live progress and AbortSignal support.
 */
export async function precacheForOfflineClassroom(
  options: OfflinePrecacheOptions = {},
): Promise<OfflinePrecacheResult> {
  if (!isCacheStorageSupported()) {
    return {
      supported: false,
      cachedCount: 0,
      failedCount: 0,
      total: 0,
      bytesEstimate: 0,
      lastCachedIso: null,
      aborted: false,
    };
  }

  const signal = options.signal;
  const concurrency = Math.max(1, Math.min(8, Math.floor(options.concurrency ?? DEFAULT_CONCURRENCY)));
  const { urls, manifestVersion } = await discoverClassroomAssetsWithMeta({
    extraUrls: options.extraUrls,
    manifestUrl: options.manifestUrl,
    includeModernJerusalem: options.includeModernJerusalem,
    signal,
  });

  if (signal?.aborted) {
    return {
      supported: true,
      cachedCount: 0,
      failedCount: 0,
      total: urls.length,
      bytesEstimate: 0,
      lastCachedIso: null,
      aborted: true,
    };
  }

  const cache = await window.caches.open(OFFLINE_CACHE_NAME);
  let nextIndex = 0;
  let completed = 0;
  let cachedCount = 0;
  let failedCount = 0;
  let bytesEstimate = 0;

  options.onProgress?.({
    completed: 0,
    total: urls.length,
    currentUrl: urls[0] ?? '',
    bytesEstimate: 0,
    failedCount: 0,
  });

  const worker = async (): Promise<void> => {
    while (nextIndex < urls.length) {
      if (signal?.aborted) return;
      const idx = nextIndex;
      nextIndex += 1;
      const url = urls[idx]!;
      try {
        const res = await fetchWithAbortAndTimeout(url, signal);
        if (signal?.aborted) return;
        if (await isExpectedResponse(url, res)) {
          const bytes = await estimateResponseBytes(res);
          await cache.put(url, res);
          cachedCount += 1;
          bytesEstimate += bytes;
        } else {
          failedCount += 1;
          // Keep a good older copy, but drop one that an earlier version stored without this check.
          const old = await cache.match(url);
          if (old && !(await isExpectedResponse(url, old))) await cache.delete(url);
        }
      } catch {
        if (signal?.aborted) return;
        failedCount += 1;
      }
      completed += 1;
      options.onProgress?.({
        completed,
        total: urls.length,
        currentUrl: url,
        bytesEstimate,
        failedCount,
      });
    }
  };

  const workerCount = Math.min(concurrency, Math.max(1, urls.length));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  const aborted = Boolean(signal?.aborted);
  const expectedSet = new Set(urls);
  let lastCachedIso: string | null = readStoredCacheMeta().lastCachedIso;
  if (!aborted && failedCount === 0 && cachedCount > 0) {
    // Prune obsolete entries from previous builds once the complete new pack is stored.
    const existingKeys = await cache.keys();
    await Promise.all(
      existingKeys
        .filter((req) => !expectedSet.has(req.url))
        .map((req) => cache.delete(req)),
    );
  }
  if (!aborted && cachedCount > 0) {
    lastCachedIso = new Date().toISOString();
    writeStoredCacheMeta({
      cachedCount,
      expectedCount: urls.length,
      expectedUrls: urls,
      manifestVersion,
      lastCachedIso,
      bytesEstimate,
    });
  } else if (cachedCount > 0) {
    // Preserve partial progress count cleanly even if cancelled mid-way.
    const existingKeys = await cache.keys();
    writeStoredCacheMeta({
      cachedCount: existingKeys.length,
      expectedCount: urls.length,
      expectedUrls: urls,
      manifestVersion,
      lastCachedIso,
      bytesEstimate,
    });
  }

  return {
    supported: true,
    cachedCount,
    failedCount,
    total: urls.length,
    bytesEstimate,
    lastCachedIso,
    aborted,
  };
}

// ---------------------------------------------------------------------------
// Cache Status & Cleanup
// ---------------------------------------------------------------------------

/** Inspect the live Cache Storage completeness against the build manifest and last pre-cache metadata. */
export async function getOfflineCacheStatus(options: { manifestUrl?: string } = {}): Promise<OfflineCacheStatus> {
  const supported = isCacheStorageSupported();
  const meta = readStoredCacheMeta();
  const swActive = Boolean(
    typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      navigator.serviceWorker?.controller,
  );

  if (!supported) {
    return {
      supported: false,
      cachedCount: 0,
      expectedCount: 0,
      missingCount: 0,
      stale: false,
      lastCachedIso: null,
      bytesEstimate: 0,
      ready: false,
      swActive,
    };
  }

  try {
    const hasCache = await window.caches.has(OFFLINE_CACHE_NAME);
    if (!hasCache) {
      return {
        supported: true,
        cachedCount: 0,
        expectedCount: meta.expectedCount,
        missingCount: meta.expectedCount,
        stale: false,
        lastCachedIso: null,
        bytesEstimate: 0,
        ready: false,
        swActive,
      };
    }
    const cache = await window.caches.open(OFFLINE_CACHE_NAME);
    const keys = await cache.keys();
    const cachedSet = new Set(keys.map((req) => req.url));
    const cachedCount = keys.length;

    const baseHref = getBaseUrl();
    const manifestUrl = options.manifestUrl ?? DEFAULT_OFFLINE_MANIFEST_URL;
    const liveManifest = manifestUrl ? await fetchManifestData(manifestUrl, baseHref) : { version: null, urls: [], loaded: false };
    const expectedUrls = liveManifest.loaded && liveManifest.urls.length > 0
      ? [...new Set(liveManifest.urls)]
      : meta.expectedUrls;
    const expectedCount = expectedUrls.length > 0 ? expectedUrls.length : meta.expectedCount;
    let missingCount = 0;
    if (expectedUrls.length > 0) {
      for (const u of expectedUrls) {
        if (!cachedSet.has(u)) missingCount += 1;
      }
    } else if (expectedCount > cachedCount) {
      missingCount = expectedCount - cachedCount;
    }
    const versionMismatch = Boolean(liveManifest.loaded && liveManifest.version && meta.manifestVersion && liveManifest.version !== meta.manifestVersion);
    const stale = versionMismatch || (expectedCount > 0 && missingCount > 0);
    const ready = expectedCount > 0 && cachedCount >= expectedCount && missingCount === 0 && !stale;

    return {
      supported: true,
      cachedCount,
      expectedCount,
      missingCount,
      stale,
      lastCachedIso: cachedCount > 0 ? meta.lastCachedIso : null,
      bytesEstimate: cachedCount > 0 ? meta.bytesEstimate : 0,
      ready,
      swActive,
    };
  } catch {
    const stale = meta.expectedCount > 0 && meta.cachedCount < meta.expectedCount;
    return {
      supported: true,
      cachedCount: meta.cachedCount,
      expectedCount: meta.expectedCount,
      missingCount: Math.max(0, meta.expectedCount - meta.cachedCount),
      stale,
      lastCachedIso: meta.lastCachedIso,
      bytesEstimate: meta.bytesEstimate,
      ready: meta.expectedCount > 0 && meta.cachedCount >= meta.expectedCount && !stale,
      swActive,
    };
  }
}

/** Delete the classroom pack and the service worker's shell caches, and clear the stored metadata. */
export async function clearOfflineCache(): Promise<void> {
  if (isCacheStorageSupported()) {
    try {
      const names = await window.caches.keys();
      await Promise.all(
        names.filter((name) => name === OFFLINE_CACHE_NAME || SHELL_CACHE_RE.test(name)).map((name) => window.caches.delete(name)),
      );
    } catch {
      // Ignore cache deletion failures cleanly.
    }
  }
  const storage = safeStorage();
  if (storage) {
    try {
      storage.removeItem(OFFLINE_CACHE_META_KEY);
    } catch {
      // Ignore storage errors.
    }
  }
}

// ---------------------------------------------------------------------------
// Filtered / Offline Network Detection (for jerusalemCity.ts procedural fallback)
// ---------------------------------------------------------------------------

/** Record that an external map/aerial tile request failed (e.g. kosher/school filter). */
export function recordExternalTileFailure(detail?: string): void {
  const prev = readStoredFilteredState();
  writeStoredFilteredState({
    ...prev,
    lastFailureIso: new Date().toISOString(),
    lastFailureDetail: detail,
  });
}

/** Clear any recorded external tile failure flag (e.g. after tiles load cleanly). */
export function clearExternalTileFailure(): void {
  const prev = readStoredFilteredState();
  writeStoredFilteredState({
    ...prev,
    lastFailureIso: null,
    lastFailureDetail: undefined,
  });
}

/** Explicitly enable or disable Filtered Classroom / Procedural Terrain mode. */
export function setFilteredNetworkMode(enabled: boolean): void {
  const prev = readStoredFilteredState();
  writeStoredFilteredState({
    ...prev,
    manualOverride: enabled,
    ...(enabled ? {} : { lastFailureIso: null, lastFailureDetail: undefined }),
  });
}

/**
 * Detect whether the device is offline or behind a filtered classroom network
 * so `jerusalemCity.ts` can fall back cleanly to procedural Jerusalem hills.
 */
export function detectFilteredOrOfflineNetwork(): FilteredNetworkStatus {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const stored = readStoredFilteredState();
  const manualOverride = stored.manualOverride === true;

  let recentTileFailure = false;
  if (stored.lastFailureIso) {
    const parsedTime = Date.parse(stored.lastFailureIso);
    if (Number.isFinite(parsedTime) && Date.now() - parsedTime < FILTERED_FLAG_TTL_MS) {
      recentTileFailure = true;
    }
  }

  const filtered = manualOverride || recentTileFailure;
  const shouldUseProceduralFallback = offline || filtered;

  let reason: FilteredNetworkReason = 'online';
  if (offline) reason = 'offline';
  else if (manualOverride) reason = 'manual_override';
  else if (recentTileFailure) reason = 'filtered_tile_failure';

  return {
    offline,
    filtered,
    manualOverride,
    shouldUseProceduralFallback,
    lastExternalFailureIso: stored.lastFailureIso,
    reason,
  };
}
