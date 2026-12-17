#!/usr/bin/env node
/**
 * Headless Web -> Native Engine (Godot / Unity) Asset & Data Export Pipeline.
 *
 * Compiles this repository's TypeScript Torah data (Single Source of Truth) and
 * Three.js 3D models into an engine-agnostic, self-contained package under
 * `out/engine-pack/` (configurable via `--out=<dir>`):
 *
 *   <out>/
 *   ├── LICENSE                 (GNU GPL v3.0 copied from repo root)
 *   ├── manifest.json           (schema, license, coordinate system, hashes, GPU audit)
 *   ├── data/                   (10 engine-agnostic JSON files compiled via Vite SSR)
 *   │   ├── dimensions.json
 *   │   ├── herodianMount.json
 *   │   ├── eras.json
 *   │   ├── sources.json
 *   │   ├── shittos.json
 *   │   ├── sequences.json
 *   │   ├── events.json
 *   │   ├── stories.json
 *   │   ├── playthroughs.json
 *   │   └── keilim.json
 *   └── models/                 (binary glTF 2.0 .glb exports, skipped in --data-only)
 *       ├── eras/<eraId>.glb
 *       └── keilim/<kliId>.glb
 *
 * Usage:
 *   node scripts/export-engine-pack.mjs [options]
 *   npm run export:engine -- --data-only
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const ALL_ERAS = [
  'mishkan',
  'shiloh',
  'bayis_rishon',
  'bayis_sheni_ezra',
  'bayis_sheni',
  'bayis_shlishi',
];

const DEFAULT_ERAS = ['bayis_shlishi', 'bayis_sheni'];

const ALL_KEILIM = [
  'aron_habris',
  'menorah',
  'shulchan',
  'mizbeach_hazahav',
  'kiyor',
  'mizbeach_haolah',
];

const LICENSE_META = {
  name: 'GNU GPL v3.0',
  spdx: 'GPL-3.0-or-later',
  url: 'https://mikdash.farbreng.org/LICENSE',
  file: 'LICENSE',
};

const GLB_COPYRIGHT = 'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.farbreng.org/LICENSE';

const COORDINATE_SYSTEM = {
  up: '+Y',
  east: '+X',
  south: '+Z',
  unit: 'meters',
  amahMeters: 0.48,
  handedness: 'right-handed (glTF 2.0)',
};

const VALID_TEXTURE_MODES = ['auto', 'webp', 'png', 'none'];

function printHelp() {
  console.log(`Usage: node scripts/export-engine-pack.mjs [options]

Options:
  --out=<dir>            Output directory (default: out/engine-pack)
  --data-only            Emit manifest.json, data/*.json, and LICENSE only (skip Chromium GLB export)
  --no-compress          Keep raw untouched GLBs (disables both Meshopt geometry & texture compression)
  --no-meshopt           Skip EXT_meshopt_compression + KHR_mesh_quantization (Godot 4.3+ compatible; keeps dedup/prune + textures)
  --textures=<mode>      PBR texture compression: auto (core JPEG+PNG, default), webp (EXT_texture_webp), png (lossless), none
  --eras=<comma-list>    Era IDs to export as GLB (default: ${DEFAULT_ERAS.join(',')})
  --all-eras             Export all 6 historical & prophetic eras (${ALL_ERAS.join(',')})
  --keilim=<comma-list>  Keilim IDs to export as GLB (default: ${ALL_KEILIM.join(',')})
  --no-keilim            Skip Keilim Studio GLB exports
  --port=<port>          Local HTTP server port for headless GLB capture (default: 4185)
  -h, --help             Show this help message
`);
}

function parseListOption(raw, allowed, flagName) {
  const items = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const id of items) {
    if (!allowed.includes(id)) {
      throw new Error(`Invalid value "${id}" for --${flagName}. Allowed: ${allowed.join(', ')}`);
    }
  }
  return [...new Set(items)];
}

function parseCliArgs(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      out: { type: 'string', default: 'out/engine-pack' },
      'data-only': { type: 'boolean', default: false },
      'no-compress': { type: 'boolean', default: false },
      'no-meshopt': { type: 'boolean', default: false },
      textures: { type: 'string' },
      eras: { type: 'string' },
      'all-eras': { type: 'boolean', default: false },
      keilim: { type: 'string' },
      'no-keilim': { type: 'boolean', default: false },
      port: { type: 'string', default: '4185' },
      help: { type: 'boolean', short: 'h', default: false },
    },
    strict: true,
  });

  if (values.help) {
    printHelp();
    process.exit(0);
  }

  const port = Number(values.port);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error(`--port must be an integer between 1 and 65535 (received "${values.port}")`);
  }

  const eras = values['all-eras']
    ? [...ALL_ERAS]
    : values.eras !== undefined
      ? parseListOption(values.eras, ALL_ERAS, 'eras')
      : [...DEFAULT_ERAS];

  const keilim = values['no-keilim']
    ? []
    : values.keilim !== undefined
      ? parseListOption(values.keilim, ALL_KEILIM, 'keilim')
      : [...ALL_KEILIM];

  const outDir = path.resolve(ROOT, values.out);
  const dataOnly = Boolean(values['data-only']);
  const noCompress = Boolean(values['no-compress']);
  const noMeshopt = Boolean(values['no-meshopt']);

  if (values.textures !== undefined && !VALID_TEXTURE_MODES.includes(values.textures)) {
    throw new Error(`Invalid --textures "${values.textures}". Allowed: ${VALID_TEXTURE_MODES.join(', ')}`);
  }
  if (noCompress && values.textures !== undefined && values.textures !== 'none') {
    throw new Error('Cannot combine --no-compress with --textures (use --no-meshopt --textures=<mode> for uncompressed geometry with texture compression).');
  }

  const compression = dataOnly || noCompress || noMeshopt ? 'none' : 'meshopt';
  const textures = dataOnly || noCompress ? 'none' : (values.textures ?? 'auto');

  return {
    outDir,
    dataOnly,
    compression,
    textures,
    eras,
    keilim,
    port,
  };
}

/**
 * Safe JSON serializer that strips functions, symbols, and undefined values
 * while converting Set/Map/TypedArrays into plain JSON structures.
 */
