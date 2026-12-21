// Restore the original JPEGs in public/textures (or supply their directory as
// the first positional argument) to regenerate WebP textures. Without originals,
// checks the shipped WebP set. Pass `--ktx2` to also emit GPU-compressed KTX2
// (BasisU UASTC+Zstd for linear/hero maps, ETC1S for diffuse albedos) via `ktx` or `toktx`.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import ffmpeg from 'ffmpeg-static';

const HELP = `Usage: node scripts/optimize-textures.mjs [options] [inputDir]

Options:
  --ktx2       Emit BasisU .ktx2 GPU textures alongside .webp (auto-detects \`ktx\` or \`toktx\` CLI)
  --dry-run    Inspect inputs and print planned WebP / KTX2 encodings without writing files
  -h, --help   Show this help message
`;

const rawArgs = process.argv.slice(2);
let emitKtx2 = false;
let dryRun = false;
let positionalInput;
for (const arg of rawArgs) {
  if (arg === '-h' || arg === '--help') {
    process.stdout.write(HELP);
    process.exit(0);
  } else if (arg === '--ktx2') {
    emitKtx2 = true;
  } else if (arg === '--dry-run') {
    dryRun = true;
  } else if (arg.startsWith('-')) {
    throw new Error(`Unknown option: ${arg}`);
  } else if (positionalInput === undefined) {
    positionalInput = arg;
  } else {
    throw new Error(`Unexpected extra argument: ${arg}`);
  }
}

const output = resolve(import.meta.dirname, '../public/textures');
const input = resolve(positionalInput ?? output);
const groups = [
  { size: 1024, quality: 84, names: [
    'choshen-breastplate',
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

const HERO_UASTC_SRGB = new Set([
  'choshen-breastplate',
  'gold-cheruvim-relief-v4',
  'paroches-lion-v4',
  'paroches-eagle-v4',
  'yerios-tapestry-v3',
]);

const UNFLIPPED_WORLD_MAPS = new Set([
  'jerusalem-erosion-mask',
  'jerusalem-aerial-near',
  'jerusalem-aerial-wide',
  'har-habayis-today-aerial',
]);

function classifyKtx2Profile(name) {
  const isLinear = /-(?:normal|ormh|ao|alpha)$/.test(name) || name === 'jerusalem-erosion-mask';
  const mode = isLinear || HERO_UASTC_SRGB.has(name) ? 'uastc' : 'etc1s';
  const flipY = !UNFLIPPED_WORLD_MAPS.has(name);
  return { mode, isLinear, flipY };
}

function detectKtxCli() {
  for (const bin of ['ktx', 'toktx']) {
    const probe = spawnSync(bin, ['--version'], { encoding: 'utf8' });
    if (!probe.error && probe.status === 0) return bin;
  }
  return null;
}

let before = 0;
let after = 0;
let count = 0;
for (const { size, quality, names } of groups) {
  for (const name of names) {
    const source = join(input, name + '.jpg');
    const target = join(output, name + '.webp');
    if (existsSync(source)) {
      before += statSync(source).size;
      if (!dryRun) {
        execFileSync(ffmpeg, [
          '-loglevel', 'error', '-y', '-i', source, '-frames:v', '1',
          '-vf', `scale=${size}:${size}:flags=lanczos`, '-c:v', 'libwebp',
          '-compression_level', '6', '-q:v', String(quality), target,
        ]);
      }
    } else if (positionalInput || !existsSync(target)) {
      throw new Error(`Missing source: ${source}`);
    }
    if (existsSync(target)) {
      const bytes = statSync(target).size;
      if (!bytes) throw new Error(`Empty texture: ${target}`);
      console.log(`${name}.webp: ${bytes} bytes`);
      after += bytes;
    }
    count++;
  }
}
if (before) console.log(`JPEG input: ${before} bytes`);
console.log(`${count} WebP textures: ${after} bytes`);
if (after > 14_000_000) throw new Error('WebP payload exceeds 14.0 MB');

if (emitKtx2) {
  const cli = detectKtxCli();
  if (!cli && !dryRun) {
    throw new Error(
      'KTX2 encoding requested (--ktx2), but neither `ktx` nor `toktx` (Khronos KTX-Software) was found in PATH.',
    );
  }
  const { default: sharp } = await import('sharp');
  const stageDir = dryRun ? null : mkdtempSync(join(tmpdir(), 'mikdash-ktx2-'));
  let ktxBytes = 0;
  let ktxCount = 0;
  try {
    for (const { size, names } of groups) {
      for (const name of names) {
        const jpgSource = join(input, name + '.jpg');
        const webpSource = join(output, name + '.webp');
        const srcFile = existsSync(jpgSource) ? jpgSource : webpSource;
        const ktxTarget = join(output, name + '.ktx2');
        const { mode, isLinear, flipY } = classifyKtx2Profile(name);
        if (dryRun) {
          console.log(
            `[dry run] ${name}.ktx2 (${size}x${size}, ${mode.toUpperCase()}, ${isLinear ? 'linear' : 'sRGB'}, flipY=${flipY}, cli=${cli ?? 'none'})`,
          );
          ktxCount++;
          continue;
        }
        const stagedPng = join(stageDir, `${name}.png`);
        let pipeline = sharp(srcFile).resize(size, size, { fit: 'fill', kernel: 'lanczos3' });
        if (flipY) pipeline = pipeline.flip();
        // Ensure explicit 4-channel RGBA on packed ORMH maps and 3/4-channel fidelity for KTX-Software ingest.
        await pipeline.png({ compressionLevel: 1 }).toFile(stagedPng);

        if (cli === 'ktx') {
          const args = [
            'create',
            '--format', isLinear ? 'R8G8B8A8_UNORM' : 'R8G8B8A8_SRGB',
            '--assign-tf', isLinear ? 'linear' : 'srgb',
            '--generate-mipmap',
            ...(mode === 'uastc'
              ? ['--encode', 'uastc', '--uastc-quality', '3', '--zstd', '18']
              : ['--encode', 'basis-lz', '--clevel', '4', '--qlevel', '220']),
            stagedPng,
            ktxTarget,
          ];
          execFileSync('ktx', args, { stdio: 'inherit' });
        } else {
          const args = [
            '--t2',
            '--genmipmap',
            '--assign_oetf', isLinear ? 'linear' : 'srgb',
            ...(mode === 'uastc'
              ? ['--uastc', '3', '--zcmp', '18']
              : ['--bcmp', '--clevel', '4', '--qlevel', '220']),
            ktxTarget,
            stagedPng,
          ];
          execFileSync('toktx', args, { stdio: 'inherit' });
        }
        const bytes = statSync(ktxTarget).size;
        if (!bytes) throw new Error(`Empty KTX2 texture: ${ktxTarget}`);
        console.log(`${name}.ktx2 (${mode.toUpperCase()}, ${isLinear ? 'linear' : 'sRGB'}): ${bytes} bytes`);
        ktxBytes += bytes;
        ktxCount++;
      }
    }
  } finally {
    if (stageDir) rmSync(stageDir, { recursive: true, force: true });
  }
  console.log(`${dryRun ? '[dry run] ' : ''}${ktxCount} KTX2 textures: ${ktxBytes} bytes`);
}
