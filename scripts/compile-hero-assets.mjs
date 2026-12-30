#!/usr/bin/env node
/**
 * Compile sculpted Blender masters into the hero models that the viewer and the engine packs load.
 *
 *   assets-src/models/<name>.glb
 *     -> public/models/lite/<name>.glb   512 px WebP textures, simplified mesh, Meshopt
 *     -> public/models/hd/<name>.glb     up to 2048 px WebP textures, every triangle, Meshopt
 *     -> <pack>/models/assets/{lite,hd}/<name>.glb   with --out-pack: the same meshes, JPEG and PNG textures
 *
 * Only organic sculpted models belong here. Simplifying masonry, stairs or the `kli-part-*` cutaway shells
 * tears their UV seams and corners, so a master that its name or metadata marks as such stops the run
 * before anything is written. The detail of the architecture is set by its builders instead.
 *
 * Usage:
 *   node scripts/compile-hero-assets.mjs [options]
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Same text as in scripts/export-engine-pack.mjs and scripts/validate-engine-pack.mjs.
const GLB_COPYRIGHT = 'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE';
/** Same rule as in src/engine/assetLibrary.ts and the engine loaders. */
const ASSET_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const TIERS = {
  lite: { maxTextureSize: 512, simplify: true },
  hd: { maxTextureSize: 2048, simplify: false },
};
/**
 * Per-asset simplification targets for heavily instanced small ornaments so close-up views stay crisp
 * without multi-million-triangle overhead across hundreds of repeated instances.
 */
