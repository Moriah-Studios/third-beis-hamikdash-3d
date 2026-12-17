# Third Beis HaMikdash — Unity URP Engine Pack (`org.farbreng.third-beis-hamikdash.engine-pack`)

Drop-in Unity URP package for loading the Third Beis HaMikdash 3D models (`.glb`) and bilingual Torah metadata (`data/*.json`) across **Windows, macOS, Linux, Android, iOS, Meta Quest (OpenXR), and Apple Vision Pro (visionOS / PolySpatial)**.

## Quick Start (Zero Manual Setup)

1. Open your **Unity 6 (URP)** project.
2. Open **Window → Package Manager → `+` → Add package from git URL…** and paste:
   ```text
   https://github.com/shliachtx/third-beis-hamikdash-3d.git?path=/engines/unity
   ```
   - `com.unity.cloud.gltfast` installs automatically and `ThirdBeisHaMikdash.EnginePack.asmdef` defines `GLTFAST` automatically via `versionDefines`.
3. Install **`com.unity.meshopt.decompress`** via **Package Manager → `+` → Add package by name…** (or click the one-click button in Step 4) so glTFast decodes the compressed `-meshopt.zip` GLBs.
4. Click **Tools → Third Beis HaMikdash → Setup Scene & Engine Pack**:
   - Click **Install `com.unity.meshopt.decompress`** (if not installed yet).
   - Click **Create Playable Scene** to spawn `Main Camera`, `Directional Light`, `TemplePackLoader`, and `TemplePackAppController`.
   - Choose either:
     - **Download Offline Pack to `StreamingAssets/engine-pack/`** (embeds `v1.1.0-meshopt.zip` directly in your build), or
     - Leave `StreamingAssets` empty — `TemplePackAppController` prompts and downloads `v1.1.0-meshopt.zip` into `Application.persistentDataPath/engine-pack/` on first launch with SHA-256 verification.
5. Press **Play**.

## Included Components
- **`TemplePackLoader`**: Loads `manifest.json` + Torah JSONs, imports Era & Keilim `.glb` models via `glTFast`, spawns X-mirrored `BoxCollider`s from `WALL_COLLIDERS`, frames Era cameras, and drives `kli-part-*` exploded views, translucent X-Ray shells, and golden part highlights.
- **`TemplePackDownloader`**: Downloads `third-beis-hamikdash-engine-pack-<tag>-meshopt.zip` + mandatory `.sha256` from GitHub Releases with SHA-256 verification and crash-recoverable Zip-Slip-safe extraction.
- **`TemplePackAppController`**: Ready-to-run Orbit/Walk camera controller, Era switcher (all 6 eras), Keilim Studio mode (explode slider, X-Ray shell, part focus), bilingual EN/Hebrew toggle, and Legacy + New Input System fallback support.
- **`TemplePackHud` & `HebrewRtlHelper`**: Responsive dark-gold UGUI HUD with Era summary cards, Camera Highlights, Keilim Studio controls, searchable 122-entry Torah Sources Drawer (with camera focus), visual-order Hebrew RTL shaping, and World-Space XR panel mode.
- **`TemplePackXrRig`**: Zero-dependency `UnityEngine.XR` rig supporting Meta Quest (OpenXR) smooth locomotion/snap-turn, Keilim tabletop presentation, right-stick Explode + grip X-Ray, and Apple Vision Pro (PolySpatial) World-Space HUD anchoring.
- **`TemplePackSetupWindow` & `TemplePackBuildScript`** (`Editor/`): One-click scene setup, `com.unity.meshopt.decompress` / OpenXR / PolySpatial installers, URP + glTFast shader retention, and batch-mode CI build entry point for `.github/workflows/build-unity-apps.yml`.

## License
Licensed under **GNU GPL v3.0 (`GPL-3.0-or-later`)** — retain `LICENSE` with any distributed build or asset pack.
