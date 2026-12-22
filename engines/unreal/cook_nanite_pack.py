# SPDX-License-Identifier: MIT
"""Headless UnrealEditor-Cmd Python pass: import bundled TemplePack GLBs as cooked Nanite + Lumen meshes.

Invoked automatically by Build-Linux.sh (--cook-nanite) or Build-Windows.ps1 (-CookNanite):
  UnrealEditor-Cmd ThirdBeisHaMikdash.uproject -ExecutePythonScript=cook_nanite_pack.py \
      -unattended -nop4 -nosplash -NullRHI
"""
import json
from pathlib import Path
import sys


def _is_translucent_or_fx(asset_name: str) -> bool:
    lower = asset_name.lower()
    return any(tok in lower for tok in ("water", "stream", "flame", "smoke", "halo", "sunbeam", "contact-shadow", "paroches", "yerios"))


def cook_nanite_pack() -> int:
    try:
        import unreal  # type: ignore
    except ImportError:
        print("cook_nanite_pack.py must run inside UnrealEditor-Cmd with PythonScriptPlugin enabled.", file=sys.stderr)
        return 1

    content_dir = Path(unreal.Paths.project_content_dir()).resolve()
    pack_dir = content_dir / "TemplePack"
    manifest_path = pack_dir / "manifest.json"
    if not manifest_path.is_file():
        unreal.log_warning(f"TemplePack manifest not found at {manifest_path}; skipping cook-time Nanite import.")
        return 0

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    model_paths = []
    for bucket in ("eras", "shared", "variants", "keilim"):
        for entry in manifest.get("models", {}).get(bucket, []) or []:
            rel = entry.get("path") if isinstance(entry, dict) else None
            if rel and rel.endswith(".glb"):
                model_paths.append(rel)

    if not model_paths:
        for glb in sorted((pack_dir / "models").rglob("*.glb")):
            model_paths.append(glb.relative_to(pack_dir).as_posix())

    asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
    editor_asset_lib = unreal.EditorAssetLibrary
    mesh_subsystem = None
    try:
        mesh_subsystem = unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
    except Exception:
        mesh_subsystem = None
    imported_count = 0
    nanite_count = 0

    for rel in dict.fromkeys(model_paths):
        src = pack_dir / rel
        if not src.is_file():
            continue
        stem = src.stem
        try:
            sub_folder = src.parent.relative_to(pack_dir / "models").as_posix().strip(".")
        except ValueError:
            sub_folder = ""
        dest_path = f"/Game/TempleNanite/{sub_folder}" if sub_folder else "/Game/TempleNanite"

        task = unreal.AssetImportTask()
        task.filename = str(src)
        task.destination_path = dest_path
        task.destination_name = stem
        task.automated = True
        task.replace_existing = True
        task.save = False
        asset_tools.import_asset_tasks([task])

        for obj_path in task.imported_object_paths:
            asset = editor_asset_lib.load_asset(obj_path)
            if not isinstance(asset, unreal.StaticMesh):
                continue
            imported_count += 1
            if not _is_translucent_or_fx(asset.get_name()):
                nanite = asset.get_editor_property("nanite_settings")
                nanite.enabled = True
                if hasattr(nanite, "preserve_area"):
                    nanite.preserve_area = True
                if mesh_subsystem and hasattr(mesh_subsystem, "set_nanite_settings"):
                    mesh_subsystem.set_nanite_settings(asset, nanite, True)
                else:
                    asset.set_editor_property("nanite_settings", nanite)
                nanite_count += 1
            try:
                asset.set_editor_property("support_ray_tracing", True)
            except Exception:
                pass
            asset.modify()
            editor_asset_lib.save_loaded_asset(asset, only_if_is_dirty=False)

    unreal.log(f"TemplePack cook-time Nanite pass complete: {imported_count} static meshes imported, {nanite_count} Nanite-enabled.")
    return 0


if __name__ == "__main__":
    exit_code = cook_nanite_pack()
    if exit_code:
        raise SystemExit(exit_code)