const ASSET_TIER_SIMPLIFY = {
  temple_rosette_sculpt: {
    hd: { ratio: 0.20, error: 0.008 },
    lite: { ratio: 0.12, error: 0.012 },
  },
  temple_pomegranate_sculpt: {
    hd: { ratio: 0.17, error: 0.012 },
    lite: { ratio: 0.10, error: 0.018 },
  },
  judean_tussock_grass_sculpt: {
    hd: { ratio: 0.24, error: 0.02 },
    lite: { ratio: 0.14, error: 0.03 },
  },
  judean_maquis_scrub_sculpt: {
    hd: { ratio: 0.45, error: 0.018 },
    lite: { ratio: 0.28, error: 0.028 },
  },
  headwear_mitznefes_sculpt: {
    lite: { ratio: 0.48, error: 0.008 },
  },
  // Plants, ornaments and street props (scripts/baku/author-hero-botanicals-props.mjs). The masters keep the budget of hd. A leaf card has
  // four corners and nothing to simplify, so in lite `omit` leaves out the meshes whose names end so, and `solid` gives the share of
  // the triangles that each other mesh keeps, by the end of its name, and by the place in the picture where it is a function. A mesh
  // that is not named keeps its triangles. `hold` names the places that must stay where they are, by the end of a mesh name: where one
  // thing stands on another, or hangs from it.
  judean_olive_sculpt: {
    hd: { solid: {} },
    lite: { omit: 'canopy_more', solid: { bark: 0.72 } },
  },
  judean_olive_gnarled_sculpt: {
    hd: { solid: {} },
    lite: { omit: 'canopy_more', solid: { bark: 0.6 } },
  },
  judean_cypress_sculpt: {
    hd: { solid: {} },
    lite: { omit: 'canopy_more', solid: {} },
  },
  judean_date_palm_sculpt: {
    hd: { solid: {} },
    lite: { omit: 'canopy_more', solid: { bark: 0.8 } },
  },
  temple_palm_relief_sculpt: {
    hd: { solid: {} },
    // The strand of each bunch; and of each date the end that lies in it, the tip, and the ring round the middle.
    lite: { solid: { stem: 0.5, fronds: 0.5, tzitzim: 0.45, dates: 0.43 }, hold: { dates: (place, [u, v]) => u < 0.4 || v < 0.01 || v > 0.24 || Math.abs(v - 0.125) < 0.01 } },
  },
  temple_golden_vine_cluster_sculpt: {
    hd: { solid: {} },
    lite: { solid: { cluster: 0.64, leaves: 0.6, tendrils: 0.6 } },
  },
  ritual_arba_minim_sculpt: {
    hd: { solid: {} },
    lite: { solid: { lulav: 0.75, koishiklech: 0.6, aravah_leaves: 0.7, stems: 0.7, esrog: 0.75, pitom: 0.6 } },
  },
  street_pilgrimage_props_sculpt: {
    hd: { solid: {} },
    // The low stone, with the light that is baked into its corners, and the feet of the jars and baskets on it; the line where the bed of
    // fruit meets the inner side of a basket; and the lower edge and the rim of each basket (v 0.925 and 0.854), so that its wall stays
    // round and outside the fruit. The middle of its underside (v 0.996) lies on the stone, and may go.
    // Most triangles stay on the outlines of the jars, and few on the fruit.
    lite: { solid: { baskets: ([u, v]) => (u < 0.6 ? 0.44 : v < 0.7 ? 0.45 : 0.4) }, hold: { baskets: ([, y], [u, v]) => (u > 0.25 && u < 0.6 && v > 0.85 ? v < 0.98 && Math.abs(v - 0.8895) > 0.01 : y < 0.095) || Math.abs(v - 0.8824) < 5e-4 || (u > 0.6 && Math.abs(v - 0.9822) < 4e-4) } },
  },
  korban_lamb_sculpt: {
    lite: { ratio: 0.48, error: 0.012 },
  },
  korban_bull_sculpt: {
    lite: { ratio: 0.45, error: 0.012 },
  },
  korban_goat_sculpt: {
    lite: { ratio: 0.45, error: 0.012 },
  },
  korban_dove_sculpt: {
    lite: { ratio: 0.72, error: 0.012 },
  },
  korban_ram_sculpt: {
    lite: { ratio: 0.45, error: 0.012 },
  },
  city_rooster_sculpt: {
    lite: { ratio: 0.26, error: 0.03 },
  },
  // Rigged people (scripts/baku/author-hero-humans.mjs). The masters keep the budget of hd (11,500 triangles); lite stays below 5,500.
  // Garments lie on each other a few millimetres apart, so each part keeps a share of its own: `parts` maps the end of a mesh name to it,
  // and `simplifyParts` measures its errors in the poses as well. `open` lets the edge of a part get simpler too, for parts that no other part joins.
  // `keep` leaves all that moves with a bone of that name as it is: a cuff is narrow and turned in, and a simpler one would have holes.
  // `hold` leaves the corners as they are for whose place at rest it is true. Where two garments swing together, both need the same columns: the
  // hem of the Me'il with its bells and pomegranates, the hem of the Efod and the Me'il under it, and the top of the panel on the back. The hem
  // of the Me'il turns inward, so for the library it is no edge, and it has to be held by its height.
  // `lining` is the share that stays of the cloth over the lining of a robe. The lining gets the same triangles, and the rest of the part keeps `ratio`.
  hero_kohen_lavan_sculpt: {
    // Held in the robe: what is under the two ends of the Avnet, because both swing with the legs. Held in the sleeves: the cuffs.
    lite: { parts: { cloth: { ratio: 0.64, hold: ([x, y, z]) => (z > 0.05 && x > -0.03 && x < 0.15 && y > 0.36 && y < 1.07) || (Math.abs(x) > 0.2 && y > 0.78 && y < 0.93) }, hair: { ratio: 0.6 }, skin: { ratio: 0.545 } } },
  },
  hero_kohen_gadol_sculpt: {
    // His eight garments leave few triangles for his face and hands, so what one looks at first is held: the nose, the brows, the lips, the rims of the
    // ears, the tips of the fingers, and the edge of the palm that covers the root of the little finger. In the Kesones the
    // hem is held, so that what goes is under the Me'il.
    // Each garment lies on the corners of the one under it, so both are held where they meet: along the edges of the Efod and of the Cheshev, at the
    // hem of the Me'il with its bells, and under the straps. So is all that is fastened to another piece: the Choshen with its chains and its laces of
    // techeiles, the settings of the shoham stones, and the Tzitz with its cords. Of the Cheshev every second column stays between its two edges, so that
    // its gold borders keep one width. Of the panel on his back the two lower corners stay on the Cheshev.
    // Beside the hands every second row of the apron is enough: with all of them held, long narrow triangles are left there, which show as a dark line.
    lite: { parts: {
      cloth: { ratio: 0.4535, hold: ([x, y]) => y < 0.15 || (Math.abs(x) > 0.2 && y > 0.79 && y < 0.95) || (y > 1.4 && y < 1.56) }, hair: { ratio: 0.39, hold: ([x, y, z]) => Math.abs(x) < 0.036 && y > 1.57 && y < 1.622 && z > 0.06 },
      skin: { ratio: 0.425, hold: ([x, y, z]) => (Math.abs(x) < 0.028 && y > 1.59 && y < 1.69 && z > 0.05) || (Math.abs(x) > 0.085 && y > 1.6 && y < 1.69)
        || (Math.abs(x) > 0.15 && ((y > 0.65 && y < 0.706) || (y > 0.77 && y < 0.781 && z < 0.03))) },
      meil: { ratio: 0.7, hold: ([x, y, z]) => (z > 0.08 && Math.abs(x) < 0.14 && y > 1.17 && y < 1.4) || y < 0.5 || (z < 0.05 && y < 0.58) || (y > 0.58 && y < 1.08 && Math.abs(x) > 0.1 && z > 0.04) || (y > 1.135 && (z < -0.05 || Math.abs(x) > 0.14)) || (y > 1.33 && Math.abs(x) > 0.06) },
      trim: { ratio: 0.6, open: true, hold: ([x, y, z]) => y < 0.45 || y > 1.139 || (y > 1.1368 && Math.abs(x) > 0.136) || (y > 1.083 && (y < 1.0893 || Math.round((Math.atan2(x, z) * 22) / Math.PI) % 2 === 0)) || (y > 0.5 && y < 0.58) || (z < -0.1 && Math.abs(x) < 0.09 && y > 0.5 && y < 0.66) || (y > 0.58 && y < 1.08 && Math.abs(x) > 0.1 && (z > 0.065 || (z > 0.04 && Math.round((y - 0.555) / 0.0745) % 2 === 0))) },
    } },
  },
  hero_levi_sculpt: {
    lite: { parts: { cloth: { ratio: 0.64, keep: 'hand' }, mantle: { ratio: 0.74 }, hair: { ratio: 0.55 }, skin: { ratio: 0.46 }, trim: { ratio: 0.9 } } },
  },
  hero_pilgrim_man_sculpt: {
    // The lining gets the triangles of the cloth over it. Held in the tunic: what is under the front of the tallis and the two ends of the sash, what is behind the two cords at the back, the middle of the front down to the hem, where the knees draw the cloth out most, and the cuffs. In the tallis: its hem, and at the back what hangs behind the hips. In the trim: the cords where they hang in the tallis, and the two ends of the sash where one lies over the other.
    lite: { parts: { cloth: { ratio: 0.415, lining: 0.72, hold: ([x, y, z]) => (z > 0.05 && Math.abs(x) < 0.15 && y > 0.56 && y < 1.07) || (z < -0.07 && Math.abs(x) > 0.08 && y > 0.45 && y < 0.7) || (z > 0.2 && Math.abs(x) < 0.1 && y < 0.36) || (Math.abs(x) > 0.2 && y > 0.78 && y < 0.93) }, mantle: { ratio: 0.6, hold: ([, y, z]) => y < 0.67 || (z < -0.05 && y > 0.7 && y < 0.83) }, hair: { ratio: 0.55 }, skin: { ratio: 0.43 }, trim: { ratio: 0.74, hold: ([, y, z]) => (y > 0.625 && y < 0.67) || (y > 0.7 && y < 0.82 && z > 0.15) } } },
  },
  hero_pilgrim_woman_sculpt: {
    // The lining gets the triangles of the cloth over it. The foot of the shawl lies 4 mm above the shoulders of the gown, so both are held there. So are the pleats at her sides, which bend most when she strides out.
    lite: { parts: { cloth: { ratio: 0.42, lining: 0.86, keep: 'hand', hold: ([x, y]) => (y > 1.3 && Math.abs(x) < 0.15) || (y > 0.3 && y < 0.82 && Math.abs(x) > 0.18) }, mantle: { ratio: 0.7, hold: ([, y]) => y < 1.35 }, scarf: { ratio: 0.5 }, skin: { ratio: 0.57 }, stocking: { ratio: 0.6 } } },
  },
  hero_shlishi_man_sculpt: {
    // Held: the turned hems of the jacket and the trousers, which have two layers, and the wrists inside the cuffs.
    lite: { parts: { cloth: { ratio: 0.478, hold: ([x, y]) => y < 0.81 || (Math.abs(x) > 0.2 && y < 0.94) }, trousers: { ratio: 0.6, hold: ([, y]) => y < 0.15 }, shirt: { ratio: 0.55, hold: ([x]) => Math.abs(x) > 0.2 }, hair: { ratio: 0.5 }, skin: { ratio: 0.42, hold: ([x, y]) => Math.abs(x) > 0.15 && y > 0.79 && y < 0.9 } } },
  },
  hero_shlishi_woman_sculpt: {
    // The underside of the tichel closes it against the head, and each end that hangs down has two sides 3 mm apart: both stay as they are.
    lite: { parts: { cloth: { ratio: 0.66, keep: 'hand' }, scarf: { ratio: 0.8, hold: ([x, y, z]) => (z < -0.085 && y < 1.5) || (y < 1.602 && z > -0.085 && Math.hypot(x / 0.0855, (z + 0.01) / 0.1) < 0.97) }, skin: { ratio: 0.58 }, stocking: { ratio: 0.6 } } },
  },
  hero_biblical_man_sculpt: {
    // The ends of his sash hang a few millimetres in front of the tunic. There both stay as they are, or the one would come through the other in a bow.
    lite: { parts: { cloth: { ratio: 0.68 }, mantle: { ratio: 0.6, keep: 'hand', hold: ([x, y, z]) => z > 0.05 && Math.abs(x) < 0.09 && y > 0.6 && y < 1.06 }, sash: { ratio: 0.62, hold: ([x, y, z]) => z > 0.05 && Math.abs(x) < 0.09 && y > 0.6 && y < 1.06 }, scarf: { ratio: 0.66 }, trim: { ratio: 0.9 }, hair: { ratio: 0.5 }, skin: { ratio: 0.42 } } },
  },
  hero_biblical_woman_sculpt: {
    // The underside of the veil closes it against the head, and stays as it is.
    lite: { parts: { cloth: { ratio: 0.56, keep: 'hand' }, mantle: { ratio: 0.62 }, scarf: { ratio: 0.66, hold: ([x, y, z]) => y > 1.45 && y < 1.592 && z > -0.085 && Math.hypot(x / 0.0855, (z + 0.01) / 0.1) < 0.97 }, skin: { ratio: 0.52 }, stocking: { ratio: 0.55 } } },
  },
};
/**
 * WebP quality for the rigged animals. Their fleece, hair and feathers fill the whole normal map with fine noise, which lossless WebP
 * cannot shrink: one map alone would pass the budget of a file (1.6 MB for hd, 450 KB for lite). Every other asset keeps lossless normals.
 */
