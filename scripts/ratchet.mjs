#!/usr/bin/env node
/**
 * Monotonic Architecture Ratchet (zero-dependency Node ESM).
 *
 * Enforces downward-only ceilings on key architecture, rendering, and content
 * invariants recorded in `ratchet.json`.
 *
 * Usage:
 *   node scripts/ratchet.mjs            # verify current metrics <= ceilings
 *   node scripts/ratchet.mjs --lower    # lower ceilings where current < ceiling (never raises)
 *   node scripts/ratchet.mjs --json     # emit machine-readable JSON summary
 *   node scripts/ratchet.mjs --verbose  # print per-file breakdown for non-zero metrics
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const ROOT = resolve(import.meta.dirname, '..');
const RATCHET_PATH = join(ROOT, 'ratchet.json');

const { values: flags } = parseArgs({
  options: {
    lower: { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
    verbose: { type: 'boolean', default: false },
    help: { type: 'boolean', default: false },
  },
  strict: true,
});

if (flags.help) {
  console.log([
    'Usage: node scripts/ratchet.mjs [--lower] [--json] [--verbose]',
    '',
    '  --lower    Lower any ceiling in ratchet.json whose current count is strictly below ceiling.',
    '  --json     Print machine-readable JSON output.',
    '  --verbose  Include per-file match counts for non-zero metrics.',
  ].join('\n'));
  process.exit(0);
}

/** Recursively collect files matching allowed extensions, skipping binary/build dirs. */
function walkFiles(dir, extensions) {
  const results = [];
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, extensions));
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  results.sort();
  return results;
}

/** Count regex matches across a list of files and collect per-file hits. */
function countPattern(files, regex) {
  let total = 0;
  const byFile = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const matches = text.match(regex);
    if (matches && matches.length > 0) {
      total += matches.length;
      byFile.push({ file: relative(ROOT, file), count: matches.length });
    }
  }
  return { total, byFile };
}

/** Strip JS escape sequences (`\u2066`, `\x..`, `\n`, etc.) so escape letters aren't miscounted as Latin. */
function stripJsEscapes(str) {
  return str
    .replace(/\\u\{[0-9a-fA-F]+\}/g, '')
    .replace(/\\u[0-9a-fA-F]{4}/g, '')
    .replace(/\\x[0-9a-fA-F]{2}/g, '')
    .replace(/\\./g, '');
}

/** Remove `${...}` interpolation expressions from a template literal body. */
function stripTemplateInterpolations(str) {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    if (str[i] === '$' && str[i + 1] === '{') {
      let depth = 1;
      i += 2;
      while (i < str.length && depth > 0) {
        if (str[i] === '{') depth++;
        else if (str[i] === '}') depth--;
        i++;
      }
      i--;
    } else {
      out += str[i];
    }
  }
  return out;
}

/** Strip line and block comments without disturbing URLs inside strings. */
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/**
 * Count Latin `[A-Za-z]` letters inside Hebrew display strings of
 * `src/data/sourcesHe.ts` (all value literals in `works`, `refsHe`, `part(...)`, `texts`)
 * and `src/data/changelog.ts` (all `he: '...'` strings and `he: [...]` arrays).
 */
