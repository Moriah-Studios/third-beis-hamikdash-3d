# SPDX-License-Identifier: GPL-3.0-or-later
# 24-hour Jerusalem solar clock for Godot 4.3+. Same hours, windows and sky colors as the Unity and
# Unreal engine packs.
#
# set_solar_hour() moves a DirectionalLight3D (the sun by day, the moon by night), blends the
# sky, ambient light and fog of a WorldEnvironment. The hour eases toward the requested
# value by the shorter way round the clock, so a jump from 23:00 to 01:00 does not spin through noon.
#
# The five halachic windows of the Temple day:
#   05:30-09:00  Morning Tamid
#   09:00-14:30  Midday Offerings
#   14:30-17:15  Afternoon Tamid
#   17:15-19:00  Evening Lamps
#   19:00-05:30  Night Watch
#
# Coordinates: +X = East, +Z = South, +Y = Up. The sun rises in the east, crosses the south, and sets
# in the west.

class_name TempleSolarClock
extends Node

enum SolarWindow { MORNING_TAMID, MIDDAY_OFFERINGS, AFTERNOON_TAMID, EVENING_LAMPS, NIGHT_WATCH }

const DEFAULT_SOLAR_HOUR: float = 6.5
const MIN_SOLAR_HOUR: float = 0.0
const MAX_SOLAR_HOUR: float = 23.75
const SOLAR_HOUR_STEP: float = 0.25

const DAWN_HOUR: float = 5.5   # sun on the horizon, start of Morning Tamid
const DUSK_HOUR: float = 19.0  # sun on the horizon, end of Evening Lamps
const PEAK_SUN_ELEVATION: float = 72.0  # degrees at midday in Jerusalem in summer
const PEAK_MOON_ELEVATION: float = 52.0
const SUN_ENERGY: float = 1.35
const MOON_ENERGY: float = 0.16
const SUN_COLOR := Color(1.0, 0.94, 0.84)
const HORIZON_SUN_COLOR := Color(1.0, 0.58, 0.34)
const MOON_COLOR := Color(0.62, 0.72, 1.0)

# Window labels, in the order of the SolarWindow enum.
const WINDOW_NAMES_EN: Array[String] = [
	"Morning Tamid", "Midday Offerings", "Afternoon Tamid", "Evening Lamps", "Night Watch",
]
const WINDOW_NAMES_HE: Array[String] = [
	"תמיד של שחר", "קרבנות היום", "תמיד של בין הערביים", "הדלקת המנורה", "משמרות הלילה",
]

# Canonical hour of each window: 06:30, 12:00, 15:30, 18:15 and 21:30.
const PRESET_HOURS: Array[float] = [6.5, 12.0, 15.5, 18.25, 21.5]

# Sky keys sorted by hour: [hour, sky_top, sky_horizon, ground_bottom, ambient, fog, sky_energy, fog_density].
# The last key (24) repeats the first, so the clock wraps without a seam.
const SKY_KEYS: Array = [
	[0.00, 0x0B1230, 0x242C44, 0x151A24, 0x1B2540, 0x151B30, 0.34, 0.00045],
	[4.75, 0x101A3C, 0x2C3552, 0x1A1F2B, 0x222E52, 0x1C2542, 0.40, 0.00045],
	[5.75, 0xC98B6B, 0xC9A58A, 0x8A6E5A, 0x8C86A0, 0xCFA68A, 0.72, 0.00042],
	[6.50, 0x86A6CC, 0xE0C8A6, 0xB59E7C, 0xA3B4D0, 0xE0CBAA, 0.85, 0.00036],
	[12.0, 0x6E98C8, 0xD8C8AE, 0xB59E7C, 0x9BB8D8, 0xD8C8AE, 0.90, 0.00032],
	[15.5, 0x7499C4, 0xDCC8A4, 0xB59E7C, 0x9BB0CE, 0xDCC8A6, 0.88, 0.00034],
	[18.25, 0xD28A5C, 0xE0B48A, 0x9A7A5C, 0xA39AA6, 0xE0B48C, 0.78, 0.00040],
	[19.25, 0x5B4E80, 0x7A5E78, 0x3A3340, 0x4E4A78, 0x6A5878, 0.52, 0.00044],
	[21.50, 0x0F1838, 0x293350, 0x181C28, 0x1F2A4A, 0x182040, 0.38, 0.00045],
	[24.0, 0x0B1230, 0x242C44, 0x151A24, 0x1B2540, 0x151B30, 0.34, 0.00045],
]

