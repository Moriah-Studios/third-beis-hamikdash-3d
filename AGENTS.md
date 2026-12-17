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
   - Bayis Sheni & Ezra use opposite-folded double *Parochos* (*Amah Traksin*, *Yoma* 5:1 — outer open south `+Z`, inner open north `-Z`), never a centered gap; keep colliders, portal gaps, and Devir cameras aligned.
   - **Period-appropriate civilian dress:** Regular people (not Kohanim/Levi'im/Melech in special Torah garments) wear contemporary Yom Tov dress in `bayis_shlishi`, Second Temple tunics/tallit mantles in `bayis_sheni`/`bayis_sheni_ezra`, and Biblical tunics/sashes in `mishkan`/`shiloh`/`bayis_rishon` (still barefoot on Har HaBayis per *Berachos* 9:5).
   - **Zero** Sefaria, Septuagint, or 10-step Ulam references anywhere in `src/` or `docs/`.
   - **100% pure Hebrew** (zero Latin `[A-Za-z]`) in every `he` field and inline `he:` string. Wrap `1/4` ratios and L/R arrow pairs in `dir="ltr"`.
   - Every `sourceId` in `stories.ts`, `playthroughs.ts`, and `playthroughWorldData.ts` must exist in `SOURCE_ENTRIES`.
   - **Zero Avodah Zarah / non-Torah iconography:** Never borrow Christian, Byzantine, Renaissance, Assyrian, or pagan imagery (no church angels, praying/folded hands, halos, four-winged seraphs, or Mesopotamian bearded genies). Whenever figures appear, depict strictly what primary Torah/Chazal sources describe (e.g., *Paroches* & *Yerios*: *Shemos* 26:1/31, *Rashi* & *Yoma* 71b–72b four yarns without gold thread, lion & eagle; *Yechezkel* 41:18–19 walls: palms, *p'turi tzitzim*, and clean-shaven *ravyah* + lion profiles per *Sukkah* 5b).
4. **3D Performance Budget:**
   - **Zero extra dynamic `PointLight`s.** Define `TB_NO_POINT_LIGHTS: ''` on new `MeshStandardMaterial`s.
   - Batch static geometry by material and use `InstancedMesh` for repeating elements. Keep opaque meshes `FrontSide`.
   - Never create a second WebGL context — reuse the primary `WebGLRenderer`.
   - Lazy-load heavy optional modules and `.dispose()` all geometries, cloned materials, textures, and listeners.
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
