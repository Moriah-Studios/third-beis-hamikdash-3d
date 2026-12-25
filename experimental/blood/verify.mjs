// Exercise the actual WASM calling convention, including growable memory and
// element counts. Run independently with node experimental/blood/verify.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createServer } from 'vite';

/** ROOF_PLATES and NO_BLADE of shittos_gen.blood. */
const BLADELESS = 65536 | 131072;
const ARTZMITA = 1 << 19;
const readings = Array.from({ length: 10 }, (_, i) => 1024 << i);
const eras = ['bayis_shlishi', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_rishon', 'shiloh', 'mishkan'];

async function verifyZonesAndGeometryParity(e, alloc, release) {
  const vite = await createServer({
    root: fileURLToPath(new URL('../../', import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const { kedushahAreas, kedushahZoneAt } = await vite.ssrLoadModule('/src/data/kedushahZones.ts');
    const { DEFAULT_SHITTAH } = await vite.ssrLoadModule('/src/data/shittahDefaults.ts');
    const THREE = await vite.ssrLoadModule('three');
    const { weldIndexedGeometry } = await vite.ssrLoadModule('/src/engine/indexedGeometry.ts');
    const { simplifyGeometry } = await vite.ssrLoadModule('/src/engine/visibility.ts');
    const { loadBloodRuntime } = await vite.ssrLoadModule('/src/engine/bloodWasm.ts');

    let comparisons = 0;
    for (const [id, era] of eras.entries()) {
      for (const flags of id === 0 ? [0, 1, 2, 3, 6, 7, 16, 32] : [0, 1]) {
        const options = { ...DEFAULT_SHITTAH };
        if (flags & 1) options.ezrasNashim = 'included';
        if (flags & 2) options.outerCourt = 'soreg_chel';
        if (flags & 4) options.westernBuilding = 'open_yard';
        if (flags & 16) options.harHaBayisScale = 'kanim_500';
        if (flags & 32) options.keveshDirection = 'east';
        const areas = kedushahAreas(era, options);
        const edges = (axis) => new Set([0, ...areas.flatMap(a => [a[axis+'0'], a[axis+'1']])
          .filter(Number.isFinite).flatMap(p => [p-1e-6, p, p+1e-6])]);
        const check = (x, z) => {
          assert.equal(e.blood_kedushah_level(id, x, z, flags), kedushahZoneAt(era, x, z, options).level,
            `${era} flags=${flags} at (${x}, ${z})`);
          comparisons++;
        };
        const zs = edges('z');
        for (const x of edges('x')) for (const z of zs) check(x, z);
        for (let x = -1600; x <= 1600; x += 101) for (let z = -1600; z <= 1600; z += 89) check(x, z);
      }
    }
    console.log(`Kedushah parity across six eras, ${comparisons} comparisons`);

    // Build a realistic masonry mesh from detailed Bayis Shlishi to test weld + simplify parity.
    const counts = alloc(Uint32Array, 2);
    assert.equal(e.blood_build_bayis_shlishi_counts(512 | 1 | 2 | 8, ...counts.args), 6);
    const [verts, idxs] = counts.view();
    const posBuf = alloc(Float32Array, verts * 3);
    const normBuf = alloc(Float32Array, verts * 3);
    const uvBuf = alloc(Float32Array, verts * 2);
    const idxBuf = alloc(Uint32Array, idxs);
    const metaBuf = alloc(Uint32Array, 24);
    assert.equal(e.blood_build_bayis_shlishi(
      512 | 1 | 2 | 8, 0.48, ...posBuf.args, ...normBuf.args, ...uvBuf.args, ...idxBuf.args, ...metaBuf.args,
    ), verts);
    const srcPos = posBuf.view().slice();
    const srcNorm = normBuf.view().slice();
    const srcUv = uvBuf.view().slice();
    const srcIdx = idxBuf.view().slice();
    release();

    // Create a non-indexed expanded copy with duplicated corners (like real builder batches).
    const sampleTris = Math.min(6000, srcIdx.length / 3);
    const sampleVerts = sampleTris * 3;
    const rawPos = new Float32Array(sampleVerts * 3);
    const rawNorm = new Float32Array(sampleVerts * 3);
    const rawUv = new Float32Array(sampleVerts * 2);
    for (let i = 0; i < sampleVerts; i++) {
      const s = srcIdx[i];
      rawPos[i * 3] = srcPos[s * 3];
      rawPos[i * 3 + 1] = srcPos[s * 3 + 1];
      rawPos[i * 3 + 2] = srcPos[s * 3 + 2];
      rawNorm[i * 3] = srcNorm[s * 3];
      rawNorm[i * 3 + 1] = srcNorm[s * 3 + 1];
      rawNorm[i * 3 + 2] = srcNorm[s * 3 + 2];
      rawUv[i * 2] = srcUv[s * 2];
      rawUv[i * 2 + 1] = srcUv[s * 2 + 1];
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(rawPos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(rawNorm, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(rawUv, 2));

    // 1. Exact bit-identical parity: blood_weld_indexed vs weldIndexedGeometry (JS)
    const jsWelded = weldIndexedGeometry(geo);
    const inPos = alloc(Float32Array, rawPos.length);
    const inNorm = alloc(Float32Array, rawNorm.length);
    const inUv = alloc(Float32Array, rawUv.length);
    const outPos = alloc(Float32Array, rawPos.length);
    const outNorm = alloc(Float32Array, rawNorm.length);
    const outUv = alloc(Float32Array, rawUv.length);
    const outIdx = alloc(Uint32Array, sampleVerts);
    const outCounts = alloc(Uint32Array, 2);
    inPos.view().set(rawPos);
    inNorm.view().set(rawNorm);
    inUv.view().set(rawUv);
    assert.equal(e.blood_weld_indexed(
      sampleVerts, 0,
      ...inPos.args, ...inNorm.args, ...inUv.args, 0, 0,
      ...outPos.args, ...outNorm.args, ...outUv.args, ...outIdx.args, ...outCounts.args,
    ), 0);
    const [wVerts, wIdxs] = outCounts.view();
    assert.equal(wVerts, jsWelded.getAttribute('position').count, 'weld unique vertex count must match JS');
    assert.equal(wIdxs, jsWelded.index.count, 'weld index count must match JS');
    assert.ok(wVerts < sampleVerts, 'weld must reduce non-indexed quad duplicates');
    const wp = outPos.view().slice(0, wVerts * 3);
    const wn = outNorm.view().slice(0, wVerts * 3);
    const wu = outUv.view().slice(0, wVerts * 2);
    const wi = outIdx.view().slice(0, wIdxs);
    assert.deepEqual(
      new Uint32Array(wp.buffer),
      new Uint32Array(jsWelded.getAttribute('position').array.buffer, jsWelded.getAttribute('position').array.byteOffset, wVerts * 3),
      'welded positions must be bit-identical to JS',
    );
    assert.deepEqual(
      new Uint32Array(wn.buffer),
      new Uint32Array(jsWelded.getAttribute('normal').array.buffer, jsWelded.getAttribute('normal').array.byteOffset, wVerts * 3),
      'welded normals must be bit-identical to JS',
    );
    assert.deepEqual(
      new Uint32Array(wu.buffer),
      new Uint32Array(jsWelded.getAttribute('uv').array.buffer, jsWelded.getAttribute('uv').array.byteOffset, wVerts * 2),
      'welded uvs must be bit-identical to JS',
    );
    for (let i = 0; i < wIdxs; i++) assert.equal(wi[i], jsWelded.index.getX(i), `welded index mismatch at ${i}`);
    console.log(`blood_weld_indexed exact bit-identical parity: ${sampleVerts} -> ${wVerts} vertices, ${wIdxs} indices`);

    // 2. Exact parity: blood_simplify_grid vs simplifyGeometry (JS) at 0.5 m & 1.5 m
    for (const cell of [0.5, 1.5]) {
      const jsSimp = simplifyGeometry(geo, cell);
      assert.equal(e.blood_simplify_grid(
        sampleVerts, 0, cell,
        ...inPos.args, ...inNorm.args, ...inUv.args, 0, 0,
        ...outPos.args, ...outNorm.args, ...outUv.args, ...outIdx.args, ...outCounts.args,
      ), 0);
      const [sVerts, sIdxs] = outCounts.view();
      assert.equal(sVerts, jsSimp.getAttribute('position').count, `simplify(cell=${cell}) vertex count parity`);
      assert.equal(sIdxs, jsSimp.index.count, `simplify(cell=${cell}) index count parity`);
      const sp = outPos.view().slice(0, sVerts * 3);
      const sn = outNorm.view().slice(0, sVerts * 3);
      const su = outUv.view().slice(0, sVerts * 2);
      const si = outIdx.view().slice(0, sIdxs);
      assert.ok(sp.every(Number.isFinite) && sn.every(Number.isFinite) && su.every(Number.isFinite));
      const jsP = jsSimp.getAttribute('position').array;
      const jsN = jsSimp.getAttribute('normal').array;
      let maxPosDiff = 0, maxNormDiff = 0;
      for (let i = 0; i < sVerts * 3; i++) {
        maxPosDiff = Math.max(maxPosDiff, Math.abs(sp[i] - jsP[i]));
        maxNormDiff = Math.max(maxNormDiff, Math.abs(sn[i] - jsN[i]));
      }
      assert.ok(maxPosDiff < 1e-5, `simplify(cell=${cell}) position parity diff=${maxPosDiff}`);
      assert.ok(maxNormDiff < 1e-5, `simplify(cell=${cell}) normal parity diff=${maxNormDiff}`);
      for (let i = 0; i < sVerts; i++) {
        const l = Math.hypot(sn[i * 3], sn[i * 3 + 1], sn[i * 3 + 2]);
        assert.ok(Math.abs(l - 1) < 1e-5, `simplify(cell=${cell}) non-unit normal ${l}`);
      }
      for (let i = 0; i < sIdxs; i++) {
        assert.equal(si[i], jsSimp.index.getX(i), `simplify(cell=${cell}) index mismatch at ${i}`);
        assert.ok(si[i] < sVerts);
      }
      jsSimp.dispose();
      console.log(`blood_simplify_grid(cell=${cell}) exact parity: ${sampleVerts} -> ${sVerts} vertices, ${sIdxs / 3} tris (maxPosDiff=${maxPosDiff.toExponential(1)})`);
    }
    jsWelded.dispose();
    geo.dispose();
    release();

    // 3. Halachic Tier-1 & Tier-2 bloodWasm.ts runtime verification: dark forged iron Koleh Orev split & clean disposal.
    const rt = await loadBloodRuntime(e);
    const makeMat = (name) => new THREE.MeshStandardMaterial({ name });
    const fullLib = {
      jerusalemLimestone: makeMat('jerusalemLimestone'),
      avneiShish: makeMat('avneiShish'),
      pureGold: makeMat('pureGold'),
      courtyardPavement: makeMat('courtyardPavement'),
      corinthianBronze: makeMat('corinthianBronze'),
      lebanonCedar: makeMat('lebanonCedar'),
      goldCheruvimRelief: makeMat('goldCheruvimRelief'),
      marbleWaveWall: makeMat('marbleWaveWall'),
    };
    const built = rt.buildBayisShlishi(fullLib, { ezrasNashimThird: true, soregChel: true, detailedMasonry: true, amahMeters: 0.48 });
    const ironMesh = built.group.children.find((m) => m.name === 'blood: kolehOrevIron');
    assert.ok(ironMesh, 'Full Blood build must split Koleh Orev onto dark forged iron mesh');
    assert.equal(ironMesh.material.color.getHex(), 0x6b696a, 'Koleh Orev iron must render dark forged iron (#6b696a), not gold');
    assert.equal(ironMesh.material.defines.TB_NO_POINT_LIGHTS, '', 'Koleh Orev iron must set TB_NO_POINT_LIGHTS');
    const ironPos = ironMesh.geometry.attributes.position;
    let minIronY = Infinity, maxIronY = -Infinity;
    for (let i = 0; i < ironPos.count; i++) {
      const y = ironPos.getY(i);
      if (y < minIronY) minIronY = y;
      if (y > maxIronY) maxIronY = y;
    }
    assert.ok(minIronY >= (10 + 102.95) * 0.48 && maxIronY <= (10 + 104.05) * 0.48,
      `Koleh Orev iron must sit cleanly at U+103..U+104 (got ${minIronY / 0.48}..${maxIronY / 0.48} amos)`);
    let ironDisposed = false;
    ironMesh.material.addEventListener('dispose', () => { ironDisposed = true; });
    built.dispose();
    assert.ok(ironDisposed, 'Blood build dispose() must dispose owned kolehOrevIron material');
    for (const mat of Object.values(fullLib)) mat.dispose();
    rt.dispose();
    console.log(`Koleh Orev dark forged iron split verified: ${ironPos.count} vertices at U+103..U+104`);
  } finally {
    await vite.close();
  }
}

/** Build one mask and check its buffers, normals, winding and buckets, and what the sources fix about the detailed House. */
export function verifyMesh(e, alloc, flags, scale, { quiet = false } = {}) {
  const counts = alloc(Uint32Array, 2);
  assert.equal(e.blood_build_bayis_shlishi_counts(flags, ...counts.args), 6);
  const [vertices, indices] = counts.view();
  assert.ok(vertices > 0 && indices > 0 && indices % 3 === 0);
  const xyz = alloc(Float32Array, vertices * 3);
  const normals = alloc(Float32Array, vertices * 3);
  const uvs = alloc(Float32Array, vertices * 2);
  const triangles = alloc(Uint32Array, indices);
  const meta = alloc(Uint32Array, 24);
  const args = [flags, scale, ...xyz.args, ...normals.args, ...uvs.args, ...triangles.args, ...meta.args];
  for (const length of [3, 5, 7, 9, 11]) {
    const short = args.slice();
    short[length]--;
    assert.equal(e.blood_build_bayis_shlishi(...short), 0);
  }
  const start = performance.now();
  const written = e.blood_build_bayis_shlishi(...args);
  const elapsed = performance.now() - start;
  assert.equal(written, vertices);
  const pos = xyz.view(), norm = normals.view(), uv = uvs.view(), idx = triangles.view(), buckets = meta.view();
  assert.ok(pos.every(Number.isFinite) && norm.every(Number.isFinite) && uv.every(Number.isFinite));
  for (let i = 0; i < pos.length; i += 3) {
    assert.ok(Math.abs(Math.hypot(norm[i], norm[i+1], norm[i+2]) - 1) < 1e-6);
  }
  let endV = 0, endI = 0;
  for (let k = 0; k < 6; k++) {
    const [vo, vc, io, ic] = buckets.slice(4*k, 4*k+4);
    assert.equal(vo, endV);
    assert.equal(io, endI);
    assert.ok(vc > 0 && ic > 0 && ic % 3 === 0);
    endV += vc;
    endI += ic;
    for (let i = io; i < endI; i += 3) {
      for (let j = i; j < i+3; j++) assert.ok(idx[j] >= vo && idx[j] < endV);
      const a = 3*idx[i], b = 3*idx[i+1], c = 3*idx[i+2];
      const x = pos[b]-pos[a], y = pos[b+1]-pos[a+1], z = pos[b+2]-pos[a+2];
      const u = pos[c]-pos[a], v = pos[c+1]-pos[a+1], w = pos[c+2]-pos[a+2];
      const nx = y*w-z*v, ny = z*u-x*w, nz = x*v-y*u;
      const area = Math.hypot(nx, ny, nz);
      assert.ok(area > 1e-9, `degenerate triangle ${i/3} (flags=${flags})`);
      for (const j of [a, b, c]) {
        assert.ok(nx*norm[j]+ny*norm[j+1]+nz*norm[j+2] > area*0.99999, `winding at triangle ${i/3} (flags=${flags})`);
      }
    }
  }
  assert.equal(endV, vertices);
  assert.equal(endI, indices);
  const stoneX = flags & 256 ? -129 : -124;
  for (const y of [10.08, 10.08 + 3/24]) {
    assert.ok(pos.some((x, i) => i % 3 === 0 && x === Math.fround((stoneX+1.25)*scale)
      && pos[i+1] === Math.fround(y*scale) && pos[i+2] === Math.fround(2*scale)));
  }
  if (flags & 512) {
    // Verify clean flat [0, 1] UVs on the Sanctuary interior floor (gold bucket k=2).
    const [gVo, gVc] = buckets.slice(8, 10);
    const floorY = Math.fround(10.08 * scale);
    let floorVerts = 0;
    for (let v = gVo; v < gVo + gVc; v++) {
      if (pos[v * 3 + 1] === floorY && norm[v * 3 + 1] > 0.99 && pos[v * 3] <= Math.fround(-66 * scale)) {
        assert.ok(uv[v * 2] >= 0 && uv[v * 2] <= 1.0001 && uv[v * 2 + 1] >= 0 && uv[v * 2 + 1] <= 1.0001);
        floorVerts++;
      }
    }
    assert.ok(floorVerts >= 20, `expected split flat-UV Sanctuary floor vertices, got ${floorVerts}`);
    // Tier-1 & Tier-2 halachic invariants on detailed Bayis Shlishi masonry:
    // A5: zero bare CEDAR (bucket 5) in Heichal (-112..-72) or Devir (-134..-114).
    const [cVo, cVc] = buckets.slice(20, 22);
    for (let v = cVo; v < cVo + cVc; v++) {
      const ax = pos[v * 3] / scale, ay = pos[v * 3 + 1] / scale, az = Math.abs(pos[v * 3 + 2] / scale);
      assert.ok(!(ax >= -134.0 && ax <= -72.0 && az <= 10.0 && ay >= 10.0),
        `A5 violation: bare CEDAR found in Heichal/Devir at (${ax.toFixed(2)}, ${ay.toFixed(2)}, ${az.toFixed(2)})`);
    }
    // B5 & B6 & A2 on GOLD (bucket 2) and MARBLE (bucket 1) and BRONZE (bucket 4):
    let vineHeichalGold = 0;
    for (let v = gVo; v < gVo + gVc; v++) {
      const ax = pos[v * 3] / scale, ay = pos[v * 3 + 1] / scale, az = Math.abs(pos[v * 3 + 2] / scale);
      assert.ok(ay <= 110.1, `B5 violation: gold geometry above Sanctuary roof Ma'akeh base at y=${ay.toFixed(2)}`);
      assert.ok(!(ax > -49.00 && ax < -47.0 && ay >= 24.0 && ay <= 53.0 && az <= 6.5),
        `A2/B6 violation: gold vine/keystone found on outer Ulam portal at (${ax.toFixed(2)}, ${ay.toFixed(2)}, ${az.toFixed(2)})`);
      if (ax >= -140.001 && ax <= -65.999 && ay >= 30.999 && ay <= 50.201) {
        assert.ok(az < 13.999 || az > 25, `Gold outside the clerestory at (${ax}, ${ay}, ±${az})`);
      }
      if (flags & ARTZMITA && ax >= -72.001 && ax <= -65.999 && ay > 10.081 && ay < 29.999) {
        assert.ok(az >= 4.7499, `Folded Heichal door in the passage at (${ax}, ${ay}, ±${az})`);
      }
      if (ax >= -65.9 && ax <= -64.7 && az <= 7.8 && ay >= 31.15 && ay <= 37.8) vineHeichalGold++;
    }
    assert.ok(vineHeichalGold >= 800, `A2: expected full Golden Vine at Heichal doorway, got ${vineHeichalGold} gold verts`);
    const [mVo, mVc] = buckets.slice(4, 6);
    for (let v = mVo; v < mVo + mVc; v++) {
      const ax = pos[v * 3] / scale, ay = pos[v * 3 + 1] / scale, az = Math.abs(pos[v * 3 + 2] / scale);
      assert.ok(!(ax > -49.00 && ax < -47.0 && ay >= 43.0 && ay <= 53.0 && az <= 6.5),
        `B6 violation: semicircular marble arch hood found over Ulam doorway at (${ax.toFixed(2)}, ${ay.toFixed(2)}, ${az.toFixed(2)})`);
    }
    const [bVo, bVc] = buckets.slice(16, 18);
    let kolehVerts = 0;
    for (let v = bVo; v < bVo + bVc; v++) {
      const ay = pos[v * 3 + 1] / scale;
      if (ay >= 112.95 && ay <= 114.05) kolehVerts++;
    }
    // Rashi's plates come from bloodWasm.ts, so the kernel leaves the roof without a blade.
    if (flags & BLADELESS) assert.equal(kolehVerts, 0, 'The blade must make room for the plates');
    else assert.ok(kolehVerts >= 192, `B5: expected continuous 1-amah Koleh Orev blade perimeter, got ${kolehVerts} verts`);
    // Tier 2 (Middos 4:1): bare dressed STONE patch behind inner Heichal doors.
    const [sVo, sVc] = buckets.slice(0, 2);
    let bareNorth = 0, bareSouth = 0;
    for (let v = sVo; v < sVo + sVc; v++) {
      const ax = pos[v * 3] / scale, ay = pos[v * 3 + 1] / scale, az = pos[v * 3 + 2] / scale;
      if (ax >= -72.045 && ax <= -71.995 && ay >= 10.075 && ay <= 30.005) {
        if (az <= -5.0 && az >= -10.0) bareNorth++;
        if (az >= 5.0 && az <= 10.0) bareSouth++;
      }
    }
    if (flags & ARTZMITA) {
      assert.equal(bareNorth + bareSouth, 0, 'Rabbi Yehudah leaves both walls gilded');
    } else {
      assert.ok(bareNorth >= 160 && bareSouth >= 160,
        `Middos 4:1 bare stone patch behind inner Heichal doors incomplete (N=${bareNorth}, S=${bareSouth})`);
    }
  }
  if (!quiet) console.log(`flags=${flags}, ${scale} m, ${vertices} vertices, ${indices/3} triangles, ${elapsed.toFixed(2)} ms`);
}

function verifyTerrainMesh(e, alloc, release, gridN, halfExtent) {
  const side = gridN + 1;
  const expectedV = side * side;
  const expectedI = gridN * gridN * 6;
  const pos = alloc(Float32Array, expectedV * 3);
  const norm = alloc(Float32Array, expectedV * 3);
  const uv = alloc(Float32Array, expectedV * 2);
  const idx = alloc(Uint32Array, expectedI);
  const counts = alloc(Uint32Array, 2);
  // Short buffer rejected cleanly.
  assert.equal(e.blood_build_terrain_mesh(gridN, halfExtent, pos.args[0], expectedV * 3 - 1, ...norm.args, ...uv.args, ...idx.args, ...counts.args), 2);
  const t0 = performance.now();
  assert.equal(e.blood_build_terrain_mesh(gridN, halfExtent, ...pos.args, ...norm.args, ...uv.args, ...idx.args, ...counts.args), 0);
  const ms = performance.now() - t0;
  const [vc, ic] = counts.view();
  assert.equal(vc, expectedV);
  assert.equal(ic, expectedI);
  const p = pos.view(), n = norm.view(), u = uv.view(), tri = idx.view();
  assert.ok(p.every(Number.isFinite) && n.every(Number.isFinite) && u.every(Number.isFinite));
  for (let i = 0; i < expectedV; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    const h = Math.fround(e.blood_terrain_height(x, z));
    assert.ok(Math.abs(y - h) < 1e-4, `terrain height mismatch at (${x},${z}): ${y} vs ${h}`);
    assert.ok(n[i * 3 + 1] > 0 && Math.abs(Math.hypot(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]) - 1) < 1e-5);
    assert.ok(u[i * 2] >= 0 && u[i * 2] <= 1 && u[i * 2 + 1] >= 0 && u[i * 2 + 1] <= 1);
  }
  for (let i = 0; i < expectedI; i += 3) {
    const a = tri[i] * 3, b = tri[i + 1] * 3, c = tri[i + 2] * 3;
    const ux = p[b] - p[a], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vz = p[c + 2] - p[a + 2];
    assert.ok(uz * vx - ux * vz > 0, `terrain triangle ${i / 3} not CCW +Y up`);
  }
  console.log(`blood_build_terrain_mesh(${gridN}x${gridN}, ±${halfExtent} m): ${vc} vertices, ${ic / 3} triangles, ${ms.toFixed(2)} ms`);
  release();
}

export async function verifyBlood(bytes) {
  const gzip = gzipSync(bytes).length;
  assert.ok(bytes.length <= 160_000 && gzip <= 45_000, `WASM size exceeded budget: ${bytes.length} raw, ${gzip} gzip`);
  const { module, instance: { exports: e } } = await WebAssembly.instantiate(bytes);
  assert.deepEqual(WebAssembly.Module.imports(module), []);
  console.log(`mikdash-blood.wasm ${bytes.length} bytes, ${gzip} gzip, no host imports`);
  e.__wasm_call_ctors();
  assert.equal(e.blood_verify_blueprint(), 0);
  const live = [];
  function alloc(Type, count) {
    const size = count * Type.BYTES_PER_ELEMENT;
    const ptr = e.blood_alloc(size, 16) >>> 0;
    assert.ok(ptr);
    live.push([ptr, size]);
    return { args: [ptr, count], view: () => new Type(e.memory.buffer, ptr, count) };
  }
  function release() {
    while (live.length) e.blood_free(...live.pop());
  }
  try {
    await verifyZonesAndGeometryParity(e, alloc, release);
    const n = alloc(Float64Array, 3);
    assert.equal(e.blood_terrain_normal(0, 0, n.args[0], 2), 0);
    for (const [x, z] of [[0, 0], [265, 0], [-175, 380], [810, 0], [-600, 540], [35, 415]]) {
      assert.ok(Number.isFinite(e.blood_terrain_height(x, z)));
      assert.equal(e.blood_terrain_normal(x, z, ...n.args), 1);
      assert.ok(n.view()[1] > 0 && Math.abs(Math.hypot(...n.view()) - 1) < 1e-12);
    }
    const walls = alloc(Float64Array, 12);
    walls.view().set([-8, -3, -7, 3, 5, 8, 0, -8, 0.001, 8, 0, 5]);
    assert.ok(e.blood_walk_step(-10, 4, 0, 90, 3, 0.32, ...walls.args, ...n.args) > 0);
    const [x, y, z] = n.view();
    assert.ok(x > -1 && x <= -0.32 && y === 4 && Math.abs(z-3) < 1e-10);
    release();
    // v1 compatibility plans + Phase 2 detailed masonry plans (flag 512)
    for (const [flags, scale] of [
      [0, 0.48], [1, 0.54], [3, 0.576], [8, 0.48], [503, 0.48],
      [512, 0.48], [512 | 1 | 2 | 8, 0.48], [512 | 3 | 64 | 256, 0.576],
      [520, 0.48], [520 | ARTZMITA, 0.576],
      // Each reading separately, then the whole plan of Mishkanei Elyon.
      ...readings.map((bit) => [520 | bit, 0.48]), [520 | 1024 | 2048 | 4096, 0.576],
    ]) {
      verifyMesh(e, alloc, flags, scale);
      release();
    }
    // Together: every pair, alone and over all the older bits. Counting and building must agree in each.
    let pairs = 0;
    for (const base of [0, 520, 511]) for (let i = 0; i < readings.length; i++) for (let j = 0; j < i; j++) {
      verifyMesh(e, alloc, base | readings[i] | readings[j], 0.48, { quiet: true });
      release();
      pairs++;
    }
    console.log(`${pairs} pairs of readings hold`);
    verifyTerrainMesh(e, alloc, release, 32, 600);
    verifyTerrainMesh(e, alloc, release, 128, 1000);
  } finally {
    release();
  }
}

if (import.meta.main) await verifyBlood(readFileSync(new URL('../../public/wasm/mikdash-blood.wasm', import.meta.url)));
