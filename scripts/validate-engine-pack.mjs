#!/usr/bin/env node
/**
 * Standalone Engine Pack Validator (CI + local verification).
 *
 * Verifies an exported `out/engine-pack/` directory produced by
 * `scripts/export-engine-pack.mjs`:
 *   - GNU GPL v3.0 LICENSE presence
 *   - manifest.json schema, SHA-256 digests, byte counts, and compression metadata
 *   - All 10 engine-agnostic data/*.json files
 *   - Binary glTF 2.0 (.glb) headers, chunk/buffer bounds, actual geometry,
 *     asset.copyright, EXT_meshopt_compression usage, and unique reachable
 *     `kli-part-*` node hierarchies
 *
 * Usage:
 *   node scripts/validate-engine-pack.mjs [packDir] [options]
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const EXPECTED_COPYRIGHT =
  'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.farbreng.org/LICENSE';

const REQUIRED_DATA_DOMAINS = [
  'dimensions',
  'herodianMount',
  'eras',
  'sources',
  'shittos',
  'sequences',
  'events',
  'stories',
  'playthroughs',
  'keilim',
];

const ALL_ERAS = [
  'mishkan',
  'shiloh',
  'bayis_rishon',
  'bayis_sheni_ezra',
  'bayis_sheni',
  'bayis_shlishi',
];

const ALL_KEILIM = [
  'aron_habris',
  'menorah',
  'shulchan',
  'mizbeach_hazahav',
  'kiyor',
  'mizbeach_haolah',
];

const GLB_MAGIC = 0x46546c67; // "glTF"
const GLB_JSON_CHUNK = 0x4e4f534a; // "JSON"
const GLB_BIN_CHUNK = 0x004e4942; // "BIN\0"

const VALID_TEXTURE_MODES = ['auto', 'webp', 'png', 'none'];

function printHelp() {
  console.log(`Usage: node scripts/validate-engine-pack.mjs [packDir] [options]

Options:
  --dir=<dir>                       Pack directory to validate (default: out/engine-pack)
  --expect-compression=<mode>       Assert manifest & model geometry compression ("meshopt" or "none")
  --expect-textures=<mode>          Assert manifest & model texture mode ("auto", "webp", "png", or "none")
  --expect-mode=<mode>              Assert manifest mode ("full" or "data-only")
  --expect-eras=<list|all|none>     Assert exact set of exported era IDs
  --expect-keilim=<list|all|none>   Assert exact set of exported keilim IDs
  --min-savings-pct=<percent>       Require at least N% total GLB savings when compression/textures active
  -h, --help                        Show this help message
`);
}

function parseExpectedIds(raw, allAllowed, flagName) {
  if (raw === undefined) return null;
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === 'none') return [];
  if (trimmed === 'all') return [...allAllowed];
  const ids = trimmed
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const id of ids) {
    if (!allAllowed.includes(id)) {
      throw new Error(`Invalid ID "${id}" for --${flagName}. Allowed: ${allAllowed.join(', ')}`);
    }
  }
  return [...new Set(ids)];
}

function parseCliArgs(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      dir: { type: 'string' },
      'expect-compression': { type: 'string' },
      'expect-textures': { type: 'string' },
      'expect-mode': { type: 'string' },
      'expect-eras': { type: 'string' },
      'expect-keilim': { type: 'string' },
      'min-savings-pct': { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
    strict: true,
  });

  if (values.help) {
    printHelp();
    process.exit(0);
  }

  const rawDir = values.dir ?? positionals[0] ?? 'out/engine-pack';
  const packDir = path.resolve(ROOT, rawDir);

  const expectCompression = values['expect-compression'] ?? null;
  if (expectCompression && !['meshopt', 'none'].includes(expectCompression)) {
    throw new Error(`Invalid --expect-compression "${expectCompression}". Expected "meshopt" or "none".`);
  }

  const expectTextures = values['expect-textures'] ?? null;
  if (expectTextures && !VALID_TEXTURE_MODES.includes(expectTextures)) {
    throw new Error(`Invalid --expect-textures "${expectTextures}". Expected one of: ${VALID_TEXTURE_MODES.join(', ')}.`);
  }

  const expectMode = values['expect-mode'] ?? null;
  if (expectMode && !['full', 'data-only'].includes(expectMode)) {
    throw new Error(`Invalid --expect-mode "${expectMode}". Expected "full" or "data-only".`);
  }

  const expectEras = parseExpectedIds(values['expect-eras'], ALL_ERAS, 'expect-eras');
  const expectKeilim = parseExpectedIds(values['expect-keilim'], ALL_KEILIM, 'expect-keilim');

  let minSavingsPct = null;
  if (values['min-savings-pct'] !== undefined) {
    minSavingsPct = Number(values['min-savings-pct']);
    if (!Number.isFinite(minSavingsPct) || minSavingsPct < 0 || minSavingsPct >= 100) {
      throw new Error(`Invalid --min-savings-pct "${values['min-savings-pct']}". Expected number in [0, 100).`);
    }
  }

  return { packDir, expectCompression, expectTextures, expectMode, expectEras, expectKeilim, minSavingsPct };
}

function sha256Buffer(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function formatBytes(bytes) {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(1)} kB`;
  return `${bytes} B`;
}

/**
 * Parse and validate a binary glTF 2.0 (.glb) buffer, returning its JSON chunk
 * and binary chunk size.
 */
