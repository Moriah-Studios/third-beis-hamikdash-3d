#!/usr/bin/env node
/**
 * Dedicated Verification Suite for Cycle 19 Track 19B — Organic Forge v2 `hero_levi_sculpt.glb`.
 *
 * Verifies:
 *   1. Master + `lite`/`hd` GLB budgets (`lite <= 5,500 tris / <= 240 kB`, `hd <= 11,500 tris / <= 1,050 kB`, `lite < hd`),
 *      GPL-3.0-or-later metadata, indexed Meshopt geometry, <= 8 vertex buffers, 20-bone rig & normalized 4-bone weights.
 *   2. Real baked normal-map variation (not flat), baked AO range, matte cloth/skin roughness, wet glossy eyes.
 *   3. Screen-pixel UV texel priority: head/face linear texel density >= 2.0x lower tunic skirt.
 *   4. Halachic fidelity: EXACTLY 4 single knotted white-and-techeiles corner tzitzis (zero edge fringe) + smooth finished tallis hem.
 *   5. 0 bind-pose hand-vs-garment triangle crossings on both `lite` and `hd`.
 *   6. 0.0 cm² tunic-through-mantle clipping across rest, walking, fast walking, bowing, deep bending, harp-playing, lyre-playing & turning.
 *   7. 0 WebGPU TSL fallback & 0 disposal leaks via `createSculptedHeroHumanManager`.
 *
 * Usage:
 *   node scripts/test-cycle19b-forge-v2-levi.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import * as THREE from 'three';
import { createServer } from 'vite';

const ASSET = 'hero_levi_sculpt';
const TIERS = ['lite', 'hd'];
const GPL = 'Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE';
const SIDES = ['L', 'R'];
const BONES = ['root', 'pelvis', 'spine', 'chest', 'neck', 'head', ...['shoulder', 'upperArm', 'forearm', 'hand', 'thigh', 'shin', 'foot'].flatMap((b) => SIDES.map((s) => b + s))];
const MAX_TRIS = { lite: 5500, hd: 11500 };
const MAX_BYTES = { lite: 240_000, hd: 1_050_000 };

const failures = [];
const check = async (name, fn) => {
  const t0 = performance.now();
  try {
    const note = await fn();
    console.log(`  PASS  ${name}${note ? ` — ${note}` : ''} (${((performance.now() - t0) / 1000).toFixed(2)} s)`);
  } catch (err) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${String(err?.message ?? err).split('\n').slice(0, 8).join('\n        ')}`);
  }
};

const readGlb = (file) => {
  const data = fs.readFileSync(file);
  assert.equal(data.readUInt32LE(0), 0x46546c67, `${file}: not a glTF binary`);
  const jsonLen = data.readUInt32LE(12);
  const gltf = JSON.parse(data.toString('utf8', 20, 20 + jsonLen));
  const imageOf = (texture) => {
    const { source, extensions } = gltf.textures[texture.index];
    const view = gltf.bufferViews[gltf.images[extensions?.EXT_texture_webp?.source ?? source].bufferView];
    const from = 28 + jsonLen + (view.byteOffset ?? 0);
    return data.subarray(from, from + view.byteLength);
  };
  return { gltf, imageOf, bytes: data.byteLength };
};

const pixelsOf = async (bytes) => {
  const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { rgb: data, width: info.width, height: info.height };
};
const linearOf = (b) => { const c = b / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };

// ---------------------------------------------------------------------------
// Load real GLBs through real assetLibrary + sculptedHumanLoader in Node
// ---------------------------------------------------------------------------

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
const RealRequest = globalThis.Request;
class FakeImageBitmap { constructor() { this.width = 4; this.height = 4; } close() { this.closed = true; } }
globalThis.ProgressEvent ??= class extends Event { constructor(type, init = {}) { super(type); Object.assign(this, { lengthComputable: false, loaded: 0, total: 0 }, init); } };
globalThis.ImageBitmap = FakeImageBitmap;
globalThis.createImageBitmap = async () => new FakeImageBitmap();
globalThis.window ??= {};
globalThis.Request = class extends RealRequest { constructor(input, init) { super(typeof input === 'string' && input.startsWith('/') ? `https://mikdash.app${input}` : input, init); } };
globalThis.fetch = async (request) => {
  const { pathname } = new URL(typeof request === 'string' ? request : request.url, 'https://mikdash.app');
  const file = `public${pathname}`;
  if (!/^\/models\/(?:lite|hd)\/[\w-]+\.glb$/.test(pathname) || !fs.existsSync(file)) return new Response('', { status: 404 });
  return new Response(fs.readFileSync(file), { status: 200, headers: { 'Content-Type': 'model/gltf-binary' } });
};

const { createHeroAssetScope } = await vite.ssrLoadModule('/src/engine/assetLibrary.ts');
const { createHumanGait } = await vite.ssrLoadModule('/src/builders/humanRigGait.ts');
const { createSculptedHeroHumanManager } = await vite.ssrLoadModule('/src/builders/sculptedHumanLoader.ts');
const { applySafeClothTint } = await vite.ssrLoadModule('/src/builders/humanFigures.ts');
const { clone: cloneSkinned } = await vite.ssrLoadModule('/node_modules/three/examples/jsm/utils/SkeletonUtils.js');

const scope = createHeroAssetScope();
const templates = {};
for (const tier of TIERS) templates[tier] = await scope.load(ASSET, tier);
const freshOf = (tier = 'hd') => cloneSkinned(templates[tier]);

const skinsOf = (root) => { const list = []; root.traverse((o) => { if (o.isSkinnedMesh) list.push(o); }); return list; };
const bonesOf = (root) => { const map = {}; root.traverse((o) => { if (o.isBone) map[o.name] = o; }); return map; };
const partOf = (mesh) => mesh.name.split('_').at(-1);
const at = (obj) => new THREE.Vector3().setFromMatrixPosition(obj.matrixWorld);

const strongestCache = new WeakMap();
const boneNamesOf = (mesh) => {
  let names = strongestCache.get(mesh.geometry);
  if (!names) {
    const { skinIndex, skinWeight } = mesh.geometry.attributes;
    names = Array.from({ length: skinIndex.count }, (_, i) => {
      let best = 0;
      for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
      return mesh.skeleton.bones[skinIndex.getComponent(i, best)].name;
    });
    strongestCache.set(mesh.geometry, names);
  }
  return names;
};

const pointsOf = (mesh) => {
  mesh.updateWorldMatrix(true, false);
  if (mesh.isSkinnedMesh) mesh.skeleton.update();
  const { count } = mesh.geometry.attributes.position;
  const out = [];
  for (let i = 0; i < count; i++) out.push(mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
  return out;
};

const trianglesOf = (mesh, keep) => {
  const points = pointsOf(mesh);
  const { index, attributes: { position } } = mesh.geometry;
  const list = [];
  for (let i = 0; i < (index ?? position).count; i += 3) {
    const ids = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
    if (keep && !ids.some(keep)) continue;
    const corners = ids.map((id) => points[id]);
    list.push({ ids, corners, box: new THREE.Box3().setFromPoints(corners) });
  }
  return list;
};

const crossings = (() => {
  const [ray, hit, way] = [new THREE.Ray(), new THREE.Vector3(), new THREE.Vector3()];
  const pierces = (a, b, [p, q, r]) => {
    const len = way.subVectors(b, a).length();
    if (len < 1e-9) return false;
    ray.set(a, way.divideScalar(len));
    return ray.intersectTriangle(p, q, r, false, hit) !== null && hit.distanceTo(a) <= len;
  };
  const cut = (s, t) => [0, 1, 2].some((k) => pierces(s[k], s[(k + 1) % 3], t) || pierces(t[k], t[(k + 1) % 3], s));
  return (some, others) => {
    const all = some.reduce((box, t) => box.union(t.box), new THREE.Box3());
    const near = others.filter((t) => t.box.intersectsBox(all));
    let n = 0;
    for (const s of some) for (const t of near) if (s.box.intersectsBox(t.box) && cut(s.corners, t.corners)) n++;
    return n;
  };
})();

/** Exact same outward-ray poke-through area estimator (cm²) as `test-forge-phase2-humans.mjs`. */
const comesThrough = (outer, inner) => {
  const CELL = 0.04;
  const grid = new Map();
  const keyOf = (x, y, z) => `${x},${y},${z}`;
  const cellsOf = (box, fn) => {
    for (let x = Math.floor(box.min.x / CELL); x <= Math.floor(box.max.x / CELL); x++)
      for (let y = Math.floor(box.min.y / CELL); y <= Math.floor(box.max.y / CELL); y++)
        for (let z = Math.floor(box.min.z / CELL); z <= Math.floor(box.max.z / CELL); z++) fn(keyOf(x, y, z));
  };
  const [e1, e2, ray, hit, box] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Ray(), new THREE.Vector3(), new THREE.Box3()];
  for (const t of inner) {
    const [a, b, c] = t.corners;
    const normal = new THREE.Vector3().subVectors(b, a).cross(e2.subVectors(c, a));
    if (normal.lengthSq() < 1e-16) continue;
    normal.normalize();
    const item = { corners: t.corners, normal };
    cellsOf(t.box, (k) => { if (!grid.has(k)) grid.set(k, []); grid.get(k).push(item); });
  }
  let area = 0, deep = 0;
  for (const t of outer) {
    const [a, b, c] = t.corners;
    const normal = e1.subVectors(b, a).cross(e2.subVectors(c, a));
    const size = normal.length() / 2;
    if (size < 1e-8) continue;
    normal.normalize();
    let covered = 0;
    for (const [u, v, w] of [[4, 1, 1], [1, 4, 1], [1, 1, 4], [2, 2, 2]]) {
      ray.origin.set(0, 0, 0).addScaledVector(a, u / 6).addScaledVector(b, v / 6).addScaledVector(c, w / 6);
      ray.direction.copy(normal);
      box.makeEmpty().expandByPoint(ray.origin).expandByPoint(ray.at(0.03, hit));
      let found = false;
      cellsOf(box, (k) => {
        for (const q of found ? [] : grid.get(k) ?? []) {
          if (q.normal.dot(normal) > 0.5 && ray.intersectTriangle(...q.corners, false, hit) && hit.distanceTo(ray.origin) < 0.03) {
            found = true; deep = Math.max(deep, hit.distanceTo(ray.origin)); break;
          }
        }
      });
      if (found) covered += size / 4;
    }
    area += covered;
  }
  return { areaCm2: area * 1e4, deepMm: deep * 1000 };
};

