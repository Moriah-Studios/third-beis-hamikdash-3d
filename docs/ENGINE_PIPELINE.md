# Web → Native Engine (Godot / Unity) Export Pipeline & WebGPU Roadmap

This repository uses its TypeScript Torah data (`src/data/*.ts`) and procedural Three.js builders (`src/builders/*.ts`) as a **Single Source of Truth**. The headless export pipeline (`scripts/export-engine-pack.mjs`) compiles those live modules into an engine-agnostic asset and data package (`out/engine-pack/`) that native **Godot 4.3+** and **Unity URP** projects consume directly—with zero manual duplication of Torah dimensions, citations, Hebrew/English text, or 3D meshes.

---

## Architecture Overview

```mermaid
flowchart LR
    SSOT["TypeScript Single Source of Truth\n(src/data/*.ts + src/builders/*.ts)"]

    WEB["Web Runtime\n(Three.js WebGL2 / WebGPU Probe + PWA)"]
    CLI["Headless Exporter\n(scripts/export-engine-pack.mjs)"]

    PACK["out/engine-pack/\n(manifest.json + LICENSE + data/*.json + models/*.glb)"]

    GODOT["Godot 4.3+\n(engines/godot/ — Desktop / Mobile / Quest OpenXR)"]
    UNITY["Unity URP\n(engines/unity/ — Desktop / Mobile / Quest / VisionOS)"]

    SSOT --> WEB
    SSOT -->|"Stage 1: Vite SSR JSON"| CLI
    WEB -->|"Stage 2: Headless Chromium GLB"| CLI
    CLI --> PACK
    PACK -->|"Right-handed glTF 2.0 (1:1)"| GODOT
    PACK -->|"glTFast (auto X-axis flip)"| UNITY
```

---

## CLI Usage

The exporter is wired into `package.json` as `export:engine`. Stage 2 GLB optimization uses `@gltf-transform/*`, `meshoptimizer`, and `sharp` (installed as devDependencies) to apply `dedup`/`prune`, core glTF 2.0 PBR texture optimization (`--textures=auto`), and `EXT_meshopt_compression` + `KHR_mesh_quantization` by default; Playwright + Chromium are only needed when exporting `.glb` models:

```bash
# Fast data-only build (<2s): emits manifest.json, LICENSE, and all 10 data/*.json files
npm run export:engine -- --data-only

# Full compressed export (default: EXT_meshopt_compression + core JPEG/PNG textures)
npm run build
npm run export:engine

# Godot 4.3+ optimized export (dedup/prune + core JPEG/PNG textures, zero geometry/texture extensions)
npm run export:engine -- --no-meshopt

# Export all 6 historical & prophetic eras + all 6 Keilim (compressed)
npm run export:engine -- --all-eras

# Uncompressed raw GLB export (disables both geometry & texture compression)
npm run export:engine -- --no-compress

# WebP texture mode (EXT_texture_webp for Three.js / Web / Blender)
npm run export:engine -- --textures=webp

# Custom selection and output directory
npm run export:engine -- \
  --eras=bayis_shlishi,bayis_rishon \
  --keilim=aron_habris,menorah,shulchan \
  --out=out/custom-pack

# Eras only (skip Keilim Studio GLBs) on a custom local preview port
npm run export:engine -- --all-eras --no-keilim --port=4195

# Validate an exported pack (LICENSE, manifest SHA-256s, GLB headers, copyright, kli-part-* nodes)
node scripts/validate-engine-pack.mjs out/engine-pack
```

### CLI Flags

