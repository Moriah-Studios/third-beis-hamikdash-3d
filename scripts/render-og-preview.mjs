#!/usr/bin/env node
/**
 * Renders `public/og-preview.jpg`, the picture that a shared link shows: the Third Beis HaMikdash from the built site, without
 * any controls and without present-day buildings. It is drawn at twice the size and scaled down, so the edges stay clean.
 *
 * Usage (after `npm run build`): node scripts/render-og-preview.mjs [output.jpg]
 */
import { writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { root, withPage, withServer } from './render-stills.mjs';

const WIDTH = 1200;
const HEIGHT = 630;
const MAX_BYTES = 140_000;
/** World metres, from above the eastern inner gate: the altar and its fire, the steps and the whole front of the House. */
const CAMERA = [[38, 25.5, 19.5], [-26, 21.5, -1], 60];

const output = resolve(process.argv[2] ?? join(root, 'public', 'og-preview.jpg'));
const png = await withServer((server) => withPage(server, { width: WIDTH * 2, height: HEIGHT * 2, hud: 'hidden', quality: 'high' }, async (page) => {
  await page.evaluate(async (camera) => {
    const app = window.__TEMPLE_APP__;
    await app.setExistingPlatform(false);
    app.setHudMode('hidden');
    app.seek(30);
    app.setLighting('tamid_morning');
    app.setCamera(...camera);
    app.renderFrame();
  }, CAMERA);
  return page.screenshot({ type: 'png' });
}));

const scaled = await sharp(png).resize(WIDTH, HEIGHT, { kernel: 'lanczos3' }).removeAlpha().png().toBuffer();
for (let quality = 88; quality >= 60; quality -= 2) {
  const jpeg = await sharp(scaled).jpeg({ quality, mozjpeg: true }).toBuffer();
  if (jpeg.length > MAX_BYTES) continue;
  await writeFile(output, jpeg);
  console.log(`${output}: ${WIDTH}x${HEIGHT}, ${jpeg.length} bytes, quality ${quality}`);
  process.exit(0);
}
throw new Error(`The picture does not fit in ${MAX_BYTES} bytes`);
