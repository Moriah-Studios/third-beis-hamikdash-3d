# Experimental Blood WASM

This standalone package uses **Blood 0.0.21, a pre-alpha compiler**. The website can use the checked-in binary without installing Blood. No host imports or unsafe pointers are needed. The package has no renderer, application state, network access or filesystem dependency at runtime.

## Rebuild & Benchmark

Install the repository dependencies with `npm ci`. Put Blood 0.0.21, Clang 19 and `wasm-ld` on PATH. For a portable Blood installation, set `BLOOD_HOME` to the installation root. Run these from the repository root.

```sh
node scripts/sync-blood-specs.mjs --check
npm run build:blood
node experimental/blood/verify.mjs
node experimental/blood/bench_geometry.mjs
```

The build regenerates `dimensions.blood` from `src/data/dimensions.ts`, runs `blood check`, `blood lint`, `blood test`, and compiles `blood build --target wasm32-unknown-unknown --emit cdylib --release --opt 3`. The compiler exports linear memory automatically. Only after Node verifies the candidate does the script replace `public/wasm/mikdash-blood.wasm`. `verify.mjs` independently checks the committed binary with no compiler: size limits, zero imports, all v1 and Phase 2 exports, 44,016 Kedushah parity comparisons across six eras, exact JS parity for welding and LOD simplification, terrain heightfield winding/normals, and detailed parametric masonry.

## Linear-Memory Scratch Allocator Protocol

Call `__wasm_call_ctors()` once per instance. Each Blood slice (`[T]` / `mut [T]`) lowers to two wasm32 `i32` arguments: `(byteAddress, elementCount)`. Pass `(0, 0)` for intentionally empty optional slices (`idx` on non-indexed inputs, or empty `norm`/`uv` pairs).

1. Allocate disjoint scratch buffers with `const ptr = exports.blood_alloc(byteSize, 16) >>> 0;` and verify `ptr !== 0`.
2. Recreate TypedArray views over `exports.memory.buffer` **after every allocation and every WASM call**, because `memory.grow` detaches prior `ArrayBuffer` views.
3. Copy exact populated ranges out of linear memory with `.slice()` (or `Uint16Array.from(...)` for 16-bit index buffers) before passing buffers to Three.js `BufferAttribute` — never attach raw `.subarray()` views of WASM memory.
4. Always release every allocated buffer with `exports.blood_free(ptr, byteSize)` inside a `finally` block.

## ABI v1 (Frozen — 100% Backward Compatible)

| Export | Contract |
| --- | --- |
| `blood_verify_blueprint()` | Zero on success. Error bits 1, 2, 4, 8, 16 and 32 indicate E–W, N–S, Ulam stairs, Ta'im, courts and amah ratios respectively. |
| `blood_kedushah_level(era, x, z, flags)` | Paving-plan level in amos, including the outside sentinel 0. Era IDs 0–5 are Third, Herod, Ezra, First, Shiloh and Mishkan. Height-dependent exceptions remain in TypeScript. |
| `blood_terrain_height(x, z)` | Smooth approximation of Jerusalem relief in metres. The detailed surveyed terrain and tunnels remain authoritative for walking. |
| `blood_terrain_normal(x, z, out)` | Writes three f64 components, returns 1 on success or 0 for a short buffer. |
| `blood_walk_step(x, y, z, dx, dz, radius, walls, out)` | Amos. Each f64 wall is `[x0,z0,x1,z1,yMin,yMax]`, active for `yMin <= y < yMax`. Writes three f64 coordinates, retaining y, and returns the number of blocked substeps. |
| `blood_build_bayis_shlishi_counts(flags, counts)` | Writes two u32 values `[V,I]` and returns 6, or 0 for short output. |
| `blood_build_bayis_shlishi(flags, amah_m, pos, norm, uv, idx, meta)` | Takes f32 slices of lengths 3V, 3V and 2V followed by u32 slices of lengths I and 24. Returns V or 0 on insufficient capacity. Use the same flags as the count query. |

## ABI v2 (Phase 2 Geometry, LOD & Terrain Kernels)

