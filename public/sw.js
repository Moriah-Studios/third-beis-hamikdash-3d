// Service Worker for The Third Beis HaMikdash 3D PWA.
// Zero-dependency, Cloudflare-deploy-safe caching:
//   - Never intercepts non-GET, cross-origin, or /api/* requests.
//   - Navigations to the app ('/' or '/index.html'): network-first (with timeout) -> offline
//     fallback to cached '/'. Other pages (such as /LICENSE, /terms, /privacy) go straight to the network.
//   - Hashed /assets/*: cache-first without background revalidation, in IMMUTABLE_CACHE_NAME. That cache
//     survives CACHE_NAME bumps, so a deploy downloads only the bundles whose hash changed.
//   - Versioned /textures/*, /models/*, /data/*, /basis/*: cache-first without background revalidation
//     (CACHE_NAME version bumps purge stale caches on activate). A miss for /textures/*, /models/* or
//     /basis/* skips the browser's HTTP cache, which may hold a replaced file for 7 days.
//   - /manifest.webmanifest: cache-first with background refresh.
//   - A response is stored only when it is what was asked for. The block page of a school
//     filter or a captive portal (a redirect, or HTML in place of an asset) is never stored.

const CACHE_NAME = 'mikdash-v141';
// Content-hashed /assets/* only. Leave this version alone on a normal deploy; bump it only to discard every stored bundle.
const IMMUTABLE_CACHE_NAME = 'mikdash-immutable-v1';
// Above this count, activate removes the oldest bundles that neither the new nor the previous deploy lists.
const MAX_IMMUTABLE_ENTRIES = 160;
const IS_LEGACY_HOST = self.location.hostname === 'mikdash.farbreng.org';
// Keep in sync with engine/offlineCache.ts. The classroom pack survives shell updates until its own version bumps.
const OFFLINE_CACHE_NAME = 'mikdash-classroom-offline-v2';
const NAV_TIMEOUT_MS = 4500;
const APP_SHELL_URL = '/';
const OFFLINE_MANIFEST_URL = '/offline-manifest.json';
const PRECACHE_ASSET_URLS = [
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  // Lists every bundle of this deploy. Stored at install so that activate can prune without the network.
  OFFLINE_MANIFEST_URL,
];

