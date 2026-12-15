# בֵּית הַמִּקְדָּשׁ — The Beis HaMikdash in 3D (Six Sanctuaries & Cinematic Fly-Through)

[**Live App: mikdash.farbreng.org**](https://mikdash.farbreng.org) · [**Torah sources catalog**](docs/SOURCES_CATALOG.md) · [**Architectural study**](docs/TORAH_SPEC.md) · [**90-second film (MP4)**](media/third-beis-hamikdash-flythrough.mp4)

[![Dawn over Har HaBayis from the Mount of Olives, looking west across the Kidron Valley](docs/renders/01-dawn-mount-of-olives.png)](https://mikdash.farbreng.org)

At dawn the camera looks west from Har HaZeisim. The two eastern gates line up with the altar, the porch and the doors of the Heichal. On the return journey, follow the water in the opposite direction. It emerges beneath the threshold, passes **south of the altar** and flows east toward the Kidron Valley ([Yechezkel 40:23, 47:1–2](docs/SOURCES_CATALOG.md#prophetic_spring)). The valley and camera path are scenic choices.

This interactive Three.js reconstruction lets you fly, walk, or step in VR through **all six Sanctuary iterations** — from the wilderness *Mishkan* and *Mishkan Shiloh* through *Bayis Rishon*, *Bayis Sheni* (both *Binyan Olei Bavel* and Herod's renovation), and *Bayis Shlishi* (*Yechezkel* 40–48) — complete with **108 bilingual English & pure-Hebrew (RTL) Torah sources**, **7 Halachic *Shittos* toggles**, **Today's *Har HaBayis* real-photo superimposition**, and **guided *Avodah* & festival sequences**.

> **How to read the reconstruction**  
> Rambam explains in *Hilchos Beis HaBechirah* 1:4 that parts of the future House remain obscure. The model distinguishes the prophet’s measurements, precedents from earlier sanctuaries and choices made for the film. It offers no ruling about construction, entry or the order of the avodah.

## Key Capabilities

- **Six Sanctuary Iterations & Side-by-Side Comparison:** Switch live between the **Mishkan** (Wilderness Tabernacle), **Mishkan Shiloh** (stone walls beneath woven curtains, *Zevachim* 118a), **Bayis Rishon** (Solomon's Temple with *Yachin & Boaz*, *Yam Shel Shlomo* on 12 oxen, and 10 bronze *Mechonot*), **Bayis Sheni · Pre-Herod** (*Binyan Olei Bavel*, *Ezra* 6:3), **Bayis Sheni · Post-Herod** (*Maseches Middos* with *Sha'arei Chuldah*, *Kiponus*, *Tadi*, *Shushan*, *Nikanor* & twin *Pishpeshin*, *Beis HaMoked*, *Beis HaTevilah*, and Royal Stoa), and **Bayis Shlishi** (*Yechezkel* 40–48) — with a 6-column comparison matrix and 6 custom interactive minimaps with **Azarah close-up zoom**.
- **Today's *Har HaBayis* Superimposition:** Toggle **Today Only** or translucent **Overlay** mode to compare any Sanctuary directly against present-day Jerusalem using clipped Zoom-19 aerial orthophotography and real Western Wall (*Kotel*) masonry anchored to the *Even HaShtiyah* — including the Dome of the Rock, Al-Aqsa, 8 *Qanatir* arcades, Wilson's Arch, Robinson's Arch, Golden Gate, and the excavated Southern Steps with the sealed Double & Triple *Sha'arei Chuldah*.
- **Seven Halachic *Shittos* in 3D:** Compare live 3D architectural readings across *Rashi*, *Tosafos Yom Tov / Tiferes Yisrael*, *Vilna Gaon*, *Rambam*, *Radak*, *Metzudos*, and *Malbim* (including South vs. East *Kevesh*, *Kodesh HaKodashim* height, *Paroches* vs. *Amah Traksin*, *Beis HaChalifos*, and *Lishkos* layouts).
- **108 Bilingual Torah Sources (English & 100% Pure Hebrew RTL):** Click any structure, gate, vessel, or priestly figure to inspect its primary citations (*Tanach*, *Mishnah*, *Gemara*, *Rambam*, *Rashi*, *Radak*, *Metzudos*, *Malbim*, *Gra*) and filter across all 6 eras.
- **First-Person Walk Mode, Mobile UX & WebXR VR:** Walk at human eye height across every court, gatehouse, the Southern Steps & *Sha'arei Chuldah*, and up the solid 1-amah *Kevesh* side ramps onto the *Yesod* and *Sovev*; explore cleanly on phones/tablets with frosted bottom sheets and a compact 42 px Kedushah compass chip; or enter true 1:1 scale **WebXR VR** on Meta Quest, Apple Vision Pro, and PCVR headsets.
- **Guided *Avodah* & Procedural Soundscapes:** Step through the daily *Tamid*, *Yom Kippur* *Avodah*, and major Beis HaMikdash festivals with era-aware camera choreography and synthesized Web Audio.
- **Fast Loading & Graphics Scaling:** Defaults to crisp `low` quality with native MSAA (`medium`, `high`, and `ultra` selectable), lazy-loaded chunks and WebP textures, static architecture batching (`953 → 208` draw calls), lazy Kohanim LOD hydration (`118.9 → 2.1 MiB`), and 6-era portal & sub-0.35 m shadow culling.

## Click-to-Inspect Torah Source Explorer

In **Explore**, select a feature to read its Hebrew and English names, measurements where available, and the passages behind it. Browse the **108-entry Sources Encyclopedia** by category or Sanctuary era and choose **Fly to Detail** to frame a subject. A single entry can cover a whole assembly. For example, [the Menorah](docs/SOURCES_CATALOG.md#menorah) includes the three feet, branch angles, ornament counts, lamp directions, steps and tools.

The [source data](src/data/sources.ts) covers all 108 architectural, vessel, garment, gate, and historical-era entries plus all 16 film chapters. The [written catalog](docs/SOURCES_CATALOG.md) gives the primary references, including hidden contents such as the tablets inside the Ark.

## Visual gallery

| [The Ulam and the doors of the Heichal](docs/renders/04-ulam-and-heichal-vista.png) | [The Kohen Gadol in Bigdei Zahav](docs/renders/06-kohen-gadol-bigdei-zahav.png) |
|:---:|:---:|
| ![Approach to the sanctuary](docs/renders/04-ulam-and-heichal-vista.png) | ![The breastplate and golden forehead plate at the incense altar](docs/renders/06-kohen-gadol-bigdei-zahav.png) |
| **The Menorah and its attendant** | **The Aron HaBris in the Kodesh HaKodashim** |
| [![The seven lamps in the southern Heichal](docs/renders/05-menorah-and-kohen.png)](docs/renders/05-menorah-and-kohen.png) | [![Ark and Cheruvim beyond the Paroches](docs/renders/08-kodesh-hakodashim-aron-habris.png)](docs/renders/08-kodesh-hakodashim-aron-habris.png) |
| **The Azarah, Mizbeach and Kiyor** | **Twilight over Har HaBayis** |
| [![The court beside the altar and ramp](docs/renders/03-azarah-mizbeach-and-kiyor.png)](docs/renders/03-azarah-mizbeach-and-kiyor.png) | [![Aerial view of the precinct at twilight](docs/renders/10-twilight-over-har-habayis.png)](docs/renders/10-twilight-over-har-habayis.png) |

Also in the series are the [eastern gates](docs/renders/02-eastern-gates-and-outer-court.png), the [Shulchan and Lechem HaPanim](docs/renders/07-shulchan-lechem-hapanim.png) and the [spring flowing east](docs/renders/09-prophetic-spring-and-kohanim.png).

## Torah sources and architectural choices

The [Torah specification](docs/TORAH_SPEC.md) records the readings, alternatives and calculations behind the scene. The [dimension tables](src/data/dimensions.ts) carry those decisions into the builders. A citation beside an object identifies its textual basis. The artist still has to choose details such as colour, camera clearance and the position of a hand.

### From the outer wall to the Devir

**Yechezkel 40–48** supplies the framework. Chapters 40–42 describe the courts and House, 43 the altar, 44–46 the gates and service, and 47–48 the water, land and city. The six gates of the precinct are distinct from the gates of the city.

| Part of the plan | What the scene shows and why |
|---|---|
| [Mount](docs/SOURCES_CATALOG.md#har_habayis) and [wall](docs/SOURCES_CATALOG.md#outer_wall) | The 500 × 500 amah square (240 × 240 m) follows Yechezkel 45:2, Middos 2:1 and Beis HaBechirah 5:1. The reeds of Yechezkel 42:15–20 imply a larger survey. The one-reed wall is six amos high and thick (40:5, Rashi and Radak there). |
| [Outer gates](docs/SOURCES_CATALOG.md#outer_gates) | East, north and south gatehouses measure 50 × 25 amos with six guardrooms, piers, windows and palms. The seven steps at north and south are repeated east by symmetry (Yechezkel 40:6–27). Tosefos Yom Tov on Shekalim 6:3 cites *Tzuras HaBayis* §12 in his discussion of the west. |
| [Eastern doors](docs/SOURCES_CATALOG.md#east_gate_bronze_doors) | The film opens the passage for viewing. Yechezkel 44:1–3 describes closure and the Nasi’s privilege. Radak on 44:3 identifies the Nasi with Mashiach. The bronze doors borrow from Nicanor’s gates (Middos 2:3, Yoma 38a, Beis HaBechirah 5:5). |
| [Ritzpah](docs/SOURCES_CATALOG.md#outer_court_ritzpah) and [outer chambers](docs/SOURCES_CATALOG.md#outer_lishkos) | A hundred amos separate facing gates. Thirty chambers occupy the pavement, ten on each gated side in this layout (Yechezkel 40:17–19, 23, 27). Rashi and Radak on 40:17 discuss raised galleries. |
| [Corner kitchens](docs/SOURCES_CATALOG.md#corner_kitchens) and [priests’ kitchens](docs/SOURCES_CATALOG.md#priestly_kitchens) | Four 40 × 30 amah courts contain hearths for the people’s offerings (Yechezkel 46:21–24, Rashi on 46:24). The western cooking place of 46:19–20 is mirrored on both sides for the priests. |
| [Inner gates](docs/SOURCES_CATALOG.md#inner_gates) and [northern porch](docs/SOURCES_CATALOG.md#north_inner_gate_porch) | Three 50 × 25 gatehouses have eight steps each (Yechezkel 40:28–37). The north gate has a washing room, stone tables and hooks (40:38–43). |
| [Azarah](docs/SOURCES_CATALOG.md#azarah) and [duty chambers](docs/SOURCES_CATALOG.md#kohanim_chambers) | The altar stands before the House in a 100 × 100 amah court. Two rooms recall the keepers of the House and altar (Yechezkel 40:44–47). The eastern room faces west in this drawing, although 40:46 describes a north-facing room. |
| [Lishkos HaKodesh](docs/SOURCES_CATALOG.md#lishkos_hakodesh) | Three receding storeys flank a ten-amah walk. The upper galleries have no freestanding pillars (Yechezkel 42:1–14, especially 42:6). |
| [Ulam](docs/SOURCES_CATALOG.md#ulam) and [steps](docs/SOURCES_CATALOG.md#ulam_steps) | Ten half-amah risers reach a floor 4.32 m above the outer pavement. The count follows the Greek variant of Yechezkel 40:49, the 20 × 11 plan the Hebrew. Rashi on 40:49 and Middos 3:6 give twelve steps. |
| [Façade](docs/SOURCES_CATALOG.md#sanctuary_facade) and [roof](docs/SOURCES_CATALOG.md#roof_kalai_orev) | The 100 × 100 front, five stepped lintels, parapet and one-amah bird deterrents adapt Yechezkel 41:13–14, Middos 3:7, 4:6–7 and Beis HaBechirah 4:3, 8. The gold-coloured points interpret an iron fitting (Menachos 107a). |
| [Yachin and Boaz](docs/SOURCES_CATALOG.md#yachin_boaz) | Paired columns flank the entrance (Yechezkel 40:49). Bronze shafts, chain networks, lilies, pomegranates and names follow Melachim I 7:15–22 and Divrei HaYamim II 3:17. |
| [Doors](docs/SOURCES_CATALOG.md#heichal_doors), [Heichal](docs/SOURCES_CATALOG.md#heichal) and [clerestory](docs/SOURCES_CATALOG.md#clerestory_windows) | Four gilded leaves frame a 40 × 20 amah hall (Yechezkel 41:1–2, 23–25, Middos 4:1). Its 40-amah height borrows from Middos 4:6. Ten windows illustrate the outward splay of Melachim I 6:4, Menachos 86b and Vayikra Rabbah 31:7. |
| [Paroches](docs/SOURCES_CATALOG.md#paroches) and [Devir](docs/SOURCES_CATALOG.md#kodesh_hakodashim) | A two-amah partition leads into a 20-amah cube (Yechezkel 41:3–4, Melachim I 6:20). The woven panels follow Shmos 26:31–33. The film opens a central gap where Yoma 52b describes offset openings. |
| [Even HaShtiyah](docs/SOURCES_CATALOG.md#even_hashtiyah) | The rock projects three fingerbreadths, **0.06 m**, above the inner floor (Mishnah Yoma 5:2, Yoma 53b–54b). The scene centres the Ark at Y = 9.125 amos. Beis HaBechirah 4:1 places the stone in the west. |
| [Ta’im and Munach](docs/SOURCES_CATALOG.md#taim_side_chambers) | Five cells on each flank and one behind give 33 over three tiers (Yechezkel 41:5–11, Rashi and Metzudas David on 41:6). Widths grow from four to six amos beside a five-amah margin. Compare Melachim I 6:5–8 and the 38 cells of Middos 4:3–5. |
| [Gizrah](docs/SOURCES_CATALOG.md#gizrah) and [Binyan Achorai](docs/SOURCES_CATALOG.md#binyan_achorai) | A 20-amah yard separates the House from a western block measuring 80 × 100 outside and 70 × 90 inside. Compare Yechezkel 41:10–15 with Rashi, Radak and Malbim on 41:12 for alternative identifications. |
| [Prophetic spring](docs/SOURCES_CATALOG.md#prophetic_spring) | The direction follows Yechezkel 47:1–12 and Yoma 77b–78a. The ramp culvert and gate crossings are design choices, separate from the southwest altar drains (Middos 3:2–3). |

**Check the east–west section.** Starting at the eastern wall, the two gates and intervening court take 50 + 100 + 50 amos. Add 100 for the Azarah, 100 for the House, 20 for the Gizrah and 80 for the western building. The sum is exactly 500. A second strip of masonry behind that building would put the plan six amos over budget.

### Materials and colour

The [palette](src/data/dimensions.ts) records rendering targets. Historical mineral identities, dye shades, alloy recipes and exact finishes remain uncertain.

| Surface | Textual basis and rendering choice |
|---|---|
| [Marble courses](docs/SOURCES_CATALOG.md#marble_wave_wall) | Sukkah 51b and Bava Basra 4a describe Herod’s wave-like courses. Shish, Kachal and Marmora appear green-grey, blue-grey and pale. |
| [Limestone](docs/SOURCES_CATALOG.md#jerusalem_limestone) and [altar wash](docs/SOURCES_CATALOG.md#altar_whitewash_sid) | Dressed ashlar recalls Melachim I 5:31 and 6:7. Whole altar and ramp stones and the twice-yearly whitening follow Shmos 20:22, Devarim 27:5–6, Middos 3:4 and Beis HaBechirah 1:14–16. |
| [Gold relief](docs/SOURCES_CATALOG.md#pure_gold_relief) | Palms and cheruvim follow Yechezkel 41:18–20, 25. Gold overlay draws on Melachim I 6:20–35. Compare Parvayim in Divrei HaYamim II 3:6 and Yoma 44b–45a. |
| [Copper and bronze](docs/SOURCES_CATALOG.md#corinthian_bronze), [silver](docs/SOURCES_CATALOG.md#silver) | Warm bronze evokes the shining copper of Yoma 38a and Ezra 8:27. Shmos 38:8 specifies copper for the Kiyor. Silver trumpets and service pieces follow Bamidbar 10:2, Shekalim 6:4 and Tamid 3:4. |
| [Woods](docs/SOURCES_CATALOG.md#lebanon_cedar) | Cedar panelling and beams draw on Melachim I 5:20, 6:9–18 and Yechezkel 41:16. Olivewood follows Melachim I 6:23–28, and acacia follows Shmos 25:10, 23 and 30:1. |
| [Textiles](docs/SOURCES_CATALOG.md#four_sacred_dyes) | Shmos 25:4 and 26:31 combine techeiles, argaman, tolaas shani and shesh. The model uses blue, purple, scarlet and white linen. Menachos 43b relates blue to the sky. Klei HaMikdash 8:13–15 describes red argaman and sixfold shesh. |
| Water, ash, coals, flame and bread | Turquoise water, grey ash, dark coals, orange flame and brown crust are artistic colours for Yechezkel 47:1–2, Tamid 2:1–5, 6:2 and Vayikra 24:5–9. |

## Full Vessel (*Keilim*) & Priestly (*Bigdei Kehunah*) Inventory

**1 amah = 0.48 m = 6 tefachim = 24 etzbaos** under the R. Chaim Naeh convention used here. A tefach is 0.08 m and an etzba is 0.02 m. Each row gives the model’s nominal dimensions, with height last unless labelled. Small props use the design envelopes in [dimensions.ts](src/data/dimensions.ts). Fitted meshes and animated instruments can vary within the scene.

| Vessel or fitting | Amos | Metres | Detail | Sources |
|---|---:|---:|---|---|
| Aron HaBris | 2½ × 1½ × 1½ | 1.20 × 0.72 × 0.72 | Gold over acacia, gold rim, long axis north–south | [Shmos 25:10–11 · Beis HaBechirah 3:12](docs/SOURCES_CATALOG.md#aron_habris) |
| Kapores | 2½ × 1½ × ⅙ | 1.20 × 0.72 × 0.08 | One tefach thick | [Shmos 25:17 · Sukkah 5a](docs/SOURCES_CATALOG.md#aron_habris) |
| Two integral Cheruvim, each | 0.8 × 0.55 × 1.5 | 0.384 × 0.264 × 0.72 | On the cover | [Shmos 25:18–20](docs/SOURCES_CATALOG.md#aron_habris) |
| Two poles, each | 6 × 0.1 × 0.1 | 2.88 × 0.048 × 0.048 | Gold-clad, held by four rings | [Shmos 25:12–15 · Yoma 54a](docs/SOURCES_CATALOG.md#aron_habris) |
| Two Luchos, each | 1 × 1 × ½ | 0.48 × 0.48 × 0.24 | Inside the Ark | [Devarim 10:1–5 · Bava Basra 14a](docs/SOURCES_CATALOG.md#aron_habris) |
| Sefer Torah | 1.15 long × 0.3 diameter | 0.552 × 0.144 | Inside-scroll reading | [Devarim 31:26 · Bava Basra 14a–b](docs/SOURCES_CATALOG.md#aron_habris) |
| Tzintzenes HaMan | 0.6 diameter × 0.95 | 0.288 × 0.456 | Beside the stone | [Shmos 16:32–34 · Yoma 52b](docs/SOURCES_CATALOG.md#aron_habris) |
| Mateh Aharon | 3.4 long × 0.1 thick | 1.632 × 0.048 | Beside the stone | [Bamidbar 17:23–25 · Yoma 52b](docs/SOURCES_CATALOG.md#aron_habris) |
| Two great Cheruvim, each | 10 span × 10 high | 4.80 × 4.80 | Each wing extends 5 amos (2.40 m) | [Melachim I 6:23–28, 8:6–7 · Bava Basra 99a](docs/SOURCES_CATALOG.md#solomon_cheruvim) |
| Menorah | 3.9 span × 3 high | 1.872 × 1.44 | 18 tefachim to lamp seats, 7 lamps, 22 cups, 11 knops, 9 flowers | [Shmos 25:31–40 · Menachos 28b–29a · Beis HaBechirah 3:1–12](docs/SOURCES_CATALOG.md#menorah) |
| Tongs and scoop, lengths | 0.65 / 0.55 | 0.312 / 0.264 | Three-step stone and gold Kuz nearby | [Shmos 25:38 · Tamid 3:6, 9](docs/SOURCES_CATALOG.md#menorah) |
| Shulchan | 2 × 1 × 1½ | 0.96 × 0.48 × 0.72 | Frame, gold rim, rings and poles, long axis east–west | [Shmos 25:23–30 · Beis HaBechirah 1:7, 3:12](docs/SOURCES_CATALOG.md#shulchan) |
| Lechem HaPanim, each | 0.9 × 1 × ⅓ | 0.432 × 0.48 × 0.16 | Two stacks of six U-shaped loaves | [Vayikra 24:5–9 · Menachos 94b · Mishnah Menachos 11:5](docs/SOURCES_CATALOG.md#shulchan) |
| Four Senifim, each | 0.08 × 0.08 × 2.36 | 0.0384 × 0.0384 × 1.1328 | Forked supports | [Mishnah Menachos 11:6 · Beis HaBechirah 3:13](docs/SOURCES_CATALOG.md#shulchan) |
| 28 Kanim, each | 1 × 0.06 × 1/15 | 0.48 × 0.0288 × 0.032 | 3 + 3 + 3 + 3 + 2 per stack | [Beis HaBechirah 3:14–15](docs/SOURCES_CATALOG.md#shulchan) |
| Two Bazichim, each | 0.18 diameter × 0.25 | 0.0864 × 0.12 | Frankincense cups | [Vayikra 24:7 · Temidin UMusafin 5:2–3](docs/SOURCES_CATALOG.md#shulchan) |
| Mizbeach HaZahav | 1 × 1 × 2 | 0.48 × 0.48 × 0.96 | Four horns, gold rim and coals, 4 amos east of the table and lampstand | [Shmos 30:1–10 · Yoma 33b · Tamid 6:2](docs/SOURCES_CATALOG.md#mizbeach_hazahav) |
| Mizbeach HaOlah, tier widths | 32 / 30 / 28 | 15.36 / 14.40 / 13.44 | Yesod, Sovev, hearth deck | [Yechezkel 43:13–17 · Middos 3:1](docs/SOURCES_CATALOG.md#mizbeach_haolah) |
| Hearth and horn tops above court | 8⅚ / 9⅔ | 4.24 / 4.64 | 53 and 58 tefachim, respectively | [Beis HaBechirah 2:6–8](docs/SOURCES_CATALOG.md#mizbeach_haolah) |
| Four Karnos, each | 1 × 1 × ⅚ | 0.48 × 0.48 × 0.40 | Hollow horns | [Beis HaBechirah 2:8](docs/SOURCES_CATALOG.md#mizbeach_haolah) |
| Tapuach | 5 × 5 × 1.8 | 2.40 × 2.40 × 0.864 | Ash mound between three fires | [Tamid 2:2 · Yoma 45a](docs/SOURCES_CATALOG.md#mizbeach_haolah) |
| Kevesh | 32 × 16 | 15.36 × 7.68 | Horizontal projection of the southern ramp | [Shmos 20:23 · Middos 3:3 · Beis HaBechirah 2:13–14](docs/SOURCES_CATALOG.md#kevesh) |
| Kiyor | 4 diameter × 2 | 1.92 × 0.96 | Bronze basin with twelve spouts | [Shmos 30:18–21 · Mishnah Yoma 3:10 · Yoma 37a](docs/SOURCES_CATALOG.md#kiyor) |
| Kano | 3 diameter × 1 | 1.44 × 0.48 | Basin stand | [Shmos 38:8](docs/SOURCES_CATALOG.md#kiyor) |
| Muchni | 3.5 diameter × 0.5 thick | 1.68 × 0.24 | Wheel beside the basin | [Yoma 37a · Beis HaBechirah 3:18](docs/SOURCES_CATALOG.md#kiyor) |
| Ulam and ramp tables, each | 2 × 1 × 1½ | 0.96 × 0.48 × 0.72 | Marble and gold for bread, marble and silver by the ramp | [Shekalim 6:4 · Mishnah Menachos 11:7](docs/SOURCES_CATALOG.md#ulam_tables) |
| Golden vine | 13 × 0.8 × 3 | 6.24 × 0.384 × 1.44 | Above the Heichal doorway | [Middos 3:8 · Chullin 90b](docs/SOURCES_CATALOG.md#golden_vine) |
| Eight north gate tables, each | 1½ × 1½ × 1 | 0.72 × 0.72 × 0.48 | Repeated stone module of 40:42 | [Yechezkel 40:38–43](docs/SOURCES_CATALOG.md#north_inner_gate_porch) |
| Eight northern marble tables, each | 2 × 1½ × 1½ | 0.96 × 0.72 × 0.72 | Separate from the gate tables | [Shekalim 6:4 · Beis HaBechirah 5:14](docs/SOURCES_CATALOG.md#beis_hamitbachayim) |
| 24 rings / 8 posts, heights | 0.15 / 4 | 0.072 / 1.92 | Four rows of six rings, cedar-capped posts with three hook levels | [Middos 3:5 · Tamid 3:5](docs/SOURCES_CATALOG.md#beis_hamitbachayim) |
| Two Mizrakim, each | 0.75 diameter × 0.4 | 0.36 × 0.192 | Silver bowls | [Mishnah Pesachim 5:5 · Tamid 3:4](docs/SOURCES_CATALOG.md#service_vessels_93) |
| Magrefah | 2 × 1 × 0.6 | 0.96 × 0.48 × 0.288 | Its historical form is uncertain | [Tamid 5:6 · Arachin 10b–11a](docs/SOURCES_CATALOG.md#magrefah) |
| Duchan, each wing | 14 × 6 × 1½ | 6.72 × 2.88 × 0.72 | The two platforms leave the middle aisle clear | [Middos 2:6 · Klei HaMikdash 3:3](docs/SOURCES_CATALOG.md#duchan) |
| Six Kinoros / two Nevalim, nominal heights | 1.8 / 2.2 | 0.864 / 1.056 | Held by Levi’im at the Duchan | [Divrei HaYamim I 15:16–22 · Klei HaMikdash 3:4](docs/SOURCES_CATALOG.md#musical_instruments) |
| Two Chatzotzros, each | 2 long × 0.35 wide | 0.96 × 0.168 | Silver trumpets held by Kohanim | [Bamidbar 10:2, 8–10 · Tamid 7:3](docs/SOURCES_CATALOG.md#avodah_chatzotzros) |

**How the fittings relate to their sources**

- The [Ark and both pairs of Cheruvim](docs/SOURCES_CATALOG.md#aron_habris) appear together as a teaching composite. Yoma 52b and Beis HaBechirah 4:1 describe concealment.
- The [Menorah](docs/SOURCES_CATALOG.md#menorah) has three feet and six straight branches following the drawing tradition of Rambam’s *Peirush HaMishnayos*, Menachos 3:7. The centre lamp faces west (Beis HaBechirah 3:2, 8, 12). The bread’s flat measure is ten by five tefachim before folding (Temidin UMusafin 5:9).
- The [incense altar](docs/SOURCES_CATALOG.md#mizbeach_hazahav) follows Shmos 30:1–10. Yechezkel 41:22 describes a larger wooden object. The four-amah offset here is a layout choice.
- The [outer altar](docs/SOURCES_CATALOG.md#mizbeach_haolah) uses whole-amah widths from Middos 3:1 and verticals from Beis HaBechirah 2:6–10. Rambam’s upper widths add two and four tefachim respectively. His account gives the scarlet line, partial Yesod and southwest drains (2:9–12). The [side ramps and western Ravuvah](docs/SOURCES_CATALOG.md#kevesh) follow Middos 3:3, Zevachim 62b and Beis HaBechirah 2:14.
- [Tamid 3:4](docs/SOURCES_CATALOG.md#service_vessels_93) counts 93 gold and silver vessels. The display assigns 88 to the rack and five to the silver table, including two scoops and a smaller gold bowl. The two [resting shofaros](docs/SOURCES_CATALOG.md#musical_instruments) recall Mishnah Rosh Hashanah 3:3–4 separately.

### Priestly garments

The [station list](src/data/dimensions.ts) has 25 ordinary Kohanim, one Kohen Gadol and ten Levi’im. The [figure builder](src/builders/kohanim.ts) fits visible clothes to each figure. Breeches are recorded in the wardrobe beneath the tunics. Faces, hair, pleats and the Levites’ costumes are illustrative.

| Wearer or garment | Detail and source |
|---|---|
| [Kohen Hedyot](docs/SOURCES_CATALOG.md#kohen_hedyot) | Kesones, Michnasayim, Migbaas and embroidered Avnet (Shmos 28:40–43, 39:27–29, Klei HaMikdash 8:1, 16–19). Bare feet touch the pavement (Zevachim 24a). |
| [Kohen Gadol](docs/SOURCES_CATALOG.md#kohen_gadol) | The patterned Kesones, Michnasayim, Mitznefes and Avnet accompany the four additional garments below (Shmos 28:2–5, 39–43, Yoma 71b–72a, Klei HaMikdash 8:1–3). Vayikra 16:4 describes the separate white garments. |
| [Me’il](docs/SOURCES_CATALOG.md#meil) | Blue robe with 36 bells and 36 three-colour pomegranates (Shmos 28:31–35, 39:22–26). Zevachim 88b records 36 or 72 bells. Klei HaMikdash 9:3–4 gives 72 bells, 36 per side. |
| [Ephod](docs/SOURCES_CATALOG.md#ephod) | Woven gold threads and two shoham shoulder stones with six names each (Shmos 28:6–14, 39:2–7, Klei HaMikdash 9:5, 9–11). |
| [Choshen Mishpat](docs/SOURCES_CATALOG.md#choshen_mishpat) | A folded half-amah square (0.24 × 0.24 m), gold settings, chains, rings and blue ties (Shmos 28:15–30, Klei HaMikdash 9:6–8). |
| [Tzitz](docs/SOURCES_CATALOG.md#tzitz) | The forehead plate is two fingerbreadths wide (0.04 m), with blue ties and the abbreviated one-line inscription קודש לה׳ (Shmos 28:36–38, Shabbos 63b, Klei HaMikdash 9:1–2). |

The [twelve stones](docs/SOURCES_CATALOG.md#choshen_mishpat) follow Shmos 28:17–21. Tribe pairings follow Shmos Rabbah 38:9 and Rabbeinu Bachya on Shmos 28:15. The catalog gives Hebrew names and tentative English mineral identifications.

| Row | First | Second | Third |
|---|---|---|---|
| Shmos 28:17 | Odem · Reuven | Pitdah · Shimon | Bareket · Levi |
| Shmos 28:18 | Nofech · Yehudah | Sapir · Yissachar | Yahalom · Zevulun |
| Shmos 28:19 | Leshem · Dan | Shevo · Naftali | Achlamah · Gad |
| Shmos 28:20 | Tarshish · Asher | Shoham · Yosef | Yashfeh · Binyamin |

### Avodah and the 36 figures

The scene combines different times of day and week. During the incense offering the others withdraw (Tamid 6:3, Temidin UMusafin 3:3). No figure passes through the Paroches.

| Station | Action and source |
|---|---|
| [Incense](docs/SOURCES_CATALOG.md#avodah_ketores) | The Kohen Gadol holds a pan at the golden altar. The pose combines the coal and incense stages of the twice-daily service (Shmos 30:7–8, Tamid 6:2–3, Kerisos 6a, Temidin UMusafin 3:1–9). |
| [Lamps](docs/SOURCES_CATALOG.md#avodah_menorah) | One attendant reaches with tongs and holds an oil jug (Shmos 27:20–21, Tamid 3:9, 6:1, Temidin UMusafin 3:10–12). |
| [Bread](docs/SOURCES_CATALOG.md#avodah_shulchan) | One attendant with a frankincense cup represents the Shabbos exchange teams (Vayikra 24:5–9, Mishnah Menachos 11:7, Temidin UMusafin 5:1–6). |
| [Fires](docs/SOURCES_CATALOG.md#avodah_mizbeach) | Three priests handle billets and a rake around the main fire, incense coals and reserve fire (Vayikra 6:5–6, Bamidbar 28:3–8, Tamid 2:1–5, Temidin UMusafin 2:1–9). The vertical smoke draws on Avos 5:5 and Yoma 21b. |
| [Ramp](docs/SOURCES_CATALOG.md#avodah_ramp) | Four priests ascend, two carrying bowls (Middos 3:3, Tamid 5:5, 7:3). Their spacing and props are illustrative. |
| [Basin](docs/SOURCES_CATALOG.md#avodah_kiyor) | Two bend to wash both sides together, right hand over right foot and left over left (Shmos 30:19–21, Zevachim 19b, Bi’as HaMikdash 5:16). |
| [Bowl carriers](docs/SOURCES_CATALOG.md#avodah_mizrak) | Eight carry Mizrakim near the gate, tables and court, borrowing from Shmos 27:3 and Mishnah Pesachim 5:5–6. |
| [Blessing](docs/SOURCES_CATALOG.md#avodah_birchas_kohanim) | Two raise their hands above their heads on the Ulam steps (Bamidbar 6:22–27, Tamid 7:2, Sotah 38a, Tefillah UNesias Kapayim 14:9, 14). |
| [Trumpets](docs/SOURCES_CATALOG.md#avodah_chatzotzros) | Two Kohanim signal the libation (Bamidbar 10:8–10, Tamid 7:3, Sukkah 53b). |
| [Levi’im](docs/SOURCES_CATALOG.md#leviim_choir) | Eight string players illustrate accompaniment on the Duchan. The full choir is larger (Arachin 11a, Tamid 7:3–4, Klei HaMikdash 3:2–5). |
| [Watch](docs/SOURCES_CATALOG.md#avodah_guards) | Two priests and two Levites illustrate guard duties. The night watch has three priestly and 21 Levitical posts (Middos 1:1, Tamid 1:1, Beis HaBechirah 8:1–5). |

## Interactive Controls & Keyboard Shortcuts

| Control | Action |
|---|---|
| **Space** | Play or pause the film when the scene has focus |
| **← / →** | Seek back or ahead five seconds |
| **C** | Switch between Film and Explore |
| **I** / **Esc** | Open or toggle the Inspector in full HUD / close it |
| **H** | Cycle through full controls, cinema captions and a hidden HUD |
| **W / S**, **A / D** | Fly forward or back and strafe left or right |
| **Q / E**, **Shift** | Descend or rise. Hold Shift for triple speed |
| **Inspector** | Select one of 18 points of interest to fly to its viewpoint and read its sources |
| **Lighting** | Choose Morning Tamid, Midday, Afternoon Tamid or Twilight. Film light (auto) follows the timeline |
| **Export .glb** | Download the architecture, vessels and figures as binary glTF in metres, Y up. The sky, terrain, particles and shader effects are omitted |

Try [the Menorah at 53 seconds](https://mikdash.farbreng.org/?t=53&autoplay=0). Press **I** and choose the table of showbread to compare the two sides of the sanctuary.

## Quick Start & Rendering Commands

Use Node.js 22.18 or later in the 22.x line, or Node.js 24+, and a browser with WebGL 2. From the repository root, install the dependencies and launch Vite.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. The renderers use the production build, so rebuild after changing the scene. They start and stop their own loopback HTTP server. A running dev server is unnecessary.

```sh
npm run build
npm run preview
```

### Render the gallery and export the model

The project includes `ffmpeg-static`. For capture, install Playwright locally and its matching Chromium browser. The renderers also recognize the existing mise Playwright installation on the production workstation.

```sh
npm install --no-save playwright
npx playwright install chromium
node scripts/render-stills.mjs
```

The default set contains ten 1920 × 1080 PNGs in `docs/renders/`. Eight are timed film views. Two use fixed cameras with the HUD hidden. To generate the same set and a model for local viewers or a release, run the following command.

```sh
node scripts/render-stills.mjs --width 1920 --height 1080 --export-glb
```

Copy `dist/third-beis-hamikdash.glb` to its release destination before rebuilding. Vite clears `dist/` on the next build.

### Render the film

```sh
node scripts/render-video.mjs
```

The default is a 90-second, **2,160-frame** film at 1280 × 720 and 24 fps. Four Chromium workers render disjoint frame ranges with SwiftShader. The [viewer API](src/main.ts) exposes a readiness promise, a clock in seconds and a fixed-camera interface in **metres**. For each video frame the renderer calls `seek(index / fps)` and `renderFrame()` before taking a quality-95 JPEG.

The result is [media/third-beis-hamikdash-flythrough.mp4](media/third-beis-hamikdash-flythrough.mp4), encoded as H.264 at CRF 18 with fast start. The original stereo score uses layered plucked tones over a D pedal, wind in the courts and longer echoes inside the House. Its Hijaz-inspired melody is a contemporary composition. The renderer generates a 48 kHz WAV locally, targets −18 LUFS and encodes AAC at 192 kb/s.

```sh
# Check the first two seconds with one worker and no audio
node scripts/render-video.mjs --duration 2 --workers 1 --no-audio --out out/preview.mp4

# Render a full HD master without captions
node scripts/render-video.mjs --width 1920 --height 1080 --fps 30 --hud hidden --out out/master.mp4

# Continue an interrupted default render with fewer workers
node scripts/render-video.mjs --resume --workers 2
```

| Option | Behaviour |
|---|---|
| `--width`, `--height`, `--fps` | Use even pixel dimensions for video and a positive integer frame rate |
| `--duration` | Capture the opening seconds at the original speed. Defaults to the viewer’s full duration |
| `--workers` | Lower this if Chromium runs short of memory. Each worker loads the scene once |
| `--hud` | `cinema` for titles and captions, `hidden` for clean footage, `full` for controls |
| `--out` | Choose the MP4 path. The renderer creates parent directories |
| `--with-audio` / `--no-audio` | Include the synthesized score by default or produce a silent film |
| `--keep-frames` | Retain the working directory under `frames/` after successful encoding |
| `--resume` | Reuse completed JPEGs and retain the working directory. Repeat the same build, dimensions, frame rate, duration, HUD and output path. Worker count and audio may change |

Failed renders leave their frames in place. An ordinary successful run removes its working directory. Keep the build unchanged while capturing and run one job per output path at a time.

### Publish

The live site is hosted on **Cloudflare Workers** at **[https://mikdash.farbreng.org](https://mikdash.farbreng.org)** using [wrangler.jsonc](wrangler.jsonc) and [worker/index.ts](worker/index.ts) (which serves the Vite static bundle in `dist/` and handles the `/api/feedback` endpoint). Every push to `main` triggers an automatic Cloudflare Workers build (`npm run build`). A GitHub Pages mirror workflow is also defined in [deploy-pages.yml](.github/workflows/deploy-pages.yml).

Generate the README media separately. Git ignores the scratch folders `renders/`, `frames/` and `out/` at the top of the repository. It does not ignore `docs/renders/`, so add the gallery with `git add docs/renders`. The MP4 link expects the movie at its repository path. If publishing a large master as a release asset, update that link to the release URL.
