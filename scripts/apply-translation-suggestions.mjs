#!/usr/bin/env node
/**
 * Apply approved translation review suggestions to repository locale files.
 *
 * Usage:
 *   node scripts/apply-translation-suggestions.mjs --file path/to/suggestions.json
 *   node scripts/apply-translation-suggestions.mjs --file path/to/suggestions.json --write
 *
 * Defaults to safe dry-run mode (prints planned edits without modifying files).
 * Accepts either a single patch (`{ lang, items }`) or a batch export (`{ batches: [...] }`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const ROOT = path.resolve(import.meta.dirname, '..');

const { values: flags } = parseArgs({
  options: {
    file: { type: 'string' },
    write: { type: 'boolean', default: false },
    'approved-only': { type: 'boolean', default: false },
    help: { type: 'boolean', default: false },
  },
  strict: true,
});

if (flags.help || !flags.file) {
  console.log([
    'Usage: node scripts/apply-translation-suggestions.mjs --file <path.json> [--approved-only] [--write]',
    '',
    '  --file <path>      Path to exported JSON patch ({ lang, items } or { batches: [...] })',
    '  --approved-only    Skip pending/rejected batches and apply only approved items in partial batches',
    '  --write            Write validated changes to src/data/locales/{yi,fr,ru,es}.ts (default: dry-run)',
  ].join('\n'));
  process.exit(flags.help ? 0 : 1);
}

const fromCodes = (...codes) => String.fromCharCode(...codes);
const FORBIDDEN_PATTERNS = [
  new RegExp(fromCodes(115, 101, 102, 97, 114, 105, 97), 'i'),
  new RegExp(fromCodes(115, 101, 112, 116, 117, 97, 103, 105, 110, 116), 'i'),
  /(?:10|ten)[\s-]+steps?[^.!?]{0,24}\bulam\b/i,
  new RegExp(fromCodes(117, 108, 97, 109, 95, 115, 116, 101, 112, 115, 95, 49, 48), 'i'),
  new RegExp(fromCodes(109, 105, 107, 100, 97, 115, 104, 46, 102, 97, 114, 98, 114, 101, 110, 103, 46, 111, 114, 103), 'i'),
  new RegExp(fromCodes(111, 114, 103, 46, 102, 97, 114, 98, 114, 101, 110, 103, 46, 109, 105, 107, 100, 97, 115, 104), 'i'),
  /\u05d4\u05ea\u05e8\u05d2\u05d5\u05dd\s+\u05d4\u05d9\u05d5\u05d5\u05e0\u05d9|\u05ea\u05e8\u05d2\u05d5\u05dd\s+\u05d4\u05e9\u05d1\u05e2\u05d9\u05dd/,
  /(?:\u05e2\u05e9\u05e8|\u05e2\u05e9\u05e8\u05ea)\s+(?:\u05de\u05e2\u05dc\u05d5\u05ea|\u05de\u05d3\u05e8\u05d2\u05d5\u05ea)\s+(?:\u05d4?\u05d0\u05d5\u05dc\u05dd|\u05e9\u05dc\s+\u05d4\u05d0\u05d5\u05dc\u05dd)/,
];
const NON_REVERENT_HE_RE = /\u05de\u05d9\u05d4\u05d5\u05d4|\u05d0\u05dc\u05d5\u05d4|\u05d0\u05dc\u05d4\u05d9\u05dd|\u05dc\u05d0\u05d3\u05e0\u05d9\u05e0\u05d5|\u05d0\u05dc\u05e7(?!\u05e0\u05d4)/;
const NON_REVERENT_YI_RE = new RegExp(
  `${NON_REVERENT_HE_RE.source}|(?<![\\u05d0-\\u05ea])\\u05d2\\u05d0\\u05b8?\\u05d8\\u05e1?(?![\\u05d0-\\u05ea])`,
);
const NON_REVERENT_EN_RE = new RegExp(`\\b${fromCodes(71, 111, 100)}\\b`);
const NON_REVERENT_FR_RE = new RegExp(`\\b${fromCodes(68, 105, 101, 117)}\\b`, 'i');
const NON_REVERENT_ES_RE = new RegExp(`\\b${fromCodes(68, 105, 111, 115)}\\b`, 'i');
const NON_REVERENT_RU_RE = new RegExp(
  `(?<![\\u0410-\\u042f\\u0430-\\u044f\\u0401\\u0451])${fromCodes(0x0411, 0x043e, 0x0433)}(?:\\u0430|\\u0443|\\u043e\\u043c|\\u0435)?(?![\\u0410-\\u042f\\u0430-\\u044f\\u0401\\u0451])`,
  'iu',
);

const placeholders = (text) => (text.match(/\{\d+\}/g) ?? []).slice().sort();

function validateItem(lang, item, repoEnglishText = '', liveText = '') {
  const errors = [];
  const suggested = String(item.suggestedText ?? '').replace(/\r\n?/g, '\n').trim();
  const current = String(item.currentText ?? '').replace(/\r\n?/g, '\n').trim();
  // Never trust client-supplied englishText alone: prefer repo-sourced English, then live file text.
  const ref = String(repoEnglishText || liveText || item.englishText || current).replace(/\r\n?/g, '\n').trim();
  if (!suggested) errors.push('empty');
  if (suggested.length > 4000) errors.push('too_long');
  if (suggested && suggested === current) errors.push('unchanged');
  const exp = placeholders(ref);
  const act = placeholders(suggested);
  if (exp.length !== act.length || exp.some((tok, i) => tok !== act[i])) {
    errors.push(`placeholder_mismatch(expected=${exp.join(',') || 'none'},got=${act.join(',') || 'none'})`);
  }
  if ((lang === 'he' || lang === 'yi') && /[A-Za-z]/.test(suggested)) errors.push('hebrew_contains_latin');
  const divineRe = lang === 'he'
    ? NON_REVERENT_HE_RE
    : lang === 'yi'
      ? NON_REVERENT_YI_RE
      : lang === 'fr'
        ? NON_REVERENT_FR_RE
        : lang === 'es'
          ? NON_REVERENT_ES_RE
          : lang === 'ru'
            ? NON_REVERENT_RU_RE
            : NON_REVERENT_EN_RE;
  if (divineRe.test(suggested)) errors.push('non_reverent_divine_name');
  if (FORBIDDEN_PATTERNS.some((re) => re.test(suggested))) errors.push('forbidden_reference');
  return errors;
}

const escapeRe = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const quoteSingle = (str) => `'${str.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;

function unescapeJsString(raw) {
  return raw.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)/g, (_, esc) => {
    if (esc === 'n') return '\n';
    if (esc === 'r') return '\r';
    if (esc === 't') return '\t';
    if (esc === '\\') return '\\';
    if (esc === "'") return "'";
    if (esc === '"') return '"';
    if (esc.startsWith('u{')) return String.fromCodePoint(Number.parseInt(esc.slice(2, -1), 16));
    if (esc.startsWith('u') && esc.length === 5) return String.fromCharCode(Number.parseInt(esc.slice(1), 16));
    if (esc.startsWith('x') && esc.length === 3) return String.fromCharCode(Number.parseInt(esc.slice(1), 16));
    return esc;
  });
}

function normalizeText(value) {
  return String(value ?? '').replace(/\r\n?/g, '\n').trim();
}

/** Load canonical English reference strings directly from repository source files (zero-dependency). */
function loadRepoEnglishLookup() {
  const map = new Map();
  const i18nSrc = fs.readFileSync(path.join(ROOT, 'src/data/i18n.ts'), 'utf8');
  // Pair entries like `key: ['English text', 'טקסט עברי']`
  const pairRe = /(?:^|[\s,{])([A-Za-z_][A-Za-z0-9_]*)\s*:\s*\[\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)")\s*,\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)")/g;
  let m;
  while ((m = pairRe.exec(i18nSrc)) !== null) {
    const key = m[1];
    const enVal = unescapeJsString(m[2] ?? m[3] ?? '');
    if (!map.has(`messages:${key}`)) map.set(`messages:${key}`, enVal);
    if (!map.has(`sourceCategories:${key}`)) map.set(`sourceCategories:${key}`, enVal);
  }
  const catBlock = findObjectBlock(i18nSrc, 'SOURCE_CATEGORY_LABELS');
  if (catBlock) {
    const body = i18nSrc.slice(catBlock.start, catBlock.end + 1);
    const catRe = /([A-Za-z_][A-Za-z0-9_]*)\s*:\s*\[\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)")/g;
    while ((m = catRe.exec(body)) !== null) {
      map.set(`sourceCategories:${m[1]}`, unescapeJsString(m[2] ?? m[3] ?? ''));
    }
  }
  return map;
}