function toPlainJson(value) {
  return JSON.stringify(
    value,
    (_key, v) => {
      if (typeof v === 'function' || typeof v === 'symbol') return undefined;
      if (v instanceof Set) return [...v];
      if (v instanceof Map) return Object.fromEntries(v.entries());
      if (ArrayBuffer.isView(v)) return Array.from(v);
      if (typeof v === 'number' && !Number.isFinite(v)) return null;
      return v;
    },
    2,
  );
}

function sha256Buffer(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

async function writeJsonFile(outDir, relPath, payload, counts) {
  const fullPath = path.join(outDir, relPath);
  await fsp.mkdir(path.dirname(fullPath), { recursive: true });
  const text = `${toPlainJson(payload)}\n`;
  const buf = Buffer.from(text, 'utf8');
  await fsp.writeFile(fullPath, buf);
  return {
    path: relPath.split(path.sep).join('/'),
    bytes: buf.byteLength,
    sha256: sha256Buffer(buf),
    counts,
  };
}

/**
 * Extract full Keilim catalog (metadata, dimensions, camera preset, and named
 * Halachic sub-parts with explode offsets) directly from keilimInspector.ts
 * without requiring a browser WebGL context.
 */
async function extractKeilimCatalog(keilimMod, dimsMod) {
  const THREE = await import('three');
  const baseMat = new THREE.MeshStandardMaterial();
  baseMat.userData.tileMeters = [1, 1];

  const mockMaterials = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'tiled') return () => baseMat;
        if (prop === 'prewarm' || prop === 'setQuality' || prop === 'dispose') return () => {};
        return baseMat;
      },
    },
  );
  const mockRenderer = { localClippingEnabled: false };

  const dimensionByKli = {
    aron_habris: dimsMod.ARON,
    menorah: dimsMod.MENORAH,
    shulchan: dimsMod.SHULCHAN,
    mizbeach_hazahav: dimsMod.MIZBEACH_HAZAHAV,
    kiyor: dimsMod.KIYOR,
    mizbeach_haolah: {
      altar: dimsMod.MIZBEACH_HAOLAH,
      kevesh: dimsMod.KEVESH,
    },
  };

  const stage = keilimMod.createKeilimInspector(mockMaterials, mockRenderer);
  try {
    const items = [];
    for (const meta of keilimMod.INSPECTABLE_KEILIM) {
      const loaded = stage.load(meta.id);
      items.push({
        id: meta.id,
        sourceId: meta.sourceId,
        title: meta.title,
        shortTitle: meta.shortTitle,
        subtitle: meta.subtitle,
        measure: meta.measure,
        summary: meta.summary,
        citation: meta.citation,
        dimensionsAmos: dimensionByKli[meta.id] ?? null,
        cameraPreset: {
          pos: [loaded.camera.pos.x, loaded.camera.pos.y, loaded.camera.pos.z],
          target: [loaded.camera.target.x, loaded.camera.target.y, loaded.camera.target.z],
          radius: loaded.camera.radius,
        },
        parts: loaded.parts.map((part) => ({
          id: part.id,
          gltfNodeName: `kli-part-${part.id}`,
          name: part.name,
          measure: part.measure,
          detail: part.detail,
          citation: part.citation,
          explodeOffset: part.explodeOffset,
          xrayShell: Boolean(part.xrayShell),
          ...(part.focusOffset ? { focusOffset: part.focusOffset } : {}),
        })),
      });
    }
    return items;
  } finally {
    stage.dispose();
    baseMat.dispose();
  }
}