| Flag | Default | Description |
| :--- | :--- | :--- |
| `--out=<dir>` | `out/engine-pack` | Destination directory for the compiled pack. |
| `--data-only` | `false` | Skip headless Chromium `.glb` capture; emit `manifest.json`, `LICENSE`, and `data/*.json` only. |
| `--eras=<list>` | `bayis_shlishi,bayis_sheni` | Comma-separated era IDs to export as `models/eras/<id>.glb`. |
| `--all-eras` | `false` | Export all 6 eras: `mishkan`, `shiloh`, `bayis_rishon`, `bayis_sheni_ezra`, `bayis_sheni`, `bayis_shlishi`. |
| `--keilim=<list>` | All 6 Keilim | Comma-separated vessel IDs: `aron_habris`, `menorah`, `shulchan`, `mizbeach_hazahav`, `kiyor`, `mizbeach_haolah`. |
| `--no-keilim` | `false` | Skip Keilim Studio `.glb` exports. |
| `--no-meshopt` | `false` | Skip `EXT_meshopt_compression` + `KHR_mesh_quantization` (Godot 4.3+ compatible) while keeping `dedup`/`prune` and texture compression. |
| `--textures=<mode>` | `auto` | PBR texture compression: `auto` (core glTF 2.0 JPEG for opaque non-normal maps + lossless PNG for normal/alpha maps, zero extra extensions), `webp` (`EXT_texture_webp`), `png` (lossless PNG recompression), or `none`. |
| `--no-compress` | `false` | Disable all Stage 2 geometry & texture optimization and emit raw untouched `.glb` files. |
| `--port=<port>` | `4185` | Local static HTTP server port used during headless Chromium capture. |

### Output Structure

```text
out/engine-pack/
├── LICENSE                      # Verbatim GNU GPL v3.0 license
├── manifest.json                # Schema version, GPLv3 metadata, coordinates, SHA-256 digests, GPU audit
├── data/
│   ├── dimensions.json          # AMAH, HAR_HABAYIS, AZARAH, HEICHAL, KODESH_HAKODASHIM, ULAM, MIZBEACH_HAOLAH, KIYOR, LEVELS, WALL_COLLIDERS, WATER_PATH, POI_LIST
│   ├── herodianMount.json       # HERODIAN_AMOS, HERODIAN_WORLD_METERS, HERODIAN_WALLS_AMOS
│   ├── eras.json                # TEMPLE_ERAS (6 eras) + ERA_LAYOUT
│   ├── sources.json             # Unified bilingual catalog (122 entries, EN + 100% pure Hebrew)
│   ├── shittos.json             # DEFAULT_SHITTAH, SHITTAH_CONTROLS (12), SHITTAH_PRESETS (8)
│   ├── sequences.json           # AVODAH_SEQUENCES (Yom Kippur & Tamid)
│   ├── events.json              # FESTIVAL_EVENTS (14 festivals), FESTIVAL_SITES, practice labels
│   ├── stories.json             # TANACH_STORIES (6 multi-scene stories)
│   ├── playthroughs.json        # PLAYTHROUGHS, world layouts by era, bystanders, mini-game data
│   └── keilim.json              # 6 inspectable Keilim specs, dimensions, camera presets & 33 sub-parts
└── models/
    ├── eras/<eraId>.glb         # Full architectural era GLB (meters, Y-up, PBR textures baked)
    └── keilim/<kliId>.glb       # Studio vessel GLB preserving `kli-part-<id>` node hierarchy
```

### GLB Optimization & Compression (`EXT_meshopt_compression` + PBR Textures)

By default, Stage 2 runs a lossless/near-lossless glTF-Transform pipeline (`@gltf-transform/core`, `@gltf-transform/extensions`, `@gltf-transform/functions`, `meshoptimizer`, and `sharp`) on every captured `.glb`:

1. **`dedup()`** — Deduplicates identical accessors, meshes, materials, and embedded PBR textures without altering node hierarchies.
2. **`prune({ keepLeaves: true, keepExtras: true })`** — Removes orphaned resources and unused vertex attributes while keeping every named scene node and hierarchy intact.
3. **`textureCompress` (`--textures=auto`, default)** — Uses `sharp` to convert opaque non-normal PBR maps (`baseColorTexture`, `emissiveTexture`, `occlusionTexture`, `metallicRoughnessTexture`) to crisp core glTF 2.0 JPEG (`quality: 88`, `4:4:4` chroma) while keeping normal maps and alpha-channel textures as losslessly recompressed PNG (`effort: 80`). Zero extra glTF texture extensions are required, so textures load universally across Unity, Godot, Blender, and Three.js. (`--textures=webp` enables `EXT_texture_webp` with lossless normal maps; `--textures=png` keeps 100% lossless PNGs.)
4. **`meshopt({ encoder: MeshoptEncoder, level: 'medium' })`** — Reorders vertex/index buffers for cache & compression locality, applies `KHR_mesh_quantization` (14-bit positions, 10-bit normals, 12-bit UVs — zero mesh decimation or topology distortion), and encodes buffer views with **`EXT_meshopt_compression`**. (Omitted with `--no-meshopt` for Godot 4.3+ compatibility.)

