#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
set -euo pipefail

usage() {
    cat <<'EOF'
Usage: ./engines/unreal/Build-Linux.sh [options]
  --ue-root PATH                 UE 5.4–5.9 installation (defaults to $UE_ROOT)
  --mode Desktop|PCVR            Vulkan desktop or OpenXR (default Desktop)
  --config Shipping|Development  Build configuration (default Shipping)
  --release-tag TAG              Engine Pack release (default v1.4.0)
  --bundle-pack                  Download, verify and stage the Desktop HD pack
  --cook-nanite                  Import bundled GLBs as cooked Nanite + Lumen meshes (Desktop + --bundle-pack)
  --out-dir PATH                 Archive directory (default ./LinuxBuild)
  --help                         Show this help
EOF
}

fail() {
    printf 'Build-Linux: %s\n' "$*" >&2
    exit 1
}

ue_root=${UE_ROOT:-}
mode=Desktop
config=Shipping
release_tag=v1.4.0
out_dir=LinuxBuild
delivery=online
cook_nanite=false
while (( $# )); do
    case "$1" in
        --help) usage; exit 0 ;;
        --bundle-pack) delivery=offline; shift; continue ;;
        --cook-nanite) cook_nanite=true; shift; continue ;;
        --ue-root|--mode|--config|--release-tag|--out-dir)
            [[ -n ${2:-} && $2 != --* ]] || fail "Missing value for $1 (see --help)"
            ;;
        *) fail "Unknown option $1 (see --help)" ;;
    esac
    case "$1" in
        --ue-root) ue_root=$2 ;;
        --mode) mode=$2 ;;
        --config) config=$2 ;;
        --release-tag) release_tag=$2 ;;
        --out-dir) out_dir=$2 ;;
    esac
    shift 2
done
[[ $mode == Desktop || $mode == PCVR ]] || fail "--mode must be Desktop or PCVR"
[[ $config == Shipping || $config == Development ]] || fail "--config must be Shipping or Development"

uat="$ue_root/Engine/Build/BatchFiles/RunUAT.sh"
[[ -n $ue_root && -f $uat && -x $uat ]] ||
    fail "Missing or non-executable ${ue_root:-<UE_ROOT>}/Engine/Build/BatchFiles/RunUAT.sh. Install Unreal Engine 5.4–5.9 for Linux and set UE_ROOT or pass --ue-root /opt/UE_5.9."
engine="$ue_root/Engine"
build="$engine/Build/BatchFiles/Linux/Build.sh"
[[ -x $build ]] || fail "Missing executable $build. Install the Linux editor and build tools."
[[ -f $engine/Content/Maps/Entry.umap ]] || fail "Missing engine Entry map in $engine/Content/Maps"
[[ -r $engine/Build/Build.version ]] || fail "Cannot read $engine/Build/Build.version"
version=$(python3 - "$engine/Build/Build.version" <<'PY'
import json, sys
with open(sys.argv[1], encoding="utf-8-sig") as source:
    build = json.load(source)
print(f"{build['MajorVersion']}.{build['MinorVersion']}")
PY
)
[[ $version =~ ^5\.[4-9]$ ]] || fail "Unsupported Unreal version $version. Use 5.4 through 5.9."
[[ -z ${UE_VERSION:-} || $version == "$UE_VERSION" ]] ||
    fail "Expected UE $UE_VERSION but found $version in $ue_root"

