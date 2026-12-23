#!/usr/bin/env node
/**
 * Puts the finished masonry of the Third Temple into `dist-native/`, so that a phone does not build it at the first start.
 *
 * Runs the worker of that same build (`assets/architectureWorker-*.js`), which is what the app itself would run, and
 * writes its answer to `data/third-house-arch-cache.bin` (format: `src/builders/architectureCache.ts`). The key in the file
 * names the built model chunk, so the app can never read the masonry of other code.
 *
 * Usage (after `vite build --mode native`):
 *   node scripts/bake-native-architecture.mjs [distDir]
 */
import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { gzipSync } from 'node:zlib';
import { ARCHITECTURE_FILE, packMasonry, unpackMasonry } from '../src/builders/architectureCache.ts';
import { AMAH } from '../src/data/dimensions.ts';
import { formatGeometryCacheKey, masonryKey } from '../src/engine/geometryWorkerPool.ts';

/** The one file in `assets/` whose name starts with `name`, without `.js`. */
function chunk(distDir, name) {
  const found = readdirSync(join(distDir, 'assets')).filter((file) => new RegExp(`^${name}-[\\w-]{8}\\.js$`).test(file));
  if (found.length !== 1) throw new Error(`expected one ${name}-*.js in ${distDir}/assets, found ${found.length}`);
  return found[0].slice(0, -3);
}

/** The key that the app in `distDir` asks for: as `builtChunk()` in templeArchitecture.ts, which stands in this chunk. */
export const nativeArchitectureKey = (distDir) => formatGeometryCacheKey(masonryKey(AMAH, chunk(distDir, 'temple-model')));

/** Runs a built worker as a browser would, and returns the message that it sends. */
function runWorker(file) {
  const browser = `const { parentPort } = require('node:worker_threads');
globalThis.self = globalThis;
self.close = () => {};
self.postMessage = (data, { transfer }) => parentPort.postMessage(data, transfer);
`;
  return new Promise((done, fail) => {
    const worker = new Worker(browser + readFileSync(file, 'utf8'), { eval: true });
    worker.once('message', done);
    worker.once('error', fail);
    worker.once('exit', () => fail(new Error('the masonry worker ended without an answer')));
  });
}

/** Asserts that two records hold the same objects, numbers and bytes. A field without a value counts as absent. */
export function assertSameMasonry(actual, expected) {
  const buffers = [[], []];
  const plain = (value, list) => {
    if (value instanceof ArrayBuffer) return list.push(Buffer.from(value));
    if (Array.isArray(value)) return value.map((item) => plain(item, list));
    if (value === null || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined).map(([name, item]) => [name, plain(item, list)]));
  };
  assert.deepStrictEqual(plain(actual, buffers[0]), plain(expected, buffers[1]));
  assert.ok(buffers[0].length > 0 && buffers[0].length === buffers[1].length);
  buffers[0].forEach((buffer, i) => assert.ok(buffer.equals(buffers[1][i]), `buffer ${i} differs`));
}

export async function bakeNativeArchitecture(distDir) {
  const key = nativeArchitectureKey(distDir);
  const masonry = await runWorker(join(distDir, 'assets', `${chunk(distDir, 'architectureWorker')}.js`));
  if (!masonry?.geometries?.length) throw new Error('the masonry worker made no record');
  const parts = packMasonry(key, masonry);
  const file = gzipSync(Buffer.concat(parts), { level: 9 });

  assertSameMasonry(await unpackMasonry(new Blob([file]).stream(), key), masonry);

  const path = join(distDir, ARCHITECTURE_FILE);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, file);
  return { key, bytes: file.length, unpacked: parts.reduce((sum, part) => sum + part.length, 0), buffers: parts.length - 2, geometries: masonry.geometries.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const distDir = resolve(process.argv[2] ?? join(import.meta.dirname, '..', 'dist-native'));
  const { key, bytes, unpacked, buffers, geometries } = await bakeNativeArchitecture(distDir);
  console.log(`${ARCHITECTURE_FILE}: ${geometries} geometries, ${buffers} buffers, ${(unpacked / 1e6).toFixed(1)} MB in ${(bytes / 1e6).toFixed(1)} MB, key ${key}`);
}
