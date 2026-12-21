#!/usr/bin/env node
/**
 * Download official MakeHuman / MPFB2 CC0 1.0 Universal anatomical human base assets
 * into `<tmpdir>/mh-cc0/` or `MH_CC0_DIR` (kept outside git to keep repository clones lean).
 *
 * License: CC0 1.0 Universal (Public Domain Dedication) — MakeHuman Team, Sept 2020.
 * https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.assets.md
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const CACHE_DIR = process.env.MH_CC0_DIR || path.join(os.tmpdir(), 'mh-cc0');

const MPFB_COMMIT = '30c159e4632ce72a6c0c6ec9650987cf432608cc';
const MH_COMMIT = 'a8bc2d54ff0ac92e78ff71431b1023eda42bf482';
const MPFB_BASE = `https://raw.githubusercontent.com/makehumancommunity/mpfb2/${MPFB_COMMIT}/src/mpfb/data`;
const MH_BASE = `https://raw.githubusercontent.com/makehumancommunity/makehuman/${MH_COMMIT}/makehuman/data`;

const ASSETS = [
  { rel: 'base.obj', url: `${MPFB_BASE}/3dobjs/base.obj`, sha256: '8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c' },
  { rel: 'basemesh_vertex_groups.json', url: `${MPFB_BASE}/mesh_metadata/basemesh_vertex_groups.json`, sha256: '8cb1417bc55ae5ec8aa99f90734e81ed5fbb556511ff6a2c00e0534b70911444' },
  { rel: 'rig.game_engine.json', url: `${MPFB_BASE}/rigs/standard/rig.game_engine.json`, sha256: 'b324ddb4b707721c19630bfadb87c3e3b38eed3b6e4590bb3cead43ea918f799' },
  { rel: 'weights.game_engine.json', url: `${MPFB_BASE}/rigs/standard/weights.game_engine.json`, sha256: '9f4a773e74ce5ba08415b4f30070338e9f75bae5971b5075b10cd6b9caa58473' },
  { rel: 'target_male_young.target', url: `${MPFB_BASE}/targets/macrodetails/caucasian-male-young.target.gz`, gunzip: true, sha256: '1992d3108f521efd3f362bd2a84f1e3913893ffee02e041aa560a44cda8d724a' },
  { rel: 'target_male_old.target', url: `${MPFB_BASE}/targets/macrodetails/caucasian-male-old.target.gz`, gunzip: true, sha256: '88f79ed118401486c6cb718f87a4c6c19f602931c43e7ec81ba1f0bce0a9637b' },
  { rel: 'target_female_young.target', url: `${MPFB_BASE}/targets/macrodetails/caucasian-female-young.target.gz`, gunzip: true, sha256: 'efdb17514632b2b3f549bf0095cb965a25023ac303d0d6a02a7f7e25dee6c62e' },
  { rel: 'target_male_child.target', url: `${MPFB_BASE}/targets/macrodetails/caucasian-male-child.target.gz`, gunzip: true, sha256: '76f01fd4d526295f1840919e2f120c6a7453032c1c10cf9dd94727678e0fde7b' },
  { rel: 'target_african_male_young.target', url: `${MPFB_BASE}/targets/macrodetails/african-male-young.target.gz`, gunzip: true, sha256: '781b77b6095c91422bca011c0c97eb141825db7ccd4c4fdacf111586510982c3' },
  { rel: 'eye_high.obj', url: `${MH_BASE}/eyes/high-poly/high-poly.obj`, sha256: 'da2493215b708a344c33dc72f2a9a5b8fa985dcc5a70ad3b208995cf871da8e1' },
  { rel: 'brown_eye.png', url: `${MH_BASE}/eyes/materials/brown_eye.png`, sha256: '4659691c7295ad6206c78b003e5fd0e5f91dcd53032fa914a229bb48cabe424b' },
  { rel: 'eye_left_closure.target', url: `${MH_BASE}/targets/expression/units/caucasian/eye-left-closure.target`, sha256: 'e38cb77fd888de3d0d944efe6f3511bf3ca4076b0397fa7c840d8368f08205c2' },
  { rel: 'eye_right_closure.target', url: `${MH_BASE}/targets/expression/units/caucasian/eye-right-closure.target`, sha256: '58faf2c199272bfd87478ea122cdaa4b4b8669505be0d75f777c5471527b2b15' },
  { rel: 'target_nose_hump.target', url: `${MPFB_BASE}/targets/nose/nose-hump-incr.target.gz`, gunzip: true, sha256: '78fd8fb31d970a26002dd5eef7f8388fb42efd041763e748093c53a5761fdb51' },
  { rel: 'target_nose_wide.target', url: `${MPFB_BASE}/targets/nose/nose-nostrils-width-incr.target.gz`, gunzip: true, sha256: '5922a4153ba817742c8301c2ff513263ad1eaf7f237e74686d29e5920cd43b93' },
  { rel: 'target_cheek_l_high.target', url: `${MPFB_BASE}/targets/cheek/l-cheek-bones-incr.target.gz`, gunzip: true, sha256: '4bd984033bf66e8eb4f3cfd34c8b31cfd156ae71eac7b7d820f70623b91571e7' },
  { rel: 'target_cheek_r_high.target', url: `${MPFB_BASE}/targets/cheek/r-cheek-bones-incr.target.gz`, gunzip: true, sha256: '61f97ecef141ee40c0143c326a11dedc2e6852e8f05fd6afe2139fb5bcfbe3df' },
  { rel: 'target_chin_prom.target', url: `${MPFB_BASE}/targets/chin/chin-prominent-incr.target.gz`, gunzip: true, sha256: '1828d6a9db3f0596a325e9cf91a2e9c679a2b8be1aca48a98546522b898582a3' },
  { rel: 'target_head_oval.target', url: `${MPFB_BASE}/targets/head/head-oval.target.gz`, gunzip: true, sha256: '0a722d5c5ff16a7ce6d95f45e67f27ad28e76ad1d4296006434f301e2be2d0ad' },
  { rel: 'target_head_round.target', url: `${MPFB_BASE}/targets/head/head-round.target.gz`, gunzip: true, sha256: '515378f597462cf281e836a6122f12c8c401f5394fba38a2e1a3f6c361361344' },
  { rel: 'target_african_male_old.target', url: `${MPFB_BASE}/targets/macrodetails/african-male-old.target.gz`, gunzip: true, sha256: 'a04f7200c944b4bfbf1b0dc8a4f74f7c51f471015c6e4058c744549b2a672280' },
  { rel: 'target_african_female_young.target', url: `${MPFB_BASE}/targets/macrodetails/african-female-young.target.gz`, gunzip: true, sha256: '4a69b868dc48ca1bff09850f631c5c6a3ae6c16a954f2b43f02a97b8ce268789' },
];

function sha256Hex(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

async function fetchAsset(item) {
  const dest = path.join(CACHE_DIR, item.rel);
  try {
    const cached = await fs.readFile(dest);
    if (cached.byteLength > 0 && sha256Hex(cached) === item.sha256) {
      return { rel: item.rel, bytes: cached.byteLength, cached: true };
    }
    console.warn(`  STALE  ${item.rel}: cached SHA-256 mismatch, re-fetching...`);
  } catch {
    // download below
  }
  const res = await fetch(item.url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${item.url}`);
  let buf = Buffer.from(await res.arrayBuffer());
  if (item.gunzip) buf = zlib.gunzipSync(buf);
  const actual = sha256Hex(buf);
  if (actual !== item.sha256) {
    throw new Error(`SHA-256 mismatch for ${item.rel}: expected ${item.sha256}, got ${actual}`);
  }
  await fs.writeFile(dest, buf);
  return { rel: item.rel, bytes: buf.byteLength, cached: false };
}

async function main() {
  await fs.mkdir(CACHE_DIR, { recursive: true });
  const results = await Promise.all(ASSETS.map(fetchAsset));
  for (const r of results) {
    console.log(`  ${r.cached ? 'CACHED' : 'FETCH '} ${r.rel.padEnd(34)} ${(r.bytes / 1024).toFixed(1)} kB`);
  }

  // Verify vertex count & weights consistency
  const objText = await fs.readFile(path.join(CACHE_DIR, 'base.obj'), 'utf8');
  let vCount = 0;
  let vtCount = 0;
  let fCount = 0;
  for (const line of objText.split('\n')) {
    if (line.startsWith('v ')) vCount++;
    else if (line.startsWith('vt ')) vtCount++;
    else if (line.startsWith('f ')) fCount++;
  }
  const vGroups = JSON.parse(await fs.readFile(path.join(CACHE_DIR, 'basemesh_vertex_groups.json'), 'utf8'));
  const rig = JSON.parse(await fs.readFile(path.join(CACHE_DIR, 'rig.game_engine.json'), 'utf8'));
  const weights = JSON.parse(await fs.readFile(path.join(CACHE_DIR, 'weights.game_engine.json'), 'utf8'));
  const wData = weights.weights ?? weights;
  let maxVertIdx = 0;
  for (const pairs of Object.values(wData)) {
    if (!Array.isArray(pairs)) continue;
    for (const [idx] of pairs) if (idx > maxVertIdx) maxVertIdx = idx;
  }
  console.log(`\nVerified MakeHuman CC0 base.obj: verts=${vCount}, uvs=${vtCount}, faces=${fCount}`);
  console.log(`Verified vertex groups: ${Object.keys(vGroups).length}, body entries=${(vGroups.body ?? []).length}`);
  console.log(`Verified game_engine rig: ${Object.keys(rig).length} bones, weights max vert index=${maxVertIdx}`);
  if (maxVertIdx >= vCount) {
    throw new Error(`Weight index ${maxVertIdx} out of bounds for base.obj (${vCount} verts)`);
  }
  // Check target files non-empty and valid
  for (const item of ASSETS.filter((a) => a.rel.endsWith('.target'))) {
    const t = await fs.readFile(path.join(CACHE_DIR, item.rel), 'utf8');
    const lines = t.split('\n').filter((l) => l && !l.startsWith('#'));
    console.log(`Verified ${item.rel}: ${lines.length} vertex deltas`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
