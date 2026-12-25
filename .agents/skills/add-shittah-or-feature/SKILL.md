---
name: add-shittah-or-feature
description: End-to-end 9-gate pipeline for adding any new Shittah option or preset, architectural chamber, 3D Tanach/Gemara story, festival/avodah sequence, or UI feature to The Third Beis HaMikdash 3D repository while enforcing CONSTITUTION.md, halachic fidelity, performance budgets, TSL WebGPU parity, multi-language localization, cross-engine sync, and headless visual verification.
---

# Add a Shittah, Chamber, Story, Festival, or Feature (9-Gate Pipeline)

> **Supreme authority:** [`CONSTITUTION.md`](../../../CONSTITUTION.md) governs every step below. Also review [`AGENTS.md`](../../../AGENTS.md) and [`docs/MODELLING_LESSONS.md`](../../../docs/MODELLING_LESSONS.md) before modifying 3D builders, colliders, eras, Torah data, shaders, or UI overlays.

Use this skill whenever adding or substantially changing:
- A Shittah toggle or preset in `src/data/shittos.ts` and `src/builders/shittahVisuals.ts`
- An architectural wing, chamber, gate, wall, tunnel, or elevation across any of the 6 eras
- A live 3D story (`src/data/stories*.ts` + `src/builders/storyStage*.ts`)
- A festival, Avodah sequence, or guided playthrough (`src/data/sequences*.ts`, `src/data/playthroughs.ts`, `src/builders/festivalStaging.ts`)
- A UI overlay, drawer control, locale bundle, or accessibility feature

Do **not** skip gates. If a gate is not applicable (e.g., Gate 7 when zero exported data changed), record **N/A with explicit justification** in your completion note.

---

## Gate 1 — Primary Torah Source Verification

1. **Primary texts only:** Cite *Tanach*, *Mishnah*, *Talmud Bavli*, *Talmud Yerushalmi*, *Tosefta*, *Midrash Rabbah / Tanchuma / Yalkut Shimoni / Avos deRabbi Nosson*, *Rambam*, *Rashi*, *Tosafos*, *Radak*, *Metzudos*, *Malbim*, *Ramchal*, and *Likkutei Sichos* directly.
   - **Never** reference forbidden third-party aggregator platforms, non-traditional ancient Greek translations, or the non-Masoretic ten-step *Ulam* variant (always use the Masoretic **12-step *Ulam***, *Middos* 3:6).