/** Find matching closing brace index for `{` at `openIdx`, skipping string literals and comments. */
function findMatchingDelim(src, openIdx, openCh, closeCh) {
  let depth = 0;
  let quote = null;
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++;
      i++;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === openCh) depth++;
    else if (ch === closeCh) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function findObjectBlock(src, propName, fromIdx = 0) {
  const re = new RegExp(`(?:^|[^A-Za-z0-9_])${escapeRe(propName)}\\s*:\\s*\\{`, 'm');
  const slice = src.slice(fromIdx);
  const match = re.exec(slice);
  if (!match) return null;
  const braceIdx = fromIdx + match.index + match[0].length - 1;
  const endIdx = findMatchingDelim(src, braceIdx, '{', '}');
  if (endIdx === -1) return null;
  return { start: braceIdx, end: endIdx };
}

function findArrayBlock(src, propName, fromIdx = 0) {
  const re = new RegExp(`(?:^|[^A-Za-z0-9_])${escapeRe(propName)}\\s*:\\s*\\[`, 'm');
  const slice = src.slice(fromIdx);
  const match = re.exec(slice);
  if (!match) return null;
  const bracketIdx = fromIdx + match.index + match[0].length - 1;
  const endIdx = findMatchingDelim(src, bracketIdx, '[', ']');
  if (endIdx === -1) return null;
  return { start: bracketIdx, end: endIdx };
}