const RIGGED_ANIMAL_TEXTURES = { lite: { colour: 92, normal: 94 }, hd: { colour: 90, normal: 88 } };
/** The rigged people have the same difficulty: thread, hair and folds fill their maps. Their budgets are 1.45 MB for hd and 320 KB for lite. */
const RIGGED_HUMAN_TEXTURES = { lite: { colour: 91, normal: 92 }, hd: { colour: 89, normal: 86 } };
/** Bark, leaves, beaten gold and stone fill their maps with fine detail as well. A lite tree has 160 to 200 KB for everything. */
const PLANT_AND_PROP_TEXTURES = { lite: { colour: 80, normal: 78 }, hd: { colour: 90, normal: 88 } };
const ASSET_TEXTURE_QUALITY = Object.fromEntries([
  ...['judean_olive_sculpt', 'judean_olive_gnarled_sculpt', 'judean_cypress_sculpt', 'judean_date_palm_sculpt', 'temple_golden_vine_cluster_sculpt',
    'temple_palm_relief_sculpt', 'ritual_arba_minim_sculpt', 'street_pilgrimage_props_sculpt'].map((name) => [name, PLANT_AND_PROP_TEXTURES]),
  ...['korban_lamb_sculpt', 'korban_bull_sculpt', 'korban_goat_sculpt', 'korban_ram_sculpt', 'korban_dove_sculpt', 'city_rooster_sculpt'].map((name) => [name, RIGGED_ANIMAL_TEXTURES]),
  ...['hero_kohen_lavan_sculpt', 'hero_levi_sculpt', 'hero_pilgrim_man_sculpt', 'hero_pilgrim_woman_sculpt', 'hero_shlishi_man_sculpt', 'hero_shlishi_woman_sculpt', 'hero_biblical_woman_sculpt'].map((name) => [name, RIGGED_HUMAN_TEXTURES]),
  // Eight materials leave a lite file less room for its maps.
  ['hero_biblical_man_sculpt', { lite: { colour: 88, normal: 88 }, hd: { colour: 89, normal: 86 } }],
  // The eight garments need seven sets of maps, so each map gets a little less.
  ['hero_kohen_gadol_sculpt', { lite: { colour: 91, normal: 92 }, hd: { colour: 87, normal: 82 } }],
]);

/** Words that name flat masonry. Each is compared with the whole words of a file, node, mesh or material name. */
const ARCHITECTURE_WORDS = new Set(`
  architecture architectural arch arches archway ashlar ashlars masonry brick bricks brickwork wall walls
  stair stairs staircase stairway step steps ramp ramps kevesh floor floors flooring pavement paving paver pavers
  ritzpah ceiling ceilings roof roofs parapet parapets cornice cornices lintel lintels doorway doorways plinth plinths
  column columns colonnade colonnades pillar pillars tower towers terrace terraces platform courtyard azarah
  heichal ulam devir soreg mizbeach
`.trim().split(/\s+/));
const ARCHITECTURE_KINDS = /^(?:architecture|architectural|parametric|masonry|ashlar|stone|stairs?|wall)$/i;

const HELP = `Usage: node scripts/compile-hero-assets.mjs [options]

Options:
  --in=<dir>               Folder with the .glb masters (default: assets-src/models)
  --out=<dir>              Output folder for the web tiers (default: public/models)
  --out-pack=<dir>         Also write <dir>/models/assets/{lite,hd}/ for an engine pack
  --no-meshopt             Write the pack copies without Meshopt or quantization, as Godot needs. The web files keep them.
  --externalize-textures   Strip embedded GLB textures into content-addressed shared files under <out>/textures/<sha256>.<ext>
  --lite-ratio=<n>         Share of the triangles that the lite tier aims to keep, above 0 and up to 1 (default: 0.60)
  --lite-error=<n>         Largest surface error of the lite tier, as a share of the mesh radius (default: 0.004)
  --only=<names>           Comma-separated master basenames (without .glb) to compile
  --bake-impostors         Also bake 8x8 hemi-octahedral impostor WebP atlases via scripts/bake-hemi-impostors.mjs
  --dry-run                Check and compile every master, but write nothing
  -h, --help               Show this help message
`;