// Keep in sync with engine/offlineCache.ts. An extension that is not listed is not stored.
const ASSET_CONTENT_TYPES = {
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

function isImmutableAsset(pathname) {
  return pathname.startsWith('/assets/');
}

function isStaticResource(pathname) {
  return (
    pathname.startsWith('/textures/') ||
    pathname.startsWith('/models/') ||
    pathname.startsWith('/audio/') ||
    pathname.startsWith('/icons/') ||
    pathname.startsWith('/data/') ||
    pathname.startsWith('/basis/') ||
    pathname === '/offline-manifest.json' ||
    pathname === '/manifest.webmanifest'
  );
}

/** Version-pinned by CACHE_NAME; skip background revalidation to avoid 50+ redundant repeat-visit fetches. */
function shouldRevalidateStaticResource(pathname) {
  return pathname === '/manifest.webmanifest';
}

/** Files that keep their name when they are replaced, so the browser's HTTP cache may hold an older one (`_headers` allows 7 days). */
function mayBeStaleInHttpCache(pathname) {
  return pathname.startsWith('/textures/') || pathname.startsWith('/models/') || pathname.startsWith('/basis/');
}

function isAppShellPath(pathname) {
  return pathname === '/' || pathname === '/index.html';
}

function mediaType(response) {
  return (response.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
}

/** A full answer from this site itself: not redirected, not opaque, not an error page. */
function isDirectResponse(response) {
  return Boolean(response && response.status === 200 && response.type === 'basic' && !response.redirected);
}

function hasExpectedAssetType(url, response) {
  const extension = /\.([a-z0-9]+)$/i.exec(new URL(url, self.location.origin).pathname);
  const expected = extension && ASSET_CONTENT_TYPES[extension[1].toLowerCase()];
  return Boolean(expected && expected.test(mediaType(response)));
}

function isCacheableAsset(url, response) {
  return isDirectResponse(response) && hasExpectedAssetType(url, response);
}

/** True when the response is this app's own page. Reads the body, so pass a clone. */
async function isAppShell(response) {
  if (!isDirectResponse(response) || mediaType(response) !== 'text/html') return false;
  const html = await response.text();
  return /\bid=["']?app\b/.test(html) && /\bid=["']?loader\b/.test(html);
}

async function storeAppShell(cache, response) {
  if (!(await isAppShell(response.clone()))) return false;
  await cache.put(APP_SHELL_URL, response);
  return true;
}

async function fetchWithTimeout(request, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(request, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** The classroom pack of an earlier version was not checked when it was stored, so it is checked here. */
async function matchAsset(cache, request) {
  const url = typeof request === 'string' ? request : request.url;
  for (const find of [() => cache.match(request), () => caches.match(request, { cacheName: OFFLINE_CACHE_NAME })]) {
    const hit = await find();
    if (hit && hasExpectedAssetType(url, hit)) return hit;
  }
  return undefined;
}

async function matchAppShell(cache) {
  for (const find of [() => cache.match(APP_SHELL_URL), () => caches.match(APP_SHELL_URL, { cacheName: OFFLINE_CACHE_NAME })]) {
    const hit = await find();
    if (hit && (await isAppShell(hit.clone()))) return hit;
  }
  return undefined;
}

async function handleAppNavigation(request, event) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const freshReq = new Request(request.url, { cache: 'reload' });
    const response = await fetchWithTimeout(freshReq, NAV_TIMEOUT_MS);
    // Keep '/' fresh so offline launches (including query-param shortcuts) get the latest HTML.
    event.waitUntil(storeAppShell(cache, response.clone()).catch(() => false));
    return response;
  } catch {
    const fallback = await matchAppShell(cache);
    if (fallback) return fallback;
    return new Response('Offline — reconnect to load The Third Beis HaMikdash 3D.', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

/**
 * Fetch an asset that this version's cache does not hold yet. A copy in the browser's HTTP cache may be from before the
 * version bump, so it is bypassed once; later requests hit the versioned cache. If the network fails, that copy is still
 * better than nothing, but it is marked not to be stored: it would then stay until the next version.
 */
async function fetchMissing(request) {
  if (!mayBeStaleInHttpCache(new URL(request.url).pathname)) return { response: await fetch(request), store: true };
  try {
    return { response: await fetch(new Request(request, { cache: 'reload' })), store: true };
  } catch {
    return { response: await fetch(request), store: false };
  }
}

async function handleCacheFirst(request, event, revalidateInBackground, cacheName = CACHE_NAME) {
  const cache = await caches.open(cacheName);
  const forceNetwork = request.cache === 'no-cache' || request.cache === 'reload';

  if (forceNetwork) {
    try {
      const fresh = await fetch(request);
      if (isCacheableAsset(request.url, fresh)) {
        const shellCopy = fresh.clone();
        const offlineCopy = fresh.clone();
        event.waitUntil(
          cache.put(request, shellCopy)
            .then(async () => {
              if (await caches.has(OFFLINE_CACHE_NAME)) {
                const offlineCache = await caches.open(OFFLINE_CACHE_NAME);
                if (await offlineCache.match(request)) {
                  await offlineCache.put(request, offlineCopy);
                }
              }
            })
            .catch(() => undefined),
        );
      }
      return fresh;
    } catch {
      const fallback = await matchAsset(cache, request);
      if (fallback) return fallback;
      throw new TypeError('Offline and no cached copy available.');
    }
  }

  const cached = await matchAsset(cache, request);

  if (cached) {
    if (revalidateInBackground) {
      const refresh = fetch(request)
        .then((fresh) => (isCacheableAsset(request.url, fresh) ? cache.put(request, fresh) : undefined))
        .catch(() => undefined);
      event.waitUntil(refresh);
    }
    return cached;
  }

  const { response, store } = await fetchMissing(request);
  if (store && isCacheableAsset(request.url, response)) {
    event.waitUntil(cache.put(request, response.clone()).catch(() => undefined));
  }
  return response;
}

/** The list of this deploy comes from the network. Offline, use the copy that `precache` stored in this version's cache. */
async function handleOfflineManifest(request) {
  try {
    return await fetch(new Request(request.url, { cache: 'no-cache' }));
  } catch {
    const stored = await matchAsset(await caches.open(CACHE_NAME), OFFLINE_MANIFEST_URL);
    return stored ?? new Response('{}', { status: 503, headers: { 'Content-Type': 'application/json' } });
  }
}

async function precache() {
  const cache = await caches.open(CACHE_NAME);
  // Without the real app page there is nothing to open offline. Fail, and let the browser try again later.
  if (!(await storeAppShell(cache, await fetch(new Request(APP_SHELL_URL, { cache: 'no-cache' }))))) throw new Error('The app page could not be verified.');
  await Promise.all(
    PRECACHE_ASSET_URLS.map(async (url) => {
      try {
        const response = await fetch(url);
        if (isCacheableAsset(url, response)) await cache.put(url, response);
      } catch {
        // Optional: it is stored when the page next asks for it.
      }
    }),
  );
}

function isStaleCacheName(key) {
  return (
    (key.startsWith('mikdash-v') && key !== CACHE_NAME) ||
    (key.startsWith('mikdash-immutable-') && key !== IMMUTABLE_CACHE_NAME) ||
    (key.startsWith('mikdash-classroom-offline-') && key !== OFFLINE_CACHE_NAME)
  );
}

/**
 * Paths of the /assets/* bundles named in the page and the offline manifest that the given shell caches hold.
 * It reads caches only: the browser holds back page requests until activate ends, so activate must not wait for the network.
 */
async function collectReferencedAssets(shellCacheNames) {
  const referenced = new Set();
  for (const name of shellCacheNames) {
    const cache = await caches.open(name);
    for (const url of [APP_SHELL_URL, OFFLINE_MANIFEST_URL]) {
      const hit = await cache.match(url);
      if (!hit) continue;
      for (const [assetPath] of (await hit.text()).matchAll(/\bassets\/[^"'\s?#<>()\\]+/g)) referenced.add(`/${assetPath}`);
    }
  }
  return referenced;
}

/** Keep the immutable cache from growing with every deploy. Cache keys come back in the order they were stored, oldest first. */
async function pruneImmutableCache(referenced) {
  const cache = await caches.open(IMMUTABLE_CACHE_NAME);
  const keys = await cache.keys();
  const excess = keys.length - MAX_IMMUTABLE_ENTRIES;
  if (excess <= 0) return;
  const evictable = keys.filter((request) => !referenced.has(new URL(request.url).pathname));
  await Promise.all(evictable.slice(0, excess).map((request) => cache.delete(request)));
}

async function activateNewVersion() {
  const keys = await caches.keys();
  // Read the previous deploy's lists before its cache is deleted: a tab that is still open on it may yet load its lazy
  // bundles, which the server no longer has. If reading fails, skip pruning until the next version.
  const referenced = await collectReferencedAssets(keys.filter((key) => key.startsWith('mikdash-v'))).catch(() => null);
  await Promise.all(keys.filter(isStaleCacheName).map((key) => caches.delete(key)));
  await self.clients.claim();
  if (referenced) await pruneImmutableCache(referenced).catch(() => undefined);
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('install', (event) => {
  // The old origin redirects the app shell, so skip precaching there.
  event.waitUntil(IS_LEGACY_HOST ? self.skipWaiting() : precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  if (IS_LEGACY_HOST) {
    event.waitUntil(
      caches.keys()
        .then((keys) => Promise.all(keys.filter((key) => key.startsWith('mikdash-')).map((key) => caches.delete(key))))
        .finally(() => self.registration.unregister()),
    );
    return;
  }

  event.waitUntil(activateNewVersion());
});

self.addEventListener('fetch', (event) => {
  if (IS_LEGACY_HOST) return;

  const { request } = event;

  if (request.method !== 'GET') return;
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return;
  if (url.pathname === '/auth' || url.pathname.startsWith('/auth/')) return;
  if (url.pathname === '/translate' || url.pathname === '/translate.html' || url.pathname.startsWith('/translate/')) return;
  if (url.pathname === '/admin' || url.pathname === '/admin.html' || url.pathname.startsWith('/admin/')) return;

  if (request.mode === 'navigate') {
    if (isAppShellPath(url.pathname)) event.respondWith(handleAppNavigation(request, event));
    return;
  }

  if (url.pathname === OFFLINE_MANIFEST_URL) {
    event.respondWith(handleOfflineManifest(request));
    return;
  }

  if (isImmutableAsset(url.pathname)) {
    event.respondWith(handleCacheFirst(request, event, false, IMMUTABLE_CACHE_NAME));
    return;
  }

  if (isStaticResource(url.pathname)) {
    event.respondWith(handleCacheFirst(request, event, shouldRevalidateStaticResource(url.pathname)));
  }
});