/**
 * Stage 1: Load live TypeScript data modules via Vite SSR and emit all 10
 * engine-agnostic JSON files under `<outDir>/data/`.
 */
async function exportDataPack(outDir) {
  console.log('[stage 1/3] Compiling engine-agnostic Torah & geometry JSON data via Vite SSR...');
  const vite = await createServer({
    root: ROOT,
    server: { middlewareMode: true },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    logLevel: 'silent',
  });

  try {
    const [
      dimsMod,
      herodianMod,
      erasMod,
      sourcesMod,
      sourcesHeMod,
      shittosMod,
      sequencesMod,
      eventsMod,
      storiesMod,
      playthroughsMod,
      playthroughWorldMod,
      keilimMod,
    ] = await Promise.all([
      vite.ssrLoadModule('/src/data/dimensions.ts'),
      vite.ssrLoadModule('/src/data/herodianMount.ts'),
      vite.ssrLoadModule('/src/data/eras.ts'),
      vite.ssrLoadModule('/src/data/sources.ts'),
      vite.ssrLoadModule('/src/data/sourcesHe.ts'),
      vite.ssrLoadModule('/src/data/shittos.ts'),
      vite.ssrLoadModule('/src/data/sequences.ts'),
      vite.ssrLoadModule('/src/data/events.ts'),
      vite.ssrLoadModule('/src/data/stories.ts'),
      vite.ssrLoadModule('/src/data/playthroughs.ts'),
      vite.ssrLoadModule('/src/data/playthroughWorldData.ts'),
      vite.ssrLoadModule('/src/builders/keilimInspector.ts'),
    ]);

    const manifestData = {};

    // 1. dimensions.json
    const dimensionsPayload = {
      AMAH: dimsMod.AMAH,
      HAR_HABAYIS: dimsMod.HAR_HABAYIS,
      AZARAH: dimsMod.AZARAH,
      HEICHAL: dimsMod.HEICHAL,
      KODESH_HAKODASHIM: dimsMod.KODESH_HAKODASHIM,
      ULAM: dimsMod.ULAM,
      MIZBEACH_HAOLAH: dimsMod.MIZBEACH_HAOLAH,
      KIYOR: dimsMod.KIYOR,
      LEVELS: dimsMod.LEVELS,
      WALL_COLLIDERS: dimsMod.WALL_COLLIDERS,
      WATER_PATH: dimsMod.WATER_PATH,
      POI_LIST: dimsMod.POI_LIST,
    };
    manifestData.dimensions = await writeJsonFile(outDir, 'data/dimensions.json', dimensionsPayload, {
      wallColliders: dimsMod.WALL_COLLIDERS.length,
      waterPathPoints: dimsMod.WATER_PATH.length,
      pois: dimsMod.POI_LIST.length,
    });

    // 2. herodianMount.json
    const herodianPayload = {
      HERODIAN_AMOS: herodianMod.HERODIAN_AMOS,
      HERODIAN_WORLD_METERS: herodianMod.HERODIAN_WORLD_METERS,
      HERODIAN_WALLS_AMOS: herodianMod.HERODIAN_WALLS_AMOS,
    };
    manifestData.herodianMount = await writeJsonFile(outDir, 'data/herodianMount.json', herodianPayload, {
      walls: Object.keys(herodianMod.HERODIAN_WALLS_AMOS).length,
      amosLandmarks: Object.keys(herodianMod.HERODIAN_AMOS).length,
    });

    // 3. eras.json
    const erasPayload = {
      TEMPLE_ERAS: erasMod.TEMPLE_ERAS,
      ERA_LAYOUT: erasMod.ERA_LAYOUT,
    };
    manifestData.eras = await writeJsonFile(outDir, 'data/eras.json', erasPayload, {
      eras: erasMod.TEMPLE_ERAS.length,
      layouts: Object.keys(erasMod.ERA_LAYOUT).length,
    });

    // 4. sources.json (merged bilingual array of SOURCE_ENTRIES + SOURCE_MAP + SOURCE_ENTRIES_HE)
    const mergedSources = [];
    const seenSourceIds = new Set();
    const orderedSources = [
      ...sourcesMod.SOURCE_ENTRIES,
      ...Object.values(sourcesMod.SOURCE_MAP).filter(
        (entry) => !sourcesMod.SOURCE_ENTRIES.some((base) => base.id === entry.id),
      ),
    ];
    for (const entry of orderedSources) {
      if (seenSourceIds.has(entry.id)) continue;
      seenSourceIds.add(entry.id);
      const { hebrew, ...rest } = entry;
      const heLocalized =
        rest.he ??
        (hebrew ? { title: entry.titleHe, ...hebrew } : null) ??
        sourcesHeMod.SOURCE_ENTRIES_HE[entry.id] ??
        null;
      const addenda = sourcesMod.SOURCE_ADDENDA?.[entry.id] ?? [];
      mergedSources.push({
        ...rest,
        he: heLocalized,
        ...(addenda.length > 0 ? { addenda } : {}),
      });
    }
    const sourcesPayload = {
      categories: sourcesMod.SOURCE_CATEGORIES,
      chapterSources: sourcesMod.CHAPTER_SOURCES,
      entries: mergedSources,
    };
    manifestData.sources = await writeJsonFile(outDir, 'data/sources.json', sourcesPayload, {
      entries: mergedSources.length,
      coreEntries: sourcesMod.SOURCE_ENTRIES.length,
      hebrewLocalized: mergedSources.filter((s) => Boolean(s.he)).length,
    });

    // 5. shittos.json
    const shittosPayload = {
      DEFAULT_SHITTAH: shittosMod.DEFAULT_SHITTAH,
      SHITTAH_CONTROLS: shittosMod.SHITTAH_CONTROLS,
      SHITTAH_PRESETS: shittosMod.SHITTAH_PRESETS,
    };
    manifestData.shittos = await writeJsonFile(outDir, 'data/shittos.json', shittosPayload, {
      controls: shittosMod.SHITTAH_CONTROLS.length,
      presets: shittosMod.SHITTAH_PRESETS.length,
    });

    // 6. sequences.json
    const sequencesPayload = {
      AVODAH_SEQUENCES: sequencesMod.AVODAH_SEQUENCES,
    };
    const totalAvodahStages = Object.values(sequencesMod.AVODAH_SEQUENCES).reduce(
      (sum, seq) => sum + (seq.stages?.length ?? 0),
      0,
    );
    manifestData.sequences = await writeJsonFile(outDir, 'data/sequences.json', sequencesPayload, {
      sequences: Object.keys(sequencesMod.AVODAH_SEQUENCES).length,
      stages: totalAvodahStages,
    });

    // 7. events.json
    const eventsPayload = {
      FESTIVAL_EVENTS: eventsMod.FESTIVAL_EVENTS,
      FESTIVAL_SITES: eventsMod.FESTIVAL_SITES,
      FESTIVAL_PRACTICE_LABELS: eventsMod.FESTIVAL_PRACTICE_LABELS,
    };
    const totalEventStages = eventsMod.FESTIVAL_EVENTS.reduce(
      (sum, ev) => sum + (ev.stages?.length ?? 0),
      0,
    );
    manifestData.events = await writeJsonFile(outDir, 'data/events.json', eventsPayload, {
      events: eventsMod.FESTIVAL_EVENTS.length,
      stages: totalEventStages,
    });

    // 8. stories.json
    const storiesPayload = {
      TANACH_STORIES: storiesMod.TANACH_STORIES,
    };
    const storyList = Object.values(storiesMod.TANACH_STORIES);
    const totalStoryScenes = storyList.reduce((sum, st) => sum + (st.scenes?.length ?? 0), 0);
    manifestData.stories = await writeJsonFile(outDir, 'data/stories.json', storiesPayload, {
      stories: storyList.length,
      scenes: totalStoryScenes,
    });

    // 9. playthroughs.json (definitions + pre-resolved era world layouts & bystanders)
    const stepLayoutsByEra = {};
    const bystandersByEra = {};
    const eraStepContexts = {};
    let totalPlaythroughSteps = 0;

    for (const [id, spec] of Object.entries(playthroughsMod.PLAYTHROUGHS)) {
      totalPlaythroughSteps += spec.steps.length;
      const meta = playthroughWorldMod.PLAYTHROUGH_META[id];
      const availableEras = meta?.availableEras ?? [spec.era];
      stepLayoutsByEra[id] = {};
      bystandersByEra[id] = {};
      eraStepContexts[id] = {};
      for (const eraId of availableEras) {
        stepLayoutsByEra[id][eraId] = spec.steps.map((_, idx) =>
          playthroughWorldMod.resolveStepLayout(id, idx, eraId),
        );
        bystandersByEra[id][eraId] = playthroughWorldMod.getJourneyBystanders(id, eraId);
        eraStepContexts[id][eraId] = spec.steps.map((_, idx) =>
          playthroughWorldMod.getEraStepContext(id, idx, eraId),
        );
      }
    }

    const playthroughsPayload = {
      PLAYTHROUGH_SUMMARIES: playthroughsMod.PLAYTHROUGH_SUMMARIES,
      PLAYTHROUGHS: playthroughsMod.PLAYTHROUGHS,
      PLAYTHROUGH_META: playthroughWorldMod.PLAYTHROUGH_META,
      STEP_INTERACTIONS: playthroughWorldMod.STEP_INTERACTIONS,
      ERA_SHORT_LABELS: playthroughWorldMod.ERA_SHORT_LABELS,
      SHEEP_INSPECTION_GUIDE: playthroughWorldMod.SHEEP_INSPECTION_GUIDE,
      SHEEP_CANDIDATES: playthroughWorldMod.SHEEP_CANDIDATES,
      BIKKURIM_ORCHARD_ITEMS: playthroughWorldMod.BIKKURIM_ORCHARD_ITEMS,
      stepLayoutsByEra,
      bystandersByEra,
      eraStepContexts,
    };
    manifestData.playthroughs = await writeJsonFile(outDir, 'data/playthroughs.json', playthroughsPayload, {
      playthroughs: Object.keys(playthroughsMod.PLAYTHROUGHS).length,
      steps: totalPlaythroughSteps,
      sheepCandidates: playthroughWorldMod.SHEEP_CANDIDATES.length,
      bikkurimItems: playthroughWorldMod.BIKKURIM_ORCHARD_ITEMS.length,
    });

    // 10. keilim.json
    const keilimCatalog = await extractKeilimCatalog(keilimMod, dimsMod);
    const totalKliParts = keilimCatalog.reduce((sum, k) => sum + k.parts.length, 0);
    manifestData.keilim = await writeJsonFile(
      outDir,
      'data/keilim.json',
      { keilim: keilimCatalog },
      {
        keilim: keilimCatalog.length,
        parts: totalKliParts,
      },
    );

    const dataDir = path.join(outDir, 'data');
    const relDataDir = path.relative(ROOT, dataDir);
    const displayDataDir = relDataDir && !relDataDir.startsWith('..') ? relDataDir : dataDir;
    console.log(`  Wrote 10 data files under ${displayDataDir}`);
    const keilimPartNames = new Map(
      keilimCatalog.map(({ id, parts }) => [id, parts.map(({ gltfNodeName }) => gltfNodeName)]),
    );
    return { dataManifest: manifestData, keilimPartNames };
  } finally {
    await vite.close();
  }
}

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch (err) {
    if (err?.code !== 'ERR_MODULE_NOT_FOUND') throw err;
    throw new Error(
      'Playwright not found. Install it with `npm install --no-save playwright && npx playwright install chromium` or run with `--data-only`.',
      { cause: err },
    );
  }
}

