# Performance Profiling & Monotonic Architecture Ratchet

This guide documents the repository's two lightweight diagnostic tools for defending **Article VI** rendering budgets (Mobile/Quest/WebGL2 through Desktop WebGPU) and **Articles I–V** architectural invariants:

1. **Monotonic Architecture Ratchet** (`scripts/ratchet.mjs` + `ratchet.json`) — zero-dependency downward-only ceiling guardrails.
2. **Fragment-Overdraw Heatmap & GPU Timer Profiler** (`scripts/profile-overdraw.mjs`) — headless WebGL2 overdraw heatmap, draw-call breakdown, and `EXT_disjoint_timer_query_webgl2` frame timing.

---

## 1. Monotonic Architecture Ratchet

`ratchet.json` stores downward-only ceilings on key engine, shader, and content metrics. Counts may stay flat or decrease; exceeding any ceiling exits with status `1`.

### Usage

```bash
# Check current counts against ratchet.json ceilings
npm run ratchet

# Lock in improvements (lowers any ceiling where current < ceiling; never raises)
npm run ratchet -- --lower

# Machine-readable JSON output (CI / dashboards)
npm run ratchet -- --json

# Show per-file breakdown for non-zero metrics
npm run ratchet -- --verbose
```

### Tracked Metrics

| Metric | Scope | Goal |
| --- | --- | --- |
| `pointLightConstructors` | `new THREE.PointLight(` in `src/` | Keep WebGL2 forward fragment loops bounded (Article VI.2). |
| `tslFallbackSites` | `tslFallback = true` in `src/materials/tslShaders.ts` | Drive toward `0` for full WebGPU/TSL parity (Article VI.5). |
| `rawShaderMaterials` | `new THREE.ShaderMaterial(` in `src/` | Consolidate bespoke shaders into shared/TSL-bridged materials. |
| `doubleSideMaterials` | `THREE.DoubleSide` in `src/` | Keep opaque architecture `FrontSide` for Early-Z; limit double-sided rendering to thin foliage/cloth/VFX cards (Article VI.3). |
| `forbiddenReferences` | Forbidden third-party aggregator / non-traditional translation / invalid 10-step Ulam references across `src/` and `docs/` | Strictly `0` (Article I.2). |
| `latinInHebrewData` | Latin `[A-Za-z]` letters inside Hebrew fields of `src/data/sourcesHe.ts` & `src/data/changelog.ts` | Strictly `0` (Article IV.2). |
| `tsIgnoreDirectives` | `@ts-ignore` / `@ts-nocheck` in `src/` | Strictly `0`. |

Whenever a refactor reduces a metric below its ceiling, `npm run ratchet` prints an `IMPROVED` status and reminds you to run `npm run ratchet -- --lower` to lock in the gain.

---

## 2. Fragment-Overdraw Heatmap & GPU Timer Profiling

`scripts/profile-overdraw.mjs` serves the existing `dist/` bundle via `vite preview`, opens headless Chromium via Playwright, steps across key VFX-heavy camera views, and writes per-view PNGs plus `overdraw-report.json`.

### Usage

```bash
# Default run (medium quality, views: azarah,kiyor,heichal -> /tmp/overdraw)
npm run profile:overdraw

# Compare quality tiers side by side
npm run profile:overdraw -- --quality=low --out=/tmp/overdraw-low
npm run profile:overdraw -- --quality=medium --out=/tmp/overdraw-medium
npm run profile:overdraw -- --quality=high --out=/tmp/overdraw-high

# Custom views, port, or stats-only fallback
npm run profile:overdraw -- --views=azarah,kiyor,heichal,ketores,mount --port=4173
npm run profile:overdraw -- --mode=stats --out=/tmp/overdraw-stats

# Measure real hardware GPU frame time via EXT_disjoint_timer_query_webgl2
npm run profile:overdraw -- --gpu --quality=high --out=/tmp/overdraw-gpu
```

### CLI Options

| Flag | Default | Description |
| --- | --- | --- |
| `--quality` | `medium` | Quality preset (`low`, `medium`, `high`, `ultra_low`, `ultra`). |
| `--views` | `azarah,kiyor,heichal` | Comma-separated presets (`azarah`, `kiyor`, `heichal`, `ulam`, `ketores`, `devir`, `water`, `mount`) or numeric timeline seconds (`t=30`). |
| `--out` | `/tmp/overdraw` | Output directory for heatmaps/previews and `overdraw-report.json`. |
| `--port` | auto free port | Port passed to `vite preview --host 127.0.0.1 --strictPort`. |
| `--mode` | `auto` | `auto` (uses 7-band overdraw pass if `debugProfileScene` is exposed, else falls back to `stats`), `overdraw`, or `stats`. |
| `--width` / `--height` | `960` / `540` | Diagnostic viewport and readback resolution. |
| `--gpu` | `false` | Launches Chromium without SwiftShader flags so real hardware GPUs expose `EXT_disjoint_timer_query_webgl2`. |

