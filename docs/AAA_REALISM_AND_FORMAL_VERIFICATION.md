# AAA Photorealism & Formal Verification Architecture

> **Supreme authority:** [`CONSTITUTION.md`](../CONSTITUTION.md) (amended Article VI). WebGL2 low/medium tiers preserve bounded global `PointLight` sites (6 constructor sites), `TB_NO_POINT_LIGHTS: ''` on distant/outer meshes, and `FrontSide` solid opaque architecture; High/Ultra WebGL2, WebGPU, and native engines (UE5/Unity) may deploy localized firelight pools, warm radiosity bounce, live interior reflection probes, subtle micro-detail on gilded floors, 2K delit PBR texture sets, and progressive WebGPU/native passes with `0` `tslFallback` and single WebGL context.

This document addresses two strategic engineering tracks:
1. **Part 1 — Formal Verification Architecture for *Shittos* & Architectural Blueprints** (including the blueprint note for a future full **`334 × 329` Ramchal *Mishkanei Elyon*** alternate master layout).
2. **Part 2 — AAA Photorealism Playbook** tailored specifically to our Three.js WebGL2 + WebGPU TSL parametric renderer.

---

## Part 1 — Formal Verification Architecture for *Shittos*

### 1.1 Why Exact-Rational Specs + SMT/Z3 Beat a Duplicate Full 3D Lean 4 Model

Currently [`src/data/shittos.ts`](../src/data/shittos.ts) exposes **26 `SHITTAH_CONTROLS`** (25 binary + 1 ternary `vesselOrientation`), yielding `2^25 × 3 = 100,663,296` theoretical state combinations, plus **9 `SHITTAH_PRESETS`**.

A tempting proposal is to formalize the entire 3D Beis HaMikdash mesh geometry inside Lean 4. In practice, that is the **wrong** primary architecture for a living 3D repository:

| Criterion | Duplicate Full 3D Lean 4 Model | Exact-Rational Declarative Specs + SMT/Z3 + Optional Lean Core |
| --- | --- | --- |
| **Single Source of Truth** | Poor — duplicates TypeScript builders in a second language, causing inevitable drift | Excellent — compiles directly from `src/specs/` and `src/data/shittos.ts` |
| **Combinatorial Coverage** | Weak for runtime meshes (cannot run 100M states) | Strong — Z3/SMT checks constraints symbolically and emits **pairwise covering arrays** (`~24–40` configs catch nearly all 2-way clashes!) |
| **Clearance & Collision Bugs** | Very costly to express extruded vaults, stairs, slopes, cameras | Native — exact-rational interval/AABB/OBB overlap proofs + `WalkGround` preflight |
| **Pure Arithmetic Proofs (*Middos*/*Rambam*/*Yechezkel*)** | Overkill for 3D, great for 1D/2D budgets | **Ideal** — keep a small optional standalone `proofs/lean/` module strictly for canonical Torah dimension theorems! |
| **CI Runtime** | Minutes to hours per proof edit | Sub-second to a few seconds |

### 1.2 Recommended Hybrid Verification Pipeline

```mermaid
flowchart LR
    S["src/specs/ + src/data/shittos.ts\n(Declarative Rational Specs)"] --> R["Exact-Rational Validator\n(validateBlueprint & Budget Sums)"]
    S --> Z["SMT / Z3 Matrix Checker\n(Pairwise Shittah Combinations)"]
    S --> L["Optional proofs/lean/\n(Pure Torah Dimension Theorems)"]
    R --> T["scripts/test.mjs\n(CI Gate 8)"]
    Z --> T
    L --> T
    T --> C["src/builders/specCompiler.ts\n(Parametric Three.js Geometry)"]
```

#### Layer A — Exact-Rational Declarative Specs (Primary Truth)
- Represent critical architectural spans as **exact rationals** `{ num, den }` (avoiding IEEE-754 float drift on `3/24 = 0.125`, `1/6`, `2.5`, `10/3`, etc.) before converting to float metres for Three.js.
- Enforce invariants directly in `validateBlueprint()` (`src/data/dimensions.ts`):
  - `BUDGET_EW` & `BUDGET_NS` exact closure sums
  - Wall-to-floor seating (`floor = U + 0.08` for gilded interiors)
  - Nested *Ta'im* sums (`6 + 6 + 5 + 3 + 5 = 25` side, `3 + 3 + 2 = 8` western)
  - Aperture clearances (minimum doorway width `>= 2.0` amah, staircase headroom `>= 4.5` amah)
  - Dual *Amah* scale invariance: exact topological relations hold identically at `0.48 m` (`rav_chaim_naeh`) and `0.576 m` (`chazon_ish`).

