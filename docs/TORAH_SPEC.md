# בית המקדש השלישי · The Third Beis HaMikdash

## What the model represents

This is one internally dimensioned interpretation of Yechezkel’s vision for a teaching film. [Rambam, Beis HaBechirah 1:4](https://www.chabad.org/library/article_cdo/aid/1007194/jewish/Beis-Habechirah-Chapter-1.htm) explicitly identifies the limits of our knowledge. Yechezkel describes the future House, leaves parts unexplained, and the builders in Ezra’s time combined elements of the vision with Solomon’s plan. Neither an exhaustive future blueprint nor a ruling on construction, access or service follows from that passage.

Read each dimension in one of three ways.

* **Vision** means a measure or relation in Yechezkel 40–48. Chapters 40–42 describe the precinct, 43 the altar and return of glory, 44–46 the gates, service and land, 47 the water and borders, and 48 the division of the land and city. The camera never equates the city gates with the six precinct gates.
* **Precedent** means the Mishkan, Solomon’s Temple, Second Temple practice or an identified commentator supplies a detail. Beis HaBechirah 1–6 covers the building, altar, furnishings, House, courts and level changes. Klei HaMikdash 1–10 covers sacred materials, service, personnel, vessels and garments.
* **Model** means a choice needed to draw the scene. Unless a source specifically measures them, all absolute coordinates, heights, finishes, internal subdivisions, poses, clearances and timings fall here. Source fields in [dimensions.ts](../src/data/dimensions.ts) refer to the object or practice. They do not authenticate every mesh parameter.

The explorer separates **Torah & Chazal Sources** (169 core entries, 210 total with addenda) from **Archaeological Context** (45 core entries, 117 total with addenda). Excavated sites and objects illustrate the historical setting. Only primary texts establish the sacred measurements and laws.

## Survey datum and arithmetic

One standard amah (a) = 6 tefachim = 24 etzbaos = **0.48 m** by the requested R. Chaim Naeh convention. One tefach = 0.08 m and one etzba = 0.02 m. A measured reed of six standard amos is 2.88 m in the scene. This is a chosen metric conversion. Ancient unit identification is a separate question.

Right-handed [X,Y,Z] has east toward Har HaZeisim at +X, west toward the Devir at −X, up at +Y, north at −Z and south at +Z. The origin is on the outer pavement datum directly below the altar centre. All API distances, coordinates and sizes use amos. Apply `amah(n)` or `meters([x,y,z])` once at the world boundary. The metric equivalent of every signed coordinate is that component × 0.48. An `Item` starts at the middle of its bottom face, with size in X,Y,Z order. Bounds have increasing endpoints. Abutting solids share a face. Never render a site reservation, clear interior, collider and its component meshes as separate opaque solids.

Yechezkel 45:2 and Middos 2:1 inform the 500 a / 240 m square. The reed readings of 42:16–20 could imply a much larger perimeter. We use the commissioned 500 **amos** and leave the surrounding open land of 45:2 outside this budget. The mount is not a survey of the extant platform.

### East to west through Z = 0

| Element | X faces a | X faces m | Depth a / m |
|---|---:|---:|---:|
| Outer east gate | 250 → 200 | 120 → 96 | 50 / 24 |
| Outer court | 200 → 100 | 96 → 48 | 100 / 48 |
| Inner east gate | 100 → 50 | 48 → 24 | 50 / 24 |
| Azarah | 50 → −50 | 24 → −24 | 100 / 48 |
| House, foundation included | −50 → −150 | −24 → −72 | 100 / 48 |
| Western clear yard, Gizrah | −150 → −170 | −72 → −81.6 | 20 / 9.6 |
| Binyan Achorai | −170 → −250 | −81.6 → −120 | 80 / 38.4 |
| **Total** | **250 → −250** | **120 → −120** | **500 / 240** |

50 + 100 + 50 + 100 + 100 + 20 + 80 = **500**. West margin = **0**. Adding a freestanding perimeter strip would require 506 a / 242.88 m. The western building therefore sits **on** the boundary masonry. Its floor is Y = 6 a / 2.88 m. The perimeter occupies X −250…−244 a below it and a plinth fills −244…−170 a. Above that course, 5 a / 2.4 m walls enclose 70 × 90 a / 33.6 × 43.2 m at X −245…−175 and Z ±45 a. Overall footprint 80 × 100 a / 38.4 × 48 m. The rear roof at Y 36 a / 17.28 m and this shared foundation are model choices. [Yechezkel 41:12–15](https://www.chabad.org/library/bible_cdo/aid/16139/showrashi/true) supports the dimensions. Rashi’s identification of the structure and Gizrah differs from treating them as an independent building and open yard.

### South to north through X = 0

| Element | Z faces a | Z faces m | Depth a / m |
|---|---:|---:|---:|
| Outer south gate | 250 → 200 | 120 → 96 | 50 / 24 |
| South court | 200 → 100 | 96 → 48 | 100 / 48 |
| Inner south gate | 100 → 50 | 48 → 24 | 50 / 24 |
| Azarah | 50 → −50 | 24 → −24 | 100 / 48 |
| Inner north gate | −50 → −100 | −24 → −48 | 50 / 24 |
| North court | −100 → −200 | −48 → −96 | 100 / 48 |
| Outer north gate | −200 → −250 | −96 → −120 | 50 / 24 |

50 + 100 + 50 + 100 + 50 + 100 + 50 = **500 a / 240 m**. The two tables are independent centreline budgets. A stair flight, platform or altar occupies space **within** a zone. The court measurement runs between gate faces, including the inner approach steps.

### Gates, retaining walls and levels

| Surface | Y a / m | Rise a / m | Basis |
|---|---:|---:|---|
| Approach outside mount | −3.5 / −1.68 | — | Model datum |
| Outer pavement | 0 / 0 | 7 × 0.5 / 1.68 total | 40:22,26 applied to east too |
| Inner court and gate | 4 / 1.92 | 8 × 0.5 / 1.92 total | 40:31,34,37 |
| House floor | 10 / 4.80 | 12 × ½ / 2.88 total | Rashi on Yechezkel 40:49 and Middos 3:6 |

[Yechezkel 40:49](https://www.chabad.org/library/bible_cdo/aid/16138/showrashi/true) gives the porch depth as 11 amos (5.28 m) and mentions the steps. Rashi counts twelve, as do Middos 3:6 and Rambam in Hilchos Beis HaBechirah 6:4. The House rises six amos above the Azarah (Yechezkel 41:8). In Bayis Shlishi the model keeps the whole run of Middos 3:6 as Bartenura explains it: nine treads of one amah and three landings (*rovadim*) on the fourth, seventh and twelfth steps, of 3, 3 and 4 amos, 19 amos in all (`ULAM_STEP_TREADS`). The foot of the steps is at x = −31 and the front of the Ulam at x = −50. All twelve rises measure ½ amah each, taking the flight from y = 4 to y = 10, 6 amos in all. The cheek walls break at the landings. Between the Mizbeach HaOlah (west edge x = −16) and the foot of the steps there are 15 amos.

The Kiyor stands between the Ulam and the Mizbeach, drawn south of the line between them (Middos 3:6, Zevachim 58b–59a, Rambam Beis HaBechirah 3:18), beside the south-west corner of the altar. It is clear of the steps (x = −31 to −50, |z| ≤ 12), of the altar (x ≥ −16) and of the Kevesh (x = −8 to 8). Its centre is (−24, 5, 16), and it occupies x = −26 to −22, z = 14 to 18. Its Kano and twelve spouts have the same centre, and the Muchni stands west of it at (−27, 4, 16). The washing places are at (−20.9, 4, 16) and (−24, 4, 19.1). The Magrefah (Tamid 5:6) lies north of the steps at (−24, 4, −10). The stream runs down the slot in the steps at z = 3, then runs south along the east foot of the steps and round the south-west of the Muchni and the washing place, at z = 22 to 22.5, on its way under the Kevesh to the court.

In both phases of Bayis Sheni (Ezra and Herod), the same 19-amah run extends from x = −32 to −51. Counted from the Azarah, the fourth, seventh and twelfth treads form the 3–3–4 landings (Bartenura on Middos 3:6, `SECOND_TEMPLE_TREADS`). The Kiyor stands at (−35, 16, 16.5), strictly between the front of the Ulam (x = −51) and the west face of the altar (x = −29). It is wholly south of the twelve steps of the Ulam, which are 24 amos wide on every rise (|z| ≤ 12), so the Muchni at x = −38.4 to −37.6, z = 14.7 to 18.3 touches no tread.

In Bayis Sheni the Cheil extends ten amos from the court walls to the Soreg (Middos 2:3). Its twelve half-amah treads occupy six amos of that width. The sources do not describe the entrances of the Soreg, so those of the model are illustrative. Each is ten amos wide, like the gate behind it (`SOREG_PORTALS` in `flythrough.ts`): in the east on the axis of the gates (z = −5 to 5), and in the north and the south before the gate of Ezras Nashim (x = 90.5 to 100.5). In the time of Herod there are more before the gates of the Azarah that can be reached from the Cheil, at x = −50 and −20 in the north and at x = −80, −50 and −20 in the south. The thirteen repaired breaches remain closed.

Those gates of the Azarah stand open, ten amos wide and twenty high (Middos 2:3), and their leaves lie against the sides of the passage. The floor of the Azarah is ten amos above the top of the Cheil, so a flight leads up along the wall on each side of each gate, half an amah up and half an amah on for each step (`AZARAH_GATES`). The sources do not describe these stairs. In Ezra’s model the northern and southern gates remain closed except for Sha’ar HaMayim, open on the south at x = −20. Its 10 × 10½-amah opening and the 14-amah width of Ezra’s Ulam doorway are reconstructions. Middos 2:3 and 3:7 give heights of twenty amos for ordinary gates and a width of twenty amos for the Ulam doorway in the later House.

In Bayis Sheni the twelve steps of the Chel rise half an amah each to the Ezras Nashim terrace, six amos above the surrounding pavement (Middos 2:3). In Bayis Shlishi the Inner Court has its own eight-step ascent at each gate (Yechezkel 40:31, 34, 37). The optional Soreg & Chel reading (`soreg_chel`, `soreg_chel_nashim`, `soreg_chel_rear`) therefore models the Chel inside the Soreg as a level marble promenade ten amos wide with a 0.25-amah kerb. The mesh and walker share the same strips and height from `dimensions.ts`.

All four corner chambers of Ezras Nashim are open to the sky (Middos 2:5, Metzudas David on Yechezkel 46:22). For the thirteen prostrations, Middos 2:3 counts the repaired breaches of the Soreg. Abba Yose ben Chanan in Middos 2:6 counts thirteen gates, including two small wickets flanking Nikanor. The model gives each wicket an illustrative opening of three by eight amos.

Walk mode uses the active Bayis Shlishi plan. The Soreg fence blocks passage between openings. With *Ezras Nashim* enabled, the court walls, corner chambers and balconies have their own colliders, and the fifteen semicircular steps are walkable.

Tosefos Yom Tov on Shekalim 6:3 discusses integrating the vision with Middos and refers to *Tzuras HaBayis* §12 in connection with omitting a western gate.

* [40:5–37](https://www.chabad.org/library/bible_cdo/aid/16138/showrashi/true) gives a one-reed perimeter section. Outer faces at ±250 a / ±120 m and inner faces at ±244 a / ±117.12 m define 6 a / 2.88 m thickness. Y 0…6 a is visible above the inner pavement. Backfill or retaining masonry reaches the lower exterior grade. Use `OUTER_FOUNDATIONS` and `GATE_FOUNDATIONS` for this zone. Perimeter segments stop at gate cheeks, which replace those sections. The west wall owns its two corners.
* Each gate is 50 × 25 a / 24 × 12 m. The model uses a 10 × 20 a / 4.8 × 9.6 m clear opening and a roof top 25 a / 12 m above its floor. Each gatehouse has three 6 × 6 a / 2.88 × 2.88 m guardrooms per flank and a 16 a *Ulam* pier facing the Outer Court: outer gates place their guardrooms at inward distances 6–12, 17–23 and 28–34 a with the *Ulam* on the inner end (40:15, 22, 26), whereas inner gates reverse this (*“ve’elamo el chatzer hachitzonah”*, 40:31, 34, 37) with the *Ulam* at the outer end (0–16 a) and guardrooms at inward distances 16–22, 27–33 and 38–44 a. Exterior steps run 1 a / 0.48 m each. Preserve the entire centre aisle. The 60-amah measurement in 40:14 has disputed application and is not assigned to the roof.
* The 30 chambers form ten per gated side on the raised Ritzpah. Four corner kitchens measure 30 X × 40 Z a / 14.4 × 19.2 m ([46:21–24](https://www.chabad.org/library/bible_cdo/aid/16144/showrashi/true)). North and south sacred chamber plots each occupy 100 × 50 a / 48 × 24 m. Three receding storeys flank a walk 10 a / 4.8 m wide, with all twelve House-facing windows per floor opening cleanly onto the 20-amah N/S *Gizrah* (`x = −150…−66`, `|z| = 30…50`) at `y = 0` as the Sanctuary plinth follows the 60-amah body and 100-amah Ulam wings (`SANCTUARY.bodyPlinth` + `SANCTUARY.ulamPlinth`, 41:10). A western cooking block is assigned to each side by symmetry. 42:1–14 and 46:19–20 leave the exact mirrored arrangement open.
* 40:38–47 gives the gate washing chamber (opening west toward the North Inner Gate *Eilim*, 40:38), eight slaughter tables (four inside the North Gate *Ulam*, two per side, 40:39, and four outside on the entrance shoulders, two per side, 40:40–42), hooks, two priestly chambers and the 100 a / 48 m square. The two priestly chambers sit beside the shoulders of the north and east gates facing **south** (`+Z`) and **north** (`−Z`) respectively (*“p’nei derech hatzafon”*, 40:44–46). The eight gate tables are a separate display from the eight marble tables north of the altar. The four expressly measured stone tables in 40:42 supply a repeated 1.5 × 1.5 × 1 a / 0.72 × 0.72 × 0.48 m module. The text allows other ways of relating the groups.

## Section through the House

[Yechezkel 40:48–41:26 with Rashi](https://www.chabad.org/library/bible_cdo/aid/16139/showrashi/true) and Middos 4:6–7 inform the following lower-storey section. Rashi on 41:13 counts the full foundation breadth to close the hundred.

| Element | X east → west a | Depth a / m | N–S clear extent or opening a / m |
|---|---:|---:|---|
| Front wall | −50 → −55 | 5 / 2.4 | default reading: 14 a / 6.72 m, ±7 / ±3.36 (Yechezkel 40:48 with Rashi and Radak). Option: 20 a / 9.6 m, ±10 / ±4.8 (Middos 3:7, Beis HaBechirah 4:8) |
| Ulam | −55 → −66 | 11 / 5.28 | ±10 / ±4.8 |
| Heichal jambs | −66 → −72 | 6 / 2.88 | opening ±5 / ±2.4 |
| Kodesh | −72 → −112 | 40 / 19.2 | ±10 / ±4.8 |
| Partition | −112 → −114 | 2 / 0.96 | opening ±3 / ±1.44 |
| Kodesh HaKodashim | −114 → −134 | 20 / 9.6 | ±10 / ±4.8 |
| West wall | −134 → −140 | 6 / 2.88 | across rear of Devir |
| Rear cell | −140 → −144 | 4 / 1.92 | ±10 / ±4.8 |
| Rear foundation | −144 → −150 | 6 / 2.88 | above ground 5 / 2.4 thick |

The front wall row gives the two readings of `shlishiUlamPortalWidth`. Yechezkel 40:48 gives a width of three amos on each side of the gate. Rashi and Radak read them as wall, which leaves 14 of the 20 amos open. This is the default `radak_14_amos` (`ULAM.opening`, ±7). The two three-amah pieces are `ULAM_PORTAL_CHEEKS`. The option `rambam_20_amos` leaves them out and opens the wall to ±10, as in the Second House. The geometry, the colliders of the walk and this table use the same constants.

**5 + 11 + 6 + 40 + 2 + 20 + 6 + 4 + 6 = 100 a / 48 m.** The exposed west wall ends at −149 a, one amah inside its footing. The Devir centre at (−124,10,0) a = (−59.52,4.80,0) m marks the structural Sanctuary datum `U`; the gilded interior floor slab sits at `U + 0.08` a (`10.08` a in Bayis Shlishi, matching `templeEras.ts`, `sequences.ts`, Unity, and Unreal), which is the floor datum of the Even HaShtiyah. Its three-etzba projection is 3/24 amah / 0.06 m (Yoma 5:2, 53b). The exact centre follows the commission. The stone’s historical location and footprint cannot be recovered from that Mishnah alone.

The monumental face is 100 a / 48 m wide and rises 100 a / 48 m above the floor to Y 110 a / 52.80 m. This adapts the overall Middos envelope. The Kodesh ceiling is Y 50 a / 24 m. The Devir ceiling at Y 30 a / 14.4 m completes the 20 a / 9.6 m cube of I Melachim 6:20. The clerestory is Y 38–46 a / 18.24–22.08 m. Cut the windows through the upper side walls. The outer mass in the collision model reserves the wings and upper storeys. It is not a prescription to bury the windows.

Yachin south and Boaz north follow the right and left convention looking out eastward, with 18 a / 8.64 m shafts, 12 a / 5.76 m circumference and 5 a / 2.4 m capitals (I Melachim 7:15–22, II Divrei HaYamim 3:17). Open cedar door leaves with gold, palms and cherubim fold alongside the doorway. The golden vine belongs over it (Middos 3:8). The two-amah partition follows 41:3 instead of the Second Temple’s one-amah uncertainty. The four-colour textile borrows from Shemos 26:31–33. The opening between gathered panels is a film device.

### Side chambers

The [commentaries on 41:6](https://he.wikisource.org/wiki/קטגוריה:יחזקאל_מא_ו) preserve different readings. Rashi gives five cells north, five south and one west per floor. Malbim additionally discusses paired subdivisions. The model counts eleven primary rooms per floor, **33 total**, and omits extra subdivisions. Radak and Metzudas David compare the ledges with Solomon’s construction. I Melachim 6:5–6 supplies the widening principle. Here 41:5 starts the rooms at 4 a rather than Solomon’s 5 a.

The wall recedes from 6 to 5 to 4 a / 2.88 to 2.40 to 1.92 m. Clear widths grow from 4 to 5 to 6 a / 1.92 to 2.40 to 2.88 m. The inner wall and cell together remain 10 a / 4.8 m. Side cells reach |Z| 20 a. Outer skins reach 25 a and the Munach gallery reaches 30 a. Each tier rises 7 a / 3.36 m including a 1 a / 0.48 m floor zone. The five lateral 12 a / 5.76 m bays use 2 a / 0.96 m intervening partitions to stay behind the porch. Rashi’s larger division of the longitudinal run is not imposed on this allocation. Use `TAIM.rooms` as clear spaces and reserve the rest of the band for returns, partitions and access.

### Earlier Sanctuaries

* **Mishkan.** The eight western boards include two full corner boards. The middle bars run end to end (Shemos 26:15–30). Fifty copper clasps join the goat-hair curtains (Shemos 26:11).
* **Shiloh.** The inner doors are gilded under [Constitution III.1](../CONSTITUTION.md). This finish follows the project’s rule for the inner sanctum.
* **Bamah Gedolah at Givon.** Moshe’s Ohel Moed and Betzalel’s bronze altar stood at Givon while David kept the Aron in a separate tent in Jerusalem (I Divrei HaYamim 16:37–42, 21:29, II Divrei HaYamim 1:3–6). The linen court measures 100 × 50 amos. Silver sockets support gold-covered acacia boards beneath four layers of coverings (Shemos 26–27). The inner room is empty. The opening in the Paroches allows study of that space. The Kodesh holds the Menorah to the south, the Shulchan with twelve loaves to the north and the incense altar east of them.
* **The ground of Shiloh and of the wilderness.** Beyond the summit of Tel Shiloh the hills follow satellite elevation data. The camp in the wilderness stands on a level plain with the measured mountains of the plain of er-Raha round it. This is an illustrative desert setting. The Torah does not fix which mountain is Har Sinai, and the Mishkan also stood in many other places.
* **Service and chronology.** Tzadok and his fellow Kohanim offer the Tamid, and Heiman and Yedusun lead the music. Kohanim sound the trumpets (Bamidbar 10:8). Private altars were permitted for certain offerings (Mishnah Zevachim 14:7). Nov and Givon together account for 57 years (Zevachim 118b, Rambam, Beis HaBechirah 1:2). The division of 13 years at Nov and 44 at Givon follows Yerushalmi Megillah, end of chapter 1. The model uses approximately 881–837 BCE in its traditional chronology. The first three scenes of Shlomo’s dream take place here. He then returns to Jerusalem before the Aron (I Melachim 3:4–15).
* **Archaeological Context.** The 11.3 m diameter pool and descending stair evoke the rock-cut shaft excavated at el-Jib by James B. Pritchard in 1956–1962. The 79 treads descend around the open shaft (10.8 m deep) and through a rock-cut tunnel to a spring-fed water chamber. Pritchard reports a water table 24.4 m below the rim. The model retains an approximate 24.6 m descent, with an illustrative division of the steps, passage alignment, vault, lighting and drawing ledge. This is the Great Pool stairwell, distinct from the separate 93-step passage to the village spring (J. B. Pritchard, *The Water System of Gibeon*, 1961). The shape of the hill of el-Jib and of the hills round it, with Nabi Samwil to the south, follows satellite elevation data (NASA SRTM). The court stands on the summit, the pool with its curb, two vats and 18 rock-cut wine cellars lies on a rock terrace below it, and houses and terraces cover the slope between. The place of the court, its distance from the pool, the houses, the terraces and the paths are illustrative. The excavation establishes no dimensions or location for the Ohel.
* **Bayis Rishon.** The two gold-clad olivewood *Keruvim* span exactly 20 amos together, wingtip to wingtip (I Melachim 6:23–28). The model derives the radius of the *Yam Shel Shlomo* from its 30-amah circumference, giving exactly `15 / π` amos (I Melachim 7:23–26).
* **Bayis Sheni.** The three priestly watch posts are *Beis Avtinas*, *Beis HaNitzotz* and *Beis HaMoked* (Middos 1:1). Four separate chambers occupy the corners of *Beis HaMoked*. The southwest holds lambs, the southeast is for making the showbread, the northeast houses the hidden altar stones and the northwest leads down to the bath (Middos 1:6).

#### Bayis Sheni: the six chambers of the Azarah and *Lishkas HaGazis*

The six chambers stand in the eastern Azarah, between the gates and the east wall (Middos 5:3–4). Positions in the table are the default reading, `middos`. Widths along x, and the 12-amah depth of five of the rooms, are **Model** choices.

| Chamber | X a | Side | Notes |
|---|---:|---|---|
| *Lishkas HaMelach* | +3 → +23 | north | Five steps rise from *Ezras Yisrael* (y = 13.5) to its door at x = 13 (floor y = 16) |
| *Lishkas HaParvah* | −13 → +3 | north | The bath of the *Kohen Gadol* is on its roof, centred at x = −5 |
| *Lishkas HaMedichin* | −42 → −26 | north | |
| *Lishkas HaGazis* | +3 → +23 | south | Passes through the wall of the Azarah |
| *Lishkas HaGolah* | −13 → +3 | south | The well and its wheel |
| *Lishkas HaEtz* | −42 → −26 | south | |

* **Half *Kodesh*, half *Chol*.** *Lishkas HaGazis* reaches 9 amos into the Azarah and 9 amos outside the line of its wall (z = 67.5). It has a door to each side, because half of it was holy and half was not (Yoma 25a, Beis HaBechirah 5:17). A red line on the floor marks the border. Nobody sits in the holy half.
* **The Sanhedrin.** The benches form half a ring of three tiers, “like half of a round threshing floor” (Sanhedrin 4:3). A way 4 amos wide leads through them to the outer door. Thirty-five elders sit on each side of it, and the *Nasi* has a chair in the middle.
* **The way from the *Chel*.** Outside the outer door a landing at y = 16 leads to a flight of twenty half-amah steps on each side, along the wall. Each flight ends on a terrace at y = 6, the top of the twelve steps of the *Chel*. A parapet runs along the open side. The sources do not describe these stairs (**Model**).

These toggles show other readings of the Second House. `heichalDoors` also applies to Bayis Shlishi, and `ulamRovadin` also applies to Ezra’s House.

| Toggle | Default | Other reading |
|---|---|---|
| `heichalDoors` | `tanna_kamma`: four leaves of five amos (Middos 4:1, Beis HaBechirah 4:7) | `rabbi_yehudah`: eight folding half-leaves of 2½ amos, all within the doorway (Middos 4:1, Yechezkel 41:24) |
| `lionFootprint` | `stepped`: the Ulam is 100 amos wide and the House behind it is 70 (Middos 4:7) | `rambam_taper`: the long walls lean in evenly from 100 amos wide at x = −73 to 94 at x = −151, which is 3 amos in 78 on each side (Rambam, Commentary to Middos 4:7). The 94 is a **Model** choice |
| `sheniChambersOrder` | `middos`: the order in the table above | `rambam`: the two sides change places (Beis HaBechirah 5:17). *HaGazis* is in the north, its inner door is at x = 18 and its outer door at x = 8, and its western half (x = 3 to 13) is the *Chol* half |
| `ulamRovadin` | `stair_landings`: the *Rovadin* are landings of 3, 3 and 4 amos in the stair, on the fourth, seventh and twelfth steps (Middos 3:6, Bartenura) | `rambam_wall_bands`: twelve equal steps, with the *Rovadin* as bands on the walls of the Ulam (Rambam, Commentary to Middos 3:6, Beis HaBechirah 4:9) |
| `evenHashtiyah` | `center`: *Even HaShtiyah* and Ark stand at the centre of the *Kodesh HaKodashim* (X = −124) | `rambam_west`: shifts the stone, Ark, Cheruvim and relics 5 amos west (X = −129) while stretching the poles to press the *Paroches* (Beis HaBechirah 4:1, Yoma 54a). The 5-amah numeric offset is a **Model** reconstruction |
| `taimPlan` | `row_cells`: five rooms in a row east-to-west on each flank, five-door room on ground floor | `rambam_nested`: five nested parallel hollow spaces (`6 / 6 / 5 / 3 / 5 = 25` a per flank × 3 storeys = `15 N + 15 S + 8 W = 38` *Ta'im*), five-door cell on the middle storey above the *Mesibah*, *pishpesh* entry west to X = −100, and exterior *Yetzi'im* galleries (`5 / 6 / 7` a) inside the tapered flanks (≤ 42 a). Coupled to `lionFootprint: 'rambam_taper'` (Beis HaBechirah 4:5–11, Commentary to Middos 4:3) |
| `sheniAliyahProfile` | `unified_70`: the outer walls go up to the full height of the House, and the way from the *Mesibah* to the *Aliyah* runs inside them (Rambam, Commentary to Middos 4:5). That the outer walls reach the full height is a **Model** inference from this. The roof deck is at y = 112, which is 96 amos above the *Azarah* and 90 above the floor of the House. The *Ma’akeh* of 3 amos and the *Koleh Orev* of 1 make 100 (Middos 4:6–7) | `stepped_taim_roof`: one walks over the roofs of the *Ta’im* along the north, the west and the south to the south door of the *Aliyah*, “between the *Kodesh HaKodashim* and the *Heichal*”. Within the door stand two poles, thick below and thin above, with rungs between them, in line with the *Amah Traksin* (Middos 4:5, R’ Shemayah there). The doorway is x = −114 to −111.5, and the poles stand at x = −113.5, z = 7.7 and 8.9. The *Aliyah* rises alone behind the Ulam. These are a **Model** choice, since no source gives a measure: the level roofs 45 amos above the floor (y = 67), the walls at x = −140 and z = ±16 that make the *Aliyah* 32 amos wide, the 3-amah *Ma’akeh* of the lower roofs, and the low wall round the stair. In both readings the ends of the boards that part the floor of the *Aliyah* between the *Heichal* and the *Kodesh HaKodashim* (Middos 4:5) are 0.16 amah high, which is a **Model** choice too: no source gives their height. The Rosh has the poles outside the door, with footholds carved in them. Tiferes Yisrael (Yachin and Boaz on Middos 4) describes another form that is not modelled: roofs that slope down to the south and end below the 40 amos of the *Heichal*, a second ramp over the southern roofs, and a wall of four amos above them. The outer upper *Paroches* is drawn back to z = 6.2 over its full height here, to leave the poles free (**Model**). It needs `lionFootprint: 'stepped'` and `taimPlan: 'row_cells'`: choosing it selects both, and choosing the tapered plan or the nested *Ta’im* returns to `unified_70` |

* **Azarah *Amah* Blood Drainage Channel (`bayis_sheni` & `bayis_sheni_ezra`):** A 1-amah recessed marble gutter drains the SW *Shitin* tributary (`x ∈ [-29.6, -28.6], z ∈ [19.5, 50.5]`) into the E–W *Amah* (`z ∈ [49.5, 50.5], x ∈ [-51.0, 10.0]`) to a grated culvert at the Duchan toward the Kidron Valley (Middos 3:2, Beis HaBechirah 2:11–12).
* **Walkable *Beis HaMoked* & Underground *Beis HaTevilah* (`bayis_sheni`):** A hollow pierced pendentive ring (`rIn = 8.8`) opens into an inward-facing drum and ribbed dome. From the NW stairwell cutout (`[-88.8, -86.2] × [-76.8, -71.75]`), a 3-flight *Mesibah* descends below the Herodian esplanade (`y = -8.55`, vault crown `-2.2`) through a lamp-lit winding corridor into the vaulted *Beis HaTevilah* (`[-108, -96] × [-106, -92]`, sunken *mikveh*, warming hearth, and private alcove; Middos 1:9, Tamid 1:1).
* **Walkable Levi'im Instrument Vaults (`bayis_sheni`):** Both vaulted stores beneath *Ezras Yisrael* (`x ∈ [16, 25], |z| ∈ [15, 26]`) open into *Ezras Nashim* through four arched doorways (`|z| = 17.5 ± 1.9, 23.5 ± 1.9`), paved in marble with cedar shelves, harps, lyres, bronze cymbals, and wall oil-lamps (Middos 2:6).

#### Bayis Shlishi: optional Ramchal (*Mishkanei Elyon*) readings

Two optional, non-default toggles model Ramchal’s distinctive architectural readings of Yechezkel 40–42 in *Bayis Shlishi* (bundled with his compatible court and mount readings in the optional `ramchal_mishkanei_elyon` preset; default solids and existing presets remain unchanged):

| Toggle | Default | Optional Ramchal reading |
|---|---|---|
| `gateEilim` | `gatehouse`: gatehouse pilasters rise to the 25-amah roof (Yechezkel 40:9, 16, 21) | `sixty_amos`: twelve pillars (`GATE_EILIM`, 2 × 2 × 60 amos) with palm reliefs stand 6½–8½ amos from each gate axis at the Ulam ends of all six outer and inner gates (Yechezkel 40:9, 14, 16; Ramchal, *Mishkanei Elyon* 1:4, 2:2). Gatehouse roof height (25 a) and palm spacing are **Model** choices |
| `lishkosHakodesh` | `two_rows`: a 100-amah row and a 50-amah row flanking a 10-amah walk on each side, with north and south priestly kitchens (Yechezkel 42:1–8, 46:19–20) | `ramchal_pillars`: one 100 × 50 amah three-storey block on each side (`LISHKOS_RAMCHAL`, x −150…−50, \|z\| 55–105) with a 5-amah lane beside *Beis HaChalifos*, three 4-amah wall-embedded *Atikim* pillars per long wall carrying the narrower top storey, and the priestly cooking place in the north only (Yechezkel 42:3, 5–6; Ramchal, *Mishkanei Elyon* 1:8–10). Storey heights (8 a), top setback (2 a), and pillar thickness are **Model** choices |
| `beisHaChalifosMode` | `active_niches` shows a knife compartment for each of the 24 watches (*Middos* 4:7, Rashi on *Yoma* 36a, Tiferes Yisrael on *Middos* 4:7). Only Herod’s Temple seals Bilgah’s window (*Sukkah* 5:8, 56a–b). The equal north/south division and three tiers of cedar trays are model choices. | `with_genizah` adds separate storage for damaged knives. *Meleches Shlomo* on *Middos* 4:7 identifies the place specified by Rambam, *Klei HaMikdash* 1:15, with this room. The closed coffer is illustrative. |

## Keilim and service areas

Positions below are base centres unless otherwise specified. The exported children of `KEILIM` carry the individual positions and component sizes. Array entries representing ornament points or fire centres have no implied solid volume.

| Assembly | Anchor a | Anchor m | Design and evidence |
|---|---|---|---|
| Aron HaBris | (−124,10.125,0) | (−59.52,4.86,0) | 2.5 N–S × 1.5 E–W × 1.5 high a / 1.2 × 0.72 × 0.72 m. Gold over acacia. One-tefach Kapores, two integral Cheruvim and poles. Shemos 25:10–22, 37:1–9, Sukkah 5a |
| Solomon’s Cheruvim | (−126,10,±5) | (−60.48,4.80,±2.4) | Two olivewood figures clad in gold. Each stands 10 a / 4.8 m high, with two 5 a / 2.4 m wings. Inner tips meet, outer tips reach walls. I Melachim 6:23–28 |
| Menorah | (−99,10,6.5) | (−47.52,4.80,3.12) | Hammered gold, 18 tefachim = 3 a / 1.44 m to lamp seats; 12 tefachim = 2 a / 0.96 m N–S span, seated 2½ amos clear of the south wall (*Yoma* 33b, *Menachos* 99a). Seven lamps, 22 goblets, 11 knops, nine flowers. Three-step stone, tongs and scoop. Shemos 25:31–40, 37:17–24, Menachos 28b–29a, Tamid 3:9 |
| Shulchan | (−99,10,−7) | (−47.52,4.80,−3.36) | Gold over acacia, 2 × 1 × 1.5 a / 0.96 × 0.48 × 0.72 m. Long axis east–west, seated 2½ amos clear of the north wall (*Yoma* 33b, *Menachos* 99a). Four forked supports and two stacks of six loaves of *Lechem HaPanim*. The two *Bazichei Levonah* stand on the tabletop beside the stacks, in the two-tefach gap between them (Beis HaBechirah 3:14, Temidin UMusafin 5:2). Shemos 25:23–30, Vayikra 24:7, Menachos 11:5–7 |
| Incense altar | (−95,10,0) | (−45.6,4.80,0) | Gold over acacia, 1 × 1 × 2 a / 0.48 × 0.48 × 0.96 m, four horns, two carrying rings (Shemos 30:4), gold rim, coals and aromatic smoke. Shemos 30:1–10, Yoma 33b |
| Outer altar | (0,4,0) | (0,1.92,0) | Whole stones with a lime finish. See the separate altar section below. |
| Kiyor and Kano | (−24,5,16) basin | (−11.52,2.4,7.68) | Bronze stand from Y 4 a / 1.92 m. Twelve taps and a Muchni represented by a wheel. Shemos 30:18–21, 38:8, Yoma 3:10, 37a |
| Ulam bread tables | (−63,10,−7), (−61,10,7) | (−30.24,4.80,−3.36), (−29.28,4.80,3.36) | Fresh loaves on marble to the northwest, removed loaves on gold to the southeast. The material/service sequence comes from Menachos 11:7 and Beis HaBechirah 3:16. The compass positions are staged. |

**Ark contents and associated relics.** The model chooses the inside-scroll reading of Bava Basra 14a, beside the two Luchos. The manna jar and Aharon’s staff stand separately alongside the stone. Yoma 52b and [Beis HaBechirah 4:1](https://www.chabad.org/library/article_cdo/aid/1007197/jewish/Beit-Habechirah-Chapter-4.htm) discuss concealment. A visible restored Ark with both sets of Cheruvim is an interpretive composite. The finish of the tablets, staff, scroll covering and jar and the display positions are artistic choices.

**Light and bread.** The lamp branches are straight segments following the [Rambam drawing tradition and R. Avraham’s description](https://www.chabad.org/therebbe/article_cdo/aid/148170/jewish/The-Design-of-the-Menorah.htm) associated with Peirush HaMishnayos Menachos 3:7. The ornament arrangement follows [Beis HaBechirah 3:1–16](https://www.chabad.org/library/article_cdo/aid/1007196/jewish/Beit-Habechirah-Chapter-3.htm). Branch spread and exact ornament centres are model choices. Each stack of U-profile bread has 3 + 3 + 3 + 3 + 2 = 14 half-tubes between loaves, 28 total. The eastern offset of the incense altar is 4 a / 1.92 m. We use the Torah’s golden altar as the familiar service vessel. The wooden, table-like object of 41:22 measures 3 a high by 2 a long / 1.44 by 0.96 m and poses an identification problem. Its measurements are not applied to the gold altar.

### Mizbeach HaOlah and Kevesh

[Yechezkel 43:13–17 with Rashi](https://www.chabad.org/library/bible_cdo/aid/16141/showrashi/true), Middos 3:1–5 and [Beis HaBechirah 2:5–15](https://www.chabad.org/library/article_cdo/aid/1007195/jewish/Beit-Habechirah-Chapter-2.htm) give the altar profile. Rambam measures the two setbacks (*kenisos*) with five-tefach units (`5/6` a each side), yielding exact widths of **32 a** (Yesod), **30⅓ a** (`30 a + 2 t = 14.56 m`, Sovev), **28⅔ a** (`28 a + 4 t = 13.76 m`, Hearth deck), and **24⅔ a** (`24 a + 4 t = 11.84 m`, fire area). *Peirush HaMishnayos Middos* 3:1 explains that the Mishnah’s `30`, `28` and `24` are rounded nominal labels. The rendered model uses the exact five-tefach setbacks and handbreadth heights across *Bayis Shlishi*, *Bayis Sheni*, *Bayis Sheni Ezra*, *Keilim Studio* and *WalkGround*.

| Face | Exact width a / m | Above court in tefachim | Absolute Y a / m |
|---|---:|---:|---:|
| Yesod top | 32 / 15.36 | 5 | 4⅚ / 2.32 |
| Chut HaSikra centre | 30⅓ / 14.56 | 29 | 8⅚ / 4.24 |
| Sovev top | 30⅓ / 14.56 | 35 | 9⅚ / 4.72 |
| Hearth deck | 28⅔ / 13.76 | 53 | 12⅚ / 6.16 |
| Four hollow horns, each | 1 / 0.48 | 58 | 13⅔ / 6.56 |

* The Yesod projects along the whole north and west and returns just 1 a / 0.48 m along east and south. Do not draw a square slab with a little southeast notch. Two Shitin openings lie in the southwest (`z = 15.38, 15.78` inside the `5/6`-amah ledge), feeding the 1-amah Azarah *Amah* drainage channel in *Bayis Sheni* and *Ezra*. Keep their drainage separate from the prophetic water.
* Three wood arrangements, a central Tapuach and a vertical smoke column borrow from Tamid 2, Yoma 45a, Avos 5:5 and Yoma 21b. Fire radii and the third location serve the film.
* The southern ramp projects 32 × 16 a / 15.36 × 7.68 m horizontally. Its main ascent runs from Z 46.3733 (`46⅓ + 0.04`) to 14.3733 (`14⅓ + 0.04`) a. The 0.04 a / 19.2 mm gap visualises separation. Its sloped underside clears the `15⅙` Sovev ledge. Extrude `KEVESH.profile` across X ±8 a. `rampY(z)` places feet on its inclined face. Two narrow branches reach the Yesod (`z = 16.04`) and Sovev (`z = 15.2067`). Two tables stand west of both ramps at X −18 a / −8.64 m, marble for portions and silver for vessels.
* Yochanan Kohen Gadol instituted the rings (Sotah 48a). North of the altar the 24 rings use six rows of four by default, the first opinion in Middos 3:5 (Beis HaBechirah 5:14). Four rows of six, the Mishnah’s “some say”, is the Shittah option. Eight marble tables and eight low pillars with cedar caps and hook levels follow Middos 3:5 and Tamid 3:5. The grid spacing and the model’s orientation of the rows are choices.
* The split Duchan leaves the central aisle open. Six Kinoros and two Nevalim are held by the eight visible musicians. Two silver Chatzotzros belong to priests. Mizrakim rest on the silver table. The Magrefah north of the Ulam steps marks Tamid 5:6. Its exact form is uncertain. This is a sample of performers, without asserting a full Levitical complement (Arachin 2:5–6, Klei HaMikdash 3).

## Surface schedule

Hex values are sRGB art direction. Use shallow alternating course offsets within the wall envelope, catching highlights without reducing clear openings. Sukkah 51b and Bava Basra 4a preserve variant descriptions of Herod’s marble and the wave-like effect of the courses. The film selects the three-stone version. Exact mineral names and colours remain uncertain.

| Material | sRGB | Use and precedent |
|---|---|---|
| Shish, Kachal, Marmora · Rashi | #92C3A2 · #6598CD · #FFFCED | Green, blue and white courses, relief 0.08 a / 38.4 mm |
| Shish, Kachal, Marmora · Rabbeinu Gershom | #FFFCED · #2F2D33 · #BEAFA4 | White, black and mottled courses. Both palettes omit Kachal in the two-stone reading. |
| Limestone | #E7DCC5 | Pale dressed stone and altar finish, Beis HaBechirah 1:13–16 |
| Gold, silver | #F4C458 · #CED8DF | Vessels, doors, trumpet metal, Shemos 25–30 and Bamidbar 10:2 |
| Bronze | #B87943 | Pillars, basin and eastern doors. The Corinthian-bronze look adapts the exceptional copper alloy tradition of Yoma 38a concerning Nicanor’s doors from Alexandria. The gates are not identified historically. |
| Cedar, olivewood, acacia | #905234 · #BD9157 · #985B37 | Carved panels, large figures, vessel cores, I Melachim 6 and Shemos 25 |
| Techeles, Argaman, Tolaas Shani, linen | #234CA4 · #783474 · #B42238 · #FFF8E8 | Paroches and embroidery, Shemos 26:31, 28, 36:35, 39 |
| Water, ash, coals, flame, bread | #86D9DD · #A4998B · #492C27 · #FF9B28 · #D49B54 | Cinematic colours for Yechezkel 47, Tamid 2 and Vayikra 24 |

## Avodah, offerings and the ten levels of Kedushah

The 24-hour Jerusalem solar clock in `avodahSchedule.ts` selects the sky and active service stations across all seven eras. Morning *Tamid* begins at 05:30, midday offerings at 09:00, afternoon *Tamid* at 14:30, evening lamps at 17:15 and the night watch at 19:00. The watch continues until 05:30. These are illustrative scheduling boundaries for the order of service (Tamid 1–7, Shemos 30:7–8, Bamidbar 28:4).

The eight stages of *Seder HaKorbanos* compare several offerings. The visitor follows *semichah* and slaughter of the *Olah*, the two throws reaching four sides, the outer *Chatas*, the inner *Chatas*, flaying and salting, waving with *Shelamim* and *Todah*, the handful from a *Minchah*, and *melikah* for birds. Classroom and Realistic views show the same procedures at different levels of detail (Vayikra 1–7, Zevachim 5–6, Menachos 1 and 5, Middos 3:2 and 3:5, Shekalim 6:4, Tamid 4:3).

The ten levels of *Kedushah* distinguish access, slaughter and eating (Keilim 1:6–9, Zevachim 5:1–8). For animal offerings in Jerusalem, *Kodshei Kodashim* require slaughter in *Tzafon*, north of the altar. Male Kohanim eat the permitted portions in the Azarah. The *Olah* has no edible portion. *Kodashim Kalim* may be slaughtered throughout the Azarah and eaten in purity within Jerusalem’s walls, subject to each offering’s rules. The model changes the eating boundary to the camp of Israel for the Mishkan and to places overlooking Shiloh for that era (Zevachim 14:4, 14:6).

## Water, people and cinematography

**Chizkiyahu’s Tunnel** is archaeological context. II Melachim 20:20 and II Divrei HaYamim 32:30 describe the waterworks. Berachos 10b and Pesachim 56a record the Sages’ objection to stopping the Gihon. The Shiloach inscription gives 1,200 amos from spring to pool. The [model route](../src/data/chizkiyahuTunnel.ts) follows [the plan in figure 1b](https://www.scirp.org/pdf/ad_2022042814140503.pdf) from the surveyed spring to the surveyed mouth. Its 533 m channel runs from (52, −107.00, 552) to (−134, −107.32, 797) in world metres at every amah setting. The last bend stays up to 25 m north of its real line, where the hill of the model covers it. The great stepped pool lies south-east of the mouth, with its middle at (−85.1, 840.6). The channel bed is 44 cm below its coping. The open channel from the mouth to the pool, the paved court beside it, the springhouse, local grading and lamp positions are estimates. The same stations trace the underground route in Bayis Rishon, Ezra and Bayis Sheni. Search for “Siloam Tunnel” to walk upstream from the pool.

[Yechezkel 47:1–12 and Rashi](https://www.chabad.org/library/bible_cdo/aid/16145/jewish/Chapter-47.htm) place the source below the threshold on the right, flowing east south of the altar. `WATER_PATH` is a 23-point world polyline from (−69,9.9,3) a / (−33.12,4.752,1.44) m to (425,−52,26) a / (204,−24.96,12.48) m, rendered continuously from the Heichal *miftan* channel (`x = −69`) through the Ulam, twelve steps, Azarah and both east gates (with the optional `devir_origin_wide` reading tracing from the Devir threshold at `x = −113.8` while keeping outer kerbs strictly clear of `|z| = 5.0` inside both east gates). Its first four points hold Z = 3 straight through the porch and steps to X = −31 before the turn around the Kiyor. Conceal the crossing beneath the ramp and side ramps at Z 20 a / 9.6 m. The centreline then returns to Z 3 a / 1.44 m inside both east gate passages. The exit through the eastern gates follows Metzudas David on 47:1. Radak on 47:2 and Malbim on 47:2 have the water appear at the southern shoulder of Har HaBayis, and R. Eliezer ben Yaakov connects it with Sha’ar HaMayim on the south of the Azarah (Middos 2:6). The culverts and Kidron terrain are model choices. The distant stages of increasing depth in 47:3–5 lie beyond the camera’s local terrain.

`KOHANIM_STATIONS` has 25 ordinary priests, one Kohen Gadol and ten Levi’im including eight musicians. Rotate around Y in radians from local +Z. North = π, south = 0, east = π/2 and west = −π/2. [Klei HaMikdash 8–10](https://www.chabad.org/library/article_cdo/aid/1008233/jewish/Klei-Hamikdash-Chapter-8.htm) informs the four and eight garments. The Levi’im’s clothing is illustrative. Poses combine different moments for teaching. In an actual incense service others withdraw (Tamid 6:3). No figure crosses the Paroches. The gold garments depict ordinary incense service, distinct from the special white garments of Vayikra 16.

The virtual camera can see through open doors and a gathered curtain. [44:1–3 and Rashi](https://www.chabad.org/library/bible_cdo/aid/16142/showrashi/true) discuss a closed eastern gate, interpreted in Middos 4:2, Rambam (Beis HaBechirah 4:6), Rashi and Metzudas David as the southern wicket of the Heichal. Radak on 44:1 gives the gate of the Heichal itself as the plain sense. Malbim on 44:1–2 reads it as the eastern gate of the outer court, and the sealed Outer East Gate in the model’s stories follows him. The inner east gate also has opening times in 46:1. Neither the cinematic route nor the staged activities describe permission to enter sacred areas.

Use `sampleFlythrough(seconds)` on the **global** route for both position and look target. The 58 timed knots yield a continuous cubic Hermite curve with no component overshoot. Restarting the spline at chapter boundaries or fitting a different curve invalidates the check. `FLYTHROUGH_CHAPTERS` carries the bilingual captions and citations. `POI_LIST` supplies 18 interactive anchors, some of which deliberately indicate an object’s interior.

| Seconds | View |
|---|---|
| 0–8 | Dawn across the Kidron Valley |
| 8–15 | Descent and east gate |
| 15–18 | Outer pavement |
| 18–23 | Inner gate and court |
| 23–31 | Fire, ramp and ascending priests |
| 31–39 | Basin and northern service area |
| 39–45 | Ulam steps and pillars |
| 45–50 | Incense and the Kohen Gadol |
| 50–59 | Lampstand and bread |
| 59–68 | Curtain, Ark and Cheruvim |
| 68–85.5 | Turn east and follow the spring |
| 85.5–90 | Twilight orbit |

### Verification and limits

Run from the repository root with Node supporting TypeScript stripping and the local TypeScript compiler.

```sh
node_modules/.bin/tsc --ignoreConfig --strict --noUncheckedIndexedAccess --noUnusedLocals --noUnusedParameters --noEmit --skipLibCheck --target ES2022 --module ESNext src/data/dimensions.ts
node --input-type=module -e "import {validateBlueprint} from './src/data/dimensions.ts'; const issues=validateBlueprint(240); console.log(issues); process.exitCode=Number(issues.length>0)"
```

An empty list means the centreline budgets close, tested plots have no volume overlaps, station envelopes clear each other and the listed solids, and 21,601 poses pass at 240 Hz. Camera and target use a clearance box with half-width 0.25 a / 0.12 m against architecture. The eye also checks equipment, the main and side ramps and people. Targets may point at objects. Standing envelopes use half-width 0.44 a / 0.2112 m and height 3.7 a / 1.776 m. Checks concern the exported layout. They cannot certify final triangles, animated limbs, shader displacement, sightline occlusion or a renderer’s near plane. Keep the camera near plane small enough for that clearance and verify again after mesh integration.
