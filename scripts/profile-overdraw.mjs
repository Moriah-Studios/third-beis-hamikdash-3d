#!/usr/bin/env node
/**
 * Fragment-Overdraw Heatmap & GPU Timer Profiling Script (Playwright + WebGL2).
 *
 * Serves the existing `dist/` bundle via `vite preview`, launches headless Chromium,
 * captures a 7-band VFX/transparent fragment-overdraw heatmap PNG per view (when
 * `window.__TEMPLE_APP__.debugProfileScene` is available) plus WebGL2 draw-call
 * breakdown, `window.__TEMPLE_APP__.getStats()`, and `EXT_disjoint_timer_query_webgl2`
 * GPU frame timing, writing `overdraw-report.json` to `--out`.
 *
 * Usage:
 *   node scripts/profile-overdraw.mjs
 *   node scripts/profile-overdraw.mjs --quality=low --views=azarah,kiyor,heichal --out=/tmp/overdraw
 *   node scripts/profile-overdraw.mjs --mode=stats --port=4173
 *   node scripts/profile-overdraw.mjs --gpu   # use real hardware GPU instead of SwiftShader
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { access, mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { deflateSync } from 'node:zlib';

const ROOT = resolve(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');
const DEFAULT_CHROMIUM_PATH =
  '/home/ml/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell';

const VALID_QUALITIES = new Set(['ultra_low', 'low', 'medium', 'high', 'ultra']);
const VALID_MODES = new Set(['auto', 'overdraw', 'stats', 'transitions']);

/** Ordered interactive transition presets for `--mode=transitions`. */
const TRANSITION_PRESETS = {
  era_bayis_sheni: 'Switch era -> bayis_sheni',
  era_bayis_rishon: 'Switch era -> bayis_rishon',
  era_mishkan: 'Switch era -> mishkan',
  era_back_shlishi: 'Switch era -> bayis_shlishi',
  lighting_twilight: 'Lighting -> twilight',
  lighting_midday: 'Lighting -> midday',
  cutaway_on: 'Sanctuary cutaway -> on',
  cutaway_off: 'Sanctuary cutaway -> off',
  matmoniyos_on: 'Matmoniyos vault -> on',
  matmoniyos_off: 'Matmoniyos vault -> off',
  shittah_rashi: 'Shittah preset -> rashi_middos',
  shittah_rambam: 'Shittah preset -> rambam_yechezkel',
  studio_open_menorah: 'Keilim Studio open (menorah)',
  studio_close_1: 'Keilim Studio close (1st)',
  studio_reopen_menorah: 'Keilim Studio reopen (menorah)',
  studio_close_2: 'Keilim Studio close (2nd)',
  event_sukkos: 'Festival event -> sukkos (0)',
  event_exit: 'Festival event exit',
  story_chanukah: 'Story -> chanukah_menorah (2)',
  story_yoash: 'Story -> yehoyada_yoash (2)',
  story_exit_shlishi: 'Story exit -> bayis_shlishi',
};

/** Canonical camera timeline presets (matching `src/data/dimensions.ts` film keyframes). */
const VIEW_PRESETS = {
  azarah: {
    label: 'Azarah & Mizbeach HaOlah (fire slices, smoke column, courtyard sunbeams)',
    time: 25.0,
  },
  kiyor: {
    label: 'Kiyor Basin (water spouts, splash margins, courtyard atmosphere)',
    time: 33.4,
  },
  heichal: {
    label: 'Heichal Interior (Menorah flames, Ketores plume, gilded sanctuary)',
    time: 53.0,
  },
  ulam: {
    label: 'Ulam & Heichal Vista',
    time: 44.0,
  },
  ketores: {
    label: 'Mizbeach HaZahav & Ketores Incense',
    time: 58.5,
  },
  devir: {
    label: 'Kodesh HaKodashim (Devir)',
    time: 67.0,
  },
  water: {
    label: 'Prophetic Spring & Azarah Water Channel',
    time: 75.0,
  },
  mount: {
    label: 'Mount of Olives Foliage & Panorama',
    time: 4.0,
  },
};

/**
 * 7-band fragment-overdraw palette:
 *   0: black, 1: deep blue, 2: cyan, 3-4: green, 5-8: yellow, 9-16: orange, 17+: red
 */
const OVERDRAW_BANDS = [
  { id: '0', label: '0 (none)', min: 0, max: 0, rgb: [0, 0, 0], hex: '#000000' },
  { id: '1', label: '1 (deep blue)', min: 1, max: 1, rgb: [16, 48, 168], hex: '#1030a8' },
  { id: '2', label: '2 (cyan)', min: 2, max: 2, rgb: [0, 198, 232], hex: '#00c6e8' },
  { id: '3-4', label: '3-4 (green)', min: 3, max: 4, rgb: [36, 204, 84], hex: '#24cc54' },
  { id: '5-8', label: '5-8 (yellow)', min: 5, max: 8, rgb: [245, 218, 28], hex: '#f5da1c' },
  { id: '9-16', label: '9-16 (orange)', min: 9, max: 16, rgb: [245, 128, 20], hex: '#f58014' },
  { id: '17+', label: '17+ (red)', min: 17, max: Infinity, rgb: [232, 24, 24], hex: '#e81818' },
];

function bandIndexForHits(hits) {
  if (hits === 0) return 0;
  if (hits === 1) return 1;
  if (hits === 2) return 2;
  if (hits <= 4) return 3;
  if (hits <= 8) return 4;
  if (hits <= 16) return 5;
  return 6;
}

