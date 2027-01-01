import sharp from 'sharp';
import { defineConfig, type Plugin, type UserConfig } from 'vite';
import { CHANGELOG_ENTRIES } from './src/data/changelog';
import { shittahOptionsError } from './worker/accountApi';

/** `CHANGELOG_ENTRIES[0].version` holds the version of the website and of the apps. */
const APP_VERSION = CHANGELOG_ENTRIES[0]?.version ?? '0.0.0';
const buildEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
const APP_COMMIT = (buildEnv?.WORKERS_CI_COMMIT_SHA || buildEnv?.CF_PAGES_COMMIT_SHA || buildEnv?.GITHUB_SHA || '').slice(0, 7);

/**
 * Photographs that phones get in a smaller copy, by the longest side in pixels. `materials/photoTextures.ts` asks for
 * these copies by name (`MOBILE_512_KEYS`, `MOBILE_1024_KEYS`). Keep the lists the same.
 */
const MOBILE_TEXTURES: readonly { label: string; size: number; linear?: boolean; names: readonly string[] }[] = [
  {
    label: 'opening surfaces', size: 512, names: [
      'jerusalem-limestone-ashlar', 'courtyard-pavement', 'jerusalem-marble-wave', 'altar-whitewash', 'lebanon-cedar',
      'tashbetz-linen', 'gold-cheruvim-relief-v4', 'paroches-lion-v4', 'paroches-eagle-v4',
      'kotel-stones', 'stone-micro-detail', 'beaten-gold-detail',
      'avnei-shish-marble', 'avnei-kachal-marble', 'avnei-marmora-marble', 'corinthian-bronze-patina', 'skin-micro-detail', 'woven-cloth-detail',
    ],
  },
  {
    label: 'baked PBR surface maps', size: 512, linear: true, names: [
      'jerusalem-limestone-ashlar-normal', 'jerusalem-limestone-ashlar-ormh',
      'courtyard-pavement-normal', 'courtyard-pavement-ormh',
      'gold-cheruvim-relief-v4-normal', 'gold-cheruvim-relief-v4-ormh',
      'altar-whitewash-normal', 'altar-whitewash-ormh',
      'jerusalem-marble-wave-normal', 'jerusalem-marble-wave-ormh',
      'avnei-shish-marble-normal', 'avnei-shish-marble-ormh',
      'avnei-kachal-marble-normal', 'avnei-kachal-marble-ormh',
      'avnei-marmora-marble-normal', 'avnei-marmora-marble-ormh',
      'corinthian-bronze-patina-normal', 'corinthian-bronze-patina-ormh',
      'lebanon-cedar-normal', 'lebanon-cedar-ormh',
      'paroches-lion-v4-normal', 'paroches-lion-v4-ormh',
      'paroches-eagle-v4-normal', 'paroches-eagle-v4-ormh',
      'choshen-breastplate-normal', 'choshen-breastplate-ormh',
      'jerusalem-erosion-mask',
    ],
  },
  { label: 'faces and Choshen', size: 512, names: ['choshen-breastplate', 'kohen-face-skin', 'kohen-gadol-face-skin', 'kohen-young-face-skin', 'face-elder-sage', 'face-sephardi-man', 'face-woman-modest', 'face-ashkenazi-man', 'face-ethiopian-teimani-man'] },
  {
    label: 'hemi-octahedral impostors', size: 256, names: [
      'impostors/judean_olive-albedo', 'impostors/judean_olive_gnarled-albedo',
      'impostors/judean_cypress-albedo', 'impostors/judean_date_palm-albedo',
      'impostors/judean_karst_scarp-albedo', 'impostors/judean_maquis_scrub-albedo',
      'impostors/judean_outcrop_crag-albedo',
    ],
  },
  { label: 'aerials', size: 1024, names: ['jerusalem-aerial-near', 'jerusalem-aerial-wide'] },
];

/** Write `<name>-512.webp` and `<name>-1024.webp` into `textures/` of the build. Nothing is added to `public/`. */
function mobileTextures(): Plugin {
  let publicDir = '';
  return {
    name: 'mobile-textures',
    apply: 'build',
    configResolved(config) { publicDir = config.publicDir; },
    async generateBundle() {
      const kB = (bytes: number): string => `${(bytes / 1000).toFixed(1)} kB`;
      let total = 0;
      for (const { label, size, linear, names } of MOBILE_TEXTURES) {
        const sizes = await Promise.all(names.map(async (name) => {
          const original = await this.fs.readFile(`${publicDir}/textures/${name}.webp`);
          const { data, info } = await sharp(original)
            .resize(size, size, { fit: 'inside', withoutEnlargement: true })
            .webp(linear ? { quality: 78, alphaQuality: 78, smartSubsample: false, effort: 6 } : { quality: 82 })
            .toBuffer({ resolveWithObject: true });
          if (Math.max(info.width, info.height) > size || data.byteLength >= original.byteLength) {
            this.error(`${name}-${size}.webp is not smaller than its original`);
          }
          this.emitFile({ type: 'asset', fileName: `textures/${name}-${size}.webp`, source: data });
          return [original.byteLength, data.byteLength] as const;
        }));
        const [before, after] = sizes.reduce(([a, b], [x, y]) => [a + x, b + y], [0, 0]);
        total += before - after;
        this.info(`${label}: ${kB(before)} -> ${kB(after)}, saves ${kB(before - after)} (${before - after} bytes)`);
      }
      this.info(`phones download ${kB(total)} less in all (${total} bytes)`);
    },
  };
}

/** Files that the page loads while it runs. The bundles of web workers reach the build as `.js` assets, not as chunks. */
const RUNTIME_FILE = /\.(?:m?js|wasm|css|woff2?|webp|ktx2|png|svg|mp3|glb|bin|webmanifest)$/i;