const piecesOf = (mesh, keepVert = () => true) => {
  const points = pointsOf(mesh);
  const { index } = mesh.geometry;
  const parent = points.map((_, i) => i);
  const top = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const seen = new Map();
  points.forEach((p, i) => {
    if (!keepVert(p, i)) return;
    const key = p.toArray().map((v) => Math.round(v * 5000)).join();
    if (seen.has(key)) parent[top(i)] = top(seen.get(key));
    else seen.set(key, i);
  });
  for (let t = 0; t < index.count; t += 3) {
    const ids = [0, 1, 2].map((k) => index.getX(t + k));
    if (!ids.every((i) => keepVert(points[i], i))) continue;
    for (const k of [1, 2]) parent[top(ids[0])] = top(ids[k]);
  }
  const boxes = new Map();
  for (let t = 0; t < index.count; t += 3) {
    const ids = [0, 1, 2].map((k) => index.getX(t + k));
    if (!ids.every((i) => keepVert(points[i], i))) continue;
    const id = top(ids[0]);
    if (!boxes.has(id)) boxes.set(id, { box: new THREE.Box3(), tris: [] });
    const entry = boxes.get(id);
    for (const i of ids) entry.box.expandByPoint(points[i]);
    entry.tris.push(ids);
  }
  return [...boxes.values()].map(({ box, tris }) => ({
    box, tris,
    center: box.getCenter(new THREE.Vector3()),
    size: box.getSize(new THREE.Vector3()),
  }));
};