function parseGlb(buf, label) {
  if (buf.byteLength < 20) {
    throw new Error(`${label}: file too small for GLB header (${buf.byteLength} bytes)`);
  }
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const magic = view.getUint32(0, true);
  const version = view.getUint32(4, true);
  const declaredLength = view.getUint32(8, true);

  if (magic !== GLB_MAGIC) {
    throw new Error(`${label}: invalid GLB magic 0x${magic.toString(16)} (expected 0x46546c67)`);
  }
  if (version !== 2) {
    throw new Error(`${label}: unsupported glTF version ${version} (expected 2)`);
  }
  if (declaredLength !== buf.byteLength) {
    throw new Error(`${label}: header length ${declaredLength} !== file size ${buf.byteLength}`);
  }

  const jsonChunkLen = view.getUint32(12, true);
  const jsonChunkType = view.getUint32(16, true);
  if (jsonChunkType !== GLB_JSON_CHUNK) {
    throw new Error(`${label}: chunk 0 type 0x${jsonChunkType.toString(16)} is not JSON`);
  }
  if (jsonChunkLen === 0 || jsonChunkLen % 4 !== 0) {
    throw new Error(`${label}: JSON chunk length ${jsonChunkLen} is empty or not 4-byte aligned`);
  }
  const jsonEnd = 20 + jsonChunkLen;
  if (jsonEnd > buf.byteLength) {
    throw new Error(`${label}: JSON chunk overflows file (${jsonEnd} > ${buf.byteLength})`);
  }

  let json;
  try {
    const jsonText = new TextDecoder('utf-8', { fatal: true }).decode(
      new Uint8Array(buf.buffer, buf.byteOffset + 20, jsonChunkLen),
    );
    json = JSON.parse(jsonText);
  } catch (err) {
    throw new Error(`${label}: failed to parse GLB JSON chunk: ${err instanceof Error ? err.message : err}`);
  }

  let binChunkLen = null;
  let offset = jsonEnd;
  while (offset < buf.byteLength) {
    if (offset + 8 > buf.byteLength) {
      throw new Error(`${label}: truncated trailing chunk header at offset ${offset}`);
    }
    const chunkLen = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    if (chunkLen % 4 !== 0) {
      throw new Error(`${label}: trailing chunk at ${offset} length ${chunkLen} is not 4-byte aligned`);
    }
    if (offset + 8 + chunkLen > buf.byteLength) {
      throw new Error(`${label}: trailing chunk overflows file (${offset + 8 + chunkLen} > ${buf.byteLength})`);
    }
    if (offset === jsonEnd) {
      if (chunkType !== GLB_BIN_CHUNK) {
        throw new Error(`${label}: unexpected second chunk type 0x${chunkType.toString(16)} (expected BIN)`);
      }
      binChunkLen = chunkLen;
    }
    offset += 8 + chunkLen;
  }

  return { json, binChunkLen };
}

/**
 * Verify all GLB buffers and bufferViews reference valid binary data within bounds.
 */