async function collectPublicAssets(
  fsApi: { readdir(path: string): Promise<string[]>; stat(path: string): Promise<{ isDirectory(): boolean }> },
  dir: string,
  prefix = '',
): Promise<string[]> {
  const out: string[] = [];
  let names: string[];
  try {
    names = await fsApi.readdir(dir);
  } catch {
    return out;
  }
  for (const name of names) {
    if (name.startsWith('.')) continue;
    const rel = prefix ? `${prefix}/${name}` : name;
    const full = `${dir}/${name}`;
    try {
      const st = await fsApi.stat(full);
      if (st.isDirectory()) out.push(...(await collectPublicAssets(fsApi, full, rel)));
      else if (RUNTIME_FILE.test(name) || /^audio\/voices\/.+\/manifest\.json$/.test(rel)) out.push(rel);
    } catch {
      // Skip unreadable entries.
    }
  }
  return out;
}

const LANDING_FONT_DIR = 'fonts/';
/** The fonts of `worker/seoPages.ts`. The Worker cannot know the hashed names of the bundle, so these files keep fixed names. */
const LANDING_FONTS = ['cormorant-garamond-latin', 'cormorant-garamond-cyrillic', 'frank-ruhl-libre-hebrew', 'frank-ruhl-libre-latin'] as const;

function landingFonts(): Plugin {
  let root = '';
  return {
    name: 'landing-fonts',
    apply: 'build',
    configResolved(config) { root = config.root; },
    async generateBundle() {
      for (const name of LANDING_FONTS) {
        const family = name.slice(0, name.lastIndexOf('-'));
        const source = await this.fs.readFile(`${root}/node_modules/@fontsource-variable/${family}/files/${name}-wght-normal.woff2`);
        this.emitFile({ type: 'asset', fileName: `${LANDING_FONT_DIR}${name}.woff2`, source });
      }
    },
  };
}

/**
 * Emit `offline-manifest.json` listing all main runtime chunks, workers, tier-matched mobile/desktop textures & models, and public classroom assets.
 * It must run after every other plugin: late in `generateBundle`, Vite removes the chunks that held only CSS and the entry chunks
 * that held only imports (index.html takes those over). A list made before that names files that do not exist.
 * `scripts/check-dist.mjs` compares the list with `dist/`.
 */
function offlineManifest(): Plugin {
  let publicDir = '';
  return {
    name: 'offline-manifest',
    apply: 'build',
    enforce: 'post',
    configResolved(config) { publicDir = config.publicDir; },
    generateBundle: { order: 'post', async handler(_options, bundle) {
      const shared = new Set<string>(['./', 'manifest.webmanifest']);
      const emittedMobileTex = new Map<string, string>();
      const translateOnly = new Set<string>();
      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type === 'chunk' && item.isEntry && (item.name === 'translate' || item.name === 'admin')) {
          translateOnly.add(fileName);
        }
      }
      for (const [fileName, item] of Object.entries(bundle)) {
        if (fileName.startsWith(LANDING_FONT_DIR) || fileName.endsWith('.map') || fileName === 'translate.html' || fileName === 'admin.html' || fileName === 'offline-manifest.json') continue;
        if (translateOnly.has(fileName) || /(?:^|\/)(?:translate|review|admin|visitorAnalytics)(?:[-./]|$)/i.test(fileName)) continue;
        if (fileName.startsWith('textures/') && /-(?:256|512|1024)\.webp$/i.test(fileName)) {
          emittedMobileTex.set(fileName.replace(/-(?:256|512|1024)\.webp$/i, '.webp'), fileName);
          continue;
        }
        if (item.type === 'chunk' || RUNTIME_FILE.test(fileName)) {
          shared.add(fileName);
        }
      }
      for (const subdir of ['icons', 'audio', 'data', 'basis']) {
        for (const rel of await collectPublicAssets(this.fs, `${publicDir}/${subdir}`, subdir)) {
          // Streamed on-demand Full Modern Jerusalem spatial chunks (107 files, 3.7 MB) stay out of core offline precache.
          if (rel.startsWith('data/jerusalem-modern/')) continue;
          shared.add(rel);
        }
      }
      // The liquid blood of the Korbanos is the same for every device.
      for (const rel of await collectPublicAssets(this.fs, `${publicDir}/models/fluid`, 'models/fluid')) shared.add(rel);
      // The offline pack includes WebP fallbacks for every KTX2 texture. Store just one format.
      const desktopTex = (await collectPublicAssets(this.fs, `${publicDir}/textures`, 'textures')).filter((rel) => !rel.endsWith('.ktx2'));
      const mobileTex = desktopTex.map((rel) => emittedMobileTex.get(rel) ?? rel);
      const hdModels = await collectPublicAssets(this.fs, `${publicDir}/models/hd`, 'models/hd');
      const liteModels = await collectPublicAssets(this.fs, `${publicDir}/models/lite`, 'models/lite');
      const desktopAssets = [...new Set([...shared, ...desktopTex, ...hdModels])].sort();
      const mobileAssets = [...new Set([...shared, ...mobileTex, ...(liteModels.length ? liteModels : hdModels)])].sort();
      const hashBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(desktopAssets.join('\n')));
      const digest = [...new Uint8Array(hashBuf)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 8);
      const version = `${APP_VERSION}-${APP_COMMIT || digest}`;
      this.emitFile({
        type: 'asset',
        fileName: 'offline-manifest.json',
        source: JSON.stringify({ version, assets: desktopAssets, desktopAssets, mobileAssets }, null, 2),
      });
    } },
  };
}

/**
 * Modules that only validate Torah source IDs (`Object.hasOwn(SOURCE_MAP, id)`) are redirected to the slim `sourcesIndex.ts`
 * catalog at build time so the ~346 KB English prose module (`sources.ts`) loads on demand. The modules of the start use
 * `sourceIds.ts`, which has the ids alone.
 */