console.log('Cycle 19B — Organic Forge v2 Levi Verification Suite');

await check('1. GLB budgets, GPL-3.0 metadata, indexed Meshopt, <= 8 vertex buffers & 20-bone rig', () => {
  const stats = {};
  for (const file of [`assets-src/models/${ASSET}.glb`, ...TIERS.map((t) => `public/models/${t}/${ASSET}.glb`)]) {
    assert.ok(fs.existsSync(file), `${file} missing`);
    const { gltf, bytes } = readGlb(file);
    assert.match(gltf.asset.copyright, /^Copyright \(C\) contributors of The Third Beis HaMikdash\. Clean-room model, GPL-3\.0-or-later/, `${file}: license`);
    assert.doesNotMatch(JSON.stringify([gltf.asset, gltf.extras ?? null]), /AGPL|CC-BY|sketchfab|turbosquid|mixamo|makehuman|readyplayer/i, `${file}: forbidden source`);
    if (file.startsWith('public/')) {
      assert.ok(gltf.asset.copyright.endsWith(GPL), `${file}: compiled GPL footer`);
      assert.ok(gltf.extensionsRequired?.some((e) => /meshopt_compression/.test(e)), `${file}: missing Meshopt`);
    }
    let tris = 0;
    for (const m of gltf.meshes) for (const p of m.primitives) {
      assert.ok(p.indices !== undefined && (p.mode ?? 4) === 4, `${file}: ${m.name} not indexed triangles`);
      assert.ok(Object.keys(p.attributes).length <= 8, `${file}: ${m.name} has ${Object.keys(p.attributes).length} vertex attributes (> 8)`);
      tris += gltf.accessors[p.indices].count / 3;
    }
    const tier = file.includes('/lite/') ? 'lite' : file.includes('/hd/') ? 'hd' : 'master';
    stats[tier] = { tris, bytes };
    if (tier !== 'master') {
      assert.ok(tris <= MAX_TRIS[tier], `${tier}: ${tris} tris > ${MAX_TRIS[tier]}`);
      assert.ok(bytes <= MAX_BYTES[tier], `${tier}: ${bytes} B > ${MAX_BYTES[tier]}`);
    }
  }
  assert.ok(stats.lite.tris < stats.hd.tris, `lite tris ${stats.lite.tris} must be < hd tris ${stats.hd.tris}`);
  assert.ok(stats.lite.bytes < stats.hd.bytes, `lite bytes ${stats.lite.bytes} must be < hd bytes ${stats.hd.bytes}`);
  for (const tier of TIERS) {
    const root = freshOf(tier);
    const bones = bonesOf(root);
    assert.deepEqual(Object.keys(bones).sort(), [...BONES].sort(), `${tier}: exact 20 bones`);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const m of skinsOf(root)) {
      assert.equal(m.material.side, THREE.FrontSide, `${tier}: ${m.name} must be FrontSide`);
      for (const p of pointsOf(m)) box.expandByPoint(p);
      const { skinWeight } = m.geometry.attributes;
      for (let i = 0; i < skinWeight.count; i++) {
        let s = 0;
        for (let k = 0; k < 4; k++) { const w = skinWeight.getComponent(i, k); assert.ok(Number.isFinite(w) && w >= 0); s += w; }
        assert.ok(Math.abs(s - 1) < 0.004, `${tier}/${m.name} v${i} weight sum ${s}`);
      }
    }
    assert.ok(Math.abs(box.min.y) < 0.002, `${tier}: feet not on y=0 (${box.min.y})`);
    assert.ok(box.max.y >= 1.72 && box.max.y <= 1.83, `${tier}: height ${box.max.y.toFixed(3)} m outside ~1.77 m target`);
  }
  return `lite ${stats.lite.tris} tris / ${(stats.lite.bytes / 1000).toFixed(1)} kB, hd ${stats.hd.tris} tris / ${(stats.hd.bytes / 1000).toFixed(1)} kB`;
});