#### Layer B — SMT / Z3 Pairwise Shittah-Matrix Validation
- Encode each `ShittahOption` as an SMT variable with semantic coupling rules (e.g., `taimPlan == 'rambam_nested'` implies `lionFootprint == 'rambam_taper'`).
- Generate **3-way / pairwise covering arrays** across all 26 controls + all 9 named presets.
- Assert zero illegal overlaps across every active preset & covering-array configuration:
  1. No solid masonry box overlaps a required portal corridor (`Amah Traksin`, `Sha'ar Nikanor`, *Huldah* vaults).
  2. No *Har HaBayis* bench, donation chest, patrol waypoint, or story camera lies inside an active Shittah wall (notably `ezrasNashimThird` walls and 22×22 corner *Lishkos*).
  3. No sacred vessel bounding box intersects a neighboring vessel under any `vesselOrientation × incenseAltar × seferTorahPosition × evenHashtiyah` combination.
- Flag every infeasible/contradictory pair automatically with a minimal counterexample tuple so authors know immediately whether to add a `SHITTAH_PRESETS` coupling rule or adjust geometry.

#### Layer C — Optional Standalone `proofs/lean/` Theorem Module
Keep Lean 4 **strictly optional, standalone, and decoupled from 3D rendering**. A ~300-line `proofs/lean/` package can machine-prove timeless primary-source arithmetic theorems:
- **Mishnah Middos 2:1 / 5:1–2:** 500×500 *Har HaBayis*, `187 × 135` inner court segment sums (`11 + 11 + 32 + 22 + 11 + 100 = 187`, `11 + 11 + 6 + 6 + 40 + 6 + 6 + 11 + 11...` with exact Rambam/Middos reconciliation).
- **Rambam *Beis HaBechirah* 4:4–5, 4:10:** Nested 38 *Ta'im* sums & `Yetzi'im` setback progression (5, 6, 7 amos).
- **Yechezkel 40–42:** Gatehouse internal room/wall sums (`50 × 25`), outer court margins, and `500 reeds × 6 amos = 3,000 amos`.
- **Ramchal *Mishkanei Elyon*:** Standalone proof of `317 × 312` court, `11`-amah rear margin, `60`-amah *Eilim*, and `50`-amah gate heights.

### 1.3 Technical Note: Future Full `334 × 329` Ramchal *Mishkanei Elyon* Alternate Master Layout

Today the `ramchal_mishkanei_elyon` preset in [`src/data/shittos.ts`](../src/data/shittos.ts) adapts Ramchal’s key features (`harHaBayisScale: 'kanim_500'`, `outerCourt: 'soreg_chel'`, `ritzpah: 'on_columns'`, `westernBuilding: 'open_yard'`, `gateEilim: 'sixty_amos'`, `lishkosHakodesh: 'ramchal_pillars'`) **onto our existing Yechezkel 500 × 500 courtyard skeleton** — and explicitly discloses that adaptation in its bilingual summary.

Why can’t a **full literal Ramchal `334 × 329` master layout** be implemented as one simple toggle?
1. **Fundamental Grid Mismatch:** Ramchal (*Mishkanei Elyon* 1:1–1:9, 2:2–2:5) specifies a `317 × 312` outer court (commonly framed as **`334 × 329`** including perimeter walls/boundaries) with the *Soreg* and *Chel* placed **outside** it, leaving only **11 amos** behind the House rather than Yechezkel’s broad rear *Gizrah*/western yard.
2. **Coupled Vertical Elevations:** Ramchal places the *Ritzpah* at the full height of the gates and specifies **50-amah** gatehouses flanked by **60-amah** *Eilim* pillars — shifting every ramp, sightline, terrace, and camera framing.
3. **Downstream Systems Assumed Fixed to the 500 × 500 Grid:**
   - Ground slabs, retaining skirts, and `esplanadeHoles`
   - `WalkGround` floor/wall colliders & `cameraFloor()` clamps
   - *Har HaBayis* pilgrim circuits, bench rings, patrols, and festival staging
   - `kedushahOverlay.ts` zone polygons
   - Every `bayis_shlishi` camera glide in `stories.ts`, `storiesExtraLater.ts`, and `playthroughs.ts`

**Recommended architecture for a future full Ramchal layout:**
- Add a dedicated master blueprint module (e.g., `src/specs/ramchalMasterPlan.ts`) — **not** scattered `if (isRamchal)` branches inside `templeArchitecture.ts`.
- Select it via an explicit `masterLayout: 'yechezkel_500' | 'ramchal_334x329'` parameter fed into `specCompiler.ts`, `flythrough.ts`, `kedushahOverlay.ts`, and `harHabayisLife.ts`.
- Provide dedicated `RAMCHAL_334_PATROLS` / `RAMCHAL_334_STATIONS` and camera presets so zero actors or cameras ever clip inside relocated walls.
- Reuse the exact same PBR materials, instanced columns, vessels, and TSL shaders so GPU memory and bundle size stay lean.

---

## Part 2 — AAA Photorealism Playbook (Three.js WebGL2 + WebGPU TSL)

Every technique below is engineered to fit our hard constraints:
- **Zero new dynamic `PointLight` constructors** (strict 6-site repo cap)
- **`TB_NO_POINT_LIGHTS: ''`** on exterior & standalone `MeshStandardMaterial`s
- **Single WebGL context**, opaque **`FrontSide`** meshes, **`normalMap = null` on gold floors**
- **1:1 shader parity** between GLSL (`src/materials/`) and WebGPU TSL (`src/materials/tslShaders.ts`, `0` `tslFallback`)
- **Graceful `ultra_low` scaling** and **`60 FPS` desktop target**

### 2.1 Core Visual Pillars

1. **RNM (Reoriented Normal Mapping) Macro + Micro Detail Blending**
   - Standard linear normal averaging flattens reliefs and softens sunlit limestone joints.
   - Replace naive normal addition inside `tb-macro` (`src/materials/textures.ts` + matching `src/materials/tslShaders.ts` node) with **RNM blending**: combine low-frequency dressed ashlar weathering normals with high-frequency crystalline limestone grain / pitted chisel marks (world-space triplanar or tiled UV), fading micro-detail smoothly by camera distance to avoid shimmering.
   - *Rule:* Never apply to `inFloor` or `goldFloor` (keep `normalMap = null` on mirror-gold Sanctuary floors).

2. **Baked Vertex / Lightmap AO & Bent Normals**
   - Bake soft local occlusion into vertex colors or compact atlas textures at static compile time inside `specCompiler.ts` / `templeArchitecture.ts` (wall-floor junctions, gatehouse recesses, *Eilim* pilasters, stepped *Ritzpah* undersides, *Ta'im* corridors).
   - Store a lightweight **bent normal direction** (or hemisphere sky visibility scalar in vertex alpha) so ambient sky fill and warm bounce enter open archways naturally while deep alcoves stay grounded and reverent — zero runtime shadow-map cost!

3. **Screen-Space Contact Shadows & Grounded Contact AO Discs**
   - Thin vessel feet (*Menorah* tripod, *Shulchan* legs, *Kiyor* base), figures, benches, and incense pans often detach visually from bright sunlit limestone because main shadow-map texels span tens of centimetres.
   - Pair **baked soft radial contact AO discs** (`polygonOffset: -2`, `FrontSide`, `depthWrite: false`, instanced!) with a subtle **quality-tier-gated short-range screen-space contact shadow pass** (disabled automatically in `ultra_low` / low-tier mobile).

4. **Height-Blended Weathering, Dust & Rain-Streak Decals**
   - Real Jerusalem limestone (`meleke` / `mizzy`) shows subtle honey-gold patina, wind-blown dust collected in horizontal ledges, and faint dark vertical rainwater streaks below cornices and coping stones.
   - Drive blending using **world-height + surface-normal-up (`dot(N, up)`) + height-map threshold** so dust settles selectively inside mortar crevices and horizontal sills rather than painting flat mud gradients.
   - Keep inner Sanctuary walls gleaming white/gold (reverent upkeep — minimal dust) while concentrating natural weathering on outer retaining walls, *Ophel*, *Kidron* cliffs, and ancient approaches.

5. **Chamfered Modular Trim Sheets**
   - Unchamfered 90° box edges look unmistakably synthetic because they catch zero edge specular highlights.
   - Upgrade reusable ashlar pillars, cornices, *Ulam* steps, *Soreg* posts, and vessel plinths with **small bevelled chamfers (`0.02–0.06 amah`)** and a single shared **modular architectural trim sheet** (mouldings, drafted Herodian margins, cornice dentils, carved rosette bands — strictly non-pagan geometric/floral motifs per Constitution Article II!).
   - Batch all pieces by shared material to keep draw calls flat.

6. **Physical Rayleigh/Mie Sky + Dynamic PMREM + Diffuse-Modulated Warm Bounce**
   - Upgrade the sky dome (`tamid_morning`, `midday`, `tamid_afternoon`, `twilight`) with an analytical **Rayleigh + Henyey-Greenstein Mie scattering model** matching Jerusalem’s altitude (~750 m, crisp dry blue zenith, golden-amber low-angle haze).
   - Regenerate a **single cached PMREM environment map** only when `TimeOfDay` changes (never every frame!) so limestone, Corinthian bronze, silver trumpets, and gold Sanctuary plating reflect authentic sky + sunlit warm stone horizon colors.
   - Inside interior chambers and on `vertexColors: true` figures, supply **diffuse-modulated warm bounce** (multiplying bounce irradiance by surface albedo/normal dot down) — **never** flat uniform `emissive`, which destroys garment folds and turns figures plastic.

7. **ORM (Occlusion / Roughness / Metallic) Micro-Roughness & Specular Anti-Aliasing**
   - Pack **Occlusion (R), Roughness (G), Metallic (B)** into a single GPU-friendly texture per hero surface family (cuts sampler binds and VRAM by ~66%).
   - Add **micro-roughness variation** across polished marble paving, hammered gold plate, and oiled olivewood so grazing sunlight breaks up organically instead of creating uniform plastic ribbons.
   - Apply **geometric specular anti-aliasing (Toksvig / `dFdx`/`dFdy` normal variance clamping)** inside the shared PBR / TSL shader node to eliminate glittering fireflies on distant chamfered gold edges, thin *Menorah* branches, and drafted Herodian ashlar courses.

### 2.2 Phased Implementation Priority Matrix

| Phase | Upgrade | Status | Visual Impact | GPU Cost | WebGL2 + TSL Parity | `ultra_low` Strategy | Target Files |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| **Phase 1** *(Quick High-Impact)* | Grounded instanced contact AO discs + specular AA (`dFdx`/`dFdy` roughness clamp) | Planned / Active | **Very High** (eliminates floating props & edge sparkle) | Negligible (`< 0.2 ms`) | Shared node in `textures.ts` + `tslShaders.ts` | Keep discs (1 instanced draw), clamp AA | `src/materials/textures.ts`, `tslShaders.ts`, `sacredVessels.ts`, `harHabayisLife.ts` |
| **Phase 1** *(Quick High-Impact)* | Diffuse-modulated warm bounce audit across remaining builders/figures | Planned / Active | **High** (crisp folds, reverent depth) | Zero extra lights | Built into existing material defines | Always on | `src/builders/humanFigures.ts`, `storyStage*.ts`, `templeEras.ts` |
| **Phase 2** *(Surface Depth)* | RNM macro/micro detail normal blending (`tb-macro` v2) | Planned / Active | **High** (tactile close-up stone & mortar) | Low (`+1` sample within LOD range) | Matching RNM node in `tslShaders.ts` | Distance-faded / disabled | `src/materials/textures.ts`, `tslShaders.ts`, `photoTextures.ts` |
| **Phase 2** *(Surface Depth)* | Height-blended dust & subtle rain streaks on outer masonry | Planned / Active | **High** (grounds ancient mount naturally) | Low (vertex/world-Y math) | Matching height-blend node in `tslShaders.ts` | Disabled (`macro` base only) | `src/materials/shaders.ts`, `tslShaders.ts`, `templeArchitecture.ts` |
| **Phase 3** *(Light & Form)* | Physical Rayleigh/Mie sky + cached PMREM per `TimeOfDay` | Planned / Active | **Very High** (golden-hour & bronze/gold believability) | Low (rebuilt only on time-of-day switch) | Analytical sky shader in GLSL + TSL | Lower-res sky/PMREM | `src/engine/scene.ts`, `src/materials/shaders.ts`, `tslShaders.ts` |
| **Phase 3** *(Light & Form)* | Chamfered modular trim sheets + ORM channel packing | Planned / Active | **High** (crisp catch-lights, `-66%` sampler binds) | Net **faster** VRAM/bandwidth | Standard `MeshStandardMaterial` compatible | Automatic lower mip/LOD | `src/builders/specCompiler.ts`, `templeArchitecture.ts`, `scripts/optimize-textures.mjs` |
| **Phase 4** *(Hero Polish)* | Static baked architectural vertex AO + aperture sky-visibility (`COLOR_0`) | **Implemented** *(Pass #84)* | **Very High** (soft corners, arch soffits & vaulted depth) | Zero runtime shadow cost (`0` extra draws) | Standard vertex color/attr read + GLB export | Always on (free!) | `src/builders/huldahInteriors.ts`, `existingPlatform.ts`, `templeArchitecture.ts` |
| **Phase 4** *(Hero Polish)* | Desktop `.hud-extras` viewport scroll guard (`76px` offset, `dvh` + `vh` fallback) | **Implemented** *(Pass #84)* | **High** (keeps all Settings items reachable at `1280×720`) | Zero | CSS-only | Always on | `src/styles/main.css` |
| **Phase 4** *(Hero Polish)* | Short-range screen-space contact shadows (High/Ultra tier) | Planned | **High** (razor-crisp ground contact under midday sun) | Moderate (`0.5–1.2 ms` desktop) | Separate post/pass gated by GPU backend | Strictly **OFF** in `ultra_low` / mobile | `src/engine/scene.ts`, `src/engine/webgpuRuntime.ts` |
| **Phase 5** *(People Photorealism)* | Pre-integrated skin SSS wrap-lighting, eye catch-lights & woven cloth sheen | **Implemented** *(Pass #85)* | **Very High** (lifelike Kohanim, Levi'im & pilgrims in every era) | Negligible (`< 0.3 ms`, shared shader hook) | GLSL + WebGPU TSL + UE5 + Unity URP parity | Simplified wrap diffuse; sheen off | `src/builders/humanFigures.ts`, `src/materials/tslShaders.ts`, `kohanim.ts`, `engines/unreal/...`, `engines/unity/...` |
| **Phase 5** *(People Photorealism)* | Grounded instanced foot contact AO discs + organic micro-motion & LOD variety | **Implemented** *(Pass #85)* | **Very High** (eliminates floating feet, natural living crowds) | Negligible (`1` instanced draw + lightweight matrix phase) | Standard `InstancedMesh` + GLTF + UE5/Unity contact shadows | Keep AO discs (`1` draw), lower animation rate | `src/builders/harHabayisLife.ts`, `festivalStaging.ts`, `humanFigures.ts`, `engines/unreal/...`, `engines/unity/...` |

### 2.3 Verification Gate for Every Visual Upgrade

Every phase above must clear Gates 3, 4, 8, and 9 in [`.agents/skills/add-shittah-or-feature/SKILL.md`](../.agents/skills/add-shittah-or-feature/SKILL.md):
- `PointLight` constructor count stays strictly **`6`**.
- `tslShaders.ts` keeps **`0` `tslFallback`** on WebGPU.
- `C3 - C2` disposal check reports **`0 / 0 / 0 / 0`** leaked geometries/materials/textures/skeletons.
- Headless Chromium visual critique inspects before/after stills at `1280×720`, `390×844`, and `844×390` (EN & HE RTL) with `0` console, page, or HTTP errors.

### 2.4 Phase 5 — AAA People & Character Photorealism

> **Status:** **Implemented in Pass #85 (WebGL2 + WebGPU TSL + Unreal Engine 5 + Unity URP)** — implemented across [`humanFigures.ts`](../src/builders/humanFigures.ts), [`kohanim.ts`](../src/builders/kohanim.ts), [`harHabayisLife.ts`](../src/builders/harHabayisLife.ts), and [`tslShaders.ts`](../src/materials/tslShaders.ts), with cross-engine material & contact-shadow parity synced in UE5 ([`TempleGlb.cpp`](../engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TempleGlb.cpp), [`TemplePackLoader.cpp`](../engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TemplePackLoader.cpp), [`TempleExperienceBootstrap.cpp`](../engines/unreal/ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TempleExperienceBootstrap.cpp)) and Unity URP ([`TemplePackLoader.cs`](../engines/unity/Runtime/TemplePackLoader.cs), [`TemplePackAppController.cs`](../engines/unity/Runtime/TemplePackAppController.cs)).

Our figures span every era — *Kohanim* in *Bigdei Kehunah* / *Bigdei Lavan*, *Levi'im* with musical instruments, the *Melech*, and period-appropriate civilians across `bayis_shlishi` (all 9 contemporary Shabbat/Yom Tov dress styles), `bayis_sheni`/`bayis_sheni_ezra`, and Biblical eras (still barefoot on *Har HaBayis* per *Berachos* 9:5). Phase 5 elevates every character close-up and crowd shot without adding a single dynamic `PointLight` or violating our 60 FPS desktop / mobile budgets:

1. **Pre-integrated Skin Subsurface Scattering (SSS) / Warm Wrap-Lighting**
   - Replace harsh Lambertian terminator cutoffs on skin surfaces with **wrapped diffuse** (`max(0, (dot(N, L) + wrap) / (1 + wrap))`, `wrap ≈ 0.35–0.45`) paired with a **warm crimson-amber terminator scatter band** centered around `dot(N, L) ∈ [-0.25, 0.35]`, strongest across thin extremities (ears, nose bridge, cheeks, knuckles, and palms).
   - Multiply scatter by existing diffuse albedo and sun/warm-lamp irradiance (never flat emissive) so *Menorah* and courtyard bounce light wrap softly across faces.
   - Parity mapping:
     - **WebGL2:** lightweight `onBeforeCompile` / custom fragment patch (`TB_NO_POINT_LIGHTS` intact).
     - **WebGPU TSL:** matching node graph in `src/materials/tslShaders.ts` (`0` `tslFallback`).
     - **Unreal Engine 5:** `Subsurface Profile` shading model (`Mean Free Path` tuned warm coral-amber).
     - **Unity URP:** pre-integrated skin LUT / wrap-diffuse custom HLSL Lit shader variant.

2. **Crisp Facial Shading, Eye Catch-Lights & Brow/Beard Depth**
   - Enforce deliberate **micro-roughness separation** across the head assembly so faces never read as single-gloss mannequins:
     - **Satin skin:** `roughness ≈ 0.52–0.64` (slightly lower `0.42–0.48` on forehead, nose ridge, and lower lip sheen).
     - **Glossy cornea / eye catch-lights:** `roughness ≈ 0.06–0.12` with crisp sky/sun specular highlight and subtle iris darkening around the limbal ring for readable gaze at medium distance.
     - **Anisotropic matte hair, *peyos*, brows & beards:** `roughness ≈ 0.78–0.90` with directional strand-aligned highlight breakup and subtle root-to-tip crevice darkening so beards and brows carry crisp sculptural depth in direct sun.

3. **Woven Cloth Sheen & Micro-Fold Shading**
   - Render authentic Torah/period textiles with **grazing-angle Charlie/fabric sheen** (`MeshPhysicalMaterial`-equivalent energy-conserving sheen term or lightweight Schlick-velvet rim term inside the shared character shader) plus baked **fold crevice AO**:
     - ***Tashbetz* diamond-woven linen (*Bigdei Kehunah*):** crisp high-thread-count ivory linen with micro-diamond normal relief and subtle warm subsurface back-glow at sleeve hems.
     - ***Techeiles* wool (*Me'il*):** deep indigo-sky woolen weave with soft velvety grazing sheen and rich fold shadows.
     - ***Argaman* & *Tola'as Shani* sash / *Avnet*:** intricate woven yarn contrast with slightly higher sheen along embroidered edges.
     - **Contemporary *Yom Tov* coats, bekishes & velvet kippot (`bayis_shlishi`):** distinct satin-silk lapelled bekishe sheen vs. matte worsted wool frock vs. plush velvet sheen on kippot and *shtreimels*, keeping zero flat black crush.

4. **Grounded Instanced Foot Contact AO Discs**
   - Place soft radial **instanced contact AO discs** (`THREE.FrontSide`, `depthWrite: false`, `polygonOffset: -2`, single `InstancedMesh` batch per ground family) directly beneath every **standing, seated, and walking** figure (tracking active floor elevations across `WalkGround`, stairs, *Ritzpah*, and *Ezras Nashim* steps).
   - Eliminates visual "floating feet" on bright midday limestone flagstones even on **`low` / `ultra_low` / mobile** tiers where shadow-map resolution is coarse or contact shadows are disabled.

5. **Organic Micro-Motion & Silhouette Variety**
   - Drive zero-allocation vertex/instance micro-motion with deterministic per-instance phase offsets:
     - **Subtle breathing cycle** (chest/shoulder lift ~`0.012–0.020 m` at `0.22–0.32 Hz`, phase-staggered per figure).
     - **Head & gaze micro-turns** (`±4°–12°` slow organic easing, biased toward the Sanctuary, *Mizbeach*, or speaker during *Avodah* sequences and stories).
     - **True silhouette variety:** randomized height, shoulder breadth, posture tilt, beard length/style, skin tone, and garment-fold scale across crowds (strictly preserving halachic dress rules per era).
     - **Crisp LOD transitions with zero pop:** smooth cross-distance switch bands sharing identical contact AO discs, palette tones, and silhouette proportions so far-to-near swaps remain imperceptible.

6. **Cross-Engine Parity & Performance Guardrails**
   - Every Phase 5 character upgrade maintains identical material roughness/albedo/AO targets across **WebGL2**, **WebGPU TSL**, **Unreal Engine 5**, and **Unity URP**.
   - Hard caps enforced on every tier:
     - Strictly **`6` `PointLight` constructor sites** repo-wide (`0` new lights for characters).
     - **`TB_NO_POINT_LIGHTS: ''`** preserved on exterior crowd materials where lamps are out of range.
     - Single WebGL context, `FrontSide` opaque meshes, full `skeleton` & geometry/material/texture disposal on era eviction (`0 / 0 / 0 / 0` leaks).
     - Target **`60 FPS` desktop** and smooth mobile framing (`ultra_low` retains foot AO discs + wrap diffuse while disabling cloth sheen and micro-gaze updates on distant crowds).

### 2.5 Phase 6 — GTA-Style Photorealism Overhaul (Amended Article VI)

> **Status:** **Implemented** — Full web + native photorealism upgrade across Nano Banana 2K delit PBR textures, `tb-macro` v3 (anti-tiling, RNM micro-normals, 6-step POM, wet stone margins, live 3-slot firelight pool), anti-solar warm limestone radiosity, live `CubeCamera` → PMREM Sanctuary reflection probe, 12-tap Vogel-disk soft shadows + screen-space contact shadow raymarch, volumetric-style blackbody fire & forward-scattering *Amud HaAshan*, physical Beer-Lambert/caustic water, default AgX tone mapping + smooth eye adaptation, and UE5/Unity Volumetric Fog/Lumen/gold-floor parity.

| Track | Upgrade | Target Tier | Parity | Target Files |
| --- | --- | --- | --- | --- |
| **6A** | 2K delit seamless PBR albedo set + 1K macro/detail textures (Nano Banana, vetted per Article II) | High/Ultra (512 px mobile via `vite.config.ts`) | Web + GLB + UE5/Unity | `public/textures/*.webp`, `vite.config.ts`, `src/materials/photoTextures.ts` |
| **6B** | 1024 px multi-scale Scharr normals + 4-channel RGBA ORM+Height (`A = height`) | High/Ultra (`256`/`512` lower tiers) | WebGL2 + WebGPU | `src/materials/photoTextures.ts` |
| **6C** | `tb-macro` v3: stochastic anti-tiling, RNM micro-normals, 6-step POM, Kiyor/stream wet stone, Mizbeach hearth grounding, 3-slot `SHARED_FIRE_LIGHTS` | High/Ultra (graceful fade lower tiers) | WebGL2 GLSL ↔ WebGPU TSL (`0` fallback) | `src/materials/textures.ts`, `src/materials/tslShaders.ts`, `src/builders/humanFigures.ts` |
| **6D** | Anti-solar warm limestone bounce radiosity + live Sanctuary `CubeCamera` → PMREM probe + brushed reflective `inFloor` + optional WebGPU `ssr()` | Medium/High/Ultra (SSR Ultra) | WebGL2 + WebGPU | `src/engine/scene.ts`, `src/builders/templeArchitecture.ts`, `src/engine/webgpuRuntime.ts` |
| **6E** | 12-tap Vogel-disk soft shadows + 6-step depth-buffer contact shadow raymarch + near-field Jerusalem casters | High/Ultra | WebGL2 + WebGPU | `src/engine/scene.ts`, `src/engine/webgpuRuntime.ts`, `src/builders/jerusalemCity.ts` |
| **6F** | Blackbody fire & forward-scattering *Amud HaAshan*, Beer-Lambert/Voronoi-caustic/foam water, triplanar Judean rock detail | Medium/High/Ultra | WebGL2 + WebGPU | `src/materials/shaders.ts`, `src/materials/tslShaders.ts`, `src/engine/scene.ts` |
| **6G** | Default AgX tone mapping (`?tm=aces` fallback), smooth eye adaptation, subtle filmic grade/halation & UE5/Unity sync | All (grade on Medium+) | WebGL2 + WebGPU + UE5 + Unity | `src/engine/scene.ts`, `src/engine/webgpuRuntime.ts`, `engines/unreal/...`, `engines/unity/...` |

### 2.6 Phase 6.5 — Volumetric Atmosphere, Dual Probes, Skyline/Foliage & Close-Up Character Craft

> **Status:** **Implemented** — Follow-on photorealism pass adding 6 new Nano Banana seamless PBR/detail maps (*Avnei Shish*, *Avnei Kachal*, *Avnei Marmora*, *Corinthian Bronze*, skin micro-pore, woven cloth micro-weave), fixing *Machtah* live-coal clipping, splitting Sanctuary reflection probes into dedicated Heichal and Devir `CubeCamera` → PMREM bakes, upgrading the modern Jerusalem skyline and Mount of Olives double-sided foliage cards, adding procedural foot-traffic/Kiyor-splash/*Tapuach*-ash wear, upgrading sky cumulus clouds to a 5-step Beer-Lambert/powder-sugar volumetric march, adding depth-aware god-rays (`GodraysPass` + WebGPU `GodraysNode`), enabling WebGPU Ultra `SSGINode` + `TRAANode` + stochastic `SSRNode`, and adding close-up skin/cloth micro-normals and backlit translucency.

| Track | Upgrade | Target Tier | Parity | Target Files |
| --- | --- | --- | --- | --- |
| **6.5A** | 4× 2K delit marble/bronze maps + 2× 1K skin/cloth detail normal maps | High/Ultra (512 px mobile via `vite.config.ts`) | Web + GLB + UE5/Unity | `public/textures/*.webp`, `vite.config.ts`, `src/materials/photoTextures.ts`, `src/materials/shaders.ts` |
| **6.5B** | *Machtah* live-coal containment fix + dual Heichal & Devir `CubeCamera` → PMREM probes | Medium/High/Ultra | WebGL2 + GLB | `src/builders/kohanim.ts`, `src/builders/templeArchitecture.ts`, `src/engine/scene.ts` |
| **6.5C** | Modern Jerusalem skyline fins/parapet/glass roughness/dual-temp windows + Mount of Olives double-sided foliage cards + architectural wear | Medium/High/Ultra | WebGL2 + WebGPU TSL | `src/builders/jerusalemCity.ts`, `src/engine/scene.ts`, `src/materials/textures.ts`, `src/materials/tslShaders.ts` |
| **6.5D** | 5-step volumetric cumulus clouds + depth-aware god-rays + WebGPU Ultra `SSGINode`/`TRAANode`/stochastic `SSRNode` | High/Ultra (clouds cached all tiers) | WebGL2 + WebGPU + UE5/Unity | `src/engine/scene.ts`, `src/engine/webgpuRuntime.ts`, `src/materials/tslShaders.ts`, `engines/unreal/...`, `engines/unity/...` |
| **6.5E** | Close-up skin micro-pores, ear/finger backlit translucency & woven *Tashbetz*/*Techeiles* cloth micro-normals | High/Ultra | WebGL2 + WebGPU TSL | `src/builders/kohanim.ts`, `src/builders/humanFigures.ts`, `src/materials/tslShaders.ts` |
