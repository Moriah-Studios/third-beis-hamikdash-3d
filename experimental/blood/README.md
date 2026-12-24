# Experimental Blood WASM

This standalone package uses **Blood 0.0.21, a pre-alpha compiler**. The website can use the checked-in binary without installing Blood. No host imports or unsafe pointers are needed. The package has no renderer, application state, network access or filesystem dependency at runtime.

## Rebuild

Install the repository dependencies with `npm ci`. Put Blood 0.0.21, Clang 19 and `wasm-ld` on PATH. For a portable Blood installation, set `BLOOD_HOME` to the installation root. Run these from the repository root.

```sh
npm run build:blood
node experimental/blood/verify.mjs
```

The build runs `blood check`, `blood lint`, `blood test` and `blood build --target wasm32-unknown-unknown --emit cdylib --release --opt 3`. The compiler exports linear memory automatically. Only after Node verifies the candidate does the script replace `public/wasm/mikdash-blood.wasm`. The second command independently checks the committed binary with no compiler. It tests the size limits, imports, all seven exports, agreement with the six TypeScript paving plans, bucket ranges, winding, normals, and the Foundation Stone.

## ABI v1

Call `__wasm_call_ctors()` once per instance. Each slice is two wasm32 arguments, a byte address and an **element count**. Use disjoint buffers from `blood_alloc(byteSize, 16)`, check the pointer for zero, and release with `blood_free(pointer, byteSize)`. Recreate views of `memory.buffer` after allocation or building because memory can grow. Copy the exact ranges with `.slice()` before releasing them.

| Export | Contract |
| --- | --- |
| `blood_verify_blueprint()` | Zero on success. Error bits 1, 2, 4, 8, 16 and 32 indicate E–W, N–S, Ulam stairs, Ta'im, courts and amah ratios respectively. |
| `blood_kedushah_level(era, x, z, flags)` | Paving-plan level in amos, including the outside sentinel 0. Era IDs 0–5 are Third, Herod, Ezra, First, Shiloh and Mishkan. Height-dependent exceptions remain in TypeScript. |
| `blood_terrain_height(x, z)` | Smooth approximation of Jerusalem relief in metres. The detailed surveyed terrain and tunnels remain authoritative for walking. |
| `blood_terrain_normal(x, z, out)` | Writes three f64 components, returns 1 on success or 0 for a short buffer. |
| `blood_walk_step(x, y, z, dx, dz, radius, walls, out)` | Amos. Each f64 wall is `[x0,z0,x1,z1,yMin,yMax]`, active for `yMin <= y < yMax`. Writes three f64 coordinates, retaining y, and returns the number of blocked substeps. |
| `blood_build_bayis_shlishi_counts(flags, counts)` | Writes two u32 values `[V,I]` and returns 6, or 0 for short output. |
| `blood_build_bayis_shlishi(flags, amah_m, pos, norm, uv, idx, meta)` | Takes f32 slices of lengths 3V, 3V and 2V followed by u32 slices of lengths I and 24. Returns V or 0 on insufficient capacity. Use the same flags as the count query. |

Each of the six contiguous buckets has four u32 values `[vertexOffset,vertexCount,indexOffset,indexCount]`. The order is limestone, marble, gold, pavement, bronze, cedar. Indices are **global**. Subtract the vertex offset when slicing into separate meshes. Positions are metres, +X east, +Z south and +Y up. The builder emits counterclockwise triangles for front-face rendering.

## Plans and flags

The low-detail massing follows the Third House plan in `dimensions.ts` and `specs/shittos.ts`. Yechezkel 40–42 gives the 100-amah square inner court and east, north and south gates. The optional women's court spans x = 100–186. The blueprint separately checks the 187×135 and 135×135 courts and 38 cells of Middos. The twelve Ulam treads follow Middos 3:6. The interior finish is 0.08 amah above the structural floor, with the stone rising another 3/24 amah.

Zero selects the default plan. Pass 1 for the women's court with its four corner chambers and fifteen semicircular steps. Additional flags may be combined with bitwise OR.

| Bit value | Option |
| --- | --- |
| 2 | Soreg and Chel |
| 4 | Open western yard |
| 8 | Omit the static altar and ramp when the host supplies live vessels |
| 16 | 500-kanim Mount boundary for zone classification only |
| 32 | East-facing ramp |
| 64 | Twenty-amah Ulam portal |
| 128 | Sixty-amah gate pillars |
| 256 | Western Foundation Stone placement |
