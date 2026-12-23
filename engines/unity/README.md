# Third Beis HaMikdash — Unity URP Engine Pack (`app.mikdash`)

Drop-in Unity URP package for loading the Third Beis HaMikdash 3D models (`.glb`) and bilingual Torah metadata (`data/*.json`) across **Windows, macOS, Linux, Android, iOS, Meta Quest (OpenXR), and Apple Vision Pro (visionOS / PolySpatial)**.

## Quick Start (Zero Manual Setup)

1. Open your **Unity 6 (URP)** project.
2. Open **Window → Package Manager → `+` → Add package from git URL…** and paste:
   ```text
   https://github.com/Moriah-Studios/third-beis-hamikdash-3d.git?path=/engines/unity
   ```
   - `com.unity.cloud.gltfast` installs automatically and `ThirdBeisHaMikdash.EnginePack.asmdef` defines `GLTFAST` automatically via `versionDefines`.
3. Install **`com.unity.meshopt.decompress`** via **Package Manager → `+` → Add package by name…** (or click the one-click button in Step 4) so glTFast decodes the compressed `-meshopt.zip` GLBs.
4. Click **Tools → Third Beis HaMikdash → Setup Scene & Engine Pack**:
   - Click **Install `com.unity.meshopt.decompress`** (if not installed yet).
   - Click **Create Playable Scene** to spawn `Main Camera`, `Directional Light`, `TemplePackLoader`, and `TemplePackAppController`.
   - Choose either:
     - **Download Offline Pack to `StreamingAssets/engine-pack/`** (embeds `v1.4.0-meshopt.zip` directly in your build), or
     - Leave `StreamingAssets` empty — `TemplePackAppController` prompts and downloads `v1.4.0-meshopt.zip` into `Application.persistentDataPath/engine-pack/` on first launch with SHA-256 verification.
5. Press **Play**.

## Included Components
- **`TemplePackLoader`**: Loads `manifest.json` + Torah JSONs, imports Era & Keilim `.glb` models via `glTFast`, applies one-time PBR material enhancements (`anisoLevel = 8`, Trilinear filtering, Specular-AA smoothness clamping, AO strength boost, GPU instancing), spawns X-mirrored `BoxCollider`s from `WALL_COLLIDERS`, frames Era cameras, and drives `kli-part-*` exploded views, translucent X-Ray shells, and golden part highlights.
  An era loads behind the one on screen and takes its place in a single frame. `SetCutaway`, `Stories`, `Playthroughs`, `Events`, `SequencesForEra` and `ShittahControls` expose the rest of the pack.
- **`TemplePackFx`**: Animated altar fire, embers and smoke, Menorah flames, incense, and flowing water, attached to each model as it loads and released with it.
- **`TemplePackStudyData`**: Reads the stories, sequences, playthroughs, festivals and Shittos into one step-by-step model. Commentaries and Korban notes come from `Resources/ThirdBeisHaMikdash/StudyNotes.json`.
- **`TemplePackDownloader`**: Downloads `third-beis-hamikdash-engine-pack-<tag>-meshopt.zip` + mandatory `.sha256` from GitHub Releases with SHA-256 verification and crash-recoverable Zip-Slip-safe extraction.
- **`TemplePackAppController`**: Ready-to-run Orbit/Walk camera controller, Era switcher (all 6 eras), Keilim Studio mode (explode slider, X-Ray shell, part focus), bilingual EN/Hebrew toggle, and Legacy + New Input System fallback support.
- **`TemplePackGuide`** (part of the controller): Plays any story, sequence, playthrough or festival with smooth camera flights, and adds the Sanctuary cutaway and the keyboard shortcuts.
- **`TemplePackRuler`**: Measures between two points in amos and in metres.
- **`TemplePackHudStudy`** (part of the HUD): The Learn page, the playback card, the 100 amos of the Heichal, the ruler readout and the Shittos.
- **`TemplePackHud` & `HebrewRtlHelper`**: Responsive dark-gold UGUI HUD with Era summary cards, Camera Highlights, Keilim Studio controls, searchable 315-entry Torah Sources Drawer (with camera focus), visual-order Hebrew RTL shaping, and World-Space XR panel mode.
- **`TemplePackXrRig`**: Zero-dependency `UnityEngine.XR` rig supporting Meta Quest (OpenXR) smooth locomotion/snap-turn, Keilim tabletop presentation, right-stick Explode + grip X-Ray, and Apple Vision Pro (PolySpatial) World-Space HUD anchoring.
- **`TemplePackSetupWindow` & `TemplePackBuildScript`** (`Editor/`): One-click scene setup, `com.unity.meshopt.decompress` / OpenXR / PolySpatial installers, URP + glTFast shader retention, and batch-mode CI build entry point for `.github/workflows/build-unity-apps.yml`.

## Keyboard

| Key | Action |
|---|---|
| `1`–`6` | Open an era, in the order of the Eras list |
| `Tab` or `M` | Open or close the menu |
| `C` | Sanctuary cutaway |
| `R` | Ruler: click two points |
| `Space` | Play or pause |
| `←` `→` | Previous or next step |
| `H` | Hide or show the controls |
| `Esc` | Close the ruler, card or program |
| `F9` | Show what the app sees of the pointer, for a report of clicks that do nothing |

## Clicks on Linux

The HUD uses `InputSystemUIInputModule` when `com.unity.inputsystem` is installed, and `StandaloneInputModule` otherwise. Install the Input System package and set **Active Input Handling** to **Both** for Wayland desktops. The package finds the module by name, so a build with code stripping needs a `link.xml` that preserves `Unity.InputSystem`. The release workflow writes that file.

## License
Licensed under **GNU GPL v3.0 (`GPL-3.0-or-later`)** — retain `LICENSE` with any distributed build or asset pack.
