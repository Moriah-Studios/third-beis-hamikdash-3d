# SPDX-License-Identifier: MIT
"""Smoke checks for the generated project on machines without Unreal."""
import json
from pathlib import Path
import sys

root, mode, version, bundled = sys.argv[1:]
root = Path(root)
game = "ThirdBeisHaMikdash"
plugin = game + "EnginePack"
vr = mode == "pcvr"
offline = bundled.lower() == "true"


def check(file, *values):
    text = (root / file).read_text(encoding="utf-8")
    for value in values:
        assert value in text, (file, value)
    return text


project = json.loads(check(f"{game}.uproject"))
assert project["EngineAssociation"] == version
assert project["Modules"][0]["Name"] == game
enabled = {item["Name"]: item["Enabled"] for item in project["Plugins"]}
assert enabled[plugin] and enabled["Niagara"] and enabled["OpenXR"] == vr
check(f"Plugins/{plugin}/{plugin}.uplugin", version + ".0")
for suffix in ("", "Editor"):
    check(f"Source/{game}{suffix}.Target.cs", f"class {game}{suffix}Target : TargetRules",
          f"TargetType.{suffix or 'Game'}", f'ExtraModuleNames.Add("{game}")',
          "Unreal" + version.replace(".", "_"))
check(f"Source/{game}/{game}.Build.cs", f"class {game} : ModuleRules", plugin)
check(f"Source/{game}/{game}.h", "CoreMinimal.h")
check(f"Source/{game}/{game}.cpp", "IMPLEMENT_PRIMARY_GAME_MODULE")
check("Config/DefaultEngine.ini", "GameDefaultMap=/Engine/Maps/Entry",
      f"GlobalDefaultGameMode=/Script/{plugin}.TempleExperienceGameMode",
      "DefaultGraphicsRHI_DX12", "r.DynamicGlobalIlluminationMethod=1", "r.ReflectionMethod=1",
      "r.Nanite.ProjectEnabled=True", "r.SupportSkyAtmosphere=True")
settings = check("Config/DefaultGame.ini", f"ProjectName={game}", f"bStartInVR={vr}",
                 'ProjectDisplayedTitle="Third Beis HaMikdash 3D"', "ReleaseTag=")
assert ('+DirectoriesToAlwaysStageAsNonUFS=(Path="TemplePack")' in settings) == offline
assert (root / "Content/TemplePack/manifest.json").is_file() == offline
inputs = check("Config/DefaultInput.ini", "Key=Escape", "Key=W,", "Key=MouseX")
assert ("TempleTurn" in inputs) == vr
print(f"Validated {mode} UE {version}, bundled={offline}")