function validateGlbBuffers(json, binChunkLen, compression, label, check) {
  const buffers = Array.isArray(json.buffers) ? json.buffers : [];
  const bufferViews = Array.isArray(json.bufferViews) ? json.bufferViews : [];

  check(buffers.length > 0, `${label}: GLB declares no buffers`);

  let hasEmbeddedBinary = false;
  for (let i = 0; i < buffers.length; i++) {
    const b = buffers[i];
    const isMeshoptFallback = Boolean(b?.extensions?.EXT_meshopt_compression?.fallback);
    if (!b || typeof b.byteLength !== 'number' || b.byteLength < 0) {
      check(false, `${label}: buffer[${i}] has invalid byteLength`);
      continue;
    }
    if (isMeshoptFallback || typeof b.uri === 'string') continue;

    hasEmbeddedBinary = true;
    check(
      binChunkLen !== null && binChunkLen >= b.byteLength,
      `${label}: buffer[${i}] declares ${b.byteLength} bytes but BIN chunk has ${binChunkLen ?? 0} bytes`,
    );
  }
  check(hasEmbeddedBinary && (binChunkLen ?? 0) > 0, `${label}: GLB is missing embedded binary payload`);

  let meshoptViewCount = 0;
  for (let i = 0; i < bufferViews.length; i++) {
    const bv = bufferViews[i];
    if (!bv || typeof bv !== 'object') continue;
    const baseBuf = typeof bv.buffer === 'number' ? buffers[bv.buffer] : null;
    const isFallback = Boolean(baseBuf?.extensions?.EXT_meshopt_compression?.fallback);
    const decodedOff = bv.byteOffset ?? 0;
    const decodedLen = bv.byteLength ?? 0;
    const meshoptExt = bv.extensions?.EXT_meshopt_compression;

    check(
      Boolean(baseBuf) && decodedOff >= 0 && decodedLen >= 0 && decodedOff + decodedLen <= baseBuf.byteLength,
      `${label}: bufferView[${i}] decoded range [${decodedOff}, ${decodedOff + decodedLen}) exceeds buffer[${bv.buffer}]`,
    );

    if (isFallback && !meshoptExt) {
      check(false, `${label}: bufferView[${i}] references meshopt fallback buffer[${bv.buffer}] without EXT_meshopt_compression metadata`);
      continue;
    }

    if (meshoptExt) {
      meshoptViewCount += 1;
      const targetBuf = buffers[meshoptExt.buffer];
      const targetIsFallback = Boolean(targetBuf?.extensions?.EXT_meshopt_compression?.fallback);
      const off = meshoptExt.byteOffset ?? 0;
      const len = meshoptExt.byteLength ?? 0;
      check(
        Boolean(targetBuf) && !targetIsFallback && off >= 0 && len > 0 && off + len <= targetBuf.byteLength,
        `${label}: bufferView[${i}] EXT_meshopt_compression encoded range [${off}, ${off + len}) invalid for buffer[${meshoptExt.buffer}]`,
      );
      check(
        Number.isInteger(meshoptExt.count) && meshoptExt.count > 0 &&
          Number.isInteger(meshoptExt.byteStride) && meshoptExt.byteStride > 0 &&
          typeof meshoptExt.mode === 'string' && meshoptExt.mode.length > 0,
        `${label}: bufferView[${i}] EXT_meshopt_compression has invalid count/byteStride/mode`,
      );
      check(
        meshoptExt.count * meshoptExt.byteStride === decodedLen,
        `${label}: bufferView[${i}] decoded byteLength (${decodedLen}) !== count*byteStride (${meshoptExt.count * meshoptExt.byteStride})`,
      );
    }
  }

  if (compression === 'meshopt') {
    check(meshoptViewCount > 0, `${label}: meshopt-compressed GLB has 0 bufferViews with EXT_meshopt_compression`);
  } else {
    check(meshoptViewCount === 0, `${label}: uncompressed GLB has ${meshoptViewCount} bufferViews with EXT_meshopt_compression`);
  }
}

/**
 * Verify every expected `kli-part-*` node exists uniquely and is reachable from the default scene.
 */
