// Service Worker for The Third Beis HaMikdash 3D PWA.
// Zero-dependency, Cloudflare-deploy-safe caching:
//   - Never intercepts non-GET, cross-origin, or /api/* requests.
//   - Navigations: network-first (with timeout) -> offline fallback to cached '/'.
//   - Hashed /assets/*: cache-first (immutable content hashes).
//   - /textures/*, /icons/*, /data/*, /manifest.webmanifest: cache-first with background refresh.

const CACHE_NAME = 'mikdash-v3';
// Keep in sync with engine/offlineCache.ts. The classroom pack survives shell updates.
const OFFLINE_CACHE_NAME = 'mikdash-classroom-offline-v1';
const NAV_TIMEOUT_MS = 4500;
const PRECACHE_URLS = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
];

function isImmutableAsset(pathname) {
  return pathname.startsWith('/assets/');
}

function isStaticResource(pathname) {
  return (
    pathname.startsWith('/textures/') ||
    pathname.startsWith('/icons/') ||
    pathname.startsWith('/data/') ||
    pathname === '/manifest.webmanifest'
  );
}

function isCacheableResponse(response) {
  return Boolean(response && response.status === 200 && response.type === 'basic');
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

async function matchAsset(cache, request) {
  return (await cache.match(request)) || caches.match(request, { cacheName: OFFLINE_CACHE_NAME });
}

async function handleNavigation(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetchWithTimeout(request, NAV_TIMEOUT_MS);
    if (isCacheableResponse(response)) {
      // Keep '/' fresh so offline launches (including query-param shortcuts) get the latest HTML.
      await cache.put('/', response.clone());
    }
    return response;
  } catch {
    const fallback = (await matchAsset(cache, '/')) || (await matchAsset(cache, request));
    if (fallback) return fallback;
    return new Response('Offline — reconnect to load The Third Beis HaMikdash 3D.', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

async function handleCacheFirst(request, event, revalidateInBackground) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await matchAsset(cache, request);

  if (cached) {
    if (revalidateInBackground) {
      const refresh = fetch(request)
        .then((fresh) => {
          if (isCacheableResponse(fresh)) {
            return cache.put(request, fresh.clone());
          }
          return undefined;
        })
        .catch(() => undefined);
      event.waitUntil(refresh);
    }
    return cached;
  }

  const response = await fetch(request);
  if (isCacheableResponse(response)) {
    event.waitUntil(cache.put(request, response.clone()));
  }
  return response;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith('mikdash-v') && key !== CACHE_NAME && key !== OFFLINE_CACHE_NAME).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
    return;
  }

  if (isImmutableAsset(url.pathname)) {
    event.respondWith(handleCacheFirst(request, event, false));
    return;
  }

  if (isStaticResource(url.pathname)) {
    event.respondWith(handleCacheFirst(request, event, true));
  }
});
