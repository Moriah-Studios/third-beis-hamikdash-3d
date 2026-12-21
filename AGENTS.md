# Project Guidelines & Modelling Guardrails

> **Supreme authority:** [CONSTITUTION.md](CONSTITUTION.md) governs this repository. If any rule below conflicts with it, the Constitution prevails.

Before modifying 3D builders, colliders, eras, Torah data, or UI overlays in this repository, read [docs/MODELLING_LESSONS.md](docs/MODELLING_LESSONS.md).

## Non-Negotiable Invariants

1. **Coordinate & Winding Discipline:**
   - `+X` = East, `-X` = West, `+Z` = South, `-Z` = North, `+Y` = Up (`AMAH = 0.48 m`).
   - Along `HERODIAN_WORLD_METERS` / `HERODIAN_AMOS` Southern Wall (`sw → se`), `-c` is **NORTH (inward)** and `+c` is **SOUTH (outward)**. Always verify segment normal signs before placing geometry.
   - Interior Sanctuary floors in `templeEras.ts` (`gilded()`) sit at `floor = U + 0.08`, NOT `U`. Seat *Even HaShtiyah* (`3/24 amah`), curtains, and vessels at `floor` and keep `eras.ts`, `sequences.ts`, and `docs/TORAH_SPEC.md` synced.
2. **Navigable Geometry & Strict Collision:**
   - Never block tunnels with opaque `m.dark` caps or solid plinths (`base: -134`) over walkable passages. Carve real hollow vaults + deck holes + thin deck slabs + tunnel side-wall colliders (`noFloor: true`) + tunnel-aware camera clamping.
   - Keep `WalkGround.step()` sub-stepped (`<= 0.30` amos) so fast movement never tunnels through walls.
   - Stairs over sloped terrain must have stepped cheek walls following the tread slope; hide stylized ancient Ir David/Ophel placeholder blocks whenever Bing aerial Modern Jerusalem is active.
   - Check Har HaBayis stations, benches, circuits, and patrols against Shittah-variant structures (especially `ezrasNashimThird` walls, corner Lishkos, balconies, and 15 semicircular steps), not just base `WALL_COLLIDERS`.