function validateKeilimPartNodes(json, expectedNodes, label, check) {
  const nodes = Array.isArray(json.nodes) ? json.nodes : [];
  const allKliNodes = [];
  const nameCounts = new Map();

  for (let i = 0; i < nodes.length; i++) {
    const name = nodes[i]?.name;
    if (typeof name === 'string' && name.startsWith('kli-part-')) {
      allKliNodes.push({ index: i, name });
      nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
    }
  }

  for (const [name, count] of nameCounts.entries()) {
    check(count === 1, `${label}: duplicate kli-part node "${name}" (${count} occurrences)`);
  }

  const sceneIdx = json.scene ?? 0;
  const rootIndices = Array.isArray(json.scenes?.[sceneIdx]?.nodes) ? json.scenes[sceneIdx].nodes : [];
  const reachableKliNames = new Set();
  const visited = new Set();

  const walk = (idx) => {
    if (visited.has(idx)) return;
    visited.add(idx);
    const node = nodes[idx];
    if (!node) return;
    if (typeof node.name === 'string' && node.name.startsWith('kli-part-')) {
      reachableKliNames.add(node.name);
    }
    if (Array.isArray(node.children)) {
      for (const childIdx of node.children) walk(childIdx);
    }
  };
  for (const rootIdx of rootIndices) walk(rootIdx);

  for (const { name } of allKliNodes) {
    check(reachableKliNames.has(name), `${label}: detached kli-part node "${name}" is not reachable from scene[${sceneIdx}]`);
  }

  const missing = expectedNodes.filter((name) => !reachableKliNames.has(name));
  check(missing.length === 0, `${label}: missing reachable kli-part-* nodes: ${missing.join(', ')}`);
  check(
    reachableKliNames.size === expectedNodes.length && allKliNodes.length === expectedNodes.length,
    `${label}: expected ${expectedNodes.length} unique reachable kli-part-* nodes, found ${reachableKliNames.size} reachable (${allKliNodes.length} total)`,
  );

  return reachableKliNames.size;
}

const PACK_PATHS = {
  root: /^(?:manifest\.json|LICENSE)$/,
  data: /^data\/[A-Za-z0-9_-]+\.json$/,
  era: /^models\/eras\/[A-Za-z0-9_-]+\.glb$/,
  kli: /^models\/keilim\/[A-Za-z0-9_-]+\.glb$/,
};

