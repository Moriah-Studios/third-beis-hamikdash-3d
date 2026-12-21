#!/usr/bin/env node
/**
 * Standalone Engine Pack Validator (CI + local verification).
 *
 * Verifies an exported `out/engine-pack/` directory produced by
 * `scripts/export-engine-pack.mjs`:
 *   - GNU GPL v3.0 LICENSE presence
 *   - manifest.json schema, SHA-256 digests, byte counts, and compression metadata
 *   - Core JSON domains and modular assembly, collider and anchor contracts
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
  'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE';
const LEGACY_COPYRIGHT =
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

const CORE_KEILIM = [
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
  --expect-profile=<name>           Assert the requested profile
  --expect-modular=<true|false>     Assert the requested pack layout
  --expect-max-texture-size=<n>     Assert the effective texture limit
  --expect-compression=<mode>       Assert manifest & model geometry compression ("meshopt" or "none")
  --expect-textures=<mode>          Assert manifest & model texture mode ("auto", "webp", "png", or "none")
  --expect-mode=<mode>              Assert manifest mode ("full" or "data-only")
  --expect-eras=<list|all|none>     Assert exact set of exported era IDs
  --expect-keilim=<list|core|all|none> Assert exact set of exported keilim IDs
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
      'expect-profile': { type: 'string' },
      'expect-modular': { type: 'string' },
      'expect-max-texture-size': { type: 'string' },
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
  const expectKeilimRaw = values['expect-keilim'] ?? null;

  let minSavingsPct = null;
  if (values['min-savings-pct'] !== undefined) {
    minSavingsPct = Number(values['min-savings-pct']);
    if (!Number.isFinite(minSavingsPct) || minSavingsPct < 0 || minSavingsPct >= 100) {
      throw new Error(`Invalid --min-savings-pct "${values['min-savings-pct']}". Expected number in [0, 100).`);
    }
  }

  return { packDir, expectProfile: values['expect-profile'], expectModular: values['expect-modular'],
    expectSize: values['expect-max-texture-size'], expectCompression, expectTextures, expectMode, expectEras, expectKeilimRaw, minSavingsPct };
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

const VARIANTS = [
  'menorah_curved', 'kevesh_east', 'incense_altar_yechezkel', 'ezras_nashim_third',
  'yesod_all_round', 'ritzpah_on_columns', 'paroches_offset', 'devir_40', 'open_yard',
  'har_habayis_kanim_500', 'soreg_chel', 'soreg_chel_nashim', 'soreg_chel_rear', 'gate_eilim_60', 'lishkos_ramchal',
];

function validateLayer(json, kind, id, check) {
  const names = new Set();
  const seen = new Set();
  const pending = [...(json.scenes?.[json.scene ?? 0]?.nodes ?? [])];
  const label = kind + ':' + id;
  while (pending.length) {
    const index = pending.pop();
    if (seen.has(index)) continue;
    seen.add(index);
    const node = json.nodes?.[index];
    if (!node) {
      check(false, label + ': missing GLB node ' + index);
      continue;
    }
    if (node.name) names.add(node.name);
    if (node.name?.startsWith('vfx-')) {
      check(node.mesh === undefined && !node.children?.length, label + ': expected empty anchor ' + node.name);
      for (const [field, length] of [['matrix', 16], ['translation', 3], ['rotation', 4], ['scale', 3]]) {
        if (node[field] !== undefined) check(node[field].length === length && node[field].every(Number.isFinite),
          label + ': invalid anchor transform ' + node.name);
      }
    }
    pending.push(...(node.children ?? []));
  }
  const requireNode = (name) => check(names.has(name), label + ': missing reachable node ' + name);
  if (kind === 'shared') {
    requireNode('jerusalem-terrain');
    requireNode('jerusalem-city');
  } else {
    check(!names.has('jerusalem-terrain') && !names.has('jerusalem-city'), label + ': contains shared terrain/city');
  }
  if (kind === 'era') requireNode('vfx-altar-fire');
  if (id === 'bayis_shlishi') requireNode('vfx-water-source');
  if (kind === 'era' || id === 'incense_altar_yechezkel') requireNode('vfx-ketores');
  if (kind === 'era' || id === 'menorah_curved') {
    const count = id === 'bayis_rishon' ? 77 : 7;
    for (let i = 0; i < count; i++) requireNode('vfx-menorah-lamp-' + i);
  }
  return names;
}

function validateAssembly(assembly, colliders, eraNodes, dataOnly, check) {
  check(assembly?.baseAmahMeters === 0.48, 'Invalid baseAmahMeters');
  check(JSON.stringify(assembly?.scalePivotMeters) === '[-59.52,0,0]', 'Invalid scalePivotMeters');
  for (const [id, meters] of [['rav_chaim_naeh', 0.48], ['chazon_ish', 0.576]]) {
    const value = assembly?.amahStandards?.[id];
    const he = value?.label?.he;
    check(value?.meters === meters && typeof he === 'string' && /[א-ת]/.test(he) && !/[a-z]/i.test(he),
      'Invalid amahStandards.' + id);
  }
  const validSolid = (s) => s && [s.x0, s.x1, s.z0, s.z1, s.y0, s.y1].every(Number.isFinite)
    && s.x0 < s.x1 && s.z0 < s.z1 && s.y0 < s.y1 && (s.shape !== 'heightfield' || s.rows?.length === s.nz);
  for (const era of ALL_ERAS) {
    const entry = colliders?.eras?.[era];
    check(entry?.base?.length > 0 && entry.base.every(validSolid), era + ': invalid base colliders');
    check(entry?.deltas && typeof entry.deltas === 'object', era + ': missing collider deltas');
    for (const [id, delta] of Object.entries(entry?.deltas ?? {})) {
      check(Array.isArray(delta?.remove) && delta.remove.every((i) => Number.isInteger(i) && i >= 0 && i < entry.base.length)
        && Array.isArray(delta.add) && delta.add.every(validSolid), era + ': invalid collider delta ' + id);
    }
  }
  check(Array.isArray(assembly?.rules), 'Missing assemblies.rules');
  const mounted = new Set();
  for (const rule of assembly?.rules ?? []) {
    const era = rule.when?.eraId;
    const names = eraNodes.get(era);
    check(ALL_ERAS.includes(era) && (dataOnly || names), 'Rule references unavailable era ' + era);
    check(Array.isArray(rule.hideNodes) && Array.isArray(rule.mountGlbs) && Array.isArray(rule.nodeTransformsAmos),
      era + ': malformed assembly rule');
    check(Object.hasOwn(colliders?.eras?.[era]?.deltas ?? {}, rule.colliderDelta), era + ': missing colliderDelta ' + rule.colliderDelta);
    for (const name of rule.hideNodes ?? []) {
      check(typeof name === 'string' && name && (dataOnly || names?.has(name)), era + ': missing hideNodes target ' + name);
    }
    for (const move of rule.nodeTransformsAmos ?? []) {
      check(typeof move.node === 'string' && (dataOnly || names?.has(move.node)), era + ': missing transform target ' + move.node);
      if (move.position) check(move.position.length === 3 && move.position.every(Number.isFinite), era + ': invalid move ' + move.node);
      if (move.rotationYDeltaRadians !== undefined) check(Number.isFinite(move.rotationYDeltaRadians), era + ': invalid turn ' + move.node);
    }
    for (const glb of rule.mountGlbs ?? []) {
      check(VARIANTS.some((id) => glb === 'models/shittos/' + id + '.glb'), era + ': unknown mountGlbs path ' + glb);
      mounted.add(glb);
    }
  }
  if (dataOnly || eraNodes.has('bayis_shlishi')) {
    for (const id of VARIANTS) check(mounted.has('models/shittos/' + id + '.glb'), 'No assembly rule for ' + id);
  }
}

const PACK_PATHS = {
  shared: /^models\/shared\/terrain_jerusalem\.glb$/,
  shittos: /^models\/shittos\/[a-z0-9_]+\.glb$/,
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

function validateStudyData(data, manifest, check) {
  function hebrew(value, path, localized = false) {
    if (localized && typeof value === 'string') check(!/[A-Za-z]/.test(value), path + ': Latin in Hebrew');
    if (value && typeof value === 'object')
      for (const [key, child] of Object.entries(value))
        hebrew(child, path + '.' + key, localized || ['he', 'titleHe', 'hebrew'].includes(key));
  }
  const text = value => typeof value === 'string' && value.trim().length > 0;
  const bilingual = v => text(v?.en) && text(v?.he);
  const vector = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
  const { sources, sequences, kedushah: k, stories } = data;
  const ids = new Set(sources.entries.map(s => s.id));
  if (stories && typeof stories === 'object') {
    hebrew(stories, 'stories');
    const storyMap = stories.TANACH_STORIES;
    check(storyMap && typeof storyMap === 'object' && !Array.isArray(storyMap), 'stories: missing TANACH_STORIES map');
    const storyEntries = Object.entries(storyMap ?? {});
    const storyCounts = manifest.data.stories?.counts;
    let totalScenes = 0;
    const sceneIds = new Set();
    for (const [key, story] of storyEntries) {
      check(story && story.id === key && bilingual(story.title) && bilingual(story.sourceBadge),
        'stories: invalid story metadata for ' + key);
      check(Array.isArray(story?.scenes) && story.scenes.length > 0, 'stories: missing scenes for ' + key);
      for (const scene of story?.scenes ?? []) {
        totalScenes += 1;
        check(text(scene?.id) && !sceneIds.has(scene.id), 'stories: duplicate or missing scene id in ' + key);
        sceneIds.add(scene?.id);
        check(ALL_ERAS.includes(scene?.era) && scene?.durationSec > 0 &&
          bilingual(scene?.title) && bilingual(scene?.narration) && bilingual(scene?.citation),
          'stories: invalid scene fields for ' + key + '/' + (scene?.id ?? '(unnamed)'));
        if (scene?.sourceId !== undefined && scene?.sourceId !== null && scene?.sourceId !== '') {
          check(ids.has(scene.sourceId), 'stories: unknown sourceId ' + scene.sourceId + ' in ' + key + '/' + scene.id);
        }
      }
    }
    if (storyCounts) {
      check(storyEntries.length === storyCounts.stories && totalScenes === storyCounts.scenes,
        'stories: counts mismatch (expected ' + storyCounts.stories + '/' + storyCounts.scenes +
          ', got ' + storyEntries.length + '/' + totalScenes + ')');
    }
  }
  const counts = manifest.data.sources.counts;
  if (counts?.archaeology !== undefined || k || sequences.byEra) {
    hebrew(sources, 'sources');
    const archaeology = sources.entries.filter(s => s.category === 'archaeology').length;
    check(archaeology > 0 && archaeology === counts.archaeology && counts.torah > 0 &&
      counts.torah + archaeology === counts.entries && counts.entries === ids.size &&
      sources.entries.length === ids.size, 'sources: category totals or IDs inconsistent');
    for (const s of sources.entries)
      check(sources.categories.some(c => c.id === s.category), 'sources: unknown category for ' + s.id);
  }
  if (manifest.data.sequences.counts?.eras !== undefined)
    check('byEra' in sequences, 'sequences: missing declared era catalogs');
  if ('byEra' in sequences) {
    hebrew(sequences, 'sequences');
    const base = sequences.AVODAH_SEQUENCES;
    const festivals = new Map(data.events.FESTIVAL_EVENTS.map(e => [e.id, e]));
    for (const play of Object.values(data.playthroughs.PLAYTHROUGHS)) {
      for (const { sequence } of play.steps) {
        if (!sequence) continue;
        const guide = base[sequence.id] ?? festivals.get(sequence.id);
        check(Number.isInteger(sequence.stage) && Boolean(guide?.stages?.[sequence.stage]),
          play.id + ': unknown sequence stage ' + sequence.id + '/' + sequence.stage);
      }
    }
    const EXPECTED_SEQUENCES = {
      yom_kippur: 13,
      tamid: 11,
      korbanos: 10,
      korban_olah: 4,
      korban_chatas: 3,
      korban_chatas_pnimis: 3,
      korban_asham: 3,
      korban_shelamim: 3,
      korban_todah: 3,
      korban_menachos: 3,
      korban_olas_haof: 2,
      korban_chatas_haof: 2,
      korban_bechor_maaser: 2,
    };
    const expectedCount = Object.keys(EXPECTED_SEQUENCES).length;
    const expectedStages = Object.values(EXPECTED_SEQUENCES).reduce((a, b) => a + b, 0);
    const totals = manifest.data.sequences.counts;
    check(totals.sequences === expectedCount && totals.stages === expectedStages && totals.eras === ALL_ERAS.length &&
      Object.keys(sequences.byEra).length === ALL_ERAS.length,
      'sequences: incorrect totals');
    for (const era of ['base', ...ALL_ERAS]) {
      const catalog = era === 'base' ? base : sequences.byEra[era];
      check(Object.keys(catalog).length === expectedCount, era + ': unexpected sequence count');
      for (const [id, length] of Object.entries(EXPECTED_SEQUENCES)) {
        const seq = catalog[id];
        check(seq.id === id && seq.stages.length === length && new Set(seq.stages.map(s => s.id)).size === length,
          era + ': invalid stages in ' + id);
        for (const [i, s] of seq.stages.entries()) {
          const camera = s.cameraAmos;
          check(text(s.id) && s.id === base[id].stages[i]?.id && s.durationSec > 0 &&
            (id !== 'korbanos' || s.sceneState.korbanStage === s.id) &&
            (!id.startsWith('korban_') || Boolean(s.sceneState.korbanStage)) &&
            vector(camera.pos) && vector(camera.target) && camera.fov > 0 && camera.fov < 180 &&
            [s.en, s.he].every(t => text(t.title) && text(t.narration) && t.citations.length &&
              t.citations.every(c => text(c.work) && text(c.ref))), era + ': invalid stage ' + s.id);
        }
      }
    }
  }
  if (!('kedushah' in manifest.data)) return;
  hebrew(k, 'kedushah');
  for (const key of ['roles', 'levels', 'zones', 'plans'])
    check(k[key].length === manifest.data.kedushah.counts[key], 'kedushah: wrong count ' + key);
  check(k.levels.length === 11 && k.levels.every((n, i) => n === i && k.zones.some(z => z.level === i)) &&
    k.zones[k.outside].id === 'outside' && k.zones[k.jerusalem].id === 'jerusalem' &&
    k.cityOutline.length >= 3 && k.cityOutline.every(p => Number.isFinite(p.x) && Number.isFinite(p.z)),
    'kedushah: invalid levels or city limits');
  const law = l => ['badge', 'slaughter', 'eating', 'source'].every(key => bilingual(l[key]));
  check(k.roles.length === 10 && new Set(k.roles.map(r => r.id)).size === 10 && k.roles.every(bilingual),
    'kedushah: invalid roles');
  for (const zone of k.zones) {
    check(text(zone.id) && bilingual(zone) && bilingual(zone.rule) && ids.has(zone.sourceId) &&
      k.levels.includes(zone.level) && law(zone.korbanosLaw) && zone.access.length === k.roles.length &&
      k.roles.every(r => zone.access.some(a => a.role === r.id && bilingual(a.rule) &&
        ['permitted', 'conditional', 'restricted'].includes(a.access))), 'kedushah: invalid zone ' + zone.id);
  }
  check(Array.isArray(data.shittos?.SHITTAH_PRESETS) && data.shittos.SHITTAH_PRESETS.length >= 9,
    'shittos: expected at least 9 SHITTAH_PRESETS');
  const controlMap = new Map(data.shittos.SHITTAH_CONTROLS.map((c) => [c.key, new Set(c.values)]));
  for (const preset of data.shittos.SHITTAH_PRESETS) {
    check(text(preset.id) && preset.options && typeof preset.options === 'object' &&
      text(preset.en?.name) && text(preset.he?.name) && !/[A-Za-z]/.test(preset.he.name),
      'shittos: invalid preset ' + (preset?.id ?? '(unnamed)'));
    for (const [optKey, optVal] of Object.entries(preset.options ?? {})) {
      const allowed = controlMap.get(optKey);
      check(Boolean(allowed && allowed.has(optVal)),
        'shittos: preset ' + preset.id + ' has unknown option ' + optKey + '=' + optVal);
    }
  }
  const keys = k.defaults.map(d => d.key);
  check(new Set(keys).size === 5 && k.defaults.every(d => d.value === data.shittos.DEFAULT_SHITTAH[d.key]),
    'kedushah: inconsistent Shittah defaults');
  check(keys.length === 5 && k.plans.length === 37 && k.strips.length === 6, 'kedushah: incomplete plans');
  for (const era of ALL_ERAS) {
    const strip = k.strips.find(s => s.era === era);
    const camp = ['mishkan', 'shiloh'].includes(era);
    const layout = data.eras.ERA_LAYOUT[era];
    const half = camp ? 2.5 : era === 'bayis_rishon' ? 14 : data.dimensions.MIZBEACH_HAOLAH.widths[0] / 2;
    const limit = layout.courtyard?.z0 ?? layout.innerCourt?.z0 ??
      (layout.azarah ? -layout.azarah.halfWidth : data.dimensions.AZARAH.floor.z[0]);
    const second = era === 'bayis_sheni' || era === 'bayis_sheni_ezra';
    check(strip.zoneId === (camp ? 'chatzer' : 'ezras_kohanim') &&
      strip.xMin === (second ? layout.heichalEast : layout.altar[0] - half) &&
      strip.xMax === (second ? layout.azarah.x1 : layout.altar[0] + half) && strip.zMin === limit &&
      strip.zMaxExclusive === (second ? limit + 60.5 + 2 ** -21 : layout.altar[2] - half) &&
      strip.korbanosLaw.tzafon === true && law(strip.korbanosLaw), 'kedushah: invalid Tzafon strip ' + era);
    const plans = k.plans.filter(p => p.era === era);
    const variants = new Set();
    for (const p of plans) {
      const answers = Object.fromEntries(p.when.map(a => [a.key, a.value]));
      variants.add(JSON.stringify(keys.map(key => answers[key])));
      check(new Set(p.when.map(a => a.key)).size === p.when.length && p.when.length === (era === 'bayis_shlishi' ? keys.length : 0) && p.when.every(a =>
        keys.includes(a.key) && data.shittos.SHITTAH_CONTROLS.some(c => c.key === a.key && c.values.includes(a.value))),
      'kedushah: invalid Shittah ' + era);
      check(p.areas.length && p.areas.every((a, i) => Number.isInteger(a.zone) && k.zones[a.zone] &&
        Number.isFinite(a.floor) && (camp && i === 0 ? a.unbounded === true : !a.unbounded &&
          [a.x0, a.x1, a.z0, a.z1].every(Number.isFinite) && a.x0 <= a.x1 && a.z0 <= a.z1)) &&
        p.areas.some(a => k.zones[a.zone].id === strip.zoneId), 'kedushah: invalid areas ' + era);
    }
    check(plans.length === variants.size && variants.size === (era === 'bayis_shlishi' ? 32 : 1), 'kedushah: missing variants ' + era);
  }
}

const NON_REVERENT_HE_RE = /מיהוה|אלוה|אלהים|לאדנינו|אלק(?!נה)/;
const NON_REVERENT_EN_RE = /\bGod\b/;

function checkReverence(value, fieldPath, check) {
  if (typeof value === 'string') {
    check(!NON_REVERENT_HE_RE.test(value), `${fieldPath}: non-reverent Hebrew divine name`);
    check(!NON_REVERENT_EN_RE.test(value), `${fieldPath}: standalone "God" (use Hashem / Divine)`);
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      checkReverence(child, `${fieldPath}.${key}`, check);
    }
  }
}

async function validateUnityStudyNotes(stories, check) {
  const studyNotesPath = path.join(ROOT, 'engines', 'unity', 'Runtime', 'Resources', 'ThirdBeisHaMikdash', 'StudyNotes.json');
  const tsCommentariesPath = path.join(ROOT, 'src', 'data', 'storyCommentaries.ts');
  if (!fs.existsSync(studyNotesPath) || !fs.existsSync(tsCommentariesPath)) return;
  let studyNotes;
  try {
    studyNotes = JSON.parse(await fsp.readFile(studyNotesPath, 'utf8'));
  } catch (err) {
    check(false, 'StudyNotes.json: invalid JSON (' + (err instanceof Error ? err.message : err) + ')');
    return;
  }
  const checkHebrew = (value, fieldPath, localized = false) => {
    if (localized && typeof value === 'string') check(!/[A-Za-z]/.test(value), fieldPath + ': Latin in Hebrew');
    if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        checkHebrew(child, fieldPath + '.' + key, localized || ['he', 'titleHe', 'hebrew'].includes(key));
      }
    }
  };
  checkHebrew(studyNotes, 'StudyNotes');
  checkReverence(studyNotes, 'StudyNotes.json', check);
  const { STORY_COMMENTARIES } = await import(new URL('../src/data/storyCommentaries.ts', import.meta.url).href);
  const noteMap = studyNotes?.commentaries ?? {};
  const tsIds = Object.keys(STORY_COMMENTARIES);
  const noteIds = Object.keys(noteMap);
  check(noteIds.length === tsIds.length,
    'StudyNotes.json: story count drift (expected ' + tsIds.length + ', got ' + noteIds.length + ')');
  for (const id of tsIds) {
    const expected = STORY_COMMENTARIES[id]?.length ?? 0;
    const actual = Array.isArray(noteMap[id]) ? noteMap[id].length : -1;
    check(actual === expected,
      'StudyNotes.json: commentary count drift for "' + id + '" (expected ' + expected + ', got ' + actual + ')');
  }
  for (const id of noteIds) {
    check(Object.hasOwn(STORY_COMMENTARIES, id), 'StudyNotes.json: unexpected story "' + id + '"');
  }
  const storyMap = stories?.TANACH_STORIES;
  if (storyMap && typeof storyMap === 'object') {
    for (const id of Object.keys(storyMap)) {
      check(Array.isArray(noteMap[id]) && noteMap[id].length > 0,
        'StudyNotes.json: missing commentaries for story "' + id + '"');
    }
  }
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

  const modular = manifest.modular === true;
  // Packs predating profiles have none of these fields.
  if (manifest.modular !== undefined || manifest.profile !== undefined || manifest.maxTextureSize !== undefined) {
    check(typeof manifest.modular === 'boolean', 'Invalid manifest.modular');
    check(['web-lite', 'quest-vr', 'desktop-hd', 'godot'].includes(manifest.profile), 'Invalid manifest.profile');
    check(Number.isSafeInteger(manifest.maxTextureSize) && manifest.maxTextureSize > 0, 'Invalid manifest.maxTextureSize');
  }
  if (opts.expectProfile !== undefined) check(manifest.profile === opts.expectProfile, 'Unexpected profile');
  if (opts.expectModular !== undefined) check(String(manifest.modular) === opts.expectModular, 'Unexpected modular layout');
  if (opts.expectSize !== undefined) check(manifest.maxTextureSize === Number(opts.expectSize), 'Unexpected maxTextureSize');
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

  // 3. Core data plus modular assembly and collider records
  let keilimJsonData = null;
  let totalDataBytes = 0;
  const domains = modular ? [...REQUIRED_DATA_DOMAINS, 'assemblies', 'colliders'] : [...REQUIRED_DATA_DOMAINS];
  if (Object.hasOwn(manifest.data ?? {}, 'kedushah')) domains.push('kedushah');
  if (Object.hasOwn(manifest.data ?? {}, 'radiosity')) domains.push('radiosity');
  const data = {};
  for (const domain of domains) {
    const entry = manifest.data?.[domain];
    if (!entry || typeof entry !== 'object') {
      errors.push(`manifest.data.${domain} missing`);
      continue;
    }
    if (modular) check(entry.path === 'data/' + domain + '.json', domain + ': unexpected path');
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
      data[domain] = parsed;
    } catch (err) {
      errors.push(`${entry.path}: invalid JSON (${err instanceof Error ? err.message : err})`);
    }
  }

  try {
    for (const [domain, payload] of Object.entries(data)) {
      checkReverence(payload, 'data/' + domain + '.json', check);
    }
    validateStudyData(data, manifest, check);
    await validateUnityStudyNotes(data.stories, check);
  } catch (err) {
    errors.push('Invalid study data: ' + err.message);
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

  const eraNodes = new Map();
  const layers = [];
  for (const [kind, ids] of [['shared', ['terrain_jerusalem']], ['shittos', VARIANTS]]) {
    const entries = manifest.models?.[kind] ?? [];
    const expected = modular && manifest.mode === 'full' ? ids : [];
    check(Array.isArray(entries) && entries.length === expected.length && expected.every((id) => entries.some((e) => e.id === id)),
      'Invalid manifest.models.' + kind);
    for (const entry of entries) layers.push([kind, entry]);
  }
  if (manifest.mode === 'data-only') {
    check(eraEntries.length === 0, `data-only mode should have 0 era models, got ${eraEntries.length}`);
    check(keilimEntries.length === 0, `data-only mode should have 0 keilim models, got ${keilimEntries.length}`);
  } else if (manifest.mode === 'full') {
    check(
      eraEntries.length + keilimEntries.length + layers.length > 0,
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
  if (opts.expectKeilimRaw !== null) {
    const trimmed = opts.expectKeilimRaw.trim();
    const lower = trimmed.toLowerCase();
    const catalogIds = [...keilimExpectedParts.keys()];
    let expectedKeilim;
    if (trimmed === '' || lower === 'none') {
      expectedKeilim = [];
    } else if (lower === 'core') {
      expectedKeilim = [...CORE_KEILIM];
    } else if (lower === 'all') {
      expectedKeilim = [...catalogIds];
    } else {
      expectedKeilim = parseExpectedIds(trimmed, catalogIds.length > 0 ? catalogIds : CORE_KEILIM, 'expect-keilim');
    }
    const actualKliIds = keilimEntries.map((e) => e?.id).filter(Boolean).sort();
    const expectedSorted = [...new Set(expectedKeilim)].sort();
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
    const folder = { kli: 'keilim', era: 'eras', shared: 'shared', shittos: 'shittos' }[kind];
    check(entry.path === 'models/' + folder + '/' + entry.id + '.glb', label + ': mismatched model path');
    if (kind === 'era') check(ALL_ERAS.includes(entry.id) && !eraNodes.has(entry.id), label + ': invalid or duplicate era');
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
      gltfJson.asset?.copyright === EXPECTED_COPYRIGHT || gltfJson.asset?.copyright === LEGACY_COPYRIGHT,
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

    if (modular && kind !== 'kli') {
      const names = validateLayer(gltfJson, kind, entry.id, check);
      if (kind === 'era') eraNodes.set(entry.id, names);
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

  for (const [kind, entry] of layers) await validateModel(kind, entry);
  if (modular) validateAssembly(data.assemblies, data.colliders, eraNodes, manifest.mode === 'data-only', check);
  if (manifest.data?.radiosity) {
    const rad = data.radiosity;
    check(rad && typeof rad === 'object', 'radiosity.json missing or malformed');
    for (const zone of ['ulam', 'heichal', 'devir']) {
      const coeffs = rad?.sanctuaryRadiosity?.[zone];
      check(Array.isArray(coeffs) && coeffs.length === 9, `radiosity.json: ${zone} must contain 9 SH coefficients`);
      if (Array.isArray(coeffs) && coeffs.length === 9) {
        for (const tuple of coeffs) {
          check(Array.isArray(tuple) && tuple.length === 3 && tuple.every(Number.isFinite),
            `radiosity.json: ${zone} coefficient must be 3 finite numbers`);
        }
        const [r, g, b] = coeffs[0] ?? [0, 0, 0];
        check(r > g && g > b && b > 0, `radiosity.json: ${zone} DC band must be warm golden (r > g > b > 0)`);
      }
    }
    check(
      Array.isArray(rad?.bakedPbrTextures) && rad.bakedPbrTextures.length >= 25,
      'radiosity.json: bakedPbrTextures must list at least 25 companion maps',
    );
    if (rad?.eraSanctuaryRadiosity !== undefined) {
      for (const eraId of ALL_ERAS) {
        const eraSet = rad.eraSanctuaryRadiosity?.[eraId];
        check(eraSet && typeof eraSet === 'object', `radiosity.json: eraSanctuaryRadiosity missing ${eraId}`);
        if (!eraSet || typeof eraSet !== 'object') continue;
        for (const zone of ['ulam', 'heichal', 'devir']) {
          const coeffs = eraSet[zone];
          check(Array.isArray(coeffs) && coeffs.length === 9, `radiosity.json: ${eraId}.${zone} must contain 9 SH coefficients`);
          if (Array.isArray(coeffs) && coeffs.length === 9) {
            for (const tuple of coeffs) {
              check(Array.isArray(tuple) && tuple.length === 3 && tuple.every(Number.isFinite),
                `radiosity.json: ${eraId}.${zone} coefficient must be 3 finite numbers`);
            }
            const [r, g, b] = coeffs[0] ?? [0, 0, 0];
            if (zone === 'ulam') {
              check(r > 0 && g > 0 && b > 0, `radiosity.json: ${eraId}.ulam DC band must be positive RGB`);
            } else {
              check(r > g && g > b && b > 0, `radiosity.json: ${eraId}.${zone} DC band must be warm golden (r > g > b > 0)`);
            }
          }
        }
      }
    }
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
  console.log(`  Data files:  ${domains.length} (${formatBytes(totalDataBytes)})`);
  console.log(`  GLB models:  ${eraEntries.length} eras, ${keilimEntries.length} keilim, ${layers.length} layers`);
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