const ID_ONLY_SOURCE_IMPORTERS = [
  '/src/engine/assetLibrary.ts',
  '/src/builders/harHabayisLife.ts',
] as const;

function deferSourcesIndex(): Plugin {
  let indexPath = '';
  return {
    name: 'defer-sources-index',
    apply: 'build',
    enforce: 'pre',
    configResolved(config) {
      indexPath = `${config.root.replace(/\\/g, '/')}/src/data/sourcesIndex.ts`;
    },
    resolveId(source, importer) {
      if (!importer) return null;
      if (source !== '../data/sources' && source !== './data/sources') return null;
      const norm = importer.replace(/\\/g, '/');
      if (ID_ONLY_SOURCE_IMPORTERS.some((suffix) => norm.endsWith(suffix))) return indexPath;
      return null;
    },
  };
}

interface DevRequest {
  url?: string;
  method?: string;
  on(event: 'data', listener: (chunk: Uint8Array) => void): void;
  on(event: 'end', listener: () => void): void;
}

/**
 * Dev-only middleware for `/translate` and optional in-memory `/translate/api/*` when `REVIEW_DEV_EMAIL` is set.
 * Supports `REVIEW_DEV_ADMIN=1` and `REVIEW_DEV_LANGS=fr,he`. Never active in production builds (`apply: 'serve'`).
 */
