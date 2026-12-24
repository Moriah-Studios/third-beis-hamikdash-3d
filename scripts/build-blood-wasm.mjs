import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { verifyBlood } from '../experimental/blood/verify.mjs';

const cwd = fileURLToPath(new URL('../experimental/blood/', import.meta.url));
const blood = (...args) => execFileSync('blood', args, { cwd, stdio: 'inherit' });
const version = execFileSync('blood', ['--version'], { cwd, encoding: 'utf8' });
assert.match(version, /^blood 0\.0\.21\b/, 'Use the Blood 0.0.21 toolchain');
blood('check');
blood('lint');
blood('test');

// Keep the last known good binary in public until the new one passes the ABI checks.
const candidate = new URL('../experimental/blood/.blood/mikdash-blood.wasm', import.meta.url);
blood('build', '--target', 'wasm32-unknown-unknown', '--emit', 'cdylib',
  '--release', '--opt', '3', '-o', fileURLToPath(candidate));
const bytes = readFileSync(candidate);
await verifyBlood(bytes);
const target = new URL('../public/wasm/', import.meta.url);
mkdirSync(target, { recursive: true });
writeFileSync(new URL('mikdash-blood.wasm', target), bytes);