await check('2. Real baked normal-map variation, AO range, matte cloth/skin & glossy eyes', async () => {
  const summary = [];
  for (const tier of TIERS) {
    const { gltf, imageOf } = readGlb(`public/models/${tier}/${ASSET}.glb`);
    const cache = new Map();
    const readTex = async (info) => {
      const b = imageOf(info);
      if (!cache.has(b.byteOffset)) cache.set(b.byteOffset, await pixelsOf(b));
      return cache.get(b.byteOffset);
    };
    const root = freshOf(tier);
    for (const mesh of skinsOf(root)) {
      const part = partOf(mesh);
      const mat = gltf.materials.find((x) => x.name === mesh.material.name);
      const pbr = mat.pbrMetallicRoughness;
      assert.ok(!mat.doubleSided && (mat.alphaMode ?? 'OPAQUE') === 'OPAQUE', `${tier}/${part} not FrontSide opaque`);
      const [nor, orm] = await Promise.all([readTex(mat.normalTexture), readTex(pbr.metallicRoughnessTexture)]);
      const { index, attributes: { uv } } = mesh.geometry;
      mesh.material.map.updateMatrix();
      const v = new THREE.Vector2(), c = new THREE.Vector2();
      const reliefs = [], roughs = [], aos = [];
      for (let t = 0; t < index.count; t += 3) {
        v.set(0, 0);
        for (let k = 0; k < 3; k++) v.add(c.fromBufferAttribute(uv, index.getX(t + k)));
        v.divideScalar(3).applyMatrix3(mesh.material.map.matrix);
        const ni = 3 * (Math.min(nor.height - 1, Math.floor(v.y * nor.height)) * nor.width + Math.min(nor.width - 1, Math.floor(v.x * nor.width)));
        const oi = 3 * (Math.min(orm.height - 1, Math.floor(v.y * orm.height)) * orm.width + Math.min(orm.width - 1, Math.floor(v.x * orm.width)));
        reliefs.push(Math.hypot(nor.rgb[ni] - 128, nor.rgb[ni + 1] - 128));
        aos.push(orm.rgb[oi] / 255);
        roughs.push((orm.rgb[oi + 1] / 255) * (pbr.roughnessFactor ?? 1));
      }
      reliefs.sort((a, b) => a - b); roughs.sort((a, b) => a - b); aos.sort((a, b) => a - b);
      const q = (arr, p) => arr[Math.floor(p * (arr.length - 1))];
      const mean = reliefs.reduce((s, x) => s + x, 0) / reliefs.length;
      const std = Math.sqrt(reliefs.reduce((s, x) => s + (x - mean) ** 2, 0) / reliefs.length);
      if (part === 'eyes') {
        assert.ok(q(roughs, 0.02) < 0.2, `${tier}/eyes not glossy: ${q(roughs, 0.02).toFixed(2)}`);
      } else {
        assert.ok(q(roughs, 0.5) > 0.55, `${tier}/${part} too shiny: ${q(roughs, 0.5).toFixed(2)}`);
        assert.ok(q(reliefs, 0.98) > 10 && std > 2.5, `${tier}/${part} flat normal map (p98=${q(reliefs, 0.98).toFixed(1)}, std=${std.toFixed(2)})`);
        if (part !== 'trim') assert.ok(q(aos, 0.98) > 0.80 && q(aos, 0.02) < 0.74, `${tier}/${part} AO range ${q(aos, 0.02).toFixed(2)}..${q(aos, 0.98).toFixed(2)}`);
      }
      if (tier === 'hd' && (part === 'skin' || part === 'mantle')) summary.push(`${part} normal p98=${q(reliefs, 0.98).toFixed(1)} std=${std.toFixed(1)}`);
    }
  }
  return summary.join(', ');
});

