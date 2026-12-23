# SPDX-License-Identifier: MIT
"""Smoke checks for the generated project on machines without Unreal."""
import argparse
import json
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("root", type=Path)
parser.add_argument("mode")
parser.add_argument("version")
parser.add_argument("bundled")
parser.add_argument("--platform", choices=["Win64", "Linux"], default="Win64")
args = parser.parse_args()
root, mode, version = args.root, args.mode, args.version
game = "ThirdBeisHaMikdash"
plugin = game + "EnginePack"
vr = mode == "pcvr"
offline = args.bundled.lower() == "true"


def check(file, *values):
    text = (root / file).read_text(encoding="utf-8")
    for value in values:
        assert value in text, (file, value)
    return text


project = json.loads(check(f"{game}.uproject"))
assert project["EngineAssociation"] == version
assert project["Modules"][0]["Name"] == game
plugins = {item["Name"]: item for item in project["Plugins"]}
assert plugins[plugin]["Enabled"] and plugins["Niagara"]["Enabled"] and plugins["OpenXR"]["Enabled"] == vr
for tool in ("PythonScriptPlugin", "EditorScriptingUtilities"):
    assert plugins[tool]["Enabled"] and plugins[tool]["TargetAllowList"] == ["Editor"]
descriptor = json.loads(check(f"Plugins/{plugin}/{plugin}.uplugin", version + ".0"))
assert args.platform in descriptor["SupportedTargetPlatforms"]
for suffix in ("", "Editor"):
    check(f"Source/{game}{suffix}.Target.cs", f"class {game}{suffix}Target : TargetRules",
          f"TargetType.{suffix or 'Game'}", f'ExtraModuleNames.Add("{game}")',
          "Unreal" + version.replace(".", "_"))
check(f"Source/{game}/{game}.Build.cs", f"class {game} : ModuleRules", plugin)
check(f"Source/{game}/{game}.h", "CoreMinimal.h")
check(f"Source/{game}/{game}.cpp", "IMPLEMENT_PRIMARY_GAME_MODULE")
engine = check("Config/DefaultEngine.ini", "GameDefaultMap=/Engine/Maps/Entry",
               f"GlobalDefaultGameMode=/Script/{plugin}.TempleExperienceGameMode",
               "r.DefaultFeature.AutoExposure.ExtendDefaultLuminanceRange=True",
               "r.DefaultFeature.AutoExposure.Bias=-0.35", "r.Shadow.Virtual.Enable=1",
               "r.AntiAliasingMethod=4", "r.VolumetricCloud=1",
               "r.Lumen.TranslucencyReflections.FrontLayer.EnableForProject=1",
               "r.DynamicGlobalIlluminationMethod=1", "r.ReflectionMethod=1",
               "r.Nanite.ProjectEnabled=True", "r.SupportSkyAtmosphere=True")
if not vr:
    check("Config/DefaultEngine.ini",
          "r.GBufferFormat=5",
          "r.VolumetricFog=1",
          "r.Shadow.Virtual.MaxPhysicalPages=4096",
          "r.DynamicRes.OperationMode=2",
          "r.Streaming.LimitPoolSizeToVRAM=1",
          "r.PSOPrecaching=1")
    if args.platform == "Linux":
        check("Config/DefaultEngine.ini",
              "r.RayTracing=False",
              "r.Lumen.HardwareRayTracing=False",
              "r.Lumen.Reflections.HardwareRayTracing=False")
    else:
        check("Config/DefaultEngine.ini",
              "r.RayTracing=True",
              "r.Lumen.HardwareRayTracing=True",
              "r.Lumen.Reflections.HardwareRayTracing=True",
              "r.Lumen.HardwareRayTracing.LightingMode=2")
        if int(version.split(".")[1]) >= 8:
            check("Config/DefaultEngine.ini",
                  "r.MegaLights.Allowed=1",
                  "r.MegaLights.EnableForProject=1")
if args.platform == "Linux":
    assert "Linux" in project["TargetPlatforms"]
    assert "Linux" in plugins[plugin]["SupportedTargetPlatforms"]
    check("Config/DefaultEngine.ini", "[/Script/LinuxTargetPlatform.LinuxTargetSettings]",
          "DefaultGraphicsRHI=DefaultGraphicsRHI_Vulkan", "+TargetedRHIs=SF_VULKAN_SM6")
    assert "WindowsTargetPlatform" not in engine and "DX12" not in engine
else:
    check("Config/DefaultEngine.ini", "[/Script/WindowsTargetPlatform.WindowsTargetSettings]",
          "DefaultGraphicsRHI=DefaultGraphicsRHI_DX12", "+D3D12TargetedShaderFormats=PCD3D_SM6")
    assert "LinuxTargetPlatform" not in engine
settings = check("Config/DefaultGame.ini", f"ProjectName={game}", f"bStartInVR={vr}",
                 '+DirectoriesToAlwaysCook=(Path="/Game/TempleMaterials")',
                 '+DirectoriesToAlwaysCook=(Path="/Engine/EngineSky/VolumetricClouds")',
                 'ProjectDisplayedTitle="Third Beis HaMikdash 3D"', "ReleaseTag=")
assert ('+DirectoriesToAlwaysStageAsNonUFS=(Path="TemplePack")' in settings) == offline
assert (root / "Content/TemplePack/manifest.json").is_file() == offline
inputs = check("Config/DefaultInput.ini", "Key=Escape", "Key=W,", "Key=MouseX")
assert ("TempleTurn" in inputs) == vr
print(f"Validated {mode} UE {version}, bundled={offline}")