---

## 3. Optional 3-Line `debugProfileScene` Hook (`src/main.ts`)

By default, if `window.__TEMPLE_APP__` does not expose raw Three.js objects in `dist/`, `profile-overdraw.mjs` gracefully falls back to `--mode=stats` (reporting `getStats()` triangles/calls/programs, WebGL2 opaque vs blended / depth-write-off draw-call counts, CPU `renderFrame` ms, GPU timer status, and viewport screenshots).

To enable the full **7-band fragment-overdraw heatmap pass**, expose a tiny diagnostic getter on `window.__TEMPLE_APP__` in `src/main.ts` (and rebuild `dist/`):

```ts
// Inside boot() return object (and forwarded on window.__TEMPLE_APP__):
debugProfileScene: () => ({ THREE, renderer: engine.renderer, scene: engine.scene, camera: engine.camera }),
```

When present, the profiler:
1. Sets non-VFX opaque meshes (and the sky dome) to `colorWrite = false` while keeping `depthWrite = true` so stone architecture, columns, and walls occlude behind-wall VFX accurately.
2. Replaces transparent / additive / `depthWrite: false` / alpha-card VFX meshes (handling regular `Mesh`, `InstancedMesh`, `Sprite`, and `Points`) with a linear additive `1/255` counter shader rendered into an offscreen `WebGLRenderTarget` (`NoToneMapping`, `LinearSRGBColorSpace`).
3. Reads back exact per-pixel fragment hit counts (`0..255`), restores every material and renderer flag cleanly, and writes a colorized 7-band PNG per view.

---

## 4. Interpreting the 7-Band Heatmap & Overdraw Budgets

Each pixel's color corresponds to the number of VFX/transparent fragment writes that passed the depth test on that pixel:

| Band | Hits / Pixel | Color | Meaning |
| --- | --- | --- | --- |
| `0` | `0` | Black (`#000000`) | Pure opaque / sky — zero transparent overdraw. |
| `1` | `1` | Deep Blue (`#1030a8`) | Single transparent layer (ideal for water, sunbeams, single-card smoke). |
| `2` | `2` | Cyan (`#00c6e8`) | Light overlap (two layers, e.g. fire core + smoke skirt). |
| `3-4` | `3–4` | Green (`#24cc54`) | Moderate overlap — healthy budget on desktop & mid-tier mobile. |
| `5-8` | `5–8` | Yellow (`#f5da1c`) | Elevated fill cost — acceptable only in small screen-area cores (Altar fire heart, Menorah lamps). |
| `9-16` | `9–16` | Orange (`#f58014`) | Hot spot — investigate billboard stacking or oversized transparent quads on `low` / Quest tiers. |
| `17+` | `17+` | Red (`#e81818`) | Severe overdraw — tile-based mobile/Quest GPUs will stall on fragment bandwidth. |

### Key Metrics & Target Guidelines (Article VI.2)

- **`mean`**: Average VFX fragment hits across the entire viewport (`sumHits / totalPixels`).
  - **Mobile / Quest (`low`)**: aim for `<= 0.35x` in `azarah`, `<= 0.25x` in `kiyor` and `heichal`.
  - **Desktop (`medium` / `high`)**: aim for `<= 0.80x` across focal VFX views.
- **`onCovered`**: Average hits *only* across pixels with `>= 1` VFX hit (`sumHits / coveredPixels`). Reveals dense local stacking even when an effect occupies a small screen fraction.
  - Target `<= 3.0x` on `low` and `<= 4.5x` on `medium`/`high`.
- **`peak`**: Maximum hits on any single pixel.
  - Target `<= 8` on `low` and `<= 16` on `medium`/`high`. Any `17+` (red) cluster signals redundant fire slices, overlapping sunbeam cones, stacked Ketores puffs, torch halos, or dense double-sided foliage cards that should be trimmed or merged into tighter alpha-clipped geometry.
- **`coveredPct`**: Percentage of viewport pixels touched by at least one VFX fragment. Watch out for full-screen invisible/low-alpha quads (sunbeam sheets, mist planes, rain curtains) that inflate `coveredPct` above `40%` on mobile.

