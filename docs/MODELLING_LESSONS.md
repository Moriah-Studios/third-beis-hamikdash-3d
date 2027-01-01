# 3D Modelling, Architecture, Performance & UX Lessons Learned

This document records hard-won engineering, 3D geometry, halachic-accuracy, performance, and UX lessons from building and refining the interactive 3D Beis HaMikdash reconstruction. Review this before modifying any builder, collider, era layout, shader, or overlay so past bugs are never repeated.

---

## 1. Coordinate System & Polygon Winding

- **World axes (amos & meters):**
  - `+X` = **East** (Mount of Olives / East Gate)
  - `-X` = **West** (Ulam → Heichal → Kodesh HaKodashim → Western Wall / Kotel)
  - `+Z` = **South** (Southern Steps / Sha'arei Chuldah / Ophel)
  - `-Z` = **North** (Beis HaMitbachayim / Sha'ar Tadi)
  - `+Y` = **Up** (`1 amah = 0.48 m`, constant `AMAH` in `src/data/dimensions.ts`)
- **Herodian Retaining Wall segment normals (`HERODIAN_WORLD_METERS` / `HERODIAN_AMOS`):**
  - The perimeter polygon runs `nw → ne → se → sw → bend`.
  - **CRITICAL:** Along `sw → se` (Southern Wall), **`-c` is NORTH (inward onto Har HaBayis)** and **`+c` is SOUTH (outward toward the Ophel)**. Never guess normal signs by intuition — verify against the segment vector (`se - sw` points east `+X`; rotating left/north is `-Z`).
  - Along `sw → bend` (Western Wall), `-c` is WEST (outward toward Kotel Plaza / Robinson's Arch) and `+c` is EAST (inward).
  - *Past bug avoided:* Placing Huldah exit stair hoods on `+c` instead of `-c` pointed the stone hoods backward; checking segment bearing fixed orientation cleanly.

### Metres of the stage are not metres of the world
- The visitor can choose an *amah* of `0.48`, `0.54` or `0.576 m`, and then the root of the scene is scaled by `1`, `1.125` or `1.2`. Only at `0.48 m` are the two kinds of metres the same, so a mix of them is invisible there.
- **The hands of a Kohen (`setPose` of `animatedKohen` in `korbanosStage.ts`) take places of the group in which he stands**, and never the result of `localToWorld` or `matrixWorld`. The solver once undid the scale of the world on places that never had it, and at `0.576 m` the hands were up to a metre from the *Mizrak*.
- Compare the whole stage at each size with that at `0.48 m`: every matrix, brought back into the space of the stage, must be the same. `scripts/test-cycle22-mantaflow-blood-fluid.mjs` does this for every rite in every era.

---

## 2. Floor Offsets, Elevations & Avoiding Buried Geometry

- **Gilded interior floor offset (`templeEras.ts`):**
  - `gilded()` raises the Sanctuary gold floor slab to `floor = U + 0.08` above the structural level `U`.
  - Always seat interior vessels, *Parochos* hems, and *Even HaShtiyah* (`3 etzbaos = 3/24 = 0.125 amah`) at **`floor`**, NEVER at `U`. Placing *Even HaShtiyah* at `U` buried 64% of the stone beneath the floor slab.
  - Whenever an elevation changes in `templeEras.ts`, sync the matching coordinates in `src/data/eras.ts` (`secondTemplePlan`), `src/data/sequences.ts` (`secondTemplePlaces`), `src/data/playthroughs.ts`, and `docs/TORAH_SPEC.md`.
- **Stepped terrain & cheek walls (`existingPlatform.ts`, `templeEras.ts`):**
  - Flanking cheek walls alongside descending stairs (like the Southern Steps) must step down with each tread (`sy + 1.05`). Using a single full-height rectangular box creates a floating "stairway to nowhere" cliff face.
- **Measured hills (`jerusalemDem.ts`, `earlyErasDem.ts`, `demGrid.ts`):**
  - `scripts/fetch-real-dem.mjs` bakes the SRTM heights. Run it with `--check` to compare the files with the source. `earlyErasDem.ts` must stay out of the start of the app: only `givonGround.ts` and `templeEras.ts` import it.
  - In Jerusalem, `measuredTerrainShare` in `scene.ts` is exactly 0 within 660 m of the Even HaShtiyah and in two boxes beyond it (the lower City of David, and the top of Har HaMishchah). Add a box there before you build on ground farther out.
  - After any change to the Jerusalem ground, run `scripts/build-terrain-erosion-map.mjs` again, because the mask is baked from the same heights. Then raise the cache version in `public/sw.js`, because textures are cached by version.
  - Things that stand on far ground at a fixed height must move with it: `BEACON_HILLS` in `festivalStaging.ts`, `FESTIVAL_SITES` in `events.ts`, pins and cameras.
  - Draw far ground with rings round the middle of the scene. A square grid with stretched outer cells gives long streaks of light and shade.
- **Aerial Modern City vs. Stylized Ancient Blocks (`jerusalemCity.ts`):**
  - When real Bing aerial Modern Jerusalem imagery is active in `bayis_shlishi`, hide conflicting stylized ancient Ir David / Ophel / Pilgrimage Road / HaMillo placeholder blocks so they never float over or z-fight with the real aerial terrain.

---

## 3. Subterranean Tunnels, Colliders & Wall-Clipping Prevention

- **Real hollow tunnels — no opaque black box caps:**
  - Never plug a subterranean portal (like Double & Triple Huldah Gates) with an opaque `m.dark` box or extrude a solid plinth across the tunnel volume.
  - Instead, recess the retaining plinth behind the gates, cut matching stairwell openings in the esplanade deck (`esplanadeHoles` / `deckShape.holes`), and build continuous stepped floors, ashlar side walls, and barrel-vaulted arches all the way from the lower threshold to the upper daylight exit.
- **Multi-level `WalkGround` slabs (`src/cinematic/flythrough.ts`):**
  - An upper plaza deck above walkable tunnels MUST NOT have `base: -134` — that treats the entire subterranean volume as solid rock and blocks walkers inside tunnels. Give the deck a thin slab (`base: -2.0`) with cutouts over stairwell exits, add perimeter retaining skirts below `y = 0` with openings at the gates, and add explicit tunnel side-wall colliders (`noFloor: true`) so walkers cannot clip sideways out of a tunnel.
- **Sub-stepped continuous movement (`WalkGround.step()`):**
  - Checking only the destination `(x + dx, z + dz)` lets Shift-sprint or lag spikes tunnel straight through thin walls (Parochos, Soreg, chamber partitions). Always sub-step movement in `<= 0.30`-amah increments with wall sliding at each sub-step.
- **Tunnel-aware camera clamping (`clampCameraAboveGround()` & `WalkGround.cameraFloor()`):**
  - Free-explore ground clamping must check whether the camera is inside a Huldah tunnel corridor footprint before clamping `y` up to the esplanade deck (`0` / `-1.68 m`); otherwise orbiting or flying into tunnels snaps the camera out onto the roof.
  - It MUST also clamp against every raised walkable solid (`!solid.noFloor` — Azarah floors, Sanctuary plinths, Kevesh ramp, Mizbeach, stairs) via iterative `cameraFloor()` resolution so orbiting low can never slip underneath `FrontSide` marble pavements or inside the hollow Kevesh ramp (which makes Kohanim and coals on top appear to float in mid-air). Keep non-floor entries in `WALL_COLLIDERS` tagged `noFloor: true` so vertical walls never catapult the explore camera up to roof height.
- **Shittah-Variant Wall & Step Clearance (`harHabayisLife.ts` vs `shittahVisuals.ts`):**
  - Never test Har HaBayis benches, courts, donation chests, pilgrim circuits, or night-watch patrols only against base `WALL_COLLIDERS`! Optional/preset Shittah structures — especially `ezrasNashimThird` (`x ∈ [100, 186]`, `z ∈ [-67.5, +67.5]`, West Wall `x ∈ [100, 102.5]`, East Wall `x ∈ [183.5, 186]`, four 22×22 corner Lishkos at `|z| ∈ [43, 65]`, balconies, and the 15 semicircular steps radius `20.5` centered at `(100, 0)`) — add real 10–14 amah stone walls right inside the eastern outer court.
  - Whenever `ezrasNashim` is enabled in `bayis_shlishi`, switch to the dedicated `THIRD_EZRAS_NASHIM` plan (keyed in `stageKey` and rebuilt in `setEzrasNashim`) so every semicircular bench, chest row, circuit, and patrol route clears every wall, corner Lishkah, column, and step cleanly.
- **Verify `validateBlueprint(240)` after any dimension/station edit:**
  - Run `node --input-type=module -e "import {validateBlueprint} from './src/data/dimensions.ts'; const issues=validateBlueprint(240); console.log(issues); process.exitCode=Number(issues.length>0)"` — output must be `[]`.

---

## 4. Halachic & Architectural Modelling Rules

- **Bayis Sheni & Ezra Double Parochos (*Amah Traksin*, *Yoma* 5:1):**
  - Never use a center-parted curtain (`z ∈ [-2.3, +2.3]`) in `buildSheni` or `buildEzra`.
  - Outer (eastern) Paroches at `x ≈ -113.05` is pinned/folded open at the **south (`+Z`)** end; inner (western) Paroches at `x ≈ -113.95` is pinned/folded open at the **north (`-Z`)** end, separated by the 1-amah (*48 cm*) stone corridor.
  - Always keep `w.screens` portal gaps, `flythrough.ts` walk colliders, and Devir camera coordinates aligned with the offset openings so cameras never shoot straight into the closed center panels.
- **Bayis Sheni Outer Heichal Paroches & Golden Vine:**
  - Include the embroidered outer Paroches at the Heichal entrance (*Shekalim* 8:5, *Middos* 3:7) and monumental man-tall golden grape clusters (*Middos* 3:8).
- **Heichal Floor Finish:**
  - *I Melachim* 6:30 and *Middos* 4:1 describe seamless gold-plated cedar flooring — do not introduce stone floor grid seams or stale `"floor grid"` / `"חלוקת הרצפה"` source copy.
- **Aron HaBris Triple-Nested Construction (*Yoma* 72b):**
  - Model the three nested boxes (outer gold, acacia wood core, inner gold) as distinct separable parts alongside the *Kapores* (1 tefach), beaten-gold *Cheruvim* (10 tefachim wing clearance, *Sukkah* 5b), *Luchos HaBris*, *Sefer Torah* on its ledge (*Bava Basra* 14a), *Tzintzenes HaMan*, and *Mateh Aharon*.
- **Period-Appropriate Civilian Dress Across Every Era:**
  - Special Halachic garments (*Bigdei Kehunah*, *Bigdei Zahav*, *Bigdei Lavan*, Levi'im, King/Melech) stay constant across eras.
  - Ordinary civilians / pilgrims / crowds (across `harHabayisLife.ts`, `festivalStaging.ts`, `avodahSequences.ts`, `playthroughWorld.ts`, `storyStage.ts`, and `jerusalemCity.ts`) MUST wear period-appropriate dress for the active era:
    - **Bayis Shlishi:** Contemporary Shabbat/Yom Tov dress reflecting the full 13-style diversity of Klal Yisrael (`MODERN_STYLES` in `src/builders/humanFigures.ts`) — **Chassidish** (black silk bekishe/kapote, gartel, fur shtreimel/spodik & peyos), **Chabad** (black suit, white shirt, pinched Borsalino fedora, full beard & tzitzis), **Brisk** (long black frock, buttoned white shirt without tie, wide upturned-brim hat & extra-long wool tzitzis), **Yeshivish Flat Hat** (curled-edge Homburg/Hamburg flat hat, dark suit/frock & tie), **Chazon Ish** (modest dark frock/jacket, no-tie buttoned white shirt, velvet kippah & long tzitzis), **Yerushalmi** (golden-ochre striped silk kaftan, gartel & shtreimel/spodik), **Sefardi** (navy/charcoal Yom Tov suit/blazer, embroidered velvet kippah & trimmed beard), **Sefardi Chacham** (distinguished dark robe/suit & rabbinic headwear), **Bukharian** (embroidered Bukharian pillbox cap & dress suit), **Teimani** (embroidered cap, neat side *simanim* & modest dress), **Ethiopian** (white ceremonial cap & Shabbat attire), **Dati Leumi** (crisp white Shabbat shirt without jacket, navy/charcoal trousers, knitted *kippah serugah* & dangling tzitzis), and **Modern Orthodox (ModOx)** (light-blue/white shirt, blazer/slacks & suede/knit kippah) — still barefoot on Har HaBayis per *Berachos* 9:5 / *Beis HaBechirah* 7:2, NEVER ancient robes & turbans.
    - **Bayis Sheni & Ezra:** Second Temple Judean tunics & draped tallit mantles with clavi stripes and headwraps.
    - **Mishkan / Shiloh / Bayis Rishon:** Biblical wool/linen tunics, woven sashes, and Biblical headcloths.
- **Era & Stage Index Consistency:**
  - Match each playthrough's `era` to its halachic setting (e.g., Yom Kippur *Amah Traksin* / bare *Even HaShtiyah* belongs in `bayis_sheni`, not `bayis_shlishi`).
  - Whenever stages are added, split, or reordered in `src/data/sequences.ts`, audit every numeric stage index in `src/data/playthroughs.ts`, `src/data/stories.ts`, and `src/data/liveSchedule.ts`.
- **Forbidden Citations & Non-Masoretic Variants:**
  - Always cite primary Hebrew/Rabbinic texts directly (Tanach, Mishnah, Bavli, Yerushalmi, Rambam, Rashi, Tosafos, Radak, Metzudos) and keep the Masoretic 12-step Ulam (*Middos* 3:6).
- **Zero Avodah Zarah / Non-Torah Iconography in Textures, Reliefs & Tapestries:**
  - Generated or hand-painted art (`public/textures/paroches-lion-v4.webp`, `paroches-eagle-v4.webp`, `yerios-tapestry-v3.webp`, `gold-cheruvim-relief-v4.webp`, and the procedural fallbacks in `src/materials/textures.ts`) must never borrow Christian, Byzantine, Renaissance, Assyrian, or pagan imagery: no church angels, praying/folded hands, halos, four-winged seraphs, or Mesopotamian bearded genies. Reject any generated image that shows them, even if it looks "ancient".
  - Draw only what primary sources describe. *Paroches* & *Yerios*: *Shemos* 26:1/31, *Rashi* and *Yoma* 71b–72b — four yarns (*Techeiles*, *Argaman*, *Tola'as Shani*, *Shesh*), **no gold thread**, lion & eagle. The procedural *Paroches* fallback is pure geometric brocade (medallions, rosettes, pomegranates) with no figures, so nothing unsourced shows before the WebP loads.
  - *Yechezkel* 41:18–19 wall relief: palms (*timoros*), *p'turi tzitzim* (blossoms), and a *keruv* with a clean-shaven *ravyah* (child's) face towards one palm and a young-lion face towards the other (*Sukkah* 5b), with exactly two outstretched wings (`drawKeruv` has no folded lower wing pair).
  - Tile prep: a vertically tiling relief must contain a whole number of repeats (one blossom band per period). Crop right above the final duplicate band before resizing, and preview a 2×2 tile before installing.

---

### Story Staging, Halachic Handedness & Independent Review Lessons (77-Story Audit)

1. **Suppress ambient era cast recursively:** Both `replaceExhibits()` and `Stage.replaceFixed()` must traverse all descendants (not `.children.find()`), `hideStepMusicians()` must hide `music--1-3` and `music-1-3`, `setSolitaryHeichal(true)` must run during Yom Kippur Heichal/Devir scenes (*Vayikra* 16:17), and targetable exhibit stands (`'copy: Kano'` containing `'Muchni'`) must stay out of `STATIC_COPY_STANDS`.
2. **No unauthorized entry or sitting:** Audit every actor against `kedushahZoneAt()` — keep ordinary *Yisraelim* out of *Ezras Kohanim* (except *semichah*/*shechitah*/*tenufah*) and Level 8 *Bein HaUlam VeLaMizbeach*, and keep scribes standing and disciples seated strictly inside the Chol half (`z >= 67.5`) of *Lishkas HaGazis*.
3. **Chronological & era discipline:** Stage Hasmonean stories (~165–63 BCE) in `group: 'bayis_sheni_ezra'` and `era: 'bayis_sheni_ezra'` (never Herodian `bayis_sheni`), and order `STORY_MENU` / `StoryId` strictly chronologically (e.g., David before Shlomo, Chizkiyahu Year 1 Great Pesach before Year 14 siege, Alexander before Shimon's later 40 years, altar stones before Chanukah).
4. **Children, women & cloth-only tinting:** Never shrink bearded adults for children — use clean-shaven `'child_shmuel'`, `'child_sheni'`, and `'child_modern'`. Never multiply whole-mesh `clothMat.color` or `instanceColor` over skin/faces/hair — always use `applySafeClothTint()` (`aSurf < 0.1`).
5. **Silver *Chatzotzros* belong to Kohanim only (*Bamidbar* 10:8):** Never assign `blow_trumpet` to `levi_choir`; route silver trumpets to `kohen_white` / Kohanim and keep Levi'im on `kinnor`, flutes, cymbals, or song.
6. **Ritual handedness & prop geometry:** Mount Lulav on `rightForearm` and Esrog on `leftForearm` (`scale ~0.48–0.50`, *pitam* upright, *Sukkah* 37b / SA OC 651:2); mount `kinnor` on `leftHandHold` (right arm plucks); align `buildLipTrumpetProp()` mouthpiece to lip height (`y = 0.007`); anchor pouring water/oil streams to live `getWorldPosition()` spout anchors; call `updateMatrixWorld(true)` before computing grip transforms; delegate *hishtachavayah* to `applyProstrationPose()` (never manual hip detachment); reset shared dynamic materials (`mats.woolRibbon`) inside `clear()`; align open Sefer Torah `rotation.y` so ink faces reader/audience with palms flush on rollers; use Shittah-aware `ulamApproach()` instead of hardcoded step heights.
7. **Source cards & `SOURCE_ENTRIES`:** Keep `SOURCE_ENTRIES` counts synchronized with `TORAH_SPEC.md`/`SOURCES_CATALOG.md`; check every `storyCommentaries.ts` citation against the exact Rambam/Gemara chapter/halachah (e.g., *Devarim* 16:21 no-trees law is *Hilchos Avodas Kochavim* 6:9, not *Beis HaBechirah* 1:9).
8. **Mandatory pre-ship independent review:** Run 1 fresh read-only review agent per new or substantially modified story covering chronology, location, person-by-person halachah, handedness/realism, ambient suppression, and sources/pure Hebrew before merging (full protocol in `.agents/skills/add-shittah-or-feature/SKILL.md`).

---

### Regression checks from passes 7–12

- In `presentDayMount.ts`, use a polygon offset of `-2` for overlays. A positive offset of `+2` pushes them behind the surface.
- Only use flat `normalMap = null` on `inFloor`/`goldFloor` when falling back to coarse low-res Sobel normals. On Phase 6/6.5 desktop tiers, decouple `inFloor` from `pureGold`'s repeating `0.6 m` patina `map`/`aoMap`/`roughnessMap` (leaving `pureGold` intact), use `roughness: 0.32` with subtle `beatenGoldNormal` (`normalScale: 0.05`), and back it with dual Heichal & Devir `CubeCamera` → PMREM reflection probes for smooth brushed-gold reflections without tiled striping.
- Parent surveyed archaeology in world metres outside `temples`. At 57.6 cm per amah the root scales by 1.2×, displacing exhibits from their sampled terrain positions.
- Guard DOM access before reading `clientHeight`. The Node exporter in `export-engine-pack.mjs` runs without a document.
- Preflight the entire camera flight arc against solids. Check `start.x === partitionX` explicitly so a flight starting on the partition cannot skip the opening test.
- Dispose each `SkinnedMesh.skeleton` on era eviction to release bone textures. When copying the Shulchan into earlier eras, use one loaf shape per position. A `box` and a `boat` together double the bread.

## 5. 3D Rendering Performance & GPU Budget Guardrails

- **Tiered Lighting & Global Illumination (Amended Article VI §2)**
  - The existing forward-shaded rig keeps six WebGL2 global `PointLight` constructor sites (`templeArchitecture.ts`, `templeEras.ts`, `kohanim.ts`, `shaders.ts`) so low/medium WebGL2 tiers avoid expensive unrolled fragment loops.
  - Set `defines: { ...mat.defines, TB_NO_POINT_LIGHTS: '' }` on distant/outer forward-shaded `MeshStandardMaterial`s. On High/Ultra desktop WebGL2, WebGPU, and native engines (UE5/Unity), localized uniform-based firelight pools, warm radiosity bounce, baked/live local reflection probes, and clustered/area lighting are permitted within frame budgets.
- **Static batching & GPU instancing:**
  - Merge static meshes by material (`Kit` / `mergeGeometries`) and use `InstancedMesh` for repeated elements (stelae, mikva'os, crowds, lulavim, flying esrogim). Never spawn dozens of individual `THREE.Mesh` objects for repeating props.
  - Set `castShadow = false` on decorative/distant clusters, small props, subterranean tunnel internals, and un-LOD'd ground-flush perimeter rock/trim batches seated inside a larger structure's shadow (e.g., `moriah-bedrock` ledges at the foot of the 500-amah retaining walls saved ~130k tris per shadow pass).
  - Keep solid opaque architectural walls and volumetric shafts `THREE.FrontSide` so Early-Z depth rejection stays intact; thin alpha-tested foliage cards, hair/beard cards, thin draped cloth hems, and translucent/water effects may render double-sided with accurate normals.
- **Sculpted GLB Triangle Budgets, Localized AABBs & LOD Ladders (Rosette / Pomegranate / Flora Lessons):**
  - **Budget by `tris × maxVisibleInstances`, never by compressed GLB file size:** Meshopt makes a 7,056-tri GLB look tiny (`~49 kB`), hiding multi-million-triangle runtime blowouts when instanced 400–2,000× (500 gold rosettes at 4,232/7,056 tris hit **2.12M–3.53M tris** in the main view; 400 Yachin & Boaz pomegranates at 2,352/3,920 tris spiked to **940k–1.57M tris** in the Ulam; 950 grass tussocks ran **1,790–2,984 tris** per 0.55 m tuft). Keep high-res masters in `assets-src/models/`, define explicit per-asset `lite`/`hd` targets in `scripts/compile-hero-assets.mjs` (`ASSET_TIER_SIMPLIFY` — never rely on the default `before >= 1500` skip for high-count scatter meshes), and enforce hard caps in `scripts/test.mjs` (`sculptedTriCaps`).
  - **Flat-shaded / split-normal caveat:** `MeshoptSimplifier` cannot weld or collapse triangles across split per-face normals (`judean_karst_scarp_sculpt`, `judean_outcrop_crag_sculpt`, `judean_talus_boulder_sculpt`). Author flat-shaded rock masters near their target triangle count directly in Blender and pair them with tight LOD-0 switch distances.
  - **Never merge distant sculpted `InstancedMesh` groups into one giant AABB:** `visibility.ts` evaluates LOD via `box.distanceToPoint(eye) * pixel`. Pooling 3 outer gates 240 m apart into one `InstancedMesh` makes `distanceToPoint(eye) === 0` from anywhere on Har HaBayis, silently defeating both frustum culling and LOD switching — even for 432 downward-facing ceiling-coffer rosettes hidden inside covered gate tunnels. Keep sculpted ornaments localized per wing/area (`LOCALIZED_ORNAMENTS` in `src/builders/templeArchitecture.ts`) or patch-culled (`scatter()` in `src/engine/scene.ts`) whenever instances span `> 40 m` or sit inside occluded ceilings.
  - **Bridge sculpted GLB LOD-0 through a procedural mid-LOD with screen-checked switch distances:** Check actual 1080p (`45°` FOV, `pixel ≈ 0.000767 rad/px`) switch distances (`dist_m ≈ error * size * AMAH / 0.000767` in `templeArchitecture.ts`, or `error / 0.000767` in world-metre scatter) before choosing LOD errors. Reserve sculpted GLB LOD-0 strictly for close-up inspection (`~3–15 m` for small ornaments, `~45–60 m` for 0.5–1 m grass/scrub, `~130–180 m` for hillside trees/scarps), stepping down to a lean procedural sculpted LOD-1 before dropping to coarse silhouettes.
- **Near masonry keeps its shape on every tier (Inner East Gate lessons):**
  - **Report the true error of a coarse copy.** When all corners within a cell of 1.4 m move to their mean, the error is about 1.4 m, not 0.36 m. (The width of the cell is the nominal error and not a strict limit: the furthest corner moves 1.1 times as far.) `withCoarserMasonry()` reports that width and marks the batch `holdsShape`, and `visibility.ts` then draws no such copy within 30 m, whatever the tier and the triangle budget ask for.
  - **Give each gate a batch of its own.** The distance of a batch counts from its box. A box round the whole court is 0 m away from everywhere, so nothing in it can keep its detail by distance.
  - **Size a relief from its measured shape.** `palmGeometry()` is 4.6 amos wide and 9.9 high, and the sculpted palm is a little larger. Use `palmFit()` for a field, and never set the width and the height apart from each other.
  - **Keep every source in every copy of a batch.** A reading takes sources out of a shared batch. If the coarsest copy has only those, nothing is left of the others far away. `joinOuterLOD()` keeps the last finer copy of a source that the cell would swallow.
  - **Write down what has to be there.** A check that lists what the model shows and then looks at that list passes when a gate or a vessel is gone. `GATE_STONE` and `REQUIRED` in `scripts/lib/foreground.mjs` are written by hand. Count the triangles that are drawn (draw range, hidden groups and materials), not those in the geometry.
  - **Trim that stands out from a wall needs its own walk solid.** A walker is stopped 18.24 cm from a wall. That is 0.38 amah of 48 cm, but 0.32 of 57.6 cm, and then a post of 0.38 reaches past the camera. `KODESH_HAKODASHIM.trim` gives the depth to the builder and to `trimColliders`, and the guard walks up to the walls with all three sizes.
  - **Check the assembled scene in every reading.** Pillars of one reading stood across the palms of the default gates. Neither was wrong by itself.
  - `scripts/lib/foreground.mjs` checks all this on the triangles that are drawn, and that no smoke is without its fire and no vessel without its parts. `npm test` runs the fast part, and `scripts/test-foreground-lod-guard.mjs` all seven eras.
- **Single WebGL Context:**
  - Never create a second `THREE.WebGLRenderer` / `<canvas>` for sub-views (like the Keilim 3D Studio). Reuse the primary renderer by toggling scene visibility and restoring `renderer.localClippingEnabled` cleanly on exit.
  - Never set `engine.scene.fog = null` before calling `engine.setTimeOfDay(...)` (`applyPreset` reads `fog.color`); zero `fog.density = 0` instead.
  - Never assign a `vertexColors: true` material (like `chasedGold(m)`) to a `BufferGeometry` lacking a `color` attribute — missing vertex colors multiply by `(0, 0, 0)` and render pitch black. Always guard `if (mat.vertexColors && !geo.getAttribute('color')) mat.vertexColors = false`.
- **Lazy Loading & Complete Disposal:**
  - Keep optional experiences (Stories, Playthroughs, Sanctuary Cutaway, Keilim 3D Studio, Modern City) dynamically imported (`0` bytes at startup).
  - `src/main.ts` loads the interface (HUD, sources, eras with their words, film, map, account) with one `import()` of `src/ui/interface.ts`. Never import those modules statically from `main.ts` or from a module of the scene: use `eraLayout.ts` for measures, `sourceIds.ts` for ids and `words.ts` for `t()`. `scripts/test.mjs` checks the imports and the size of the start.
  - An address that opens on an earlier era builds only `buildLentArchitecture()`. Whatever reads the parts of the Third House must first await `ensureArchitectureBuilt()` in `main.ts`. If an earlier era copies another part of the House, add its `source` to `LENT` in `templeArchitecture.ts`. The House is then built after the photographs of the stone, which change the roughness and tint of the library, so `installArchitecture()` gives it the finish of the opening (`src/materials/openingFinish.ts`) and lets the culling sort it by its own rooms.
  - Always `.dispose()` every created `BufferGeometry`, cloned `Material`, `Texture`, and `window`/`document` event listener when an overlay or scene closes.
- **Reverent Interior Lighting Contrast:**
  - Avoid overly bright flat `w.fill` inside the Heichal and windowless Kodesh HaKodashim so Menorah light, incense glow, and gilded surfaces have depth and reverence.

### 10 Performance Architecture Guardrails

1. **Single-sample depthless `EffectComposer`:** Never pass `samples > 0` or `depthBuffer: true` to `EffectComposer` (its internal `.clone()` multiplies MSAA VRAM and triggers redundant color+depth resolves on 2D post quads). Draw the 3D scene into a dedicated MSAA target (e.g., `ParticleRenderPass`) and resolve once.
2. **Zero doorway/runtime light or `LightProbeGrid` `.visible` toggles:** Three.js keys shader programs on active light/probe counts (`numLightProbeGrids`, `NUM_POINT_LIGHTS`). Keep `LightProbeGrid.visible = true` continuously on `medium+` tiers, repositioning it out of range with `intensity = 0` outdoors so crossing doorways never triggers shader-compile storms.
3. **Never `.toNonIndexed()` loaded/sculpted assets; preserve indexed geometry & spatial instance compaction:** Always use `weldIndexedGeometry()` (`src/engine/indexedGeometry.ts`), partition global ornament instances and `>180 m` earlier-era spans spatially for portal culling, and reuse `IndexedTemplateCache` for repeated primitives.
4. **Never pass `.subarray()` views of oversized scratch `TypedArray`s into long-lived `BufferAttribute`s:** A `.subarray()` view pins the entire parent `ArrayBuffer` forever; always `.slice()` (or `TypedArray.from(...)`) populated ranges into exact-sized backing buffers.
5. **Non-blocking Frame-1 cold boot & lazy reflection invalidation:** Never block non-deterministic Frame 1 on `photos`, `marbles`, or `liveSchedule`, and never run synchronous 12-face `CubeCamera` bakes on outdoor Shittah/era/scale toggles — call `engine.invalidateInteriorReflection()` (and never invalidate for pure scale changes like `amahStandard`). Keep desktop Keilim Studio warm and use `renderer.compileAsync()` prewarm. What is built after Frame 1 runs as steps: write `buildXSteps()` with a `yield` between the parts (`src/engine/steps.ts`), let the synchronous `buildX()` drain it, and run it with the pacer of the page (`src/engine/pacer.ts`), which gives one build a turn of 10 ms in each frame (or every 20 ms while a slow GPU keeps the frames waiting) and stands back while the visitor clicks, types, drags or scrolls. Add the result hidden, call `warm()` on it, and only then show it, so that its shaders link before a frame needs them. A change in the number of lights links every shader in view again: hold the place of a light that comes later with one of zero power. `scripts/test-cycle23-boot-zero-freeze.mjs` measures all this in a browser.
6. **Strict WebGL2 ↔ WebGPU pass-resolution symmetry:** Whenever a WebGL2 pass is downscaled, fused, or skipped (half-res ContactShade, quarter-res Godrays, gain-0 skip), update `src/engine/webgpuRuntime.ts` in the same change and cache post pipelines per mode (`MAX_CACHED_PIPELINES`).
7. **CSS compositor & UI hygiene over WebGL:** Always gate `backdrop-filter: blur(...)` off `low`/`ultra_low` tiers and `prefers-reduced-transparency: reduce`, ban `@keyframes` blocks animating `box-shadow` over WebGL (use `transform`+`opacity`), apply `content-visibility: auto` + `contain: layout style` to long drawers, debounce live search, and cache viewport dimensions instead of reading `clientWidth`/`clientHeight` after DOM writes.
8. **GLB texture deduplication, `ImageBitmap` decoding & SW hygiene:** Deduplicate embedded GLB textures via ref-counted content hashing (`src/engine/assetLibrary.ts`), pair tier eviction with `disposeHeroAsset()`, decode PBR textures off-thread via `createImageBitmap`, disable repeat-visit SW background revalidation on version-pinned assets (`/textures/*`, `/models/*`, `/data/*`), and cache `.glb`/`.ktx2` plus Cloudflare `public/_headers`.
9. **Behavior-first regression tests & Three.js version lock:** Test invariants behaviorally/structurally in `scripts/test.mjs` rather than fragile single-line whitespace substrings, and verify installed `node_modules/three` matches `package-lock.json` at test startup.
10. **Per-frame CPU hygiene:** Run a single explicit `updateMatrixWorld()` per frame (`withWorldMatrices`), dirty-check `FarBatch`, contact-shadow, audio, VR, and minimap updates, skip animating static-batched figures, and reuse scratch objects in hot getters.

### Phase 6 & 6.5 PBR, Shader & Post-Processing Lessons

- **Decouple `inFloor` from `pureGold` patina maps:** Inheriting `pureGold`'s repeating `0.6 m` `metalPainter` `map`/`aoMap`/`roughnessMap` onto the large Sanctuary floor created diagonal tiled striping. Clear those maps on `inFloor`, set `roughness: 0.32`, `metalness: 0.96`, `beatenGoldNormal` at `(0.05, 0.05)`, and `envMapIntensity: 0.95` while leaving `pureGold` itself untouched (`scripts/test.mjs` asserts `pureGold` invariants).
- **Tangent-space micro-normals only:** In Three.js r187 GLSL `#include <normal_fragment_maps>`, `normal` is already in view space while `mat3 tbn` comes from `normal_fragment_begin`. Perturb micro-normals via `normal = normalize(normal + tbn[0] * d.x + tbn[1] * d.y)` — and use the matching view-space cotangent frame (`dFdx`/`dFdy` of `positionView` and `uv()`) in `src/materials/tslShaders.ts`. Adding tangent-space `vec3(d.xy, 0.0)` directly to view-space `normal` twists shading with camera angle.
- **2K/1K Nano Banana PBR workflow:** Author flat top-down delit albedos, vet strictly per Article II, apply Gaussian high-pass flattening on detail maps + cosine half-shift seamless wrap, visually verify a 2×2 tiled contact sheet before installing, and register in all 4 places: `public/textures/`, `src/materials/photoTextures.ts` (`FILES`/`DETAIL_FILES` + `MOBILE_512_KEYS`), `vite.config.ts` (`MOBILE_TEXTURES`), and `scripts/optimize-textures.mjs`.
- **Dual Sanctuary probes & *Machtah* containment:** Bake separate Heichal and Devir `CubeCamera` → PMREM probes (with `setDevirReflectionEnvMap(null)` and `.dispose()` on both `webglcontextrestored` and `dispose()`). Keep `machtah()` live-coal beds tightened (`liveCoals(..., 0.056)` at `pan.y + 0.005`) so black coal meshes never clip through the bronze pan wall.
- **AgX, God-rays, WebGPU Ultra & shader tests:** Default to AgX tone mapping (`?tm=aces` fallback). Reuse `ContactShadePass.depthTexture` in `GodraysPass`. On WebGPU Ultra, `TRAANode` requires `samples: 0` and `scenePass.setMRT(mrt({ output, velocity }))` alongside `SSGINode`, stochastic `SSRNode`, and `GodraysNode` — dispose every pass node cleanly. When upgrading skyline or cloud shaders, update obsolete literal substring checks in `scripts/test.mjs` without weakening the underlying visual/halachic invariants.
- **WebGL2 light-chunk ↔ WebGPU light-node parity:** Any custom WebGL2 lighting chunk patch in `src/engine/scene.ts` (such as Sanctuary lamp bounce, sun terms, or box-projected room reflection probes) MUST have a matching registered WebGPU light node / TSL bridge path in `src/materials/tslShaders.ts` (and neutral probe sync before baking interior probes), or WebGL2 and WebGPU interiors silently diverge in brightness and warmth.

---

## 6. UI/UX, Accessibility, Hebrew RTL & VR Guardrails

- **Unified Z-Index Hierarchy (`src/styles/main.css`):**
  - Always use the CSS z-index tokens (`--z-hud-ambient: 10`, `--z-hud-bar: 20`, `--z-overlay-scene: 26`, `--z-overlay-bar: 32`, `--z-studio: 36`, `--z-drawer: 42`, `--z-modal: 52`, `#loader: 60`).
  - Drawer (`42`) and Feedback Modal (`52`) MUST stay above Story, Playthrough, Cutaway, and Keilim Studio overlays so clicking "Sources" or "Feedback" never opens behind an active panel.
- **No Traps or Hidden Interactive Panels:**
  - Hidden HUD mode (`data-mode="hidden"`) must keep `.hud-restore` visible on BOTH desktop and mobile.
  - Hide inactive HUD panels with `display: none` / `inert` (never `opacity: 0` alone) so keyboard Tab order and screen readers never enter invisible controls.
  - Guard global HUD keyboard shortcuts (`hud.ts`) when Story Theater, Playthroughs, or Keilim Studio are active so `Space`/`Arrows`/`Esc` never hijack the active overlay.
  - When exiting a Playthrough from Overhead mode, explicitly reset walk perspective & walking state so the user is never stranded in an avatar-less 3rd-person camera.
- **100% Pure Hebrew & RTL Hygiene:**
  - Every `he` string and inline `he:` literal MUST contain **zero Latin letters (`[A-Za-z]`)** (enforced by `npm test` and `i18n.ts`).
  - Wrap numeric ratios (`1/4`, `2 / 4`) and directional Left/Right button pairs in `dir="ltr"` so RTL never reverses them.
  - In VR canvas rendering (`vrController.ts`), set `ctx.direction = isHe ? 'rtl' : 'ltr'`, render panels with `depthTest: false`, and track UI press consumption between `selectstart` and `select` to prevent trigger-release click-through.
- **Valid `sourceId` References:**
  - Every `sourceId` in `stories.ts`, `playthroughs.ts`, and `playthroughWorldData.ts` must exist in `SOURCE_ENTRIES` (`src/data/sources.ts`), automatically enforced by `scripts/test.mjs`.
- **Boot-State Clickability & Pointer-Aware Copy (Rule P6):**
  - Any fixed banner or control that can appear while `#loader` (`z-index: 60`) is visible (`body:not(.is-ready)`) MUST be styled in `src/styles/base.css` (not only lazy `main.css`), elevated above `#loader` while loading (`body:not(.is-ready) .sw-update-banner { z-index: 65; }`, dropping back to `--z-banner: 48` once `body.is-ready` hides `#loader`), and verified via `document.elementFromPoint()`.
  - Every UI string telling the user to interact (`tap` vs. `click`) must be pointer-aware via `matchMedia('(pointer: coarse)')` across all 6 languages (`en`, `he`, `yi`, `fr`, `ru`, `es`).

---

## 7. Seven Anti-Rework Engineering Lessons (`P1`–`P7`, Cycles 7–10 Post-Mortem)

1. **Zero unsourced architectural trim (`P1`):** Never add decorative lips/curbs to sacred vessels or the *Mizbeach* without an explicit primary source (*Middos* 3:3 / *Beis HaBechirah* 2:13–14 leave the *Kevesh* edges flush). Verify exact primary Hebrew texts (*Bava Kamma* 82b canonical 10 vs. *Rambam* 7:14 / *Tosefta*; *Hilchos Shofar* 1:1, 1:6) instead of coding from memory, and never append speculative rationales where *Chazal* state received tradition (*gemara*).
2. **Global *tzni'us* & *kedushah* discipline (`P2`):** Women's figures across ALL builders (`harHabayisLife.ts`, `jerusalemPilgrims.ts`, `humanFigures.ts`) use loose, un-cinched, floor-length drapes with opaque dark non-leather stockings on *Har HaBayis* / closed modest shoes in city streets (zero bare female legs/feet). Zero church landmarks in Modern Jerusalem. Zero Azarah sitting/sleeping, N–S sleeper orientation (*Beis HaBechirah* 7:9), and floor bedding without bed frames (*Beis HaBechirah* 8:6).
3. **3×2 rendered-triangle & 10 cm body clearance (`P3`):** Never duplicate coordinates across files (e.g., mikvaos + bathers + audio share one `mikvehSite()` helper). Always test rendered triangles honoring `geometry.drawRange`, picking the uppermost triangle with tunnel openings enabled across all **3 *Amah* sizes (`0.48`, `0.54`, `0.576 m`) × 2 terrain grids (`fine`, `coarse`)**, plus rotated OBB checks and 8-way full-body raycasts from **10 cm ankle height to 2.5 m headroom**.
4. **Shared geometry ↔ collider parity (`P4`):** Rendered stairs, gates, landings, and Shittah variants must share dimension specs with `WalkGround` solids, include every layout-affecting Shittah key in `groundOf()`'s cache key AND pass it into the solid builder, test bidirectional `WalkGround.step()` across every Shittah option & *amah* size, and verify overhead portal culling never hides open stairwells (like the Huldah Triple Gate shaft).
5. **Material luminance floor & non-overlapping exploded views (`P5`):** Keep photo-mapped stone tints at linear luminance `>= 0.55` (dark sRGB hexes turn stone pitch black), keep stone finishes matte and restrained, replace untextured flat placeholder slabs on hero masonry, and ensure every Keilim Studio exploded view cleanly separates nested parts without crashing walls together while preserving halachic unity (*Mikshah* *Kapores*+*Cheruvim*, *lo yasuru* *Badim*).
6. **Boot-state hit-testing & pointer-aware copy (`P6`):** Verify `elementFromPoint()` while `#loader` is up and adapt `"click"` vs. `"tap"` strings to `(pointer: coarse)`.
7. **Adversarial behavioral tests & cross-model sign-off (`P7`):** Never reuse a builder's own analytic helper to validate its geometry, never silently skip `NaN` ray hits or write `|| true`, prefer behavioral assertions over fragile single-line literal checks in `scripts/test.mjs`, require independent cross-model adversarial review before merge, and deploy to `staging` first.

---

## 8. Mikdash Organic Forge v2 Standard (Reference-Guided Sculpt → Retopo → Bake → Screen-Pixel LOD)

Rigged hero human figures, sculpted sacred headwear, and close-up organic assets authored in Blender 5.3 (`scripts/baku/author-forge-v2-*.mjs`) follow this 5-stage clean-room GPL-3.0-or-later production pipeline:

1. **Halachically Vetted Multi-View Reference Sheets BEFORE 3D Modeling:**
   - Generate and halachically vet three clean-room studio reference sheets prior to writing 3D mesh code:
     - **45° Hero Studio Sheet:** verifies garment proportions, period-appropriate fabrics, muted natural palettes, *tzni'us* coverage, barefoot soles on *Har HaBayis* (*Berachos* 9:5), smooth finished woven hems with zero decorative edge fringe, and exact halachic details (e.g., 4 single knotted white-and-*techeiles* *tzitzis* at the 4 corners only per *Bamidbar* 15:38; 72 bells/72 pomegranates on the *Me'il* per *Zevachim* 88b).
     - **5-View Full-Body Clay + Quad Wireframe Turnaround** (`0°`, `40°`, `90°`, `140°`, `180°`): locks silhouette, A-pose arm clearance, hem heights, and quad loop density from all angles.
     - **5-View Dedicated Head Bust Clay + Quad Wireframe Turnaround:** locks facial planes (brow ridge, deep-set eyelids, aquiline nose bridge/nostrils, cheekbones, lips, ears), sculpted layered beard, and headwrap/turban folds + rear trailing tail.
2. **High-Poly Organic Sculpt Master First + Visual Clay Critic Loop:**
   - Author the dense high-poly organic sculpt master first (`~80k–200k` quads) capturing fine anatomical planes, eyelid creases, beard tufts, diagonal turban folds, gravity-draped cloth flutes, and knotted cords.
   - Render automated 5-view grey clay full-body and head-bust turnarounds directly in Blender 5.3 and visually diff side-by-side against the vetted reference sheets, iterating on proportions, drapery, and facial anatomy before locking the bake.
3. **Animation-Ready Quad-Dominant Retopo Cage:**
   - Construct clean, animation-ready quad-dominant retopology cages (`~4,000–5,200` quads with only minimal pole triangles → `~8,000–10,500` exported indexed tris for `hd`) with uniform deforming edge loops around the neck, shoulders, elbows, wrists, waist, knees, ankles, mantle drape, and tunic hem.
   - Enforce `FrontSide` opaque outward-facing normals (`< 6.5%` turned-in hem fold area), `y = 0` barefoot soles, `+Z` facing, open shoulder armholes clearing sleeves in raised-arm poses, and shared nested-garment skinning envelopes (`sharedTorsoDrape`) with positive radial clearance (measured `>= 1.8 mm` at tightest collar drape, verified via zero exact triangle-triangle crossings across poses) so layered garments never intersect in bind or animated poses.
4. **Screen-Pixel UV Priority, High-to-Low CPU Cycles Bake & Runtime Quality-Tier LOD Budgeting:**
   - Pack UV charts by close-up screen-pixel contribution: allocate `>= 2.0×` linear texel density (measured `~4.4×` on `hero_levi_sculpt`) to **face + eyes + beard + wrapped headcloth/turban** over lower tunic skirts.
   - Bake full-figure dressed Ambient Occlusion via Cycles on CPU (`scene.cycles.device = 'CPU'`) alongside high-to-low tangent-space Normal, Albedo, and packed ORM (`R=AO, G=Roughness, B=Metalness`) maps with zero cross-layer ray bleed; keep matte cloth/skin (`roughness > 0.5`, `metalness < 0.05`) and wet glossy eyes (`roughness < 0.2`), with `0` WebGPU TSL fallback.
   - Enforce compiled Meshopt GLB budgets (`scripts/compile-hero-assets.mjs`): **`hd` (`<= 11,500 tris`, `<= 1,050 kB`)** and **`lite` (`<= 5,500 tris`, `<= 240 kB`)**, keeping `lite < hd` in both triangles and bytes. At runtime in `src/builders/sculptedHumanLoader.ts`, the two loaders intentionally use distinct tier thresholds: `createNearHeroPool` (Har HaBayis crowd pool with `20 m` / `24 m` proximity hysteresis) selects `lite` on `medium` & `high` and `hd` on `ultra` (falling back to Reef Strata LOD / hemi-octahedral impostors at distance), whereas `createSculptedHeroHumanManager` (dedicated Avodah, festival, and street hero manager) stays procedural below `high`, selects `lite` on `high`, and `hd` on `ultra`.
5. **20-Bone Skinning, Exact Triangle-Crossing Multi-Pose Audit & Cross-Model Sign-Off:**
   - Rig to the exact 20-bone `humanRigGait.ts` hierarchy with finite normalized `<= 4`-bone weights (`|sum - 1| < 0.004`), and run automated adversarial multi-pose audits covering **bind, idle, walking, fast walking, prayer bowing, full `0.9` deep bending (idle, holding, leaning), harp/lyre playing, carrying (`avodah_hold`), and turning** — verifying `0` exact triangle-triangle intersections across sleeves vs tallis, tunic vs tallis (including all arm-weighted triangles), belt vs tunic/tallis/sleeves, hands vs sleeves/cuffs, and turban tail vs collar; `0.0 mm` attachment gap on all 4 corner *tzitzis* and the rear turban tail; clean `high → ultra → low → high → dispose` lifecycle disposal; live headless Chromium close-up verification (`0` console/page/WebGL errors); and independent cross-model adversarial review before merging.

---

## 9. Liquids From a Solver (Mantaflow FLIP Caches)

The thrown, poured and sprinkled blood of the *Korbanos* is baked with Blender 5.3 (`scripts/baku/bake-mantaflow-blood-fluid.mjs` and `mantaflow-blood-fluid.py`) and played by `src/builders/bloodFluidCache.ts`. What we learned:

- **Blender 5.3 does not apply surface tension to liquids.** Its script asks Mantaflow for the pressure without the level set, and then the tension is left out silently: a thread at rest never draws itself together. The bake wraps `manta.solvePressure` and passes the level set and its curvature. Check any new solver version with a thread at rest: its ends must draw in at about `sqrt(2 * tension / (density * radius))`.
- **The walls of the solver have no friction.** Blood on a wall falls freely and is gone in a quarter of a second. The bake slows the cells that touch the stone by the drag of a draining film, `3 * viscosity / (density * thickness^2)`.
- **Know the units.** Mantaflow counts 2.5 time units in a second, and lengths in cells. Run `--calibrate` after a change of version: a thrown block must follow the path of a falling body.
- **Never bend one frame into the next.** A liquid parts and joins, so each frame has triangles of its own. Between frames each corner moves on with its stored speed. Check that way as well as the frames: where the blood struck, long triangles cut the edge of the stone by 9 mm between two frames that were both right. The packer slows such corners down.
- **Bake before one altar, lay it over all of them.** The cache has its origin at the edge that is struck, and both walls are its axes. At the stone nothing is bent, so blood that lies on the wall in the bake lies on it in every era and at every size of the *amah*. Only the flight between the lip and the stone is stretched.
- **Bake on one thread.** On several threads the rounding differs from run to run, and with it the triangles. With `--threads=1` (the default) two bakes gave the same bytes.
- **Give a moving mesh a fixed box.** The engine measures each mesh once and later hides what lies outside the view by that box. Blood that was measured before its first drop stayed hidden for the rest of the rite. `playFluid` takes a box that holds the whole clip.
- **Give the solver room above the flight.** The ceiling of its space is a wall. The first throw touched it at the top of its arc and was pressed into a flat slab. Compare the highest point of each frame with the domain before you change the shape of the source.
- **Make a sheet thinner about its own middle.** The solver draws nothing thinner than some three cells, so blood in the air is drawn half as thick. Done about the arc of the flight, this also took away half of the hollow, and the sheet looked flat. `slimmed()` in the packer now finds the middle of the sheet at each corner.
- **What hangs on something must not move with its own speed.** Between two frames the player moved the sheet 2.5 cm off the lip of the *Mizrak* and put it back with the next frame. While the bowl pours, the stored speed now grows from nothing at the lip. Look at such a join in steps of one millisecond, and take the largest gap, not the smallest. At 60 pictures a second a gap of 12 mm that lasted 2 ms was missed.
- **An arc begins at the lip.** The first drop of a throw still lies in the bowl, behind the lip. When the warp carried the arc backward past the lip, a throw that goes down lifted that drop 39 mm above the rim. Behind the lip the blood keeps the place that the solver gave it.
- **The solver leaves an empty cell in the corner between a wall and a floor.** Blood that runs down a wall then hangs above its own pool. `meniscus()` in the Blender script fills that corner with a hollow bead before the surface is reduced. The bead must go on beside the film too, where a low ridge of blood lies along the wall and the pool begins a little before it. Count the bodies in every frame, then look into the corner along slanted lines for any dry place that blood encloses: one body can still have an open slit.
- **Look for flat triangles after the numbers are rounded.** On the grid of 0.2 mm a thin triangle can lose its area. The packer takes such triangles out and checks that the skin is still closed.
- **Blood leaves a hand that moves.** Take the starting place from the finger of the figure that is drawn, at the moment at which the hand stops, and drive both by one clock (`SPRINKLING` in `kohanim.ts`). Two loops of different length drift apart, however well each of them looks.
- **A variant of the altar may need a place of its own for the blood.** By R. Yose the altar of the wilderness is ten *amos* high, and the bank of its ramp covers the foot of the south wall. There the throw goes to 3.7 *amos*, where that wall is free. A test may count a wet place only when nothing stands between it and the open court. Do not count what lies on the bank instead.
- **Measure against the altar as it is drawn.** `scripts/test-cycle22-mantaflow-blood-fluid.mjs` looks for crossings between the blood and the triangles of the real altar, its *Karkov*, staves and rings, and does not trust the numbers of the builder.

---

## 10. Required Verification Before Every Commit / Push

1. `npm run typecheck` — zero TypeScript errors.
2. `npm test` — passes all pure-Hebrew, source-parity, `sourceId`, shittos, story/scene count, and scene-batch checks.
3. `node --input-type=module -e "import {validateBlueprint} from './src/data/dimensions.ts'; const issues=validateBlueprint(240); console.log(issues); process.exitCode=Number(issues.length>0)"` — returns `[]`.
4. `npm run build` — clean Vite bundle with no startup chunk regressions.
5. Headless Chromium WebGL verification on modified eras/modes — zero console/page errors and visual inspection of affected views.