await check('3. Screen-pixel UV texel priority (head/face >= 2.0x lower tunic skirt)', () => {
  const root = freshOf('hd');
  root.updateMatrixWorld(true);
  const densityOf = (mesh, keep) => {
    const pts = pointsOf(mesh);
    const { index, attributes: { uv } } = mesh.geometry;
    let worldArea = 0, uvArea = 0;
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), cr = new THREE.Vector3();
    for (let t = 0; t < index.count; t += 3) {
      const ids = [0, 1, 2].map((k) => index.getX(t + k));
      if (!ids.every((i) => keep(pts[i], i))) continue;
      e1.subVectors(pts[ids[1]], pts[ids[0]]);
      e2.subVectors(pts[ids[2]], pts[ids[0]]);
      worldArea += cr.crossVectors(e1, e2).length() * 0.5;
      const [u0, v0] = [uv.getX(ids[0]), uv.getY(ids[0])];
      const [u1, v1] = [uv.getX(ids[1]), uv.getY(ids[1])];
      const [u2, v2] = [uv.getX(ids[2]), uv.getY(ids[2])];
      uvArea += Math.abs((u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0)) * 0.5;
    }
    return Math.sqrt(uvArea / worldArea);
  };
  const skin = skinsOf(root).find((m) => partOf(m) === 'skin');
  const cloth = skinsOf(root).find((m) => partOf(m) === 'cloth');
  const skinBones = boneNamesOf(skin);
  const clothBones = boneNamesOf(cloth);
  const headDens = densityOf(skin, (p, i) => skinBones[i] === 'head' && p.y > 1.50);
  const skirtDens = densityOf(cloth, (p, i) => !/Arm|arm|hand|shoulder/.test(clothBones[i]) && p.y < 1.0);
  const ratio = headDens / skirtDens;
  assert.ok(ratio >= 2.0, `head/face UV texel priority ${ratio.toFixed(2)}x < 2.0x`);
  return `head/face linear texel density = ${ratio.toFixed(2)}x lower tunic`;
});