/* ── Minimal zero-dependency RGBA -> PNG encoder ───────────────────────────── */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBytes, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBytes, data, crcBuf]);
}

function encodePngRgba(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type None
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }
  const idat = deflateSync(raw, { level: 6 });

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Convert bottom-up 1-byte-per-pixel overdraw hit counts into a top-down
 * colorized 7-band RGBA PNG buffer and compute summary distribution metrics.
 */
function buildHeatmapPngAndStats(width, height, hitsBottomUp) {
  const totalPixels = width * height;
  const rgba = Buffer.alloc(totalPixels * 4);
  const bandCounts = new Array(OVERDRAW_BANDS.length).fill(0);

  let sumHits = 0;
  let coveredPixels = 0;
  let peak = 0;

  for (let y = 0; y < height; y++) {
    // WebGL readPixels is bottom-up; flip Y for top-down PNG scanlines.
    const srcRow = (height - 1 - y) * width;
    const dstRow = y * width * 4;
    for (let x = 0; x < width; x++) {
      const hits = hitsBottomUp[srcRow + x];
      sumHits += hits;
      if (hits > 0) coveredPixels++;
      if (hits > peak) peak = hits;

      const bi = bandIndexForHits(hits);
      bandCounts[bi]++;
      const [r, g, b] = OVERDRAW_BANDS[bi].rgb;
      const off = dstRow + x * 4;
      rgba[off] = r;
      rgba[off + 1] = g;
      rgba[off + 2] = b;
      rgba[off + 3] = 255;
    }
  }

  const mean = totalPixels > 0 ? sumHits / totalPixels : 0;
  const onCovered = coveredPixels > 0 ? sumHits / coveredPixels : 0;
  const coveredPct = totalPixels > 0 ? (coveredPixels / totalPixels) * 100 : 0;

  const bands = {};
  for (let i = 0; i < OVERDRAW_BANDS.length; i++) {
    bands[OVERDRAW_BANDS[i].id] = {
      pixels: bandCounts[i],
      pct: Number(((bandCounts[i] / totalPixels) * 100).toFixed(2)),
      color: OVERDRAW_BANDS[i].hex,
    };
  }

  return {
    png: encodePngRgba(width, height, rgba),
    metrics: {
      mean: Number(mean.toFixed(4)),
      onCovered: Number(onCovered.toFixed(4)),
      peak,
      coveredPct: Number(coveredPct.toFixed(2)),
      coveredPixels,
      totalPixels,
      bands,
    },
  };
}

/* ── Preview server & Playwright helpers ───────────────────────────────────── */

function parsePositiveInt(value, flag) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) {
    throw new Error(`--${flag} must be a positive integer, got '${value}'`);
  }
  return n;
}

function getFreePort() {
  return new Promise((resolvePort, reject) => {
    const srv = createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 4173;
      srv.close(() => resolvePort(port));
    });
  });
}

async function waitForHttpReady(url, child, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`vite preview exited early with code ${child.exitCode}`);
    }
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server not listening yet
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for vite preview at ${url}`);
}

async function withVitePreview(port, fn) {
  await access(join(DIST, 'index.html')).catch(() => {
    throw new Error('Missing dist/index.html. Build the app first (`npm run build`).');
  });

  const resolvedPort = port ?? (await getFreePort());
  const viteBin = join(ROOT, 'node_modules', '.bin', 'vite');
  const cmd = existsSync(viteBin) ? viteBin : 'npx';
  const args = existsSync(viteBin)
    ? ['preview', '--host', '127.0.0.1', '--port', String(resolvedPort), '--strictPort']
    : ['vite', 'preview', '--host', '127.0.0.1', '--port', String(resolvedPort), '--strictPort'];

  const child = spawn(cmd, args, {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, FORCE_COLOR: '0' },
  });

  let stderrLog = '';
  child.stderr.on('data', (chunk) => {
    stderrLog += chunk.toString();
  });

  const url = `http://127.0.0.1:${resolvedPort}/`;
  try {
    await waitForHttpReady(url, child);
    return await fn(url);
  } catch (err) {
    if (stderrLog.trim()) {
      err.message += `\nvite preview stderr:\n${stderrLog.trim()}`;
    }
    throw err;
  } finally {
    if (child.exitCode === null) {
      child.kill('SIGTERM');
      await new Promise((r) => {
        const timer = setTimeout(() => {
          if (child.exitCode === null) child.kill('SIGKILL');
          r();
        }, 3000);
        child.once('exit', () => {
          clearTimeout(timer);
          r();
        });
      });
    }
  }
}

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    const pwPath = process.env.PLAYWRIGHT_PATH;
    if (pwPath && existsSync(pwPath)) {
      return await import(pathToFileURL(pwPath).href);
    }
    throw new Error('Playwright not found. Install with: npm install --no-save playwright', { cause: error });
  }
}

function resolveChromiumPath() {
  if (process.env.CHROMIUM_PATH && existsSync(process.env.CHROMIUM_PATH)) {
    return process.env.CHROMIUM_PATH;
  }
  if (existsSync(DEFAULT_CHROMIUM_PATH)) {
    return DEFAULT_CHROMIUM_PATH;
  }
  if (existsSync('/usr/bin/chromium')) {
    return '/usr/bin/chromium';
  }
  return undefined; // Fall back to Playwright's default bundled Chromium
}

