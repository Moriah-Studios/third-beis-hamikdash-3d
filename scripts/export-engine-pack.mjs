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
 *   ├── data/                   (12 engine-agnostic JSON files compiled via Vite SSR, 14 with --modular)
 *   │   ├── assemblies.json + colliders.json (--modular)
 *   │   ├── dimensions.json
 *   │   ├── herodianMount.json
 *   │   ├── eras.json
 *   │   ├── sources.json
 *   │   ├── shittos.json
 *   │   ├── kedushah.json
 *   │   ├── sequences.json
 *   │   ├── events.json
 *   │   ├── stories.json
 *   │   ├── playthroughs.json
 *   │   ├── keilim.json
 *   │   └── radiosity.json
 *   └── models/                 (binary glTF 2.0 .glb exports, skipped in --data-only)
 *       ├── shared/terrain_jerusalem.glb + shittos/<variantId>.glb (--modular)
 *       ├── eras/<eraId>.glb
 *       └── keilim/<kliId>.glb
 *
 * Usage:
 *   node scripts/export-engine-pack.mjs [options]
 *   npm run export:engine -- --data-only
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { assertChelParity } from './lib/shittahParity.mjs';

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

const CORE_KEILIM = [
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
  url: 'https://mikdash.app/LICENSE',
  file: 'LICENSE',
};

const GLB_COPYRIGHT = 'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE';

const COORDINATE_SYSTEM = {
  up: '+Y',
  east: '+X',
  south: '+Z',
  unit: 'meters',
  amahMeters: 0.48,
  handedness: 'right-handed (glTF 2.0)',
};

const PROFILES = {
  'web-lite': { maxTextureSize: 512, textures: 'webp', meshopt: true },
  'quest-vr': { maxTextureSize: 1024, textures: 'auto', meshopt: true },
  'desktop-hd': { maxTextureSize: 2048, textures: 'auto', meshopt: true },
  godot: { maxTextureSize: 1024, textures: 'auto', meshopt: false },
};

// Every condition is conjunctive. The rear run augments either of the two eastern fences.
const VARIANTS = {
  menorah_curved: [{ menorahBranches: 'curved' }, 'menorah_straight'],
  kevesh_east: [{ keveshDirection: 'east' }, 'kevesh_south'],
  incense_altar_yechezkel: [{ incenseAltar: 'yechezkel_2x2x3' }, 'incense_altar_shmos'],
  ezras_nashim_third: [{ ezrasNashim: 'included' }, 'inner_east_straight_steps'],
  yesod_all_round: [{ altarYesod: 'all_round' }],
  ritzpah_on_columns: [{ ritzpah: 'on_columns' }],
  paroches_offset: [{ paroches: 'offset' }, 'Kodesh HaKodashim: paroches'],
  devir_40: [{ devirCeiling: 'amos_40' }, 'devir_20'],
  open_yard: [{ westernBuilding: 'open_yard' }, 'Gizrah and Binyan Achorai'],
  har_habayis_kanim_500: [{ harHaBayisScale: 'kanim_500' }],
  soreg_chel: [{ outerCourt: 'soreg_chel', ezrasNashim: 'omitted' }],
  soreg_chel_nashim: [{ outerCourt: 'soreg_chel', ezrasNashim: 'included' }],
  soreg_chel_rear: [{ outerCourt: 'soreg_chel', westernBuilding: 'open_yard' }],
  gate_eilim_60: [{ gateEilim: 'sixty_amos' }],
  lishkos_ramchal: [{ lishkosHakodesh: 'ramchal_pillars' }, ['Lishkos HaKodesh, north', 'Lishkos HaKodesh, south']],
};

const VALID_TEXTURE_MODES = ['auto', 'webp', 'png', 'none'];