### Common Culprits to Check First

- **Altar fire slices (`azarah`)**: Trim stacked flame cards on `low`, tighten UV alpha masks, and prefer volume-plume shaders over 10+ overlapping billboards.
- **Sunbeams (`azarah`, `heichal`)**: Cull or fade sunbeam cones when viewed edge-on where 4+ shafts align along one ray.
- **Ketores & torches (`heichal`, `ketores`)**: Cap simultaneous smoke sprites and keep `depthTest: true` so walls occlude hidden plumes.
- **Foliage (`mount`)**: Keep alpha-tested olive/cypress cards tightly trimmed to leaf silhouettes to minimize empty transparent pixels.

---

## 5. `EXT_disjoint_timer_query_webgl2`: Hardware GPU vs SwiftShader

The profiler automatically probes `gl.getExtension('EXT_disjoint_timer_query_webgl2')` on the live WebGL2 context and brackets a single `renderFrame()` inside `TIME_ELAPSED_EXT`:

- **Headless SwiftShader (default without `--gpu`)**: SwiftShader usually does not expose `EXT_disjoint_timer_query_webgl2`, so `gpuTiming` gracefully reports `{ "status": "unavailable", "gpuMs": null, "reason": "EXT_disjoint_timer_query_webgl2 not exposed" }`. Even if a software driver exposes it, CPU rasterization timings do not reflect mobile/desktop GPU fill-rate costs — rely on the **overdraw heatmap**, **draw-call breakdown**, and **triangle counts** when running on SwiftShader.
- **Real hardware GPU (`--gpu` on a workstation/laptop with ANGLE/Vulkan/Metal/D3D11)**: Chromium exposes hardware timestamp queries (subject to browser timer quantization and disjoint checks). Use `gpuTiming.gpuMs` alongside `overdraw.mean` / `overdraw.peak` to verify before/after shader and VFX optimizations on the target hardware tier.

---

## 6. Transition Hitch & Shader-Program Diff Profiling (`--mode=transitions`)

To catch first-draw shader-compilation stalls across interactive transitions (era switches, lighting changes, Sanctuary cutaway, Matmoniyos vault, Shittah presets, Keilim Studio open/reopen, festival events, and 3D stories), run `profile-overdraw.mjs` in `transitions` mode:

```bash
# Run all interactive transition presets (writes transitions-report.json)
npm run profile:transitions -- --quality=medium --out=/tmp/transitions-profile

# Run a targeted subset of transitions
node scripts/profile-overdraw.mjs --mode=transitions --transitions=era_bayis_sheni,studio_open_menorah,studio_reopen_menorah,story_chanukah --out=/tmp/transitions-subset
```

### Additional CLI Flag

| Flag | Default | Description |
| --- | --- | --- |
| `--transitions` | `all` | Comma-separated preset keys to execute in `--mode=transitions` (e.g. `era_bayis_sheni,cutaway_on,studio_reopen_menorah`). |

### How to Read `transitions-report.json`

| Field | Meaning |
| --- | --- |
| `transitionMs` | Wall-clock duration of the async transition API call itself (includes lazy imports and internal `settleScene()` renders). |
| `firstRenderMs` / `steadyRenderMs` | Duration of the first explicit `renderFrame()` after the transition vs. the median of 3 subsequent steady-state frames. |
| `firstFrameHitchMs` | `firstRenderMs - steadyRenderMs`; flags first-draw CPU/GPU spikes beyond steady-state cost. |
| `totalCompileShader` / `totalLinkProgram` | Count of `gl.compileShader` and `gl.linkProgram` calls observed across both the transition call and the first explicit `renderFrame()`. |
| `totalCompileMs` | Combined CPU time spent inside `compileShader` + `linkProgram` during the transition and first render. |
| `deltaPrograms` | Change in `renderer.info.programs.length` (`programsAfter - programsBefore`). Persistent positive deltas on repeated toggles (e.g. `studio_reopen_menorah`) indicate unnecessary program recompilation. |
| `addedPrograms` | Newly registered WebGL programs (`name`, `usedTimes`, extracted `keyTags` such as `TB_*` / `NUM_POINT_LIGHTS` / `customProgramCacheKey`, and truncated `cacheKey`). |
| `addedMaterials` | Newly visible material signatures (`name`, `type`, `cacheKey`, sorted `defines`, `hasOBC`) capped at 40 entries per transition (`addedMaterialsTotal` holds the full count). |