function reviewDevRoute(): Plugin {
  const allLangs = ['he', 'yi', 'fr', 'ru', 'es', 'en'];
  const devBatches: Array<Record<string, unknown>> = [];
  const devReviewers = new Map<string, string[]>();
  const devTours = new Map<string, Record<string, unknown>>();
  const devBookmarks = new Map<string, Record<string, unknown>>();
  const devPresets = new Map<string, Record<string, unknown>>();
  let devPassport: Record<string, unknown> = {};
  let devPrefs: Record<string, unknown> = {};
  let devDisplayName = '';
  let devEmailVerified = true;
  let devMarketingOptIn = true;
  let devSignedInOverride: boolean | null = null;
  let nextId = 1;
  let nextItemId = 1;
  return {
    name: 'review-dev-route',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((rawReq, res, next) => {
        const req = rawReq as unknown as DevRequest;
        const rawUrl = req.url ?? '/';
        const parsed = new URL(rawUrl, 'http://127.0.0.1');
        if (parsed.pathname === '/translate' || parsed.pathname === '/translate/') {
          req.url = `/translate.html${parsed.search}`;
          next();
          return;
        }
        if (parsed.pathname === '/admin' || parsed.pathname === '/admin/') {
          req.url = `/admin.html${parsed.search}`;
          next();
          return;
        }
        if (parsed.pathname === '/terms' || parsed.pathname === '/terms/') {
          req.url = `/terms.html${parsed.search}`;
          next();
          return;
        }
        if (parsed.pathname === '/privacy' || parsed.pathname === '/privacy/') {
          req.url = `/privacy.html${parsed.search}`;
          next();
          return;
        }
        const envObj = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
        const devEmail = envObj?.REVIEW_DEV_EMAIL?.trim();
        const accountDev = envObj?.ACCOUNT_DEV === '1' || envObj?.ACCOUNT_DEV === 'true';
        const isApiPath = parsed.pathname.startsWith('/api/account')
          || parsed.pathname.startsWith('/api/tours')
          || parsed.pathname.startsWith('/api/bookmarks')
          || parsed.pathname.startsWith('/api/shittah-presets');
        if (!devEmail && !accountDev && parsed.pathname === '/auth/me' && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.statusCode = 200;
          res.end(JSON.stringify({ ok: true, signedIn: false, user: null, authConfigured: false, emailConfigured: false, providers: { password: false, google: false } }));
          return;
        }
        if ((!devEmail && !accountDev) || (!parsed.pathname.startsWith('/translate/api/') && !parsed.pathname.startsWith('/auth/') && !isApiPath)) {
          next();
          return;
        }
        const readJsonBody = (cb: (body: Record<string, unknown>) => void) => {
          const decoder = new TextDecoder();
          let raw = '';
          req.on('data', (chunk: Uint8Array) => { raw += decoder.decode(chunk, { stream: true }); });
          req.on('end', () => {
            raw += decoder.decode();
            try {
              // Same check as the Worker, so that dev refuses what production refuses.
              const body = (raw ? JSON.parse(raw) : {}) as Record<string, any>;
              const stops: any[] = body.stops ?? body.lesson?.stops ?? [];
              const bad = [body.options, body.payload?.shittah, ...stops.map((s) => s?.shittah)].map(shittahOptionsError).find(Boolean);
              if (bad) { res.statusCode = 400; res.end(JSON.stringify({ ok: false, error: bad })); return; }
              cb(body);
            }
            catch { res.statusCode = 400; res.end(JSON.stringify({ ok: false, error: 'invalid_json' })); }
          });
        };
        const devAdminRaw = (envObj?.REVIEW_DEV_ADMIN ?? '').trim().toLowerCase();
        const isAdmin = devAdminRaw === '1' || devAdminRaw === 'true';
        const allowedLangs = isAdmin
          ? allLangs
          : (envObj?.REVIEW_DEV_LANGS
            ? envObj.REVIEW_DEV_LANGS.split(',').map((s) => s.trim().toLowerCase()).filter((s) => allLangs.includes(s))
            : allLangs);
        const signedInNow = devSignedInOverride !== null ? devSignedInOverride : Boolean(devEmail);
        const activeEmail = devEmail || 'dev@mikdash.app';
        const activeName = devDisplayName || (isAdmin ? 'Local Approver' : 'Local Explorer');
        const sendDevJson = (obj: unknown, status = 200) => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.statusCode = status;
          res.end(JSON.stringify(obj));
        };
        if (parsed.pathname === '/auth/me' && req.method === 'GET') {
          if (!signedInNow) {
            sendDevJson({ ok: true, signedIn: false, user: null, authConfigured: true, emailConfigured: true, providers: { password: true, google: true } });
            return;
          }
          sendDevJson({
            ok: true,
            signedIn: true,
            user: { sub: 'local-dev', email: activeEmail, name: activeName },
            authProvider: 'local_dev',
            hasPassword: false,
            mustChangePassword: false,
            emailVerified: devEmailVerified,
            marketingEmailsOptIn: devMarketingOptIn,
            emailConsentAt: devMarketingOptIn ? new Date().toISOString() : '',
            authConfigured: true,
            emailConfigured: true,
            providers: { password: true, google: true },
          });
          return;
        }
        if (parsed.pathname === '/auth/login' && req.method === 'POST') {
          readJsonBody(() => { devSignedInOverride = true; sendDevJson({ ok: true, user: { sub: 'local-dev', email: activeEmail, name: activeName } }); });
          return;
        }
        if (parsed.pathname === '/auth/register' && req.method === 'POST') {
          readJsonBody((body) => {
            if (body.emailConsent !== true) { sendDevJson({ ok: false, error: 'email_consent_required' }, 400); return; }
            devDisplayName = String(body.name ?? '').trim() || activeName;
            devMarketingOptIn = true;
            devEmailVerified = false;
            devSignedInOverride = true;
            console.log(`[account-dev] Verification link: http://127.0.0.1:5173/?verify_email=dev-verify-token`);
            sendDevJson({ ok: true, user: { sub: 'local-dev', email: String(body.email ?? activeEmail), name: devDisplayName }, emailVerified: false, verificationEmailSent: true }, 201);
          });
          return;
        }
        if (parsed.pathname === '/auth/verify-email' && req.method === 'POST') {
          readJsonBody(() => { devEmailVerified = true; sendDevJson({ ok: true, email: activeEmail, emailVerified: true }); });
          return;
        }
        if (parsed.pathname === '/auth/verify-email/resend' && req.method === 'POST') {
          console.log(`[account-dev] Verification link: http://127.0.0.1:5173/?verify_email=dev-verify-token`);
          sendDevJson({ ok: true, sent: true });
          return;
        }
        if (parsed.pathname === '/auth/forgot-password' && req.method === 'POST') {
          readJsonBody((body) => {
            console.log(`[account-dev] Reset link for ${String(body.email ?? '')}: http://127.0.0.1:5173/?reset_password=dev-reset-token`);
            sendDevJson({ ok: true });
          });
          return;
        }
        if (parsed.pathname === '/auth/reset-password' && req.method === 'POST') {
          readJsonBody(() => { devSignedInOverride = true; sendDevJson({ ok: true, user: { sub: 'local-dev', email: activeEmail, name: activeName } }); });
          return;
        }
        if (parsed.pathname === '/auth/logout' && req.method === 'POST') {
          devSignedInOverride = false;
          sendDevJson({ ok: true });
          return;
        }
        if (isApiPath) {
          const sharedM = /^\/api\/tours\/shared\/([A-Za-z0-9_-]+)$/.exec(parsed.pathname);
          if (sharedM && req.method === 'GET') {
            const hit = [...devTours.values()].find((t) => t.shareToken === sharedM[1] && t.visibility === 'unlisted');
            if (!hit) sendDevJson({ ok: false, error: 'not_found' }, 404);
            else sendDevJson({ ok: true, tour: hit });
            return;
          }
          if (!signedInNow) { sendDevJson({ ok: false, error: 'unauthenticated' }, 401); return; }
          if (parsed.pathname === '/api/account/profile' && req.method === 'PATCH') {
            readJsonBody((body) => {
              if (typeof body.name === 'string' && body.name.trim()) devDisplayName = body.name.trim();
              if (typeof body.marketingEmailsOptIn === 'boolean') devMarketingOptIn = body.marketingEmailsOptIn;
              sendDevJson({ ok: true, user: { id: 1, email: activeEmail, name: activeName, marketingEmailsOptIn: devMarketingOptIn, emailConsentAt: devMarketingOptIn ? new Date().toISOString() : '' } });
            });
            return;
          }
          if (parsed.pathname === '/api/account/state') {
            if (req.method === 'GET') { sendDevJson({ ok: true, passport: devPassport, passportUpdatedAt: new Date().toISOString(), prefs: devPrefs, prefsUpdatedAt: '' }); return; }
            if (req.method === 'PUT') {
              readJsonBody((body) => {
                if (body.passport) devPassport = body.passport as Record<string, unknown>;
                if (body.prefs) devPrefs = body.prefs as Record<string, unknown>;
                sendDevJson({ ok: true, passport: devPassport, passportUpdatedAt: new Date().toISOString(), prefs: devPrefs, prefsUpdatedAt: new Date().toISOString() });
              });
              return;
            }
          }
          if (parsed.pathname === '/api/account/export' && req.method === 'GET') {
            sendDevJson({ ok: true, schema: 'mikdash-account-export-v1', tours: [...devTours.values()], bookmarks: [...devBookmarks.values()], shittahPresets: [...devPresets.values()], passport: devPassport, prefs: devPrefs });
            return;
          }
          if (parsed.pathname === '/api/account' && req.method === 'DELETE') {
            devTours.clear(); devBookmarks.clear(); devPresets.clear(); devSignedInOverride = false;
            sendDevJson({ ok: true, deleted: true });
            return;
          }
          if (parsed.pathname === '/api/tours' && req.method === 'GET') { sendDevJson({ ok: true, tours: [...devTours.values()] }); return; }
          if (parsed.pathname === '/api/tours' && req.method === 'POST') {
            readJsonBody((body) => {
              const id = `devtour_${nextItemId++}`;
              const now = new Date().toISOString();
              const rawLesson = body.lesson && typeof body.lesson === 'object' ? (body.lesson as Record<string, unknown>) : null;
              const stops = Array.isArray(body.stops) ? body.stops : (rawLesson && Array.isArray(rawLesson.stops) ? rawLesson.stops : []);
              const rec = { id, title: body.title, description: body.description, playMode: body.playMode ?? 'shiur', visibility: 'private', shareToken: null, shareUrl: null, stopCount: stops.length, createdAt: now, updatedAt: now, lesson: { ...body, id, v: 1 } };
              devTours.set(id, rec);
              sendDevJson({ ok: true, tour: rec }, 201);
            });
            return;
          }
          const tShare = /^\/api\/tours\/([A-Za-z0-9_-]+)\/share$/.exec(parsed.pathname);
          if (tShare && req.method === 'POST') {
            readJsonBody((body) => {
              const rec = devTours.get(tShare[1]!);
              if (!rec) { sendDevJson({ ok: false, error: 'not_found' }, 404); return; }
              if (body.visibility === 'private') { rec.visibility = 'private'; rec.shareToken = null; rec.shareUrl = null; sendDevJson({ ok: true, id: rec.id, visibility: 'private', shareToken: null, shareUrl: null }); return; }
              const token = `devshare_${nextItemId++}`;
              rec.visibility = 'unlisted'; rec.shareToken = token; rec.shareUrl = `http://127.0.0.1:5173/?tour=${token}`;
              sendDevJson({ ok: true, id: rec.id, visibility: 'unlisted', shareToken: token, shareUrl: rec.shareUrl });
            });
            return;
          }
          const tOne = /^\/api\/tours\/([A-Za-z0-9_-]+)$/.exec(parsed.pathname);
          if (tOne) {
            const rec = devTours.get(tOne[1]!);
            if (!rec) { sendDevJson({ ok: false, error: 'not_found' }, 404); return; }
            if (req.method === 'GET') { sendDevJson({ ok: true, tour: rec }); return; }
            if (req.method === 'DELETE') { devTours.delete(tOne[1]!); sendDevJson({ ok: true, id: tOne[1] }); return; }
            if (req.method === 'PUT') {
              readJsonBody((body) => {
                const rawLesson = body.lesson && typeof body.lesson === 'object' ? (body.lesson as Record<string, unknown>) : null;
              const stops = Array.isArray(body.stops) ? body.stops : (rawLesson && Array.isArray(rawLesson.stops) ? rawLesson.stops : []);
                rec.title = body.title; rec.description = body.description; rec.playMode = body.playMode ?? 'shiur'; rec.stopCount = stops.length; rec.updatedAt = new Date().toISOString(); rec.lesson = { ...body, id: rec.id, v: 1 };
                sendDevJson({ ok: true, tour: rec });
              });
              return;
            }
          }
          if (parsed.pathname === '/api/bookmarks' && req.method === 'GET') { sendDevJson({ ok: true, bookmarks: [...devBookmarks.values()] }); return; }
          if (parsed.pathname === '/api/bookmarks' && req.method === 'POST') {
            readJsonBody((body) => {
              const id = `devbm_${nextItemId++}`;
              const rec = { id, kind: body.kind, title: body.title, note: body.note ?? '', eraId: body.eraId ?? '', sourceId: body.sourceId ?? '', payload: body.payload ?? {}, updatedAt: new Date().toISOString() };
              devBookmarks.set(id, rec);
              sendDevJson({ ok: true, bookmark: rec }, 201);
            });
            return;
          }
          const bmOne = /^\/api\/bookmarks\/([A-Za-z0-9_-]+)$/.exec(parsed.pathname);
          if (bmOne) {
            if (req.method === 'DELETE') { devBookmarks.delete(bmOne[1]!); sendDevJson({ ok: true, id: bmOne[1] }); return; }
            if (req.method === 'PUT') {
              readJsonBody((body) => {
                const rec = devBookmarks.get(bmOne[1]!);
                if (!rec) { sendDevJson({ ok: false, error: 'not_found' }, 404); return; }
                if (body.note !== undefined) rec.note = body.note;
                if (body.title !== undefined) rec.title = body.title;
                sendDevJson({ ok: true, bookmark: rec });
              });
              return;
            }
          }
          if (parsed.pathname === '/api/shittah-presets' && req.method === 'GET') { sendDevJson({ ok: true, presets: [...devPresets.values()] }); return; }
          if (parsed.pathname === '/api/shittah-presets' && req.method === 'POST') {
            readJsonBody((body) => {
              const id = `devpr_${nextItemId++}`;
              const rec = { id, name: body.name, note: body.note ?? '', options: body.options ?? {}, updatedAt: new Date().toISOString() };
              devPresets.set(id, rec);
              sendDevJson({ ok: true, preset: rec }, 201);
            });
            return;
          }
          const prOne = /^\/api\/shittah-presets\/([A-Za-z0-9_-]+)$/.exec(parsed.pathname);
          if (prOne && req.method === 'DELETE') { devPresets.delete(prOne[1]!); sendDevJson({ ok: true, id: prOne[1] }); return; }
          sendDevJson({ ok: false, error: 'not_found' }, 404);
          return;
        }
        if (!devEmail || !parsed.pathname.startsWith('/translate/api/')) {
          next();
          return;
        }
        const readJson = (cb: (body: Record<string, unknown>) => void) => {
          const decoder = new TextDecoder();
          let raw = '';
          req.on('data', (chunk: Uint8Array) => { raw += decoder.decode(chunk, { stream: true }); });
          req.on('end', () => {
            raw += decoder.decode();
            try {
              cb(JSON.parse(raw) as Record<string, unknown>);
            } catch {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: 'invalid_json' }));
            }
          });
        };

        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');

        if (parsed.pathname === '/translate/api/me' && req.method === 'GET') {
          res.statusCode = 200;
          res.end(JSON.stringify({
            ok: true,
            reviewer: { email: devEmail, name: isAdmin ? 'Local Approver' : 'Local Reviewer', isAdmin, allowedLangs },
            mustChangePassword: false,
            dbConfigured: true,
            canManageReviewers: true,
            autoPrConfigured: false,
          }));
          return;
        }
        if (parsed.pathname === '/translate/api/suggestions' && req.method === 'GET') {
          const lang = parsed.searchParams.get('lang');
          const approval = parsed.searchParams.get('approval') ?? 'all';
          const batches = devBatches.filter((b) => {
            if (lang && b.lang !== lang) return false;
            if (!isAdmin && !allowedLangs.includes(String(b.lang))) return false;
            const st = String(b.approvalStatus ?? 'pending');
            if (approval === 'pending' && st !== 'pending') return false;
            if (approval === 'approved' && st !== 'approved' && st !== 'partial') return false;
            if (approval === 'rejected' && st !== 'rejected') return false;
            return true;
          });
          res.statusCode = 200;
          res.end(JSON.stringify({
            ok: true,
            reviewer: { email: devEmail, name: isAdmin ? 'Local Approver' : 'Local Reviewer', isAdmin, allowedLangs },
            dbConfigured: true,
            autoPrConfigured: false,
            batches,
          }));
          return;
        }
        if (parsed.pathname === '/translate/api/suggestions' && req.method === 'POST') {
          readJson((body) => {
            const lang = String(body.lang ?? 'fr');
            if (!isAdmin && !allowedLangs.includes(lang)) {
              res.statusCode = 403;
              res.end(JSON.stringify({ ok: false, error: 'language_not_allowed' }));
              return;
            }
            const id = nextId++;
            const now = new Date().toISOString();
            const items = Array.isArray(body.items) ? body.items : [];
            devBatches.unshift({
              id,
              state: 'open',
              createdAt: now,
              updatedAt: now,
              lang,
              summary: String(body.summary ?? ''),
              reviewer: devEmail,
              approvalStatus: 'pending',
              items,
            });
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, id, createdAt: now, count: items.length, lang, approvalStatus: 'pending' }));
          });
          return;
        }
        const decisionMatch = /^\/translate\/api\/suggestions\/(\d+)\/decision$/.exec(parsed.pathname);
        if (decisionMatch && req.method === 'POST') {
          if (!isAdmin) {
            res.statusCode = 403;
            res.end(JSON.stringify({ ok: false, error: 'admin_required' }));
            return;
          }
          const issueId = Number(decisionMatch[1]);
          readJson((body) => {
            const batch = devBatches.find((b) => b.id === issueId);
            if (!batch) {
              res.statusCode = 404;
              res.end(JSON.stringify({ ok: false, error: 'not_found' }));
              return;
            }
            if (batch.approvalStatus !== 'pending') {
              res.statusCode = 409;
              res.end(JSON.stringify({ ok: false, error: 'already_decided' }));
              return;
            }
            const items = (batch.items as Array<{ section: string; key: string }>) ?? [];
            const itemDecisions: Record<string, 'approved' | 'rejected'> = {};
            let approvalStatus: 'approved' | 'partial' | 'rejected' = 'rejected';
            if (body.decision === 'approved') {
              const keys = Array.isArray(body.approvedKeys) ? new Set(body.approvedKeys.map(String)) : null;
              let approvedCount = 0;
              for (const it of items) {
                const k = `${it.section}:${it.key}`;
                const ok = keys === null || keys.has(k);
                itemDecisions[k] = ok ? 'approved' : 'rejected';
                if (ok) approvedCount++;
              }
              approvalStatus = approvedCount === items.length ? 'approved' : 'partial';
            } else {
              for (const it of items) itemDecisions[`${it.section}:${it.key}`] = 'rejected';
            }
            const decision = {
              status: approvalStatus,
              decidedBy: devEmail,
              decidedAt: new Date().toISOString(),
              comment: String(body.comment ?? ''),
              itemDecisions,
            };
            batch.approvalStatus = approvalStatus;
            batch.state = approvalStatus === 'rejected' ? 'closed' : 'open';
            batch.decision = decision;
            const prDispatchStatus = approvalStatus === 'rejected'
              ? 'not_applicable'
              : (batch.lang === 'en' || batch.lang === 'he' ? 'manual_required' : 'not_configured');
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, id: issueId, approvalStatus, decision, prDispatched: false, prDispatchStatus }));
          });
          return;
        }
        if (parsed.pathname === '/translate/api/reviewers') {
          if (!isAdmin) {
            res.statusCode = 403;
            res.end(JSON.stringify({ ok: false, error: 'admin_required' }));
            return;
          }
          const list = () => [...devReviewers.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([email, langs]) => ({
            email,
            langs,
            managedLangs: langs,
            envLangs: [],
          }));
          if (req.method === 'GET') {
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, canManage: true, admins: [devEmail.toLowerCase()], reviewers: list() }));
            return;
          }
          if (req.method === 'PUT') {
            readJson((body) => {
              const email = String(body.email ?? '').trim().toLowerCase();
              const langs = Array.isArray(body.langs) ? body.langs.map(String).filter((l) => allLangs.includes(l)) : [];
              if (langs.length === 0) devReviewers.delete(email);
              else devReviewers.set(email, langs);
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, canManage: true, admins: [devEmail.toLowerCase()], reviewers: list() }));
            });
            return;
          }
        }
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((rawReq, res, next) => {
        const req = rawReq as unknown as DevRequest;
        const parsed = new URL(req.url ?? '/', 'http://127.0.0.1');
        if (parsed.pathname === '/auth/me' && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.statusCode = 200;
          res.end(JSON.stringify({ ok: true, signedIn: false, user: null, authConfigured: false, emailConfigured: false, providers: { password: false, google: false } }));
          return;
        }
        next();
      });
    },
  };
}