3. **Halachic & Content Guardrails:**
   - **Legitimate halachic interpretations only (`CONSTITUTION.md` Art. I §3):** Only authentic, recognized *Chazal*, *Rishonim*, and classic *Meforshim* interpretations may be modeled or offered as options. Never depict a naive literalist or non-halachic reading of a verse when an accepted *Chazal* or halachic interpretation exists.
   - Bayis Sheni & Ezra use opposite-folded double *Parochos* (*Amah Traksin*, *Yoma* 5:1 — outer open south `+Z`, inner open north `-Z`), never a centered gap; keep colliders, portal gaps, and Devir cameras aligned.
   - **Period-appropriate civilian dress:** Regular people (not Kohanim/Levi'im/Melech in special Torah garments) wear contemporary Yom Tov dress in `bayis_shlishi`, Second Temple tunics/tallit mantles in `bayis_sheni`/`bayis_sheni_ezra`, and Biblical tunics/sashes in `mishkan`/`shiloh`/`bayis_rishon` (still barefoot on Har HaBayis per *Berachos* 9:5).
   - **Zero** Sefaria, Septuagint, or 10-step Ulam references anywhere in `src/` or `docs/`.
   - **100% pure Hebrew** (zero Latin `[A-Za-z]`) in every `he` field and inline `he:` string. Wrap `1/4` ratios and L/R arrow pairs in `dir="ltr"`.
   - Every `sourceId` in `stories.ts`, `playthroughs.ts`, and `playthroughWorldData.ts` must exist in `SOURCE_ENTRIES`.
   - **Zero Avodah Zarah / non-Torah iconography:** Never borrow Christian, Byzantine, Renaissance, Assyrian, or pagan imagery (no church angels, praying/folded hands, halos, four-winged seraphs, or Mesopotamian bearded genies). Whenever figures appear, depict strictly what primary Torah/Chazal sources describe (e.g., *Paroches* & *Yerios*: *Shemos* 26:1/31, *Rashi* & *Yoma* 71b–72b four yarns without gold thread, lion & eagle; *Yechezkel* 41:18–19 walls: palms, *p'turi tzitzim*, and clean-shaven *ravyah* + lion profiles per *Sukkah* 5b).
   - **Story accuracy & mandatory pre-ship independent review:** For every new or substantially edited 3D story, follow the protocol in [.agents/skills/add-shittah-or-feature/SKILL.md](.agents/skills/add-shittah-or-feature/SKILL.md) and [docs/MODELLING_LESSONS.md](docs/MODELLING_LESSONS.md): strict chronological ordering (Hasmonean stories in `bayis_sheni_ezra`), person-by-person `kedushahZoneAt()` checks (no sitting in *Kodesh*/Azarah, no unauthorized *Yisraelim* in *Ezras Kohanim* or Level 8), recursive ambient cast suppression & `setSolitaryHeichal` on Yom Kippur, *Sukkah* 37b Lulav-RIGHT / Esrog-LEFT handedness, *Bamidbar* 10:8 trumpets strictly on Kohanim (never `levi_choir`), `leftHandHold` harps, `applySafeClothTint`, clean-shaven child dresses, and **1 fresh independent read-only review agent per story** before commit (0 unresolved Critical/High findings).
4. **3D Performance Budget & Tiered Fidelity (Amended Article VI):**
   - Keep WebGL2 low/medium tiers lean (`TB_NO_POINT_LIGHTS: ''` on distant/outer forward-shaded meshes and bounded global `PointLight` constructor sites); High/Ultra desktop WebGL2, WebGPU, and native engines (UE5/Unity) may deploy localized firelight pools, warm bounce radiosity, baked/live local reflection probes, and clustered/area lighting within frame budgets.
   - Batch static geometry by material and use `InstancedMesh` for repeating elements. Solid opaque architectural meshes stay `FrontSide`; thin alpha-tested foliage, hair/beard cards, thin draped cloth hems, and translucent/water effects may render double-sided with accurate normals.
   - Architectural plans remain parametrically generated (no monolithic baked era GLB on Web); lazy-loaded Meshopt-compressed modular sculpted assets and 2K authored/delit PBR texture sets are permitted on desktop/HD tiers.
   - **Sculpted GLB & instanced LOD budgets:** Budget every repeated sculpted asset by `tris × maxVisibleInstances` (never by compressed KB on disk). Set per-asset caps in `scripts/compile-hero-assets.mjs` (`ASSET_TIER_SIMPLIFY`) and `scripts/test.mjs` (`sculptedTriCaps`), keep sculpted `InstancedMesh` ornaments spatially localized per wing/structure (`LOCALIZED_ORNAMENTS` / patch-culled grids — never coalesce distant LOD-0 sculpts into one giant cross-mount AABB where `box.distanceToPoint(eye) === 0` locks LOD-0 on), bridge sculpted GLB LOD-0 (`~3–15 m` small ornaments, `~45–60 m` groundcover, `~130–180 m` trees/scarps) through a procedural sculpted mid-LOD before coarse silhouettes, and keep `castShadow = false` on un-LOD'd ground-flush perimeter rock/trim batches (`moriah-bedrock`).
   - **PBR texture sync & vetting:** Register every new texture across `public/textures/`, `src/materials/photoTextures.ts` (`MOBILE_512_KEYS`), `vite.config.ts` (`MOBILE_TEXTURES`), and `scripts/optimize-textures.mjs`, vetted per Article II and visually checked via a 2×2 tiled preview.
   - **Sanctuary floor & tangent-space micro-normals:** Decouple `inFloor`/`goldFloor` from `pureGold`'s repeating `0.6 m` patina maps (leaving `pureGold` untouched), using subtle brushed `beatenGoldNormal` (`0.05`, `roughness: 0.32`). Always perturb micro-normals in tangent space (`tbn[0]`/`tbn[1]` in GLSL `#include <normal_fragment_maps>`, view-space cotangent frame in TSL — never adding tangent XY directly to view-space `normal`).
   - **Dual reflection probes, AgX & WebGPU parity:** Keep separate Heichal & Devir `CubeCamera` → PMREM probes disposed cleanly, default to AgX (`?tm=aces` fallback), and maintain `0` runtime `tslFallback` on all bridged materials (`<= 3` defensive default guards in `src/materials/tslShaders.ts`).
   - Never create a second WebGL context — reuse the primary `WebGLRenderer`.
   - Lazy-load heavy optional modules and `.dispose()` all geometries, cloned materials, textures, and listeners.
   - **10 Performance Architecture Guardrails:**
     1. **Single-sample depthless `EffectComposer`:** Never pass `samples > 0` or `depthBuffer: true` to `EffectComposer` (its `.clone()` multiplies MSAA VRAM and adds redundant color+depth resolves on 2D post quads). Draw the 3D scene into a dedicated MSAA target and resolve once.
     2. **Zero doorway/runtime light or `LightProbeGrid` `.visible` toggles:** Three.js keys shader programs on active light/probe counts (`numLightProbeGrids`, `NUM_POINT_LIGHTS`). Keep `LightProbeGrid.visible = true` continuously on `medium+`, repositioning out of range with intensity `0` outdoors so crossing doorways never triggers shader-compile storms.
     3. **Preserve indexed geometry & spatial instance compaction:** Never `.toNonIndexed()` loaded/sculpted assets; use `weldIndexedGeometry()` (`src/engine/indexedGeometry.ts`), partition global ornament instances / `>180 m` earlier-era spans spatially for portal culling, and reuse `IndexedTemplateCache` for repeated primitives.
     4. **Never pass `.subarray()` views of oversized scratch `TypedArray`s into long-lived `BufferAttribute`s:** `.subarray()` pins the entire parent `ArrayBuffer` forever; always `.slice()` (or `TypedArray.from(...)`) populated ranges into exact-sized backing buffers.
     5. **Non-blocking Frame-1 cold boot & lazy reflection invalidation:** Never block non-deterministic Frame 1 on `photos`, `marbles`, or `liveSchedule`, and never run synchronous 12-face `CubeCamera` bakes on outdoor Shittah/era/scale toggles — call `engine.invalidateInteriorReflection()` (and never invalidate for pure scale changes like `amahStandard`). Keep desktop Keilim Studio warm & use `renderer.compileAsync()` prewarm.
     6. **Strict WebGL2 ↔ WebGPU pass-resolution symmetry:** Whenever a WebGL2 pass is downscaled, fused, or skipped (half-res ContactShade, quarter-res Godrays, gain-0 skip), update `src/engine/webgpuRuntime.ts` in the same change and cache post pipelines per mode.
     7. **CSS compositor & UI hygiene over WebGL:** Gate `backdrop-filter: blur(...)` off `low`/`ultra_low` tiers and `prefers-reduced-transparency: reduce`, ban `@keyframes` animating `box-shadow` over WebGL (use `transform`+`opacity`), apply `content-visibility: auto` + `contain: layout style` to long drawers, debounce live search, and cache viewport dimensions instead of reading `clientWidth`/`clientHeight` after DOM writes.
     8. **GLB texture deduplication, `ImageBitmap` decoding & SW hygiene:** Deduplicate embedded GLB textures via ref-counted content hashing (`assetLibrary.ts`), pair tier eviction with `disposeHeroAsset()`, decode PBR textures off-thread via `createImageBitmap`, skip repeat-visit SW background revalidation on version-pinned assets (`/textures/*`, `/models/*`, `/data/*`), and cache `.glb`/`.ktx2` + Cloudflare `_headers`.
     9. **Behavior-first regression tests & Three.js version lock:** Test invariants behaviorally in `scripts/test.mjs` rather than fragile single-line whitespace substrings, and verify installed `node_modules/three` matches `package-lock.json`.
     10. **Per-frame CPU hygiene:** Use a single explicit `updateMatrixWorld()` per frame (`withWorldMatrices`), dirty-check `FarBatch`/contact-shadow/audio/VR/minimap updates, skip animating static-batched figures, and reuse scratch objects in hot getters.
5. **UI Stacking & Accessibility:**
   - Respect the CSS z-index tokens in `src/styles/main.css` (`--z-drawer: 42`, `--z-modal: 52` strictly above Story/Playthrough/Cutaway/Studio overlays `26–36`).
   - Use `display: none` / `inert` (never `opacity: 0` alone) for hidden overlays; guard global HUD shortcuts when modal/cinema/studio modes are active.

## Required Verification Before Every Commit

```bash
npm run typecheck
npm test
node --input-type=module -e "import {validateBlueprint} from './src/data/dimensions.ts'; const issues=validateBlueprint(240); console.log(issues); process.exitCode=Number(issues.length>0)"
npm run build
```
