// Restore the original JPEGs in public/textures (or supply their directory as
// the first positional argument) to regenerate WebP textures. Without originals,
// checks the shipped WebP set. Pass `--ktx2` to also emit GPU-compressed KTX2
// (BasisU UASTC+Zstd for normals and detailed maps, ETC1S for diffuse albedos and clean ORMH).
//
// Regenerate the deployed KTX2 set (all baked triples and aerials) from the shipped WebPs:
//   npm install --no-save --ignore-scripts ktx2-encoder@0.6.0
//   node scripts/optimize-textures.mjs --ktx2
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import ffmpeg from 'ffmpeg-static';

const HELP = `Usage: node scripts/optimize-textures.mjs [options] [inputDir]

Options:
  --ktx2          Emit baked PBR and aerial BasisU .ktx2 files. Uses the npm package \`ktx2-encoder\` (from
                  node_modules, or the file named by KTX2_ENCODER_MODULE), else the \`ktx\` or \`toktx\` CLI
  --only=a,b      Encode only these textures. A base name includes its -normal and -ormh maps
  --dry-run       Inspect inputs and print planned WebP / KTX2 encodings without writing files
  -h, --help      Show this help message
`;

const rawArgs = process.argv.slice(2);
let emitKtx2 = false;
let dryRun = false;
let only = null;
let positionalInput;
for (const arg of rawArgs) {
  if (arg === '-h' || arg === '--help') {
    process.stdout.write(HELP);
    process.exit(0);
  } else if (arg === '--ktx2') {
    emitKtx2 = true;
  } else if (arg === '--dry-run') {
    dryRun = true;
  } else if (arg.startsWith('--only=')) {
    only = new Set(arg.slice('--only='.length).split(',').map((name) => name.trim()).filter(Boolean));
    if (!only.size) throw new Error('--only needs at least one texture name');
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
    'gold-cheruvim-relief-v4', 'paroches-lion-v4', 'paroches-eagle-v4', 'choshen-breastplate',
    'judean-ashlar', 'temple-bronze-relief', 'yerios-tapestry-v3',
    'kohen-gadol-face-skin', 'kohen-face-skin', 'kohen-young-face-skin',
    'face-elder-sage', 'face-sephardi-man', 'face-woman-modest',
    'face-ashkenazi-man', 'face-ethiopian-teimani-man',
    'tashbetz-linen', 'stone-micro-detail', 'beaten-gold-detail', 'judean-rock-detail', 'fire-turbulence-detail',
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
    'tashbetz-linen-normal', 'tashbetz-linen-ormh',
    'avnet-embroidery', 'avnet-embroidery-normal', 'avnet-embroidery-ormh',
    'beaten-gold-detail-normal', 'stone-micro-detail-normal', 'skin-micro-detail-normal', 'woven-cloth-detail-normal',
    'human-face-anatomical-normal', 'human-face-anatomical-ao',
    'beard-hair-cards-albedo', 'beard-hair-cards-alpha', 'beard-hair-cards-normal',
    'aaa-sable-fur-albedo', 'aaa-sable-fur-normal',
    'aaa-suit-wool-albedo', 'aaa-suit-wool-normal',
    'aaa-silk-kapote-albedo', 'aaa-silk-kapote-normal',
    'aaa-judean-wool-albedo', 'aaa-judean-wool-normal',
    'aaa-bukharian-fabric-albedo', 'aaa-bukharian-fabric-normal',
    'mh-skin-ashkenazi', 'mh-skin-sephardi', 'mh-skin-elder', 'mh-skin-teimani', 'mh-skin-ethiopian', 'mh-skin-woman', 'mh-skin-kohen', 'mh-skin-gadol',
    // 8x8 hemi-octahedral impostor albedo atlases (baked by scripts/bake-hemi-impostors.mjs)
    'impostors/judean_olive-albedo', 'impostors/judean_olive_gnarled-albedo',
    'impostors/judean_cypress-albedo', 'impostors/judean_date_palm-albedo',
    'impostors/judean_karst_scarp-albedo', 'impostors/judean_maquis_scrub-albedo',
    'impostors/judean_outcrop_crag-albedo',
  ] },
  { size: 256, quality: 68, names: [
    // 8x8 hemi-octahedral impostor normal+depth atlases (baked by scripts/bake-hemi-impostors.mjs)
    'impostors/judean_olive-normal', 'impostors/judean_olive_gnarled-normal',
    'impostors/judean_cypress-normal', 'impostors/judean_date_palm-normal',
    'impostors/judean_karst_scarp-normal', 'impostors/judean_maquis_scrub-normal',
    'impostors/judean_outcrop_crag-normal',
  ] },
];

