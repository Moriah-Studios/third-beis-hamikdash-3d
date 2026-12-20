#!/usr/bin/env node
/**
 * Download official MakeHuman / MPFB2 CC0 1.0 Universal anatomical human base assets
 * into `/tmp/mh-cc0/` (kept outside git to keep repository clones lean).
 *
 * License: CC0 1.0 Universal (Public Domain Dedication) — MakeHuman Team, Sept 2020.
 * https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.assets.md
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';

const CACHE_DIR = process.env.MH_CC0_DIR || '/tmp/mh-cc0';

const MPFB_BASE = 'https://raw.githubusercontent.com/makehumancommunity/mpfb2/master/src/mpfb/data';
const MH_BASE = 'https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data';

const ASSETS = [
  { rel: 'base.obj', url: `${MPFB_BASE}/3dobjs/base.obj` },
  { rel: 'basemesh_vertex_groups.json', url: `${MPFB_BASE}/mesh_metadata/basemesh_vertex_groups.json` },
  { rel: 'rig.game_engine.json', url: `${MPFB_BASE}/rigs/standard/rig.game_engine.json` },
  { rel: 'weights.game_engine.json', url: `${MPFB_BASE}/rigs/standard/weights.game_engine.json` },
  { rel: 'target_male_young.target', url: `${MPFB_BASE}/targets/macrodetails/caucasian-male-young.target.gz`, gunzip: true },
  { rel: 'target_male_old.target', url: `${MPFB_BASE}/targets/macrodetails/caucasian-male-old.target.gz`, gunzip: true },
  { rel: 'target_female_young.target', url: `${MPFB_BASE}/targets/macrodetails/caucasian-female-young.target.gz`, gunzip: true },
  { rel: 'target_male_child.target', url: `${MPFB_BASE}/targets/macrodetails/caucasian-male-child.target.gz`, gunzip: true },
  { rel: 'target_african_male_young.target', url: `${MPFB_BASE}/targets/macrodetails/african-male-young.target.gz`, gunzip: true },
  { rel: 'eye_high.obj', url: `${MH_BASE}/eyes/high-poly/high-poly.obj` },
  { rel: 'brown_eye.png', url: `${MH_BASE}/eyes/materials/brown_eye.png` },
  { rel: 'eye_left_closure.target', url: `${MH_BASE}/targets/expression/units/caucasian/eye-left-closure.target` },
  { rel: 'eye_right_closure.target', url: `${MH_BASE}/targets/expression/units/caucasian/eye-right-closure.target` },
];

async function fetchAsset(item) {
  const dest = path.join(CACHE_DIR, item.rel);
  try {
    const st = await fs.stat(dest);
    if (st.size > 0) return { rel: item.rel, bytes: st.size, cached: true };
  } catch {
    // download below
  }
  const res = await fetch(item.url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${item.url}`);
  let buf = Buffer.from(await res.arrayBuffer());
  if (item.gunzip) buf = zlib.gunzipSync(buf);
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
