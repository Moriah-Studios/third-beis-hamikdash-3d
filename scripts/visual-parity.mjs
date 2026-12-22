#!/usr/bin/env node
/**
 * Pixel-diff and WebGL2/WebGPU parity verification CLI.
 *
 * Subcommands:
 *   diff <refPath> <candPath>   Compare PNG files or directories (no browser required).
 *   capture                     Capture deterministic PNGs from dist/ on one backend.
 *   parity                      Capture matched WebGL2 + WebGPU frames and diff them.
 *
 * Examples:
 *   npm run visual:diff -- docs/renders/a.png docs/renders/b.png --out=out/diff
 *   node scripts/visual-parity.mjs capture --renderer=webgl --out=out/baseline
 *   npm run visual:parity -- --views=mount,azarah,heichal,devir --out=out/visual-parity
 */
import { existsSync } from 'node:fs';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
  DEFAULT_DIFF_GAIN,
  compareDirectories,
  compareImages,
  formatMetricsTable,
  serializeMetrics,
} from './lib/pixelDiff.mjs';
import { positiveInteger, withServer } from './render-stills.mjs';

export const PARITY_VIEWS = {
  mount: {
    label: 'Mount of Olives Dawn (sky Rayleigh/Mie + terrain aerial)',
    time: 4,
  },
  azarah: {
    label: 'Azarah, Mizbeach & Kiyor (limestone macro + fire/smoke/shadows)',
    time: 30,
  },
  ulam: {
    label: 'Ulam & Heichal Vista (stonework + warm contact shade)',
    time: 44,
  },
  heichal: {
    label: 'Heichal Menorah & Gilded Floor (tangent micro-normals + reflection probe)',
    time: 53,
  },
  shulchan: {
    label: 'Shulchan & Lechem HaPanim (gilded interior + hero vessel)',
    time: 57,
    camera: [[-44.63, 5.82, -1.88], [-47.52, 5.24, -3.04], 49],
  },
  devir: {
    label: 'Kodesh HaKodashim (Devir probe + Aron/Keruvim)',
    time: 67,
  },
};

export const DEFAULT_VIEWS = ['mount', 'azarah', 'heichal', 'devir'];

const SOFTWARE_ADAPTER_RE = /swiftshader|llvmpipe|lavapipe|softpipe|basic render driver|software/i;
const SYSTEM_CHROMIUM_CANDIDATES = ['/usr/bin/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium-browser'];

export function isSoftwareAdapter(adapterInfo) {
  if (!adapterInfo) return false;
  const hay = [
    adapterInfo.vendor,
    adapterInfo.architecture,
    adapterInfo.device,
    adapterInfo.description,
  ]
    .filter(Boolean)
    .join(' ');
  return SOFTWARE_ADAPTER_RE.test(hay);
}

function parseOptionalNumber(raw, flagName) {
  if (raw === undefined) return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    throw new Error(`--${flagName} must be a finite number (got "${raw}")`);
  }
  return value;
}

function parseThresholds(values) {
  return {
    minPsnrDb: parseOptionalNumber(values['min-psnr'], 'min-psnr'),
    maxMae: parseOptionalNumber(values['max-mae'], 'max-mae'),
    maxLinearRmse: parseOptionalNumber(values['max-linear-rmse'], 'max-linear-rmse'),
    maxHighlightLinearRmse: parseOptionalNumber(values['max-highlight-rmse'], 'max-highlight-rmse'),
    maxChannelDiff: parseOptionalNumber(values['max-channel-diff'], 'max-channel-diff'),
  };
}

function parseViewList(raw) {
  if (!raw) return [...DEFAULT_VIEWS];
  if (raw === 'all') return Object.keys(PARITY_VIEWS);
  const views = raw.split(',').map((s) => s.trim()).filter(Boolean);
  if (views.length === 0) {
    throw new Error('--views must specify at least one view or "all"');
  }
  for (const name of views) {
    if (!Object.hasOwn(PARITY_VIEWS, name)) {
      throw new Error(`Unknown view "${name}". Valid views: ${Object.keys(PARITY_VIEWS).join(', ')}, all`);
    }
  }
  return views;
}

