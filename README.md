# בֵּית הַמִּקְדָּשׁ הַשְּׁלִישִׁי — The Third Beis HaMikdash (3D Model & Cinematic Fly-Through)

[**Explore the interactive model**](https://shliachtx.github.io/third-beis-hamikdash-3d/) · [**Watch the 90-second film (MP4)**](media/third-beis-hamikdash-flythrough.mp4) · [**Read the architectural study**](docs/TORAH_SPEC.md)

[![Dawn over Har HaBayis from the Mount of Olives, looking west across the Kidron Valley](docs/renders/01-dawn-mount-of-olives.png)](https://shliachtx.github.io/third-beis-hamikdash-3d/)

At dawn the camera looks west from Har HaZeisim. The two eastern gates line up with the altar, the porch and the doors of the Heichal. On the return journey, follow the water in the opposite direction. It emerges beneath the threshold, passes **south of the altar** and flows east toward the Kidron Valley.

This Three.js model offers one way to study Yechezkel’s vision in three dimensions. The film has sixteen chapters with Hebrew and English titles. In **Explore**, the Inspector connects eighteen places and objects to their measurements and sources.

> **How to read the reconstruction**  
> Rambam explains in *Hilchos Beis HaBechirah* 1:4 that parts of the future House remain obscure. The model distinguishes the prophet’s measurements, precedents from earlier sanctuaries and choices made for the film. It offers no ruling about construction, entry or the order of the avodah.

## Visual gallery

| [The Ulam and the doors of the Heichal](docs/renders/04-ulam-and-heichal-vista.png) | [The Kohen Gadol in Bigdei Zahav](docs/renders/06-kohen-gadol-bigdei-zahav.png) |
|:---:|:---:|
| ![Approach to the sanctuary](docs/renders/04-ulam-and-heichal-vista.png) | ![The breastplate and golden forehead plate at the incense altar](docs/renders/06-kohen-gadol-bigdei-zahav.png) |
| **The Menorah and its attendant** | **The Aron HaBris in the Kodesh HaKodashim** |
| [![The seven lamps in the southern Heichal](docs/renders/05-menorah-and-kohen.png)](docs/renders/05-menorah-and-kohen.png) | [![Ark and Cheruvim beyond the Paroches](docs/renders/08-kodesh-hakodashim-aron-habris.png)](docs/renders/08-kodesh-hakodashim-aron-habris.png) |
| **The Azarah, Mizbeach and Kiyor** | **Twilight over Har HaBayis** |
| [![The court beside the altar and ramp](docs/renders/03-azarah-mizbeach-and-kiyor.png)](docs/renders/03-azarah-mizbeach-and-kiyor.png) | [![Aerial view of the precinct at twilight](docs/renders/10-twilight-over-har-habayis.png)](docs/renders/10-twilight-over-har-habayis.png) |

Also in the series are the [eastern gates](docs/renders/02-eastern-gates-and-outer-court.png), the [Shulchan and Lechem HaPanim](docs/renders/07-shulchan-lechem-hapanim.png) and the [spring flowing east](docs/renders/09-prophetic-spring-and-kohanim.png).

## Complete Authentic Torah Sources & Architectural Accuracy

The [Torah specification](docs/TORAH_SPEC.md) records the readings, alternatives and calculations behind the scene. The [dimension tables](src/data/dimensions.ts) carry those decisions into the builders. A citation beside an object identifies its textual basis. The artist still has to choose details such as colour, camera clearance and the position of a hand.

### From the outer wall to the Devir

**Yechezkel 40–48** supplies the framework. Chapters 40–42 describe the courts and House, 43 the altar, 44–46 the gates and service, and 47–48 the water, land and city. The six gates of the precinct are distinct from the gates of the city.

| Part of the plan | Reading used in the model |
|---|---|
| Har HaBayis | A **500 × 500 amah** square (240 × 240 m), following 45:2 alongside *Middos* 2:1. Reading the perimeter in 42:16–20 in reeds would yield a larger enclosure. |
| Gates and outer court | East, north and south each have an outer and an inner gate, **six in all**, each 50 × 25 amos. Thirty outer Lishkos stand on the pavement. Four 30 × 40 amah corner courts hold kitchens (40:5–37, 46:21–24). |
| Azarah and Lishkos HaKodesh | The inner court is 100 × 100 amos. To the north and south, sacred chambers occupy three receding storeys. The upper galleries have no freestanding pillars (40:47, 42:1–14, especially 42:6). |
| Ulam and Heichal | Ten half-amah risers bring the camera to the House floor, 4.32 m above the outer pavement. The model takes the ten steps from a Greek variant of 40:49 and the 11-amah porch depth from the Hebrew reading. Rashi and *Middos* 3:6 give a twelve-step precedent. |
| Sanctuary | The Kodesh measures 40 × 20 amos. A two-amah partition leads to the 20-amah cube of the Kodesh HaKodashim (41:1–4, *Melachim I* 6:20). The parted curtain allows the camera through. |
| Ta’im | Five side chambers on each flank and one at the rear give eleven per storey, **33 over three storeys**. As the wall recedes, the chambers widen from four to five to six amos (41:5–7). |
| Gizrah and Binyan Achorai | A 20-amah clear yard separates the House from the western building. Its 80 × 100 amah footprint shares masonry with the perimeter. This reading of 41:12–15 differs from Rashi’s identification of the structures. |
| Prophetic spring | The course follows 47:1–12. The channel beneath the ramp and the crossings at the gates are design choices. The watercourse is separate from the altar drains. |

**Check the east–west section.** Starting at the eastern wall, the two gates and intervening court take 50 + 100 + 50 amos. Add 100 for the Azarah, 100 for the House, 20 for the Gizrah and 80 for the western building. The sum is exactly 500. A second strip of masonry behind that building would put the plan six amos over budget.

### Precedent and interpretation

- **Chumash and Melachim.** *Shmos* 25–30 and 36–39 describe the Mishkan, its vessels, textiles and garments. *Melachim I* 6–7 supplies precedents for Yachin and Boaz, the widening galleries, the inner chamber and the great olivewood Cheruvim.
- **Rambam.** *Hilchos Beis HaBechirah* 1–6 informs the building, courts, levels, altar and vessels. *Hilchos Klei HaMikdash* 1–10 informs the materials, personnel, service and clothing. The Menorah’s six straight branches follow the drawing tradition associated with *Peirush HaMishnayos*, *Menachos* 3:7.
- **Mishnayos and Gemara.** *Middos* supplies plans and sections, *Tamid* the daily service, *Yoma* the basin and traditions about the Ark, and *Menachos* the lamps and bread. The alternating courses of green-grey, blue-grey and pale stone take their wave-like relief from the three-stone reading of *Sukkah* 51b and *Bava Basra* 4a. The vertical column of smoke draws on *Avos* 5:5 and *Yoma* 21b.
- **Classic commentaries.** Rashi informs the chamber count. Radak and Metzudas David compare the wall ledges with Solomon’s House. Malbim considers further subdivisions. Tosefos Yom Tov on *Shekalim* 6:3, referring to *Tzuras HaBayis* §12, informs the omission of a western gate.

Three choices especially affect what the camera sees. The altar uses the whole-amah widths of *Middos* and Rambam’s vertical handbreadth measures. Rambam’s alternative upper widths are 30 amos plus two tefachim and 28 amos plus four tefachim. The gold incense altar follows *Shmos* 30, leaving the identity of the wooden object in Yechezkel 41:22 open. The restored Ark and both pairs of Cheruvim appear together as a teaching composite. See *Yoma* 52b and *Beis HaBechirah* 4:1 on concealment.

## Full Vessel (*Keilim*) & Priestly (*Bigdei Kehunah*) Inventory

**1 amah = 0.48 m = 6 tefachim = 24 etzbaos** under the R. Chaim Naeh convention used here. A tefach is 0.08 m and an etzba is 0.02 m. Each row gives the model’s nominal dimensions, with height last unless labelled. Small props use the design envelopes in [dimensions.ts](src/data/dimensions.ts). Fitted meshes and animated instruments can vary within the scene.

| Vessel or fitting | Amos | Metres | Detail |
|---|---:|---:|---|
| Aron HaBris | 2½ × 1½ × 1½ | 1.20 × 0.72 × 0.72 | Gold over acacia, long axis north–south |
| Kapores | 2½ × 1½ × ⅙ | 1.20 × 0.72 × 0.08 | One tefach thick |
| Two integral Cheruvim, each | 0.8 × 0.55 × 1.5 | 0.384 × 0.264 × 0.72 | On the cover |
| Two poles, each | 6 × 0.1 × 0.1 | 2.88 × 0.048 × 0.048 | Gold-clad |
| Two Luchos, each | 1 × 1 × ½ | 0.48 × 0.48 × 0.24 | Inside the Ark |
| Sefer Torah | 1.15 long × 0.3 diameter | 0.552 × 0.144 | Inside-scroll reading of *Bava Basra* 14a |
| Tzintzenes HaMan | 0.6 diameter × 0.95 | 0.288 × 0.456 | Beside the stone |
| Mateh Aharon | 3.4 long × 0.1 thick | 1.632 × 0.048 | Beside the stone |
| Two great Cheruvim, each | 10 span × 10 high | 4.80 × 4.80 | Each wing extends 5 amos (2.40 m) |
| Menorah | 3.9 span × 3 high | 1.872 × 1.44 | 18 tefachim to lamp seats, 7 lamps, 22 cups, 11 knops, 9 flowers |
| Tongs and scoop, lengths | 0.65 / 0.55 | 0.312 / 0.264 | Beside the three-step stone |
| Shulchan | 2 × 1 × 1½ | 0.96 × 0.48 × 0.72 | Long axis east–west, north side of the Heichal |
| Lechem HaPanim, each | 0.9 × 1 × ⅓ | 0.432 × 0.48 × 0.16 | Two stacks of six U-shaped loaves |
| Four Senifim, each | 0.08 × 0.08 × 2.36 | 0.0384 × 0.0384 × 1.1328 | Forked supports |
| 28 Kanim, each | 1 × 0.06 × 1/15 | 0.48 × 0.0288 × 0.032 | 3 + 3 + 3 + 3 + 2 per stack |
| Two Bazichim, each | 0.18 diameter × 0.25 | 0.0864 × 0.12 | Frankincense cups |
| Mizbeach HaZahav | 1 × 1 × 2 | 0.48 × 0.48 × 0.96 | Four horns, gold rim and coals, 4 amos east of the table and lampstand |
| Mizbeach HaOlah, tier widths | 32 / 30 / 28 | 15.36 / 14.40 / 13.44 | Yesod, Sovev, hearth deck |
| Hearth and horn tops above court | 8⅚ / 9⅔ | 4.24 / 4.64 | 53 and 58 tefachim, respectively |
| Four Karnos, each | 1 × 1 × ⅚ | 0.48 × 0.48 × 0.40 | Hollow horns |
| Tapuach | 5 × 5 × 1.8 | 2.40 × 2.40 × 0.864 | Ash mound between three fires |
| Kevesh | 32 × 16 | 15.36 × 7.68 | Horizontal projection of the southern ramp |
| Kiyor | 4 diameter × 2 | 1.92 × 0.96 | Bronze basin with twelve spouts |
| Kano | 3 diameter × 1 | 1.44 × 0.48 | Basin stand |
| Muchni | 3.5 diameter × 0.5 thick | 1.68 × 0.24 | Wheel beside the basin |
| Ulam and ramp tables, each | 2 × 1 × 1½ | 0.96 × 0.48 × 0.72 | Marble and gold for bread, marble and silver by the ramp |
| Golden vine | 13 × 0.8 × 3 | 6.24 × 0.384 × 1.44 | Above the Heichal doorway |
| Eight north gate tables, each | 1½ × 1½ × 1 | 0.72 × 0.72 × 0.48 | Repeated stone module of 40:42 |
| Eight northern marble tables, each | 2 × 1½ × 1½ | 0.96 × 0.72 × 0.72 | Separate from the gate tables |
| 24 rings / 8 posts, heights | 0.15 / 4 | 0.072 / 1.92 | Four rows of six rings, cedar-capped posts |
| Two Mizrakim, each | 0.75 diameter × 0.4 | 0.36 × 0.192 | Silver bowls |
| Magrefah | 2 × 1 × 0.6 | 0.96 × 0.48 × 0.288 | Its historical form is uncertain |
| Duchan, each wing | 14 × 6 × 1½ | 6.72 × 2.88 × 0.72 | The two platforms leave the middle aisle clear |
| Six Kinoros / two Nevalim, nominal heights | 1.8 / 2.2 | 0.864 / 1.056 | Held by Levi’im at the Duchan |
| Two Chatzotzros, each | 2 long × 0.35 wide | 0.96 × 0.168 | Silver trumpets held by Kohanim |

### Priestly garments

The [garment list](src/data/dimensions.ts) distinguishes 25 ordinary Kohanim, one Kohen Gadol and ten Levi’im. The [figure builder](src/builders/kohanim.ts) fits the clothing to each body. Only pieces with a fixed measure are assigned one here.

| Wearer | Inventory | Fixed measure in amos | Metres |
|---|---|---|---|
| Kohen Hedyot | Ketones (tunic), Michnasayim (breeches), Migbaas (head covering), Avnet (sash) | Fitted | Fitted |
| Kohen Gadol, four base garments | Ketones, Michnasayim, Mitznefes (turban), Avnet | Fitted | Fitted |
| Kohen Gadol, four additional garments | Me’il (blue robe), Ephod, Choshen (breastplate with twelve stones), Tzitz (gold forehead plate) | Choshen ½ × ½, Tzitz 1/12 high | 0.24 × 0.24, 0.04 high |
| Levi’im | Illustrative tunic and sash, including eight musicians | Fitted | Fitted |

The figures combine several moments of service. During the incense service others withdraw (*Tamid* 6:3). The Kohen Gadol wears gold garments for ordinary service. The special white garments of *Vayikra* 16 belong to a different occasion. No figure passes through the Paroches.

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

Try [the Menorah at 53 seconds](https://shliachtx.github.io/third-beis-hamikdash-3d/?t=53&autoplay=0). Press **I** and choose the table of showbread to compare the two sides of the sanctuary.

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

Select **GitHub Actions** as the repository’s Pages source. On pushes to `main`, the [Pages workflow](.github/workflows/deploy-pages.yml) installs locked dependencies, type-checks and builds the viewer, then deploys `dist/`. Vite’s relative asset paths support the repository subdirectory.

Generate the README media separately. Git ignores the scratch folders `renders/`, `frames/` and `out/` at the top of the repository. It does not ignore `docs/renders/`, so add the gallery with `git add docs/renders`. The MP4 link expects the movie at its repository path. If publishing a large master as a release asset, update that link to the release URL.
