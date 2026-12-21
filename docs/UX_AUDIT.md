# Full UI/UX Audit — *The Third Beis HaMikdash*

**Audit Date:** 2026-12-21  
**Branch / Commit:** `t3/user-personas-ux-audit` (`496680b`)  
**Companion Document:** [`docs/USER_PERSONAS.md`](USER_PERSONAS.md) (Personas **P1–P10**)  
**Scope:** Static code/CSS/i18n/a11y/audio/VR/offline inspection **plus** live headless Chromium (Playwright + SwiftShader WebGL2) empirical verification across desktop, laptop, tablet, mobile portrait, mobile landscape, and 6 UI languages. No application source files were modified in this audit pass.

---

## 1. Executive Summary & Dimension Scorecard

*The Third Beis HaMikdash* has an unusually strong visual identity, engineering hygiene, and halachic depth — zero uncaught `pageerror`s across all 14 headless browser runs, rock-solid viewport scroll-lock, clean single-context WebGL/WebGPU boot, and rich bilingual scholarship. The UX defects below stem primarily from **rapid feature growth outpacing earlier layout/overlay/VR assumptions**: 15 presets and 139 *Shittah* controls poured into a VR layout built for 8 presets and ~26 controls; 4 extra languages (`yi`/`fr`/`ru`/`es`) added faster than secondary overlays, fonts, and TTS guards caught up; and several independent DOM overlays stacking without unified `Escape`/z-index/focus coordination.

| UX Dimension | Status | P0 | P1 | P2 | P3 | Headline Takeaway |
|---|---:|---:|---:|---:|---:|---|
| **1. First-Run & Information Architecture** | Needs Work | 0 | 2 | 3 | 1 | Primary Enter discards Live mode; Shittos opens on 139 expanded controls; dead onboarding walkthrough; split Teacher tools |
| **2. Navigation, Keyboard & Focus** | At Risk | 0 | 5 | 4 | 1 | `MeasureRuler` & Cutaway `Esc` bugs; `InlineReviewer` lacks focus trap; `innerHTML` drops focus; 0 post-load `<h1>` |
| **3. Mobile & Responsive Ergonomics** | Critical | 1 | 3 | 4 | 1 | `.vc-journey-strip` collapses to `26px` vertical bar slicing phone screen; `28px` Playthrough buttons; missing landscape safe-areas |
| **4. Multilingual & Dual-RTL (`en`/`he`/`yi`/`fr`/`ru`/`es`)** | Critical | 2 | 3 | 2 | 2 | Zero Cyrillic webfonts (`ru`); Kedushah 100% EN in `fr`/`ru`/`es`; untranslated Loader mode grid; RTL physical safe-area mix |
| **5. Accessibility, Typography & Contrast** | At Risk | 0 | 2 | 3 | 2 | Loader scrim drops to `1.20–2.24:1` over bright sky; `219+` `<12px` rules (down to `8.5px`); zero `forced-colors`; `promo-pulse` ignores reduced-motion |
| **6. Educational & Classroom Workflows** | Needs Work | 0 | 2 | 2 | 0 | Unsaved in-memory *Shiur* draft + silent overwrites; unconfirmed destructive deletes in `/translate` & Passport; Classroom `yi` bug |
| **7. Audio, TTS & Narration** | Critical | 1 | 1 | 3 | 0 | `personCard.ts` reads English via `fr`/`ru`/`es` TTS voices; Story `Voice` active while Sound muted; 5 uncoordinated narrators |
| **8. WebXR / VR HUD (`1024×752`)** | Critical | 1 | 2 | 1 | 0 | 139-dispute buttons calculate **`h = 0px`**; 15-preset tab collides with summary/footer; 2/8 Playthroughs clipped off-canvas |
| **9. Offline, PWA, Resilience & Docs** | At Risk | 0 | 3 | 3 | 1 | Offline Pre-Cache skips `.glb`, `.mp3`, lazy chunks, and `-512.webp`; silent chunk errors; frozen `webglcontextlost`; README drift |
| **TOTAL** | **61 Findings** | **5** | **23** | **25** | **8** | *(5 P0 · 23 P1 · 25 P2 · 8 P3 — 61 total register entries)* |

### What Already Works Exceptionally Well (Preserve These!)
- **Zero runtime errors:** `0` uncaught `pageerror`s and `0` console errors across all 14 headless browser scenarios.
- **Root scroll-lock & virtual-keyboard hygiene:** `base.css:66-82` (`overflow: clip`, `100dvh`) + `src/ui/scrollGuard.ts` (`--hud-vv-top`, `scrollIntoContainer`).
- **Thoughtful OrbitControls safeguards:** `flythrough.ts:2825-2946` resets stuck Ctrl/pointer states on blur, distinguishes pinch vs Ctrl wheel, prevents zoom-crawl, and supports wall zoom-exit.
- **Strong dark-glass contrast & Hebrew typography:** Dense HUD panels pass WCAG AAA/AA even over bright sky (`11.48–13.83:1` ivory, `7.31–8.81:1` gold); Frank Ruhl Libre `:lang(he), :lang(yi)` sizing boost yields `0` `<12px` text nodes on desktop Hebrew (`1440×900`).
- **Privacy & safety by design:** Zero-PII local Learning Passport, accountless feedback routing (`name`/`email` isolated to `PRIVATE_GITHUB_REPO`), `#shiur=` URL-hash lesson sharing, external-link suppression in Classroom Mode, and anti-captive-portal MIME validation in `sw.js`.
- **Single-context WebGL/WebGPU hygiene & Safari VRAM guards:** `_getFallback = null` avoids duplicate WebGL contexts; lazy dynamic import of `three/webgpu`; adaptive DPR frame-time governor.
- **Lazy CC0 audio engine:** Zero audio bytes fetched until user enables sound; graceful procedural synthesis fallback; `visibilitychange` suspend and Safari `interrupted` recovery.
- **Clean mobile portrait baseline:** Zero horizontal document overflow (`docOverflowX: 0`) across every tested viewport, `49px` mobile dock targets, and compact `46×46px` minimap badge on `390×844` and `768×1024`.

---

## 2. Audit Scope & Empirical Browser Matrix

### Code Surfaces Inspected
- **Entry & UI Modules:** `index.html`, `translate.html`, all 20 modules in `src/ui/`, `src/review/` (`main.ts`, `reviewStrings.ts`, `validation.ts`, `catalog.ts`), UI/boot/routing paths in `src/main.ts`, and `src/cinematic/flythrough.ts`.
- **Stylesheets (all 8):** `base.css`, `main.css`, `classroom.css`, `guidedTour.css`, `kedushah.css`, `passport.css`, `review.css`, `shiur.css`.
- **Builder-Mounted DOM Overlays (6):** `kedushahOverlay.ts`, `sanctuaryCutaway.ts`, `certaintyLens.ts`, `eraGhostOverlay.ts`, `subterraneanXray.ts`, `sightlinesOverlay.ts`, `contextPinsAndHorizon.ts`.
- **Subsystems & Data:** `vrController.ts`, `narrator.ts`, `audioEngine.ts`, `audioSamples.ts`, `templeAudio.ts`, `offlineCache.ts`, `public/sw.js`, `public/manifest.webmanifest`, `worker/index.ts`, `gpuBackend.ts`, `webgpuRuntime.ts`, `sourcePicker.ts`, `i18n.ts`, `locales/{yi,fr,ru,es}.ts`, `curricula.ts`, `guidedTours.ts`, `livingPersonas.ts`, `progressStore.ts`, `searchIndex.ts`, `playthroughs.ts`, `stories.ts`, `shittos.ts`, `docs/LANGUAGE_REVIEW.md`.

