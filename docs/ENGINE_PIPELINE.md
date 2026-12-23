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
# Data-only build (about 20 s, no browser): emits manifest.json, LICENSE, and all 12 data/*.json files
npm run export:engine -- --data-only

# The same with --modular adds assemblies.json and colliders.json (14 files). CI runs and validates this on every pull request
npm run export:engine -- --data-only --modular
node scripts/validate-engine-pack.mjs out/engine-pack --expect-mode=data-only --expect-modular=true

# Full compressed export (default: EXT_meshopt_compression + core JPEG/PNG textures)
npm run build
npm run export:engine

# Godot 4.3+ optimized export (dedup/prune + core JPEG/PNG textures, zero geometry/texture extensions)
npm run export:engine -- --no-meshopt

# Export all 6 historical & prophetic eras + core 6 Keilim (compressed)
npm run export:engine -- --all-eras

# Export all 51 Keilim Studio entries (sanctuary, service, music, & archaeological context)
npm run export:engine -- --all-keilim

# Uncompressed raw GLB export (disables both geometry & texture compression)
npm run export:engine -- --no-compress

# WebP texture mode (EXT_texture_webp for Three.js / Web / Blender)
npm run export:engine -- --textures=webp

# Custom selection and output directory (--keilim accepts core, all, or comma-separated IDs)
npm run export:engine -- \
  --eras=bayis_shlishi,bayis_rishon \
  --keilim=aron_habris,menorah,shulchan,magdala_stone_studio \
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
│   ├── sources.json             # Unified bilingual catalog (315 entries, EN + 100% pure Hebrew)
│   ├── shittos.json             # DEFAULT_SHITTAH, SHITTAH_CONTROLS (140), SHITTAH_PRESETS (15)
│   ├── kedushah.json            # Zones, plans and levels of kedushah, and who may enter each
│   ├── sequences.json           # AVODAH_SEQUENCES (Yom Kippur, Tamid & Korbanos)
│   ├── events.json              # FESTIVAL_EVENTS (14 festivals), FESTIVAL_SITES, practice labels
│   ├── stories.json             # TANACH_STORIES (77 multi-scene stories, 308 scenes)
│   ├── playthroughs.json        # PLAYTHROUGHS, world layouts by era, bystanders, lamb inspection & Bikkurim orchard data
│   ├── keilim.json              # 51 inspectable Keilim specs, dimensions, camera presets & sub-parts
│   ├── radiosity.json           # Baked sanctuary light, PBR companion maps & sculpted asset names
│   ├── assemblies.json          # --modular only: which layers and nodes each Shittah shows
│   └── colliders.json           # --modular only: walkable solids of each era and what each Shittah changes
└── models/
    ├── eras/<eraId>.glb         # Full architectural era GLB (meters, Y-up, PBR textures baked)
    └── keilim/<kliId>.glb       # Studio vessel GLB preserving `kli-part-<id>` node hierarchy