function readStringProperty(src, block, propKey) {
  const body = src.slice(block.start, block.end + 1);
  const keyPat = `(?:${escapeRe(propKey)}|'${escapeRe(propKey)}'|\"${escapeRe(propKey)}\")`;
  const propRe = new RegExp(`(^|\\n)([ \\t]*${keyPat}\\s*:\\s*)(?:'((?:\\\\.|[^'\\\\])*)'|"((?:\\\\.|[^"\\\\])*)")`);
  const match = propRe.exec(body);
  if (!match) return null;
  const absStart = block.start + match.index + match[1].length + match[2].length;
  const rawInner = match[3] ?? match[4] ?? '';
  const rawValLen = rawInner.length + 2;
  return { absStart, rawValLen, value: unescapeJsString(rawInner) };
}

function replaceStringProperty(src, block, propKey, newValue, expectedCurrentText = '') {
  const found = readStringProperty(src, block, propKey);
  if (!found) return { updated: false, conflict: false, liveValue: '', src };
  const expectedNorm = normalizeText(expectedCurrentText);
  const liveNorm = normalizeText(found.value);
  if (expectedNorm && liveNorm !== expectedNorm) {
    return { updated: false, conflict: true, liveValue: found.value, src };
  }
  const nextSrc = src.slice(0, found.absStart) + quoteSingle(newValue) + src.slice(found.absStart + found.rawValLen);
  return { updated: true, conflict: false, liveValue: found.value, src: nextSrc };
}

function replaceArrayElement(src, arrayBlock, index, newValue, expectedCurrentText = '') {
  const body = src.slice(arrayBlock.start + 1, arrayBlock.end);
  const items = [];
  let quote = null;
  let itemStart = -1;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) {
        const rawInner = body.slice(itemStart + 1, i);
        items.push({ start: arrayBlock.start + 1 + itemStart, end: arrayBlock.start + 1 + i + 1, value: unescapeJsString(rawInner) });
        quote = null;
        itemStart = -1;
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      itemStart = i;
    }
  }
  if (index < 0 || index >= items.length) return { updated: false, conflict: false, liveValue: '', src };
  const target = items[index];
  const expectedNorm = normalizeText(expectedCurrentText);
  const liveNorm = normalizeText(target.value);
  if (expectedNorm && liveNorm !== expectedNorm) {
    return { updated: false, conflict: true, liveValue: target.value, src };
  }
  const nextSrc = src.slice(0, target.start) + quoteSingle(newValue) + src.slice(target.end);
  return { updated: true, conflict: false, liveValue: target.value, src: nextSrc };
}

function parseShittahOptionIndices() {
  const map = new Map();
  const src = fs.readFileSync(path.join(ROOT, 'src/data/shittos.ts'), 'utf8');
  const start = src.indexOf('export const SHITTAH_CONTROLS');
  if (start === -1) return map;
  const tail = src.slice(start);
  const entryRe = /\bkey:\s*'([^']+)'[\s\S]*?\bvalues:\s*\[([^\]]+)\]/g;
  let m;
  while ((m = entryRe.exec(tail)) !== null) {
    const key = m[1];
    const values = m[2].split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
    map.set(key, values);
  }
  return map;
}