scripts=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
mkdir -p -- "$out_dir"
out_dir=$(cd -- "$out_dir" && pwd -P)
work=$(mktemp -d "$out_dir/build.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
host="$work/Host"
archive="$work/Archive"
game=ThirdBeisHaMikdash
project="$host/$game.uproject"
generator=(--platform Linux --out "$host" --mode "${mode,,}" --ue-version "$version"
           "--release-tag=$release_tag" --copy-plugin)
if [[ $delivery == offline ]]; then
    generator+=(--bundle-pack)
fi
if [[ $cook_nanite == true ]]; then
    [[ $delivery == offline && $mode == Desktop ]] || fail "--cook-nanite requires --bundle-pack and --mode Desktop"
    generator+=(--cook-nanite)
fi
python3 "$scripts/scaffold_windows_project.py" "${generator[@]}"

# Stage Latin + Hebrew Slate TTF fonts from the engine so Hebrew glyphs never render as tofu in Shipping.
mkdir -p "$host/Content/TempleFonts"
for font in Roboto-Regular.ttf Roboto-Bold.ttf NotoSansHebrew-Regular.ttf NotoSansHebrew-Bold.ttf DroidSansFallback.ttf; do
    if [[ -f "$engine/Content/Slate/Fonts/$font" ]]; then
        cp "$engine/Content/Slate/Fonts/$font" "$host/Content/TempleFonts/$font"
    fi
done
# Also pick up any renamed Hebrew fallback TTF UE 5.9 ships under Engine/Content/Slate/Fonts.
find "$engine/Content/Slate/Fonts" -maxdepth 2 -type f \( -iname "*hebrew*.ttf" -o -iname "*droid*.ttf" \) -exec cp -n {} "$host/Content/TempleFonts/" \; 2>/dev/null || true

# The cooker loads the freshly generated C++ project's editor modules.
"$build" "${game}Editor" Linux Development "-Project=$project" -WaitMutex
editor_cmd="$engine/Binaries/Linux/UnrealEditor-Cmd"
[[ -x $editor_cmd ]] || fail "Missing executable $editor_cmd for material generation"
"$editor_cmd" "$project" "-ExecutePythonScript=$scripts/cook_materials.py" -unattended -nop4 -nosplash -NullRHI
if [[ $cook_nanite == true ]]; then
    "$editor_cmd" "$project" "-ExecutePythonScript=$scripts/cook_nanite_pack.py" -unattended -nop4 -nosplash -NullRHI
fi
"$uat" BuildCookRun "-project=$project" -noP4 -platform=Linux "-clientconfig=$config" \
    -cook -build -stage -pak -package -archive "-archivedirectory=$archive" -utf8output -unattended

linux="$archive/Linux"
if [[ ! -d $linux && -d $archive/$game ]]; then
    mkdir -p "$work/Packaged"
    mv "$archive" "$work/Packaged/Linux"
    archive="$work/Packaged"
    linux="$archive/Linux"
fi
if [[ ! -f $linux/$game.sh ]]; then
    if [[ -f $host/Saved/StagedBuilds/Linux/$game.sh ]]; then
        cp "$host/Saved/StagedBuilds/Linux/$game.sh" "$linux/$game.sh"
    elif [[ -f $host/Intermediate/Staging/$game.sh ]]; then
        cp "$host/Intermediate/Staging/$game.sh" "$linux/$game.sh"
    else
        bin=$(find "$linux/$game/Binaries/Linux" -maxdepth 1 -type f -executable -name "${game}*" 2>/dev/null | head -n 1 || true)
        [[ -n $bin ]] || { ls -la "$archive" "$linux" >&2 || true; fail "Missing packaged launcher $linux/$game.sh"; }
        rel_bin="${bin#"$linux/"}"
        printf '#!/bin/sh\nUE_PROJECT_ROOT="$(dirname "$(realpath "$0")")"\nexec "$UE_PROJECT_ROOT/%s" "$@"\n' "$rel_bin" > "$linux/$game.sh"
    fi
fi
chmod +x "$linux/$game.sh"
[[ -f $linux/$game/Content/TempleFonts/NotoSansHebrew-Regular.ttf ]] || fail "Missing staged Hebrew font TempleFonts/NotoSansHebrew-Regular.ttf"
if [[ $delivery == offline ]]; then
    for entry in manifest.json data models LICENSE; do
        [[ -e $linux/$game/Content/TemplePack/$entry ]] || fail "Missing staged TemplePack/$entry"
    done
fi
name="$game-UE5-Linux-${mode,,}-$delivery.tar.gz"
tar -czf "$work/$name" -C "$archive" Linux
(cd "$work" && sha256sum "$name" > "$name.sha256")
mv -- "$work/$name" "$work/$name.sha256" "$out_dir/"
printf 'Created %s and %s.sha256\n' "$out_dir/$name" "$out_dir/$name"