function parseCliArgs(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      in: { type: 'string', default: 'assets-src/models' },
      out: { type: 'string', default: 'public/models' },
      'out-pack': { type: 'string' },
      'no-meshopt': { type: 'boolean', default: false },
      'externalize-textures': { type: 'boolean', default: false },
      'lite-ratio': { type: 'string', default: '0.60' },
      'lite-error': { type: 'string', default: '0.004' },
      only: { type: 'string' },
      'bake-impostors': { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
    strict: true,
  });
  if (values.help) {
    process.stdout.write(HELP);
    process.exit(0);
  }
  const share = (flag) => {
    const value = Number(values[flag]);
    if (!(value > 0 && value <= 1)) throw new Error(`--${flag} must be above 0 and at most 1 (received "${values[flag]}")`);
    return value;
  };
  if (values['no-meshopt'] && values['out-pack'] === undefined) throw new Error('--no-meshopt applies to --out-pack, which is missing');
  return {
    inDir: path.resolve(ROOT, values.in),
    outDir: path.resolve(ROOT, values.out),
    packDir: values['out-pack'] === undefined ? null : path.resolve(ROOT, values['out-pack']),
    packMeshopt: !values['no-meshopt'],
    externalizeTextures: values['externalize-textures'],
    ratio: share('lite-ratio'),
    error: share('lite-error'),
    only: values.only ? new Set(values.only.split(',').map((s) => s.trim()).filter(Boolean)) : null,
    bakeImpostors: values['bake-impostors'],
    dryRun: values['dry-run'],
  };
}

