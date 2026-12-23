# SPDX-License-Identifier: MIT
"""Generate a standalone Win64 or Linux host for the MIT Engine Pack plugin."""
import argparse
import hashlib
import json
from pathlib import Path, PureWindowsPath
import re
import shutil
import subprocess
import sys
import tempfile
from urllib.request import urlopen
import zipfile

ROOT = Path(__file__).resolve().parent
GAME = "ThirdBeisHaMikdash"
PLUGIN = GAME + "EnginePack"
RELEASES = "https://github.com/Moriah-Studios/third-beis-hamikdash-3d/releases/download"
NOTO_HEBREW_BASE = "https://raw.githubusercontent.com/notofonts/noto-fonts/ffebf8c1ee449e544955a7e813c54f9b73848eac/hinted/ttf/NotoSansHebrew"
NOTO_HEBREW_FONTS = {
    "NotoSansHebrew-Regular.ttf": "a7fa16fffb27bedb060a0866267c29e9859aeb9c21cc33f5b3aaf6eb062eca85",
    "NotoSansHebrew-Bold.ttf": "a30243d1c625eaf63bb889f036fe9de97e81d9248976f89e6e4252f9668c832e",
}


def install_hebrew_fonts(destination):
    destination.mkdir(parents=True, exist_ok=True)
    for name, expected in NOTO_HEBREW_FONTS.items():
        target = destination / name
        if target.is_file() and hashlib.sha256(target.read_bytes()).hexdigest() == expected:
            continue
        with urlopen(f"{NOTO_HEBREW_BASE}/{name}", timeout=60) as response:
            data = response.read()
        if hashlib.sha256(data).hexdigest() != expected:
            raise ValueError(f"SHA-256 mismatch for {name}")
        target.write_bytes(data)


def bundle(source, tag, destination):
    with tempfile.TemporaryDirectory() as tmp:
        if source == "download":
            url = f"{RELEASES}/{tag}/third-beis-hamikdash-engine-pack-{tag}-desktop-hd.zip"
            with urlopen(url + ".sha256", timeout=60) as response:
                expected = response.read(4096).decode("ascii").split()[0]
            source = Path(tmp) / "pack.zip"
            digest = hashlib.sha256()
            with urlopen(url, timeout=120) as response, source.open("wb") as output:
                while chunk := response.read(1024 * 1024):
                    digest.update(chunk)
                    output.write(chunk)
            if digest.hexdigest() != expected.lower():
                raise ValueError("Desktop HD archive SHA-256 mismatch")
        source = Path(source)
        if source.is_dir():
            shutil.copytree(source, destination)
        else:
            with zipfile.ZipFile(source) as archive:
                seen = set()
                for item in archive.infolist():
                    path = PureWindowsPath(item.filename)
                    if (path.anchor or ".." in path.parts or path in seen
                            or any(part.endswith((" ", ".")) or re.search(r'[<>:"|?*]', part)
                                   for part in path.parts)):
                        raise ValueError(f"Unsafe or duplicate pack path: {path}")
                    seen.add(path)
                archive.extractall(destination)
    for name in ("manifest.json", "LICENSE", "data", "models"):
        if not (destination / name).exists():
            raise ValueError(f"Missing {name} in pack")
    json.loads((destination / "manifest.json").read_text(encoding="utf-8"))