// Even at quality 255, ETC1S measured only 25–28 dB on the city aerials and embroidered sash.
const HERO_UASTC_SRGB = new Set([
  'jerusalem-aerial-wide', 'jerusalem-aerial-near', 'avnet-embroidery',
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

/**
 * Packed maps that stay within 3/255 RMSE per channel at full size with ETC1S quality 255.
 * Worst channels on the rest: altar 5.14, Choshen 6.54, bronze 3.45, gold 8.61, cedar 8.07.
 * Normal maps must stay UASTC: with ETC1S, 1% of the texels of these stones point 9 to 13 degrees wrong.
 */
const ETC1S_ORMH = new Set([
  'jerusalem-limestone-ashlar-ormh', 'courtyard-pavement-ormh', 'jerusalem-marble-wave-ormh',
  'avnei-shish-marble-ormh', 'avnei-kachal-marble-ormh', 'avnei-marmora-marble-ormh',
  'paroches-lion-v4-ormh', 'paroches-eagle-v4-ormh', 'tashbetz-linen-ormh', 'avnet-embroidery-ormh',
]);

// Rate-distortion optimization improves Zstd compression on the smoother maps. Keep the two
// original stone normals and finely detailed relief and breastplate at full quality.
const RDO_MAPS = new Set([
  'altar-whitewash-normal', 'jerusalem-marble-wave-normal', 'lebanon-cedar-normal',
  'avnei-shish-marble-normal', 'avnei-kachal-marble-normal', 'avnei-marmora-marble-normal',
  'corinthian-bronze-patina-normal', 'paroches-lion-v4-normal', 'paroches-eagle-v4-normal',
  'tashbetz-linen-normal', 'avnet-embroidery-normal', 'altar-whitewash-ormh', 'corinthian-bronze-patina-ormh',
]);

function classifyKtx2Profile(name) {
  const isLinear = /-(?:normal|ormh|ao|alpha)$/.test(name) || name === 'jerusalem-erosion-mask';
  const isNormal = name.endsWith('-normal');
  const mode = (isLinear && !ETC1S_ORMH.has(name)) || HERO_UASTC_SRGB.has(name) ? 'uastc' : 'etc1s';
  const quality = isLinear || name === 'tashbetz-linen' ? 255 : 128;
  const flipY = !UNFLIPPED_WORLD_MAPS.has(name);
  return { mode, quality, isLinear, isNormal, flipY, rdo: RDO_MAPS.has(name) };
}

function detectKtxCli() {
  for (const bin of ['ktx', 'toktx']) {
    const probe = spawnSync(bin, ['--version'], { encoding: 'utf8' });
    if (!probe.error && probe.status === 0) return bin;
  }
  return null;
}

/** Binomial's encoder as WebAssembly. It is not a dependency, because only this step needs it. */
async function loadWasmEncoder() {
  const custom = process.env.KTX2_ENCODER_MODULE;
  try {
    const { NodeBasisEncoder } = await import(custom ? pathToFileURL(resolve(custom)).href : 'ktx2-encoder');
    return await new NodeBasisEncoder().init();
  } catch (error) {
    if (custom || error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    return null;
  }
}

function encodeWithWasm(basis, { data, width, height }, { mode, quality, isLinear, isNormal, rdo }) {
  const encoder = new basis.BasisEncoder();
  try {
    encoder.setCreateKTX2File(true);
    encoder.setTexType(0); // a plain 2D texture
    if (isNormal) encoder.setNormalMapPreset();
    encoder.setUASTC(mode === 'uastc');
    if (mode === 'uastc') {
      encoder.setPackUASTCFlags(2);
      if (rdo) {
        encoder.setRDOUASTC(true);
        encoder.setRDOUASTCQualityScalar(1);
        encoder.setRDOUASTCDictSize(1024);
      }
      encoder.setKTX2UASTCSupercompression(true);
    } else {
      encoder.setQualityLevel(quality);
      encoder.setETC1SCompressionLevel(2);
    }
    encoder.setPerceptual(!isLinear);
    encoder.setKTX2AndBasisSRGBTransferFunc(!isLinear);
    // The smaller levels of a colour map are averaged in linear light, those of a data map as plain numbers.
    encoder.setMipGen(true);
    encoder.setMipSRGB(!isLinear);
    encoder.setMipWrapping(true);
    if (encoder.setSliceSourceImage(0, data, width, height, 0) === false) throw new Error('The encoder refused the image');
    const out = new Uint8Array(Math.ceil((width * height * 16) / 3) + 65536);
    const length = encoder.encode(out);
    if (!length) throw new Error('The encoder failed');
    return out.slice(0, length);
  } finally {
    encoder.delete();
  }
}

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

const unknown = [...(only ?? [])].filter((name) => !seen.has(name));
if (unknown.length) throw new Error(`Unknown texture(s) in --only: ${unknown.join(', ')}`);
const isSelected = (name) => !only || only.has(name) || only.has(name.replace(/-(?:normal|ormh)$/, ''));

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
      if (!dryRun && isSelected(name)) {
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
      if (!aerial) coreBytes += bytes;
      after += bytes;
    }
    count++;
  }
}
if (before) console.log(`JPEG input: ${before} bytes`);
console.log(`Core WebP textures (non-aerial): ${coreBytes} bytes`);
console.log(`${count} WebP textures (total incl. aerial): ${after} bytes`);
if (coreBytes > 16_500_000) throw new Error(`Core WebP payload (${coreBytes}) exceeds 16.5 MB`);
if (after > 20_500_000) throw new Error(`Total WebP payload (${after}) exceeds 20.5 MB`);

if (emitKtx2) {
  const wasm = dryRun ? null : await loadWasmEncoder();
  const cli = wasm ? null : detectKtxCli();
  if (!wasm && !cli && !dryRun) {
    throw new Error(
      'KTX2 encoding requested (--ktx2), but there is no encoder. Run `npm install --no-save --ignore-scripts ktx2-encoder@0.6.0`,'
      + ' or put `ktx` or `toktx` (Khronos KTX-Software) in PATH.',
    );
  }
  const { default: sharp } = await import('sharp');
  const stageDir = dryRun ? null : mkdtempSync(join(tmpdir(), 'mikdash-ktx2-'));
  let ktxBytes = 0;
  let ktxCount = 0;
  try {
    for (const { size, names, aerial } of groups) {
      for (const name of names) {
        const base = name.replace(/-(?:normal|ormh)$/, '');
        if (!isSelected(name) || (!only && !aerial && !seen.has(`${base}-ormh`))) continue;
        const jpgSource = join(input, name + '.jpg');
        const webpSource = join(output, name + '.webp');
        const srcFile = existsSync(jpgSource) ? jpgSource : webpSource;
        const ktxTarget = join(output, name + '.ktx2');
        const profile = classifyKtx2Profile(name);
        const { mode, quality, isLinear, flipY } = profile;
        if (dryRun) {
          console.log(
            `[dry run] ${name}.ktx2 (${size}x${size}, ${mode.toUpperCase()}, ${isLinear ? 'linear' : 'sRGB'}, flipY=${flipY})`,
          );
          ktxCount++;
          continue;
        }
        const stagedPng = join(stageDir, `${name}.png`);
        let pipeline = sharp(srcFile).resize(size, size, { fit: 'fill', kernel: 'lanczos3' });
        // Compressed blocks cannot be flipped at upload. This reverses the rows and leaves the green channel alone.
        if (flipY) pipeline = pipeline.flip();
        // Ensure explicit 4-channel RGBA on packed ORMH maps and 3/4-channel fidelity for KTX-Software ingest.
        if (!wasm) await pipeline.png({ compressionLevel: 1 }).toFile(stagedPng);

        if (wasm) {
          const { data, info } = await pipeline.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
          writeFileSync(ktxTarget, encodeWithWasm(wasm, { data: new Uint8Array(data), width: info.width, height: info.height }, profile));
        } else if (cli === 'ktx') {
          const args = [
            'create',
            '--format', isLinear ? 'R8G8B8A8_UNORM' : 'R8G8B8A8_SRGB',
            '--assign-tf', isLinear ? 'linear' : 'srgb',
            '--generate-mipmap',
            ...(mode === 'uastc'
              ? ['--encode', 'uastc', '--uastc-quality', '3', '--zstd', '18']
              : ['--encode', 'basis-lz', '--clevel', '4', '--qlevel', String(quality)]),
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
              : ['--bcmp', '--clevel', '4', '--qlevel', String(quality)]),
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
