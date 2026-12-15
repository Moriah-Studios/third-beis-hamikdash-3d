# Torah sources for the Third Beis HaMikdash

[Explore the model](https://shliachtx.github.io/third-beis-hamikdash-3d/) · [README](../README.md) · [Plan and sections](TORAH_SPEC.md) · [Explorer data](../src/data/sources.ts)

Follow the approach through the gates, then compare the fittings, clothes and actions at each station. Each citation explains what the passage contributes. Links open at the first verse, mishnah, halachah or folio named. The Greek step count and Rambam’s Menorah drawing link to discussions of the readings.

**How to weigh the evidence.** [Rambam, Hilchos Beis HaBechirah 1:4](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.1.4) explains why details of the future House remain uncertain. Yechezkel supplies the vision. The Mishkan, Solomon’s House and the Second Temple supply precedents from different periods. A source for an object does not by itself establish its future appearance or location. These studies give no ruling on construction, access or service.

**Reading the measurements.** The [blueprint](../src/data/dimensions.ts) uses 0.48 m per amah, six tefachim per amah and four etzbaos per tefach. East is +X, north is −Z and up is +Y. The origin is below the outer altar at pavement level. Dimensions refer to the design envelope unless a source explicitly supplies them. Art includes the particular textures, hues, ornament spacing, lighting, terrain, faces, movement and camera path.

**Checking the scene.** The [architecture](../src/builders/templeArchitecture.ts), [vessels](../src/builders/sacredVessels.ts) and [figures](../src/builders/kohanim.ts) determine what appears. For example, the current stone datum in the blueprint is three fingerbreadths, or 6 cm. The Ark starts at 9.125 amos (4.38 m) above the outer pavement.

## Find a detail

**[Architecture](#architecture)** · 30 entries

[Har HaBayis](#har_habayis) · [Perimeter wall](#outer_wall) · [Outer gates](#outer_gates) · [Bronze doors of the eastern gates](#east_gate_bronze_doors) · [Outer court and Ritzpah](#outer_court_ritzpah) · [Thirty outer chambers](#outer_lishkos) · [Four corner cooking courts](#corner_kitchens) · [Inner gates and eight steps](#inner_gates) · [Northern gate](#north_inner_gate_porch) · [Azarah](#azarah) · [Priests’ duty chambers](#kohanim_chambers) · [Sacred chambers and galleries](#lishkos_hakodesh) · [Priestly cooking houses](#priestly_kitchens) · [Duchan](#duchan) · [Ascent to the Ulam](#ulam_steps) · [Sanctuary façade and five lintels](#sanctuary_facade) · [Yachin and Boaz](#yachin_boaz) · [Gefen Shel Zahav](#golden_vine) · [Ma’akeh and Kal’ei Orev](#roof_kalai_orev) · [Ulam](#ulam) · [Folding doors of the Heichal](#heichal_doors) · [Heichal](#heichal) · [High, outward-splayed windows](#clerestory_windows) · [Paroches](#paroches) · [Kodesh HaKodashim](#kodesh_hakodashim) · [Even HaShtiyah](#even_hashtiyah) · [Ta’im](#taim_side_chambers) · [Gizrah](#gizrah) · [Binyan Achorai](#binyan_achorai) · [Water from the threshold](#prophetic_spring)

**[Materials and colours](#materials)** · 8 entries

[Wave-like marble courses](#marble_wave_wall) · [Dressed limestone masonry](#jerusalem_limestone) · [Gold covering and carved relief](#pure_gold_relief) · [Burnished copper and bronze](#corinthian_bronze) · [Lebanon cedar and other woods](#lebanon_cedar) · [Whole stones and lime wash](#altar_whitewash_sid) · [Three coloured yarns and fine linen](#four_sacred_dyes) · [Silver fittings and instruments](#silver)

**[Sacred vessels](#vessels)** · 13 entries

[Aron HaBris](#aron_habris) · [Solomon’s great Cheruvim](#solomon_cheruvim) · [Menorah](#menorah) · [Shulchan and Lechem HaPanim](#shulchan) · [Mizbeach HaZahav](#mizbeach_hazahav) · [Mizbeach HaOlah](#mizbeach_haolah) · [Kevesh](#kevesh) · [Kiyor and Kano](#kiyor) · [Beis HaMitbachayim](#beis_hamitbachayim) · [Bread tables of the Ulam](#ulam_tables) · [The 93 daily service vessels](#service_vessels_93) · [Magrefah](#magrefah) · [Kinor, Nevel, Shofar and trumpets](#musical_instruments)

**[People and garments](#garments)** · 7 entries

[Kohen Gadol](#kohen_gadol) · [Choshen Mishpat](#choshen_mishpat) · [Ephod and shoulder stones](#ephod) · [Tzitz](#tzitz) · [Me’il](#meil) · [Kohen Hedyot](#kohen_hedyot) · [Levi’im](#leviim_choir)

**[Avodah](#avodah)** · 10 entries

[Ketores](#avodah_ketores) · [Hatavas HaNeiros](#avodah_menorah) · [Shabbos](#avodah_shulchan) · [Three fires and the daily Tamid](#avodah_mizbeach) · [Ascending the ramp](#avodah_ramp) · [Carrying the Mizrak](#avodah_mizrak) · [Kiddush Yadayim VeRaglayim](#avodah_kiyor) · [Birchas Kohanim](#avodah_birchas_kohanim) · [Chatzotzros](#avodah_chatzotzros) · [Shomrei HaMikdash](#avodah_guards)

[Film chapter references](#film)

<a id="architecture"></a>

## Architecture · מבנה הבית

<a id="har_habayis"></a>

### Har HaBayis · Temple Mount · הר הבית

The walled square frames the whole complex. Follow the east–west line through both gates to the altar and the House.

**500 × 500 amos · 240 × 240 m**

- [Yechezkel 42:15–20](https://www.sefaria.org/Ezekiel.42.15) — The four-sided survey separates sacred and common space. The repeated reed unit complicates the scale.
- [Yechezkel 45:2](https://www.sefaria.org/Ezekiel.45.2) — Assigns a square of five hundred per side with a surrounding open strip.
- [Mishnah Middos 2:1](https://www.sefaria.org/Mishnah_Middot.2.1) — Gives the Temple Mount as five hundred amos square.
- [Rambam, Hilchos Beis HaBechirah 5:1](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.5.1) — Records the square, its wall and the underlying vaults of the earlier Mount.

**Reading used here.** The scene takes 500 amos from the earlier plan. A literal 500 reeds would span 3,000 standard amos here. The open strip and subsurface vaults are outside the modeled survey.

<a id="outer_wall"></a>

### Perimeter wall · החומה החיצונה

One measuring reed sets both thickness and height above the outer pavement.

**6 thick × 6 high amos · 2.88 × 2.88 m**

- [Yechezkel 40:5](https://www.sefaria.org/Ezekiel.40.5) — Defines the measuring reed and the two one-reed dimensions.
- [Rashi on Yechezkel 40:5](https://www.sefaria.org/Rashi_on_Ezekiel.40.5) — Reads the breadth as wall thickness and the unit as six handbreadths per amah.
- [Radak on Yechezkel 40:5](https://www.sefaria.org/Radak_on_Ezekiel.40.5) — Explains the low wall surrounding the Mount.

**Reading used here.** Retaining courses below pavement, buttresses, corner towers, capstones and battlements complete the rendered silhouette.

<a id="outer_gates"></a>

### Outer gates · east, north and south · שערי החצר החיצונה

The three gatehouses have seven approach steps, a central passage and three guardrooms on each flank.

**Each 50 × 25 amos · 24 × 12 m**

- [Yechezkel 40:6–16](https://www.sefaria.org/Ezekiel.40.6) — Surveys the eastern gate from threshold to vestibule.
- [Yechezkel 40:20–27](https://www.sefaria.org/Ezekiel.40.20) — Repeats the plan north and south and counts seven steps at each.
- [Tosefos Yom Tov on Mishnah Shekalim 6:3](https://www.sefaria.org/Tosafot_Yom_Tov_on_Mishnah_Shekalim.6.3) — Discusses the gate plan and cites Tzuras HaBayis §12 in the discussion of the west.

| Detail | Text and application |
|---|---|
| **Ta’im · six guardrooms per gate**<br>6 × 6 amos · 2.88 × 2.88 m | [Yechezkel 40:7, 10–12](https://www.sefaria.org/Ezekiel.40.7) — Three on either side, a reed square, with five amos between cells. |
| **Eilim, timorim and windows** | [Yechezkel 40:16, 21–22, 26](https://www.sefaria.org/Ezekiel.40.16) — Pier faces bear palms. Narrow windows open in the gate complex. |
| **Passage and roof**<br>10 × 20 amos · 4.8 × 9.6 m | [Yechezkel 40:11–15](https://www.sefaria.org/Ezekiel.40.11) — The entrance is ten amos wide. The model leaves the sixty-amah reading of v. 14 unresolved.<br>[Mishnah Middos 2:3](https://www.sefaria.org/Mishnah_Middot.2.3) — Supplies the common twenty-amah opening height as precedent. |
| **Closed eastern gate and the Nasi** | [Yechezkel 44:1–3](https://www.sefaria.org/Ezekiel.44.1) — The gate remains shut after divine entry. The prince may sit and eat there, approaching and returning by the porch.<br>[Radak on Yechezkel 44:3](https://www.sefaria.org/Radak_on_Ezekiel.44.3) — Identifies the prince as the future messianic king.<br>[Rashi on Yechezkel 44:3](https://www.sefaria.org/Rashi_on_Ezekiel.44.3) — Discusses a side entrance and records a High Priest reading of Nasi. |

**Reading used here.** Seven steps at the east are inferred by symmetry. The camera passes through an open cutaway. Arches, rosettes, blind niches, coffered roofs and the 25-amah roof envelope are design choices.

<a id="east_gate_bronze_doors"></a>

### Bronze doors of the eastern gates · דלתות נחושת

Bronze leaves with bosses and ring pulls stand open along both eastern passages. The north and south leaves have a gold finish.

- [Mishnah Middos 2:3](https://www.sefaria.org/Mishnah_Middot.2.3) — Singles out the doors of Nicanor when recounting the gilding of gates.
- [Bavli Yoma 38a](https://www.sefaria.org/Yoma.38a) — Relates the voyage from Alexandria and traditions about the exceptional lustre of the copper.
- [Rambam, Hilchos Beis HaBechirah 5:4–5](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.5.4) — Identifies the earlier eastern court gate and its copper exception.

**Reading used here.** Nicanor supplies a Second Temple precedent. Extending its finish to both east gates is a visual analogy.

<a id="outer_court_ritzpah"></a>

### Outer court and Ritzpah · החצר החיצונה והרצפה

Stone paving spans the space between aligned gates. A slightly raised perimeter pavement carries the chambers.

**Between gate faces 100 amos · 48 m**

- [Yechezkel 40:17–19](https://www.sefaria.org/Ezekiel.40.17) — Describes the lower pavement beside the gatehouses and the hundred-amah interval.
- [Yechezkel 40:23, 27](https://www.sefaria.org/Ezekiel.40.23) — Measures between facing gates on the north, east and south.
- [Rambam, Hilchos Beis HaBechirah 1:10](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.1.10) — Provides a precedent for a stone-paved court.

**Reading used here.** The 0.1-amah rise (4.8 cm), blue-grey borders and crossbands guide the eye along the approaches.

<a id="outer_lishkos"></a>

### Thirty outer chambers · שלשים לשכות

Five porticoes on either side of each outer gate give ten chambers per gated side.

**Each plot 28 × 26 amos · 13.44 × 12.48 m**

- [Yechezkel 40:17–18](https://www.sefaria.org/Ezekiel.40.17) — Counts thirty chambers on the pavement beside the gates.
- [Rashi on Yechezkel 40:17](https://www.sefaria.org/Rashi_on_Ezekiel.40.17) — Understands the Ritzpah as a raised gallery carrying the chambers.
- [Radak on Yechezkel 40:17](https://www.sefaria.org/Radak_on_Ezekiel.40.17) — Considers both ground paving and an upper gallery on columns.

**Reading used here.** The scene uses a low paved strip. Plots, six-column fronts, cedar porch beams, door bays and roof trim are a reconstruction.

<a id="corner_kitchens"></a>

### Four corner cooking courts · חצרות קטורות

Each corner encloses an open cooking yard. Look for hearth recesses beneath the benches and vessels above.

**Each 40 × 30 amos · 19.2 × 14.4 m**

- [Yechezkel 46:21–24](https://www.sefaria.org/Ezekiel.46.21) — Measures four equal enclosures with cooking places for the offerings of the people.
- [Rashi on Yechezkel 46:24](https://www.sefaria.org/Rashi_on_Ezekiel.46.24) — Identifies portions of shelamim that may leave the inner court.
- [Vayikra 7:11–17](https://www.sefaria.org/Leviticus.7.11) — Provides the shelamim context for meals from offerings of lesser sanctity.

**Reading used here.** The pot shapes, occupancy, arched entrances and orientation of the long side are illustrative.

<a id="inner_gates"></a>

### Inner gates and eight steps · שערי החצר הפנימית

Eight half-amah risers ascend from the pavement to each inner gate. The vestibules face the outer court.

**50 × 25 amos · 24 × 12 m each. Rise 4 amos · 1.92 m**

- [Yechezkel 40:28–31](https://www.sefaria.org/Ezekiel.40.28) — Measures the southern gate, cells, windows, palm piers and eight steps.
- [Yechezkel 40:32–37](https://www.sefaria.org/Ezekiel.40.32) — Repeats the measures and eight-step ascent on the east and north.
- [Mishnah Middos 2:3](https://www.sefaria.org/Mishnah_Middot.2.3) — Gives the half-amah rise used here as a precedent.

**Reading used here.** One-amah treads and the solid lower storey are choices. The east passage accommodates the spring.

<a id="north_inner_gate_porch"></a>

### Northern gate · washing and tables · אולם השער הצפוני

Two groups of four stone tables line the northern passage, separate from the marble tables near the altar.

**Table module 1½ × 1½ × 1 amos · 0.72 × 0.72 × 0.48 m**

- [Yechezkel 40:38–41](https://www.sefaria.org/Ezekiel.40.38) — Locates a washing chamber and counts four tables in the vestibule and four outside it.
- [Yechezkel 40:42–43](https://www.sefaria.org/Ezekiel.40.42) — Measures four hewn tables for implements and describes handbreadth fittings.

| Detail | Text and application |
|---|---|
| **Washing room** | [Yechezkel 40:38](https://www.sefaria.org/Ezekiel.40.38) — The olah is rinsed here. Its room is staged east of the northern passage. |
| **Eight hooks and rails**<br>Hook length ⅙ amah · 0.08 m | [Yechezkel 40:43](https://www.sefaria.org/Ezekiel.40.43) — The model interprets shefatayim as hooks and repeats four per wall. |

**Reading used here.** The builder groups all eight along the covered passage and repeats the four-table module. The relation of the two counts remains open.

<a id="azarah"></a>

### Azarah · inner court · העזרה

The square court places the altar before the House. Its centre at pavement level directly below the altar defines the scene origin.

**100 × 100 amos · 48 × 48 m**

- [Yechezkel 40:47](https://www.sefaria.org/Ezekiel.40.47) — Gives the square and places the altar before the House.
- [Rambam, Hilchos Beis HaBechirah 5:12–15](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.5.12) — Records the earlier 187 × 135 court and the service areas north of its altar.

**Reading used here.** The scene adopts the prophetic square. The centred altar, arcaded enclosure, palm panels, battlements and inlaid paving bands complete this plan.

<a id="kohanim_chambers"></a>

### Priests’ duty chambers · לשכות הכהנים

Two rooms beside the north and east gates recall the separate responsibilities for the House and the altar.

**Each plot 24 × 9 amos · 11.52 × 4.32 m**

- [Yechezkel 40:44–45](https://www.sefaria.org/Ezekiel.40.44) — Names the south-facing chamber for the keepers of the House, shomrei mishmeres habayis.
- [Yechezkel 40:46](https://www.sefaria.org/Ezekiel.40.46) — Names the north-facing room for the sons of Tzadok who keep the altar charge, shomrei mishmeres hamizbeach.

**Reading used here.** The east block faces west into the square in this layout. This departs from the north-facing description. The vessel rack is staged beside the northern room.

<a id="lishkos_hakodesh"></a>

### Sacred chambers and galleries · לשכות הקודש

Three storeys step back beside a ten-amah walk on both sides of the House. The upper galleries have no freestanding columns.

**Each plot 100 × 50 amos · 48 × 24 m**

- [Yechezkel 42:1–5](https://www.sefaria.org/Ezekiel.42.1) — Gives the plot, facing galleries, ten-amah walk and shortened upper chambers.
- [Yechezkel 42:6](https://www.sefaria.org/Ezekiel.42.6) — Explicitly distinguishes these three levels from courts with pillars.
- [Yechezkel 42:7–14](https://www.sefaria.org/Ezekiel.42.7) — Compares the ranges and assigns eating, storage of holy portions and changing garments.

**Reading used here.** Eight-amah storeys, two-amah setbacks, window rhythms and mirrored door positions implement the stepped outline.

<a id="priestly_kitchens"></a>

### Priestly cooking houses · מקום הבישול לכהנים

Behind the sacred chambers are cooking blocks for the priests, separate from the four public corner kitchens.

**Each model plot 40 × 30 amos · 19.2 × 14.4 m**

- [Yechezkel 46:19–20](https://www.sefaria.org/Ezekiel.46.19) — Locates a western place to boil guilt and sin offerings and bake meal offerings away from the outer court.
- [Yechezkel 42:13](https://www.sefaria.org/Ezekiel.42.13) — Identifies the northern and southern chambers as sacred eating and storage spaces.

**Reading used here.** The second kitchen, matching footprints and chimney stacks are inferred by symmetry or added for legibility.

<a id="duchan"></a>

### Duchan · platform of the Levi’im · דוכן הלויים

Two stone platforms flank the east aisle, each reached by three half-amah steps.

**Each wing 14 × 6 × 1½ amos · 6.72 × 2.88 × 0.72 m**

- [Mishnah Middos 2:6](https://www.sefaria.org/Mishnah_Middot.2.6) — R. Eliezer ben Yaakov describes the Duchan and its three steps above a further rise.
- [Mishnah Tamid 7:3](https://www.sefaria.org/Mishnah_Tamid.7.3) — Connects the Levites’ song with the signal at the libation.
- [Rambam, Hilchos Klei HaMikdash 3:3](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.3.3) — Describes the singers standing on the platform.

**Reading used here.** The wings and open central aisle accommodate the camera. The separate one-amah rise in Middos is omitted.

<a id="ulam_steps"></a>

### Ascent to the Ulam · מעלות האולם

The broad stair rises from court level at Y = 4 to the House floor at Y = 9.

**10 risers × ½ amah · 5 amos or 2.4 m total**

- [Yechezkel 40:49](https://www.sefaria.org/Ezekiel.40.49) — The Hebrew verse mentions steps without giving their number.
- [Septuagint, Ezekiel 40:49](https://tips.translation.bible/tip_verse/ezek-4049/) — The Greek reading supplies ten steps.
- [Mishnah Middos 3:6](https://www.sefaria.org/Mishnah_Middot.3.6) — Counts twelve steps with half-amah risers in the earlier approach.
- [Rashi on Yechezkel 40:49](https://www.sefaria.org/Rashi_on_Ezekiel.40.49) — Supplies twelve steps in his explanation of the ascent.

**Reading used here.** The model combines the Greek count with the Hebrew eleven-amah porch depth. A twelve-step flight would put the floor one amah higher.

<a id="sanctuary_facade"></a>

### Sanctuary façade and five lintels · חזית האולם והאמלתראות

A broad front rises above the narrower House. Five projecting beams step out over the tall gilded entrance.

**100 × 100 amos · 48 × 48 m**

- [Yechezkel 41:13–14](https://www.sefaria.org/Ezekiel.41.13) — Gives hundred-amah measurements of the House and eastern frontage.
- [Mishnah Middos 4:6–7](https://www.sefaria.org/Mishnah_Middot.4.6) — Describes the earlier height and the broad front tapering toward the rear.
- [Rambam, Hilchos Beis HaBechirah 4:3–5](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.4.3) — Breaks down the hundred-amah envelope of the Second Temple.

| Detail | Text and application |
|---|---|
| **Amaltara · five projecting beams**<br>Model spans 16–24 amos · 7.68–11.52 m | [Mishnah Middos 3:7](https://www.sefaria.org/Mishnah_Middot.3.7) — Each overhangs its predecessor by an amah at either end.<br>[Rambam, Hilchos Beis HaBechirah 4:8](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.4.8) — Describes stone courses between the beams above a twenty-amah opening. |
| **Gilded jambs, pilasters and upper façade** | [Yechezkel 41:25–26](https://www.sefaria.org/Ezekiel.41.25) — Describes woodwork, palms and windows at the porch. The blind arches, lattices and rosette pattern are artistic additions. |

**Reading used here.** The model narrows the opening to fourteen amos and adapts the lintels to fit. The cedar finish, gold edging and upper window pattern are illustrative.

<a id="yachin_boaz"></a>

### Yachin and Boaz · יכין ובועז

Two bronze columns flank the entrance. Facing east from inside, Yachin stands on the right (south) and Boaz on the left (north).

**Shaft 18, circumference 12, capital 5 amos · 8.64, 5.76, 2.4 m**

- [Yechezkel 40:49](https://www.sefaria.org/Ezekiel.40.49) — Places a column beside each porch pier.
- [Rashi on Yechezkel 40:49](https://www.sefaria.org/Rashi_on_Ezekiel.40.49) — Connects these columns to Yachin and Boaz of the First Temple.
- [Radak on Yechezkel 40:49](https://www.sefaria.org/Radak_on_Ezekiel.40.49) — Distinguishes the two columns from the porch piers.
- [Melachim I 7:15–22](https://www.sefaria.org/I_Kings.7.15) — Supplies bronze, shaft and capital measures, lattice chains, pomegranates, lily forms and names.
- [Divrei HaYamim II 3:17](https://www.sefaria.org/II_Chronicles.3.17) — Names the right and left columns.

**Reading used here.** The scene borrows Solomon’s names and ornament. Fluting, pedestals and exact centres are modeled.

<a id="golden_vine"></a>

### Gefen Shel Zahav · golden vine · גפן של זהב

Gold stems climb posts and spread leaves and grape clusters above the Heichal doorway.

**Model spread 13 × 0.8 × 3 amos · 6.24 × 0.384 × 1.44 m**

- [Mishnah Middos 3:8](https://www.sefaria.org/Mishnah_Middot.3.8) — Records a gold vine trained on supports and gifts of individual leaves, grapes or clusters.
- [Bavli Chullin 90b](https://www.sefaria.org/Chullin.90b) — Discusses the account of the many priests needed to handle the vine.

**Reading used here.** The earlier vine supplies the motif. The trellis, winding pattern and cluster count belong to the model.

<a id="roof_kalai_orev"></a>

### Ma’akeh and Kal’ei Orev · מעקה וכלה עורב

A capped parapet and two rows of gold-coloured points trace the roofline.

**Parapet 3 amos · 1.44 m. Points 1 amah · 0.48 m**

- [Mishnah Middos 4:6](https://www.sefaria.org/Mishnah_Middot.4.6) — Includes the parapet and bird deterrent in the height calculation and records a different reckoning by R. Yehudah.
- [Rambam, Hilchos Beis HaBechirah 4:3](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.4.3) — Describes an iron blade one amah high that keeps birds from settling.
- [Bavli Menachos 107a](https://www.sefaria.org/Menachot.107a) — Connects the roof fitting with donations of iron.

**Reading used here.** The gilded double row is the artist’s treatment of a fitting described in iron.

<a id="ulam"></a>

### Ulam · entrance hall · האולם

The porch lies between the columns and the Heichal doors. Two bread tables flank its open approach.

**20 wide × 11 deep amos · 9.6 × 5.28 m**

- [Yechezkel 40:48–49](https://www.sefaria.org/Ezekiel.40.48) — Gives the pier and shoulder measures and the Hebrew twenty-by-eleven porch.
- [Mishnah Middos 4:7](https://www.sefaria.org/Mishnah_Middot.4.7) — Includes an eleven-amah Ulam in the earlier longitudinal section.
- [Rambam, Hilchos Beis HaBechirah 4:5](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.4.5) — Includes the porch and its walls in the earlier transverse section.
- [Rambam, Hilchos Beis HaBechirah 4:8](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.4.8) — Gives a forty-amah entrance height and describes the open front.

**Reading used here.** Subtracting two three-amah shoulders from twenty gives the chosen fourteen-amah opening. Middos 3:7 records twenty for the earlier opening.

<a id="heichal_doors"></a>

### Folding doors of the Heichal · דלתות ההיכל

Four gold-faced leaves stand open in the jambs and against the inner wall. Look for cheruvim, palms, bosses and ring pulls.

**Opening 10 × 20 amos · 4.8 × 9.6 m**

- [Yechezkel 41:1–2, 23–25](https://www.sefaria.org/Ezekiel.41.1) — Gives the entrance width, folding leaves and motifs shared with the walls.
- [Melachim I 6:31–35](https://www.sefaria.org/I_Kings.6.31) — Describes earlier olivewood and cypress doors with gilded relief.
- [Mishnah Middos 4:1](https://www.sefaria.org/Mishnah_Middot.4.1) — Describes the four leaves, their open positions and an alternative folding arrangement.
- [Rambam, Hilchos Beis HaBechirah 4:7](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.4.7) — Gives the ten-by-twenty portal with inner and outer pairs.

**Reading used here.** Cedar frames, the embossed surface, pulls and the open viewing position are choices. The scene uses curtains at the Devir.

<a id="heichal"></a>

### Heichal · Holy Place · היכל הקודש

The gold-lined hall holds the Menorah to the south, the Shulchan to the north and the incense altar farther east.

**40 × 20 × 40 amos · 19.2 × 9.6 × 19.2 m**

- [Yechezkel 41:1–2, 16–20](https://www.sefaria.org/Ezekiel.41.1) — Gives the forty-by-twenty floor and the patterned walls.
- [Melachim I 6:17, 29–30](https://www.sefaria.org/I_Kings.6.17) — Gives an earlier forty-amah hall, carved walls and gold-covered flooring.
- [Rambam, Hilchos Beis HaBechirah 4:3](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.4.3) — Supplies forty amos of lower wall height in the earlier House.
- [Rambam, Hilchos Beis HaBechirah 1:7](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.1.7) — Locates the three sanctuary vessels in relation to one another.

**Reading used here.** The floor grid, gilded cornices and coffered ceiling divide the surfaces for the film.

<a id="clerestory_windows"></a>

### High, outward-splayed windows · חלוני שקופים אטומים

Five high openings on each side widen toward the outside. The rays visible in the hall are a lighting effect.

**Ten inner openings 3 × 8 amos · 1.44 × 3.84 m**

- [Yechezkel 41:16, 26](https://www.sefaria.org/Ezekiel.41.16) — Describes windows in the House and at the porch.
- [Melachim I 6:4](https://www.sefaria.org/I_Kings.6.4) — Calls Solomon’s windows shekufim atumim.
- [Bavli Menachos 86b](https://www.sefaria.org/Menachot.86b) — Reads the splay as narrow inside and broad outside, signifying light going forth.
- [Vayikra Rabbah 31:7](https://www.sefaria.org/Vayikra_Rabbah.31.7) — Contrasts the light of the sanctuary with the needs of an ordinary house.

**Reading used here.** The number and heights at Y = 37–45 amos, buttresses and illuminated shafts are cinematic choices.

<a id="paroches"></a>

### Paroches · woven partition · פרוכת

Gathered panels on both faces of the partition frame a central view into the Devir.

**Partition 2 amos · 0.96 m. Doorway 6 amos · 2.88 m wide**

- [Shmos 26:31–33](https://www.sefaria.org/Exodus.26.31) — Prescribes cheruvim in patterned weaving, three coloured yarns and linen, and a separation between holy spaces.
- [Yechezkel 41:3](https://www.sefaria.org/Ezekiel.41.3) — Supplies the two-amah pier and the six-amah opening used here.
- [Bavli Yoma 52b](https://www.sefaria.org/Yoma.52b) — Describes offset openings in the outer and inner curtains and the passage between them.
- [Rambam, Hilchos Beis HaBechirah 4:2](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.4.2) — Explains the earlier wall, the one-amah uncertainty and use of two curtains.
- [Rambam, Hilchos Klei HaMikdash 7:16–17](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.7.16) — Discusses curtain production and the earlier Temple curtains.
- [Rambam, Hilchos Klei HaMikdash 8:15](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.8.15) — Explains the textile term ma’aseh choshev.

**Reading used here.** The four-amah central gap, tiebacks, ring spacing and cedar supports serve the camera. The historical perutzah openings were at opposite ends. Shmos 26:32 specifies acacia posts.

<a id="kodesh_hakodashim"></a>

### Kodesh HaKodashim · Devir · קודש הקודשים

The innermost room combines a square floor with the earlier cubical height and gold lining.

**20 × 20 × 20 amos · 9.6 × 9.6 × 9.6 m**

- [Yechezkel 41:4](https://www.sefaria.org/Ezekiel.41.4) — Names the Holy of Holies and gives twenty amos in each horizontal direction.
- [Melachim I 6:20–22](https://www.sefaria.org/I_Kings.6.20) — Gives all three dimensions and the gold covering of Solomon’s Devir.
- [Rambam, Hilchos Beis HaBechirah 4:1](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.4.1) — Relates the Ark, its stone and concealment.

**Reading used here.** The ceiling grid and wall registers are illustrative. Only the camera enters the room.

<a id="even_hashtiyah"></a>

### Even HaShtiyah · Foundation Stone · אבן השתייה

A low outcrop supports the Ark at Y = 9.125 amos. Its model footprint is 2½ × 4 amos (1.2 × 1.92 m).

**3 etzbaos · ⅛ amah · 0.06 m above the floor**

- [Mishnah Yoma 5:2](https://www.sefaria.org/Mishnah_Yoma.5.2) — Measures the stone’s projection after removal of the Ark as three fingerbreadths.
- [Bavli Yoma 53b–54b](https://www.sefaria.org/Yoma.53b) — Discusses the stone and the tradition behind its name.
- [Rambam, Hilchos Beis HaBechirah 4:1](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.4.1) — Locates the Ark on a stone in the west of the inner room.

**Reading used here.** The builder centres the rock and Ark at X = −124. Its outline and exact position are interpretive.

<a id="taim_side_chambers"></a>

### Ta’im · side chambers and Munach · תאים ומונח

Five cells north, five south and one west on each of three tiers give 33 rooms. The inner wall recedes as each tier widens.

**Clear widths 4 / 5 / 6 amos · 1.92 / 2.4 / 2.88 m**

- [Yechezkel 41:5–11](https://www.sefaria.org/Ezekiel.41.5) — Begins with a six-amah wall and four-amah cell, then describes widening, supports and a five-amah clear strip.
- [Rashi on Yechezkel 41:6](https://www.sefaria.org/Rashi_on_Ezekiel.41.6) — Counts eleven cells on each level and contrasts the earlier thirty-eight.
- [Metzudas David on Yechezkel 41:6](https://www.sefaria.org/Metzudat_David_on_Ezekiel.41.6) — Explains the three levels and how beams rest at the wall.
- [Mishnah Middos 4:3–5](https://www.sefaria.org/Mishnah_Middot.4.3) — Counts thirty-eight earlier chambers and describes access between levels.

| Detail | Text and application |
|---|---|
| **Ledges and upper terraces** | [Melachim I 6:5–6](https://www.sefaria.org/I_Kings.6.5) — Solomon’s five-, six- and seven-amah rooms give the precedent for widening by one amah per floor. |
| **Lulim · access precedent** | [Melachim I 6:8](https://www.sefaria.org/I_Kings.6.8) — Records winding access between storeys. The builder models floors and walls without an internal spiral stair. |
| **Munach · margin beside the cells**<br>5 amos · 2.4 m | [Yechezkel 41:9–11](https://www.sefaria.org/Ezekiel.41.9) — Describes the open space and entrances north and south. |

**Reading used here.** The scene uses seven-amah tiers and twelve-amah side bays. Five-amah partitions in Rashi’s longer calculation become two here.

<a id="gizrah"></a>

### Gizrah · western yard in this plan · הגזרה

A paved gap separates the rear foundation of the House from the western building.

**20 amos · 9.6 m clear**

- [Yechezkel 41:10, 12–15](https://www.sefaria.org/Ezekiel.41.10) — Mentions a twenty-amah space and grouped hundred-amah measures at the west.
- [Rashi on Yechezkel 41:12](https://www.sefaria.org/Rashi_on_Ezekiel.41.12) — Identifies the Gizrah with the lofty House and the lower building with surrounding cells.

**Reading used here.** Here the yard takes the remaining twenty of a hundred amos after the western block. Calling this space Gizrah is an interpretive label.

<a id="binyan_achorai"></a>

### Binyan Achorai · western building · הבניין המערבי

Five-amah walls complete the footprint. The western edge shares the perimeter foundation to close the 500-amah plan.

**80 × 100 amos · 38.4 × 48 m outside. 70 × 90 amos · 33.6 × 43.2 m inside**

- [Yechezkel 41:12–15](https://www.sefaria.org/Ezekiel.41.12) — Gives seventy and ninety amos and a five-amah wall, followed by measurements of a hundred.
- [Radak on Yechezkel 41:12](https://www.sefaria.org/Radak_on_Ezekiel.41.12) — Considers whether these are measurements of the upper parts of the House.
- [Malbim on Yechezkel 41:12](https://www.sefaria.org/Malbim_on_Ezekiel.41.12) — Analyses the House, cells and enclosure as distinct components in this calculation.

**Reading used here.** An independent rear block is one interpretation. The plinth, east door, two stair flights, upper windows and roof at Y = 36 are model choices.

<a id="prophetic_spring"></a>

### Water from the threshold · מים מתחת מפתן הבית

Water emerges beneath the southern side of the threshold, passes south of the altar and flows east toward the valley.

**Nominal source width 0.6 amah · 0.288 m**

- [Yechezkel 47:1–2](https://www.sefaria.org/Ezekiel.47.1) — Fixes the source, direction, southern course and appearance outside the east gate.
- [Yechezkel 47:3–12](https://www.sefaria.org/Ezekiel.47.3) — Describes deepening waters and their distant effects beyond this local view.
- [Bavli Yoma 77b–78a](https://www.sefaria.org/Yoma.77b) — Discusses the flow from the House and its increasing depth.

**Reading used here.** The channel, stepped crossings, hidden run under the ramp, Kidron terrain and turquoise colour are staged. Altar drains are separate.

[Back to the index](#find-a-detail)

<a id="materials"></a>

## Materials and colours · חומרים וגוונים

<a id="marble_wave_wall"></a>

### Wave-like marble courses · אבני שיש כוחלא ומרמרא

Alternating courses catch highlights like waves. The palette uses green-grey Shish, blue-grey Kachal and pale Marmora.

**Nominal relief 0.08 amah · 0.0384 m**

- [Bavli Sukkah 51b](https://www.sefaria.org/Sukkah.51b) — Preserves descriptions of Herod’s stonework and its resemblance to waves.
- [Bavli Bava Basra 4a](https://www.sefaria.org/Bava_Batra.4a) — Records variant materials, projecting and recessed rows, and the decision to leave the effect visible.

**Reading used here.** The façade steps back 0.16 amah between alternate courses. The three-stone reading inspires #A9BFB6, #587D98 and #FAF5E9. The mineral identifications and colour values are uncertain.

<a id="jerusalem_limestone"></a>

### Dressed limestone masonry · אבני גזית

Large pale blocks form the retaining base, enclosure and gate walls. The joints and dressed edges evoke Jerusalem ashlar.

- [Melachim I 5:31](https://www.sefaria.org/I_Kings.5.31) — Names large, costly hewn foundation stones.
- [Melachim I 6:7](https://www.sefaria.org/I_Kings.6.7) — Describes stone prepared before it reached the building site.
- [Rambam, Hilchos Beis HaBechirah 1:8–10](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.1.8) — Discusses large stones, dressing outside the site and court paving.

**Reading used here.** The local limestone appearance (#E7DCC5), Herodian-style margins and courses are visual choices. The altar has separate stone requirements.

<a id="pure_gold_relief"></a>

### Gold covering and carved relief · ציפוי זהב וכרובים ותמרים

Cheruvim and palms repeat across the gilded interior and doors. Gold also picks out mouldings, floors and coffers.

- [Yechezkel 41:18–20, 25](https://www.sefaria.org/Ezekiel.41.18) — Alternates palms with cheruvim and describes human and lion faces on the wall figures.
- [Melachim I 6:20–22, 29–35](https://www.sefaria.org/I_Kings.6.20) — Provides the precedent for gold overlay, carved wood, flowers and gilded floors.
- [Divrei HaYamim II 3:5–7](https://www.sefaria.org/II_Chronicles.3.5) — Names gold of Parvayim in the earlier House.
- [Bavli Yoma 44b–45a](https://www.sefaria.org/Yoma.44b) — Distinguishes varieties of gold and associates Parvayim with a reddish shade.

**Reading used here.** Warm #F4C458 represents gold. The names zahav tahor and Parvayim do not establish one modern karat grade or a measured hue.

<a id="corinthian_bronze"></a>

### Burnished copper and bronze · נחושת מוצהבת

The same warm bronze finish appears on the eastern doors, porch columns and Kiyor.

- [Bavli Yoma 38a](https://www.sefaria.org/Yoma.38a) — Compares the exceptional shine of Nicanor’s copper to gold.
- [Ezra 8:27](https://www.sefaria.org/Ezra.8.27) — Describes two fine shining copper vessels as precious as gold.
- [Shmos 38:8](https://www.sefaria.org/Exodus.38.8) — Names the copper mirrors used for the laver and its stand.
- [Melachim I 7:15](https://www.sefaria.org/I_Kings.7.15) — Specifies copper or bronze for Solomon’s two columns.

**Reading used here.** “Corinthian bronze” is a renderer name for #B87943. The texts do not establish a common alloy for these objects.

<a id="lebanon_cedar"></a>

### Lebanon cedar and other woods · ארזי הלבנון

Cedar-coloured beams and panels frame the porch ceiling. The vessel tradition distinguishes acacia from the olivewood of the great cheruvim.

- [Melachim I 5:20, 28](https://www.sefaria.org/I_Kings.5.20) — Places the cedar supply in Lebanon.
- [Melachim I 6:9–10, 15–18](https://www.sefaria.org/I_Kings.6.9) — Describes cedar beams, internal panelling and carved designs.
- [Yechezkel 41:16](https://www.sefaria.org/Ezekiel.41.16) — Describes wood covering near the windows without identifying a species.

| Detail | Text and application |
|---|---|
| **Acacia · shittim** | [Shmos 25:10, 23](https://www.sefaria.org/Exodus.25.10) — Names acacia for the Ark and table.<br>[Shmos 30:1](https://www.sefaria.org/Exodus.30.1) — Names it for the incense altar. |
| **Olivewood · atzei shemen** | [Melachim I 6:23, 28](https://www.sefaria.org/I_Kings.6.23) — Provides the wood and gold covering for the great cheruvim. |

**Reading used here.** Cedar #905234, olivewood #BD9157 and acacia #985B37 are palette targets. Several overlaid cores are recorded only in the design data.

<a id="altar_whitewash_sid"></a>

### Whole stones and lime wash · אבנים שלמות וסיד

A pale, continuous surface covers altar and ramp. The red dividing line stands out against it.

- [Shmos 20:22](https://www.sefaria.org/Exodus.20.22) — Prohibits hewn altar stones and profaning them with a cutting tool.
- [Devarim 27:5–6](https://www.sefaria.org/Deuteronomy.27.5) — Requires whole stones untouched by iron for the altar at Mount Eival.
- [Mishnah Middos 3:4](https://www.sefaria.org/Mishnah_Middot.3.4) — Describes whole stones for altar and ramp and whitening before Pesach and Sukkos.
- [Rambam, Hilchos Beis HaBechirah 1:14–16](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.1.14) — Details disqualifying damage, iron contact and the twice-yearly whitening.
- [Rambam, Hilchos Beis HaBechirah 2:16](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.2.16) — Includes lime in the bonded masonry.

**Reading used here.** The plaster texture and its brightness under changing light are model choices.

<a id="four_sacred_dyes"></a>

### Three coloured yarns and fine linen · תכלת ארגמן תולעת שני ושש

The curtain and embroidery combine blue, purple, scarlet and pale linen. Shesh names a fibre and thread construction.

- [Shmos 25:4](https://www.sefaria.org/Exodus.25.4) — Lists the three coloured materials and fine linen among the gifts.
- [Shmos 26:1, 31](https://www.sefaria.org/Exodus.26.1) — Combines them in figured curtains.
- [Rambam, Hilchos Klei HaMikdash 8:13–15](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.8.13) — Discusses the fibres, dyes, sixfold thread and weaving techniques.

| Detail | Text and application |
|---|---|
| **Techeiles · blue #234CA4** · תכלת | [Bavli Menachos 43b](https://www.sefaria.org/Menachot.43b) — Links techeiles with sea and sky.<br>[Rambam, Hilchos Tzitzis 2:1](https://www.sefaria.org/Mishneh_Torah,_Fringes.2.1) — Compares the colour to a clear sky. |
| **Argaman · purple #783474** · ארגמן | [Rambam, Hilchos Klei HaMikdash 8:13](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.8.13) — Describes red-dyed wool. The scene selects a purple interpretation. |
| **Tolaas Shani · scarlet #B42238** · תולעת שני | [Rambam, Hilchos Klei HaMikdash 8:13](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.8.13) — Describes wool coloured with the insect dye. |
| **Shesh · linen #FFF8E8** · שש | [Rambam, Hilchos Klei HaMikdash 8:13–14](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.8.13) — Identifies flax and specifies a sixfold thread where shesh is used. |

**Reading used here.** These are design swatches. Clothing textures, shadows and the rendered thread colours vary.

<a id="silver"></a>

### Silver fittings and instruments · כסף

The west ramp table, bowls and priests’ trumpets reflect a cool silver tone.

- [Bamidbar 10:2](https://www.sefaria.org/Numbers.10.2) — Specifies two hammered silver trumpets.
- [Mishnah Shekalim 6:4](https://www.sefaria.org/Mishnah_Shekalim.6.4) — Names the silver table for service vessels.
- [Mishnah Tamid 3:4](https://www.sefaria.org/Mishnah_Tamid.3.4) — Lists gold and silver among the daily vessels.

**Reading used here.** The silver target #CED8DF and the polish of the surfaces are illustrative.

[Back to the index](#find-a-detail)

<a id="vessels"></a>

## Sacred vessels · כלי המקדש

<a id="aron_habris"></a>

### Aron HaBris · Ark of the Covenant · ארון הברית

The Ark rests on the stone beneath two sets of wings. Its long axis runs north–south and its poles extend east–west.

**2½ × 1½ × 1½ amos · 1.2 × 0.72 × 0.72 m**

- [Shmos 25:10–22](https://www.sefaria.org/Exodus.25.10) — Gives the chest, cover, fittings, testimony and paired cheruvim.
- [Shmos 37:1–9](https://www.sefaria.org/Exodus.37.1) — Describes their execution by Betzalel.
- [Rambam, Hilchos Beis HaBechirah 3:12](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.3.12) — Places the length of the Ark across the width of the House.
- [Rambam, Hilchos Beis HaBechirah 4:1](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.4.1) — Describes the Ark on the stone, associated relics and their concealment.

| Detail | Text and application |
|---|---|
| **Gold-lined acacia chest** | [Shmos 25:10–11](https://www.sefaria.org/Exodus.25.10) — Gives the measurements and specifies gold inside and outside the wood. |
| **Zer Zahav · surrounding crown** | [Shmos 25:11](https://www.sefaria.org/Exodus.25.11) — Calls for a gold rim around the chest. |
| **Four rings and two Badim**<br>Model poles 6 amos · 2.88 m each | [Shmos 25:12–15](https://www.sefaria.org/Exodus.25.12) — Cast gold rings receive gold-clad poles that remain in place.<br>[Bavli Yoma 54a](https://www.sefaria.org/Yoma.54a) — Discusses the poles pressing against the curtain. |
| **Kapores · gold cover**<br>2½ × 1½ × ⅙ amos · 1.2 × 0.72 × 0.08 m | [Shmos 25:17](https://www.sefaria.org/Exodus.25.17) — Gives the length and breadth.<br>[Bavli Sukkah 5a](https://www.sefaria.org/Sukkah.5a) — Derives a thickness of one handbreadth. |
| **Two integral Cheruvim** | [Shmos 25:18–20](https://www.sefaria.org/Exodus.25.18) — Hammered from the ends of the cover, facing one another with wings spread over it. |
| **Two Luchos inside**<br>Each 1 × 1 × ½ amah · 0.48 × 0.48 × 0.24 m | [Devarim 10:1–5](https://www.sefaria.org/Deuteronomy.10.1) — Describes placing the tablets in the Ark.<br>[Bavli Bava Basra 14a](https://www.sefaria.org/Bava_Batra.14a) — Gives six by six by three handbreadths per tablet. |
| **Sefer Torah beside the tablets** | [Devarim 31:26](https://www.sefaria.org/Deuteronomy.31.26) — Places the scroll beside the Ark.<br>[Bavli Bava Basra 14a–b](https://www.sefaria.org/Bava_Batra.14a) — Debates placement inside or on an external ledge. This model takes the inside reading. |
| **Tzintzenes HaMan · jar alongside** | [Shmos 16:32–34](https://www.sefaria.org/Exodus.16.32) — Reserves an omer of manna for later generations.<br>[Bavli Yoma 52b](https://www.sefaria.org/Yoma.52b) — Lists the jar among the items hidden with the Ark. |
| **Mateh Aharon · staff alongside** | [Bamidbar 17:23–25](https://www.sefaria.org/Numbers.17.23) — The flowering staff is kept before the testimony.<br>[Bavli Yoma 52b](https://www.sefaria.org/Yoma.52b) — Includes the staff among the concealed relics. |

**Reading used here.** The restored display combines periods. Contents are inside the closed chest. The jar and staff stand outside, and the exact finishes, poses and display positions are illustrative.

<a id="solomon_cheruvim"></a>

### Solomon’s great Cheruvim · כרובי שלמה

Two great gold-covered olivewood figures span the Devir. The inner wings meet while the outer tips reach opposite walls.

**Each 10 amos high and across · 4.8 m. Each wing 5 amos · 2.4 m**

- [Melachim I 6:23–28](https://www.sefaria.org/I_Kings.6.23) — Gives the figures’ wood, overlay, height, wings and wall-to-wall arrangement.
- [Melachim I 8:6–7](https://www.sefaria.org/I_Kings.8.6) — Places the Ark under their wings.
- [Bavli Bava Basra 99a](https://www.sefaria.org/Bava_Batra.99a) — Discusses the problem of fitting bodies and wings into the room.

**Reading used here.** The curved feathers, faces and posture are artistic. These freestanding figures are distinct from the pair on the Kapores.

<a id="menorah"></a>

### Menorah · seven lamps · המנורה

Six straight branches rise in pairs from a central shaft on the south side. The seven lamps run north–south.

**18 tefachim · 3 amos · 1.44 m to seats. Model span 3.9 amos · 1.872 m**

- [Shmos 25:31–40](https://www.sefaria.org/Exodus.25.31) — Specifies one hammered work of gold, branches, ornaments, lamps and tools.
- [Shmos 37:17–24](https://www.sefaria.org/Exodus.37.17) — Recounts the making of the lampstand and its fittings.
- [Bavli Menachos 98b](https://www.sefaria.org/Menachot.98b) — Presents the debate over north–south and east–west alignment.
- [Bavli Menachos 28b–29a](https://www.sefaria.org/Menachot.28b) — Details the height, ornament sequence and totals.
- [Rambam, Hilchos Beis HaBechirah 3:1–12](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.3.1) — Sets out fittings, heights, lamp directions and alignment.

| Detail | Text and application |
|---|---|
| **Tripod and shaft** | [Rambam, Hilchos Beis HaBechirah 3:2, 10](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.3.2) — Gives three feet and an eighteen-handbreadth vertical sequence. |
| **Six diagonal branches** | [Rambam, Peirush HaMishnayos, Menachos 3:7](https://www.chabad.org/therebbe/article_cdo/aid/148170/jewish/The-Design-of-the-Menorah.htm) — The drawing tradition depicts straight diagonals. Exact slopes and spread are chosen here. |
| **22 Gevi’im · almond cups** | [Shmos 25:33–34](https://www.sefaria.org/Exodus.25.33) — Three on each branch and four on the stem give twenty-two.<br>[Rambam, Hilchos Beis HaBechirah 3:9](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.3.9) — Describes a wide mouth and a narrow base. |
| **11 Kaftorim · knops** | [Rambam, Hilchos Beis HaBechirah 3:1–3](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.3.1) — Five on the shaft including the branch junctions, and one on each branch. |
| **9 Perachim · flowers** | [Rambam, Hilchos Beis HaBechirah 3:1–3](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.3.1) — Three on the stem including the base flower, and six on the branches. |
| **Seven Neiros and the Ner Ma’aravi** | [Rambam, Hilchos Beis HaBechirah 3:7–8, 12](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.3.7) — Six lamps face the middle one. The central lamp faces west in this arrangement. |
| **Even HaMa’alos · three steps** | [Mishnah Tamid 3:9](https://www.sefaria.org/Mishnah_Tamid.3.9) — Describes the stone used while tending the lamps.<br>[Rambam, Hilchos Beis HaBechirah 3:11](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.3.11) — Places the three steps and tools in front of the Menorah. |
| **Melkachayim and Machtah · tongs and scoop** | [Shmos 25:38](https://www.sefaria.org/Exodus.25.38) — Specifies gold tools.<br>[Rambam, Hilchos Beis HaBechirah 3:6](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.3.6) — Distinguishes these accessories from the gold weight of the lampstand. |
| **Kuz · gold cleaning vessel** | [Mishnah Tamid 3:6, 9](https://www.sefaria.org/Mishnah_Tamid.3.6) — Describes the jug-like vessel and its place during lamp tending. |

**Reading used here.** The sculpted feet, ornament profiles, tool lengths and flame animation are illustrative.

<a id="shulchan"></a>

### Shulchan and Lechem HaPanim · שולחן ולחם הפנים

Two stacks of six loaves stand on the northern table. Its long axis runs east–west.

**2 × 1 × 1½ amos · 0.96 × 0.48 × 0.72 m**

- [Shmos 25:23–30](https://www.sefaria.org/Exodus.25.23) — Gives dimensions, acacia, gold overlay, frame, rings, carrying poles and utensils.
- [Vayikra 24:5–9](https://www.sefaria.org/Leviticus.24.5) — Prescribes twelve loaves, two arrangements, frankincense and weekly renewal.
- [Rambam, Hilchos Beis HaBechirah 3:12–16](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.3.12) — Describes orientation, supports, tubes and the entrance tables.

| Detail | Text and application |
|---|---|
| **Misgeres and Zer Zahav** | [Shmos 25:24–28](https://www.sefaria.org/Exodus.25.24) — Prescribes a handbreadth frame with gold edging, rings and poles. |
| **Four Senifim** | [Mishnah Menachos 11:6](https://www.sefaria.org/Mishnah_Menachot.11.6) — Specifies forked gold supports, two for each stack. |
| **28 Kanim · hollow half-tubes** | [Rambam, Hilchos Beis HaBechirah 3:14–15](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.3.14) — Fourteen per stack, distributed 3 + 3 + 3 + 3 + 2 across the five gaps. |
| **Twelve folded loaves**<br>Flat 0.8 × 0.4 m. Model folded envelope 0.432 × 0.48 × 0.16 m | [Mishnah Menachos 11:5](https://www.sefaria.org/Mishnah_Menachot.11.5) — Gives the ten-by-five-handbreadth measure before folding.<br>[Bavli Menachos 94b](https://www.sefaria.org/Menachot.94b) — Debates box-like and boat-like forms. This model selects the open U profile.<br>[Rambam, Hilchos Temidin UMusafin 5:9](https://www.sefaria.org/Mishneh_Torah,_Daily_Offerings_and_Additional_Offerings.5.9) — Describes folding the projecting ends. |
| **Two Bazichei Levonah** | [Rambam, Hilchos Temidin UMusafin 5:2–3](https://www.sefaria.org/Mishneh_Torah,_Daily_Offerings_and_Additional_Offerings.5.2) — Requires paired frankincense cups with the two arrangements. |

**Reading used here.** The film approximates folded bread thickness, colour and texture. The tubes show the assembled display. Their removal and replacement are separate operations (Temidin UMusafin 5:11).

<a id="mizbeach_hazahav"></a>

### Mizbeach HaZahav · incense altar · מזבח הזהב

A square gold altar stands between the lampstand and table, four amos farther east in this scene.

**1 × 1 × 2 amos · 0.48 × 0.48 × 0.96 m**

- [Shmos 30:1–10](https://www.sefaria.org/Exodus.30.1) — Gives the acacia core, gold covering, horns, rim, rings, poles and incense service.
- [Bavli Yoma 33b](https://www.sefaria.org/Yoma.33b) — Locates the incense altar farther out than the flanking vessels.
- [Rambam, Hilchos Beis HaBechirah 3:17](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.3.17) — Places the square altar between the other vessels and toward the entrance.
- [Yechezkel 41:22](https://www.sefaria.org/Ezekiel.41.22) — Describes a wooden altar called a table, three amos high and two long.

| Detail | Text and application |
|---|---|
| **Four horns and Zer Zahav** | [Shmos 30:2–5](https://www.sefaria.org/Exodus.30.2) — The horns are integral to the altar. A gold rim surrounds it, with rings below for poles. |
| **Coals and rising Ketores** | [Mishnah Tamid 6:2–3](https://www.sefaria.org/Mishnah_Tamid.6.2) — Distinguishes spreading the coals from offering the incense. |

**Reading used here.** The scene uses the familiar vessel of Shmos. It leaves the identity of Yechezkel’s larger wooden object open.

<a id="mizbeach_haolah"></a>

### Mizbeach HaOlah · outer altar · מזבח העולה

Two setbacks narrow the altar toward the hearth. The deck rises 53 handbreadths above the court and the horn tops reach 58.

**Tier widths 32 / 30 / 28 amos · 15.36 / 14.4 / 13.44 m**

- [Rambam, Hilchos Beis HaBechirah 2:1–3](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.2.1) — Emphasizes the fixed site and relates the returning exiles’ altar to the future one.
- [Yechezkel 43:13–17](https://www.sefaria.org/Ezekiel.43.13) — Describes the stepped altar, hearth, horns and measuring units.
- [Mishnah Middos 3:1](https://www.sefaria.org/Mishnah_Middot.3.1) — Gives the nominal square widths, ledges, walking space and twenty-four-amah fire area.
- [Rambam, Hilchos Beis HaBechirah 2:5–10](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.2.5) — Distinguishes five- and six-handbreadth units and measures the altar vertically.

| Detail | Text and application |
|---|---|
| **Yesod · projecting foundation**<br>Top 5 tefachim · 0.4 m | [Rambam, Hilchos Beis HaBechirah 2:10](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.2.10) — Runs across north and west with one-amah returns on east and south. Most of the east and south projection is absent. |
| **Sovev · encircling ledge**<br>Top 35 tefachim · 2.8 m | [Rambam, Hilchos Beis HaBechirah 2:7](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.2.7) — Measures the climb and second setback. |
| **Chut HaSikra · scarlet line**<br>Centre 29 tefachim · 2.32 m | [Rambam, Hilchos Beis HaBechirah 2:9](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.2.9) — Separates the upper and lower applications of blood at mid-height. |
| **Hearth deck and walking strip**<br>Deck 53 tefachim · 4.24 m | [Mishnah Middos 3:1](https://www.sefaria.org/Mishnah_Middot.3.1) — Horn and footway allowances reduce the nominal 28-amah deck to a 24-amah fire area. |
| **Four hollow Karnos**<br>Each 0.48 × 0.48 × 0.4 m | [Rambam, Hilchos Beis HaBechirah 2:8](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.2.8) — Each horn has a one-amah square plan and five-handbreadth height. |
| **Three Ma’arachos** | [Bavli Yoma 45a](https://www.sefaria.org/Yoma.45a) — Records competing counts.<br>[Rambam, Hilchos Temidin UMusafin 2:4, 7–9](https://www.sefaria.org/Mishneh_Torah,_Daily_Offerings_and_Additional_Offerings.2.4) — Distinguishes the main fire, incense coals and fire maintained in reserve. |
| **Tapuach · mound of ash**<br>Model 5 × 5 × 1.8 amos · 2.4 × 2.4 × 0.864 m | [Mishnah Tamid 2:2](https://www.sefaria.org/Mishnah_Tamid.2.2) — Describes collecting ashes in a mound near the middle. |
| **Vertical smoke** | [Mishnah Avos 5:5](https://www.sefaria.org/Pirkei_Avot.5.5) — Lists the resistance of the smoke pillar to wind.<br>[Bavli Yoma 21b](https://www.sefaria.org/Yoma.21b) — Discusses how the column could incline without dispersing. |
| **Shitin · southwest drains** | [Mishnah Middos 3:2–3](https://www.sefaria.org/Mishnah_Middot.3.2) — Describes two openings, drainage and access below.<br>[Rambam, Hilchos Beis HaBechirah 2:11–12](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.2.11) — Names the openings and traces the drainage toward the Kidron. Only the openings are cut here. |

**Reading used here.** Widths use whole amos from Middos. Rambam’s precise widths above the base are 30 amos plus 2 tefachim and 28 plus 4 (14.56 and 13.76 m). Heights use his handbreadths.

<a id="kevesh"></a>

### Kevesh · southern ramp · כבש המזבח

A continuous incline leads north to the hearth. Two narrow branches reach the foundation and ledge.

**Model horizontal run 32 × 16 amos · 15.36 × 7.68 m**

- [Shmos 20:23](https://www.sefaria.org/Exodus.20.23) — Prohibits ascending the altar by steps.
- [Mishnah Middos 3:3](https://www.sefaria.org/Mishnah_Middot.3.3) — Locates the ramp to the south, gives its dimensions and names the western niche.
- [Rambam, Hilchos Beis HaBechirah 2:13–15](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.2.13) — Describes the approach, projecting portion, side ramps, recess and tables.

| Detail | Text and application |
|---|---|
| **Kevesh HaYesod and Kevesh HaSovev** | [Bavli Zevachim 62b](https://www.sefaria.org/Zevachim.62b) — Discusses the two smaller ramps and separation from the altar.<br>[Rambam, Hilchos Beis HaBechirah 2:14](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.2.14) — Specifies the destinations of the side branches. |
| **Ravuvah · western recess** | [Mishnah Middos 3:3](https://www.sefaria.org/Mishnah_Middot.3.3) — Identifies the recess for disqualified bird sin offerings. |
| **Two tables west of the incline**<br>Each model table 2 × 1 × 1½ amos · 0.96 × 0.48 × 0.72 m | [Mishnah Shekalim 6:4](https://www.sefaria.org/Mishnah_Shekalim.6.4) — Marble receives portions and silver receives service vessels. |

**Reading used here.** The design assigns 32 amos to the full projection. Rambam distinguishes thirty on the ground. The 0.04-amah gap (19.2 mm), slope and branch angles are drawn for clearance.

<a id="kiyor"></a>

### Kiyor and Kano · laver and stand · כיור וכנו

A copper basin stands south of the line from the altar to the porch. Twelve spouts surround its bowl.

**Basin diameter 4, height 2 amos · 1.92 × 0.96 m**

- [Shmos 30:18–21](https://www.sefaria.org/Exodus.30.18) — Prescribes a copper basin, stand, water and washing before service.
- [Shmos 38:8](https://www.sefaria.org/Exodus.38.8) — Relates basin and base to the donated mirrors.
- [Mishnah Middos 3:6](https://www.sefaria.org/Mishnah_Middot.3.6) — Places the laver between porch and altar, offset south.
- [Rambam, Hilchos Beis HaBechirah 3:18](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.3.18) — Describes simultaneous use of the twelve taps and provision against overnight invalidation.

| Detail | Text and application |
|---|---|
| **Kano · stand**<br>Model 3 across × 1 high amos · 1.44 × 0.48 m | [Shmos 30:18](https://www.sefaria.org/Exodus.30.18) — Specifies a copper base. The turned profile is decorative. |
| **Twelve Dadim** | [Mishnah Yoma 3:10](https://www.sefaria.org/Mishnah_Yoma.3.10) — Credits Ben Katin with replacing two taps with twelve. Lion fittings and even spacing are artistic. |
| **Muchni · lifting mechanism**<br>Model wheel diameter 3½ amos · 1.68 m | [Bavli Yoma 37a](https://www.sefaria.org/Yoma.37a) — Describes the wheel associated with lowering the basin.<br>[Rambam, Hilchos Bi’as HaMikdash 5:14](https://www.sefaria.org/Mishneh_Torah,_Admission_into_the_Sanctuary.5.14) — Explains immersion or a water supply to address overnight water. |

**Reading used here.** Basin dimensions, stone catchment, moving wheel and visible streams illustrate the service without reconstructing a complete hydraulic system.

<a id="beis_hamitbachayim"></a>

### Beis HaMitbachayim · northern service area · בית המטבחיים

North of the altar, four rows of six floor rings precede eight marble tables and eight low posts.

- [Mishnah Middos 3:5](https://www.sefaria.org/Mishnah_Middot.3.5) — Describes rings, posts, cedar caps, iron hooks and marble tables.
- [Mishnah Tamid 3:5](https://www.sefaria.org/Mishnah_Tamid.3.5) — Places these fittings in the daily offering narrative.
- [Rambam, Hilchos Beis HaBechirah 5:13–14](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.5.13) — Sets out the northern service spaces and eight tables.

| Detail | Text and application |
|---|---|
| **24 Taba’os · floor rings** | [Mishnah Middos 3:5](https://www.sefaria.org/Mishnah_Middot.3.5) — Gives both six rows of four and four of six. The model uses the second reading. |
| **Eight Nanasim and Ankalios**<br>Model posts 4 amos · 1.92 m high | [Mishnah Tamid 3:5](https://www.sefaria.org/Mishnah_Tamid.3.5) — Describes short posts capped with cedar and three levels of hooks. |
| **Eight rinsing tables**<br>Each model table 2 × 1½ × 1½ amos · 0.96 × 0.72 × 0.72 m | [Mishnah Shekalim 6:4](https://www.sefaria.org/Mishnah_Shekalim.6.4) — Counts eight marble tables for washing in this area. |

**Reading used here.** The spacing, orientation, bronze ring finish and separate lines of tables and posts fit this court.

<a id="ulam_tables"></a>

### Bread tables of the Ulam · שולחנות האולם

The incoming bread has a marble table and the outgoing bread a gold one, preserving its level of sanctity.

**Each 2 × 1 × 1½ amos · 0.96 × 0.48 × 0.72 m**

- [Mishnah Menachos 11:7](https://www.sefaria.org/Mishnah_Menachot.11.7) — Explains why the bread leaves the gold table for another gold surface.
- [Mishnah Shekalim 6:4](https://www.sefaria.org/Mishnah_Shekalim.6.4) — Includes the pair in the inventory of thirteen tables.
- [Rambam, Hilchos Beis HaBechirah 3:16](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.3.16) — Places both in the Ulam at the entrance.
- [Rambam, Hilchos Temidin UMusafin 5:4–5](https://www.sefaria.org/Mishneh_Torah,_Daily_Offerings_and_Additional_Offerings.5.4) — Describes exchange and removal to the gold table.

**Reading used here.** This view faces the northwest marble table. The southeast gold table, diagonal spacing and matching dimensions are staged.

<a id="service_vessels_93"></a>

### The 93 daily service vessels · תשעים ושלושה כלי שרת

Four cedar shelves hold 88 pieces. Two silver bowls, a smaller gold bowl and two gold scoops on the silver ramp table complete the display of 93.

- [Mishnah Tamid 3:4](https://www.sefaria.org/Mishnah_Tamid.3.4) — Counts ninety-three gold and silver vessels brought out of the chamber.
- [Rambam, Hilchos Beis HaBechirah 1:18–19](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.1.18) — Discusses metals used for service vessels and upgrading them to gold.

| Detail | Text and application |
|---|---|
| **Mizrakim · pointed bowls** | [Mishnah Pesachim 5:5](https://www.sefaria.org/Mishnah_Pesachim.5.5) — Describes gold and silver bowls without flat bases in the Pesach service. The display adds cradles. |
| **Machtos and cups** | [Mishnah Tamid 5:4–5](https://www.sefaria.org/Mishnah_Tamid.5.4) — Distinguishes the incense implements and the silver and gold coal pans. The shelf assortment is illustrative. |
| **Magrefah and music** | [Mishnah Tamid 5:6](https://www.sefaria.org/Mishnah_Tamid.5.6) — Describes a signal between the porch and altar.<br>[Rambam, Hilchos Klei HaMikdash 3:4](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.3.4) — Lists instruments including kinor, nevel and trumpets. The instruments and shofaros are outside the displayed count. |

**Reading used here.** The 88 + 5 allocation, shelf location, vessel types and proportions are a display convention. Handheld props illustrate other moments.

<a id="magrefah"></a>

### Magrefah · signal by the porch · מגרפה

A bronze-coloured implement with ten pipes and a wooden handle lies between the altar and porch.

**Nominal 2 × 1 × 0.6 amos · 0.96 × 0.48 × 0.288 m**

- [Mishnah Tamid 5:6](https://www.sefaria.org/Mishnah_Tamid.5.6) — Describes a loud signal calling priests and Levites to their duties.
- [Bavli Arachin 10b–11a](https://www.sefaria.org/Arakhin.10b) — Preserves traditions of a many-voiced instrument with ten openings.

**Reading used here.** The model combines the signal and musical traditions in a speculative shape. The rake held at the fire illustrates a separate task.

<a id="musical_instruments"></a>

### Kinor, Nevel, Shofar and trumpets · כינור נבל שופר וחצוצרות

Six kinoros and two nevalim accompany two silver trumpets. One curved shofar rests at the end of each platform.

- [Divrei HaYamim I 15:16–22](https://www.sefaria.org/I_Chronicles.15.16) — Associates Levites with singing and string instruments at the Ark procession.
- [Rambam, Hilchos Klei HaMikdash 3:3–5](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.3.3) — Distinguishes song, accompaniment and priestly trumpet playing.

| Detail | Text and application |
|---|---|
| **Kinor and Nevel** | [Mishnah Arachin 2:5–6](https://www.sefaria.org/Mishnah_Arakhin.2.5) — Discusses numbers of instruments and Levites. This ensemble is a sample. |
| **Two resting shofaros** | [Mishnah Rosh Hashanah 3:3–4](https://www.sefaria.org/Mishnah_Rosh_Hashanah.3.3) — Distinguishes the horns and trumpets of special occasions. Their resting places are invented for display. |
| **Two Chatzotzros** | [Bamidbar 10:2, 8–10](https://www.sefaria.org/Numbers.10.2) — Calls for hammered silver trumpets played by priests. |

**Reading used here.** The ten- and twelve-string designs and gold bands on the curved shofaros are illustrative. The film score is contemporary.

[Back to the index](#find-a-detail)

<a id="garments"></a>

## People and garments · משרתי המקדש ובגדיהם

<a id="kohen_gadol"></a>

### Kohen Gadol · eight Bigdei Zahav · כהן גדול בבגדי זהב

The High Priest faces west at the golden altar in the eight garments for ordinary service.

- [Shmos 28:2–5](https://www.sefaria.org/Exodus.28.2) — Introduces the garments of honour and beauty, their craftsmanship and materials.
- [Shmos 39:1–31](https://www.sefaria.org/Exodus.39.1) — Recounts the making of the priestly garments.
- [Bavli Yoma 71b–72a](https://www.sefaria.org/Yoma.71b) — Discusses the four and eight garments and the construction of their threads.
- [Rambam, Hilchos Klei HaMikdash 8:1–3](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.8.1) — Distinguishes ordinary garments, gold garments and the white garments of Yom Kippur.

| Detail | Text and application |
|---|---|
| **Michnasayim · linen breeches** | [Shmos 28:42–43](https://www.sefaria.org/Exodus.28.42) — Cover the body from the waist to the thighs under the outer garments.<br>[Rambam, Hilchos Klei HaMikdash 8:18](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.8.18) — Describes the cut for both ranks. The scene lists this hidden layer in the wardrobe. |
| **Kesones Tashbetz · patterned tunic** | [Shmos 28:39–40](https://www.sefaria.org/Exodus.28.39) — Specifies fine linen for the patterned tunic and tunics for the sons of Aharon.<br>[Rambam, Hilchos Klei HaMikdash 8:16–17](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.8.16) — Describes the check weave, ankle length and sleeves to the wrists for both ranks. |
| **Avnet · embroidered sash** | [Shmos 39:29](https://www.sefaria.org/Exodus.39.29) — Combines fine linen with techeiles, argaman and scarlet in embroidery.<br>[Rambam, Hilchos Klei HaMikdash 8:1–2](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.8.1) — Describes the ordinary sash and the corresponding sash among the gold garments. |
| **Mitznefes · wrapped turban** | [Shmos 28:39](https://www.sefaria.org/Exodus.28.39) — Specifies fine linen for the turban.<br>[Rambam, Hilchos Klei HaMikdash 10:3](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.10.3) — Places the turban with the other upper garments. |
| **Me’il · robe** | [Shmos 28:31–35](https://www.sefaria.org/Exodus.28.31) — Prescribes blue wool with gold bells and coloured pomegranates. |
| **Ephod · back garment** | [Shmos 28:6–14](https://www.sefaria.org/Exodus.28.6) — Sets two shoham stones on the shoulders, with six tribal names on each. |
| **Choshen Mishpat · breastplate** | [Shmos 28:15–30](https://www.sefaria.org/Exodus.28.15) — Specifies the folded square, stones and fastenings over the heart. |
| **Tzitz · forehead plate** | [Shmos 28:36–38](https://www.sefaria.org/Exodus.28.36) — Specifies pure gold, an engraved dedication and a blue cord. The display reads קודש לה׳. |

**Reading used here.** Vayikra 16:4 describes the separate linen service. Here the tunic shows above and below the robe, and the breeches are a wardrobe designation under the tunic.

<a id="choshen_mishpat"></a>

### Choshen Mishpat · twelve stones · חושן המשפט

The folded breastplate holds four rows of three gold settings. Read each row in the order of the stone names in Shmos.

**One span square · ½ × ½ amah · 0.24 × 0.24 m nominal**

- [Shmos 28:15–30](https://www.sefaria.org/Exodus.28.15) — Prescribes the folded span, four rows, seal engravings, chains, rings and blue cords.
- [Rambam, Hilchos Klei HaMikdash 9:5–8](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.9.5) — Explains the gold threads, settings, names and suspension. Reuven and Binyamin mark the ends.
- [Rashi on Shmos 28:21](https://www.sefaria.org/Rashi_on_Exodus.28.21) — Explains the names engraved on individual stones.
- [Shmos Rabbah 38:9](https://www.sefaria.org/Shemot_Rabbah.38.9) — Lists the tribal associations used here in four rows.
- [Rabbeinu Bachya on Shmos 28:15:1](https://www.sefaria.org/Rabbeinu_Bahya,_Shemot.28.15.1) — Gives the sequence and discusses additional letters engraved on the stones.

| Detail | Text and application |
|---|---|
| **Row 1, stone 1 · Odem (ruby?) · Reuven** · אודם · ראובן | [Shmos 28:17](https://www.sefaria.org/Exodus.28.17) — Names Odem in position 1 of this row.<br>[Rabbeinu Bachya on Shmos 28:15:1](https://www.sefaria.org/Rabbeinu_Bahya,_Shemot.28.15.1) — Pairs Odem with Reuven in the engraving sequence. |
| **Row 1, stone 2 · Pitdah (topaz?) · Shimon** · פטדה · שמעון | [Shmos 28:17](https://www.sefaria.org/Exodus.28.17) — Names Pitdah in position 2 of this row.<br>[Rabbeinu Bachya on Shmos 28:15:1](https://www.sefaria.org/Rabbeinu_Bahya,_Shemot.28.15.1) — Pairs Pitdah with Shimon in the engraving sequence. |
| **Row 1, stone 3 · Bareket (emerald?) · Levi** · ברקת · לוי | [Shmos 28:17](https://www.sefaria.org/Exodus.28.17) — Names Bareket in position 3 of this row.<br>[Rabbeinu Bachya on Shmos 28:15:1](https://www.sefaria.org/Rabbeinu_Bahya,_Shemot.28.15.1) — Pairs Bareket with Levi in the engraving sequence. |
| **Row 2, stone 1 · Nofech (carbuncle?) · Yehudah** · נופך · יהודה | [Shmos 28:18](https://www.sefaria.org/Exodus.28.18) — Names Nofech in position 1 of this row.<br>[Rabbeinu Bachya on Shmos 28:15:1](https://www.sefaria.org/Rabbeinu_Bahya,_Shemot.28.15.1) — Pairs Nofech with Yehudah in the engraving sequence. |
| **Row 2, stone 2 · Sapir (sapphire?) · Yissachar** · ספיר · יששכר | [Shmos 28:18](https://www.sefaria.org/Exodus.28.18) — Names Sapir in position 2 of this row.<br>[Rabbeinu Bachya on Shmos 28:15:1](https://www.sefaria.org/Rabbeinu_Bahya,_Shemot.28.15.1) — Pairs Sapir with Yissachar in the engraving sequence. |
| **Row 2, stone 3 · Yahalom (diamond?) · Zevulun** · יהלום · זבולון | [Shmos 28:18](https://www.sefaria.org/Exodus.28.18) — Names Yahalom in position 3 of this row.<br>[Rabbeinu Bachya on Shmos 28:15:1](https://www.sefaria.org/Rabbeinu_Bahya,_Shemot.28.15.1) — Pairs Yahalom with Zevulun in the engraving sequence. |
| **Row 3, stone 1 · Leshem (jacinth?) · Dan** · לשם · דן | [Shmos 28:19](https://www.sefaria.org/Exodus.28.19) — Names Leshem in position 1 of this row.<br>[Rabbeinu Bachya on Shmos 28:15:1](https://www.sefaria.org/Rabbeinu_Bahya,_Shemot.28.15.1) — Pairs Leshem with Dan in the engraving sequence. |
| **Row 3, stone 2 · Shevo (agate?) · Naftali** · שבו · נפתלי | [Shmos 28:19](https://www.sefaria.org/Exodus.28.19) — Names Shevo in position 2 of this row.<br>[Rabbeinu Bachya on Shmos 28:15:1](https://www.sefaria.org/Rabbeinu_Bahya,_Shemot.28.15.1) — Pairs Shevo with Naftali in the engraving sequence. |
| **Row 3, stone 3 · Achlamah (amethyst?) · Gad** · אחלמה · גד | [Shmos 28:19](https://www.sefaria.org/Exodus.28.19) — Names Achlamah in position 3 of this row.<br>[Rabbeinu Bachya on Shmos 28:15:1](https://www.sefaria.org/Rabbeinu_Bahya,_Shemot.28.15.1) — Pairs Achlamah with Gad in the engraving sequence. |
| **Row 4, stone 1 · Tarshish (beryl?) · Asher** · תרשיש · אשר | [Shmos 28:20](https://www.sefaria.org/Exodus.28.20) — Names Tarshish in position 1 of this row.<br>[Rabbeinu Bachya on Shmos 28:15:1](https://www.sefaria.org/Rabbeinu_Bahya,_Shemot.28.15.1) — Pairs Tarshish with Asher in the engraving sequence. |
| **Row 4, stone 2 · Shoham (onyx?) · Yosef** · שהם · יוסף | [Shmos 28:20](https://www.sefaria.org/Exodus.28.20) — Names Shoham in position 2 of this row.<br>[Rabbeinu Bachya on Shmos 28:15:1](https://www.sefaria.org/Rabbeinu_Bahya,_Shemot.28.15.1) — Pairs Shoham with Yosef in the engraving sequence. |
| **Row 4, stone 3 · Yashfeh (jasper?) · Binyamin** · ישפה · בנימין | [Shmos 28:20](https://www.sefaria.org/Exodus.28.20) — Names Yashfeh in position 3 of this row.<br>[Rabbeinu Bachya on Shmos 28:15:1](https://www.sefaria.org/Rabbeinu_Bahya,_Shemot.28.15.1) — Pairs Yashfeh with Binyamin in the engraving sequence. |

**Reading used here.** The Hebrew names and order follow the verses. English mineral labels are tentative glosses. Cuts, colours and reflections are illustrative. Tribe labels explain the tradition without claiming legible engravings on the mesh.

<a id="ephod"></a>

### Ephod and shoulder stones · אפוד ואבני שוהם

A woven back piece and shoulder straps carry paired shoham settings. Gold chains and blue ties connect the breastplate.

- [Shmos 28:6–14, 22–28](https://www.sefaria.org/Exodus.28.6) — Describes patterned cloth, shoulder stones bearing six names each and attachment of the Choshen.
- [Shmos 39:2–7](https://www.sefaria.org/Exodus.39.2) — Describes cutting beaten gold into threads to work among the fibres.
- [Rambam, Hilchos Klei HaMikdash 9:5, 8–11](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.9.5) — Describes weaving, shoulder arrangements, rings, cords and placement on the body.

**Reading used here.** The dark onyx-like appearance and the visible weave are illustrative. The shoulder stones have a different inscription scheme from the twelve breastplate stones.

<a id="tzitz"></a>

### Tzitz · gold forehead plate · ציץ נזר הקודש

Blue ties secure a curved gold plate. Its one-line inscription reads קודש לה׳ using an abbreviated Divine Name.

**2 etzbaos · 1/12 amah · 0.04 m nominal width**

- [Shmos 28:36–38](https://www.sefaria.org/Exodus.28.36) — Specifies gold, the dedication, forehead placement and techeiles fastening.
- [Bavli Shabbos 63b](https://www.sefaria.org/Shabbat.63b) — Records two fingerbreadths, a two-line layout and an eyewitness account of one line.
- [Rambam, Hilchos Klei HaMikdash 9:1–2](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.9.1) — Describes raised lettering and cords and accepts a single line.

**Reading used here.** The abbreviated spelling, typeface, border and relief map are modern display choices.

<a id="meil"></a>

### Me’il · robe, bells and pomegranates · מעיל פעמונים ורימונים

A deep blue robe carries 36 gold bells alternating with 36 woven pomegranates in blue, purple and scarlet.

- [Shmos 28:31–35](https://www.sefaria.org/Exodus.28.31) — Describes the robe, woven opening, three-colour fruit and sounding bells.
- [Shmos 39:22–26](https://www.sefaria.org/Exodus.39.22) — Describes the alternation around the hem.
- [Bavli Zevachim 88b](https://www.sefaria.org/Zevachim.88b) — Records both seventy-two bells and R. Dosa’s report in the name of R. Yehudah of thirty-six.
- [Rambam, Hilchos Klei HaMikdash 9:3–4](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.9.3) — Describes the sleeveless robe and seventy-two bells, thirty-six on each side.

**Reading used here.** The builder makes 36 pairs around the entire hem. The seventy-two visible ornaments comprise 36 bells and 36 fruits.

<a id="kohen_hedyot"></a>

### Kohen Hedyot · four garments · כהן הדיוט

The ordinary priests serve barefoot in linen garments with a coloured embroidered sash. The scene includes 25 ordinary Kohanim.

- [Shmos 28:40–43](https://www.sefaria.org/Exodus.28.40) — Specifies tunics, sashes, head coverings and linen breeches for the sons of Aharon.
- [Rambam, Hilchos Klei HaMikdash 8:1, 10:4](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.8.1) — Enumerates the four pieces and requires the proper garments during service.
- [Bavli Zevachim 24a](https://www.sefaria.org/Zevachim.24a) — Discusses direct contact between the serving priest’s feet and the sanctified pavement.

| Detail | Text and application |
|---|---|
| **Michnasayim · linen breeches** | [Shmos 28:42–43](https://www.sefaria.org/Exodus.28.42) — Cover the body from the waist to the thighs under the outer garments.<br>[Rambam, Hilchos Klei HaMikdash 8:18](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.8.18) — Describes the cut for both ranks. The scene lists this hidden layer in the wardrobe. |
| **Kesones Tashbetz · patterned tunic** | [Shmos 28:39–40](https://www.sefaria.org/Exodus.28.39) — Specifies fine linen for the patterned tunic and tunics for the sons of Aharon.<br>[Rambam, Hilchos Klei HaMikdash 8:16–17](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.8.16) — Describes the check weave, ankle length and sleeves to the wrists for both ranks. |
| **Migbaas · wrapped linen head covering** | [Shmos 39:27–28](https://www.sefaria.org/Exodus.39.27) — Names the fine-linen caps.<br>[Rambam, Hilchos Klei HaMikdash 8:2](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.8.2) — Distinguishes the way the ordinary priest wraps his head covering. |
| **Avnet · embroidered sash** | [Shmos 39:29](https://www.sefaria.org/Exodus.39.29) — Combines fine linen with techeiles, argaman and scarlet in embroidery.<br>[Rambam, Hilchos Klei HaMikdash 8:1–2](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.8.1) — Describes the ordinary sash and the corresponding sash among the gold garments. |

**Reading used here.** Heights, individual faces, beard and side-lock styles, pleats, knots and hand poses are artistic. The hidden breeches are included in the garment list.

<a id="leviim_choir"></a>

### Levi’im · singers and musicians · הלויים המשוררים

Eight Levites play strings on the two platforms. Two further Levites stand watch in the outer court.

- [Divrei HaYamim I 15:16–22](https://www.sefaria.org/I_Chronicles.15.16) — Names Levites serving through song and instruments.
- [Bavli Arachin 11a](https://www.sefaria.org/Arakhin.11a) — Discusses the scriptural basis of song as Temple service.
- [Mishnah Tamid 7:3–4](https://www.sefaria.org/Mishnah_Tamid.7.3) — Describes the signal to sing and the psalms for the days of the week.
- [Rambam, Hilchos Klei HaMikdash 3:2–4](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.3.2) — Distinguishes gatekeepers, singers and instrumental accompaniment and specifies at least twelve singers.

**Reading used here.** The eight players illustrate accompaniment. A full singing complement is outside this scene. Tunics, wraps, borders and sashes are costume choices.

[Back to the index](#find-a-detail)

<a id="avodah"></a>

## Avodah · עבודת המקדש

<a id="avodah_ketores"></a>

### Ketores · incense service · הקטרת הקטורת

The Kohen Gadol holds a pan above the golden altar. Wisps rising from the coals mark the incense service.

- [Shmos 30:7–8](https://www.sefaria.org/Exodus.30.7) — Connects the morning and afternoon incense with tending the lamps.
- [Mishnah Tamid 6:2–3](https://www.sefaria.org/Mishnah_Tamid.6.2) — Separates spreading the coals from offering incense and describes withdrawal of the people.
- [Bavli Kerisos 6a](https://www.sefaria.org/Keritot.6a) — Discusses the incense mixture and its daily division.
- [Rambam, Hilchos Temidin UMusafin 3:1–9](https://www.sefaria.org/Mishneh_Torah,_Daily_Offerings_and_Additional_Offerings.3.1) — Describes twice-daily service, clearing the area, utensils, coals and the instruction to the High Priest.

**Reading used here.** The combined pan gesture compresses successive tasks. The nearby lamp and bread attendants represent other moments.

<a id="avodah_menorah"></a>

### Hatavas HaNeiros · tending the lamps · הטבת הנרות

A priest reaches toward a lamp with wick tongs and holds a small oil jug in his other hand.

- [Shmos 27:20–21](https://www.sefaria.org/Exodus.27.20) — Requires clear beaten olive oil and assigns the lamps to Aharon and his sons.
- [Shmos 30:7–8](https://www.sefaria.org/Exodus.30.7) — Links morning tending and lighting toward evening with the incense.
- [Mishnah Tamid 3:9, 6:1](https://www.sefaria.org/Mishnah_Tamid.3.9) — Describes the staged tending of the lamps.
- [Rambam, Hilchos Temidin UMusafin 3:10–12](https://www.sefaria.org/Mishneh_Torah,_Daily_Offerings_and_Additional_Offerings.3.10) — Discusses oil, replacement wicks, cleaning and rekindling.

**Reading used here.** The simultaneous flames and continuous motion illustrate the task. The figure stands at floor level beside the stepped stone.

<a id="avodah_shulchan"></a>

### Shabbos · renewal of the bread · סידור לחם הפנים

A priest holds a frankincense cup by the northern table, recalling the weekly change of bread.

- [Vayikra 24:5–9](https://www.sefaria.org/Leviticus.24.5) — Commands a fresh arrangement every Shabbos with pure frankincense.
- [Mishnah Menachos 11:7](https://www.sefaria.org/Mishnah_Menachot.11.7) — Describes the teams bringing in and removing the bread and cups.
- [Rambam, Hilchos Temidin UMusafin 5:1–6](https://www.sefaria.org/Mishneh_Torah,_Daily_Offerings_and_Additional_Offerings.5.1) — Describes the coordinated exchange and distribution.

**Reading used here.** One attendant represents a larger team. The cup in his hands is a teaching prop alongside the assembled display.

<a id="avodah_mizbeach"></a>

### Three fires and the daily Tamid · מערכות האש וקרבן התמיד

Three priests tend the wood and embers with billets and a rake. The largest fire burns on the east, with incense coals southwest and a reserve fire northwest.

- [Bamidbar 28:3–8](https://www.sefaria.org/Numbers.28.3) — Prescribes morning and afternoon daily offerings.
- [Vayikra 6:5–6](https://www.sefaria.org/Leviticus.6.5) — Requires fresh wood and a continuous fire.
- [Mishnah Tamid 2:1–5](https://www.sefaria.org/Mishnah_Tamid.2.1) — Describes raking ashes, preparing wood and arranging the fires.
- [Bavli Yoma 45a](https://www.sefaria.org/Yoma.45a) — Records differing counts of daily arrangements.
- [Rambam, Hilchos Temidin UMusafin 2:1–9](https://www.sefaria.org/Mishneh_Torah,_Daily_Offerings_and_Additional_Offerings.2.1) — Gives three daily arrangements and leaves the third location open.

**Reading used here.** Fire sizes, the northwest position, moving sparks, colours and the three simultaneous work poses belong to the film.

<a id="avodah_ramp"></a>

### Ascending the ramp · עלייה בכבש

Four priests face uphill on the southern incline. Two carry gold bowls and two have their hands free.

- [Mishnah Middos 3:3](https://www.sefaria.org/Mishnah_Middot.3.3) — Places the incline on the southern side.
- [Mishnah Tamid 5:5, 7:3](https://www.sefaria.org/Mishnah_Tamid.5.5) — Describes ascents in the course of service.
- [Rambam, Hilchos Beis HaBechirah 1:17](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.1.17) — Describes the step-free ascent from the south.

**Reading used here.** The four positions, alternating props and stride cycles demonstrate travel along the slope without specifying a procession.

<a id="avodah_mizrak"></a>

### Carrying the Mizrak · הולכת המזרק

Pairs of Kohanim carry bowls at the northern tables, inside the north gate, in the court and beside the ramp tables.

- [Shmos 27:3](https://www.sefaria.org/Exodus.27.3) — Includes basins in the altar equipment.
- [Mishnah Pesachim 5:5–6](https://www.sefaria.org/Mishnah_Pesachim.5.5) — Describes priests receiving and passing bowls of gold or silver in the Pesach service.
- [Rambam, Hilchos Beis HaBechirah 1:19](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.1.19) — Discusses provision of gold bowls.

**Reading used here.** The eight two-handed carrying poses illustrate vessel transport. The stations do not reenact the entire Pesach sequence.

<a id="avodah_kiyor"></a>

### Kiddush Yadayim VeRaglayim · קידוש ידיים ורגליים

Two Kohanim bend beside the laver. Each places his right hand over his right foot and his left hand over his left foot to wash together.

- [Shmos 30:19–21](https://www.sefaria.org/Exodus.30.19) — Requires washing hands and feet before entering or approaching for service.
- [Bavli Zevachim 19b](https://www.sefaria.org/Zevachim.19b) — Discusses the same-side hand and foot position and standing posture.
- [Rambam, Hilchos Bi’as HaMikdash 5:16](https://www.sefaria.org/Mishneh_Torah,_Admission_into_the_Sanctuary.5.16) — Describes bending while standing and sanctifying both sides together.

<a id="avodah_birchas_kohanim"></a>

### Birchas Kohanim · priestly blessing · ברכת כהנים

Two priests face east from the Ulam steps with hands raised above their heads.

- [Bamidbar 6:22–27](https://www.sefaria.org/Numbers.6.22) — Gives the blessing entrusted to Aharon and his sons.
- [Mishnah Tamid 7:2](https://www.sefaria.org/Mishnah_Tamid.7.2) — Places the blessing on the Ulam stairs and describes the height of the hands.
- [Bavli Sotah 38a](https://www.sefaria.org/Sotah.38a) — Distinguishes the Temple manner of blessing from practice elsewhere.
- [Rambam, Hilchos Tefillah UNesias Kapayim 14:9, 14](https://www.sefaria.org/Mishneh_Torah,_Prayer_and_the_Priestly_Blessing.14.9) — Places the Temple blessing after the morning Tamid and describes the raised hands.

**Reading used here.** The pair stands for the assembled priests. Finger spacing and small movements are animation choices.

<a id="avodah_chatzotzros"></a>

### Chatzotzros · priestly trumpet signals · תקיעת חצוצרות

Two Kohanim hold silver trumpets in front of the Levites. They recall the signals at the libation.

- [Bamidbar 10:2, 8–10](https://www.sefaria.org/Numbers.10.2) — Assigns the silver trumpets to the priests and connects them with offerings.
- [Mishnah Tamid 7:3](https://www.sefaria.org/Mishnah_Tamid.7.3) — Describes the two trumpeters, pouring, signal and song.
- [Bavli Sukkah 53b](https://www.sefaria.org/Sukkah.53b) — Counts the daily blasts associated with the morning and afternoon offerings.
- [Rambam, Hilchos Klei HaMikdash 3:5](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.3.5) — Discusses priestly trumpets and Levitical song on festivals and new moons.

**Reading used here.** The positions beside the Duchan and west-facing poses stage the relationship to the musicians.

<a id="avodah_guards"></a>

### Shomrei HaMikdash · watch and gates · שמירת המקדש

Two Kohanim stand inside the eastern entry and two Levi’im in the northern outer court. Their watchful poses recall the honour due the House.

- [Mishnah Middos 1:1](https://www.sefaria.org/Mishnah_Middot.1.1) — Lists three priestly and twenty-one Levitical watch locations.
- [Mishnah Tamid 1:1](https://www.sefaria.org/Mishnah_Tamid.1.1) — Describes the priestly night watches.
- [Rambam, Hilchos Beis HaBechirah 8:1–5](https://www.sefaria.org/Mishneh_Torah,_The_Chosen_Temple.8.1) — Explains the purpose, night duty and twenty-four positions.
- [Rambam, Hilchos Klei HaMikdash 3:2](https://www.sefaria.org/Mishneh_Torah,_Vessels_of_the_Sanctuary_and_Those_who_Serve_Therein.3.2) — Also assigns gate duties to Levites.

**Reading used here.** Four daytime figures illustrate the roles. They do not reproduce all twenty-four night stations.

[Back to the index](#find-a-detail)

<a id="film"></a>

## Film chapter references

Each time opens the viewer at the chapter’s first frame. The source line covers the subject of the shot. Time of day, movement, and the juxtaposition of different services belong to the film.

| Seconds | Chapter | Lower-third references |
|---:|---|---|
| [0](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=0&autoplay=0) | Dawn over the Mount of Olives | Yechezkel 43:1–5, 45:2 · Middos 2:1 · Beis HaBechirah 5:1 |
| [8](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=8&autoplay=0) | The Eastern Gate | Yechezkel 40:5–16, 22, 44:1–3 · Middos 2:3 · Yoma 38a |
| [15](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=15&autoplay=0) | The Outer Court | Yechezkel 40:17–19, 23, 27, 46:21–24 · Radak on 40:17 |
| [18](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=18&autoplay=0) | The Inner Court | Yechezkel 40:28–37, 44–47 · Middos 2:6 · Tamid 7:3 |
| [23](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=23&autoplay=0) | Fire and ascent | Yechezkel 43:13–17 · Middos 3:1–4 · Tamid 2:1–5 · Avos 5:5 |
| [32](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=32&autoplay=0) | Water and service | Shmos 30:18–21, 38:8 · Middos 3:6 · Yoma 37a · Zevachim 19b |
| [34.7](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=34.7&autoplay=0) | The northern service area | Middos 3:5 · Tamid 3:5 · Shekalim 6:4 · Beis HaBechirah 5:14 |
| [39](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=39&autoplay=0) | The entrance hall | Yechezkel 40:48–49 · Melachim I 7:15–22 · Middos 3:6–8 · Tamid 7:2 |
| [45](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=45&autoplay=0) | The Holy Place | Yechezkel 41:1–2, 16–25 · Melachim I 6:4, 29–35 · Middos 4:1 |
| [50.8](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=50.8&autoplay=0) | The golden lampstand | Shmos 25:31–40 · Menachos 28b–29a · Tamid 3:9 · Beis HaBechirah 3:1–12 |
| [55.7](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=55.7&autoplay=0) | Incense in the Holy Place | Shmos 28:2–39, 30:1–10 · Tamid 6:2–3 · Klei HaMikdash 8:1–3 |
| [60.8](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=60.8&autoplay=0) | The table of showbread | Shmos 25:23–30 · Vayikra 24:5–9 · Menachos 11:5–7 |
| [63.4](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=63.4&autoplay=0) | Beyond the curtain | Yechezkel 41:3–4 · Shmos 25:10–22 · Melachim I 6:20–28 · Yoma 53b |
| [70.2](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=70.2&autoplay=0) | Through the doors | Yechezkel 41:23–26 · Melachim I 6:31–35 · Middos 4:1 |
| [73.4](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=73.4&autoplay=0) | Water from the threshold | Yechezkel 47:1–12 · Yoma 77b–78a · Middos 2:6 |
| [85.5](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=85.5&autoplay=0) | The House at twilight | Yechezkel 43:10–12, 45:2 · Middos 4:6–7 · Sukkah 51b |

[Back to the index](#find-a-detail)