function printHelp() {
  console.log(`Usage: node scripts/export-engine-pack.mjs [options]

Options:
  --out=<dir>            Output directory (default: out/engine-pack)
  --modular              Separate shared terrain, era architecture and Shittah layers, plus assembly and collider data
  --profile=<name>       web-lite, quest-vr (default), desktop-hd, godot
  --max-texture-size=<n> Override the profile's texture edge limit in pixels
  --meshopt              Enable meshopt even for an uncompressed profile
  --data-only            Emit manifest.json, data/*.json, and LICENSE only (skip Chromium GLB export)
  --no-compress          Keep raw untouched GLBs (disables both Meshopt geometry & texture compression)
  --no-meshopt           Skip EXT_meshopt_compression + KHR_mesh_quantization (Godot 4.3+ compatible; keeps dedup/prune + textures)
  --textures=<mode>      PBR texture compression: auto (core JPEG+PNG, default), webp (EXT_texture_webp), png (lossless), none
  --eras=<comma-list>    Era IDs to export as GLB (default: ${DEFAULT_ERAS.join(',')})
  --all-eras             Export all 6 historical & prophetic eras (${ALL_ERAS.join(',')})
  --keilim=<sel>         Keilim IDs to export as GLB: core (default: ${CORE_KEILIM.join(',')}), all (all 51 Studio entries), or comma-list
  --all-keilim           Export all 51 Keilim Studio entries as GLB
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
      modular: { type: 'boolean' },
      profile: { type: 'string', default: 'quest-vr' },
      'max-texture-size': { type: 'string' },
      meshopt: { type: 'boolean' },
      'data-only': { type: 'boolean', default: false },
      'no-compress': { type: 'boolean', default: false },
      'no-meshopt': { type: 'boolean', default: false },
      textures: { type: 'string' },
      eras: { type: 'string' },
      'all-eras': { type: 'boolean', default: false },
      keilim: { type: 'string' },
      'all-keilim': { type: 'boolean', default: false },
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

  const { profile, modular = false } = values;
  if (!Object.hasOwn(PROFILES, profile)) throw new Error('Invalid --profile: ' + profile);
  const defaults = PROFILES[profile];
  const maxTextureSize = Number(values['max-texture-size'] ?? defaults.maxTextureSize);
  if (!Number.isSafeInteger(maxTextureSize) || maxTextureSize < 1) throw new Error('Invalid --max-texture-size');
  const port = Number(values.port);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error(`--port must be an integer between 1 and 65535 (received "${values.port}")`);
  }

  const eras = values['all-eras']
    ? [...ALL_ERAS]
    : values.eras !== undefined
      ? parseListOption(values.eras, ALL_ERAS, 'eras')
      : [...DEFAULT_ERAS];

  if (values['no-keilim'] && (values['all-keilim'] || values.keilim !== undefined)) {
    throw new Error('Cannot combine --no-keilim with --all-keilim or --keilim.');
  }
  if (values['all-keilim'] && values.keilim !== undefined && values.keilim.trim().toLowerCase() !== 'all') {
    throw new Error('Cannot combine --all-keilim with a non-"all" --keilim selector.');
  }
  let keilimMode = 'core';
  let keilim = [...CORE_KEILIM];
  if (values['no-keilim']) {
    keilimMode = 'none';
    keilim = [];
  } else if (values['all-keilim']) {
    keilimMode = 'all';
    keilim = null;
  } else if (values.keilim !== undefined) {
    const trimmed = values.keilim.trim();
    const lower = trimmed.toLowerCase();
    if (lower === 'all') {
      keilimMode = 'all';
      keilim = null;
    } else if (lower === 'core' || trimmed === '') {
      keilimMode = 'core';
      keilim = [...CORE_KEILIM];
    } else if (lower === 'none') {
      keilimMode = 'none';
      keilim = [];
    } else {
      keilimMode = 'custom';
      keilim = [...new Set(trimmed.split(',').map((s) => s.trim()).filter(Boolean))];
    }
  }

  const outDir = path.resolve(ROOT, values.out);
  const dataOnly = Boolean(values['data-only']);
  const noCompress = Boolean(values['no-compress']);
  if (values.meshopt && (values['no-meshopt'] || noCompress)) throw new Error('Conflicting meshopt options');
  const noMeshopt = values['no-meshopt'] || !(values.meshopt ?? defaults.meshopt);

  if (values.textures !== undefined && !VALID_TEXTURE_MODES.includes(values.textures)) {
    throw new Error(`Invalid --textures "${values.textures}". Allowed: ${VALID_TEXTURE_MODES.join(', ')}`);
  }
  if (noCompress && values.textures !== undefined && values.textures !== 'none') {
    throw new Error('Cannot combine --no-compress with --textures (use --no-meshopt --textures=<mode> for uncompressed geometry with texture compression).');
  }

  const compression = dataOnly || noCompress || noMeshopt ? 'none' : 'meshopt';
  const textures = dataOnly || noCompress ? 'none' : (values.textures ?? defaults.textures);

  return {
    outDir,
    profile, modular, maxTextureSize,
    dataOnly,
    compression,
    textures,
    eras,
    keilimMode,
    keilim,
    port,
  };
}

/**
 * Safe JSON serializer that strips functions, symbols, and undefined values
 * while converting Set/Map/TypedArrays into plain JSON structures.
 */
function toPlainJson(value, indent = 2) {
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
    indent,
  );
}

function sha256Buffer(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

async function writeJsonFile(outDir, relPath, payload, counts) {
  const fullPath = path.join(outDir, relPath);
  await fsp.mkdir(path.dirname(fullPath), { recursive: true });
  const text = `${toPlainJson(payload, relPath === 'data/colliders.json' ? 0 : 2)}\n`;
  const buf = Buffer.from(text, 'utf8');
  await fsp.writeFile(fullPath, buf);
  return {
    path: relPath.split(path.sep).join('/'),
    bytes: buf.byteLength,
    sha256: sha256Buffer(buf),
    counts,
  };
}

// Area bounds and cameras are in amos. Keep distinct records for zones whose
// citations, role rules or laws vary by era (notably the two camps).
function exportKedushah(k, dims, layouts, shittos) {
  const roles = Object.entries(k.KEDUSHAH_ROLES).map(([id, label]) => ({ id, ...label }));
  const zones = [];
  const indices = new Map();
  function register(zone, era) {
    const record = {
      ...zone,
      access: roles.map(({ id }) => ({
        role: id, access: k.kedushahAccess(zone, id), rule: k.kedushahRule(zone, id),
      })),
      korbanosLaw: k.korbanosLawForZone(zone, undefined, undefined, era),
    };
    const key = JSON.stringify(record);
    if (!indices.has(key)) indices.set(key, zones.push(record) - 1);
    return indices.get(key);
  }
  const outside = register(k.OUTSIDE);
  const jerusalem = register(k.jerusalem);
  // The viewer has no measured rectangle or separate entry rule for level 1.
  register({ id: 'walled_city', level: 1, en: 'Walled city', he: 'עיר מוקפת חומה',
    rule: { en: 'Outside the measured plan', he: 'מחוץ לתחום המדוד' }, sourceId: 'har_habayis' });
  const keys = ['harHaBayisScale', 'ezrasNashim', 'outerCourt', 'westernBuilding', 'keveshDirection'];
  let variants = [{}];
  for (const key of keys) {
    const { values } = shittos.SHITTAH_CONTROLS.find(c => c.key === key);
    variants = variants.flatMap(v => values.map(value => ({ ...v, [key]: value })));
  }
  const plans = [];
  const strips = [];
  for (const era of ALL_ERAS) {
    const layout = layouts[era];
    const half = layout.courtyard ? 2.5 : layout.innerCourt ? 14 : dims.MIZBEACH_HAOLAH.widths[0] / 2;
    const x = layout.altar[0];
    const zMin = layout.courtyard?.z0 ?? layout.innerCourt?.z0 ?? (layout.azarah ? -layout.azarah.halfWidth : dims.AZARAH.floor.z[0]);
    const second = era === 'bayis_sheni' || era === 'bayis_sheni_ezra';
    const xMin = second ? layout.heichalEast : x - half;
    const xMax = second ? layout.azarah.x1 : x + half;
    // Both Second Temple plans include the 60½-amah line. Native clients use
    // a half-open interval, so advance one float32 step toward zero at -7.
    const zMaxExclusive = second ? zMin + 60.5 + 2 ** -21 : layout.altar[2] - half;
    const zoneId = layout.courtyard ? 'chatzer' : 'ezras_kohanim';
    const lawAt = (a, b) => k.korbanosLawForZone({ id: zoneId }, a, b, era);
    const korbanosLaw = lawAt(x, zMin);
    if (!korbanosLaw.tzafon || !lawAt(xMin, zMin).tzafon || !lawAt(xMax, zMin).tzafon ||
        lawAt(x, zMaxExclusive).tzafon || lawAt(x, zMin - 0.001).tzafon || lawAt(xMax + 0.001, zMin).tzafon ||
        lawAt(xMin - 0.001, zMin).tzafon || (second && !lawAt(x, zMin + 60.5).tzafon))
      throw new Error('Tzafon boundary mismatch in ' + era);
    strips.push({ era, zoneId, xMin, xMax, zMin, zMaxExclusive, korbanosLaw });
    for (const choices of era === 'bayis_shlishi' ? variants : [{}]) {
      const options = { ...shittos.DEFAULT_SHITTAH, ...choices };
      const areas = k.kedushahAreas(era, options).map(({ zone, ...bounds }) =>
        Number.isFinite(bounds.x0) ? { ...bounds, zone: register(zone, era) }
          : { unbounded: true, floor: bounds.floor, inset: bounds.inset, zone: register(zone, era) });
      const when = Object.entries(choices).map(([key, value]) => ({ key, value }));
      plans.push({ era, when, areas });
    }
  }
  return {
    roles, levels: Array.from({ length: 11 }, (_, i) => i), zones, plans, strips, outside, jerusalem,
    defaults: keys.map(key => ({ key, value: shittos.DEFAULT_SHITTAH[key] })),
    cityOutline: k.cityOutline.map(([x, z]) => ({ x: x / dims.AMAH, z: z / dims.AMAH })),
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

// Legacy WalkGround solids expose a top(x,z) function. Serialize constant boxes
// directly. Preserve cutouts on rotated walls, tunnel decks and sheared ramps as
// rows of occupied cells rather than filling their entire bounding rectangles.
// Returns null for a solid that is air everywhere, such as the Hakhel Bimah on an ordinary day: `top` is -Infinity
// at every sample. Air at the center alone proves nothing, because curved steps and pierced decks are open there.
export function serializeSolid({ x: [x0, x1], z: [z0, z1], base: y0, noFloor, top }) {
  const bounds = { x0, x1, z0, z1, y0, ...(noFloor ? { noFloor: true } : {}) };
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const center = top(cx, cz);
  const corners = [top(x0, z0), top(x1, z0), top(x0, z1), top(x1, z1)];
  if (Number.isFinite(center) && corners.every((y) => y === center)) return { ...bounds, y1: center };
  if (corners.every(Number.isFinite)) {
    const [a, b, c, d] = corners;
    const axis = a === c && b === d ? 'x' : a === b && c === d ? 'z' : null;
    if (axis && Math.abs(center - (a + d) / 2) < 1e-8) {
      const [from, to] = axis === 'x' ? [x0, x1] : [z0, z1];
      return { ...bounds, y1: Math.max(a, d), shape: 'slope', axis, from, to, fromY: a, toY: d };
    }
  }
  // Run-length encoded along X, at most 1/4 amah per cell. Omitted cells are air.
  const nx = Math.max(1, Math.ceil((x1 - x0) * 4));
  const nz = Math.max(1, Math.ceil((z1 - z0) * 4));
  const rows = [];
  let y1 = -Infinity;
  for (let j = 0; j < nz; j++) {
    const z = z0 + (j + 0.5) * (z1 - z0) / nz;
    const runs = [];
    for (let i = 0; i < nx; i++) {
      const y = top(x0 + (i + 0.5) * (x1 - x0) / nx, z);
      assert(!Number.isNaN(y), 'Walk solid without a height: ' + JSON.stringify(bounds));
      if (!Number.isFinite(y)) continue;
      y1 = Math.max(y1, y);
      const last = runs.at(-1);
      if (last && last[1] === i && i === last[0] + 1) last[3] = y - last[2];
      if (last && last[1] === i && Math.abs(last[2] + (i - last[0]) * last[3] - y) < 1e-9) last[1]++;
      else runs.push([i, i + 1, y, 0]);
    }
    rows.push(runs);
  }
  if (y1 === -Infinity) {
    // A solid that has a height at a corner or the center is there, but too thin for the grid. Never drop that one.
    assert(![center, ...corners].some(Number.isFinite), 'Walk solid thinner than the grid: ' + JSON.stringify(bounds));
    return null;
  }
  return { ...bounds, y1, shape: 'heightfield', nx, nz, rows };
}

// Match by value with multiplicity. The viewer recreates the Kevesh and the
// removable walls on every reading, even when those options have not changed.
function colliderDelta(base, current) {
  const remaining = new Map();
  // Fixed geometry retains object identity. Avoid encoding large heightfields on every swap.
  const live = new Set(current);
  const shared = new Set(base.filter((solid) => live.has(solid)));
  base.forEach((solid, index) => {
    if (shared.has(solid)) return;
    const key = JSON.stringify(solid);
    if (!remaining.has(key)) remaining.set(key, []);
    remaining.get(key).push(index);
  });
  const add = current.filter((solid) => !shared.has(solid) && remaining.get(JSON.stringify(solid))?.pop() === undefined);
  const remove = [...remaining.values()].flat().sort((a, b) => a - b);
  return { remove, add };
}

async function modularData(vite, { eras, dataOnly }, { rampY }, { DEFAULT_SHITTAH }) {
  const [units, { WalkGround }, { SHITTAH_SPECS }, { compileToSolids, solidTop }, { MEIL_HEMS }] = await Promise.all([
    vite.ssrLoadModule('/src/data/units.ts'),
    vite.ssrLoadModule('/src/cinematic/flythrough.ts'),
    vite.ssrLoadModule('/src/specs/shittos.ts'),
    vite.ssrLoadModule('/src/builders/specCompiler.ts'),
    vite.ssrLoadModule('/src/builders/kohanim.ts'),
  ]);
  const rules = [];
  const assemblies = {
    baseAmahMeters: units.BASE_AMAH_METERS,
    scalePivotMeters: units.SCALE_PIVOT_METERS,
    amahStandards: units.AMAH_STANDARDS,
    defaults: DEFAULT_SHITTAH,
    sharedLayers: [{ path: 'models/shared/terrain_jerusalem.glb', eras: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'] }],
    unscaledNodes: ['bayis-shlishi-existing-platform'],
    rules,
  };
  const colliders = {
    unit: 'amos',
    removeBy: 'baseIndex',
    heightfield: 'rows[z] contains [firstX, exclusiveEndX, firstTopY, topYStep] runs on a uniform nx by nz grid. Missing cells are air.',
    eras: {},
  };
  const walk = new WalkGround();
  const cache = new WeakMap();
  const inactive = new Set();
  // Vite SSR loads the TypeScript class directly. Read the canonical WalkGround
  // snapshot here so every era follows the same floors and noFloor walls as the viewer.
  const snapshot = (options) => {
    walk.setShittah({ ...DEFAULT_SHITTAH, ...options });
    return walk.solids.flatMap((solid) => {
      if (!cache.has(solid)) cache.set(solid, serializeSolid(solid));
      const box = cache.get(solid);
      if (box) return [box];
      inactive.add(`${walk.era} x ${solid.x.join('..')} z ${solid.z.join('..')}`);
      return [];
    });
  };
  for (const eraId of ALL_ERAS) {
    walk.setEra(eraId);
    const base = snapshot({});
    const deltas = {};
    colliders.eras[eraId] = { base, deltas };
    const rule = (id, when, hide, mountGlbs = [], nodeTransformsAmos = []) => {
      deltas[id] = { add: [], remove: [] };
      if (dataOnly || eras.includes(eraId)) {
        rules.push({ when: { eraId, ...when }, hideNodes: hide ? [hide].flat() : [], mountGlbs, nodeTransformsAmos, colliderDelta: id });
      }
    };
    for (const [meilBells, other] of [['rambam_72', 'rashi_36'], ['rashi_36', 'rambam_72']]) {
      rule('meil_' + meilBells, { meilBells }, MEIL_HEMS[other]);
    }
    if (eraId !== 'bayis_shlishi') {
      rule('menorah_straight', { menorahBranches: 'straight' }, 'era_menorah_curved');
      rule('menorah_curved', { menorahBranches: 'curved' }, 'era_menorah_straight');
      continue;
    }
    rule('loaves_box', { lechemShape: 'rambam_box' }, 'loaves_rashi_boat');
    rule('loaves_boat', { lechemShape: 'rashi_boat' }, 'loaves_rambam_box');
    rule('cheruvim_house', { cheruvimFacing: 'facing_house' }, null, [], [
      { node: 'cheruv_pivot_north', rotationYDeltaRadians: Math.PI / 2 },
      { node: 'cheruv_pivot_south', rotationYDeltaRadians: -Math.PI / 2 },
    ]);
    const moves = {
      kevesh_east: Array.from({ length: 4 }, (_, i) => {
        const x = 19 + i * 7;
        return { node: 'ramp-' + i, position: [x, rampY(x), i % 2 ? -3 : 3], rotationYDeltaRadians: Math.PI / 2 };
      }),
      incense_altar_yechezkel: [{ node: 'gadol', position: [-92.4, 10, 0] }],
    };
    assertChelParity({ walk, defaults: DEFAULT_SHITTAH, specs: SHITTAH_SPECS, compileToSolids, solidTop });
    for (const [id, [when, hide]] of Object.entries(VARIANTS)) {
      rule(id, when, hide, [`models/shittos/${id}.glb`], moves[id]);
      // Composite fence conditions must not apply the yard or women's court delta twice.
      const delta = colliderDelta(base, snapshot(id.startsWith('soreg_chel') ? { outerCourt: when.outerCourt } : when));
      if (SHITTAH_SPECS[id]) {
        const compiled = compileToSolids(SHITTAH_SPECS[id], when);
        // The Chel is twelve treads per strip in the spec but one stepped solid per strip in WalkGround, so it is
        // compared by what a walker can stand on (below) instead of by count.
        if (!id.startsWith('soreg_chel')) assert.equal(compiled.length, delta.add.length, id + ': spec and WalkGround disagree');
        delta.add = compiled;
      }
      deltas[id] = delta;
    }
  }
  if (inactive.size) console.log(`  Left out ${inactive.size} inactive walk solids (air everywhere):\n    ${[...inactive].join('\n    ')}`);
  return { assemblies, colliders };
}

/**
 * Stage 1: Load live TypeScript data modules via Vite SSR and emit the
 * engine-agnostic JSON files under `<outDir>/data/`.
 */
async function exportDataPack(outDir, opts) {
  console.log('[stage 1/3] Compiling engine-agnostic Torah & geometry JSON data via Vite SSR...');
  const vite = await createServer({
    root: ROOT,
    // Expose the viewer's private city boundary to this SSR build only.
    plugins: [{
      name: 'pack-city-outline',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/src/data/kedushahZones.ts')) return code + '\nexport { cityOutline, jerusalem }';
      },
    }],
    server: { middlewareMode: true, watch: null },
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
      certaintyMod,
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
      vite.ssrLoadModule('/src/data/certainty.ts'),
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
      const tableCert = Object.hasOwn(certaintyMod.SOURCE_CERTAINTY, entry.id)
        ? certaintyMod.SOURCE_CERTAINTY[entry.id]
        : null;
      const certainty = tableCert
        ? { level: tableCert.level, en: tableCert.en.reason, he: tableCert.he.reason }
        : rest.certainty ?? null;
      mergedSources.push({
        ...rest,
        he: heLocalized,
        ...(certainty ? { certainty } : {}),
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
      archaeology: mergedSources.filter(s => s.category === 'archaeology').length,
      torah: mergedSources.filter(s => s.category !== 'archaeology').length,
      coreEntries: sourcesMod.SOURCE_ENTRIES.length,
      hebrewLocalized: mergedSources.filter((s) => Boolean(s.he)).length,
      withCertainty: mergedSources.filter((s) => Boolean(s.certainty)).length,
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

    const kedushah = exportKedushah(await vite.ssrLoadModule('/src/data/kedushahZones.ts'),
      dimsMod, erasMod.ERA_LAYOUT, shittosMod);
    manifestData.kedushah = await writeJsonFile(outDir, 'data/kedushah.json', kedushah, {
      zones: kedushah.zones.length, roles: kedushah.roles.length, levels: kedushah.levels.length, plans: kedushah.plans.length,
    });

    // 6. sequences.json
    const sequencesPayload = {
      AVODAH_SEQUENCES: sequencesMod.AVODAH_SEQUENCES,
      byEra: Object.fromEntries(ALL_ERAS.map(era => [era, Object.fromEntries(
        Object.keys(sequencesMod.AVODAH_SEQUENCES).map(id => [id, sequencesMod.getSequenceForEra(id, era)]),
      )])),
    };
    const totalAvodahStages = Object.values(sequencesMod.AVODAH_SEQUENCES).reduce(
      (sum, seq) => sum + (seq.stages?.length ?? 0),
      0,
    );
    manifestData.sequences = await writeJsonFile(outDir, 'data/sequences.json', sequencesPayload, {
      sequences: Object.keys(sequencesMod.AVODAH_SEQUENCES).length,
      stages: totalAvodahStages, eras: ALL_ERAS.length,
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

    // 11. radiosity.json (Stage 3A/3B/3C native engine sync: SH L2 probes, baked PBR maps & hero GLB stems)
    const radiosityMod = await vite.ssrLoadModule('/src/data/sanctuaryRadiosity.ts');
    const bakedBases = [
      'jerusalem-limestone-ashlar',
      'courtyard-pavement',
      'gold-cheruvim-relief-v4',
      'altar-whitewash',
      'jerusalem-marble-wave',
      'avnei-shish-marble',
      'avnei-kachal-marble',
      'avnei-marmora-marble',
      'corinthian-bronze-patina',
      'lebanon-cedar',
      'paroches-lion-v4',
      'paroches-eagle-v4',
    ];
    const bakedPbrTextures = [
      ...bakedBases.flatMap((b) => [`textures/${b}-normal.webp`, `textures/${b}-ormh.webp`]),
      'textures/beaten-gold-detail-normal.webp',
    ];
    const assetsSrcDir = path.join(ROOT, 'assets-src', 'models');
    const sculptedHeroAssets = fs.existsSync(assetsSrcDir)
      ? fs.readdirSync(assetsSrcDir).filter((f) => f.endsWith('.glb')).map((f) => f.replace(/\.glb$/, '')).sort()
      : [];
    manifestData.radiosity = await writeJsonFile(
      outDir,
      'data/radiosity.json',
      {
        coordinateSystem: COORDINATE_SYSTEM,
        units: 'linear_irradiance_sh_l2',
        sanctuaryRadiosity: radiosityMod.SANCTUARY_RADIOSITY_SH,
        eraSanctuaryRadiosity: radiosityMod.ERA_SANCTUARY_RADIOSITY_SH,
        bakedPbrTextures,
        sculptedHeroAssets,
      },
      {
        zones: Object.keys(radiosityMod.SANCTUARY_RADIOSITY_SH).length,
        eras: Object.keys(radiosityMod.ERA_SANCTUARY_RADIOSITY_SH).length,
        bakedPbrTextures: bakedPbrTextures.length,
        sculptedHeroAssets: sculptedHeroAssets.length,
      },
    );

    if (opts.modular) {
      const { assemblies, colliders } = await modularData(vite, opts, dimsMod, shittosMod);
      manifestData.assemblies = await writeJsonFile(outDir, 'data/assemblies.json', assemblies, { rules: assemblies.rules.length });
      manifestData.colliders = await writeJsonFile(outDir, 'data/colliders.json', colliders, { eras: ALL_ERAS.length });
    }
    const dataDir = path.join(outDir, 'data');
    const relDataDir = path.relative(ROOT, dataDir);
    const displayDataDir = relDataDir && !relDataDir.startsWith('..') ? relDataDir : dataDir;
    console.log(`  Wrote ${Object.keys(manifestData).length} data files under ${displayDataDir}`);
    const keilimIds = keilimCatalog.map(({ id }) => id);
    const keilimPartNames = new Map(
      keilimCatalog.map(({ id, parts }) => [id, parts.map(({ gltfNodeName }) => gltfNodeName)]),
    );
    return { dataManifest: manifestData, keilimPartNames, keilimIds };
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
// onBeforeCompile aerial samples are unavailable outside the web renderer.
// Keep linear vertex colour on facades, and supply the absent roof/ground tint
// before dedup can merge the otherwise-white materials with unrelated objects.
export function prepareEngineSurfaces(root) {
  const stone = new Map([
    ['modern-aerial-walls', [0.97, 0.94, 0.89, 1]],
    ['modern-aerial-roofs', [0.54, 0.405, 0.29, 1]],
    ['jerusalem-ground', [0.46, 0.37, 0.24, 1]],
  ]);
  for (const material of root.listMaterials()) {
    const factor = stone.get(material.getName());
    if (factor && !material.getBaseColorTexture()) {
      material.setBaseColorFactor(factor).setMetallicFactor(0).setRoughnessFactor(0.85);
    }
  }
  for (const mesh of root.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const mat = prim.getMaterial();
      if (prim.getAttribute('_ASHORE') && mat?.getAlphaMode() === 'BLEND' && !mat.getName()) {
        mat.setName('prophetic-water');
      }
    }
  }
}

// Preserve rigged exports for animation-capable clients. A static importer must
// evaluate each skin before dropping joints, including the held instruments.
export function validateEngineSkins(json, filename) {
  for (const node of json.nodes ?? []) {
    if (node.skin == null) continue;
    const skin = json.skins?.[node.skin];
    const bind = json.accessors?.[skin?.inverseBindMatrices];
    const mesh = json.meshes?.[node.mesh];
    if (!mesh?.primitives?.length || !skin?.joints?.length || skin.joints.some((j) => !json.nodes[j])
        || (skin.inverseBindMatrices != null && (bind?.type !== 'MAT4' || bind.count !== skin.joints.length))) {
      throw new Error(`${filename}: invalid skin or inverse bind matrices for ${node.name}`);
    }
    for (const { attributes } of mesh.primitives) {
      const count = json.accessors[attributes.POSITION]?.count;
      for (const semantic of ['JOINTS_0', 'WEIGHTS_0']) {
        const stream = json.accessors[attributes[semantic]];
        if (!count || stream?.type !== 'VEC4' || stream.count !== count) {
          throw new Error(`${filename}: invalid ${semantic} for ${node.name}`);
        }
      }
    }
  }
}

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

    prepareEngineSurfaces(root);
    // Keep the original triangle topology of masonry, stairs and cutaway shells.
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

    validateEngineSkins(json, filename);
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
async function saveGlbViaDownload(page, outPath, exportMode, id, optimizer, { compression, textures, maxTextureSize }, expectedNames) {
  const filename = path.basename(outPath);
  await fsp.mkdir(path.dirname(outPath), { recursive: true });
  const downloadPromise = page.waitForEvent('download', { timeout: 600_000 });
  const evalPromise = page.evaluate(
    async ({ filename: dlName, exportMode: mode, id: targetId, opts }) => {
      const app = window.__TEMPLE_APP__;
      let buf;
      if (mode === 'era') {
        await app.setEra(targetId);
        await app.renderFrame?.();
        buf = await app.exportGLB(opts);
      } else if (mode === 'architecture') {
        buf = await app.exportEraArchitectureGLB(targetId, opts);
      } else if (mode === 'shared') {
        buf = await app.exportSharedLayerGLB(targetId, opts);
      } else if (mode === 'shittos') {
        buf = await app.exportShittahVariantGLB(targetId, opts);
      } else {
        buf = await app.exportKeilimGLB(targetId, opts);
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
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      return buf.byteLength;
    },
    { filename, exportMode, id, opts: { maxTextureSize } },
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
async function exportGlbModels(outDir, { eras, keilim, port, compression, textures, modular, maxTextureSize }, keilimPartNames) {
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
    const optimizer = shouldOptimize && (modular || eras.length || keilim.length)
      ? await createGlbOptimizer({ compression, textures })
      : null;
    const optMeta = { compression, textures, maxTextureSize };
    const layers = {};
    if (modular) {
      for (const [kind, ids] of [['shared', ['terrain_jerusalem']], ['shittos', Object.keys(VARIANTS)]]) {
        layers[kind] = [];
        for (const id of ids) {
          const relPath = `models/${kind}/${id}.glb`;
          const metadata = await saveGlbViaDownload(page, path.join(outDir, relPath), kind, id, optimizer, optMeta);
          layers[kind].push({ id, path: relPath, ...metadata });
        }
      }
    }
    const eraModels = [];
    for (const eraId of eras) {
      const relPath = `models/eras/${eraId}.glb`;
      const outPath = path.join(outDir, relPath);
      console.log(`  Exporting era: ${eraId} -> ${relPath}`);
      const metadata = await saveGlbViaDownload(page, outPath, modular ? 'architecture' : 'era', eraId, optimizer, optMeta);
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
      models: { eras: eraModels, keilim: keilimModels, ...layers },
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
async function finalizePack(outDir, { profile, maxTextureSize, modular, dataOnly, compression, textures, dataManifest, models, gpuReport }) {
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
    profile, maxTextureSize, modular,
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

  const { dataManifest, keilimPartNames, keilimIds } = await exportDataPack(opts.outDir, opts);
  let resolvedKeilim;
  if (opts.keilimMode === 'all') {
    resolvedKeilim = [...keilimIds];
  } else if (opts.keilimMode === 'custom') {
    for (const id of opts.keilim) {
      if (!keilimIds.includes(id)) {
        throw new Error(`Invalid value "${id}" for --keilim. Allowed: core, all, none, or any of: ${keilimIds.join(', ')}`);
      }
    }
    resolvedKeilim = [...opts.keilim];
  } else {
    resolvedKeilim = [...opts.keilim];
  }
  const resolvedOpts = { ...opts, keilim: resolvedKeilim };

  let models = { eras: [], keilim: [], ...(resolvedOpts.modular ? { shared: [], shittos: [] } : {}) };
  let gpuReport = null;

  if (!resolvedOpts.dataOnly) {
    const res = await exportGlbModels(resolvedOpts.outDir, resolvedOpts, keilimPartNames);
    models = res.models;
    gpuReport = res.gpuReport;
    if (fs.existsSync(path.join(ROOT, 'assets-src', 'models'))) {
      const heroArgs = [path.join(ROOT, 'scripts', 'compile-hero-assets.mjs'), `--out-pack=${resolvedOpts.outDir}`];
      if (resolvedOpts.compression === 'none') heroArgs.push('--no-meshopt');
      console.log('  Compiling sculpted hero assets into engine pack...');
      execFileSync(process.execPath, heroArgs, { cwd: ROOT, stdio: 'inherit' });
    }
  } else {
    console.log('[stage 2/3] Skipping Chromium GLB export (--data-only).');
  }

  await finalizePack(resolvedOpts.outDir, {
    ...resolvedOpts,
    dataManifest,
    models,
    gpuReport,
  });
}

// Tests import `serializeSolid`, so export only when this file is the command.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error('Export failed:', err instanceof Error ? err.stack ?? err.message : err);
    process.exitCode = 1;
  });
}