function packFile(root, kind, name) {
  if (typeof name !== 'string' || !PACK_PATHS[kind].test(name)) {
    throw new Error('Unsafe ' + kind + ' pack path: ' + JSON.stringify(name));
  }
  const candidate = path.resolve(root, name);
  if (!fs.existsSync(candidate)) return null;
  const file = fs.realpathSync(candidate);
  const relative = path.relative(root, file);
  if (!relative || relative === '..' || relative.startsWith('..' + path.sep) ||
      path.isAbsolute(relative) || !fs.statSync(file).isFile()) {
    throw new Error('Unsafe pack file: ' + name);
  }
  return file;
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  const errors = [];
  const check = (cond, msg) => {
    if (!cond) errors.push(msg);
  };

  if (!fs.existsSync(opts.packDir)) {
    console.error(`FAIL: Pack directory does not exist: ${opts.packDir}`);
    process.exit(1);
  }

  // 1. LICENSE check
  const root = fs.realpathSync(opts.packDir);
  const licensePath = packFile(root, 'root', 'LICENSE');
  if (!licensePath) {
    errors.push('Missing LICENSE file in pack root');
  } else {
    const licenseText = await fsp.readFile(licensePath, 'utf8');
    check(licenseText.length > 0, 'LICENSE file is empty');
    check(
      licenseText.includes('GNU GENERAL PUBLIC LICENSE') && licenseText.includes('Version 3'),
      'LICENSE file does not appear to be GNU GPL v3.0',
    );
  }

  // 2. manifest.json check
  const manifestPath = packFile(root, 'root', 'manifest.json');
  if (!manifestPath) {
    console.error('FAIL: Missing manifest.json');
    process.exit(1);
  }

  let manifest;
  try {
    manifest = JSON.parse(await fsp.readFile(manifestPath, 'utf8'));
  } catch (err) {
    console.error(`FAIL: Invalid manifest.json: ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  }

  check(typeof manifest.schemaVersion === 'string' && manifest.schemaVersion.length > 0, 'manifest.schemaVersion missing');
  check(typeof manifest.generatedAt === 'string' && !Number.isNaN(Date.parse(manifest.generatedAt)), 'manifest.generatedAt invalid');
  check(manifest.mode === 'full' || manifest.mode === 'data-only', `manifest.mode invalid: ${manifest.mode}`);
  check(
    manifest.compression === 'meshopt' || manifest.compression === 'none',
    `manifest.compression invalid: ${manifest.compression}`,
  );
  check(
    VALID_TEXTURE_MODES.includes(manifest.textures),
    `manifest.textures invalid: ${manifest.textures}`,
  );
  check(manifest.license?.file === 'LICENSE', 'manifest.license.file must be LICENSE');
  check(manifest.license?.spdx === 'GPL-3.0-or-later', `manifest.license.spdx mismatch: ${manifest.license?.spdx}`);
  check(manifest.coordinateSystem?.amahMeters === 0.48, `manifest.coordinateSystem.amahMeters !== 0.48`);

  if (opts.expectMode) {
    check(manifest.mode === opts.expectMode, `Expected manifest.mode="${opts.expectMode}", got "${manifest.mode}"`);
  }
  if (opts.expectCompression) {
    check(
      manifest.compression === opts.expectCompression,
      `Expected manifest.compression="${opts.expectCompression}", got "${manifest.compression}"`,
    );
  }
  if (opts.expectTextures) {
    check(
      manifest.textures === opts.expectTextures,
      `Expected manifest.textures="${opts.expectTextures}", got "${manifest.textures}"`,
    );
  }

  // 3. Data files check (all 10 domains)
  let keilimJsonData = null;
  let totalDataBytes = 0;
  for (const domain of REQUIRED_DATA_DOMAINS) {
    const entry = manifest.data?.[domain];
    if (!entry || typeof entry !== 'object') {
      errors.push(`manifest.data.${domain} missing`);
      continue;
    }
    const filePath = packFile(root, 'data', entry.path);
    if (!filePath) {
      errors.push(`Missing data file for ${domain}: ${entry.path}`);
      continue;
    }
    const buf = await fsp.readFile(filePath);
    totalDataBytes += buf.byteLength;
    check(buf.byteLength === entry.bytes, `${entry.path}: byte size ${buf.byteLength} !== manifest ${entry.bytes}`);
    const digest = sha256Buffer(buf);
    check(digest === entry.sha256, `${entry.path}: sha256 mismatch`);
    try {
      const parsed = JSON.parse(buf.toString('utf8'));
      if (domain === 'keilim') keilimJsonData = parsed;
    } catch (err) {
      errors.push(`${entry.path}: invalid JSON (${err instanceof Error ? err.message : err})`);
    }
  }

  const keilimExpectedParts = new Map();
  if (Array.isArray(keilimJsonData?.keilim)) {
    for (const kli of keilimJsonData.keilim) {
      if (kli?.id && Array.isArray(kli.parts)) {
        keilimExpectedParts.set(
          kli.id,
          kli.parts.map((p) => p.gltfNodeName).filter(Boolean),
        );
      }
    }
  }

  // 4. Models check
  const eraEntries = Array.isArray(manifest.models?.eras) ? manifest.models.eras : [];
  const keilimEntries = Array.isArray(manifest.models?.keilim) ? manifest.models.keilim : [];
  check(Array.isArray(manifest.models?.eras), 'manifest.models.eras must be an array');
  check(Array.isArray(manifest.models?.keilim), 'manifest.models.keilim must be an array');

  if (manifest.mode === 'data-only') {
    check(eraEntries.length === 0, `data-only mode should have 0 era models, got ${eraEntries.length}`);
    check(keilimEntries.length === 0, `data-only mode should have 0 keilim models, got ${keilimEntries.length}`);
  } else if (manifest.mode === 'full') {
    check(
      eraEntries.length + keilimEntries.length > 0,
      'full mode pack contains zero GLB models (expected at least one era or keilim GLB)',
    );
  }

  if (opts.expectEras !== null) {
    const actualEraIds = eraEntries.map((e) => e?.id).filter(Boolean).sort();
    const expectedSorted = [...opts.expectEras].sort();
    check(
      JSON.stringify(actualEraIds) === JSON.stringify(expectedSorted),
      `Era models mismatch: expected [${expectedSorted.join(', ')}], got [${actualEraIds.join(', ')}]`,
    );
  }
  if (opts.expectKeilim !== null) {
    const actualKliIds = keilimEntries.map((e) => e?.id).filter(Boolean).sort();
    const expectedSorted = [...opts.expectKeilim].sort();
    check(
      JSON.stringify(actualKliIds) === JSON.stringify(expectedSorted),
      `Keilim models mismatch: expected [${expectedSorted.join(', ')}], got [${actualKliIds.join(', ')}]`,
    );
  }

  let totalRawGlbBytes = 0;
  let totalFinalGlbBytes = 0;
  const modelSummaries = [];

  const validateModel = async (kind, entry) => {
    const label = `${kind}:${entry?.id ?? 'unknown'}`;
    if (!entry || typeof entry.path !== 'string') {
      errors.push(`${label}: invalid manifest model entry`);
      return;
    }
    if (entry.glb !== undefined && entry.glb !== entry.path) {
      errors.push(label + ': glb must match path');
      return;
    }
    const fullPath = packFile(root, kind, entry.path);
    if (!fullPath) {
      errors.push(`${label}: missing GLB file ${entry.path}`);
      return;
    }

    const buf = await fsp.readFile(fullPath);
    const digest = sha256Buffer(buf);

    check(buf.byteLength === entry.bytes, `${label}: size ${buf.byteLength} !== manifest.bytes ${entry.bytes}`);
    check(digest === entry.sha256, `${label}: sha256 mismatch`);
    check(
      Number.isInteger(entry.rawBytes) && entry.rawBytes > 0,
      `${label}: invalid rawBytes (${entry.rawBytes})`,
    );
    check(
      entry.compression === 'meshopt' || entry.compression === 'none',
      `${label}: invalid compression (${entry.compression})`,
    );
    check(
      entry.compression === manifest.compression,
      `${label}: model compression "${entry.compression}" does not match manifest.compression "${manifest.compression}"`,
    );
    check(
      VALID_TEXTURE_MODES.includes(entry.textures),
      `${label}: invalid textures (${entry.textures})`,
    );
    check(
      entry.textures === manifest.textures,
      `${label}: model textures "${entry.textures}" does not match manifest.textures "${manifest.textures}"`,
    );

    if (opts.expectCompression) {
      check(
        entry.compression === opts.expectCompression,
        `${label}: expected compression "${opts.expectCompression}", got "${entry.compression}"`,
      );
    }
    if (opts.expectTextures) {
      check(
        entry.textures === opts.expectTextures,
        `${label}: expected textures "${opts.expectTextures}", got "${entry.textures}"`,
      );
    }

    if (entry.compression === 'none' && entry.textures === 'none') {
      check(entry.rawBytes === entry.bytes, `${label}: rawBytes (${entry.rawBytes}) !== bytes (${entry.bytes}) for uncompressed GLB`);
    } else {
      check(
        entry.rawBytes >= entry.bytes,
        `${label}: optimized bytes (${entry.bytes}) exceeded rawBytes (${entry.rawBytes})`,
      );
    }

    totalRawGlbBytes += entry.rawBytes ?? buf.byteLength;
    totalFinalGlbBytes += buf.byteLength;

    let gltfJson;
    let binChunkLen;
    try {
      ({ json: gltfJson, binChunkLen } = parseGlb(buf, label));
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
      return;
    }

    // Actual geometry + binary buffer integrity
    const meshCount = Array.isArray(gltfJson.meshes) ? gltfJson.meshes.length : 0;
    const accessorCount = Array.isArray(gltfJson.accessors) ? gltfJson.accessors.length : 0;
    check(meshCount > 0, `${label}: GLB contains 0 meshes`);
    check(accessorCount > 0, `${label}: GLB contains 0 accessors`);
    validateGlbBuffers(gltfJson, binChunkLen, entry.compression, label, check);

    check(
      gltfJson.asset?.copyright === EXPECTED_COPYRIGHT,
      `${label}: asset.copyright mismatch (got ${JSON.stringify(gltfJson.asset?.copyright)})`,
    );

    const extsUsed = Array.isArray(gltfJson.extensionsUsed) ? gltfJson.extensionsUsed : [];
    const imageCount = Array.isArray(gltfJson.images) ? gltfJson.images.length : 0;
    if (entry.compression === 'meshopt') {
      check(
        extsUsed.includes('EXT_meshopt_compression'),
        `${label}: missing EXT_meshopt_compression in extensionsUsed (${JSON.stringify(extsUsed)})`,
      );
    } else if (entry.compression === 'none') {
      check(
        !extsUsed.includes('EXT_meshopt_compression'),
        `${label}: uncompressed GLB unexpectedly uses EXT_meshopt_compression`,
      );
      check(
        !extsUsed.includes('KHR_mesh_quantization'),
        `${label}: non-meshopt GLB unexpectedly uses KHR_mesh_quantization`,
      );
    }

    if (entry.textures === 'webp' && imageCount > 0) {
      check(
        extsUsed.includes('EXT_texture_webp'),
        `${label}: missing EXT_texture_webp in extensionsUsed (${JSON.stringify(extsUsed)})`,
      );
    } else if (entry.textures !== 'webp') {
      check(
        !extsUsed.includes('EXT_texture_webp'),
        `${label}: textures="${entry.textures}" GLB unexpectedly uses EXT_texture_webp`,
      );
    }

    let kliPartsSummary = '';
    if (kind === 'kli') {
      const expectedNodes = keilimExpectedParts.get(entry.id);
      if (!expectedNodes || expectedNodes.length === 0) {
        errors.push(`${label}: id "${entry.id}" not found in data/keilim.json`);
      } else {
        const reachableCount = validateKeilimPartNodes(gltfJson, expectedNodes, label, check);
        kliPartsSummary = ` | kli-part nodes: ${reachableCount}/${expectedNodes.length}`;
      }
    }

    const savingsPct = entry.rawBytes > 0 ? ((1 - buf.byteLength / entry.rawBytes) * 100).toFixed(1) : '0.0';
    modelSummaries.push(
      `  - ${entry.path} [${entry.compression}/${entry.textures}] ${formatBytes(entry.rawBytes)} -> ${formatBytes(buf.byteLength)} (-${savingsPct}%) | meshes=${meshCount}${kliPartsSummary}`,
    );
  };

  for (const entry of eraEntries) {
    await validateModel('era', entry);
  }
  for (const entry of keilimEntries) {
    await validateModel('kli', entry);
  }

  const totalSavingsPct =
    totalRawGlbBytes > 0 ? (1 - totalFinalGlbBytes / totalRawGlbBytes) * 100 : 0;

  if (
    opts.minSavingsPct !== null &&
    (manifest.compression === 'meshopt' || manifest.textures !== 'none') &&
    totalRawGlbBytes > 0
  ) {
    check(
      totalSavingsPct >= opts.minSavingsPct,
      `Aggregate GLB savings ${totalSavingsPct.toFixed(1)}% < required ${opts.minSavingsPct}%`,
    );
  }

  console.log(`Engine Pack Validation: ${opts.packDir}`);
  console.log(`  Mode:        ${manifest.mode}`);
  console.log(`  Compression: ${manifest.compression}`);
  console.log(`  Textures:    ${manifest.textures}`);
  console.log(`  Data files:  ${REQUIRED_DATA_DOMAINS.length} (${formatBytes(totalDataBytes)})`);
  console.log(`  GLB models:  ${eraEntries.length} eras, ${keilimEntries.length} keilim`);
  if (modelSummaries.length > 0) {
    for (const line of modelSummaries) console.log(line);
    console.log(
      `  Total GLB:   ${formatBytes(totalRawGlbBytes)} -> ${formatBytes(totalFinalGlbBytes)} (-${totalSavingsPct.toFixed(1)}%)`,
    );
  }

  if (errors.length > 0) {
    console.error(`\nVALIDATION FAILED (${errors.length} issue${errors.length === 1 ? '' : 's'}):`);
    for (const err of errors) {
      console.error(`  ✗ ${err}`);
    }
    process.exit(1);
  }

  console.log('VALIDATION PASSED: all hashes, GLB headers, buffers, GPLv3 copyright, extensions, and kli-part-* nodes verified.');
}

main().catch((err) => {
  console.error('FAIL:', err instanceof Error ? err.message : err);
  process.exit(1);
});