/** Web addresses without an extension. The local server of the app answers them with index.html, so the app needs the file. */
const LEGAL_LINKS: readonly (readonly [string, string])[] = [['/privacy', '/privacy.html'], ['/terms', '/terms.html'], ['/LICENSE', '/license.txt']];
/** Files of `public/` that only the website needs. */
const WEB_ONLY = /^(?:\..*|_headers|robots\.txt|sitemap\.xml|og-preview\.jpg|sw\.js|LICENSE)$|^wasm(?:\/|$)/;

/** The policy of `public/_headers` for a `<meta>` tag. The app may also call the API on mikdash.app. */
function nativeContentSecurityPolicy(headers: string): string {
  const policy = /^\s*Content-Security-Policy:\s*(.+)$/m.exec(headers)?.[1];
  if (!policy) throw new Error('public/_headers has no Content-Security-Policy');
  return policy.split(';').map((directive) => directive.trim())
    // Browsers ignore frame-ancestors in a <meta> tag and report an error.
    .filter((directive) => directive && !directive.startsWith('frame-ancestors'))
    .map((directive) => (directive.startsWith('connect-src') ? `${directive} https://mikdash.app` : directive))
    .join('; ');
}

/** `vite build --mode native`: writes what an app package needs to `dist-native/`, and nothing that only the website uses. */
function nativeBundle(): Plugin {
  let publicDir = '';
  let outDir = '';
  let policy = '';
  const nativePage = (page: string): string => {
    const html = LEGAL_LINKS.reduce((text, [from, to]) => text.replaceAll(`href="${from}"`, `href="${to}"`), page);
    const charset = /<meta charset="utf-8"\s*\/?>/i;
    if (!charset.test(html)) throw new Error('The page needs <meta charset="utf-8"> before its Content-Security-Policy');
    return html.replace(charset, (tag) => `${tag}\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`);
  };
  return {
    name: 'native-bundle',
    apply: 'build',
    configResolved(config) { publicDir = config.publicDir; outDir = `${config.root}/${config.build.outDir}`; },
    async buildStart() {
      policy = nativeContentSecurityPolicy(await this.fs.readFile(`${publicDir}/_headers`, { encoding: 'utf8' }));
    },
    transformIndexHtml: { order: 'post', handler: nativePage },
    async writeBundle() {
      const copy = async (dir: string): Promise<void> => {
        for (const name of await this.fs.readdir(`${publicDir}/${dir}`)) {
          const rel = `${dir}${name}`;
          if (WEB_ONLY.test(rel)) continue;
          if ((await this.fs.stat(`${publicDir}/${rel}`)).isDirectory()) {
            await this.fs.mkdir(`${outDir}/${rel}`, { recursive: true });
            await copy(`${rel}/`);
          } else await this.fs.copyFile(`${publicDir}/${rel}`, `${outDir}/${rel}`);
        }
      };
      await copy('');
      await this.fs.copyFile(`${publicDir}/LICENSE`, `${outDir}/license.txt`);
      for (const page of ['privacy.html', 'terms.html']) {
        await this.fs.writeFile(`${outDir}/${page}`, nativePage(await this.fs.readFile(`${publicDir}/${page}`, { encoding: 'utf8' })));
      }
    },
  };
}