# Relative valley mist at each SKY_KEYS hour, including the midnight seam.
const MIST_KEYS: Array[float] = [0.14, 0.24, 0.85, 1.0, 0.0, 0.16, 0.96, 0.46, 0.16, 0.14]

const ATMOSPHERIC_SKY := """
shader_type sky;

uniform vec4 sky_top : source_color;
uniform vec4 sky_horizon : source_color;
uniform vec4 ground_bottom : source_color;
uniform float cloud_coverage;
uniform vec4 cloud_lit : source_color;
uniform vec4 cloud_shade : source_color;
uniform float solar_energy;

float hash_cell(vec2 p) {
	vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}

float value_noise(vec2 p) {
	vec2 cell = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash_cell(cell), hash_cell(cell + vec2(1.0, 0.0)), f.x),
		mix(hash_cell(cell + vec2(0.0, 1.0)), hash_cell(cell + vec2(1.0)), f.x), f.y);
}

float cumulus(vec2 p) {
	float sum = 0.0;
	float weight = 0.53;
	for (int i = 0; i < 4; i++) {
		sum += weight * value_noise(p);
		p = mat2(vec2(1.6, 1.2), vec2(-1.2, 1.6)) * p + vec2(7.1, 2.3);
		weight *= 0.5;
	}
	return sum;
}

void sky() {
	float height = max(EYEDIR.y, 0.0);
	// Approximate Rayleigh extinction over a longer optical path near the horizon.
	vec3 transmission = exp(-vec3(0.10, 0.18, 0.35) * (1.0 - height) / (height + 0.025));
	vec3 air = mix(sky_horizon.rgb, sky_top.rgb, transmission);
	float sunward = 0.0;
	if (LIGHT0_ENABLED) {
		sunward = clamp(dot(EYEDIR, LIGHT0_DIRECTION), 0.0, 1.0);
		// Henyey-Greenstein forward lobe (g = 0.8) and a small, soft-edged disc.
		float mie = 0.36 / pow(1.64 - 1.6 * sunward, 1.5);
		float disc = smoothstep(0.99996, 0.99999, sunward);
		air += LIGHT0_COLOR * LIGHT0_ENERGY * (0.009 * mie + 3.0 * disc);
	}
	if (!AT_CUBEMAP_PASS && height > 0.04) {
		vec2 p = 2.4 * EYEDIR.xz / (height + 0.08);
		float phase = TIME * (6.2831853 / 3600.0);
		p += 4.0 * vec2(sin(phase), cos(phase));
		float field = cumulus(p);
		float opacity = smoothstep(0.0, 0.16, field - (1.0 - cloud_coverage));
		vec3 cloud = mix(cloud_lit.rgb, cloud_shade.rgb, smoothstep(0.52, 0.86, field));
		cloud += cloud_lit.rgb * pow(sunward, 12.0) * 0.23;
		air = mix(air, cloud, opacity * smoothstep(0.04, 0.32, height) * 0.88);
	}
	vec3 ground = mix(ground_bottom.rgb, sky_horizon.rgb, smoothstep(-0.4, 0.0, EYEDIR.y));
	COLOR = mix(ground, air, smoothstep(-0.035, 0.035, EYEDIR.y)) * solar_energy;
}
"""

## Emitted when a new hour is requested. The hour is in [0, 24).
signal solar_hour_changed(hour: float)
## Emitted when the requested hour moves into another halachic window.
signal window_changed(window: int)

## Requested Jerusalem solar hour in [0, 24). 6.5 is the Morning Tamid.
var solar_hour: float = DEFAULT_SOLAR_HOUR

## Speed of the easing toward the requested hour. Larger is faster.
@export var ease_speed: float = 7.0

## Sun and moon light. Found in the scene when empty.
@export var sun_path: NodePath
## Environment holder. Found in the scene when empty.
@export var environment_path: NodePath
## Create a DirectionalLight3D, a WorldEnvironment, or a sky when the scene has none.
@export var create_missing: bool = true
## Desktop Forward+ only. Set before the clock enters the scene.
@export var use_atmospheric_sky: bool = true
@export var use_volumetric_fog: bool = true

var sun: DirectionalLight3D = null
var world_environment: WorldEnvironment = null

var _displayed_hour: float = DEFAULT_SOLAR_HOUR
var _sky_material: Material = null
var _valley_mist: FogMaterial = null
var _environment: Environment = null
var _window: int = SolarWindow.MORNING_TAMID
var _resolved: bool = false


func _ready() -> void:
	_resolve_targets()
	_displayed_hour = solar_hour
	_window = window_of(solar_hour)
	_apply(_displayed_hour)