function countLatinInHebrewData() {
  let total = 0;
  const byFile = [];

  // 1. src/data/sourcesHe.ts
  const sourcesHePath = join(ROOT, 'src/data/sourcesHe.ts');
  const sourcesHeSrc = readFileSync(sourcesHePath, 'utf8');
  const worksStart = sourcesHeSrc.indexOf('const works:');
  const textsEnd = sourcesHeSrc.indexOf('\nfunction citationsHe(');
  if (worksStart === -1 || textsEnd === -1 || textsEnd <= worksStart) {
    throw new Error('Could not locate Hebrew catalog section in src/data/sourcesHe.ts');
  }
  const heCatalogBlock = stripComments(sourcesHeSrc.slice(worksStart, textsEnd));
  const strLiteralRe = /'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)"|`((?:\\.|[^`\\])*)`/g;
  let sourcesHeLatin = 0;
  let match;
  while ((match = strLiteralRe.exec(heCatalogBlock)) !== null) {
    // Skip object property keys (immediately followed by `:`)
    if (/^\s*:/.test(heCatalogBlock.slice(strLiteralRe.lastIndex))) continue;
    const isTemplate = match[3] !== undefined;
    const raw = match[1] ?? match[2] ?? match[3] ?? '';
    const cleaned = stripJsEscapes(isTemplate ? stripTemplateInterpolations(raw) : raw);
    const latin = cleaned.match(/[A-Za-z]/g);
    if (latin) sourcesHeLatin += latin.length;
  }
  if (sourcesHeLatin > 0) {
    total += sourcesHeLatin;
    byFile.push({ file: 'src/data/sourcesHe.ts', count: sourcesHeLatin });
  }

  // 2. src/data/changelog.ts
  const changelogPath = join(ROOT, 'src/data/changelog.ts');
  const changelogClean = stripComments(readFileSync(changelogPath, 'utf8'));
  let changelogLatin = 0;

  // 2a. `he: '...'` or `he: "..."`
  const heSingleRe = /\bhe\s*:\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)")/g;
  while ((match = heSingleRe.exec(changelogClean)) !== null) {
    const cleaned = stripJsEscapes(match[1] ?? match[2] ?? '');
    const latin = cleaned.match(/[A-Za-z]/g);
    if (latin) changelogLatin += latin.length;
  }

  // 2b. `he: [ ... ]`
  const heArrayRe = /\bhe\s*:\s*\[([\s\S]*?)\]/g;
  while ((match = heArrayRe.exec(changelogClean)) !== null) {
    const inner = match[1];
    const itemRe = /'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)"/g;
    let item;
    while ((item = itemRe.exec(inner)) !== null) {
      const cleaned = stripJsEscapes(item[1] ?? item[2] ?? '');
      const latin = cleaned.match(/[A-Za-z]/g);
      if (latin) changelogLatin += latin.length;
    }
  }
  if (changelogLatin > 0) {
    total += changelogLatin;
    byFile.push({ file: 'src/data/changelog.ts', count: changelogLatin });
  }

  return { total, byFile };
}

/**
 * Count raw `.subarray(` views passed into `new THREE.BufferAttribute(...)`,
 * excluding exact-sized copies such as `Uint16Array.from(buf.subarray(...))`.
 */