async function launchChromium(chromium) {
  const args = [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage',
  ];
  const systemChromium = ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find((p) =>
    fs.existsSync(p),
  );
  try {
    return await chromium.launch({ headless: true, args });
  } catch (err) {
    if (systemChromium) {
      return await chromium.launch({ headless: true, executablePath: systemChromium, args });
    }
    throw err;
  }
}

async function waitForHttpReady(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server still starting
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for Vite preview server at ${url}`);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
};

function startPreviewServer(port) {
  const distDir = fs.realpathSync(path.resolve(ROOT, 'dist'));
  const inside = (file) => {
    const rel = path.relative(distDir, file);
    return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel);
  };
  const server = http.createServer((req, res) => {
    let pathname;
    try {
      pathname = decodeURIComponent((req.url || '/').split('?')[0]);
    } catch {
      return res.writeHead(400).end();
    }
    if (!pathname.startsWith('/') || /[\\\x00-\x1f\x7f]/.test(pathname)) {
      return res.writeHead(400).end();
    }
    let file = path.resolve(distDir, pathname.slice(1));
    if (!inside(file)) return res.writeHead(403).end();
    try {
      file = fs.realpathSync(file);
      if (!inside(file)) return res.writeHead(403).end();
      if (fs.statSync(file).isDirectory()) {
        file = fs.realpathSync(path.join(file, 'index.html'));
        if (!inside(file)) return res.writeHead(403).end();
      }
      if (!fs.statSync(file).isFile()) return res.writeHead(404).end();
    } catch {
      return res.writeHead(404).end();
    }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
  const ready = new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve());
  });
  return {
    ready,
    getStderr: () => '',
    stop: async () => {
      await new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

function readGlbJson(data, filename) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (
    data.byteLength < 20 ||
    view.getUint32(0, true) !== 0x46546c67 ||
    view.getUint32(4, true) !== 2 ||
    view.getUint32(8, true) !== data.byteLength ||
    view.getUint32(16, true) !== 0x4e4f534a
  ) {
    throw new Error(`${filename}: invalid GLB 2.0 header or missing JSON chunk`);
  }
  const length = view.getUint32(12, true);
  if (!length || length % 4 !== 0 || 20 + length > data.byteLength) {
    throw new Error(`${filename}: invalid GLB JSON chunk length`);
  }
  return JSON.parse(new TextDecoder().decode(data.subarray(20, 20 + length)));
}

// Node indices may change on serialization. Compare paths from the scene root,
// including unnamed ancestors and any parts present only in the browser export.
function kliPartPaths(json, expectedNames, filename) {
  const nodes = json.nodes ?? [];
  const parts = nodes.filter((node) => node.name?.startsWith('kli-part-'));
  const names = new Set(parts.map((node) => node.name));
  for (const name of expectedNames) {
    assert(names.has(name), `${filename}: missing Keilim catalog node ${name}`);
  }

  const paths = [];
  function visit(index, ancestors) {
    const node = nodes[index];
    const path = [...ancestors, node.name ?? ''];
    if (names.has(node.name)) paths.push(JSON.stringify(path));
    for (const child of node.children ?? []) visit(child, path);
  }
  for (const index of json.scenes?.[json.scene ?? 0]?.nodes ?? []) visit(index, []);
  assert.equal(paths.length, parts.length, `${filename}: detached Keilim part`);
  return paths.sort();
}

// Load the codecs once per Stage 2 run, only when geometry or texture optimization is active.
async function createGlbOptimizer({ compression, textures }) {
  const [
    { Logger, NodeIO },
    { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP },
    { dedup, prune, meshopt, textureCompress },
    { MeshoptDecoder, MeshoptEncoder },
  ] = await Promise.all([
    import('@gltf-transform/core'),
    import('@gltf-transform/extensions'),
    import('@gltf-transform/functions'),
    import('meshoptimizer'),
  ]);
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  const sharp = textures !== 'none' ? (await import('sharp')).default : null;

  const logger = new Logger(Logger.Verbosity.ERROR);
  const io = new NodeIO()
    .setLogger(logger)
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({
      'meshopt.decoder': MeshoptDecoder,
      'meshopt.encoder': MeshoptEncoder,
    });

  return async (raw, filename) => {
    const document = await io.readBinary(raw);
    document.setLogger(logger);
    const root = document.getRoot();
    const hasGeometry = root.listMeshes().length > 0 || root.listAccessors().length > 0;
    const hasTextures = root.listTextures().length > 0;

    const transforms = [
      dedup(),
      prune({ keepLeaves: true, keepExtras: true, keepAttributes: false, keepSolidTextures: false }),
    ];

    if (sharp && hasTextures) {
      if (textures === 'auto') {
        // Core glTF 2.0 (zero extra extensions): opaque non-normal maps -> crisp JPEG (4:4:4);
        // normal maps & alpha-channel textures stay lossless recompressed PNG.
        transforms.push(
          textureCompress({
            encoder: sharp,
            targetFormat: 'jpeg',
            slots: /^(baseColorTexture|emissiveTexture|occlusionTexture|metallicRoughnessTexture)$/,
            quality: 88,
            chromaSubsampling: '4:4:4',
          }),
          textureCompress({
            encoder: sharp,
            targetFormat: 'png',
            formats: /^image\/png$/,
            effort: 80,
          }),
        );
      } else if (textures === 'webp') {
        transforms.push(
          textureCompress({
            encoder: sharp,
            targetFormat: 'webp',
            slots: /^(?!normalTexture$).+$/,
            quality: 88,
            effort: 60,
          }),
          textureCompress({
            encoder: sharp,
            targetFormat: 'webp',
            slots: /^normalTexture$/,
            lossless: true,
            effort: 60,
          }),
        );
      } else if (textures === 'png') {
        transforms.push(
          textureCompress({
            encoder: sharp,
            targetFormat: 'png',
            effort: 80,
          }),
        );
      }
    }

    if (compression === 'meshopt') {
      transforms.push(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    }

    await document.transform(...transforms);
    document.getRoot().getAsset().copyright = GLB_COPYRIGHT;
    const data = await io.writeBinary(document);
    const json = readGlbJson(data, filename);

    const meshoptExt = EXTMeshoptCompression.EXTENSION_NAME;
    if (compression === 'meshopt' && hasGeometry && !json.extensionsUsed?.includes(meshoptExt)) {
      throw new Error(`${filename}: missing ${meshoptExt} after compression`);
    }
    if (compression === 'none' && json.extensionsUsed?.includes(meshoptExt)) {
      throw new Error(`${filename}: unexpected ${meshoptExt} when meshopt is disabled`);
    }

    const webpExt = EXTTextureWebP.EXTENSION_NAME;
    const hasImages = Array.isArray(json.images) && json.images.length > 0;
    if (textures === 'webp' && hasImages && !json.extensionsUsed?.includes(webpExt)) {
      throw new Error(`${filename}: missing ${webpExt} after WebP texture compression`);
    }
    if (textures !== 'webp' && json.extensionsUsed?.includes(webpExt)) {
      throw new Error(`${filename}: unexpected ${webpExt} for textures="${textures}"`);
    }

    return { data, json };
  };
}

/**
 * Stream a binary GLB ArrayBuffer from Chromium straight to disk via the browser
 * download manager so arbitrarily large models never exceed CDP JSON limits.
 */
async function saveGlbViaDownload(page, outPath, exportMode, id, optimizer, { compression, textures }, expectedNames) {
  const filename = path.basename(outPath);
  await fsp.mkdir(path.dirname(outPath), { recursive: true });
  const downloadPromise = page.waitForEvent('download', { timeout: 600_000 });
  const evalPromise = page.evaluate(
    async ({ filename: dlName, exportMode: mode, id: targetId }) => {
      const app = window.__TEMPLE_APP__;
      let buf;
      if (mode === 'era') {
        await app.setEra(targetId);
        await app.renderFrame?.();
        buf = await app.exportGLB();
      } else {
        buf = await app.exportKeilimGLB(targetId);
      }
      if (!(buf instanceof ArrayBuffer) || buf.byteLength < 20) {
        throw new Error(`Invalid GLB ArrayBuffer returned for ${mode}:${targetId}`);
      }
      const view = new DataView(buf);
      if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(8, true) !== buf.byteLength) {
        throw new Error(`Invalid GLB header or size for ${mode}:${targetId} (${buf.byteLength} bytes)`);
      }
      const blob = new Blob([buf], { type: 'model/gltf-binary' });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = dlName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      return buf.byteLength;
    },
    { filename, exportMode, id },
  );

  const [download, rawBytes] = await Promise.all([downloadPromise, evalPromise]);
  const partPath = `${outPath}.part`;
  try {
    await download.saveAs(partPath);
    const raw = await fsp.readFile(partPath);
    assert.equal(raw.byteLength, rawBytes, `${filename}: incomplete download`);
    const rawJson = readGlbJson(raw, filename);
    const paths = expectedNames && kliPartPaths(rawJson, expectedNames, filename);
    const { data, json } = optimizer ? await optimizer(raw, filename) : { data: raw, json: rawJson };
    assert.equal(json.asset?.copyright, GLB_COPYRIGHT, `${filename}: incorrect GPL copyright`);
    if (paths && optimizer) {
      assert.deepEqual(kliPartPaths(json, expectedNames, filename), paths, `${filename}: Keilim part hierarchy changed`);
    }

    // Publish only the verified bytes. A failed transform leaves any previous GLB intact.
    if (optimizer) await fsp.writeFile(partPath, data);
    await fsp.rename(partPath, outPath);
    const bytes = data.byteLength;
    const change = ((bytes / rawBytes - 1) * 100).toFixed(1);
    const size = (n) => n < 1_000_000 ? `${(n / 1_000).toFixed(1)} kB` : `${(n / 1_000_000).toFixed(1)} MB`;
    console.log(`    ${filename}: ${size(rawBytes)} -> ${size(bytes)} (${bytes > rawBytes ? '+' : ''}${change}%) [${compression}/${textures}]`);
    return { rawBytes, bytes, compression, textures, sha256: sha256Buffer(data) };
  } finally {
    await fsp.rm(partPath, { force: true });
  }
}

/**
 * Stage 2: Launch Vite preview + headless Chromium and export requested eras
 * and Keilim as binary glTF 2.0 (.glb) assets, plus capture WebGPU audit report.
 */
async function exportGlbModels(outDir, { eras, keilim, port, compression, textures }, keilimPartNames) {
  const distIndex = path.join(ROOT, 'dist', 'index.html');
  if (!fs.existsSync(distIndex)) {
    throw new Error('Missing dist/index.html. Run `npm run build` before exporting GLB models (or pass `--data-only`).');
  }

  console.log(`[stage 2/3] Exporting binary glTF 2.0 (.glb) models (${eras.length} eras, ${keilim.length} keilim)...`);
  const { chromium } = await loadPlaywright();
  const preview = startPreviewServer(port);
  const baseUrl = `http://127.0.0.1:${port}`;
  let browser;

  try {
    await preview.ready;
    await waitForHttpReady(`${baseUrl}/`);
    browser = await launchChromium(chromium);
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
      acceptDownloads: true,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(180_000);
    page.on('pageerror', (err) => console.error('  [viewer error]', err.message));

    await page.goto(`${baseUrl}/?deterministic=1&hud=hidden&q=high`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__TEMPLE_APP__));
    await page.evaluate(async () => {
      const timeout = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Viewer startup timed out after 180s')), 180_000),
      );
      await Promise.race([window.__TEMPLE_APP__.ready, timeout]);
    });

    const gpuReport = await page.evaluate(async () => {
      if (typeof window.__TEMPLE_APP__.getGpuReport === 'function') {
        return await window.__TEMPLE_APP__.getGpuReport();
      }
      return null;
    });

    const shouldOptimize = compression === 'meshopt' || textures !== 'none';
    const optimizer = shouldOptimize && (eras.length || keilim.length)
      ? await createGlbOptimizer({ compression, textures })
      : null;
    const optMeta = { compression, textures };
    const eraModels = [];
    for (const eraId of eras) {
      const relPath = `models/eras/${eraId}.glb`;
      const outPath = path.join(outDir, relPath);
      console.log(`  Exporting era: ${eraId} -> ${relPath}`);
      const metadata = await saveGlbViaDownload(page, outPath, 'era', eraId, optimizer, optMeta);
      eraModels.push({ id: eraId, path: relPath, ...metadata });
    }

    const keilimModels = [];
    const hasKeilimExporter = await page.evaluate(
      () => typeof window.__TEMPLE_APP__.exportKeilimGLB === 'function',
    );
    if (keilim.length > 0 && hasKeilimExporter) {
      for (const kliId of keilim) {
        const relPath = `models/keilim/${kliId}.glb`;
        const outPath = path.join(outDir, relPath);
        console.log(`  Exporting kli: ${kliId} -> ${relPath}`);
        const expectedNames = keilimPartNames.get(kliId);
        assert(expectedNames, `Missing Keilim catalog entry for ${kliId}`);
        const metadata = await saveGlbViaDownload(page, outPath, 'kli', kliId, optimizer, optMeta, expectedNames);
        keilimModels.push({ id: kliId, path: relPath, ...metadata });
      }
    } else if (keilim.length > 0) {
      throw new Error(
        `Requested ${keilim.length} Keilim GLB export(s), but window.__TEMPLE_APP__.exportKeilimGLB is not available in dist/. Rebuild with \`npm run build\`.`,
      );
    }

    return {
      models: { eras: eraModels, keilim: keilimModels },
      gpuReport,
    };
  } catch (err) {
    const serverStderr = preview.getStderr();
    if (serverStderr) {
      console.error('  [vite preview stderr]', serverStderr);
    }
    throw err;
  } finally {
    if (browser) await browser.close();
    await preview.stop();
  }
}