func _process(delta: float) -> void:
	var diff: float = hour_delta(_displayed_hour, solar_hour)
	if absf(diff) <= 0.002:
		if not is_equal_approx(_displayed_hour, solar_hour):
			_displayed_hour = solar_hour
			_apply(_displayed_hour)
		return
	var alpha: float = 1.0 - exp(-minf(delta, 0.1) * ease_speed)
	_displayed_hour = wrap_hour(_displayed_hour + diff * alpha)
	_apply(_displayed_hour)


## Sets the time of day in hours on the Jerusalem solar clock (0 = midnight). The value wraps into
## [0, 24). Set immediate to true to skip the easing.
func set_solar_hour(hour: float, immediate: bool = false) -> void:
	if not is_finite(hour):
		hour = DEFAULT_SOLAR_HOUR
	solar_hour = wrap_hour(hour)
	if immediate:
		_displayed_hour = solar_hour
		_apply(_displayed_hour)
	solar_hour_changed.emit(solar_hour)
	var window: int = window_of(solar_hour)
	if window != _window:
		_window = window
		window_changed.emit(window)


## Moves the clock to the canonical hour of a window (SolarWindow enum value).
func set_lighting_preset(window: int) -> void:
	set_solar_hour(preset_hour(window))


## The halachic window of the requested hour.
func get_solar_window() -> int:
	return window_of(solar_hour)


## "HH:MM · window name" for the requested hour, in "en" or "he".
func describe(lang: String = "en") -> String:
	return describe_hour(solar_hour, lang)


## Wraps any hour into [0, 24).
static func wrap_hour(hour: float) -> float:
	var h: float = fposmod(hour, 24.0)
	return h if h < 24.0 else 0.0


## Signed hours to travel from one hour to another, by the shorter way round the clock.
static func hour_delta(from_hour: float, to_hour: float) -> float:
	var d: float = wrap_hour(to_hour) - wrap_hour(from_hour)
	if d > 12.0:
		d -= 24.0
	elif d < -12.0:
		d += 24.0
	return d


## Which window an hour falls in: 05:30-09:00, 09:00-14:30, 14:30-17:15, 17:15-19:00, else night.
static func window_of(hour: float) -> int:
	var h: float = wrap_hour(hour)
	if h >= 5.5 and h < 9.0:
		return SolarWindow.MORNING_TAMID
	if h >= 9.0 and h < 14.5:
		return SolarWindow.MIDDAY_OFFERINGS
	if h >= 14.5 and h < 17.25:
		return SolarWindow.AFTERNOON_TAMID
	if h >= 17.25 and h < 19.0:
		return SolarWindow.EVENING_LAMPS
	return SolarWindow.NIGHT_WATCH


## Canonical hour of a window.
static func preset_hour(window: int) -> float:
	return PRESET_HOURS[clampi(window, 0, PRESET_HOURS.size() - 1)]


## Name of a window in "en" or "he".
static func window_name(window: int, lang: String = "en") -> String:
	var index: int = clampi(window, 0, WINDOW_NAMES_EN.size() - 1)
	return WINDOW_NAMES_HE[index] if lang == "he" else WINDOW_NAMES_EN[index]


## "HH:MM" of an hour, rounded to the nearest minute.
static func format_clock(hour: float) -> String:
	var total: int = int(roundf(wrap_hour(hour) * 60.0)) % 1440
	return "%02d:%02d" % [floori(total / 60.0), total % 60]


## "HH:MM · window name" for any hour.
static func describe_hour(hour: float, lang: String = "en") -> String:
	return format_clock(hour) + " · " + window_name(window_of(hour), lang)


func _resolve_targets() -> void:
	if _resolved:
		return
	_resolved = true

	if not sun_path.is_empty():
		sun = get_node_or_null(sun_path) as DirectionalLight3D
	if sun == null:
		sun = _find_first(_scene_root(), "DirectionalLight3D") as DirectionalLight3D
	if sun == null and create_missing:
		sun = DirectionalLight3D.new()
		sun.name = "TempleSun"
		add_child(sun)

	if not environment_path.is_empty():
		world_environment = get_node_or_null(environment_path) as WorldEnvironment
	if world_environment == null:
		world_environment = _find_first(_scene_root(), "WorldEnvironment") as WorldEnvironment
	if world_environment == null and create_missing:
		world_environment = WorldEnvironment.new()
		world_environment.name = "TempleWorldEnvironment"
		add_child(world_environment)

	if world_environment != null:
		_environment = world_environment.environment
		if _environment == null and create_missing:
			_environment = Environment.new()
			world_environment.environment = _environment
		if _environment != null:
			_prepare_environment()

	if sun != null:
		sun.shadow_enabled = true
		sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
		sun.shadow_bias = 0.04
		sun.shadow_normal_bias = 0.6


