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

---

## 2. Floor Offsets, Elevations & Avoiding Buried Geometry

- **Gilded interior floor offset (`templeEras.ts`):**
  - `gilded()` raises the Sanctuary gold floor slab to `floor = U + 0.08` above the structural level `U`.
  - Always seat interior vessels, *Parochos* hems, and *Even HaShtiyah* (`3 etzbaos = 3/24 = 0.125 amah`) at **`floor`**, NEVER at `U`. Placing *Even HaShtiyah* at `U` buried 64% of the stone beneath the floor slab.
  - Whenever an elevation changes in `templeEras.ts`, sync the matching coordinates in `src/data/eras.ts` (`secondTemplePlan`), `src/data/sequences.ts` (`secondTemplePlaces`), `src/data/playthroughs.ts`, and `docs/TORAH_SPEC.md`.
- **Stepped terrain & cheek walls (`existingPlatform.ts`, `templeEras.ts`):**
  - Flanking cheek walls alongside descending stairs (like the Southern Steps) must step down with each tread (`sy + 1.05`). Using a single full-height rectangular box creates a floating "stairway to nowhere" cliff face.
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
    - **Bayis Shlishi:** Contemporary Shabbat/Yom Tov dress reflecting the full 9-style diversity of Klal Yisrael — **Chassidish** (black silk bekishe/kapote, gartel, fur shtreimel/spodik & peyos), **Chabad** (black suit, white shirt, pinched Borsalino fedora, full beard & tzitzis), **Brisk** (long black frock, buttoned white shirt without tie, wide upturned-brim hat & extra-long wool tzitzis), **Yeshivish Flat Hat** (curled-edge Homburg/Hamburg flat hat, dark suit/frock & tie), **Chazon Ish** (modest dark frock/jacket, no-tie buttoned white shirt, velvet kippah & long tzitzis), **Yerushalmi** (golden-ochre striped silk kaftan, gartel & shtreimel/spodik), **Sefardi** (navy/charcoal Yom Tov suit/blazer, embroidered velvet kippah & trimmed beard), **Dati Leumi** (crisp white Shabbat shirt without jacket, navy/charcoal trousers, knitted *kippah serugah* & dangling tzitzis), and **Modern Orthodox (ModOx)** (light-blue/white shirt, blazer/slacks & suede/knit kippah) — still barefoot on Har HaBayis per *Berachos* 9:5 / *Beis HaBechirah* 7:2, NEVER ancient robes & turbans.
    - **Bayis Sheni & Ezra:** Second Temple Judean tunics & draped tallit mantles with clavi stripes and headwraps.
    - **Mishkan / Shiloh / Bayis Rishon:** Biblical wool/linen tunics, woven sashes, and Biblical headcloths.
- **Era & Stage Index Consistency:**
  - Match each playthrough's `era` to its halachic setting (e.g., Yom Kippur *Amah Traksin* / bare *Even HaShtiyah* belongs in `bayis_sheni`, not `bayis_shlishi`).
  - Whenever stages are added, split, or reordered in `src/data/sequences.ts`, audit every numeric stage index in `src/data/playthroughs.ts`, `src/data/stories.ts`, and `src/data/liveSchedule.ts`.
- **Forbidden Citations & Non-Masoretic Variants:**
  - Always cite primary Hebrew/Rabbinic texts directly (Tanach, Mishnah, Bavli, Yerushalmi, Rambam, Rashi, Tosafos, Radak, Metzudos) and keep the Masoretic 12-step Ulam (*Middos* 3:6).
- **Zero Avodah Zarah / Non-Torah Iconography in Textures, Reliefs & Tapestries:**
  - Generated or hand-painted art (`public/textures/paroches-tapestry-v2.webp`, `yerios-tapestry-v2.webp`, `gold-cheruvim-relief-v2.webp`, and the procedural fallbacks in `src/materials/textures.ts`) must never borrow Christian, Byzantine, Renaissance, Assyrian, or pagan imagery: no church angels, praying/folded hands, halos, four-winged seraphs, or Mesopotamian bearded genies. Reject any generated image that shows them, even if it looks "ancient".
  - Draw only what primary sources describe. *Paroches* & *Yerios*: *Shemos* 26:1/31, *Rashi* and *Yoma* 71b–72b — four yarns (*Techeiles*, *Argaman*, *Tola'as Shani*, *Shesh*), **no gold thread**, lion & eagle. The procedural *Paroches* fallback is pure geometric brocade (medallions, rosettes, pomegranates) with no figures, so nothing unsourced shows before the WebP loads.
  - *Yechezkel* 41:18–19 wall relief: palms (*timoros*), *p'turi tzitzim* (blossoms), and a *keruv* with a clean-shaven *ravyah* (child's) face towards one palm and a young-lion face towards the other (*Sukkah* 5b), with exactly two outstretched wings (`drawKeruv` has no folded lower wing pair).
  - Tile prep: a vertically tiling relief must contain a whole number of repeats (one blossom band per period). Crop right above the final duplicate band before resizing, and preview a 2×2 tile before installing.

