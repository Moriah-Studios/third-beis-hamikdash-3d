# Third Beis HaMikdash Engine Pack for Unreal Engine 5.4 and 5.5

[Build a Windows desktop or PCVR executable](WINDOWS_BUILD.md) locally or with GitHub Actions.

## 60-Second Drop-In Quick Start

After the one-time C++ build in steps 1–3 below, open an empty desktop level.

1. Drag **Temple Experience Bootstrap** (`ATempleExperienceBootstrap`) into the level at the origin. Leave scale at one. Press **Play**. It finds or creates a loader, possesses a flying explorer and opens the Slate HUD. No Blueprint is required.
2. The default tag `v1.3.0` requests `third-beis-hamikdash-engine-pack-v1.3.0-desktop-hd.zip` and its checksum. Download and import time depend on pack size. For offline use set **Pack Directory** to an extracted directory containing the manifest. Check Output Log for failures.
3. Hold the right mouse button to look. Move with WASD and rise or descend with E/Q. Press F over a loaded floor to toggle gravity and capsule collision walking. Fly over high steps. The left stick moves, right X snap-turns and right Y changes flight height on a gamepad.
4. Select an era, a modular opinion or an amah measure in the sidebar. Switch English and Hebrew there. Drag Jerusalem time in quarter hours from 00:00 through 23:45. The sun uses an equinox approximation at 31.78° north. The display follows the project's illustrative schedule with morning Tamid at 05:30, midday offerings at 09:00, afternoon Tamid at 14:30, lamps at 17:15 and night watch at 19:00. These are simulation windows, not calendar calculations.

For Quest Link or SteamVR enable OpenXR and follow **PCVR** below. The HUD is a desktop viewport overlay. Disable **Show Built In Slate Hud** for a custom headset UI.

## Licensing and distribution

