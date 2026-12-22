#!/usr/bin/env node
/**
 * Writes the identity of the signed apps into `public/.well-known/`, so that links to mikdash.app open in the app.
 * The files in git hold zeros until this has run. Zeros match no app: links then open in the browser, and Google
 * sign-in comes back through `app.mikdash:/auth/callback`.
 *
 * Android: Play Console > Test and release > App integrity > App signing > "SHA-256 certificate fingerprint".
 *          For an APK that you signed yourself: keytool -list -v -keystore <file> -alias <alias>
 * Apple:   the ten-character Team ID in the developer account.
 *
 * Fingerprints and Team IDs are public. No key or password belongs here.
 *
 * Usage:
 *   node scripts/stamp-app-links.mjs --android AA:BB:...  [--android CC:DD:...]  [--apple-team ABCDE12345]
 *   MIKDASH_APP_SHA256=AA:BB:...,CC:DD:...  MIKDASH_APPLE_TEAM_ID=ABCDE12345  node scripts/stamp-app-links.mjs
 *   node scripts/stamp-app-links.mjs --check     (exit code 1 while the Android file still holds zeros)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = join(import.meta.dirname, '..');
const { appId } = JSON.parse(readFileSync(join(ROOT, 'native/version.json'), 'utf8'));
export const PLACEHOLDER_SHA256 = Array(32).fill('00').join(':');

/** Upper case with colons, as Android compares it. Accepts the plain 64 digits as well. */
export function normalizeFingerprint(raw) {
  const digits = raw.trim().replaceAll(':', '').toUpperCase();
  if (!/^[0-9A-F]{64}$/.test(digits)) throw new Error(`Not a SHA-256 fingerprint: ${raw}`);
  const value = digits.match(/../g).join(':');
  if (value === PLACEHOLDER_SHA256) throw new Error('The placeholder is not a fingerprint');
  return value;
}

export function assetLinks(fingerprints) {
  return `${JSON.stringify([{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: appId, sha256_cert_fingerprints: [...new Set(fingerprints.map(normalizeFingerprint))] },
  }], null, 2)}\n`;
}

function main(args) {
  const androidFile = join(ROOT, 'public/.well-known/assetlinks.json');
  const appleFile = join(ROOT, 'public/.well-known/apple-app-site-association');
  if (args.includes('--check')) {
    if (readFileSync(androidFile, 'utf8').includes(PLACEHOLDER_SHA256)) {
      console.error('public/.well-known/assetlinks.json still holds the placeholder fingerprint.');
      process.exitCode = 1;
    } else console.log('public/.well-known/assetlinks.json holds a real fingerprint.');
    return;
  }
  const valuesOf = (flag) => args.flatMap((arg, i) => (arg === flag && args[i + 1] ? [args[i + 1]] : []));
  const android = [...valuesOf('--android'), ...(process.env.MIKDASH_APP_SHA256 ?? '').split(',').filter((v) => v.trim())];
  const team = (valuesOf('--apple-team')[0] ?? process.env.MIKDASH_APPLE_TEAM_ID ?? '').trim();
  if (!android.length && !team) throw new Error('Give a fingerprint with --android, or a Team ID with --apple-team.');
  if (android.length) {
    writeFileSync(androidFile, assetLinks(android));
    console.log(`Wrote ${android.length} fingerprint(s) to public/.well-known/assetlinks.json`);
  }
  if (team) {
    if (!/^[A-Z0-9]{10}$/.test(team)) throw new Error(`Not a Team ID: ${team}`);
    const text = readFileSync(appleFile, 'utf8').replace(/"[A-Z0-9]{10}\.([\w.-]+)"/g, (_, id) => `"${team}.${id}"`);
    writeFileSync(appleFile, text);
    console.log('Wrote the Team ID to public/.well-known/apple-app-site-association');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
