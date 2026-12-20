# Technical Evaluation: The Forge (`ConfettiFX/The-Forge`) for *The Third Beis HaMikdash 3D*

> **Status:** Architectural Research & Evaluation (Pass #93 — Track 93D)  
> **Constitutional Authority:** [CONSTITUTION.md](../CONSTITUTION.md) (Article VI — Craft, Performance, and Open Stewardship; GNU GPL v3.0)  
> **Reference Pipeline:** [docs/ENGINE_PIPELINE.md](ENGINE_PIPELINE.md) · [`scripts/export-engine-pack.mjs`](../scripts/export-engine-pack.mjs)

---

## 1. Executive Summary & Verdict

### What Is The Forge?

[**The Forge**](https://github.com/ConfettiFX/The-Forge) (maintained by ConfettiFX) is an open-source, production-hardened **C/C++ cross-platform low-level rendering framework** (not a full WYSIWYG game engine). It provides a unified modern explicit graphics API abstraction over **DirectX 12 (including DXR)**, **Vulkan (including `VK_KHR_ray_query` / `VK_KHR_ray_tracing_pipeline`)**, and **Metal 3**, shipping on **Windows, Linux, Steam Deck, macOS, iOS/iPadOS, Android, and Meta Quest (via native Vulkan + OpenXR)**, with commercial extensions available for accredited game consoles.

Its standout engineering features are:

1. **FSL (The Forge Shading Language):** A single macro-based shader dialect (`.fsl`) that cross-compiles at build time directly into native **HLSL/DXIL**, **GLSL/SPIR-V**, and **MSL**, eliminating cross-compiler quirks while preserving per-API bindless descriptor tables, root signatures, and argument buffers.
2. **Triangle Visibility Buffer (TVB) & Clustered Lighting:** Built-in reference implementations of compute-driven triangle culling, visibility-buffer shading (with programmable MSAA), and clustered light evaluation — ideally suited to high-polygon architectural geometry (like *Har HaBayis* and *Bayis Shlishi*) with low overdraw on tile-based mobile/Quest GPUs.
3. **Zero-Bloat Native Runtime:** Multi-threaded asynchronous `IResourceLoader`, native `cgltf` + `meshoptimizer` + `KTX2`/BasisU ingestion, `Dear ImGui` + `Fontstash` tooling, and tiny binary footprints (~10–25 MB executable vs. ~60–150 MB Unity/Godot runtimes or ~300–600 MB Unreal Engine 5 packages).
4. **First-Class Hardware Ray Tracing:** Direct access to DXR (Windows), Vulkan RT/Ray Queries (Linux/Steam Deck/Windows), and Metal Ray Tracing (Apple Silicon) without the heavy engine overhead of Unreal's Lumen or Unity HDRP.

### Verdict: **Conditional Adopt — Companion Specialist Target (Do NOT Replace Existing Engines)**

| Question | Verdict | Rationale |
| :--- | :--- | :--- |
| **Should The Forge replace Three.js WebGPU?** | **No** | Zero-install web delivery at [mikdash.app](https://mikdash.app) is our primary mission; Three.js r187 WebGPU + TSL already achieves `100%` shader readiness (`0` `tslFallback`). |
| **Should The Forge replace Unity 6.3 URP (`engines/unity/`)?** | **No** | Unity 6.3 URP already gives us production CI builds across Android, Meta Quest OpenXR, PCVR, Desktop, iOS, and VisionOS with rich UGUI, Hebrew RTL shaping (`HebrewRtlHelper.cs`), XR interaction, and GameCI automation. |
| **Should The Forge replace Unreal Engine 5 (`engines/unreal/`)?** | **No** | UE5 remains the fastest path to cinematic Lumen/Nanite desktop showcases without writing a custom GI engine from scratch. |
| **Should we add `engines/the-forge/` as an optional companion target?** | **Yes — Phased (Phase A first)** | The Forge uniquely fills three high-value gaps: **(1)** an ultra-lean, zero-bloat native C++ benchmark & offline museum kiosk viewer (~15 MB binary) for low-end school PCs, Linux/Steam Deck, and Apple Silicon Metal; **(2)** maximum-headroom 90–120 Hz Meta Quest 3 Vulkan Visibility Buffer rendering; and **(3)** a clean, royalty-free DXR / Vulkan RT / Metal RT testbed for physically accurate specular reflections inside the gilded *Heichal* and *Devir*. |

**Bottom line:** Because `scripts/export-engine-pack.mjs` already emits a clean, engine-agnostic modular **Engine Pack** (`manifest.json`, 13 JSON data files including `assemblies.json` & `colliders.json`, Meshopt-compressed GLBs, and 2K PBR textures), adding a lean `engines/the-forge/` consumer requires **zero changes to our TypeScript Single Source of Truth** (`src/data/*.ts`, `src/builders/*.ts`). However, because The Forge is a *rendering framework* rather than a full game engine (lacking built-in Hebrew RTL layout, UI widgets, spatial audio graphs, and high-level XR locomotion out of the box), full-feature parity with `engines/unity/` would require substantial C++ plumbing. Therefore, we recommend a **strictly phased adoption** starting with a focused **Phase A Native C++ Benchmark & Gilded Sanctuary Viewer** before committing to Quest 3 or full HUD parity.

---

## 2. License & Constitutional Compliance Audit

Under [CONSTITUTION.md](../CONSTITUTION.md) **Article VI §6 (Open Stewardship)**, *The Third Beis HaMikdash* is licensed strictly under **GNU GPL v3.0 (`GPL-3.0-or-later`)**.

### Apache-2.0 ↔ GNU GPL v3.0 Compatibility

| Aspect | Audit Result | Notes |
| :--- | :--- | :--- |
| **The Forge Core License** | **Apache License 2.0** | Applies to Windows (DX12/Vulkan), Linux/Steam Deck (Vulkan), macOS/iOS (Metal), Android (Vulkan), and Meta Quest (Vulkan + OpenXR). |
| **GPLv3 Compatibility** | **Compatible (One-Way)** | The Free Software Foundation explicitly recognizes **Apache-2.0 as one-way compatible with GNU GPL v3.0** (Apache-2.0 code may be statically or dynamically linked into a GPLv3 application; the combined binary is distributed under GNU GPL v3.0 while preserving The Forge's Apache-2.0 copyright notices and `NOTICE` file). *(Note: Apache-2.0 is incompatible with GPLv2-only, which does not affect us because our license is `GPL-3.0-or-later`.)* |
| **Patent Grant & Royalties** | **Zero royalties, zero per-seat fees, explicit patent grant** | Unlike Unity (Runtime/Pro thresholds, proprietary editor) or Unreal Engine (5% gross revenue royalty over $1M, EULA restrictions incompatible with GPLv3 binary distribution of engine source), an open-source The Forge build has **zero vendor lock-in** and can be built and distributed cleanly in public CI under GPLv3. |
| **Third-Party Bundled Dependencies** | **Check per submodule** | Core dependencies used in our proposed stack (`cgltf` MIT, `meshoptimizer` MIT, `Dear ImGui` MIT, `HarfBuzz` Old MIT, `FreeType` FTL/GPLv2, `miniaudio` MIT-0, `OpenXR-SDK` Apache-2.0, `KTX-Software` Apache-2.0, `nlohmann/json` or `yyjson` MIT) are all GPLv3-compatible. |
| **Proprietary Console Backends** | **PROHIBITED for GPLv3 builds** | PlayStation 4/5, Xbox One/Series, and Nintendo Switch backends in The Forge require commercial ConfettiFX agreements + NDA console SDKs, which **cannot** be combined with GPLv3 distribution. `engines/the-forge/` must strictly restrict itself to the public Apache-2.0 platforms. |
| **Torah & Imagery Invariants** | **100% Preserved** | All geometry, vessels, `kli-part-*` hierarchies, 42 *Shittos*, 187 primary Torah/Chazal sources, and 100 story scenes flow strictly from `out/engine-pack/` (zero manual duplication, zero third-party aggregator links or non-traditional translations, 100% pure Hebrew strings, zero non-Torah iconography per Articles I–V). |

---

## 3. Head-to-Head Engine Matrix

Comparison of our active runtimes (**Three.js WebGPU**, **Unity 6.3 URP**, **Unreal Engine 5.5**, **Godot 4.3+**) against **The Forge**:

| Dimension | Three.js r187 WebGPU (`src/`) | Unity 6.3 LTS URP (`engines/unity/`) | Unreal Engine 5.5 (`engines/unreal/`) | Godot 4.3+ (`engines/godot/`) | The Forge (`engines/the-forge/`, proposed) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **License & Distribution** | MIT + Repo GPLv3 (zero install web/PWA) | Proprietary runtime + Repo GPLv3 package (free Personal LTS `6000.3.31f1`) | Epic EULA (non-GPL engine; requires self-hosted or Epic GHCR CI) | MIT + Repo GPLv3 (fully open native) | **Apache-2.0 + Repo GPLv3** (fully open, zero royalties, zero proprietary editor) |
| **Graphics APIs** | WebGPU (WGSL) + WebGL2 fallback | DX12, Vulkan, Metal, OpenGLES | DX12, Vulkan, Metal | Vulkan (`Forward+`/`Mobile`), DX12, Metal | **DX12/DXR, Vulkan/RT, Metal 3/RT** (explicit, zero-overhead HAL) |
| **Shader Authoring** | GLSL + TSL (`0` `tslFallback`) | HLSL / Shader Graph | HLSL / Material Graph | Godot Shading Language (GLSL-like) | **FSL (`.fsl`)** → compiles once to DXIL / SPIR-V / MSL |
| **Binary / Runtime Footprint** | ~2–4 MB JS + lazy chunks (web) | ~65–120 MB runtime + pack | ~350–600 MB runtime + pack | ~45–80 MB runtime + pack | **~10–25 MB native binary** + pack (cold start < 0.8 s) |
| **Meta Quest 3 (OpenXR)** | WebXR (browser overhead, 72 Hz typical) | **Strong** (production APK via `build-unity-apps.yml`, Single Pass Instanced) | Heavy (Mobile Forward possible, steep tuning) | Good (`Mobile` Vulkan + OpenXR, no Meshopt GLB without plugin) | **Best raw GPU headroom** (Vulkan TVB + multiview OpenXR, 90–120 Hz achievable, higher dev cost) |
| **iOS / Android Mobile** | Good (PWA, memory-constrained) | **Strong** (native APK + Xcode project) | Heavyweight for mobile | Good (native APK/iOS) | **Excellent perf/watt** (native Metal on iOS, Vulkan on Android; custom touch UI needed) |
| **Steam Deck / Linux** | Good (browser) | Good (`StandaloneLinux64` verified) | Heavy (needs Proton or large Linux build) | **Strong** (native Vulkan) | **Best-in-class** (Valve Steam Deck is a first-class Forge target; tiny RAM/VRAM footprint) |
| **Low-End School PCs / Intel iGPU** | Good (WebGL2 `low`/`ultra_low` tier) | Good (medium URP) | Poor (Lumen/Nanite struggles on iGPU) | Good (`Compatibility` / `Mobile`) | **Excellent** (compute-culled Visibility Buffer + zero GC pauses + tiny RAM usage) |
| **High/Ultra RT Gilded *Heichal* & *Devir*** | WebGPU `SSRNode` + `SSGINode` + dual `CubeCamera` PMREM | Screen-space / probes (DXR requires HDRP, not URP) | **Best out-of-the-box** (Lumen HW RT + Nanite) | SDFGI / VoxelGI (no HW ray tracing) | **Surgical HW RT** (native DXR / `VK_KHR_ray_query` / Metal RT reflections + GI without UE5 bloat) |
| **glTF 2.0 + Meshopt Support** | Native (`GLTFLoader` + `MeshoptDecoder`) | Native (`glTFast` + `com.unity.meshopt.decompress`) | Custom C++ (`TempleGlb.cpp`) | Needs `--no-meshopt` (`-godot.zip`) | **Native C++** (`cgltf` + `meshoptimizer` bundled directly in Forge ecosystem) |
| **UI & Hebrew RTL (`U+0590–U+05FF`)** | **Best** (native DOM/CSS BiDi, `dir="ltr"` ratios) | Solid (`TemplePackHud.cs` + `HebrewRtlHelper.cs` + TMP) | Solid (Slate / UMG with ICU BiDi) | **Strong** (built-in HarfBuzz + ICU BiDi) | **Weak out-of-the-box** (`Dear ImGui` + `Fontstash` lacks BiDi; needs `HarfBuzz` + `SheenBidi`/`FriBidi` + `FreeType`) |
| **Physics / Walk Colliders** | Custom sub-stepped `WalkGround.step()` (`<= 0.30` amah) | `BoxCollider` + `TemplePackLoader.cs` | Custom `TempleCollisions.cpp` | `BoxShape3D` + `TemplePackLoader.gd` | **Custom C++** (actually **very clean**: directly evaluate `data/colliders.json` boxes, slopes & RLE heightfields — ~250 LOC C++!) |
| **XR Input & Locomotion** | Three.js WebXR + VR re-grounding | Production (`TemplePackXrRig.cs`) | Production (`TempleExplorerPawn.cpp`) | Built-in `XROrigin3D` / `OpenXR` | **Manual C++** (OpenXR action sets, snap-turn, teleport & VR re-grounding written directly) |
| **Audio (Biblical instruments, ambient)** | Web Audio API | Unity Audio | MetaSounds / UE Audio | Godot AudioServer | **External C library** (`miniaudio` single-header, MIT-0) |
| **CI Build Complexity** | **Lowest** (`npm run build`, ~30 s) | Medium (GameCI Docker, license secrets, ~15 min) | **Highest** (self-hosted UE5 or 100 GB Epic container) | Low (headless Godot export templates) | **Low–Medium** (standard GitHub-hosted `windows-latest`, `ubuntu-latest`, `macos-15` CMake/Ninja/Xcode — **no proprietary license secrets!**) |
| **Engineering Effort for Full Feature Parity** | Baseline (SSOT) | Done (~10 C# runtime modules) | Done (~15 C++ plugin files) | Core done (4 GDScript modules) | **High for full HUD/Stories; Low for Phase A Viewer** (~2–3 weeks Phase A; ~3–4 months full parity) |

### Key Strategic Insight for *The Third Beis HaMikdash*

Notice a critical asymmetry in our architecture:
- **Collision & Shittah Assembly are NOT a blocker for The Forge.** Unlike a physics-heavy action game, our walker uses deterministic architectural solids exported directly in `data/colliders.json` (axis-aligned boxes, `noFloor` walls, linear slopes, and 1/4-amah run-length-encoded heightfields) plus declarative visibility/transform rules in `data/assemblies.json`. Implementing our exact sub-stepped `WalkGround.step()` (`<= 0.30` amah) in standalone C++ takes ~250 lines with **100% parity** and zero dependency on PhysX/Jolt.
- **The real engineering cost in The Forge is UI, Bilingual Hebrew RTL, and XR Interaction.** *The Third Beis HaMikdash* has 187 bilingual sources, 42 *Shittah* controls, 100 story scenes, 14 festivals, and strict `CONSTITUTION.md` Article IV bilingual parity (pure Hebrew RTL with `dir="ltr"` fraction/arrow spans). Building a museum-grade bilingual HUD in `Dear ImGui` requires integrating **HarfBuzz + FriBidi/SheenBidi + FreeType** (with `Frank Ruhl Libre`) — completely doable, and far cleaner once isolated behind a dedicated UI module, but unnecessary to block Phase A.

---

## 4. Concrete `engines/the-forge/` Starter Integration Blueprint

### 4.1 High-Level Data & Rendering Pipeline

```mermaid
flowchart LR
    PACK["out/engine-pack/ (Modular)\nmanifest.json · data/*.json · models/**/*.glb"]

    subgraph FORGE["engines/the-forge/ (C++17 + Apache-2.0 Forge + Repo GPLv3)"]
        LOAD["Asset & Data Layer\nyyjson + cgltf + meshoptimizer\nIResourceLoader (Async Queue)"]
        ASM["Assembly & Shittah Resolver\nassemblies.json + 15 Shittah GLBs\ndual-Amah scalePivotMeters"]
        WALK["Deterministic WalkGround\ncolliders.json (boxes/slopes/RLE)\nsub-step <= 0.30 amah"]
        REN["Multi-Tier Renderer (FSL)\nTier 1: Visibility Buffer (Quest/Deck/iGPU)\nTier 2: Clustered Forward + Shadows\nTier 3: DXR / VK_KHR_ray_query Gilded RT"]
        UI["Bilingual HUD\nDear ImGui + FreeType + HarfBuzz + FriBidi\n(Frank Ruhl Libre EN/HE)"]
    end

    PACK --> LOAD
    LOAD --> ASM
    LOAD --> WALK
    ASM --> REN
    WALK --> REN
    REN --> UI
```

### 4.2 Mapping Our Modular Engine Pack to The Forge

Our modular export (`npm run export:engine -- --modular --profile=desktop-hd --all-eras`, and the cloud CI `profile=all` matrix) produces the exact layout below. Every file maps 1:1 to a native C++ subsystem in `engines/the-forge/`:

| Engine Pack Asset | Coordinate / Format | The Forge C++ Ingestion Mapping |
| :--- | :--- | :--- |
| `manifest.json` | JSON (`schemaVersion`, SHA-256 digests, `coordinateSystem`) | Parsed via `yyjson` at startup; verifies GPLv3 `LICENSE` presence and SHA-256 integrity of cached/bundled packs (matching `TemplePackDownloader.cs`). |
| `models/shared/terrain_jerusalem.glb` | Right-handed glTF 2.0, `+Y` up, meters (`1 amah = 0.48 m`), `EXT_meshopt_compression` + `KHR_mesh_quantization` | Loaded **1:1 right-handed** (no X-axis mirror needed!) via `cgltf_parse_file()` + `meshopt_decodeVertexBuffer()` / `meshopt_decodeIndexBuffer()`, then uploaded directly to GPU vertex/index buffers via The Forge `IResourceLoader` (`addResource(&BufferLoadDesc)`). |
| `models/eras/<eraId>.glb` (6 eras) | Architecture-only GLB per era | Streamed asynchronously on era switch (`waitForAllResourceLoads()` or background transfer queue); old era `Buffer`/`Texture` handles released cleanly via `removeResource()`. |
| `models/shittos/<variantId>.glb` (15 variants) | Modular *Shittah* overlays (`menorah_curved`, `kevesh_east`, `incense_altar_yechezkel`, `ezras_nashim_third`, `soreg_chel*`, `lishkos_ramchal`, etc.) | Mounted/unmounted declaratively from `data/assemblies.json` (`rules[].when`, `hideNodes`, `mountGlbs`, `nodeTransformsAmos`). Dual-*Amah* scaling (`48 cm` vs `57.6 cm`) applies `scalePivotMeters` while keeping `unscaledNodes` (`bayis-shlishi-existing-platform`) pinned. |
| `models/keilim/<kliId>.glb` (6 vessels) | Studio GLBs with preserved `kli-part-*` node hierarchy | Node table indexed by name during `cgltf` traversal; drives `explodeOffset`, `xrayShell` alpha-blended pass, and `focusOffset` camera orbit from `data/keilim.json`. |
| Embedded / External 2K PBR Textures | `auto` (JPEG 4:4:4 + lossless PNG normals/alpha) or `webp` (`EXT_texture_webp`); future **KTX2/BasisU** | Decoded via `stb_image` / `libwebp` (or zero-transcode GPU upload via `KTX2` → BC7 on Desktop, ASTC 4×4/6×6 on Quest/Mobile/Apple Silicon) directly into `IResourceLoader` `TextureLoadDesc` with hardware mipmaps. |
| `data/colliders.json` | Unit: `amos`, `base` + per-rule `deltas` (`add`/`remove` by `baseIndex`); shapes: AABB, `noFloor` wall, `slope`, RLE `heightfield` | Loaded into flat `std::vector<WalkSolid>` arrays; `WalkGround::step()` mirrors `src/cinematic/flythrough.ts` (`<= 0.30` amah sub-stepping) so tunnels, stairs, *Amah Traksin* opposite-folded *Parochos* gaps, and Shittah walls match the web app identically. |
| `data/sources.json`, `shittos.json`, `kedushah.json`, `stories.json`, `events.json`, `sequences.json`, `playthroughs.json` | Pure UTF-8 bilingual EN + 100% pure Hebrew JSON | Loaded into immutable read-only structs (`TempleDataStore`) for the Source Drawer, 10-level *Kedushah* zone boundary evaluator (including exact `strips` *Tzafon* half-open checks), Avodah clock, and Story camera director. |

#### Recommended Pipeline Enhancement for The Forge: Optional `--textures=ktx2` Profile

The Forge's `IResourceLoader` natively ingests **KTX2** (`.ktx2` / `.dds`) directly into GPU-compressed formats (**BC7** on DX12/Desktop Vulkan, **ASTC** on Android/Quest/iOS/Apple Silicon) without CPU decompression stalls or 4× uncompressed RGBA VRAM bloat. Adding an optional `--textures=ktx2` mode (via `@gltf-transform/extensions` `KHRTextureBasisu` + `toktx` / `ktx-software`) to `scripts/export-engine-pack.mjs` in a future pass will benefit **all four** native/web runtimes simultaneously (Three.js WebGPU, Unity `glTFast`, Godot 4, and The Forge).

---

### 4.3 Translating Key Shaders to FSL (`.fsl`)

FSL's macro-driven syntax (`STRUCT`, `DATA`, `RES`, `CBUFFER`, `INIT_MAIN`, `RETURN`) compiles once via The Forge's Python FSL tool (`fsl.py`, integrated into CMake/Visual Studio/Xcode pre-build steps) into **DXIL (DX12)**, **SPIR-V (Vulkan)**, and **MSL (Metal)**. Below is how each of our four signature shaders maps cleanly to `.fsl`:

#### 1. `tb-macro` v3 (`src/materials/textures.ts`) → `tb_macro_v3.frag.fsl`

Our flagship architectural surface shader combines 6 distinct photorealism layers that translate almost line-for-line into FSL:
- **6-step tangent-space Parallax Occlusion Mapping (POM):** Uses `ddx`/`ddy` screen-space derivatives (standard in FSL) and `SampleLvlTex2D(uOrmMap, uLinearSampler, curUv, 0.0).a` (reading height from the roughness/ORM alpha channel, faded smoothly between `4 m` and `22 m`).
- **2-tap Seamless Macro Noise + Stochastic Anti-Tiling:** Binds the shared 256×256 RGBA value-noise texture (`uNoise2D`) via `UPDATE_FREQ_NONE` descriptor set to eliminate limestone tiling across the 500×500 *amah* *Har HaBayis* esplanade.
- **Reoriented Normal Mapping (RNM) Micro-Detail:** Samples `stoneMicroNormal` or `beatenGoldNormal` (`uTbMicroNormal`) and combines with the base tangent-space normal via Barré-Brisebois / Hill RNM (`t1 * dot(t1, u2) - u2 * t1.z`), faded between `4 m` and `30 m`. Note: adheres strictly to `AGENTS.md` — always stays in tangent space before transforming by the orthonormal TBN basis!
- **World-Space Environmental Storytelling:** Preserves our exact world-meter masks: *Kiyor* + prophetic water stream wet-stone darkening (`roughnessFactor -> 0.14`) and splash runoff, 12 *Ulam* steps & Eastern/Nikanor Gate foot-traffic wear polish, *Mizbeach HaOlah* pyre scorch, and pale-ash *Tapuach* halo.
- **Toksvig/Kaplanyan Geometric Specular AA + 3-Slot Firelight Pool:** Packs `uTbFirePos[3]` and `uTbFireCol[3]` into a `PER_FRAME` `CBUFFER` (in Clustered Forward / Visibility Buffer tiers, this seamlessly scales from 3 slots up to 64+ localized hearth/Menorah/altar lights with zero unrolled shader permutations).

```hlsl
// engines/the-forge/Shaders/FSL/tb_macro_v3.frag.fsl (abbreviated architectural blueprint)
#include "tb_common.h.fsl"

CBUFFER(cbFrame, UPDATE_FREQ_PER_FRAME, b0, binding = 0)
{
    DATA(float4, uCamPosTime, None);      // xyz = cameraPos (meters), w = elapsed
    DATA(float4, uFirePos[3], None);      // 3-slot live pyre firelight positions
    DATA(float4, uFireCol[3], None);      // linear HDR firelight radiance
    DATA(float4, uSunDirInt,  None);
};

CBUFFER(cbMaterial, UPDATE_FREQ_PER_DRAW, b1, binding = 1)
{
    DATA(float4, uMacroParams, None);     // x=amount, y=metres, z=roughAmount, w=weathering
    DATA(float4, uPomMicro,    None);     // x=pomStrength, y=microScale, z=isGold, w=detailReady
};

RES(Tex2D(float4), uAlbedoMap,      UPDATE_FREQ_PER_DRAW,  t0, binding = 2);
RES(Tex2D(float4), uNormalMap,      UPDATE_FREQ_PER_DRAW,  t1, binding = 3);
RES(Tex2D(float4), uOrmMap,         UPDATE_FREQ_PER_DRAW,  t2, binding = 4);
RES(Tex2D(float4), uNoise2D,        UPDATE_FREQ_NONE,      t3, binding = 5);
RES(Tex2D(float4), uMicroNormalMap, UPDATE_FREQ_NONE,      t4, binding = 6);
RES(SamplerState,  uLinearWrap,     UPDATE_FREQ_NONE,      s0, binding = 7);

STRUCT(PSInput)
{
    DATA(float4, Position, SV_Position);
    DATA(float3, WorldPos, TEXCOORD0);
    DATA(float3, WorldNrm, TEXCOORD1);
    DATA(float2, UV,       TEXCOORD2);
};

STRUCT(PSOutput)
{
    DATA(float4, Color, SV_Target0);
};

PSOutput PS_MAIN(PSInput In)
{
    INIT_MAIN;
    PSOutput Out;

    float3 worldN = normalize(In.WorldNrm);
    float3 camVec = In.WorldPos - uCamPosTime.xyz;
    float  camDist = length(camVec);

    // 1. 6-step tangent-space POM (faded 4 m -> 22 m)
    float2 pomOff = tbComputePomOffset(uOrmMap, uLinearWrap, In.WorldPos, worldN, In.UV, camVec, camDist, uPomMicro.x * uPomMicro.w);
    float2 uv = In.UV + pomOff;

    // 2. Sample PBR maps + stochastic anti-tiling + Kiyor wetness / Ulam wear / Tapuach ash
    float4 albedo = SampleTex2D(uAlbedoMap, uLinearWrap, uv);
    float3 orm    = SampleTex2D(uOrmMap,    uLinearWrap, uv).rgb;
    float  rough  = orm.g;
    tbApplyMacroAndWeathering(uNoise2D, uLinearWrap, In.WorldPos, worldN, uMacroParams, albedo.rgb, rough);

    // 3. Tangent-space RNM micro-normal blending (stone or beatenGold)
    float3 mapN = SampleTex2D(uNormalMap, uLinearWrap, uv).xyz * 2.0 - 1.0;
    mapN = tbBlendRnmMicroNormal(uMicroNormalMap, uLinearWrap, uv, mapN, camDist, uPomMicro, uMacroParams.z);

    // 4. PBR + Toksvig specular AA + 3-slot altar firelight pool (+ optional DXR/VK_KHR_ray_query reflection)
    Out.Color = tbShadeSanctuaryPbr(In.WorldPos, worldN, mapN, -camVec / max(camDist, 1e-4), albedo, orm.r, rough, orm.b);
    RETURN(Out);
}
```

#### 2. `ari-ravutz-fire` (`src/builders/templeEras.ts`) → `ari_ravutz_fire.frag.fsl`

- **Exact 2-layer mesh draw (`core` `uLayer=0.0`, `mantle` `uLayer=1.0`):** Rendered in a dedicated transparent pass (`depthWrite = false`, `FrontSide`, alpha blending) after opaque geometry and before bloom.
- **Deterministic closed-form 3D fBm:** The exact `hash31`/`noise3`/`fbm3` advected along `-uTime * 1.65`, view-dependent `ndv` Fresnel rim, hearth/core vertical masks, and 4-stop crimson → orange → gold → white palette port verbatim to FSL with zero platform divergence.
- **Bonus in The Forge:** Easily driven by a compute-updated indirect flame/ember light descriptor so the crouching lion fire casts authentic flickering warm radiance onto the whitewashed *Mizbeach HaOlah* walls.

#### 3. `JerusalemSky` (`src/engine/scene.ts`) → `jerusalem_sky_bake.comp.fsl` + `jerusalem_sky_dome.frag.fsl`

- **Compute-Driven Equirectangular Bake:** In Three.js, `SKY_BAKE_FRAGMENT` bakes the equirectangular sky (`512×256` / `1024×512`) into a `HalfFloatType` render target on lighting updates. In The Forge, porting this to a **Compute Shader (`jerusalem_sky_bake.comp.fsl`, `NUM_THREADS(8, 8, 1)`)** writing to `RWTexture2D<float4>` (`R16G16B16A16_SFLOAT`) lets us asynchronously bake both the sky dome AND a mipmapped PMREM/specular cubemap on the async compute queue whenever the 24-hour Avodah clock advances!
- **Exact Physical Constants Preserved:** Jerusalem ~750 m ASL (`JERUSALEM_AIR_DENSITY = 0.91`), `BETA_R = float3(0.055, 0.130, 0.224)`, stratospheric Chappuis Ozone `BETA_O3 = float3(0.0085, 0.0260, 0.0018)`, Kasten-Young airmass, two-lobe Henyey-Greenstein Mie (`g = 0.84` + `0.36`), anti-solar Belt of Venus twilight arch, cirrus wisps, and the 5-step Beer-Lambert volumetric cumulus march with powder-sugar multi-scatter.
- **Live Early-Z Sky Dome (`jerusalem_sky_dome.frag.fsl`):** Uses reversed-Z depth (`z = 0.0` at far plane in The Forge's default infinite reversed-Z projection) so the sky dome + dual-layer starfield + lunar maria disc execute strictly on unoccluded sky pixels.

#### 4. `GodraysPass` (`src/engine/scene.ts` / `GodraysNode`) → `volumetric_godrays.comp.fsl`

- **Zero-Extra-Draw Compute Post-Pass:** Reuses the primary depth buffer (`gDepthBuffer`, reversed-Z test `d <= 0.0005` instead of OpenGL `>= 0.9995`) + Interleaved Gradient Noise (`tbIgn`) 16-tap radial march with `0.90` exponential decay and sun elevation/facing/edge fadeouts.
- **Upgrade Path on Desktop/Console-Class GPUs:** In Phase C, `volumetric_godrays.comp.fsl` can optionally swap to a Froxel Volumetric Fog compute pass (`160×90×64` frustum-aligned 3D texture) sampling the cascaded shadow map so golden morning sunbeams stream physically through the *Shkufim Atumim* windows and *Ulam* doorway!

---

### 4.4 Proposed Repository Layout (`engines/the-forge/`)

```text
engines/the-forge/
├── CMakeLists.txt                   # Superbuild referencing ConfettiFX/The-Forge (pinned commit/tag)
├── README.md                        # Build instructions (Windows DX12, Linux/SteamDeck Vulkan, macOS Metal)
├── Shaders/FSL/
│   ├── ShaderList.fsl               # Master FSL manifest compiled to DXIL / SPIR-V / MSL
│   ├── tb_common.h.fsl              # Shared noise, RNM, POM, firelight pool, AgX tonemapper
│   ├── tb_macro_v3.frag.fsl         # Architectural masonry, marble, wet stone, wear, ash, beaten gold
│   ├── tb_visibility_shade.comp.fsl # Visibility Buffer shade pass (Quest 3 / Steam Deck / iGPU)
│   ├── ari_ravutz_fire.frag.fsl     # Two-layer crouching lion fire (Yoma 21b)
│   ├── jerusalem_sky_bake.comp.fsl  # Jerusalem 750 m ASL Rayleigh/Mie/Ozone + 5-step cumulus
│   ├── jerusalem_sky_dome.frag.fsl  # Early-Z sky lookup + procedural starfield + lunar disc
│   ├── volumetric_godrays.comp.fsl  # Depth-aware 16-tap radial sun shafts
│   └── gilded_sanctuary_rt.comp.fsl # Phase C: DXR / VK_KHR_ray_query / Metal RT reflections in Heichal & Devir
└── Source/
    ├── AppMain.cpp                  # Forge IApp subclass (lifecycle, swapchain, frame pacing)
    ├── PackLoader.cpp               # manifest.json SHA-256 check, cgltf + meshoptimizer + IResourceLoader
    ├── ShittahAssembler.cpp         # assemblies.json rule evaluator, 15 Shittah GLBs, dual-Amah pivot
    ├── WalkGround.cpp               # colliders.json deterministic sub-stepped walker (<= 0.30 amah)
    ├── KeilimStudio.cpp             # kli-part-* explode/X-Ray cutaway controller
    ├── SanctuaryLighting.cpp        # 24h Avodah solar clock, dual Heichal/Devir cubemap probes, AgX
    └── BilingualHud.cpp             # Dear ImGui + FreeType + HarfBuzz + FriBidi (EN + 100% pure Hebrew)
```

---

### 4.5 Phased Adoption Roadmap

| Phase | Scope & Deliverables | Target Platforms | Estimated Effort | Exit Gate / Success Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **Phase A — Standalone Native Benchmark & Gilded Sanctuary Viewer** | Minimal `engines/the-forge/` CMake app loading our modular `desktop-hd` Engine Pack (`cgltf` + `meshoptimizer`), `WalkGround.cpp` (`colliders.json`), `ShittahAssembler.cpp` (`assemblies.json`), and all 4 core FSL shaders (`tb-macro` v3, `ari-ravutz-fire`, `JerusalemSky`, `Godrays`) + AgX tonemapping + dual Heichal/Devir reflection probes. Minimal English/debug HUD only (no full 187-source drawer yet). | Windows (DX12), Linux / Steam Deck (Vulkan), macOS Apple Silicon (Metal 3) | **2–3 weeks** | Boots in `< 1.0 s`; binary `< 25 MB`; `>= 120 FPS` at 1440p on mid-range desktop GPU and `>= 60 FPS` locked on Steam Deck & Intel Xe iGPU; zero clipping through `colliders.json`; automated GitHub Actions build on standard runners (`ubuntu-latest`, `windows-latest`, `macos-15`) with **zero paid secrets**. |
| **Phase B — Meta Quest 3 OpenXR & Bilingual RTL HUD** | Enable The Forge's Triangle Visibility Buffer + Vulkan Multiview OpenXR backend; integrate `HarfBuzz` + `FriBidi` + `FreeType` (`Frank Ruhl Libre`) for full Article IV EN/HE parity; port Keilim Studio explode/X-Ray, 42 *Shittah* toggles, and 187-source drawer; add optional `--textures=ktx2` (ASTC/BC7) to `export-engine-pack.mjs`. | Meta Quest 3 (Android Vulkan OpenXR), Steam Deck, iOS/Android | **6–10 weeks** | Sustained `90 Hz` (or `120 Hz` in sanctuary interiors) on Meta Quest 3 with zero reprojection dips; `100%` pure Hebrew RTL verified with `dir="ltr"` ratios; full *Amah Traksin* and *Kedushah* zone parity with Unity/Web. |
| **Phase C — Hardware Ray-Traced Gilded *Heichal* & *Devir* Showcase** | Add `gilded_sanctuary_rt.comp.fsl` using The Forge's unified `Raytracing` abstraction (`DXR` / `VK_KHR_ray_query` / `Metal RT`) for single-bounce specular reflections across the gold-overlaid walls, floor (`inFloor` / `goldFloor` micro-brushed `roughness: 0.32`), *Menorah* flames, *Shulchan*, *Aron HaBris*, and *Keruvim*, paired with ReSTIR/denoised warm firelight bounce. | Windows RTX/RDNA (DXR), Linux (Vulkan RT), Apple Silicon M3/M4 (Metal RT) | **4–6 weeks** | Real-time `60+ FPS` at 1440p/4K with physically accurate golden inter-reflections inside the *Heichal* and *Devir*, strictly respecting Article II (pure Torah iconography) and Article III (zero bare wood in inner sanctum) — delivered in a ~25 MB GPLv3 native binary rather than a 500 MB proprietary engine package. |

---

## 5. Final Recommendation

1. **Do NOT disrupt our active shipping pipeline:** Three.js WebGPU (`mikdash.app`), Unity 6.3 URP (`engines/unity/` — Android, Meta Quest, Desktop, iOS, VisionOS), and Unreal Engine 5 (`engines/unreal/` — Lumen/Nanite) remain our primary production targets.
2. **Approve Phase A as a low-risk R&D spike** after the current modular Engine Pack (`v1.5.0` / Pass #93) ships and stabilizes:
   - Stand up `engines/the-forge/` as a clean, GPLv3-licensed standalone C++ viewer consuming the exact same modular Engine Pack (`manifest.json`, `assemblies.json`, `colliders.json`, Meshopt GLBs).
   - Benchmark real frame times, VRAM footprint, and cold-start speed on **Steam Deck, low-end iGPU school PCs, and Apple Silicon Metal** against Unity URP and Godot 4.
3. **Gate Phase B & Phase C on Phase A numbers:** Only invest in the HarfBuzz/FriBidi bilingual HUD and Quest 3 OpenXR Visibility Buffer (Phase B) or DXR/Vulkan RT gilded *Devir* showcase (Phase C) once Phase A demonstrates a clear `>= 1.5×–2×` frame-time or memory advantage on constrained targets or a decisive visual leap inside the gilded *Heichal*/*Devir*.
