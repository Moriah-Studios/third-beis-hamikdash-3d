# Third Beis HaMikdash — Godot 4.3+ Engine Pack Template

Runtime template that loads the Third Beis HaMikdash GLB models and bilingual Torah data (`data/*.json`) into Godot 4.3+ on desktop, mobile and Meta Quest (OpenXR). The models come from [mikdash.app](https://mikdash.app).

## Quick start

1. Download `third-beis-hamikdash-engine-pack-v1.4.0-godot.zip` and its `.sha256` file from the [v1.4.0 release](https://github.com/Moriah-Studios/third-beis-hamikdash-3d/releases/tag/v1.4.0):
   ```text
   https://github.com/Moriah-Studios/third-beis-hamikdash-3d/releases/download/v1.4.0/third-beis-hamikdash-engine-pack-v1.4.0-godot.zip
   ```
   Check the ZIP against the `.sha256` file, then unzip it to `res://engine-pack/`.
   The `-godot.zip` archive has no required glTF geometry extensions, so Godot 4.3 opens it directly. (The default `-meshopt.zip` and `-desktop-hd.zip` archives need a meshopt decoder that Godot 4.3 does not include.)
2. Create `res://scenes/main.tscn` with a `Node3D` root, attach `res://scripts/TemplePackLoader.gd`, and add a `Camera3D`, a `DirectionalLight3D` and a `WorldEnvironment`.
3. Optional: attach `res://scripts/KeilimStudioController.gd` to a `Node3D` to inspect the sacred vessels (exploded view, part highlight).

Packs from older releases still load. A pack up to `v1.1.0` is not modular: each era GLB holds everything, and the loader reads it as before.

`TemplePackLoader.release_zip_url()` returns the download address of the release ZIP for a tag and pack variant. Its default is `v1.4.0` and `godot`.

## 24-hour Jerusalem solar clock

`TemplePackLoader` adds a `TempleSolarClock` and a time-of-day panel (`TempleSolarHud`) when `auto_solar_clock` and `show_solar_hud` are on (the default). The clock matches the Unity and Unreal packs.

- `solar_hour: float = 6.5` (Morning Tamid) and `set_solar_hour(hour)` set the time of day. The hour wraps into `[0, 24)` and eases the shorter way round the clock.
- A `DirectionalLight3D` is the sun by day and the moon by night, and it fades at the horizon. The `WorldEnvironment` blends sky colors, ambient light and fog. A scene without these nodes gets them.
- The panel has an `HSlider` (`0.0` to `23.75`, step `0.25`), an `HH:MM · window` label, and five preset buttons. `set_language("he")` switches the labels to Hebrew and the panel to right-to-left.

| Hours | Window (`en`) | Window (`he`) | Preset |
|---|---|---|---|
| 05:30–09:00 | Morning Tamid | תמיד של שחר | 06:30 |
| 09:00–14:30 | Midday Offerings | קרבנות היום | 12:00 |
| 14:30–17:15 | Afternoon Tamid | תמיד של בין הערביים | 15:30 |
| 17:15–19:00 | Evening Lamps | הדלקת המנורה | 18:15 |
| 19:00–05:30 | Night Watch | משמרות הלילה | 21:30 |

```gdscript
$TemplePackLoader.set_solar_hour(18.25)                          # Evening Lamps
$TemplePackLoader.set_lighting_preset(TempleSolarClock.SolarWindow.NIGHT_WATCH)
print($TemplePackLoader.describe_solar_hour("he"))
```

Earlier templates used `Window` and `get_window()`, which conflict with Godot’s native APIs. Use `TempleSolarClock.SolarWindow` and `clock.get_solar_window()` with the same preset values.

## Atmosphere and landscape

Desktop Forward+ adds a Rayleigh/Mie sky with drifting cumulus, height-layered volumetric mist below the esplanade, AgX tone mapping (ACES on older builds) and subtle HDR glow. Mist warms at Morning Tamid and Evening Lamps and thins at midday. Set `use_atmospheric_sky` or `use_volumetric_fog` on the clock before it enters the tree. Mobile, Quest and Compatibility use `ProceduralSkyMaterial` and distance fog without volumetrics or glow. On Godot 4.3, select the renderer in Project Settings.

With `use_sculpted_landscape` enabled (default), the loader replaces matching terrain MultiMesh geometry from `models/assets/hd/` on desktop Forward+ or `models/assets/lite/` elsewhere. Missing GLBs leave the original batches intact. Call `upgrade_landscape_multimeshes(subtree)` for terrain added later.

## Files

- `scripts/TemplePackLoader.gd` — loads the pack data and era GLBs, builds colliders, frames cameras, applies Shittah and amah options, and owns the solar clock.
- `scripts/TempleSolarClock.gd` — the 24-hour clock (sun, moon, sky, ambient light, fog).
- `scripts/TempleSolarHud.gd` — the slider, label and presets.
- `scripts/KeilimStudioController.gd` — sacred vessel studio.

## License

`GPL-3.0-or-later`. Keep `LICENSE` with any distributed build or asset pack.