await check('4. Exact 4 single corner white-and-techeiles tzitzis (0 edge fringe) & smooth tallis hem', async () => {
  const notes = [];
  for (const tier of TIERS) {
    const root = freshOf(tier);
    root.updateMatrixWorld(true);
    const trim = skinsOf(root).find((m) => partOf(m) === 'trim');
    const pieces = piecesOf(trim, (p) => p.y < 0.66);
    assert.equal(pieces.length, 4, `${tier}: expected EXACTLY 4 single corner tzitzis, found ${pieces.length}`);
    const quads = new Set(pieces.map(({ center }) => `${center.x > 0 ? 'left' : 'right'} ${center.z > 0 ? 'before' : 'behind'}`));
    assert.equal(quads.size, 4, `${tier}: tzitzis quadrants = ${[...quads].join(', ')}`);
    for (const pc of pieces) {
      assert.ok(pc.box.min.y < 0.40, `${tier}: tzitzis tip ${pc.box.min.y.toFixed(3)} m not below 0.40 m`);
      assert.ok(pc.size.y > 0.22 && pc.size.y < 0.34, `${tier}: tzitzis length ${pc.size.y.toFixed(3)} m`);
    }
    // Verify both white wool and techeiles blue exist in the baked albedo of the 4 tzitzis
    const { gltf, imageOf } = readGlb(`public/models/${tier}/${ASSET}.glb`);
    const mat = gltf.materials.find((m) => m.name === trim.material.name);
    const col = await pixelsOf(imageOf(mat.pbrMetallicRoughness.baseColorTexture));
    const uv = trim.geometry.attributes.uv;
    trim.material.map.updateMatrix();
    const pt = new THREE.Vector2(), c2 = new THREE.Vector2();
    let whitePx = 0, techPx = 0;
    for (const pc of pieces) for (const ids of pc.tris) {
      pt.set(0, 0);
      for (const id of ids) pt.add(c2.fromBufferAttribute(uv, id));
      pt.divideScalar(3).applyMatrix3(trim.material.map.matrix);
      const idx = 3 * (Math.min(col.height - 1, Math.floor(pt.y * col.height)) * col.width + Math.min(col.width - 1, Math.floor(pt.x * col.width)));
      const [r, g, b] = [linearOf(col.rgb[idx]), linearOf(col.rgb[idx + 1]), linearOf(col.rgb[idx + 2])];
      if (b > r * 1.45 && b > 0.04) techPx++;
      else if (r > 0.22 && g > 0.20 && b > 0.16) whitePx++;
    }
    assert.ok(whitePx > 20 && techPx > 10, `${tier}: tzitzis colors missing white (${whitePx}) or techeiles (${techPx})`);

    // Smooth finished tallis hem: check lowest vertices along each front panel stay level (no shaggy fringe)
    const mantle = skinsOf(root).find((m) => partOf(m) === 'mantle');
    const hemPts = pointsOf(mantle).filter((p) => p.y < 0.72 && p.y > 0.55);
    assert.ok(hemPts.length > 20, `${tier}: missing tallis hem vertices`);
    const minY = Math.min(...hemPts.map((p) => p.y));
    const lowestRow = hemPts.filter((p) => p.y < minY + 0.025);
    const spreadY = Math.max(...lowestRow.map((p) => p.y)) - minY;
    assert.ok(spreadY < 0.022, `${tier}: ragged tallis hem spread ${(spreadY * 1000).toFixed(1)} mm`);
    if (tier === 'hd') notes.push(`4 single corner tzitzis (white=${whitePx}, techeiles=${techPx}), smooth hem spread=${(spreadY * 1000).toFixed(1)} mm`);
  }
  return notes.join('; ');
});