All v2 kernels return `0` on success and non-zero on error (`1` invalid parameters / short `out_counts`, `2` short input buffer, `3` short output buffer, `4` out-of-range index or non-finite geometry). Each slice argument is passed as `(ptr, elemCount)` on wasm32.

| Export | Contract |
| --- | --- |
| `blood_weld_indexed(v_count, idx_count, pos, norm, uv, idx, out_pos, out_norm, out_uv, out_idx, out_counts)` | Exact IEEE-754 Float32 FNV-1a vertex deduplicator matching `weldIndexedGeometry` in `src/engine/indexedGeometry.ts`. Pass `idx_count = 0` and `(0, 0)` for non-indexed input. Writes `[uniqueVertexCount, outIndexCount]` into `out_counts`, preserving original triangle winding and order. |
| `blood_simplify_grid(v_count, idx_count, cell, pos, norm, uv, idx, out_pos, out_norm, out_uv, out_idx, out_counts)` | Normal-direction-preserving spatial cell LOD simplifier matching `simplifyGeometry(source, cell)` in `src/engine/visibility.ts`. Averages cell centroids, keeps sharp face normal directions separate, drops degenerate triangles, deduplicates cyclic triples, and writes `[uniqueVertexCount, outIndexCount]` into `out_counts`. |
| `blood_build_terrain_mesh(grid_n, half_extent_m, out_pos, out_norm, out_uv, out_idx, out_counts)` | Generates an `(grid_n + 1) × (grid_n + 1)` indexed heightfield mesh (`grid_n ∈ [1, 2048]`) directly from `blood_terrain_height`, central-difference smooth normals, planar `[0, 1]` UVs, and CCW `+Y`-up triangle indices in one WASM call with zero temporary allocations. Writes `[vertexCount, indexCount]` into `out_counts`. |

Each of the six contiguous builder buckets has four u32 values `[vertexOffset,vertexCount,indexOffset,indexCount]`. The order is limestone, marble, gold, pavement, bronze, cedar. Indices are **global**. Subtract the vertex offset when slicing into separate meshes. Positions are metres, +X east, +Z south and +Y up. The builder emits counterclockwise triangles for front-face rendering.

## Plans and flags

The massing follows the Third House plan in `dimensions.ts` and `specs/shittos.ts`. Yechezkel 40–42 gives the 100-amah square inner court and east, north and south gates. The optional women's court spans x = 100–186. The blueprint separately checks the 187×135 and 135×135 courts and 38 cells of Middos. The twelve Ulam treads follow Middos 3:6. The interior finish is 0.08 amah above the structural floor, with the stone rising another 3/24 amah.

Zero selects the default v1 plan. Flags may be combined with bitwise OR. Keeping bit `512` cleared preserves 100% bit-identical v1 output.

| Bit value | Option |
| --- | --- |
| 1 | Women's court (`Ezras Nashim`) with four corner chambers and fifteen semicircular steps |
| 2 | Soreg and Chel |
| 4 | Open western yard |
| 8 | Omit the static altar and ramp when the host supplies live vessels |
| 16 | 500-kanim Mount boundary for zone classification only |
| 32 | East-facing ramp |
| 64 | Twenty-amah Ulam portal |
| 128 | Sixty-amah gate pillars |
| 256 | Western Foundation Stone placement |
| 512 | Detailed Parametric Masonry: ashlar pilasters & corner quoins, 4-wing 16-faceted fluted double colonnades with bases/capitals, straight-jambed Ulam portal under 5 *Amaltraos* beams, Golden Vine (*Gefen*) on *klonsaos* poles at the Heichal doorway, gold Heichal & Devir coffered ceilings, bare dressed limestone patch behind inner Heichal doors (*Middos* 4:1), plain 3-amah *Ma'akeh* parapet + 1-amah dark iron *Koleh Orev* strip, flat court wall parapets, stepped Ulam stair cheek walls, crossed diagonal *Soreg* lattice, 38 three-story *Tza'os* chambers, and clean isotropic `[0, 1]` flat-UV Sanctuary floor bays |
