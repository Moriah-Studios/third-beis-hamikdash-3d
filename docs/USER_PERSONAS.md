# User Personas — *The Third Beis HaMikdash*

> **Scope & Distinction:** These ten personas represent the **human users** who visit, teach with, study in, translate, and build upon [`mikdash.app`](https://mikdash.app) and `app.mikdash`. They are **product UX personas** used to prioritize information architecture, accessibility, localization, device tiers, and interface design. They are distinct from the **48 in-world 3D NPC character archetypes** defined in [`src/data/livingPersonas.ts`](../src/data/livingPersonas.ts) (which depict pilgrims, Kohanim, Leviim, Sanhedrin elders, and diverse Klal Yisrael visitors walking inside the 3D scene).

---

## Purpose

*The Third Beis HaMikdash* serves an unusually wide audience with a single parametric 3D codebase: six Sanctuaries, **139** halachic *Shittah* controls across **15** presets, **304** indexed primary and archaeological source entries (`192` Torah & Chazal + `112` Archaeological Context in `SOURCE_INDEX`; `201` base entries in `SOURCE_ENTRIES`), **77** animated 3D Tanach/Gemara stories (**308** scenes), **8** interactive playthroughs, **8** Awe Moments, **51** inspectable *Keilim*, **6** guided tours, **3** starter *Shiurim*, **6** UI languages (`en`, `he`, `yi`, `fr`, `ru`, `es`), WebXR VR, and modular engine packs (Unity, Unreal Engine 5, Godot).

Without explicit personas, features optimize for one group (for example, Kodashim scholars) at the expense of another (first-time mobile visitors, elementary learners, offline classrooms, Yiddish/Russian/French/Spanish speakers, keyboard/screen-reader users, or standalone VR headsets). Every UX change and audit finding in [`docs/UX_AUDIT.md`](UX_AUDIT.md) maps back to one or more personas below.

---

## Persona Matrix

| ID | Persona / Archetype | Primary Lang & Dir | Primary Device / Viewport & Tier | Core Modes & Features | Primary Need | Top UX Risk |
|---|---|---|---|---|---|---|
| **P1** | Curious First-Time Visitor | `en` (LTR) | Phone portrait `390×844`, mid-range (`low` / `ultra_low`) | Loader, Live/Explore, Film, Tour, Playthroughs | Immediate awe, clear first step, tap-to-learn | Primary Enter discards Live mode; dead onboarding; `26px` collapsed Journey strip; `28px` Playthrough buttons |
| **P2** | Yeshivah / Kollel Kodashim Scholar | `he` (RTL) | Desktop `1440×900` (`high`) | Shittos (`139`/`15`), Ghost Diff, Sources (`304`), Amah Standards, Cutaway, Ruler | Rigorous primary-source verification & instant *Shittah* switching | Shittos opens on 139 granular controls; Cutaway+Sequence double-Esc; Ruler Esc hijack; README count drift |
| **P3** | Day-School Rebbe / Filtered Classroom Teacher | `en` / `he` (LTR/RTL) | Laptop + projector `1280×720` (`medium`/`high`), filtered/offline school Wi-Fi | Classroom Mode, Shiur Studio, Printable *Marei Mekomos*, Offline Pre-Cache | Zero-PII, offline-reliable, projector-legible lesson delivery | Uncached `.glb`/`.mp3`/lazy chunks offline; in-memory Shiur draft loss; split Teacher tools; Yiddish toggle bug |
| **P4** | Elementary Child (6–11) & Parent | `en` / `yi` (LTR/RTL) | Tablet `768×1024` touch (`low`/`medium`) | Quick-Read Guided Tours, Stories (`77`), Playthroughs (`8`), Classroom Avodah, Passport Badges | Safe, joyful, short-caption, audio-friendly discovery | Story Voice/Sound mismatch; unlocalized Passport badges; `36px` tablet PersonCard buttons; no shared TTS prefs |
| **P5** | Chassidish / Heimish Yiddish Learner | `yi` (RTL) | Phone `390×844` & Desktop `1440×900` | Rambam & The Rebbe / Ramchal presets, Daily Avodah, Parsha, Stories | 100% pure, cohesive Yiddish UI & RTL ergonomics | Mixed Hebrew/English loader & HUD fallbacks; Kedushah renders Hebrew; RTL physical safe-area mismatch; no `yi` TTS |
| **P6** | Diaspora Multilingual Visitor (`ru`/`fr`/`es`) | `ru` / `fr` / `es` (LTR) | Laptop `1280×720` & Android phone (`low`/`medium`) | All 6 Sanctuaries, Keilim Studio, Living People, TTS Narration, Passport | Native-quality UI, readable webfonts, accurate voice narration | Zero Cyrillic webfonts (`ru`); untranslated loader mode cards; Kedushah 100% EN; TTS reads EN with `fr`/`ru`/`es` voice |
| **P7** | Keyboard-Only, Low-Vision & Screen-Reader User | `en` / `he` | Desktop `1440×900` (`medium`/`high`), NVDA / VoiceOver | Command Palette, Tab/Arrows/Esc, HUD scaling, Reduced Motion | Full keyboard parity, WCAG AA contrast, focus safety | Missing post-load `<h1>`; `1.20:1` loader scrim contrast; InlineReviewer no focus trap; `innerHTML` focus loss; `0` `forced-colors` |
| **P8** | Standalone VR / Spatial Computing Visitor | `en` / `he` | Meta Quest 2/3 & Vision Pro (`low`, WebXR) | 1:1 VR walk/teleport, VR Shittos/Presets/Playthroughs/Stories, HRTF audio | Comfortable, clickable, legible floating VR panels | `139`-dispute tab renders `0px` buttons; `15`-preset tab collides; 2/8 Playthroughs clipped off-canvas; no Guided Tour |
| **P9** | Archaeology, Architecture & 3D Researcher | `en` (LTR) | Ultrawide desktop (`high`/`ultra`, WebGPU) | 7 Research Lenses, Today's Platform vs Overlay, Archaeological Context, GLB & engine packs | Precision comparison, clear data attribution, crisp export/capture | Confusing Platform vs Overlay copy; unlocalized lenses; WebGPU silent fallback & sticky flag; buried GLB export; no Keilim GLB button |
| **P10** | Volunteer Translator & Language Reviewer | `he`/`yi`/`fr`/`ru`/`es` | Desktop `1280–1440px` | `/translate` Workbench, in-app `inlineReviewer.ts` | Fast, accurate, data-loss-proof translation review | Unconfirmed Clear/Reject/Remove; silent discard on Esc/backdrop; `innerHTML` focus loss; no `<main>` on auth-gate states; missing skip-link |

---

## Detailed User Personas

### P1 — Curious First-Time Visitor ("Avi", 27)
- **Background & Context:** Discovers `mikdash.app` from a WhatsApp group, Shabbos table mention, or social post. Has general Jewish literacy (knows *Kotel*, *Menorah*, *Aron*, *Third Temple*) but does not know halachic terminology like *Amah Traksin*, *Yesod*, *Sovev*, *Matmoniyos*, or *Shittah*.
- **Device, Network & Language:** English (`en`), portrait smartphone (`390×844` CSS px, iOS/Android, coarse pointer), cellular/LTE, `low` or `ultra_low` auto-tier.
- **Primary Goals & Core Journeys:**
  1. Open the link and immediately see a breathtaking, sunlit view of the Beis HaMikdash and understand what is happening *right now* (*Live Avodah*).
  2. Tap a prominent structure (Menorah, Mizbeach, Kotel) or person to get a concise, sourced explanation.
  3. Watch the Film or launch a short Playthrough (*Oleh Regel on Pesach*) or Story without reading a manual.
  4. Share a specific view link with family.
- **Constraints:** Short attention span on the first 10 seconds; impatient with slow loading on cellular; thumb-driven one-handed reach; no account creation tolerance.
- **What Works Well Today:** Instant dark `#0b0a0d` boot frame (no white flash), clean Stage-2 lazy hydration, mobile bottom 6-tab dock with `49px` button height, compact compass minimap (`46×46px`), single-tap camera orbit/pinch-zoom, `5.5 s` Ultra-Low escape hatch.
- **Top Friction Points:** `UX-008`, `UX-010`, `UX-011`, `UX-025`, `UX-033`, `UX-042`, `UX-046` (loader scrim contrast, Enter discards Live mode, dead onboarding walkthrough, `26px` collapsed Journey strip on mobile, `28px` Playthrough buttons, invisible welcome toast at `z-index: 4`, hidden Voice/Labels/Realism on compact stage bar).
- **Success Criteria:** Reaches an inspiring, self-explanatory scene in 1 tap; understands the difference between *Live*, *Explore*, *Walk*, and *Film*; hits zero sub-`44px` controls or broken overlays on `390×844`.

### P2 — Yeshivah / Kollel Kodashim Scholar ("R'Yosef", 34)
- **Background & Context:** Studies *Maseches Middos*, *Yoma*, *Tamid*, *Zevachim*, and *Rambam Hilchos Beis HaBechirah* daily. Comes specifically to verify spatial arguments — *Shittos* disagreements, exact *amah* standards (`48 cm` vs `57.6 cm`), *Even HaShtiyah* offsets, *Amah Traksin*, altar *Kevesh* directions, and primary citations.
- **Device, Network & Language:** Hebrew RTL (`he`), desktop laptop/monitor (`1440×900`), broadband, `high` tier.
- **Primary Goals & Core Journeys:**
  1. Switch between commentator presets (Rambam, Rashi, *Tosefos Yom Tov*, *Radak*, *Malbim*, *Gra*, *Ramchal*) and toggle individual *Shittah* disputes.
  2. Visually diff two opinions using *Shittah Visual Compare* (3D Ghost Diff).
  3. Open *Source Detail* cards, verify primary citations and *Archaeological Context* separation, and jump straight to the matching 3D view.
  4. Use *Sanctuary Cutaway*, *Measure Ruler*, and *Kedushah Zones* to test halachic boundaries (*Tzafon*, *Ezras Kohanim*).
- **Constraints:** Zero tolerance for conflated opinions or non-traditional sources; expects pure, well-kerned Hebrew RTL with crisp `dir="ltr"` ratios; uses keyboard heavily (`Esc`, `/`, `WASD`).
- **What Works Well Today:** Exemplary Hebrew RTL mirroring in the main HUD (verified at `1440×900` — zero `<12px` text, zero clipped rail labels, Frank Ruhl Libre scaling), 139 live *Shittah* toggles with instant 3D & collider updates, clean Torah vs *Archaeological Context* separation, strict pure-Hebrew automated enforcement.
- **Top Friction Points:** `UX-012`, `UX-013`, `UX-014`, `UX-039`, `UX-041`, `UX-051`, `UX-054` (`Shittos` dumps user into 139 open granular controls instead of 15 curated Presets, `MeasureRuler` capture-phase `Esc` closes alongside Command Palette, Cutaway+Sequence double-`Esc`, Compare bar element-scoped `Esc`, Command Palette doesn't index individual *Shittah* controls or lenses, `README.md` count drift).
- **Success Criteria:** Can jump to any *Shittah* preset, dispute, or lens via `/` Command Palette, inspect primary citations in pure Hebrew, and back out one layer per `Esc` press without accidentally exiting a sequence.

### P3 — Day-School Rebbe / Teacher in a Filtered Offline Classroom ("Rabbi Eli", 41)
- **Background & Context:** Teaches 5th–12th grade *Chumash*, *Navi*, *Mishnah Middos*, or *Chagim* in a Jewish day school or yeshivah. Runs the app on a classroom laptop hooked to a smartboard/projector under strict kosher/school internet filtering and flaky Wi-Fi.
- **Device, Network & Language:** English and Hebrew (`en` ↔ `he`, occasionally `yi` for *cheder* classes), laptop (`1280×720`) connected to a 1080p projector, intermittent or filtered network.
- **Primary Goals & Core Journeys:**
  1. Pre-cache the app before class so lessons run 100% offline even when aerial tiles or external domains are blocked.
  2. Build and share a 4-stop custom *Shiur* with quiz questions and *"Find It in 3D!"* challenges via URL hash (`#shiur=...`) — no student accounts or PII allowed.
  3. Toggle **Classroom Mode** for large, projector-readable source text and external-link suppression, and print bilingual *Marei Mekomos* handouts.
  4. Switch smoothly between *Classroom* (default) and *Realistic* Avodah detail.
- **Constraints:** Cannot ask minors to create accounts; cannot wait for blocked external map requests; cannot lose 45 minutes of *Shiur* prep to an accidental refresh or click.
- **What Works Well Today:** Zero-PII local architecture (`localStorage` + `#shiur=` URL hash), dedicated `Classroom Mode` high-contrast toolbar hiding external `http` links, `teacherSheet.ts` printable bilingual *Marei Mekomos*, `Filtered Network Mode` procedural Jerusalem fallback, anti-captive-portal MIME validation in `sw.js`.
- **Top Friction Points:** `UX-032`, `UX-034`, `UX-035`, `UX-036`, `UX-037`, `UX-038`, `UX-040`, `UX-045` (Offline Pre-Cache omits all 70 `.glb` models, 15 `.mp3` Foley files, lazy JS/locale chunks, and mobile `-512.webp` textures; `ShiurStudio` draft is in-memory only with no `beforeunload` warning and silent Remix overwrite; Teacher tools split across `Explore → Play`, `Settings`, and `Passport`; `ClassroomBar` Yiddish toggle & hardcoded `"English"` label; `classroom.css` ignores `--font-hebrew`; `teacherSheet.ts` only supports `en`/`he`; unconfirmed Passport `Clear Cache`; silent chunk-load errors).
- **Success Criteria:** One-click *"Prepare Offline Classroom"* genuinely caches eras, models, audio, and locale packs for disconnected play; all Teacher tools live under one clear hub; *Shiur* drafts autosave and warn before overwrite/discard.

### P4 — Elementary Child (Ages 6–11) & Parent Co-Exploring ("Noa", 9 & "Miriam", 38)
- **Background & Context:** Uses an iPad on Friday afternoon or Chol HaMoed to explore *Pesach*, *Sukkos*, *Chanukah*, *Mishkan*, and earn Mitzvah Badges inside the *Sefer Masa'os* Learning Passport.
- **Device, Network & Language:** English or Yiddish (`en`/`yi`), tablet portrait (`768×1024`) and landscape (`1024×768`), touch (`hasTouch: true`), `low`/`medium` tier.
- **Primary Goals & Core Journeys:**
  1. Launch a **Quick Read** (`simple`, ages 6–11) hands-free **Guided Tour** with read-aloud narration and captions.
  2. Watch animated 3D Tanach/Gemara stories (*Chanah at Shiloh*, *Chanukah Menorah*, *Yom Kippur*).
  3. Play first-person/overhead role-play **Playthroughs** (*Bikkurim*, *Oleh Regel*, *Kohen Payis*) with hands-on mini-games.
  4. Track progress in the **Learning Passport** without logins or ads.
- **Constraints:** Needs clear large touch targets (`>= 44×44px`), friendly concise prose, predictable audio/narration controls, zero confusing academic jargon, and 100% privacy/safety.
- **What Works Well Today:** Dedicated `simple` (*ages 6–11*) reading-level toggle in Guided Tours, joyful gamified Playthroughs & Mitzvah Badges, 77 rich 3D stories, `Classroom` default detail on offerings, strictly local zero-PII Passport.
- **Top Friction Points:** `UX-027`, `UX-028`, `UX-029`, `UX-030`, `UX-031`, `UX-042`, `UX-048` (Story Theater shows `Voice` active while global Sound is muted; 5 uncoordinated `createNarrator()` instances with no shared rate/caption settings; silent no-voice TTS failure on devices lacking `he`/`yi`; `36px` tablet `PersonCard` buttons & `28px` mobile Playthrough controls; mobile Playthrough `aria-live="polite"` re-reading whole cards; unlocalized Passport badges in `yi`/`fr`/`ru`/`es`).
- **Success Criteria:** One unified voice/sound/caption toggle works reliably with graceful fallback notices; every tablet/phone control meets `44×44px`; Passport celebrates progress in all 6 languages.

### P5 — Chassidish / Heimish Yiddish-Speaking Learner ("Mendel", 31)
- **Background & Context:** Reads *Chabad/Lubavitch Yiddish* (`אידיש`, Kehot orthography) fluently and prefers learning in Yiddish — especially *Rambam & The Rebbe (Beis HaBechirah)*, *Ramchal (Mishkanei Elyon)*, *Parsha* links, daily *Avodah*, and animated stories.
- **Device, Network & Language:** Yiddish RTL (`yi`), portrait phone (`390×844`) and desktop (`1440×900`), `low`/`high` tier.
- **Primary Goals & Core Journeys:**
  1. Select `אידיש` on the Loader and stay in a 100% authentic, pure Yiddish RTL interface from splash screen to deep source cards.
  2. Explore *Rambam & The Rebbe* presets and *Weekly Parsha* spotlights.
  3. Hear/read stories and *Living Jerusalem* NPC cards comfortably in RTL.
- **Constraints:** Expects `yi` to be treated as a first-class RTL language (not a Hebrew fallback patch); almost no browser/OS ships a native Yiddish TTS voice, so silent fallback must be honest and non-broken.
- **What Works Well Today:** 100% coverage of all 364 core UI `messages` keys in `src/data/locales/yi.ts`, paired `:lang(he), :lang(yi)` CSS typography rules using Frank Ruhl Libre across all 8 stylesheets, `isRtlLang('yi') === true`, clean Yiddish brand title & Enter button on the Loader (confirmed on `390×844`).
- **Top Friction Points:** `UX-005`, `UX-009`, `UX-021`, `UX-024`, `UX-029`, `UX-039`, `UX-044`, `UX-053` (Loader depth/mode/license fallback to Hebrew; Kedushah overlay forces `lang="he"` and ignores `yi` translations; HUD uses raw `lang === 'he'` causing duplicate brand titles & English fallbacks; RTL logical properties paired with physical `env(safe-area-inset-left/right)`; `ClassroomBar` Yiddish toggle bug; missing `yi` voice notice in TTS; `index.html` & `manifest.webmanifest` omit Yiddish; `docs/LANGUAGE_REVIEW.md` dialect doc drift).
- **Success Criteria:** Every screen, overlay, badge, date, and fallback respects `yi` as a distinct RTL language without leaking Hebrew or English chrome; metadata publicly lists all 6 languages.

### P6 — Diaspora Multilingual Visitor ("Svetlana" `ru`, "Yael" `fr`, "Mateo" `es`)
- **Background & Context:** Jewish learners, families, and tourists across Paris, Moscow/Ashdod, Buenos Aires, Mexico City, and Montreal who rely on French (`fr`), Russian (`ru`), or Spanish (`es`) to explore the Sanctuaries, vessels, and living stories.
- **Device, Network & Language:** `ru` / `fr` / `es` (LTR), laptop (`1280×720`) and mid-range Android phone (`390×844`), `low`/`medium` tier.
- **Primary Goals & Core Journeys:**
  1. Choose `RU` / `FR` / `ES` on first load and immediately read all mode cards and navigation labels in their language with refined typography matching English.
  2. Click 3D structures, *Keilim*, and living people to read and listen to TTS explanations in their language.
  3. Browse Search/Command Palette, Kedushah Zones, and Learning Passport seamlessly.
- **Constraints:** `fr` (+18%), `es` (+15%), and `ru` (+6%) strings expand noticeably — short buttons expand up to `2.5–2.7×`; expects Cyrillic webfonts for Russian (`ru`) and matching-language TTS.
- **What Works Well Today:** 100% core UI `messages` parity (364 keys) across `fr`, `ru`, and `es`; desktop French rail labels fit cleanly without clipping (verified at `1280×720` — `Réglages`, `Explorer`, `Chitot`, `Avoda`, `Vues`, `Sources`).
- **Top Friction Points:** `UX-003`, `UX-004`, `UX-005`, `UX-009`, `UX-023`, `UX-029`, `UX-047`, `UX-048`, `UX-049` (**zero bundled Cyrillic webfonts for `ru`**; **`personCard.ts` reads English text using `fr`/`ru`/`es` TTS voices**; **Kedushah overlay renders 100% English**; Loader mode cards/depth/license stay English; `Plan du Tem...` truncated on `1280×720` minimap header; Passport catalog/badges/dates stay English; Command Palette omits localization for all 51 *Keilim*; 3 research lenses (`subterraneanXray`, `sightlinesOverlay`, `eraGhostOverlay`) & `teacherSheet` stay English; `.hud-toast` overflows horizontally on narrow phones; async locale refresh misses 7 controllers).
- **Success Criteria:** Full Cyrillic webfont parity for `ru`, zero English leaks on `kedushahOverlay` / `Loader` / `Passport` / `Research Lenses` / `Command Palette`, and TTS always matches the spoken text's actual language.

### P7 — Keyboard-Only, Low-Vision & Screen-Reader Visitor ("David", 52)
- **Background & Context:** Uses desktop keyboard navigation (`Tab`, `Shift+Tab`, arrows, `/`, `Ctrl+K`, `Esc`), OS reduced motion, Windows High Contrast / `forced-colors`, zoom (`150–200%`), or NVDA/VoiceOver due to low vision, motor impairment, or vestibular sensitivity.
- **Device, Network & Language:** Desktop `1440×900`, `en` or `he`, keyboard + AT.
- **Primary Goals & Core Journeys:**
  1. Skip directly to controls, navigate tabs/menus with arrow keys, search and jump with `/` or `Ctrl+K`.
  2. Read every label, caption, badge, and scrim at WCAG AA contrast (`>= 4.5:1` normal / `>= 3:1` large) and comfortable text sizes (`>= 12px`).
  3. Close any dialog or panel predictably with `Esc` and have focus return to the trigger.
- **Constraints:** Relies on semantic landmarks (`<h1>`, `<main>`), accurate ARIA patterns (`tablist`/`tabpanel`, `menu`/`menuitemradio`, scoped `aria-live`), focus traps inside modals, `prefers-reduced-motion`, and `forced-colors`.
- **What Works Well Today:** Strong global `:focus-visible` outline (`2px solid var(--gold)` in `base.css:61-64`), solid dark-glass contrast (`11.48–13.83:1` ivory, `7.31–8.81:1` gold), `inert` and mutual exclusion on most primary modals, root `prefers-reduced-motion` support across 5 stylesheets.
- **Top Friction Points:** `UX-008`, `UX-012`, `UX-013`, `UX-015`, `UX-016`, `UX-017`, `UX-018`, `UX-019`, `UX-020`, `UX-042`, `UX-043`, `UX-044` (loader scrim contrast `1.20–2.24:1`; `0` visible `<h1>` post-load; hidden-target & untranslated `.skip-link`; `InlineReviewer` lacks Tab focus trap; `innerHTML` focus destruction in `KeilimInspectorUi`, `/translate`, and `ShiurStudio`; dead `[data-ref="guide"]` & `.hud-more` focus fallbacks; unwired `role="tablist"` & `role="menu"` arrows; `tabindex="-1"` solar presets; over-broad `aria-live="polite"` on `.pt-card` & `.story-theater`; `219+` `<12px` CSS rules down to `8.5px`; `promo-pulse` ignores `prefers-reduced-motion`; zero `forced-colors` rules; `#sw-update-banner` overrides z-index to `70`).
- **Success Criteria:** Full WCAG 2.1 AA compliance across loader and core HUD, zero focus traps broken or focus lost to `BODY`, predictable 1-layer `Esc`, full landmark/heading structure, and `forced-colors` support.

### P8 — Standalone VR / Spatial Computing Visitor ("Chaim", 29)
- **Background & Context:** Steps inside the 1:1 scale Beis HaMikdash using Meta Quest 2/3 or Apple Vision Pro via WebXR (or downloads the standalone `app.mikdash` Quest pack). Wants to stand beside the Mizbeach, look up at the 100-*amah* Heichal, toggle *Shittos*, and play stories/playthroughs from floating spatial panels.
- **Device, Network & Language:** `en` or `he`, Meta Quest 2/3 (`low` tier, dual 6DoF controllers) or Vision Pro (controllerless gaze+pinch), WebXR.
- **Primary Goals & Core Journeys:**
  1. Enter VR cleanly with HRTF spatial audio and comfortable standing/seated/child height offsets.
  2. Browse *Commentary Presets*, toggle *Shittos* disputes, and launch *Playthroughs*, *3D Stories*, *Awe Moments*, or *Guided Tours*.
  3. Teleport smoothly across the Azarah without motion sickness or unclickable menus.
- **Constraints:** Floating canvas panel is fixed at `1024×752 px` (`PANEL_W × PANEL_H`); zero keyboard; relies on clear laser/pinch hit rects, pagination, and honest WebGL2-requirement messaging when `?renderer=webgpu` is active.
- **What Works Well Today:** Rich dual-rig support (6DoF controllers + gaze+pinch), parabolic teleport arc with wall validation, comfort vignette, height presets, dynamic `requestViewportScale` governor, auto-enabled HRTF audio, `uiConsumed` click-through guard.
- **Top Friction Points:** `UX-001`, `UX-002`, `UX-039`, `UX-044` (VR **139-dispute tab computes `rowHeight = 6`, `h = 0px` unclickable buttons**; **15-preset tab hardcodes label `(8)`, overlaps footer at `y = 726`, and paints summary text straight over buttons at `y = 492`**; **Playthroughs tab clips `shabbos_watch_lechem` and `parah_adumah_kohen` off-canvas (`y > 752`) and overlaps footer on `levi_duchan_watch`**; VR language toggle supports only `en`/`he`; Guided Tour never wired into VR; unguarded WebXR + WebGPU incompatibility).
- **Success Criteria:** Every preset, dispute, playthrough, story, awe moment, and guided tour is paginated, clearly legible, and laser/pinch-clickable inside `1024×752` with zero overlap or clipping.

### P9 — Archaeology, Architecture & 3D Researcher / Creator ("Dr.Hannah", 45)
- **Background & Context:** Biblical archaeologist, architect, museum educator, or 3D artist using *The Third Beis HaMikdash* for spatial analysis, historical-layer comparison, presentations, video capture, or downstream UE5/Unity/Godot scene integration.
- **Device, Network & Language:** `en` (occasionally `he`), desktop/ultrawide (`1440px+` to `4K`), discrete GPU, `high`/`ultra` tiers, tests `WebGPU (Beta)`.
- **Primary Goals & Core Journeys:**
  1. Compare *Built on Today's Platform* vs *Present-Day Overlay* vs *Today Only* aligned on *Even HaShtiyah*.
  2. Inspect the 7 Visual Context Lenses (*Subterranean X-Ray*, *Certainty Lens*, *Sightlines*, *Era Ghost*, *Findspot Pins*, *Horizon Compass*, *Stratigraphy*) and *Stations Journey*.
  3. Toggle `Archaeological Context` sources cleanly separated from Torah sources (`CONSTITUTION.md` Art. I §5).
  4. Export `.glb` models (including individual *Keilim*), capture clean Cinema/Hidden-HUD stills, or download modular engine packs.
- **Constraints:** Needs unambiguous epistemic labeling (Torah vs Archaeological Context vs Certainty); needs honest renderer/GPU diagnostics and reliable WebGPU fallback; dislikes buried tools.
- **What Works Well Today:** Clear epistemic Certainty Lens & separate *Archaeological Context* category (`112` indexed entries), live dual-platform comparison aligned on *Even HaShtiyah*, Cinema/Hidden HUD modes, WebGL2 + WebGPU TSL parity architecture, modular `.glb`/Unity/UE5/Godot packs, clean `render-stills`/`visual-parity` pipeline.
- **Top Friction Points:** `UX-039`, `UX-040`, `UX-041`, `UX-050`, `UX-052`, `UX-053` (confusing *Built on Today's Platform* vs *Present-Day Overlay* wording; GLB export buried in Settings + `exportKeilimGLB` has zero UI trigger inside Keilim Studio; WebGPU silent fallback with sticky `localStorage('mikdash-renderer')` & no backend summary in Settings; `webglcontextlost` permanently freezes canvas with zero UI; `sourcePicker.ts` `intersectBatch` loses `instanceId` on `>= 64` instanced crowds; `Archaeology` fragmented across 3 panels; `Stations Journey` does not close on starting a Playthrough; unlocalized Research Lenses; `MeasureRuler` / lenses absent from Command Palette).
- **Success Criteria:** Epistemic layers & platform modes are unmistakable; lenses, rulers, and exports are searchable in `/`; WebGPU failures self-recover with a clear toast; every exported asset reports success/error cleanly.

### P10 — Volunteer Community Translator & Language Reviewer ("Rivka", 33)
- **Background & Context:** Bilingual educator or community volunteer translating and reviewing `yi`, `fr`, `ru`, `es`, or `he` strings through the standalone `/translate` workbench and the in-app highlight-to-suggest `inlineReviewer.ts` overlay.
- **Device, Network & Language:** Bilingual (`en`/`he` + target language), desktop (`1280–1440px`), signed in via `/auth/me`.
- **Primary Goals & Core Journeys:**
  1. Spot an awkward phrase live in context inside the 3D app, highlight it, and submit a suggestion via `inlineReviewer.ts`.
  2. Batch-review, filter, approve, or reject strings in `/translate` while passing pure-Hebrew/Yiddish, Divine-name, and placeholder validation rules.
  3. Manage assigned languages without losing drafts or accidentally wiping batches.
- **Constraints:** Cannot lose carefully edited batch translations to an accidental `Esc`, backdrop click, or unconfirmed `Clear drafts` button; relies on keyboard efficiency over long review sessions.
- **What Works Well Today:** Contextual in-app highlight-to-suggest flow (`inlineReviewer.ts`), per-language permissions & approver sign-off in `/translate`, live linguistic validation rules (`src/review/validation.ts`), solid `--rv-muted` contrast (`5.83:1`).
- **Top Friction Points:** `UX-015`, `UX-017`, `UX-018`, `UX-035`, `UX-036` (`InlineReviewer` modal lacks Tab focus trap, discards typed text on `Esc`/backdrop without warning, and `×` dismisses the pill permanently for the session with no restore UI; `/translate` runs unconfirmed `Clear drafts` / `Reject` / `Remove reviewer` actions, drops keyboard focus on every full `innerHTML` re-render, omits `<main>` on password-change/no-lang gates, lacks skip-link & `role="tablist"` arrow keys, and strips Cyrillic webfonts for `ru` reviewers).
- **Success Criteria:** Zero accidental draft/batch loss, persistent keyboard focus during rapid filtering/reviewing, recoverable inline reviewer toggle, and full Cyrillic/Hebrew/Yiddish webfont clarity in `/translate`.

---

## Cross-Persona Design Principles

1. **Progressive Disclosure Across the Learning Arc (P1, P4 → P2, P9):** Open on an awe-inspiring, clear default (Live Avodah or curated Preset) with plain language and gentle discovery cues; place the 139 granular *Shittah* toggles, 7 Research Lenses, and engine exports one clean layer deeper and index **every** tool in `/` Command Palette.
2. **True 6-Language & Dual-RTL Parity (P2, P5, P6, P10):** Treat `en`, `he`, `yi`, `fr`, `ru`, and `es` as equal first-class languages — bundled Cyrillic webfonts for `ru`, distinct `yi` RTL handling (never silently mapped to `he`), logical-only safe-area math, zero untranslated overlays, and TTS voices that always match the spoken string's language.
3. **Classroom-Safe, Offline-First, Zero-PII (P3, P4):** Maintain strict zero-account privacy for minors, consolidate Educator tools into one hub, autosave local drafts, confirm destructive actions, and ensure one-click offline pre-caching covers **every** asset needed offline (`.glb`, `.mp3`, lazy chunks, mobile textures, and active/selected locales).
4. **Universal Accessibility & Predictable Chrome (P7, P1, P4):** Keep one clean z-index hierarchy, `>= 44×44px` touch targets across phones/tablets, `>= 12px` minimum body/label sizes, `>= 4.5:1` contrast over all 3D skies/scrims, full `prefers-reduced-motion` and `forced-colors` support, focus restoration, Modal Tab traps, and strictly single-layer `Esc` semantics.
5. **Spatial & Multi-Engine Parity (P8, P9):** Every interactive mode (*Presets*, *Disputes*, *Playthroughs*, *Stories*, *Guided Tours*) must fit comfortably with pagination and readable hit-targets inside the `1024×752` VR panel — never silently clipped or collapsed — and GPU/WebGL/WebGPU degradation must always communicate honestly to the user.