### Live Catalog Counts (Verified via Vite SSR)
`SHITTAH_CONTROLS`: **139** · `SHITTAH_PRESETS`: **15** · `PLAYTHROUGH_SUMMARIES`: **8** · `TANACH_STORIES`: **77** (**308** scenes) · `AWE_MOMENTS`: **8** · `SOURCE_INDEX`: **304** (**192** Torah & Chazal + **112** Archaeological Context; base `SOURCE_ENTRIES`: **201** = **159** Torah + **42** Archaeology) · `INSPECTABLE_KEILIM`: **51** · `GUIDED_TOURS`: **6** · `STARTER_SHIURIM`: **3** · `LIVING_PERSONAS`: **48** NPC archetypes.

### Headless Chromium (Playwright + SwiftShader WebGL2) Results Matrix

| Scenario | Viewport | Lang / Dir | `pageerror` | `docOverflowX` | Visible `<h1>` | Controls `<44px` | Text `<12px` | Key Observed Issues |
|---|---|---|---:|---:|---:|---:|---:|---|
| Loader Splash | `1440×900` | `en` / `ltr` | 0 | 0 | 1 | 2 / 4 | 0 | Faint scrim contrast on *Explore a Mode* & GPL link over bright courtyard |
| Loader + Mode Grid | `1280×720` | `ru` / `ltr` | 0 | 0 | 1 | 1 / 10 | 0 | **`cyrillicFontsLoaded: []`**; entire mode grid, depth & license in **English**; top-right lang `<select>` scrolls/clips above viewport when grid expands |
| Loader Splash (touch) | `390×844` | `yi` / `rtl` | 0 | 0 | 1 | 1 / 4 | 0 | Yiddish `<h1>`/Enter mixed with **Hebrew** *Explore a Mode* & GPL license; `Explore` label overlaps sanctuary gold door |
| Post-Enter Explore | `1440×900` | `en` / `ltr` | 0 | 0 | **0** | 10 / 17 | 8 (`10.56px`) | Primary Enter discarded Live mode (`liveBtnActive: "false"`); welcome toast invisible (`z: 4` vs top `z: 20`); `Live Now` truncated at `320px` |
| Post-Enter Explore | `1440×900` | `he` / `rtl` | 0 | 0 | **0** | 9 / 16 | **0** | Clean RTL mirror; desktop top/mode/minimap controls `<44px`; `eraTrigger` `21.3px` tall |
| Post-Enter Explore | `1280×720` | `fr` / `ltr` | 0 | 0 | **0** | 9 / 16 | 9 (`10.56px`) | Minimap title truncated: **`"Plan du Tem..."`**; rail labels unclipped (`Réglages` fits) |
| Post-Enter Explore (touch) | `768×1024` | `en` / `ltr` | 0 | 0 | **0** | 1 / 14 | 8 (`8.96px`) | Clean dock (`125×49px`); `BETA` `9.5px`, brand sub `8.96px`, `eraTrigger` `36.7px` |
| Post-Enter Explore (touch) | `390×844` | `en` / `ltr` | 0 | 0 | **0** | 1 / 14 | 8 (`8.50px`) | Clean dock (`62×49px`); `BETA` `8.5px`, brand sub `8.96px`, `eraTrigger` `36.7px` |
| Landscape + Drawer (touch) | `844×390` | `en` / `ltr` | 0 | 0 | **0** | **18 / 20** | **22** (`8.96px`) | All rail/top/mode buttons `36px`; `Views & Overlays` `28px`; `eraTrigger` `30.7px`; drawer hides minimap |
| Shittos Default Drawer | `1440×900` | `en` / `ltr` | 0 | — | — | — | — | **`Granular (139)`** selected by default (not `Presets (15)`); **`9/13`** accordions expanded (`scrollHeight: 874px`) |
| Stations Journey (touch) | `390×844` | `en` / `ltr` | 0 | — | — | — | — | **`.vc-journey-strip` collapsed to `26×455.5px` (`overflowX: 72px`)** dead-center over screen (`left: 182, right: 208`) |
| Playthrough (touch) | `390×844` | `en` / `ltr` | 0 | — | — | — | — | Journey strip stays open on top of Playthrough; `Second Templ...` clipped; all `.pt-era-select`/`.pt-mode-btn`/`.pt-mini-btn` **`28px` tall** (`Info` `27×28px`); `aria-live="polite"` wraps whole `.pt-card` |

### Targeted Interactive Probes (Desktop `1440×900`)
- **`measureRulerEscape`:** With `MeasureRuler` + `CommandPalette` both open, **1 `Escape` closed BOTH** (`rulerVisible: false, cmdpVisible: false`).
- **`cutawayDoubleEscape`:** With `Sanctuary Cutaway` + `tamid` Avodah sequence both active, **1 `Escape` closed BOTH** (`cutawayVisible: false, stageVisible: false`).
- **`storyVoiceVsSound`:** Global Sound button reported `aria-pressed="false"`, while Story Theater rendered `Muted` (`aria-pressed="false"`) immediately beside `Voice` (`aria-pressed="true"`, `.is-sfx-on`).
- **`kedushahInFr` (`?lang=fr`):** Panel rendered **`lang="en"`, `dir="ltr"`** with 100% English copy (`"Levels of Kedushah · Outside Jerusalem..."`).
- **`passportFocusRestore`:** When launched from `Explore → Play → Passport`, closing restored focus to `.hud-rail-btn` (not `BODY`), **confirming** `[data-ref="guide"]` and `.hud-more` no longer exist in DOM (`guideRefExists: false, hudMoreExists: false`) — leaving fallback restoration dead when the opener is unmounted/deep-linked.
- **`passportInFr` (`?lang=fr`):** Title localized (`Passeport d’étude et classe hors ligne`), `Clear Cache` (`Vider le cache`) button present (no inline confirmation in code).

---

## 3. Persona Journey Audits (P1–P10)

| Persona | Core Journey Audited | What Works Well | Blockers & Friction (`UX-###`) |
|---|---|---|---|
| **P1 · First-Time Mobile (`en`)** | Social link → Loader → Enter → Explore/Live → Story/Playthrough | Zero white flash, clean bottom dock, compact compass, `5.5s` Ultra-Low escape | `UX-004`, `UX-008`, `UX-010`, `UX-011`, `UX-025`, `UX-033`, `UX-042`, `UX-046` |
| **P2 · Kodashim Scholar (`he`)** | `Shittos` → Ghost Diff → Sources → Cutaway/Ruler/Kedushah | Pure Hebrew RTL, 139 live toggles, clean Torah vs Archaeology split, Frank Ruhl scaling | `UX-012`, `UX-013`, `UX-014`, `UX-039`, `UX-041`, `UX-051`, `UX-054` |
| **P3 · Classroom Teacher (`en`/`he`)** | Offline Pre-Cache → Classroom Mode → Shiur Studio → Print sheet | Zero-PII, projector styling, Filtered Network Mode, `#shiur=` sharing | `UX-032`, `UX-034`, `UX-035`, `UX-036`, `UX-037`, `UX-038`, `UX-040`, `UX-045` |
| **P4 · Child 6–11 & Parent (tablet)** | Quick-Read Tour → Stories → Playthroughs → Passport Badges | `simple` reading level, 77 stories, Classroom default, Mitzvah Badges | `UX-027`, `UX-028`, `UX-029`, `UX-030`, `UX-031`, `UX-042`, `UX-048` |
| **P5 · Yiddish Learner (`yi`)** | Loader (`אידיש`) → Explore → Kedushah → Avodah/Parsha | 100% core `messages` keys, RTL mirroring, Frank Ruhl Libre | `UX-005`, `UX-009`, `UX-021`, `UX-024`, `UX-029`, `UX-039`, `UX-044`, `UX-053` |
| **P6 · `ru`/`fr`/`es` Visitor** | Loader → Explore → Kedushah → Person Card TTS → Passport | 100% core `messages` keys, clean FR desktop rail fit | `UX-003`, `UX-004`, `UX-005`, `UX-009`, `UX-023`, `UX-029`, `UX-047`, `UX-048`, `UX-049` |
| **P7 · Keyboard / Low-Vision / AT** | Skip link → `/` Search → Tabs/Menus → Dialogs → `Esc` | Strong `:focus-visible`, dark-glass AA/AAA, modal `inert`, reduced-motion base | `UX-008`, `UX-012`–`UX-020`, `UX-042`, `UX-043`, `UX-044` |
| **P8 · VR (`Quest` / Vision Pro)** | Enter VR → Presets/Disputes → Playthroughs/Stories → Teleport | Dual 6DoF + gaze/pinch, comfort vignette, HRTF, height presets | `UX-001`, `UX-002`, `UX-039`, `UX-044` |
| **P9 · Researcher / 3D Creator** | Today's Platform vs Overlay → 7 Lenses → WebGPU → GLB Export | Separate Archaeology category, Cinema/Hidden modes, engine packs | `UX-039`, `UX-040`, `UX-041`, `UX-050`, `UX-052`, `UX-053` |
| **P10 · Translator / Reviewer** | In-app `inlineReviewer` → `/translate` filtering & batch decisions | Contextual editing, live validation rules, `--rv-muted` `5.83:1` | `UX-015`, `UX-017`, `UX-018`, `UX-035`, `UX-036`, `UX-003` |