function printHelp() {
  console.log([
    'Usage: node scripts/visual-parity.mjs <command> [options]',
    '',
    'Commands:',
    '  diff <refPath> <candPath>   Compare PNG files or directories (zero browser dependency).',
    '  capture                     Capture deterministic PNGs from dist/ on one backend.',
    '  parity                      Capture matched WebGL2 + WebGPU frames and diff them.',
    '',
    'Shared diff options:',
    `  --out=<dir>                 Output directory for diff/, triptych/, and report.json.`,
    `  --gain=<n>                  Amplification factor for diff PNGs (default ${DEFAULT_DIFF_GAIN}).`,
    '  --highlight-pct=<pct>       Brightest reference pixel percentage (default 10).',
    '  --min-psnr=<dB>             Fail if PSNR drops below threshold.',
    '  --max-mae=<val>             Fail if 8-bit MAE exceeds threshold.',
    '  --max-linear-rmse=<val>     Fail if linear-light RMSE exceeds threshold.',
    '  --max-highlight-rmse=<val>  Fail if brightest-N% linear RMSE exceeds threshold.',
    '  --max-channel-diff=<val>    Fail if max absolute channel delta exceeds threshold.',
    '  --allow-extra               Allow extra unmatched PNGs in directory diff mode.',
    '  --no-diff                   Skip writing amplified diff PNGs.',
    '  --no-triptych               Skip writing side-by-side triptych PNGs.',
    '  --json                      Print machine-readable JSON output.',
    '',
    'Browser capture & parity options:',
    '  --renderer=<webgl|webgpu>   Backend for capture mode (default webgl).',
    `  --views=<csv|all>           Views to capture (default ${DEFAULT_VIEWS.join(',')}).`,
    `                              Available: ${Object.keys(PARITY_VIEWS).join(', ')}`,
    '  --width=<px>                Viewport width (default 960).',
    '  --height=<px>               Viewport height (default 540).',
    '  --quality=<preset>          Quality preset query param (default high).',
    '  --gpu                       Use hardware GPU instead of SwiftShader software backend.',
    '  --allow-software            Explicitly allow SwiftShader Vulkan for WebGPU.',
    '  --strict-webgpu             Exit 1 (instead of 2) if WebGPU falls back to WebGL2.',
    '  --chromium=<path>           Custom Chromium executable path.',
  ].join('\n'));
}

function browserArgsFor(renderer, { gpu, allowSoftware }) {
  if (renderer === 'webgpu') {
    if (gpu && !allowSoftware) {
      return ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--disable-dev-shm-usage'];
    }
    return [
      '--enable-unsafe-webgpu',
      '--enable-features=Vulkan',
      '--use-vulkan=swiftshader',
      '--enable-unsafe-swiftshader',
      '--disable-gpu-sandbox',
      '--disable-dev-shm-usage',
    ];
  }
  if (gpu) return ['--disable-dev-shm-usage'];
  return ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'];
}

async function launchChromium(chromium, args, explicitPath) {
  const configured = explicitPath || process.env.CHROMIUM_EXECUTABLE_PATH;
  if (configured) {
    return chromium.launch({ headless: true, executablePath: configured, args });
  }
  try {
    return await chromium.launch({ headless: true, args });
  } catch (err) {
    for (const candidate of SYSTEM_CHROMIUM_CANDIDATES) {
      if (existsSync(candidate)) {
        return chromium.launch({ headless: true, executablePath: candidate, args });
      }
    }
    throw err;
  }
}