**Preservation & verification invariants (enforced on every export and by `scripts/validate-engine-pack.mjs`):**
- Every `kli-part-*` node name and parent/child hierarchy in Keilim `.glb` files is preserved identically so Godot `KeilimStudioController.gd` and Unity `TemplePackLoader.cs` explode/cutaway controllers work unchanged.
- `asset.copyright` (`Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.farbreng.org/LICENSE`) is preserved inside the compressed `.glb` JSON chunk.
- `manifest.json` records top-level `compression` (`"meshopt"` | `"none"`), `textures` (`"auto"` | `"webp"` | `"png"` | `"none"`), and per-model `{ id, path, rawBytes, bytes, compression, textures, sha256 }` so downstream tooling can track exact compression ratios and verify SHA-256 digests.
- Pass `--no-meshopt` for Godot 4.3+ optimized GLBs (`compression: "none"`, `textures: "auto"`, zero required geometry/texture extensions), or `--no-compress` for raw untouched GLBs (`compression: "none"`, `textures: "none"`, `rawBytes === bytes`).

**Measured size savings (headless Chromium export):**

| Asset | Raw GLB | Godot `--no-meshopt` (`none/auto`) | Default (`meshopt/auto`) | Notes |
| :--- | ---: | ---: | ---: | :--- |
| `models/eras/bayis_shlishi.glb` | 166.4 MB | 102.5 MB (**-38.4%**) | **38.4 MB (-76.9%)** | Core glTF 2.0 JPEG+PNG textures (zero texture extensions) + Meshopt geometry |
| `models/keilim/aron_habris.glb` | 9.5 MB | 3.4 MB (**-64.4%**) | **2.6 MB (-72.9%)** | 2.5 MB (`-74.1%`) with `--textures=webp`; all 10 `kli-part-*` nodes preserved |

### Automated Releases (GitHub Actions)

`.github/workflows/engine-pack.yml` builds, validates, archives, and publishes engine packs automatically:
- **Manual builds (`workflow_dispatch`):** Configurable `eras` (comma-separated, `all`, or `none`), `keilim` (comma-separated, `all`, or `none`), `compress` (default `true`; set `false` for Godot 4.3+ `--no-meshopt`), `textures` (`auto`, `webp`, `png`, `none`), and `data_only` (default `false`). Runs with read-only `contents: read` permissions and uploads a `.zip` archive (including `LICENSE`, `manifest.json`, `data/`, and `models/`) plus `.sha256` checksum as a workflow artifact.
- **GitHub Releases (`release: [published]`):** Runs a parallel 2-variant matrix exporting all 6 eras and all 6 Keilim, validating all 12 models with `scripts/validate-engine-pack.mjs`, and attaching **both** verified release packs + `.sha256` checksums via a dedicated `publish-release` job:
  - `third-beis-hamikdash-engine-pack-<tag>-meshopt.zip` — `EXT_meshopt_compression` + core JPEG/PNG textures (Unity URP `glTFast` + `com.unity.meshopt.decompress`, Three.js, web/mobile).
  - `third-beis-hamikdash-engine-pack-<tag>-godot.zip` — `--no-meshopt` + core JPEG/PNG textures, zero required geometry/texture extensions (direct out-of-the-box Godot 4.3+ import).

---

## Coordinate System, Scale & Node Conventions

All geometry and spatial data adhere to a single canonical convention recorded in `manifest.json`:

| Property | Value |
| :--- | :--- |
| **Up Axis** | `+Y` |
| **East / West** | `+X` East, `-X` West |
| **South / North** | `+Z` South, `-Z` North |
| **GLB Unit** | **Meters** (`1 amah = 0.48 m`, `1 tefach = 0.08 m`, `1 etzba = 0.02 m`) |
| **Handedness** | Right-handed (standard glTF 2.0) |

### Engine Coordinate Conversion

- **Godot 4.3+ (Right-Handed, Y-Up, Meters):**
  - `.glb` models import **1:1** with zero axis conversion.
  - Positions from `data/*.json` expressed in **amos** convert via `Vector3(x, y, z) * 0.48`.
