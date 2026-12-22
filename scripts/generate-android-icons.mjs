#!/usr/bin/env node
/**
 * Draws the launcher icons of the Android app from `public/icons/icon.svg`. Run it again when that file changes.
 *
 *   ic_launcher_foreground.png   the building alone, on nothing. Android cuts the icon to the shape of the phone, so the
 *                                building stays inside the circle of 66 dp that every shape keeps.
 *   ic_launcher.png, _round.png  the finished icon, for places that do not support adaptive icons
 *
 * Usage: node scripts/generate-android-icons.mjs
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const ROOT = join(import.meta.dirname, '..');
const RES = join(ROOT, 'native/mobile/android/app/src/main/res');
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const CANVAS_DP = 108;
const SAFE_CIRCLE_DP = 64;
const LEGACY_DP = 48;

const svg = readFileSync(join(ROOT, 'public/icons/icon.svg'), 'utf8');
const bare = svg.replace(/<rect width="512" height="512"[^>]*\/>/g, '').replace(/<rect id="outer-frame"[^>]*\/>/, '');
if (bare.length === svg.length) throw new Error('public/icons/icon.svg has no background to remove');

const { data: building, info } = await sharp(Buffer.from(bare), { density: 288 }).trim({ threshold: 0 }).png().toBuffer({ resolveWithObject: true });
const diagonal = Math.hypot(info.width, info.height);

for (const [density, scale] of Object.entries(DENSITIES)) {
  const folder = join(RES, `mipmap-${density}`);
  mkdirSync(folder, { recursive: true });
  const centered = async (canvas, circle, background) => {
    const width = Math.round((info.width / diagonal) * circle);
    const art = await sharp(building).resize({ width }).toBuffer();
    return sharp({ create: { width: canvas, height: canvas, channels: 4, background } }).composite([{ input: art, gravity: 'centre' }]);
  };
  await (await centered(CANVAS_DP * scale, SAFE_CIRCLE_DP * scale, '#0000')).png({ compressionLevel: 9 }).toFile(join(folder, 'ic_launcher_foreground.png'));

  const size = LEGACY_DP * scale;
  const square = await (await centered(size, size * 0.92, '#0b0a0d')).png().toBuffer();
  for (const [name, radius] of [['ic_launcher', size * 0.2], ['ic_launcher_round', size / 2]]) {
    const mask = Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}"/></svg>`);
    await sharp(square).composite([{ input: mask, blend: 'dest-in' }]).png({ compressionLevel: 9 }).toFile(join(folder, `${name}.png`));
  }
}
console.log(`Wrote the icons for ${Object.keys(DENSITIES).length} densities to ${RES}`);