function manualTargetFor(lang, section) {
  if (section === 'sources') return lang === 'he' ? 'src/data/sourcesHe.ts' : 'src/data/sources.ts';
  if (section === 'pois' || section === 'chapters') return lang === 'he' ? 'src/data/i18n.ts' : 'src/data/dimensions.ts';
  if (section === 'messages' || section === 'sourceCategories') return 'src/data/i18n.ts';
  if (section === 'eras') return 'src/data/eras.ts';
  if (section === 'shittahZones' || section === 'shittahPresets' || section === 'shittahControls') return 'src/data/shittos.ts';
  if (section === 'stories') return 'src/data/stories*.ts';
  if (section === 'festivals') return 'src/data/events.ts';
  if (section === 'guidedTours') return 'src/data/guidedTours.ts';
  if (section === 'playthroughs') return 'src/data/grandeur.ts';
  if (section === 'korbanos') return 'src/data/korbanos.ts';
  if (section === 'inApp') return 'in-app highlighted text (locate source file from note context)';
  return 'src/data/';
}

function applyToLocaleFile(src, item, optionIndices, validateFn = null) {
  const { section, key, suggestedText, currentText } = item;
  const exportIdx = src.indexOf('export const LOCALE_');
  const baseIdx = exportIdx === -1 ? 0 : exportIdx;
  const applyProp = (block, propKey) => {
    const found = readStringProperty(src, block, propKey);
    if (!found) return { updated: false, conflict: false, liveValue: '', errors: [], src };
    if (validateFn) {
      const errors = validateFn(found.value);
      if (errors.length > 0) return { updated: false, conflict: false, liveValue: found.value, errors, src };
    }
    const res = replaceStringProperty(src, block, propKey, suggestedText, currentText);
    return { ...res, errors: [] };
  };

  if (['messages', 'sourceCategories', 'stories', 'festivals', 'guidedTours', 'korbanos'].includes(section)) {
    const block = findObjectBlock(src, section, baseIdx);
    if (!block) return { updated: false, conflict: false, liveValue: '', errors: [], src };
    return applyProp(block, key);
  }

  if (section === 'eras' || section === 'shittahZones' || section === 'shittahPresets' || section === 'playthroughs') {
    const dot = key.lastIndexOf('.');
    if (dot === -1) return { updated: false, conflict: false, liveValue: '', errors: [], src };
    const id = key.slice(0, dot);
    const field = key.slice(dot + 1);
    const secBlock = findObjectBlock(src, section, baseIdx);
    if (!secBlock) return { updated: false, conflict: false, liveValue: '', errors: [], src };
    const itemBlock = findObjectBlock(src, id, secBlock.start + 1);
    if (!itemBlock || itemBlock.end > secBlock.end) return { updated: false, conflict: false, liveValue: '', errors: [], src };
    return applyProp(itemBlock, field);
  }

  if (section === 'shittahControls') {
    const secBlock = findObjectBlock(src, 'shittahControls', baseIdx);
    if (!secBlock) return { updated: false, conflict: false, liveValue: '', errors: [], src };
    if (key.endsWith('.title')) {
      const controlKey = key.slice(0, -'.title'.length);
      const ctrlBlock = findObjectBlock(src, controlKey, secBlock.start + 1);
      if (!ctrlBlock || ctrlBlock.end > secBlock.end) return { updated: false, conflict: false, liveValue: '', errors: [], src };
      return applyProp(ctrlBlock, 'title');
    }
    const optMarker = '.option.';
    const idx = key.indexOf(optMarker);
    if (idx !== -1) {
      const controlKey = key.slice(0, idx);
      const valueKey = key.slice(idx + optMarker.length);
      const ctrlBlock = findObjectBlock(src, controlKey, secBlock.start + 1);
      if (!ctrlBlock || ctrlBlock.end > secBlock.end) return { updated: false, conflict: false, liveValue: '', errors: [], src };
      const objOpts = findObjectBlock(src, 'options', ctrlBlock.start + 1);
      if (objOpts && objOpts.end <= ctrlBlock.end) {
        return applyProp(objOpts, valueKey);
      }
      const arrOpts = findArrayBlock(src, 'options', ctrlBlock.start + 1);
      if (arrOpts && arrOpts.end <= ctrlBlock.end) {
        const vals = optionIndices.get(controlKey) ?? [];
        const optIdx = vals.indexOf(valueKey);
        if (optIdx !== -1) {
          const probe = replaceArrayElement(src, arrOpts, optIdx, suggestedText, currentText);
          if (validateFn && probe.liveValue) {
            const errors = validateFn(probe.liveValue);
            if (errors.length > 0) return { updated: false, conflict: false, liveValue: probe.liveValue, errors, src };
          }
          return { ...probe, errors: [] };
        }
      }
    }
  }

  return { updated: false, conflict: false, liveValue: '', errors: [], src };
}