- **Unity URP (Left-Handed, Y-Up, Meters):**
  - **glTFast** (`com.unity.cloud.gltfast`) automatically applies the glTF right-handed → Unity left-handed **X-axis mirror** and triangle winding flip on `.glb` import.
  - When reading raw coordinates from `data/*.json` (e.g., `WALL_COLLIDERS`, `POI_LIST`, `WATER_PATH`, or `playthroughs.json` waypoints) in Unity C#, negate `X` to stay aligned with glTFast-imported meshes:
    ```csharp
    const float AmahMeters = 0.48f;
    Vector3 AmosToUnity(float xAmos, float yAmos, float zAmos) =>
        new Vector3(-xAmos * AmahMeters, yAmos * AmahMeters, zAmos * AmahMeters);
    ```
  - For axis-aligned bounds (`minX..maxX`, `minY..maxY`, `minZ..maxZ` in `WALL_COLLIDERS`), swapping and negating `X` produces `[-maxX * 0.48f, -minX * 0.48f]`.

### Keilim Studio Sub-Part Hierarchy

Each `models/keilim/<kliId>.glb` preserves named child nodes (`kli-part-<partId>`) matching `data/keilim.json`:
- `explodeOffset`: `[dx, dy, dz]` displacement in local meters when explode slider `t = 1` (negate `dx` in Unity).
- `xrayShell`: `true` for outer structural shells (e.g., outer gold ark, cedar/acacia housings) that transition to translucent rendering in X-Ray mode.
- `focusOffset`: optional camera target offset in local meters for inspecting individual Halachic parts.

---

## Importing into Godot 4.3+

Target directory convention: `engines/godot/` (Desktop, Android/iOS Mobile, Meta Quest OpenXR).

1. **Copy or symlink the engine pack** into your Godot project:
   ```bash
   mkdir -p engines/godot/assets
   cp -R out/engine-pack engines/godot/assets/engine-pack
   ```
2. **Import `.glb` scenes:**
   - **Important — Compression note for Godot 4.3+:** Godot 4.3's built-in `GLTFDocument` does not register decoders for required `EXT_meshopt_compression` or `KHR_mesh_quantization` extensions and will reject Meshopt-compressed GLBs unless a custom glTF extension plugin is installed or the models are decoded first. For direct out-of-the-box Godot 4 import (both editor `PackedScene` import and runtime `GLTFDocument.append_from_file()`), download the **`-godot.zip`** GitHub Release archive or export locally with **`--no-meshopt`** (keeps `dedup`/`prune` + core glTF 2.0 JPEG/PNG texture savings with zero required extensions):
     ```bash
     npm run export:engine -- --no-meshopt
     ```
     *(Or trigger `.github/workflows/engine-pack.yml` via `workflow_dispatch` with `compress: false`, or pass `--no-compress` for raw untouched GLBs.)*
   - Open the project in Godot 4.3+. Godot automatically imports `models/eras/*.glb` and `models/keilim/*.glb` as `PackedScene`s with PBR `StandardMaterial3D` materials (albedo, metallic/roughness, normal maps).
   - For static architectural eras, either keep `Physics -> Generate Collider` disabled on the raw GLB and spawn lightweight `BoxShape3D` colliders from `data/dimensions.json` (`WALL_COLLIDERS`) for exact parity with the web walker, or selectively enable trimesh collision on stair/ramp meshes.
3. **Load Torah JSON data & Hebrew RTL text:**
   ```gdscript
   var raw := FileAccess.get_file_as_string("res://assets/engine-pack/data/sources.json")
   var sources: Dictionary = JSON.parse_string(raw)
   ```
   - Godot 4 includes HarfBuzz + ICU BiDi text shaping out of the box. Bundle `Frank Ruhl Libre` (from `@fontsource-variable/frank-ruhl-libre`) in your Godot theme and set `Control.layout_direction = Control.LAYOUT_DIRECTION_RTL` for Hebrew mode.
4. **Desktop, Mobile & Meta Quest (OpenXR) profiles:**
   - **Desktop:** `Forward+` renderer, SDFGI or VoxelGI for sanctuary interiors, MSAA 4x.
   - **Mobile & Meta Quest 2/3:** Switch to the `Mobile` renderer, enable `OpenXR` in `Project Settings -> XR`, enable foveated rendering (`XRInterface.VRS`), and keep the camera rig at real-world 1:1 scale (`1 unit = 1 meter`, `1 amah = 0.48 m`).