function listMasters(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.glb$/i.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

/** "StoneWall_02" -> ["stone", "wall", "02"] */
const wordsOf = (name) => name
  .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
  .toLowerCase()
  .split(/[^a-z0-9]+/)
  .flatMap((word) => [word, word.replace(/\d+$/, '')])
  .filter(Boolean);

/** Why this master must not be simplified, or null when it is an organic model. */
function architecturalReason(document, name, generator) {
  const root = document.getRoot();
  const { copyright = '', extras: assetExtras } = root.getAsset();
  if (/GLTFExporter/i.test(generator)) return `it was exported from Three.js ("${generator}"), so it is procedural geometry and not a sculpted master`;
  // Compression replaces the generator, but the copyright still shows where the file came from.
  if (/glTF-Transform/i.test(generator) && copyright.includes(GLB_COPYRIGHT)) {
    return 'it is an exported or compiled file of this project and not a master';
  }

  const word = (label, text) => {
    if (/kli-part-/.test(text)) return `${label} "${text}" is a Keilim cutaway part`;
    const match = wordsOf(text).find((w) => ARCHITECTURE_WORDS.has(w));
    return match ? `${label} "${text}" names architecture ("${match}")` : null;
  };
  const mark = (label, extras) => {
    for (const [key, value] of Object.entries(extras ?? {})) {
      if (/^(?:parametric|architectural|architecture|noSimplify|no_simplify)$/i.test(key) && value && value !== 'false') {
        return `${label} is marked ${key}`;
      }
      if (/^simplify$/i.test(key) && (value === false || value === 0 || value === 'false')) return `${label} is marked simplify=${value}`;
      if (/^(?:category|kind|type|class|assetType)$/i.test(key) && typeof value === 'string' && ARCHITECTURE_KINDS.test(value.trim())) {
        return `${label} is marked ${key}="${value}"`;
      }
    }
    return null;
  };

  const found = word('file', name) ?? mark('the asset', assetExtras);
  if (found) return found;
  for (const [label, items] of [
    ['scene', root.listScenes()], ['node', root.listNodes()], ['mesh', root.listMeshes()], ['material', root.listMaterials()],
  ]) {
    for (const item of items) {
      const reason = word(label, item.getName()) ?? mark(`${label} "${item.getName()}"`, item.getExtras());
      if (reason) return reason;
    }
  }
  for (const mesh of root.listMeshes()) {
    for (const part of mesh.listPrimitives()) {
      const reason = mark(`a part of mesh "${mesh.getName()}"`, part.getExtras());
      if (reason) return reason;
    }
  }
  return null;
}

async function createCompiler({ ratio, error }) {
  const [
    { Logger, NodeIO },
    { ALL_EXTENSIONS },
    { cloneDocument, compactPrimitive, dedup, dequantize, meshopt, prune, resample, simplify, simplifyPrimitive, textureCompress, weld },
    { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier },
    { default: sharp },
  ] = await Promise.all([
    import('@gltf-transform/core'),
    import('@gltf-transform/extensions'),
    import('@gltf-transform/functions'),
    import('meshoptimizer'),
    import('sharp'),
  ]);
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
  const logger = new Logger(Logger.Verbosity.ERROR);
  const io = new NodeIO()
    .setLogger(logger)
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

  const triangles = (document) => document.getRoot().listMeshes().reduce((sum, mesh) => sum
    + mesh.listPrimitives().reduce((n, part) => n
      + (part.getIndices() ?? part.getAttribute('POSITION')).getCount() / (part.getMode() === 4 ? 3 : Infinity), 0), 0);

  /** Weighted per-mesh decimation for human_*_sculpt lite tier (keeps head morphs crisp while cutting heavy limbs/hair/garment/eye tris). */
  const humanLiteSpec = (meshName, headOnly = false) => {
    if (meshName === 'head_sculpt_mesh') return headOnly ? { ratio: 0.44, error: 0.003 } : { ratio: 0.55, error: 0.0025 };
    if (meshName === 'limbs_sculpt_mesh') return { ratio: 0.29, error: 0.005 };
    if (meshName === 'body_garment_mesh') return { ratio: 0.44, error: 0.004 };
    if (meshName === 'scalp_hair_mesh') return headOnly ? { ratio: 0.44, error: 0.005 } : { ratio: 0.58, error: 0.004 };
    if (/_eye_[lr]_mesh$/.test(meshName)) return { ratio: 0.25, error: 0.010 };
    if (meshName === 'tallis_mantle_mesh') return { ratio: 0.72, error: 0.003 };
    return { ratio: 0.68, error: 0.005 };
  };
  const simplifyHumanLite = (doc, headOnly = false) => {
    for (const mesh of doc.getRoot().listMeshes()) {
      const spec = humanLiteSpec(mesh.getName(), headOnly);
      for (const prim of mesh.listPrimitives()) {
        if (prim.getMode() !== 4 || !prim.getIndices()) continue;
        simplifyPrimitive(prim, {
          simplifier: MeshoptSimplifier,
          ratio: spec.ratio,
          error: spec.error,
          lockBorder: true,
        });
      }
    }
  };

  /**
   * Finds the lining of a robe: the connected piece of which each corner but one, the tip in which it ends, lies within REACH metres inside a corner of another piece, at the
   * same height and on the same bones. Gives the triangles of the cloth `over` it, those of its `tip`, and the `rest`, and with `under` the triangles that the lining
   * has under some of the cloth. A lining that is simplified for itself comes through the cloth as soon as that bends. With the same triangles it stays inside.
   */
  const REACH = 0.045;
  const liningOf = (index, places, values, stride, bones) => {
    const count = places.length / 3, piece = Int32Array.from({ length: count }, (_, i) => i);
    const root = (i) => { while (piece[i] !== i) i = piece[i] = piece[piece[i]]; return i; };
    for (let t = 0; t < index.length; t += 3) for (const k of [1, 2]) piece[root(index[t + k])] = root(index[t]);
    const used = [...new Set(index)], levels = new Map(), level = (i) => Math.round(places[i * 3 + 1] * 1e4);
    for (const i of used) levels.set(level(i), [...(levels.get(level(i)) ?? []), i]);
    const far = (i, j) => Math.hypot(places[i * 3] - places[j * 3], places[i * 3 + 2] - places[j * 3 + 2]), out = (i) => Math.hypot(places[i * 3], places[i * 3 + 2]);
    const same = (i, j) => { for (let k = 0; k < bones; k++) if (Math.abs(values[i * stride + k] - values[j * stride + k]) > 2e-3) return false; return true; };
    // The corners of other pieces that lie nearest outside a corner. At the seam of a picture there are two in one place.
    const outside = (i) => {
      const near = [-1, 0, 1].flatMap((by) => levels.get(level(i) + by) ?? []).filter((j) => root(j) !== root(i) && far(i, j) < REACH && out(j) > out(i) - 1e-5 && same(i, j)), least = Math.min(...near.map((j) => far(i, j)));
      return near.filter((j) => far(i, j) < least + 1e-5);
    };
    const pieces = new Map(), found = [];
    for (const i of used) pieces.set(root(i), [...(pieces.get(root(i)) ?? []), i]);
    for (const [name, corners] of pieces) { const over = new Map(corners.map((i) => [i, outside(i)])), open = corners.filter((i) => !over.get(i).length); if (open.length === 1) found.push({ name, over, tip: open[0] }); }
    if (found.length !== 1) throw new Error(`${found.length} linings instead of one`);
    const [{ name, over, tip }] = found, inside = new Map(), lists = { over: [], tip: [], rest: [] };
    for (const [i, all] of over) for (const j of all) inside.set(j, [...(inside.get(j) ?? []), i]);
    for (let t = 0; t < index.length; t += 3) {
      const face = index.slice(t, t + 3);
      if (root(face[0]) !== name) lists[face.every((i) => inside.has(i)) ? 'over' : 'rest'].push(...face); else if (face.includes(tip)) lists.tip.push(...face);
    }
    const picture = (i, j) => Math.hypot(...[3, 4].map((k) => values[i * stride + bones + k] - values[j * stride + bones + k]));
    // Of two corners in one place, the one that lies on the same side of the seam of its picture.
    const under = (cut) => {
      const list = [];
      for (let t = 0; t < cut.length; t += 3) {
        const all = [0, 2, 1].map((k) => inside.get(cut[t + k])), sure = all.find((some) => some.length === 1);
        list.push(...all.map((some) => some.reduce((a, b) => (sure && picture(b, sure[0]) < picture(a, sure[0]) ? b : a))));
      }
      return list;
    };
    return { over: Uint32Array.from(lists.over), tip: lists.tip, rest: Uint32Array.from(lists.rest), under };
  };

  /**
   * Simplifies each mesh to the share of its triangles that `parts` gives for the end of its name (`<asset>_<part>`). A mesh that is not
   * named keeps its triangles. A long fold is straight at rest, but not when the leg under it bends, and then it would go through the
   * garment over it. So the bone weights count as places too: a part of the weight moves a vertex by as much on the arm of a lever. The
   * normals keep a thin cloth apart from its lining, and the places in the texture keep the outer side of a hem apart from the inner one.
   */
  const LEVER = 0.25, PER_NORMAL = 0.004, PER_TEXTURE = 0.3; // metres
  const simplifyParts = (doc, parts) => {
    for (const mesh of doc.getRoot().listMeshes()) {
      const spec = parts[mesh.getName().split('_').pop()];
      if (!spec) continue;
      const skin = doc.getRoot().listNodes().find((node) => node.getMesh() === mesh).getSkin();
      for (const prim of mesh.listPrimitives()) {
        const index = prim.getIndices();
        const [position, normal, uv, joints, weights] = ['POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'].map((name) => prim.getAttribute(name));
        if (prim.getMode() !== 4 || !index || !normal || !uv || !joints || !weights) throw new Error(`${mesh.getName()} is not a skinned mesh with a texture`);
        const count = position.getCount();
        const bones = Math.max(...joints.getArray()) + 1;
        const stride = bones + 5;
        if (stride > 32) throw new Error(`${mesh.getName()}: ${bones} bones are too many to simplify by`);
        const places = new Float32Array(count * 3), values = new Float32Array(count * stride);
        const [p, j, w] = [[], [], []];
        const locked = new Uint8Array(count);
        const kept = skin.listJoints().map((joint) => spec.keep !== undefined && joint.getName().startsWith(spec.keep));
        for (let i = 0; i < count; i++) {
          places.set(position.getElement(i, p), i * 3);
          if (spec.hold?.(p)) locked[i] = 1;
          joints.getElement(i, j); weights.getElement(i, w);
          for (let k = 0; k < 4; k++) { values[i * stride + j[k]] += w[k]; if (w[k] > 0 && kept[j[k]]) locked[i] = 1; }
          values.set(normal.getElement(i, p), i * stride + bones);
          values.set(uv.getElement(i, []), i * stride + bones + 3);
        }
        // The library measures in parts of the longest side.
        const [low, high] = [position.getMin([]), position.getMax([])];
        const size = Math.max(...high.map((x, k) => x - low[k]));
        const scales = [...new Array(bones).fill(LEVER), ...new Array(3).fill(PER_NORMAL), ...new Array(2).fill(PER_TEXTURE)].map((metres) => metres / size);
        const simpler = (list, share) => MeshoptSimplifier.simplifyWithAttributes(list, places, 3, values, stride, scales, locked, Math.floor((list.length / 3) * share) * 3, 0.05, ['ErrorAbsolute', ...(spec.open ? [] : ['LockBorder'])])[0];
        const whole = new Uint32Array(index.getArray());
        if (spec.lining === undefined) prim.setIndices(index.clone().setArray(simpler(whole, spec.ratio)));
        else {
          const { over, tip, rest, under } = liningOf(whole, places, values, stride, bones), cut = simpler(over, spec.lining);
          prim.setIndices(index.clone().setArray(Uint32Array.from([...simpler(rest, spec.ratio), ...cut, ...under(cut), ...tip])));
        }
        compactPrimitive(prim);
        if (!index.listParents().some((parent) => parent.propertyType === 'Primitive')) index.dispose();
      }
    }
  };

  /**
   * Simplifies plants and props without a skeleton: `solid` maps the end of a mesh name to the share of its triangles that stays, and
   * `omit` is the end of the names that this tier leaves out. The places in the texture count too, so that a picture does not slide.
   * Where that leaves a triangle that shows its back, or one that is a mere line in the picture, the corners round it are held as well.
   * It is done with little and with much weight on the light and on the picture, and the version with the fewest triangles stays.
   */
  const simplifySolids = (doc, { omit, solid, hold = {} }) => {
    const root = doc.getRoot();
    for (const mesh of root.listMeshes()) {
      if (!omit || !mesh.getName().endsWith(omit)) continue;
      for (const node of root.listNodes()) if (node.getMesh() === mesh) node.dispose();
      mesh.dispose();
    }
    for (const mesh of root.listMeshes()) {
      const [share, holds] = [solid, hold].map((by) => Object.entries(by).find(([end]) => mesh.getName().endsWith(end))?.[1]);
      if (!share) continue;
      for (const prim of mesh.listPrimitives()) {
        const [index, position, normal, uv] = [prim.getIndices(), ...['POSITION', 'NORMAL', 'TEXCOORD_0'].map((name) => prim.getAttribute(name))];
        if (prim.getMode() !== 4 || !index || !normal || !uv) throw new Error(`${mesh.getName()} has no index, normals or places in a texture`);
        const count = position.getCount(), places = new Float32Array(count * 3), values = new Float32Array(count * 5), held = new Uint8Array(count);
        for (let i = 0; i < count; i++) {
          const [place, spot] = [position.getElement(i, []), uv.getElement(i, [])];
          places.set(place, i * 3);
          values.set(normal.getElement(i, []), i * 5);
          values.set(spot, i * 5 + 3);
          held[i] = Number(Boolean(holds?.(place, spot)));
        }
        // One list of triangles for each share.
        const lists = new Map();
        const all = index.getArray();
        for (let t = 0; t < all.length; t += 3) {
          const own = typeof share === 'function' ? share(uv.getElement(all[t], [])) : share;
          if (!lists.has(own)) lists.set(own, []);
          lists.get(own).push(all[t], all[t + 1], all[t + 2]);
        }
        const simpler = [...lists].flatMap(([own, list]) => simplerList(mesh.getName(), new Uint32Array(list), places, values, held, own));
        prim.setIndices(index.clone().setArray(all.constructor.from(simpler)));
        ownCorners(prim);
        if (cornersOf(prim).some(({ ahead }) => !(ahead > 0))) throw new Error(`${mesh.getName()}: a corner points behind its own triangle`);
        compactPrimitive(prim);
        if (!index.listParents().some((parent) => parent.propertyType === 'Primitive')) index.dispose();
      }
    }
  };

  /** Each corner of each triangle: its place in the index, its normal, the normal of the face, and how far the one looks along the other. */
  function cornersOf(prim) {
    const index = prim.getIndices().getArray(), position = prim.getAttribute('POSITION'), normal = prim.getAttribute('NORMAL'), found = [];
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => position.getElement(index[t + k], []));
      const [u, v] = [b, c].map((p) => p.map((x, k) => x - a[k]));
      const cross = [0, 1, 2].map((k) => u[(k + 1) % 3] * v[(k + 2) % 3] - u[(k + 2) % 3] * v[(k + 1) % 3]), size = Math.hypot(...cross), face = cross.map((x) => x / size);
      for (let k = 0; k < 3; k++) {
        const own = normal.getElement(index[t + k], []);
        found.push({ at: t + k, own, face, ahead: own.reduce((sum, x, i) => sum + x * face[i], 0) });
      }
    }
    return found;
  }

  /**
   * With fewer triangles, a corner that several of them share can point behind one of them. That triangle gets a corner of its own
   * there, like the others in all but its normal, which turns to the face until it is in front of it. The number of triangles stays.
   */
  function ownCorners(prim) {
    const index = prim.getIndices(), list = [...index.getArray()], count = prim.getAttribute('POSITION').getCount(), copied = [], turned = [];
    for (const { at, own, face, ahead } of cornersOf(prim)) {
      if (ahead >= 0.1) continue;
      const next = own.map((x, i) => x + face[i] * (0.2 - ahead)), long = Math.hypot(...next);
      turned.push(next.map((x) => x / long));
      copied.push(list[at]);
      list[at] = count + copied.length - 1;
    }
    if (!copied.length) return;
    for (const name of prim.listSemantics()) {
      const old = prim.getAttribute(name), size = old.getElementSize(), more = new (old.getArray().constructor)((count + copied.length) * size);
      more.set(old.getArray());
      const wider = old.clone().setArray(more);
      copied.forEach((from, i) => wider.setElement(count + i, name === 'NORMAL' ? turned[i] : old.getElement(from, [])));
      prim.setAttribute(name, wider);
      if (!old.listParents().some((parent) => parent.propertyType === 'Primitive')) old.dispose();
    }
    index.setArray((count + copied.length > 65535 ? Uint32Array : Uint16Array).from(list));
  }

  /** `whole` with about `share` of its triangles. The `held` corners stay. */
  function simplerList(name, whole, places, values, held, share) {
    let best = null;
    for (const [turn, slide] of [[0.02, 0.05], [0.3, 0.3], [0.1, 0.1], [0.3, 0.05]]) {
      const fixed = held.slice();
      for (let round = 0; round < 60; round++) {
        const [next] = MeshoptSimplifier.simplifyWithAttributes(whole, places, 3, values, 5, [turn, turn, turn, slide, slide], fixed, Math.floor((whole.length / 3) * share) * 3, 0.2);
        const wrong = flaws(next, places, values);
        if (!wrong.length) {
          if (!best || next.length < best.length) best = next;
          break;
        }
        // Leave the master as it is at these places, and where that is not enough, round them as well.
        const again = new Set(wrong.filter((corners) => corners.every((i) => fixed[i])).flat());
        for (const i of wrong.flat()) fixed[i] = 1;
        for (let t = 0; again.size && t < whole.length; t += 3) if ([0, 1, 2].some((k) => again.has(whole[t + k]))) for (let k = 0; k < 3; k++) fixed[whole[t + k]] = 1;
      }
    }
    if (!best) throw new Error(`${name}: some triangles show their back or have no area in the picture`);
    return [...best];
  }

  /** The triangles that show their back to their own normals, or are a mere line in the picture. `values`: normal, then place in the picture. */
  function flaws(index, places, values) {
    const found = [];
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = index.subarray(t, t + 3);
      const edge = (to, k) => places[to * 3 + k] - places[a * 3 + k], across = (to, k) => values[to * 5 + 3 + k] - values[a * 5 + 3 + k];
      let front = 0;
      for (let k = 0; k < 3; k++) {
        const [i, j] = [(k + 1) % 3, (k + 2) % 3];
        front += (edge(b, i) * edge(c, j) - edge(b, j) * edge(c, i)) * (values[a * 5 + k] + values[b * 5 + k] + values[c * 5 + k]);
      }
      if (front <= 0 || Math.abs(across(b, 0) * across(c, 1) - across(b, 1) * across(c, 0)) < 1e-7) found.push([a, b, c]);
    }
    return found;
  }

  /** Textures for the web: WebP, with exact normals. */
  const webTextures = (resize, own) => [
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^(?!normalTexture$).+$/, resize, quality: own?.colour ?? 88, effort: 60 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^normalTexture$/, resize, ...(own ? { quality: own.normal } : { lossless: true }), effort: 60 }),
  ];
  /** Textures for Unity and Godot: JPEG where there is no alpha, else PNG. Neither needs a glTF extension. */
  const coreTextures = (resize) => [
    textureCompress({
      encoder: sharp, targetFormat: 'jpeg', resize, quality: 88, chromaSubsampling: '4:4:4',
      slots: /^(?:baseColorTexture|emissiveTexture|occlusionTexture|metallicRoughnessTexture)$/,
    }),
    textureCompress({ encoder: sharp, targetFormat: 'png', formats: /^image\/(?!jpeg$)/, resize, effort: 80 }),
    // A normal map stored as JPEG keeps its format but still has to fit the tier.
    textureCompress({
      encoder: sharp, resize, quality: 95, chromaSubsampling: '4:4:4', formats: /^image\/jpeg$/,
      slots: /^(?!(?:baseColor|emissive|occlusion|metallicRoughness)Texture$).+$/,
    }),
  ];

  return {
    async read(file) {
      const bytes = await fsp.readFile(file);
      const document = await io.readBinary(bytes);
      document.setLogger(logger);
      // The reader drops `asset.generator`. It has checked by now that the first chunk is the JSON.
      const { asset } = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
      return { document, generator: String(asset.generator ?? '') };
    },

    async compile(master, tier, { web, withMeshopt, externalize = false, assetName = '' }) {
      const { maxTextureSize, simplify: reduce } = TIERS[tier];
      const override = ASSET_TIER_SIMPLIFY[assetName]?.[tier];
      const document = cloneDocument(master);
      document.setLogger(logger);
      const root = document.getRoot();

      // The viewer lights every model itself, so a master keeps no lights or cameras of its own.
      root.listExtensionsUsed().find((e) => e.extensionName === 'KHR_lights_punctual')?.dispose();
      root.listCameras().forEach((camera) => camera.dispose());
      // A master may itself be compressed. Start from plain numbers, so that nothing is quantized twice.
      await document.transform(dequantize());
      root.listExtensionsUsed().find((e) => e.extensionName === 'EXT_meshopt_compression')?.dispose();

      const before = triangles(document);
      const resize = [maxTextureSize, maxTextureSize];
      // Preserve crisp silhouette & cap closures on compact (<1500 tri) headwear/beard meshes.
      const isHumanLite = tier === 'lite' && !override && /^human_(?:head_)?.*_sculpt$/.test(assetName);
      const applySimplify = !isHumanLite && !override?.parts && !override?.solid && (Boolean(override) || (reduce && before >= 1500));
      const targetRatio = override?.ratio ?? ratio;
      const targetError = override?.error ?? error;
      // Keep empty nodes: they may be anchors, or carry an `extras.sourceId`.
      const clean = () => prune({ keepLeaves: true, keepExtras: true, keepAttributes: false, keepSolidTextures: false });
      await document.transform(
        dedup(), resample(), clean(), weld(),
      );
      if (isHumanLite) {
        simplifyHumanLite(document, assetName.startsWith('human_head_'));
        await document.transform(clean());
      } else if (override?.parts) {
        simplifyParts(document, override.parts);
        await document.transform(clean());
      } else if (override?.solid) {
        simplifySolids(document, override);
        await document.transform(clean());
      }
      await document.transform(
        // Locked borders keep the parts of a mesh that use different materials from coming apart.
        ...(applySimplify ? [simplify({ simplifier: MeshoptSimplifier, ratio: targetRatio, error: targetError, lockBorder: true }), clean()] : []),
        ...(web ? webTextures(resize, ASSET_TEXTURE_QUALITY[assetName]?.[tier]) : coreTextures(resize)),
        ...(withMeshopt ? [meshopt({ encoder: MeshoptEncoder, level: 'medium' })] : []),
      );
      const after = triangles(document);
      if (!after) throw new Error('no triangles are left');

      const asset = root.getAsset();
      if (!asset.copyright) asset.copyright = GLB_COPYRIGHT;
      else if (!asset.copyright.includes(GLB_COPYRIGHT)) asset.copyright = `${asset.copyright} — ${GLB_COPYRIGHT}`;

      let data;
      const externalTextures = [];
      if (externalize) {
        const extForMime = (mime) => {
          if (mime === 'image/webp') return '.webp';
          if (mime === 'image/png') return '.png';
          if (mime === 'image/jpeg') return '.jpg';
          if (mime === 'image/ktx2') return '.ktx2';
          return '.bin';
        };
        for (const tex of root.listTextures()) {
          const img = tex.getImage();
          if (!img || !img.byteLength) continue;
          const digest = createHash('sha256').update(img).digest('hex').slice(0, 16);
          const fileName = `${digest}${extForMime(tex.getMimeType())}`;
          const relUri = `../textures/${fileName}`;
          tex.setURI(relUri);
          externalTextures.push({ fileName, relUri, bytes: Buffer.from(img.buffer, img.byteOffset, img.byteLength) });
        }
        const { json, resources } = await io.writeJSON(document, { format: 'glb' });
        const binBufferDef = (json.buffers ?? []).find((b) => typeof b.uri === 'string' && resources[b.uri]);
        let binBytes = Buffer.alloc(0);
        if (binBufferDef) {
          const rawBin = resources[binBufferDef.uri];
          binBytes = Buffer.from(rawBin.buffer, rawBin.byteOffset, rawBin.byteLength);
          delete binBufferDef.uri;
        }
        const rawJson = Buffer.from(JSON.stringify(json), 'utf8');
        const jsonPad = (4 - (rawJson.byteLength % 4)) % 4;
        const jsonChunk = jsonPad ? Buffer.concat([rawJson, Buffer.alloc(jsonPad, 0x20)]) : rawJson;
        const hasBin = binBytes.byteLength > 0;
        const binPad = hasBin ? (4 - (binBytes.byteLength % 4)) % 4 : 0;
        const binChunk = hasBin ? (binPad ? Buffer.concat([binBytes, Buffer.alloc(binPad, 0x00)]) : binBytes) : null;
        const totalLen = 12 + 8 + jsonChunk.byteLength + (binChunk ? 8 + binChunk.byteLength : 0);
        const header = Buffer.alloc(20);
        header.writeUInt32LE(0x46546c67, 0); // 'glTF'
        header.writeUInt32LE(2, 4);
        header.writeUInt32LE(totalLen, 8);
        header.writeUInt32LE(jsonChunk.byteLength, 12);
        header.writeUInt32LE(0x4e4f534a, 16); // 'JSON'
        if (binChunk) {
          const binHeader = Buffer.alloc(8);
          binHeader.writeUInt32LE(binChunk.byteLength, 0);
          binHeader.writeUInt32LE(0x004e4942, 4); // 'BIN\0'
          data = new Uint8Array(Buffer.concat([header, jsonChunk, binHeader, binChunk]));
        } else {
          data = new Uint8Array(Buffer.concat([header, jsonChunk]));
        }
      } else {
        data = await io.writeBinary(document);
      }
      const required = root.listExtensionsRequired().map((e) => e.extensionName);
      const allowed = [...(web ? ['EXT_texture_webp'] : []), ...(withMeshopt ? ['EXT_meshopt_compression', 'KHR_mesh_quantization'] : [])];
      const extra = required.filter((name) => !allowed.includes(name));
      if (extra.length) throw new Error(`the ${web ? 'web' : 'pack'} file would require ${extra.join(', ')}`);
      const widest = Math.max(0, ...root.listTextures().flatMap((texture) => texture.getSize() ?? [Infinity]));
      if (widest > maxTextureSize) throw new Error(`a texture is ${widest} px wide, above the ${maxTextureSize} px of "${tier}"`);
      return { data, before, after, externalTextures };
    },
  };
}