---

## 4. Master Findings Register (`UX-001`–`UX-060` + `UX-052b`)

### P0 — Critical (Broken Core Functionality or Unusable Surfaces)

#### `UX-001` · VR "All 139 Disputes" tab renders zero-height, unclickable buttons
- **Personas:** P8
- **Evidence:** [`src/engine/vrController.ts:1488-1509`](../src/engine/vrController.ts#L1488-L1509), `PANEL_H = 752`. Live SSR math: `SHITTAH_CONTROLS.length = 139` → `rows = Math.ceil(139 / 2) = 70` → `rowHeight = Math.floor((752 - 210 - 54) / 70) = 6` → **`btnH = rowHeight - 6 = 0 px`**.
- **Impact:** Every halachic dispute toggle in VR has `0px` click height and overlaps `18px` text into an unreadable smear.
- **Fix & Guard:** Paginate disputes (mirror `PLAY_PAGE_SIZE`, e.g., 10–12 rows per page with zone filter chips). Add a `scripts/test.mjs` assertion verifying all VR panel button rects have `h >= 36`, `y + h <= 710`, and zero pairwise overlap.

#### `UX-002` · VR "Commentary Presets" collides with summary & footer; 2/8 Playthroughs clipped off-canvas
- **Personas:** P8
- **Evidence:** [`src/engine/vrController.ts:1435,1465-1487,1546-1561`](../src/engine/vrController.ts#L1435-L1561).
  - Presets tab label hardcodes `'Commentary Presets (8)'` / `'מתכונות הפוסקים (8)'`, while `SHITTAH_PRESETS.length = 15` (8 rows): last row bottom is `210 + 7*66 + 54 = 726 > 718` (footer), and `summaryText` draws at `y = 492` **directly over rows 4–6 of buttons**.
  - Playthroughs tab lays out 8 items unpaginated: idx 5 (`levi_duchan_watch`) hits `y = 728` (overlaps footer `718`), idx 6 (`shabbos_watch_lechem`) spans `y = 742..816` (**clipped off-canvas**), idx 7 (`parah_adumah_kohen`) spans `y = 830..904` (**clipped off-canvas**).
- **Impact:** 2 of 8 Playthroughs are unreachable in VR; preset summary text collides with buttons.
- **Fix & Guard:** Derive tab label counts dynamically; paginate both Presets (e.g., 8/page) and Playthroughs (`PLAY_PAGE_SIZE = 6`). Enforce via automated VR bounds check in `scripts/test.mjs`.

#### `UX-003` · Russian (`ru`) has zero bundled Cyrillic webfonts
- **Personas:** P6, P10
- **Evidence:** [`src/styles/base.css:2-39`](../src/styles/base.css#L2-L39) omits Cyrillic subsets for `Inter Variable` and `Cormorant Garamond Variable`; `Cinzel Variable` (`base.css:4`, `review.css:1`) lacks Cyrillic. Confirmed in headless Chromium `desktop_1280_loader_ru`: **`cyrillicFontsLoaded: []`** — only `U+0-FF` and Hebrew `U+590-5FF` loaded.
- **Impact:** Every Russian heading and body string falls back to OS system serif/sans fonts, breaking typographic parity and risking layout shifts across both the main app and `/translate`.
- **Fix & Guard:** Bundle Cyrillic `.woff2` subsets for `Inter` and a Cyrillic-capable display serif (e.g. `Cormorant Garamond` Cyrillic), loaded conditionally via `unicode-range` so non-`ru` visitors pay zero bytes. Add a Playwright `ru` font-load check.

#### `UX-004` · Mobile `.vc-journey-strip` collapses to `26px` vertical column slicing the viewport
- **Personas:** P1, P6, P9
- **Evidence:** [`src/builders/contextPinsAndHorizon.ts:997`](../src/builders/contextPinsAndHorizon.ts#L997) sets `width: min(740px, calc(100vw - 410px));` with zero mobile media query. Confirmed live on `390×844` (`mobile-390-journey-bug.png`, `mobile-390-playthrough-en.png`): computed **`width: 26px`, `height: 455.5px`, `overflowX: 72px`**, centered from `x = 182..208` right over the Temple Mount and remaining open atop Playthrough mode.
- **Impact:** Completely unusable on all phones `<= 410px` (and severely squeezed up to `820px`); blocks the active Playthrough when left open.
- **Fix & Guard:** Use `width: min(740px, calc(100vw - 24px))` on mobile/tablet (`<= 900px`), give it a scrollable horizontal step strip, and dismiss it automatically when entering Playthrough/Story/Keilim Studio modes. Add mobile width check to `scripts/test-visual.mjs`.

#### `UX-005` · `personCard.ts` reads English text using `fr`/`ru`/`es` TTS voices
- **Personas:** P6, P4, P5
- **Evidence:** [`src/ui/personCard.ts:124-142,169-180`](../src/ui/personCard.ts#L124-L180). `livingPersonas.ts` only has `en`/`he`; `personCard.ts` builds `spokenText` from `baseLang(lang)` (English for `fr`/`ru`/`es`, Hebrew for `yi`), then calls `narrator.speak(spokenText, lang, ...)`. Same fallback hazard exists in `guidedTourBar.ts:508-510`, `storyTheater.ts:242-243`, `playthroughOverlay.ts:450`, and `hud.ts:2551-2554` when a locale entry is missing.
- **Impact:** French, Russian, and Spanish visitors hear heavily garbled English read through a non-English TTS voice; Yiddish visitors hit failing `yi` voices when reading Hebrew text.
- **Fix & Guard:** Pass the **actual language of `spokenText`** (`effectiveSpokenLang`) into `narrator.speak()`, never the UI `lang` when falling back. Add a unit test checking `narrator.speak` lang matches text origin.

---

### P1 — High (Severe Friction, Data Loss, Contrast, Focus, or Localization Leaks)

#### `UX-006` · `kedushahOverlay.ts` ignores `yi`, `fr`, `ru`, `es` despite translated locale data
- **Personas:** P5, P6
- **Evidence:** [`src/builders/kedushahOverlay.ts:13,267-268`](../src/builders/kedushahOverlay.ts#L13) + [`src/main.ts:4373,5198`](../src/main.ts#L4373) pass `baseLang(next)`; `getLocaleKedushahRole` (`src/data/i18n.ts:581-582`) is unused dead code. Confirmed live in `?lang=fr`: `.kedushah-panel` has **`lang="en" dir="ltr"`** and renders 100% English (`"Levels of Kedushah · Outside Jerusalem..."`). `:lang(yi)` rules in `kedushah.css:125-133` are unreachable.
- **Fix & Guard:** Accept full `Lang`, wire `getLocaleKedushahRole` / `kedushahLevels` / UI chrome strings across all 6 languages, and assert `lang` attribute matches active locale.

#### `UX-007` · Loader mode cards, depth summary & license untranslated for `fr`/`ru`/`es`/`yi` (+ scroll clip)
- **Personas:** P5, P6, P1
- **Evidence:** [`src/main.ts:472-525,610-651`](../src/main.ts#L472-L525) indexes `LOADER_OPTIONS`/`LOADER_MENUS`/`LOADER_DEPTH`/`#loader-license` only by `baseLang(lang)`. Confirmed live: `ru` shows English mode grid (`Happening Right Now`, `Free Explore`, etc.) and license; `yi` shows Hebrew depth/menu/license. Also on `1280×720`, expanding `#loader-menu-more` scrolls `position: absolute` `.loader-lang` (`base.css:210`) off the top edge (`desktop-1280-loader-ru.png`).
- **Fix & Guard:** Move loader strings into locale packs; pin `.loader-lang` cleanly in the flow or sticky top bar with backdrop pill so expanding the mode grid never clips it.

#### `UX-008` · Loaded Splash Screen (`body.is-loaded #loader`) fails WCAG contrast over bright 3D sky
- **Personas:** P1, P7
- **Evidence:** [`src/styles/base.css:103-106`](../src/styles/base.css#L103-L106) uses `rgba(11,10,13, 0.36 → 0.50 → 0.72)`. Against sunlit sky (`#ebf4ff`): `--parchment-dim #b9ae98` falls to **1.20:1** (top) / **1.83:1** (mid) / **3.94:1** (bottom); `--gold #e2b65a` falls to **1.47:1** / **2.24:1**; `--parchment` falls to **2.30:1** / **3.51:1**. Confirmed visually on `desktop-1440-loader-en.png` and `mobile-390-loader-yi.png` (where *Explore a Mode* sits directly over the glowing sanctuary doorway).
- **Fix & Guard:** Add a centered radial vignette scrim (`0.68–0.78` alpha behind text) or subtle dark pill behind *Explore a Mode* & GPL footer; check `>= 4.5:1` contrast against worst-case sky luminance.

#### `UX-009` · Extensive secondary subsystems stay `en`/`he`-only in `yi`/`fr`/`ru`/`es`
- **Personas:** P5, P6
- **Evidence:** `passportModal.ts:270,285,310-315,582` (items, Mitzvah Badges, `Intl.DateTimeFormat`); `commandPalette.ts:125-156` (omits all 51 `kli` items & `korban_seq`); `teacherSheet.ts:8-190`; `curricula.ts` & `lessonSchema.ts:349-368` (Builder requires English title); `subterraneanXray.ts`, `sightlinesOverlay.ts`, `eraGhostOverlay.ts`; `liveSchedule.ts:352` (`formatHebrewDate` checks `lang === 'he'`); `index.html:29` (`.skip-link` never translated); `src/main.ts:4406-4417` omits refreshing 7 controllers after `ensureLocalePack`.
- **Fix & Guard:** Wire full `Lang` through Passport, Lenses, Command Palette, `formatHebrewDate`, `skip-link`, and post-pack refreshes; allow any-language titles in Shiur Builder.

#### `UX-010` · Primary Loader CTA (`Enter the Beis HaMikdash`) contradicts `startLive` default
- **Personas:** P1
- **Evidence:** [`src/main.ts:289-290,6069-6076`](../src/main.ts#L6069-L6076). App initializes `startLive = true`, yet clicking `[data-loader-enter]` cancels deferred live mode and runs `openExplore()`. Confirmed live: `liveBtnActive: "false"`, `hasStage: false` immediately after clicking Enter.
- **Fix & Guard:** Align CTA copy & behavior (either Enter launches *Live Avodah* as advertised in README, or add a clear secondary *"Live Now"* pill beside *"Free Explore"*).

#### `UX-011` · Dead Onboarding Walkthrough, misleading `"Replay Walkthrough"` label & stale targets
- **Personas:** P1, P4
- **Evidence:** `offerWalkthrough()` (`src/main.ts:6057-6066`) never calls `Walkthrough.arm()` (`onboarding.ts:154` dead code); instead writes `done` and fires a toast (hidden behind `z-index: 4`, see `UX-042`). Settings labels it `"Replay Walkthrough"` (`hud.ts:765`). Step 2 (`onboarding.ts:27-33`, Eras & Shittos) highlights `[data-rail="shittos"]` (Eras live in `Explore → Eras`); Step 3 (Stories) highlights `[data-rail="avodah"]` (Stories live in `Explore → Play`).
- **Fix & Guard:** Either re-enable opt-in first-run spotlight with corrected selectors or rename Settings button to `"Quick Tour"` / `"Interface Guide"` and update targets.

#### `UX-012` · `MeasureRuler` capture-phase `Escape` hijacks open dialogs & drawers
- **Personas:** P2, P7, P9
- **Evidence:** [`src/ui/measureRuler.ts:206-211`](../src/ui/measureRuler.ts#L206-L211) registers a `window` capture-phase `Escape` listener with zero modal/drawer guard. Confirmed live: with Ruler + Command Palette both open, **1 `Escape` closed both** (`rulerVisible: false, cmdpVisible: false`).
- **Fix & Guard:** Check `sceneKeysBlocked()` / open dialog / `.hud.has-drawer` before handling `Escape`, or route `Escape` through one centralized top-layer stack dispatcher in `hud.ts`.

#### `UX-013` · Double-action `Escape` closes both Sanctuary Cutaway and Avodah Sequence at once
- **Personas:** P2, P7, P9
- **Evidence:** [`src/builders/sanctuaryCutaway.ts:1022-1033`](../src/builders/sanctuaryCutaway.ts#L1022-L1033) calls `ev.preventDefault()` without `stopPropagation()`, and [`src/ui/hud.ts:4052-4069`](../src/ui/hud.ts#L4052-L4069) does not check `event.defaultPrevented`. Confirmed live: **1 `Escape` turned off both** (`cutawayVisible: false, stageVisible: false`).
- **Fix & Guard:** Centralize `Escape` precedence (`modal → popover → drawer → ruler → cutaway → compare → sequence`) with `event.defaultPrevented` + `stopPropagation()`. Add a Playwright regression probe.

#### `UX-014` · Dead focus-restoration selectors (`[data-ref="guide"]`, `.hud-more`) & stale `.has-more`
- **Personas:** P7, P2, P3
- **Evidence:** `passportModal.ts:886`, `shiurStudio.ts:907`, `storyTheater.ts:382` fall back to `[data-ref="guide"]`; `keilimInspectorUi.ts:1078,1144` falls back to `.hud-more`. Live check confirmed **`guideRefExists: false, hudMoreExists: false`**. (Stale `.has-more` checks remain across `hud.ts`, `shiurStudio.ts:428`, `guidedTourBar.ts:704`, `flythrough.ts:2931,2946`.) When the opener lives inside a closed drawer or deep link, focus drops to `document.body`.
- **Fix & Guard:** Update fallbacks to `[data-rail="explore"]` / `[data-rail="views"]` / `[data-rail="settings"]` and clean up dead `.has-more` checks.

#### `UX-015` · `InlineReviewer` modal (`aria-modal="true"`) lacks a keyboard focus trap
- **Personas:** P7, P10
- **Evidence:** [`src/ui/inlineReviewer.ts:648,914-920`](../src/ui/inlineReviewer.ts#L648) traps `Escape` but never intercepts `Tab` / `Shift+Tab`, letting focus wander into obscured HUD controls.
- **Fix & Guard:** Reuse the shared `DIALOG_FOCUSABLE` Tab-trap helper used by `CommandPalette`/`PassportModal`.

#### `UX-016` · No `<h1>` after dismissing Loader; `.skip-link` targets hidden `#ui` & FOUCs
- **Personas:** P7
- **Evidence:** Confirmed live across **every post-enter scenario (`en`, `he`, `fr`, tablet, mobile, landscape): `visibleH1s: []`**. The only `<h1>` lives inside `#loader` (`index.html:42`). While loading, `<a class="skip-link" href="#ui">` targets `visibility: hidden` `#ui` (`base.css:109`), and `.skip-link` is styled in `main.css:1219` instead of `base.css` (FOUC risk).
- **Fix & Guard:** Add a visually-hidden or semantic active `<h1>` inside `#ui`, move `.skip-link` CSS to `base.css`, translate it, and disable/redirect it while `#loader` is open.

#### `UX-017` · Full `innerHTML` re-renders destroy keyboard focus in 3 major tools
- **Personas:** P7, P3, P9, P10
- **Evidence:** `keilimInspectorUi.ts:446-773` (every chip/cutaway/part click), `src/review/main.ts:1951-2040` (every tab/filter/page click in `/translate`), `shiurStudio.ts:1239-1244` (`Previous`/`Hint`/`Show answer`/choices).
- **Fix & Guard:** Capture `data-*` focus key before render and restore focus after (or patch DOM in place).

#### `UX-025` · Sub-`44px` touch targets on portrait Playthroughs (`28px`), Pin close (`24px`), Stage dots, and Landscape (`18/20`)
- **Personas:** P1, P4, P6
- **Evidence:**
  - Confirmed live on `390×844` Playthrough (`mobile-390-playthrough-en.png`): `.pt-era-select` `112×28px`, `.pt-mode-btn` `28px` tall (`Story` `39.5×28px`), `Walk There` `70.9×28px`, `Muted` `46.2×28px`, Info icon **`27×28px`**, `Exit` `32.5×28px` (`main.css:4219-4226`).
  - `main.css:8943-8947` overrides `44px` `.stage-dots button` back to `min-width: 0` on `<= 520px`.
  - `contextPinsAndHorizon.ts:806`: `.vc-pin-card-close` is `24×24px`; `.vc-era-ghost-pill` is `26px` (`eraGhostOverlay.ts:337`).
  - `main.css:6894-6989`: `.person-card` upgrades buttons to `44px` only at `<= 520px` (tablets `521–820px` stay `36px`).
  - Confirmed live on `844×390` landscape: **18 of 20 interactive controls `< 44×44px`** (`36px` rail/top/mode buttons, `28px` `Views & Overlays`, `30.7px` `eraTrigger`).
- **Fix & Guard:** Guarantee `min-height: 44px; min-width: 44px` (or hit-area `::before` pseudo-element) under `(pointer: coarse)`; raise automated `test-visual.mjs` checks across `390×844`, `768×1024`, and `844×390`.

#### `UX-026` · Mobile landscape (`max-height: 500px`) omits all `env(safe-area-inset-*)`
- **Personas:** P1, P4, P6
- **Evidence:** [`src/styles/main.css:8750-8816`](../src/styles/main.css#L8750-L8816) hardcodes `6px`/`8px` offsets on `.hud-rail`, `.hud-drawer`, `.temple-minimap`, and `.hud-modes-float` without safe-area insets. (Also `main.css:7092` `.cmdp-backdrop`, `classroom.css:6` portrait `.classroom-bar`, and `main.css:9,8342,8380,8449` desktop/tablet `--hud-edge`.)
- **Impact:** Rail, drawer, and mode pills sit directly under iPhone Dynamic Island / notch and home indicator in landscape.
- **Fix & Guard:** Wrap all edge offsets in `max(6px, env(safe-area-inset-*))` consistently.

#### `UX-027` · Story Theater renders `Voice` ON while global Sound is muted
- **Personas:** P4, P1, P6
- **Evidence:** [`src/main.ts:3270-3272`](../src/main.ts#L3270-L3272), [`src/ui/storyTheater.ts:127,224,294,518-524`](../src/ui/storyTheater.ts#L127). Confirmed live: `soundQuickPressed: "false"`, while `.story-theater` displays **`Muted` (`aria-pressed="false"`) directly next to `Voice` (`aria-pressed="true"`, `.is-sfx-on`)**.
- **Impact:** Users believe narration is broken when global Sound is silently gating it.
- **Fix & Guard:** Either unmute global Sound on toggling `Voice` on (with user gesture), or dim/disable `Voice` with a clear *"Enable sound first"* tooltip/aria state.

#### `UX-032` · Offline Classroom Pre-Cache skips `.glb` models, 15 `.mp3` Foley clips, lazy chunks & mobile `-512.webp`
- **Personas:** P3, P4
- **Evidence:** `public/sw.js:22-45` and `src/engine/offlineCache.ts:491-502` omit `.glb` (`model/gltf-binary`) and `/models/`; `discoverClassroomAssets()` (`offlineCache.ts:400-454`) omits the 15 `public/audio/*.mp3` files and unvisited lazy JS/locale chunks (`eras`, `shittos-3d`, `avodah-3d`, `sources-*`, `stories-*`, `playthroughs`, `keilimInspector`, `fr`/`ru`/`es`/`yi`). It also caches 91 full-size desktop `.webp` (~19.7 MB) instead of the mobile `-512.webp`/`-1024.webp` files phones actually request (`vite.config.ts:13-73`).
- **Impact:** Clicking *"Prepare for Offline Classroom"* leaves teachers unable to open earlier eras, stories, Keilim Studio, audio, or sculpted models without internet.
- **Fix & Guard:** Emit an offline asset manifest in `vite.config.ts` listing core chunks, locale packs, tier-matched textures, `.glb`s, and `.mp3`s; add `glb` to `sw.js` + `offlineCache.ts` MIME maps.

#### `UX-034` · Silent async chunk-load failures + stuck loading states
- **Personas:** P3, P1, P9
- **Evidence:** `startPlaythrough` (`main.ts:3465`), `openKeilimStudio` (`main.ts:4034`), `openSearch` (`main.ts:5566`), `goLive` (`main.ts:4045`) only call `console.error`; `loadComparison` (`hud.ts:2269`) and `renderSourceDetail` (`hud.ts:1665`) stay stuck on *"Loading…"* forever if an import rejects.
- **Fix & Guard:** Surface a `hud.notify('studyFailed')` toast and render an inline Retry button in failed drawer views.

#### `UX-035` · `ShiurStudio` draft is in-memory only; silent `Remix` overwrite & unconfirmed deletes
- **Personas:** P3, P10
- **Evidence:** `shiurStudio.ts:322` (no `localStorage`, no `beforeunload`); `Remix in Builder` (`L508-514`) overwrites unsaved draft silently; `Remove stop` (`L624`) & `Remove choice` (`L775`) delete with no confirmation/undo; `Start blank` (`L582`) uses native `window.confirm()`.
- **Fix & Guard:** Persist draft in `localStorage`, attach `beforeunload` when dirty, and use consistent inline confirmation bars (like `passportModal.ts:660`).

#### `UX-036` · Unconfirmed destructive actions & silent draft loss in `/translate`, `InlineReviewer`, and `Passport`
- **Personas:** P10, P3, P4
- **Evidence:**
  - `src/review/main.ts:1032-1079`: `Clear drafts`, `Reject` batch, and `Remove` reviewer execute immediately with zero confirmation.
  - `src/ui/inlineReviewer.ts:857-863,873,914`: `Esc`/backdrop click discards typed edits silently; pill `×` hides Inline Review for the session with no restore UI.
  - `src/ui/passportModal.ts:814-820,836-841`: `Clear Cache` deletes the entire offline cache with zero confirmation; export `catch` reports false-positive `exportedMsg` when both download and clipboard fail.
- **Fix & Guard:** Add inline confirmation bars, dirty-form discard guards, a Settings toggle to restore the reviewer pill, and an error toast on export failure.

#### `UX-039` · `Shittos` opens directly onto 139 granular controls (9/13 accordions expanded)
- **Personas:** P2, P1, P4
- **Evidence:** [`src/ui/hud.ts:1384`](../src/ui/hud.ts#L1384) & [`src/ui/sourcesView.ts:1495`](../src/ui/sourcesView.ts#L1495). Confirmed live (`shittosDefault`): **`Granular (139)` selected (`aria-selected="true"`)**, `Presets (15)` unselected, **`9/13` accordions expanded**, `scrollHeight: 874px`. *(Note: in `desktop-1440-shittos-en.png`, the drawer had not yet finished sliding in after `450ms` under SwiftShader while the minimap shifted left immediately — check drawer vs minimap transition timing too.)*
- **Fix & Guard:** Default first-time visitors to **`Presets (15)`** and collapse granular zone accordions by default (or persist user's last choice).

#### `UX-042` · Z-index stacking bugs hide `.hud-toast` (`z: 4`) and `.hud-live-more` (`z: 4` trapped in `z: 1`)
- **Personas:** P1, P7, P2
- **Evidence:**
  - `main.css:1164-1182`: `.hud-toast` sits at `z-index: 4` — **below** `.hud-top` (`20`), overlays (`26–36`), drawer (`42`), rail (`43`), modals (`52`). Also has `white-space: nowrap` without clipping/wrapping (overflows on 360–390px FR/ES/RU phones). Confirmed live: `toastZ: "4"` vs `hudTopZ: "20"`; welcome toast invisible on `desktop-1440-explore-en.png`.
  - `main.css:527,673,8539`: `.hud-live-row` sets `z-index: 1`, trapping `.hud-live-more` (`z-index: 4`) beneath `.hud-stage` (`32`).
  - `main.css:1186 vs 1204`: `#sw-update-banner { z-index: 70; }` overrides `--z-banner: 48`, floating over modals (`52`) and `#loader` (`60`).
  - `main.css:1146`: `.hud-tip` (`z: 5`) sits beneath `.overheard-layer` (`10`) and `.vc-pins-layer` (`10`).
- **Fix & Guard:** Assign proper tokens (`--z-toast: 54`, lift `.hud-live-row` when tooltip opens, remove `#sw-update-banner` hardcode, raise `.hud-tip` to `22`), and wrap `.hud-toast` safely on narrow screens.

#### `UX-050` · `webglcontextlost` permanently freezes canvas; hard WebGL boot failure drops Ultra-Low retry
- **Personas:** P1, P9, P3
- **Evidence:** [`src/engine/scene.ts:4303-4333`](../src/engine/scene.ts#L4303-L4333) sets `contextLost = true` silently with zero banner/toast/reload CTA if never restored. [`src/main.ts:6666-6692`](../src/main.ts#L6666-L6692) calls `clearSlowLoaderPrompt()` on boot failure (removing the Ultra-Low retry button!), prints raw `error.message` only in `en`, and gives no hardware-acceleration guidance.
- **Fix & Guard:** Add a localized recovery overlay on sustained `webglcontextlost` (`> 2s`) and a *"Retry in Ultra-Low Mode"* button on WebGL boot failure.

#### `UX-052` · WebGPU fallback is silent & sticky; Settings hides active GPU/backend summary
- **Personas:** P9
- **Evidence:** [`src/main.ts:1281-1311,6609`](../src/main.ts#L1281-L1311), [`src/ui/hud.ts:3034-3042`](../src/ui/hud.ts#L3034-L3042). If WebGPU fails after `localStorage('mikdash-renderer') = 'webgpu'`, it silently falls back to WebGL2 with zero toast and **keeps `'webgpu'` persisted**, re-failing on every reload. Active GPU summary is hidden outside Feedback diagnostics.
- **Fix & Guard:** Toast the fallback reason, clear sticky `'webgpu'` (or guard retries), and display active renderer/GPU string in Settings.

---

### P2 — Medium (Significant Polish, Discoverability, Consistency & A11y Gaps)

| ID | Title | Personas | Evidence | Recommended Fix |
|---|---|---|---|---|
| `UX-018` | Unwired `role="tablist"` & `role="menu"` arrow-key patterns; `tabindex="-1"` solar stops | P7, P2 | `hud.ts:565,733,2769`, `sourcesView.ts:1438`, `keilimInspectorUi.ts:703`, `sanctuaryCutaway.ts:978`, `review/main.ts:1989` | Implement roving-tabindex arrow keys, `aria-controls`, focus return on Era menu `Esc`, and keyboard-reachable solar presets |
| `UX-019` | Over-broad `aria-live="polite"` on `.pt-card` & 3 live regions in `.story-theater` | P7, P4 | `playthroughOverlay.ts:229`, `storyTheater.ts:340,355,357` (live: `cardAriaLive: "polite"`) | Restrict `aria-live` strictly to changing narrative/status text node, never entire rewritten card HTML |
| `UX-020` | `PersonCard` missing `aria-label`/focus restore; `Minimap` ignores `Enter`/`Space`; missing `inert`; `/translate` missing `<main>`/skip-link | P7, P10 | `personCard.ts:74,199,238`, `minimap.ts:681,745`, `sanctuaryCutaway.ts:832`, `storyTheater.ts:104`, `playthroughOverlay.ts:183`, `measureRuler.ts:171`, `review/main.ts:1980` | Add `aria-labelledby`, restore focus, set `inert` when hidden, add `/translate` skip-link & unconditional `<main>` |
| `UX-021` | RTL logical `inset-inline-*` paired with physical `env(safe-area-inset-left/right)` | P5, P2 | `shiur.css:495`, `main.css:1223,4139,4262,7710,7739`, `contextPinsAndHorizon.ts:952`, `sightlinesOverlay.ts:813`, `contextPinsAndHorizon.ts:744` | Use physical `left`/`right` or symmetric `max(...)` / `[dir='rtl']` overrides so notched phones pad the right side in RTL |
| `UX-022` | Compare bar double-counts `safe-area-inset-bottom` | P1, P2 | `main.css:7235` (`var(--hud-base) + env(safe-area-inset-bottom) + 8px`) | Remove duplicate `env(safe-area-inset-bottom)` |
| `UX-023` | `hud.ts` raw `lang === 'he'` checks & `Plan du Tem...` minimap truncation | P5, P6 | `hud.ts:466,472,474,481,581,2198,3995,4001,4008`; live `laptop-1280-explore-fr.png` | Switch all checks to `isRtlLang(lang)` / `baseLang(lang)` + locale helpers; widen `.mm-header` or abbreviate `Plan` |
| `UX-024` | `sw-update-banner` undefined `--font-sans` & `classroom.css` hardcoded `sans-serif` | P5, P3, P2 | `main.css:1196`, `classroom.css:7` | Replace with `var(--font-ui)` and `:lang(he), :lang(yi)` `var(--font-hebrew)` |
| `UX-028` | No Master Volume slider; mixer hidden while muted; silent `soundFailed` on autoplay block | P4, P1, P6 | `hud.ts:747-752,1943-1947,4144-4149`, `audioEngine.ts:285-327` | Expose Master slider, allow pre-adjusting volumes before unmuting, verify `ctx.state === 'running'` |
| `UX-029` | 5 uncoordinated `createNarrator()` instances; no "no voice" notice outside Guided Tour; `guidedTourBar` blames English in `fr`/`ru`/`es` | P4, P5, P6 | `hud.ts:2525`, `guidedTourBar.ts:102,130,340,427`, `storyTheater.ts:231`, `playthroughOverlay.ts:443`, `personCard.ts:164` | Share one singleton narrator + preferences (rate/captions) and show localized no-voice notice everywhere |
| `UX-030` | Offline network TTS voice stalls `2 × 4 s` (`8 s`) | P3, P4 | `narrator.ts:168-169,206-214` | Skip `!voice.localService` entirely when `navigator.onLine === false` |
| `UX-031` | Element-scoped `Escape` on Compare/Kedushah/EraGhost/Certainty/Pins + `PersonCard` ordering + Classroom has no `Esc` | P2, P7, P3 | `shittahCompareBar.ts:293`, `kedushahOverlay.ts:195`, `eraGhostOverlay.ts:965`, `certaintyLens.ts:520`, `contextPinsAndHorizon.ts:1513`, `personCard.ts:183`, `classroomBar.ts` | Move all non-modal panel `Escape` handlers into centralized stack order |
| `UX-033` | Mobile Walk mode locks out all drawers; compact Stage bar hides Voice/Labels/Realism; `.hud-pad` has no `z-index` | P1, P4 | `main.css:1819,8399,8593,8797-8799`, `hud.ts:3398` | Add compact icon/overflow button on Stage bar, give `.hud-pad` `z-index: var(--z-hud-bar)`, offer quick drawer chip in Walk mode |
| `UX-037` | `ClassroomBar` Yiddish toggle bug & hardcoded `"English"` label | P3, P5 | `classroomBar.ts:49-56,66,72` | Use `baseLang(lang) === 'he'`, track `lastNonHeLang` cleanly, and display its native label |
| `UX-038` | `Offline Classroom` hidden inside `Passport`; Teacher tools fragmented across 3 panels | P3 | `passportModal.ts:435-555`, `hud.ts:668-670,757-759` | Add a unified *Study & Teach* hub (or duplicate Offline Pre-Cache in Settings & Classroom Bar) |
| `UX-040` | Confusing *Built on Today's Platform* vs *Present-Day Overlay*; buried GLB export & no `exportKeilimGLB` UI | P9 | `hud.ts:696-711,763`, `sourcesView.ts:1373`, `main.ts:6592` | Add 1-line helper descriptions contrasting Platform vs Overlay; add *Export .glb* button inside Keilim Studio |
| `UX-041` | Command Palette omits app tools/actions (Cutaway, Ruler, Kedushah, 7 Lenses, Classroom, Shiur, Export, Shittos) & `Archaeology` split across 3 panels | P2, P9, P3 | `searchIndex.ts:26-35`, `sourcesView.ts:1166,1379`, `hud.ts:713-718` | Index all tools/actions/Shittah controls in `/` Command Palette; cross-link Archaeology hubs |
| `UX-043` | `promo-pulse` ignores `prefers-reduced-motion`; zero `forced-colors` / `prefers-contrast` rules | P7 | `main.css:599,6564`; repo-wide CSS grep (`0` `forced-colors`) | Gate animations behind `@media (prefers-reduced-motion: no-preference)`; add `forced-colors` borders/outlines for dots/bars/swatches |
| `UX-044` | VR lacks `fr`/`ru`/`es`/`yi`, lacks Guided Tour wiring & unguarded WebXR+WebGPU | P8, P5, P6 | `vrController.ts:1719-1730,2694`, `guidedTourBar.ts:52-62`, `main.ts:4966` | Wire `guidedTour` to VR snapshot, warn WebXR requires WebGL2, document/plan VR extra-locale expansion |
| `UX-045` | `MeasureRuler` touch slop `6px` too tight; Guided Tour `501–520px` height gap shrinks controls to `20–30px` | P1, P9, P4 | `measureRuler.ts:18`, `main.css:6385-6410`, `guidedTour.css:251` | Match `sceneInspector.ts` `{ mouse: 5, touch: 10 }` slop; align height breakpoint to `520px` |
| `UX-046` | Uncoordinated bottom-start overlays stack (`Cutaway`/`PersonCard`/`Compare`/`Kedushah`); `Live Now` truncates on `1440px` desktop | P1, P2 | `main.css:541,4348,6837,7117,7707,8339`, live `desktop-1440-explore-en.png` (`w: 320px`) | Close competing bottom-start panels on open; widen `.hud-live` max-width on desktop (`>= 1024px`) |
| `UX-047` | `.hud-toast` `white-space: nowrap` overflows on narrow FR/ES/RU phones | P6, P1 | `main.css:1164-1178` | Allow `white-space: normal; text-wrap: balance;` on mobile and `overflow-wrap: anywhere` |
| `UX-048` | Unclipped `white-space: nowrap` pills/buttons in Playthrough & Keilim Studio; `Second Templ...` clipped on `390px` | P6, P1, P4 | `main.css:243,4132,4134,4721,4745,4783,5439,5484`, live `mobile-390-playthrough-en.png` | Add flexible min-width / wrapping on `.pt-era-select` and long FR/RU/ES chips |
| `UX-049` | `Overheard Voices` defaults off with zero discovery cue; Settings mixes live clock with rare tools | P1, P6, P4 | `main.ts:4163`, `hud.ts:729-772` | Mention clickable people in welcome hint; split Settings into focused *Scene* vs *Tools & About* |
| `UX-051` | `sourcePicker.ts` `intersectBatch` loses `instanceId` on `>= 64` instanced crowds | P9, P2, P1 | `src/engine/sourcePicker.ts:183-201,211-237` | Preserve matched instance index when using `probe.raycast` so individual people remain clickable |
| `UX-052b` | Keyboard shortcut drift (`S` Film-only, `F` no-op in Film, `H` overridden in Playthrough, `Ctrl+K`/Playthrough keys undocumented) | P7, P2 | `hud.ts:1286-1306,4014,4040-4049`, `playthroughOverlay.ts:1661` | Make `F` switch from Film→Walk like the UI button; update `ShortcutsModal` with exact modes & `Ctrl+K` |

---

### P3 — Low (Typography, Metadata, Hygiene & Documentation Drift)

| ID | Title | Personas | Evidence | Recommended Fix |
|---|---|---|---|---|
| `UX-053` | `index.html`, `manifest.webmanifest`, and `docs/LANGUAGE_REVIEW.md` metadata/dialect drift | P5, P6 | `index.html:12,14,19` & `manifest.webmanifest:6` omit Yiddish (`yi`); `docs/LANGUAGE_REVIEW.md:3` vs `src/data/locales/yi.ts:4` | List all 6 languages in HTML/manifest and align Yiddish dialect description |
| `UX-054` | `README.md` catalog counts significantly drifted from live code | P2, P9 | README: 26 controls / 9 presets / 5 playthroughs / 23 stories (94 scenes) / 7 awe / 183 sources / 32 Keilim vs Live: **139 / 15 / 8 / 77 (308 scenes) / 8 / 304 / 51** | Sync `README.md` counts (consider automated check in `scripts/test.mjs`) |
| `UX-055` | `219+` CSS declarations `< 12px` (down to `8.5px`–`10.56px`) | P7, P1 | Live: `8.5px` `BETA` (mobile), `8.96px` brand sub, `9.6px` landscape rail, `10.56px` desktop rail & `Keilim 1:6–8` (`main.css`, `passport.css`, `guidedTour.css`, `shiur.css`, `contextPinsAndHorizon.ts`) | Establish `11px` floor for badges & `12px` floor for interactive/body labels |
| `UX-056` | `36` `vh` declarations without `dvh` fallback + missing `overscroll-behavior: contain` | P1, P7 | `main.css` (`.hud-stage`, `.person-card`, `.cmdp-panel`, `.era-matrix`), `shiur.css:211,309,420,423`, `main.css:6837,7879` | Pair `vh` with `dvh` fallback; add `overscroll-behavior: contain` to `.person-card` and `.ir-body` |
| `UX-057` | Dead legacy CSS selectors in low-quality blur-disable block & `.loader-slow` in `main.css` | P1 | `main.css:8949-8968` (`.hud-bottom`/`.hud-dock`/`.hud-live-pill` instead of `.hud-rail`/`.hud-modes-float`); `main.css:1449` `.loader-slow` | Move `.loader-slow` to `base.css`; update blur-disable selectors to current rail/mode bars |
| `UX-058` | `mobile` `hud-restore` shrinks from `44px` to `42×42px` in `hidden` mode | P1, P7 | `main.css:2638-2639` | Keep `44×44px` minimum |
| `UX-059` | Playthrough visual note: `mobile-landscape-844-explore-en.png` tab row fades `Play` visually + floating Bayis Shlishi southern edge over aerial Modern Jerusalem photo | P1, P9 | `mobile-landscape-844-explore-en.png`, `desktop-1440-explore-en.png` | Verify `.src-tabs` scroll cue fade threshold on `844×390`; track southern retaining-wall skirt blend separately in 3D geometry audit |
| `UX-060` | Automated visual test blind spots (`scripts/test-visual.mjs`) | All | Tests **only `412×915` English**; zero VR canvas bounds, desktop/tablet/landscape, RTL/`ru`/`fr`/`es`/`yi`, loader, or focus/Escape checks | Expand `test-visual.mjs` matrix per Remediation Wave 4 below |

---

## 5. Prioritized 4-Wave Remediation Roadmap

> **Wave 1 Remediation Status (2026-12-21):** Implemented & verified — **`UX-001`**, **`UX-002`**, **`UX-003`**, **`UX-004`**, **`UX-005`**, **`UX-012`**, **`UX-013`**, **`UX-014`**, **`UX-015`**, **`UX-027`**, **`UX-031`**, **`UX-042`**, **`UX-047`** (with permanent regression guards in `checkUxAuditWave1()` inside `scripts/test.mjs`).
> **Wave 2 Remediation Status (2026-12-21):** Implemented & verified — **`UX-006`**, **`UX-007`**, **`UX-008`**, **`UX-009`**, **`UX-010`**, **`UX-011`**, **`UX-023`**, **`UX-024`**, **`UX-032`**, **`UX-034`**, **`UX-035`**, **`UX-036`**, **`UX-037`**, **`UX-039`**, **`UX-050`**, **`UX-052`** (with permanent regression guards in `checkUxAuditWave2()` inside `scripts/test.mjs`).
> **Wave 3 Remediation Status (2026-12-21):** Implemented & verified — **`UX-016`**, **`UX-017`**, **`UX-018`**, **`UX-019`**, **`UX-020`**, **`UX-021`**, **`UX-022`**, **`UX-025`**, **`UX-026`**, **`UX-028`**, **`UX-029`**, **`UX-030`**, **`UX-033`**, **`UX-038`**, **`UX-040`**, **`UX-041`**, **`UX-043`**, **`UX-044`**, **`UX-045`**, **`UX-046`**, **`UX-049`**, **`UX-051`**, **`UX-052b`** (with permanent regression guards in `checkUxAuditWave3()` inside `scripts/test.mjs`, plus Wave 2 minor follow-ups on `kedushahOverlay` `BADGE_LABELS`, `.loader-lang-select` RTL padding/`44px`, and `.loader-menu-grid` 6-col balanced row).
> **Wave 4 Remediation Status (2026-12-21):** Implemented & verified — **`UX-048`**, **`UX-053`**, **`UX-054`**, **`UX-055`**, **`UX-056`**, **`UX-057`**, **`UX-058`**, **`UX-059`** (UI `.hud-explore-subtabs` scroll-fade fix; Bayis Shlishi southern retaining-wall skirt blend tracked separately in 3D geometry work), **`UX-060`** (with permanent regression guards in `checkUxAuditWave4()` inside `scripts/test.mjs` and the expanded multi-viewport / multi-language matrix in `scripts/test-visual.mjs`). All 4 remediation waves are complete.

### Wave 1 — Unbreak Core Surfaces (P0 + Highest-Impact P1, Small–Medium Blast Radius) — **DONE**
1. **VR Panel Pagination & Dynamic Counts (`UX-001`, `UX-002`):** Paginate `vrController.ts` Disputes, Presets, and Playthroughs; replace hardcoded `(8)`; add automated VR rect-bounds test in `scripts/test.mjs`.
2. **Mobile `.vc-journey-strip` Fix (`UX-004`):** Fix `calc(100vw - 410px)` width rule and auto-close on Playthrough/Story/Keilim launch.
3. **Russian Cyrillic Webfonts (`UX-003`):** Add Cyrillic `.woff2` `unicode-range` blocks to `base.css` and `review.css`.
4. **TTS Language Match & Story Voice/Sound Sync (`UX-005`, `UX-027`):** Pass spoken text's true language to `narrator.speak()`; reconcile `Voice` vs global `Sound` in Story Theater.
5. **Stacking/Z-Index & Toast Wrapping (`UX-042`, `UX-047`):** Promote `.hud-toast`, lift `.hud-live-row`, remove `#sw-update-banner` `z-index: 70` override, wrap mobile toast text.
6. **Centralized `Escape` & Focus Restoration (`UX-012`, `UX-013`, `UX-014`, `UX-015`, `UX-031`):** One ordered `Escape` dispatcher; fix `MeasureRuler` & `Cutaway`; replace dead `[data-ref="guide"]`/`.hud-more` fallbacks; add `InlineReviewer` Tab trap.

### Wave 2 — Multilingual, Classroom, Offline & Contrast (Remaining P1) — **DONE**
7. **Full 6-Lang Overlays & Loader (`UX-006`, `UX-007`, `UX-009`, `UX-023`, `UX-024`, `UX-037`):** Wire `kedushahOverlay.ts`, Loader mode grid/depth/license (fixing `1280×720` scroll clipping), `Passport`, `CommandPalette` (51 Keilim), `Research Lenses`, `formatHebrewDate`, `skip-link`, `ClassroomBar`, and post-pack refreshes.
8. **Loader Contrast, Default Enter & Shittos Default (`UX-008`, `UX-010`, `UX-011`, `UX-039`):** Strengthen loader scrim to `>= 4.5:1`, align Enter CTA with Live mode, fix/rename Onboarding Walkthrough, default `Shittos` to `Presets (15)`.
9. **True Offline Classroom Pre-Cache & Resilience (`UX-032`, `UX-034`, `UX-050`, `UX-052`):** Build-generated offline asset manifest (`.glb`, `.mp3`, lazy chunks, tier-matched `-512.webp`, locales); surface chunk/WebGL/WebGPU errors cleanly.
10. **Educator & Reviewer Data Safety (`UX-035`, `UX-036`):** Autosave *Shiur* draft + `beforeunload`, inline confirmation bars across `ShiurStudio`, `/translate`, `InlineReviewer`, and `Passport`.

### Wave 3 — Mobile Touch, Accessibility, Audio & IA Consolidation (P2) — **DONE**
11. **Touch Targets & Safe-Areas (`UX-021`, `UX-022`, `UX-025`, `UX-026`, `UX-033`, `UX-045`):** `>= 44×44px` on `coarse` pointers (`Playthroughs`, `Pins`, `Stage dots`, `PersonCard`, landscape rail); fix landscape & RTL safe-area insets; expose Stage overflow controls & Walk drawer access.
12. **ARIA, Landmarks & Focus Preservation (`UX-016`, `UX-017`, `UX-018`, `UX-019`, `UX-020`, `UX-043`):** Active `<h1>`, `innerHTML` focus restoration, `tablist`/`menu` arrow keys, scoped `aria-live`, `inert`, `promo-pulse` reduced-motion gate, and `forced-colors` rules.
13. **Audio & Narrator Unification (`UX-028`, `UX-029`, `UX-030`):** Shared singleton narrator, Master Volume slider, unlocked mixer while muted, offline voice filter, accurate autoplay failure notice.
14. **Discoverability & Picking (`UX-038`, `UX-040`, `UX-041`, `UX-046`, `UX-049`, `UX-051`, `UX-052b`):** Unified *Study & Teach* hub, Command Palette tool/action indexing, *Export .glb* in Keilim Studio, `instanceId` fix in `sourcePicker.ts`, wider desktop `Live Now` pill, shortcut sync.

### Wave 4 — Polish, Docs & Automated Multi-Viewport / Multi-Language Visual Gate (P3) — **DONE**
15. **Typography, Metadata & Cleanup (`UX-048`, `UX-053`–`UX-059`):** `12px`/`11px` floor, `dvh` fallbacks, `overscroll-behavior`, clean legacy blur CSS, move `.loader-slow` to `base.css`, update `index.html`/`manifest.webmanifest`/`LANGUAGE_REVIEW.md`/`README.md`.
16. **Automated Regression Expansion (`UX-060`):** Extend `scripts/test-visual.mjs` to cover `1440×900`, `1280×720`, `768×1024`, `390×844`, `844×390` across `en`, `he`, `yi`, `fr`, `ru`, asserting: `0` `pageerror`, `0` horizontal overflow, `cyrillicFontsLoaded.length > 0` for `ru`, `>= 44px` touch targets, `vc-journey-strip` width `>= 300px`, single-layer `Escape`, VR button rect bounds (`h >= 36`), and `lang` parity on `kedushahOverlay`.