function main() {
  const raw = fs.readFileSync(path.resolve(flags.file), 'utf8');
  const parsed = JSON.parse(raw);
  const batches = Array.isArray(parsed.batches)
    ? parsed.batches
    : [{ lang: parsed.lang, items: Array.isArray(parsed.items) ? parsed.items : [] }];

  const optionIndices = parseShittahOptionIndices();
  const repoEnglish = loadRepoEnglishLookup();
  const localeSources = new Map();
  const dirtyLocales = new Set();

  let applied = 0;
  let invalid = 0;
  let manual = 0;
  let conflicts = 0;
  let skippedUnapproved = 0;

  for (const batch of batches) {
    if (flags['approved-only'] && Array.isArray(parsed.batches)) {
      const status = batch.approvalStatus;
      if (status === 'pending' || status === 'rejected' || !status) {
        skippedUnapproved += Array.isArray(batch.items) ? batch.items.length : 0;
        continue;
      }
    }
    const lang = batch.lang;
    const items = Array.isArray(batch.items) ? batch.items : [];
    const itemDecisions = batch.decision?.itemDecisions && typeof batch.decision.itemDecisions === 'object'
      ? batch.decision.itemDecisions
      : null;
    for (const item of items) {
      if (flags['approved-only'] && batch.approvalStatus === 'partial') {
        if (itemDecisions?.[`${item.section}:${item.key}`] !== 'approved') {
          skippedUnapproved++;
          continue;
        }
      }
      const repoEn = repoEnglish.get(`${item.section}:${item.key}`) ?? '';
      if (lang === 'yi' || lang === 'fr' || lang === 'ru' || lang === 'es') {
        if (!localeSources.has(lang)) {
          localeSources.set(lang, fs.readFileSync(path.join(ROOT, `src/data/locales/${lang}.ts`), 'utf8'));
        }
        const cur = localeSources.get(lang);
        const res = applyToLocaleFile(cur, item, optionIndices, (liveValue) => validateItem(lang, item, repoEn, liveValue));
        if (res.errors.length > 0) {
          invalid++;
          console.log(`INVALID [${lang}] ${item.section}:${item.key} -> ${res.errors.join(', ')}`);
          continue;
        }
        if (res.conflict) {
          conflicts++;
          console.log(`CONFLICT [${lang}] ${item.section}:${item.key} (live text changed since review)`);
          continue;
        }
        if (res.updated) {
          localeSources.set(lang, res.src);
          dirtyLocales.add(lang);
          applied++;
          console.log(`${flags.write ? 'UPDATED' : 'WOULD UPDATE'} [${lang}] ${item.section}:${item.key}`);
        } else {
          const errs = validateItem(lang, item, repoEn);
          if (errs.length > 0) {
            invalid++;
            console.log(`INVALID [${lang}] ${item.section}:${item.key} -> ${errs.join(', ')}`);
          } else {
            manual++;
            console.log(`MANUAL [${lang}] ${item.section}:${item.key} -> src/data/locales/${lang}.ts`);
          }
        }
      } else {
        const errs = validateItem(lang, item, repoEn);
        if (errs.length > 0) {
          invalid++;
          console.log(`INVALID [${lang}] ${item.section}:${item.key} -> ${errs.join(', ')}`);
        } else {
          manual++;
          console.log(`MANUAL [${lang}] ${item.section}:${item.key} -> ${manualTargetFor(lang, item.section)}`);
        }
      }
    }
  }

  if (flags.write) {
    for (const lang of dirtyLocales) {
      const target = path.join(ROOT, `src/data/locales/${lang}.ts`);
      fs.writeFileSync(target, localeSources.get(lang), 'utf8');
      console.log(`Wrote ${path.relative(ROOT, target)}`);
    }
  }

  console.log(`\nSummary (${flags.write ? 'write' : 'dry-run'}): applied=${applied}, manual=${manual}, conflicts=${conflicts}, skipped=${skippedUnapproved}, invalid=${invalid}`);
  if (invalid > 0) process.exitCode = 1;
}

main();