/**
 * Stage 3: Copy GNU GPL v3.0 LICENSE and write manifest.json.
 */
async function finalizePack(outDir, { dataOnly, compression, textures, dataManifest, models, gpuReport }) {
  console.log('[stage 3/3] Writing LICENSE and manifest.json...');
  const srcLicense = path.join(ROOT, 'LICENSE');
  const dstLicense = path.join(outDir, 'LICENSE');
  if (!fs.existsSync(srcLicense)) {
    throw new Error('Missing root LICENSE file.');
  }
  await fsp.copyFile(srcLicense, dstLicense);

  const manifest = {
    schemaVersion: '1.0.0',
    generatedAt: new Date().toISOString(),
    mode: dataOnly ? 'data-only' : 'full',
    compression,
    textures,
    license: LICENSE_META,
    coordinateSystem: COORDINATE_SYSTEM,
    data: dataManifest,
    models,
    ...(gpuReport ? { gpuReport } : {}),
  };

  const manifestPath = path.join(outDir, 'manifest.json');
  await fsp.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(`Done! Engine pack ready at ${outDir}`);
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  await fsp.mkdir(opts.outDir, { recursive: true });

  const { dataManifest, keilimPartNames } = await exportDataPack(opts.outDir);

  let models = { eras: [], keilim: [] };
  let gpuReport = null;

  if (!opts.dataOnly) {
    const res = await exportGlbModels(opts.outDir, opts, keilimPartNames);
    models = res.models;
    gpuReport = res.gpuReport;
  } else {
    console.log('[stage 2/3] Skipping Chromium GLB export (--data-only).');
  }

  await finalizePack(opts.outDir, {
    dataOnly: opts.dataOnly,
    compression: opts.compression,
    textures: opts.textures,
    dataManifest,
    models,
    gpuReport,
  });
}

main().catch((err) => {
  console.error('Export failed:', err instanceof Error ? err.stack ?? err.message : err);
  process.exitCode = 1;
});