function countRawSubarrayInBufferAttr(files) {
  let total = 0;
  const byFile = [];
  const ctorRe = /new THREE\.BufferAttribute\(/g;
  const safeCopyWrapRe = /(?:Int|Uint|Float)\d+(?:Clamped)?Array\.from\(\s*[\w$.]+$/;
  for (const file of files) {
    const text = stripComments(readFileSync(file, 'utf8'));
    let count = 0;
    let m;
    while ((m = ctorRe.exec(text)) !== null) {
      const start = m.index + m[0].length;
      let i = start;
      let depth = 1;
      while (i < text.length && depth > 0) {
        if (text[i] === '(') depth++;
        else if (text[i] === ')') depth--;
        i++;
      }
      const args = text.slice(start, i - 1);
      const subRe = /\.subarray\(/g;
      let sm;
      while ((sm = subRe.exec(args)) !== null) {
        const prefix = args.slice(0, sm.index);
        if (!safeCopyWrapRe.test(prefix)) count++;
      }
    }
    if (count > 0) {
      total += count;
      byFile.push({ file: relative(ROOT, file), count });
    }
  }
  return { total, byFile };
}

/** Count `@keyframes` blocks in CSS files whose body animates `box-shadow`. */
function countBoxShadowKeyframes(cssFiles) {
  let total = 0;
  const byFile = [];
  const kfRe = /@keyframes\s+[\w-]+\s*\{/g;
  for (const file of cssFiles) {
    const text = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    let count = 0;
    let m;
    while ((m = kfRe.exec(text)) !== null) {
      const start = m.index + m[0].length;
      let i = start;
      let depth = 1;
      while (i < text.length && depth > 0) {
        if (text[i] === '{') depth++;
        else if (text[i] === '}') depth--;
        i++;
      }
      const body = text.slice(start, i - 1);
      if (/\bbox-shadow\s*:/i.test(body)) count++;
    }
    if (count > 0) {
      total += count;
      byFile.push({ file: relative(ROOT, file), count });
    }
  }
  return { total, byFile };
}

function countUntranslatedSourceSummaries() {
  const idxSrc = readFileSync(join(ROOT, 'src/data/sourcesIndex.ts'), 'utf8');
  const start = idxSrc.indexOf('const RAW_INDEX');
  const end = idxSrc.indexOf('\n]\n', start);
  const block = idxSrc.slice(start, end === -1 ? idxSrc.length : end);
  const ids = [...new Set([...block.matchAll(/^\s*\["([a-z0-9_]+)"/gm)].map((m) => m[1]))];
  let total = 0;
  const byFile = [];
  for (const lang of ['fr', 'ru', 'es']) {
    const relA = `src/data/locales/${lang}SourcesA.ts`;
    const relB = `src/data/locales/${lang}SourcesB.ts`;
    const txt = `${readFileSync(join(ROOT, relA), 'utf8')}\n${readFileSync(join(ROOT, relB), 'utf8')}`;
    const keys = new Set([...txt.matchAll(/^  '?([a-z0-9_]+)'?:\s*\{/gm)].map((m) => m[1]));
    const missing = ids.filter((id) => !keys.has(id)).length;
    if (missing > 0) {
      total += missing;
      byFile.push({ file: `src/data/locales/${lang}Sources{A,B}.ts`, count: missing });
    }
  }
  return { total, byFile };
}

function measureAll() {
  const srcFiles = walkFiles(join(ROOT, 'src'), ['.ts', '.tsx', '.js', '.mjs']);
  const builderFiles = walkFiles(join(ROOT, 'src/builders'), ['.ts', '.tsx', '.js', '.mjs']);
  const sculptedAssetFiles = [
    ...builderFiles.filter((f) => /\/sculpted[^/]*\.ts$/.test(f)),
    join(ROOT, 'src/engine/assetLibrary.ts'),
    join(ROOT, 'src/engine/indexedGeometry.ts'),
  ];
  const styleFiles = walkFiles(join(ROOT, 'src/styles'), ['.css']);
  const docFiles = walkFiles(join(ROOT, 'docs'), ['.md', '.txt']);
  const tslShadersFile = [join(ROOT, 'src/materials/tslShaders.ts')];

  return [
    {
      name: 'pointLightConstructors',
      description: 'new THREE.PointLight( sites in src/',
      ...countPattern(srcFiles, /new THREE\.PointLight\(/g),
    },
    {
      name: 'tslFallbackSites',
      description: 'defensive default tslFallback = true guards in src/materials/tslShaders.ts (0 runtime fallbacks)',
      ...countPattern(tslShadersFile, /tslFallback\s*=\s*true/g),
    },
    {
      name: 'rawShaderMaterials',
      description: 'new THREE.ShaderMaterial( sites in src/',
      ...countPattern(srcFiles, /new THREE\.ShaderMaterial\(/g),
    },
    {
      name: 'doubleSideMaterials',
      description: 'THREE.DoubleSide sites in src/',
      ...countPattern(srcFiles, /THREE\.DoubleSide/g),
    },
    {
      name: 'forbiddenReferences',
      description: 'forbidden external/non-Torah references in src/ & docs/',
      ...countPattern([...srcFiles, ...docFiles], /sefaria|septuagint|ulam_steps_10/gi),
    },
    {
      name: 'latinInHebrewData',
      description: 'Latin [A-Za-z] chars inside Hebrew fields of sourcesHe.ts & changelog.ts',
      ...countLatinInHebrewData(),
    },
    {
      name: 'tsIgnoreDirectives',
      description: '@ts-ignore / @ts-nocheck directives in src/',
      ...countPattern(srcFiles, /@ts-ignore|@ts-nocheck/g),
    },
    {
      name: 'toNonIndexedInBuilders',
      description: '.toNonIndexed( calls in src/builders/',
      ...countPattern(builderFiles, /\.toNonIndexed\(/g),
    },
    {
      name: 'toNonIndexedOnSculptedAssets',
      description: '.toNonIndexed( calls in sculpted asset loaders/geometry utilities',
      ...countPattern(sculptedAssetFiles, /\.toNonIndexed\(/g),
    },
    {
      name: 'rawSubarrayInBufferAttr',
      description: 'raw .subarray( views passed directly into new THREE.BufferAttribute( in src/ (excluding TypedArray.from copies)',
      ...countRawSubarrayInBufferAttr(srcFiles),
    },
    {
      name: 'infiniteBoxShadowKeyframes',
      description: '@keyframes blocks in src/styles/ that animate box-shadow',
      ...countBoxShadowKeyframes(styleFiles),
    },
    {
      name: 'untranslatedSourceSummaries',
      description: 'source entries falling back to English summary across fr/ru/es',
      ...countUntranslatedSourceSummaries(),
    },
  ];
}

function main() {
  const config = JSON.parse(readFileSync(RATCHET_PATH, 'utf8'));
  const ceilings = config.ceilings ?? {};
  const measured = measureAll();

  let anyFailed = false;
  let loweredCount = 0;
  let improvedCount = 0;
  let passedCount = 0;
  const rows = [];

  for (const m of measured) {
    if (typeof ceilings[m.name] !== 'number') {
      throw new Error(`Missing numeric ceiling for '${m.name}' in ratchet.json`);
    }
    const prevCeiling = ceilings[m.name];
    let ceiling = prevCeiling;
    const delta = m.total - prevCeiling;
    let status;

    if (m.total > prevCeiling) {
      anyFailed = true;
      status = `FAIL (+${delta})`;
    } else if (m.total < prevCeiling) {
      improvedCount++;
      if (flags.lower) {
        ceiling = m.total;
        ceilings[m.name] = m.total;
        loweredCount++;
        status = `LOWERED (${prevCeiling} -> ${m.total})`;
      } else {
        status = `IMPROVED (${delta})`;
      }
      passedCount++;
    } else {
      passedCount++;
      status = 'OK';
    }

    rows.push({
      name: m.name,
      current: m.total,
      ceiling,
      previousCeiling: prevCeiling,
      delta: m.total - ceiling,
      status,
      description: m.description,
      ...(flags.verbose ? { files: m.byFile } : {}),
    });
  }

  if (flags.lower && loweredCount > 0) {
    config.ceilings = ceilings;
    writeFileSync(RATCHET_PATH, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  }

  if (flags.json) {
    console.log(JSON.stringify({
      ok: !anyFailed,
      lowered: loweredCount,
      summary: {
        passed: passedCount,
        improved: improvedCount,
        failed: rows.length - passedCount,
      },
      metrics: rows,
    }, null, 2));
  } else {
    const col1 = Math.max('metric'.length, ...rows.map((r) => r.name.length));
    const col2 = Math.max('current'.length, ...rows.map((r) => String(r.current).length));
    const col3 = Math.max('ceiling'.length, ...rows.map((r) => String(r.ceiling).length));
    const col4 = Math.max('status'.length, ...rows.map((r) => r.status.length));

    const pad = (s, w, right = false) => (right ? String(s).padStart(w) : String(s).padEnd(w));
    const header = `${pad('metric', col1)} | ${pad('current', col2, true)} | ${pad('ceiling', col3, true)} | ${pad('status', col4)}`;
    const divider = `${'-'.repeat(col1)}-+-${'-'.repeat(col2)}-+-${'-'.repeat(col3)}-+-${'-'.repeat(col4)}`;

    console.log(header);
    console.log(divider);
    for (const r of rows) {
      console.log(`${pad(r.name, col1)} | ${pad(r.current, col2, true)} | ${pad(r.ceiling, col3, true)} | ${pad(r.status, col4)}`);
      if (flags.verbose && r.files && r.files.length > 0) {
        for (const f of r.files) {
          console.log(`  - ${f.file}: ${f.count}`);
        }
      }
    }

    if (flags.lower && loweredCount > 0) {
      console.log(`\nLowered ${loweredCount} ceiling(s) in ratchet.json.`);
    } else if (!flags.lower && improvedCount > 0) {
      console.log(`\nHint: ${improvedCount} metric(s) improved below ceiling. Run 'npm run ratchet -- --lower' to lock in the lower ceiling(s).`);
    }

    if (anyFailed) {
      console.error('\nRATCHET FAILED: One or more metrics exceeded their monotonic ceiling.');
    }
  }

  process.exitCode = anyFailed ? 1 : 0;
}

main();
