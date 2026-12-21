import { createReadStream, existsSync } from 'node:fs';
import { access, mkdir, realpath, rename, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

// Shared by the two renderers. Keep the server bound to loopback and the build tree.
export const root = resolve(import.meta.dirname, '..');
export const dist = join(root, 'dist');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.mp3': 'audio/mpeg', '.json': 'application/json', '.glb': 'model/gltf-binary',
};

async function playwright() {
  try {
    return await import('playwright');
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    const candidates = [
      process.env.PLAYWRIGHT_MODULE,
      join(homedir(), '.local/share/mise/installs/npm-playwright/latest/node_modules/playwright/index.mjs'),
    ].filter(Boolean);
    for (const candidate of candidates) {
      if (existsSync(candidate)) {
        return await import(pathToFileURL(await realpath(candidate)).href);
      }
    }
    throw new Error('Install Playwright with npm install --no-save playwright && npx playwright install chromium', { cause: error });
  }
}

export function positiveInteger(value, flag) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) throw new Error(`--${flag} must be a positive integer`);
  return n;
}

export async function withServer(run) {
  await access(join(dist, 'index.html')).catch(() => {
    throw new Error('Missing dist/index.html. Run npm run build first.');
  });
  const { chromium } = await playwright();
  const base = await realpath(dist);
  const server = createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url, 'http://127.0.0.1');
      if (reqUrl.pathname === '/auth/me' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: true, signedIn: false, user: null, authConfigured: false, providers: { password: false, google: false } }));
        return;
      }
      const path = decodeURIComponent(reqUrl.pathname);
      const file = await realpath(join(base, path === '/' ? 'index.html' : path));
      if (!file.startsWith(base + sep) || !(await stat(file)).isFile()) throw new Error('Invalid asset');
      res.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream');
      createReadStream(file).on('error', () => res.destroy()).pipe(res);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((ready, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', ready);
  });
  try {
    return await run({ chromium, url: `http://127.0.0.1:${server.address().port}/` });
  } finally {
    server.close();
    server.closeAllConnections();
  }
}

export async function withPage({ chromium, url }, { width, height, hud, quality }, run) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  });
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    page.setDefaultTimeout(180_000);
    page.on('pageerror', (error) => console.error('Viewer error:', error.message));
    const qualityQuery = quality ? `&quality=${encodeURIComponent(quality)}` : '';
    await page.goto(`${url}?hud=${hud}&deterministic=1&autoplay=0${qualityQuery}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
    const duration = await page.evaluate(async () => {
      const app = window.__TEMPLE_APP__;
      const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Viewer startup timed out')), 180_000));
      await Promise.race([app.ready, timeout]);
      document.querySelector('#app canvas').addEventListener('webglcontextlost', () => {
        window.contextLost = true;
      });
      return app.duration;
    });
    return await run(page, duration);
  } finally {
    await browser.close();
  }
}

export async function draw(page, time, camera, hud) {
  await page.evaluate(({ time, camera, hud }) => {
    if (window.contextLost) throw new Error('WebGL context lost');
    const app = window.__TEMPLE_APP__;
    if (hud) app.setHudMode(hud);
    app.seek(time);
    if (camera) app.setCamera(...camera);
    app.renderFrame();
  }, { time, camera, hud });
}

// Cameras use world metres. The northern table is at (-47.52, 4.32, -3.36)
// and the Kohen faces it from z = -2.544. Look across both from the southeast.
const shots = [
  ['01-dawn-mount-of-olives', 4],
  ['02-eastern-gates-and-outer-court', 18],
  ['03-azarah-mizbeach-and-kiyor', 30],
  ['04-ulam-and-heichal-vista', 44],
  ['05-menorah-and-kohen', 53],
  ['07-shulchan-lechem-hapanim', 57, [[-44.63, 5.82, -1.88], [-47.52, 5.24, -3.04], 49]],
  ['08-kodesh-hakodashim-aron-habris', 67],
  ['09-prophetic-spring-and-kohanim', 75],
  ['10-twilight-over-har-habayis', 88.5],
  // Shoot the portrait last so its manual light cannot affect the film stills.
  ['06-kohen-gadol-bigdei-zahav', 49, [[-44.88 - 1.25, 4.32 + 1.48, 0.55], [-44.88, 4.32 + 1.38, 0], 38], 'tamid_afternoon'],
];

async function exportGLB(page) {
  // Let Chromium stream the Blob through its download manager. Serializing a
  // large ArrayBuffer as JSON via evaluate() would exhaust the protocol limit.
  const download = page.waitForEvent('download', { timeout: 600_000 });
  const [file] = await Promise.all([download, page.evaluate(async () => {
    const bytes = await window.__TEMPLE_APP__.exportGLB();
    const header = new DataView(bytes);
    if (header.getUint32(0) !== 0x676c5446 || header.getUint32(8, true) !== bytes.byteLength) {
      throw new Error('Invalid GLB header or size');
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' }));
    link.download = 'third-beis-hamikdash.glb';
    link.click();
  })]);
  const path = join(dist, 'third-beis-hamikdash.glb');
  await file.saveAs(path + '.part');
  if (!(await stat(path + '.part')).size) throw new Error('Empty GLB download');
  await rename(path + '.part', path);
  console.log(path);
}

async function main() {
  const { values } = parseArgs({ options: {
    width: { type: 'string', default: '1920' }, height: { type: 'string', default: '1080' },
    quality: { type: 'string', default: 'high' },
    'export-glb': { type: 'boolean' }, help: { type: 'boolean' },
  } });
  if (values.help) return console.log('node scripts/render-stills.mjs [--width 1920 --height 1080] [--quality high] [--export-glb]');
  const width = positiveInteger(values.width, 'width');
  const height = positiveInteger(values.height, 'height');
  const quality = values.quality;
  const output = join(root, 'docs', 'renders');
  await withServer((server) => withPage(server, { width, height, hud: 'cinema', quality }, async (page) => {
    await mkdir(output, { recursive: true });
    for (const [name, time, camera, lighting] of shots) {
      if (lighting) await page.evaluate((value) => window.__TEMPLE_APP__.setLighting(value), lighting);
      await draw(page, time, camera, camera ? 'hidden' : 'cinema');
      const path = join(output, name + '.png');
      await page.screenshot({ path, type: 'png' });
      console.log(path);
    }
    if (values['export-glb']) await exportGLB(page);
  }));
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