async function writeJson(filePath, data) {
  await mkdir(resolve(filePath, '..'), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function serializeSummary(summary) {
  return {
    ...summary,
    worstPsnrDb: summary.worstPsnrDb === Infinity
      ? null
      : (summary.worstPsnrDb === null ? null : Math.round(summary.worstPsnrDb * 1000) / 1000),
    maxMae: Math.round(summary.maxMae * 10000) / 10000,
    maxLinearRmse: Math.round(summary.maxLinearRmse * 1e6) / 1e6,
    maxHighlightLinearRmse: Math.round(summary.maxHighlightLinearRmse * 1e6) / 1e6,
  };
}

function printFailures(results) {
  for (const row of results) {
    if (!row.evaluation.passed) {
      console.error(`  FAIL ${row.label ?? row.name}: ${row.evaluation.failures.join('; ')}`);
    }
  }
}

async function runDiff(positionals, values) {
  if (positionals.length < 2) {
    throw new Error('diff requires <refPath> and <candPath>. Run with --help for usage.');
  }
  const [refPath, candPath] = positionals;
  const gain = parseOptionalNumber(values.gain, 'gain') ?? DEFAULT_DIFF_GAIN;
  const highlightPct = parseOptionalNumber(values['highlight-pct'], 'highlight-pct') ?? 10;
  if (highlightPct <= 0 || highlightPct > 100) {
    throw new Error(`--highlight-pct must be in (0, 100] (got ${highlightPct})`);
  }
  const highlightFraction = highlightPct / 100;
  const thresholds = parseThresholds(values);
  const outDir = values.out ? resolve(values.out) : null;
  const writeDiff = !values['no-diff'];
  const writeTriptych = !values['no-triptych'];

  let statA;
  let statB;
  try {
    statA = await stat(refPath);
  } catch {
    throw new Error(`Reference path does not exist: ${refPath}`);
  }
  try {
    statB = await stat(candPath);
  } catch {
    throw new Error(`Candidate path does not exist: ${candPath}`);
  }

  if (statA.isFile() !== statB.isFile()) {
    throw new Error(`Cannot compare a file against a directory: ${refPath} vs ${candPath}`);
  }

  if (statA.isFile()) {
    const res = await compareImages(refPath, candPath, {
      gain,
      highlightFraction,
      diffPath: outDir && writeDiff ? join(outDir, 'diff.png') : null,
      triptychPath: outDir && writeTriptych ? join(outDir, 'triptych.png') : null,
      thresholds,
    });
    const report = {
      mode: 'diff',
      kind: 'file',
      refPath,
      candPath,
      gain,
      highlightFraction,
      thresholds,
      passed: res.evaluation.passed,
      metrics: serializeMetrics(res.metrics),
      evaluation: res.evaluation,
      diffPath: res.diffPath,
      triptychPath: res.triptychPath,
      timestamp: new Date().toISOString(),
    };
    if (outDir) await writeJson(join(outDir, 'report.json'), report);

    if (values.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(formatMetricsTable([{ label: basename(candPath), metrics: res.metrics, evaluation: res.evaluation }]));
      if (res.metrics.exactMatch) console.log('\nExact RGB match (SHA-256 identical).');
      if (outDir) console.log(`\nWrote artifacts to ${outDir}`);
      printFailures([{ label: basename(candPath), evaluation: res.evaluation }]);
    }
    return report.passed ? 0 : 1;
  }

  const dirRes = await compareDirectories(refPath, candPath, {
    gain,
    highlightFraction,
    outDir,
    writeDiff,
    writeTriptych,
    thresholds,
    allowExtra: Boolean(values['allow-extra']),
  });
  const report = {
    mode: 'diff',
    kind: 'directory',
    dirA: dirRes.dirA,
    dirB: dirRes.dirB,
    gain,
    highlightFraction,
    thresholds,
    matchedCount: dirRes.matchedCount,
    onlyInA: dirRes.onlyInA,
    onlyInB: dirRes.onlyInB,
    summary: serializeSummary(dirRes.summary),
    results: dirRes.results.map((r) => ({
      name: r.name,
      metrics: serializeMetrics(r.metrics),
      evaluation: r.evaluation,
      diffPath: r.diffPath,
      triptychPath: r.triptychPath,
    })),
    passed: dirRes.passed,
    timestamp: new Date().toISOString(),
  };
  if (outDir) await writeJson(join(outDir, 'report.json'), report);

  if (values.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    if (dirRes.results.length > 0) {
      console.log(formatMetricsTable(dirRes.results.map((r) => ({ label: r.name, metrics: r.metrics, evaluation: r.evaluation }))));
    } else {
      console.log('No matched PNG files found.');
    }
    if (dirRes.onlyInA.length > 0) console.log(`Only in reference: ${dirRes.onlyInA.join(', ')}`);
    if (dirRes.onlyInB.length > 0) console.log(`Only in candidate: ${dirRes.onlyInB.join(', ')}`);
    if (outDir) console.log(`\nWrote artifacts to ${outDir}`);
    printFailures(dirRes.results.map((r) => ({ label: r.name, evaluation: r.evaluation })));
  }
  return report.passed ? 0 : 1;
}

async function captureBackend({ chromium, url }, {
  renderer,
  outDir,
  views,
  width,
  height,
  quality,
  gpu,
  allowSoftware,
  chromiumPath,
  strictWebGpu,
}) {
  const args = browserArgsFor(renderer, { gpu, allowSoftware });
  const browser = await launchChromium(chromium, args, chromiumPath);
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    page.setDefaultTimeout(180_000);
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    const swFlag = renderer === 'webgpu' && allowSoftware ? '&force_sw_webgpu=1' : '';
    const qs = `?renderer=${encodeURIComponent(renderer)}${swFlag}&hud=hidden&deterministic=1&autoplay=0&quality=${encodeURIComponent(quality)}`;
    await page.goto(`${url}${qs}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__), { timeout: 60_000 });
    await page.evaluate(async () => {
      const app = window.__TEMPLE_APP__;
      const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Viewer startup timed out')), 180_000));
      await Promise.race([app.ready, timeout]);
      const canvas = document.querySelector('#app canvas');
      if (canvas) {
        canvas.addEventListener('webglcontextlost', () => {
          window.contextLost = true;
        });
      }
    });

    const gpuReport = await page.evaluate(() => window.__TEMPLE_APP__.getGpuReport());
    const softwareAdapter = isSoftwareAdapter(gpuReport.adapterInfo);

    if (renderer === 'webgpu' && gpuReport.activeBackend !== 'webgpu') {
      return {
        status: 'webgpu_unavailable',
        exitCode: strictWebGpu ? 1 : 2,
        requestedRenderer: renderer,
        activeBackend: gpuReport.activeBackend,
        fallbackReason: gpuReport.fallbackReason ?? 'WebGPU did not initialize and fell back to WebGL2.',
        adapterInfo: gpuReport.adapterInfo ?? null,
        isSoftwareAdapter: softwareAdapter,
        sceneShaderAudit: gpuReport.sceneShaderAudit ?? null,
        views: [],
        errors,
      };
    }

    if (gpuReport.activeBackend === 'webgpu') {
      const fallbacks = gpuReport.sceneShaderAudit?.tslFallbackMaterials ?? 0;
      if (fallbacks !== 0) {
        return {
          status: 'tsl_fallback_detected',
          exitCode: 1,
          requestedRenderer: renderer,
          activeBackend: gpuReport.activeBackend,
          fallbackReason: `Expected 0 tslFallbackMaterials on WebGPU, found ${fallbacks}.`,
          adapterInfo: gpuReport.adapterInfo ?? null,
          isSoftwareAdapter: softwareAdapter,
          sceneShaderAudit: gpuReport.sceneShaderAudit ?? null,
          views: [],
          errors,
        };
      }
    }

    await mkdir(outDir, { recursive: true });
    const capturedViews = [];
    for (const viewName of views) {
      const view = PARITY_VIEWS[viewName];
      const telemetry = await page.evaluate(async ({ time, camera, isWebGpu }) => {
        if (window.contextLost) throw new Error('WebGL/WebGPU context lost');
        const app = window.__TEMPLE_APP__;
        app.setHudMode('hidden');
        app.seek(time);
        if (camera) app.setCamera(...camera);
        await Promise.resolve(app.renderFrame());
        if (isWebGpu) {
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        }
        return {
          exposure: app.getExposure(),
          stats: app.getStats(),
        };
      }, { time: view.time, camera: view.camera ?? null, isWebGpu: renderer === 'webgpu' });

      const outFile = join(outDir, `${viewName}.png`);
      await page.screenshot({ path: outFile, type: 'png' });
      capturedViews.push({
        name: viewName,
        label: view.label,
        time: view.time,
        file: outFile,
        exposure: telemetry.exposure,
        stats: telemetry.stats,
      });
    }

    if (errors.length > 0) {
      throw new Error(`Uncaught runtime errors during ${renderer} capture:\n${errors.join('\n')}`);
    }

    return {
      status: 'ok',
      exitCode: 0,
      requestedRenderer: renderer,
      activeBackend: gpuReport.activeBackend,
      fallbackReason: gpuReport.fallbackReason ?? null,
      adapterInfo: gpuReport.adapterInfo ?? null,
      isSoftwareAdapter: softwareAdapter,
      sceneShaderAudit: gpuReport.sceneShaderAudit ?? null,
      views: capturedViews,
      errors,
    };
  } finally {
    await browser.close();
  }
}

async function runCapture(values) {
  if (!values.out) {
    throw new Error('capture requires --out=<dir>. Run with --help for usage.');
  }
  const renderer = values.renderer ?? 'webgl';
  if (renderer !== 'webgl' && renderer !== 'webgpu') {
    throw new Error(`--renderer must be "webgl" or "webgpu" (got "${renderer}")`);
  }
  const outDir = resolve(values.out);
  const views = parseViewList(values.views);
  const width = positiveInteger(values.width ?? '960', 'width');
  const height = positiveInteger(values.height ?? '540', 'height');
  const quality = values.quality ?? 'high';
  const gpu = Boolean(values.gpu);
  const allowSoftware = Boolean(values['allow-software']);
  const strictWebGpu = Boolean(values['strict-webgpu']);

  const result = await withServer((server) => captureBackend(server, {
    renderer,
    outDir,
    views,
    width,
    height,
    quality,
    gpu,
    allowSoftware,
    chromiumPath: values.chromium,
    strictWebGpu,
  }));

  const manifest = {
    mode: 'capture',
    status: result.status,
    requestedRenderer: result.requestedRenderer,
    activeBackend: result.activeBackend,
    fallbackReason: result.fallbackReason,
    adapterInfo: result.adapterInfo,
    isSoftwareAdapter: result.isSoftwareAdapter,
    sceneShaderAudit: result.sceneShaderAudit,
    quality,
    width,
    height,
    views: result.views,
    timestamp: new Date().toISOString(),
  };
  await writeJson(join(outDir, 'manifest.json'), manifest);

  if (values.json) {
    console.log(JSON.stringify(manifest, null, 2));
  } else if (result.status !== 'ok') {
    console.error(`Capture aborted (${result.status}): ${result.fallbackReason}`);
  } else {
    if (result.isSoftwareAdapter) {
      console.log(`Notice: software adapter detected (${result.adapterInfo?.description ?? 'software'}).`);
    }
    console.log(`Captured ${result.views.length} ${result.activeBackend} view(s) to ${outDir}`);
  }
  return result.exitCode;
}

async function runParity(values) {
  const outDir = resolve(values.out ?? 'out/visual-parity');
  const views = parseViewList(values.views);
  const width = positiveInteger(values.width ?? '960', 'width');
  const height = positiveInteger(values.height ?? '540', 'height');
  const quality = values.quality ?? 'high';
  const gain = parseOptionalNumber(values.gain, 'gain') ?? DEFAULT_DIFF_GAIN;
  const highlightPct = parseOptionalNumber(values['highlight-pct'], 'highlight-pct') ?? 10;
  if (highlightPct <= 0 || highlightPct > 100) {
    throw new Error(`--highlight-pct must be in (0, 100] (got ${highlightPct})`);
  }
  const highlightFraction = highlightPct / 100;
  const thresholds = parseThresholds(values);
  const gpu = Boolean(values.gpu);
  const allowSoftware = Boolean(values['allow-software']);
  const strictWebGpu = Boolean(values['strict-webgpu']);
  const writeDiff = !values['no-diff'];
  const writeTriptych = !values['no-triptych'];

  const webglDir = join(outDir, 'webgl2');
  const webgpuDir = join(outDir, 'webgpu');

  const { webglResult, webgpuResult } = await withServer(async (server) => {
    const webglCapture = await captureBackend(server, {
      renderer: 'webgl',
      outDir: webglDir,
      views,
      width,
      height,
      quality,
      gpu,
      allowSoftware,
      chromiumPath: values.chromium,
      strictWebGpu,
    });
    const webgpuCapture = await captureBackend(server, {
      renderer: 'webgpu',
      outDir: webgpuDir,
      views,
      width,
      height,
      quality,
      gpu,
      allowSoftware,
      chromiumPath: values.chromium,
      strictWebGpu,
    });
    return { webglResult: webglCapture, webgpuResult: webgpuCapture };
  });

  if (webgpuResult.activeBackend !== 'webgpu') {
    const report = {
      mode: 'parity',
      status: 'webgpu_unavailable',
      fallbackReason: webgpuResult.fallbackReason,
      quality,
      width,
      height,
      views,
      webgl2: {
        activeBackend: webglResult.activeBackend,
        adapterInfo: webglResult.adapterInfo,
        isSoftwareAdapter: webglResult.isSoftwareAdapter,
        sceneShaderAudit: webglResult.sceneShaderAudit,
        views: webglResult.views,
      },
      webgpu: {
        activeBackend: webgpuResult.activeBackend,
        adapterInfo: webgpuResult.adapterInfo,
        isSoftwareAdapter: webgpuResult.isSoftwareAdapter,
        sceneShaderAudit: webgpuResult.sceneShaderAudit,
        fallbackReason: webgpuResult.fallbackReason,
      },
      timestamp: new Date().toISOString(),
    };
    await writeJson(join(outDir, 'report.json'), report);
    if (values.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.error(`WebGPU unavailable (${webgpuResult.fallbackReason}). Refusing to diff WebGL2 against itself.`);
      console.error(`Wrote diagnostic report to ${join(outDir, 'report.json')}`);
    }
    return strictWebGpu ? 1 : 2;
  }

  if (webgpuResult.status !== 'ok') {
    const report = {
      mode: 'parity',
      status: webgpuResult.status,
      fallbackReason: webgpuResult.fallbackReason,
      quality,
      width,
      height,
      views,
      webgpu: {
        activeBackend: webgpuResult.activeBackend,
        adapterInfo: webgpuResult.adapterInfo,
        isSoftwareAdapter: webgpuResult.isSoftwareAdapter,
        sceneShaderAudit: webgpuResult.sceneShaderAudit,
      },
      timestamp: new Date().toISOString(),
    };
    await writeJson(join(outDir, 'report.json'), report);
    if (values.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.error(`WebGPU parity aborted (${webgpuResult.status}): ${webgpuResult.fallbackReason}`);
    }
    return 1;
  }

  const dirRes = await compareDirectories(webglDir, webgpuDir, {
    gain,
    highlightFraction,
    outDir,
    writeDiff,
    writeTriptych,
    thresholds,
  });
  const report = {
    mode: 'parity',
    status: dirRes.passed ? 'ok' : 'failed',
    quality,
    width,
    height,
    views,
    gain,
    highlightFraction,
    thresholds,
    isSoftwareAdapter: webglResult.isSoftwareAdapter || webgpuResult.isSoftwareAdapter,
    webgl2: {
      activeBackend: webglResult.activeBackend,
      adapterInfo: webglResult.adapterInfo,
      isSoftwareAdapter: webglResult.isSoftwareAdapter,
      sceneShaderAudit: webglResult.sceneShaderAudit,
      views: webglResult.views,
    },
    webgpu: {
      activeBackend: webgpuResult.activeBackend,
      adapterInfo: webgpuResult.adapterInfo,
      isSoftwareAdapter: webgpuResult.isSoftwareAdapter,
      sceneShaderAudit: webgpuResult.sceneShaderAudit,
      views: webgpuResult.views,
    },
    summary: serializeSummary(dirRes.summary),
    results: dirRes.results.map((r) => ({
      name: r.name,
      metrics: serializeMetrics(r.metrics),
      evaluation: r.evaluation,
      diffPath: r.diffPath,
      triptychPath: r.triptychPath,
    })),
    passed: dirRes.passed,
    timestamp: new Date().toISOString(),
  };
  await writeJson(join(outDir, 'report.json'), report);

  if (values.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    if (report.isSoftwareAdapter) {
      console.log('Notice: software adapter active (SwiftShader/software). Pixel metrics are valid for parity; do not use as hardware timings.');
    }
    console.log(formatMetricsTable(dirRes.results.map((r) => ({ label: r.name, metrics: r.metrics, evaluation: r.evaluation }))));
    console.log(`\nWrote artifacts to ${outDir}`);
    printFailures(dirRes.results.map((r) => ({ label: r.name, evaluation: r.evaluation })));
  }
  return dirRes.passed ? 0 : 1;
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    strict: true,
    options: {
      help: { type: 'boolean', short: 'h', default: false },
      json: { type: 'boolean', default: false },
      out: { type: 'string' },
      gain: { type: 'string' },
      'highlight-pct': { type: 'string' },
      'min-psnr': { type: 'string' },
      'max-mae': { type: 'string' },
      'max-linear-rmse': { type: 'string' },
      'max-highlight-rmse': { type: 'string' },
      'max-channel-diff': { type: 'string' },
      'allow-extra': { type: 'boolean', default: false },
      'no-diff': { type: 'boolean', default: false },
      'no-triptych': { type: 'boolean', default: false },
      renderer: { type: 'string' },
      views: { type: 'string' },
      width: { type: 'string' },
      height: { type: 'string' },
      quality: { type: 'string' },
      gpu: { type: 'boolean', default: false },
      'allow-software': { type: 'boolean', default: false },
      'strict-webgpu': { type: 'boolean', default: false },
      chromium: { type: 'string' },
    },
  });

  const [command, ...rest] = positionals;
  if (values.help || !command) {
    printHelp();
    return 0;
  }

  if (command === 'diff') return runDiff(rest, values);
  if (command === 'capture') return runCapture(values);
  if (command === 'parity') return runParity(values);

  throw new Error(`Unknown command "${command}". Expected diff, capture, or parity. Run with --help for usage.`);
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((err) => {
      console.error(err instanceof Error ? err.message : err);
      process.exitCode = 1;
    });
}
