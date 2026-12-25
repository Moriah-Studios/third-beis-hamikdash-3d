# Experimental Blood WASM

This standalone package uses **Blood 0.0.21, a pre-alpha compiler**. The website can use the checked-in binary without installing Blood. No host imports or unsafe pointers are needed. The package has no renderer, application state, network access or filesystem dependency at runtime.

## Rebuild & Benchmark

Install the repository dependencies with `npm ci`. Put Blood 0.0.21, Clang 19 and `wasm-ld` on PATH. For a portable Blood installation, set `BLOOD_HOME` to the installation root. Run these from the repository root.

```sh
node scripts/sync-blood-specs.mjs --check
npm run build:blood
node experimental/blood/verify.mjs
npm run build
node scripts/test-blood-shittos.mjs
node experimental/blood/bench_geometry.mjs
```

The build regenerates `dimensions.blood` from `src/data/dimensions.ts` and `shittos_gen.blood` from the specs of the Shittos, runs `blood check`, `blood lint`, `blood test`, and compiles `blood build --target wasm32-unknown-unknown --emit cdylib --release --opt 3`. The compiler exports linear memory automatically. Only after Node verifies the candidate does the script replace `public/wasm/mikdash-blood.wasm`. `verify.mjs` independently checks the committed binary with no compiler: size limits, zero imports, all v1 and Phase 2 exports, 44,016 Kedushah parity comparisons across six eras, exact JS parity for welding and LOD simplification, terrain heightfield winding/normals, detailed parametric masonry, and every reading alone and in pairs. The binary may take up to 160,000 bytes, or 45,000 with gzip. It takes 147,671 and 39,476 (`gzip -9`).

## Compiled Shittos

`scripts/sync-blood-specs.mjs` compiles the declarative specs into tables of numbers in `shittos_gen.blood`. Without an argument it writes both generated files. With `--check` it writes nothing, and exits with 1 when a file differs from its source. Do not edit the generated files.

| Source | Table |
| --- | --- |
| `SHITTAH_SPECS.devir_40` in `src/specs/shittos.ts` | `DEVIR_40_PLAN` |
| `SHITTAH_SPECS.ritzpah_on_columns` in `src/specs/shittos.ts` | `RITZPAH_COLUMNS_PLAN` |
| `RAMCHAL_334_SPEC` in `src/specs/ramchalMasterPlan.ts` | `RAMCHAL_334_PLAN` |
| `LISHKOS_RAMCHAL` in `src/data/dimensions.ts` | `LISHKOS_PILLARS_PLAN` |
| The steps and the kitchens in `src/data/dimensions.ts` | `STEP_WINGS`, `NORTH_KITCHEN`, `NORTH_KITCHEN_COMPACT` |

A row is `[kind, x0, x1, y0, y1, z0, z1, copies, dx, dz]` in canonical amos. `kind` is the bucket of the material, plus 8 for a round shaft. A row with more than one copy stands for an even run. A wall with holes becomes the boxes around the holes. The compiler stops with an error at a primitive or a material that it does not know.

| Material | Bucket |
| --- | --- |
| `jerusalemLimestone` | limestone |
| `avneiShish`, `avneiKachal` | marble |
| `pureGold`, `goldCheruvimRelief` | gold |
| `courtyardPavement` | pavement |
| `corinthianBronze` | bronze |
| `lebanonCedar` | cedar |

The readings `ezras_nashim_third`, `soreg_chel`, `open_yard` and `gate_eilim_60` predate the compiler. Their flag values are unchanged. The Heichal doors are also built directly in `builder.blood`.

`scripts/test-blood-shittos.mjs` compares the boxes and shafts of each spec with the built masonry, builds the plan of all 15 presets, checks separate digests for the frozen v1 masks (0–511) and detailed plans (512–1023), and switches through the readings in Chromium. It checks both sides of the clerestory, the ten window openings, the two door readings and restoration of the standard doors when Blood is turned off. `--no-browser` leaves out the last part. `--screenshots <folder>` keeps a picture of each reading.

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

Zero selects the default v1 plan. Flags may be combined with bitwise OR. Masks 0–511 preserve bit-identical v1 output.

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
| 512 | Detailed Parametric Masonry: ashlar pilasters & corner quoins, 4-wing 16-faceted fluted double colonnades with bases/capitals, straight-jambed Ulam portal under 5 *Amaltraos* beams, Golden Vine (*Gefen*) on *klonsaos* poles at the Heichal doorway, gold Heichal & Devir coffered ceilings, marble clerestory with gold lining facing the Heichal, bare dressed limestone behind the Tanna Kamma’s inner Heichal doors (*Middos* 4:1), plain 3-amah *Ma'akeh* parapet + 1-amah dark iron *Koleh Orev* strip, flat court wall parapets, stepped Ulam stair cheek walls, crossed diagonal *Soreg* lattice, 38 three-story *Tza'os* chambers, and clean isotropic `[0, 1]` flat-UV Sanctuary floor bays |
| 1024 | Devir of 40 amos |
| 2048 | Sacred chambers of the Ramchal: two blocks with pillars |
| 4096 | The Ramchal's whole plan, *Mishkanei Elyon*. It has its own Outer Court, so it clears bits 2, 4, 128, 8192 and 32768 |
| 8192 | Slats of cedar in the Soreg. Includes bit 2 |
| 16384 | Steps across the whole women's court (*Tiferes Yisrael*): a straight wing on each side of the half round. Includes bit 1 |
| 32768 | Floor of the Outer Court on columns |
| 65536 | Roof without the blade, for the iron plates of Rashi. The host lays the plates |
| 131072 | Roof without the blade, and nothing in its place. No reading uses it |
| 262144 | No sacred chambers, for the stepped ones of the Malbim. The host builds them |
| 524288 | Rabbi Yehudah’s folding Heichal doors (`heichalDoorsRabbiYehudah`) |

In the detailed House, the walls above the *Ta’im* have marble outer faces and window reveals. The same blocks carry gold on the inward face at |z| = 10. The five windows on each side stay open (*Yechezkel* 41:16).

For the Tanna Kamma, the inner doors lie against the bare stone of the eastern wall. For Rabbi Yehudah, the wall stays gilded and all four doors fold within the doorway (*Middos* 4:1, Rambam’s commentary there, *Yechezkel* 41:24). Each jamb spans ½ amah of post, two folded doors of 2½ amos each and ½ amah of post. The eight half-leaves leave a passage 9½ amos wide.

`bloodPlan(shittah)` in `src/engine/bloodWasm.ts` turns the choices of a viewer into a mask. It returns `null` only for a choice that it does not know. The host keeps the fine trim of the Ramchal plan (arches, reeds, palms), which no spec describes.