```

**Mini-games are not exported.** The 17 hands-on mini-games of the web Playthroughs live in `src/ui/playthroughMinigames.ts` and `src/data/playthroughMinigameText.ts`. `playthroughs.json` holds the steps and world layouts, but of the games only the four lambs to inspect (`SHEEP_CANDIDATES`, `SHEEP_INSPECTION_GUIDE`) and the nine items of the Bikkurim orchard (`BIKKURIM_ORCHARD_ITEMS`). A native app has to build its own version of each game.

**Structures that stand only at times are left out of `colliders.json`.** The Hakhel Bimah has no height on an ordinary day, so the exporter skips it and prints what it skipped. It skips a solid only when every sample of its grid is air.

### GLB Optimization & Compression (`EXT_meshopt_compression` + PBR Textures)

By default, Stage 2 runs a lossless/near-lossless glTF-Transform pipeline (`@gltf-transform/core`, `@gltf-transform/extensions`, `@gltf-transform/functions`, `meshoptimizer`, and `sharp`) on every captured `.glb`:

1. **`dedup()`** — Deduplicates identical accessors, meshes, materials, and embedded PBR textures without altering node hierarchies.
2. **`prune({ keepLeaves: true, keepExtras: true })`** — Removes orphaned resources and unused vertex attributes while keeping every named scene node and hierarchy intact.
3. **`textureCompress` (`--textures=auto`, default)** — Uses `sharp` to convert opaque non-normal PBR maps (`baseColorTexture`, `emissiveTexture`, `occlusionTexture`, `metallicRoughnessTexture`) to crisp core glTF 2.0 JPEG (`quality: 88`, `4:4:4` chroma) while keeping normal maps and alpha-channel textures as losslessly recompressed PNG (`effort: 80`). Zero extra glTF texture extensions are required, so textures load universally across Unity, Godot, Blender, and Three.js. (`--textures=webp` enables `EXT_texture_webp` with lossless normal maps; `--textures=png` keeps 100% lossless PNGs.)
4. **`meshopt({ encoder: MeshoptEncoder, level: 'medium' })`** — Reorders vertex/index buffers for cache & compression locality, applies `KHR_mesh_quantization` (14-bit positions, 10-bit normals, 12-bit UVs — zero mesh decimation or topology distortion), and encodes buffer views with **`EXT_meshopt_compression`**. (Omitted with `--no-meshopt` for Godot 4.3+ compatibility.)

**Preservation & verification invariants (enforced on every export and by `scripts/validate-engine-pack.mjs`):**
- Every `kli-part-*` node name and parent/child hierarchy in Keilim `.glb` files is preserved identically so Godot `KeilimStudioController.gd` and Unity `TemplePackLoader.cs` explode/cutaway controllers work unchanged.
- `asset.copyright` (`Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE`) is preserved inside the compressed `.glb` JSON chunk.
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

Target UPM package: `engines/unity/` (`app.mikdash` — Desktop, Mobile, Meta Quest OpenXR, Apple VisionOS).

1. **Install via Unity Package Manager (Git URL):**
   - In **Unity 6 (URP template)**, open **Window → Package Manager → + → Add package from git URL…** and enter:
     ```text
     https://github.com/Moriah-Studios/third-beis-hamikdash-3d.git?path=/engines/unity
     ```
   - `com.unity.cloud.gltfast` installs automatically and `ThirdBeisHaMikdash.EnginePack.asmdef` automatically defines `GLTFAST` via `versionDefines` (no manual Scripting Define Symbols required).
   - Also install `com.unity.meshopt.decompress` (via **Add package by name** or the setup window below) so glTFast decodes the compressed `-meshopt.zip` GLBs.
2. **One-Click Scene Setup & Engine Pack Delivery:**
   - Open **Tools → Third Beis HaMikdash → Setup Scene & Engine Pack** in the Unity Editor to:
     1. Install `com.unity.meshopt.decompress` if not present.
     2. Generate `Assets/Scenes/Main.unity` wired with `Main Camera`, `Directional Light`, `TemplePackLoader`, `TemplePackAppController`, `TemplePackHud` (responsive dark-gold UGUI HUD with Hebrew RTL visual shaping, 6-Era summaries, Keilim Explode + X-Ray Shell, and 315-entry Torah Sources Drawer), and `TemplePackXrRig` (Meta Quest OpenXR locomotion + Keilim tabletop mode + VisionOS World-Space HUD).
     3. Either download the verified `-meshopt.zip` directly into `Assets/StreamingAssets/engine-pack/` for 100% offline builds, or leave `StreamingAssets` empty so `TemplePackDownloader` downloads and SHA-256-verifies the pack into `Application.persistentDataPath/engine-pack/` on first launch.
3. **Automated Unity Device Builds in GitHub Actions (`.github/workflows/build-unity-apps.yml`):**
   - Create a protected GitHub Environment named **`unity-build`** under **Settings → Environments** (add yourself as Required Reviewer and restrict Deployment Branches to `main`), then store GameCI secrets inside that environment: `UNITY_EMAIL` + `UNITY_PASSWORD` plus either `UNITY_LICENSE` (free Personal `.ulf` via [GameCI activation](https://game.ci/docs/github/activation)) or `UNITY_SERIAL` (Pro/Plus).
   - Run **Build Unity URP Device Apps** via `workflow_dispatch`, selecting `target` (`Android` for phones & Meta Quest `.apk`, `StandaloneWindows64`, `StandaloneLinux64`, `StandaloneOSX`, `iOS`, or `VisionOS` on `macos-15`), optional `bundle_pack=true` for offline binaries, and `release_tag`. All workflow actions are pinned to immutable 40-char commit SHAs with `persist-credentials: false`.
4. **Collisions & Navigable Geometry:**
   - `TemplePackLoader.BuildWallColliders()` instantiates `BoxCollider`s directly from `data/dimensions.json` → `WALL_COLLIDERS` using `AmosToUnityPosition()` (with X mirrored) so player movement matches the web app's halachic boundaries and portal gaps.
5. **Hebrew RTL Text (TextMeshPro):**
   - Generate a TextMeshPro Font Asset from `Frank Ruhl Libre` covering Unicode blocks `U+0590–U+05FF` (Hebrew) plus punctuation (`U+2000–U+206F`), and enable `isRightToLeftText` or use an RTL shaping helper (`RTLTMPro`) for mixed Hebrew/digit ratios.
6. **XR Targets (Meta Quest & Apple VisionOS):**
   - **Meta Quest / PCVR:** Enable **OpenXR** in `Project Settings → XR Plug-in Management`, set Stereo Rendering Mode to `Single Pass Instanced`, and configure URP Renderer MSAA 4x.
   - **Apple VisionOS:** Add **Unity PolySpatial** (`com.unity.polyspatial.visionos`), ensure all materials resolve to URP Lit / Shader Graph (which glTFast handles automatically for exported `.glb` models), and present `models/keilim/*.glb` as bounded tabletop volumes alongside full-scale immersive era scenes.

---

## WebGPU & TSL Migration Roadmap

The web runtime runs on Three.js `r187+`, which ships both `WebGLRenderer` and `WebGPURenderer` + Three Shading Language (`three/tsl`).

### Current Architecture (`src/engine/gpuBackend.ts`, `src/engine/webgpuRuntime.ts`, `src/materials/tslShaders.ts`)

- **Lazy WebGPU/TSL chunks:** `three/webgpu`, `three/tsl`, `src/engine/webgpuRuntime.ts`, and `src/materials/tslShaders.ts` are code-split into dedicated dynamic chunks (`three-webgpu`, `webgpu-tsl`) and are never fetched during default WebGL2 sessions (only minimal renderer capability guards live in the startup bundle). Default WebGL2 sessions render bit-for-bit identically to baseline.
- **Opt-in `?renderer=webgpu` runtime with automatic WebGL2 fallback:**
  - `initWebGpuRuntime()` probes `navigator.gpu.requestAdapter()` before creating any canvas, initializes Three.js r187 `WebGPURenderer` (verifying `WebGPUBackend` without creating an extra WebGL context), sets up WebGPU `PMREMGenerator` environment baking, default AgX tone mapping (`?tm=aces` fallback), visibility-aware directional shadows (skipping redundant shadow passes on static frames), `ClippingGroup` cutaway + highlight/dim support in Keilim 3D Studio, and TSL `RenderPipeline` with HDR `[0, 64]`-clamped `BloomNode` (`medium`+), `FilmicGradeNode`, `GTAONode` contact shade (`high` = 12 samples @ 0.5 scale, `ultra` = 16 samples @ 0.75 scale), `GodraysNode` (`high`+), and Ultra `SSGINode` + `TRAANode` (`samples: 0`, `setMRT(mrt({ output, velocity }))`) + stochastic `SSRNode`, falling back cleanly to `WebGLRenderer` if WebGPU is unavailable or chunk loading fails.
  - `createTslSceneBridge()` provides bespoke WGSL/TSL `NodeMaterial` ports across all 6 eras, Today/Present-Day Mount, Jerusalem City (including animated doves and modern aerial roofs/walls with fins, parapets, glass roughness, and dual-temp evening windows), Kohanim (gemstones, yarn, eyes, tangent-space skin/cloth micro-normals, backlit translucency, distant figures), Living Avodah, all Avodah sequence stages, all 14 Festival sets, terrain aerial haze + valley mist + terrace normals, 5-step volumetric cumulus clouds, sacred fire/incense/water/sunbeam VFX, `tb-macro` v3 wear/splash/ash, and Keilim 3D Studio (`tslFallbackMaterials: 0`, `readinessPct: 100`), while keeping an explicit `tslFallback` marker on catch-all fallback branches so any future unported shader is honestly reported.
- **Hardware probe & shader readiness audit:** `probeGpuCapabilities()` and `auditSceneWebGpuReadiness()` inspect `navigator.gpu.requestAdapter()` limits/metadata and traverse the live Three.js scene graph to report:
  - `activeBackend` (`'webgl2' | 'webgpu'`), `totalMaterials`, `pbrReadyMaterials`, `tslNodeMaterials`, `tslFallbackMaterials`, `glslShaderMaterials`, `glslOnBeforeCompileHooks`, and `readinessPct` (counting only pure PBR + bespoke TSL materials, excluding catch-all fallbacks).
  - Exposed programmatically via `await window.__TEMPLE_APP__.getGpuReport()`.

### Staged Cutover Status

1. **Phase 1 — Telemetry & Native Bridge (Complete):**
   - `src/engine/gpuBackend.ts` capability probe, scene readiness audit, and `tryCreateWebGpuRenderer()`.
   - `scripts/export-engine-pack.mjs` headless GLB + JSON pipeline for Godot 4 and Unity URP.
2. **Phase 2 & 3 — Core Lazy TSL `NodeMaterial` Library & Opt-in `?renderer=webgpu` Pipeline (Complete):**
   - `src/materials/tslShaders.ts` and `src/engine/webgpuRuntime.ts` with WebGPU shadows, Keilim Studio `ClippingGroup` cutaway, HDR-clamped `BloomNode`, and automatic WebGL2 fallback.
3. **Phase 4 — Full TSL Shader Parity & WebGPU `GTAONode` Contact Shade (Complete):**
   - Ported all 30 remaining secondary builder shaders/hooks (Kohanim, Jerusalem City doves & aerial buildings, all 6 eras, Present-Day Mount + hillside clearing, Living Avodah, Avodah Sequences, and all 14 Festival sets) plus terrain haze, valley mist, terrace normals, and linear charcoal coal embers (`readinessPct: 100`, `tslFallbackMaterials: 0`).
   - Added WebGPU `GTAONode` contact shade for `high`/`ultra` tiers, in-place pipeline effect updates, and static-frame shadow pass skipping.
4. **Phase 5, 6 & 6.5 — Photorealism, Volumetric Atmosphere, Dual Probes & Native Sync (Complete):**
   - Default AgX tone mapping (`?tm=aces` fallback), `FilmicGradePass`/`FilmicGradeNode`, 5-step volumetric cumulus clouds, depth-aware `GodraysPass`/`GodraysNode`, dual Heichal & Devir `CubeCamera` → PMREM reflection probes, `tb-macro` v3 (wear/Kiyor splash/*Tapuach* ash), tangent-space skin/cloth micro-normals, and WebGPU Ultra `SSGINode` + `TRAANode` (`samples: 0`, `setMRT(mrt({ output, velocity }))`) + stochastic `SSRNode`.
   - Cross-engine lighting/sun-shaft parity synced with `engines/unreal/` and `engines/unity/`.
5. **Next — Physical GPU Benchmarking & Default Activation:**
   - Benchmark real-hardware frame times (WebGPU Ultra SSGI+TRAA vs. WebGL2 High), test WebXR/VR on WebGPU, add KTX2/Basis GPU texture compression and Godot 4.3+ visual parity, and verify multi-GPU parity before switching the default renderer away from WebGL2.

---

## Licensing (`GNU GPL v3.0`)

All code, Torah data packs, and exported 3D models are licensed under the **GNU General Public License v3.0 (`GPL-3.0-or-later`)**:

- Every exported `.glb` stamps `asset.copyright` directly in its glTF 2.0 JSON chunk:
  `Licensed under GNU GPL v3.0 (GPL-3.0-or-later) — https://mikdash.app/LICENSE`
- `scripts/export-engine-pack.mjs` copies the repository's root `LICENSE` file into `<out>/LICENSE` and embeds full SPDX license metadata in `manifest.json`.
- Any downstream Godot or Unity application that distributes the exported `.glb` models, `data/*.json` files, or derived assets must retain `LICENSE` and comply with GNU GPL v3.0.