---

## Importing into Unity URP

Target directory convention: `engines/unity/` (Desktop, Mobile, Meta Quest OpenXR, Apple VisionOS).

1. **Install glTFast & Meshopt Decompressor:**
   - In Unity 2022.3 LTS or Unity 6 (URP template), open **Window → Package Manager → + → Add package by name** and install:
     - `com.unity.cloud.gltfast`
     - `com.unity.meshopt.decompress` *(required by glTFast to decode default `EXT_meshopt_compression` `.glb` files; omit only if exporting raw models via `--no-compress`)*
     - `com.unity.textmeshpro` (for UI)
2. **Place the engine pack in the Unity project:**
   - **Editor-time prefabs (recommended for baked lightmaps):** Copy `out/engine-pack/models/` into `engines/unity/Assets/TemplePack/Models/`. glTFast imports each `.glb` as a URP `Universal Render Pipeline/Lit` prefab with embedded textures.
   - **Runtime streaming (recommended for JSON + on-demand eras):** Copy `out/engine-pack/` into `engines/unity/Assets/StreamingAssets/engine-pack/` and load `.glb` files via `GltfImport.Load()` and `data/*.json` via `UnityWebRequest` / `File.ReadAllText`.
3. **Collisions & Navigable Geometry:**
   - Instantiate `BoxCollider`s directly from `data/dimensions.json` → `WALL_COLLIDERS` using `AmosToUnity()` (with X mirrored) so player movement matches the web app's halachic boundaries and portal gaps.
4. **Hebrew RTL Text (TextMeshPro):**
   - Generate a TextMeshPro Font Asset from `Frank Ruhl Libre` covering Unicode blocks `U+0590–U+05FF` (Hebrew) plus punctuation (`U+2000–U+206F`), and enable `isRightToLeftText` or use an RTL shaping helper (`RTLTMPro`) for mixed Hebrew/digit ratios.
5. **XR Targets (Meta Quest & Apple VisionOS):**
   - **Meta Quest / PCVR:** Enable **OpenXR** in `Project Settings → XR Plug-in Management`, set Stereo Rendering Mode to `Single Pass Instanced`, and configure URP Renderer MSAA 4x.
   - **Apple VisionOS:** Add **Unity PolySpatial** (`com.unity.polyspatial.visionos`), ensure all materials resolve to URP Lit / Shader Graph (which glTFast handles automatically for exported `.glb` models), and present `models/keilim/*.glb` as bounded tabletop volumes alongside full-scale immersive era scenes.

---

## WebGPU & TSL Migration Roadmap

The web runtime runs on Three.js `r187+`, which ships both `WebGLRenderer` and `WebGPURenderer` + Three Shading Language (`three/tsl`).

### Current Architecture (`src/engine/gpuBackend.ts`)

- **Zero startup overhead:** `three/webgpu` is dynamically imported only when explicitly requested via `?renderer=webgpu` and `navigator.gpu` is available.
- **Hardware probe & shader readiness audit:** `probeGpuCapabilities()` and `auditSceneWebGpuReadiness()` inspect `navigator.gpu.requestAdapter()` limits/metadata and traverse the live Three.js scene graph to report:
  - `totalMaterials`, `pbrReadyMaterials`, `glslShaderMaterials`, `glslOnBeforeCompileHooks`, and `readinessPct`.
  - Exposed programmatically via `await window.__TEMPLE_APP__.getGpuReport()` and automatically recorded inside `out/engine-pack/manifest.json` during full exports.
- **Experimental pure-PBR/Node bootstrap:** `tryCreateWebGpuRenderer()` initializes a standalone `WebGPURenderer` for pure-PBR / TSL scenes (such as isolated GLB previews) while safely keeping the primary Temple scene on WebGL2 until legacy GLSL shaders are ported.

### Legacy GLSL Inventory Blocking Primary WebGPU Cutover

The main Temple scene currently relies on **24 custom GLSL `ShaderMaterial`s** and **22 `onBeforeCompile` hooks** (plus optional Keilim Studio backdrop/cutaway shaders) and `EffectComposer` / `GTAOPass`:

| Module(s) | GLSL Mechanism | Visual Responsibility | TSL Replacement Strategy |
| :--- | :--- | :--- | :--- |
| `src/materials/textures.ts`, `src/materials/shaders.ts` | `onBeforeCompile` (3) | World-space ashlar weathering, triplanar/marble variation, prophetic water surface | `MeshStandardNodeMaterial` + `positionWorld` / `normalWorld` TSL node functions |
| `src/materials/shaders.ts`, `src/builders/livingAvodah.ts` | `ShaderMaterial` (11) | Altar fire/sparks/smoke pillar, soot bed, ketores incense shimmer/motes, menorah flame/halo | `MeshBasicNodeMaterial` / `SpriteNodeMaterial` + additive TSL noise nodes |
| `src/engine/scene.ts` | `ShaderMaterial` (4) + `onBeforeCompile` (2) | Atmospheric sky dome, volumetric sanctuary light shafts, horizon stone haze, ground blending | TSL sky/scattering node graph + depth-aware soft volumetric nodes |
| `src/builders/festivalStaging.ts`, `src/builders/avodahSequences.ts` | `ShaderMaterial` (9) + `onBeforeCompile` (6) | Festival torch flames, sound/shofar echo rings, sightline beam, Cloud of Glory, animated cloth/embers | Reusable TSL particle/ring/cloud node factories shared across festivals & Avodah |
| `src/builders/kohanim.ts`, `src/builders/harHabayisLife.ts`, `src/builders/sacredVessels.ts` | `ShaderMaterial` (1) + `onBeforeCompile` (6) | Instanced garment sway, gold sheen, pick proxies | `MeshStandardNodeMaterial` vertex offset + instance attribute nodes |
| `src/builders/presentDayMount.ts`, `src/builders/templeEras.ts`, `src/builders/jerusalemCity.ts` | `ShaderMaterial` (1) + `onBeforeCompile` (10) | Aerial terrain blending, foliage wind sway, cutaway fade, distant city haze | Shared TSL terrain/foliage/fade mixins |
| `src/builders/keilimInspector.ts` | `ShaderMaterial` (2) | Rotunda studio dome & section-plane guide | `MeshBasicNodeMaterial` gradient dome + clipping node |

### Staged Cutover Plan

1. **Phase 1 — Telemetry & Native Bridge (Complete):**
   - `src/engine/gpuBackend.ts` capability probe, scene readiness audit, and `tryCreateWebGpuRenderer()`.
   - `scripts/export-engine-pack.mjs` headless GLB + JSON pipeline for Godot 4 and Unity URP.
2. **Phase 2 — Material Hook Migration (`onBeforeCompile` → TSL):**
   - Replace all 22 core `onBeforeCompile` hooks with shared TSL node builders in `src/materials/tslNodes.ts` so every opaque/architectural material works identically on both WebGL2 and WebGPU backends.
3. **Phase 3 — Custom VFX Migration (`ShaderMaterial` → `NodeMaterial`):**
   - Port the 24 core `ShaderMaterial`s (sky, flames, incense, water, volumetric beams, festival rings/clouds) to `three/tsl`.
   - Move high-count sparks, incense motes, and crowd animation transforms to WebGPU compute shaders where supported (with CPU fallback on WebGL2).
4. **Phase 4 — Post-Processing & Default WebGPU Activation:**
   - Replace `EffectComposer` + `GTAOPass` with Three.js TSL `PostProcessing` (`pass`, `ao`, ACES Filmic tone mapping).
   - Enable `WebGPURenderer` automatically when `readinessPct === 100` and `navigator.gpu` succeeds, keeping WebGL2 as a transparent fallback, and verify frame parity via `scripts/render-stills.mjs`.

---

## Licensing (`GNU GPL v3.0`)

All code, Torah data packs, and exported 3D models are licensed under the **GNU General Public License v3.0 (`GPL-3.0-or-later`)**:

- Every exported `.glb` stamps `asset.copyright` directly in its glTF 2.0 JSON chunk:
  `Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.farbreng.org/LICENSE`
- `scripts/export-engine-pack.mjs` copies the repository's root `LICENSE` file into `<out>/LICENSE` and embeds full SPDX license metadata in `manifest.json`.
- Any downstream Godot or Unity application that distributes the exported `.glb` models, `data/*.json` files, or derived assets must retain `LICENSE` and comply with GNU GPL v3.0.