/** Strip comment-only lines and leading indentation inside `/* glsl *\/` template literals during production builds. */
function compactGlslTemplates(): Plugin {
  const compactSegment = (seg: string): string =>
    seg.replace(/\n[ \t]*\/\/[^\n]*/g, '').replace(/\n[ \t]+/g, '\n');
  // Advance past a JS `${ ... }` expression, tracking nested quotes, backticks, and braces verbatim.
  const skipJsExpr = (code: string, start: number): number => {
    let i = start;
    let depth = 1;
    let quote: string | null = null;
    while (i < code.length && depth > 0) {
      const ch = code[i]!;
      if (quote) {
        if (ch === '\\' && i + 1 < code.length) { i += 2; continue; }
        if (quote === '`' && ch === '$' && code[i + 1] === '{') { i = skipJsExpr(code, i + 2); continue; }
        if (ch === quote) quote = null;
        i++;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') { quote = ch; i++; continue; }
      if (ch === '{') depth++;
      else if (ch === '}') depth--;
      i++;
    }
    return i;
  };
  return {
    name: 'compact-glsl-templates',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('.ts') || !code.includes('/* glsl */')) return null;
      let out = '';
      let cursor = 0;
      const marker = '/* glsl */';
      while (cursor < code.length) {
        const at = code.indexOf(marker, cursor);
        if (at < 0) { out += code.slice(cursor); break; }
        let tick = at + marker.length;
        while (tick < code.length && (code[tick] === ' ' || code[tick] === '\t' || code[tick] === '\n' || code[tick] === '\r')) tick++;
        if (code[tick] !== '`') { out += code.slice(cursor, tick); cursor = tick; continue; }
        out += code.slice(cursor, tick + 1);
        let i = tick + 1;
        let segStart = i;
        while (i < code.length) {
          const ch = code[i]!;
          if (ch === '\\' && i + 1 < code.length) { i += 2; continue; }
          if (ch === '$' && code[i + 1] === '{') {
            out += compactSegment(code.slice(segStart, i));
            const exprEnd = skipJsExpr(code, i + 2);
            out += code.slice(i, exprEnd);
            i = exprEnd;
            segStart = i;
            continue;
          }
          if (ch === '`') {
            out += compactSegment(code.slice(segStart, i)) + '`';
            i++;
            break;
          }
          i++;
        }
        cursor = i;
      }
      return out === code ? null : { code: out, map: null };
    },
  };
}

