#!/usr/bin/env node
/**
 * Compares `dist/offline-manifest.json` with the files that `vite build` wrote (zero-dependency Node ESM).
 *
 * The service worker and the classroom pack download what that list names, so it must be exact:
 *   - every entry is a file in `dist/` (a missing one is a 404, and the pack reports it as failed)
 *   - every file that the page can load is an entry, or is left out on purpose by a rule in `LEFT_OUT`
 *   - scripts, styles, fonts and WebAssembly are in both the desktop and the mobile list
 *
 * Usage (after `npm run build`):
 *   node scripts/check-dist.mjs [distDir]
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const MANIFEST = 'offline-manifest.json';

/** Files that are left out of the offline list on purpose. */
export const LEFT_OUT = [
  { pattern: /^wasm\/mikdash-blood\.wasm$/, why: 'optional experimental ?blood=1 WebAssembly kernel (lazy-loaded on demand)' },
  { pattern: /^data\/jerusalem-modern\//, why: 'streamed on-demand Full Modern Jerusalem spatial chunks (107 files, 3.7 MB)' },
  { pattern: /^assets\/(?:admin|translate|review)-[\w-]+\.(?:js|css)$/, why: 'staff pages need the network' },
  { pattern: /^assets\/visitorAnalytics-[\w-]+\.js$/, why: 'optional usage counters require a network connection' },
  { pattern: /^fonts\//, why: 'only the landing pages of the Worker use these' },
  { pattern: /\.map$/, why: 'source map' },
  { pattern: /^sw\.js$/, why: 'the browser stores the service worker itself' },
  { pattern: /^offline-manifest\.json$/, why: 'the list itself, stored by the service worker' },
  { pattern: /^\.well-known\//, why: 'only Android and Apple read it' },
  { pattern: /^textures\/[\w-]+\.ktx2$/, why: 'KTX2 duplicates textures listed as .webp' },
];

/** Everything in these folders is loaded by the page, whatever its extension. */
const RUNTIME_FOLDER = /^(?:assets|basis)\//;
const RUNTIME_FILE = /\.(?:m?js|wasm|css|woff2?|webp|ktx2|png|svg|mp3|glb|json|bin|webmanifest)$/i;
/** Code is the same for every device. Only textures and models have a smaller copy for phones. */
const SHARED_FILE = /\.(?:m?js|wasm|css|woff2?)$/i;

const isFile = (path) => existsSync(path) && statSync(path).isFile();

/** Returns the problems found in one build, and what was counted. An empty `problems` means the list is exact. */
export function checkDist(distDir) {
  const manifestPath = join(distDir, MANIFEST);
  if (!isFile(manifestPath)) return { problems: [`${manifestPath} does not exist. Run "npm run build" first.`], entries: 0, files: 0, leftOut: 0 };

  const problems = [];
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const lists = {};
  for (const name of ['assets', 'desktopAssets', 'mobileAssets']) {
    const list = manifest[name];
    if (!Array.isArray(list) || list.length === 0 || !list.every((entry) => typeof entry === 'string')) {
      problems.push(`${MANIFEST}: "${name}" must be a list of paths`);
      lists[name] = new Set();
      continue;
    }
    lists[name] = new Set(list);
    if (lists[name].size !== list.length) problems.push(`${MANIFEST}: "${name}" repeats an entry`);
  }
  if (typeof manifest.version !== 'string' || !manifest.version) problems.push(`${MANIFEST}: "version" is missing`);

  const listed = new Set(Object.values(lists).flatMap((list) => [...list]));
  const files = readdirSync(distDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(distDir, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
  const onDisk = new Set(files);

  // Compare whole names, so that `../x` and a different letter case also count as missing.
  for (const entry of [...listed].sort()) {
    if (!onDisk.has(entry === './' ? 'index.html' : entry)) problems.push(`listed, but not in the build: ${entry}`);
  }

  let leftOut = 0;
  for (const file of files) {
    if (!RUNTIME_FOLDER.test(file) && !RUNTIME_FILE.test(file)) continue;
    const rule = LEFT_OUT.find(({ pattern }) => pattern.test(file));
    if (rule) {
      leftOut++;
      if (listed.has(file)) problems.push(`listed, but must be left out (${rule.why}): ${file}`);
    } else if (!listed.has(file)) {
      problems.push(`in the build, but not listed: ${file}`);
    } else if (SHARED_FILE.test(file)) {
      for (const [name, list] of Object.entries(lists)) {
        if (!list.has(file)) problems.push(`missing from "${name}": ${file}`);
      }
    }
  }
  return { problems, entries: listed.size, files: files.length, leftOut };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const distDir = resolve(process.argv[2] ?? join(import.meta.dirname, '..', 'dist'));
  const { problems, entries, files, leftOut } = checkDist(distDir);
  if (problems.length) {
    console.error(`${MANIFEST} does not match the build (${problems.length}):`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exitCode = 1;
  } else {
    console.log(`${MANIFEST} matches the build: ${entries} entries exist, 0 runtime files unlisted (${files} files, ${leftOut} left out on purpose).`);
  }
}
