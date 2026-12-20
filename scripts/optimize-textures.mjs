// Restore the original JPEGs in public/textures (or supply their directory as
// the first argument) to regenerate. Without originals, check the shipped set.
import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import ffmpeg from 'ffmpeg-static';

const output = resolve(import.meta.dirname, '../public/textures');
const input = resolve(process.argv[2] ?? output);
const groups = [
  { size: 1024, quality: 84, names: [
    'gold-cheruvim-relief', 'paroches-tapestry', 'choshen-breastplate',
    'kohen-gadol-face-skin', 'kohen-face-skin', 'kohen-young-face-skin',
    'face-elder-sage', 'face-sephardi-man', 'face-woman-modest',
    'face-ashkenazi-man', 'face-ethiopian-teimani-man',
    'stone-micro-detail', 'beaten-gold-detail', 'judean-rock-detail', 'fire-turbulence-detail',
    'skin-micro-detail', 'woven-cloth-detail',
  ] },
  { size: 2048, quality: 88, names: [
    'jerusalem-marble-wave', 'jerusalem-limestone-ashlar', 'courtyard-pavement',
    'altar-whitewash', 'lebanon-cedar', 'kotel-stones',
    'avnei-shish-marble', 'avnei-kachal-marble', 'avnei-marmora-marble', 'corinthian-bronze-patina',
  ] },
  { size: 512, quality: 82, names: [
    'tashbetz-linen', 'avnet-embroidery',
  ] },
];

let before = 0;
let after = 0;
let count = 0;
for (const { size, quality, names } of groups) {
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
    after += bytes;
    count++;
  }
}
if (before) console.log(`JPEG input: ${before} bytes`);
console.log(`${count} WebP textures: ${after} bytes`);
if (after > 13_500_000) throw new Error('WebP payload exceeds 13.5 MB');