/** A failed run leaves any earlier file as it was. */
async function writeAtomically(file, data) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const part = `${file}.part`;
  try {
    await fsp.writeFile(part, data);
    await fsp.rename(part, file);
  } finally {
    await fsp.rm(part, { force: true });
  }
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  const shown = (file) => path.relative(ROOT, file) || '.';
  const allFiles = listMasters(opts.inDir);
  const files = opts.only ? allFiles.filter((file) => opts.only.has(file.replace(/\.glb$/i, ''))) : allFiles;
  if (!files.length) {
    console.log(`No sculpted masters (*.glb) in ${shown(opts.inDir)}${opts.only ? ' matching --only' : ''}, so there is nothing to compile.`);
    return;
  }

  const compiler = await createCompiler(opts);
  const masters = [];
  const rejected = [];
  for (const file of files) {
    const name = file.replace(/\.glb$/i, '');
    let reason = ASSET_NAME_RE.test(name) ? null : 'its name may hold only letters, digits, "_" and "-"';
    if (!reason) {
      try {
        const { document, generator } = await compiler.read(path.join(opts.inDir, file));
        reason = architecturalReason(document, name, generator);
        masters.push({ name, document });
      } catch (error) {
        reason = `it cannot be read (${error.message})`;
      }
    }
    if (reason) rejected.push(`  ${file}: ${reason}`);
  }
  if (rejected.length) {
    throw new Error(`Nothing was written. These files are not sculpted hero masters:\n${rejected.join('\n')}`);
  }

  // Compile everything first, so that one bad master cannot leave the tiers half updated.
  const outputs = [];
  const sharedTexturesOut = new Map();
  let embeddedTextureRefs = 0;
  let embeddedTextureTotalBytes = 0;
  for (const { name, document } of masters) {
    for (const tier of Object.keys(TIERS)) {
      const targets = [[path.join(opts.outDir, tier, `${name}.glb`), { web: true, withMeshopt: true, externalize: opts.externalizeTextures }]];
      if (opts.packDir) {
        targets.push([
          path.join(opts.packDir, 'models', 'assets', tier, `${name}.glb`),
          { web: false, withMeshopt: opts.packMeshopt, externalize: opts.externalizeTextures },
        ]);
      }
      for (const [file, format] of targets) {
        try {
          const compiled = await compiler.compile(document, tier, { ...format, assetName: name });
          const texRootDir = path.resolve(path.dirname(file), '..', 'textures');
          for (const extTex of compiled.externalTextures) {
            embeddedTextureRefs += 1;
            embeddedTextureTotalBytes += extTex.bytes.byteLength;
            const outTexFile = path.join(texRootDir, extTex.fileName);
            if (!sharedTexturesOut.has(outTexFile)) {
              sharedTexturesOut.set(outTexFile, extTex.bytes);
            }
          }
          outputs.push({ file, ...compiled });
        } catch (error) {
          throw new Error(`${name} (${tier}): ${error.message}`, { cause: error });
        }
      }
    }
  }
  for (const [texFile, texBytes] of sharedTexturesOut) {
    if (!opts.dryRun) await writeAtomically(texFile, texBytes);
  }
  for (const { file, data, before, after } of outputs) {
    if (!opts.dryRun) await writeAtomically(file, data);
    console.log(`${opts.dryRun ? '[dry run] ' : ''}${shown(file)}: ${after} of ${before} triangles, ${(data.byteLength / 1000).toFixed(1)} kB`);
  }
  if (opts.externalizeTextures) {
    let uniqueBytes = 0;
    for (const b of sharedTexturesOut.values()) uniqueBytes += b.byteLength;
    const strippedBytes = embeddedTextureTotalBytes - uniqueBytes;
    console.log(
      `${opts.dryRun ? '[dry run] ' : ''}Externalized ${embeddedTextureRefs} GLB texture slots into ${sharedTexturesOut.size} unique files `
      + `(${(uniqueBytes / 1_000_000).toFixed(2)} MB shared vs ${(embeddedTextureTotalBytes / 1_000_000).toFixed(2)} MB embedded; `
      + `stripped ${(strippedBytes / 1_000_000).toFixed(2)} MB of duplicates)`,
    );
  }
  if (opts.bakeImpostors) {
    const { runImpostorBaker } = await import('./bake-hemi-impostors.mjs');
    await runImpostorBaker({ only: opts.only ? [...opts.only] : undefined, dryRun: opts.dryRun });
  }
}

main().catch((error) => {
  console.error(`Hero asset compilation failed. ${error.message}`);
  process.exitCode = 1;
});