static func is_desktop_forward_plus() -> bool:
	if OS.has_feature("mobile") or OS.has_feature("web"):
		return false
	if RenderingServer.has_method("get_current_rendering_method"):
		return RenderingServer.call("get_current_rendering_method") == "forward_plus"
	# Godot 4.3 lacks the query. A missing RenderingDevice also rules out GL fallback.
	return RenderingServer.get_rendering_device() != null and ProjectSettings.get_setting_with_override(
		"rendering/renderer/rendering_method") == "forward_plus"


func _prepare_environment() -> void:
	var desktop := is_desktop_forward_plus()
	var sky: Sky = _environment.sky
	if desktop and use_atmospheric_sky and (sky != null or create_missing):
		var shader := Shader.new()
		shader.code = ATMOSPHERIC_SKY
		var atmosphere := ShaderMaterial.new()
		atmosphere.shader = shader
		_sky_material = atmosphere
	elif sky != null and sky.sky_material is ProceduralSkyMaterial:
		_sky_material = sky.sky_material
	elif create_missing:
		_sky_material = ProceduralSkyMaterial.new()
	if _sky_material != null:
		if sky == null or sky.sky_material != _sky_material:
			sky = Sky.new()
			sky.sky_material = _sky_material
			_environment.sky = sky
		_environment.background_mode = Environment.BG_SKY
	_environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	_environment.fog_enabled = true
	_environment.glow_enabled = desktop
	_environment.volumetric_fog_enabled = desktop and use_volumetric_fog
	if not desktop:
		return

	_environment.tonemap_mode = Environment.TONE_MAPPER_ACES
	if ClassDB.class_has_integer_constant("Environment", "TONE_MAPPER_AGX"):
		_environment.set("tonemap_mode", ClassDB.class_get_integer_constant("Environment", "TONE_MAPPER_AGX"))
	# Distance fog otherwise obscures the entire sky at the default camera far plane.
	_environment.fog_sky_affect = 0.1
	_environment.glow_intensity = 0.32
	_environment.glow_bloom = 0.025
	_environment.glow_hdr_threshold = 1.15
	if use_volumetric_fog:
		_environment.volumetric_fog_length = 420.0
		_environment.volumetric_fog_detail_spread = 2.0
		_environment.volumetric_fog_anisotropy = 0.42
		# Global fog alone has no height falloff. Pool the extra mist below the
		# esplanade (Y = 0 m), where the Kidron and Hinnom valleys cut into the terrain.
		var valley := FogVolume.new()
		valley.name = "ValleyMist"
		valley.size = Vector3(2200.0, 140.0, 2200.0)
		valley.position.y = -70.0
		_valley_mist = FogMaterial.new()
		_valley_mist.height_falloff = 0.035
		_valley_mist.edge_fade = 0.5
		valley.material = _valley_mist
		add_child(valley)


func _scene_root() -> Node:
	var tree := get_tree()
	if tree == null:
		return null
	return tree.current_scene if tree.current_scene != null else tree.root


func _find_first(node: Node, type_name: String) -> Node:
	if node == null:
		return null
	if node.is_class(type_name):
		return node
	for child in node.get_children():
		var found: Node = _find_first(child, type_name)
		if found != null:
			return found
	return null


