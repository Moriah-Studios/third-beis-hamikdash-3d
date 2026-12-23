/**
 * Browser regression for the actual binary export path. Run after npm run build with
 * node scripts/test-ktx2-export.mjs [--webgpu] (Playwright, like test-visual.mjs).
 */
import assert from 'node:assert/strict';
import { withServer } from './render-stills.mjs';

const gpu = process.argv.includes('--webgpu');
const renderer = gpu ? 'webgpu' : 'webgl';
await withServer(async ({ chromium, url }) => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    headless: true,
    args: [
      '--disable-dev-shm-usage', '--enable-unsafe-swiftshader',
      ...(gpu ? ['--enable-unsafe-webgpu', '--use-angle=vulkan', '--disable-gpu-watchdog', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--disable-gpu-sandbox']
        : ['--use-gl=angle', '--use-angle=swiftshader']),
    ],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    await page.goto(`${url}?renderer=${renderer}&deterministic=1&autoplay=0&quality=medium&ktx2=1&hud=hidden${gpu ? '&force_sw_webgpu=1' : ''}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__TEMPLE_APP__, undefined, { timeout: 90_000 });
    const result = await page.evaluate(async () => {
      const app = window.__TEMPLE_APP__;
      await app.ready;
      const { scene } = app.debugProfileScene();
      const slots = [];
      scene.traverse((object) => {
        for (const material of [object.material].flat()) {
          for (const key of ['map', 'normalMap', 'roughnessMap']) {
            if (material?.[key]?.isCompressedTexture) slots.push([material, key, material[key]]);
          }
        }
      });
      if (!slots.length) throw new Error('No compressed material reached the scene');
      const glb = await app.exportGLB({ maxTextureSize: 128 });
      const header = new DataView(glb);
      const json = JSON.parse(new TextDecoder().decode(new Uint8Array(glb, 20, header.getUint32(12, true))));
      const pbr = json.materials.find((m) => m.name?.startsWith('jerusalemLimestone') && m.normalTexture && m.pbrMetallicRoughness?.baseColorTexture && m.pbrMetallicRoughness.metallicRoughnessTexture);
      const embedded = (ref) => {
        const image = json.images[json.textures[ref.index].source];
        return image.mimeType.startsWith('image/') && json.bufferViews[image.bufferView].byteLength > 0;
      };
      await app.renderFrame();
      return {
        backend: (await app.getGpuReport()).activeBackend,
        valid: header.getUint32(0) === 0x676c5446 && header.getUint32(4, true) === 2 && header.getUint32(8, true) === glb.byteLength,
        pbr: !!pbr && [pbr.normalTexture, pbr.pbrMetallicRoughness.baseColorTexture, pbr.pbrMetallicRoughness.metallicRoughnessTexture].every(embedded),
        restored: slots.every(([material, key, texture]) => material[key] === texture),
        bytes: glb.byteLength, images: json.images.length, slots: slots.length,
      };
    });
    assert.deepEqual(errors, []);
    assert.equal(result.backend, gpu ? 'webgpu' : 'webgl2');
    assert.ok(result.valid && result.pbr && result.restored, JSON.stringify(result));
    console.log(`PASS ${result.backend}: ${result.bytes} GLB bytes, ${result.images} images, ${result.slots} compressed slots restored`);
  } finally {
    await browser.close();
  }
});