// `base: './'` keeps every asset URL relative, so the same build works from
// GitHub Pages sub-paths, a local static server and the dev server.
export default defineConfig(({ command, mode }): UserConfig => ({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
    __APP_COMMIT__: JSON.stringify(APP_COMMIT),
    // Not set in the dev server and in the tests: `src/platform/index.ts` then looks for the bridge of the app at run time.
    ...(command === 'build' ? { __MIKDASH_NATIVE__: JSON.stringify(mode === 'native') } : {}),
  },
  plugins: [compactGlslTemplates(), mobileTextures(), ...(mode === 'native' ? [nativeBundle()] : [landingFonts(), offlineManifest()]), deferSourcesIndex(), reviewDevRoute()],
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
  worker: {
    rolldownOptions: {
      // A worker runs one job of the module that it starts from. Leave out the modules that it only imports and never
      // uses. The painter of the textures then needs no three.js, keeping the emitted worker chunk tiny.
      treeshake: { moduleSideEffects: false },
    },
  },
  build: {
    target: 'es2022',
    outDir: mode === 'native' ? 'dist-native' : 'dist',
    // nativeBundle() copies the files that the app needs.
    copyPublicDir: mode !== 'native',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      input: mode === 'native' ? { main: 'index.html' } : {
        main: 'index.html',
        translate: 'translate.html',
        admin: 'admin.html',
      },
      output: {
        // Rolldown's manualChunks equivalent. Keep shared dimensions and era
        // data out of the optional chunks so neither is preloaded at boot.
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: 'three-vendor', test: /\/node_modules\/three\/(?!.*(?:\/GLTFExporter\.js$|\/WebG(?:L|PU)TextureUtils\.js$|\/three\.webgpu(?:\.nodes)?\.js$|\/three\.tsl\.js$|\/tsl\/|\/LightProbeGrid\.js$|\/(?:KTX2Loader|WorkerPool|ktx-parse\.module|zstddec\.module)\.js$))/ },
            { name: 'three-webgpu', test: /\/node_modules\/three\/(?:build\/three\.(?:webgpu(?:\.nodes)?|tsl)\.js|examples\/jsm\/tsl\/|examples\/jsm\/lighting\/LightProbeGrid\.js$)/ },
            { name: 'webgpu-tsl', test: /\/src\/(?:engine\/webgpuRuntime|materials\/tslShaders)\.ts$/ },
            // Static imports, preloaded in parallel with the entry. Reuse the model across HUD-only releases.
            { name: 'temple-model', test: /\/src\/(builders\/templeArchitecture|engine\/scene)\.ts$/ },
            // Loaded after the first frame, or before it when the page opens inside the House. main.ts loads each of these with
            // import(). Without a group of its own, a module can be merged into a chunk that the opening screen preloads.
            { name: 'sacred-vessels', test: /\/src\/builders\/sacredVessels\.ts$/ },
            { name: 'shittos', test: /\/src\/data\/shittos\.ts$/ },
            { name: 'certainty', test: /\/src\/data\/certainty\.ts$/ },
            { name: 'asset-library', test: /\/src\/engine\/assetLibrary\.ts$/ },
            // Needed at the start. Left alone, these two joined a chunk named after a lazy module.
            { name: 'canvas-textures', test: /\/src\/materials\/textures\.ts$/ },
            // The words of the start. The ids of the sources stand with them, because i18n.ts checks against these: with the ids
            // in `boot-data`, which imports i18n.ts, the two chunks would wait for each other.
            { name: 'i18n', test: /\/src\/(data\/(i18n|sourceIds)|ui\/words)\.ts$/ },
            // Small modules that the start needs. One request in place of twelve. Only list a module that `main.ts` reaches without
            // import(): any other one would be downloaded before the first frame.
            { name: 'boot-data', test: /\/src\/(data\/(shittahDefaults|certaintyLevels|units|herodianMount|sequencesMeta|eraLayout|openingCounts|shiloachPool|chamberPlaces|avodahSchedule)|engine\/(sourceTags|consoleCapture|gpuClassifier|geometryWorkerPool|pacer|steps)|materials\/plumeSettings|platform\/(index|web|capacitor)|ui\/(heldFocus|scrollGuard|dateLocales))\.ts$/ },
            { name: 'sources-en', test: /\/src\/data\/sources\.ts$/ },
            { name: 'sources-he', test: /\/src\/data\/sourcesHe\.ts$/ },
            { name: 'kohanim', test: /\/src\/builders\/kohanim\.ts$/ },
            { name: 'matmoniyos', test: /\/src\/builders\/matmoniyosCutaway\.ts$/ },
            { name: 'stories-data', test: /\/src\/data\/stories(Extra\w+)?\.ts$/ },
            { name: 'story-stage', test: /\/src\/builders\/storyStage(Extra\w+)?\.ts$/ },
            { name: 'playthroughs', test: /\/src\/(data\/playthrough|builders\/playthrough|ui\/playthrough)/ },
            { name: 'present-day', test: /\/src\/builders\/presentDayMount\.ts$/ },
            { name: 'vr-xr', test: /\/src\/engine\/vrController\.ts$/ },
            { name: 'events-data', test: /\/src\/data\/events\.ts$/ },
            { name: 'festival-staging', test: /\/src\/builders\/festivalStaging\.ts$/ },
            { name: 'har-habayis', test: /\/src\/builders\/harHabayisLife\.ts$/ },
            // Used by the daily service and by the festivals, so neither of them carries it for the other.
            { name: 'living-avodah', test: /\/src\/builders\/livingAvodah\.ts$/ },
          ],
        },
        chunkFileNames({ name }) {
          const lazy: Record<string, string> = {
            GLTFExporter: 'gltf-exporter',
            templeEras: 'eras',
            shittahVisuals: 'shittos-3d',
            avodahSequences: 'avodah-3d',
            templeAudio: 'temple-audio',
            webgpuRuntime: 'webgpu-runtime',
            tslShaders: 'tsl-shaders',
          };
          return `assets/${lazy[name] ?? '[name]'}-[hash].js`;
        },
      },
    },
  },
}));
