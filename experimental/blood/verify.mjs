// Exercise the actual WASM calling convention, including growable memory and
// element counts. Run independently with node experimental/blood/verify.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createServer } from 'vite';

const eras = ['bayis_shlishi', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_rishon', 'shiloh', 'mishkan'];

async function verifyZones(e) {
  const vite = await createServer({
    root: fileURLToPath(new URL('../../', import.meta.url)),
    configFile: false,
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const { kedushahAreas, kedushahZoneAt } = await vite.ssrLoadModule('/src/data/kedushahZones.ts');
    const { DEFAULT_SHITTAH } = await vite.ssrLoadModule('/src/data/shittahDefaults.ts');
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
  } finally {
    await vite.close();
  }
}

function verifyMesh(e, alloc, flags, scale) {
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
  const pos = xyz.view(), norm = normals.view(), idx = triangles.view(), buckets = meta.view();
  assert.ok(pos.every(Number.isFinite) && norm.every(Number.isFinite) && uvs.view().every(Number.isFinite));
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
      assert.ok(area > 1e-9, `degenerate triangle ${i/3}`);
      for (const j of [a, b, c]) {
        assert.ok(nx*norm[j]+ny*norm[j+1]+nz*norm[j+2] > area*0.99999, `winding at triangle ${i/3}`);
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
  console.log(`flags=${flags}, ${scale} m, ${vertices} vertices, ${indices/3} triangles, ${elapsed.toFixed(2)} ms`);
}

export async function verifyBlood(bytes) {
  const gzip = gzipSync(bytes).length;
  assert.ok(bytes.length <= 64_000 && gzip <= 25_000);
  const { module, instance: { exports: e } } = await WebAssembly.instantiate(bytes);
  assert.deepEqual(WebAssembly.Module.imports(module), []);
  console.log(`mikdash-blood.wasm ${bytes.length} bytes, ${gzip} gzip, no host imports`);
  e.__wasm_call_ctors();
  assert.equal(e.blood_verify_blueprint(), 0);
  await verifyZones(e);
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
    for (const [flags, scale] of [[0, 0.48], [1, 0.54], [3, 0.576], [8, 0.48], [503, 0.48]]) {
      verifyMesh(e, alloc, flags, scale);
      release();
    }
  } finally {
    release();
  }
}

if (import.meta.main) await verifyBlood(readFileSync(new URL('../../public/wasm/mikdash-blood.wasm', import.meta.url)));
