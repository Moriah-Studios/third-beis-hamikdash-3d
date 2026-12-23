# SPDX-License-Identifier: MIT
[CmdletBinding()]
param(
    [string]$UeRoot,
    [ValidateSet('Desktop', 'PCVR')][string]$Mode = 'Desktop',
    [switch]$BundlePack,
    [switch]$CookNanite,
    [string]$ReleaseTag = 'v1.4.0',
    [ValidateSet('Shipping', 'Development')][string]$Config = 'Shipping',
    [string]$OutDir = (Join-Path $PWD 'Win64Build')
)
$ErrorActionPreference = 'Stop'
if (!$UeRoot) {
    foreach ($version in '5.9', '5.8', '5.7', '5.6', '5.5', '5.4') {
        $candidate = Join-Path $env:ProgramFiles "Epic Games\UE_$version"
        if (Test-Path "$candidate\Engine\Build\BatchFiles\RunUAT.bat") {
            $UeRoot = $candidate
            break
        }
    }
}
if (!$UeRoot) { throw 'Install UE 5.4–5.9 or supply -UeRoot.' }
$engine = Join-Path (Resolve-Path -LiteralPath $UeRoot).Path 'Engine'
$uat = Join-Path $engine 'Build\BatchFiles\RunUAT.bat'
$build = Get-Content -Raw -LiteralPath "$engine\Build\Build.version" | ConvertFrom-Json
$version = "$($build.MajorVersion).$($build.MinorVersion)"
if ($version -notin '5.4','5.5','5.6','5.7','5.8','5.9') { throw "Unsupported Unreal version $version" }
if (!(Test-Path "$engine\Content\Maps\Entry.umap")) { throw 'Missing engine Entry map' }

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$OutDir = (Resolve-Path -LiteralPath $OutDir).Path
$work = Join-Path $OutDir ([guid]::NewGuid().ToString('N').Substring(0, 10))
$hostDir = Join-Path $work 'Host'
$archive = Join-Path $work 'Archive'
$modeName = $Mode.ToLowerInvariant()
$generator = @((Join-Path $PSScriptRoot "scaffold_windows_project.py"), '--out', $hostDir,
    '--mode', $modeName, '--ue-version', $version, "--release-tag=$ReleaseTag", '--copy-plugin')
$delivery = 'online'
if ($BundlePack) {
    $generator += '--bundle-pack'
    $delivery = 'offline'
}
if ($CookNanite) {
    if (!$BundlePack -or $Mode -ne 'Desktop') { throw '-CookNanite requires -BundlePack and -Mode Desktop.' }
    $generator += '--cook-nanite'
}
Write-Host "Building in $work"
& python @generator
if ($LASTEXITCODE) { throw 'Project generation failed' }
$fontDest = Join-Path $hostDir 'Content\TempleFonts'
New-Item -ItemType Directory -Force -Path $fontDest | Out-Null
foreach ($font in 'Roboto-Regular.ttf','Roboto-Bold.ttf','NotoSansHebrew-Regular.ttf','NotoSansHebrew-Bold.ttf','DroidSansFallback.ttf') {
    $srcFont = Join-Path $engine "Content\Slate\Fonts\$font"
    if (Test-Path $srcFont) { Copy-Item -LiteralPath $srcFont -Destination (Join-Path $fontDest $font) -Force }
}
$game = 'ThirdBeisHaMikdash'
$project = Join-Path $hostDir "$game.uproject"
# The cooker needs the editor modules for a newly generated C++ project.
& "$engine\Build\BatchFiles\Build.bat" ThirdBeisHaMikdashEditor Win64 Development "-Project=$project" -WaitMutex
if ($LASTEXITCODE) { throw 'Editor target failed' }
$editorCmd = Join-Path $engine 'Binaries\Win64\UnrealEditor-Cmd.exe'
if (!(Test-Path $editorCmd)) { throw "Missing $editorCmd for material generation" }
& $editorCmd $project "-ExecutePythonScript=$(Join-Path $PSScriptRoot 'cook_materials.py')" -unattended -nop4 -nosplash -NullRHI
if ($LASTEXITCODE) { throw 'Material generation failed' }
if ($CookNanite) {
    & $editorCmd $project "-ExecutePythonScript=$(Join-Path $PSScriptRoot 'cook_nanite_pack.py')" -unattended -nop4 -nosplash -NullRHI
    if ($LASTEXITCODE) { throw 'Cook-time Nanite import failed' }
}
& $uat BuildCookRun "-project=$project" -noP4 -platform=Win64 "-clientconfig=$Config" -cook -build -stage -pak -package -archive "-archivedirectory=$archive" -utf8output -unattended
if ($LASTEXITCODE) { throw 'BuildCookRun failed' }
$windows = Join-Path $archive 'Windows'
if (!(Test-Path "$windows\$game.exe")) { throw 'Missing packaged launcher' }
if (!(Test-Path "$windows\$game\Content\TempleFonts\NotoSansHebrew-Regular.ttf")) { throw 'Missing staged Hebrew font TempleFonts/NotoSansHebrew-Regular.ttf' }
if ($BundlePack) {
    foreach ($entry in 'manifest.json','data','models','LICENSE') {
        if (!(Test-Path "$windows\$game\Content\TemplePack\$entry")) { throw "Missing staged $entry" }
    }
}
$name = "$game-UE5-Win64-$modeName-$delivery.zip"
$zip = Join-Path $OutDir $name
# Python supports ZIP64 and includes hidden files.
& python -m zipfile -c $zip $windows
if ($LASTEXITCODE) { throw 'ZIP creation failed' }
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $zip).Hash.ToLowerInvariant()
Set-Content -LiteralPath "$zip.sha256" -Value "$hash  $name" -Encoding ascii
Remove-Item -LiteralPath $work -Recurse -Force
Write-Host "Created $zip and $zip.sha256"
