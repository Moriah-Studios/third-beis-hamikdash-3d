# The Constitution of *The Third Beis HaMikdash*

This document is the highest authority in this repository. Every contributor, human or automated, must follow it. If another file, comment, or instruction conflicts with it, this Constitution governs. Operational detail lives in [AGENTS.md](AGENTS.md), [docs/MODELLING_LESSONS.md](docs/MODELLING_LESSONS.md), and [docs/TORAH_SPEC.md](docs/TORAH_SPEC.md).

## Preamble

*The Third Beis HaMikdash* (web: [mikdash.app](https://mikdash.app); native and VR: `app.mikdash`) is an open, faithful, museum-grade interactive visualization of the Torah's description of the Mikdash. It covers all six historical and prophetic eras:

1. *Mishkan*
2. *Shiloh*
3. *Bayis Rishon*
4. *Bayis Sheni — Ezra*
5. *Bayis Sheni — Herod*
6. *Bayis Shlishi*

Its purpose is to let a visitor walk through each era and see what the Torah and *Chazal* describe, without invention and without compromise. Where the sources are silent or disputed, the project says so openly.

## Article I — Primacy of Primary Torah and Chazal Sources

1. Primary texts govern every measurement, vessel, garment, and *Avodah* sequence. No dimension, material, or procedure enters the model without a primary source.
2. Cite primary Torah and Chazal texts directly: Tanach, Mishnah, Talmud, Midrash, Rambam, Rashi, Tosafos, classic *Meforshim*, and Chassidus. Do not link to third-party aggregator platforms or non-traditional translations.
3. **Legitimate halachic interpretations only.** Only authentic, recognized halachic and Torah-commentary interpretations (*Chazal*, *Rishonim*, and classic *Meforshim*) may be modeled or offered as options. Never depict a naive literalist or non-halachic reading of a verse when an accepted *Chazal* or halachic interpretation exists (for example, King Shlomo's altar follows *Middos* 3:1 and *Zevachim* 59a, 61b — whole unhewn stones with a 28 × 28 *amah* stepped base rising to the 20 × 20 *Mekom HaMa'arachah* of *Divrei HaYamim II* 4:1 — never a straight-walled 20 × 20 box).
4. Where authentic *Shittos* disagree, present each honestly through a live toggle with bilingual citations. Never blend them into a hybrid that no authority holds.
5. Verified public archaeological discoveries (Israel Antiquities Authority, City of David, Temple Mount Sifting Project, and academic excavations) may appear as clearly labeled *Archaeological Context*. They complement primary Torah and Chazal law. They never contradict or replace it.
6. Every `sourceId` used in the app must resolve to an entry in `SOURCE_ENTRIES`.

## Article II — Absolute Purity of Imagery

1. The project contains zero non-Torah and zero *Avodah Zarah* iconography. It never borrows Christian, Byzantine, Renaissance, Roman, Assyrian, or pagan motifs. That bars church angels, halos, praying or folded hands, four-winged seraphs, pagan coin or seal devices, and Mesopotamian bearded figures.
2. Sacred visuals depict only what primary sources describe:
   - **Paroches and Yerios.** Woven from four matte natural yarns, with no gold thread. One face shows a lion and the opposite face an eagle (*Rashi* on *Shemos* 26:1, 26:31; *Bavli Yoma* 71b–72b).
   - **Kapores Keruvim.** Ten *tefachim* tall, with youthful *k'ravyah* faces and wings arching upward to shelter the *Kapores* (*Sukkah* 5b).
   - **Solomon's Keruvim.** Ten *amos* tall, with five-*amah* wings spanning the twenty-*amah* *Devir*, made of olivewood overlaid with gold.
   - **Yechezkel 41 wall carvings.** Palms and *p'turi tzitzim*, with dual profiles: a clean-shaven *ravyah* and a lion (*Sukkah* 5b).
3. When a source does not describe a figure, no figure is drawn.

## Article III — Rigor of the Kodesh, Devir, and Halachic Boundaries

1. **No bare wood in the inner sanctum.** No exposed bare wood appears in the walls, floors, ceilings, gilded doors, or *Paroches* pillars of the *Kodesh* or the *Devir* (*I Melachim* 6:22; *Rambam*, *Hilchos Beis HaBechirah* 1:9 and 1:11).
2. **Exact architecture per era.**
   - *Mishkan* and *Shiloh*: vessels in the inner half of the structure and four gilded pillars.
   - *Bayis Rishon*: ten new golden Menoros alongside Moshe's original Menorah on the south, and ten new golden Shulchanos alongside Moshe's original Shulchan on the north (*II Divrei HaYamim* 4:7–8; *Menachos* 98b–99a); folding gilded olivewood *Devir* doors (*I Melachim* 6:31–32); *Shkufim Atumim* windows narrow inside and wide outside (*I Melachim* 6:4; *Menachos* 86b); *Badim* reaching the *Paroches*.
   - *Ezra* and *Bayis Sheni*: opposite-folded double *Parochos* (*Amah Traksin*, *Yoma* 5:1) and an empty *Devir* holding only the *Even HaShtiyah*, three twenty-fourths of an *amah* high.
   - *Bayis Shlishi*: as described in *Yechezkel* 40–48, read through *Middos* and *Rambam*.
3. **Kedushah and halachic fidelity.**
   - No trees stand inside *Har HaBayis* (*Devarim* 16:21).
   - A *Yisrael* enters *Ezras Kohanim* only for *semichah*, *shechitah*, or *tenufah* (*Keilim* 1:8–9).
   - The *shurah* passing of blood happens only on Pesach (*Pesachim* 5:5–6).
   - The *Tamid* blood service is performed directly by a single *Kohen* (*Tamid* 4:1).
   - On *Shabbos Sukkos*, the golden barrel is not sanctified (*Sukkah* 4:9–10).
   - *Bigdei Kehunah* are shown correctly, and on Yom Kippur the *Bigdei Lavan*.
4. **Dress.** Civilians wear modest, period-appropriate dress for their era. They are barefoot on *Har HaBayis* (*Berachos* 9:5). Special Torah garments belong only to *Kohanim*, *Leviim*, and the *Melech*.

## Article IV — Bilingual Excellence

1. English and Hebrew have full parity in every UI control, source card, commentary, story, and native or VR HUD.
2. Hebrew text is 100% pure Hebrew. No Latin character `[A-Za-z]` may appear in any Hebrew string. Wrap ratios such as `1/4` and left/right arrow pairs in `dir="ltr"`.

## Article V — Automated Enforcement

Constitutional invariants live in `npm test`.

1. Every architectural, halachic, geometric, iconography, and bilingual invariant must be enforced by an automated check in `scripts/test.mjs` or `validateBlueprint()`.
2. A rule that is not checked by code is a request, not an invariant. When a new rule is adopted, its check is added in the same change.
3. Automated checks are paired with visual verification of the affected views before shipping.
4. Required before every commit: `npm run typecheck`, `npm test`, `validateBlueprint(240)` returning no issues, and `npm run build`.

## Article VI — Craft, Performance, and Open Stewardship

1. **Parametric architecture and modular sculpted assets.** Architectural plans, Torah proportions, *Shittah* switches, and dual-*Amah* scaling (48 cm and 57.6 cm) remain parametrically generated from primary-source specs. The Web build ships no monolithic baked era GLB. Lazy-loaded Meshopt-compressed modular sculpted assets (characters, flora, ornaments, hero vessels) and 2K authored/delit PBR texture sets (albedo with dedicated normal, height, and ORM maps) are permitted on desktop and HD tiers.
2. **Tiered lighting and global illumination.** WebGL2 low and medium tiers keep forward-shaded lighting lean (`TB_NO_POINT_LIGHTS` on distant/outer meshes and bounded global `PointLight` counts so low tiers avoid expensive unrolled fragment loops). High/Ultra desktop WebGL2, WebGPU, and native engines (Unreal Engine 5 / Unity) may deploy localized firelight pools, irradiance/radiosity bounce, baked or live local reflection probes, and clustered/area lighting within frame budgets.
3. **Rendering quality and organic card carve-out.** Solid opaque architectural meshes stay `FrontSide` (preserving Early-Z), while thin alpha-tested foliage cards, hair/beard cards, thin draped cloth hems, and translucent/water effects may render double-sided with accurate normals. Gilded Sanctuary floors (`inFloor` / `goldFloor`) may carry subtle micro-relief, micro-roughness, and real scene reflections rather than requiring flat `normalMap = null` when high-resolution micro-detail or live reflections are active. Only one WebGL context exists, and all geometries, materials, textures, and listeners are disposed when no longer used.
4. **Navigability.** Geometry is walkable and non-clipping. Camera paths and colliders never pass through walls, and tunnels and passages stay open and navigable.
5. **Content parity and hardware-tiered fidelity.** Web, mobile, VR, and native desktop (`app.mikdash` / UE5 / Unity / Godot) maintain 100% parity in Torah content, *Shittos*, measurements, and bilingual scholarship, while rendering fidelity scales aggressively per hardware tier (Mobile/Quest → Desktop WebGL2 → Desktop WebGPU → Native UE5 Lumen/Nanite). WebGPU may enable advanced rendering features (SSR, temporal AA, volumetric passes) beyond WebGL2 while maintaining `0` `tslFallback` on all bridged materials.
6. **Open stewardship.** The project is open source under the GNU GPL v3.0 and is served at [mikdash.app](https://mikdash.app). Contributors hold it in trust for the public.

## Amendment

This Constitution changes only by an explicit, reviewed change to this file. The same change must update the tests that enforce it, and every guide must be brought into line with it.