The [MIT license](LICENSE) covers the thin C++ bridge and its setup scripts. The optional meshoptimizer codec retains its own MIT notice in its header. The Unreal Engine remains subject to the [Unreal Engine EULA](https://www.unrealengine.com/eula/unreal), including the non-compatible license provision. The exported GLBs, catalogs and other Engine Pack data retain their separate [GPL-3.0 license](https://mikdash.app/LICENSE).

The bridge reads files at import time or runtime. It does not compile or link the GPL exporter, web viewer or other loaders into Unreal binaries. Keep the pack independently obtainable with its license, notices and corresponding source available. MIT licensing for the bridge does not settle whether a particular distribution of cooked assets and engine binaries complies with both licenses. Review the distribution arrangement before shipping combined products.

## Install and load manually

1. Close Unreal Editor. For GitHub release packs, run `python3 engines/unreal/install_codec.py` from the repository root. This fetches four pinned meshoptimizer v1.1 source files, checks their SHA-256 hashes and prepares the plugin's private codec directory. Keep the header and copyright notice with distributions. You can omit this step for local, uncompressed GLBs built with `--profile=desktop-hd --modular --no-meshopt`.
2. Copy the whole `ThirdBeisHaMikdashEnginePack` directory into `<Project>/Plugins/`. Regenerate project files and build the Development Editor target for your installed engine. The descriptor targets 5.4.0. Rebuild from source for 5.5 if prompted. Enable the plugin, Interchange and Procedural Mesh Component, then restart. The optional legacy GLTFImporter editor plugin is unnecessary where Interchange provides GLTFCore.
3. In Project Settings → Interchange, retain the glTF translator and a static mesh asset pipeline. Disable combining meshes, generated collision and replacement of mesh names with the source filename. Include the Interchange pipeline and material assets in packaged builds through Packaging → Additional Asset Directories to Cook, using the Interchange plugin content mount. Test a packaged Development build before shipping.
4. For manual integration without the bootstrap, place a Temple Pack Loader actor at world scale one. Bind **On Error** and **On Layers Changed** before loading. Call **Load Pack From Directory** with the folder containing `manifest.json`, `data/`, `models/` and `LICENSE`. For offline packaging stage this folder as **Additional Non-Asset Directories to Copy** and pass its absolute filesystem path. Parsing and file hash checks are synchronous, so perform them on a loading screen.
5. Alternatively use **Construct Object from Class → Temple Pack Downloader**, retain it in a Blueprint variable, bind **On Progress** (bytes for the current request) and **On Completed**, then call **Download** with the release tag, for example `v1.3.0`. Check the specific release for modular assets. Pass the successful directory to step 4. A 404 on the desktop-hd checksum or ZIP retries the standard meshopt pair. Other failures stop. A sidecar checks integrity against the release host and provides no independent publisher authentication.
6. After a successful parse call **Load Era** with an exported ID such as `bayis_shlishi`. A true return queues work. Wait for **On Layers Changed** and **Is Importing** to become false, and handle errors separately. Only include IDs present in the manifest. **Unload Pack** and era switches invalidate obsolete import callbacks. In-flight engine work may finish, but stale results cannot repopulate the actor. Shared Jerusalem terrain stays cached and hides outside its listed eras. **Cancel** on the downloader suppresses stale completion and discards incomplete output.
7. Test switching from `bayis_sheni` to `bayis_shlishi`, then back. Try **Apply Shittah** with `menorahBranches` and `curved`, then `straight`. The loader matches every condition in each rule, restores original local transforms, swaps GLBs, removes base solids by original index and adds the selected deltas. Legacy monolithic packs expose only available models and wall bounds. They lack independent terrain, assembly rules and live scaling. Data-only exports have no renderable models.

The archive reader accepts classic ZIP with stored or deflated files, as produced by the release workflow. Limits are 512 MiB downloaded, 512 entries, 256 MiB per file, 1 GiB expanded and 100× expansion. It rejects traversal, symlinks, duplicate paths, special files and unsupported ZIP layouts. Use trusted local pack folders. Downloaded packs are kept under `Saved/TemplePacks/<GUID>`. Delete old folders after unloading. The HTTP backend buffers the archive in memory.

## Scale, navigation and HUD

Interchange GLTFCore swaps Y and Z. A glTF point in meters becomes `100 × (x,z,y)` in Unreal centimeters. East is +X, south +Y and up +Z. The plugin preserves node transforms separately and sends one identity instance per mesh to Interchange. Static GLBs with embedded buffers and images are supported. Animation and skin tracks are excluded.

**Apply Amah Standard** takes `rav_chaim_naeh` (48 cm) or `chazon_ish` (57.6 cm). The latter gives scale 1.2. The local offset is `pivot × (1 − scale)`, so the pivot at (−5952, 0, 0) cm stays fixed and the origin moves to (+1190.4, 0, 0) cm. Surveyed nodes are detached to a sibling branch. Terrain, the inspection root and the pawn keep their real-world scale.

The current collider export uses amos and has no per-solid survey identification. Set **Surveyed Era** and **Surveyed Base Indices** from the pack's original base array before loading if measured geometry has matching solids. Call **Rebuild Colliders** after editing these settings. The optional boolean `surveyed` also keeps an individual solid at base scale. Without either hint all solids scale with the Temple. Boxes block movement, noFloor solids disallow walking, and convex hulls approximate curved faces and occupied heightfield runs. Test stairs, tunnel openings and ramp ends with your actual capsule.

For optional custom UI, create a Widget Blueprint derived from **Temple Pack Hud Widget**. Pass the loader at creation. Use **Heading**, **Choices** and **Localize** to populate `era`, `amahStandard`, `control` and `kli` menus. For a control, call **Choices** again with its ID to list options. Pass the group and chosen ID to **Select Choice**. Toggle **Hebrew** and refresh text using a Hebrew-capable font and automatic text direction. Keep identifiers internal. Bind **Sources** with an era ID or an empty filter, select group `source`, and implement **Show Source** to display the localized title, measure, summary, citations and reconciliation. Raw JSON retains extra source and part metadata. Position **Inspection Root** in an isolated display area and aim a Scene Capture 2D at it. Pass an empty ID to **Inspect Kli** to clear it.

## Desktop Ultra

1. On a supported desktop GPU select deferred rendering, Shader Model 6 and DX12 on Windows. Choose Lumen for global illumination and reflections, Virtual Shadow Maps and TSR. Enable mesh distance fields for software tracing. Restart and allow shaders to finish.
2. **Enable Nanite On Imported Meshes** opts into an editor rebuild for desktop HD meshes with source descriptions. This can stall the editor. For packaged Nanite, import a prepared uncompressed copy of the desired static meshes in the editor, enable Nanite in Static Mesh Editor, save and cook them for a fixed scene. Runtime Interchange meshes do not automatically gain cooked Nanite clusters. Avoid rendering duplicate static and runtime geometry. Use conventional meshes and supported lighting settings on hardware without these features.
3. The bootstrap creates movable sun and moon lights, real-time skylight, sky atmosphere, height fog and volumetric cloud components. Lumen is a project renderer setting. For manual loader-only levels call **Configure Temple Atmosphere** once for a warm movable sun, Sky Atmosphere and Sky Light. Skip this in maps with an existing lighting rig. Add a Volumetric Cloud actor, assign a volume material and tune cloud cover, sun elevation and exposure in an unbound Post Process Volume. Avoid extra point lights.

## PCVR with OpenXR

1. Enable XRBase and OpenXR and select the active OpenXR runtime for the headset. Connect Quest Link or SteamVR before VR Preview. Use floor-level tracking and World to Meters 100. The explorer supplies both tracked hands and a separate VR origin. In Project Settings → Input map the headset profile’s left thumbstick Y/X to axis mappings `TempleForward` and `TempleStrafe`, and right X to `TempleTurn`. Restart the editor after editing OpenXR mappings. Snap turn defaults to 30 degrees.
2. Start with forward shading, MSAA and instanced stereo where supported. Disable Lumen, Nanite and volumetric clouds for this baseline. Restart after changing the renderer. Set the capsule and teleport navigation against the generated colliders. Rebuild or update navigation after swaps.
3. Run VR Preview, then a packaged headset build. Measure frame time at the device's refresh rate. Change the amah while stationary and verify eye height and terrain remain fixed. Use a world-space Widget Component and Widget Interaction Component for HUD input.

## Niagara and 4K Sequencer

1. Assign optional looping Niagara systems in **Effects**. Fire and an upright smoke pillar (Avos 5:5) share `vfx-altar-fire`. Incense uses `vfx-ketores` during both Tamid windows. Lamps use `vfx-menorah-lamp-*` from evening through night watch. The spring uses `vfx-water-source` (Yechezkel 47). Missing systems use simple tinted engine shapes with at most two shadowless rectangular lights, one for the altar and one shared by active lamps. The loader adjusts roughness and metalness on named GLB materials before translation and retains cloth face textures.
2. Enable Movie Render Queue. Add Cine Camera Actors, a Level Sequence, Camera Cuts and transform tracks. Set the desired era and choices in the render map at BeginPlay. Start sequence playback and rendering once imports and effects are ready. Ensure a separate render process has access to the same local files.
3. Set output to 3840 × 2160 at 24 or 30 fps. Start with eight temporal samples and 32 warm-up frames, lock exposure and output a short EXR or PNG sequence. Check framing, shadows, reflections and smoke for temporal artifacts before rendering the full range.

## Verification

Run `python3 engines/unreal/test_archive.py` with g++ and zlib development headers for standalone ZIP checks. Build the plugin with UnrealBuildTool for both editor and packaged game targets. In each engine version test one legacy and one modular directory, rapid era changes during import, both scale settings, a variant with collision deltas, Hebrew HUD text, anchor replacement and actor teardown. Verify a one-meter east, south and vertical displacement against the imported geometry before recording.


For optional Linux packaging in GitHub Actions, configure repository secrets `EPIC_GHCR_USER` and `EPIC_GHCR_TOKEN` for an Epic-authorized GitHub account with package read access. Dispatch **Build & Verify Unreal Engine 5 Plugin** once per engine version. Without both secrets the workflow skips compilation.