func _apply(hour: float) -> void:
	var h: float = wrap_hour(hour)
	if sun != null:
		_apply_sun(h)
	if _environment == null:
		return

	# Blend between the two keys that bracket the hour, with a smoothstep.
	var next: int = 1
	while next < SKY_KEYS.size() - 1 and float(SKY_KEYS[next][0]) <= h:
		next += 1
	var a: Array = SKY_KEYS[next - 1]
	var b: Array = SKY_KEYS[next]
	var span: float = maxf(0.0001, float(b[0]) - float(a[0]))
	var t: float = clampf((h - float(a[0])) / span, 0.0, 1.0)
	t = t * t * (3.0 - 2.0 * t)

	var top: Color = _key_color(a[1]).lerp(_key_color(b[1]), t)
	var horizon: Color = _key_color(a[2]).lerp(_key_color(b[2]), t)
	var ground: Color = _key_color(a[3]).lerp(_key_color(b[3]), t)
	var energy: float = lerpf(float(a[6]), float(b[6]), t)

	var mist := lerpf(MIST_KEYS[next - 1], MIST_KEYS[next], t)
	if _sky_material is ShaderMaterial:
		var atmosphere := _sky_material as ShaderMaterial
		atmosphere.set_shader_parameter("sky_top", top)
		atmosphere.set_shader_parameter("sky_horizon", horizon)
		atmosphere.set_shader_parameter("ground_bottom", ground)
		atmosphere.set_shader_parameter("cloud_coverage", 0.43 + mist * 0.1)
		atmosphere.set_shader_parameter("cloud_lit", horizon.lerp(Color.WHITE, smoothstep(0.5, 0.9, energy) * 0.65))
		atmosphere.set_shader_parameter("cloud_shade", top.lerp(ground, 0.35))
		atmosphere.set_shader_parameter("solar_energy", energy)
	elif _sky_material is ProceduralSkyMaterial:
		var procedural := _sky_material as ProceduralSkyMaterial
		procedural.sky_top_color = top
		procedural.sky_horizon_color = horizon
		procedural.ground_bottom_color = ground
		procedural.ground_horizon_color = ground.lerp(horizon, 0.5)
		procedural.sky_energy_multiplier = energy
		procedural.ground_energy_multiplier = energy

	_environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	_environment.ambient_light_color = _key_color(a[4]).lerp(_key_color(b[4]), t)
	_environment.ambient_light_energy = clampf(energy * 1.4, 0.3, 1.2)
	_environment.fog_enabled = true
	_environment.fog_light_color = _key_color(a[5]).lerp(_key_color(b[5]), t)
	_environment.fog_density = lerpf(float(a[7]), float(b[7]), t)
	if _valley_mist != null:
		var tint := _environment.fog_light_color
		_environment.volumetric_fog_density = 0.00006 + 0.00038 * mist
		_environment.volumetric_fog_albedo = tint
		_environment.volumetric_fog_emission = tint
		_environment.volumetric_fog_emission_energy = 0.035 * energy
		_environment.volumetric_fog_ambient_inject = 0.45 * energy
		_environment.volumetric_fog_sky_affect = 0.15 + 0.3 * mist
		_valley_mist.density = 0.0012 + 0.0048 * mist
		_valley_mist.albedo = tint


func _apply_sun(h: float) -> void:
	var day: bool = h >= DAWN_HOUR and h < DUSK_HOUR
	var elevation: float
	var azimuth_t: float
	var energy: float
	var color: Color
	if day:
		azimuth_t = (h - DAWN_HOUR) / (DUSK_HOUR - DAWN_HOUR)
		elevation = sin(azimuth_t * PI) * PEAK_SUN_ELEVATION
		var low: float = clampf(elevation / 35.0, 0.0, 1.0)
		low = low * low * (3.0 - 2.0 * low)
		color = HORIZON_SUN_COLOR.lerp(SUN_COLOR, low)
		var fade: float = clampf(elevation / 10.0, 0.0, 1.0)
		energy = SUN_ENERGY * lerpf(0.05, 1.0, fade * fade * (3.0 - 2.0 * fade)) * clampf(elevation / 1.5, 0.0, 1.0)
	else:
		var night: float = wrap_hour(h - DUSK_HOUR) / (24.0 - (DUSK_HOUR - DAWN_HOUR))
		azimuth_t = night
		elevation = sin(night * PI) * PEAK_MOON_ELEVATION
		color = MOON_COLOR
		var moon_fade: float = clampf(elevation / 10.0, 0.0, 1.0)
		energy = MOON_ENERGY * moon_fade * moon_fade * (3.0 - 2.0 * moon_fade)

	# East is +X and South is +Z. The body rises in the east, crosses the south, and sets in the west.
	var phi: float = azimuth_t * PI
	var el: float = deg_to_rad(elevation)
	var to_light := Vector3(cos(phi) * cos(el), sin(el), sin(phi) * cos(el))
	if to_light.length_squared() < 1e-6:
		to_light = Vector3.UP
	to_light = to_light.normalized()
	var up_vec: Vector3 = Vector3.FORWARD if absf(to_light.dot(Vector3.UP)) > 0.999 else Vector3.UP
	var light_basis: Basis = Basis.looking_at(-to_light, up_vec)
	if sun.is_inside_tree() and sun.get_parent() is Node3D:
		var parent_basis: Basis = (sun.get_parent() as Node3D).global_transform.basis.orthonormalized()
		sun.transform.basis = parent_basis.inverse() * light_basis
	else:
		sun.transform.basis = light_basis
	sun.light_color = color
	sun.light_energy = energy
	sun.shadow_enabled = energy > 0.02


static func _key_color(rgb: int) -> Color:
	return Color(((rgb >> 16) & 0xFF) / 255.0, ((rgb >> 8) & 0xFF) / 255.0, (rgb & 0xFF) / 255.0)