2. **Separate *Archaeological Context* from Torah sources:** Public excavations (Israel Antiquities Authority, City of David, Temple Mount Sifting Project) may only appear under clearly labeled *Archaeological Context*. They complement — never replace or override — primary Torah and *Chazal* law.
3. **Zero *Avodah Zarah* / non-Torah iconography:** Reject any Christian, Byzantine, Renaissance, Roman, Assyrian, or pagan motifs (no church angels, halos, praying/folded hands, four-winged seraphs, pagan coin/seal devices, or Mesopotamian bearded genies).
   - *Paroches* & *Yerios*: four matte natural yarns (*Techeiles*, *Argaman*, *Tola'as Shani*, *Shesh*), **no gold thread**, lion & eagle (*Shemos* 26:1/31; *Rashi*; *Yoma* 71b–72b).
   - *Yechezkel* 41:18–19 wall carvings: palms, *p'turi tzitzim*, clean-shaven *ravyah* + lion profiles, two outstretched wings (*Sukkah* 5b).
   - Where no primary source describes a figure, **draw no figure**.
4. **Legitimate halachic interpretations, zero unsourced sacred trim & honest *Shittah* separation (`CONSTITUTION.md` Art. I §3–4, Rule P1):** Only authentic, recognized *Chazal*, *Rishonim*, and classic *Meforshim* interpretations may be modeled or offered as options — **never** a naive literalist or non-halachic reading of a verse when an accepted *Chazal* or halachic interpretation exists. Never add unsourced decorative curbs, lips, or trims to sacred vessels or the *Mizbeach* (e.g., *Kevesh* edges stay flush per *Middos* 3:3). Never blend two disagreeing authorities into a hybrid neither holds; expose distinct opinions as separate toggles/options with exact primary-text citations, and never append speculative rationales where *Chazal* state received tradition (*gemara*).
5. **Reverence, *Tzni'us* & halachic accuracy (Rule P2):**
   - Use reverent English (`G-d`) and reverent Hebrew (`אלוק*`, `ה׳`).
   - Check era-specific *kedushah* rules: no bare wood in the *Kodesh* or *Devir* (*Melachim I* 6:22; *Beis HaBechirah* 1:9 and 1:11); no trees inside *Har HaBayis* (*Devarim* 16:21); *Yisrael* enters *Ezras Kohanim* only for *semichah*, *shechitah*, or *tenufah*; *shurah* blood-passing only on Pesach; *Tamid* blood directly by a single *Kohen*; barefoot men on *Har HaBayis* (*Berachos* 9:5) and modest loose floor-length drapes with opaque dark non-leather stockings (never bare legs/feet) for women on *Har HaBayis* + closed shoes in city streets; zero church/Avodah Zarah landmarks; N–S sleeper orientation (*Beis HaBechirah* 7:9) and floor bedding without bed frames for watch Kohanim (*Beis HaBechirah* 8:6).
   - For stories, follow the **Mandatory Story Accuracy & Pre-Ship Review Protocol** below (chronology, Hasmonean `bayis_sheni_ezra` era, person-by-person `kedushahZoneAt()` table, sitting ban, *Bamidbar* 10:8 trumpets, *Sukkah* 37b handedness).
6. **Register `sourceId` & certainty tier:**
   - Add every new citation key to `SOURCE_ENTRIES` in `src/data/sources.ts` (and Hebrew parity in `src/data/sourcesHe.ts`), and its id to `src/data/sourcesIndex.ts` and `src/data/sourceIds.ts`.
   - Assign its certainty metadata in `src/data/certainty.ts` using the repo's `CertaintyLevel` union:
     - `'explicit'` — directly stated in the cited primary text
     - `'derived'` — mathematically calculated from cited measures (inferred from geometry)
     - `'locked'` — interpretive choice chosen among multiple authentic *Shittos* for illustration
     - `'reconstruction'` — artistic/architectural completion where primary sources are silent
   - Note: Conceptual docs sometimes summarize `'derived'` / `'locked'` as "inferred" and `'reconstruction'` as "reconstructed"; **always use the exact union literals** in `src/data/certainty.ts`.

---

## Gate 2 — Mathematical & Architectural Spec Validation

1. **Coordinate & winding discipline:**
   - `+X` = East, `-X` = West, `+Z` = South, `-Z` = North, `+Y` = Up (`AMAH = 0.48 m` in `src/data/dimensions.ts`).
   - Along `HERODIAN_WORLD_METERS` / `HERODIAN_AMOS` Southern Wall (`sw → se`), **`-c` is NORTH (inward onto Har HaBayis)** and **`+c` is SOUTH (outward)**. Always verify segment normal signs mathematically before placing geometry.
   - Along the Western Wall (`sw → bend`), `-c` is WEST (outward) and `+c` is EAST (inward).
2. **Interior floor & elevation offsets:**
   - Sanctuary gilded interior floors in `src/builders/templeEras.ts` (`gilded()`) sit at **`floor = U + 0.08`**, NOT `U`. Seat *Even HaShtiyah* (`3/24 = 0.125 amah`), curtains, vessels, and actors at `floor`.
   - Keep `src/data/eras.ts`, `src/data/sequences.ts`, `src/data/playthroughs.ts`, and `docs/TORAH_SPEC.md` synced whenever an elevation changes.
3. **Dimension sums, setbacks & declarative specs:**
   - Add/update declarative spec definitions in `src/specs/` and solids in `src/builders/specCompiler.ts` wherever architecture is spec-compiled.
   - Verify exact East–West and North–South budgets (`BUDGET_EW`, `BUDGET_NS` in `src/data/dimensions.ts`, nested *Ta'im* `6+6+5+3+5 = 25` & western `3+3+2 = 8`, courtyard setbacks, wall thicknesses).
   - Run blueprint validation — output MUST be `[]`:
     ```bash
     node --input-type=module -e "import {validateBlueprint} from './src/data/dimensions.ts'; const issues=validateBlueprint(240); console.log(issues); process.exitCode=Number(issues.length>0)"
     ```
4. **Dual *Amah* standard scaling:**
   - Verify geometry scales cleanly under BOTH **`rav_chaim_naeh` (48 cm)** AND **`chazon_ish` (57.6 cm, 1.2×)**.
   - Parent surveyed archaeology and modern-city anchors in **world metres outside `temples`** so the 1.2× root scale never displaces terrain-sampled exhibits.
5. **Walkability, tunnels & camera clearance:**
   - Never plug walkable tunnels with opaque dark caps or solid plinths (`base: -134`). Use thin deck slabs (`base: -2.0`), cutout holes (`esplanadeHoles`), vaulted interiors, tunnel side-wall colliders (`noFloor: true`), and tunnel-aware camera clamping.
   - Keep `WalkGround.step()` sub-stepped (`<= 0.30` amah).
   - Preflight camera glide arcs (`stories*.ts`, `playthroughs.ts`) against ALL solids — explicitly check `start.x === partitionX` boundaries.
   - For 3D stories, verify every actor coordinate against `src/data/kedushahZones.ts`, suppress overlapping ambient static cast (`replaceExhibits` / `replaceFixed` / `hideStepMusicians`), and use Shittah-aware elevations (`secondTempleUlamTopAt`, `ulamApproach`, `standAt`) instead of hardcoded step heights.
   - Check *Har HaBayis* stations, benches, courts, circuits, and patrols against **Shittah-variant structures** (especially `ezrasNashimThird` walls, 22×22 corner *Lishkos*, balconies, and 15 semicircular steps), not just base `WALL_COLLIDERS`.

---

## Gate 3 — 3D Visual Detail, PBR & Craft Standards

1. **Macro/micro normal blending, PBR texture pipeline & material realism:**
   - Blend macro stonework/masonry weathering with fine tiling micro-detail normals where appropriate (e.g., `tb-macro` key in `src/materials/textures.ts`).
   - Decouple gilded Sanctuary floors (`inFloor`/`goldFloor`) from `pureGold`'s repeating `0.6 m` patina `map`/`aoMap`/`roughnessMap` (keep `pureGold` untouched), apply subtle brushed `beatenGoldNormal` (`normalScale: 0.05`, `roughness: 0.32`), and pair with dual Heichal + Devir `CubeCamera` → PMREM reflection probes so brushed gold reflects smoothly without diagonal striping.
   - **Tangent-space micro-normals:** Inside Three.js r187 GLSL `#include <normal_fragment_maps>`, `normal` is in view space and `mat3 tbn` is provided by `normal_fragment_begin`. Perturb micro-normals via `normal = normalize(normal + tbn[0] * d.x + tbn[1] * d.y)` (and a view-space cotangent frame in TSL) — **never** add tangent-space `vec3(d.xy, 0.0)` directly to view-space `normal`.
   - **2K/1K PBR texture pipeline:** Author flat top-down delit albedos, vet strictly per Article II (zero text, watermarks, or non-Torah iconography), apply Gaussian high-pass flattening on detail maps + cosine half-shift seamless wrapping, visually inspect a 2×2 tiled contact sheet before installing, and register in all 4 places: `public/textures/`, `src/materials/photoTextures.ts` (`FILES`/`DETAIL_FILES` + `MOBILE_512_KEYS`), `vite.config.ts` (`MOBILE_TEXTURES`), and `scripts/optimize-textures.mjs`.
   - Give architectural corners, plinths, steps, and vessels crisp chamfered edges rather than raw razor-sharp boxes where seen close up.
2. **Grounded contact & lighting response:**
   - Seat every vessel, bench, pillar, figure, and prop flush on its true floor height with grounded **contact AO discs / decals** — zero floating props or z-fighting (`polygonOffset: -2` for overlays in `presentDayMount.ts`, never `+2`).
   - For dark interior rooms (*Kodesh*, *Devir*, chambers) and figures, use **diffuse-modulated warm bounce** — **NEVER** flat uniform `emissive` on `vertexColors: true` figures (it washes out shading and turns silhouettes plastic).
   - Guard vertex colors: if assigning a `vertexColors: true` material (e.g., `chasedGold(m)`) to a `BufferGeometry` without a `color` attribute, reset `mat.vertexColors = false` so it never renders pitch black.
3. **Culling & disposal hygiene:**
   - Keep solid opaque architectural meshes and volumetric shafts `THREE.FrontSide` so Early-Z rejection holds; thin alpha-tested foliage, hair/beard cards, thin draped cloth hems, and water/translucent effects may render double-sided.
   - Always `.dispose()` every created `BufferGeometry`, cloned `Material`, `Texture`, `SkinnedMesh.skeleton` (on era eviction), and `window`/`document` event listener.
   - Verify resource leak check (`C3 - C2 = 0 / 0 / 0 / 0` for geometries / materials / textures / skeletons across enter→exit cycles) when adding lazy-loaded overlays or stages.

---

## Gate 4 — Performance & WebGPU TSL Parity

1. **Tiered lighting & bounded global `PointLight` constructors:**
   - Keep WebGL2 low/medium forward-shaded tiers lean at **6 global `PointLight` constructor sites** (`templeEras.ts` 2, `templeArchitecture.ts` 1, `kohanim.ts` 1, `shaders.ts` 2).
   - High/Ultra WebGL2, WebGPU, and native engines (UE5/Unity) may deploy localized uniform firelight pools, warm bounce radiosity, live reflection probes, and clustered/area lighting within frame budgets.
2. **`TB_NO_POINT_LIGHTS: ''` on every new/cloned exterior or standalone `MeshStandardMaterial`:**
   ```ts
   mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
   ```
   - Maintain the exact `6` `TB_NO_POINT_LIGHTS` guard entries in `src/builders/festivalStaging.ts` and add it to every new builder material outside the interior Sanctuary fill zone.
3. **Instancing, batching, sculpted GLB budgets & single WebGL context:**
   - Merge static geometry by material (`Kit` / `mergeGeometries`) and use `InstancedMesh` for repeating elements (columns, steps, crowds, stelae, props).
   - **Never coalesce distant sculpted `InstancedMesh`es into one giant AABB:** If instances span `> 40 m` or sit inside occluded ceilings/tunnels, keep them spatially localized per wing/structure (`LOCALIZED_ORNAMENTS` in `src/builders/templeArchitecture.ts`) or patch-culled (`scatter()` in `src/engine/scene.ts`) so `box.distanceToPoint(eye)` never locks LOD-0 on across the mount.
   - **Budget repeated sculpted GLBs by `tris × maxVisibleInstances` (not compressed KB):** Add explicit `ASSET_TIER_SIMPLIFY` targets in `scripts/compile-hero-assets.mjs` for any sculpted asset instanced `>= 50×` (small ornaments `< 0.7 m`: `lite <= 500–1,000`, `hd <= 800–1,600` tris; hillside groundcover/foliage `>= 300×`: `lite <= 500–1,100`, `hd <= 700–1,900` tris; remember flat-shaded split-normal meshes won't simplify in `MeshoptSimplifier` so author them lean in Blender).
   - **Smooth LOD ladders with checked 1080p switch distances:** Verify `dist_m ≈ error * size * AMAH / 0.000767` (architecture) or `error / 0.000767` (world-metre scatter). Keep sculpted GLB LOD-0 strictly for close-up inspection (`~3–15 m` ornaments, `~45–60 m` grass/scrub, `~130–180 m` trees/scarps), bridging through a procedural sculpted mid-LOD before coarse silhouettes.
   - Set `castShadow = false` on small/distant props, decorative clusters, tunnel internals, and un-LOD'd ground-flush perimeter rock/trim batches (e.g., `moriah-bedrock`).
   - Never create a second `THREE.WebGLRenderer` or `<canvas>`; never set `engine.scene.fog = null` (zero `fog.density = 0` instead).
4. **WebGPU TSL parity & progressive features (`0` `tslFallback`):**
   - For **every** custom `customProgramCacheKey` added in `src/materials/` or any builder (e.g., `tb-macro` v3, `tb-hearth-*`, `tb-water-*`, `festival-film`, `tb-billboard-veil`, `present-day-glass`, `tb-skin-sss*`, `tb-cloth-sheen*`, `tb-human-surface`, `modern-aerial-wall`), add a **matching TSL node case** in `src/materials/tslShaders.ts`, syncing `SHARED_DETAIL_MAPS` and `SHARED_FIRE_LIGHTS` bindings.
   - WebGL2 defaults to AgX tone mapping (`?tm=aces` fallback) with `GodraysPass` reusing `ContactShadePass.depthTexture`; WebGPU Ultra adds `SSGINode` + `TRAANode` (`samples: 0`, `setMRT(mrt({ output, velocity }))`) + stochastic `SSRNode` + `GodraysNode` with full `.dispose()` cleanup while keeping `0` `tslFallback` on all bridged materials.
5. **Lazy loading & `ultra_low` compatibility:**
   - Dynamically `import()` optional features (stories, playthroughs, cutaway, studio, modern city) so startup bundle stays lean (`0` bytes upfront).
   - Ensure the new feature works cleanly under **`ultra_low` quality mode** (with crowds/people unloaded and heavy optional FX disabled).
6. **Performance Guardrail Checklist (mandatory for every new feature/builder):**
   - [ ] **No static boot prose imports** into `src/main.ts` or `src/cinematic/flythrough.ts`.
   - [ ] **Indexed geometry & frozen transforms:** Use `weldIndexedGeometry()` / `IndexedTemplateCache` (`src/engine/indexedGeometry.ts`) instead of `.toNonIndexed()`, copy scratch ranges with `.slice()` (never raw `.subarray()` in `BufferAttribute`), and set `matrixAutoUpdate = false` on static geometry.
   - [ ] **Lazy reflection invalidation:** Call `engine.invalidateInteriorReflection()` on indoor-affecting state changes instead of synchronous 12-face `CubeCamera` bakes (never invalidate on pure scale toggles like `amahStandard`), and never toggle `LightProbeGrid.visible` across doorways on `medium+`.
   - [ ] **WebGL2 ↔ WebGPU pass-resolution symmetry:** Mirror any downscale, fusion, or skip (half-res ContactShade, quarter-res Godrays, single-sample depthless `EffectComposer`) in `src/engine/webgpuRuntime.ts` with pipeline caching.
   - [ ] **Dirty-checked crowds, audio & UI:** Dirty-check `FarBatch`/crowd/audio/VR/minimap updates, skip animating static-batched figures, reuse scratch objects in hot getters, and run a single explicit `updateMatrixWorld()` per frame (`withWorldMatrices`).
   - [ ] **CSS compositor hygiene:** Gate `backdrop-filter` off `low`/`ultra_low` and `prefers-reduced-transparency: reduce`, ban `box-shadow` `@keyframes` over WebGL, and apply `content-visibility: auto` + `contain: layout style` to long drawers.
   - [ ] **Monotonic ratchet:** Run `npm run ratchet` (exit `0`; run `-- --lower` when counts drop).

---

## Gate 5 — Multi-Language Localization (`en`, `he`, `fr`, `ru`, `es`)

1. **100% pure Hebrew (`he`):**
   - Every `he` field and inline `he:` literal MUST contain **zero Latin characters (`[A-Za-z]`)**.
   - Use reverent Hebrew (`אלוק*`, `ה׳`).
   - Wrap ratios (`1/4`, `2 / 4`) and directional Left/Right arrow pairs in `dir="ltr"` so RTL never reverses them.
   - In VR canvas (`src/engine/vrController.ts`), respect `ctx.direction = isHe ? 'rtl' : 'ltr'`.
2. **Additional locales (`fr`, `ru`, `es`) contract:**
   - `src/data/i18n.ts` defines `export type Lang = 'en' | 'he' | 'fr' | 'ru' | 'es'` with lazy-loaded `fr`, `ru`, and `es` locale bundles (`0` bytes in initial EN/HE load). Update **all** new UI chrome, zone headings, Shittah/Era titles, and control labels across every supported locale.
   - Maintain reverent Divine names in every language: English **`G-d`**, French **`D.ieu`**, Russian **`Б-г`**, Spanish **`Di-s`**, Hebrew **`אלוק*` / `ה׳`**.
3. **RTL mirroring:**
   - Use logical CSS properties (`margin-inline-start`, `padding-inline-end`, `inset-inline-start`, `border-inline-start`) so layouts mirror cleanly in Hebrew RTL without horizontal overflow.

---

## Gate 6 — Hierarchical Shittos & UI Accessibility

1. **Shittah zone & era relevance (`src/data/shittos.ts` + `src/ui/sourcesView.ts`):**
   - Current repo baseline: **43 `SHITTAH_CONTROLS`** and **15 `SHITTAH_PRESETS`** in `src/data/shittos.ts`.
   - Assign `zone: ShittahZoneId` (the hierarchical grouping contract for the Shittos drawer when adding/organizing controls; keep zone headings translated in all locales).
   - Register/verify era relevance in `readingShownIn(key, era)` (`src/ui/sourcesView.ts`) so controls show as active only in eras they affect, and off-era changes clearly offer navigation via `readingHome(key, era)`.
   - Keep legacy URL IDs working via `SHITTAH_VALUE_ALIASES` + `resolveShittahValue()`.
2. **Unified z-index stacking (`src/styles/main.css`):**
   - Use CSS tokens strictly — never hard-code raw z-index integers:
     - `--z-hud-ambient: 10`, `--z-hud-bar: 20`
     - `--z-overlay-scene: 26`, `--z-kedushah: 30`, `--z-tour: 31`, `--z-overlay-bar: 32`, `--z-shiur: 33`, `--z-classroom: 34`, `--z-studio: 36`
     - `--z-drawer: 42`, `--z-menu: 45`, `--z-walkthrough: 48`, `--z-banner: 48`, `--z-modal: 52`, `#loader: 60`
   - Drawer (`42`) and Modal (`52`) must ALWAYS sit above Story, Playthrough, Cutaway, and Studio overlays (`26–36`).
3. **Touch targets, focus & hidden state:**
   - Portrait mobile (`390×844`): interactive targets **`>= 44×44 px`**.
   - Landscape mobile (`844×390`): interactive targets **`>= 36×36 px`**.
   - **`hScroll = false`** (zero horizontal scroll overflow) on all viewports.
   - Hide inactive panels with `display: none` and/or `inert` — **never** `opacity: 0` alone.
   - Guard global HUD shortcuts (`src/ui/hud.ts`) when Story Theater, Playthroughs, modals, or Keilim Studio are active. Keep `.hud-restore` visible in hidden HUD mode on desktop and mobile.
   - When exiting a Playthrough from Overhead mode, restore walk perspective and walking state cleanly.

---

## Gate 7 — Cross-Engine Sync (Unity / Unreal / Godot)

Whenever you modify exported data (`sources.ts`, `sourcesHe.ts`, `certainty.ts`, `shittos.ts`, `eras.ts`, `dimensions.ts`, `kedushahZones.ts`, `sequences.ts`, or `StudyNotes.json` schemas):

1. Guard all browser/DOM reads (`typeof document !== 'undefined'`) in any module imported by Node exporters.
2. Regenerate modular data pack:
   ```bash
   node scripts/export-engine-pack.mjs --modular --data-only
   ```
3. Validate the exported pack (checks Unity `StudyNotes.json`, Unreal `TemplePackData`, certainty parity, `checkReverence`, and 10 kedushah roles):
   ```bash
   node scripts/validate-engine-pack.mjs
   ```
4. If no exported data changed, explicitly record Gate 7 as N/A in your summary.

---

## Gate 8 — Automated Regression Suite & Changelog

1. **Add a regression check in `scripts/test.mjs`:**
   - Follow the existing naming sequence (currently through `checkPass122` — add the next sequential `checkPassXX()` function).
   - Enforce every new invariant in code per Constitution Article V: a rule not checked by code is only a request. Include pure-Hebrew, `sourceId`, reverence, forbidden-reference, Shittah collision/option count, `TB_NO_POINT_LIGHTS`, and TSL parity assertions as relevant.
   - Whenever adding a new repeated sculpted GLB or high-count `InstancedMesh` (`count >= 50`), register its `(lite, hd)` triangle ceiling in `sculptedTriCaps` in `scripts/test.mjs` and audit main-view & close-up `tris × count`, active LOD level, and AABB span (flagging any single `InstancedMesh` with `span > 60 m` stuck at LOD-0 or `> 150k` triangles in the main view).
2. **Add a user-facing entry in `src/data/changelog.ts`:**
   - Write plain-language EN and HE highlights for users — **zero** `Pass #` prefixes, zero internal filenames, zero dev tokens.
   - Keep `he` 100% pure Hebrew (zero `[A-Za-z]`).
3. **Run the full required verification suite:**
   ```bash
   npm run typecheck
   npm test
   node --input-type=module -e "import {validateBlueprint} from './src/data/dimensions.ts'; const issues=validateBlueprint(240); console.log(issues); process.exitCode=Number(issues.length>0)"
   npm run build
   ```
   All four commands MUST exit `0`.

---

## Gate 9 — Headless Chromium Visual Critique

1. Render affected views deterministically (`?deterministic=1&live=0`) via Playwright / `scripts/test-visual.mjs` or `scripts/render-stills.mjs` across:
   - **Desktop (`1280×720`)** — EN & HE RTL
   - **Mobile Portrait (`390×844`)** — EN & HE RTL
   - **Mobile Landscape (`844×390`)** — EN & HE RTL
2. **Visually inspect EVERY captured screenshot** — never treat exit code `0` as proof of visual quality. Check for:
   - Clipped, floating, buried, or z-fighting geometry
   - Wall/floor seams, camera clipping inside walls or under `FrontSide` decks
   - Over-bright flat emissive figures or pitch-black missing vertex-color meshes
   - Seamless 2×2 tiling on any newly added PBR or detail textures (zero visible seams or illumination gradients)
   - Zero coal/vessel wall clipping (e.g., *Machtah* live coals inside the bronze pan) and smooth satin-gold Sanctuary floor reflections (zero diagonal striping)
   - Clean volumetric cumulus clouds and depth-aware god-rays (zero banding, stepping, or blowout)
   - Hebrew RTL mirroring, `dir="ltr"` ratios/arrows, truncated badges, z-index overlap, and horizontal overflow (`hScroll = false`)
   - Touch target sizes (`>= 44×44` portrait / `>= 36×36` landscape)
3. Confirm **`0` console errors, `0` uncaught page errors, and `0` failed HTTP requests (4xx/5xx)**.
4. Record screenshots/findings briefly and fix any defect before committing.
5. **Mandatory Independent UI/UX Review Gate (for any new or substantially modified UI surface, modal, drawer, overlay, or user flow):**
   - Launch a **fresh independent read-only review agent** that did not author the UI change to audit it against [`docs/USER_PERSONAS.md`](docs/USER_PERSONAS.md) (`P1`–`P10`) and [`docs/UX_AUDIT.md`](docs/UX_AUDIT.md).
   - Verify: (1) zero sign-in walls / clean guest & offline classroom UX, (2) single-layer `Escape` & focus trap/restoration, (3) `>= 44×44 px` coarse touch targets, `>= 11 px` font floor, `dvh` fallbacks, `overscroll-behavior: contain`, and `backdrop-filter` gated off `low`/`ultra_low` & `prefers-reduced-transparency`, (4) z-index tokens & zero pill/drawer collisions, (5) 6-language & RTL purity (`en`, `he`, `yi`, `fr`, `ru`, `es`), and (6) live Playwright visual inspection across `1440×900`/`1280×720` EN & HE RTL, `390×844`, and `844×390`.
   - Fix all **Critical** and **High** findings before committing.

---

## Mandatory Story Accuracy & Pre-Ship Review Protocol

Whenever adding or substantially editing ANY 3D story (`src/data/stories*.ts`, `src/builders/storyStage*.ts`, `src/data/grandeur.ts`, `src/data/storyCommentaries.ts`), enforce **all five pillars** below before committing:

1. **Chronology & Era Fidelity:**
   - Place every story in exact historical chronological order inside both `StoryId` and `STORY_MENU` in `src/data/grandeur.ts` (and keep `docs/MIKDASH_STORIES_ROADMAP.md` synced).
   - Stage all **Hasmonean / pre-Herodian Second Temple stories (~165–63 BCE)** — including `chashmonaim_altar_stones`, `chanukah_menorah`, `yochanan_bas_kol`, `esrog_nisuch`, and `choni_hameagel_rain` — strictly in `group: 'bayis_sheni_ezra'` AND `era: 'bayis_sheni_ezra'`, never Herodian `bayis_sheni`.
   - Use `hideTemple: true` (or far-outside-Mount terrain) for stories occurring outside Jerusalem / off the Temple Mount (e.g., Vespasian's camp, Mediterranean harbor) — while noting that `temples.visible = !hidden` also hides the Western Wall if used during Kotel scenes.
2. **Person-by-Person `kedushahZoneAt()` Audit:**
   - Build a complete actor table listing every spawned actor's role, `(x, y, z)`, `kedushahZoneAt()` zone, posture (standing/seated/prostrating), and primary-source justification.
   - **Zero** ordinary *Yisraelim* inside *Ezras Kohanim* (`x < 14` in Ezra / `x < 39` in Third Temple) except momentary *semichah*, *shechitah*, or *tenufah*.
   - **Zero** non-Kohanim standing inside Level 8 *Bein HaUlam VeLaMizbeach*.
   - **Zero** non-Beis-David sitting inside the *Kodesh* or *Azarah* — including the Kodesh half (`z < 67.5`) of *Lishkas HaGazis* (scribes stand and disciples sit strictly in the Chol half `z >= 67.5`).
3. **Ambient Cast & Architecture Suppression:**
   - Suppress every overlapping static era figure/exhibit using recursive `replaceExhibits` / `replaceFixed` (never `.children.find()`), `hideByName`, and `hideStepMusicians` (including `music--1-3` and `music-1-3`).
   - Wire `setSolitaryHeichal(true)` in `src/main.ts` for all Yom Kippur solitary Heichal/Devir scenes (*Vayikra* 16:17) and reset in `onExit()`.
   - Hide completed Sanctuary structures, altar fire, and daytime staff during pre-completion, destruction, or silent scenes (`Stage.hideExceptLand` / `replaceFixed`).
   - Keep story-targetable exhibit groups (such as `'copy: Kano'` containing `'Muchni'`) OUT of `STATIC_COPY_STANDS` in `src/builders/templeEras.ts`.
4. **Ritual Handedness, Realism & Shared Helper Hygiene:**
   - **Four Species (*Sukkah* 37b, *Shulchan Aruch OC* 651:2):** Lulav in **RIGHT hand (`rightForearm`)**, Esrog in **LEFT hand (`leftForearm`)**, realistic citron scale (`0.48–0.50`) with *pitam* upright.
   - **Silver *Chatzotzros* (*Bamidbar* 10:8):** **Kohanim (`kohen_white` / `elder_kohen_gadol`) ONLY** — never assign `blow_trumpet` to `levi_choir`. Levi'im play `kinnor` (mounted on **`leftHandHold`**, plucked by right arm), cymbals, flutes, or sing.
   - **Safe cloth dyeing & child rigs:** Use `applySafeClothTint` (`aSurf < 0.1`, preserving `clothMat`, `TB_NO_POINT_LIGHTS`, and TSL parity) — never tint skin, face, hair, beards, eyes, or dyed stripes. Use clean-shaven child dresses (`child_shmuel`, `child_sheni`, `child_modern`) — never shrunk bearded adults.
   - **Poses, anchors & cleanup:** Use `buildLipTrumpetProp()` mouthpiece at lip height (`y = 0.007`), `applyProstrationPose` for *hishtachavayah*, live `updateMatrixWorld(true)` before palm/spout anchors (water/oil streams anchored directly at spout world positions), properly oriented open Sefer Torah scrolls (ink facing reader/audience, palms flush on rollers), palm-flush prop offsets in `offerBeforeHim()`, Shittah-aware `ulamApproach` / `standAt()`, and reset every shared dynamic material (such as `mats.woolRibbon`) inside `clear()`.
5. **Mandatory Independent Pre-Ship Story Review Gate:**
   - Before committing any new or substantially modified story, launch a **fresh independent read-only review agent (strictly 1 dedicated agent per story)** that did not author the edit.
   - The reviewer must audit all 6 dimensions: (1) **Chronology & Era**, (2) **Location, Architecture & Elevation**, (3) **Person-by-Person Halachic Positions & Period Dress**, (4) **Props, Poses, Handedness & Physical Realism**, (5) **Ambient Cast Suppression & Collisions**, and (6) **Primary Sources, Commentaries & 100% Pure Hebrew**.
   - Every **Critical** and **High** finding must be fixed and re-verified before merge.

---

## Quick Gate Checklist

- [ ] Gate 1: Primary Torah citations, Archaeological Context separated, 0 Avodah Zarah, `SOURCE_ENTRIES` + `certainty.ts`
- [ ] Gate 2: Coordinates/normals, `floor = U + 0.08`, `validateBlueprint(240) === []`, 48 cm & 57.6 cm Amah, `WalkGround` & Shittah collisions
- [ ] Gate 3: Macro/micro normals (tangent-space `tbn` / TSL cotangent frame; `inFloor` decoupled from `pureGold` patina + `beatenGoldNormal` + dual PMREM probes; 4-way PBR sync + 2×2 check), chamfers, contact AO discs, diffuse bounce (no flat emissive), `FrontSide`, `.dispose()` / `C3 - C2 = 0/0/0/0`
- [ ] Gate 4: Still `6` `PointLight` sites, `TB_NO_POINT_LIGHTS: ''`, instancing/batching, localized sculpted AABBs & `ASSET_TIER_SIMPLIFY`/`sculptedTriCaps` budgets (no `span > 60 m` LOD-0 locks), `weldIndexedGeometry`/`IndexedTemplateCache` + `matrixAutoUpdate = false`, no static boot prose imports in `main.ts`/`flythrough.ts`, `invalidateInteriorReflection()` (no sync cubemap bakes), WebGL2/WebGPU pass-resolution symmetry (`0` `tslFallback`), dirty-checked crowds/audio, `backdrop-filter` gating + `content-visibility: auto`, `ultra_low` compatible, `npm run ratchet` passes
- [ ] Gate 5: 100% pure Hebrew + `dir="ltr"` isolates, reverent names (`G-d` / `D.ieu` / `Б-г` / `Di-s` / `אלוק*`), RTL mirroring, `fr`/`ru`/`es` bundles updated if active
- [ ] Gate 6: `ShittahZoneId` + `readingShownIn`, CSS z-index tokens, touch targets (`44×44` / `36×36`), `hScroll = false`, `display: none` / `inert`, 10-persona UI/UX review gate (`docs/USER_PERSONAS.md`)
- [ ] Gate 7: `export-engine-pack.mjs --modular --data-only` & `validate-engine-pack.mjs` (or N/A justified)
- [ ] Gate 8: `checkPassXX()` in `scripts/test.mjs`, plain-language EN/HE `changelog.ts`, `typecheck` + `test` + `validateBlueprint` + `build`
- [ ] Gate 9: Headless Chromium EN & HE visual critique (`1280×720`, `390×844`, `844×390`), `0` console/page/HTTP errors
- [ ] **Story Gate (mandatory for stories):** Chronology/Hasmonean era, person-by-person `kedushahZoneAt()` audit, ambient cast suppression, handedness/realism helpers, **and 1 fresh independent read-only review agent per story (0 unresolved Critical/High findings)**