await check('5. 0 bind-pose hand-vs-garment crossings on lite & hd', () => {
  let minClearMm = Infinity;
  for (const tier of TIERS) {
    const root = freshOf(tier);
    root.updateMatrixWorld(true);
    const mesh = Object.fromEntries(skinsOf(root).map((m) => [partOf(m), m]));
    const skinNames = boneNamesOf(mesh.skin);
    const handTris = trianglesOf(mesh.skin, (i) => /^hand/.test(skinNames[i]));
    const garmentTris = ['cloth', 'mantle', 'trim'].flatMap((part) => {
      const names = boneNamesOf(mesh[part]);
      return trianglesOf(mesh[part]).filter(({ ids }) => ids.every((i) => /^(?!hand|forearm|upperArm|shoulder)/.test(names[i])));
    });
    const n = crossings(handTris, garmentTris);
    assert.equal(n, 0, `${tier}: ${n} bind-pose hand-vs-garment crossings`);
    const handPts = pointsOf(mesh.skin).filter((_, i) => /^hand/.test(skinNames[i]));
    const torsoPts = garmentTris.flatMap((t) => t.corners).filter((p) => p.y > 0.62 && p.y < 0.92);
    for (const hp of handPts) for (const tp of torsoPts) {
      if (Math.abs(hp.y - tp.y) < 0.05 && Math.abs(hp.z - tp.z) < 0.08) {
        minClearMm = Math.min(minClearMm, hp.distanceTo(tp) * 1000);
      }
    }
  }
  assert.ok(minClearMm > 20, `bind-pose hand clearance ${minClearMm.toFixed(1)} mm <= 20 mm`);
  return `0 crossings, min hand-to-garment clearance = ${minClearMm.toFixed(1)} mm`;
});

await check('6. 0.0 cm² tunic-through-mantle clipping across rest, walk, bow, bend, harp, lyre & turning poses', () => {
  const POSES = [
    ['rest', { mode: 'idle' }],
    ['walk', { speed: 0.7, moments: 4 }],
    ['fast_walk', { speed: 1.3, moments: 4 }],
    ['prayer_bow', { mode: 'prayer_bow' }],
    ['deep_bend', { bend: 0.6 }],
    ['harp_play', { mode: 'idle', right: [-0.04, 1.02, 0.4, 'in'], left: [0.16, 1.1, 0.36, 'in'] }],
    ['lyre_play', { mode: 'idle', right: [-0.035, 1.04, 0.35, 'in'], left: [0.2, 0.97, 0.27, 'in'] }],
    ['turning', { mode: 'idle', yaw: 1.15, lean: 0.08, bend: 0.15, look: [0.9, 1.55, 0.4] }],
  ];
  let checks = 0;
  let maxArea = 0;
  for (const tier of TIERS) {
    const root = freshOf(tier);
    const gait = createHumanGait(root, { phase: 3 });
    const mesh = Object.fromEntries(skinsOf(root).map((m) => [partOf(m), m]));
    const nonArm = (part) => {
      const names = boneNamesOf(mesh[part]);
      return trianglesOf(mesh[part]).filter(({ ids }) => ids.every((i) => /^(?!hand|forearm|upperArm|shoulder)/.test(names[i])));
    };
    for (const [label, cfg] of POSES) {
      gait.reset();
      root.rotation.y = cfg.yaw ?? 0;
      gait.posture(cfg.lean ?? 0, cfg.bend ?? 0);
      gait.reach('right', cfg.right ? new THREE.Vector3(...cfg.right.slice(0, 3)) : null, cfg.right?.[3]);
      gait.reach('left', cfg.left ? new THREE.Vector3(...cfg.left.slice(0, 3)) : null, cfg.left?.[3]);
      gait.look(cfg.look ? new THREE.Vector3(...cfg.look) : null);
      let clk = 0;
      const step = (sec) => { for (const end = clk + sec; clk < end; clk += 1 / 30) gait.update(clk, 1 / 30, cfg.speed ?? 0, cfg.mode ?? 'auto'); };
      step(2);
      const moments = cfg.moments ?? 1;
      for (let m = 0; m < moments; m++) {
        step(0.22);
        root.updateMatrixWorld(true);
        const { areaCm2, deepMm } = comesThrough(nonArm('mantle'), nonArm('cloth'));
        checks++;
        maxArea = Math.max(maxArea, areaCm2);
        assert.equal(areaCm2, 0, `${tier}/${label}#${m}: tunic pokes through mantle (${areaCm2.toFixed(2)} cm², ${deepMm.toFixed(1)} mm)`);
      }
    }
  }
  return `${checks} pose snapshots across lite & hd: max tunic-through-mantle = ${maxArea.toFixed(2)} cm²`;
});