def generate(args):
    out = args.out.resolve()
    if out.exists() and any(out.iterdir()):
        raise ValueError("Choose an empty project directory to avoid stale content")
    if not re.fullmatch(r"v[\w.-]{1,79}", args.release_tag, re.ASCII) or ".." in args.release_tag:
        raise ValueError("Invalid release tag")
    if not args.skip_codec:
        subprocess.run([sys.executable, ROOT / "install_codec.py"], check=True)

    def write(name, text):
        path = out / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes((text.strip() + "\n").encode("utf-8"))

    vr = args.mode == "pcvr"
    (out / "Content").mkdir(parents=True)
    if args.bundle_pack:
        bundle(args.bundle_pack, args.release_tag, out / "Content/TemplePack")
    if args.copy_plugin:
        plugin = out / "Plugins" / PLUGIN
        shutil.copytree(ROOT / PLUGIN, plugin,
                        ignore=shutil.ignore_patterns("Intermediate", "Binaries", "Saved"))
        shutil.copyfile(ROOT / "LICENSE", plugin / "LICENSE")
        descriptor = plugin / f"{PLUGIN}.uplugin"
        metadata = json.loads(descriptor.read_text())
        metadata["EngineVersion"] = args.ue_version + ".0"
        write(descriptor, json.dumps(metadata, indent=2))
    pack_plugin = {"Name": PLUGIN, "Enabled": True}
    plugins = [pack_plugin, {"Name": "Niagara", "Enabled": True}, {"Name": "OpenXR", "Enabled": vr}]
    for editor_plugin in ("PythonScriptPlugin", "EditorScriptingUtilities"):
        plugins.append({"Name": editor_plugin, "Enabled": True, "TargetAllowList": ["Editor"]})
    project = {
        "FileVersion": 3, "EngineAssociation": args.ue_version,
        "Modules": [{"Name": GAME, "Type": "Runtime", "LoadingPhase": "Default"}],
        "Plugins": plugins,
    }
    if args.platform == "Linux":
        project["TargetPlatforms"] = ["Linux"]
        pack_plugin["SupportedTargetPlatforms"] = ["Linux"]
    write(f"{GAME}.uproject", json.dumps(project, indent=2))
    for suffix in ("", "Editor"):
        target = GAME + suffix
        write(f"Source/{target}.Target.cs", f"""
using UnrealBuildTool;

public class {target}Target : TargetRules
{{
    public {target}Target(TargetInfo Target) : base(Target)
    {{
        Type = TargetType.{suffix or 'Game'};
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal{args.ue_version.replace('.', '_')};
        ExtraModuleNames.Add("{GAME}");
    }}
}}
""")
    module = f"Source/{GAME}/{GAME}"
    write(module + ".Build.cs", f"""
using UnrealBuildTool;

public class {GAME} : ModuleRules
{{
    public {GAME}(ReadOnlyTargetRules Target) : base(Target)
    {{
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new[] {{ "Core", "CoreUObject", "Engine", "{PLUGIN}" }});
    }}
}}
""")
    write(module + ".h", '#pragma once\n#include "CoreMinimal.h"')
    write(module + ".cpp", f'''#include "{GAME}.h"
#include "Modules/ModuleManager.h"
IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, {GAME}, "{GAME}");''')
    if args.platform == "Linux":
        graphics = """[/Script/LinuxTargetPlatform.LinuxTargetSettings]
DefaultGraphicsRHI=DefaultGraphicsRHI_Vulkan
-TargetedRHIs=SF_VULKAN_SM5
+TargetedRHIs=SF_VULKAN_SM6"""
    else:
        graphics = """[/Script/WindowsTargetPlatform.WindowsTargetSettings]
DefaultGraphicsRHI=DefaultGraphicsRHI_DX12
+D3D12TargetedShaderFormats=PCD3D_SM6"""
    if vr:
        desktop_ultra = ""
    elif args.platform == "Linux":
        # Linux Vulkan: Software Lumen (Global Distance Fields) avoids NVIDIA Vulkan SM6 HWRT/MegaLights NVVM failures
        # while retaining full Lumen GI, Lumen Reflections, Virtual Shadow Maps, Volumetric Fog/Clouds, and TSR.
        desktop_ultra = """r.RayTracing=False
r.Lumen.HardwareRayTracing=False
r.Lumen.Reflections.HardwareRayTracing=False
r.Lumen.Reflections.MaxRoughnessToTrace=0.6
r.GBufferFormat=5
r.VolumetricFog=1
r.VolumetricFog.GridPixelSize=4
r.VolumetricFog.GridSizeZ=128
r.VolumetricCloud.Shadow.SampleAtmosphericLightShadowmap=1
r.Shadow.Virtual.MaxPhysicalPages=4096
r.Shadow.Virtual.SMRT.RayCountDirectional=8
r.DynamicRes.OperationMode=2
r.DynamicRes.MinScreenPercentage=55
r.DynamicRes.MaxScreenPercentage=100
r.DynamicRes.FrameTimeBudget=16.6
r.Streaming.PoolSize=2048
r.Streaming.LimitPoolSizeToVRAM=1
r.ShaderPipelineCache.Enabled=1
r.PSOPrecaching=1
r.PSOPrecache.ProxyCreationWhenPSOReady=0"""
    else:
        desktop_ultra = """r.RayTracing=True
r.Lumen.HardwareRayTracing=True
r.Lumen.Reflections.HardwareRayTracing=True
r.Lumen.HardwareRayTracing.LightingMode=2
r.Lumen.Reflections.MaxRoughnessToTrace=0.6
r.GBufferFormat=5
r.VolumetricFog=1
r.VolumetricFog.GridPixelSize=4
r.VolumetricFog.GridSizeZ=128
r.VolumetricCloud.Shadow.SampleAtmosphericLightShadowmap=1
r.Shadow.Virtual.MaxPhysicalPages=4096
r.Shadow.Virtual.SMRT.RayCountDirectional=8
r.DynamicRes.OperationMode=2
r.DynamicRes.MinScreenPercentage=55
r.DynamicRes.MaxScreenPercentage=100
r.DynamicRes.FrameTimeBudget=16.6
r.Streaming.PoolSize=2048
r.Streaming.LimitPoolSizeToVRAM=1
r.ShaderPipelineCache.Enabled=1
r.PSOPrecaching=1
r.PSOPrecache.ProxyCreationWhenPSOReady=0"""
    ue_minor = int(args.ue_version.split(".")[1])
    megalights_section = "" if (vr or ue_minor < 8 or args.platform == "Linux") else """
[SystemSettings]
r.MegaLights.Allowed=1
r.MegaLights.EnableForProject=1"""
    write("Config/DefaultEngine.ini", f"""
[/Script/EngineSettings.GameMapsSettings]
GameDefaultMap=/Engine/Maps/Entry
EditorStartupMap=/Engine/Maps/Entry
GlobalDefaultGameMode=/Script/{PLUGIN}.TempleExperienceGameMode

{graphics}

[/Script/Engine.RendererSettings]
r.DefaultFeature.AutoExposure=True
r.DefaultFeature.AutoExposure.Method=0
r.DefaultFeature.AutoExposure.ExtendDefaultLuminanceRange=True
r.DefaultFeature.AutoExposure.Bias=-0.35
r.AntiAliasingMethod=4
r.VolumetricCloud=1
r.Lumen.TranslucencyReflections.FrontLayer.EnableForProject=1
r.GenerateMeshDistanceFields=True
r.DynamicGlobalIlluminationMethod=1
r.ReflectionMethod=1
r.Nanite.ProjectEnabled=True
r.SupportSkyAtmosphere=True
r.Shadow.Virtual.Enable=1
{desktop_ultra}
{megalights_section}
""")
    (out / "Content/TempleFonts").mkdir(parents=True, exist_ok=True)
    if not args.skip_codec:
        install_hebrew_fonts(out / "Content/TempleFonts")
    staging = '+DirectoriesToAlwaysStageAsNonUFS=(Path="TemplePack")' if args.bundle_pack else ""
    cook_nanite = '+DirectoriesToAlwaysCook=(Path="/Game/TempleNanite")' if args.cook_nanite else ""
    write("Config/DefaultGame.ini", f"""
[/Script/EngineSettings.GeneralProjectSettings]
ProjectName={GAME}
ProjectDisplayedTitle="Third Beis HaMikdash 3D"
bStartInVR={vr}

[/Script/{PLUGIN}.TempleExperienceBootstrap]
ReleaseTag={args.release_tag}

[/Script/UnrealEd.ProjectPackagingSettings]
InternationalizationPreset=All
+CulturesToStage=en
+CulturesToStage=he
+MapsToCook=(FilePath="/Engine/Maps/Entry")
+DirectoriesToAlwaysCook=(Path="/Game/TempleMaterials")
+DirectoriesToAlwaysCook=(Path="/Engine/EngineSky/VolumetricClouds")
+DirectoriesToAlwaysCook=(Path="/Interchange")
+DirectoriesToAlwaysCook=(Path="/InterchangeAssets")
+DirectoriesToAlwaysStageAsNonUFS=(Path="TempleFonts")
{cook_nanite}
{staging}
""")
    # Desktop input is polled directly by the pawn. Keep XR axes separate to avoid doubling WASD.
    inputs = ["[/Script/Engine.InputSettings]", "bCaptureMouseOnLaunch=False",
              '+ActionMappings=(ActionName="ToggleCursor",Key=Escape)']
    for axis, key, scale in (("MoveForward", "W", 1), ("MoveForward", "S", -1),
                             ("MoveRight", "D", 1), ("MoveRight", "A", -1),
                             ("LookX", "MouseX", 1), ("LookY", "MouseY", -1)):
        inputs.append(f'+AxisMappings=(AxisName="{axis}",Key={key},Scale={scale}.0)')
    if vr:
        for device in ("OculusTouch", "ValveIndex"):
            for axis, key in (("Forward", "Left_Thumbstick_Y"), ("Strafe", "Left_Thumbstick_X"),
                              ("Turn", "Right_Thumbstick_X")):
                inputs.append(f'+AxisMappings=(AxisName="Temple{axis}",Key={device}_{key},Scale=1.0)')
    write("Config/DefaultInput.ini", "\n".join(inputs))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--platform", choices=["Win64", "Linux"], default="Win64")
    parser.add_argument("--mode", choices=["desktop", "pcvr"], default="desktop")
    parser.add_argument("--ue-version", choices=["5.9", "5.8", "5.7", "5.6", "5.5", "5.4"], default="5.9")
    parser.add_argument("--release-tag", default="v1.4.0")
    parser.add_argument("--bundle-pack", nargs="?", const="download", metavar="ZIP_OR_DIRECTORY")
    parser.add_argument("--cook-nanite", action="store_true")
    parser.add_argument("--copy-plugin", action="store_true")
    parser.add_argument("--skip-codec", action="store_true")
    generate(parser.parse_args())
