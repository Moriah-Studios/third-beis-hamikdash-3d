// Restore the original JPEGs in public/textures (or supply their directory as
// the first argument) to regenerate. Without originals, check the shipped set.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import ffmpeg from 'ffmpeg-static';

const output = resolve(import.meta.dirname, '../public/textures');
const input = resolve(process.argv[2] ?? output);
const groups = [
  { size: 1024, quality: 84, names: [
    'gold-cheruvim-relief-v4', 'paroches-lion-v4', 'paroches-eagle-v4', 'choshen-breastplate',
    'judean-ashlar', 'temple-bronze-relief', 'yerios-tapestry-v3',
    'kohen-gadol-face-skin', 'kohen-face-skin', 'kohen-young-face-skin',
    'face-elder-sage', 'face-sephardi-man', 'face-woman-modest',
    'face-ashkenazi-man', 'face-ethiopian-teimani-man',
    'stone-micro-detail', 'beaten-gold-detail', 'judean-rock-detail', 'fire-turbulence-detail',
    'skin-micro-detail', 'woven-cloth-detail',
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
    // Baked by scripts/build-terrain-erosion-map.mjs (no JPEG original); counted against the budget only.
    'jerusalem-erosion-mask',
  ] },
  { size: 2048, quality: 88, names: [
    'jerusalem-marble-wave', 'jerusalem-limestone-ashlar', 'courtyard-pavement',
    'altar-whitewash', 'lebanon-cedar', 'kotel-stones',
    'avnei-shish-marble', 'avnei-kachal-marble', 'avnei-marmora-marble', 'corinthian-bronze-patina',
  ] },
  { size: 2048, quality: 88, aerial: true, names: [
    'har-habayis-today-aerial', 'jerusalem-aerial-wide',
  ] },
  { size: 3072, quality: 88, aerial: true, names: [
    'jerusalem-aerial-near',
  ] },
  { size: 512, quality: 82, names: [
    'tashbetz-linen', 'tashbetz-linen-normal', 'tashbetz-linen-ormh',
    'avnet-embroidery', 'avnet-embroidery-normal', 'avnet-embroidery-ormh',
    'beaten-gold-detail-normal', 'stone-micro-detail-normal', 'skin-micro-detail-normal', 'woven-cloth-detail-normal',
    'human-face-anatomical-normal', 'human-face-anatomical-ao',
    'beard-hair-cards-albedo', 'beard-hair-cards-alpha', 'beard-hair-cards-normal',
    'aaa-sable-fur-albedo', 'aaa-sable-fur-normal',
    'aaa-suit-wool-albedo', 'aaa-suit-wool-normal',
    'aaa-silk-kapote-albedo', 'aaa-silk-kapote-normal',
    'aaa-judean-wool-albedo', 'aaa-judean-wool-normal',
    'aaa-bukharian-fabric-albedo', 'aaa-bukharian-fabric-normal',
    'mh-skin-ashkenazi', 'mh-skin-sephardi', 'mh-skin-elder', 'mh-skin-teimani', 'mh-skin-woman',
  ] },
];

const seen = new Set();
const duplicates = [];
for (const { names } of groups) {
  for (const name of names) {
    if (seen.has(name)) duplicates.push(name);
    seen.add(name);
  }
}
if (duplicates.length) {
  throw new Error(`Duplicate texture entries in optimize-textures.mjs: ${duplicates.join(', ')}`);
}
const diskNames = readdirSync(output)
  .filter((f) => f.endsWith('.webp'))
  .map((f) => f.slice(0, -5))
  .sort();
const unlisted = diskNames.filter((name) => !seen.has(name));
if (unlisted.length) {
  throw new Error(`Unlisted WebP texture(s) in public/textures/: ${unlisted.join(', ')}`);
}

let before = 0;
let coreBytes = 0;
let after = 0;
let count = 0;
for (const { size, quality, aerial, names } of groups) {
  for (const name of names) {
    const source = join(input, name + '.jpg');
    const target = join(output, name + '.webp');
    if (existsSync(source)) {
      before += statSync(source).size;
      execFileSync(ffmpeg, [
        '-loglevel', 'error', '-y', '-i', source, '-frames:v', '1',
        '-vf', `scale=${size}:${size}:flags=lanczos`, '-c:v', 'libwebp',
        '-compression_level', '6', '-q:v', String(quality), target,
      ]);
    } else if (process.argv[2] || !existsSync(target)) {
      throw new Error(`Missing source: ${source}`);
    }
    const bytes = statSync(target).size;
    if (!bytes) throw new Error(`Empty texture: ${target}`);
    console.log(`${name}.webp: ${bytes} bytes`);
    if (!aerial) coreBytes += bytes;
    after += bytes;
    count++;
  }
}
if (before) console.log(`JPEG input: ${before} bytes`);
console.log(`Core WebP textures (non-aerial): ${coreBytes} bytes`);
console.log(`${count} WebP textures (total incl. aerial): ${after} bytes`);
if (coreBytes > 16_500_000) throw new Error(`Core WebP payload (${coreBytes}) exceeds 16.5 MB`);
if (after > 20_500_000) throw new Error(`Total WebP payload (${after}) exceeds 20.5 MB`);
