#!/usr/bin/env node
/**
 * Checks `dist-native/`, the offline copy of the site that goes into the Android app (zero-dependency Node ESM).
 *
 *   - index.html and the legal pages have the Content-Security-Policy of `public/_headers`, adapted for the app
 *   - no file is there that only the website uses (service worker, staff pages, `.ktx2` copies, server headers)
 *   - both model tiers, the textures with their copies for phones, the audio and the city data are there
 *   - every file that index.html names exists, and the whole folder stays under the size limit
 *
 * Usage (after `vite build --mode native`):
 *   node scripts/check-dist-native.mjs [distDir]
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = join(import.meta.dirname, '..');
export const NATIVE_BUDGET_BYTES = 250 * 1000 * 1000;
export const NATIVE_API_ORIGIN = 'https://mikdash.app';

const FORBIDDEN = [
  { pattern: /(?:^|\/)sw\.js$/, why: 'an app has no service worker' },
  { pattern: /^(?:admin|translate)\.html$/, why: 'staff pages stay on the website' },
  { pattern: /^assets\/(?:admin|translate)-[\w-]+\.(?:js|css)$/, why: 'staff pages stay on the website' },
  { pattern: /\.ktx2$/, why: 'repeats a texture that is there as .webp' },
  { pattern: /(?:^|\/)_headers$/, why: 'only the web server reads it' },
  { pattern: /(?:^|\/)offline-manifest\.json$/, why: 'every file is already in the app' },
  { pattern: /\.map$/, why: 'source map' },
];
const REQUIRED = [
  'index.html', 'privacy.html', 'terms.html', 'license.txt', 'icons/icon.svg',
  'audio/voices/en/manifest.json', 'data/jerusalem-3d-buildings.bin',
];

/** Name -> value of each directive of a policy. */
function directives(policy) {
  return new Map(policy.split(';').map((part) => part.trim()).filter(Boolean).map((part) => {
    const [name, ...values] = part.split(/\s+/);
    return [name, values.join(' ')];
  }));
}

/** Compares the `<meta>` policy of a page with the header that the website sends. */
export function checkNativePolicy(html, headersText) {
  const problems = [];
  const tags = [...html.matchAll(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"/gi)];
  if (tags.length !== 1) return [`expected one Content-Security-Policy <meta>, found ${tags.length}`];
  const firstLoad = html.search(/<(?:script|link|style|img)\b/i);
  if (firstLoad !== -1 && firstLoad < tags[0].index) problems.push('the policy must come before the first script, style or link');
  const web = directives(/^\s*Content-Security-Policy:\s*(.+)$/m.exec(headersText)?.[1] ?? '');
  const app = directives(tags[0][1]);
  if (web.size === 0) problems.push('public/_headers has no Content-Security-Policy');
  if (app.has('frame-ancestors')) problems.push('frame-ancestors is not valid in a <meta> tag');
  for (const [name, value] of web) {
    if (name === 'frame-ancestors') continue;
    const expected = name === 'connect-src' ? `${value} ${NATIVE_API_ORIGIN}` : value;
    if (app.get(name) !== expected) problems.push(`${name} is "${app.get(name) ?? 'missing'}", expected "${expected}"`);
  }
  for (const name of app.keys()) if (!web.has(name)) problems.push(`${name} is not in public/_headers`);
  return problems;
}

/** Returns the problems found, the number of files and their size in bytes. An empty `problems` means the build is ready. */
export function checkDistNative(distDir, { root = ROOT, budget = NATIVE_BUDGET_BYTES } = {}) {
  if (!existsSync(join(distDir, 'index.html'))) {
    return { problems: [`${join(distDir, 'index.html')} does not exist. Run "npm run build:native" first.`], files: 0, bytes: 0 };
  }
  const problems = [];
  const sizes = new Map(readdirSync(distDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const path = join(entry.parentPath, entry.name);
      return [relative(distDir, path).split(sep).join('/'), statSync(path).size];
    }));

  for (const file of sizes.keys()) {
    const rule = FORBIDDEN.find(({ pattern }) => pattern.test(file));
    if (rule) problems.push(`must not be in the app (${rule.why}): ${file}`);
  }
  for (const file of REQUIRED) if (!sizes.get(file)) problems.push(`missing or empty: ${file}`);

  // Compare with the sources, so that a model or a texture that is added later cannot be forgotten.
  for (const folder of ['models/hd', 'models/lite', 'textures', 'audio', 'data', 'icons']) {
    const from = join(root, 'public', folder);
    for (const entry of readdirSync(from, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || entry.name.startsWith('.') || entry.name.endsWith('.ktx2')) continue;
      const file = `${folder}/${relative(from, join(entry.parentPath, entry.name)).split(sep).join('/')}`;
      if (!sizes.has(file)) problems.push(`missing: ${file}`);
    }
  }
  if (![...sizes.keys()].some((file) => /^textures\/.+-512\.webp$/.test(file))) problems.push('the small textures for phones are missing');

  const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
  for (const page of ['index.html', 'privacy.html', 'terms.html']) {
    if (!sizes.has(page)) continue;
    const html = readFileSync(join(distDir, page), 'utf8');
    for (const problem of checkNativePolicy(html, headers)) problems.push(`${page}: ${problem}`);
    for (const [, url] of html.matchAll(/\s(?:href|src)="([^"#?]+)/g)) {
      if (/^[a-z][\w+.-]*:/i.test(url)) continue;
      const file = url.replace(/^\.?\//, '') || 'index.html';
      if (!sizes.has(file)) problems.push(`${page} names a file that is not there: ${url}`);
    }
  }

  const bytes = [...sizes.values()].reduce((sum, size) => sum + size, 0);
  if (bytes >= budget) problems.push(`the app holds ${(bytes / 1e6).toFixed(1)} MB, the limit is ${(budget / 1e6).toFixed(0)} MB`);
  return { problems, files: sizes.size, bytes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const distDir = resolve(process.argv[2] ?? join(ROOT, 'dist-native'));
  const { problems, files, bytes } = checkDistNative(distDir);
  if (problems.length) {
    console.error(`dist-native is not ready for the app (${problems.length}):`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exitCode = 1;
  } else {
    console.log(`dist-native is ready: ${files} files, ${(bytes / 1e6).toFixed(1)} MB (limit ${NATIVE_BUDGET_BYTES / 1e6} MB), policy and legal pages in place.`);
  }
}
