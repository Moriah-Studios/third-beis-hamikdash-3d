# Third Beis HaMikdash Engine Pack for Unreal Engine 5.4–5.9

Build a desktop or PCVR app for [Windows](WINDOWS_BUILD.md) or [Linux](#build-a-linux-app) locally or with GitHub Actions.

## Build a Linux app

Install Unreal Engine 5.4–5.9 (5.9 recommended) for Linux with its native C++ toolchain, Bash, Python 3.10+, tar, gzip and sha256sum. Use a Vulkan SM6-capable GPU and driver to run the app. For PCVR, configure a Linux OpenXR runtime and connect the headset before launch.

From the repository root, point `UE_ROOT` at the directory containing `Engine/`. The first command builds Desktop Shipping with online pack loading. The second builds a PCVR Development package for offline use.

```bash
export UE_ROOT=/opt/UE_5.9
./engines/unreal/Build-Linux.sh --bundle-pack --cook-nanite
./engines/unreal/Build-Linux.sh --ue-root /opt/UE_5.4 --mode PCVR --config Development \
  --release-tag v1.4.0 --bundle-pack --out-dir LinuxVR
```

The script fetches pinned codec sources, generates a Vulkan host, builds the editor target and runs BuildCookRun. By default the app fetches the Desktop HD pack at launch. With `--bundle-pack`, the build downloads the release ZIP, verifies its SHA-256 sidecar and stages loose files under `Content/TemplePack`. See [licensing and distribution](#licensing-and-distribution) before sharing combined builds.

Verify and launch the default build from its output directory. Keep the extracted directory structure intact.

```bash
cd LinuxBuild
sha256sum -c ThirdBeisHaMikdash-UE5-Linux-desktop-online.tar.gz.sha256
tar -xzf ThirdBeisHaMikdash-UE5-Linux-desktop-online.tar.gz
./Linux/ThirdBeisHaMikdash.sh
```

In **Actions → Build Unreal Linux → Run workflow**, select the engine version and release tag. The hosted Ubuntu job validates and uploads both host projects. Enable `run_packaged_build` on a trusted ref to build the selected mode in Shipping and upload its tarball and checksum. For the default packaging path, register a dedicated self-hosted runner with labels `linux` and `ue5` and install the selected engine under `/opt/UE_5.5` or `/opt/UE_5.4`, or set the runner's `UE_ROOT` to the matching installation.

## CI Container Builds (`ghcr.io/epicgames/unreal-engine`)

Under **Settings → Environments**, create the protected **`unreal-build`** environment. Allow deployments from the `main` branch only and require a reviewer. Store both credentials as environment secrets there and remove any repository-level copies.

- `EPIC_GHCR_USERNAME` is your GitHub username linked to Epic Games.
- `EPIC_GHCR_TOKEN` is a classic GitHub personal access token for that account with `read:packages` and access to Epic's image.

In **Actions → Build Unreal Linux → Run workflow**, choose `main` and set `run_packaged_build: true` and `use_epic_container: true`. Set `runner_label` to `ubuntu-latest` (or a larger Linux runner). The selected `ue_version` pulls `dev-5.9` (default) down through `dev-5.4`. Publishing a GitHub Release also triggers the `unreal-build`-gated UE 5.9 Desktop offline + Nanite release build automatically.

Both packaging paths save an Actions artifact. Set `attach_to_release: true` to also upload `ThirdBeisHaMikdash-Unreal-Linux-*.tar.gz` and its `.sha256` to the existing release named by `release_tag`, replacing matching assets. The self-hosted path requires `gh` for this option.

## 60-Second Drop-In Quick Start

After the one-time C++ build in steps 1–3 below, open an empty desktop level.

1. Drag **Temple Experience Bootstrap** (`ATempleExperienceBootstrap`) into the level at the origin. Leave scale at one. Press **Play**. It finds or creates a loader, possesses a flying explorer and opens the Slate HUD. No Blueprint is required.
2. The default tag `v1.4.0` requests `third-beis-hamikdash-engine-pack-v1.4.0-desktop-hd.zip` and its checksum. Download and import time depend on pack size. For offline use set **Pack Directory** to an extracted directory containing the manifest. Check Output Log for failures.
3. Hold the right mouse button to look. Move with WASD and rise or descend with E/Q. Press F to toggle Walk. The capsule follows supported steps and stops at drops greater than 38 cm. Local floor colliders take priority over the Jerusalem terrain in tunnels. The left stick moves, right X snap-turns and right Y changes flight height on a gamepad.
4. Choose an era or a Shittah in the rail. Switch English and Hebrew in the top bar. In Settings, drag Local time in quarter hours from 00:00 through 23:45 (the bootstrap defaults `SolarHour` to `12.0` noon rather than reading UTC; if you initialize it from system time in a host map, use local `FDateTime::Now()`). The sun uses an equinox approximation at 31.78° north. The display follows the project's illustrative schedule with morning Tamid at 05:30, midday offerings at 09:00, afternoon Tamid at 14:30, lamps at 17:15 and night watch at 19:00. These are simulation windows, not calendar calculations.

For Quest Link or SteamVR enable OpenXR and follow **PCVR** below. The HUD is a desktop viewport overlay. Disable **Show Built In Slate Hud** for a custom headset UI.

## Desktop guide

| Input | Action |
| --- | --- |
| 1 through 6 | Mishkan, Shiloh, Bayis Rishon, Ezra, Bayis Sheni, Bayis Shlishi |
| Tab or M | Show or hide the side rail |
| C | Toggle the sanctuary roof and the 13-layer Bayis Sheni section. The two highlighted Beis Dilfa rows are hollow. |
| R | Pick two points in the viewport. A third click starts a new measurement. Changing the era or amah clears the line. |
| Space or Escape | Pause or resume the current program, or close it with Escape |
| Right drag | Look around with the mouse. Release to use the visible cursor. |

The top bar follows the explorer through the exported Kedushah plan. It uses the paving footprint, so upper and underground rooms over the same footprint share a label. The ruler measures straight-line world distance. It can pick rendered surfaces with query collision or the pack’s simplified collision hulls. A hull may differ from carved detail.

Stories follow timed camera keys and can cross eras. Avodah offers the daily service, Yom Kippur and Seder HaKorbanos. Choose a role under Play and select an answer to see feedback. A correct answer unlocks Next. Play advances four seconds after a correct answer. Hide collapses the reading card while playback continues. Camera paths that cross a blocking collider use a short fade. Headset tracking takes priority over camera flights.

Use an all-era modular pack for the complete selection. The current catalogs contain 23 stories including the four fasts, five journeys and 14 festivals. Festival shots are exported for Bayis Shlishi. The plugin maps them to corresponding sites and scales camera offsets for other eras. These are approximate views. Static GLBs do not include the web actor animations. Shittos shows all exported bilingual readings, explanations and citations. Geometry changes depend on the layers, named alternatives and collider deltas present in the pack. In particular, a pack omitting the alternative Heichal doors, tapered footprint, chamber order, Ulam bands or external scroll cannot display those alternatives.

The built-in commentary and offering notes are concise study aids. For the full bilingual notes, supply the separate study catalog as manifest data named `studyNotes` or copy `engines/unity/Runtime/Resources/ThirdBeisHaMikdash/StudyNotes.json` to `Content/TemplePack/StudyNotes.json` before packaging. Stage it as a loose non-asset file along with the pack. The viewer reads `commentaries` by story ID and `korbanNotes` by stage ID. The current exporter omits these two tables. Keep the data license and notices with that catalog.

For a Blueprint UI, use **Choices** and **Select Choice** with `story`, `sequence`, `play` or `festival`. **Active Program**, **Current Step**, **Study Note** and **Sanctuary Stack** expose the reading card. Bind **On Experience Changed** and **On Layers Changed**. The loader also exposes **Start Program**, **Advance** with −1 or +1, **Answer** with a zero-based index, **Toggle Playback**, **Toggle Notes**, **Stop Program**, **Toggle Cutaway**, **Toggle Ruler**, **Measure Point** and **Zone At**. All world points are in Unreal centimeters.

## Licensing and distribution

The [MIT license](LICENSE) covers the thin C++ bridge and its setup scripts. The optional meshoptimizer codec retains its own MIT notice in its header. The Unreal Engine remains subject to the [Unreal Engine EULA](https://www.unrealengine.com/eula/unreal), including the non-compatible license provision. The exported GLBs, catalogs and other Engine Pack data retain their separate [GPL-3.0 license](https://mikdash.app/LICENSE).

The bridge reads files at import time or runtime. It does not compile or link the GPL exporter, web viewer or other loaders into Unreal binaries. Keep the pack independently obtainable with its license, notices and corresponding source available. MIT licensing for the bridge does not settle whether a particular distribution of cooked assets and engine binaries complies with both licenses. Review the distribution arrangement before shipping combined products.

## Install and load manually

1. Close Unreal Editor. For GitHub release packs, run `python3 engines/unreal/install_codec.py` from the repository root. This fetches four pinned meshoptimizer v1.1 source files, checks their SHA-256 hashes and prepares the plugin's private codec directory. Keep the header and copyright notice with distributions. You can omit this step for local, uncompressed GLBs built with `--profile=desktop-hd --modular --no-meshopt`.
2. Copy the whole `ThirdBeisHaMikdashEnginePack` directory into `<Project>/Plugins/`. Regenerate project files and build the Development Editor target for your installed engine. The descriptor targets 5.4.0. Rebuild from source for 5.5 if prompted. Enable the plugin, Interchange and Procedural Mesh Component, then restart. The optional legacy GLTFImporter editor plugin is unnecessary where Interchange provides GLTFCore.
3. In Project Settings → Interchange, retain the glTF translator and a static mesh asset pipeline. Disable combining meshes, generated collision and replacement of mesh names with the source filename. Include the Interchange pipeline and material assets in packaged builds through Packaging → Additional Asset Directories to Cook, using the Interchange plugin content mount. Test a packaged Development build before shipping.
4. For manual integration without the bootstrap, place a Temple Pack Loader actor at world scale one. Bind **On Error** and **On Layers Changed** before loading. Call **Load Pack From Directory** with the folder containing `manifest.json`, `data/`, `models/` and `LICENSE`. For offline packaging stage this folder as **Additional Non-Asset Directories to Copy** and pass its absolute filesystem path. Parsing and file hash checks are synchronous, so perform them on a loading screen.
5. Alternatively use **Construct Object from Class → Temple Pack Downloader**, retain it in a Blueprint variable, bind **On Progress** (bytes for the current request) and **On Completed**, then call **Download** with the release tag, for example `v1.4.0`. Check the specific release for modular assets. Pass the successful directory to step 4. A 404 on the desktop-hd checksum or ZIP retries the standard meshopt pair. Other failures stop. A sidecar checks integrity against the release host and provides no independent publisher authentication.
6. After a successful parse call **Load Era** with an exported ID such as `bayis_shlishi`. A true return queues work. Wait for **On Layers Changed** and **Is Importing** to become false, and handle errors separately. Only include IDs present in the manifest. **Unload Pack** and era switches invalidate obsolete import callbacks. In-flight engine work may finish, but stale results cannot repopulate the actor. Active Era continues to name the displayed scene during a transition. Requested Era identifies the incoming scene. Imported actors stay hidden until all required layers are present. The loader applies the selected rules, builds collision and effects, shows the new actors and retires the old actors on the game thread. Shared Jerusalem terrain stays cached and hides outside its listed eras. Allow memory for two eras during a switch. **Cancel** on the downloader suppresses stale completion and discards incomplete output.
7. Test switching from `bayis_sheni` to `bayis_shlishi`, then back. Try **Apply Shittah** with `menorahBranches` and `curved`, then `straight`. The loader matches every condition in each rule, restores original local transforms, swaps GLBs, removes base solids by original index and adds the selected deltas. Legacy monolithic packs expose only available models and wall bounds. They lack independent terrain, assembly rules and live scaling. Data-only exports have no renderable models.

The archive reader accepts classic ZIP with stored or deflated files, as produced by the release workflow. Limits are 512 MiB downloaded, 512 entries, 256 MiB per file, 1 GiB expanded and 100× expansion. It rejects traversal, symlinks, duplicate paths, special files and unsupported ZIP layouts. Use trusted local pack folders. Downloaded packs are kept under `Saved/TemplePacks/<GUID>`. Delete old folders after unloading. The HTTP backend buffers the archive in memory.

## Scale, navigation and HUD

Interchange GLTFCore swaps Y and Z. A glTF point in meters becomes `100 × (x,z,y)` in Unreal centimeters. East is +X, south +Y and up +Z. The plugin preserves node transforms separately and sends one identity instance per mesh to Interchange. Static GLBs with embedded buffers and images are supported. For skinned meshes the loader evaluates the exported pose and morph weights per node, including inverse bind matrices and held props, before creating static meshes. It does not play skeletal clips.

The Linux and Windows build scripts run `cook_materials.py` with UnrealEditor-Cmd before packaging desktop and PCVR. This generates opaque, masked, translucent and flowing-water parents under `/Game/TempleMaterials`. For a custom host enable the editor-only Python Script and Editor Scripting Utilities plugins, run that script in the editor, and add `/Game/TempleMaterials` and `/Engine/EngineSky/VolumetricClouds` to Additional Asset Directories to Cook. Use the extended EV100 range from the scaffold. Without the generated assets the plugin falls back to Interchange parents and the pack’s original water materials.

**Apply Amah Standard** takes `rav_chaim_naeh` (48 cm) or `chazon_ish` (57.6 cm). The latter gives scale 1.2. The local offset is `pivot × (1 − scale)`, so the pivot at (−5952, 0, 0) cm stays fixed and the origin moves to (+1190.4, 0, 0) cm. Surveyed nodes are detached to a sibling branch. Terrain, the inspection root and the pawn keep their real-world scale.

The current collider export uses amos and has no per-solid survey identification. Set **Surveyed Era** and **Surveyed Base Indices** from the pack's original base array before loading if measured geometry has matching solids. Call **Rebuild Colliders** after editing these settings. The optional boolean `surveyed` also keeps an individual solid at base scale. Without either hint all solids scale with the Temple. Boxes block movement, noFloor solids disallow walking, and convex hulls approximate curved faces and occupied heightfield runs. Test stairs, tunnel openings and ramp ends with your actual capsule.

For optional custom UI, create a Widget Blueprint derived from **Temple Pack Hud Widget**. Pass the loader at creation. Use **Heading**, **Choices** and **Localize** to populate `era`, `amahStandard`, `control` and `kli` menus. For a control, call **Choices** again with its ID to list options. Pass the group and chosen ID to **Select Choice**. Toggle **Hebrew** and refresh text using a Hebrew-capable font and automatic text direction. Keep identifiers internal. Bind **Sources** with an era ID or an empty filter, select group `source`, and implement **Show Source** to display the localized title, measure, summary, citations and reconciliation. Raw JSON retains extra source and part metadata. Position **Inspection Root** in an isolated display area and aim a Scene Capture 2D at it. Pass an empty ID to **Inspect Kli** to clear it.

## Desktop Ultra

1. On a supported desktop GPU select deferred rendering, Shader Model 6 and DX12 on Windows. Choose Lumen for global illumination and reflections, Virtual Shadow Maps and TSR. Enable mesh distance fields for software tracing. Restart and allow shaders to finish.
2. **Enable Nanite On Imported Meshes** opts into an editor rebuild for desktop HD meshes with source descriptions. This can stall the editor. For packaged Nanite, import a prepared uncompressed copy of the desired static meshes in the editor, enable Nanite in Static Mesh Editor, save and cook them for a fixed scene. Runtime Interchange meshes do not automatically gain cooked Nanite clusters. Avoid rendering duplicate static and runtime geometry. Use conventional meshes and supported lighting settings on hardware without these features.
3. The bootstrap uses a 105,000 lux high sun and a 0.24 lux moon with histogram exposure from −3 to 20 EV100. It enables Lumen reflections on translucent surfaces, contact shadows, a real-time skylight, Sky Atmosphere, dry-air fog with a 140 m clear foreground, and the engine’s simple volumetric clouds when available. For a manual loader-only level call **Configure Temple Atmosphere** once if the map lacks a lighting rig.

## PCVR with OpenXR

1. Enable XRBase and OpenXR and select the active OpenXR runtime for the headset. Connect Quest Link or SteamVR before VR Preview. Use floor-level tracking and World to Meters 100. The explorer supplies both tracked hands and a separate VR origin. In Project Settings → Input map the headset profile’s left thumbstick Y/X to axis mappings `TempleForward` and `TempleStrafe`, and right X to `TempleTurn`. Restart the editor after editing OpenXR mappings. Snap turn defaults to 30 degrees.
2. Start with forward shading, MSAA and instanced stereo where supported. Disable Lumen, Nanite and volumetric clouds for this baseline. Restart after changing the renderer. Set the capsule and teleport navigation against the generated colliders. Rebuild or update navigation after swaps.
3. Run VR Preview, then a packaged headset build. Measure frame time at the device's refresh rate. Change the amah while stationary and verify eye height and terrain remain fixed. Use a world-space Widget Component and Widget Interaction Component for HUD input.

## Native effects and 4K Sequencer

The loader creates animated procedural mesh batches for flame cores, amber tongues, smoke and water. Local point lights illuminate nearby surfaces. Animated water uses the cooked translucent parent on imported surfaces and procedural fallback batches. Channel beds, stone coping and vessel walls keep their original materials. The Temple root scales the vessels and living stream. Shiloach stays in surveyed world coordinates. Exported effect anchors take priority over fallback placements. The Mishkan and Shiloh have one hearth each. The two secondary hearths shown alongside the single exported fire in Bayis Rishon and Ezra are illustrative reconstructions. Check those placements against the intended reconstruction before recording.

1. Assign optional looping Niagara systems in **Effects**. Fire and an upright smoke pillar (Avos 5:5) share `vfx-altar-fire`. Incense uses `vfx-ketores` during both Tamid windows. Lamps use `vfx-menorah-lamp-*` from evening through night watch. The spring uses `vfx-water-source` (Yechezkel 47). Leave the optional bindings empty for the procedural effects alone. Assigned systems layer over those effects. If overriding the altar, provide both fire and smoke to avoid the bootstrap’s legacy placeholder for the other half. The loader adjusts roughness and metalness on named GLB materials before translation and retains cloth face textures.
2. Enable Movie Render Queue. Add Cine Camera Actors, a Level Sequence, Camera Cuts and transform tracks. Set the desired era and choices in the render map at BeginPlay. Start sequence playback and rendering once imports and effects are ready. Ensure a separate render process has access to the same local files.
3. Set output to 3840 × 2160 at 24 or 30 fps. Start with eight temporal samples and 32 warm-up frames, lock exposure and output a short EXR or PNG sequence. Check framing, shadows, reflections and smoke for temporal artifacts before rendering the full range.

## Verification

Run `python3 engines/unreal/test_archive.py` with g++ and zlib development headers for standalone ZIP checks. Build the plugin with UnrealBuildTool for both editor and packaged game targets. In each engine version test one legacy and one modular directory, rapid era changes during import, both scale settings, a variant with collision deltas, Hebrew HUD text, anchor replacement and actor teardown. Verify a one-meter east, south and vertical displacement against the imported geometry before recording.


The separate **Build & Verify Unreal Engine 5 Plugin** workflow runs outside `unreal-build`. It skips Linux plugin compilation when the Epic token is available only in that environment.
