# Adding Shittos, Chambers, Stories, Festivals & Features

> **Supreme authority:** [`CONSTITUTION.md`](../CONSTITUTION.md). Before touching builders, colliders, eras, Torah data, shaders, or UI overlays, read [`docs/MODELLING_LESSONS.md`](MODELLING_LESSONS.md). For the agent-executable skill format, see [`.agents/skills/add-shittah-or-feature/SKILL.md`](../.agents/skills/add-shittah-or-feature/SKILL.md).

This handbook maps the **9-Gate End-to-End Pipeline** onto exact repository files, commands, and hard-won guardrails.

---

## 1. The 9-Gate Pipeline at a Glance

| Gate | Name | Core Requirement | Blocking Signal |
| ---: | --- | --- | --- |
| 1 | **Primary Torah Source Verification** | Primary *Tanach*/*Chazal*/*Rishonim*/*Acharonim* citations; Archaeological Context separated; zero *Avodah Zarah*; `SOURCE_ENTRIES` + `certainty.ts` tier | Missing `sourceId`, forbidden ref, hybrid unattributed opinion |
| 2 | **Math & Spec Validation** | Exact sums/setbacks, `floor = U + 0.08`, 48 cm & 57.6 cm Amah scaling, `WalkGround` step `<= 0.30` amah, Shittah collision clearance | `validateBlueprint(240)` non-empty or clipped flight/walk path |
| 3 | **3D Craft & PBR Detail** | Macro/micro normals (`inFloor` decoupled from `pureGold` patina + `beatenGoldNormal` + dual probes), tangent-space `tbn` / TSL cotangent frame, 4-way PBR sync + 2×2 check, chamfers, contact AO, `FrontSide`, `.dispose()` | Floating prop, flat emissive figure, `C3 - C2 != 0/0/0/0` |
| 4 | **Performance & WebGPU TSL Parity** | Strict `6` `PointLight` constructor sites, `TB_NO_POINT_LIGHTS: ''` (strict `6` in `festivalStaging.ts`), localized firelight pools / warm bounce / dual probes / `GodraysPass` / WebGPU Ultra SSGI+TRAA+SSR, `0` `tslFallback`, `ultra_low` compatible | 7th `PointLight`, `tslFallback > 0`, second WebGL context |
| 5 | **Multi-Language Localization** | 100% pure Hebrew (`0` `[A-Za-z]`), `dir="ltr"` isolates, reverent names (`G-d`, `D.ieu`, `Б-г`, `Di-s`, `אלוק*`, `ה׳`), RTL mirroring (`fr`/`ru`/`es` lazy bundles when enabled) | Latin char in `he`, reversed ratio, un-mirrored UI |
| 6 | **Hierarchical Shittos & Accessibility** | `zone: ShittahZoneId` contract, `readingShownIn(key, era)`, CSS z-index tokens, `>= 44×44` portrait / `>= 36×36` landscape targets, `hScroll = false`, `display: none` / `inert` | Drawer/modal under overlay, horizontal overflow, focus trap |
| 7 | **Cross-Engine Sync** | `StudyNotes.json` & pack sync for Unity / Unreal / Godot | Validator failure in `validate-engine-pack.mjs` |
| 8 | **Regression Suite & Changelog** | New `checkPassXX()` in `scripts/test.mjs` + plain-language EN/HE bullet in `src/data/changelog.ts` | Any verification command exits non-zero |
| 9 | **Headless Chromium Visual Critique** | Desktop `1280×720`, Mobile Portrait `390×844`, Landscape `844×390` in EN & HE RTL (`?deterministic=1&live=0`) | Console/page/HTTP error or visual defect |

---

## 2. "Touch These Files" Contributor Matrices

### A. Adding a New Shittah Option or Preset

Currently `src/data/shittos.ts` holds **43 `SHITTAH_CONTROLS`** and **15 `SHITTAH_PRESETS`**.

| File | What to Update |
| --- | --- |
| `src/data/sources.ts` & `src/data/sourcesHe.ts` | Add primary citation entries to `SOURCE_ENTRIES` (EN + pure HE). Add the same id, in the same order, to `sourcesIndex.ts` and `sourceIds.ts`. |
| `src/data/certainty.ts` | Set `CertaintyLevel` (`'explicit' \| 'derived' \| 'locked' \| 'reconstruction'`). |
| `src/data/shittos.ts` | Extend `ShittahOptions`, `DEFAULT_SHITTAH`, `SHITTAH_CONTROLS` (with `focusAmos`, `en`, `he`, and `zone: ShittahZoneId` under the hierarchical drawer contract), optional `SHITTAH_VALUE_ALIASES`, and `SHITTAH_PRESETS` if applicable. |
| `src/builders/shittahVisuals.ts` | Build parametric 3D geometry for every branch; define `TB_NO_POINT_LIGHTS: ''`; batch/instance repeated parts; dispose replaced groups cleanly. |
| `src/builders/harHabayisLife.ts` | If the Shittah adds walls/steps/Lishkos (like `ezrasNashimThird`), switch crowd stations, benches, circuits, and patrols so nothing clips inside new masonry. |
| `src/ui/sourcesView.ts` | Update `readingEras()` / `readingShownIn()` and `shittosGroups()` so the toggle highlights in the right eras and navigates cleanly via `readingHome()`. |
| `src/specs/` & `src/builders/specCompiler.ts` | If dimensionally spec-driven, encode bounds/solids parametrically. |
| `scripts/test.mjs` | Update control/preset counts, pure-Hebrew check, and add a `checkPassXX()` covering the new branch and collision clearance. |
| `src/data/changelog.ts` | Add plain-language EN/HE bullet (zero `Pass #` or dev terms). |

### B. Adding a New Architectural Chamber, Gate, Tunnel, or Elevation

| File | What to Update |
| --- | --- |
| `src/data/dimensions.ts` | Add canonical amah constants (`AMAH = 0.48`), update `BUDGET_EW` / `BUDGET_NS`, and add checks inside `validateBlueprint()`. |
| `src/data/eraLayout.ts`, `src/data/eras.ts` & `src/data/erasProse.ts` | Keep era layout coordinates (`ERA_LAYOUT` is in `eraLayout.ts`, and `eras.ts` re-exports it) (especially `floor = U + 0.08` for gilded interiors) and bilingual prose synced. |
| `src/specs/schema.ts` & `src/builders/specCompiler.ts` | Model structural walls, slabs, apertures, and vaulted cutouts declaratively where applicable. |
| `src/builders/templeArchitecture.ts` / `templeEras.ts` / `huldahInteriors.ts` | Construct `FrontSide` merged geometry with chamfers, contact AO, `TB_NO_POINT_LIGHTS: ''`, and hollow tunnels (thin deck slab + `esplanadeHoles` + `noFloor: true` side-wall colliders). |
| `src/cinematic/flythrough.ts` | Update `WalkGround` floor/wall solids and tunnel-aware `cameraFloor()` / `clampCameraAboveGround()`. |
| `src/data/kedushahZones.ts` & `src/builders/kedushahOverlay.ts` | Update holiness boundary overlays if the chamber changes a *kedushah* perimeter. |
| `docs/TORAH_SPEC.md` | Keep written measurements aligned with code. |
| `scripts/test.mjs` | Add geometry, clearance, and `noFloor` / tunnel regression tests. |

### C. Adding a New 3D Animated Story

Currently **77 stories (308 scenes)** live across `src/data/stories.ts`, `src/data/storiesExtraEarly.ts`, and `src/data/storiesExtraLater.ts`. See [`docs/MIKDASH_STORIES_ROADMAP.md`](MIKDASH_STORIES_ROADMAP.md) for the full chronological catalog. Before committing any new or substantially modified story, complete the **Mandatory Story Accuracy & Pre-Ship Review Protocol** in [`.agents/skills/add-shittah-or-feature/SKILL.md`](../.agents/skills/add-shittah-or-feature/SKILL.md) (including 1 fresh independent read-only review agent per story).

| File | What to Update |
| --- | --- |
| `src/data/grandeur.ts` | Add the new literal to `StoryId`. |
| `src/data/sources.ts` & `src/data/sourcesHe.ts` | Verify every `sourceId` exists in `SOURCE_ENTRIES`. |
| `src/data/certainty.ts` | Add certainty tier for any new story-specific architectural claims. |
| `src/data/stories.ts` / `storiesExtraEarly.ts` / `storiesExtraLater.ts` | Add `TanachStorySpec` with `era`, `lighting`, `durationSec`, `audioCue`, bilingual `title`/`narration`/`citation`, `sourceId`, optional `hideTemple` / `sequence`, and wall-cleared `glide` keyframes. |
| `src/data/storyCommentaries.ts` | Add optional deeper commentary cards (primary sources only). |
| `src/builders/storyStage.ts` / `storyStageExtraEarly.ts` / `storyStageExtraLater.ts` | Stage custom props, grounded contact AO, diffuse-modulated bounce, period-appropriate civilian dress, clean-shaven child rigs (`child_shmuel`/`child_sheni`/`child_modern`), `applySafeClothTint`, recursive ambient cast suppression, Lulav RIGHT / Esrog LEFT (`Sukkah` 37b), Kohanim-only trumpets (`Bamidbar` 10:8), `leftHandHold` harps, `TB_NO_POINT_LIGHTS: ''`, and full `.dispose()`. |
| Independent review gate | Launch **1 fresh read-only review agent per story** checking chronology/era, locations/elevations, person-by-person `kedushahZoneAt()` rules, props/handedness/realism, ambient suppression, and primary sources/pure Hebrew. Resolve every Critical/High finding before commit. |
| `src/ui/storyTheater.ts` | Verify lazy loading and HUD shortcut guarding (`Space`/`Arrows`/`Esc`). |
| `scripts/test.mjs` | Verify story/scene counts, `sourceId` resolution, pure Hebrew, and flight-arc collision preflight. |

### D. Adding a Festival, Avodah Sequence, or Playthrough

| File | What to Update |
| --- | --- |
| `src/data/sequences.ts` & `src/data/sequencesMeta.ts` | Add/edit stages — **always audit numeric stage indices** in `playthroughs.ts`, `stories*.ts`, and `liveSchedule.ts` whenever stages split or reorder! |
| `src/data/playthroughs.ts` & `src/data/playthroughWorldData.ts` | Ensure each playthrough's `era` matches its halachic setting (e.g., *Amah Traksin* / bare *Even HaShtiyah* belongs in `bayis_sheni`, not `bayis_shlishi`). |
| `src/builders/festivalStaging.ts` & `src/builders/avodahSequences.ts` | Keep exact **`6`** `TB_NO_POINT_LIGHTS` guards in `festivalStaging.ts`; keep zero extra `PointLight`s; ensure `ultra_low` compatibility with people unloaded. |
| `src/builders/playthroughWorld.ts` | Respect period-appropriate civilian dress and `SkinnedMesh.skeleton` disposal on era switch. |
| `src/engine/playthroughSfx.ts` / `audioEngine.ts` | Wire optional audio cues with clean disposal/mute support. |

### E. Extending UI & Multi-Language Localization (`en`, `he`, `fr`, `ru`, `es`)

| File | What to Update |
| --- | --- |
| `src/data/i18n.ts` | Defines `export type Lang = 'en' | 'he' | 'fr' | 'ru' | 'es'`; keep secondary locales (`fr`, `ru`, `es`) lazy-loaded (`0` bytes in initial EN/HE bundle). |
| Reverence mapping | English: `G-d` · Hebrew: `אלוק*` / `ה׳` · French: `D.ieu` · Russian: `Б-г` · Spanish: `Di-s`. |
| `src/styles/main.css` | Use logical CSS properties for RTL mirroring and keep z-index tokens intact (`--z-drawer: 42`, `--z-modal: 52` strictly above `26–36`). |
| `src/ui/hud.ts` | Guard keyboard shortcuts when overlays/modals are open; keep `.hud-restore` reachable; hide inactive UI with `display: none` / `inert`. |
| `src/engine/vrController.ts` | Preserve `ctx.direction = isHe ? 'rtl' : 'ltr'`, `depthTest: false` panels, and trigger press-consumption guards. |

### F. Adding a Custom Shader Effect

| File | What to Update |
| --- | --- |
| `src/materials/shaders.ts` / `src/materials/textures.ts` | Assign a stable `customProgramCacheKey()` (existing keys include `tb-macro` v3, `tb-hearth-*`, `tb-water-*`, `festival-film`, `tb-billboard-veil`, `present-day-glass`, `tb-skin-sss*`, `tb-cloth-sheen*`, `tb-human-surface`, `modern-aerial-wall`). Perturb micro-normals via `tbn[0]`/`tbn[1]` (never add tangent XY directly to view-space `normal`). Zero new `PointLight` constructors. |
| `src/materials/tslShaders.ts` | **Mandatory:** add a matching WebGPU TSL node case (with view-space cotangent frame for micro-normals) for every new `customProgramCacheKey` so WebGPU runs with `0` `tslFallback`. |

---

## 3. Quick Verification Commands

Run all four before every commit (and after any data/architecture edit):

```bash
# 1. TypeScript strict typecheck
npm run typecheck

# 2. Full automated test & constitutional invariant suite (incl. checkPass01..checkPass122+)
npm test

# 3. Canonical blueprint dimensional validation (must print [])
node --input-type=module -e "import {validateBlueprint} from './src/data/dimensions.ts'; const issues=validateBlueprint(240); console.log(issues); process.exitCode=Number(issues.length>0)"

# 4. Production Vite build
npm run build
```

When exported data changes (Gate 7 — Unity / Unreal / Godot):

```bash
node scripts/export-engine-pack.mjs --modular --data-only
node scripts/validate-engine-pack.mjs
```

Visual verification (Gate 9 — Headless Chromium):

```bash
# Inspect screenshots across Desktop (1280x720), Portrait (390x844), and Landscape (844x390) in EN & HE RTL
node scripts/test-visual.mjs
# or render targeted deterministic stills (?deterministic=1&live=0) via:
node scripts/render-stills.mjs
```

---

## 4. Hard-Won Pitfalls (Distilled from `MODELLING_LESSONS.md`)

1. **Southern Wall normal flip:** Along `sw → se` in `HERODIAN_AMOS`, `-c` points **North (inward)** and `+c` points **South (outward)**. Always check cross-product signs.
2. **Buried Sanctuary props:** `gilded()` raises the interior Sanctuary floor to `U + 0.08`. Placing *Even HaShtiyah* (`0.125 amah`) at `U` buries 64% of the stone.
3. **Solid deck blocking tunnels:** Setting `base: -134` on the esplanade blocks walkers inside Huldah tunnels. Use thin slabs (`base: -2.0`), `esplanadeHoles`, and `noFloor: true` tunnel side walls.
4. **Wall-clipping sprints & camera slips:** Keep `WalkGround.step()` sub-stepped (`<= 0.30` amah) and clamp the explore camera against `!solid.noFloor` solids + tunnel footprints.
5. **Gold floor striping bug:** Decouple `inFloor`/`goldFloor` from `pureGold`'s repeating `0.6 m` patina `map`/`aoMap`/`roughnessMap` (leaving `pureGold` intact), apply subtle `beatenGoldNormal` (`0.05`, `roughness: 0.32`), and back with dual Heichal & Devir PMREM probes.
6. **Missing vertex colors = pitch black:** Never apply a `vertexColors: true` material (e.g., `chasedGold(m)`) to a geometry without a `color` attribute.
7. **Doubled Shulchan loaves:** Copy one loaf shape (`box` OR `boat`) per position when cloning across eras — never both.
8. **1.2× Chazon Ish scale shift:** Keep surveyed archaeology in world metres outside `temples`, because the 57.6 cm standard scales the root by 1.2×.
9. **Wrong overlay polygonOffset:** Use `-2` (never `+2`) in `presentDayMount.ts`.
10. **Fog crash:** Never set `engine.scene.fog = null` before `setTimeOfDay(...)`; set `fog.density = 0`.
11. **Node exporter DOM crash:** Guard `clientHeight` / `document` reads in any module loaded by `export-engine-pack.mjs`.
12. **Flat emissive figures:** Never slap uniform `emissive` onto `vertexColors: true` people; use diffuse-modulated warm bounce so robes keep crisp folds and silhouettes.
13. **Shittah wall blind spots:** Always test *Har HaBayis* stations, benches, and patrols against `ezrasNashimThird` (`x ∈ [100, 186]`, `|z| ∈ [43, 65]` corner *Lishkos*, 15 semicircular steps), not only base `WALL_COLLIDERS`.
14. **Silent `tslFallback`:** Adding a GLSL `onBeforeCompile` shader with a new `customProgramCacheKey` without a matching case in `src/materials/tslShaders.ts` silently degrades WebGPU rendering.
15. **Dev-jargon changelog entries:** Write plain-language EN/HE user highlights in `src/data/changelog.ts` — never `Pass 78`, script names, or git jargon.
16. **View-space micro-normal twist:** Inside GLSL `#include <normal_fragment_maps>`, `normal` is in view space — perturb micro-normals using `tbn[0]`/`tbn[1]` (and a view-space cotangent frame in TSL), never by adding tangent XY directly to `normal`.
17. **Incomplete PBR texture sync:** Register every new Nano Banana WebP texture across `public/textures/`, `src/materials/photoTextures.ts` (`MOBILE_512_KEYS`), `vite.config.ts` (`MOBILE_TEXTURES`), and `scripts/optimize-textures.mjs`, and visually inspect a 2×2 tiled preview for seams/gradients.
18. **Clipped vessel coals & leaked probes:** Keep `machtah()` live-coal beds sized inside the bronze pan (`liveCoals(..., 0.056)` at `pan.y + 0.005`), and reset/dispose both Heichal & Devir PMREM probes on `webglcontextrestored` and `dispose()`.
19. **Story staging traps:** Never shrink bearded adults for children, tint whole meshes including skin/faces, put `levi_choir` on silver *Chatzotzros*, reverse Lulav/Esrog handedness (must be Lulav RIGHT, Esrog LEFT), mount `kinnor` on the strumming right forearm, leave static ambient Kohanim/Muchni visible underneath story actors, or put Hasmonean stories in Herodian `bayis_sheni`. Always run the independent pre-ship story review gate.

---

## 5. Related Documents

- [`CONSTITUTION.md`](../CONSTITUTION.md) — Supreme repository authority
- [`AGENTS.md`](../AGENTS.md) — Non-negotiable contributor invariants
- [`docs/MODELLING_LESSONS.md`](MODELLING_LESSONS.md) — Full historical lessons log
- [`docs/MIKDASH_STORIES_ROADMAP.md`](MIKDASH_STORIES_ROADMAP.md) — 77 implemented, 0 queued primary-source stories
- [`docs/AAA_REALISM_AND_FORMAL_VERIFICATION.md`](AAA_REALISM_AND_FORMAL_VERIFICATION.md) — SMT/Lean verification & AAA WebGL2/TSL realism playbook