---

### Regression checks from passes 7–12

- In `presentDayMount.ts`, use a polygon offset of `-2` for overlays. A positive offset of `+2` pushes them behind the surface.
- Keep `normalMap = null` on `inFloor` and `goldFloor`. Applying normal maps in `scene.ts` breaks reflections on metallic gold into ripples.
- Parent surveyed archaeology in world metres outside `temples`. At 57.6 cm per amah the root scales by 1.2×, displacing exhibits from their sampled terrain positions.
- Guard DOM access before reading `clientHeight`. The Node exporter in `export-engine-pack.mjs` runs without a document.
- Preflight the entire camera flight arc against solids. Check `start.x === partitionX` explicitly so a flight starting on the partition cannot skip the opening test.
- Dispose each `SkinnedMesh.skeleton` on era eviction to release bone textures. When copying the Shulchan into earlier eras, use one loaf shape per position. A `box` and a `boat` together double the bread.

## 5. 3D Rendering Performance & GPU Budget Guardrails

- **Audit 10B M7 — zero new dynamic `PointLight`s**
  - The existing shader-integrated rig has six constructor sites. `templeArchitecture.ts` supplies the Sanctuary fills, `templeEras.ts` supplies earlier room fills and the pillar of fire, `kohanim.ts` supplies Menorah glow, and `shaders.ts` has separate wood-fire and lamp-flame lights. A site can create several lights. These six sites give no allowance for additional lights.
  - Every new `MeshStandardMaterial` must set `defines: { ...mat.defines, TB_NO_POINT_LIGHTS: '' }` so Three.js skips expensive per-fragment point-light loops.
  - Use warm emissive geometry, lightweight glow sprites, and restrained directional/hemisphere lighting for torches, Menorah flames, coals, and studio rims.
- **Static batching & GPU instancing:**
  - Merge static meshes by material (`Kit` / `mergeGeometries`) and use `InstancedMesh` for repeated elements (stelae, mikva'os, crowds, lulavim, flying esrogim). Never spawn dozens of individual `THREE.Mesh` objects for repeating props.
  - Set `castShadow = false` on decorative/distant clusters, small props, and subterranean tunnel internals.
  - Keep opaque walls and volumetric shafts `THREE.FrontSide` so Early-Z depth rejection stays intact.
- **Single WebGL Context:**
  - Never create a second `THREE.WebGLRenderer` / `<canvas>` for sub-views (like the Keilim 3D Studio). Reuse the primary renderer by toggling scene visibility and restoring `renderer.localClippingEnabled` cleanly on exit.
  - Never set `engine.scene.fog = null` before calling `engine.setTimeOfDay(...)` (`applyPreset` reads `fog.color`); zero `fog.density = 0` instead.
  - Never assign a `vertexColors: true` material (like `chasedGold(m)`) to a `BufferGeometry` lacking a `color` attribute — missing vertex colors multiply by `(0, 0, 0)` and render pitch black. Always guard `if (mat.vertexColors && !geo.getAttribute('color')) mat.vertexColors = false`.
- **Lazy Loading & Complete Disposal:**
  - Keep optional experiences (Stories, Playthroughs, Sanctuary Cutaway, Keilim 3D Studio, Modern City) dynamically imported (`0` bytes at startup).
  - Always `.dispose()` every created `BufferGeometry`, cloned `Material`, `Texture`, and `window`/`document` event listener when an overlay or scene closes.
- **Reverent Interior Lighting Contrast:**
  - Avoid overly bright flat `w.fill` inside the Heichal and windowless Kodesh HaKodashim so Menorah light, incense glow, and gilded surfaces have depth and reverence.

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

---

## 7. Required Verification Before Every Commit / Push

1. `npm run typecheck` — zero TypeScript errors.
2. `npm test` — passes all pure-Hebrew, source-parity, `sourceId`, shittos, story/scene count, and scene-batch checks.
3. `node --input-type=module -e "import {validateBlueprint} from './src/data/dimensions.ts'; const issues=validateBlueprint(240); console.log(issues); process.exitCode=Number(issues.length>0)"` — returns `[]`.
4. `npm run build` — clean Vite bundle with no startup chunk regressions.
5. Headless Chromium WebGL verification on modified eras/modes — zero console/page errors and visual inspection of affected views.