await check('7. 0 WebGPU TSL fallback & 0 disposal leaks', async () => {
  const { createTslSceneBridge } = await vite.ssrLoadModule('/src/materials/tslShaders.ts');
  const v3 = () => ({ value: new THREE.Vector3() });
  const col = () => ({ value: new THREE.Color() });
  const bridge = createTslSceneBridge({
    skyUniforms: {
      uTime: { value: 0 }, uSunDirection: v3(), uGlowDirection: v3(), uSunRadiance: col(), uZenith: col(), uMiddle: col(),
      uHorizonSun: col(), uHorizonAnti: col(), uGlow: col(), uCloudLit: col(), uCloudShade: col(), uDisc: v3(),
      uClouds: { value: 0 }, uStars: { value: 0 }, uMist: { value: new THREE.Vector4() },
    },
  });
  let bridgedMeshes = 0;
  let totalSkeletonsDisposed = 0;
  for (const quality of ['high', 'ultra']) {
    const manager = createSculptedHeroHumanManager({ tintCloth: applySafeClothTint });
    const root = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.7, 0.3), new THREE.MeshStandardMaterial()));
    manager.register({ root, asset: ASSET });
    manager.setQuality(quality);
    const deadline = Date.now() + 15000;
    while (!manager.isRigged(root)) {
      if (Date.now() > deadline) throw new Error(`timed out loading ${quality}`);
      await new Promise((r) => setTimeout(r, 5));
    }
    manager.update(0.5, 1 / 60);
    const skelCalls = new Map();
    const sculpt = root.children.find((c) => c.name === `sculpted-human-${ASSET}`);
    assert.ok(sculpt, `${quality}: sculpt not mounted`);
    bridge.upgradeObject(root);
    sculpt.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      bridgedMeshes++;
      assert.ok(!o.material.userData?.tslFallback, `${quality}/${o.name}: WebGPU TSL fallback`);
      assert.equal(o.material.side, THREE.FrontSide);
      assert.ok(o.material.map && o.material.normalMap && o.geometry.index);
      o.skeleton.computeBoneTexture();
      if (!skelCalls.has(o.skeleton)) {
        const orig = o.skeleton.dispose.bind(o.skeleton);
        skelCalls.set(o.skeleton, 0);
        o.skeleton.dispose = () => { skelCalls.set(o.skeleton, skelCalls.get(o.skeleton) + 1); orig(); };
      }
    });
    manager.dispose();
    manager.dispose();
    assert.equal(skelCalls.size, 6, `${quality}: expected 6 skeletons`);
    for (const [skel, count] of skelCalls) {
      assert.ok(count === 1 && skel.boneTexture === null, `${quality}: skeleton disposed ${count} times`);
      totalSkeletonsDisposed++;
    }
  }
  bridge.dispose();
  return `${bridgedMeshes} meshes bridged (0 fallbacks), ${totalSkeletonsDisposed} skeletons disposed cleanly`;
});

scope.releaseAll();
await vite.close();
console.log(failures.length ? `\n${failures.length} FAILED` : '\nAll 7 Cycle 19B Organic Forge v2 Levi checks passed (100%)');
process.exit(failures.length ? 1 : 0);
