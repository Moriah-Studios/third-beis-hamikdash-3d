/**
 * Run after npm run build. The live check uses Chromium's software Vulkan adapter.
 * Pass --math for just the sun shaft scheduling test.
 */
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { createServer } from 'vite';
import * as T from 'three/webgpu';
import { withServer } from './render-stills.mjs';

async function checkGodrays() {
  const vite = await createServer({
    configFile: false, optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, watch: null, ws: false },
    plugins: [{
      name: 'inspect-shafts',
      transform(code, id) {
        if (id.endsWith('/src/engine/scene.ts')) return code + '\nexport { GodraysPass };';
      },
    }],
  });
  const renderer = new T.WebGPURenderer({ canvas: { width: 32, height: 16 } });
  const { render } = T.RenderPipeline.prototype;
  let gl, gpu;
  try {
    const { GodraysPass, shaftFade } = await vite.ssrLoadModule('/src/engine/scene.ts');
    const { createPostProcessing } = await vite.ssrLoadModule('/src/engine/webgpuRuntime.ts');
    const camera = new T.PerspectiveCamera();
    const direction = new T.Vector3(0, 1, -1).normalize();
    camera.lookAt(direction);
    camera.updateMatrixWorld();
    assert.equal(shaftFade(camera, direction, new T.Vector3()), 1);
    gl = new GodraysPass({}, camera, T.HalfFloatType);
    gpu = createPostProcessing(renderer, new T.Scene(), camera, new T.Box3(), new T.DirectionalLight());

    // Inspect the actual update schedule on the cached TSL pipeline without submitting a frame.
    let shafts;
    T.RenderPipeline.prototype.render = function () {
      this.outputNode.traverse((node) => {
        if (node.constructor.name === 'GodraysNode') shafts = node;
      });
    };
    for (const [strength, expected, enabled = true] of [
      [0, false], [0.001, false], [0.002, false], [0.003, true], [0.002, false], [0.003, false, false],
    ]) {
      gl.setSun(direction, new T.Color(), strength);
      gl.prepare(enabled);
      gpu.setEffects({
        bloom: { enabled: true, strength: 1, radius: 1, threshold: 1 },
        contactShade: { enabled: true, samples: 4, resolutionScale: 0.5 },
        godrays: { enabled, strength },
      });
      if (!shafts) gpu.render();
      assert.equal(shafts.updateBeforeType, 'frame', 'the pipeline must register the node even when the sun is hidden');
      assert.equal(gl.enabled, expected, `WebGL2 at gain ${strength}, enabled=${enabled}`);
      assert.equal(shafts.getUpdateBeforeType(), expected ? 'frame' : 'none', `WebGPU at gain ${strength}, enabled=${enabled}`);
    }
    console.log('  PASS  WebGL2 and WebGPU skip gains 0, 0.001 and 0.002, draw at 0.003 and skip again at 0.002');
  } finally {
    T.RenderPipeline.prototype.render = render;
    gl?.dispose();
    gpu?.dispose();
    await renderer.dispose();
    await vite.close();
  }
}

const shadowSizes = { low: 1024, medium: 2048, high: 3072, ultra: 4096 };
const routes = [
  ['high', 'ultra', 'high', 'medium', 'ultra', 'high'],
  ['ultra', 'high', 'ultra', 'medium', 'ultra', 'low', 'ultra'],
];

function watchDevice() {
  const errors = window.gpuErrors = [];
  const { requestDevice } = GPUAdapter.prototype;
  GPUAdapter.prototype.requestDevice = async function (...options) {
    const device = await requestDevice.apply(this, options);
    device.addEventListener('uncapturederror', ({ error }) => errors.push(error.message));
    void device.lost.then(({ reason, message }) => errors.push(`Device lost (${reason}): ${message}`));
    return device;
  };
}

async function roundTrip(browser, url, traa, route) {
  const page = await browser.newPage({ viewport: { width: 256, height: 144 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(400_000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error' || /WGSL|GPUValidation|\[Invalid|uncaptured|Destroyed texture/i.test(msg.text())) {
      errors.push(msg.text().slice(0, 800));
    }
  });
  try {
    await page.addInitScript(watchDevice);
    const query = new URLSearchParams({
      renderer: 'webgpu', force_sw_webgpu: 1, traa, quality: route[0],
      era: 'givon', hud: 'hidden', deterministic: 1, autoplay: 0,
    });
    await page.goto(`${url}?${query}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
    const report = await page.evaluate(async () => {
      const app = window.__TEMPLE_APP__;
      await app.ready;
      app.setSolarHour(12);
      app.setCamera([6, 26, 46], [-60, -2, -40], 58);
      return app.getGpuReport();
    });
    assert.equal(report.activeBackend, 'webgpu', report.fallbackReason ?? 'expected WebGPU');
    for (const [index, tier] of route.entries()) {
      const step = `traa=${traa} ${route.slice(0, index + 1).join(' → ')}`;
      const result = await page.evaluate(async (quality) => {
        const app = window.__TEMPLE_APP__;
        app.setQuality(quality);
        const { renderer, scene } = app.debugProfileScene();
        const sun = scene.children.find((part) => part.isDirectionalLight && part.castShadow);
        const frame = () => new Promise((done) => requestAnimationFrame(done));
        for (let i = 0; i < 2; i++) {
          await app.renderFrame();
          await renderer.backend.device.queue.onSubmittedWorkDone();
          await frame();
        }
        return { tier: document.documentElement.dataset.quality, size: sun?.shadow.map?.width };
      }, tier);
      const png = await page.screenshot();
      const deviceErrors = await page.evaluate(() => window.gpuErrors);
      assert.deepEqual(deviceErrors.slice(0, 3), [], step);
      assert.deepEqual(errors.slice(0, 3), [], step);
      assert.deepEqual(result, { tier, size: shadowSizes[tier] }, step);
      const pixels = await sharp(png).greyscale().raw().toBuffer();
      const mean = pixels.reduce((sum, value) => sum + value, 0) / pixels.length;
      assert.ok(mean > 30, `${step}: black frame (mean luminance ${mean})`);
      console.log(`  PASS  ${step}, shadow ${result.size}, mean ${mean.toFixed(1)}, 0 errors`);
    }
  } finally {
    await page.close();
  }
}

await checkGodrays();
if (!process.argv.includes('--math')) {
  await withServer(async ({ chromium, url }) => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
      args: ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--enable-unsafe-webgpu', '--use-angle=vulkan',
        '--disable-gpu-watchdog', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--disable-gpu-sandbox'],
    });
    try {
      for (const traa of [0, 1]) for (const route of routes) await roundTrip(browser, url, traa, route);
    } finally {
      await browser.close();
    }
  });
}