function parseTransitions(arg) {
  const trimmed = arg.trim();
  if (!trimmed || trimmed.toLowerCase() === 'all') {
    return Object.keys(TRANSITION_PRESETS);
  }
  return trimmed
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((key) => {
      if (!Object.hasOwn(TRANSITION_PRESETS, key)) {
        throw new Error(
          `Unknown transition '${key}'. Available presets: ${Object.keys(TRANSITION_PRESETS).join(', ')} (or 'all').`,
        );
      }
      return key;
    });
}

function parseViews(viewsArg) {
  return viewsArg
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((token) => {
      const key = token.toLowerCase();
      if (Object.hasOwn(VIEW_PRESETS, key)) {
        return { name: key, ...VIEW_PRESETS[key] };
      }
      const numMatch = key.match(/^(?:t=)?(\d+(?:\.\d+)?)$/);
      if (numMatch) {
        const time = Number(numMatch[1]);
        return { name: `t${String(time).replace('.', '_')}`, label: `Timeline t=${time}s`, time };
      }
      throw new Error(
        `Unknown view '${token}'. Available presets: ${Object.keys(VIEW_PRESETS).join(', ')} (or numeric seconds like t=30).`,
      );
    });
}

/* ── In-page WebGL2 probe script (injected before page load) ───────────────── */

function installWebgl2Probe() {
  const probe = {
    gl: null,
    timerExt: null,
    rendererInfo: null,
    recording: false,
    recordingCompile: false,
    counts: {
      totalDrawCalls: 0,
      opaqueDrawCalls: 0,
      blendedDrawCalls: 0,
      depthWriteOffDrawCalls: 0,
      instancedDrawCalls: 0,
    },
    compileCounts: {
      compileShader: 0,
      linkProgram: 0,
      compileMs: 0,
      linkMs: 0,
    },
    resetCounts() {
      this.counts.totalDrawCalls = 0;
      this.counts.opaqueDrawCalls = 0;
      this.counts.blendedDrawCalls = 0;
      this.counts.depthWriteOffDrawCalls = 0;
      this.counts.instancedDrawCalls = 0;
    },
    resetCompileCounts() {
      this.compileCounts.compileShader = 0;
      this.compileCounts.linkProgram = 0;
      this.compileCounts.compileMs = 0;
      this.compileCounts.linkMs = 0;
    },
    async measureGpuFrame(renderFn) {
      const gl = this.gl;
      const ext = this.timerExt;
      if (!gl) {
        return { status: 'unavailable', gpuMs: null, reason: 'no_webgl2_context' };
      }
      if (!ext) {
        return { status: 'unavailable', gpuMs: null, reason: 'EXT_disjoint_timer_query_webgl2 not exposed' };
      }
      // Clear any stale disjoint flag before issuing our query.
      gl.getParameter(ext.GPU_DISJOINT_EXT);
      const query = gl.createQuery();
      if (!query) {
        return { status: 'unavailable', gpuMs: null, reason: 'createQuery failed' };
      }
      try {
        gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
        await renderFn();
        gl.endQuery(ext.TIME_ELAPSED_EXT);
        gl.flush();

        // WebGL2 spec forbids synchronous QUERY_RESULT_AVAILABLE on the same turn.
        for (let frame = 0; frame < 30; frame++) {
          await new Promise((r) => requestAnimationFrame(r));
          const available = gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE);
          const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
          if (disjoint) {
            return { status: 'unavailable', gpuMs: null, reason: 'gpu_disjoint' };
          }
          if (available) {
            const ns = gl.getQueryParameter(query, gl.QUERY_RESULT);
            return { status: 'ok', gpuMs: Number((ns / 1e6).toFixed(3)), reason: null };
          }
        }
        return { status: 'unavailable', gpuMs: null, reason: 'query_timeout' };
      } catch (err) {
        return { status: 'unavailable', gpuMs: null, reason: String(err?.message ?? err) };
      } finally {
        try { gl.deleteQuery(query); } catch { /* ignore */ }
      }
    },
  };

  window.__OVERDRAW_PROBE__ = probe;

  const origGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function patchedGetContext(type, attrs) {
    const ctx = origGetContext.call(this, type, attrs);
    if (ctx && type === 'webgl2' && !probe.gl) {
      probe.gl = ctx;
      probe.timerExt = ctx.getExtension('EXT_disjoint_timer_query_webgl2');
      const dbg = ctx.getExtension('WEBGL_debug_renderer_info');
      probe.rendererInfo = {
        version: ctx.getParameter(ctx.VERSION),
        vendor: dbg ? ctx.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : ctx.getParameter(ctx.VENDOR),
        renderer: dbg ? ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ctx.getParameter(ctx.RENDERER),
        timerQueryExtension: Boolean(probe.timerExt),
      };

      const recordDraw = (instanced) => {
        if (!probe.recording) return;
        probe.counts.totalDrawCalls++;
        if (instanced) probe.counts.instancedDrawCalls++;
        const blendOn = ctx.isEnabled(ctx.BLEND);
        const depthWriteOn = ctx.getParameter(ctx.DEPTH_WRITEMASK);
        if (blendOn) probe.counts.blendedDrawCalls++;
        else probe.counts.opaqueDrawCalls++;
        if (!depthWriteOn) probe.counts.depthWriteOffDrawCalls++;
      };

      for (const [fnName, instanced] of [
        ['drawElements', false],
        ['drawArrays', false],
        ['drawElementsInstanced', true],
        ['drawArraysInstanced', true],
      ]) {
        const orig = ctx[fnName];
        if (typeof orig === 'function') {
          ctx[fnName] = function wrappedDraw(...args) {
            recordDraw(instanced);
            return orig.apply(this, args);
          };
        }
      }

      const origCompileShader = ctx.compileShader;
      if (typeof origCompileShader === 'function') {
        ctx.compileShader = function wrappedCompileShader(...args) {
          if (!probe.recordingCompile) return origCompileShader.apply(this, args);
          const t0 = performance.now();
          const result = origCompileShader.apply(this, args);
          probe.compileCounts.compileShader++;
          probe.compileCounts.compileMs += performance.now() - t0;
          return result;
        };
      }

      const origLinkProgram = ctx.linkProgram;
      if (typeof origLinkProgram === 'function') {
        ctx.linkProgram = function wrappedLinkProgram(...args) {
          if (!probe.recordingCompile) return origLinkProgram.apply(this, args);
          const t0 = performance.now();
          const result = origLinkProgram.apply(this, args);
          probe.compileCounts.linkProgram++;
          probe.compileCounts.linkMs += performance.now() - t0;
          return result;
        };
      }
    }
    return ctx;
  };
}

