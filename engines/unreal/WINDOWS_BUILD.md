# Build Third Beis HaMikdash for Win64

## Prepare Windows once

1. Use 64-bit Windows 10 or 11. Install Visual Studio 2022 with **Desktop development with C++**, **Game development with C++**, MSVC v143 x64/x86 tools and a Windows 10 or 11 SDK. Include the MSVC toolset requested by UnrealBuildTool if it reports a missing version.
2. In Epic Games Launcher install Unreal Engine 5.9 (or 5.4–5.8) with Windows support. Launch the editor once to complete prerequisite installation. The script checks for the built-in `Engine/Content/Maps/Entry.umap` before building. No project level is needed.
3. Install Python 3.10+ on PATH as `python`. No pip packages are required. Use a short checkout path such as `C:\src\temple` and run PowerShell from the repository root. The first build downloads pinned MIT codec sources from GitHub. Allow space for shader caches, intermediate files, a staged copy and the ZIP.

## Build locally

Choose one command for a Shipping build that works without a network connection at launch.

```powershell
.\engines\unreal\Build-Windows.ps1 -Mode Desktop -BundlePack
.\engines\unreal\Build-Windows.ps1 -Mode PCVR -BundlePack
```

The script looks under `C:\Program Files\Epic Games` for UE_5.9 down through UE_5.4. To override the installation, release, output folder or configuration, use for example

```powershell
.\engines\unreal\Build-Windows.ps1 -Mode Desktop -UeRoot D:\Epic\UE_5.4 -Config Development -ReleaseTag v1.4.0 -OutDir C:\Builds
```

Omit `-BundlePack` for an online build. The bootstrap checks an explicit pack directory first, then `Content/TemplePack/manifest.json`, then the configured GitHub release. Offline builds download the desktop HD ZIP at build time, verify the release's SHA-256 sidecar and stage the extracted pack as loose files. A missing HD release or checksum fails the offline build. See [licensing and distribution](README.md#licensing-and-distribution) before distributing an offline package.

Find the ZIP and adjacent `.sha256` in `Win64Build` or your output folder. Compare `Get-FileHash` with the sidecar, extract the entire ZIP and run `Windows\ThirdBeisHaMikdash.exe`. Keep the adjacent folders intact. For offline verification disconnect the network before launch and confirm the Temple loads and era switching works. WASD moves, right-drag looks, Escape toggles cursor capture and E/Q changes altitude. For PCVR select the active OpenXR runtime and connect the headset before launch. The generated VR host starts in VR with Touch and Index stick bindings. The Slate HUD remains on the desktop. Both modes request DX12 and Lumen. Check headset frame times and see [PCVR tuning](README.md#pcvr-with-openxr) for lower-cost settings.

## Generate a project without packaging

```powershell
python engines/unreal/scaffold_windows_project.py --out C:\TempleHost --mode pcvr --ue-version 5.9 --copy-plugin
```

Use an empty destination. Add `--bundle-pack` to download or `--bundle-pack C:\Packs\HD` for a trusted extracted folder or local ZIP with manifest, LICENSE, data and models at its root. Local inputs are user-verified. Use `--skip-codec` only for scaffold tests, uncompressed assets or an already installed codec. Right-click the generated project, generate Visual Studio project files and build Development Editor before opening. The packaged build script compiles this editor target automatically before cooking. On failure it leaves the printed work directory for diagnosis.

## Trigger builds from GitHub

**Actions → Build Unreal Windows → Run workflow** always validates both host projects on a hosted Windows runner and uploads their source. Select the engine version, tag and optional bundled pack. Leave `run_packaged_build` off for this check alone.

To enable executable builds, complete these three steps.

1. Prepare a dedicated Windows machine as above. Install the selected engine in its default Launcher directory. Check that the runner account can run `python --version` and access the compiler, engine and GitHub. Restrict the runner to trusted code and branches.
2. Under **Settings → Actions → Runners → New self-hosted runner**, select Windows x64. Follow GitHub's download and registration commands, add the custom label **ue5** alongside the default labels, and start the runner as a service or with `.\run.cmd`. Confirm it appears online.
3. Dispatch **Build Unreal Windows** on a trusted ref with `run_packaged_build` enabled (and optional `attach_to_release` to upload `ThirdBeisHaMikdash-Unreal-Win64-*.zip` + `.sha256` directly to `release_tag`). Publishing a GitHub Release also triggers the `unreal-build`-gated UE 5.9 Desktop offline + Nanite Win64 build and release upload automatically. Choose Desktop or PCVR. After validation the self-hosted runner builds Shipping. Download the Unreal-Win64 artifact or release asset and extract it to obtain the game ZIP and checksum.