/* ── Main profiling runner ─────────────────────────────────────────────────── */

async function main() {
  const { values } = parseArgs({
    options: {
      port: { type: 'string' },
      out: { type: 'string', default: '/tmp/overdraw' },
      quality: { type: 'string', default: 'medium' },
      views: { type: 'string', default: 'azarah,kiyor,heichal' },
      transitions: { type: 'string', default: 'all' },
      mode: { type: 'string', default: 'auto' },
      width: { type: 'string', default: '960' },
      height: { type: 'string', default: '540' },
      gpu: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
    strict: true,
  });

  if (values.help) {
    console.log([
      'Usage: node scripts/profile-overdraw.mjs [options]',
      '',
      'Options:',
      '  --port <n>            Port for vite preview (default: auto free port)',
      '  --out <dir>           Output directory for heatmaps & report (default: /tmp/overdraw)',
      '  --quality <tier>      low | medium | high (default: medium)',
      '  --views <list>        Comma-separated views (default: azarah,kiyor,heichal)',
      `                        Presets: ${Object.keys(VIEW_PRESETS).join(', ')} or numeric seconds (e.g. t=30)`,
      '  --transitions <list>  Comma-separated presets for --mode=transitions (default: all)',
      `                        Presets: ${Object.keys(TRANSITION_PRESETS).join(', ')}`,
      '  --mode <mode>         auto | overdraw | stats | transitions (default: auto)',
      '  --width <px>          Viewport width (default: 960)',
      '  --height <px>         Viewport height (default: 540)',
      '  --gpu                 Use hardware GPU instead of SwiftShader',
    ].join('\n'));
    return;
  }

  if (!VALID_QUALITIES.has(values.quality)) {
    throw new Error(`Invalid --quality '${values.quality}'. Expected one of: ${[...VALID_QUALITIES].join(', ')}`);
  }
  if (!VALID_MODES.has(values.mode)) {
    throw new Error(`Invalid --mode '${values.mode}'. Expected one of: ${[...VALID_MODES].join(', ')}`);
  }

  const port = values.port ? parsePositiveInt(values.port, 'port') : null;
  const width = parsePositiveInt(values.width, 'width');
  const height = parsePositiveInt(values.height, 'height');
  const outDir = resolve(values.out);
  const views = parseViews(values.views);
  const transitions = parseTransitions(values.transitions);

  await mkdir(outDir, { recursive: true });
  const { chromium } = await loadPlaywright();
  const executablePath = resolveChromiumPath();

  const launchArgs = values.gpu
    ? ['--disable-dev-shm-usage']
    : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'];

  await withVitePreview(port, async (url) => {
    const browser = await chromium.launch({
      headless: true,
      executablePath,
      args: launchArgs,
    });

    try {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
      page.setDefaultTimeout(180_000);
      await page.addInitScript(installWebgl2Probe);

      const pageErrors = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));

      const targetUrl = `${url}?hud=hidden&deterministic=1&autoplay=0&quality=${encodeURIComponent(values.quality)}`;
      await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__), { timeout: 60_000 });
      await page.evaluate(async (quality) => {
        const app = window.__TEMPLE_APP__;
        const timeout = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Viewer startup timed out')), 120_000),
        );
        await Promise.race([app.ready, timeout]);
        if (typeof app.setQuality === 'function') app.setQuality(quality);
        if (typeof app.setHudMode === 'function') app.setHudMode('hidden');
      }, values.quality);

      const envInfo = await page.evaluate(() => {
        const app = window.__TEMPLE_APP__;
        const hasSceneHook =
          typeof app.debugProfileScene === 'function' || Boolean(window.__TEMPLE_PROFILE_SCENE__);
        return {
          hasSceneHook,
          webgl: window.__OVERDRAW_PROBE__?.rendererInfo ?? null,
        };
      });

      const effectiveMode =
        values.mode === 'transitions'
          ? envInfo.hasSceneHook
            ? 'transitions'
            : (() => {
                throw new Error(
                  'Requested --mode=transitions, but window.__TEMPLE_APP__.debugProfileScene() is not exposed in dist/.',
                );
              })()
          : values.mode === 'stats'
            ? 'stats'
            : envInfo.hasSceneHook
              ? 'overdraw'
              : values.mode === 'overdraw'
                ? (() => {
                    throw new Error(
                      'Requested --mode=overdraw, but window.__TEMPLE_APP__.debugProfileScene() is not exposed in dist/. ' +
                        'See docs/PROFILING.md for the 3-line hook, or run with --mode=stats.',
                    );
                  })()
                : 'stats';

      if (effectiveMode === 'transitions') {
        console.log(
          `[profile-transitions] Warming initial scene (quality=${values.quality}, ${width}x${height}, ${transitions.length} transitions)...`,
        );
        await page.evaluate(async () => {
          const app = window.__TEMPLE_APP__;
          app.seek(25.0);
          await app.renderFrame();
          await app.renderFrame();
        });

        const transitionResults = await page.evaluate(async (presetNames) => {
          const app = window.__TEMPLE_APP__;
          const probe = window.__OVERDRAW_PROBE__;
          const ctx =
            typeof app.debugProfileScene === 'function'
              ? app.debugProfileScene()
              : window.__TEMPLE_PROFILE_SCENE__;
          const { THREE, renderer, scene } = ctx;

          const actions = {
            era_bayis_sheni: async (a) => a.setEra('bayis_sheni'),
            era_bayis_rishon: async (a) => a.setEra('bayis_rishon'),
            era_mishkan: async (a) => a.setEra('mishkan'),
            era_back_shlishi: async (a) => a.setEra('bayis_shlishi'),
            lighting_twilight: (a) => a.setLighting('twilight'),
            lighting_midday: (a) => a.setLighting('midday'),
            cutaway_on: async (a) => a.setSanctuaryCutaway(true),
            cutaway_off: async (a) => a.setSanctuaryCutaway(false),
            matmoniyos_on: async (a) => a.setMatmoniyos(true),
            matmoniyos_off: async (a) => a.setMatmoniyos(false),
            shittah_rashi: async (a) => a.setShittah('rashi_middos'),
            shittah_rambam: async (a) => a.setShittah('rambam_yechezkel'),
            studio_open_menorah: async (a) => a.openKeilimStudio('menorah', 0.4),
            studio_close_1: (a) => a.closeKeilimStudio(),
            studio_reopen_menorah: async (a) => a.openKeilimStudio('menorah', 0.4),
            studio_close_2: (a) => a.closeKeilimStudio(),
            event_sukkos: async (a) => a.startEvent('sukkos', 0),
            event_exit: (a) => a.exitSequence(),
            story_chanukah: async (a) => a.startStory('chanukah_menorah', 5),
            story_yoash: async (a) => a.startStory('yehoyada_yoash', 2),
            story_exit_shlishi: async (a) => a.setEra('bayis_shlishi'),
          };

          const round3 = (n) => Number(n.toFixed(3));
          const median = (nums) => {
            const sorted = [...nums].sort((a, b) => a - b);
            const mid = Math.floor(sorted.length / 2);
            return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
          };

          const extractKeyTags = (rawKey) => {
            const tags = new Set();
            const tbMatches = rawKey.match(/TB_[A-Z0-9_]+/g);
            if (tbMatches) for (const m of tbMatches) tags.add(m);
            const nplMatch = rawKey.match(/NUM_POINT_LIGHTS[^\s,]*/g);
            if (nplMatch) for (const m of nplMatch) tags.add(m);
            const parts = rawKey.split(',').filter(Boolean);
            for (const part of parts) {
              if (
                part.includes('customProgramCacheKey') ||
                part.startsWith('tb-') ||
                part.startsWith('kohanim-') ||
                part.startsWith('chanukah-') ||
                part.startsWith('present-day-') ||
                part.startsWith('modern-aerial-') ||
                part.startsWith('har-habayis-') ||
                part.startsWith('living-avodah-')
              ) {
                tags.add(part.slice(0, 80));
              }
            }
            return [...tags];
          };

          const snapshotPrograms = () => {
            const list = renderer?.info?.programs ?? [];
            return list.map((p) => ({
              name: String(p?.name ?? ''),
              cacheKey: String(p?.cacheKey ?? ''),
              usedTimes: Number(p?.usedTimes ?? 0),
            }));
          };

          const snapshotMaterials = () => {
            const sigs = new Map();
            const obcProto = THREE.Material.prototype.onBeforeCompile;
            scene.traverse((obj) => {
              if (!obj.visible || !(obj.isMesh || obj.isSprite || obj.isPoints) || !obj.material) return;
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              for (const m of mats) {
                if (!m) continue;
                let cacheKey = '';
                try {
                  cacheKey = typeof m.customProgramCacheKey === 'function' ? String(m.customProgramCacheKey()) : '';
                } catch {
                  cacheKey = '';
                }
                const sigObj = {
                  name: m.name || '',
                  type: m.type || '',
                  cacheKey,
                  defines: m.defines ? Object.keys(m.defines).sort() : [],
                  hasOBC: m.onBeforeCompile !== obcProto,
                };
                const key = JSON.stringify(sigObj);
                if (!sigs.has(key)) sigs.set(key, sigObj);
              }
            });
            return sigs;
          };

          const results = [];
          for (const name of presetNames) {
            const runTransition = actions[name];
            const beforeProgs = snapshotPrograms();
            const beforeProgKeys = new Set(beforeProgs.map((p) => p.cacheKey));
            const beforeProgCount = beforeProgs.length;
            const beforeMats = snapshotMaterials();

            probe.resetCompileCounts();
            probe.recordingCompile = true;
            const tTrans0 = performance.now();
            await runTransition(app);
            const transitionMs = round3(performance.now() - tTrans0);
            const transitionCompile = {
              compileShader: probe.compileCounts.compileShader,
              linkProgram: probe.compileCounts.linkProgram,
              compileMs: round3(probe.compileCounts.compileMs),
              linkMs: round3(probe.compileCounts.linkMs),
            };

            probe.resetCompileCounts();
            const tFirst0 = performance.now();
            await app.renderFrame();
            const firstRenderMs = round3(performance.now() - tFirst0);
            const firstFrameCompile = {
              compileShader: probe.compileCounts.compileShader,
              linkProgram: probe.compileCounts.linkProgram,
              compileMs: round3(probe.compileCounts.compileMs),
              linkMs: round3(probe.compileCounts.linkMs),
            };
            probe.recordingCompile = false;

            const steadySamples = [];
            for (let i = 0; i < 3; i++) {
              const ts0 = performance.now();
              await app.renderFrame();
              steadySamples.push(performance.now() - ts0);
            }
            const steadyRenderMs = round3(median(steadySamples));

            const afterProgs = snapshotPrograms();
            const afterMats = snapshotMaterials();
            const addedPrograms = afterProgs
              .filter((p) => !beforeProgKeys.has(p.cacheKey))
              .map((p) => ({
                name: p.name,
                usedTimes: p.usedTimes,
                keyTags: extractKeyTags(p.cacheKey),
                cacheKey: p.cacheKey.length > 240 ? `${p.cacheKey.slice(0, 240)}...` : p.cacheKey,
              }));

            const allAddedMaterials = [];
            for (const [k, sig] of afterMats.entries()) {
              if (!beforeMats.has(k)) allAddedMaterials.push(sig);
            }

            const totalCompileShader = transitionCompile.compileShader + firstFrameCompile.compileShader;
            const totalLinkProgram = transitionCompile.linkProgram + firstFrameCompile.linkProgram;
            const totalCompileMs = round3(
              transitionCompile.compileMs +
                transitionCompile.linkMs +
                firstFrameCompile.compileMs +
                firstFrameCompile.linkMs,
            );
            const firstFrameHitchMs = round3(firstRenderMs - steadyRenderMs);

            results.push({
              transition: name,
              transitionMs,
              firstRenderMs,
              steadyRenderMs,
              firstFrameHitchMs,
              transitionCompile,
              firstFrameCompile,
              totalCompileShader,
              totalLinkProgram,
              totalCompileMs,
              programsBefore: beforeProgCount,
              programsAfter: afterProgs.length,
              deltaPrograms: afterProgs.length - beforeProgCount,
              addedPrograms,
              addedMaterialsTotal: allAddedMaterials.length,
              addedMaterials: allAddedMaterials.slice(0, 40),
              stats: app.getStats(),
            });
          }

          return results;
        }, transitions);

        const pad = (s, n) => String(s).padEnd(n);
        const lpad = (s, n) => String(s).padStart(n);
        console.log(
          `\n${pad('transition', 24)} ${lpad('transMs', 8)} ${lpad('1stMs', 8)} ${lpad('stdMs', 8)} ${lpad('hitchMs', 8)} ${lpad('sh/ln', 8)} ${lpad('compMs', 8)} ${pad('programs', 16)}`,
        );
        console.log('-'.repeat(96));
        for (const r of transitionResults) {
          const sign = r.deltaPrograms >= 0 ? `+${r.deltaPrograms}` : String(r.deltaPrograms);
          console.log(
            `${pad(r.transition, 24)} ${lpad(r.transitionMs.toFixed(1), 8)} ${lpad(r.firstRenderMs.toFixed(1), 8)} ${lpad(r.steadyRenderMs.toFixed(1), 8)} ${lpad(r.firstFrameHitchMs.toFixed(1), 8)} ${lpad(`${r.totalCompileShader}/${r.totalLinkProgram}`, 8)} ${lpad(r.totalCompileMs.toFixed(1), 8)} ${pad(`${r.programsBefore}->${r.programsAfter} (${sign})`, 16)}`,
          );
        }

        const ranked = [...transitionResults].sort(
          (a, b) =>
            b.totalCompileMs - a.totalCompileMs ||
            b.deltaPrograms - a.deltaPrograms ||
            b.firstFrameHitchMs - a.firstFrameHitchMs,
        );
        console.log('\nTop transitions by compileMs / +programs / hitchMs:');
        for (const r of ranked.slice(0, 8)) {
          const sign = r.deltaPrograms >= 0 ? `+${r.deltaPrograms}` : String(r.deltaPrograms);
          console.log(
            `  - ${r.transition}: compileMs=${r.totalCompileMs.toFixed(1)}ms, deltaPrograms=${sign}, hitchMs=${r.firstFrameHitchMs.toFixed(1)}ms, sh/ln=${r.totalCompileShader}/${r.totalLinkProgram}, addedMats=${r.addedMaterialsTotal}`,
          );
        }

        const report = {
          generatedAt: new Date().toISOString(),
          mode: 'transitions',
          quality: values.quality,
          viewport: { width, height },
          gpuBackend: values.gpu ? 'hardware' : 'swiftshader',
          chromiumPath: executablePath ?? 'playwright-default',
          webgl: envInfo.webgl,
          transitions: transitionResults.map((r) => ({
            ...r,
            label: TRANSITION_PRESETS[r.transition] ?? r.transition,
          })),
          rankedByImpact: ranked.map((r) => r.transition),
          pageErrors,
        };

        const reportPath = join(outDir, 'transitions-report.json');
        await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
        console.log(`\nReport written to ${reportPath}`);

        if (pageErrors.length > 0) {
          console.error(`Encountered ${pageErrors.length} page error(s):\n${pageErrors.join('\n')}`);
          process.exitCode = 1;
        }
        return;
      }

      if (effectiveMode === 'stats' && values.mode === 'auto') {
        console.log(
          '[profile-overdraw] Note: window.__TEMPLE_APP__.debugProfileScene() not present in dist/ — falling back to --mode=stats. See docs/PROFILING.md for the 3-line scene hook.',
        );
      }

      const viewResults = [];

      for (const view of views) {
        // Position camera at the requested timeline view and warm one frame.
        await page.evaluate(async (time) => {
          const app = window.__TEMPLE_APP__;
          app.seek(time);
          await app.renderFrame();
        }, view.time);

        // Measure draw-call breakdown, CPU renderFrame time, stats, and GPU timer query.
        const frameStats = await page.evaluate(async () => {
          const app = window.__TEMPLE_APP__;
          const probe = window.__OVERDRAW_PROBE__;
          probe.resetCounts();
          probe.recording = true;
          const t0 = performance.now();
          await app.renderFrame();
          const cpuMs = Number((performance.now() - t0).toFixed(3));
          probe.recording = false;
          const drawBreakdown = { ...probe.counts };
          const appStats = app.getStats();

          const gpuTiming = await probe.measureGpuFrame(() => app.renderFrame());
          return { cpuMs, appStats, drawBreakdown, gpuTiming };
        });

        let overdrawMetrics = null;
        let imagePath = null;

        if (effectiveMode === 'overdraw') {
          // Run the 7-band fragment-overdraw pass inside the live Three.js scene.
          const rawPass = await page.evaluate(({ w, h }) => {
            const app = window.__TEMPLE_APP__;
            const ctx =
              typeof app.debugProfileScene === 'function'
                ? app.debugProfileScene()
                : window.__TEMPLE_PROFILE_SCENE__;
            const { THREE, renderer, scene, camera } = ctx;

            const isSkyObject = (obj, mat) =>
              obj.name === 'sky' ||
              mat?.name === 'sky-dome' ||
              mat?.name === 'sky-bake' ||
              mat?.name === 'sky';

            const isVfxMaterial = (mat, obj) => {
              if (!mat || isSkyObject(obj, mat)) return false;
              if (obj.isSprite || obj.isPoints) return true;
              if (mat.transparent) return true;
              if (mat.blending === THREE.AdditiveBlending) return true;
              if (mat.depthWrite === false) return true;
              if (mat.isShaderMaterial) return true;
              if (mat.alphaTest > 0 && mat.side === THREE.DoubleSide) return true;
              return false;
            };

            const counterCache = new Map();
            const getCounterMaterial = (origMat, obj) => {
              const kind = obj.isPoints ? 'points' : obj.isSprite ? 'sprite' : 'mesh';
              const side = origMat?.side ?? THREE.FrontSide;
              const depthTest = origMat?.depthTest !== false;
              const key = `${kind}|${side}|${depthTest ? 1 : 0}`;
              const existing = counterCache.get(key);
              if (existing) return existing;

              let vertexShader;
              if (kind === 'sprite') {
                vertexShader = `
                  void main() {
                    vec4 mvPosition = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
                    vec2 scale = vec2(
                      length(vec3(modelMatrix[0].x, modelMatrix[0].y, modelMatrix[0].z)),
                      length(vec3(modelMatrix[1].x, modelMatrix[1].y, modelMatrix[1].z))
                    );
                    mvPosition.xy += position.xy * scale;
                    gl_Position = projectionMatrix * mvPosition;
                  }
                `;
              } else if (kind === 'points') {
                vertexShader = `
                  void main() {
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = 2.0;
                  }
                `;
              } else {
                vertexShader = `
                  void main() {
                    vec4 transformed = vec4(position, 1.0);
                    #ifdef USE_INSTANCING
                      transformed = instanceMatrix * transformed;
                    #endif
                    gl_Position = projectionMatrix * modelViewMatrix * transformed;
                  }
                `;
              }

              const mat = new THREE.ShaderMaterial({
                name: `overdraw-counter-${key}`,
                vertexShader,
                fragmentShader: `
                  void main() {
                    gl_FragColor = vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 1.0);
                  }
                `,
                transparent: true,
                depthWrite: false,
                depthTest,
                side,
                blending: THREE.CustomBlending,
                blendEquation: THREE.AddEquation,
                blendSrc: THREE.OneFactor,
                blendDst: THREE.OneFactor,
                toneMapped: false,
              });
              counterCache.set(key, mat);
              return mat;
            };

            const savedColorWrite = new Map();
            const savedMaterials = [];
            let vfxMeshCount = 0;
            let occluderMeshCount = 0;

            scene.traverse((obj) => {
              if (!obj.visible || !(obj.isMesh || obj.isSprite || obj.isPoints) || !obj.material) return;
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];

              let anyVfx = false;
              for (const m of mats) {
                if (isVfxMaterial(m, obj)) {
                  anyVfx = true;
                  break;
                }
              }

              if (anyVfx) {
                vfxMeshCount++;
                savedMaterials.push([obj, obj.material]);
                if (Array.isArray(obj.material)) {
                  obj.material = obj.material.map((m) =>
                    isVfxMaterial(m, obj) ? getCounterMaterial(m, obj) : m,
                  );
                } else {
                  obj.material = getCounterMaterial(obj.material, obj);
                }
              } else {
                occluderMeshCount++;
                for (const m of mats) {
                  if (m && !savedColorWrite.has(m)) {
                    savedColorWrite.set(m, m.colorWrite);
                    m.colorWrite = false;
                  }
                }
              }
            });

            const rt = new THREE.WebGLRenderTarget(w, h, {
              type: THREE.UnsignedByteType,
              format: THREE.RGBAFormat,
              depthBuffer: true,
              stencilBuffer: false,
            });

            const prevTarget = renderer.getRenderTarget();
            const prevToneMapping = renderer.toneMapping;
            const prevOutputColorSpace = renderer.outputColorSpace;
            const prevAutoClear = renderer.autoClear;
            const prevClearColor = renderer.getClearColor(new THREE.Color());
            const prevClearAlpha = renderer.getClearAlpha();
            const prevShadowEnabled = renderer.shadowMap.enabled;

            let hitsBase64 = '';
            try {
              renderer.shadowMap.enabled = false;
              renderer.toneMapping = THREE.NoToneMapping;
              renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
              renderer.autoClear = false;
              renderer.setRenderTarget(rt);
              renderer.setClearColor(0x000000, 0);
              renderer.clear(true, true, false);
              renderer.render(scene, camera);

              const rgba = new Uint8Array(w * h * 4);
              renderer.readRenderTargetPixels(rt, 0, 0, w, h, rgba);

              // Extract R channel (exact integer hit count 0..255) and base64-encode compactly.
              const hits = new Uint8Array(w * h);
              for (let i = 0; i < hits.length; i++) hits[i] = rgba[i * 4];
              let bin = '';
              const chunk = 0x8000;
              for (let i = 0; i < hits.length; i += chunk) {
                bin += String.fromCharCode(...hits.subarray(i, i + chunk));
              }
              hitsBase64 = btoa(bin);
            } finally {
              renderer.setRenderTarget(prevTarget);
              renderer.toneMapping = prevToneMapping;
              renderer.outputColorSpace = prevOutputColorSpace;
              renderer.autoClear = prevAutoClear;
              renderer.setClearColor(prevClearColor, prevClearAlpha);
              renderer.shadowMap.enabled = prevShadowEnabled;

              for (const [obj, origMat] of savedMaterials) obj.material = origMat;
              for (const [mat, prevCW] of savedColorWrite) mat.colorWrite = prevCW;
              for (const mat of counterCache.values()) mat.dispose();
              rt.dispose();
            }

            return { hitsBase64, vfxMeshCount, occluderMeshCount };
          }, { w: width, h: height });

          const hitsBuf = Buffer.from(rawPass.hitsBase64, 'base64');
          const { png, metrics } = buildHeatmapPngAndStats(width, height, hitsBuf);
          imagePath = join(outDir, `${view.name}-overdraw.png`);
          await writeFile(imagePath, png);
          overdrawMetrics = {
            ...metrics,
            vfxMeshCount: rawPass.vfxMeshCount,
            occluderMeshCount: rawPass.occluderMeshCount,
          };
        } else {
          imagePath = join(outDir, `${view.name}-preview.png`);
          await page.screenshot({ path: imagePath, type: 'png' });
        }

        const gpuLabel =
          frameStats.gpuTiming.status === 'ok'
            ? `${frameStats.gpuTiming.gpuMs} ms`
            : `unavailable (${frameStats.gpuTiming.reason})`;

        if (overdrawMetrics) {
          console.log(
            `[${view.name}] mean=${overdrawMetrics.mean.toFixed(3)}x  onCovered=${overdrawMetrics.onCovered.toFixed(2)}x  peak=${overdrawMetrics.peak}  covered=${overdrawMetrics.coveredPct.toFixed(1)}%  calls=${frameStats.appStats.calls}  tris=${frameStats.appStats.triangles}  gpu=${gpuLabel}  -> ${imagePath}`,
          );
        } else {
          console.log(
            `[${view.name}] mode=stats  calls=${frameStats.appStats.calls} (blended=${frameStats.drawBreakdown.blendedDrawCalls}, depthWriteOff=${frameStats.drawBreakdown.depthWriteOffDrawCalls})  tris=${frameStats.appStats.triangles}  progs=${frameStats.appStats.programs}  cpu=${frameStats.cpuMs} ms  gpu=${gpuLabel}  -> ${imagePath}`,
          );
        }

        viewResults.push({
          view: view.name,
          label: view.label,
          time: view.time,
          image: imagePath,
          stats: frameStats.appStats,
          drawBreakdown: frameStats.drawBreakdown,
          cpuRenderMs: frameStats.cpuMs,
          gpuTiming: frameStats.gpuTiming,
          overdraw: overdrawMetrics,
        });
      }

      const report = {
        generatedAt: new Date().toISOString(),
        mode: effectiveMode,
        quality: values.quality,
        viewport: { width, height },
        gpuBackend: values.gpu ? 'hardware' : 'swiftshader',
        chromiumPath: executablePath ?? 'playwright-default',
        webgl: envInfo.webgl,
        legend: OVERDRAW_BANDS.map(({ id, label, hex }) => ({ band: id, label, color: hex })),
        views: viewResults,
        pageErrors,
      };

      const reportPath = join(outDir, 'overdraw-report.json');
      await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
      console.log(`\nReport written to ${reportPath}`);

      if (pageErrors.length > 0) {
        console.error(`Encountered ${pageErrors.length} page error(s):\n${pageErrors.join('\n')}`);
        process.exitCode = 1;
      }
    } finally {
      await browser.close();
    }
  });
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
